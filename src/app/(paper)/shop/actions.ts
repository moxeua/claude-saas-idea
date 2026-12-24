"use server";
import { attempt, type Result } from "@/server/errors";
import { countUp } from "@/server/services/public";
import { confirmShop, placeOrder, saveEntry, saveSponsor, shopByToken } from "@/server/services/selling";

const text = (d: FormData, key: string) => String(d.get(key) ?? "");
export async function confirmShopAction(token: string): Promise<Result> {
  return attempt(async () => confirmShop(token)) as Promise<Result>;
}
export async function saveEntryAction(token: string, nominee: string, _: unknown, d: FormData): Promise<Result> {
  return attempt(async () => saveEntry(token, nominee, { about: text(d, "about"), link: text(d, "link") }, d.get("picture"))) as Promise<Result>;
}
export async function saveSponsorAction(token: string, order: string, _: unknown, d: FormData): Promise<Result> {
  return attempt(async () => saveSponsor(token, order, { name: text(d, "name"), link: text(d, "link") }, d.get("picture"))) as Promise<Result>;
}
export async function orderAction(token: string, _: unknown, d: FormData): Promise<Result<{ pay: string | null }>> {
  return attempt(async () => placeOrder(token, { offerId: text(d, "offer"), nomineeId: text(d, "nominee") || null, categoryId: text(d, "category") || null })) as Promise<Result<{ pay: string | null }>>;
}
export async function posterMadeAction(token: string): Promise<void> {
  const page = await shopByToken(token);
  if (page?.entries[0]) await countUp(page.ballot, page.publication.timezone, "poster_made", page.entries[0].id);
}
