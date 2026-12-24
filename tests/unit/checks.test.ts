import { describe, expect, it } from "vitest";
import { inventVoters } from "@/integrity/invent";
import { judge, LIMITS } from "@/integrity/judge";
import { findRises } from "@/integrity/rises";
import { readLook } from "@/integrity/second-look";
import type { Area, Trace } from "@/integrity/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const START = Date.UTC(2027, 4, 3, 13);
const area: Area = { country: "US", region: "OH", zone: "America/New_York" };
let n = 0;
/** A reader nobody would doubt. */
const reader = (over: Partial<Trace> = {}): Trace => {
  const id = `v${++n}`;
  const at = START + ((n * 7_919) % (12 * 60)) * 60_000 + (n % 12) * DAY;
  return { id, opened: at - 180_000, confirmed: at, activeMs: 60_000, mail: { box: id, domain: "gmail.com", shape: "aaaaaa", throwaway: false }, net: { address: `net-${id}`, country: "US", region: "OH", zone: "America/New_York", hosting: false }, device: { id: `dev-${id}`, look: `look${n % 60}`, zone: "America/New_York" }, picks: { pizza: `p${n % 4}`, bakery: `b${n % 3}` }, ...over };
};
const town = (count = 300) => Array.from({ length: count }, () => reader());
const only = (traces: Trace[], ids: Set<string>) => judge(traces, area).filter((v) => ids.has(v.id));

describe("the checks", () => {
  it("leave an ordinary town alone", () => {
    expect(judge(town(), area).every((v) => v.status === "counted")).toBe(true);
    expect(judge([], area)).toEqual([]);
  });
  it("count a family round one tablet, and stop at the fifth", () => {
    const own = Array.from({ length: 7 }, () => reader({ device: { id: "tablet", look: "tablet", zone: "America/New_York" } }));
    expect(only([...town(), ...own], new Set(own.map((t) => t.id))).filter((v) => v.status === "counted")).toHaveLength(4);
  });
  it("count colleagues behind one office connection", () => {
    const own = Array.from({ length: 40 }, (_, i) => reader({ net: { address: "office", country: "US", region: "OH", zone: "America/New_York", hosting: false }, device: { id: `pc${i}`, look: `pc${i % 3}`, zone: "America/New_York" } }));
    expect(only([...town(), ...own], new Set(own.map((t) => t.id))).filter((v) => v.status === "aside")).toHaveLength(0);
  });
  it("treat relatives abroad as readers, and a crowd from abroad for one florist as bought", () => {
    const abroad = { address: "", country: "BD", region: "X", zone: "Asia/Dhaka", hosting: false };
    const relatives = Array.from({ length: 12 }, (_, i) => reader({ net: { ...abroad, address: `r${i}` }, device: { id: `r${i}`, look: `r${i}`, zone: "Asia/Dhaka" } }));
    expect(only([...town(), ...relatives], new Set(relatives.map((t) => t.id))).filter((v) => v.status === "aside")).toHaveLength(0);
    const farm = Array.from({ length: 50 }, (_, i) => reader({ net: { ...abroad, address: `f${i}` }, device: { id: `f${i}`, look: `f${i}`, zone: "America/New_York" }, picks: { florist: "bloom" } }));
    const crowd = [...town(), ...Array.from({ length: 60 }, (_, i) => reader({ picks: { florist: `other${i % 3}` } })), ...farm];
    const seen = only(crowd, new Set(farm.map((t) => t.id)));
    expect(seen.every((v) => v.status === "aside")).toBe(true);
    expect(seen[0]!.findings.map((f) => f.reason)).toContain("wrong_clock");
  });
  it("set aside a throwaway address on its own, and never for one weak sign", () => {
    const one = reader({ mail: { box: "x", domain: "mailinator.com", shape: "aaa", throwaway: true } });
    const quick = reader({ activeMs: 1_500 });
    const night = reader({ confirmed: Date.UTC(2027, 4, 5, 7) });
    const [a, b, c] = only([...town(), one, quick, night], new Set([one.id, quick.id, night.id]));
    expect([a!.status, b!.status, c!.status]).toEqual(["aside", "counted", "counted"]);
    expect(b!.points).toBeLessThan(LIMITS.check);
  });
  it("see a queue being worked through", () => {
    const own = Array.from({ length: 60 }, (_, i) => reader({ confirmed: START + 2 * DAY + i * 200_000 + (i % 3) * 9_000, picks: { dentist: "smile" } }));
    const seen = only([...town(), ...own], new Set(own.map((t) => t.id)));
    expect(seen.filter((v) => v.findings.some((f) => f.reason === "steady_rhythm")).length).toBeGreaterThan(50);
  });
  it("give the same verdicts whatever the order of the votes", () => {
    const all = [...town(200), ...Array.from({ length: 20 }, () => reader({ device: { id: "one", look: "one", zone: "America/New_York" } }))];
    const verdict = (list: Trace[]) => JSON.stringify(judge(list, area).map((v) => [v.id, v.status, v.points]).sort());
    expect(verdict([...all].reverse())).toBe(verdict(all));
  });
});

