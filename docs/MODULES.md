# Installer modules (M-A and M-B settled 2026-11-12)

> Kimmo, 2026-11-08: *"let's modularise botracer installer. So what now is components and agents
> would belong to different modules. Such as Coding/implement, QA, Marketing, Intake /
> connectors... need to plan it."* The module list, the connectors question and what the owner
> ticks were settled with Kimmo on 2026-11-12 (Sprint 1, S1-3 and S1-4). Nothing in the install
> conversation has moved yet: that's the crawl step below. Builds on the picker
> ([`INSTALL-PICKER.md`](INSTALL-PICKER.md)), the roster's clusters
> (`AGENT-ROSTER.md`) and the part catalogue
> (`template/harness/dashboard/map.json`, 51 parts, v1–v3; 44 until the QA intake of 2026-11-23).

## Why

- **The installer is one 1,500-line document** (`plugin/v0/INSTALL.md`), with steps G1–G12 written
  around one kind of target: a TypeScript repo with a dev loop. Sprint 0's self-install hit that
  wall 21 times, and two of the gaps were pure shape: no `src/` (N157), and a loop that assumes
  TypeScript tests (N138).
- **Owners think in jobs, not controls.** "I want help with QA" or "connect our Slack" is how a
  buyer asks. The picker already moved from controls to cards for that reason (N118, N126).
- **A module can be built, tested, versioned and sold on its own.** Today any change to
  `INSTALL.md` puts every install at risk, and the only test is the full sim set.
- **It opens the door past software.** A marketing workflow is the same shape as a dev one
  (intent, a draft by an agent, a check, a person before anything customer-facing), and the level
  table already governs it: *customer-facing* fires row D.

## What a module is

A module is **a job the owner recognises**. It brings the agents, files, checks, KPIs and map
parts for that job, and it installs on top of a **core** that every install has. A module is
named by its job, and its parts can act in any lifecycle phase (intent, build, verify, run, learn): the
job is the module, the phase is only *when* a part acts.

| A module carries | Example (Watch) |
|---|---|
| A name and one plain sentence, owner-facing | *Watch: when it runs unattended, failures reach a person and come back as work.* |
| Cards: the agents, files and connections the owner can tick | Alerts + run log, Error tracking, Triage agent |
| Files it adds or adds to | `src/ops/` or an alert route, `ops.json`, `triage.mjs` |
| Gates and tripwires, each with a `prove.mjs` seed | Run tripwire (a Dockerfile with no alert route) |
| KPIs (catalogue ids) and map parts and journeys | `ops`, `triage` |
| Level-table rows that make a card *needed* | Rows F and G need Alerts + run log |
| What it needs: core version, cards in other modules | Core ≥ 1; Triage needs Intake's Backlog |
| Its own sim fixture(s) and answer key | `install-picker` (waived alerts) |
| How it's removed | Delete its files, its block lines, its adapters |

As files: `plugin/modules/<id>/MODULE.md` (the conversation for this module) and `module.json` (the
manifest above), next to a slimmer `plugin/core/INSTALL.md`.

## The modules *(decided, Kimmo 2026-11-12)*

Core plus five modules. QA has nothing in the first release; since Q46 its parts are built now, and since Q47 (2026-11-23) it carries eight.

