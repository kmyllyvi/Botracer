# Pipeline design: Scrum SDLC — crawl (AI drafts, a person reviews)

> **Superseded in part (2026-09-24):** [decision 41](../docs/design/decisions/41-level-definitions.md)
> redefines crawl. §1 rule 2 ("No `agent` nodes") is overruled, and so is the "no step is added"
> half of rule 1. Crawl now means agents do real steps in a loop (an agent does it, a person
> approves, the work moves on), with the most approvals of the three levels. This design has zero
> agents, so **it no longer qualifies as a crawl.** It needs a redesign, not a patch: its six
> `augmented` steps are assistance inside a person's step, not the loop. It's kept as written,
> for the record. Its figures and its challenge still hold for the design it is.

> Owner: hal · Date: 2026-09-18 · For: Kimmo's brief *"minimum implementation, mostly AI + human review"*
> Ambition level: **`crawl`** — the cheapest, least ambitious automation of this process that is
> still worth doing.
> Process group: **`"Scrum SDLC"`** — the same value
> [`02-scrum-sdlc-baseline`](02-scrum-sdlc-baseline.md) must carry for the two to sit side by side
> in the Compare view (decision [33](../docs/design/decisions/33-variant-lineage-and-comparison.md) §1.1).
> **Action needed:** the shipped baseline JSON and `scrumBaselinePipeline()` currently carry **no
> `process` field**. Until one of them gains `"process": "Scrum SDLC"`, importing this document
> produces a group of one and Compare renders its empty state. That is a one-key edit to the
> baseline, and it is `data`'s to make — see §8.
> Contract: `gate-and-ledger/v3`. Reads decision [16](../docs/design/decisions/16-iterations.md) (iterations,
> people, per-step counts), [22](../docs/design/decisions/22-baseline-documents-and-honest-categories.md),
> [26](../docs/design/decisions/26-risk-marks-per-step.md), [29](../docs/design/decisions/29-off-flow-steps.md),
> [32](../docs/design/decisions/32-tool-identity-on-nodes.md), [33](../docs/design/decisions/33-variant-lineage-and-comparison.md).

---

## Summary

**Same 19 nodes, same 14 edges, same team, same cadences, same €72/h, same 12 stories a sprint.**
Six human work steps gain an AI partner and become `augmented`. Nothing is deleted, no ceremony is
touched, nobody leaves the room, and **there are zero `agent` nodes** — at minimum ambition,
nothing in this process is safe to hand to a model with no one reading the output.

| | per sprint | per month (× 13/6) |
|---|---|---|
| This design | **€19,316.31** | **€41,852.00** |
| Baseline (`02-scrum-sdlc-baseline`) | €23,040.00 | €49,920.00 |
| **Δ vs baseline** | **−€3,723.69 (−16.2%)** | **−€8,068.00** |
| Surviving human touchpoints | **12** (baseline 12) | |
| Handoffs / pickups | **9 / 7** (baseline 9 / 7) | |
| Active human effort | **267 person-hours** (baseline 320) | |

**The reading that matters:** crawl cuts 16% of the cost and removes **exactly zero** human
touchpoints and **zero** handoffs. That is not a broken table — it is the definition of crawl. Six
people get a faster afternoon; the process is the same shape it was. The 53 person-hours a sprint
that disappear are *inside* steps, not between them.

**The whole AI bill is €92.31 a sprint** — 0.5% of the design. The subscription-vs-API argument
(§4) is worth €7.86 a sprint and is therefore almost irrelevant; the entire Δ is a bet on one
number, `humanShare: 0.8` on *Implement the story* (§7.2).

---

## 1. What crawl means here, stated before the table

Three rules I held myself to, because "minimum ambition" is otherwise infinitely negotiable:

1. **No step is removed and no step is added.** A step that disappears is a process change, which
   is a *walk* move (decision 33 §5.4 puts the standup-digest and the merged QA suite in walk
   precisely for this reason). Crawl changes *who does the work inside a step*, never the graph.
2. **No `agent` nodes.** An `agent` is AI with no one reading the result. §3 names the two
   candidates I considered and why each failed at this ambition level.
3. **Every ceremony stays a `gate`, at its full baseline minutes.** Meetings are where the
   easy-looking money is (€5,868/sprint, 25% of the baseline). Crawl does not touch them, and §7.1
   argues with that decision.

---

## 2. Node-by-node: baseline → crawl

`min` is `config.manualMinutes` — the **by-hand** time, unchanged from the baseline in every row
(see §2.1, this is the most important schema point in the document). `share` is
`config.humanShare`, the fraction of that by-hand time the design still pays.

