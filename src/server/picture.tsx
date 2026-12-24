import "server-only";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";

const font = (path: string) => readFile(join(process.cwd(), "node_modules/@fontsource", path));
const SETS = ["latin", "latin-ext", "vietnamese"] as const;
const fonts = cache(async () => (await Promise.all(SETS.flatMap((set) => [
  font(`hepta-slab/files/hepta-slab-${set}-800-normal.woff`).then((data) => ({ name: set === "latin" ? "Head" : `Head ${set}`, data, weight: 800 as const })),
  font(`public-sans/files/public-sans-${set}-600-normal.woff`).then((data) => ({ name: set === "latin" ? "Text" : `Text ${set}`, data, weight: 600 as const })),
]))));
/**
 * What our own letters can write. For anything else, an emoji for example, the picture maker asks servers of other companies, and when they do
 * not answer there is no picture at all. So the rest is left out.
 */
export const drawable = (text: string): string => text.normalize("NFC").replace(/[^\u0020-\u007e\u00a0-\u024f\u1ea0-\u1ef9\u2013\u2014\u2018-\u201e\u2022\u2026\u20ac\u2122]/gu, "").replace(/\s+/g, " ").trim();
export const SHAPES = { wide: [1200, 630], square: [1080, 1080], story: [1080, 1920] } as const;
export type Shape = keyof typeof SHAPES;

const point = (r: number, t: number) => `${(100 + r * Math.sin(t * 2 * Math.PI)).toFixed(1)} ${(100 - r * Math.cos(t * 2 * Math.PI)).toFixed(1)}`;
/** The rosette as a plain picture, because the picture maker knows no CSS colours. */
export function Ribbon({ colour, dark, size }: { colour: string; dark: string; size: number }) {
  const n = 28;
  return (
    <svg viewBox="0 0 200 256" width={size} height={size * 1.28}>
      <path d="M74 156 54 252 75 235 94 252 104 168Z" fill={dark} />
      <path d="M126 156 146 252 125 235 106 252 96 168Z" fill={colour} />
      {Array.from({ length: n }, (_, i) => <path key={i} d={`M100 100L${point(94, i / n)}L${point(98, (i + 0.5) / n)}Z`} fill={colour} />)}
      {Array.from({ length: n }, (_, i) => <path key={`b${i}`} d={`M100 100L${point(98, (i + 0.5) / n)}L${point(94, (i + 1) / n)}Z`} fill={dark} />)}
      <circle cx="100" cy="100" r="58" fill="#fff" />
      <circle cx="100" cy="100" r="52" fill="none" stroke={colour} strokeWidth="3" />
      <path d="m80 101 15 15 27-31" fill="none" stroke="#10162b" strokeWidth="11" />
    </svg>
  );
}
const darker = (hex: string) => `#${[1, 3, 5].map((i) => Math.round(parseInt(hex.slice(i, i + 2), 16) * 0.72).toString(16).padStart(2, "0")).join("")}`;

export async function picture({ shape, colour, file, ...text }: { shape: Shape; colour: string; top: string; big: string; small: string; foot: string; file?: string }) {
  const [top, big, small, foot] = [text.top, text.big, text.small, text.foot].map(drawable) as [string, string, string, string];
  const [width, height] = SHAPES[shape];
  const wide = shape === "wide";
  const size = big.length > 44 ? 58 : big.length > 26 ? 74 : 94;
  return new ImageResponse(
    (
      <div style={{ width, height, display: "flex", flexDirection: wide ? "row" : "column", background: "#fff", color: "#10162b", fontFamily: "Text, Text latin-ext, Text vietnamese", borderTop: `28px solid ${colour}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", ...(wide ? { width: 400 } : { height: height * 0.45 }) }}>
          <Ribbon colour={colour} dark={darker(colour)} size={wide ? 270 : shape === "square" ? 320 : 480} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: wide ? "center" : "flex-start", padding: wide ? "0 64px 0 0" : "0 76px", ...(wide ? {} : { alignItems: "center", textAlign: "center" }) }}>
          <div style={{ display: "flex", fontSize: 32, color: "#4c5570" }}>{top}</div>
          <div style={{ display: "flex", fontFamily: "Head, Head latin-ext, Head vietnamese", fontSize: size, lineHeight: 1.08, letterSpacing: -2, margin: "18px 0" }}>{big}</div>
          <div style={{ display: "flex", fontSize: 38, lineHeight: 1.3 }}>{small}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#4c5570", marginTop: 30 }}>{foot}</div>
        </div>
      </div>
    ),
    { width, height, fonts: await fonts(), headers: { "cache-control": "public, max-age=300", ...(file ? { "content-disposition": `attachment; filename="${file}"` } : {}) } },
  );
}
