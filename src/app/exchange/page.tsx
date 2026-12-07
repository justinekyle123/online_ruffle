import Link from "next/link";
import { redirect } from "next/navigation";
import { signOut } from "@/app/actions";
import { DrawExperience } from "@/components/draw-experience";
import { RevealCard } from "@/components/reveal-card";
import { SetPasswordForm } from "@/components/set-password-form";
import { WishImageForm } from "@/components/wish-image-form";
import { WishListForm } from "@/components/wish-list-form";
import { cardClass, secondaryButtonClass } from "@/components/styles";
import { getSession } from "@/lib/session";
import { readStore } from "@/lib/store";
import { listWishPhotos } from "@/lib/wish-image";

export const dynamic = "force-dynamic";

export default async function ExchangePage() {
  const session = await getSession();
  if (!session || session.role !== "participant") redirect("/");

  const store = await readStore();
  const me = store.participants.find((participant) => participant.id === session.sub);

  if (!me) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
        <div className={`${cardClass} w-full max-w-sm p-8 text-center`}>
          <h1 className="font-serif text-2xl text-white">You are not on the list</h1>
          <p className="mt-3 text-sm leading-relaxed text-white/55">
            Your username is no longer on the gift exchange list. Ask the organiser to add you
            back, then sign in again.
          </p>
          <form action={signOut} className="mt-6">
            <button type="submit" className={`${secondaryButtonClass} w-full`}>
              Back to sign in
            </button>
          </form>
        </div>
      </main>
    );
  }

  const giftee = me.gifteeId
    ? store.participants.find((participant) => participant.id === me.gifteeId)
    : undefined;
  const revealed = Boolean(me.drawnAt && giftee);
  const needsPassword = !me.passwordHash;
  const photos = await listWishPhotos();

  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-xl flex-col px-4 py-6 sm:px-5 sm:py-12">
      <header className="flex items-center justify-between gap-4">
        <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">Year-end party</p>
        <form action={signOut}>
          <button type="submit" className={secondaryButtonClass}>
            Sign out
          </button>
        </form>
      </header>

      <div className="flex flex-1 flex-col justify-center py-10">
        {needsPassword ? (
          <div className={`${cardClass} p-8`}>
            <div className="mx-auto grid size-14 place-items-center rounded-full border border-amber-200/20 bg-amber-200/10 text-2xl">
              🔐
            </div>
            <p className="mt-6 text-center text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
              One quick step
            </p>
            <h1 className="mt-2 text-center font-serif text-3xl break-words text-white">
              Hi {me.username}
            </h1>
            <p className="mx-auto mt-3 max-w-sm text-center text-sm leading-relaxed text-white/55">
              Choose your own password before the draw. Everyone starts with the same starter
              password, so this keeps your gift partner private.
            </p>
            <SetPasswordForm />
          </div>
        ) : revealed && giftee ? (
          <RevealCard username={giftee.username} />
        ) : (
          <DrawExperience
            username={me.username}
            names={store.participants.map((participant) => participant.username)}
          />
        )}
      </div>

      <section className={`${cardClass} mt-4 p-6`}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-white">Your wish list</h2>
          <Link
            href="/wishes"
            className="inline-flex items-center gap-2 rounded-full border border-amber-200/35 bg-amber-200/10 px-3.5 py-2 text-sm font-semibold text-amber-100 transition hover:border-amber-200/60 hover:bg-amber-200/15 hover:text-amber-50"
          >
            <span aria-hidden="true">🎁</span>
            View wish lists
          </Link>
        </div>
        <p className="mt-1 text-xs text-white/45">
          Tell everyone what you would like. Only your list is shared, never your draw.
        </p>
        <WishListForm wishes={me.wishes} />
        <WishImageForm participantId={me.id} photoSlots={photos.get(me.id) ?? []} />
      </section>

      <p className="mt-6 text-center text-xs text-white/30">Only you can see your draw.</p>
    </main>
  );
}
