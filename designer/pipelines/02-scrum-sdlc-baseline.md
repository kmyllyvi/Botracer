# Pipeline design: Scrum SDLC — baseline (no AI)

> Owner: hal · For: BL-007 "First move" (no use-case doc; the brief is
> `backlog.md` → BL-007)
> Ambition level: **`baseline`** — this is the *baseline*, the floor that crawl / walk / run get
> compared against. Written as `level: "baseline"`, per [decision
> 22](../docs/design/decisions/22-baseline-documents-and-honest-categories.md); see §6.1 (superseded — the
> gap it named is now closed).
> Importable document: [`02-scrum-sdlc-baseline.json`](02-scrum-sdlc-baseline.json)
> Contract: decision [16 — iterations and people](../docs/design/decisions/16-iterations.md). This is its
> first real use outside the acceptance example.
> **Re-issued 2026-10-08 under [decision 62](../docs/design/decisions/62-by-hand-minutes-on-agent-steps.md):**
> the five tool steps no longer carry `manualMinutes`, and their "By-hand counterfactual" fields are
> gone. Tool steps carry no minutes any more; only human time is priced, and a saving is measured
> against this document from Compare. **Design cost unchanged: €23,040.00/sprint.** §3.2–§3.4 and
> §6.4–§6.5 are updated; the built-in seed gets the same edits (decision 62 §13).
> **Scope: baseline only.** Crawl, walk and run are deliberately not designed here — designing
> them now would prejudge which human steps are negotiable.

## Summary

A normal 8-person Scrum team, two-week sprints, 12 stories a sprint, no AI anywhere. Every
judgement, every conversation and every line of code is a person; the only non-human steps are
the deterministic tooling a 2020s team already has (ticket board, CI, auto-deploy to staging,
one-click production promotion, alerting). The design bets that stacked cadences — per story,
per day, per sprint, per release — are what makes a Scrum process recognisable, and that if
the tool can hold those four at once it can hold the real thing.

The trade-off that defines it: **the whole process is priced at one blended €72/h rate with head
counts but no roles.** That keeps it inside today's engine and makes it comparable across the
three later variants, at the cost of being wrong about every individual meeting — a sprint review
with two stakeholders in it does not cost the same per minute as a developer's afternoon.

The headline number that should surprise nobody and does anyway: **€23,040 per sprint, of which
€13,824 is one node** (implementing stories) **and €5,868 is ceremonies and reviews.** A quarter
of the team's priced sprint goes to talking about the work.

---

## 1. The team, the cadence, the rate

**Team (stated explicitly, because it drives every `people` value):**

| role | heads | notes |
|---|---|---|
| Product Owner | 1 | writes stories, runs refinement, attends everything |
| Scrum master | 1 (50% allocated) | counted as a whole head in ceremonies — they are fully in the room when they are in the room |
| Developers | 5 | one of them acts as tech lead at the release gate |
| QA engineer | 1 | named, embedded in the team, tests every story |
| **Total** | **8 heads, ~7.5 FTE** | plus ~2 stakeholders who attend the sprint review only |

**Cadence.** Two-week sprint, 10 working days. `iteration: { name: "sprint", weeks: 2 }`, so
`iterationsPerMonth = (52/12) / 2 = 13/6 = 2.1667`. Releases go to production every **other**
sprint.

**`runs = 12` stories per sprint.** Defence: 5 developers × 10 days ≈ 400 nominal dev-hours; after
ceremonies (~50 h of dev time), review (~9 h) and interruptions, roughly 240 h of implementation
capacity remains. At an average of 16 focused hours per story that is ~15 stories; 12 leaves
honest slack for the spillover and unplanned work every real team has. It is also in the band
(8–14) where a 5-dev team's velocity actually sits when stories are sized to 1–3 days.

