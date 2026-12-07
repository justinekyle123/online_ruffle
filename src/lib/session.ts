import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { cookies } from "next/headers";
import { DATA_DIR } from "./store";

export type Role = "admin" | "participant";

export type Session = {
  sub: string;
  role: Role;
};

const COOKIE_NAME = "ruffle_session";
const MAX_AGE_SECONDS = 60 * 60 * 24 * 7;
const SECRET_FILE = path.join(DATA_DIR, ".session-secret");

let secretPromise: Promise<Buffer> | null = null;

async function loadSecret(): Promise<Buffer> {
  const fromEnv = process.env.SESSION_SECRET;
  if (fromEnv && fromEnv.length >= 32) return Buffer.from(fromEnv, "utf8");

  try {
    const stored = (await readFile(SECRET_FILE, "utf8")).trim();
    if (/^[0-9a-f]{64}$/.test(stored)) return Buffer.from(stored, "hex");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") {
      console.warn(`Could not read ${SECRET_FILE}:`, (error as Error).message);
    }
  }

  const created = randomBytes(32);
  try {
    await mkdir(DATA_DIR, { recursive: true });
    await writeFile(SECRET_FILE, created.toString("hex"), { encoding: "utf8", mode: 0o600 });
  } catch {
    // Serverless hosts have a read-only filesystem. The app keeps working, but
    // every redeploy invalidates the cookies it signed, so logins must be redone.
    console.warn(
      "Could not save a session secret to disk; set SESSION_SECRET (32+ characters) to keep logins valid across deploys.",
    );
  }
  return created;
}

function getSecret(): Promise<Buffer> {
  secretPromise ??= loadSecret();
  return secretPromise;
}

async function sign(payload: string): Promise<string> {
  return createHmac("sha256", await getSecret()).update(payload).digest("base64url");
}

export async function createSession(session: Session): Promise<void> {
  const payload = Buffer.from(JSON.stringify({ ...session, iat: Date.now() })).toString("base64url");
  const token = `${payload}.${await sign(payload)}`;
  const jar = await cookies();
  jar.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    maxAge: MAX_AGE_SECONDS,
    secure: process.env.NODE_ENV === "production",
  });
}

export async function getSession(): Promise<Session | null> {
  const jar = await cookies();
  const token = jar.get(COOKIE_NAME)?.value;
  if (!token) return null;

  const [payload, provided] = token.split(".");
  if (!payload || !provided) return null;

  const expected = await sign(payload);
  const providedBuffer = Buffer.from(provided);
  const expectedBuffer = Buffer.from(expected);
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as Record<
      string,
      unknown
    >;
    if (data.role !== "admin" && data.role !== "participant") return null;
    if (typeof data.sub !== "string" || !data.sub) return null;
    return { sub: data.sub, role: data.role };
  } catch {
    return null;
  }
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  jar.delete(COOKIE_NAME);
}
