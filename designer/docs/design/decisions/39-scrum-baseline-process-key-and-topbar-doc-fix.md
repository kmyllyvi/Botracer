# 39 — Scrum baseline JSON `process` key, and reconcile decision 36 against shipped code

> Owner: data · Date: 2026-09-18
> Built from: two leftover items flagged by direct instruction (via the orchestrating session),
> not a new design artifact — a confirmed-outstanding schema fix and a documentation reconciliation.

## Item 1 — `process` key on the baseline JSON

[`03-scrum-sdlc-crawl.md`](../../../pipelines/03-scrum-sdlc-crawl.md) §8 flagged that
`scrumBaselinePipeline()` in `index.html` and `02-scrum-sdlc-baseline.json` both need
`"process": "Scrum SDLC"` at the top level, between `purpose` and `level`, or Compare renders two
groups of one instead of grouping the baseline with its crawl/walk/run variants.

Checked both sides before touching anything:

- `index.html` `scrumBaselinePipeline()` (~L1647) already carries `process: "Scrum SDLC"` in the
  right position, plus `fixScrumBaselineProcess()` (~L2514) backfilling it onto any stored copy
  seeded before the field existed. **Already done — left untouched.**
- `pipelines/02-scrum-sdlc-baseline.json` had no `process` key at all.
  **Added** `"process": "Scrum SDLC"` between `"purpose"` and `"level"`, matching §8's instruction
  exactly.

No other copy of this document exists to update — `02-scrum-sdlc-baseline.md` is a narrative
design doc that references the JSON's fields but doesn't embed its own copy of the document.

### Verified

- `python3 -m json.tool` / `json.load()` on the edited file: parses without error.
- Key order confirmed programmatically: `purpose` (index 2) → `process` (index 3) → `level`
  (index 4).
- `index.html` untouched by this item; `node --check` on the extracted `<script>` block still
  passes (see item 2's verification — one check covers both, since only the JSON changed).

## Item 2 — decision 36 no longer matches shipped code

Decision [36](36-topbar-cleanup-shipped.md) records the original topbar-cleanup pass. The working
tree already contains decision [37](37-topbar-identity-cluster-revision.md) — a same-day revision,
built from the spec's own "Revision: pipeline identity cluster" section — that supersedes several
of 36's specifics: the `#pipelineSelect` shrink to `56px` (reverted, replaced with a
`#pipelineField`/`.is-renaming` show-select-or-show-name toggle), the process placeholder text
(changed twice), and the §1c row-wrap deferral (shipped after all, per decision 37 §R3). I read the
live CSS/markup in `index.html` (~L128–180, ~L1102–1148) against both decision 36 and decision 37's
claims: **decision 37 already accurately describes the current code** — widths, comment text,
`#pipelineField`/`.is-renaming`, `.topbar-field-label`, and the `.topbar-row1{ flex-wrap:wrap; }`
rule all match verbatim. Decision 36, read on its own with no pointer forward, does not — a reader
opening only that file would come away believing the `56px` switcher and the §1c deferral are
still current.

Followed the precedent already set in this project (decision 14's "Addendum … superseded labels"
section, added after decision 22 moved past it): **appended an addendum to decision 36** rather
than rewriting its body. The original record — what shipped on 2026-09-18, correct given what was
known then — stands as written; the addendum names exactly which claims decision 37 has since
moved past and points there, so a later reader isn't misled. This keeps the record the brief asked
for (the 56px attempt and its reversal are visible, not silently erased) without duplicating
decision 37's much more detailed account of the same reversal into a second file.

No line of `index.html` changed for this item — it is a docs-only reconciliation.

### Verified

- Re-read `index.html` CSS ~L120–182 and markup ~L1100–1148 directly (not from either decision
  doc's prose) and cross-checked every specific claim in decision 37 against it: `.pipeline-select`
  width (`min-width:160px; max-width:240px`), the "was a regression" comment, `#pipelineField` +
  `#btnRenamePipeline` + `.is-renaming` rules, `.topbar-field-label` (lifted-caption comment),
  `.topbar-row1{ flex-wrap:wrap; row-gap:4px; }`, and the `"e.g. Sprint delivery"` placeholder —
  all present and matching decision 37's description exactly.
- `node --check` on the extracted `<script>` block: passes (index.html was not modified by this
  item, but re-verified since I'd been reading around it at length).
- No browser check needed — no code changed, only a documentation addendum.

## Deferred

Nothing walk/run-shaped was touched or proposed. Both items were narrow, already-scoped fixes:
one missing key in a design-artifact JSON, and one docs-only reconciliation. No design artifact
was extended and no product code beyond the single JSON key was written.

## Docs check

`AGENTS.md` was read in full before starting; nothing in it describes the baseline JSON's contents
or decision 36/37's specifics closely enough to go stale from either change, so no `AGENTS.md` edit
is needed. No other design doc under `docs/design/` embeds its own copy of the baseline JSON.