**`rate = 72` €/h, blended, loaded.** A senior EU developer at ~€75k gross costs ~€110k loaded
(employer contributions + overhead) over ~1,550 productive hours ≈ €71/h; a PO sits a little above
that, a QA engineer a little below. €72 is the mean, rounded to the value that makes one
person-minute exactly **€1.20** — which makes every figure below checkable in your head. The
precision of a blended rate is fake anyway.

**Blending is a known distortion, stated up front.** A PO, five devs and a QA lead do not cost the
same per hour, and `config.people` makes it louder, not quieter: "8 people × €72/h" is a sentence
about no one. This is BL-007b, not built.
It matters most in the *later* comparison, because automation removes cheap attendance minutes
(standup) before it removes expensive judgement minutes (release go/no-go), so a blended rate will
systematically **over**-report what crawl→run saves.

---

## 2. The pipeline

19 nodes: 1 trigger, 12 human-actor (`gate`), 5 tool, 1 output. **Zero agent and zero augmented
nodes, and `subscriptions: []`** — the clean floor the brief asked for.

Cadence legend: *inherit* = no `perIteration`, so the step happens `runs` = 12 times per sprint.

| # | Node | Type | Stage | What it does | Role / who | min ea. | people | times / sprint |
|---|---|---|---|---|---|---|---|---|
| 1 | Sprint boundary / story raised | trigger | plan | sprint starts, story arrives in the backlog | — | — | — | — |
| 2 | PO writes and scopes the story | gate | plan | story, acceptance criteria, scope | PO | 40 | 1 | inherit (12) |
| 3 | Backlog refinement session | gate | plan | clarify, size, split upcoming stories | PO + 5 devs + QA | 45 | **7** | **2** |
| 4 | Sprint planning | gate | plan | sprint goal, pull stories, plan first days | whole team | 180 | **8** | **1** |
| 5 | Ticket system: board & transitions | tool | build | Jira/Linear states, auto transitions from PR events | — | — | — | inherit (12) |
| 6 | Daily standup | gate | build | 15-minute daily sync | whole team | 15 | **8** | **10** |
| 7 | **Implement the story** | gate | build | design, code, unit tests, rework | Developer | 960 | 1 | inherit (12) |
| 8 | Peer code review | gate | build | read the diff, comment, approve | 2nd developer | 45 | 1 | inherit (12) |
| 9 | CI: build, tests, lint, SAST | tool | test | runs on every push, deterministic | — | — | — | inherit (12) |
| 10 | Auto-deploy to staging on merge | tool | test | artifact built and deployed, no human step | — | — | — | inherit (12) |
| 11 | QA verifies the story | gate | test | exploratory + acceptance testing on staging | QA engineer | 90 | 1 | inherit (12) |
| 12 | Manual regression pass | gate | test | scripted end-to-end pass on the release candidate | QA + 1 dev | 240 | **2** | **0.5** |
| 13 | Release go/no-go | gate | deploy | ship or hold the release candidate | PO, SM, tech lead, QA | 45 | **4** | **0.5** |
| 14 | Promote build to production | tool | deploy | one-click promotion, migrations, rollback | — | — | — | **0.5** |
| 15 | Alerting and dashboards | tool | operate | thresholds, error rates, paging | — | — | — | **1** |
| 16 | On-call triage of production issues | gate | operate | page → reproduce → hotfix or backlog | Dev on rotation | 60 | 1 | **6** |
| 17 | Sprint review / demo | gate | operate | demo the increment, collect feedback | team + ~2 stakeholders | 90 | **10** | **1** |
| 18 | Sprint retrospective | gate | operate | inspect and adapt the way of working | whole team | 90 | **8** | **1** |
| 19 | Increment in production | output | operate | definition of done | — | — | — | — |

On `gate` nodes `manualMinutes` is **per person, per occurrence**, and `people` multiplies it.
Tool nodes carry no minutes (decision 62): nobody spends time on them in this process. Their
`perIteration` is kept as a stated fact about how often they run; it enters no money formula.

