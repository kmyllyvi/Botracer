# 56 — Assumed figures: saying which numbers were guessed

> Owner: hal · Status: **decided (Kimmo, 2026-10-01). `belle`'s pass is done
> ([`ux/27`](../ux/27-assumed-figures.md), its four open questions decided by Kimmo 2026-10-07);
> `data` can build next.** All five questions in §9 answered as recommended; answers recorded in
> place. Nothing is built yet. · Date: 2026-10-01
> **Amended 2026-10-06 (hal), per [decision 59](59-handover-wait-estimates.md) §3/§13 and
> [decision 60](60-pickup-wait-shipped.md):** the document-level vocabulary gains a fourth token,
> **`pickupWaitHours`** (the shipped wire name, finalised by Kimmo 2026-10-06; decision 59's draft
> name `handoverHours` is superseded). Carried through §2.2, §3.1, §3.2, §3.3, §4.1, §4.2, §4.3,
> §6, §8 item 6 and a note under §9. Each change is marked *"(amended 2026-10-06)"*. No recorded
> answer of Kimmo's changed.
> **Amended 2026-10-07 (hal), per [`ux/27`](../ux/27-assumed-figures.md) §12, decided by Kimmo
> 2026-10-07:** (1) R1's claim spec "every figure below rests on them" overclaimed (a step with its
> own count doesn't use `runs`; an API-priced agent doesn't use `rate`) and is replaced in §3.1;
> the `config.assumed` legend sentence's "not stated, not confirmed" broke this decision's own §6
> item 6 and is replaced in §4.3. (2) The in-file readme gains a step-3 clause: variants carry the
> same `assumed` marks on the shared `runs`/`rate` (§4.3, §6 item 7, §8.4). (3) Blanking a step's
> Times input clears its `perIteration` mark; Kimmo ruled this is **not** the auto-clear §8.5
> refuses (§5, §8.5). (4) The card/inspector affordance glyph is a plain **"A"**, not `≈` (§7).
> Each change is marked *"(amended 2026-10-07)"*. **[`ux/27`](../ux/27-assumed-figures.md) is now
> the source of every final string** (§5 Analysis strings, §6 wire wording and warnings, §7 UI
> strings); the quoted sentences below remain claim specs. No recorded answer of Kimmo's changed.
> Builds: `data`, now that `belle`'s wording and card pass (§7, [`ux/27`](../ux/27-assumed-figures.md))
> is done.
> Wording: `belle` owns every final string. Quoted sentences here are *claim specifications*.
> Trigger: `product/parking-lot.md` → "Modeling gaps surfaced by a
> model-authored trial document (2026-09-30)" → gap 1. Its sibling, gap 2 (advisory checks), is
> [decision 57](57-advisory-steps.md). **These are two decisions, not one** (§8.1).
>
> Reads: [26](26-risk-marks-per-step.md) §1.4 (never infer a fact from free text), §2.5 (the mark
> records *what*, `reasoning` records *why*), §4 (closed-vocabulary list: shape and validation) ·
> [29](29-off-flow-steps.md) §6.4 (the format-bump test) · [08](08-pipeline-subscriptions.md) §1.2,
> §1.3 (bump criteria; a missing field never makes a design cheaper) ·
> [22](22-baseline-documents-and-honest-categories.md) §4.1 (never synthesise a claim the arithmetic
> can't support) · [38](38-analysis-axes.md) / [49](49-analysis-overview-shipped.md) (Risks, oversight
> and gaps: grouped by kind) · [41](41-level-definitions.md) §3.4 (cross-variant invariants) ·
> [59](59-handover-wait-estimates.md) §3 / [60](60-pickup-wait-shipped.md) (`pickupWaitHours`) ·
> parking lot "Planned vs. actual".
> Checked against `index.html` 2026-10-01: the in-file readme (procedure step 2 and the minimal
> example's `"reasoning": "ASSUMED: …"`), `validatePipeline` (the key-by-key `config` rebuild;
> top-level keys read one by one), `DOC_LEGEND`, `categoryFor()`, `leverFor()`, `flagsFor()`,
> `gapsAxisData()`/`gapsGroupsHtml()`, `isGapRow()`. Re-checked 2026-10-06: `pipelineDoc()` writes
> `… runs, rate, pickupWaitHours (only when set, 0 included), currency, subscriptions, …`, which
> fixes the canonical token order below. Trial document:
> `pipelines/06-trial-a-vibe-coded-baseline.remapped.json`.

---

## Finding

The readme tells a model to mark every number it wasn't given with `ASSUMED:` in that step's
`reasoning`. The model does. The tool then throws the distinction away. It prices a guessed
`manualMinutes`, `perIteration`, `humanShare`, `runs` or `rate` exactly like a stated one, and the
Cost section reports the result as a finding about the process.

