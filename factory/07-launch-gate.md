# S7 Launch gate

Checked on 2026-12-24 on the code of the branch `claude/project-thread-ij3zty`. Words: **PASS**, **FAIL** and **NOT RUN**, each with what shows it. NOT RUN never counts as PASS.

**Verdict: the product is ready to be put online for a first test. It is not ready to be sold.** What is missing needs the owner: accounts, a name on the door, and talks with papers.

## 1. The gate of the factory

| # | Gate | Result | Evidence | Before launch? |
|---|---|---|---|---|
| 1 | Every criterion of the product file has a test that names it | PASS | `npm run criteria`: 73 of 73 | |
| 2 | Types, lint, unit tests, server tests on real Postgres, browser journeys, container, dependencies and secrets | PASS | CI on the last commit of the branch, all five jobs | |
| 3 | Journey visit, sign-up, confirm, ballot, practice run, public, votes, count, winners | PASS | `tests/e2e/publisher.spec.ts`, `voter.mobile.spec.ts`, `count.spec.ts`; walked again by three auditors who had not seen the code | |
| 4 | Journey pay, change, cancel | NOT RUN for real | `tests/server/billing.test.ts` with events written after Paddle's documentation. There is no Paddle account | **yes**, before selling |
| 5 | The practice run is reached alone | NOT RUN with people | Auditors, who are software, reached it in 6 clicks. No person tried | **yes** |
| 6 | An event on every step | PASS in the app, NOT RUN in PostHog | The owner's desk counts all of them without PostHog; no PostHog project exists | |
| 7 | Mails go out at the right moment | PASS in the test outbox, NOT RUN at a provider | One test per row of the mail table (AC65). Nothing has reached a real mailbox | **yes** |
| 8 | Website, prices, terms, privacy, data agreement, support | FAIL | The pages are there. Who runs the service is not, so the legal texts call themselves drafts | **yes** |
| 9 | Customer audit: no critical or high finding open | PASS | [three rounds](qa/): 3, 3 and 2 high ones found, all fixed but the operator's name (row 8) | |
| 10 | Security review: no critical or high finding open | PASS | [three rounds](qa/s7-security.md) | |
| 11 | Real data: reading winners pages the code has never seen, bar 80% | FAIL | 8 of 11 pages in the last set (73%), judged by a fresh reviewer; 38 of 58 over all unseen sets (66%). [Numbers and runs](qa/s1-feasibility.md) | no: a person corrects the preview, and the ready set of 175 categories is the main way in |
| 12 | Core mechanic: bought votes are caught | PASS against careless cheats, FAIL against a flawless one | Simulation, 252 contests ([numbers](../src/site/measured.json)): scripts 100%, a shop's tablet 98.3%, click farm 97.7%, throwaway mail 97.4%, one Gmail account 97.3%, a careful seller 62.5%, a flawless one 0%. Asking the voters found the flawless one 28 of 28 times, a slow one 27 of 28, under the guess that 40% of readers and 5% of sellers answer | no: the site says so in the same numbers |
| 13 | Load | PASS on one machine | 6,000 readers in 300 seconds, none lost; again on 2026-12-24 with 2,000 in 100 seconds, none lost ([testing.md](../docs/testing.md)) | measure once on the real host |
| 14 | Canary green three nights in a row | NOT RUN | There is no site. Against a local copy: all green | **yes** |
| 15 | No unresolved errors in production | NOT RUN | There is no production | |
| 16 | A real payment and a real refund | NOT RUN | Needs Paddle and the owner's yes | **yes**, before selling |
| 17 | Outside view answered | PASS, with four points left to the owner | [the review](qa/s7-outside-view.md) and [08-launch.md](08-launch.md), section 6 | |
| 18 | Demand: a paper that puts its next ballot on Fairest | **NOT RUN** | Nobody was contacted. This is the largest risk of all | it is what the launch finds out |

## 2. Quality

| Area | Result | Evidence |
|---|---|---|
| Phones | PASS in Chromium | Every page at 390 px without sideways scrolling; whole votes in `voter.mobile` and `desk.mobile` |
| iPhone, Safari, Firefox | NOT RUN | Only Chromium was at hand. The ballot inside a paper's own page depends on cookies that Safari treats differently |
| Accessibility | PASS by machine, NOT RUN with a person | axe, WCAG 2.2 AA, on every page of `reading.spec.ts`; a whole vote by keyboard |
| Speed | PASS | Main content after 0.8 to 1.7 seconds on a slow phone profile, bar 2.5 (`speed.mobile.spec.ts`) |
| Every table closed to other publishers | PASS | `accounts.test.ts`, "separation between publishers", and `attacks-sealed.test.ts`, "the tables", on real Postgres |
| Secrets in the code or its history | PASS | `scripts/find-secrets.mjs` in CI |
| Known holes in dependencies | PASS | `npm audit --audit-level=high` in CI |
| Backup and restore | NOT RUN | Needs the hosted database ([deploy.md](../docs/deploy.md), section 7) |
| Real Word, Excel, Google Docs on the clipboard | NOT RUN | Rebuilt by hand in their shapes (`tests/import`) |

## 3. What only the owner can do

In this order. The steps are in [docs/deploy.md](../docs/deploy.md).

1. **Say who runs it.** Name or company, postal address, support address. Without them the site must not take money, and letters to papers would break the law on commercial mail.
2. **Make the repository private**, or decide that it stays public. It is public now, so anybody can read at which numbers the vote checks begin to doubt a voter.
3. **Yes to a domain** (about $12 a year), and to hosting. For a first test Neon's free database is enough; the schedule needs Vercel's paid plan or a small container.
4. **Mail:** an account at Resend, the domain confirmed.
5. **Look at the legal texts** with somebody who knows the law. They are drafts by a layman. No trade mark search was done for the name.
6. **Decide the four points** in [08-launch.md](08-launch.md), section 6.
7. **Paddle**, once a paper wants to pay.
