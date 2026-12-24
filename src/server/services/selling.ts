import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { and, asc, count, desc, eq, gt, inArray, isNotNull, isNull, ne, or, sql } from "drizzle-orm";
import { z } from "zod";
import { phaseOf, type Phase } from "@/lib/ballot";
import { moment } from "@/lib/dates";
import { nameKey } from "@/lib/names";
import { newToken, sha256 } from "../crypto";
import { database, withWorkspace, type Tx } from "../db/client";
import { ballots, categories, counts, nominees, offers, orders, publications, shops, type OfferKind, type OrderStatus } from "../db/schema";
import { sendEmail } from "../email/send";
import { env } from "../env";
import { Problem, report } from "../errors";
import { track } from "../events";
import { limit } from "../limits";
import { readMailbox } from "@/lib/mailbox";
import { isThrowaway, origin } from "../network";
import { dropImage, saveImage } from "./images";
import { recountBought } from "./count";
import { forget, hold, vaultOf, type Ballot, type Publication, type PublicBallot } from "./public";
import { addLine, resultMark } from "./record";
import { planOf } from "./usage";
import type { Actor } from "./workspaces";
import { spendMail } from "../email/caps";

export const HOLD_HOURS = 48;
export const OFFER_KINDS: Record<OfferKind, { name: string; does: string }> = {
  entry: { name: "Bigger entry", does: "A picture, a text and a link next to the name, in one category" },
  category: { name: "Category sponsor", does: "“Presented by” with a logo above one category" },
  ballot: { name: "Ballot sponsor", does: "A logo and a link at the top of the whole ballot" },
  winner: { name: "Winner package", does: "Something for the places you announce, like an ad in the winners’ issue. Goes on sale by itself when the winners are public" },
};
const id = z.uuid();
const early: Phase[] = ["draft", "soon", "nominate", "tidy", "vote"];
/** A winner package is sold after the count, everything else before voting closes. */
export const onSaleIn = (kind: OfferKind, phase: Phase) => (kind === "winner" ? phase === "winners" : early.includes(phase));

async function mustSell(workspaceId: string): Promise<void> {
  const { plan } = await planOf(workspaceId);
  if (!plan.selling) throw new Problem("Selling entries and sponsors starts with the Town plan.", "limit");
}

// ---- Offers ----

const offerSchema = z.object({
  kind: z.enum(["entry", "category", "ballot", "winner"]),
  name: z.string().trim().min(2, "Give the offer a name.").max(60),
  about: z.string().trim().max(300, "Keep the text under 300 characters."),
  price: z.number().min(0, "The price cannot be below zero.").max(100_000, "The price is too high."),
  currency: z.enum(["USD", "CAD", "GBP", "EUR", "AUD", "NZD"]),
  places: z.number().int().min(1).max(1_000).nullable(),
  paymentLink: z.string().trim().max(300).refine((v) => !v || /^https:\/\/[\w.-]+\.[a-z]{2,}\/[\w/?=&%.-]+$/i.test(v), "Paste the full link, starting with https://.").transform((v) => v || null),
});
export type OfferInput = z.input<typeof offerSchema>;
export async function saveOffer(actor: Actor, ballot: Ballot, offerId: string | null, input: OfferInput): Promise<void> {
  await mustSell(actor.workspaceId);
  if (ballot.kind === "poll") throw new Problem("Polls have no sponsors.", "conflict");
  const { price, ...d } = offerSchema.parse(input);
  const values = { ...d, priceCents: Math.round(price * 100) };
  await withWorkspace(actor.workspaceId, async (tx) => {
    if (offerId) await tx.update(offers).set({ name: values.name, about: values.about, priceCents: values.priceCents, currency: values.currency, places: values.places, paymentLink: values.paymentLink }).where(and(eq(offers.id, id.parse(offerId)), eq(offers.ballotId, ballot.id)));
    else {
      const [n] = await tx.select({ n: count() }).from(offers).where(eq(offers.ballotId, ballot.id));
      if (n!.n >= 20) throw new Problem("A ballot can have 20 offers.", "limit");
      await tx.insert(offers).values({ ...values, workspaceId: actor.workspaceId, ballotId: ballot.id });
    }
  });
}
export const setOfferOpen = (actor: Actor, ballotId: string, offerId: string, open: boolean) => withWorkspace(actor.workspaceId, (tx) => tx.update(offers).set({ open }).where(and(eq(offers.id, id.parse(offerId)), eq(offers.ballotId, ballotId))));

