# 84. Connected services lane shipped (crawl slice of ux/40)

Date: 2026-11-19. Built from: `docs/design/ux/40-connected-services-lane.md`, with Kimmo's four answers of 2026-11-19: (1) name-match step link only, no `config.service`; (2) one loaded map per Project; (3) "not used" is browser-only plus "Copy a note for the agent"; (4) service, data and run rows all drawn, each card labelled.

## Shipped (`index.html` only)
- The lane at the bottom of the Tools view (also under the "names no tools yet" block), `#svcLane`, `svc-*` CSS in one marked block at the end of `<style>`, no new tokens.
- "Load architecture map" / "Load a newer map" file picker: reads only the `map-data` block of an `.html`, or a `.json`. Validate, never repair: a node needs `id`, `lane`, `kind`, `name`; a node with no `src` is dropped and counted; keys are cut at `=` (one quiet line when that happened); a bad file shows the spec's error line and stores nothing.
- Cards (eyebrow Service / Data / Build and run, role top bar, dashed look for inferred, source always shown, settings count, "N steps"), the inline detail panel with the map's six rows and `toolboardJump` buttons, the empty states, the "Not found in the repo" list, the set-aside disclosure with Bring back, Escape closes the panel.
- Exact normalised name match from a step's `toolIdentityLabel()` to a service `name` or `id`; "In the repo: X" line on Tool stack cards.
- Yes it is used / Not used / Bring back / Copy a note for the agent (uses `copyText()`, `flashButton()`).
- State in `gateledger.services.v1` only: outside `pipelineDoc()`, the export and undo. One small addition to the spec's shape: `markDates` (node id to date), so the panel can say when the owner confirmed.

## Deferred (design only)
`config.service` and the Connected service select (part B); services-by-step matrix; edges drawn as lines; `people`/`app` nodes drawn; pasting map data; reading the map over MCP or a folder; per-service cost; stale-map warnings; diffing maps; any write to the repo.

## Docs reconciled
`designer/AGENTS.md`: new "Connected services lane" bullet after Canvas stage bands (new key, no document change). `ux/40` status line updated from "proposed" to built.

## Verified
`node --check` on the extracted script passes. Headless Chrome on `file://` with `docs/architecture-map.html` as the sample map: empty state, bad-file error, load (7 cards, 2 not found, draft line), "In the repo: GitHub" on the Scrum seed's GitHub card, panel rows and Used by step, Escape closes, inferred Not used / Bring back, no-src count, `=` cut note, no console errors, services text absent from `gateledger.v1`. Golden runner `node designer/tests/golden/run.mjs`: exit 0, 114/114 figures match. No formula touched.
