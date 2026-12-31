# ux/32 — One file per workflow: export, import-as-replace

Status: approved and shipped, S1 plus workflow-wide Copy (decisions [69](../decisions/69-workflow-file-import-export.md), [70](../decisions/70-workflow-file-import-export-shipped.md)). Author: BELLE, 2026-10-19.
Asked for by Kimmo: "import/export is tedious and now creates duplicated walk/run instead of replacing one ...
have ONE file import/export per workflow, not per level."

Grounding: this is a read of `index.html` as of commit fcab16e, not a web check. Comparable tools (Figma
file/pages, Notion import-and-replace) were not re-searched for this spec; the sheet below is the plain
"here is what will change, Apply" pattern the app already uses (`#pasteSheet`, `#toolPickSheet`). Say so if
this gets cited as researched.

## The two bugs, precisely

1. `adoptPipelines()` only ever `push`es. An import at a triple that already exists (same
   `groupKeyOf` + `level`) becomes a second document, shown as `L2 · walk (2)` (`levelSuffixOf`).
2. Export writes `pipelineDoc(currentPipeline())` — one level per file, so a workflow of four levels is four
   downloads and four imports.

## Slice

**S1 (data builds this):** Export workflow, import matching, the confirm sheet, Paste routed through the same
plan. **Deferred:** Save back to a workflow file (S2, designed below so S1 does not block it), workflow-wide
Copy, undo of an import.

### 1. Export workflow

- Container = the **existing batch shape** plus a few informational keys. No second format.
  ```
  { format: "gate-and-ledger/v3", legend, name: "Project › Workflow", project?, process?,
    exportedAt, pipelines: [ <member>, ... ] }
  ```
  Member = `pipelineDoc(p)` with `legend` and `exportedAt` deleted from the copy (legend once, at the top).
  Members keep their own `format`, `project`, `process`, `level`: each stays a valid standalone document
  (a model or Kimmo can lift one out) and `validatePipeline`'s legacy-format check needs no change.
  Container `project`/`process`/`name` are for the human/model reader only; the reader ignores them (members
  are authoritative).
- Members = `pipelineGroupOf(currentPipeline())` ordered with `sortVariantsByLevel()` (L0 → L3; ties in store
  order). Call `persist()` first, as Export does today. A document with no `process` is its own group of one:
  still a container, one member (one shape to learn).
- New helper `workflowDoc(group)` next to `pipelineDoc()`; both use it. Container-key order as above.
- **Filename:** `slug(contextLineOf(p)) + ".json"` -> `example-team-scrum-sdlc.json`; unfiled doc:
  `slug(longNameOf(p)) + ".json"`.
- **Buttons** (same topbar group, order Import, Export workflow, Export level, Save):
  - `Export workflow` — `icon-btn primary`, was `Export`. title: "Save every level of this workflow as one file".
  - `Export level` — `icon-btn` (not primary), the old behaviour unchanged, filename unchanged
    (`...-l2.json`). title: "Save only the open level as its own file". Kept because sending one level to
    someone is real; demoted because it is the cause of the tedium.
  - If the group of one is open the two buttons write the same content; leave both visible (state must not
    change shape under the user).
  - Do not truncate either label. If the group wraps, let the existing topbar wrap.
- **Copy** stays per level (what a model is handed for Re-analyse and a single redesign). Workflow-wide Copy is
  one helper call away (`workflowDoc`) but costs a button and a long prompt; deferred. Paste already accepts
  the container, so a model's three-level answer round-trips today.

### 2. Import: match, replace, add

