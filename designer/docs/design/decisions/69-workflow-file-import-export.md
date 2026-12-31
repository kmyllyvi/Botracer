# 69 — One file per workflow: export all levels, import by replacing

Status: **accepted and shipped** (2026-10-19, Kimmo: "yes for both"); see [70](70-workflow-file-import-export-shipped.md).
UI spec: [ux/32](../ux/32-workflow-file-import-export.md).

## Context
Kimmo: import/export is tedious and now duplicates walk/run instead of replacing one; wants one file per
workflow, not per level. Cause today: `adoptPipelines()` only pushes (a re-import at the same Project x
Workflow x Level becomes "L2 · walk (2)"), and Export writes one level per file.

## Decision (proposed)
1. **Container = the existing batch shape.** Export workflow writes `{ format, legend, name, project?,
   process?, exportedAt, pipelines: [...] }` for `pipelineGroupOf(open)`, L0 to L3. Members are full
   `pipelineDoc()` outputs minus `legend`/`exportedAt`. No second container format; the reader is unchanged.
2. **Format stays `gate-and-ledger/v3`.** No pipeline key changes; the container only uses the batch read path
   decision 33 already shipped. Replace-vs-add is importer behaviour, not file content.
3. **Import matches on `groupKeyOf` + `level` for filed documents.** Match -> replace in place, keeping the
   stored `id`; no match -> add; unfiled -> add; stored levels absent from the file -> untouched; identical
   -> skipped. Whole-document replacement, never a merge or step diff (decision 33 guardrail holds).
4. **Duplicates:** several stored at one triple -> the open one, then latest edited, takes the first incoming;
   further incoming pair with the remaining ones. Duplicate triples inside a file -> warn, extras are added.
   Existing duplicates are never auto-deleted.
5. **Confirm before overwriting.** A sheet lists replace / add / unchanged per level; shown only when a replace
   exists; applies to single-level imports and Paste too. Replace is store-level and not undoable, so the
   sheet is the safety net. Replaced documents drop their `fileHandles`/`migrationNotes` entries.
6. **Per-level Export stays** as a quiet secondary button; **Copy stays per level**.
7. **Save for workflow files is deferred** (S2): session-only handle keyed by membership of the group, Save
   writes the whole group. Single-level Save (decision 27) is unchanged.

## Consequences
- Re-importing a model's redesign of a workflow no longer multiplies documents; the cost is one confirm.
- AGENTS.md Export/Import and the in-file readme gain one sentence each when this ships (not before).
- Older builds read a workflow file as a batch and would add, not replace. Accepted: one reader build.
- Not built, deliberately: undo of an import, workflow-wide Copy, deleting levels via import, merge/diff,
  de-duplication of existing "(2)" documents.

## Open (Kimmo)
Resolved 2026-10-19: workflow-wide Copy is **added** (shipped in 70).
