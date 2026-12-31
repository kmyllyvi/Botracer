# How the AI operates: the document is the interface

> Owner: hal · Reviewed lens: neo · Status: principle decided; one crawl task defined · Date: 2026-09-11
> Ties the "design with AI" feature (goal #4) to the JSON-contract/legibility thread already in
> `AGENTS.md`. Reads: ../../AGENTS.md ("Where this is going"),
> [../pipelines/01-cost-model.md](../../../pipelines/01-cost-model.md),
> ../market/01-positioning.md.
>
> **Next (2026-09-14):** designing from scratch, not just editing an export —
> [ai-from-scratch.md](ai-from-scratch.md) (three bridges) and [ai-brief.md](ai-brief.md) (the
> paste-ready brief, including the worked example this doc asked for).

## The principle

**The AI never operates the HTML page. It operates the exported *document* (the pipeline JSON).**
The page is the human's editor and renderer; the document is the interface the model reads and
writes. An LLM is text-in/text-out — executing HTML is the browser's job — so the only sound way a
model "uses" this tool is by transforming its document.

This reframes goal #4: *design with AI* is a **document transformation**, not UI automation. The
model proposes/edits JSON; the human loads it and edits on the canvas; the model re-reads and
challenges. That loop needs no bespoke AI wiring in the product.

## The three possible bridges (and which we use)

1. **Paste-in / paste-out of JSON — the crawl bridge.** Export → paste into any chat model with a
   task → paste the returned JSON back via Import. Works today with a **generic, untrained** model
   because JSON-with-a-schema is native to LLMs, and the seed pipelines (`demoPipeline`,
   `sdlcPipeline`) act as few-shot examples.
2. **Browser-harness UI driving** — an agent with click/type tools operating the canvas. Possible,
   brittle, and wrong: such an agent should target the data layer / Import, not pixel-drag. Not a
   direction we build toward.
3. **MCP** — documents as resources a model reads/writes through clean tools. The structured
   version of (1). `AGENTS.md` already names it; it moves the source of truth out of `localStorage`
   onto disk. **Walk/run.**

**Decision (Kimmo, 2026-09-11): crawl uses JSON export/import as the bridge.** No MCP, no
browser-driving, no in-product AI calls during crawl. Export/Import is therefore load-bearing, not
a convenience — treat it as the API.

## The real enabler is legibility, not model capability

A generic model can already design-with-AI via paste **if the document explains itself.** The
blocker is not the model and not any AI feature — it is that the JSON is not yet self-describing.
This is the same point `AGENTS.md` already rates above any canvas feature:

> node ids are `n1`/`n2`, human-actor nodes serialize as `gate`, `config.fields` has no declared
> shape — "a model reading that has to guess." Fixing it "is worth more than any canvas feature."

So: **document legibility == AI-operability.** They are one task, not two.

## The one crawl-sized task this defines: a self-describing schema (v1)

Buildable now, and it unblocks everything downstream. Scope for `data` (from an approved artifact):

- **Read `format` on import.** It's written on export today but never read — make it real, while
  keeping the existing "old files without it still import" fallback (the `nodes`/`conns`-are-arrays
  guard stays).
- **Declare the shape of `config.fields`** and the node schema, so a reader knows what each field
  means without the UI.
- **Make the human-actor type legible** in the document — via a documented **legend** mapping
  `type:"gate"` → "Human actor". Do **not** rename the internal `gate` string: `AGENTS.md` forbids
  that without a data migration. Legibility comes from documentation/legend, not a rename.
- **Ship a short legend + one worked example** with (or embedded alongside) the export, so any model
  reads it correctly in-context.

This is a data-contract change, done carefully and backward-compatibly — not an AI build.

## Security boundary (important)

"Self-describing" means a **declarative schema/legend the human chooses to share** — never hidden
instructions the model auto-obeys. A page or document that makes any model execute embedded text is
prompt-injection, not a feature. The legend describes the data; it never issues commands.

## Explicitly deferred (walk/run — do not build in crawl)

- MCP resources / server; documents living on disk with `localStorage` demoted to cache.
- Autonomous live operation (model sees state → changes it → observes result).
- Any in-product model call or live cost-reasoning engine.

## Why this matters strategically

The moat sentence in positioning — "design the AI helped you reason about" — only works if a
generic model can actually read and rewrite the design. Legibility is the mechanism that makes the
whole differentiator real, and it's crawl-safe. **Make the document self-describing now; the AI
loop (paste today, MCP later) rides on top of it for free.**
