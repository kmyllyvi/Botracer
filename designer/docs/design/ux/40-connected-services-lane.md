# 40 — Connected services: a lane in the Tools view

> Owner: belle · Status: **crawl slice built 2026-11-19 (decision 84); part B (`config.service`) stays deferred.** Q42 step 2 (`loop/QUESTIONS.md`, "Revised 2026-11-19"; Kimmo: "that belongs to Tools on the designer"). Spec only; `data` builds it as its own item.
> Reads: `docs/architecture-map.html` and `template/harness/architecture-map.html` (the `map-data` schema and the detail panel), `plugin/v0/INSTALL.md` (how the install fills it), `design/concept/` (Signage, patterns D and G), `designer/AGENTS.md` (Tool stack board, ux/18, ux/38 empty states).
> Not done: no live web check of comparable products. This is a lane inside an existing board, grounded in the map's own detail panel and the Tools view's own idioms, not a new toolbar or header shape.

## 0. In one paragraph

The Tools view answers "which tools does this process name". The new lane answers "which services does the code actually connect to", read from the repo by the install and held in the repo's `map-data`. Same data as the standalone map, nothing re-drawn or re-typed: the owner loads the map file once, the lane draws every connected service as a card, and a click opens the same six facts the map shows. A workflow step that names the same product is linked to its service. The Designer never writes to the repo; "this one is wrong" is a local mark plus a note the owner hands to the agent.

## 1. Where it sits

In `#stageBoard`, **below the "Not yet placed in a stage" region and above nothing else**: Intent / Build / Run columns first (the workflow's own tools), then a full-width lane titled **Connected services**. Reasons: the columns are per-process and level-filtered, the lane is per-project and not; putting it underneath keeps the existing board unchanged and the two readings visibly separate. Pattern D lane board: a caps caption at the left ("Connected services", the map's own lane title) with the small line "Called by the code, run by someone else", cards to the right.

- **The lane renders even when the board above is empty.** Today `renderStageBoard()` returns early on "This process names no tools yet"; the lane is drawn under that empty block too. Services do not depend on the workflow naming a tool.
- **The level filter does not touch the lane.** Services belong to the repo, not to a level. Say so in the lane's subline only if asked; do not add a second filter.
- Section opens with the same 2px ink rule and h2 style as `.board-intro h2` ("Connected services"), and a count line in mono at the right: `4 found in the repo · 1 inferred · 2 not found`. Numbers are counted from the data, never typed.
- A small "Load architecture map" text button sits in that header row (see section 3). No settings, no panel.

