# Lesson playbook

Use when Sam Rivera corrects something an agent or a person did. Any model, any tool, or a person, can follow it.

1. Read `harness/LESSONS.md`, `harness/agents-block.md` and `harness/RUNBOOK.md`.
2. Add one row to `harness/LESSONS.md`: today's date, what went wrong (one line), the rule that would have
   prevented it (one line), and the gate, or `no gate yet`.
3. Add the rule as one line inside the `BEGIN:harness` block of `harness/agents-block.md`. Never edit
   `AGENTS.md` (Sam's, off limits) or `index.html`'s logic.
4. If the rule can be checked by a script, add the check to `harness/bin/check.mjs` (or a tripwire to
   `harness/bin/tripwire.mjs`), and a seed in `harness/bin/prove.mjs` that breaks a copy so the new check goes red.
5. Run `node harness/bin/check.mjs`, `node harness/bin/replay.mjs`, `node harness/bin/tripwire.mjs` and
   `node harness/bin/prove.mjs`. All must pass.
6. Record it: `node harness/bin/status.mjs --record "lesson: <one line>"`.
7. Report: the row, the rule, the gate (or why there is none), and the gate results.
