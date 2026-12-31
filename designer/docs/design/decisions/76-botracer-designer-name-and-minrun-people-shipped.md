# 76. One product name, and "Active human min/run" counts people (shipped)

Date: 2026-11-13. Built from: Kimmo's naming decision 2026-11-13 (check U2, `loop/publish/WFD-ui-ready.md`) and decision 16 §4.4 with golden case G4 (`loop/publish/golden/G4-flow-states.json`).

## What shipped
- **Name:** the product is "Botracer", in two halves, Designer and Installer. Brand sub-line now "Designer" (CSS uppercases it); `<title>` and `document.title` end "Botracer Designer"; the in-file readme heading and the two copy-to-AI prompt texts say "Botracer Designer". Code identifiers, storage keys, the `format` string and comments untouched.
- **Min/run:** in `analyzeProcessOf()` the uniform branch now sums `manualMinutes × stepPeople(n)` (gate) and `manualMinutes × humanShare × stepPeople(n)` (augmented). G4 goes 75 to 135 (30 + 20 + 15 x 5 + 10); G1 (30) and G5a/G5b (5) unchanged since people = 1. Non-uniform branch, Flow hands-on (`handsOnMinutesOf`, per person by decision 59/60) and all cost formulas untouched.
- **Side effect:** the baseline comparison row's hours (`d.proc.activeMinutesDesign / 60`, uniform case) reads this figure, so a baseline with people > 1 now shows more hours, as intended by §4.4.

## Docs
`AGENTS.md`: product name in the first line; the uniform min/run sentence now states the people-weighted sum.

## Deferred
Nothing. The intro line of `docs/design/README.md` still says "Workflow Designer" (outside the file I was asked to touch for names; flagged).
