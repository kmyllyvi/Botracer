# 52 — Oversight before the effect: where each risk mark's harm happens

> Owner: hal · Status: **binding design decision (Kimmo, 2026-09-28), nothing shipped** · Date: 2026-09-28
> Builds: `data`, **after** `belle`'s wording pass (§6) and **after** decision 51 (BL-014a) ships,
> because the rule below reads 51's back-edge set.
> **Kimmo's calls, 2026-09-28:** (1) `money` is read **at run time** (a person before it or doing
> it), as recommended. (2) **Ship as written.** The "same person before and at the step" gap that
> leaves the trial's migration step unflagged moves to BL-014e.
> Wording: `belle` owns every final string. Quoted sentences here are *claim specifications*.
> Trigger: `backlog.md` → BL-014b, from the Trial-A cold-session trial.
>
> Reads: [26](26-risk-marks-per-step.md) (marks are asserted facts, enter no formula, never
> suppress a rung) · [38](38-analysis-axes.md) §2.2 (C1/C2/C3, "names the fact and stops") ·
> [40](40-analysis-axes-shipped.md) · [49](49-analysis-overview-shipped.md) ·
> [ux/11](../ux/11-risk-marks.md) · [ux/16](../ux/16-analysis-axes.md) · [ux/22](../ux/22-analysis-overview.md).
> Checked against `index.html` 2026-09-28: `firstUncheckedOutput()`, `oversightAxisData()`,
> `oversightFindingsHtml()`, `oversightMatrixHtml()`, `annotateRiskFlags()`, `riskLaneCell()`,
> `risksSectionHtml()`, `flowEdges()`, `scrumBaselinePipeline()`. Trial document:
> `Trial-A/Platform & Product/trial-a-dev-baseline.json`.

---

## Finding

C1 asks one question for every mark: *does a person sit between this step and an output?* That
is the right question for exactly one of the four marks. For the other three, the harm happens
**when the step runs**. A person after the step can notice the damage but can't prevent it.

The trial shows the wrong answer being given for a wrong reason. *"Schema change applied straight
to production Supabase"* (`irreversible`, `personal-data`) counts as covered because the walk from
it stops at *"Builder eyeballs the result"*, and that person looks at production after the data
has already changed.

**This decision changes one graph test, one matrix column and some strings.** It changes no cost,
no category, no lever, no touchpoint count and no document field. `format` is untouched, and
nothing is added to the document.

**Up front, since it's what Kimmo will check first:** under this rule, the trial's migration step is
**still not flagged**. The reason changes, though. The rule now finds a person *before* the step,
not after it: the builder frames the prompt and reads the Cursor output, then runs the migration by
hand. On the graph, that is a person before the effect. What the graph can't say is that the same
person wrote it, and that nobody reviewed the migration as a migration. That is BL-014e ("who"), not
this. §7.1 and §8 Q2.

---

## 1. Per mark: where the harm happens

Decision 26's own definitions decide this, not new judgement:

| Mark | Decision 26 definition (verb) | Harm happens | Test | Why |
|---|---|---|---|---|
| `irreversible` | undoing its **effect** needs more than an edit inside this workflow | **when it runs** | person **before** (or doing it) | The effect *is* the step running. Anyone after it is doing an undo, and the mark says the undo isn't available. |
| `money` | **moves, commits, authorises** money (or writes a number someone is billed from) | **when it runs** | person **before** (or doing it) | A payment sent, a charge made or a commitment signed is out of the workflow's hands once the step runs. Getting it back is a separate process (a refund, a chargeback, a dispute), which is `irreversible`'s test failing by another name. The "writes a figure acted on later" sub-case is an output-time harm. The rule deliberately gets that case wrong in the safe direction (§7.2, §8 Q1). |
| `personal-data` | **reads, stores or transmits** data about an identifiable person | **when it runs** | person **before** (or doing it) | The regulated act is the processing itself. Sending records to a model API, copying production data into a dev session, or writing personal data to a log are all disclosures at execution. A reviewer downstream can't take a disclosure back. Harm that happens when data *reaches an outsider* is `customer-facing`'s job, not this mark's. |
| `customer-facing` | its **output** reaches someone outside the team without another person reading it first | **at the output** | person **between it and an output** (unchanged) | The definition is about where the result goes. A person upstream never saw *this* step's output, so they don't count. The step's own doer doesn't count either, because 26 §2.2 says "*another* person". Today's walk is correct for this mark. |

