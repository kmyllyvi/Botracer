# 51 — Cycles read as rework, not a broken DAG: shipped

> Owner: data · Status: **shipped** · Date: 2026-09-28
> Built from: `backlog.md` BL-014a (bug, rule approved by Kimmo 2026-09-28, "start with 14a") and
> the BL-014 epic's trial document, `<trial project>/
> trial-a-dev-baseline.json` (outside this repo). Amended mid-build by a coordinator message
> relaying HAL's trace for decision [52](52-oversight-before-the-effect.md) acceptance criterion 7
> — see §3 below.

## The bug

With a cycle in the flow graph (a rework loop — a re-prompt after an eyeball check, findings
routed back to intake), the Analysis view's Flow section read "The longest chain through this
process is 0 steps, and the run stops for a person 0 times along it." The step ledger's flow order
put the first work step last, and "parallel with" tie labels were wrong.

## Root cause

`rankNodes(list, links)` (and `autoLayout()`'s own inline copy) computed longest-path rank with a
bounded relaxation that assumes a DAG: it relaxes every edge for up to `list.length` passes and
stops early only once nothing moves. On a cycle, a node's rank keeps increasing on every single
pass (the cycle re-feeds itself), so `moved` is `true` on every pass and the loop always runs the
full `list.length` passes — every node reachable from the cycle ends up with an inflated,
pass-count-dependent rank rather than a real longest-path value. `longestChainMembership()`
computes a `forward` rank this way and a `backward` rank the same way over the reversed edges, then
calls a node a chain member when `forward + backward === L` (`L` = the max forward rank). Once
`forward` is inflated and direction-dependent on the pass cap, this equality holds for almost no
node — on the trial document, for none — so the chain read as 0 steps. `buildLedgerRowsOf()`'s
flow order and the ledger's "parallel with" tie both sort by this same inflated `rankNodes()`
output, so they scrambled too.

## What shipped

- **`findBackEdgeKeys(list, links)`** (new, `index.html`) — one DFS over the given edges: seeded
  from every `trigger` node in document order, then any node not yet visited, also in document
  order. An edge to a node currently on the DFS stack is a back-edge (rework: a loop back to
  earlier work). Deterministic.
- **`rankNodes()`** and **`autoLayout()`**'s inline copy now call `findBackEdgeKeys()` on the edges
  they're given, exclude the back-edges, and relax only the remainder. Factored the actual
  relaxation loop out as **`relaxRanks(list, links)`** — a plain, no-cycle-detection pass, safe only
  when `links` is already acyclic.
- **`longestChainMembership()`/`longestChainPath()`** compute back-edges **once**, over the actual
  (forward) flow edges, then run `relaxRanks()` twice — once forward, once over that same
  edge set reversed — instead of calling `rankNodes()` a second time on the reversed edges. That
  second call would have re-run `findBackEdgeKeys()` from scratch on a graph where `trigger` nodes
  are sinks (nothing points to them going backward, so DFS from them finds nothing), picking an
  unrelated edge to call "back" instead of the reverse of the one already excluded — leaving the
  two directions inconsistent and `forward + backward` wrong for every node the loop touches. This
  was caught during verification (see §4): the naive first cut fixed `rankNodes()` alone and still
  read a 0-step chain.
- **`flowBackEdges(nodeList, connList)`** (new) — the flow-edge back-edges as `{from, to}` node
  pairs, for the Flow section's own sentence.
- **Flow section finding** (`flowFindingsHtml()`) — when `flowBackEdges()` returns at least one
  edge, a plain-text finding card (`findingCardHtml("flow-rework", …)`, `nodeLink()` for each
  endpoint) reads "N steps loop back to earlier work (rework): X → Y, …", placed right after the
  chain sentence. No colour, no pricing — BL-007c (the pricing half) stays open.
- **What is excluded from back-edges, and what isn't** (per the approved rule): chain length,
  chain path, the waits counted along it, every `rankNodes()`-based flow order (ledger order,
  `autoLayout()`/Tidy), and the "parallel with" tie all exclude back-edges. Handoffs, pickups,
  fan-in (`flowFanIn()`) and every cost formula do **not** — they stay structural counts over drawn
  edges regardless of direction, unchanged by this fix.

## §3 — the tie-break amendment (mid-build correction)

Plain document order for a node's own outgoing edges picks the *wrong* edge when a node has two
paths into the same downstream hub — one direct, one through the hub's own loop. Traced on the
trial document: DFS from `ask-arrives` reaches `eyeball` via `frame-prompt → ui-v0 → eyeball`
*before* `frame-prompt`'s other, direct edge to `build-cursor` is ever tried (both are stage
`build`, so nothing yet distinguishes them). `eyeball`'s own edge to `build-cursor` is then
followed as an ordinary tree edge (build-cursor is still unvisited), making `build-cursor` a
*descendant* of `eyeball` — so `build-cursor`'s own forward edges back up to `eyeball`
(`build-cursor→eyeball`, `migrate-prod→eyeball`) read as the back-edges instead of the genuine
loop, `eyeball→build-cursor`. `aikido→frame-prompt` also then reads as a *third* back-edge from
the same root cause.

Fix (HAL's decision 52 trace, applied here): when a node has more than one outgoing edge,
visit them in this order — **`config.stage`, moving forward through the canvas lanes first**
(Plan→Build→Test→Deploy→Operate; unstaged sorts last), **then ascending target `x`**, **then the
edge drawn last in the document** (`__docIndex` descending). Visiting the steps that move the
process *forward* first is what leaves a backward- or sideways-moving edge to be discovered
already on the stack — that is the one that closes the cycle. On the trial document `x` never
actually distinguishes two same-stage nodes (the current stage-lane layout gives every node in a
stage the same `x`), so the effective tie-break for same-stage nodes is "last-drawn edge first" —
verified deterministic and correct with **and** without `config.stage` present (§4).

This does not touch which edges are considered flow edges, which count as handoffs/pickups/fan-in,
or any cost formula — only the traversal order `findBackEdgeKeys()` uses internally to decide,
among several candidates, which single edge per cycle is "the" back-edge.

## Verification

- `node --check` on the extracted `<script>` block: clean, both before and after the §3 amendment.
- No interactive browser session was available to this build (no browser-automation tool in this
  agent's toolset) — verification instead ran the exact, unmodified functions extracted verbatim
  from `index.html` (`findBackEdgeKeys`, `rankNodes`, `relaxRanks`, `autoLayout`, `flowEdges`,
  `longestChainMembership`, `longestChainPath`, `flowFanIn`, `flowBackEdges`,
  `computeHandoffsPickups`, `isWorkType`/`isOffFlow`/`isHumanType`/`roleOf`/`stageIndexOf`) under
  plain Node, against real data:
  - **Trial document** (`trial-a-dev-baseline.json`, 13 nodes, 17 conns, imported as-is with no
    `x`/`y`): `findBackEdgeKeys()` returns exactly
    `eyeball→build-cursor` and `aikido→frame-prompt` — the two edges the trial document actually
    draws as its rework loops. `longestChainPath()` reads a 9-node path (`ask-arrives → frame-prompt
    → build-cursor → migrate-prod → eyeball → claude-review → push-main → vercel-deploy → live`),
    7 work steps on the chain — matching the "about 7 steps" the bug report's own de-cycled
    reproduction found. The ledger's `rankNodes()` order over the raw (non-flow-filtered) edges
    starts `spec-upfront(0), frame-prompt(1), ui-v0(2)/build-cursor(2), migrate-prod(3),
    eyeball(4), claude-review(5), push-main(6), aikido(7)/vercel-deploy(7)` — `frame-prompt` near
    the front, not last. `flowFanIn()` for `eyeball`/`build-cursor`/`frame-prompt` still counts
    every incoming flow edge including the ones from the back-edge side (3/2/3) — confirming
    fan-in is untouched by the exclusion, per the approved rule.
  - **Unstaged fallback**: re-ran `findBackEdgeKeys()` on the same trial document with every
    `config.stage` stripped — still returns exactly `eyeball→build-cursor` and
    `aikido→frame-prompt` (the "last-drawn edge" tie-break alone is enough here). A second,
    synthetic unstaged cyclic graph (`trigger → A → B → C → A`, plus `C → output`) returns exactly
    `{C→A}`, a clean rank (`t1:0, A:1, B:2, C:3, out:4`) and a full acyclic path — confirming the
    fallback produces a DAG and stays deterministic across repeated calls.
  - **Scrum SDLC baseline seed** (acyclic, 19 nodes, 14 edges): ran the *old* (pre-fix,
    `git show HEAD`) and *new* extracted functions side by side over `scrumBaselinePipeline()`'s
    own output. Ledger rank order, `longestChainPath()`'s 12-step chain, handoffs (9) and
    pickups (7), every `flowFanIn()` value, and every seeded node's `x`/`y` are **byte-identical**
    between the two runs; `flowBackEdges()` returns zero edges. No change for this or any other
    acyclic document.

## What was deferred, and why

- **BL-007c** (pricing a rework loop's repeat cost) stays open — this ships the read, not a price.
  The Flow finding states the loop as a fact; nothing here multiplies a step's cost by how often it
  reruns.
- No cycle *prevention* was added — the canvas still lets an author wire any edge, including a
  self-loop-adjacent cycle. This only fixes how an existing cycle is read.
- The `x`-position tie-break is real but currently inert under the present stage-lane layout (every
  node sharing a stage shares an `x`); it's kept for the day a stage lane's cards get individually
  positioned rather than stacked at one `x`, per decision 11 §8's lane-growth mechanics.

## Docs reconciled in the same turn

- `AGENTS.md` — the "Known rough edges" line rewritten (a cycle is no longer silently mis-read; it
  is read as rework, though still not prevented or priced), and the Analysis view / Flow section
  paragraph extended with `findBackEdgeKeys()`/`relaxRanks()`'s contract and scope.
- `backlog.md` — BL-014a marked Done, linking here.
