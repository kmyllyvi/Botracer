# Playbook: evidence report

Once a month, one page that says what changed: last month against the month before, for what the
work cost, what broke, how much a person had to do, what the checks caught and what got past them.

## Running it
- `node harness/bin/evidence.mjs` on the first days of a month reports the month that just ended
  against the one before; `--month YYYY-MM` picks another. It writes
  `harness/dashboard/evidence-YYYY-MM.md` and prints it. Run it from a monthly schedule.
- `node harness/bin/evidence.mjs --fresh` says how old the newest report is (the KPI: is the
  evidence current?) and is red past 31 days or with none.

## Reading it
- Every measure names where it came from: the run log, git history, the backlog, the status ledger.
- **Not measured** means nothing records that thing yet, never that it was zero. The source column
  says what would measure it. Bypasses and false positives need a line in the run log when they
  happen; manual effort needs approvals recorded (`earned.mjs --record`).
- Before you show it to anyone, check every number against its source. A number you can't trace
  doesn't go in front of a client.
