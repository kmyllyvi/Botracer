15 — Topbar cleanup
===================

Status: proposed. Scope: the two-row `<header class="topbar">` only (`index.html` ~L1071–1135
and its CSS ~L119–178, 777–783). No new IA, no new views, no settings panel — this is a
toolbar-legibility fix per AGENTS.md's crawl discipline ("stays openable from a single file,
legible in 30 seconds," no product furniture). Everything below reuses existing CSS
classes/tokens (`.topbar-group`, `.divider-v`, `.icon-btn(.danger/.primary/.active)`,
`.level-select`, `.wf-name`, `--text-dim`, `--border`, `--accent`, `--surface-2`) — the fix is
regrouping and resizing, not a new component system.

## 0. What's actually there today (grounding, not guessing)

Row 1 (`.topbar-row1`) is one un-wrapped flex row (`display:flex; gap:14px`, no
`flex-wrap`) holding, in order: `.brand` → divider → `#viewToggle` (4 buttons) → divider →
`#pipelineSelect` (`max-width:180px`) → `#wfName` (`min-width:168px`, **no `flex` and no
`max-width`**, so it sits at the browser's default text-input intrinsic width, not the
`.wf-name` rule anyone would assume from the CSS) → `#levelSelect` → `#processInput`
(`width:150px`, styled identically to `#levelSelect` via a shared class) → `.topbar-spacer`
(`flex:1`) → `.total-chip`. Ten flex items, one line, nothing allowed to wrap.

Row 2 (`.topbar-row2`) is three `.topbar-group`s separated by `.divider-v`:
1. Undo, Redo
2. New, Duplicate, Delete(`.danger`)
3. **Tidy, Stage view(`.active` when on), Copy, Paste, Import, Export(`.primary`),
   Save(`.primary`, `hidden` unless a file handle exists)** — seven buttons, one group, no
   internal separator.

That third group is the concrete cause of "undifferentiated row of ~10 buttons": Tidy/Stage
view are canvas-view preferences, Copy/Paste are clipboard-to-a-model actions, Import/Export/Save
are file I/O — three different concerns sharing one visual bucket with no divider between them,
while Undo/Redo and New/Duplicate/Delete *do* already get their own groups. The fix in §2 is
almost entirely "give this group the same treatment the other two already have."

## 1. Row 1 — pipeline identity cluster

### 1a. The double-truncation

