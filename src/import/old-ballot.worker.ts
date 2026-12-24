/** Reads and checks an old ballot next to the page, so that a big file does not freeze it. Nothing leaves the browser. */
import { FileProblem, readFile, type Sheet } from "./files";
import { checkOldBallot, guessLayout, type Layout, type OldReport } from "./old-ballot";

export type Ask = { kind: "read"; name: string; bytes: ArrayBuffer } | { kind: "check"; sheet: number; layout: Layout; daily: boolean };
export type Answer = { kind: "read"; sheets: { name: string; rows: number; layout: Layout }[] } | { kind: "report"; report: OldReport } | { kind: "problem"; message: string };

let sheets: Sheet[] = [];
let throwaway: Promise<Set<string>> | null = null;
const say = (a: Answer) => postMessage(a);

self.onmessage = async ({ data }: MessageEvent<Ask>) => {
  try {
    if (data.kind === "read") {
      sheets = readFile(data.name, new Uint8Array(data.bytes)).filter((s) => s.rows.length > 1);
      if (!sheets.length) throw new FileProblem("The file has one line only. It needs one line for each ballot.");
      say({ kind: "read", sheets: sheets.map((s) => ({ name: s.name, rows: s.rows.length, layout: guessLayout(s.rows) })) });
      return;
    }
    throwaway ??= fetch("/data/disposable-domains.txt").then(async (r) => (r.ok ? new Set((await r.text()).split("\n")) : Promise.reject(new Error("list"))));
    const list = await throwaway.catch(() => { throwaway = null; throw new FileProblem("The list of throwaway mail domains did not load. Check your connection and try again."); });
    say({ kind: "report", report: checkOldBallot(sheets[data.sheet]!.rows, data.layout, { daily: data.daily, throwaway: (d) => list.has(d) }) });
  } catch (e) {
    say({ kind: "problem", message: e instanceof FileProblem ? e.message : "This file could not be read. Save it as CSV and try again." });
  }
};
