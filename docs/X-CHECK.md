# X-check: docs that don't drift (design, decided 2026-11-12)

> Kimmo, 2026-11-12: *"something like x-check - meaning a skill/agent that keeps docs from
> drifting and stale - something that would run periodically in background. maybe it should be
> even a core component? but this might need connectors to x-check for example linear tickets
> against git issues or google drive docs"*. The same day: *"let's design x-check"*.
>
> This is a design and nothing is built yet. **Decided 2026-11-12** (Kimmo, "Yes, accept all"):
> X1–X4 as recommended; X5 replaced by `docs/ONE-REPO.md` R7. See the table at the bottom and Q7
> under *Answered* in `loop/QUESTIONS.md`. The items are XC-1 to XC-5 in `tasks/todo.md`.

## What it is, in one paragraph

X-check reads what the docs **claim** and checks each claim against the thing it describes:
- the code;
- another doc;
- another system the owner has connected.

When a claim is no longer true, X-check writes a **finding** that names the claim, where it's
written, what it was compared with and a suggested change. It never makes the change itself.

It runs at two speeds:
- a cheap deterministic pass on every commit;
- a slower scheduled run that also uses the model and the connectors.

It reports only findings that are new since the last run, so nobody learns to ignore it.

## What exists today

No check in the harness compares a doc with anything:
- `check.mjs` checks private names, the ratchet and replay.
- `tripwire.mjs` checks rows C, D and G and the worst breaks.
- `status.mjs` measures the repo but doesn't compare.
- The dashboard's stale-when-viewed rule (N75) covers a page nobody refreshes, but not a doc
  whose claims stopped being true.

## The test bed: what a dry probe found

I ran a throwaway shell probe, which is not a build, on Workflow Designer's `AGENTS.md` at
`b96bcb4` (1,412 lines, citing into a 10,926-line `index.html`).

| Claim kind | Cited (unique) | Not found | Real drift |
|---|---|---|---|
| Function names `` `name()` `` | 155 | 8 | **0**: all 8 are named as gone or replaced ("replaced `adoptPipelines()`", "`drawTopTotal()` … are gone"), or as a pattern placeholder (`ensureXDemo()`) |
| DOM ids `` `#id` `` | 41 | 2 | **0**: both are named as former (`#topTotal` "gone", "the former static `#analysisFooter`") |
| Decision numbers | 36 | 0 | 0 |
| Backlog ids `BL-…` | 16 | 0 | 0 |
| Paths `` `docs/…` `` | all | 0 | 0 |
| Markdown links `](decisions/…)` | 34 (73 uses) | **34** | **34 real**: they resolve from `docs/design/`, not from `AGENTS.md` in the repo root, so they break in any viewer that follows links |

The probe taught three things the design has to handle:
1. **Polarity.** A doc often names a thing *because* it was removed. A plain "does it exist" check
   would have reported 10 false findings out of 10. A claim needs a polarity: *present* or *gone*.
   A *gone* claim fails the other way round, when the thing is still there.
2. **Placeholders.** Names like `ensureXDemo()` describe a pattern. They're marked once per mirror
   as an `ignore` entry and are not guessed at.
3. **The base of a link.** The one real catch was a link resolved from the wrong folder. Resolving
   from the doc's own folder, the way GitHub and editors do, is the rule, not a judgement call.

Whether the 34 links get fixed is Workflow Designer's call and X-check won't touch them. It's X5
below.

## 1. The check catalogue

Every check is one **kind** applied to one **mirror** (section 2). The kinds come cheapest first.

### Deterministic: run on every pass, no model, no network

