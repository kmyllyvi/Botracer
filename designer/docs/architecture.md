# Designer architecture and node types

*Moved out of `designer/AGENTS.md` word for word (Q50, Kimmo 2026-12-25: keep goals and limits in the agent file, move the architecture notes here). Read the region you are changing before you edit it; the rules written inline below still hold.*

## Architecture

Everything lives in `index.html`, organized into these regions (in source order):

- **Pipeline store** (`pipelines`, `currentId`) — the list of saved workflows. Each pipeline is
  `{ id, name, purpose, project?, process?, level, iteration?, runs, rate, pickupWaitHours?, currency, subscriptions, updatedAt,
  nodes, conns }` (`rate` = loaded rate/hr in `currency`; `subscriptions` = pipeline-level AI seats,
  `[{ plan, seatPrice, seats }]`, default `[]`; `currency` = display symbol, default `"€"`).
  **Project › Workflow › Level (decision [67](design/decisions/67-project-workflow-level.md), shipped per
  decision [68](design/decisions/68-project-workflow-level-shipped.md)):** a document is one Project ×
  Workflow × Level, and finding one is navigation, not a field. `project` is an optional top-level
  string, absent by default and written only when non-empty (blank deletes the key); `process` is the
  UI's "Workflow", `level` is shown `L0 · baseline`/`L1 · crawl`/`L2 · walk`/`L3 · run` (`LEVELS`
  index = the number). **`name` is no longer edited anywhere**: `longNameOf(p)` derives
  `{Project} › {Workflow} › L{n}` (first segment dropped with no project) when the document is *filed*
  (has both a process and a level, `isFiled(p)`), else the stored `name` is the label.
  `persist()` leaves `p.name` as stored; `pipelineDoc()` writes the derived name. The group key is
  `groupKeyOf(p)` = `groupSlug(project) + "|" + groupSlug(process)` (a blank part is `""`, not `slug()`'s
  `"pipeline"` fallback), used by `pipelineGroupOf()`, so two projects that each have "Bug fixing" never
  merge in Compare, the Tools board or the Analysis lane chart. The header's three native selects
  (`#projectSelect`/`#workflowSelect`/`#levelNav`, in the header row, a breadcrumb: Project dim, Workflow bold, Level ink-filled in mono; each caption stacked above its select since decision 79) are rebuilt by
  `renderIdentity()` from `buildCatalog()` on load/switch/create/delete/undo/identity edit; choosing an
  entry calls `switchPipeline()`, and the action entries ("New project…", "New workflow…", "Create L{n}
  from L{m}", a missing L0 = "Create L0 (blank)") act and snap the select back. The open document's three
  values are edited in the inspector's "Where this sits" block (`#projectInput`, `#processInput`,
  `#levelSelect` — Project/Workflow are continuous-typing: `input` → `persist()` only, selects refresh on
  `change`). The topbar `New` button and the free-text name box are gone; Duplicate and Delete stay (as "Duplicate level" / "Delete level…" in the Level menu). **The header is one row in every view (decision [79](design/decisions/79-must-fix-ui-checks-shipped.md), `docs/design/ux/38-must-fix-ui-checks.md` U3; it was three rows under decision [72](design/decisions/72-topbar-three-rows-shipped.md)):** one 64px row (66px with the 2px rule, the same on Canvas, Tools, Analysis and Compare, so the tabs never move): brand, the four view tabs (`#viewToggle`, 40px, active = solid accent), `#workflowTopbarControls` (a `.wf-only-controls` flex group holding only Project › Workflow › Level; Project and Workflow selects are 22ch wide, shrinking to a 14ch floor), a spacer, `#openFileName` (max 16ch, hidden under 1100px) and `#workflowTopbarActions` (a `.wf-only-controls` flex group): Undo/Redo icon buttons plus three menus — **Layout** (Tidy, Stage view; wrapper carries `.view-only-workflow`), **Level** (Duplicate, Copy level, Export level, Delete) and **File** (Copy workflow, Export workflow, Save, Import file…, Paste JSON…, About this file). Every original button id is kept on its menu item. The menu helper (`closeMenus()`, one delegated click and keydown listener, `aria-expanded` on the `[data-menu]` trigger) is chrome only: no `persist()`/`renderNodes()`/`renderInspector()`. A menu item closes its menu on click, so `flashButton()` shows feedback on the menu's trigger. There is no Est. cost chip in the header any more (`drawTopTotal()`/`#topTotal` are gone). `setView()` still only toggles `[hidden]` on the two `.wf-only-controls` groups, so Tools and Compare show brand and tabs only. The one row needs about 1360px of designer width; **below 1360px (decision 89, H18) the row wraps into two lines**: brand, tabs and Undo/Redo/menus on the first, Project › Workflow › Level on the second (`@media (max-width:1359px)` in the "ux/41" block), so no box overlaps another. The wrap matters in the app, where the designer's frame is narrower than the window (about window − 76px; 1204px at a 1280px window). Tools and Compare hide the controls and stay one 64px line. Supported down to the app's 960px window floor (924px frame); below that the phone layout is L5, not built.
  `lastOpenByProject` is session-only.
  `process` (BL-007a / decision [33](design/decisions/33-variant-lineage-and-comparison.md)) is an
  optional top-level string, absent by default, written only when non-empty: it names the
  real-world process this document is a design of, so every crawl/walk/run/baseline variant of one
  process can state the same value and be grouped and compared — see Compare view below. It is a
  name, not an id (`purpose` and `process` differ from `sourceId`/`variantOf` because there is
  nothing to dangle: grouping is by `slug()`-normalized value, matched live in the store, not by
  reference). It enters no cost formula and no structural claim — `isBaseline(p)` is unchanged and
  still reads `level` alone (decision 33 §8.1, a deliberate, recorded deferral, not an oversight).
  `pickupWaitHours` (decision [59](design/decisions/59-handover-wait-estimates.md) / [60](design/decisions/60-pickup-wait-shipped.md))
  is optional: one finite number ≥ 0, the author's **average hours work sits before a person picks it
  up, at every pickup** (clock hours). **Absent means "not estimated", never zero; `0` is a real
  stored value** ("picked up at once"). It is read live from the static `#pickupWaitInput` by
  `currentPickupWait()`, which deliberately does **not** copy `currentRate()`'s `parseFloat(v) || 0`
  (empty or invalid → `null`/absent, never 0); `persist()` writes it when valid and deletes the key
  otherwise, and `loadWorkspace()`/the undo snapshot round-trip the raw input string (absent clears
  the box on pipeline switch, no default). It enters no money formula and no structural count — see
  Analysis view and Compare view for its only readers.
  `iteration` (BL-006 / decision [16](design/decisions/16-iterations.md)) is optional: `{ name, weeks }`,
  e.g. `{ "name": "sprint", "weeks": 2 }`, absent by default and on both seeds. Absent means
  "one calendar month". `runs` keeps its key but widens in meaning: "default times per iteration"
  (per month with no `iteration`) — every step inherits it unless its own `config.perIteration`
  overrides it. `level` (`LEVELS`) is `"baseline" | "crawl" | "walk" | "run"` or `""`/absent
  (default) — one axis, "how automated is this whole process", `baseline` first (decision
  [22](design/decisions/22-baseline-documents-and-honest-categories.md)). `baseline` is behavioural, not
  just a label: it names a document with no design to compare against, so the savings triptych,
  the "(was N)" touchpoint clause and the money-line arrow/percentage are all suppressed for it
  (`isBaseline(p)`, the one predicate every suppression call site reads) — see Savings engine and
  Analysis view below. An unrecognized value warns and drops to `""`, same as before; `format`
  stays `gate-and-ledger/v3` (`level` enters no formula, so an old build drops the value with a
  warning it already emits and prices every figure identically — no bump needed).
- **Active workspace** (`nodes`, `conns`, `subscriptions`, `currency`, `nextId`) — the
  currently-open pipeline's nodes, connections, seat lines and currency symbol, deep-cloned out of
  `pipelines` on load (`loadWorkspace()`), written back on every mutation (`persist()`), and
  included in the undo/redo snapshot (`snapshotWorkspace()`/`restoreSnapshot()`). Node ids are
  per-pipeline only (`n1`, `n2`, etc. via `uid()`), recomputed on load by `computeNextId()` — they
  are not globally unique across pipelines, and don't need to be, since only one pipeline's
  nodes/conns are ever in memory at a time. The active iteration is **not** a workspace variable —
  it's read live from two static inputs (`#iterationNameInput`, `#iterationWeeksInput`) by
  `currentIteration()`, the same way `currentRuns()` reads `#runsInput`; a half-typed pair (one
  field filled, the other blank or invalid) reads as "no iteration" (one month), live, and is
  never persisted as an invalid object. The average wait per pickup is likewise a static input
  (`#pickupWaitInput`, a `.rate-row` after the loaded rate), continuous-typing: its `input` listener
  calls `persist()` only — nothing on the canvas or in the inspector reads it, so no
  `renderInspector()` and never `renderNodes()`.
