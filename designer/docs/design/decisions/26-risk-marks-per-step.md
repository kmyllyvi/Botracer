# 26 — Risk marks per step: what they mean, and how an author judges them

> Owner: hal · Status: **binding design decision, nothing shipped** · Date: 2026-09-17
> Builds: `data`, **after** `belle` settles the card (§5) and Kimmo answers §9.
> Wording: `belle` owns every final string. Every quoted sentence here is a *claim specification*.
> Trigger: `backlog.md` → BL-008a, the first
> child of BL-008, decided by Kimmo 2026-09-17 as **option 1 — field by field, stays crawl**.
>
> Reads: [`decisions/08-pipeline-subscriptions.md`](08-pipeline-subscriptions.md) §1.2 (the
> format-bump rule) · [`decisions/16-iterations.md`](16-iterations.md) §1.5, §2 (the scoped
> exception, and the `perIteration`/`people` validation shape this field copies) ·
> [`decisions/22-baseline-documents-and-honest-categories.md`](22-baseline-documents-and-honest-categories.md)
> §4.1 (the prohibition on synthesising a claim the arithmetic cannot support) ·
> [`decisions/11-canvas-stage-bands.md`](11-canvas-stage-bands.md) §2 (`config.stage`, the additive-
> field precedent) · [`product/pipeline-analysis.md`](../product/pipeline-analysis.md) §2.6
> (`mustStayHuman`) · [`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)
> (the worked example in §7) · `backlog.md` → BL-010.
> Checked against `index.html` 2026-09-17: `validatePipeline` config rebuild (~1839–1953, the
> `stage` / `mustStayHuman` / `perIteration` / `people` branches), `DOC_LEGEND` (~2070–2092),
> `pipelineDoc` (~2098), the `mustStayHuman` toggle handler (~2771, ~3293), `scrumBaselinePipeline`
> (~1379–1418).

---

## Finding

The document can price a step and it can say who does it. It cannot say **what the step touches**,
and that is the input to every decision about how much checking the step gets once someone builds
it. Cost and risk are uncorrelated, and the Scrum baseline proves it in one line (§7):

> The two steps that carry risk marks account for **€432 of €23,040 per sprint — 1.9% of what this
> process costs.** The step that is **60%** of the cost carries none.

A tool that only knows the cost column will point at *Implement the story* every time and never at
*Promote build to production*. That is not a ranking error; it is a missing axis.

**This decision adds one optional `config` field, one `legend` entry and one chip.** It changes no
formula, no touchpoint count, no category, no ledger bar and no threshold. `format` stays
`gate-and-ledger/v3` (§4.5). The hard part is not the field — it is §2 and §3: what each mark means
precisely enough that two authors mark the same step the same way, and the rule that keeps this
axis from collapsing into the one the tool already has.

**Where I push back on the brief, up front** (argued in §8): the backlog says *"shown as a small
chip"*, singular. Four independent facts do not fit in one chip without becoming either a truncation
or a severity badge, and a severity badge is exactly the failure this whole decision exists to
avoid. §5 hands `belle` that problem explicitly rather than letting it be settled by default. And
§8.4 states the kill condition for the field, which nobody asked me for: if no external consumer has
read `riskMarks` by the time the next epic is picked up, the field should be **removed**, not
justified by growing a finding for it.

---

## 1. The field

### 1.1 Shape

| | |
|---|---|
| Key | `config.riskMarks` |
| Type | array of strings — a **set**: order-insensitive, duplicate-free |
| Vocabulary | exactly four, closed: `"money"`, `"customer-facing"`, `"irreversible"`, `"personal-data"` |
| Cardinality | zero to four marks per step |
| Applies to | `agent`, `augmented`, `tool`, `gate` — **not** `trigger`, **not** `output` (§1.3) |
| Default | **absent.** Never inferred, never pre-set, never defaulted from type, stage, title or cost (§1.4) |
| Written | only when at least one mark is set; an empty set is written as *absence*, never `"riskMarks": []` (§4.2 — this is load-bearing for BL-010, §6.3) |
| Serialisation order | canonical, fixed: `money`, `customer-facing`, `irreversible`, `personal-data` (§4.2) — **carries no severity meaning** |
| Enters a formula | **no.** Zero effect on cost, baseline, savings, touchpoints, categories, levers, ledger bars or breakeven |
| Undo | yes — a discrete toggle, same path as `mustStayHuman` (push undo → `renderNodes()` → `persist()`) |

### 1.2 Why `riskMarks` and not `risk`, `risks` or `riskLevel`

- **`riskLevel` is banned by construction.** It would be the same category error BL-010 exists to
  name: a scalar implies an ordering, an ordering implies a threshold, and a threshold implies the
  tool assessed something. It did not; the author asserted four facts.
- **`risks`** reads as free text ("what could go wrong here"), which is a threat model. These are
  not hazards; they are **properties of what the step touches**. "Mark" is the right noun — it is
  what the author *put on* the step, not what the tool found.
- **`riskMarks`** matches the file's existing camelCase config keys (`manualMinutes`,
  `mustStayHuman`, `humanShare`, `perIteration`). Its values are kebab-case, matching `config.stage`
  (`plan`, `build`) and reading cleanly as prose in the legend.

The four value strings are the backlog's four words, normalised: `money` · `customer-facing` ·
`irreversible` · `personal-data`. Read aloud they form the sentence an author is actually answering:
*"this step touches money / reaches a customer / can't be undone / handles personal data."* No
renaming; `personal data` → `personal-data` is the only transformation, and `pii` is accepted as an
import alias (§4.3) because a model asked to fill this in will emit it.

### 1.3 Which node types can carry it — `agent`, `augmented`, `tool`, `gate` only

The backlog does not restrict this the way `mustStayHuman` is restricted to `gate`/`augmented`, so
the call is mine. **The four priced work-step types, excluding the two boundaries.**

| Option | Verdict | Why |
|---|---|---|
| All six types | **Rejected** | `trigger` and `output` are boundaries, not actions, everywhere else in this codebase: they carry no `manualMinutes`, no `perIteration`, no cost, and `analyzeProcess()` excludes them from every category. Assurance — the thing these marks feed — is *checking attached to an action*. There is nothing to check on a boundary: you check the step that produces the output, not the fact that an output exists. A mark no consumer can act on is worse than no mark, because it looks like coverage. |
| `gate` / `augmented` only (the `mustStayHuman` type set) | **Rejected**, and it is the tempting wrong answer | It assumes risk lives where people are. The worked example says otherwise: the two marked steps in the Scrum baseline are a **`tool`** (promote to production) and a `gate`. Restricting to human steps would mark the safe half of the document. |
| **`agent`, `augmented`, `tool`, `gate`** | **Chosen** | Exactly the set that already means "a work step" in the engine (`manualMinutes`, `perIteration`, the four analysis categories). `data` copies the `perIteration` validation branch verbatim, including its warning shape. One type set, one precedent, no new concept. |

**The known cost of this, stated so it can be reversed:** a webhook trigger carrying customer
records, and an output that is literally "email sent to the customer", are both real and both
unmarkable under this rule. The workaround is the honest one: if the ingest or the send is an
*action* with effects, it is a `tool` step, not a boundary — and modelling it that way also gets it
a cost, a count and a place in the ledger, which a boundary never had. If authors keep hitting this,
**widen the type set** — that is additive and costs nothing. Narrowing later would silently drop
marks authors had typed. The conservative direction is the correct one even if the call is wrong.
§9 item 2.

### 1.4 The tool never infers a mark — and a pre-filled suggestion is inference wearing a hat

The backlog states this and I am hardening it into a prohibition, because the shortcut is obvious
and the damage is not:

> **Binding.** No mark may be set, pre-selected, suggested, defaulted or highlighted by the tool
> from any property of the document — node type, `config.stage`, title text, cost share, connection
> topology, `mustStayHuman`, `level`, or a model call. The author sets every mark by hand, or the
> step is unmarked.

Two reasons, and the second is the one that matters:

1. **It would usually be right, which is the problem.** A `tool` in the `deploy` lane is
   irreversible maybe nine times in ten. The tenth is a deploy to a staging environment behind a
   flag — and that tenth case is the entire reason the field exists. An inferred mark is
   unfalsifiable in exactly the case where being wrong costs something.
2. **An inferred mark stops being read.** The moment the tool fills these in, the author skims
   instead of judging, and the field degrades into decoration that a downstream builder will
   nonetheless trust. Compare decision 22 §4.1's refusal to read `config.stage` as a value-add
   signal: *"a judgement the stage field was never asked to carry."* Same refusal, same reason.

A **static** example in hint text ("a production deploy is usually irreversible") is not an
inference about this node and is permitted — `belle`'s call.

**Corollary, equally binding: absent means "not stated", never "safe".** No surface may render an
unmarked step as *"no risk"*, *"low risk"*, *"clear"* or a zero count. Same rule `level` already
carries (decision 22 §3.3: *"Absent means 'not stated'"*), and it is the precondition for BL-010's
acceptance criterion that a step with no marks shows **no** assurance value rather than a default.

---

## 2. What each mark means, and how an author judges it

This section is the deliverable. The field is worthless if two authors mark the same step
differently, and it is worse than worthless if one author marks everything. Each mark gets: a
**definition**, a **one-line test** phrased as a question with a yes/no answer, and an explicit
**not this** — because in practice over-marking, not under-marking, is the failure mode.

### 2.0 Five rules that apply to all four marks

1. **Mark the step, not the process.** Ask only about *this step's own* inputs and effects. A step
   in a workflow that eventually charges a customer is not `money` because of the workflow. If every
   step inherits every mark, the field is noise and the next reader will ignore all of it.
2. **Controls are not risks.** A step that exists to *check* another step does not inherit that
   step's marks. *Release go/no-go* is unmarked; *Promote build to production* carries the marks.
   This is the single rule that does the most work in practice (§7), and it is the one that keeps
   the assurance axis coherent later: assurance is the check you add, so if checks were themselves
   marked, the derivation would chase its own tail.
3. **Mark what is true of the step as designed, not the worst case imaginable.** These are facts
   about effects, not a threat model. "An agent could hallucinate a wire transfer if someone gave it
   banking credentials" is not a reason to mark a summarising step `money`.
4. **Zero marks is a real answer and should be the common one.** Expect roughly one step in five to
   carry any mark at all (§7: 2 of 17). If more than half your steps carry three or four marks, you
   are marking the process, not the steps — re-read rule 1.
5. **The marks are independent, not exclusive, and not ranked.** A step commonly carries two
   (`customer-facing` + `irreversible` is the classic pair). Carrying three is not "worse than" two;
   the four ask different questions and are answered separately.

### 2.1 `money`

> **Definition.** This step moves, commits, prices or authorises money, or writes a number that
> someone will be paid or billed from.

> **Test.** *If this step ran twice by mistake, would anyone be out of pocket — or hold a figure
> they will act on as if it were final?*

**Not this:**
- **A step that is expensive is not `money`.** This is the trap the cost engine sets. *Implement the
  story* is 60% of the Scrum baseline's cost and is not a `money` step. The mark is about money the
  step **moves**, never money the step **costs**.
- Reading, reporting or forecasting financial data. A dashboard that shows revenue is not `money`;
  the step that issues the credit note is.
- Steps whose only financial effect is the API spend of running them. That is what the ledger is
  for.

**Edge cases, decided:** a step that sets a price a human then approves **is** `money` (it commits a
number someone acts on; the approval is a control, rule 2). A step that files an expense claim is
`money`. Adjusting a quota or a rate limit that is billed is `money`.

### 2.2 `customer-facing`

> **Definition.** The output of this step reaches someone outside the team without another person
> reading it first.

> **Test.** *If this step produced something wrong, would an outsider see it before a colleague
> did?*

"Outside the team" is deliberately wider than "paying customer": a candidate, a supplier, a
regulator, a partner, the public. The load-bearing clause is **"without another person reading it
first"** — it is what makes this a question about *this* step rather than about the workflow's
eventual audience.

**Not this:**
- Internal work that is *about* customers. A CRM note, a support ticket triage, a customer-segment
  analysis: not `customer-facing`.
- A step whose output goes to a human reviewer who can stop it. That reviewer is a control (rule 2),
  and their presence is precisely what clears this mark.
- A demo to internal stakeholders. *Sprint review* is unmarked (§7) unless outside guests attend, in
  which case mark it and say so in `config.reasoning`.

**Known weakness, named now (§8.2):** this is the only mark that depends on what comes *after* the
step, so rewiring the graph can silently invalidate it. Re-check marked steps when you change
connections. The tool does not check this for you in crawl.

### 2.3 `irreversible`

> **Definition.** Undoing this step's effect needs more than an edit inside this workflow — another
> system, another person, an apology, or it cannot be undone at all.

> **Test.** *Could the person who runs this workflow undo the effect themselves, with the same
> tools, within the same day, without telling anyone?* If no — it is irreversible.

The three clauses are doing separate work: *same tools* rules out "we can restore from backup";
*same day* rules out "legal can retract it next week"; *without telling anyone* rules out "we just
email them a correction" — which is the definition of an apology, not an undo.

**Not this:**
- Hard-to-undo but undoable. Deleting a draft you can rewrite is not irreversible; it is annoying.
- A decision that has not been acted on. *Release go/no-go* is reversible right up until the deploy
  runs — the deploy is marked, the decision is not (rule 2).
- Cost or effort of undoing, on its own. Expensive-to-undo is still undoable.

**The archetype is "sent".** Email, message, payment, filing, publication, production deploy,
deletion of the only copy. If the verb is one of those, expect the mark — and expect
`customer-facing` alongside it about half the time.

### 2.4 `personal-data`

> **Definition.** This step reads, stores or transmits data about an identifiable person.

> **Test.** *Could someone with only this step's inputs or outputs in front of them work out which
> real person it is about?* Directly or by joining with something else they plausibly have.

Identifiable is deliberately broad: a name, an email, an employee or customer id, a photo, a free-
text CV, an IP address, a support transcript. "By joining" catches the pseudonymised case — a
customer number is personal data to anyone who can look the number up.

**Not this:**
- Aggregates and counts with no route back to an individual. "412 tickets closed" is not
  `personal-data`.
- The fact that a person *performs* the step. Every `gate` has a named human in it; the mark is
  about data flowing **through** the step, not about who is standing in it. Marking every gate
  `personal-data` is the most likely way this field gets ruined.
- Test fixtures that are synthetic. But if QA tests against a copy of production data, that step
  **is** `personal-data` — and noticing that is one of the more valuable things this field will do
  (§7).

**Edge case, decided against marking:** retrospective notes that mention colleagues by name. It is
arguably personal data, and marking it makes every human step in every document carry the mark,
which destroys the field's signal. If those notes land in a system where retention matters, the mark
belongs on the step that **stores** them, not on the conversation.

### 2.5 The author's obligation when a judgement is close

If applying a test needed more than a moment's thought, write the reason in the step's existing
`config.reasoning` field. The mark records *what*; `reasoning` records *why*, and BL-010's external
table will be applied by a person who was not in the room. No new field for this — `reasoning`
already exists and is already surfaced in the Analysis findings.

---

## 3. `riskMarks` and `mustStayHuman`: orthogonal, and kept that way on purpose

### 3.1 The two axes, stated once

| | `mustStayHuman` | `riskMarks` |
|---|---|---|
| Axis | **ambition** — how automated this step gets | **assurance** — how much checking this step gets |
| Kind of statement | a **decision** the author made | a **fact** the author observed about what the step touches |
| Scope | `gate`, `augmented` | `agent`, `augmented`, `tool`, `gate` |
| Shape | boolean, only `true` stored | set of up to four tags |
| Effect in the tool today | suppresses the ladder rung and ghost bar in Analysis | none (§1.1) |
| Who consumes it later | the person deciding whether to automate | the external assurance table (BL-010) |

All four combinations are legal and all four occur:

| | no `mustStayHuman` | `mustStayHuman: true` |
|---|---|---|
| **no marks** | *Implement the story* — 60% of the cost, touches nothing dangerous, automatable in principle | a step kept human for reasons that are not risk at all: a customer relationship, a team agreement, the author simply wants a person there. Legal, and the tool must not ask why. |
| **marks** | *Promote build to production* — `customer-facing` + `irreversible`, and **no person needs to stay in it.** Its assurance is a canary, a rollback path and an alert, all of which are themselves automatable. | *Release go/no-go* under a policy that requires a named approver — a decision **and** the facts that motivated it, recorded separately. |

The top-right and bottom-left cells are the point. If risk implied a human, the bottom-left cell
would be empty — and it is the most common cell in any real production workflow.

### 3.2 The prohibition

> **Binding.** A risk mark must never set, suggest, pre-select, default or highlight
> `mustStayHuman`, and `mustStayHuman` must never set or suggest a risk mark. No finding, chip, hint,
> tooltip, legend line or ladder rule may present a mark as a reason to keep a step human, or
> present the absence of marks as permission to automate one.
>
> Specifically: **no automation ladder rung is suppressed because a step carries a mark.** Marking a
> step does not make the tool stop pricing its lever.

Three reasons:

1. **It is the B5 error again.** Decision 22 caught the tool stating a claim its arithmetic does not
   support ("Bottleneck" from a cost share). "This step is risky, so keep a human in it" is the same
   move: a *policy conclusion* synthesised from a *recorded fact*, with no rule the reader can
   inspect. The rule that connects risk to a response is the external table, and it is deliberately
   not in this repo.
2. **"Needs checking" and "needs a human" are different answers, and conflating them is expensive.**
   Most assurance for `money` and `irreversible` steps is *machinery* — a spend cap, a two-key
   release, a dry run, a diff report, an off switch, an alert. Routing every marked step to a person
   produces a design that is people-expensive and no safer, which is the exact failure mode
   `AGENTS.md` asks me to price and argue against. A tool that nudged toward it would be nudging
   toward its own worst output.
3. **Auto-marking in either direction destroys both fields.** An auto-set `mustStayHuman` is a
   decision nobody made; an auto-set risk mark is a fact nobody observed.

### 3.3 The one thing that is permitted, and it is reporting, not inference

A future Analysis surface **may** *name* a marked step's marks alongside a lever it already computes
and already reports — e.g. appending *"; this step is marked irreversible, customer-facing"* to the
existing Cost-lever sentence, which since decision 22 §4.2 already ends with *"the document has no
throughput, quality or risk data to say whether it should move."* After this field, it has risk
data, and quoting it back changes no recommendation and no number.

**This is not in BL-008a.** It is listed here so BL-010 does not have to re-litigate the boundary:
quoting a mark the author typed is reporting; deriving a recommendation from it is the external
table's job.

### 3.4 What is explicitly out of scope for BL-008a

No new finding, no new category, no ledger change, no chip in the Analysis view, no filter, no
count in the header stats. The tempting one — *"4 steps carry risk marks and none is marked must
stay human"* — is refused: it is a sentence whose only possible reading is the recommendation §3.2
prohibits. The Analysis view gets risk marks when BL-010 gives it something defensible to say about
them.

---

## 4. The document contract

### 4.1 Where it sits

`config.riskMarks`, inside each node's `config`, alongside `stage` / `mustStayHuman` /
`perIteration` / `people`. Nothing at pipeline level. Nothing in `pipelineDoc`'s top-level shape.

### 4.2 What gets written

- Only when the set is **non-empty**. An author who clears every mark leaves the key **absent**, not
  an empty array. Same discipline as `mustStayHuman` (only `true` is ever stored) and `people` (only
  `> 1`).
- **Sorted into the canonical order** `["money", "customer-facing", "irreversible",
  "personal-data"]` on write, so two exports of the same design are byte-identical regardless of the
  order the author clicked, and a diff between two documents means something.
- The canonical order is **serialisation only**. It is not severity, not priority, not a ranking,
  and no surface may present it as one. §6.3 explains why this matters more than it looks.

Example node, unchanged in every other respect:

```json
{ "id": "prod-deploy", "type": "tool", "title": "Promote build to production",
  "config": { "stage": "deploy", "manualMinutes": 90, "perIteration": 0.5,
              "riskMarks": ["customer-facing", "irreversible"],
              "reasoning": "No staged rollout yet; a bad build is visible to users until the next promote." } }
```

### 4.3 What `validatePipeline` does

Copy the `perIteration` branch's shape exactly (index.html ~1923). `config` is rebuilt key by key,
so this must be copied explicitly or it is dropped. **Nothing here ever rejects a document** —
consistent with every additive field since v3.

| Input | Behaviour | Warning (`where + ": …"`, `belle` owns final wording) |
|---|---|---|
| absent / `null` | absent | — |
| empty array | absent | — (silent; an empty set is a legitimate "not stated") |
| valid marks on `agent`/`augmented`/`tool`/`gate` | normalised, deduped, sorted, stored | — |
| on `trigger` / `output` | whole field dropped, node imports unmarked | ``` `riskMarks` only applies to agent, augmented, tool and gate steps — ignored. If this boundary really performs an action, model it as a tool step. ``` |
| not an array (string, object, number) | whole field dropped | ``` `riskMarks` must be a list of marks — ignored. Use e.g. ["money","irreversible"]. ``` |
| a non-string entry | that entry dropped, the rest kept | ``` a risk mark must be text — ignored. ``` |
| unknown string, e.g. `"security"` | that mark dropped, the rest kept | ``` unknown risk mark "security" — ignored. Use money, customer-facing, irreversible or personal-data. ``` — one warning per offending mark |
| duplicates, e.g. `["money","money"]` | deduped | — (silent) |
| case / separator variants: `"Money"`, `"PERSONAL_DATA"`, `"customer facing"` | normalised and accepted | — (silent) |
| `"pii"` | accepted as `personal-data` | — (silent) |

**Normalisation rule, exact:** `String(v).trim().toLowerCase()`, then replace runs of `_` or
whitespace with `-`. Then the single alias `pii` → `personal-data`. Then match against the four.
That is the whole alias table; it is deliberately tiny. The case-insensitive-plus-separator rule
mirrors `config.stage`'s `trim().toLowerCase()` (~1851); `pii` earns its place because a model asked
to fill this field in will emit it, and the pasted-model-output path is the main way documents get
marks in the first place.

`TYPE_ALIASES`-scale synonym tables (`client-facing`, `external`, `gdpr`, `financial`) are
**refused**: each one is a small guess about what an author meant, and a wrong guess here writes a
fact the author did not assert. A warning naming the four legal values is better than a silent
correct-by-accident.

### 4.4 `DOC_LEGEND`

Appended to the existing `fields` sentence (the one that already documents `stage`,
`mustStayHuman`, `perIteration` and `people`):

> `config.riskMarks` (optional; agent, augmented, tool and gate steps) is a list of zero or more of
> `money`, `customer-facing`, `irreversible`, `personal-data` — facts about what this step touches,
> judged by the author. `money`: the step moves, commits or prices money (not: the step is
> expensive). `customer-facing`: its output reaches someone outside the team without another person
> reading it first. `irreversible`: undoing its effect takes more than an edit inside this workflow.
> `personal-data`: it reads, stores or transmits data about an identifiable person. The marks change
> no cost and no touchpoint count; they record how much checking a step needs, which is a separate
> question from how automated the process is (`level`). Nothing is inferred from a step's type,
> stage or cost, and an unmarked step means "not stated", not "safe". Unknown marks are ignored on
> import.

Two clauses in there are not decoration. *"not: the step is expensive"* is the single most likely
misreading (§2.1). *"a separate question from how automated the process is (`level`)"* is BL-010's
whole point, stated in the one place a reader with no access to the UI will see it —
`AGENTS.md`'s *"the document must be legible to a reader with no access to the UI"*.

### 4.5 `format` stays `gate-and-ledger/v3`, with no exception needed

Against decision 08 §1.2's three bump criteria, the same way decision 22 §3.4 argued it:

1. **Does an existing field's meaning change?** **No.** Nothing is re-read. Compare decision 16,
   which *did* meet this criterion (`runs` changed unit) and needed the §1.5 exception.
2. **Would omitting the field be ambiguous?** **No.** Absent means "not stated", and §1.4 makes that
   binding on every surface. There is no second possible reading.
3. **Would an old build silently misprice the document?** **No.** `riskMarks` enters no formula. A
   build predating this decision drops the key in its key-by-key `config` rebuild and prices every
   figure identically.

So this is the `config.stage` / `config.mustStayHuman` precedent: additive, no bump, no migration,
no `ACCEPTED_FORMATS` change. **Decision 16 §1.5's exception is not needed and is not cited.**

**One honest consequence, recorded rather than fixed:** because `validatePipeline` rebuilds `config`
key by key, a round trip through an *older* build **silently deletes** the marks. That is true of
`stage`, `mustStayHuman`, `perIteration` and `people` too, and a format bump would not fix it — it
would make the older build reject the document outright, which is worse for a field that carries no
money. For a display-and-handoff field with one reader build, silent loss on a downgrade path is a
display regression, not a mispricing. §9 item 4 if Kimmo disagrees.

---

## 5. Chip brief for `belle` — the handoff point

**This is where my ownership ends.** Placement, form, colour, label length, iconography, whether the
four read as four chips or one grouped element, and every final string are `belle`'s. What follows
is what the surface has to *communicate* and the constraints it cannot break.

**What it must communicate**

1. **Four independent facts, zero or more active.** Not a score, not a count that reads as a level,
   not a ranking. A step with three marks is not "worse" than one with two.
2. **Which marks, not how many.** A reader who sees the chip must be able to tell `irreversible`
   from `personal-data` without opening the card — those imply completely different checks, which is
   the entire reason the vocabulary has four entries instead of one.
3. **Zero is normal and invisible.** Follow the pill row's existing *"only for what exists"* rule
   (`AGENTS.md`, Node rendering): unmarked steps show nothing — no empty slot, no grey placeholder,
   no "0 risks". Expect ~80% of steps to be unmarked (§7).
4. **The author asserted this; the tool did not.** Nothing may read as an assessment, a warning, or
   a compliance status.

**Constraints**

- **Both shells.** Collapsed pill row and expanded card, per decision 17's rule that a fact visible
  in one is visible in the other. The write surface exists only on the expanded card.
- **Discrete, not continuous.** Marks are toggles, so the `mustStayHuman` handler path applies
  (push undo → `renderNodes()` → `persist()`), *not* the continuous-typing patch path. No
  `updateNodeCostChips()` involvement — the chip is not derived from anything that changes
  mid-keystroke.
- **Closed vocabulary in the UI too.** Four toggles. Not a free-text field, not a tag input, not a
  combo box — the field must never be able to grow a fifth value by typing.
- **It sits in a crowded neighbourhood:** the stage chip (header row 1, coloured), the cost pill, the
  must-stay-human pill. It must be distinguishable from all three, and in particular must not read
  as a *variant* of must-stay-human, since §3 spends a whole section separating them.
- **Colour is a trap, flagged not solved.** A red/amber treatment would be the first *severity*
  palette in the file and would contradict rules 1 and 4 above. The existing `--type-*` and
  `--stage-*` tokens are categorical, not ordinal, which is the right family. Yours to resolve.
- **Hint text compresses §2, it does not paraphrase it.** Each toggle needs the judgment test, not
  just the mark's name — "moves or commits money, not: this step is expensive" beats "Money".
  §2.1–§2.4 are the authoritative source; the *"not this"* half is the part that earns its pixels.
- **Words that must not appear:** "risk level", "score", "severity", "high/low/critical", "safe",
  "compliant", "unsafe". Same discipline as decision 22 §4.1's banned-word list.

**The question I am handing you unresolved:** the backlog says *"shown as a small chip"*, singular.
Four independent facts in one chip either truncates (losing requirement 2) or aggregates into
something that reads as severity (breaking requirement 1). I do not think one chip survives contact
with a step carrying three marks. Resolving that is the first thing to decide, and it may be worth
raising with Kimmo before drawing anything (§9 item 1).

---

## 6. What BL-010 needs from this field (light — not a design)

BL-010 will derive a per-step **assurance** value from these marks via a table that lives outside
this repo. I am not designing that. I am only checking that BL-008a does not paint it into a corner.

### 6.1 The table keys off the **set**, not a count, not a single mark

The four marks are not commensurable. `personal-data` alone points at access scope, retention and
who can read the logs. `irreversible` alone points at a rollback path and a dry run. Neither
substitutes for the other, and *"2 marks"* tells a reader nothing about which two. Any real table
will be written as predicates over the set — *"contains `irreversible` and `customer-facing`"* —
probably combined with things the document already has: the step's type (is it automated at all),
its volume (`perIteration` × `people`), and whether a person is kept in it (`mustStayHuman`).

All of those inputs exist today. **BL-008a paints no corner as long as the set survives losslessly
and the four wire names stay stable.**

### 6.2 The one thing that would paint a corner — prohibited pre-emptively

> **Binding on any future work.** Do not collapse the set into a scalar. No `riskScore`, no
> `riskLevel`, no max-severity field, no stored count, and no reordering of the canonical array that
> implies precedence. If a scalar is ever wanted, it is **derived at the point of display from the
> set**, never stored, and never fed back into the document.

A stored scalar would be lossy in exactly the direction the table needs (which marks, not how many),
and it would smuggle an ordering into the document that no one can inspect.

### 6.3 Absent must stay distinguishable from "all four are false"

BL-010's acceptance criteria already require that *a step with no risk mark shows no assurance value
rather than a default*. That is only implementable if the document can tell "the author did not
judge this step" from "the author judged it and found nothing". §4.2's rule — never write an empty
array, use absence — is what preserves that distinction, and it is why the field is an array of tags
rather than four booleans (`money: false` would assert a judgement nobody made).

The residual hole, named: an author who marks step A and leaves step B alone produces the same
document as an author who never opened step B. The document cannot tell "judged, clean" from "not
looked at". Closing that needs a per-step *reviewed* flag, which is a form field and is refused in
crawl (BL-008's own "if a field cannot be asked for in one line, it is not ready"). §9 item 3.

### 6.4 The wire names are now a cross-repo contract

BL-010's table will be written **outside this repo** against the strings `money`,
`customer-facing`, `irreversible`, `personal-data`. Renaming one later is a breaking change across
two projects, not a UI tweak. So: **fix the four wire values now, and let `belle` rename display
labels freely** — the `gate` / "Human actor" precedent (`AGENTS.md`, Node types), internal key
stable, UI label different, deliberate. If a mark's *name* is going to be argued about, argue about
it before `data` builds, not after.

---

## 7. Worked example: the Scrum SDLC baseline, marked

All figures from [`02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md) §3 and
decision 22 §5.3 (`iteration {sprint, 2}`, `runs 12`, `rate €72`, design €23,040/sprint). Node ids
from `scrumBaselinePipeline()` (~1379–1418). 17 work steps; `sprint-start` and `increment` are
boundaries and cannot carry marks (§1.3).

