import "server-only";
import type { OrderLine, ShopLine } from "@/components/desk/selling";
import { moment, shortDate } from "@/lib/dates";
import { money } from "@/lib/plans";
import { listOrders, listShops } from "./services/selling";

/** Orders and shops the way the desk prints them. */
export const orderLines = async (workspaceId: string, ballotId?: string): Promise<OrderLine[]> => (await listOrders(workspaceId, ballotId)).map((o) => ({ id: o.id, offer: o.offer, shop: o.shop, email: o.email, category: o.category, entry: o.entry, ballot: o.ballot, status: o.status, ranOut: o.ranOut, price: money(o.priceCents, o.currency), when: shortDate(o.createdAt, o.zone), until: moment(o.reservedUntil, o.zone), paidBy: o.paidBy }));
export const shopLines = async (workspaceId: string, ballotId?: string): Promise<ShopLine[]> => (await listShops(workspaceId, ballotId)).map((s) => ({ id: s.id, name: s.name, contact: s.contact, email: s.email, state: s.state, ballot: s.ballot, categories: s.categories, views: s.views, clicks: s.clicks, bought: s.bought ? money(s.bought, s.currency) : null, when: shortDate(s.createdAt) }));
