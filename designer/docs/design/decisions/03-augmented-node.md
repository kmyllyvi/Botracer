# 03 — Augmented node (person + AI, both-ways cost)

> Owner: data · Date: 2026-09-11
> Built from: [../ux/01-cost-first-redesign.md](../ux/01-cost-first-redesign.md) (§B/C/D — the
> Augmented node is the 2nd slice) and [../pipelines/01-cost-model.md](../../../pipelines/01-cost-model.md)
> (the augmented row of the cost table). Builds on
> [02-savings-math-ui.md](02-savings-math-ui.md).

## Finding

The tool priced five node types; a workflow where a person and an AI share one step (a copilot
pattern) had no way to be represented except as two separate nodes or a fudged agent/gate. The
approved slice adds a sixth type, `augmented`, that costs **both** ways at once: the model cost
(like an agent) plus the surviving human share of the step's minutes (like a gate, scaled down).

This entry inherits code that was already written in the working tree before "data owns all
code" was a standing rule (see git history). My job here was to verify it rigorously, close one
real gap, fix one small legibility bug, and document — not rebuild.

## Shipped

- **Sixth type, additive.** `augmented` added to `BLOCK_DEFS` (positioned after agent, matching
  the palette order in the UX spec), `ICONS.augmented`, `TYPE_LABEL.augmented = "Augmented"`.
  `TYPE_ALIASES` accepts `copilot`, `copiloted`, `human-ai`, `human+ai`, `assisted`,
  `augment`, `ai-assisted` (case-insensitive) as synonyms.
- **Theming.** `--type-augmented` / `--type-augmented-bg` tokens defined in all three theme
  blocks (bare `:root`, `prefers-color-scheme:dark`, `[data-theme="dark"]`); the node/palette
  icon uses a purple→amber gradient background (blend of agent-purple and human-amber), per spec.
- **Config shape.** `addNode("augmented")` seeds `{ model, mode:"subscription", sub, api,
  minutes:0, humanShare:0.5, manualMinutes:0, fields:[] }` — same shape as an agent node plus
  `humanShare`. `humanShare` is the fraction (0–1) of `minutes` the design still pays as human
  time; default 0.5 is the 50/50 decision from the cost model.
- **Inspector UI.** A dedicated `nodeBodyHtml` branch (model select + subscription/API
  mode-toggle, same widget as agent) plus `costInputsHtml`'s augmented branch: Human share %
  (`costPctRow`, stored as a 0–1 fraction, edited as a whole percent via `data-field=
  "humanSharePct"`), Human min/run, By-hand min/run.
- **Continuous-typing discipline preserved.** `humanSharePct`, `sub`, `api`, `minutes`,
  `manualMinutes` all mutate state in their own `input` listener and call `renderInspector()`
  only — never `renderNodes()` — so focus survives mid-keystroke. The mode toggle and model
  `<select>` are discrete actions and do call `renderNodes()`, matching the existing rule.