| Step | Type | Design €/sprint | Marks | Judgement |
|---|---|---|---|---|
| PO writes and scopes the story | gate | 576 | — | internal, reversible, no personal data |
| Backlog refinement | gate | 756 | — | " |
| Sprint planning | gate | 1,728 | — | " |
| Ticket board and transitions | tool | 0 | — | internal system of record |
| Daily standup | gate | 1,440 | — | " |
| **Implement the story** | gate | **13,824 (60%)** | **—** | the cost concentration carries no marks. §2.1's trap in one row |
| Peer code review | gate | 648 | — | a control (rule 2), not a risk |
| CI: build, tests, lint, SAST | tool | 0 | — | reversible, internal |
| Auto-deploy to staging | tool | 0 | — | staging: reversible, not customer-facing |
| QA verifies the story | gate | 1,296 | — | **conditional:** `personal-data` **if** QA tests against a copy of production data (§2.4). Unmarked here because this team does not |
| Manual regression pass | gate | 288 | — | same condition |
| Release go/no-go | gate | 108 | — | **a control, not a risk** (rule 2). The decision is reversible until the deploy runs |
| **Promote build to production** | tool | **0** | **`customer-facing`, `irreversible`** | the archetype: sent, visible outside, no staged rollout |
| Alerting and dashboards | tool | 0 | — | internal; would change if alerts reached customers |
| **On-call triage of production issues** | gate | **432** | **`personal-data`, `irreversible`** | triage reads customer records and can patch production data. Borderline — this is the step whose `reasoning` field must be filled in |
| Sprint review / demo | gate | 1,080 | — | internal stakeholders. Mark `customer-facing` if outside guests attend |
| Sprint retrospective | gate | 864 | — | §2.4's decided edge case: notes naming colleagues do **not** earn the mark |

