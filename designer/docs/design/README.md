# Design discipline — how this product gets built with AI

This folder is the shared memory for a small team of Claude Code subagents that help
design **Botracer Designer**. It is not product code. Read this file and the repo-root
`AGENTS.md` before doing any design work here.

## The one idea that shapes everything

Subagents in Claude Code start **cold** and **do not share context** with each other.
So the team is not a conversation — it is a set of roles that read and write **files on
disk**. These documents are the memory that passes between roles and across sessions.
A role reads the current artifacts, does its pass, writes back. If it isn't written down
here, it didn't happen.

This mirrors where the product itself is going (see `AGENTS.md`: the pipeline JSON is a
*contract*, export/import is *load-bearing*). We work the same way we want the tool to work.

## The convergence (why this is worth doing)

The loop we use to *build* the tool is a prototype of the loop we eventually want *inside*
the tool. **HAL** (`hal`) — given a use case and a budget, returns a
priced pipeline design and then challenges it — is goal #4 ("design *with* AI") running
through Claude Code instead of through the product UI. Whatever makes that agent good is a
direct spec for the product's core feature.

## The crawl guardrail (non-negotiable)

`AGENTS.md` states the tool is **firmly in crawl**: local, single-file, single-user, no
MCP, no backend, no schema versioning. Three of the four goals below (journeys, market, AI
cost reasoning) are the *walk/run vision*.

The discipline holds both by splitting **thinking from shipping**:

- Every agent here may **think toward** walk/run and write it down as an artifact.
- Only **one** agent (`data`) touches `index.html`, and it ships **only the
  crawl-safe slice** of an approved artifact. Anything that would add walk/run machinery
  (MCP wiring, schema versioning, a live cost-reasoning engine, a backend) is flagged and
  left as a design doc — never built during crawl.

Design freely. Ship conservatively.

## The team

| Agent | Goals | Writes to | Touches code? |
|---|---|---|---|
| **NEO** (`neo`) | #1 problems, journeys, use cases · #3 market, buyers, pitch | `use-cases/`, `journeys/`, `market/` | no |
| **BELLE** (`belle`) | #2 UI / UX | `ux/` | no |
| **HAL** (`hal`) | #4 design-with-AI: priced pipeline proposals + critique | `pipelines/` | no |
| **DATA** (`data`) | ships the crawl-safe slice of approved artifacts | `decisions/` (log) + `index.html` | **yes — the only one** |

The **orchestrator is you (Kimmo) + the main session**, not an agent. Deciding which lens
runs next is a human judgement call; automating it into a meta-agent is exactly the kind
of premature machinery crawl forbids.

## The loop (one cycle)

1. **Frame** — `neo` turns a real workflow into a `use-cases/` doc + journey.
2. **Design** — `hal` reads the use case and writes a priced pipeline
   design in `pipelines/`, at a stated crawl/walk/run ambition level.
3. **Shape** — `belle` describes how a person would *edit and challenge* that design
   on the canvas; writes to `ux/`.
4. **Challenge** — you (with `hal`) push back on cost, human gates, and ambition.
   `hal` revises in place.
5. **Ship** — only the crawl-safe slice reaches `data`, which edits `index.html`,
   runs `node --check`, verifies in the browser pane, and logs what shipped (and what was
   deferred and why) to `decisions/`.

Not every cycle uses every role. A pure research cycle may stop after step 1.

## Folder map

- `use-cases/` — one file per problem worth solving. Template: `use-cases/_TEMPLATE.md`.
- `journeys/` — narrative user journeys for a use case.
- `market/` — who buys "designing automation for organisations", segments, pitch angles.
- `ux/` — UX specs, critiques, and copy, written against the single-file constraints.
- `pipelines/` — priced pipeline proposals. Template: `pipelines/_TEMPLATE.md`.
- `decisions/` — `data`'s log: what shipped, what was deferred, and why.
- `product/` — MVP framing, epics, key product-architecture notes (e.g. how the AI operates), and
  the `parking-lot.md` of deliberately-deferred ideas. Design-from-scratch with AI:
  `ai-brief.md` (the paste-ready brief a model reads) and `ai-from-scratch.md` (the three
  bridges — Copy AI brief button, on-page format text, link/MCP — and their stages). Analysis /
  feedback page: `pipeline-analysis.md` (what a per-pipeline Analysis view computes — step
  categories, levers, handoffs/pickups, the step-ledger graph, crawl slice) and `critique-brief.md`
  (the paste-ready brief for the AI-written critique, dogfooded by hand).

Files are Markdown, git-tracked, and named `NN-short-slug.md` (e.g. `01-agency-payroll.md`).
