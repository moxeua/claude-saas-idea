# Fairest: customer audit 1 (2026-12-24)

Tested through the browser only (headless Chromium: desktop 1440, Pixel 7, 360 px) on http://localhost:3410, with a short HTTPS check on https://localhost:3411. Screenshots are in `/tmp/qa/shots/` (temporary folder, copy what you want to keep).

**Counts: critical 0, high 3, medium 8, low 8.**

## High

**H1. A double-click on "Cast my ballot" on desktop throws the reader onto the privacy notice.**
- Steps: desktop, open an open ballot, pick enough names, double-click "Cast my ballot" (tried with 80, 200 and 350 ms between clicks, and on two ballots).
- Saw: the first click shows "Where should the code go?", the second lands on the footer link "What we store about voters", so the reader ends on `/privacy#voters`. Also happened once on the Pixel 7 size with a simulated double-click; taps at the same spot did not reproduce it.
- Expected: the reader stays on the email step. Browser Back does return with the choices kept, but a reader may think the vote is done or lost.
- Shot: `dblclick-privacy.png`, `48-dblclick-privacy.png`

**H2. A Free publisher with more than 250 voters cannot publish winners and cannot buy the plan that would let them.** (Read from the site's own text; not reproduced with 251 voters.)
- Steps: `/pricing` and Settings, Plan and payment.
- Saw: "To publish the winners you need the plan that covers the voters you had" and "Paid plans are not on sale yet". Free takes new voters up to 1,000. The only way out offered is "write to us".
- Expected: either a plan can be bought, or the ballot says before going public what happens above 250 while nothing is on sale.
- Note: `factory/02-product.md` section 4 intends the publish gate; the dead end comes from plans not being on sale.
- Shot: `59-billing.png`, `02-pricing.png`

**H3. The privacy notice voters are sent to is an unfinished draft.**
- Steps: any ballot, "What we store about voters".
- Saw: "Draft", "Name of the operator, to be added", "Address, to be added", "Until then the service is a preview". Ballots collect email addresses meanwhile.
- Expected before launch: operator name and address. Probably already known to the owner.
- Shot: `48-dblclick-privacy.png`

## Medium

**M1. Receipt page states the wrong number of categories after voting from a second device.**
- Steps: vote in 8 categories on a phone; on a desktop (fresh browser) pick 5 others, same mailbox (`+x` alias also tried), confirm.
- Saw: "You voted in 5 categories". The count page then says 13 votes, and the first device shows 13 filled.
- Expected: 13, or say "5 added or changed". Shot: `41-other-device.png`

**M2. After confirming by the mail link, the original tab says the code is too old.**
- Steps: ask for a code, press "Or count my vote from here" on another device, then type the code in the first tab.
- Saw: "This code is too old. Ask for a new one." The vote is already in.
- Expected: "Your vote is in". Shot: `code-too-old.png`

**M3. A reload on the code step loses the step.**
- Steps: ask for a code, reload (phones often do this after switching to the mail app).
- Saw: back on the ballot with choices kept, no code box. "Cast my ballot" again asks for the email with an empty field and sends another mail.
- Expected: the code box returns. Shot: `36-code-reload.png`

**M4. Publisher's funnel disagrees with the voter count.**
- Steps: two real voters, one of whom confirmed or saved several times; open the ballot overview.
- Saw: "2 voters" above "Code sent 5, Ballots confirmed 5".
- Expected: the funnel counts people, or is labelled as counting confirmations. Shot: `50-dashboard.png`

**M5. The account is named after the person, not the paper.**
- Steps: sign up, finish onboarding, or invite a colleague from the demo account.
- Saw: invite mail says "Imogen Vance invited you to Imogen Vance", page "Join Imogen Vance". An invited editor or seller sees "Imogen Vance" top right, as if signed in as the owner (their own name is inside the menu).
- Expected: the paper's name (The Quillhaven Courier). Shot: `80-editor-menu.png`, mail `.data/e2e-mail/1798076332664000-invite-qa-editor@example.com.html`

**M6. "Last year's list" paste rejects common shapes, although the page offers "a document or a spreadsheet".**
- Steps: new ballot, paste each of these.
- Rejected ("We could not find categories in this text"): tab-separated spreadsheet rows (`Bakery<TAB>Mill<TAB>Fox`), still rejected after typing "Bakery" as the example; a plain list of category names; `Best Bakery` / `Winner: Shop A` blocks (these work only after typing an example); 200 lines `Category 1` ... `Category 200`.
- Worked: `Gold:/Silver:`, `1./2./3.`, `Category - Name`, `Category: Name`, and 200 word-named lines.
- Shot: `84-paste.png`, `83-paste-read.png`

**M7. "Every vote, for checking" download shows every day as 2000-01-01.**
- Steps: demo, a finished ballot, download the votes file.
- Saw: column "Day" is `2000-01-01` on all rows (both demo ballots). This looks like a placeholder for once-only ballots.
- Expected: the real day, or no Day column. Evidence: `/tmp/qa/votes-export.csv`

**M8. Closing times shown to readers and shops have no time zone.**
- Steps: any ballot, receipt, winners page, shop reservation.
- Saw: "Vote until January 31, 2027 at 10:00 AM". The publisher's rules page does name the zone; readers never see it. Onboarding also left "UTC" selected after choosing California (it followed my browser).
- Expected: "10:00 AM Eastern" or similar. Shot: `31-reader-pixel.png`, `c1.png`

Related, not counted: the home page offers selling ("from $39 a month", "You keep $5,800") without saying plans are not on sale; a new publisher meets "Selling starts with the Town plan" with nothing to buy (`58-selling.png`). Pricing does disclose it.

## Low

- L1. Losing signal on "Send my code" or "Save" replaces the whole ballot with "Something went wrong on our side". "Try again" keeps the choices. `offline.png`
- L2. Poll with two identical answers says "Give at least two answers" instead of "these two are the same".
- L3. Grammar: "1 rise stay undecided" (finish dialog), "40 votes where 1 were usual" and "If the 1 ballots that should not count" (check-a-ballot).
- L4. Sample ballot and home poster show voting open until October 19, 2026, which is past. `f-sample.png`
- L5. A claimed shop page still offers "Is this your business?" (a second claim is correctly refused).
- L6. Shop uploads a broken or 8 MB picture: "could not be read" and "Saved." appear together.
- L7. A shop of a Free publisher reads "Readers see these once you have a bigger entry", which nobody can buy there. `60-shoppage.png`
- L8. No "sign out everywhere" control (`factory/02-product.md` AC47 lists it). Changing the password does sign out other devices. `85-account.png`

## Worked

- Signup validation and weak password, mail confirmation, two-step onboarding, practice run (about 10 s, one click), second look, finish, publish.
- Draft and practice pages are hidden from outsiders. Past, reversed and over-90-day dates refused. Closing date cannot move earlier. Only spelling fixes after voting opens; removals need a reason and go on the record.
- Reader: minimum categories, throwaway address refused, wrong and old codes refused, `+` alias counted as the same person, two tabs, used mail link, receipt and record-mark checks, "Not you?".
- Nominations with approval; polls; slow network shows "Checking" and disables the button.
- Held voters, rise with "did you vote?" mails (446), set aside, winners, spreadsheet, print text. Sums on count pages agree; home numbers match the sample count page.
- Shop: claim, approval, no poster before approval, unpaid text stays off the ballot, `javascript:` link refused, HTML escaped, reservation.
- Roles: seller kept to shops and selling, voter exports refused; another account could not read demo ballots or exports.
- Password change and reset (link single use), account download, account deletion ("Removed by the publisher"), wrong confirmation name refused.
- Support form, check-a-ballot tool, long names, emoji, Arabic text, apostrophes.
- axe: no serious or critical findings on 26 pages. No sideways scroll at 360 px on the pages tried. HTTPS sets HSTS, CSP and a Secure, HttpOnly, Lax `__Host-` cookie.

## Not run

- Upgrade, pay, cancel and win-back: no payment provider on this server. Stripe payment links, refunds.
- PostHog and Sentry events: not observable. Real mail delivery.
- Voter limits at 250 and 1,000, rate limits, the 10-codes cap, once-a-day voting across days, paper vote totals, a ballot moving through its phases by the calendar.
- The embed snippet on an outside site, printed or PDF layout, the social pictures, badge display, newsletter export contents, voter erasure, removing a colleague, the guides' text, Safari and Firefox.
- No Playwright tests were added: this task allowed no change in the app folder beyond this report.
