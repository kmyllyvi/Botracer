# 65 — Analysis view: Re-analyse prompt button

Date: 2026-10-10. Built from: Kimmo's direct request relayed by the main session (no separate design
artifact in `docs/design/`; the spec in the request was the slice). Amended the same day with the paste-back
checklist (below).

## Shipped
- `#btnReanalyse` ("Re-analyse") in a static `.analysis-actions` row above `#analysisHeader`.
- `#reanalyseSheet`: static markup outside `#analysisSections`, reuses `.sheet-backdrop`/`.sheet sheet-wide`
  and the About sheet's `<pre>` styling. Open, Close, Escape, backdrop click, focus returns to the opener.
- `REANALYSE_BRIEF` (named constant; it asks for this one document's reading only, no crawl/walk/run variants and no new JSON,
  with Findings and Suggested edits as one-line items naming step ids in backticks) + `reanalysePrompt()`: brief, then the in-file `#readme` text (reused,
  not duplicated: it already holds the level definitions and the answer procedure), then `pipelineDoc(currentPipeline())`.
  Built live on every open. Copy via `copyText()` with the "Copied" feedback.
- Read-only: no `persist()`, `renderNodes()`, `autoLayout()` or state write. No schema or format change.

## Shipped: paste the answer back (checklist)
- In `#reanalyseSheet`, under the prompt: textarea `#reanalyseAnswerInput`, "Make checklist", "Clear", `#reanalyseChecklist`.
- `parseReanalyseAnswer()` (modelled on `parseRiskReview`, text only, capped) turns list lines under the Findings /
  Suggested edits headings into items; with neither heading, every list line becomes an "Items" entry. No list lines: a
  one-line note, no checklist.
- Stored in session-only `reanalyseAnswers[pipelineId]`: not persisted, exported or in undo, lost on reload (Kimmo OK'd).
  Tick state lives in it. "n of m done" is shown. Everything `escapeHtml()`-ed; labelled "not part of the analysis"; neutral.
- `reanalyseTextHtml()` links exact node-id matches (backticked or bare) via `jumpToNode()`; the sheet closes first. Unknown
  backticked names stay plain text.
- No `persist()`, `renderNodes()` or `autoLayout()`; no format change.

## Deferred
- Nothing from walk/run built. No model call. Nothing from the answer is applied to the document.
- Applying a suggested edit to the document, step-level diffing against the answer, persisting the checklist: not built.
- Browser verification was limited: see the run report.

## Doc drift
- AGENTS.md Analysis view section: the Re-analyse bullet extended for the paste-back checklist (surfaced to Kimmo in the report).
- The decision log had no three-variant description to fix (the brief already forbade variants); its shipped list now states what the brief asks for.
