# S5 Tasks

Milestones in the order they were built. Every acceptance criterion of [02-product.md](02-product.md) has a test that names it; `npm run criteria` fails when one has none.

| Milestone | Holds | State |
|---|---|---|
| M0 Foundation | app, database with policies, sign-in, mail queue, CI | done |
| M1 Core | voting with codes, checks, rises, second look, record, count | done |
| M2 First session | ready categories, paste, practice run | done |
| M3 Desk | names, voters, count, selling, shops, exports, polls, next year | done |
| M4 Money | plans, limits, Paddle in test mode, refunds | done against Paddle's documentation; no real account yet |
| M5 Website | home, pricing, sample, compare, tools, guides, legal, support | done; legal texts are drafts until the owner fills in who runs it |
| M6 Owner's desk | path of customers, publishers, reports, mail, scheduled work | done |
| M7 Proof | browser journeys, accessibility, speed, load, documents | done |
| M8 Online | domain, hosting, mail, Paddle | needs the owner: [docs/deploy.md](../docs/deploy.md) |

## Criteria and their tests

Written by `npm run criteria -- --write`.

<!-- criteria -->

| Criterion | What it asks | Tests |
|---|---|---|
| AC1 | A new visitor on a phone can pick in three categories, confirm with the code and see the receipt. | `tests/e2e/voter.mobile.spec.ts:3` |
| AC2 | Without a confirmed code nothing is added to any total. | `tests/server/voting.test.ts:20` |
| AC3 | The same mailbox (also written with +tags, or with dots at Gmail) has one pick per category (per day, with… | `tests/server/voting.test.ts:31`, `tests/server/voting.test.ts:47`, `tests/unit/basics.test.ts:87` |
| AC4 | With "once a day", the same voter can vote again the next day in the ballot's time zone and not before. | `tests/server/voting.test.ts:60`, `tests/unit/basics.test.ts:43` |
| AC5 | If the ballot asks for at least N categories, fewer cannot be sent, and the page says how many are missing. | `tests/server/voting.test.ts:87` |
| AC6 | Picks survive a reload before confirming. | `tests/e2e/voter.mobile.spec.ts:3` |
| AC7 | The order of nominees differs between voters and does not depend on payment. | `tests/unit/basics.test.ts:69` |
| AC8 | After closing time nothing is accepted, even from a page opened earlier. | `tests/server/voting.test.ts:93` |
| AC9 | A wrong code five times, or a code sent more than 30 minutes ago, needs a new one. One address gets at… | `tests/server/voting.test.ts:103` |
| AC10 | A throwaway mail address is refused at the door with a plain sentence. | `tests/server/voting.test.ts:132` |
| AC11 | The newsletter box is separate, unticked, and stored with time and wording. | `tests/server/voting.test.ts:139` |
| AC12 | Typing "joes pizza" when "Joe's Pizza" is approved offers it. | `tests/server/names.test.ts:28`, `tests/unit/basics.test.ts:104` |
| AC13 | A new name is never shown to another reader before staff approve it. | `tests/server/names.test.ts:28` |
| AC14 | The link leads to the right category with nothing ticked in advance. | `tests/e2e/voter.mobile.spec.ts:52` |
| AC15 | The QR code opens the nominee page. | `tests/e2e/count.spec.ts:100` |
| AC16 | A winner's badge links to the winners page and says year and place; a non-winner cannot get one. | `tests/server/more.test.ts:38` |
| AC17 | Nobody can edit a nominee before staff approve the claim. **Report or remove:** every nominee page has… | `tests/e2e/count.spec.ts:100`, `tests/server/selling.test.ts:42` |
| AC18 | Not visible before staff publish. | `tests/server/count.test.ts:42` |
| AC19 | For a three-day "once a day" ballot with known votes, both lines (voters, votes) add up and equal the… | `tests/server/voting.test.ts:60` |
| AC20 | Every staff change appears within a minute with its listed reason; no free text and no person's name is on… | `tests/server/more.test.ts:64` |
| AC21 | The advertiser list cannot change once voting is open. | `tests/server/count.test.ts:146` |
| AC22 | With a receipt number anyone can ask: during voting the answer is "received", after it "counted", "held"… | `tests/server/voting.test.ts:168` |
| AC23 | If a line of the record is changed, added or cut by force in the | `tests/server/count.test.ts:113` |
| AC24 | A vote works inside the embed, and the same voter can vote there again the next day; if the browser blocks… | `tests/e2e/embed.spec.ts:6` |
| AC25 | Every public page works without JavaScript for reading, has no serious accessibility faults (axe), and… | `tests/e2e/reading.spec.ts:10`, `tests/e2e/reading.spec.ts:20`, `tests/e2e/reading.spec.ts:38`, `tests/e2e/speed.mobile.spec.ts:5` |
| AC26 | From sign-up to a draft to look at in three steps. | `tests/e2e/publisher.spec.ts:3` |
| AC27 | Pasting each stored sample page (`tests/import`, invented pages in the shapes real ones have) yields the… | `tests/e2e/tools.spec.ts:61`, `tests/e2e/tools.spec.ts:87`, `tests/unit/files.test.ts:54`, `tests/unit/files.test.ts:57`, `tests/unit/files.test.ts:74`, `tests/unit/files.test.ts:128`, `tests/unit/files.test.ts:138` |
| AC28 | Nothing is saved before the preview is accepted. | `tests/e2e/tools.spec.ts:87`, `tests/server/names.test.ts:138` |
| AC29 | Rules, places shown and money-line choices lock when voting opens. The server refuses an earlier closing… | `tests/server/count.test.ts:156` |
| AC30 | Merging adds the nominations together and never loses one. A name that Fairest took off cannot come back… | `tests/server/names.test.ts:42`, `tests/server/names.test.ts:62` |
| AC31 | Removing a nominee after nominations opened needs a reason and is recorded. A spelling can be corrected… | `tests/server/names.test.ts:76` |
| AC32 | The totals follow, and after the count is finished the count page says how many places staff decisions… | `tests/server/count.test.ts:89` |
| AC33 | A second look writes to everybody who voted in the category, at most 5,000 of the others, once per voter. | `tests/server/count.test.ts:268` |
| AC34 | Its result never moves a vote by itself. | `tests/server/count.test.ts:268`, `tests/server/count.test.ts:301` |
| AC35 | One click fills a private copy with 1,200 invented voters within 30 seconds; it shows the false votes… | `tests/e2e/publisher.spec.ts:60`, `tests/server/count.test.ts:241` |
| AC36 | A payment confirmed by a signed webhook turns the entry on; an unsigned one does nothing. | `tests/e2e/count.spec.ts:100`, `tests/server/selling.test.ts:55` |
| AC37 | An offer | `tests/server/selling.test.ts:84` |
| AC38 | A paid entry carries the word "Paid" on the ballot, its own page, the embed and the winners page. A shop… | `tests/server/selling.test.ts:55` |
| AC39 | Export. | `tests/server/more.test.ts:151` |
| AC40 | Shown apart on the count page, with the places they changed; without the rule set before opening they… | `tests/server/count.test.ts:125` |
| AC41 | Cannot be published before the count is finished; over the plan limit it asks for the plan (never on County). | `tests/server/count.test.ts:42`, `tests/server/count.test.ts:55`, `tests/server/count.test.ts:68` |
| AC42 | Winners equal the counted totals. | `tests/server/count.test.ts:29` |
| AC43 | The mail list holds only people who ticked the box; it opens when nominations have closed. | `tests/server/selling.test.ts:145` |
| AC44 | Cells that start like a formula are made harmless. | `tests/server/selling.test.ts:141` |
| AC45 | A poll takes votes with the same code, limits and verdicts as a ballot, and shows its result after closing. | `tests/server/names.test.ts:153` |
| AC46 | "Run it again" copies groups, categories, rules and last year's first places as suggestions, never votes. | `tests/server/count.test.ts:189` |
| AC47 | Sign up, confirm address, sign in, forgotten password, sign out everywhere. | `tests/e2e/publisher.spec.ts:80`, `tests/server/accounts.test.ts:15`, `tests/server/accounts.test.ts:34` |
| AC48 | Invite, roles (owner, editor, seller): a seller sees shops and orders, never voters. | `tests/e2e/publisher.spec.ts:80`, `tests/server/accounts.test.ts:49` |
| AC49 | One publisher can never read another's data. | `tests/server/accounts.test.ts:99`, `tests/server/accounts.test.ts:117`, `tests/server/accounts.test.ts:124`, `tests/server/accounts.test.ts:128` |
| AC50 | Upgrade, change, cancel through Paddle; plan follows the signed webhook. | `tests/server/billing.test.ts:71`, `tests/server/billing.test.ts:84`, `tests/server/billing.test.ts:91`, `tests/server/billing.test.ts:106`, `tests/server/billing.test.ts:118`, `tests/server/billing.test.ts:126` |
| AC51 | Each limit in section 4 is refused by the server when passed, with a test per limit. | `tests/server/names.test.ts:120`, `tests/server/voting.test.ts:177` |
| AC52 | Download everything; delete the account. | `tests/server/more.test.ts:151` |
| AC53 | Erase one voter by address: the address goes, the anonymous vote stays, and a keyed mark without the… | `tests/server/selling.test.ts:145` |
| AC54 | The desk shows each step of section 7 with its count, publishers, ballots, waiting mail, failed jobs and… | `tests/e2e/desk.mobile.spec.ts:24`, `tests/server/more.test.ts:195`, `tests/server/more.test.ts:212`, `tests/server/more.test.ts:227`, `tests/server/more.test.ts:245` |
| AC55 | Each tool gives its result without an account. | `tests/e2e/tools.spec.ts:5`, `tests/e2e/tools.spec.ts:22`, `tests/e2e/tools.spec.ts:30`, `tests/unit/basics.test.ts:154` |
| AC56 | The file in tool 1 never leaves the browser. | `tests/e2e/tools.spec.ts:5` |
| AC57 | Every mail in the "tips off" rows has a one-click unsubscribe that works. | `tests/server/more.test.ts:177` |
| AC58 | A voter gets no mail except the code and one second look. | `tests/server/jobs.test.ts:115` |
| AC59 | A report reaches the publisher and us; the publisher can take a nominee off, which is recorded without a… | `tests/server/names.test.ts:106` |
| AC60 | Money lines that are switched off or missing are said to be so. | `tests/server/more.test.ts:84` |
| AC61 | A category under 20 counted voters shows no numbers. | `tests/server/count.test.ts:77` |
| AC62 | No screen, export or answer of the server tells staff what a voter picked, or who is ahead before the… | `tests/server/count.test.ts:206` |
| AC63 | Over 40 invented ballots where a patient crowd of 60 wins a category, at least 36 show it; over 40 honest… | `tests/unit/checks.test.ts:69`, `tests/unit/checks.test.ts:85` |
| AC64 | Deleting the account removes ballots, voters and records; public pages then say "Removed by the publisher"… | `tests/server/accounts.test.ts:75` |
| AC65 | One test per row: it is sent at its moment, once, and not when the last column says so. | `tests/server/jobs.test.ts:28`, `tests/server/jobs.test.ts:55`, `tests/server/jobs.test.ts:84`, `tests/server/jobs.test.ts:95`, `tests/server/jobs.test.ts:115` |
| AC66 | Twenty votes a second for five minutes, none lost, 95% under one second. Static public pages; checks run… | `scripts/load.ts:1` |
| AC67 | After "finish the count" the server refuses any change to voters, nominees and paper votes. | `tests/server/more.test.ts:95` |
| AC68 | Set-aside voters do not use up the limit: 5,000 false voters in a test leave it unchanged. | `tests/server/more.test.ts:163` |
| AC69 | One press draws voters by lot until up to 150 of every first place are among them, with the same chance… | `tests/server/count.test.ts:320`, `tests/server/count.test.ts:358`, `tests/server/count.test.ts:382` |
| AC70 | Every business stands once, with its categories, what it bought before, phone, state and note as the… | `tests/e2e/sales.spec.ts:11`, `tests/server/sales.test.ts:59`, `tests/server/sales.test.ts:78` |
| AC71 | On sale only once winners are public, only for a name with a place, and never counted as "had bought… | `tests/server/sales.test.ts:94` |
| AC72 | Before voting opens the desk asks "Is this the same business?" for names that look alike ("Joe's", "Joe's… | `tests/e2e/sales.spec.ts:37`, `tests/server/sales.test.ts:115` |
| AC73 | The owner pastes winners a paper has published and gets a link. Whoever has the link sees the list, can… | `tests/e2e/sales.spec.ts:61`, `tests/server/sales.test.ts:138`, `tests/server/sales.test.ts:161` |
