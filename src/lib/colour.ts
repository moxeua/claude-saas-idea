/** Contrast by WCAG 2, for the publisher's own colour and for our own tests. */
const parts = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (rgb: number[]) => `#${rgb.map((v) => Math.round(Math.min(255, Math.max(0, v))).toString(16).padStart(2, "0")).join("")}`;
export function luminance(hex: string): number {
  const [r, g, b] = parts(hex).map((v) => v / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(a: string, b: string): number {
  const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m) as [number, number];
  return (x + 0.05) / (y + 0.05);
}
/** The same hue, made darker until white text can be read on it, and until it can be read itself on its own pale wash. */
export function readable(hex: string): string {
  let rgb = parts(/^#[0-9a-f]{6}$/i.test(hex) ? hex : "#1b3fc4");
  while (contrast(toHex(rgb), "#ffffff") < 5 || contrast(toHex(rgb), wash(toHex(rgb))) < 4.5) rgb = rgb.map((v) => v * 0.93);
  return toHex(rgb);
}
export const wash = (hex: string): string => toHex(parts(hex).map((v) => 255 - (255 - v) * 0.1));
/** Style of a public page: the colour of the paper it belongs to. */
export const ownStyle = (hex: string) => ({ "--color-own": readable(hex), "--color-own-wash": wash(readable(hex)) }) as Record<string, string>;