/** Orders that hold a place: paid, or reserved and not run out. */
const holds = (now: Date) => or(eq(orders.status, "paid"), and(eq(orders.status, "reserved"), gt(orders.reservedUntil, now)));
export interface OfferView {
  id: string;
  kind: OfferKind;
  name: string;
  about: string;
  priceCents: number;
  currency: string;
  places: number | null;
  paymentLink: string | null;
  open: boolean;
  taken: number;
}
export async function listOffers(workspaceId: string, ballotId: string, now = new Date()): Promise<OfferView[]> {
  return withWorkspace(workspaceId, async (tx) => {
    const list = await tx.select().from(offers).where(eq(offers.ballotId, ballotId)).orderBy(asc(offers.createdAt));
    const taken = new Map((await tx.select({ id: orders.offerId, n: count() }).from(orders).where(and(eq(orders.ballotId, ballotId), holds(now))).groupBy(orders.offerId)).map((x) => [x.id, x.n]));
    return list.map((o) => ({ id: o.id, kind: o.kind, name: o.name, about: o.about, priceCents: o.priceCents, currency: o.currency, places: o.places, paymentLink: o.paymentLink, open: o.open, taken: taken.get(o.id) ?? 0 }));
  });
}

// ---- Shops: claim, page, kit ----

export async function claimShop(b: PublicBallot, nomineeId: string, input: { contact: string; email: string }): Promise<void> {
  if (b.ballot.practiceOf || b.ballot.kind === "poll") throw new Problem("Entries on this page cannot be claimed.", "conflict");
  const contact = z.string().trim().min(2, "Enter your name.").max(80).parse(input.contact);
  const mail = readMailbox(input.email);
  if (!mail) throw new Problem("Enter a full email address, like name@company.com.");
  if (isThrowaway(mail.domain)) throw new Problem("Use the address of the business, not a throwaway one.");
  await limit(`claim:${(await origin()).address}`, 20, 86_400);
  const { ballot, publication } = b;
  const { plan } = await planOf(ballot.workspaceId);
  const vault = await vaultOf(ballot.workspaceId);
  const token = newToken();
  const shop = await withWorkspace(ballot.workspaceId, async (tx) => {
    const [n] = await tx.select().from(nominees).where(and(eq(nominees.id, id.parse(nomineeId)), eq(nominees.ballotId, ballot.id), eq(nominees.status, "approved")));
    if (!n) throw new Problem("This entry does not exist.", "not_found");
    if (n.shopId) throw new Problem(`${n.name} was already claimed. If that was not you, use the report link and we will look at it.`, "conflict");
    const [row] = await tx.insert(shops).values({ workspaceId: ballot.workspaceId, ballotId: ballot.id, name: n.name, contact, email: mail.address, tokenHash: sha256(token), tokenSealed: vault.sealJson(token, `shop:${ballot.id}`) }).returning({ id: shops.id, name: shops.name });
    return row!;
  });
  // Last of all, so that a claim we refuse uses up no mail of the paper.
  try {
    await limit(`claim:${mail.box}`, 5, 86_400);
    await spendMail(ballot.workspaceId, plan);
  } catch (e) {
    await withWorkspace(ballot.workspaceId, (tx) => tx.delete(shops).where(eq(shops.id, shop.id)));
    throw e;
  }
  await sendEmail(mail.address, "claimConfirm", { shop: shop.name, title: ballot.title, paper: publication.name, link: `${env().APP_URL}/shop/${token}` }, { workspaceId: ballot.workspaceId, sender: publication.name, replyTo: publication.replyTo ?? undefined });
}

