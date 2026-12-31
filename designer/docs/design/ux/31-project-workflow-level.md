# 31 — Project › Workflow › Level: the topbar's three selectors, derived labels, and where documents are made and edited

> Owner: belle · Status: **draft 2026-10-14, awaiting Kimmo's go** · Date: 2026-10-14
> Input: decision [67](../decisions/67-project-workflow-level.md) (read in full). Trigger: Kimmo, 2026-10-14, on ux/30's
> topbar: *"super confusing. Let's change this concept now for both"*.
> **Replaces:** ux/30 §4a (the fixed name, the Level switcher and the five feature ids). ux/30 keeps everything else
> (locks, invite modal, Preview mark, Reset example) and now points here.
> Reuses, unchanged: `.topbar-field`, `.topbar-field-label`, `.level-select` (the select look), `.sheet-backdrop` /
> `.sheet`, `.sheet-sub`, `.sheet-actions`, `.sheet-msg`, `.lock-mark`, the inspector's rows, `:focus-visible`, every
> token. **No new token.** New and replaced CSS is in §11.
> Mockup: `docs/design/ux/31-project-workflow-level.mockup.html` (offline with Trial-A; online with Example team ›
> Sprint delivery; desktop and 390 px; every edge case in 67 §4).
> **I read `index.html` (topbar markup, the pipeline select code near line 3401, every place a pipeline name is
> shown) but did not run it or screenshot it, and the mockup is hand-built. Pixel figures are arithmetic from font
> sizes, not measurements; `data` measures (§13 check 3).**
> Code: none. `data` builds this once 67 is Accepted. All crawl-safe: a label change plus one optional field.
> **Trial-A is client material. It appears only in this doc's offline examples and in the offline half of the
> mockup, never in anything that ships online (§8.3 adds a build check).**

---

## Open decisions for Kimmo

Six. Saying "go" accepts my recommendation on all of them. D5 and D6 disagree in part with 67.

| # | Question | Recommendation |
|---|---|---|
| **D1** | **Layout: wrapping row, or a fixed grid?** | **A fixed two-column grid, always three rows**, in both editions and at every width: label column `5rem`, box column `13rem`. It aligns by construction (there is no second line to start somewhere else) and it matches how the hierarchy reads, top to bottom. It replaces ux/30's wrapping row, whose "side by side" case needed a ~1400 px viewport anyway. The cost is height: about 98 px for the block, so the topbar's first row is about 36 px taller than today's two-line wrap (§2.2). |
| **D2** | **L0 or "L0 · baseline" in the selector?** 67 §2.1 says "L0 alone where space is tight (selector …)". | **"L0 · baseline" in the Level selector and everywhere a label stands on its own;** bare "L1" only in small pills (§4). The selector is the one place that teaches the mapping, and it has 13rem to do it in. |
| **D3** | **Where do the open document's Project, Workflow and Level get edited (67 §4.4)?** | **A "Where this sits" block at the top of the existing inspector,** above Purpose & context. Not the topbar, not a new panel, not a new sheet. Three labelled fields; the same rows the inspector already uses (§6). Online it is read-only and a click opens the invite. |
| **D4** | **"New project…" / "New workflow…".** | **Last entry of each selector, opening one small sheet** (`#newDocSheet`, two modes) that names the thing; it creates an **empty L0 · baseline** and opens it. Not a native `prompt()` (the app uses `confirm`/`alert` only, and a project needs a first workflow name too). §7. |
| **D5** | **Where does the long form `{Project} › {Workflow} › L{n}` appear?** 67 §2.2 lists Compare and the Tools board's step list. | **Only where a name stands alone** (tab title, export file name, delete confirmation, the document's own `name`, prompt headers). **Not in Compare or the Tools step list:** those views show one workflow only (they use `pipelineGroupOf`), so Project › Workflow is the same for every row and repeating it in each is noise. They show the level label, with `{Project} › {Workflow}` stated once in the view's existing "Process: …" note. The short form `{Workflow} · L{n}` has **no visible home in this slice** (§3). **This departs from 67 §2.2.** |
| **D6** | **Row 2's `New` button is now redundant** with "New workflow…" (and `Duplicate` partly with "Create L2 from L1"). | **Remove `New` from row 2; keep `Duplicate` and `Delete`.** Duplicate stays because it is the only way to make a second document at the *same* level (67 §4.2 says that is legal). Two controls doing one job is exactly the redundancy to resolve, not to relocate. Not in the first slice; needs your yes (§12). |

