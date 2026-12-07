export type FormState = {
  /** A message to show under the form. */
  error?: string;
  /** A confirmation to show after a successful submit. */
  message?: string;
  /** Bumped on every success so client forms know when to reset. */
  okCount: number;
};

export const initialFormState: FormState = { okCount: 0 };

export type DrawResult = { ok: true; giftee: string } | { ok: false; error: string };

export type RaffleDrawResult =
  | { ok: true; name: string; remaining: number }
  | { ok: false; error: string };
