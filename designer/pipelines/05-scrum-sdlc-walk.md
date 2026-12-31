# Pipeline design: Scrum SDLC — walk (five people, three approvals, only the daily stays)

> Owner: hal · Date: 2026-10-19 · For: Kimmo's request (2026-10-19) to redesign walk and run "to be
> more aggressive on automation and cost saving", plus his family rule of the same day: *"team is on
> ~20$ plan always on crawl, moving to 100$ plan on walk BUT the team size gets smaller as more work
> goes to agents. At walk level team gives up scrum seremonies (only daily stays thoughout)"*.
> **Replaces in place** the walk of 2026-09-25 (re-issued 2026-10-08), €14,904.42/sprint. That
> version is in git history; §0 says what changed and why.
> Ambition level: **`walk`** ([decision 41](../docs/design/decisions/41-level-definitions.md) §3.2).
> Designed against: [02 baseline](02-scrum-sdlc-baseline.json) (= the seed) and
> [04 crawl](04-scrum-sdlc-crawl.md), **repriced under Kimmo's seat rule** (§5.1; 04's files are not
> edited by this change). Run: [10-scrum-sdlc-run.md](10-scrum-sdlc-run.md).
> Importable document: [05-scrum-sdlc-walk.json](05-scrum-sdlc-walk.json), `gate-and-ledger/v3`.
> Checked by hand against `validatePipeline` for zero warnings (§7). **Not run:** I can't run the tool.

## Summary

The bet: **a person approves intent, a person reads every change before it enters main, and a
person decides each release. Everything else moves on unapproved, and the team is five, not eight.**
Agents draft and size the stories, write the acceptance tests before the code, build against them,
pre-review, test on staging, run the regression and triage incidents. Kimmo's rule removes four of
the five ceremonies; only the daily stays.

| | per sprint | per month (× 13/6) |
|---|---|---|
| **This design** | **€6,611.77** | **≈ €14,325.50** |
| Baseline (02 / seed) | €23,040.00 | €49,920.00 |
| Crawl (04), repriced to ~$20 × 8 seats (§5.1) | €15,765.50 | ≈ €34,158.58 |
| Walk of 2026-09-25 (replaced) | €14,904.42 | ≈ €32,292.91 |
| **Δ vs baseline** | **−€16,428.23 (−71.3%)** | **≈ −€35,594.50** |
| **Δ vs crawl** (repriced) | **−€9,153.73 (−58.1%)** | **≈ −€19,833.08** |
| Δ vs crawl as shipped (€15,922.42) | −€9,310.65 (−58.5%) | |
| Δ vs the replaced walk | −€8,292.65 (−55.6%) | ≈ −€17,967.41 |
| Δ walk → run ([10](10-scrum-sdlc-run.md)) | run is −€3,797.15 (−57.4%) | ≈ −€8,227.17 |
| **Approvals** (checkpoints every story passes) | **3** | crawl 6, replaced walk 4, run 1 |
| **Checkpoints** (in-flow gate/augmented) | **5** | crawl 7, run 3 |
| Human touchpoints (Compare) | **8** | baseline 12, crawl 12, run 5 |
| Handoffs / pickups | **9 / 5** | baseline 9 / 7, crawl 13 / 7, run 7 / 5 |
| Active human effort | **88.5 person-hours** | baseline 320, crawl 217.3, run 33.0 |
| Declared EXTRA (priced) | 977.5 person-min, **€1,173.00** (17.7% of the design), 6 steps | crawl €1,092 |
| AI bill | **€239.77** (3.6%): seats €230.77 + API €9.00 | crawl €117.50 repriced, run €438.62 |
| Team assumed | **5**: PO, tech lead, 2 developers, QA | baseline/crawl 8, run 2 |

**Where the money comes from.** €4,466 of the cut against the replaced walk is ceremonies (Kimmo's
rule plus a smaller team). €3,456 is one changed assumption: the coding agent takes 75% of
implementation, up from crawl's 50%. **At crawl's 50%, this walk costs €10,067.77**, still
−€5,697.73 (−36.1%) against the repriced crawl. That is walk's structural gain on the same guess.

**The trade-off that defines it:** walk is now Kanban with agents, not Scrum. No sprint goal, no
review with stakeholders, no retro. The PO's per-story approval is the only place intent meets a
person, and the daily is the only place the team meets.

---

## 0. What changed from the 2026-09-25 walk, and why

