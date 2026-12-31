# 33 — Variant lineage and the comparison surface

> Owner: hal · Status: **binding design decision, nothing shipped** · Date: 2026-09-17
> Builds: `data`, **after** `belle` settles the comparison layout (§7) and Kimmo answers §9.
> Wording: `belle` owns every final string. Every quoted sentence here is a *claim specification*.
> Trigger: `backlog.md` → BL-007a
> — the epic's actual blocker, now that B1/B2/B5-part-1 (decision 22), B3 (decision 29) and B4
> (decision 31) are all resolved.
>
> Reads: [`decisions/22-baseline-documents-and-honest-categories.md`](22-baseline-documents-and-honest-categories.md)
> §3.5 (**"when lineage lands, lineage becomes the switch"** — addressed head-on in §8.1, and
> partly refused) · [`decisions/29-off-flow-steps.md`](29-off-flow-steps.md) §4, §9 item 7 (**a
> touchpoint is not a handoff** — the hard constraint this design obeys) ·
> [`decisions/16-iterations.md`](16-iterations.md) §1.5 (the scoped format exception, **not** cited
> here), §13 (cross-variant comparability, deferred — partly collected now) ·
> [`decisions/26-risk-marks-per-step.md`](26-risk-marks-per-step.md) §4.5 (the no-bump argument's
> shape) · [`decisions/08-pipeline-subscriptions.md`](08-pipeline-subscriptions.md) §1.2 (the three
> bump criteria) · [`product/pipeline-analysis.md`](../product/pipeline-analysis.md) §2.2
> (process-level numbers), §5 (variants: "switching is enough for crawl" — superseded here) ·
> [`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)
> (every number in §5's worked example).
> Checked against `index.html` 2026-09-17: `pipelineDoc` (2220–2237), `validatePipeline`
> (1851–2150, the `config` rebuild 1915–2050, the outPipeline build 2130–2143), `readDocument`
> (2154–2175), `adoptPipelines` (2178–2184), `DOC_LEGEND` (2192–2214), `isBaseline` (2245),
> `slug` (2246), `pipelineTotals` (3953–3977), `subscriptionSummary` (3984–), `analyzeProcess`
> (4480–4520), `computeHandoffsPickups` (4347–), `isHumanType`/`isWorkType`/`isOffFlow`
> (4310–4316), the Analysis header stats (4610–4660).

---

## Finding

Three designs of one process exist today as three unrelated rows in a flat list. Nothing in the
document says they are three answers to the same question, and nothing puts two of them on one
screen. The tool's stated whole point — *"one workflow, three strategies, three monthly costs and
breakevens side by side"* — is the one thing it cannot do.

**This decision adds one optional top-level string, one `legend` sentence, and one read-only view.**
It changes no cost formula, no category, no threshold, no existing view and no existing number.
`format` stays `gate-and-ledger/v3` (§4.4).

**Three places I push back on the brief, up front:**

1. **Lineage cannot be an id pointing at another pipeline.** `pipelineDoc()` does not export the
   pipeline's `id`, and `validatePipeline` mints a fresh one on every import (2131). A `sourceId`
   or a sibling list would be dangling the moment it left the browser. §1.2 replaces pointing with
   **grouping by a shared human-readable value** — which also dissolves the brief's "is a dangling
   reference even detectable" question, because there are no references.
2. **Decision 22 §3.5 called its recommendation "binding on BL-007a's design": make lineage the
   savings switch.** I am implementing half of it and deferring half, with the argument in §8.1.
   The half I take — *show savings relative to the named source* — lands in the comparison surface,
   where a baseline is present by construction. The half I defer — replacing `isBaseline()`'s body
   in the single-document verdict bar — needs an answer for "the group has no baseline" and "the
   baseline uses a different rate", and would change existing single-pipeline views, which this
   slice must not.
3. **The field is tiny and the view is not.** §8.3 names the real cost honestly: every money and
   structural figure in the engine is computed over *module state* (`nodes`, `subscriptions`, the
   DOM's runs/rate/iteration inputs), so none of it can be called for a pipeline that isn't open.
   BL-007a's largest piece of work is making `pipelineTotals()` and `analyzeProcess()` take a
   pipeline. That is a mechanical extraction along a seam `AGENTS.md` already names, not new
   machinery — but it is not the afternoon the backlog's estimate implies.

---

## 1. The field

### 1.1 Shape

| | |
|---|---|
| Key | `process` — **top level**, beside `name` / `purpose` / `level`. Not inside a node, not inside `config` |
| Type | string |
| Stored / exported | only when non-empty after trimming. `""` is written as **absence**, never `"process": ""` |
| Default | **absent**, meaning "this document names no process group" — a group of one |
| Meaning | *the real-world process this document is a design of.* Every variant of one process writes the same value |
| Grouping | by **normalized value** (`slug()`, index.html 2246), so `"Scrum SDLC"`, `"scrum sdlc"` and `"scrum-sdlc"` are one group |
| Enters a money formula | **no.** Zero effect on cost, baseline, savings, seats, breakeven, touchpoints, handoffs, categories, levers, ledger bars, layout (§6) |
| Enters a structural claim | **no** — unlike `offFlow`, which changed what Handoffs counts. This is the most conservative additive field the document has taken |
| Where it is set | one text input in the topbar beside `level`, continuous-typing, persisted like `name` (§7) |
| Undo | it is a continuous-typing field — same path as the name/purpose inputs, not the discrete-toggle path |

```json
{ "format": "gate-and-ledger/v3",
  "name": "Scrum SDLC — crawl",
  "purpose": "Ship 12 stories a sprint with an 8-person team.",
  "process": "Scrum SDLC",
  "level": "crawl",
  "iteration": { "name": "sprint", "weeks": 2 },
  "runs": 12, "rate": 72, "currency": "€", "subscriptions": [ … ], "nodes": [ … ], "conns": [ … ] }
```

Read aloud: *"the **crawl** design of the **Scrum SDLC** process."* `process` says which process,
`level` says which ambition. Two orthogonal facts, one field each, no third field.

### 1.2 Group by a shared value, not by pointing at an id — and the reason is in the export shape

The brief offers three candidates. The first two are unbuildable on today's contract:

| Candidate | Why not |
|---|---|
| **A shared `sourceId`** pointing at the baseline's pipeline `id` | `pipelineDoc()` never writes `id` (2220–2237), and `validatePipeline` calls `newPipelineId()` on every import (2131). The id a variant pointed at would not exist in the importing store. Worse, it is directional: it assumes the baseline is authored first, which is not how anyone works — you often draw the ambitious version and then ask what today costs |
| **An explicit list of sibling ids** | Same dangling problem, ×3, plus it is the only shape here that needs **maintenance**: adding a fourth variant means editing three existing documents. A document that has to be edited when a *different* document changes is not a document, it is a database row |
| **A shared value every variant states independently** ✅ | Self-contained. Survives export/import and id minting. Adding a variant edits nothing. A group of one is the normal, silent default. There is no reference, therefore no dangling reference, therefore nothing for the validator to chase |

The cost of grouping-by-value is stated plainly: **a typo makes a variant silently vanish from its
group** ("Scrum SDLC" vs "Scrum SLDC"). `slug()` normalization absorbs case and separators but not
transposition. §7 asks `belle` for a picker over values already in the store rather than a bare text
box, which turns most typos into a non-event. §8.4 argues why this is still the better failure mode
than a dangling id.

### 1.3 Why `process` and not `sourceId`, `lineage`, `variantOf` or `group`

1. **`process` names what is shared.** `AGENTS.md` already states the frame: *"The unit of analysis
   is the process, not the step."* The field is that sentence in the document.
2. **`lineage` promises ancestry** — parents, derivation, "this came from that". That is the merge/
   diff/derived-variant machinery the crawl guardrail explicitly forbids. A wire name that implies
   it will be read as a promise by the next person and by every model that reads the legend.
3. **`sourceId` / `variantOf` are directional**, and §1.2 kills direction on contract grounds.
4. **`group` is true and says nothing** — grouped by what?
5. **`processId` is misleading** given §1.1's grouping rule: the stored value is a human name, not
   an identifier, and the normalization is a courtesy, not a key.

**The one real risk, named:** `purpose` and `process` are adjacent top-level string fields that both
begin with "p", and an author could confuse them. The legend sentence (§4.3) states the distinction
once, side by side: `purpose` is *what this process is for*; `process` is *which process this is a
design of*. Rejected on that basis: renaming `purpose`, which is shipped and in every document.

### 1.4 Levels inside a group: not unique, not required, not ordered by the field

**Two variants in one group may share a `level`.** Enforcing uniqueness was considered and rejected:

- It would reject a legitimate exploration — *"two different crawls: one that buys seats, one that
  buys API"* is exactly the comparison this tool is for, and both are honestly `crawl`.
- Uniqueness turns the group into a four-slot record, which needs a tie-breaker field the moment
  someone wants a fifth member. That is a schema growing to defend a display decision.
- Nothing downstream needs it: the surface orders columns by `LEVELS` order and labels them by
  `name`, which already distinguishes two crawls.

**A group needs no baseline, and may hold more than one.** Both are legal documents; both are
reported by the surface (§3.5), never by the validator (§4.2). A group with no baseline shows costs
with no Δ column and says why.

**`level` is not required inside a group.** A member with `level: ""` sorts last and is labeled by
name. Requiring it would make `process` a field you cannot set without also setting another.

### 1.5 Batch paste already makes a group — as long as the model writes the field

`readDocument()` (2154–2175) accepts a bare array or `{ pipelines: [...] }` and
`adoptPipelines()` pushes them all. With `process` written on each member, **the batch is a group
the moment it lands, with no extra machinery** — which is the whole reason this shape works.

**Deliberately refused: inferring a group from the batch.** It is tempting — three documents pasted
together are obviously related — and it is the `offFlow` mistake in a new costume (decision 29
§1.5). A batch is also how you import three *unrelated* templates, and a batch of one (the common
case) would be a group of one either way. Inferring would silently group documents whose author
said nothing, and the author has no way to say "no". **The paste path stays dumb: the value is in
the file or there is no group.**

The consequence for the paste-to-a-model loop is one line in `product/ai-brief.md` (§10): *when you
return three variants of one process, give all three the same `process` value and different
`level`s.* That is the single most valuable place for it — the model authoring three variants is
the main producer of groups.

---

## 2. What the comparison reports

Everything below is **already computed correctly for one pipeline**. Nothing here is a new number;
the work is reading them across N documents. Column = variant, row = measure.

### 2.1 The hard constraint, restated because it shapes the whole table

> **Human touchpoints and handoffs are two numbers, never one** (decision 29 §4, carried into
> BL-007a). A touchpoint is a person in the process — the standup counts, even though nothing waits
> for it. A handoff is a sequencing claim, and an off-flow step is by definition not one.

A single "surviving humans" figure would price *automating a meeting* and *automating a wait*
identically. They are not the same saving: cutting a ceremony saves money the tool can see; cutting
a handoff saves elapsed time the tool **cannot see at all** (B5 part 2, parked). §5 shows a real
case where the two move by different amounts for different reasons in the same variant.

**Binding on `belle` and on `data`:** touchpoints and handoffs may never be summed, averaged,
stacked in one bar, plotted on one axis, or combined into a derived "humanness" score. They are
adjacent rows, and they are allowed to disagree.

### 2.2 The rows — primary block

Seven rows, in this order. This is the set that must fit on one screen.

| # | Row | Source | Unit |
|---|---|---|---|
| 1 | **Level** | `p.level` (`baseline`/`crawl`/`walk`/`run`/—) | label |
| 2 | **This design costs** | `pipelineTotals().design` | per iteration, with per-month secondary when an iteration is set |
| 3 | **Δ vs baseline** | `baselineColumn.design − thisColumn.design`, and the % of the baseline column | same unit as row 2; **absent entirely on the baseline column and on a group with no baseline** (§3.5) |
| 4 | **Human touchpoints** | `pipelineTotals().designTouch` | count |
| 5 | **Handoffs** | `analyzeProcess().hp.handoffs` | count |
| 6 | **Off-flow steps** | count of work steps with `isOffFlow(n)` | count |
| 7 | **Active human effort** | `analyzeProcess().activeMinutesDesign / 60` | person-hours per iteration |

Rows 4–6 are the answer to decision 29 §9 item 7. Row 6 is not decoration: it is the denominator
that makes row 5 readable. A variant that cut handoffs from 9 to 7 by *marking two steps off-flow*
did not automate anything, and rows 5 and 6 moving together is the only way to see that from here.

### 2.3 The rows — secondary block

Five more, below a divider, for the reader who is already convinced:

| # | Row | Source | Note |
|---|---|---|---|
| 8 | **Pickups** | `analyzeProcess().hp.pickups` | the "stops for a person" count; same off-flow exclusion |
| 9 | **Seats** | `pipelineTotals().seatsPerIteration`, `fmtSeats()` 2 decimals | the seat line every variant pays whether or not it uses it |
| 10 | **Breakeven** | `breakevenSentence()` | one shared sentence, all five `kind`s. `AGENTS.md` promises "three monthly costs **and breakevens** side by side"; this row is that promise |
| 11 | **Steps by type** | node type counts | `12 human · 5 tool` → `6 human · 6 augmented · 5 tool`. The cheapest legible proxy for ambition |
| 12 | **Kept human by decision** | count of `config.mustStayHuman` | what the author *refused* to automate. It rises with ambition on an honest set of variants, and a run variant with zero is a question |

### 2.4 What is deliberately **not** a row

- **Each variant's own "savings" figure** (`pipelineTotals().savings`). This is the sharpest
  arithmetic finding in this document and §5.3 proves it: every variant of the Scrum process
  inherits the same €1,278/sprint of invented tool counterfactuals (B1), so each column's own
  savings number is its real saving **plus a shared constant**. Row 3's design-vs-design Δ has the
  constant cancel out exactly. Showing both would invite subtracting the wrong pair.
- **"If done by hand" per column** (`totals.baseline`). Same reason, and it is near-identical across
  variants by construction — a row of four equal numbers that teaches nothing and implies the
  variants differ in a way they do not.
- **Per-step anything.** Step-level alignment across variants *is* diffing (§3.3), which the
  guardrail forbids. The comparison is process-level, full stop.
- **A composite score.** No "automation index", no weighted total, no ranking. The entire point is
  that cost, touchpoints and handoffs move independently; a score would delete that.
- **Anything about build or maintenance cost of the automation.** Named out of the whole epic by
  `backlog.md` → "Explicitly not in this epic", and it is the gap most likely to flatter `run`.
  §3.6 asks `belle` for a static footer line saying so, because a reader looking at a falling cost
  row will assume it is included.

### 2.5 Comparability: when the columns are not measuring the same thing

Two documents in one group can disagree about `iteration`, `runs`, `rate` and `currency`. Silently
printing a Δ across a disagreement is the worst thing this surface could do. Four rules, evaluated
per group, rendered as a short strip above the table:

| Disagreement | Rule |
|---|---|
| **`currency`** | **No Δ anywhere**, group-wide. Per-column figures only. The legend already states currency is a display symbol with no conversion; inventing one here would be the tool's first exchange rate |
| **`iteration`** | Money rows switch their **primary** unit to per month for every column (`designPerMonth`, already computed), with per-iteration as the per-column secondary. Month is the one common denominator the engine already has. Structural rows are unaffected — a touchpoint has no unit |
| **`rate`** | Δ still shown, **flagged**: the variants price people differently. This is often deliberate (BL-007b is coming), so it is a note, not a suppression |
| **`runs`** | Δ still shown, **flagged**: a variant that changed `runs` changed the workload, not the automation, and its Δ is partly volume |

**Claim spec for `belle`:** the strip states the fact, never a verdict — *"These variants price
people differently: €72/h and €80/h"*, not *"comparison unreliable"*. The author may have meant it.

---

## 3. The surface

### 3.1 A fourth view, not a mode inside Analysis

**Recommendation: a fourth button in `#viewToggle` — `Workflow | Tools | Analysis | Compare`.**

Against the alternative (a mode within Analysis):

- Every element of the Analysis view is scoped to one open document — its header money line, its
  step ledger, its findings list, its rules footer. A "compare mode" would have to hide all four and
  render something unrelated in their place, which is a second view wearing the first one's button.
- `setView()` already owns per-view control visibility (it hides `#workflowTopbarControls` for
  Tools; Tidy and Stage view carry `.view-only-workflow`). A fourth entry costs one more case in
  machinery that exists.
- Analysis is *read-only over the current pipeline* and says so. Compare is *read-only over a group*.
  Different scope, different noun, different button.

**The counter, conceded:** four toggle buttons is drift toward product furniture, which `AGENTS.md`
names as the thing to refuse. The mitigation is §3.2, and the honest position is that this is the
last button — a fifth needs a different conversation.

### 3.2 Always visible, with a real empty state

Rejected: hiding or disabling the button when the open pipeline has no siblings. A control that
appears and disappears as you switch pipelines is its own confusion, and it makes the feature
undiscoverable to the person who has never made a group — who is everybody, on day one.

**Claim spec for `belle`:** with fewer than two members in the current group, Compare renders one
short explanation of how to make a group (*give two pipelines the same Process value*), naming the
current pipeline's `process` value if it has one. Not an error, not a scold — an instruction.

### 3.3 A table of measures, not small multiples of the ledger

Rows are measures, columns are variants.

**Why not small multiples of the existing step ledger:** the ledger is per-step, and **steps do not
correspond across variants.** A crawl variant has different nodes with different titles; four
ledgers side by side would invite the reader to match bar to bar, and matching bar to bar is
diffing. The guardrail forbids the feature; the layout must not smuggle it in.

**Why a table:** the twelve measures are heterogeneous (money, counts, one sentence) and the reading
motion is *across one row*, which is what a table is for.

Chart-shaped treatment of individual rows is `belle`'s call, under one binding constraint from
§2.1: touchpoints and handoffs never share an axis.

### 3.4 Up to four columns, hard display cap

The group may hold any number of members. The surface shows **at most four**, ordered by `LEVELS`
(`baseline`, `crawl`, `walk`, `run`), ties broken by store order, unleveled members last. Beyond
four: a quiet line, *"N more in this group"*, naming them.

Four is not arbitrary — it is exactly `LEVELS`, and it is the largest set that stays a comparison
rather than a spreadsheet. The epic's own examples are two and three.

Explicitly **not** built: column selection, reordering, pinning, or a "compare these two" picker.
Each is a control on a read-only view, and the ordering is already the meaningful one.

### 3.5 The reference column, and 22 §3.5's rule applied where it is safe

Row 3 (Δ) needs a reference:

1. Exactly one member with `level: "baseline"` → that column is the reference.
2. Zero baseline members → **no Δ row at all**, plus one line: *"No baseline in this group — showing
   what each design costs, with nothing to measure it against."* This is decision 22 §2's
   suppression rule, applied at group scope, and it is the correct behaviour rather than a gap.
3. More than one baseline member → no Δ row, plus a line naming the ambiguity. The tool must not
   pick one.

The reference column itself shows no Δ (nothing to compare it to — decision 22 §2 again, now
structurally true rather than by label).

This is decision 22 §3.5's rule — *"show a saving relative to the named source"* — delivered in the
one place where the source is present by construction. §8.1 argues why the other half stays where
it is.

### 3.6 Read-only, and what that forbids

No editing of any kind: no inline value changes, no level changes, no renaming, no duplicating a
variant, no "make a walk from this crawl", no delete. Clicking a column header **switches the open
pipeline to that variant and goes to Analysis** — a navigation, reusing the existing pattern where
a ledger row jumps to Workflow and highlights a node. That is the only interaction.

No stored comparison, no in-product model call, no export of the comparison. Compare is display-only
arithmetic over documents already in the store, the same standing rule Analysis carries.

---

## 4. The document contract

### 4.1 Where it sits and what is written

Top level, in `pipelineDoc()` between `purpose` and `level` — *what it's for, which process, which
ambition* — written only when non-empty after trimming. Stored on the pipeline object in the same
position. Nothing at node level.

### 4.2 What `validatePipeline` does

`raw.process` is a new explicitly-read top-level key, in the `outPipeline` build (2130–2143).
**Nothing here ever rejects a document.**

| Input | Behaviour | Warning (`belle` owns final wording) |
|---|---|---|
| absent / `null` / `""` / whitespace | absent — a group of one | — (silent) |
| a non-empty string | trimmed, stored verbatim | — |
| a non-string (number, object, array, boolean) | dropped | ``` `process` must be text naming the process these variants share (for example "Scrum SDLC") — ignored. ``` |

**Deliberately not warned about**, each a judgement worth recording:

- **A `process` value matching no other pipeline in the store.** The store *is* in memory at import
  time, so this is detectable — and warning on it would fire on the **first member of a
  three-variant batch**, i.e. precisely when the author is doing the right thing. A group of one is
  the normal state of every group for as long as it takes to import the second member.
- **A value that nearly matches an existing group** ("Scrum SLDC"). Fuzzy matching at import is the
  tool guessing at the author's intent; §7's picker is the right place to prevent the typo, not the
  validator to second-guess it.
- **Two members with `level: "baseline"`**, or **zero**. Both are properties of a *set*, and
  `validatePipeline` validates a *document*. Reported by the surface (§3.5), where the set exists.
- **Any number of members sharing a level.** Legal by §1.4.
- **Members disagreeing on `iteration` / `rate` / `currency` / `runs`.** Same reason — a
  cross-document fact, reported by §2.5's strip.

> **The general rule this establishes, worth stating once:** the validator's scope is one document.
> Every group-level observation belongs to the surface that can see the group. Moving any of them
> into import would make `validatePipeline`'s result depend on what else happens to be in the
> store — which would make the same paste behave differently on two machines.

### 4.3 `DOC_LEGEND` — one new top-level entry

Added beside `level`, because the two are read together:

> `process` (optional) names the real-world process this document is a design of. Every variant of
> one process — the baseline and its crawl, walk and run designs — writes the same value here, so
> they can be read side by side; `level` says which of those this one is. It is a name, not an id:
> matching ignores case, spacing and punctuation, and a document that omits it simply stands alone.
> It changes no cost and no count. `purpose` is what the process is *for*; `process` is *which*
> process this is a design of.

And one sentence appended to the existing `level` entry:

> Two variants of one process may share a level, and a process need not have a baseline.

Load-bearing clauses: *"It is a name, not an id"* (stops a model writing a UUID), *"writes the same
value here"* (the whole mechanism, stated for the model that authors three variants at once), and
the `purpose`/`process` distinction (§1.3's named risk, answered in the one place an outside reader
will see it).

### 4.4 `format` stays `gate-and-ledger/v3`

Against decision 08 §1.2's three criteria, argued the way decisions 22 §3.4, 26 §4.5 and 29 §6.4
argued theirs:

1. **Does an existing field's meaning change?** **No.** `level` keeps its exact meaning and keeps
   driving `isBaseline()` — §8.1 deliberately does not move that. `id`, `name`, `purpose`, `runs`
   are untouched. Compare decision 16, which genuinely met this criterion (`runs` changed unit) and
   needed its §1.5 exception. **That exception is not needed here and is not cited.**
2. **Would omitting the field be ambiguous?** **No.** Absent means "names no group", which is how
   every document in existence already reads.
3. **Would an old build silently misprice the document?** **No.** `process` enters no money formula
   and — unlike `offFlow` — **no structural claim either**. `validatePipeline` reads only the keys
   it knows (2130–2143), so an older build drops it and computes every figure identically.

The `config.stage` / `mustStayHuman` / `riskMarks` precedent: additive, no bump, no migration, no
`ACCEPTED_FORMATS` change.

**The downgrade round-trip is clean**, and this is the first additive field where it is. `riskMarks`
lost a display; `offFlow` restored a wrong handoff count (decision 29 §6.4). `process` loses only
the grouping — every number on every document is byte-identical, and re-importing into a current
build restores it if the value was preserved upstream. Nothing to mitigate.

### 4.5 No migration, and no marker

Stored pipelines simply lack the key. There is no v3 upgrade pass to extend and nothing for
`migrateStoredPipelines()` to do — which matters, because `AGENTS.md`'s own rough-edges note says a
*second* migration is the signal to leave single-file. This decision does not spend that signal.

---

## 5. Worked example: the Scrum baseline and a plausible crawl

Every baseline figure below is from
[`02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md) §3 and §3.4 (post
decision-29). The crawl variant is a **sketch, deliberately not built** — the brief asks what the
surface would show, not for a fourth seed.

### 5.1 The crawl design, in one paragraph

Same 19 nodes, same graph, same cadences, same team, same €72/h, same `runs: 12`, same
`iteration: { sprint, 2 }`. Six human steps gain an AI partner and become `augmented` on
subscription seats; **nothing is removed, nobody's step disappears, no ceremony is touched.** That
is what crawl means. Seats: one assistant plan at €30/seat/month × 7 seats (5 devs, QA, PO) =
€210/month = **€96.92/sprint**. One new decision: `release-gate` is marked `mustStayHuman` — the
baseline deliberately declined to mark anything (its §7), and a variant designer has to argue for it.

| Step | was (gate) | becomes | `humanShare` | €/sprint |
|---|---|---|---|---|
| PO writes and scopes the story | 576 | augmented | 0.6 | 345.60 |
| **Implement the story** | 13,824 | augmented | 0.8 | **11,059.20** |
| Peer code review | 648 | augmented | 0.7 | 453.60 |
| QA verifies the story | 1,296 | augmented | 0.8 | 1,036.80 |
| Manual regression pass | 288 | augmented | 0.6 | 172.80 |
| On-call triage | 432 | augmented | 0.6 | 259.20 |
| | | | **subtotal** | **13,327.20** |

Six gates unchanged (refinement 756, planning 1,728, standup 1,440, release go/no-go 108, sprint
review 1,080, retro 864) = **5,976**. Tools €0. Model cost €0 marginal (all six on seats).

**Design = 5,976 + 13,327.20 + 96.92 = €19,400.12 / sprint** (€42,033.60 / month at ipm = 13/6).

The 0.8 on Implement is the number to argue with: a 20% saving on a developer's day is at the
believable end of what a coding assistant does on real code in a real codebase, and it is the single
figure the whole Δ rests on (§8.5).

### 5.2 What the comparison surface shows

`process: "Scrum SDLC"` on both. Two columns, reference = the baseline.

| | **Scrum SDLC — baseline** | **Scrum SDLC — crawl** |
|---|---|---|
| Level | baseline | crawl |
| **This design costs** | €23,040 / sprint · €49,920 / mo | €19,400.12 / sprint · €42,033.60 / mo |
| **Δ vs baseline** | — (reference) | **−€3,639.88 / sprint · −€7,886.40 / mo · −15.8%** |
| **Human touchpoints** | 12 | **12** |
| **Handoffs** | 9 | **9** |
| **Off-flow steps** | 5 | 5 |
| **Active human effort** | 320 person-hours / sprint | **268.1 person-hours / sprint** |
| Pickups | 7 | 7 |
| Seats | €0.00 / sprint | €96.92 / sprint |
| Breakeven | none | no API price on the covered steps |
| Steps by type | 1 trigger · 12 human · 5 tool · 1 output | 1 trigger · 6 human · 6 augmented · 5 tool · 1 output |
| Kept human by decision | 0 | 1 (release go/no-go) |

Comparability strip: nothing to flag — same iteration, runs, rate and currency.

### 5.3 What this example proves, and it is not the cost

**Crawl cuts 15.8% of the process's cost and removes exactly zero human touchpoints and zero
handoffs.** Nobody leaves the room; six people get a faster afternoon. Active human effort falls by
52 person-hours a sprint while the *structure* is untouched — and the structure rows saying "12" and
"9" twice is not a failure of the comparison, it is the comparison working. A surface that reported
one "surviving humans" number would have printed a single unchanged figure and hidden a 52-hour
labour reduction behind it.

**The Δ row's arithmetic, and why §2.4 refuses each column's own savings figure.** The crawl
variant's single-document verdict bar would read €24,318 − €19,400.12 = **€4,917.88** cheaper than
by hand. Row 3 reads **€3,639.88**. The difference is **exactly €1,278.00** — the five invented tool
counterfactuals of B1, inherited unchanged by every variant. Design-vs-design cancels the constant;
each-column's-own-savings does not. This is decision 22 §3.5's rule paying for itself in one
subtraction.

### 5.4 The walk column, structure only, to show the two numbers separating

Sketched no further than the counts, because inventing a fourth set of money figures I cannot defend
would weaken the point. Two moves, each touching a different number:

| Move | Touchpoints | Handoffs |
|---|---|---|
| **Daily standup → an off-flow agent that writes the digest.** One human step leaves the process | 12 → **11** | 9 → **9** (standup was off-flow; no edge existed to lose) |
| **QA verification + manual regression → one agent-run acceptance suite.** Two human steps become one machine step; `staging-deploy → qa-test → regression → release-gate` becomes `staging-deploy → qa-suite → release-gate` | 11 → **9** | 9 → **7** (tool→agent is not a handoff; two human pickups gone) |
| **Walk total** | **9** | **7** |

Three touchpoints removed. Two handoffs removed. **They are different threes and twos.** The
standup move cut a person and no sequencing at all; the QA move cut people *and* the waiting between
them. On a single collapsed figure both read as "−3 humans", and the second move — the one that
shortens elapsed time the tool cannot yet measure — would be invisible. That is decision 29 §4's
sentence, arriving as a table.

Off-flow steps stay 5 in walk (the standup gate is replaced by an off-flow agent), which is the row
that stops a reader crediting the falling handoff count to an automation that did not happen.

---

## 6. What this does **not** do

Mirroring decisions 26 and 29, so a future reader can check a build against it.

| | Unchanged? | Note |
|---|---|---|
| `nodeDesignCost()` / `nodeManualCost()` / `pipelineTotals()` — every returned figure | **yes** | §8.3's refactor changes *where the inputs come from*, never an arithmetic line |
| `subscriptionSummary()`, seats, breakeven, `fmtSeats()` | **yes** | |
| Human touchpoints, handoffs, pickups, off-flow, active effort | **yes** | read as-is, never re-derived |
| The four Analysis categories, all three thresholds, `leverFor()`, ghost bars, the findings list and its ranking | **yes** | |
| The verdict bar, `#savingsSummary`, `#costCallout`, the priciest-node highlight | **yes** | |
| `isBaseline(p)` — **its body included** | **yes** | §8.1. Decision 22 §3.5 recommended changing it; this slice does not |
| The Workflow, Tools and Analysis views | **yes** | Compare is additive; no existing view loses or gains a figure |
| `autoLayout()` / Tidy / stage bands / `rankNodes()` | **yes** | |
| `level`, `iteration`, `runs`, `rate`, `currency`, `subscriptions`, every `config` key | **yes** | |
| `format`, `ACCEPTED_FORMATS`, migrations | **yes** | §4.4, §4.5 |

And the four things named out of scope by the guardrail, each refused by name:

- **No merge.** Nothing combines two variants, in either direction.
- **No diff.** No step-level correspondence is computed, displayed or implied — §3.3 rejects the
  layout that would imply one.
- **No derived-variant generation.** Compare never proposes, drafts or creates a variant. The
  crawl/walk/run documents arrive from a model by paste, as they do today.
- **No cross-variant editing.** Compare writes nothing. Its only interaction is navigation (§3.6).

Also not built, and each is a real thing someone will ask for: a group rename that updates every
member, a "duplicate this pipeline into the group" action, group export as one batch document, and
variant ordering by anything but `LEVELS`. §9.

---

## 7. Brief for `belle` — the handoff point

**This is where my ownership ends.** Layout, typography, whether any row is charted, the empty
state's words, where the `process` input sits and what it looks like, the column-header treatment,
and every string are hers.

**What she needs to know:**

1. **Twelve rows, two blocks** — §2.2's seven primary (which must fit on one screen together) and
   §2.3's five secondary. Row order in §2.2 is a claim about importance and is mine; the visual
   weighting is hers.
2. **The one constraint that cannot be traded** (§2.1): **touchpoints and handoffs are two numbers.**
   Never summed, never averaged, never stacked in one bar, never on one axis, never a combined
   "surviving humans" figure. Adjacent rows that are allowed to disagree — and on the §5 example
   they *both stay flat while cost falls 15.8%*, which is the surface's most important reading and
   must not look like an error.
3. **Up to four columns** (§3.4), ordered baseline → crawl → walk → run. Design for four; two is the
   common case; one is the empty state (§3.2).
4. **Strictly read-only** (§3.6). One interaction only: clicking a column header opens that variant
   in Analysis. No control on this view changes any document.
5. **A fourth toggle button, "Compare"** (§3.1), always visible. The crowding of a four-button
   toggle is real and is hers to resolve.
6. **The comparability strip** (§2.5) states a fact, never a verdict. *"These variants price people
   differently: €72/h and €80/h"*, not *"comparison unreliable"*.
7. **The `process` input.** One text field in the topbar beside `level`, continuous-typing.
   **Request, not requirement:** make it a combo over `process` values already in the store rather
   than a bare text box — §1.2's only real failure mode is a typo silently dropping a variant out of
   its group, and a picker turns most typos into a non-event. If a bare input is the right crawl
   answer, say so and I will record it.
8. **A static footer line** (§2.4, last bullet): the comparison prices *running* each design, never
   the cost of building or maintaining the automation. A reader watching a cost row fall will assume
   otherwise, and the epic explicitly excludes it.

**Words that must not appear on this surface:** "better", "best", "recommended", "optimal",
"winner", "score", "efficiency" — every one of them is a verdict the arithmetic cannot support, and
the whole design is built so the reader makes that call. Also avoid "version" and "revision" for
variants: they imply succession, which is the lineage-as-ancestry reading §1.3 refused.

---

## 8. Challenge: arguing against my own conclusions

### 8.1 "Decision 22 §3.5 called its recommendation binding, and you took half of it."

Correct, and this is the sharpest objection in the document. §3.5 says: *when lineage lands, lineage
becomes the switch* — suppress the savings frame when a document names no source, and show savings
relative to the named source when it does. It also warns that building it the other way round makes
lineage arrive as a competing source of truth.

**What I take:** §3.5's *rule*, in the comparison surface (§3.5 of this doc), where a baseline is
present by construction and §5.3 shows it cancelling B1's constant exactly.

**What I defer, and why the deferral is not the mistake §3.5 warned about:**

- `isBaseline(p)`'s body cannot simply become "names no process group". A crawl variant that names a
  group whose baseline hasn't been imported yet would flip from "shows savings" to "shows savings"
  — the predicate is unchanged — but a *baseline* that names a group would stop being suppressed,
  because it names a source. The correct predicate is "names no **sibling to compare against**",
  which depends on what else is in the store — and a document whose verdict bar changes when you
  import an unrelated file is worse than the label it replaced.
- Showing a *single-document* saving against a sibling needs §2.5's comparability rules in the
  verdict bar, plus an answer for "the group has two baselines" and "the sibling has a different
  rate". That is a second decision, with its own edge table.
- This slice must not change any existing single-pipeline view or figure (the brief, and §6).

**What I am careful not to do** is the thing §3.5 actually forbids: harden `level` further. This
decision adds no new `isBaseline()` call site, gives `level` no new behaviour, and leaves the
predicate's single body exactly where `data` put it so it can still be replaced in one place.
**`level` is not load-bearing beyond where decision 22 left it. The flip stays available.** §9 item 1
puts it to Kimmo as its own decision.

### 8.2 "Is a `process` string actually enough? What happens when someone edits the baseline after the variants exist?"

The brief's own question, and the honest answer is: **they drift silently, and for crawl that is
acceptable.** If Kimmo raises the baseline's standup from 15 to 20 minutes, the crawl variant keeps
the old figure, the Δ row silently changes meaning, and nothing anywhere says so.

Why I am not fixing it:

- **Every fix is walk machinery.** A content hash of the source, a `derivedFrom: {process, hash}`
  pair, a "baseline changed since this variant was written" banner, timestamps compared across
  documents — each needs a stable identity for a document version, which is the schema-versioning
  and lineage-history work the guardrail explicitly refuses and `AGENTS.md` names as a
  question-nobody-asked.
- **Drift detection without a merge path is a nag.** Telling someone their crawl variant is stale
  while offering no way to update it — no merge, no diff, no regeneration, all correctly out of
  scope — produces a warning whose only valid response is "yes, I know".
- **The workflow absorbs it.** These documents are paste-generated in sets. The realistic response
  to a changed baseline is to re-paste the set, not to reconcile three files.

**But it is a real hole, and it has a real symptom:** the Δ row can be quietly wrong, and nothing
distinguishes "this crawl saves €3,639" from "this crawl saved €3,639 against a baseline that no
longer exists". The cheapest honest mitigation, and I recommend it: **show each column's
`updatedAt`** as a muted line under its header. No comparison, no verdict, no staleness rule — just
the dates, so a reader can see that the baseline was touched three weeks after the crawl variant
and draw their own conclusion. That is one existing field, already on every pipeline, rendered as
text. §9 item 2.

### 8.3 "Generate a comparison view' is bigger than the backlog's guardrail estimate."

**Partly true, and the field is not the reason.** `process` is genuinely one string. The view is
genuinely one table. The cost is underneath both:

> `pipelineTotals()`, `subscriptionSummary()`, `nodeDesignCost()` and `analyzeProcess()` all read
> **module state** — the globals `nodes` / `subscriptions`, and `currentRuns()` / `currentRate()` /
> `currentIteration()`, which read **DOM inputs**. Not one of them can be called for a pipeline that
> is not open.

So Compare requires the engine to become callable over an arbitrary pipeline object. Two ways:

- **(a) Parameterize.** `pipelineTotalsOf(p)` / `analyzeProcessOf(p)` take a pipeline; the existing
  zero-argument functions become thin wrappers over the open workspace. **Recommended.**
- **(b) Load each variant into the workspace, compute, restore.** Rejected outright: it mutates
  workspace state on a read-only view, risks a `persist()` of the wrong pipeline, and violates the
  Analysis view's own standing rule.

In (a)'s favour, and it is more than damage control: this is exactly the seam `AGENTS.md`'s
"When to leave single-file" section says must stay clean — *"never let one region mutate another
region's state, so that a future split is a mechanical extraction"*. Today the cost engine reads the
render layer's DOM inputs, which is that rule being broken in the direction nobody noticed. Fixing
it is a precondition for anything outside the browser ever pricing a document, which is the walk
trigger. **It is the right refactor arriving for the right reason.**

It is still a bigger diff than "a lineage field plus a read-only view" sounds like, and `data`
should size it before starting. **Sequencing recommendation: land (a) as its own change with every
existing figure verified unchanged, then the field, then the view.** If the refactor turns out
larger than expected, the field alone still ships and still groups documents — the view can follow.

### 8.4 "Grouping by a typed string is fragile, and a dangling id at least fails loudly."

The trade I chose, stated at its worst: *"Scrum SLDC"* produces two groups of one and the tool says
nothing, because a group of one is the normal state and cannot be distinguished from a typo.

The defence is that the alternative fails **more** often and less recoverably: a dangling id is
*guaranteed* on every export/import round-trip (§1.2), not occasional; and the fix for a typo is to
retype four characters, while the fix for a dangling id is to know what ids are. §7's picker removes
most of the exposure. I hold the position, and note that if groups-of-one turn out to be a real
nuisance in use, the cheap next step is a picker-only input (no free text), not a smarter matcher.

### 8.5 "Your worked example's Δ is one invented number wearing a suit."

Fair. €3,639.88/sprint rests almost entirely on `humanShare: 0.8` on *Implement the story*, which
alone accounts for €2,764.80 of the €3,639.88 — **76% of the headline**. I picked 0.8 because a 20%
saving is at the believable end of published coding-assistant claims on real codebases; 0.9 would
halve the Δ and 0.7 would raise it by 40%. The baseline design doc's own §7 makes the same
confession about its twelve numbers.

**This is a property of the tool, not of my example, and it is the argument *for* the comparison
surface rather than against it:** the Δ row makes the sensitivity visible in one place instead of
burying it in a per-step card, and a reader who disbelieves 0.8 can change one field and watch one
number move. What the surface must never do is present the Δ as measured. §7's vocabulary ban is
part of that.

### 8.6 "Twelve rows is a dashboard, and dashboards are product furniture."

The complaint `AGENTS.md` would make. My answer: seven primary rows, each of which the epic
explicitly asks for (cost per iteration, cost per month, touchpoints, handoffs — plus the off-flow
denominator decision 29 demanded, and the effort figure that is the only labour number here). The
five secondary rows are the ones I would cut first if `belle` says the page is too long, in this
order: 11 (steps by type), 8 (pickups), 12 (kept human), 10 (breakeven), 9 (seats). Breakeven and
seats are last because `AGENTS.md`'s own sentence names breakevens explicitly.

### 8.7 "Why not just show two Analysis views side by side?"

The cheapest possible implementation and the tempting one: render the existing Analysis view twice
in two columns. Rejected — it is §3.3's small-multiples problem with more surface area. Two findings
lists, two ledgers and two rules footers side by side invite step-to-step matching (diffing), triple
the vertical length, and repeat the identical static footer twice. And the numbers that matter most
here — the Δ, the comparability strip, the off-flow denominator — appear in neither copy, because
neither one knows the other exists.

### 8.8 "You refused to infer a group from a batch, and batch paste is the main way groups arrive."

The weakest point in §1.5. Three variants pasted together are related roughly always, and refusing
to say so pushes the burden onto the model's prompt (`ai-brief.md`), which is a less reliable place
than code. My defence is decision 29 §1.5's: inference is unreviewable and unsayable-no-to. But I
concede that if `ai-brief.md` is updated and models still return three ungrouped variants, the right
response is **not** silent inference — it is an import-time prompt asking whether these three belong
together, which is a UI decision and a different slice. §9 item 4.

---

## 9. Unresolved, or needs Kimmo

1. **Does `isBaseline()` flip now or later?** (§8.1.) Decision 22 §3.5 called this binding on
   BL-007a's design. I am deferring the single-document half and taking the comparison half, and I
   believe that is right — but 22's author (me) called it binding, so Kimmo should confirm the split
   rather than let me quietly reinterpret my own decision. **If he wants the flip now, it is a
   second decision doc, not a paragraph in this one**, because it changes the verdict bar on every
   existing document.
2. **Show each column's `updatedAt`?** (§8.2.) My recommendation: yes, muted, as a date and nothing
   more — the cheapest honest mitigation for silent drift, with no staleness rule and no nag. It is
   one existing field rendered as text, so this is a taste call, not an architecture one.
3. **The field name: `process`.** (§1.3.) This becomes a wire name that outside readers and pasted
   model output depend on, exactly like `offFlow` and `riskMarks`' four values. Say so before `data`
   builds if the `purpose`/`process` adjacency bothers him.
4. **Batch paste and inference.** (§1.5, §8.8.) I refuse to infer a group from a batch. Confirm, or
   overrule — and if overruled, the right shape is an import-time question, never a silent default.
5. **Is a fourth toggle button acceptable?** (§3.1.) `Workflow | Tools | Analysis | Compare`.
   `AGENTS.md` names product furniture as the thing to refuse, and this is the fourth button in a
   toolbar that had two a month ago. My position: this is the last one.
6. **The refactor's sequencing.** (§8.3.) Land `pipelineTotalsOf(p)` / `analyzeProcessOf(p)` first,
   as its own verified-no-change commit, then the field, then the view? Or all three together? I
   recommend three steps; `data` should size step one before anyone commits to the slice.
7. **Does the §5 comparison actually read as useful?** The acceptance test for this whole decision,
   and it can only be judged by looking at it: a two-column table whose two most prominent
   structural rows both read "unchanged" while cost falls 15.8%. I claim that is the surface's best
   moment. If it reads as a broken table instead, §7 item 2 is the thing to fix, not the constraint
   behind it.

---

## 10. Docs to reconcile when this is built (not edited here)

- **`AGENTS.md`** — *Pipeline store* (the optional `process` on the pipeline shape); *Export/Import*
  (the additive top-level key, its one warning, no format bump, the `legend` entry, and the note
  that batch paste groups naturally but never infers); a new **Compare view** bullet beside Analysis
  view; and — if §8.3(a) lands — the *Savings engine* / *Budget calc* bullets gain one line saying
  the engine is callable over a pipeline object, with the zero-argument forms as workspace wrappers.
  The "Where this is going" bullet that currently says `pipelines` *"is a flat list with no way to
  express that and no way to compare two"* becomes a record of what changed.
- **`backlog.md`** — BL-007a points here; the epic's framing paragraph is
  answered for the first time. BL-007b (per-node rate) gains §2.5's rate-disagreement note as
  supporting evidence.
- **[`product/pipeline-analysis.md`](../product/pipeline-analysis.md)** — §5 ("Variants: switching
  is enough for crawl", and *"Deferred (walk): side-by-side variant comparison… all need lineage"*)
  is superseded and should point here. §2.2's table gains no row — Compare invents no number.
- **[`product/ai-brief.md`](../product/ai-brief.md)** — the most valuable place for §1.5: a model
  returning three variants of one process must write the **same `process`** on all three and a
  **different `level`** on each, and should be told that two variants may share a level.
- **[`product/critique-brief.md`](../product/critique-brief.md)** — a critique may question whether
  two documents are really variants of one process; it must never propose collapsing touchpoints and
  handoffs into one figure (§2.1).
- **[`decisions/22-baseline-documents-and-honest-categories.md`](22-baseline-documents-and-honest-categories.md)**
  — §3.5 gains a forward pointer to §8.1 recording which half landed and which is open (item 1).
- **`ux/` (new doc)** — `belle`'s comparison layout, once §7 is picked up.
- **[`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)**
  — gains `"process": "Scrum SDLC"`; §6.1's closing sentence (*"or the lineage field BL-007a already
  needs"*) resolves here. Its `.json` sibling gains one key.

*Design artifact only. Nothing here authorizes a change to the product's import, schema, analysis or
render code; `belle` designs the comparison surface next, then `data` builds both together.*
