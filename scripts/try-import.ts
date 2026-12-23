// Feasibility test 1: opens real winners pages, takes the text blocks a person would copy, and prints the ballot we make of them.
import { appendFileSync } from "node:fs";
import { build } from "esbuild";
import { chromium } from "playwright";
import { readBallot } from "../src/import/ballot";
import type { Line } from "../src/import/lines";

const PAGES = `https://coastalvirginiamag.com/article/2026-best-of-readers-choice-award-winners/
https://wilmingtonncmagazine.com/wilmington-magazine-readers-choice-awards
https://www.chronogram.com/hudsonvalley-awards-page/
https://www.hawaiimagazine.com/?p=139830
https://www.wcmessenger.com/articles/winners-announced-for-wise-county-readers-choice-contest
https://www.mariettatimes.com/news/2026/07/marietta-times-readers-choice-winners-revealed-today/
https://www.stlmag.com/a-list/2026/
https://www.225batonrouge.com/?p=233911
https://newsletter.thecoast.ca/p/the-best-of-halifax-2026
https://www.westword.com/best-of-denver/
https://kdhnews.com/news/region/central-texas-has-spoken-meet-your-2026-readers-choice-winners---and-the-winners/article_ae583a76-ec6c-53b2-997f-8f53a4c3664c.html
https://www.newstribune.com/news/2026/apr/23/news-tribune-hands-out-readers-choice-awards-at/`.split(/\s+/).concat((process.env.MORE_PAGES ?? "").split(/\s+/).filter(Boolean));

const [shard, shards] = [Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 1)];
const bundle = await build({ entryPoints: ["src/import/lines.ts"], bundle: true, write: false, format: "iife", globalName: "reader", target: "es2022" });
const browser = await chromium.launch({ channel: "chromium" });
const agent = `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split(".")[0]}.0.0.0 Safari/537.36`;
const report: string[] = [];
for (const url of PAGES.filter((_, i) => i % shards === shard)) {
  const page = await browser.newPage({ userAgent: agent });
  try {
    const response = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30_000 });
    await page.waitForTimeout(3000);
    await page.evaluate(bundle.outputFiles[0]!.text + ";window.reader=reader");
    const lines = (await page.evaluate(`reader.linesFromDom(document.querySelector("article, main, [role=main]") ?? document.body)`)) as Line[];
    const { categories, ignored } = readBallot(lines);
    const looks = new Map<string, Line[]>();
    for (const l of lines) looks.set(l.style, [...(looks.get(l.style) ?? []), l]);
    report.push(`\n## ${url}`, `HTTP ${response?.status()}, ${lines.length} lines, ${categories.length} categories, ${categories.reduce((s, c) => s + c.nominees.length, 0)} names, ${ignored} lines ignored`);
    report.push(`looks: ${[...looks].sort((a, b) => b[1].length - a[1].length).slice(0, 7).map(([s, l]) => `${s} ${l.length} (${[2, 5, 9].map((i) => l[Math.floor((i / 12) * l.length)]?.text.slice(0, 32)).join(" | ")})`).join("; ")}`);
    const step = Math.max(1, Math.floor(categories.length / 14));
    for (const c of categories.filter((_, i) => i % step === 0).slice(0, 15)) report.push(`- [${c.group.slice(0, 30)}] ${c.name}: ${c.nominees.slice(0, 4).join(" / ").slice(0, 130)}`);
  } catch (error) { report.push(`\n## ${url}`, `ERROR ${String(error).split("\n")[0]}`); }
  await page.close();
}
await browser.close();
console.log(report.join("\n"));
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report.join("\n"));