The trial document shows the full effect on its headline finding. It is a baseline, `rate` 100,
`runs` 20, seats €60/month. Its one **Cost concentration** is *"Backend built by prompting in a
fresh Cursor session"*:

> 240 by-hand min × 0.4 human share × 14 times / month ÷ 60 × €100 = **€2,240 / month, 54% of the
> €4,125 design cost.**

The reasoning on that step says `ASSUMED: 14 of 20 changes per month; 240 min by hand; the builder
pays 40%`. **All three step-level inputs to the page's biggest finding are invented**, and so is
the `runs` value of 20 that the other steps inherit (`"Volume": "ASSUMED: 20 changes per month"`, on
the trigger). Nothing on the Analysis page says so. A reader sees "54%, Cost concentration" and
takes it as a fact about Trial-A.

Parsing `ASSUMED:` out of `reasoning` is ruled out. Decision 26 §1.4 forbids inferring a fact from
free text, and the trial shows why: the same document writes `ASSUMED:` about which model runs,
a file link, whether staging is used and how a review is triggered. None of those is a priced
figure.

**This decision adds one optional list per step, one optional list per document, two readers in
Analysis and nothing else.** It changes no figure, no category, no lever, no count and no
threshold. `format` stays `gate-and-ledger/v3` (§4.4).

---

## 1. Options weighed

| | Option | Verdict | Why |
|---|---|---|---|
| A | Parse `ASSUMED:` from `reasoning` | **Ruled out** | 26 §1.4. Also wrong on the trial: many of its `ASSUMED:` notes are about unpriced facts (which model, a file link, staging, how a review is triggered), and a few mix a priced and an unpriced claim in one sentence. |
| B | Exact-label field convention (`fields: [{label:"Assumed", value:"manualMinutes, perIteration"}]`), like `EXTRA minutes` / `Typical role` | Rejected | `extraMinutesOf()` reads one number from a labelled slot. This would have to parse a list out of free text, and `validatePipeline` can't warn about a typo inside `fields`, so `"manualMinute"` would silently mean nothing. A closed vocabulary needs a key the validator owns. |
| C | One boolean per step, `config.assumed: true` | Rejected (Kimmo, 2026-10-01, §9 Q2) | It can't say *which* figure, so the Cost clause degrades to "something on this step was guessed". It also can't express `runs`, `rate` or seats, which are document-level and which every step leans on. The trial's concentration needs "minutes, count and share", not "something". |
| D | **A closed list of figure names per step, plus one per document** | **Chosen** | It names exactly the priced inputs that were guessed. It reuses `riskMarks`' shape and validation (26 §4) almost verbatim. The model writing the document already knows which figure it guessed: the readme makes it say so. |
| E | Wrap each number: `manualMinutes: { value: 15, assumed: true }` | Rejected | It changes the type of existing fields. That breaks every reader and meets 08 §1.2's bump test outright. |
| F | A basis map per figure, `{ manualMinutes: "assumed", runs: "measured", rate: "stated" }` | Rejected for crawl | It folds "Planned vs. actual" and gap 4 (provenance) into one shape. `"stated"` is a positive claim the tool has no way to check, and `"measured"` with no source of actuals is a label for machinery that doesn't exist (parking lot: needs a gateway, logs or an invoice). D's tokens are this map's keys, so D → F later is a mechanical migration (§8.2). |

---

## 2. The fields

### 2.1 Per step: `config.assumed`

| | |
|---|---|
| Key | `config.assumed` |
| Type | a list (set) of figure names, closed vocabulary |
| Vocabulary | `manualMinutes`, `perIteration`, `people`, `humanShare`, `api` |
| Applies to | `agent`, `augmented`, `tool`, `gate` (the four priced types). Not `trigger`/`output`: they carry no priced figure |
| Per type | `manualMinutes`, `perIteration`: all four. `people`: gate, augmented. `humanShare`: augmented. `api`: agent, augmented (§4.2) |
| Written | only when non-empty, in the canonical order above. Never `[]` |
| Default | **absent, meaning "not stated"**. Never "stated", "verified" or "confirmed" (§2.3) |
| Enters a formula | **no.** Zero effect on any cost, baseline, saving, seat, breakeven, touchpoint, category, lever, ledger bar, handoff or flag |
| Never inferred | from `reasoning`, `fields`, title, type, stage, cost share, or a round number. The author sets it, or it is absent |

**Why figure names and not friendlier tokens** (`minutes`, `count`, `share`): the tokens are the
document's own keys, so a reader with only the JSON can see which value each one points at. A model
writing the list doesn't have to learn a second vocabulary. `minutes` is also a retired v3 key with
its own warning, and re-using it would be confusing.

