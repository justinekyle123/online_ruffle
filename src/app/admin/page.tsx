import Link from "next/link";
import { redirect } from "next/navigation";
import { AdminLoginForm } from "@/components/admin-login-form";
import { cardClass } from "@/components/styles";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function AdminLoginPage() {
  const session = await getSession();
  if (session?.role === "admin") redirect("/admin/dashboard");

  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-5 py-12">
      <div className="w-full max-w-sm">
        <p className="text-center text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
          Organiser
        </p>
        <h1 className="mt-3 text-center font-serif text-3xl text-white">Admin console</h1>
        <p className="mt-2 text-center text-sm text-white/45">
          Add usernames and watch the draw come together.
        </p>

        <div className={`${cardClass} mt-7 p-6`}>
          <AdminLoginForm />
          <p className="mt-5 rounded-xl border border-amber-200/15 bg-amber-200/[0.06] px-3 py-2 text-[11px] leading-relaxed text-amber-100/70">
            The organiser password is separate from the starter password participants use.
          </p>
        </div>

        <p className="mt-6 text-center text-xs">
          <Link href="/" className="text-white/40 transition hover:text-amber-200">
            ← Back to participant sign in
          </Link>
        </p>
      </div>
    </main>
  );
}
