import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ensureSchema, getDatabase, hasDatabase, type Sql } from "./db";
import { DATA_DIR, UserError } from "./store";

/** Largest photo we accept, in bytes. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Image types we are willing to serve back to everyone. */
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
]);

const IMAGE_DIR = path.join(DATA_DIR, "wish-images");

export type WishImage = { contentType: string; base64: string };

function usesDatabase(): boolean {
  return hasDatabase() && (process.env.STORE_DRIVER ?? "").toLowerCase() !== "file";
}

/** Participant ids are UUIDs; refuse anything that could escape the folder. */
function safeId(participantId: string): string {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(participantId)) {
    throw new UserError("That participant id is not valid.");
  }
  return participantId;
}

function assertWritableStorage(): void {
  if (process.env.VERCEL && !usesDatabase()) {
    throw new UserError(
      "No database is configured. Connect a Neon database (DATABASE_URL) to this project so photos can be stored.",
    );
  }
}

/* --------------------------------- *
 * Postgres: one row per participant. *
 * --------------------------------- */

let imageSchemaReady: Promise<void> | null = null;

function ensureImageSchema(sql: Sql): Promise<void> {
  imageSchemaReady ??= (async () => {
    await ensureSchema(sql);
    await sql`
      CREATE TABLE IF NOT EXISTS ruffle_wish_images (
        participant_id text PRIMARY KEY,
        content_type text NOT NULL,
        data text NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `;
  })().catch((error: unknown) => {
    imageSchemaReady = null;
    throw error;
  });
  return imageSchemaReady;
}

/* ---------------- *
 * Public interface. *
 * ---------------- */

export async function saveWishImage(participantId: string, file: File): Promise<void> {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new UserError("Upload a JPEG, PNG, WebP, GIF or AVIF image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new UserError(
      `That image is ${Math.round(file.size / 1024 / 1024)} MB. Keep it under 2 MB.`,
    );
  }
  if (file.size === 0) {
    throw new UserError("That file is empty.");
  }

  const id = safeId(participantId);
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");

  if (usesDatabase()) {
    const sql = getDatabase();
    if (!sql) throw new UserError("No database is configured.");
    await ensureImageSchema(sql);
    await sql`
      INSERT INTO ruffle_wish_images (participant_id, content_type, data, updated_at)
      VALUES (${id}, ${file.type}, ${base64}, now())
      ON CONFLICT (participant_id) DO UPDATE
        SET content_type = EXCLUDED.content_type,
            data = EXCLUDED.data,
            updated_at = now()
    `;
    return;
  }

  assertWritableStorage();
  await mkdir(IMAGE_DIR, { recursive: true });
  const record: WishImage = { contentType: file.type, base64 };
  await writeFile(path.join(IMAGE_DIR, `${id}.json`), JSON.stringify(record), "utf8");
}

export async function readWishImage(participantId: string): Promise<WishImage | null> {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(participantId)) return null;

  if (usesDatabase()) {
    const sql = getDatabase();
    if (!sql) return null;
    await ensureImageSchema(sql);
    const rows = (await sql`
      SELECT content_type, data FROM ruffle_wish_images WHERE participant_id = ${participantId}
    `) as { content_type: string; data: string }[];
    const row = rows[0];
    return row ? { contentType: row.content_type, base64: row.data } : null;
  }

  try {
    const raw = await readFile(path.join(IMAGE_DIR, `${participantId}.json`), "utf8");
    const parsed = JSON.parse(raw) as WishImage;
    if (typeof parsed.contentType !== "string" || typeof parsed.base64 !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function deleteWishImage(participantId: string): Promise<void> {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(participantId)) return;

  if (usesDatabase()) {
    const sql = getDatabase();
    if (!sql) return;
    await ensureImageSchema(sql);
    await sql`DELETE FROM ruffle_wish_images WHERE participant_id = ${participantId}`;
    return;
  }

  assertWritableStorage();
  await rm(path.join(IMAGE_DIR, `${participantId}.json`), { force: true });
}

/** Ids that have a photo, so pages can decide whether to show one. */
export async function listWishImageIds(): Promise<Set<string>> {
  if (usesDatabase()) {
    const sql = getDatabase();
    if (!sql) return new Set();
    await ensureImageSchema(sql);
    const rows = (await sql`SELECT participant_id FROM ruffle_wish_images`) as {
      participant_id: string;
    }[];
    return new Set(rows.map((row) => row.participant_id));
  }

  try {
    const files = await readdir(IMAGE_DIR);
    return new Set(
      files.filter((file) => file.endsWith(".json")).map((file) => file.slice(0, -5)),
    );
  } catch {
    return new Set();
  }
}
