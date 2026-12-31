# 77. U1: first open shows the saving (shipped)

Date: 2026-11-13. Built from: `docs/design/ux/37-first-open-shows-the-saving.md`, including its "Decided (PM, 2026-11-13)" section. Check U1 in `loop/publish/WFD-ui-ready.md`.

## What shipped (`index.html`)
- **Seeds:** `SCRUM_VARIANT_SOURCES` embeds `pipelines/04-scrum-sdlc-crawl.json`, `05-...-walk.json`, `10-...-run.json` verbatim (fixed ids `p-scrum-crawl-v1`, `p-scrum-walk-v1`, `p-scrum-run-v1`). `scrumVariantPipeline()` runs each through `validatePipeline()` (the import path, which calls `autoLayout()` as the files carry no x/y) after setting `project`, so seeded figures equal an import of the same file.
- **`ensureScrumVariants()`**, called in the boot order after the baseline fixers: additive only. Project = the stored baseline's `project` (absent stays absent; fresh store = "Example team"). An id already in the store is never touched (edited seeds survive). Placed ids are recorded in `gateledger.seeds.v1`, so a deleted variant stays deleted.
- **First open:** `loadFromStorage()`'s empty-store fallback sets `seededFirstRun`; `ensureScrumVariants()` then sets `currentId` to the walk. No other path changes `currentId`; a returning user's open document stays open.
- **Row:** `Compare all levels` text button (`.vr-link` inside a `role="listitem"` span, one delegated click listener on `#verdictRow`, calls `setView("compare")`), rendered in `renderVerdict()` only when `pipelineGroupOf(p)` has 2+ members. On an L0 document with other members, `#verdictFrameNote` gets "Open L2 · walk in the Level box to see the saving." (names the walk if present, else the first other level).
- **Touchpoint counts** in title/aria-label: already present from decision 73 ("8 human touchpoints against 12 in the baseline."); no change needed.
- CSS: `.vr-act`, `.vr-link`, `.vr-stat:has(+ .vr-act)` after the Direction A band rules; existing tokens only (`--band-fg`, `--yellow` focus ring).

## Verified
- `node --check` on the extracted inline script: OK.
- Headless Chrome is blocked by the sandbox (crashpad/profile EPERM), so a node `vm` harness with a permissive DOM stub booted the real script (scratchpad, not committed). Results from the engine, not copied: empty store opens `p-scrum-walk-v1`, group "Example team › Scrum SDLC", four documents with coordinates; row reads "Compared with L0 · baseline, 71% cheaper, 72% fewer human hours, 33% fewer human touchpoints, 1 oversight gap · 1 in the baseline, Compare all levels" (designs 23040.00 / 15922.42 / 6611.77 / 2814.62, touchpoints 12/12/8/5).
- Returning user (old baseline, no project, open): stays open and unchanged; variants join the same ("No project") group; row shows the added sentence and the button.
- Walk deleted with tombstone present: stays deleted; edited crawl id left alone; a user's walk under another Project is not in the group, and its lone row has no button.
- Engine code untouched (no edits to cost functions), so the golden cases keep their values; not re-run (no browser).
- Not done here: visual check of the button, the dark/themed variants, <800px wrap, Compare view with 4 columns. The parent session checks these in a browser (acceptance points 1-4 visually, 8 by inspection: no node-editing code touched).

## Docs reconciled
`AGENTS.md` "Seeded examples" bullet: no longer says one pipeline ships; describes the variants, the tombstone key, first-run walk and the row additions.

## Deferred (as the spec says; not built)
Baseline tombstone (open question 3), "reset examples", seed version field, banner/tour, auto-switch for returning users, "12 → 8" counts in the row, one-click link on the L0 sentence, loading seeds from the JSON files by a build step.
Note: `git status` shows `harness/bin/prove.mjs` and `tripwire.mjs` modified; not by this work.
