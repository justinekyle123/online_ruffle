"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkAdminPassword, requireAdmin } from "@/lib/auth";
import {
  ensureAssignments,
  hasDrawn,
  normalizeUsername,
  parseWishes,
  resetAssignments,
  usernameKey,
  validateUsername,
} from "@/lib/exchange";
import type { DrawResult, FormState, RaffleDrawResult } from "@/lib/forms";
import { hashPassword, passwordProblem, verifyPassword } from "@/lib/password";
import {
  drawRaffleWinner as pickRaffleWinner,
  MAX_RAFFLE_ENTRIES,
  parseRaffleNames,
  raffleNameKey,
} from "@/lib/raffle";
import { createSession, destroySession, getSession } from "@/lib/session";
import { readStore, updateStore, UserError } from "@/lib/store";
import {
  deleteWishImage,
  isWishImageSlot,
  listParticipantPhotos,
  MAX_WISH_IMAGES,
  saveWishImage,
} from "@/lib/wish-image";

function describeError(error: unknown): string {
  if (error instanceof UserError) return error.message;
  console.error(error);
  return "Something went wrong. Please try again.";
}

export async function participantLogin(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const typed = normalizeUsername(String(formData.get("username") ?? ""));
  const password = String(formData.get("password") ?? "");
  if (!typed) {
    return { okCount: previous.okCount, error: "Enter the username the organiser gave you." };
  }
  if (!password) {
    return { okCount: previous.okCount, error: "Enter your starter password." };
  }

  const store = await readStore();
  const key = usernameKey(typed);
  const participant = store.participants.find(
    (entry) => usernameKey(entry.username) === key,
  );

  if (!participant || !verifyPassword(password, participant.passwordHash)) {
    return {
      okCount: previous.okCount,
      error: "That username and password don't match. Check the details or ask the organiser.",
    };
  }

  await createSession({ sub: participant.id, role: "participant" });
  redirect("/exchange");
}

export async function setParticipantPassword(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await getSession();
  if (!session || session.role !== "participant") redirect("/");

  const password = String(formData.get("password") ?? "");
  const confirmation = String(formData.get("confirmPassword") ?? "");
  const problem = passwordProblem(password, confirmation);
  if (problem) {
    return { okCount: previous.okCount, error: problem };
  }

  try {
    await updateStore((store) => {
      const me = store.participants.find((participant) => participant.id === session.sub);
      if (!me) {
        throw new UserError("Your name is no longer on the list. Ask the organiser to add you again.");
      }
      me.passwordHash = hashPassword(password);
    });
  } catch (error) {
    return { okCount: previous.okCount, error: describeError(error) };
  }

  revalidatePath("/exchange");
  return { okCount: previous.okCount + 1 };
}

export async function saveWishes(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await getSession();
  if (!session || session.role !== "participant") redirect("/");

  try {
    const wishes = parseWishes(String(formData.get("wishes") ?? ""));

    await updateStore((store) => {
      const me = store.participants.find((participant) => participant.id === session.sub);
      if (!me) {
        throw new UserError("Your name is no longer on the list. Ask the organiser to add you again.");
      }
      me.wishes = wishes;
    });
  } catch (error) {
    return { okCount: previous.okCount, error: describeError(error) };
  }

  revalidatePath("/exchange");
  revalidatePath("/wishes");
  return { okCount: previous.okCount + 1 };
}

export async function uploadWishImages(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const session = await getSession();
  if (!session || session.role !== "participant") redirect("/");

  const files = formData
    .getAll("images")
    .filter((entry): entry is File => entry instanceof File && entry.size > 0);

  if (files.length === 0) {
    return { okCount: previous.okCount, error: "Choose at least one image to upload." };
  }
  if (files.length > MAX_WISH_IMAGES) {
    return {
      okCount: previous.okCount,
      error: `Choose at most ${MAX_WISH_IMAGES} images at a time.`,
    };
  }

  try {
    const taken = await listParticipantPhotos(session.sub);
    const free: number[] = [];
    for (let slot = 1; slot <= MAX_WISH_IMAGES; slot += 1) {
      if (!taken.includes(slot)) free.push(slot);
    }
    if (free.length < files.length) {
      throw new UserError(
        taken.length >= MAX_WISH_IMAGES
          ? `You already have ${MAX_WISH_IMAGES} photos. Remove one before adding another.`
          : `You can keep ${MAX_WISH_IMAGES} photos. You have room for ${free.length} more.`,
      );
    }

    for (const [index, file] of files.entries()) {
      await saveWishImage(session.sub, free[index], file);
    }
  } catch (error) {
    return { okCount: previous.okCount, error: describeError(error) };
  }

  revalidatePath("/exchange");
  revalidatePath("/wishes");
  return { okCount: previous.okCount + 1 };
}

export async function removeWishImage(formData: FormData): Promise<void> {
  const session = await getSession();
  if (!session || session.role !== "participant") redirect("/");

  const slot = Number(formData.get("slot") ?? "");
  if (!isWishImageSlot(slot)) return;

  await deleteWishImage(session.sub, slot);
  revalidatePath("/exchange");
  revalidatePath("/wishes");
}

export async function adminLogin(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  const password = String(formData.get("password") ?? "");
  if (!password) {
    return { okCount: previous.okCount, error: "Enter the admin password." };
  }
  if (!checkAdminPassword(password)) {
    return { okCount: previous.okCount, error: "That password does not match." };
  }

  await createSession({ sub: "admin", role: "admin" });
  redirect("/admin/dashboard");
}

export async function signOut(): Promise<void> {
  await destroySession();
  revalidatePath("/");
  redirect("/");
}

