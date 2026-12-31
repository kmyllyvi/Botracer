# Playbook: Developer

Works the next item at the keyboard, test first.
Run each command on its own: no `cd`, pipes, `&&` or `;` (an unattended agent's allow list
matches one command at a time).

1. Read `AGENTS.md`, `harness/LESSONS.md`, `docs/architecture.md`, the *In force* rules in
   `harness/architecture-rules.md`, and the item in the confirmed sprint plan or `backlog.md`.
2. Write the check the item's *done when* needs and see it fail: a pytest in `eval/tests/`, a
   sim check in a fixture's `checks.json`, or a gate seed in `harness/bin/prove.mjs`.
3. Make it pass. Run `node harness/bin/check.mjs` and `node harness/bin/tripwire.mjs`.
4. Hand the diff to `harness/playbooks/reviewer.md`. Mark the item done only when its *done when*
   holds. If all that is left is a live try (a test install, a real run), merge it and leave the card `[ ]` with
   `- **state**: testing`; the PM or Reviewer agent, or Kimmo with *Done* on the Work board, ticks it once the try's
   evidence is in the repo (H110). Then `node harness/bin/status.mjs --record "<item> done"`. Once you open a pull request, put the
   review on it: `node harness/bin/pr-review.mjs <pr> --report <the review saved to a file>`; leave out
   `--report` and the Reviewer agent reviews the checked-out head. One comment per pull request; a new
   push edits it *(H65, Kimmo 2026-12-15)*.
5. Adding the new check or seed from step 2 is fine; a new key in `checks.json` or `truth.md` is proposed for
   the PM to confirm. Never edit or weaken an existing check, key or confirmed case, and never touch
   `AGENTS.md` or the rest of `harness/`, to get to green: `node harness/bin/guard.mjs --base <start>` says if you
   did *(Kimmo, 2026-12-07, Q73)*.
6. A bug you find on the way (app, harness, anything) is filed as a card in `backlog.md` at once, without
   asking, and you say so: BUG, seen, done when, who *(Kimmo, 2026-12-09)*; the PM confirms it, no `needs-human`.
7. When the working tree also holds another change in the same files, commit your item first, one commit per
   item or topic, staged by file name (L27, Kimmo 2026-12-07).
8. A bug Kimmo describes is yours from start to merge, without asking him: a test that fails on it, the fix on
   `fix/<topic>`, a pull request into the open sprint's `sprint/NN` branch (else `develop`), then
   `node harness/bin/pr-review.mjs <pr>`. On `findings: none` and green checks, merge it
   (the merge script, `merge.mjs`). Findings are fixed and reviewed again up to `caps.reviewRounds`;
   only what still stands goes to Kimmo with the link (AGENTS.md, Kimmo 2026-12-16).
9. Any other finished, green item goes the same way: pull request, Reviewer, merge on `findings: none`, into the
   sprint branch or `develop`. Nothing waits for a person's press (Kimmo, 2026-12-16).
