// Market check: which tool do local publishers use to collect "best of" votes? Reads each public page once, plus at most four links that lead to the vote.
import { chromium } from "playwright";
import { FIRST, FOURTH, SECOND, THIRD } from "./winners-pages";

const MORE = `https://www.chronogram.com/hudsonvalley-awards-page/
https://www.hawaiimagazine.com/?p=139830
https://www.stlmag.com/a-list/2026/
https://www.225batonrouge.com/?p=233911
https://newsletter.thecoast.ca/p/the-best-of-halifax-2026
https://www.westword.com/best-of-denver/
https://wilmingtonncmagazine.com/wilmington-magazine-readers-choice-awards
https://coastalvirginiamag.com/article/2026-best-of-readers-choice-award-winners/
https://www.mariettatimes.com/news/2026/07/marietta-times-readers-choice-winners-revealed-today/
https://www.wcmessenger.com/articles/winners-announced-for-wise-county-readers-choice-contest
https://www.oceancity.com/best-of-ocean-city-how-we-keep-voting-fair-trusted/
https://www.havenmagazines.com/bestoftermsandconditions
https://www.newsmirror.net/news/vote-for-the-best-of-in-readers-choice-awards/article_1fe7c166-8e75-4459-981e-d1c6b26fea33.html
https://www.presspubs.com/citizen/newsletter/voting-begins-best-of-contest-is-here/article_0225d67f-04c3-43a1-bb6a-1d8dbb401b69.html
https://arktimes.com/readers-choice-2026
https://www.allendalechamber.org/best-of-allendale/
https://bestofthepines.com/elementor-1322/
https://www.yakimavalleybest.com/index.html
https://www.phoenixmag.com/2026/05/29/vote-here-2026-best-of-the-valley-ballot/`.split("\n");
const TOOLS: [string, RegExp][] = [["Second Street", /secondstreet|upickem/i], ["VoterFly", /voterfly/i], ["Clarfire", /clarfire/i], ["Proxi", /proxi\.co/i], ["Woobox", /woobox|woobx/i], ["ShortStack", /shortstack|short\.?stack/i], ["Google Form", /docs\.google\.com\/forms|forms\.gle/i], ["SurveyMonkey", /surveymonkey/i], ["Jotform", /jotform/i], ["Crowdsignal", /crowdsignal|polldaddy|poll\.fm/i], ["SceneThink / CitySpark", /scenethink|cityspark/i], ["Typeform", /typeform/i], ["Wufoo or Formstack", /wufoo|formstack/i], ["Alchemer", /alchemer|surveygizmo/i], ["Gravity Forms", /gform_wrapper|gravityforms/i], ["Village Media directory", /directory\/contest/i], ["WeVoteLocal", /wevotelocal/i], ["Locable", /locable/i], ["Survey Planet or QuestionPro", /surveyplanet|questionpro/i]];
const [shard, shards] = [Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 1)];
const pages = [...FIRST, ...SECOND, ...THIRD, ...FOURTH, ...MORE].filter((_, i) => i % shards === shard);
const browser = await chromium.launch({ channel: "chromium" });
const agent = `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split(".")[0]}.0.0.0 Safari/537.36`;
for (const url of pages) {
  const found = new Map<string, string>();
  const look = async (address: string, depth: number): Promise<void> => {
    const page = await browser.newPage({ userAgent: agent });
    const seen: string[] = [address];
    page.on("request", (r) => seen.push(r.url()));
    try {
      const response = await page.goto(address, { waitUntil: "domcontentloaded", timeout: 20_000 });
      await page.waitForTimeout(2500);
      seen.push(page.url(), await page.content());
      if ((response?.status() ?? 0) >= 400) found.set(`(blocked ${response!.status()})`, address);
      for (const [name, sign] of TOOLS) for (const s of seen) if (sign.test(s) && !found.has(name)) found.set(name, address);
      if (depth === 0) {
        const links = await page.evaluate(() => [...document.querySelectorAll("a")].filter((a) => /\b(vote|voting|ballot|nominate|nominations?)\b/i.test(`${a.textContent} ${a.getAttribute("href")}`) && /^https?:/.test(a.href)).map((a) => a.href));
        for (const next of [...new Set(links)].filter((l) => l !== address).slice(0, 4)) await look(next, 1);
      }
    } catch (error) { if (depth === 0) found.set(`(${String(error).split("\n")[0]!.slice(0, 60)})`, address); }
    await page.close();
  };
  await look(url, 0);
  console.log(`WHO | ${new URL(url).hostname.replace("www.", "")} | ${[...found.keys()].join(", ") || "not seen"}`);
}
await browser.close();
