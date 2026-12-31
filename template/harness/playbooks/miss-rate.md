# Playbook: miss rate per gate

Next to how often people go past a check: how often a check lets a problem through. Each bug that
was fixed later (an escaped defect) is put against the check that guards the code it was in, and
counted against how many changes that check saw.

## Settings (`harness/ops.json` → `missRate`)
- `gates`: each check by name, with `files`, a pattern for the paths it guards
  (e.g. `{ "name": "API tests", "files": "^src/api/" }`). Write them from what the checks really
  cover, not what they are meant to.
- `since`: the window (default `180 days ago`).

## Running it
- `node harness/bin/missrate.mjs` prints, per check: changes, escapes, miss rate, and each escape it
  let through. Changes come from the check's own lines in the run log when it logs them
  (`type: "gate"`, `gate: <name>`), else from the commits that touched its files.
- Escapes come from the *Escaped* rows in `harness/LESSONS.md` and from `escaped.mjs`, run as a dry
  run. Run it monthly, after the evidence report.

## What to do with it
- A check with a high or rising rate needs a better test where its escapes were, not more runs.
- An escape *no gate covers* is code no check guards: give it one, or widen a check's `files`.
