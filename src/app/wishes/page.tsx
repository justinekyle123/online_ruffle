import Link from "next/link";
import { WishListSearch } from "@/components/wish-list-search";
import { cardClass, secondaryButtonClass } from "@/components/styles";
import { getSession } from "@/lib/session";
import { readStore } from "@/lib/store";
import { listWishPhotos } from "@/lib/wish-image";

export const dynamic = "force-dynamic";

export default async function WishesPage() {
  const [store, photos, session] = await Promise.all([
    readStore(),
    listWishPhotos(),
    getSession(),
  ]);

  const me =
    session?.role === "participant"
      ? store.participants.find((participant) => participant.id === session.sub)
      : undefined;

  const people = store.participants
    .filter(
      (participant) =>
        participant.wishes.length > 0 || (photos.get(participant.id)?.length ?? 0) > 0,
    )
    .map((participant) => ({
      id: participant.id,
      username: participant.username,
      wishes: participant.wishes,
      photoSlots: photos.get(participant.id) ?? [],
    }));

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-10 sm:px-5 sm:py-14">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">Year-end party</p>
          <h1 className="mt-2 font-serif text-3xl text-white">Wish lists</h1>
          <p className="mt-2 text-sm text-white/50">What everyone is hoping for.</p>
        </div>
        <Link href={me ? "/exchange" : "/"} className={secondaryButtonClass}>
          {me ? "My draw" : "Back"}
        </Link>
      </header>

      {people.length === 0 ? (
        <p className={`${cardClass} mt-8 px-5 py-10 text-center text-sm text-white/45`}>
          Nobody has written a wish list yet. Sign in to add yours.
        </p>
      ) : (
        <WishListSearch people={people} />
      )}
    </main>
  );
}
