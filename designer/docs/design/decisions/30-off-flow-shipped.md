# 30 — Off-flow steps (shipped)

> Owner: data · Date: 2026-09-17
> Built from: [29-off-flow-steps.md](29-off-flow-steps.md) (hal, binding — field design, engine
> changes, validation rules, `legend` text, Scrum baseline fix) and
> [`ux/12-off-flow-marker.md`](../ux/12-off-flow-marker.md) (belle, binding — chip/toggle design).
> Kimmo's answers recorded in decision 29 §9 (2026-09-17): name confirmed as `offFlow`; canvas
> treatment starts as a chip, not a canvas-level grouping; the per-edge-frequency limitation (§8
> item 1, "sprint planning genuinely gates the sprint's work") accepted as a known crawl
> limitation, ship as designed.
> Ships `backlog.md` → BL-007 → B3,
> the last remaining blocker on BL-007a before this fix.

## What shipped

Exactly what both artifacts specified, nothing more.

1. **`config.offFlow`** — `agent`/`augmented`/`tool`/`gate` only (not `trigger`/`output`).
   Boolean, only `true` ever stored, absence means "in the flow." Never inferred from connection
   count, type, stage, `perIteration` or title — set by hand only.
2. **`validatePipeline`** — copies the `mustStayHuman` branch's shape exactly (`config` rebuilt
   key by key). Absent/`null`/`false` → absent, silently. `true` on trigger/output → dropped with
   decision 29 §6.2's exact warning naming the migration path (wire a scheduled trigger into the
   marked step). Any non-boolean value → dropped with a warning. `format` stays
   `gate-and-ledger/v3` — no bump, no migration (decision 29 §6.4).
3. **`DOC_LEGEND.fields`** gained the sentence from decision 29 §6.3, appended after the existing
   `riskMarks` clause.
4. **Engine** — one predicate, `isOffFlow(n)`, read by four flow-graph claims:
   - `computeHandoffsPickups`: `if (isOffFlow(a) || isOffFlow(b)) return;` right after the
     existing `!a || !b` guard — excludes **all** of a marked node's edges, real or invented, from
     both Handoffs and Pickups. `pickupsInByNode` loses those entries for free, which is what
     makes the `waits` flag correct with no separate edit.
   - `flagsFor`: the `dead-end` and `orphan` flags are suppressed when `isOffFlow(n)` — the same
     flow claim in sentence form; leaving them un-suppressed would have traded 7 phantom handoffs
     for 10 phantom findings on the fixed Scrum baseline.
   - `reachesOutputUnchecked`: now traverses flow edges only (`isOffFlow`-filtered), for
     consistency — unreachable on any shipped document (no off-flow agent exists today), so this
     is consistency work, not a bug fix.
   - The Tier-7 pickups/handoffs findings sentence: when any work step is off flow, names how many
     of the work steps the counts were measured over (not the total step count) and says how many
     more "run on their own cadence" and aren't counted — in the author's own frame, with an
     explicit clause so a zero handoff count on a fully-marked document never reads as an
     achievement.
   - Verified unchanged (decision 29 §4): `nodeDesignCost`/`nodeManualCost`/`pipelineTotals`, all
     four Analysis categories, `leverFor`, the ledger bars, `rankNodes`/`autoLayout`, seats and
     breakeven. Confirmed by diffing the Scrum baseline's verdict bar and design-cost figure
     before/after — byte-identical.