- **Cost engine.** `nodeDesignCost()`: augmented = `computeAgentCost(n, runs).current +
  humanCost(minutes × humanShare, runs, rate)`. `pipelineTotals()` counts an augmented node as
  **one** human touchpoint (`designTouch`) — the open question in the UX spec ("0.5 of a
  touchpoint, or 1 shared one?") is resolved as **1 shared**, matching the cost-model doc's
  explicit "augmented counts as a shared touchpoint." The inspector's model-cost budget list now
  filters `agent || augmented` (it shows only the AI-side cost comparison for an augmented node;
  the human-share cost is not duplicated into that list — it only shows in the verdict bar /
  savings summary, which uses `nodeDesignCost()`, the full both-ways number).
- **Import/export contract (additive, still v2).** `validatePipeline`: the model/mode/sub/api
  block now runs for `type === "agent" || type === "augmented"`; `humanInLoop` stays agent-only;
  `humanShare` is parsed and clamped to [0,1] for augmented nodes only, defaulting to 0.5 when
  absent or non-numeric. `pipelineDoc()`/export shape is unchanged (additive fields inside
  existing `config`, no new top-level keys). `DOC_LEGEND.nodeTypes.augmented` and
  `DOC_LEGEND.cost` document the both-ways formula and the alias names for a reader with no UI.
- **Fixed during this verification pass:**
  - The `validatePipeline` rejection message for an unknown `type` still listed only the five old
    types ("Use trigger, agent, tool, gate (= human actor) or output.") — a document author who
    misspelled `augmented` or hadn't seen the legend would get a wrong hint. Now: "Use trigger,
    agent, augmented (= copilot), tool, gate (= human actor) or output."
  - `DOC_LEGEND.fields` still said only "Agent nodes also use config.model, config.mode...",
    omitting augmented and `humanShare` — stale for a reader relying solely on the exported
    legend. Updated to name both node types and `config.humanShare`.

## Verified

- `node --check` on the extracted `<script>` block: clean, both before and after the two fixes
  above.
- **The gap this task exists to close** — export/import and `localStorage` persistence weren't
  exercised in-browser because the prior session's preview pane used a `data:` URL, which
  disables `localStorage`. Closed by running the **actual, unmodified product functions** (not
  reimplementations) in a Node `vm` context: extracted the `<script>` body verbatim, appended one
  line exposing the relevant functions/state (`validatePipeline`, `pipelineDoc`, `canonicalType`,
  `readDocument`, `saveStore`, `loadFromStorage`, `persist`, `loadWorkspace`, `nodeDesignCost`,
  `nodeManualCost`, `computeAgentCost`) to a test object, and ran it against a minimal
  `document`/`localStorage` stub (Proxy-based fake DOM elements, an in-memory `localStorage`
  backing object). This boots the real app init sequence (`loadFromStorage()` →
  `ensureSdlcDemo()` → `loadWorkspace()` → `renderAll()`) with zero thrown errors, confirming no
  regression beyond the gap itself. Concretely verified, with the real functions:
  - **Persistence round-trip.** Pushed an augmented node (`model`, `mode:"api"`, `sub:123`,
    `api:0.045`, `minutes:40`, `humanShare:0.35`, `manualMinutes:55`, one custom field) into the
    live workspace, called `persist()` (→ `saveStore()` → the fake `localStorage`), cleared
    in-memory `pipelines`/`currentId` to simulate a fresh load, then called `loadFromStorage()` →
    `loadWorkspace()`. All seven fields came back byte-identical.
  - **Export → import round-trip.** Called `pipelineDoc()` on the live pipeline (containing that
    same augmented node), `JSON.stringify`'d it (as Export/Copy does), fed it to `readDocument()`
    → `validatePipeline()` (as Import does). Zero errors, one pipeline came back, and the
    augmented node's `id`, `model`, `mode`, `sub`, `api`, `minutes`, `humanShare`, and
    `manualMinutes` all matched the original exactly.
  - **Type-alias canonicalisation.** `canonicalType()` maps `copilot`, `human+ai`, `human-ai`,
    `ai-assisted`, `assisted`, `augment`, `copiloted`, and case variants (`AUGMENTED`,
    `Augmented`) to `"augmented"`. A document with `type:"copilot"` and `type:"human+ai"` nodes
    imports cleanly via `validatePipeline()` and both come back as `type: "augmented"`; a
    `humanShare` present in the source document survives (`0.4` → `0.4`); a `humanShare` absent
    from the source defaults to `0.5`.
  - **Old-document backward compatibility.** A hand-written v1-style document with **no**
    augmented node and **no** `humanShare` anywhere (trigger → agent → gate(`type:"human"`) →
    output) imports with zero errors; the agent node's resulting `config` has **no** `humanShare`
    key at all (confirming the default is scoped to augmented nodes only and doesn't leak onto
    agents); the `human` alias still canonicalises to `gate`.
  - **Cost-math sanity check**, independent of the earlier in-browser hand-check reported by the
    prior session: `nodeDesignCost()` for `{sub:20, api:0.05, minutes:40, humanShare:0.5}` at
    `runs=500, rate=60` = `20 + humanCost(20min, 500, 60) = 20 + 10,000 = $10,020/mo`;
    `nodeManualCost()` for the same node = `humanCost(40min, 500, 60) = $20,000/mo`. Both match
    the formula in the cost-model doc exactly.
  - All of the above is captured in a disposable test harness in the session scratchpad (not
    part of the repo) — `run_harness.js` (DOM/localStorage stub + `vm.runInContext` on the
    verbatim extracted script) and `verify.js` (the assertions above). 40/40 checks passed.
- **Manual in-browser check reported by the prior session** (data: URL, so no localStorage):
  palette shows "Add augmented step" after agent; adding one, setting minutes=40/humanShare=50%/
  manualMinutes=40 on top of the seeded demo with runs=500, rate=60 read **Manual $33,000 →
  design $13,040 → save $19,960 (60%)**, touchpoints **2 (was 3)**. Re-derived and confirmed the
  arithmetic independently above; not re-run in a real browser this pass (no browser-automation
  tool was available in this session — see Deferred).

## Deferred (still design-only — correctly out of crawl or genuinely not built)

- **Canvas node cost chip** (§C of the UX spec: `$X · ½ human + AI` shown directly on the node
  body). Not built for augmented — and, checked while reviewing, not built for any node type
  today (agent/gate nodes also only show cost in the inspector, not inline). Not a regression
  specific to this slice; flagging so it isn't mistaken for one.
- **Ledger expand-to-formula sub-lines** (§D: `↳ human 50%` / `↳ AI` breakdown rows) and the
  palette `NEW` tag (§B). Pure UI polish, not required for the node to function; left for a
  future slice if Kimmo wants it.
- **`Design with AI` / `Challenge this design` actions and the HAL callout** (§A/§D) — this is
  the live AI-loop / cost-reasoning-engine territory `AGENTS.md` explicitly rules out of crawl
  ("Do not build... a live cost-reasoning engine"). Not attempted.
- **Most-expensive-step highlight** and **per-node `loaded_rate` override** — named in the cost
  model's "where the model is not yet defensible" section as walk-stage, not shipped for any
  node type (pre-existing gap, unrelated to augmented specifically).
- **A real browser round-trip on a `file://` URL.** This session had no browser-automation tool
  available (no Chrome/computer-use MCP loaded, no `playwright`/`puppeteer` installed and I did
  not install one — that would add a dependency footprint for a one-off check). The Node `vm`
  harness runs the actual, unmodified product functions against a `localStorage`/DOM stub, which
  is why I'm confident in the round-trip claims above, but it is not literally "clicked Export,
  clicked Import, watched the DOM" in a live browser. If Kimmo wants that literal check, it's a
  five-minute manual pass: open `index.html` via `file://`, add an augmented node, Export,
  refresh, Import the file back, confirm the node reappears with its values intact.

## Docs reconciled this turn (Keep the docs true)

- `AGENTS.md`: "Node types" now says **six** fixed types and adds a paragraph on `augmented`
  (both-ways cost, `humanShare`, alias list, pointer to this doc). The "Budget calc" bullet now
  notes the inspector's model-cost list filters `agent || augmented` and that it shows only the
  model-cost side. The "Savings engine" bullet now states the augmented both-ways formula, that
  it counts as one shared touchpoint (not 0.5, not 2), and that the top chip is agents + augmented
  + gates.
- `docs/design/ux/01-cost-first-redesign.md` and `pipelines/01-cost-model.md`:
  status headers updated to mark the Augmented node's core mechanic shipped (2026-09-11, links to
  this doc), while explicitly listing the §C/§D polish and the live-AI-loop items that remain
  design-only, so neither doc overclaims.
- `index.html`'s own `DOC_LEGEND.fields` and the `validatePipeline` unknown-type error message
  were both quietly stale (see "Fixed during this verification pass" above) — corrected so the
  exported document and the rejection message a document author sees both mention `augmented`.

Not committed (standing rule — the session commits only when Kimmo asks).
