import Link from "next/link";
import { cardClass, secondaryButtonClass } from "@/components/styles";
import { getSession } from "@/lib/session";
import { readStore } from "@/lib/store";
import { listWishImageIds } from "@/lib/wish-image";

export const dynamic = "force-dynamic";

export default async function WishesPage() {
  const [store, imageIds, session] = await Promise.all([
    readStore(),
    listWishImageIds(),
    getSession(),
  ]);

  const me = session?.role === "participant"
    ? store.participants.find((participant) => participant.id === session.sub)
    : undefined;
  // The person this participant buys for, whose list is highlighted below.
  const partnerId = me?.gifteeId ?? null;

  const listed = store.participants.filter(
    (participant) => participant.wishes.length > 0 || imageIds.has(participant.id),
  );

  return (
    <main className="mx-auto w-full max-w-2xl px-5 py-10 sm:py-14">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">Year-end party</p>
          <h1 className="mt-2 font-serif text-3xl text-white">Wish lists</h1>
          <p className="mt-2 text-sm text-white/50">
            What everyone is hoping for. Someone&apos;s gift partner is highlighted for them.
          </p>
        </div>
        <Link href={me ? "/exchange" : "/"} className={secondaryButtonClass}>
          {me ? "My draw" : "Back"}
        </Link>
      </header>

      {listed.length === 0 ? (
        <p className={`${cardClass} mt-8 px-5 py-10 text-center text-sm text-white/45`}>
          Nobody has written a wish list yet. Sign in to add yours.
        </p>
      ) : (
        <ul className="mt-8 space-y-3">
          {listed.map((participant) => {
            const isPartner = participant.id === partnerId;
            return (
              <li
                key={participant.id}
                className={`${cardClass} p-5 sm:p-6 ${
                  isPartner ? "border-amber-200/50 ring-1 ring-amber-200/30" : ""
                }`}
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="text-base font-semibold text-white">{participant.username}</h2>
                  {isPartner ? (
                    <span className="rounded-full bg-amber-200/15 px-2.5 py-1 text-[11px] font-medium text-amber-100 ring-1 ring-inset ring-amber-200/30">
                      Your gift partner
                    </span>
                  ) : null}
                </div>

                {participant.wishes.length > 0 ? (
                  <ol className="mt-3 space-y-1.5">
                    {participant.wishes.map((wish, index) => (
                      <li key={index} className="flex gap-3 text-sm leading-relaxed text-white/70">
                        <span className="text-amber-200/60">{index + 1}.</span>
                        <span className="break-words">{wish}</span>
                      </li>
                    ))}
                  </ol>
                ) : null}

                {imageIds.has(participant.id) ? (
                  <img
                    src={`/api/wish-image/${participant.id}`}
                    alt={`${participant.username}'s wish list`}
                    className="mt-4 w-full rounded-2xl border border-white/10 bg-black/20 object-contain"
                  />
                ) : null}
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
