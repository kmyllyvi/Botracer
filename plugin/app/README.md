# Botracer Installer: the app (IN-9)

The installer as a Mac app: pick a project, answer a few questions, tick what goes in, confirm.
Screens: `../../design/installer/wireframes.html` · flow: `../../design/installer/FLOW.md` ·
decisions: `../../docs/WIZARD.md` → *Desktop app and chat* (Q48).

## Run it

| How | Command | Needs |
|---|---|---|
| In a browser | `node plugin/app/server.mjs` → open the printed URL | Node 22+, git |
| As the Mac window | `cd plugin/app && npm install && npm start` | Electron (downloaded by `npm install`, once) |
| The check | `node plugin/app/test/run.mjs` (also part of `harness/bin/check.mjs`) | git |
| The chat knows Botracer | `node plugin/app/test/e2e-briefing.mjs [--only id,id] [--out answers.md]`: every case in `test/chat-cases.json`, live; writes the answers for reading | Claude Code login or `ANTHROPIC_API_KEY` |
| The chat, end to end | `node plugin/app/test/e2e-chat.mjs [--keep <dir>]`: Claude for real on a practice repo: reads it, suggests answers, Ask on a part, a suggested tick, "what does QA cost me?", and the repo unchanged after every turn (20 checks, about $0.11). Not in `check.mjs` because it spends | git, Chrome, Claude Code login or `ANTHROPIC_API_KEY` |
| End to end | `node plugin/app/test/e2e.mjs`: the real server and headless Chrome through Start fresh, a waiver, Confirm and an existing repo (17 checks). Needs a local port, so an agent runs it outside its sandbox. `--keep plugin/app/test/runs/<date>` keeps the folders and a screenshot per step (ignored by git) | git, Chrome |

## What's built (IN-9a, 2026-11-24)

Welcome with recent projects · Start fresh (empty folder + `git init`) · Existing folder with the
folder check (git, uncommitted work, harness already there, files) · the setup questions · the board
(Basic / Essentials / All, needs pulled in, waivers for needed parts, backlog items for connectable
parts) · Confirm, which writes `harness/choices.json` after `harness/bin/modules.mjs --choices`
passes. Installing still happens in the terminal from that file.

## The chat (IN-9c, 2026-11-24)

*Ask Claude* (top bar) opens the chat in a right rail on the look-around, setup, board and Home
screens; it stays closed until the owner asks (**Ask Claude**, a part's **Ask**, **Explain**, **Tell
Claude**), closes with ×, and its left edge drags to resize (width remembered on this machine). Every part has an **Ask**
button. On an existing repo, **Let Claude read the repo** reads the code and suggests answers,
each with the file that shows it. Claude only suggests: a card with **Use this** / **Tick it**,
and nothing changes until the owner presses it. It reads only inside the repo and writes nothing;
each turn ends with "repo unchanged" or a red warning. Sign-in: pick **Claude subscription** (the
Claude Code login on this Mac) or **API key** (pasted on the welcome screen, or `ANTHROPIC_API_KEY`;
the window keeps a pasted key encrypted, a browser run forgets it). Switch any time: on the welcome
screen, or **change** in the chat panel.
Needs `npm install` in `plugin/app` (the Agent SDK); without it the walk still works, chat off.
Model: `claude-opus-5-5` (`BOTRACER_CHAT_MODEL` to change). About $0.01–0.07 a turn at list price.

**What it knows (IN-9e, 2026-11-25).** Every turn carries `briefing.md`: what Botracer is and what's
good about it, the walk step by step, why each setup question is asked and what each answer ticks,
every part, the levels, Node, what costs money and what isn't built. It is written from the docs and
manifests listed in `briefing.mjs`. When a change touches one of them (`node plugin/app/briefing.mjs
--changed <base>` lists which), the Reviewer checks that the briefing is still true.
For more detail Claude may Read or Grep those docs itself, read-only, file by file; the step shows as
*read Botracer's docs/…*. Whether it answers well: `test/chat-cases.json`, owner questions with the
facts a good answer must hold (confirmed by the PM), run live by `test/e2e-briefing.mjs`.

Home (IN-9d S9, Q55): opening an installed repo goes to Home: its measures, worst first, each with
**Explain** (a read-only chat turn on that measure, read from the repo's `measures.json`, not from
the page), **Refresh** (the repo's own `measure.mjs` and `dashboard.mjs`; their outputs are
git-ignored; shown by the tabs only on Overview and Dashboard, the tabs it remakes; Home has no bottom bar), and the generated dashboard and weekly pages in a frame. `test/run.mjs` H1–H7.

