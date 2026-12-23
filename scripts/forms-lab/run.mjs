// A visitor clicks an ad, looks at another page, comes back to the form and sends it. Once per form plugin.
// Then: did the tag report the right codes and the right click, and did the form still say thank you?
import { createServer } from "node:http";
import { createHash } from "node:crypto";
import { appendFileSync, readFileSync } from "node:fs";
import { chromium } from "playwright";

const SITE = "http://localhost:8080";
const PLUGINS = {
  "contact-form-7": /thank you|has been sent/i, "wpforms-lite": /thanks for contacting/i, fluentform: /thank you/i,
  forminator: /thank you for contacting/i, "ninja-forms": /successfully|thank/i, formidable: /your message was sent/i,
};
const got = [];
const server = createServer((req, res) => {
  if (req.url === "/stub.js") return res.setHeader("content-type", "text/javascript").end(readFileSync("public/stub.js"));
  let body = "";
  req.on("data", (d) => (body += d)).on("end", () => { got.push(JSON.parse(body)); res.writeHead(204, { "access-control-allow-origin": "*" }).end(); });
}).listen(8099);

const sha = (s) => createHash("sha256").update(s).digest("hex");
const browser = await chromium.launch();
const rows = [];
for (const [plugin, thanks] of Object.entries(PLUGINS)) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const click = `Cj0KCQiA_${plugin.replace(/\W/g, "")}_lab_0001`;
  const email = `Ana.Lab+${plugin}@Gmail.com`;
  const row = { plugin };
  try {
    await page.goto(`${SITE}/?gclid=${click}&utm_campaign=lab`);
    await page.waitForTimeout(700);
    await page.goto(`${SITE}/form-${plugin}/`);
    await page.waitForTimeout(3500);
    const area = page.locator("form").filter({ has: page.locator("input[type=email]") }).first();
    for (const field of await area.locator("input[type=text]:visible, input:not([type]):visible, textarea:visible").all()) await field.fill("Ana Lab");
    await area.locator("input[type=email]:visible").first().fill(email);
    // Ninja Forms refuses anything sent within seconds of the page opening.
    await page.waitForTimeout(1500);
    await area.locator("button:visible, input[type=submit]:visible, input[type=button]:visible").last().click();
    row.form = await page.getByText(thanks).first().waitFor({ timeout: 15000 }).then(() => "sent", () => "NO THANK-YOU MESSAGE");
    await page.waitForTimeout(1500);
    const leads = got.filter((g) => g.e === "lead" && g.g === sha(`analab@gmail.com`) && g.m?.k?.gclid?.[0] === click);
    row.tag = leads.length === 1 && leads[0].e.length === 64 ? "matched" : `${leads.length} matching`;
    row.how = leads[0]?.h;
    row.name = leads[0]?.f?.id;
    row.leaked = got.some((g) => /ana\.?lab/i.test(JSON.stringify(g)));
  } catch (error) { row.error = String(error).split("\n")[0].slice(0, 160); }
  row.pass = row.form === "sent" && row.tag === "matched" && !row.leaked;
  rows.push(row);
  await context.close();
}
await browser.close();
server.close();
const passed = rows.filter((r) => r.pass).length;
const text = [`**${passed} of ${rows.length} form plugins pass**`, "", "| Plugin | Form | Tag | How | Form name | Leaked | Result |", "|---|---|---|---|---|---|---|",
  ...rows.map((r) => `| ${r.plugin} | ${r.form ?? r.error} | ${r.tag ?? ""} | ${r.how ?? ""} | ${r.name ?? ""} | ${r.leaked ?? ""} | ${r.pass ? "PASS" : "FAIL"} |`)].join("\n");
console.log(text);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${text}\n`);
process.exit(passed === rows.length ? 0 : 1);
