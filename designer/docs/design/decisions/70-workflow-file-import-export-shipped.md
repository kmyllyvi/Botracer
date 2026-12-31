# 70 — Workflow file import/export shipped

Date: 2026-10-19. Built from: [ux/32](../ux/32-workflow-file-import-export.md) and decision
[69](69-workflow-file-import-export.md), both approved by Kimmo the same day.

## Shipped
- `workflowDoc(group)`: container `{ format, legend, name, project?, process?, exportedAt, pipelines }`, members
  L0 to L3 without `legend`/`exportedAt`. **Export workflow** (primary) and quiet **Export level**; file name
  `slug(Project › Workflow).json`.
- **Addition to the spec, approved by Kimmo:** **Copy workflow** (every level, same container) beside per-level
  **Copy level**. Supersedes 69's "workflow-wide Copy deferred".
- `planImport()` (pure) / `applyImportPlan()` replace `adoptPipelines()`: Replace in place keeping the stored id,
  Add, Unchanged (skipped) per ux/32 §2; duplicates pair open-first then most recently edited; a duplicated
  triple inside the file warns and adds the extra; replaced documents drop `fileHandles`/`migrationNotes`;
  open document replaced means `loadWorkspace()` (resets undo, rebuilds the selects).
- `#importPlanSheet` (shown only when a row is Replace), used by Import and Paste; Cancel keeps pasted text;
  Escape closes it before Paste; focus to Apply, back to the opener. Result flashes on the opener button.
- One sentence added to the in-file readme and `in-file-readme.md`. `format` stays `gate-and-ledger/v3`.

## Decided while building
- "Identical" (`docSignature()`) also ignores key order and an empty-string `reasoning`: the importer writes `""`
  where hand-built/seed nodes omit the key, which otherwise made every seed-derived document read as changed.

## Deferred
Workflow-file Save (S2; a multi-document file attaches no handle), undo of an import, deleting levels via import,
merge/diff, de-duplication of existing "(2)" documents.

## Drift
AGENTS.md: added a "Workflow file import/export" bullet before Export/Import. The older Export/Import bullet still
describes `pipelineDoc()`/single-document export accurately (now the Export level / Copy level path).

## Verified
`node --check` on the extracted script; a jsdom harness over a test copy: export, re-import is all Unchanged and
the sheet stays closed; a modified walk is one Replace, no "(2)"; a missing level is an Add with no sheet; an
open document replaced keeps its id and reloads the workspace; stored duplicate pairs and the stray-copy line;
Paste to plan sheet, Escape closes only the sheet and keeps the pasted text. Not exercised in a real browser
(headless Chrome is blocked by the sandbox).
