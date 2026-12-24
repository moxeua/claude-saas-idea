# 4. A chained record in Postgres, with marks on readers' receipts

**Decision:** each staff change is a line with the hash of the line before. A trigger refuses changes. Every receipt shows the newest mark. No blockchain, no notary, no outside time stamp.

**Why:** a chain alone can be rebuilt by whoever holds the database. Thousands of receipts outside hold older marks, so a rebuilt chain no longer fits them. That is enough for a town's quarrel and costs nothing.

**Does not protect against:** us inventing voters. The method page says so.
