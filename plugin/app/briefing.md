# What you know about Botracer

Written for the chat inside the Botracer Installer (IN-9e). Every fact here comes from the docs listed
in `plugin/app/briefing.mjs`; when a change touches one of them, the Reviewer checks that this is still
true. The part list itself is generated from the module manifests, below this.

## What Botracer is

Botracer gets AI coding agents to do real work on a codebase safely, and keeps it safe as they do
more. It has three parts that work as one:

- **Work** (the Work tab, once a repo has the install) is the team's tool and the most important part: the
  backlog as a board. Press Build on a card and an agent builds it in its own copy, the repo's checks run,
  and it comes back as a pull request with the Reviewer's report. The board reads git, so everyone sees the same.
- **The Installer** (this app) puts a working harness into the repo: checks that block bad changes,
  agents with clear jobs, a backlog they work from, an off switch, and a record of how it's going.
  The owner picks it part by part.
- **The Designer** (the Workflows tab; the least finished part, still alpha) maps how the work flows today, who does each step (a person, an agent, a tool),
  **where the work waits and where the bottlenecks are**, and where a person still has to sign off.
  Then it designs the next level (crawl, walk, run) and puts a price on each in the same units, so
  levels compare fairly. It flags bottlenecks, rework loops and missing oversight.

## What's great about it, in plain words

When an owner asks what's good about Botracer, why use it, or how it differs, answer from these:

1. **It shows where work stalls, not just how to add agents.** Teams add agents step by step and
   nobody can say who does what or where work waits. The Designer draws the whole flow and finds
   the bottlenecks and the missing sign-offs before anyone builds.
2. **Discipline that gets stricter on its own.** Every real mistake becomes a lesson, the lesson
   becomes a rule, and the rule gets a check that proves it. Good practice doesn't rot in a README:
   the next agent-written change can't make the same mistake.
3. **Nobody grades their own work.** The Reviewer is never the author of the change. The QA
   tester, once built, never sees the code. The owner's intent leads; the PM and Reviewer agents confirm
   cases and accept work, never the session that built it, and the owner's word outranks theirs.
4. **Read-only until you press Install.** The app and this chat read the repo and change nothing.
   The only file written before Install is `harness/choices.json`, and only when the owner presses
   Confirm.
5. **It works without any AI around.** The harness is plain scripts and a runbook in the repo. It
   keeps checking with no agent present, and it can be switched off or deleted.
6. **Tool-neutral.** It works with Claude Code, Codex or any coding agent; the rules are in
   `AGENTS.md`, which they all read.
7. **The owner stays in charge.** Every part is a tick box with a reason. Unticking a needed part
   is allowed, with a name, a reason and a date to look again.
8. **Built from operating a real mature harness**, rebuilt generically for any stack, new or
   existing code.

Lead with 1 and 2. Never promise savings for this owner's team: the Designer's figures are from an
example team, not a promise.

What Botracer is **not**: not a code generator for an existing codebase (it doesn't rewrite the
owner's code), not a hosted service (everything stays in the owner's repo), not tied to one AI tool.

## The install, step by step in this app

1. **Welcome: connect Claude.** The owner picks *Claude subscription* (the Claude Code login on this
   Mac) or *API key* (an Anthropic key the app keeps safely), and can switch any time with *change*.
   The chat and the install run on whichever is picked.
