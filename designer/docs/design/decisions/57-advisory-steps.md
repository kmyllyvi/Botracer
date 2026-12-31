# 57 — Advisory steps: in the flow, but nothing waits for them

> Owner: hal · Status: **decided (Kimmo, 2026-10-01).** All four questions in §9 answered as
> recommended; answers recorded in place. Nothing is built yet. · Date: 2026-10-01
> Builds: `data`, **after** `belle`'s card and wording pass (§7). The card control needs a `ux/`
> spec first.
> **Amends [decision 41](41-level-definitions.md) §3.1:** a checkpoint now excludes `advisory`
> steps as well as off-flow ones (E3). A pointer is recorded at the top of 41.
> Wording: `belle` owns every final string. Quoted sentences here are *claim specifications*.
> Trigger: `product/parking-lot.md` → "Modeling gaps surfaced by a
> model-authored trial document (2026-09-30)" → gap 2. Sibling: [decision 56](56-assumed-figures.md)
> (gap 1). **Two decisions, not one**: 56 §8.1 argues it.
>
> Reads: [29](29-off-flow-steps.md) (the whole shape: §1 field, §1.5 never inferred, §2.1 the
> waiting test, §3.1 one predicate in `computeHandoffsPickups`, §3.3 structural flags, §6 contract) ·
> [41](41-level-definitions.md) §3.1 (checkpoint and approval) · [33](33-variant-lineage-and-comparison.md)
> §2.1 (structure counts carry no colour) · [47](47-flow-axis-and-structural-bottlenecks.md) §3 (fan-in,
> waits) · [51](51-cycles-as-rework-shipped.md) (back-edges) · [52](52-oversight-before-the-effect.md)/
> [55](55-oversight-before-the-effect-shipped.md) (oversight: only `gate`/`augmented` are a person).
> Checked against `index.html` 2026-10-01: `isOffFlow()`/`isCheckpoint()` (5323–5328),
> `computeHandoffsPickups()` (5376), `flagsFor()` (5450), `flowEdges()`/`longestChainMembership()`/
> `flowFanIn()`/`classifyFlowStep()` (6337–6444), `flowFindingsHtml()` (6451), `renderCompare()`'s
> "Who's in this process" band (7181–7192), `validatePipeline` (the `offFlow` branch, 2466–2477; the
> `conns` rebuild to bare `{from, to}`, 2693–2702), `DOC_LEGEND.level`/`.fields`. Trial document:
> `pipelines/06-trial-a-vibe-coded-baseline.remapped.json`.

---

## Finding

The canvas has one relationship, "then this", and decision 29 added one way to say "not in the
sequence at all". There's nothing in between. A check that **runs on every pass but holds nothing
up** has no honest shape. The trial document has two, and it had to fake both:

- *"Claude reviews the code — advisory, never blocks"* (augmented) is wired **in series**:
  `eyeball → claude-review → push-main`, plus a bypass `eyeball → push-main`. The series edge
  claims the push waits for the review. The author's own reasoning says it doesn't.
- *"Aikido scans the commit"* (tool) is wired as a **rework back-edge**, `aikido → frame-prompt`,
  "findings reach the builder only if read". That isn't true of every pass. It also raises
  `frame-prompt`'s fan-in from 2 to 3, which is `FLOW_FANIN_BOTTLENECK`: **Aikido's workaround
  alone qualifies the prompt step as a Bottleneck by fan-in.**

The parking lot names the other two dead ends. As a side branch with no edge out, it fires the
`dead-end` flag. Marked `offFlow`, it claims its own clock, which is false, and loses its real
incoming handoff.

**This decision adds one optional boolean per step, one line in `computeHandoffsPickups`, one flag
suppression, one change to `isCheckpoint`, and one Compare row.** No cost, no touchpoint, no
oversight test changes. `format` stays `gate-and-ledger/v3` (§5.4).

---

## 1. Options weighed