- **App mode** (decision 87): when the app serves the page it puts `window.BOTRACER` (`repo`, `file`, `name`,
  `hash`, `broken`, `workflows`, `services`) ahead of the script. `APP` is set from it, and the seam is three
  places only: `loadFromStorage()` → `appLoad()` (the file's workflows as stored, or one `blankDocument()` for an
  empty project; the open workflow is a per-repo browser key), `saveStore()` and `saveSvcStore()` →
  `appScheduleSave()` (the whole file, 400ms after the last change, only when it differs from what was last
  written; `POST /api/designer/save` with the hash the page read, refused as a conflict when the file changed on
  disk). The Scrum examples are not seeded in app mode. `appCheckDisk()` on focus raises the `#appBar` (Load the
  file / Keep mine) whenever a file changed on disk, idle page or not: it never swaps the designs on screen silently
  (Kimmo, 2026-12-15); a file that can't be read is never written over. `window.botracerFlush()` is the app's call
  before it closes the frame; it asks the server to commit `project.botracer` at once (otherwise the server commits it
  20 s after the last save, that file alone, never `--no-verify`, not mid-merge, on a detached HEAD or on `develop`/`main`/`master`; Q75;
  `commitProject()` in `plugin/app/lib.mjs`). View preferences stay in browser storage.
  **Private files (Kimmo, 2026-12-15):** `BOTRACER.privates` lists each `private/*.botracer` that git ignores (a file git
  would push is left out), each with its own `file`/`hash`/`workflows`/`services`. `appLoad()` adds their workflows to
  the store; `appFileOf(p)` sends a workflow back to the private file it came from, or to the private file whose
  `project` it shares (a new level, a copy, an import of that client's workflow), else to `project.botracer`. Each file
  saves on its own (`file` in the save body) with its own hash and conflict. The Project select marks such a project
  "· private". Client names stay out of the pushed file this way (AGENTS: no client name in any pushed file).
  `persist()` stamps `updatedAt` only when the document actually changed, so looking at a workflow writes nothing.
  The file is `{ format: "botracer-project/1", project, botracer: { install, createdWith }, legend, services,
  workflows }`, each workflow the stored shape (the export's fields plus `id` and `updatedAt`); the server
  (`plugin/app/lib.mjs`) checks only the format line, ids and node lists, so `validatePipeline` stays here.
- **Persistence** (`saveStore()`, `loadFromStorage()`, `persist()`) — the whole pipeline list is
  serialized to a single `localStorage` key (`STORAGE_KEY = "gateledger.v1"`) on every edit.
  There is no backend; `localStorage` is scoped per browser origin, so pipelines saved from a
  local file won't be visible if this is later hosted at a URL (see Export/Import below). On load,
  `migrateStoredPipelines()` runs the v3 upgrade (moving per-node subscription prices to the
  pipeline's `subscriptions`, merging the two legacy minutes fields into `config.manualMinutes`)
  on every stored pipeline missing a `subscriptions` array — `!Array.isArray(p.subscriptions)` is
  the one marker, so this is idempotent with no version field of its own. A one-time note per
  migrated pipeline is held in memory (`migrationNotes`, never persisted) and shown while that
  pipeline is open. `persist()` writes `p.iteration = currentIteration()` when valid, otherwise
  deletes the key — no migration and no marker for BL-006 (absent already means month, which is
  how every stored pipeline already computes).
- **Seeded examples** (`scrumBaselinePipeline()`) — the baseline and three variants ship built in (the variants are described at the end of this bullet). The baseline is a 19-node, 14-edge
  Scrum SDLC baseline (`pipelines/02-scrum-sdlc-baseline.md`), v3-native (a
  `currency` and a `subscriptions` line). Five of its steps (`refinement`, `planning`, `standup`,
  `sprint-review`, `retro`) carry `config.offFlow: true` (decision 29) — they recur on their own
  clock and hand work to nobody, so Handoffs read 9 and Pickups read 7 on this document, not the 14
  and 12 an earlier build of the seed reported before eight invented ceremony edges were removed
  and replaced with the two real handoffs (`story-write → ticket-board`, `ticket-board →
  implement`) and one honest boundary edge (`prod-deploy → increment`) they were standing in for.
  Its five `tool` steps carry no `manualMinutes` and no "By-hand counterfactual" field (decision 62);
  `fixScrumBaselineAgentMinutes()` strips both from a stale stored copy of the seed on load (scoped
  to `SCRUM_BASELINE_ID`, idempotent, the `fixScrumBaselineLevel()` shape — no other stored pipeline
  is migrated).
  It carries `project: "Example team"` and `process: "Scrum SDLC"` (decision 67), so it lands in a real
  Project › Workflow group on a fresh store; a stored copy from before keeps sitting under "No project"
  (no migration).
  **Crawl/walk/run variants (decision [77](design/decisions/77-u1-first-open-shows-the-saving-shipped.md), `docs/design/ux/37-first-open-shows-the-saving.md`):** `ensureScrumVariants()` (boot, after the baseline fixers) adds `p-scrum-crawl-v1`, `p-scrum-walk-v1`, `p-scrum-run-v1` from `SCRUM_VARIANT_SOURCES`, the verbatim `pipelines/04|05|10-*.json` documents, each built through `validatePipeline()` (so figures equal an import; it calls `autoLayout()`), with `project` copied from the stored baseline (absent stays absent). It is additive only: an id already in the store is left alone (edited seeds are never overwritten), and the placed ids are recorded in the workspace key `gateledger.seeds.v1` (JSON list; not part of the document or export), so a deleted variant stays deleted. The baseline is not under that rule (still re-added on every load). `currentId` changes only on a first-ever run (`seededFirstRun`), where the walk opens; a returning user's open document is never switched. The comparison row gains a `Compare all levels` text button (`.vr-link`, calls `setView("compare")`) when the open document's group has two or more members, and on an L0 document with other members `#verdictFrameNote` adds "Open L2 · walk in the Level box to see the saving."
  It uses a **fixed id** (`SCRUM_BASELINE_ID`) and is
  (re-)added by `ensureScrumBaseline()` on every load if missing, and is also what
  `loadFromStorage()` seeds on first-ever run (storage completely empty/unreadable) — the pattern
  to follow if more built-in examples are added later: give them a fixed id and an idempotent
  `ensureXDemo()` call at the bottom of the IIFE. It carries `level: "baseline"` (decision
  [22](design/decisions/22-baseline-documents-and-honest-categories.md)) — it deliberately has zero
  seats and is the floor the crawl/walk/run variants get measured against, so its Analysis view
  reports cost and structure only, never a savings figure (it is the reference the others are measured against). Two earlier built-in seeds — a
  LinkedIn-post content pipeline and a 10-node SDLC dev workflow — were retired (decision
  [24](design/decisions/24-remove-retired-demo-seeds.md)); a one-time `removeRetiredSeedPipelines()` pass
  also drops any copy of either already sitting in a stored pipeline list from before that change.
- **Node rendering** (`renderNodes()`, `nodeBodyHtml()`, `fieldsSectionHtml()`) — nodes are
  absolutely-positioned `<div>`s rebuilt from scratch on most mutations (full
  `innerHTML` replacement, not a diffing renderer). Each node's `<div class="node">` holds **two**
  shells, a collapsed pill card (`.pcard-collapsed`) and the classic expanded card
  (`.pcard-expanded`), toggled by an `.is-expanded` class rather than being two different
  `renderNodes()` outputs — see "Collapsed/expanded node cards" below. Dragging is a raw
  `mousedown`/`mousemove`/`mouseup` chain, bound to **both** shells' header elements so it works
  identically collapsed or expanded. Continuous-typing inputs (title, cost numbers, field
  values) mutate state directly in their own `input` listener **without** calling `renderNodes()`,
  to avoid losing focus mid-keystroke; discrete actions (mode toggle, model select, add/remove
  field, add/delete node, collapse/expand) do call it or a targeted DOM patch instead — never a
  full re-render for the continuous ones. Keep this distinction if you touch node internals. Gate,
  augmented cards each carry exactly **one** minutes input (`config.manualMinutes`); **agent, tool,
  trigger and output cards carry none** (decision [62](design/decisions/62-by-hand-minutes-on-agent-steps.md)
  / [63](design/decisions/63-by-hand-minutes-shipped.md): the key is withdrawn from agent/tool and
  **reserved** — it must never be given a new meaning there, "supervision time" included; any future
  agent-step human time gets its own key). Its label reads "Minutes per person, each time" on gate
  and "Whole-step minutes per person, each time" on augmented (per person, per occurrence —
  `config.people` multiplies it; on augmented it is the whole step's time and `humanShare` of it is
  what the design pays). An augmented card also renders a read-only `humanShareEchoHtml()` line
  under the input ("= N min of a person's time, each time"), always-rendered wrapper hidden by
  `:empty`, patched live from the `manualMinutes`/`humanSharePct` input listeners (no
  `renderNodes()`) — the same shape as the EXTRA echo. The "people cost" rate-row hint reads "prices
  every human step's time". On gate/augmented cards only, a
  read-only line (`extraMinutesEchoHtml()`) renders directly under the minutes input whenever
  `config.fields` carries an entry labelled exactly `EXTRA minutes` with a positive numeric value
  (`extraMinutesOf(n)`, the same exact-label convention `roleOf()` already uses for `Typical
  role`; decision [41](design/decisions/41-level-definitions.md) §6/addendum A2,
  `docs/design/ux/17-loop-visibility-and-legibility.md` P2) — off-flow steps included, no filter,
  per A2 §6.6.4. A malformed value (non-numeric, zero, negative) reads as absent: no echo, no
  formula change, no crash. It's display only — `EXTRA` minutes are already inside
  `manualMinutes` and priced there; the echo just names how much of that number is declared new
  time. Patched live from the `kv-label`/`kv-value` field-input listeners (mid-keystroke, no
  `renderNodes()`) the same way the people-hint patch is. Every priced card (agent, augmented,
  tool, gate) also carries a **"Times / {unit}"** input (`config.perIteration`; blank inherits the
  pipeline's `runs`, shown as the placeholder; a typed `0` is a real, distinct value); gate and
  augmented cards additionally carry a **"People"** input (`config.people`; a fraction rounds up on
  commit, with a live "priced as N" hint patched from the input's own listener). Both are
  continuous-typing (mutate `n.config`, call `renderInspector()` only, never `renderNodes()`).
  Agent/augmented/gate nodes' cost text (`nodeCostChipText()`) renders in **two** places — the
  expanded `.node-cost-chip` (first child of `.node-body`, money leads inside the node too) and,
  collapsed, a `.tag-pill` in the pill row — both carrying `data-role="cost-text"` so
  `updateNodeCostChips()` can patch both with one `querySelectorAll`; the unit suffix (`/sprint`,
  `/month`, …) is read live from `iterationUnit(currentIteration())`. Seats themselves never appear
  on a node. The single strictly-priciest node (unique max design cost > 0, shared with the ledger
  callout below) gets a `.node-priciest` highlight on the outer `.node` div (independent of which
  shell is visible), reusing the file's own `:focus-visible` outline; both this and the cost text
  are driven by the same continuous-typing fields, so `updateNodeCostChips()` — `querySelector`-
  scoped `textContent`/class patches, plus a full innerHTML reassignment of `.pcard-tags` (a
  decorative pill row with no inputs inside it, so this is safe mid-keystroke) to keep the count/
  people pills live — is called from the tail of both `renderNodes()` and `renderInspector()`
  rather than wired to new listeners. Two more continuous-typing listeners (the title input; a
  gate/tool's first free-text field) also directly patch their collapsed-pill
  echoes (`.pcard-subtitle`, `.pcard-desc`) the same way, so the collapsed card doesn't go stale
  while its own inputs are hidden mid-edit. The currency input, the two iteration inputs
  (`#iterationNameInput`/`#iterationWeeksInput`) and every subscription line's inputs follow the
  same rule: they live in containers (`#currencyInput`/the iteration row's static markup;
  `#subsList`, rebuilt only by `renderSubscriptions()` on add/remove/load) that `renderInspector()`
  never rebuilds; live totals are patched by `updateSubscriptionAmounts()`. A node's collapsed pill
  row also gains, when the underlying fact is set, a **Count** pill (`×N / {unit}`) and a
  **People** pill (`N people`, only when > 1) — decorative facts, same "only for what exists" rule
  as the cost/must-stay-human pills already there. `agent`/`augmented`/`tool`/`gate` cards (decision
  [26](design/decisions/26-risk-marks-per-step.md), `docs/design/ux/11-risk-marks.md`) additionally gain,
  per set risk mark, a `.tag-pill.tag-riskmark` chip — outlined/square-cornered/transparent, a
  deliberately different visual family from the filled pills so it never reads as a variant of
  must-stay-human — appended after the must-stay-human pill in canonical order in the collapsed
  pill row, and echoed read-only near the top of `.node-body` on the expanded card. The only write
  surface is a four-button toggle section on the expanded card (below the must-stay-human toggle on
  gate/augmented, kept as its own visually separate block); each toggle is a discrete action
  (`renderNodes()`'s `[data-role="riskmark-toggle"]` handler — push undo, mutate the set, full
  `renderNodes()`, persist), never routed through the continuous-typing patch path.
  `agent`/`augmented`/`tool`/`gate` cards (decision [29](design/decisions/29-off-flow-steps.md),
  `docs/design/ux/12-off-flow-marker.md`) additionally gain, when `config.offFlow === true`, one
  round-outline `.tag-pill.tag-offflow` chip (a leading `↻` glyph, `aria-hidden`) — the fourth cell
  of the round/square × solid/outline matrix `riskMarks` established, deliberately distinct from
  both must-stay-human (not a warm "kept" decision) and risk marks (one fact, not a checklist item).
  It **leads** the collapsed pill row, ahead of cost/count/people/must-stay-human/risk-mark chips —
  a graph-reading fact the rest of the row should be read in light of — and echoes read-only as the
  **second** child of `.node-body` on the expanded card, right after the cost chip and before the
  risk-mark echo (`nodeCostChipHtml()` stays the literal first child). The write surface is a single
  discrete toggle (`[data-role="offflow-toggle"]`, same push-undo/`renderNodes()`/persist path as
  `riskmark-toggle`), grouped between the must-stay-human toggle (where present) and the risk-marks
  section. `offFlow` is never inferred from connection count, type, stage or title — the author sets
  it by hand or the step is in the flow; see Analysis view and Node types below for what it changes.
  `agent`/`augmented`/`tool`/`gate` cards (decision [57](design/decisions/57-advisory-steps.md),
  `docs/design/ux/25-advisory-steps.md`) replace the standalone off-flow toggle above with a
  **three-segment control** — "In the flow" / "Advisory" / "Off flow" (`flowStateToggleHtml()`) —
  in the exact same slot, writing `config.advisory` and `config.offFlow` as a mutually exclusive
  pair (net new toggle rows: zero). The collapsed chip and expanded echo are likewise one shared
  slot, not two (`flowStateChipHtml()`/`flowStateEchoHtml()`): a card never shows both an off-flow
  and an advisory chip. Advisory uses its own glyph (`↳`, vs. off-flow's `↻`) and reads "runs every
  time the work reaches it, but nothing downstream waits for what it finds" — drawn as a branch off
  the step it checks, with no connection out. `advisory` is never inferred, same rule as `offFlow`;
  see Analysis view and Node types below for what it changes.
  `tool` cards only (decision [32](design/decisions/32-tool-identity-on-nodes.md),
  `docs/design/ux/14-tool-identity.md`, field renamed by decision
  [46](design/decisions/46-tool-identity-at-creation.md)/`docs/design/ux/20-tool-identity-at-creation.md`)
  additionally lead the expanded body with a **"Tool"** `<select>` (`toolKindFieldHtml()`,
  `config.toolKind`, `TOOL_DEFS`' closed vocabulary, default the named-absent
  `"— not identified —"` option) — placed ahead of the off-flow echo, not in row 1 (decision 17's
  "fixed and never editable" rule was deliberately not bent; ux/14 §1 argues this in full).
  Clicking the palette's **"Add tool call"** block card (decision 46, ux/20) now opens a modal
  picker (`#toolPickSheet`, reusing the `.sheet-backdrop`/`.sheet` pattern `noteSheet` already
  uses, including its open/close/Escape/backdrop-click wiring) offering the same `TOOL_DEFS`
  vocabulary by name/icon, plus a "Decide later — add the step unidentified" way out; every other
  palette block type's click still calls `addNode(type)` directly, unchanged. `addNode()` takes an
  optional second `toolKind` argument — passed by the picker, omitted by every other caller — that
  sets `config.toolKind` at creation and defaults the new step's title to that tool's own
  `TOOL_DEFS[].label` (`toolDefaultTitle()`; "Decide later" keeps today's `TYPE_LABEL.tool`, "Tool
  call"). Changing `toolKind` later from the card's own "Tool" select re-defaults the title the
  same way, but **only** if the title still exactly equals the default label for the step's
  *current* `toolKind` at the moment of the change — a title the author has touched at all is
  never overwritten. Picking `toolKind: "selfhosted_llm"` (from either the picker or the card)
  reveals two more selects
  (`toolPairFieldsHtml()`, `config.toolModel`/`config.toolRuntime`, both defaulting to their own
  named-absent option — no preselected pairing, a deliberate walk-back of decision 04's old
  drag-card default). All three selects share `config.model`'s own discrete path (push undo → write
  → full `renderNodes()` → `persist()`), never the continuous-typing patch path. When set, the
  collapsed pill row gains one more plain `.tag-pill` (`toolKindChipHtml()`, the cost/count/people
  visual family, not risk-mark's outlined family or off-flow's warm one) placed right after off-flow
  and before cost — the field's only on-card confirmation collapsed, since a `tool` node's
  description line is already taken by its first free-text field. No separate expanded-shell echo
  (the `<select>` itself is the confirmation). This exact "Tool" `<select>`/picker/collapsed-chip
  shape now also covers `agent`/`augmented` cards (decision
  [50](design/decisions/50-ai-coding-tools-as-step-identity.md), `docs/design/ux/23-ai-tool-on-agent-cards.md`,
  shipped per decision [54](design/decisions/54-ai-coding-tools-a2-shipped.md)): a **"Tool"** `<select>`
  (`agentToolFieldHtml()`, narrowed to the `AI_TOOL_KINDS` subset of `TOOL_DEFS`) leads the field-row
  section on agent/augmented too, immediately above **Model**, both still below the fixed cost-chip/
  off-flow/risk-mark echoes. Picking `custom` reveals a **"Tool name"** text input
  (`toolNameFieldHtml()`, `config.toolName`, 1–60 chars, `.kv-value` styling) — continuous-typing,
  its own `input` listener mutates `n.config.toolName` directly and patches the collapsed chip via
  `updateNodeCostChips()`, never calling `renderNodes()` on keystroke. The **Model** `<select>`
  (`modelFieldHtml()`) gained a named-absent `"— not stated —"` option and a permanent
  `.node-tip-small` hint ("Optional — set it only if you know which model runs the step."):
  selecting it deletes `config.model` (never writes `""`) and leaves `config.api` untouched, since
  the engine prices `config.mode`/`config.api`, never the model name. A **new** agent/augmented step
  (via the palette or the picker) no longer pre-fills `"Claude — Sonnet-class"` — `config.model` is
  absent from creation (decision 50, Kimmo's call 3) — the same "never invent a fact" rule the tool
  identity already followed. Clicking the palette's **"Add agent task"**/**"Add augmented"** block
  cards now also opens `#toolPickSheet` (generalized with an `openToolPickSheet({context,
  returnFocusEl})` parameter; the sheet's tool list and subtitle swap by `context`: `tool` still
  offers every `TOOL_DEFS` kind, `agent`/`augmented` are narrowed to `AI_TOOL_KINDS`, no
  `selfhosted_llm`), with the same "Decide later" way out; picking a tool there never sets the
  title (it stays `TYPE_LABEL.agent`/`TYPE_LABEL.augmented`) and never sets a model. The
  `toolDefaultTitle()` re-default-on-change guard in the `toolKind` `<select>`'s change handler is
  scoped to **`n.type === "tool"` only** — changing the Tool select later on an agent/augmented card
  never touches the title, under any circumstance. `toolKindChipHtml()` and `toolIdentityLabel()` now
  also cover `agent`/`augmented`: when `toolKind` is set, the collapsed chip shows the tool label
  (a bare `custom` with no `toolName` shows no chip, same rule the board uses); `nodeDescText()` is
  unchanged and simply returns `""` once `config.model` is legally absent. `agentModelDisplayText()`
  (the inspector's covered/API row) is now `n.config.model || toolIdentityLabel(n) || "—"`. **Superseded on the card by decision [61](design/decisions/61-model-reasoning.md):** the vendor-specific **Model** `<select>` is gone from agent/augmented cards, replaced by a **"Model reasoning"** `<select>` (`reasoningFieldHtml()`, `low`/`med`/`high` plus "— not stated —", discrete path) writing the new optional `config.modelReasoning` (agent/augmented only, written only when set; `medium` and case variants accepted, unknown value warned and dropped; `format` stays v3; enters no formula; never inferred). It is **not** `config.reasoning`, the free-text step note. `config.model`, `MODELS`, `MODEL_PRODUCT`, its import validation and pricing are unchanged, so old documents still round-trip; nothing on the card sets `model` any more. `nodeDescText()` shows only `Reasoning: {level}` (empty when not stated) and `agentModelDisplayText()` shows that, else the tool identity, else `—`; `config.model` text is no longer displayed on any card or inspector row. The `modelFieldHtml()` text and the "Model `<select>`" handler above survive in code but are no longer rendered. See Tool
  stack board and Node types below.
  Every node type
  also
  carries an optional `config.stage` (an id from the open document's lanes, or unset — decision 11).
  **Lanes are the document's own since decision [85](design/decisions/85-own-lanes-shipped.md):** an
  optional top-level `stages` (`[{ id, label }]`, 1-8 lanes; absent = the default five `plan | build | test |
  deploy | operate`, `DEFAULT_STAGES`). `STAGES` is the open document's set, reassigned in `loadWorkspace()`;
  colour goes by position (`stageVar()`), a rename keeps the id. The inspector's **Lanes** block edits them
  (presets Software delivery / General / By role, rename, move, add, remove). The Tools board's Intent/Build/Run
  fold and the lifecycle risk rules apply only on the default five (`usesDefaultLanes()`); wherever this file
  says "five lanes" or names Plan…Operate, read "the document's lanes". **It has no dropdown or any other form
  control** (BL-003 removed the shipped `<select>`) — it is set exclusively by dragging the node's
  header into a canvas stage lane and dropping it there (see Canvas stage bands below); dragging
  outside all five lanes clears it. When set, it renders as `.node-stage-chip`/`.pcard-head-stage`
  (same color tokens, same `nodeStageChipHtml()` call with a different class argument) in row 1 of
  the header, next to the type eyebrow — in **both** the expanded and collapsed shells, per
  decision 17 below; absent entirely when unset in both — no empty-state chip/pill. (It is **not**
  in the collapsed tag-pill row any more — see decision 17.)
- **Keyboard and focus (decision 80, ux/39 L6).** One focus ring everywhere: 2px `--ink` outline plus a 5px
  `--yellow` halo (`html :is(button,input,select,textarea,summary,[tabindex]):focus-visible` in the ux/39 block);
  where a halo would be clipped (the inspector, card chrome, table rows, `pre#reanalysePromptText`, the Add rail) the
  outline sits inside the box with no halo; menu items keep their inset ring. A collapsed card's head is
  `tabindex=0 role=button` with `aria-pressed` kept in step with the selection by `selectNode()`/`clearSelection()`
  (Enter or Space selects, no render). **Escape inside an expanded card collapses it** (typed values are already in
  state), focuses its collapsed head, and leaves the selection for the next Escape. Run-line steps show a square
  ink ring (`.st-focus` rect, shown on `:focus-visible`). **Known gap (G6, PM-accepted):** connecting cards,
  deleting a wire and moving a card stay mouse-only in crawl.
- **Collapsed/expanded node cards** (decision 15, `docs/design/ux/09-collapsed-node-cards.md`;
  header restructured by decision 17, `docs/design/ux/09-collapsed-node-cards.md` §9) — every node
  starts **collapsed**: an icon badge (`.pcard-icon-badge`, solid `--type-{type}` fill;
  trigger/output use a neutral `--text-dim` fill, no dedicated color token; since decision 75 it stays
  in the DOM but is hidden on the collapsed card, and the 8px top bar carries the type), a **two-row fixed
  header** (`.pcard-head-wrap` collapsed / `.node-head.node-head-2row` expanded) — row 1 is
  fixed and never editable: the icon, a small uniformly-muted uppercase eyebrow naming the node's
  fixed `TYPE_LABEL` (`nodeEyebrowHtml()`), the stage chip when set, and (expanded only) the
  always-visible note/delete buttons; row 2 is the actual editable `n.title` — the same field as
  before, just relocated, styled **bold and dominant** (`.pcard-subtitle` read-only span
  collapsed, `.pcard-subtitle-input`/`.node-title` input expanded) since it's what tells one card
  apart from another, outranking the fixed type label above it — then a divider, a derived
  **2-line-clamped** description (`nodeDescText()` — `config.model` for agent/augmented,
  `config.fields[0].value` for gate/tool, omitted for trigger/output or when the source is empty —
  never a new field, never a placeholder), and (collapsed only) a wrapping tag-pill row
  (`pcardTagsHtml()`: cost, must-stay-human — stage lives in row 1 now, not here). The chevron sits
  top-right, spanning both rows. Clicking the chevron expands it to the classic `.node-head`/`.node-body`
  card (unchanged content beyond the header split); the expanded card is 300px wide (`.node.is-expanded{ width:300px !important }`,
  `NODE_W` stays 236 for layout) and its type label never truncates (decision 79, U7). **A plain click on a card
  (collapsed head without dragging, or anywhere else on the card) selects it and no longer expands it** (decision 79, U4):
  see "Selected step" below. A freshly added node (`addNode()`) opens expanded, since it has nothing
  yet to summarize. Collapse state lives in a module-level, non-persisted map (`nodeCollapsed`,
  keyed by node id) — **not** `config`, not `localStorage`, not part of the exported document —
  reset whenever the active pipeline is swapped (`loadWorkspace()`), the same "session-only derived
  state" treatment `laneBounds` already gets.
- **Selected step** (decision 79, `docs/design/ux/38-must-fix-ui-checks.md` U4) — `selectedId` (module-level,
  session-only like `nodeCollapsed`: not in `pipelineDoc()`, `snapshotWorkspace()` or storage) names the selected card.
  `selectNode()`/`clearSelection()` toggle `.is-selected` on the `.node` (ink inner ring + yellow outer ring, distinct from
  the priciest card's yellow ring) and call `renderStepPanel()`, which fills `#stepPanel`, the first child of
  `#inspectorBody` (hidden when nothing is selected). The block is **read-only** (no inputs): caption `{type} · selected`,
  the step name, `money(nodeDesignCost(...))` per iteration unit (a "Not priced" line for trigger/tool/output, "On
  subscription" plus a seats note for a subscription agent), one meta line (times per unit, people, minutes, reasoning/tool
  identity, API price per run, rate), and a "Whole pipeline" box from `pipelineTotals()` (`seats + steps`; the seats part
  uses `moneySeats()`). It is rebuilt from the tail of `renderInspector()`, so it stays live while someone types in an
  expanded card and never takes focus. Cleared by: pipeline switch (`loadWorkspace()`), a click on empty canvas or lane,
  Escape (only when no sheet or menu is open), deleting the node, undo/redo when the id no longer exists, and the panel's
  "Show whole workflow". "Open card to edit" expands the card and scrolls it into view. `renderNodes()` re-applies
  `.is-selected` from `selectedId`.
- **Connections** (`drawConnections()`, decision 79, U6) — one orthogonal `<path>` per connection in the `#connSvg`
  overlay with an arrowhead (`<marker id="connArrow">` in a `<defs>` that `drawConnections()` never removes; it deletes only
  the direct `path` children), paired with an invisible wide-stroke hit-target path for click-to-delete. Card rectangles are
  measured from the DOM (`offsetLeft/Top/Width/Height`); `connRoutes(rects, conns)` is a pure function that picks, in order:
  straight line, elbow in the gutter between columns, vertical line for cards stacked in a column, else a **bypass** through
  the gutters and one lane under all cards (`maxBottom + 24 + 10 * k`, back-edges end on the target's right side). A
  route is rejected for the next kind if it touches another card. Wires sharing a gutter leg are fanned 8px apart. There is
  no collision avoidance for a card the person has dragged into a gutter by hand. It redraws after expand/collapse, after
  `updateNodeCostChips()` (the pill rows can change a card's height) and when web fonts finish loading. The temporary
  drag-to-connect wire (`drawTempConn()`) keeps its bezier. Ports are generic (one in, one out per node); nothing prevents cycles.
- **Canvas sizing** (`fitCanvasSize()`) — the canvas div has no fixed size; it's grown to fit
  the furthest node (`x + width + padding`, `y + estimate`) on every render and every drag
  frame. This was a real bug fix (nodes could be dragged out of the scrollable area) — don't
  reintroduce a fixed `width`/`height` on `.canvas`.
- **Canvas stage bands** (`renderStageBands()`, decision 11 / `docs/design/ux/07-canvas-stage-bands.md`,
  revised for BL-003 and BL-004) — a layer (`#stageBands`, z-index below `.node`/`#connSvg`) of
  five vertical swimlanes, Plan→Build→Test→Deploy→Operate, filled with `--lane` (a CSS `!important` over the inline
  `--stage-{id}-bg`, which is now the same neutral in all five) with dashed dividers and numbered "01 Plan" headers (a CSS counter), and
  headed like the Tool stack board's columns. Each lane is `COL_W` wide by default but grows
  rightward (never below `COL_W`) to just contain a tagged node whose right edge overflows that
  default width by less than half the node's own width (`NODE_W * 0.5`) — decision 11 §8 /
  `ux/07` §2d. Growth is cumulative left to right (`laneLeft(i) = laneLeft(i-1) + laneWidth(i-1)`),
  cached each render in a module-level `laneBounds` array that both `renderStageBands()` (drawing)
  and `stageIndexForX()` (hit-testing) read from — the same function backs both the live
  `.drop-target` highlight and the on-drop tag decision, so they can't disagree about where a
  lane's edge actually is. Widths are recomputed only inside `renderStageBands()` (full render,
  and once more at the end of a node drag's `onUp`) — never inside `onMove`, so a lane's rendered
  width is stable for the duration of one drag. This widens lanes to make room for a second card
  placed beside the first; it is not collision-avoidance or auto-placement — two cards dropped at
  the same point still overlap, per the "no node-overlap prevention" rough edge below.
  `autoLayout()`/Tidy need no changes: a tidied node's right edge always lands 40px inside its
  lane's default edge, so Tidy collapses every lane back to `COL_W`. Rendered from `renderNodes()`
  whenever Stage view is on — **always**, tagged or not (BL-003 reversed BL-002's "skip until
  something is tagged" call, since the lanes are now the drop target that sets the tag; see
  decision 11 §7 / `ux/07` §4). The lanes are still position-independent backdrop in one sense
  (dropping a node in a lane never moves or snaps its `x`/`y`) but are now the **sole way to set,
  change, or clear** `config.stage`: dragging a tagged node's header (the same drag gesture that
  repositions it) and releasing with its horizontal center inside one of the five lanes sets
  `config.stage` to that lane's id; releasing outside all five (left of Plan or right of Operate)
  deletes it. This only happens while Stage view is on — the node-drag handler (`onMove`/`onUp`)
  checks `stageViewOn` before touching `config.stage` at all, so with Stage view off, dragging is
  exactly the pre-feature reposition-only behavior. While dragging with Stage view on, the lane
  under the node's live center gets a `.drop-target` highlight (the Tool stack board itself has had
  no drag surface of its own since decision 32/ux/18 — its lanes are read-only, driven entirely by
  each node's `config.stage`). A Layout-menu
  item, "Stage view" (`#btnStageView`, ticked when on), shows/hides the bands (and, with them, drag-to-assign)
  only — node stage chips stay visible either way; default **on**, persisted as a workspace
  preference in its own `localStorage` key (`gateledger.stageBands.v1`) — not part of the
  pipeline document.
- **Connected services lane** (decision 84, `docs/design/ux/40-connected-services-lane.md`) — a full-width lane at the
  bottom of `#stageBoard` (`#svcLane`, rendered by `svcRenderLane()` from `renderStageBoard()`, also under the "names no
  tools yet" block; the level filter does not touch it). It draws the services of an **architecture map the owner picks as
  a file** ("Load architecture map": the `map-data` JSON block of `docs/architecture-map.html`, or a `.json`; nothing is
  fetched or run). Nodes with lane `service`/`data`/`run` become cards, nodes without `src` are dropped and counted, key
  names are cut at `=`. State lives in its own workspace key `gateledger.services.v1`,
  `{ "<groupSlug(project)>": { map, loadedAt, marks, markDates } }` (one map per Project), **not** in `pipelineDoc()`, the
  export or the undo snapshot; marks (`confirmed`/`wrong`, "Not used") are browser-only, and "Copy a note for the agent" is
  the only way a correction leaves the browser. A step links to a service by **exact normalised name match only**
  (`toolIdentityLabel(n)` vs the service `name` or `id`, lowercased, letters and digits only; `svcMatch()`); it shows as
  "N steps"/"Used by" on the service and "In the repo: X" on Tool stack cards. **There is no `config.service` field**
  (Kimmo, 2026-11-19: held for walk). All handlers are discrete; the lane has no continuous-typing input.
- **Budget calc** (`subscriptionSummary()`, `renderInspector()`) — subscriptions are
  **pipeline-level** (decision 08), converted to the active iteration by decision
  [16](design/decisions/16-iterations.md) (BL-006). `subscriptionSummary(runs, rate)` is now a thin
  wrapper over `subscriptionSummaryOf(p, runs, rate)` (decision
  [33](design/decisions/33-variant-lineage-and-comparison.md) §8.3), which takes a plain
  `{ nodes, subscriptions, iteration }` object instead of reading the module's `nodes`/
  `subscriptions` globals and `currentIteration()` directly — the seam Compare view needs to price
  a pipeline that isn't the open workspace. The zero/two-arg forms (`subscriptionSummary(runs,
  rate)`) still read the live workspace exactly as before and are the ones every other call site
  keeps using; `subscriptionSummaryOf()` is Compare's entry point only. `subscriptionSummary()`
  returns
  `seatTotalPerMonth` (`Σ seatPrice × seats`, unchanged, still monthly as entered — the seat-import
  warnings and the subscriptions block's line totals stay in this unit) **and**
  `seatsPerIteration` (`seatTotalPerMonth ÷ iterationsPerMonth(iteration)`, exactly
  `seatTotalPerMonth` with no iteration), the covered steps (subscription-mode agent/augmented,
  each carrying its own `count`/`ownCount`/`apiTotal` at its own cadence), the API steps, and a
  **`breakeven` object** (`{ kind, runs? }`) that replaces the old bare `breakevenRuns` — `kind` is
  one of `"none"` (nothing to compare), `"no-api-price"` (every covered step has `api = 0`),
  `"comparison-only"` (no covered step scales with `runs`, so a threshold is meaningless),
  `"any-volume"` (the covered steps with their own count already outprice seats) or `"threshold"`
  (`runs = ceil((seatsPerIteration − fixedCoveredApi) / inheritingCoveredApiPerRun − 1e-9)`, shown
  as "pay off **from** N", not "above N"). `breakevenSentence()` builds the one shared string for
  all four kinds, reused by the inspector, the ledger's Seats row and the Analysis findings. There
  is no per-node subscription price and no per-node breakeven — `config.sub` is gone. Each
  augmented row still appends the `↳ human N%` / `↳ AI` split (`.agent-row-split`) so the
  human-share cost that's part of `nodeDesignCost()` for that node is visible here too, not just in
  the verdict bar total. `MODELS` holds illustrative placeholder pricing (labeled as such in the
  UI); `MODELS[i].sub` survives only as a *suggested* seat price (legacy migration fallback, new
  subscription-line prefill), and is never itself charged. A muted secondary line
  (`"≈ ¤X / {unit}"`, `fmtSeats()`, 2 decimals) appears under the subscriptions block's monthly
  seat total whenever an iteration is set (`updateSubscriptionAmounts()`); the engine itself never
  rounds — every comparison and `ceil` in the breakeven math uses the unrounded value.
- **Savings engine** (`nodeDesignCost()`, `nodeManualCost()`, `pipelineTotals()`, `renderVerdict()`)
  — `pipelineTotals()` and `analyzeProcess()` (Analysis view, below) are thin wrappers over
  pipeline-parametrized twins, `pipelineTotalsOf(p)` and `analyzeProcessOf(p)` (decision
  [33](design/decisions/33-variant-lineage-and-comparison.md) §8.3) — every per-node function here
  (`nodeDesignCost`, `nodeManualCost`, `stepHumanCost`, `stepModelCost`, `stepCount`, `stepPeople`)
  already took `n`/`runs`/`rate` as plain arguments and needed no change; only the three
  *aggregators* that used to read `nodes`/`conns`/`subscriptions`/`currentRuns()`/`currentRate()`/
  `currentIteration()` directly gained a parametrized form that takes a plain pipeline-shaped
  object instead. The zero-argument forms (`pipelineTotals()`, `analyzeProcess()`) are unchanged in
  every caller's eyes — same live reads, same return shape — and are the ones every existing view
  (verdict bar, Analysis) keeps calling; `pipelineTotalsOf()`/`analyzeProcessOf()` exist so the
  Compare view (below) can price a pipeline that isn't the open workspace, without loading it into
  the workspace to do so (which would mutate state on a read-only view). BL-006 (decision 16)
  widened the underlying formulas from "runs/mo" to "count and head count per iteration"
  without changing a single pre-existing number: with no `iteration` and no step overriding its
  count or head count, every formula below reduces exactly to what it computed before. Two small
  helpers make this possible everywhere at once: `stepCount(n, runs)` returns
  `config.perIteration` if the step set one (agent, augmented, tool, gate only; `0` is a real value,
  meaning "doesn't happen"), else the pipeline's `runs`; `stepPeople(n)` returns `Math.ceil(config.people)`
  on gate/augmented when set and ≥ 1, else `1` (agent/tool never carry `people` — and, since decision
  62, no longer carry `manualMinutes` either, which retires decision 16 §11 item 3's "combined
  by-hand time" limitation rather than fixing it). `stepHumanCost(n, minutesPerPerson, runs, rate)` is
  `humanCost(minutesPerPerson × stepPeople(n), stepCount(n, runs), rate)` and is the **only** way
  human time is priced — human-actor (gate) nodes cost `stepHumanCost(n, config.manualMinutes, …)`
  (a gate's design pays all of its minutes); **augmented** nodes cost
  both ways — the model (`stepModelCost()`: 0 on subscription, `config.api × stepCount(n, runs)` on
  api — never multiplied by `people`) **plus** `stepHumanCost(n, config.manualMinutes ×
  config.humanShare, …)` (the surviving human share, default `humanShare` 0.5, multiplied by
  `people`). **Only gate and augmented** carry `config.manualMinutes` (default 0): a person's time the
  design pays, per person per occurrence; it's the *only* minutes field (`config.minutes` is gone).
  `nodeManualCost()` survives but returns 0 for everything except gate/augmented, and its one remaining
  reader is the augmented "dearer" flag. `pipelineTotals()` returns figures **per iteration** (per
  month with none): `design = seatsPerIteration + Σ nodeDesignCost(n)` — seats are charged exactly
  once, converted to the active iteration, on top of the per-step sums, never per node — plus
  `designPerMonth` (× `ipm`, `iterationsPerMonth()`) for the secondary figure the Analysis header
  shows only when an iteration is set (the comparison row compares per month when iterations differ). **`pipelineTotalsOf()` no longer returns
  `baseline`, `savings`, `pct`, `baselineTouch`, `baselinePerMonth` or `savingsPerMonth`, and
  `analyzeProcessOf()` no longer returns `activeMinutesToday`** (decision 62). The comparison row (below) shows
  surviving human touchpoints against the baseline — gate and augmented nodes each count as a design
  touchpoint (an augmented node is one *shared* touchpoint, not 0.5 or 2, per
  `docs/design/decisions/03-augmented-node.md`). **Neither `config.perIteration` nor `config.people`
  ever changes a touchpoint count** — touchpoints are structure, not frequency or head count
  (decision 16 §4.4). `rate` is a single pipeline-level value (per-node rate override is not built
  yet). The design cost per iteration (seats included) is shown in the inspector's `#savingsSummary`, on node chips and on Analysis; the header and the comparison row show no prices.
  `#savingsSummary` shows a `.s-formula` line under each of its rows (design, and the baseline difference
  when there is one), naming `people` and `times`; `#costCallout` renders one of several fixed, computed sentence templates (decision
  08 §3.4, extended by decision 16 §4.3 with the step's own count/head count and `fmtSeats()` on
  its seats clause) naming the single strictly-priciest node (`findPriciestNode()`, shared with the
  on-canvas highlight above) — display-only, no model call, nothing if the max is zero or tied.
  **A saving comes from one place** (decision [62](design/decisions/62-by-hand-minutes-on-agent-steps.md)
  / [63](design/decisions/63-by-hand-minutes-shipped.md), finishing decision
  [22](design/decisions/22-baseline-documents-and-honest-categories.md) §3.5): this design against its
  process's **baseline document**, i.e. Compare's Δ. The per-document triptych ("If done by hand" →
  design → "Cheaper than by hand") and the "· M by hand" touchpoint half are **gone from every
  document**, along with the hollow ledger bars. `referenceBaselineOf(list)` (pure, next to
  `pipelineGroupOf`) is the one reference rule — exactly one member with `level: "baseline"` — read
  by both Compare (over its visible columns) and `baselineDeltaOf(p, totals, currencySym, rate,
  runs)` (over the open document's group, itself excluded; prices the reference through
  `pipelineTotalsOf()`). **The baseline comparison row** (decision [73](design/decisions/73-baseline-comparison-row-shipped.md), `docs/design/ux/35-baseline-comparison-row.md`) replaced the verdict bar's money blocks and chips: `#verdictBar` holds `#verdictRow` (`.baseline-row`, statements `.vr-stat`) and the quiet `#verdictFrameNote`; `renderVerdict()` only formats what `baselineComparisonOf(p, totals, currencySym, rate, runs, own)` returns (it calls `baselineDeltaOf()` unchanged and prices the reference through `pipelineTotalsOf()`). On a non-baseline document with a reference it prints **percentages, no visible prices**: cost ("N% cheaper|dearer", tinted `--good` only when cheaper), human hours (`humanPersonHoursOf(p)`, person-hours the engine prices, per month when iterations differ; `analyzeProcessOf()`'s non-uniform branch now calls it), human touchpoints, and an **oversight-gap count** (`oversightCountOf()` over `oversightFails()`; shown only when both documents have a risk-marked in-flow step) — there is no "quality control %", the tool has no input for one. One rounding rule (`cmpPctText()`: whole percents, `<1`, never 100 for a non-exact 100, equal = "Same"); euros live only in each statement's `title`/`aria-label`. A reference-cost of 0 prints a dashed statement, never "0% dearer". A currency mismatch blocks only the cost statement. With no usable reference it shows one dashed statement and the existing quiet note (no baseline for the process, several baselines). `#savingsSummary` is written by `renderSavingsSummary()` (split out of `renderVerdict()`, unchanged) and still carries the euro delta "vs. the baseline". The Analysis
  header and Cost section share `analysisMoneyLine()` (same delta, `· M in the baseline` on the
  touchpoint stat, and on the active-effort stat when both documents report effort in the same unit).
  On a `level: "baseline"` pipeline (`isBaseline(p)`, unchanged — still `level` alone) the display is
  unchanged: the row shows the sentence "Baseline — this process as it runs. Nothing to compare it against." plus its own touchpoint count (no percentages, no label), and
  `#savingsSummary` shows composition only. Ghost/lever bars and `#costCallout` survive everywhere.
- **Node "fields"** (`n.config.fields`) — every node type supports an arbitrary list of
  `{label, value}` free-text pairs, user-addable/removable via `fieldsSectionHtml()`. Tool and
  Human-actor nodes seed this with meaningful defaults (e.g. Human-actor: "Task description" +
  "Typical role"); Trigger/Output start empty; Agent nodes keep their structured model/cost
  fields separate from this free-text list.
- **Workflow file import/export** (decision [69](design/decisions/69-workflow-file-import-export.md) /
  [70](design/decisions/70-workflow-file-import-export-shipped.md), `docs/design/ux/32-workflow-file-import-export.md`).
  **Export workflow** (`#btnExport`, File menu) writes `workflowDoc(pipelineGroupOf(open))` — the existing batch
  shape `{ format, legend, name, project?, process?, exportedAt, pipelines: [...] }`, members = `pipelineDoc()`
  minus `legend`/`exportedAt`, ordered L0→L3, file `slug(Project › Workflow).json`; **Export level**
  (`#btnExportLevel`) is the old one-document export. **Copy workflow** (`#btnCopyWorkflow`) copies the same
  container; **Copy level** (`#btnCopyJson`) the single document. Import and Paste Load both go
  `readDocument()` → `startImport()` → `planImport()` (pure) → `applyImportPlan()`, which replaced `adoptPipelines()`:
  a *filed* document matches a stored one on `groupKeyOf` + `level` → **Replace** in place (stored `id` kept,
  `fileHandles`/`migrationNotes` entry dropped), no match or unfiled → **Add**, identical (`docSignature()`) →
  skipped. Stored levels absent from the file are never touched; stored duplicates pair open-first then most
  recently edited and are never auto-deleted. `#importPlanSheet` shows **only when ≥1 row is Replace**
  (Cancel keeps pasted text; Escape closes it before Paste). `format` stays v3. Workflow-file **Save** is not
  built: a multi-document file attaches no handle. Replace is store-level and not undoable.
- **Export/Import** (the document contract — an interface, not a save file). Export serializes the
  *current* pipeline via `pipelineDoc()` — the single source of the export shape — to
  `{ format, legend, name, purpose, project?, process?, level, stages?, iteration?, runs, rate, pickupWaitHours?,
  currency, subscriptions, nodes, conns, exportedAt }` (`iteration` sits between `level` and `runs` — it
  defines the unit `runs` is read in — and is written only when the pipeline actually has one,
  never `iteration: null`; `process`, decision 33, sits between `purpose` and `level` and is
  written only when non-empty, never `process: ""`; `project`, decision 67, sits before `process`
  under the same rule; `name` is the derived long form — `Project › Workflow › L{n}` — whenever the
  document has both a process and a level, else the stored name),
  downloaded as `.json` (`Blob` + `<a download>`) and also available via Copy for pasting to a
  model. The embedded `legend` makes the file self-describing, including a `level` sentence
  (decision [22](design/decisions/22-baseline-documents-and-honest-categories.md) §3.2, wording per
  decision [41](design/decisions/41-level-definitions.md)) spelling out what `baseline`/`crawl`/`walk`/
  `run` each mean for a pipeline document (loop, checkpoint, approval; an unrecognised value is
  ignored on import) — see `DOC_LEGEND.level` in `index.html`. `index.html` also opens with a
  `<script type="text/markdown" id="readme">` block (placed immediately after the `<meta
  charset>` line, never before it, so the charset declaration stays within the first 1024 bytes) —
  a paste-ready readme for a model reader who has only the file, no repo. It is inert (unexecuted,
  unrendered) and still not wired into Copy/Export, but is now readable by a human too: an "About
  this file" item at the foot of the File menu (decision
  [41](design/decisions/41-level-definitions.md) §6.6, `docs/design/ux/17-loop-visibility-and-legibility.md`
  P3) opens a read-only panel (`#aboutSheet`, reusing the paste-sheet's own modal chrome) showing
  the script tag's `textContent` verbatim in a `<pre>`, with a Copy button. Opening it loads
  nothing — only Paste/Import ever imports a document. Source:
  `docs/design/product/in-file-readme.md`. Import runs
  `readDocument()` → `validatePipeline()`: deep validation with rejection messages written for the
  author, human-readable type aliases (`human` → `gate`), optional `x/y` (auto-laid-out by
  `autoLayout()`), semantic ids, and batch paste (a bare array or `{ pipelines: [...] }` imports
  several variants at once). Unknown top-level keys (like `legend`) are ignored, so documents
  round-trip. `autoLayout()` (used both here and by the "Tidy" button) is additively stage-aware
  (decision 11): when at least one node in the list has `config.stage` set, it sorts primarily by
  `STAGES` order (unstaged nodes sort rightmost, after `operate`), falling back to the existing
  dependency-rank sort as the tie-breaker within a shared stage; with nothing tagged it behaves
  exactly as before. **Compact columns (decision [86](design/decisions/86-compact-columns-shipped.md)):** `autoLayout()` still
  writes the `ROW_H` grid (it has no DOM); `compactColumns()` then re-stacks each column by measured collapsed card
  height + `COMPACT_GAP` (28px), on Tidy, after a lane change, and in `loadWorkspace()` when the document is still on
  the untouched grid (`isGridLaid()`, saved without touching `updatedAt`). A hand-arranged canvas is never moved. Each node also carries an optional `config.stage`
  (`plan | build | test | deploy | operate`, case-insensitive on import); an unrecognized value is
  dropped with one warning per node — never a hard rejection — and the node imports unstaged. `format` is `"gate-and-ledger/v3"`; per-node `config.sub` and `config.minutes` are no
  longer stored or exported. A v1/v2 document, or one with an absent/legacy `format` and no
  `subscriptions`, is migrated once by `migrateLegacyDocument()` (one branch, both parts: derives
  one `subscriptions` line per model actually used in subscription mode, priced at the highest
  legacy price seen; merges each node's two minutes fields into `manualMinutes`; writes `mode: "subscription"` on every legacy agent/augmented
  step whose mode is absent or unrecognised, decision 83, so the v3 default of api never re-prices a seat-covered step) before the rest of
  validation runs, with a note describing what changed. **Decision 62:** `validatePipeline` never writes `config.manualMinutes` on `agent`/`tool` steps — a
  positive (or negative/non-numeric) value there is dropped and counted, and **one** document-level
  warning names the count ("N agent and tool steps carried by-hand minutes (manualMinutes), which this
  version no longer reads…"); absent, `null` or `0` is silent; a stray v3 `minutes` on those types gets
  its own "ignored" line; the `people` warning on agent/tool now points at augmented. `pipelineDoc()`
  omits an inert `manualMinutes` from agent/tool configs on export, on a copy (never mutating the
  store), so Export/Copy/Save all drop it. `format` stays v3: the key is withdrawn, not reinterpreted,
  and no design formula ever read it. There is **no migration** of stored pipelines (stored
  agent/tool values stay inert in `localStorage`) except the seed-only fix-up below. A v3 document that still writes a stray
  `minutes` or `sub` is warned and the field is dropped (or, on gate/augmented with no
  `manualMinutes` yet, read as a fallback) rather than silently ignored. This is the only bridge
  between separate `localStorage` origins (e.g. local file vs. a future goaheadand.dev deploy).
  Each node also carries an optional `config.mustStayHuman` (gate/augmented only, boolean, only
  `true` ever written — see Node types); it's additive within `gate-and-ledger/v3`, no format
  bump and no migration, the same treatment as `config.stage`. BL-006 (decision
  [16](design/decisions/16-iterations.md)) adds the pipeline-level `iteration` plus two more per-node
  keys — `config.perIteration` (agent, augmented, tool, gate; a finite number ≥ 0, fractions
  allowed, only written when set including `0`) and `config.people` (gate, augmented only; a
  whole number ≥ 1, only written when > 1, a fraction rounded **up** on import with a warning,
  same rule as `seats`, 08 §1.8) — additive, **also a written exception to decision 08 §1.2's
  format-bump rule**: `format` stays `"gate-and-ledger/v3"` even though `runs`' meaning changes
  once `iteration` is present and a pre-BL-006 build would silently misprice every step, because
  there is one reader build and the pasted-model-output path is re-validated on import (decision
  16 §1.5 — revisit this exception if the JSON ever gets a second reader outside the browser, the
  walk trigger above). `validatePipeline` rebuilds `config` key by key, so both are copied
  explicitly, the same as `mustStayHuman`/`stage`. Warnings: `iteration` present but not
  `{name, weeks}`-shaped, or with a missing/blank `name` or a `weeks` that isn't a finite number >
  0 (dropped, figures read as per month); `iteration` valid but `runs` missing (read as 500 per
  iteration); `perIteration` on trigger/output, or not a finite number ≥ 0 elsewhere (dropped,
  inherits `runs`); `people` on any type but gate/augmented (dropped); `people` not a finite
  number ≥ 1 (read as 1); a positive fraction (rounded up, e.g. "2.5 people read as 3."). Nothing
  here ever rejects a document. BL-008a (decision
  [26](design/decisions/26-risk-marks-per-step.md)) adds `config.riskMarks` — agent, augmented, tool, gate
  only; an array of zero to four of `money`/`customer-facing`/`irreversible`/`personal-data`,
  written only when non-empty, sorted into that canonical order — copied explicitly in the same
  `config` key-by-key rebuild. Validation: absent/`null`/`[]` → absent, silently; marks on
  `trigger`/`output` → the whole field dropped with a warning naming why; a non-array value →
  dropped with a warning; a non-string entry → that entry dropped, the rest kept; an unknown mark
  string → that mark dropped, one warning per offending mark; duplicates and case/separator
  variants (`"Money"`, `"PERSONAL_DATA"`, `"customer facing"`) → normalized and deduped silently;
  `"pii"` → accepted as an alias for `personal-data`, silently — the only alias, no
  `TYPE_ALIASES`-scale synonym table. `format` stays `"gate-and-ledger/v3"`: the field enters no
  formula, so an old build drops it in its key-by-key rebuild and prices every figure identically.
  Decision [29](design/decisions/29-off-flow-steps.md) adds `config.offFlow` — agent, augmented, tool,
  gate only; boolean; only `true` ever written, absence means "in the flow" — copied explicitly in
  the same `config` key-by-key rebuild, the same shape as the `mustStayHuman` branch it's copied
  from. Validation: absent/`null`/`false` → absent, silently; `true` on `trigger`/`output` →
  dropped with a warning naming the migration path (wire a scheduled trigger into the marked step
  instead); any non-boolean value → dropped with a warning. Deliberately **not** warned about: a
  marked node that still has connections drawn to it (legal — see Analysis view below), or every
  work step marked (legal, and the resulting zero handoffs is arithmetically honest). `format`
  stays `"gate-and-ledger/v3"` — the field enters no *money* formula, though (unlike `riskMarks`
  and `mustStayHuman`) it does change what a *structural* reader (Handoffs/Pickups) counts; an old
  build drops the key and still has the edges, so a downgrade round-trip recomputes the pre-fix
  (wrong) handoff count rather than merely losing a chip — a known, accepted gap (decision 29
  §6.4), mitigated by exporting with the invented edges already removed (see Seeded examples
  above) rather than by a format bump. BL-014i (decision
  [57](design/decisions/57-advisory-steps.md), `docs/design/ux/25-advisory-steps.md`) adds
  `config.advisory` — agent, augmented, tool, gate only; boolean; only `true` ever written, the
  same shape as `offFlow`'s own branch, copied explicitly in the same `config` key-by-key rebuild.
  Validation: absent/`null`/`false` → absent, silently; `true` on `trigger`/`output` → dropped with
  a warning; non-boolean → dropped with a warning; `advisory: true` together with `offFlow: true` →
  `advisory` is dropped and `offFlow` is kept, with a warning (nothing already waits for an
  off-flow step, so advisory adds nothing) — matching the card control's own precedence, which has
  no path to create that combination itself. `format` stays `"gate-and-ledger/v3"` — no existing
  field's meaning changes and an old build prices every figure identically; the known downgrade gap
  is the same shape as `offFlow`'s own (decision 57 §5.4): an old build drops the key, so the
  side-branch step gets its `dead-end` flag and checkpoint count back and its pickup returns —
  wrong in the safe direction (claims more blocking), no figure moves. BL-009 (decision
  [27](design/decisions/27-round-trip-file-save.md)) adds **Save**, in the File menu next to Export workflow: where
  `window.showOpenFilePicker` is available, Import uses it instead of the plain `<input
  type="file">` and keeps the returned `FileSystemFileHandle` in a session-only, in-memory map
  (`fileHandles`, pipelineId → `{ handle, fileName }` — never persisted, gone on reload, the same
  lifetime convention as `migrationNotes`); Save writes `pipelineDoc()` back to that handle via
  `createWritable()` instead of downloading a copy. A handle is only attached for a single-pipeline
  import, never a batch. Where the API is unavailable, or the picker call fails for any reason
  other than the user cancelling, Import falls back to the original `<input type="file">` path and
  Save simply stays hidden — Export's download-a-copy behaviour is unchanged either way. BL-011
  (decision [32](design/decisions/32-tool-identity-on-nodes.md), widened by decision
  [50](design/decisions/50-ai-coding-tools-as-step-identity.md)/BL-014g) adds `config.toolKind` — `tool`,
  `agent` and `augmented` steps; one of `TOOL_DEFS[].kind`, written only when set, copied explicitly
  in the same `config` key-by-key rebuild — plus `config.toolModel`/`config.toolRuntime` (only on a
  step whose `toolKind` is `selfhosted_llm`, `tool`-step-only, one of
  `SELFHOSTED_MODELS[].id`/`SELFHOSTED_RUNTIMES[].id`), plus `config.toolName` (`tool`, `agent` or
  `augmented`; a trimmed 1–60 char string, meaningful only when `toolKind` is `"custom"`).
  Validation: absent → absent, silently (the majority case, never warned about); on a `tool` step,
  an unknown `kind` string → dropped with a warning naming the escape hatch (`custom` + the title);
  on `agent`/`augmented`, `toolKind` is restricted to the `AI_TOOL_KINDS` subset (`claude`, `codex`,
  `cursor`, `copilot`, `v0`, `windsurf`, `lovable`, `custom`) — a known `TOOL_DEFS` kind outside that
  subset (`slack`, `linear`, `github`, `sentry`, `gdrive`, `ci`, `selfhosted_llm`) is dropped with a
  warning naming the escape hatch (a `tool` step, or `model: "Open-source, self-hosted"` for the
  self-hosted case), and a wholly unknown string is dropped with a warning pointing at `custom` +
  `toolName`; `toolKind` on `gate`/`trigger`/`output` → dropped with a warning; case/separator
  variants normalized silently, same precedent as `riskMarks`; `toolName` present with `toolKind` ≠
  `"custom"` → dropped with a warning; a non-string or blank `toolName` → dropped (silent if blank);
  over 60 characters → truncated with a warning; `toolModel`/`toolRuntime` present without
  `toolKind: "selfhosted_llm"` → dropped with a warning; an unknown model/runtime id → that one
  dropped independently, the other kept. **`config.model` on `agent`/`augmented` is optional as of
  decision 50** — absent or blank stays absent, silently (the model isn't known, never invented); an
  unmatched string is **dropped, left absent** (not silently defaulted to `MODELS[0]`), with a
  warning; `config.api` falls back to the matched model's price, else `MODELS[0].api` — silently
  when `mode` is `"subscription"` (the figure enters no formula there), with a warning naming the
  placeholder when `mode` is `"api"` (decision 08 §1.3: a missing field never makes a design
  cheaper). Neither `toolKind` nor `model` is ever inferred from a step's title, `config.fields`
  text, stage, reasoning, position or connections (decision 26 §1.4's rule, extended by decision 50
  §5.2) — the two are different facts (Cursor can run a Claude model) and a vendor mismatch between
  them is legal and never warned about, since there is no compatibility table and neither name
  enters a cost formula. `format` stays `"gate-and-ledger/v3"` — none of these keys enters a cost
  formula or a structural claim, so an old build drops them and prices every figure identically
  (decision 32 §5.5, decision 50 §5.1). BL-007a (decision [33](design/decisions/33-variant-lineage-and-comparison.md)) adds the
  top-level `process` — a name, not an id, matched by `slug()` across the store, grouping
  pipelines for the Compare view (below) with **no reference to chase and nothing that can
  dangle**. Validation: absent/blank → absent, silently (a group of one is the normal state of
  every group until a second member exists); a non-string value → dropped with a warning.
  Deliberately never warned about: a value matching no other pipeline in the store (that would
  fire on the first member of a batch import, exactly when the author is doing the right thing),
  or two members sharing a `level` (legal — see Compare view). Decision 67 adds the top-level
  `project` the same way: absent/blank → absent, silently; a non-string → dropped with a warning;
  copied explicitly in `validatePipeline`'s rebuild; an old build drops it and prices identically.
  On import a stored `name` is kept as-is but is the document's label only while `process` or `level`
  is missing (`isFiled()`), so half-filled model output stays reachable ("unsorted" in the Workflow
  list). `DOC_LEGEND.project`/`.name` and the in-file readme's "Project, workflow, level" section
  document the L0–L3 labels. `format` stays
  `"gate-and-ledger/v3"` — `process` enters no formula and, unlike `offFlow`, no structural claim
  either, so the downgrade round-trip is clean (decision 33 §4.4). Decision
  [59](design/decisions/59-handover-wait-estimates.md)/[60](design/decisions/60-pickup-wait-shipped.md) adds the
  top-level `pickupWaitHours` (wire name finalised by Kimmo 2026-10-06; the design docs' earlier
  `handoverHours` is superseded), written by `pipelineDoc()` right after `rate`, only when set,
  `0` included. Validation, read once at the top level like `rate`, never rejecting: absent/`null` →
  absent, silently; not a finite number (`"8"`, an object, `NaN`) → dropped with a warning; negative
  → dropped with a warning; `0` kept; any large value kept silently; set with zero pickups kept
  silently. Deliberately never warned about: pickups > 0 with no average (the gap line's job, never
  an import's). `DOC_LEGEND.pickupWaitHours` documents it and `DOC_LEGEND.cost` states that no cost
  figure includes it; the in-file readme asks for it in procedure step 1 and asks a variant that
  changes it to say why in the trigger's reasoning (step 4, never checked). `format` stays
  `"gate-and-ledger/v3"` — it enters no formula or count, so an old build drops the unknown
  top-level key and prices and counts identically (decision 59 §5.4). Decision 56's `assumed`
  token for it is **not built** (56 itself isn't).
- **Analysis view** (`renderAnalysis()`, `analyzeProcess()`, `buildLedgerRows()`,
  `docs/design/product/pipeline-analysis.md` / `docs/design/ux/08-analysis-view.md` /
  `docs/design/decisions/14-analysis-view-shipped.md`; restructured onto four axes by BL-012a/
  BL-012b (`docs/design/decisions/38-analysis-axes.md` / `docs/design/ux/16-analysis-axes.md` /
  `docs/design/decisions/40-analysis-axes-shipped.md`), then again onto one overview by
  `docs/design/ux/22-analysis-overview.md` (decision
  [49](design/decisions/49-analysis-overview-shipped.md)) — a third button (`Analysis`) in
  `#viewToggle` alongside Canvas/Tools, read-only, over the currently open pipeline. It never
  mutates workspace state and never calls `autoLayout()`/`persist()`/`renderNodes()` — every money
  figure is read from the existing engine (`nodeDesignCost()`/`nodeManualCost()`/
  `pipelineTotals()`/`subscriptionSummary()`), never re-derived, and flow order reuses
  `rankNodes()` (the longest-path half of `autoLayout()`, extracted as a pure function that never
  touches `x`/`y`). The Project/Workflow/Level selects stay visible on this view (`setView()` hides
  `#workflowTopbarControls` only for Tools); the Layout menu (Tidy, Stage view) carries a `.view-only-workflow`
  class and hides here.

  The page, top to bottom (decision [71](design/decisions/71-flow-run-line-shipped.md), Kimmo 2026-10-19): the
  **run line** (`#analysisRunLine`, first child of the page, always visible, outside every `<details>`;
  below), the quiet Re-analyse row, a header stat row (touchpoints, active effort, handoffs, pickups,
  kept human by decision — purpose clamps to three lines with a "Show all"/"Show less" text button only when it overflows (decision 80, ux/39 L3; a class toggle, no re-render, closed again on every rebuild); per-minute price moved into
  Cost), then three `<details class="analysis-sec">` — **Flow**, **Cost**, **Risks, oversight and
  gaps** — fixed order, never reordered, each showing a one-line gist in its `<summary>` and
  starting **collapsed** (decision 71, reversing decision 49 §5a's "start open"; the text is there to
  be opened, the picture is not). ux/22 superseded ux/16's four-card axis strip + single deepdive panel
  (`axisStripHtml()`/`axisDeepdiveHtml()`/`analysisAxis` are gone); there is no selection state to
  track any more — `renderAnalysis()` fully rebuilds `#analysisRunLine` and `#analysisSections`'
  innerHTML, with no `open` on any top-level section — session-only, nothing persisted, the same "nothing
  survives a rebuild" treatment `nodeCollapsed` gets (nested `<details>` — the step ledger, the
  rules footer, the step × mark matrix — are unaffected and still start collapsed). **Flow**'s collapsed
  "Evidence: steps and cost by stage, every version" group holds the **stage × variant lane chart**
  (`laneGridHtml()`, untouched by decision 71; Risks used it too until decision 64 replaced it
  there with a stage strip) — one row per pipeline in `pipelineGroupOf(currentPipeline())`
  (the exact grouping Compare and the Tool stack board use), ordered baseline → crawl → walk → run
  via `sortVariantsByLevel()` (factored out of Compare's own column order, one rule now backing
  both). The open pipeline's row is outlined and pilled "open"; clicking any other row's name calls
  `switchPipeline(id)` then `setView("analysis")` — Compare's own column-header behaviour, reused
  verbatim. The open pipeline's figures for these rows (and for Cost, below) are the exact
  `proc`/`rows` objects `analyzeProcess()`/`buildLedgerRows()` already built — byte-identical to
  the pre-ux/22 page; every *other* row in the chart is priced fresh via the pipeline-parametrized
  twins (`analyzeProcessOf()`/`buildLedgerRowsOf()`, decision 33 §8.3's pattern), never the open
  workspace's `nodes`/`conns` globals. Columns are the five `STAGES`, plus a "Not placed" column
  only when some step in the group has no stage, plus (Flow only) a trailing **Seats** column
  (`FLOW_SEATS_COL`, fix decision 49 §5a item 3) so the row's stage cells plus its Seats cell sum
  to that row's own design total — seats are pipeline-level, not a step, so they don't belong to
  any one stage cell. No step is ever paired or diffed across rows — decision 33's variant-lineage
  guardrail holds; each row's cells are that row's own steps and nothing else.

  **The Flow run line and Flow items** (decision [71](design/decisions/71-flow-run-line-shipped.md), slice 1 of
  `docs/design/ux/33-flow-run-line.md`, which supersedes `ux/29` in part; replaces decision 49 §5a's
  text-only findings and `flowFindingsHtml()`). `flowItemsOf(nodeList, connList, pickupWaitHours, timing)` (`timing` = `{ runs, iteration }`)
  colours steps by **time, decision [88](design/decisions/88-flow-ranked-by-time.md)** (replaces decision 47's
  wiring rule): `flowTimesOf()` gives each in-flow step its work (hands-on hours), pickup wait and release
  wait (a step that runs less often than work reaches it and that work can't go around waits ½ × working
  hours per iteration ÷ its count; a branch some runs skip counts at the share that reach it), and
  `classifyFlowStep(t)` reads its share of the run's total (`FLOW_TIME_RED` 25 %, `FLOW_TIME_YELLOW` 10 %).
  It returns the items (`bottleneck` = Alert, `watch` and one `rework` per back-edge = Attention,
  `flow-ok` = Nothing flagged; most time first within a level), the counts, `stepState` (each with `time`),
  `times` (run totals: work, waiting, total), the chain and hp. `computeHandoffsPickups()` additionally returns `pickupEdges: [{ from, to, reason }]`
  (ids; `reason` = `trigger | tool-or-agent | role`, the D4 class printed in each item's "How this was
  decided" — never the role text); counts unchanged. `handsOnMinutesOf(n)` is the one hands-on function
  (`analyzeProcessOf()`'s total and the per-step time line both read it). The Flow `<details>` holds,
  in order: the status head (`flowHeadHtml()`: badge + "Bottleneck: {step}" headline (decision 88; was "Expected bottleneck"), counts,
  chain sentence + "Show the chain", dim pickups/handoffs/loops/off-flow line, the `pickupWaitCardHtml()`
  card or "Waiting: not estimated.", a coverage line), the items with counts/time lines, collapsed
  Nothing flagged, collapsed Evidence, collapsed "How this section is read" (`flowFooterHtml()`, prints
  the constants). The stage strip, "Other versions" stacked run lines (ux/33 slice 2) and the Flow model
  read (ux/29 slice 3) are **not built**.
  The **run line** is `flowLayoutOf(nodes, conns, { fi })` (pure; reads type, offFlow, advisory, edges,
  people, hands-on, the classifier and `pickupEdges`; no title/field/reasoning/role text) plus the string
  builder `flowSvgHtml(layout)` — vanilla SVG, no library. Two rows (People = gate/augmented, Automated =
  agent/tool; a square is a person or agent, a dot is a tool), columns = `relaxRanks` over forward flow
  edges, the longest chain as the heavy line, a hatched **break** at each pickup edge (22 units, or
  `clamp(4 × pickupWaitHours, 4, 80)` when set, labelled with the true hours), loops dashed below the rows,
  off-flow steps on a shelf, advisory steps small and dashed. Every in-flow step is named above its mark; an unflagged automated step's name is small and dim, fitted to the room in its row (Kimmo 2026-12-16; `node designer/tests/runline/run.mjs` checks every pipeline in `designer/pipelines/`, outside the Bash sandbox). **Square marks (decision 80, ux/39 L1):** every
  step is a square-cornered mark with a 2px `--ink` border (type colour only in the fill; a tool stays a dot),
  wires and loops turn at right angles (`rr = 0`), and the SVG holds no `<filter>`, gradient or rounded rect.
  Under it sit one caption sentence pair and a native `<details class="rl-key">` "Key" (closed on every rebuild,
  ten short items in two columns); the long explanations live in the Flow footer (ux/39 L2). **Heat** — the only status hue on the
  Analysis page, written exception to `ux/28` D1 and decision 47 §2 (Kimmo 2026-10-19): a flat
  hard-edged square plate behind each Attention/Alert step (decision 80, ux/39 L1: no blur, no gradient; yellow when
  `heat` < 0.5, red from 0.5; the classifier chooses *which* steps; `heat` only picks the shade
  inside the class: `0.15 + min(.30, raw)` / `0.60 + min(.40, raw)`, `raw` = 0.1 per extra feeder + 0.1
  per extra person (cap 5) + when a wait is set `min(.15, pickups × hours / 100)`; never cost, minutes,
  seats or euros) and a flat, very light green band (butt caps, no blur) behind forward connections that are not pickup edges, with
  no flagged or advisory end and not into an output. Tokens `--heat-yellow`/`--heat-red`/`--heat-green`
  live in all three theme blocks. Level also reads without colour (ring, size, barrier). Risks, Cost and
  Compare carry no hue. Read-only: hover/focus lights a step's own connections, click or Enter opens it
  via `jumpToNode()`; handlers are delegated and bound once on `#analysisRunLine` (`wireRunLine()`); no
  `persist()`/`renderNodes()`/`autoLayout()`/undo. Known limits: a connection that skips columns passes
  behind a step; adjacent flagged People steps can collide labels (dense one-person flows such as
  Trial-A); the SVG is never drawn below 1.2× its natural width (Kimmo 2026-11-15: at 0.74× step labels fell to ~7px), so a long flow scrolls sideways, and the Analysis page uses the window's width up to 1440px (was a 920px column).

  **A cycle in the graph is read as rework, not a broken DAG** (BL-014a, decision
  [51](design/decisions/51-cycles-as-rework-shipped.md)). `findBackEdgeKeys(list, links)` runs one DFS
  over the given edges — from every `trigger` node in document order, then from any node not yet
  visited, also in document order — and calls an edge to a node already on the DFS stack a
  back-edge (a loop back to earlier work: a re-prompt after an eyeball check, findings routed back
  to intake). Which of a node's several outgoing edges the DFS follows first decides which edge
  closes a given cycle, so ties are broken deliberately: a node's successors are visited in order
  of their own `config.stage` moving *forward* through the canvas lanes first (unstaged sorts
  last), then by ascending `x`, then by the edge drawn *last* in the document. `rankNodes()` (used
  by the ledger order, the Flow lane chart's ordering, and both directions of
  `longestChainMembership()`/`longestChainPath()`) and `autoLayout()`/Tidy's own inline copy both
  exclude back-edges before their bounded relaxation, so a cycle converges instead of running the
  rank up unbounded on every pass (the exact prior bug: a document with a rework loop read a
  longest chain of 0 steps, and the ledger's flow order was scrambled). `relaxRanks()` is the
  bounded relaxation itself, factored out so the forward and backward passes of
  `longestChainMembership()`/`longestChainPath()` share the *same* already-acyclic edge set (found
  once, from actual flow edges) rather than each re-running `findBackEdgeKeys()` on a reversed
  graph, where "trigger" nodes are sinks and no longer a meaningful seed. Back-edges are excluded
  from chain length/path/waits, rank-based ordering and the "parallel with" tie — **never** from
  handoffs, pickups, fan-in, or any cost formula, which stay structural counts over drawn edges
  regardless of direction. On a graph with no cycle, `findBackEdgeKeys()` finds nothing and every
  figure above is unchanged — verified byte-identical against the Scrum SDLC baseline seed.

  **Cost section** (`costSectionHtml()`) — today's step ledger + findings, scoped to Cost only,
  visible up front: the headline money line, the per-month secondary figure, and the ranked
  findings list, followed by the per-minute price and a "nothing flagged" count, then two nested
  collapsed `<details class="inner-details">` — **Step ledger** (`ledgerHtml()`, unchanged) and
  **How these are computed (thresholds)** (`costRulesFooterHtml()`, the former static
  `#analysisFooter`'s rules content, now living where it's read). Nothing here is new content —
  ux/22 §3 folds two parts away, it doesn't add any. It classifies every work step
  (`agent`/`augmented`/`tool`/`gate`; trigger/output are boundaries)
  into one of **three** categories, first match wins: **Cost concentration** (`share ≥ 25%` of
  `pipelineTotals().design`) > **Cost lever** (an unmarked step's one-rung automation-ladder saving
  ≥ 10% of design) > **Nothing flagged**. `categoryFor()` no longer takes a `baselineZero`
  parameter and no longer returns `"unmeasured"` — BL-012a (decision 38, ux/16 §5.1) dissolved the
  old **Unmeasured** category (a document-quality fact: a human step with `manualMinutes = 0`, or
  the whole pipeline with no baseline) out of this enum entirely; that fact now lives in the
  Risks, oversight and gaps section (below) as its own count, never silencing an economic one via
  first-match-wins (the exact
  bug decision 22 §4.3/§6.2 had to hand-patch and name). The ledger row's own hatched "no data" bar
  is unaffected — it now reads `row.byHandUnmeasured` (`row.isHuman && row.manualMinutes <= 0`)
  directly, independent of category, so the visual encoding a reader sees is unchanged even though
  the category pill on that row is now whatever the share/lever tests naturally produce (usually
  "Nothing flagged"). These are the **display labels only** — decision
  [22](design/decisions/22-baseline-documents-and-honest-categories.md) §4/§6 renamed them from
  Bottleneck/Could-automate-further/Good (same rules, same thresholds, zero arithmetic changed)
  because "Bottleneck" claims a throughput fact this page cannot compute (no wait/queue time) and
  "Good" turned a residual — failing two money tests — into a verdict. The **internal wire names**
  (`categoryFor()`'s return value, `CATEGORY_LABEL`'s keys, the `data-category` attribute:
  `bottleneck`/`automate`/`good`) are kept stable and never persisted or exported — the same
  "internal key stable, UI label different" convention `gate`/"Human actor" already carries (see
  Node types below); read the display label from `CATEGORY_LABEL`, never the wire name. The tool
  must never synthesise a throughput or value-add claim from cost data (decision 22 §4.1) —
  "bottleneck" is permitted in exactly one place, a line inside the nested "How these are
  computed" details naming what the page *cannot* say, pointing at
  `docs/design/product/parking-lot.md` → "Time as a second value axis".
  The one-rung ladder (gate → augmented at 50%, augmented → a lower human share or agent) is
  computed for display only and is always `null` on a step marked `config.mustStayHuman` (see Node
  types); a Cost-concentration row now also **shows its own lever figure** when one exists and the
  step isn't marked (decision 22 §4.3 — previously computed by `leverFor()` but only ever reported
  on a Cost-lever row, hiding the largest arithmetic fact on a document like the Scrum baseline). A
  Cost-lever row/finding may also display that step's own risk marks (`riskMarkChipsFromList()`,
  the same neutral outlined `.tag-pill.tag-riskmark` shape `ux/11` established) — reporting an
  existing fact next to an existing figure, never a new rule; no rung is ever suppressed because a
  step carries a mark (decision 26 §3.2, unbroken). A **step ledger** renders one div bar per work
  step (one solid "this design"/"this process" bar, or a hatched "no time recorded" bar on a human
  step with 0 minutes, plus a dashed ghost for the lever when one exists; no hollow "by hand" bar
  any more — the scale is sized to `design` and seats only) plus a non-clickable Seats row, on a shared linear €-scale; a **findings
  list** (`#analysisFindings`, nested inside the Cost panel) ranks computed, templated sentences —
  Cost concentration first, then Cost levers, then seats, then one pipeline-level card naming the
  declared **`EXTRA minutes`** total (decision [41](design/decisions/41-level-definitions.md) §6/A2,
  `docs/design/ux/17-loop-visibility-and-legibility.md` P2b, shown only when at least one
  gate/augmented step — off-flow included — declares a positive value) — "€X/{unit} … declared
  EXTRA time … (N steps)", summing `stepHumanCost()` over each step's declared fraction of
  `manualMinutes` (an augmented step's contribution priced at its own `humanShare`, the same known
  gap decision 41 §6.6.3 names) — then kept-by-decision/structural flags, then a collapsed "N steps
  with nothing flagged" — with the former data-gap tier (baseline framing, the
  counterfactual total, "no baseline") and the former pickups/handoffs tier **dropped from
  this axis entirely** (the former is not reproduced anywhere as an aggregate — the header's
  baseline-styled money line and each row's own ledger bar still carry the underlying facts; the
  latter's counts live on the Flow section's gist line instead); and the nested "How these are
  computed (thresholds)" details (`costRulesFooterHtml()`) prints the 25%/10%/5-min thresholds as
  named constants (`COST_CONCENTRATION_SHARE`, `COST_LEVER_SHARE`, `GATE_MINUTES_GUARD` — renamed
  from `BOTTLENECK_SHARE`/`AUTOMATE_SAVE_SHARE`, same values 0.25/0.10) plus a line naming
  `RATE_MISMATCH_RATIO`'s absence (removable once BL-012c ships). That same paragraph points at
  the Risks/Flow sections for what Cost itself cannot say. Empty-pipeline (no work steps) and
  no-human-time (every human step has 0 minutes; `noHumanTimeOf(proc)` is the one predicate behind the
  seats caveat) are first-class states, not errors — and **never fire on a
  `level: "baseline"` pipeline** (`isBaseline(p)`): the header money line, human-touchpoints stat
  and active-effort stat each render a baseline-only variant (one figure, no arrow, no "was N";
  see Savings engine above). Clicking a ledger row or a finding's step name jumps to Workflow and
  scroll-highlights that node (`.node-jump-highlight`). No stored analysis, no in-product model
  call — this is display-only arithmetic over the document already in memory.

  **Flow section** (`flowSectionHtml()`) — its head, items and footer are described above (decision 71);
  its collapsed Evidence group is the stage × variant lane chart described above
  (`flowLaneCell()`: dots are steps in flow order, filled with their `--type-*` colour; off-flow
  steps come after a thin separator as dashed rings; a neutral bar under each stage names that
  stage's share of the *row's own* design cost, with the € figure — no per-stage label, "no
  bottleneck, no most-cost" per ux/22 §5 item 1) plus the real handoffs/pickups/off-flow counts
  already computed by `computeHandoffsPickups()` in the gist line — no new arithmetic. When
  `pickupWaitHours` is set, the gist also appends "· N h waiting per run", and the status head renders
  one **wait card** (`pickupWaitCardHtml()`, `data-kind="flow-wait"`) as its waiting block
  (decision 59/60, ux/26 §5; moved by decision 71): pickups × the average = waiting per run, beside hands-on
  time and flow efficiency (`proc.pickupWait`, built in `analyzeProcessOf()`: `waiting = pickups ×
  hours`; hands-on = Σ over in-flow, non-advisory gate `manualMinutes` and augmented `manualMinutes
  × humanShare`, per person, not × `people`, not × count, ÷ 60, agents/tools 0, a floor;
  `efficiency = handsOn ÷ (handsOn + waiting)`, absent when hands-on is 0). It is **per run, never
  per iteration**, hours always (`fmtHours()`/`fmtPct()` — never days), plain, uncoloured, and feeds
  no flag, category, lever or Bottleneck/Watch. A nested collapsed "How waiting and flow efficiency
  are computed" `<details>` states the structural limits once (parallel branches add as if
  sequential, one average for every pickup, unweighted by frequency, back-edges count). States: no
  average → no card (Flow is unchanged); `0` → a "nothing waits" card at 100%; no pickups → one
  sentence. The Risks section's **Structure** gap group gains one pipeline-level line when pickups
  > 0 and no average is set (`gapsAxisData().missingPickupWait`, counted in the section gist like a
  missing `purpose`, never in `flaggedCount`, no per-step mark, no import warning). Two shipped
  caveats were rewritten always, set or not: the Flow lane caveat ("the bars say nothing about where
  work waits") and Cost's rules-footer line ("prices effort, never waiting"), so the page never
  tells two stories. The deeper
  view (declared-rate mismatch, a critical path) still isn't built; BL-012c (F2/F3,
  `RATE_MISMATCH_RATIO`) is deferred by Kimmo, not rejected — do not build it without a fresh
  instruction.

  **Risks, oversight and gaps section** (`risksSectionHtml()`, `ux/28-risks-status-redesign.md`,
  decision [64](design/decisions/64-risks-status-shipped.md)) — **status first, evidence underneath**. A pure
  `riskItemsOf(nodeList, connList)` returns the items for any `(nodes, conns)` pair (so
  `riskVariantsHtml()` can score sibling variants without touching workspace globals); it reads only
  stage, risk marks, off-flow, type and the graph, never a title, field or reasoning text. Three
  levels, **no hue** (shape + word; Kimmo 2026-10-09 declined the `--bad` exception): **Alert**
  (filled triangle badge — a risk mark states a harm and nothing is in place for it), **Attention**
  (outlined diamond — wire name `look`; a gap or unexamined area the tool can't judge), **Nothing
  flagged** (thin circle — wire name `ok`; always printed beside a coverage line, "Read from m of n
  steps that state what they touch"). Section status = the highest level among items, no score, no
  weighting; items run latest stage first (Operate → Plan, then pipeline-level, then unstaged), an
  order not a ranking. Items: `oversight-gap` (Alert; one per step failing `oversightFails()`, the
  ux/24 sentences verbatim), `no-watch` (L1), `self-only` (the marked step's only person is its own
  doer, `personBeforeState === "self"`), `off-flow-marked`, `no-test` (L2, Attention only),
  `none-stated` (no work step carries a mark), and under Nothing flagged `oversight-ok` and
  `stage-populated`. **Lifecycle gate G**: stage rules run only if an in-flow work step is placed in
  Deploy; L1 fires when no work step (off-flow counts, triggers/outputs don't) is placed in Operate —
  Alert only when a marked in-flow Build/Test/Deploy step exists **and** every work step has a stage,
  else Attention (the unstaged downgrade names the unstaged steps). L1/L2 read the author-set
  `config.stage` only; the lane being populated is all they check, not what its step does. Document
  gaps (no reasoning, no minutes, no tool kind, structure) **never** set status; they sit in a
  collapsed "Document gaps · N" group. Layout: status head (`.risk-head`), a stage strip
  (`riskStripHtml()`, hidden when no work step has a stage), the "Other versions of this process"
  line, items (`riskItemHtml()`, each with a collapsed "How this was decided": rule, cannot see, this
  changes when), a collapsed "Nothing flagged (n)" group holding C2 verbatim, the **model-read slot**,
  then collapsed "Evidence: step × mark matrix" (`oversightMatrixHtml()`, unchanged), "Document gaps"
  and "How this section is read". The lane grid, its legend, `riskLaneCell()`, `isGapRow()` and C3
  (folded into the coverage line) are gone from Risks; `laneGridHtml()` stays for Flow. The model
  read is a **paste loop, not a model call**: "Copy risk-review prompt" copies `RISK_REVIEW_BRIEF` + the
  tool's own items as plain text + `pipelineDoc()`; "Paste the answer" opens `#riskReviewSheet`
  (static markup outside `#analysisSections`), `parseRiskReview()` extracts the `{critique}` JSON or
  keeps the text, and the result lives in the session-only `riskReviews[pipelineId]` map (never
  persisted, exported or in undo; lost on reload; every string `escapeHtml()`-ed and length-capped;
  labelled "not part of the status", neutral styling, never moves status). Decision
  [52](design/decisions/52-oversight-before-the-effect.md)/
  [55](design/decisions/55-oversight-before-the-effect-shipped.md) replaced the single "reaches an output
  with no person on the path" test with a per-mark one: `MARK_TIMING` (`{ money: "run",
  "customer-facing": "output", irreversible: "run", "personal-data": "run" }`) says where each
  mark's harm happens — `money`/`irreversible`/`personal-data` at run time (a person must sit
  *before* the step, or be the one doing it), `customer-facing` at output time (a person must sit
  *between* the step and an output, unchanged). Both walks run over **F**
  (`forwardFlowEdges()` — `flowEdges()` minus decision 51's back-edges), so the rework-loop fix and
  the oversight test read one consistent graph. `personBeforeState(n, nodes, conns)` (pure, no
  globals) returns `earlier | self | both | none | off-flow`: `earlier` if every path in from an
  unwired start passes at least one `gate`/`augmented` step, `self` if the marked step itself is
  `gate`/`augmented` (the person doing the effect, tracked separately from an ancestor and never
  merged with it), `both` for both, `none` if some path in has no person on it at all (including
  "no path in exists") — only `none` fails. `firstUncheckedOutput(start, nodes, conns)` (revised;
  walks F only) returns the first output an unchecked path reaches (customer-facing fails), `null`
  when every path to an output passes a person first (checked), or the `NO_OUTPUT` sentinel when
  the step reaches no output at all on any path — a third state, fixing an old vacuous-✓ bug (an
  unreachable output used to read as covered). `oversightFails(n, nodes, conns)` stays the **one**
  predicate: a risk-marked, in-flow step fails when any of its run-time marks' `personBeforeState` is
  `none`, or its `customer-facing` mark's `firstUncheckedOutput` finds an unchecked output. The
  evidence matrix lists rows in the ledger's own flow order, columns the four risk marks
  (✓/· dot, never colour), **"Person before it runs"** (`Earlier step | This step | Both | None |
  Off flow`, from `personBeforeState()`) and **"Person before an output"** (`Yes | None | No
  output | Off flow`, from `firstUncheckedOutput()`) — both filled for every row, marked or not,
  with a one-line caption naming which marks read which column — plus "Kept human by decision" (✓
  in the amber kept-human family on `gate`/`augmented` only when `mustStayHuman`, `N/A` on
  `agent`/`tool`). No score column, ever, and no colour ramp anywhere beyond that one reused amber
  signal (decision 26 §6.2, decision 38 §2.0 rule 5, ux/22 §5 item 2). `firstUncheckedOutput()` is
  distinct from the older, unchanged `reachesOutputUnchecked()` (still used only by Cost's own
  structural flags) — the two questions (Cost's "does an agent's own output go out unchecked" and
  Risks' per-mark oversight test) stay separate functions on purpose.

  BL-006 (decision [16](design/decisions/16-iterations.md)) makes every money figure here per-iteration
  (per month with none), with a per-month secondary line on the header's money line only when an
  iteration is set; a `uniformRuns()` switch (true only when there's no `iteration` and no work
  step has its own `perIteration` — every pre-BL-006 document) relabels two stats: "Active human min/run" (uniform: `Σ manualMinutes × people`, humanShare-weighted for augmented, decision 76) → "Active human person-hours /
  {unit}" (the figure itself changes to `Σ manualMinutes × people × count / 60`), and "Handoffs /
  run" / "Pickups / run" → "Handoffs" / "Pickups in the process graph" (structural counts,
  unweighted by any step's count — weighting an edge would need a per-edge frequency, deferred).
  `GATE_MINUTES_GUARD` reads `manualMinutes` per person, per occurrence — never multiplied by
  `people` or `count` — since it classifies the step, not its total cost. The three categories'
  sentence templates all carry the step's own count and head count
  (`× {people} people`, omitted when 1; `× {count} / {unit}`), and the Seats ledger row and its
  one findings sentence use `fmtSeats()` (2 decimals) on `seatsPerIteration`, the same standalone
  formatter the subscriptions block and breakeven comparison use.
  Decision [29](design/decisions/29-off-flow-steps.md) adds one predicate, `isOffFlow(n)`
  (`n.config.offFlow === true`), that four flow-graph claims read: `computeHandoffsPickups`
  excludes every edge with an off-flow endpoint (real or invented — there is no per-edge
  exclusion) from both Handoffs and Pickups, which empties `pickupsInByNode` for that node and so
  the `waits` flag ("the run stops here until…") requires no separate change; the `dead-end` and
  `orphan` structural flags are suppressed on a marked step (the same flow claim in sentence form —
  leaving them alone would trade a wrong number for 5×2 phantom findings on a document like the
  Scrum baseline); and `reachesOutputUnchecked` traverses flow edges only, for consistency (currently
  unreachable — no shipped document has an off-flow agent). The Tier-7 findings sentence names how
  many of the work steps the handoffs/pickups counts were measured over whenever any are off flow,
  in the author's own frame ("N more run on their own cadence"), and never lets a falling handoff
  count read as an achievement. Nothing else moves: `nodeDesignCost()`/`nodeManualCost()`/
  `pipelineTotals()`, every category, `leverFor()`, the ledger bars and `rankNodes()` are unchanged
  by the marker (decision 29 §4) — an off-flow step is a human touchpoint that is not a handoff,
  two different figures, never collapsed into one. The Analysis view never reads `config.toolKind`
  (decision 32 §1/§4) — the generated Tool stack board below is its only consumer.
  Decision [57](design/decisions/57-advisory-steps.md) adds the companion predicate `isAdvisory(n)`
  (`n.config.advisory === true`) for the step that *waits* for upstream but *holds nothing up* —
  the gap between "in the flow" and off-flow. `computeHandoffsPickups` drops a pickup into an
  advisory step only (handoffs are unaffected — the work still changes hands); the `dead-end` flag
  is suppressed on an advisory step (its own drawing convention is a branch with no edge out) but
  `orphan` is **not** — an advisory step still waits for upstream, so "nothing starts it" stays a
  real complaint, unlike off-flow's own full suppression of both flags. `isCheckpoint(n)` (below)
  also excludes it. The Flow head's dim line restates the count in words next to the off-flow count
  ("N holds nothing up"), never an item, for the same reason the off-flow count isn't one: a falling checkpoint count must never read as an achievement.
  **Re-analyse** (decision [65](design/decisions/65-reanalyse-prompt-shipped.md)) — a quiet `#btnReanalyse` in a static
  `.analysis-actions` row above `#analysisHeader` opens `#reanalyseSheet` (static markup, `.sheet-backdrop`/`.sheet`
  chrome, Escape/backdrop/Close, focus returns to the opener). On open, `reanalysePrompt()` fills a read-only `<pre>`
  with the named constant `REANALYSE_BRIEF` + the in-file `#readme` text + `pipelineDoc(currentPipeline())`; Copy uses
  `copyText()`. The brief asks for `Findings` and `Suggested edits` as one-line numbered/bulleted items naming each
  step id in backticks. The sheet also has a quiet **"Model's answer"** paste box (labelled "not part of the analysis"):
  "Make checklist" runs `parseReanalyseAnswer()` (list lines under the Findings / Suggested edits headings, or all list
  lines as "Items" if neither heading is found; 20,000-char input cap, 400 per item, 40 items) into the session-only
  `reanalyseAnswers[pipelineId]` map (never persisted, exported, in undo, or on a pipeline; lost on reload). Each item gets a
  tick box (state lives in that record) and "n of m done"; `reanalyseTextHtml()` escapes the text and turns exact matches
  of the open pipeline's node ids (backticked or bare) into links that close the sheet and `jumpToNode()`. Ids are
  resolved at render time, so an edited document re-links. "Clear" drops the record. No model call, no workspace write, no
  `persist()`/`renderNodes()`/`autoLayout()`; the textarea is continuous-typing and has no input listener.

- **Tool stack board** (`TOOL_DEFS` / `TOOL_ICONS` / `TOOLBOARD_COLUMNS` / `MODEL_PRODUCT` /
  `renderStageBoard()`, decision [32](design/decisions/32-tool-identity-on-nodes.md) superseded in part by
  `docs/design/ux/18-process-level-tool-stack.md`, shipped per decision
  [43](design/decisions/43-process-level-tool-stack-shipped.md)) — **per *process*, generated, read-only**.
  It calls `pipelineGroupOf(p)` (the exact function Compare uses, below) on the currently open
  pipeline and shows, once, every tool/product named anywhere across that whole group — a
  pipeline with no `process` set, or alone in its group, still renders the board, scoped to that
  one pipeline (a group of one, the default state before anyone sets `process`). Computed live on
  every render — from the active workspace's `nodes` for whichever member is currently open, from
  the `pipelines` store for every other member — the same "derived, not stored" posture
  `renderAnalysis()`/Compare already have; still no stored state, no `localStorage` key of its own,
  not part of export/import, no cost figure anywhere on any card (decision 32 §3.4, unchanged).
  **Three identity sources merge into one product-identity space** (ux/18 §5, widened by decision
  [50](design/decisions/50-ai-coding-tools-as-step-identity.md)/BL-014g): a `tool` node's
  `config.toolKind` (+ `config.toolModel`/`config.toolRuntime` for the one composed capability,
  `selfhosted_llm`) is read as the product directly via the unchanged `boardIdentityOf(n)`; an
  `agent`/`augmented` node's **own** `config.toolKind` — when the author has set one, restricted to
  `AI_TOOL_KINDS` — is read the same direct way (a `custom` card only when `config.toolName` is
  set; the model never produces a second card once a tool is named); and only when an
  `agent`/`augmented` node has **no** `toolKind` does the board fall back to reading its
  `config.model` through a small, view-local lookup, `MODEL_PRODUCT`, that keeps only the
  vendor/product half and discards the price tier — both Claude tiers collapse into one `claude`
  identity, `"Small/fast model"` maps to no card at all (a tier name, not a product), and
  `GPT`/`Gemini` get their own view-only identities (`"product:gpt"`/`"product:gemini"`) since
  `TOOL_DEFS` has no entry for either yet. `toolboardIdentityOf()` implements this order (`tool` →
  `boardIdentityOf`; `agent`/`augmented` → own `toolKind` → `MODEL_PRODUCT[model]` → `null`) as one
  function, and `toolboardUnidentifiedCount()` is defined directly from it
  (`toolboardIdentityOf(n) === null`) so the "N steps name no tool yet" line can't drift from which
  cards actually get built. A card is the product, never the step type or price tier that named
  it — no card ever reads "Agent," "Augmented," "Opus-class" or "Sonnet-class".
  `toolboardCardHtml()` implements ux/18 §8.1's grouping rule: one card per `(identity, column)`
  across **every node in every included member pipeline**, carrying a **level badge** per distinct
  level that named it (`LEVELS`-ordered, `.analysis-level-pill`) and a step list labeled by
  *pipeline name* first (since a card can now merge steps from more than one document), with
  clicking a step doing `switchPipeline()` then `jumpToNode()` — Compare's own two-call pattern,
  reused — skipping the switch when that step's pipeline is already open. **The five canvas stage
  lanes fold into three display-only columns** — `TOOLBOARD_COLUMNS`: Plan → **Intent**,
  Build+Test → **Build**, Deploy+Operate → **Run** — a Tools-view-only regrouping; `config.stage`
  keeps its five values and its one true source (dragging a node into a canvas stage band, see
  Canvas stage bands above) unchanged. **"Run" is a known, accepted, deferred naming collision**
  with the level-filter chip's own "Run" (below) — an earlier "Ship" rename was tried and reverted
  on Kimmo's own review; do not silently reintroduce a rename without a fresh instruction. A level
  filter (`toolsLevelFilter`, multi-select chips: All/L0 · baseline/L1 · crawl/L2 · walk/L3 · run, default All,
  mutually exclusive with the four specific chips) narrows *which member pipelines' nodes* feed the
  board — never which already-built cards are shown after the fact, so a card badged only for a
  deselected level disappears entirely rather than losing its badge. Session-only, never
  persisted, reset on every fresh entry to the Tools view and on every pipeline switch (an empty lane reads "No tool in this workflow." under All, "No tool at this level." with one chip, "No tool at these levels." with several, decision 80 / ux/39 L4) — the same
  "nothing survives a rebuild" treatment `nodeCollapsed` gets. An identified node with no
  `config.stage` still lands in a sixth
  "Not yet placed in a stage" region below the three columns (decision 32 §3.1's "may not vanish"
  rule, now spanning both identity sources); a quiet, non-warning line states how many steps
  (either source, across the whole level-filtered group) name no product yet, appearing only when
  non-zero. `selfhosted_llm` stays the one **composed capability** (`model` × `runtime`, neither
  half meaningful alone — decision 04) and still lives on the *node*, not a board card; an unpaired
  tool-side card and an agent/augmented step naming `"Open-source, self-hosted"` merge into one
  card (both resolve to the identity `selfhosted_llm:?:?`), a paired tool-side card stays separate.
- **Compare view** (`renderCompare()`, decision
  [33](design/decisions/33-variant-lineage-and-comparison.md), `docs/design/ux/13-compare-view.md`) — a
  fourth view (`Canvas | Tools | Analysis | Compare`), always visible, read-only over a **group**
  of pipelines: every stored pipeline whose `project` **and** `process` (each via `slug()`, decision 67)
  match the currently open pipeline's — "versions of one workflow", never across workflows in a project.
  Project › Workflow is stated once above the table (`.compare-context`) and the column heads and
  the Tools board's step list / Flow lane rows / Risks "other levels" use the level label
  (`variantLabel(p)`: `L1 · crawl`, with ` (2)` on a second document at the same triple; small pills show
  `L1` with the full label as `title`). With fewer than two members in that group, the view
  renders one of two instructional empty states (no `process` set on the open pipeline, or alone in
  its group) rather than a table. Otherwise it renders a CSS grid table — rows are measures, columns
  are variants, capped at 4 and ordered `baseline → crawl → walk → run` (a quiet line names any
  more) — with 11 primary rows in 3 labeled bands (Ambition & cost / Who's in this process / Effort)
  and 5 secondary rows below a plain divider (Pickups, Seats, Breakeven, Steps by type, Kept human
  by decision). **Binding constraint, never relaxed**: human touchpoints, checkpoints, handoffs,
  off-flow steps and advisory steps carry zero colour coding — only the Δ-vs-baseline row gets
  green/red, since colouring a falling handoff (or checkpoint) count would imply an automation that
  a reclassification (e.g. marking a step off-flow or advisory) could equally explain (decision 33
  §2.1). "Who's in this process" carries a **"Checkpoints (in the flow)" row** directly under
  "Human touchpoints" (decision 41 §3.1/§6.6, `docs/design/ux/17-loop-visibility-and-legibility.md`
  P1, amended 2026-10-01 by decision [57](design/decisions/57-advisory-steps.md) §3.1 E3) — a checkpoint is
  a `gate`/`augmented` step that isn't `config.offFlow: true` and isn't `config.advisory: true`
  (`isCheckpoint(n)`, a pure filter next to `isOffFlow()`/`isAdvisory()`), the unit decision 41's
  ordering test (`approvals(crawl) > approvals(walk) > approvals(run)`) is built from. It never
  distinguishes an approval from an issue-report branch (one count, not two) and carries a fixed
  caption stating that, plus the off-flow/advisory exclusions, correctly (decision 57 / ux/25 §5.6,
  BL-014j — the caption previously overclaimed that issue-report branches weren't counted here,
  independent of decision 57). An **"Advisory steps" row** sits directly after "Off-flow steps",
  counting work steps with `config.advisory: true` (decision 57 §3.1 E4) — a falling checkpoint
  count must be explainable on the same screen as a rising advisory one: "the review became
  advisory" and "the review was removed" are different designs. The **Effort** band also carries
  **"Waiting per run"** (`56 h`, sub "7 pickups × 8 h") and **"Flow efficiency"** (`31%`, sub "24.7 h
  hands-on") directly under "Active human effort" (decision 59/60, ux/26 §7), each column read from
  its own `analyzeProcessOf()` (which is passed `pickupWaitHours` — never the workspace globals);
  a column with no average reads "not estimated", never `0 h`; **no Δ and no colour class on either
  row** (a fall can come from a reclassification or a smaller typed average, not only a better
  design), with a one-line per-run note. The Δ row's reference is chosen by `referenceBaselineOf()` (shared with the verdict bar, decision 63) and needs exactly one
  `level: "baseline"`
  member among the visible columns to have a reference; zero or more than one replaces the row with
  a stated fact, never dashes. A comparability strip above the table states (never judges) any
  currency/iteration/rate/runs disagreement across the visible columns (and, per decision 59/60,
  differing `pickupWaitHours` values, or the average set in some columns only, naming those
  columns); a currency mismatch further
  suppresses the Δ row entirely, since this codebase does no currency conversion. The one
  interaction is a column header click, which calls `switchPipeline(id)` (persist the currently open
  pipeline, swap `currentId`, `loadWorkspace()`) then `setView("analysis")` — the exact two-call
  sequence a ledger-row jump already performs elsewhere in the app. Nothing here is a new number:
  every cell reads `pipelineTotalsOf()`/`analyzeProcessOf()` (see Savings engine / Budget calc
  above) over the *column's own* pipeline object, never the open workspace's globals — the
  refactor that made this possible (decision 33 §8.3) changed no figure for the open pipeline,
  verified by comparing `pipelineTotalsOf()`/`analyzeProcessOf()`'s output for the Scrum SDLC
  baseline seed against its own worked-example numbers in decision 33 §5.2 before and after.
  `isBaseline(p)` is unchanged by this feature — still `level === "baseline"` alone (decision 33
  §8.1, a deliberate, recorded deferral).

## Node types

Six fixed types (`trigger`, `agent`, `augmented`, `tool`, `gate`, `output`), defined in
`BLOCK_DEFS` / `ICONS` / `TYPE_LABEL`. Note: the `gate` type is internally still called `gate`
(id, CSS classes, `presentTypes.gate` checks) but is labeled **"Human actor"** in the UI — this
was a deliberate rename that kept the internal key stable to avoid a data migration; don't
rename the internal `type` string without also writing a migration for existing `localStorage`
data and exported JSON files.

`augmented` ("Augmented" in the UI) is the newest type, added as an additive slice (see
`docs/design/decisions/03-augmented-node.md`) — a person and an AI share the step. It is the
only node type that costs **both** ways: an agent-style model cost (`config.model`/`mode`/`api`;
`config.sub` is gone — subscription prices live only in the pipeline's `subscriptions`) plus
`config.humanShare` (a 0–1 fraction, default 0.5, edited in the inspector as a whole percent) of
`config.manualMinutes` as human time — the same single minutes field gate shares (decision 08;
since decision 62 only gate and augmented carry it, and on augmented it is the whole step's time). Document authors may also write `type:"copilot"`, `"human+ai"`, `"human-ai"`,
`"ai-assisted"`, `"assisted"`, `"augment"`, or `"copiloted"` — `TYPE_ALIASES` canonicalises all of
these to `augmented`. `config.people` (decision [16](design/decisions/16-iterations.md), BL-006) — gate
and augmented only — multiplies the human part of the cost only: on augmented, the human share
(`config.humanShare` of `config.manualMinutes`), never the model cost, and never the touchpoint
count (still one per step, decision 03). Every priced type (agent, augmented, tool, gate) also
carries an optional `config.perIteration` overriding the pipeline's `runs` for that step alone —
see the Budget calc and Export/Import bullets above for the full contract.

`gate` and `augmented` only also carry an optional `config.mustStayHuman` (boolean; default
`false`, and only `true` is ever stored or exported — see `docs/design/product/pipeline-analysis.md`
§2.6). It's a decision, not an effort estimate: a named person must stay in this step. It changes
no cost and no touchpoint count — it only tells the Analysis view not to suggest automating this
step further (no ladder rung, no ghost bar; the step can still be classified Bottleneck or
Unmeasured, since the marker never hides the cost). Set by a discrete "Must stay human" toggle on
the gate/augmented node card (`renderNodes()`'s `[data-role="must-human-toggle"]` handler — pushes
undo, calls `renderNodes()`, persists — the same shape as the `mode` toggle beside it, not a
continuous-typing field). `validatePipeline` rebuilds `config` key by key, so this field is copied
explicitly: `true` on gate/augmented is stored; `true` on any other type, or any non-boolean value,
is dropped with a warning naming why.

`agent`, `augmented`, `tool` and `gate` (the four priced work-step types — not `trigger`/`output`)
also carry an optional `config.riskMarks` (decision
[26](design/decisions/26-risk-marks-per-step.md), `docs/design/ux/11-risk-marks.md`): an array of zero to
four closed-vocabulary strings — `money`, `customer-facing`, `irreversible`, `personal-data` — a
**set**, order-insensitive on input but always serialized/displayed in that fixed canonical order
(no severity meaning). Each is a fact the author asserts about what the step touches (moves money;
its output reaches someone outside the team unreviewed; undoing it needs more than an edit inside
this workflow; it touches an identifiable person's data) — never inferred, defaulted or suggested
by the tool from the node's type, stage, cost or `mustStayHuman`. Absent means "not stated", never
"safe". It changes **no cost, no touchpoint count, no category, no finding and no ladder rule** —
it enters zero formulas. `riskMarks` and `mustStayHuman` are deliberately orthogonal axes, not
variants of one another: `mustStayHuman` is an **ambition** decision (who does this step, the
author's call, no reason required); `riskMarks` are **assurance** facts (what the step touches,
which is input to how much checking it needs). Neither may set, suggest or imply the other, and no
automation-ladder rung is ever suppressed because a step carries a risk mark. Set by four discrete
toggle buttons on the `agent`/`augmented`/`tool`/`gate` node card (`renderNodes()`'s
`[data-role="riskmark-toggle"]` handler — pushes undo, mutates the set, calls `renderNodes()`,
persists; deletes the key entirely rather than ever storing `[]`), the same discrete-action shape
as the `mustStayHuman` toggle, not a continuous-typing field. `validatePipeline` rebuilds `config`
key by key, so this field is copied explicitly, normalizing case/separator variants
(`"Money"`, `"PERSONAL_DATA"`) and the `"pii"` → `personal-data` alias; marks on `trigger`/`output`
drop the whole field with a warning, an unknown mark string drops just that mark with a warning,
and duplicates/known-alias variants are deduped silently. `format` stays `gate-and-ledger/v3` — no
bump, no migration, the `config.stage` precedent.

`agent`, `augmented`, `tool` and `gate` only (not `trigger`/`output`) also carry an optional
`config.offFlow` (decision [29](design/decisions/29-off-flow-steps.md),
`docs/design/ux/12-off-flow-marker.md`): a boolean, only `true` ever stored, recording that this
step runs on its own clock rather than in the flow — nothing downstream waits for its result and
it waits for nothing upstream (a standup, a retro, a recurring digest). It changes **no cost and
no touchpoint count** — it only stops the Analysis view counting this step's connections as
handoffs or pickups, and stops it reporting the step as a dead end or an orphan (see Analysis view
above for the exact predicate). A marked step may still have connections drawn to it; they render
identically to any other edge (same ports, same routing, same click-to-delete) and are simply
ignored for those counts — marking never deletes an edge and the tool never offers to.
**`offFlow` is never inferred from connection count, node type, stage, `perIteration` or title** —
a zero-connection node is genuinely ambiguous between "deliberately off flow" and "forgotten and
unwired", and only the author can tell those apart; inferring it from having no edges would delete
the `orphan`/`dead-end` findings that exist precisely to catch the second case. Set by a discrete
"Off-flow" toggle on the `agent`/`augmented`/`tool`/`gate` node card (`renderNodes()`'s
`[data-role="offflow-toggle"]` handler — pushes undo, calls `renderNodes()`, persists; deletes the
key entirely rather than ever storing `false`), grouped between the must-stay-human toggle (where
present) and the risk-marks section — not a continuous-typing field. Rendered as a round-outline
`.tag-pill.tag-offflow` chip (leading `↻` glyph) that **leads** the collapsed pill row and echoes
read-only as the second child of `.node-body` on the expanded card, right after the cost chip.
`validatePipeline` rebuilds `config` key by key, so this field is copied explicitly: `true` on
agent/augmented/tool/gate is stored; `true` on trigger/output is dropped with a warning naming the
migration path (wire a scheduled trigger into the marked step instead); any non-boolean value is
dropped with a warning. `format` stays `gate-and-ledger/v3` — the field enters no money formula,
though an old build that drops the key while the document's invented flow-edges are still present
will recompute the pre-fix handoff/pickup count rather than merely losing a chip, a known and
accepted gap (decision 29 §6.4) mitigated by removing those edges at the source (see Seeded
examples above) rather than by a format bump.

`agent`, `augmented`, `tool` and `gate` only also carry an optional `config.advisory` (decision
[57](design/decisions/57-advisory-steps.md), `docs/design/ux/25-advisory-steps.md`): a boolean, only
`true` ever stored, recording the state in between "in the flow" and `offFlow` — this step waits
for upstream (the work reaches it every time), but nothing downstream waits for its result (a
review that comments but can't stop a merge, a scan that doesn't block a deploy). It changes **no
cost and no touchpoint count** — it stops an edge *into* the step counting as a pickup (handoffs
are unaffected: the work still changes hands), stops the step counting as a checkpoint
(`isCheckpoint`, amending decision 41 §3.1), and stops the step's lack of an outgoing edge firing
the `dead-end` flag (`orphan` is **not** suppressed — an advisory step still waits for upstream, so
"nothing starts it" stays a real complaint, unlike `offFlow`'s full suppression of both flags). Draw
it as a branch off the step it checks, with no connection out — the marker never deletes an edge
and the tool never offers to, same as `offFlow`. **Never inferred** from connection count, dead-end
shape, type, stage, title, `fields` text, `reasoning`, `riskMarks`, `mustStayHuman` or level — the
author sets it, or the step is read as in the flow (absent means the flow waits for it, how every
existing document already computes). A step cannot be both advisory and off-flow from the UI: the
single write surface is a **three-segment control** — "In the flow" / "Advisory" / "Off flow"
(`flowStateToggleHtml()`) — occupying the exact slot `offFlow`'s own standalone toggle used, between
the must-stay-human toggle (where present) and the risk-marks section, writing `config.advisory`
and `config.offFlow` as a mutually exclusive pair (net new toggle rows on the card: zero). The
collapsed chip and expanded echo are a shared slot with `offFlow` too (`flowStateChipHtml()`/
`flowStateEchoHtml()`, leading `↳` glyph vs. off-flow's `↻`) — a card never shows both.
`validatePipeline` rebuilds `config` key by key, so this field is copied explicitly: `true` on
agent/augmented/tool/gate is stored; `true` on trigger/output is dropped with a warning; any
non-boolean value is dropped with a warning; `true` together with `offFlow: true` drops `advisory`
and keeps `offFlow`, with a warning, since nothing already waits for an off-flow step. `format`
stays `gate-and-ledger/v3` — the field enters no money formula; the known downgrade gap is the same
shape as `offFlow`'s own (decision 57 §5.4).

`tool`, `agent` and `augmented` steps carry an optional `config.toolKind` (decision
[32](design/decisions/32-tool-identity-on-nodes.md), `docs/design/ux/14-tool-identity.md`; widened to
agent/augmented by decision [50](design/decisions/50-ai-coding-tools-as-step-identity.md)): a single
value from `TOOL_DEFS[].kind` — `slack`, `linear`, `github`, `sentry`, `claude`, `codex`, `cursor`,
`copilot` (GitHub Copilot), `v0`, `windsurf`, `lovable`, `gdrive`, `ci`, `custom`, or
`selfhosted_llm` — naming which thing in the stack this step runs on. **On `agent`/`augmented`
steps only the `AI_TOOL_KINDS` subset is legal** — `claude`, `codex`, `cursor`, `copilot`, `v0`,
`windsurf`, `lovable`, `custom` (not `slack`/`linear`/`github`/`sentry`/`gdrive`/`ci`/
`selfhosted_llm`, which stay tool-step-only: a chat tool or a self-hosted runtime pairing isn't a
place an agent/augmented step itself runs). Absent means "the author has not said," never a guess:
it is **never** set, pre-filled or suggested from the step's title, its `config.fields` text, its
stage, its reasoning, its `model`, its position or its connections (the same "never infer a fact
from free text" rule decision 26 §1.4 already established for risk marks, extended by decision 50
§5.2). `custom` is the escape hatch, not a shrug, and on any type may carry `config.toolName` (a
trimmed 1–60 char string) naming it; a custom card's label is `toolName` if set, else — on a `tool`
step only — the node's own title (an agent/augmented `custom` step with no `toolName` is legal but
doesn't appear on the board, same as any other unidentified step). `selfhosted_llm` is the one
composed capability (see Tool stack board above), `tool`-step-only: when set, the step also carries
`config.toolModel`/`config.toolRuntime` (one `SELFHOSTED_MODELS[].id`/`SELFHOSTED_RUNTIMES[].id`
each), both legally absent even when `toolKind` is `selfhosted_llm` (an unpaired card renders as
what it is, never a filled-in default — decision 32 §1.5/§8.6, a deliberate walk-back of decision
04's old board-card behaviour).

**On `agent`/`augmented` steps, `toolKind` and `model` are two different facts, not two names for
one** (decision 50, reversing decision 32 §1.4's "they'd disagree" call for these steps once the
Trial-A trial showed the premise was wrong: Cursor runs Claude, and a team pays for Cursor, not
for "Sonnet-class"). `toolKind` names the product the work is done in; `config.model`, unchanged in
shape, is now genuinely **optional** there — absent means "the model isn't known," never invented.
An import that finds `model` absent or unmatched by `modelByName` leaves it absent (with a warning
on the unmatched case) rather than silently defaulting to `MODELS[0]` ("Claude — Sonnet-class"),
and a document may legally name a tool and no model, or a model and no tool, or both. Neither
enters a cost formula by name: the engine prices `config.mode`/`config.api` only (decision 08 §2.1,
unchanged); with no usable model and no explicit `api`, `mode: "api"` falls back to
`MODELS[0].api` with a warning naming the placeholder (subscription mode takes the same fallback
silently, since the figure enters no formula there). A vendor mismatch (`toolKind: "codex"` with a
Claude `model`) is legal and never warned about — there is no compatibility table (decision 50 §5.3)
— since the board reads only the tool and pricing reads neither name, so a mismatch can't produce a
wrong figure or a doubled card. It changes no touchpoint count and no Analysis category — the
Analysis view never reads `toolKind`/`toolName` (see Analysis view above); the only consumer is the
generated Tool stack board, whose identity-resolution order for agent/augmented is now: `toolKind`
(when set, including the `custom` + `toolName` case) before falling back to `model` through
`MODEL_PRODUCT` (old documents, unchanged) — see Tool stack board above.

Set by a discrete `<select>` at the top of the `tool` node's expanded body (`toolKindFieldHtml()` —
push undo, write, full `renderNodes()`, persist, the same discrete path `config.model` already
uses — see Node rendering above), never row 1 (decision 17's rule holds). It can also be set at the
moment a `tool` step is created, via a modal picker opened by the palette's "Add tool call" card
(decision [46](design/decisions/46-tool-identity-at-creation.md),
`docs/design/ux/20-tool-identity-at-creation.md`) — still an explicit author choice, never
inferred, just asked earlier; see Node rendering above for the picker and the title-default rule it
carries. **`agent`/`augmented` steps carry the same control**, narrowed to `AI_TOOL_KINDS`
(`agentToolFieldHtml()`, decision 50 slice A2, `docs/design/ux/23-ai-tool-on-agent-cards.md`,
shipped per decision [54](design/decisions/54-ai-coding-tools-a2-shipped.md)) — same discrete path, same
creation-time picker (generalized, not a second modal), with the title-default re-default guard
scoped to `n.type === "tool"` only so an agent/augmented step's title (the task) is never
overwritten by a Tool-select change. `validatePipeline` rebuilds `config` key by key, so
`toolKind`/`toolName`/`toolModel`/`toolRuntime` are all copied explicitly per the table in
Export/Import above.
