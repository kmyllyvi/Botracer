# 72 — Header redesign shipped: three rows, three menus (ux/34 rev 5)

Date: 2026-11-07. Built from: [ux/34](../ux/34-topbar-redesign.md) revision 5 and its mockup. Kimmo was away; every open
decision took the spec's own recommendation: **three rows kept**, Tidy and Stage view **stay in a Layout menu**, the
**40px row-1 tabs** are the one sizing exception, the active tab is **solid `--accent`**, the open file name **stays in row 1**,
selects are blue per revision 4. Chrome only: no function, no data, no JSON change; `format` stays v3.

## Shipped
- Row 1 (64px): `Botracer` / `workflow designer`, the four view tabs (`#viewToggle`, now `.view-tabs`, 40px), `#openFileName`
  (not `.wf-only-controls`; hidden below 1100px). Row 2 (48px, `.wf-only-controls`, id `#workflowTopbarControls`): only the three
  blue selects, each in a `<label class="crumb">` with an inline caption; `renderIdentity()` is untouched and still rewrites only the
  selects' options. Row 3 (48px, `.wf-only-controls`, id `#workflowTopbarActions`): `#btnUndo`/`#btnRedo` as 32px icon buttons and
  three menus.
- Menus: **Layout** (`#btnTidy`, `#btnStageView`, wrapper has `.view-only-workflow`), **Level** (`#btnDupPipeline`, `#btnCopyJson`,
  `#btnExportLevel`, `#btnDelPipeline`), **File** (`#btnCopyWorkflow`, `#btnExport`, `#btnSave` still `hidden` until a file handle
  exists, `#btnImport`, `#btnPasteJson`, `#btnAboutFile`). Every original id and handler is kept; items are `.menu-item`, not
  `.icon-btn`. Stage view's existing `.active` toggle draws the tick; `renderStageBands()` also mirrors it to `aria-checked`.
- Menu helper (~40 lines, in the IIFE next to the Undo/Redo wiring): trigger click toggles and closes others and focuses the first
  visible item; outside click, `Escape` (focus back to the trigger), `Tab` close; arrows wrap, `Home`/`End` jump; hidden items are
  skipped. A **capture-phase** click listener on items closes the menu and moves focus to the trigger *before* the item's own
  handler runs, so sheets that record `document.activeElement` as their opener (Paste, About) return focus to something visible.
- `--select-chev` added to all three theme blocks (light, `prefers-color-scheme` dark, manual dark).
- Est. cost chip removed: `.total-chip` markup and CSS, `drawTopTotal()` and its call in `renderInspector()` deleted (`#topTotal` had no
  other reader). Old `.pipeline-identity` grid, `.topbar-field*`, `.divider-v`, `.topbar-group` and `.view-toggle` CSS deleted; the
  node-card `.mode-toggle` and the classic `.icon-btn` (sheets) are untouched, the new 32px look is scoped to `.topbar .icon-btn`.
- Palette note now points at File > Export workflow / File > Import file.

## Judgment calls
- **Feedback on closed menus.** Copy workflow, Copy level, Import and Paste flash a short label ("Copied level", the import summary)
  on the button. A menu item closes on click, so the label would be invisible. `flashButton()` now redirects to the menu's trigger
  and restores its `innerHTML`; the two Copy handlers use it (their old hand-rolled 1.5s `textContent` swap is gone). Visible
  behaviour change: the feedback appears on "File" / "Level", for 3s, not on the item.
- Row-2 wrap below 740px and `.crumbs` `flex-wrap` as the spec's "wraps rather than clipping".
- The narrow `vr-ref` rule lives next to the comparison-row CSS (decision 73), not in the topbar media block, because the base rule
  that hides the short label is declared later in the file and would otherwise win.

## Deferred / not built
- Merging rows 2 and 3 at wide widths, a floating canvas toolbar, arrow-key tab navigation, a command palette (spec: future).
- Contrast of `--accent-ink` on `--accent` and of the select captions was **not measured** (spec acceptance item still open).
- Touch/hover-only `title` text on menu items is unchanged from the old buttons.

## Verified
Inline script passes `node --check`; headless Chrome (file://): no script errors; every original id present exactly once; File menu
opens, arrows/End/Escape work and return focus, menus are mutually exclusive, outside click closes; Stage view toggles and ticks;
Layout hides on Analysis and rows 2-3 plus the comparison row hide on Tools; screenshots at 1280 (light/dark) and 900.
