// Looks for keys and passwords in every version of every file. Exits with 1 if it finds one.
import { execFileSync } from "node:child_process";

const PATTERNS = {
  "private key": "-----BEGIN [A-Z ]*PRIVATE KEY-----",
  "AWS key": "AKIA[0-9A-Z]{16}",
  "GitHub token": "gh[pousr]_[A-Za-z0-9]{36}",
  "Resend key": "re_[A-Za-z0-9]{8,}_[A-Za-z0-9]{16,}",
  "Paddle key": "pdl_(live|sdbx)_[a-z0-9_]{20,}",
  "Paddle webhook secret": "pdl_ntfset_[a-z0-9_]{20,}",
  "Stripe key": "sk_(live|test)_[A-Za-z0-9]{20,}",
  "Google key": "AIza[0-9A-Za-z_-]{35}",
  "Slack address": "hooks\\.slack\\.com/services/T[A-Z0-9]+/",
  "API key of this app": "pm_[A-Za-z0-9_-]{43}",
  "database address with a password": "postgres(ql)?://[^:/ ]+:[^@ $]{8,}@[a-z0-9.-]+\\.[a-z]{2,}",
};
const git = (...args) => {
  try {
    return execFileSync("git", args, { encoding: "utf8", maxBuffer: 256 * 1024 * 1024 });
  } catch (e) {
    if (e.status === 1) return "";
    throw e;
  }
};
const commits = git("rev-list", "--all").trim().split("\n").filter(Boolean);
let found = 0;
for (const [name, pattern] of Object.entries(PATTERNS)) {
  const where = new Set();
  for (let i = 0; i < commits.length; i += 200) for (const line of git("grep", "-IlE", "-e", pattern, ...commits.slice(i, i + 200), "--", ".", ":!scripts/find-secrets.mjs").split("\n")) if (line) where.add(line);
  for (const w of where) console.error(`${name}: ${w}`);
  found += where.size;
}
console.log(found ? `${found} places to look at.` : `No secrets in ${commits.length} commits.`);
process.exit(found ? 1 : 0);
