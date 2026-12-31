# 01 — Self-describing export legend

> Owner: data · Date: 2026-09-11
> Built from: [../product/how-the-ai-operates.md](../product/how-the-ai-operates.md) — the
> "self-describing schema v1" task, approved by Kimmo.

## Finding first (the slice was smaller than the artifact assumed)

The artifact and `AGENTS.md` describe a JSON that isn't legible (n1/n2 ids, `gate` only,
`format` written-but-never-read, undeclared field shapes). **The actual `index.html` is well ahead
of that.** Already present before this change:

- `SCHEMA_VERSION = "gate-and-ledger/v2"` with `purpose` and `level` fields and a v1→v2 story.
- `format` **is** read on import (`validatePipeline`), warns on unknown.
- `config.fields` shape is enforced (`{label,value}` + `config.reasoning` + agent `model/mode/sub/api`).
- `TYPE_ALIASES` — an author can write `type:"human"` (also person/approval/…) → `gate`.
- Semantic ids, auto-layout when x/y omitted, batch paste, author-facing validation messages.

So document legibility was largely solved **on the input side**. I reduced the slice to the real
gap rather than rebuild what exists.

## Shipped

`pipelineDoc()` — the single place the export shape is defined (used by both Export-to-file and
Copy-to-clipboard) — now embeds a `legend` object (`DOC_LEGEND`) in every exported document:
`about`, `nodeTypes` (incl. **`gate` = "Human actor"**, with the `human` synonym), `node` shape,
`fields` shape, `conns` shape. This makes an *exported* file self-explanatory to a fresh model with
no access to this codebase or the UI — the missing **output-side** half of legibility.

- **Additive & backward-compatible:** `legend` is an extra top-level key. `validatePipeline` reads
  only `format/name/purpose/level/runs/nodes/conns`, so the key round-trips harmlessly (export →
  import → export).
- **No contract violations:** `gate` not renamed (legend documents it instead), `STORAGE_KEY`
  unchanged, export field semantics unchanged. **No version bump** — legend is optional
  documentation, still `gate-and-ledger/v2`.

## Verified

- `node --check` on the extracted `<script>` — OK.
- App boots in the browser pane with **no console errors**.
- Exercised the **real Copy path** (`pipelineDoc` → serialize): captured output parses as JSON and
  contains `legend` with keys `about/nodeTypes/node/fields/conns`; `gate` documented correctly.
- Export-*to-file* couldn't be triggered in the sandbox (downloads + `navigator.clipboard` blocked
  on `file://`); verified through the identical `pipelineDoc()` serialization via Copy/`legacyCopy`
  instead. Honest gap: the file-download wrapper itself was not exercised, only the document it
  serializes.

## Deferred / not built

- MCP, on-disk source of truth, live AI operation — walk/run, per the artifact.
- A `v3` bump — not warranted for additive documentation; bump when field *semantics* change.

## Follow-up flagged (not code)

`AGENTS.md` "Where this is going" is **stale**: it lists as future several things already shipped
(format read on import, `purpose`, input-side legibility). Worth reconciling so the doc matches the
code — a docs task for Kimmo, not part of this slice.

Not committed (standing rule — awaiting explicit instruction).
