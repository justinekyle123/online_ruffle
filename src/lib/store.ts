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

export async function readStore(): Promise<Store> {
  let raw: string;
  try {
    raw = await readFile(STORE_FILE, "utf8");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") {
      return { participants: [], assignmentsLockedAt: null };
    }
    throw error;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new UserError("The saved gift exchange file could not be read. Check data/store.json.");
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

async function writeStore(store: Store): Promise<void> {
  await mkdir(DATA_DIR, { recursive: true });
  const temporary = `${STORE_FILE}.${process.pid}.${Date.now()}.tmp`;
  await writeFile(temporary, `${JSON.stringify(store, null, 2)}\n`, "utf8");
  await rename(temporary, STORE_FILE);
}

// Serialize read-modify-write cycles so two people drawing at once cannot clash.
let writeQueue: Promise<unknown> = Promise.resolve();

export function updateStore<T>(mutate: (store: Store) => T): Promise<T> {
  const task = async () => {
    const store = await readStore();
    const result = mutate(store);
    await writeStore(store);
    return result;
  };
  const run = writeQueue.then(task, task);
  writeQueue = run.catch(() => undefined);
  return run;
}
