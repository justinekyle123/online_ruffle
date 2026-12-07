import { createHash, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

/**
 * The one shared starter password for everyone in the exchange. Participants
 * replace it with their own before they can draw. The organiser has their own
 * separate password below.
 */
export const DEFAULT_PASSWORD = "jasmi123";

/** The organiser's own password, kept separate from the participant starter password. */
export const ADMIN_PASSWORD = "necesario123";
export const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;
const KEY_LENGTH = 64;

/** Stores a salted scrypt hash. Never store the password itself. */
export function hashPassword(password: string): string {
  const salt = randomBytes(16);
  const derived = scryptSync(password, salt, KEY_LENGTH);
  return `scrypt$${salt.toString("hex")}$${derived.toString("hex")}`;
}

/**
 * Checks a typed password. When the participant has not chosen one yet, the
 * shared starter password is the expected value.
 */
export function verifyPassword(password: string, storedHash: string | null): boolean {
  if (!storedHash) return constantTimeEquals(password, DEFAULT_PASSWORD);

  const [scheme, saltHex, hashHex] = storedHash.split("$");
  if (scheme !== "scrypt" || !saltHex || !hashHex) return false;

  try {
    const salt = Buffer.from(saltHex, "hex");
    const expected = Buffer.from(hashHex, "hex");
    const derived = scryptSync(password, salt, expected.length);
    return derived.length === expected.length && timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

/** Checks the organiser's password. */
export function verifyAdminPassword(password: string): boolean {
  return constantTimeEquals(password, ADMIN_PASSWORD);
}

/** Returns a friendly problem description, or null when the new password is fine. */
export function passwordProblem(password: string, confirmation: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH) {
    return `Use at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  if (password.length > PASSWORD_MAX_LENGTH) {
    return `Keep your password under ${PASSWORD_MAX_LENGTH} characters.`;
  }
  if (password !== confirmation) {
    return "The two passwords don't match.";
  }
  if (constantTimeEquals(password, DEFAULT_PASSWORD)) {
    return "Choose something other than the shared starter password.";
  }
  return null;
}

function constantTimeEquals(left: string, right: string): boolean {
  const a = createHash("sha256").update(left).digest();
  const b = createHash("sha256").update(right).digest();
  return timingSafeEqual(a, b);
}