**Which map nodes become cards.** Every node whose `lane` is `service`, `data` or `run`. `people` and `app` are the owner's own code and clients; they are not "connected services" and are not drawn. Cards are ordered service, data, run, then in file order. Each card's small caps eyebrow says which: `Service` / `Data` / `Build and run` (the map's own lane titles, shortened).

## 2. The card (one service)

Reuse the map's `.card` shape, in the Designer's own tokens (no new tokens):

| Part | Rule |
|---|---|
| Box | 2px `--ink` border, square corners, 8px top bar, `--bg`/`--surface` fill. Grid `repeat(auto-fill, minmax(220px,1fr))`, 12px gap. A `<button>`, `aria-pressed` = open in the detail panel. |
| Top bar colour | By `kind`: `tool` = `--green`, `file` = `--ink`, `agent` = `--cobalt`, `human` = `--orange`. In practice service and run are `tool`, data is `file`. |
| Eyebrow | Lane label, 11px caps, `--text-dim`. |
| Name | 16px bold. |
| What | `what`, 13px, clamped to 2 lines. |
| Source | `src` in mono 11px, `--text-dim`, word-break. Always shown on the card: a service with no visible source file is not allowed to exist. |
| Footer, left | `N settings` (count of `keys`), only when `keys` is non-empty. Key names are not listed on the card, only in the panel. |
| Footer, right | `N steps` when one or more workflow steps use it (section 4). Mono. |
| Inferred | Dashed `--lane-line` border and top bar edge (the map's `data-state=draft` look), name and what in `--text-dim`, and the word **Inferred** in the footer (words, not colour alone). The top-bar hue stays the role colour. |
| Selected | 4px outline, `--yellow` (the one yellow thing in the view). If the Tools view already shows a yellow element at that moment, use a 4px `--ink` outline instead. Focus ring is the file's one existing focus ring. |
| Set aside | See section 7. Not drawn in the grid. |

No icon, no cost, no logo, no status colour beyond role and the inferred dash.

## 3. Loading the map (the only input)

The Designer has no repo access (file://, no backend). The map arrives by the one path the Designer already has, a file the owner picks.

- Button **Load architecture map** (header row of the lane) opens a file picker accepting `.html` and `.json`. Once a map is loaded the same button reads **Load a newer map**.
- `.json`: parse as `map-data`. `.html`: take the text of `<script type="application/json" id="map-data">`. No other part of the page is read or run, nothing is fetched.
- **Validate, never repair.** Required: `nodes` array; each node `id`, `lane`, `kind`, `name`, `src`. A node with no `src` is **not drawn** and counted in one quiet line under the lane: `1 item had no source file, so it was left out.` (the map's own rule: a node nothing in the repo proves is not drawn). `keys` entries are shown as names only: anything from a `=` onward is cut, and if a key contained a `=` the lane shows `A setting looked like it had a value. Only the name is kept.` once. `unknown` must be an array of strings (else treated as empty). A file that is not valid or has no `nodes`: `That file is not an architecture map. Use docs/architecture-map.html from the repo.` Nothing is stored.
- **Where it is kept.** A workspace preference, like Stage view: its own `localStorage` key `gateledger.services.v1`, `{ "<projectSlug>": { map, loadedAt, marks } }`, `projectSlug = groupSlug(project)` (`""` for no project). Not in `pipelineDoc()`, not exported, not in the undo snapshot. Different projects can have different maps; the open document's project picks which one shows.
- Under the header, one line in mono stating where the data comes from, as the Signage rule asks: `From architecture-map.html · map dated 2026-11-19 · loaded 2026-11-19`, followed by the map's own status text: `Draft, 2026-11-19: written from the code. Check before relying on it.` (dashed grey box, the map's `.draft` look) when `status` is `draft`.
- **Loading is a discrete action** (button, file change). It calls `renderStageBoard()` once. It never runs on typing and touches no node editor, so there is no focus to preserve. Nothing here is a continuous-typing input.

## 4. How a workflow step links to a service

The link is the point of Q42 ("a workflow's tool node can point at the service it touches"), in two parts. **Part A is crawl, part B is held for Kimmo's yes** (open question 1) because it adds a field to the pipeline document.

**A. Derived link, no schema change (crawl).** A step is linked to a service when the step's product identity, `toolIdentityLabel(n)` (the same label the Tool stack board card shows: `toolKind` label, `toolName` for `custom`), equals the service's `name` or `id` after lowercasing and dropping every character that is not a letter or digit. Exact match only: no contains, no fuzzy ("Linear" matches `Linear`; "GitHub Actions" does not match `GitHub`). When nothing matches, nothing links; the lane never guesses. Where it shows:
- Service card footer: `N steps`; detail panel "Used by" (section 5) lists them.
- Tool stack board card (existing `toolboardCardHtml`): one small mono line under the label, `In the repo: Linear`, a button that selects that service card (scrolls it into view and opens its panel). Only when a match exists. No line otherwise.

**B. Explicit link (walk, needs the field).** An optional `config.service` string on a `tool` step, the map node `id`. A **"Connected service"** select on the expanded tool card, below "Tool", options = the loaded map's drawn services plus the named-absent `— none —`; a discrete action (push undo, write, full `renderNodes()`, `persist()`) like the other selects. It overrides the derived match. Not specced further until Kimmo answers question 1.

A service the map shows but no step uses is normal and not an error. A step naming a product that is not in the map is also normal and not flagged.

## 5. The detail panel (pattern G, inline)

The Tools view has no inspector, so the panel is **inline below the lane**, as in the map: `--hl` fill, 2px ink border, 16px 20px padding, `aria-live="polite"`, hidden when no card is selected. Click a card to open, click it again or Escape to close (Escape closes only when no sheet or menu is open, as for the selected step). The existing board cards and the lane are one scrolling surface; opening the panel scrolls it into view only if it would be off-screen.

Title: the service name (22px, 800). Then a `dl` of the map's own six rows, same labels and order, with two plain-word changes marked:

| Label | Content | Source field |
|---|---|---|
| What it is | `what` | `what` |
| Read from | `src`, mono | `src` |
| Settings | key names, mono, comma-separated. If none: `No setting names found.` The line under it, always: `Names only. Values are never shown here.` | `keys` |
| How sure | `Found in the repo.` or `Inferred. Check it.` plus, if the owner marked it, `You confirmed this on 2026-11-19.` | `inferred`, local mark |
| Talks to | the other nodes this one has an edge **to**, `name (edge label)`, `; `-separated | `edges` |
| Used by | edges **into** this node, `name (label)`, then the workflow steps that use it (section 4): `Step title · Level` each as a button that calls `toolboardJump(pipelineId, nodeId)` | `edges`, derived link |

Rows with nothing to show are omitted, except How sure and Read from, which are always present. "Talks to" and "Used by" name nodes by `name`; a node the lane doesn't draw (an `app` or `people` node) is still named in the text, as in the map. Edges that point at an id that does not exist are skipped silently.

Action row at the bottom of the panel, text buttons in the file's existing `.icon-btn` style, left aligned:
- **Copy a note for the agent** (all nodes, section 7).
- On inferred nodes only, **Yes, it is used** and **Not used**.

## 6. Empty states

Both use the file's existing empty-state box (ux/38: square, 2px ink, `.board-empty` shape: a line, a `sub`, one button). They sit **inside the lane**, never replace the board above.

| State | When | Copy |
|---|---|---|
| **No map loaded** (greenfield, or never loaded) | nothing stored for this project | Line: `No architecture map loaded yet.` Sub: `Your repo's docs/architecture-map.html lists the services the code connects to. Load it and they show here.` Button: `Load architecture map`. |
| **Map loaded, nothing connected yet** | loaded, but after the rules in section 1 there are zero drawable cards | Line: `The map lists no connected services yet.` Sub: `A new project starts like this. The install adds services as it finds them in the repo.` The "Not found in the repo" list (below) is shown. |
| **Everything unknown** | zero cards and `unknown` has lines | Same card as above, but the Line is `Nothing connected was found in the repo.` and the unknown list is the main content, not a footnote. |
| **Map loaded, unknown empty, cards present** | normal | No empty state; the list is not drawn. |
| **All cards set aside** | every card marked Not used | Line: `All services are set aside.` Sub: `Bring them back below if that was a mistake.` Button: `Show set-aside services`. |

**Not found in the repo list.** Under the cards, a dashed `--lane-line` box headed (caps caption) `Not found in the repo`, one line per `unknown` string, each led by the Signage open circle (inline SVG, "nothing found"), text exactly as the map has it (`Where it is deployed: no deploy config found`). Hidden when `unknown` is empty. Never turned into cards.

Greenfield placeholders (app, datastore, deploy target as the install writes them) arrive as ordinary nodes: `data` and `run` ones become cards, `app` ones are not drawn. No special greenfield mode.

## 7. Challenging an inferred node (and any node)

The map is a draft read from the code, so the owner must be able to say "that's wrong" without the Designer pretending it can change the repo.

- **Yes, it is used** (inferred nodes): local mark `confirmed`. Card turns solid (loses the dash), How sure reads `Inferred. You confirmed this on <date>.`, panel line below the buttons: `Saved in this browser only. The map in the repo is unchanged.`
- **Not used**: local mark `wrong`. The card leaves the grid and goes to one collapsed line under the lane, `Set aside (N)`, a disclosure that lists the names with a **Bring back** button each. Set-aside services are not counted as found, are not matched to steps, and are not named under "Talks to / Used by" of other panels.
- **Copy a note for the agent** (every node): copies plain text, e.g. `Architecture map check: the service "Redis" (id: redis, read from docker-compose.yml) looks wrong to me: not used. Please check it and fix docs/architecture-map.html.` for a Not-used mark, or `...please check it.` when no mark. Feedback through the existing `flashButton()`: `Copied`. The Designer cannot reach the repo, so this note is the only way a correction leaves the browser.
- **Marks outlive a reload of the map only while they still apply:** keyed by node `id`; when a newer map arrives and the node is no longer `inferred` (the repo now proves it) or no longer exists, the mark is dropped quietly. If it is still inferred, the mark stays.
- Marks are not part of the document and not exported. They answer "what do I think", not "what does the repo say"; the map's own `inferred` flag is never edited.

A confirmed or set-aside mark never changes the counts of `found in the repo` (they count `inferred !== true` as in the file); the header line adds ` · 1 set aside` when any.

## 8. Words (plain owner words)

- Lane title **Connected services** (Kimmo's term, as in the map). In sentences: "service", "the repo", "the map". Not "controls", "nodes", "edges", "schema". On the panel the labels are exactly the map's, so the two pictures read the same.
- `step` for a workflow step, as everywhere in the Designer.
- Buttons are verbs the owner would say: `Load architecture map`, `Load a newer map`, `Yes, it is used`, `Not used`, `Bring back`, `Copy a note for the agent`.
- Never "confidence", "heuristic", "validate", "parse". Errors say what to do: `That file is not an architecture map. Use docs/architecture-map.html from the repo.`
- No confirmation dialogs: every action here is reversible (Bring back, load again).

## 9. CSS and code reuse

Existing tokens only: `--ink`, `--dim`/`--text-dim`, `--rule`, `--lane`, `--lane-line`, `--green`, `--cobalt`, `--orange`, `--yellow`, `--hl`, `--bg`/`--surface`. Reuse `.board-intro h2`, `.board-empty`, `.board-lane-head`, `.board-unplaced-head` (for the "Not found" caption style), `.icon-btn`, `.level-filter-chip` look for none (no chips here). New classes are a small `.svc-*` family inside a marked block (`/* ux/40 */`) at the end of `<style>`, in Direction A: no radius, no shadow. Dark themes come free from the tokens. The map's own `.card`/`.detail` CSS is the model; do not copy its `:root` (it has its own token names). Inline SVG for the open circle; no emoji, no Unicode symbols as icons.

## 10. Crawl versus later

**Crawl (build this):** the lane under the board; Load architecture map (file only); validation rules; card; derived step link (part A) with the `In the repo:` line on board cards; the detail panel with its six rows and `toolboardJump`; both empty states and the unknown list; Yes it is used / Not used / Bring back / Copy a note; storage key `gateledger.services.v1`; golden runner unaffected (no formula, no figure).

**Deferred (walk/run, do not build):** `config.service` and the Connected service select (part B, needs Kimmo's yes); a services-by-step matrix; drawing the edges between services as lines; showing the `people` and `app` nodes; pasting map data instead of picking a file; reading the map automatically over MCP or a folder; per-service cost; stale-map warnings against the repo; diffing two map versions; any write to the repo.

## 11. Data fields `data` needs

From `map-data` (read-only): `product`, `context`, `date`, `status`, `lede` (optional, not shown in the lane), `nodes[] {id, lane, kind, name, what, src, inferred?, keys?}`, `edges[] {from, to, label}`, `unknown[]`.
From the open document: `project` (for the storage key), each step's `toolIdentityLabel(n)`, `title`, pipeline id/level (for "Used by").
New, local only: `gateledger.services.v1` = `{ [projectSlug]: { map, loadedAt, marks: { [nodeId]: "confirmed" | "wrong" } } }`.
New in the pipeline document: **nothing in crawl.** Part B would add optional `config.service` (string, a map node id, written only when set, never inferred), plus `validatePipeline` and legend entries.

## 12. Open questions for Kimmo

**Answered 2026-11-19 (Kimmo: "Take her picks"):** all four take the recommendation below: 1 name match now, `config.service` later; 2 yes, one map per Project; 3 enough, browser-only plus a note; 4 all three rows, labelled.

1. Should a step point at a service by a saved choice (a new optional field, `config.service`, so the pipeline file changes a little)? Or is matching by name enough for now? Recommended: name match now, the field later.
2. Services belong to the repo, not to one workflow. OK that one loaded map serves every workflow in the same Project, and a different Project loads its own?
3. When the owner says "not used", the Designer only remembers it in this browser and gives a note to paste to the agent. Is that enough, or should the map file itself be something the Designer can save back? (Recommended: enough. Saving back means the Designer writes to the repo.)
4. Show data stores and CI (the map's "Data and files" and "Build and run" rows) as connected services too, or only the "Connected services" row? Recommended: all three, labelled on each card.
