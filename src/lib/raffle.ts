import { randomInt } from "node:crypto";
import { UserError, type RaffleEntry, type Store } from "./store";

export const MAX_RAFFLE_ENTRIES = 500;
export const MAX_RAFFLE_NAME_LENGTH = 60;

/** Case- and whitespace-insensitive key so "Ana Cruz" and "ana  cruz" are one guest. */
export function raffleNameKey(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * Turns the admin's one-name-per-line textarea into a clean, de-duplicated list.
 * Names already on the guest list are filtered later, against the stored data.
 */
export function parseRaffleNames(raw: string): string[] {
  const seen = new Set<string>();
  const names: string[] = [];

  for (const line of raw.split(/\r?\n/)) {
    const name = line.trim().replace(/\s+/g, " ");
    if (!name) continue;
    if (name.length > MAX_RAFFLE_NAME_LENGTH) {
      throw new UserError(
        `Keep each guest name under ${MAX_RAFFLE_NAME_LENGTH} characters.`,
      );
    }
    const key = raffleNameKey(name);
    if (seen.has(key)) continue;
    seen.add(key);
    names.push(name);
  }

  if (names.length === 0) {
    throw new UserError("Add at least one guest name, one per line.");
  }
  return names;
}

/** Picks one guest who has not won yet. The pick happens on the server. */
export function drawRaffleWinner(store: Store): RaffleEntry {
  const eligible = store.raffle.entries.filter((entry) => entry.wonAt === null);
  if (store.raffle.entries.length === 0) {
    throw new UserError("Add guest names before drawing a winner.");
  }
  if (eligible.length === 0) {
    throw new UserError(
      "Everyone on the guest list has already won. Add more guests or start over.",
    );
  }

  const winner = eligible[randomInt(eligible.length)];
  winner.wonAt = new Date().toISOString();
  return winner;
}
