import { pleatsFor } from "@/components/rosette";
import { PLACE } from "@/components/ballot/winners";
import { loadPublic, phaseNow } from "@/server/services/public";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const COLOUR = { 1: ["#1b3fc4", "#122c8f"], 2: ["#c4232f", "#93141f"], 3: ["#f6b826", "#d99a05"] } as const;

/** The badge of a winner, drawn from the count itself. Nobody else can get one. */
export async function GET(_: Request, { params }: { params: Promise<{ publication: string; ballot: string; nominee: string }> }) {
  const p = await params;
  const b = await loadPublic(p.publication, p.ballot);
  const won = b && !b.ballot.removedAt && phaseNow(b.ballot) === "winners" ? b.ballot.result?.categories.flatMap((c) => c.winners.map((w) => ({ ...w, c: c.id }))).find((w) => w.nomineeId === p.nominee) : undefined;
  const category = won && b?.groups.flatMap((g) => g.categories).find((c) => c.id === won.c);
  if (!b || !won || !category) return new Response(null, { status: 404 });
  const [a, d] = COLOUR[won.place];
  const at = (r: number, t: number) => `${(120 + r * Math.sin(t * 2 * Math.PI)).toFixed(1)} ${(120 - r * Math.cos(t * 2 * Math.PI)).toFixed(1)}`;
  const n = pleatsFor([{ tone: "blue", n: 1 }], 36).length;
  const pleats = Array.from({ length: n }, (_, i) => `<path d="M120 120L${at(108, i / n)}L${at(113, (i + 0.5) / n)}Z" fill="${a}"/><path d="M120 120L${at(113, (i + 0.5) / n)}L${at(108, (i + 1) / n)}Z" fill="${d}"/>`).join("");
  const fit = (text: string, max: number, width: number) => Math.min(max, (width / Math.max(text.length, 1)) * 1.75);
  const line = (y: number, text: string, size: number, weight = 700) => `<text x="120" y="${y}" font-size="${size.toFixed(1)}" font-weight="${weight}">${esc(text)}</text>`;
  const title = `${PLACE[won.place]} place, ${category.name}, ${b.ballot.title}`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 306" width="240" height="306" role="img" aria-label="${esc(title)}"><path d="M88 190 66 300l24-19 22 19 12-90Z" fill="${d}"/><path d="M152 190l22 110-24-19-22 19-12-90Z" fill="${a}"/>${pleats}<circle cx="120" cy="120" r="76" fill="#fff"/><circle cx="120" cy="120" r="71" fill="none" stroke="${a}" stroke-width="2.500"/><g text-anchor="middle" fill="#10162b" font-family="Rockwell,'Roboto Slab',Georgia,serif">${line(94, `${PLACE[won.place]} place`, 23, 800)}${line(120, category.name, fit(category.name, 17, 126))}${line(143, b.ballot.title, fit(b.ballot.title, 13, 122), 400)}${line(162, String(b.ballot.year), 13, 400)}</g></svg>`;
  return new Response(svg, { headers: { "content-type": "image/svg+xml", "cache-control": "public, max-age=3600", "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'", "cross-origin-resource-policy": "cross-origin", "x-content-type-options": "nosniff" } });
}
