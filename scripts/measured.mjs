// Adds up the runs of scripts/simulate.ts into src/site/measured.json, the numbers on "How the count works".
// Run: for i in 41 42 43 44; do JSON_OUT=/tmp/sim$i.json npx tsx scripts/simulate.ts 56 $i & done; wait; node scripts/measured.mjs /tmp/sim4?.json
import { readFileSync, writeFileSync } from "node:fs";

const runs = process.argv.slice(2).map((f) => JSON.parse(readFileSync(f, "utf8")));
const sum = (of) => runs.reduce((s, r) => s + of(r), 0);
const cheats = Object.fromEntries(
  Object.keys(runs[0].caught).map((k) => {
    const of = (key) => sum((r) => (key in r.caught[k] ? r.caught[k][key] : r.caught[k].right[key]));
    return [k, { votes: of("all"), caught: of("aside") + of("held"), contests: of("contests"), stolen: of("stolen"), seen: of("alarm"), agreed: of("look"), right: of("kept"), looked: of("looked"), first: of("first"), checked: of("checked") }];
  }),
);
const all = { contests: sum((r) => r.contests), honest: sum((r) => r.honest), held: sum((r) => r.held), aside: sum((r) => r.aside), worst: Math.max(...runs.map((r) => r.worst)), rises: sum((r) => r.falseAlarms), wronglyFewer: sum((r) => r.wronglyFewer), firsts: sum((r) => r.firsts), wronglyFirst: sum((r) => r.wronglyFirst), answer: runs[0].answer, cheats };
writeFileSync("src/site/measured.json", `${JSON.stringify(all, null, 1)}\n`);
console.log(JSON.stringify(all, null, 1));
