export type FormState = {
  /** A message to show under the form. */
  error?: string;
  /** Bumped on every success so client forms know when to reset. */
  okCount: number;
};

export const initialFormState: FormState = { okCount: 0 };

export type DrawResult = { ok: true; giftee: string } | { ok: false; error: string };
