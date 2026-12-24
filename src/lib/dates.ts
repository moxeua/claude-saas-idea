const DAY = 86_400_000;

export const longDate = (d: Date | string, timeZone = "UTC") => new Date(d).toLocaleDateString("en-US", { day: "numeric", month: "long", year: "numeric", timeZone });
export const shortDate = (d: Date | string, timeZone = "UTC") => new Date(d).toLocaleDateString("en-US", { day: "numeric", month: "short", timeZone });
/** "May 3, 2027, 9:00 PM", in the place's own time. */
/** With the clock it belongs to, as people there say it: "5:00 PM CT", "5:00 PM United Kingdom Time". */
export const moment = (d: Date | string, timeZone = "UTC") => new Date(d).toLocaleString("en-US", { month: "long", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", timeZone, timeZoneName: "shortGeneric" }).replace("GMT+0", "UTC");
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const daysUntil = (d: Date, now = new Date()) => Math.ceil((d.getTime() - now.getTime()) / DAY);

/** The calendar day at a place, as 2027-05-03. */
export function dayIn(timeZone: string, now = new Date()): string {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(now).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
/** Minutes a place is ahead of UTC at a moment. */
function ahead(timeZone: string, at: number): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat("en-US", { timeZone, hourCycle: "h23", year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric" }).formatToParts(at).map((x) => [x.type, Number(x.value)]));
  return Math.round((Date.UTC(p.year!, p.month! - 1, p.day, p.hour, p.minute) - Math.floor(at / 60_000) * 60_000) / 60_000);
}
/** "2027-05-03T21:00" typed at a place, as a moment. */
export function fromLocal(text: string, timeZone: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/.exec(text);
  if (!m) return null;
  const asUtc = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]), Number(m[4]), Number(m[5]));
  if (Number.isNaN(asUtc)) return null;
  // Twice, because the clock may change between the first guess and the real moment.
  let at = asUtc - ahead(timeZone, asUtc) * 60_000;
  at = asUtc - ahead(timeZone, at) * 60_000;
  return new Date(at);
}
/** The other way round, for a date field. */
export function toLocal(d: Date, timeZone: string): string {
  return new Date(d.getTime() + ahead(timeZone, d.getTime()) * 60_000).toISOString().slice(0, 16);
}
export function validZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone });
    return true;
  } catch {
    return false;
  }
}

/** "America/New_York" as people say it: "New York". */
export const zoneName = (timeZone: string) => timeZone.split("/").at(-1)!.replace(/_/g, " ");