| Module | Owner-facing sentence | Built cards | Not built yet |
|---|---|---|---|
| **Core** (always; the floor, never a tile) | *The floor: what's risky, who owns it, how to stop it, and a record of how it's going.* | Agent instructions · Lesson agent · the safety floor (off switch + runbook, commit checks, examples + proof, status ledger, replay on model changes, tripwires) · secrets scan · connections (doctor, health check, canary) · audit trail · replay in CI · approval in chat · earned autonomy · doc checks *(all built 2026-12-02)* | Approval before money moves |
| **Intake** | *Turns what people ask for into work that can be built.* | Backlog · PM · Slack · map import from Workflow Designer · intent from meetings *(built 2026-12-02)* | Linear or GitHub issues as the backlog |
| **Build** | *Builds what was confirmed, test first, inside the checks, and has every change read by someone who didn't write it.* | Developer · Reviewer · Dev session workflow · GitHub Actions · model gateway · model tiers · read-back · surface adapters *(built 2026-12-02)* | none |
| **QA** | *Tries to break the product from outside, without reading the code.* | Black-box tester · smoke gate · scripted flows · nightly explorer · test-failure triage · watchdog · cold reader · escaped defects *(Q47; built 2026-12-01/02)* · AI record access *(optional; H100, built 2026-12-30)* | none |
| **Watch** | *When it runs unattended, failures reach a person and come back as work.* | Alerts + run log · Error tracking (Sentry, Rollbar, GlitchTip, another) · Triage agent · Pulse checks · traces · run agents · planned vs actual cost · registry · cross-checks *(built 2026-12-02)* · scan waivers that run out *(optional; H99, built 2026-12-30)* | none |
| **Insight** | *Shows how the work is going: numbers, trends, what each sprint delivered.* | KPI dashboard · Weekly report · evidence report · miss rate per gate · backlog rates · review and retro *(built 2026-12-02)* | anomaly log (Q44, not a card yet) |

What was decided, and why:

- **"Run" is not a job, so it isn't a module.** Its three v1 cards are one job, *Watch*: alerts,
  error tracking and the triage agent that turns errors into backlog items. It splits later only
  when cost watching or connection health get real parts. The Triage agent acts in two phases
  (run, then intent), which is fine: the module is the job, not the phase.
