# 60 — Pickup wait: shipped

> Owner: data · Status: **shipped** · Date: 2026-10-06
> Built from: [decision 59](59-handover-wait-estimates.md) (binding, Kimmo 2026-10-06) and
> [`ux/26`](../ux/26-handover-wait.md) (belle's spec), as amended by Kimmo's final confirmations the
> same day: **no worst case** (one number only) and **the wire name is `pickupWaitHours`**, not
> `handoverHours`. Both design docs now carry a dated "superseded" note saying so.
> Backlog: BL-015.

## What shipped

One optional pipeline-level number, one inspector input, one gap line, one Flow card, two Compare
rows. No money: no cost formula, category, lever, count, flag or threshold moved. `format` stays
`gate-and-ledger/v3`; no new `localStorage` key.

- **Field `pickupWaitHours`** — finite number >= 0, the average clock hours work sits before a person
  picks it up at each pickup. Absent = "not estimated"; `0` is a real stored value.
- **Input** `#pickupWaitInput` ("Wait per pickup, hours", placeholder "not set", `aria-describedby`
  its caption), a `.rate-row` directly after the loaded rate, no new CSS. `currentPickupWait()` reads
  it (empty or invalid → absent; deliberately not `currentRate()`'s `|| 0`). Its `input` listener
  calls `persist()` only (no `renderInspector()`, never `renderNodes()`). `persist()` writes/deletes
  the key; `loadWorkspace()` clears the box when the pipeline has none; the undo snapshot round-trips
  the raw string.
- **Contract** — `pipelineDoc()` writes it right after `rate`, only when set (0 included).
  `validatePipeline` per decision 59 §5.2 (non-number and negative dropped with a warning in the
  wording ux/26 §10 specifies; `0`/large kept silently). `DOC_LEGEND.pickupWaitHours` and the
  `DOC_LEGEND.cost` addendum per ux/26 §10; in-file readme procedure steps 1 and 4 per ux/26 §10.
- **Engine** — `analyzeProcessOf()` returns `pickupWait` (`hours`, `pickups`, `waiting`, `handsOn`,
  `efficiency`): waiting = pickups x average; hands-on = in-flow, non-advisory gate minutes plus
  augmented minutes x `humanShare`, per person, per run, agents/tools 0. The workspace wrapper and
  both pipeline-parametrized callers (the Flow/Risks lane chart, Compare) pass `pickupWaitHours`.
- **Flow** — `pickupWaitCardHtml()` after the chain card (all the states in ux/26 §5.2), the formula
  line, the per-run sub-line, a nested collapsed limits `<details>`, and a "· N h waiting per run"
  gist suffix. Hours only (`fmtHours()`/`fmtPct()`), no colour.
- **Gaps** — one Structure line when pickups > 0 and nothing is set (`missingPickupWait`), counted in
  the Risks section gist like a missing `purpose`, not in `flaggedCount`.
- **Compare** — "Waiting per run" and "Flow efficiency" in the Effort band, "not estimated" where a
  column has no average, no Δ, no colour class, a per-run note, and the two strip lines (differing
  averages; set in some columns only, naming the others).
- **Two shipped caveats rewritten, always** (ux/26 §6): the Flow lane caveat and Cost's rules-footer line.

## Verification

`node --check` on the extracted `<script>` block: clean. No interactive browser pane was available;
as in decisions 54, 55 and 58, the real unmodified `index.html` was driven under `jsdom` with real
`click`/`input` events against the app's own UI (view toggle, Paste sheet, pipeline select, Copy),
reading the rendered DOM.

1. **Scrum SDLC baseline seed.** 7 pickups. Empty: no wait card, gist unchanged, one gap line ("The
   process has 7 pickups … no wait per pickup is set …"). At 8: **56 h waiting, 24.7 h hands-on,
   31%**, formula `24.7 ÷ (24.7 + 56) = 31%`, gist suffix "56 h waiting per run", gap line gone. At 0:
   the "nothing waits" card at 100%, gap line gone. Emptied again: card gone, gap line back.
2. **No cost figure moved.** The Analysis header and the whole Cost section text are identical with the
   key empty and set to 8; only Flow and the Risks gap line differ. No "cycle time", "lead time",
   "cost of waiting" or "idle" in Flow/Risks.
3. **Persistence.** Store holds `0` / absent / `8` after the matching typing; an invalid string reads
   as empty and does not rewrite the box. Export (Copy) places `pickupWaitHours` right after `rate`.
   Switching to a pipeline without the key empties the box; to one with `4`, shows 4.
4. **Validation fixtures** via the app's own Paste flow: `"8"` and `{a:1}` → warning, unset; `-3` →
   "can't be negative", unset; `null` → silent, absent; `400` and `0` → kept, silent.
5. **Compare** with three pasted variants (8 h, 4 h, none): Waiting `8 h`/`4 h`/`not estimated`
   (sub "1 pickup × 8 h"), Flow efficiency `11%`/`20%`/`not estimated`, the per-run note, and both strip
   lines (differing averages; "No wait per pickup is set in “Rev walk”."). Neither new row carries a
   `.delta` class (the two `.delta` cells in the page are the existing Δ-vs-baseline row).
6. **No console errors**; the only jsdom message was its own CSS-parser note on the stylesheet.

## What was deferred, and why

- **Decision 56's `assumed` token for `pickupWaitHours`** (59 §3, acceptance item 6): 56's
  document-level `assumed` list does not exist in code, so there was nothing to extend. The Flow
  card's "marked as assumed" clause, the validation row for a listed-but-unset token and the 56 §3.2
  gap-group name are all unbuilt. Whichever of 56/this ships second adds the token to a closed list.
- **The optional pieces ux/26 §14 marks cut-first**: the clickable "Set one on the Canvas" link on
  the gap line (plain text shipped) — the §5.4 gist suffix did ship.
- **Out of scope per 59 §8**: any money for waiting, per-step or per-edge waits, a worst case,
  weighting pickups by frequency, a critical path, any import- or connection-time warning.
- **`docs/design/product/pipeline-analysis.md` §2.8/§2.9 and `product/parking-lot.md` "Time as a
  second value axis"** (59 §13) were not edited: they are hal's maintained design docs and neither
  the task nor decision 59 delegated them to `data`. They still describe a per-step "Typical wait"
  convention and an unbuilt first rung; reconcile them next design pass. Likewise `product/ai-brief.md`
  and `critique-brief.md` ("ask for the average").

## Docs reconciled in the same turn

- `AGENTS.md` — Pipeline store (shape + `pickupWaitHours` paragraph), Active workspace (the static
  input, persist-only), Export/Import (shape, placement, warnings, no bump, 56 not built), Analysis
  view (Flow card, gist, gap line, the two rewritten caveats), Compare view (two rows, strip lines,
  primary-row count 9 → 11).
- `docs/design/decisions/38-analysis-axes.md` — dated amendment pointer to 59 §6/this log.
- `docs/design/decisions/59-handover-wait-estimates.md` §11 and `ux/26-handover-wait.md` §11 —
  dated "superseded by Kimmo: `pickupWaitHours`, no worst case" notes.
- `docs/design/product/in-file-readme.md` — procedure steps 1 and 4 mirrored. **Drift found, not
  fixed:** that file's step 4 and terms paragraph still lack decision 57's advisory sentences that
  the live `index.html` readme already has (decision 58 left it unedited, per its own log).
- `backlog.md` — BL-015 added as Done.
