"use client";

import { useEffect, useRef, useState } from "react";

type Status = "idle" | "copied" | "failed";

/** Clipboard API needs a secure context, so plain-http sites fall back to a hidden textarea. */
async function writeToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Fall through: the browser may be on http, or refuse the permission.
  }

  try {
    const area = document.createElement("textarea");
    area.value = text;
    area.setAttribute("readonly", "");
    area.style.position = "fixed";
    area.style.top = "0";
    area.style.opacity = "0";
    document.body.appendChild(area);
    area.select();
    const copied = document.execCommand("copy");
    document.body.removeChild(area);
    return copied;
  } catch {
    return false;
  }
}

/**
 * Copies a participant's sign-in details for the organiser to share privately.
 * The link uses the origin the organiser is looking at, so it works on both the
 * local dev server and the deployed site.
 */
export function CopySignInButton({
  username,
  password,
  className,
}: {
  username: string;
  password: string;
  className?: string;
}) {
  const [status, setStatus] = useState<Status>("idle");
  const reset = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (reset.current) clearTimeout(reset.current);
    };
  }, []);

  async function copy() {
    const details = [
      "Ruffle — secret gift exchange",
      `Sign in: ${window.location.origin}/`,
      `Username: ${username}`,
      `Password: ${password}`,
    ].join("\n");

    setStatus((await writeToClipboard(details)) ? "copied" : "failed");

    if (reset.current) clearTimeout(reset.current);
    reset.current = setTimeout(() => setStatus("idle"), 2500);
  }

  return (
    <button
      type="button"
      onClick={copy}
      aria-live="polite"
      title={`Copy ${username}'s sign-in details`}
      className={
        className ??
        "rounded-full px-3 py-1.5 text-xs text-white/40 transition hover:bg-white/10 hover:text-white"
      }
    >
      {status === "copied" ? "Copied ✓" : status === "failed" ? "Copy failed" : "Copy details"}
    </button>
  );
}
