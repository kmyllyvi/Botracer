# Playbook: run agents (watchers)

Four watchers look at the live system on a clock. Each reads, compares with a threshold, and files
an item for a person when the threshold is crossed. **A watcher never acts**: it never changes code,
settings, keys, models or schedules, and it never commits, deploys or restarts anything. A person, or
a session working a confirmed item, does that. `runagents.mjs` refuses a watcher whose section below
tells it to change something.

## How a watcher run goes
1. The schedule runs `node harness/bin/runagents.mjs --due` (hourly is enough). It prints the
   watchers that are due, each by its `everyHours` in `harness/ops.json` → `runagents.watchers`.
2. For each one due, an agent session follows that watcher's section below, reading only.
3. Each finding over its threshold: `node harness/bin/runagents.mjs --file <watcher> "<title>"
   "<what it saw, with the numbers>" --write`. One finding is one item under *Harden*, for a person
   (*who: you*); the same title is not filed twice.
4. The run ends with `node harness/bin/runagents.mjs --record <watcher> <done|parked|stalled|failed>
   "<why>"`, adding `--claim "filed as W-…"` for each item filed. The watchdog checks the claims and
   catches a watcher that goes quiet.
5. Nothing over a threshold: record `done` with "nothing over threshold" and file nothing.

## Cost watcher (`cost`)
- **Reads**: the cost lines in the run log (type `cost`), the provider's usage page or export
  where `harness/connections.json` names one, and the budget the owner wrote in `harness/ops.json`.
- **Files when**: yesterday's spend is more than twice the daily average of the last 14 days, or
  the month so far is on course to pass the budget, or a model call ran with no cost line at all.
- **Files**: "Spend rose: <where>", with the two figures, the step that grew and the days compared.

## Connection health watcher (`connections`)
- **Reads**: the output of `node harness/bin/doctor.mjs` (a dry run), and its last lines of type
  `doctor` and `canary` in the run log.
- **Files when**: a connection fails two runs in a row, its canary has not passed in 7 days, or a
  secret it names is missing from the environment.
- **Files**: "<connection> is failing", with what failed, since when, and who its owner is. Asking
  the owner to renew a secret is the item; the watcher never handles one.

## Model-upgrade tester (`models`)
- **Reads**: the model each step uses (`src/model/` and `RUNBOOK.md`), the provider's model list,
  and the confirmed cases in `harness/cases/`.
- **Files when**: a newer model of the same family is listed. It then runs the confirmed cases
  against that newer model in a throw-away copy, the way the replay runs them, and compares with the
  current model.
- **Files**: "Newer model <name>: <n> of <m> cases pass (current: <k> of <m>)", with the cost per
  case for both. Whether to move is the owner's decision; it never switches the model in use.

## Improvement proposer (`improve`)
- **Reads**: the last week of the run log (alerts, stalled or failed runs, slow steps), the weekly
  report, and open *Harden* items, so it does not repeat one.
- **Files when**: the same fault shows three times in a week, or a step is slower than it was a
  month ago by half again.
- **Files**: at most one proposal a week: "Proposal: <what>", with the evidence and the smallest
  change that would help, written as a backlog item for a person to confirm.
