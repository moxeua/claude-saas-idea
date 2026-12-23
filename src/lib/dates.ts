const DAY = 86_400_000;

export const longDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
export const shortDate = (d: Date | string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
export const isoDay = (d: Date) => d.toISOString().slice(0, 10);
export const period = (d = new Date()) => d.toISOString().slice(0, 7);
export const nextPeriodStart = (d = new Date()) => new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1));

/** The end of the last review day, in UTC. The day of delivery does not count. */
export function reviewDeadline(delivered: Date, days: number, kind: "business" | "calendar"): Date {
  const d = new Date(Date.UTC(delivered.getUTCFullYear(), delivered.getUTCMonth(), delivered.getUTCDate()));
  let left = days;
  while (left > 0) {
    d.setTime(d.getTime() + DAY);
    const weekday = d.getUTCDay();
    if (kind === "calendar" || (weekday !== 0 && weekday !== 6)) left--;
  }
  return new Date(d.getTime() + DAY - 1);
}

export function daysUntil(d: Date, now = new Date()): number {
  return Math.ceil((d.getTime() - now.getTime()) / DAY);
}

/** Where a campaign should be by now if leads arrive evenly. Null without dates. */
export function expectedByNow(booked: number, startsOn: string | null, endsOn: string | null, now = new Date()): number | null {
  if (!booked || !startsOn || !endsOn) return null;
  const start = Date.parse(startsOn);
  const end = Date.parse(endsOn) + DAY;
  if (!(end > start)) return null;
  return Math.round(booked * Math.min(1, Math.max(0, (now.getTime() - start) / (end - start))));
}
