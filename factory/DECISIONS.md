# Decisions

| Date | Decision | Why | By |
|---|---|---|---|
| 2026-12-23 | Drop Passmuster (lead checking) | An AI assistant can do it easily | Owner |
| 2026-12-23 | Drop the watched file inbox | Owner wants something related to marketing | Owner |
| 2026-12-23 | Owner filters: AI cannot easily do it; people already pay for it; market not yet saturated; related to marketing | His messages of 2026-12-23 | Owner |
| 2026-12-23 | Do not build brand-bidding monitoring, although its economics looked best | It needs Google result pages collected against Google's terms, which the owner's rules forbid | Claude |
| 2026-12-23 | Drop the ad-tag watcher | An independent reviewer scored it 55 of 100 (bar 80): no proof that small agencies pay for it, no strong first session | Claude |
| 2026-12-23 | Go with the closed loop: tell ad platforms which form fills became customers, with a receipt per deal | Several products and freelancers are paid for it today, the feasibility tests pass, complaints from this autumn describe exactly the missing receipt. Owner has a card to say no; work goes on meanwhile | Claude, owner informed |
| 2026-12-23 | LinkedIn: files only at launch, no direct sending | LinkedIn describes the self-made key as for an advertiser's own integration and does not say a tool may hold it | Claude |
| 2026-12-23 | Name: Wonhalf | clickstub.com is for sale by a reseller; whichhalf.com is taken; wonhalf.com was unregistered on 2026-12-23 and no product of that name was found | Claude |
| 2026-12-23 | Drop the closed loop (Wonhalf) | The owner turned it down ("something else"); an independent reviewer had given it 62.5 of 100 | Owner |
| 2026-12-23 | Claude chooses the next idea alone, researches as deeply as it likes, and finishes everything without waiting | The owner's messages of 22:37 and 22:38 UTC | Owner |
| 2026-12-23 | Go with "best of" votes for local publishers | Largest verified spend per customer of the eight fields compared; the vote must be run, not written, so an assistant cannot replace it; the nominated businesses spread it. Lost: newsletter sponsorship tools, ad mock-up approval, add-to-calendar, countdown timers, backlink monitors, event advocacy, sample tracking, referral programmes (crowded, or owned by a platform) | Claude |
| 2026-12-23 | Working name Fairest | "Best of" and fair in one word. fairestof.com and fairestvote.com were unregistered on 2026-12-23. "FairVotes" runs company meetings votes: a near name, noted as a risk | Claude |
| 2026-12-23 | Reading pasted winners is a helper with a preview, not the only way in | It reached 73% on the last unseen pages, below the 80% bar | Claude |
| 2026-12-23 | Never say "fraud-proof"; nothing is deleted; a person decides | In simulation a quarter of the most careful bought votes got through | Claude |
| 2026-12-23 | The promise moves from "we catch bought votes" to "the ballot that comes with the proof": a public count page with the rules, paid entries marked, staff changes with reasons, votes counted and not counted, and how many winners bought something | First review: 58 of 100. The pages used as evidence answer "you have to advertise to win", not "votes were bought". Nine publishers defend themselves against exactly that | Claude |
| 2026-12-23 | Add rises and second looks | The reviewer showed that a seller without slips passes every check | Claude |
| 2026-12-23 | First paid plan at $39 with selling included | VoterFly's middle plan costs $39 and sells sponsors; bigger entries cost $129 there | Claude |
| 2026-12-23 | Leave S1 at 64 of 100 after two reviews and go on | The open points need talks with publishers, which need the owner's yes; the owner asked for the work to be finished without him. The final report says so | Claude, on the owner's instruction |
| 2026-12-23 | The money lines have two sources, each marked: bought on this ballot (recorded by Fairest) and advertisers of the past year (declared by the publisher, locked before voting) | Second review: critics mean advertising in the paper, not only on the ballot | Claude |
| 2026-12-24 | Our own sign-in, mail queue and jobs instead of Supabase Auth, Inngest and Sentry | One app and one Postgres are easier for one person to run ([ADR 1](../docs/adr/0001-one-app-one-database.md)) | Claude |
| 2026-12-24 | No sign-in with Google or Facebook, no text messages, no mail campaigns, no own domain, no contests or prize draws at launch | Each needs keys, approvals or money from the owner, or is another product. Listed in the final report for him to overrule | Claude |
| 2026-12-24 | Servers in Washington, D.C. | The first customers are American papers | Claude |
| 2026-12-24 | A daily ballot has no total limit of codes per mailbox, only five a day | A browser that forgets needs a new code each day | Claude |
| 2026-12-24 | No hosting project created | It needs terms accepted and secrets typed, which only the owner can do | Claude |
| 2026-12-24 | Ask the voters of every first place once, after closing | A slow seller passed every check. In simulation the question found 27 of 28 ([ADR 8](../docs/adr/0008-ask-the-first-places.md)) | Claude |
| 2026-12-24 | Tools for the person who sells ads: call list with phone and note, printed price list, packages for winners | The outside view: papers buy a way to sell ads, not an answer to critics | Claude |
| 2026-12-24 | A link that opens a ballot made from a paper's own published winners | The only free way in that shows the product in a minute. The owner writes the mail; the app sends nothing | Claude |
| 2026-12-24 | Whether the count page shows how many winners advertise is asked without a default, and similar names are a question | A default made papers say something they had not read ([ADR 9](../docs/adr/0009-similar-names-are-a-question.md)) | Claude |
| 2026-12-24 | The main sample shows a calm year; the year with a bought first place is a second sample | The first sample read like an exhibit against the publisher | Claude |
| 2026-12-24 | The export of all votes has sums, no line per voter | With lines, somebody who knew when a neighbor voted could find the vote | Claude |
| 2026-12-24 | While people vote, checks do not use which name a vote was for; the full comparison runs once at closing | Reasons on held votes told staff which names had crowds | Claude |
| 2026-12-24 | Answers to "Did you vote?" stay hidden for two days and are then fixed; what a second look set aside is final | With mailboxes of their own, staff could have watched the numbers move, and brought votes back | Claude |
| 2026-12-24 | The paper's country, state and time zone lock with the first vote | Changing them at closing would have made foreign votes look local | Claude |
| 2026-12-24 | The paste preview can be corrected and names every line it did not take | The second customer audit lost names without a word | Claude |
| 2026-12-24 | A look at a rise, and the closer look at a first place, ask everybody in the category | With only some asked, mailboxes on every name showed staff whose turn it was. Costs at most one more mail per voter | Claude |
| 2026-12-24 | Staff can set aside by hand at most a quarter of the voters the checks counted | Without a limit the few who are left are one reader's open ballot | Claude |
| 2026-12-24 | Paper votes that count are entered before the first places are asked | Moving them afterwards measured the size of any name | Claude |
| 2026-12-24 | Under 20 counted votes nobody gets numbers for a category, staff included | A number of one or two is a person | Claude |
| 2026-12-24 | Row level security on every table, also those only the server reads | On Supabase a web interface stands in front of the same tables | Claude |
| 2026-12-24 | Fairest is dropped, the code stays saved | The owner's message of 05:21 UTC, after the final report. No reason given | Owner |
| 2026-12-24 | Podcast ad checker, calendar marketing and competitor email archive are not built | The owner read the three short write-ups and turned all down: too ordinary, he wants more original ideas | Owner |
