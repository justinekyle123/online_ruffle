import Link from "next/link";
import { redirect } from "next/navigation";
import { LoginForm } from "@/components/login-form";
import { cardClass } from "@/components/styles";
import { DEFAULT_PASSWORD } from "@/lib/password";
import { getSession } from "@/lib/session";
import { readStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const session = await getSession();
  if (session?.role === "admin") redirect("/admin/dashboard");
  if (session?.role === "participant") redirect("/exchange");

  const store = await readStore();
  const count = store.participants.length;

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-4 py-10 sm:px-5 sm:py-12">
      <div className="w-full max-w-md">
        <div className="text-center">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.04] px-3 py-1 text-[11px] uppercase tracking-[0.28em] text-amber-200/80">
            Year-end party
          </span>
          <h1 className="mt-6 font-serif text-4xl leading-[1.1] text-white sm:text-5xl">
            Secret Gift
            <br />
            Exchange
          </h1>
          <p className="mt-4 text-sm text-white/55">Draw a name. Keep it secret. Bring a gift.</p>
        </div>

        <div className={`${cardClass} mt-8 p-6 sm:p-8`}>
          <h2 className="text-lg font-semibold text-white">Join the exchange</h2>
          <p className="mt-1 text-sm text-white/50">
            Pick your name and sign in with the starter password.
          </p>
          <LoginForm
            usernames={store.participants.map((participant) => participant.username)}
            starterPassword={DEFAULT_PASSWORD}
          />

          <div className="mt-6 flex items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-white/40">
            <span>
              {count === 0
                ? "The list is still being built"
                : `${count} ${count === 1 ? "person" : "people"} on the list`}
            </span>
            <span className="flex shrink-0 items-center gap-3">
              <Link href="/wishes" className="transition hover:text-amber-200">
                Wish lists →
              </Link>
              <Link href="/admin" className="transition hover:text-amber-200">
                Organiser →
              </Link>
            </span>
          </div>
        </div>

        <ol className="mt-6 flex items-center justify-center gap-2 text-[11px] text-white/30">
          <li>Organiser adds you</li>
          <li aria-hidden="true">·</li>
          <li>Sign in</li>
          <li aria-hidden="true">·</li>
          <li>Set a password</li>
          <li aria-hidden="true">·</li>
          <li>Draw your partner</li>
        </ol>
      </div>
    </main>
  );
}
