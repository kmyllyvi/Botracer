# Playbook: triggered fix

An error in production shouldn't wait for someone to open a session. Triage already turns each new
error into an `E-` item the loop takes first; this part starts that session from git, on the
server, and hands the result to a person as a pull request. **It never merges.**

## How it runs
- **What starts it** (`.github/workflows/autofix.yml`): a push to the base that changes
  `backlog.md`, the hourly schedule (triage reads the error tracker), a tracker webhook sent as a
  `repository_dispatch` of type `error-reported`, or *Run workflow* by hand. One run at a time.
- **What it does** (`harness/bin/autofix.mjs --run`):
  1. Stops at once if `paused` is true in `harness/autofix.json` or `harness/autonomy.json`, or if
     this month's loop spend has reached `monthlyCapUsd`.
  2. Runs triage on a fresh branch, so a new error is filed first.
  3. Takes the first open `E-` item whose **who** is *a session*, with no **parked** or **no-fly**
     line and no `fix/<id>` branch on the remote yet.
  4. Runs the install's own loop for that one item on `fix/<id>` (`LOOP_BASE`, `LOOP_ONLY`): a test
     that reproduces it and fails first, then the fix, the gates, the guard and the review. The
     loop's rules are unchanged; it lands on `fix/<id>`, not on the base. It gets 90 minutes of agent time
     (`LOOP_ITEM_MINUTES`), or `harness/autonomy.json` → `caps.minutesPerItem` if that is lower, and parks when they
     are used up, before the CI job's own limit (120 minutes) would kill it.
  5. Pushes `fix/<id>` and opens a pull request with the loop's report: attempts, minutes, spend,
     review findings. A parked item opens one too, with the reason.
- `node harness/bin/autofix.mjs` with no flag is a dry run: what it would take, what it skips and
  why, and the month's spend. It changes nothing.

## What a person does
- **Read the pull request, then merge it or close it.** Merging is the approval; the item is
  marked done (or parked) in the backlog by the same merge.
- **A parked pull request**: re-scope the item, fix it by hand, or delete the parked line. Merging
  it records the park, so the same error isn't retried every hour.
- **Errors filed for a person** (no-fly: payments, login, migrations…): triage files them with
  **who** *you*, and autofix opens a pull request that only adds them to the backlog.
- **Stop it**: `paused: true` in `harness/autofix.json` (this part only) or in
  `harness/autonomy.json` (the loop everywhere). Disabling the workflow in GitHub works too.

## Settings (`harness/autofix.json`)
`base`, `remote`, `backlog`, `triage` (the command run first; `""` skips it), `loop` (the install's
loop, run with `--once`), `pr` (`gh`, or `none` to push the branch only), `monthlyCapUsd`,
`paused`. The spend is read from the loop's own commits (`spend: $…`) on every branch, so it
survives CI's throw-away runners. When the agent doesn't report its cost, the cap can't see it:
the workflow's `timeout-minutes` and the loop's caps are then the only bound, and the dashboard
says *spend: not reported*.

## Secrets (names only, set by a person in the repository's settings)
- the agent's key (`ANTHROPIC_API_KEY` for Claude Code), and the tracker's read token (G12);
- `AUTOFIX_TOKEN`: a fine-grained token or GitHub App token with *contents* and *pull requests*
  write. Without it the pull request is opened with the default token, and GitHub starts no CI
  on it, so the gates aren't re-run there: a *Finish setup* item until it is set.

## Never
- Never let it merge, push to the base, or approve its own pull request.
- Never raise the cap, loosen the guard, or take a no-fly item to get a fix through. A person
  does those.
