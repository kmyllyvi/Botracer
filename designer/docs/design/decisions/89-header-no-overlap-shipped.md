# 89. Header selectors never overlap (shipped, H18)

Date: 2026-12-07. Built from: backlog card H18 (Sprint 9, S9-7), Kimmo's screenshot of the app's Workflows tab; no design artifact, a bug fix to decision 79's one-row header (ux/38 U3).

## What was wrong
The one-row header needs about 1360px of width. In the app the designer's frame is narrower than the window (window minus 76px: 1204px at 1280, 924px at the app's 960px floor), and even standalone at 1280 it was short by roughly 40px. The Project, Workflow and Level crumbs had a 14ch floor and could not shrink enough, so the Level box ran under Undo/Redo, Layout, Level and File and the workflow name ran under Layout. Reproduced first: the new test failed in 4 of 8 cases (standalone 1000 and 1280, embedded 1000 and 1280).

## What shipped (`designer/index.html`, CSS only, a new marked "ux/41" block at the end of the `<style>`)
- Header row gap 20 to 16px, tab padding 22 to 18px, crumb floor 14ch to 11ch.
- Below 1360px of designer width the row wraps: line 1 is brand, tabs, Undo/Redo and the three menus; line 2 is Project > Workflow > Level (Level box 9.5rem there). Above 1360px nothing changes. Tools and Compare hide the controls and stay one 64px line, so the tabs do not move between views.
- No JS, no markup, no id, no JSON or storage change.

## Test (`designer/tests/topbar/run.mjs`, new)
Real Chrome, the same `cdp.mjs` driver as the golden runner. Standalone `file://` and embedded (the app's `server.mjs`, a throwaway repo, the real Workflows iframe). Result after the fix: green at 1000, 1280, 1440 and 1920 in both modes, and at 1300, 1358, 1360 and 1364 as boundary checks (run on request with `--widths 1300,1358,1360,1364`; the default run is the four widths). Screenshots looked at for embedded 1280, 1440, 1920 and standalone 1280.

## Choices and drift
- Breakpoint 1360 not 1240 (where the tightened single row first fits): at 1280 the single row squeezed "Scrum SDLC" to "Scrum SD...". Wrapping reads better and fits the app.
- Drift fixed in `designer/AGENTS.md`: "Supported width for the one row is 1280px and up" replaced by the wrap rule above; the new test is described under "Running it".

## Deferred
The phone layout (L5) stays not built. No change to the app (`plugin/app/`), which was not touched.
