"use client";

import { useEffect, useRef, useState } from "react";
import { drawGift } from "@/app/actions";
import { playFanfare, startDrawSoundtrack, unlockAudio } from "@/lib/sound";
import { RevealCard } from "./reveal-card";
import { cardClass, drawButtonClass, primaryButtonClass } from "./styles";

const DRAW_MS = 6000;
const STEPS = [
  "Shuffling the names…",
  "Making sure nobody picks themselves…",
  "Locking the secret list…",
  "Sealing your envelope…",
  "Moment of truth…",
];
const EMOJIS = ["🎁", "✨", "🎉", "🔒", "🎀"];

type Phase = "idle" | "drawing" | "revealed" | "error";

export function DrawExperience({ username, names }: { username: string; names: string[] }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [percent, setPercent] = useState(0);
  const [flicker, setFlicker] = useState(0);
  const [giftee, setGiftee] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [muted, setMuted] = useState(false);
  const running = useRef(false);
  const mutedRef = useRef(muted);
  const startRef = useRef(0);
  const soundCancelRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    mutedRef.current = muted;
  }, [muted]);

  // The visuals follow the clock recorded at the tap; only the drawing is driven
  // by animation frames, and the drumroll is scheduled on the audio clock so it
  // keeps time even if frames are throttled.
  useEffect(() => {
    return () => {
      soundCancelRef.current?.();
      soundCancelRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (phase !== "drawing") return undefined;

    let frame = 0;
    let flickers = 0;
    let nextFlickerAt = 0;

    const advance = (now: number) => {
      const progress = Math.min(1, Math.max(0, (now - startRef.current) / DRAW_MS));
      const next = Math.round(progress * 100);
      setPercent((current) => (current === next ? current : next));

      // Names whip past faster and faster as the draw closes in.
      if (now >= nextFlickerAt) {
        nextFlickerAt = now + (160 - progress * 110);
        flickers += 1;
        setFlicker(flickers);
      }

      return progress;
    };

    const tick = (now: number) => {
      if (advance(now) < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    // Browsers starve requestAnimationFrame in hidden or occluded tabs, which
    // would freeze the countdown; a timer keeps the build-up moving anyway.
    const fallback = window.setInterval(() => advance(performance.now()), 100);

    return () => {
      cancelAnimationFrame(frame);
      window.clearInterval(fallback);
    };
  }, [phase]);

  function stopSoundtrack() {
    soundCancelRef.current?.();
    soundCancelRef.current = null;
  }

  function toggleSound() {
    const next = !mutedRef.current;
    mutedRef.current = next;
    setMuted(next);

    if (next) {
      stopSoundtrack();
    } else if (phase === "drawing") {
      // Turning sound back on mid-draw: play the part that is left.
      const remaining = Math.max(0, DRAW_MS - (performance.now() - startRef.current));
      if (remaining > 100) soundCancelRef.current = startDrawSoundtrack(remaining);
    }
  }

  async function beginDraw() {
    if (running.current) return;
    running.current = true;
    setError(null);
    setGiftee(null);
    setPercent(0);
    startRef.current = performance.now();
    setPhase("drawing");

    // Both calls must happen inside this tap for browsers to allow the audio,
    // but the draw never waits on it: `resume()` can stay pending for seconds in
    // a hidden tab, which used to collapse the countdown and reveal instantly.
    void unlockAudio();
    stopSoundtrack();
    if (!mutedRef.current) soundCancelRef.current = startDrawSoundtrack(DRAW_MS);

    try {
      const remaining = Math.max(0, DRAW_MS - (performance.now() - startRef.current));
      const [outcome] = await Promise.all([drawGift(), wait(remaining)]);
      if (outcome.ok) {
        setGiftee(outcome.giftee);
        setPhase("revealed");
        if (!mutedRef.current) playFanfare();
      } else {
        stopSoundtrack();
        setError(outcome.error);
        setPhase("error");
      }
    } catch {
      stopSoundtrack();
      setError("The draw did not finish. Check your connection and try again.");
      setPhase("error");
    } finally {
      running.current = false;
    }
  }

  if (phase === "revealed" && giftee) {
    return <RevealCard username={giftee} animate />;
  }

  if (phase === "error") {
    return (
      <div className={`${cardClass} p-8 text-center`}>
        <div className="mx-auto grid size-14 place-items-center rounded-full border border-white/10 bg-white/[0.05] text-2xl">
          🎁
        </div>
        <h1 className="mt-6 font-serif text-3xl text-white">The draw stalled</h1>
        <p className="mx-auto mt-3 max-w-xs text-sm leading-relaxed text-white/55">{error}</p>
        <button type="button" onClick={beginDraw} className={`${primaryButtonClass} mt-6`}>
          Try again
        </button>
      </div>
    );
  }

  if (phase === "drawing") {
    const step = Math.min(STEPS.length - 1, Math.floor((percent / 100) * STEPS.length));
    const secondsLeft = Math.max(
      0,
      Math.ceil(((100 - percent) / 100) * (DRAW_MS / 1000)),
    );
    const finale = secondsLeft <= 3 && secondsLeft > 0;

    return (
      <div
        className={`${cardClass} relative overflow-hidden p-8 text-center ${
          finale ? "finale-shake" : ""
        }`}
      >
        <SoundToggle muted={muted} onToggle={toggleSound} />

        <div
          aria-hidden="true"
          className={`draw-halo ${finale ? "finale-halo" : ""} pointer-events-none absolute inset-x-0 -top-24 mx-auto size-72 rounded-full bg-amber-200/10 blur-3xl`}
        />

        <div className="relative">
          <p className="text-[11px] uppercase tracking-[0.3em] text-amber-200/70">
            The draw is happening
          </p>

          <div className="relative mx-auto mt-7 grid size-28 place-items-center">
            <span
              aria-hidden="true"
              className="absolute inset-0 rounded-full border border-amber-200/20"
            />
            <span
              aria-hidden="true"
              className="spin-slow absolute inset-2 rounded-full border border-dashed border-amber-200/30"
            />
            <span
              aria-hidden="true"
              className="spin-slow-reverse absolute inset-6 rounded-full border border-amber-200/15"
            />
            {finale ? (
              <span
                aria-hidden="true"
                className="finale-ring absolute inset-0 rounded-full border-2 border-amber-200/50"
              />
            ) : null}
            <span className="relative text-5xl">
              {finale ? (
                <span
                  key={secondsLeft}
                  className="countdown-pop inline-block tabular-nums text-amber-200"
                >
                  {secondsLeft}
                </span>
              ) : (
                EMOJIS[flicker % EMOJIS.length]
              )}
            </span>
          </div>

          <p
            key={flicker}
            className={`name-flicker mt-7 min-h-11 font-serif text-3xl leading-tight break-words text-white sm:text-4xl ${
              finale ? "finale-name" : ""
            }`}
          >
            {names.length > 0 ? names[flicker % names.length] : "…"}
          </p>

          <p aria-live="polite" className="mt-3 min-h-5 text-sm text-white/55">
            {percent >= 100 ? "Revealing…" : finale ? "Get ready to reveal…" : STEPS[step]}
          </p>

          <div
            role="progressbar"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={percent}
            aria-label="Draw progress"
            className="mt-7 h-2 overflow-hidden rounded-full bg-white/10"
          >
            <div
              className="progress-shine h-full rounded-full bg-linear-to-r from-amber-300 via-amber-100 to-amber-300"
              style={{ width: `${percent}%` }}
            />
          </div>
          <p className="mt-3 text-[11px] tabular-nums text-white/35">{percent}%</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`${cardClass} relative overflow-hidden p-8 text-center`}>
      <SoundToggle muted={muted} onToggle={toggleSound} />

      <div
        aria-hidden="true"
        className="draw-halo pointer-events-none absolute inset-x-0 -top-28 mx-auto size-72 rounded-full bg-amber-200/10 blur-3xl"
      />

      <div className="relative">
        <div className="relative mx-auto grid size-20 place-items-center">
          <span
            aria-hidden="true"
            className="spin-slow absolute inset-0 rounded-full border border-amber-200/20"
          />
          <span
            aria-hidden="true"
            className="spin-slow-reverse absolute inset-2 rounded-full border border-dashed border-amber-200/20"
          />
          <span className="gift-float grid size-14 place-items-center rounded-2xl border border-amber-200/25 bg-linear-to-br from-amber-200/20 via-amber-200/[0.06] to-transparent text-3xl shadow-[0_0_45px_-10px_rgba(232,195,122,0.55)]">
            🎁
          </span>
        </div>

        <p className="mt-6 text-[11px] uppercase tracking-[0.3em] text-amber-200/70">Signed in</p>
        <h1 className="mt-2 font-serif text-3xl break-words text-white sm:text-4xl">{username}</h1>
        <p className="mx-auto mt-4 max-w-xs text-sm leading-relaxed text-white/55">
          Everyone brings one gift. Tap below to find out whose gift you are buying — the draw is
          random and yours alone.
        </p>

        <button type="button" onClick={beginDraw} className={`${drawButtonClass} mt-7`}>
          Draw my gift partner
        </button>
        <p className="mt-4 text-[11px] text-white/35">
          One draw per person — about 6 seconds of suspense.
        </p>
      </div>
    </div>
  );
}

function SoundToggle({ muted, onToggle }: { muted: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-pressed={!muted}
      aria-label={muted ? "Turn sound on" : "Mute sound"}
      title={muted ? "Turn sound on" : "Mute sound"}
      className="absolute top-4 right-4 z-10 grid size-9 place-items-center rounded-full border border-white/10 bg-black/30 text-sm text-white/60 transition hover:border-amber-200/40 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200"
    >
      {muted ? "🔇" : "🔊"}
    </button>
  );
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
