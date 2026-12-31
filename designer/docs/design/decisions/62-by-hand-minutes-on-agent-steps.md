# 62 — By-hand minutes on agent and tool steps: withdraw them, measure savings against the baseline

> Owner: hal · Status: **Accepted 2026-10-08.** Kimmo: *"go ahead with HAL and fixes"*, which
> approves hal's recommendation on every §11 question, slice 2 included (answers in §11). **Built 2026-10-08, both slices: see [63](63-by-hand-minutes-shipped.md).**
> · Proposed 2026-10-07, finalized 2026-10-08.
> Builds: **`data`, slices 1 and 2, straight from §12** (exact strings, functions, removals, the
> import warning) and §13 (the seed). The two slices may ship as one build.
> Wording: the strings in §12 are **final**. `belle` may polish them after the build; the build
> does not wait for her. (Changed from the proposal, which had `belle` own every string first,
> because Kimmo asked for `data` to build from this document.)
> **Amends:** [22](22-baseline-documents-and-honest-categories.md) §1.1, §1.3 and the
> §2.4 carve-out (and finishes its §3.5) · [41](41-level-definitions.md) §3.4 invariant 1 and the
> A1 §6.4 "known distortion" · [08](08-pipeline-subscriptions.md) §2.3's worked example ·
> [16](16-iterations.md) §1.2 / §11 item 3 (the "combined minutes on agent/tool" limitation is
> retired, not fixed) · [56](56-assumed-figures.md) §2.1's per-type vocabulary and the readme
> example it edits (56 is decided, not built; 56's own file is not edited, so whoever builds 56
> reads this line: `manualMinutes` is gate/augmented only, and the readme's `assumed` example goes
> on `approve`) · [33](33-variant-lineage-and-comparison.md) §2.4 (the rule stands; its reason
> becomes historical).
> Trigger: Kimmo, 2026-10-07, reviewing
> `pipelines/07-trial-b-sdlc-baseline`.
> He read the `build` agent's "Minutes by hand" (120) as his own time per ticket and said it should
> be about 20. Then: *"is that 'if done by hand' necessary then? In many cases baseline is 'done by
> hand' and comparison is another view. It's a bit confusing."*
>
> Reads: AGENTS.md · [03](03-augmented-node.md) · [08](08-pipeline-subscriptions.md) §1.2, §2.3 ·
> [16](16-iterations.md) §1.2, §1.5 · [22](22-baseline-documents-and-honest-categories.md) §1–§3, §6.2 ·
> [33](33-variant-lineage-and-comparison.md) §2.4, §3.5, §5.3 · [41](41-level-definitions.md) §3.4, §6 ·
> [56](56-assumed-figures.md) §2.1, §3.1 · [57](57-advisory-steps.md) ·
> [`product/pipeline-analysis.md`](../product/pipeline-analysis.md) §2.4 ·
> `product/parking-lot.md`.
>
> Checked against `index.html` 2026-10-07 and again 2026-10-08 (line numbers below are from that
> build; search by function name if they've drifted): readme `<script id="readme">` (2–102: lines
> 7–9, the invariant at 42–45, procedure step 4 at 57–61, the minimal example at 84–101) · seed
> `scrumBaselinePipeline()` (1884–1945; `toolFields` 1892) · legacy minutes merge (2220–2244) ·
> `validatePipeline` minutes branch (2565–2588), `people` warning (2609) · `DOC_LEGEND` (2869;
> `.nodeTypes.gate` 2876, `.level` 2880, `.fields` 2883, `.cost` 2886) · `pipelineDoc()` (2918) ·
> `isBaseline()` (2947) · `addNode` defaults (3300–3311) · `costInputsHtml()` (3768–3786) · node tips
> (4122, 4144) · `nodeDesignCost()` (4914) · `nodeManualCost()` (4929) · `pipelineTotalsOf()` (5057;
> `baselineTouch` 5072) · `renderVerdict()` (5189) · `renderCostCallout()` (5372; gate template 5393)
> · `leverFor()` (5553) · `categoryFor()` (5587) · `flagsFor()` "dearer" (5625) ·
> `analyzeProcessOf()` (5663; `activeMinutesToday` 5675–5700, return 5724) · `buildLedgerRowsOf()`
> (5746; `byHandUnmeasured` 5781) · `analysisHeaderHtml()` (5810) · `ledgerRowHtml()` (5944) ·
> `ledgerSeatsRowHtml()` (5994, "not billed by hand" 6015) · `ledgerHtml()` `scaleMax` (6026) ·
> `bottleneckSentence()` (6055) · `goodSentence()` (6087) · `findingsHtml()` seats caveat (6141),
> EXTRA card (6162) · `gapsAxisData()` (6756) · `gapsGroupsHtml()` (6786) · lane legend (6955) ·
> `costSectionHtml()` (7034) · `pipelineGroupOf()` (7216) · `renderCompare()` (7289; Δ reference
> rule 7346–7357) · rate-row hint (1527).

---

## Finding

`config.manualMinutes` carries two meanings under one label, and only one of them is a price.

- On **`gate`/`augmented`** it is human time the design **pays**: `nodeDesignCost()` prices all of it
  on a gate and `humanShare` of it on an augmented step.
- On **`agent`/`tool`** it is time **nobody spends**: what the step would cost if nothing were
  automated. `nodeDesignCost()` never reads it. Its only readers are the counterfactual surfaces:
  `nodeManualCost()` → "If done by hand", "Cheaper than by hand", the "· M by hand" touchpoint half,
  the ledger's hollow bars, the "→" half of the active-effort stat, and one findings template.

Decision 22 §1.1 settled this as "one meaning, two evidential qualities" and fixed the labels. It
did not fix the reading. A person looking at an agent card sees "Minutes by hand, each time: 120"
in the same slot, under nearly the same label, as the 20 minutes on the gate beside it. On the
Trial-B baseline that slot holds **5,855 person-minutes a month across 16 agent and tool steps,
about €9,758/mo at €100/h. The process itself costs €830/mo.** The ledger's scale is sized to the
largest of those imagined bars (`scaleMax` reads `r.manual`), so the real human costs render as
slivers next to work nobody does.

The counterfactual is also a **pre-Compare mechanism**. Before decision 33, one document had to
carry its own comparison, so every agent step had to say what it replaced. Now the baseline
*document* is the reference, and Compare measures design against design. Decision 33 §5.3 showed
the per-document figure disagrees with Compare's by a constant (€1,278/sprint on Scrum). Decision
41 A1 then added the declared `EXTRA` cost to that gap. Today the 04 crawl's verdict bar reads
**€9,487.58/sprint "cheaper than by hand"**. Compare's Δ for the same document is **€7,117.58**.
The surface people see first overstates the saving by a third, and the gap grows with every honest
`EXTRA` minute an author declares.

Decision 22 §3.5 already named the fix and deferred it to lineage: *"Show a saving relative to the
named source, not relative to a per-node counterfactual."* Lineage shipped (33). This decision
finishes that.

---

## 1. The decision

1. **`manualMinutes` exists on `gate` and `augmented` only.** It is human time the design pays,
   per person, per occurrence. Agent and tool cards lose the input. The engine reads nothing from
   that key on those types.
2. **A saving comes from one place: this design against its process's baseline document.** That
   is Compare's Δ, using Compare's own reference rule (exactly one `level: "baseline"` member, same
   currency). The per-document triptych (*If done by hand → This design → Cheaper than by hand*)
   is removed from every document.
3. **A document with no usable baseline shows its cost and no saving.** That covers a lone
   variant, a group with no baseline and a group with several. This is the single-block display
   baselines already get (22 §2.2), without the "Baseline —" frame note, plus one quiet sentence
   saying why there's no saving (§3).
4. **Nothing the design actually prices moves.** Every design cost, every Compare cell, every
   lever, every category and every touchpoint count is identical before and after. Only the
   counterfactual figures disappear.

