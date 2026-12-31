# 34 — Tool identity + generated stack board: shipped

> Owner: data · Status: **shipped** · Date: 2026-09-18
> Built from: [`decisions/32-tool-identity-on-nodes.md`](32-tool-identity-on-nodes.md) (data model)
> and [`ux/14-tool-identity.md`](../ux/14-tool-identity.md) (visual/interaction design). Both are
> binding specs; this note records what was actually built and what was deferred, per `AGENTS.md`'s
> "keep the docs true" instruction.

## What shipped

- **Data model** — `config.toolKind` on `tool` nodes only (closed vocabulary matching
  `TOOL_DEFS[].kind`), plus `config.toolModel`/`config.toolRuntime` companions on a step whose
  `toolKind` is `selfhosted_llm`. `agent`/`augmented` nodes gained no field — the board reads their
  existing `config.model`. `validatePipeline` copies the exact table from decision 32 §5.3: unknown
  `toolKind` dropped with a naming warning, `toolKind` on a non-tool type dropped with a warning
  (agent/augmented get the extra "already names its tool in `model`" clause), case/separator
  variants normalized silently, `toolModel`/`toolRuntime` dropped when `toolKind` isn't
  `selfhosted_llm`, an unknown model/runtime id dropped independently. `format` stays
  `gate-and-ledger/v3` — none of the three keys enters a cost formula. `DOC_LEGEND.fields` gained
  decision 32 §5.4's sentence verbatim.
- **Node UI** — `toolKindFieldHtml()`/`toolPairFieldsHtml()` lead the `tool` node's expanded body
  (ahead of the off-flow echo, per ux/14 §1/§2 — row 1 stays fixed, decision 17's rule unbent). The
  self-hosted pairing's two selects appear only when `toolKind === "selfhosted_llm"`, both
  defaulting to the named-absent option (no `llama`/`ollama` preselection — decision 32 §1.5/§8.6,
  a deliberate walk-back of decision 04's old board-card default). All three selects follow the
  discrete `config.model`-style path: push undo → write → full `renderNodes()` → `persist()`.
- **Collapsed chip** — `toolKindChipHtml()`, a plain `.tag-pill` (the cost/count/people family, not
  risk-mark or off-flow's families), placed in `pcardTagsHtml()` right after off-flow and before
  cost. Absent entirely when unset. No expanded-shell echo (ux/14 §4 — the `<select>` itself is the
  confirmation).
- **Generated board** — `renderStageBoard()` fully replaced: five coloured lanes reusing
  `--stage-*`/`--stage-*-bg` tokens, an "unplaced" region below a divider (shown only when
  non-empty), a quiet unidentified-count line (`boardUnidentifiedNoteHtml()`, never a warning, never
  naming which tool), and an empty state matching `.analysis-empty`'s register. Cards group by
  `(identity, lane)` exactly per decision 32 §3.2's `cardKey` pseudocode (`boardIdentityOf`/
  `boardCardKey`), one shared card shape for both tool and model identities (distinguished by a
  "Tool"/"Model" text eyebrow only), click-to-expand revealing per-step jump buttons that reuse
  `jumpToNode()`/`.node-jump-highlight` verbatim. No cost figure anywhere on the board.
- **Removed entirely**: `toolBoard` state, `TOOLBOARD_KEY`/`gateledger.toolboard.v1`,
  `saveToolBoard()`/`loadToolBoard()`/`newToolId()`/`defaultToolBoard()`, `startToolDrag()`,
  `renderToolPalette()`, the old `renderStageBoard()`'s drag-and-drop implementation, the
  `#toolPalette` markup, and the `.stage-column`/`.tool-card`/`.drag-ghost` CSS. The
  `.stage-band.drop-target` CSS (canvas stage bands, a different feature) was **not** touched —
  decision 32's caution about that shared rule name held; the comment referencing the now-deleted
  `startToolDrag()` was updated to point at the canvas drag handler that actually owns it.
- **Scrum baseline seed** — all 5 `tool` nodes gained `config.toolKind` exactly per decision 32
  §6.1: `ticket-board` → `custom`, `ci`/`staging-deploy`/`prod-deploy` → `ci`, `alerting` →
  `sentry`. Verified (see below) this produces the documented 4-card, 3-lane board with Plan empty.

## What was deferred

Nothing from either spec was deferred — both marked this a single crawl-safe slice ("ship it
together, don't ship half a card shape"), and it shipped whole.

## Verification

- `node --check` on the extracted `<script>` block: clean.
- Node-harness regression tests (no browser available in this environment; see the parent
  conversation's final report for the full caveat) against the Scrum baseline seed:
  - `boardIdentityOf`/`boardCardKey` grouping produces exactly **4 cards across 3 lanes**
    (`custom:… @build`, `ci@test` ×2 steps, `ci@deploy`, `sentry@operate`) — matches decision 32
    §6.2 and ux/14 §8.2's worked example precisely, Plan lane empty.
  - Round-trip export → `validatePipeline` re-import: zero warnings, `toolKind` values preserved.
  - Malformed case (`toolKind` on an `agent` node): warned and dropped, exactly the table in
    decision 32 §5.3.

## Docs reconciled in the same turn

- `AGENTS.md` — Export/Import, Node rendering, Node types, and Tool stack board sections rewritten
  to describe the shipped shape (see the diff to that file alongside this commit).
- `backlog.md` — BL-011 marked shipped.
