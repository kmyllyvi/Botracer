# The update channel

> S2-7 (Sprint 2), epic E4. A spec and one red case; the build is Sprint 3, after the script that
> writes the install from `choices.json` (Q21). Drafted 2026-11-15. Open points at the end, for
> the PM.

An installed harness carries the installer version that wrote it. One step brings it to the next
version **without losing anything the owner made**: lessons and their rules, confirmed cases,
choices, row D decisions, the status ledger. Today neither half exists: an install records no
version, and the only way to a newer installer is to install again and lose the owner's state.

## What the install records

The install adds one key to `harness/choices.json` *(written since 2026-11-28: the app stamps it when
Install is pressed, and `INSTALL.md` Step 3 says how from a terminal; the Q21 script will write it
the same way)*:

```json
"installedWith": { "installer": "installer-v0.2", "rev": "388bddb", "on": "2026-12-10" }
```

`installer` is the release tag (S2-6), `rev` the commit, `on` the date. Each upgrade overwrites
it. An install made before the channel has no `installedWith`. The upgrade takes it as it is
(version *none*) and doesn't refuse it: every install made so far is one of these.

## Who owns what

The rule: **the upgrade rewrites only what the installer wrote and nobody has changed since.**
Everything the owner made, or the install recorded about the owner, stays byte for byte.

| File | Owner | On upgrade |
|---|---|---|
| `harness/LESSONS.md` | owner | kept |
| `harness/cases/**` (confirmed and drafts) | owner | kept |
| `project.botracer` (the workflow designs, Q57) | owner | kept; the upgrade never reads or writes it |
| `harness/choices.json` | owner, apart from `installedWith` | kept; `installedWith` rewritten |
| `DECISIONS` and `WORST` in `harness/bin/signs.mjs` | owner | kept (see *Open points*, 1) |
| `harness/agents-block.md`, and the block in `AGENTS.md` | both: installer rules plus rules added by lessons | kept; new installer rules are proposed, not written (below) |
| `STATUS.md` | ledger | every row kept; one row added for the upgrade |
| `harness/ops.json`, `RUNBOOK.md`, `METRICS.md`, `GAPS.md` | the install's record, edited by the owner | kept |
| `harness/ASSESSMENT.md`, `harness/LEVELS.md` | the install's record | kept; a rerun of Steps 1–3 replaces them, an upgrade doesn't |
| `harness/bin/*.mjs` (apart from the data in `signs.mjs`), `harness/hooks/`, `harness/playbooks/` | installer | rewritten from `choices.json` at the new version |
| the product's own files (`index.html`, `src/`, `docs/`) | the product | never touched |

**A changed installer file is not overwritten.** If the owner or an agent edited an
installer-owned file after the install (the upgrade compares it with what the old version would
have written), the upgrade leaves it, writes the new version beside it as `<file>.new`, and lists
it under *you* in the report. It doesn't merge.

**New installer rules are proposed.** When the new version adds or changes a line in the agents
block, the upgrade doesn't edit the block. It lists the line in the report for the owner to add,
because the block also holds the owner's lesson rules and is what agents read.

## The step

```
node <installer>/plugin/v0/bin/upgrade.mjs --target <repo>
```

1. Refuses a dirty working tree, and a target with no `harness/choices.json`.
2. Reads `choices.json` and `installedWith` (*none* when missing).
3. Writes the installer-owned files at the new version from `choices.json`, with the Q21 writer.
   The same choices write the same files.
4. Leaves every owner-owned file as it was (the table). A changed installer file gets a `.new`.
5. Writes `installedWith`, adds one `STATUS.md` row (*upgrade: installer-v0.1 → v0.2*), and runs
   `check.mjs` and `tripwire.mjs`. Red after the upgrade: say which, and stop before the commit.
6. Writes `harness/UPGRADE.md`: what changed, every `.new` file, every proposed rule, and what
   the owner has to confirm. One commit; `git revert` undoes it.

It never asks the owner anything during the run. What needs a person goes into the report.

## How we know it works

The red case is `sim/fixtures/upgrade-keeps-lessons/` (case file
`harness/cases/upgrade-keeps-lessons.json`). It needs no model call:

```
bash sim/fixtures/upgrade-keeps-lessons/check.sh
```

`installed/` is `single-file-design`'s practice install (2026-11-15, `INSTALL.md` 388bddb) with a
few weeks of the owner's state added by hand: one lesson and its rule, S2's row D decided
(*accept the risk*, with a revisit date), the Backlog card ticked, and a status row. The case
upgrades a copy and is green only when:

- `upgrade.mjs` exists and exits 0,
- the lessons, the agents block, the cases, the owner's choices, `ops.json`, the runbook,
  metrics, gaps, assessment and levels, `AGENTS.md` and the product files are byte for byte the
  same, and the row D decisions and worst breaks are the same as data (the installer's `signs`
  patterns may change),
- `STATUS.md` keeps every row and gains one for the upgrade,
- `installedWith.installer` is set,
- `check.mjs`, `replay.mjs` and `tripwire.mjs` are green after it, and the hook and the lesson
  playbook still exist.

Today it is red on *no upgrade.mjs*. It was tried against 22 stub upgrades, 13 of them written by a
separate checking agent: four correct ones (one reformats `choices.json`, one adds an installer
pattern to `signs`) went green, and each of 18 broken ones went red on what it broke (wiped,
appended or reordered lessons; a changed decision, revisit date or worst break; a dropped
confirmed or draft case; an unticked card; a rewritten status row; an edited agents block,
runbook or product file; a missing hook or playbook; a red check or replay; no version). `UPGRADE_SCRIPT=<file>` points the case at a stub; it exists only to test the case.

## Open points (for the PM)

1. **`signs.mjs` holds both installer code and the owner's decisions.** The upgrade can't rewrite
   the file and keep `DECISIONS` without parsing JavaScript. Proposal: the Q21 writer puts
   `DECISIONS` and `WORST` in `harness/decisions.json`, which `signs.mjs` reads. The case
   compares the decisions as data, so it keeps working after the split.
2. **Lesson gates.** A lesson whose gate was written into `check.mjs` or `tripwire.mjs` (as
   `INSTALL.md` and `lesson.md` say today) lives in an installer-owned file, so an upgrade that
   rewrites it loses the gate. Proposal: lesson gates go in `harness/gates/<lesson>.mjs`, owned by
   the owner, which `check.mjs` loads. This case doesn't cover it: its lesson has no gate yet. A
   second case, *a gated lesson still fails its seeded regression after the upgrade*, belongs
   with the build in Sprint 3.
3. **Detecting an edited installer file** needs what the old version wrote: either a hash per
   file in `installedWith`, or rerunning the old writer. Hashes are simpler. *(2026-11-28: the
   page scripts are now copied from `template/harness/bin/` as they are, so for them it is
   `git show <installedWith.rev>:template/harness/bin/<file>`, with no hash. The other scripts are
   still written by hand per target.)*
4. **The install's seeded regressions are tied to the owner's answers at install time** (found
   building this case, 2026-11-15). `prove.mjs` seeds a row D regression by replacing the literal
   text `decision: 'not decided'`. Once the owner decides, the seed no longer applies and prove
   goes red, though nothing is wrong. The fixture's seeds were rewritten by hand the way a
   correct decision record would. The fix belongs in the installer: seeds read the decision as
   data (open point 1) and flip it whatever its value. It is also how an upgrade would trip on
   owner state it didn't touch.
5. **Where the new version comes from** (a git tag, a package, a URL) is the release question in
   S2-6 and E7, not this spec. The step takes a local installer checkout.
