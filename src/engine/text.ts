/** Lower-case, accents removed, punctuation turned into single spaces. */
export function plain(input: string): string {
  return input
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[ßẞ]/g, "ss")
    .replace(/[øØ]/g, "o")
    .replace(/[łŁ]/g, "l")
    .toLowerCase()
    .replace(/&/g, " and ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Trims, collapses whitespace and removes characters that spreadsheets hide. */
export function tidy(input: unknown): string {
  if (input === null || input === undefined) return "";
  return String(input)
    .replace(/[\u200b-\u200f\u2060\ufeff\u00ad]/g, "")
    .replace(/[\u00a0\u2000-\u200a\u202f\u3000\t\r\n]+/g, " ")
    .replace(/ {2,}/g, " ")
    .trim();
}

const BLANKS = new Set(["", "n/a", "na", "none", "null", "undefined", "-", "--", "—", "#n/a", "#ref!", "#value!", "nan", "unknown", "."]);

/** Placeholder text such as "N/A" counts as an empty cell. */
export function isBlank(value: string | undefined | null): boolean {
  return value === undefined || value === null || BLANKS.has(value.trim().toLowerCase());
}

/** Edit distance with an early exit, for short strings. */
export function distance(a: string, b: string, limit = 3): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > limit) return limit + 1;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
      const value = Math.min(previous[j]! + 1, current[j - 1]! + 1, previous[j - 1]! + cost);
      current.push(value);
      if (value < best) best = value;
    }
    if (best > limit) return limit + 1;
    previous = current;
  }
  return previous[b.length]!;
}

export function quote(value: string): string {
  const short = value.length > 60 ? `${value.slice(0, 57)}...` : value;
  return `"${short}"`;
}

export function list(items: string[], word = "or"): string {
  if (items.length <= 1) return items[0] ?? "";
  return `${items.slice(0, -1).join(", ")} ${word} ${items[items.length - 1]}`;
}