Workflows (Q57, designer decision 87): Home's **Workflows** tab is the designer (`designer/index.html`,
served by `GET /designer?path=`) for the open repo. Every design of the project is in one file at the repo
root, `project.botracer`, saved as you edit (whole, about 400ms after the last change; never over a change made
on disk since; the page asks). Opening writes nothing. The plain-file designer stays as the demo.
`test/run.mjs` W1-W8, `test/e2e.mjs` D1-D8.

Look around (Q58): the welcome screen's third card, for someone with no folder yet. Two tabs. *Study board*
(the first): the picking board itself, the same code as step 3 (`boardMain()`), opened on Essentials from
the default answers; ticks, quick picks, what a tick pulls in and the waiver a needed part asks for all work
as there, and nothing is saved or installed. *Map*: all 51 parts
in their lanes (Intent, Build, Verify, Run as columns, Learn as a row under them all, Q59; from `template/harness/dashboard/map.json`, the same source as the
component map and the installed dashboard) with the ten routes as buttons, *an idea becomes code*, *an error
comes back* and *a release passes the testers* first. A route lights its parts, lists its steps and draws a
numbered wire per step; a step lights its wire; a part says what it does. Parts not built yet are dashed,
*coming*. The chat answers from the
briefing and Botracer's docs in an empty folder of its own, and never suggests a tick or an answer. Writes
nothing. `test/run.mjs` L1-L4, `test/e2e.mjs` K1-K6.

