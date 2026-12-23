# Product definition: Passmuster

## 1. Positioning
- **One line:** Check every lead against the client's spec before you deliver it, and keep count of what they refuse.
- **For:** companies paid per B2B lead (content syndication, trade media, webinar and event leads, pay-per-lead agencies), roughly 2 to 50 people, first in the US, UK and Europe.
- **Person who signs up:** campaign or delivery manager, or the owner. **Person who pays:** owner or head of operations.
- **Instead of:** a spreadsheet with lookups, a QA colleague, and an email thread about refusals.
- **Promise we can keep:** "checks the file against the spec". **We do not claim** that a person is real, that a mailbox works, or that a client will accept a lead.

## 2. Jobs and the moments that matter
| Moment | What the user sees |
|---|---|
| Aha 1, no account | Backtest: "31 of the 48 leads your client refused broke the spec in ways this file already showed" |
| Aha 2, first session | A real file checked in seconds with a plain reason on every row |
| Habit | Each delivery goes through the check, each rejection report goes into the ledger |
| Value at month end | One statement per campaign: delivered, accepted, refused, replaced, still owed, billable |

## 3. Scope
### Public
Landing, backtest, free checker, job title tool, pricing, comparison, guides (rejection terms compared, campaign spec template, refusal reasons), security, privacy, terms, data processing agreement, support, client review page.

### App
| Area | Contents |
|---|---|
| Overview | Setup steps until done, then: windows closing, refusals to answer, replacements owed, acceptance rate, campaigns behind schedule |
| Campaigns | List, create (blank or from a starting point), spec editor, files, deliveries, ledger, statement export |
| Check a file | Upload CSV or Excel, map columns, results by reason, fix a value, allow with a note, download, deliver |
| Deliveries | Send a review link to the client, or record a delivery made elsewhere; layout per client |
| Refusals | From the client page or an imported report; each judged against the spec; agree or dispute; statement of replacements owed |
| Clients | Contacts, do-not-contact and customer lists, file layout, acceptance history |
| Settings | Profile, team, plan and usage, API keys, data and privacy, referral |
| Admin | Workspaces, funnel, emails, events, support inbox, plan override, suspend |

### Rules the check applies
Required fields; email format, free mailbox, disposable, shared inbox; duplicates in the file; duplicates of earlier deliveries within a lookback; do-not-contact, customer and competitor lists by email, domain or company; target account list by domain or company, near matches shown to a person; country and state; title include and exclude; seniority; job function; employee range; industry; leads per company across all deliveries; phone format and country; lead age; consent date; qualification answers; test entries.

Each lead ends as **Passes**, **Needs a look** or **Fails**. Uncertain cases never pass silently.

### Not doing, and why
| Left out | Why |
|---|---|
| Mailbox, phone or employment verification | Needs paid data sources; would promise what we cannot check |
| Real-time ping-post routing | Crowded, consumer-lead market |
| Direct push into HubSpot, Salesforce or Marketo | Needs each platform's app approval; file layouts and the API cover it |
| Marketplace of buyers and sellers | Different business |
| Single sign-on | No small seller asked; add when a customer needs it |

## 4. Plans
| | Free | Solo | Team | Network |
|---|---|---|---|---|
| Per month | $0 | $59 | $149 | $349 |
| Per year | $0 | $590 | $1,490 | $3,490 |
| Leads checked a month | 250 | 2,500 | 10,000 | 50,000 |
| Active campaigns | 2 | 15 | unlimited | unlimited |
| People | 1 | 3 | 10 | 40 |
| Client review page | yes | yes | yes, without our name | yes, without our name |
| API | no | no | yes | yes |

- New workspaces get 14 days of Team without a card, then move to Free. Nothing is deleted.
- A lead counts once per campaign, when it is first checked. Checking a corrected file again does not count the same people twice.
- At the limit, new checks stop. Deliveries, client pages, refusals and exports keep working.
- **Sources for the numbers:** LeadSwitchboard free for 50 leads, $149 for 750 and $399 for 2,500; Lead Distro AI $297 for 2,500; LeadExec free for 250; Enhancio buyer plans $745 for 500; Integrate $2,000 (links in `01-discovery.md`). Prices are an **assumption** until someone pays.
- **Cost to serve (estimate):** one lead is about 1 to 2 KB stored for up to 90 days. 50,000 leads a month is under 300 MB. Paddle takes 5% + $0.50. Gross margin stays above 85% on every paid plan.

## 5. Funnel
| Step | Screen | Event | Target (assumption) |
|---|---|---|---|
| Visit | any public page | `page_viewed` | - |
| Try without account | /backtest, /check | `tool_started`, `tool_completed` | 15% of visits |
| Sign up | /signup | `signup_completed` | 20% of completed tools |
| Set up | first campaign | `campaign_created` | 70% of signups |
| Activate | first file checked | `file_checked` | 60% of signups |
| Core habit | first delivery recorded | `delivery_created` | 40% of signups |
| Shared | client opens page | `delivery_opened` | 50% of deliveries |
| Reviewed | client submits | `delivery_reviewed` | 60% of opened |
| Pay | /app/settings/billing | `checkout_started`, `subscription_started` | 8% of signups |
| Expand | plan change, invite | `plan_changed`, `member_joined` | - |
| Refer | client or partner signs up | `referral_joined` | 0.1 per active workspace |
| Leave | cancel, delete | `subscription_canceled`, `workspace_deleted` | under 5% a month |

**Loops:** (1) the client page names the product and offers the client a free checker for files from other sellers; (2) a referral link gives both sides 500 extra leads a month for 12 months once the new workspace checks a file.

## 6. Emails
Verify address, welcome with the next step, finish setup (day 2, only if no file checked), trial ends in 3 days, trial ended, delivery ready (to client), window closes tomorrow (to client), delivery reviewed (to seller), 80% of allowance, allowance used, payment failed, plan canceled, team invite, password reset, support received. Marketing-type nudges carry an unsubscribe link.

## 7. Customer journey checklist
Discover, compare, try without account, sign up, first campaign, first check, fix, deliver, client reviews, answer refusals, replace, month-end statement, hit limit, upgrade, invite, payment fails, cancel, return, get support, export, erase a person, delete workspace, delete account. Each row is tested in `factory/07-launch-gate.md`.
