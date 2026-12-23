# State: stopped

**23 December 2026. The owner dropped Passmuster.** His reason: AI can do this check easily today, so why would anyone pay for the product. The search for the next product continues on another branch. This branch is kept as it was.

## What the evidence says about his objection
- **For it:** the check of one file is a task a general AI assistant can plausibly do. We did not test how well. The independent customer audit also ended with "would not pay", mainly because of the faults below.
- **Against it:** the repeating parts (memory of past deliveries, limits per company over months, the client's decision page, replacements owed, the month-end amount) need stored state. That these are worth money to a small lead seller is an **assumption**. Nobody was asked and nobody paid.
- The independent review of the idea scored 66 of 100, under the bar of 80 (`docs/research/raw/critic-discovery-2.md`).

## What exists
- Complete app: public site, free tools, accounts, teams, campaigns, checks, deliveries, client page, refusals, statement, plans and Paddle code, emails, jobs, admin, API.
- The last commit with code passed all five CI jobs on GitHub: types, lint and unit tests; server tests on Postgres 17; 16 browser journeys; dependency and secret scan; container start.
- **Not verified:** real email (Resend), real or sandbox payment (Paddle), any deployment, any real customer. Legal texts are drafts. Name and trademark were not checked.
- Money spent: $0. Nothing is deployed.

## Known faults, not fixed
From `docs/audit/qa-2026-12-23.md` (3 critical, 6 high, 12 medium, 13 low) and `docs/audit/security-2026-12-23.md` (no critical or high, 1 medium, 6 low). Reported by independent reviewers, not re-checked after that.

1. **Critical:** an imported rejection report that lists every lead with a status marks "Pending", "In review" and "Not rejected" as refused.
2. **Critical:** a "Rejected?" column with Yes and No is not recognised, or read backwards if chosen by hand.
3. **Critical:** replacements owed and the billable amount are wrong if refusals are agreed to after the replacements were delivered.
4. High: after a spec change, old client pages and refusals claim checks that were never made.
5. High: domains in an "Email" column of a do-not-send list are dropped without a message.
6. High: the same person with a second email address passes.
7. High: a price written as `1,250` is saved as 1.25.
8. High: in the free checker, questions added after the columns were confirmed make every lead fail.
9. High: the statement has no totals, price or client name, and contains internal advice.
10. Medium, security: limits per address trust `x-forwarded-for`, so they only hold behind the one proxy that is configured.

## If someone resumes this
Fix 1 to 9 with a test for each, then ask five lead sellers to run the free backtest on a past delivery before building anything else. A deployment needs Postgres, `DATA_KEY`, `CRON_SECRET`, Resend and Paddle settings (`.env.example`).
