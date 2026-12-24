import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { pleatsFor } from "@/components/rosette";
import { phaseOf, REMOVE_REASONS, reservedSlug, shuffled, slugFrom } from "@/lib/ballot";
import { contrast, readable, wash } from "@/lib/colour";
import { COUNTRIES, countryName } from "@/lib/countries";
import { dayIn, fromLocal, toLocal, validZone, zoneName } from "@/lib/dates";
import { readMailbox, veiled } from "@/lib/mailbox";
import { likeness, lookalikes, nameKey, nameProblem, similar } from "@/lib/names";
import { entitlement, planFor, PLANS } from "@/lib/plans";
import { READY_COUNT, SETS } from "@/lib/ready";
import { recordText } from "@/lib/record-text";
import { rulesGaps, rulesText, type RulesInput } from "@/lib/rules-text";

const css = readFileSync(new URL("../../src/app/globals.css", import.meta.url), "utf8");
const token = (name: string) => new RegExp(`--color-${name}: (#[0-9a-f]{6})`).exec(css)![1]!;

describe("colours", () => {
  it("every pair that carries text can be read", () => {
    const pairs: [string, string, number][] = [
      ["ink", "paper", 4.5], ["muted", "paper", 4.5], ["muted", "field", 4.5], ["muted", "blue-wash", 4.5], ["blue", "paper", 4.5], ["blue", "blue-wash", 4.5], ["blue-deep", "blue-wash", 4.5],
      ["paper", "blue", 4.5], ["paper", "blue-deep", 4.5], ["paper", "red", 4.5], ["red-ink", "red-wash", 4.5], ["red-ink", "paper", 4.5], ["ink", "gold", 4.5], ["gold-ink", "gold-wash", 4.5], ["paper", "ink", 4.5], ["field-deep", "ink", 4.5],
      // Edges of fields and ovals have to be seen, not read.
      ["edge", "paper", 3], ["blue", "field", 3],
    ];
    for (const [a, b, least] of pairs) expect(contrast(token(a), token(b)), `${a} on ${b}`).toBeGreaterThanOrEqual(least);
  });
  it("a publisher's colour is made dark enough for white text, whatever they choose", () => {
    for (const c of ["#ffff00", "#ffffff", "#00ff88", "#1b6e4f", "#000000", "not a colour"]) {
      const own = readable(c);
      expect(contrast(own, "#ffffff")).toBeGreaterThanOrEqual(5);
      expect(contrast(own, wash(own))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("dates in the town's own time", () => {
  it("reads what a date field says and writes it back, also around a clock change", () => {
    for (const [text, zone] of [["2027-03-14T08:00", "America/New_York"], ["2027-11-07T00:30", "America/Chicago"], ["2027-07-01T20:00", "Europe/London"], ["2027-01-10T09:15", "Asia/Kolkata"]] as const) expect(toLocal(fromLocal(text, zone)!, zone)).toBe(text);
    expect(fromLocal("2027-01-10T20:00", "America/New_York")!.toISOString()).toBe("2027-01-11T01:00:00.000Z");
    expect(fromLocal("tomorrow", "UTC")).toBeNull();
  });
  it("AC4 a day begins at midnight in the town, not in London", () => {
    expect(dayIn("America/Chicago", new Date("2027-05-02T04:59:00Z"))).toBe("2027-05-01");
    expect(dayIn("America/Chicago", new Date("2027-05-02T05:00:00Z"))).toBe("2027-05-02");
  });
  it("knows a time zone from a typed word", () => {
    expect(validZone("America/Denver")).toBe(true);
    expect(validZone("Mars/Base")).toBe(false);
    expect(zoneName("America/New_York")).toBe("New York");
  });
});

describe("the life of a ballot", () => {
  const at = (h: number) => new Date(Date.UTC(2027, 0, 1, h));
  const life = { publishedAt: at(1), nominateFrom: at(2), nominateUntil: at(4), voteFrom: at(6), voteUntil: at(8), namesReadyAt: null as Date | null, judgedAt: null as Date | null, finishedAt: null as Date | null, winnersAt: null as Date | null, rules: { nominations: true } };
  it("moves by the calendar, but voting waits for the names", () => {
    const now = (h: number, over: object = {}) => phaseOf({ ...life, ...over } as Parameters<typeof phaseOf>[0], at(h));
    expect(now(0, { publishedAt: null })).toBe("draft");
    expect(now(1)).toBe("soon");
    expect(now(3)).toBe("nominate");
    expect(now(5)).toBe("tidy");
    expect(now(7)).toBe("tidy");
    expect(now(7, { namesReadyAt: at(5) })).toBe("vote");
    expect(now(9, { namesReadyAt: at(5) })).toBe("settle");
    expect(now(9, { namesReadyAt: at(5), finishedAt: at(9) })).toBe("counted");
    expect(now(9, { namesReadyAt: at(5), finishedAt: at(9), winnersAt: at(9) })).toBe("winners");
  });
  it("AC7 the order of names differs between voters, and is the same for one voter", () => {
    const names = Array.from({ length: 6 }, (_, i) => ({ id: `n${i}` }));
    const order = (seed: string) => shuffled(names, seed).map((n) => n.id).join();
    expect(order("a")).toBe(order("a"));
    expect(new Set(Array.from({ length: 40 }, (_, i) => order(`voter ${i}`))).size).toBeGreaterThan(30);
    // Each name stands first about as often as the others.
    const firsts = new Map<string, number>();
    for (let i = 0; i < 6000; i++) { const id = shuffled(names, `s${i}`)[0]!.id; firsts.set(id, (firsts.get(id) ?? 0) + 1); }
    for (const n of firsts.values()) expect(Math.abs(n - 1000)).toBeLessThan(150);
  });
  it("makes addresses that cannot collide with our own pages", () => {
    expect(slugFrom("Best of Elk Creek 2027!")).toBe("best-of-elk-creek-2027");
    expect(slugFrom("Café & Son’s")).toMatch(/^[a-z0-9-]+$/);
    for (const s of ["app", "admin", "api", "pricing", "login", "embed", "shop"]) expect(reservedSlug(s), s).toBe(true);
  });
});

describe("mailboxes", () => {
  it("AC3 one mailbox is one mailbox, however it is written", () => {
    const box = (t: string) => readMailbox(t)?.box;
    expect(new Set(["jo.smith@gmail.com", "JoSmith+vote@gmail.com", "josmith@googlemail.com", " j.o.smith@GMAIL.com "].map(box))).toEqual(new Set(["josmith@gmail.com"]));
    // Dots matter everywhere else.
    expect(box("jo.smith@yahoo.com")).not.toBe(box("josmith@yahoo.com"));
    expect(readMailbox("Maria.Lopez84@aol.com")!.shape).toBe("aaaaa.aaaaa99");
  });
  it("refuses what is not an address", () => {
    for (const t of ["", "jo", "jo@", "@x.com", "a..b@x.com", ".a@x.com", "a@x", "a b@x.com", "a@x.com, b@x.com", `${"a".repeat(65)}@x.com`, "a@x.com\nBcc: b@x.com"]) expect(readMailbox(t), t).toBeNull();
  });
  it("shows staff no more than two letters", () => {
    expect(veiled("josmith@gmail.com")).toBe("jo…@gmail.com");
    expect(veiled("bob@gmail.com")).toBe("b…@gmail.com");
  });
});

describe("names", () => {
  it("AC12 finds the approved name behind a hurried one", () => {
    const list = [{ name: "Joe's Pizza" }, { name: "Slate Street Pizza" }, { name: "Joanna's Bakery" }];
    expect(similar("joes pizza", list)[0]!.name).toBe("Joe's Pizza");
    expect(similar("JOE’S PIZZA LLC", list)[0]!.name).toBe("Joe's Pizza");
    expect(similar("slate st pizza", list)[0]!.name).toBe("Slate Street Pizza");
    expect(similar("x", list)).toEqual([]);
  });
  it("offers to join lookalikes, and not strangers", () => {
    const pairs = lookalikes([{ id: "1", name: "Corner House" }, { id: "2", name: "The Corner House Inc." }, { id: "3", name: "Blue Door" }]);
    expect(pairs.map(([a, b]) => a.id + b.id)).toEqual(["12"]);
    expect(likeness("Blue Door", "Corner House")).toBeLessThan(0.3);
    expect(nameKey("Café Olé")).toBe(nameKey("cafe ole"));
    expect(nameKey("The")).not.toBe("");
  });
  it("sends back what is not a name", () => {
    for (const bad of ["", "a", "www.joes.com", "Joe 555 123 4567", "joe@x.com", "x".repeat(81), "Shit Shack"]) expect(nameProblem(bad), bad).not.toBeNull();
    for (const good of ["Scunthorpe Grill", "7 Brew", "Assunta’s", "Dr. Dick Van Dyke"]) expect(nameProblem(good), good).toBeNull();
  });
});

describe("plans", () => {
  const state = { plan: "town" as const, billingStatus: "active" as const, periodEndsAt: new Date("2027-06-01"), grantedUntil: null, billingInterval: "year" as const };
  it("a paid plan counts until its end, and a short while after a failed payment", () => {
    expect(entitlement(state as never, new Date("2027-05-01")).plan.id).toBe("town");
    expect(entitlement({ ...state, billingStatus: "canceled" } as never, new Date("2027-05-31")).plan.id).toBe("town");
    expect(entitlement({ ...state, billingStatus: "canceled" } as never, new Date("2027-06-02")).plan.id).toBe("free");
    expect(entitlement({ ...state, billingStatus: "none", plan: "free" } as never, new Date("2027-05-01")).plan.id).toBe("free");
  });
  it("names the smallest plan that fits, and nobody pays less for more", () => {
    expect(planFor(250)!.id).toBe("free");
    expect(planFor(251)!.id).toBe("town");
    expect(planFor(60_001)!.id).toBe("county");
    expect(planFor(1e9)).toBeNull();
    const all = Object.values(PLANS);
    for (let i = 1; i < all.length; i++) { expect(all[i]!.voters).toBeGreaterThan(all[i - 1]!.voters); expect(all[i]!.live).toBeGreaterThanOrEqual(all[i - 1]!.live); }
  });
});

describe("words on the page", () => {
  it("the record names no person and lets nothing through unread", () => {
    const actions = ["published", "rules_changed", "date", "categories", "added", "joined", "respelled", "moved", "removed", "restored", "finalists", "names_ready", "advertisers", "opened", "closed", "kept", "set_aside", "undone", "looked", "rise_left", "rise_aside", "paper", "sold", "sale_undone", "finished", "winners", "taken_down", "put_back"];
    for (const a of actions) {
      const text = recordText(a, { category: "Pizza", from: "Pizza", to: "Bakery", reason: "closed", closes: "May 1", which: "voting_ends", kind: "entry" });
      expect(text, a).toMatch(/^[A-Z].*\.$/);
      expect(text, a).not.toMatch(/undefined|NaN|null|_/);
    }
    expect(recordText("removed", { category: "Pizza", reason: "closed", votes: null })).toBe("Took a name off in Pizza: the business has closed. It had fewer than 20 votes, now shown on a line of their own.");
    expect(recordText("kept", { voters: 1, reason: "known" })).toBe("Kept 1 voter: we know this reader.");
    expect(Object.keys(REMOVE_REASONS)).toHaveLength(7);
  });
  it("AC55 the rules writer says what is still missing", () => {
    const input: RulesInput = { title: "Best of Elk Creek", paper: "", area: "Elk Creek", contact: "", nominateFrom: "", nominateUntil: "", voteFrom: "2027-05-01", voteUntil: "", nominations: false, finalists: 5, frequency: "once", minCategories: 5, places: 3, staff: "excluded", selling: true, confirm: true };
    const text = rulesText(input);
    expect(rulesGaps(text)).toEqual(["name of your paper", "your email address", "date"]);
    expect(text).toContain("May 1, 2027");
    expect(text).toContain("Neither adds votes");
    expect(text).not.toContain("Nominations\n");
    expect(rulesGaps(rulesText({ ...input, paper: "Elk Creek Herald", contact: "a@b.com", voteUntil: "2027-05-20" }))).toEqual([]);
  });
  it("the ready lists have no category twice", () => {
    for (const set of Object.values(SETS)) {
      const names = set.groups.flatMap((g) => [...g.categories]);
      expect(new Set(names.map((n) => n.toLowerCase())).size, set.name).toBe(names.length);
    }
    expect(READY_COUNT).toBe(175);
  });
  it("countries read the same on the server and in every browser", () => {
    expect(COUNTRIES[0]).toEqual({ code: "US", name: "United States" });
    expect(new Set(COUNTRIES.map((c) => c.code)).size).toBe(COUNTRIES.length);
    expect(countryName("GB")).toBe("United Kingdom");
  });
});

describe("the ribbon", () => {
  it("gives every group with somebody in it at least one pleat, and uses them all", () => {
    for (const [a, b, c] of [[1885, 3, 512], [1, 0, 0], [99_999, 1, 1], [0, 0, 5], [10, 10, 10]] as const) {
      const pleats = pleatsFor([{ tone: "blue", n: a }, { tone: "gold", n: b }, { tone: "red", n: c }], 60);
      expect(pleats).toHaveLength(60);
      for (const [tone, n] of [["blue", a], ["gold", b], ["red", c]] as const) expect(pleats.includes(tone), `${tone} ${n}`).toBe(n > 0);
    }
    expect(new Set(pleatsFor([{ tone: "blue", n: 0 }], 60))).toEqual(new Set(["blank"]));
  });
});