**Connections (fixed by [decision 29](../docs/design/decisions/29-off-flow-steps.md), 2026-09-17): 14 edges,
one chain plus one honest boundary edge into the output.** `refinement`, `planning`, `standup`,
`sprint-review` and `retro` are now marked `config.offFlow: true` — see §6.2, which this decision
resolves.

```
sprint-start → story-write → ticket-board → implement → review → ci → staging-deploy
  → qa-test → regression → release-gate → prod-deploy → alerting → support → increment
prod-deploy → increment
off flow, unconnected: refinement · planning · standup · sprint-review · retro
```

`x`/`y` are omitted; `autoLayout()` places it, and the stage tags make it sort plan → build →
test → deploy → operate — an off-flow node ranks 0 and so sorts to the top of its own stage lane.
This was previously 19 edges with **eight** of them fiction (§6.2's original count of six was an
undercount — see below); the eight invented edges are gone and two real edges
(`story-write → ticket-board`, `ticket-board → implement`) replace the chain that was standing in
for them, plus one honest edge (`prod-deploy → increment`) that changes no figure.

### Why each cadence is what it is

- **Per story (inherit `runs`)** — story writing, implementation, code review, QA, the board, CI,
  staging deploy. These genuinely happen once per story, which is what `runs` means here.
- **Per day (`perIteration: 10`)** — standup only. 10 working days in a two-week sprint; the
  team still stands up on planning day.
- **Per sprint (`perIteration: 1`)** — planning, sprint review, retro, plus alerting as a
  once-per-sprint lump of ambient tool activity. Refinement is **twice** a sprint (`2`), which is
  what a team with a 12-story sprint actually needs to keep a groomed backlog.
- **Per release (`perIteration: 0.5`)** — regression pass, release go/no-go, production promotion.
  The team releases every *other* sprint, so each of these happens 0.5 times per sprint. The money
  is right; the picture is not (§6.7).
