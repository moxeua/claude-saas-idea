# State

**Dropped by the owner on 2026-12-24, after the final report.** The product is finished as described below and was never online. The code stays as it is.

**After that, on 2026-12-24:** three other marketing ideas were shown to the owner as short write-ups (podcast ad checker, calendar marketing, competitor email archive). He turned all three down as too ordinary. Nothing was built for them; the notes are in [research/2026-12-24-marketing-candidates.md](research/2026-12-24-marketing-candidates.md). The search for an idea continues in another project thread.

**Product:** Fairest (working name). "Best of" votes for local publishers, with a reason for every vote that counts or does not.
**Stage:** S7 Verify, everything done that needs no account and no person. Built and tested; not online yet. The gate table is in [07-launch-gate.md](07-launch-gate.md), the plan for reaching papers in [08-launch.md](08-launch.md).

| Stage | Round | Score | Blocking | Note |
|---|---|---|---|---|
| S1, ad-tag watcher | 1 | 55 | 7 | Dropped |
| S1, closed loop | 1 | 62.5 | 7 | Dropped by the owner |
| S1, best-of votes | 1 | 58 | 6 | Promise changed to proof that money does not decide; flawless seller added |
| S1, best-of votes | 2 | 64 | 5 | Blocking points answered in the file; the rest needs talks with publishers |
| S2, product | 1 | 54 | 12 | Units of counting defined, standings sealed until close, staff judge without seeing picks, fixed reasons, marks on receipts, limits per year tied to cost |
| S2, product | 2 | 63 | 7 | Second review, before any code. All seven answered in the file and later in code; not reviewed again as a document |
| S3 design, S4 tech, S5 tasks | | | | Written into `design/`, `03-tech.md`, `04-tasks.md` and `docs/`; judged through the running product at S7 instead of as documents |
| S6, build | | | | All 73 criteria have a test. Load: 20 readers a second for five minutes, none lost |
| S7, security | 1 | | 1 critical, 5 high | 29 findings. All fixed except one accepted (sign-up says that an account exists); the attacks are repeated as tests |
| S7, customer audit | 1 | | 3 high | 19 findings. All fixed except the operator's name, which only the owner can give |
| S7, security | 2 | | 0 critical, 6 high | A fresh reviewer tried to find out who is ahead and to bend a result as staff. All fixed; each attack is a test in `attacks-staff.test.ts`. Three small ones are accepted and written into the threat model |
| S7, customer audit | 2 | | 3 high | 19 findings: pasted lists, finishing before the answers are in, pictures, texts. Fixed, except the operator's name and billing, which need the owner |
| S7, security | 3 | | 0 critical, 3 high | A fresh reviewer went for what the second round had added: the questions after closing, small ballots, mail ceilings, access to the tables. All 16 fixed; the attacks are tests in `attacks-sealed.test.ts` |
| S7, customer audit | 3 | | 2 high | Pasting lists from Word and websites, words on receipts and the count page, focus and time zones. Fixed; 13 shapes of lists are now tests |
| S7, outside view | 1 | 24 as a business, 8 for reaching customers | | 21 points. Answered in the product: call list, price list, packages for winners, link to a prepared ballot, question to the first places, calm main sample, "who runs this". Left to the owner: offer to the first papers, price for one ballot, whether polls count towards the limit |
| S7, real pages | 7 sets | 73% on the last set, bar 80% | | Judged by a fresh reviewer. Below the bar, so pasting stays a helper with a preview |
| S8, launch plan | | | | Written, not reviewed by a critic, nothing sent |

**What it would need, should it be picked up again:** a yes to putting it online for a test and the accounts for it (see [docs/deploy.md](../docs/deploy.md)), who runs the service, and a yes before any publisher is contacted.

**Next, once it is online:** the canary against the site for three nights, one real mail to four mailboxes, a vote on an iPhone, a restore from a backup.
