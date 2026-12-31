# Work: the third screen (Q65)

*Draft spec, 2026-12-04. Not in the backlog; only a throw-away spike is built.*

After **Plan** and **Install** comes **Work**: the project's backlog as a board. Dragging an item
starts building it through the installed harness. Aim: a person who doesn't open Claude Code, and
need not be technical, gets a reviewed pull request out of a backlog item.

## First: the technical MVP (Kimmo, 2026-12-04)

The ambition: the team's tools blended into this one, in place of the coding tools. First prove
it is possible and find what breaks: **push a button on an item and its code lands on a branch.**
Who may do what is decided later.

**Workflow**

1. Pick an item, press **Build**.
2. The app makes a worktree on `work/<id>` and installs dependencies.
3. It starts a headless Claude Code session there with the item's text.
4. The screen shows what the agent is doing as it goes, with **Stop**.
5. The repo's checks run; green or not, the screen says which.
6. Commit, push the branch, open the pull request if `gh` can.

**Left out of the MVP:** the shipped loop (W1), confirmation, claiming, Queue, item chats, roles,
merging and deploying. Rules from the sections below come back after it.

**What it has to find out**

- Does a headless session finish an item without stopping at a permission prompt, and what must
  it be allowed to run?
- Do dependencies, git hooks and the harness checks work in a fresh worktree?
- Does the Mac app find `node`, `git`, `gh` and Claude Code when not started from a terminal?
- Can its progress be streamed readably to the screen?
- What happens on Stop, quit and sleep, and with two builds at once?
- Minutes and cost for a small item.

**Done when:** on a practice repo with a real remote, one button press gives a pushed branch with
a working change, for real in the app, and each question above has a written answer.

**Spike run 2026-12-04:** it works on a practice repo, outside the app. Results and what is still
untried: `spikes/work-build/FINDINGS.md`.

**Built in the app 2026-12-05 (Sprint 6, S6-4):** Home → **Build**, `plugin/app/work.mjs`. It runs the
shipped loop (W1) rather than its own prompt, so test-first, the guard and the review come with it; the
ready check (S6-2) gates it. End states *green*, *finished with gaps*, *needs an answer*, *stopped*, from git
and `check.mjs`. Proven on a practice repo with a fake agent and a remote on disk (`plugin/app/test/run.mjs`
K, `e2e.mjs` B); the real run on GitHub is S6-5. Not yet: the claim push (*What a drag does* 2) and a push
after each step; the push is at the end. Base *(H104, Kimmo, 2026-12-23)*: the open
sprint's `sprint/NN` (plan confirmed, review not accepted), else `harness/ready.json` → `base` (`develop`), at the
remote's tip, fetched at the press; the folder's own branch and changes play no part. A base that can't be fetched
refuses the build, with the reason on the card. Which cards can be built, and why
not, is read at that same commit, for the board and at the press.

**First real run 2026-12-05 (Sprint 6, S6-5):** in the Electron app, on Botracer itself, item H1 (the app's
`tilde()`): one press gave `work/H1` pushed and pull request #2 on GitHub, green, not a draft; the review
found nothing. Answers to *What it has to find out*, as far as this run shows them:
- *Permission prompts:* none. The 10 rules `ready.mjs --write-allow` writes (S6-3) were enough; the agent
  ran `claude -p --permission-mode acceptEdits`.
- *Fresh worktree:* works. The carried file (`private/harness-names.txt`) plus what git has gave a green
  `check.mjs` in the copy before any work.
- *Tools from Finder:* the app found `git`, `node`, `claude` and `gh` by itself (the ready check was green).
- *Progress on screen:* readable, one line per step. The step timers first showed when a step started
  (all 0:00); fixed the same day to show how long each step took.
- *Minutes and cost:* 26 minutes wall clock from the press to the pull request (the loop's own count: 17.2),
  $1.51 over 3 Claude calls, 1 attempt. Most of the time is Botracer's `check.mjs`, run 4 times (copy
  ready 3.3 min, after the build 5.9, on landing 5.6, the result 3.0); the agent's own work was about
  8 minutes (test 0.4, build 3.9, review 3.8). A repo with a fast check builds a small item in under
  10 minutes.
