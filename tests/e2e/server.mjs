// Starts what the browser tests need: the production build on a fresh copy of the demo data, once over http
// and once over https, because cookies inside another website only exist on secure pages.
import { execFileSync, spawn } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync } from "node:fs";
import { request } from "node:http";
import { createServer } from "node:https";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [port, secure] = [Number(process.env.E2E_PORT ?? 3210), Number(process.env.E2E_PORT ?? 3210) + 1];
const dir = mkdtempSync(join(tmpdir(), "fairest-e2e-"));
const env = { ...process.env, FAIREST_LOCAL: "1", LOCAL_MAIL_DIR: ".data/e2e-mail", ADMIN_EMAILS: "admin@fairest.test", CRON_SECRET: "e2e-cron", TRUSTED_PROXIES: "1", TRUST_PLACE_HEADERS: "1", DATABASE_URL: "", RESEND_API_KEY: "" };
execFileSync("npm", ["run", "-s", "seed:demo"], { env: { ...env, LOCAL_DATABASE_DIR: join(dir, "one") }, stdio: "inherit" });
cpSync(join(dir, "one"), join(dir, "two"), { recursive: true });

const children = [["one", port, `http://localhost:${port}`], ["two", secure + 1, `https://localhost:${secure}`]].map(([name, at, url]) => spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(at)], { env: { ...env, LOCAL_DATABASE_DIR: join(dir, name), APP_URL: url }, stdio: "inherit" }));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => { children.forEach((c) => c.kill()); process.exit(0); });

execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-keyout", join(dir, "key.pem"), "-out", join(dir, "cert.pem"), "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost,DNS:elkcreek.localhost"], { stdio: "ignore" });
// One address for both the app and a stranger's website: "elkcreek.localhost" plays the paper's own site.
createServer({ key: readFileSync(join(dir, "key.pem")), cert: readFileSync(join(dir, "cert.pem")) }, (req, res) => {
  if (req.headers.host?.startsWith("elkcreek.")) {
    res.setHeader("content-type", "text/html");
    return res.end(`<!doctype html><title>Elk Creek Herald</title><h1>Elk Creek Herald</h1><p>Our own page, with the ballot in it.</p><script src="https://localhost:${secure}/embed.js" data-ballot="${new URL(req.url, "https://x").searchParams.get("ballot")}" async></script><p>Below the ballot.</p>`);
  }
  const up = request({ port: secure + 1, method: req.method, path: req.url, headers: { ...req.headers, "x-forwarded-proto": "https" } }, (r) => { res.writeHead(r.statusCode, r.headers); r.pipe(res); });
  up.on("error", () => { res.statusCode = 502; res.end(); });
  req.pipe(up);
}).listen(secure);
