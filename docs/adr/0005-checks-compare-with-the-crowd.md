# 5. Checks compare a voter with the rest of the ballot, and never delete

**Decision:** points per finding, two limits (35 held, 60 set aside), habits that only weigh when their voters crowd round one name. A person can overrule each verdict with a listed reason. Nothing is deleted.

**Why:** fixed rules punish the wrong people: relatives abroad, a care home behind one address, night nurses. In 224 simulated contests 0.2% of honest votes were set aside, 0.6% on the worst ballot.

**Known limit:** a seller with real phones, real mailboxes and patience is caught 0% of the time. Rises and second looks exist for that case: they make it visible and let the publisher ask. All numbers come from a simulation that we wrote; real ballots will differ.

**Numbers:** `npx tsx scripts/simulate.ts 56 41`, four seeds, merged by `scripts/measured.mjs`.
