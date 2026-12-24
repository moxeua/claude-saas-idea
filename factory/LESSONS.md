# Factory lessons

Read at the start of every stage. The template's lessons (repo `moxeua/ideas`, `factory/LESSONS.md`) apply too.

- 2026-12-23 [S1] Two ideas were dropped by the owner after they were described: one because "AI can do this easily now", one because it was not related to marketing. → State the four owner filters at the top of the discovery file and test every idea against them before scoring.
- 2026-12-23 [S1] Jargon ("leads") lost the owner. → Explain an idea with one concrete story: who, what goes wrong, what the product does.
- 2026-12-23 [S1] The build container can reach GitHub and package registries only. → Anything that needs the open internet runs as a GitHub Actions job that judges itself and prints a table.
- 2026-12-23 [S1] A discovery file lost 45 points for claims without a segment, no named first-session moment, no verbatim quotes and no terms column. → Check the reviewer's scale line by line before asking for a review.
- 2026-12-23 [S1] The script reported nothing in its first real test although every form worked: one letter meant two things in the message. → Give each field in a wire format its own name and check it with a schema on both sides.
- 2026-12-23 [S1] Job logs on GitHub can be read with `gh api repos/.../actions/jobs/ID/logs` once the job has ended; artifacts cannot.
- 2026-12-23 [S1] "Nobody shows false votes" was wrong: one rival's help pages describe exactly that. → Read each rival's help centre before writing "nobody".
- 2026-12-23 [S1] A reader tuned on eight pages did 100% on them and 67% and 50% on the next two sets. → Only a first meeting with unseen inputs counts; keep a fresh set for the last run.
- 2026-12-23 [S1] The simulated cheat was caught by the very slips the author had written into it. → For every simulated opponent, add one with all slips removed, and publish that number beside the good one.
- 2026-12-23 [S1] The evidence was about a different complaint than the one the product answered. → Read what customers defend themselves against, word for word, and make that the promise.
- 2026-12-23 [S1] A number that sounded like the answer measured something narrower than the question. → For each number shown to the public, write next to it who recorded it and what it leaves out.
- 2026-12-24 [S6] Mail never left on a real Postgres although 133 tests were green: the failure happened after the answer and was only written to the log. → In server tests, any error the app reports by itself fails the test that caused it.
- 2026-12-24 [S6] The load test found that fault, not the tests. → Run the load test on the real database as soon as the core works, not at the end.
- 2026-12-24 [S6] After a restart the old server still held the port, and three runs measured the old build. → Start servers directly (not through npx), keep the pid of the real process, and check the build before trusting a run.
- 2026-12-24 [S7] Writing the documents found a promise the code did not keep (failed jobs on the owner's desk) although a test named the criterion. → A test that names a criterion proves only what it checks; read both side by side once.
- 2026-12-24 [S7] A number that made the product look safe came from an opponent who was in a hurry. A slower one passed everything. → For every simulated opponent, change one habit at a time (speed, number, answer rate) and publish the worst.
- 2026-12-24 [S7] The example meant to show honesty made the customer look guilty. → Read each sample page as the angriest person who will open it.
- 2026-12-24 [S7] The product answered the editor; the person who signs sells ads. → Name the buyer, the user and the payer apart in S2, and give each a reason on the first screen.
- 2026-12-24 [S7] Security review by a fresh reader found a critical hole in a page with 100% of its criteria tested. → Tests prove what was thought of; a reviewer with the task "make the wrong name win" finds the rest. Do both.
- 2026-12-24 [S7] The first security review guarded against outsiders. The second one played the customer's own staff and found six more holes in the central promise. → Write down who would like to break the promise, the customer included, and give each a review of their own.
- 2026-12-24 [S7] A reader that shows what it understood still hides what it did not. → Every import names the lines it left out, and a test checks that no word goes missing.
- 2026-12-24 [S7] The fix of round two opened the hole of round three: the question to the voters told staff, by who got a mail and how many, what the page hid. → After each fix, ask what the new message, number or button tells the person it was meant to stop.
- 2026-12-24 [S7] Small ballots broke rules that held for big ones. → Try every privacy rule with one, two and five people.
- 2026-12-24 [S7] A list pasted from Word looks like text to us and like something else to the clipboard. → Test imports with the raw HTML a program puts on the clipboard, not with what the screen shows.
