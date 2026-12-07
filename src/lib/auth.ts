import { redirect } from "next/navigation";
import { verifyAdminPassword } from "./password";
import { readStore, type Participant } from "./store";
import { getSession, type Session } from "./session";

export function checkAdminPassword(input: string): boolean {
  return verifyAdminPassword(input);
}

export async function requireAdmin(): Promise<Session> {
  const session = await getSession();
  if (!session || session.role !== "admin") redirect("/admin");
  return session;
}

export async function findCurrentParticipant(): Promise<{
  session: Session;
  participant: Participant;
} | null> {
  const session = await getSession();
  if (!session || session.role !== "participant") return null;

  const store = await readStore();
  const participant = store.participants.find((entry) => entry.id === session.sub);
  if (!participant) return null;

  return { session, participant };
}