5. **UI** (belle's `ux/12-off-flow-marker.md`, followed verbatim): a new
   `.tag-pill.tag-offflow` chip — round (`999px`), outlined, transparent, `var(--text-dim)`/
   `var(--border)`, a leading `↻` glyph (`aria-hidden`) — the fourth cell of the round/square ×
   solid/outline matrix `ux/11` established. **Leads** the collapsed pill row (ahead of cost/
   count/people/must-stay-human/risk-mark chips) and echoes read-only as the **second** child of
   `.node-body` on the expanded card, immediately after the cost chip and before the risk-mark
   echo. A single discrete toggle (`[data-role="offflow-toggle"]`, same push-undo/`renderNodes()`/
   persist path as `must-human-toggle` and `riskmark-toggle`) renders on `agent`/`augmented`/
   `tool`/`gate` cards, grouped between the must-stay-human toggle (where present) and the
   risk-marks section, per belle's crowding-aware ordering convention. No port or edge-rendering
   change — belle's spec concludes the chip alone is sufficient and confirmed this in scope as
   "nothing to build," not left open.
6. **Scrum SDLC baseline seed fix** (decision 29 §5) — the actual bug this feature exists to fix:
   - `refinement`, `planning`, `standup`, `sprint-review`, `retro` each get `config.offFlow: true`.
   - Eight invented edges removed: `story-write→refinement`, `refinement→planning`,
     `planning→ticket-board`, `ticket-board→standup`, `standup→implement`,
     `prod-deploy→sprint-review`, `sprint-review→retro`, `retro→increment` (decision 29 §5.2
     corrected an earlier six-edge undercount — the last two, carrying the sprint-end pair onward
     to the output, were missed the first time).
   - Three real edges added: `story-write→ticket-board`, `ticket-board→implement` (the actual
     handoff the invented chain was standing in for), `prod-deploy→increment` (an honest boundary
     edge — changes no figure, since edges into an `output` count for neither handoffs nor
     pickups).
   - Result: 19 nodes, 14 edges (was 19).

## What was deferred, and why (all explicitly out of scope per decision 29)

- **No per-edge exclusion.** A node with both a real handoff and cadence edges must be split into
  two nodes — `conns` carries no id and no config to exclude selectively (decision 29 §3.2/§1.3).
  This is the per-edge-frequency neighbour BL-006 already deferred.
- **No canvas-level treatment** (a gutter, a band, a backdrop zone for the off-flow set). Kimmo's
  answer to §9 item 5: start with a chip, escalate only if it doesn't read clearly once built and
  looked at. It reads clearly on the fixed Scrum baseline (verified below) — no escalation needed
  for this slice.
- **No port or edge-stroke change** on a marked node with connections still drawn to it (legal,
  never required, never auto-removed — decision 29 §6.5).
- **BL-007a's comparison surface reporting handoffs and off-flow steps as two numbers** — named in
  decision 29 §9 item 7 and carried into `backlog.md` → BL-007a, not designed here.

## Verification

1. `node --check` on the extracted `<script>` block — passes.
2. Headless-Chrome (CDP) exercise of the live app:
   - Switched to the Scrum baseline, confirmed all 5 marked ceremonies show the `↻ Off-flow` chip
     in the collapsed pill row (leading position), confirmed the expanded echo and a pressed
     toggle on the same nodes, confirmed `sprint-start`/`increment` (trigger/output) render no
     off-flow toggle at all.
   - Analysis header read **Handoffs 9, Pickups 7** (previously 14/12) — confirmed by recomputing
     the edge table by hand against decision 29 §5.4 and matching exactly.
   - No new `dead-end`/`orphan` findings appeared for the 5 marked nodes (findings/ledger HTML
     scanned for `dead-end`/`orphan` markers — zero).
   - Verdict bar and design cost (€23,040/sprint), 12 human touchpoints, the Cost concentration
     finding (Implement the story, 60%), and the Seats/breakeven line were byte-identical
     before/after across all runs.
3. Toggled `offFlow` on "Implement the story" (a normal work node, not one of the 5 seeded
   ceremonies): chip appeared/disappeared correctly in both shells; Handoffs/Pickups moved from
   9/7 to 7/5 (traced by hand: `ticket-board→implement` and `implement→review` are each both a
   handoff and a pickup — marking `implement` off-flow removes both edges from both counts, a −2/
   −2 exactly matching what was observed); Undo restored 9/7 and the unmarked state exactly.
4. Round-trip: exported the Scrum baseline (via Copy, clipboard intercepted), confirmed `offFlow`
   present only on the 5 marked nodes, confirmed the legend contains the new sentence, confirmed
   14 `conns`, re-imported the same document with **zero warnings**.
5. Paste-imported a hand-crafted edge-case document covering every row of decision 29 §6.2's
   table: `offFlow: true` on a `trigger` and an `output` (both dropped with the exact specified
   warning), `offFlow: "true"` / `1` / `{}` on a gate (each dropped with "must be true or false"),
   `offFlow: true` on a gate and an agent (both silently accepted) — every warning matched the
   table exactly.

## Docs reconciled in this turn

- `AGENTS.md` — Node rendering (the chip in both shells, the toggle grouping), Seeded examples
  (5 marked ceremonies, 14 edges, the corrected Handoffs/Pickups figures), Export/Import (the
  additive field, its two warnings, no format bump, the downgrade-round-trip caveat), Analysis
  view (`isOffFlow` read by Handoffs/Pickups/waits/dead-end/orphan/unchecked-path and the Tier-7
  sentence; the touchpoint-vs-handoff distinction), Node types (the field's full contract).
- `docs/design/product/pipeline-analysis.md` — §2.2 (Handoffs/Pickups exclude off-flow edges),
  §2.5 (dead-end/orphan suppression), new §2.6a (the marker's own contract, mirroring §2.6's
  shape for `mustStayHuman`), §2.7 (the pickups/handoffs finding's off-flow-aware phrasing), §2.8
  (a new computable-signal row).
- `backlog.md` — B3 marked Fixed, pointing at this decision; BL-007a gained the §4
  touchpoints-vs-handoffs distinction so it doesn't have to rediscover it.