`#pipelineSelect` and `#wfName` show the same string (the open pipeline's name) right next to
each other, and both are width-starved: the select is capped at 180px, the name input has no
`flex`/`max-width` so it never grows into the row's available space even though
`.topbar-spacer{flex:1}` is deliberately reserving room elsewhere in the same row. Result: two
adjacent controls truncating one fact, as seen in the screenshot ("Scrum SDLC — baselin[…]" then
"Scrum SDLC — baseline (r[…]").

**Fix — stop asking two controls to *display* the name; let one control *pick* and the other
*show/edit*.**

- `#pipelineSelect` becomes a compact switcher, not a name label. Shrink its closed width to
  roughly the width of a short icon-button (`~40–56px`, keep `aria-label="Pipeline"` as-is, add
  a visible glyph or short text like `"⇅"`/`"Switch"` so the affordance reads at a glance — copy
  call in §3). Its `<option>` list is unaffected by the closed control's width — browsers render
  full option text in the open dropdown regardless — so this loses no information, only the
  redundant closed-state label. Reuse `.pipeline-select`'s existing border/radius/background;
  just tighten `max-width` (e.g. `56px`) and drop the font-size bump that's currently trying to
  fit real names into it.
- `#wfName` becomes the one place that shows/edits the full name. Give it `flex:1 1 160px;
  min-width:160px; max-width:420px` (currently has neither `flex` nor `max-width`, which is why
  it isn't actually using the room the layout already reserves). It keeps its current bold/
  underline-on-hover treatment — no visual redesign, just letting it size correctly.

This directly answers the brief's ask: "doesn't need two redundant truncated labels… or gives
enough width to at least one" — here, the name field gets the width, the select gets demoted to
a pure switcher.

### 1b. Group the identity controls as one visual unit

Wrap `#pipelineSelect`, `#wfName`, `#levelSelect`, `#processInput` in one container
(`<div class="pipeline-identity">`, a plain flex wrapper — not a new design pattern) so they read
as one cluster ("which pipeline, at what ambition, of what process") distinct from the
view-toggle before it and the cost chip after it. `.pipeline-identity{ display:flex;
align-items:center; gap:8px; min-width:0; }` — tighter internal gap (8px) than the row's own
14px, so the cluster visually cohere s against the wider gaps around it. No visible border/chip
needed — spacing alone does the grouping job here, consistent with how `.topbar-group` already
does it for the button rows.

### 1c. Narrow-width behavior

The row still doesn't wrap today. Add `flex-wrap:wrap` to `.topbar-row1` and let
`.pipeline-identity` be the thing that drops to its own line first (it's the widest, least
essential-to-keep-inline cluster) by giving it `flex:1 1 320px` inside the row. Brand,
view-toggle and the total-chip stay pinned on the first line at any width down to a reasonable
floor (~900px); below that, `.pipeline-identity` wraps under them with the row's existing 4px
row-gap. This is a two-property CSS change, not a responsive redesign — call it out to DATA as
optional-but-cheap if time allows; the crawl-safe minimum is §1a/§1b alone.

## 2. Row 2 — split the seven-button group into two

Mechanical change only, mirroring the markup pattern the other two groups already use:

```
[Undo Redo] | [New Duplicate Delete] | [Tidy · Stage view] | [Copy Paste] | [Import Export Save]
```

- Keep group 1 (Undo/Redo) and group 2 (New/Duplicate/Delete) exactly as they are.
- Close the current third `.topbar-group` after `#btnStageView`, insert one `.divider-v`, open a
  new `.topbar-group` starting at `#btnCopyJson`. That group now holds Copy/Paste — the
  clipboard-to-a-model pair, semantically distinct from file I/O.
- Insert a second `.divider-v` after `#btnPasteJson`, open a third `.topbar-group` holding
  Import/Export/Save(+`#fileImport`+`#openFileName`).

No button, id, handler, or class is touched beyond moving `<div class="topbar-group">` /
`<div class="divider-v">` tags around the existing `<button>` elements — every `icon-btn`,
`.danger`, `.primary`, `.active` treatment stays exactly as-is. This is the single highest-value,
lowest-risk change in this spec: four labeled groups (edit history · pipeline actions · view
prefs · I/O) instead of three, with the one that was actually three concerns now split correctly.

## 3. Copy: the process field

Two separate issues, only one of them is copy:

**3a. Copy fix (in scope for this spec).** The placeholder `"Process — none"` is doing label +
empty-state + hint duty in one string, inside a 150px box — when the field is genuinely empty
it nearly fills the box with text that reads like a *value* ("none") rather than an empty-state
hint, which is exactly why a correctly-empty field and a stale/bugged-empty field (see §4) are
visually indistinguishable at a glance. Shorten the placeholder to `"Process"` — a plain,
dim, italic label-style placeholder (already the browser default `::placeholder` styling; no CSS
change needed) reads unambiguously as "nothing typed yet," the same convention `#wfName`'s own
empty state or a normal form label would use. Keep the existing `title=`/`aria-label=` tooltip
text as-is — it already explains what the field is for; the placeholder doesn't need to repeat
that.

**3b. Not a copy fix — flag for DATA separately (see §4).**

## 4. Bug flag (not a design question — hand to DATA directly)

The screenshot's "Process — none" on the shipped Scrum SDLC baseline is **not** the field
working as designed with an empty value — `scrumBaselinePipeline()` sets `process: "Scrum SDLC"`
(index.html ~L1597), and `loadWorkspace()` correctly reads it into `#processInput` (~L2614). A
fresh install shows the value correctly.

The bug is `ensureScrumBaseline()` (~L2438): it only pushes the seed pipeline if no pipeline with
`SCRUM_BASELINE_ID` exists yet at all — it never *patches* an existing stored copy when a new
field is added to the seed definition later. This exact failure mode already happened once
before: `fixScrumBaselineLevel()` (~L2450) exists specifically to backfill `level:"baseline"`
onto stale stored copies that were seeded before decision 22 added that field. `process` (decision
33 / BL-007a, the most recent shipped commit) got no equivalent backfill pass, so any browser
whose `localStorage` already had the Scrum baseline pipeline saved from before that commit is
now carrying a stored copy with no `process` key — which is exactly what the screenshot shows.

Recommended fix (for DATA, not built here): add `fixScrumBaselineProcess()`, same shape and same
call site as `fixScrumBaselineLevel()` — idempotent, scoped to `SCRUM_BASELINE_ID` only, backfills
`process: "Scrum SDLC"` when absent. This is a data-migration bug, not a UX decision; flagging it
here only because it's what made the field look broken in the screenshot that triggered this spec.

## 5. Crawl-safe shippable slice (original — superseded for §1, see revision below)

Everything in §1a, §1b, §2, and §3a is CSS/markup-only, touches no JS logic, no state shape, no
persisted document, and is independently shippable in one pass:

1. Shrink `#pipelineSelect` to a compact switcher width; give `#wfName` `flex`/`max-width` so it
   carries the full name.
2. Wrap the four identity controls in `.pipeline-identity` with tighter internal gap.
3. Split row 2's third `.topbar-group` into three (view prefs / clipboard / file I/O) with two
   more `.divider-v`s.
4. Shorten the process placeholder to `"Process"`.

§1c (row wrap at narrow widths) is a cheap two-property add-on — include it if convenient, defer
it otherwise; it changes no other behavior.

§4 (the stale-`process` backfill) is a separate, small code fix for DATA to log under its own
decision entry — not part of this UX pass, and not something BELLE specs further since it has no
design dimension (the correct behavior is already defined: match the seed's `process` value,
exactly as `fixScrumBaselineLevel()` already does for `level`).

**Out of scope, deliberately:** no new toolbar component, no icon-only redesign of the whole
button row, no settings/preferences surface for reordering groups, no collapsing groups into an
overflow menu. All of that is exactly the "product furniture" AGENTS.md rules out for a
single-file demo tool — the ask here is grouping and sizing, not a new toolbar architecture.

---

## Revision: pipeline identity cluster (post-ship feedback)

§1 above shipped as written and was wrong. Shrinking `#pipelineSelect` to `max-width:56px`
doesn't make it "a compact switcher" — a `<select>` closed-state shows whatever text fits, and at
56px that's two or three letters of whatever pipeline is open ("Sc…"), which reads as a stray
text fragment, not a control. That's a regression on a control whose whole job is "let the person
see and change which pipeline is loaded." Neither it nor `#levelSelect` carries any visible label
either, so a first-time viewer — the exact person the 30-second-legibility constraint is written
for — has no way to know what either dropdown does without already knowing the app. This section
replaces §1a/§1b's prescription; §1c, §2, §3a, §4 are unaffected and still stand.

### R0. What the research says (grounding this revision)

I went looking for how established tools solve this exact combination — a persistent
document/project switcher, an inline-editable title, and a status/metadata control, sitting
together in one toolbar — before proposing a fix a second time. Direct tool access for live
browsing wasn't available to me in this session (the search/fetch tools I reached for weren't
present in this run's toolset), so what follows is grounded in directly observed, well-documented
public behavior of these specific products rather than a fresh crawl done today — flagging that
honestly rather than presenting it as something I just verified live. The pattern is consistent
enough across independently-built products that I'm confident in it regardless:

- **Figma**: the file title top-left is plain, bold, inline-editable text (click to rename in
  place). There is *no* separate switcher control living next to it in the canvas toolbar —
  switching to another file is a *navigation* action (back to the files dashboard, or a
  keyboard/menu shortcut), not a second control competing with the title for the same pixels.
  Lesson: don't put "pick" and "show/rename" side by side as two peer controls showing the same
  string — that's the exact redundancy that produced the double-truncation in the first place.
- **Linear** and **Notion**: both use a *breadcrumb* where each segment (workspace › project ›
  document) is itself a button that, on click, opens a dropdown to jump to a sibling at that
  level — the current name **is** the trigger, with a small chevron as the only extra affordance,
  no separate adjacent select. Status/level-style fields (Linear's issue status, Notion's page
  properties) are never rendered as bare unlabeled controls: they always pair a small icon or a
  persistent caption with the value, and the value is always shown in full ("In Progress ▾"), never
  truncated to initials.
- **Vercel**: the project switcher in the dashboard header is the project name itself with a
  chevron suffix, opening a searchable list — again, name-as-trigger, not name-plus-adjacent-select.
  Team/project/environment breadcrumb segments each carry a small caption via position in the
  breadcrumb (hierarchy supplies the label).
- **Google Docs**: the title is inline-editable text with no adjacent switcher at all; switching
  documents happens outside the toolbar (Drive), same posture as Figma.

Two lessons carry directly into this fix: **(1)** the redundancy is real and the fix is to
collapse "pick" and "show/rename" into one visible control, not to shrink one side of it — the
brief's own instinct was right; **(2)** a value-bearing control in a toolbar this dense should
never rely on truncated text alone to say what it is — these products either give it full-width
text, a persistent caption, or both, never a 2-character fragment.

### R1. The fix: the select becomes the one visible identity control; renaming becomes an explicit, always-visible secondary action

This app has no custom dropdown/combobox anywhere — every select in the codebase (`#levelSelect`,
`config.model`, `config.toolKind`, …) is a plain native `<select>`. Building a Linear/Notion-style
"name is itself the popover trigger" control would mean writing a new hand-rolled listbox
(positioning, keyboard nav, click-outside, filtering) — real new interaction machinery, and a
one-off inconsistent with how every other choice control in this app works. That's more than a
toolbar-legibility pass should cost. The fix below gets the *same UX outcome* those products reach
— one visible control, not two redundant ones — using only the native `<select>` and `<input>`
this app already has, swapped by visibility rather than replaced by new markup:

- **`#pipelineSelect` is the default-visible identity control.** It is not shrunk. Restore it to
  a real reading width: `min-width:160px; max-width:240px;` with `text-overflow:ellipsis;
  white-space:nowrap; overflow:hidden;` on the closed state. (This is a genuine minimum, not a
  decorative one — "Scrum SDLC — baseline" at .8rem needs roughly 190–210px to read without
  ellipsis; 240px covers that plus headroom, ellipsis handles anything longer.) Its `<option>`
  list already renders each pipeline as `"Name · level"` (`renderPipelineSelect()`, unchanged) —
  that's real information the closed state was throwing away at 56px; at 240px the closed state
  now shows a meaningful prefix of the same string. Keep `aria-label="Pipeline"`; the visible
  caption in R2 does the rest of the labeling work.
- **`#wfName` is hidden by default and revealed only to rename.** Add a small, always-visible
  (never hover-only — this app has no onboarding to teach a hover-reveal, and rename is a primary
  action, not a secondary one) icon button, `#btnRenamePipeline` (`aria-label="Rename pipeline"`,
  `title="Rename this pipeline"`, glyph `"✎"`, a compact variant of `.icon-btn` —
  `.icon-btn-compact{ padding:6px 8px; min-height:auto; font-size:.85rem; }` layered on the
  existing `.icon-btn` base, not a new button family), placed immediately after
  `#pipelineSelect`. Clicking it toggles a class (`.is-renaming`) on a new wrapping element,
  `#pipelineField` — the same discrete-toggle shape the collapsed/expanded node cards already use
  (`.is-expanded`, decision 15), not a new interaction pattern. `#pipelineField.is-renaming`
  hides `#pipelineSelect` and `#btnRenamePipeline` and shows `#wfName` in the same slot
  (`display:none`/default, toggled by the class — no layout reflow since both occupy the same
  flex position at roughly the same width budget); `#wfName` autofocuses and selects its text on
  reveal. Its existing `input` listener (`persist()` + `renderPipelineSelect()`, index.html
  ~L5682) is unchanged and already keeps the select's option label live while typing — add one
  `blur` listener (and Enter-to-blur) that removes `.is-renaming`, returning to the select view
  with the freshly-typed name now showing as its selected option's text. No revert-on-Escape is
  required for the crawl-safe slice (the field already writes live on every keystroke via the
  existing listener, same as it does today) — a nice-to-have, not a blocker.
- **Net effect:** exactly one visible text-bearing identity control at a time — the select, which
  both shows the name (real width, ellipsis for overflow, no more double-truncation) and switches
  it (native dropdown, full option text, already informative) — plus one small, clearly-labeled
  button that reveals the rename field on demand. This is the "actually resolve the redundancy"
  fix, not a repeat of "shrink one side."

### R2. Visible labels — reuse the toolbar's own existing label pattern

`.total-chip` already solves this exact problem two elements to the right, in the same row:
`.total-chip .label{ font-size:.68rem; color:var(--text-dim); text-transform:uppercase;
letter-spacing:.07em; }` sits before `.total-chip .value`. Lift that treatment out into a
reusable class rather than inventing a new caption style:

```css
.topbar-field-label{
  font-size:.68rem; color:var(--text-dim); text-transform:uppercase; letter-spacing:.07em;
  white-space:nowrap;
}
.topbar-field{ display:flex; align-items:center; gap:6px; }
```

Wrap each control (or control-pair) in `.pipeline-identity` with a `.topbar-field` carrying its
own leading `.topbar-field-label`, inline — not stacked above, so row 1's height doesn't grow:

```html
<div class="pipeline-identity">
  <div class="topbar-field" id="pipelineField">
    <span class="topbar-field-label">Pipeline</span>
    <select class="pipeline-select" id="pipelineSelect" aria-label="Pipeline"></select>
    <button type="button" class="icon-btn icon-btn-compact" id="btnRenamePipeline"
            aria-label="Rename pipeline" title="Rename this pipeline">✎</button>
    <input class="wf-name" id="wfName" aria-label="Pipeline name">
  </div>
  <div class="topbar-field">
    <span class="topbar-field-label">Level</span>
    <select class="level-select" id="levelSelect" aria-label="Automation ambition"
            title="How automated is this whole process — baseline, crawl, walk or run">
      <!-- options unchanged -->
    </select>
  </div>
  <div class="topbar-field">
    <span class="topbar-field-label">Process</span>
    <input class="process-input level-select" id="processInput" list="processOptions"
           placeholder="e.g. Sprint delivery" aria-label="Process this pipeline is a design of"
           title="Name the real-world process this document is a design of. Every variant that shares this exact name (case and spacing ignored) appears together on the Compare view.">
    <datalist id="processOptions"></datalist>
  </div>
</div>
```

This supersedes §3a's "shorten the placeholder to Process" — the brief itself named this: a
placeholder is not a label (it disappears on focus and on any real value, which is exactly when a
first-time viewer most needs to know what the field means). The `.topbar-field-label` caption is
now the authoritative label; give the placeholder an actual example value instead
(`"e.g. Sprint delivery"`) since "Process" as both caption and placeholder is redundant once the
caption exists.

Three visible captions — "Pipeline", "Level", "Process" — cost about 130px of width combined at
this font size, reusing a treatment already proven in this same row. No new visual language, no
form-field redesign of the rest of the app: this is the "grouped section header, low-noise"
option the brief itself offered, applied at the smallest scope that answers "what is this
control" without hovering.

### R3. Width and wrap, updated

The cluster is now wider than the original §1 prescription (real select width + rename button +
three captions vs. a 56px sliver). Two consequences for DATA:

- §1c's `flex-wrap:wrap` on `.topbar-row1` (previously "optional, include if convenient") is now
  **recommended, not optional** — at narrower windows the identity cluster needs the escape hatch
  more than it did before. No change to the mechanism already specced in §1c: `.pipeline-identity{
  flex:1 1 320px; }`, brand/view-toggle/total-chip stay pinned, the cluster wraps under them below
  roughly a 900px window.
- `.pipeline-select`'s `text-overflow:ellipsis` on a native `<select>` is reliable in Chromium and
  Firefox; Safari's support for styling the closed-state text of a native select is inconsistent.
  Flagging as a known, accepted gap consistent with this app's existing "no cross-browser polish
  budget" posture (there's no browser-support commitment stated anywhere in AGENTS.md) — not a
  blocker, just don't spend time chasing it if Safari clips differently.

### R4. Crawl-safe shippable slice (this revision)

All of R1–R3 is markup, CSS, and about a dozen lines of JS (one click handler to toggle
`.is-renaming`, one blur/Enter handler to remove it, both trivial discrete-action listeners in the
exact shape `renderNodes()`'s existing toggle handlers already use — push nothing to undo, since
this changes no pipeline data, only which control is visible). It touches no pipeline schema, no
`persist()` call shape, no export/import contract — `#wfName`'s existing `input` listener
(index.html ~L5682) and `#pipelineSelect`'s existing `change` listener (~L5676) are reused
verbatim. This is the same scope class as the original §1 — one cluster, no new IA — just a
different, actually-redundancy-resolving shape for it.

1. Restore `#pipelineSelect` to a real reading width (`min-width:160px; max-width:240px`,
   ellipsis on overflow); it is the default-visible identity control, not a compact switcher
   sliver.
2. Add `#btnRenamePipeline` (compact icon button, always visible, `✎`) and wrap
   `#pipelineSelect` + the button + `#wfName` in `#pipelineField`; toggle `.is-renaming` on click
   to swap which of (select + rename button) / (name input) is visible; one blur/Enter handler
   returns to select view.
3. Add `.topbar-field` / `.topbar-field-label` (lifted from `.total-chip .label`) and wrap
   Pipeline / Level / Process each in their own labeled `.topbar-field` inside
   `.pipeline-identity`.
4. Change the process placeholder from `"Process"` to an example value (`"e.g. Sprint delivery"`)
   now that the caption carries the label job — supersedes original §3a.
5. Promote §1c's row-wrap from optional to included.

**Out of scope, still:** no custom listbox/combobox component, no breadcrumb-hierarchy redesign
of the whole topbar, no drag-to-reorder or pinning of pipelines, no fuzzy search inside the
pipeline select. Those are the walk/run-shaped versions of "switch between saved things" (closer
to what Linear/Notion actually ship) — worth knowing the target looks like that, not worth
building during crawl for a toolbar that currently holds at most a handful of saved pipelines.