- **Per incident (`perIteration: 6`)** — on-call triage. A cadence of its own, driven by production
  traffic rather than by stories. This is exactly the case decision 16 §6 says `perIteration` is
  for: a *different cadence*, not a probability. (A probability — "15% of stories need a hotfix" —
  would be shaded into an inheriting step's average minutes instead.)

---

## 3. Cost, hand-computed

Rate €72/h ⇒ **€1.20 per person-minute**. Every gate's cost is `minutes × people × count × €1.20`.
There are no agent nodes, so there is no subscription-vs-API table and no breakeven: the ledger's
Seats row is €0 and `subscriptionSummary().breakeven.kind` should be `"none"`.

### 3.1 Human-actor (gate) nodes — this is the entire design cost

| Node | min | × people | × times | person-min / sprint | €/sprint |
|---|---|---|---|---|---|
| PO writes and scopes the story | 40 | 1 | 12 | 480 | **576** |
| Backlog refinement session | 45 | 7 | 2 | 630 | **756** |
| Sprint planning | 180 | 8 | 1 | 1,440 | **1,728** |
| Daily standup | 15 | 8 | 10 | 1,200 | **1,440** |
| Implement the story | 960 | 1 | 12 | 11,520 | **13,824** |
| Peer code review | 45 | 1 | 12 | 540 | **648** |
| QA verifies the story | 90 | 1 | 12 | 1,080 | **1,296** |
| Manual regression pass | 240 | 2 | 0.5 | 240 | **288** |
| Release go/no-go | 45 | 4 | 0.5 | 90 | **108** |
| On-call triage | 60 | 1 | 6 | 360 | **432** |
| Sprint review / demo | 90 | 10 | 1 | 900 | **1,080** |
| Sprint retrospective | 90 | 8 | 1 | 720 | **864** |
| **Total** | | | | **19,200** (= 320 person-hours) | **€23,040** |

### 3.2 Tool nodes — zero cost, no minutes

A `tool` costs €0 and, since decision 62, carries no `manualMinutes`. Until 2026-10-08 each of the
five carried an invented "what this would take by hand" figure (15, 45, 15, 90, 120 combined
minutes; €1,278/sprint in all), which the tool showed as a *tooling dividend*. That figure informed
no decision this tool helps make, inflated every variant's per-document saving by the same
constant (§6.4), and is withdrawn. If a team wants to record what its tooling saves, it belongs in
a tool step's `reasoning`, as text.

### 3.3 Totals

`ipm = (52/12) / 2 = 13/6 = 2.1667` sprints per month.

| | per sprint | per month (× 13/6) |
|---|---|---|
| **This process** (€0 seats + €23,040 of gates) | **€23,040** | **€49,920** |

There is no saving on this document, by design: it is the baseline. A variant's saving is its
design cost minus this €23,040, shown as Compare's Δ (and, once decision 62 slice 2 ships, beside
the variant's own verdict bar).

Cross-checks:
- design ÷ rate = 23,040 / 72 = **320 person-hours/sprint** = the gate person-minute total ÷ 60 ✓
- 23,040 / 6 = 3,840; × 13 = 49,920 ✓

### 3.4 Figures to check the tool against on import

> **Revised by [decision 22](../docs/design/decisions/22-baseline-documents-and-honest-categories.md), §5/§8,
> 2026-09-16, and again by [decision 62](../docs/design/decisions/62-by-hand-minutes-on-agent-steps.md),
> 2026-10-08.** The pre-decision-22 figures (€24,318 → €23,040 → €1,278/sprint, "12 (was 17)",
> "1 Bottleneck / 16 Good") are history; decision 62 removed the €1,278 they rested on.

| figure | expected |
|---|---|
| Verdict bar | **This process · €23,040/sprint**, secondary €49,920/mo. No arrow, no percentage, no saving block. Frame note: "Baseline — this process as it runs. Nothing to compare it against yet." |
| Top "Est. cost" chip | €23,040 / sprint (unchanged — never a comparison) |
| Human touchpoints | **12** |
| Priciest node (highlight + callout) | **Implement the story**, €13,824, unique max (`#costCallout` unchanged — a composition statement, not a savings one) |
| Seats row / breakeven | €0.00 / sprint, no breakeven (`kind: "none"`) |
| `uniformRuns()` | **false** (there is an iteration and own counts) |
| Active human effort | **320 person-hours / sprint** — one figure, not an arrow |
| Per-minute price | €1.20 × 12 = **€14.40 / sprint** |
| Handoffs / pickups | **9 / 7** (fixed by decision 29, was 14 / 12 over 19 edges before B3 — see §6.2) |
| Analysis categories | **1 Cost concentration** (Implement, 13,824/23,040 = **60%**), **16 Nothing flagged**, **0 Cost lever** |
| Cost-concentration row's own lever | **shown, not hidden** (decision 22 §4.3): Implement's lever is €6,912/sprint (30% of design) |
| Why no "Cost lever" row | the 10% lever threshold is €2,304/sprint; the next-biggest gate→augmented lever is Sprint planning at €864 (3.8%). Implement's lever clears it (€6,912, 30%) but Cost concentration takes precedence |
| Ledger | 17 work-step rows: twelve solid gate bars, five tool rows at €0 with no bar. No hollow "by hand" bars (decision 62, once built) |
| Import warnings | **none expected**, under today's build and under decision 62's (no agent/tool `manualMinutes`; fractional `perIteration` is legal; there is no fractional `people`) |

---

## 4. Where the money actually is

Not a finding the tool produces — a finding the tool *lets you produce*, which is the point.

| bucket | €/sprint | share of design |
|---|---|---|
| Building software (implement + review) | 14,472 | 62.8% |
| Ceremonies (refinement, planning, standup, review, retro) | 5,868 | **25.5%** |
| Quality (QA per story + regression) | 1,584 | 6.9% |
| Product definition (story writing) | 576 | 2.5% |
| Running it (on-call) | 432 | 1.9% |
| Release decision (go/no-go) | 108 | 0.5% |

**A quarter of the priced sprint is meetings**, and the two cheapest-looking ones are not the
cheap ones: standup is €1,440/sprint (€37k/year) because 15 minutes × 8 people × 10 days is 20
person-hours. Sprint planning at €1,728 costs more than the entire QA effort on every story in
the sprint. That is the number a team argues about in the abstract for years, and the single
strongest argument for this whole tool existing.

---

## 5. Sanity check the tool cannot do for you

320 design person-hours per sprint against a team with **~490 nominal person-hours** (7.5 FTE ×
10 days × 6.5 h). So this document models about **65% of what the team is paid for**. The missing
35% is real — context switching, email, hiring, incident follow-up, learning, the 1:1s, the
all-hands — and there is nowhere in the document to put it.

Two consequences, both worth saying out loud before anyone quotes a number from here:

1. **€49,920/month is not what this team costs.** It is what this *process* costs. Payroll is
   roughly €75k/month. Anyone reading the verdict bar as a budget line will be a third low.
2. **The tool will happily price a design that does not fit in the sprint.** Raise `runs` to 25
   and it computes a perfectly confident €40k/sprint for work 5 developers cannot do. There is no
   capacity constraint anywhere in the engine — which is correct for a costing tool and is the
   first thing a scrum master will try to break it with.

---

## 6. Where the tool fought back

The real output of this trial. Ordered by how much it hurt.

### 6.1 There is no `level: "baseline"` — **resolved 2026-09-16**

> **Resolved by [decision 22](../docs/design/decisions/22-baseline-documents-and-honest-categories.md), shipped
> the same day.** `LEVELS` gained `"baseline"` as a fourth, first value — behavioural, not
> cosmetic: it suppresses the savings frame (§2 of that decision) as well as labelling the pill.
> This document now carries `"level": "baseline"`. The paragraph below is left as the historical
> record of the gap found; decision 22 §3.5 records why `level` (not lineage) was the switch chosen
> for crawl, and what changes when BL-007a's lineage field lands.

`LEVELS` is `crawl | walk | run`. The thing all three are measured *against* has no name in the
vocabulary. I used `level: ""`, which is legal and silent, but it renders as "—" in the Analysis
pill and gives the pipeline select no marker at all. The one document in the set that BL-007a's
comparison most needs to identify — the source — is the one the schema cannot label.
**Fix is cheap and is squarely BL-007a's business**, not a new field: either a fourth `LEVELS`
value or the lineage field BL-007a already needs (a variant that points at its source implies the
source).

### 6.2 Ceremonies are not in the flow, but the canvas only has flow — **resolved 2026-09-17**

> **Resolved by [decision 29](../docs/design/decisions/29-off-flow-steps.md) / [`ux/12`](../docs/design/ux/12-off-flow-marker.md),
> built by `data` 2026-09-17** (log: [decision 30](../docs/design/decisions/30-off-flow-shipped.md)).
> `config.offFlow` — an explicit, author-set boolean, never inferred from connection count — marks
> a step that runs on its own clock. `refinement`, `planning`, `standup`, `sprint-review` and
> `retro` now carry it; the Analysis view excludes all of a marked node's edges from Handoffs and
> Pickups and suppresses the Dead-end/Orphan flags on the marked node itself. **Handoffs now read
> 9 (was 14), Pickups 7 (was 12).**

This was the sharpest finding in this document. Standup, planning, review, retro and refinement do
not consume the story's output or produce its input. They happen *around* the flow. The canvas
offered exactly one relationship — a directed edge, meaning "then this" — so this design had two
bad options at the time it was written:

- **Wire them into the chain** (what I did, originally). It kept the graph connected and made
  `autoLayout()` produce something readable, at the price of **eight invented edges** — my
  original count of six (`story-write → refinement`, `refinement → planning`, `planning →
  ticket-board`, `ticket-board → standup`, `standup → implement`, `prod-deploy → sprint-review`)
  was itself an undercount; decision 29 §5.2 found two more (`sprint-review → retro`,
  `retro → increment`) carrying the sprint-end pair onward to the output. Nothing hands off to a
  standup. The consequence was not cosmetic: the Analysis view's **"Handoffs" and "Pickups in the
  process graph" were actively wrong** — 7 of the 14 handoffs and 6 of the 12 pickups described
  something that doesn't happen.
- **Leave them as disconnected islands.** Also legal (`conns` need not cover every node) and more
  honest, but `autoLayout()` then stacked five rankless nodes in a column and the picture was
  worse — until decision 11's stage-primary sort made that no longer true (§5.5 of decision 29):
  with every node stage-tagged, the five off-flow ceremonies each sort to the top of their own
  stage lane instead of piling into one column.

What was missing was a second kind of relationship — "this step runs alongside the process, on its
own clock" — which `config.offFlow` now supplies at the node level rather than the edge level (the
honest per-edge version would need `conns` to carry ids and metadata it doesn't have — refused for
crawl, decision 29 §1.3/§3.2). The known, accepted cost: an author with one real handoff and one
cadence edge on the same node has to split it into two nodes (decision 29 §3.2), and the
per-edge-frequency limitation this raised against sprint planning specifically (§8 item 1 of
decision 29 — "sprint planning genuinely gates the sprint's work") was accepted by Kimmo as a
known crawl limitation rather than blocking the fix.

