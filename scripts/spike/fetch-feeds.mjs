// Downloads real recurring files that public bodies publish month after month.
// One GOV.UK page holds the monthly files of one department for a year: that is one "feed" from one "sender".
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const OUT = "tests/real-feeds";
const QUERIES = ["spending over £25,000", "spend over £25,000 monthly", "government procurement card spending over £500", "payments to suppliers over £500 monthly", "workforce management information", "prompt payment data monthly"];
const MAX_FEEDS = 26, MAX_FILES = 8, MIN_FILES = 5, MAX_BYTES = 900_000;
const orgs = new Map();
const pages = new Set();
const manifest = [];
const get = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(20000), headers: { "user-agent": "open-data-check/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};
const json = async (url) => JSON.parse((await get(url)).toString());

for (const q of QUERIES) for (const start of [0, 100, 200]) {
  if (manifest.length >= MAX_FEEDS) break;
  let results = [];
  try { results = (await json(`https://www.gov.uk/api/search.json?q=${encodeURIComponent(q)}&count=100&start=${start}&fields=title,link,organisations`)).results; }
  catch (e) { console.log("search failed", q, e.message); continue; }
  for (const r of results) {
    if (manifest.length >= MAX_FEEDS) break;
    const org = r.organisations?.[0]?.title;
    if (!org || pages.has(r.link) || (orgs.get(org) ?? 0) >= 1 || !r.link.startsWith("/government/")) continue;
    pages.add(r.link);
    try {
      const page = await json(`https://www.gov.uk/api/content${r.link}`);
      const files = (page.details?.attachments ?? []).filter((a) => /\.(csv|xlsx)$/i.test(a.url ?? "") && (a.file_size ?? 0) < MAX_BYTES);
      if (files.length < MIN_FILES) continue;
      const slug = r.link.split("/").pop().replace(/[^a-z0-9]+/gi, "-").slice(0, 60);
      const kept = [];
      await mkdir(`${OUT}/${slug}`, { recursive: true });
      for (const a of files.slice(0, MAX_FILES)) {
        const body = await get(a.url).catch(() => null);
        if (!body || body.length > MAX_BYTES) continue;
        const name = `${String(kept.length + 1).padStart(2, "0")}-${a.url.split("/").pop().replace(/[^\w.-]+/g, "_").slice(-70)}`;
        await writeFile(`${OUT}/${slug}/${name}`, body);
        kept.push({ file: name, title: a.title, url: a.url, bytes: body.length, sha256: createHash("sha256").update(body).digest("hex").slice(0, 16) });
      }
      if (kept.length >= MIN_FILES) { orgs.set(org, (orgs.get(org) ?? 0) + 1); manifest.push({ slug, org, title: page.title, page: `https://www.gov.uk${r.link}`, licence: "Open Government Licence v3.0", files: kept }); console.log("feed", slug, kept.length); }
    } catch (e) { console.log("skip", r.link, e.message); }
  }
}
await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1));
console.log(`${manifest.length} feeds, ${manifest.reduce((n, m) => n + m.files.length, 0)} files`);
