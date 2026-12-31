# 50 — AI coding tools as step identity: where the work runs, then (optionally) which model

> Owner: hal · Status: **binding design decision, Kimmo's calls recorded, nothing shipped** · Date: 2026-09-28
> Builds: `data`. Slice A1 (contract, validator, board, legend) needs no `belle` pass; slice A2
> (card controls, creation picker) needs a short `belle` pass first (§6). Slice B is separable (§4).
> Wording: `belle` owns every final UI string. Warning texts below are claim specifications.
> Trigger: `backlog.md` → BL-014g, decided by Kimmo 2026-09-28, binding:
> *"Cursor needs to be its own tool, same as anything similar for AI augmented programming
> (specific models are nice to haves)."* This doc turns that into a contract. It does not re-argue it.
>
> **Kimmo's calls, 2026-09-28 (binding, override the text below where they differ):**
> 1. **Wider list now:** besides `copilot` and `v0`, add **`windsurf`** (Windsurf) and **`lovable`**
>    (Lovable) as first-class `TOOL_DEFS` entries, both in `AI_TOOL_KINDS`. Bolt, Replit and the rest
>    still go through `custom` + `toolName`.
> 2. **Seat → tool link (slice B): wait.** Don't build it until Kimmo has seen the re-mapped Trial-A board.
> 3. **Stop pre-filling "Claude — Sonnet-class"** on new agent/augmented steps. The model starts "not stated".
>
> **Reverses in part:** [`32-tool-identity-on-nodes.md`](32-tool-identity-on-nodes.md) §1.4 (no
> `toolKind` on agent/augmented) and its §5.3/§5.4 rows that enforce it. Everything else in 32, and
> all of [`43`](43-process-level-tool-stack-shipped.md), [`46`](46-tool-identity-at-creation.md),
> [`ux/18`](../ux/18-process-level-tool-stack.md) (incl. §5.4 "Claude, never Claude Code") stands.
> Keeps: [`08-pipeline-subscriptions.md`](08-pipeline-subscriptions.md) §1.3 (*leaving a field out
> never makes a design cheaper*) and §1.5 (steps are not linked to seat lines).
> Checked against `index.html` 2026-09-28: `TOOL_DEFS` (1670), `MODELS` (1717), `modelByName`
> (2023), `validatePipeline` agent/augmented branch (2352–2370) and `toolKind` branch (2465–2499),
> `DOC_LEGEND.fields` patch (2657), `addNode` (3033), `boardIdentityOf` (3061),
> `MODEL_PRODUCT`/`toolboardIdentityOf` (3123–3139), unidentified count (3171–3172), `nodeDescText`
> (3622), model `<select>` (3715/3735) and handler (4073), `stepModelCost` (4506),
> `subscriptionSummaryOf` (4692), the inspector's covered-step row (4900), in-file readme (2–91).

---

## Finding

Decision 32 §1.4 kept `toolKind` off agent/augmented steps because `config.model` "already names
their tool," and two names for one fact can disagree. The Trial-A trial showed that premise was
wrong: **the model and the product the work happens in are two different facts.** Cursor runs
Claude, v0 runs its own models, and the team pays for Cursor and v0, not for "Sonnet-class". With
only `model` available, an honest author had to write "Claude — Sonnet-class" on the Cursor step and
"GPT — mainstream" on v0. The Tools board then showed Claude and GPT, and two of the three seat lines
named products that appear nowhere on it.

Two facts need two fields. They can't disagree about the same thing because they aren't about the
same thing. Kimmo's call fixes which one leads: **the tool is the step's identity and the model is an
optional detail.**

---

## 1. Vocabulary: extend `TOOL_DEFS`, don't start a second list

One vocabulary, one field name, one identity space on the board. A new list would give the board two
ways to spell "Cursor". It would also lose what makes this cheap: a `tool` step and an agent step
that both say `cursor` already merge into one card through the existing code path.

### 1.1 `TOOL_DEFS` after this decision