### 6.3 `people` is a head count, not a roster

I can say eight people attend planning. I cannot say *which* eight. Every gate carries a "Typical
role" free-text field that the engine never reads, so the question a scrum master actually asks —
*"how much of the PO's sprint is meetings?"* — is unanswerable by construction. Combined with the
single blended rate (§1), the tool knows the *size* of every meeting and nothing about its
*composition*. The 10-person sprint review, where two attendees are stakeholders who probably cost
more than a developer, is priced identically to a 10-developer meeting.

### 6.4 Tool `manualMinutes` is counterfactual archaeology, and it silently becomes "savings" — **closed 2026-10-08**

> **Closed by [decision 62](../docs/design/decisions/62-by-hand-minutes-on-agent-steps.md).** Decision 22
> (2026-09-16) kept the field and suppressed the saving on baselines only; the "inherited unchanged
> by crawl, walk and run" half stayed open. Decision 62 withdraws `manualMinutes` from agent and
> tool steps altogether and measures every saving against this document from Compare, so there is
> no constant left to inherit. The five tool minutes are removed from this file and from the seed.
> The paragraphs below are the historical record.

A design with **zero AI in it reports a 5% saving**, €1,278/sprint. That figure is entirely made of
five numbers I invented about how long CI, deploys and the board would take by hand — work no one
on this team has done by hand in a decade. There is no way to check them and no one to ask.

