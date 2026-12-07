"use client";

import { useActionState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { removeWishImage, uploadWishImages } from "@/app/actions";
import { initialFormState } from "@/lib/forms";
import { MAX_WISH_IMAGES } from "@/lib/wish-limits";
import { errorClass, primaryButtonClass } from "./styles";

const secondaryClass =
  "inline-flex items-center justify-center rounded-full border border-white/15 px-3 py-1.5 text-[11px] text-white/60 transition hover:border-white/30 hover:text-white disabled:cursor-not-allowed disabled:opacity-50";

export function WishImageForm({
  participantId,
  photoSlots,
}: {
  participantId: string;
  photoSlots: number[];
}) {
  const [state, formAction, pending] = useActionState(uploadWishImages, initialFormState);
  const router = useRouter();
  const full = photoSlots.length >= MAX_WISH_IMAGES;

  useEffect(() => {
    if (state.okCount > 0) router.refresh();
  }, [state.okCount, router]);

  return (
    <div className="mt-5 border-t border-white/10 pt-4">
      <p className="text-[11px] uppercase tracking-[0.18em] text-white/40">
        {photoSlots.length > 0
          ? `Your photos (${photoSlots.length} of ${MAX_WISH_IMAGES})`
          : "Photos of your list"}
      </p>

      {photoSlots.length > 0 ? (
        <ul className="mt-3 grid grid-cols-3 gap-2">
          {photoSlots.map((slot) => (
            <li key={slot} className="flex flex-col gap-1.5">
              <img
                src={`/api/wish-image/${participantId}?slot=${slot}`}
                alt={`Your wish list photo ${slot}`}
                className="aspect-square w-full rounded-xl border border-white/10 bg-black/20 object-cover"
              />
              <form action={removeWishImage}>
                <input type="hidden" name="slot" value={slot} />
                <button type="submit" className={`${secondaryClass} w-full`}>
                  Remove
                </button>
              </form>
            </li>
          ))}
        </ul>
      ) : null}

      {full ? (
        <p className="mt-3 text-[11px] text-white/35">
          You have all {MAX_WISH_IMAGES} photos. Remove one to swap it out.
        </p>
      ) : (
        <form action={formAction} className="mt-3 flex flex-col gap-3">
          <label htmlFor="wish-images" className="sr-only">
            Choose up to {MAX_WISH_IMAGES} photos of your wish list
          </label>
          <input
            id="wish-images"
            name="images"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif,image/avif"
            multiple
            required
            className="w-full max-w-xs text-xs text-white/60 file:mr-3 file:rounded-full file:border-0 file:bg-amber-200 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-950 hover:file:bg-amber-100"
          />
          <button
            type="submit"
            disabled={pending}
            className={`${primaryButtonClass} w-auto self-start px-4 py-2 text-xs`}
          >
            {pending
              ? "Uploading…"
              : photoSlots.length > 0
                ? "Add photo"
                : "Upload photos"}
          </button>
        </form>
      )}

      <p className="mt-2 text-[11px] text-white/35">
        1–{MAX_WISH_IMAGES} photos, JPEG, PNG, WebP, GIF or AVIF, up to 2 MB each.
      </p>

      {state.error ? (
        <p role="alert" className={`${errorClass} mt-3`}>
          {state.error}
        </p>
      ) : null}
      {state.okCount > 0 && !state.error ? (
        <p className="mt-2 text-xs text-emerald-200/80">Photos saved — everyone can see them.</p>
      ) : null}
    </div>
  );
}
