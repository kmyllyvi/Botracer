# Loop dev mode: running Botracer in sprints (kanban)

> **2026-12-16 (Kimmo): "Full SDLC should be possible without human in the loop. Only intent normally
> belong to human but even that is not a hard gate."** Agents plan, confirm, build, review, merge (into
> `develop` too: "Every git action is allowed for agents"), close a sprint and start the next. Kimmo
> normally gives the intent (goals), is told after, and can override or undo anything. A gate that waits
> on him exists only as a switch in `harness/autonomy.json`. Where an older line below says Kimmo
> confirms, accepts, merges, starts or closes, an agent does it now and he may do it first.

> Status: plan, 2026-11-07. Decided by Kimmo: rule 7 narrowed (below), the loop commits on a
> sprint branch and Kimmo merges. 2026-11-07: the open items were taken as suggested (demo as a
> private HTML artifact, sites as listed below). Sprint 0 runs Sat 7 – Sun 8 Nov by hand; goals and
> roadmap are in `loop/`. Same day, swapped: Sprint 0 installs Botracer's harness with
> its own installer; the loop and ceremonies follow in Sprint 1.

> 2026-12-05 (Kimmo): "drop timelines from sprints, it's just kanban." A sprint has no dates or
> days: it is a confirmed batch of items, pulled one at a time, and it closes when they are done or
> parked, or when Kimmo says close. Where this page still says Monday, Sunday, daily or weekly, read
> planning, close and "while items are open".

> 2026-12-06 (Kimmo): "cut these weekly sprints. Sprints start and close randomly." Nothing closes
> a sprint on a schedule: the Sunday sprint-close task was deleted. Kimmo starts a sprint with
> `/pm` and closes it with `/sprint-close` when he wants to.

## The idea

Kimmo is the stakeholder and normally gives the high-level goals. Agents plan a sprint toward a
milestone, work its items, close it with a demo, a review and a retro, and start the next one, with
no step waiting on him. He reads the demo and the review when he wants and can overrule them.
Botracer is the first repo run this way. It's the installer MVP loop
(`backlog.md` → *Installer MVP*) applied to its own builder, and that is
the "proven on itself" crawl promise in the [README](../README.md).

The retro matters most. Each sprint's corrections become lessons, then rules, then gates. That is
Botracer's core claim, and here it gets tested on Botracer itself.

## Roles

- **Stakeholder (Kimmo).** Normally writes the goals. May confirm a sprint, accept or reject items,
  merge, or pick retro rules before an agent does, and overrules any agent's call; none of it waits
  for him. Answers questions when convenient.
- **PM agent.** Plans and confirms the sprint, writes the demo and review, drafts the retro and adopts
  its lessons. Writes documents only.
- **Reviewer agent.** Approves or blocks each pull request and accepts the sprint's items at the close.
- **Loop agent.** Works the confirmed sprint items on the sprint branch. The only
  writer to the repo (roster rule 2).

## A sprint

| When | Who | Reads | Writes | Human gate |
|---|---|---|---|---|
| Any time | Kimmo (normally) | Last review | `loop/GOALS.md`: 1–3 high-level goals | None: with no new goal the PM works toward the ones there |
| Planning | PM agent | Goals, todo/backlog, intake sources (below), last retro | `loop/sprints/NN/plan.md`: a one-sentence sprint goal, milestone, items with *done when*, budget, a short brainstorm and challenger pass, and *Kimmo's part*: the steps only a person can do with their own hands, in the order they're needed, with their minutes | None: **the PM agent confirms the sprint** (`confirmedBy`, `confirmedOn`); an item whose *Kimmo's part* isn't done yet waits while the rest goes on (L10, 2026-11-16; 2026-12-16) |
| While items are open | Loop agent | Sprint plan, `harness/autonomy.json` | Commits on `sprint/NN`, `loop/sprints/NN/log.md`, `loop/QUESTIONS.md` | None; caps and the pause flag stop it |
| Close: demo + review | PM agent (`/sprint-close`, `harness/playbooks/sprint-close.md`) | Branch diff, logs, sim results, spend | `loop/sprints/NN/review.md` and `demo.html`: what changed, before/after, cost, open questions | None: **the Reviewer agent accepts or rejects per item**, then Merge and close merges to `develop` (Kimmo may do either first) |
| Close: retro | PM agent (same run) | The sprint's corrections, failed items, rejections, questions asked | `loop/sprints/NN/retro.md`: what worked, what didn't, proposed lessons → rules → gates | None: **the PM agent adopts the lessons**; Kimmo may drop one |

Sprints have no fixed length and no schedule (kanban, 2026-12-05). Agents start and close them (2026-12-16); Kimmo may too. His time is optional: reading the demo and review when he wants, plus questions whenever.

## Rules for the loop

