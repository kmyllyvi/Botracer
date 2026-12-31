# 10 — Remove vestigial agent-node "+ Human co-owner" toggle

**Date:** 2026-09-14
**Built from:** standalone cleanup instruction from Kimmo (not a design artifact) — the
`augmented` node type (`docs/design/decisions/03-augmented-node.md`) had already superseded
this toggle's purpose with real cost math, and Kimmo confirmed removal directly.

## What shipped

Removed the cosmetic `config.humanInLoop` toggle from agent nodes:

- `config.humanInLoop` field: no longer set on node creation, no longer read/validated on
  import (`validatePipeline`).
- The `+ Human co-owner` / `Human co-owner` toggle button in the agent node body
  (`nodeBodyHtml`) and its click handler (`data-role="human-toggle"`).
- The `.node-icon-badge` badge rendered on the node icon when the toggle was active
  (`nodeIconHtml`), and the now-unused `.node-icon-badge` / `.human-toggle-btn` CSS rules.

The toggle predated the `augmented` node type and had zero effect on cost, touchpoint
counting, or any other part of the cost engine — it only rendered a badge icon. Keeping it
alongside `augmented` (which actually prices and counts the human via `humanShare` /
`manualMinutes`) was misleading: an agent node could claim a "human co-owner" for free while
`augmented` is the real mechanism for a shared human+AI step.

## What was deferred

Nothing — this was a pure removal, no replacement behaviour requested or implied. The
`augmented` node type and the `gate` node type are untouched.

## Verification

- Confirmed via grep that no references to `humanInLoop`, `human-toggle`, `human-toggle-btn`,
  `Human co-owner`, or `node-icon-badge` remain in `index.html`, `AGENTS.md`, or
  `docs/design/README.md`.
- `node --check` on the extracted `<script>` block passes.
- No mentions of `humanInLoop` existed in `DOC_LEGEND` / `pipelineDoc` / the exported schema
  description, so no doc/schema drift to reconcile.
