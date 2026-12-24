// Feasibility test 2: made-up ballots with awkward honest voters and eight kinds of cheating. A simulation, not real voters.
import { writeFileSync } from "node:fs";
import { judge } from "../src/integrity/judge";
import { findRises } from "../src/integrity/rises";
import { FIRST_SAMPLE, readLook } from "../src/integrity/second-look";
import type { Area, Trace } from "../src/integrity/types";

const HOUR = 3_600_000;
const DAY = 24 * HOUR;
function rng(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
type Made = Trace & { fake: string | null; guest?: boolean };
const TOWNS: Area[] = [{ country: "US", region: "TX", zone: "America/Chicago" }, { country: "US", region: "OH", zone: "America/New_York" }, { country: "US", region: "CO", zone: "America/Denver" }, { country: "GB", region: "ENG", zone: "Europe/London" }, { country: "CA", region: "ON", zone: "America/Toronto" }];

export function town(seed: number, cheat: string | null) {
  const r = rng(seed);
  const pick = <T,>(a: readonly T[]) => a[Math.floor(r() * a.length)]!;
  const area = pick(TOWNS);
  const start = Date.UTC(2026, 8, 7, 14);
  const votes: Made[] = [];
  let n = 0;
  const categories = Array.from({ length: 30 + Math.floor(r() * 50) }, (_, c) => ({ id: `c${c}`, field: Array.from({ length: 3 + Math.floor(r() * 5) }, (_, i) => ({ id: `n${c}-${i}`, pull: r() ** 1.5 + 0.1 })) }));
  const choose = (c: (typeof categories)[number]) => { let x = r() * c.field.reduce((s, f) => s + f.pull, 0); for (const f of c.field) if ((x -= f.pull) <= 0) return f.id; return c.field[0]!.id; };
  const localHour = () => { const h = pick([7, 8, 9, 10, 11, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 20, 21, 21, 22, 23, 0]); return h; };
  const LOOKS = Array.from({ length: 160 }, (_, i) => `look${i}`);
  const mailDomain = () => (r() < 0.55 ? "gmail.com" : r() < 0.35 ? "yahoo.com" : r() < 0.4 ? "outlook.com" : r() < 0.4 ? "icloud.com" : r() < 0.5 ? "aol.com" : `work${Math.floor(r() * 60)}.com`);
  const shape = () => pick(["aaaa", "aaaaa", "aaaaaa", "aaaaaaa", "aaaaaaaa", "aaaaaaaaaa", "aaaa.aaaaa", "aaaaa.aaaaaa", "aaaaa99", "aaaaaa99", "aaaaaa9", "aaaaa999", "aaaaaaa1999".replace("1999", "9999"), "a.aaaaaa"]);
  const offset = area.zone === "America/Chicago" ? 5 : area.zone === "America/Denver" ? 6 : area.zone === "Europe/London" ? -1 : 4;
  const when = (day: number) => start - 14 * HOUR + day * DAY + (localHour() + offset + r()) * HOUR;
  function honest(at: number, over: Partial<Trace> & { favourite?: [string, string] } = {}): Made {
    const id = `v${n++}`;
    const picks: Record<string, string> = {};
    const many = over.favourite && r() < 0.6 ? 0 : 1 + Math.floor(r() ** 2 * categories.length * 0.8);
    for (let i = 0; i < many; i++) { const c = pick(categories); picks[c.id] = choose(c); }
    if (over.favourite) picks[over.favourite[0]] = over.favourite[1];
    const { favourite: _f, ...rest } = over;
    const away = r();
    const abroad = away < 0.012;
    const outside = away < 0.09;
    const work = Boolean(rest.mail);
    return {
      id, opened: at - 60_000 - r() * 600_000, confirmed: at, activeMs: 6000 + many * (1500 + r() * 6000),
      mail: work ? rest.mail! : { box: `b${id}`, domain: mailDomain(), shape: shape(), throwaway: r() < 0.002 },
      net: { address: `ip${seed}-${Math.floor(r() * 40000)}`, country: abroad ? pick(["MX", "DE", "IN", "ES"]) : area.country, region: abroad ? "X" : outside ? pick(["CA", "FL", "NY", "WA"]) : area.region, zone: abroad ? "Europe/Berlin" : outside ? pick(["America/Los_Angeles", "America/New_York"]) : area.zone, hosting: r() < 0.012 },
      device: { id: `d${id}`, look: pick(LOOKS), zone: r() < 0.01 ? "Asia/Kolkata" : abroad ? "Europe/Berlin" : outside ? (r() < 0.5 ? area.zone : "America/New_York") : area.zone },
      picks, fake: null, ...rest,
    };
  }
  const days = 21;
  const crowd = 300 + Math.floor(r() ** 2 * 4500);
  for (let i = 0; i < crowd; i++) votes.push(honest(when(r() < 0.25 ? 0 : r() < 0.3 ? days - 1 : Math.floor(r() * days))));
  // Offices, schools and care homes: many people, one address, alike computers.
  for (let o = 0; o < 3 + r() * 5; o++) { const address = `office${seed}-${o}`; const looks = [pick(LOOKS), pick(LOOKS), pick(LOOKS)]; const domain = r() < 0.5 ? `work${o}.com` : "gmail.com"; const day = Math.floor(r() * days); for (let i = 0; i < 5 + r() * 35; i++) { const v = honest(when(day)); v.net = { address, country: area.country, region: area.region, zone: area.zone, hosting: false }; v.device.look = pick(looks); v.device.zone = area.zone; if (r() < 0.7) v.mail = { ...v.mail, domain }; votes.push(v); } }
  // Families round one tablet.
  for (let f = 0; f < crowd * 0.02; f++) { const at = when(Math.floor(r() * days)); const device = `family${f}`; const look = pick(LOOKS); const address = `home${f}`; for (let i = 0; i < 2 + r() * 2; i++) { const v = honest(at + i * 240_000); v.device = { id: device, look, zone: area.zone }; v.net.address = address; votes.push(v); } }
  // Businesses that ask their customers: a big honest burst for one name.
  const rallied: [string, string][] = [];
  for (let b = 0; b < 2 + r() * 4; b++) { const c = pick(categories); const f = pick(c.field); rallied.push([c.id, f.id]); const at = when(Math.floor(r() * days)); const many = 40 + r() * 280; for (let i = 0; i < many; i++) votes.push(honest(at + -Math.log(1 - r()) * HOUR * 1.4, { favourite: [c.id, f.id] })); }
  // A shop's guest network and counter tablet, honestly used.
  { const c = pick(categories); const f = pick(c.field); const day = Math.floor(r() * days); for (let i = 0; i < 25; i++) { const v = honest(when(day + Math.floor(r() * 3)), { favourite: [c.id, f.id] }); v.net = { address: `shop${seed}`, country: area.country, region: area.region, zone: area.zone, hosting: false }; votes.push(v); } }

  // A lakeside hotel that writes to last summer's guests: honest fans, half of them from other states.
  { const c = pick(categories); const f = pick(c.field); const at = when(Math.floor(r() * days)); for (let i = 0; i < 60 + r() * 120; i++) { const v = honest(at + -Math.log(1 - r()) * HOUR * 10, { favourite: [c.id, f.id] }); if (r() < 0.45) { const region = pick(["CA", "FL", "NY", "WA", "IL"]); v.net = { ...v.net, country: area.country, region, zone: "America/New_York" }; v.device.zone = "America/New_York"; } v.guest = true; votes.push(v); } }

  let target: [string, string] | null = null;
  if (cheat) {
    const c = pick(categories);
    const f = c.field.reduce((a, b) => (a.pull < b.pull ? a : b));
    target = [c.id, f.id];
    const tally = new Map<string, number>();
    for (const v of votes) { const p = v.picks[c.id]; if (p) tally.set(p, (tally.get(p) ?? 0) + 1); }
    // Enough to win, with something to spare. At least a small order.
    const amount = Math.max(40, Math.ceil((Math.max(0, ...tally.values()) - (tally.get(f.id) ?? 0)) * (1.1 + r() * 0.8)));
    const from = when(Math.floor(r() * (days - 5)));
    for (let i = 0; i < amount; i++) {
      const v = honest(from, { favourite: target });
      v.fake = cheat; v.id = `x${n++}`; v.picks = { [target[0]]: target[1] };
      const local = { country: area.country, region: area.region, zone: area.zone, hosting: false };
      v.device.zone = area.zone;
      if (cheat === "script") { v.confirmed = from + i * 20_000 * (0.8 + r() * 0.4); v.activeMs = 800 + r() * 2500; v.mail = { box: v.id, domain: `own${seed}.com`, shape: "aaaaaa99", throwaway: false }; v.net = { address: `dc${Math.floor(r() * 30)}`, country: area.country, region: "VA", zone: "America/New_York", hosting: true }; v.device.look = pick(LOOKS.slice(0, 5)); v.device.zone = "UTC"; }
      if (cheat === "throwaway") { v.confirmed = from + r() * 2 * DAY; v.activeMs = 3000 + r() * 9000; v.mail = { box: v.id, domain: pick(["mailinator.com", "guerrillamail.com", "temp-mail.org"]), shape: "aaaaaaaa", throwaway: r() < 0.97 }; v.net = { ...local, address: `m${Math.floor(r() * 60)}` }; }
      if (cheat === "one_gmail") { v.confirmed = from + r() * DAY; v.mail = { box: `same${Math.floor(i / 40)}`, domain: "gmail.com", shape: "a.a.aaaaa", throwaway: false }; v.net = { ...local, address: `g${Math.floor(r() * 4)}` }; }
      if (cheat === "shop_tablet") { v.confirmed = from + (i / amount) * 4 * DAY + r() * HOUR; v.activeMs = 5000 + r() * 12000; const wiped = r() < 0.5; v.device = { id: wiped ? `w${v.id}` : `tablet${seed}`, look: `tablet${seed}`, zone: area.zone }; v.net = { ...local, address: `shopnet${seed}` }; }
      if (cheat === "click_farm") { v.confirmed = from + -Math.log(1 - r()) * 0.02 * HOUR * i ** 0.9 + r() * 3 * DAY; v.activeMs = 5000 + r() * 15000; v.mail = { box: v.id, domain: "gmail.com", shape: r() < 0.7 ? "aaaaaaaaaaa9999" : shape(), throwaway: false }; v.net = { address: `res${v.id}`, country: r() < 0.97 ? area.country : "IN", region: r() < 0.25 ? area.region : pick(["CA", "FL", "NY", "WA", "GA"]), zone: "America/New_York", hosting: r() < 0.1 }; v.device.zone = r() < 0.9 ? "Asia/Dhaka" : area.zone; v.device.look = pick(LOOKS.slice(0, 12)); }
      if (cheat === "careful") { v.confirmed = from + r() * 5 * DAY; v.activeMs = 9000 + r() * 40000; v.mail = { box: v.id, domain: r() < 0.8 ? "gmail.com" : "outlook.com", shape: r() < 0.5 ? "aaaaaaaaa9999" : shape(), throwaway: false }; v.net = { address: `res${v.id}`, ...local, region: r() < 0.35 ? area.region : pick(["CA", "FL", "NY", "WA", "GA"]) }; v.device.zone = r() < 0.35 ? "Asia/Dhaka" : area.zone; for (let k = 0; k < r() * 4; k++) { const o = pick(categories); v.picks[o.id] = choose(o); } }
      // The same seller without a slip: local connections, the local clock, ordinary names, and other categories filled in.
      if (cheat === "flawless") { v.confirmed = from + r() * 5 * DAY; v.activeMs = 15000 + r() * 40000; v.mail = { box: v.id, domain: mailDomain(), shape: shape(), throwaway: false }; v.net = { ...local, address: `res${v.id}` }; for (let k = 0; k < 4; k++) { const o = pick(categories); if (o.id !== target[0]) v.picks[o.id] = pick(o.field).id; } }
      // The same again, delivered on the days and at the hours when honest readers vote. No rise, nothing to ask about.
      if (cheat === "slow") { v.confirmed = when(r() < 0.25 ? 0 : r() < 0.3 ? days - 1 : Math.floor(r() * days)); v.opened = v.confirmed - 60_000 - r() * 600_000; v.activeMs = 15000 + r() * 40000; v.mail = { box: v.id, domain: mailDomain(), shape: shape(), throwaway: false }; v.net = { ...local, address: `res${v.id}` }; for (let k = 0; k < 4; k++) { const o = pick(categories); if (o.id !== target[0]) v.picks[o.id] = pick(o.field).id; } }
      votes.push(v);
    }
  }
  return { area, votes, target };
}

const CHEATS = ["script", "throwaway", "one_gmail", "shop_tablet", "click_farm", "careful", "flawless"];
type Tally = { all: number; aside: number; held: number; contests: number; stolen: number; alarm: number; look: number; first: number; right: { counted: number; struck: number; kept: number; looked: number; checked: number } };
const caught = new Map<string, Tally>();
const why = new Map<string, number>();
let firsts = 0, wronglyFirst = 0, firstMails = 0;
let honest = 0, held = 0, aside = 0, guests = 0, guestsTouched = 0, falseAlarms = 0, wronglyFewer = 0, slowest = 0, worst = 0;
/** One in nine is the slow seller. They come last, so that the ballots before them stay the ones of earlier runs. */
const mixed = Number(process.argv[2] ?? 200);
const contests = mixed + Math.floor(mixed / 8);
const first = Number(process.argv[3] ?? 1);
/** How many answer a second look. Guesses: nobody has measured this. Set the seller's share from the command line. */
const ANSWER = { honest: 0.4, seller: Number(process.argv[4] ?? 0.05) };
for (let i = 0; i < contests; i++) {
  const cheat = i >= mixed ? "slow" : i % 8 === 7 ? null : CHEATS[i % 8]!;
  const { area, votes, target } = town(first * 1000 + i, cheat);
  const r = rng(first * 77 + i);
  const began = performance.now();
  const verdicts = judge(votes, area);
  const status = new Map(verdicts.map((v) => [v.id, v.status]));
  const rises = findRises(votes, (id) => status.get(id) !== "aside");
  slowest = Math.max(slowest, performance.now() - began);
  const tally = (stands: (v: Made) => boolean) => { const m = new Map<string, number>(); for (const v of votes) { const p = target && v.picks[target[0]]; if (p && stands(v)) m.set(p, (m.get(p) ?? 0) + 1); } return m; };
  const winner = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1])[0]?.[0];
  const truth = tally((v) => !v.fake);
  const top = Math.max(0, ...truth.values());
  const right = (m: Map<string, number>) => { const w = winner(m); return w && truth.get(w) === top ? 1 : 0; };
  verdicts.forEach((v, k) => {
    const vote = votes[k]!;
    if (vote.fake) { const c = caught.get(vote.fake) ?? { all: 0, aside: 0, held: 0, contests: 0, stolen: 0, alarm: 0, look: 0, first: 0, right: { counted: 0, struck: 0, kept: 0, looked: 0, checked: 0 } }; c.all++; if (v.status === "aside") c.aside++; if (v.status === "check") c.held++; caught.set(vote.fake, c); return; }
    honest++;
    if (vote.guest) { guests++; if (v.status !== "counted") guestsTouched++; }
    if (v.status === "check") held++;
    if (v.status === "aside") aside++;
    if (v.status !== "counted") for (const f of v.findings) why.set(`${v.status} ${f.reason}`, (why.get(`${v.status} ${f.reason}`) ?? 0) + 1);
  });
  worst = Math.max(worst, votes.filter((v) => !v.fake && status.get(v.id) === "aside").length / votes.filter((v) => !v.fake).length);
  // A person asks for a second look at every rise that decides a category.
  const struck = new Set<string>();
  const byId = new Map(votes.map((v) => [v.id, v]));
  for (const rise of rises) {
    const others = votes.filter((v) => v.picks[rise.category] && v.picks[rise.category] !== rise.nominee && status.get(v.id) !== "aside").sort(() => r() - 0.5).slice(0, rise.voters.length);
    const answers = (ids: string[]) => ids.filter((id) => r() < (byId.get(id)!.fake ? ANSWER.seller : ANSWER.honest));
    const own = answers(rise.voters);
    const finding = readLook({ asked: rise.voters.length, answered: own.length, othersAsked: others.length, othersAnswered: answers(others.map((v) => v.id)).length });
    const bought = Boolean(target && rise.category === target[0] && rise.nominee === target[1]);
    if (!bought) { falseAlarms++; if (finding === "fewer") wronglyFewer++; }
    if (bought) { const c = caught.get(cheat!)!; c.alarm++; if (finding === "fewer") c.look++; }
    if (finding === "fewer") for (const id of rise.voters) if (!own.includes(id)) struck.add(id);
  }
  // Then the voters of every first place are asked the same question, and as many others. A name that comes first after that is asked about too.
  const r2 = rng(first * 991 + i);
  const said = new Map<string, boolean>();
  const says = (id: string) => { if (!said.has(id)) said.set(id, r2() < (byId.get(id)!.fake ? ANSWER.seller : ANSWER.honest)); return said.get(id)!; };
  const mixed2 = new Map(votes.map((v) => [v.id, r2()]));
  const asked = new Set<string>();
  const gone = new Set(struck);
  let found = false;
  for (let round = 0; round < 3; round++) {
    const byCategory = new Map<string, Map<string, string[]>>();
    for (const v of votes) if (status.get(v.id) === "counted" && !gone.has(v.id)) for (const [c, n] of Object.entries(v.picks)) { const m = byCategory.get(c) ?? new Map<string, string[]>(); byCategory.set(c, m); m.set(n, [...(m.get(n) ?? []), v.id]); }
    for (const [c, names] of byCategory) {
      const [name, own] = [...names].sort((a, b) => b[1].length - a[1].length)[0]!;
      if (asked.has(`${c}|${name}`)) continue;
      asked.add(`${c}|${name}`);
      const order = (ids: string[]) => [...ids].sort((a, b) => mixed2.get(a)! - mixed2.get(b)!);
      // One order for everybody, until enough voters of the first place are among them. Then who got a mail says nothing about who is first.
      const mine = new Set(own);
      const everybody = order([...names.values()].flat());
      let seen = 0;
      const drawn = everybody.filter((id) => { if (seen >= FIRST_SAMPLE) return false; if (mine.has(id)) seen++; return true; });
      const others = drawn.filter((id) => !mine.has(id));
      const ask = (ids: string[]) => readLook({ asked: ids.length, answered: ids.filter(says).length, othersAsked: others.length, othersAnswered: others.filter(says).length });
      let finding = ask(drawn.filter((id) => mine.has(id)));
      if (finding === "fewer" && own.length > FIRST_SAMPLE) finding = ask(own);
      const bought = Boolean(target && c === target[0] && name === target[1]);
      if (!bought) { firsts++; if (finding === "fewer") wronglyFirst++; }
      if (finding !== "fewer") continue;
      if (bought) found = true;
      for (const id of own) if (!says(id)) gone.add(id);
    }
  }
  firstMails += said.size / votes.length;
  if (cheat) {
    const c = caught.get(cheat)!;
    c.contests++;
    if (found) c.first++;
    c.right.checked += right(tally((v) => status.get(v.id) === "counted" && !gone.has(v.id)));
    if (winner(tally(() => true)) === target![1]) c.stolen++;
    c.right.struck += right(tally((v) => status.get(v.id) === "counted"));
    c.right.kept += right(tally((v) => status.get(v.id) !== "aside"));
    c.right.looked += right(tally((v) => status.get(v.id) === "counted" && !struck.has(v.id)));
  }
}
const pc = (a: number, b: number) => `${((100 * a) / Math.max(1, b)).toFixed(1)}%`;
console.log(`${contests} made-up contests, ${honest} honest votes: set aside ${pc(aside, honest)} (worst contest ${pc(worst, 1)}), held for a check ${pc(held, honest)}; hotel guests touched ${pc(guestsTouched, guests)}`);
console.log(`honest rises that asked for a second look: ${(falseAlarms / contests).toFixed(1)} per contest; seller answers ${pc(ANSWER.seller, 1)} of second looks, honest voters ${pc(ANSWER.honest, 1)} (both guessed)`);
console.log("cheat | votes | set aside | held | caught | stolen if nobody checks | rise seen | second look agrees | right winner: held kept / held struck / after second look | first place found / right winner after that");
for (const [k, c] of caught) console.log(`${k} | ${c.all} | ${pc(c.aside, c.all)} | ${pc(c.held, c.all)} | ${pc(c.aside + c.held, c.all)} | ${c.stolen}/${c.contests} | ${c.alarm}/${c.contests} | ${c.look}/${c.contests} | ${c.right.kept} / ${c.right.struck} / ${c.right.looked} of ${c.contests} | ${c.first} / ${c.right.checked}`);
console.log(`honest rises wrongly called bought by the second look: ${wronglyFewer} of ${falseAlarms}`);
console.log(`first places wrongly called bought when all are asked: ${wronglyFirst} of ${firsts}; share of voters who got a mail: ${pc(firstMails, contests)}`);
console.log(`slowest contest ${slowest.toFixed(0)} ms`);
console.log("honest votes touched because of:", [...why].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([k, v]) => `${k} ${v}`).join(", "));
// For the page that says how much gets through: raw counts, added up by scripts/measured.mjs.
if (process.env.JSON_OUT) writeFileSync(process.env.JSON_OUT, JSON.stringify({ contests, honest, held, aside, worst, guests, guestsTouched, falseAlarms, wronglyFewer, firsts, wronglyFirst, answer: ANSWER, caught: Object.fromEntries(caught) }));
