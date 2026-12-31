# Pipeline design: Scrum SDLC — run (dark factory: people on intent, agents do the rest)

> Owner: hal · Date: 2026-10-19 · For: Kimmo's request (2026-10-19): *"Run should basically mean
> 'dark factory' - human involved only on intent"*, with his family rules of the same day: the team
> shrinks as work moves to agents, only the daily survives from walk on, and *"run can use the 200$
> plan"*.
> Ambition level: **`run`** ([decision 41](../docs/design/decisions/41-level-definitions.md) §3.2), with **one
> rule broken on purpose and named** (§0, collision 3).
> Designed against: [02 baseline](02-scrum-sdlc-baseline.json) (= the seed), [04 crawl](04-scrum-sdlc-crawl.md)
> repriced under the seat rule (€15,765.50, see [05 §5.1](05-scrum-sdlc-walk.md)), and the walk
> redesigned the same day, [05-scrum-sdlc-walk.md](05-scrum-sdlc-walk.md).
> Importable document: [10-scrum-sdlc-run.json](10-scrum-sdlc-run.json), `gate-and-ledger/v3`.
> Checked by hand against `validatePipeline` for zero warnings (§7). **Not run:** I can't run the tool.

## 0. Where "human only on intent" collides with decision 41, and what I did

I designed the dark factory Kimmo asked for, and I didn't bend it to look conforming. Five places
where it rubs, each with what the document does and what Kimmo needs to decide:

| # | Collision | What this document does | Decide |
|---|---|---|---|
| 1 | **41's run requires agents to report issues to a named person** (an issue-report branch, ⚑). Kimmo's brief has people on intent only. | Two branches. `intent-query` goes to the PO, which *is* intent (contradicting examples, a story that won't pass after three fix rounds). **`prod-escalation` goes to a factory owner on call, which is not intent.** The incidents an agent shouldn't close alone (personal data exposed, a customer message needed, a failed or irreversible fix) need someone accountable. | Q2 |
| 2 | **A factory needs someone to keep it running.** Instructions drift, harnesses go flaky, models change. | `factory-upkeep`, off flow, ⚑, two days a sprint, all EXTRA. **It's the most expensive step in the design** (€1,152, 40.9%). Leaving it out is how a dark factory gets to look €1,152 a sprint cheaper than it is. | Q3 |
| 3 | **41 §3.4 invariant 4: a `mustStayHuman` mark is never dropped going up.** Crawl marked the release go/no-go. | **Removed.** An agent (`release-check`) decides each deploy. This is the one place the document breaks 41, and it says so in `release-check`'s reasoning. Option B below keeps a person on release as intent, for +€96/sprint. (Walk already broke the same invariant for `planning` and `sprint-review`, under Kimmo's ceremony rule: [05 §10 Q1](05-scrum-sdlc-walk.md).) | Q1 |
| 4 | **41 §3.3: no autofix by default** ("tentative", to revisit "once a real run design wants autofix"). | Two declared `AUTOFIX:` steps: `rework` (fixes review/CI findings, at most three rounds, then reports to the PO) and `incident-fix` (flag off, rollback or hotfix story, 4 of 6 incidents, then reports). This is the real run design 41 was waiting for. | Q4 |
| 5 | **The Risks section can't see that the factory is dark.** | Nothing hidden: every true mark is kept. But the tool counts the PO at `intent-accept` as "a person before it runs" for every later step. So `prod-deploy` (irreversible), `support` (personal data) and `incident-fix` (irreversible) all **pass**, and the run gets the same single Alert as the baseline. §6. | Q7 |

