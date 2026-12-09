import { randomInt } from "node:crypto";
import { UserError, type Store } from "./store";

export function normalizeUsername(raw: string): string {
  return raw.trim().replace(/\s+/g, " ");
}

export function validateUsername(raw: string): string {
  const username = normalizeUsername(raw);
  if (username.length < 2 || username.length > 24) {
    throw new UserError("Usernames need to be between 2 and 24 characters.");
  }
  if (!/^[\p{L}\p{N}][\p{L}\p{N} ._-]*$/u.test(username)) {
    throw new UserError("Use letters, numbers, spaces, dots, dashes or underscores.");
  }
  if (!/[\p{L}\p{N}]$/u.test(username)) {
    throw new UserError("Usernames need to end with a letter or a number.");
  }
  return username;
}

export const MAX_WISHES = 10;
export const MAX_WISH_LENGTH = 140;

/** Turns the one-per-line wish list textarea into a clean list. */
export function parseWishes(raw: string): string[] {
  const wishes = raw
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (wishes.length > MAX_WISHES) {
    throw new UserError(`Keep the list to at most ${MAX_WISHES} wishes.`);
  }
  if (wishes.some((wish) => wish.length > MAX_WISH_LENGTH)) {
    throw new UserError(`Keep each wish under ${MAX_WISH_LENGTH} characters.`);
  }
  return wishes;
}

/** Case- and whitespace-insensitive key used to match logins and duplicates. */
export function usernameKey(raw: string): string {
  return normalizeUsername(raw).toLowerCase();
}

function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let index = copy.length - 1; index > 0; index -= 1) {
    const swap = randomInt(index + 1);
    [copy[index], copy[swap]] = [copy[swap], copy[index]];
  }
  return copy;
}

/** Returns a shuffle in which nobody is assigned themselves. */
function derange(ids: readonly string[]): string[] {
  for (let attempt = 0; attempt < 500; attempt += 1) {
    const candidate = shuffle(ids);
    if (candidate.every((id, index) => id !== ids[index])) return candidate;
  }
  // Fallback: rotate by one, which is always a valid derangement.
  return ids.map((_, index) => ids[(index + 1) % ids.length]);
}

export function hasDrawn(store: Store): boolean {
  return store.participants.some((participant) => participant.drawnAt !== null);
}

export type DuplicateAssignment = {
  /** Username of the giftee who was handed to more than one person. */
  giftee: string;
  /** How many participants were assigned that same giftee. */
  count: number;
};

/**
 * Finds assignments that break the one-to-one rule, i.e. giftees handed to more
 * than one person. The draw never produces these, so finding any means the saved
 * data was edited or written by an older version of the app.
 */
export function findDuplicateAssignments(store: Store): DuplicateAssignment[] {
  const counts = new Map<string, number>();
  for (const participant of store.participants) {
    if (!participant.gifteeId) continue;
    counts.set(participant.gifteeId, (counts.get(participant.gifteeId) ?? 0) + 1);
  }

  const duplicates: DuplicateAssignment[] = [];
  for (const [gifteeId, count] of counts) {
    if (count < 2) continue;
    const giftee = store.participants.find((participant) => participant.id === gifteeId);
    duplicates.push({ giftee: giftee?.username ?? "Former participant", count });
  }

  return duplicates.sort((left, right) => left.giftee.localeCompare(right.giftee));
}

export function drawnCount(store: Store): number {
  return store.participants.filter((participant) => participant.drawnAt !== null).length;
}

export function resetAssignments(store: Store): void {
  store.assignmentsLockedAt = null;
  for (const participant of store.participants) {
    participant.gifteeId = null;
    participant.drawnAt = null;
  }
}

/**
 * Generates one shuffled assignment for the whole list, if it does not exist yet.
 * Nobody draws themselves and nobody is drawn by two people.
 */
export function ensureAssignments(store: Store): void {
  if (store.participants.length < 2) {
    throw new UserError("At least two people need to be on the list before anyone can draw.");
  }
  if (store.participants.every((participant) => participant.gifteeId !== null)) {
    store.assignmentsLockedAt ??= new Date().toISOString();
    return;
  }

  const giftees = derange(store.participants.map((participant) => participant.id));
  store.participants.forEach((participant, index) => {
    participant.gifteeId = giftees[index];
  });
  store.assignmentsLockedAt = new Date().toISOString();
}