**What the marked column costs: €432 of €23,040 per sprint — 1.9%.** What the unmarked 60% step
costs: €13,824. The most heavily marked step in the document (`prod-deploy`: two marks) has a design
cost of **€0**, because a tool's design cost is zero and its 90 by-hand minutes only ever fed the
baseline.

Three things follow, and they are why this field is worth a crawl-sized slot:

1. **Cost ranking and risk ranking disagree completely on a real document.** Nothing derivable from
   the ledger would ever have pointed at `prod-deploy`. That is the missing axis, demonstrated
   rather than asserted.
2. **`mustStayHuman` would have been the wrong tool for both marked steps.** Neither needs a person
   *added*; `prod-deploy` needs a canary and a rollback path, `support` needs scoped access and an
   audit trail. §3.2's prohibition, demonstrated.
3. **Two marked steps out of seventeen is the right density.** If this exercise had produced eleven
   marked steps, the field would already have failed.

**Authoring note, not a rule:** the baseline is a good place to apply marks *because* it records the
process as it actually runs. Decision 22 §7 E7 settled the analogous question for `mustStayHuman` as
a convention, not a validation rule; the same applies here. A baseline may carry marks and should.

---

## 8. Challenge: arguing against my own conclusions

1. **"Four marks is arbitrary; the real world has more."** Security and secrets handling, safety-of-
   life, regulatory filing, vendor lock-in, model-output attribution — all real, none in the
   vocabulary. The defence is that a closed four-value set fits a card without becoming a form, each
   of the four has a clean test, and a fifth can be added additively at any time with no migration.
   The concrete cost is predictable: **authors will cram "handles credentials" into `irreversible`**,
   because it is the nearest hole. If §7-style exercises keep producing that, add a fifth mark rather
   than let the four drift in meaning. Named, not fixed.