| # | Node | baseline type | crawl type | min | people | times | share | €/sprint | Δ |
|---|---|---|---|---|---|---|---|---|---|
| 1 | Sprint boundary / story raised | trigger | trigger | — | — | — | — | 0 | — |
| 2 | PO writes and scopes the story | gate | **augmented** | 40 | 1 | 12 | **0.5** | 288.00 | −288.00 |
| 3 | Backlog refinement session | gate | gate | 45 | 7 | 2 | — | 756.00 | 0 |
| 4 | Sprint planning | gate | gate ⚑ | 180 | 8 | 1 | — | 1,728.00 | 0 |
| 5 | Ticket system: board and transitions | tool | tool | 15 | — | 12 | — | 0 | 0 |
| 6 | Daily standup | gate | gate | 15 | 8 | 10 | — | 1,440.00 | 0 |
| 7 | **Implement the story** | gate | **augmented** | 960 | 1 | 12 | **0.8** | **11,059.20** | −2,764.80 |
| 8 | Peer code review | gate | **augmented** ⚑ | 45 | 1 | 12 | **0.7** | 453.60 | −194.40 |
| 9 | CI: build, unit tests, lint, SAST | tool | tool | 45 | — | 12 | — | 0 | 0 |
| 10 | Auto-deploy to staging on merge | tool | tool | 15 | — | 12 | — | 0 | 0 |
| 11 | QA verifies the story | gate | **augmented** | 90 | 1 | 12 | **0.75** | 972.00 | −324.00 |
| 12 | Manual regression pass | gate | **augmented** | 240 | 2 | 0.5 | **0.75** | 216.00 | −72.00 |
| 13 | Release go/no-go | gate | gate ⚑ | 45 | 4 | 0.5 | — | 108.00 | 0 |
| 14 | Promote build to production | tool | tool | 90 | — | 0.5 | — | 0 | 0 |
| 15 | Alerting and dashboards | tool | tool | 120 | — | 1 | — | 0 | 0 |
| 16 | On-call triage of production issues | gate | **augmented** | 60 | 1 | 6 | **0.6** | 259.20 | −172.80 |
| 17 | Sprint review / demo | gate | gate ⚑ | 90 | 10 | 1 | — | 1,080.00 | 0 |
| 18 | Sprint retrospective | gate | gate ⚑ | 90 | 8 | 1 | — | 864.00 | 0 |
| 19 | Increment in production | output | output | — | — | — | — | 0 | — |
| | **Seats** (§4) | | | | | | | **92.31** | +92.31 |
| | **Total** | | | | | | | **19,316.31** | **−3,723.69** |

⚑ = `config.mustStayHuman: true` (§5.2).

Steps by type: **1 trigger · 6 human · 6 augmented · 5 tool · 1 output** (baseline: 1 · 12 · 5 · 1).

### 2.1 The correction to the brief: `manualMinutes` does **not** drop on an augmented step

The brief asked for "realistic `manualMinutes` for human review time — meaningfully less than the
baseline's by-hand minutes." **I did not do that, deliberately, and it would have been a real
error.**

On an `augmented` node the engine prices
`stepHumanCost(n, manualMinutes × humanShare, count, rate)`. `manualMinutes` keeps its one meaning
everywhere in `gate-and-ledger/v3`: *what this step costs a person by hand.* `humanShare` is the
surviving fraction. Lowering both would:

- **double-count the saving.** 960 → 480 minutes *and* `humanShare: 0.8` prices the developer's
  story at 384 minutes, not 768 — a 60% cut dressed as a 20% one.
- **silently move the "If done by hand" floor.** `nodeManualCost()` reads `manualMinutes` at full
  strength, so the counterfactual would fall with the design and the verdict bar's saving would be
  understated at the same time the design cost was overstated.
- **destroy the Δ row's arithmetic.** Compare's Δ (decision 33 §2.2 row 3) is design-vs-design and
  relies on both columns describing the same underlying work. A crawl column whose by-hand figures
  differ from the baseline's is not comparable to it, and nothing in the tool would say so.

So every `manualMinutes` below is byte-identical to the baseline's, and the entire reduction lives
in six `humanShare` values. That also makes the design falsifiable in one place: disagree with the
share, change one field, watch one number move.

### 2.2 Why each share is what it is

| Step | share | The argument, and the direction it is most likely wrong |
|---|---|---|
| PO writes the story (0.5) | AI drafts the story, acceptance criteria and edge cases from a one-line intent; the PO rewrites and owns it. Drafting from a blank page is where an assistant is strongest, and 40 minutes is mostly blank page. **Probably conservative** — 0.4 is defensible. |
| **Implement the story (0.8)** | A 20% saving on a developer's day, which is the believable end of what a coding assistant does on a real codebase with real context. **This is 74% of the entire Δ** (€2,764.80 of €3,723.69). 0.9 nearly halves crawl's case; 0.7 raises it 40%. §7.2. |
| Peer code review (0.7) | AI posts a pre-review on the PR — style, obvious defects, missing tests, a diff summary. The human still reads the diff and approves, because approving is the point of the step. 30% off 45 minutes is one skipped read-through, not a replaced reviewer. |
| QA verifies the story (0.75) | AI generates test charters and candidate cases from the acceptance criteria and drafts the defect reports. **Exploratory testing itself is not drafted** — someone still uses the product. 25% is the setup-and-writing-up half. |
| Manual regression pass (0.75) | **Revised up from 0.6 during §7.3's challenge.** AI can draft and maintain the scripted checklist from the release diff and triage the results; it cannot execute a manual pass, which is where nearly all of the 240 minutes goes. Automating execution is walk's job. |
| On-call triage (0.6) | AI drafts the incident summary from logs and traces and proposes a likely cause. The human still decides hotfix-or-backlog and talks to whoever is affected. The 40% is the reading-logs-at-2am half. |

