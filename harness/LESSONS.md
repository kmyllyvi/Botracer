# Lessons

> One entry per correction (G6). Each is written as the general rule that would have prevented
> the mistake, with the gate that now enforces it or *none yet*. When Kimmo corrects something:
> add the entry, add the rule to `AGENTS.md`, and write the gate where one can be written
> (`harness/playbooks/lesson.md`).

## Owner-facing words, not internal ones
- **What happened:** three times the owner couldn't read what was put in front of them: control names
  instead of parts (N118), card names (N126), and a confirmation summary full of table words
  (Sprint 0, S0-G10).
- **Rule:** anything put to the owner uses plain words and at most a handful of lines: what
  happens, what could go wrong, what checks it. Row letters, file paths and table words go in the
  files, not the question.
- **Gate:** none yet (judgement; the Reviewer checks questions and summaries against it). Planned
  for Sprint 1 (retro L8): a Reviewer check on `loop/QUESTIONS.md` and planning drafts: at most
  seven lines or one picker, no row letters, file paths or table words.
- **Date:** 2026-11-07

## Private names never leave the machine
- **What happened:** private source and client names had to be cleaned out of a pushed repo and
  its history once, and new planning text named them again on 2026-11-07 before any commit.
- **Rule:** no private source or client name in any tracked file, commit message or pushed
  commit. Generic principles only; the names live in `private/`.
