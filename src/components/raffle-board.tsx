"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { drawRaffleWinner } from "@/app/actions";
import { playFanfare } from "@/lib/sound";
import { cardClass, drawButtonClass, secondaryButtonClass } from "./styles";

/** How long the names flash before the winner is revealed. */
const SPIN_MS = 2400;

type Phase = "idle" | "drawing" | "revealed" | "error";

export function RaffleBoard({
  names,
  remaining,
  total,
}: {
  names: string[];
  remaining: number;
  total: number;
}) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("idle");
  const [flicker, setFlicker] = useState(0);
  const [winner, setWinner] = useState<string | null>(null);
  // The count the server reported for the winning draw. The freshly rendered
  // `remaining` prop replaces it as soon as the refresh lands.
  const [winnerLeft, setWinnerLeft] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const running = useRef(false);
  const timer = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (timer.current !== null) window.clearInterval(timer.current);
    };
  }, []);

  async function draw() {
    if (running.current) return;
    running.current = true;
    setError(null);
    setWinner(null);
    setPhase("drawing");

    let tick = 0;
    timer.current = window.setInterval(() => {
      tick += 1;
      setFlicker(tick);
    }, 90);

    try {
      const [outcome] = await Promise.all([drawRaffleWinner(), wait(SPIN_MS)]);
      if (outcome.ok) {
        setWinner(outcome.name);
        setWinnerLeft(outcome.remaining);
        setPhase("revealed");
        playFanfare();
        // Refresh the guest list and winner badges behind the reveal card.
        router.refresh();
      } else {
        setError(outcome.error);
        setPhase("error");
      }
    } catch {
      setError("The draw did not finish. Check your connection and try again.");
      setPhase("error");
    } finally {
      if (timer.current !== null) {
        window.clearInterval(timer.current);
        timer.current = null;
      }
      running.current = false;
    }
  }

  if (phase === "drawing") {
    return (
      <div className={`${cardClass} relative overflow-hidden p-8 text-center`}>
        <div
          aria-hidden="true"
          className="draw-halo pointer-events-none absolute inset-x-0 -top-24 mx-auto size-72 rounded-full bg-amber-200/10 blur-3xl"
        />
        <div className="relative">
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
            Drawing a winner
          </p>
          <div className="relative mx-auto mt-7 grid size-28 place-items-center">
            <span
              aria-hidden="true"
              className="spin-slow absolute inset-0 rounded-full border border-amber-200/20"
            />
            <span
              aria-hidden="true"
              className="spin-slow-reverse absolute inset-3 rounded-full border border-dashed border-amber-200/30"
            />
            <span className="relative text-5xl">🎟️</span>
          </div>
          <p
            key={flicker}
            className="name-flicker mt-7 min-h-11 font-serif text-3xl leading-tight break-words text-white sm:text-4xl"
          >
            {names.length > 0 ? names[flicker % names.length] : "…"}
          </p>
          <p aria-live="polite" className="mt-3 text-sm text-white/55">
            Mixing the entries…
          </p>
        </div>
      </div>
    );
  }

  if (phase === "revealed" && winner) {
    const left = winnerLeft ?? remaining;
    return (
      <div className={`${cardClass} reveal-pop relative overflow-hidden p-8 text-center`}>
        <div
          aria-hidden="true"
          className="draw-halo pointer-events-none absolute inset-x-0 -top-24 mx-auto size-72 rounded-full bg-amber-200/15 blur-3xl"
        />
        <div className="relative">
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
            🎉 Winner
          </p>
          <div className="mx-auto mt-5 grid size-20 place-items-center rounded-full border border-amber-200/30 bg-amber-200/10 text-4xl shadow-[0_0_45px_-10px_rgba(232,195,122,0.65)]">
            🏆
          </div>
          <h2 className="mt-5 font-serif text-4xl leading-tight break-words text-white">
            {winner}
          </h2>
          <p className="mt-3 text-sm text-white/50">
            {left > 0
              ? `${left} ${left === 1 ? "guest is" : "guests are"} still waiting for a turn.`
              : "That was the last guest on the list."}
          </p>
          <div className="mt-7 flex flex-col gap-2 sm:flex-row sm:justify-center">
            {left > 0 ? (
              <button type="button" onClick={draw} className={`${drawButtonClass} sm:w-auto sm:px-8`}>
                Draw another winner
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => setPhase("idle")}
              className={`${secondaryButtonClass} py-3`}
            >
              Back to the draw
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`${cardClass} relative overflow-hidden p-8 text-center`}>
      <div
        aria-hidden="true"
        className="draw-halo pointer-events-none absolute inset-x-0 -top-28 mx-auto size-72 rounded-full bg-amber-200/10 blur-3xl"
      />
      <div className="relative">
        <div className="relative mx-auto grid size-20 place-items-center">
          <span aria-hidden="true" className="spin-slow absolute inset-0 rounded-full border border-amber-200/20" />
          <span
            aria-hidden="true"
            className="spin-slow-reverse absolute inset-2 rounded-full border border-dashed border-amber-200/20"
          />
          <span className="grid size-14 place-items-center rounded-2xl border border-amber-200/25 bg-linear-to-br from-amber-200/20 via-amber-200/[0.06] to-transparent text-3xl shadow-[0_0_45px_-10px_rgba(232,195,122,0.55)]">
            🎟️
          </span>
        </div>

        <h2 className="mt-6 font-serif text-3xl text-white">The raffle draw</h2>
        <p className="mx-auto mt-3 max-w-sm text-sm leading-relaxed text-white/55">
          {total === 0
            ? "Add the guest names above, then come back to draw the first winner."
            : remaining > 0
              ? `${remaining} of ${total} ${total === 1 ? "guest is" : "guests are"} in the drum. Each winner is picked at random and taken out of the next draw.`
              : `All ${total} ${total === 1 ? "guest has" : "guests have"} won. Add more names or start over for another round.`}
        </p>

        {error ? (
          <p role="alert" className="mx-auto mt-4 max-w-sm rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200">
            {error}
          </p>
        ) : null}

        <button
          type="button"
          onClick={draw}
          disabled={remaining === 0}
          className={`${drawButtonClass} mt-7`}
        >
          {remaining > 0 ? "Draw a winner" : "All winners drawn"}
        </button>
        <p className="mt-4 text-[11px] text-white/35">
          {total > 1 ? "One winner per tap — nobody wins twice." : "Everyone has one chance to win."}
        </p>
      </div>
    </div>
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