---

## 3. Why there are zero `agent` nodes

Two candidates, both rejected at this ambition level:

1. **A standup digest agent** (reads the board, posts yesterday/today/blockers, no meeting).
   Rejected: it *replaces a ceremony*, which is a process change and therefore walk — decision 33
   §5.4 already sketches exactly this as walk's first move, and it is the single move in the whole
   ladder that removes a human touchpoint (12 → 11) without removing a handoff. Cashing it in crawl
   would leave walk with nothing to be.
2. **A release-notes / changelog agent** on merge. Rejected on a cheaper ground: it is a *new node*,
   it is the smallest money in the document, and its output is customer-facing by construction —
   an unread customer-facing artifact is precisely the thing a minimum-ambition design should not
   be the first to ship.

Naming the absence is the design statement: **crawl's claim is that AI is worth buying for this
team even if a person reads absolutely everything it writes.** If that claim doesn't hold, the
answer is not "review less" — it's that crawl isn't worth doing.

---

## 4. Price it: seats vs API, and why it barely matters

**Seats (the shipped choice).** Two lines, `subscriptions` at the pipeline level (decision 08):

| plan | €/seat/mo | seats | who | €/mo |
|---|---|---|---|---|
| AI coding assistant — team plan | 30 | 6 | 5 developers + QA engineer | 180 |
| AI assistant — product/analysis plan | 20 | 1 | Product Owner | 20 |
| | | **7** | | **€200 / mo** |

`seatsPerIteration = 200 ÷ (13/6) = ` **€92.31 / sprint** (`fmtSeats()` renders `≈ €92.31`).

**API (the alternative, priced per step).** `MODELS` ships €0.030/run for a Sonnet-class model,
which is a placeholder several orders of magnitude below what an agentic coding session actually
costs. Hand-edited to something defensible, kept in `config.api` on every node so the engine can
compute a real breakeven:

| Step | €/occurrence | × times / sprint | €/sprint |
|---|---|---|---|
| PO writes the story | 0.15 | 12 | 1.80 |
| **Implement the story** | **6.00** | 12 | **72.00** |
| Peer code review | 0.40 | 12 | 4.80 |
| QA verifies the story | 0.30 | 12 | 3.60 |
| Manual regression pass | 1.50 | 0.5 | 0.75 |
| On-call triage | 0.25 | 6 | 1.50 |
| **Total** | | | **€84.45 / sprint** (€182.98 / mo) |

**Breakeven** (`subscriptionSummary().breakeven`, `kind: "threshold"`):

```
runs = ceil( (seatsPerIteration − fixedCoveredApi) / inheritingCoveredApiPerRun )
     = ceil( (92.3077 − 2.25) / 6.85 )   [6.85 = 0.15 + 6.00 + 0.40 + 0.30]
     = ceil( 13.147 ) = 14
```

**Seats pay off from 14 stories a sprint. This team does 12.** At today's volume the API route is
**€7.86 a sprint cheaper** (€17.03/mo) — and I shipped seats anyway, for one reason that the
arithmetic cannot see: the €84.45 prices only the six steps in this document, while the seat covers
the ~35% of paid time the document doesn't model at all (§5 of the baseline doc). A developer with
a seat uses it on the spike, the incident, the dependency bump and the thing that never became a
story. A metered API bill that only covers modeled steps would be an underestimate pretending to be
a saving.

**The finding worth keeping:** the seats-vs-API decision is worth **0.04% of this design**. Both
routes put the total AI bill at roughly €90/sprint against a €19,316 process. Any hour spent
choosing between them is spent on the wrong question; the right question is the 0.8 in §2.2.

### 4.1 Every human gate costs money — the ledger nobody asks for

Six gates survive, and they are **€5,976 a sprint, 31% of the design** — 65× the entire AI bill:

| gate | €/sprint | €/year (26 sprints) |
|---|---|---|
| Sprint planning | 1,728.00 | 44,928 |
| Daily standup | 1,440.00 | 37,440 |
| Sprint review / demo | 1,080.00 | 28,080 |
| Sprint retrospective | 864.00 | 22,464 |
| Backlog refinement | 756.00 | 19,656 |
| Release go/no-go | 108.00 | 2,808 |

A design can be token-cheap and people-expensive, and this one is: **crawl spends €200/month on AI
and €155,376/year on meetings.**

---

## 5. The marks, called out

### 5.1 `config.offFlow` — unchanged from the baseline

`refinement`, `planning`, `standup`, `sprint-review`, `retro` — the same five, for the same reason
(decision 29): they run on their own clock, nothing downstream waits for their result. Crawl touches
none of them, so the convention carries over verbatim and **off-flow steps stay 5**. That row is
what stops a reader crediting crawl's unchanged handoff count to anything other than "nothing
structural changed" (decision 33 §2.2 row 6).

