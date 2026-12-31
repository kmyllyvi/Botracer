# Playbook: test-failure triage

Every red or timed-out test becomes one backlog item, and every item ends as either a product
bug fixed or a broken test fixed. A red never sits there unexplained.

## File the reds
- After a test run that writes results (JUnit XML or `node --test` TAP; the folder is
  `harness/qa.json` → `testtriage.results`): `node harness/bin/testtriage.mjs` shows the new
  failures, `--write` files each under `# Harden` as `T-<key>`. A key already in the backlog is
  skipped, so running it after every run is safe. At most `maxPerRun` are filed per run.

## Work one item
Read the failure, the test and the code the test covers. Then decide, and write the decision
and the reason on the item:
- **Product bug**: the test is right and the product is wrong. Keep the test as it is. Fix the
  product; the item is done when that test passes and the gates are green.
- **Broken test**: the product is right and the test is wrong (a stale selector, a changed
  contract the owner confirmed, a timing assumption). Fix the test. Merge only after the **same
  run** is green again; a fix merged on a red re-run is not a fix.
- **Can't tell**: say what would tell, and leave it for a person.

Never delete a failing test, skip it, or widen what it accepts just to get green. A timeout is a
failure: it is a slow product or a slow test, and the item says which.
