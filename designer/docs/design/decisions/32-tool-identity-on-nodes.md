# 32 — Tool identity on a node: what a generated tool-stack board reads

> **Status note (2026-09-28): §1.4 and the agent/augmented row of §5.3 superseded by decision
> [50](50-ai-coding-tools-as-step-identity.md)** (BL-014g, Kimmo). §1.4's call — that agent/
> augmented steps carry no `toolKind` because `config.model` "already names their tool" — turned out
> to conflate two different facts (Cursor runs Claude; the team pays for Cursor, not for
> "Sonnet-class"). Decision 50 legalises `config.toolKind` on agent/augmented steps too, restricted
> to `AI_TOOL_KINDS`, and makes `config.model` optional there. Everything else in this document
> stands: the vocabulary (`TOOL_DEFS`), the tool-step contract, `custom`/`selfhosted_llm`, and the
> board's read-only posture are all unchanged and are what decision 50 builds on. Slice A1 of
> decision 50 shipped 2026-09-28 — see decision
> [53](53-ai-coding-tools-a1-shipped.md).

> Owner: hal · Status: **binding design decision, nothing shipped** · Date: 2026-09-17
> Builds: `data`, **after** `belle` settles the board's read-view treatment (§7) and Kimmo answers §9.
> Wording: `belle` owns every final string. Every quoted sentence here is a *claim specification*.
> Trigger: `backlog.md` → BL-011,
> partially decided by Kimmo 2026-09-17 (**generated and uneditable, not a second curated store**).
> This doc settles the one remaining blocker: *how a canvas node says which `TOOL_DEFS` entry it is.*
>
> Reads: [`decisions/26-risk-marks-per-step.md`](26-risk-marks-per-step.md) §1.4 (the tool never
> infers a fact from free text) · [`decisions/29-off-flow-steps.md`](29-off-flow-steps.md) §1.4,
> §6.4 (type scope; the no-bump argument this one copies) ·
> [`decisions/04-self-hosted-llm-tools.md`](04-self-hosted-llm-tools.md) +
> [`ux/02-composed-tools.md`](../ux/02-composed-tools.md) (atomic vs. composed capability) ·
> [`decisions/11-canvas-stage-bands.md`](11-canvas-stage-bands.md) §2 (`config.stage`) ·
> [`decisions/22-baseline-documents-and-honest-categories.md`](22-baseline-documents-and-honest-categories.md)
> §4.1 (never synthesise a claim the data cannot support) ·
> [`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md) (§6, the worked example).
> Checked against `index.html` 2026-09-17: `TOOL_DEFS` (1285–1300), `STAGES` (1304–1310), `MODELS`
> (1332–1339), `SELFHOSTED_RUNTIMES`/`SELFHOSTED_MODELS` (1343–1352), `renderToolPalette` (2649–),
> `renderStageBoard` (2690–2760), `config.model` writes (1972, 2588, 2592, 3415), `nodeDescText`
> (3003), `scrumBaselinePipeline` (1445–1500), `validatePipeline` config rebuild (1915–2050),
> `DOC_LEGEND.fields` (2169).

---

## Finding

A generated board needs a key to group by. The canvas has none: a `tool` node carries a free-text
title and free-text `fields` and nothing else. So the question is not "which of two matching
strategies" — it is **what makes a generated board worth more than the Stage view we already
have**, and the answer decides the field.

> A board that shows one card per `tool` node, grouped by stage, is the canvas with the arrows
> taken away. Stage bands already draw that. The only thing a stack board can say that the canvas
> cannot is **"these three steps are the same tool."** That claim needs an identity, and nothing in
> the document supplies one today.

So: **one new optional field on `tool` nodes, `config.toolKind`, drawn from `TOOL_DEFS`' existing
closed vocabulary** — plus two kind-conditional companions for the one composed capability. And,
the part the backlog did not anticipate: **`agent` and `augmented` nodes get no new field at all.**
They already name their tool, in `config.model`. The board reads that.

Net: **one picker, on one node type.** Not "every tool/agent/augmented node gains a field."

**Where I push back on the brief, up front** (argued in §8): the backlog frames (b) string-matching
as "probably wrong on principle." It is also wrong *empirically*, and the Scrum baseline proves it
in §6.4 — three of its five tool steps name no vendor anywhere in their text, and the two that a
matcher would catch are not the two that matter. A matcher would produce a board that is silently
and partially right, which is worse than an empty one: you cannot see what it missed.

---

## 1. The field

### 1.1 Shape

| | |
|---|---|
| Key | `config.toolKind` |
| Type | string, one of `TOOL_DEFS[].kind` — `slack`, `linear`, `github`, `sentry`, `claude`, `codex`, `cursor`, `gdrive`, `ci`, `custom`, `selfhosted_llm` |
| Stored / exported | only when set. Never `"toolKind": null`, never `""` |
| Applies to | **`tool` only** (§1.4) |
| Default | **absent**, meaning *"the author has not said which tool this is"* — never "no tool", never a guess (§1.5) |
| Enters a money formula | **no.** Zero effect on cost, baseline, savings, seats, breakeven, touchpoints, categories, levers, ledger bars, handoffs, pickups (§4) |
| Enters any Analysis claim | **no.** The Analysis view never reads it. The board is the only consumer |
| Why | it records **which thing in the stack this step runs on** — a fact only the author knows |
| Undo | yes — a discrete change, the `config.model` `<select>` path (push undo → `renderNodes()` → `persist()`), never the continuous-typing path |

### 1.2 The two companions, for the one composed capability

`selfhosted_llm` is not an atomic tool (decision 04 / `ux/02`): a model without a runtime runs
nothing and a runtime without a model does nothing, so the stack line-item is the **pair**. Today
that pair lives on the board card as two `<select>`s. An uneditable board cannot hold a control, so
the pair moves onto the node:

| | |
|---|---|
| Keys | `config.toolModel`, `config.toolRuntime` |
| Type | one `SELFHOSTED_MODELS[].id` (`llama`/`qwen`/`deepseek`) and one `SELFHOSTED_RUNTIMES[].id` (`ollama`/`vllm`/`goose`) |
| Applies to | `tool` nodes **with `toolKind === "selfhosted_llm"`** and nowhere else |
| Default | absent. **Not defaulted to `llama`/`ollama`** — see §8.6, this walks back one line of decision 04 on purpose |
| Enters a money formula | no |

This is two closed vocabularies that already exist in the file, moved rather than invented. Nested
shapes (`toolKind: { kind, model, runtime }`) and stringly-typed pairings
(`"selfhosted_llm:llama+ollama"`) were both considered and rejected: decision 29 §1.3 already
settled that this codebase prefers flat, independently-validatable keys, and kind-conditional keys
are already normal here (`humanShare` on augmented only, `api`/`mode` on agent/augmented only,
`people` on gate/augmented only).

### 1.3 Why `toolKind` and not `tool`, `stackTool` or `kind`

`toolKind` matches `TOOL_DEFS[].kind` character for character, so a reader with the JSON and no UI
can find the vocabulary by grepping one word. `config.tool` on a node of `type: "tool"` reads as a
tautology and invites `"toolKind"`-shaped confusion with the node type itself. `kind` is too
generic for a `config` bag that already holds eight keys. `stackTool` names the *view* that
consumes it rather than the fact, which §1.2 of decision 29 argues against.

### 1.4 `tool` only — and why `agent`/`augmented` are deliberately excluded

The brief asks whether `agent`/`augmented` should carry this too. **No, and the reason is that they
already carry it.**

`config.model` is a closed-vocabulary field (`MODELS[].name`, index.html 1332–1339, written at
1972/2588/2592/3415) naming exactly one thing: the model this step runs on. Adding `toolKind` to
an agent node would give it **two names for the same fact**, which can disagree — `model: "Claude —
Opus-class"` next to `toolKind: "codex"` is a document that contradicts itself and a board that has
to pick a winner. That is a worse outcome than any board feature is worth.

So the board has **two sources, one surface**:

| Node type | Identity comes from | New field? |
|---|---|---|
| `tool` | `config.toolKind` (+ the two companions) | **yes**, this decision |
| `agent`, `augmented` | `config.model` (already there, already closed-vocabulary) | **no** |
| `gate` | — | no. §9 item 4 |
| `trigger`, `output` | — | no. Boundaries are not stack |

**Do LLMs belong on a "stack" view at all?** The brief asks this properly, so: **yes, and this is
the half of the board that will actually be interesting.** `TOOL_DEFS` already ships `claude`,
`codex`, `cursor` and `selfhosted_llm` — Kimmo put the models on the stack himself. More to the
point, BL-007a's whole comparison is *crawl vs. walk vs. run on one process*: the three variants
differ mostly in **which model does which step**, and a per-pipeline stack view that omitted the
models would compare three stacks that all read "GitHub, CI runner, Slack." A baseline document
with zero model cards next to a run variant with four is the single clearest picture this view can
produce (§6.5).

**Is reading `config.model` the same inference §1.5 forbids?** No, and the line is worth stating
precisely: **reading a closed-vocabulary structured field is reading; matching a free-text string
against a label list is inferring.** `config.model` is exactly as structured as `toolKind` would
be. The author picked it from a `<select>`. Nothing is guessed.

**The asymmetry, conceded:** a `tool` node must opt in; an `agent` node cannot opt out. Refused for
crawl — a step's model is a stack fact by definition, and an opt-out flag would be a seventh
control for a case nobody has had yet. §9 item 5.

### 1.5 The tool never infers it, and never pre-fills it

> **Binding.** `toolKind`, `toolModel` and `toolRuntime` may not be set, pre-selected, suggested or
> defaulted by the tool from the node's title, its `config.fields` text, its `config.stage`, its
> `config.reasoning`, its position, its connections, or a model call. The author picks it, or the
> step is unidentified.

Decision 26 §1.4's sentence applies unchanged: *a pre-filled suggestion is inference wearing a hat.*
§8.1 gives the empirical case on top of the principled one.

One consequence, stated because it is the opposite of what decision 04 does today: a newly created
`tool` node lands with **no** `toolKind`, and a node that picks `selfhosted_llm` lands with **no**
model and **no** runtime. Today's board card defaults to `llama`/`ollama` on drop. That default was
correct for a card the author had just dragged into a lane by hand (the act of dropping it *is* the
assertion); it is wrong for a field on a node, where the author may never have looked at the
picker. §8.6.

---

## 2. Required or not: **not required**, and the degradation is the design

A `tool` node with no `toolKind` is fully legal, prices identically, analyses identically, and
**simply does not appear on the board** — the same "only for what exists" rule that governs the
stage chip, the people pill, the risk-mark chips and every other absent fact in this codebase.

This is not a compromise; it is the only honest option. Requiring the field would mean either
(a) a migration that invents a kind for every existing tool node — inference with a schema behind
it, or (b) a validation error on every document written before today, which `validatePipeline` has
never done for anything (decision 29 §6.2: *nothing here ever rejects a document*).

**`custom` is the escape hatch, and it is a real answer, not a shrug.** `toolKind: "custom"` means
*"identified — it is a thing not in the list."* The card's label is then the **node's own title**
(no extra field: the title is already the name of the thing). So:

| State | Meaning | On the board |
|---|---|---|
| absent | not stated | absent |
| `"custom"` | stated: something not in the vocabulary | a card, labeled by the node title |
| any other kind | stated | a card, labeled and iconed from `TOOL_DEFS` |

### 2.1 The board counts the gap — it does not scold about it

A pipeline whose five tool steps are all unidentified renders an empty board, and an empty board
reads as broken software rather than as a missing input. So one line is required:

> **Claim spec for `belle`:** when the current pipeline has `tool` steps with no `toolKind`, the
> board states **how many**, in the author's frame, without naming it a defect and without naming
> which tool they might be. It must not read as a warning, must not block, and must not appear at
> all when the count is zero.

Counting a stated gap is established practice here — the Analysis view's **Unmeasured** category
and its data-gaps-first ranking (decision 22) do exactly this. Guessing the gap's contents is the
thing §1.5 forbids. The distinction is the whole design in one paragraph.

---

## 3. How the generated board derives — the full computation

`renderStageBoard()`'s replacement is a pure projection over `nodes` (the active workspace), run on
render, stored nowhere. Same posture as `renderAnalysis()`: reads the document in memory, mutates
nothing, calls no `persist()`, no `autoLayout()`, no `renderNodes()`.

### 3.1 Placement is derived from `config.stage`. Settled: yes.

The backlog leaves this open; it is not close. A generated board with its own stored positions
would be a second curated thing — exactly what Kimmo's decision removed — and would drift from the
canvas the moment a node moved lanes. **A tool card sits in the lane its node's `config.stage`
says, full stop.** One fact, one place, set the one way `config.stage` is ever set (drag a node
into a canvas stage band, decision 13). The board has no drag, no drop target, no position.

**Consequence that must not be silently dropped:** an identified tool node with **no** stage has no
lane. It may not vanish — that would lose a stated fact to an unstated one. It goes in a holding
area (a sixth region, an "unplaced" strip, whatever `belle` draws), which itself appears only when
non-empty. §7.

### 3.2 The grouping key — one card per *(identity, lane)*

```
identityOf(n):
  tool + toolKind "custom"          → "custom:" + normalized(n.title)
  tool + toolKind "selfhosted_llm"  → "selfhosted_llm:" + (toolModel||"?") + ":" + (toolRuntime||"?")
  tool + any other toolKind         → toolKind
  agent | augmented                 → "model:" + config.model
  anything else / no toolKind       → not on the board

cardKey(n) := identityOf(n) + "@" + (config.stage || "(unplaced)")
```

- **Two steps, same tool, same lane → one card**, showing the step count and naming the steps.
  This is the aggregation that makes the board worth having (§Finding), and §6 shows it firing on
  the real document.
- **Two steps, same tool, different lanes → two cards**, one per lane. A tool used in Test and in
  Deploy is genuinely present in both, and the lane layout is the entire point of the view.
  (Conceded as arguable in §8.4.)
- `normalized(title)` is `trim().toLowerCase()` collapsed whitespace — used **only** to dedupe two
  custom cards the author gave the same title. It is not matching against a vocabulary, so §1.5
  is not in play. Two custom tools with different titles are two cards, correctly.
- A `selfhosted_llm` step missing one or both halves gets its own key and renders unpaired; it is
  never merged with a complete pairing and the missing half is never filled in. §8.6.

### 3.3 What a card shows

Derived, all of it: the `TOOL_ICONS[kind]` glyph (or the model's own treatment, `belle`'s call for
agent/augmented cards), the label (`TOOL_DEFS[].label`, or the node title for `custom`, or
`"{Model} · {Runtime}"` for a complete self-hosted pairing, or `config.model` for agent/augmented),
the number of steps behind it, and those steps' titles.

**Clicking a step's name jumps to Workflow and scroll-highlights that node** — reuse
`.node-jump-highlight` and the exact handler the Analysis ledger rows already use (decision 14). A
card with three steps offers three jump targets, not one ambiguous one.

### 3.4 What the board must never show: money

No cost figure, ever, on any card. The board answers *what runs this process*; the ledger answers
*what it costs*. A price next to Slack would have to be €0 (Slack is not in the cost model), which
would read as "Slack is free" — a claim the document never made. Decision 22 §4.1 in a new place.
The one existing money fact adjacent to this view — seats — stays in the inspector and the ledger
where it already lives.

---

## 4. What this does **not** change

| | Unchanged? | Note |
|---|---|---|
| `nodeDesignCost()` / `nodeManualCost()` / `pipelineTotals()` / `stepCount()` / `stepPeople()` | **yes** | a named tool costs exactly what an unnamed one costs |
| Seats, `subscriptionSummary()`, breakeven, `MODELS` pricing | **yes** | `config.model` gains a second *reader*; its meaning, its price and its `<select>` are untouched |
| Human touchpoints, handoffs, pickups, `isOffFlow` | **yes** | |
| The four Analysis categories, thresholds, `leverFor()`, ledger bars, findings | **yes** | the Analysis view never reads `toolKind` |
| `config.stage`'s meaning, the stage bands, drag-to-assign, `autoLayout()`/Tidy | **yes** | `stage` gains a second reader; it still means one thing and is still set one way |
| `mustStayHuman`, `riskMarks`, `offFlow` | **yes** | orthogonal; none may set, suggest or imply another |
| `conns`, node types, `TYPE_ALIASES` | **yes** | |
| `nodeDescText()` (the collapsed card's 2-line description) | **yes** | it still reads `config.fields[0].value` on a tool. The kind is a chip, not a description. §7 |

**And what goes away** (Kimmo's decision, listed so `data` has one place to check against):
`toolBoard`, `saveToolBoard()`/`loadToolBoard()`, the `gateledger.toolboard.v1` key,
`renderToolPalette()`, `startToolDrag()`, `newToolId()`, the board's per-card `<select>`s, its
delete buttons, its inline custom-label `input`, and `TOOL_DEFS[].group` (the subheading mechanism,
already unused since decision 04).

> **One caution for `data`:** `AGENTS.md`'s canvas-stage-bands section states that the bands' live
> `.drop-target` highlight *"reuses the exact class and pattern `startToolDrag()` already applies to
> `.stage-column`."* Deleting `startToolDrag()` must not take the `.drop-target` CSS with it. That
> is a rendering dependency in one direction only, and it is the single sharpest edge in the removal.

**`TOOL_DEFS` survives** (§5.2), as the picker's option list and the icon/label source. It stops
being a drag palette and starts being a contract vocabulary — which raises its bar, see §5.2.

---

## 5. The document contract

### 5.1 Where it sits and what is written

Inside each node's `config`, alongside `stage` / `mustStayHuman` / `perIteration` / `people` /
`riskMarks` / `offFlow`. Nothing at pipeline level — the board is per pipeline *because* it is
derived from that pipeline's nodes; it needs no pipeline-level key of its own.

```json
{ "id": "ci", "type": "tool", "title": "CI: build, unit tests, lint, SAST",
  "config": { "stage": "test", "manualMinutes": 45, "toolKind": "ci", "fields": [ … ] } }

{ "id": "summarize", "type": "tool", "title": "Nightly digest, local model",
  "config": { "stage": "operate", "toolKind": "selfhosted_llm",
              "toolModel": "llama", "toolRuntime": "ollama", "fields": [ … ] } }
```

### 5.2 `TOOL_DEFS` becomes a wire vocabulary — with the `gate` convention attached

The moment a `kind` string is exported, it is a contract. So, binding:

> **The `kind` values in `TOOL_DEFS` are wire names. Once shipped they are frozen; the `label` and
> `tip` beside them are display strings and may be reworded freely.** This is the same
> "internal key stable, UI label different" convention `gate`/"Human actor" and the Analysis
> categories already carry.

Renaming the `gdrive` label to "Drive" is free. Renaming the key to `google_drive` is a migration.

**Adding entries is additive and free** — a new `kind` in `TOOL_DEFS` just gains an option, breaks
nothing, needs no bump. But the pressure this creates is real and named here so it can be refused:
**`TOOL_DEFS` must not grow into a directory of every SaaS product.** `custom` exists precisely so
the list can stay short and opinionated. If a kind is added, it should be because Kimmo's own
processes keep reaching for it, not for completeness.

### 5.3 What `validatePipeline` does

`config` is rebuilt key by key, so all three keys must be copied explicitly or they are dropped.
**Nothing here ever rejects a document.** (`where + ": …"`; `belle` owns final wording.)

| Input | Behaviour | Warning |
|---|---|---|
| `toolKind` absent / `null` / `""` | absent — unidentified | — (silent) |
| a known `kind` on a `tool` step | stored | — |
| an **unknown** `kind` string (`"jira"`, `"grafana"`) | dropped; the step imports unidentified | `` `toolKind` "jira" isn't a tool this build knows — ignored, and the step is left unidentified. Use `custom` and put the name in the step's title. `` |
| a non-string `toolKind` | dropped | `` `toolKind` must be one of the known tool names — ignored. `` |
| `toolKind` on `agent` / `augmented` | dropped | `` `toolKind` only applies to tool steps — ignored. An agent or augmented step already names its tool in `model`. `` |
| `toolKind` on `gate` / `trigger` / `output` | dropped | `` `toolKind` only applies to tool steps — ignored. `` |
| case / separator variants (`"GitHub"`, `"self hosted llm"`, `"selfhosted-llm"`) | **normalized silently** to the canonical `kind` | — (the `riskMarks` precedent, decision 26) |
| `toolModel`/`toolRuntime` with a `toolKind` other than `selfhosted_llm` (or none) | dropped | `` `toolModel`/`toolRuntime` only apply to a self-hosted LLM step — ignored. `` |
| an unknown `toolModel` or `toolRuntime` id | that one dropped, the other kept | `` `toolModel` "mixtral" isn't a model this build knows — ignored. `` |
| `toolKind: "selfhosted_llm"` with **neither** half set | stored as-is, card renders unpaired | — (silent; §8.6 — absence is a legal state, not an error) |

**Deliberately not warned about:**

- **A `tool` step with no `toolKind`.** That is the default and the majority of every existing
  document. A warning would fire dozens of times on import of a legal file.
- **Two steps claiming the same kind.** Legal, expected, and the whole reason §3.2 dedupes.
- **A `custom` step whose title is blank.** The title is a node concern; the board shows what is
  there. Not this field's business.

### 5.4 `DOC_LEGEND.fields` — appended to the existing sentence

> `config.toolKind` (optional; tool steps only; default absent) names which tool in the stack this
> step runs on, chosen from a fixed list — `slack`, `linear`, `github`, `sentry`, `claude`,
> `codex`, `cursor`, `gdrive`, `ci`, `selfhosted_llm`, or `custom` for anything else (its name is
> then the step's own title). It changes no cost, no touchpoint count and no analysis figure; it
> only lets the tool-stack view group steps that run on the same thing, in whichever stage lane the
> step's own `stage` puts them. Absent means the author has not said — nothing is guessed from the
> step's title or text, and an unidentified step simply does not appear on that view.
> `config.toolModel` and `config.toolRuntime` (optional; only on a step whose `toolKind` is
> `selfhosted_llm`) name the open-weight model and the runtime it runs on — `llama`/`qwen`/`deepseek`
> and `ollama`/`vllm`/`goose`. Agent and augmented steps carry no `toolKind`; they already name
> their tool in `config.model`.

The load-bearing clauses: *"changes no cost"* (the misreading §4 exists to prevent), *"nothing is
guessed"* (§1.5, in the one place an outside reader sees it), *"agent and augmented steps carry no
`toolKind`"* (§1.4 — otherwise a model writing a document will add one to every step it can).

### 5.5 `format` stays `gate-and-ledger/v3`

Against decision 08 §1.2's three bump criteria, argued the way decisions 26 §4.5 / 29 §6.4 did:

1. **Does an existing field's meaning change?** **No.** `config.stage` gains a second reader — the
   board — but still means "which SDLC stage this step sits in", set the same way, drawn the same
   way. `config.model` likewise gains a reader and keeps its meaning and its price. Compare
   decision 16, which genuinely met this criterion (`runs` changed unit) and needed its §1.5
   exception. **That exception is not needed here and is not cited.**
2. **Would omitting the field be ambiguous?** **No.** Absent means "not stated", which is exactly
   how every document written before today already reads — and, unlike `offFlow`, there is no
   competing default to get wrong, because nothing in the engine has an opinion about it.
3. **Would an old build silently misprice the document?** **No.** None of the three keys enters any
   formula. A pre-decision build drops them in its key-by-key `config` rebuild and prices every
   figure identically.

**The downgrade round-trip is the mildest of the three recent fields.** Export from a new build,
import into an old one, export again: the keys are gone and the board is empty. Nothing is
*wrong* — a stated fact is lost, not a false one restored. Strictly weaker than decision 29 §6.4's
accepted gap (which restores an incorrect handoff count). Accept.

---

## 6. Worked example — the Scrum SDLC baseline

Against `scrumBaselinePipeline()` (index.html 1445–1500) and
[`02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md). 19 nodes: 1 trigger,
1 output, 12 gates, **5 tools, 0 agents, 0 augmented.**

### 6.1 The five tool steps, and what each would plausibly pick

| id | Title | `stage` | Proposed `toolKind` | Reading |
|---|---|---|---|---|
| `ticket-board` | Ticket system: board and transitions | `build` | **`custom`** | The node's own text says *"Jira/Linear"* — the document is deliberately vendor-neutral. Picking `linear` would make the tool assert a choice the author hedged. `custom` + the existing title is the honest card. §9 item 1 |
| `ci` | CI: build, unit tests, lint, SAST | `test` | **`ci`** | "Runs automatically on every push and on the merge queue." No vendor named anywhere |
| `staging-deploy` | Auto-deploy to staging on merge | `test` | **`ci`** | Same runner, same lane. *This is the card that proves the feature* |
| `prod-deploy` | Promote build to production | `deploy` | **`ci`** | Same runner, different lane |
| `alerting` | Alerting and dashboards | `operate` | **`sentry`** | "Thresholds, error-rate alerts and on-call paging." Plausible but genuinely a choice — Grafana/PagerDuty would be `custom`. §9 item 7 |

### 6.2 What the generated board shows for this document

```
PLAN      (empty — every Plan step is a gate)
BUILD     [ Ticket system: board and transitions ]   custom · 1 step
TEST      [ CI runner ]                              ci · 2 steps
                                                     ↳ CI: build, unit tests, lint, SAST
                                                     ↳ Auto-deploy to staging on merge
DEPLOY    [ CI runner ]                              ci · 1 step
                                                     ↳ Promote build to production
OPERATE   [ Sentry ]                                 sentry · 1 step
```

**5 tool steps → 4 cards across 3 lanes.** No model cards, no unplaced strip (every node in this
seed is stage-tagged), no unidentified count (all five identified).

### 6.3 What this is worth, stated plainly

- The **Test lane collapses two steps into one card.** That sentence — *"CI and staging deploy are
  the same runner"* — exists nowhere on the canvas, nowhere in the Analysis view, and nowhere in
  the ledger. It is the single new fact this whole feature produces, and it is produced from
  structured input, not guessed.
- **The Plan lane is empty, and that is the finding.** Four of this process's five most expensive
  steps — refinement (€756), planning (€1,728), standup (€1,440), sprint review (€1,080) — live in
  Plan and Build and run on no tooling at all. A stack view that shows an empty Plan lane next to a
  €23,040/sprint document is saying something true and uncomfortable.
- **Zero model cards on a `level: "baseline"` document with €0 seats.** That is the contrast
  BL-007a needs: the crawl/walk/run variants of this same process will each show their own stack,
  and the number of model cards is a legible proxy for ambition that costs nothing to compute.
- Today, by contrast, this document contributes **nothing** to the tool board, and the board shows
  whatever was last dragged onto it in some other pipeline's session.

### 6.4 The same document, run through string-matching (why (b) fails empirically)

| Step title | What a matcher against `TOOL_DEFS` labels finds |
|---|---|
| "Ticket system: board and transitions" | nothing ("Jira/Linear" is in field text; matching *fields* too would also match "Linear" inside prose about something else) |
| "CI: build, unit tests, lint, SAST" | `ci` — **correct, by luck**, because the label happens to be the initialism |
| "Auto-deploy to staging on merge" | nothing |
| "Promote build to production" | nothing |
| "Alerting and dashboards" | nothing |

**One of five, and not the informative one.** The matcher's board would show a single CI card in
Test — which looks plausible, contains no error message, and is missing the one fact (§6.3) the
view exists to produce. The principle (decision 26 §1.4) was already enough to refuse (b); the
arithmetic is that it would have been 20% right and 100% confident.

### 6.5 Seed update when `data` builds this

`scrumBaselinePipeline()` gains five `toolKind` keys (§6.1) and
`02-scrum-sdlc-baseline.json` gains the same five; `02-scrum-sdlc-baseline.md` gains one line per
tool step and a §-note that the board is derived. **No cost, count, category, handoff or touchpoint
figure on that document changes** — this is a labelling addition, verified against §4. Doing this is
not optional garnish: without it the feature ships with **zero** documents that demonstrate it.

---

## 7. Brief for `belle` — the handoff point

**My ownership ends here.** Layout, card form, icon treatment, whether model cards look different
from tool cards, every string, and the empty/holding states are hers.

**What has changed about the view, in one list:**

1. **It is per pipeline**, computed live from the open document. Switching pipelines switches the
   board. Nothing about it persists.
2. **It is read-only.** No palette, no drag-to-place, no add, no remove, no per-card `<select>`,
   no inline label edit. Every control on the current board goes away.
3. **Lane placement is derived** from each node's `config.stage` (§3.1). The board has no position
   of its own and no drop target. The only way to move a card is to drag its *node* into a
   different stage band on the Workflow canvas.
4. **Cards aggregate**: one card per (tool identity, lane), carrying a step count and the step
   titles (§3.2). A card with N steps offers N jump targets into the canvas (§3.3).
5. **Two card families**: tools (from `toolKind`) and models (from `agent`/`augmented`'s
   `config.model`). Whether they read as one row or two is yours; §1.4 argues they belong on the
   same surface.
6. **No money on it, ever** (§3.4).

**The three states you must design, and my answer to each of your three questions:**

- **Empty (no identified steps at all).** Needed. A pipeline can legitimately have zero tool and
  zero agent steps — a fully manual process. The empty state must read as *"this process runs on
  nothing you've named"*, never as a prompt to go curate a stack, because curating is exactly what
  was just removed.
- **Unidentified tool steps — show a count, not a list, and never a guess** (§2.1). My answer to
  your question: **not silent, but nearly.** One quiet line stating how many, appearing only when
  the count is non-zero. It must not name the steps as a to-do list, must not appear in a lane,
  must not be styled as a warning, and must never suggest which tool they might be. If you think
  even a count is too much, say so — the "only for what exists" rule would support silence, and the
  argument against silence is only that an empty board looks broken.
- **Identified but unplaced** (a `toolKind` with no `stage`). A required sixth region, appearing
  only when non-empty (§3.1). This is a real state: `config.stage` is optional and is only settable
  by dragging into a band with Stage view on.

**Constraints:**

- **The node-side picker is yours too**, and it is the crowded part. A `tool` card already carries
  four risk toggles, an off-flow toggle, a minutes input, a times input and a free-text field list.
  This adds **one `<select>`** (plus two more, visible only in the `selfhosted_llm` case). Decision
  29 §8.8 already flagged that these cards are becoming a form; this is a fair place to push back.
  A thought, not a spec: `toolKind` says *what this step is*, where every other control on the card
  *annotates* it — so header row 1, beside the stage chip, may be a better home than the toggle
  stack. Row 1 is currently "fixed and never editable" (decision 17), so that is a real change to a
  written rule and yours to make or refuse.
- **Both shells** (decision 17): if a set `toolKind` is visible collapsed, the write surface is
  still the expanded card only. Whether it earns a collapsed chip at all is yours — it competes
  with cost, count, people, must-stay-human, four risk marks and off-flow. **Absent shows nothing.**
- **Discrete, not continuous** (`AGENTS.md`'s rendering rule): the `config.model` `<select>` path —
  push undo → `renderNodes()` → `persist()`. Never the continuous-typing patch path. The one
  exception-shaped case is `custom`, whose label is the node title, which *is* continuous — but it
  is the existing title input, and its collapsed echo is already patched by the existing listener.
- **Words that must not appear** on the unidentified line or the empty state: "missing",
  "incomplete", "unconfigured", "required", "please", "fix". An unidentified step is a legal,
  fully-priced, fully-analysed step whose author had nothing to say about its vendor.
- **A self-hosted card with only half a pairing** (§8.6) is a legal state. It must render as what
  it is — a self-hosted LLM whose runtime the author did not name — and must not display a default.

---

## 8. Challenge: arguing against my own conclusions

1. **"String-matching would be right most of the time and you are refusing it on purity."** §6.4 is
   the answer and it is the reason I wrote it: on the one real document it is right about **one of
   five** steps, and the step it gets right is the one whose title happens to contain the vocabulary
   word. The failure is not that it is sometimes wrong; it is that a derived board gives the user no
   way to see *which* cards are missing, so a 20%-complete board and a complete board look the same.
   Decision 26 §1.4's principle and this arithmetic point the same way, which is the strongest form
   of agreement available.
2. **"A generated board is just Stage view with the arrows removed."** The sharpest objection, and
   it is true for any pipeline where every tool step uses a different tool — which may be most of
   them. The board earns its existence only through §3.2's dedupe and through cross-variant
   comparison (BL-007a), and on the Scrum baseline that is exactly **one** aggregated card. One. If
   Kimmo builds three variants of a process and the boards still read as re-grouped canvases, this
   view should be deleted rather than defended. **Named as the acceptance test: build it, look at
   the three BL-007a variants side by side, and if the boards say nothing the ledger and the canvas
   do not, cut the view.**
3. **"You added a field to make a view work, which is the tail wagging the dog."** Partly fair. The
   defence is that "which tool does this step run on" is a fact about the *process* that the
   document cannot currently hold at all — a reader with no UI cannot tell whether `ci` and
   `staging-deploy` are one system or two, and that is a legitimate gap in a document whose whole
   purpose is to be legible to an outside reader (`AGENTS.md`). The board is the first consumer, not
   the reason.
4. **"One card per (kind, lane) fragments a single tool into three cards."** Conceded. A stack
   reader might reasonably want *"CI runner: one tool, three steps, three lanes"* — which is a
   different view (a stack **list**) than a lane board. I chose the lane board because lanes are
   what `TOOL_DEFS`/`STAGES` were built for and because placement is free (§3.1). If the Scrum
   baseline's two CI cards read as a bug rather than as a fact, the fallback is a kind-keyed list
   with lane badges. §9 item 6.
5. **"Unidentified-by-default means the feature does nothing on day one."** True, and it is the real
   cost of refusing to infer. Every existing document renders an empty board until someone opens
   every tool node and picks. §6.5's seed update is the mitigation and it is why I made it
   non-optional — without it, the first thing Kimmo sees after this ships is an empty board with a
   count of five.
6. **"You just walked back decision 04."** Yes, in one specific line, and it deserves naming rather
   than burying. Decision 04 has a `selfhosted_llm` card *"never land unset"*, defaulting to
   Llama · Ollama on drop. I am refusing that default on a node. The distinction: dragging a card
   into a lane is itself an assertion by a person who is looking at the card, so defaulting the
   pairing filled in a blank they were about to fill anyway; a `<select>` on a node card can be set
   by an author who never scrolls to the second row, and a defaulted "Llama · Ollama" would then
   appear on a board as a fact nobody asserted. **On an uneditable, generated surface, an invented
   default is indistinguishable from a stated one** — which is the whole reason §1.5 exists. The
   price is a card that sometimes reads "Self-hosted LLM" with no pairing, contradicting decision
   04's argument that the pairing *is* the line-item. I take the incomplete card over the invented
   one.
7. **"`TOOL_DEFS` as a wire vocabulary will be under permanent pressure to grow."** Real, and §5.2's
   `custom` guard is advice, not machinery — exactly the complaint decision 29 §8.3 made about its
   own escape hatch. The first time Kimmo wants Jira, Grafana, PagerDuty, Figma and Notion in one
   sitting, the list will grow by five and the vocabulary will stop being opinionated.
8. **"Reading `config.model` for the board makes MODELS a stack vocabulary it was never designed
   to be."** Fair, and the seam shows immediately: `MODELS` entries are identified by their
   **display name** (`config.model = m.name`, index.html 1972/2588/2592/3415), so *"Claude —
   Sonnet-class"* is simultaneously a wire value and a UI string. Reword that label and every
   stored document's model card silently becomes a different card. That is a pre-existing bug this
   decision *inherits* rather than creates — but this is the first feature that groups by it, so it
   is the first feature that makes it visible. Not fixed here (an id field on `MODELS` is a
   migration). §9 item 3.
9. **"Two ways to say 'self-hosted' now exist."** `MODELS` already ships *"Open-source,
   self-hosted"* (index.html 1338, `sub: 0, api: 0.006`), so an `agent` step can already claim
   self-hosting — with no runtime, no model name and a per-run price. Meanwhile a `tool` step with
   `toolKind: "selfhosted_llm"` names both halves and no price. Those two will produce two
   different-looking cards for the same real thing. I am not resolving it here; §9 item 3.

---

## 9. Unresolved, or needs Kimmo

1. **The ticket board's kind in the seed** (§6.1): `custom` (my recommendation — the document
   itself hedges "Jira/Linear") or `linear` (picks a vendor, gets a real icon, and slightly
   over-claims). Cosmetic but it ships in the one seed everyone reads.
2. **Deleting `gateledger.toolboard.v1` destroys your curated board, with no undo and no export
   path.** It has never been part of any document, so there is nothing to migrate it *into*. My
   recommendation: `data` removes the key in one line rather than leaving a dead key in storage —
   but **look at your current board first**, because whatever is on it is gone. If anything on it
   matters, the answer per Kimmo's own decision is to model it as a `tool` step.
3. **The self-hosted overlap** (§8.9): `MODELS`' "Open-source, self-hosted" entry vs.
   `toolKind: "selfhosted_llm"` + model + runtime. Options: (a) leave both, accept two card shapes;
   (b) give `MODELS` self-hosted entries and retire the composed tool kind; (c) retire the `MODELS`
   entry. Related: §8.8's larger point that `MODELS` has no stable id. Both are bigger than this
   decision and neither blocks it.
4. **Should `gate`/`augmented` carry `toolKind`?** A person working in Figma, a PO in Jira. Refused
   for crawl (§1.4) — widening later is additive and free, narrowing later silently drops stated
   facts, so the conservative direction is right even if the call is wrong (decision 29 §1.4's
   argument, reused).
5. **Should an `agent` step be able to opt *out* of the board?** Refused for crawl (§1.4). Confirm.
6. **(identity, lane) vs. identity-only grouping** (§3.2, §8.4). Confirm the lane board, or ask for
   the stack list. Best judged by looking at the Scrum baseline's two CI cards.
7. **`alerting` = `sentry` or `custom`?** (§6.1). Sentry is plausible; the document names no vendor
   and Grafana/PagerDuty are equally likely. Same class of call as item 1.
8. **The acceptance test in §8.2**: if the generated boards across three BL-007a variants say
   nothing the canvas and ledger already say, the right move is to delete the view, not to grow it.
   Worth agreeing to that up front, while deleting is still cheap.

---

## 10. Docs to reconcile when this is built (not edited here)

- **`AGENTS.md`** — *Tool stack board* (rewritten: per-pipeline, generated, read-only, derived
  placement, two identity sources, what was removed); *Node types* (`config.toolKind` +
  the two companions: which type, closed vocabulary, changes no cost, never inferred, and the one
  line saying agent/augmented use `config.model` instead); *Export/Import* (the three additive keys,
  their warnings, no format bump, `TOOL_DEFS` kinds as frozen wire names); *Node rendering* (the
  picker, discrete-action path, both shells); *Seeded examples* (the Scrum baseline's five kinds).
- **`backlog.md`** — BL-011's open question points here and closes;
  BL-007a gains the §6.3 note that each variant now has its own stack picture.
- **[`decisions/04-self-hosted-llm-tools.md`](04-self-hosted-llm-tools.md)** — a forward-pointer:
  the composed capability survives, its two picks move from the board card to the node, and its
  "never lands unset" default is deliberately not carried over (§8.6).
- **[`ux/02-composed-tools.md`](../ux/02-composed-tools.md)** — same pointer; the atomic-vs-composed
  distinction is unchanged, its host moved.
- **[`product/ai-brief.md`](../product/ai-brief.md)** — a model drafting a document may set
  `toolKind` **only** when the process description actually names the tool, and must leave it absent
  otherwise. This is the highest-risk place in the codebase for §1.5 to be quietly violated, since a
  model guessing "CI probably means GitHub Actions" produces exactly the confident wrongness §6.4
  rules out. It must also never write `toolKind` on an agent or augmented step.
- **[`product/critique-brief.md`](../product/critique-brief.md)** — a critique may note that a stack
  is thin or that a lane has no tooling; it must never propose a specific `toolKind` for a step
  whose author left it unidentified.
- **[`product/pipeline-analysis.md`](../product/pipeline-analysis.md)** — one line only: the
  Analysis view does not read `toolKind` and no category, threshold, finding or ladder rule changes.
- **`ux/` (new doc)** — `belle`'s board read-view and node picker, once §7 is picked up.
- **[`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)**
  — per §6.5; its `.json` gains five `toolKind` keys.

*Design artifact only. Nothing here authorizes a change to the product's import, schema, analysis,
render or board code; `belle` designs the board and the node picker next, then `data` builds both
together.*