It gets worse in the comparison this baseline exists for: that €1,278 will be **inherited by
crawl, walk and run unchanged**, so every variant's headline saving carries a constant that has
nothing to do with AI. The alternatives are both bad: set tool minutes to 0 and the team's real
tooling dividend vanishes from the picture; keep them and the floor is not zero, which is what the
brief asked for. **I kept them and am naming it.** The underlying gap is that the document has one
word — `manualMinutes` — for two different claims: *"this is what a person spends today"* (true,
observable, on gates) and *"this is what a person would have spent before we automated it"*
(a counterfactual, on tools).

### 6.5 `manualMinutes` means two different things, and it bit on the first document — **closed 2026-10-08**

> **Closed by [decision 62](../docs/design/decisions/62-by-hand-minutes-on-agent-steps.md)**, which retires
> decision 16's "combined minutes on agent/tool" limitation rather than fixing it: agent and tool
> steps carry no minutes, so there is no combined figure to hand-multiply. A variant that turns the
> standup into an agent now says what the agent takes over in its `reasoning`, and the cross-variant
> invariant (41 §3.4, as restated by 62 §4.2) is an inequality over the human time the designs
> actually pay, readable from Compare.

Decision 16 §10.1 predicted this and accepted it for crawl. Confirming: it bites. On my five tool
nodes the value is combined person-minutes, so `staging-deploy: 15` could be one person for 15
minutes or three people for 5, and the card cannot tell you which. Worse for the later variants:
the moment a walk/run design turns the standup into an agent, the author has to hand-multiply
`15 × 8 = 120` into that agent's `manualMinutes` — the exact by-hand arithmetic BL-006 existed to
remove — and the cross-variant person-minute invariant depends on them getting it right with no
check anywhere.