The old walk held two things fixed on purpose: crawl's 480/480 implementation split, so that walk's
difference came only from walk's moves, and every expensive approval. Both made it honest and both
made it timid: €1,018 under crawl. Kimmo asked for more.

| Move | 2026-09-25 walk | This walk | €/sprint vs old |
|---|---|---|---|
| Ceremonies (Kimmo's rule) | refinement, planning ⚑, standup 15 → 9, review ⚑, retro 90 → 70 | **daily only**, 12 min, 5 people | −4,466.00 |
| Developer's acceptance + peer review | two approvals, 525 + 40 min | **one approval, `pr-review`, 300 min** | −3,606.00, of which −3,456.00 is the 50% → 75% split |
| QA sign-off | approval, 60 min per story | **removed**: `qa-test` moves on unapproved, failures go to `qa-issue` (issue report, 3/sprint), exploration moves to `qa-explore` (off flow, 240 min/sprint) | −600.00 |
| PO's story approval | merged into refinement | **back as `story-approve`** (refinement is gone) | +285.60 |
| Incidents | every incident to the on-call | **agent closes the 3 of 6 that need no production change** | −159.00 |
| Release | 4 people | 3 (no scrum master) | −35.25 |
| Keeping the agents working | not modelled | **`agent-upkeep`, 240 min, all EXTRA** | +288.00 |
| Seats | 5 dev seats × €100 | 5 team seats × €100 (Kimmo's rule) | 0 |
| | | **Total** | **−8,292.65** |

**Added, both new:** `test-write` (an agent writes the acceptance tests before the code, in its own
session). That is the structural reason a larger agent share is plausible at walk: the coding agent
can close its own loop against tests it didn't write. **Removed:** `implement-accept`, `review`,
`qa-signoff`, `refinement`, `planning`, `sprint-review`, `retro`, `retro-data`.

---

## 1. Conformance to decision 41

| Rule | How this design meets it |
|---|---|
| (a) Steps may be removed or merged | 8 removed or merged (above). 24 nodes (replaced walk 26). |
| (b) Some agent output moves on unapproved | `test-write → ticket-board → implement → pr-prereview` (agent to agent); `qa-test → regression → release-brief` (no QA sign-off); `support → increment` for incidents it closes. |
| (c) Fewer approvals than crawl, kept at the real risk points | **3 vs 6**: intent (`story-approve`), code entering main (`pr-review`), release (`release-gate` ⚑). |
| At least one approval without `mustStayHuman` | `story-approve`, `pr-review`. This is a walk, not a run. |
| Invariant 1 (decision 62 §4.2) | **5,310 − 977.5 = 4,332.5 ≤ 19,200** person-min (§3). |
| Invariant 2 | `process`, `purpose`, `iteration`, `runs`, `rate`, `currency` verbatim from 02. No `project` and no `pickupWaitHours`, like 02 and 04 (§10). |
| Invariant 3: `riskMarks` follow the work | `prod-deploy`, `support`, `incident-decision` as crawl. `standup-digest` is `personal-data` (it now carries the retro's per-story review waits). |
| **Invariant 4: `mustStayHuman` never dropped** | **✗ for `planning` and `sprint-review`.** Crawl marked them; Kimmo's rule removes them at walk. `release-gate` keeps its mark. §10 Q1. |
| No autofix (41 §3.3) | None. The coding agent iterating against tests it was given is building; `qa-issue → implement` is a person re-prompting it. |
| EXTRA declared (A1/A2) | 6 steps, each with an `EXTRA minutes` field and an `EXTRA:` reason (§3.2). |

---

## 2. The pipeline

`min` = `manualMinutes` per person (gates only). Agents carry none (decision 62); the bracket is what
their `reasoning` says they take over. € = design cost per sprint at €1.20 per person-minute.
"seat" = mode subscription, covered by the €230.77/sprint seat line (its API price is shown for the
breakeven only).

| # | Node (`id`) | Type | Who / model | min | people | ×/sprint | €/sprint |
|---|---|---|---|---|---|---|---|
| 1 | Sprint boundary / story raised (`sprint-start`) | trigger | — | | | | 0 |
| 2 | Agent drafts, sizes and splits the story (`story-write`) | agent | Sonnet, seat (api 0.30) | (takes 25 + refinement's sizing) | | 12 | 0 |
| 3 | PO approves and ranks the drafted story (`story-approve`) | gate, **approval** | Product Owner | 20 (15 + **5 EXTRA**) | 1 | 12 | 288.00 |
| 4 | Agent writes the acceptance tests first (`test-write`) | agent, **new** | Sonnet, seat (api 1.50) | (takes 30 of QA's 90) | | 12 | 0 |
| 5 | Ticket system (`ticket-board`) | tool `linear` | | | | 12 | 0 |
| 6 | Coding agent implements against the tests (`implement`) | agent | Opus, seat (api 40) | (takes 720 of 960) | | 12 | 0 |
| 7 | Agent pre-reviews the PR (`pr-prereview`) | agent | Sonnet, seat (api 1.00) | (takes 15) | | 12 | 0 |
| 8 | Developer reviews, corrects and merges (`pr-review`) | gate, **approval** | Developer | 300 (225 + 30 + **45 EXTRA**) | 1 | 12 | 4,320.00 |
| 9 | CI incl. acceptance tests (`ci`) | tool `ci` | | | | 12 | 0 |
| 10 | Auto-deploy to staging (`staging-deploy`) | tool `ci` | | | | 12 | 0 |
| 11 | Agent tests the story on staging (`qa-test`) | agent, **moves on unapproved** | Sonnet, seat (api 3.00) | (takes 30) | | 12 | 0 |
| 12 | Developer handles a failed acceptance check (`qa-issue`) | gate, **issue report** | Developer | 60 | 1 | 3 | 216.00 |
| 13 | Agent runs the regression pass (`regression`) | agent | Sonnet, seat (api 12) | (takes 450/release) | | 0.5 | 0 |
| 14 | Agent compiles the release brief (`release-brief`) | agent | Sonnet, seat (api 0.50) | (takes 40/release) | | 0.5 | 0 |
| 15 | Release go/no-go (`release-gate`) ⚑ | gate, **approval** | PO, tech lead, QA | 50 (35 + 10 + **5 EXTRA**) | 3 | 0.5 | 90.00 |
| 16 | Promote to production (`prod-deploy`) | tool `ci` | | | | 0.5 | 0 |
| 17 | Alerting (`alerting`) | tool `sentry` | | | | 1 | 0 |
| 18 | Agent triages, closes the simple half (`support`) | agent | Sonnet, **API** 1.50 | (takes 255 of 360) | | 6 | 9.00 |
| 19 | On-call decides hotfix or rollback (`incident-decision`) | gate, issue report | Developer on rotation | 45 (35 + **10 EXTRA**) | 1 | 3 | 162.00 |
| 20 | Increment in production (`increment`) | output | | | | | 0 |
| 21 | Agent posts the daily digest (`standup-digest`) | agent, off flow | Sonnet, seat (api 0.10) | (takes 400) | | 10 | 0 |
| 22 | Daily (`standup`) | gate, off flow | whole team | 12 (10 + **2 EXTRA**) | 5 | 10 | 720.00 |
| 23 | QA explores staging (`qa-explore`) | gate, off flow, **new** | QA engineer | 240 | 1 | 1 | 288.00 |
| 24 | Tech lead keeps the agents working (`agent-upkeep`) | gate, off flow, **new** | Tech lead | 240 (**all EXTRA**) | 1 | 1 | 288.00 |
| | **Seats** (5 × €100/mo ÷ 13/6) | | | | | | **230.77** |
| | **Total** | | | | | | **6,611.77** |

⚑ = `mustStayHuman`. **1 trigger · 9 agent · 5 tool · 8 gate · 1 output.** 0 augmented (a loop
needs an agent and a separate approval, 41 §5).

```
sprint-start → story-write → story-approve → test-write → ticket-board → implement → pr-prereview
  → pr-review → ci → staging-deploy → qa-test → regression → release-brief → release-gate
  → prod-deploy → increment
issue report:  qa-test → qa-issue → implement (rework loop, a back-edge, decision 51)
incidents:     prod-deploy → alerting → support → increment
                                       support → incident-decision → increment
off flow:      standup-digest → standup (drawn, not counted) · qa-explore · agent-upkeep
```

23 connections.

---

## 3. Minutes

### 3.1 Provenance against the baseline (person-min per sprint)

Kept = on a walk gate, EXTRA excluded. Taken = an agent's `reasoning` says it took the work.
Dropped = nobody does it any more (a removed ceremony, a smaller team, less testing). Dropped is
legal under decision 62's inequality, and I name it rather than call it "taken".

| Baseline step | Baseline | Kept | Taken | Dropped | Where |
|---|---|---|---|---|---|
| PO writes the story | 480 | 180 | 300 | | `story-approve` 15 × 12 · `story-write` 25 × 12 |
| Refinement | 630 | | 420 | 210 | `story-write` sizes and splits (30/person/session) · the whole-team clarification pass is gone |
| Planning | 1,440 | | 240 | 1,200 | `implement` does the task breakdown (30 × 8) · the rest is gone (Kimmo's rule) |
| Standup | 1,200 | 500 | 400 | 300 | daily 10 × 5 × 10 · digest takes 8 × 5 × 10 · three people fewer |
| Implement | 11,520 | 2,880 | 8,640 | | `pr-review` 225 × 12 + `qa-issue` 60 × 3 · `implement` 720 × 12 |
| Peer review | 540 | 360 | 180 | | `pr-review` 30 × 12 · `pr-prereview` 15 × 12 |
| QA verifies | 1,080 | 240 | 720 | 120 | `qa-explore` · `test-write` 360 + `qa-test` 360 · less exploration |
| Regression | 240 | 15 | 225 | | `release-gate` 10 × 3 × 0.5 · `regression` |
| Release go/no-go | 90 | 52.5 | 20 | 17.5 | `release-gate` 35 × 3 × 0.5 · `release-brief` · the scrum master's seat |
| On-call triage | 360 | 105 | 255 | | `incident-decision` 35 × 3 · `support` 25 × 6 + 35 × 3 |
| Sprint review | 900 | | | 900 | removed (Kimmo's rule) |
| Retro | 720 | | | 720 | removed; its measuring moves into the digest |
| **Total** | **19,200** | **4,332.5** | **11,400** | **3,467.5** | |

Paid = 4,332.5 + 977.5 EXTRA = **5,310 person-min = €6,372.00**. **Invariant 1: 4,332.5 ≤ 19,200 ✓.**

### 3.2 EXTRA (all ASSUMED, all on `gate` steps)

| Step | EXTRA × people × count | person-min | € | Why |
|---|---|---|---|---|
| `pr-review` | 45 × 1 × 12 | 540 | 648.00 | Careful reading of a whole machine-written change; crawl's figure for the same reading. Crawl's +10 on the peer review isn't repeated: one reader. |
| `agent-upkeep` | 240 × 1 × 1 | 240 | 288.00 | A wholly new off-flow step (A2 §6.6.3). |
| `standup` | 2 × 5 × 10 | 100 | 120.00 | Reading the digest first. |
| `story-approve` | 5 × 1 × 12 | 60 | 72.00 | Correcting a draft you didn't write. |
| `incident-decision` | 10 × 1 × 3 | 30 | 36.00 | Checking the agent's likely cause before a rollback. |
| `release-gate` | 5 × 3 × 0.5 | 7.5 | 9.00 | First human read of machine-classified regression results. |
| **Total** | | **977.5** | **1,173.00** | 17.7% of the design |

---

## 4. Approvals, checkpoints, ordering

| Checkpoint | Kind | ×/sprint | ⚑ |
|---|---|---|---|
| `story-approve` | approval | 12 | — |
| `pr-review` | approval | 12 | — |
| `release-gate` | approval (batched per release) | 0.5 | ⚑ |
| `qa-issue` | issue report (from `qa-test`) | 3 | — |
| `incident-decision` | issue report (from `support`) | 3 | — |

- **approvals: crawl 6 > walk 3 > run 1** ✓ (run's option B in [10 §0](10-scrum-sdlc-run.md) gives
  2, still < 3).
- **checkpoints: 7 > 5 > 3.** Compare's "Checkpoints (in the flow)" reads 5; it can't show the 3
  approvals separately (41 §3.4 caveat).
- Off-flow human steps: `standup`, `qa-explore`, `agent-upkeep`. Touchpoints 5 + 3 = **8**.

---

## 5. Price it

Rate €72/h = €1.20 per person-minute. 13/6 sprints per month.

### 5.1 Seats (Kimmo's rule) and the crawl repricing

**Conversion, ASSUMED:** $1 read as €1. FX alone would make the plans cheaper in euros, VAT and
billing currency push the other way, and these are placeholders to hand-edit. So ~$20 → €20,
~$100 → €100, ~$200 → €200 per seat per month.

| Level | Plan | Seats (team) | €/month | €/sprint |
|---|---|---|---|---|
| crawl | ~$20 | 8 | 160.00 | 73.85 |
| **walk** | **~$100** | **5** | **500.00** | **230.77** |
| run | ~$200 | 2 | 400.00 | 184.62 |

**Crawl repriced.** 04 ships `5 × €100` developer seats (€230.77/sprint). Under Kimmo's rule it is
`8 × €20` (€73.85): **crawl becomes €15,765.50/sprint** (≈ €34,158.58/month), Δ vs baseline
−€7,274.50 (−31.6%); its breakeven moves to "pay off from 5 stories". I have not edited 04: I have no
in-place edit tool, and rewriting a 451-line JSON and its doc whole to change one line risks silent
damage. The exact change is in §10 Q4. Every "Δ vs crawl" here uses the repriced figure.

### 5.2 What runs on the seats, what on the API

All agents a team member runs or that run on the team's own events are on the seats. **One step is
on the API:** `support`, because it is paged at any hour and must not fail because a person's seat
has hit its usage limit.

| Agent | Mode | €/run (API) | × | API-equivalent €/sprint |
|---|---|---|---|---|
| `story-write` | seat | 0.30 | 12 | 3.60 |
| `test-write` | seat | 1.50 | 12 | 18.00 |
| `implement` | seat | 40.00 | 12 | 480.00 |
| `pr-prereview` | seat | 1.00 | 12 | 12.00 |
| `qa-test` | seat | 3.00 | 12 | 36.00 |
| `regression` | seat | 12.00 | 0.5 | 6.00 |
| `release-brief` | seat | 0.50 | 0.5 | 0.25 |
| `standup-digest` | seat | 0.10 | 10 | 1.00 |
| **Covered by seats** | | | | **556.85** vs seats **230.77** |
| `support` | **API** | 1.50 | 6 | **9.00** |

**Breakeven** (`kind: "threshold"`): `ceil((230.77 − 7.25) / 45.80) = 5`. Seats pay off from 5
stories; the team does 12. ASSUMED: 12 stories of agent-built work fit in five ~$100 seats' usage
limits (about 2.4 stories per seat per sprint). If they didn't, the overflow goes to the API at up to
€326/sprint.

### 5.3 Totals and sensitivity

| | per sprint | per month |
|---|---|---|
| People (8 human steps, 5,310 person-min, 977.5 EXTRA) | 6,372.00 | 13,806.00 |
| Seats | 230.77 | 500.00 |
| API | 9.00 | 19.50 |
| **Design** | **6,611.77** | **≈ 14,325.50** |

**The family, loop by loop (€/sprint):**

| Loop | Baseline | Crawl (repriced) | Walk 2026-09-25 | **Walk** | Run |
|---|---|---|---|---|---|
| Story / intent | 576.00 | 290.40 | 2.40 | **288.00** | 720.00 |
| Implementation + code review | 14,472.00 | 8,142.00 | 8,142.00 | **4,536.00** | 36.00 |
| QA | 1,296.00 | 888.00 | 888.00 | **288.00** | 72.00 |
| Regression + release | 396.00 | 173.25 | 125.25 | **90.00** | 96.00 |
| Incidents | 432.00 | 330.00 | 330.00 | **171.00** | 194.00 |
| Ceremonies | 5,868.00 | 5,868.00 | 5,186.00 | **720.00** | 360.00 |
| Keeping the agents working | — | — | — | **288.00** | 1,152.00 |
| Seats | 0 | 73.85 | 230.77 | **230.77** | 184.62 |
| **Total** | **23,040.00** | **15,765.50** | **14,904.42** | **6,611.77** | **2,814.62** |

People are still 96.4% of this design. `pr-review` alone is 65.3%.

**Sensitivity:**
- **The split (the big one).** At crawl's 50%, `pr-review` is 540 min: **€10,067.77**. Every 60
  minutes per story the developer keeps moves the design by €864.
- **Dropped ceremony work comes back.** If losing refinement and planning costs 10 more minutes per
  person at every daily: +€600.
- **The seats don't hold the load:** up to +€326 (all covered work on the API).
- **More staging failures:** 6 instead of 3: +€216.

---

## 6. Marks and the Risks section

- **`mustStayHuman`:** `release-gate` only. `planning` and `sprint-review` are gone (§1, §10 Q1).
- **`riskMarks`:** `prod-deploy` customer-facing + irreversible; `support` personal-data;
  `incident-decision` irreversible + personal-data; `standup-digest` personal-data (new: review
  waits per story identify the reviewer). None forced, none dropped.
- **`offFlow`:** `standup-digest`, `standup`, `qa-explore`, `agent-upkeep`. **`advisory`:** none.
- **`toolKind`:** `linear`, `ci` ×3, `sentry` on tools. No agent `toolKind`: the model names them on
  the Tools board.

**Risks section, predicted:**
- **Alert, 1: `prod-deploy`, customer-facing.** Its result reaches *Increment in production* with no
  person between. **This Alert fires on every Scrum variant, the baseline included**, because the
  release decision sits *before* the deploy and the customer-facing rule asks for a person *after*
  it. It's a property of how the family draws the deploy, not of walk.
- Nothing flagged: `prod-deploy` irreversible (person before: earlier), `support` (earlier),
  `incident-decision` (both).
- Attention: `standup-digest` is a risk-marked step off the flow.
- C2: 2 of 3 risk-marked steps have a person where their marks need one; 1 more runs off the flow.

---

## 7. Figures to check on import (predicted, not run)

| Figure | Expected |
|---|---|
| Import warnings | **none.** Checked against `validatePipeline`: v3 with `subscriptions` (no migration); `purpose`, `process`, `level: "walk"`, `iteration` + numeric `runs`; one seat line, 8 subscription steps (neither seat cross-warning fires); model names exactly `Claude — Sonnet-class` / `Claude — Opus-class`; `modelReasoning` only `low`/`med`/`high`; explicit `mode` and numeric `api` on every agent; no `manualMinutes` on agent/tool/trigger/output; `people` only on gates (5, 3); `perIteration` numbers ≥ 0 on work steps only; `mustStayHuman` on a gate; `offFlow` on gates and an agent; `riskMarks` known; tool `toolKind`s known; no `advisory`; 24 unique ids; 23 conns, endpoints exist, no self-links or duplicates; no x/y (autoLayout, silent). |
| Verdict bar | **€6,611.77/sprint**, ≈ €14,325.50/mo; vs. the baseline **−€16,428.23**, **71% cheaper**; "8 human touchpoints · 12 in the baseline" (only if it groups with the baseline, §10 Q5) |
| Priciest node | `pr-review`, €4,320.00 |
| Seats / breakeven | €230.77/sprint; "pay off from 5 stories / sprint, you're at 12" |
| Active human effort | 88.5 person-hours / sprint |
| Handoffs / pickups | **9 / 5** |
| Cost | Cost concentration: `pr-review` (65.3%, lever €2,160 shown). 0 Cost levers. EXTRA finding €1,173.00/sprint, 6 steps. |
| Risks | Alert 1 (`prod-deploy`), Attention 1 (`standup-digest` off flow) |
| Compare | baseline €23,040.00 · crawl €15,765.50 (or €15,922.42 until 04 is updated) · walk €6,611.77 · run €2,814.62. Touchpoints 12 · 12 · 8 · 5. Checkpoints 7 · 7 · 5 · 3. Handoffs 9 · 13 · 9 · 7. Pickups 7 · 7 · 5 · 5. Off-flow 5 · 5 · 4 · 3. Kept human 0 · 3 · 1 · 5. |

---

## 8. Structure

Handoffs (9): `story-write→story-approve`, `story-approve→test-write`, `pr-prereview→pr-review`,
`pr-review→ci`, `qa-test→qa-issue`, `qa-issue→implement`, `release-brief→release-gate`,
`release-gate→prod-deploy`, `support→incident-decision`. Pickups (5): `story-approve`, `pr-review`,
`qa-issue`, `release-gate`, `incident-decision`. On the ordinary path a story stops for a person 3
times (crawl 6). Two of the five pickups are issue reports, which only some items reach.

---

## 9. Challenge

### 9.1 Revised in place

- **Draft 1 had no `qa-explore`**: the staging agent was the only tester, at €288 less. Revised:
  with the per-story sign-off gone, an agent-only test pass is the run's bet, not walk's. A person
  still explores, off the flow, once a sprint.
- **Draft 1 had no `agent-upkeep`.** A design where agents do 75% of the building and nobody
  maintains them is flattering. Added, all EXTRA, +€288.
- **Draft 1 put 30 EXTRA on `pr-review`.** I argued "one reader, reads once". But that one reader
  does the same careful reading crawl prices at 45, and is now the only person who ever sees the
  code. Raised to 45, +€216.
- **Kimmo's ceremony rule** replaced my earlier design, which folded refinement into a shorter
  planning (⚑) and kept a shortened review and retro.

### 9.2 Which approval could still be cut, and what breaks

- **`pr-review` (€4,320, 65%).** Cutting it is the Trial-A move (auto-merge on green). **What
  breaks:** no person reads the code before customers get it; the only people left are the PO
  (intent) and the release gate (outcome). Then the document has one unmarked approval left
  (`story-approve`): still a walk on paper, a run in practice. That is exactly the line I drew
  between walk and run, so it stays.
- **`story-approve` (€288).** Cutting it saves little and removes the only intent check left in a
  process with no refinement and no planning. Kept.
- **`release-gate` ⚑ (€90).** Carried from crawl; cheap; the last person before customers.

### 9.3 Over-automated

- **No QA sign-off per story.** A story passes on an agent's word to the release batch. The
  mitigation is `qa-explore` and a two-sprint release cadence.
- **No retro.** The digest measures the assumptions (the 75% split, every EXTRA figure), but no
  meeting is obliged to act on them. A walk without a retro learns slower. Kimmo's rule, kept.
- **No sprint review.** Stakeholder feedback leaves this process entirely. It still happens
  somewhere, unpriced and outside the design.

### 9.4 Under-automated

- **The daily for 5 people, 10 times a sprint (€720)** is now the second-largest human cost. Kimmo's
  rule keeps it.
- **`pr-review` could be augmented** (developer and AI fixing together, ladder lever €2,160). I keep
  it a gate: the review's value is that a person reads, and augmented would hide how much they read.

### 9.5 The strongest remaining objection

**Most of the saving rests on one unmeasured number and one staffing decision.** The 75% split is
worth €3,456 a sprint. The ceremony cut is worth €4,466 only if the team really is five: if eight
people stay and just skip meetings, their time is free in this model and paid in reality. The digest
measures the first. Only Kimmo can decide the second.

---

## 10. Open questions for Kimmo

1. **Invariant 4 vs the ceremony rule.** Crawl marked `planning` and `sprint-review`
   `mustStayHuman` (my call, 2026-09-24). Your rule removes them at walk, which 41 §3.4 invariant 4
   forbids. Options: **(a, recommended)** unmark them in 04 (two deletions; the marks were my
   judgement and you have now decided otherwise); (b) amend invariant 4 so a mark can be dropped
   going up with a stated reason. The same question comes back at run for `release-gate`.
2. **The 75% split.** It's my assumption for walk, not a measurement. Keep it, or hold walk at
   crawl's 50% (€10,067.77)?
3. **Team size: 5.** PO, tech lead, 2 devs, QA. The modelled developer work is about 70 hours a
   sprint for 3 developers. Smaller is plausible; I didn't go below 5 because QA and the tech lead
   carry the off-flow work.
4. **Crawl's seat line** (not applied, see §5.1). In `04-scrum-sdlc-crawl.json` line 12, replace
   `{ "plan": "Coding agent — heavy-use plan (developers)", "seatPrice": 100, "seats": 5 }` with
   `{ "plan": "AI plan at ~$20/seat (Pro-class), whole team; $1 read as €1", "seatPrice": 20, "seats": 8 }`.
   Then crawl = €15,765.50. Two texts in 04 go stale: `implement`'s reasoning (line 141, "seats cost
   €50.77/sprint more than API …") and 04.md §5.1/§7's seat and breakeven figures (new: €73.85 per
   sprint; seats pay off from 5 stories; seats €106.15 cheaper than the API).
5. **Grouping.** 02, 04, 05 and 10 carry no `project`; the built-in seed carries
   `project: "Example team"`. On a fresh store these files won't group with the seed. In a store
   from before decision 67 they will. Set Project on the imports, or tell me to add
   `"project": "Example team"` to 05 and 10. **Delete the old walk before importing:** two walks plus
   baseline, crawl and run is five columns, over Compare's four.
6. **`pickupWaitHours`:** no family member sets it, so this one doesn't either.

*Design artifact only. Nothing here authorizes a change to the product's import, schema, analysis or
render code.*