**`perIteration` only where the step has one.** If a step has no `perIteration`, it happens `runs`
times, and its count is assumed only if `runs` is. Listing `perIteration` there would assert a
fact about a number that isn't on the step. Import drops it with a warning that points at the
top-level list (§4.2).

### 2.2 Per document: top-level `assumed`

| | |
|---|---|
| Key | `assumed`, top level, between `currency` and `subscriptions` in `pipelineDoc()`'s order (so after `pickupWaitHours`, which sits right after `rate`) |
| Vocabulary | `runs`, `rate`, `pickupWaitHours`, `subscriptions` *(amended 2026-10-06: `pickupWaitHours` added, per decisions 59 §3 / 60. Canonical order is `pipelineDoc()`'s own key order)* |
| Written | only when non-empty, canonical order |
| Meaning | `runs`: the default times-per-iteration is a guess, so every step that inherits it has an assumed count. `rate`: every human minute is priced at a guessed rate. `pickupWaitHours`: the average wait per pickup is a guess, so the waiting-per-run and flow-efficiency figures rest on it (no money figure does). `subscriptions`: the seat lines (price or count) are guesses |

`iteration` is **not** in the vocabulary (Kimmo, 2026-10-01, §9 Q4). A guessed period length changes
only the seat conversion and the per-month secondary figure. It can be added later without breaking
anything, if a document ever guesses one.

*(Amended 2026-10-06.)* `pickupWaitHours` is the only token no Cost figure reads. It enters no money
formula and no structural count (decision 59 §2, AGENTS.md); its only readers are the Flow wait card
and Compare's "Waiting per run" / "Flow efficiency" rows. For `pickupWaitHours`, **`0` is a set
value** ("picked up at once"), so marking a `0` as assumed is legal and meaningful. Only an
*absent* value ("not estimated") leaves nothing to mark (§4.2).

### 2.3 Absent means "not stated". The tool never prints the inverse

Same rule as `riskMarks` (26 §1.4 corollary). A document with no `assumed` anywhere reads exactly as
today. **The tool may say "these figures are marked as assumed". It may never say "these figures
are stated", "N figures are confirmed" or "the rest are reliable".** That would turn the author's
silence into a claim. Of the two documents in hand, the trial would mark nearly everything and the
Scrum seed nothing. The seed isn't more reliable. It just doesn't say.

### 2.4 The mark records *what*, `reasoning` records *why*

The `ASSUMED:` sentence stays in `reasoning` and still says what was assumed and on what grounds
("ASSUMED: 14 of 20 changes per month"). The list says *which priced figure* that sentence is about.
This is the 26 §2.5 / 29 §1.3 split. No `assumedReason` key.

### 2.5 Worked: the trial, marked up

```json
"assumed": ["runs"],
…
{ "id": "build-cursor", "type": "augmented", …
  "config": { "manualMinutes": 240, "humanShare": 0.4, "perIteration": 14,
              "assumed": ["manualMinutes", "perIteration", "humanShare"],
              "reasoning": "… ASSUMED: 14 of 20 changes per month; 240 min by hand; …" } }
```

On a careful reading of the trial's reasoning, 9 of its 9 in-flow priced steps would carry a
non-empty `config.assumed`. The off-flow spec step (`perIteration: 0`, "ASSUMED: the spec is the
partner overview") would carry none, because its assumption is about an artifact, not a number.
Whether `rate` (100) and the three €20 seats were given or assumed **isn't recorded anywhere in the
document**. That is the gap this field closes: today even the reviewer can't tell.

---

## 3. Readers: two, both in Analysis

*(Amended 2026-10-06: with `pickupWaitHours` in the vocabulary there is a third reader, the Flow
wait card. See §3.3's Flow row. It is decision 59 §3's reader, recorded here so 56 enumerates every
place the vocabulary is read.)*

### 3.1 Cost section: one clause on the findings that rest on a guess

The most valuable place is the Cost card itself, because that's where a guess gets read as a fact.

**R1. Pipeline line.** When the top-level `assumed` is non-empty, one quiet sentence sits under the
Cost section's money line, above the findings: ~~*"Runs and rate are marked as assumed. Every
figure below rests on them."*~~ *"Runs and rate are marked as assumed. Every figure that uses them
is computed from them as entered."* *(Amended 2026-10-07, ux/27 §12 item 1: the struck claim
overclaimed. A step with its own `perIteration` doesn't use `runs`, and an agent priced on the API
doesn't use `rate`, so "every figure below" was false on most documents. "Every figure that uses
them" is true on any document. Final string, plain names, and verb/pronoun agreement per token
count: [`ux/27`](../ux/27-assumed-figures.md) §5.1.)* (Name only the listed tokens.
`subscriptions` → "seat prices".) This line appears once, so the per-step clauses don't repeat
`rate` on every card.
*(Amended 2026-10-06, per 59 §3.)* R1 names only the tokens a Cost figure reads: `runs`, `rate`,
`subscriptions`. It **never names `pickupWaitHours`**, since no Cost figure uses it. When
`pickupWaitHours` is the only listed token, R1 doesn't render.

**R2. Per-finding clause.** A **Cost concentration** or **Cost lever** card gains one clause when
any step-level input to *that figure* is in the step's `config.assumed`:

| Step type | Inputs to its design cost / lever saving that can be assumed |
|---|---|
| gate | `manualMinutes`, `people`, `perIteration` |
| augmented | `manualMinutes`, `humanShare`, `people`, `perIteration`, and `api` when `mode` is `api` |
| agent | `api` when `mode` is `api`, `perIteration` |
| tool | none. Design cost is 0, so it is never a concentration or a lever |

Claim spec: *"This rests on assumed by-hand minutes, times per month and human share."* Plain names
are `belle`'s. The clause lists only the assumed inputs that actually enter that figure. An `api`
mark on a subscription-mode step is silent because the figure doesn't use it.

The **Seats** finding gets the same clause when `subscriptions` is listed.

**What R2 must not do** (the decision 26 §3.2 rule, applied here): it never changes the category,
never hides a card, never suppresses a lever, never reorders the findings, and never discounts a
figure. A finding resting on a guess is still the biggest number on the page. The clause tells the
reader which number to go and ask about. For consulting use, that turns a map into a list of
questions (gap 4's "diagnosis or list of questions").

**Trial, after:** *"Backend built by prompting in a fresh Cursor session is 54% of this process's
cost … This rests on assumed by-hand minutes, times per month and human share."* Plus the
pipeline line *"The default runs per month is marked as assumed. Every figure that uses it is
computed from it as entered."* *(Amended 2026-10-07: was "Runs are marked as assumed …"; now
rendered per ux/27 §5.1. The trial has no `iteration`, so the unit is "month".)*

### 3.2 Risks, oversight and gaps: one more group, by kind

`gapsAxisData()`/`gapsGroupsHtml()` gain one group, after "No by-hand minutes recorded" and before
"No reasoning recorded": **"Figures marked as assumed"**. It lists one line per step with a
non-empty `config.assumed` (*"Build in Cursor: by-hand minutes, times per month, human share"*,
each step clickable through `nodeLink()` as today), headed by the document-level tokens when
present. The group is omitted when empty, like every other.
*(Amended 2026-10-06, per 59 §3.)* The document-level heading names `pickupWaitHours` too when it's
listed, in plain words (claim spec: "average wait per pickup").

Claim spec for the group's note: *"The author marked these numbers as guesses. Every figure on
this page that uses them is computed the same way as any other."* It must not say "unreliable",
"unverified" or "low confidence". That's a judgement the document doesn't make.

**Not added to `isGapRow()`**, so no new lane mark in the lane chart (Kimmo, 2026-10-01, §9 Q5).
The dashed ring means "something is missing" (no reasoning, no minutes, no tool named). An assumed
figure is present and disclosed, which is the opposite of missing. Putting it under the same ring
would make a candid document look worse than a silent one, which rewards exactly the silence §2.3
refuses to read as a claim. `flaggedCount` stays unchanged for the same reason.

### 3.3 Readers deliberately not touched

| Surface | Why not |
|---|---|
| Verdict bar, Est. cost chip, inspector | Hedging on every money figure everywhere is noise. The Analysis page is where a figure becomes a claim |
| Ledger bars | No new visual encoding in this slice. `belle` may propose a text tag on the row (§7), but it isn't required |
| Compare | Variants of one process share `runs`/`rate` (41 §3.4 inv. 2) and move the same minutes, so the column would mostly repeat. Note: a design that drops a mark reads as "more certain" without being so. That's a known gap (§8.4), mitigated by the readme sentence in §4.3, not a row. *(Amended 2026-10-06: this holds for `pickupWaitHours` too. Compare's "Waiting per run" / "Flow efficiency" rows get no assumed marker. The comparability strip already names differing averages, per decisions 59/60)* |
| Flow | ~~Not about numbers~~ **Amended 2026-10-06 (decision 59 §3):** Flow now carries one number, the pickup-wait card (`pickupWaitCardHtml()`, decisions 59/60). When `pickupWaitHours` is listed in the top-level `assumed`, that card gains one clause (claim spec: *"The average wait per pickup is marked as assumed."*). Nothing else in Flow changes: no chain, Bottleneck/Watch, lane bar or count reads `assumed` |
| Oversight tests, Tool board | Not about numbers |
| `uniformRuns()`, `stepCount()`, every formula | The field enters none |

