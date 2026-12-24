// An invented town for the public sample and for demo data. The paper, the shops and every reader are made up.
// The count is not: these votes go through the same code as real ones.
import { randomBytes, randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { CHEATS, inventVoters, type Invented, type InventedYear } from "../src/integrity/invent";
import { DEFAULT_RULES, type Rules } from "../src/lib/ballot";
import { toLocal } from "../src/lib/dates";
import { sha256 } from "../src/server/crypto";
import { withWorkspace } from "../src/server/db/client";
import { ballots, nominees, offers, orders, shops, voters } from "../src/server/db/schema";
import { advance, createBallot, createPublication, getBallot, publishBallot, publishWinners, readTree, saveSetup, type SavedGroup, type TreeGroup } from "../src/server/services/ballots";
import { saveAdvertisers } from "../src/server/services/advertisers";
import { decide, finishCount, listVoters } from "../src/server/services/count";
import { askFirstPlaces, askRest, askSecondLook, listLooks, settleLook } from "../src/server/services/looks";
import { namesReady, removeName } from "../src/server/services/names";
import { writeInvented } from "../src/server/services/practice";
import type { Publication } from "../src/server/services/public";
import { addLine } from "../src/server/services/record";
import type { Actor } from "../src/server/services/workspaces";

export const TOWN: TreeGroup[] = (
  [
    ["Food", { Bakery: "Two Geese Bakery|The Proving Drawer|Marigold Bread|Crumb & Kettle|Halloway's", Pizza: "Slate Street Pizza|Nonna Vitelli|The Brick Peel|Pie Harbor|Little Oven", "Breakfast": "The Griddle Room|Fern's Diner|Sunny Side Annex|Biscuit Union", Burger: "Hobart's Drive-In|The Low Counter|Cattle & Rye|Patty's on Fourth", "Ice Cream": "Winter Garden Scoops|The Cold Spoon|Dairy Lane" }],
    ["Drinks and Going Out", { "Coffee Shop": "Quill Coffee|Paper Lantern|Second Cup of Morning|Depot Roasters|The Slow Drip", Brewery: "Millrace Brewing|Tin Hat Ales|Copper Heron", "Live Music Venue": "The Velvet Barn|Station Hall|Back Porch Stage" }],
    ["Shopping", { Bookstore: "Dog-Eared Books|The Reading Lamp|Folio & Son", Florist: "Stem & Thistle|Wren's Flowers|Bloom Yard|Petal Post", "Hardware Store": "Ostrander Hardware|The Nail Bin|Quillhaven Supply", "Gift Shop": "Bluebird & Twine|The Curio Shelf|Parcel & Post|Tansy Lane", "Thrift Store": "Second Story|The Kind Closet|Attic Finds" }],
    ["Home and Services", { Plumber: "Dunmore Plumbing|Clearwater & Sons|Pipe Dream Plumbing|Rivet Plumbing", Electrician: "Bright Line Electric|Volta Home|Kestrel Electric", "Auto Repair": "Garrity Auto|Fifth Gear Garage|Honest Wrench|Lakeside Motors", "Real Estate Agent": "Pilar Ostrow|Dev Ransome|June Applewhite|Marcus Teel", "Hair Salon": "Shear Folly|The Comb Room|Nettle & Co.|Studio Wick" }],
    ["Health and Family", { Dentist: "Orchard Dental|Dr. Imani Frost|Smile House", Veterinarian: "Paws on Pine|Quillhaven Animal Clinic|Barn Owl Vets", Gym: "Iron Pantry|The Yard Gym|North End Fitness", "Dance Studio": "Pointe & Plie|Studio Sway|The Tap Room" }],
    ["Life in Town", { "Annual Event": "Lantern Walk|River Days|The Pumpkin Regatta|Winter Market", Teacher: "Ms. Abara, Room 12|Mr. Lindqvist, Band|Mrs. Okafor, Kindergarten|Coach Delgado" }],
  ] as [string, Record<string, string>][]
).map(([name, c]) => ({ name, categories: Object.entries(c).map(([category, names]) => ({ name: category, nominees: names.split("|").map((n) => ({ name: n })) })) }));
/** Said in the ad department before voting opened. Kept as a list, shown as a number. */
const ADVERTISERS = ["Slate Street Pizza", "Garrity Auto", "Orchard Dental", "Pilar Ostrow", "Ostrander Hardware", "Bright Line Electric", "The Comb Room", "Hobart's Drive-In", "Copper Heron", "Folio & Son", "North End Fitness", "Lakeside Motors", "Quillhaven Animal Clinic", "Dev Ransome", "Petal Post"];

const DAY = 86_400_000;
const HOUR = 3_600_000;
/** `at` moves the clock of the script, so that the record shows believable dates. */
export type Clock = (at: number) => void;
export const townPaper = (actor: Actor, name = "The Quillhaven Courier", color = "#1c6b4f"): Promise<Publication> => createPublication(actor, { name, place: "Quillhaven", country: "US", region: "OH", timezone: "America/New_York", website: "", color });

export async function townBallot(actor: Actor, p: Publication, o: { title: string; year: number; opens: number; days: number; voters: number; seed: number; clock: Clock; until?: "vote" | "settle" | "winners"; rules?: Partial<Rules>; now?: number; kind?: InventedYear }): Promise<string> {
  o.clock(o.opens - 21 * DAY);
  const id = await createBallot(actor, { publicationId: p.id, title: o.title, year: o.year, tree: TOWN, way: "ready" });
  const get = async () => (await getBallot(actor.workspaceId, id)).ballot;
  const rules: Rules = { ...DEFAULT_RULES, minCategories: 3, finalists: 5, showVotes: true, ...o.rules };
  const closes = o.opens + o.days * DAY;
  const local = (ms: number) => toLocal(new Date(ms), p.timezone);
  await saveSetup(actor, await get(), p, { title: o.title, intro: "Every vote helps a neighbor. Skip whatever you do not know.", slug: "", rules, dates: { nominateFrom: rules.nominations ? local(o.opens - 20 * DAY) : "", nominateUntil: rules.nominations ? local(o.opens - 4 * DAY) : "", voteFrom: local(o.opens), voteUntil: local(closes) } });
  await publishBallot(actor, await get(), p);
  o.clock(o.opens - 3 * DAY + HOUR);
  await removeName(actor, await get(), (await readTree(actor.workspaceId, id))[0]!.categories[2]!.nominees.find((n) => n.name === "Sunny Side Annex")!.id, "closed");
  await saveAdvertisers(actor, await get(), ADVERTISERS.join("\n"));
  o.clock(o.opens - 3 * DAY + 2 * HOUR);
  if (rules.nominations) await namesReady(actor, await get());
  await sell(actor, id, await readTree(actor.workspaceId, id), o.clock, o.opens);
  o.clock(o.opens + 1_000);
  await advance(await get(), p);

  const tree = await readTree(actor.workspaceId, id);
  const end = Math.min(closes, o.now ?? closes);
  const people = inventVoters(tree.flatMap((g) => g.categories).map((c) => ({ id: c.id, names: c.nominees.map((n) => n.id) })), { country: p.country, region: p.region, zone: p.timezone }, o.opens, closes, o.seed, o.voters, o.kind).filter((v) => v.confirmed < end).map((v) => ({ ...v, mail: { ...v.mail, box: v.mail.box.replace(/@.*/, "@mail.example") } }));
  await withWorkspace(actor.workspaceId, (tx) => writeInvented(tx, actor, id, people, (n) => `SAMPLE-${n.slice(0, 13).toUpperCase()}`));
  if ((o.until ?? "winners") === "vote") return id;

  o.clock(closes + 60_000);
  await advance(await get(), p);
  if (o.until === "settle") return id;

  /* What a careful editor does the morning after. */
  o.clock(closes + 11 * HOUR);
  const { rows } = await listVoters(actor, id, { show: "check", page: 0 });
  if (rows.length > 3) await decide(actor, await get(), rows.slice(0, 3).map((r) => r.id), "keep", "household");
  o.clock(closes + 12 * HOUR);
  for (const rise of await listLooks(actor, id, "rise")) await askSecondLook(actor, await get(), rise.id);
  await askFirstPlaces(actor, await get());
  // Answers count when they come within two days. After that the numbers are fixed and can be read.
  o.clock(closes + 30 * HOUR);
  await answers(actor, id);
  let at = closes + 3 * DAY;
  o.clock(at);
  for (const rise of await listLooks(actor, id, "rise")) await settleLook(actor, await get(), rise.id, rise.look?.says === "fewer" ? "aside" : "left");
  for (let round = 0; round < 4; round++) {
    const odd = (await listLooks(actor, id, "first")).filter((x) => !x.outcome && !x.settleFrom && x.look?.says === "fewer");
    if (!odd.length) break;
    for (const x of odd) await (x.more ? askRest(actor, await get(), x.id) : settleLook(actor, await get(), x.id, "aside"));
    o.clock(at + DAY);
    await answers(actor, id);
    at += 2 * DAY + HOUR;
    o.clock(at);
  }
  o.clock(at + HOUR);
  await finishCount(actor, await get());
  o.clock(at + 2 * DAY);
  await publishWinners(actor, await get(), p);
  return id;
}

/** Four in ten readers answer a second look, one in twenty bought mailboxes. Both rates are guesses. */
async function answers(actor: Actor, ballotId: string) {
  await withWorkspace(actor.workspaceId, async (tx) => {
    const asked = (await tx.select().from(voters).where(eq(voters.ballotId, ballotId))).filter((v) => v.lookAskedAt && !v.lookAnsweredAt);
    for (const v of asked) {
      const cheat = CHEATS.includes(v.invented as Invented);
      if (parseInt(sha256(v.emailCode ?? "").slice(0, 6), 16) % 100 < (cheat ? 5 : 40)) await tx.update(voters).set({ lookAnsweredAt: new Date(), lookAnswer: true }).where(eq(voters.id, v.id));
    }
  });
}

/** Two bigger entries and one sponsor of a category, paid before voting opened. */
async function sell(actor: Actor, ballotId: string, tree: SavedGroup[], clock: Clock, opens: number) {
  const find = (category: string, name: string) => { const c = tree.flatMap((g) => g.categories).find((x) => x.name === category)!; return { categoryId: c.id, nomineeId: c.nominees.find((n) => n.name === name)!.id }; };
  const list = [
    { kind: "entry" as const, category: "Pizza", name: "Slate Street Pizza", about: "Wood fire, long dough, closed on Mondays.", cents: 14_900 },
    { kind: "entry" as const, category: "Florist", name: "Wren's Flowers", about: "Bouquets by the armful. Free delivery in town.", cents: 14_900 },
    { kind: "category" as const, category: "Teacher", name: "Coach Delgado", sponsor: "Folio & Son", cents: 35_000 },
  ];
  let i = 0;
  const offered = new Map<string, string>();
  for (const s of list) {
    clock(opens - 2 * DAY + i++ * 3 * HOUR);
    await withWorkspace(actor.workspaceId, async (tx) => {
      const base = { workspaceId: actor.workspaceId, ballotId };
      if (!offered.has(s.kind)) offered.set(s.kind, (await tx.insert(offers).values({ ...base, kind: s.kind, name: s.kind === "entry" ? "Bigger entry" : "Sponsor a category", priceCents: s.cents, currency: "USD", places: s.kind === "entry" ? null : 1 }).returning())[0]!.id);
      const token = randomBytes(32).toString("base64url");
      const [shop] = await tx.insert(shops).values({ ...base, name: s.sponsor ?? s.name, contact: "Invented", email: `${randomUUID().slice(0, 8)}@shop.example`, tokenHash: sha256(token), tokenSealed: actor.vault.sealJson(token, `shop:${ballotId}`), confirmedAt: new Date(), acceptedAt: new Date() }).returning();
      const { categoryId, nomineeId } = find(s.category, s.name);
      if (s.kind === "entry") await tx.update(nominees).set({ shopId: shop!.id, about: s.about }).where(eq(nominees.id, nomineeId));
      await tx.insert(orders).values({ ...base, offerId: offered.get(s.kind)!, shopId: shop!.id, kind: s.kind, nomineeId: s.kind === "entry" ? nomineeId : null, categoryId: s.kind === "category" ? categoryId : null, status: "paid", reservedUntil: new Date(Date.now() + 2 * DAY), priceCents: s.cents, currency: "USD", paidAt: new Date(), paidBy: "staff", sponsorName: s.sponsor ?? "" });
      const [b] = await tx.select().from(ballots).where(eq(ballots.id, ballotId));
      await addLine(tx, b!, "The publisher", "sold", { kind: s.kind });
    });
  }
}
