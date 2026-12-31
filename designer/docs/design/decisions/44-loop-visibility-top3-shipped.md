# 44 — ux/17's top 3 (Checkpoints row, EXTRA-minutes echo, readable readme), shipped

> Owner: data · Date: 2026-09-25 · Status: shipped.
> Built from: [../ux/17-loop-visibility-and-legibility.md](../ux/17-loop-visibility-and-legibility.md)
> (proposals P1, P2, P3, approved by Kimmo, 2026-09-25) and
> [decision 41](41-level-definitions.md) §6.6 (addendum A2). P4 (level-conformance findings) was
> explicitly **not** authorized and is untouched.

## What shipped

### P1 — Compare: "Checkpoints (in the flow)" row

- `index.html`: `isCheckpoint(n)` — a pure predicate, `isHumanType(n.type) && !isOffFlow(n)`,
  matching decision 41 §3.1's checkpoint definition exactly. Placed next to `isOffFlow()`.
- `renderCompare()`: a new row, "Checkpoints (in the flow)", directly under "Human touchpoints" in
  the "Who's in this process" band — same plain `.compare-cell`/`<span class="v">` markup, no
  colour coding (decision 33 §2.1 unbroken). One `.compare-row-note` caption underneath, stating
  the definition in place, per ux/17 P1's exact wording.
- No new engine function, no schema/format change — filters `d.p.nodes` already read by every
  other Compare row.

### P2 — `EXTRA minutes` echo on the card, and one Cost finding

- `extraMinutesOf(n)`: reads a `config.fields` entry labelled exactly `EXTRA minutes`
  (case-insensitive, trimmed — same convention as `roleOf()`/`Typical role`). Returns the parsed
  number only when finite and > 0; a malformed (non-numeric, zero or negative) value reads as
  absent — never priced, never scolded, never crashes. This was a deliberate reading of ux/17,
  which is silent on malformed values: since P2 is display-only and changes no formula, "absent"
  was the one non-committal answer available; flagging this interpretation for confirmation rather
  than inventing a validation rule ux/17 didn't ask for.
- **Card echo** (`extraMinutesEchoHtml()`): one `.node-tip-small` line under the `manualMinutes`
  input on **every** gate/augmented card, off-flow ones included — no `offFlow` filter, per A2
  §6.6.4's explicit instruction. Read-only, changes no formula. Patched live from the `kv-label`/
  `kv-value` input listeners (mid-keystroke, no `renderNodes()`), the same shape as the existing
  people-hint patch — so editing the declared field's own value or label keeps the echo in sync
  without losing focus.