| Kind | The claim it reads | It's true when | Example |
|---|---|---|---|
| `path` | a backticked repo path, or a link to a file | the file or folder exists, resolved from the doc's own folder (links) or the repo root (backticked paths) | `harness/bin/status.mjs` |
| `link` | a relative markdown link, with or without an `#anchor` | the target exists, and the anchor matches a heading there | `](decisions/16-iterations.md)` |
| `symbol` | `` `name()` ``, `` `#id` ``, `` `CONST_NAME` `` | *present*: defined in the mirror's code files; *gone*: not defined | `classifyFlowStep()` in `index.html` |
| `id` | a project id: N-, BL-, Q-, decision numbers, G-steps, module ids | the id exists in its register (the file the mirror names) | `Q7` in `loop/QUESTIONS.md` |
| `agree` | the same item in two docs | both docs give the same state (open, done, dropped) after the mirror's state map | an item done in `STATUS.md` but still open in `tasks/todo.md` |
| `count` | a number a doc states about the repo | the measured number matches | "7 confirmed cases", "44 parts" |

How polarity is read, kept deterministic and dull on purpose:
- A claim is *gone* when its clause (a sentence, cut at `;`, `:` and table cells) has a tombstone
  word or phrase. The defaults are `gone`, `is gone`, `removed`, `replaced`, `replaces`,
  `former`, `retired`, `no longer`, `was renamed`, `renamed from`, `'s absence`, `absence of`,
  `deferred`, `isn't built`, `not built` (widened 2026-11-13, Q10: "Teach polarity"). A mirror's
  `tombstones` adds to them.
- A function the code calls but the repo never defines (a platform API such as
  `createWritable`) counts as present when the mirror lists it under `builtins.names`.
- A claim is also *gone* when it sits under a heading the mirror lists as history.
- Anything else is *present*.

When polarity is unclear, X-check reports a `note`, not a `broken`.

### With the model: scheduled only, changed sections only

| Kind | Question | Scope | How often |
|---|---|---|---|
| `describes` | "Does this section still describe the code it cites?" | Only doc sections (heading to heading) that cite a symbol or path **whose code changed since the last run's commit**. The section and the changed hunks go in, and nothing else. | On the scheduled run, at most `budget.sections` per run (default 10), the oldest change first |
| `promise` | "Is anything this section says will happen (a revisit date, 'until X is built') now past due or done?" | Sections with a date or an "until" clause | Weekly |

The model never decides that something is *broken*. It can only say a section is *stale* and
quote the sentence and the hunk it disagrees with.

### Through connectors: scheduled only, only when both sides are connected

These are the `xmirror` checks in section 6.

## 2. How a check names its source of truth

Each one is a **mirror**: *X mirrors Y*, plus the rule for comparing them. Mirrors are listed in
one file in the installed repo, **`harness/mirrors.json`**. It's JSON so it matches
`choices.json`, `ops.json` and `autonomy.json`, the scripts read it without a parser, and the
installer writes it from the repo facts it already gathers in stage 1.

```json
{
  "version": 1,
  "mirrors": [
    {
      "id": "agents-vs-code",
      "doc": ["AGENTS.md", "CLAUDE.md", "harness/RUNBOOK.md", "harness/LESSONS.md"],
      "mirrors": "the repo tree and the code",
      "truth": "code",
      "kinds": ["path", "link", "symbol", "id"],
      "code": ["harness/bin/*.mjs", "template/**/*.mjs"],
      "registers": { "N": "tasks/todo.md", "Q": "loop/QUESTIONS.md", "decision": "harness/DECISIONS.md" },
      "tombstones": ["gone", "removed", "replaced", "former", "retired", "no longer"],
      "history_headings": ["Answered", "Done", "History"],
      "ignore": [{ "symbol": "ensureXDemo()", "why": "pattern placeholder, not a function" }],
      "owner": "last-editor"
    },
    {
      "id": "status-vs-todo",
      "doc": ["tasks/todo.md"],
      "mirrors": "STATUS.md and the sprint plan",
      "truth": "STATUS.md",
      "kinds": ["agree"],
      "states": { "done": ["[x]", "done", "✓"], "open": ["[ ]", "open"], "dropped": ["dropped", "~~"] },
      "owner": "queue"
    }
  ],
  "budget": { "sections": 10, "model": "cheap" }
}
```