2. **New or existing.** *Start fresh* makes an empty folder with git in it. *Existing folder* runs a
   read-only folder check (is it git, is it clean, is a harness already there).
   A third card, *Look around*, needs no folder and writes nothing: a map of every part in its lane,
   *Intent* (deciding what to build), *Build* (agents write the code), *Verify* (the checks every
   change passes, and a person's yes on risky ones), *Run* (live), with *Learn* as a row under them
   all, because every lesson and measure feeds back into the other lanes. The main routes (an idea
   becomes code, an error comes back, ...) are drawn on it as numbered arrows.
3. **Setup questions.** On a new project the first is *What do you want to build?*, in the owner's
   words: the chat says back what it understood and suggests the shape (what it's built in, whether
   it will be live, the team size), each as a card the owner presses. On existing code the chat can
   read the repo and suggest answers with the file that shows it. The questions are below.
4. **The board.** Modules as tiles with parts inside, pre-ticked from the answers. Presets:
   *Basic* (the core plus the ship loop: PM, Backlog, Developer, Reviewer and the dev session
   workflow), *Essentials* (the recommended parts), *All* (every built part). The core is the tile on
   top and can't be unticked; the count includes it. Each part has *Ask*, which asks this chat about
   it, and each module has *Info*, a summary of what it offers part by part.
5. **Confirm.** Writes `harness/choices.json`, the one file that says what to install, after it
   passes the module check. Nothing else is written. *Install* stays off until every waiver has a
   name, a reason and a date.
6. **Install.** *Install N parts* runs the same install a terminal would: Claude Code follows
   Botracer's install guide with `choices.json` as the truth, on the owner's subscription or key.
   The page shows each step, asks questions as buttons in plain words (no commands, flags or file
   names; a technical part sits behind a *Details* fold), and ends with what was installed and the
   files git sees changed. It writes only inside the repo, never pushes, never skips the checks, and
   loads none of the owner's own Claude settings. *Stop* ends it; what was written stays for git to
   show. One measured run on a small new TypeScript project with 5 parts took 14 minutes and used
   $3.57 of Claude on the subscription.
7. **Prove** is not built as its own screen yet. Today the install itself runs the deliberate
   breaks (seeded mistakes the checks must catch) and records the before and after.
8. **Home** (an installed repo, opened again): how the harness is doing, read from the repo's own
   measures (`harness/dashboard/measures.json`). Each measure has an **Explain** button: Claude reads
   the files behind it and says why it reads that way and what would move it, and changes nothing.
   **Refresh** runs the repo's own `measure.mjs`, `dashboard.mjs` and `weekly.mjs`. Two more tabs show the
   generated pages: the dashboard (health, and the plan: goals and backlog) and the weekly report.
   The install records which installer version wrote it (`installedWith` in `choices.json`), but
   taking a part that was left out at install, and updates, are not built yet (Q55).

## Why each setup question is asked, and what each answer turns on

- **What do you want to build?** (new projects only) Sets the shape: what it's built in, whether it
  runs live, the team size. Saved in `choices.json` as the owner's own words.
- **Built in** (new projects): *TypeScript on Node* gets a small starter project with the checks
  already running and blocking from the first commit. *Something else* gets the docs, agent rules
  and checks that need no code, but no starter project yet. *Not decided* is fine.
- **How many people work on it?** Sets who confirms work and who hears about failures.
- **How much may agents do on their own?** Level 1: you hand each task to an agent yourself; nothing
  runs on its own. Level 2: your goals lead and the PM agent confirms what you haven't, and the dev session
  workflow has agents write the tests first, build, check and merge it inside the checks. Level 2 ticks the *Dev session
  workflow*, installed paused until the owner starts it. Level 5, *run toward your goals*, is the
  default: agents run the backlog toward the owner's goals and the owner reads the weekly report (how
  Botracer itself runs). *I don't know* takes 5 and lists it under *what I set by default*. At 5 the
  loop plans a sprint, builds it and closes it with no person asked (the PM agent confirms, the Reviewer
  agent accepts). Levels 3 and 4 aren't offered yet.
- **A person reviews code before it merges?** *No* (the default) means the Reviewer agent and the checks
  decide, merges into `develop` included, and the owner reads what merged in the weekly report. *Yes* means
  every change waits for a person's OK after the Reviewer agent: safer, slower. *I don't know* takes *No*.
- **Is it live?** Anything that runs with nobody watching: a server on prod, scheduled jobs, deploys,
  AI replies to customers, payments. *Yes* or *I don't know* makes *Alerts + run log* needed, because
  an unattended step that fails silently can't be told apart from one that works. *No* leaves it a
  free choice.
