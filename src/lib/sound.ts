"use client";

/**
 * Tiny Web Audio kit for the draw build-up. Everything is synthesised in the
 * browser, so the app ships no audio files.
 *
 * The drumroll is scheduled up front against the audio clock instead of being
 * fired from animation frames: browsers pause `requestAnimationFrame` in
 * background/occluded tabs, and a drum driven by frames stops dead there (and
 * then bursts late when the tab wakes). The audio clock keeps perfect time
 * regardless.
 */

let context: AudioContext | null = null;

function audioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const Ctor =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  if (!context) context = new Ctor();
  return context;
}

/** Call from the tap that starts the draw so later sounds are allowed. */
export function unlockAudio(): Promise<void> {
  const ctx = audioContext();
  if (!ctx) return Promise.resolve();
  if (ctx.state === "running") return Promise.resolve();
  return ctx.resume().catch(() => {});
}

type ToneOptions = {
  type?: OscillatorType;
  frequency: number;
  duration?: number;
  volume?: number;
  slideTo?: number;
};

/** Schedules one note at an absolute AudioContext time. */
function tone(ctx: AudioContext, at: number, options: ToneOptions): OscillatorNode {
  const { type = "sine", frequency, duration = 0.2, volume = 0.15, slideTo } = options;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(frequency, at);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, at + duration);

  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(volume, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);

  osc.connect(gain).connect(ctx.destination);
  osc.start(at);
  osc.stop(at + duration + 0.05);
  return osc;
}

/**
 * Schedules the whoosh and the accelerating drumroll for a draw that lasts
 * `durationMs`. Returns a cancel function for unmounting or muting mid-draw.
 */
export function startDrawSoundtrack(durationMs: number): () => void {
  const ctx = audioContext();
  if (!ctx) return () => {};

  const oscillators: OscillatorNode[] = [];

  const schedule = () => {
    const base = ctx.currentTime + 0.02;
    const duration = Math.max(0.5, durationMs / 1000);

    oscillators.push(
      tone(ctx, base, { type: "sine", frequency: 180, slideTo: 900, duration: 0.45, volume: 0.08 }),
    );

    // Beats land closer together as the draw closes in: 160 ms → 50 ms.
    let at = 0;
    while (at < duration) {
      const progress = Math.min(1, at / duration);
      oscillators.push(
        tone(ctx, base + at, {
          type: "triangle",
          frequency: 320 + progress * 380,
          duration: 0.055,
          volume: 0.05 + progress * 0.05,
        }),
        tone(ctx, base + at, {
          type: "sine",
          frequency: 105,
          slideTo: 58,
          duration: 0.13,
          volume: 0.07 + progress * 0.13,
        }),
      );
      at += 0.16 - progress * 0.11;
    }
  };

  if (ctx.state === "running") schedule();
  else void ctx.resume().then(schedule).catch(() => {});

  return () => {
    for (const osc of oscillators) {
      try {
        osc.stop();
      } catch {
        // Already stopped or never started — nothing to clean up.
      }
    }
    oscillators.length = 0;
  };
}

/** Rising fanfare for the actual reveal. */
export function playFanfare() {
  const ctx = audioContext();
  if (!ctx) return;

  const fanfare = () => {
    const base = ctx.currentTime + 0.01;
    [523.25, 659.25, 783.99, 1046.5].forEach((frequency, index) => {
      tone(ctx, base + index * 0.085, {
        type: "triangle",
        frequency,
        duration: 0.55,
        volume: 0.16,
      });
    });

    // Sparkly tail so the name feels like it lands.
    tone(ctx, base + 0.34, { type: "sine", frequency: 1567.98, duration: 1.1, volume: 0.07 });
    tone(ctx, base + 0.46, { type: "sine", frequency: 2093, duration: 0.9, volume: 0.045 });
  };

  if (ctx.state === "running") {
    fanfare();
    return;
  }
  void ctx
    .resume()
    .then(fanfare)
    .catch(() => {});
}
