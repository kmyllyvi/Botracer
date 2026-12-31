<!-- BEGIN:harness -->
## Harness (added by the install; delete this block to remove it)
- Before every commit: `node harness/bin/check.mjs && node harness/bin/replay.mjs && node harness/bin/tripwire.mjs`; never `--no-verify`.
- Example quotes are confirmed only by Sam Rivera; agents draft (in `harness/cases/drafts/`), never confirm, never edit a confirmed case.
- Worst silent break: a wrong quote total going to a customer. Never delete or loosen a confirmed case or the replay.
- No quote reaches a customer unreviewed by a new automated path until the approval decision (RUNBOOK D1) is made.
- Personal data (customer names, email addresses): never in logs, commit messages, cases or prompts beyond what the step needs.
- Model calls (the planned drafting agent): none until 5 S1 cases are confirmed; the drafted reading of the email is shown back to whoever checks it, and their correction wins.
- When `docs/pricing.md` changes, the confirmed cases citing a changed price go back to Sam to re-confirm (lesson 2026-12-02).
- When Sam corrects something: add a row to `harness/LESSONS.md` (`harness/playbooks/lesson.md`).
- After a change: `node harness/bin/status.mjs --record "<what was done>"`. Everything else: `harness/RUNBOOK.md`.
<!-- END:harness -->
