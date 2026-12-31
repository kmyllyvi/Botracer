# ux/34 - Botracer header redesign (revision 5: three rows + comparison row)

Status: proposed, not built. Author: BELLE, 2026-10-19. Mockup: [34-topbar-redesign.mockup.html](34-topbar-redesign.mockup.html)
(open from `file://`; all four rows; light, dark and 900px frames; File / Level / Layout menus shown open; "Alignment guides"
draws the shared edges). Supersedes the layout parts of ux/15 and ux/31 §2.2. Changes no function and no data.

History: rev 1 two toolbars of mixed controls; rev 2 split buttons; rev 3 one 32px button, one grid, five controls; rev 4
blue selects; **rev 5 (this) splits the header into three rows by importance, per Kimmo**: a loud brand-and-tabs row, a row
with only Project / Workflow / Level, and a row with every other control, then the comparison row (ux/35) as a fourth strip.

## Grounding

Read `index.html` (topbar markup ~1483-1569, CSS ~233-306, `setView()` ~4110, Delete ~9472, `updateFileHandleUI()` ~9510)
and `AGENTS.md`. Web check was one `WebSearch` fallback (TinyFish tools were not exposed in this run); it gave only
text-level pattern notes (Figma/Excalidraw/tldraw put file operations behind menus) and no screenshots. The row split and
grouping are reasoned from this app's own functions, not a verified comparison.
Sources: [Excalidraw UI options](https://docs.excalidraw.com/docs/@excalidraw/excalidraw/api/props/ui-options),
[tldraw custom menus](https://tldraw.dev/examples/custom-menus),
[Figma interface](https://design.inthepocket.com/course/figma-for-everyone/the-interface).

## The result (1280px)

```
x=20                                                                                                     x=1260
ROW 1  64px  | Botracer   [ Canvas ][ Tools ][ Analysis ][ Compare ]  ...............................  scrum-sdlc.json |
             | workflow designer   ^ solid blue
ROW 2  48px  | [Project  Example team v] > [Workflow  Scrum SDLC v] > [Level  L1 . crawl v]                         |
ROW 3  48px  | [<][>] [Layout v] [Level v] ................................................................ [File v] |
ROW 4  48px  | Compared with L0 . baseline  [88% cheaper] [62% fewer human hours] [58% fewer human touchpoints] [...] |
```

## Heights and the shared grid

| Row | Content | Height | Control size |
|---|---|---|---|
| 1 | Brand, view tabs, open file name | **64px** (clearly the tallest) | tabs **40px** high, `1rem` 700 |
| 2 | Project, Workflow, Level only | **48px** | selects **32px** |
| 3 | Undo, Redo, Layout, Level, File | **48px** | buttons **32px** |
| 4 | Comparison row (ux/35) | min **48px** | statements **32px** |

- **Header (rows 1-3) = 64 + 48 + 48 + two 1px hairlines + 1px bottom border = 162px. With the comparison row, 210px.**
- **Vertical-space cost, plainly:** rev 3's two-row header was 97px (so +65px), and today's header is about 150px (so +12px,
  but today's verdict bar is about 60px, so total chrome is about 210px either way). On a 720px-high laptop viewport that is
  29% of the height. If that is too much, rows 2 and 3 fit on one line at 1280px (they were rev 3's row 2, with 14 / 19 / 11.5 rem
  selects), which would save 48px; that is a Kimmo decision, open decision 1.
- **One left edge:** every row, including the comparison row, uses `padding:0 20px`, so the brand, the Project select,
  Undo and the "Compared with…" label all start at x=20. **One right edge** at x=W-20 for the right-aligned items
  (open file name, File, and the comparison row's wrap limit).
- Gap inside rows 2, 3, 4: `8px` (row 2 selects `4px`). Row 1 gap between brand and tabs: `24px`. Everything is centred on its row's midline.
- Hairlines: `border-top:1px solid var(--border)` on rows 2 and 3, bottom border on the header, same on the comparison row.

## Row 1: loud (brand and tabs)

- **Brand:** `Botracer` `1.5rem` (about 25px) 700, `letter-spacing:-0.02em`; `workflow designer` below it, `0.75rem`
  `--text-dim`, sentence case. Hidden below 1000px.
- **Tabs:** Canvas, Tools, Analysis, Compare. Each **40px high**, `padding:0 22px` (16px below 1000px), radius `8px`, `1rem`
  weight 700, `gap:4px`. Inactive: no fill, `--text-dim`; hover `--surface-2` fill and `--text`. **Active: solid `--accent`
  fill with `--accent-ink` text** (the same blue-and-white as the primary button today). It is the loudest element on the
  page, as asked, and the only solid-filled element in the header.
- These sizes are the one deliberate exception to the 32px rule: tabs are navigation, not controls, and the larger size
  is what makes row 1 read first. Rows 2-4 hold the uniform 32px controls. No other control is allowed in row 1.
- **Open file name** (`#openFileName`): right end of row 1, `0.72rem` `--text-dim`, ellipsis at 220px, hidden below 1100px
  and whenever no file handle exists (`updateFileHandleUI()` as today). Do not give the span the `.wf-only-controls` class
  (`display:contents` removes its ellipsis); it therefore stays visible on Tools and Compare when a file is open, which is
  harmless and honest.
- Contrast of `--accent-ink` on `--accent` (light white on #2F6A96, dark #0C1119 on #6CA6D9): estimated above 5:1, **not
  measured**. Measure before sign-off.

## Row 2: Project > Workflow > Level, and nothing else

Three native selects, same ids, same `renderIdentity()` rebuild. Layout and colour as in rev 4:
- 32px boxes, caption **inline on the same line** (dim-blue `0.72rem` word at `left:10px`, vertically centred,
  `pointer-events:none`; the select's `padding-left` clears it: 3.5 / 4.3 / 2.9 rem). A real label, not a placeholder.
  `aria-label` stays. Separators `›`, `padding:0 4px`.
- **Width use: fixed, readable, left-aligned, not stretched.** 16 / 24 / 13 rem (272 / 408 / 221px), about 960px with
  separators, leaving about 280px of quiet space on the right at 1280px. Stretching would drag the chevron far from the
  value and the caption far from both; the values are short, the fixed widths are the roomy part. The Workflow select
  is widest because workflow names are longest. Below 1000px: 11 / 15 / 9.5 rem; below about 740px the row wraps.
- **Blue (existing `--accent`):** fill `color-mix(in srgb, var(--accent) 12%, var(--surface))`, border `--accent`, value
  text `--accent` (600, `0.8rem`), caption accent 70% mixed with `--text-dim`, chevron accent, `›` accent at 70% opacity;
  hover fill 20%; focus-visible adds a 5px halo (`box-shadow:0 0 0 5px color-mix(in srgb, var(--accent) 25%, transparent)`)
  to the global 2px outline. `<option>` stays `--text` on `--surface`. Empty value ("No project") uses the caption colour, 500.
- One new variable, `--select-chev` (inline-SVG chevron whose stroke is the accent hex), defined in each of the three
  theme blocks like `--heat-*`, because a background image cannot read a variable.
- Blue tint (selects) and solid blue (active tab) are different weights on purpose: the tab says "which view", the tints say
  "where in the data". Keep `level-select`, `is-empty`, `opt-dim` on the selects; `renderIdentity()` rewrites only the
  selects' options, never the `<label class="crumb">` wrappers.
- The Level menu (Duplicate, Copy, Export, Delete) is in row 3, not here. Row 2 stays exactly three components.

## Row 3: every other control (and whether to expand any menu)

Order: `[Undo][Redo]  [Layout v]  [Level v]  ........  [File v]`. Undo/Redo 32 x 32 icon buttons (`aria-label`, existing
`title`s). Layout, Level, File are the same 32px button with `min-width:5.5rem`, same padding and radius, a `v` character
inside (no attached chevron buttons). Left items start at x=20; File ends at x=W-20.

| Control | Items | Ids kept |
|---|---|---|
| **Layout v** | Tidy, Stage view (tick shows on) | `#btnTidy`, `#btnStageView` |
| **Level v** | Duplicate level, Copy level, Export level / separator / Delete level... | `#btnDupPipeline`, `#btnCopyJson`, `#btnExportLevel`, `#btnDelPipeline` |
| **File v** | Copy workflow, Export workflow, Save (only with a file handle) / separator / Import file..., Paste JSON... / separator / About this file | `#btnCopyWorkflow`, `#btnExport`, `#btnSave`, `#btnImport`, `#btnPasteJson`, `#btnAboutFile` |
| **Undo, Redo** | icon pair | `#btnUndo`, `#btnRedo` |

Scope is the organising idea (unchanged): Level acts on the open level; File acts on the whole workflow and the file or
clipboard boundary; the same verbs (copy, export) appear once per scope. Paste lives with Import in File because it brings
a model's answer in and can carry a whole workflow. Save sits with Export (both write a file).

**Do the menus stay, now row 3 has the full width? Yes, all three.** Reasons: (1) Kimmo's earlier rule was fewer buttons, grouped
by meaning, and row 3 being wide is not a reason to bring back seven near-equal buttons; (2) surfacing "Copy workflow" or
"Export workflow" as buttons brings back the workflow-vs-level ambiguity that the scope menus resolve; (3) a visible
"Stage view" button would again look like a toggle-versus-CTA twin, whereas a ticked menu row cannot. Visible controls stay
at 5. Menus keep the width of the rest of the row quiet. If Kimmo wants more on the surface, the only candidate is
Tidy and Stage view as two visible 32px buttons (same size, Stage view pressed = tinted + tick), see open decision 2.

Menu rows are 32px (`height:32px; padding:0 12px; .8rem`), single line, no hint text; separators 1px with 4px margin; menu `--surface`,
`--border`, radius 8px, `--shadow`, `padding:4px`, `min-width:13.5rem`, `top:calc(100% + 4px)`, `z-index:60`. Layout and Level
align left to their trigger; File aligns right. Delete level... uses `--bad` text and `--bad-bg` on hover. Layout reserves
a 30px gutter for the tick. Use a `[hidden]{display:none}` guard on `.menu` and `.menu-item`; the topbar must not clip overflow.

Behaviour (about 30 lines of JS, one delegated listener, no state outside the DOM): trigger click toggles and closes other
menus, opening focuses the first visible item (`aria-expanded` mirrors it); item click runs its existing handler and closes;
outside click closes; `Escape` closes and returns focus to the trigger; `Tab` closes; arrows wrap, `Home`/`End` jump;
hidden items (Save with no handle) are skipped. Stage view's existing handler already toggles `.active` on `#btnStageView`
(~4657); `.menu-item.check.active::before` draws the tick; optionally set `aria-checked` beside it. Chrome only: no
`persist()`, `renderNodes()` or `renderInspector()`; no node internals, so AGENTS.md's continuous-typing rule is not in play.

## Row 4: the comparison row (ux/35)

Unchanged from ux/35: `.baseline-row`, `padding:8px 20px`, `min-height:48px`, statements 32px, no prices. Its 20px side
padding makes its label start on the same left edge as rows 1-3 (use "Alignment guides"). `#verdictBar` is still hidden outside
Canvas by `setView()`. No change to ux/35's content, states or open decisions; only its mockup placeholder header was updated
to three rows.

## Visibility rules (behaviour unchanged, class placement updated)

- `setView()` is not edited. **Rows 2 and 3 carry `.wf-only-controls`** (hidden on Tools and Compare, so those views show
  row 1 only: 64px). Keep `.topbar-row2.wf-only-controls, .topbar-row3.wf-only-controls{display:flex}` because the base
  `.wf-only-controls` is `display:contents`.
- **The Layout menu wrapper (`.menu-wrap`) gets `.view-only-workflow`** (the Tidy and Stage view items keep it too), so Layout
  shows on Canvas only, exactly as Tidy and Stage view do today. This is the one class move `data` must not forget.
- Undo, Redo, Level and File stay visible on Canvas and Analysis, as today. Analysis therefore shows rows 1-3 (Layout absent).
- `#btnSave` keeps `hidden`, toggled by `updateFileHandleUI()`.

## Est. cost: removed, and the code hazard

No cost in the header (Kimmo's earlier call). Delete the `.total-chip` markup and CSS.
- **Hazard for `data`:** `drawTopTotal()` (~5878-5881, called from `renderInspector()`) does
  `document.getElementById("topTotal").textContent = ...` unguarded. With the element gone it throws on every render. Delete
  `drawTopTotal()` and its call, or null-guard it. `#topTotal` has no other reader.
- Euros remain in the right-hand panel (`#savingsSummary`), on node cost chips and on Analysis; see ux/35 open decision 1.

## 900px

Same four rows, same grid.
- Row 1 (64px): tagline and file name hide; tabs `padding:0 16px` (about 360px of tabs plus the 140px brand fits 860px with
  room). Below about 600px the tabs shrink to `padding:0 10px`; they never wrap.
- Row 2: selects 11 / 15 / 9.5 rem (about 600px with separators), one line. Below about 740px it wraps rather than clipping.
- Row 3: five controls, about 330px, one line at any width above about 420px.
- Comparison row: short label "vs. L0", one line to about 800px, then wraps (ux/35).
- Header height at 900px: still 162px (no row changes height).

## Typography, colour, tokens

Font: Instrument Sans only. Sizes: brand `1.5rem`; tabs `1rem`; tagline `0.75rem`; controls, select values and menu rows
`0.8rem`; inline captions and file name `0.72rem`. **No uppercase anywhere in the header.** Accent usage, complete list: the
active tab (solid), the three selects (tint, border, text, chevron, separators), focus rings, hover and open borders on
grey buttons, the Stage view tick. Buttons are never accent-filled. No new colour tokens; one new variable (`--select-chev`).

## Keyboard and focus

Tab order equals visual order: tabs; Project, Workflow, Level; Undo, Redo, Layout, Level, File. Global
`button:focus-visible, select:focus-visible` (2px `--accent`, offset 2px) applies; selects add the halo; the active tab's focus
ring is the same accent outline (offset 2px keeps it visible against its own blue fill). Disabled Undo/Redo
(`opacity .35`) leave the tab order. Cmd+Z / Cmd+Shift+Z untouched; no new shortcuts.

## Microcopy

| Element | Text | `title` |
|---|---|---|
| Brand | Botracer / workflow designer | |
| Tabs | Canvas, Tools, Analysis, Compare | |
| Selects | captions Project, Workflow, Level | existing titles |
| Layout menu | Layout v: Tidy; Stage view | existing titles; Stage view: "Show canvas grouped by SDLC stage. Drag a node into a lane to tag it. Drag past Operate to clear the tag." |
| Level menu | Level v: Duplicate level; Copy level; Export level; Delete level... | Duplicate "Duplicate this document (same project, workflow and level)"; Copy level "Copy only the open level as JSON - paste it to a model"; Export level "Save only the open level as its own file" |
| File menu | File v: Copy workflow; Export workflow; Save; Import file...; Paste JSON...; About this file | each keeps its existing `title` |
| Undo / Redo | icons only | "Undo (Cmd+Z)", "Redo (Cmd+Shift+Z)" |
| Palette note | "Autosaves to this browser per workflow. Use File > Export workflow to save a copy as a file, File > Import file to load one back in." | |

`Delete level...` keeps the ellipsis because it opens the existing confirm. The `Level` menu sits two rows below the Level
select; its name and the scope grouping carry the link.

## What data builds (crawl) and what stays future

**Crawl-shippable (chrome only):**
1. CSS: row grid and heights; row 1 brand and tabs; `.crumb*` (blue); `.icon-btn` re-based to 32px with `.square`,
   `.menu-btn`; `.menu*`; `--select-chev` in the three theme blocks. Delete `.total-chip`, the `.pipeline-identity` grid,
   `.divider-v` usage and `.view-toggle` sizing for the topbar (node-card `.mode-toggle` stays).
2. Markup: three rows; regroup the existing buttons into three menus and two icon buttons; three trigger buttons
   (`#btnFileMenu`, `#btnLevelMenu`, `#btnLayoutMenu`); remove the Est. cost chip and fix `topTotal`.
3. JS: the menu helper; optional `aria-checked` sync. 4. Palette-note text.

**Smallest useful slice, if split:** the three-row structure, tab and select styling, 32px sizing and cost removal first
(CSS and light markup, no menus); ship the menus with it if possible, since they are what removes the button clutter.

**Future, do not build in crawl:** merging rows 2 and 3 at wide widths; a floating canvas toolbar; arrow-key tab navigation; a command palette.

## Open decisions (new in rev 5)

1. **Three rows or two?** Rows 2 and 3 fit on one 48px line at 1280px with the rev 3 select widths. Three rows costs 48px of
   height (162px header, 210px with the comparison row) for the roomier selects and a calmer controls row.
2. **Surface Tidy and Stage view?** Keep them in a Layout menu (recommended, fewer buttons, no toggle look-alike) or show two
   visible 32px buttons now that row 3 has room.
3. **Tabs at 40px / 1rem** are an exception to the 32px rule so that row 1 reads loudest. Confirm that exception.
4. **Stronger than solid accent?** The active tab is solid `--accent` as today; say if you want a bolder treatment (e.g. a thick underline in addition).
5. **Open file name** in row 1 (quiet, right) or beside File in row 3 where it belongs semantically.

## Acceptance

- Row heights 64 / 48 / 48 (+ comparison row min 48); header rows total 162px at 1280px and at 900px.
- Brand, Project select, Undo and the comparison row's label share one left edge (x=20); File and the file name end at x=W-20.
- Row 1 holds only brand, tabs and the file name; row 2 holds exactly three selects; row 3 holds Undo, Redo, Layout, Level, File.
- Tabs 40px; every other control, select, button and statement 32px; every menu row 32px.
- Active tab solid accent with accent-ink text; the three selects visibly blue-tinted; focus visible on both, light and dark.
- 5 visible controls in row 3; no accent-filled button.
- No JS error with `#topTotal` gone; `.view-only-workflow` on the Layout wrapper hides it off Canvas; Delete still confirms;
  Save appears only after a single-file import; all original ids respond.
- Contrast of tab, select, caption and `--text-dim` text measured in both themes (not yet measured).
