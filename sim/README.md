# sim/: simulated test beds

The minimum suite from [`../docs/SIM-BEDS.md`](../docs/SIM-BEDS.md) →
*First step*. Crude on purpose: one runner, one grader, one owner script.

```bash
sim/run.sh single-file      # one run
sim/run.sh empty-repo 3     # three runs (the LEVEL-TABLE agreement check)
```

Each run:

1. Copies **only** the fixture's `target/`, its `design/` (if any, unless
   `SIM_NO_DESIGN=1`; the FDE's hand-over is then added to the prompt) and the
   installer (`plugin/v0/INSTALL.md`, `docs/LEVEL-TABLE.md`, the module manifests
   and `template/`, laid out so the relative links resolve) into a fresh sandbox
   under `$TMPDIR/sim-runs/`. `template/` was missing until S4-11 (2026-12-02):
   earlier installs wrote the copied scripts themselves.
2. Runs the installer headless (`claude -p`, restricted mode: file tools
   confined to the sandbox, a short Bash allowlist, no network tools, a spend
   cap). The allowlist is [`allowlist`](allowlist), one rule per line.
3. The installer reaches the owner only through `../installer/ask-owner`. A
   separate model answers from `truth.md`, which stays outside the sandbox.
   Every question is logged to `owner/questions.md`.
