import { readImage } from "@/server/services/images";

export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const image = await readImage((await params).id);
  if (!image) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(image.bytes), { headers: { "content-type": image.mime, "cache-control": "public, max-age=31536000, immutable", "content-security-policy": "default-src 'none'", "x-content-type-options": "nosniff" } });
}
