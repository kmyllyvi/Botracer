# Pipeline design: Scrum SDLC — crawl (agents do the step, a person approves)

> Owner: hal · Date: 2026-09-24 · For: Kimmo's request to redesign the Scrum crawl against
> [decision 41](../docs/design/decisions/41-level-definitions.md) (approved 2026-09-24).
> **Repriced 2026-09-24 under 41 §6 (addendum A1):** the 45 `EXTRA` minutes per story on
> `implement-accept` were declared and priced (+€648/sprint).
> **Repriced again 2026-09-25 (Kimmo's request, after the walk design):** `EXTRA` is now declared
> on **6 of 7 checkpoints** at the same per-occurrence rates as walk
> ([05](05-scrum-sdlc-walk.md) §3.2), so that crawl vs walk is a fair comparison. That adds
> +€444/sprint. A2 (41 §6.6, `EXTRA` on off-flow steps) changes nothing here, because crawl
> doesn't touch a ceremony (§3.2).
> **Re-issued 2026-10-08 under [decision 62](../docs/design/decisions/62-by-hand-minutes-on-agent-steps.md):**
> the 7 agent and 5 tool steps no longer carry `manualMinutes` (each agent's `reasoning` already
> says what it takes over), and the tools' "By-hand counterfactual" fields are gone. The
> "If done by hand → cheaper than by hand" figure (€9,487.58/sprint) is retired; **the saving is
> the Δ vs the baseline, −€7,117.58/sprint**, as Compare shows it. Invariant 1 is now the
> inequality of 62 §4.2 (§1, §3). **Design cost unchanged: €15,922.42/sprint.**
> Ambition level: **`crawl`**, under decision 41's definition: agents do real steps in the basic
> loop (the agent does it, a person approves, the work moves on), and crawl has the most approvals of
> the three levels.
> Replaces as the crawl of record: [03-scrum-sdlc-crawl.md](03-scrum-sdlc-crawl.md), which has zero
> agents and no longer qualifies. It stays as written, for the record.
> Designed against: [02-scrum-sdlc-baseline.json](02-scrum-sdlc-baseline.json) and the built-in
> seed `scrumBaselinePipeline()` in `index.html`. Both carry `"process": "Scrum SDLC"`, checked
> 2026-09-24. They disagreed on seven non-cost fields when this was first written; see §8.1.
> Importable document: [04-scrum-sdlc-crawl.json](04-scrum-sdlc-crawl.json). One pipeline,
> `gate-and-ledger/v3`. Checked by hand against `validatePipeline` for zero warnings (§7). **Not
> run:** I can't run the tool.

## Summary

The bet: **put an agent on every in-flow work step that has a checkable output, and put a named
person directly after each one.** Five of the baseline's seven in-flow human steps (story writing,
implementation, QA, regression, incident triage) are retyped to agents. Five new approval gates
follow them. Two more agents are added in front of existing human steps that now act as approvals
(PR pre-review before peer review, a release brief before the go/no-go). Nothing is removed or
merged. The five ceremonies are untouched.