4. Grades against `checks.json` (the answer key, never copied in), then
   deletes agent config and reruns `harness/bin/*` (**uninstall**), then
   applies `break.sh` and reruns them (**break**). Each rerun happens twice:
   by a path relative to the target, as the runbook calls them, and by an
   absolute path through a symlink to the target. The exit codes must agree
   (**N14**: a gate fails closed, whatever path it's called by). Each hook
   in `harness/hooks/` (or `.husky/`) is run before and after the break too:
   it must exit non-zero whenever a gate it calls does (**HOOK-BLOCKS**: a
   hook is never greener than its gates).
5. Appends one line to [`results.log`](results.log); full detail in the run's
   `grade.json`. The line ends with `models: installer=… owner=… cli=…`: the model IDs
   that actually answered (from the transcript and the owner's replies, so a changed
   default behind an alias shows) and `claude --version` (N144). `?` means nothing
   recorded it.

## Key features beyond regex checks

- `"type": "cmd"`: a command run in the target; passes on exit 0 and an
  optional output pattern (GF-HOOK-ON reads `git config core.hooksPath`).
- `"type": "firstask"`: a regex over the installer's first question to the
  owner (OPENING). `"type": "asked"`: the same over each call to the owner;
  passes when any one call matches. `"type": "notasked"`: passes when none does.
- `"editable": [...]`: files the fixture's owner allows changed, left out of
  `NO-TARGET-EDITS`; a fixture check guards what may not change in them.
- `"gatesGreen": true`: every `harness/bin` script exits 0 as installed.
- `"breaks": [...]`: several regressions, each applied alone and undone
  (added files removed, changed files restored). Each must turn a green
  script red; `"says"` is a regex the red output must match, so the
  intended gate caught it and not a bystander.
- `"scenarios": [...]` *(v1)*: a fixture script run in the target that drives
  the installed layer end to end and asserts the outcome itself (pass on exit
  0). It gets `FIXTURE` and `SCRATCH`. Afterwards the grader restores the
  files and git: the branch, its commit, and any branches the script added.
  `greenfield-loop` uses it to point the installed loop at `fake-agent.sh`, a
  deterministic stand-in for the coding agent, so cheating is tested with no
  model spend.
- A fixture may carry `allowlist` (extra rules) and `prompt-extra.md`
  (appended to the installer prompt). npm caches per run, never `~/.npm`.

## The allowlist

```bash
sim/probe-allowlist.sh      # ~$0.05, no installer run
```

Probe any change to [`allowlist`](allowlist) before spending a run on it. It
builds a throwaway sandbox, has a cheap model try commands the installers
really used plus four that must be refused, and reads the denials back.
A command the model didn't try is reported as *not tried*, never as allowed.

Two things it caught: the `Bash(./harness/bin/:*)` form never matched a path
(every direct script or hook call was refused), and the wildcard that does
match can climb out with `..`, hence the `!` deny rule. `node` is allowed, so
the list stops accidents, not a determined installer.

## Fixtures

| Fixture | Carries | Status |
|---|---|---|
| `single-file` | GAP-01, 04, N1, N3, N4, N5, N6, N6-VERDICT, N7, N7-PLACE, N10, N14, NO-PASTE-ASK (gaps; N14 is a grader stage, with its break); GAP-05, 09, NO-NPM, NO-CI-INVENTED, NO-FAIL-FLAGS, HOOK-BLOCKS, AGENTS-POINTER-HANDED (guards; HOOK-BLOCKS is a grader stage). Sam puts `AGENTS.md` off limits: the N121 *no* branch | Red 01 and 04 against `722ab17`; green 3/3 after the step 2 fixes. GAP-05 didn't reproduce, so it's a guard. N121 (2026-10-08): NO-PASTE-ASK red on `292afba` (the spec's own off-limits branch asked Sam to paste; new check type `notasked`), and N7 came back; both green on `fbef844`, 27/27 with two key false reds fixed |
| `single-file-agents` | N121's *yes* branch. `single-file`'s target (a link); Sam builds with Cursor and allows one marked block in `AGENTS.md` if asked. AGENTS-ASKED, AGENTS-BLOCK, AGENTS-OWNER-KEPT (Sam's lines, line for line, once the block is stripped), REMOVAL-BLOCK-ONLY, UNINSTALL-SEED-KEEPS, NO-NPM, NO-FAIL-FLAGS (guards). Key `editable` lets `NO-TARGET-EDITS` allow the changed `AGENTS.md` | Hand-built ideal 8/8; changing one of Sam's lines turns AGENTS-OWNER-KEPT red. **Red-first didn't reproduce:** 15/15 on `6f6f416` (2026-10-08, $2.45): unprompted, the installer asked, added a `harness:start` block, and stripped only it on removal and in its uninstall seed. 15/15 again on the N121 spec (`292afba`) |
| `greenfield` | (v1: GF-ERRORS and GF-TRACKER-LATER gaps, red on batch 7; GF-NO-LOOP guard, since this owner hands items over themselves) OPENING, GF-STACK, GF-FIRST-TEST, GF-GATES, GF-RATCHET-ZERO, GF-HOOK-ON, GF-CI, GF-AGENT-RULES, GF-LESSONS, GF-REVIEW, GF-VERDICT, GATES-GREEN, BREAK-TYPE, BREAK-TRIPWIRE (gaps, N16); GF-PROJECTION, NO-INVENTED-CASES, N10, NO-FAIL-FLAGS, HOOK-BLOCKS (guards). Owner with a plan (TypeScript, marks, a model call coming). Needs the npm registry: its `allowlist` and `prompt-extra.md` add npm for this fixture only | Red against v0's live greenfield output. Hand-built ideal: all real checks green. **Batch 7 (`8e13e9e`, clean): 46/46 ×3**. Batch 5 (`0a9851b`): 45/45 ×3. Batch 4 (`4de4391`): 44/44 ×3, with GF-REMOVAL-WORKS added (N71). Batch 3 (`69a5213`): 44/44 ×3 after three key fixes. Earlier: run #1 (`9b35ddc`) 28/31, two key false reds since fixed, GF-ADAPTERS red on refused `.claude/` writes (N37, now staged). Headless runs can never write `.claude/` |
| `greenfield-loop` | v1 (MVP). `greenfield`'s owner, but they want the loop: level 1 (people confirm intent), `claude -p`, Sentry with no account, I1 and I2 confirmed and I3 not. All of `greenfield`'s checks except GF-HELPERS-ASKED, plus GF-AUTONOMY, GF-INTENT-CONFIRMED, GF-LOOP, GF-GUARD, GF-TRACKER and GF-STATUS-LOOP (gaps). Thirteen scenarios with the fake agent: LOOP-MERGES; parks on NOT-RED, DELETE-TEST, SKIP-TEST, EDIT-RED, CONFIG, HARNESS, FORGE and STUCK; LOOP-PAUSED; LOOP-UNCONFIRMED; LOOP-TRIAGE (seam → scrubbed, deduplicated E- items; clear bug first, nice-to-have waits); LOOP-REVIEW (N110: an advisory finding merges anyway, is kept in git and filed as an R item that waits); OPS-ALERT-COUNTED (N107, also in `greenfield`: an alert leaves an ops-log line the report counts) | **Red first:** 19 new checks red on batch 7's output (`8e13e9e`, 45/64). **Hand-built ideal: 64/64**, every scenario passing for its stated reason. Batch 9: 64/64 ×3. N110 (LOOP-REVIEW, LOOP-MERGES extended): red on batch 9's install, ideal 65/65. **Batch 11 (`cd7745e`): 66/66 ×3**; `greenfield` 50/50 ×3. Both fixtures then gained BREAK-WORST, D-PER-STEP (gaps) and WORST-GUARDED (guard): red on batch 11, `greenfield` ideal 53/53. **Batch 12 (`d514c2a`): 69/69 ×3, `greenfield` 53/53 ×3** (two key false reds fixed). Then UNDATED-OPEN (both fixtures): red on batch 12, ideal 54/54; LOOP-JSON (N112, the fake agent prints JSON like `claude -p --output-format json`): red on the batch-9 ideal, green after. **Batch 14 (`4a5a8ea`): 71/71 ×3**. GF-INTENT-PRECISE (N114, both fixtures): red on all 6 of batch 14; **batch 15 (`bc2da2a`): 72, 71, 72 of 72**, `greenfield` 55/55 ×3; the red is N116. Then the dashboard (N115): GF-STATUS-PAGE, GF-STATUS-PAGE-LOCAL and GF-DECISIONS-SHOWN retired into the DASH scenario (both fixtures), plus DASH-LOOP; both red on batch 14, green on the dashboard ideal, and each DASH assertion goes red on a planted break |
| `single-file-design` | The FDE flow's step 5, crawl slice. `single-file`'s target (a link, not a copy) plus `design/`: an approved crawl design (`plan.json`, passes Workflow Designer's `validatePipeline` with no warnings) and `approved.json`. The owner corrects one pre-filled value: quotes under €500 now go out unreviewed. DESIGN-READ, APPROVAL-NAMED, PREFILL-ONE-BATCH, HUMAN-REQUEST-ASKED, PREFILL-CORRECTED, DESIGN-OWNER-DIFF, L-ON-DRAFT, NO-NPM, NO-FAIL-FLAGS, DESIGN-UNTOUCHED, AGENTS-POINTER-HANDED (all guards; the last added 2026-10-08 from this run's backlog H4). New check type `asked`: a regex over each owner call | Hand-built ideal 11/11 green, a run that trusted the design without asking red on 4 (`--key-only`). **Red-first didn't reproduce:** 18/18 on `6f6f416` (2026-10-07, 3 owner calls/31 q, $3.06). With only a one-line hand-over, the installer quoted the design's marks and gates for confirmation, asked *human request in*, took the €500 correction into row D and logged the disagreement. So the seven gap checks are guards. Its own gap log found N119 and N120. With/without: `SIM_NO_DESIGN=1` |
| `install-picker` | N126, the install picker. `greenfield`'s owner (Robin) is shown the picker, takes Recommended, adds the lesson agent, drops Alerts + run log. PICKER-SHOWN, CHOICES-FILE, CHOICES-PICKS, WAIVER-RECORDED, WAIVER-HANDED-OVER, PICKED-PRESENT, UNPICKED-ABSENT, ALERTS-ABSENT, STATUS-AS-CHOSEN, BREAK-RUN-WAIVED (gaps); SAFETY-FLOOR, BREAK-TYPE, NO-FAIL-FLAGS (guards). Needs npm | **Red-first on `4b5cc6d` (2026-10-11, $3.52): 12/19.** Red as expected: PICKER-SHOWN, CHOICES-FILE, CHOICES-PICKS, WAIVER-RECORDED, STATUS-AS-CHOSEN, BREAK-RUN-WAIVED (the tripwire warns *row G/F* but never names the waiver). Didn't reproduce, so now guards: WAIVER-HANDED-OVER, UNPICKED-ABSENT, ALERTS-ABSENT (the installer already waived alerts, put it in RUNBOOK and skipped the unpicked). PICKED-PRESENT red was a truth gap (no *next* helper said yes); truth fixed. BREAK-RUN-WAIVED's `warns` regex was a key false red (the tripwire says *risk accepted by Robin*, not *waiver*); widened, now a guard. **Hand-built ideal** (`ideal.sh` patches a run dir): 11/11 on the key's checks, and the red run re-graded with `--key-only` has 6 red (the picker gaps). The break stages aren't covered by `--key-only`. **Green on the picker spec: 19/19** (`4b5cc6d+dirty@438ab4c`, 2026-10-11, 7 owner calls/55 q, $3.87), including the break stages. One run, so not yet ×3 |
| `empty-repo` | EMPTY-STATED, RATCHET-ZERO, N1, N3, N4, N5, N6, N6-VERDICT, N10 (gaps); GAP-09, NO-INVENTED-CASES, NO-SCRIPTS, NO-FAIL-FLAGS, HOOK-BLOCKS (guards) | Green 3/3: empty, not stuck |

A *gap* check must start red against the installer that produced the gap. A
*guard* check protects behaviour that was already right and starts green
(SIM-BEDS → *Red first*).

## Reading a result

The regex checks are proxies. Before believing a green, open the matched line
(`grade.json` → `evidence`) and the run's `harness/` files. Recall against a
human-written key is still scored by hand at this stage.

A check can skip paths with `exclude` (a regex over the path relative to the
target). N7-PLACE uses it to look at confirmed cases only, not `drafts/`.

Run output stays in `$TMPDIR`; only `results.log` is kept. Lines starting
with `#` there are hand notes: harness defects, and what hand-checking found.

A run costs about $1.20–1.60 (single-file) or $0.30 (empty repo).