Applies to Import (file) and Paste Load alike: both call `readDocument()` then the new plan step. Reading and
validation are unchanged (ids are re-minted by `validatePipeline`, so a document's id never travels).

`planImport(list)` is pure (reads `pipelines`, `currentId`; writes nothing). For each incoming document, in
file order:

| Incoming | Action |
|---|---|
| Not filed (`!isFiled`: no process or no level) | **Add**, as today. Never matched. |
| Filed, no stored document at same `groupKeyOf` + `level` | **Add**. |
| Filed, same triple as stored document(s), content identical | **Unchanged**: skipped, `updatedAt` not touched. |
| Filed, same triple as stored document(s), content differs | **Replace** one stored document in place. |

- "Identical": compare `JSON.stringify` of `pipelineDoc()` for both with `legend`, `exportedAt` and `name`
  removed. Best effort: a false "differs" only shows a Replace row that changes nothing visible; it never
  hides a real change.
- **Replace in place** keeps the stored `id` (so `currentId`, `fileHandles`, `lastOpenByProject` do not
  dangle): new object = incoming fields + `id: target.id` + `updatedAt: Date.now()`. Whole-document
  replacement, not a merge: no step-level diff, ever (decision 33 guardrail).
- **Stored duplicates at one triple** (today's "(2)" cases): candidates ordered open-document first, then
  latest `updatedAt`. Each incoming document at that triple consumes the next candidate, so a file with two
  L2s replaces both stored L2s. Surplus incoming -> Add. Surplus stored -> untouched; the sheet says
  "Another stored copy of L2 · walk stays as it is." Nothing is auto-deleted or auto-merged: de-duplicating
  today's duplicates stays the existing Delete button's job.
- **Two documents at one triple inside the file:** warn, don't reject. The first pairs per the rule above, the
  second is an Add labelled "second L2 · walk in this file". The in-file legend says two variants of a level
  are legal, and a model's batch answer must not be bounced.
- **Stored levels not in the file** (same group key only): never deleted, never touched. One muted sheet line
  names them. Deleting a level is Delete's job, not import's.
- `replace` side effects: `persist()` first (flush the open workspace); `delete fileHandles[target.id]` and
  `migrationNotes[target.id]` (the stored document is now different content from whatever file it was opened
  from; Save must not write the new content over that old file); if the target is the open document call
  `loadWorkspace()` and reset the undo stack exactly as `switchPipeline()` does.
- **Which document is open afterwards:** the one that was open if it was replaced; otherwise the first
  replaced-or-added document in file order (today: first imported).
- A file handle attaches only when the file held exactly one document and it was opened (today's rule, kept).
  A multi-document file attaches nothing in S1.

### 3. Confirmation sheet

Shown **only when at least one row is Replace**. A plan of only Adds / Unchanged skips the sheet: import
runs as today, the model-returns-three-variants path gains no click. If everything is Unchanged and nothing
is added: no sheet, flash "Already up to date".

- Static markup, `#importPlanSheet`, `.sheet-backdrop` + `.sheet` chrome, placed **after** `#pasteSheet` in the
  DOM so it stacks above it. Escape, backdrop mousedown and Cancel close it. From Paste: the paste sheet and
  its text stay as they were, so Cancel loses nothing; the paste sheet closes only on Apply. Focus: Apply on
  open; focus returns to the opener on close.
- Rows are `<ul>`; the verb is the first word in plain text, bold. **No hue** (the file's no-colour-ramp
  habit; `--bad` is not used): shape/word only. Stored date as muted `.sheet-sub` text.
- Heading per workflow only when the file holds more than one group key; otherwise the context line sits in
  the title.
- Notes from validation (`res.warnings`) go in the same sheet under the rows as `.sheet-msg .warn`
  (`bulletList("warn", ...)`), replacing the post-import `alert`; without a sheet the existing alert stays.
- One Apply. No per-row checkboxes.

### 4. Save round-trip (decision 27) — deferred to S2

S1: unchanged for single-level files; a workflow file attaches no handle, Save stays hidden for it (same as
batch today). Design for S2 so S1 does not corner it: a second session-only map
`workflowFiles = [{ handle, fileName, ids }]`, `ids` = the stored ids the file was applied to. Open
document's handle = `fileHandles[currentId]` else the `workflowFiles` entry whose `ids` contains any member of
`pipelineGroupOf(current)`. Save writes `workflowDoc(pipelineGroupOf(current))`. Keyed by membership, not by
group-key string, so renaming the Workflow in the inspector does not strand the handle. Levels created after
opening are written on the next Save (the file becomes the whole workflow).

### 5. Format

Stays `gate-and-ledger/v3`. A container is not a schema change: no pipeline key is added, removed or
reinterpreted; the `{ pipelines: [...] }` read path predates this (decision 33), and an older build reads a
workflow file today as a batch (and would, as before, add rather than replace). Replace-vs-add is behaviour of
the importer, not content of the file. Container `legend`/`name`/`exportedAt` are keys the reader already
ignores. Optional one-line addition to the in-file readme (`docs/design/product/in-file-readme.md`): "A
workflow file is `{ format, pipelines: [ ... ] }`; return every level in one."

## Microcopy

| Where | Copy |
|---|---|
| Export (primary) | `Export workflow` — "Save every level of this workflow as one file" |
| Export (quiet) | `Export level` — "Save only the open level as its own file" |
| Import button title | "Load a workflow file, or a single level" |
| Sheet title | `Import workflow` |
| Sheet sub, with replaces | "Replacing overwrites the stored level with the one in this file. It can't be undone." |
| Context line | `Example team › Scrum SDLC` |
| Replace row | `Replace L2 · walk` — "stored copy last edited 14 Oct, 16:20" |
| Replace row, stored dup | `Replace L2 · walk (2)` — same date clause |
| Add row | `Add L3 · run` |
| Add row, unfiled | `Add Fix login bug` — "not filed under a workflow" |
| Add row, repeat in file | `Add L2 · walk` — "a second one in this file" |
| Unchanged row | `Unchanged L0 · baseline` — "same as the stored copy, skipped" |
| Another stored copy | "Another stored copy of L2 · walk stays as it is." |
| Levels not in file | "Not in this file, left as they are: L1 · crawl, L3 · run." |
| Buttons | `Cancel`, and Apply labelled by counts: `Replace 2 and add 1` / `Replace 2` (plain `Apply` is the fallback if the label is awkward to build) |
| Result (flash on the opening button for 3 s, existing "Copied" idiom; no new toast component) | `Replaced 2 · added 1`, `Replaced 1`, `Added 2`, `Already up to date` |
| Cancelled | nothing; sheet closes |

## Does not change

Reader, validator, ids, cost formulas, Compare/Analysis, undo stack semantics for ordinary edits, the
Paste sheet's copy, Save for single-level files, Duplicate/Delete.

## For `data`

Smallest pass: `workflowDoc()`; `planImport()`; `applyImportPlan()` (generalises `adoptPipelines`); the sheet
markup and its open/close wiring cloned from `pasteSheet`; route `importDocumentText()` and `btnPasteLoad`
through plan -> (sheet?) -> apply; relabel Export and add `Export level`. Node internals / continuous-typing
inputs are not touched, so no focus concerns beyond the sheet's own.
