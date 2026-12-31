# Botracer installer: one-page UI (draft 2, module tiles)

This is a drawn page of the **Botracer install wizard**. On it the owner sees which modules and parts the installer would put in their repo, talks to the AI about them, ticks what they want, and confirms. It's in the direction A "Swiss signage" look of the Workflow Designer. It was drawn in Doop, first on 2026-11-12, and redrawn the same day as module tiles once the module shape was settled. It's design only: nothing is built, and `index.html` wasn't touched.

| File | What |
|---|---|
| `01-pick-and-confirm.png` | 1440 × 2196 at 2x: stage 3 (talk and tick) and stage 4 (confirm) on one page |
| `01-pick-and-confirm@1x.png` | The same at 1x |
| `FLOW.md` | The Mac app's screen flow (Mermaid), launch to hand-over; the map the wireframes follow (2026-11-24) |
| `wireframes.html` | Clickable wireframes of every screen in that flow, one file, opens from `file://` (2026-11-24) |

Doop source: canvas `2Wn5inu0zd`, page "Botracer installer", frame `t2SBBIEj8t` "Installer · Pick modules and parts (1440)". Draft 1 (four lanes of v1 cards) is in that frame's version history.

## What the page shows, top to bottom

- **Header:** the yellow brand mark with "Botracer / installer", the target repo and its mode (*existing code*), and "Read-only until you press Install" (WIZARD rule).
- **Stage bar:** the six wizard stages. Stages 1–2 are done, 3 is current (yellow), and 5–6 are greyed. The engine shows as `codex app-server`.
- **Presets:** Core only, Recommended, Everything in v1. They're remapped to modules (MODULES.md → *What the owner ticks*). None is filled, because Botracer's own picks are Recommended plus the dev session workflow and the weekly report, and a line under the presets says so.
- **What I found:** six finding cards from stage 1. Each can be confirmed or corrected in place, and the owner card is still waiting for an answer.
- **Module tiles,** one per row: Intake · Build · QA (*coming*) · Watch · Insight.
  - **Tile header:** a three-state tick box (all, some, none), the module name, its owner-facing sentence, *n of m parts*, *needs Intake*-style chips, and a yellow *NEEDED · ROWS F, G* mark on Watch.
  - **Parts:** each part sits inside its tile. Per part you see the tick, its kind, one sentence, what it needs, and the *why* line. The phase where the part acts (INTENT, BUILD, RUN, LEARN, or RUN → INTENT for Triage) sits top right.
  - **Colours and states:** the top bar says who does the work (cobalt for an AI agent, green for a script or service, ink for a file). Off parts are dashed. *Coming* parts and the QA tile are dashed and greyed.
  - **Folds:** the KPI dashboard shows the opened *What it puts in the repo* fold, with its `choices.json` v2 key.
- **Core band:** the floor, always included and never a tile. It holds Agent instructions and the Lesson agent (they moved out of the board), then off switch + runbook, commit checks, examples + proof, status ledger, replay on model changes (*ADDED*, pulled in by the dev session workflow), tripwires and doc checks. A *Coming* line lists approval before money moves and connector wiring (manifest, doctor script, health check, human checklist).
- **X-check** (`../../docs/X-CHECK.md`) shows in two places. *Doc checks* sits in the Core band: it checks what the docs claim against the code and other docs, and drift becomes a proposed fix, never an applied one. *Cross-checks* is an off connector part in Watch (Linear↔GitHub, Drive↔repo), which lights up once both sides are connected, so Watch now reads *1 of 4 parts*. The separate "X-check · Design draft" frame on the canvas is left as it is.
- **Right column:** the conversation. The AI explains a pre-tick, answers "what does X pull in" across modules, and asks a typed yes/no question as buttons. Below it is stage 4: five plain lines, the file it writes (`harness/choices.json · v2`), and one yellow **Install 8 parts** button. The button stays off while any waiver lacks a reason and a date.

**Example data:** Botracer's own answers, from MODULES.md → *What changes on the installer board*: Intake 2/2, Build 3/4, Watch 1/3, Insight 2/2, QA coming. That's **4 modules · 8 parts**. In draft 1 the button said *Install 9 parts*. It counted Agent instructions and the Lesson agent, which are Core now. It also left out the weekly report, which is a part of its own now (the v2 example in MODULES.md has it on). Names on the page are placeholders (`<name>` for the owner). The repo facts were checked against the Botracer checkout: there's no `.github/`, so GitHub Actions is off, and the rules go in AGENTS.md.

**Layout call:** MODULES.md suggests tiles as rows and the four phases as columns. Nearly every v1 part acts in one phase per module (all four Build parts are BUILD), so a full phase grid would be mostly empty. Each part carries its phase as a tag instead, so both axes still show. Triage reads RUN → INTENT. If a later module spreads its parts across phases, it's worth trying real phase columns.

## Sources

- `../../docs/MODULES.md` (commit 4fa55e0 on `sprint/01`): the settled module shape (M-A, M-B, M-D), what the owner ticks, `choices.json` v2, and what changes on this board.
- `../../docs/WIZARD.md`: the install wizard idea (stages 1–6, read-only until Install, agents never confirm, questions become controls).
- `../../docs/INSTALL-PICKER.md`: the v1 cards, the safety strip, presets, dependency and waiver rules.
- `../../backlog.md` → D-WIZARD-MOCK.
- Look: `../direction-a/` (the shared Direction A rules) and decision 74.

## Open questions

1. ~~**Cards or modules?**~~ **Answered (2026-11-12):** tiles with parts inside, Core as the floor band. See `../../docs/MODULES.md` → *The modules* and *What the owner ticks*.
2. ~~**Brand lockup.**~~ **Answered (Kimmo, 2026-11-13):** "Botracer / Installer", as drawn; the other half is "Botracer / Designer". The brief had asked for "Botracer / workflow designer". The page uses "Botracer / installer", because "workflow designer" on the installer would name the wrong product. That's one word to swap back if it should match.
3. **Five confirm lines.** WIZARD names "what happens, what could go wrong, what checks it". *Waivers* and *Undo* are this draft's guess at the other two.
4. **Who it's for first** (WIZARD → Open): an FDE or a client's own engineer. That decides how much the AI explains. This draft assumes the owner is at the keyboard.
5. **Desktop or local web** (WIZARD → Open). There's no mobile frame, because the installer runs next to a repo on a computer. Add one if the page is ever hosted.
6. **Not drawn yet:** stages 1–2 on their own, a closed (collapsed) tile, a needed part being unticked into a waiver (name, reason, revisit date), stage 5 progress per module, and stage 6 hand-over.
