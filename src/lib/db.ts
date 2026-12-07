import { neon, type NeonQueryFunction } from "@neondatabase/serverless";

/** Connection strings Vercel's Neon integration and Neon itself set. */
function databaseUrl(): string | null {
  return (
    process.env.DATABASE_URL ??
    process.env.POSTGRES_URL ??
    process.env.NEON_DATABASE_URL ??
    null
  );
}

export type Sql = NeonQueryFunction<false, false>;

export function hasDatabase(): boolean {
  return databaseUrl() !== null;
}

let client: Sql | null = null;

/** The Neon client, or null when no connection string is configured. */
export function getDatabase(): Sql | null {
  const url = databaseUrl();
  if (!url) return null;
  client ??= neon(url);
  return client;
}

let schemaReady: Promise<void> | null = null;

/**
 * Creates the one-row store table on first use. Cached per process; a failure
 * clears the cache so the next request tries again.
 */
export function ensureSchema(sql: Sql): Promise<void> {
  schemaReady ??= (async () => {
    await sql`
      CREATE TABLE IF NOT EXISTS ruffle_store (
        id smallint PRIMARY KEY,
        data jsonb NOT NULL,
        version integer NOT NULL DEFAULT 1,
        updated_at timestamptz NOT NULL DEFAULT now()
      )
    `;
  })().catch((error: unknown) => {
    schemaReady = null;
    throw error;
  });
  return schemaReady;
}