| | Option | Verdict | Why |
|---|---|---|---|
| A | **A finding over existing data**: infer "advisory" from shape (a dead-end side branch off a check, or a step whose only out-edge is a back-edge) | **Rejected** | It's decision 29 §1.5's prohibited inference, exactly. A check hung off the flow and a step someone forgot to wire are the same drawing. Inferring the first deletes the `dead-end` warning that catches the second. No finding over today's data can tell them apart, because the fact isn't in the data. |
| B | Reuse `offFlow` | Rejected | False on its own test (29 §2.1): the scanner *does* wait for upstream, because it runs because of the push. It also drops the real `push → scanner` handoff and suppresses `orphan`. |
| C | Reuse a rework back-edge (the trial's Aikido drawing) | Rejected | It asserts a loop on every pass, adds a handoff, a pickup and fan-in to the target, and moves a Flow classification (above). Legal when findings really do re-enter as new work. Wrong as the default shape of "advisory". |
| D | **Per-edge property** (`conns[i].advisory: true`) | Rejected for crawl, and the strongest alternative | It's the most precise, since "blocks" is a relationship between a check and a particular next step (a scanner that blocks deploy but only comments on merge). But `conns` is rebuilt to a bare `{from, to}` (2701), so **every build, including today's, drops it silently, with no warning**. It would be the contract's first per-edge metadata, which 29 §1.3/§3.2 and 16 refused for crawl. It also needs edge ids, an edge render state and an edge write surface. And it can't fix the side-branch case, which has no out-edge to mark. Walk. |
| E | **Per-step marker, `config.advisory: true`** | **Chosen** (Kimmo, 2026-10-01) | It's the shape of `offFlow`, which shipped and works. One boolean, the same type set, the same validation branch, the same "one predicate, read in a few places" engine change (29 §3.1). |
| F | A new node type ("check") | Rejected | A seventh type is a palette, render, cost, legend and every-reader change, for a property that is orthogonal to who does the step (an agent, a tool or a person can each advise). |

---

## 2. What "advisory" means

### 2.1 Definition, built from decision 29's test

29 §2.1 asks two questions: *does this step wait for something upstream?* and *does anything
downstream wait for this step's result?* Off-flow is **no / no**. The gap is the case in between:

> **Advisory: yes / no.** The step runs because the work reaches it, every time it happens, but
> nothing downstream waits for its verdict. The work moves on whether the step passes, fails, or
> is never read.

| | Waits for upstream? | Anything waits for it? | Field |
|---|---|---|---|
| In the flow (default) | yes | yes | none |
| **Advisory** | **yes** | **no** | `advisory: true` |
| Off flow | no | no | `offFlow: true` |

That is the whole argument for a step marker over the alternatives. It completes a test the
contract already uses, with no new concept.

### 2.2 Worked judgements

| Step | Verdict | Why |
|---|---|---|
| Trial: Claude code review, "advisory, never blocks" | **advisory** | runs on the change, push doesn't wait |
| Trial: Aikido scan, "no branch protection recorded" | **advisory** (as the author assumed) | runs on every commit, Vercel deploys anyway. If branch protection is on, it's in the flow. That's a fact for the client, not the tool |
| A required PR review (merge blocked until approved) | in the flow | the merge waits |
| CI that fails the build | in the flow | the deploy waits |
| Alerting that pages on-call (29 §2.2) | in the flow | triage waits for it |
| A weekly cost digest | off flow | its own clock |
| A run-level issue report (41 §3.1) | **not automatically either** | it's reached only when an agent finds a problem. Whether anything then waits for the person is the author's call. Nothing here re-types issue reports |

### 2.3 Never inferred

**Binding, copying 29 §1.5.** `advisory` may not be set, suggested or defaulted from connection
count, dead-end shape, type, stage, title ("advisory" in the title included), `fields` text,
`reasoning`, `riskMarks`, `mustStayHuman` or level. The author sets it, or the step is read as in
the flow. **Absent means "the flow waits for it"**, which is how every existing document already
computes (29 §1.5's corollary, for the same reason).

### 2.4 The drawing convention it enables

An advisory step is drawn **as a side branch**: an edge in from the step whose work it checks, and
**no edge out**. Its result goes to whoever reads it, and that isn't a step anything waits on. An
edge out stays legal, for example when findings genuinely re-enter as new work (a back-edge to
intake). The marker never deletes an edge and the tool never offers to (29 §6.5).

This convention is also what keeps decision 52/55's oversight test undisturbed (§3.3).

---

## 3. Exactly how the engine changes

### 3.1 One predicate, four readers

```
isAdvisory(n) := n && n.config && n.config.advisory === true
```

| # | Reader | Change | Why |
|---|---|---|---|
| E1 | `computeHandoffsPickups` | an edge **into** an advisory step is **not a pickup**. Handoffs are unchanged | a pickup is pipeline-analysis §2.2's structural stand-in for "the run stops and waits". For an advisory step the run doesn't stop. The work still changes hands, so the handoff stays. As in 29 §3.1, emptying `pickupsInByNode` for that node moves the `waits` flag, the Flow chain's "stops for a person" count and `classifyFlowStep`'s `hasPickup` **with no further edit** |
| E2 | `flagsFor` | `dead-end` suppressed when `isAdvisory(n)`. **`orphan` is not suppressed** | §2.4's side branch has no edge out, and that is the marked fact, not a defect. An advisory step still waits for upstream, so "nothing starts it" stays a real complaint |
| E3 | `isCheckpoint` | becomes `isHumanType && !isOffFlow && !isAdvisory` (**amends 41 §3.1**, Kimmo 2026-10-01) | 41 §3.1 excludes off-flow steps from checkpoints *"because nothing in the flow waits on them"*. That is word for word the advisory definition. An approval (41: "a checkpoint every item passes") that can't stop the item isn't an approval. Moves Compare's "Checkpoints (in the flow)" row and 41's ordering test, and **nothing else** |
| E4 | Compare | one new row, **"Advisory steps"**, counting work steps with the marker (any type), next to "Off-flow steps". No colour (33 §2.1) | a falling checkpoint count must be explainable on the same screen. "The review became advisory" and "the review was removed" are different designs. This is also where "gates vs advises" shows up for `tool`/`agent` checks, which never were checkpoints |

Plus one display line: the Flow findings restate the advisory count in words, the way they already
restate off-flow (*"N steps advise and hold nothing up"*, `belle`'s wording). It's not a finding.

### 3.2 What the marker does NOT change

| | Unchanged? | Note |
|---|---|---|
| Every cost formula, seats, breakeven, categories, levers, ledger | **yes** | an advisory review costs what it costs |
| **Human touchpoints** | **yes** | a person reading an advisory review is a person in the process (29 §4's argument) |
| **Handoffs** | **yes** | the work is handed to the check |
| Fan-in, `flowEdges()`, back-edges (51), `rankNodes`, chain membership | **yes** | structural reads over drawn edges. In the side-branch drawing the advisory step adds no fan-in to anything |
| **`personBeforeState`, `firstUncheckedOutput`, `oversightFails` (52/55)** | **yes** | §3.3 |
| `reachesOutputUnchecked` (Cost's agent flag) | **yes** | |
| `offFlow`, `mustStayHuman`, `riskMarks`, `toolKind`, Tool board | **yes** | orthogonal axes; none sets or suggests another |

### 3.3 Decision 52/55's oversight test is not touched, and why that holds

Only `gate`/`augmented` count as a person, advisory or not, and this decision adds no exception
(Kimmo, 2026-10-01, §9 Q3). In the §2.4 drawing that's also the honest answer, with no special
case: a side-branch check with no edge out lies on **no path** to any marked step or output. So it
can never be the "earlier" person for a run-time mark, or the person "before an output" for
`customer-facing`. The test simply doesn't meet it.

If an author keeps an advisory `gate`/`augmented` **in series**, the oversight walk will count it as
a person before what follows. That's the existing reading of a person on the path, and 52 §6
already bars the wording from claiming the person *checked* or *approved* anything. **Kept as is
for now; the sharpest remaining objection (§8.1).**

### 3.4 The trial, before and after

Marking `claude-review` and `aikido` advisory and redrawing both as side branches (deleting
`claude-review → push-main` and `aikido → frame-prompt`). These counts are worked by hand from the
shipped rules; `data` confirms them before building (§5.5 AC 4). The absolute handoff/pickup
figures are inflated by role-string differences for what is one person (BL-014e territory); the
deltas are what this decision moves.

| Figure | Today | Redrawn, **no** marker | Redrawn **and** marked |
|---|---|---|---|
| Handoffs | 12 | 10 | **10** |
| Pickups | 12 | 10 | **9** (the `eyeball → claude-review` pickup goes, E1) |
| `frame-prompt` fan-in | 3 (Bottleneck by fan-in alone) | 2 | **2** |
| `push-main` fan-in | 2 | 1 | **1** |
| `dead-end` flags | 0 | **2** (the two checks) | **0** (E2) |
| Checkpoints (in the flow) | 7 | 7 | **6** (E3) |
| Advisory steps (Compare) | — | — | **2** |
| Human touchpoints | 8 | 8 | **8** |
| Design cost | unchanged throughout | | |
| Oversight: migration | before it: both · before an output: yes | same | **same** |
| Oversight: Vercel deploy (customer-facing) | C1 | C1 | **C1** |

The middle column is why the marker is needed: redrawing honestly *without* it trades two false
edges for two false warnings, which is decision 29's "6 phantom handoffs for 10 phantom findings"
trade again.

`frame-prompt` probably stays Bottleneck through `classifyFlowStep`'s second rule (on the chain,
picked up, fan-in 2). Whether it does depends on 51's DFS order on this document, which 52 §4
already flagged. I don't claim a classification change, only that the fan-in no longer reaches the
threshold by an invented edge.

---

## 4. Across levels: why this belongs in Compare

"Gates vs advises" is a design choice that moves between variants of one process:

- **baseline → crawl:** the advisory Claude review becomes a required review (merge blocked).
  Checkpoints +1, Advisory −1.
- **walk:** a human approval is demoted to an advisory read, kept for learning, not for blocking.
  Checkpoints −1, Advisory +1, touchpoints unchanged. **Without the marker this is invisible**:
  the drawing would be unchanged, or the step deleted, which reads as a removal.
- **run:** the Aikido scan becomes blocking (branch protection). Advisory −1 and checkpoints
  unchanged, since it's a tool. Only the Advisory row shows it.

41's ordering test (`approvals(crawl) > approvals(walk) > approvals(run)`) now reads approvals
honestly. A walk can't keep its approval count up with checks that block nothing.

---

## 5. The document contract

### 5.1 The field

| | |
|---|---|
| Key | `config.advisory` (wire name confirmed, Kimmo 2026-10-01) |
| Type | boolean, only `true` ever written; clearing deletes the key |
| Applies to | `agent`, `augmented`, `tool`, `gate` |
| Default | absent = the flow waits for this step |
| Enters a money formula | no |
| Enters a structural claim | yes: pickups, the `waits`/`dead-end` flags, checkpoints (§3.1) |

### 5.2 `validatePipeline`

Copy the `offFlow` branch (2466–2477). Nothing here ever rejects a document.

| Input | Behaviour | Warning (claim; `belle` words it) |
|---|---|---|
| absent / `null` / `false` | absent | silent |
| `true` on agent/augmented/tool/gate | stored | none |
| `true` on trigger/output | dropped | "`advisory` only applies to agent, augmented, tool and gate steps." |
| non-boolean | dropped | "`advisory` must be true or false." |
| `true` together with `offFlow: true` | **`advisory` dropped**, `offFlow` kept | "this step is off the flow, so nothing waits for it already. `advisory` adds nothing." |

**Deliberately not warned about** (29 §6.2's reasoning): an advisory step that still has an edge
out (legal, §2.4), an advisory step on the only path to an output (legal and odd, but a warning
would be the tool guessing), and an unmarked dead-end side branch (that's what the `dead-end`
finding is for).

### 5.3 `DOC_LEGEND`

- `fields` gains (claim spec): *"config.advisory (optional; agent, augmented, tool and gate steps)
  records that this step runs in the flow, every time the work reaches it, but nothing downstream
  waits for its result: a review that comments but can't stop a merge, a scan that doesn't block a
  deploy. Draw it as a branch off the step it checks, with no connection out. It changes no cost,
  no touchpoint and no handoff. The analysis stops counting the run as stopping there, doesn't
  report it as a dead end, and doesn't count it as a checkpoint. Never inferred from a step having
  no connection out. Only true counts."*
- `level`'s checkpoint sentence changes from *"A checkpoint is a gate or augmented step without
  config.offFlow"* to *"… without config.offFlow or config.advisory"*.
- The in-file readme's "Levels" terms paragraph gets the same edit. One procedure line: *"A check
  that runs every time but stops nothing is `advisory: true`, drawn as a branch with no
  connection out. Not `offFlow`, and not a loop back."*

### 5.4 `format` stays `gate-and-ledger/v3`

Against 08 §1.2, as 29 §6.4 did: (1) no existing field's meaning changes. `conns` still means
"then this", and one reader consults a second field, as with `offFlow`. (2) Absent is unambiguous:
the flow waits, which is how everything computes today. (3) No money formula, so an old build
prices identically. **The downgrade gap, stated like 29 §6.4's:** an old build drops the key, so
the side-branch checks get `dead-end` flags back, count as checkpoints, and their pickup returns.
The structure is wrong in the safe direction (claims *more* blocking), and no figure moves. Accept.

### 5.5 Acceptance criteria (for `data`)

1. `validatePipeline` copies `config.advisory` per §5.2, every row covered by a fixture; only `true`
   is ever exported.
2. The trial document, marked and redrawn per §3.4, imports with **no** warnings. The Scrum seed is
   byte-identical before and after.
3. E1–E4 behave as §3.1 states, and nothing in §3.2's table moves on either document:
   `pipelineTotalsOf()`, every category and lever, the ledger, touchpoints, handoffs, fan-in, chain
   membership and every oversight result (`personBeforeState`, `firstUncheckedOutput`,
   `oversightFails`).
4. The §3.4 table's three columns reproduce exactly. If any figure differs, the table is corrected
   here before building, not the rule.
5. An advisory step with no edge in still raises `orphan`. An unmarked step with no edge out still
   raises `dead-end`.
6. No count introduced here (Advisory steps, the changed Checkpoints figure) carries colour in
   Compare.
7. `DOC_LEGEND.level` and the readme's terms paragraph carry the amended checkpoint definition
   (§5.3), matching 41's amendment note.

---

## 6. What this decision does NOT do

- **Infer advisory** from anything (§2.3).
- **Add per-edge metadata.** `conns` stays `{from, to}`. A check that blocks one thing and advises
  another is **two steps**, for example "Aikido blocks deploy on leaked secrets" in series and
  "Aikido comments on code issues" as an advisory branch. That's 29 §3.2's escape, and here it
  reads as two real policies.
- **Touch the oversight tests** (52/55), touchpoints, handoffs, fan-in, cost, categories or levers.
- **Price a skipped check** or model how often the advice is ignored.
- **Re-type issue-report branches** or change 41's definition of one.
- **Add a "blocking" or "required" marker.** Absent already means the flow waits.
- **Colour anything** in Compare (33 §2.1).
- **Fix the Compare "Checkpoints" caption bug** (§7). That's a separate item, tracked on its own.

---

## 7. Brief for `belle` (needed before `data` builds)

**The one constraint:** an advisory step must read as **deliberately not holding anything up**,
and must be distinguishable at a glance from (a) a step someone forgot to wire onward, and (b) an
off-flow step. Both look like a card with no line out. If a viewer can't tell them apart, the field
has bought nothing.

- **Card control (needs a `ux/` spec).** Both shells (decision 17). Write surface on the expanded
  card only, discrete toggle path (push undo → `renderNodes()` → `persist()`). It probably sits
  beside the off-flow toggle, since they answer the two halves of one question (§2.1). You may find
  one control with three states (in the flow / advisory / off flow) reads better than two booleans.
  **That's a UI choice over two wire fields, and it's welcome.** It would also stop the toggle count
  on a gate card growing again (29 §8.8).
- Words to avoid: "optional", "skippable", "non-blocking gate" (it's not a gate), "ignored",
  "dead end", "unlinked".
- Strings: the legend sentence, the checkpoint sentence, the Flow restatement line, the Compare row
  label and an amended caption under "Checkpoints (in the flow)" that adds advisory steps.

**Separate item, not part of this decision:** the shipped caption under "Checkpoints (in the
flow)" (7187) says *"issue-report branches aren't counted here"*. `isCheckpoint()` does count
them, and 41 §3 itself says Compare can't separate them. The caption overclaims today, independent
of 57. It needs its own wording fix (`belle` → `data`), and should be tracked as its own backlog
item. If both land together, the one caption should state both facts correctly.

---

## 8. Challenge

1. **"An advisory person kept in series still counts as oversight."** This is the sharpest
   objection, and it stands. A reviewer who can't stop a migration is "a person before it" to
   decision 52. Kimmo chose (2026-10-01) to keep 52 untouched for now. The §2.4 drawing avoids the
   case without a rule, but nothing *enforces* the drawing. The follow-up, "an advisory
   `gate`/`augmented` doesn't count as a person for run-time marks", is one clause in
   `personBeforeState`. Revisit if a document draws an advisory check in series in front of a
   marked step.
2. **"It's really a property of an edge, and you've put it on a node again."** True, and conceded
   in §1 D. Same defence as 29 §8.4: a real second edge kind is a `conns` schema change, a render
   concept and an edge write surface. The node marker is deletable in one migration if edges ever
   get kinds. The split-into-two-steps escape (§6) is honest, but at 4pm it's annoying.
3. **"E3 moves a shipped Compare figure."** It can't on any existing document, because nothing has
   the marker yet. It does mean `isCheckpoint` stops being "human type, not off-flow", which ux/17
   P1 and 41 §3.1 define. Kimmo accepted the amendment (2026-10-01); 41 carries the pointer.
4. **"Authors will mark things advisory to look leaner."** As 29 §8.3 conceded: a boolean that
   lowers a count will get set to lower the count. E4 is the guard. The Advisory row sits next to
   Checkpoints, so a drop in one shows up as a rise in the other.
5. **"E1 makes pickups mean two things."** Before: "work lands on a person". After: "work lands on
   a person and the run stops for it". pipeline-analysis §2.2 already defines pickups as the second
   one, so E1 makes the count match its own definition. A reader who counted "people who pick
   something up" loses the advisory reviewer from the pickup count, but keeps them in touchpoints.
6. **"A side-branch dead end can still tie the longest chain."** Yes, when the check hangs off the
   step right before an output. Then the chain list may name it. It won't count as a stop (E1), so
   no claim is wrong, but the list is slightly odd. Not fixed: excluding advisory steps from chain
   membership would be a fifth reader for a cosmetic case.
7. **"Is this needed during crawl at all?"** One trial document, two steps. But both workarounds
   produced wrong structural figures, one of them a Bottleneck threshold, and "gates vs advises"
   is exactly what a crawl → walk → run comparison is for. The shape is the smallest that
   `offFlow` already proved.

---

## 9. Decided (Kimmo, 2026-10-01)

All four answered as recommended, relayed by the coordinator.

1. **Accept the marker (E) now, or wait for a second document?** **Accept now.**
2. **E3: does an advisory `gate`/`augmented` leave the checkpoint count?** **Yes.** This amends
   decision 41 §3.1's definition of a checkpoint; 41 carries a dated pointer here.
3. **Decision 52 follow-up:** should an advisory person stop counting as "a person before it"?
   **Not now.** An advisory `gate`/`augmented` still counts as a person under 52/55. Recorded in
   §3.3 and §8.1 so it isn't rediscovered.
4. **Name:** **`advisory`.** Final wire name.

The Compare "Checkpoints" caption bug (§7) was never one of these questions and stays a separate
item.

---

## 10. Docs to reconcile when built (not edited here unless noted)

- `AGENTS.md`: Node types (`config.advisory`, never inferred, the three-row table in §2.1),
  Export/Import (the branch and its warnings, no bump), Analysis view (E1/E2, the Flow line),
  Compare view (E3, E4, the caption).
- Decision 41: **amendment pointer added 2026-10-01** (header and §3.1). `DOC_LEGEND.level` and the
  readme's terms paragraph change when `data` builds (§5.3).
- `product/pipeline-analysis.md` §2.2 (pickups), §2.5 (`dead-end`).
- In-file readme: the procedure line and the terms paragraph. `product/ai-brief.md` and
  `critique-brief.md`: tell a model the §2.1 test, and that an advisory check is a branch, not a
  loop back.
- `backlog.md`: a BL-014 child pointing here, plus a separate item for the caption bug (I can't
  write outside `docs/design/`; paste-ready text was handed to the coordinator 2026-10-01).
- `product/parking-lot.md`: gap 2 points here. Gap 3 ("deliberate absences") is unaffected.

*Design artifact. It authorizes `data` to build the scope above once `belle`'s pass (§7) is done.
It authorizes no change beyond that scope.*