**Several marks on one step:** each mark is tested on its own, and the step is C1 if **any** of its
marks fails its own test. The finding names only the marks that failed, each with its own test.
Marks are independent and unranked (26 §2.0 rule 5), so no combined or "worst" test exists.

The rule is one constant, `MARK_TIMING = { money: "run", "customer-facing": "output",
irreversible: "run", "personal-data": "run" }`. It's printed in the Risks legend so the reader can
see the rule the tool applied (38's "no rule the reader can't inspect").

---

## 2. What counts as "a person before it"

**Forward flow edges (F):** the edges `flowEdges()` already keeps (both endpoints in the flow,
decision 29), **minus decision 51's back-edges**. Every walk in this decision uses F, including the
customer-facing walk, so that one reading of the graph backs every claim on the page.

**Starts:** every in-flow node with no incoming F edge. Triggers are always starts. So is an
unwired entry step, which means a document with no trigger doesn't make the test pass by default.

**Person before (`earlier`):** walk from every start over F, never entering a `gate`/`augmented`
node. If the walk reaches the step, some path gets there with no person on it, and the test fails.
If no start reaches the step even *through* people (no path in at all), the test also fails. The
test fails closed rather than passing because there is nothing to check (the Structure gap for
orphans already names the missing path).

- **Every path, not any path.** If any single route into the step skips every person, the effect
  can happen with no one having seen it. "A person is on *a* path" is exactly the weak reading this
  decision exists to remove.
- **Any earlier person, not only the nearest.** Take a person, then an automated preparation step,
  then the automated step that executes. The approval is still before the effect.
  Requiring the immediate predecessor to be a person would flag that design, which is the right
  one. The cost of this choice is stated in §7.3.
- **Reached only by a back-edge doesn't count.** A person who can send work *back* (rework) sits
  after the step on the first pass. Using F makes this automatic: a rework edge is never walked
  forward.

**The step itself is a person (`self`):** if the marked step is `gate`/`augmented`, a person carries
out the effect, and the moment of no return is in a person's hands. That is the thing an upstream
approval would have bought, so it counts as oversight for the three run-time marks. It is **shown
as its own state and never merged into "earlier"**, because "the same person who does it" is not
"a second look", and the reader has to be able to tell them apart. It does **not** count for
`customer-facing` (26 §2.2's "another person", see §1).

So each marked in-flow step has one of four run-time states: **earlier**, **self**, **both** or
**none**. Only `none` fails.

**Off-flow steps make no claim.** This is already true of C1. Two existing slips are fixed along
with it: C2 currently counts an off-flow marked step as "has a person on the path"
(`markedRows − c1`), and the matrix shows an off-flow row as ✓ because a walk with no edges finds
nothing unchecked. Both now read "off flow" and are counted apart.

**The customer-facing walk:** today's `firstUncheckedOutput()`, over F. One more fix comes with
it: a step that reaches **no** output at all currently reads as ✓ in the matrix (vacuously
covered). It now reads **"no output"**, a third state. It doesn't fire C1, because the claim is
about reaching an output. The dead-end gap already names the structure.

`mustStayHuman` plays no part in any of this. A kept-human step passes `self` because it is a
person-step, not because of the marker (26 §3.2, 38 E7).

---

## 3. Findings, lane chart and matrix

House rules hold: no score, nothing carried by colour alone, each sentence names a fact and stops,
and an unmarked step means "not stated".

**C1** is an in-flow risk-marked step where at least one mark fails its own test. There is one card
per step, with one sentence per failing test. Draft claims:

- Run-time marks failing: *"**{step}** is marked {irreversible and personal data}. For these marks
  the tool looks for a person before the step runs, and at least one path into it has none."*
  If the step has a person after it, add: *"**{after}** comes after it, once it has run."* Here
  `{after}` is the first `gate`/`augmented` step reached over F, in document edge order. This
  sentence is a fact, and it's the one the trial needed. It isn't a suggestion.
- `customer-facing` failing: unchanged, *"**{step}** is marked customer-facing, and its result
  reaches **{output}** with no person on the path."*

The wording names the **rule the tool applied** ("for these marks the tool looks for…"). It doesn't
claim anything about this particular step's timing. That keeps §7.2's edge case honest.

**C2:** *"{k} of {n} risk-marked steps have a person where their marks need one: before the step
for money, irreversible and personal data, and before the output for customer-facing."* Optional
clauses, each shown only when its count is above zero: *"{j} of those rely on the person who carries
out the step."* (state `self` only.) *"{m} more run off the flow, and the tool says nothing about
them."* Here `n` counts in-flow marked steps only.

**C3:** unchanged.

**Lane chart** (`riskLaneCell()`, `row.c1`): same shapes, same legend order. Only the meaning
behind the filled "!" square changes, to the new C1. The hover text and legend lines change from
"reaches an output with no person on the path" / "a person is on the path" to the per-test
wording. The section caveat and the gist line change to match (§6). The per-row lane note
"N unchecked" counts the new C1. Sibling-variant rows need the same predicate, so 51's back-edge
function has to take `(nodes, conns)`, not the open workspace's globals (the decision 33 §8.3
pattern).

**Step × mark matrix:** the single *"Person on path to output"* column **splits in two**. It
doesn't become per-mark, because a per-mark column would duplicate the four ✓/· mark columns
already next to it.

| Column | States (each distinguishable **without colour**; `belle` picks text or glyph) |
|---|---|
| **Person before it** | earlier · this step · both · none · off flow |
| **Person before an output** | yes · none · no output · off flow |

Both columns are filled in for every row, marked or not, as today. Which column applies to which
mark is stated once in a caption under the table. The matrix doesn't highlight the column that
"counts" for a row. That would be a verdict, and the findings already give it.

---

## 4. Blast radius

**Nothing** in cost, categories, levers, ledger, touchpoints, handoffs, Flow findings or Compare
changes on any document. Only the Risks section's oversight lines, its lane marks and the matrix
change.

**Scrum SDLC baseline seed** (no cycles, so 51 changes nothing here):

| Step | Marks | Before it | Before an output | Today | After 52 |
|---|---|---|---|---|---|
| Promote build to production (tool) | customer-facing, irreversible | earlier (Release go/no-go) | none (→ Increment) | C1 | **C1**, names **customer-facing only**. Irreversible now passes. |
| On-call triage (gate) | irreversible, personal-data | both (earlier: Release go/no-go via Promote → Alerting, and self) | none (→ Increment) | C1 | **Not C1.** Neither of its marks is output-time. |
| 5 off-flow ceremonies | — | off flow | off flow | ✓ (vacuous) | "off flow" |

C1 goes from 2 to 1. The gist goes from "2 … with no person" to 1. C2 goes from "0 of 2" to
"1 of 2". The triage dot changes from a filled "!" square to a hollow square.

On-call triage leaving C1 is correct. Today it fires only because a walk that starts at a person
never counts that person, which reads a dev patching production as unwatched. The honest remaining
gap there (scoped access, an audit trail) is machinery, which 26 §7 already said. Note that ux/22's
"Incident triage is unchecked in all three variants" line will no longer be true of the baseline.

**Trial document** (assuming 51 classifies `eyeball → build-cursor` and `aikido → frame-prompt`
as the back-edges, which is the author's stated intent):

| Step | Marks | Before it | Before an output | Today | After 52 |
|---|---|---|---|---|---|
| Schema change to production (gate) | irreversible, personal-data | both (earlier: Frame the prompt, Cursor build; self) | yes (Eyeball) | covered **via Eyeball** | covered **via the people before it**. Eyeball no longer counts toward it. |
| Vercel deploys to production (tool) | customer-facing | earlier (Push) | none (→ Live) | C1 | C1, sentence unchanged |
| Spec (gate, off flow) | — | off flow | off flow | ✓ (vacuous) | "off flow" |

C1 stays at 1 and C2 stays at "1 of 2". The visible change is the matrix: the migration now reads
*before it: both · before an output: yes*, and the reader can see which person is which.

**Dependency on 51's traversal order, raised for 51's author.** A DFS that follows edges in document
order reaches `build-cursor` *from* `eyeball` first (`frame-prompt → ui-v0 → eyeball →
build-cursor`). It then classifies `build-cursor → eyeball` and `migrate-prod → eyeball` as the
back-edges, and keeps `eyeball → build-cursor` as forward. Under that set, Eyeball would sit
*before* the migration, which is this bug coming back in through the side door. The migration also
loses its only forward out-edge and reads "no output". On this document the headline results
survive, because Frame the prompt is still earlier. On a thinner document they won't. 52's
acceptance fixture (AC 7) pins the expected classification. If 51's rule can't meet it, the two
decisions have to be reconciled before `data` builds 52.

---

## 5. Crawl slice and acceptance criteria

A display-only change to the Risks section. There is no schema change, no new field, no stored
state and no model call. Nothing here is walk/run machinery.

1. `MARK_TIMING` exists exactly as in §1, and the Risks legend prints it in words.
2. One pure function, `personBeforeState(n, nodes, conns)`, returns `earlier | self | both | none |
   off-flow` using §2's rules over F (flow edges minus 51's back-edges). It reads no globals.
3. The customer-facing walk runs over F and returns `output node | null-all-checked |
   null-no-output`. The matrix shows "no output" for the third case, never ✓.
4. One predicate, `oversightFails(n, nodes, conns)`, backs **all** of: `row.c1`, the C1 cards, the
   gist count, the lane mark, the per-row lane note and C2's `k`. There is one rule and one place
   it's computed.
5. Scrum seed: C1 lists **only** Promote build to production, and its sentence names
   customer-facing and not irreversible. C2 reads 1 of 2. On-call triage shows the hollow
   square. The 5 off-flow rows read "off flow" in both new columns.
6. Trial: C1 lists only the Vercel deploy. The migration shows before-it "both" and before-an-output
   "yes". Spec reads "off flow".
7. **Regression fixture, the case this decision exists for:** `trigger → Build (agent) →
   Apply migration (tool, irreversible) → Eyeball (gate) → Live (output)`. Today this shows no C1.
   After 52 it is **C1**, and the card adds "Eyeball … comes after it". Add the back-edge `Eyeball →
   Build`. The result is unchanged, because Eyeball is never counted as before. Change Apply
   migration to `gate`. The result is not C1, before-it reads "this step", and C2's "rely on the
   person who carries out the step" clause shows 1.
8. A step marked `customer-facing` + `irreversible` with an earlier person and no person before an
   output is C1, and names only customer-facing. The reverse case names only irreversible.
9. An off-flow marked step is never C1, is excluded from C2's `n`, and is counted in C2's
   "off the flow" clause.
10. `pipelineTotalsOf()`, every Cost category, `leverFor()`, the ledger, the Flow findings and every
    Compare cell are identical before and after on the Scrum seed and the trial.
11. No new state is carried by colour alone. Every matrix state is readable as text or glyph with
    colour removed.
12. `DOC_LEGEND`'s `riskMarks` sentence gains one clause stating the timing (`belle`'s wording, for
    example "money, irreversible and personal-data take effect when the step runs; customer-facing
    when its result reaches an output"). `format` doesn't change. The in-file readme mirrors it if
    it restates marks.

---

## 6. Brief for `belle`: wording, matrix and legend only

Strings to set, each keeping the claims in §3:

- The C1 run-time sentence and its optional "comes after it" sentence. The customer-facing
  sentence stays as it is.
- C2 and its two optional clauses.
- The Risks section caveat. It's currently "whether a person sits between it and an output", and
  must now name both tests.
- The gist line. It's currently "reach an output with no person on the path", and needs a
  test-neutral phrasing such as "have no person where their mark needs one".
- The lane legend and the hover text for the filled and hollow squares.
- The two matrix column headers, their state tokens (§3 table) and the one-line caption saying
  which marks use which column.
- The `DOC_LEGEND` timing clause.

Constraints: "this step" must never read as equal to "earlier". The difference between them is the
whole point. Don't use "checked", "safe", "covered", "approved" or "reviewed" for a structural
fact, because the graph can't see what a person looks at (38 §2.2 "Cannot see"). Don't use
"prevent", "too late" or any recommendation. Don't add colour.

---

## 7. Challenge

1. **It doesn't flag the step that started it.** This is the sharpest objection, and it stands.
   On the trial, the builder frames the prompt, reads the Cursor output and applies the migration.
   Structurally, a person is before the effect on every path, twice over, and that person is
   applying it too. The real defects are that it's the *same* person with no separate look (BL-014e
   territory: `Typical role`, not read today) and that there is no staging and no tested restore
   (machinery, which the graph doesn't hold). A rule strict enough to flag this migration would
   have to count only *other* people, or only steps that exist to approve. Neither is something the
   document states, and inferring either breaks 26 §1.4. What 52 does fix is that a person after
   the step no longer counts, and the matrix now shows who is where.
2. **`money` over-flags the "proposes a figure, a person approves it" case** (26 §2.1's decided
   edge case). An agent that drafts a price with an approver downstream will be C1 "for this mark
   the tool looks for a person before the step". Accepting this is deliberate. Reading money
   downstream would pass an agent that *pays* with a person after it, which is the disaster case.
   Over-flagging is also mitigated: the card names the approver who comes after, and the sentence
   states the rule, not the timing. The alternative is splitting `money` into two marks, which is a
   vocabulary change and out of crawl. §8 Q1.
3. **"Any earlier person on every path" is weak.** A release go/no-go counts as "before" an
   on-call hotfix it never saw. That weakness is the same one 38 §2.2 already declared for the
   downstream walk, now on the other side. The nearest-predecessor alternative fails the right
   design (person, then prepare, then execute) and changes nothing on either real document, so it
   buys strictness with no payoff.
4. **The result depends on 51's DFS order** (§4). Unresolved until 51 is written. It's pinned by
   AC 7 rather than assumed.
5. **Over-reach check:** the matrix split and the "no output" / "off flow" states fix two existing
   vacuous-✓ bugs that nobody reported. They're in scope because they sit in the same column this
   decision rewrites. Leaving them would ship a new column carrying an old lie.

---

## 8. Needs Kimmo (two)

1. **`money`: run-time (recommended), or output-time?** Run-time makes 26 §2.1's "price set, then
   approved" case read as C1, with the approver named after it. Output-time would pass an agent that
   pays, provided a person follows it. If Kimmo wants neither, the fix is splitting the mark, which
   is a later vocabulary decision.
2. **Is "the reason is right now" enough for BL-014b, given the trial migration stays unflagged?**
   If the migration *must* flag, the missing fact is "who": is the earlier person the same person?
   That makes this wait on BL-014e reading `Typical role`, not on a tighter graph rule. Recommended:
   ship 52 as it stands and fold "same person" into BL-014e.

`belle` needs a pass **before** `data`: every C1/C2 string, the section caveat, the gist, the legend
and the matrix headers change.

---

## 9. Docs to reconcile when built (not edited here)

- `AGENTS.md`, the Analysis view's "Risks, oversight and gaps section": C1/C2 definitions, the
  matrix's two columns, `firstUncheckedOutput()` over forward edges, and the new
  `personBeforeState()`/`oversightFails()`.
- Decision 38 §2.2: the C1/C2 rows are superseded in part by §1–§3 here. The "Cannot see" row
  extends to "before".
- Decision 26 §2.1: add a cross-reference noting that `money` is read at run time (§7.2).
- ux/22 §4: the legend line for the filled square, and its "Incident triage is unchecked" example.
- `backlog.md` BL-014b: point it here. BL-014e: add the "same person before and at the step"
  case from §7.1.

*Design artifact only. It authorizes no change to `index.html`, the import, or the schema.*
