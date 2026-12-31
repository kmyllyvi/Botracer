# 17 — Loop visibility and legibility: making decision 41's crawl/walk/run loop readable

> Owner: belle · Status: proposal, unbuilt · Date: 2026-09-25
> Prompted by: Kimmo's request for a prioritized UX proposal, grounded in decision
> [41](../decisions/41-level-definitions.md) (crawl/walk/run defined around the *loop* — agent
> does the step, a person approves, the work moves on) and five gaps found while testing that
> decision against real documents. Reads `AGENTS.md` ("Where this is going", the crawl guardrail,
> the non-goals), `docs/design/README.md`, decision 41 + Addendum A1, `ux/13-compare-view.md`,
> `ux/16-analysis-axes.md`, and the shipped `index.html` (readme block, Compare view, node cards).
> Every proposal below is **display/arithmetic over the existing document** unless stated
> otherwise — none adds a schema field, and none infers a fact from free text beyond the one
> exact-label convention decision 41 §6.3 already established (`roleOf()` reading `Typical role`;
> now `EXTRA minutes`).

## Why now

Decision 41 gave the tool a real definition of crawl/walk/run: it's about **loops** (agent does
the step → person approves → moves on), not step count. That's the first time "design a walk of
this process" has a checkable meaning. But the checkability lives only in the decision doc — the
UI itself doesn't show a loop, a checkpoint, or the declared `EXTRA minutes` convention as
anything a reader would notice. Five concrete gaps came out of testing it:

1. Compare's "Human touchpoints" row can't show the ordering test decision 41 §3.4 names
   (`approvals(crawl) > approvals(walk) > approvals(run)`) because it counts every gate/augmented
   step, off-flow and issue-reports included — a crawl and its baseline can both read "12".
2. Nothing checks a document against its own declared `level`. An "unapproved agent" imports into
   a `level: "crawl"` document with no note.
3. `EXTRA minutes` (Addendum A1) is a free-text field, read only by convention, invisible in every
   cost breakdown — a reader can't see how much of a design's manual cost is genuinely new review
   time versus moved-from-baseline time.
4. The in-file readme (`docs/design/product/in-file-readme.md`, shipped inside `index.html`) sits
   in a `<script type="text/markdown">` tag — never rendered, invisible to a human opening the
   page, even though it's now the authoritative spec a model is meant to have read.
5. The primary loop is now *a model writes JSON → Kimmo pastes/imports → edits on canvas → compares
   variants* — worth checking the UI serves that shape, not just canvas editing.

## Ranked proposals

### P1 — Compare: split "Checkpoints" from "Human touchpoints" (crawl-safe, small)

**Problem, with evidence.** `index.html` (`renderCompare()`, the "Who's in this process" band)
has exactly one row for people in the process:

```js
html += row("Human touchpoints", function(d){ return '<div class="compare-cell"><span class="v">'+d.totals.designTouch+'</span></div>'; });
```

`designTouch` counts every gate/augmented step, including off-flow ceremonies (standup, retro)
and, once a `run` variant exists, its issue-report branch. Decision 41's own "Compare-view
caveat" (§3.4) says exactly this: *"Compare's 'Human touchpoints' row counts every gate/augmented
step, including off-flow ones and issue reports. It can't show approvals alone."* The ordering
test the decision hands the reader — approvals(crawl) > approvals(walk) > approvals(run) — is
undecidable from the current table.

**Proposed change.** Add one more row, in the same "Who's in this process" band, directly under
"Human touchpoints":

```
Checkpoints (in the flow)   12          8           2
```

- **Definition, matching decision 41 §3.1 exactly:** a checkpoint is a `gate`/`augmented` step
  with `config.offFlow` not `true`. This is a pure filter over data already in every column's
  `p.nodes` — no new field, no new engine function beyond a one-line predicate
  (`isCheckpoint(n) = (n.type==="gate"||n.type==="augmented") && !isOffFlow(n)`, next to the
  existing `isOffFlow()`).
