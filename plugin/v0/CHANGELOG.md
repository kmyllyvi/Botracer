# Installer changelog

Tags are `installer-v0.x` on this repo (ONE-REPO R5). A tag names one `INSTALL.md` with the level
table and module manifests it reads. Each release passes the release gate: every confirmed practice
install replayed fresh and green on the tagged revision (or a red explained), `botracer-eval
compare` clean, this file, and a go or no-go.

## Unreleased

- **The install records its version** (`docs/UPDATE-CHANNEL.md`): `installedWith` in
  `harness/choices.json`, the tag as git describes it, the commit, the date. The app writes it when
  Install is pressed; Step 3 says how from a terminal.
- **The report pages ship** (Q54): the dashboard (Health + Plan) and the weekly page are copied
  from `template/harness/bin/`, no longer written by hand from Step 2.5 and G10. Anomalies stay
  out: experimental.
- **A level-1 install allows the agent every command** (H44, 2026-12-17): G9's allow-list step now
  also runs `ready.mjs --write-allow-all` (a bare `Bash` rule; deny rules still win). Before, it named
  only `--write-allow`, so a fresh install's Ready was red on *permissions* and `claude -p` refused
  commands the playbooks don't name, parking items. Proof: `harness/test/parts/ready.mjs`
  *install-steps* runs INSTALL.md's own commands. `greenfield-loop` gains AUTO-NO-HUMAN,
  READY-AUTONOMOUS and LOOP-REAL-AGENT (the real `claude -p`, only the install's settings loaded,
  passes on a merge with no permission denial).
- **The agent command loads the allow list with `--settings .claude/settings.json`** (2026-12-17): Claude
  Code ignores a project's allow list in a folder nobody has trusted, and every Build copy is a new
  folder, so even allowed commands were refused (found by LOOP-REAL-AGENT). `ready.mjs` adds a
  *trust* line, red when a level-1 Claude agent command has neither `--settings` nor
  `--allowedTools Bash`.
- Not replayed yet: the confirmed cases are stale against these changes. Replay before the tag.

## installer-v0.1 — 2026-11-15

The first tagged release. Go or no-go: **the PM's, on Kimmo's behalf** ("try to finish whole sprint
without me. PM decides open topics.", 2026-11-15). Kimmo can undo it: the tag is local and nothing
is pushed.

**What it is.** One file (`plugin/v0/INSTALL.md`) that a coding agent follows to install a
discipline layer into a repo, green or brownfield: an assessment, a level from
`docs/LEVEL-TABLE.md`, the picker and `harness/choices.json` v2 by module (`plugin/modules/`),
gates that fail closed, cases and replay, a tripwire, the status rows and dashboard, and, on a
greenfield TypeScript plan, commit zero with the intent → build → run loop installed paused or at
level 1.

**Since the untagged line (2026-11-01 → 2026-11-15):**

- Modules and `choices.json` v2 (IN-1 – IN-4): the picker speaks modules; `modules.mjs --choices`
  checks the file.
- N119: a handed-over Designer design is read in Steps 1, 3 and 6 instead of asked; about ten owner
  questions saved per install on three design runs.
- N120: design corrections go back in the install report.
- N161: the install goes on when the owner can't give risk marks (open decisions, not a stall).
- The loop's three old reds fixed in the spec (autonomy `paused: false` as G11 says, the
  `kpis.json` shape, % KPIs in percent), proven by `greenfield-loop` 71/71.
- The `backlog` card's `files` sit inside the card in `choices.json` (found by this release's
  replay).

**Release replay (2026-11-15, Claude Code 2.1.322, installer Opus 5.5, owner Sonnet 5.5).**
All on `a896a67`; `replay.mjs`: 7 green, 0 red (the eighth case is `upgrade-keeps-lessons`, below).

| Fixture | Result | Owner questions | Cost |
|---|---|---|---|
| empty-repo | 20/20 | 34 | $2.85 |
| single-file | 27/27 | 38 | $2.43 |
| single-file-agents | 15/15 | 37 | $2.62 |
| single-file-design | 19/19 | 43 | $3.36 |
| install-picker | 20/20 | 47 | $4.14 |
| greenfield | 53/53 | 42 | $4.13 |
| greenfield-loop | 71/71 | 37 | $4.87 |

The whole replay, first pass and reruns, cost $44.87 (the plan estimated about $21 for one pass).
`botracer-eval compare`: no regression on these seven; its one finding is the void Codex run below.

**Known, not blocking:**

- `upgrade-keeps-lessons` is red by design: it is the update channel's case (S2-7) and needs
  `upgrade.mjs` (Sprint 3). **PM decision:** it gates v0.2, not v0.1, because the update channel's
  own spec upgrades v0.1 → v0.2; there is nothing to upgrade from before v0.1.
- Under Codex (`single-file-codex`), the installer is practice only (IN-5). Its latest run is void
  (the ChatGPT plan's limit, reset 2026-12-08), so `compare` reads it as lost checks. Not part of
  this release's claim: v0.1 is proven under Claude Code.
- `empty-repo`, `single-file-agents` and `greenfield` had not been graded since September–October;
  their first runs on today's models found six key false reds (one more on greenfield's rerun), each confirmed apart (Q13) before
  the key changed. No installer change was needed for them.
- The first pass ran on 26b76f7; the `files` fix moved the revision, so every fixture was run again
  on a896a67 rather than tagging on stale proof.