---

## 1. What exists today (facts that shape this spec)

Read from `index.html`:

| Fact | Consequence |
|---|---|
| The identity block is `#pipelineSelect` (+ rename ✎ + `#wfName`), `#levelSelect` (writes `level`), `#processInput` (writes `process`, with a `datalist`). `persist()` (~line 3207) writes `p.name` from `#wfName`; `loadWorkspace()` (~3357) writes the box. | The free-text name box goes away (67 §2.2). `data` must stop reading/writing `#wfName` and derive the name (§3). |
| The pipeline select's option text is `name  · level` (~line 3401). | It is replaced wholesale by the three selectors. |
| Pipeline names are shown in: the select, the verdict bar's "vs. {baseline}" (~5405), the Flow lane chart's row names (~7277), Risks "Other versions" (~7506), the Compare mismatch note (~8124), Compare column heads (~8164) and its "more" line (~8275), the Tools board's step list (`pipelineName`, ~3697), the delete confirmation (~8459), the Duplicate copy name (~8448) and the export file name (~8475). | §3 decides each. |
| Every one of those views except the select, delete, duplicate and export works on `pipelineGroupOf(currentPipeline())`: **one workflow** (today, one `process`). | Project and Workflow are identical across their rows (D5). |
| `pipelineGroupOf` groups by `slug(process)` alone. | **With Project added, the key must be project and process together,** or two projects that each have "Bug fixing" merge into one Compare (67 §3 says `project` is "grouped by `slug()` like `process`" but does not say the group key is the pair). §9. |
| Every stored document today has no `project`. | A "No project" bucket must work from day one (§5.5). |
| The inspector (`#inspector`, "Budget & tooling") already holds per-document facts: Purpose & context, runs, rate, iteration, pickup wait. Its inputs are continuous-typing and call `persist()` only. | The right home for editing a document's identity (D3). |
| Existing patterns: native `confirm()` for destructive actions; `.sheet` modals with Escape/backdrop/Cancel and focus returned to the opener; native `<select>` for every picker. | Reused; no custom listbox (§2.4). |

---

## 2. The three selectors

### 2.1 What they are

Three native `<select>` elements, read top to bottom, each one **navigation** (67 §2). A document is one
Project × Workflow × Level; choosing in the three selectors opens that document. Same in both editions.

```
PROJECT    [ Trial-A            ▾ ]
WORKFLOW   [ New feature          ▾ ]
LEVEL      [ L1 · crawl           ▾ ]
```

| Selector | Entries, in order | Selecting an existing entry |
|---|---|---|
| **Project** | Each distinct project (first-seen order). **"No project"** only while some document has none. Then a separator and **New project…** | Opens that project's last-open document this session; else its first workflow's lowest existing level (L0 if there is one). |
| **Workflow** | The project's workflows (first-seen order). Then, only if needed, its **unsorted** documents (§5.1). Then a separator and **New workflow…** | Opens the **same level** in that workflow if it exists; else its lowest existing level. |
| **Level** | **Always the four levels, L0 to L3, in order.** A level with a document is an entry; a level without one is **"Create L{n} from L{m}"** in its own slot (§5.3). | Opens that document. |

Keeping the level when you change workflow means a reader comparing "New feature · L2" with "Bug fixing · L2" moves
across one selector, not two.

### 2.2 Layout and alignment

One rule set, both editions, every width (D1).

- `.pipeline-identity` is a **grid**: `grid-template-columns: 5rem 13rem; gap: 4px 6px`. Each `.topbar-field`
  becomes `display: contents`, so its label and its box are two grid cells. Labels sit in column 1, boxes in
  column 2, for all three rows: **a shared label column and a shared box left edge by construction.**
- Label: the existing `.topbar-field-label` style. `5rem` holds "Workflow" in .68rem uppercase with its spacing
  (about 73 px of 85 px, by arithmetic).
- Box: a `.topbar-field-box` wrapper (new), `min-width: 0`, containing one `<select>` that fills it
  (`width: 100%`). `13rem` is 221 px; "Improvement idea" and "L0 · baseline" fit with room.