### 5.2 `config.mustStayHuman` — five, and the two I deliberately left off

The baseline set none, on purpose: marking a step un-automatable is a claim about the *future*, and
a baseline records the present (baseline doc §7). A variant designer has to argue for each one. Five
arguments:

| Step | Why a named person stays |
|---|---|
| **Sprint planning** | The sprint commitment is a negotiation between a PO and the people who will do the work. A model can propose a plan; it cannot be the party that agreed to it. |
| **Peer code review** ⚑ | AI drafts the review (that is the augmentation); **approval and merge stay a person's signature.** The step is augmented and kept human at once, which is exactly the combination the two fields exist to express. |
| **Release go/no-go** | The baseline doc §7 calls this the clearest case in the document and declines to mark it. I am marking it. What the 45 minutes buys is not analysis — it is four named people, one of them the PO, having looked at the risk list before a customer did. That is an accountability structure, and accountability cannot be delegated to something that cannot be held to account. |
| **Sprint review / demo** | The point is stakeholders reacting to working software in front of the team. A generated demo report is a different artifact with the same name. |
| **Sprint retrospective** | A team talking about how it works. Automating it produces a document; the value was the conversation. |

**Deliberately *not* marked, and this is a message to the walk designer:**

- **Daily standup** (€1,440/sprint, the second-most-expensive gate). I think a digest could replace
  most of it. I am not doing it in crawl (§3), and I am not foreclosing it either.
- **Backlog refinement** (€756/sprint). Sizing and splitting is a genuinely good augmentation
  candidate; crawl leaves it alone because it is a meeting, not because it must stay one.

Marking those two would have been using `mustStayHuman` as a synonym for "not this slice", which is
not what it means. It is an ambition decision, not a scope note.

### 5.3 `config.riskMarks` — three steps, and no `money` anywhere

Assurance facts, orthogonal to ambition (decision 26); they change no cost and suppress no ladder rung.

| Step | marks | Why |
|---|---|---|
| **Promote build to production** | `customer-facing`, `irreversible`, `personal-data` | Its output reaches every user unreviewed; undoing it means a rollback and a migration, not an edit in this workflow; the migrations it runs touch identifiable people's records. |
| **Release go/no-go** | `customer-facing`, `irreversible` | It is the decision that makes the above happen. No `personal-data` — the meeting reads a risk list, not a database. |
| **On-call triage** | `customer-facing`, `personal-data` | The responder reads production logs and traces containing real users' data, and communicates with affected customers. |

**No step carries `money`, and that is a deliberate assertion, not an omission.** Nothing in this
process moves funds. If this team's product takes payments, `prod-deploy` and `support` would both
gain the mark, and a real team should add it rather than inherit my guess. Absence means "not
stated", never "safe" — which is exactly why I am stating it here rather than leaving it to be read
off the JSON.

### 5.4 `config.toolKind` — the five tool steps identify themselves

`linear` (board), `ci` (CI, staging deploy, production promotion — three steps, so the generated
Tool stack board collapses the two in the `test` lane into one card with two jump links and shows
the `deploy`-lane one separately), `sentry` (alerting). No `toolKind` on the six augmented steps —
they name their tool in `config.model` and a second name for the same fact could disagree with the
first (decision 32 §1.4).

---

## 6. Figures to check the tool against on import

| figure | expected |
|---|---|
| Import warnings | **none** |
| Verdict bar | If done by hand **€24,318.00/sprint** → this design **€19,316.31/sprint** → **€5,001.69 cheaper than by hand (21%)** |
| Top "Est. cost" chip | €19,316.31 / sprint · secondary €41,852.00 / mo |
| Human touchpoints | **12 · 17 by hand** |
| Active human effort | **267 person-hours / sprint** (baseline 320) |
| Seats row | €92.31 / sprint |
| Breakeven | **threshold, "pay off from 14"** (§4) |
| Priciest node (highlight + callout) | **Implement the story**, €11,059.20, unique max |
| Handoffs / pickups | **9 / 7** |
| Off-flow steps | **5** |
| `uniformRuns()` | **false** |
| Analysis categories | **1 Cost concentration** (Implement, 11,059.20 / 19,316.31 = **57%**), **16 Nothing flagged**, 0 Cost lever, 0 Unmeasured |
| Kept human by decision | **5** |
| Compare view | empty state **until the baseline carries `"process": "Scrum SDLC"`** (§8) |

**The €1,278 cross-check** (decision 33 §5.3, reproduced exactly): this document's own verdict bar
says €5,001.69 cheaper than by hand. Compare's Δ vs baseline says €3,723.69. The difference is
**€1,278.00** — the five invented tool counterfactuals every variant inherits unchanged. Design-vs-
design cancels the constant; each column's own savings figure does not. That is why Compare refuses
to show the latter, and it is a live arithmetic check on this document.

---

## 7. Challenge: arguing against my own design

### 7.1 "You automated the work and left every meeting alone. The meetings are 31% of the cost."