The rules for the file:
- **`truth` is required.** It names which side wins when they disagree, so a finding always
  proposes changing the other side. A mirror without it doesn't load.
- **Nothing is inferred from the repo at check time.** Placeholders, history headings and
  registers are written down once. The installer proposes them in stage 3 and the owner confirms
  them (ask, don't guess).
- **One mirror per doc set, not one per claim.** The claims are found by kind.

## 3. A finding

Findings are append-only JSON lines. Here's one written out:

```json
{
  "id": "xc-7f3a91",
  "mirror": "agents-vs-code",
  "kind": "link",
  "level": "broken",
  "where": "AGENTS.md:55",
  "claim": "](decisions/16-iterations.md)",
  "checked_against": "AGENTS.md → ./decisions/16-iterations.md: no such file",
  "truth": "code",
  "proposal": { "type": "diff", "patch": "-](decisions/16-iterations.md)\n+](docs/design/decisions/16-iterations.md)" },
  "first_seen": "2026-11-12T09:00:00Z",
  "seen_at": "b96bcb4",
  "owner": "queue",
  "status": "new"
}
```

- **`id`** is a hash of the mirror, the kind, the doc path and the claim text. It doesn't use the
  line number, so a finding keeps its id when lines above it move.
- **`level`** has three values:
  - `broken`: the claim is false. A cited thing is missing, a link doesn't resolve, or two docs
    give different states.
  - `stale`: the model says a section no longer describes changed code, or a promise is past due.
  - `note`: X-check couldn't tell, for example because the polarity was unclear or the register
    was missing.
- **`proposal`** is a diff when the fix is mechanical (a link path, a renamed symbol found by an
  exact match in the same diff, a state copied from `truth`). Otherwise it's a short sentence:
  "this section mentions `X()`, which was changed in `abc123`. Re-read it." It's a suggestion and
  is never applied.
- **Where the output goes:**
  - On a commit, it prints to the terminal.
  - On a scheduled run, it opens **one PR or draft branch per run** holding all the mechanical
    diffs, plus one entry per finding in the drift queue. Nothing is merged or pushed without
    the owner. In Botracer that means nothing is pushed.

## 4. State: how "only what's new" works

Two things are kept, and both are committed so that a laptop, a routine and CI all see the same
picture:
- **`harness/xcheck/cursor.json`** holds the commit the last scheduled run checked, and each
  connector's last `updated` time. The `describes` scope is `git diff <cursor>..HEAD`.
- **`harness/xcheck/findings.jsonl`** is the open queue. A run compares what it found with this
  set:
  - a finding not in the queue is **new** and gets reported;
  - a finding already there and still open is **still open** and is shown only as a count;
  - a finding in the queue that this run didn't find is **gone** and gets closed, with the commit
    that fixed it.

A person dismisses a finding by setting `status: "accepted"` with a reason and a revisit date.
That's the same waiver shape as in the picker. Accepted findings stay quiet until their date.

The commit pass writes neither file. It only reads them, so a commit never makes state churn.

## 5. Triggers and the Claude Code parts

| When | What runs | Mechanism |
|---|---|---|
| **Every commit** | Deterministic kinds, limited to the staged docs and the staged code they cite. Under 2 seconds. Prints new `broken` findings and exits 0 (whether it can ever block is X3). | `harness/hooks/pre-commit`, the git hook that already runs `check.mjs`, also calls `node harness/bin/xcheck.mjs --staged`. It works the same for Codex and for humans. A Claude Code hook isn't needed, because the git hook already covers agents. |
| **Merge to the default branch** | The same deterministic pass over the whole repo | GitHub Actions, only when Build's GitHub Actions card is on. Botracer has no `.github/`, so not here. |
| **Scheduled (default weekly, Monday morning)** | Everything: deterministic over the whole repo, `describes` and `promise` within budget, `xmirror` for connected pairs. It writes the cursor and the queue and opens the proposal branch. | A **Claude Code routine** (`/schedule`, a cloud agent on cron) for repos on GitHub. A **local scheduled task** (desktop app) for repos that aren't, like Botracer today. Both run the same playbook. |
| **By hand** | Any of the above | A **`/xcheck` skill** (`harness/playbooks/xcheck.md` plus the Claude Code command), in the same shape as `/pm` and `/lesson`. |

The model kinds run in an **`xcheck` subagent** with read-only tools (Read, Grep, Glob, `git
diff`). It returns findings as JSON, and the script, not the agent, writes them to the queue. That
keeps "agents draft, never confirm" true.

## 6. Placement: Core, and what lights up in Watch

| | Core (floor, can't be unticked) | Watch (through the connector layer) |
|---|---|---|
| Kinds | `path`, `link`, `symbol`, `id`, `agree`, `count`, `describes`, `promise` | `xmirror` |
| Needs | git and the repo only | two connected systems |
| Parts | `xcheck.mjs`, `mirrors.json`, cursor and queue, the playbook and skill, the pre-commit line | one `xmirror` entry per connected pair, using Core's `wiring` |
| Map | a new Core part on the learn phase, next to `status` | a capability of Watch on the run phase. Its findings come back as backlog items, the same way Triage's do. |

**The connector contract for X-check.** It's read-only. X-check never writes to Linear, GitHub
or Drive.

Each connector that wants to take part provides three calls:
- **`list(kind, since)`** returns records `{ id, title, state, url, updated, links[] }`.
- **`get(id)`** returns one record with its body.
- **`states`** gives the connector's own states, mapped to `open | in-progress | done | dropped`.

An `xmirror` adds:
- the **join key**, which says how a record on one side finds its partner;
- the **compare rules**.

```json
{
  "id": "linear-vs-github",
  "kind": "xmirror",
  "a": { "connector": "linear", "kind": "issue" },
  "b": { "connector": "github", "kind": ["issue", "pr"] },
  "truth": "b",
  "join": ["b.title contains a.id", "b.branch contains a.id", "a.links contains b.url"],
  "compare": [
    "a.state == done  ⇒ b is closed or merged",
    "b merged        ⇒ a.state in (in-progress, done)",
    "a.state == dropped ⇒ no open b"
  ],
  "orphans": "report a with state in-progress and no b older than 7 days"
}
```

```json
{
  "id": "spec-vs-repo",
  "kind": "xmirror",
  "a": { "connector": "drive", "kind": "doc", "ids": ["<doc id>"] },
  "b": { "repo": ["docs/MODULES.md"] },
  "truth": "a",
  "join": ["a heading == b heading"],
  "compare": [
    "ids (decision, N-, module) named in a exist in b",
    "a.updated > cursor ⇒ describes(a section, b section)"
  ]
}
```

- **Linear and GitHub:**
  - The join uses the Linear id in the PR title, the branch name or Linear's attachment link.
  - The truth is GitHub, because merged code is what happened.
  - Findings look like these:
    - "KIM-42 is Done but its PR #17 is open."
    - "PR #19 is merged but KIM-44 is still Todo."
    - "KIM-50 has been In Progress for 9 days with no branch."
  - The proposal is the state change or the comment to post, written as a draft. Posting it is
    the owner's action.
- **Drive and the repo:**
  - The join is by heading.
  - The truth is the Drive spec (the owner says which, per mirror).
  - Only sections whose Drive `modifiedTime` is newer than the cursor go to the model.
- **When a connector is down,** the `xmirror` reports one `note` ("couldn't read Linear"), not a
  finding per record. Alerts on a broken connection are the Core wiring's health check, not
  X-check's.

## 7. Q7: who owns a finding, and is it a module?

**Who owns a finding.** My recommendation is **the queue, with a suggested owner.**
- Every finding lands in `findings.jsonl` and shows on the dashboard.
- Each one carries the last committer of the doc section (from `git blame`) as the *suggested*
  owner, not the assigned one.
- At the weekly run, open `broken` findings older than one run become a single backlog item,
  "Drift: n findings", for PM to place.

Why this way:
- Assigning to the last editor sounds fair, but in an agent-built repo the last editor is often
  an agent session that no longer exists.
- A queue that nobody reads is worse, so findings ride the backlog, which someone already reads.

**Module or shared capability.** My recommendation is **a shared capability, not a tile**:
- The Core half is part of the floor. The harness has to keep its own instructions true, the
  same reason the status ledger is Core.
- The Watch half isn't a card. Each `xmirror` lights up when its two connectors are both
  connected. The owner can switch a pair off, and that's recorded in `choices.json` like any
  other untick.

Why: a tile that only makes sense once other things exist is an odd thing to tick, and the owner
already decides by connecting the systems.

Both are **Kimmo's call** (X1 and X2).

## 8. The first crawl slice

The slice is small enough to try in one sitting, and it's code, so it goes in Sprint 2 or later
(Q7 answered 2026-11-12).

1. **`harness/bin/xcheck.mjs`**, deterministic kinds `path`, `link` and `symbol` only, with
   polarity:
   - `--repo <dir>` to point it at another checkout **read-only**;
   - `--mirrors <file>`;
   - `--json`.
   - It's a report, not a gate, and exits 0 like `status.mjs`.
2. **Two mirror files:**
   - `harness/mirrors.json` for Botracer itself (`AGENTS.md` and the runbook against
     `harness/bin`);
   - `sim/fixtures/xcheck-wfd/mirrors.json` for Workflow Designer's `AGENTS.md` against
     `index.html`, with the one `ignore` (`ensureXDemo()`).
3. **The test, as a draft for Kimmo to confirm.** Answer keys are his.
   - Draft expectations at WFD `b96bcb4`:
     - **34 `broken` link findings** (the `](decisions/…)` links), each with a mechanical diff;
     - **0 findings** on the 155 functions and 41 ids;
     - 10 claims read as *gone*;
     - under 2 seconds.
   - A second case changes the fixture: rename one live function in a copy of `index.html` and
     expect exactly one `broken` `symbol` finding, with the rename in the proposal.
4. **Not in the crawl slice:** the cursor and queue, `agree`, `count`, the model kinds,
   connectors, the routine and the pre-commit line. That's the walk step:
   1. queue and cursor, plus `agree` on STATUS, todo and the backlog;
   2. the pre-commit line and the routine;
   3. `describes`.
   The run step is the first `xmirror`, once a connector exists.

What the slice proves:
- polarity holds on a real, very large doc;
- the one real catch, the link base, is found and comes with its fix;
- `mirrors.json` is enough to describe a repo that Botracer didn't install.

## Decisions for Kimmo

| # | Question | State |
|---|---|---|
| X1 | Who owns a finding? | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: The queue, with the last editor shown as a suggested owner. Open `broken` findings become one weekly backlog item. |
| X2 | Its own tile, or a capability Core and Watch share? | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: Shared: the Core half is floor, and each Watch `xmirror` lights up per connected pair. |
| X3 | Can the commit pass ever block? | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: Not in crawl or walk. Once the false-positive rate on its own fixtures is 0 for a sprint, consider blocking only `broken` `path` and `link` in `AGENTS.md` and `CLAUDE.md`. Those are what agents act on. |
| X4 | Model budget for `describes` | **Decided 2026-11-12** (Kimmo, "Yes, accept all"), as recommended: Weekly, at most 10 sections, cheap model. Raise it only if findings are useful. |
| X5 | The 34 broken links in Workflow Designer's `AGENTS.md` | **Replaced 2026-11-12** by `docs/ONE-REPO.md` R7 (Kimmo): once the repos are one, we fix the 34 links ourselves right after the merge. |
