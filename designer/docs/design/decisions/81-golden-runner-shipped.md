# 81. Golden runner (WFD-GOLDEN-RUNNER, BL-017 step 1) (shipped)

Date: 2026-11-14. Built from: `loop/publish/WFD-golden-cases.md` (confirmed table, PM 2026-11-13) and the task WFD-GOLDEN-RUNNER. No change to `index.html` and no figure changed.

## What shipped
- `designer/tests/golden/run.mjs`, `cdp.mjs`, `expected.json`. Command: `node designer/tests/golden/run.mjs`. Headless system Chrome over the DevTools protocol (Node's built-in WebSocket), `file://` page, fresh profile, storage cleared before each case. No package.json, no dependencies, no build.
- Each case is pasted through `#btnPasteJson` / `#pasteInput` / `#btnPasteLoad`; the runner reads `#savingsSummary`, `#verdictRow`, `#analysisHeader`, the Risks section (opened) and the inspector, and compares with `expected.json`. G3 is run after G6 (preload) for 56% / 59% / 33%. 41 figures across G0-G6.
- Expected values are transcribed from the table (each case names its row). Rounded displays are noted in `expected.json`: G3 27.5 shows 28, G6 67.5 shows 68, G3 4,584.67 shows 4,585. Text comparisons ignore case (the page uppercases captions with CSS).
- Exit codes: 0 match, 1 drift (per-figure diff), 2 skipped no Chrome, 3 runner or page error (any console error or uncaught exception fails the run).
- Proved on drift with a temp copy of `expected.json` (`GOLDEN_EXPECTED` env var): G4 135 changed to 75 and G3 "56% cheaper" to "57%", exit 1 with both diffs.

## Not asserted (the page does not show it for these cases)
G4 checkpoints (2): shown only on Compare, and G4 has no workflow name so it is not grouped. G0 and G6 handoffs/pickups (table gives none). G5 beyond the Risks headline. The "Not hand-checked yet" list stays out.

## Docs reconciled
`designer/AGENTS.md` "Running it" said there was no test tooling; it now describes the runner. `loop/publish/WFD-golden-cases.md` "Next" said the runner would use Playwright; it now says the runner exists, without Playwright.

## Notes
Headless Chrome cannot start inside the Bash sandbox (exit code 21); run it outside the sandbox.
