# The install wizard: an app you talk to (idea sketch, 2026-11-08)

> Kimmo, 2026-11-08: *"it could be just codex first if that's easier build. you know then it
> could be really designed like 'install wizard' but with AI talk with. AI would first need to
> know about the project and then suggest the modules visually. User could then ask and use tick
> boxes to select / unselect."* An idea, not a plan: nothing is built, and it comes after the
> module shape (`MODULES.md`). It grew out of the standalone-app idea in `backlog.md`.

## What it is

A desktop or local web app of Botracer's own. On one side is a conversation with an AI that has
read the project. On the other is a board of modules the owner ticks and unticks. Each tick is
explained, and the AI can be asked about any of them. Underneath, the same installer runs that
runs in a terminal today. *(2026-11-15, Q37: driven by Claude Code, not Codex; see* Walk *below.)*

## Why it fits

- **The picker was always going to be a page.** `INSTALL-PICKER.md` → *Two views, one file*: the
  picker is a view over `harness/choices.json`, the conversation is one view, and a page is the
  other. The wizard is that page with the conversation beside it.
- **Sprint 0 showed the owner wants exactly this.** Kimmo asked for "one picker" instead of
  numbered questions, couldn't read the text summary ("I can't read that"), and answered fastest
  with tick boxes. The gaps behind it (N150, N152, N153) are about the *shape* of the
  conversation, and a UI fixes shape.
- **Modules are what gets ticked.** Owners pick jobs (Intake, Implement, QA…), not controls. The
  safety floor shows as one strip under the board that can't be unticked, as the picker design
  already says.