export interface ShopPage {
  shop: typeof shops.$inferSelect;
  ballot: Ballot;
  publication: Publication;
  phase: Phase;
  entries: { id: string; name: string; category: string; categoryId: string; about: string; link: string | null; imageId: string | null; paid: boolean; status: string; views: number; clicks: number; place: number | null }[];
  orders: { id: string; offerId: string; nomineeId: string | null; what: string; kind: OfferKind; status: OrderStatus; priceCents: number; currency: string; reservedUntil: Date; category: string | null; sponsorName: string; sponsorLink: string | null; imageId: string | null; pay: string | null }[];
}
/** The private page of a shop. The address is the key, so it is looked up by its one-way code. */
export async function shopByToken(token: string): Promise<ShopPage | null> {
  if (!/^[\w-]{40,50}$/.test(token)) return null;
  const db = await database();
  const [found] = await db.select({ shop: shops, ballot: ballots, publication: publications }).from(shops).innerJoin(ballots, eq(ballots.id, shops.ballotId)).innerJoin(publications, eq(publications.id, ballots.publicationId)).where(eq(shops.tokenHash, sha256(token)));
  if (!found || found.shop.refusedAt) return null;
  return withWorkspace(found.shop.workspaceId, async (tx) => {
    const own = await tx.select({ n: nominees, category: categories.name }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).where(and(eq(nominees.shopId, found.shop.id), inArray(nominees.status, ["approved", "proposed"])));
    const bought = await tx.select({ o: orders, offer: offers, category: categories.name }).from(orders).innerJoin(offers, eq(offers.id, orders.offerId)).leftJoin(categories, eq(categories.id, orders.categoryId)).where(eq(orders.shopId, found.shop.id)).orderBy(desc(orders.createdAt));
    const seen = own.length ? await tx.select({ id: counts.nomineeId, kind: counts.kind, n: sql<number>`sum(${counts.n})::int` }).from(counts).where(inArray(counts.nomineeId, own.map((x) => x.n.id))).groupBy(counts.nomineeId, counts.kind) : [];
    const paid = new Set(bought.filter((x) => x.o.kind === "entry" && x.o.status === "paid").map((x) => x.o.nomineeId));
    const won = new Map(found.ballot.winnersAt ? (found.ballot.result?.categories ?? []).flatMap((c) => c.winners.map((w) => [w.nomineeId, w.place] as const)) : []);
    const now = new Date();
    return {
      ...found,
      phase: phaseOf(found.ballot),
      entries: own.map(({ n, category }) => ({ id: n.id, name: n.name, category, categoryId: n.categoryId, about: n.about, link: n.link, imageId: n.imageId, status: n.status, paid: paid.has(n.id), views: seen.find((s) => s.id === n.id && s.kind === "nominee_viewed")?.n ?? 0, clicks: seen.find((s) => s.id === n.id && s.kind === "link_clicked")?.n ?? 0, place: won.get(n.id) ?? null })),
      orders: bought.map(({ o, offer, category }) => ({ id: o.id, offerId: o.offerId, nomineeId: o.nomineeId, what: category ? `${offer.name}, ${category}` : offer.name, kind: o.kind, status: o.status === "reserved" && o.reservedUntil <= now ? "cancelled" : o.status, priceCents: o.priceCents, currency: o.currency, reservedUntil: o.reservedUntil, category, sponsorName: o.sponsorName, sponsorLink: o.sponsorLink, imageId: o.imageId, pay: o.status === "reserved" && o.reservedUntil > now ? payLink(offer.paymentLink, o.id, found.shop.email) : null })),
    };
  });
}
const mustOwn = async (token: string): Promise<ShopPage> => {
  const page = await shopByToken(token);
  if (!page) throw new Problem("This link is not valid.", "not_found");
  return page;
};
/** Pressing the button in the mail proves the address. The publisher then has the last word. */
export async function confirmShop(token: string): Promise<void> {
  const page = await mustOwn(token);
  if (page.shop.confirmedAt) return;
  await withWorkspace(page.shop.workspaceId, (tx) => tx.update(shops).set({ confirmedAt: new Date() }).where(and(eq(shops.id, page.shop.id), isNull(shops.confirmedAt))));
  await track("shop_claimed", { workspaceId: page.shop.workspaceId });
}