---

## 4. The document contract

### 4.1 Where it sits

```json
{ "format": "gate-and-ledger/v3", "name": "…", "purpose": "…", "process": "…", "level": "baseline",
  "runs": 20, "rate": 100, "pickupWaitHours": 8, "currency": "€",
  "assumed": ["runs", "pickupWaitHours"], "subscriptions": [ … ],
  "nodes": [ { "id": "frame-prompt", "type": "gate", "title": "…",
               "config": { "manualMinutes": 10, "assumed": ["manualMinutes"], "reasoning": "ASSUMED: …" } } ] }
```

*(Amended 2026-10-06: example extended with `pickupWaitHours`, placed as `pipelineDoc()` writes it.)*

### 4.2 `validatePipeline`

`config` is rebuilt key by key and top-level keys are read one at a time, so both lists have to be
copied explicitly or they're dropped. The step branch copies the `riskMarks` branch: same
normalisation, same dedupe, same canonical sort. **Nothing here ever rejects a document.**

| Input | Behaviour | Warning (claim; `belle` words it) |
|---|---|---|
| absent / `null` / `[]` | absent | silent |
| on `trigger` / `output` | whole field dropped | "`assumed` only applies to agent, augmented, tool and gate steps. A trigger or output carries no priced figure." |
| not an array | dropped | "`assumed` must be a list of figure names, e.g. [\"manualMinutes\"]." |
| non-string entry | that entry dropped | "an assumed figure must be text." |
| unknown name | that name dropped | names this type's vocabulary |
| known name, wrong type (`people` on agent/tool, `humanShare` on non-augmented, `api` on gate/tool) | that name dropped | "`{name}` isn't a figure on a {type} step." |
| `perIteration` on a step with no `perIteration` | that name dropped | "this step happens `runs` times. To mark that as a guess, list `runs` in the document's `assumed`." |
| `api` on a subscription-mode step | **kept, silent** | none. The author may toggle mode on the canvas, and the mark should survive |
| case/separator variants (`ManualMinutes`, `manual_minutes`, `manual-minutes`) | normalised | silent |
| duplicates | deduped | silent |

