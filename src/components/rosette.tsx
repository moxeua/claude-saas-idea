import type { ReactNode } from "react";

export type Pleat = "blue" | "own" | "gold" | "red" | "blank";
/** Counted votes stand at full length, held ones a little shorter, set-aside ones are folded in and striped. */
const LOOK: Record<Pleat, { a: string; b: string; length: number }> = {
  blue: { a: "var(--color-blue)", b: "var(--color-blue-deep)", length: 1 },
  own: { a: "var(--color-own)", b: "color-mix(in srgb, var(--color-own) 76%, #000)", length: 1 },
  gold: { a: "var(--color-gold)", b: "var(--color-gold-deep)", length: 0.86 },
  red: { a: "var(--color-red)", b: "#f3c3c6", length: 0.72 },
  blank: { a: "#ffffff", b: "var(--color-field-deep)", length: 1 },
};
const f = (n: number) => n.toFixed(2);
const at = (r: number, turn: number) => `${f(50 + r * Math.sin(turn * 2 * Math.PI))} ${f(50 - r * Math.cos(turn * 2 * Math.PI))}`;

/** Which pleat gets which colour. Every part that exists gets at least one pleat, so nothing small disappears. */
export function pleatsFor(parts: { tone: Pleat; n: number }[], pleats: number): Pleat[] {
  const real = parts.filter((p) => p.n > 0);
  const all = real.reduce((s, p) => s + p.n, 0);
  if (!all) return Array.from({ length: pleats }, () => "blank");
  const exact = real.map((p) => ({ tone: p.tone, x: (p.n / all) * pleats }));
  const out = exact.map((p) => ({ tone: p.tone, n: Math.max(1, Math.floor(p.x)), rest: p.x - Math.floor(p.x) }));
  let left = pleats - out.reduce((s, p) => s + p.n, 0);
  for (const p of [...out].sort((a, b) => b.rest - a.rest)) if (left > 0) { p.n++; left--; }
  while (left < 0) { out.sort((a, b) => b.n - a.n)[0]!.n--; left++; }
  const order = new Map(real.map((p, i) => [p.tone, i]));
  return out.sort((a, b) => order.get(a.tone)! - order.get(b.tone)!).flatMap((p) => Array.from({ length: p.n }, () => p.tone));
}

/** The mark of the product and its chart: a prize rosette whose pleats are the votes. */
export function Rosette({ parts, pleats = 60, label, children, className, tails, unfold }: { parts: { tone: Pleat; n: number }[]; pleats?: number; /** Said to people who cannot see it. Leave out when the numbers stand next to it. */ label?: string; children?: ReactNode; className?: string; tails?: Pleat; unfold?: boolean }) {
  const tones = pleatsFor(parts, pleats);
  const step = 1 / pleats;
  return (
    <svg viewBox={tails ? "0 0 100 128" : "0 0 100 100"} className={className} role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true}>
      {tails && (
        <g>
          <path d="M37 78 27 126 37.500 117.500 47 126 52 84Z" fill={LOOK[tails].b} />
          <path d="M63 78 73 126 62.500 117.500 53 126 48 84Z" fill={LOOK[tails].a} />
        </g>
      )}
      <g className={unfold ? "unfold" : undefined}>
        {tones.map((tone, i) => {
          const l = LOOK[tone];
          const [r0, r1] = [27, 27 + 21 * l.length];
          const [t0, t1, mid] = [i * step, (i + 1) * step, (i + 0.5) * step];
          return (
            <g key={i}>
              <path d={`M${at(r0, t0)}L${at(r1, t0)}L${at(r1 + 1.6, mid)}L${at(r0, mid)}Z`} fill={l.a} />
              <path d={`M${at(r0, mid)}L${at(r1 + 1.6, mid)}L${at(r1, t1)}L${at(r0, t1)}Z`} fill={l.b} />
            </g>
          );
        })}
        <circle cx="50" cy="50" r="28.500" fill="var(--color-paper)" />
        <circle cx="50" cy="50" r="26" fill="none" stroke={LOOK[tails ?? tones[0]!].a} strokeWidth="1.400" />
      </g>
      {children}
    </svg>
  );
}

/** The logo: twelve pleats, one of them gold. The one that was looked at twice. */
export function Mark({ className }: { className?: string }) {
  const n = 12;
  return (
    <svg viewBox="0 0 40 48" className={className} aria-hidden="true">
      <path d="M13 29 8.500 47l5-3.400L18 47l3-14Z" fill="#122c8f" />
      <path d="M27 29l4.500 18-5-3.400L22 47l-3-14Z" fill="#1b3fc4" />
      {Array.from({ length: n }, (_, i) => {
        const p = (r: number, t: number) => `${f(20 + r * Math.sin(t * 2 * Math.PI))} ${f(20 - r * Math.cos(t * 2 * Math.PI))}`;
        const [a, m, b] = [i / n, (i + 0.5) / n, (i + 1) / n];
        const gold = i === 1;
        return (
          <g key={i}>
            <path d={`M20 20L${p(17.500, a)}L${p(19.500, m)}Z`} fill={gold ? "#f6b826" : "#1b3fc4"} />
            <path d={`M20 20L${p(19.500, m)}L${p(17.500, b)}Z`} fill={gold ? "#d99a05" : "#122c8f"} />
          </g>
        );
      })}
      <circle cx="20" cy="20" r="10" fill="#fff" />
      <path d="m15.300 20.300 3.300 3.300 6.300-7.200" fill="none" stroke="#10162b" strokeWidth="2.800" />
    </svg>
  );
}
