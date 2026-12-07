import Link from "next/link";
import { cardClass, secondaryButtonClass } from "@/components/styles";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function WishesPage() {
  const store = await readStore();
  const withWishes = store.participants.filter((participant) => participant.wishes.length > 0);

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10 sm:py-14">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">Year-end party</p>
          <h1 className="mt-2 font-serif text-3xl text-white">Wish lists</h1>
          <p className="mt-2 text-sm text-white/50">
            What everyone is hoping for. Gift ideas only — the draw stays secret.
          </p>
        </div>
        <Link href="/" className={secondaryButtonClass}>
          Back
        </Link>
      </header>

      {withWishes.length === 0 ? (
        <p className={`${cardClass} mt-8 px-5 py-10 text-center text-sm text-white/45`}>
          Nobody has written a wish list yet. Sign in to add yours.
        </p>
      ) : (
        <ul className="mt-8 space-y-3">
          {withWishes.map((participant) => (
            <li key={participant.id} className={`${cardClass} p-5 sm:p-6`}>
              <h2 className="text-base font-semibold text-white">{participant.username}</h2>
              <ol className="mt-3 space-y-1.5">
                {participant.wishes.map((wish, index) => (
                  <li key={index} className="flex gap-3 text-sm leading-relaxed text-white/70">
                    <span className="text-amber-200/60">{index + 1}.</span>
                    <span className="break-words">{wish}</span>
                  </li>
                ))}
              </ol>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
