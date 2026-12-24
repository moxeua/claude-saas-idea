import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { database, withWorkspace, type Tx } from "../db/client";
import { images } from "../db/schema";
import { Problem } from "../errors";

const MAX = 400_000;
/** The first bytes say what a file really is, whatever its name. No SVG, which can carry scripts. */
export function imageType(b: Uint8Array): "image/png" | "image/jpeg" | "image/webp" | null {
  const at = (i: number, ...x: number[]) => x.every((v, k) => b[i + k] === v);
  if (at(0, 0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)) return "image/png";
  if (at(0, 0xff, 0xd8, 0xff)) return "image/jpeg";
  if (at(0, 0x52, 0x49, 0x46, 0x46) && at(8, 0x57, 0x45, 0x42, 0x50)) return "image/webp";
  return null;
}
/** The browser makes pictures small before it sends them. Bigger ones are refused here. */
export async function saveImage(workspaceId: string, file: unknown): Promise<string | null> {
  if (!(file instanceof Blob) || file.size === 0) return null;
  if (file.size > MAX) throw new Problem("This picture is too big. Use one under 400 KB.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const mime = imageType(bytes);
  if (!mime) throw new Problem("Use a JPG, PNG or WebP picture.");
  return withWorkspace(workspaceId, async (tx) => (await tx.insert(images).values({ workspaceId, mime, bytes }).returning({ id: images.id }))[0]!.id);
}
/** Pictures are public by their unguessable id, as the ballots that show them are. */
export async function readImage(id: string) {
  if (!/^[0-9a-f-]{36}$/.test(id)) return null;
  const [row] = await (await database()).select({ mime: images.mime, bytes: images.bytes }).from(images).where(eq(images.id, id));
  return row ?? null;
}
/** A picture that was replaced goes, unless last year’s ballot or another entry still shows it. */
export async function dropImage(tx: Tx, id: string | null | undefined): Promise<void> {
  if (!id) return;
  await tx.delete(images).where(and(eq(images.id, id), sql`not exists (select from nominees where image_id = ${id})`, sql`not exists (select from orders where image_id = ${id})`, sql`not exists (select from publications where logo_id = ${id})`));
}
