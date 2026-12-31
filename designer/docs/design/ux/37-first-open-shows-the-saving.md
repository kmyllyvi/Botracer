# ux/37 - First open shows the saving (UI check U1)

Status: proposed, not built. Author: BELLE, 2026-11-13. Product name: Botracer Designer.
Acceptance line (from `loop/publish/WFD-ui-ready.md`, decided must-fix D-A): *First open shows the point. Clear site data,
open the page. Within one screen you see a saving: a crawl/walk design next to its baseline, with "x% cheaper, y fewer
touchpoints".*

Grounding: read `designer/AGENTS.md` (Seeded examples, Savings engine, Compare view), decisions 24 and 73, ux/35, the seed
code in `index.html` (`scrumBaselinePipeline()`, `loadFromStorage()`, `ensureScrumBaseline()`, the boot order at the bottom of
the IIFE), `pipelines/04|05|10-*.json`, and the target screenshot `design/designer/01-canvas.png`. No web check: this is an
in-product seeding decision, not a toolbar pattern. No product code was touched.

## What is wrong today

A first-time visitor gets one document, the L0 baseline. Its row says "Baseline - this process as it runs. Nothing to compare
it against." and Compare says "Nothing to compare yet". The tool's whole point (one process, three designs, one honest
comparison) is invisible until someone imports files.

## Finding that changes the plan: the variant files do not group with the seed

`pipelines/04-scrum-sdlc-crawl.json`, `05-scrum-sdlc-walk.json`, `10-scrum-sdlc-run.json` all carry
`"process": "Scrum SDLC"` (matches the seed) and `"level": "crawl|walk|run"`, `"iteration": {sprint, 2 weeks}`, `"currency": "€"`
(matches). **None carries `"project"`.** The seed carries `project: "Example team"`. Group key = project + process
(decision 67), so imported as they are, they sit under "No project" and never meet the seed's baseline on a fresh store.
Pipelines 05 §10 Q5 and 10 §8 already say so. The embedded seeds therefore **must set `project: "Example team"`** (the
JSON files on disk may stay as they are; they are the documents, the seed builder adds the project, same as the baseline's
builder does). The JSON files carry no `x`/`y`, so the seed builder must call `autoLayout()` exactly as
`scrumBaselinePipeline()` does (line ~2718).

## Decisions (crawl-safe, shippable now)

### 1. Which seeds ship

Four documents, one group "Example team › Scrum SDLC": the existing baseline plus **crawl, walk and run** (fixed ids
`p-scrum-crawl-v1`, `p-scrum-walk-v1`, `p-scrum-run-v1`; same `ensureXDemo()` shape). Reasons:
- Compare caps at four columns; baseline + 3 is exactly four, and shows the crawl/walk/run story the whole product is about.
- Do not ship fewer: a lone walk makes Compare a two-column table and hides the "three ambitions" idea.
- Cost: three more embedded documents (about 24-26 nodes each, no coordinates in the source). Acceptable in one file.
- Do not ship more than one document per level. A fifth member breaks the four-column cap.

**Smallest slice if size is a worry: baseline + walk only.** U1 passes with that (see 2); crawl and run are then a follow-up.
Recommended: all three, since the extra cost is mechanical.

### 2. Which opens first on an empty store: the walk (L2)

Not the baseline, and not the crawl. Measured on these exact files in decision 73's verification: L1 crawl prints
"31% cheaper, 32% fewer human hours, **Same** human touchpoints" (fails the "y fewer touchpoints" half of U1); **L2 walk prints
"71% cheaper, 72% fewer human hours, 33% fewer human touchpoints"** (12 down to 8); L3 run prints 88% / 90% / 58% (true, but a
dark-factory claim is a worse first impression than a believable one). Walk is also what the target screenshot shows. The
baseline stays in the list and is one Level-select click away. `data` must re-read the figures from the engine, not copy the
numbers above (they may have drifted).

Mechanism: in `loadFromStorage()`'s first-ever-run fallback only (storage empty or unreadable), after the seeds exist, set
`currentId = SCRUM_WALK_ID`. No other path changes `currentId`.

### 3. Returning user (additive only, no surprise switch)

- `currentId` is never touched for a store that already has pipelines. Their open document stays open (their own work, or
  the old L0 seed).
- `ensureScrumVariants()` runs in the boot order after `ensureScrumBaseline()` and only pushes missing seeds. It never
  edits an existing document except as in the next bullet.