- Select height 30 px (padding 6 px 9 px): the block is 3 × 30 + 2 × 4 = **about 98 px**, which sets the height of
  row 1. Brand, view toggle and cost chip stay vertically centred beside it.
- **At 390 px** the block is 311 px wide (85 + 6 + 221) in a 350 px container: it fits with 39 px to spare, on its
  own line under the brand and toggle. Same grid, no variant. (Mockup sections 2 and 9.)
- A long value (a typed workflow name) is cut by the select's own ellipsis; the full text is the select's `title`.
  I did not shrink the box to fit it (a value-bearing control stays legible).
- The cost: row 1 is about 36 px taller than today's two-line wrap, offline and online alike. If that is too much,
  the lever is moving the cost chip or the view toggle into row 2, a separate topbar decision (Q6).

### 2.3 States

| State | Treatment |
|---|---|
| Rest, hover, focus | The existing `.level-select` look, hover and `select:focus-visible` outline. Nothing new. |
| Single entry | A select with one real entry still opens (it shows the "New …" and "Create …" entries). It is never disabled. |
| Empty value (§5) | Shown in `--text-dim`: "No project", "no level". |
| `title` | Project: "The client, team or product these workflows belong to". Workflow: "One real-world process. Its levels are separate versions of it". Level: "How automated this workflow is. L0 is how it runs today; L1 to L3 automate more." |

### 2.4 Action entries inside a native select

"New project…", "New workflow…" and "Create L3 from L2" are `<option>`s that act: choosing one runs the action and
the select **returns to the open document's value** (so a cancelled action leaves nothing wrong on screen). They are
text-only because a native list cannot hold an icon. Distinguishing them: they sit after a separator (`New …`) or in
their level's slot with a leading verb (`Create …`), and the `…` marks that something follows. I considered a
custom listbox (so an action could carry the padlock) and rejected it for crawl: a custom listbox is the largest
accessibility risk in the file and the native one is free (Q4).

### 2.5 Node editing and focus

The selectors are discrete controls. Changing one calls `switchPipeline(id)` and re-renders the current view, the
same path the pipeline select used. It never fires from a continuous-typing input, and nothing here calls
`renderNodes()` on a keystroke. A select's `change` can fire on Arrow keys in some browsers; that was already true
of the pipeline select.

---

## 3. Derived labels

A document has **no editable name**. Its labels are derived from `project`, `process` (the UI's "Workflow") and
`level`. Wire names do not change (67 §3).

| Form | Rule | Example |
|---|---|---|
| Level label | `L{n} · {word}`, from `LEVELS` (0 baseline, 1 crawl, 2 walk, 3 run) | `L1 · crawl` |
| Level label, short | `L{n}` | `L1` |
| Context line | `{Project} › {Workflow}` | `Trial-A › New feature` |
| **Long form** | `{Project} › {Workflow} › L{n}`; drop the first segment when there is no project | `Trial-A › New feature › L1` |
| Short form (67 §2.2) | `{Workflow} · L{n}` | `New feature · L1` |
| Collision suffix | ` (2)`, ` (3)` by store order, only within one workflow and one level | `L1 · crawl (2)` |
| Fallback | A document missing `process` or `level` uses its stored `name`, marked "unsorted" (67 §3, §5.1) | `Old notes · unsorted` |

**Where each appears** (D5; mockup section 10). Each row below was checked against a place the code shows a name today.

| Place | Shows | Why |
|---|---|---|
| The three selectors | Project; Workflow; Level label | They are the navigation. |
| Compare column heads; Flow lane-chart row names; Risks "Other versions"; the Tools board's step list and level filter chips; Compare's mismatch note and "more" line | **Level label** (`L1 · crawl`), with the **context line stated once** per view | One workflow per view; repeating Project › Workflow in every row adds nothing. The context line reuses each view's existing "Process: …" note (I did not open Compare's markup, so whether it has such a note is **unverified**; if not, `data` adds the one line there and I should see it). |
| Verdict bar block 2 | `vs. L0 · baseline` | Same workflow. |
| Small pills (`.analysis-level-pill`, `.lvl-pill`, Tools-board card badges) | **Short level** `L1`, with `title` and screen-reader text `L1 · crawl` | No room; the selector and the view's heads teach the pairing. |
| **Tab title** (`document.title`) | Long form: `Trial-A › New feature › L1 — Gate & Ledger` | Stands alone. |
| **Export file name** | Long form slugged: `trial-a-new-feature-l1.json` | Stands alone. |
| **Delete confirmation** | `Delete “Trial-A › New feature › L1”? This can't be undone.` | A sentence with no context. |
| **The document's own `name`** (Export / Copy) | Long form (67 §3) | Readable with no UI. |
| **Re-analyse and risk-review prompt headers** | Long form | Read by a model with no UI. |
| Duplicate's new document | Same triple; collision suffix applies | There is no name to append " copy" to any more. |
| The short form `New feature · L1` | **Nowhere in this slice** | It is for a Compare that spans workflows (67 Q2). Do not render it now. |

