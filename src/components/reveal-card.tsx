import type { CSSProperties } from "react";
import { cardClass } from "./styles";

const CONFETTI_COLORS = ["#e8c37a", "#8be0b8", "#f07878", "#f7ecd2", "#91c9ff"];

export function RevealCard({
  username,
  animate = false,
}: {
  username: string;
  animate?: boolean;
}) {
  return (
    <div
      className={`${cardClass} relative overflow-hidden border-amber-200/25 bg-linear-to-b from-amber-200/[0.12] via-white/[0.04] to-white/[0.02] p-8 text-center max-sm:bg-none ${
        animate ? "reveal-pop" : ""
      }`}
    >
      {animate ? <Confetti /> : null}

      <div className="relative">
        <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/80">
          Your secret gift partner
        </p>

        <div className="relative mx-auto mt-6 grid size-20 place-items-center">
          <span
            aria-hidden="true"
            className="absolute inset-0 rounded-full bg-amber-200/15 blur-md"
          />
          <span className="gift-float relative grid size-16 place-items-center rounded-2xl border border-amber-200/30 bg-linear-to-br from-amber-200/20 to-transparent text-3xl">
            🎁
          </span>
        </div>

        <h1 className="mt-5 bg-linear-to-b from-white via-amber-50 to-amber-200 bg-clip-text font-serif text-4xl leading-tight break-words text-transparent sm:text-5xl">
          {username}
        </h1>

        <p className="mx-auto mt-5 max-w-sm text-sm leading-relaxed text-white/55">
          You are buying a gift for{" "}
          <span className="font-medium text-white/85">{username}</span>. Keep it a secret until
          the exchange.
        </p>

        <p className="mt-8 rounded-2xl border border-white/10 bg-black/25 px-4 py-3 text-xs leading-relaxed text-white/40">
          Your partner is locked in — one draw per person. If something looks wrong, talk to the
          organiser.
        </p>
      </div>
    </div>
  );
}

function Confetti() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      {Array.from({ length: 28 }, (_, index) => {
        const left = (index * 37 + 11) % 100;
        const size = 5 + (index % 3) * 2;
        const style = {
          left: `${left}%`,
          width: size,
          height: size * 1.8,
          backgroundColor: CONFETTI_COLORS[index % CONFETTI_COLORS.length],
          borderRadius: index % 2 === 0 ? 9999 : 2,
          animationDelay: `${(index % 7) * 0.18}s`,
          animationDuration: `${2 + (index % 5) * 0.3}s`,
          "--drift": `${(index % 2 === 0 ? 1 : -1) * (12 + (index % 4) * 14)}px`,
        } as CSSProperties;

        return <span key={index} className="confetti-piece" style={style} />;
      })}
    </div>
  );
}