- **Grouping for a stored seed from before decision 67:** that baseline sits under "No project". Seeded variants must meet it.
  Recommended: when pushing the variants, set `project` to **whatever the stored baseline (`SCRUM_BASELINE_ID`) currently
  carries** (absent stays absent; a fresh store gets "Example team"). No user document is changed, the group lines up, and
  the user's breadcrumb does not change. If the stored baseline is missing, `ensureScrumBaseline()` has just re-added it with
  "Example team", so the same rule yields "Example team". If the user edited the baseline's Workflow name, the variants will
  not line up; accept it (see edge cases).
- The returning user is told nothing in a banner (no onboarding). The new documents appear in the Level select, and on the old
  L0 document the row says one added line (section 5).

### 4. Deleted seeds and edited seeds

- **Deleted variant:** must not come back every load. Record the seeds already placed in a small separate key
  `gateledger.seeds.v1` (a JSON list of seeded ids; same treatment as `gateledger.stageBands.v1`, a workspace preference, not
  part of the pipeline document or export). `ensureScrumVariants()` adds a seed only if its id is absent from both the store
  and that list. Delete = gone for good. A clear-site-data reset starts again, which is what a fresh visitor should get.
- **Deleted baseline:** existing behaviour (`ensureScrumBaseline()` re-adds it on every load) is unchanged and is not in this
  spec's scope; flagged as open question 3 because it is inconsistent with the rule above.
- **Edited variant:** never overwritten. A fixed id that exists is left alone, edited or not. No `fixScrum...` repair is added
  for the variants (the baseline's repair functions exist because earlier builds wrote bad copies; the variants have no
  such history).
- **Edited baseline so the group changes** (user renamed the Workflow, or changed Project): the seeded variants stay where they
  were seeded; the user's documents are theirs. Compare shows "No baseline for this workflow" on the variants, the existing
  honest state 7 from ux/35. No special handling.
- **Seeds vs the user's own Project groups:** seeds live only under the group "Example team › Scrum SDLC". They never take a
  user's Project name. The seeding rule in section 3 copies the *baseline's* project, never a user group's, so a user who
  made their own "Scrum SDLC" workflow under another project is not touched. A user who already has their own project literally
  named "Example team" with workflow "Scrum SDLC" would get the variants mixed into it: accepted and negligible; data should
  not build protection for it.
- **A user who already imported their own walk/run into "Example team":** the group would exceed four members and Compare
  shows its existing "a quiet line names any more" overflow. Accepted, no special case (05 §10 Q5 already tells them to
  delete the old walk).

### 5. First screen: exact content and copy

View is Canvas (default). Nothing new is invented; this is what the existing row (decision 73, ux/35) renders for L2.

Header row 2, the breadcrumb: `Example team  ›  Scrum SDLC  ›  L2 · walk`.

Canvas: the walk document, stage-banded by `autoLayout()` as the baseline is.

Bottom comparison row (`#verdictRow`, existing markup and classes `.baseline-row`, `.vr-ref`, `.vr-stat`):

```
Compared with L0 · baseline    [71% cheaper]  [72% fewer human hours]  [33% fewer human touchpoints]  [N oversight gaps · M in the baseline]
```

