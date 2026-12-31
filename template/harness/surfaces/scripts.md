# Surface: scripts

For work that runs as scripts (a nightly export, a data fix, a report someone runs on Mondays)
rather than as a product in a repository. The discipline lands as a **wrapper**: every run goes
through it, so every run is logged with its outcome, and a script that fails or stops running is
seen.

## Set up
- List each script as a step in `harness/surfaces.json`:
  `{ "name": "Exports", "kind": "scripts", "steps": [{ "name": "nightly export", "command": "bash scripts/export.sh", "everyHours": 24 }] }`.
- Change the scheduler (cron, CI schedule, Task Scheduler) to call the wrapper instead of the
  script: `node harness/bin/surfaces.mjs --run "nightly export"`. It runs the step's command, passes
  its output through, exits with the script's own code, and logs the run.
- A script someone runs by hand goes through the same line.

## What is checked
`node harness/bin/surfaces.mjs` (on the pulse schedule) is red when a step never ran through the
wrapper, when its last run failed, or when it last ran longer ago than `everyHours`. Runs are the
watchdog's own run lines (`script-<step>`), so the watchdog can also alert when one goes quiet:
add it to `harness/qa.json` → `watchdog.helpers`.

## Never
The wrapper never retries, edits or skips a script. A failure is logged and shown; a person decides.
