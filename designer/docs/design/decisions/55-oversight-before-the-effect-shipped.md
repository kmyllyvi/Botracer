# 55 — Oversight before the effect: shipped

> Owner: data · Status: **shipped** · Date: 2026-09-30
> Built from: [decision 52](52-oversight-before-the-effect.md) (binding, Kimmo 2026-09-28) and
> [`ux/24`](../ux/24-oversight-before-the-effect.md) (belle's wording pass, ready for `data`).
> Reuses decision [51](51-cycles-as-rework-shipped.md)'s `findBackEdgeKeys()`/`flowEdges()` for the
> forward-edge set F; no back-edge logic is re-derived here.
> Trigger: `backlog.md` → BL-014b, from the Trial-A cold-session trial.

## What shipped

One graph test, one matrix column split into two, and the Risks section's strings — exactly the
scope decision 52 §4 ("Blast radius") allowed. No schema change, no new field, no `format` bump,
no change to cost, categories, levers, the ledger, Flow findings or Compare.

- **`MARK_TIMING`** — `{ money: "run", "customer-facing": "output", irreversible: "run",
  "personal-data": "run" }`. The one constant every timing claim on the page reads.
- **`forwardFlowEdges(nodeList, connList)`** — `flowEdges()` minus decision 51's back-edges (F).
  Every walk below reads this, including the customer-facing walk, per decision 52 §2.
- **`personBeforeState(n, nodeList, connList)`** — pure, reads no globals (AC 2). Returns
  `earlier | self | both | none | off-flow` per decision 52 §2's rule: walk from every in-flow
  start over F, never continuing past a gate/augmented node (an unrestricted second walk decides
  whether the step is reachable at all, so "no path in" also fails); the step's own type decides
  `self` independently.
- **`firstPersonAfter(n, nodeList, connList)`** — the first gate/augmented step reached over F
  downstream of `n`, for the "comes after it" clause.
- **`firstUncheckedOutput(start, nodeList, connList)`** (revised signature; was `(start, byId,
  connList)`) — now walks F only, and returns a third state: the `NO_OUTPUT` sentinel when `start`
  reaches no output at all on any path (decision 52's fix to the old vacuous-✓ bug), distinct from
  a found node (customer-facing fails) and `null` (checked).
- **`oversightFails(n, nodeList, connList)`** — decision 52 AC 4's single predicate. Backs `row.c1`,
  the C1 cards, the gist count, the lane mark, the per-row lane note and C2's `k`, all from one
  place. Off-flow and unmarked steps never fail.
- **`oversightAxisData()`** — reworked to compute `n`/`k`/`j`/`m` (in-flow marked, non-failing,
  `self`-only, off-flow-marked counts) per ux/24 §2's C2 shape, alongside the existing `c1Rows`.
- **`oversightFindingsHtml()`** — the C1 card template (run-time sentence naming only the marks
  that failed, the optional "comes after it" clause, the customer-facing sentence, in that order)
  and C2's sentence with its two optional clauses, per ux/24 §1–§2.
- **`oversightMatrixHtml()`** — the single "Person on path to output" column split into **"Person
  before it runs"** (`Earlier step | This step | Both | None | Off flow`) and **"Person before an
  output"** (`Yes | None | No output | Off flow`), plus the caption naming which marks read which
  column, per ux/24 §6.
- **`riskLaneCell()`** — a new first-match-wins state, the dashed **`.mk-offflow-mark`** square,
  for a risk-marked off-flow step (decision 52 §2's other vacuous-✓ fix), evaluated before the
  filled/hollow test so it never falls through. New CSS rule added alongside the existing
  `.lane-mark` variants.
- **Risks section strings** — the caveat, the gist line's test-neutral phrasing, the per-row lane
  note ("N with no person where a mark needs one", replacing the banned "N unchecked"), and the
  full legend (filled/hollow/dashed square, dashed ring, amber ring/dot, grey dot), per ux/24 §3–§5.
- **`DOC_LEGEND.fields`** — one clause spliced in right after the existing riskMarks sentence:
  "Money, irreversible and personal data take effect when the step runs; customer-facing when its
  result reaches an output." (decision 52 AC 12 / ux/24 §7). `format` unchanged.
- `annotateRiskFlags()` gained a `nodeList` parameter (needed by `personBeforeState`/
  `firstUncheckedOutput`'s back-edge computation) — updated at both call sites (the open pipeline
  in `renderAnalysis()`, and each sibling variant in `variantLaneData()`), so the Flow/Risks lane
  charts' per-row marks are correct for every member of a Compare group, not just the open
  pipeline.

## Verification

`node --check` on the extracted `<script>` block: clean, throughout.

No interactive browser was available; verification instead drove the real, unmodified
`index.html` under `jsdom` (`runScripts: "dangerously"`), the same method decision 54 used —
dispatching real `click`/`input` DOM events against the app's own UI (view toggle, Paste sheet,
Export) and reading the rendered `#analysisSections` HTML, never a function-extraction harness.

Per acceptance criterion (decision 52 §5):

1. **`MARK_TIMING` exists, printed in words.** Present as specified. The Risks section caveat
   states the rule by name: "whether a person sits before the step runs (money, irreversible,
   personal data) or before its result reaches an output (customer-facing)."
2. **`personBeforeState(n, nodes, conns)` is pure, reads no globals.** Confirmed by inspection —
   every read inside it comes from its own parameters or other pure helpers (`isOffFlow`,
   `forwardFlowEdges`, `isHumanType`); no reference to the module's `nodes`/`conns`/`currentId`.
3. **Customer-facing walk over F, three states.** Verified on the Scrum seed: `release-gate`
   (unmarked) shows "None" in the matrix (an unchecked path exists, correctly reported regardless
   of marking); on the trial, `aikido` — whose only forward out-edge was excluded as a back-edge —
   shows "No output", never ✓.
4. **One predicate backs everything.** Traced by construction: `annotateRiskFlags()` sets `row.c1
   = oversightFails(...)`; `oversightAxisData()`'s `c1Rows` filters by the same call; the gist,
   lane mark and per-row note all read `row.c1`/`c1Rows` — no second implementation exists.
5. **Scrum seed.** Confirmed via jsdom: C1 lists only *Promote build to production*, and the card
   names customer-facing only ("is marked customer-facing, and its result reaches Increment in
   production with no person on the path" — irreversible is silent because `personBeforeState`
   returns `earlier` for this step, via Release go/no-go). C2 reads "1 of 2 risk-marked steps have
   a person where their marks need one…". *On-call triage of production issues* shows the hollow
   (`mk-marked`) square, matrix row `Both / None`. All 5 off-flow ceremonies read "Off flow" /
   "Off flow" in the matrix and carry no lane mark beyond their existing gap dot (none of them
   carry risk marks, so the new dashed-square state doesn't fire on this seed — confirmed it's
   wired correctly on a synthetic fixture instead, see AC 9 below).
6. **Trial document (`trial-a-dev-baseline.json`).** Imported via the app's own Paste flow. C1
   lists only *Vercel builds main and deploys to production* ("is marked customer-facing, and its
   result reaches Change live on hubv01 — nothing watching it with no person on the path"). The
   migration (*Schema change applied straight to production Supabase*) shows `Both` / `Yes` in the
   matrix and is **not** C1. *Product spec written out* reads "Off flow" / "Off flow". C2 reads
   "1 of 2" (same count as the Scrum seed, different step, exactly as decision 52 §9 predicted).
7. **Regression fixture, verified in three steps exactly as specified:**
   - `trigger → Build (agent) → Apply migration (tool, irreversible) → Eyeball (gate) → Live
     (output)`: **C1**, card reads *"Apply migration is marked irreversible. For this mark the
     tool looks for a person before the step runs, and at least one path into it has none.
     Eyeball comes after it, once it has run."* Matrix: `None` / `Yes`.
   - Adding the back-edge `Eyeball → Build`: **identical output** — confirmed byte-for-byte
     against step 1's rendered card and matrix row. Eyeball is never counted as before the
     migration.
   - Changing *Apply migration* to `gate`: **not C1** (no card rendered — confirmed the findings
     block contains only the C2/C3 sentences). Matrix: `This step` / `Yes`. C2 gains: *"1 of 1
     risk-marked steps have a person where their marks need one… 1 of those rely on the person who
     carries out the step."*
   - **Trial back-edges confirmed exactly as decision 51 fixed them**: the Flow section's rework
     finding reads *"2 steps loop back to earlier work (rework): Builder eyeballs the result in
     the browser → Backend built by prompting in a fresh Cursor session, Aikido scans the commit
     (secrets, packages, code issues) → Builder turns the ask into a prompt"* — i.e.
     `eyeball → build-cursor` and `aikido → frame-prompt`, matching AC 7's requirement. Eyeball
     never appears as an ancestor of the migration in the matrix (`Both`, from `frame-prompt`/
     `build-cursor` only).
8. **Multi-mark step, both orders checked with a purpose-built fixture** (a `gate` before the
   step, an `output` directly after, `riskMarks: ["customer-facing", "irreversible"]`):
   - Person before the step, no person before the output → **C1**, card names **customer-facing
     only**.
   - Person after the step (not before), person before the output → **C1**, card names
     **irreversible only**, with the "comes after it" clause naming the downstream gate.
9. **Off-flow marked step**, verified with the same fixture marked `offFlow: true`: never C1 (no
   card rendered), excluded from C2's `n` (the "of N" clause is silent), counted in C2's own
   clause: *"1 more run off the flow, and the tool says nothing about them."*
10. **Cost/Compare/ledger untouched.** The Cost and Flow sections' rendered HTML for the Scrum
    baseline seed are **byte-identical** before and after this change (`git stash` diff, rendered
    both ways under the same jsdom harness, compared programmatically). Switching to Tools and
    Compare after loading raises no console errors.
11. **No new state by colour alone.** Every new state (off-flow-mark dashed square, the two
    matrix columns' five/four text states) is distinguishable by shape or text with colour
    removed — confirmed by reading the rendered markup, which carries a class name and a plain-text
    cell value for each state, never a colour-only signal.
12. **`DOC_LEGEND` gains the timing clause, `format` unchanged.** Confirmed via the app's own
    Export flow (`URL.createObjectURL` intercepted to capture the Blob): the exported JSON's
    `legend.fields` contains "...Unknown marks are ignored on import. Money, irreversible and
    personal data take effect when the step runs; customer-facing when its result reaches an
    output. config.offFlow..." — spliced in the right place — and `format` is still
    `"gate-and-ledger/v3"`.

## What was deferred, and why

Nothing beyond what decision 52 itself already scoped out:

- **The "same person before and at the step" gap** (decision 52 §7.1/§8 Q2) — the trial's
  migration step still doesn't flag, because the graph can't see that the person who frames the
  prompt and reads the Cursor output is the same person who runs the migration. Kimmo's call:
  ship as written, fold this into BL-014e (which already tracks the "one person reads as N
  handoffs" gap and needs `Typical role` read, not a tighter graph rule).
- **Splitting `money` into a run-time and an output-time mark** — decision 52 §8 Q1's alternative
  to over-flagging the "propose a figure, a person approves it" case. Kimmo chose run-time as
  written; a vocabulary split is a later decision, not built here.
- **In-file readme** — checked; it mentions `riskMarks` only in passing ("facts about the work and
  never set the level"), never restating each mark's own definition or timing, so decision 52 AC
  12's "mirrors it if it restates marks" condition doesn't apply. No change made there.

## Docs reconciled in the same turn

- `AGENTS.md` — the Analysis view's "Risks, oversight and gaps section" paragraph rewritten: the
  old single "Person on path to output" column and its ✓/— states are replaced with the two-column
  contract, `firstUncheckedOutput()`'s three-state return, and `personBeforeState()`/
  `oversightFails()` named as the section's own reads; `riskLaneCell()`'s off-flow-marked dashed
  square is added to the shape list.
- `backlog.md` — BL-014b marked Done, pointing here; BL-014e's note on the same-person gap
  reworded now that decision 52 is shipped rather than merely binding.
- Decision 52 §9's own reconciliation list (decision 38 §2.2, decision 26 §2.1, ux/22 §4) is
  design-doc cross-referencing, not `index.html` — left for `hal`/`belle` to close on their own
  documents; this build only touches the product code and `AGENTS.md`.
