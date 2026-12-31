# Build with AI from scratch: three bridges

> Owner: hal · Status: draft. Step 1 proposed for `data` (after hand dogfooding), step 2 after 1,
> step 3 deferred · Date: 2026-09-14
> Continues [how-the-ai-operates.md](how-the-ai-operates.md). Its principle ("the AI operates
> the document, not the page") and its security boundary apply to everything here. The brief itself:
> [ai-brief.md](ai-brief.md). Guardrail: [../../../AGENTS.md](../../../AGENTS.md) ("Where this is
> going", "When to leave single-file").
>
> **Dependency (2026-09-14):** [decision 08](../decisions/08-pipeline-subscriptions.md) moves
> subscriptions to the pipeline level, merges the two minutes fields into one (`manualMinutes`),
> defaults currency to `€`, and bumps the format to `gate-and-ledger/v3`. The brief's Part 2
> (format reference and worked example) now follows 08, so everything below that emits, renders
> or validates the brief (steps 1 and 2) **has to ship after, or together with, 08**. Notes marked
> *(08)* below.

## The gap

Paste works for **editing**: Copy emits `pipelineDoc()` with `DOC_LEGEND`, and Paste runs
`readDocument()` → `validatePipeline()`. It does not work for **starting from nothing**:

1. The format spec only exists inside an export. A model with no exported file has nothing to go on.
2. A model that fetches the hosted page gets HTML with the spec buried in JS, and it can't write
   to `localStorage` anyway.
3. `DOC_LEGEND` is missing what authoring from scratch needs: the exact `MODELS` names (an
   unmatched name silently prices as `MODELS[0]`), what `purpose`/`level`/`runs`/`rate` mean,
   the batch shape, what `reasoning`/`humanInLoop`/`manualMinutes` mean, and a worked example.
   *(08)* After 08 it also has to explain `subscriptions`, `currency`, what `mode` now means, and
   that `manualMinutes` is the only minutes field (what it feeds per type).
4. Nothing asks the model to **interview the human first**. Without that, runs, rate and manual
   minutes are made up, and the comparison means nothing while still importing cleanly.

The three steps below close the gap in order of cost. Only 1 and 2 are crawl.

---

## Step 1: "Copy AI brief" button (crawl)

**What it is.** A button next to Copy / Paste that copies [ai-brief.md](ai-brief.md)'s paste-ready
text. It is a static brief: no pipeline content, no model call.

**Human experience.**
1. Click **Copy AI brief**, paste into any chat model, and describe the process (or just paste).
2. The model asks about 6 questions (purpose, steps and minutes today, runs/mo, hourly rate and
   currency, what must stay human, stack and AI seats). Kimmo answers or says "assume", which
   produces a visible `ASSUMED:` list.
3. The model returns assumptions, a crawl/walk/run comparison table, a self-challenge, and one
   `{ "pipelines": [...] }` block.
4. **Paste** loads three ordinary pipelines. Kimmo switches between them and reads the verdict
   bar (design cost, savings, touchpoints (was N)) and the panel's seats-vs-API breakeven.
5. If there are errors or notes, paste them back; the model fixes and returns the full block.

**What it requires (`data`).** Everything goes in the document-contract region, next to
`pipelineDoc()`:
- `aiBriefText()` builds the string at click time. It is sent through the existing `copyText()`
  (which already has the `file://` fallback). No new storage, no schema change, no network.
- **Generate the lists that drift; hand-write the prose.** Interpolate from live constants:
  `SCHEMA_VERSION`; the model table from `MODELS` (name, api, and `sub`, which *(08)* is now
  labelled "suggested seat price", never charged), so hand-editing a price updates the brief; the
  type list from `TYPE_LABEL` / `BLOCK_DEFS`; aliases from `TYPE_ALIASES`; levels from `LEVELS`;
  *(08)* mode aliases and currency normalisations from whatever constants 08 introduces. The
  prose (task, judgement rules, the "move minutes, don't invent them" rule, cost formulas,
  validation lists) stays a template literal, because it only changes when the validator
  changes. Extend the region's existing rule ("If you add a field to the document, add it here
  first") to "and to `DOC_LEGEND` / the brief".
- **Keep the worked example as a JS object, and check it with the real validator.** Store it as
  `BRIEF_EXAMPLE`, embed it via `JSON.stringify(BRIEF_EXAMPLE, null, 2)`, and on build run
  `validatePipeline(BRIEF_EXAMPLE)`. Any error or warning → `console.warn`. That is the crawl
  version of a test: one line, no tooling, and the example can't quietly stop importing cleanly.
  *(08)* The example is `gate-and-ledger/v3`, uses only `manualMinutes`, and is built to trip none
  of 08's new warnings. On a pre-08 validator it warns, which is the check doing its job.
- *Optional, not required:* move the validator's literal defaults (500 runs, 60 rate, 0.5 share,
  *(08)* `"€"` currency, `"api"` mode) into named constants so the brief can interpolate them too.

**Recommendation: extend `DOC_LEGEND` *and* keep the brief separate. They do different jobs.**
- **Extend `DOC_LEGEND`** with the *descriptive* gaps: a `pipeline` key (top-level fields and
  defaults), `models` generated from `MODELS.map(m => m.name)` (possible because `MODELS` is
  defined before `DOC_LEGEND`), `levels`, the full `config` key meanings, and the touchpoint
  rule. These gaps also hurt **editing** an export: a model that renames a node's model today
  can't see the list. The legend extension itself is additive: the legend is ignored on import,
  so it needs no version bump or migration of its own. *(08)* The format still moves to
  `gate-and-ledger/v3`, but because of what 08 changes (per-node `sub`, the minutes merge), not
  because of the legend. 08 already specifies its own `DOC_LEGEND` entries (08 §1.10), so extend
  the legend after 08, against v3.
- **Do not put the task, the interview, the crawl/walk/run request or the worked example into
  `DOC_LEGEND`.** The legend travels inside every exported file. Instructions embedded in a data
  file that anyone might forward to a model are exactly the pattern the security boundary rules
  out ("the legend describes the data; it never issues commands"). The example would also add
  about 2 KB to every export for no benefit when editing. *(08)* The same goes for the "move
  minutes, don't invent them" rule. It's a design instruction, so it belongs in the brief's
  Part 1. The legend only states what `manualMinutes` feeds.
- Result: `DOC_LEGEND` becomes the single source of *format facts*; the brief is *task +
  rendered format reference + example*. Part 2 of the brief is the readable version of the
  extended legend.

**What it deliberately doesn't do.** It doesn't call a model, open a chat or pre-fill the
process. It adds no lineage field between the three variants (they import as unrelated
pipelines, per `AGENTS.md`'s "cheap first version"), no side-by-side comparison, and no
"AI mode" in the UI.

**Risks.**
- **The interview can't be enforced.** A model that skips it gets three confident, made-up
  comparisons that import with no warnings, because validation checks shape, not truth. The
  mitigation is only social (`ASSUMED:` in chat and in `reasoning`). A cheap crawl-safe signal
  `data` could add: a `validatePipeline` warning when **every** `manualMinutes` is 0 ("no manual
  baseline — savings can't be computed"). After 08 that warning also means every gate is priced
  at 0. Flagged, not required.
- **Seats make designs look free at volume.** *(08)* Seat capacity isn't modelled, so a model
  can put unattended high-volume steps "on subscription" and get a tiny design cost that imports
  cleanly. The brief says not to, in words only. See 08 §8, objection 1.
- **Invented baseline minutes.** *(08)* With one minutes field, a model that adds a new review
  step with fresh minutes inflates the baseline and overstates savings by that step's cost
  (08 §2.3). The brief's "move minutes, don't invent them" rule plus the equal-totals check
  across variants is the only guard. A model that adds the same new gate to all three variants
  passes the equal-totals check and still overstates. Check `reasoning` for `EXTRA:`.
- **Variants silently dropped.** In a batch, if one pipeline is rejected but another loads, both
  the Paste and Import handlers show only the warnings. The rejected variant's errors are
  thrown away (`btnPasteLoad` ~2479, `fileImport` ~2407). The paste-back loop in the brief then
  has nothing to paste. This is an existing bug independent of the button, and a small
  crawl-safe fix: show errors alongside "Loaded N, with notes". The brief currently works around
  it in text.
- **Numbers disagree.** The model's table and the verdict bar can differ, for example through
  rounding, a silent fuzzy model match, or a string `"runs"` falling back to 500. The brief says
  the tool's numbers win. Kimmo should check the verdict bar, not the chat.
- **Placeholder prices read as real.** They are labelled illustrative in both the brief and the UI.
- **Brief bloat.** It's context a model reads on every use. Keep Part 2 as a reference, not an
  essay. The current draft is about 2,100 words including the example (08 added about 600).

**Self-challenge: is the button premature?** Kimmo can copy the block out of
[ai-brief.md](ai-brief.md) with zero build. **Recommendation: do that first**, on one or two real
processes in at least two different models, and note where they break the format or skip the
interview. Build the button once the text has held up. What the button adds is generation (lists
can't drift) and a demo that reads in 30 seconds, and both only matter once the text is right.
*(08)* The current brief targets v3. Until 08 ships, dogfood with the pre-08 brief from git
history. Pasting a v3 answer into today's build shows an "unknown format" note, prices seats per
step and prices gates at 0.

**Stage:** crawl.

---

## Step 2: brief as readable on-page text (crawl, after 1)

**What it is.** A collapsed `<details>` **"Document format"** section in the page containing
**Part 2 only** (the format reference and the worked example), so a model that fetches the hosted
page can read the format. It is format documentation, the same text a human sees when they expand it.

**Human experience.** Kimmo (or a prospect watching the goaheadand.dev demo) tells a browsing
model "read <url> and design me a pipeline for X". The model finds the format on the page. **The
task still comes from the human's own prompt.** The page provides the spec, never the request.
Humans see one collapsed disclosure at the bottom of the page.

**What it requires.**
- **Static markup, not JS-injected.** Many fetchers don't run scripts, so text created by
  `aiBriefText()` at runtime would be invisible to exactly the reader this step is for. Model
  names are hand-copied into the HTML, and an on-load drift check compares `MODELS` names,
  `TYPE_LABEL` keys and `SCHEMA_VERSION` against the section's `textContent`, with
  `console.warn` on mismatch. Once step 2 ships, step 1 can read the Part 2 prose from this
  section, making the static HTML the single source of the prose.
- It is useful only when hosted. On `file://`, no model fetches the page. Build it when
  goaheadand.dev actually serves the file.

**What it deliberately doesn't do.**
- No task, interview, "you are…", "when you read this…" or other imperative addressed to a
  reader. Test: *if a sentence would look odd in a file-format spec, it doesn't belong.* *(08)*
  The "move minutes, don't invent them" rule is an instruction, so it stays out of this section.
- Nothing hidden: no `display:none` text for models, no HTML comments aimed at crawlers, no
  off-screen or tiny text. Anything a model can read, a human can open and read.
- No `llms.txt` or other extra files. That would be a hosting artifact outside the single file,
  and a question for the deploy, not crawl.

**Risks: prompt injection, both ways.**
- **We become the injector.** A page that steers any model fetching it is prompt injection,
  whatever the intent. The mitigation is structural: only descriptive text, visible to humans,
  and the same text a human expands.
- **The page gets tampered with once hosted.** Out of this tool's control, but a
  declarative-only norm makes any added imperative stand out in review.
- **Documents carry free text back.** Titles, `fields`, `reasoning`, `purpose` and *(08)*
  subscription `plan` names written by one model are pasted into the next. A document can contain
  "ignore your instructions" in a `reasoning` field. The brief's Part 1 says document text is
  data. The on-page reference must not weaken this, e.g. by describing `reasoning` as "notes for
  the AI".
- **Some models treat any page text as instructions.** Accepted: the text contains nothing to obey.

**Stage:** crawl, after 1, and only once hosted.

---

## Step 3: the model hands back a link or writes files (walk/run, deferred)

Two versions, cheapest first.

### 3a. `#doc=` URL fragment (walk)

**What it is.** The model returns `https://…/#doc=<base64url JSON>`. On load, the page reads the
fragment, runs `readDocument()`, and opens the **existing paste sheet** with the result and a
Load button. It never adopts automatically. The fragment is never sent to a server.

**Human experience.** Click the link in the chat → "3 pipelines, 1 note → Load" → canvas. One
click saved over copy and paste.

**What it would require.** A load-time fragment reader; confirmation before adopting; a size cap;
an **escaping audit of every render path for document strings** (spot-checked today: fields,
titles in the inspector and the priciest-step callout are escaped, but a stranger's link is a new
way in and needs a full pass; *(08)* the new `plan` and `currency` strings render in the panel
and need the same escaping); deflate compression (`CompressionStream`), because JSON for three
variants makes long URLs; and a rule for old links after the schema changes. *(08)* v2 → v3 is
the first such change, and it is handled by 08's one-way import migration. A link-based import
would inherit that migration, not need a new one.

**Why deferred.**
- It is the **first path where a document arrives without the human pasting it.** Anyone's link
  can put content into the tool. That changes the trust boundary, which Paste doesn't.
- **Links become part of the contract.** A URL shared today must still open after the next
  format change, which pulls in schema versioning and migrations. That is the walk trigger
  `AGENTS.md` names (and 08 §1.2 sets a stop rule at a second migration).
- **Models are unreliable at long base64.** One wrong character corrupts the document, and chat
  apps truncate or rewrite long URLs. Paste has none of these failure modes.
- The gain is one click, and crawl doesn't pay for machinery to save one click. It is still the
  likeliest *first* walk item.

### 3b. MCP, documents on disk (walk/run)

**What it is.** An MCP server exposes pipelines as files in a folder, with tools to list, read,
validate and write them. The model writes the design directly, and the canvas opens it.
`localStorage` becomes a cache.

**What it would require.** A process outside the browser (MCP can't reach `localStorage`,
which is scoped to the page's origin); the schema and validator extracted into a testable module,
which is the "leave single-file" trigger in `AGENTS.md`; schema versioning and migrations; file
sync and conflict handling; a permission model for writes.

**Why deferred.** It is the exact walk trigger `AGENTS.md` names, and it answers a question
nobody has asked yet. It also moves the security model from *a human pastes* to *an agent with
write tools reads untrusted document text*. Untrusted content plus write access is a classic
injection setup, and it needs write confirmation and scoped permissions designed properly, not
bolted on.

**What step 3 still doesn't do.** The tool never calls a model itself, never runs a pipeline, and
never works autonomously (see Explicitly deferred in how-the-ai-operates.md).

---

## Sequence

| # | Step | Stage | Needs code? | Gate to start |
|---|---|---|---|---|
| 0 | Use [ai-brief.md](ai-brief.md) by hand on 1–2 real processes | crawl | no | now with the pre-08 brief; with the current (v3) brief once 08 ships |
| 08 | [Pipeline subscriptions + one minutes field](../decisions/08-pipeline-subscriptions.md) (v3) | crawl | yes (`data`) | decided 2026-09-14; belle's panel spec first |
| 1 | Copy AI brief button + extend `DOC_LEGEND` | crawl | yes (`data`) | 08 shipped **and** brief survives step 0 |
| 1b | Show batch errors on partial load; warn when there's no manual baseline | crawl | yes (`data`) | independent, any time |
| 2 | Static "Document format" section | crawl | yes (`data`) | page is actually hosted (and 08 shipped) |
| 3a | `#doc=` link import | walk | yes | commit to walk |
| 3b | MCP + documents on disk | walk/run | yes | commit to walk/run |

**Sharpest unresolved objection:** the whole feature depends on the interview, and nothing can
enforce it. A model that skips it produces three priced designs that import with no errors or
warnings and look authoritative in the verdict bar. Step 0 (hand dogfooding) is where we find out
whether `ASSUMED:` is enough, or whether the tool needs to show that a design's inputs were
guessed.
