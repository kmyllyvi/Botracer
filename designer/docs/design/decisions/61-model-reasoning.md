# 61 — Model reasoning replaces the Model select on agent/augmented cards

Date: 2026-10-06. Built from: Kimmo's chat request (confirmed as the approved artifact by the
coordinator): change "MODEL - Claude OPUS" to a generic "MODEL REASONING: low/med/high"; a replace,
not side by side.

## Shipped
- New optional `config.modelReasoning` (`"low" | "med" | "high"`), agent and augmented only, written
  only when set. Key is deliberately **not** `config.reasoning`, which already holds the free-text
  step note (note button, Analysis gap rows).
- Card: "Model reasoning" `<select>` with "— not stated —" (`reasoningFieldHtml()`), discrete path
  (push undo, write/delete, `renderNodes()`, `persist()`). The Model select is no longer rendered.
  New steps start with no reasoning.
- `validatePipeline` copies it explicitly; `medium` and case/space variants accepted silently;
  unknown value dropped with a warning. `format` stays `gate-and-ledger/v3`; no migration.
- Display: `nodeDescText()` shows only `Reasoning: {level}` (empty when not stated);
  `agentModelDisplayText()` shows that, else the tool identity, else `—`. Follow-up fix the same day:
  the first build fell back to `config.model` text, which contradicted the expanded card (Kimmo
  saw "Claude — Opus-class" collapsed beside "not stated" expanded), so the fallback was removed.
  `config.model` text is no longer displayed on cards or the inspector row.
- `DOC_LEGEND.fields` and the in-file readme each gained one sentence.
- Checks: `node --check` clean; node `vm` harness with a stubbed DOM confirmed import variants,
  warning, card markup and description; Scrum seed totals identical before/after (design 23040,
  baseline 24318).

## Unchanged on purpose
`config.model`, `MODELS`, `MODEL_PRODUCT`, `model` validation, every pricing path.

## Deferred / notes
- Real-browser click-through not done (headless Chrome would not start in the sandbox).
- `config.model` can no longer be set from the card; the dead `modelFieldHtml()` and the `model`
  change handler remain in code. Remove later if the choice sticks.
- `modelReasoning` on non-agent/augmented types is dropped silently (not warned).
- Reasoning does not drive pricing; no mapping to model tiers (that would be inference).

## Doc drift
AGENTS.md: one paragraph appended after the `agentModelDisplayText()` sentence stating the above.