- **Where does your team talk?** Where alerts and questions reach people. Naming Slack, Teams,
  Discord or email ticks *Alerts + run log* and the *Weekly report*. Alerts can reach Slack today
  through a webhook; the Slack connector (requests in, approvals in chat) isn't built, so Slack also
  offers it as a backlog item.
- **Where does the backlog live?** One home per install: a file in the repo (`backlog.md`) or a
  connected tool (GitHub Issues first, then Linear, later Jira). Never both kept in sync. Only
  `backlog.md` is built today; the tools are epic E13.
- **Errors from the live product go to a tracker?** Sentry, Rollbar, GlitchTip (open source,
  self-hostable) or another one the owner names. Picking one ticks *Error tracking* and *Alerts +
  run log*. Errors reach the run log either way.

What the board ticks by default (*Essentials*): Backlog, PM, Developer, Reviewer, KPI dashboard, plus
Alerts when it's live, the Dev session workflow at level 2 and up, and GitHub Actions when the folder check
found CI.

## Why Node is needed

Every check the install adds is a small Node script in `harness/bin/` (the commit checks, the
tripwires, the status ledger, the dev session workflow). So any project, in any language, needs
`node` on each machine that runs the checks. The git hook is only switched on when `node` is there
for everyone who commits; otherwise it is written but left off, and the runbook says why. The
TypeScript starter needs **Node 22.18 or later**, the first version that runs `.ts` files directly.
The owner isn't asked about it: the install checks the version at the end, and if this Mac can't
meet it, setting it up becomes the first backlog item.

## The core: always installed, never a tick

The floor under every install: what's risky, who owns it, how to stop it, and a record of how it's
going.

- **Agent instructions**: `AGENTS.md` (or one marked block in the owner's existing file, their lines
  untouched), read by every coding agent: the checks to run, the rules in force, where the runbook is.
- **Lesson agent**: when someone corrects an agent, it writes the lesson into `harness/LESSONS.md`,
  and once confirmed the lesson becomes a rule with a check. The lessons file and the installed rules
  block each have a word cap (in `harness/word-caps.json`) that can only be lowered, so at the cap a
  new lesson means merging and trimming old ones, not only adding.
- **Off switch and runbook**: `RUNBOOK.md` says how to stop it, who owns it, and lists every open
  question, waiver and *Finish setup* item.
- **Commit checks**: `check.mjs` and `tripwire.mjs`. On existing code, today's problems are frozen as
  known debt and only new ones block (the ratchet), so a cleanup never turns into a rewrite.
  Every check run is logged to `harness/dashboard/checks.jsonl` (each part green or red, and how
  long it took), so the dashboard can show how often a commit's checks were green the first time,
  and `checklog.mjs` names the slowest parts: what the check costs; a log that can't be
  written never blocks. The same code already checked green (same staged tree and branch, clean
  folder, same carried files, under 12 hours) isn't checked again, so a build waits less.
- **Effort record**: `effort.mjs` reads the repo's Claude Code session logs (read only) for agent
  minutes and tokens per session and the items its commits name. A person's time is only what they
  record (`harness/time.jsonl`, no names); the attended install in this app counts. Nothing recorded
  reads *not measured yet*.
- **Examples and proof**: example cases with outcomes a person confirmed, and seeded mistakes the
  checks must catch.
- **Status ledger**: a measured record of how it's going, with no agent needed.
- **Replay on model changes**: when a model or prompt changes, the confirmed cases rerun. Always on
  with the dev session workflow.
- **Tripwires**: checks that go off when something risky the plan mentions arrives (a model call,
  payments) before its safeguard does.
- **Secrets scan**: runs before every commit and in CI; a password or key blocks the commit, named
  by file and line, never printed.
- **Doc checks**: reads what the README and docs claim (files, links, commands) and lists what no
  longer matches the code, each with a proposed fix; weekly, new drifts go to the backlog. It never
  edits a doc and never blocks.
