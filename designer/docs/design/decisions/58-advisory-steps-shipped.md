# 58 — Advisory steps: shipped

> Owner: data · Status: **shipped** · Date: 2026-10-01
> Built from: [decision 57](57-advisory-steps.md) (binding, Kimmo 2026-10-01) and
> [`ux/25`](../ux/25-advisory-steps.md) (belle's card-control-and-wording spec, ready for `data`).
> Trigger: `backlog.md` → BL-014i, from `product/parking-lot.md` → "Modeling gaps surfaced by a
> model-authored trial document" → gap 2. Includes BL-014j (the Compare "Checkpoints (in the flow)"
> caption fix), bundled per decision 57 §7's own note that it should land in the same pass.

## What shipped

One field, four engine readers, one card control, one chip family, and the wording/Compare changes
decision 57 §5 and ux/25 §5 specify — exactly the scope both documents allowed. No schema version
bump, no new `localStorage` key, no change to cost, seats, breakeven, categories, levers or the
ledger.

- **`isAdvisory(n)`** (`n.config.advisory === true`) — the one predicate, next to `isOffFlow()`.
- **`isCheckpoint(n)`** — amended to `isHumanType(n.type) && !isOffFlow(n) && !isAdvisory(n)`
  (decision 57 §3.1 E3, amending decision 41 §3.1 — the dated pointer is already in 41's own file).
- **`computeHandoffsPickups`** (E1) — an edge into an advisory step is no longer a pickup; handoffs
  are unaffected (`if (isHumanType(b.type) && !isAdvisory(b))` gates the pickup check only).
- **`flagsFor`** (E2) — `dead-end` is suppressed on an advisory step (same as off-flow); `orphan`
  is **not** — an advisory step still waits for upstream, so "nothing starts it" stays a real flag.
- **`flowFindingsHtml`** — a new restatement line, directly after the existing off-flow one: "N
  steps run in the flow but hold nothing up: nothing downstream waits for their result." Not a
  finding, same register as the off-flow line.
- **Compare** — a new **"Advisory steps"** row directly after "Off-flow steps" (decision 57 §3.1
  E4), no colour; the **"Checkpoints (in the flow)" caption** corrected per ux/25 §5.6 (BL-014j):
  it now states that off-flow *and* advisory steps aren't counted, and that an issue-report branch
  **is** counted the same as an ordinary approval — replacing the old caption's false claim that
  issue-report branches weren't counted.
- **Card control** (`flowStateToggleHtml()`) — a three-segment "In the flow / Advisory / Off flow"
  control replacing the old standalone off-flow toggle in the exact same slot (net new toggle rows:
  zero), on `agent`/`augmented`/`tool`/`gate` cards only. Writes `config.advisory`/`config.offFlow`
  as a mutually exclusive pair; the control has no path to set both.
- **Chip family** (`flowStateChipHtml()`/`offFlowChipHtml()`/`advisoryChipHtml()`,
  `flowStateEchoHtml()`) — off-flow (`↻`) and advisory (`↳`) share one leading slot in the collapsed
  pill row and one echo slot on the expanded card, never both at once. `pcardTagsHtml()` updated to
  call the shared function instead of a bare `isOffFlow` check.
- **`validatePipeline`** — copies `config.advisory` per decision 57 §5.2: absent/`null`/`false` →
  silent; `true` on agent/augmented/tool/gate → stored; `true` on trigger/output → dropped with a
  warning; non-boolean → dropped with a warning; `true` together with `offFlow: true` → `advisory`
  dropped, `offFlow` kept, with a warning (matching the card control's own precedence — the UI has
  no path to create that combination itself).
- **`DOC_LEGEND.fields`** — the `config.advisory` sentence appended directly after the existing
  `offFlow` sentence, per ux/25 §5.1 verbatim.
- **`DOC_LEGEND.level`** and the **in-file readme** (`#readme` script tag) — the checkpoint
  sentence amended to "...without config.offFlow or config.advisory..." in both places; the readme
  additionally gains one new procedure line (per ux/25 §5.3) distinguishing advisory from off-flow
  and from a rework back-edge.

## Verification

`node --check` on the extracted `<script>` block: clean.

No interactive browser was available in this sandbox; verification instead drove the real,
unmodified `index.html` under `jsdom` (`runScripts: "dangerously"`), the same method decisions 54
and 55 used — dispatching real `click`/`input` DOM events against the app's own UI (Paste sheet,
pipeline select, view toggle, node cards) and reading the rendered DOM, never a function-extraction
harness.