| `kind` (wire, frozen) | Label | Status | Legal on |
|---|---|---|---|
| `claude` | Claude | existing; **tip reworded** | tool, agent, augmented |
| `codex` | Codex | existing; **tip reworded** | tool, agent, augmented |
| `cursor` | Cursor | existing | tool, agent, augmented |
| `copilot` | GitHub Copilot | **new** | tool, agent, augmented |
| `v0` | v0 | **new** | tool, agent, augmented |
| `custom` | Custom tool | existing; gains `toolName` (§2.2) | tool, agent, augmented |
| `slack` `linear` `github` `sentry` `gdrive` `ci` `selfhosted_llm` | unchanged | unchanged | **tool only** |

The subset legal on agent/augmented is one constant, `AI_TOOL_KINDS = ["claude", "codex", "cursor",
"copilot", "v0", "custom"]`. It filters `TOOL_DEFS` and is not a second vocabulary. `TOOL_DEFS`'
shape doesn't change.

**Why these two additions and no others.** Decision 32 §5.2 still binds: kinds are frozen wire
names the moment they ship, and the list grows only when Kimmo's own processes reach for a tool.
**v0** has evidence (Trial-A). **Copilot** is the most widely deployed AI coding seat there is, and
leaving it out would make the list look arbitrary to any outside reader. Windsurf, Lovable, Bolt,
Replit, JetBrains AI and the rest go through `custom` + `toolName` for now, and each still gets its
own card. Adding one later is additive and free. Removing one never is. (§9 Q1.)

**`copilot` vs. the `type` alias.** `TYPE_ALIASES` maps `type: "copilot"` to `augmented`. That's a
different key, so the code can't confuse the two. The label "GitHub Copilot" keeps a reader from
confusing them too. Microsoft 365 Copilot is a different product and goes under `custom`.

### 1.2 `claude` and `codex`: the product/model blur, settled

The wire names can't change (32 §5.2). Their meaning gets pinned. Only the tips move, and tips are
free display strings.

- **`claude` = Anthropic's Claude products as a place work happens**: the Claude apps, Claude Code,
  or the API. It is **not** "the Claude model". That is `config.model`'s job. ux/18 §5.4's rule
  holds: the card reads "Claude", never "Claude Code", because the document doesn't say which Claude
  surface ran the step. Tip: *"Anthropic's Claude: the apps, Claude Code, or the API."* A separate
  `claude-code` kind was considered and refused. It would split one seat into two cards and reopen a
  ux/18 decision Kimmo already made.
- **`codex` = OpenAI's Codex coding agent** (CLI, IDE, cloud). Tip: *"OpenAI's coding agent: CLI,
  IDE or cloud."*
- `MODEL_PRODUCT` keeps mapping both Claude tiers to `claude`, so a model-only step and a
  `toolKind: "claude"` step land on the same card. That's correct, because both say "done in Claude".

### 1.3 Escape hatch