The strongest structural objection. €5,976/sprint of ceremony survives untouched while I shaved 20%
off a developer's afternoon. A cost-first designer would go straight at the standup: 15 min × 8
people × 10 days = 20 person-hours a sprint, €37,440 a year, for information a board already holds.

**Why I still didn't:** the standup is not bought with its status update — a board buys status. It
is bought with eight people noticing the same problem on the same morning. Replacing it is a
*process* change with a behavioural failure mode (the digest gets skimmed, the blocker surfaces two
days later), and a minimum-ambition design should not lead with the change whose downside is
invisible for a fortnight. It is walk's first move and decision 33 §5.4 already scopes it there.

**What I concede:** if crawl is judged on Δ alone, this is the wrong call — one ceremony move is
worth more than four of my six augmentations put together.

### 7.2 "76% of your Δ is one invented number."

True, and unfixable from inside the tool. `humanShare: 0.8` on *Implement the story* is worth
€2,764.80 of the €3,723.69. Move it to 0.9 and crawl's Δ falls to €1,382/sprint against a €200/mo
seat bill and an unpriced rollout cost (onboarding, prompt and context setup, the review fatigue of
reading machine-written diffs) that this document has nowhere to record. **Crawl could be
net-negative and no number on this canvas would show it** — decision 33 §2.4's last bullet names
this gap at the epic level; here it is, concrete.

The honest position: 0.8 is a hypothesis with a cheap test. Run it for two sprints, measure cycle
time on stories, and replace the field.

### 7.3 "Your regression share was a fantasy." — revised in place

Original draft: `regression` at `humanShare: 0.6`. That priced a 40% cut on a 240-minute scripted
manual pass, which would mean AI executing the pass — it does not; it drafts and maintains the
checklist and triages the output. **Revised to 0.75** (€172.80 → €216.00, +€43.20/sprint,
Δ 16.3% → 16.2%). The table in §2 and every total in this document are post-revision.

### 7.4 "Which human gate would you cut, and what breaks?"

**Release go/no-go, €108/sprint** — the cheapest human step in the document by a factor of seven,
and the one I just marked `mustStayHuman`. On a team with CI, automated regression and one-click
rollback, a 45-minute four-person meeting to approve a button press is pure theatre and cutting it
saves €2,808 a year.

**What breaks: nothing financial, which is the trap.** The first bad release has nobody who can say
they decided. That is an accountability structure, not a cost, and the tool prices only one of
those two things. This is the single clearest case in the document for holding a €108 line against
a cost engine that can only see €108 — and the reason `mustStayHuman` exists as a separate axis from
cost at all.

### 7.5 Over- and under-automated

- **Over-automated: `qa-test` at 0.75.** If exploratory testing is genuinely exploratory, the 25%
  saving is charting and write-up, and on a team whose QA already works from good acceptance
  criteria there may be no 25% there at all. This is the share I'd expect a real QA engineer to
  reject first.
- **Under-automated: `story-write` at 0.5** and `refinement` left as a plain gate. Drafting stories
  and splitting them are the two things in this whole document a model does best, and crawl
  captures one at half strength and the other not at all. A more aggressive crawl takes
  `story-write` to 0.4 and makes `refinement` augmented at 0.8 — about €200/sprint more, for the
  design's least controversial automation.

### 7.6 The sharpest unresolved objection

**Crawl removes zero human touchpoints and zero handoffs, so a skeptic can call it "buying tools,
not designing a workflow" — and the tool cannot refute that.** The 53 person-hours a sprint it
claims to free are entirely a function of six unmeasured `humanShare` fractions; the two structural
rows Compare puts front and centre both read *unchanged*. Decision 33 §5.3 calls that
side-by-side reading "the surface's best moment". It is equally readable as the surface's most
damning one: a design that costs 16% less and looks, structurally, exactly like the thing it
replaced. Nothing in this document resolves that, and nothing in the tool can — it would need
measured cycle time, which is B5 part 2, parked.

---

## 8. Importing this

The JSON below imports as a single pipeline. Paste it into Import.

**To make Compare work, the baseline needs one key.** Decision 33 §10 already lists this as a doc to
reconcile: `02-scrum-sdlc-baseline.json` and `scrumBaselinePipeline()` in `index.html` each need
`"process": "Scrum SDLC"` added at the top level, between `purpose` and `level`. Without it the two
documents are two groups of one. **That is `data`'s change to make, not mine** — I write under
`docs/design/` only. Alternatively Kimmo can type `Scrum SDLC` into the baseline's Process field in
the topbar, which does the same thing for the stored copy.

**Future / walk-and-run machinery flagged, not requested:** nothing in this design needs it. Every
field used here ships today. The three things this document wanted and could not have are all
already parked — per-node rates (BL-007b, so a 10-person sprint review isn't priced at a developer's
rate), elapsed/cycle time as a second value axis (B5 part 2, the only thing that could settle §7.6),
and any expression of the build-and-rollout cost of the automation itself (named out of the epic).

---

## 9. The document

