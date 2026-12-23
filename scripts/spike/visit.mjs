// Spike only: visits real sites, records tag hits and stops them before they leave.
import { chromium } from "playwright";
import { writeFileSync, mkdirSync } from "node:fs";
import { readHits } from "../../src/scan/vendors.ts";
import { readContainer } from "../../src/scan/gtm.ts";

const SITES = [
  ["store", "https://www.allbirds.com"], ["store", "https://www.gymshark.com"], ["store", "https://bombas.com"],
  ["store", "https://www.brooklinen.com"], ["store", "https://www.beardbrand.com"], ["store", "https://www.deathwishcoffee.com"],
  ["store", "https://www.chubbiesshorts.com"], ["store", "https://www.taylorstitch.com"], ["store", "https://ruggable.com"],
  ["store", "https://www.nativecos.com"], ["store", "https://snocks.com"], ["store", "https://mejuri.com"],
  ["leads", "https://www.callrail.com"], ["leads", "https://www.pipedrive.com"], ["leads", "https://www.hibob.com"],
  ["leads", "https://www.leadfeeder.com"], ["leads", "https://www.webfx.com"], ["leads", "https://thriveagency.com"],
  ["leads", "https://www.1800gotjunk.com"], ["leads", "https://www.mollymaid.com"], ["leads", "https://www.rotorooter.com"],
  ["leads", "https://www.forthepeople.com"], ["leads", "https://www.aspendental.com"], ["leads", "https://www.jacksonhewitt.com"],
];
const [shard, shards, round] = [Number(process.argv[2] ?? 0), Number(process.argv[3] ?? 1), process.argv[4] ?? "1"];
const mine = SITES.filter((_, i) => i % shards === shard);

const ACCEPT = ["#onetrust-accept-btn-handler", "#CybotCookiebotDialogBodyLevelButtonLevelOptinAllowAll", ".cky-btn-accept", "#didomi-notice-agree-button",
  "#shopify-pc__banner__btn-accept", ".iubenda-cs-accept-btn", "#axeptio_btn_acceptAll", ".osano-cm-accept-all", "#truste-consent-button", "#hs-eu-confirmation-button",
  "[data-testid=uc-accept-all-button]", "[data-cookiebanner=accept_button]", "#usercentrics-root >> [data-testid=uc-accept-all-button]"];
async function accept(page) {
  for (const s of ACCEPT) {
    const b = page.locator(s).first();
    if (await b.isVisible().catch(() => false)) { await b.click({ timeout: 3000 }).catch(() => {}); return s; }
  }
  const t = page.getByRole("button", { name: /^(accept( all)?( cookies)?|allow all( cookies)?|agree|i agree|got it|alle akzeptieren|akzeptieren)$/i }).first();
  if (await t.isVisible().catch(() => false)) { await t.click({ timeout: 3000 }).catch(() => {}); return "text"; }
  return null;
}

const browser = await chromium.launch({ channel: "chromium" });
const out = [];
for (const [kind, site] of mine) {
  const started = Date.now();
  const r = { site, kind, round, hits: [], containers: [], unknownGoogle: 0 };
  const context = await browser.newContext({ viewport: { width: 1366, height: 900 }, locale: "en-US",
    userAgent: (await browser.version(), `Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version().split(".")[0]}.0.0.0 Safari/537.36`) });
  const page = await context.newPage();
  let step = "home";
  const waiting = [];
  await context.route("**/*", async (route) => {
    const q = route.request();
    const hits = readHits({ url: q.url(), method: q.method(), body: q.postData() });
    if (hits) {
      for (const h of hits) r.hits.push({ ...h, step });
      if (hits.length === 0) r.empty = (r.empty ?? []).concat(q.url().slice(0, 140));
      if (!hits.some((h) => h.kind === "load")) return route.fulfill({ status: 204, body: "" }).catch(() => {});
    }
    return route.continue().catch(() => {});
  });
  page.on("response", (res) => {
    const m = /\/gtm\.js\?(?:.*&)?id=(GTM-[A-Z0-9]+)/.exec(res.url());
    if (m) waiting.push(res.text().then((t) => { const c = readContainer(m[1], t);
      r.containers.push(c ? { id: c.id, version: c.version, tags: c.tags.length, paused: c.tags.filter((x) => x.paused).length, sample: c.tags.slice(0, 40).map((x) => [x.name, x.account, x.event, x.paused ? "paused" : ""].filter(Boolean).join(" | ")) } : { id: m[1], unread: true, bytes: t.length }); }).catch((e) => r.containers.push({ id: m[1], error: String(e).slice(0, 100) })));
  });
  try {
    const res = await page.goto(site, { waitUntil: "domcontentloaded", timeout: 45000 });
    r.status = res?.status(); await page.waitForTimeout(3500);
    r.consent = await accept(page); await page.waitForTimeout(5000);
    r.title = (await page.title()).slice(0, 80);
    r.wall = /just a moment|access denied|attention required|are you a robot|verify you are human/i.test(r.title);
    await page.screenshot({ path: `spike-out/${new URL(site).hostname}-${round}.jpg`, type: "jpeg", quality: 45 }).catch(() => {});
    if (kind === "store" && !r.wall) {
      const product = await page.evaluate(async () => { try { const d = await (await fetch("/products.json?limit=30")).json();
        const p = d.products?.find((p) => p.variants?.some((v) => v.available) && !/gift/i.test(p.title)); return p ? `/products/${p.handle}?variant=${p.variants.find((v) => v.available).id}` : null; } catch { return null; } });
      r.product = product ?? (await page.locator('a[href*="/products/"]:visible').first().getAttribute("href", { timeout: 2000 }).catch(() => null));
      if (r.product) {
        step = "product"; await page.goto(new URL(r.product, page.url()).href, { waitUntil: "domcontentloaded", timeout: 45000 }); await page.waitForTimeout(4500); await accept(page);
        step = "add_to_cart";
        const b = page.locator('form[action*="/cart/add"] button[type=submit]:visible, button[name=add]:visible, button:visible:text-matches("add to (cart|bag)", "i"), button:visible:text-matches("in den warenkorb", "i")').first();
        r.pressed = await b.click({ timeout: 6000 }).then(() => true, (e) => String(e).split("\n")[0].slice(0, 120));
        await page.waitForTimeout(6000);
        await page.screenshot({ path: `spike-out/${new URL(site).hostname}-${round}-cart.jpg`, type: "jpeg", quality: 45 }).catch(() => {});
      }
    }
  } catch (e) { r.error = String(e).split("\n")[0].slice(0, 200); }
  await Promise.all(waiting); r.ms = Date.now() - started; out.push(r); await context.close();
  console.log(site, r.status, r.wall ? "WALL" : "", new Set(r.hits.map((h) => h.vendor + ":" + h.account)).size, "accounts", r.pressed ?? "", r.error ?? "", r.ms);
}
await browser.close(); mkdirSync("spike-out", { recursive: true });
writeFileSync(`spike-out/result-${shard}-${round}.json`, JSON.stringify(out));