### 6.6 "Human actor" is one type doing two jobs

Twelve gates: nine are people **doing work** (implement, QA, review, triage, story writing) and
three are people **making a decision** (release go/no-go, and arguably planning and refinement).
The engine treats them identically, and the Analysis ladder will cheerfully offer the same
gate→augmented-at-50% rung to a 45-minute four-person go/no-go call as to a 16-hour implementation.
`GATE_MINUTES_GUARD` (5 min) exists to catch exactly this and does not fire, because a real release
decision is 45 minutes, not 3. The ladder's rung is arithmetically fine and semantically empty:
"halve the human share of a go/no-go decision" is not a thing.

### 6.7 Fractional counts are right about money and wrong about reality

`perIteration: 0.5` on the regression pass, the release gate and the production promotion is the
only way to price a two-sprint release cadence, and it produces the correct €/sprint. But the
Analysis sentence will read *"240 min × 2 people × 0.5 / sprint"*, which describes nothing
that happens. Half a regression pass is not a thing either. This is the same class of fiction as
seats-per-sprint (decision 16 §10.6), which was solved with a "≈" — the same honesty marker would
help here, on any step whose count is not a whole number.

### 6.8 No rework loops, so three numbers are hiding in one

Code review bouncing back to implement; QA failing a story; a release held at go/no-go. All three
exist, none is expressible. I folded them into averages: `implement: 960` silently contains "plus
the rework that comes back", `review: 45` silently contains "including one round of back-and-
forth". This is honest enough for a baseline and matches what
BL-007c predicts — **the fake
is sufficient here, so BL-007c should stay unbuilt**. The cost is legibility: nobody reading the
card can tell that 960 is three estimates in a trench coat, and the canvas draws a graph with no
cycles over a process that is mostly cycles.

### 6.9 One `runs` asserts uniformity that no backlog has

Every inheriting step happens exactly 12 times: every story is written by the PO, reviewed once
and QA'd once. In reality a chunk of stories skip QA, some get two reviewers, and a 13-point story
and a 1-point story are both "one run". The escape hatch (decision 16 §6) is to shade average
minutes down for a partial-coverage step — which fixes the money and lies about the minutes, so
the "90 min" on the QA card stops being a duration anyone recognises.

### 6.10 Team composition lives in prose

The single most load-bearing input to this document — 1 PO, 1 SM, 5 devs, 1 QA — appears in a
free-text field on the trigger node and in §1 of this file. Nothing in the engine reads it, nothing
validates `people: 10` on the sprint review against a team of 8, and the three later variants can
drift to different team sizes with no warning. For a document whose whole premise is *"what does
this cost in people"*, the people are not in the schema.

**What did *not* fight back, worth recording:** `iteration` + `perIteration` + `people` held four
stacked cadences (story / day / sprint / release) and a fifth off-cadence one (incidents) without
a single fudge. Before BL-006 this document was not writable. The validator should accept it
clean, first try, with no warnings. That is the thing BL-006 was for, and it worked.

---

## 7. The challenge: argue against this design

### What a real scrum master would say is wrong with it

1. **"Your sprint planning is 3 hours."** At the Scrum Guide's limit for a two-week sprint, and
   above what most teams actually spend (90 min is common once the backlog is refined — and I gave
   this team *two* refinement sessions, which should have bought planning down). Defensible but at
   the high end. Halving it removes €864/sprint.