```json
{
  "format": "gate-and-ledger/v3",
  "name": "Scrum SDLC — crawl (AI drafts, a person reviews)",
  "purpose": "Minimum-ambition automation of the same 8-person Scrum process: six human work steps gain an AI partner that drafts, and a person reviews everything it writes. No step is removed, no ceremony is touched, and no step runs without a human reading its output.",
  "process": "Scrum SDLC",
  "level": "crawl",
  "iteration": { "name": "sprint", "weeks": 2 },
  "runs": 12,
  "rate": 72,
  "currency": "€",
  "subscriptions": [
    { "plan": "AI coding assistant — team plan", "seatPrice": 30, "seats": 6 },
    { "plan": "AI assistant — product/analysis plan", "seatPrice": 20, "seats": 1 }
  ],
  "nodes": [
    {
      "id": "sprint-start",
      "type": "trigger",
      "title": "Sprint boundary / story raised",
      "config": {
        "stage": "plan",
        "fields": [
          { "label": "Team", "value": "1 PO, 1 scrum master (50%), 5 devs, 1 QA engineer — 8 heads, ~7.5 FTE. Unchanged from the baseline." },
          { "label": "Cadence", "value": "2-week sprint, 10 working days, 12 stories per sprint, release to production every other sprint." },
          { "label": "Rate", "value": "One blended loaded rate of €72/h across all eight people — a known distortion (BL-007b)." },
          { "label": "What crawl changes", "value": "Six work steps become augmented (AI drafts, a person reviews). Zero agent steps, zero steps removed, zero ceremonies touched. 7 assistant seats, €200/mo." }
        ]
      }
    },
    {
      "id": "story-write",
      "type": "augmented",
      "title": "PO writes and scopes the story",
      "config": {
        "stage": "plan",
        "model": "Claude — Sonnet-class",
        "mode": "subscription",
        "api": 0.15,
        "humanShare": 0.5,
        "manualMinutes": 40,
        "fields": [
          { "label": "What the AI does", "value": "Drafts the story, acceptance criteria and edge cases from the one-line intent in the backlog, in the team's story template." },
          { "label": "What the person does", "value": "PO rewrites, cuts the wrong criteria, sets scope and owns the result. Nothing reaches the board unread." },
          { "label": "Typical role", "value": "Product Owner" },
          { "label": "Share note", "value": "0.5 — 40 min by hand is mostly blank page, which is where drafting helps most. Probably conservative; 0.4 is defensible." }
        ]
      }
    },
    {
      "id": "refinement",
      "type": "gate",
      "title": "Backlog refinement session",
      "config": {
        "stage": "plan",
        "manualMinutes": 45,
        "people": 7,
        "perIteration": 2,
        "offFlow": true,
        "fields": [
          { "label": "Task description", "value": "Whole-team session: clarify upcoming stories, size them, split the ones that are too big." },
          { "label": "Typical role", "value": "PO + 5 devs + QA (scrum master optional, not counted)" },
          { "label": "Crawl note", "value": "Unchanged. Deliberately NOT marked mustStayHuman — sizing and splitting is a good augmentation candidate, left open for walk." }
        ]
      }
    },
    {
      "id": "planning",
      "type": "gate",
      "title": "Sprint planning",
      "config": {
        "stage": "plan",
        "manualMinutes": 180,
        "people": 8,
        "perIteration": 1,
        "offFlow": true,
        "mustStayHuman": true,
        "fields": [
          { "label": "Task description", "value": "Agree the sprint goal, pull stories into the sprint, plan the first days of work." },
          { "label": "Typical role", "value": "Whole team (PO, scrum master, 5 devs, QA)" },
          { "label": "Why it stays human", "value": "The sprint commitment is a negotiation between a PO and the people who will do the work. A model can propose a plan; it cannot be the party that agreed to one." }
        ]
      }
    },
    {
      "id": "ticket-board",
      "type": "tool",
      "title": "Ticket system: board and transitions",
      "config": {
        "stage": "build",
        "toolKind": "linear",
        "manualMinutes": 15,
        "fields": [
          { "label": "Connector / note", "value": "Jira/Linear: states, links, automatic transitions from branch and PR events." },
          { "label": "By-hand counterfactual", "value": "15 combined person-minutes per story if the board were kept by hand. Invented number, inherited unchanged from the baseline — see design doc §6." }
        ]
      }
    },
    {
      "id": "standup",
      "type": "gate",
      "title": "Daily standup",
      "config": {
        "stage": "build",
        "manualMinutes": 15,
        "people": 8,
        "perIteration": 10,
        "offFlow": true,
        "fields": [
          { "label": "Task description", "value": "Daily 15-minute sync on progress, plan for the day and blockers." },
          { "label": "Typical role", "value": "Whole team" },
          { "label": "Crawl note", "value": "€1,440/sprint and untouched. Deliberately NOT marked mustStayHuman: replacing it with a digest is walk's first move, not a refusal." }
        ]
      }
    },
    {
      "id": "implement",
      "type": "augmented",
      "title": "Implement the story",
      "config": {
        "stage": "build",
        "model": "Claude — Sonnet-class",
        "mode": "subscription",
        "api": 6.0,
        "humanShare": 0.8,
        "manualMinutes": 960,
        "fields": [
          { "label": "What the AI does", "value": "Pair-programs in the editor: scaffolds, writes first-pass implementations and unit tests, explains unfamiliar code, drafts the rework from review and QA comments." },
          { "label": "What the person does", "value": "Designs the change, decides what is correct, reads and owns every line that merges." },
          { "label": "Typical role", "value": "Developer" },
          { "label": "Share note", "value": "0.8 — a 20% saving on a developer's day, the believable end of assistant claims on a real codebase. THIS IS 74% OF THE WHOLE DESIGN'S SAVING. 0.9 halves it; 0.7 raises it 40%. Test it, don't trust it." }
        ]
      }
    },
    {
      "id": "review",
      "type": "augmented",
      "title": "Peer code review",
      "config": {
        "stage": "build",
        "model": "Claude — Sonnet-class",
        "mode": "subscription",
        "api": 0.4,
        "humanShare": 0.7,
        "manualMinutes": 45,
        "mustStayHuman": true,
        "fields": [
          { "label": "What the AI does", "value": "Posts a pre-review on the PR: diff summary, style and obvious defects, missing tests, risky changes worth a closer look." },
          { "label": "What the person does", "value": "Reads the diff, judges the design, and approves. Approval and merge are a named person's signature." },
          { "label": "Typical role", "value": "A second developer" },
          { "label": "Why it stays human", "value": "Augmented AND kept human: the AI drafts the review, the person signs it off. The two fields exist to express exactly this combination." }
        ]
      }
    },
    {
      "id": "ci",
      "type": "tool",
      "title": "CI: build, unit tests, lint, SAST",
      "config": {
        "stage": "test",
        "toolKind": "ci",
        "manualMinutes": 45,
        "fields": [
          { "label": "Connector / note", "value": "Runs automatically on every push and on the merge queue. Deterministic, no AI. Unchanged by crawl." },
          { "label": "By-hand counterfactual", "value": "45 combined person-minutes per story of local builds, test runs and manual lint. Invented number, inherited unchanged." }
        ]
      }
    },
    {
      "id": "staging-deploy",
      "type": "tool",
      "title": "Auto-deploy to staging on merge",
      "config": {
        "stage": "test",
        "toolKind": "ci",
        "manualMinutes": 15,
        "fields": [
          { "label": "Connector / note", "value": "Merge to main builds an artifact and deploys it to staging with no human step." },
          { "label": "By-hand counterfactual", "value": "15 combined person-minutes per story of manual deployment. Invented number, inherited unchanged." }
        ]
      }
    },
    {
      "id": "qa-test",
      "type": "augmented",
      "title": "QA verifies the story",
      "config": {
        "stage": "test",
        "model": "Claude — Sonnet-class",
        "mode": "subscription",
        "api": 0.3,
        "humanShare": 0.75,
        "manualMinutes": 90,
        "fields": [
          { "label": "What the AI does", "value": "Generates test charters and candidate cases from the acceptance criteria and the diff; drafts the defect reports afterwards." },
          { "label": "What the person does", "value": "Actually uses the product on staging. Exploratory testing is not drafted." },
          { "label": "Typical role", "value": "QA engineer" },
          { "label": "Share note", "value": "0.75 — only the charting-and-writing-up quarter is automatable. The share a real QA engineer is most likely to reject." }
        ]
      }
    },
    {
      "id": "regression",
      "type": "augmented",
      "title": "Manual regression pass before release",
      "config": {
        "stage": "test",
        "model": "Claude — Sonnet-class",
        "mode": "subscription",
        "api": 1.5,
        "humanShare": 0.75,
        "manualMinutes": 240,
        "people": 2,
        "perIteration": 0.5,
        "fields": [
          { "label": "What the AI does", "value": "Drafts and maintains the scripted checklist from the release diff, and triages the results into likely-real vs likely-noise." },
          { "label": "What the person does", "value": "Executes the manual pass. That is where nearly all 240 minutes goes and AI does not touch it at this level." },
          { "label": "Typical role", "value": "QA engineer + one developer" },
          { "label": "Share note", "value": "0.75 — revised up from a first-draft 0.6, which implicitly priced AI executing the pass. Automating execution is a walk move." }
        ]
      }
    },
    {
      "id": "release-gate",
      "type": "gate",
      "title": "Release go/no-go",
      "config": {
        "stage": "deploy",
        "manualMinutes": 45,
        "people": 4,
        "perIteration": 0.5,
        "mustStayHuman": true,
        "riskMarks": ["customer-facing", "irreversible"],
        "fields": [
          { "label": "Task description", "value": "Review the release candidate, the regression result and open risks; decide to ship or hold." },
          { "label": "Typical role", "value": "PO, scrum master, tech lead, QA" },
          { "label": "Why it stays human", "value": "The cheapest human step here (€108/sprint) and the one to defend hardest. It is not bought with 45 minutes of analysis — it is bought with four named people having looked at the risk list before a customer did. Accountability cannot be delegated to something that cannot be held to account." }
        ]
      }
    },
    {
      "id": "prod-deploy",
      "type": "tool",
      "title": "Promote build to production",
      "config": {
        "stage": "deploy",
        "toolKind": "ci",
        "manualMinutes": 90,
        "perIteration": 0.5,
        "riskMarks": ["customer-facing", "irreversible", "personal-data"],
        "fields": [
          { "label": "Connector / note", "value": "One-click promotion of the staging artifact, with automatic migrations and rollback." },
          { "label": "By-hand counterfactual", "value": "90 combined person-minutes per release of runbook steps. Invented number, inherited unchanged." },
          { "label": "Risk note", "value": "Reaches every user unreviewed; undoing it means a rollback and a migration, not an edit in this workflow; the migrations touch identifiable people's records. No `money` mark — nothing here moves funds. If this product takes payments, add it." }
        ]
      }
    },
    {
      "id": "alerting",
      "type": "tool",
      "title": "Alerting and dashboards",
      "config": {
        "stage": "operate",
        "toolKind": "sentry",
        "manualMinutes": 120,
        "perIteration": 1,
        "fields": [
          { "label": "Connector / note", "value": "Thresholds, error-rate alerts and on-call paging. Deterministic rules, no AI. Unchanged by crawl." },
          { "label": "By-hand counterfactual", "value": "120 combined person-minutes per sprint of log-watching. Invented number, inherited unchanged." }
        ]
      }
    },
    {
      "id": "support",
      "type": "augmented",
      "title": "On-call triage of production issues",
      "config": {
        "stage": "operate",
        "model": "Claude — Sonnet-class",
        "mode": "subscription",
        "api": 0.25,
        "humanShare": 0.6,
        "manualMinutes": 60,
        "perIteration": 6,
        "riskMarks": ["customer-facing", "personal-data"],
        "fields": [
          { "label": "What the AI does", "value": "Drafts the incident summary from logs and traces, correlates with recent deploys and proposes a likely cause." },
          { "label": "What the person does", "value": "Decides hotfix or backlog, and talks to whoever is affected." },
          { "label": "Typical role", "value": "Developer on rotation" },
          { "label": "Share note", "value": "0.6 — the reading-logs-at-2am 40% is where the assistant earns its seat. 6 incidents per sprint, a cadence of its own." }
        ]
      }
    },
    {
      "id": "sprint-review",
      "type": "gate",
      "title": "Sprint review / demo",
      "config": {
        "stage": "operate",
        "manualMinutes": 90,
        "people": 10,
        "perIteration": 1,
        "offFlow": true,
        "mustStayHuman": true,
        "fields": [
          { "label": "Task description", "value": "Demo the increment to stakeholders, collect feedback, adjust the backlog." },
          { "label": "Typical role", "value": "Whole team plus ~2 stakeholders" },
          { "label": "Why it stays human", "value": "The point is stakeholders reacting to working software in front of the team. A generated demo report is a different artifact with the same name." }
        ]
      }
    },
    {
      "id": "retro",
      "type": "gate",
      "title": "Sprint retrospective",
      "config": {
        "stage": "operate",
        "manualMinutes": 90,
        "people": 8,
        "perIteration": 1,
        "offFlow": true,
        "mustStayHuman": true,
        "fields": [
          { "label": "Task description", "value": "Inspect how the team worked this sprint and commit to one or two improvements." },
          { "label": "Typical role", "value": "Whole team, facilitated by the scrum master" },
          { "label": "Why it stays human", "value": "A team talking about how it works. Automating it produces a document; the value was the conversation." }
        ]
      }
    },
    {
      "id": "increment",
      "type": "output",
      "title": "Increment in production",
      "config": {
        "stage": "operate",
        "fields": [
          { "label": "Definition of done", "value": "Merged, deployed, verified by QA, demoed at sprint review and released to production within two sprints. Unchanged from the baseline — crawl changes how the work is done, not what done means." }
        ]
      }
    }
  ],
  "conns": [
    { "from": "sprint-start", "to": "story-write" },
    { "from": "story-write", "to": "ticket-board" },
    { "from": "ticket-board", "to": "implement" },
    { "from": "implement", "to": "review" },
    { "from": "review", "to": "ci" },
    { "from": "ci", "to": "staging-deploy" },
    { "from": "staging-deploy", "to": "qa-test" },
    { "from": "qa-test", "to": "regression" },
    { "from": "regression", "to": "release-gate" },
    { "from": "release-gate", "to": "prod-deploy" },
    { "from": "prod-deploy", "to": "alerting" },
    { "from": "alerting", "to": "support" },
    { "from": "support", "to": "increment" },
    { "from": "prod-deploy", "to": "increment" }
  ]
}
```

*Design artifact only. Nothing here authorizes a change to the product's import, schema, analysis or
render code. The one product change it depends on — adding `"process": "Scrum SDLC"` to the shipped
baseline seed — is `data`'s call and Kimmo's to approve.*
