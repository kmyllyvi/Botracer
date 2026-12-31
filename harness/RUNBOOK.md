# Runbook

> Written by the installer (`plugin/v0/INSTALL.md`, level table `docs/LEVEL-TABLE.md`), attended,
> 2026-11-07, on branch `sprint/00`. A cold reader should be able to run the gates and switch the
> layer off from this file alone.

**Owner:** Kimmo. The PM and Reviewer agents decide and confirm cases and decisions (Q13, 2026-11-13; widened 2026-12-16: no human in the loop); Kimmo can overrule any of them.

# Finish setup

- [ ] **Make a red check able to stop a merge.** Today nothing does (Step 0): no branch
      protection, no CI. Options: branch protection on `develop` requiring a CI check (once CI
      exists; on a private repo this needs a paid GitHub plan), or a written rule that only Kimmo
      merges to `develop`, which loop dev mode already says. Who: Kimmo.
- [ ] **Put the Claude Code helpers in place.** The install can't write to `.claude/` (protected).
      Run: `cp -R harness/adapters/claude/. .claude/`. Who: Kimmo.
- [ ] **Add the private names only you know** to `private/harness-names.txt` (one per line;
      `re:` for a regex). The check refuses to pass without the file. Who: Kimmo.
- [ ] **Confirm Node on every other machine you commit from**, then switch the hook on there
      (below). Node v26.0.0 is on this one. Who: Kimmo.
- [ ] **CI on GitHub, later** (Step 0: "CI later"): a workflow running `check.mjs` and
      `tripwire.mjs` on push. Who: a session, once Kimmo says when.

## What to watch

- `node harness/bin/check.mjs` and `node harness/bin/tripwire.mjs`: both run on a push to `develop`,
  `main` or `master` (the pre-push hook) and on every PR into `develop` (`.github/workflows/gates.yml`).
  A `work/`, `fix/` or `sprint/` push runs only the private-names scan, plus the unit tests that touch the changed files (`harness/bin/push-tests.mjs`; Kimmo, 2026-12-26: "Yes, only tests for changed files") *(Kimmo, 2026-12-14)*; no longer
  on every commit either *(Kimmo, 2026-12-12)*. Red blocks the push or the check; tripwire warnings don't. Run them
  by hand any time.
- The dashboard, the team's view: `node harness/bin/measure.mjs && node harness/bin/dashboard.mjs`,
  then open `harness/dashboard/index.html` (or the `measure` helper). Two tabs: **Health** (the
  scorecard, modules, map, status rows) and **Sprint** (each sprint's goal, items, states and your
  part, read from `loop/sprints/NN/`, plus the backlog in plain words from `backlog.md` and
  `backlog.md`; data in `sprint.json`, from `sprint.mjs`) *(Q54)*.
- The weekly report, the business view: `node harness/bin/weekly.mjs` weekly, before the sprint
  review, then open `harness/dashboard/weekly.html`. Two tabs: **Weekly** (what went in, what
  moved, cost, alerts; data `weekly.json` from `report.mjs --json`) and **Anomalies** (the finder's
  proposals and your readings; data `anomalies.json` from `anomalies.mjs`). The Markdown version
  stays: `harness/bin/report.mjs --write`.
- The anomaly log, weak signals in how people work and how customers behave. `/anomaly-logger`
  writes raw sightings to `harness/sightings/` (no judgement); `/anomaly-finder` finds patterns
  (`harness/PATTERNS.md`) and shows the evidence; you write your own reading in
  `harness/ANOMALIES.md`. What the logger may read: `harness/anomaly-sources.json`. Weekly, and at
  sprint start and end. To try them in another repo: `node harness/bin/export-anomaly.mjs <repo>`
  (`plugin/anomaly/README.md`); in a repo with a past the logger reads it in dated slices. A warning, never a gate; at most 3 open watches.
- Mac notifications titled *Botracer: B2-sim*: a sim run that wasn't all green, or produced no
  result.
- `STATUS.md`: record a row after each backlog item, each lesson, and whenever you want a
  checkpoint: `node harness/bin/status.mjs --record "<what>"`.

## The gates

