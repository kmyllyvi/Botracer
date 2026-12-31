# AGENTS.md

This file provides guidance to coding agents (Claude Code, Codex, and similar) working with code in this repository.

## What this is

**Botracer Designer** — an agentic-workflow / SDLC pipeline builder, n8n-style: drag nodes onto a
canvas, wire them together, and get a live subscription-vs-API cost estimate for the agent
steps. It designs human-agent workflows (which steps are agents, which are deterministic tool calls,
which need a named human) and is the Designer half of Botracer, shipped inside the app and kept
usable on its own as the demo.

## Where this is going

The primary user is Kimmo, and the primary use is thinking: working out which steps of a real
workflow should be agents, which are deterministic tool calls, and which need a named human.
The goaheadand.dev demo is a **constraint, not a second goal** — it means "stays openable from
a single file, legible in 30 seconds", and it is never a reason to add product furniture
(accounts, onboarding, settings panels).

**The tool itself is staged crawl/walk/run, and it is firmly in crawl.** Crawl is what exists
now: local, single-file, single-user, no MCP, nothing shared. The only job in this stage is to
improve the building blocks and the editing experience until Kimmo actually reaches for it to
think with. Whether it becomes a real product at any scale is a question deliberately deferred
until then — so treat everything below as the walk/run vision, useful for judging whether a
change points the right way, and **not** as a backlog to start working through. An agent that
proposes MCP wiring, schema versioning, variant lineage or a backend during crawl is answering
a question nobody has asked yet.

The direction that matters *later*: **the pipeline document becomes LLM input, not just a save
file.**
You describe a workflow you actually run, hand it to a model (pasted today, possibly over MCP
later), and get back automation proposals at three levels of ambition — **crawl / walk / run** —
which you then edit on the canvas. The cost engine is what makes those three comparable: one
workflow, three strategies, three monthly costs and breakevens side by side.

That reframing has consequences worth knowing before building anything:

- **The JSON is a contract, not an implementation detail.** Something outside this codebase
  reads and writes it, so schema changes are breaking changes. This is now real: the document is
  `format: "gate-and-ledger/v3"` (subscriptions moved to the pipeline level, one minutes
  field per human step — decision 08, narrowed by decision 62), `format` is read and validated on import (`ACCEPTED_FORMATS`,
  `validatePipeline`), and each export carries a self-describing `legend`. BL-006's `iteration`/
  `perIteration`/`people` (decision [16](docs/design/decisions/16-iterations.md)) are a **deliberate, written
  exception** to that bump rule — additive fields that change how an existing key (`runs`) is
  read, staying `v3` anyway because there is one reader build and the pasted-model-output path is
  re-validated. Read decision 16 §1.5 before citing this as precedent for a future field; the
  exception is scoped to this one case and doesn't carry over automatically.
- **The document must be legible to a reader with no access to the UI.** Largely handled now:
  `validatePipeline` accepts human-readable type aliases (`type:"human"` → `gate`) and semantic
  ids, enforces the `config.fields` `{label, value}` shape, and every export embeds a `legend`
  documenting the node types (including `gate` = "Human actor") and field shapes. Remaining gap:
  UI-created nodes still default to `n1`/`n2` ids, and `gate` is still the wire name — documented,
  not renamed (see Node types). This mattered more than any canvas feature, which is why it went first.
- **A workflow records what it is *for*.** The pipeline now has a `purpose` field (v2), surfaced
  in the UI and carried in the document — the most important input to "what should we automate
  here". `validatePipeline` warns when it's missing, since a reader without the canvas can't infer it.
- **The unit of analysis is the process, not the step.** Crawl/walk/run are three designs for
  the *whole* process — three answers to "how automated is this end to end" — not three opinions
  about an individual node. So variant lineage was core, not polish, and now exists: every
  pipeline may carry a top-level `process` string naming the real-world process it's a design of
  (decision [33](docs/design/decisions/33-variant-lineage-and-comparison.md), BL-007a), grouped by
  `slug()`-normalized value rather than by pointing at another pipeline's id (an id `pipelineDoc()`
  never even exports, and `validatePipeline` re-mints on every import — see Export/Import). Since
  decision [67](docs/design/decisions/67-project-workflow-level.md) the group is **Project × Workflow**: an optional
  top-level `project` string sits above `process` (the UI calls `process` "Workflow" and `level`
  "L0–L3"; wire names and values unchanged), and the group key is both, slugged. The
  Compare view (see Architecture below) reads that grouping to show up to four variants of one
  process side by side — total cost, Δ vs. the group's baseline, and, kept deliberately as two
  separate numbers rather than one, **how many human touchpoints and how many handoffs survive**
  at each level of ambition (decision 29 §4's distinction, carried through). Batch paste (a bare
  array or `{ pipelines: [...] }`) still imports several variants at once and now becomes a group
  automatically the moment each member states the same `process` value — no import-time inference,
  the value has to actually be in the file.
