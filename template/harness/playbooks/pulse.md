# Playbook: pulse checks

Checks on a clock: is the product up, are certificates and keys about to expire, are backups
fresh, and does a backup really restore. Each fault reaches a person.

## What it checks (`harness/ops.json` → `pulse`)
- `up`: each address answers with the status it should (default 200). A timeout or a refused
  connection is *down*.
- `certs`: the TLS certificate on each host has more than `warnDays` (default 21) left.
- `keys`: each credential that expires, by name and **date**. Never the secret itself. When you
  renew one, write the new date here; that is how the check knows.
- `backups`: the newest backup is younger than `maxAgeHours` (default 26). A `dir` is looked in
  directly; a `command` prints the newest backup's time, for backups kept elsewhere.
- `restore`: a backup nobody restored is a guess. `command` restores the newest backup somewhere
  throw-away and exits 0 only if it really restored (rows read back, a page served). It must pass
  at least every `everyDays` (default 7).

## Running it
- `node harness/bin/pulse.mjs` prints the faults and alerts no one (a dry run).
- `node harness/bin/pulse.mjs --alert` runs hourly from a schedule and alerts the owner's route
  (`ALERT_WEBHOOK`) once a day per fault. Every check and alert is logged to the run log, so the
  weekly report counts them.
- `node harness/bin/pulse.mjs --restore` runs the restore test, weekly from a schedule, and logs
  how it went. A failed restore is red at once and stays an alert until one passes.
- No settings, or nothing listed, is red: an unchecked product isn't a healthy one.

## When it alerts
Fix the cause, not the alert. A down product goes to whoever runs it; a certificate or key gets
renewed and its new date written; a stale backup means the backup job stopped, so look at that job;
a failed restore is the worst of these: the backups may be useless, and it goes to the backlog as
a bug the same day.