| Gate | Checks | Fails when |
|---|---|---|
| `check.mjs` | private names in tracked and staged files; the ratchet; replay | any of them is red |
| `tripwire.mjs` | row C (cases for the model calls), row D (accepted risks: warn), row G (running-software signs need a tested alert route), worst break per step | a block condition holds |
| `ratchet.mjs` | shellcheck on every `.sh` file, `node --check` on every `.mjs` file, against `harness/ratchet-baseline.json` (33 known findings frozen 2026-11-07) | a new finding appears |
| `replay.mjs` | each confirmed case's last sim result on the current installer revision | a case is red **on the current installer** |
| `guard.mjs --base <rev>` | a session or the loop deleting or weakening a test, an answer key or a confirmed case, writing a **confirmed** line, or touching a path `autonomy.json` → `guard.protect` names (none by default; harness changes are named on a `note` line, not refused) | any of those. Not in the hook (it needs a base) |
| `push-check.mjs` (pre-push hook) | private names in every pushed commit's message and added lines | a hit, or the word list missing |

- **Ratchet coverage:** shell and Node only. **Python (`eval/`) isn't covered**: no linter or
  pytest on this machine, and `uv` panics inside the agent sandbox. Markdown, which includes the
  installer itself, is checked only by the sims.
- **Replay has two modes.** Free (default): reads `sim/results.log`; a case whose installer changed
  since its last run is *stale*, which doesn't block a commit but blocks a release. Paid:
  `node harness/bin/replay.mjs --run <id|all>` re-runs the sims, about $2–4 each, $21 for all
  seven. On 2026-11-07 all seven cases were stale.
- **The merge gate is CI, and it blocks only once branch protection requires it.** The workflow
  `gates` runs both checks on each PR into `develop`. Until "gates" is a required check, a person or
  an agent can still merge a red change (private repos need a paid GitHub plan for that). The
  pre-push hook blocks a red push in clones where it's switched on. On CI there is no `private/`
  folder, so the private-names gate there is skipped; `push-check.mjs` covers it on the push.
- **Commits aren't gated.** A red commit on a feature or sprint branch is fine; it has to be green
  by the push.

## Hook: switch on per clone

`core.hooksPath` is local git config, not versioned. In each clone: `git config core.hooksPath
harness/hooks` (the one hook is `pre-push`). Needs `node`. Off: `git config --unset core.hooksPath`. It's on in Kimmo's main
clone since 2026-11-07.

## Pause and switch off

- **Pause the loop:** `"paused": true` in `harness/autonomy.json` (installed paused; `loop.mjs`
  comes in Sprint 1).
- **Stop automatic pushes:** the same pause. Pushes only ever happen from the loop, and only for
  a sprint branch.
- **Stop sim alerts:** delete the `sim-ops.mjs` line near the end of `sim/run.sh`, or set
  `"route": "stderr"` in `harness/ops.json`.
- **Switch the gates off:** `git config --unset core.hooksPath`.

## Accepted risks (row D) and waivers

| Step | What was accepted | By | Revisit |
|---|---|---|---|
| B1 push | `sprint/NN` pushed with no person, when the gates are green and the Reviewer reports `findings: none` | Kimmo, 2026-11-07 (kept 2026-11-15, 2026-11-23, 2026-12-02) | 2026-12-27 |
| B2 sim run | No per-run go-ahead inside a confirmed sprint budget (`simBudgetUsd:` in the plan; `sim-budget.mjs` refuses a run that could pass it) | Kimmo, 2026-11-07 (kept 2026-11-15, 2026-11-23, 2026-12-02) | 2026-12-27 |

The tripwire warns about both on every commit and says when the revisit is due. No cards were
waived in the picker.

## Open questions