export interface ShopRow {
  id: string;
  name: string;
  contact: string;
  email: string;
  ballotId: string;
  ballot: string;
  state: "unconfirmed" | "waiting" | "accepted" | "refused";
  createdAt: Date;
  categories: string[];
  views: number;
  clicks: number;
  bought: number;
  currency: string;
}
export async function listShops(workspaceId: string, ballotId?: string): Promise<ShopRow[]> {
  return withWorkspace(workspaceId, async (tx) => {
    const rows = await tx.select({ s: shops, ballot: ballots.title }).from(shops).innerJoin(ballots, eq(ballots.id, shops.ballotId)).where(ballotId ? eq(shops.ballotId, ballotId) : undefined).orderBy(desc(shops.createdAt)).limit(2_000);
    if (!rows.length) return [];
    const ids = rows.map((r) => r.s.id);
    const own = await tx.select({ shopId: nominees.shopId, id: nominees.id, category: categories.name }).from(nominees).innerJoin(categories, eq(categories.id, nominees.categoryId)).where(inArray(nominees.shopId, ids));
    const seen = own.length ? await tx.select({ id: counts.nomineeId, kind: counts.kind, n: sql<number>`sum(${counts.n})::int` }).from(counts).where(inArray(counts.nomineeId, own.map((x) => x.id))).groupBy(counts.nomineeId, counts.kind) : [];
    const spent = await tx.select({ shopId: orders.shopId, cents: sql<number>`sum(${orders.priceCents})::int`, currency: sql<string>`max(${orders.currency})` }).from(orders).where(and(inArray(orders.shopId, ids), eq(orders.status, "paid"))).groupBy(orders.shopId);
    return rows.map(({ s, ballot }) => {
      const mine = own.filter((o) => o.shopId === s.id);
      const sum = (kind: string) => seen.filter((x) => x.kind === kind && mine.some((m) => m.id === x.id)).reduce((t, x) => t + x.n, 0);
      return { id: s.id, name: s.name, contact: s.contact, email: s.email, ballotId: s.ballotId, ballot, createdAt: s.createdAt, state: s.refusedAt ? "refused" : s.acceptedAt ? "accepted" : s.confirmedAt ? "waiting" : "unconfirmed", categories: mine.map((m) => m.category), views: sum("nominee_viewed"), clicks: sum("link_clicked"), bought: spent.find((x) => x.shopId === s.id)?.cents ?? 0, currency: spent.find((x) => x.shopId === s.id)?.currency ?? "USD" } satisfies ShopRow;
    });
  });
}

/** The publisher's yes ties every entry with the same name to the shop. */
export async function acceptShop(actor: Actor, shopId: string, yes: boolean): Promise<void> {
  const out = await withWorkspace(actor.workspaceId, async (tx) => {
    const [row] = await tx.select({ s: shops, b: ballots, p: publications }).from(shops).innerJoin(ballots, eq(ballots.id, shops.ballotId)).innerJoin(publications, eq(publications.id, ballots.publicationId)).where(eq(shops.id, id.parse(shopId))).for("update", { of: shops });
    if (!row) throw new Problem("This claim does not exist.", "not_found");
    if (!row.s.confirmedAt) throw new Problem("The business has not confirmed its address yet.", "conflict");
    if (!yes) {
      await tx.update(shops).set({ refusedAt: new Date(), acceptedAt: null }).where(eq(shops.id, row.s.id));
      await tx.update(nominees).set({ shopId: null }).where(eq(nominees.shopId, row.s.id));
      return null;
    }
    const tied = await tx.update(nominees).set({ shopId: row.s.id }).where(and(eq(nominees.ballotId, row.b.id), eq(nominees.nameKey, nameKey(row.s.name)), isNull(nominees.shopId), eq(nominees.status, "approved"))).returning({ id: nominees.id });
    if (!tied.length && !row.s.acceptedAt) throw new Problem("Another business was already accepted for this name.", "conflict");
    await tx.update(shops).set({ acceptedAt: new Date(), refusedAt: null }).where(eq(shops.id, row.s.id));
    return row;
  });
  forget();
  if (!out) return;
  const token = actor.vault.openJson<string>(out.s.tokenSealed, `shop:${out.b.id}`);
  await sendEmail(out.s.email, "claimAccepted", { shop: out.s.name, title: out.b.title, paper: out.p.name, link: `${env().APP_URL}/shop/${token}` }, { workspaceId: actor.workspaceId, sender: out.p.name, replyTo: out.p.replyTo ?? undefined, dedupeKey: `accepted:${out.s.id}` });
}

