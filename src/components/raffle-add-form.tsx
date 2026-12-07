"use client";

import { useActionState, useEffect, useRef } from "react";
import { addRaffleEntries } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { errorClass, inputClass, primaryButtonClass } from "./styles";

export function RaffleAddForm({ remainingSlots }: { remainingSlots: number }) {
  const [state, formAction, pending] = useActionState(addRaffleEntries, initialFormState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.okCount > 0) formRef.current?.reset();
  }, [state.okCount]);

  return (
    <form ref={formRef} action={formAction} className="mt-4">
      <label htmlFor="raffle-names" className="sr-only">
        Guest names, one per line
      </label>
      <textarea
        id="raffle-names"
        name="names"
        required
        rows={5}
        autoComplete="off"
        spellCheck={false}
        placeholder={"One guest per line, e.g.\nMaria Santos\nJuan dela Cruz\nAna Reyes"}
        className={`${inputClass} resize-y leading-relaxed`}
      />
      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-[11px] text-white/35">
          {remainingSlots > 0
            ? `Room for ${remainingSlots} more ${remainingSlots === 1 ? "name" : "names"}.`
            : "The guest list is full."}
        </p>
        <button
          type="submit"
          disabled={pending || remainingSlots <= 0}
          className={`${primaryButtonClass} sm:w-auto sm:px-6`}
        >
          {pending ? "Adding…" : "Add guests"}
        </button>
      </div>
      {state.error ? (
        <p role="alert" className={`${errorClass} mt-3`}>
          {state.error}
        </p>
      ) : null}
      {state.message ? (
        <p className="mt-3 rounded-xl border border-emerald-300/20 bg-emerald-400/10 px-3 py-2 text-sm text-emerald-200">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}
