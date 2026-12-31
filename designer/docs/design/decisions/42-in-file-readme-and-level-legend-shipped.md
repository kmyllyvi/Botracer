# 42 — In-file readme and the new level legend, shipped

> Owner: data · Date: 2026-09-24 · Status: shipped.
> Built from: [../product/in-file-readme.md](../product/in-file-readme.md) (approved by Kimmo,
> 2026-09-24), implementing [decision 41](41-level-definitions.md).

## What shipped

- `index.html`: a `<script type="text/markdown" id="readme">…</script>` block, pasted verbatim
  from in-file-readme.md §2, inserted immediately after the `<meta charset="utf-8">` line (before
  `<title>`) so the charset declaration stays the first bytes of the file. The block is inert —
  unrecognized `type` means the browser neither parses nor renders it. Contains no `</script` or
  `<!--` sequence (checked before and after insertion).
- `index.html`: `DOC_LEGEND.level`'s base string (~line 2428) replaced with in-file-readme.md §3's
  text — the full baseline/crawl/walk/run definitions from decision 41 (loop, checkpoint, approval;
  the by-hand-minutes invariant; the "riskMarks never set the level" line). The existing decision-33
  append (`DOC_LEGEND.level += " Two variants of one process may share a level…"`) was kept
  unchanged and does not duplicate anything in the new base string.
- `AGENTS.md`: the Export/Import bullet's `level` legend quote now points at decision 41 rather
  than quoting the retired sentence; a short new mention of the `#readme` block, its placement
  rule, and that it is not yet wired to any UI or to Copy/Export.

## Verified

- `node --check` on the extracted `<script>` block (the one without a `type` attribute — the
  readme block has `type="text/markdown"` and is untouched by the extraction regex): passes.
- No real browser pane was available in this session (no computer-use/browser MCP tool was
  registered). Verified instead by loading the actual script body into Node behind a permissive
  DOM/localStorage stub and calling the app's own `readDocument()`/`pipelineDoc()` directly:
  - The §2 minimal example (the "Support replies — crawl" pipeline) imports with
    `errors: []` and `warnings: []` — zero notes, matching the doc's own walkthrough.
  - `pipelineDoc()`'s exported `legend.level` string was inspected in a UTF-8 terminal and reads
    correctly — no mojibake on `—`, `×`, `€`.
  - Confirmed by static inspection: the readme's script tag sits immediately after `<meta
    charset="utf-8">`, and `<title>`/`<style>`/the rest of `<head>` follow it unchanged — the
    charset meta is still byte 0 of the file.
- Confirmed no duplicate sentence between the new `DOC_LEGEND.level` base string and the existing
  decision-33 append (read the concatenated string directly from `pipelineDoc()`'s output).

## Addendum (2026-09-25): A1's P1 text fixes, the baseline purpose fix, and one readme sentence

> Owner: data · Date: 2026-09-25 · Kimmo approved three fixes this turn (not a new decision).

**1. Stale minute-rule text (decision 41 addendum A1, proposal P1).** Three passages still stated
the pre-A1 invariant (no `EXTRA` minutes):
- `index.html` readme lines 38–40 ("Across all variants…") — now reads "...equals the baseline's,
  apart from declared EXTRA minutes...", per in-file-readme.md §2.
- `index.html` readme procedure step 4 — now spells out declaring `EXTRA minutes` in a labelled
  field and pricing it, per in-file-readme.md §2.
- `DOC_LEGEND.level`'s base string (~line 2511) — now carries the two A1 sentences ("the sum of
  (manualMinutes minus declared EXTRA minutes) × people × count equals the baseline's…" and "EXTRA
  minutes are human time a design adds on a checkpoint…"), per in-file-readme.md §3. The existing
  decision-33 `+=` append is unchanged and appears exactly once in the concatenated string
  (verified live via `DOC_LEGEND.level` in a jsdom harness).

**2. Baseline `purpose` no longer describes the document.** The Scrum baseline's `purpose` said
"…so it carries zero seats on purpose" — a fact about that one document, copied verbatim into
every variant by decision 41 §3.4 invariant 2, where it reads as false (04-scrum-sdlc-crawl.md
§8.2 flagged this; no rewording was supplied, so `data` reworded minimally, dropping the
document-specific clause). New text: "How a normal 8-person Scrum team runs a sprint: per-story
work, per-day and per-sprint ceremonies, and a release every other sprint." Applied to
`scrumBaselinePipeline()` in `index.html`, `02-scrum-sdlc-baseline.json` and
`04-scrum-sdlc-crawl.json`. **Not migrated:** `ensureScrumBaseline()` only re-adds the seed when
missing, so any already-stored copy of the baseline (in a browser's `localStorage`) keeps the old
purpose text until that pipeline is deleted and the seed re-added, or hand-edited. No migration was
written for this — it's a text field with no format implication.

Also synced `02-scrum-sdlc-baseline.json` to the seed per 04 §8.1: added `toolKind` to its five
`tool` steps (`ticket-board: custom`, `ci: ci`, `staging-deploy: ci`, `prod-deploy: ci`,
`alerting: sentry`) and `riskMarks` to `prod-deploy` (`customer-facing`, `irreversible`) and
`support` (`irreversible`, `personal-data`). A field-by-field script comparison (stage,
manualMinutes, people, perIteration, offFlow, toolKind, riskMarks, node/conn counts) found no
other divergence between the two documents.

**3. Readme: don't claim an unrun check.** Added one sentence to §2's "How a model takes part":
reading this file's text is not loading a pipeline, and only the page's own Paste/Import confirms
a document imports cleanly. Mirrored into `in-file-readme.md` §2, whose header note was also
updated to record that P1 (and this sentence) are now shipped, not pending.

### Verified (2026-09-25)

- `node --check` on the extracted main `<script>` (the one with no `type` attribute): passes.
- A jsdom harness (`jsdom` installed to a scratch dir, not the repo) loaded the real `index.html`,
  ran the actual script body with a bridge exposing `readDocument`/`validatePipeline`/
  `pipelineDoc`/`DOC_LEGEND`/`scrumBaselinePipeline`, and:
  - imported `02-scrum-sdlc-baseline.json` and `04-scrum-sdlc-crawl.json`: `errors: []`,
    `warnings: []` for both.
  - confirmed `DOC_LEGEND.level` contains the new EXTRA-minutes sentence exactly once and the
    decision-33 append exactly once, with no duplication.
  - confirmed the live `scrumBaselinePipeline()` returns the reworded `purpose`.
- Confirmed `<meta charset="utf-8">` is still byte 0 of `index.html` (`head -c 40`).
- Confirmed the readme block still contains no `</script` or `<!--` sequence; it is now 88
  content lines (was ~85) — the two P1 passages and the new model-loading sentence added a few
  lines. No attempt was made to compress it back under 85; flagging this as a minor overshoot of
  the "~85 lines" guideline rather than trimming content to fit.
- No browser-pane visual check was performed (same gap the original log noted); the jsdom harness
  is the substitute, as before.

## Deferred (not built, not asked for)

- Wiring the readme into any UI surface or into Copy/Export — explicitly out of scope this turn.
- The staged `hal.md` replacement (in-file-readme.md §4) — not applied; it configures an agent and
  needs Kimmo's own go-ahead, not a relayed instruction from this task.
- A real browser-pane visual check (console-error-free render, `€`/`×`/`—` glyph rendering) —
  no such tool was available in this session; the Node-level harness above is the substitute
  verification. If Kimmo wants the literal browser check, it still needs doing.
- Any level-conformance checking (decision 41 §5, "future, not built") — untouched, as instructed.
