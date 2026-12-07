/** Limits shared by the photo upload form and the server-side storage code. */

/** How many photos one participant may keep. */
export const MAX_WISH_IMAGES = 3;

/** Largest photo we accept, in bytes. */
export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;

/** Image types we are willing to serve back to everyone. */
export const WISH_IMAGE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
  "image/avif",
] as const;