Three additions to the brief's recommendation, all approved:

- **Two slices** (§8). The first only removes things. The second brings Compare's Δ to the verdict
  bar, Analysis header and Cost line. Kimmo approved both; they may ship together.
- **Invariant 1 of decision 41 is restated, not dropped** (§4.2). It becomes "human minutes never
  rise except by declared `EXTRA`", readable straight off Compare's Active human effort row.
- **The key is reserved** (§5.4). `manualMinutes` on an agent or tool step must never be given a
  new meaning, including "supervision time". That's the obvious next idea (§9), and it would
  silently reprice every old document.

---

## 2. Every reader, now and after

"Agent/tool minutes" means `manualMinutes` on an `agent` or `tool` step. The "After" column is
the summary; §12 is the build spec and wins where they differ in detail.

| # | Reader (line) | What it does now | After |
|---|---|---|---|
| R1 | `nodeManualCost()` (4929) | Prices agent/tool minutes as `H(m) × count`; gate/augmented via `stepHumanCost`. | Returns 0 for agent/tool. Gate/augmented unchanged. Its remaining caller is the augmented "dearer" flag (R13). |
| R2 | `nodeDesignCost()` (4914) | Never reads agent/tool minutes. | **Unchanged.** Every design figure is byte-identical. |
| R3 | `pipelineTotalsOf()` `baseline`/`savings`/`pct`/`*PerMonth` (5057) | Σ `nodeManualCost`, then by-hand − design. | **Removed** from the return object (resolved 2026-10-08: dropped, not left computed, so no stale reader can survive). `designPerMonth` stays. |
| R4 | `pipelineTotalsOf()` `baselineTouch` (5072) | Counts priced steps with minutes > 0, agent/tool included. Feeds the "· 17 by hand" chip half. | **Removed.** Slice 2 replaces the chip half with the reference baseline's own `designTouch` ("· 12 in the baseline"), a fact about a real document. That's the history "was" (22 §1.3) was reaching for. |
| R5 | `renderVerdict()` triptych, % chip, `#savingsSummary` (5189–5251) | By hand → design → saving on every non-baseline document. Empty-state scold when `t.baseline <= 0`. | **Slice 1:** one block, *"This design · €X/unit"*, touchpoint chip with no second half, `#savingsSummary` showing composition only. No scold. **Slice 2:** a second block, *"vs. {baseline name} · −€Y/unit"*, a % chip, and the baseline's touchpoints, by §3's rule. |
| R6 | `analysisHeaderHtml()` money line (5825–5839) | The same triptych, plus "no by-hand baseline, so savings can't be computed". | Same as R5, both slices. |
| R7 | `costSectionHtml()` money line and gist (7042–7056) | The same triptych, plus "% cheaper than by hand" in the gist. | Same as R5. Gist: *"€X/unit"* (slice 1), plus *" · −€Y vs. baseline"* (slice 2). |
| R8 | Active-effort stat, `activeMinutesToday` (5675–5700, 5861) | "today → design", where "today" includes agent/tool minutes. | `activeMinutesToday` is removed. Slice 1: the design figure only, as baselines already show it. Slice 2: *"Y · X in the baseline"*, X read from the reference baseline's `activeMinutesDesign`. |
| R9 | Ledger hollow "By hand" bar (5958–5961) and `scaleMax` (6026) | One hollow bar per work step. Agent/tool bars are pure counterfactual. Scale sized to the largest. | The hollow bar goes from **every** row. On a gate it always equalled the solid bar; on agent/tool it was the counterfactual. `scaleMax` reads `design` and seats only. The solid bar and the ghost lever bar stay. |
| R10 | `byHandUnmeasured` hatched bar (5781, 5949) | Human step with 0 minutes: hatched "no data" in the By-hand slot. | Kept, still `isHuman && manualMinutes <= 0`. It moves into the one remaining slot and reads *"no time recorded"*. It was always about human steps, so agent/tool never reached it. |
| R11 | Seats ledger row, "— not billed by hand" (6015) | A By-hand line that says nothing. | Removed with R9. |
| R12 | `leverFor()` / the ladder (5553) | gate → augmented 50%, augmented → 25% → agent. Returns `null` for agent and tool. | **Unchanged.** No rung reads agent/tool minutes (§4.1). |
| R13 | `flagsFor()` "dearer" (5625) | Augmented only: `row.saved < 0`, i.e. model + human share costs more than the step's whole minutes priced as a person's time. | **Kept.** It compares two prices of one augmented step (is the AI worth it here?), using augmented's own field. Text reworded (§12.6). |
| R14 | `categoryFor()` (5587) | Share ≥ 25% of design, or a lever ≥ 10%. | **Unchanged.** It never read by-hand figures. |
| R15 | `goodSentence()` agent/tool branch (6089–6092) | *"saves €X (N min by hand × count)"* or *"is a new step: nothing by hand to save"*. | Price × count, or subscription, or "nothing per run" (§12.6). |
| R16 | `bottleneckSentence()` (6058–6060) | Prints `row.manualMinutes` for every type. **Existing misstatement:** an API-heavy agent that concentrates cost is described by its counterfactual minutes ("120 min × 20 / month"), which are not why it costs that. | The minutes clause is for gate/augmented only. Agent rows get a price × count clause (§12.6). |
| R17 | `renderCostCallout()` (5372) | Reads minutes for gate only; the agent template reads price × count. | Unchanged logic; the gate template drops "by hand" (§12.6, Q7). |
| R18 | Seats finding caveat, Seats row note (6002, 6141) | `totals.baseline <= 0 && humanNodes > 0` → "a design that prices no time for N human steps". | Same claim with an honest predicate: every human step has 0 minutes (§12.6). |
| R19 | `gapsAxisData()` / `isGapRow()` "no by-hand minutes" (6757, 6847) | Human rows only: `isHuman && manualMinutes <= 0`. | **Predicate unchanged.** Heading and note rewritten; one note for baseline and design alike (§12.7). |
| R20 | `EXTRA minutes` (5480, 6162; card echo) | Gate/augmented only. | **Unchanged.** Side effect: A1 §6.4's "known distortion" (EXTRA also inflates the variant's own by-hand figure) is gone, because that figure is gone. |
| R21 | Compare (7289) | Reads `design`, `designTouch`, `activeMinutesDesign`, counts. Shows no per-variant saving and no by-hand row (33 §2.4). | **Every cell identical.** Its inline reference block becomes a call to `referenceBaselineOf()` (§12.9), same output. |
| R22 | `uniformRunsOf()` (4894) | Reads `perIteration` via `hasOwnCount`, never minutes. | **Unchanged.** Consequence: a `tool` step's `perIteration` now enters no money formula. It only fed `nodeManualCost`. It stays as a stated fact (Count pill, label switch) and is what a future tool-run cost (CI minutes) would need. |
| R23 | Card inputs (3768–3786), `addNode` (3300–3308) | "Minutes by hand, each time" on agent/tool, plus a hint about combined time. New agent/tool nodes are seeded with `manualMinutes: 0`. | The input and hint are removed from agent/tool cards. `addNode` stops seeding the key. Gate/augmented keep theirs, relabelled without "by hand" (Q7, §12.3). |
| R24 | `validatePipeline` (2565–2609), legacy merge (2220–2244) | Copies `manualMinutes` on all four types. The `people` warning tells agent/tool authors to "put the by-hand time of everyone involved into `manualMinutes`". | §5.1 / §12.1. The `people` warning text changes. The legacy merge already skips agent/tool `manualMinutes` and stays as it is. |
| R25 | `pipelineDoc()` (2918) | Exports `nodes` verbatim. | Omits `manualMinutes` from agent/tool configs (§5.3, §12.1). |
| R26 | `DOC_LEGEND` `.nodeTypes.gate`, `.fields`, `.cost`, `.level` (2876–2886) | `.fields`: manualMinutes on all four, "always counts in the manual baseline". `.cost`: "Manual baseline = … Savings = baseline − design." `.level`: invariant 1 as an equality. | §12.8, exact text. |
| R27 | In-file readme (2–102) | Lines 7–9 ("comparing the design with doing the same work by hand"), the invariant (42–45), procedure step 4, and the minimal example's `draft` agent with `manualMinutes: 9`. | §12.8, exact text. |
| R28 | Seed `scrumBaselinePipeline()` (1884–1945) | Five tool steps carry minutes (15, 45, 15, 90, 120). **All five** carry a "By-hand counterfactual" field explaining them (corrected 2026-10-08: the proposal said only `ticket-board`'s did). | §13 lists the exact edits. The design is unchanged at €23,040/sprint. |

---

## 3. The verdict bar, and the reference rule (slice 2)

**Rule: reuse Compare's, verbatim.** The reference is the one member of the open document's
process group (`pipelineGroupOf(p)`, the open document itself excluded) with `level: "baseline"`.
Compare evaluates "exactly one" over the *visible* columns. Columns sort baseline-first and cap at
four, so the two scopes agree unless a group holds five or more baselines; where they disagree,
both show no reference anyway.

| Situation | Verdict bar / Analysis header / Cost line |
|---|---|
| Open document **is** a baseline | Unchanged (22 §2.2): one block, frame note. |
| Exactly one baseline in the group, same currency | *"This design €X/unit"* beside *"vs. {baseline name} · −€Y/unit"*, chip *"Z% cheaper than the baseline"*. Same sign and arithmetic as Compare's Δ cell, read through `pipelineTotalsOf(reference)`. Touchpoints chip: *"N human touchpoints · M in the baseline"*. |
| … and `iteration` differs | Both figures per month, as Compare does (33 §2.5), plus a quiet note. |
| … and `rate` or `runs` differs | The Δ is shown, with Compare's strip sentence underneath as a quiet note. |
| Currency differs | No Δ. Compare's currency sentence. |
| No baseline in the group (including no `process`) | One block. Quiet note (§12.9). |
| Several baselines | One block. Compare's sentence: *"This group has more than one baseline-level document, so nothing is picked as the reference."* |

**Why not keep the old triptych as the fallback when there's no baseline?** Because it brings back
the confusion this decision removes. And the cure is cheap: a baseline is the same steps typed by
who does them today, and the readme's procedure already produces one in every model-authored batch.

**Seam.** `isBaseline(p)` keeps its body (`level === "baseline"`), so 33 §8.1's recorded deferral
stands. The new reader is one pure function, `referenceBaselineOf(list)`, that returns the member
or a reason. Compare's inline block at 7346–7357 becomes a call to it, so the two surfaces can't
drift. The open document's figures come from the live workspace (`pipelineTotals()`), and the
reference's from the store (`pipelineTotalsOf()`). The reference is never the open document,
because the open document isn't a baseline on this path (and is excluded from the list anyway).

**This is display-only arithmetic over documents already in memory**, the same posture as Compare.
No new number is invented, and nothing is stored.

---

## 4. The ladder, levers and level invariants

### 4.1 No rung depends on the agent/tool counterfactual

`leverFor()` returns `null` for `agent` ("agent → tool isn't computable",
pipeline-analysis §2.4) and `tool` (the ceiling). The gate and augmented rungs price
`stepHumanCost` deltas of their **own** minutes. `categoryFor()` reads design share and the lever
saving, never `manual`. So Cost concentration, Cost lever, the ghost bars and the must-stay-human
suppression all come through unchanged.

22 §2.4 kept the by-hand column on baselines partly to "keep the ghost bars". Ghost bars only exist
on gate/augmented rows and come from `leverFor`, not from the hollow bar, so removing the hollow
bars costs no ghost.

**What's left of the "was N" lineage (22 §1.3):** only `baselineTouch`'s "· M by hand". It goes
(R4). Slice 2 replaces it with the reference baseline's real count.

### 4.2 Invariant 1 (41 §3.4), restated — **approved**

The equality *"Σ (manualMinutes − EXTRA) × people × count over agent, augmented, tool and gate
equals the baseline's"* can't survive, because agent and tool steps were where moved minutes
landed. Does losing it lose protection? Less than it looks:

- **It never protected the design figure.** An agent's minutes cost nothing, so any minute could be
  parked on an agent for free. A variant could understate its remaining approval (1 min instead of
  an honest 5) and still balance by giving the agent 11. The equality protected the per-document
  *by-hand* figure, which this decision retires.
- **What it did protect** is the rule that human time is never invented or quietly inflated. That
  survives as an inequality over **priced human minutes**, which is exactly what Compare already
  shows:

> **Invariant 1:** in every variant of one process, Σ over gate and augmented steps of
> (`manualMinutes` × `humanShare` on augmented, `manualMinutes` on gate, minus declared `EXTRA`
> priced the same way) × people × count is **at most** the baseline's. Human time leaves people's
> hands when work moves to an agent or a tool, and comes back only as declared `EXTRA`.

That left side is `activeMinutesDesign` (Compare's "Active human effort" row) minus the declared
`EXTRA`. So the rule can be checked from Compare plus 41 A1's P2 row (Σ EXTRA per column, still not
built). Before, it needed an unshown sum.

The **authoring rule** survives as guidance: *"A new approval takes its minutes from the step it
approves; the rest leave with the work the agent takes."* So does the issue-report averaging rule.

**What is lost: per-agent attribution.** "This agent takes over 25 min per story of PO drafting"
used to be a number on the card. Now it's a sentence in `reasoning`. §6 argues it doesn't deserve a
field.

### 4.3 Augmented keeps a small version of the same double meaning (named, not changed)

On `augmented`, `manualMinutes` is the **whole step's** time, and only `humanShare` of it is paid.
So `m × (1 − humanShare)` is a counterfactual inside a real field. I keep it, for two reasons.
Changing augmented to "the human's minutes" would reprice every augmented document in storage,
which is a format bump under 08 §1.2 criterion 1 for no gain the user asked for. And the
whole-step figure is what the augmented ladder rungs and R13 legitimately compare. The UI
mitigation ships in slice 1 (resolved 2026-10-08, it's cheap): the augmented label says
"whole-step", and an echo under the input reads *"= N min of a person's time, each time"*, the
same live-patched shape as the `EXTRA` echo (§12.3).

---

## 5. The contract

### 5.1 Import: drop it, with one warning per document — **approved**

| Input on an `agent`/`tool` step | Result |
|---|---|
| absent, `null`, or any value that parses to exactly `0` | absent, silently. UI-created nodes have exported `0` until now, so this is the bulk of existing files. |
| a positive number | dropped. **One warning per document**, not per step (exact text in §12.1). |
| non-numeric, or negative | dropped, folded into the same warning. |
| legacy `minutes` (v1/v2 merge, or a stray v3 key) | the legacy merge already deletes `minutes` on agent/tool silently and leaves `manualMinutes` for validation, so a legacy document gets the one aggregated warning and nothing else. A stray v3 `minutes` on agent/tool gets its own "ignored" line (§12.1), because it is a different key. Never two notes for one value. |

**Rejected: ignore silently.** A model-authored document would lose 16 typed numbers with no
signal, and the readme tells the person to paste back only the warnings. **Rejected: keep it stored
but unread.** It would be a number on file that does nothing, which 22 §1.2 already refused. Every
export would hand it back to the next model, which would keep writing it. And it would be live
ammunition for anyone who later "reuses" the key (§5.4).

### 5.2 `format` stays `gate-and-ledger/v3`, and no exception is needed

Against 08 §1.2's three criteria. I'm not citing 16 §1.5, whose exception is scoped and doesn't
carry over.

1. **Does an existing field's meaning change?** On gate/augmented, no. On agent/tool the key is
   **withdrawn**, not reinterpreted: no value is read differently, it simply isn't read.
2. **Is omission ambiguous?** No. An old build reads an absent agent/tool `manualMinutes` as 0. That
   is the state of every honest author's agent step today, the case 22 §6.2 calls the ideal.
3. **Does an old build silently misprice?** **The design price: no**, because no design formula ever
   read the key. What an old build *does* show differently on a new document is a smaller "If done
   by hand" and "Cheaper than by hand". Those are the figures this decision retires as misleading.
   That is a display difference on a counterfactual, not a mispricing, and there is one reader
   build.

This follows the 22 §3.4 / `stage` / `mustStayHuman` precedent: additive or subtractive, no bump,
no migration.

### 5.3 Stored pipelines: no migration

08 §1.2's stop rule says a second migration is the walk trigger. So none is written. Stored
agent/tool values stay in `localStorage`, inert: no card shows them, the engine reads none (§12.2
zeroes the one row field that would otherwise echo them), and `pipelineDoc()` omits them on
export (R25). They're gone after the next Export → Import, or simply never seen again. The undo
snapshot carries them harmlessly. `ensureScrumBaseline()` only re-adds the seed when it's missing,
so an existing stored copy keeps five inert keys. That's fine.

### 5.4 The key is reserved

**`manualMinutes` on `agent`/`tool` must never be given a new meaning.** In particular it must not
become "supervision time" (§9), however natural that looks once the card slot is empty. Every old
document, and every stored pipeline under §5.3, carries counterfactual values in that exact key. A
build that started pricing them would add, on Trial-B alone, about €9,758/mo of human cost
nobody spends, silently. That is 08 §1.2 criterion 3 at its worst. Any future agent-step human time
gets its own key.

### 5.5 Effect on the seed and designs 01–07

No design cost changes and no Compare cell changes. What disappears is the counterfactual.

| Document | Agent/tool steps that carried minutes | Design (unchanged, re-checked 2026-10-08) | What changes on screen |
|---|---|---|---|
| Seed / 02 Scrum baseline | 5 tool steps, €1,278/sprint | €23,040.00/sprint | Five hollow bars go. The seed loses five keys and five fields (§13). |
| 04 Scrum crawl | 12 agent/tool steps, including the 5 tools that inherit the €1,278 | €15,922.42/sprint | Verdict bar drops €9,487.58 "cheaper than by hand"; slice 2 shows Compare's −€7,117.58 (30.9% cheaper). |
| 05 Scrum walk | 14 agent/tool steps | €14,904.42/sprint | Same; slice 2 shows −€8,135.58 (35.3% cheaper). |
| 06 Trial-A (remapped) | 2 tool steps, 20 min each | €4,125.00/mo | Two hollow bars go. |
| 07 Trial-B baseline | 16 agent/tool steps, 5,855 person-min/mo (≈ €9,758) | €830.00/mo | Ledger rescales to real costs. |
| 01 cost model, 03 crawl (superseded) | prose only, no JSON | n/a | Text that explains the counterfactual is historical as of this decision. Not re-issued. |

**Follow-up: done 2026-10-08.** hal re-issued the 02, 04, 05, 06 and 07 JSONs (and the 02, 04, 05,
07 write-ups; 06 has no write-up) without agent/tool `manualMinutes`, so they import with no notes
under the new rule. Where a value explained something, it already lived in, or was moved into,
that step's `reasoning` as provenance (§6). Every "By-hand counterfactual" / "By-hand estimate"
field is struck. Every design cost was re-checked by hand and is unchanged (table above). 07 also
lost its five off-flow edges (Kimmo's request; handoffs 9 and pickups 6 unchanged).

**Interim, until `data` ships slice 1:** today's build imports the re-issued files with no
warning (it reads an absent key as 0), but its "If done by hand" then counts gate/augmented minutes
only. On 04 and 05 that makes the verdict bar read "dearer than by hand" by the AI bill. That
figure is meaningless and is exactly what slice 1 removes. Compare is correct throughout.

---

## 6. Is there a legitimate use for an agent/tool counterfactual?

Three candidates. None earns a field.

1. **A variant authored before any baseline exists.** That's the case the triptych was built for.
   The honest answer is to author the baseline: it's the cheapest document in the set, and the
   readme's procedure already produces one. A per-document counterfactual is the *weaker* comparison
   (33 §5.3 and the Finding above: it's off by the inherited constant plus every declared `EXTRA`).
   Keeping a second savings figure alive for documents that skipped a step makes the first figure
   harder to trust.
2. **Per-agent provenance**, "this agent takes over N minutes of the PO's drafting". This is useful
   to a reader. As a **field** (`replacesMinutes`) it would bring back the dual meaning under a
   better name. It would invite a by-hand total again within a release. And in a variant it is a
   claim about a step *in another document*, the step-level cross-variant correspondence decision
   33 forbids the tool from computing. Keep it as `reasoning` text, never parsed (26 §1.4), the way
   `EXTRA: N min` lived before A1. Revisit only if the level-conformance check (41 §5) is ever built
   and wants an equality back.
3. **The baseline's "tooling dividend"** (22 §2.4: what CI and Linear save today). It's real, but it
   informs no decision this tool helps make. The question a baseline exists for is "what moves
   next", and the ghost bars answer that from gate/augmented rows. It may live in a tool step's
   `reasoning`. 22's carve-out is reversed (Q4, approved).

22 §1.2 rejected "split the field" because the evidential line (guessed vs. measured) can't be
drawn: every gate minute on the Scrum seed is as invented as every tool minute. That's still true,
and this decision doesn't rest on it. **The line drawn here is *priced vs. unpriced*, which the
engine already encodes in `nodeDesignCost()`.** A guessed gate minute is still a minute the design
pays. And nothing is split: one meaning remains, on the two types where it is paid.

---

## 7. Text that changes

The claims are listed here; the exact strings are in §12. Summary:

- `DOC_LEGEND.nodeTypes.gate`, `.fields` (the manualMinutes sentence and the people sentence),
  `.cost` (the baseline/savings sentence), `.level` (invariant 1).
- Readme lines 7–9, 42–45, procedure step 4, and the minimal example.
- Card labels, hints and node tips; the rate-row hint.
- Every analysis sentence that says "by hand" about a gate (Q7), and the ones R15/R16/R18/R19 name.
- Decision 56 §2.1's per-type row reads `manualMinutes`: gate, augmented (applied by whoever builds
  56; see the header).
- **AGENTS.md** (by `data`, at build time, §12.11).

---

## 8. Slices

**Slice 1: savings live only on Compare (pure removal).** §12.1–§12.8, and §13.
It's safe alone because nothing it removes is a design price, and the one comparison it removes
already exists, correctly, one click away in Compare. That's 22 §3.5's rule applied by subtraction.

**Slice 2: Compare's Δ on the verdict bar, Analysis header and Cost line. Approved 2026-10-08.**
§12.9. `referenceBaselineOf()`, §3's table, the "· M in the baseline" chip and stat halves, and
Compare refactored onto the same function. A new cross-document read on a surface that has only
ever read the open document; small, and now a decided product choice.

The two are independent in code; ship them together or in order.

**Deferred, not in either slice:** 41 A1 P2 (Compare's declared-EXTRA row, which makes §4.2
checkable at a glance); P4 (level conformance); supervision time (§9, parked in the parking lot as
modeling gap 5).

Nothing here needs walk/run machinery. No migration, no format bump, no new field, no MCP.

---

## 9. The adjacent gap: real human time on an agent step (parked)

Kimmo prompts and watches Randy for about 20 minutes a ticket. That time is real, and it's priced
nowhere. On Trial-B it's 20 × 20 × €100/60 = **€666.67/mo, against €650/mo of all the human
time the baseline does price**. The process cost would go from €830 to about €1,497 (+80%). This
is the biggest single error on that document, so it isn't a footnote. But it's a different question
from this decision's: this one removes a figure nobody pays, and that one adds a figure somebody
does pay. **Parked** (Q6, approved): it is now
`product/parking-lot.md` → "Modeling gaps" → 5. It needs its own
decision, and it raises questions this one shouldn't answer: is a supervised agent a touchpoint, a
checkpoint, a pickup? Does it change 41's loop?

**Interim shapes until then, both imperfect.** State the chosen one in `reasoning`.
- **Retype to `augmented`**, with `manualMinutes` = the whole step's time and `humanShare` =
  supervision ÷ whole (20/120 ≈ 0.17). This prices the 20 minutes correctly and is what decision 03
  built augmented for. **Distortion:** an in-flow augmented step counts as a checkpoint, and under
  41 as an approval, which supervising isn't.
- **Add a `gate`** ("Kimmo prompts and watches Randy", 20 min). **Distortion:** it draws a sequential
  step and a pickup for something concurrent.

**Trial-B's `build` (Q6 second half, approved): left an agent, unpriced, with a note.** The
re-issued 07 says in `build`'s `reasoning` that Kimmo spends about 20 minutes a ticket prompting
and watching, that this is ≈ €666.67/mo the document doesn't price, and points at the parking-lot
entry. Retyping would have changed the design cost, the checkpoint count (3 → 4) and the pickups,
on a baseline whose job is to record what runs, to work around a gap that is parked on purpose.

---

## 10. Challenge: arguing against this

1. **"This is a label problem. Relabel the agent input 'Would take a person (min)' and stop."**
   That fixes the card and nothing else. The ledger would still scale to €9,758 of phantoms. The
   verdict bar would still overstate 04's saving by €2,370/sprint against Compare's. The Cost
   concentration sentence would still describe an API-heavy agent by imagined minutes (R16). And
   models would still be asked to invent a number per agent.
2. **"A lone design loses its only savings figure."** Yes, on purpose. That figure was never "what
   this design saves". It was "what this design costs against a version of itself with every agent
   and tool imagined away", which is nobody's real alternative. A document with no baseline gets
   one sentence telling the author how to get a real saving.
3. **"Losing invariant 1's equality lets a walk variant drop work silently."** Under the equality,
   dropped work had to land on *some* agent, which then claimed to do it, at zero cost. That
   protected the bookkeeping, not the reader. Whether work was automated or removed is visible in
   the structure (is there a step doing it, Steps by type) and in `reasoning`, as it should be. The
   inequality still forbids the one thing that moves money the wrong way: undeclared new human time.
4. **"The import warning will fire on every existing document."** Once per document, and on the
   five shipped design files it no longer fires at all (re-issued, §5.5). The alternative, silence,
   drops typed data from model output that the readme tells the person to check only through
   warnings.
5. **"Slice 2 puts a cross-document read on the first surface people see."** It does, and the
   number it reads is the one Compare already shows. The risk is a stale or surprising reference
   (someone adds a second baseline): the verdict bar then says so in Compare's own words instead
   of picking one. It never guesses.
6. **Over-reach check against AGENTS.md.** No new field, no migration, no bump, no MCP, no
   cross-variant step diff. Slice 2's cross-document read reuses an existing function family
   (`pipelineGroupOf`, `pipelineTotalsOf`, `analyzeProcessOf`) and Compare's own rule. Nothing here
   is walk machinery.

---

## 11. Questions for Kimmo — answered 2026-10-08

All seven answers are hal's recommendation, **approved by Kimmo** ("go ahead with HAL and fixes").

1. **Withdraw or relabel?** **Withdraw** `manualMinutes` from agent and tool steps (§1). Relabelling
   is not a fallback any more. *Approved by Kimmo.*
2. **Slice 2?** **Yes:** show Compare's Δ vs. the baseline on the verdict bar, Analysis header and
   Cost line, by §3's rule, with the reasons shown when there's no single reference. *Approved by
   Kimmo.*
3. **Invariant 1 as an inequality; per-agent "takes over N min" as `reasoning` text?** **Yes**, as
   §4.2 words it. *Approved by Kimmo.*
4. **Baseline tooling dividend?** **Drop it**, baseline included (§6 item 3). A tool step may say
   what it saves in its `reasoning`. *Approved by Kimmo.*
5. **Import: aggregated warning or silent?** **One aggregated warning per document** (§5.1, text in
   §12.1). *Approved by Kimmo.*
6. **Supervision time?** **Park it** with the paste-ready entry (done: parking lot, modeling gap 5).
   **Trial-B's `build` stays an agent, unpriced, with a note in `reasoning`** (§9). *Approved by
   Kimmo.*
7. **Gate/augmented card label?** **Drop "by hand".** Gate: *"Minutes per person, each time"*.
   Augmented: *"Whole-step minutes per person, each time"*, with the share echo (§4.3, §12.3). Every
   analysis sentence that says "min by hand" about a gate or augmented step drops "by hand" too
   (§12.6). *Approved by Kimmo.*

### Resolved by hal while finalizing (not separate questions; recorded so `data` doesn't have to guess)

- **R1.** Strings in §12 are final; `belle`'s pass is optional and after the build (header).
- **R2.** `pipelineTotalsOf()` drops `baseline`, `savings`, `pct`, `baselineTouch`,
  `baselinePerMonth`, `savingsPerMonth` (R3/R4), rather than leaving them computed.
- **R3.** Stored pipelines keep inert agent/tool keys (§5.3), so `buildLedgerRowsOf()` sets
  `row.manualMinutes` to 0 on agent/tool; every other reader is already type-gated (§12.2).
- **R4.** The augmented share echo ships in slice 1, not later (§4.3).
- **R5.** `referenceBaselineOf()` takes a list, not a pipeline; each caller supplies its own scope
  and does its own currency check (§12.9).
- **R6.** The % next to the Δ is 1 decimal, the same `fmt(pct, 1)` Compare already uses, and is
  the absolute percentage with the direction in words ("cheaper"/"dearer").
- **R7.** The "· X in the baseline" half of the active-effort stat appears only when both documents
  report effort in the same unit (same `uniformRuns`, same iteration unit); otherwise it is omitted.
- **R8.** The legacy minutes merge is not changed; it already skips agent/tool `manualMinutes`.
- **R9.** The import warning counts a step when `manualMinutes` is present, not `null`, and
  `parseFloat()` of it is anything but exactly `0` (§12.1).
- **R10.** All five seed tool steps lose their "By-hand counterfactual" field, not just
  `ticket-board`, and `toolFields()` loses its second parameter (§13), so the seed matches the
  re-issued 02.json exactly.
- **R11.** Two of Compare's strip sentences say "below"; on the verdict bar they are reworded once
  (§12.9) because nothing there is below.

---

## 12. Build spec (`data`)

Strings in `«…»` are exact. `{x}` is a placeholder. Line numbers are from the 2026-10-08 build.

### 12.1 Contract (slice 1)

**`validatePipeline`, minutes branch (2565–2588).** Replace the `else` branch (work steps) so that:

- `gate`/`augmented`: unchanged logic, including the stray-`minutes` fallback, **except** the three
  warning strings, which become:
  - 2578: `where + «: \`minutes\` is not a v3 field — read as \`manualMinutes\` (a person's time on this step).»`
  - 2581: `where + «: \`minutes\` is not a v3 field — ignored; \`manualMinutes\` (» + manual + «) is this step's time.»`
- `agent`/`tool`: **never write `config.manualMinutes`.**
  - A stray `minutes` > 0 pushes `where + «: \`minutes\` is not a v3 field — ignored.»` (replaces
    2585's text for these types).
  - If `cfg.manualMinutes !== undefined && cfg.manualMinutes !== null && parseFloat(cfg.manualMinutes) !== 0`,
    increment a per-document counter `droppedWorkMinutes`. (`parseFloat` of a non-numeric string is
    `NaN`, which counts; a negative number counts.)
- After the node loop, if `droppedWorkMinutes > 0`, push **one** document-level warning (no `where`
  prefix, the same way other document-level warnings are pushed):
  - N = 1: «1 agent or tool step carried by-hand minutes (manualMinutes), which this version no longer reads. Only human time is priced. A saving now comes from comparing this design with its process's baseline. If a person spends time on this step, make it augmented or add a human step.»
  - N > 1: «{N} agent and tool steps carried by-hand minutes (manualMinutes), which this version no longer reads. Only human time is priced. A saving now comes from comparing this design with its process's baseline. If a person spends time on one of these steps, make it augmented or add a human step.»

**`people` warning (2609)** becomes:
`where + «: \`people\` only applies to gate and augmented steps — ignored. If several people spend time on this step, make it augmented or add a human step.»`

**Legacy merge (`mergeLegacyMinutesNode`, 2220–2244):** no change. It deletes `minutes` on
agent/tool and leaves `manualMinutes` for validation, so a legacy document gets the aggregated
warning and nothing else. `buildMigrationNote()` is unchanged.

**`pipelineDoc()` (2918):** replace `doc.nodes = p.nodes;` with a mapping that, for every node whose
`type` is `agent` or `tool` and whose `config` has an own `manualMinutes` key, emits a shallow copy
of the node with a shallow copy of `config` minus that key. Every other node is emitted as-is. Never
mutate `p.nodes`. Export, Copy and Save all go through `pipelineDoc()`, so this covers all three.

### 12.2 Engine (slice 1)

- **`nodeManualCost(n, runs, rate)`** (4929): body becomes «gate/augmented →
  `stepHumanCost(n, n.config.manualMinutes, runs, rate)`; everything else → `0`». Update its comment
  to say it is now only "the step's whole minutes priced as a person's time", read by the "dearer"
  flag.
- **`pipelineTotalsOf(p)`** (5057): delete `baseline`, `baselineTouch`, the `nodeManualCost` call,
  `savings`, `pct`, and the return keys `baseline`, `baselineTouch`, `savings`, `pct`,
  `baselinePerMonth`, `savingsPerMonth`. Keep `design`, `designTouch`, seats, `ipm`, `unit`,
  `designPerMonth`. After this, grep for `.baseline\b`, `baselineTouch`, `.savings`,
  `savingsPerMonth`, `baselinePerMonth` and `totals.pct`: every hit is a reader §12.4–§12.6 rewrites
  (the `priciest.pct` at 5033/5377 is a different object; leave it).
- **`analyzeProcessOf(p)`** (5663): delete `activeMinutesToday` (both branches) and its return key
  (5724). `activeMinutesDesign` is unchanged.
- **`buildLedgerRowsOf()`** (5767): `manualMinutes: isHumanType(n.type) ? (Number(n.config.manualMinutes) || 0) : 0`.
  `manual`/`saved` stay on the row (R13 reads `saved`); with §12.2's `nodeManualCost` they are 0 /
  `−design` on agent/tool and nothing displays them there.
- Unchanged, verified type-gated: `nodeDesignCost`, `stepHumanCost`, `leverFor`, `categoryFor`,
  `extraMinutesOf`, the pickup-wait hands-on sum (5707–5712), `activeMinutesDesign`,
  `nodeCostChipText`, `renderCostCallout`'s branch selection, `subscriptionSummaryOf`,
  `uniformRunsOf`, `computeHandoffsPickups`, Compare.

### 12.3 Cards (slice 1)

- **`costInputsHtml(n)`** (3768):
  - augmented: `costPctRow(«Human share %», …)` + `costNumRow(«Whole-step minutes per person, each time», "manualMinutes", …)` + **`humanShareEchoHtml(n)`** + `extraMinutesEchoHtml(n)` + the people/count row.
  - gate: `costNumRow(«Minutes per person, each time», "manualMinutes", …)` + `extraMinutesEchoHtml(n)` + people/count row.
  - agent/tool: **`costCountRow(n)` only.** The minutes row and its hint are removed.
- **`humanShareEchoHtml(n)`** (new, augmented only, shape of `extraMinutesEchoHtml`): renders
  `<div class="node-tip-small" data-role="share-echo">` + «= {v} min of a person's time, each time»
  + `</div>` when `m = Number(manualMinutes) || 0` is > 0, where `v = m × share` (share = `humanShare`,
  default 0.5), formatted `fmt(v, v % 1 === 0 ? 0 : 1)`. Renders nothing when `m` is 0. Patched
  live (textContent, or remove/insert the div) from the existing continuous-typing listeners for
  `manualMinutes` and `humanSharePct` on augmented cards, never via `renderNodes()`.
- **`addNode()`** (3300–3308): agent `config = { mode: defaultModeForNewNode(), fields:[] }`; tool
  `config = { fields:[ { label:"Connector / note", value:"" } ] }`. Gate and augmented unchanged.
- **Node tips:** augmented (4122) «Costs both ways: the model, plus the human share of the step's
  minutes.» · gate (4144) «A person's time. The design pays all of it; only the ladder (Analysis)
  suggests shortening it.»
- **Rate-row hint** (1527): «people cost — prices every human step's time».
- Update the comment above `costInputsHtml` (3764–3767) to say agent/tool carry no minutes.

### 12.4 Verdict bar, Analysis header, Cost line (slice 1)

The `isBaseline(p)` branches are untouched everywhere. For a non-baseline document:

- **`renderVerdict()`** (5215–5251): delete the `t.baseline <= 0` scold branch and the triptych.
  Render:
  - `moneyEl`: one block, cap «This design», amount `money(t.design)` + `/unit`, plus the per-month
    secondary line when an iteration is set (the same markup the baseline branch uses, cap changed).
  - `chipsEl`: `«{N} human touchpoint(s)»` (singular when 1), no second half.
  - `noteEl`: `""` (slice 2 fills it).
  - `sumEl`: «This design» row with `money(t.design)/unit`, formula
    «seats / {unit} + Σ step costs (× people × times)».
- **`analysisHeaderHtml()`** (5825–5839, 5859–5866): non-baseline money line = the baseline branch's
  markup (`money(design)/unit`, per-month secondary). `touchStat = String(designTouch)`;
  `activeStat = fmt(proc.activeMinutesDesign, 0)`. The `(unmeasured)` and `→` variants are deleted.
- **`costSectionHtml()`** (7042–7056): same money line; gist «{money(design)}/{unit}».
- **Per-minute price line** (7065): «— what one more minute of a person's time costs, workflow-wide».

### 12.5 Ledger (slice 1)

- **`ledgerRowHtml()`** (5944): each row has **one** bar row before the ghost:
  - `byHandUnmeasured`: label `designLbl`, `<div class="ledger-bar unmeasured"></div>` in the
    track, amount text «no time recorded».
  - otherwise: label `designLbl`, the existing solid bar and amount.
  - The ghost row (when `row.lever`) is unchanged.
  - The `By hand` / hollow bar rows are deleted in both branches. `.ledger-bar.hollow` CSS (1253)
    may be deleted.
- **`ledgerSeatsRowHtml()`** (6015): delete the `By hand` / «— not billed by hand» row. The note's
  middle branch (6002) uses §12.6's `noHumanTime` predicate instead of `proc.totals.baseline <= 0`.
- **`ledgerHtml()`** (6026): `scaleMax = Math.max(1, seatsPerIteration, max over rows of r.design)`.
- If `categoryLegendHtml()`/`ledgerAxisHtml()` name a "By hand" bar, remove that entry.

### 12.6 Sentences (slice 1)

- **`noHumanTime`** (one predicate, computed once in `findingsHtml` and `ledgerSeatsRowHtml`):
  `proc.humanNodes.length > 0 && proc.humanNodes.every(n => (Number(n.config.manualMinutes) || 0) <= 0)`.
  Seats caveat (6141): `noBaselineCaveat = !baseline && noHumanTime`. The caveat strings are
  unchanged.
- **`bottleneckSentence()`** (6058–6060): the clause after `'/' + row.unit + '): '` becomes, by type:
  - gate/augmented: `fmt(row.manualMinutes,0) + ' min' + peopleClause + ' × ' + fmt(row.count,0) + ' / ' + row.unit + '.'` (as today)
  - agent, `row.mode === "api"`: `money(apiPerRun) + ' per run × ' + fmt(row.count,0) + ' / ' + row.unit + '.'` where `apiPerRun = Number(n.config.api) || 0` (add `api` to the row in `buildLedgerRowsOf`).
  - agent on subscription: cannot be ≥ 25% of design (its design cost is 0), so no branch is needed.
  - then «That is where the money is, not necessarily where the delay is.» and the existing tail.
  Augmented tail (6065): `' ' + pctShare + «% of the step's minutes are still a person's; that share is what a change here would move.»`
- **`goodSentence()`** agent/tool branch (6089–6092) becomes:
  - agent, api: `nodeLink + « costs » + money(row.design) + '/' + row.unit + « (» + money(apiPerRun) + « per run × » + fmt(row.count,0) + « / » + row.unit + «).»`
  - agent, subscription: `nodeLink + « runs on the workflow's seats: nothing per run.»`
  - tool: `nodeLink + « costs nothing per run in this document.»`
  Gate branch (6100): drop « by hand», i.e. `… + ' (' + fmt(row.manualMinutes,0) + ' min' + peopleClause + ' × ' + …`.
- **`renderCostCallout()`** gate template (5393): `fmt(n.config.manualMinutes,0) + «" min"» + peopleClause + …` (drop « by hand»; the rest unchanged).
- **`flagsFor()` dearer** (5626): «This shared step costs more than if a person did the whole step.»

### 12.7 Gaps and Risks (slice 1)

- **`gapsGroupsHtml()`** (6788–6795): heading «No time recorded on a human step»; one note for both
  baseline and design (the `baseline` ternary goes): «A person does this step, but no time is
  recorded, so it's priced at zero.»
- **Lane legend** (6955): «Dashed ring: this step has a gap (no reasoning, no time recorded on a
  human step, or a tool step that doesn't name its tool)».
- Predicates (`gapsAxisData`, `isGapRow`) unchanged.

### 12.8 DOC_LEGEND and readme (slice 1)

**`DOC_LEGEND.nodeTypes.gate`** (2876): «A named human does or approves work here; costs its
config.manualMinutes (a person's time) in the design. Shown as 'Human actor' in the UI; you may also
write type:"human".»

**`DOC_LEGEND.fields`** (2883), two in-place replacements in the base string:
1. Replace from «config.manualMinutes (agent, augmented, tool, gate — not trigger/output)» through
   «agents and tools pay none.» with: «config.manualMinutes (gate and augmented only) is a person's
   time on this step, per person, each time it happens. A gate's design pays all of it; on an
   augmented step it is the whole step's time and the design pays humanShare of it. Agent and tool
   steps carry none: say what an agent takes over in its reasoning.»
2. Replace «it multiplies the step's human time in both the design and the baseline, but not model
   cost and not the touchpoint count. On gate and augmented steps config.manualMinutes is per
   person; on agent and tool steps it is the combined by-hand time of everyone involved.» with
   «it multiplies the step's human time, but not model cost and not the touchpoint count.»

**`DOC_LEGEND.cost`** (2886): replace « Manual baseline = Σ H(manualMinutes) over agent, augmented,
tool and gate steps. Savings = baseline − design.» with « No document carries its own saving: a
design's saving is its cost against the baseline document of the same process (same process value,
level "baseline"), as shown in Compare.»

**`DOC_LEGEND.level`** (2880): replace «In every variant of one process, the sum of (manualMinutes
minus declared EXTRA minutes) × people × count equals the baseline's: minutes are the work done by
hand, moved between steps, never invented.» with «In every variant of one process, the human time
the design pays (manualMinutes on gate steps, manualMinutes × humanShare on augmented steps, minus
declared EXTRA minutes priced the same way, × people × count) is at most the baseline's: human time
leaves people's hands when an agent or tool takes the work, and comes back only as declared EXTRA.»
The EXTRA sentences after it are unchanged.

**Readme** (`<script id="readme">`):
- Lines 7–9 become:
  ```
  A workflow is one JSON document (the `pipelines` batch key on export/import):
  typed steps, connections, and a cost estimate per iteration. Across the variants
  of one process, each design's saving is its difference from the baseline.
  ```
- Lines 42–45 become:
  ```
  Across all variants: the human time a design pays (manualMinutes on gates,
  × humanShare on augmented steps, × people × count) is at most the baseline's,
  apart from declared EXTRA minutes. Time leaves people's hands when an agent or
  tool takes the work. `riskMarks` are facts about the work and never set the level.
  ```
- Step 4's first sentence becomes two sentences; the rest of step 4 is unchanged:
  ```
  4. A new approval takes its minutes from the step it approves; the rest leave
     with the work the agent takes. Agent and tool steps carry no manualMinutes:
     say what an agent takes over in its reasoning. Time beyond today's
     (e.g. reading an agent's output) is EXTRA, ...
  ```
- Minimal example, the `draft` node becomes:
  ```
      { "id": "draft", "type": "agent", "title": "Agent drafts the reply",
        "config": { "model": "Small/fast model", "mode": "api",
          "reasoning": "ASSUMED: 12 min by hand today; the approval keeps 3, the agent takes the rest." } },
  ```
  `approve` keeps `"manualMinutes": 3`. The example must still import with no notes.

### 12.9 Slice 2: Compare's Δ beside the design

**`referenceBaselineOf(list)`** (new, pure, next to `pipelineGroupOf`):
```
function referenceBaselineOf(list){
  var b = (list || []).filter(function(x){ return x && x.level === "baseline"; });
  if (b.length === 0) return { ref: null, reason: "none" };
  if (b.length > 1)  return { ref: null, reason: "several" };
  return { ref: b[0], reason: null };
}
```

**Compare** (7346–7357): `var pick = referenceBaselineOf(data.map(function(d){ return d.p; }));`
`refIdx` = the index of `pick.ref` in `data`, else −1; the currency branch, the two `deltaNote`
strings and everything after are unchanged. Output must be byte-identical.

**`baselineDeltaOf(p, totals, currencySym, rate, runs)`** (new; `p` = the open pipeline, `totals`
= `pipelineTotals()`; the open document's currency/rate/runs read live):
1. `pick = referenceBaselineOf(pipelineGroupOf(p).filter(function(x){ return x.id !== p.id; }))`.
2. `reason "none"` → `{ note: «No baseline for this process yet, so there's no saving to show. A document with level baseline and the same Process name would give one.» }`
3. `reason "several"` → `{ note: «This group has more than one baseline-level document, so nothing is picked as the reference.» }`
4. `ref = pick.ref`; if `(ref.currency || "€") !== currencySym` → `{ note: «These variants use different currencies (» + ref currency + « and » + open currency + «) — no cost comparison is shown.» }`
5. `refTotals = pipelineTotalsOf({ nodes: ref.nodes || [], subscriptions: ref.subscriptions || [], runs: ref.runs, rate: ref.rate, iteration: ref.iteration })`.
6. `perMonth = refTotals.unit !== totals.unit`. `refVal`/`val` = `designPerMonth` when `perMonth`,
   else `design`. `delta = val − refVal`; `pct = refVal > 0 ? Math.abs(delta) / refVal * 100 : 0`.
   `deltaMonth = totals.designPerMonth − refTotals.designPerMonth` (shown only when `!perMonth`
   and an iteration is set).
7. Notes (zero or more, in this order, joined by a space):
   - `perMonth`: «These variants use different iterations — costs are shown per month.»
   - `(ref.rate != null ? ref.rate : 60) !== rate`: «These variants price people differently: » + money(ref rate) + « and » + money(open rate) + «/h.»
   - `(ref.runs != null ? ref.runs : 0) !== runs`: «These variants run at different volumes: » + fmt(ref runs,0) + « and » + fmt(open runs,0) + « — some of this difference is workload, not automation.»
8. Return `{ ref, refTotals, delta, deltaMonth, pct, perMonth, unit, notes }`.

`sign(d)` = «−» when `d < 0`, «+» when `d > 0`, «±» when 0 (Compare's own rule).
`refName` = `escapeHtml(ref.name || "Untitled workflow")`.

**`renderVerdict()`**, non-baseline, when `baselineDeltaOf` returns a `ref`:
- `moneyEl`: block 1 cap «This design». When `perMonth`, its amount is `money(totals.designPerMonth)`
  with unit «mo» and no secondary line. Then **block 2** (no arrow between them): cap «vs. » +
  `refName`, amount `sign(delta) + money(Math.abs(delta))` + `/unit` (unit «mo» when `perMonth`),
  value class `save` when `delta < 0`, none otherwise; secondary line
  `sign(deltaMonth) + money(Math.abs(deltaMonth)) + «/mo»` when an iteration is set and `!perMonth`.
- `chipsEl`: when `delta < 0`, `<span class="v-chip good">` + `fmt(pct,1)` + «% cheaper than the
  baseline» + `</span>`; when `delta > 0`, `<span class="v-chip">` + `fmt(pct,1)` + «% dearer than the
  baseline» + `</span>`; nothing when 0. Then `<span class="v-chip">` + «{N} human touchpoint(s) ·
  {M} in the baseline» + `</span>`, M = `refTotals.designTouch`.
- `noteEl.textContent` = the notes joined (empty when none).
- `sumEl`: after slice 1's rows, «vs. the baseline» row (class `save` when `delta < 0`) with
  `sign(delta) + money(|delta|) + '/' + unit + ' (' + fmt(pct,1) + '%)'`, formula «this design − »
  + `refName` + « (as in Compare)».
- When `baselineDeltaOf` returns only a `note`: slice 1's display, and `noteEl.textContent` = the
  note.

**`analysisHeaderHtml()`**, non-baseline, with a `ref`:
- Money line: `money(val) + '/' + unit` + ` <span class="pct` + (delta > 0 ? ` costlier` : ``) +
  `">(` + `sign(delta) + money(|delta|)` + « · » + `fmt(pct,1)` + `% ` + («cheaper» | «dearer») +
  « than the baseline» + `)</span>`. Add CSS `.analysis-money .pct.costlier{ color: … }` using the
  same colour token Compare's `.delta.costlier` cell uses. Secondary per-month line as today when
  an iteration is set and `!perMonth`, carrying the per-month figure and `deltaMonth`.
- Notes, or the lone note when there's no `ref`: one `<div class="analysis-money-note">` under the
  money line; CSS `.analysis-money-note{ font-size:.8rem; color:var(--text-dim); margin-top:2px; }`.
- `touchStat = designTouch + ' <span class="sub">· ' + refTotals.designTouch + ' in the baseline</span>'`.
- `activeStat`: compute `refProc = analyzeProcessOf({ nodes, conns, subscriptions, runs, rate,
  iteration, pickupWaitHours } of ref)`. If `refProc.uniformRuns === proc.uniformRuns &&
  refProc.totals.unit === proc.totals.unit`: `fmt(proc.activeMinutesDesign,0) + ' <span class="sub">· ' + fmt(refProc.activeMinutesDesign,0) + ' in the baseline</span>'`; otherwise slice 1's figure alone.

**`costSectionHtml()`**: the same money line and note as the header. Gist:
`money(val) + '/' + unit` + (with a `ref`: « · » + `sign(delta) + money(|delta|)` + « vs. baseline»).

### 12.10 Acceptance checks for `data`

Import each re-issued design file into a clean store (the seed present):

| Check | Expected |
|---|---|
| Import notes, 02/04/05/06/07 JSON | none |
| An old 04 JSON (from git, before 2026-10-08) | exactly one note: «12 agent and tool steps carried by-hand minutes …» |
| Design per iteration (verdict, Est. chip, Compare) | 02 €23,040.00/sprint · 04 €15,922.42/sprint · 05 €14,904.42/sprint · 06 €4,125.00/mo · 07 €830.00/mo, identical to before the build |
| Compare, group "Scrum SDLC" | every cell byte-identical to before; Δ crawl −€7,117.58, walk −€8,135.58 |
| Verdict, 04, slice 1 | «This design» €15,922.42/sprint (≈ €34,498.58/mo); chip «12 human touchpoints» |
| Verdict, 04, slice 2 | + «vs. Scrum SDLC — baseline (no AI)» −€7,117.58/sprint; chip «30.9% cheaper than the baseline»; «12 human touchpoints · 12 in the baseline» |
| Verdict, 05, slice 2 | −€8,135.58/sprint, «35.3% cheaper than the baseline», «10 human touchpoints · 12 in the baseline» |
| Analysis header, 04, slice 2 | active effort «217 · 320 in the baseline» |
| 06 and 07 (baselines) | unchanged single block and frame note |
| A crawl with no `process` | single block; note «No baseline for this process yet …» |
| Ledger, 07 | no hollow bars; scale sized to `triage` (€333.33), not €4,000 |
| Readme example pasted as-is | imports with no notes |
| New agent node from the palette, exported | no `manualMinutes` key |
| A stored pipeline with inert agent minutes, exported | no `manualMinutes` on agent/tool |

### 12.11 AGENTS.md (by `data`, at build time)

Rewrite the parts that describe agent/tool minutes, "If done by hand"/"Cheaper than by hand",
`baselineTouch`, `activeMinutesToday`, the hollow ledger bars, "not billed by hand", the "combined
by-hand time" limitation (decision 16 §11 item 3, now retired) and `DOC_LEGEND.cost`'s baseline
sentence: the Node rendering, Budget calc, Savings engine, Analysis view (Cost section, ledger,
Risks gap group) and Node types bullets. Add `referenceBaselineOf()` / `baselineDeltaOf()` under
Savings engine and Compare view.

---

## 13. The seed: exact edits to `scrumBaselinePipeline()` (`data`, slice 1)

Source of truth: the re-issued
[`02-scrum-sdlc-baseline.json`](../../../pipelines/02-scrum-sdlc-baseline.json). After these edits
the seed and that file agree field for field.

**Nodes that lose `manualMinutes`** (all five are `tool` steps; no gate, trigger or output changes):

| Seed node id | Line | Remove | Also remove |
|---|---|---|---|
| `ticket-board` | 1910–1911 | `manualMinutes:15` | the «By-hand counterfactual» field («15 combined person-minutes per story if the board were kept by hand …») |
| `ci` | 1918–1919 | `manualMinutes:45` | its «By-hand counterfactual» field |
| `staging-deploy` | 1920–1921 | `manualMinutes:15` | its «By-hand counterfactual» field |
| `prod-deploy` | 1928–1930 | `manualMinutes:90` | its «By-hand counterfactual» field (`perIteration:0.5`, `toolKind`, `riskMarks` stay) |
| `alerting` | 1931–1932 | `manualMinutes:120` | its «By-hand counterfactual» field (`perIteration:1`, `toolKind` stay) |

**Helper:** `toolFields(note, counterfactual)` (1892) becomes `toolFields(note)` returning
`[ { label:"Connector / note", value: note } ]`; drop the second argument at all five call sites.
The «Connector / note» values are unchanged.

**Unchanged:** all twelve gate steps' `manualMinutes` (40, 45, 180, 15, 960, 45, 90, 240, 45, 60, 90,
90), every `people`/`perIteration`/`offFlow`/`riskMarks`/`stage`, the 14 conns, the id, name,
purpose, process, level, iteration, runs (12), rate (72), currency, `subscriptions: []`. Design
€23,040.00/sprint before and after. No migration of stored copies (§5.3).
