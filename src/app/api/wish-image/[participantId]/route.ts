import { readWishImage } from "@/lib/wish-image";

export const dynamic = "force-dynamic";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ participantId: string }> },
) {
  const { participantId } = await params;
  const slotParam = new URL(request.url).searchParams.get("slot");
  const slot = slotParam === null ? 1 : Number(slotParam);
  const image = await readWishImage(participantId, slot);
  if (!image) return new Response("Not found", { status: 404 });

  return new Response(Uint8Array.from(Buffer.from(image.base64, "base64")), {
    headers: {
      "Content-Type": image.contentType,
      // Photos change rarely and are small: don't let a stale copy linger.
      "Cache-Control": "no-store",
      "Content-Security-Policy": "default-src 'none'; sandbox",
    },
  });
}
