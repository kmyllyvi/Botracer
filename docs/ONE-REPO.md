# One repo: designer and installer together (decided 2026-11-12)

> Kimmo asked: "make ONE project and repo out of Botracer — designer and installer together."
> **Decided 2026-11-12** (Kimmo, "Yes, accept all"): R1–R7 as recommended, at the end. **Steps 2–5 done 2026-11-13** on branch `merge/designer`
> (Kimmo: "I just want one folder and repo"); steps 1, 6 and 7 are left. Nothing is pushed. The merge is the first item of Sprint 2 (Mon 16 Nov),
> `tasks/todo.md` → ONE-REPO.

## What there is today (checked 2026-11-12)

| | Workflow Designer | Botracer |
|---|---|---|
| GitHub | `owner/workflow-designer`, private, default `develop` | `owner/Botracer`, private, default `develop` |
| History | 68 commits (2026-09-03 → today), 41 of them touch `index.html` | 100 commits, branches `develop`, `main`, `sprint/00`, `sprint/01` |
| PRs and issues | 1 merged PR, 0 issues | 0 PRs, 0 issues |
| Files | 184 tracked: `index.html` (645 KB), `AGENTS.md` (133 KB), `CLAUDE.md`, `backlog.md` (BL-ids), `pipelines/` (20), `docs/design/**` and `docs/learning/` (151), `.claude/agents/` and `.codex/agents/` (belle, data, hal, neo) | 245 tracked: `harness/`, `loop/`, `plugin/`, `sim/`, `eval/`, `docs/` (26, flat), `tasks/`, `template/` … |
| Tooling | none: no build, no tests, opens from `file://` | `check.mjs`, `tripwire.mjs`, hooks, sims, the loop |
| Private names | **0 hits** in the tree and in all 68 commits (messages and added lines), using Botracer's own `names.mjs` list | gated already |

No tracked path collides. Both repos have a top-level `docs/`, but Workflow Designer's has only
`design/` and `learning/` inside, and Botracer's has neither.

## The proposal in one paragraph

Botracer is the repo that survives. All of Workflow Designer moves into `designer/` unchanged. Its
history is rewritten into that folder and merged in, so every commit, author and date is kept and
`git log designer/index.html` still works. Only the agent files move out to the root, because
Claude Code and Codex read project agents only from the root `.claude/` and `.codex/`. The
installer stays where it is. `harness/` and `loop/` at the root then serve both halves. The old
GitHub repo is archived, not deleted.

## Layout

```
Botracer/
├── AGENTS.md, CLAUDE.md          Botracer's, plus a 3-line "the designer lives in designer/" pointer
├── .claude/agents/               belle, data, hal, neo move here (no clash; Botracer has none tracked)
├── .codex/agents/                the same four as .toml
├── designer/                     all of Workflow Designer, paths inside unchanged
│   ├── index.html                still one file, still opens from file://
│   ├── AGENTS.md, CLAUDE.md      its own rules; CLAUDE.md is "@AGENTS.md" and loads when working here
│   ├── backlog.md                BL-ids stay here for now (R4)
│   ├── pipelines/
│   └── docs/design/**, docs/learning/
├── harness/, loop/               shared: one gate, one plan, one status ledger for both
├── plugin/, sim/, eval/, template/, docs/, tasks/   the installer, as today
```

**Why `designer/` and not spreading it into the root `docs/`:** every relative link inside
Workflow Designer keeps working, and so does every path in its `AGENTS.md`. The move is one rename,
not hundreds of link edits. **Why the installer doesn't move into `installer/`:** every harness
script, hook, sim and playbook names root paths. Moving it would break the gates that protect the
move.

## How history is kept

**Recommended: rewrite Workflow Designer into `designer/`, then merge it in.**

1. In a fresh clone of Workflow Designer (never the real checkout):
   `git filter-repo --to-subdirectory-filter designer --path-rename designer/.claude/:.claude/
   --path-rename designer/.codex/:.codex/`. This needs `git-filter-repo`, which isn't installed
   here.
2. In Botracer, on a new branch `merge/designer` off `develop`:
   `git merge --allow-unrelated-histories <clone>/develop`.
3. Commit the old → new commit map that filter-repo writes as `designer/docs/old-shas.txt`
   (68 lines). Then references like `b96bcb4` and `6655d46` in the docs can still be resolved.

| Option | Keeps | Loses | Verdict |
|---|---|---|---|
| **filter-repo into `designer/` + merge** | every commit, author, date; `log` and `blame` by path | the old SHAs (kept in the map file and in the archived repo) | **recommended** |
| `git subtree add --prefix=designer` (no squash) | the old SHAs | clean per-path history: old commits have the files at the root, so `git log designer/index.html` stops at the merge | second choice |
| Fresh import (copy the files, one commit) | nothing | all 68 commits, the decision trail behind `index.html` | no |

## What breaks, and what to do about it

1. **The `file://` single-file rule.** It still holds. `designer/index.html` is the same single
   file and opens from its new path, and nothing in the harness builds or bundles it. The root
   `AGENTS.md` should scope the rule to `designer/index.html`, so neither half's rules leak into
   the other. Botracer's ratchet only checks shell and Node scripts, so the HTML isn't touched.
