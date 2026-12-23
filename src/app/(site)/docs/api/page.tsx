import type { Metadata } from "next";
import Link from "next/link";
import { Article } from "@/components/site/article";
import { CopyText } from "@/components/site/copy-text";
import { Scroll } from "@/components/ui";
import { FIELD_LABELS, FIELDS, RULE_LABELS, RULES } from "@/engine/types";
import { env } from "@/server/env";

export const metadata: Metadata = { title: "API documentation", description: "Check leads from your own system with the Passmuster API: list campaigns, check up to 500 leads per call, read the ledger.", alternates: { canonical: "/docs/api" } };

export default function ApiDocsPage() {
  const base = `${env().APP_URL}/api/v1`;
  return (
    <Article title="API" lead="Check leads as they come in, from a form, a CRM export or your own system. They land in the campaign like an uploaded file, and you deliver them from the app.">
      <p>
        The API is part of the Team and Network plans, and of the trial. Create a key under <Link href="/app/settings/api">Settings, API</Link>. A key can read and add leads in its workspace, so keep it on your server.
      </p>
      <CopyText label="Every request" text={`Authorization: Bearer pm_your_key\nContent-Type: application/json`} />

      <h2>List campaigns</h2>
      <CopyText label="Request" text={`curl ${base}/campaigns \\\n  -H "Authorization: Bearer $PASSMUSTER_KEY"`} />
      <CopyText
        label="Answer"
        text={`{
  "campaigns": [
    {
      "id": "5f0c1c52-6a1e-4c55-9d0e-0d6b0a4f3a11",
      "name": "Cloud security report",
      "client": "Larkspur Software",
      "status": "active",
      "starts_on": null,
      "ends_on": null,
      "questions": [{ "id": "q1", "label": "Budget this year?" }]
    }
  ]
}`}
      />

      <h2>Check leads</h2>
      <p>Send 1 to 500 leads. They are compared with the spec, with the lists, with earlier deliveries, and with leads you sent before in the same file.</p>
      <CopyText
        label="Request"
        text={`curl -X POST ${base}/campaigns/CAMPAIGN_ID/check \\
  -H "Authorization: Bearer $PASSMUSTER_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{
    "file": "Webinar form, week 50",
    "leads": [
      {
        "email": "maya.kellerton@alderbrook.example",
        "first_name": "Maya",
        "last_name": "Kellerton",
        "job_title": "IT Director",
        "company": "Alderbrook Foods",
        "country": "United States",
        "employees": "1001-5000",
        "answers": { "q1": "Yes" }
      }
    ]
  }'`}
      />
      <CopyText
        label="Answer"
        text={`{
  "file": { "id": "…", "url": "${env().APP_URL}/app/files/…" },
  "leads": [
    {
      "row": 1,
      "result": "fail",
      "problems": [
        {
          "rule": "company_limit",
          "severity": "fail",
          "field": "company",
          "message": "\\"Alderbrook Foods\\" already has 2 leads. The limit is 2."
        }
      ],
      "changes": [],
      "lead": { "email": "maya.kellerton@alderbrook.example", "…": "…" }
    }
  ]
}`}
      />
      <ul>
        <li>
          <b>result</b> is <code>pass</code>, <code>look</code> (a person has to decide) or <code>fail</code>.
        </li>
        <li>
          <b>changes</b> lists values that were tidied, such as spaces around an email address.
        </li>
        <li>
          <b>file</b> is optional. Leads with the same file name are collected in one file. Without a name there is one file per day.
        </li>
        <li>
          Unknown keys are kept as extra columns and delivered to the client. Do not send anything the client should not see.
        </li>
        <li>A person counts once per campaign towards your plan, so sending the same lead again after a lost connection costs nothing. It does appear as a second row, marked as a duplicate.</li>
      </ul>

      <h3>Fields</h3>
      <Scroll label="Fields">
        <table>
          <thead>
            <tr>
              <th>Key</th>
              <th>Meaning</th>
            </tr>
          </thead>
          <tbody>
            {FIELDS.map((f) => (
              <tr key={f}>
                <td>
                  <code>{f}</code>
                </td>
                <td>{FIELD_LABELS[f]}</td>
              </tr>
            ))}
            <tr>
              <td>
                <code>answers</code>
              </td>
              <td>Answers to the campaign&apos;s questions, by question id</td>
            </tr>
          </tbody>
        </table>
      </Scroll>

      <h3>Rules</h3>
      <Scroll label="Rules">
        <table>
          <thead>
            <tr>
              <th>Code</th>
              <th>Meaning</th>
            </tr>
          </thead>
          <tbody>
            {RULES.map((r) => (
              <tr key={r}>
                <td>
                  <code>{r}</code>
                </td>
                <td>{RULE_LABELS[r]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>

      <h2>Read the ledger</h2>
      <CopyText label="Request" text={`curl ${base}/campaigns/CAMPAIGN_ID/ledger \\\n  -H "Authorization: Bearer $PASSMUSTER_KEY"`} />
      <CopyText
        label="Answer"
        text={`{
  "campaign": { "id": "…", "name": "Cloud security report" },
  "booked": 200,
  "delivered": 120,
  "accepted": 98,
  "waiting": 10,
  "refused": { "total": 12, "not_answered": 3, "agreed": 7, "disputed": 2 },
  "replacements": { "owed": 2, "delivered": 5 },
  "still_to_deliver": 90,
  "billable": { "amount": 4410, "currency": "USD" }
}`}
      />

      <h2>Limits and errors</h2>
      <p>120 requests a minute per key, 500 leads and 4 MB per request. Errors look like this:</p>
      <CopyText label="Error" text={`{ "error": { "code": "not_found", "message": "Campaign not found." } }`} />
      <Scroll label="Error codes">
        <table>
          <thead>
            <tr>
              <th>Status</th>
              <th>Meaning</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["400", "Something in the request is wrong. The message says what"],
              ["401", "The key is missing, wrong or was removed"],
              ["402", "The leads of this month are used up"],
              ["403", "The plan does not include the API, or the workspace is suspended"],
              ["404", "There is no such campaign in this workspace"],
              ["409", "The campaign is finished"],
              ["429", "Too many requests. Wait for the seconds in the Retry-After header"],
              ["500", "Our mistake. Try again after a short wait"],
            ].map(([code, text]) => (
              <tr key={code}>
                <td>
                  <code>{code}</code>
                </td>
                <td>{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Scroll>
    </Article>
  );
}