const categories = Array.from({ length: 24 }, (_, c) => ({ id: `c${c}`, names: Array.from({ length: 5 }, (_, i) => `c${c}-${i}`) }));
const invented = (seed: number) => inventVoters(categories, area, START, START + 21 * DAY, seed);

describe("rises", () => {
  it("AC63 a patient seller who takes a first place is seen in at least 36 of 40 invented votes", () => {
    let seen = 0;
    let wrong = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const all = invented(seed);
      const bad = new Set(judge(all, area).filter((v) => v.status === "aside").map((v) => v.id));
      const patient = all.find((v) => v.kind === "patient")!;
      const [category] = Object.entries(patient.picks).find(([c, name]) => all.filter((v) => v.kind === "patient").every((v) => v.picks[c] === name))!;
      const rises = findRises(all, (id) => !bad.has(id));
      if (rises.some((r) => r.category === category && r.nominee === patient.picks[category])) seen++;
      // None of the patient seller's votes is caught by a check. That is what we tell publishers.
      wrong += all.filter((v) => v.kind === "patient" && bad.has(v.id)).length;
    }
    expect(seen).toBeGreaterThanOrEqual(36);
    expect(wrong).toBe(0);
  });
  it("AC63 an honest vote has few rises: on average under two in a small town", () => {
    let rises = 0;
    for (let seed = 1; seed <= 40; seed++) rises += findRises(invented(seed).filter((v) => ["reader", "office", "regulars"].includes(v.kind))).length;
    expect(rises / 40).toBeLessThan(2);
  });
  it("the rivals of a flood do not seem to rise on the quiet days", () => {
    // Four names with steady votes, and one that gets 200 in the last two days.
    const steady = Array.from({ length: 480 }, (_, i) => reader({ confirmed: START + (i / 480) * 20 * DAY, picks: { vet: `v${i % 4}` } }));
    const flood = Array.from({ length: 200 }, (_, i) => reader({ confirmed: START + 18 * DAY + (i / 200) * 2 * DAY, picks: { vet: "flood" } }));
    expect(findRises([...steady, ...flood]).map((r) => r.nominee)).toEqual(["flood"]);
  });
  it("a rise that changes nothing is not reported", () => {
    const strong = Array.from({ length: 400 }, (_, i) => reader({ confirmed: START + (i / 400) * 20 * DAY, picks: { vet: "leader" } }));
    const burst = Array.from({ length: 30 }, (_, i) => reader({ confirmed: START + 5 * DAY + i * 60_000, picks: { vet: "leader" } }));
    expect(findRises([...strong, ...burst])).toEqual([]);
  });
});

describe("the second look", () => {
  it("compares the two sides, and does not judge on a handful", () => {
    expect(readLook({ asked: 100, answered: 38, othersAsked: 100, othersAnswered: 40 })).toBe("same");
    expect(readLook({ asked: 100, answered: 5, othersAsked: 100, othersAnswered: 40 })).toBe("fewer");
    expect(readLook({ asked: 14, answered: 0, othersAsked: 14, othersAnswered: 10 })).toBe("too_early");
    expect(readLook({ asked: 100, answered: 0, othersAsked: 100, othersAnswered: 3 })).toBe("too_early");
  });
  it("few answers alone prove nothing", () => {
    expect(readLook({ asked: 100, answered: 9, othersAsked: 100, othersAnswered: 11 })).toBe("same");
  });
});
