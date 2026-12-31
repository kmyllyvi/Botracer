# 31 — Collapse repeated "no reasoning recorded" findings (B4)

> Owner: data · Date: 2026-09-17
> Built from: direct instruction from Kimmo (via the orchestrating session) — `backlog.md` B4,
> skipping the usual `hal`/`belle` design pass since it's minor and cosmetic. Not a new design
> artifact.

## Why

`findingsHtml()`'s Tier 6 (structural flags) emitted one "No reasoning recorded for why {step} is
shaped this way." finding per human/lever step with `config.reasoning` empty, individually, in
flow order. On the 19-node Scrum SDLC baseline — a human-heavy document by design — this fired 12
times, burying the one finding that actually matters (Cost concentration on "Implement the
story") under a wall of boilerplate. Harmless on the agent-heavy seeds the Analysis view was
originally built against; useless on a process that's mostly people.

## What shipped

`findingsHtml()` (`index.html`, ~4899) already had exactly this problem solved once, for a
different category: Tier 8 collapses every "Nothing flagged" row into a single
`<details class="findings-collapsed"><summary>N steps with nothing flagged</summary>...` block
instead of listing them individually, and does so unconditionally whenever `goods.length > 0` —
no minimum-count threshold, it collapses even a single row.

Tier 6's loop over `row.flags` now sorts a plain (non-`strong`) `"no-reasoning"` flag into its own
array instead of appending it to `html` immediately; after the loop, that array — if non-empty —
renders as the same `<details class="findings-collapsed">` pattern with the summary "N steps with
no reasoning recorded", matching the existing "N steps with nothing flagged" phrasing convention
and its always-collapse-when-any-exist rule exactly (no new threshold invented).

Two things are deliberately **not** touched:

- A **marked-strong** no-reasoning flag ("X is marked must stay human, but no reasoning says
  why.") still renders inline in Tier 6, not collapsed — it names an undocumented decision on a
  step Kimmo explicitly flagged as must-stay-human, which is a stronger, rarer signal than routine
  missing reasoning and shouldn't be buried with it.
- The one no-reasoning flag already surfaced inline via Tier 2's "consumed" path (a no-reasoning
  flag riding immediately after its own Cost-concentration finding, e.g. "Implement the story" on
  the Scrum baseline) is untouched — `consumed[row.id]` still short-circuits it out of Tier 6
  entirely, same as before.

No change to `categoryFor()`, `flagsFor()`, any cost/touchpoint number, or the ledger — this is
purely how many lines the findings list renders and how they're grouped, per AGENTS.md's
display-only rule for the Analysis view.

## Verified

- `node --check` on the extracted `<script>` block: passes.
- jsdom (`runScripts: "dangerously"`) against the real `index.html`, full boot, no
  puppeteer/GUI-automation access available in this environment (see below):
  - Scrum SDLC baseline, Analysis view: the 12 "No reasoning recorded for why..." occurrences
    split into 1 inline (Tier 2, consumed by the "Implement the story" Cost-concentration finding)
    + 11 collapsed under `<details><summary>11 steps with no reasoning recorded</summary>`. The
    Cost-concentration finding for "Implement the story" now renders 3rd in the list (after the
    baseline note and counterfactual line), not buried under 11 repeats.
  - Clicking the collapsed `<summary>` toggles `.open` to `true` and reveals all 11 inner
    `.finding-card`s — native `<details>` behaviour, same interaction the existing "nothing
    flagged" block already relies on.
  - Low-count regression check, via a synthetic pipeline pasted through the Paste JSON sheet (no
    other built-in seed with few reasoning-missing steps remains — the LinkedIn/SDLC-dev seeds
    were retired, decision 24): a single non-bottleneck, non-reasoning gate step still collapses
    to `<details><summary>1 step with no reasoning recorded</summary>` (singular text, 1 inner
    card) — this **matches** the existing "nothing flagged" precedent, which also collapses at
    count 1 rather than leaving a lone item inline. There is no "always inline below N" rule to
    preserve; the precedent is "collapse whenever the group is non-empty," and the fix reproduces
    it exactly.
  - No console/runtime errors in either run.
  - Browser-pane verification note: this environment had no computer-use/Chrome-MCP grant and no
    `osascript`-driven Chrome control (Apple Events + Accessibility both unavailable), and no
    puppeteer/playwright preinstalled. jsdom (fetched via a scratch `npm install`) was used as the
    closest available substitute — it parses, boots, and runs the actual `<script>` unmodified
    against the real `index.html`, including live DOM event dispatch and `<details>` toggling, so
    the checks above exercise the real code path, not a re-implementation.

## Deferred

Nothing feature-shaped — this is a narrow display fix with no walk/run surface. Checked
`docs/design/product/pipeline-analysis.md` for staleness: §3.2 item 1 says "Good steps are
collapsed by default" and doesn't mention the no-reasoning group at all — true before and after,
not made false by this change, so left as-is (this doc already layers later refinements on via
`> Renamed/updated by decision N` annotations only when a change alters what the doc's tables
claim; a display-grouping tweak this small doesn't rise to that bar, consistent with how B-series
minor fixes have been logged directly in `backlog.md` rather than retrofitted into the original
recommendation doc). `AGENTS.md`'s Analysis view bullet doesn't describe findings-list grouping in
enough detail to have gone stale either.
