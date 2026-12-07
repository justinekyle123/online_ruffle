"use client";

import { useActionState } from "react";
import { saveWishes } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { errorClass, inputClass, primaryButtonClass } from "./styles";

export function WishListForm({ wishes }: { wishes: string[] }) {
  const [state, formAction, pending] = useActionState(saveWishes, initialFormState);

  return (
    <form action={formAction} className="mt-4 space-y-3">
      <label htmlFor="wishes" className="sr-only">
        Your wish list, one gift per line
      </label>
      <textarea
        id="wishes"
        name="wishes"
        rows={4}
        defaultValue={wishes.join("\n")}
        placeholder={"A cookbook\nWarm socks\nSomething for the kitchen"}
        className={`${inputClass} resize-y leading-6`}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] text-white/35">Up to 10 wishes, one per line.</p>
        <button
          type="submit"
          disabled={pending}
          className={`${primaryButtonClass} w-auto px-5 py-2`}
        >
          {pending ? "Saving…" : "Save wish list"}
        </button>
      </div>
      {state.error ? (
        <p role="alert" className={errorClass}>
          {state.error}
        </p>
      ) : null}
      {state.okCount > 0 && !state.error ? (
        <p className="text-xs text-emerald-200/80">Saved — everyone can see your list now.</p>
      ) : null}
    </form>
  );
}
