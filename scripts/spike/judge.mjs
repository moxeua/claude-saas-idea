// Spike only: compares the three visits per site with factory/spike-rubric.md.
import { readdirSync, readFileSync, appendFileSync } from "node:fs";
const dir = process.argv[2]; const by = {};
for (const f of readdirSync(dir).filter((f) => f.endsWith(".json"))) for (const r of JSON.parse(readFileSync(`${dir}/${f}`, "utf8"))) (by[r.site] ??= []).push(r);
const uniq = (list) => [...new Set(list)].sort();
const rows = [], detail = []; const score = { A: [0, 0], B: [0, 0], C: [0, 0], D: [0, 0] };
const add = (k, ok) => { score[k][1]++; if (ok) score[k][0]++; return ok ? "yes" : "NO"; };
for (const [site, rs] of Object.entries(by)) {
  rs.sort((a, b) => a.round - b.round);
  const seen = rs.map((r) => uniq(r.hits.filter((h) => h.step === "home" && h.kind !== "load").map((h) => `${h.vendor}:${h.account}`)));
  const read = rs.every((r) => !r.wall && !r.error && r.status < 400) && seen.some((s) => s.length);
  const A = add("A", read);
  const has = rs.some((r) => r.containers.length);
  const B = has ? add("B", rs.every((r) => r.containers.every((c) => c.version && c.tags >= 0))) : "-";
  const pressed = rs.filter((r) => r.pressed === true);
  const carts = pressed.map((r) => uniq(r.hits.filter((h) => h.step === "add_to_cart" && /cart|addtocart/i.test(h.event)).map((h) => h.vendor)).join(", "));
  const C = pressed.length ? add("C", carts.every(Boolean)) : "-";
  const D = read ? add("D", new Set(seen.map((s) => s.join())).size === 1) : "-";
  rows.push(`| ${site.replace("https://", "")} | ${rs.map((r) => r.wall ? "wall" : r.status ?? "x").join(" ")} | ${rs.map((r) => Math.round(r.ms / 1000)).join(" ")} | ${rs.map((r) => r.consent ? "yes" : "no").join(" ")} | ${A} | ${B} | ${C} | ${D} | ${seen[0].join("<br>")} |`);
  const all = uniq(seen.flat()); const flaky = all.filter((v) => !seen.every((s) => s.includes(v)));
  detail.push(`- **${site}** ${flaky.length ? "differs: " + flaky.map((v) => `${v} (${seen.map((s) => s.includes(v) ? 1 : 0).join("")})`).join(", ") : ""} | containers: ${uniq(rs.flatMap((r) => r.containers.map((c) => `${c.id} v${c.version ?? "unread"} ${c.tags ?? "?"} tags ${c.paused ?? 0} paused`))).join("; ")} | cart: ${rs.map((r) => r.pressed ?? "-").join(" / ")} => ${carts.join(" / ")} | ${rs.map((r) => r.error ?? "").join(" ")} | unread hits: ${uniq(rs.flatMap((r) => (r.empty ?? []).map((u) => u.slice(0, 60)))).slice(0, 4).join(" ")}`);
}
const bars = { A: 80, B: 90, C: 70, D: 90 };
const total = Object.entries(score).map(([k, [ok, n]]) => `| ${k} | ${ok} of ${n} | ${n ? Math.round((100 * ok) / n) : 0}% | ${bars[k]}% | ${n && (100 * ok) / n >= bars[k] ? "PASS" : "FAIL"} |`);
const text = ["| Check | Sites | Share | Bar | Result |", "|---|---|---|---|---|", ...total, "", "| Site | Status | Seconds | Consent pressed | A | B | C | D | Accounts seen |", "|---|---|---|---|---|---|---|---|---|", ...rows, "", ...detail].join("\n");
console.log(text); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, text);