Top level: the same table over `runs`/`rate`/`pickupWaitHours`/`subscriptions` *(amended
2026-10-06)*, with two extra rows:

| Input | Behaviour | Warning (claim; `belle` words it) |
|---|---|---|
| `subscriptions` listed while the list is empty | that token dropped | "there are no seats to assume" |
| `pickupWaitHours` listed while `pickupWaitHours` is absent *(amended 2026-10-06, per 59 §3)* | that token dropped | "there's no average wait per pickup to mark as a guess" |

For the `pickupWaitHours` row, "absent" means absent **after** `pickupWaitHours`' own validation
(decision 60: `null`/missing, non-finite and negative values are dropped). So a token listed beside a
value that was itself dropped is dropped too. **`0` is set**: `"pickupWaitHours": 0` with the token
listed keeps both, silently. Case/separator variants (`PickupWaitHours`, `pickup_wait_hours`,
`pickup-wait-hours`) normalise like the step tokens. `handoverHours`, decision 59's superseded draft
name, is **not** an alias. It's an unknown name and is dropped with a warning.

There are no aliases, deliberately. `riskMarks`' single `pii` alias existed because "PII" is how
people say it. Nobody says anything but `manualMinutes` here.

**Deliberately not warned about:** a step whose `reasoning` says `ASSUMED:` with no `assumed` list,
and the reverse. Cross-checking the two would be the text inference §1 rules out.

*(Amended 2026-10-07.)* Final warning strings: [`ux/27`](../ux/27-assumed-figures.md) §6.4.

### 4.3 `DOC_LEGEND` and the in-file readme

*(Amended 2026-10-07.)* Final wire strings for every item below: [`ux/27`](../ux/27-assumed-figures.md)
§6.1–§6.3 (and §12 item 2 for the step-3 clause). The quoted text here stays a claim spec.

- `fields` gains one sentence (claim spec): *"config.assumed (optional; agent, augmented, tool and
  gate steps) lists which of this step's own figures the author guessed rather than was given:
  manualMinutes, perIteration, people, humanShare, api. It changes no figure. The analysis names it
  next to any finding that uses those figures. ~~Absent means not stated, not confirmed.~~ Absent
  means the author hasn't said either way, not that the figures were given. Say why in
  reasoning."* *(Amended 2026-10-07, ux/27 §12 item 1: the struck sentence used "stated" and
  "confirmed" about a figure, two words §6 item 6 bans. Final string, which also notes that
  `perIteration` is listed only on a step that sets its own: ux/27 §6.1.)*
