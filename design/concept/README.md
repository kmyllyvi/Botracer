# Signage: a visual concept for project pictures

A reusable look for any project visualisation: roadmaps, flows, dashboards, wizards, reports.
It's distilled from the Botracer frames in Doop (Direction A "Swiss signage": the designer canvas,
Analysis, the installer page, the dashboard roadmap and the X-check draft), with the
project-specific parts taken out.

| File | What |
|---|---|
| `signage.css` | The paste-in stylesheet: tokens, type, surfaces, role and state classes, chips, buttons, pips |
| `01-concept-sheet.png` | The concept sheet, 1440 wide at 2x |

Doop source: canvas `2Wn5inu0zd`, page "Concept — Signage (reusable)", frame "Signage · Concept
sheet (1440)". The canvas also holds the same rules as **tokens** and as the style guide
**`signage`**, so any agent drawing on that canvas picks them up.

## The idea

A project picture should answer three questions from across the room:

1. **Who does the work?** The role colour, on a top bar or a small square.
2. **How far along is it?** The fill or outline of the whole shape.
3. **What needs you now?** Yellow, once per view.

The same three hues do both jobs. Role colour sits on a **bar**. State colour **fills or
outlines the whole shape**. That keeps them from clashing.

## Tokens

| Token | Hex | Job |
|---|---|---|
| `bg` | `#FFFFFF` | Page ground |
| `ink` | `#111111` | Text, 2px borders, the dark floor band; role *file / trigger / output* |
| `ink-2` / `ink-3` | `#555555` / `#8A8A85` | Secondary text / disabled and not-confirmed text |
| `lane` | `#F2F2F0` | Quiet fill: lanes, chips, code, the inside of a tile |
| `lane-line` | `#BDBDB8` | Dashed outlines for not confirmed / coming |
| `rule` | `#DDDDDD` | 1px row dividers |
| `yellow` | `#FFC400` | The one accent: now, selected, main action, *needed* |
| `hl` | `#FFF6CC` | Wash behind the panel that explains the selection |
| `cobalt` | `#2747D9` | Role: AI agent. Also eyebrow labels |
| `orange` | `#E8562A` | Role: human. State: waiting on a decision, broken |
| `green` | `#1E8E5A` | Role: tool, script or service. State: done, confirmed |

Type: **Inter Tight** 400–800 for words, **IBM Plex Mono** for money, counts, ids, dates, paths
and code. Scale 48 (hero number, mono) · 36 (page title, 800, −.03em) · 22 · 16 (card title, 700) ·
14 (body) · 12 (meta) · 11 (caps captions, 600, .08em). Spacing 4 · 8 · 16 · 24 · 40 · 64.
Every corner is square.

Long reading text (the app chat's answers, question line and input box) is **Inter**, the same
family with normal spacing, at 14px with line height 1.55 and a reading width of at most 70ch; code
in it stays IBM Plex Mono 13px. Inter Tight is a display cut and reads cramped in long passages.
The dashboard and reports use the same reading face for their long text (Q43). *(H38, 2026-12-14)*

## The two grammars

**Role** (who does it): an 8px top bar on a 2px ink box. Agent cobalt, human orange, tool green,
file or output ink. A step shared by an agent and a person splits the bar half and half. If a
project has other actors (team, vendor, system, document), rename them but keep four and keep
their hues.

**State** (how far along), counted from the data and never set by hand:

| State | Shape |
|---|---|
| Done | Filled green, white text |
| In progress | Filled yellow, ink edge |
| Confirmed, not started | White, ink outline |
| Waiting on a decision | White, orange outline; names the decision (*Waiting on D2*) |
| Draft · coming · not confirmed | White, dashed grey outline, grey text |

**Urgency** is an ink shape, not a colour: filled triangle = alert, open diamond = attention,
open circle = nothing found. A yellow *NEEDED* mark flags something required and missing. Soft
yellow or red glows are the only blur, and only on a run line.

## Pattern kit

Pick by the question the picture answers.

| Pattern | Answers | Use for |
|---|---|---|
| A · Stage bar | Where am I in a fixed sequence? | Wizards, phases, release gates |
| B · Snake roadmap | What's done, next, stuck? | Milestones and goals; rows turn back and forth |
| C · Run line | Where does one run wait, and on whom? | Processes, pipelines; people lane over automated lane, hatching = waiting |
| D · Lane board | Who does what, in which phase? | Workflows, org charts, architecture |
| E · Ledger | What's in the list, and its state? | Backlogs, findings, checklists |
| F · Number band | What's the bottom line? | KPIs, scorecards; dark summary band at the bottom |
| G · Detail split | What exactly is this one thing? | Inspectors, drill-downs; left half in `hl` |
| H · Ask card | What does a person need to decide? | Findings, questions, approvals; answers are buttons |

**Page skeleton** (1440, 64px gutter): top bar with the lockup (yellow square mark, product word,
the half or view under it), breadcrumb and a black context tag; one picture; its details; a right
rail when something needs a person; a dark floor band for totals or the always-on base. Each
section opens with a 2px ink rule, a title, and a caps caption on the right.

## Rules

Do: square corners, 2px ink on primary boxes · one yellow thing per view · colour a shape only if
it means role or state · mono for every number you'd compare · show where a figure comes from
("counted from backlog.md") · a legend on every picture that uses colour · plain sentences and
owner-facing names.

Don't: soft shadows, rounded cards, gradients · yellow as decoration · a fourth hue (add a shape
or a pattern instead) · emoji or Unicode symbols as icons (use inline SVG) · states set by hand
that the data could count · caps for sentences · free-text answers where buttons would do.

## Using it on another project

Link the fonts, paste `signage.css`, and build from the classes: `.card[data-role=…]`,
`[data-state=…]`, `.cap`, `.mono`, `.chip`, `.tag`, `.mark`, `.btn`, `.btn-main`, `.seg`, `.pips`,
`.floor`, `.detail`. Swap the lockup word. In Doop, copy the tokens and the `signage` style guide
to the new canvas, or point the agent at this folder.

Relation to `direction-a/`: Direction A is Botracer's own look. Signage is the same language
written so other projects can use it. If the two drift, Direction A wins for Botracer.
