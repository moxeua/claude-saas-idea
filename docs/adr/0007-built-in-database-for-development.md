# 7. PGlite for development and tests, real Postgres in CI

**Decision:** without `DATABASE_URL` the app opens a Postgres inside the process. The same server tests run a second time in CI against a real server, as a user that is not a superuser.

**Why:** nothing to install, a clean database per test file, and the same SQL, policies and triggers.

**Learned on 2026-12-24:** the two differ where it hurts. A date in a hand-written query worked inside and failed on the real server, silently, because mail is sent after the answer. Now any error the app reports by itself fails the server test that caused it.