2. **"`customer-facing` is unstable under rewiring."** It is the one mark defined partly by what
   comes downstream (§2.2), so deleting a review step silently makes the mark wrong and nothing
   re-checks it. A consistency *warning* would be legitimate (flagging a contradiction is not
   inferring a mark), but it is not crawl-sized and is not in BL-008a. This is the weakest of the
   four definitions and I have not fixed it.
3. **"Restricting to four types loses the trigger and output cases."** Conceded in §1.3, with a
   workaround that is arguably a modelling improvement anyway. But I am aware that "model it as a
   tool step" is the kind of advice that sounds clean in a decision doc and irritating at 4pm with
   a half-drawn canvas.
4. **"A field the product does nothing with is furniture."** The sharpest objection, and it is
   correct as stated: in BL-008a a risk mark changes no number, no finding and no category (§3.4).
   `AGENTS.md`'s crawl job is *"improve the building blocks and the editing experience until Kimmo
   actually reaches for it to think with"* — and four inert chips is not obviously that. My defence
   is BL-008's own premise: this is a field a *consumer outside the tool* needs, justified by the
   sibling project's build method, and BL-008a is the smallest possible version of it. **The kill
   condition, which nobody asked me for: if no external table or build has actually read
   `riskMarks` by the time the next epic is picked up, delete the field.** Do not rescue it by
   growing a finding — that is how a tool acquires furniture, and the finding it would grow is the
   one §3.2 prohibits.
