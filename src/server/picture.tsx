import "server-only";
import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { cache } from "react";

const font = (path: string) => readFile(join(process.cwd(), "node_modules/@fontsource", path));
const fonts = cache(async () => [
  { name: "Head", data: await font("hepta-slab/files/hepta-slab-latin-800-normal.woff"), weight: 800 as const },
  { name: "Text", data: await font("public-sans/files/public-sans-latin-600-normal.woff"), weight: 600 as const },
]);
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

export async function picture({ shape, colour, top, big, small, foot, file }: { shape: Shape; colour: string; top: string; big: string; small: string; foot: string; file?: string }) {
  const [width, height] = SHAPES[shape];
  const wide = shape === "wide";
  const size = big.length > 44 ? 58 : big.length > 26 ? 74 : 94;
  return new ImageResponse(
    (
      <div style={{ width, height, display: "flex", flexDirection: wide ? "row" : "column", background: "#fff", color: "#10162b", fontFamily: "Text", borderTop: `28px solid ${colour}` }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", ...(wide ? { width: 400 } : { height: height * 0.45 }) }}>
          <Ribbon colour={colour} dark={darker(colour)} size={wide ? 270 : shape === "square" ? 320 : 480} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", flex: 1, justifyContent: wide ? "center" : "flex-start", padding: wide ? "0 64px 0 0" : "0 76px", ...(wide ? {} : { alignItems: "center", textAlign: "center" }) }}>
          <div style={{ display: "flex", fontSize: 32, color: "#4c5570" }}>{top}</div>
          <div style={{ display: "flex", fontFamily: "Head", fontSize: size, lineHeight: 1.08, letterSpacing: -2, margin: "18px 0" }}>{big}</div>
          <div style={{ display: "flex", fontSize: 38, lineHeight: 1.3 }}>{small}</div>
          <div style={{ display: "flex", fontSize: 28, color: "#4c5570", marginTop: 30 }}>{foot}</div>
        </div>
      </div>
    ),
    { width, height, fonts: await fonts(), headers: { "cache-control": "public, max-age=300", ...(file ? { "content-disposition": `attachment; filename="${file}"` } : {}) } },
  );
}
