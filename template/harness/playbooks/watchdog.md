# Playbook: watchdog

Watches the helpers themselves. A helper that goes quiet, a run that stops without saying how it
ended, or a claim like "filed as T-…" that isn't true reaches a person.

## Every helper run says how it ended
- At the start: `run=$(node harness/bin/watchdog.mjs --start <helper>)`.
- At the end, always, also when it gave up:
  `node harness/bin/watchdog.mjs --end <helper> "$run" <done|parked|stalled|failed> "<why>"`,
  with `--claim "filed as T-…"` for each item it says it filed.
- *done*: did what it came for. *parked*: needs a person, and says who. *stalled*: couldn't go
  on (a limit, a missing input). *failed*: an error. The reason is a few words a person can act on.

## The check
- `node harness/bin/watchdog.mjs` prints the faults; it alerts no one (a dry run).
- `node harness/bin/watchdog.mjs --alert` runs on a schedule (hourly) and alerts the owner's
  route (`ALERT_WEBHOOK`) once a day per fault; every alert is also logged, so the weekly report
  counts it.
- A fault is: a run with no named outcome and reason; a run that started more than
  `graceMinutes` (default 60) ago and never ended; a helper in `harness/qa.json` →
  `watchdog.helpers` quiet past its `everyHours`; a "filed as X" the backlog doesn't hold.

## When it alerts
Read the run's lines in the run log. Fix the cause, not the alert: a helper that went quiet is
restarted or its schedule fixed; a false claim is a bug in that helper and goes to the backlog.
