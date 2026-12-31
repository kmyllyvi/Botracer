# Playbook: sprint close (review + retro)

Run when a sprint ends: its items are done or parked, or Kimmo says "close sprint N" (no dates: sprints are kanban, Kimmo 2026-12-05). Writes the
sprint's review, retro and demo page, then closes it: **the Reviewer agent accepts or rejects each item, the
PM adopts or drops each lesson, and Merge and close runs**, with no step waiting on Kimmo *(Kimmo, 2026-12-16:
"Full SDLC should be possible without human in the loop")*. He reads the demo when he wants and can overturn
any answer (his answer in the review outranks an agent's).
*(Kimmo, 2026-12-01: "sprint review + retro as a skill: produce after a sprint closes".)*

## 1. Find the sprint

- `NN` is the current `sprint/NN` branch. If it was already merged, it is the newest
  `loop/sprints/NN/` without a `review.md`; write on the branch you're on and say so.
- The sprint's commits: `git log --reverse --format='%ad %h %s' --date=short develop..sprint/NN`
  (after a merge: the merge commit's second parent, `git log <merge>^1..<merge>^2`).

## 2. Read (facts only from these, each with its commit or file)

- `loop/sprints/NN/plan.md` (goal, items, done-whens, *Kimmo's part*, budget) and `log.md`.
  **No plan?** Say so at the top of both files and grade against the sprint's line in
  `loop/ROADMAP.md` instead.
- The commits above; `backlog.md` (items ticked or not); `loop/QUESTIONS.md` (questions
  opened, answered, still waiting on Kimmo); `sim/results.log` and the spend in it;
  `STATUS.md` rows in the sprint's dates; the tripwire's warnings (`node harness/bin/tripwire.mjs`).
- The sprint's corrections: Kimmo's corrections in commits, QUESTIONS and logs; rejected or
  reworked items; anything that ran past its date.
- `harness/LESSONS.md` for the next free lesson number and to avoid proposing one that exists.

## 3. Write `loop/sprints/NN/review.md`

Format as in `loop/sprints/02/review.md`:
- A quote block: who drafted it, when, from what; the demo link once published.
- **Sprint goal**, quoted, and a one-word verdict (*met*, *half met*, *not met*) with why.
- **Items**: `| Item | State | What shows it | PM decisions in it | Accepted? |`. State is
  *done*, *partly*, *not done* (and where it's carried). Evidence is a commit, a test count or a
  file, never "looks done". **Accepted?** is filled by the Reviewer agent ("yes (Reviewer)" / "no (Reviewer): why"), from the evidence, never by the session that built the item.
- **Pulled forward** (work not in the plan): same columns.
- **Not done, carried**: one line each, to the next planning.
- **Kimmo's part**: each step only a person can do from the plan, done or not.
- Once every row is answered, a quote line `> **Accepted?** Reviewer agent accepted <n> of <m> items, <date>.` (Merge and close reads it).

## 4. Write `loop/sprints/NN/retro.md`

Format as in `loop/sprints/02/retro.md`:
- **What worked**: 2–5 points, each with the fact behind it.
- **What didn't**: numbered, each with the fact; most costly first.
- **Proposed lessons → rules → gates**: `| # | Lesson | Rule | Gate |`, each lesson citing the
  *what didn't* number it comes from. Prefer a gate a script can run; "None" is allowed.
- **Proposed for the next sprint (not decided)**.

## 5. Write `loop/sprints/NN/demo.html`

One self-contained page, Signage (`design/concept/signage.css`, pasted inline; fonts from
Google Fonts only), opens from `file://`. Sections: a header (sprint, dates, one-line verdict),
four tally tiles (commits, plan items done of total, carried, days over or spend), *What
shipped*, *What didn't*, the lessons as cards each showing the PM's adopt or drop, and *Kimmo's
part*: the steps only a person can do, numbered. Plain words; no file paths in the headings.
`loop/sprints/03/demo.html` is the reference.

## 6. Check, record, commit, show

1. `node harness/bin/check.mjs` and `node harness/bin/tripwire.mjs`.
2. `node harness/bin/status.mjs --record "sprint-close: sprint NN review and retro drafted"`.
3. Commit the three files (stage by name) on `sprint/NN`, before the merge, so they go in with it.
4. Show the demo page to Kimmo (in T3: `html_preview` then `html_render`; elsewhere publish it as a
   private artifact and put the link in `review.md`).
5. Get the Reviewer agent's answers into **Accepted?**, adopt or drop the lessons as the PM, commit, then run
   Merge and close (below). Tell Kimmo in a handful of lines what was accepted, adopted and merged, and what
   he may want to overturn.

## 7. Merge and close (H51; run by the agent, Kimmo may press it first)

In the app, Work's sprint block shows **Close sprint** while the sprint has no review: the press starts
this playbook in the chat. Once the review's **Accepted?** line shows the acceptance (the Reviewer agent's or
Kimmo's), the block shows **Merge and close** (off until then). The agent closing the sprint runs it; the app runs, in order,
and stops at the first step that fails, saying which, with the earlier steps kept:

1. `sprint/NN` here matches the remote, so what is merged is what was reviewed; behind stops here and changes nothing.
2. `sprint/NN` into `develop` through a pull request; its CI (`check.mjs` and the tripwire) must be green before the merge is tried. The close runs no check of its own: CI is the gate.
3. `sprint/NN+1` made from the merged `develop` when its plan is confirmed.
4. Open pull requests aimed at `sprint/NN` pointed at `sprint/NN+1`, or at `develop` while the next plan is unconfirmed
   (before the delete: GitHub closes pull requests whose base is deleted).
5. tidy (`node harness/bin/tidy.mjs --clear`, H49/H50): merged leftovers cleared, the rest listed.
6. `sprint/NN` deleted locally and on GitHub; the checkout moves to `sprint/NN+1` or `develop`.
7. A **Left to decide** card: items not accepted, lessons not decided, *Kimmo's part* points not
   answered, pull requests that couldn't move, and tidy's waiting lines. It informs; the next sprint doesn't wait on it.

`harness/autonomy.json` → `"sprintClose": "off"` switches the part off (on by default).
