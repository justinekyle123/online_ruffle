"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { setParticipantPassword } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { PasswordField } from "./password-field";
import { errorClass, primaryButtonClass } from "./styles";

export function SetPasswordForm() {
  const [state, formAction, pending] = useActionState(setParticipantPassword, initialFormState);
  const router = useRouter();

  useEffect(() => {
    if (state.okCount > 0) router.refresh();
  }, [state.okCount, router]);

  return (
    <form action={formAction} className="mt-6 space-y-4 text-left">
      <PasswordField
        name="password"
        label="New password"
        placeholder="At least 8 characters"
        hint="Pick something only you know — you'll use it to sign in again."
      />
      <PasswordField
        name="confirmPassword"
        label="Repeat password"
        placeholder="Type it again"
      />
      <button type="submit" disabled={pending} className={primaryButtonClass}>
        {pending ? "Saving…" : "Save password & continue"}
      </button>
      {state.error ? (
        <p role="alert" className={errorClass}>
          {state.error}
        </p>
      ) : null}
    </form>
  );
}