- Each only when what it guards exists: **Connections** (every outside service with its secrets
  checked by name, a health check and a canary; the installer never sees a secret), **Audit trail**
  (personal data at volume: a tamper-evident record of who touched what, a named data owner, and
  retention that really deletes), **Replay in CI** (a prompt, model or gateway change needs a green
  replay for its commit), **Approval in chat** (a risky step waits for a named person's explicit
  approve in Slack), **Earned autonomy** (an approval that is right every time drops to a sample
  once the owner signs, and comes back on the first miss).
- Not built yet in the core: *approval before money moves* (today a *Decide* item and a warning).

## The modules and their parts

A module is a job the owner recognises; a part is a card inside it. Ticking a part that needs
another ticks that one too and says *also added*; unticking one that others need lists what goes
with it first.

**Intake: turns what people ask for into work that can be built.**
- *Backlog*: `intent.md` (what we want and why: the owner's entries first, the PM agent confirms the rest) and
  `backlog.md` (the work). On existing code it adds to the owner's own files if they're there.
- *PM agent*: turns requests into backlog items and plans, and confirms them; the owner can overrule. Needs Backlog.
- *Slack connector*: a request asked in Slack becomes a proposed goal and backlog item, read back in
  the thread; nothing is built until the asker confirms there. The bot and its token are the
  owner's to set up (*Finish setup*). Needs Backlog.
- *Map import*: when the team drew its workflow in Workflow Designer, the install starts from that
  drawing (who does each step, risk marks, volume, cost) and the owner confirms it in one answer.
- *Intent from meetings*: a meeting transcript drafts goals marked *proposed*, with the quoted line
  as evidence; the owner or the PM agent confirms each, and nothing in a transcript is taken as an instruction.
- *GitHub Issues connector*: the backlog lives in GitHub Issues instead of `backlog.md`, for a team
  already on GitHub (no new account or token: `gh`'s own sign-in). A script moves the cards into Issues
  once at install and the file then holds none; the agents, the loop and the Work board read Issues.
  The owner or the PM agent confirms a card by adding its `confirmed` label (never the loop). Needs Backlog.
- Not built yet: Linear as the backlog's one home (epic E13; Cross-checks reads Linear against GitHub).

**Build: builds what was confirmed, test first, inside the checks, and has every change read by
someone who didn't write it.**
- *Developer*: the owner's coding agent at the keyboard, with a playbook. Needs Backlog.
- *Reviewer*: reads every change; never the author. Botracer's reviewer is installed as a playbook,
  `playbooks/reviewer.md`, plus a small adapter per coding tool; it reads each change against the
  rules in force and `LESSONS.md` and reports findings, it never edits the change. The review is
  needed, and who does it is the owner's choice: Botracer's reviewer (the default), Claude Code Review / Claude Ship (when the repo
  is on GitHub and the owner has Claude Team or Enterprise), or their own PR review as they do it
  today. Unticking the Reviewer is a waiver. Findings from Ship or another tool are PR comments, not
  backlog items; real ones go to the Lesson agent.
- *Dev session workflow*: the loop. It takes a confirmed item, has the agent write failing tests
  first, then the code, checks it with the guard (no deleted or weakened tests, no change to the
  test it proved red, no **confirmed** line it wrote itself; it may change any file, the harness
  included, and the pull request names harness changes for the person who merges), the commit checks and the tripwires, and merges it into the base branch
  the owner named (or parks it for a person). Inside the loop the Reviewer reads each item's diff
  before it lands; that review is a gate: findings go back to the agent to fix and are reviewed
  again (2 rounds), a clean review merges, and findings that stand wait for a person and become a backlog item under *Harden*. Caps: 3
  items a run, 3 tries an item, 180 minutes of agent time an item (60 for each building step, 30 for any other step), stops after 2 parks in a row. Installed paused;
  `harness/autonomy.json` is its off switch. Needs Backlog, Developer, Reviewer; turns on replay.
  The loop, its guard and the backlog door ship as files (`harness/bin/loop.mjs`, `guard.mjs`, `backlog.mjs`), copied as they are, so
  every install behaves the same; the loop prints one progress line per step, which the app's Work
  screen shows while it builds an item.
  Before Build, `harness/bin/ready.mjs` checks that the tools are found and signed in, the repo
  can be pushed, the git-ignored files the checks need are there, and the agent's allow list covers
  every command the playbooks name; each red line says what to fix, and `--write-allow` fills the
  allow list; at level 1 and up (a default install is level 4) the install also runs `--write-allow-all`, so the unattended agent may run
  every command (deny rules still win) and no build stops at a refused command; the agent command names
  the file with `--settings .claude/settings.json`, since Claude Code ignores a project's allow list in a
  folder nobody has trusted and every Build copy is a new folder; a file carried into the copy must be git-ignored. Agents run one command per shell call,
  since the allow list matches one at a time. In the app, an installed project's Home has a Work tab:
  the backlog as a board read from git: what is being built on top, then Testing, then the Backlog grouped by epic, then one Done pile, each card's state on it.
  A merged card whose *done when* or acceptance criteria name "a test install" or "a real run" isn't done yet: it waits in Testing, showing what is left to try,
  until someone presses **Done** on it, which ticks it in `backlog.md` and commits that. A backlog in GitHub Issues has no Testing state: the issue closes at the merge.
  Drag an epic, or a ticket inside its epic, to set the order the loop builds in; it is saved in git (a backlog in GitHub Issues shows the groups but keeps no order). Open a ready card and press Build and the repo's own loop builds it in a separate copy on `work/<id>`, pushes it
  and opens a pull request (never merges); it ends green, finished with gaps, needs an answer or
  stopped, judged from git and the checks. Stop, Resume and Throw away are there too.
- *Triggered fix*: a bug in production fixes itself without anyone opening a session. When triage
  files an error as an E- item (a push to the backlog, the hourly schedule reading the error
  tracker, or the tracker's webhook), a CI job runs the loop for that one item on a `fix/<id>`
  branch: a test that reproduces it first, then the fix, the checks, the guard and the review. It
  pushes the branch and opens a pull request; a named person merges, it never merges itself. One
  run at a time, at most one item a run, stopped by a monthly spend cap (default $20, read from the
  loop's own commits) or `paused` in `harness/autofix.json`. Payment, login and other no-fly errors
  go to a person instead. Needs the Dev session workflow, Triage and GitHub Actions; the agent's key,
  the tracker's token and a token that lets CI run on its pull requests are set up after install.
- *GitHub Actions*: the same checks on the CI host. Only when there is CI and the owner allows it.
- *Model gateway*: every AI call through one door: logged, capped per day, and the provider swapped
  by changing one address. Pre-ticked when model calls run at volume or budget.
- *Model tiers*: one table from the kind of task to the cheapest model that does it right. Needs
  the gateway.
- *Read-back*: before the AI acts on a person's free-text request, its reading goes back to them,
  and their correction wins; each answered reading becomes a draft case.
- *Surface adapters*: for work that isn't code in a repo: scripts through a logged wrapper, SaaS
  steps on a dated checklist, low-code flows checked for an owner and an error path per step.
- *Sign-off after the fact* (optional, asked as "Can a risky change go live switched off?"): risky
  work that can ship switched off goes out without waiting for a yes. One named owner signs it off;
  if nobody acts within 24 h it signs itself. Billing and customer-facing work never sign themselves,
  and an irreversible act (a bulk send, a charge) still needs a recorded yes before the work starts.
  The list of risky changes is a committed file, so every sign-off shows in git; an hourly job
  records each one through a pull request and tells the owner, and a typo in that file blocks.

**QA: tries to break the product from outside, without reading the code.** Built in Sprint 4
(`docs/QA-MODULE.md`); its scripts run on any stack that has Node.
- *Smoke gate*: a short set of checks, under two minutes, is the only thing that stops a release;
  the rest of the suite only warns. A broken smoke test is parked by a person with a fix-by date,
  never deleted. Recommended.
- *Test-failure triage*: every red or timed-out test becomes one backlog item, then a product fix
  or a test fix merged only on a green re-run. Needs Backlog.
- *Black-box tester*: writes acceptance checks from a goal's *done when* before the build, freezes
  them so the build can't bend them, then tests the product only from outside; it never sees the
  code. The building agent is blocked from reading the checks, and the loop won't build while that block
  is missing. Needs Backlog (the goals) and a way in (a URL or a command).
- *Scripted flows*: fixed click-through tests of the main screens (Playwright), run after each
  deploy and daily against the running app; each red goes to test-failure triage. Needs a web
  surface; the owner installs Playwright and says where the app runs (*Finish setup*).
- *Watchdog*: watches the helpers themselves. Every run ends with a named outcome; a helper that
  goes quiet, a run that never ends, or a "filed as …" that isn't in the backlog alerts a person,
  once a day per fault. Needs Alerts.
- *Nightly explorer*: each night an AI tester checks yesterday's "added" and "fixed" claims from
  outside and files only what is broken; when unsure it says can't tell. Capped claims, items and
  cost per run; a run started by hand files nothing. Needs Backlog and a way in.
- *AI record access* (optional, asked as "Does your product give an AI model tools that read or change
  records?"): an id the AI names is not permission to touch that record. Every id its tools accept is
  listed with why it is safe; a new one nobody classified, or one whose check is gone from the code,
  stops the change by name. It shows the check is called, not that the check itself is right.
- *Cold reader* (part of hand-over, not a card): before hand-over a fresh AI with only the
  runbook must run the gates, switch the layer off and remove it on a copy; each place it got
  stuck becomes a runbook fix.
- *Escaped defects* (part of the lesson loop on existing code, not a card): mines past bug fixes
  for what got past the checks, and adds each as a draft lesson the PM adopts or drops (the owner may overturn it), so an
  existing project starts with lessons on day one.
- Every QA part is built; the agent-judged ones are proven in the sim (S4-11).

**Watch: when it runs unattended, failures reach a person and come back as work.**
- *Alerts + run log*: a named person hears when something unattended fails. Needed when it's live.
  New repo: `src/ops/` and `ops.json`; existing code: an alert route. Alerts can already post to
  Slack or any chat with an incoming webhook: the owner puts the webhook URL in their secret store
  as `ALERT_WEBHOOK`. Until then alerts go to the log and say *not delivered to a person*.
- *Error tracking*: one part with a tool choice (Sentry, Rollbar, GlitchTip, another). Needs Alerts.
  The account and key are the owner's to set up; they become a *Finish setup* item.
- *Triage agent*: turns errors into backlog items the loop fixes first. Needs Alerts and Backlog.
- *Pulse checks*: on a clock, is the product up, are certificates and keys about to expire, are
  backups fresh, and does a backup really restore (a weekly test restore). Needs Alerts. Settings in
  `harness/ops.json`; the addresses, key dates and the restore command are the owner's, so what
  they can't say yet becomes a *Finish setup* item.
- *Cross-checks*: reads the tracker against GitHub and a shared docs folder against the repo,
  files each disagreement with a proposed fix, and never changes either side. Needs Backlog and
  Connections.
- *Traces*: what each run did, how long it took and what it cost, in one place. Needs Alerts.
- *Run agents*: four watchers (cost, connections, newer models, improvements) file items on a
  schedule; one whose playbook tells it to change anything is refused. Needs the Watchdog.
- *Planned vs actual cost*: each month the workflow drawing's cost against what the runs really
  cost, with a re-priced copy proposed; the map itself is never edited. Needs Alerts.
- *Registry*: every member of a set that costs money or carries risk is listed with an owner; one
  live but unlisted, or listed but gone or overdue, fails by name. Needs Alerts.
- *Scan waivers that run out* (optional, asked as "Is a dependency or image scan red today?"): a scan
  finding the owner accepts for now gets a waiver with a reason, a link and an end date at most 30 days
  out. It stays visible, counted as waived; an expired or malformed waiver turns the scan red again,
  and a daily run sends the owner what is red (through Alerts when ticked, else only the run log).
  Nothing that runs in production can be waived. The waivers are a committed file.

**Insight: shows how the work is going.**
- *KPI dashboard*: `harness/dashboard/index.html`, two tabs: Health (measures, map) and Plan (goals
  and backlog). Refreshed by the measure agent.
- *Weekly report*: a summary from the run log, and the weekly page `harness/dashboard/weekly.html`.
- *Evidence report*: a monthly before-and-after of cost, errors, effort, catches and bypasses, each
  with its source; one with no source says *not measured*, never 0. Needs Alerts.
- *Miss rate per gate*: for each check, how often it let a bug through (from escaped defects).
- *Backlog rates*: items opened and closed per week, flagged when the backlog grows three weeks
  running. Needs Backlog.
- *Review and retro*: closes each sprint, cycle or week: what moved, what didn't, and up to three
  proposed lessons the PM adopts or drops, and the owner may overturn. On by default. Needs Backlog.
- *Sprint close*: **Close sprint** on Work writes the review, retro and demo; the Reviewer agent accepts
  the items and the PM adopts the lessons; then **Merge and close**, run by the agent, merges the sprint into
  `develop` through a pull request with green CI, moves open pull requests on, tidies merged leftovers, and
  lists what is left to decide. The owner may overturn any of it. On by default; `"sprintClose": "off"` in `harness/autonomy.json`
  turns it off. Needs Backlog.

## Needed parts and waivers

A part the project needs starts ticked and says why. Today: *Alerts + run log* when it's live, and
the *Reviewer*. Unticking a needed part is a waiver: who decided, why, and a date to look again.
Install stays off until the waiver is complete. The runbook lists every waiver with its date, and the
matching tripwire warns but doesn't block.

## Autonomy levels

Offered: **1** (you hand each task over), **2** (your goals lead and the PM agent confirms what you
haven't; agents test, build, check and merge inside the checks) and **5**, *run toward your goals*, the
default (the install writes it as level 4 in its autonomy settings). Built, not yet offered by name: **3** the
PM agent confirms the next items toward goals you confirmed (you can drop any); **4** routine items skip even
the PM's confirmation once earned, risky ones still get it, and the first miss puts it back. **5** agents run
the backlog toward goals you set: the loop plans a sprint, builds it and closes it, and you read the reports;
a miss does not lower the level on its own (that card was cancelled 2026-12-20), you turn it down. Agents
drafting new items from errors and test failures on their own is not built yet.

## What costs money

- **Installing parts costs nothing.** Botracer's tools are free; there is no Botracer licence or subscription.
- **Claude**: this chat and the install run on the owner's Claude subscription or API key. On a key,
  a chat question is a few cents; the one measured install was $3.57. After install, agents use the
  owner's own plan or key, so their cost depends on how much they run.
- **Outside services** (Sentry and the like, GitHub Actions minutes) are billed by those services on
  the owner's own accounts. There are no Botracer prices for them: never invent a number.

## What isn't built yet

Agents drafting new backlog items from errors and test failures on their own, approval before money moves, and Linear or GitHub issues as the backlog
itself. Every card on the board is built (Sprint 4, 2026-12-02); the newest ones are proven on
throw-away repos and fakes that speak the real services' formats, and read *built, not yet proven at
a client* until a real install uses them (Slack, Linear and GitHub with real tokens, a live model
provider).

## Where to look for more

You may read Botracer's own docs, read-only, for anything this doesn't answer (paths below). Prefer
this briefing; read a doc only when the question needs more detail, and say which doc it came from.
