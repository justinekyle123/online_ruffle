"use client";

import { useActionState, useEffect, useRef } from "react";
import { addParticipant } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { errorClass, inputClass, primaryButtonClass } from "./styles";

export function AddParticipantForm() {
  const [state, formAction, pending] = useActionState(addParticipant, initialFormState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.okCount > 0) formRef.current?.reset();
  }, [state.okCount]);

  return (
    <form ref={formRef} action={formAction} className="mt-4">
      <div className="flex flex-col gap-3 sm:flex-row">
        <label htmlFor="new-username" className="sr-only">
          New username
        </label>
        <input
          id="new-username"
          name="username"
          required
          autoComplete="off"
          spellCheck={false}
          placeholder="Add a username, e.g. Priya"
          className={`${inputClass} sm:flex-1`}
        />
        <button
          type="submit"
          disabled={pending}
          className={`${primaryButtonClass} sm:w-auto sm:px-6`}
        >
          {pending ? "Adding…" : "Add to the list"}
        </button>
      </div>
      {state.error ? (
        <p role="alert" className={`${errorClass} mt-3`}>
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