| | per sprint | per month (× 13/6) |
|---|---|---|
| **This design** | **€15,922.42** | **≈ €34,498.58** |
| Baseline (`02` / seed) | €23,040.00 | €49,920.00 |
| **Δ vs baseline** (the saving) | **−€7,117.58 (−30.9%)** | **≈ −€15,421.42** |
| Walk (`05`), for reference | €14,904.42 | ≈ €32,292.91 |
| **Walk − crawl** (like for like, §5.4) | **−€1,018.00 (−6.4%)** | **≈ −€2,205.67** |
| **Approvals** (checkpoints every story passes) | **6**, plus 1 on the incident path | baseline: n/a; walk 4 + 1 |
| Human touchpoints (Compare's count, all gate/augmented) | **12** | baseline 12 |
| Handoffs / pickups | **13 / 7** | baseline 9 / 7 |
| Active human effort | **217.3 person-hours** | baseline 320 |
| Declared EXTRA (priced) | 910 person-min, **€1,092.00**, on **6 of 7** checkpoints | ≈ €2,366 |
| AI bill (seats + API) | €274.42 (1.7% of the design) | ≈ €595 |

**The trade-off that defines it:** crawl cuts 31% of the cost and keeps the same number of human
touchpoints (12). Handoffs **rise** from 9 to 13, because each loop is an agent-to-person handoff
and back. That's not a defect: it's what "every agent is approved" looks like in the graph. Walk's
job is to remove approvals where the risk doesn't justify them, and handoffs fall with them.

**Where the saving comes from:** 88% of the Δ (€6,264 of €7,117.58) comes from one assumed number,
the 480/480 split of *Implement the story* between the coding agent and the developer who accepts
its work. §5.2 shows what happens if it's wrong. With review slowdown now declared on every loop,
crawl costs more than the baseline if the agent saves nothing and the implementation slowdown is
60 minutes a story, only 15 more than the 45 assumed.

---

## 1. Conformance to decision 41, rule by rule

| Rule (41 §3.2 / §3.4 / §6) | How this design meets it |
|---|---|
| (a) Steps may be added or retyped, none removed or merged | All 19 baseline ids survive. **5 retyped** (gate → agent): `story-write`, `implement`, `qa-test`, `regression`, `support`. **7 added**: `story-approve`, `implement-accept`, `pr-prereview`, `qa-signoff`, `regression-review`, `release-brief`, `incident-decision`. 26 nodes. Two baseline gates (`review`, `release-gate`) keep their type and now also serve as the approvals of the agents added in front of them. |
| (b) Agents in play: at least one loop on the ordinary path | 7 agents, 7 loops, 6 of them on the story path. |
| (c) Every agent is in a loop: approved before the work reaches another agent or an output | Every agent's **only** flow successor is a non-off-flow gate (table in §4). No agent feeds a tool, an agent or the output directly. |
| Most approvals of the three | 6 story-path approvals + 1 incident-path. Stated in §4 so walk and run can be checked against it. |
| Invariant 1, as restated by decision 62 §4.2: human time paid, minus declared EXTRA, is at most the baseline's | **13,040 − 910 = 12,130 ≤ 19,200** person-minutes per sprint (all on gates; no augmented steps). The 7,070 minutes the baseline's people no longer spend left with the work the agents took; §3 traces each one, as provenance. |
| Invariant 2: same `process`, `purpose`, `iteration`, `runs`, `rate`, `currency` | Copied verbatim from `02.json` (the "how a normal 8-person Scrum team runs a sprint" purpose, after the baseline re-sync, §8.2). |
| Invariant 3: `riskMarks` are facts that follow the work | Seed marks kept; `support`'s two marks split with its work (§6.3). No mark sets or forces anything. |
| Invariant 4: `mustStayHuman` never dropped | The baseline sets none, so there is nothing to drop. Crawl adds 3 (§6.2). They now bind walk and run. |
| 41 §3.3: no autofix by default | No agent fixes what it finds. Every agent carries a "Reports, doesn't fix" field. There is **no `AUTOFIX:` step** in this design. |
| 41 §6 (A1) and §6.6 (A2): EXTRA declared where review slowdown is real | **6 of 7 checkpoints**, each with an `EXTRA minutes` field, an `EXTRA: N min` reason and `ASSUMED:`. The seventh, `release-gate`, is argued in §3.2. No off-flow EXTRA, because no ceremony changes at crawl. |

---

## 2. The pipeline, baseline → crawl

`min` = `config.manualMinutes`, per person, on gates only. Agents and tools carry none (decision
62). On an agent row, the figure in brackets is what that agent's `reasoning` says it takes over
from the baseline step: provenance, not a field. `times` = count per sprint. €/sprint = the design
cost of the step: a gate pays its minutes at €1.20/person-minute, an agent pays its API price ×
count (or 0 on seats), a tool pays nothing.

| # | Node (id) | Baseline | Crawl type | Role / model | min | people | times | €/sprint |
|---|---|---|---|---|---|---|---|---|
| 1 | Sprint boundary / story raised (`sprint-start`) | trigger | trigger | — | — | — | — | 0 |
| 2 | Agent drafts the story and acceptance criteria (`story-write`) | gate 40 | **agent** (retyped) | Sonnet-class, api €0.20 | — (takes 25) | — | 12 | 2.40 |
| 3 | PO edits and approves the story (`story-approve`) | — | **gate, added** | Product Owner | **20** (15 + **5 EXTRA**) | 1 | 12 | 288.00 |
| 4 | Backlog refinement session (`refinement`) | gate | gate, off-flow | PO + 5 devs + QA | 45 | 7 | 2 | 756.00 |
| 5 | Sprint planning (`planning`) | gate | gate, off-flow ⚑ | whole team | 180 | 8 | 1 | 1,728.00 |
| 6 | Ticket system (`ticket-board`) | tool | tool | `linear` | — | — | 12 | 0 |
| 7 | Daily standup (`standup`) | gate | gate, off-flow | whole team | 15 | 8 | 10 | 1,440.00 |
| 8 | Coding agent implements the story (`implement`) | gate 960 | **agent** (retyped) | Opus-class, **seats** | — (takes 480) | — | 12 | 0 (seats) |
| 9 | Developer reviews, corrects and accepts the agent's change (`implement-accept`) | — | **gate, added** | Developer | **525** (480 + **45 EXTRA**) | 1 | 12 | **7,560.00** |
| 10 | Agent pre-reviews the pull request (`pr-prereview`) | — | **agent, added** | Sonnet-class, api €0.50 | — (takes 15) | — | 12 | 6.00 |
| 11 | Peer code review and approval (`review`) | gate 45 | gate | A second developer | **40** (30 + **10 EXTRA**) | 1 | 12 | 576.00 |
| 12 | CI (`ci`) | tool | tool | `ci` | — | — | 12 | 0 |
| 13 | Auto-deploy to staging (`staging-deploy`) | tool | tool | `ci` | — | — | 12 | 0 |
| 14 | Agent runs the acceptance checks on staging (`qa-test`) | gate 90 | **agent** (retyped) | Sonnet-class, api €2.00 | — (takes 40) | — | 12 | 24.00 |
| 15 | QA explores and signs off the story (`qa-signoff`) | — | **gate, added** | QA engineer | **60** (50 + **10 EXTRA**) | 1 | 12 | 864.00 |
| 16 | Agent executes the scripted regression pass (`regression`) | gate 240×2 | **agent** (retyped) | Sonnet-class, api €10.00 | — (takes 360) | — | 0.5 | 5.00 |
| 17 | QA and a developer review the regression result (`regression-review`) | — | **gate, added** | QA + one developer | **70** (60 + **10 EXTRA**) | 2 | 0.5 | 84.00 |
| 18 | Agent compiles the release brief (`release-brief`) | — | **agent, added** | Sonnet-class, api €0.50 | — (takes 40) | — | 0.5 | 0.25 |
| 19 | Release go/no-go (`release-gate`) | gate 45×4 | gate ⚑ | PO, SM, tech lead, QA | 35 | 4 | 0.5 | 84.00 |
| 20 | Promote build to production (`prod-deploy`) | tool | tool | `ci` | — | — | 0.5 | 0 |
| 21 | Alerting and dashboards (`alerting`) | tool | tool | `sentry` | — | — | 1 | 0 |
| 22 | Agent triages the production incident (`support`) | gate 60 | **agent** (retyped) | Sonnet-class, api €1.00 | — (takes 25) | — | 6 | 6.00 |
| 23 | On-call developer decides hotfix or backlog (`incident-decision`) | — | **gate, added** | Developer on rotation | **45** (35 + **10 EXTRA**) | 1 | 6 | 324.00 |
| 24 | Sprint review / demo (`sprint-review`) | gate | gate, off-flow ⚑ | team + ~2 stakeholders | 90 | 10 | 1 | 1,080.00 |
| 25 | Sprint retrospective (`retro`) | gate | gate, off-flow | whole team | 90 | 8 | 1 | 864.00 |
| 26 | Increment in production (`increment`) | output | output | — | — | — | — | 0 |
| | **Seats** (5 × €100/mo ÷ 13/6) | | | | | | | **230.77** |
| | **Total** | | | | | | | **15,922.42** |

⚑ = `mustStayHuman: true`. Steps by type: **1 trigger · 7 agent · 12 human · 5 tool · 1 output**
(baseline: 1 · 0 · 12 · 5 · 1). 0 augmented. None of the old crawl's augmented steps is kept: under
41 they are assistance inside a person's step, not the loop.

**Connections (21):**

```
sprint-start → story-write → story-approve → ticket-board → implement → implement-accept
  → pr-prereview → review → ci → staging-deploy → qa-test → qa-signoff → regression
  → regression-review → release-brief → release-gate → prod-deploy → increment
incident path:  prod-deploy → alerting → support → incident-decision → increment
off flow, unconnected: refinement · planning · standup · sprint-review · retro
```

The baseline's 14 edges map onto this 1:1 except where a new node now sits in between, e.g.
`story-write → ticket-board` becomes `story-write → story-approve → ticket-board`.

---

## 3. Minutes: where the baseline's human time went, EXTRA declared

### 3.1 Row by row against the baseline (provenance)

Person-minutes per sprint = `manualMinutes × people × count` on gates. Every baseline step's human
total is traced to where it went: kept on a crawl gate (priced), or taken over by an agent (no
longer anyone's time; stated in that agent's `reasoning`, decision 62). **Each row sums to its
baseline figure once declared EXTRA is subtracted.** The tool can't check this table; it's the
author's bookkeeping, kept because it is how a reader sees what each agent is claimed to do.

| Baseline step | Baseline | → kept on gates (min × people × count, EXTRA excluded) · taken by an agent | Kept | Taken | EXTRA |
|---|---|---|---|---|---|
| PO writes the story | 480 | `story-approve` (20 − 5)×12 = 180 · `story-write` 25×12 = 300 | 180 | 300 | 5×12 = **60** |
| Refinement | 630 | unchanged | 630 | — | — |
| Planning | 1,440 | unchanged | 1,440 | — | — |
| Standup | 1,200 | unchanged | 1,200 | — | — |
| Implement | 11,520 | `implement-accept` (525 − 45)×12 = 5,760 · `implement` 480×12 = 5,760 | 5,760 | 5,760 | 45×12 = **540** |
| Peer review | 540 | `review` (40 − 10)×12 = 360 · `pr-prereview` 15×12 = 180 | 360 | 180 | 10×12 = **120** |
| QA verifies | 1,080 | `qa-signoff` (60 − 10)×12 = 600 · `qa-test` 40×12 = 480 | 600 | 480 | 10×12 = **120** |
| Regression | 240 | `regression-review` (70 − 10)×2×0.5 = 60 · `regression` 360×0.5 = 180 | 60 | 180 | 10×2×0.5 = **10** |
| Release go/no-go | 90 | `release-gate` 35×4×0.5 = 70 · `release-brief` 40×0.5 = 20 | 70 | 20 | — |
| On-call triage | 360 | `incident-decision` (45 − 10)×6 = 210 · `support` 25×6 = 150 | 210 | 150 | 10×6 = **60** |
| Sprint review | 900 | unchanged | 900 | — | — |
| Retro | 720 | unchanged | 720 | — | — |
| **Total** | **19,200** | | **12,130** | **7,070** | **910** |

12,130 + 7,070 = 19,200 ✓. **Invariant 1 (62 §4.2): 12,130 ≤ 19,200 ✓.** Gates carry 12,130 + 910 =
**13,040** person-min, all paid: 13,040 × €1.20 = €15,648.00, the human part of the design cost.

(The baseline's five tool steps used to appear here with 1,065 invented "by hand" minutes. They
carried no one's time then and carry no minutes now, so they're gone from the table.)

**Where an approval took minutes from which step:** every approval gate draws its minutes from the
step whose output it approves, as 41 §3.4 requires. The two agents added in front of existing gates
(`pr-prereview`, `release-brief`) take their share from the gate that follows them. That's the
same rule read from the other side: the part of the reviewer's time the agent now does.

### 3.2 EXTRA on six of seven checkpoints, at walk's rates

| Checkpoint | EXTRA / occurrence | × people × count | €/sprint | What the extra time is | Walk (05) |
|---|---|---|---|---|---|
| `story-approve` | 5 | × 1 × 12 = 60 | 72.00 | Checking a draft the PO didn't write, and pruning the criteria and edge cases the agent over-generates. | removed. The same check moves to refinement, 5/person/session = 70 |
| `implement-accept` | 45 | × 1 × 12 = 540 | 648.00 | Reading a day of machine-written code carefully. | 45, same |
| `review` | 10 | × 1 × 12 = 120 | 144.00 | Agent diffs are longer and more uniform than a colleague's. The pre-review saves the first read-through but not this. | 10, same |
| `qa-signoff` | 10 | × 1 × 12 = 120 | 144.00 | Re-running a sample of the agent's claimed passes before trusting the rest of its report. | 10, same |
| `regression-review` | 10 | × 2 × 0.5 = 10 | 12.00 | First human read of machine-classified regression results, checking every "flaky" call. | removed. The same first read moves to `release-gate`, 5 × 4 people = the same 20 person-min per release |
| `release-gate` ⚑ | **0** | — | 0 | See below. | 5/person, for the regression read it absorbed |
| `incident-decision` | 10 | × 1 × 6 = 60 | 72.00 | Re-checking the agent's likely-cause claim against the traces before a rollback. | 10, same |
| **Total** | | **910** | **1,092.00** | 6.9% of the design | walk 1,080 / €1,296 |

All ASSUMED. None is negative, all are on checkpoints, and none is rollout cost.

**How "consistent with walk" was applied.** Where walk kept the checkpoint, crawl uses walk's
per-occurrence figure unchanged (`implement-accept`, `review`, `qa-signoff`, `incident-decision`).
Where walk removed it, the reading still happens in both designs, just in a different place, so I
priced the same *work* rather than copying a number:
- **The regression first read** is 20 person-minutes per release in both. Crawl does it at
  `regression-review` (10 × 2 people), and walk at `release-gate` (5 × 4 people). The €12 lands on
  whichever step reads the machine-classified results first.
- **`release-gate` carries none at crawl.** Walk's 5 minutes there are for the regression read it
  absorbed, not for the brief. At crawl the brief replaces reading the risk list together in the
  meeting (that's what `release-brief` takes over). It doesn't add to it, and walk declares nothing
  for the brief either.
- **The story-draft check** is the one I had to set fresh. It's 5 min per story at the PO's desk
  here. Walk prices the same check at 5 min per person per refinement session, which is 70
  person-min against crawl's 60. That's slightly more, because in walk it happens in a 7-person
  room. I think that difference is real, not an inconsistency: it's walk's cost for cutting the
  approval.

**A2 (41 §6.6) and crawl.** A2 lets off-flow human steps carry EXTRA. Crawl changes no ceremony: no
digest, no merged approval, and refinement still reads PO-approved drafts, as it read the PO's own
drafts in the baseline. So no off-flow step here has time that exists only because of the design.
None is declared, and each ceremony's `reasoning` says so.

**Why the previous version declared one, not six.** 04 §9.5 said it: "I claimed nothing on them
because I had no better basis than on the one I did claim." Walk supplied the basis. The rates
aren't independent evidence. They are the same guesses, applied to the same kind of reading in
both designs. That makes the crawl → walk Δ robust to them (§5.4), and it leaves Δ vs baseline
exactly as exposed to them as before.

---

## 4. Approvals: the number walk and run are checked against

Checkpoint = a `gate` or `augmented` step without `offFlow` (41 §3.1).

| Checkpoint | Approves (the loop's agent) | Who passes through | Count/sprint | `mustStayHuman` |
|---|---|---|---|---|
| `story-approve` | `story-write` | every story | 12 | — |
| `implement-accept` | `implement` | every story | 12 | — |
| `review` | `pr-prereview` | every story | 12 | — |
| `qa-signoff` | `qa-test` | every story | 12 | — |
| `regression-review` | `regression` | every story (batched per release) | 0.5 | — |
| `release-gate` | `release-brief` | every story (batched per release) | 0.5 | ⚑ |
| `incident-decision` | `support` | every incident, not every story | 6 | — |

**approvals(crawl) = 6** on the story path (the ordinary trigger → output path every item takes).
**Checkpoints(crawl) = 7**, counting `incident-decision` on the incident path. Unchanged by the
repricing: EXTRA changes minutes, never structure.

`incident-decision` is not an *issue report* in 41's sense. An issue report is a side branch an
agent opens only when it finds a problem. Here every incident reaches `support` (the page comes from
`alerting`, a tool), and `incident-decision` approves every triage. It's an approval on a second
path. For the ordering test I propose comparing **both** numbers: walk needs ≤ 5 story-path
approvals **and** ≤ 6 checkpoints, or it hasn't cut anything. (Walk, 05: 4 and 5.)

**What this pins down for run:** only `release-gate` is both an approval and `mustStayHuman`. So a
run design of this process keeps exactly **1** story-path approval unless its author marks more.
The other five must become agents that report issues to a named person, or be marked.

Off-flow human steps (not checkpoints): refinement, planning, standup, sprint review, retro = 5.
Human touchpoints as Compare counts them: 7 + 5 = **12**. Compare's "Checkpoints (in the flow)" row
reads 7; it can't tell the 6 story-path approvals from the incident-path one (41 §3.4 caveat), so
the 6 lives here and in the node reasoning.

---

## 5. Price it

Rate €72/h ⇒ **€1.20 per person-minute**. `ipm` = 13/6 sprints per month.

### 5.1 Seats vs API

`MODELS` prices are placeholders ($0.03 a run for Sonnet-class is off by orders of magnitude for
agentic work). Every `api` value below is hand-edited and marked `ASSUMED:` in its node's reasoning.

| Agent | Model | Mode | €/occurrence | × count | API €/sprint |
|---|---|---|---|---|---|
| `story-write` | Sonnet-class | api | 0.20 | 12 | 2.40 |
| `implement` | Opus-class | **subscription** | 15.00 | 12 | (180.00 if on API) |
| `pr-prereview` | Sonnet-class | api | 0.50 | 12 | 6.00 |
| `qa-test` | Sonnet-class | api | 2.00 | 12 | 24.00 |
| `regression` | Sonnet-class | api | 10.00 | 0.5 | 5.00 |
| `release-brief` | Sonnet-class | api | 0.50 | 0.5 | 0.25 |
| `support` | Sonnet-class | api | 1.00 | 6 | 6.00 |
| **Paid on API** | | | | | **43.65** |

**Seats:** 5 developer seats × €100/mo (the `MODELS` Opus-class suggested price) = **€500/mo =
€230.77/sprint**, covering `implement` only.

**Breakeven** (engine: `kind: "threshold"`, `ceil((seatsPerIteration − fixedCoveredApi) /
inheritingCoveredApiPerRun)`):

```
runs = ceil( (230.769 − 0) / 15.00 ) = ceil(15.38) = 16 stories per sprint
```

**Seats pay off from 16 stories. This team does 12.** At today's volume the API is **€50.77/sprint
cheaper** (€110/mo). Equivalently, seats win once an agentic implementation session costs more than
**€19.23 per story** (230.77 ÷ 12). I shipped seats anyway, for two reasons:
- €15 per story is a guess, and heavy agentic sessions on a real codebase can easily cost more.
- A developer's seat also covers the ~35% of paid time this document doesn't model (baseline §5).

All-API variant: €15,871.65/sprint. The whole seats-vs-API question is worth 0.3% of the design.

### 5.2 Totals and the one number that matters

| | per sprint | per month |
|---|---|---|
| Human (12 gates, 13,040 person-min, 910 of them EXTRA) | 15,648.00 | 33,904.00 |
| Seats | 230.77 | 500.00 |
| API | 43.65 | ≈ 94.58 |
| **Design** | **15,922.42** | **≈ 34,498.58** |
| Baseline (`02`) | 23,040.00 | 49,920.00 |
| **Δ vs baseline, the saving (design − design)** | **−7,117.58 (−30.9%)** | **≈ −15,421.42** |

**What changed on 2026-10-08 (decision 62).** This table used to carry an "If done by hand"
figure of €25,410.00 and a "cheaper than by hand" saving of €9,487.58 (37%). That saving was
overstated by €2,370.00: €1,278 of invented tool counterfactuals every variant inherited, plus the
€1,092 of declared EXTRA, which also landed in the document's own by-hand figure (41 §6.4's
"accepted distortion"). Both are gone with the figure. The saving is Compare's Δ, −€7,117.58, and
once decision 62 slice 2 ships the verdict bar shows the same number beside the design.

**Δ by loop:**

| Loop | Baseline €/sprint | Crawl €/sprint | Δ |
|---|---|---|---|
| Story writing | 576.00 | 290.40 | −285.60 |
| **Implementation** | **13,824.00** | **7,560.00** + seats 230.77 | **−6,033.23** |
| Peer review | 648.00 | 582.00 | −66.00 |
| QA | 1,296.00 | 888.00 | −408.00 |
| Regression | 288.00 | 89.00 | −199.00 |
| Release decision | 108.00 | 84.25 | −23.75 |
| Incident triage | 432.00 | 330.00 | −102.00 |
| Ceremonies | 5,868.00 | 5,868.00 | 0 |
| **Total** | **23,040.00** | **15,922.42** | **−7,117.58** |

Peer review now saves only €66/sprint: the pre-review's 15 minutes are almost eaten by the 10 EXTRA
minutes of reading agent diffs. Walk has the same figure.

**Sensitivity to the implementation split** (minutes the developer keeps of the baseline's 960,
always plus the 45 EXTRA; the agent takes the rest):

| Developer keeps | `implement-accept` €/sprint | Design | Δ vs baseline |
|---|---|---|---|
| 360 (37.5%) | 5,832.00 | 14,194.42 | −8,845.58 (−38.4%) |
| **480 (50%, shipped)** | **7,560.00** | **15,922.42** | **−7,117.58 (−30.9%)** |
| 600 (62.5%) | 9,288.00 | 17,650.42 | −5,389.58 (−23.4%) |
| 720 (75%) | 11,016.00 | 19,378.42 | −3,661.58 (−15.9%) |
| 960 (agent saves nothing) | 14,472.00 | 22,834.42 | −205.58 (−0.9%) |

Every 120 minutes the developer keeps moves the design by €1,728/sprint. Every 15 EXTRA minutes per
story moves it by €216/sprint.

**The case the old rule couldn't show, now much closer:** if the coding agent saves nothing, this
crawl is already within €206 of the baseline, and it costs **more** once the implementation slowdown
reaches **60 minutes per story** (205.58 ÷ 14.40 = 14.3 more on top of the 45). Before the
2026-09-25 repricing that threshold was 91 minutes. Declaring the review time on the other five
loops used up most of the margin.

### 5.3 Every approval costs money

The 12 surviving human steps are **€15,648/sprint, 98.3% of the design**, 57× the AI bill. The
approvals alone (the 7 checkpoints) are €9,780. Ceremonies are €5,868, now **36.9%** of the design
(25.5% in the baseline): automation shrank everything around them.

### 5.4 Crawl vs walk, like for like

Both documents now declare EXTRA on every step where review slowdown is real, at the same
per-occurrence rates (§3.2; walk also uses A2 for two ceremonies). So Compare's crawl → walk step is
now walk's moves and nothing else:

| Walk move (05 §5.3) | Human person-min | €/sprint |
|---|---|---|
| `story-approve` removed (−240 incl. 60 EXTRA); refinement +5 EXTRA/person/session (+70) | −170 | −204.00 |
| Standup digest; standup 15 → 9 min (incl. €1 API) | −480 | −575.00 |
| Retro data pack; retro 90 → 70 min (incl. €1 API) | −160 | −191.00 |
| `regression-review` removed (−70 incl. 10 EXTRA); `release-gate` +10 moved +5 EXTRA per person (+30) | −40 | −48.00 |
| **Walk − crawl** | **−850** | **−1,018.00 (−6.4%)** |

The same rates in both designs mean an error in them moves both totals together. The €1,018 barely
depends on them. What it does depend on is walk's own assumptions: 6 of 15 standup minutes are
recital, 20 of 90 retro minutes are data gathering, and refinement absorbs the PO's approval for 5
minutes a head. Compare will now read: baseline €23,040.00 → crawl €15,922.42 → walk €14,904.42.

---

## 6. The marks

### 6.1 `offFlow`: unchanged, 5

The same five ceremonies as the baseline, for the same reason (decision 29). Crawl may not remove or
merge them (41 §3.2(a)). No agent was added off flow, because an off-flow agent feeding an off-flow
gate would be an agent with no checkpoint after it, i.e. outside a loop.

### 6.2 `mustStayHuman`: 3, all new, all binding upward

| Step | Why |
|---|---|
| `planning` | The sprint commitment is a negotiation between the PO and the people doing the work. A model can propose a plan. It can't be the party that agreed to it. |
| `release-gate` | What it buys is four named people having looked at the risk list before a customer did. It's the one approval run will have to keep (§4). |
| `sprint-review` | Stakeholders reacting to working software in front of the team. A generated demo report is a different thing with the same name. |

**Deliberately not marked**, as messages to the walk and run designers:
- `review` (peer approval). Whether a person approves every PR at run is the central run question.
  Marking it in crawl would answer it by default.
- `standup`, `refinement`, `retro`. Walk may shorten, merge or remove ceremonies. Marking them here
  would forbid that three levels early. That would use the mark as a scope note, which isn't what
  it's for.

41 §3.4 invariant 4 says a mark set at crawl stays set at walk and run. These three are therefore a
bigger commitment than the old crawl's five were.

### 6.3 `riskMarks`: facts that follow the work

Carried from the **seed**:
- `prod-deploy`: `customer-facing`, `irreversible`. Unchanged.
- The seed's `support` carries `irreversible`, `personal-data`. Crawl splits that work in two, so
  the marks split with it:
  - `support` (agent): `personal-data`. It now reads the production logs.
  - `incident-decision` (gate): `irreversible`, `personal-data`. It owns the hotfix/rollback call
    and talks to the affected users.

New steps carry no marks unless a mark is a fact about them. `release-brief` drafts release notes,
but they reach nobody before `release-gate` reads them, so it isn't `customer-facing`. No mark
forced an approval, and none suppresses a rung (41 §3.4 invariant 3).

### 6.4 `toolKind`

Same as the seed: `linear` (board), `ci` ×3, `sentry`. Agents name their tier in `model`.

---

## 7. Figures to check the tool against on import (predicted, not yet run)

| Figure | Expected |
|---|---|
| Import warnings | **none**, under today's build and under decision 62's. Checked by reading `validatePipeline`, not by running it: v3 `format`; `purpose`, `process`, `level` valid; `iteration` `{sprint, 2}` + `runs` 12; one seat line with 1 subscription step (neither seat cross-warning fires); exact `MODELS` names; explicit `mode`s; no minutes on trigger/output, **and none on agent or tool steps** (decision 62's aggregated warning can't fire); `people` only on gates; `perIteration` only on work steps; `mustStayHuman` only on gates; `offFlow` only on gates; `toolKind` only on tools; valid risk-mark strings; the six `EXTRA minutes` entries are ordinary `{label, value}` string pairs; 26 unique ids; 21 conns, all endpoints exist, no self-links or duplicates; no x/y (autoLayout runs silently). The 2026-10-08 re-issue only deleted keys and fields and reworded `reasoning`. |
| Verdict bar, once decision 62 slice 1 ships | **This design €15,922.42/sprint**, ≈ €34,498.58/mo. No by-hand block. |
| … once slice 2 ships | plus **vs. Scrum SDLC — baseline (no AI): −€7,117.58/sprint**, chip **30.9% cheaper than the baseline** |
| Verdict bar in today's build (until slice 1 ships) | a meaningless "If done by hand" of €15,648.00 (gates only) and "2% dearer than by hand": the AI bill. Ignore it; Compare is right. |
| Human touchpoints chip | **12 human touchpoints** (slice 2: **· 12 in the baseline**) |
| Priciest node | `implement-accept`, €7,560.00, unique max |
| Seats row / breakeven | €230.77 / sprint; "Seats pay off from 16 runs / sprint — you're at 12", API cheaper by €50.77 |
| Active human effort | 217.33 person-hours / sprint (slice 2: "217 · 320 in the baseline") |
| Handoffs / pickups | **13 / 7** (baseline 9 / 7) |
| Analysis, Cost | 1 Cost concentration (`implement-accept`, 47.5%), 0 Cost lever (largest unmarked gate lever: standup at €720 = 4.5% < 10%), 23 Nothing flagged |
| Analysis, Oversight | C1 = 2 (`prod-deploy`; `incident-decision`, because the check walks only downstream of the step and a gate's own reading isn't counted). C2 = 1 (`support`). C3: 21 of 24 work steps state no risk marks. |
| Analysis, Gaps | all clear: every human step has minutes, every work step has `reasoning`, every tool has `toolKind`, `purpose` set, an output exists |
| Kept human by decision | 3 |
| Compare (group "Scrum SDLC") | Δ vs baseline: crawl **−€7,117.58**, walk −€8,135.58. If `03`'s JSON was also imported, it's a second crawl column (legal, 41 doesn't forbid two variants at one level), and the two can be told apart by name only. |
| ux/17 P2 | EXTRA echo on 6 cards; Cost finding "€1,092.00/sprint of this design's cost is declared EXTRA time … (6 steps)". |

---

## 8. Things the baseline pair itself got wrong, found while designing

### 8.1 `02-scrum-sdlc-baseline.json` and `scrumBaselinePipeline()` disagreed

When this was first written, the seed had seven fields the JSON lacked: `toolKind` on all five
tools, `riskMarks` on `prod-deploy` and on `support`. I followed the seed, since it's the one
Compare groups with. The walk design (05) records `02.json` as since re-synced to the seed. As of
2026-10-08 both lose the five tool minutes together (decision 62 §13).

### 8.2 Invariant 2 made this crawl carry the baseline's purpose verbatim

The original shared `purpose` said "…This is the floor the crawl/walk/run variants get measured
against, so it carries zero seats on purpose", which is a sentence about the baseline *document*,
false of this one (5 seats). The baseline's purpose has since been rewritten to describe the
process ("How a normal 8-person Scrum team runs a sprint: …"), and this JSON carries that text.

---

## 9. Challenge: arguing against this design

### 9.1 Revised in place: the implementation loop

**Draft 1** followed 41 §5's own example literally: `implement` (agent) → `review` (peer review as
the approval), with the 480 minutes the agent doesn't take moved into `review` (45 → 525). That
conformed, with one approval fewer (5). **It was wrong.** It turned an 8-hour owner's job (steering
the agent, rework from QA) into a peer reviewer's job, and the story lost its owner. A peer reviewer
who spends a day on someone else's story is doing that story. **Revised:** `implement-accept` holds
the owner's 480 minutes, `review` goes back to a peer approval, and `pr-prereview` takes the
reviewer's first read-through. Cost is unchanged (the minutes just moved). Approvals went from 5
to 6, handoffs from 11 to 13. The approval count is correct for crawl. The handoffs are the price.

**Second revision (41 §6, 2026-09-24).** The 45-minute review slowdown was an unpriced note in the
first version. It was declared and priced: +€648/sprint, and Δ went from −35.6% to −32.8%.

**Third revision (2026-09-25).** EXTRA declared on five more checkpoints at walk's rates:
+€444/sprint, and Δ went from −32.8% to −30.9%. Without it, Compare's crawl → walk step read
€444 − €84 = €360 more flattering to walk than walk's moves justify. That's the difference between
the old −€658 and the fair −€1,018, less the refinement EXTRA walk now declares under A2.

**Fourth revision (decision 62, 2026-10-08).** Agent and tool minutes withdrawn; no figure in the
design or in Compare moved. What the reader loses is the per-document "cheaper than by hand"
headline, which overstated this design's saving by €2,370/sprint.

### 9.2 Which approval could be cut, and what breaks?

Inside crawl, **none can**, and that's the finding. Every approval sits between an agent and
another agent, a tool feeding an agent, or the output. Cut one and an agent's output reaches another
agent unapproved, which fails 41 §3.2(c). The only way to drop an approval at crawl is to un-add its
agent too. So the question is really walk's. Walk (05) cut `story-approve` and `regression-review`,
and kept the rest. Its §9.2 argues both cuts and what breaks.

### 9.3 Over-automated

- **`qa-test` and `regression` assume a harness this team doesn't have.** An agent "driving staging
  through test cases" needs browser automation, test data and a stable environment. The baseline
  team runs the regression pass by hand *because* that harness doesn't exist. Building it is a
  one-off project the document has nowhere to record, so it's priced at zero.
- **`release-brief` saves €23.75/sprint** and adds two handoffs. It's there because at run the
  marked `release-gate` will read an agent's brief, and crawl is the place to start trusting that
  brief while four people still check it. On cost alone it wouldn't earn its place.
- **Peer review barely pays at crawl** (−€66/sprint): with 10 EXTRA minutes declared, the
  pre-review agent buys a better review, not a cheaper one. I kept it, because the priced argument
  for it was never the €66. It gives run the flag-accuracy evidence it needs for risk-routed review.

### 9.4 Under-automated

- **Ceremonies: €5,868/sprint, 37% of the design, untouched.** Crawl may not remove or merge them.
  It could retype refinement to `augmented` (AI splits and sizes, the team decides), which would be
  legal. I didn't, because an augmented meeting is assistance, not a loop, and it would blur what
  this level is testing. Walk inherits the biggest untouched cost in the document.
- **`story-write` at 25/20.** Story drafting is what models do best. 20 minutes of PO approval per
  story, 5 of them EXTRA, is generous. Walk removes it.

### 9.5 The strongest remaining objection: the whole Δ rests on one split, and the margin is now thin

The previous objection ("EXTRA declared only where the author looked") is answered: six of seven
checkpoints now carry it, the seventh is argued, and the rates match walk. What's left is sharper
for it:

- **88% of the Δ is one assumed split** (implementation 480/480). If the agent saves nothing,
  crawl is within €206 of the baseline, and 15 more minutes of implementation slowdown a story
  (60 in all) makes crawl the more expensive design. The document can now show crawl losing, and
  it no longer takes an implausible guess to get there.
- **Every EXTRA is ASSUMED, and the rates are shared with walk.** That's what makes crawl vs walk
  fair. It also means neither design is evidence for the other's rates.
- **Rollout cost** (the harness `qa-test` and `regression` assume, agent context setup,
  onboarding) still has no field at all. 41 §6.2 deliberately keeps it out of EXTRA.
- **Developer time steering the coding agent is folded into `implement-accept`.** That's honest
  here (the developer owns the story and is in the loop's approval step), but it's the same
  question parking-lot gap 5 raises for Trial-B: supervising an agent has no field of its own.

The design can *represent* a slower team. It can't tell you whether this one will be. Only measured
cycle time and review time can, and walk's `retro-data` step is the first variant that would
collect them.

---

## 10. Flagged as future, not requested

Nothing in this design needs machinery that doesn't ship today. The `EXTRA minutes` field is a
label convention inside `config.fields`. Things it wanted, all named as proposals in 41 §6.5 or
elsewhere:
- **A real design-only field** (41 §6.5 P3, `config.extraMinutes`). Its main motivation, the
  €1,092 by-hand distortion, went away with decision 62 (there is no by-hand figure left to
  distort). It would still make EXTRA machine-readable instead of a label convention, and it
  enters a money formula, so it raises the format question: walk machinery.
- **A Compare row for declared EXTRA** (41 §6.5 P2), so a reader sees how much of each Δ went on
  checking the automation: €1,092 crawl, €1,296 walk. It is also what makes decision 62's
  invariant 1 checkable at a glance. The card echo and Cost finding (ux/17 P2) cover one document
  at a time.
- **A level-conformance check** (41 §5, future; P4 adds the EXTRA reconciliation): "crawl with an
  agent outside a loop" is checkable from this JSON, and §1 did it by hand.
- **An approvals row in Compare** (41 §3.4 caveat): touchpoints read 12 = 12 and hide the fact that
  7 of crawl's 12 are approvals of agent work, while 7 of the baseline's 12 are people doing it.
- Per-node rates (BL-007b) and cycle time (parking lot) as before. The second is the only thing that
  could settle §9.5.

*Design artifact only. Nothing here authorizes a change to the product's import, schema, analysis or
render code.*
