# 25 — Fix stale stored Scrum baseline missing `level: "baseline"`

> Owner: data · Date: 2026-09-17
> Built from: direct instruction from Kimmo (via the orchestrating session), not a design
> artifact — a durable bug fix, not a new feature.

## Why

Decision [22](22-baseline-documents-and-honest-categories.md) added `level: "baseline"` to
`scrumBaselinePipeline()` so `isBaseline(p)` suppresses the manual→design→savings comparison
triptych on it (a baseline document names no design to compare against, so "N% cheaper than by
hand" on it is simply wrong). But `ensureScrumBaseline()` only *adds* the seed pipeline if no
pipeline with `SCRUM_BASELINE_ID` exists yet — it never updates one already in storage. Anyone
(including Kimmo) who had this pipeline seeded before decision 22 shipped (commit cfd58c9, BL-007)
still has a stored copy with no `level` field, so `isBaseline()` reads false and the bogus
comparison still renders. This had been diagnosed once already this session and "fixed" only by
telling Kimmo to flip the level dropdown by hand — not durable, and he hit it again.

## What shipped

A new one-time, idempotent migration, `fixScrumBaselineLevel()` (`index.html`, next to
`ensureScrumBaseline()`), same pattern as `migrateStoredPipelines()`/`removeRetiredSeedPipelines()`:
on every load, it finds any stored pipeline whose `id === SCRUM_BASELINE_ID` and whose
`level !== "baseline"`, forces `level = "baseline"`, and persists if anything changed. This is
narrower and safer than `migrateStoredPipelines()`'s general-purpose migration — it targets one
specific fixed-id built-in document whose `level` was always meant to be `"baseline"`, not
arbitrary user data, so forcing the value is correct by construction. Wired into the boot sequence
right after `ensureScrumBaseline()`:

```
loadFromStorage() → migrateStoredPipelines() → ensureScrumBaseline() →
fixScrumBaselineLevel() → removeRetiredSeedPipelines() → renderPalette() → loadWorkspace()
```

## Verified

- `node --check` on the extracted `<script>` block: passes.
- Headless Chrome against the real `index.html` (`file://`, `--allow-file-access-from-files`):
  seeded `localStorage["gateledger.v1"]` with two stored pipelines simulating a pre-decision-22
  user — `p-scrum-baseline-v1` with **no `level` key at all**, and an unrelated
  `p-normal-crawl` with `level: "crawl"` — then loaded `index.html` fresh (full boot). Result:
  - The pipeline `<select>` shows `Scrum SDLC — baseline (no AI)  · baseline` (migration applied)
    and `Normal crawl pipeline  · crawl` (untouched, confirming the migration is scoped to
    `SCRUM_BASELINE_ID` only).
  - The verdict bar for the (still-current) Scrum baseline pipeline renders the baseline-only
    single money block (`This process · €0/month`, no arrow, no percentage chip, one touchpoint
    chip with no "· M by hand" half) and the quiet frame note "Baseline — this process as it
    runs. Nothing to compare it against yet." — not the comparison triptych.
  - No console errors.

## Deferred

Nothing — this is a narrow, scoped bug fix with no walk/run surface. No AGENTS.md/design-doc
edits needed: the doc already describes `ensureScrumBaseline()`'s pattern accurately; this adds a
sibling migration of the same shape, which AGENTS.md's "idempotent `ensureXDemo()`" convention
already anticipates as the pattern to extend.