`toolKind: "custom"` + `config.toolName` (§2.2). On agent/augmented the title can't serve as the
tool's name the way it does on `tool` steps: an agent's title is the task ("Backend built by
prompting…"), not the product. So the name needs its own field.

---

## 2. Field shape on agent/augmented

### 2.1 `config.toolKind`: reused, widened

| | |
|---|---|
| Key | `config.toolKind` (same key as tool steps; no `surface`, no second name) |
| Values on agent/augmented | one of `AI_TOOL_KINDS` |
| Stored / exported | only when set |
| Default | **absent** = the author hasn't said where the work runs. Never inferred (§5.2) |
| Enters a money formula | **no** |
| Undo path | discrete (`config.model` `<select>`'s path), same as on tool steps |

**Why reuse the key.** A reader grepping `toolKind` finds every stack fact in the document in one
pass. `boardIdentityOf` already keys on it. The objection 32 §1.3 raised against `tool` doesn't apply
here (on a `type: "tool"` node, `config.tool` reads as a tautology), and `surface` would describe the
view rather than the fact. 32 §1.3's own reasoning picks `toolKind`.

`toolModel`/`toolRuntime` stay **tool-step only** (`selfhosted_llm` isn't in `AI_TOOL_KINDS`). An
agent on a self-hosted model keeps `model: "Open-source, self-hosted"`. 32 §9 Q3's overlap is still
open and still not this decision's to close (§7).

### 2.2 `config.toolName`: new, only with `custom`

| | |
|---|---|
| Key | `config.toolName`, a trimmed string, 1–60 chars |
| Applies to | any step whose `toolKind` is `"custom"` (tool, agent, augmented) |
| Board label for a custom card | `toolName` if set; otherwise, **on a tool step only**, the title (shipped behaviour, unchanged) |
| Board identity | `"custom:" + normalized(toolName \|\| title)` on tool steps; `"custom:" + normalized(toolName)` on agent/augmented |
| Agent/augmented with `custom` and no `toolName` | not on the board, counted in the unidentified line. A stated "something not on the list" with no name can't merge with anything honestly |

Allowing `toolName` on tool steps too keeps one rule for every type. Where it's absent, shipped
behaviour is unchanged.

### 2.3 `config.model` becomes optional

| | Before | After |
|---|---|---|
| Meaning | which model | **unchanged**: which model, when the author knows it |
| Absent on import | silently written as `MODELS[0].name` (Sonnet-class) | **stays absent**. Nothing is invented |
| Unknown string on import | replaced by `MODELS[0].name`, with a warning | **dropped (left absent)**, with a warning (§5.3) |
| Known / fuzzy-matched string | normalized to a `MODELS` name | unchanged |
| New step on the canvas | `MODELS[0].name` pre-filled | **absent** (§6, §9 Q3) |

### 2.4 What a step with a tool and no model costs, honestly

The engine prices **`config.mode` and `config.api`**, never the model name. `stepModelCost()` reads
`api` alone, so nothing in the formula changes:

- **`mode: "subscription"`** → 0 marginal, as today. The Cursor seat in `subscriptions` carries the
  cost. This is the honest price for a seat-based tool, and it's the Trial-A case.
- **`mode: "api"`** → `config.api × count`, as today. When `api` is absent, it defaults to
  **`MODELS[0].api`**, the same placeholder today's validator uses when `model` is absent. The
  default isn't 0: decision 08 §1.3 says leaving a field out never makes a design cheaper. Because
  there's no model to take a price from, the placeholder is **warned about** (§5.3). The validator
  then writes `api` into the document explicitly, so the next export says what it's priced at and
  the warning fires only once.
- **Augmented** additionally pays `H(manualMinutes × humanShare)`, unchanged.

**Stated plainly:** `MODELS` is a price table for models, not for tools. A Cursor step on the API is
priced as if it were a Sonnet-class API call, because the file has no tool price to use instead.
That is a placeholder, and the warning says so. A tool price table is deferred (§7). The seats-vs-API
comparison for covered steps has the same weakness, and that belongs to BL-014d, not here. BL-014d
should note that a covered step with no model and no `api` is pure placeholder input.

---

## 3. Tools board

`toolboardIdentityOf(n)` becomes:

```
tool             → boardIdentityOf(n)            // unchanged, except custom reads toolName || title
agent|augmented:
  toolKind custom  → toolName ? "custom:" + normalized(toolName) : null
  toolKind (other) → toolKind                    // the model never makes its own card
  no toolKind      → MODEL_PRODUCT[model] || null  // old documents, unchanged
```

- **When a tool is set, the model produces no card.** Cursor running Claude is one card, Cursor.
  That's the whole point of the change. The model may appear as a muted detail on that step's jump
  line inside the Cursor card (`belle`'s call). It never appears as a card or a badge.
- **When only a model is set** (every existing document), the board is unchanged: the model maps
  through `MODEL_PRODUCT` exactly as ux/18 shipped it. This is the board **reading** a structured
  field, not writing a tool into the document (§5.2).
- **Unidentified count** (3171–3172): an agent/augmented step counts when it has no `toolKind` (or
  `custom` with no `toolName`) **and** no `MODEL_PRODUCT` mapping.
- Level badges, the `(identity, column)` merge, the three-column fold, the level filter, jumps and
  "no money on the board" (32 §3.4) are all unchanged.

---

## 4. Subscriptions link: slice B, separable, recommended after A

**Recommendation:** a seat line may name the tool it pays for.

`<line> = { plan, seatPrice, seats, toolKind? }`. `toolKind` is optional and must be one of
`AI_TOOL_KINDS` except `custom` (a custom line's name is already `plan`). It's written only when set.

- **What it enables:** on the board, a card whose identity matches a line in any contributing member
  pipeline shows a quiet "seat" marker. There's **no amount** (32 §3.4 holds). Separately, one quiet
  line names any seat line whose `toolKind` matches no step: *"Cursor Pro has a seat but no step
  names Cursor."* That is decision 08's "seats cover nothing" warning, made specific.
- **What it doesn't do:** link steps to lines. 08 §1.5's unlinked model stands: steps still say
  `mode: "subscription"` and nothing more. It enters no formula, and the breakeven stays
  pipeline-level. Per-line breakeven stays deferred, but this key is the additive hook 08 §1.5 said
  it would become.
- **Why it's separable:** once slice A lands, the Trial-A board already shows Cursor, v0 and
  Claude, and the seat line names now match it in text. Slice B only makes that agreement checkable.
  §9 Q2.

Validation (B only): unknown/non-string/`custom` → dropped with a warning; case/separator
variants → normalized silently. Nothing rejects.

---

## 5. Import and back-compat

### 5.1 `format` stays `gate-and-ledger/v3`, no exception needed

Checked against decision 08 §1.2's three criteria:

1. **Does an existing field's meaning change?** No. `toolKind` still means "which thing in the stack
   this step runs on" and gains types, not a new meaning. `model` still means "which model". What
   changes is that the validator stops *inventing* a model when none is given, and `api`'s default
   (the only priced value) is the same number as before.
2. **Would omitting a field be ambiguous?** No. A missing `toolKind` means "not stated", as it does
   today. A missing `model` now means "not stated" too, where before it silently meant Sonnet. The
   one reader of that difference is the board, and on a model-less document it goes from a Claude
   card nobody asserted to no card.
3. **Would an old build silently misprice?** No. An old build drops `toolKind` on agent/augmented
   with its existing warning (*"only applies to tool steps"*), drops `toolName` silently, fills
   `model` with Sonnet-class, and uses the explicit `api` the new build wrote. Every figure is
   identical.

The downgrade round-trip loses the tool and restores an invented model. That's a false fact coming
back, but no figure changes, which is milder than decision 29 §6.4's accepted gap. Decision 16 §1.5's
exception isn't needed and isn't cited.

### 5.2 Never inferred

> **Binding, extends 32 §1.5.** `toolKind` and `toolName` on any step are never set, pre-filled or
> suggested from the title, `fields`, `reasoning`, `model`, a seat line's `plan`, stage, position,
> connections or a model call. A model-only step is **never** migrated into a tool, on import, on
> storage load or in the UI. The Trial-A steps titled "…in a fresh Cursor session" and "…in v0"
> import with no `toolKind` until someone sets it.

`MODEL_PRODUCT` stays a **display-time reading** that the board does for steps with no tool. It
never writes to the document.

### 5.3 `validatePipeline` changes (`where + ": …"`)

| Input | Behaviour | Warning |
|---|---|---|
| agent/augmented, `toolKind` in `AI_TOOL_KINDS` (case/separator-normalized) | stored | — |
| agent/augmented, `toolKind` a known kind outside the subset (`"slack"`, `"selfhosted_llm"`) | dropped | `` `toolKind` "slack" names a tool an agent or augmented step can't run in — ignored. If the step posts to Slack, add a tool step for that. `` (for `selfhosted_llm`: `` …use model "Open-source, self-hosted" instead. ``) |
| agent/augmented, unknown `toolKind` string | dropped | 32's existing text, with `custom` + `toolName` as the hatch: `` …Use `custom` and put the name in `toolName`. `` |
| gate/trigger/output, any `toolKind` | dropped | 32's existing text (unchanged) |
| the **old** agent/augmented warning (*"already names its tool in `model`"*) | **removed** | — |
| `toolName` with `toolKind` ≠ `custom` | dropped | `` `toolName` only applies when `toolKind` is "custom" — ignored. `` |
| `toolName` non-string / blank | dropped | silent if blank; `` `toolName` must be text — ignored. `` otherwise |
| `toolName` > 60 chars | truncated | `` `toolName` shortened to 60 characters. `` |
| agent/augmented, `custom`, no `toolName` | `toolKind` kept | silent. Legal; the step is just not on the board (§2.2) |
| agent/augmented, `model` absent/blank | stays absent | silent. The model is optional |
| agent/augmented, `model` unmatched by `modelByName` | **dropped** | `` model "v0-1.5-md" isn't in the price table — left unstated. `` (+ the api clause below if it applies) |
| agent/augmented, `mode: "api"`, no usable `model`, no `api` | `api = MODELS[0].api` | `` no model or api price given — priced at the placeholder ¤0.03 per run. Set `api` to the real price. `` |
| `toolModel`/`toolRuntime` on agent/augmented | dropped | 32's existing text (unchanged) |

**Deliberately not warned:** `toolKind` and `model` from different vendors (`codex` + a Claude
model). There's no pairing table. Cursor, Copilot and others run several vendors' models, a table
would go stale within months, and the board reads only the tool, so a mismatch can't produce two
cards. Also not warned: an agent step with neither field, which is the default state of every
document.

### 5.4 `DOC_LEGEND` and readme

**`DOC_LEGEND.fields`, 32's appended sentence.** Replace its final sentence ("Agent and augmented
steps carry no toolKind; they already name their tool in config.model.") with:

> On agent and augmented steps, config.toolKind names the product the work is done in — claude,
> codex, cursor, copilot (GitHub Copilot) or v0, or custom with config.toolName for anything else —
> and config.model, which is optional, names the model only when it is known. On a tool step,
> custom's name is config.toolName if given, else the step's title. The two are different facts
> (Cursor can run a Claude model); the tool-stack view shows the tool, and falls back to the model's
> vendor only when no tool is named. Neither is ever guessed from titles or text. Cost comes from
> config.mode and config.api, never from the tool or model name: with no model and no api, an api
> step is priced at a placeholder and the import says so.

Add the new kinds (`copilot`, `v0`) to the fixed-list clause at the start of that same sentence.

**`DOC_LEGEND.subscriptions` (slice B only)** appends: *"A line may carry toolKind naming the
product it pays for; it changes no cost."*

**Readme** (`#readme`, "Full spec" paragraph), add one line after "Step types: …":

> An agent or augmented step names where the work happens with `config.toolKind` (`cursor`, `v0`,
> `claude`, `codex`, `copilot`, or `custom` + `toolName`); `config.model` is optional — set it only
> if the model is known.

Interview item (6) already asks for "tools and AI seats in use", so no other change is needed.

---

## 6. UI touchpoints: brief for `belle` (not a spec)

1. **Agent/augmented expanded card** gets a **"Tool"** `<select>` leading the body, with the
   `AI_TOOL_KINDS` options plus the named-absent "— not identified —". It goes in the same spot and
   follows the same discrete path as the tool card's (`toolKindFieldHtml()`). When the value is
   `custom`, it reveals a `toolName` text input. That input is a **continuous-typing** field, so it
   patches its echoes and never calls `renderNodes()`.
2. **The model `<select>` gains a named-absent "— not stated —" option and is shown as optional.**
   This part isn't cosmetic. Today a node with no model shows `MODELS[0]` selected, because the
   browser falls back to the first option, and the card would then claim a model the document
   doesn't have. Choosing "— not stated —" deletes `config.model` and leaves `api` alone.
3. **Collapsed card:** `toolKindChipHtml()` extends to agent/augmented. `nodeDescText()` returns the
   model today and returns "" once the model is absent. What agent/augmented should show there is
   `belle`'s call.
4. **Creation:** recommended yes. "Add agent task" and "Add augmented" open the ux/20 picker sheet,
   filtered to `AI_TOOL_KINDS` plus "Decide later". Two differences from the tool picker: **the title
   is not defaulted to the tool's label** (on these types the title is the task, so it stays
   `TYPE_LABEL`), and the model is left absent. `toolDefaultTitle`'s re-default in the `toolKind`
   change handler must be guarded to `type === "tool"`.
5. **Inspector covered/API rows** (4900) print `config.model`. When it's absent they show the tool
   label, or a dash when there's neither. The wording is `belle`'s.
6. Words that must not appear for a model-less step: "missing", "unknown model", "required".

---

## 7. Crawl-safe slice, acceptance criteria, deferred

### Slice A1: contract, validator, board, legend (no `belle` needed)

1. `TOOL_DEFS` gains `copilot` (GitHub Copilot) and `v0` (v0). The `claude`/`codex` tips are
   reworded per §1.2. `AI_TOOL_KINDS` is defined as in §1.1.
2. `validatePipeline` implements every row of §5.3. `toolName` is copied explicitly in the `config`
   key-by-key rebuild.
3. `modelByName` is unchanged. The agent/augmented branch no longer substitutes `MODELS[0].name`
   when the model is absent or unmatched. `api` still defaults to the matched model's `api`, or else
   `MODELS[0].api`.
4. `toolboardIdentityOf` and the unidentified count implement §3. `boardIdentityOf`'s custom branch
   reads `toolName || title`. `toolboardIdentityLabelIcon` labels a custom card with the sample
   node's `toolName || title`.
5. Every reader of `config.model` tolerates absence: `nodeDescText`, the inspector rows (4900),
   `toolIdentityLabel`, and the legacy seat prefill (7274). Nothing throws and nothing prints
   "undefined".
6. The `DOC_LEGEND.fields` and readme text from §5.4 are in place.
7. **Back-compat, verified by numbers:** `02-scrum-sdlc-baseline.json`, `04-scrum-sdlc-crawl.json`,
   `05-scrum-sdlc-walk.json` and the **unmodified** Trial-A trial document each import with **zero
   warnings**. Their design totals, baselines, seats-vs-API sentences and Tools boards are identical
   to the pre-change build. The Trial-A board still shows GPT and Claude, because nothing was
   inferred from its titles.
8. **Trial-A remap (the verification case).** On a copy of
   `trial-a-dev-baseline.json`, by hand:
   - `ui-v0`: add `"toolKind": "v0"`, remove `"model"` (its reasoning already calls GPT a stand-in).
   - `build-cursor`: add `"toolKind": "cursor"`, remove `"model"` (reasoning: "the model Cursor runs
     is not recorded").
   - `claude-review`: add `"toolKind": "claude"`, keep `"model": "Claude — Sonnet-class"`.

   **Expected:** it imports with **zero warnings** (all three steps are `mode: "subscription"`, so the
   api-placeholder warning doesn't fire). Tools board, All filter: **Build** has **v0** (1 step),
   **Cursor** (1), **Claude** (1) and Aikido (custom, 1). **Run** has Vercel (custom, 1). There's **no
   GPT card** and no unidentified line. The design total is identical to the unmodified document.
   The seats-vs-API comparison moves from **€0.87 to €0.90/month** because the v0 step's placeholder
   `api` goes from GPT's 0.025 to the table's 0.03. That's expected, it's the document changing
   rather than back-compat, and it's BL-014d's point.
   A re-export writes `toolKind` on all three steps, `model` only on `claude-review`, and an explicit
   `api` on all three. Re-importing that export gives zero warnings.
9. `api` mode with no model and no `api`: import prices at `MODELS[0].api × count` and emits exactly
   one warning. Re-importing the export gives no warning.
10. `AGENTS.md` is reconciled (§10).

### Slice A2: card controls and creation picker (after `belle`)

11. The §6 items 1–5 as `belle` specifies them. Undo covers the `toolKind` select, the `toolName`
    input and "— not stated —". A jsdom check confirms that a new agent step made via the picker
    with Cursor has `toolKind: "cursor"`, no `model`, `title` equal to "Agent task", and appears on
    the board as Cursor.

### Slice B: seat link (separable, §4)

12. `subscriptions[].toolKind`, its validation, the board's seat marker and the
    "seat but no step" line. With the Trial-A remap plus the three lines tagged
    `cursor`/`v0`/`claude`, all three cards show the marker and no "seat but no step" line appears.

### Deferred (not built, not implied)

- A **tool price table** (Cursor/v0 per-request or usage prices). Today `MODELS` prices tools by
  placeholder (§2.4, §8.1).
- `selfhosted_llm` on agent steps (32 §9 Q3 is still open).
- `toolKind` on gate steps (a person working in Figma or Jira). 32 §9 Q4 is unchanged.
- A model/tool compatibility table (refused, §5.3).
- Per-line breakeven via slice B's key (08 §1.5, still deferred).
- None of this needs walk machinery: no MCP, no schema versioning, no migration.

---

## 8. Challenge

1. **"This prices Cursor as Sonnet."** It does, in `api` mode with no `api` set. It's the sharpest
   objection and it's unresolved: the cost model only knows model prices, so a tool without a model
   falls back to a model placeholder. It's mitigated three ways. It's warned about, it's written
   out explicitly, and the dominant real case (a seat) is priced honestly at 0 marginal. It isn't
   fixed. A tool price table is the fix, and it's deferred.
2. **"32 §1.4's disagreement risk is back."** Only as vendor mismatch (`codex` + a Claude model),
   which is legal and sometimes true. The board reads one field and pricing reads neither, so a
   contradiction costs a reader some confusion and never produces a wrong figure or a doubled card.
3. **"Dropping the invented Sonnet changes old documents."** Only hand-written documents that named
   no model or an unmatched one. Every UI export names a model. Pricing is identical. The one visible
   change is that those steps lose a Claude card nobody asserted, which is the fix working.
4. **"A picker on every agent add is friction."** One extra click, with "Decide later" as the way
   out. It's asked when the author knows the answer best. `belle` may refuse it. A2 then ships the
   card select alone and the contract is unaffected.
5. **"`copilot` and `v0` now, Windsurf later, is arbitrary."** Partly. `custom` + `toolName` gives
   every other tool its own card today, which is what Kimmo's sentence actually asks for. A kind only
   adds an icon and a frozen spelling.

---

## 9. Kimmo, three questions

1. **The list.** Add only `copilot` and `v0` now, with Windsurf, Lovable, Bolt, Replit and the rest
   via `custom` + `toolName` until a real process reaches for them? *Recommend: yes.*
2. **Slice B (seat link).** Build it right after A, or wait until you've looked at the remapped
   Trial-A board? *Recommend: wait. If the names already agree by eye, B can stay parked.*
3. **New agent/augmented steps stop pre-filling "Claude — Sonnet-class".** This is a visible canvas
   change: a new agent shows no model until you pick one. *Recommend: yes. It's the same no-prefill
   rule 32 §1.5 applied to tools.*

---

## 10. Docs to reconcile when built (not edited here)

- **`AGENTS.md`**: *Node types* (the `toolKind` paragraph widens to agent/augmented via
  `AI_TOOL_KINDS`, adds `toolName`, and drops "agent/augmented carry no toolKind"; the augmented
  paragraph says `model` is optional); *Export/Import* (the §5.3 rows, v3 unchanged, never inferred);
  *Tool stack board* (§3 identity order; model-only fallback via `MODEL_PRODUCT`); *Node rendering*
  (A2 controls, the "— not stated —" option, the picker on agent/augmented, the title-default guard).
- **Decision 32**: a status note saying §1.4 and the agent/augmented row of §5.3 are superseded by 50.
- **`backlog.md`**: BL-014g points here. BL-014d gains the note from §2.4.
- **`product/ai-brief.md`**: set `toolKind` on an agent/augmented step only when the process names
  the tool, and set `model` only when the model is known. Never guess either.