- **Gate:** `harness/bin/check.mjs` (names, every commit) and `harness/hooks/pre-push` (every
  pushed commit's message and added lines); seeded red in `prove.mjs` (`worst-push`).
- **Date:** 2026-11-07

## A failed run is not a pass
- **What happened:** a sim run that died on the sandbox proxy was graded as COMPLETED and had to
  be deleted from `results.log` (2026-10-07).
- **Rule:** an API or infrastructure error ends a run as a stall, never as a pass; a grader that
  can't tell says so.
- **Gate:** none yet (backlog H-GRADER-STALL: a grader test that feeds it an API-error transcript).
- **Date:** 2026-11-07

## Red first has to be red
- **What happened:** red-first runs more than once didn't reproduce (all green on the old spec),
  so the new checks proved nothing until they were re-read as guards.
- **Rule:** before a spec change counts as fixing a gap, show the check red on the old spec; if it
  is green there, it is a guard, not a fix, and the gap log says so.
- **Gate:** none yet (the loop's red-first step will enforce it for code items).
- **Date:** 2026-11-07

## Check what the product ships before building a part
- **What happened:** Sprint 0's first plan hand-built a loop, a gate script and an autonomy file
  that Botracer's own installer already ships; the plan was rewritten four times on day one.
- **Rule:** before proposing to build any harness part, list what `plugin/v0/INSTALL.md` and
  `template/` already ship for it, and say why it isn't used.
- **Gate:** none yet (the Reviewer checks plans for it).
- **Date:** 2026-11-08 (Sprint 0 retro, L5)

## A measured value is read from the file that owns it
- **What happened:** `status.mjs` read the alert route from runbook prose and recorded
  "webhook, untested" in the after-install row; the route was a tested notification.
- **Rule:** `status.mjs` and `measure.mjs` read each value from the file that owns the fact
  (`ops.json`, `autonomy.json`, the cases), never from prose.
- **Gate:** `harness/bin/prove.mjs` seed "status: rewording the runbook leaves the alert cell
  alone" (2026-11-13, S1-7).
- **Date:** 2026-11-08 (Sprint 0 retro, L6)

## A budget nobody can read is no budget
- **What happened:** Sprint 0 was capped at 50–60% of a seat, but no usage figure was ever read,
  so the cap was never checked.
- **Rule:** a budget is set in something the loop can measure itself. Since 2026-11-08 that is
  time: at most about 2 hours of agent work in any 5-hour usage window, counted from the loop's own log. Dollar figures from the CLI
  (`total_cost_usd`) are kept for comparing runs, not as the cap.
- **Gate:** `harness/bin/tripwire.mjs` warns when an open sprint's confirmed plan has no
  `budget:` or `usageStart:` line (2026-11-13, S1-7; seed in `prove.mjs`). Still to come: the
  loop stops starting items at 120 minutes in the current 5-hour window.
- **Date:** 2026-11-08 (Sprint 0 retro, L7)

## Stage files by name, and keep client files where git can't see them
- **What happened:** an agent ran `git add -A docs` on a folder holding untracked client files;
  the private-name check refused the commit (the harness's first real catch, 2026-11-08).
- **Rule:** agents stage files by name, never `git add -A` or `git add .` on a folder. Client
  material lives under `private/`, which git ignores.
- **Gate:** `harness/bin/check.mjs` (names, every commit) caught it; the pre-push scan is the
  second line.
- **Date:** 2026-11-09

## A fix to one fixture's key is a fix to its siblings
- **What happened:** two key fixes on 11-14 went into `greenfield-loop` only; the same checks in
  `greenfield` stayed old and went red in the release replay. Five of that replay's six reds were
  stale or over-broad keys, not installer faults.
- **Rule:** when a key check changes, grep every `sim/fixtures/*/checks.json` and scenario for
  the same check id or pattern, and change or explain each copy.
- **Gate:** `harness/bin/siblings.mjs`, run by `check.mjs`: checks that share an id across
  fixtures must match (fields and scenario bytes), or the differing copy carries a
  `"differsFrom"` note saying why.
- **Date:** 2026-11-16 (Sprint 2 retro, L9; adopted by Kimmo)

## What needs Kimmo is raised at planning, for his acceptance
- **What happened:** Sprint 2's goal leaned on three outside trials only Kimmo could arrange.
  Nothing in the week made the asking happen early; the trials didn't happen and the goal was half
  met.
- **Rule:** at sprint planning the PM lists every needs-human point (items only Kimmo can do,
  questions waiting on him, go/no-gos, carried items) in the plan's *Kimmo's part*, each with a
  day and the minutes it takes. Kimmo accepts or drops each one when he confirms the plan; an
  item whose needs-human part isn't accepted doesn't enter the sprint. The Wednesday log says
  whether each accepted one is booked.
- **Gate:** none (the Reviewer checks the plan for it).
- **Date:** 2026-11-16 (Sprint 2 retro, L10; adopted by Kimmo, widened: "raise needs-human
  issues in sprint planning for acceptance")
- **Narrowed 2026-12-16** (Kimmo: "Full SDLC should be possible without human in the loop"): *Kimmo's part* lists only steps a person must do with their own hands; the PM confirms the plan, and an item waiting on such a step waits while the rest of the sprint goes on.

## A done-when's numbers are worked out before it is confirmed
- **What happened:** IN-7's done-when gave an "8 parts" example that couldn't add up; the builder
  had to read it back. The second sprint running with unchecked arithmetic in a done-when.
- **Rule:** a done-when with a count or sum carries the arithmetic behind it.
- **Gate:** none yet.
- **Date:** 2026-11-16 (Sprint 2 retro, L11; adopted by Kimmo)

## A page isn't done until it has run for real
- **What happened:** the installer app (IN-9a) was handed over with its logic tested and its page
  clicked through against canned answers, but its server never started and no real browser ever
  opened it, because the agent sandbox blocks local ports. Kimmo's first click (Start fresh into a
  folder that didn't exist) failed. "You'd need to be able to run tests, prerequisite" (Kimmo,
  2026-11-24).
- **Rule:** a screen or a server is done only when an end-to-end test has run it for real: the real
  server, a real browser, real folders. If the sandbox blocks that, ask to run the test outside it
  before calling the work done; never hand over on mocks alone, and say plainly when something
  hasn't run.
- **Gate:** `plugin/app/test/e2e.mjs` (17 checks, real server and Chrome; needs a port, so it runs
  outside the agent sandbox, by hand). The commit gate runs the logic test (`plugin/app/test/run.mjs`)
  only. Not yet: a gate that refuses "done" on a UI item without an e2e run.
- **Date:** 2026-11-24

## A sprint without a plan drifts
- **What happened:** Sprint 3 ran with no `plan.md`: no goal, no done-whens, no *Kimmo's part*.
  Work followed each day's ask, the roadmap's Sprint 3 line was mostly left alone, and "open for
  the PM: the build order" (Q46, Q47) stayed open a week, so "build everything" had 0 parts built.
- **Rule:** no commit on `sprint/NN` before `loop/sprints/NN/plan.md` exists and is confirmed;
  work Kimmo asks for mid-sprint is added to the plan as *pulled forward*.
- **Gate:** `check.mjs` (*plan*, Sprint 4 S4-12): on a `sprint/NN` branch, red when
  `loop/sprints/NN/plan.md` is missing or its `confirmedOn` is empty.
- **Date:** 2026-12-01 (Sprint 3 retro, L12; adopted by Kimmo)
- **Narrowed 2026-12-16:** the PM agent confirms the plan (`confirmedBy: PM`), so this never waits on a person.

## The week's end happens by itself
- **What happened:** Sprint 3 ran three days past its dates with no review or retro; nothing
  marks the end of a week.
- **Rule:** the sprint close (`harness/playbooks/sprint-close.md`, `/sprint-close`) runs every
  Sunday evening on a schedule and drafts the review, retro and demo page on the sprint branch.
- **Gate:** the schedule itself.
- **Date:** 2026-12-01 (Sprint 3 retro, L13; adopted by Kimmo)

## Choosing components is the PM's call
- **What happened:** the PM put each optional card's take-or-drop to Kimmo one by one. Kimmo:
  "these decisions you can make yourself, point is to make everything POSSIBLE."
- **Rule:** which parts go in the catalogue, and in which module, is decided by the PM, default
  take (drop only very domain-specific ones); the owner switches off what they don't want. Each
  choice is recorded *Decided* in `loop/QUESTIONS.md`.
- **Gate:** none.
- **Date:** 2026-12-01 (Sprint 3 retro, L14; adopted by Kimmo)

## A test's git runs in its own repo, never in the one being committed
- **What happened:** a commit from a git worktree ran the pre-commit hook; the tests in
  `check.mjs` that make throw-away repos ran `git init`, `git add` and `git commit` there, but git
  had set `GIT_DIR` (an absolute path in a worktree) and `GIT_INDEX_FILE` for the hook. Every git
  call in those tests landed in the branch being committed: two stray commits ("init",
  "harness"), the staged files lost, and the commit's own changes not in it. In a plain checkout
  `GIT_DIR` is `.git`, relative, so it never showed.
- **Rule:** a check that runs git anywhere but this repo runs it without the hook's `GIT_*`
  variables. Read `git log` after every commit; a message you didn't write means stop.
- **Gate:** `check.mjs` starts every check it spawns without `GIT_*` (tried by hand: with them
  pointed at a scratch repo, the scratch repo gained no commit).
- **Date:** 2026-12-02

## Every test file is run by the check
- **What happened:** the first real build (H1, pull request #2) added `tilde.test.mjs`, proved it red
  before the fix, and then nothing ran it again: no gate listed it, so breaking the fix later would have
  turned nothing red.
- **Rule:** a test file someone adds is run by the commit check without wiring it by hand.
- **Gate:** `check.mjs` gate *tests* runs every tracked `*.test.mjs` outside `sim/fixtures/`, `designer/`
  and `template/` under `node --test` (S7-1, 07baa69); seeded red in `prove.mjs` ("tests: a failing test
  file nobody wired in turns check red").
- **Date:** 2026-12-06 (Sprint 6 retro, L21; adopted by Kimmo)

## A real run's side files are read too
- **What happened:** the same build's change was right, but the `STATUS.md` row the loop wrote beside it
  said "H1 merged" (it was a pull request) and counted files in the copy, not the repo. Nobody read it
  until after the merge.
- **Rule:** after a real build, every file the loop touched besides the change (status rows, backlog
  lines) is read against the real checkout before the run counts as done.
- **Gate:** none by script; the Reviewer reads the whole diff, side files included (`reviewer.md` step 4).
- **Date:** 2026-12-06 (Sprint 6 retro, L22; adopted by Kimmo)

## A dogfood run is tried dry at planning
- **What happened:** Sprint 6 planned a real build on Botracer, but Botracer had no allow list, a paused
  loop and no item in the loop's format. Each was found while building and became a point for Kimmo
  mid-sprint.
- **Rule:** when a plan has a real run on Botracer, the PM runs the loop's dry run and `ready.mjs` on
  Botracer while planning, and every red line becomes a point in *Kimmo's part* up front.
- **Gate:** none yet (`pm.md` step 5).
- **Date:** 2026-12-06 (Sprint 6 retro, L23; adopted by Kimmo)
- **Narrowed 2026-12-16:** a red line the PM can fix is fixed at planning; only a step a person must do by hand goes to *Kimmo's part*.

## A copy of the repo has its own git
- **What happened:** `prove.mjs`, run from a git worktree, copied `.git`. In a worktree that file only
  points at the real repo, so every seed's `git add` and `git commit` landed on the real sprint branch:
  four stray commits, reset before any push.
- **Rule:** a script that copies the repo to break it gives the copy its own git, and checks that git in
  the copy answers for the copy before it writes.
- **Gate:** `prove.mjs` `copy()` clones the history when `.git` is a file and stops when
  `git rev-parse --show-toplevel` in the copy isn't the copy (3b263b7). A seed run from a worktree is still to
  write.
- **Date:** 2026-12-06 (Sprint 7 retro, L24; adopted by Kimmo)

## A screen waits for its design's take
- **What happened:** Sprint 7 built the board while its design still waited on Kimmo; he then changed its
  shape (four columns to two, the state on the card, a Done pile) and the page and its e2e were rewritten.
- **Rule:** when a plan item draws a screen and another builds it, the build of the screen starts after
  Kimmo's take, change or drop; while it waits, only the data behind it is built.
- **Gate:** none by script (`pm.md` step 5).
- **Date:** 2026-12-06 (Sprint 7 retro, L25; adopted by Kimmo)
- **Narrowed 2026-12-16:** the PM accepts the design and the build starts; Kimmo may still change it after.

## A done-when's number is one the sprint can produce
- **What happened:** S7-2's done-when counted full checks per build "from the check log", but the sprint
  had a $0 build budget and no build that logs its checks, so the number was never produced.
- **Rule:** a done-when that counts something names the run that produces the count, and the plan's
  budget covers that run.
- **Gate:** none yet; the Reviewer reads done-whens against the budget (`reviewer.md` step 4).
- **Date:** 2026-12-06 (Sprint 7 retro, L26; adopted by Kimmo)

## Commit by item
- **What happened:** Sprint 8's work stayed uncommitted while the chat pivot and the backlog merge landed in the
  same files, so one commit (e8785fb) held Sprint 8, E11 and the backlog merge together. Item by item, the
  history can't be read from git, and a revert would take all of it.
- **Rule:** when a sprint's work shares files with another change in the working tree, the sprint's items are
  committed first, one commit per item or topic, staged by file name.
- **Gate:** warning only: `harness/bin/commitsize.mjs`, shown by `check.mjs` as an `info` line, lists branch commits whose subject names three or more cards; test `harness/test/commitsize.test.mjs` (2026-12-28 weekly run). Never red: planning commits that confirm several cards at once are legitimate. The Developer playbook says the rest (`dev.md` step 6).
- **Date:** 2026-12-07 (Sprint 8 retro, L27; adopted by Kimmo; L28 was dropped)

## A number shown twice has one definition
- **What happened:** the Overview counted every `- [ ]` line in `backlog.md` (about 240, mostly plan-history bullets) as
  "ready to start", while the Backlog view counted the `## [ ] H…` cards (7 on `origin/develop`). Kimmo saw it twice; the
  test O12 counted the same bullets with grep, so it agreed with the wrong figure.
- **Rule:** two screens that show the same figure take it from one function, and a test checks that they agree on the repo
  itself. A test that counts by the code's own definition proves nothing.
- **Gate:** none by script yet; card H25 is the cross-check test of the Overview against the Work board on Botracer.
- **Date:** 2026-12-08 (Sprint 9 retro, L29; adopted by Kimmo; L30 was dropped)

## Check everything Build needs before the copy
- **What happened:** about nine Builds of H13 failed, one new cause each time (base branch, a git-ignored file, test file
  names, the guard on `harness/`), each after a copy and agent spend.
- **Rule:** a Build that could fail for a reason knowable up front doesn't start; the reason shows with its fix.
- **Gate:** the ready check's full-automation lines (H44); H32's remaining lines.
- **Date:** 2026-12-12 (Sprint 10 retro, L31; adopted by Kimmo)

## Done means ticked, in the same commit
- **What happened:** H27 was finished but left `[ ]`; the loop picked it and rebuilt it (PR #8). H44 showed *ready* after
  its work was in.
- **Rule:** the session that finishes an item ticks its card in the commit that finishes it.
- **Gate:** `harness/bin/ticked.mjs`, run by `check.mjs`: red when a commit on the branch (not on the base) says a card is done or landed and `backlog.md` still has it `## [ ]`; test `harness/test/ticked.test.mjs` (2026-12-27 weekly run).
- **Date:** 2026-12-12 (Sprint 10 retro, L32; adopted by Kimmo)

## Green in a fresh copy, not just in the folder
- **What happened:** two commits left `sprint/10` red in every fresh copy (a test without its guard change, 9af0d0f; a
  push rule without its test line, fc6c523) while the shared folder was green, so every Build stopped before starting.
- **Rule:** after a commit, the checks run on a clean copy of what was committed, not on the working folder.
- **Gate:** none by script yet: the pre-push hook to test a clean checkout of the pushed commit.
- **Date:** 2026-12-12 (Sprint 10 retro, L33; adopted by Kimmo)

## A time-out is not a failed card
- **What happened:** before the check was cut, H36 was parked three times and H47 four times (#12, #14, #16, #17, #25,
  #26) on a check that ran out of time in the sandbox; the full check was 3 min 38 s of a 4 min 10 s build.
- **Rule:** a check that runs out of time says "timed out", and the Build parks it as a check problem, not as the card failing.
- **Gate:** each check part stops at 3 minutes (76cadec); none by script yet for the loop naming a time-out apart from a red.
- **Date:** 2026-12-15 (Sprint 11 retro, L34; adopted by Kimmo)

## A pull request that builds a card ticks it
- **What happened:** H65 and H43 were built and in use but still `[ ]` at the close; L32's gate missed them because no
  commit subject said "done".
- **Rule:** a pull request that builds a card ticks it, or says in its description why not.
- **Gate:** none by script yet: the Reviewer's report lists the cards a pull request's commits name and whether each is ticked.
- **Date:** 2026-12-15 (Sprint 11 retro, L35; adopted by Kimmo)

## Test again after the base comes in
- **What happened:** H47 (PR #28) was merged after `sprint/11` was brought into it, without its browser test run again.
- **Rule:** once the base is merged into a pull request, its own tests run again before it merges.
- **Gate:** none by script yet: Build reruns the card's tests, browser tests included, on the merged tree (626b989 is part of it).
- **Date:** 2026-12-15 (Sprint 11 retro, L36; adopted by Kimmo)