- A new top-level entry, `assumed`: *"Optional list of the document-level figures the author
  guessed: runs, rate, pickupWaitHours, subscriptions. Same rules as config.assumed.
  pickupWaitHours can only be marked when it is set (0 counts as set)."* *(Amended 2026-10-06, per
  59 §3/§13.)*
- **In-file readme, procedure step 2**, becomes (claim spec): *"Any number the person didn't give
  is listed as `ASSUMED: …` before the JSON, explained in that step's `reasoning`, and named in
  that step's `config.assumed` (or the document's `assumed` for runs, rate, the average wait per
  pickup and seats)."* *(Amended 2026-10-06: the wait added, per 59 §0 Q9 / §5.3.)* The minimal
  example's `draft` step gains `"assumed": ["manualMinutes"]`. Without this line, models won't
  write the field, and nothing else in this decision matters.
- **In-file readme, procedure step 3** ("Variants share …") gains one clause *(amended 2026-10-07,
  Kimmo per ux/27 §12 item 2; claim spec)*: the shared values are shared *"…and their `assumed`
  marks (`pickupWaitHours` isn't shared)."* A variant that shares the baseline's `runs`/`rate` but
  drops the baseline's mark on them reads as more certain than its baseline: the same laundering
  §8.4 names for minutes, on the document-level figures instead. Text only, like the step-4
  sentence. The tool never checks it.
- **In-file readme, procedure step 4** gains one sentence (Kimmo, 2026-10-01, §9 Q3; claim spec):
  *"When minutes move to another step in a variant, their `assumed` mark moves with them."* Text
  only. The tool never checks it (§8.4).

### 4.4 `format` stays `gate-and-ledger/v3`

Against 08 §1.2, as 26 §4.5 and 29 §6.4 argued:

1. **Does an existing field's meaning change?** No. `manualMinutes: 240` means 240 either way.
2. **Is absence ambiguous?** No. It means "not stated" (§2.3), which is how every existing document
   reads today.
3. **Would an old build silently misprice?** No. The field enters no formula. An old build drops it
   in the key-by-key rebuild and prices identically. The downgrade loses only the disclosure, the
   same as a dropped `riskMarks`.

Additive, no bump, no migration, no `ACCEPTED_FORMATS` change. Decision 16 §1.5's exception isn't
needed and isn't cited. The `pickupWaitHours` token changes none of the three answers *(amended
2026-10-06)*.

---

## 5. What this decision does NOT do

- **Parse, read or cross-check `reasoning`.** Ever.
- **Change any figure.** No discount, no range, no min/max, no "confidence-weighted" cost.
- **Suppress, demote or re-rank** any category, lever or finding.
- **Add a "stated", "verified" or "measured" state.** "Measured" belongs to "Planned vs. actual",
  which stays parked (§8.2).
- **Record provenance** (who said it, as of when). That's gap 4, parked.
- **Warn on import** when a document has no `assumed` anywhere.
- **Add a Compare row, a lane mark, a verdict-bar hedge or a colour.**
- **Check that marks travel with moved minutes across variants.** The readme asks for it (§4.3);
  the tool can't check it without step correspondence, which decision 33 forbids.
- **Auto-clear a mark when the author edits the number.** Typing a new value isn't proof that it
  was given (§7, §8.5). *(Amended 2026-10-07: blanking a step's Times input, which removes the
  figure, is not this; see §8.5.)*
- **Cover unpriced assumptions** (which model, whether staging is used). Those stay in `reasoning`.

---

## 6. Acceptance criteria (for `data`)

1. `validatePipeline` copies `config.assumed` and top-level `assumed` per §4.2, every row of that
   table covered by a fixture. Re-export writes them in canonical order, only when non-empty.
2. The trial document, marked up per §2.5, imports with **no** warnings. The Scrum seed is
   byte-identical before and after.
3. On the marked-up trial: the Cost concentration card on *Backend built in Cursor* carries the R2
   clause naming exactly by-hand minutes, times per month and human share. R1's line names runs.
   The Gaps group lists the 9 steps.
4. `pipelineTotalsOf()`, every category, `leverFor()`, the ledger, Flow, Risks' oversight results
   and every Compare cell are identical with and without the marks, on both documents.
5. The `api` mark on a subscription-mode step survives a round-trip and appears in no clause.
6. No string anywhere says "stated", "confirmed", "verified", "reliable" or "unreliable" about a
   figure.
7. The readme's procedure steps 2, 3 and 4 and the minimal example carry the §4.3 text; the example
   still imports with no warnings. *(Amended 2026-10-07: step 3 added.)*
8. *(Amended 2026-10-06, mirrors 59 §9 item 6.)* `pickupWaitHours` in `assumed` with the key
   absent (or dropped by its own validation) is dropped with a warning; with `"pickupWaitHours": 0`
   it's kept, silently. When listed, the Flow wait card carries the §3.3 clause and Cost's R1 line
   doesn't name it (and doesn't render when it's the only token). Waiting per run and flow
   efficiency are identical with and without the mark.
