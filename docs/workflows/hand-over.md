# Workflow: a ballot prepared for a paper

- **Trigger:** the owner pastes winners that a paper has published on `/admin/ready`
- **Code:** `src/server/services/ready.ts`, `src/app/ready/`, `src/components/desk/ready.tsx`
- **Why:** an editor who opens a link and sees their own categories understands the product in a minute. Nothing is sent by the app: the owner writes to the paper by hand.

```
prepared ─link opened─> seen ─"Take it over"─> sign up ─> start screen, filled in ─> their ballot
     ├─ "Delete this page now", by anyone with the link ─> gone
     └─ 60 days ─> gone
```

- The link holds a 192-bit secret. It is shown to the owner once; the database has its hash.
- The page says where the list comes from, that the paper has not ordered anything, and how to delete it. It is `noindex`, and not in the site map.
- What is stored: names of businesses, categories, the paper, the town, the address of the page they came from. No person's data.
- "Take it over" puts the list into the reader's own browser. The account gets it on the start screen, where it can be changed or refused.

| Can fail | What happens |
|---|---|
| The link is passed on | Whoever has it sees names the paper printed, and can delete the copy. They cannot reach an account |
| Somebody guesses links | 192 bits, and a limit per connection |
| The paper never answers | The page goes after 60 days |

**Tests:** `tests/server/sales.test.ts` (AC73), `tests/e2e/sales.spec.ts` (AC73).