- *Stop, quit, sleep, two at once:* not tried in this run; shown only with the fake agent
  (`plugin/app/test/run.mjs` K6-K10: Stop keeps the branch and offers Resume and Throw away, a build the
  app lost to quit or sleep shows as stopped, two builds don't touch each other). Still to see for real.

**W2 built 2026-12-05 (Sprint 7, S7-4):** Home → **Work** shows the board, read only: Backlog, Doing, Review,
Done from the backlog on the base, `work/*` on the remote, open pull requests (`gh pr list`) and the builds on
this Mac (*The board* above; Queue is W4). The opened card keeps Build and the live steps. Design: Doop frames
*Work · W2 Board, read only* (1440, 390). Proof: `plugin/app/test/run.mjs` K17-K23, `e2e.mjs` B6.
**Restyled 2026-12-06 (Kimmo took the redrawn design):** two columns, *Backlog* and *Working*; no Review or Done
column, the state is a tag on the card; every card one size, opened in the right-hand panel; done cards one
collapsible *Done (n)* pile under Working; tabs on a phone. What a card shows by default comes later. Design: Doop
*Work · W2b Two columns, Done pile, opened card on the right* (1440) and *(390)*. Proof: `e2e.mjs` B1-B6.

## Decided (Kimmo, 2026-12-04)

1. The agent runs **on the user's Mac**, in a separate copy of the repo.
2. The team sees one board **from git**: no server of our own.
3. Only a **named reviewer** merges.
4. **Doing** starts now; **Queue** waits and starts one item after another.

## The board

| Column | A card is here when | Seen by |
|---|---|---|
| Backlog | it is open in `backlog.md` and nothing below applies | team |
| Queue | this person dropped it there | this Mac only |
| Doing | `work/<id>` is on the remote with no pull request | team |
| Review | `work/<id>` has an open pull request | team |
| Done | the item is `[x]` on the base branch | team |

- A card the loop could not finish stays in **Review**, marked **Needs help**, with the reason.
- A card that can't be started stays in Backlog and says why in plain words (*waits for a
  decision*, *nobody has confirmed it*, *touches payments: needs a developer*).
- A card in Doing shows its step (*writing the test*, *building*, *checking*, *reviewing*), who
  started it, minutes, and spend when the agent reports it.
- A closed, unmerged pull request returns the card to Backlog once its branch is deleted.
- The card moves only because git changed. A drag is a request, never the state.

## Chats (Kimmo, 2026-12-04)

**Each item has its own chat.** Clicking a card opens the item: its text, what is missing before
it can be built, and a chat about that item to ask about it or get it ready. **The general chat
stays** in the right rail, for questions about the project or the whole backlog.
Asked about them, it lists the item chats (item, last activity, working, idle or archived) and reads one to
sum it up. It only reads; an item's chat can't see the others *(H103, Kimmo, 2026-12-22)*.

Proposed, not yet accepted:

- **What's missing** is a checklist from the loop's own reasons, not from the model: *done when*
  not runnable, a decision open, not confirmed, needs a person.
- **The chat suggests, the person applies**, as in Install: a suggested change to the item shows
  as a before and after with **Use this**. It writes nothing itself and never confirms.
- **Confirm** is a button on the item, for a named confirmer only. It commits the confirmed line in the folder and
  sends it to the base builds start from *(H104 with H105, Kimmo, 2026-12-27: "Confirm sends it itself")*, when the
  folder is on that base and this is the only commit the remote lacks; the repo's push checks run as on any push.
  Otherwise nothing is pushed (another branch, other commits not pushed, a refused push) and the card reads
  "confirmed on this Mac but not on <base> yet; Build can take it once this is on <base>" with no second Confirm,
  until the line is there. A refused push is told plainly: the base got a newer change meanwhile, the remote's own reason (or that it
  gave none), or the push check's line when the check itself stopped it.
- **One thread per item**, picked up where it was left. After a build starts, the same panel shows
  the build's steps and report, and the chat can explain them. It doesn't steer a running build.
- **Chats stay on this Mac**; what the team shares is the item's text, in git.

## What a drag does *(tech: Claude)*