export async function addParticipant(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();

  try {
    const username = validateUsername(String(formData.get("username") ?? ""));
    const key = usernameKey(username);

    await updateStore((store) => {
      if (hasDrawn(store)) {
        throw new UserError("Someone has already drawn. Reset the draw before adding new people.");
      }
      if (store.participants.some((participant) => usernameKey(participant.username) === key)) {
        throw new UserError(`"${username}" is already on the list.`);
      }

      resetAssignments(store);
      store.participants.push({
        id: randomUUID(),
        username,
        createdAt: new Date().toISOString(),
        gifteeId: null,
        drawnAt: null,
        passwordHash: null,
        wishes: [],
      });
    });
  } catch (error) {
    return { okCount: previous.okCount, error: describeError(error) };
  }

  revalidatePath("/admin/dashboard");
  revalidatePath("/");
  return { okCount: previous.okCount + 1 };
}

export async function removeParticipant(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await updateStore((store) => {
    if (hasDrawn(store)) return;
    store.participants = store.participants.filter((participant) => participant.id !== id);
    resetAssignments(store);
  });

  revalidatePath("/admin/dashboard");
  revalidatePath("/");
}

export async function resetParticipantPassword(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  // Clearing the hash puts them back on the shared starter password so they can
  // sign in and pick a new one. Assignments and the raffle are left untouched.
  await updateStore((store) => {
    const participant = store.participants.find((entry) => entry.id === id);
    if (participant) participant.passwordHash = null;
  });

  revalidatePath("/admin/dashboard");
  revalidatePath("/");
}

export async function resetDraw(): Promise<void> {
  await requireAdmin();
  await updateStore((store) => resetAssignments(store));
  revalidatePath("/admin/dashboard");
  revalidatePath("/exchange");
}

/* ---------------------------- *
 * Admin raffle (guest winners)  *
 * ---------------------------- */

export async function addRaffleEntries(
  previous: FormState,
  formData: FormData,
): Promise<FormState> {
  await requireAdmin();

  let added = 0;
  let skipped = 0;
  try {
    const names = parseRaffleNames(String(formData.get("names") ?? ""));

    const counts = await updateStore((store) => {
      // Counters live inside the mutation: a write conflict retries the whole
      // mutation against a freshly read store, so nothing may be counted twice.
      let addedNow = 0;
      let skippedNow = 0;
      const existing = new Set(store.raffle.entries.map((entry) => raffleNameKey(entry.name)));
      for (const name of names) {
        const key = raffleNameKey(name);
        if (existing.has(key)) {
          skippedNow += 1;
          continue;
        }
        if (store.raffle.entries.length >= MAX_RAFFLE_ENTRIES) {
          throw new UserError(`The guest list can hold at most ${MAX_RAFFLE_ENTRIES} names.`);
        }
        existing.add(key);
        store.raffle.entries.push({
          id: randomUUID(),
          name,
          addedAt: new Date().toISOString(),
          wonAt: null,
        });
        addedNow += 1;
      }
      return { added: addedNow, skipped: skippedNow };
    });
    added = counts.added;
    skipped = counts.skipped;
  } catch (error) {
    return { okCount: previous.okCount, error: describeError(error) };
  }

  if (added === 0) {
    return {
      okCount: previous.okCount,
      error: skipped === 1 ? "That name is already on the guest list." : "Those names are already on the guest list.",
    };
  }

  revalidatePath("/admin/raffle");
  return {
    okCount: previous.okCount + 1,
    message: `Added ${added} ${added === 1 ? "guest" : "guests"}${
      skipped > 0 ? `, skipped ${skipped} already on the list` : ""
    }.`,
  };
}

export async function removeRaffleEntry(formData: FormData): Promise<void> {
  await requireAdmin();
  const id = String(formData.get("id") ?? "");
  if (!id) return;

  await updateStore((store) => {
    store.raffle.entries = store.raffle.entries.filter((entry) => entry.id !== id);
  });

  revalidatePath("/admin/raffle");
}

export async function clearRaffle(): Promise<void> {
  await requireAdmin();
  await updateStore((store) => {
    store.raffle.entries = [];
  });
  revalidatePath("/admin/raffle");
}

export async function drawRaffleWinner(): Promise<RaffleDrawResult> {
  await requireAdmin();

  try {
    const winner = await updateStore((store) => pickRaffleWinner(store));
    const remaining = await readStore().then(
      (store) => store.raffle.entries.filter((entry) => entry.wonAt === null).length,
    );
    // No revalidate here: the admin page refreshes itself once the reveal has
    // finished, so a server refresh cannot cut the draw animation short.
    return { ok: true, name: winner.name, remaining };
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }
}

export async function drawGift(): Promise<DrawResult> {
  const session = await getSession();
  if (!session || session.role !== "participant") redirect("/");

  let giftee: string | null;
  try {
    giftee = await updateStore((store) => {
      const me = store.participants.find((participant) => participant.id === session.sub);
      if (!me) {
        throw new UserError("Your name is no longer on the list. Ask the organiser to add you again.");
      }
      if (!me.passwordHash) {
        throw new UserError("Set your own password before you draw.");
      }
      if (!me.drawnAt || !me.gifteeId) {
        ensureAssignments(store);
        me.drawnAt = new Date().toISOString();
      }
      return store.participants.find((participant) => participant.id === me.gifteeId)?.username ?? null;
    });
  } catch (error) {
    return { ok: false, error: describeError(error) };
  }

  if (!giftee) {
    return { ok: false, error: "Your assignment could not be found. Ask the organiser to reset the draw." };
  }

  // Deliberately not revalidating: any revalidatePath call here makes Next.js
  // refresh the current route, which swaps the client-side draw animation for a
  // server-rendered reveal card after a few hundred milliseconds. Every page is
  // force-dynamic, so the organiser's dashboard still renders fresh.
  return { ok: true, giftee };
}
