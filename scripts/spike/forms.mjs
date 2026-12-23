// Spike only: can a page script read the email field on real contact, quote and demo pages? Nothing is filled in or sent.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
const SITES = `callrail.com pipedrive.com hibob.com leadfeeder.com workable.com webfx.com thriveagency.com klientboost.com disruptiveadvertising.com directiveconsulting.com
1800gotjunk.com mollymaid.com rotorooter.com leaffilter.com renewalbyandersen.com mrrooter.com trugreen.com forthepeople.com sunrun.com palmetto.com
fullstackacademy.com generalassemb.ly remote.com deel.com gusto.com paychex.com singlegrain.com ignitevisibility.com servicetitan.com housecallpro.com goodway.com belfor.com`.split(/\s+/);
const [shard, shards] = [Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 1)];
const KNOWN = /hsforms|hubspot|typeform|calendly|tally\.so|jotform|chilipiper|formstack|paperform|fillout|leadconnectorhq|msgsndr|unbounce|wufoo|cognitoforms|marketo|pardot/i;
const browser = await chromium.launch({ channel: "chromium" });
const ua = `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split(".")[0]}.0.0.0 Safari/537.36`;
const look = () => { const found = []; const walk = (root, where) => { for (const el of root.querySelectorAll("input")) {
  const hint = [el.type, el.name, el.id, el.placeholder, el.autocomplete, el.getAttribute("aria-label")].join(" ").toLowerCase();
  if (/e-?mail/.test(hint) && el.type !== "hidden") { const f = el.closest("form"); const words = (f?.innerText ?? "").slice(0, 200).toLowerCase();
    found.push({ where, form: Boolean(f), fields: f ? f.querySelectorAll("input:not([type=hidden]),select,textarea").length : 0, news: /newsletter|subscribe/.test(words), tool: f ? [f.id, f.className, f.action].join(" ").slice(0, 120) : "" }); } }
  for (const el of root.querySelectorAll("*")) if (el.shadowRoot) walk(el.shadowRoot, "shadow"); }; walk(document, "page"); return found; };
const out = [];
for (const site of SITES.filter((_, i) => i % shards === shard)) {
  const r = { site, pages: [] }; const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, userAgent: ua, locale: "en-US" }); const page = await context.newPage();
  try {
    const visit = async (url) => { const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 }); await page.waitForTimeout(3500); await page.mouse.wheel(0, 1200); await page.waitForTimeout(1500);
      const p = { url: page.url().slice(0, 120), status: res?.status(), title: (await page.title()).slice(0, 60), own: await page.evaluate(look).catch(() => []), frames: [] };
      for (const f of page.frames()) { if (f === page.mainFrame()) continue; const u = f.url(); if (!/^https?:/.test(u)) continue; const e = await f.evaluate(look).catch(() => []); if (e.length || KNOWN.test(u)) p.frames.push({ host: new URL(u).hostname, same: new URL(u).origin === new URL(page.url()).origin, emails: e.length }); }
      r.pages.push(p); return p; };
    await visit(`https://www.${site}`);
    const links = await page.evaluate(() => [...document.querySelectorAll("a[href]")].map((a) => ({ t: (a.innerText || a.getAttribute("aria-label") || "").trim().toLowerCase().slice(0, 40), h: a.href })).filter((l) => /^https?:/.test(l.h)));
    const pick = (re) => links.find((l) => re.test(l.t))?.h; const next = [pick(/demo|quote|estimate|proposal|consult|case review|evaluation|talk to|sales/), pick(/^contact|get in touch/)].filter(Boolean);
    for (const url of [...new Set(next)].slice(0, 2)) await visit(url).catch(() => {});
  } catch (e) { r.error = String(e).split("\n")[0].slice(0, 120); }
  const own = r.pages.flatMap((p) => p.own).filter((f) => f.form && !(f.news && f.fields <= 2)); const frames = r.pages.flatMap((p) => p.frames);
  const wall = r.pages.length && r.pages.every((p) => p.status >= 400 || /just a moment|access denied|attention required/i.test(p.title));
  r.result = own.some((f) => f.fields >= 2) || frames.some((f) => f.same && f.emails) ? "direct" : frames.some((f) => KNOWN.test(f.host)) ? "known embed" : frames.some((f) => f.emails) ? "closed" : own.length ? "direct" : wall || !r.pages.length ? "wall" : "none";
  out.push(r); await context.close(); console.log(site, r.result);
}
await browser.close(); mkdirSync("spike-out", { recursive: true }); writeFileSync(`spike-out/forms-${shard}.json`, JSON.stringify(out));