**Option B (recommended for collision 3): separate deploying from releasing.** Agents deploy every
story dark, behind a flag. Once a week the PO, with the factory owner, decides which finished intents
customers get: `release-gate` ⚑, 20 min (15 kept + 5 EXTRA) × 2 people × 2 a sprint. That's
**+€96.00/sprint (€2,910.62)**, approvals 2 (still under walk's 3), invariant 4 holds, and the
release becomes what Kimmo's brief already allows: a decision about what customers get, which is
intent. It doesn't clear the customer-facing Alert (§6). I didn't build it into the JSON because it
puts a person between the factory and the customer, which the brief excludes. It's a one-step edit.

---

## Summary

The bet: **the acceptance examples are the product spec, the tests and the contract at once, and the
PO reads them as carefully as a reviewer would. From there, agents do everything.** That includes
fixing their own review findings and the incidents they cause. Two people are left: the PO and a
factory owner. Only the daily survives of the ceremonies.

| | per sprint | per month (× 13/6) |
|---|---|---|
| **This design** | **€2,814.62** | **≈ €6,098.33** |
| …if the seats don't hold the load (every agent on the API, no seats) | €3,575.00 | ≈ €7,745.83 |
| …with option B (weekly PO release) | €2,910.62 | ≈ €6,306.33 |
| Baseline (02 / seed) | €23,040.00 | €49,920.00 |
| Crawl (04), repriced to ~$20 × 8 seats | €15,765.50 | ≈ €34,158.58 |
| Walk (05, 2026-10-19) | €6,611.77 | ≈ €14,325.50 |
| **Δ vs baseline** | **−€20,225.38 (−87.8%)** | **≈ −€43,821.67** |
| **Δ vs crawl** (repriced) | **−€12,950.88 (−82.1%)** | **≈ −€28,060.25** |
| **Δ walk → run** | **−€3,797.15 (−57.4%)** | **≈ −€8,227.17** |
| **Approvals** | **1** (`intent-accept` ⚑) | crawl 6, walk 3 |
| **Checkpoints** | **3** (1 approval + 2 issue reports) | crawl 7, walk 5 |
| Human touchpoints (Compare) | **5** | baseline 12, crawl 12, walk 8 |
| Handoffs / pickups | **7 / 5** | baseline 9 / 7, crawl 13 / 7, walk 9 / 5 |
| Active human effort | **33.0 person-hours** | baseline 320, crawl 217.3, walk 88.5 |
| Declared EXTRA (priced) | 1,445 person-min, **€1,734.00 = 61.6% of the design**, 5 steps | walk €1,173.00 |
| AI bill | **€438.62** (15.6%): seats €184.62 + API €254.00 | walk €239.77 |
| AI work at API prices | **€1,199.00** (the seats absorb €760 of it) | walk €565.85 |
| Team assumed | **2**: PO, factory owner | baseline/crawl 8, walk 5 |

**Read the EXTRA line first.** 61.6% of what this design costs is human time *the design adds*: the
PO reading acceptance examples nobody else will read, and an engineer keeping the factory running.
The baseline's own work has almost entirely left people's hands (535 of 19,200 person-minutes are
kept). What remains is the price of trusting the machine.

**The trade-off that defines it:** no person reads the code, the tests or the release before
customers do. The cost case is overwhelming under almost any assumption (§5.4). The quality case is
what this tool can't price.

---

## 1. Conformance to decision 41

| Rule | Status |
|---|---|
| (a) Graph may change | Yes. 24 nodes. |
| (b) Agents work the ordinary path end to end | ✓ From `spec-write` to `prod-deploy`, the only person on the path is the PO at `intent-accept`. |
| (c) No approval except ⚑ | ✓ One approval, `intent-accept` ⚑. |
| Agents report issues to a named person, branch ⚑ | ✓ `intent-query` ⚑ (PO), `prod-escalation` ⚑ (factory owner). §0 collision 1. |
| Every remaining gate/augmented is ⚑ | ✓ 5 of 5 (`intent-accept`, `intent-query`, `prod-escalation`, `daily`, `factory-upkeep`). |
| Ordering test | ✓ approvals crawl 6 > walk 3 > run 1 (option B: 2). |
| Invariant 1 (62 §4.2) | ✓ **1,980 − 1,445 = 535 ≤ 19,200** (§3). |
| Invariant 2 | ✓ verbatim from 02 (no `project`, no `pickupWaitHours`, like 02/04/05). The `purpose` still says "8-person Scrum team": invariant 2 keeps it, and the trigger's Team field says what's left. |
| Invariant 3 | ✓ Marks follow the work: `incident-fix` is irreversible because it now does the rollbacks; `prod-escalation` carries walk's `incident-decision` marks. None dropped. |
| **Invariant 4** | **✗ `release-gate` removed** (§0 collision 3). `planning`/`sprint-review` were already gone at walk. `story-approve`'s successor gains ⚑ (adding is allowed). |
| 41 §3.3 autofix | Two `AUTOFIX:` steps, drawn and declared (§0 collision 4). |
| A1/A2 EXTRA | 5 steps (§3.2). |

---

## 2. The pipeline

| # | Node (`id`) | Type | Who / model, mode | min | people | ×/sprint | €/sprint |
|---|---|---|---|---|---|---|---|
| 1 | Sprint boundary / intent raised (`sprint-start`) | trigger | — | | | | 0 |
| 2 | Agent writes the spec from the intent (`spec-write`) | agent | Sonnet, seat (api 0.50) | (takes 25 + 420/sprint) | | 12 | 0 |
| 3 | PO approves the acceptance intent (`intent-accept`) ⚑ | gate, **approval** | Product Owner | 45 (15 + **30 EXTRA**) | 1 | 12 | 648.00 |
| 4 | Agent writes the acceptance tests first (`test-write`) | agent | Opus, seat (api 2) | (takes 30 of QA's 90) | | 12 | 0 |
| 5 | Ticket system (`ticket-board`) | tool `linear` | | | | 12 | 0 |
| 6 | Coding agent implements end to end (`implement`) | agent | Opus, seat (api 60) | (takes 960, with rework) | | 12 | 0 |
| 7 | CI incl. acceptance tests (`ci`) | tool `ci` | | | | 12 | 0 |
| 8 | Second-vendor agent reviews every PR (`ai-review`) | agent | GPT, **API** 3 | (takes 45) | | 12 | 36.00 |
| 9 | Coding agent fixes findings, **AUTOFIX** (`rework`) | agent | Opus, seat (api 15) | | | 12 | 0 |
| 10 | Merge queue, auto-merge on green (`merge-queue`) | tool `github`, **new** | | | | 12 | 0 |
| 11 | Auto-deploy to staging (`staging-deploy`) | tool `ci` | | | | 12 | 0 |
| 12 | Agent tests the story on staging (`qa-test`) | agent | Sonnet, **API** 6 | (takes 60) | | 12 | 72.00 |
| 13 | Agent runs regression before every deploy (`regression`) | agent | Sonnet, **API** 8 | (takes 240/sprint) | | 12 | 96.00 |
| 14 | Agent decides go/no-go per deploy (`release-check`) | agent, **replaces ⚑ gate** | Sonnet, seat (api 1) | (takes 90/sprint) | | 12 | 0 |
| 15 | Progressive rollout (`prod-deploy`) | tool `ci` | | | | 12 | 0 |
| 16 | Alerting (`alerting`) | tool `sentry` | | | | 1 | 0 |
| 17 | Agent triages the incident (`support`) | agent | Sonnet, **API** 3 | (takes 25 × 6) | | 6 | 18.00 |
| 18 | Agent fixes the incident, **AUTOFIX** (`incident-fix`) | agent | Opus, **API** 8 | (takes 35 × 4) | | 4 | 32.00 |
| 19 | Factory owner handles escalations (`prod-escalation`) ⚑ | gate, **issue report** | Factory owner on call | 60 (35 + **25 EXTRA**) | 1 | 2 | 144.00 |
| 20 | PO answers what the factory can't meet (`intent-query`) ⚑ | gate, **issue report** | Product Owner | 20 (15 + **5 EXTRA**) | 1 | 3 | 72.00 |
| 21 | Increment in production (`increment`) | output | | | | | 0 |
| 22 | Agent posts the daily factory digest (`factory-digest`) | agent, off flow | Sonnet, seat (api 0.30) | (takes 160) | | 10 | 0 |
| 23 | Daily: PO and factory owner (`daily`) ⚑ | gate, off flow | PO, factory owner | 15 (12 + **3 EXTRA**) | 2 | 10 | 360.00 |
| 24 | Factory owner keeps the agents working (`factory-upkeep`) ⚑ | gate, off flow | Factory owner | 960 (**all EXTRA**) | 1 | 1 | 1,152.00 |
| | **Seats** (2 × €200/mo ÷ 13/6) | | | | | | **184.62** |
| | **Total** | | | | | | **2,814.62** |

**1 trigger · 11 agent · 6 tool · 5 gate · 1 output.**

```
sprint-start → spec-write → intent-accept → test-write → ticket-board → implement → ci → ai-review
  → merge-queue → staging-deploy → qa-test → regression → release-check → prod-deploy → increment
autofix loop:   ai-review → rework → ci            (back-edge, decision 51)
issue reports:  rework → intent-query · qa-test → intent-query · intent-query → spec-write (back-edge)
incidents:      prod-deploy → alerting → support → incident-fix → increment
                support → prod-escalation · incident-fix → prod-escalation · prod-escalation → increment
off flow:       factory-digest → daily (drawn, not counted) · factory-upkeep
```

27 connections. Failures that `qa-test`, `regression` and `release-check` send back to `rework`
are stated in `rework`'s text, not drawn: one more edge into `rework` would be a cross-edge, not a
back-edge, and would lengthen the chain the Flow section reports without changing any count.

---

## 3. Minutes

### 3.1 Provenance against the baseline (person-min per sprint)

| Baseline step | Baseline | Kept | Taken | Dropped | Where |
|---|---|---|---|---|---|
| PO writes the story | 480 | 180 | 300 | | `intent-accept` 15 × 12 · `spec-write` |
| Refinement | 630 | 45 | 420 | 165 | `intent-query` 15 × 3 · `spec-write` sizes and splits · the team is gone |
| Planning | 1,440 | | 240 | 1,200 | `implement` (task breakdown) · gone |
| Standup | 1,200 | 240 | 160 | 800 | `daily` 12 × 2 × 10 · `factory-digest` · six people fewer |
| Implement | 11,520 | | 11,520 | | `implement` + `rework` |
| Peer review | 540 | | 540 | | `ai-review` |
| QA verifies | 1,080 | | 1,080 | | `test-write` 360 + `qa-test` 720 |
| Regression | 240 | | 240 | | `regression` |
| Release go/no-go | 90 | | 90 | | `release-check` |
| On-call triage | 360 | 70 | 290 | | `prod-escalation` 35 × 2 · `support` 150 + `incident-fix` 140 |
| Sprint review | 900 | | | 900 | gone (Kimmo's rule) |
| Retro | 720 | | | 720 | gone; the digest measures |
| **Total** | **19,200** | **535** | **14,880** | **3,785** | |

Paid = 535 + 1,445 EXTRA = **1,980 person-min = €2,376.00**. **Invariant 1: 535 ≤ 19,200 ✓.**

### 3.2 EXTRA (all ASSUMED, all on `gate` steps)

| Step | EXTRA × people × count | person-min | € | Why |
|---|---|---|---|---|
| `factory-upkeep` | 960 × 1 × 1 | 960 | 1,152.00 | A wholly new step (A2 §6.6.3). |
| `intent-accept` | 30 × 1 × 12 | 360 | 432.00 | No person downstream reads the examples, so the PO reads them as a reviewer would. |
| `daily` | 3 × 2 × 10 | 60 | 72.00 | Reading a digest that also stands in for review and retro. |
| `prod-escalation` | 25 × 1 × 2 | 50 | 60.00 | Starting from an agent's summary and maybe a failed fix on a live system. |
| `intent-query` | 5 × 1 × 3 | 15 | 18.00 | Reading what the agents tried. |
| **Total** | | **1,445** | **1,734.00** | 61.6% of the design |

---

## 4. Approvals, checkpoints, ordering

| Checkpoint | Kind | ×/sprint | ⚑ |
|---|---|---|---|
| `intent-accept` | approval | 12 | ⚑ |
| `intent-query` | issue report (from `rework`, `qa-test`) | 3 | ⚑ |
| `prod-escalation` | issue report (from `support`, `incident-fix`) | 2 | ⚑ |

**approvals: crawl 6 > walk 3 > run 1 ✓. Checkpoints: 7 > 5 > 3.** Off-flow human steps: `daily`,
`factory-upkeep`. Touchpoints 5. A story stops for a person **once** on the ordinary path.

---

## 5. Price it

### 5.1 Seats: Kimmo's rule

Two ~$200 seats, read as €200 each ($1 read as €1, as at crawl and walk; [05 §5.1](05-scrum-sdlc-walk.md)):
€400/month = **€184.62/sprint**. One seat per person in the run team.

### 5.2 Seat or API, step by step

The rule I applied: on the seats unless the step honestly needs the API. Four reasons qualify, and
each API step names its own:

| Agent | Mode | €/run (API) | × | API €/sprint | Why |
|---|---|---|---|---|---|
| `spec-write` | seat | 0.50 | 12 | (6.00) | Runs while the PO writes the intent, on the PO's seat. |
| `test-write` | seat | 2.00 | 12 | (24.00) | |
| `implement` | seat | 60.00 | 12 | (720.00) | About 6 stories a week on 2 seats. ASSUMED to fit the top plan's usage limits, tightly. |
| `rework` | seat | 15.00 | 12 | (180.00) | Same session family as `implement`. |
| `release-check` | seat | 1.00 | 12 | (12.00) | Small. |
| `factory-digest` | seat | 0.30 | 10 | (3.00) | Small. |
| **Covered by the seats** | | | | **(945.00)** | vs seats **184.62** |
| `ai-review` | **API** | 3.00 | 12 | 36.00 | **Second vendor** (GPT): no Claude seat covers it. |
| `qa-test` | **API** | 6.00 | 12 | 72.00 | **Unattended volume**: browser runs on every story would eat the limits `implement` needs. |
| `regression` | **API** | 8.00 | 12 | 96.00 | **Unattended volume**: every deploy, plus nightly. |
| `support` | **API** | 3.00 | 6 | 18.00 | **Paged at any hour**: it must not fail because a seat hit its limit. |
| `incident-fix` | **API** | 8.00 | 4 | 32.00 | **Paged**, as `support`. |
| **Paid on the API** | | | | **254.00** | |

**Breakeven** (`kind: "threshold"`): `ceil((184.62 − 3.00) / 78.50) = 3`. Seats pay off from 3
stories; the factory does 12.

**Is the AI made artificially cheap?** At API prices the agents' work is worth **€1,199 a sprint**,
2.1× walk's €565.85 and 5.4× crawl's €223.65. The AI bill reads €438.62 only because Kimmo's seat
rule lets two flat-rate seats absorb €760 of it. That holds while (a) two top-tier seats' usage
limits carry six autonomous two-day stories a week plus their rework, and (b) the vendor's terms
allow seats to drive an unattended pipeline. **Both are assumptions, and both are Q5.** If either
fails, the honest figure is the all-API one: **€3,575.00** (2,376 people + 1,199 API).

The `api` prices are placeholders, marked ASSUMED in each node. `implement`'s €60 is the one that
matters: an autonomous Opus-class session over about two dev-days of scope, heavy caching. I'd put
the plausible range at €30–150.

### 5.3 Totals

| | per sprint | per month |
|---|---|---|
| People (5 steps, 1,980 person-min, 1,445 EXTRA) | 2,376.00 | 5,148.00 |
| Seats | 184.62 | 400.00 |
| API | 254.00 | ≈ 550.33 |
| **Design** | **2,814.62** | **≈ 6,098.33** |

Loop by loop against the family: [05 §5.3](05-scrum-sdlc-walk.md). Run: intent €720, code €36,
QA €72, regression and release €96, incidents €194, daily €360, keeping the factory €1,152,
seats €184.62.

### 5.4 Sensitivity, and what the model can't price

| Change | Design €/sprint |
|---|---|
| Central | 2,814.62 |
| Option B (weekly PO release, §0) | 2,910.62 |
| Seats don't hold the build: `implement` + `rework` move to the API, seats kept | 3,714.62 |
| Everything on the API, no seats | 3,575.00 |
| …and `implement` €150, `rework` €37.50 | 4,925.00 |
| Factory upkeep 1 day / 4 days a sprint | 2,238.62 / 3,966.62 |
| 12 incidents a sprint (12 deploys), 8 fixed, 4 escalated | 3,008.62 |
| `intent-accept` 60 min instead of 45 | 3,030.62 |
| **Pessimistic stack**: all API at €150, upkeep 4 days, 12 incidents, + €800 infrastructure | **≈ 7,071** (above walk's central €6,611.77) |

**Not priced, and not small:**
- **Infrastructure.** Tools cost nothing in this model. 12 deploys, a preview environment per story
  and a nightly full regression are CI and sandbox compute: ASSUMED €300–800 a sprint. A cost field
  on tools would be a new money formula, so a format question (decision 08 §1.2). Future.
- **Building the factory.** Acceptance harness, guardrails, the agents' instructions: weeks of
  engineering, one-off, rollout cost by 41 §6.2's rule.
- **Quality.** Escaped defects, security issues, a codebase nobody has read. `factory-upkeep` is
  where that shows up, and two days a sprint is a guess that likely grows over time.
- **The six people.** The design prices step minutes. The 3,785 dropped minutes and most of the
  14,880 taken ones are only a saving if the people they belonged to leave this process.

---

## 6. Marks and the Risks section

- **`mustStayHuman`:** all 5 human steps (run requires it).
- **`riskMarks`:** `prod-deploy` customer-facing + irreversible (as the baseline); `support`
  personal-data; **`incident-fix` irreversible** (it does the rollbacks now: a fact that moved with
  the work); `prod-escalation` irreversible + personal-data. **Nothing dropped to quiet the Risks
  section.** `factory-digest` is unmarked: there are no developers whose work it times.
- **`offFlow`:** `factory-digest`, `daily`, `factory-upkeep`. **`advisory`:** none. **`toolKind`:**
  `linear`, `ci` ×3, `github`, `sentry`.

**Risks section, predicted:**
- **Alert, 1: `prod-deploy`, customer-facing.** Its result reaches *Increment in production* with no
  person on the path. **The same Alert fires on the baseline, crawl and walk**, because the family
  draws the release decision before the deploy and the rule asks for a person after it.
- **Nothing flagged on everything else**, and that's the finding. `prod-deploy` (irreversible),
  `support` (personal data) and `incident-fix` (irreversible) each read "Person before it runs:
  Earlier step". **That earlier person is the PO at `intent-accept`**, who approved a spec, not this
  change, this deploy or this rollback. The rule's own "Cannot see" line says it can't tell whether
  the person looked at the work. In a dark factory that gap is the whole question.
- C2: "3 of 4 risk-marked steps have a person where their marks need one."
- **If the incident path started from its own trigger** (a production page, which is truer: incidents
  don't descend from a story), `support` and `incident-fix` would Alert too. I kept the family's
  `prod-deploy → alerting` wiring so the four variants stay comparable, and I'm stating the
  difference instead of choosing the drawing by its result.

---

## 7. Figures to check on import (predicted, not run)

| Figure | Expected |
|---|---|
| Import warnings | **none.** v3 with `subscriptions` (no migration); `purpose`, `process`, `level: "run"`, `iteration` + numeric `runs`; one seat line and 6 subscription steps (no seat cross-warning); models exactly `Claude — Sonnet-class`, `Claude — Opus-class`, `GPT — mainstream`; `modelReasoning` only `low`/`med`/`high`; explicit `mode` + numeric `api` on all 11 agents; no `manualMinutes` on agent/tool/trigger/output; `people` only on `daily` (2); `perIteration` only on work steps; `mustStayHuman` only on gates; `offFlow` on 2 gates and 1 agent; `riskMarks` known; tool `toolKind`s `linear`/`ci`/`github`/`sentry`; 24 unique ids; 27 conns, endpoints exist, no self-links or duplicates; no x/y. |
| Verdict bar | **€2,814.62/sprint**, ≈ €6,098.33/mo; vs. the baseline **−€20,225.38**, 88% cheaper; "5 human touchpoints · 12 in the baseline" (if grouped, [05 §10 Q5](05-scrum-sdlc-walk.md)) |
| Priciest node | `factory-upkeep`, €1,152.00 |
| Seats / breakeven | €184.62/sprint; "pay off from 3 stories / sprint, you're at 12" |
| Active human effort | 33.0 person-hours / sprint |
| Handoffs / pickups | **7 / 5** |
| Cost | Cost concentration: `factory-upkeep` (40.9%, ⚑, no lever). No Cost levers (every human step ⚑). EXTRA finding €1,734.00/sprint, 5 steps. |
| Risks | Alert 1 (`prod-deploy`); 3 of 4 marked steps pass (§6). |
| Flow | Two back-edges read as rework (`rework → ci`, `intent-query → spec-write`). |
| Compare | baseline · crawl · walk · run = €23,040.00 · €15,765.50 (€15,922.42 until 04 is updated) · €6,611.77 · €2,814.62. Kept human 0 · 3 · 1 · 5. Off-flow 5 · 5 · 4 · 3. |

---

## 8. Structure

Handoffs (7): `spec-write→intent-accept`, `intent-accept→test-write`, `rework→intent-query`,
`qa-test→intent-query`, `intent-query→spec-write`, `support→prod-escalation`,
`incident-fix→prod-escalation`. Pickups (5): `intent-accept`, `intent-query` ×2, `prod-escalation`
×2. Pickups don't fall from walk's 5: the ordinary path stops once (walk 3), but each issue report
has two sources. Read the two numbers apart, as Compare does.

---

## 9. Challenge

### 9.1 Revised in place

**Draft 1 was the brief taken literally:** `intent-accept` (20 min) and the daily as the only people,
`incident-fix` on all 6 incidents, no escalation, no upkeep. About **€1,175 a sprint**. I revised it,
for three reasons:
1. **It isn't a run.** 41 requires agents to report issues to a named person. `intent-query` covers
   intent, not production.
2. **Some incidents need someone accountable.** A personal-data exposure has notification duties a
   person must own. An agent is not an accountable party, and a customer message about an outage is
   not something I'd let the factory send. So `prod-escalation` takes 2 of 6.
3. **A factory nobody maintains degrades.** `factory-upkeep`, +€1,152.

I also raised `intent-accept` from 20 to 45 minutes. If the PO's reading is the only human check,
skimping on it is the cheapest way to make the factory build the wrong thing quickly.

### 9.2 Which approval could be cut, and what breaks

Only `intent-accept` is left. Cut it and an agent decides what the product does. The result is a
guess machine, not a factory.

### 9.3 Over-automated

- **No person ever reads the code or the tests.** Correctness rests on examples one person approved,
  tests one agent wrote from them, code another wrote, and a review by a third from another vendor.
  Shared blind spots across models pass all three.
- **Comprehension debt.** A codebase nobody has read gets harder for agents too. Expect
  `factory-upkeep` and `rework` to grow sprint by sprint. Neither number models that.
- **Irreversible migrations ship on an agent's go.** `prod-deploy` is irreversible and nothing but
  `release-check`'s judgement stands before it. Option B is the cheapest answer.
- **Autofix on production.** `incident-fix` rolls back. After a forward-only migration that can lose
  data. Its routing rule (no personal data, recent-change cause, 30-minute escalation) is the only
  guard.

### 9.4 Under-automated

- **The daily for two people** (€360) could be the digest alone. Kimmo's rule keeps it.
- **`intent-query` at 3 a sprint** may be optimistic early on. Each extra query is €24.

### 9.5 The strongest remaining objection

**The number is not where the risk is, and the tool can't see where it is.** The run beats the walk
under almost every cost assumption; only a stack of pessimistic ones together (€7,071) crosses it.
But its Risks section reads exactly like the baseline's, because one approval at the head of the
chain satisfies every later run-time check. Whether a dark factory is safe for this team is a
quality and accountability question, and this document can only state it.

---

## 10. Future machinery this design points at (flagged, not requested)

Nothing here needs machinery that doesn't ship; the JSON imports today. Things it shows the tool
can't do:
- **A "person saw the change" reading for run-time marks** (§6). New analysis rule; decision 52's
  area; a later stage, not crawl.
- **A cost on tool steps** (CI and sandbox compute, §5.4). New money formula, so a format question.
- **An approvals row in Compare** (41 §3.4 caveat). Touchpoints 12 → 5 understate approvals 6 → 1.
- **Seat usage limits.** A seat line can't say "covers about N heavy sessions a week". The
  breakeven treats seats as unlimited.

## 11. Open questions for Kimmo

1. **Release (§0 collision 3).** (A) as written: an agent releases, and invariant 4 is broken. Fix by
   unmarking `release-gate` in crawl and walk (my mark) or by amending 41. (B, recommended) weekly PO
   release behind flags, framed as intent, +€96, approvals 2.
2. **Production escalations go to a non-intent person.** Keep the factory owner on call
   (recommended), route them to the PO (intent purity, but the PO is on call), or remove them (not a
   run under 41, and no accountable person for a breach).
3. **`factory-upkeep` in the process?** Recommended yes. Two days a sprint is my guess.
4. **Autofix (41 §3.3).** This is the run 41 waited for. Proposed rule: autofix is allowed when drawn
   as its own `AUTOFIX:` step, bounded, with an issue report when the bound is hit.
5. **Two ~$200 seats as the factory's engine.** Usage limits and the vendor's terms for unattended
   use decide whether the AI bill is €438.62 or about €1,199. Check both before quoting the run.
6. **Team of 2.** The design saves €20k a sprint only if six people leave this process.
7. **The Risks section can't see a dark factory** (§6). Product feedback for `neo`/`data`, not a
   change to make now.
8. **Grouping and import.** As [05 §10 Q5](05-scrum-sdlc-walk.md): no `project` on the family's
   files, `"Example team"` on the seed; delete the old walk first.

*Design artifact only. Nothing here authorizes a change to the product's import, schema, analysis or
render code.*
