"use client";

import { useActionState } from "react";
import { participantLogin } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { PasswordField } from "./password-field";
import { errorClass, inputClass, labelClass, primaryButtonClass } from "./styles";

export function LoginForm() {
  const [state, formAction, pending] = useActionState(participantLogin, initialFormState);

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div className="space-y-2">
        <label htmlFor="username" className={labelClass}>
          Your username
        </label>
        <input
          id="username"
          name="username"
          required
          autoComplete="username"
          autoCapitalize="words"
          spellCheck={false}
          placeholder="e.g. Jamie Lee"
          className={inputClass}
        />
      </div>
      <PasswordField
        name="password"
        label="Password"
        autoComplete="current-password"
        placeholder="Starter password or your own"
      />
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Checking…" : "Enter the exchange"}
      </button>
      {state.error ? (
        <p role="alert" className={errorClass}>
          {state.error}
        </p>
      ) : null}
      <p className="text-[11px] leading-relaxed text-white/35">
        Use the username and starter password the organiser shared with you. You&apos;ll set your
        own password before drawing.
      </p>
    </form>
  );
}