- Keep "Human touchpoints" exactly as-is, unrelabeled — it still answers "how many people are in
  this process at all," which off-flow ceremonies are legitimately part of.
- **No colour coding**, per decision 33 §2.1, unbroken: this row renders in the same plain
  `.compare-cell`/`<span class="v">` markup every other primary row uses. A falling checkpoint
  count must read exactly as neutrally as a falling touchpoint count already does — the whole
  point of §2.1 is that a lower number here isn't inherently a win (it could mean risk moved, not
  removed).
- One caption line under the row label (reuse `.compare-row-note`'s style, not a new class):
  *"Checkpoints a design puts in the ordinary path, before the work moves on. Off-flow steps and
  issue-report branches aren't counted here — see Human touchpoints for everyone in the process."*
  This states the definition once, in place, rather than sending the reader to a decision doc.

**What it deliberately doesn't do.**
- Doesn't distinguish "approval" from "issue report" (decision 41's own harder-to-compute
  distinction — an issue-report branch is only reachable when an agent finds a problem, which
  needs a graph traversal this spec doesn't ask for). One count, not two.
- Doesn't add a conformance check ("crawl should have more checkpoints than walk") — see P4.
  This row only **shows** the number; it never judges it.
- Doesn't touch Analysis — this is a Compare-only row, since the ordering claim is inherently a
  cross-variant one.

**Crawl-safe:** yes. One predicate, one row, no schema change, no format bump.
**Size:** small — one function, one `row()` call, one caption string.

---

### P2 — Surface `EXTRA minutes` on the node card and in the Cost axis (crawl-safe, medium)

**Problem, with evidence.** Addendum A1 (decision 41 §6.2) prices `EXTRA` minutes — human time a
design adds (reading an agent's output, briefing it) — by folding them into `manualMinutes` and
requiring a `config.fields` entry labelled exactly `EXTRA minutes` as the declaration. In
`index.html`, `fieldsSectionHtml()` renders every field identically:

```js
'<input class="kv-label" ... value="'+escapeHtml(f.label)+'" placeholder="Field name">' +
'<input class="field-input kv-value" ... value="'+escapeHtml(f.value)+'" placeholder="Add detail…">'
```

`EXTRA minutes` sits in that list exactly like `Typical role` or `Connector / note` — nothing on
the card, the collapsed pill row, or the Cost deepdive tells a reader that part of the number
above it (`manualMinutes`) is genuinely new time, not moved time. The only place this is legible
today is the JSON's `reasoning` string, which the canvas doesn't show by default.

**Proposed change, two parts:**

**(a) Node card.** Read the `EXTRA minutes` field the same way `roleOf()` already reads
`Typical role` (decision 41 §6.3's own cited precedent — exact label match, nothing inferred).
When present on a `gate`/`augmented` card and its value parses as a positive number, render one
line directly under the `manualMinutes` input (reuse `.node-tip-small`, the same class
`offFlowToggleHtml()` already uses for a caption under a control):

```
Minutes by hand / person, each time: [ 45 ]
  ↳ of which 15 min is EXTRA — new time this design adds, not moved from the baseline.
```

The 15 comes straight from the field's own declared value — displayed, not recomputed — so a
mismatch between the declared number and what the author actually typed into `manualMinutes`
is the author's to notice and fix, exactly the role `roleOf()` already plays for `Typical role`.
This is a **read-only echo**, the same posture the off-flow chip and risk-mark echoes already
have: it changes no formula, adds no validation, and is silent (renders nothing) when the field
is absent or unparseable — never a scold.

**(b) Cost deepdive (Analysis).** One more line in the existing findings list (`ux/16`'s Cost
axis), only when the pipeline has at least one declared `EXTRA minutes` value:
*"€X/{unit} of this design's cost is declared EXTRA time — new review or briefing time this
design adds, not moved from the baseline (N checkpoints)."* Computed the same way every other
Cost finding is: sum `stepHumanCost` contribution restricted to the declared `EXTRA` fraction of
each checkpoint's `manualMinutes`, no new engine primitive beyond a filter + the existing per-step
cost function.

**What it deliberately doesn't do.**
- Doesn't validate that the declared `EXTRA minutes` value matches, exceeds, or is consistent
  with `manualMinutes` — that's a level-conformance question, deferred to P4, and decision 41 is
  explicit that inferring correctness from free text isn't this tool's business.
- Doesn't add `config.extraMinutes` as a real field (that's decision 41 §6.5's P3, explicitly
  flagged there as "needs its own decision" because it would enter a money formula and be a
  format-bump question). This proposal stays entirely inside the label-convention decision 41
  already approved.
- Doesn't change Compare's Δ math — Addendum A1 already made that exact.

**Crawl-safe:** yes — pure display, reads an existing convention, no schema/format change.
**Size:** medium — one card-level echo function plus one Analysis finding.

---

### P3 — Make the in-file readme visible to a human, not just a model (crawl-safe, small)

**Problem, with evidence.** `index.html` line 2:

```html
<script type="text/markdown" id="readme">
# Workflow Designer (page title: Gate & Ledger) — readme
...
```

A `<script>` tag never renders. The readme — now the authoritative "how a model takes part,
what crawl/walk/run mean, the procedure for a design" text, explicitly written to be pasted
ahead of a model and read by `data`/`hal` — is invisible to Kimmo himself unless he opens dev
tools or greps the file. The one person the tool is *for* (per `AGENTS.md`, "the primary user
is Kimmo") can't read the spec he's designing against, inside the tool.

**Proposed change.** One small, unobtrusive affordance in the topbar — a text button or icon
button, "About this file" (reuse `.icon-btn` styling, sit at the quiet end of the topbar near
Export, not competing with Paste/Import/Export's primary weight) that opens a read-only panel
(reuse the existing paste-sheet's modal chrome — `#pasteSheet`'s overlay/card pattern, a sibling
panel, not new chrome) rendering the `#readme` script's `textContent` as plain preformatted text
(no need for a Markdown renderer — a monospaced `<pre>` in the existing `.mono`/code styling is
legible and honest about what it is: the literal spec text, not a designed help screen). One
"Copy" button inside it, matching the existing Copy-to-clipboard pattern already used for the
pipeline JSON — since the stated use is pasting this text ahead of a model, not just reading it
on screen.

**What it deliberately doesn't do.**
- Doesn't add onboarding, a tour, or a settings panel — this is one static, already-written text
  block made visible, not a new authored surface. It's the readme that already exists, verbatim.
- Doesn't rebuild it as HTML/CSS-styled documentation — plain preformatted text keeps it
  obviously the same string that's embedded in every export's `legend` and pasted ahead of a
  model; a prettied-up version would drift from that string over time.
- Doesn't move where the readme is authored — it's still edited as the `#readme` script tag by
  `data`; this only adds a way to *read* it.

**Crawl-safe:** yes — no schema, no data change, renders text that already exists in the file.
**Size:** small — one button, one panel, no new content to write.

---

### P4 — Level-conformance findings (walk-flavoured design; explicitly not authorized to build)

**Problem, with evidence.** Decision 41 §5 names this directly: *"a level-conformance check in
Analysis ('crawl with an agent outside a loop', 'walk with more approvals than crawl', 'run with
an unmarked gate', 'a fix step with no `AUTOFIX:`')... it's a new category of finding nobody has
asked for."* Testing the decision surfaced exactly this gap in practice: a document can declare
`level: "crawl"` and import an unapproved agent with no note, because nothing checks the document
against its own stated ambition.

**Proposed shape, for the record (not for `data` to build without a fresh instruction).** A
`Level` axis-card-style set of findings, computed the same read-only way every other Analysis
check already is — flow order, `isCheckpoint()` (P1), `mustStayHuman`, and simple per-level
predicates from decision 41 §3.2's own table:

- **crawl:** every agent step's flow-successor (past pass-through `tool` steps) is a checkpoint.
  Flag an agent whose successor isn't.
- **walk:** at least one non-`mustStayHuman` approval survives; otherwise the document is really a
  run (decision 41 §3.4's own "say so rather than invent a cut").
- **run:** every remaining gate/augmented step carries `mustStayHuman: true`. Flag one that
  doesn't.
- **cross-variant (needs the group, so it's a Compare finding, not an Analysis one):**
  `checkpoints(crawl) > checkpoints(walk) > checkpoints(run)` per decision 41's ordering test,
  using P1's new count.

**Why this isn't in the top 3 to build now.** Decision 41 §5 explicitly parked this as "a new
category of finding nobody has asked for" at the time it was written. Kimmo's brief for this pass
asks BELLE to *design toward* it and flag clearly what's future — it doesn't reopen §5's
deferral. Building it needs its own go/no-go the same way Addendum A1 needed one, because it's a
new *judgment* the tool would be making about a document (is this really a crawl?), not a new
number it's reading — a bigger step than P1–P3, and squarely the kind of thing this handoff should
name rather than quietly start shipping.

**Crawl-safe:** the arithmetic is crawl-safe (no schema change, no new field), but the *decision to
build it* is not authorized by this spec — flagging it, not shipping it.
**Size:** medium-large, and gated on Kimmo's go-ahead.

---

### P5 — The paste→edit→compare loop itself: no structural fix needed, one small confirm

**Finding.** Walking the loop end to end (Paste → canvas → Compare) against
`04-scrum-sdlc-crawl.json` and the seed baseline: Paste is already a first-class, clearly labeled
button (`#btnPasteJson`, "Paste pipeline JSON from a model") sitting beside Import/Export in the
topbar, and Compare is always visible per `ux/13` §1 — the two ends of the loop are both
discoverable without a tour. The one rough edge worth naming (not proposing to fix here, since
it's already tracked): `backlog.md`'s own note that a partly-failed batch paste doesn't show which
member failed — that's a correctness/reporting bug in the import path, not a UX layout problem,
and already flagged as "useful to have fixed" ahead of BL-001's acceptance criteria. Nothing new
to design here; naming it as reviewed and clear, per Kimmo's ask to judge the loop.

---

## Priority order and sizes

| # | Proposal | Crawl-safe | Size |
|---|---|---|---|
| P1 | Compare: split Checkpoints from Human touchpoints | Yes | Small |
| P2 | Surface `EXTRA minutes` on the card + Cost axis | Yes | Medium |
| P3 | Make the in-file readme readable in the UI | Yes | Small |
| P4 | Level-conformance findings | Arithmetic yes, build **not authorized** | Medium–Large |
| P5 | Paste→edit→Compare loop review | n/a (no build) | — |

## Hand off

Top 3 for `data`, in order:

1. **P1 — Compare "Checkpoints (in the flow)" row**, `docs/design/ux/17-loop-visibility-and-legibility.md`
   §P1: makes decision 41's ordering test (approvals(crawl) > approvals(walk) > approvals(run))
   actually visible, for the cost of one predicate and one table row.
2. **P3 — readable in-file readme**, §P3: the spec a model and Kimmo both depend on is currently
   invisible in the product itself; this is a small, static fix.
3. **P2 — `EXTRA minutes` echo on the card + Cost finding**, §P2: makes Addendum A1's priced,
   declared convention legible where the money actually shows up, reusing the exact-label
   precedent `roleOf()` already set.

P4 is written down for the record and explicitly **not** part of this handoff — it needs Kimmo's
own go-ahead before `data` touches it, per decision 41 §5's own deferral.
