# 1. One app and one Postgres, no queue

**Decision:** mail, jobs, limits and caches live in Postgres and in one scheduled call. The template of this factory suggests Supabase Auth, Inngest and Sentry; none is used.

**Why:** one person runs it. Each service is one more account, key, price and failure. The work here is small: a mail per vote and a look at each ballot every ten minutes. Postgres locks and `skip locked` do what a queue would.

**Costs us:** a job that takes more than five minutes would need to be split. Judging 95,000 voters takes about two seconds, so that is far away.

**Would change it:** more than about twenty votes a second for hours, or work that has to wait days between steps.