- **Codex first is the easier build.** *(Overtaken by Q37, 2026-11-15: one Codex install used most
  of a month's ChatGPT Go quota, so the first page runs without OpenAI.)* `codex app-server` is a documented JSON-RPC interface over
  stdio, made for embedding (the Codex desktop app runs on it). Claude stays possible later, but
  the terms for third-party apps need checking first (`backlog.md`).

## The flow

| Stage | The AI does | The owner sees and does |
|---|---|---|
| **1. Get to know the project** | Reads the repo, read-only (Step 0–1's assessment): stack, what runs, agent files, what's enforced, where it's risky | Cards of what it found, each confirmable or correctable in place, *"is this right?"* not a wall of text |
| **2. Suggest modules** | Pre-ticks modules from what it found, and from a Workflow Designer design if one is handed over, with one line of *why* each | The module board: modules as tiles across the lanes (intent, build, verify, run, learn), the safety floor underneath |
| **3. Talk and tick** | Answers questions ("what does QA cost me?"), explains what a tick pulls in ("the loop needs Review"), asks for a reason and a date when a needed module is unticked (a waiver) | Ticks and unticks; asks in the chat beside the board. Each tick writes `harness/choices.json` |
| **4. Confirm** | Writes the summary as five plain lines: what happens, what could go wrong, what checks it | One *Install* button, off until every waiver has a reason and a date |
| **5. Install** | Runs the installer for the ticked modules | Progress per module, gates turning green as they're written, questions popping up as widgets (a choice, a yes/no, a figure), never as paragraphs |
| **6. Prove and hand over** | Runs the deliberate breaks, records the after row | The harness dashboard, before vs after, and the *Finish setup* items as a checklist |

## Rules it has to keep

- **`choices.json` is the truth, the app is a view.** Everything the wizard decides lands in the
  files the terminal installer already reads and writes. Close the app, and the install can still
  be finished or rerun from a terminal.
- **The installer stays tool-neutral.** The same spec must run in Codex, in Claude Code, and in a
  plain terminal conversation. The sims drive the terminal version, so that one is what's
  measured.
- **Read-only until *Install*.** Stages 1–4 change nothing in the repo except `choices.json` and
  the assessment, which are the owner's to see.
- **No agent confirms its own work.** Cases and intent are confirmed by the owner or by the PM or Reviewer
  agent, never the session that drafted them (2026-12-16). Waivers stay the owner's: a waiver loosens a check,
  and no agent loosens a check it is judged by.
- **Questions become controls.** Every question in the installer gets a type (choice, yes/no,
  number, free text), so the wizard can draw it and a terminal can still ask it. This is also what
  N150 asks for.

## What it needs first

1. **The module shape** (`MODULES.md`, M-A and M-B): *settled 2026-11-12*. Five tiles (Intake,
   Build, QA, Watch, Insight) with cards inside; Core is the floor band.
2. **The installer proven under Codex.** Today every sim runs Claude Code (`sim/run.sh`). One
   practice install under `codex exec` shows whether the spec is really tool-neutral, and that is
   a gap check worth having anyway.
3. **Typed questions in the spec** (above), at least for Steps 0–3.
4. **Check before design:** Codex app-server's current API, how its users sign in (their own
   ChatGPT or API account), and what it allows in a shipped app. *Spiked 2026-11-12 (IN-6,
   `sim/spikes/app-server.mjs`, codex-cli 0.167.0):* `initialize` → `account/read` →
   `thread/start` (`sandbox: "read-only"`, `approvalPolicy: "never"`, `ephemeral`) → one
   `turn/start` read a file and left the target unchanged. Sign-in used: the machine's own
   `codex login` (ChatGPT). `initialize` returns a user-agent string with the Codex version, but no
   separate protocol version. One catch: the read-only sandbox binds the agent's commands, not the
   user's MCP servers. They start in the thread's folder, and one wrote `mcp-server.log` into the
   target. The spike reads them with `config/read` and turns them off for its thread. Servers that
   come from plugins aren't in that list, so the page must check the target is unchanged after
   each turn.

## How it could be built, in steps

- **Crawl, no code:** a mock of stages 1–4, designed in **Doop** through its MCP (Kimmo,
  2026-11-13; Paper before that), with Botracer's own Sprint 0 answers as the example. Stages 3–4
  are drawn (Doop canvas `2Wn5inu0zd`, page "Botracer installer"; exports in
  `design/installer/`). Stages 1–2 are still D-WIZARD-MOCK.
- **Walk:** a local web page plus a small local server that reads and writes `choices.json`. *Changed
  2026-11-15 (Q37, Kimmo):* no AI in the page and no `codex app-server`. Claude Code in the terminal
  reads the repo first and writes the assessment and a pre-ticked `choices.json`; after *Confirm* it
  installs from the saved file. The chat beside the board waits for the Claude Agent SDK (terms
  to check for a sold app). Codex stays only for the tool-neutral sims. Stages 1–4 only; installing stays in the terminal.
  *Built 2026-11-15 (IN-7):* `plugin/wizard/` (stages 3–4); IN-8 makes `INSTALL.md` offer it.
- **Run:** stages 5–6 in the app, then a packaged desktop app, then chat on the page (Claude Agent SDK; Codex only as an optional second engine) if
  the terms allow. *Decided 2026-11-24 (Q48): see *Desktop app and chat* below.*

## Desktop app and chat *(decided 2026-11-24, Q48; Kimmo: "you decide all tech")*

The local page grows into a Mac app with the chat beside the board. Written from scratch; the
open-source Bops app (FSL-1.1) is read for ideas only, never copied.

- **Shell: Electron**, not Tauri. The Agent SDK is Node, and `plugin/wizard/server.mjs` is Node, so
  Electron's main process runs both directly; Tauri would need a Node sidecar. Plain `.mjs`, no
  bundler. The window starts the existing wizard server and loads its page unchanged, so the page
  still works in a browser without the app. Mac (Apple silicon) first, packaged with
  electron-builder; signing and auto-update when it goes to anyone but Kimmo. Windows/Linux come
  almost free later.
- **Chat engine: the Claude Agent SDK** (TypeScript), not the `claude` CLI parsed by hand. Sign-in:
  an Anthropic API key, kept with Electron `safeStorage`; that is the route that holds for an app
  handed to clients. On Kimmo's own machine his Claude Code login may be used.
- **What the chat may do:** read the target repo (`Read`, `Grep`, `Glob` only, `cwd` = the target),
  read the module manifests and `choices.json`, and *suggest* a tick through one in-process tool
  (`suggest_tick`). A suggestion shows on the board; only the owner ticks, gives waiver reasons and
  confirms. The chat never writes `choices.json` or any repo file.
- **Keeps the rules:** no user settings or MCP servers loaded (`settingSources: []`, the IN-6
  lesson), and the target is checked unchanged (`git status`) after every turn. Install (stages
  5–6) stays the terminal installer reading `choices.json`; the app runs it, never re-implements it.
- **Install from the app, a bridge until the Q21 script** *(2026-11-25, Kimmo: "yes")*. After Save,
  Confirm offers **Install N parts**, which runs the same install a terminal would: Claude Code on
  the Agent SDK (`plugin/app/install.mjs`) following `plugin/v0/INSTALL.md` with `choices.json` as the
  truth, on the owner's subscription or key. The page shows the steps (`report_step`), asks with
  buttons (`ask_owner` waits for the press), and ends with what was installed and the files git sees
  changed. It writes only inside the repo (Write and Edit checked; Bash in Claude Code's sandbox with
  the repo and the npm cache writable, network to the npm registry only), never pushes, never
  `--no-verify`, and loads none of the owner's settings. Stop ends it; what's written stays for git
  to show. When the Q21 script lands, it replaces what runs behind the button; the screen stays.
- **Item:** IN-9 under E9 (`tasks/todo.md`), in four slices (9a walk, 9b window, 9c chat, 9d
  install/prove/home). Placed in Sprint 3 on Kimmo's go, 2026-11-24.
- **Built so far (2026-11-24, IN-9a/b):** `plugin/app/`. The logic lives in `lib.mjs`, apart from
  HTTP, so it is tested without a port. App state (recent projects, setup answers) is kept in
  `~/Library/Application Support/Botracer Installer/`, never in the repo. The setup answers are
  recorded in `choices.json` under `setup`; connectable parts taken as backlog items as
  `backlogItem: true`. The Electron window runs the same server in process; `modules.mjs` is run
  with `ELECTRON_RUN_AS_NODE=1` there.
- **The chat, built (2026-11-24, IN-9c):** `plugin/app/chat.mjs`, Agent SDK 0.3.322 pinned (it
  matches Claude Code 2.1.322), model `claude-opus-5-5` at effort `low` (`BOTRACER_CHAT_MODEL`
  changes it). Two in-process tools, `suggest_tick` and `suggest_answer`; built-in tools Read, Grep
  and Glob only, and only inside the repo (`canUseTool` refuses the rest); `strictMcpConfig`, no
  skills. The repo is fingerprinted before and after each turn (HEAD, status, the diff, untracked
  files), stricter than `git status` alone. Sign-in: the owner picks **Claude subscription** (the Claude Code
  login) or **API key** (one the window keeps with `safeStorage` in `claude-key.bin`, else
  `ANTHROPIC_API_KEY`), and switches any time; the pick is `claude-use.json` in the app folder. On
  the subscription no API key reaches Claude Code, and the login check runs with the key removed,
  because with `ANTHROPIC_API_KEY` set `claude auth status` reports the key as the login (Kimmo,
  2026-11-24: "I want to be able to change it to subscription! or back, anytime"). Follow-ups resume the same session, so the cache holds. What we learned:
  **one effort level for every turn.** Reading at `medium` and answering at `low` threw the
  cached conversation away at each switch: a run cost $2.84; at one level, $0.11. Claude Code's
  built-in plugins and skills still load with `settingSources: []`; they can't be used without the
  Skill tool, and none of the owner's own load. A separate `CLAUDE_CONFIG_DIR` would hide them but
  loses the Claude Code login, so it isn't used.

## Open

- ~~**Desktop or local web first?**~~ Both: the page stays local web, the app wraps it (above).
- **Who it's for first:** Kimmo installing for clients as an FDE, or a client's own engineer
  installing alone. The answer changes how much the AI explains.
- **Where Workflow Designer meets it:** a design handed over pre-ticks modules (FDE flow step 5),
  and the canvas could live in the same app later.
- **Can a shipped app drive app-server with the user's own sign-in?** (IN-6, read 2026-11-12.)
  OpenAI's app-server docs: a local or open-source app that uses app-server's own sign-in (the
  user's `codex login`) may keep doing so. But that sign-in "has never been permitted for
  commercial or hosted services". A commercial app should use **Sign in with ChatGPT**: the app
  gets its own OAuth token and hands it to app-server through a model-provider setting, so no
  Codex sign-in is needed. Access goes through a partner waitlist. So the walk page is fine for
  Kimmo on his own machine. A Botracer that is sold or hosted needs Sign in with ChatGPT (or an
  API key) first. Still open: is an FDE install for a paying client "commercial"? Sources:
  [App Server → Auth endpoints](https://developers.openai.com/codex/app-server#auth-endpoints),
  [Sign in with ChatGPT → Codex app-server](https://developers.openai.com/siwc/token-sharing-open-source/codex-app-server).