5. **"'The tool never infers' costs real convenience."** Yes: a `tool` in `deploy` is irreversible
   most of the time, and we make the author say so every time. §1.4 is my argument and I stand by
   it, but it is a genuine tax on the exact workflow the tool is for, paid on every step, to protect
   a minority case.
6. **"The prohibition will feel wrong the first time someone marks a payment step and the Analysis
   view offers a lever to automate it."** It will, and that is deliberate. The ladder ranks money
   only and always did (decision 22 §4.2), and it already carries the *"the document can't say
   whether this step should move"* caveat — which now, for the first time, has a concrete second
   axis to point at. §3.3 is the permitted relief valve and it belongs to BL-010.
7. **"The canonical sort order will be read as severity."** Probably, by somebody, despite §4.2 and
   §6.2 both saying otherwise. The alternative — preserving click order — makes exports non-
   deterministic and diffs meaningless, which is a worse cost paid every day against a misreading
   paid once. Alphabetical would be a neutral third option (`customer-facing, irreversible, money,
   personal-data`) and I would not resist it; it just reads worse in the legend.
8. **Where I think the backlog is slightly off.** *"Shown as a small chip"* (singular) quietly
   assumes the four marks aggregate. They do not — §6.1's whole argument is that the *set* is the
   unit and the count is meaningless. That is a UI consequence of a semantic decision, which is why
   §5 hands it to `belle` as an open question rather than as a spec.

