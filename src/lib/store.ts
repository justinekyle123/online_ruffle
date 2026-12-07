import { get, put } from "@vercel/blob";
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

export type Participant = {
  id: string;
  username: string;
  createdAt: string;
  /** The participant this person buys a gift for. Null until the draw is locked. */
  gifteeId: string | null;
  /** When this participant revealed their draw. Null until they draw. */
  drawnAt: string | null;
  /** Salted hash of the participant's own password. Null until they set one. */
  passwordHash: string | null;
};

export type Store = {
  participants: Participant[];
  /** Set the first time assignments are generated. */
  assignmentsLockedAt: string | null;
};

/** An expected problem the user can fix (bad input, wrong order of operations). */
export class UserError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserError";
  }
}

export const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");
const STORE_FILE = path.join(DATA_DIR, "store.json");

/**
 * Where the store is kept.
 *
 * Local Node hosting writes `data/store.json` to disk. Serverless hosts such as
 * Vercel have a read-only, ephemeral filesystem, so there the single document
 * lives in Vercel Blob instead. Connecting a Blob store to the project sets
 * `BLOB_READ_WRITE_TOKEN`, which switches the driver automatically.
 */
const DRIVER: "blob" | "file" =
  (process.env.STORE_DRIVER ?? "").toLowerCase() === "blob" ||
  Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID)
    ? "blob"
    : "file";

/** Pathname of the document inside the Blob store. */
const BLOB_PATHNAME = process.env.STORE_BLOB_PATHNAME ?? "ruffle/store.json";

/** How many read-modify-write attempts a concurrent update gets before giving up. */
const MAX_WRITE_ATTEMPTS = 8;

function emptyStore(): Store {
  return { participants: [], assignmentsLockedAt: null };
}

function normalizeParticipant(value: unknown): Participant | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const { id, username, createdAt, gifteeId, drawnAt, passwordHash } = record;
  if (typeof id !== "string" || !id) return null;
  if (typeof username !== "string" || !username) return null;
  return {
    id,
    username,
    createdAt: typeof createdAt === "string" ? createdAt : new Date(0).toISOString(),
    gifteeId: typeof gifteeId === "string" ? gifteeId : null,
    drawnAt: typeof drawnAt === "string" ? drawnAt : null,
    passwordHash: typeof passwordHash === "string" ? passwordHash : null,
  };
}

function parseStore(raw: string): Store {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new UserError("The saved gift exchange data could not be read: it is not valid JSON.");
  }

  const record = (parsed ?? {}) as Record<string, unknown>;
  const participants = Array.isArray(record.participants)
    ? record.participants
        .map(normalizeParticipant)
        .filter((participant): participant is Participant => participant !== null)
    : [];

  return {
    participants,
    assignmentsLockedAt:
      typeof record.assignmentsLockedAt === "string" ? record.assignmentsLockedAt : null,
  };
}

function serializeStore(store: Store): string {
  return `${JSON.stringify(store, null, 2)}\n`;
}

/* ------------------------------------------------------------------ *
 * Vercel Blob driver: one private document, updated with ETag checks. *
 * ------------------------------------------------------------------ */

type BlobSnapshot = { raw: string | null; etag: string | null };

async function readBlobSnapshot(): Promise<BlobSnapshot> {
  // useCache: false because a read-modify-write cycle must not start from a
  // CDN copy an earlier overwrite may still be hiding.
  const result = await get(BLOB_PATHNAME, { access: "private", useCache: false });
  if (!result || result.statusCode !== 200) return { raw: null, etag: null };
  return { raw: await new Response(result.stream).text(), etag: result.blob.etag || null };
}

async function writeBlobSnapshot(raw: string, etag: string | null): Promise<void> {
  await put(BLOB_PATHNAME, raw, {
    access: "private",
    contentType: "application/json",
    addRandomSuffix: false,
    cacheControlMaxAge: 60,
    // With an ETag the write only lands if nobody else changed the document
    // since we read it. Without one (first write) it only lands if the
    // document still does not exist, so two simultaneous first writes conflict.
    ...(etag ? { allowOverwrite: true, ifMatch: etag } : {}),
  });
}

function isWriteConflict(error: unknown): boolean {
  if (!(error instanceof Error)) return false;
  if (error.name === "BlobPreconditionFailedError") return true;
  return /precondition|already exists|conflict/i.test(error.message);
}

async function updateBlobStore<T>(mutate: (store: Store) => T): Promise<T> {
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    const snapshot = await readBlobSnapshot();
    const store = snapshot.raw === null ? emptyStore() : parseStore(snapshot.raw);
    const result = mutate(store);

    try {
      await writeBlobSnapshot(serializeStore(store), snapshot.etag);
      return result;
    } catch (error) {
      if (!isWriteConflict(error) || attempt === MAX_WRITE_ATTEMPTS - 1) throw error;
      // Someone else wrote between our read and our write: re-read and retry.
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }

  throw new UserError("The draw is busy right now. Please try again in a moment.");
}

/* ------------------------------------------- *
 * Filesystem driver: the original data/ file. *
 * ------------------------------------------- */

function assertWritableFilesystem(): void {
  if (process.env.VERCEL) {
    throw new UserError(
      "No storage is connected. Add a Vercel Blob store to this project (Storage → Blob) and redeploy so the draw can be saved.",
    );
  }
}

async function readFileStore(): Promise<Store> {
  // Reads are allowed without storage so pages still render; the write path is
  // what explains that a Blob store has to be connected.
  let raw: string;
  try {
    raw = await readFile(STORE_FILE, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return emptyStore();
    throw error;
  }

  return parseStore(raw);
}

async function writeFileStore(store: Store): Promise<void> {
  assertWritableFilesystem();
  await mkdir(DATA_DIR, { recursive: true });
  // Write to a temporary file and rename so a crash cannot leave a half-written
  // store behind.
  const temporary = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, serializeStore(store), "utf8");
  await rename(temporary, STORE_FILE);
}

// Serialize read-modify-write cycles inside one process so two people drawing
// at once cannot clash on the local file.
let writeQueue: Promise<unknown> = Promise.resolve();

function updateFileStore<T>(mutate: (store: Store) => T): Promise<T> {
  const task = async () => {
    const store = await readFileStore();
    const result = mutate(store);
    await writeFileStore(store);
    return result;
  };
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => undefined);
  return run;
}

/* ----------- *
 * Public API. *
 * ----------- */

export async function readStore(): Promise<Store> {
  if (DRIVER === "blob") {
    const snapshot = await readBlobSnapshot();
    return snapshot.raw === null ? emptyStore() : parseStore(snapshot.raw);
  }
  return readFileStore();
}

export function updateStore<T>(mutate: (store: Store) => T): Promise<T> {
  return DRIVER === "blob" ? updateBlobStore(mutate) : updateFileStore(mutate);
}
