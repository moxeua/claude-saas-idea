import { readdirSync, readFileSync, appendFileSync } from "node:fs";
const dir = process.argv[2]; const all = readdirSync(dir).filter((f) => f.startsWith("forms-")).flatMap((f) => JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));
const n = (k) => all.filter((r) => r.result === k).length; const found = n("direct") + n("known embed") + n("closed"); const share = (x) => (found ? Math.round((100 * x) / found) : 0);
const text = [`Forms found on ${found} of ${all.length}. direct ${n("direct")}, known embed ${n("known embed")}, closed ${n("closed")}, none ${n("none")}, wall ${n("wall")}.`, "",
  `Readable: ${share(n("direct") + n("known embed"))}% (bar 80%). Direct: ${share(n("direct"))}% (bar 60%).`, "", "| Site | Result | Pages | Forms | Frames |", "|---|---|---|---|---|",
  ...all.map((r) => `| ${r.site} | ${r.result} | ${r.pages.map((p) => p.status + " " + p.url.replace(/https:\/\/(www\.)?/, "")).join("<br>")} ${r.error ?? ""} | ${r.pages.flatMap((p) => p.own).filter((f) => f.form).slice(0, 4).map((f) => `${f.where} ${f.fields} fields ${f.tool}`).join("<br>")} | ${r.pages.flatMap((p) => p.frames).map((f) => `${f.host} ${f.emails}`).slice(0, 4).join("<br>")} |`)].join("\n");
console.log(text); appendFileSync(process.env.GITHUB_STEP_SUMMARY ?? "/dev/null", text);