---

## 9. Unresolved, or needs Kimmo

1. **Decided 2026-09-17 (Kimmo): four chips, one per mark.** Overrides the backlog's "a small
   chip" (singular). `belle` designs four independently-rendered marks, not one aggregated element
   — matches §6.1/§8.8's argument that the set, not a count, is the unit.
2. **Decided 2026-09-17 (Kimmo): as recommended** — `agent`/`augmented`/`tool`/`gate` only,
   `trigger`/`output` excluded. Widening later stays available if authors keep hitting the edge
   named in §1.3's "known cost" paragraph.
3. **"Judged and clean" vs "not looked at"** (§6.3). The document cannot distinguish them. Fixing it
   needs a per-step reviewed flag, which is a form field and refused in crawl. Confirm it stays
   refused.
4. **Silent loss on a downgrade round-trip** (§4.5). Shared with `stage`, `mustStayHuman`,
   `perIteration` and `people`. I recommend accepting it. If Kimmo wants it loud, the honest fix is
   a `legend`-level note about additive fields, **not** a format bump.
5. **Is `pii` the only alias worth accepting?** (§4.3.) It is the one a model will emit. Every other
   synonym I considered (`gdpr`, `financial`, `client-facing`, `external`) is a guess about intent.
6. **A fifth mark for security / credentials** (§8.1). Not now. Worth revisiting after two or three
   real documents have been marked, since that is where the drift will show.
