# Architecture rules

> The loop never edits this file. The Reviewer applies **In force** only; the PM agent moves a rule up
> from *Proposed* once a sprint has used it without a false alarm, and Kimmo may move or drop any (2026-12-16). Removal keeps this file (moved to `docs/`).

## In force

_(none yet)_

## Proposed (not in force)

- **The installer stays tool-neutral in what it installs.** Claude Code is where it is prototyped;
  a step that only works in one tool needs a fallback for the others. *Why:* the tool-neutral
  invariant in `docs/PLAN.md`. Rests on *The pieces*.
- **A change to `INSTALL.md` or `LEVEL-TABLE.md` names the sim that shows it.** *Why:* the prompt
  is the product; an untested spec change is how installs quietly get worse. Known exceptions:
  wording-only edits.
- **The design contract changes only with a version bump and an installer check.** *Why:*
  `gate-and-ledger/v3` is frozen (Kimmo, 2026-10-06); the bundle breaks silently otherwise.
- **`sim/grade.mjs` and the fixtures' answer keys change only in their own commit, with the
  reason.** *Why:* a grader edited alongside the spec can make a regression look green.
