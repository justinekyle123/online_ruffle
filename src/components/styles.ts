// On phones the card chrome is dropped so forms sit flush on the page and feel
// like a native screen; from sm upwards the floating card comes back.
export const cardClass =
  "rounded-3xl border border-white/10 bg-white/[0.045] shadow-[0_24px_80px_-24px_rgba(0,0,0,0.9)] backdrop-blur max-sm:rounded-none max-sm:border-0 max-sm:bg-transparent max-sm:shadow-none max-sm:backdrop-blur-none";

export const inputClass =
  "w-full rounded-xl border border-white/10 bg-black/30 px-4 py-3 text-[15px] text-white placeholder:text-white/25 transition focus:border-amber-200/60 focus:outline-none focus:ring-2 focus:ring-amber-200/20";

export const labelClass =
  "block text-xs font-medium uppercase tracking-wider text-white/40";

export const primaryButtonClass =
  "inline-flex w-full items-center justify-center rounded-xl bg-amber-200 px-5 py-3 text-sm font-semibold text-emerald-950 transition hover:bg-amber-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 disabled:cursor-not-allowed disabled:opacity-60";

export const drawButtonClass =
  "draw-cta inline-flex w-full items-center justify-center rounded-xl bg-amber-200 px-5 py-3.5 text-base font-semibold text-emerald-950 shadow-[0_18px_50px_-20px_rgba(232,195,122,0.9)] transition duration-200 hover:bg-amber-100 hover:shadow-[0_22px_60px_-18px_rgba(232,195,122,0.9)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60";

export const secondaryButtonClass =
  "inline-flex items-center justify-center rounded-full border border-white/15 px-4 py-2 text-sm text-white/70 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-50";

export const errorClass =
  "rounded-xl border border-rose-400/20 bg-rose-500/10 px-3 py-2 text-sm text-rose-200";
