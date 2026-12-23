// Downloads real recurring files that public bodies publish month after month.
// Each data set is one "sender"; its files in date order are one "feed".
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const OUT = "tests/real-feeds";
const API = "https://ckan.publishing.service.gov.uk/api/3/action/package_search";
const QUERIES = ["spend over 25000", "expenditure over 500", "payments to suppliers", "prescribing monthly", "contracts register", "business rates", "government procurement card"];
const MAX_FEEDS = 24, FILES = 6, MAX_BYTES = 1_500_000;
const seenOrg = new Set();
const manifest = [];

const get = async (url, ms = 25000) => {
  const res = await fetch(url, { redirect: "follow", signal: AbortSignal.timeout(ms), headers: { "user-agent": "open-data-check/1.0" } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return Buffer.from(await res.arrayBuffer());
};

for (const q of QUERIES) {
  for (const start of [0, 40]) {
    let found = [];
    try {
      found = JSON.parse((await get(`${API}?q=${encodeURIComponent(q)}&rows=40&start=${start}`)).toString()).result.results;
    } catch (e) { console.log("search failed", q, e.message); continue; }
    for (const p of found) {
      if (manifest.length >= MAX_FEEDS) break;
      const org = p.organization?.title ?? p.name;
      if (seenOrg.has(org)) continue;
      const files = (p.resources ?? []).filter((r) => /csv/i.test(r.format ?? "") || /\.csv$/i.test(r.url ?? ""));
      if (files.length < 4) continue;
      const slug = p.name.replace(/[^a-z0-9]+/gi, "-").slice(0, 48);
      const picked = files.slice(-14);
      const kept = [];
      for (const r of picked) {
        if (kept.length >= FILES) break;
        try {
          const body = await get(r.url);
          if (body.length < 200 || body.length > MAX_BYTES) continue;
          const name = `${String(kept.length + 1).padStart(2, "0")}-${decodeURIComponent(r.url.split("/").pop().split("?")[0]).replace(/[^\w.-]+/g, "_").slice(-60) || "file.csv"}`;
          await mkdir(`${OUT}/${slug}`, { recursive: true });
          await writeFile(`${OUT}/${slug}/${name}`, body);
          kept.push({ file: name, title: r.name || r.description, url: r.url, bytes: body.length, sha256: createHash("sha256").update(body).digest("hex").slice(0, 16) });
        } catch (e) { console.log("skip", r.url, e.message); }
      }
      if (kept.length >= 4) { seenOrg.add(org); manifest.push({ slug, org, title: p.title, licence: p.license_title, files: kept }); console.log("feed", slug, kept.length); }
    }
  }
}
await mkdir(OUT, { recursive: true });
await writeFile(`${OUT}/manifest.json`, JSON.stringify(manifest, null, 1));
console.log(`${manifest.length} feeds, ${manifest.reduce((n, m) => n + m.files.length, 0)} files`);
