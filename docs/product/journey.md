# The journeys

One row per step. "Test" is the browser test in `tests/e2e` that walks it, or the server test where no screen is involved. Event names are what the owner's desk counts.

## The publisher

| Step | Screen | Event | Test |
|---|---|---|---|
| Arrives | `/` or a tool or somebody's count page | `page_seen` | reading |
| Tries a tool | `/tools/check`, `/categories`, `/rules`, `/poster` | `tool_used` | tools |
| Signs up | `/signup` | `signed_up` | publisher |
| Confirms the address | link in the mail | `address_confirmed` | publisher |
| Or comes by a link to a ballot we prepared | `/ready/<token>`: their own winners of last year, "Take it over" | `ready_opened`, `ready_taken` | sales |
| Makes a ballot | `/app/start`: paper, place, then ready set, paste, or empty | `ballot_created` | publisher |
| **Sees it full of voters** | practice run: invented voters, the cheats found and those missed, the finished count page | `practice_run` | publisher |
| Sets dates and rules | `Rules` | | publisher |
| Goes public | `Share` | `ballot_published` | publisher |
| Tidies the names after nominations | `Names` | | publisher, names (server) |
| Watches without seeing who is ahead | `Overview`, `Voters` | `voters_25` | publisher |
| Says who advertises | `Advertisers`: paste the list, answer "Is this the same business?" | | sales |
| Sells | `Selling`, `Businesses`, `Call list`, the printed price list | `order_paid` | count, sales |
| Settles | `Count`: held voters, rises, second look, one question to the voters of every first place | `second_look` | count |
| Finishes, reads the standings, publishes | `Count`, `Winners` | `winners_published` | count |
| Sells packages to winners | `Selling`, after the winners are public | `order_paid` | sales (server) |
| Pays | `/app/settings/billing`, Paddle's checkout | `checkout_opened`, `plan_started` | billing (server). The real checkout is **not** tested: there is no Paddle account yet |
| Runs it again next year | `Run it again` | `ballot_repeated` | more (server) |
| Leaves | billing, or delete the account | `plan_cancelled` | billing, accounts (server) |

## The reader

| Step | What they see | Test |
|---|---|---|
| Opens the ballot from a poster or the paper's site | No account, no banner. Dates, groups, names in their own random order | voter.mobile, embed |
| Picks | The rosette at the foot fills, one pleat per category. Survives a reload | voter.mobile |
| Gives an address, gets a code | The code is in the subject line and fills itself on phones | voter.mobile |
| Types it | "Your ballot is in", with a receipt | voter.mobile |
| Comes back | Known on this browser. May change until closing, or vote again tomorrow on a daily ballot | voter.mobile, voting (server) |
| Asks about their vote | Receipt number on the count page: received, counted, held, not counted | voter.mobile, count (server) |
| Gets "Did you vote?" | Two buttons, no sign-in | count |

## The shop

| Step | What they see | Test |
|---|---|---|
| Finds its page | "Is this your business?" | count |
| Confirms its address | One button, so a mail scanner cannot do it | count |
| Is accepted by the paper | Its own page by a secret link: poster, pictures, bigger entry | count |
| Orders and pays the paper | The paper's own payment link; we never touch the money | count, selling (server) |
| Wins | A badge that links to the winners page | more (server) |

## The owner

`/admin`, only for addresses in `ADMIN_EMAILS`; everyone else gets "not found". Steps of the path with their counts, publishers, ballots, reports, mail that waits, messages. Test: accounts and more (server), reading.
