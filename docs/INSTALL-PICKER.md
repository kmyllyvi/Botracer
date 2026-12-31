# The install picker (draft, 2026-10-10)

> The owner sees the parts the installer would put in their repo, on one high-level map, and
> ticks what they want before anything is written. The installer then installs exactly that.
> Gap N126. Companion to [`LEVEL-TABLE.md`](LEVEL-TABLE.md) (which decides the pre-ticks) and
> [`../plugin/v0/INSTALL.md`](../plugin/v0/INSTALL.md) (which installs). Wireframe:
> [`install-picker/wireframe.html`](install-picker/wireframe.html). **Scope: v1 only.**

> *2026-11-14 (IN-3):* the picker speaks **modules** and **parts**. A module is a tile (Intake,
> Build, QA, Watch, Insight), named by its job; a part is a card inside one, as listed in
> `plugin/modules/*/module.json`. Core is the floor, never a tile: [`MODULES.md`](MODULES.md).
> Card ids don't change. The count reads *4 modules · 8 parts picked* (Botracer's own answers:
> Intake 2, Build 3, Watch 1, Insight 2); in all there are 5 modules, of which QA is *coming*,
> and 17 parts, 3 of them in Core.

## Parts are things you'd recognise; safety is the floor under them

*(Kimmo, 2026-10-10: "I'd expect something like: Product agent, developer agent, backlog, Slack
connector, agent KPIs and monitoring agents, Sentry and Sentry triage agent, workflow file for
development session orchestration". The same lesson as N118.)*

The owner picks **modules**, and inside each the **parts**: agents, files they work in,
connections and monitoring. Each module says what it's for in one sentence and *n of m* parts
picked. Each part says what it does in one plain sentence and **who does the work** (you, an AI
agent, a script, a service). File paths are behind a *what it puts in the repo* fold. Row letters
never appear on a part. A module is on when any of its parts is; it has no tick of its own to store.

The **safety layer** isn't a set of parts. It's the floor under the modules (Core), *always
included*, listing what's switched on and why in plain words, with Agent instructions and the
Lesson agent. The owner doesn't pick these one by one: the level table and the picks decide them.
The level table still decides, as before:

- **A part your design needs** (today only *Alerts + run log*, when a step runs unattended,
  rows F/G) starts ticked and says why. Unticking it is an **N35 waiver**: name, reason, a date
  to look again. Its tripwire warns and never blocks. *Install* stays off until the waiver is filled in.
- **A part can pull in safety.** The dev session workflow turns on *replay on model changes*
  even with no model step, because a loop merging alone needs it.
- **Anything not built in v1** is still shown, greyed, saying *coming* (the QA module with its
  Black-box tester, the Slack connector, Doc checks, Cross-checks, approval before money moves).
  Hiding it would make the picture look more complete than the layer is.
- **Presets:** *Safety layer only*, *Recommended* (backlog, product, developer and reviewer
  agents, alerts, KPI dashboard), *Everything in v1*.

## Modules and their parts

| Module | Part (key) | Kind | Who does the work | Needs | Mode | What it puts in the repo |
|---|---|---|---|---|---|---|
| Core (floor) | Agent instructions (`rules`) | file | read by every coding agent | | both, **always** | `AGENTS.md`, or one marked block (N121) |
| Core (floor) | Lesson agent (`lesson`) | agent | an AI agent, from your correction | | both, **always** | `playbooks/lesson.md`, `LESSONS.md` |
| Core (floor) | Doc checks (`docchecks`) | script | a script; drift becomes a proposed fix | | coming | |
| Intake | Backlog (`backlog`) | file | you and the agents | | both | `intent.md`, `backlog.md`; on existing code, adds to yours if they're there |
| Intake | PM (`pm`) | agent | an AI agent, you confirm | Backlog | both | `playbooks/pm.md` |
| Intake | Slack connector (`slack`) | connection | a bot in your workspace | | coming | (Trial-B bed first) |
| Build | Developer (`dev`) | agent | your coding agent, at the keyboard | Backlog | both | `playbooks/dev.md` + adapters |
| Build | Reviewer (`reviewer`) | agent | an AI agent, never the author | | both | `playbooks/reviewer.md` + adapters |
| Build | Dev session workflow (`workflow`) | file | a script driving your coding agent | Backlog, Developer, Reviewer; turns on replay | both | `loop.mjs`, `guard.mjs`, `autonomy.json` (paused) |
| Build | GitHub Actions (`ci`) | connection | your CI host | | only with a host | `.github/workflows/harness.yml` |
| QA (coming) | Black-box tester (`blackbox`) | agent | an AI agent that never sees the code | | coming | |
| Watch | Alerts + run log (`alerts`) | monitoring | a script; a named person gets the alert | | both, **design: F/G** | new repo: `src/ops/`, `ops.json`; existing code: an alert route |
| Watch | Error tracking (`tracker`) | connection | the tracker you pick: Sentry, Rollbar, GlitchTip, or your own | Alerts | both | `src/ops/errors.ts` (DSN) |
| Watch | Triage agent (`triage`) | agent | an AI agent | Alerts, Backlog | both | `triage.mjs`, `playbooks/run.md` |
| Watch | Cross-checks (`crosschecks`) | connection | a script, once both sides are connected | | coming | |
| Insight | KPI dashboard (`kpis`) | monitoring | a script; the measure agent refreshes it | | both | `harness/dashboard/`, `playbooks/measure.md` |
| Insight | Weekly report (`report`) | monitoring | a script, from the run log | | both | `report.mjs` |

**Safety layer (the Core floor):** off switch + runbook · commit checks · examples + proof · status ledger
(always) · replay on model changes (a model step, or the dev session workflow) · tripwires (new
repos) · approval before money moves (coming: a *Decide* item and a warning for now).

**Error tracking is one part, not one per tool** *(Kimmo, 2026-10-11: "there's a lot more than
Sentry")*. The part carries a tool: **Sentry**, **Rollbar**, **GlitchTip** (open source,
Sentry-compatible) or *another, you name it*. Sentry first because of SDK coverage; the other two
because they differ on what an owner cares about (price, self-hosting). The three are a
judgement, not a survey; swap one if the owner's stack says otherwise. First named pick:
Better Stack, for a trial project (Kimmo, 2026-10-11). What changes per tool is only the
secret names, the SDK and how triage reads issues back; the scrub, the fingerprint and
`reportError` are the harness's and don't.

**The Reviewer is one part, with a choice of who reviews** *(Kimmo, 2026-11-25, Q49: "make it
visual during installation that it's needed but you can also use Claude ship")*. What is needed is
the rule *every change is read by someone who didn't write it*; who does the reading is a choice
on the card, the same way Error tracking carries a tool:

| Who reviews | Shown when | What the install writes |
|---|---|---|
| **Botracer's reviewer** (default) | always | `playbooks/reviewer.md` + adapters, as today |
| **Claude Code Review / Claude Ship** | the repo is on GitHub and the owner says they have Claude Team or Enterprise (never inferred) | `REVIEW.md` pointing at `LESSONS.md` and the *In force* rules; a *Finish setup* item: turn on Code Review for this repo |
| **Your own PR review, as you do it today** (people, or a review tool) | always | nothing per repo: reviewers are picked per PR, not at install *(Kimmo, 2026-11-25)*. `AGENTS.md` already says to review against `LESSONS.md` and the *In force* rules |

- **The card says it's needed.** Recommended ticks it; unticking it is a waiver (who, why, a date),
  like Alerts when the design needs it. The card reads *Needed: every change read by someone who
  didn't write it. Who does it is your choice.*
- **With the dev session workflow on**, `reviewer.md` is written whatever the pick, because the loop
  reviews on its branch before any PR exists (G11 step 6). The card says *Ship reviews your PRs on
  top*.
- **Findings don't come back by themselves** from Ship or another tool: they are PR comments, not
  backlog items. The card says so, and that real findings go to the Lesson agent like any
  correction.
- **Ship's Approvals is not this card.** Its approval policy file is a separate, later question
  (it decides merges, which the owner does today).

**Dependency rules.** Ticking a part ticks what it needs and says *also added*. Unticking one
that others need lists what goes with it before it happens. Tool adapters follow the coding
tools named in Step 0; they're never a part. A dependency can cross modules (Triage in Watch
needs Backlog in Intake); the needed part's module then shows as on too.

**Mode.** *New repo only* parts are greyed on existing code with the reason. The backlog isn't
one of them *(Kimmo, 2026-10-15: "Installer needs to check if such files exist or not. If they
exist installer should probably edit files rather than overwrite")*. On existing code the
installer looks for an `intent.md`, a `backlog.md` or a file doing the same job. If one is there,
it asks once to add to it (owner's lines unchanged, new entries in its format); if none is, it
writes them. The part says which: *adds to your `tasks/todo.md`* or *new `backlog.md`*. So the
PM, the Developer and dev session workflow are open on existing code too. Rules:
`INSTALL.md` G8 *On existing code*.

## Where it sits in the install

```
Step 0  Before anything ─┐
Step 1  Assess           ├─ unchanged: the pre-ticks come from these, so the picker can't come first
Step 2  Baseline         ┘  (before row, cases)
Step 3  Level ──────────── the picker: rows fired → pre-ticks → owner ticks → harness/choices.json
Step 4  Wrap  ──────────── installs only what choices.json lists, in dependency order
Step 5  Prove ──────────── seeds regressions only for installed parts; a waived part is a blind spot
Step 6  Hand over ──────── the after row; RUNBOOK lists every waiver and its revisit date
```

Today's Step 0 questions that only exist to switch something on (helpers, the loop's autonomy
level, Sentry) move into the picker. Step 0 keeps the ones about the target and its people,
including which coding tools they use, which decides the adapters.

## Two views, one file

The picker is a **view over `harness/choices.json`**, not a separate source of truth.

- **In conversation** (the default, and the only one the sim can drive): the installer prints
  one line per module with its parts indented and their pre-ticks, then one sentence on the
  floor (Core and the safety layer), and asks for changes in one turn. The wireframe's
  *Conversation* tab shows the wording (still in lanes; it predates modules).
- **As a page** (later): a local HTML page that writes the same file. Built only after the
  conversation version passes a sim batch.

The file is version 2: the same card ids, grouped under their module (`MODULES.md` → *What
`choices.json` records per module*). `node harness/bin/modules.mjs --choices <file>` checks it.
*Until IN-4, `INSTALL.md` Step 3 still writes version 1 (`components`, one flat list); IN-4 moves
it to this shape.*

```json
{
  "version": 2,
  "mode": "greenfield",
  "decidedBy": "Sam",
  "decidedOn": "2026-10-10",
  "core": {
    "rules":  { "on": true, "why": "always" },
    "lesson": { "on": true },
    "safety": { "off": "on", "checks": "on", "cases": "on", "status": "on",
                "replay": "on", "tripwire": "on", "approval": "notInV1" }
  },
  "modules": {
    "intake":  { "backlog":  { "on": true },
                 "pm":       { "on": true },
                 "slack":    { "on": false, "notInV1": true } },
    "build":   { "dev":      { "on": true },
                 "reviewer": { "on": true },
                 "workflow": { "on": false },
                 "ci":       { "on": false } },
    "watch":   { "alerts":   { "on": false, "why": "design: row G",
                               "waiver": { "by": "Sam", "reason": "nothing deployed until v2", "revisit": "2026-12-01" } },
                 "tracker":  { "on": false },
                 "triage":   { "on": false } },
    "insight": { "kpis":     { "on": true },
                 "report":   { "on": false } }
  }
}
```

That's *3 modules · 5 parts picked* (Intake, Build, Insight), on the Core floor.

The installer reads it when it writes the *after* row (*installed as chosen*) and the waiver list;
`status.mjs` doesn't read the file itself. It sits under `harness/`, so removing the layer removes it.

## Decisions for Kimmo

1. **Error capture without the triage agent.** G12 writes the error seam at every level today.
   Proposed: the error seam comes with *Alerts + run log*; the *Triage agent* that turns errors
   into backlog items is a pick.
2. **Agent instructions are always on.** On existing code the owner can already refuse the
   block (N121), and the result is *no agent sees the layer's rules*. Proposed: the part stays
   ticked and shows the refusal as its state.
3. **The dev session workflow turns on replay.** Proposed: yes, hard. A loop that merges on
   its own with no replay is what the layer exists to stop.
4. **PM and Developer on existing code.** *Decided (Kimmo, 2026-10-15):* the
   installer checks for the files and adds to them if they exist, otherwise writes them. Still
   open: a tracker outside the repo (Linear, GitHub issues). v1 has no connector for one, so the
   part asks for a file or stays off.
5. **Where the page lives** once it's built: in the target (`harness/choose.html`) or as part of
   the FDE's Step 5 hand-over. Not needed for v1.

## Sim check (red first)

Fixture: new repo, one model step, unattended, money mark. The simulated owner takes
*Recommended*, adds the lesson agent, and drops *Alerts + run log* ("nothing deployed until
v2"). Passes when:

- `harness/choices.json` exists and is valid, with the waiver's name, reason and date;
- the run tripwire **warns** on a planted Dockerfile, naming the waiver, and doesn't block;
- the shape, next, reviewer, lesson and measure playbooks and the dashboard exist; no
  `loop.mjs`, no `triage.mjs`, no `src/ops/`;
- replay and tripwires are on (a model step), and the approval shows as a *Decide* item;
- `RUNBOOK.md` lists the waiver with its revisit date.

Expected red on today's INSTALL.md: no `choices.json`, and the run seam built anyway.
