# Installer app: screen flow (draft 1, 2026-11-24)

Every screen of the Mac app (Q48, `docs/WIZARD.md` → *Desktop app and chat*), from launch to hand-over.
This map is the source for the wireframes: **[`wireframes.html`](wireframes.html)**, one clickable
file (opens from `file://`, no build, Signage look). Every box below is a screen there; the strip on
top jumps to any of them. *(2026-11-24: Kimmo asked for clickable HTML instead of Doop frames for
this round; Doop stays for polished screens later.)* PM draft; Kimmo comments.

**Changed with the wireframes (2026-11-24, Kimmo's notes):**
- **S3a asks setup questions as selectors:** people on the project (1–2 · 3–5 · 6+), how much
  agents do alone (a 1–5 slider; 1 = level 0, 2 = level 1, 3–5 shown as *coming*), a person
  reviews before merge (yes/no, with what each means), where the team talks (Slack, Teams,
  Discord, Email, nowhere yet), where the backlog lives (a connected tool · `backlog.md` ·
  both), stack, Node 22.18, coding agents, error tracker, worst silent break. A side panel shows
  what each answer turns on. **S4 asks the same ones for an existing repo, pre-filled from what it
  read, each with its source.**
- **The board's quick picks are Basic · Essentials · All** (= MODULES.md's *Safety floor only* ·
  *Recommended* · *Everything in v1*). Every part has an **Ask** button that puts the question in
  the chat. Leaving out a needed part (Watch's Alerts on an unattended repo) opens the waiver, and
  *Review and confirm* stays off until it has a reason and a date.
- **"Coming" connectors become backlog items** *(Kimmo, 2026-11-24)*. A part that isn't in the
  install yet but can be connected afterwards (Slack connector, Pulse checks) has a
  **+ Backlog item** button instead of a dead "coming". Ticked, the install writes one backlog item
  with the steps for this repo (accounts, the keys the owner adds, the check that proves it works),
  and the PM picks it up like any other item. The count shows it ("8 parts · 1 backlog item"), and
  Confirm names it. Pre-added when the setup answer points at it (team talks in Slack → Slack).
  Parts that aren't built at all (QA's tile) stay *coming*: there's nothing to connect yet.
- **Stage bar:** Project · Get to know (*What's planned* when new) · Pick · Confirm · Install ·
  Prove and hand over. WIZARD's *Suggest* is folded into Pick: the suggestion is the pre-ticked board.

```mermaid
flowchart TD
  L0["S0 · First launch<br/>Connect Claude: API key<br/>(or this Mac's Claude Code login)"] --> W
  W["S1 · Welcome<br/>Start fresh · Existing folder<br/>+ recent projects"]

  W -->|Start fresh| F1["S2a · New project<br/>parent folder + name<br/>→ creates empty folder + git init"]
  W -->|Existing folder| E1["S2b · Pick folder"]
  W -->|recent project| H

  E1 --> C{"Folder check"}
  C -->|not a git repo| G["S2c · Not under git<br/>git init here · Pick another"]
  C -->|uncommitted changes| U["S2d · Uncommitted work<br/>commit or stash first · Continue anyway"]
  C -->|harness/ already there| H["S9 · Project home<br/>verdict, status, update available,<br/>Change choices · Run update"]
  C -->|clean repo| R
  G --> R
  U --> R

  F1 --> P["S3a · What's planned<br/>typed questions: what it does, stack,<br/>Node ≥22.18, coding agents, autonomy,<br/>worst silent break, alert route, error tracker"]
  R["S3b · Reading the repo<br/>live: what it's looking at;<br/>finding cards appear"] --> K
  K["S4 · Get to know the project<br/>finding cards confirm / correct<br/>+ Step 0 questions as widgets<br/>(what may I change, owner, host + CI,<br/>hook, agent-file block, worst break)"]
  P --> B
  K --> B

  B["S5 · Talk and tick<br/>module board + chat<br/>(drawn: 01-pick-and-confirm)"]
  B -->|untick a needed part| WV["S5w · Waiver<br/>reason + revisit date"]
  WV --> B
  B --> CF["S6 · Confirm<br/>five lines + Install N parts"]
  CF -->|back| B
  CF --> I["S7 · Installing<br/>progress per module, gates turning green,<br/>questions pop up as widgets"]
  I --> PR["S8 · Prove<br/>deliberate breaks, before vs after"]
  PR --> HO["S8b · Hand over<br/>verdict + Finish setup checklist<br/>+ open dashboard"]
  HO --> H
  H -->|Change choices| B

  B -.->|chat turn changed the repo| X["SX · Stopped<br/>the repo changed during a read-only step;<br/>shows the diff · Undo · Keep"]
```

## Rules every screen keeps

- **Read-only until *Install*.** Until S7 the app writes only `harness/choices.json` and the
  assessment. The two exceptions happen only when the owner presses the button: S2a creates the
  empty folder, and S2c runs `git init`.
- **`choices.json` is the truth.** Closing the app on any screen loses nothing: reopening the
  project lands on the screen its files say it's at, and a terminal can finish the job.
- **The chat suggests, the owner ticks.** The chat panel sits beside S4–S6 and on S9.
- **Questions are widgets.** Every question is a choice, a yes/no, a number or free text, never a
  paragraph. "I don't know" is always one of the answers.

## Open (PM calls unless Kimmo overrides)

1. **Greenfield skips S4.** There's nothing to read, so S3a's answers go straight to the board.
2. **S9 is the home for an installed repo.** Opening the app on a project with a harness never
   starts a new install. An update shows on S9 as a button.
3. **S0 appears only once.** The key is changed later in Settings, which is not drawn here.
