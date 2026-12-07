import { mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { ensureSchema, getDatabase, hasDatabase, type Sql } from "./db";
import { DATA_DIR, UserError } from "./store";
import { MAX_IMAGE_BYTES, MAX_WISH_IMAGES, WISH_IMAGE_TYPES } from "./wish-limits";

export { MAX_IMAGE_BYTES, MAX_WISH_IMAGES } from "./wish-limits";

const ALLOWED_TYPES = new Set<string>(WISH_IMAGE_TYPES);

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

/** Slots run from 1 to MAX_WISH_IMAGES. */
export function isWishImageSlot(slot: number): boolean {
  return Number.isInteger(slot) && slot >= 1 && slot <= MAX_WISH_IMAGES;
}

function assertWritableStorage(): void {
  if (process.env.VERCEL && !usesDatabase()) {
    throw new UserError(
      "No database is configured. Connect a Neon database (DATABASE_URL) to this project so photos can be stored.",
    );
  }
}

function validateImage(file: File): void {
  if (!ALLOWED_TYPES.has(file.type)) {
    throw new UserError("Upload a JPEG, PNG, WebP, GIF or AVIF image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new UserError(
      `That image is ${Math.round(file.size / 1024 / 1024)} MB. Keep each one under 2 MB.`,
    );
  }
  if (file.size === 0) {
    throw new UserError("That file is empty.");
  }
}

/* --------------------------------------------- *
 * Postgres: one row per participant per slot.    *
 * --------------------------------------------- */

let photoSchemaReady: Promise<void> | null = null;

function ensurePhotoSchema(sql: Sql): Promise<void> {
  photoSchemaReady ??= (async () => {
    await ensureSchema(sql);
    await sql`
      CREATE TABLE IF NOT EXISTS ruffle_wish_photos (
        participant_id text NOT NULL,
        slot smallint NOT NULL,
        content_type text NOT NULL,
        data text NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now(),
        PRIMARY KEY (participant_id, slot)
      )
    `;
  })().catch((error: unknown) => {
    photoSchemaReady = null;
    throw error;
  });
  return photoSchemaReady;
}

/* ---------------- *
 * Public interface. *
 * ---------------- */

export async function saveWishImage(
  participantId: string,
  slot: number,
  file: File,
): Promise<void> {
  if (!isWishImageSlot(slot)) {
    throw new UserError(`Photos go in slots 1 to ${MAX_WISH_IMAGES}.`);
  }
  validateImage(file);

  const id = safeId(participantId);
  const base64 = Buffer.from(await file.arrayBuffer()).toString("base64");

  if (usesDatabase()) {
    const sql = getDatabase();
    if (!sql) throw new UserError("No database is configured.");
    await ensurePhotoSchema(sql);
    await sql`
      INSERT INTO ruffle_wish_photos (participant_id, slot, content_type, data, updated_at)
      VALUES (${id}, ${slot}, ${file.type}, ${base64}, now())
      ON CONFLICT (participant_id, slot) DO UPDATE
        SET content_type = EXCLUDED.content_type,
            data = EXCLUDED.data,
            updated_at = now()
    `;
    return;
  }

  assertWritableStorage();
  const folder = path.join(IMAGE_DIR, id);
  await mkdir(folder, { recursive: true });
  const record: WishImage = { contentType: file.type, base64 };
  await writeFile(path.join(folder, `${slot}.json`), JSON.stringify(record), "utf8");
}

export async function readWishImage(participantId: string, slot = 1): Promise<WishImage | null> {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(participantId)) return null;
  if (!isWishImageSlot(slot)) return null;

  if (usesDatabase()) {
    const sql = getDatabase();
    if (!sql) return null;
    await ensurePhotoSchema(sql);
    const rows = (await sql`
      SELECT content_type, data FROM ruffle_wish_photos
      WHERE participant_id = ${participantId} AND slot = ${slot}
    `) as { content_type: string; data: string }[];
    const row = rows[0];
    if (row) return { contentType: row.content_type, base64: row.data };

    // Photos saved before slots existed live in the old table as slot 1.
    if (slot !== 1) return null;
    try {
      const legacy = (await sql`
        SELECT content_type, data FROM ruffle_wish_images WHERE participant_id = ${participantId}
      `) as { content_type: string; data: string }[];
      const old = legacy[0];
      return old ? { contentType: old.content_type, base64: old.data } : null;
    } catch {
      return null;
    }
  }

  try {
    const raw = await readFile(path.join(IMAGE_DIR, participantId, `${slot}.json`), "utf8");
    const parsed = JSON.parse(raw) as WishImage;
    if (typeof parsed.contentType !== "string" || typeof parsed.base64 !== "string") return null;
    return parsed;
  } catch {
    if (slot !== 1) return null;
  }

  // Photos saved before slots existed are a single file named after the id.
  try {
    const raw = await readFile(path.join(IMAGE_DIR, `${participantId}.json`), "utf8");
    const parsed = JSON.parse(raw) as WishImage;
    if (typeof parsed.contentType !== "string" || typeof parsed.base64 !== "string") return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function deleteWishImage(participantId: string, slot: number): Promise<void> {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(participantId)) return;
  if (!isWishImageSlot(slot)) return;

  if (usesDatabase()) {
    const sql = getDatabase();
    if (!sql) return;
    await ensurePhotoSchema(sql);
    await sql`
      DELETE FROM ruffle_wish_photos WHERE participant_id = ${participantId} AND slot = ${slot}
    `;
    if (slot === 1) {
      try {
        await sql`DELETE FROM ruffle_wish_images WHERE participant_id = ${participantId}`;
      } catch {
        // The old table only exists on databases that had it before slots.
      }
    }
    return;
  }

  assertWritableStorage();
  await rm(path.join(IMAGE_DIR, participantId, `${slot}.json`), { force: true });
  if (slot === 1) await rm(path.join(IMAGE_DIR, `${participantId}.json`), { force: true });
}

/** Occupied photo slots per participant, so pages know what to show. */
export async function listWishPhotos(): Promise<Map<string, number[]>> {
  const result = new Map<string, number[]>();
  const add = (participantId: string, slot: number) => {
    const slots = result.get(participantId) ?? [];
    if (!slots.includes(slot)) slots.push(slot);
    result.set(participantId, slots.sort((a, b) => a - b));
  };

  if (usesDatabase()) {
    const sql = getDatabase();
    if (!sql) return result;
    await ensurePhotoSchema(sql);
    const rows = (await sql`
      SELECT participant_id, slot FROM ruffle_wish_photos
    `) as { participant_id: string; slot: number }[];
    for (const row of rows) add(row.participant_id, Number(row.slot));

    try {
      const legacy = (await sql`
        SELECT participant_id FROM ruffle_wish_images
      `) as { participant_id: string }[];
      for (const row of legacy) {
        if (!result.has(row.participant_id)) add(row.participant_id, 1);
      }
    } catch {
      // The old table may not exist on a fresh database.
    }
    return result;
  }

  try {
    const entries = await readdir(IMAGE_DIR, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.isDirectory() && /^[A-Za-z0-9-]{1,64}$/.test(entry.name)) {
        try {
          const files = await readdir(path.join(IMAGE_DIR, entry.name));
          for (const file of files) {
            const match = /^([1-9])\.json$/.exec(file);
            if (match) add(entry.name, Number(match[1]));
          }
        } catch {
          // A photo removed mid-read is not an error.
        }
      } else if (entry.isFile() && entry.name.endsWith(".json")) {
        // Photos saved before slots existed are one file named after the id.
        const legacyId = entry.name.slice(0, -5);
        if (/^[A-Za-z0-9-]{1,64}$/.test(legacyId)) add(legacyId, 1);
      }
    }
  } catch {
    return result;
  }

  return result;
}

/** Occupied slots for one participant. */
export async function listParticipantPhotos(participantId: string): Promise<number[]> {
  const photos = await listWishPhotos();
  return photos.get(participantId) ?? [];
}
