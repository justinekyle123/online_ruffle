import Link from "next/link";
import { AddParticipantForm } from "@/components/add-participant-form";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { CopySignInButton } from "@/components/copy-sign-in";
import { cardClass, secondaryButtonClass } from "@/components/styles";
import {
  removeParticipant,
  resetDraw,
  resetParticipantPassword,
  signOut,
} from "@/app/actions";
import { requireAdmin } from "@/lib/auth";
import { drawnCount, findDuplicateAssignments } from "@/lib/exchange";
import { DEFAULT_PASSWORD } from "@/lib/password";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const removeButtonClass =
  "rounded-full px-3 py-1.5 text-xs text-white/40 transition hover:bg-rose-500/10 hover:text-rose-200";

const resetPasswordButtonClass =
  "rounded-full px-3 py-1.5 text-xs text-amber-200/60 transition hover:bg-amber-200/10 hover:text-amber-100";

const resetButtonClass =
  "inline-flex items-center justify-center rounded-full border border-rose-300/20 px-4 py-2 text-sm text-rose-200/80 transition hover:border-rose-300/40 hover:bg-rose-500/10 hover:text-rose-100 disabled:cursor-not-allowed disabled:opacity-50";

export default async function AdminDashboardPage() {
  await requireAdmin();
  const store = await readStore();

  const participants = store.participants;
  const drawn = drawnCount(store);
  const duplicates = findDuplicateAssignments(store);
  const onStarterPassword = participants.filter((participant) => !participant.passwordHash);
  const started = drawn > 0;
  const locked = store.assignmentsLockedAt !== null;
  const progress = participants.length > 0 ? Math.round((drawn / participants.length) * 100) : 0;

  const statusCopy =
    participants.length === 0
      ? "Add a username for everyone who is taking part."
      : started
        ? `${drawn} of ${participants.length} ${drawn === 1 ? "person has" : "people have"} drawn.`
        : "Ready — the first draw shuffles and locks everyone's assignment.";

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-14">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
            Organiser console
          </p>
          <h1 className="mt-2 font-serif text-3xl text-white">Gift exchange</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/raffle" className={secondaryButtonClass}>
            🎟️ Raffle
          </Link>
          <form action={signOut}>
            <button type="submit" className={secondaryButtonClass}>
              Sign out
            </button>
          </form>
        </div>
      </header>

      <dl className="mt-8 grid grid-cols-3 gap-3">
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <dt className="text-[10px] uppercase tracking-[0.18em] text-white/40">On the list</dt>
          <dd className="mt-1 text-2xl font-semibold text-white">{participants.length}</dd>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <dt className="text-[10px] uppercase tracking-[0.18em] text-white/40">Drawn</dt>
          <dd className="mt-1 text-2xl font-semibold text-white">{drawn}</dd>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <dt className="text-[10px] uppercase tracking-[0.18em] text-white/40">Status</dt>
          <dd className="mt-1.5 text-sm font-medium text-amber-100/90">
            {started ? (drawn === participants.length ? "All drawn" : "In progress") : "Not started"}
          </dd>
        </div>
      </dl>

      {duplicates.length > 0 ? (
        <section
          role="alert"
          className="mt-6 rounded-3xl border border-rose-300/25 bg-rose-500/[0.08] p-5 sm:p-6"
        >
          <h2 className="text-base font-semibold text-rose-100">
            ⚠️ The saved draw data is inconsistent
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-rose-100/75">
            Some gift partners were handed to more than one person. Each name should be on
            exactly one list. Reset the draw so everyone draws again on a fresh shuffle.
          </p>
          <ul className="mt-3 space-y-1 text-sm text-rose-100/90">
            {duplicates.map((duplicate) => (
              <li key={duplicate.giftee}>
                <span className="font-medium">{duplicate.giftee}</span> — assigned to{" "}
                {duplicate.count} people
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {onStarterPassword.length > 0 ? (
        <section className="mt-6 rounded-3xl border border-amber-200/15 bg-amber-200/[0.04] p-5 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-base font-semibold text-amber-50">
              🔑 Still using the starter password
            </h2>
            <p className="text-xs text-amber-100/50">
              {onStarterPassword.length} of {participants.length}
            </p>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-amber-100/70">
            {onStarterPassword.length === 1 ? "This person has" : "These people have"} not
            chosen a password yet, so the shared starter password still signs them in. If one of
            them has forgotten a password they already set, use <span className="font-medium text-amber-50">Reset password</span>{" "}
            on their row instead.
          </p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {onStarterPassword.map((participant) => (
              <li
                key={participant.id}
                className="rounded-full bg-amber-200/[0.08] px-3 py-1 text-xs font-medium text-amber-100/90 ring-1 ring-inset ring-amber-200/20"
              >
                {participant.username}
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <section className={`${cardClass} mt-6 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-white">Add a participant</h2>
          <p className="text-xs text-white/40">Share each username privately with that person.</p>
        </div>
        <AddParticipantForm />
      </section>

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">The list</h2>
            <p className="mt-1 text-xs text-white/40">{statusCopy}</p>
          </div>
          {locked ? (
            <form action={resetDraw}>
              <ConfirmSubmit
                className={resetButtonClass}
                pendingLabel="Resetting…"
                message="This clears every draw and assignment so everyone has to draw again. Continue?"
              >
                Reset the draw
              </ConfirmSubmit>
            </form>
          ) : null}
        </div>

        {participants.length > 0 ? (
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/10">
            <div
              className="h-full rounded-full bg-amber-200 transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        ) : null}

        {participants.length === 0 ? (
          <p className={`${cardClass} mt-4 px-5 py-8 text-center text-sm text-white/45`}>
            Nobody is on the list yet. Add the first username above.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {participants.map((participant, index) => {
              // The organiser only sees who has drawn, never who anyone picked.
              const detail = participant.drawnAt
                ? "Drew their partner"
                : participant.gifteeId
                  ? "Assigned — hasn't drawn yet"
                  : "Waiting for the draw to start";

              return (
                <li
                  key={participant.id}
                  className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
                >
                  <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-200/10 text-sm font-semibold text-amber-200">
                    {index + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-white">{participant.username}</p>
                    <p className="mt-0.5 truncate text-xs text-white/45">{detail}</p>
                  </div>
                  <span
                    className={
                      participant.drawnAt
                        ? "rounded-full bg-emerald-300/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 ring-1 ring-inset ring-emerald-300/20"
                        : "rounded-full bg-white/5 px-2.5 py-1 text-[11px] font-medium text-white/50 ring-1 ring-inset ring-white/10"
                    }
                  >
                    {participant.drawnAt ? "Drawn" : "Waiting"}
                  </span>
                  {!participant.passwordHash ? (
                    <div className="flex items-center gap-1">
                      <span className="rounded-full bg-amber-200/[0.08] px-2.5 py-1 text-[11px] font-medium text-amber-200/75 ring-1 ring-inset ring-amber-200/20">
                        Starter password
                      </span>
                      <CopySignInButton
                        username={participant.username}
                        password={DEFAULT_PASSWORD}
                        className="rounded-full px-2.5 py-1 text-[11px] text-white/40 transition hover:bg-white/10 hover:text-white"
                      />
                    </div>
                  ) : (
                    <form action={resetParticipantPassword}>
                      <input type="hidden" name="id" value={participant.id} />
                      <ConfirmSubmit
                        className={resetPasswordButtonClass}
                        pendingLabel="Resetting…"
                        message={`Reset ${participant.username}'s password? They will sign in again with the shared starter password and pick a new one. Nobody's draw and the raffle stay exactly as they are.`}
                      >
                        Reset password
                      </ConfirmSubmit>
                    </form>
                  )}
                  {!started ? (
                    <form action={removeParticipant}>
                      <input type="hidden" name="id" value={participant.id} />
                      <ConfirmSubmit
                        className={removeButtonClass}
                        pendingLabel="Removing…"
                        message={`Remove ${participant.username} from the list?`}
                      >
                        Remove
                      </ConfirmSubmit>
                    </form>
                  ) : null}
                </li>
              );
            })}
          </ul>
        )}

        {started ? (
          <p className="mt-4 text-xs leading-relaxed text-white/35">
            Names are locked while the draw is live. Reset the draw to add or remove people.
          </p>
        ) : null}
      </section>
    </main>
  );
}
