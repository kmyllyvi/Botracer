# 28 — Risk marks per step (shipped)

> Owner: data · Date: 2026-09-17
> Built from: [26-risk-marks-per-step.md](26-risk-marks-per-step.md) (hal, binding — field
> design, validation rules, `legend` text, semantics) and
> [`ux/11-risk-marks.md`](../ux/11-risk-marks.md) (belle, binding — card/chip design). Kimmo's
> answers to decision 26 §9 items 1, 2 and 7 (2026-09-17): four independent chips, not one
> aggregated chip; `agent`/`augmented`/`tool`/`gate` only; pre-mark the Scrum SDLC baseline seed.
> Ships `backlog.md` → BL-008a.

## What shipped

Exactly what both artifacts specified, nothing more.

1. **`config.riskMarks`** — `agent`/`augmented`/`tool`/`gate` only. An array of zero to four of
   `money`, `customer-facing`, `irreversible`, `personal-data`, treated as a set (order-
   insensitive on input), written only when non-empty, serialized in the fixed canonical order
   (decision 26 §4.2). `RISK_MARKS`/`RISK_MARK_LABEL`/`RISK_MARK_HINT` constants added near
   `STAGES`.
2. **`validatePipeline`** — copies the `perIteration` branch's shape exactly (`config` rebuilt key
   by key). Absent/`null`/`[]` → absent, silently. Marks on `trigger`/`output` → whole field
   dropped with the exact warning text from decision 26 §4.3's table. Non-array → dropped with a
   warning. A non-string entry → that entry dropped, the rest kept. An unknown mark string → that
   mark dropped, one warning per offending mark. Normalisation: `String(v).trim().toLowerCase()`,
   runs of `_`/whitespace → `-`, then the single `pii` → `personal-data` alias, matched against the
   four legal values — no `TYPE_ALIASES`-scale synonym table (deliberately refused per decision 26
   §4.3). Duplicates and case/separator variants normalise and dedupe silently. `format` stays
   `gate-and-ledger/v3` — no bump, no migration, no `ACCEPTED_FORMATS` change (decision 26 §4.5).
3. **`DOC_LEGEND.fields`** gained the sentence from decision 26 §4.4, appended after the existing
   `people` clause.
4. **UI** (belle's `ux/11-risk-marks.md`, followed verbatim): a new `.tag-pill.tag-riskmark` badge
   family — outlined, `border-radius:4px`, transparent fill, `var(--text-dim)`/`var(--border)`,
   weight 600 — deliberately not styled like `mustStayHuman`'s filled/bold/✓-prefixed pill, so it
   never reads as a variant of that marker. Four chips (only active ones render, canonical order)
   append to the collapsed pill row after must-stay-human; the same cluster echoes read-only near
   the top of `.node-body` on the expanded card; a four-toggle write section ("What this step
   touches", belle's exact copy and per-toggle `title=""` hint strings from §7) renders on
   `agent`/`augmented`/`tool`/`gate` cards only, kept as its own visually separate block below the
   must-stay-human toggle on gate/augmented (§5.c — two headings, two button groups, never merged).
   Toggle interaction is the exact `mustStayHuman` discrete-action path: push undo → mutate the set
   (delete the key entirely if it empties, never store `[]`) → `renderNodes()` → `persist()`. No
   `updateNodeCostChips()` involvement.
5. **Scrum SDLC baseline seed** — `prod-deploy` ("Promote build to production") gets
   `riskMarks: ["customer-facing", "irreversible"]`; `support` ("On-call triage of production
   issues") gets `riskMarks: ["irreversible", "personal-data"]` (canonical order — the seed
   literal is hand-written in canonical order since it bypasses `validatePipeline`).
6. **Defensive display sort.** `riskMarkChipsHtml()` re-sorts into `RISK_MARKS` canonical order at
   display time regardless of storage order, so a hand-authored `config` object (a seed, or a
   future direct edit) that isn't already sorted still displays correctly. Caught during
   verification: the initial seed literal for `support` was written in the wrong order
   (`["personal-data","irreversible"]`); fixed to `["irreversible","personal-data"]` and the
   display function hardened either way.

## What was deferred, and why (all explicitly out of scope per decision 26 §3.4/§8.4)

- **No Analysis-view finding, category, ledger change or threshold.** Decision 26 §3.4 refuses
  this for BL-008a; §3.3's "quote a mark back in an existing finding" is explicitly listed as *not*
  in this slice. `pipeline-analysis.md` §2.6 gained a cross-reference only — no behaviour change.
- **No fifth mark, no synonym table beyond `pii`.** Decision 26 §8.1/§4.3.
- **No per-step "reviewed" flag** to distinguish "judged, clean" from "not looked at" (decision 26
  §6.3/§9 item 3) — a form field, refused in crawl.
- **The kill condition, carried forward verbatim (decision 26 §8.4):** if no external consumer has
  read `riskMarks` by the time the next epic is picked up, the field should be removed, not
  rescued by growing an Analysis-view finding.

## Verification

1. `node --check` on the extracted `<script>` block — passes.
2. Headless-Chrome (CDP) exercise of the live app: switched to the Scrum baseline, confirmed both
   pre-marked steps show their chips in canonical order in **both** shells (collapsed pill row and
   expanded echo), confirmed the four toggle buttons' `aria-pressed`/`title` state, toggled `money`
   on a third step (collapsed+expanded chip appeared, `localStorage` updated, canonical order
   preserved), confirmed a `trigger` node's expanded card has no riskmarks section and no chips.
3. Exported the Scrum baseline via Copy: `riskMarks` present in canonical order on both pre-marked
   steps, `legend.fields` contains the new sentence, `format` unchanged (`gate-and-ledger/v3`).
4. Diffed the verdict bar / `#savingsSummary` text before and after toggling a mark on "Implement
   the story" (the 60%-of-cost step) — byte-identical, confirming zero formula impact.
5. Paste-imported hand-crafted edge-case documents: marks on a `trigger` node (whole field dropped,
   exact warning text); a non-array value (dropped, exact warning); a non-string entry (dropped,
   rest kept); an unknown mark `"security"` (dropped, exact warning, other valid marks kept); mixed
   case (`"Money"`, `"PERSONAL_DATA"`, `"customer facing"`) and `"pii"` (all normalised and
   accepted silently, no warning); an empty array (silently absent, no warning). All matched
   decision 26 §4.3's table exactly.

## Docs reconciled in this turn

- `AGENTS.md` — Node types (the field, type restriction, closed vocabulary, orthogonality from
  `mustStayHuman`), Export/Import (the additive field, validation warnings, no format bump), Node
  rendering (the chip in both shells, the discrete toggle path).
- `docs/design/product/pipeline-analysis.md` §2.6 — cross-reference to decision 26, stating the two
  markers are separate axes; explicit "no category/finding/threshold change."
- `backlog.md` — BL-008a marked shipped, pointing at decision 26 and `ux/11-risk-marks.md`.
