import Link from "next/link";
import { clearRaffle, removeRaffleEntry, signOut } from "@/app/actions";
import { ConfirmSubmit } from "@/components/confirm-submit";
import { RaffleAddForm } from "@/components/raffle-add-form";
import { RaffleBoard } from "@/components/raffle-board";
import { cardClass, secondaryButtonClass } from "@/components/styles";
import { requireAdmin } from "@/lib/auth";
import { MAX_RAFFLE_ENTRIES } from "@/lib/raffle";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const removeButtonClass =
  "rounded-full px-3 py-1.5 text-xs text-white/40 transition hover:bg-rose-500/10 hover:text-rose-200";

const clearButtonClass =
  "inline-flex items-center justify-center rounded-full border border-rose-300/20 px-4 py-2 text-sm text-rose-200/80 transition hover:border-rose-300/40 hover:bg-rose-500/10 hover:text-rose-100 disabled:cursor-not-allowed disabled:opacity-50";

export default async function RafflePage() {
  await requireAdmin();
  const store = await readStore();

  const entries = store.raffle.entries;
  const winners = entries
    .filter((entry) => entry.wonAt !== null)
    .sort((a, b) => (a.wonAt ?? "").localeCompare(b.wonAt ?? ""));
  const remaining = entries.length - winners.length;
  const eligibleNames = entries.filter((entry) => entry.wonAt === null).map((entry) => entry.name);

  return (
    <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-14">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
            Organiser console
          </p>
          <h1 className="mt-2 font-serif text-3xl text-white">Thanksgiving raffle</h1>
        </div>
        <div className="flex items-center gap-2">
          <Link href="/admin/dashboard" className={secondaryButtonClass}>
            Gift exchange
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
          <dt className="text-[10px] uppercase tracking-[0.18em] text-white/40">Guests</dt>
          <dd className="mt-1 text-2xl font-semibold text-white">{entries.length}</dd>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <dt className="text-[10px] uppercase tracking-[0.18em] text-white/40">Winners</dt>
          <dd className="mt-1 text-2xl font-semibold text-white">{winners.length}</dd>
        </div>
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3">
          <dt className="text-[10px] uppercase tracking-[0.18em] text-white/40">Status</dt>
          <dd className="mt-1.5 text-sm font-medium text-amber-100/90">
            {entries.length === 0
              ? "No guests yet"
              : remaining > 0
                ? `${remaining} to draw`
                : "All drawn"}
          </dd>
        </div>
      </dl>

      <section className="mt-6">
        <RaffleBoard names={eligibleNames} remaining={remaining} total={entries.length} />
      </section>

      <section className={`${cardClass} mt-6 p-5 sm:p-6`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-base font-semibold text-white">Add guest names</h2>
          <p className="text-xs text-white/40">One name per line — paste the whole list at once.</p>
        </div>
        <RaffleAddForm remainingSlots={MAX_RAFFLE_ENTRIES - entries.length} />
      </section>

      {winners.length > 0 ? (
        <section className="mt-8">
          <h2 className="text-base font-semibold text-white">Winners</h2>
          <ol className="mt-3 space-y-2">
            {winners.map((winner, index) => (
              <li
                key={winner.id}
                className="flex items-center gap-3 rounded-2xl border border-amber-200/20 bg-amber-200/[0.05] px-4 py-3"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-200/15 text-sm font-semibold text-amber-200">
                  {index + 1}
                </span>
                <p className="min-w-0 flex-1 truncate font-medium text-white">{winner.name}</p>
                <span className="rounded-full bg-amber-200/10 px-2.5 py-1 text-[11px] font-medium text-amber-200 ring-1 ring-inset ring-amber-200/25">
                  Winner
                </span>
              </li>
            ))}
          </ol>
        </section>
      ) : null}

      <section className="mt-8">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-white">Guest list</h2>
            <p className="mt-1 text-xs text-white/40">
              {entries.length === 0
                ? "Nobody is in the raffle yet."
                : `${entries.length} ${entries.length === 1 ? "name" : "names"} in the drum.`}
            </p>
          </div>
          {entries.length > 0 ? (
            <form action={clearRaffle}>
              <ConfirmSubmit
                className={clearButtonClass}
                pendingLabel="Clearing…"
                message="This removes every guest and every winner so you can start a fresh raffle. Continue?"
              >
                Start over
              </ConfirmSubmit>
            </form>
          ) : null}
        </div>

        {entries.length === 0 ? (
          <p className={`${cardClass} mt-4 px-5 py-8 text-center text-sm text-white/45`}>
            Add the guest names above, then draw the first winner.
          </p>
        ) : (
          <ul className="mt-4 space-y-2">
            {entries.map((entry, index) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.03] px-4 py-3"
              >
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-white/[0.06] text-sm font-semibold text-white/50">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium text-white">{entry.name}</p>
                  <p className="mt-0.5 truncate text-xs text-white/45">
                    {entry.wonAt ? "Already won" : "Waiting for the draw"}
                  </p>
                </div>
                {entry.wonAt ? (
                  <span className="rounded-full bg-emerald-300/10 px-2.5 py-1 text-[11px] font-medium text-emerald-200 ring-1 ring-inset ring-emerald-300/20">
                    Winner
                  </span>
                ) : null}
                <form action={removeRaffleEntry}>
                  <input type="hidden" name="id" value={entry.id} />
                  <ConfirmSubmit
                    className={removeButtonClass}
                    pendingLabel="Removing…"
                    message={`Remove ${entry.name} from the raffle?`}
                  >
                    Remove
                  </ConfirmSubmit>
                </form>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
