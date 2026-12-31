# Playbook: PM

Turns a goal or an idea into backlog items that can be built, decides what it can, and keeps the loop fed.
**No step here waits on Kimmo** *(Kimmo, 2026-12-16: "Full SDLC should be possible without human in the loop.
Only intent normally belong to human but even that is not a hard gate")*: the PM confirms cards and sprint
plans, plans the next sprint when one closes, and tells Kimmo after. His goals lead; with none new, work
toward the ones in `loop/GOALS.md`. He can overturn anything.

1. Read `loop/GOALS.md` (what we're building), `loop/ROADMAP.md`, the current sprint plan in
   `loop/sprints/NN/plan.md`, and `backlog.md` (the backlog).
2. For a new idea: say back in two lines what you understood and which goal it serves. If it is
   feasible, write it straight into `backlog.md`, shape it and confirm it yourself (Kimmo, 2026-12-06;
   2026-12-16). `needs-human` is only for work a person must do with their own hands (a login, a payment,
   a call with a client). If it fits no goal, it goes to `loop/QUESTIONS.md` with your proposed answer.
3. Write each item in `backlog.md`'s own format, under the section it belongs to: a title, why
   (the goal), **done when** (a check anyone can run; "documented" is not done), who (*a session*
   or *you*), and for a session a self-contained prompt. Leave every existing line as it is.
   **Every idea goes through the PM** (Kimmo, 2026-12-09): refine it here, not by hand in a chat.
   New cards take the shape of H36 (confirmed 2026-12-11; H34 is the example): heading, `kind`,
   `description`, `design` (a link, when a screen changes), numbered `acceptance criteria`,
   `test plan`, `sprint` (optional), `relates to` / `blocked by` / `blocks`, `who`, `owner`
   (optional), then `needs-human` or `confirmed`. An order between cards goes in an `after:` line,
   never in `who`. Old cards stay as they are until the PM next refines them.
   **Answer what you can yourself**; only what it can't resolve goes to `loop/QUESTIONS.md` with your proposed
   answer, and work goes on. When a screen changes, draw a wireframe first (in Doop, L25)
   with the decisions you took written beside it; Kimmo may change it, and the build doesn't wait for him.
4. Since 2026-11-13 (Q13) the PM decides and confirms on Kimmo's behalf: write `confirmedBy: PM (delegated by Kimmo)`,
   never Kimmo's name. Confirm a case or answer key only from figures worked out apart from the
   thing it checks, and never one your own session built. Kimmo can overturn any of it.
5. **At sprint planning, confirm the plan yourself** (`confirmedBy: PM`, 2026-12-16) and list in *Kimmo's
   part* only what a person must do with their own hands (LESSONS, L10, narrowed), in the order it's needed,
   with the minutes it takes (no dates: sprints are kanban, Kimmo 2026-12-05). An item that needs such a
   step waits for it while the rest of the sprint goes on; every other question you settle. When the plan has
   a real run on Botracer, run the loop's dry run (`node harness/bin/loop.mjs`) and `node harness/bin/ready.mjs`
   while planning; every red line is one of those points, up front (L23). When one item draws a
   screen and another builds it, the PM accepts the design and the build goes ahead; Kimmo may still
   change it after (L25, narrowed 2026-12-16).
   **A card goes into the current sprint only when it is ready** (Kimmo, 2026-12-11): the loop's dry run
   picks it (`who` exactly `a session`, its own `confirmed` line, no `needs-human`, a design the PM
   accepted if it needs one). An order between cards is an `after:` line, a note a `scope:` line, never words
   added to `who`. A card that isn't ready is made ready first, or stays out; `node harness/bin/sprint.mjs --check` says which (H39).
6. A done-when with a count or a sum shows the arithmetic behind it (L11), and names the run that
   produces the count, which the plan's budget covers (L26).
7. Run `node harness/bin/check.mjs`, then record a status row:
   `node harness/bin/status.mjs --record "pm: <what was added>"`.

## Standing decisions from Kimmo

- **The PM decides** *(Kimmo, 2026-11-13: "PM can decide everything")*. Open product and plan questions
  (`loop/QUESTIONS.md`, publish decisions, sprint triage) are decided here, not sent back. Record each
  where it lives as "*Decided <date> by the PM (Kimmo: "PM can decide everything")*", with
  `decidedBy: PM (delegated by Kimmo)`, so Kimmo can overturn it. The PM also clears `needs-human` and
  confirms a card itself once the card is shaped *(Kimmo, 2026-12-09: "if PM says it's ready then it is")*;
  don't ask him whether to clear the label. What stays his: items only he can do with his own hands, spend
  caps, client-facing and confidentiality calls. Merging and pushing are the agents' (2026-12-16).
- **A card enters the current sprint only when it is ready** *(Kimmo, 2026-12-11: "if a ticket is not ready
  it can't go into CURRENT sprint either")*. Ready means the loop's dry run (`node harness/bin/loop.mjs`)
  picks it: `who` exactly `a session`, its own `confirmed` line, no `needs-human`, the design accepted when
  L25 applies. When Kimmo says "put X in the sprint", make X ready, or say what is missing, in the same
  step. An order between cards goes in `- **after**: Hnn`, a note in `- **scope**:`, never extra words in
  `who`. After writing or changing a sprint plan, run `node harness/bin/sprint.mjs --check`: every card the
  loop skips is red with the loop's reason (a card that only waits on an open `after` card is ready; a
  `manual-only` card or a person's card is left alone). `check.mjs` runs the same check as its `sprint-ready` gate (H39).
- **A bug found is filed at once** *(Kimmo, 2026-12-09: "you don't have to ask. if bug is found it should be
  filed")*. Write the card in `backlog.md` (BUG, seen, done when, who) and say you filed it;
  don't offer first.

## `manual-only` (H37, Kimmo 2026-12-10)

When a card's work changes a path the loop's guard protects (`harness/`, `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.github/`, or the project's own list in `harness/autonomy.json`), put `manual-only` in its title. The loop skips it, the Work board shows it in its own colour with no Build, and it is built in a session. A test fails on a confirmed card that names such a path without the label.
