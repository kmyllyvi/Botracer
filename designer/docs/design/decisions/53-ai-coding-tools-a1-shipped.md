# 53 — AI coding tools as step identity, slice A1: shipped

> Owner: data · Status: **shipped (slice A1 only)** · Date: 2026-09-28
> Built from: [`50-ai-coding-tools-as-step-identity.md`](50-ai-coding-tools-as-step-identity.md)
> (binding, Kimmo's calls at the top override the body). Trigger:
> `backlog.md` → BL-014g.

## What shipped

Slice A1 only — the contract, validator, board and legend. No card controls, no "— not stated —"
select, no creation picker (slice A2, waiting on a `belle` spec). No seat→tool link (slice B,
waiting on Kimmo per his own call #2).

1. **`TOOL_DEFS`/`AI_TOOL_KINDS` widened.** `copilot` (GitHub Copilot) and `v0` were added per
   decision 50 §1.1; Kimmo's 2026-09-28 call at the top of that decision widened the list further
   to also add `windsurf` (Windsurf) and `lovable` (Lovable), both in `AI_TOOL_KINDS`. Final:
   `AI_TOOL_KINDS = ["claude","codex","cursor","copilot","v0","windsurf","lovable","custom"]`.
   `claude`/`codex`'s tips were reworded per §1.2 (a place work happens, not a model). Placeholder
   glyphs were added to `TOOL_ICONS` for all four new kinds, same hand-drawn, non-logo style as the
   rest of the map.
2. **`validatePipeline` implements every row of decision 50 §5.3**, verified line by line against
   real documents under plain Node (see Verification):
   - agent/augmented `toolKind` is now legal when it's in `AI_TOOL_KINDS` — stored silently.
   - agent/augmented `toolKind` naming a known-but-out-of-subset tool (`slack`, `linear`, `github`,
     `sentry`, `gdrive`, `ci`, `selfhosted_llm`) is dropped with a warning naming the escape hatch
     (a tool step, or `model: "Open-source, self-hosted"` for the self-hosted case).
   - agent/augmented `toolKind` naming nothing this build knows is dropped with a warning pointing
     at `custom` + `toolName` (tool steps keep their existing "put it in the title" wording).
   - gate/trigger/output `toolKind` is dropped with the original, unchanged wording.
   - the old agent/augmented warning ("already names its tool in `model`") is gone.
   - `config.toolName` is new: a trimmed 1–60 char string, meaningful only when `toolKind` is
     `"custom"` (tool, agent or augmented) — copied explicitly in the `config` key-by-key rebuild,
     with the dropped/truncated/silent-when-blank rules decision 50 specifies.
   - `config.model` on agent/augmented is now genuinely optional: absent/blank stays absent
     (nothing invented); an unmatched string is **dropped, left absent**, with a warning — it no
     longer silently becomes `MODELS[0]` ("Claude — Sonnet-class").
   - `config.api` falls back to the matched model's price, then to `MODELS[0].api` — silently in
     subscription mode (the figure enters no formula there), with a warning in `api` mode ("no
     model or api price given — priced at the placeholder ¤0.03 per run").
3. **The engine still prices `mode`/`api`, never the tool or model name** — `stepModelCost()` was
   already reading `config.api` directly and needed no change.
4. **Tool stack board**: `toolboardIdentityOf()` now reads a `tool` step exactly as before, and an
   agent/augmented step's own `toolKind` first (a `custom` card only when `toolName` is set — the
   model never gets a card once a tool is named), falling back to `MODEL_PRODUCT[model]` only when
   no `toolKind` is set (old documents, unchanged). `boardIdentityOf()`'s custom branch now reads
   `toolName || title` (was `title` only), shared via a new `normalizedCustomName()` helper.
   `toolboardIdentityLabelIcon()`'s custom branch and `toolIdentityLabel()`'s custom branch follow
   the same `toolName || title` rule. `toolboardUnidentifiedCount()` was simplified to `contribs
   .filter(n => toolboardIdentityOf(n) === null)` scoped to tool/agent/augmented — one rule,
   so it can't drift from which cards actually get built.
5. **Every reader of `config.model` now tolerates absence**: `toolIdentityLabel()`'s agent/
   augmented branch returns `""` instead of `undefined`; a new `agentModelDisplayText()` backs the
   inspector's covered/API row (model if known, else the tool's label, else "—" — never
   "undefined", never a thrown error); the legacy subscription-prefill handler
   (`btnAddSubscription`) now only counts a step toward "most common covered model" when it
   actually has one, so an unset model can't manufacture a `coveredModels["undefined"]` key.
6. **`DOC_LEGEND.fields` and the in-file readme** updated per decision 50 §5.4: the fixed-list
   clause gained `copilot`, `v0`, `windsurf`, `lovable`; the old closing sentence ("Agent and
   augmented steps carry no toolKind…") was replaced with the paragraph decision 50 specifies,
   naming `toolKind` as the product and `model` as optional. The readme's "Full spec" section
   gained one line naming the same fact for a reader with only the file.

## Interpreted, not specified

- **New-node prefill (Kimmo's call #3, "stop pre-filling Claude — Sonnet-class") is deferred to
  A2, not built here.** Decision 50 places this fact under §2.3/§9 Q3 as a contract statement (an
  imported document never invents a model), but the *visible, on-canvas* half — a freshly added
  agent/augmented node showing no model selected — is inseparable from §6 item 2's "the model
  `<select>` gains a named-absent '— not stated —' option," because without that option the
  browser silently defaults the `<select>` to its first `<option>` (`MODELS[0]`, Sonnet-class):
  the card would visually show Claude selected while `config.model` is actually unset — a false
  affordance that reads worse than today's honest (if inflated) default, and is explicitly a
  `belle` UI call. `addNode()` was left untouched; the import-side rule (never invent a model on
  read) is fully shipped regardless, since it lives entirely in `validatePipeline`.
- **The "known tool outside `AI_TOOL_KINDS`" warning wording** (§5.3's `slack` example: "If the
  step posts to Slack, add a tool step for that") was generalised to name whichever tool actually
  triggered it (`TOOL_DEFS[].label`), since the same branch also has to cover `linear`, `github`,
  `sentry`, `gdrive`, `ci` — decision 50 gives one worked example, not five, and asked for no
  vendor/model compatibility table, so a generic templated sentence was the reading that stayed
  inside scope.
- **`config.api`'s fallback for subscription mode with no model and no `api`** isn't spelled out
  row-by-row in §5.3 (the table's placeholder-warning row is scoped to `mode: "api"`). Read decision
  08 §1.3 ("a missing field never makes a design cheaper") together with §2.4's "the engine prices
  `mode`/`api`, never the tool name": subscription mode ignores `api` entirely in `stepModelCost()`,
  so writing `MODELS[0].api` there silently (no warning) keeps a real number in the exported
  document without inventing a cost or noise nobody can act on.

## Verification

- `node --check` on the extracted `<script>` block: clean.
- No interactive browser session was available to this build (no browser-automation tool in this
  agent's toolset) — verification instead ran the exact, unmodified functions extracted verbatim
  from `index.html` (`validatePipeline`, `readDocument`, `toolboardIdentityOf`, `boardIdentityOf`,
  `normalizedCustomName`, `toolIdentityLabel`, `toolboardIdentityLabelIcon`, `agentModelDisplayText`,
  `pipelineTotalsOf`, `subscriptionSummaryOf`, `modelByName`) under plain Node, against real data,
  with a permissive DOM/`localStorage` stub standing in for the browser so the file's load-time
  init runs without throwing (same method as decision 51's verification).
- **Criterion 7 (back-compat, verified by numbers).** `02-scrum-sdlc-baseline.json`,
  `04-scrum-sdlc-crawl.json`, `05-scrum-sdlc-walk.json`, the in-app `scrumBaselinePipeline()` seed,
  and the **unmodified** trial document (`trial-a-dev-baseline.json`) each import with **zero
  warnings**. Design totals, baselines and seats-vs-API figures were diffed against the identical
  harness run over the pre-change build (`git show HEAD:index.html`) — every figure is
  byte-identical:
  - Trial document: design `4125/month`, baseline `9708.33/month`, `seatTotalPerMonth 60`,
    `coveredApiTotal 0.87`, breakeven kind `comparison-only` — same before and after.
  - `02` (baseline): design `23040/sprint`, baseline `24318/sprint` — same before/after.
  - `04` (crawl): design `15922.42/sprint`, baseline `25410/sprint` — same before/after.
  - `05` (walk): design `14904.42/sprint`, baseline `25614/sprint` — same before/after.
  - The trial's board still shows exactly `product:gpt@build` (1) and `claude@build` (2), plus the
    two `custom:` cards for Aikido/Vercel — nothing was inferred from its titles.
- **Criterion (c), the Scrum SDLC seed is byte-identical**: covered by the same before/after diff
  above (figures and board identities match exactly; the seed carries no `toolKind`/`toolName` on
  any agent/augmented step, so slice A1 has nothing to change there).
- **Criterion 8, the Trial-A remap.** A hand-edited copy —
  `pipelines/06-trial-a-vibe-coded-baseline.remapped.json` — sets
  `ui-v0.config.toolKind = "v0"` (model removed), `build-cursor.config.toolKind = "cursor"` (model
  removed), `claude-review.config.toolKind = "claude"` (model kept). It imports with **zero
  warnings** (all three steps are `mode: "subscription"`, so the api-placeholder warning correctly
  doesn't fire). Board, no level filter applied: `v0@build` (1), `cursor@build` (1), `claude@build`
  (1), plus the same two `custom:` cards for Aikido and Vercel — **no `product:gpt` card**, and the
  unidentified count is 0. The design total is unchanged at `4125/month`. The seats-vs-API
  comparison (`coveredApiTotal`) moves from **€0.87 to €0.90/month** exactly as decision 50 §7 item
  8 predicted (the v0 step's placeholder `api` price moves from GPT's 0.025 to the table's 0.03,
  since `v0` carries no price of its own — the deferred tool-price-table gap, §7/§8.1, working as
  described, not a bug). Re-validating the already-validated pipeline (simulating export →
  re-import) confirms `toolKind` is written on all three steps, `model` only on `claude-review`, an
  explicit `api: 0.03` on all three, and **zero warnings** on the second pass.
- **Criterion 9, api mode with no model and no `api`.** A synthetic agent step
  (`{ toolKind: "cursor", mode: "api" }`, no `model`, no `api`) imports with **exactly one**
  warning ("no model or api price given — priced at the placeholder €0.03 per run…"), is priced at
  `MODELS[0].api × count`, and a re-import of the resulting document (which now carries an explicit
  `api: 0.03`) produces **zero** warnings.
- **The full §5.3 table** was additionally exercised row by row with synthetic nodes (new kinds
  `windsurf`/`lovable`; a known-but-out-of-subset kind on agent, both the generic wording and the
  `selfhosted_llm` special case; an unknown string; `toolKind` on `gate`; `custom` with and without
  `toolName`; `toolName` present with a non-`custom` `toolKind`; a blank `toolName`; a `toolName`
  over 60 characters; an unmatched `model` string; `model` absent under `mode: "subscription"`;
  `toolModel`/`toolRuntime` present without `selfhosted_llm`; `toolKind: "copilot"` and
  `toolKind: "custom"` + `toolName` on a plain `tool` step) — every case produced exactly the
  warning (or silence) decision 50 §5.3 specifies.

## What was deferred, and why

Everything decision 50 §7 names as deferred stays deferred here: a tool price table, `selfhosted_llm`
on agent steps, `toolKind` on gate steps, a model/tool compatibility table, per-line breakeven.
Additionally, and specific to this build:

- **Slice A2** (the `belle`-specified card controls: the "Tool" `<select>` on agent/augmented
  cards, the model select's "— not stated —" option, the collapsed-card chip, the creation picker,
  the title-default guard) — not built. `addNode()`, `nodeBodyHtml()`'s agent/augmented branches,
  `toolKindChipHtml()` and `nodeDescText()` are all untouched. A document with `toolKind` set on an
  agent/augmented step imports and prices correctly and shows up on the Tools board; there is
  simply no on-canvas way yet to set that field by hand, or to see it on the node card itself.
- **Slice B** (seat→tool link, `subscriptions[].toolKind`) — waiting on Kimmo per his own call #2
  ("don't build it until Kimmo has seen the re-mapped Trial-A board"). Not built, not implied.
- **New-node prefill change** — see "Interpreted, not specified" above.

## Docs reconciled in the same turn

- `AGENTS.md`:
  - **Node types**: the `toolKind` paragraph widened to name agent/augmented via `AI_TOOL_KINDS`,
    the new kinds, `toolName`, and the removal of "agent/augmented carry no toolKind." The
    `augmented` paragraph's mention of `config.model` now notes it is optional there too.
  - **Export/Import**: the `format` stays `gate-and-ledger/v3` bullet gains decision 50's contract
    (never inferred, `toolName`, the optional `model`, the `api` placeholder rule).
  - **Tool stack board**: the identity-resolution order (§3) and the model-only fallback via
    `MODEL_PRODUCT` are now described for both identity sources.
- `backlog.md`: BL-014g's status line updated — A1 shipped here; A2 waits on a `belle` spec; slice
  B waits on Kimmo having seen the remapped board.
- Decision 32: a status note added — §1.4 and the agent/augmented row of §5.3 are superseded by
  decision 50.
