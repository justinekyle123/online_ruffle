"use client";

import { useActionState } from "react";
import { adminLogin } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { errorClass, inputClass, labelClass, primaryButtonClass } from "./styles";

export function AdminLoginForm() {
  const [state, formAction, pending] = useActionState(adminLogin, initialFormState);

  return (
    <form action={formAction} className="space-y-3">
      <label htmlFor="password" className={labelClass}>
        Admin password
      </label>
      <input
        id="password"
        name="password"
        type="password"
        required
        autoComplete="current-password"
        placeholder="••••••••"
        className={inputClass}
      />
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
      {state.error ? (
        <p role="alert" className={errorClass}>
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
