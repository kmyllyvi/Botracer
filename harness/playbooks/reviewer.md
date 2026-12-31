# Playbook: Reviewer

Reviews a diff. A gate *(Kimmo, 2026-12-15: "the review agent can block/approve and should and must")*: its last
line approves (`findings: none`) or blocks (`findings: <n>`) the merge. In the loop, findings go back to the agent
to fix and the diff is reviewed again, up to `caps.reviewRounds` rounds; only what still stands after that goes to Kimmo, and other work goes on.
Run each command on its own: no `cd`, pipes, `&&` or `;` (an unattended agent's allow list
matches one command at a time).

1. Read `AGENTS.md`, `harness/LESSONS.md` and the *In force* rules in
   `harness/architecture-rules.md`.
2. Read the diff (`git diff <base>..HEAD`) against the item and its *done when*.
3. Run `node harness/bin/guard.mjs --base <base>`. Run `node harness/bin/check.mjs` and
   `node harness/bin/tripwire.mjs` too, unless `harness/autonomy.json` says `"fullChecks": "develop"`:
   then they run on the way into develop (pre-push and CI), not in a review *(Kimmo, 2026-12-14: they were
   7 of a 9-minute build's review)*.
4. Look for: private source or client names (the check scans for the known ones; you look for
   new ones), weakened tests, cases or answer keys, owner-facing text in table words, a *done
   when* that isn't actually met. After a real build, read every file the loop touched besides
   the change (status rows, backlog lines) against the real checkout (L22). At planning: a done-when
   that counts something names a run the budget pays for (L26).
5. Run `node plugin/app/briefing.mjs --changed <base>`. It lists the sources of the app chat's briefing this diff
   touches. For each, read what changed there and check that `plugin/app/briefing.md` is still true: a statement
   that is now wrong, or a new fact an owner would ask about that is missing, is a finding. A source that changed
   without making the briefing wrong is not *(Kimmo, 2026-12-28; it replaces a stamp and a red check)*.
6. Change no file. Report findings under a `## Findings` heading, then end with exactly one line:
   `findings: none` or `findings: <n>`.

The report goes on the pull request as one comment (`harness/bin/pr-review.mjs`, H65). For a Build, that
last line decides the merge (H43): `findings: none` on a green pull request merges on its own, into a sprint branch or
`develop` (`merge: "all"`, 2026-12-16), unless someone holds it; with findings it goes back for a fix round. Count only real problems with this
change: each finding costs a fix round.