1. **Confirmed scope.** The loop works items from a sprint plan the PM agent confirmed. A new idea
   goes into the backlog for the PM to shape and confirm, or to `QUESTIONS.md` when it fits no goal;
   the PM puts it into the next sprint, or into the running one when it blocks the sprint goal.
2. **Agents order and scope.** Inside a sprint the loop picks the next item itself. The PM agent adds,
   drops or reshapes items; Kimmo may overrule it *(Kimmo, 2026-12-16: "Full SDLC should be possible
   without human in the loop")*; roster rule 7 says the same
   for installs.
3. **Agents commit and merge.** The loop commits freely on `sprint/NN`, pushes when the private-name
   gate is green, and a pull request merges, into `develop` too, once CI is green and the Reviewer
   agent approves *(Kimmo, 2026-11-07; agents merge into `develop`, 2026-12-16: "Every git action is
   allowed for agents")*. After the merge the branch is closed: the checkout goes back to `develop` (pulled),
   `sprint/NN` is deleted locally and on GitHub, and the next sprint starts a fresh
   `sprint/NN+1` from `develop` *(Kimmo, 2026-11-13, after sprint/01 was left open)*.
4. **Ask, don't block.** When the loop needs a decision it writes the question to
   `QUESTIONS.md` with its own proposed answer, and the PM agent settles it at the next planning if Kimmo hasn't;
   the item waits meanwhile and the loop moves to the next one.
5. **Budget is the pre-approval.** The sprint plan carries a spend cap for agent time and sims.
   Inside it, sims run without a per-run go-ahead. Over it, the loop ends that run and tells Kimmo; the cap is his switch, and nothing waits for an answer.
6. **Red first where there is code.** Same rule as the installer MVP: a failing test or a failing
   sim check before the change, green after. Doc-only items name their *done when* as a check a
   reader can run.
7. **Caps and kill switch.** A turn and time cap per item, a maximum of items per day, a stop
   after N failures in a row, and `paused` in `harness/autonomy.json`, read at every iteration.
8. **The loop doesn't loosen its own limits.** It never edits `harness/autonomy.json`, the
   budget, `.claude/settings*`, hooks, or the sim grader checks it is being judged by: those protect
   against an agent weakening its own checks (rule 9), not a person's gate. A session agent may change
   them when Kimmo asks for it.
9. **Autonomous by default** *(Kimmo, 2026-12-09)*. Work runs independent loops with no human gates; a
   switch forbids it, and Kimmo runs with it on. A human steps in only when truly necessary. When a rule
   or guard parks the loop for a person, ask whether it protects against an agent weakening its own checks
   (keep it) or is just a gate (open it). Deleting or weakening tests, and editing the guard itself, stay
   blocked (rule 8).
10. **No schedule; agents start and close** *(Kimmo, 2026-12-06: "Sprints start and close randomly";
   2026-12-16: no human in the loop)*. No clock starts or closes a sprint: the PM agent closes one when its
   items are done or parked and plans the next toward the goals; Kimmo can start (`/pm`) or close
   (`/sprint-close`) one at any time. After a done item the loop goes on to the next one. A side branch of the loop's own (say `sprint/04-watch`) is
   merged into `sprint/NN` by the loop once the checks are green, never handed to Kimmo *(2026-12-02)*.
   Feature branches are fine; what he doesn't want is a long-lived sprint branch left unmerged *(2026-12-06)*.

## One plan for the bundle

*(Kimmo, 2026-11-07.)* The product is a bundle: Workflow Designer designs and costs the workflows,
and the Botracer installer installs and enforces them. Since 2026-11-13 they are one repo (the designer
in `designer/`, `docs/ONE-REPO.md`), still released separately (tags `designer-v0.x` and
`installer-v0.x`) and linked by the design JSON contract (`gate-and-ledger/v3`; a change to it needs a version bump and
an installer check).

- **One plan, in Botracer's `loop/`.** Goals, roadmap, sprints and questions cover all three parts.
  Items are tagged **[BT]** or **[WD]**. The root `AGENTS.md` points at `designer/`.
- **One sprint branch** (`sprint/NN`). Merge and close merges it at the close.
- **Nothing from the private sources goes into `designer/`**, ever; the names gate covers it. Its
  own agent team (HAL, BELLE, DATA, NEO) and decision log stay as they are, writing only under
  `designer/`; the harness adds to them.
- **An item that changes the contract** is one item with work in both halves, and it isn't done
  until both sides pass.

## The loop runs under Botracer's own harness

*(Kimmo, 2026-11-07: "practise what I preach".)* Botracer gets the same harness it installs for
clients, installed by its own installer: gates and a hook, a lessons ledger that is used, agent
KPIs, and a release gate. The loop leans on all of it: red first needs a test run, rule 8 needs
gates to protect, and the retro needs a ledger to write into. **The daily step does not go on a
timer until the hook is on.**

- **Gates:** one `check`. It covers no private-source names in committed files, the guard (weakened tests, an agent's confirmed line, the paths `guard.protect` names), eval
  tests, sim grader self-tests and links. It comes from Botracer's own install in Sprint 0, and the
  gates the installer lacks are added in Sprint 1 as closed gaps.
- **Lessons:** `constitution/LESSONS.md` stops being an empty seed. Each retro adds to it.
- **Agent KPIs:** per loop item, accepted at review, reverted, red-first held, cost, turns and
  questions asked. Shown in each Sunday demo.
- **Releases:** what Botracer ships is the installer (`plugin/v0/INSTALL.md` plus the template).
  A release is a tagged version. Its gate is a sim batch with `botracer-eval compare` clean and a
  changelog; Kimmo can stop one (no-go), but a release doesn't wait for his go (2026-12-16).

## Confidentiality

The existing rules hold, and the loop makes them more important because nobody watches it:

- **Nothing from the private sources goes to a remote.** The loop pushes only a sprint branch,
  only behind the private-name gate and the Reviewer (rule 3). Input from the
  field harness reaches committed files only as generic principles with no source names, as in
  `HARNESS-INTAKE.md`.
- **`private/` and the client repos are off limits** unless the sprint plan names them for an
  item, and even then nothing from them is copied into committed files.
- **Runs locally.** Cloud routines can't read the field-harness repo, `private/` or the client repo, and
  sending that context to a cloud runner would break the first rule. The daily trigger is
  launchd running headless `claude -p` on Kimmo's Mac, so the Mac has to be awake at trigger time.

## Intake for planning

- **Field harness.** A weekly diff of the field harness's docs since the last planning, read through
  the `harness-learning` route and written as generic principles into `HARNESS-INTAKE.md`.
  Where it lives is in `private/`, not here.
- **Followed sites.** Anthropic / Claude Code release notes first, plus the projects in
  `Competition and refs/`. Later as TinyFish monitors, so planning reads a change list, not the
  sites.
- **Kimmo's notes.** Whatever Kimmo adds to `GOALS.md`, and meeting notes once the meeting intake
  exists (`HARNESS-INTAKE.md`).
- **Brainstorm.** One proposer pass and one challenger pass per planning, the same split as the
  roster's Automation designer and Design challenger. Its output is a candidate list in the plan,
  and the PM agent turns the ones that serve a goal into items.

## Rollout: crawl, walk, run

1. **Sprint 0, crawl: install first.** Botracer installs its own harness with its own installer,
   attended, Sat 7 – Sun 8 Nov. The agents, gates, lessons, KPIs and loop come from the install,
   not by hand. **Stop point:** the harness is in, and every misfit is a numbered gap.
   **Sprint 1** turns on the installed loop (after N138) and adds the ceremonies as commands
   (`/sprint-plan`, `/sprint-review`), run by hand. **Stop point:** worth automating, and at
   least one correction became a rule.
2. **Walk: daily on a timer.** `/daily` runs from launchd, once Botracer's own hook is on. Planning and review are written and
   acted on by the agents; Kimmo reads them when he wants. **Stop point:** two sprints with no
   loop change Kimmo had to revert and no confidentiality slip.
3. **Run: more inputs and richer demos.** Website monitors, the field-harness diff as an automatic
   feed, the brainstorm agent, a video demo (for example a Playwright recording of the
   dashboard).

## Open

- **Budget** *(Kimmo, 2026-11-08, replacing 50–60% of the seat)*: at most about 2 hours of agent work in any 5-hour usage window (about 40% of
  the window). It's time, so the loop measures it itself from its own log (minutes per item), with no
  `/usage` reading needed. Attended sessions with Kimmo count against the same window; their
  share is Kimmo's to judge.
- **Demo format** *(as suggested, 2026-11-07)*: a private HTML artifact each Sunday, linked from
  the sprint's `review.md`. **The demo's source is committed** as `loop/sprints/NN/demo.html`, and
  the artifact is published from that file *(Kimmo, 2026-11-07: "sprint demo must go into git as
  well")*, so the private-name check scans it like any other file.
- **Designs and mockups** *(Kimmo, 2026-11-08; tool changed to Doop 2026-11-13)*: made in Doop
  through its MCP (canvas `2Wn5inu0zd`), exported as PNG + README to
  `design/` at the repo root. Until drawn they are ticket ideas in `backlog.md`, never
  sprint items or HTML wireframes. Demo pages are reports, not designs, and stay HTML.
- **Where `loop/` lives in the white-label harness.** If Sprint 0 works, the same files become an
  installer component (an offer to the owner, like the MVP loop), not just Botracer's own setup.