7. **Decided 2026-09-17 (Kimmo): yes.** The Scrum baseline seed ships with the §7 marks
   (`prod-deploy`: `customer-facing`, `irreversible`; the on-call/support step:
   `personal-data`, `irreversible`) — `data` to add them in `scrumBaselinePipeline()` as part of
   the build.

---

## 10. Docs to reconcile when this is built (not edited here)

- **`AGENTS.md`** — *Node types* (`config.riskMarks`: which types, closed vocabulary, changes no
  cost, never inferred, and the one-line separation from `mustStayHuman`); *Export/Import* (the
  additive-field paragraph, the validation warnings, no format bump); *Node rendering* (the chip in
  both shells, discrete-action path).
- **`backlog.md`** — BL-008a points here; BL-010's "derived from risk marks"
  line points at §6. BL-010 stays blocked until this ships.
- **[`product/pipeline-analysis.md`](../product/pipeline-analysis.md)** — §2.6 (`mustStayHuman`)
  gains a cross-reference to §3 here, stating the two markers are separate axes. No category, no
  finding and no threshold changes.
- **[`product/ai-brief.md`](../product/ai-brief.md)** — a model asked to produce a pipeline must be
  told the vocabulary, the four judgment tests in short form, and that leaving a step unmarked is a
  legitimate answer. This is the field most likely to be over-applied by a model trying to be
  helpful; the brief should say *"expect roughly one step in five to carry any mark."*
- **[`product/critique-brief.md`](../product/critique-brief.md)** — a critique may point out that a
  step's marks look wrong; it must not propose `mustStayHuman` because of a mark (§3.2).
- **`ux/` (new or existing card doc)** — `belle`'s chip design, once §5 is picked up.
- **[`pipelines/02-scrum-sdlc-baseline.md`](../../../pipelines/02-scrum-sdlc-baseline.md)**
  — §7 gains the marked table from §7 here if Kimmo answers §9 item 7 yes; its `.json` gains two
  `riskMarks` keys.

*Design artifact only. Nothing here authorizes a change to the product's import, schema or render
code; `belle` designs the card next, then `data` builds — and only after §9 items 1 and 2 have an
answer.*
