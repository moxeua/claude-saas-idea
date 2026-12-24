// Lists every acceptance criterion of factory/02-product.md with the tests that name it.
// Fails when one has no test. Run: npm run criteria (add -- --write to refresh factory/04-tasks.md).
import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const spec = readFileSync("factory/02-product.md", "utf8");
const wanted = new Map();
// Some stand on their own line, some follow each other in one paragraph.
for (const m of spec.replace(/\b(AC\d+)\n\s+/g, "$1 ").matchAll(/\bAC(\d+) ([A-Z0-9"“].*?)(?= AC\d+ [A-Z0-9"“]|$)/gm)) if (!wanted.has(Number(m[1]))) wanted.set(Number(m[1]), m[2].trim());
const order = [...wanted].sort((a, b) => a[0] - b[0]);
wanted.clear();
for (const [n, text] of order) wanted.set(n, text);

const files = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(join(dir, e.name)) : /\.(test|spec)\.ts$/.test(e.name) ? [join(dir, e.name)] : []));
const found = new Map([...wanted.keys()].map((n) => [n, []]));
for (const file of files("tests")) {
  let group = "";
  for (const [i, line] of readFileSync(file, "utf8").split("\n").entries()) {
    const title = /\b(describe|it|test)(?:\.each\([^)]*\)|\.skip)?\(\s*(["'`])(.+?)\2\s*,/.exec(line) ?? /\]\)\((["'`])(.+?)\1/.exec(line)?.toSpliced(1, 0, "it");
    if (!title) continue;
    if (title[1] === "describe") { group = title[3]; continue; }
    if (/\.skip\(/.test(line)) continue;
    const names = `${/^\s/.test(line) ? group : ""} ${title[3]}`;
    for (const m of names.matchAll(/AC(\d+)/g)) found.get(Number(m[1]))?.push({ at: `${file}:${i + 1}`, title: title[3].replace(/\|/g, "/") });
  }
}
// The load test is a script, because it needs a real server and five minutes.
found.get(66)?.push({ at: "scripts/load.ts:1", title: "npm run load -- 20 300" });

const missing = [...found].filter(([, tests]) => !tests.length).map(([n]) => `AC${n}`);
const numbers = [...wanted.keys()];
const gaps = Array.from({ length: Math.max(...numbers) }, (_, i) => i + 1).filter((n) => !wanted.has(n));
if (process.argv.includes("--write")) {
  const path = "factory/04-tasks.md";
  const [head] = readFileSync(path, "utf8").split("<!-- criteria -->");
  const cut = (t) => { const plain = t.replace(/\|/g, "/"); return plain.length > 110 ? `${plain.slice(0, 107).replace(/\s\S*$/, "")}…` : plain; };
  writeFileSync(path, `${head}<!-- criteria -->\n\n| Criterion | What it asks | Tests |\n|---|---|---|\n${[...found].map(([n, tests]) => `| AC${n} | ${cut(wanted.get(n))} | ${[...new Set(tests.map((t) => `\`${t.at}\``))].join(", ") || "**none**"} |`).join("\n")}\n`);
}
console.log(`${wanted.size} criteria, ${wanted.size - missing.length} with a test${gaps.length ? `, numbers not used: ${gaps.join(", ")}` : ""}`);
if (missing.length) { console.log(`No test names ${missing.join(", ")}`); process.exit(1); }