9. *(Amended 2026-10-07.)* [`ux/27`](../ux/27-assumed-figures.md) §11's UX acceptance checks hold
   alongside these, including §11 item 3 (Times going blank clears its `perIteration` mark in
   place) and item 7 (a UI export re-imports with no warnings after that).

---

## 7. Brief for `belle` (needed before `data` builds)

*(Amended 2026-10-07: done. [`ux/27`](../ux/27-assumed-figures.md) answers this brief: one small
per-input toggle, no new toggle row, nothing on the collapsed card, no ledger tag. Its glyph is a
plain **"A"** (Kimmo, 2026-10-07, ux/27 §12 item 4), not the `≈` ux/27 first proposed, which leaned
toward the banned "estimate".)*

- **Canvas write surface (required, needs a `ux/` spec).** Kimmo edits on the canvas, so a mark has
  to be clearable there. Without a write surface the field would be import-only and go stale the
  first time a client confirms a number. The constraint is that the mark sits *next to the input
  it qualifies* (minutes, times, people, human share, API price on the card; runs, rate, the
  average wait per pickup and the seats block in the inspector), not in a separate panel. Discrete
  toggle path (push undo → render → persist), never the continuous-typing path. **Crowding is
  real:** 29 §8.8 already counted six toggles on a gate card. A per-input affordance rather than a
  fifth toggle row is my strong preference, but the form is yours. *(Amended 2026-10-06: the wait
  input `#pickupWaitInput` added to the inspector list. An absent value has nothing to mark, so the
  affordance should be unavailable while that input is empty, and available at `0`.)*
- **Collapsed card:** nothing, or at most one pill when any figure on the step is assumed. Yours to
  decide. Zero stays invisible.
- **Words to avoid:** "unverified", "unreliable", "estimate" (every by-hand figure is already a
  counterfactual estimate, decision 22 §1.3), "low confidence", "TODO".
- Strings: R1, R2, the Gaps group heading and note, the Flow wait card's clause (§3.3, amended
  2026-10-06), the two legend sentences, the ~~two~~ three readme sentences *(amended 2026-10-07:
  the step-3 clause added)*.

---

## 8. Challenge

1. **"One decision for gaps 1 and 2?"** No. The parking lot's "one decision" was about gap 1 and
   "Planned vs. actual", not gaps 1 and 2. Gaps 1 and 2 share a trigger document and nothing else.
   Gap 1 is about where a *number* came from and is read by Cost and Gaps. Gap 2 is about whether
   the flow *waits* for a step and is read by Flow and Compare. They have different `belle` briefs
   and should be accepted or refused independently. Every field in this contract so far has had its
   own decision (26, 29, 32, 33). Hence 56 and 57.
2. **"Then fold 'Planned vs. actual' in here, as the parking lot suggests."** I recommend not to.
   `actuals` is a **second set of numbers** (period, runs, cost) that the verdict bar would read
   *instead of* the estimate. `assumed` is a **label on the one set** the document already has. They
   share a word ("basis") and no mechanism. Building them together means building actuals, which
   needs a source of truth the tool doesn't have. What this decision does buy for later: its tokens
   are the keys of a future basis map (option F), so `assumed: ["runs"]` → `basis: { runs:
   "assumed" }` is a one-line migration if measured figures ever arrive. Recorded, not built.
3. **"At 9 of 9 steps marked, the field says nothing."** This is the strongest objection. On a
   model-authored baseline nearly every number is a guess, and a group listing every step is a
   wall. My answer is that the value isn't the count, it's R2. Knowing that *the page's biggest
   finding* rests on three named guesses tells Kimmo which three questions to ask the client
   first. A natural next step would rank assumed figures by the cost they carry ("the assumption
   worth checking first"). That's arithmetic over existing data, but it's a new finding nobody has
   asked for. **Not proposed.** If Kimmo finds R2 alone too weak on the trial, that's where to go.
4. **"Variants can launder a guess."** A crawl variant that moves 240 assumed minutes into an
   approval step, and forgets to carry the mark, reads as more certain than its baseline. 41 §3.4
   carries minutes across variants but not their marks, and the tool can't check it without
   step-level correspondence across variants, which decision 33 forbids. Mitigated by text only:
   the readme now asks for the mark to move with the minutes (§4.3, Kimmo's §9 Q3). *(Amended
   2026-10-07: the same laundering applies to the shared `runs`/`rate`, which a variant can carry
   without their marks. The readme's step-3 clause (§4.3, Kimmo per ux/27 §12 item 2) covers it,
   again text only. Unlike minutes, this one would be checkable without step correspondence, since
   both are document-level; not proposed, for the same "nobody asked" reason as item 3.)*
5. **"A mark that survives an edit goes stale; a mark that clears on edit is inference."** True
   both ways. I chose stale-but-honest: the tool never decides a typed number is now known. It does
   mean the write surface (§7) isn't optional. *(Amended 2026-10-07, Kimmo per ux/27 §12 item 3:
   blanking a step's Times input clears its `perIteration` mark, and that is **not** the auto-clear
   refused here. A blank Times isn't a new number being believed; the step's own count ceases to
   exist and the step falls back to `runs`, so the mark would point at nothing, and import (§4.2)
   would drop it with a warning anyway. Editing any number to another number still never touches a
   mark. Exact behaviour: ux/27 §2.4.)*