const link = z.string().trim().max(300).transform((v) => (v && !/^https?:\/\//i.test(v) ? `https://${v}` : v)).refine((v) => !v || (URL.canParse(v) && new URL(v).hostname.includes(".")), "Enter a full web address, like https://example.com.").transform((v) => v || null);
/** What a bigger entry shows. Can be filled in before it is paid; readers see it after. */
export async function saveEntry(token: string, nomineeId: string, input: { about: string; link: string }, picture: unknown): Promise<void> {
  const page = await mustOwn(token);
  if (!page.shop.acceptedAt || !page.entries.some((e) => e.id === nomineeId)) throw new Problem("Your page has to be accepted first.", "forbidden");
  const values = { about: z.string().trim().max(280, "Keep the text under 280 characters.").parse(input.about), link: link.parse(input.link) };
  const imageId = await saveImage(page.shop.workspaceId, picture);
  const old = page.entries.find((e) => e.id === nomineeId)!.imageId;
  await withWorkspace(page.shop.workspaceId, async (tx) => {
    await tx.update(nominees).set({ ...values, ...(imageId ? { imageId } : {}) }).where(eq(nominees.id, nomineeId));
    if (imageId) await dropImage(tx, old);
  });
  forget(page.ballot.id);
}
export async function saveSponsor(token: string, orderId: string, input: { name: string; link: string }, picture: unknown): Promise<void> {
  const page = await mustOwn(token);
  if (!page.orders.some((o) => o.id === orderId && (o.kind === "category" || o.kind === "ballot"))) throw new Problem("This order does not exist.", "not_found");
  const values = { sponsorName: z.string().trim().min(2, "Enter the name to show.").max(60).parse(input.name), sponsorLink: link.parse(input.link) };
  const imageId = await saveImage(page.shop.workspaceId, picture);
  const old = page.orders.find((o) => o.id === orderId)!.imageId;
  await withWorkspace(page.shop.workspaceId, async (tx) => {
    await tx.update(orders).set({ ...values, ...(imageId ? { imageId } : {}) }).where(eq(orders.id, orderId));
    if (imageId) await dropImage(tx, old);
  });
  forget(page.ballot.id);
}

// ---- Orders ----

/** Stripe hands `client_reference_id` back with the payment, which is how we know the order. */
function payLink(base: string | null, orderId: string, email: string): string | null {
  if (!base) return null;
  const url = new URL(base);
  url.searchParams.set("client_reference_id", orderId);
  url.searchParams.set("prefilled_email", email);
  return url.toString();
}

export async function placeOrder(token: string, input: { offerId: string; nomineeId?: string | null; categoryId?: string | null }): Promise<{ pay: string | null }> {
  const page = await mustOwn(token);
  const { shop, ballot, publication } = page;
  if (!shop.acceptedAt) throw new Problem(`${publication.name} has to accept your page first.`, "forbidden");
  await mustSell(shop.workspaceId);
  const now = new Date();
  const until = new Date(now.getTime() + HOLD_HOURS * 3_600_000);
  const out = await withWorkspace(shop.workspaceId, async (tx) => {
    // Two shops that want the last place take turns, also when it is the same category in two offers.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${ballot.id}, 2))`);
    const [offer] = await tx.select().from(offers).where(and(eq(offers.id, id.parse(input.offerId)), eq(offers.ballotId, ballot.id))).for("update");
    if (!offer || !offer.open) throw new Problem("This offer is not on sale any more.", "conflict");
    if (!onSaleIn(offer.kind, page.phase)) throw new Problem(offer.kind === "winner" ? "This goes on sale when the winners are public." : "Voting has closed, so this cannot be bought any more.", "conflict");
    const [mine] = await tx.select({ n: count() }).from(orders).where(and(eq(orders.shopId, shop.id), eq(orders.status, "reserved"), gt(orders.reservedUntil, now)));
    if (mine!.n >= 2) throw new Problem("You have two open orders. Pay or wait until they run out.", "limit");
    const live = await tx.select({ categoryId: orders.categoryId, nomineeId: orders.nomineeId }).from(orders).where(and(eq(orders.offerId, offer.id), holds(now)));
    if (offer.places !== null && live.length >= offer.places) throw new Problem("Taken. All places of this offer are gone.", "conflict");
    let nomineeId: string | null = null;
    let categoryId: string | null = null;
    if (offer.kind === "entry" || offer.kind === "winner") {
      const entry = page.entries.find((e) => e.id === input.nomineeId && (offer.kind === "entry" || e.place));
      if (!entry) throw new Problem(offer.kind === "winner" ? "Choose the place it is for. Only winners can buy this." : "Choose which entry it is for.");
      const [has] = await tx.select({ id: orders.id }).from(orders).where(and(eq(orders.nomineeId, entry.id), offer.kind === "entry" ? eq(orders.kind, "entry") : eq(orders.offerId, offer.id), holds(now)));
      if (has) throw new Problem("This entry already has it.", "conflict");
      [nomineeId, categoryId] = [entry.id, entry.categoryId];
    }
    if (offer.kind === "category") {
      const [c] = await tx.select().from(categories).where(and(eq(categories.id, id.parse(input.categoryId)), eq(categories.ballotId, ballot.id)));
      if (!c) throw new Problem("Choose a category.");
      const [has] = await tx.select({ id: orders.id }).from(orders).where(and(eq(orders.categoryId, c.id), eq(orders.kind, "category"), holds(now)));
      if (has) throw new Problem("Taken. This category has a sponsor already.", "conflict");
      categoryId = c.id;
    }
    const [row] = await tx.insert(orders).values({ workspaceId: shop.workspaceId, ballotId: ballot.id, offerId: offer.id, shopId: shop.id, kind: offer.kind, nomineeId, categoryId, reservedUntil: until, priceCents: offer.priceCents, currency: offer.currency, sponsorName: offer.kind === "entry" || offer.kind === "winner" ? "" : shop.name }).returning({ id: orders.id });
    return { offer, orderId: row!.id };
  });
  const pay = payLink(out.offer.paymentLink, out.orderId, shop.email);
  await sendEmail(shop.email, "orderPlaced", { shop: shop.name, what: out.offer.name, cents: out.offer.priceCents, currency: out.offer.currency, paper: publication.name, until: moment(until, publication.timezone), payment: pay, link: `${env().APP_URL}/shop/${token}` }, { workspaceId: shop.workspaceId, sender: publication.name, replyTo: publication.replyTo ?? undefined });
  await track("order_placed", { workspaceId: shop.workspaceId }, { kind: out.offer.kind });
  return { pay };
}

export async function listOrders(workspaceId: string, ballotId?: string) {
  const now = new Date();
  const rows = await withWorkspace(workspaceId, (tx) => tx.select({ o: orders, offer: offers.name, shop: shops.name, email: shops.email, category: categories.name, entry: nominees.name, ballot: ballots.title, zone: publications.timezone }).from(orders).innerJoin(offers, eq(offers.id, orders.offerId)).innerJoin(shops, eq(shops.id, orders.shopId)).innerJoin(ballots, eq(ballots.id, orders.ballotId)).innerJoin(publications, eq(publications.id, ballots.publicationId)).leftJoin(categories, eq(categories.id, orders.categoryId)).leftJoin(nominees, eq(nominees.id, orders.nomineeId)).where(ballotId ? eq(orders.ballotId, ballotId) : undefined).orderBy(desc(orders.createdAt)).limit(2_000));
  return rows.map(({ o, ...r }) => ({ ...r, id: o.id, kind: o.kind, status: o.status, ranOut: o.status === "reserved" && o.reservedUntil <= now, priceCents: o.priceCents, currency: o.currency, createdAt: o.createdAt, reservedUntil: o.reservedUntil, paidAt: o.paidAt, paidBy: o.paidBy }));
}

/** Turns an order on. A payment that came after the place went to somebody else is marked as late instead. */
async function pay(tx: Tx, order: typeof orders.$inferSelect, by: "staff" | "stripe", ref: string | null): Promise<"paid" | "late" | "again"> {
  if (order.status === "paid" || order.status === "late") return "again";
  const b = await hold(tx, { id: order.ballotId });
  // The same turn-taking as for new orders, because one category can be sold through two offers.
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${order.ballotId}, 2))`);
  const now = new Date();
  let late = false;
  if (order.status === "cancelled" || order.reservedUntil <= now) {
    const [offer] = await tx.select().from(offers).where(eq(offers.id, order.offerId)).for("update");
    const [others] = await tx.select({ n: count() }).from(orders).where(and(eq(orders.offerId, order.offerId), ne(orders.id, order.id), holds(now)));
    const [same] = order.kind === "category" ? await tx.select({ n: count() }).from(orders).where(and(eq(orders.categoryId, order.categoryId!), eq(orders.kind, "category"), ne(orders.id, order.id), holds(now))) : [{ n: 0 }];
    late = (offer!.places !== null && others!.n >= offer!.places) || same!.n > 0;
  }
  await tx.update(orders).set({ status: late ? "late" : "paid", paidAt: now, paidBy: by, paymentRef: ref }).where(eq(orders.id, order.id));
  if (!late && b.publishedAt) {
    const result = order.kind === "winner" ? null : await recountBought(tx, b);
    await addLine(tx, b, "The publisher", "sold", { kind: order.kind, ...(result ? { late: true, result: resultMark(result) } : {}) });
  }
  return late ? "late" : "paid";
}
async function afterPaid(orderId: string, workspaceId: string, outcome: "paid" | "late" | "again"): Promise<void> {
  forget();
  if (outcome !== "paid") return;
  const vault = await vaultOf(workspaceId);
  const [r] = await withWorkspace(workspaceId, (tx) => tx.select({ shop: shops, offer: offers.name, paper: publications.name, replyTo: publications.replyTo, kind: orders.kind, cents: orders.priceCents }).from(orders).innerJoin(shops, eq(shops.id, orders.shopId)).innerJoin(offers, eq(offers.id, orders.offerId)).innerJoin(ballots, eq(ballots.id, orders.ballotId)).innerJoin(publications, eq(publications.id, ballots.publicationId)).where(eq(orders.id, orderId)));
  await sendEmail(r!.shop.email, "orderPaid", { shop: r!.shop.name, what: r!.offer, paper: r!.paper, link: `${env().APP_URL}/shop/${vault.openJson<string>(r!.shop.tokenSealed, `shop:${r!.shop.ballotId}`)}` }, { workspaceId, sender: r!.paper, replyTo: r!.replyTo ?? undefined, dedupeKey: `paid:${orderId}` });
  await track("order_paid", { workspaceId }, { kind: r!.kind });
}
export async function markPaid(actor: Actor, orderId: string): Promise<"paid" | "late" | "again"> {
  const outcome = await withWorkspace(actor.workspaceId, async (tx) => {
    const [o] = await tx.select().from(orders).where(eq(orders.id, id.parse(orderId))).for("update");
    if (!o) throw new Problem("This order does not exist.", "not_found");
    return pay(tx, o, "staff", null);
  });
  await afterPaid(orderId, actor.workspaceId, outcome);
  return outcome;
}
export async function cancelOrder(actor: Actor, orderId: string): Promise<void> {
  await withWorkspace(actor.workspaceId, async (tx) => {
    const [o] = await tx.select({ o: orders, b: ballots }).from(orders).innerJoin(ballots, eq(ballots.id, orders.ballotId)).where(eq(orders.id, id.parse(orderId))).for("update", { of: orders });
    if (!o) throw new Problem("This order does not exist.", "not_found");
    if ((await hold(tx, o.b)).finishedAt && o.o.kind !== "winner") throw new Problem("The count is finished, so orders stay as they are.", "conflict");
    await tx.update(orders).set({ status: "cancelled" }).where(eq(orders.id, o.o.id));
    if (o.o.status === "paid" && o.b.publishedAt) await addLine(tx, o.b, "The publisher", "sale_undone", { kind: o.o.kind });
  });
  forget();
}

// ---- The publisher's own Stripe account tells us that somebody paid ----

export async function saveStripeSecret(actor: Actor, publicationId: string, secret: string): Promise<void> {
  const value = secret.trim();
  if (value && !/^whsec_[\w+/=]{16,120}$/.test(value)) throw new Problem("Paste the signing secret of the webhook. It starts with whsec_.");
  await withWorkspace(actor.workspaceId, (tx) => tx.update(publications).set({ stripeSecret: value ? actor.vault.sealJson(value, `stripe:${publicationId}`) : null }).where(eq(publications.id, id.parse(publicationId))));
}

/** Stripe signs "time.body" with the secret. https://docs.stripe.com/webhooks */
export function stripeSignatureOk(body: string, header: string | null, secret: string, now = Date.now()): boolean {
  const parts = (header ?? "").split(",").map((p) => p.trim().split("=") as [string, string]);
  const t = Number(parts.find(([k]) => k === "t")?.[1]);
  if (!Number.isFinite(t) || Math.abs(now / 1000 - t) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${t}.${body}`).digest();
  return parts.some(([k, v]) => { if (k !== "v1") return false; const given = Buffer.from(v ?? "", "hex"); return given.length === expected.length && timingSafeEqual(given, expected); });
}
const stripeEvent = z.object({ id: z.string(), type: z.string(), data: z.object({ object: z.object({ client_reference_id: z.string().nullish(), payment_status: z.string().nullish(), payment_intent: z.string().nullish(), id: z.string(), amount_total: z.number().nullish(), currency: z.string().nullish() }).loose() }) });
export async function stripeWebhook(publicationId: string, body: string, signature: string | null): Promise<{ status: number; outcome: string }> {
  if (!id.safeParse(publicationId).success) return { status: 404, outcome: "unknown address" };
  const [p] = await (await database()).select().from(publications).where(eq(publications.id, publicationId));
  if (!p?.stripeSecret) return { status: 404, outcome: "unknown address" };
  const secret = (await vaultOf(p.workspaceId)).openJson<string>(p.stripeSecret, `stripe:${p.id}`);
  if (!stripeSignatureOk(body, signature, secret)) return { status: 400, outcome: "bad signature" };
  const event = stripeEvent.safeParse(JSON.parse(body));
  if (!event.success || !["checkout.session.completed", "checkout.session.async_payment_succeeded"].includes(event.data.type)) return { status: 200, outcome: "not used" };
  const s = event.data.data.object;
  if (s.payment_status !== "paid" || !id.safeParse(s.client_reference_id).success) return { status: 200, outcome: "not used" };
  const orderId = s.client_reference_id!;
  const outcome = await withWorkspace(p.workspaceId, async (tx) => {
    const [o] = await tx.select({ o: orders }).from(orders).innerJoin(ballots, eq(ballots.id, orders.ballotId)).where(and(eq(orders.id, orderId), eq(ballots.publicationId, p.id))).for("update", { of: orders });
    if (!o) return "unknown order" as const;
    // The link can be opened with another order's number, so the amount has to fit.
    if (s.amount_total !== null && s.amount_total !== undefined && (s.amount_total < o.o.priceCents || s.currency?.toUpperCase() !== o.o.currency)) return "wrong amount" as const;
    return pay(tx, o.o, "stripe", s.payment_intent ?? s.id);
  });
  if (outcome === "wrong amount") await report(new Error(`Order ${orderId} was paid with another amount`), "selling");
  if (outcome === "paid" || outcome === "late" || outcome === "again") await afterPaid(orderId, p.workspaceId, outcome);
  return { status: 200, outcome };
}

/** Numbers for the daily mail to the publisher. */
export async function waitingFor(workspaceId: string, since: Date): Promise<{ claims: number; orders: number }> {
  return withWorkspace(workspaceId, async (tx) => {
    const [c] = await tx.select({ n: count() }).from(shops).where(and(isNotNull(shops.confirmedAt), isNull(shops.acceptedAt), isNull(shops.refusedAt)));
    const [o] = await tx.select({ n: count() }).from(orders).where(and(eq(orders.status, "reserved"), gt(orders.createdAt, since)));
    const [fresh] = await tx.select({ n: count() }).from(shops).where(gt(shops.confirmedAt, since));
    return fresh!.n || o!.n ? { claims: c!.n, orders: o!.n } : { claims: 0, orders: 0 };
  });
}
