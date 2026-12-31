# Playbook: sprint close (review, retro, then Merge and close)

Shipped by the Botracer install as the *Sprint close* part (on by default; `harness/autonomy.json` →
`"sprintClose": "off"` switches it off). It runs with `harness/bin/tidy.mjs`.

Run when a sprint ends: its items are done or parked, or the owner says "close sprint N". Writes the
sprint's review, retro and demo page, then closes it: **the Reviewer agent accepts or rejects each item, the
PM adopts or drops each lesson, and Merge and close runs**. No step waits on the owner: agents plan, confirm, build, review, merge and close; the owner normally gives the intent, is told after, and their word outranks an agent's (`harness/autonomy.json` → `merge: "person"` puts a person back).

## 1. Find the sprint

- `NN` is the current `sprint/NN` branch. If it was already merged, it is the newest
  `loop/sprints/NN/` without a `review.md`; write on the branch you're on and say so.
- The sprint's commits: `git log --reverse --format='%ad %h %s' --date=short develop..sprint/NN`
  (after a merge: the merge commit's second parent, `git log <merge>^1..<merge>^2`).

## 2. Read (facts only from these, each with its commit or file)

- `loop/sprints/NN/plan.md` (goal, items, done-whens, *Owner's part*, budget) and `log.md`.
  **No plan?** Say so at the top of both files and grade against the sprint's line in
  `loop/ROADMAP.md` instead.
- The commits above; `backlog.md` (items ticked or not); `loop/QUESTIONS.md` (questions
  opened, answered, still waiting on the owner); `sim/results.log` and the spend in it;
  `STATUS.md` rows in the sprint's dates; the tripwire's warnings (`node harness/bin/tripwire.mjs`).
- The sprint's corrections: the owner's corrections in commits, QUESTIONS and logs; rejected or
  reworked items; anything that ran past its date.
- `harness/LESSONS.md`, to avoid proposing a lesson it already has.

## 3. Write `loop/sprints/NN/review.md`

Format:
- A quote block: who drafted it, when, from what; the demo link once published.
- **Sprint goal**, quoted, and a one-word verdict (*met*, *half met*, *not met*) with why.
- **Items**: `| Item | State | What shows it | PM decisions in it | Accepted? |`. State is
  *done*, *partly*, *not done* (and where it's carried). Evidence is a commit, a test count or a
  file, never "looks done". **Accepted?** is filled by the Reviewer agent from the evidence (`yes (Reviewer)` / `no (Reviewer): why`), never by the session that built the item; the owner may change any row.
- Under the quote block, once every row is answered: `> **Accepted?** accepted by the Reviewer agent, <date>.`
  (the owner's own line, `accepted by <name>`, works the same and outranks it). Either turns on **Merge and close**.
- **Pulled forward** (work not in the plan): same columns.
- **Not done, carried**: one line each, to the next planning.
- `## Owner's part`: each step from the plan only a person can do by hand, as a numbered line ending `done` or
  `not answered`; the `not answered` ones go to the **Left to decide** card at the close.
- `## Lessons`: one line per proposed lesson from the retro, `- P1 <the lesson in a few words>: not decided`.
  The PM records each decision here by changing `not decided` to `adopted` or `dropped` (the owner may change
  it, or write `adopt all` or `drop all`). A lesson whose line says neither goes to the **Left to decide** card.

## 4. Write `loop/sprints/NN/retro.md`

Format:
- **What worked**: 2–5 points, each with the fact behind it.
- **What didn't**: numbered, each with the fact; most costly first.
- `## Proposed lessons → rules → gates`: `| # | Lesson | Rule | Gate |`. The `#` cell is `P1`, `P2`, …
  (a lesson gets its ledger place once the PM adopts it; the owner may drop it); each lesson cites the
  *what didn't* number it comes from. Prefer a gate a script can run; "None" is allowed.
- **Proposed for the next sprint (not decided)**.

## 5. Write `loop/sprints/NN/demo.html`

One self-contained page, Signage (`design/concept/signage.css`, pasted inline; fonts from
Google Fonts only), opens from `file://`. Sections: a header (sprint, dates, one-line verdict),
four tally tiles (commits, plan items done of total, carried, days over or spend), *What
shipped*, *What didn't*, the lessons as cards each ending **Accept or drop?**, and *the owner's
part*: every decision waiting on the owner, numbered. Plain words; no file paths in the headings.

## 6. Check, record, commit, show

1. `node harness/bin/check.mjs` and `node harness/bin/tripwire.mjs`.
2. `node harness/bin/status.mjs --record "sprint-close: sprint NN review and retro drafted"`.
3. Commit the three files (stage by name) on `sprint/NN`, before the merge, so they go in with it.
4. Show the demo page to the owner (publish it privately and put the link in `review.md`).
5. Get the Reviewer agent's answers into **Accepted?** and the PM's into `## Lessons`, commit, then run Merge and
   close (below). Tell the owner in a handful of lines what was accepted, adopted and merged, and what they may
   want to overturn.

## 7. Merge and close (run by the agent; the owner may press it first)

In the app, Work's sprint block shows **Close sprint** while the sprint has no review: the press starts
this playbook in the chat. Once the review's **Accepted?** line says accepted (or every item row says
`yes`), the block shows
**Merge and close** (off until then). The agent closing the sprint runs it; the app runs, in order,
and stops at the first step that fails, saying which, with the earlier steps kept:

1. `sprint/NN` here matches the remote, so what is merged is what was reviewed; behind stops here and changes nothing.
2. `sprint/NN` into `develop` through a pull request; its CI (`check.mjs` and the tripwire) must be green before the merge is tried. The close runs no check of its own: CI is the gate.
3. `sprint/NN+1` made from the merged `develop` when its plan is confirmed.
4. Open pull requests aimed at `sprint/NN` pointed at `sprint/NN+1`, or at `develop` while the next plan is unconfirmed
   (before the delete: GitHub closes pull requests whose base is deleted).
5. tidy (`node harness/bin/tidy.mjs --clear`): merged leftovers cleared, the rest listed.
6. `sprint/NN` deleted locally and on GitHub; the checkout moves to `sprint/NN+1` or `develop`.
7. A **Left to decide** card: items not accepted, lessons not decided, *Owner's part* points not
   answered, pull requests that couldn't move, and tidy's waiting lines. It informs; the next sprint doesn't wait on it.

`harness/autonomy.json` → `"sprintClose": "off"` switches the part off (on by default).