- **Package manager** (Step 0 Q3, *don't know*): default taken from the installer's look, none at
  the root and `uv` for `eval/` only, so no check needs a package manager.

## Alerts

Route: macOS notification on the machine that ran the sim, plus a line with `delivered` in
`logs/ops.jsonl` (`harness/ops.json`). Test it: `node harness/bin/alert-test.mjs --send`. The
notification only reaches Kimmo at that Mac; a webhook needs a secret (not set up).

## Row letters used here

A off switch, owner, runbook · B provider spend limit (here: the seat's limit) · C confirmed cases
and replay · D approval before an irreversible or money step · E personal data (here: read as the
private-name check) · F traces and cost per run · G a failure reaches a person · H one path for
model calls (not possible through the CLI) · I ratcheted gates · L read-back of requests read
later. Details: `harness/LEVELS.md`, `docs/LEVEL-TABLE.md`.

## What the install wrote

- `harness/`: everything below is the layer.
  - `ASSESSMENT.md`, `LEVELS.md`, `DECISIONS.md`, `LESSONS.md`, `ANOMALIES.md`, `PATTERNS.md`, `anomaly-sources.json`, `sightings/`, `METRICS.md`, `RUNBOOK.md`,
    `choices.json`, `ops.json`, `autonomy.json`, `ratchet-baseline.json`, `architecture-rules.md`.
  - `cases/` (7 confirmed sim cases), `hooks/` (pre-push), `playbooks/`,
    `adapters/claude/`, `dashboard/` (`kpis.json`, `map.json`).
  - `bin/`: `check.mjs`, `tripwire.mjs`, `ratchet.mjs`, `replay.mjs`, `guard.mjs`,
    `push-check.mjs`, `status.mjs`, `sightings.mjs`, `patterns.mjs`, `export-anomaly.mjs`, `measure.mjs`, `dashboard.mjs`, `sprint.mjs`, `report.mjs`, `anomalies.mjs`, `weekly.mjs`,
    `alert-test.mjs`, `sim-ops.mjs`, `prove.mjs`; shared modules `cases.mjs`, `names.mjs`,
    `signs.mjs`, `ops.mjs`, `page.mjs`, `sprint-tab.mjs`, `checklog.mjs` (`check.mjs` logs each run
    to `dashboard/checks.jsonl`; `node harness/bin/checklog.mjs` reads it back), `effort.mjs` (agent time and
    tokens from the session logs, your time from `harness/time.jsonl`; `status.mjs --record … --minutes N`
    records yours).
- `AGENTS.md` (new, the whole file the layer's; the harness block is marked), `CLAUDE.md`
  (one line pointing at it).
- `docs/architecture.md` (draft, from the code).
- `STATUS.md` (Kimmo's tracking; stays if the layer is removed).
- Two lines in `sim/run.sh` (the cost line and the alert after grading).
- Items added to `backlog.md` under *Loop dev mode → Harness install items*.
- Outside git: `private/harness-names.txt`.

## Standing rules for working in this repo *(Kimmo; moved here from his notes 2026-12-11)*

- **Every git action is the agents'** *(Kimmo, 2026-12-16: "Every git action is allowed for agents"; replaces
  "push only the branch Kimmo names", 2026-12-05)*. Push and merge any branch, `develop` included, behind the
  pre-push checks and the Reviewer. Never `--no-verify`, never a force push.
- **Test-bed fixtures are the agent's** *(Kimmo, 2026-10-03: "your test beds are YOURS, not mine")*. The
  `sim/fixtures/*` owners, truth files and intent are fictional: decide them, log the choice, and never put a
  fictional product question to Kimmo. Split what a sim surfaces: the fixture answer (decide, update
  `truth.md`, note it in the results log) and any method question for the installer (decide it if it is
  spec-level and reversible; ask only if it changes Botracer's direction). He comments on real targets and
  on Botracer's own method.
- **The monthly prompt audit may commit its own fixes** *(Kimmo, 2026-11-27: "agent may commit changes
  directly and just report to logs what was changed")*. The go-ahead covers only that task: high and
  medium fixes to repo files, on its own `prompt-audit/YYYY-MM` branch from `develop` in a separate
  worktree, gates green, never pushed or merged. Files under `~/.claude` are only proposed. Changes go to
  `logs/prompt-audit.md` and a status row. Every other commit follows `docs/LOOP-DEV.md`.

## Remove the layer

1. `git config --unset core.hooksPath`.
2. Move `harness/architecture-rules.md` to `docs/` (it's Kimmo's) and fix its link in
   `docs/architecture.md`.
3. Delete `harness/`, `AGENTS.md`, `CLAUDE.md`, and `.claude/agents/reviewer.md` plus the four
   skills if they were copied in.
4. In `sim/run.sh`, delete the two lines after the grader that call `harness/bin/sim-ops.mjs`.
5. Stays: `STATUS.md`, `backlog.md` (items added to it stay), `loop/`, `docs/architecture.md`,
   `private/harness-names.txt`.

The sims, the eval layer and the dashboard builder keep working with the layer gone (the
uninstall seed in `prove.mjs` checks it).
