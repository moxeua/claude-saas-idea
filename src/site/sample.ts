import type { CountPage } from "@/server/services/countpage";
import type { PracticeTruth } from "@/server/services/practice";
import type { PublicBallot } from "@/server/services/public";
import bad from "./bad-year.json";
import calm from "./sample.json";

/** Two votes of an invented town, counted by the real code. Written by `npm run sample`, never by hand. */
const DATE = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/;
const revive = (x: unknown): unknown => (typeof x === "string" && DATE.test(x) ? new Date(x) : Array.isArray(x) ? x.map(revive) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, revive(v)])) : x);

export interface SampleLook { asked: number; yes: number; othersAsked: number; othersYes: number; says: string }
export interface SampleRise { category: string; place: number; votes: number; usual: number; outcome: "left" | "aside"; look: SampleLook }
export interface SampleFirst { category: string; votes: number; outcome: "aside" | null; look: SampleLook }
export interface Sample { b: PublicBallot; count: CountPage; truth: PracticeTruth[]; rises: SampleRise[]; firsts: SampleFirst[] }
/** An ordinary year: a tablet on a counter, a small order of votes, nothing that decides a place. */
export const sample = revive(calm) as Sample;
/** A year with every cheat we could think of, all at once. */
export const badYear = revive(bad) as Sample;
export const sums = sample.count.sums!;
export const result = sample.count.result!;