2. **"Nobody does all of this."** This team does refinement twice, a full retro, a demo with
   stakeholders, and a standup every single day, every sprint. A representative team skips the
   retro when the sprint runs late and turns half the standups into Slack threads. The baseline
   models Scrum as written, not Scrum as practised, which makes the ceremony total (€5,868) a
   ceiling rather than an average.
3. **"Your QA is double-counted."** An *embedded* QA engineer is in the room while the story is
   built; some of that 90 min is inside the developer's 960. I kept them separate because they are
   separate touchpoints, but the total is probably 5–10% high.
4. **"One reviewer, 45 minutes, no bounce."** Optimistic on a team that requires review. Two
   approvals is common; a real review round-trip on a 2-day story is closer to 60–90 min across
   both people.
5. **"Six incidents a sprint is a number you made up."** It is. So is the 2-stakeholder sprint
   review. (This item used to list the five tool counterfactuals of §6.4 too; decision 62 withdrew
   them.)
6. **"Releasing every other sprint contradicts auto-deploy on merge."** A team with CI, staging
   auto-deploy and one-click promotion is usually *capable* of continuous delivery and held back by
   something outside the team (a compliance window, a customer's change calendar). I asserted the
   slower cadence without naming the reason. A CD team would set those three steps to inherit
   `runs` and the manual regression pass would mostly disappear.

### Where it is unrealistic in the direction that flatters it

- **12 stories × 16 focused hours is a smooth backlog.** Real velocity is lumpy; the mean is right
  and the distribution is invisible.
- **No spillover.** Every story completes in the sprint it starts.
- **No discovery, no design, no stakeholder management, no hiring.** 65% of paid time is missing
  (§5), and the missing third is disproportionately PO and scrum-master time — the two most
  expensive heads.

### The gate I would cut, and what breaks

**Release go/no-go (€108/sprint).** It is the cheapest human step in the document by a factor of
four, and on a team that already has CI, automated regression and one-click rollback, a 45-minute
four-person meeting to decide whether to press a button is pure ceremony. Cut it and you save
€2,808 a year.

**What breaks:** nothing financial, and that is the trap. The go/no-go is not bought with its 45
minutes; it is bought with the fact that four named people, one of them the PO, looked at the risk
list before a customer did. Remove it and the *first* bad release has no one who can say they
decided — which is an accountability structure, not a cost. **This is the clearest case in the
document for `config.mustStayHuman`, and I deliberately did not set it**, here or anywhere: a
baseline records what the team does, and marking steps as un-automatable is a judgement about the
*future* that belongs to crawl/walk/run. Every variant designer should have to argue for it.

If you want a gate cut on cost grounds instead, the honest target is **the standup** (€1,440/sprint,
11× the release gate), and the answer is the same shape: what it buys is not status — a board buys
status — it is eight people noticing the same problem on the same morning.

### The strongest argument against this design as a whole

That a baseline drawn by a model from a brief, however carefully, is **a plausible team rather than
this team**. Every number above is defensible and none is measured. The document's value is not the
€23,040 — it is that the shape held, and that a real team can now replace twelve numbers with their
own and get an answer about themselves. Until someone does that, treat §3 as a worked example, not
a finding.

---

## 8. Importable JSON

[`02-scrum-sdlc-baseline.json`](02-scrum-sdlc-baseline.json) — `format: "gate-and-ledger/v3"`,
19 nodes, 14 conns, `subscriptions: []`, no `x`/`y` (let `autoLayout()` place it), every node
stage-tagged, no `manualMinutes` on any tool step (re-issued 2026-10-08, decision 62). Import or
paste it; expect **no warnings**, and check it against §3.4. The built-in seed
(`scrumBaselinePipeline()`) gets the same edits, listed in decision 62 §13.

*Design artifact only. Nothing here authorizes a change to the product's import or schema code.*
