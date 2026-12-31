37 — Topbar pipeline identity cluster, revised
===============================================

Date: 2026-09-18
Built from: `docs/design/ux/15-topbar-cleanup.md`, "Revision: pipeline identity cluster
(post-ship feedback)" section (approved). Supersedes decision 36's §1a/§1b only — §2/§3a-copy/§4
from decision 36 are unaffected and still stand.

## Why

Decision 36 shrunk `#pipelineSelect` to `max-width:56px` as a "compact switcher." Kimmo flagged
this as a regression: a closed `<select>` at 56px shows 2–3 letters of whatever pipeline is open,
illegible, and neither `#pipelineSelect` nor `#levelSelect` carried any visible caption. This
revision fixes the redundancy properly instead of re-tweaking widths.

## What shipped

1. **`#pipelineSelect` restored to a real reading width** — `min-width:160px; max-width:240px`,
   `text-overflow:ellipsis; white-space:nowrap; overflow:hidden` on the closed state
   (`index.html` CSS ~L157–162). It is the default-visible identity control again, not a sliver.
2. **`#wfName` hidden by default, revealed only to rename.** Added `#btnRenamePipeline` (compact
   `✎` icon button, `.icon-btn.icon-btn-compact`) between `#pipelineSelect` and `#wfName`, all
   three wrapped in `#pipelineField` (`index.html` markup ~L1118–1124). A click handler toggles
   `.is-renaming` on `#pipelineField` (`index.html` JS ~L5727–5732) — the same discrete
   class-toggle shape `.node.is-expanded` already uses (decision 15), not a new interaction
   pattern. CSS (`index.html` ~L173–179) hides `.wf-name` by default and shows it, hiding the
   select+button, when `.is-renaming` is set. A `blur` listener removes the class; a `keydown`
   listener blurs on Enter (`index.html` ~L5734–5738). `#wfName`'s existing `input` listener
   (persist + `renderPipelineSelect()`) and `#pipelineSelect`'s existing `change` listener are
   reused verbatim — no new state, no persist()/schema/export-import change.
3. **Visible labels.** Lifted `.total-chip .label`'s caption treatment into `.topbar-field-label`
   (`index.html` CSS ~L166–171) and wrapped each of Pipeline/Level/Process in its own
   `.topbar-field` with a leading caption (`index.html` markup ~L1118–1141), per the spec's exact
   markup.
4. **Process placeholder** changed from `"Process"` (decision 36's fix) to an example value,
   `"e.g. Sprint delivery"` (`index.html` ~L1138) — the caption now does the labeling job, so
   the placeholder no longer needs to.
5. **Row-wrap promoted from optional to included**, per the revision's §R3: `.topbar-row1{
   flex-wrap:wrap; row-gap:4px; }` (`index.html` CSS ~L129–133) and `.pipeline-identity{ flex:1 1
   320px; flex-wrap:wrap; }` (`index.html` CSS ~L165) — the identity cluster is the thing that
   drops to its own line first at narrow widths; brand/view-toggle/total-chip stay pinned.

## Verified

- `node --check` on the extracted `<script>` block: passed, both before and after a follow-up fix
  to a stale in-code comment (`.pipeline-field` → `#pipelineField`).
- Re-read the edited markup (`index.html` ~L1117–1142) to confirm matching tags/nesting: one
  `#pipelineField` containing select + button + input, two more `.topbar-field`s for Level and
  Process, all inside `.pipeline-identity`.
- No browser/screenshot tool was available in this session to load the `file://` URL and exercise
  the rename toggle live — deferred to a manual check by Kimmo. The change is CSS/markup plus
  ~15 lines of JS reusing two existing listeners verbatim (`#wfName` input, `#pipelineSelect`
  change) and adding three new trivial discrete-action listeners (click to reveal, blur/Enter to
  re-hide) with no new persisted state — reviewed by reading the code against the spec's exact
  markup and handler description.

## Deferred (as specified — not built)

- No custom listbox/combobox (Linear/Notion-style "name is itself the trigger") — the app has no
  hand-rolled dropdown anywhere and this revision deliberately keeps it that way (spec §R1).
- No Escape-to-revert on the rename field — the field already writes live on every keystroke via
  the existing `input` listener, so revert-on-Escape was called a nice-to-have, not a blocker
  (spec §R1).
- No breadcrumb-hierarchy redesign, drag-to-reorder/pinning of pipelines, or fuzzy search inside
  the pipeline select — walk/run-shaped versions of "switch between saved things," not appropriate
  for crawl (spec §R4 out-of-scope list).
- Safari's inconsistent support for styling a native `<select>`'s closed-state text
  (`text-overflow:ellipsis`) is a known, accepted gap per the spec (§R3) — not chased.

## Ambiguity resolved while implementing

The spec's exact markup names the wrapper `<div class="topbar-field" id="pipelineField">` (class
`topbar-field`, not a distinct `pipeline-field` class). The CSS toggle rules were written against
the `#pipelineField` id selector accordingly (`#pipelineField.is-renaming …`), matching the
markup exactly rather than inventing a parallel class name.