- **Cost finding**: one more card in the existing findings list (`findingsHtml()`, Tier 5b, between
  "kept human by decision" and the structural flags), summing `stepHumanCost()` restricted to the
  declared `EXTRA` fraction of `manualMinutes` (augmented steps priced at their own `humanShare`,
  same known gap A2 §6.6.3 names and doesn't resolve) over every gate/augmented step with a
  positive declared value, off-flow included. Wording follows HAL's fix: **"(N steps)"**, not
  "(N checkpoints)" — an off-flow step declaring `EXTRA` isn't a checkpoint under A2.
- CSS: `.extra-minutes-echo:empty{ display:none; }`, matching the `.offflow-echo`/`.riskmark-echo`
  precedent — silent when nothing is declared.

### P3 — "About this file" panel

- One `.icon-btn`, "About this file", at the quiet end of the topbar (its own group, after
  Export/Save), title text naming what it does.
- One `.sheet-backdrop`/`.sheet` panel (`#aboutSheet`), reusing the paste-sheet's exact modal
  chrome — new `.sheet-wide` modifier (760px vs 680px) and a read-only `<pre class="mono">` instead
  of a textarea. Populated from `document.getElementById("readme").textContent` on open — the
  literal spec text, not a re-authored help screen. One Copy button (same `copyText()`/
  `legacyCopy()` path Copy-pipeline already uses). Closes on the Close button, backdrop click, or
  Escape (added to the existing Escape-key handler alongside paste/note sheets).
- No schema, no data change — renders text that already exists in the file.

### A2 text (decision 41 §6.6.5)

- `#readme` script, procedure step 4: replaced with the five-line A2 version ("EXTRA, allowed on
  any gate or augmented step, off-flow ones included… that step's manualMinutes…"), per
  in-file-readme.md §2/its header instruction 1.
- `DOC_LEGEND.level`'s `EXTRA minutes` sentence: replaced "on a checkpoint" with "on any gate or
  augmented step, off-flow ones included", per in-file-readme.md's header instruction 2. Verified
  exactly one occurrence of the new sentence and zero of the old, and the decision-33 `+=` append
  still reads correctly after it (untouched).
- The "Across all variants" sentence and the checkpoint/approval definitions were left alone, as
  instructed — A2 doesn't touch them.

## Verified

- `node --check` on the extracted `<script>` (no `type` attribute): passes.
- jsdom harness (`jsdom` installed to a scratch dir, not the repo — no `package.json` added) loaded
  the real `index.html`, ran the actual script body, and drove the UI through its own DOM/click
  handlers (no internal bridge — Paste sheet, view toggle, node cards, About sheet):
  - Imported `02-scrum-sdlc-baseline.json`, `04-scrum-sdlc-crawl.json`, `05-scrum-sdlc-walk.json`
    (as they exist on disk today, already A1/A2-repriced per decision 41 §6.6.6): all three close
    the Paste sheet with no warnings message shown — zero warnings for each.
  - Compare view, with baseline + crawl + walk in one group (grouped live by `process`): the new
    "Checkpoints (in the flow)" row reads **baseline 7, crawl 7, walk 5**. Crawl 7 / walk 5 match
    the task's expected values and decision 41 §6.6.6 exactly. **Baseline also reads 7** — not an
    error: the Scrum baseline has 12 gate steps, 5 of them off-flow (`refinement`, `planning`,
    `standup`, `sprint-review`, `retro` — AGENTS.md's own seed description), so `12 − 5 = 7`
    checkpoints, coincidentally equal to crawl's count. Decision 41 §3.4 says baseline "sits
    outside the ordering" — this row still shows its number, per P1's spec ("shows the number,
    never judges it"), it's simply not part of the crawl>walk>run comparison claim.
  - The caption note renders under the row, full width, correct wording.
  - EXTRA-minutes card echoes: crawl shows 6 echoes (PO edits/approves, dev review, peer review, QA
    sign-off, QA+dev regression review, on-call decision) with the JSON's own declared values (5,
    45, 10, 10, 10, 10 min); walk shows 7 (the same five checkpoints at walk's own values, plus the
    two off-flow ceremonies `refinement` (5 min) and `standup` (2 min)) — matching decision 41
    §6.6.6's "6 of 7 checkpoints" (crawl) and "all five checkpoints and … refinement and standup"
    (walk) exactly.
  - Cost-axis "extra-minutes" finding: crawl reads **€1,092/sprint … (6 steps)**; walk reads
    **€1,296/sprint … (7 steps)** — both equal decision 41 §6.6.6's own stated totals (910 and
    1,080 person-min repriced at these exact sprint figures) to the cent.
  - About panel: hidden before click, visible after, `textContent` matches the `#readme` script's
    `textContent` (5,526 chars), contains the new A2 step-4 wording, closes on the Close button.
  - `DOC_LEGEND.level` string: exactly one occurrence of the new A2 sentence in the file, zero of
    the retired one.
- CSS brace count balanced (535/535) after the new rules; no visual browser-pane check was
  possible this session (headless Chrome couldn't create a sandboxed user-data directory here) —
  the jsdom harness, driving the real DOM/handlers rather than an internal bridge, is the
  substitute, as prior decision logs in this project have also noted.

## Deferred (not built, not asked for)

- **P4 — level-conformance findings** (decision 41 §5, ux/17 P4): explicitly not authorized this
  turn. The arithmetic (`isCheckpoint()` from P1, `mustStayHuman`, per-level predicates) is
  crawl-safe, but building the judgment itself ("is this really a crawl?") needs Kimmo's own
  go-ahead, per decision 41 §5 and ux/17's own hand-off note.
- **P2's §6.5 follow-ups beyond the echo/finding**: the Compare "Extra human time (declared)" row
  (decision 41 §6.5 P2) and `config.extraMinutes` as a real, priced field (§6.5 P3, a format-bump
  question) — neither was asked for this turn; only the card echo and the one Cost finding were.
- **`.claude/agents/hal.md`'s A2 clause** (in-file-readme.md §4): staged, not applied — agent
  configuration change, needs Kimmo's own go-ahead, not `data`'s to make.
- **A literal browser-pane screenshot**: the sandbox couldn't launch a fresh headless Chrome
  profile in this session (`Failed to create a unique user data directory`); the jsdom harness
  driving real DOM events is the substitute, matching decision 42's own noted gap.
- **The terminology pass** (pipeline → workflow, Workflow view → Canvas): explicitly out of scope
  per this task's own instruction — current wording kept everywhere in this change.