1. **Check** the item is one the loop would take (the loop's dry run is the only judge).
2. **Claim** it: push `work/<id>` with one empty commit naming who and when. A second person's
   push is rejected, so an item can't be started twice.
3. **Copy**: a git worktree of that branch under the app's own folder, dependencies installed.
   The user's checkout is never touched.
4. **Build**: the installed loop for that one item (`LOOP_BASE=work/<id>`, `LOOP_ONLY=<id>`):
   failing test first, the change, gates, guard, review. Push after each step.
5. **Hand over**: open the pull request with the loop's report. Never merge.

This is *Triggered fix* (`autofix.mjs`) with a person choosing the item. The shared part moves
into one script both use. It is not Claude Code's `/ship`.

**Stop** ends the run and keeps the branch. If the Mac sleeps or the app quits, the card shows
*stopped* on that Mac and *no news since <time>* to others, with **Resume**.

**Limits:** at most 3 items in Doing per Mac; a drop beyond that goes to the front of the Queue.
The monthly spend cap and `paused` apply as in the loop.

## Ready to ship? (Kimmo's idea, 2026-12-04)

Build is available only after a check that every dependency and connector is there.

**Built 2026-12-05 (Sprint 6, S6-2):** `harness/bin/ready.mjs`, shipped (`--json` for the app,
`--copy <dir>` gets a fresh copy ready, `--write-allow` fills the allow list, S6-3); settings in
`harness/ready.json`. Its `findTool` is what the app uses to find `node`, `claude` and `gh` when
opened from Finder. Not built yet: the session start hook, and connectors (named, shown as *not
checked yet*). First run on Botracer: the allow list lacked 9 commands, and `develop` has no
required review.

*(tech: Claude)* One script, shipped by the install, with two callers:

- **The app** runs it when Work opens and again before each Build. Red turns Build off and lists
  what to fix (draft layout *Work · 8*).
- **A session start hook** runs it for people working in Claude Code. It can warn, not block.

The app can't rely on the hook alone: the hook runs only once a session has started, too late if
Claude Code is missing or signed out.

It checks, from a list the project declares:

- tools found and signed in: `git`, `node`, `claude`, `gh`
- push access and branch protection on the remote
- dependencies install; gitignored files the checks need are present
- connectors the project requires: present and connected, not only configured
- the agent's allow list covers every command the playbooks name

The checks themselves need no model and cost nothing.

Not tried: the spikes ran with connectors off, so how a headless session reports a connector that
needs signing in is unknown.

## "Securely": what holds, and what doesn't

Holds: the item must be confirmed; no-fly work is refused; test first; the guard parks any change
to the harness or tests; a clean green pull request merges on its own (`harness/autonomy.json` → `merge`).

Doesn't, unless set up:
- **Merge by a named reviewer** is enforced by GitHub branch protection, not by the app. Without
  it, Work shows a warning and a *Finish setup* item.
- **A separate copy is not a sandbox.** The agent runs on the user's Mac with that user's access.
  The spec for what it may reach is open and comes before a non-technical user.

## Needs

- An install at **level 1** (the loop and the guard).
- `backlog.md` in the installed format. Linear or GitHub issues: not in v1.
- A GitHub remote; push access; `gh` and Claude Code signed in on this Mac.
- **`loop.mjs` and `guard.mjs` shipped as files.** Done 2026-12-05 (Sprint 6, S6-1):
  `template/harness/bin/`, copied as they are (G11); one `progress <id>: <step>` line per step
  (*writing the test, test is red, building, checking, reviewing, landing on <base>, done* or
  *parked*). Proof: `harness/test/parts/loop.mjs`.

## Slices

1. **W1** ship the loop and guard in `template/`, with a progress line per step.
2. **W2** the board, read only: columns from git and `backlog.md` (grows from CONSOLE-4, Q64).
3. **W2b** the item panel: what's missing, the item's chat, apply and Confirm.
3. **W3** drag to Doing: claim, copy, build, pull request, Stop and Resume.
4. **W4** Queue.
5. **W5** the non-technical pass: setup checks in plain words, what the agent may reach.

Design in Doop (Signage) comes before W2.

## Not in v1

Merging from the app; running in the cloud; a hosted hub; writing new backlog items on the board;
outside trackers.

## Ask and choices *(Sprint 8, Kimmo 2026-12-06, Q71)*

The owner's day runs on presses, selectors and drag and drop. Chat is the way out, never the only way.

1. **Ask next to every waiting state.** Whatever the app shows as *waits*, *needs you*, *blocked*,
   *needs an answer*, *stopped* or *can't start* has an **Ask** button. It opens the chat already
   explaining that one thing; the owner types nothing to start.
2. **Choices before typing.** When the answer is a pick, the chat shows the options as buttons
   (*keep*, *discard*, whatever is on offer) plus *Something else…*, which opens the text box.
3. **Typing is always open.** The chat box stays; a typed answer works like a pressed one.
4. **Claude suggests, the owner presses.** A pressed choice is the owner's answer; the app writes it
   down (S8-4, after Kimmo's OK), never Claude.
5. **Drag and drop** is the board's way of the same rule (Sprint 7): moving a card is "start this" or
   "park this".

**The count.** Search over `plugin/app/index.html` and `plugin/app/overview.mjs`:
`grep -n -i -E "\bwaits?\b|wait on|needs you|waiting on a decision|needs an answer|needs help|can't start|stopped|\bblocked\b|not ready|asking"`
gives **25 hits** (2026-12-06; `await` is left out by `\b`). They fall into the 15 rows below; the hit counts add up:
1+1+4+1+1+2+3+2+1+1+1+4+1+1+1 = 25.

| # | Where (hits) | The state | What the owner can do today | Ask | Choices |
|---|---|---|---|---|---|
| A | Install → folder check (1) | *wait*: not under git | **Run git init** button | yes: why git is needed | no: the button is the pick |
| B | Setup question *review* (1) | The word *waits* inside an option's help text | Pick an option | no: not a state, a description | no |
| C | Confirm (4) | *Blocked*: a needed part is off with no who, why and date | Switch the part back on, or fill the three fields | yes: why the part is needed | yes: *Turn it back on* / *Give a reason* |
| D | Overview → Questions figure (1) | *wait on you* count | Read the Needs you list | no: the rows hold it (F) | no |
| E | Overview → *Waiting on a decision* tile (1) | Backlog items holding on an open question | Read the item, find the question | yes (S8-5): which items, which question | no |
| F | Overview → **Needs you** list (2) | An open question, sprint ask or anomaly proposal | Nothing in the app: Kimmo tells a session | **yes (S8-2)** | **yes (S8-3, S8-4)** when the source names options |
| G | Work → *needs an answer* / *needs help* (3) | The loop stopped red, or the build could not finish | Throw away, or read the reason | yes (S8-5): what stopped it and what is safe | yes: *Throw away* / *Try again* where offered |
| H | Work → *stopped* (2) | The owner pressed Stop, or the app quit or slept | **Resume**, **Throw away** | yes (S8-5): what was kept | no: both are buttons already |
| I | Work → *Not ready: N things* (1) | A red line from the ready check | Fix it outside the app, **Check again** | yes (S8-5): each red line in plain words | no |
| J | Work → *can't start* backlog card (1) | The item is not in the loop's list, or it names a reason | Nothing in the app | yes (S8-5): why, and what makes it startable | no |
| K | Work → loading line *asking …* (1) | Not a state: "asking its remote" while it loads | None needed | no | no |
| L | Install → *asking* (4) | The install waits for the owner's answer to Claude's question | Press one of the answer buttons | no: Claude asked it, the buttons are the pick | yes already (`ask_owner`); *Something else…* is missing: add it with S8-3 |
| M | Install → *Stopped* / *didn't finish* (1) | The install ended early | Read the result, start again | yes: why it stopped | no |
| N | `overview.mjs` comment (1) | A code comment, not shown | None | no | no |
| O | Overview → summary line "N things wait on you" (1) | A sentence over the same rows as F | None | no: F's rows carry it | no |

**Result.** Ask: yes on A, C, E, F, G, H, I, J, M (9 rows); no on B, D, K, L, N, O. Choices: yes on C, F, G and
L (already, plus *Something else…*); no on the rest. S8-2 builds F; S8-5 builds E, G, H, I and J; A, C and M are
the next small batch after S8-5 (not in this sprint's must/should).

## Open

- How an item edit reaches the team when the base branch is protected: each one would need its
  own pull request and reviewer.
- **Who confirms?** The loop builds only items a named person confirmed. May a drag by a named
  confirmer count as the confirmation, or stays confirming a separate step?
- Do others need to see the Queue?
- How does a non-technical person check the result: the report only, or a running preview?
- Two items built side by side can conflict (both edit `backlog.md`); who resolves it?
