"use client";

import { useId, useState } from "react";
import { inputClass, labelClass } from "./styles";

export function PasswordField({
  name,
  label,
  autoComplete = "new-password",
  placeholder = "••••••••",
  hint,
  defaultValue,
}: {
  name: string;
  label: string;
  autoComplete?: string;
  placeholder?: string;
  hint?: string;
  defaultValue?: string;
}) {
  const id = useId();
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-2">
      <label htmlFor={id} className={labelClass}>
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          name={name}
          type={visible ? "text" : "password"}
          required
          autoComplete={autoComplete}
          placeholder={placeholder}
          defaultValue={defaultValue}
          spellCheck={false}
          className={`${inputClass} pr-16`}
        />
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-pressed={visible}
          aria-label={visible ? "Hide password" : "Show password"}
          className="absolute top-1/2 right-2 -translate-y-1/2 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold tracking-wider text-white/45 uppercase transition hover:bg-white/5 hover:text-amber-200 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-amber-200/60"
        >
          {visible ? "Hide" : "Show"}
        </button>
      </div>
      {hint ? <p className="text-[11px] leading-relaxed text-white/35">{hint}</p> : null}
    </div>
  );
}
