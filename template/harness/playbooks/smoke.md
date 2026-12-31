# Playbook: smoke gate

The smoke gate is the only check that stops a release. It is short (under two minutes) so it is
always run and always trusted. Everything else in the test suite warns; test-failure triage files
its reds.

## Run it
- Before a release or a deploy: `node harness/bin/smoke.mjs --full`. Red stops the release.
- The settings are in `harness/qa.json` → `smoke`: the smoke `command`, the whole `suite`, the
  `limitSeconds`, and the `parked` list.

## Keep the smoke set small and true
- A smoke test covers one thing that must never break: the app starts, a user can log in (through
  the API, not the form), the main paid or saved action works. Five to fifteen tests is typical.
- A test that is slow, flaky or about edge cases doesn't belong in it. Move it to the suite.
- No smoke set yet: the whole suite is the gate until one is picked, and the gate says so. The
  first Harden item is *pick the smoke tests*.

## When a smoke test is broken, not the product
Park it, never delete it or loosen it:
1. Take it out of the smoke set (its tag, its folder, or the `command`'s file list).
2. Add it to `parked` in `harness/qa.json` with `test`, `by` (a person, never an agent), `why`,
   and `fixBy` (a date, at most two weeks out).
3. File the fix as a backlog item.

Past its `fixBy`, the gate goes red until the test is back in the smoke set or a person parks it
again with a new date and reason. An agent may propose a park; only a person writes `by`.