6. **"Five step tokens and four document tokens is a form."** It's the smallest set that covers
   every input to every priced formula (`DOC_LEGEND.cost`), plus the one time input
   (`pickupWaitHours`, amended 2026-10-06), which is the field most likely to be guessed. Anything
   smaller (option C) loses the R2 clause, which is the point. Anything larger (`iteration`,
   `EXTRA minutes`) is unasked for.
7. **"The real fix is upstream: don't let a model guess."** The readme already interviews first. In
   consulting use, though, the map is often drawn before the owner is available, and a disclosed
   guess is the honest artifact. This field doesn't encourage guessing. It stops the tool erasing
   the disclosure.

---

## 9. Decided (Kimmo, 2026-10-01)

All five answered as recommended, relayed by the coordinator.

1. **Build this at all, now?** **Yes**, independently of decision 57. It goes to `belle` for the
   §7 pass, then `data`.
2. **List (D) or boolean (C)?** **List**: per-figure `config.assumed`, plus the top-level list.
3. **Carry marks across variants?** **Yes, text only**: one readme sentence (§4.3). No check.
4. **`iteration` in the document vocabulary?** **No.** Vocabulary stays `runs`, `rate`,
   `subscriptions` until a document guesses an iteration.
5. **Keep it out of the lane chart (§3.2)?** **Yes.** No `isGapRow()` change and no lane mark.
   Disclosure is not a gap.

> **Note, 2026-10-06 (hal):** the answers above stand as given. Q4 was about `iteration`, and
> `iteration` is still out. The vocabulary has since gained `pickupWaitHours` through a separate
> decision of Kimmo's: [59](59-handover-wait-estimates.md) §0 Q9 ("mark it `ASSUMED` under decision
> 56 when guessed") and §3, with the wire name finalised 2026-10-06 ([60](60-pickup-wait-shipped.md)).
> The document vocabulary is therefore `runs`, `rate`, `pickupWaitHours`, `subscriptions` (§2.2).

> **Note, 2026-10-07 (hal):** Kimmo decided [`ux/27`](../ux/27-assumed-figures.md) §12's four open
> questions, all as recommended except item 4, where he chose the alternative ("A", not `≈`):
> 1. R1 reworded to "Every figure that uses them …" and the legend's "not stated, not confirmed"
>    replaced. **Accepted** (§3.1, §4.3).
> 2. Readme step 3 carries the `assumed` marks on shared values. **Accepted**, text only (§4.3).
>    This widens Q3 above from minutes to the shared document-level figures; Q3's answer stands.
> 3. Blanking Times clears its mark. **Accepted, and ruled not the §8.5 auto-clear** (§5, §8.5).
> 4. Glyph: plain **"A"** (§7).

---

## 10. Docs to reconcile when built (not edited here)

- `AGENTS.md`: Node types (`config.assumed`), Export/Import (both lists, the warnings including the
  `pickupWaitHours` row, no bump; and remove the "Decision 56's `assumed` token for it is **not
  built**" line under `pickupWaitHours`), Analysis view (R1/R2, the Gaps group, the Flow wait
  card's clause, and *not* in `isGapRow()`), Pipeline store (top-level `assumed`).
- `docs/design/product/in-file-readme.md` and the readme block: procedure steps 2, 3 and 4 and the
  example *(amended 2026-10-07: step 3 added)*.
- `backlog.md`: a BL-014 child pointing here (I can't write outside `docs/design/`; paste-ready
  text was handed to the coordinator 2026-10-01).
- `product/parking-lot.md`: gap 1 points here. "Planned vs. actual" gains a note that §8.2's
  migration path exists.
- `product/pipeline-analysis.md`: the R2 clause next to the category definitions.
- Decision 60's "not built" line for the `pickupWaitHours` token: a dated pointer once this ships.

*Design artifact. It authorizes `data` to build the scope above, with
[`ux/27`](../ux/27-assumed-figures.md)'s write surface and final strings, now that `belle`'s pass
(§7) is done. It authorizes no change beyond that scope.*
