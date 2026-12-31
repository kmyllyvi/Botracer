# 85. Own lanes: rename, add, remove, presets (shipped)

Date: 2026-11-30. From: `loop/QUESTIONS.md` Q56. Kimmo, 2026-11-30: keep "software delivery" as it is, allow renaming and a different number of lanes; add a general preset; for a reporting process, lanes by role (Finance, CEO, Board, IR, partners) make more sense, so do both. Tech choices are Claude's ("you decide all tech", 2026-11-24). Prompted by a test map of a financial reporting process, where "publish the report" had to sit in "Operate".

## The rule
- A document may carry a top-level `stages`: a list of 1 to 8 lanes, each `{ id, label }`, in canvas order. **Absent means the default five** (Plan, Build, Test, Deploy, Operate), so every existing file, seed and golden case reads unchanged. A document that states exactly the default five stores no key.
- `config.stage` points at a lane `id`. A rename changes only the `label`, so steps keep their lane. Ids are lowercase `[a-z0-9-]`; a missing or bad id is made from the label.
- Lanes can be phases or roles. The tool reads no meaning into a label.
- Format stays `gate-and-ledger/v3`: the field is additive, and an older build reading a new file loses only lane placement (its steps import as unstaged with one warning each). Decision 16's exception is not cited as precedent; this is its own decision for the same reason (one reader build, and pasted model output is validated on import).

## Shipped (`index.html` only)
- `DEFAULT_STAGES` (the old fixed list). `STAGES` is now the open document's set, reassigned in `loadWorkspace()`; every existing reader follows it. Import validates `stages` before the nodes (`validateStagesArr()`: not a list, more than 8, or a lane with no label → one warning, default lanes) and checks `config.stage` against the document's own set. Import-time auto-layout uses the document's lanes. `pipelineDoc()` writes `stages` after `level` when set. The legend says what `stages` is.
- Inspector block **Lanes** under "Where this sits": a preset select (Software delivery, General, By role; "Own lanes" shown when the set matches none), one row per lane (colour swatch, name, move left, move right, remove), "+ Add lane". Presets: **General** = Prepare, Make, Check, Approve, Release; **By role** = Team, Lead, Approver, Partners (to rename).
- A change that leaves steps in a lane that no longer exists (remove, preset) asks first; on yes those steps go to Not placed. A change of lane order or number re-arranges the canvas as Tidy does; a rename does not. Lane edits are not on the undo stack.
- Colour goes by position: lanes 1-5 keep the five stage colours, 6-8 use new tokens `--stage-l6..l8` (all three theme blocks). Inline `stageVar()` replaces the per-id `var(--stage-{id})` in the stage chip, bands, Analysis lane cells and risk cells.
- Software-only readings stay on the default lanes only: the Tools board's Intent / Build / Run fold (own lanes show one column per lane), and the lifecycle risk rules (no step in Operate / Test; gate G now also needs the default lanes). Risk item order is latest lane first for any set (same order as before for the five).
- Tools board columns are `minmax(0, 1fr)`, so a long tool name no longer pushes the third column off the page.

## Deferred
Lanes shared across all levels of a workflow (today each level carries its own copy; "Create L1 from L0" copies them); Compare noting that two levels have different lanes; more presets (only when a real map needs one); horizontal (row) swimlanes; lane edits on the undo stack.

## Verified
`node --check` on the extracted script passes. Golden runner: exit 0, 114/114 figures match, before and after. Headless Chrome on `file://` with a two-level map in six role lanes: import with no lane warnings, bands, editor rows and Tools columns show the six labels; rename keeps all 16 steps; add a 7th lane, remove it; move IR before Board re-arranges so each step sits under its own lane header; cancelling the remove of a lane with steps changes nothing; a reload keeps the edited lanes; preset Software delivery after yes gives Plan to Operate with all steps kept (unplaced). No console errors.