Build (Sprint 6, S6-4; Work, Q65, `docs/WORK-SCREEN.md`): Home's **Build** tab. The repo's own
`harness/bin/ready.mjs` runs first and a red line turns Build off with the reason; the list is the repo's
own loop's dry run over the backlog on the base below, not the folder's (an item it won't take says why). **Build** makes a git worktree on `work/<id>` under the
app's folder (`<app home>/work/<repo>/<id>`), cut from the remote's tip, fetched at the press, of the open sprint's
`sprint/NN` (plan confirmed, review not accepted) or else `develop` (`ready.json` → `base`), whatever branch the folder
is on (H104; the board says *builds from …* by the button, and a base that can't be fetched refuses the build with the
reason on the card, after **Build next N** too); gets it ready with `ready.mjs --copy` (carried files,
dependencies, the checks green before any work), runs `loop.mjs --once` with `LOOP_BASE=work/<id>` and
`LOOP_ONLY=<id>`, and shows its `progress` lines as steps. The end state comes from git and the checks, never
from the agent: *green* (the loop's `done` commit and `check.mjs` green in the copy), *finished with gaps*
(`done` but `check.mjs` red), *needs an answer* (parked, or the loop stopped red; its reason shown),
*stopped*. Then `git push` of `work/<id>` (hooks run) and `gh pr create` against the base when the remote
is on GitHub, a draft unless green. Never merges. **Stop** keeps the branch and the copy and offers
**Resume** and **Throw away**; a build the app lost (quit, sleep) shows as stopped. At most 3 at once; each
has its own copy, and the user's checkout is never touched; a `loop/<id>` or `work/<id>` it didn't make is never replaced or deleted. Tools are
looked up (`findTool`); the agent gets no inherited Claude keys, tokens or secrets. Code: `work.mjs`. `test/run.mjs` K1-K23, `test/e2e.mjs` B1-B6, on a practice repo
(`test/practice.mjs`) with the fixture's fake agent, a remote on disk and a fake `gh`.

**The board (W2, Sprint 7):** the tab is **Work**. `board()` puts each item in a column from git alone: *Done* is
`[x]` in the backlog on the base; *Review* an open pull request from `work/<id>` (`gh pr list`; *Needs help* when
its title says `[needs an answer]`, *finished with gaps* for `[gaps]`); *Doing* `work/<id>` on the remote with no
open pull request, or a build on this Mac; *Testing* a merged card still `[ ]` with `- **state**: testing` (below); *Backlog* the rest, with the loop's own reason when it won't take it.
A closed pull request whose branch is gone is back in Backlog. What moves a card is git, and what is pressed here is committed there.
The page is one stack (H28): the top block (cards being built or in review under *Now*, Ready to build, the
sprint block with the sprint's cards), then *Testing* when a card is in it, then *Backlog* (the cards not in the sprint, grouped by epic, below), then one collapsed *Done (n)*
pile. Every card is the same component and the same folded look wherever it sits (H47): id, title, state tag
(ready, can't start, building, stopped, green, gaps, error) and one line of status. Pressing a card, or Enter on
it, folds it open where it stands: its fields under the owner's labels (any field naming a file sits behind a
*Details* fold), then Build, Ask, Retry, or the live steps with Stop, Resume, Throw away. More than one card can
be open, and open cards stay open when the board rereads git. There is no side panel.
The Backlog is grouped by epic (H116): triage's errors on top, then a row for each epic with an open ticket (name, done
and ready counts), in the order of the `# Epics` list in the backlog file, and its tickets under it. A press folds an epic;
which ones are open is kept in the app's own folder (`work/<repo>/folds.json`). An epic is dragged among the epics, a
ticket inside its epic, or either moved with Alt+Up / Alt+Down: `moveEpic` and `moveCard` change the backlog file through
its door and commit it alone. The loop, *Build next* and the board take the same order.
*Testing* (H110): a merge leaves a card there, not done, when its done when or acceptance criteria name "a test install" or
"a real run". The card says what is left to try, and **Done** ticks it with the date and commits the backlog file alone
(`setStatus`, status `done`; not pushed). The board shows it before anyone pulls; Done then first fast-forwards a folder
that is on that base and only behind it, and otherwise says what to do.
When the remote or `gh` can't be read, the board says so under the columns. It reads the remote's base (a fetch of `<remote>/<base>`, never a pull), so a pull request merged on GitHub is Done before anyone pulls; a build here whose branch is gone with no open pull request is back in Backlog and says so (K17-K23, B6).

Not yet: Prove in the app; taking a left-out part after install, and updates (Q55).

## What it writes

- Its own state, on this Mac only: `~/Library/Application Support/Botracer Installer/`
  (`projects.json`, `setup/<id>.json`). `BOTRACER_APP_HOME` moves it (the test does).
  An API key, if given in the window: `claude-key.bin`, encrypted by macOS Keychain. Subscription
  or key: `claude-use.json`.
- Claude Code keeps each chat's transcript where it keeps all sessions: `~/.claude/projects/`.
- Build: a copy per item under `<app home>/work/<repo>/<id>` and its record `<id>.json`; in the repo, the
  branches `work/<id>` (pushed) and, while it runs, `loop/<id>`. Throw away deletes the copy and the local
  branches; a pushed branch stays on the remote.
- In a repo, only when the owner presses the button: the new folder and `git init` (Start fresh),
  `git init` (Not under git), and `harness/choices.json` (Confirm); and `project.botracer` when the
  owner edits a workflow in the Workflows tab. Nothing else.

## Files

| File | What |
|---|---|
| `lib.mjs` | All the logic: folder check, create, setup → pre-ticks, `choices.json` v2, blockers, the project file |
| `server.mjs` | Serves the page and a JSON API over `lib.mjs`; 127.0.0.1 only, same origin only |
| `chat.mjs` | The chat: Claude Agent SDK, read-only tools, the two suggest tools, the main chat's look at the card chats (H103: list, read one), the repo fingerprint, sign-in |
| `index.html` | The page, one file, no build |
| `main.cjs`, `preload.cjs` | The Electron window and its native calls: the folder picker, relaunch, the mic, and a dropped file's full path (H102) |
| `drop.mjs` | Files dragged from Finder onto the chat (H102): kind (image, text, by path), size limits, the chips, the content blocks Claude gets. No DOM, no node modules: the page and `chat.mjs` share it |
| `work.mjs` | Build: ready check, the loop's item list, worktree, the loop for one item, end state from git, push, pull request, Stop / Resume / Throw away |
| `test/run.mjs` | Checks on throwaway folders, the chat's rules included (no Claude call); K: Build on a practice repo |
| `test/practice.mjs` | The practice repo Build's checks use (fake agent, remote on disk, fake `gh`) |
| `test/e2e-chat.mjs` | 20 checks with Claude for real; run by hand, it spends |
| `test/e2e-read-card-chats.mjs` | The main chat lists two card chats and reads one, with Claude for real in headless Chrome (H103); run by hand, it spends |
| `test/e2e-drop.mjs` | The chat's file drop in headless Chrome with the scripted chat: zone, chips, Remove, Send, repo unchanged (no cost) |
| `briefing.md`, `briefing.mjs` | What the chat knows, and the sources it's written from (`--changed <base>`: which of them a change touches) |
| `test/chat-cases.json`, `test/e2e-briefing.mjs` | Owner questions and the facts each answer must hold; asked live, each in a fresh session |
| `test/e2e.mjs` | End to end in headless Chrome, Build and the board included (B1-B6); a UI change isn't done until it's green (LESSONS, 2026-11-24) |

The board logic mirrors `plugin/wizard/index.html` (IN-7). When the app covers the wizard's job,
the wizard page goes.
