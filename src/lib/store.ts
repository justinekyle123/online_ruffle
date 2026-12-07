import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { ensureSchema, getDatabase, hasDatabase } from "./db";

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
  /** Gifts this person hopes for, visible to everyone. */
  wishes: string[];
};

export type RaffleEntry = {
  id: string;
  name: string;
  addedAt: string;
  /** When this guest was drawn as a winner. Null until they win. */
  wonAt: string | null;
};

export type Store = {
  participants: Participant[];
  /** Set the first time assignments are generated. */
  assignmentsLockedAt: string | null;
  /** Guest list for the separate admin raffle draw. */
  raffle: { entries: RaffleEntry[] };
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
 * A Postgres connection string (Neon, via `DATABASE_URL` / `POSTGRES_URL`) wins,
 * which is what a Vercel deployment uses because its filesystem is read-only.
 * Without one the store is the local `data/store.json` file.
 */
const DRIVER: "postgres" | "file" =
  (process.env.STORE_DRIVER ?? "").toLowerCase() === "file" || !hasDatabase()
    ? "file"
    : "postgres";

/** How many read-modify-write attempts a concurrent update gets before giving up. */
const MAX_WRITE_ATTEMPTS = 8;

function emptyStore(): Store {
  return { participants: [], assignmentsLockedAt: null, raffle: { entries: [] } };
}

function normalizeWishes(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .filter((wish): wish is string => typeof wish === "string")
    .map((wish) => wish.trim())
    .filter((wish) => wish.length > 0);
}

function normalizeParticipant(value: unknown): Participant | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  const { id, username, createdAt, gifteeId, drawnAt, passwordHash, wishes } = record;
  if (typeof id !== "string" || !id) return null;
  if (typeof username !== "string" || !username) return null;
  return {
    id,
    username,
    createdAt: typeof createdAt === "string" ? createdAt : new Date(0).toISOString(),
    gifteeId: typeof gifteeId === "string" ? gifteeId : null,
    drawnAt: typeof drawnAt === "string" ? drawnAt : null,
    passwordHash: typeof passwordHash === "string" ? passwordHash : null,
    wishes: normalizeWishes(wishes),
  };
}

function normalizeRaffleEntry(value: unknown): RaffleEntry | null {
  if (!value || typeof value !== "object") return null;
  const record = value as Record<string, unknown>;
  if (typeof record.id !== "string" || !record.id) return null;
  if (typeof record.name !== "string" || !record.name.trim()) return null;
  return {
    id: record.id,
    name: record.name.trim(),
    addedAt: typeof record.addedAt === "string" ? record.addedAt : new Date(0).toISOString(),
    wonAt: typeof record.wonAt === "string" ? record.wonAt : null,
  };
}

function parseStore(raw: string | unknown): Store {
  let parsed: unknown = raw;
  if (typeof raw === "string") {
    try {
      parsed = JSON.parse(raw);
    } catch {
      throw new UserError("The saved gift exchange data could not be read: it is not valid JSON.");
    }
  }

  const record = (parsed ?? {}) as Record<string, unknown>;
  const participants = Array.isArray(record.participants)
    ? record.participants
        .map(normalizeParticipant)
        .filter((participant): participant is Participant => participant !== null)
    : [];

  const raffleRecord = (record.raffle ?? {}) as Record<string, unknown>;
  const raffleEntries = Array.isArray(raffleRecord.entries)
    ? raffleRecord.entries
        .map(normalizeRaffleEntry)
        .filter((entry): entry is RaffleEntry => entry !== null)
    : [];

  return {
    participants,
    assignmentsLockedAt:
      typeof record.assignmentsLockedAt === "string" ? record.assignmentsLockedAt : null,
    raffle: { entries: raffleEntries },
  };
}

function serializeStore(store: Store): string {
  return `${JSON.stringify(store, null, 2)}\n`;
}

/* --------------------------------------------------------------- *
 * Postgres driver: one row holding the document, optimistic writes. *
 * --------------------------------------------------------------- */

class WriteConflict extends Error {}

type Row = { data: unknown; version: number };

async function readPostgresStore(): Promise<{ store: Store; version: number | null }> {
  const sql = getDatabase();
  if (!sql) throw new UserError("No database is configured.");
  await ensureSchema(sql);

  const rows = (await sql`SELECT data, version FROM ruffle_store WHERE id = 1`) as Row[];
  const row = rows[0];
  if (!row) return { store: emptyStore(), version: null };
  return { store: parseStore(row.data), version: Number(row.version) };
}

async function writePostgresStore(store: Store, version: number | null): Promise<void> {
  const sql = getDatabase();
  if (!sql) throw new UserError("No database is configured.");
  const data = JSON.stringify(store);

  if (version === null) {
    // Create the row only if nobody else created it first.
    const inserted = await sql`
      INSERT INTO ruffle_store (id, data, version) VALUES (1, ${data}::jsonb, 1)
      ON CONFLICT (id) DO NOTHING
      RETURNING id
    `;
    if (inserted.length === 0) throw new WriteConflict();
    return;
  }

  // The version guard means a write only lands if the row is unchanged since
  // we read it, so two people updating at once cannot overwrite each other.
  const updated = await sql`
    UPDATE ruffle_store
    SET data = ${data}::jsonb, version = version + 1, updated_at = now()
    WHERE id = 1 AND version = ${version}
    RETURNING id
  `;
  if (updated.length === 0) throw new WriteConflict();
}

async function updatePostgresStore<T>(mutate: (store: Store) => T): Promise<T> {
  for (let attempt = 0; attempt < MAX_WRITE_ATTEMPTS; attempt += 1) {
    const { store, version } = await readPostgresStore();
    const result = mutate(store);

    try {
      await writePostgresStore(store, version);
      return result;
    } catch (error) {
      if (!(error instanceof WriteConflict) || attempt === MAX_WRITE_ATTEMPTS - 1) throw error;
      // Someone else wrote between our read and our write: re-read and retry.
      await new Promise((resolve) => setTimeout(resolve, 25 * (attempt + 1)));
    }
  }

  throw new UserError("The draw is busy right now. Please try again in a moment.");
}

/* ------------------------------------------- *
 * Filesystem driver: the local data/ file.    *
 * ------------------------------------------- */

function assertWritableFilesystem(): void {
  if (process.env.VERCEL) {
    throw new UserError(
      "No database is configured. Connect a Neon database (DATABASE_URL) to this project and redeploy so the draw can be saved.",
    );
  }
}

async function readFileStore(): Promise<Store> {
  // Reads are allowed without a database so pages still render; the write path
  // is what explains that a connection string is needed.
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
  if (DRIVER === "postgres") {
    const { store } = await readPostgresStore();
    return store;
  }
  return readFileStore();
}

export function updateStore<T>(mutate: (store: Store) => T): Promise<T> {
  return DRIVER === "postgres" ? updatePostgresStore(mutate) : updateFileStore(mutate);
}