1. **The trial document, marked and redrawn per decision 57 §3.4, imports with no warnings** and
   reproduces every figure in the acceptance table exactly:

   | Figure | Before | After (redrawn + marked) | Expected |
   |---|---|---|---|
   | Handoffs | 12 | **10** | 10 ✓ |
   | Pickups | 12 | **9** | 9 ✓ |
   | Checkpoints (in the flow) | 7 | **6** | 6 ✓ |
   | `frame-prompt` fan-in | 3 | **2** | 2 ✓ |
   | `push-main` fan-in | 2 | **1** | 1 ✓ |
   | `dead-end` flags | 0 | **0** | 0 ✓ |
   | Advisory steps | — | **2** | 2 ✓ |
   | Human touchpoints | 8 | **8** | 8 ✓ |

   No discrepancy found; nothing needed correcting against decision 57 §3.4's table.
2. **Oversight (52/55) untouched, as decision 57 §3.3 predicted.** Confirmed via the Risks matrix:
   `claude-review` (now advisory, no outgoing edge) reads "No output" under "Person before an
   output" — it lies on no path to any output, exactly as §3.3 argues, with no special-case code
   added. `migrate-prod`'s "Both / Yes" and the Vercel deploy's C1 customer-facing finding are
   unchanged from before the redraw.
3. **Control.** All three segments verified by inspecting `n.config` after each click, not just
   `aria-pressed`: clicking "Advisory" on a seeded off-flow node sets `config.advisory = true` and
   deletes `config.offFlow`; clicking "In the flow" deletes both keys; the chip appears/disappears
   correctly in lockstep, and no off-flow chip ever renders alongside an advisory one.
4. **Validation**, one fixture per row, via the app's own Paste flow: absent/`null`/`false` →
   silent; non-boolean → "`advisory` must be true or false — ignored."; `true` on trigger → dropped
   with a warning naming the type restriction; `advisory: true` + `offFlow: true` → "this step is
   off the flow, so nothing waits for it already — `advisory` adds nothing and was dropped." All
   five matched decision 57 §5.2's specified behaviour; warning copy was written fresh, in the
   `offFlow` precedent's register, since neither document specified literal strings.
5. **Round-trip.** `config.advisory: true` survives Copy/Export verbatim on a freshly pasted
   document, confirmed by intercepting `navigator.clipboard.writeText`.
6. **Scrum SDLC baseline seed is byte-identical before and after.** The seed carries no `advisory`
   marks; `#analysisView`'s full rendered text was captured before this change (via `git stash`)
   and after, and diffed — **identical**, confirming no formula, finding or figure moved for any
   document that doesn't use the new field.
7. **No console errors** at any point in the above — paste, pipeline switch, Analysis, Compare,
   node expand/collapse, or any of the three control clicks.
8. **Compare.** Verified the new "Advisory steps" row and the corrected Checkpoints caption render
   with the single imported document (the group-of-one empty state, since the trial has no sibling
   variant in this session); the row/caption code was additionally read by inspection against
   ux/25 §5.5/§5.6's exact text and confirmed to match verbatim.

## What was deferred, and why

Nothing beyond what decision 57 itself already scoped out:

- **Decision 52's own follow-up** (§3.3/§8.1: should an advisory `gate`/`augmented` kept in series
  stop counting as "a person before it"?) — Kimmo deferred this 2026-10-01; `personBeforeState` is
  untouched.
- **Per-edge `advisory`** (option D) — rejected in decision 57 §1; `conns` stays `{from, to}`.
- **A "blocking"/"required" marker, or pricing a skipped check** — out of scope per decision 57 §6.
- **`docs/design/product/in-file-readme.md`** (the separate paste-ready source doc) was read but
  not edited — it's hal's maintained source for the embedded readme text, and neither this task nor
  decision 57 §10 asked `data` to revise it directly; the live `index.html` readme and legend are
  the ones a reader with no repo actually sees, and those are updated.

## Docs reconciled in the same turn

- `AGENTS.md` — Node rendering (the three-segment control, shared chip slot), Export/Import (the
  `config.advisory` branch and its warnings, no bump), Analysis view (`isAdvisory`, E1/E2, the Flow
  restatement line), Compare view (the amended `isCheckpoint`, the corrected caption, the new
  "Advisory steps" row, the primary-row count), and Node types (a new `config.advisory` paragraph
  mirroring `config.offFlow`'s) all updated.
- `backlog.md` — BL-014i and BL-014j added as Done, plus BL-014h recorded as Decided-not-built
  (decision 56).
- `product/parking-lot.md` — gap 2 now points at decision 57/this shipped log; gap 1 points at
  decision 56's decided-not-built status.
- Decision 41 already carries its own dated amendment pointer (added by `hal` when decision 57 was
  written) — no further edit needed there.