- **MCP moves the source of truth out of `localStorage`.** An MCP server cannot read browser
  storage — it is origin-scoped. If an agent ever drives this tool, pipelines have to live as
  files on disk with `localStorage` demoted to a cache. Export/Import is that bridge; treat it
  as load-bearing rather than a convenience.

Explicit non-goals, for now:

- **Not an orchestrator.** This tool does not run pipelines and does not call models. It designs
  and prices them. Execution is a different product, not this one growing up.
- No accounts, no multi-user, no collaboration, no sharing backend.
- No pan/zoom, minimap, or general diagramming polish that doesn't serve the above.

**Shipped (BL-007a, decision 33):** paste the process into a model by hand, get three pipeline
JSONs back with the same `process` value and different `level`s, import them (batch paste already
accepts an array or `{ pipelines: [...] }`), and compare them on the Compare view — total cost, Δ
vs. the group's baseline, touchpoints and handoffs kept as two separate numbers, side by side, up
to four columns. Still deliberately not built, because each is genuinely bigger machinery than a
grouping field and a read-only table: no merge (nothing combines two variants), no diff (no
step-level correspondence between variants, ever — that's the guardrail this feature is built to
respect, not to erode), no derived-variant generation (Compare never proposes or drafts a variant;
the three documents still arrive from a model by paste), and no cross-variant editing (Compare
writes nothing).

## Running it

No build step, no dependencies, no package.json. It's a single self-contained `index.html`
(inline `<style>` and `<script>`). **It runs two ways (Q57, decision
[87](docs/design/decisions/87-designer-in-the-app-shipped.md)):** for an owner, inside the Botracer app
(`plugin/app/`, Home → **Workflows**), which serves this same file for one repo and saves that repo's
`project.botracer`; and as the **demo**, opened directly from `file://` with no server, on browser storage.
Kimmo, 2026-11-30: "the demo is always separate from the app", so the plain-file way is kept on purpose and
nothing may make the page need the server. The only network dependency is a Google Fonts stylesheet link (Inter Tight 400-800 +
IBM Plex Mono; one `<link>`, decision [74](docs/design/decisions/74-direction-a-reskin-shipped.md)); everything
else is vanilla JS/CSS. The look is **Direction A "Swiss signage"** (decision 74): square corners, 2px
ink borders on primary surfaces, no soft shadows, 11px uppercase captions, mono for money and numbers.
The semantic tokens (`--bg/--surface/--text/--accent/--type-*`) keep their names and are remapped in all
three theme blocks, with the spec's own names (`--ink`, `--rule`, `--lane`, `--yellow`, `--cobalt`,
`--orange`, `--green`, `--hl`) beside them; the reskin overrides sit in one marked block at the end of the
`<style>` (search "Direction A"); decision [75](docs/design/decisions/75-direction-a-visual-slice-shipped.md) adds a second marked block after it (the Add rail, card trim, expanded card, Tools and Compare); decision [79](docs/design/decisions/79-must-fix-ui-checks-shipped.md) adds a third, "ux/38" (one-row header, stacked Iteration row, square 2px-ink empty states, 300px expanded card, wires, selected step) and decision [80](docs/design/decisions/80-later-ui-checks-shipped.md) a fourth, "ux/39", at the very end (one focus-ring family, Purpose clamp, Key `<details>`, run-line focus rect). Type colours: agent cobalt, human actor orange, tool green, augmented a
50/50 cobalt/orange split (`--split-fill`, fills only; text and SVG use a solid blend), trigger/output ink.

