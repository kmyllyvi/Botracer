# 24 — Remove the retired demo seeds

> Owner: data · Date: 2026-09-17
> Built from: direct instruction from Kimmo (via the orchestrating session), not a design
> artifact — this is housekeeping (removing dead/retired seed data), not a new feature.

## Why

Two of the three built-in seed pipelines — `demoPipeline()` ("LinkedIn post pipeline") and
`sdlcPipeline()` ("SDLC dev workflow", fixed id `p-sdlc-demo-v1`) — are superseded by the newer
`scrumBaselinePipeline()` ("Scrum SDLC — baseline (no AI)", decision
[22](22-baseline-documents-and-honest-categories.md)/[23](23-baseline-documents-and-honest-categories-shipped.md)).
Kimmo wants only the Scrum baseline shipped going forward, for both new and existing users.

## What shipped

1. **Stopped seeding.** `demoPipeline()` and `sdlcPipeline()` (and the now-unused `SDLC_ID`) are
   deleted outright — nothing called them anymore once removed from the boot path, and this
   codebase's own "don't keep unused code" convention (AGENTS.md) applies. `ensureSdlcDemo()` is
   deleted along with its boot-time call. `loadFromStorage()`'s first-ever-run fallback (storage
   empty/unreadable) now seeds `scrumBaselinePipeline()` instead of `demoPipeline()`, so the app
   is never left with zero pipelines.
2. **Cleared already-stored copies.** A new one-time pass, `removeRetiredSeedPipelines()`, runs on
   every load (same idempotent-by-construction spirit as `migrateStoredPipelines()` — no version
   flag, just re-checks and no-ops once the retired pipelines are gone). It drops any stored
   pipeline whose id is the old fixed `sdlcPipeline()` id (`"p-sdlc-demo-v1"`, kept as a literal in
   `RETIRED_SEED_IDS` since the function that used to own that constant is gone) or whose name is
   `"LinkedIn post pipeline"` (`RETIRED_SEED_NAMES` — `demoPipeline()` never had a fixed id, so
   name is the only stable signal for pre-existing stored copies). If the removed set included the
   current pipeline, `currentId` falls back to `pipelines[0].id`, same as `loadFromStorage()`'s own
   fallback.
3. **Boot order**, bottom of the IIFE: `loadFromStorage()` → `migrateStoredPipelines()` →
   `ensureScrumBaseline()` → `removeRetiredSeedPipelines()` → `renderPalette()` →
   `loadWorkspace()`. `ensureScrumBaseline()` runs *before* the cleanup pass so the pipelines list
   is never transiently empty (it always contains at least the Scrum baseline) when
   `removeRetiredSeedPipelines()` resolves `currentId`'s fallback and before `loadWorkspace()`
   dereferences `currentPipeline()`.

## Verified

- `node --check` on the extracted `<script>` block: passes.
- Headless Chrome (puppeteer-core driving the system's Google Chrome), against the real
  `index.html` served over `http://`:
  - Seeded `localStorage["gateledger.v1"]` with three stored pipelines simulating a pre-existing
    user: the old fixed-id `"SDLC dev workflow"`, a random-id `"LinkedIn post pipeline"`, and one
    unrelated user pipeline (`"My own pipeline"`), with `currentId` pointed at the retired SDLC
    one. Reloaded fresh (full boot, no other setup). Result: the pipeline `<select>` after reload
    contains exactly `"My own pipeline"` and `"Scrum SDLC — baseline (no AI)"` — both retired
    seeds are gone, and `currentId` correctly fell back to `"p-user-keep-1"` since the pipeline it
    had pointed at was removed. No console errors.
  - Cleared `localStorage` entirely and reloaded (first-ever-run path): the pipeline `<select>`
    contains exactly `"Scrum SDLC — baseline (no AI)"`. No console errors.

## Deferred

Nothing — this was a pure removal with no walk/run scope to flag. No design-doc reconciliation
needed: AGENTS.md's seeded-examples bullet already treats `ensureXDemo()` as the pattern for
*current* built-ins and doesn't enumerate the two retired ones by name, so no edit was required
there.
