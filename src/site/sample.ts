import type { CountPage } from "@/server/services/countpage";
import type { PracticeTruth } from "@/server/services/practice";
import type { PublicBallot } from "@/server/services/public";
import data from "./sample.json";

/** An invented town, counted by the real code. Written by `npm run sample`, never by hand. */
const DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const revive = (x: unknown): unknown => (typeof x === "string" && DATE.test(x) ? new Date(x) : Array.isArray(x) ? x.map(revive) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, revive(v)])) : x);

export interface SampleRise { category: string; place: number; votes: number; usual: number; outcome: "left" | "aside"; look: { asked: number; yes: number; othersAsked: number; othersYes: number; says: string } }
export const sample = revive(data) as { b: PublicBallot; count: CountPage; truth: PracticeTruth[]; rises: SampleRise[] };
export const sums = sample.count.sums!;
export const result = sample.count.result!;
