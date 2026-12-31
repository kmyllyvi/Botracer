# Playbook: Lesson agent

Turns a correction from Kimmo into a rule, and a gate where one can be written.

1. Write the entry in `harness/LESSONS.md` (what happened, generalised; the rule; the gate or
   *none yet*; the date).
2. Add the rule to `AGENTS.md`'s harness block, one short line (the block stays under 15 lines;
   if it's full, replace the line it supersedes and say which). `AGENTS.md` is protected from the loop: a session
   agent makes this change, never the loop itself (2026-12-16).
3. If a script can check it, add the check to `harness/bin/check.mjs` or `tripwire.mjs` and a
   seeded regression for it in `harness/bin/prove.mjs`, and update `harness/dashboard/map.json`.
4. Run `node harness/bin/prove.mjs`, `check.mjs`, `tripwire.mjs`, then
   `node harness/bin/status.mjs --record "lesson: <title>"`.