---

## 4. Levels: L0 to L3, display copy

Meanings are unchanged (decision 41); only the labels change. Wire values stay `baseline | crawl | walk | run`.

| Option text | Wire | One line (option `title`; the Level select's help) |
|---|---|---|
| `L0 · baseline` | `baseline` | How the workflow runs today. The other levels are measured against it. |
| `L1 · crawl` | `crawl` | Agents join in and a person approves their work. No step is removed. |
| `L2 · walk` | `walk` | Fewer approvals. Steps may be removed or merged. |
| `L3 · run` | `run` | Only the approvals that must stay with a person remain. |

The lines are my paraphrase of decision 41's table; **Kimmo checks the wording.**

**When to say which:**

- **"L0 · baseline" (full)** wherever a level label stands on its own or heads a column: the selector, Compare
  heads, lane-chart rows, Risks variant lines, filter chips, the verdict bar. The word is what tells a first-time
  reader what L2 is.
- **"L0" (short)** only where a neighbour already teaches the pairing and the space is a pill. Its `title` and
  screen-reader text carry the full label.
- "1, 2, 3" without the L: never. A bare digit next to "Runs per month" or a step count reads as a quantity.
- **"baseline" is never used alone any more** in the UI (it stays the wire word and the word inside "L0 · baseline").
  Where the words "the baseline" name a role in a sentence ("N% cheaper than the baseline"), that sentence stays.
- The model-facing text (`DOC_LEGEND.level`, the in-file readme) adds the L0 to L3 labels beside the wire words, as
  67 §3 says.

---

## 5. Edge cases (67 §4)

Mockup section 4 draws each.

### 5.1 A document with no `process` or no `level`

It must stay reachable.

- **No `process` (unsorted).** It lists in its project's Workflow list, after the project's real workflows and a
  separator, **by its stored name with " · unsorted"**: `Old notes · unsorted`. Choosing it opens it. Its Workflow box
  then reads that text; its Level box shows its own level, or **"no level"** in `--text-dim`. It has no "Create …"
  actions (they copy within a workflow, and it has none). It is fixed by setting a Workflow in the inspector block
  (§6): the field is empty, with the hint "Give it a workflow to file it with the others".
- **Has a `process`, no `level`.** It belongs to its workflow, which therefore lists it: the Level list gains one
  extra entry, **"no level"**, after L3. Choosing a real level in the inspector block files it.
- **Neither.** Unsorted, as above, Level "no level".
- **No project** is not unsorted. See 5.5.
- No warning, no badge elsewhere: "unsorted" is a label, not a state to nag about.

### 5.2 Two documents at one Project × Workflow × Level

Legal today; stays legal. Both are listed in the Level list; the later (store order) takes the suffix: `L1 · crawl`
and `L1 · crawl (2)`. A level that has a document never offers "Create". Compare's existing note about two members
sharing a level stays unchanged. Duplicate (D6) is how a second one is made.

### 5.3 A level that does not exist yet

Shown in its slot as **"Create L{n} from L{m}"**, where m is the **nearest lower level that has a document**.
Choosing it:

1. copies that document (nodes, connections, subscriptions, rate, runs, iteration, purpose, pickup wait),
2. sets the copy's level to n and keeps its project and workflow,
3. opens it, in the current view, with no confirmation (nothing is lost; the source is untouched),
4. does not rename anything (names are derived).

Examples (mockup): New feature has L0 to L2, so L3 reads "Create L3 from L2". Bug fixing has only L0, so L1, L2
and L3 each read "Create L{n} from L0" (L2 copies L0, not a non-existent L1). **A missing L0** reads "Create L0
(blank)" and starts empty, because copying a more-automated design as "how it runs today" would be a false
baseline (Q3). This replaces "duplicate, then change the level field".

### 5.4 Changing a document's project, workflow or level

Rare, so not in the topbar. It happens in the inspector block (§6). Moving a document so that its triple
collides with another is allowed (5.2).

### 5.5 No project

Every document stored before this change has none. The Project selector shows **"No project"** while any
document lacks a project (in `--text-dim`), and drops it when none does. Such documents behave exactly like any
other: they have Workflows and Levels under "No project". The long form omits the first segment
(`New feature › L1`). "New project…" is still the last entry, and setting a project in the inspector moves the
document out of the bucket.

### 5.6 New project / new workflow

Last entry of the Project and Workflow selectors, § 7.

---

## 6. Where the open document's three values are edited

**A "Where this sits" block at the top of the existing inspector,** above "Purpose & context". No new panel, no new
sheet, no settings page.

```
WHERE THIS SITS
PROJECT    [ Trial-A              ]   text input + datalist of existing projects
WORKFLOW   [ New feature            ]   text input + datalist of workflows in that project
LEVEL      [ L1 · crawl           ▾ ]   select: not set · L0 · baseline … L3 · run
Changing these moves this document to another place in the selectors above.
```

- Same grid as the topbar (label 5rem, then the box), so the two align with each other in spirit.
- Project and Workflow are **continuous-typing** inputs: they write `p.project` / `p.process` and call `persist()` on
  every keystroke, exactly as `#processInput` does today. **They never call `renderNodes()` or
  `renderInspector()`** (the block must not be rebuilt while it holds focus). The topbar selectors, the group and
  Compare refresh on `change` (blur or Enter), not per keystroke, so the lists do not flicker through half-typed
  names. Empty means the key is deleted, not stored as `""`.
- Level is a discrete select (`change` → write, `persist()`, refresh the selectors).
- Names are not editable anywhere. A document with a stored `name` and a missing process or level shows that name as
  its label until it is filed (§5.1); the stored name is not editable in the UI either.
- **Offline:** editable. **Online:** the three fields are `readonly` and the block's title carries the padlock;
  Click, Enter or Space on a field opens the invite ("Editing where this sits is switched off here."). Tab and arrows
  do nothing; **typing never opens the modal.** `aria-label`: "Project, editing is switched off in this preview".
- The inspector can be collapsed (`btnToggleInspector`). That is acceptable: moving a document is rare, and
  navigating never needs it. (Alternative I rejected: a ✎ button next to the selectors opening a sheet. It adds a
  control to the already tall topbar for something done once in a while; Q5.)

---

## 7. New project… and New workflow…

Choosing the entry opens `#newDocSheet`, a `.sheet.sheet-narrow` in the house pattern (Escape, backdrop and Cancel
close it; focus goes to the first field; on close focus returns to the selector it came from).

| Mode | Title | Fields | Creates |
|---|---|---|---|
| New project | **New project** | **Project** (required), **First workflow** (required) | An empty document: that project, that workflow, **L0 · baseline** |
| New workflow | **New workflow in {Project}** | **Workflow** (required) | An empty document: the current project, that workflow, **L0 · baseline** |

- Sub-line: **"Starts as an empty L0 · baseline. You can add L1 to L3 from it later."** A blank document begins as
  the description of how the work runs today.
- Buttons: **Cancel**, and a primary **Create** (disabled-free: it validates on press).
- Validation, one inline `.sheet-msg` line in `--bad`, focus stays on the field: an empty name ("Give it a name.");
  a name that matches an existing one, **ignoring case and spacing** (`slug()`), in that scope ("A workflow named
  “Bug fixing” already exists in Trial-A."; "A project named “Trial-A” already exists."). No document is
  created on error.
- Enter submits. The new document opens in the current view.
- No `prompt()`: the app has none, and a project needs two names.
- Online: the entries read **"New project… (switched off)"** / **"New workflow… (switched off)"**; choosing one
  opens the invite and the select returns to its value. The sheet is unreachable.

---

## 8. Online edition (decision 66, 67 §5)

### 8.1 What a visitor sees

The same three selectors, no special case. The seed is one project, one workflow, three levels:
**Example team › Sprint delivery › L0 · baseline / L1 · crawl / L2 · walk** (67 Q1: names are Kimmo's call).
Level navigates in both editions. The Level list shows `Create L3 from L2 (switched off)`; the Project and Workflow
lists end with `New project… (switched off)` and `New workflow… (switched off)`. Choosing one opens the invite, whose
first line names it (§10); the select returns to its value.

**Text instead of a padlock, in a native list.** ux/30's padlock is an SVG; a native `<option>` cannot hold one. The
suffix "(switched off)" carries the same message, and ux/30's rule (the word "locked" is never shown) still holds.

### 8.2 Feature ids (66 §3.1 scheme), replacing ux/30 §4a.2

| Feature id | Covers | Dev | Online |
|---|---|---|---|
| `pipelines` | Choosing an existing project, workflow or level entry (the three selectors' navigation) | on | **on** (66 §4.1) |
| `project-new` | "New project…" entry and `#newDocSheet` in that mode | on | **locked** |
| `workflow-new` | "New workflow…" entry and `#newDocSheet` in that mode | on | **locked** |
| `level-create` | "Create L{n} from L{m}" entries | on | **locked** |
| `doc-identity-edit` | The "Where this sits" fields in the inspector | on | **locked** (read-only fields) |
| `pipeline-new` | Row 2's `Duplicate` and `Delete` (and `New`, until D6 removes it) | on | **locked** (ux/30 §2.4, unchanged) |

All locked entries call `guardFeature(id, openerEl, name)` first (ux/30 §2.5) and open the shared invite. Names for
the modal's first line: "New project", "New workflow", "Creating L{n}", "Editing where this sits". **Retired:**
`process-field`, `workflow-select`, `workflow-fixed-title`, `level-edit`, `level-switch`, and `EDITION.workflowTitle`.
A new entry added later without an id reads as locked (66 §3.1), which is the safe default.

### 8.3 Trial-A never ships

Client material (66 §3.4, 66 §4.5). Besides the seeds being generic, **`scripts/build-online.mjs` should fail the
build if the output contains "Trial-A" (any case, any spacing)**. One regular expression over the generated file;
it catches a stray comment, a datalist, a placeholder or a default string. This doc's offline examples and the
offline half of the mockup are design material and never deploy. Placeholders in inputs must not be client names
either: the new-project sheet uses "e.g. Customer support", not "e.g. Trial-A" — note the mockup's offline
sheet uses Trial-A in a placeholder, which is **offline only**; the shipped placeholder is generic in both
editions so the check above cannot trip.

### 8.4 Reset example (ux/30 §5)

Selects Example team › Sprint delivery › L0, rebuilds the selectors, and the rest is unchanged.

---

## 9. Grouping and Compare (a note for `data`)

- The group key is **`slug(project)` + `slug(process)` together** (an absent project is the empty string). Without
  this, "Bug fixing" in two projects becomes one Compare.
- Compare stays "versions of one workflow" (67 Q2, proposed): its group is the open document's Project × Workflow.
  Its column order stays baseline, crawl, walk, run; its heads become the level labels.
- `isBaseline(p)` and `referenceBaselineOf()` are untouched (still `level` alone): the exactly-one-baseline rule
  now applies per Project × Workflow.
- The Tools board and Flow lane chart use the same group, so they follow automatically.

---

## 10. Copy catalogue

| Where | Text |
|---|---|
| Selector labels | `Project` · `Workflow` · `Level` |
| Level options | `L0 · baseline` · `L1 · crawl` · `L2 · walk` · `L3 · run` |
| Level, none | `no level` |
| Project, none | `No project` |
| Workflow, unsorted | `{stored name} · unsorted` |
| Create entry | `Create L{n} from L{m}` · `Create L0 (blank)` |
| New entries | `New project…` · `New workflow…` |
| Online suffix on the three above | ` (switched off)` |
| Select `title`s | see §2.3 |
| Level help / option `title`s | see §4 |
| Inspector block title | `Where this sits` |
| Inspector hint | `Changing these moves this document to another place in the selectors above.` |
| Inspector, unfiled hint | `Give it a workflow to file it with the others.` |
| Inspector read-only `aria-label` (online) | `{Field}, editing is switched off in this preview` |
| New project sheet | title `New project` · fields `Project`, `First workflow` · placeholders `e.g. Customer support`, `e.g. New feature` |
| New workflow sheet | title `New workflow in {Project}` · field `Workflow` · placeholder `e.g. Bug fixing` |
| Sheet sub-line | `Starts as an empty L0 · baseline. You can add L1 to L3 from it later.` |
| Sheet buttons | `Cancel` · `Create` |
| Errors | `Give it a name.` · `A workflow named “{name}” already exists in {Project}.` · `A project named “{name}” already exists.` |
| Invite first line (online) | `New project is switched off here.` · `New workflow is switched off here.` · `Creating L3 is switched off here.` · `Editing where this sits is switched off here.` |
| Delete confirmation | `Delete “{Project} › {Workflow} › L{n}”? This can't be undone.` |
| Tab title | `{long form} — Gate & Ledger` (online: `… (preview)`) |

---

## 11. Design-system notes

Reuse as is: `.level-select` (the select look; it is already the style for the Level and Process fields),
`.topbar-field`, `.topbar-field-label`, `.sheet*`, `.sheet-msg`, `.lock-mark`, the inspector's rows and labels.
No new token, no animation.

This **replaces** ux/30's rev. 2 block (`.pipeline-identity` flex row, equal-width fields) and **removes**
`#wfName`, `#btnRenamePipeline`, `#pipelineField.is-renaming`, `.wf-name`, `.pipeline-select`'s width rules and
`.process-input`'s width from the topbar.

```css
/* ux/31: the three selectors as a two-column form grid */
.pipeline-identity{ display:grid; grid-template-columns:5rem 13rem; gap:4px 6px; align-items:center; flex:0 0 auto; }
.topbar-field{ display:contents; }
.topbar-field-label{ /* existing size, case, spacing, nowrap */ }
.topbar-field-box{ min-width:0; display:flex; align-items:center; gap:6px; }
.topbar-field-box > select{ flex:1 1 0; min-width:0; width:100%; padding:6px 9px; }
.pipeline-identity .is-empty{ color:var(--text-dim); }
```

The "Where this sits" block reuses `.purpose-row`-style rows with the same `5rem` label column:

```css
.insp-row{ display:grid; grid-template-columns:5rem 1fr; gap:6px; align-items:center; margin-bottom:6px; }
```

`.sheet-narrow` (ux/30 §9) is reused by `#newDocSheet`.

---

## 12. Code seams, slices

Contracts; `data` decides the shape.

- `project`: optional top-level string, written only when non-empty, before `process`; validation per 67 §3.
- `groupKeyOf(p)`: `slug(project) + "|" + slug(process)`; `pipelineGroupOf` uses it (§9).
- `labelOf(p, form)` for the forms in §3, and `uniqueLevelSuffix(p, group)`; `persist()` stops reading `#wfName`,
  `loadWorkspace()` stops writing it, and `pipelineDoc()` writes the long form as `name` (67 §3: a stored `name` is
  the label only when process or level is missing).
- `renderIdentity()` builds the three selects (replacing the code that fills `#pipelineSelect`) and runs where that
  ran: load, switch, create, delete, reset, and on `change` of the inspector block.
- `createLevelFrom(sourceId, level)`, `createBlank(project, workflow)`, `#newDocSheet`.
- `guardFeature` calls for the ids in §8.2 (ux/30 §2.5).
- **Node editing:** the topbar selectors are discrete. The inspector block's Project and Workflow inputs are
  continuous-typing: `input` writes state and `persist()` only, never `renderNodes()`/`renderInspector()`; the
  selectors refresh on `change`. `data` must not rebuild the block while a field in it has focus.
- Read-only on figures: nothing here changes a cost, a count or a validation rule except the one additive `project`
  field.

**Slice 1 (smallest shippable): the labels and the grid.** Three selectors with Project (even if every document is
"No project"), derived labels and the L0 to L3 display, the aligned grid, `#wfName` removed, grouping keyed on the pair.
Needs no new document creation.
**Slice 2:** "Create L{n} from L{m}", then the inspector "Where this sits" block (so a document can be filed).
**Slice 3:** "New project…" / "New workflow…" and `#newDocSheet`.
**Slice 4 (needs Kimmo's yes on D6):** remove row 2's `New`.
**Online:** the locking of the entries in §8.2 rides on slices 2 and 3; the seeds change with decision 66's seed work.

---

## 13. Acceptance checks (hand-derived; run them, I did not)

1. The three selectors open the right document for every Project × Workflow × Level in the store; changing Workflow
   keeps the level when it exists.
2. A store of old documents (no `project`) shows "No project" and works; setting a project moves the document out.
3. **Alignment (measure):** at container widths 350, 400 and 700 px, in both editions, the three labels' left edges
   are equal and the three boxes' left edges are equal, within 1 px; "Workflow" is not clipped in its 5rem column; no
   horizontal scroll in the block at a 390 px viewport.
4. A document with no `process`, one with no `level`, and one with neither are each reachable from the selectors and
   show the labels in §5.1.
5. Two documents at one level show `L1 · crawl` and `L1 · crawl (2)`; neither offers "Create L1".
6. "Create L3 from L2" copies L2, sets level `walk`→`run`, keeps project and workflow, opens it, leaves L2 untouched.
   Bug fixing with only L0 offers L1, L2, L3 each "from L0".
7. Two projects each with a "Bug fixing" produce two separate Compare groups.
8. Editing the inspector block: typing in Workflow does not lose focus and does not re-render the block; on blur the
   selectors update; clearing a field deletes the key (never `""`).
9. New project / New workflow: an existing name (any case, spacing) is refused with the inline message and creates
   nothing; success opens an empty L0.
10. Export file name, tab title, delete confirmation and exported `name` use the long form; Compare and the Tools
    board show level labels and one context line.
11. **Online:** the entries in §8.2 show "(switched off)", open the invite on choosing, and the select returns to its
    value; the inspector fields are `readonly` and open the invite on click/Enter/Space but never on typing; the
    built file contains no "Trial-A" in any case or spacing (the build fails otherwise).
12. Dev edition: no padlocks, no "(switched off)" text; everything above works with `featureState()` all `on`.

---

## 14. Disagreements with 67, and open questions

Disagreements (I did not change 67):

1. **67 §2.2: long form in Compare and the Tools board's step list.** Both are scoped to one workflow, so I show the
   level label there and state Project › Workflow once (D5). The long form stays where a name stands alone.
2. **67 §2.1: "L0 alone in the selector."** I use "L0 · baseline" there (D2).
3. **67 §3: the group key.** "Grouped by `slug()` like `process`" is ambiguous. It has to be the pair, or projects
   merge (§9).
4. **Redundant `New` in row 2** (D6): not raised in 67.

Open questions for Kimmo:

1. `Example team` / `Sprint delivery` as the online names (67 Q1). Everything here uses them.
2. Compare across workflows in a project (67 Q2). Proposed unchanged. If it ever spans workflows, the short form
   `{Workflow} · L{n}` gets its first visible use.
3. **A missing L0.** I propose "Create L0 (blank)" because copying a more-automated design as the baseline would be
   false. 67 §4.3 says "copies the nearest lower level", which has no answer for L0.
4. **Action entries are plain text in a native list** (so online they say "(switched off)" instead of showing a
   padlock). A custom listbox could show the padlock but is a large accessibility build. I recommend the native one.
5. **Inspector vs a ✎ button for editing a document's three values.** I chose the inspector (no new control in a tall
   topbar). Cost: it can be collapsed, and it is only on the Canvas view.
6. **Topbar height.** Three stacked selectors make row 1 about 36 px taller than today's wrap. If that hurts, the
   fix is moving something else out of row 1, which is a separate decision.
7. **The L0 to L3 one-liners** (§4) are my paraphrase of decision 41. Please correct the wording.
8. Online `Duplicate` and `Delete` stay locked (ux/30 D5). With "Create L3 from L2" locked too, a visitor can only
   edit the three seeded documents. Reset example is their safety net.

---

## 15. Grounding, and what I could and could not verify

No web search this revision: the design reuses patterns already in the file (native selects, the inspector's rows,
the `.sheet` modal, `confirm()`), and I did not look at how other tools label a project / workflow / level hierarchy
or an action inside a select. Treat the choices as my design reasoning from the codebase, not as a checked convention.

Not verified: that every place listed in §1 is the complete set of places a pipeline name is shown (found by
searching for `name ||` patterns, not by exercising each view); whether Compare and the Flow chart already have a
one-line "Process: …" note to reuse; and every pixel figure (label 73 px, box 221 px, block 98 px, block 311 px
at 390), which comes from font sizes and the CSS values I read.
