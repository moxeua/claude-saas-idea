# 6. Our own sign-in for publishers

**Decision:** address and password (scrypt), sessions in the database, links by mail. No outside identity service.

**Why:** a handful of screens, the same mail queue, no second user table, and it runs offline in tests.

**Costs us:** we answer for it. Limits, equal answers for unknown addresses, single-use links and "sign out everywhere" are each tested. No second factor yet.