- **The Reviewer is a card in Build** *(Kimmo's pick over a separate Review module)*. The dev
  session workflow needs it anyway. The separation rule ("nobody grades their own work") stays as
  a rule *on the card*: the Reviewer is never the author, whichever module it sits in. QA stays
  its own module, because the black-box tester must not see the code at all.
- **Insight** is the "seeing how it's going" module. **Core keeps the status ledger** (the
  measured record that must exist with no agent around); everything that *presents* it moves to
  Insight. The **weekly report moves here** from the Alerts card (it's a summary, not an alert).
  Kimmo will make the dashboard more informative (`backlog.md` → D-DASHBOARD).
- **The Lesson agent is Core** *(Kimmo's pick)*. Learning from a correction isn't optional, so
  it's no longer a card: it's always installed and shows in the floor band, like Agent
  instructions. (In the v1 picker it was a pick.)
- **Marketing** stays a name only (M-C, *not yet*). It isn't drawn on the board.
- **QA widened** *(Kimmo, 2026-11-23, Q47)*: the product should impress, and the owner opts out
  of what they don't want, rather than us weighing each part's value up front. From the
  verification-fleet intake (`docs/HARNESS-INTAKE.md` #27) QA gained the smoke gate, scripted
  flows, the nightly explorer, test-failure triage and the watchdog; Watch gained pulse checks;
  Core gained a secrets scan. Very domain-specific checks are left out (a cross-surface
  consistency sweep, a message-delivery ledger).
- *Cadence* (sprint planning, review, demo and retro as their own module) was considered and not
  taken: the sprint parts live in Insight until there are enough of them to split.

### Every catalogue part, placed

All 58 parts in `map.json` (2026-12-03), each in exactly one module. The phase is the part's `lane` in the
catalogue; a part that acts in a second phase says so.

| Module | v1 | v2 | v3 |
|---|---|---|---|
| **Core** | `levels` · `decisions` (intent) · `rules` · `helpers` (build; helpers = the tool adapters) · `gates` · `ratchet` · `tripwire` · `approval` · `cases` · `hook` (verify) · `runbook` (run) · `lessons` · `prove` · `status` (learn) | `replay-ci` · `chat-approval` · `secrets` (verify) · `wiring` (run; the connector layer, M-B) | `audit` (run) · `earned` (learn) |
| **Intake** | `intent` · `backlog` · `pm` (all intent) | `wfd-import` · `chat-intent` · `transcripts` (intent) | |
| **Build** | `loop` · `autofix` (build; autofix: a production error starts the loop in CI, 2026-12-03) · `guard` · `reviewer` · `ci` (verify) | `gateway` (build) · `readback` (intent) | `surfaces` (build; waits on M-C) |
| **QA** | | `blackbox` (verify, and run against the live product) · `smoke` · `flows` (verify) · `explorer` · `testtriage` (run, and back to intent) · `watchdog` (run) · `coldreader` (learn) | `escaped` (learn) |
| **Watch** | `ops` (run) · `triage` (run, and back to intent as backlog items) | `pulse` · `traces` (run) | `runagents` · `cost-loop` (run) |
| **Insight** | `dashboard` (learn) · `report` (run, and learn) | `evidence` (run) | `miss-rate` (learn) |

Rule of thumb for the line between Core and a module: **a control the level table switches on
and the owner can't untick is Core** (cases and replay, approval, audit). **A part the
owner can choose is a card in a module**, even when a row makes it *needed* (Alerts + run log for
rows F and G): then unticking it is a waiver, as before. `gateway` and `readback` are in Build
because they shape how the product calls a model; if a row makes one needed, it's a needed card,
not a floor item.

## Connectors: a layer, not a module *(M-B, decided Kimmo 2026-11-12)*

A connector is a card inside the module that needs it, not a module of its own:

| Connector | Card in | What it's for |
|---|---|---|
| Slack | Intake (later also Core's approval in chat) | requests in, approvals asked where people are |
| Linear, GitHub issues | Intake | the backlog lives outside the repo |
| Workflow Designer design import | Intake | a drawn workflow pre-ticks modules and seeds intent |
| Sentry, Rollbar, GlitchTip, another | Watch (the Error tracking card) | errors back from the live product |
| GitHub Actions | Build | the same checks on the CI host |

The **shared part** sits in Core, so every connector is built the same way (`wiring` in the
catalogue, v2):

- **A manifest** per connection: what it reads and writes, which secrets by name (never values),
  who owns the account.
- **A doctor script** that checks the connection works, run at install and on demand.
- **A health check** that alerts (through Watch, if it's on) when a connection breaks.
- **The human checklist:** what only a person can do (create the bot, paste the token, invite it
  to the channel), written as *Finish setup* items in the runbook.

**Two jobs at intent** *(Kimmo, 2026-12-07; epic E13 in `backlog.md`)*: a connector is either
where requests **come in** (Slack, meetings) or where the backlog **lives** (GitHub Issues, Linear,
Jira). The backlog has **one home per install**, picked at setup, and every script reads it
through one door; there is no two-way sync between `backlog.md` and a tracker. GitHub Issues is
built first, then Linear.

A connector card that needs a secret stays *ticked, not working* until its human checklist is
done, and the dashboard says so.

## What the owner ticks *(M-D, decided Kimmo 2026-11-12)*

**Tiles, with cards inside.** The board shows one tile per module. Ticking a tile ticks its
suggested cards; opening it ticks single cards (Watch on, Triage off). Core is the band under the
tiles: never ticked, never unticked.

- **Dependencies stay per card.** Ticking a card that needs a card in another module ticks that
  card too, and its tile shows *partly ticked* with *also added*. Unticking a card others need
  lists what goes with it first. Module-level needs are only the sum of card needs: Build needs
  Intake (Developer needs Backlog), Watch's Triage needs Intake (Backlog), QA needs Build
  (something to test).
- **Waivers stay per card.** A card a level-table row needs starts ticked and says why; the tile
  shows a *needed* mark. Unticking that card, or the whole tile, asks for the N35 waiver (name,
  reason, revisit date) for that card. *Install* stays off until every waiver is complete.
- **The safety floor maps to Core.** A card can still pull a floor item in (the dev session
  workflow turns on replay); the floor band shows it as *added*.
- **Presets:** *Basic* = Core plus the smallest pick that runs the ship loop: PM, Backlog,
  Developer, Reviewer and the Dev session workflow (Kimmo, 2026-12-02; was Core only). The count
  includes Core as a module and its parts, so it never reads 0. *Recommended* = Intake (Backlog, PM), Build
  (Developer, Reviewer), Watch's Alerts when rows F or G fire, Insight (KPI dashboard).
  *Everything in v1* = every built card.
- **Not built yet** stays visible: QA as a *coming* tile, connectors as *coming* cards.

## What `choices.json` records per module

Version 2 groups the same card ids under their module. Card ids don't change, so moving a v1 file
to v2 is a regroup, nothing else. Whether a module is on is **not stored**: it's on when any of its
cards is, so there's one truth. Which module a card belongs to comes from the module manifests;
a check fails if `choices.json` groups a card differently.

```json
{
  "version": 2,
  "mode": "brownfield",
  "decidedBy": "Kimmo",
  "decidedOn": "2026-11-07",
  "core": {
    "rules":  { "on": true, "why": "always" },
    "lesson": { "on": true, "why": "always" },
    "safety": { "off": "on", "checks": "on", "cases": "on", "status": "on",
                "replay": "on", "tripwire": "on", "approval": "notInV1" }
  },
  "modules": {
    "intake":  { "backlog": { "on": true, "existing": true,
                              "files": { "intent": "loop/GOALS.md", "backlog": "backlog.md" } },
                 "pm":      { "on": true },
                 "slack":   { "on": false, "notInV1": true } },
    "build":   { "dev":      { "on": true },
                 "reviewer": { "on": true },
                 "workflow": { "on": true, "paused": true, "why": "installed paused; switched on after N138" },
                 "ci":       { "on": false, "why": "no CI host found" } },
    "qa":      { "blackbox": { "on": false, "notInV1": true } },
    "watch":   { "alerts":  { "on": true, "why": "design: rows F and G" },
                 "tracker": { "on": false, "why": "no production" },
                 "triage":  { "on": false, "why": "needs a tracker or an ops log with run signs" } },
    "insight": { "kpis":   { "on": true },
                 "report": { "on": true } }
  }
}
```

A waiver sits on its card, as in v1: `"alerts": { "on": false, "why": "design: row G", "waiver":
{ "by": …, "reason": …, "revisit": … } }`. Botracer's own `harness/choices.json` stays v1 until
the crawl step's check exists; then it's regrouped.

## What changes on the installer board

The first draft (`design/installer/`, open question 1)
used the v1 cards in four lanes and called them "parts". With M-A settled:

- **Tiles instead of lanes of cards.** Five tiles: Intake · Build · QA (*coming*) · Watch ·
  Insight. A suggestion for the next draw: tiles as **rows**, the four phases (intent, build,
  run, learn) as **columns**, each card sitting in the phase where it acts. That shows the two
  axes at once (Triage sits in Run, with an arrow back to Intake) without making "Run" a module.
  Columns or a simple grid is the designer's call.
- **Tile header:** a tick box with three states (all, some, none), the name, the owner sentence,
  *n of m* cards, a *needed* mark when a row needs one of its cards, and *needs Intake*-style chips.
  The tile opens to the cards as drawn today (kind, sentence, *why*, the *What it puts in the repo*
  fold).
- **Moves into the floor band:** Agent instructions and the Lesson agent (Core).
- **Moves between places:** Reviewer and GitHub Actions stay in Build; the weekly report becomes
  an Insight card; Error tracking (with its tool chips) and Triage stay together in Watch;
  the Slack connector is a *coming* card in Intake; the Black-box tester becomes the QA tile.
- **Wording:** the board says *modules* for tiles, *parts* for cards. The count reads e.g.
  *4 modules · 8 parts picked*. Presets keep their names.
- With Botracer's own answers: Intake 2/2, Build 3/4, Watch 1/3, Insight 2/2, QA coming;
  floor with Agent instructions, Lesson agent and replay *added*.

## Where modules get picked

In the terminal conversation first (the picker, `INSTALL-PICKER.md`): one line per module, its
cards indented, then the floor in one sentence. Later in the install wizard app, where an AI that
has read the project pre-ticks modules on a board and the owner talks and ticks:
[`WIZARD.md`](WIZARD.md) (idea, Codex first).

## Rules that stay true across modules

- **Core is never optional.** A module without the floor is advice. The uninstall test applies
  per module: remove one and everything else still runs.
- **One writer per target** (roster rule 2) holds across modules: only Build writes the owner's
  product code. Marketing, if it ever comes, writes drafts, never the live site or channel.
- **Nobody grades their own work.** The Reviewer is never the author; the black-box tester never
  sees the code. These are rules on the agents, whichever module holds them.
- **The level table decides the controls, not the module.** A module reacts to the rows that fire;
  it can't switch a control off.
- **Owner-facing names** (lesson 1, N153): modules are named by the job.
- **Which parts go in the catalogue is the agent's call; the default is take** *(Kimmo, 2026-12-01: "point
  is to make everything POSSIBLE")*. Every part is built and offered and the owner switches it off; drop
  only the very domain-specific. Decide it, record it *Decided* in `loop/QUESTIONS.md`, tell Kimmo in a
  line. Don't put "take this card?" to him one by one. Merges, money, client-facing and confidentiality
  calls stay his.
- **The component map (`docs/component-map/`) is kept in step and never published.** A new or renamed
  part needs one line in `titles.json`, then `node build.mjs` (the build fails if a part has no title).
  It is the external pitch version, so it carries no private names, and it is never published anywhere
  remote (as an Artifact or otherwise) without asking Kimmo first *(2026-11-23, 2026-11-24)*.
- **The design contract is shared.** A Workflow Designer design can say which module each step
  belongs to (`toolKind`, `riskMarks` already exist), so step 5 of the FDE flow can pre-select
  modules from the design.

## How to get there: crawl, walk, run

1. **Crawl: map without moving.** Write `module.json` for Core, Intake, Build, Watch and Insight
   (and an empty QA), pointing at the sections of today's `INSTALL.md` they own. Add a check that
   every catalogue part belongs to exactly one module and every G-step section is claimed, and
   that `choices.json` groups cards the way the manifests do. Nothing in the install conversation
   changes, so the sims stay comparable. **Stop point:** the mapping is complete, and the picker
   can be drawn from the manifests. *Manifests and check: done 2026-11-12 (IN-1,
   `plugin/modules/`, `harness/bin/modules.mjs`); the `choices.json` part is `modules.mjs --choices`, IN-2.*
2. **Walk: split one module out.** Move one module's text into `plugin/modules/<id>/MODULE.md`,
   with its own fixture. The best candidate is **Watch**: it's the most self-contained (G10, G12),
   and Sprint 0 showed it needs a non-TypeScript shape anyway (N157). **Stop point:** its fixture
   and every existing case are green after the split, with fresh replays, not stale ones.
3. **Run: every module on its own,** versioned separately, each with its own release check (fixture
   green, no new gaps), and the picker built from the manifests. Then the first **new** module:
   QA or Marketing, as Kimmo decides.

## What it means for the rest of the plan

- **Sims and replay come first.** All seven practice installs are stale (Sprint 0). Splitting text
  on top of an installer nobody has re-checked would hide what the split broke. Replay all seven
  before step 2.
- **The publishing plan for Workflow Designer** (`loop/publish/WFD.md`) and this plan compete for
  the same weeks. Both start with no code (Phase 0 there, crawl here), so they can share a sprint.
- **Sprint 0's gaps get a home:** N157 (run monitoring without `src/`) belongs to Watch; N138 (the
  loop on brownfield) to Build; N151 (a confidential mark) to Core; N147 (a two-repo product)
  to Core.
- **The picker doc and its sim fixture** (`INSTALL-PICKER.md`, `sim/fixtures/install-picker/`)
  still speak v1 cards and `choices.json` v1. They change in the crawl step, not before, so the
  sims stay comparable.

## Decisions for Kimmo

| # | Decision | State |
|---|---|---|
| M-A | **The module list and names** | **Decided 2026-11-12:** Core + Intake, Build, QA, Watch, Insight. "Run" is not a module; Reviewer in Build; Lesson agent in Core. |
| M-B | **Connectors: a module, or a layer that modules use?** | **Decided 2026-11-12:** a layer. Connector cards sit in the module that needs them; manifest, doctor and health check in Core. |
| M-C | **Beyond software:** does Marketing mean Botracer installs harnesses for non-code workflows too? | **Not yet** (Kimmo, 2026-11-08). Marketing stays a name, not drawn on the board |
| M-D | **What a buyer picks:** modules, or cards inside modules? | **Decided 2026-11-12:** tiles, with cards inside that can be ticked one by one. Needs and waivers stay per card. |
| M-E | **Order against publishing Workflow Designer** | **Both in the next sprint, no code** (Kimmo, 2026-11-08) |
