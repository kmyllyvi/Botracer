# 67 — Project › Workflow › Level: one way to find a document

> Owner: main session · Status: **Accepted 2026-10-17.** Kimmo accepted ux/31 and answered its
> questions (§7). Proposed 2026-10-14, direction set by Kimmo. Kimmo, 2026-10-14,
> reviewing ux/30's topbar: *"super confusing. Let's change this concept now for both"* (offline and
> online), then: four levels, `0` as baseline; document names derived.
> Builds: **`data`**, from this decision and [ux/31](../ux/31-project-workflow-level.md) (the spec of
> record for the UI; where ux/31 and this file differ on UI detail, ux/31 wins).
> **Amends:** [33](33-variant-lineage-and-comparison.md) (the `process` grouping gains a parent and a
> new UI name), [22](22-baseline-documents-and-honest-categories.md)/[41](41-level-definitions.md)
> (level display labels only; meanings unchanged), 66 §4a of ux/30
> (the online topbar follows this decision instead of its own switcher).

## 1. The problem

The topbar shows three controls that mean different things: **Workflow** (a picker of documents,
showing each document's free-text name), **Level** (a field *on* the open document) and **Process**
(a grouping key typed as free text). A reader has to know that the variants of one process are
separate documents, that Workflow is how you move between them, and that Level relabels rather than
navigates. In ux/30 the online edition then made Level navigate, so the same control did two
different things in the two editions.

## 2. The concept

Three levels of hierarchy, read top to bottom, and every one of them is **navigation**:

| UI name | What it is | Example (Trial-A) | Wire field |
| --- | --- | --- | --- |
| **Project** | A client, team or product the workflows belong to | `Trial-A` | `project` (new) |
| **Workflow** | One real-world process inside the project | `New feature`, `Bug fixing`, `Improvement idea` | `process` (unchanged) |
| **Level** | One design of that workflow, by how automated it is | `L0` … `L3` | `level` (unchanged) |

A document is one Project × Workflow × Level. Picking in the three selectors opens that document.

### 2.1 Levels

Four fixed levels. Meanings are unchanged (decision 41); only the labels change.

| Display | Wire value | Meaning |
| --- | --- | --- |
| **L0** | `baseline` | The process as it runs today; what the others are measured against |
| **L1** | `crawl` | |
| **L2** | `walk` | |
| **L3** | `run` | |

"L0 · baseline" in the Level selector, where the mapping is learned; a bare "L0" only in small pills, with the full label in `title` and screen-reader text (ux/31). Writing "1, 2, 3" vs. "L1, L2, L3" is a per-place copy call (belle).

### 2.2 Names are derived

A document has no editable name any more. Its label is derived: `{Workflow} · L{n}` inside its
project, and `{Project} › {Workflow} › L{n}` where a name stands alone (tab title, Export file name, delete confirmation, the document's `name`, prompt headers). Compare and the Tools board show one workflow, so they use level labels and state Project › Workflow once (ux/31).

## 3. The document contract

The JSON is a contract (`AGENTS.md`), so the rule is: **change labels, not wire names**, the same
precedent as `gate` / "Human actor".

- **`project`**: new optional top-level string, written only when non-empty, placed before
  `process`. Grouped by `slug()`. A workflow group is `project` **and** `process` together (both slugged), so two projects that each have "Bug fixing" never merge in Compare or the Tools board. Absent → the document sits in a **"No project"**
  bucket. Non-string → dropped with a warning. Additive; `format` stays `gate-and-ledger/v3` (enters
  no formula, an old build drops it and prices identically).
- **`process`** keeps its wire name; the UI calls it Workflow. `DOC_LEGEND.process` and the in-file
  readme say so. Models already write `process`; renaming it would break every pasted answer.
- **`level`** keeps `baseline | crawl | walk | run`. The legend and readme add the L0–L3 labels.
- **`name`** stays in the document for readers with no UI. `pipelineDoc()` writes the derived
  out-of-context label. On import, a stored `name` is used as the label only when `process` or
  `level` is missing (old documents, half-filled model output), so nothing becomes unlabelled.
- Stored pipelines need no migration: `project` is simply absent until set.

## 4. Edge cases (belle to design, data to build)

1. **A document with no `process` or no `level`.** It still has to be reachable. Proposed: it lists
   under its project's Workflow selector by its stored name, marked as unsorted, until both are set.
2. **Two documents with the same Project × Workflow × Level.** Legal today (Compare allows it). The
   Level selector shows both, distinguished by a suffix, and Compare's existing note stays.
3. **A level that doesn't exist yet** (Trial-A › New feature has L0–L2, no L3). The Level selector
   still shows it, as an action: "Create L3 from L2". It copies the nearest lower level. A missing L0 is "Create L0 (blank)": a copy would be a false baseline. This is how
   new variants get made, replacing "duplicate, then change the level field".
4. **Changing a document's level, workflow or project.** Rare, so not in the topbar. One quiet edit
   surface for the open document's three values (belle to place it; no new settings panel).
5. **New project / new workflow.** An entry at the end of each selector.

## 5. Online edition (decision 66)

The same three selectors, nothing special. The online seed is one project, one workflow and L0–L2
(e.g. `Example team` › `Sprint delivery` › L0–L2; never Trial-A, which is client material). The
create, edit and "new" entries are locked and open the invite. Level navigates in both editions, so
ux/30 §4a's `level-edit` / `level-switch` split, `workflow-fixed-title` and `process-field` go away.

## 6. Handed to belle (2026-10-14)

Redesign the topbar's document controls for both editions per §2–§5, replacing ux/30 §4a, including
the label/box alignment Kimmo asked for. Mockup with the Trial-A example offline (project
`Trial-A`, workflows `New feature` / `Bug fixing` / `Improvement idea`, levels L0–L3 with one
missing) and the online seed.

## 7. Answers (Kimmo, 2026-10-17)

1. **Remove the topbar `New` button.** "New workflow…" replaces it; Duplicate and Delete stay.
2. **Online names:** `Example team` › `Sprint delivery`. Accepted.
3. **Native `<select>`s**, with "(switched off)" text on locked entries online instead of a padlock.
   Accepted.
4. **Where the open document's project, workflow and level are edited:** belle's choice, the
   "Where this sits" block at the top of the inspector.
5. **Topbar height** (three stacked rows, about 36px taller): accepted.

Also settled in ux/31: "Create L0 (blank)" for a missing baseline; the group key is
`project` + `process` (§3).

Not raised with Kimmo, so the proposal stands: **Compare stays "versions of one workflow"**, not
across workflows in a project. Revisit only on a fresh instruction.
