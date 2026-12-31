# 78. WFD-EFFORT-UNIT and WFD-README (shipped)

Date: 2026-11-13. Built from: `tasks/todo.md` entries WFD-EFFORT-UNIT and WFD-README (PM: must-fix), hal's S1-5 report in `docs/design/product/skill-trial/SKILL.md`, golden formulas in `loop/publish/WFD-golden-cases.md`.

## What shipped (`index.html`)
- **Compare "Active human effort"** (`renderCompare`, the "Effort" band): in the uniform case (every step inherits `runs`) the row now shows `proc.activeMinutesDesign * proc.runs / 60`, i.e. person-hours per period, matching its "/ {unit}" label. Before, it showed hours per run. The non-uniform case is unchanged (the engine already returns person-hours per period via `humanPersonHoursOf()`). No new path: `proc.runs` is what `stepCount()` gives every inheriting step.
- **Same bug elsewhere?** No. The baseline comparison row ("fewer human hours", `baselineComparisonOf()`) reads `humanPersonHoursOf()`, already per period. The Analysis header stat is labelled "Active human min/run" in the uniform case and is correct as it is.
- **In-file readme** (items 1-7 and 13 of WFD-README): no `ASSUMED` without asking (offered default or "I don't know"); `format` and `subscriptions` in each pipeline (and the file shape reads `{ "pipelines": [...] }`); the example sets no model, and its minutes and API price are stated as given; the cost model, the five seats-or-API shapes and the four risk-mark meanings are now in the readme (new sections "Risk marks", "Cost model", "Seats or API: the five shapes"; the "search for `DOC_LEGEND`" line is gone); issue-report branches rejoin the flow; decision 41's level rules added (walk keeps at least one approval without `mustStayHuman`, run's approvals are only `mustStayHuman` ones, `mustStayHuman` never dropped going up, the ordering test); interview asks about risk marks per step and checking time; menu names as on the page (File › Paste JSON…, Import file…, Copy workflow, Export workflow; Level › Copy level, Export level; About this file; Compare and Analysis tabs).

## Verified
- `node --check` on the extracted inline script: OK.
- node `vm` harness (scratchpad, not committed) booting the real script, importing each golden file through `validatePipeline()` (0 warnings each) and reading `analyzeProcessOf()`; figure = the Compare row's formula:
  - G1: uniform, 30 min x 20 runs = **10.0** person-hrs / month
  - G4: uniform, 135 min x 10 runs = **22.5** / month
  - G3: non-uniform, **27.5** / sprint (unchanged)
  - G6: non-uniform, **67.5** / sprint
  `humanPersonHoursOf()` agrees on all four. The harness evaluates the row's formula beside the engine rather than rendering Compare, so the browser check of the row text is the parent's.

## Deferred (as asked)
WFD-README items 8 (loose model-name note), 9 (import-capable edition, D-D), 10 (approvals in Compare), 12 (splitting a shared seat). Not built. The full `DOC_LEGEND` field list is not pasted into the readme; it still travels in every export as `legend`.

## Docs
`AGENTS.md` checked: nothing it says about this row or the readme became false. The todo entries are left for the PM to tick.