2. **`localStorage` and origin.** The keys stay as they are: `gateledger.v1`,
   `gateledger.stageBands.v1`, `gateledger.toolboard.v1`. Don't rename them. The risk is the
   **origin**. Chrome gives every `file://` page one shared origin, so saved pipelines survive the
   move. Firefox and Safari scope `file://` storage more narrowly, so the page can open empty at
   the new path. **Before the move, export every pipeline from the page and import them after.**
   A hosted front (`loop/publish/WFD.md`) gets a new origin anyway.
3. **`AGENTS.md` and `CLAUDE.md`.** There will be two of each, and that's fine. The root has
   Botracer's. `designer/` keeps its own, and Claude Code loads a nested `CLAUDE.md` when it works
   in that folder (Codex reads `AGENTS.md` the same way). The four agent prompts say "read
   `AGENTS.md`" and name `index.html`, so each needs one line saying that means
   `designer/AGENTS.md` and `designer/index.html`, written in the fix-up commit.
4. **The 34 broken decision links.** They stay exactly as broken, because the move keeps relative
   paths. Fix them in their own commit after the merge (`](decisions/` → `](docs/design/decisions/`),
   never in the import commit, so the import stays a pure move. Since they're then our own repo,
   this replaces X5 ("tell that repo"): see R7. XC-2 freezes its own copy first, so its test
   isn't affected.
5. **Links between the repos.**
   - 5 Botracer files name `Workflow Designer/…` paths: STRESS-TEST, MODULES, BUILD-METHOD, PLAN,
     and one in `Competition and refs/`.
   - Workflow Designer's docs have 7 `../Botracer/…` links.
   - All of them become `designer/…` or `../../…` in the fix-up commit.
   - XC-1, once it exists, is the check that none are left.
6. **GitHub.**
   - Add a "moved to `owner/Botracer`, folder `designer/`" line to the old repo's README, then
     archive the repo. Archiving keeps PR #1 and the old SHAs readable. Don't delete it.
   - Botracer's remote doesn't change.
   - Pushing stays Kimmo's job.
7. **Sessions, sandbox and Doop.**
   - Q2 goes away: the sandbox can't write to Workflow Designer's folder today, but it can write
     here.
   - Sessions that work in the Workflow Designer folder, like the Doop design session, move to
     `Botracer/designer`.
   - The Doop canvas isn't affected. The installer README's source paths change with the links
     in item 5.
8. **The plan's wording.**
   - GOALS says "two repos, released separately".
   - G1 says Workflow Designer is installed "on a clone or worktree".
   - `docs/testbeds/workflow-designer.md` and the ROADMAP's Sprint 1 line say the same.
   - All of these get rewritten for one repo. G1's "both repos installed" becomes "the harness
     covers `designer/`".
9. **Agent teams.** Two teams live side by side: the designer's four agents and Botracer's
   roster. Roster rule 2 (one writer per target) becomes "designer agents write only under
   `designer/`, installer agents never write there". That rule needs a check: a tripwire on paths
   is the cheap one.

## The steps, once R1–R7 are decided

Each step has its own check. Kimmo does steps 1 and 7. A session can do steps 2–6 on
`merge/designer` with Kimmo's go.

1. Kimmo exports every pipeline from the page (item 2).
2. Run filter-repo on a fresh clone, then merge on `merge/designer`. **Check:**
   `git log --oneline -- designer/index.html | wc -l` is 41.
3. Fix-up commit: the root `AGENTS.md` pointer and rule scope, the agent prompt paths, the
   cross-repo links, `old-shas.txt`. **Check:** `node harness/bin/check.mjs` and `tripwire.mjs`
   are green, and the names scan covers `designer/` with 0 hits.
4. Separate commit: the 34 decision links. **Check:** XC-1 on `designer/AGENTS.md` reports 0
   `broken` links. Until XC-1 exists, a grep for `](decisions/` gives 0.
5. Rewrite the plan wording (item 8). **Check:** no "two repos" left in `loop/` or `docs/`.
6. Open `designer/index.html` from `file://` and import the pipelines. **Check:** the saved
   pipelines list matches the export.
7. Kimmo merges to `develop`, pushes, archives the old repo, and moves the sessions.

## Decisions for Kimmo

| # | Decision | State |
|---|---|---|
| R1 | Which repo survives | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: **Botracer.** The harness, the loop, the plan and the gates live there; Workflow Designer has no tooling to lose. The repo name can change later, and GitHub redirects a renamed repo. |
| R2 | Layout | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: **Everything under `designer/`, only the agent files to the root.** The installer stays at the root. *Refined 2026-11-13 (Kimmo, Q11): the shared visual design moved to `design/` at the root, one design direction for the product; the designer's UX specs and decisions stay in `designer/docs/design/`.* |
| R3 | History | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: **filter-repo into `designer/` plus a merge, with the old → new SHA map committed**, and the old repo archived. |
| R4 | One backlog or two | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: **Two for now**: `designer/backlog.md` (BL-ids) and `tasks/todo.md`. Merge them later, once the loop reads one format. Moving 2,160 lines of BL items now buys nothing. |
| R5 | Releases | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: **Two tag lines in one repo**: `installer-v0.x` (a tagged `INSTALL.md`) and `designer-v0.x`. They still ship apart; the `gate-and-ledger/v3` contract between them stays versioned. |
| R6 | When | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: **Monday of Sprint 2 (16 Nov), as its first item**, after Sprint 1's review. It goes before IN-7 (the wizard page) and Workflow Designer's publishing Phase 1, since both would otherwise be built in the wrong place. |
| R7 | The 34 links | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: **Fix them ourselves right after the merge** (step 4). If the merge goes ahead, this replaces X5. |
