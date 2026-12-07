"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { removeWishImage, uploadWishImage } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { errorClass, primaryButtonClass } from "./styles";

const secondaryClass =
  "inline-flex items-center justify-center rounded-full border border-white/15 px-4 py-2 text-xs text-white/60 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-50";

export function WishImageForm({ hasImage }: { hasImage: boolean }) {
  const [state, formAction, pending] = useActionState(uploadWishImage, initialFormState);
  const router = useRouter();

  useEffect(() => {
    if (state.okCount > 0) router.refresh();
  }, [state.okCount, router]);

  return (
    <div className="mt-5 border-t border-white/10 pt-4">
      <p className="text-[11px] uppercase tracking-[0.18em] text-white/40">
        A photo of your list
      </p>

      <form action={formAction} className="mt-2 flex flex-wrap items-center gap-3">
        <label htmlFor="wish-image" className="sr-only">
          Choose a photo of your wish list
        </label>
        <input
          id="wish-image"
          name="image"
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
          required
          className="w-full max-w-xs text-xs text-white/60 file:mr-3 file:rounded-full file:border-0 file:bg-amber-200 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-950 hover:file:bg-amber-100"
        />
        <button
          type="submit"
          disabled={pending}
          className={`${primaryButtonClass} w-auto px-4 py-2 text-xs`}
        >
          {pending ? "Uploading…" : hasImage ? "Replace photo" : "Upload photo"}
        </button>
      </form>

      <p className="mt-2 text-[11px] text-white/35">JPEG, PNG, WebP, GIF or AVIF, up to 2 MB.</p>

      {hasImage ? (
        <form action={removeWishImage} className="mt-2">
          <button type="submit" className={secondaryClass}>
            Remove photo
          </button>
        </form>
      ) : null}

      {state.error ? (
        <p role="alert" className={`${errorClass} mt-3`}>
          {state.error}
        </p>
      ) : null}
      {state.okCount > 0 && !state.error ? (
        <p className="mt-2 text-xs text-emerald-200/80">Photo saved — everyone can see it.</p>
      ) : null}
    </div>
  );
}
