# 29 — Off-flow steps: cadence that recurs but does not sequence

> Owner: hal · Status: **binding design decision, nothing shipped** · Date: 2026-09-17
> Builds: `data`, **after** `belle` settles the canvas treatment (§7) and Kimmo answers §9.
> Wording: `belle` owns every final string. Every quoted sentence here is a *claim specification*.
> Trigger: `backlog.md` → BL-007 → B3,
> decided by Kimmo 2026-09-17 as **an explicit off-flow marker, never inferred from connection
> count**. This is the last remaining blocker on BL-007a.
>
> Reads: [`decisions/26-risk-marks-per-step.md`](26-risk-marks-per-step.md) §1/§4 (the field shape
> and validation this one copies) · [`decisions/11-canvas-stage-bands.md`](11-canvas-stage-bands.md)
> §2 (`config.stage`, the additive-field/no-bump precedent) ·
> [`decisions/16-iterations.md`](16-iterations.md) §1.5, §4.4 (the scoped format exception; "counts
> are not structure") · [`decisions/22-baseline-documents-and-honest-categories.md`](22-baseline-documents-and-honest-categories.md)
> §4.1 (never synthesise a claim the arithmetic cannot support) ·
> [`product/pipeline-analysis.md`](../product/pipeline-analysis.md) §2.2 (handoffs/pickups), §2.5
> (structural flags) · [`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)
> §6.2 (the document with the bug; the worked fix is §5 below).
> Checked against `index.html` 2026-09-17: `computeHandoffsPickups` (4250–4277), `flagsFor`
> (4322–4348), `reachesOutputUnchecked` (4350–), `isWorkType`/`isHumanType`/`roleOf` (4221–4235),
> the header stats (4505–4529), the Tier-7 findings sentence (4878–4890), `autoLayout`/`rankNodes`
> (1535–1598), `validatePipeline` config rebuild (1915–2050), `DOC_LEGEND.fields` (2169),
> `scrumBaselinePipeline` (1418–1514).

---

## Finding

The canvas has exactly one relationship: a directed edge meaning **"then this."** A daily standup
recurs on a clock and hands work to nobody. Those two facts cannot both be expressed, so the Scrum
baseline's author wired the ceremonies into the spine and the Analysis view counted the wires:

> **Handoffs read 14 and Pickups read 12 on the shipped Scrum baseline. The true figures are 9 and
> 7.** Seven of the fourteen handoffs and six of the twelve pickups describe an event that does not
> happen.

That is a 56% overstatement of handoffs on the one document BL-007a is measured against, and
"surviving handoffs" is one of the two things BL-007a exists to compare. The other, cost, is
untouched by this — **every money figure on that document is correct**. This is a structural claim
that is wrong, not an arithmetic one.

**This decision adds one optional boolean `config` field, one `legend` entry, and one predicate
that four existing flow claims read.** It changes no cost, no touchpoint count, no category, no
threshold, no ledger bar, no layout. `format` stays `gate-and-ledger/v3` (§6.4).

**Where I push back on the brief, up front** (argued in §8): the backlog describes the fix as
"Handoffs/Pickups skip marked nodes." That is two of the *five* places the flow graph is read as a
claim. The `dead-end` and `orphan` structural flags are the same claim in sentence form — leaving
them alone would trade 6 phantom handoffs for **10 phantom findings** on the same document, which
is a worse bug in a more visible place. §3.3 folds them in, and argues why that is the same axis
rather than scope creep. §5 also finds that the design doc's own count of invented edges (six) was
an **undercount** — there are eight.

---

## 1. The field

### 1.1 Shape

| | |
|---|---|
| Key | `config.offFlow` |
| Type | boolean |
| Stored / exported | only when `true`. `false` is written as **absence**, never `"offFlow": false` |
| Applies to | `agent`, `augmented`, `tool`, `gate` — **not** `trigger`, **not** `output` (§1.4) |
| Default | **absent**, meaning "in the flow". Never inferred from connection count, type, stage, `perIteration` or title (§1.5) |
| Enters a money formula | **no.** Zero effect on cost, baseline, savings, seats, breakeven, touchpoints, categories, levers, ledger bars (§4) |
| Enters a structural claim | **yes** — handoffs, pickups, and the `waits` / `dead-end` / `orphan` flags (§3). This is the only field of its kind so far, and it is the point of it |
| Why | it records a **decision** about what an edge on this node would mean, not an effort estimate |
| Undo | yes — a discrete toggle, same path as `mustStayHuman` (push undo → `renderNodes()` → `persist()`) |

### 1.2 Why `offFlow` and not `cadence`

The brief asks whether "cadence" is the better frame, given the vocabulary `AGENTS.md` already
uses. It reads better in prose and is the wrong wire name. Four reasons, in order of weight:

1. **`cadence` is already taken, by the frequency axis.** `iteration`, `runs`, `perIteration` and
   `people` are the cadence machinery, and decision 16 uses the word throughout — the Scrum seed
   literally has a *"Cadence note"* field on every gate. A boolean called `cadence` sitting beside
   `perIteration: 10` invites exactly one misreading: that it changes how often the step runs. It
   does not, and §4 has to spend a paragraph saying so. `offFlow` cannot be misread that way.
2. **A field should be named after the axis it acts on, not the reason the author reached for it.**
   Every consumer of this field is a *flow-graph* claim: handoffs, pickups, "the run stops here",
   "nothing starts this", "nothing downstream receives this". `offFlow: true` tells a reader with
   no UI precisely which claims stop being made. `cadence: true` tells them nothing about that and
   would leave a future maintainer guessing whether it belongs in `stepCount()`.
3. **"Cadence" would be a value, not a flag.** `cadence: true` is not a sentence. If the key were
   `cadence`, the natural shape is `cadence: "daily"` — a schedule string, which is a second
   frequency model competing with `perIteration`, and is walk machinery nobody asked for (§8.5).
4. **Not every off-flow step is a ceremony on a calendar.** A nightly dependency-bump bot and a
   weekly cost digest are off-flow and their cadence is incidental; what they have in common is
   that *nothing waits for them*. §2's test is about waiting, not about clocks.

Rejected alternatives: `outOfFlow` (same meaning, clumsier), `standalone` / `island` (describes the
drawing, not the claim), `recurring` (asserts a frequency fact the field does not carry),
`notInFlow` (negated-negative reads badly in `if (!n.config.notInFlow)`).

`offFlow` is also the backlog's own placeholder, so choosing it costs nobody a re-read. It matches
the file's camelCase config keys (`manualMinutes`, `mustStayHuman`, `perIteration`, `riskMarks`).

### 1.3 A plain boolean is enough — the reason field already exists

Considered and rejected: `offFlow: { reason: "…" }`, or a companion `offFlowReason`. Decision 26
§2.5 already settled this shape of question for `riskMarks`: **the mark records *what*,
`config.reasoning` records *why*.** `reasoning` exists on every node, is already surfaced in the
Analysis findings, and already carries the "no reasoning recorded" nudge (`flagsFor`, 4338). An
off-flow marker with a close judgement — §2's borderline cases — belongs there, in the same field
an author already uses to defend a `mustStayHuman`.

A richer shape was considered on one specific ground and rejected on §3.2's argument: *per-edge*
exclusion (`offFlow: ["e3", "e7"]`, or a flag on the connection rather than the node) would let a
node keep one real handoff while disowning two invented ones. That is per-edge metadata, which is
the neighbour of the per-edge frequency BL-006 explicitly deferred, and `conns` is today a bare
`{from, to}` with no id and no config. **Refused for crawl.** The node-level escape hatch is in
§3.2: if a step has both real handoffs and cadence edges, it is two steps.

### 1.4 Which node types — `agent`, `augmented`, `tool`, `gate` only

The same four priced work-step types as `riskMarks` and `perIteration`. One type set, one
precedent, and `data` copies the `perIteration` validation branch verbatim.

**Yes, a `tool` or an `agent` can legitimately be off-flow, and scoping this to human steps would
have been the tempting wrong answer.** The three named examples (standup, retro, planning) are all
gates, which makes "ceremonies are a people thing" look true. It is not:

- a nightly dependency-bump bot that opens PRs nobody is waiting for;
- a weekly cost/usage digest posted to a channel;
- a scheduled backup or index rebuild;
- a monthly agent that summarises the backlog for a stakeholder mail.

Each recurs on its own clock, each costs money, none sequences anything. Restricting the marker to
`gate`/`augmented` would force those back into the invented-edge workaround this decision exists to
remove — and would do it silently, since a `tool` with no connections looks exactly like a wiring
mistake.

**`trigger` and `output` are excluded, and here the exclusion has teeth** (unlike `riskMarks`,
where it was mostly definitional):

- A `trigger` is *defined* as "what starts a run". "A start that starts nothing" is not a step the
  vocabulary can hold. Worse, it would have a real and surprising effect: `computeHandoffsPickups`
  counts `trigger → human` as a **pickup** (4268), so marking a trigger off-flow would silently
  delete pickups from the count — a behavioural change on a boundary that has no other flow role.
- The right way to model a clock is the opposite of marking it: draw a **`trigger`** ("Daily,
  09:00") and wire it into the off-flow step. The trigger stays unmarked, the step stays marked,
  the edge is excluded by §3.1's rule because *one* endpoint is enough. That reads better on the
  canvas than an island and asserts nothing false. This is the migration path for an author who
  hates floating cards, and it costs no new machinery.
- An `output` is what the workflow hands off. A step whose result nobody receives is not an output;
  it is an off-flow work step, and it can say so.

**The known cost, stated so it can be reversed:** widening the set later is additive and free;
narrowing it would silently drop a flag authors had set. The conservative direction is the correct
one even if the call is wrong. §9 item 2.

### 1.5 The tool never infers it — and "it has no connections" is the inference to refuse

Kimmo's decision already states this and I am hardening it into a prohibition, because the
shortcut here is *more* tempting than it was for `riskMarks`: the tool can see the connection
count, and a zero-connection node looks like an answer.

> **Binding.** `offFlow` may not be set, pre-selected, suggested or defaulted by the tool from
> connection count, node type, `config.stage`, `config.perIteration`, title text, position on the
> canvas, or a model call. The author sets it by hand, or the step is in the flow.

The reason is the whole reason Kimmo rejected inference: **a node with no connections is ambiguous
between two states that need opposite responses.** "I meant this; it runs on its own clock" and "I
dragged this out and forgot to wire it up" are the same drawing. The Analysis view's `orphan` and
`dead-end` flags exist *precisely* to catch the second one, and inferring `offFlow` from zero
connections would delete the only warning that catches the mistake — replacing a loud, correct
complaint with silent, confident wrongness. That is a strictly worse trade than the bug we are
fixing.

**Corollary: absent means "in the flow", not "not stated".** This differs from `riskMarks`
(decision 26 §1.4), deliberately. Every edge on an unmarked node is a claim the document is already
making today; a third state ("the author hasn't said") would give the counters nothing to do with
it. The default has to be the one that keeps existing documents computing exactly as they do now.

---

## 2. What "off flow" means, and how an author judges it

### 2.1 The definition

> **Definition.** This step does not wait for an upstream step to finish, and no downstream step
> waits for its result. It happens because a clock, a calendar or an external event says so, and the
> work it touches would flow the same way if it were drawn nowhere at all.

> **The test, one question:** *Does anything downstream wait for this step's output — or does this
> step wait for something upstream to finish?* If the answer to both halves is no, it is off flow.

The test is about **waiting**, not about frequency and not about importance. A step can be
essential, expensive, and off flow — the standup is €1,440 a sprint and nothing waits for it.

### 2.2 Worked judgements, from the one real document (§5 has the full table)

| Step | Verdict | Why |
|---|---|---|
| Daily standup | **off flow** | nothing waits for the standup; the standup waits for nothing. A story's flow is identical on a day the team skips it |
| Sprint planning | **off flow** | see §8.1 — the sharpest objection in this doc, answered there |
| Sprint retrospective | **off flow** | its output is a team commitment, not an artifact any step consumes |
| Backlog refinement | **off flow** | improves future stories in general; no individual story run waits on a session |
| Sprint review / demo | **off flow** | a calendar event; the increment is in production either way |
| **Alerting and dashboards** | **in flow** | **borderline, and the useful one.** Its entire purpose is to page a human. On-call triage genuinely waits for it, so `alerting → support` is a real handoff and the node stays unmarked |
| Release go/no-go | **in flow** | the production promotion waits for the decision |
| Ticket board | **in flow** | it carries the story from the PO to a developer — that *is* the handoff |

### 2.3 Not this

- **"It happens on a schedule" is not the test.** A nightly batch job whose output the morning
  report consumes is on a schedule and is in the flow.
- **"It has a `perIteration` different from `runs`" is not the test.** On-call triage runs 6× a
  sprint on its own clock and is in the flow: an incident is a run, and it ends at the increment.
  This is the confusion §1.2 exists to prevent.
- **"It is a meeting" is not the test.** Release go/no-go is a meeting and is in the flow.
- **"Its edges are ugly" is not the test.** If something downstream waits, the edge is real, however
  awkward it looks.
- **"I don't know what to wire it to" is not the test** — and this is the one that will actually
  happen. Not knowing is a *reason to look again*, not a fact about the process. If the honest
  answer is "I haven't finished drawing this", leave it unmarked and let the `orphan` flag nag you.

### 2.4 Expected density, so the field can fail visibly

Expect **one in four to one in five** work steps to be off flow on a ceremony-heavy human process
(the Scrum baseline is 5 of 17, 29%, and it is an outlier by design — Scrum as written), and
**zero** on most automated pipelines. If a document marks more than half its steps off flow, the
author has drawn a list, not a process, and the handoff count is meaningless for a reason no field
can fix.

---

## 3. Exactly how the engine changes

### 3.1 The one predicate, and the edge rule

```
isOffFlow(n)   := n && n.config && n.config.offFlow === true
isFlowEdge(c)  := endpoints a,b both resolve && !isOffFlow(a) && !isOffFlow(b)
```

`computeHandoffsPickups` (4253–4277) changes in exactly one place: after the existing
`if (!a || !b) return;` guard, add `if (isOffFlow(a) || isOffFlow(b)) return;`. Everything below it
— the `isWorkType`/`isHumanType`/`roleOf` logic, the `trigger → human` pickup rule, the
`pickupsInByNode` map — is untouched. `pickupsInByNode` therefore loses those entries for free,
which is what makes the `waits` flag (3.3) correct with no second edit.

### 3.2 All of a marked node's edges are excluded, real or invented — and that is the design

The brief asks this precisely, so: **marking a node off-flow excludes every edge incident to it.**
There is no "this edge is real, that one isn't" at the edge level. Three reasons:

1. **The tool cannot tell the difference and must not guess.** The marker *is* the author's
   statement that edges on this node do not mean handoff. A tool that kept some of them would be
   inferring which ones — the thing §1.5 forbids.
2. **Per-edge exclusion needs per-edge metadata**, which `conns` does not have (bare `{from, to}`,
   no id) and which is the deferred per-edge-frequency neighbour. Walk machinery. §1.3.
3. **A node with both real handoffs and cadence edges is two steps.** If the sprint review both
   demos the increment (cadence) *and* is the point where the PO accepts the story (a real handoff
   the next step waits for), those are two claims and the document should carry two nodes. That
   also gets each its own minutes, count and ledger row — the same "model it properly and you get
   more, not less" escape decision 26 §1.3 used for boundaries.

**The honest consequence:** an author who needs one surviving handoff on a ceremony must leave it
unmarked and accept the phantom edges, or split the node. Named, not fixed. §9 item 3.

### 3.3 The three structural flags that are the same claim in sentence form

`flagsFor` (4322–4348) emits three flow-graph claims. All three must read the same predicate, or
the fix trades a wrong number for a wrong sentence:

| Flag | Today, on an off-flow node | After |
|---|---|---|
| `waits` — *"The run stops here until {role} picks it up."* | fires from `pickupsInByNode` | **gone automatically** (§3.1 emptied its source). No code change |
| `dead-end` — *"Nothing downstream receives {title}'s result."* | fires on any work node with no out-edge | **suppressed when `isOffFlow(n)`**. On a marked step this is not a defect; it is the marked fact restated as a complaint |
| `orphan` — *"Nothing starts {title}."* | fires on any non-trigger with no in-edge | **suppressed when `isOffFlow(n)`**, same argument |

This is not scope creep beyond the backlog's "Handoffs/Pickups skip marked nodes" — it is the same
axis, and leaving it out is measurably worse: on the fixed Scrum baseline the five marked
ceremonies would otherwise produce **10 new findings** (5 × dead-end + 5 × orphan), on a findings
list B4 already flags as too noisy. We would have removed 6 phantom handoffs and added 10 phantom
findings.

`unchecked-path` (`reachesOutputUnchecked`, 4350) is the fourth flow claim: *"this agent's work
reaches an output without a person seeing it."* It should traverse `isFlowEdge` edges only, for
consistency — an excluded edge cannot carry an unreviewed path any more than it can carry a
handoff. Cheapest correct implementation: pass the filtered edge list in. Note this is unreachable
on any document that exists today (no off-flow agents anywhere), so it is consistency work, not a
bug fix.

### 3.4 The two header stats and the one findings sentence

- **Header stats** (4505–4529): `handoffStat`/`pickupStat` read `proc.hp` and need no change — they
  print whatever §3.1 computes. Their **labels** ("Handoffs in the process graph" / "Pickups in the
  process graph") stay accurate: the graph is what is being counted, and the marked steps are
  declared not to be in it.
- **Tier-7 findings sentence** (4884–4886): *"The run stops for a person N times … and changes hands
  M times in {workNodes.length} steps."* The denominator is now misleading — it counts 17 steps
  against handoffs measured over 12. **Claim spec for `belle`:** when any work step is off flow,
  the sentence must name how many steps the counts were measured over, and say why the rest were
  excluded, in the author's own frame ("run on their own cadence"). It must not present a low
  handoff count as a good thing, and the degenerate case (every work step marked → "changes hands 0
  times") must not read as a compliment. Wording is hers.
- **Ledger / flow order:** `rankNodes` is untouched (§4). Off-flow nodes rank 0 and therefore sort
  to the top of their stage lane and the top of the ledger. That is an ordering, not a claim, and
  it is arguably the right picture (the lane's cadence step sits above the work it surrounds). If
  `belle` wants them visually grouped, that is a display grouping over unchanged rows.

---

## 4. What marking a node off flow does **not** change

The brief asks for this explicitly, and the answer is "everything except §3". Enumerated so a
future reader can check a build against it:

| | Unchanged? | Note |
|---|---|---|
| `nodeDesignCost()` / `nodeManualCost()` / `pipelineTotals()` | **yes** | a standup off the flow costs exactly what a standup in the flow costs |
| `config.manualMinutes`, `perIteration`, `people`, `humanShare` | **yes** | the marker is orthogonal to every one of them |
| Seats, `subscriptionSummary()`, breakeven | **yes** | |
| **Human touchpoints** (design and by-hand) | **yes** | argued below |
| The four Analysis categories, `COST_CONCENTRATION_SHARE`, `COST_LEVER_SHARE`, `GATE_MINUTES_GUARD` | **yes** | a marked step is still classified, still priced, still eligible for Cost concentration and for a lever |
| `leverFor()`, ghost bars, the priciest-node highlight and `#costCallout` | **yes** | |
| `autoLayout()` / Tidy / `rankNodes()` / stage bands / `config.stage` | **yes** | layout is spatial, not a claim |
| `mustStayHuman`, `riskMarks` | **yes** | three orthogonal axes; none may set or suggest another |

**Touchpoints deserve the argument, because it is the one that looks arguable.** A touchpoint is a
person in the process. Eight people are in the standup. The standup not *sequencing* anything does
not make them not there, and decision 16 §4.4 already fixed the principle: touchpoints are
structure, not frequency. So the fixed Scrum baseline still reports **12 human touchpoints** and
**9 handoffs**.

That gap is not a defect — it is the sentence BL-007a needs and could not previously say:

> **An off-flow step is a human touchpoint that is not a handoff.** A crawl/walk/run comparison that
> collapses those two into one number is measuring automation of *meetings* and automation of
> *waiting* as if they were the same saving. They are not: cutting a standup saves money; cutting a
> handoff saves elapsed time the tool cannot even see yet (B5 part 2, parked).

**Also unchanged: `isWorkType`.** An off-flow step is a work step everywhere the word appears —
ledger rows, category counts, `workNodes.length`, the manual baseline. Only the *edges* leave.

---

## 5. The Scrum baseline's fix, node by node

All node ids from `scrumBaselinePipeline()` (index.html 1432–1498) and the `.json` sibling of
[`02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md). 19 nodes, 19 edges
today.

### 5.1 The five nodes to mark

| id | Title | Type | €/sprint | Why off flow |
|---|---|---|---|---|
| `refinement` | Backlog refinement session | gate | 756 | improves the backlog in general; no story run waits for a session |
| `planning` | Sprint planning | gate | 1,728 | see §8.1 |
| `standup` | Daily standup | gate | 1,440 | nothing waits for it, it waits for nothing |
| `sprint-review` | Sprint review / demo | gate | 1,080 | calendar event; the increment ships either way |
| `retro` | Sprint retrospective | gate | 864 | output is a team commitment, not an artifact |

**Total marked: €5,868/sprint — 25.5% of the design cost, still fully priced, still 5 of the 12
touchpoints.** This is exactly §4's point in one figure: a quarter of the money leaves the flow
graph and none of it leaves the ledger.

Twelve work steps stay unmarked, including the two that look markable and are not: `alerting` (it
pages a human who waits for it) and `support` (an incident is a run that ends at the increment).

### 5.2 The edges to remove — there are eight, not six

The design doc §6.2 named six invented edges. It undercounted: it listed the edges invented to
*attach* the ceremonies, and missed the two that carry the sprint-end pair onward to the output.
Every edge below has at least one off-flow endpoint.

| # | Edge | In §6.2's list? | Was it a handoff? | A pickup? |
|---|---|---|---|---|
| 1 | `story-write → refinement` | yes | yes | yes |
| 2 | `refinement → planning` | yes | yes | yes |
| 3 | `planning → ticket-board` | yes | yes | no |
| 4 | `ticket-board → standup` | yes | yes | yes |
| 5 | `standup → implement` | yes | yes | yes |
| 6 | `prod-deploy → sprint-review` | yes | yes | yes |
| 7 | `sprint-review → retro` | **no — missed** | yes | yes |
| 8 | `retro → increment` | **no — missed** | no (output boundary) | no |

**Important, and easy to get backwards: deleting these eight edges changes none of the numbers in
§5.4.** Under §3.1 they are already excluded the moment the five nodes are marked. Removing them is
a **legibility** fix, not an arithmetic one — `AGENTS.md`'s "the document must be legible to a
reader with no access to the UI" is the whole reason to do it: an edge that asserts "the retro
produces the increment" is a false sentence in a file a model will read.

### 5.3 The three edges to add

Removing #1–#5 severs the real spine, so two genuine handoffs have to be drawn that the invented
chain was standing in for. These are not inventions — they are the sentences the ceremonies were
hiding:

| Edge | Why it is real |
|---|---|
| `story-write → ticket-board` | the PO's story lands on the board. The board is the artifact |
| `ticket-board → implement` | a developer pulls the story off the board. **This is the actual handoff** the chain `planning → ticket-board → standup → implement` was pretending to be |
| `prod-deploy → increment` | optional honesty: the promotion is what produces the increment. Today the only path to `increment` runs through on-call triage. Edges into an `output` count for neither handoffs nor pickups, so **this changes no figure** |

Final graph: **19 nodes, 14 edges** (19 − 8 + 3).

```
sprint-start → story-write → ticket-board → implement → review → ci → staging-deploy
  → qa-test → regression → release-gate → prod-deploy → alerting → support → increment
prod-deploy → increment
off flow, unconnected: refinement · planning · standup · sprint-review · retro
```

### 5.4 The recomputed counts, traced edge by edge

`roleOf` values: `implement` "Developer" vs `review` "A second developer" (differ → handoff);
`qa-test` "QA engineer" vs `regression` "QA engineer + one developer" (differ); `regression` vs
`release-gate` "PO, scrum master, tech lead, QA" (differ). Tools carry no "Typical role" field, so
`roleOf` is `""` on all five.

| # | Edge | Handoff | Pickup |
|---|---|---|---|
| 1 | `sprint-start → story-write` | no (trigger isn't a work type) | **yes** (trigger → human) |
| 2 | `story-write → ticket-board` | **yes** (human → non-human) | no |
| 3 | `ticket-board → implement` | **yes** | **yes** |
| 4 | `implement → review` | **yes** (roles differ) | **yes** |
| 5 | `review → ci` | **yes** | no |
| 6 | `ci → staging-deploy` | no (tool → tool) | no |
| 7 | `staging-deploy → qa-test` | **yes** | **yes** |
| 8 | `qa-test → regression` | **yes** | **yes** |
| 9 | `regression → release-gate` | **yes** | **yes** |
| 10 | `release-gate → prod-deploy` | **yes** | no |
| 11 | `prod-deploy → alerting` | no (tool → tool) | no |
| 12 | `alerting → support` | **yes** | **yes** |
| 13 | `support → increment` | no (output boundary) | no |
| 14 | `prod-deploy → increment` | no | no |

> ### **Handoffs: 14 → 9. Pickups: 12 → 7.**

Reconciliation, as a cross-check: of the 14 original handoffs, 7 touched an off-flow node (rows
1–7 of §5.2) → 7 remain; the two new spine edges are both handoffs → **9** ✓. Of the 12 original
pickups, 6 touched an off-flow node → 6 remain; `ticket-board → implement` adds one → **7** ✓.

### 5.5 Everything else on that document, confirmed unchanged

| figure | before | after |
|---|---|---|
| Design cost | €23,040 / sprint (€49,920 / mo) | **same** |
| By-hand baseline | €24,318 / sprint | **same** |
| Human touchpoints | 12 | **same** |
| Active human effort | 320 person-hours / sprint | **same** |
| Categories | 1 Cost concentration (Implement, 60%), 16 Nothing flagged | **same** |
| Priciest node / callout | Implement the story, €13,824 | **same** |
| Seats / breakeven | €0.00, `kind: "none"` | **same** |
| Import warnings | none | **none** (§6.3) |
| **Handoffs / Pickups** | **14 / 12 (wrong)** | **9 / 7** |
| `orphan` / `dead-end` flags | 0 | **0** — with §3.3's suppression. Without it, **10** |
| Layout | one spine | spine + 5 islands, each sorting to the top of its own stage lane (`autoLayout` is stage-primary and every node is tagged) |

That last row retires the other half of design-doc §6.2: its second option was rejected partly
because *"`autoLayout()` then stacks five rankless nodes in a column and the picture is worse."*
With decision 11's stage-primary sort and a fully stage-tagged document, that is no longer true —
refinement and planning land in Plan, standup in Build, review and retro in Operate.

### 5.6 Documents to update when `data` builds this

`scrumBaselinePipeline()` (the seed), `02-scrum-sdlc-baseline.json` (the importable sibling), and
`02-scrum-sdlc-baseline.md` §2 (connection list), §3.4 (the Handoffs/Pickups row, currently
*"still wrong — B3"*), §6.2 (mark resolved, pointing here; record the six-vs-eight undercount).

---

## 6. The document contract

### 6.1 Where it sits and what is written

`config.offFlow`, inside each node's `config`, alongside `stage` / `mustStayHuman` /
`perIteration` / `people` / `riskMarks`. Nothing at pipeline level. Only `true` is ever written;
clearing the flag deletes the key, the same discipline as `mustStayHuman` (index.html 3433).

```json
{ "id": "standup", "type": "gate", "title": "Daily standup",
  "config": { "stage": "build", "manualMinutes": 15, "people": 8, "perIteration": 10,
              "offFlow": true,
              "fields": [ … ] } }
```

### 6.2 What `validatePipeline` does

Copy the `mustStayHuman` branch (index.html 1915–1925) almost verbatim; `config` is rebuilt key by
key, so this must be copied explicitly or it is dropped. **Nothing here ever rejects a document.**

| Input | Behaviour | Warning (`where + ": …"`; `belle` owns final wording) |
|---|---|---|
| absent / `null` / `false` | absent — the step is in the flow | — (silent) |
| `true` on `agent`/`augmented`/`tool`/`gate` | stored | — |
| `true` on `trigger` / `output` | dropped | ``` `offFlow` only applies to agent, augmented, tool and gate steps — ignored. A trigger starts a run and an output ends one; to model a step that runs on its own clock, mark that step instead. ``` |
| any non-boolean (`"true"`, `1`, `{}`) | dropped | ``` `offFlow` must be true or false — ignored. ``` |

**Deliberately not warned about**, and each is a judgement call worth recording:

- **`offFlow: true` on a node that still has connections.** Legal (§6.5). Not a warning — the
  author may be keeping the edges for spatial reasons, and warning on it would push toward deleting
  edges the author wanted.
- **`offFlow: true` on every work step.** Legal, and the resulting "0 handoffs" is arithmetically
  honest. §3.4 asks `belle` to make the sentence not read as praise; a validator warning would be
  the tool second-guessing a document it has no grounds to doubt.
- **A node with no connections and no `offFlow`.** Still gets the `orphan`/`dead-end` findings, as
  today — that is the safety net §1.5 is protecting, and it belongs in Analysis, not in import.

### 6.3 `DOC_LEGEND.fields` — appended to the existing sentence

> `config.offFlow` (optional; agent, augmented, tool and gate steps; default absent) records that
> this step runs on its own clock rather than in the flow: nothing downstream waits for its result
> and it waits for nothing upstream — a standup, a retro, a recurring report. It changes no cost and
> no touchpoint count; it only stops the analysis counting this step's connections as handoffs or
> pickups, and stops it reporting the step as orphaned or as a dead end. A marked step may still
> have connections drawn to it; they are ignored for those counts. Nothing is inferred from a step
> having no connections — an unconnected step with no marker is treated as an unfinished wiring, not
> as cadence. Only `true` counts; any other value is ignored on import.

Three clauses are load-bearing rather than decorative: *"it changes no cost and no touchpoint
count"* (the misreading §4 exists to prevent), *"a marked step may still have connections"* (the
§6.5 question a reader with no UI cannot otherwise answer), and *"nothing is inferred from a step
having no connections"* (Kimmo's decision, stated in the one place an outside reader will see it).

### 6.4 `format` stays `gate-and-ledger/v3`

Against decision 08 §1.2's three bump criteria, the way decision 26 §4.5 and decision 22 §3.4
argued them:

1. **Does an existing field's meaning change?** **No.** `conns` still means what it meant; a
   marked node's edges are still edges, still drawn, still exported. One *reader* of `conns` — the
   handoff counter — now consults a second field. Compare decision 16, which genuinely met this
   criterion (`runs` changed unit) and needed its §1.5 exception. **That exception is not needed
   here and is not cited.**
2. **Would omitting the field be ambiguous?** **No.** Absent means "in the flow" (§1.5's
   corollary), which is exactly how every existing document already computes.
3. **Would an old build silently misprice the document?** **No.** `offFlow` enters no money
   formula. A pre-decision build drops the key in its key-by-key `config` rebuild and prices every
   figure identically.

So: the `config.stage` / `mustStayHuman` / `riskMarks` precedent — additive, no bump, no migration,
no `ACCEPTED_FORMATS` change.

**One consequence recorded rather than fixed, and it is slightly sharper than `riskMarks`'.** An
old build drops the key *and still has the edges*, so it recomputes 14 handoffs rather than 9 —
a downgrade round-trip silently restores the wrong number, where `riskMarks` only lost a display.
A format bump would not fix it either: the old build would reject the document outright instead of
reporting a structural count 5 too high. Both are wrong; only one still opens. The real mitigation
is §5.2 — **delete the invented edges**, after which even a build with no knowledge of `offFlow`
computes 9 and 7, because the false edges are gone from the file. That is the strongest argument
for doing §5.2 at all. §9 item 4.

### 6.5 Connections on an off-flow node: allowed, never required, not removed for you

The brief's two sub-cases, answered:

**(a) Is a zero-connection node legal today, unmarked?** **Yes, and it already happens.** `conns`
is optional in `validatePipeline` (`raw.conns || []`, index.html 2055) with no connectivity
requirement; deleting a node strips its edges (3305), so any delete can leave an island;
`rankNodes`/`autoLayout` give a rankless node rank 0 and place it (stage-primary when anything is
staged, 1551–1565); `drawConnections` draws nothing; `fitCanvasSize` still sizes for it. Nothing in
the engine assumes connectivity. The **only** cost today is the Analysis view's `orphan` +
`dead-end` findings — which is precisely the signal §1.5 refuses to spend.

**(b) May a marked node keep its connections?** **Yes — allowed, and deliberately not discouraged
in the product.** Marking never deletes an edge, and the tool must never offer to.

- The edges are ignored for handoffs, pickups and the three flags (§3.1, §3.3) whether they are
  there or not, so keeping them costs no number.
- An author may legitimately want the line for reading order — "the retro happens after the review"
  is true as *time*, even though it is not a handoff. The canvas has one edge type and an author
  who borrows it for sequence-in-time is doing something the tool can survive.
- **But:** an edge that means two different things depending on a flag on its endpoint is a real
  cost, paid by the next reader and by every model that reads the JSON. So the *convention* — not a
  rule, not validation — is: **on a document meant to be read by someone else, cut them** (§5.2).
  The legend sentence (§6.3) is what makes the surviving case legible.

Requiring their removal was considered and rejected: it would make marking a destructive action
requiring undo semantics, and it would delete information the author may want back if they unmark.

---

## 7. Canvas brief for `belle` — the handoff point

**This is where my ownership ends.** Placement, form, colour, iconography, wording and whether the
marker reads as a pill, a card treatment, an edge-port change or something else are hers.

**The one constraint that is the whole reason this field exists:**

> A step marked off flow must read as **deliberate** at a glance, and must be visually
> distinguishable from a step that simply has not been wired up yet. Both are cards with no lines
> attached to them. If a viewer cannot tell "this is cadence" from "I forgot this one", the field
> has bought nothing — because inferring the difference from connection count is exactly what
> Kimmo's decision refused, on the grounds that the mistake case needs the *opposite* response.

**What it must communicate**

1. **A claim about flow, not about frequency.** It sits on a card that may also show `×10 / sprint`
   and `8 people`. It must not read as a variant of, or a modifier on, either.
2. **A decision the author made**, not a state the tool detected. Same register as must-stay-human,
   opposite register to a validation warning.
3. **Not an error, not a warning, not a downgrade.** The standup is 6% of this process's cost and
   entirely legitimate. Nothing red, nothing dashed-as-broken, nothing that reads "unfinished".
4. **Zero is invisible.** An unmarked step shows nothing — the pill row's existing "only for what
   exists" rule. Expect ~0% marked on most documents.

**Constraints**

- **Both shells** (decision 17): a fact visible collapsed is visible expanded. The write surface is
  the expanded card only.
- **Discrete, not continuous**: the `mustStayHuman` toggle path (push undo → `renderNodes()` →
  `persist()`), never the continuous-typing patch path. `gate`/`augmented` cards will now carry
  *two* such toggles plus four risk toggles — the crowding is real and is yours to resolve.
- **A crowded neighbourhood**: stage chip (header row 1), cost pill, count pill, people pill,
  must-stay-human pill, four risk-mark chips. This must not read as a fifth risk mark or a second
  must-stay-human.
- **A marked node that still has edges drawn** (§6.5) is a legal state and the ugliest one. Whether
  those edges get a distinct treatment is yours; if they do, it must not read as "broken
  connection".
- **Words that must not appear**: "disconnected", "unlinked", "orphan", "isolated", "excluded",
  "skipped", "not counted" — every one of them describes the *mistake* case or implies the step was
  dropped from the analysis. It was not; it is fully priced.
- **The Analysis sentence** in §3.4 needs the same care: a falling handoff count must never read as
  an achievement, since marking a step is not an improvement to the process.

**Open question handed over:** whether the off-flow state deserves a *canvas-level* treatment (a
gutter, a band, a backdrop zone) rather than a per-card chip. Five unconnected cards scattered
across three stage lanes may read worse than five cards collected somewhere. That is a bigger move
than a pill and may be out of scope for this slice — but it is the one that would actually answer
the "deliberate vs forgotten" constraint at a glance, so it should be considered and rejected on
purpose rather than by default. §9 item 5.

---

## 8. Challenge: arguing against my own conclusions

1. **"Sprint planning genuinely gates the sprint's work — you have just deleted a real
   dependency."** The strongest objection in this document. No story is implemented before planning
   pulls it in, so `planning → implement` is a defensible claim about a sprint. My answer is about
   what an edge *means here*: an edge is read per-run by everything that consumes it, and planning
   happens 1× per sprint while implementation happens 12× per story. There is no run in which one
   waits for the other, so a single edge cannot express the dependency without lying about
   frequency — which is the per-edge frequency BL-006 deferred, arriving from a different door. The
   dependency is real and this tool cannot hold it. `offFlow` at least stops it being asserted as
   twelve handoffs that never occur. **This is the item most likely to be overturned.**

   **Decided 2026-09-17 (Kimmo): accepted as a known limitation.** Ship as designed — the
   per-edge-frequency gap is already deferred (BL-006), and this fix should not be blocked on
   solving it too.
2. **"You have made the graph less connected, and a disconnected picture is a worse picture."** Five
   floating cards is not obviously better than a false spine, and §5.5 only claims the stage lanes
   make it tolerable, not good. §7's open question is the real answer and I have not solved it.
   If Kimmo looks at the fixed baseline and hates it, the fallback is §1.4's trigger path (wire a
   "Daily, 09:00" trigger into the standup) — which keeps the picture connected, asserts nothing
   false, and costs an extra node per ceremony.
3. **"A boolean the author can set on anything will get set on anything."** The failure mode is an
   author who marks every step they haven't finished wiring, turning `offFlow` into "TODO" and the
   handoff count into zero. Nothing in the design prevents it, and §6.2 deliberately refuses to
   warn about it. §2.4's density expectation is the only guard, and it is advice, not machinery.
4. **"This is a second edge type wearing a node's clothes."** Fair. A graph with two relationship
   kinds — sequence and cadence — is the honest model, and this fakes it by deleting edges and
   flagging their endpoints. The defence is cost: a real second edge type is a `conns` schema
   change, a render concept, a port model change and a format bump, which design-doc §6.2 already
   called "not a crawl-sized fix". A node flag is one optional boolean. If the tool ever grows
   real edge types, `offFlow` is deletable in one migration — every marked node just loses its
   edges' meaning, which it already has.
5. **"'Nothing waits for it' is a throughput claim, and decision 22 banned those."** The closest
   thing to a self-contradiction here. Decision 22 §4.1 forbids the *tool* synthesising a
   throughput claim from cost data. This is the author asserting a structural fact by hand, which
   is the same move `riskMarks` makes, and the tool derives nothing from it beyond declining to
   count edges. But I note it is the first field whose definition uses the vocabulary of the time
   axis the tool cannot compute, and if B5 part 2 is ever built, `offFlow` and elapsed time will
   have to be reconciled deliberately.
6. **"Excluding all of a marked node's edges is too blunt."** Conceded in §3.2. The split-the-node
   escape is real but is the kind of advice that reads clean in a decision doc and is annoying at
   4pm with a half-drawn canvas — decision 26 §8.3's own complaint about itself, repeated here
   honestly.
7. **"The Scrum baseline's real problem is that it models Scrum-as-written."** Possibly. A team that
   turns half its standups into Slack threads has fewer ceremonies to mark, and 5-of-17 may be an
   artifact of an idealised document rather than a property of Scrum. The field's density
   expectation (§2.4) rests on one document, which is one more than zero and fewer than I would
   like.
8. **"Three markers on one card is a form."** `mustStayHuman`, four `riskMarks`, and now `offFlow` —
   six toggles on a gate card, each orthogonal, each individually justified. BL-008's own rule is
   *"if a field cannot be asked for in one line, it is not ready."* Each of these can. Together they
   are a settings panel, which `AGENTS.md` names as product furniture. Somebody should count them
   before adding a seventh.

---

## 9. Unresolved, or needs Kimmo

1. **The name.** I am confirming the backlog's `offFlow` over `cadence` on the four grounds in §1.2.
   If Kimmo prefers the cadence frame, say so before `data` builds — like `riskMarks`' four values,
   this becomes a wire name that outside readers and pasted model output depend on.
2. **Type scope** (§1.4): `agent`/`augmented`/`tool`/`gate`, with `trigger`/`output` excluded and a
   stated migration path (wire a scheduled trigger into the marked step). Confirm, or widen — but
   widening `trigger` means accepting that a marked trigger silently deletes pickups.
3. **All-or-nothing edge exclusion** (§3.2). A node that has both a real handoff and cadence edges
   has to be split into two nodes. Confirm that per-edge metadata stays refused for crawl.
4. **The downgrade round-trip** (§6.4) is sharper here than for `riskMarks`: an old build restores
   the wrong handoff count rather than merely losing a chip. I recommend accepting it, on the
   grounds that deleting the invented edges (§5.2) fixes it at the source for any reader. Flag if
   you want it louder.
5. **Canvas treatment scope** (§7): per-card chip, or something canvas-level for the off-flow set?
   The second is the only option that really answers "deliberate vs forgotten" at a glance, and it
   is bigger than a pill. `belle` should decide with you rather than in isolation.

   **Decided 2026-09-17 (Kimmo): start small, a chip/pill first.** Matches the crawl guardrail —
   cheapest visual fix first, escalate to a canvas-level treatment only if a chip doesn't actually
   read clearly once it's on the fixed baseline.
6. **Does the fixed Scrum baseline still read well?** §5 turns one spine into a spine plus five
   islands. This is the acceptance test for the whole decision and it can only be judged by looking
   at it. If it reads badly, §8.2's trigger-per-ceremony fallback is available and costs five more
   nodes.
7. **BL-007a's comparison surface should report handoffs and off-flow steps as two numbers**, not
   one (§4). Noted here so BL-007a does not have to rediscover it; not designed here.

---

## 10. Docs to reconcile when this is built (not edited here)

- **`AGENTS.md`** — *Node types* (`config.offFlow`: which types, boolean, changes no cost, never
  inferred, and the one-line separation from `perIteration`); *Export/Import* (the additive field,
  its two warnings, no format bump); *Analysis view* (handoffs/pickups and the three structural
  flags now read `isOffFlow`); *Node rendering* (the marker in both shells, discrete-action path);
  *Seeded examples* (the Scrum baseline's five marked ceremonies and 14 edges).
- **`backlog.md`** — B3 points here and becomes Done-when-shipped; BL-007a's
  "surviving handoffs" line gains the §4 distinction between touchpoints and handoffs.
- **[`product/pipeline-analysis.md`](../product/pipeline-analysis.md)** — §2.2 (handoffs/pickups
  count flow edges only) and §2.5 (`waits`/`dead-end`/`orphan` suppressed on a marked step). No
  category, finding-rank or threshold changes.
- **[`product/ai-brief.md`](../product/ai-brief.md)** — a model drawing a process must be told the
  §2.1 test and that an off-flow step is drawn *unconnected and marked*, not wired into the spine.
  This is the single most valuable place for it: the invented-edge workaround was invented by a
  model following exactly this brief.
- **[`product/critique-brief.md`](../product/critique-brief.md)** — a critique may question whether
  a step is really off flow; it must never propose `offFlow` for a step merely because its edges
  look awkward.
- **`ux/` (new or existing doc)** — `belle`'s canvas treatment, once §7 is picked up.
- **[`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)**
  — §2, §3.4, §6.2 per §5.6; its `.json` gains five `offFlow` keys and drops to 14 conns.

*Design artifact only. Nothing here authorizes a change to the product's import, schema, analysis
or render code; `belle` designs the canvas treatment next, then `data` builds both together.*
