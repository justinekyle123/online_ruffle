"use client";

import { useActionState } from "react";
import { participantLogin } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { PasswordField } from "./password-field";
import { errorClass, inputClass, labelClass, primaryButtonClass } from "./styles";

export function LoginForm({
  usernames,
  starterPassword,
}: {
  usernames: string[];
  starterPassword: string;
}) {
  const [state, formAction, pending] = useActionState(participantLogin, initialFormState);

  if (usernames.length === 0) {
    return (
      <p className="mt-6 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-6 text-center text-sm leading-relaxed text-white/50">
        The organiser has not added anyone yet. Your name shows up here once it is on the list.
      </p>
    );
  }

  return (
    <form action={formAction} className="mt-6 space-y-4">
      <div className="space-y-2">
        <label htmlFor="username" className={labelClass}>
          Your name
        </label>
        <select
          id="username"
          name="username"
          required
          defaultValue=""
          autoComplete="off"
          style={{ colorScheme: "dark" }}
          className={inputClass}
        >
          <option value="" disabled>
            Choose your name…
          </option>
          {usernames.map((username) => (
            <option key={username} value={username}>
              {username}
            </option>
          ))}
        </select>
      </div>
      <PasswordField
        name="password"
        label="Password"
        autoComplete="current-password"
        placeholder="Starter password or your own"
        defaultValue={starterPassword}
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
        Pick your name and sign in — the starter password is already filled in. Change it here if
        you have set your own password.
      </p>
    </form>
  );
}