(71/72/33 are decision 73's verified values; whatever the engine prints is correct.) The cost statement is tinted `--good`
only because it is cheaper, as already built. The oversight statement appears only if both documents carry a risk-marked
in-flow step (existing rule).

**The visible hint to Compare (new, small, optional but recommended):** one text button at the right end of the row,
`Compare all levels`, which calls the same code path as clicking the Compare tab (`setView("compare")`). Rules:
- Shown only when the open document's group has two or more members (so never on a lone user document).
- Style: reuse an existing quiet text/link treatment (no new colour, no accent blue in the row per ux/35; ink text, underline on
  hover/focus, visible focus ring, 32px high, not a filled button). It is navigation, not a statement, so it sits after the
  statements and never takes the green.
- Below 800px it wraps with the row as the row already does.
This answers "should Compare be one click away with a visible hint": it is one click (the tab is already in row 1), and the
hint makes the next step visible without a banner, tooltip or tour.

**The old L0 document (returning user) once variants exist:** the baseline row reads as today ("Baseline - this process as it
runs. Nothing to compare it against." plus the touchpoint count) with one added sentence in the same quiet line
(`#verdictFrameNote`), shown only when the group has other members:
`Open L2 · walk in the Level box to see the saving.` No link, no switch, no banner. If the group has no other members the
line is not rendered and the sentence stays as today.

**Compare view on first open (click the tab):** the existing four-column table (baseline, crawl, walk, run). No new copy.
Existing "Nothing to compare yet" empty state is unchanged; it remains for a user's lone document. The U9 restyle of that box
is a separate item.

### 6. Copy for the seeded documents

The seeded names are derived (`longNameOf()` since the documents are filed), so no name copy is needed. The `purpose` text is
the one already in each JSON. Nothing new to write.

### Do not build in crawl

- No first-run banner, welcome card, tooltip or "take a tour" (non-goal).
- No "reset the examples" command, no seed version field, no seed update mechanism.
- No auto-switching a returning user to the walk.
- Showing absolute counts "12 → 8" in the touchpoint statement, as the target screenshot does ("9 → 5 human touchpoints"). That
  contradicts the decided percentage form (decision 73); see open question 2.

## Acceptance for `data` (one-minute check)

1. Clear site data, open `index.html` from `file://`. One screen shows: breadcrumb `Example team › Scrum SDLC › L2 · walk`,
   the canvas, and the bottom row "Compared with L0 · baseline" with "x% cheaper" and "y% fewer human touchpoints" (both
   non-zero). **This is the U1 line.** No console error.
2. Level select lists L0, L1, L2, L3, each opens, each shows a comparison row (L1 may say "Same human touchpoints", as
   decision 73 recorded).
3. Click Compare: four columns, baseline first, no empty state.
4. Click `Compare all levels` in the row: same view as the tab. Absent on a user's lone document.
5. Returning user: put the old store (only the old baseline, no project) in `localStorage["gateledger.v1"]`, reload. The open
   document is still the baseline, unchanged; the three variants exist under the same group (under "No project" if the
   stored baseline has none); the baseline row shows the added sentence.
6. Delete the walk, reload: it stays deleted. Edit a variant (rename a step), reload: edit kept.
7. A user's own document under another Project is not in the Example team group.
8. Typing in node fields still does not re-render (unchanged; this spec touches no node editing).
9. `node --check` on the inline script; seeded cost and touchpoint figures match what an import of the same JSON prints.

## Shippable now vs later

- **Now:** walk (and crawl, run) as seeds with `project` set; walk opens first on an empty store; additive `ensureScrumVariants()`
  with the `gateledger.seeds.v1` tombstone; the added L0 sentence; the `Compare all levels` text button.
- **Smallest slice:** baseline + walk seeded, walk opens first on an empty store, nothing else (no tombstone key needed if only
  a deleted walk coming back is tolerated; not recommended). That alone passes U1.
- **Later (walk/run stage):** a "reset examples" action, versioned seeds, a one-click "open the walk" link on the L0 sentence,
  counts "12 → 8" in the row, seed data loaded from the `pipelines/*.json` files by a build step (not allowed in crawl).

## Open questions (PM decides; recommended answer first)

1. **Seed all three variants, or walk only?** Recommend all three (baseline + crawl + walk + run = Compare's four columns);
   walk-only is the fallback slice.
2. **Touchpoints: percent or count?** U1 says "y fewer touchpoints"; the target mockup prints "9 -> 5"; decision 73 prints
   "33% fewer human touchpoints". Recommend keeping decision 73's percent (it answers "y fewer" and U1 only needs a saving
   visible) and putting "12 -> 8" in the statement's `title`/`aria-label`. If Kimmo wants the mockup's counts, that is a
   one-line follow-up to the row, not part of this slice.
3. **Deleted baseline comes back every load; deleted variants stay deleted. Make them consistent?** Recommend yes, later:
   put the baseline under the same tombstone rule. Not done now because it changes shipped behaviour of an existing seed.
4. **Variants take the stored baseline's `project` value (not always "Example team").** Recommend yes: it keeps the group
   together for an old store without editing any user document. Alternative (backfill "Example team" onto the old baseline)
   changes the user's open document's breadcrumb and is rejected.
5. **Add `Compare all levels` to the row?** Recommend yes (cheap, no furniture, discoverable). It is cuttable without
   failing U1.
6. **The "ceremony" sentence on the L0 document**: recommend shipping the one added line; if the PM prefers no new text on L0,
   drop it, nothing else depends on it.

## Decided (PM, 2026-11-13)

*Decided by the PM (Kimmo: "PM can decide everything"); Kimmo can overturn any line.*

1. All three variants (crawl, walk, run) ship with the baseline. Walk-only is the fallback if the slice runs long.
2. Keep the percentage in the row; counts ("12 → 8") go in the statement's `title` and `aria-label`. Printing counts in
   the row is a later small item, not U1.
3. Baseline tombstone: later, as its own item (it changes shipped behaviour). Not in this slice.
4. Yes: variants take the stored baseline's `project`.
5. Yes: add `Compare all levels`.
6. Yes: ship the one added sentence on the L0 document.

The figures in this spec are belle's reading; `data` reads them from the engine, never copies them.

```
decidedBy: PM (delegated by Kimmo)
decidedOn: 2026-11-13
```