There is no build or lint tooling. The one test tool is the **golden runner** (WFD-GOLDEN-RUNNER, BL-017 step 1),
outside `index.html`, with no package.json and no npm dependencies: `node designer/tests/golden/run.mjs`. It drives
the system Google Chrome headless over the DevTools protocol (Node's built-in WebSocket), loads the page as the app
serves it (decision 87: `plugin/app/server.mjs` on a free port, a throwaway repo, an empty `project.botracer` per case,
and at the end checks the page saved it; `--file` loads `designer/index.html` from `file://` instead, the demo) with a
fresh profile, pastes each golden case (`loop/publish/golden/*.json` plus the Scrum seed) through
`#btnPasteJson`, and compares the figures the page displays with `designer/tests/golden/expected.json`, which is
transcribed from the confirmed table in `loop/publish/WFD-golden-cases.md`, never from the page. Exit 0 = all match,
1 = drift (per-figure expected/page diff printed), 2 = skipped, no Chrome (set `CHROME_BIN` to point at one), 3 = runner
or page error. Round 2 (G7-G12b, `loop/publish/golden/round2/*.json`, keys in `loop/publish/WFD-golden-cases-2.md`, expected
values in `expected-round2.json`, decision 82) runs in the same command; `--round 1` or `--round 2` runs one round. Chrome does not
start inside the Bash sandbox, so run it outside it. Run it before committing a change that touches a formula or an Analysis figure.
The second test tool is the **top-bar layout test** (decision 89, H18): `node designer/tests/topbar/run.mjs [--widths 1000,1280,...] [--shots <dir>]`, same Chrome driver, no dependencies. It measures the bounding boxes of Project, Workflow, Level, Undo, Redo, Layout, Level menu and File (no intersections, captions above their own select, selects on one row, buttons on one line, nothing clipped or past the edge) with the designer standalone from `file://` and embedded in the app's Workflows tab, at 1000, 1280, 1440 and 1920. Run it outside the Bash sandbox; run it before committing a change to the header. If a figure changes on
purpose, the table is confirmed first (PM), then `expected.json`; never edit `expected.json` to match the page.

### When to leave single-file (the trigger)

The single-file rule is a **packaging** decision (open from `file://`, no build step, legible
demo), not a statement against separation of concerns. The concerns are already separated
*logically* — the source regions below (persistence, rendering, connections, cost calc,
export/import) are real seams; each owns its state and doesn't reach into another's. What the
single file gives up is **enforced** boundaries: it's an IIFE of functions over shared mutable
state (`nodes`, `conns`, `pipelines`), so those seams hold by convention, not by the language.
Editing discipline is therefore load-bearing — never let one region mutate another region's
state, so that a future split is a mechanical extraction, not an untangling.

Do **not** split into modules / add a build step during crawl — that's premature machinery,
the same trap the crawl guardrail warns about. Split when the constraint stops paying rent,
which is specifically:

- **the trigger:** we commit to *walk* — i.e. the pipeline JSON becomes a real contract read
  by something outside the browser (the LLM-input direction: `format` validated on import,
  schema versioning, an MCP server). At that point the schema/validation wants to be its own
  testable unit with actual import boundaries, and "no build step" has earned its retirement.
- Or sooner if the file grows big enough that locating a concern costs real time, or a concern
  genuinely needs isolated unit tests. Neither is true today; `node --check` is proportionate
  to crawl.

Until one of those is true, stay single-file.

*Decision 87 (2026-11-30) and the trigger:* the designs now live in a file in the owner's repo that agents read
(`project.botracer`), which is the "files on disk, `localStorage` a cache" half of the MCP bullet above. It is
deliberately **not** read as the trigger: the server only stores the file, and nothing outside the page validates
or computes on a workflow. The trigger fires when something outside the browser has to (an MCP server, an agent
writing designs the app must accept, the installer reading `project.botracer` instead of `plan.json`).

## Architecture and node types

The source regions of `index.html` and every node type, with the rules each one keeps, are in
[`docs/architecture.md`](docs/architecture.md). Read the part you are changing before you edit it. What holds everywhere:

- **The saved and exported pipeline JSON is a contract.** A field keeps its meaning once shipped; a reserved field is never given a new one; old files still load (migrate on load, never on save).
- **Absent means "not estimated", never zero.** An empty or invalid input is stored as absent, not `0`.
- **Regions don't reach into each other's state** (see *When to leave single-file*), so a later split stays mechanical.
- **Typing in a field patches in place** (`renderInspector()` only, never `renderNodes()`); structural changes re-render and persist.
- **A figure the golden runner checks changes only after its table is confirmed**; never edit `expected.json` to match the page.

## Known rough edges (intentional, for a POC)

- No pan/zoom, no node-overlap prevention. Nothing stops a cycle being drawn on the canvas — BL-014a
  (decision [51](docs/design/decisions/51-cycles-as-rework-shipped.md)) only reads a cycle correctly once it
  exists (as a rework loop, excluded from chain/rank/tie, kept in handoffs/pickups/fan-in/cost);
  there is still no warning or block at connection time, and no pricing for a loop's own repeat
  cost (BL-007c stays open).
- Schema versioning is light: `format` is read and `ACCEPTED_FORMATS` gates v1/v2/v3, and there is
  now **one** real migration (`migrateLegacyDocument()` / `migrateStoredPipeline()`, decision 08) —
  moving per-node subscription prices to the pipeline level and merging the two legacy minutes
  fields into `config.manualMinutes`. There is no migration registry and no chained migrations; if
  a second migration is ever needed, that is the signal to leave single-file (see "When to leave
  single-file" above), not a reason to build one in place. Pre-`fields` exported JSON with
  `note`/`owner` config keys imports without crashing but silently shows no custom fields
  (`n.config.fields || []` guards this) — the old keys aren't upgraded into the `fields` array.
- Pricing in `MODELS` is a placeholder, explicitly labeled as such in the node UI, meant to be
  edited by hand rather than fetched or kept current automatically.
