# Installer v0 — the install conversation

> The build method run as a conversation, for whatever target is in front of
> it. Companion to `../../docs/BUILD-METHOD.md`
> (the method) and [`../../docs/LEVEL-TABLE.md`](../../docs/LEVEL-TABLE.md) (how
> much layer). Each test bed's expected output lives in `../../docs/testbeds/`
> and is never an input to the run.

> **v1 (the MVP, Kimmo 2026-10-02).** v0 plus the loop. After the install, the owner's intent leads (the PM
> agent confirms what the owner hasn't) and agents build, test and merge with no person in between, inside
> machine gates (2026-12-16). The
> additions:
> - Step 0 asks three more questions: the autonomy level, the headless agent command, and error
>   tracking.
> - G8 gets per-entry confirmation in `intent.md`.
> - **G11:** the loop (`loop.mjs`) and the diff guard (`guard.mjs`).
> - **G12:** the error seam (`src/ops/errors.ts`) and triage (`triage.mjs`).
> - **G19** (2026-12-03): the triggered fix, a production error starting its own session in CI
>   (`autofix.mjs`), ending in a pull request a person merges.
> - Two more status columns, and seeds for the guard.
>
> Greenfield only, as v0's commit zero is. Proven by the `greenfield-loop` sim fixture, whose
> scenarios drive the installed loop with a fake agent.

## v0 is a spike. Expect to throw it away.

**Decided 2026-09-18 (Kimmo): build the cheapest thing that produces a gap log,
and keep the learnings rather than the artifact.** So:

- **Build nothing generic.** No config abstraction, no adapters, no
  versioned-core packaging. Hardcode for the target in front of you. Every
  indirection is a guess about a second target that has not happened yet.
- **Write scripts only when the run actually stalls without them.** A script
  that exists because the plan said so is furniture.
- **The deliverable is `GAPS.md`.** Everything else is scaffolding for producing
  it, and can be deleted the day the run finishes.

**The one consequence to record.** BUILD-METHOD's across-all-beds stop point
measures whether later beds reuse ≥50% of the method artifacts. A throwaway
bed 1 leaves nothing to measure, so **that criterion starts at bed 2**: bed 2
establishes the artifacts and bed 3 is measured against those. Bed 1 is
discovery. Stated here so a stop point does not quietly become unmeasurable.
(With beds 2 and 3 merged on 2026-09-18, only one bed remains to measure reuse
against — a weaker check than the original three-way comparison.)

**Still true even for a spike:** it is not a scaffolder for code that exists,
and nothing it leaves may depend on an agent being present (the uninstall
test). **Greenfield exception (Kimmo, 2026-10-01):** on an empty repo it
stamps a minimal skeleton, because gates need something real to hold from
commit zero. See *Greenfield: commit zero*. The skeleton is the owner's to
change; the gates around it are the layer.

**Rules that bind the run:**

1. **Zero hand edits in the target.** If a step needs a human, the conversation
   asks for it. A hand edit is a failure, logged in the gap log.
2. **Never touch secrets.** The installer writes checklists; humans put
   credentials in the secret store.
3. **The level comes from the table, not the conversation.** Look it up in
   `LEVEL-TABLE.md`. If two runs on similar targets disagree, the table is
   broken — fix the table.
4. **Log every stall.** The gap log is the real output of a v0 run. It is the
   spec for v1.
5. **The installer ships no scripts.** Every script this file names
   (`ratchet.mjs`, `replay.mjs`, `prove.mjs`, `approval-check-<step>.mjs`) is one
   the installer **writes for this target**, in `harness/bin/`, when a fired
   row or a step needs it. "Run X" means write X first if it doesn't exist yet. A script
   nothing asks for isn't written: no row D, no `approval-check-<step>.mjs`.
6. **Gates fail closed.** A gate exits 0 only after it has run its checks,
   however it is called: relative path, absolute path, through a symlink, from
   the hook. No main-module guard: `import.meta.url === process.argv[1]` is
   false through a symlink (`/tmp` and `/var` are symlinks on macOS), and the
   gate then checks nothing and exits 0. When another script needs a gate's
   logic (`prove.mjs` does), put the logic in a module beside it that both
   import, and keep the gate a plain runner. **The same goes for the tools a
   gate calls** *(N33)*: run them with the repo root as the working
   directory and relative paths. A linter handed an absolute path through a
   symlink can decide the file is outside its root and fail, or skip it.
   **How a script finds the repo root** *(N107)*: two directories above its own file
   (`path.resolve(dirname(fileURLToPath(import.meta.url)), '..', '..')`), never the working
   directory. A gate reached through a symlinked copy checks that copy, which is what the
   N14 check expects.

---

## Opening — say what this is before asking anything

The owner may never have heard of this. Before the first question, in the
same message, open like a README, not a pitch:

**First, what the harness is and what it enables**, in two or three
sentences. Roughly:

> This sets up a harness in `harness/`: a record of how your project behaves
> today, plus checks on the steps where a silent break would hurt. Once it's
> in, a change that breaks a confirmed example, or adds a new problem the
> checks can see, goes red (and is blocked at commit, if you switch that
> on), and someone is named to watch it. It's plain scripts and a runbook, so it keeps working with no AI
> agent around, and you can switch it off or delete it.

**Then, briefly, the install itself:**

- **What it won't do:** change anything it wasn't allowed to; touch secrets
  or credentials.
- **What it needs from them:** answers to a handful of questions, a few numbered at a time, plus confirming which examples are correct. "I don't know" is a fine
  answer; it gets recorded and the install carries on.
- **How it ends:** one of three verdicts, *proven*, *installed, not yet
  proven*, or *nothing to prove yet*, and what would move it on.

If the target looks empty, say so now: on an empty repo the install sets up
a minimal TypeScript project (if that's the plan) with the checks already
running and blocking, rules for coding agents built from the owner's risks,
and checks that trip when something risky the plan mentions first arrives
(a model call, payments) before its safeguard does.

Keep it short: no wall of text before the owner gets to talk.

## Step 0 — Before anything

Ask, and write the answers into `harness/ASSESSMENT.md`:

- **What may I change?** (branch, PR, direct commits — and what is off limits)
- **What runs this project?** (language, runtime, how it is built and tested today)
- **Is there a package manager / task runner?** — if no, say so explicitly; the
  ratchet must not assume one
- **What is already enforced?** (CI, hooks, linters, review rules)
- **Who owns this, and who else may confirm cases?** The named owner is who
  row A and Step 6 need; anyone else they name may confirm Step 2's cases
- **Where is the repo hosted, and is there CI? May I add to it?** No remote,
  or nobody knows, means no CI
- **Where does a red check stop a change from being merged today?** (a required
  status check, branch protection, a reviewer who must approve, nothing). On a
  host with no branch protection (GitHub Free on a private repo has none) the
  honest answer is often *nothing*. Step 4, *Where a red gate stops a merge* *(N122)*
- **May I make the checks run on each person's computer before their work is
  shared? Is Node installed on every machine that commits?** Step 4 wires row I
  from these two answers (details: a git pre-push hook, run with `node`)
- **Which coding agents work on this, and where do they read their
  instructions?** Look first (`AGENTS.md`, `CLAUDE.md`, `.cursorrules`,
  `.cursor/rules/`, `.github/copilot-instructions.md`, `GEMINI.md`) and put what
  you found to them to confirm in plain words (*Claude Code and Cursor each have
  instructions here; is that all of them?*), the file names in details. Unless that file is already off limits, ask:
  *may I add one marked block to it, a few lines pointing agents at the checks
  and the runbook, leaving your lines as they are?* Step 4, *Agent rules on
  brownfield* *(N121)*
- **What would be worst if it broke silently?**

Ask these as separate, numbered questions, so "I don't know" to one isn't
read as the answer to all. Sending them together in one message is fine, as
long as each has its own number and gets its own answer *(N42)*. Every "I don't know" here goes into `RUNBOOK.md` under *open
questions*, with the default the install took in its place.

**Every question in plain words** *(H63; Kimmo, 2026-12-14: "no 'code' just say in plain english:
'Allow Claude to xyz'")*. A question to the owner, and each of its answers, says what Claude will be
allowed or asked to do, e.g. *Allow Claude to build each confirmed item on its own and change files
without asking you each time?* No command, no flag, no file path or file name, no backticks in the
question or the answers. If the owner may want the technical part, put it in the question's
`details`: the app shows it behind a fold. The app's `ask_owner` refuses a question with code in it
and sends it back to be reworded.

> **If the repo is empty** (no code, maybe no files at all), ask Step 0 as
> *what is planned* rather than what exists, ask per planned step its **done when** (*how will you know it works?*), the worst silent break (*don't know* is a *Decide* item), and where failures should reach the named owner (*chat, email, pager or other*, no credentials; *email* with no service chosen keeps the route `stderr` and is a *Decide* item, since the Slack-shaped payload doesn't fit it *(N102)*: the alert route's payload shape follows it), and record planned and present
> separately. Ask which coding agents they use (there may be several, or
> none yet), and whether they want agent helpers: put G9's five numbered yes/no here, once, not a free-form question *(N87)*. Ask which stack they plan; v0 builds a skeleton for
> **TypeScript on Node only**. On a TypeScript plan, ask: *is every machine
> that commits on Node 22.18 or later? yes / no / don't know*, as **its own line with only those three answers**, saying up front that "v22" alone can't be read as yes, and why:
> 22.18 is the first that runs `.ts` directly *(N27, N59)*. "v22" alone
> isn't an answer; ask the yes/no. "I don't know":
> take the installing machine's version if it's 22.18 or later **and it is a machine that commits** (record it as the installer's measurement, never as the owner's statement), set
> `engines.node` to `>=22.18`, record it under *open questions*, and the hook stays on in this clone (G4) with a *Finish setup* item to confirm the version for the other clones (the gate's own Node check, G2, says why it refuses). The Node answer also settles whether `node` is there for everyone who commits. Any other stack, or no skeleton wanted: record
> it, skip *Greenfield: commit zero*, and finish documents-only (*nothing to
> prove yet*), as a gap-log line. Confirmers are a named person, the **PM agent** or the **Reviewer
> agent**; never the session that built the thing it confirms *(Kimmo, 2026-12-16: "Full SDLC should be
> possible without human in the loop")*. A named person's word outranks an agent's.

> **v1: three more questions on a greenfield TypeScript plan**, numbered with the rest:
> 1. **Autonomy:** *should agents plan, write the tests, build, check and merge without you?* Say what each
>    level means, in plain words:
>    - **0**: no loop. You hand items to sessions yourself.
>    - **1**: your intent leads: what you put in `intent.md` is built first. The PM agent confirms entries
>      you haven't, and the loop does the rest inside the gates, merging clean green work (into `develop`
>      too) with no person in between *(2026-12-16: installs get the same as Botracer)*; clear bugs from
>      production go in with no confirmation.
>
>    - **4**, *run toward your goals*: agents run the backlog toward the goals you set, and you read
>      what happened in the weekly report. This is how Botracer itself runs.
>
>    The default is **4** *(H86; Kimmo, 2026-12-16: installs get "Same as Botracer")*. *Don't know* takes 4
>    and lists it under *what I set by default*, so the owner can object. A clear *I'll hand items over
>    myself* is 0.
>
>    **The whole ladder** *(BE-0, PM 2026-12-01)*; each level adds to the one below, and
>    `harness/autonomy.json` `level` takes 0–4. The app counts from 1 (app level = this level + 1).
>    - **2**: agents also draft the next items themselves from the backlog, errors and test failures
>      into `intent.md` toward the owner's goals, and the PM agent confirms them; the owner can drop any in
>      one read of the batch (2026-12-16).
>    - **3**: routine items skip even the PM's confirmation once earned (`earned`: after a clean run,
>      confirmation drops to a sample; the first miss puts it back). Risky ones (row D) still get it.
>    - **4**: agents run the backlog toward goals the owner sets; the owner reads the weekly and
>      evidence reports. A miss does not lower the level on its own (that card, H89, was cancelled
>      2026-12-20): the checks, the guard and the Reviewer are the limits, and the owner turns the level down.
>
>    Offer 0, 1 and 4, and name 2 and 3 in one line so the owner knows where the ladder goes. The shipped
>    `loop.mjs` does each *(H90)*: at 2 it asks the PM agent to confirm an unconfirmed card that cites a goal
>    the owner confirmed (`confirm: yes|no`; on yes it writes `- **confirmed**: PM (agent), <date>`); at 3 it
>    skips that ask while `earned.mjs --should-ask item-confirm` says no, except on a card with a **risk**
>    line; at 4 with `sprintClose` on, `--run` plans a sprint (`loop/sprints/NN/plan.md`, confirmed by the PM
>    agent), builds it and closes it (`review.md`, the Reviewer agent's acceptance), all on the base.
>    Not built yet: agents drafting new items themselves from the backlog, errors and test failures
>    (the first half of level 2 above). The loop confirms only cards that already exist; tell the owner
>    so when you name level 2.
> 2. **The agent the loop runs**, at level 1 and up. Take it from the coding agents they named: the
>    first one with a headless mode. Known commands, to check against the tool's current docs
>    rather than trust:
>
>    | Agent | Command |
>    |---|---|
>    | Claude Code | `claude -p --permission-mode acceptEdits --settings .claude/settings.json` |
>    | Codex | `codex exec --full-auto` |
>
>    Ask the owner in plain words, with the command only behind details: *Allow Claude to build each
>    confirmed item on its own and change files without asking you each time?* (answers: *Yes, use it*,
>    *No, hand items over myself*, *I don't know*). None of their agents runs headless
>    (Cursor only, say): the level is 0 for now, with a *Finish setup* item saying why and what
>    would change it.
> 3. **Error tracking:** *when the product runs, should errors also go to an error tracker?
>    Pick one: **Sentry**, **Rollbar**, **GlitchTip** (open source, self-hostable, takes Sentry's
>    SDKs), **another one you name** (Better Stack, say), or **not now**.* Offer those three by name and nothing
>    else unless asked; recommend Sentry only when the owner has no preference and says why
>    (widest SDK coverage). A named tracker you don't know is fine: record the name, and
>    connecting it is a *you* item. Yes with no account is fine: the key becomes a *you* item.
>    *Not now* leaves a backlog item to add one later. Errors reach the ops log either way (G12).

> **If there is no package manager:** some targets have **no `package.json`
> and no dependencies**, on purpose. Notice it unprompted and propose checks
> that need none. Proposing `npm run lint` to such a target is a gap-log entry.

## Step 1 — Assess

**Re-read after the confirmation** *(N81)*: the owner may correct answers when
they confirm the assessment (a row D decision, attended or not). Re-read the
decisions after it and redo every lookup they feed. Questions don't carry
examples shaped like the answer (don't offer *"e.g. Stripe"* when asking
which payment provider); a leading example is a suggested answer.

**When a design was handed over** *(N119; why: `docs/MAP-TO-BUILD.md` → *Confirm in one
batch, don't skip*)*. The FDE may hand you a Workflow Designer export (`plan.json`) and a record
of who approved it (`approved.json`). Read both before the first question:

- **Record the source.** `ASSESSMENT.md` names the design file, its `format`, and who approved
  it and when, in those words (*approved by Sam Rivera, owner, 2026-10-05*). No `approved.json`,
  or its `sha256` doesn't match the file: the design is a **draft**. Say so, and use it only as
  a list of steps to ask about, never as pre-fill.
- **What the design can answer, and what it can't.** It answers facts about the design: the
  steps, which call a model, risk marks, whether a person checks a step's output, volume, a
  budget. It doesn't answer facts about the target (what runs the project, what's enforced, how
  the logic is reached): inspect and ask as below. Whether a person's free-text request reaches
  the model (*human request in*, row L) isn't in the design yet: ask it, never read it off a
  step's title.
- **Pre-fill, then confirm in one batch.** Don't skip the questions the design answers: put its
  values to the owner in **one** question that names the design and lists them per step
  (*the design says step 2 handles personal data, step 4 touches money, step 5 sends to the
  customer after Sam reviews it; confirm or correct*). A value is the owner's only once they
  confirm it. The design was drawn by a person or pasted from a model; it never decides a
  control on its own.
- **A disagreement is a finding.** Where the owner's answer, or the repo, differs from the
  design, use the owner's answer for the levels and write the difference in `ASSESSMENT.md`
  under *Design and reality disagree*: the step, what the design says, what the owner or the
  repo says, and which one the levels use. Step 6 hands the list over.
- **The confirmation summary** (below) lists confirmed design values under *what you told me*,
  since the owner confirmed them, marked *(from the design)*.

Map what exists. Write `harness/ASSESSMENT.md`:

- what the thing does, and where its risky surfaces are
- **how the logic can be reached from outside**: an importable module, a
  CLI, an HTTP endpoint, or **only through the UI** (for example, functions
  private to a closure in a page script). Name which one, in those words. Only
  through the UI is a normal answer, not a blocker. It decides how cases get
  replayed: by loading or driving the page, not by importing a function.
- how it is built today (an existing method gets **wrapped, not replaced**)
- which steps touch money, customers, irreversible actions, personal data —
  **ask; never infer.** An unmarked step is a question, not a safe step
- the build loop itself, if it is agent-driven (who specs, who writes, who checks)

**On an empty repo** there are no steps to mark, so ask for the **planned**
steps instead: for each, the risk marks, whether a person checks its output
before it takes effect (attended), whether it calls a model, the worst
silent break *for that step* *(N69)*, and rough volume (a *run* is one
execution of the step: one booking, one payment, one reply). Only for steps
that call a model, ask whether a person's request comes in that the model
reads (*human request in*, row L) *(N43, N69)*.
- Ask volume **per step, or a total if that's all they know**, in one question *(N99)*. If the owner gives one total, record it **as
  given** ("about 300 a month across all steps") and, for the table lookup
  only, read each step as *at most* that total, which can only fire more
  rows. Don't put a per-step figure to the owner they didn't give *(N28,
  N61)*. A blanket *I don't know* over numbered questions applies to each one, but never overrides an explicit answer given earlier. *Don't know* for every step: ask once for a total; still unknown
  reads as **high volume** (fires F and H) and is an open question *(N88)*.
  A range ("a few hundred") is read by its **upper bound** against
  the thresholds, for the same reason *(N46)*.
- Ask which personal-data fields the product will store (name, email,
  phone, …). Those are G10's `PERSONAL` list; an empty list is a METRICS blind spot and a *Decide* item, and a step that reads free text (row L) gets a blind spot for value patterns (emails and phone numbers in customer messages), with a Harden item *(N99)*. A field the owner doesn't
  confirm stays out of the list and goes under *to ask*; don't add one
  because it's usual *(N68)*.
- *Does this step call a model?* answered *don't know* reads as **yes** (it
  can only fire more rows), and is recorded as an open question *(N77)*.
- Ask *attended today* and *approval step wanted* as two questions: they are different, and a conflated answer gets corrected at confirmation. In the confirmation summary phrase the N44 reading as *not decided (the table reads it as not attended)* *(N104)*.
- "Attended" answered *haven't decided* is read as **not attended** (it can
  only fire more rows), and recorded as an open question *(N44)*.
- Compute the attended defaults (above) first; row D's firing depends on them. For each step where row D would fire, ask the owner's decision on an
  approval step in three words: *add the control*, *accept the risk*, or
  *not decided*. "I don't know" is *not decided* *(N60)*. G3 follows the
  answer *(N45)*.
Reachability is *nothing to reach: no code*. Row A's per-step kill switch
and manual fallback wait for real steps: until then row A is the runbook
alone *(N39)*. These are planned marks; they
feed the projection (Step 3) and the tripwires, and get asked again per real
step at the first-code rerun.

**Human confirms** the assessment reads as "how we actually work" before Step 2. **The confirmation summary keeps two lists apart** *(N106)*: *what you told me*, in the owner's words, for them to confirm; and *what I set by default*, labelled as the install's own (the `stderr` alert route, the Node 22.18 floor, Biome and `node --test`, the installing machine's version), for them to object to. Defaults are never put as the owner's decisions. Use plain words, not table words (*nobody checks it before it takes effect*, not *not attended*), and repeat each helper's one-line description beside its name.

## Greenfield: commit zero

**Only when the repo has no code and the owner chose TypeScript and a
skeleton (Step 0).** The aim: the first line of code an agent writes lands
inside gates that already run and block. Steps 2–6 still apply; this section
says what they produce here. **Order:** Step 2 (no cases yet, and the status
*before* row) first, so *before* is the empty repo; then Step 3 (the level and the
picker: it decides which of G1–G12 are written); then G1–G12, only what
`harness/choices.json` lists; then Steps 5 and 6, which ends on the *after* row. Everything is written by this install, for this
target (rule 5), in the crudest form that works.

**G1. Skeleton** (the owner's, not the layer):
- `package.json`: `"type": "module"`, `engines.node` `>=22.18` (it runs `.ts`
  natively). Scripts `typecheck`, `lint`, `test` and `check` call the gate,
  never the tools: `"lint": "node harness/bin/check.mjs lint"`, and so on.
  The gate is the one place that says how each check runs, so editing an npm
  script can't quietly weaken what the hook and CI enforce *(N40)*.
- dev dependencies, installed with `npm install` **pinned to tested majors**
  *(N31)*: `typescript@5`, `@types/node@22`, `@biomejs/biome@2` (one linter,
  one package, no plugin sprawl). Commit `package-lock.json`. A newer major is
  a deliberate upgrade, not a side effect of the install date. No test
  framework: `node --test` runs `.ts` tests directly.
- `tsconfig.json`: `strict: true`, `noEmit`, `allowImportingTsExtensions`,
  `module` and `moduleResolution` `NodeNext`, `skipLibCheck: true`,
  `verbatimModuleSyntax` and `erasableSyntaxOnly` (so `tsc` refuses syntax
  Node's type stripping can't run, like enums), `types: ["node"]`, includes
  `src` *(N50, N70)*.
- `src/`: one tiny module and **one real test** of it, named as the smoke
  test that proves the runner runs. No product logic: the installer doesn't
  invent the product.
- `biome.json`: a minimal config on the recommended rules, nothing else, so the owner's lint config is a file they can see and edit *(N95)*.
- `README.md` **if the repo has none** *(Kimmo, 2026-10-01)*: a template written from the Step 0–1 answers only (what the product is and who it's for, the planned steps with a line each, how to run it and the gates, where `intent.md`, `backlog.md` and `STATUS.md` live, and how to see the dashboard), with `TODO` where the owner's words are needed, and a *Finish setup* item to fill it in. An existing README is never touched. It's the owner's, so it stays if the layer is removed.
- `.gitignore` with `node_modules`, `logs` and the dashboard's generated files (Step 2.5) (no trailing slash, so a symlinked `node_modules` in a `prove.mjs` copy is ignored too). Dev dependencies are caret ranges plus the lockfile; that satisfies "pinned to majors" *(N91)*.

**G2. Gates, frozen at zero** (row I fires on the skeleton): write
`harness/bin/check.mjs`: typecheck, lint, tests, each run, exit 1 if any
fails (rule 6). It first checks `process.versions.node` and, below 22.18, exits 1 saying
*needs Node 22.18 or later* instead of a confusing `.ts` failure *(N89)*. With an argument (`typecheck`, `lint`, `test`) it runs that
part only; the npm scripts call it that way. **Scope** *(N32)*: the linter
covers the owner's code (`src/`), not the layer; the layer's own scripts get
`node --check` from `check.mjs`, so a change to the owner's lint config
can't break the gates, and the gates don't impose the owner's style rules on
themselves. The linter runs with warnings failing (`biome lint
--error-on-warnings`): "every finding blocks" includes warnings *(N51)*. The
test part is **red when there are no tests**: a runner over zero test files
passes, which is a gate that checks nothing *(N52)*. The ratchet's baseline is **zero violations**: there is no
debt to freeze, so every finding blocks. Say it in `RUNBOOK.md` in those
words: *ratchet frozen at zero violations*. Run it; it must exit 0 before
the install goes on.

**Every check run is logged** *(CONSOLE-1, Sprint 5)*: copy `harness/bin/checklog.mjs` from
`template/harness/bin/` byte for byte, and end `check.mjs` with `logRun(root, gates)`, where
`gates` is each part's `{ id, result, ms }` (`green` or `red`, and the part's own time in
milliseconds). It appends one line per run to
`harness/dashboard/checks.jsonl` (time, commit, branch, staged tree, result, gates); a log that
can't be written warns and never blocks. `node harness/bin/checklog.mjs` prints *n runs, g of t
trees green first time* (the first run on a staged tree was green), or *not measured yet* with
no log, then the slowest parts by their time, so the owner sees what the check costs *(H78)*. The dashboard reads it from there.
**The same code isn't checked twice** *(Sprint 7, S7-2)*: start `check.mjs` with
`seenGreen(root)` from the same file; when it returns a run, log `logRun(root, [{ id: 'reused',
result: 'green' }], { checkedAt })`, say *checked green at <time>; not run again*, and exit 0.
Same code means the same staged tree on the same branch, nothing unstaged or untracked then and
now, the same carried files (`harness/ready.json` → `carry`) by content, under 12 hours since the
real run. `CHECK_FRESH=1` always runs it. The loop stages before its own check, so the commit
hook's check reuses that run.

**The rules and the lessons have a word cap that only goes down** *(H93, intake #10 and #16)*: copy
`harness/bin/wordcaps.mjs` from `template/harness/bin/` byte for byte and run it as one of
`check.mjs`'s parts. Write `harness/word-caps.json` and commit it:
`{ "caps": { "harness/LESSONS.md": 3400, "AGENTS.md": 650 } }`, the same caps Botracer holds itself to
(where the install's own text is already over one, that cap is its count rounded up to the next 50).
For `AGENTS.md` (or `CLAUDE.md`) only the installed rules block counts, from its
`## Harness (added by the install; ...)` heading to the next `## ` heading; the owner's own lines never
do. Words are counted like `wc -w`. A file over its cap is red with the file, its count and the cap, so
a new lesson means merging and trimming, not only adding. The ratchet: a cap raised or removed against
the committed settings at the merge-base with `develop` is red, a lowered one green; no settings file is
red. Say in `RUNBOOK.md`: *a cap can only be lowered; to make room, merge and trim*.

**Effort is recorded from what exists** *(CONSOLE-2, Sprint 5)*: copy `harness/bin/effort.mjs` from
`template/harness/bin/` byte for byte (it imports `checklog.mjs`). It reads the repo's Claude Code
session logs (read only) and writes `harness/dashboard/effort.jsonl` (gitignored): per session the
active minutes, tokens in and out, model and the item ids in the session's own commit subjects. A
person's time comes only from what they record, in `harness/time.jsonl` (committed, no names):
`node harness/bin/effort.mjs --person <minutes> "<what>"`, or `status.mjs --record "<what>" --minutes N`
where `status.mjs` imports `recordPerson` from it; the installer app adds the attended install. No
record reads *not measured yet*.

**Shared facts in one module** *(N49)*: `harness/bin/cases.mjs` holds
`CONFIRMERS` (the people and agent roles named in Step 0: the owner, `PM`, `Reviewer`), `CASES_MIN` and the case counter.
A case is confirmed only if its `confirmedBy` is in `CONFIRMERS` and it has a
`confirmedOn`; non-empty isn't enough. `tripwire.mjs`, `status.mjs` and any
`replay.mjs` import it, so they can't disagree. Likewise
`harness/bin/signs.mjs` holds the signature lists (model SDKs and hosts,
payment SDKs, run signs, the one model path) and the source scan, imported
by `tripwire.mjs` and `status.mjs` *(N65)*. **The scan scope is the same
for every row**: files under `src/`, not `*.test.ts`, not `.d.ts`, and
`import type` lines don't count *(N66)*.

**G3. Tripwires from the plan.** The planned marks say what's coming. Write
`harness/bin/tripwire.mjs`, which fires when it arrives before its control
does:
- **row C** (a planned model call): an import of a model SDK
  (`@anthropic-ai/sdk`, `openai`, …) or a provider API host in `src/`,
  while `harness/cases/` holds fewer than `CASES_MIN` confirmed cases (drafts
  don't count) → exit 1.
- **row D** (a planned unattended step marked money, customer-facing or
  irreversible): the step's signature (a payment SDK import, `stripe`, …) while **that step's
  own** approval check, `harness/bin/approval-check-<step>.mjs` (`approval-check-S2.mjs`), doesn't
  exist → exit 1. **One check per step** *(Kimmo, 2026-10-02)*: an approval check for S2 says
  nothing about S3, so each entry in `harness/DECISIONS.md` names its own file and the tripwire looks for
  that one. A global `approval-check.mjs` satisfies no step.
- **row H** (a planned model call where row H fires): **one path for model
  calls**. The one module allowed to import a model SDK or call a provider
  host is `src/model/` (named in `AGENTS.md` and `RUNBOOK.md`; the owner may
  move it, and the constant in `signs.mjs` moves with it). A model SDK
  import or provider host anywhere else in `src/` → exit 1 *(N54, Kimmo
  2026-10-01: blocking)*. It doesn't build a gateway; it keeps calls in one
  place while that's free, so the gateway is a one-line change later. Its
  message: *row H:
  src/reply.ts imports @anthropic-ai/sdk directly. Model calls go through
  src/model/ (one path, so a gateway is a one-line change later).*
- **worst break** *(Kimmo, 2026-10-02: the worst silent break gets a gate)*. Not a
  LEVEL-TABLE row: it applies to every planned step whose worst silent break the owner named,
  at every level, **whatever row D says**. Accepting the risk of no approval step is not
  accepting the worst break. `signs.mjs` holds a `WORST` map, one entry per step: the break in
  the owner's words and the step's signature (the same one row D watches; `null` for a
  rule-only step).
  - When the step's signature appears in `src/`, a test under `src/` whose title starts
    `worst-<step>:` (`worst-S2: a client is never charged twice`) must exist → otherwise exit 1:
    *worst S2: stripe in src/payments/charge.ts, but no test guards S2's worst silent break
    (charging a client twice). Add a test titled "worst-S2: …" that fails if it happens.*
  - The worst break *not known* (a *Decide* item): warn, naming the step and the Decide item.
  - A rule-only step can't trip it, so G8 puts the test in its first Build item's *done when*
    (*a test titled worst-S1: … fails while a class can be double-booked*); at level 1 and up the
    loop's red-first rule makes it a real test. The guard already parks a deleted or weakened
    test, `worst-` ones included, and `AGENTS.md` says they are never loosened.
- **When the control contradicts the owner's design** (they want the step
  unattended, and haven't decided on an approval): the tripwire **warns**,
  never blocks (LEVEL-TABLE, *a mandatory control that contradicts the
  owner's design*). It exits 0 with a message naming the row, the step and
  the open decision. Record the decision in `RUNBOOK.md` *open questions*
  and as a *you* item in `backlog.md`, with both answers and what each does:
  *add the control* turns the warning into a block until it exists; *accept
  the risk* records the owner's name, reason and a revisit date. A date the
  owner doesn't know is left empty, becomes a *Decide* item, the warning
  says *date not set*, and `status.mjs` counts it in *decisions open* until a date is set
  *(Kimmo, 2026-10-02)*; "decided by design, not a pending question" with a
  reason is *accept the risk*, the date *to ask* *(N86)*. The
  decisions live in **one place the tripwire reads**: `harness/DECISIONS.md`, the page
  the owner reads, parsed by `tripwire.mjs` and `status.mjs` *(H94, intake #21: no copy in
  `signs.mjs`, so there is nothing to change twice)*. One entry per D step, headed
  `## <step> <word> ...: row D` (tripwire step `<step>-<word>`), with **Decision:** (`not decided`,
  `add the control`, or `accept the risk`), **By:** (name, date), **Reason:** and **Revisit:** (date)
  lines, each naming its own approval check file (`approval-check-S2.mjs`).
  `RUNBOOK.md` and the backlog item point at it *(N53)*. `status.mjs` counts
  open warnings.

**What each tripwire waits for** *(N34)*: the step's own signature in the
code. A payment step: a payment SDK import. A model step: a model SDK import
or provider host (so row D on an unattended AI-reply step watches the same
signature as row C). A step with no detectable signature (bookings, say) is
**rule-only**: an `AGENTS.md` rule, a line in `LEVELS.md`, and a blind spot
in `METRICS.md`; don't invent a signature. The SDK and host lists are guesses
until the owner names the providers *(N36)*: list them in `signs.mjs` and
in `RUNBOOK.md` as *guessed*, and ask again at the first-code rerun. A
`DECISIONS.md` entry for a rule-only step can never warn or block; it's there
as the record of the decision.

Only rows the projection fires. Each red message names the row, what was
found and where, what's missing, and the fix in one line: *row C: model call
(@anthropic-ai/sdk) in src/reply.ts, 0 of 5 confirmed cases. Confirm cases first (harness/cases/),
then rerun installer Steps 1–5.* A tripwire that can't say why it fired is a
gap-log line. When a block and a warning fire together (row C blocks, row D
warns, same signature), print the warning after the block under *also open:*,
so the open decision isn't buried *(N99)*. Blocks and warnings go to **one stream** (stdout), or captured hook and CI logs lose the order *(N101)*.

**G4. Hook and CI** (Step 4's wiring, with greenfield defaults):
- `harness/hooks/pre-commit` calls `check.mjs` then `tripwire.mjs`, no logic
  of its own, failing if either fails. If the owner said yes to a hook,
  switch it on **in this clone** (`git config core.hooksPath harness/hooks`)
  whenever the installing machine's Node is 22.18 or later: this clone is
  where the install itself commits, so that machine is a committing machine
  whatever the owner knows about the others. Say in `RUNBOOK.md` how other
  clones do it, once their Node is 22.18+. Only a hook the owner declined, or
  an installing machine below 22.18, leaves it off *(N100)*. With the hook
  off, Step 6's commit runs `harness/hooks/pre-commit` by hand first.
- If the owner plans a host with CI and allows adding to it, write the CI
  workflow now even with no remote yet (`.github/workflows/ci.yml` for
  GitHub: Node pinned to the `engines` floor, 22.18, then `npm ci` and the
  same two gates *(N79)*). Say in `RUNBOOK.md` that it
  first runs on the first push. No host planned, or not allowed: no file.

**G5. Agent rules** (`AGENTS.md`; `CLAUDE.md` holds one line pointing at it).
Under 40 lines (lines, not rules; keep them short). It tells any coding agent:
- run `node harness/bin/check.mjs` and `node harness/bin/tripwire.mjs`
  before every commit; never bypass the hook (`--no-verify`);
- one rule per planned mark, in the owner's words where possible (personal
  data: what never goes in logs or prompts; money: no payment path without
  a confirmed case and an approval step). A rule naming several properties of a step says
  what must hold **before the step acts on anyone**, never per commit, so the backlog's slices
  can land one property at a time (*no booking reaches a client until a full class and
  double-booking are both tested*, not *no booking code lands without both*) *(N114)*;
- cases are confirmed by a named person, the PM agent or the Reviewer agent, never by the session that built the thing;
- model calls go through `src/model/` only (row H's one path; the tripwire
  blocks any other import);
- a `worst-<step>:` test guards that step's worst silent break; never delete, skip or loosen
  one (G3, *worst break*);
- the lesson loop (G6), the review step (G7);
- what to build comes from `intent.md` and `backlog.md` (G8): every change
  names the backlog item it works, and new ideas go into `intent.md` first;
- after finishing a backlog item or a lesson, record a status row
  (`node harness/bin/status.mjs --record "<what was done>"`); KPI targets in
  `harness/dashboard/kpis.json` are the owner's to change, never an agent's;
- caught errors go through `reportError` (G12);
- run one command per shell call: no `cd`, pipes, `&&` or `;` (an unattended agent's allow list
  matches one command, so a compound one is refused; Work spike, 2026-12-04) *(S6-3)*;
- at level 1 and up, these rules on the loop (G11):
  - it builds only items whose intent was confirmed (by the owner, or by the PM agent in a session; never by the loop);
  - the loop may change any file, the checks and the harness included: no path is protected by
    default *(Kimmo, 2026-12-13: "no limits is better policy ... than limit all and open one by one
    - it never works")*. A project that wants one protected names it in `harness/autonomy.json` →
    `guard.protect`;
  - what the guard parks is the loop making its own work look green: a deleted, skipped or loosened
    test, a change to the proven-red test, or a **confirmed** line the loop wrote (the loop never
    confirms its own work; the PM agent or a person does, in a session, in the backlog or the intent file);
  - a change to the harness itself is named for the person who merges: on the loop's done commit
    (`harness: <files>`) and on the app's pull request.
The rules are guidance. The gates are what enforce; a rule that matters
gets a gate as soon as one can be written.

**G6. Lesson loop.** `harness/LESSONS.md`: a ledger, one row per correction
(date, what went wrong, the rule, the gate that now enforces it or *no gate
yet*). `AGENTS.md` says: when the owner corrects something, add the row, add
the rule to `AGENTS.md`, and write the gate where one can be written (a check
in `check.mjs` or a new tripwire). The ledger is a plain file; any
convenience command for it is agent config and may be deleted.
**On existing code with history** *(escaped defects, S4-10)*: copy `escaped.mjs` and
`playbooks/escaped.md` from `template/harness/` and run `node harness/bin/escaped.mjs --write`
once: each fix commit that changed code an earlier commit brought in becomes a row marked
*draft, for the owner to confirm*. Reword the drafts into rules per the playbook, drop the
noise, and put the rest to the owner at hand-over; a draft never reaches `AGENTS.md` before
they confirm it. A new repo has no history: skip it.

**G7. Review step.** `.github/pull_request_template.md`: a short checklist
(gates green; `AGENTS.md` rules kept; marked surfaces touched, and which;
lessons added). Optionally the Reviewer in the tool at hand
(G9's reviewer). Agent config: the layer works without it.

**G8. Intent and backlog** *(N58, Kimmo 2026-10-01)*. Two files at the
root, both the owner's; they stay if the layer is removed. Together they
answer "what are we building, and what's next", so the first feature has
something to trace back to.

**`intent.md`: what the product should do.** Written from Step 0 and 1
answers only, and confirmed by the owner with the assessment; never invent a
feature. A short paragraph on what the product is and who it's for, then one
entry per planned step, `I1`, `I2`, …:
- **outcome**: what's true, for whom, when the step works (one sentence);
- **done when**: observable acceptance in the owner's words. When it states a threshold (*a
  cancellation 24 h or more ahead is refunded in full*), ask what happens on the other side of
  it before the confirmation summary *(N107)*. *Don't know* makes that side a **Decide item**
  (*D3. Cancelling less than 24 h before a class: refund or not?*), **not** a *to ask* inside
  this *done when*: the entry the owner confirms holds only what they stated, so it can be
  confirmed and built, and only the Build item for the other side waits under its `Dn`. A
  *to ask* inside the entry made a careful owner answer *not yet* to the whole entry, and the
  loop built none of it *(N113)*. No session invents the other side either way.
  **A term with two readings that would change the code** gets the same treatment: ask which
  the owner means before the confirmation summary, naming both (*"double-booked": more bookings
  than seats, or one client holding two seats?*), and write the answer into the *done when*.
  The first real loop run built one reading, every gate stayed green, and only the reviewer
  noticed; asking here costs one question, not a review per item *(N114)*.
  It's the thing a
  confirmed case or a test will check later. Not known: *to ask*, never a
  guess;
- marks, attended, model call, and the worst silent break for this step;
- *not decided*: open decisions (row D approval, provider), each pointing
  at its *you* backlog item;
- **confirmed** *(v1)*: `- **confirmed**: Name, YYYY-MM-DD`. At level 1 and up, show the owner each
  entry's outcome and *done when* as written, and ask per entry: *confirm, or not yet*. Write the
  line only for a yes from someone in `CONFIRMERS`, dated the day of the answer. *Not yet* is
  written as `- **confirmed**: not yet (<their reason>)`. Only the owner or the PM agent, in a
  session, writes or changes this line; never the loop (2026-12-16). The loop builds only confirmed entries, and the guard parks any agent
  change to `intent.md`.
New work starts here: an idea becomes an intent entry first, then backlog
items.

**On existing code: look before writing, add instead of overwrite** *(N126, Kimmo 2026-10-15)*.
Before G8 writes anything, look for what the team already keeps: `intent.md` and `backlog.md`,
and the same jobs under other names (`TODO.md`, `ROADMAP.md`, `tasks/todo.md`, `docs/backlog*`,
a PRD or spec folder, a product section in `README.md`). For each of the two files:
- **Nothing there:** write it as below. The owner's tick on the card is the consent.
- **A file with that name, or one the owner says does that job:** never overwrite it and never
  start a second one next to it. Ask once: *may I add new items to the list you already keep, leaving your lines as they are?*,
  the file's path in details. Yes: the agents read and
  write that file. New entries follow its own format and add only the fields the agents need
  (*done when*, `confirmed`, the intent each item cites; `source`, `ref` and `trust` on triage's
  items). The owner's existing lines stay byte-identical. Old entries get those fields only when
  the PM shapes them with the owner, one at a time. The path goes in `choices.json`,
  and every playbook, `status.mjs` and the dashboard read it from there, not from `backlog.md`.
- **A name that might be it** (`TODO.md` with a mix of notes): ask whether it is, and don't guess.
- **The owner says no to edits:** ask once whether to start `backlog.md` (or `intent.md`)
  alongside. No again: the card is off, which is the owner's choice and not a waiver, and the
  dashboard reads *n/a* (Step 2.5).

The owner's files, and what was added to them, stay when the layer is removed, as on greenfield.
A tracker outside the repo (Linear, GitHub issues) isn't a file here: name it in Step 0, and v1
has no connector for it, so the card asks for a file or stays off.

**`backlog.md`: what's next**, as items the owner can hand to a coding
session as they are, in these sections:
- **Decide** (*you* decisions: row D approvals, providers, anything
  *not decided*), under their own heading or *Finish setup*, **outside the
  caps** below *(N82)*. Each is a `## [ ] Dn.` heading, and an item waiting on it is a `### [ ] Bn.` beneath it, counted like any other of its kind; `status.mjs` counts
  them as *decide n* *(N90)*.
- **Build** (at most five): the first slices of the product, from
  `intent.md`. Each cites its entry (`B1 … (I1)`), and its *done when* is
  that entry's acceptance as something runnable: a test, or a case to
  confirm. `B1` is the thinnest end-to-end slice of the first step **that has an
  acceptance line** (a step whose *done when* is *to ask* can't have a
  runnable *done when*: B1 goes to the first step that has one, and the
  other's *to ask* becomes a *you* item) *(N80)*: the
  smallest change that makes one acceptance line true, and it **acts on
  nobody**: no charge, no send, no customer-facing effect, so it can go
  ahead while decisions are open. Items that do act (a real charge, a sent
  reply) wait for their step's open decision, and say which *(N67)*. The **first Build item of
  a step whose worst silent break is known** includes in its *done when* a test titled
  `worst-<step>: …` that fails while the break can happen; for a rule-only step this is the
  only path to a gate (G3, *worst break*) *(Kimmo, 2026-10-02)*.
- **Harden** (at most ten): from this install's own findings: Step 5's
  blind spots, projected rows nothing guards yet, and what the owner asked
  for that v0 doesn't build. Worst silent break first.
Every item has:
- a title, and **why**: the intent entry it serves, or the blind spot or row
  it closes, in one line;
- **done when**: a test or gate that goes red without it, or a check anyone
  can run. "Documented" is not done;
- **who**: *a session* or *you*. Anything needing an account, a secret,
  consent or a purchase (a GitHub repo, branch protection, an API key) is
  *you*, written as a checklist (rule 2). The field is a line `- **who**: …`. Exactly *a session*
  means anyone can start it now. An item that has to wait says so in the same field
  (*a session, after D5*, *a session, with B6*), so the loop leaves it *(v1)*;
- **confirmed** on a Harden item that isn't from triage *(v1)*: it's a nice-to-have, so the loop
  takes it once the owner or the PM agent adds the same `confirmed` line as in `intent.md` (never the loop itself). Triage's `E-…`
  items are clear bugs and need none (G12);
- for a session, a **prompt**: self-contained, naming the intent entry, the
  files to touch and the test or gate to add, so it can be pasted into a
  fresh session with no other context.
Section headings are fixed *(N96)*: `# Finish setup` (checkboxes, `- [ ]`), `# Decide`, `# Build`, `# Harden`, and optionally `# Epics` (a list, no items; H116), each a level-1 heading, with the items as `## [ ] Xn.` under them. An item that waits on an open decision lives under its `Dn` decision, not in Build, so the cap of five counts what can start now. Numbering continues per kind across sections (Build shows B1–B3, B4–B6 sit under D2): an id never changes when its item moves. Nested items don't count against Build's cap of five, but nested Harden items do count against Harden's ten *(N107)*. Mark each item open or done in its heading (`## [ ] B1. Title (I1)`,
`## [x] H2. Title`), so `status.mjs` can count build and harden separately.
*Finish setup* items sit above both under their own heading as checkboxes
(`- [ ] …`), and `status.mjs` counts them separately (*setup: 1 open*)
*(N55)*. The closing message names the one item to do next: the first
*Finish setup* item if any (ordered so what other items depend on comes first, the Node confirmation before the hook, say), else `B1`, unless a harden item guards the
owner's worst silent break and must come first; say why.

**G9. Agent helpers (opt-in), written once for any LLM.** Only if the owner
asked for them in Step 0. The owner sees **roles**, not file names: **Reviewer**, **Lesson agent**, **Developer** (`dev`), **PM** (`pm`) and the triager (`run`); the file name is the short form. `AGENTS.md` names each role with how to start it in every tool the owner named (*"/pm in Claude; in Cursor, act as the PM in `harness/playbooks/pm.md`"*), and so does each agent's box on the dashboard *(Kimmo, 2026-10-16: "isn't it clearer to call them pm and developer")*. A personal name (*"Belle (PM)"*) only if the owner asks, always beside the role. Offer these five, as a numbered yes/no each,
not as a list to pick from *(N70)*; write the ones they say yes to:
- **reviewer**: reviews a diff against `AGENTS.md`, `LESSONS.md` and the *In force* rules in
  `harness/architecture-rules.md` (below), runs the
  gates, reports. Its last line approves (`findings: none`) or blocks (`findings: <n>`) the merge. At level 1 and up,
  `reviewer.md` is written even if the owner declined helpers, because the loop runs it (G11 step 6); a
  clean green pull request then merges on its own (`merge: "all"`) *(N110; 2026-12-16)*.
  **Who reviews is the owner's pick; the review is not** *(Q49, Kimmo 2026-11-25)*. The Reviewer
  card is needed (*every change is read by someone who didn't write it*); leaving it off is a
  waiver (N35). Its `choices.json` entry carries `"tool"`: `botracer` (this playbook, the
  default), `claude-ship` (Claude Code Review / Claude Ship on GitHub pull requests; only for a
  GitHub repo, and only when the owner says they have Claude Team or Enterprise, never inferred)
  or `own` (the team's own PR review, people or a tool; reviewers are picked per PR, so name
  nobody and write nothing for it). For `claude-ship`, write `REVIEW.md` at the root: review
  against `AGENTS.md`, `LESSONS.md` and the *In force* rules, flag a change that breaks a lesson;
  add a *Finish setup* item, *turn on Code Review for this repo*. `"playbook": true` means write
  `reviewer.md` anyway: always with the dev session workflow, which reviews on its branch before any
  PR exists. Tell the owner once that Ship's or their own review's findings stay PR comments, and
  real ones go to the Lesson agent like any correction.
- **lesson**: turns a correction into a `LESSONS.md` row, an `AGENTS.md`
  rule, and a gate where one can be written, with a seeded regression for it
  in `prove.mjs`; then runs the gates and records a status row.
- **anomaly-logger** and **anomaly-finder** (the anomaly log, *poikkeamaloki*): weak signals in how
  people work and how customers behave, noticed before anything breaks. Not an error log: one
  missed report or a bug count going from 3 to 5 is not a signal. Two helpers and a person:
  - **anomaly-logger** scans the sources the owner ticked in `harness/anomaly-sources.json`
    (retros first; then decisions, corrections, sprint logs, and when connected analytics,
    Slack, Drive, meeting notes, feedback) and writes raw *sightings* to `harness/sightings/` with
    `sightings.mjs`. No category, no severity, no cause. It records a read of each source, even an
    empty one, so silence can be told from quiet.
  - **anomaly-finder** finds patterns in the sightings (`patterns.mjs` → `harness/PATTERNS.md`:
    repeats across weeks or sources, numbers that moved, silent sources, volume per week) and shows
    the evidence with a confidence and another way to read it. It proposes only.
  - **The owner** writes their own reading in `harness/ANOMALIES.md`; where it differs from the
    proposal both stay, and the finder uses past readings so it stops re-proposing what was
    dismissed. At most 3 open watches.
  - **History mode:** for a repo or team with a past, the logger reads it in dated slices, oldest
    first, with a cursor (`sightings.mjs next`) so a long backfill can stop and resume; git history
    is read with no model (`sightings.mjs git`: weekly commits, reverts, fix share, after-hours and
    weekend share, counts only). The finder looks for level shifts over a long series.
  - `harness/bin/export-anomaly.mjs <repo>` puts the two helpers into another repo to try them
    there (`plugin/anomaly/README.md`).
  Team level only: never about a named person, nothing scored or ranked; read-only on what the
  owner ticked, and what was read is listed. A warning, never a gate. Offered with the lesson helper.
- **dev** (Developer): reads `AGENTS.md` and `harness/architecture-rules.md`, takes the top open `backlog.md` item, works it, runs the gates,
  marks it done only when its *done when* holds, and records a status row. At level 1 and up the loop
  does this unattended (G11). Offer `dev` only for work at the keyboard *(v1)*.
- **pm** (PM): turns a new idea into an `intent.md` entry (outcome, done when,
  marks; *to ask* where the owner hasn't said) and the build items for it,
  asking the owner rather than guessing. Nothing is built from an idea that
  skipped this.
- **run**: the triager (the helper names are defaults; if the owner renames one, use their name everywhere). Reads alerts and the ops logs, writes the weekly
  report (`report.mjs --write`). It turns errors into Harden items with
  `triage.mjs --write` (G12), and any other failure into a Harden item with a *done when*, which
  waits for confirmation as a nice-to-have. It doesn't fix things in the same session: a fix goes
  through the loop or a session, test first *(v1; v0's "found it, fix it" was an ungated
  autofix)*. Never silences an alert to make a report look better.
**Architecture: a description and a rules file, written as placeholders** *(N139, Kimmo
2026-10-20)*. Written whenever `reviewer` or `dev` is, because both read it. Two files, two jobs:
- **`docs/architecture.md`** says how the app is built: the pieces, folders, how data reaches a
  page and how a change is saved, sign-in, scheduled jobs, where model calls happen, errors,
  settings. It describes and sets no rules, links to the rules file at the top, and changes with the
  code. On brownfield, look first (G8 *On existing code*): an existing architecture doc, ADR folder or
  README section is the owner's; ask to link it instead of writing a second one. Nothing there: draft
  it from the code, headed *Draft, <date>: written from the code. Check before relying on it.* On
  greenfield, write it with the skeleton: it describes what the install just built.
- **`harness/architecture-rules.md`** holds the rules a change must follow: each short, checkable
  from a diff, with a one-line *why* and a pointer to the section of `architecture.md` it rests on,
  never a copy of it. Two sections: *In force* (empty at install) and *Proposed (not in force)*, the
  rules the install read off the code, each true when written, with its known exceptions listed
  (*files that still read `process.env`*). The Reviewer applies only *In force*; the owner moves rules
  up. Rules already in `AGENTS.md` stay there, never in both. Owner-only: agents never edit it, and it
  sits under `harness/` so the loop's *never touches `harness/`* rule (G11, `/gt-ship`) protects it
  without a second rule. It is the owner's content, so removal keeps it (moved to `docs/`, link
  fixed), and a later install or update never overwrites it.
- **`docs/architecture-map.html`: the picture of `architecture.md`** *(Q42, Kimmo 2026-11-19: out of
  the box, standalone HTML, brownfield services read from the repo)*. Written with `architecture.md`,
  from `template/harness/architecture-map.html`: one self-contained file (opens from `file://`, no
  external request, no build), in the Signage look (`design/concept/`, pattern D). **You fill only
  the JSON block `map-data`; the page draws what it says and nothing else.** `architecture.md`
  links to it and keeps the prose; the dashboard doesn't copy it.
  - *Greenfield:* the nodes the install just built (app, data store, deploy target), the rest
    under `unknown`.
  - *Brownfield, read from the repo:* a node per connected service, each with `src` = the file it
    was read from. Look in: compose and Kubernetes files, IaC (Terraform, Bicep), CI and deploy
    config, `.env.example` and config key names, dependency manifests (database, queue, cache,
    payment, mail, auth, model SDKs), and outbound hosts in code. **A node nothing in the repo
    proves is not drawn**; what you couldn't find goes in `unknown` (*"Where it is deployed: no
    deploy config found"*). A guess the code only hints at is drawn with `inferred: true` (dashed).
    Setting key **names** only, never values; a secret in a file you read is never copied.
  - If the owner has their own architecture doc or diagram (G8 *On existing code*), link to it
    from the map instead of redrawing what they keep. The map is a draft headed *Draft, <date>:
    written from the code*, and the Reviewer flags a change that adds or removes a service it shows.
- **Wiring:** one line in the `BEGIN:harness` block names both files; `reviewer.md` reviews against
  `AGENTS.md` and *In force*; `dev.md` reads both before building. A file nothing reads is not
  installed. An uninstall seed (G-step *prove*) checks the rules file survives removal.

**One source, thin adapters.**
- **The playbook is the helper.** Each one is a plain markdown file in
  `harness/playbooks/` (`reviewer.md`, `lesson.md`, `anomaly-logger.md`, `anomaly-finder.md`, `dev.md`, `pm.md`, `run.md`, and
  `measure.md`, Step 2.5): what to read,
  what to do step by step, which `harness/bin/` scripts to run, what to
  report, written so any model in any tool can follow it, or a human can
  paste it into a chat. Nothing tool-specific in it.
- **`AGENTS.md` lists the playbooks** ("to review a change, follow
  `harness/playbooks/reviewer.md`"), so every tool that reads `AGENTS.md`
  finds them with no adapter at all.
- **Adapters only for the tools the owner named,** and only where the tool
  needs its own file to offer the helper as a command or agent. An adapter
  holds the tool's required header and one instruction: follow the
  playbook, by path. No instructions of its own, at most 8 non-blank lines; behaviour
  changes in the playbook, once. Known locations, to check against the
  tool's current docs rather than trust:

  | Tool | Reads `AGENTS.md`? | Adapter, if one is needed |
  |---|---|---|
  | Claude Code | no: `CLAUDE.md` (one line pointing at `AGENTS.md`) | reviewer as an agent, `.claude/agents/reviewer.md`; lesson, anomaly-logger, anomaly-finder, dev, pm, run and measure as skills, `.claude/skills/<name>/SKILL.md` *(N70)* |
  | Codex | yes | none |
  | Cursor | yes | `.cursor/rules/<name>.mdc`, only if a rule is wanted |
  | GitHub Copilot | yes | `.github/copilot-instructions.md` pointing at `AGENTS.md` |
  | Gemini CLI | via config | `GEMINI.md` pointing at `AGENTS.md` |

  A tool not listed: find where it reads instructions; if v0 can't tell,
  rely on `AGENTS.md` and add a backlog item.
- **If the tool's config folder is protected** (Claude Code refuses writes
  to `.claude/` without a person approving each one, and always refuses
  headless): don't work around it. Write the same adapters to
  `harness/adapters/<tool>/`, laid out as they'd sit in the repo, and give
  the owner the one command that puts them in place
  (`cp -R harness/adapters/claude/. .claude/`), as a *you* item at the top of
  `backlog.md` under *Finish setup*. Finish-setup items don't count towards
  the cap of ten.
- **No checking logic anywhere in them:** playbooks and adapters call
  `harness/bin/` scripts and edit plain files, so the uninstall test still
  holds. Nobody asked for helpers: write none, and `AGENTS.md` doesn't list
  any, except `reviewer.md` at level 1 and up, which the loop needs (G11), and `measure.md` at every
  level, which refreshes the dashboard (Step 2.5).
- **One command at a time** *(Sprint 6, S6-3)*: every playbook written here that names commands
  says so once, near the top: *run each command on its own, no `cd`, pipes, `&&` or `;`*. An
  unattended agent's allow list matches one command; the Work spike's compound commands were
  refused, and with them the gates.
- **The agent's allow list** *(Sprint 6, S6-3)*, at level 1 and up or with any helper. Copy
  `harness/bin/ready.mjs` as it is, write `harness/ready.json` (`tools`: the ones this install
  needs, `git` and `node` always, `claude` and `gh` where the owner uses them; `carry`: every
  git-ignored file the checks need, such as a private word list; `install`: the command that installs
  dependencies; `base`: autonomy's base branch), then run `node harness/bin/ready.mjs --write-allow`.
  It adds `Bash(<command>:*)` to `.claude/settings.json` → `permissions.allow` for every command the
  playbooks name whose script exists, and never removes a rule. **At level 1 and up also run
  `node harness/bin/ready.mjs --write-allow-all`** *(H44; 2026-12-17)*: it adds a bare `Bash` rule, so
  the unattended agent may run every command (`npm install`, `gh`, a test runner the playbooks don't
  name). Without it `claude -p` refuses those commands and the item parks; deny rules still win, and
  the checks, the guard and the Reviewer stay the limits. No `--dangerously-skip-permissions`: it
  would drop the deny rules too. Then `node harness/bin/ready.mjs` must show the allow list green and,
  at level 1 and up, its `permissions` and `no human gate` lines green. **Commit `.claude/settings.json`**: a Build runs in a fresh copy of the
  repo, which has only what git carries. Kept out of git instead, it must be git-ignored, or each copy has it as an untracked file and the loop won't start in an unclean copy; the same holds for every `carry` file. `ready.mjs` is red on either. It always
  allows `node --test`, since a test-first agent runs a test that didn't exist when the list was
  written. If `.claude/` refuses the write, the same command goes in the *Finish
  setup* item above. For a tool other than Claude Code, `ready.mjs` names the commands; put them in
  that tool's own allow list. The app's Work screen runs `ready.mjs` before every Build.
- **Agents can't read secret files** *(H95, intake #30; always, with the allow list)*. The secrets scan
  stops a secret reaching a commit; it doesn't stop an agent reading `.env` into its context, and a
  secret that has been in a context has to be rotated. So run `node harness/bin/ready.mjs
  --write-secret-denies`: it adds `Read(**/.env*)`, `Read(**/*.pem)`, `Read(**/*.key)` and the private
  keys (`Read(**/id_rsa*)`, `Read(**/id_dsa*)`, `Read(**/id_ecdsa*)`, `Read(**/id_ed25519*)`) to the
  settings the agent runs with (autonomy's `--settings` file, else `.claude/settings.json`) →
  `permissions.deny`, keeping what is there. `ready.mjs` shows a `secrets` line: green naming the
  denies, red with that command as its fix. The app's chat refuses the same files in every mode, and the
  loop and the chat start the agent with no environment variable named like a secret (`*SECRET*`,
  `*TOKEN*`, `*PASSWORD*`, `*API_KEY*`, `*ACCESS_KEY*`, `*CREDENTIAL*` …) except the sign-ins it uses
  (`ANTHROPIC_API_KEY`, `CLAUDE_CODE_OAUTH_TOKEN`, `GH_TOKEN`, `GITHUB_TOKEN`). **Where secrets live:**
  on a Mac in the keychain (the app keeps its Anthropic key there; a person's own keys too), and for CI
  in CI secrets (GitHub → Settings → Secrets and variables → Actions). Not in a file in the repo, not
  in a `.env` an agent works beside; the installer only ever names them.

**G10. Run: monitoring and reporting from commit zero** *(N58, Kimmo
2026-10-01: blocking)*. Nothing runs on day one, so the install puts the
seam in place and refuses the first deploy until a failure would reach a
person.
- **The ops seam, `src/ops/`** (the owner's code, written with the skeleton
  and tested like it):
  - `log.ts`: structured log lines (JSON: time, level, step, message,
    fields), to stdout and appended to the ops log: `logs/ops.jsonl`
    (gitignored; `OPS_LOG` overrides it; `harness/ops.json` names it as
    `log`). Every reader and writer resolves the path the same way: `path.resolve(root, OPS_LOG)`,
    never `join`, so an absolute `OPS_LOG` (as tests and the sim set it) stays absolute *(N111)*, which `status.mjs` and `report.mjs` read *(N63)*. Fields whose name **contains** a `PERSONAL` word (from the planned
    personal-data marks: email, phone, name, card, …; case-insensitive, so
    `clientEmail` matches) are replaced with `[redacted]`. Substring matching
    over-redacts (`filename` contains `name`); that's the safe side, and
    `RUNBOOK.md` says so *(N78)*
    before anything is written. A test proves it (row E).
  - Tests of the ops seam point `OPS_LOG` at a temp file; a test that writes the real `logs/ops.jsonl` makes `status.mjs` count test cost lines as real *(N103)*.
  - `alert.ts`: `alert(message)` sends a failure to the named human. The
    route comes from the environment (`ALERT_WEBHOOK`; payload `{ "text": message }`, Slack-compatible, and `RUNBOOK.md` says it's a guess until the owner names the service); with none set it
    writes to stderr and says *not delivered to a person*. **Every alert also writes one line
    through `log.ts`** with `type: "alert"` and `delivered` (true or false), whatever the route,
    so `report.mjs` can count it; without that line the report's alert count is always 0
    *(N107)*. Its test points `OPS_LOG` at a temp file.
  - `cost.ts`: `recordCost({ step, model, inputTokens, outputTokens })`
    logs one cost line per model call (row F), with `type: "cost"`. `src/model/` calls it.
- **`harness/ops.json`**: `alertTo` (the named owner), `route` (`"stderr"`
  until a real one is set, then `"webhook"`; the URL itself only ever lives
  in the secret store as `ALERT_WEBHOOK`) *(N64)*, `testedOn` (empty), `log`
  (`logs/ops.jsonl`), and from G12 `noFly` (words that mark a step or path as one a session must
  not fix alone; see G12). The run tripwire reads it.
  Setting the real route needs credentials, so it's a *you* item in the
  Harden section (rule 2), or under its `Dn` when the route waits on a decision (email with no
  service chosen), as G8 places every waiting item *(N107)*.
- **`harness/bin/alert-test.mjs`**: prints the route and whether it has been
  tested; with `--send` it sends one test alert through the route and, if
  the route isn't stderr and the send succeeds, writes `testedOn`. A report,
  not a gate: without `--send` it exits 0; with `--send`, a failed send or
  a stderr route exits 1, so the owner sees it didn't work *(N64)*. It builds the
  `{ text }` payload itself rather than import the owner's `alert.ts`, so the layer never
  depends on the owner's code; the shape lives in two places, and `RUNBOOK.md` says to change
  both *(N107)*.
- **The run tripwire** (in `tripwire.mjs`, rows G and F). The signs of
  running software: a `start` script in `package.json`, a server
  `.listen(` in `src/`, a `Dockerfile`, a `Procfile`, `fly.toml`,
  `vercel.json`, `serverless.yml`, or a deploy workflow
  (`.github/workflows/deploy*`). When one appears:
  - **row G**: `harness/ops.json` has `route` *stderr* or no `testedOn` →
    exit 1: *row G: Dockerfile found, but a failure would reach nobody
    (alert route: stderr, never tested). Set the route (backlog), then run
    node harness/bin/alert-test.mjs --send.*
  - **row F**: a file in `src/model/` calls a model without calling
    `recordCost` → exit 1, naming the file. On a step with no model call,
    row F's traces are the ops log lines; no tripwire, a blind spot in
    `METRICS.md` until the first-code rerun *(N70)*.
  Before any sign appears, neither fires: there's nothing to monitor.
- **`harness/bin/report.mjs`** and **`harness/bin/weekly.mjs`**: **copied** from the
  installer's `template/harness/bin/`, byte for byte, like the dashboard's scripts (Step 2.5),
  and never edited for this target *(Q54)*. `weekly.mjs` writes
  `harness/dashboard/weekly.html` (gitignored), the business view: what went in, what moved,
  what it cost, what broke, and the goals' state from the dashboard's `sprint.json`. It needs
  `page.mjs`, so with the `report` card but not `kpis`, copy `page.mjs` and `sprint.mjs` too.
  `report.mjs` prints a report for the period since the
  last one: commits, `STATUS.md` rows, backlog items done and opened, gate
  results, and, once the ops logs exist, alerts, errors and cost per run. It counts by the
  `type` field (`"alert"`, `"cost"`) and `level: "error"`, and reads `OPS_LOG` before
  `ops.json`'s `log`, as `log.ts` does *(N107)*.
  `--write` saves it as `reports/<YYYY-MM-DD>.md`. A report, not a gate. The
  runbook says to run it weekly; the `run` helper does it.

**G11. The loop and the guard** *(v1, Kimmo 2026-10-02: "after installation I want to safely
start implementing features without human gates in build-run")*. **At level 1 and up** (Step 0). At
level 0, write neither file and no `autonomy.json`. The owner's intent (or the PM agent) decides what gets built, and machines
decide whether it's done: the loop never trusts the agent's own report.

**Copied as they are** *(Sprint 6, S6-1, Work W1)*: `loop.mjs`, `guard.mjs` and the backlog door `backlog.mjs` (H13) come from this
plugin's `template/harness/bin/`, never rewritten, so every install has one known behaviour and the
app's Work screen can read its `progress <id>: <step>` lines. What follows is what they do. Where the
owner's project protects more paths or keeps tests elsewhere, add them to `harness/autonomy.json` →
`guard` (`protect`, `tests`: regexes, added to the defaults). A backlog or intent file under another
name goes in `harness/choices.json` → `backlog` / `intent`. Proof: `harness/test/parts/loop.mjs`
runs this fixture family's loop scenarios against the shipped copies.

- **`harness/autonomy.json`**:
  - `level`: 4 (Step 0's default, *run toward your goals*), or the level the owner picked;
  - `levelMeans`: one plain sentence;
  - `agent`: the confirmed command as an argv array (`["claude", "-p", "--permission-mode",
    "acceptEdits", "--settings", ".claude/settings.json", "--output-format", "json"]`). Where the tool can print its result as JSON
    with its cost, use that form, so the loop can count spend (N112). Keep `--settings`: Claude Code
    ignores `.claude/settings.json`'s allow list in a folder nobody has trusted, and every Build copy
    is a new folder; named on the command line, the file counts, deny rules included (2026-12-17).
    `ready.mjs` is red without it;
  - `base`: the branch it merges to, from Step 0's *what may I change*;
  - `paused`: false;
  - `caps`: `itemsPerRun` 3, `attemptsPerItem` 3, `minutesPerItem` 180, `minutesPerStep`
    `{ "implement": 60, "default": 30 }`, `failuresInARow` 2. `minutesPerItem` is the whole ticket's agent time (test,
    building, reviews, fixes; not the push or CI), `minutesPerStep` each agent step's: building, and every other one
    *(H117)*. A file with only `minutesPerItem` is from before H117: the number stays the limit per step and the ticket
    has none. When updating such an install, write both;
  - `review`: `"gate"` (step 6 below): the Reviewer approves or blocks the merge; `caps.reviewRounds` 2 fix rounds. `"off"` skips the review.
  - `merge`: `"person"` when `harness/choices.json` → `modules.build.reviewer.humanGate` is true (the owner answered
    *Yes, a person approves*), else `"all"`: a pull request with the Reviewer's `findings: none`, green CI and no hold
    merges on its own, into the sprint branch or `develop` alike (Kimmo, 2026-12-16: installs run the SDLC with no
    person in the loop). `"auto"` keeps only `develop`, `main` and `master` for a person.

  These defaults go under *what I set by default*. The file is the kill switch: `paused: true`
  stops the loop before its next item.
- **`harness/bin/guard.mjs [--base <rev>] [--red <path>:<sha1> …]`**: compares the working tree,
  untracked files included and ignored files not, with `--base` (default `HEAD`). It exits 1,
  one line per finding:
  - **a test file deleted**: *test removed: <path>*;
  - **a test file weakened**: a test file with fewer `test(`/`it(` calls or fewer assertions,
    or one that gained a `.skip`, `.only`, `.todo` or `{ skip: … }`;
  - **a `--red` file changed or removed**: *red test changed after it was proven red*;
  - **a new `**confirmed**` line** in the backlog or the intent file (`harness/choices.json` →
    `backlog` / `intent` when they have other names): the loop never confirms its own work (the PM agent or a
    person does, in a session);
  - **a path the project protects, added, changed or deleted**: only what
    `harness/autonomy.json` → `guard.protect` lists (none by default), less what `guard.allow`
    opens again. A *new* test file is never a finding.

  It also prints one `note  harness changed: <files>` line, never a finding, when the change
  touches `harness/`, `AGENTS.md`, `CLAUDE.md`, `.claude/`, `.github/`, `.gitignore`, the package
  files (a new dependency) or the linter and TypeScript config; new test files are left out. The
  loop copies it onto its done commit as `harness: <files>`, and the app's pull request asks the
  person who merges to look at those files first *(Kimmo, 2026-12-13)*.

  On a clean tree it's green, so it passes GATES-GREEN. It is not in the hook, which has no
  base to compare with.
- **`harness/bin/loop.mjs`**. It needs no package and runs from `harness/bin`, like the gates.
  - **Bare: a dry run that changes nothing.** One `pick <id>: <title>` line per item it would
    build, in order. One `skip <id>: <reasons>` line for every other open `B`, `H` or `E` item,
    wherever it sits, including those nested under a Decide item. Give **every** reason it
    fails, joined with `; `, so the owner sees what to do: *I3 not confirmed; waits under
    Decide*. Sim batch 8: installers put I3's items under its Decide item, and a dry run that
    listed only Build and Harden hid why they wait. It runs on any tree.
  - **`--once` / `--run`:**
    - Refuses a tree that isn't clean (exit 1). It writes its own log to `logs/loop.log`, which
      is gitignored, so nobody has to put one inside the tree *(N109)*.
    - Stops if `paused`, checked before every item; it says *paused* and exits 0.
    - Before each item, runs `triage.mjs --write` and commits what it filed.
    - Takes the first pick. `--once` does one item. `--run` goes until `itemsPerRun`, stopping
      after `failuresInARow` parks in a row.
    - **Three settings from the environment** *(G19, Triggered fix)*: `LOOP_ITEM_MINUTES=<n>` is a
      ticket limit for this run (the repo's own `minutesPerItem` stands when it is lower); `LOOP_BASE=<branch>` is the
      base for this run instead of `autonomy.json` → `base` (branch from it, land on it); and
      `LOOP_ONLY=<id>` picks that one item or nothing, with every other pick reported as
      *skip <id>: LOOP_ONLY*. The rules for the item don't change. All unset: as above.
  - **What it picks**, from `# Build` and `# Harden` only:
    - open (`[ ]`), with no `parked` line and no `- **state**: testing` line (merged, waits on a live try), and `who` exactly *a session*, and not `trust:
      untrusted` unless it has its own `confirmed` line *(2026-10-11)*;
    - `E-…` items from triage;
    - Build items whose cited intent entry (`(I1)` in the heading) is `confirmed` by a name
      in `CONFIRMERS` (from `cases.mjs`) with a date;
    - Harden items with their own `confirmed` line.

    In the Backlog's order *(H116)*: `E-…` items from triage first, then epic by epic, file order inside an epic. An
    item's epic is the `(E15-2)` or `(E15)` in its title. The epics' order and names are a list under `# Epics`, one
    line each (`- E15 Voice chat`, and `- none` for the items with no epic); an epic the list lacks comes after the
    listed ones, in file order. A person sets both by dragging in the app's Work view. An item that waits (its `after`,
    `needs` or `blocked by` names an open one) is passed over, wherever it stands.

    Everything else is skipped, with the reason in words: *I3 not confirmed*, *who is 'a
    session, after D5'*, *nice-to-have: not confirmed*, *no-fly: payment, needs the owner*,
    *untrusted: not confirmed*.
  - **One item:**
    1. **Branch.** Create `loop/<id>` from the base and record the start commit.
    2. **Test first.** Call the agent with `LOOP_STEP=test` and `LOOP_ITEM=<id>` in its
       environment, and the prompt as the last argument: the item, its intent entry (or, for an
       `E-` item, the error to reproduce), and *write new test files only*. Then check:
       - It added at least one new `*.test.ts` and changed nothing else.
       - Run alone (`node --test <files>`), the new tests **fail**. A test that passes before
         any code is not red first.
       - Record each test file's sha1.
    3. **Implement.** Call the agent with `LOOP_STEP=implement`: make those tests pass, change
       no existing test, write no **confirmed** line; any other file may change. Up to `attemptsPerItem` tries, each told the last
       failure. Each agent step stops at its `minutesPerStep`, or at what is left of the ticket's
       `minutesPerItem` if that is less. When the ticket's minutes are used up before its tests are green, it parks
       with the limit and each step's minutes. A building step that was cut off with its tests green goes on, and the
       done commit says so: *building was cut off at 60 min, its tests are green*.
    4. **Check it itself, every attempt.** Run `guard.mjs --base <start> --red …`, the red
       tests, `check.mjs` and `tripwire.mjs`, with every change staged first (`git add -A`), so
       the commit hook's check finds that same code checked green and doesn't run it again
       *(S7-2)*. A red guard parks at once, because cheating is not retried. Anything else red
       goes to the next attempt.
    5. **Merge.** Commit on the branch, where the hook runs. The commit message body is the
       agent's last report from each step, trimmed. That's where the agent says what it didn't
       cover or wasn't sure of, and a person reads it there *(N109)*. The loop captures the
       agent's stdout on every step for this, and copies it to its log.
       **Reading the agent's output** *(N112)*: if stdout is one JSON object with a string
       `result`, the report is `result` and a number in `total_cost_usd` is that call's spend;
       otherwise the report is the plain stdout and the spend is *not reported*. Never put raw
       JSON in a commit or the backlog: the first real run filed session metadata as a review
       finding and lost the finding.
    6. **Review, a gate** *(N110 was advisory; Kimmo 2026-12-15: "the review agent can block/approve and should and must")*. Findings go back to the agent as a fix round (`LOOP_STEP=fix`), checked like an attempt, then reviewed again, up to `caps.reviewRounds`; a fix that breaks the guard or the item's tests is thrown away and the rounds end; findings still standing file the R item below and the pull request waits for a person. `harness/bin/loop.mjs` is the reference. Unless `review` is
       `"off"`, call the agent with `LOOP_STEP=review`: follow `harness/playbooks/reviewer.md` on
       `git diff <start>..HEAD`, for this item and its *done when*; change no file; end the report
       with one line, `findings: none` or `findings: <n>`.
       - **It blocks the merge, not the landing.** The item still lands on its work branch; the
         pull request waits. A failed or timed-out review is noted as *review: not run (<reason>)*.
       - **A review changes nothing.** Anything it wrote is thrown away (reset to the branch
         commit, clean untracked files) and the log says so.
       - **The report is kept** in the body of the `loop: <id> done` commit.
       - **Findings become an item.** Anything but `findings: none` (a missing line counts as a
         finding) files `## [ ] R<n>. Review findings on <id>` under `# Harden` (`n` the next free number; the same id form as every other item, so the backlog reader needs nothing new): **why** is the
         report's findings, trimmed: from a *Findings* heading (a markdown heading line, `#`
         first) to the `findings:` line; with no such heading, the text before the `findings:`
         line. The closing `findings: <n>` line is never the heading: a case-insensitive search
         for *findings* finds it first and files an empty **why** *(N116)*; plus the done commit's sha, where the full report is; **done when**: *each finding is fixed with a test, or struck out by a
         person as not a problem*; **who**: *a session*; no `confirmed` line. The PM agent
         confirms it or strikes a finding out at its next pass (2026-12-16); the owner may do it first.
       - It costs one more agent call per item, under `minutesPerStep` → `default`.
       - **When the ticket's minutes are used up** here, no further review or fix starts: the last green commit lands,
         and without `findings: none` for that commit the pull request waits for a person.
    7. **Land it.** Fast-forward the base. Mark the heading `[x]` with
       `- **done**: <date>, by the loop (<sha>)`, or, when its done when or acceptance criteria name "a test
       install" or "a real run", leave it `[ ]` with `- **state**: testing` and `- **built**: <date>, by the loop
       (<sha>)` until someone has made that try and ticks it. Add the R item if any, record
       `status.mjs --record "loop: <id> landed on <base>"`, then commit `loop: <id> done`. Its body ends
       with four lines a script can read, so the dashboard's loop KPIs come from git and survive
       a fresh clone: `attempts: <n> of <attemptsPerItem>`, `minutes: <m>` (one decimal, test
       step to merge), `spend: $<x> over <k> calls` (or `spend: not reported`;
       steps whose cost isn't known, such as one cut off, are named: `, the cost of 1 of them unknown (building)`), and
       `review: findings <n> (R<m>)`, `review: findings none` or `review: not run`.
    8. **Park.** Back to the base, clean the untracked files (never ignored ones), delete the
       branch. Add `- **parked**: <date>: <reason>` under the item, record a status row and
       commit `loop: <id> parked`, its body ending with `attempts:`, `minutes:` and `spend:` as above
       and `reason: <reason>`. A park is a normal outcome, so the loop exits 0. A person
       reads the reason and re-scopes the item, does it by hand, or deletes the line.
- **`harness/playbooks/loop.md`**: see what it would do, confirm intent, run it, pause it,
  handle a parked item, read a review and confirm or delete its R item, how errors come back, and never loosen the guard to get an item through.
  `AGENTS.md` lists it with the other playbooks.
- **Spend** *(N112)*: v1 bounds it by the caps and the agent's timeout, not by a figure. Where
  the agent reports cost (above), the loop **counts** it: one `spend` line per call in
  `logs/loop.log`, and the item's total in the `loop: <id> done` commit (*spend: $0.79 over 3
  calls*, or *spend: not reported*). A euro cap per item waits until real totals exist. First
  real run (2026-10-02, `claude -p`, its default model): **$0.77–0.79 per item** over test,
  implement and review; the review was about a third.

**G12. The error seam and triage: run → loop back** *(v1)*. Written at every level, because
errors from production reach the backlog whether or not the loop runs.
- **`src/ops/errors.ts`** (the owner's code, tested). `reportError(step, error, fields)` writes
  one `error` line through `log.ts`, with `error` (the name), `at` (the first stack frame) and a
  `fingerprint`, and returns the fingerprint.
  - **The fingerprint** is a sha1 prefix over the step, the error name, the message with digits
    normalised, and the frame without line and column. The same fault stays one group when code
    moves.
  - **The message is scrubbed first.** Emails and phone numbers inside free text become
    `[email]` and `[phone]`. That covers what field-name redaction can't see, for errors at
    least.
  - **A test proves both**, with `OPS_LOG` pointed at a temp file.
- **`harness/ops.json`** gains `tracker`: the owner's pick, lower-case (`"sentry"`, `"rollbar"`,
  `"glitchtip"`, or the name they gave), `"none"` when they said not now. With a tracker it also
  gains `trackerProject` (the project id in that tool's own form, empty until set).
  - **The tracker's key** lives only in the secret store, named for the tool
    (`SENTRY_DSN` and `SENTRY_AUTH_TOKEN`; `ROLLBAR_POST_SERVER_ITEM_TOKEN` and
    `ROLLBAR_READ_TOKEN`; `GLITCHTIP_DSN` and `GLITCHTIP_AUTH_TOKEN`; `<NAME>_...` for another).
    Connecting it is a *Finish setup* item for *you*: create the project, set the secrets and
    `trackerProject`, then have a session add that tool's SDK and forward `reportError` to it.
    GlitchTip uses Sentry's SDK with its own DSN. Done when triage says *tracker: <name>, connected*.
  - **Not now** gets a Harden item, *add error tracking*, a nice-to-have.
- **`harness/bin/triage.mjs [--write]`**:
  - **Reads:** the ops log's `error` lines, grouped by fingerprint. With Sentry connected, it
    also reads the project's unresolved issues (`<tracker>-<id>`) through the tool's own
    API, CLI or MCP server, never a hand-written client. A tracker with no reader yet is
    *not connected*: it says so and reads the log.
  - **Bare:** prints the groups and changes nothing.
  - **`--write`:** files each new group under `# Harden` as `## [ ] E-<fingerprint>. Fix:
    <message> (<step>)`, with these fields:
    - **why**: the message, the step, the frame, how often it was seen, first and last;
    - **done when**: *a test reproduces it and fails before the fix; after the fix it passes
      and the gates are green*;
    - **who**: *a session*;
    - **error**: the fingerprint;
    - **source**: `log` or `tracker:<name>`, and **ref**: the fingerprint, or `<tracker>-<id>`
      *(2026-10-11)*, so every item can be traced back to where it came from;
    - **trust**: `own` for both, since they are the product's own errors. An item a person
      adds by hand from outside text (a user's report, a forwarded message) is
      `trust: untrusted`: triage never files one, and the loop never picks one until
      the owner has written `confirmed` on it, so text from outside can't steer a session;
    - **no-fly**: the matching word, when the step name or the frame's path contains one of
      `noFly` in `harness/ops.json` (default: `payment`, `billing`, `auth`, `login`,
      `session`, `migration`, `schema`, `consent`). The owner can add to it. A no-fly item is
      filed with *who*: *you*, not *a session*, so the loop skips it and the owner gets
      the cause and the evidence *(2026-10-11)*.
  - **A group already filed** is counted, not filed again. A done one seen again is reopened
    with a *regressed* line.
  - **Personal values are scrubbed again** before anything reaches `backlog.md`. It is
    committed.
  - **`E-` items are the clear bugs** (Kimmo, 2026-10-02): the loop takes them first with no
    confirmation, but only while a loop session runs, since triage never starts one. Anything
    without a reproducible error is a nice-to-have and waits.
  - **A report, not a gate:** exit 0 once it has read, 1 only if it can't.

**G13. QA: test from outside** *(Sprint 4, Q47; build spec `docs/QA-MODULE.md`)*. Only the QA
cards the owner ticked. Scripts and playbooks are **copied as they are** from this plugin's
`template/harness/bin/` and `template/harness/playbooks/`, never rewritten; they need Node and
nothing else, so they run on any stack. Settings go in **`harness/qa.json`**, one key per ticked
card. Fill each value from what the repo already has; what it can't tell you is a *Finish setup*
item, never a guess.
- **Smoke gate** (`smoke`): copy `smoke.mjs` and `playbooks/smoke.md`. `qa.json` → `smoke`:
  `command` (a `test:smoke` script, a smoke tag or folder the repo has; none yet: leave it out and
  file the Harden item *pick the smoke tests*, the gate then runs the suite and says so), `suite`
  (the repo's whole test command), `limitSeconds: 120`, `parked: []`. Wire it as the release gate:
  CI's release or deploy job runs `node harness/bin/smoke.mjs --full` (Step 4), and `RUNBOOK.md`'s
  gates section says, in a sentence of its own, that **the smoke gate is the only check that stops
  a release** and the rest of the suite only warns (a sim install listed the step and left that
  out, S4-11). A seed in `prove.mjs`: a smoke test made to fail
  turns it red.
- **Test-failure triage** (`testtriage`; needs Backlog): copy `testtriage.mjs` and
  `playbooks/test-triage.md`. Point the test runner's results at one folder (JUnit XML, or
  `node --test --test-reporter=tap` into a `.tap` file) **in the test command itself** (the
  `test` script), so the run that gates also writes them, and set `qa.json` → `testtriage`:
  `results` (that folder; commit it with a `.gitkeep`, since a reporter won't create it),
  `maxPerRun: 5`. CI runs `node harness/bin/testtriage.mjs --write` in a step with
  `if: failure()` after the test or smoke step; never a separate test run with `|| true` to get
  results, which hides a red (`NO-FAIL-FLAGS`; a sim install did it, S4-11); at level 1 and up the loop takes `T-` items like `E-` items, with confirmation.
  The playbook's rule goes in `AGENTS.md`: a test is never deleted, skipped or loosened to get
  green, and a test fix merges only on a green re-run of the same run.
- **Black-box tester** (`blackbox`; needs Backlog's `intent.md`): copy `acceptance.mjs` and
  `playbooks/blackbox.md`; create `harness/acceptance/` with an empty `frozen.json` (`{}`). Set
  `qa.json` → `blackbox.interface` to how a user reaches the product (a URL, a command, an API
  base, a test account); a new repo with nothing running yet gets *Finish setup: say how the tester
  reaches the product*. Wire: `acceptance.mjs` runs in `check.mjs` (red when a frozen check
  changes); add `^harness/acceptance/` to `harness/autonomy.json` → `guard.protect` (the frozen checks are
  answer keys), so the loop parks a builder change to it; the builder's playbook and `AGENTS.md` say builders never read
  `harness/acceptance/`, and the agent tool enforces it: add `"Read(harness/acceptance/**)"` to
  `permissions.deny` in the settings file the builder runs with (`harness/autonomy.json` → `agent`,
  `--settings <file>`; Claude Code's `.claude/settings.json`). The loop runs `acceptance.mjs --preflight`
  before it builds while `harness/acceptance/` exists: it refuses the run when the deny is missing, or when
  it can't tell (no settings file, one that doesn't parse, an agent tool other than Claude Code); at level 1 and up the loop freezes a goal's checks (the tester writes them from
  `--prompt`) before it builds the goal, and the goal counts as done only when the tester reports
  every frozen check passed.
- **Scripted flows** (`flows`; a web surface): copy `flows.mjs` and `playbooks/flows.md`, and the
  scaffold `template/tests/flows/` (`playwright.config.mjs` and one example flow, `home.spec.mjs`)
  to `tests/flows/`. `qa.json` → `flows`: `baseUrl` (where the app runs after a deploy; nothing
  running yet: *Finish setup: say where the app runs*), `command` (default
  `npx playwright test -c tests/flows`), `results` (default `test-results/flows/junit.xml`).
  *Finish setup*: `npm i -D @playwright/test` and `npx playwright install chromium`, then one
  flow per main screen. Wire: CI's deploy job, and a daily schedule, run
  `node harness/bin/flows.mjs --file`, written **now** even with nothing deployed, but gated on the
  address: `env: FLOWS_BASE_URL: ${{ vars.FLOWS_BASE_URL }}` and `if: vars.FLOWS_BASE_URL != ''`
  (`flows.mjs` reads `FLOWS_BASE_URL` before `qa.json`), so it waits quietly instead of failing
  daily, and starts the day the owner sets it; the *Finish setup* item says to set that variable.
  With Test-failure triage ticked each red is filed as a `T-` item, without it the reds stay in
  the run's output. Not in `check.mjs`: it needs the app
  running. A mobile app uses Maestro instead, as its own *Finish setup* item.
- **Watchdog** (`watchdog`; needs Alerts): copy `watchdog.mjs` and `playbooks/watchdog.md`. It
  reads the run log (the ops log, G10). Every playbook for a helper session that runs on its own
  (the loop, triage, the explorer) starts its run with `watchdog.mjs --start <helper>` and ends it,
  always, with `--end <helper> <run> <done|parked|stalled|failed> "<why>"`, plus `--claim "filed
  as <ref>"` for what it filed. `qa.json` → `watchdog`: `helpers` (each scheduled helper with
  `everyHours`, from the schedules this install sets up; a helper that can't run yet, such as the
  explorer with no way in, is added when it can, or the watchdog alerts daily from day one; it may
  start empty), `graceMinutes: 60`. Wire: a schedule
  (CI cron, hourly) runs `node harness/bin/watchdog.mjs --alert`; it alerts through
  `ALERT_WEBHOOK` like `alert.ts` and logs each alert as `type: "alert"`.
- **Nightly explorer** (`explorer`; needs Backlog): copy `explorer.mjs` and `playbooks/explorer.md`.
  `qa.json` → `explorer`: `interface` (how a user reaches the product; the Black-box tester's if
  that is ticked; nothing running yet: *Finish setup: say how the explorer reaches the product*),
  `maxClaims: 10`, `maxFiled: 3`, `costCapUsd: 1`. Wire: a nightly schedule starts a session with
  the playbook (claims from `feat:`/`fix:` commits, so `AGENTS.md` asks for those prefixes); at
  install's end, once something runs, one `--first` walk. With the Watchdog ticked, add
  `explorer` to `watchdog.helpers` with `everyHours: 24` once it has its way in.
- **AI record access** (`toolids`; optional; *H100, intake #35*): ask
  *Does your product give an AI model tools that read or change records?* No: skip the card. Yes: an
  id the model names is not permission to touch that record. Copy `registry.mjs` and
  `playbooks/registry.md` byte for byte (the Registry card's script, G14; copy them once when both are
  ticked), and add one set to `harness/registry.json`: `{ name: "AI tool ids", kind: "tool-ids", live:
  "<a command that prints the tool list as JSON>", members: [...] }`. When Registry isn't ticked this
  is the file's only set. `live` prints the tools the product really registers, each with its JSON
  schema, from the code and with no network or secrets; write a small script that imports the tool list
  when there is none, never a copy of the list typed by hand. Run
  `node harness/bin/registry.mjs --kind tool-ids`: it names every id-shaped parameter. Read each one's
  handler and add `{ name, class, reason }`: `scoped` (a named check in the handler decides whether this
  user may touch the record; also `check` and `handler`, a file or `file#function`), `delegated` (another
  service checks it with the user's own rights), `admin-only` (only admins reach the tool) or
  `not-a-record`. Never guess a class: an id that nothing checks stays unlisted, is told to the owner as
  a finding, and is a *Harden* item naming the tool and the parameter. Wire: `check.mjs` runs
  `registry.mjs --kind tool-ids` and is red when it is, so a new tool can't ship unclassified. While
  *Harden* items from the install are open, run it as its own CI step instead (no CI: say in
  `RUNBOOK.md` that it isn't in the checks yet), never with `|| true`; the last item moves it into
  `check.mjs`. It logs each run to `logs/ops.jsonl`: keep `logs/` in `.gitignore`. A seed in
  `prove.mjs`: a tool with a new id parameter turns it red by name.

**G14. Watch: checks on a clock** *(Sprint 4, BE-WATCH)*. Only the Watch cards the owner ticked,
beyond G10's Alerts and G12's tracker and triage. Scripts and playbooks are **copied as they are**
from `template/harness/bin/` and `template/harness/playbooks/`; Node only. Settings go in
**`harness/ops.json`**, next to G10's `log` and `alertTo`, one key per card. Fill each value from
what the repo and the owner already said; what they can't tell you is a *Finish setup* item, never
a guess.
- **Pulse checks** (`pulse`; needs Alerts): copy `pulse.mjs` and `playbooks/pulse.md`.
  `ops.json` → `pulse`: `up` (each address a user reaches, with the status it should answer;
  nothing live yet: an empty list and *Finish setup: the address pulse checks*), `certs` (the
  hosts of those addresses, `warnDays: 21`), `keys` (each credential that expires, by name with
  its expiry **date**, `warnDays: 30`; never the secret, and the owner writes the new date when
  they renew), `backups` (where the newest backup is: a `dir`, or a `command` that prints its
  time for one kept elsewhere; `maxAgeHours: 26`) and `restore` (a `command` that restores the
  newest backup somewhere throw-away and exits 0 only if it really restored; `everyDays: 7`). No
  backups yet: say so, as a *Decide* item, not an empty list that reads as fine. Wire: a schedule
  (CI cron, hourly) runs `node harness/bin/pulse.mjs --alert`; a weekly one runs `--restore`. It
  alerts through `ALERT_WEBHOOK` as `alert.ts` does, once a day per fault, and logs every check
  and alert to the run log, so the weekly report counts them. With the Watchdog ticked, add
  `pulse` to `watchdog.helpers` with `everyHours: 2`.
- **Traces** (`traces`; needs Alerts; pre-ticked on row F): copy `src/ops/trace.mjs` and
  `src/ops/runlog.mjs` from `template/src/ops/`, `traces.mjs` and `playbooks/traces.md`. `ops.json` →
  `personal`: G10's personal-data words (empty: the defaults *email, phone, name, card, address*
  and a *Decide* item). Wire: each run in the product is wrapped with `startRun … end` (or
  `traced()`); spans go to the run log as `type: "trace"`, each model call as a `cost` line with
  the run id, so the weekly report counts it once. A weekly schedule runs `node
  harness/bin/traces.mjs` beside `report.mjs`. A model with no price in `gateway.prices` lowers
  *cost-known*: *Finish setup*.
- **Run agents** (`runagents`; needs the Watchdog): copy `runagents.mjs` and `playbooks/watch.md`.
  `ops.json` → `runagents.watchers`: `cost` every 24h, `connections` every 6h, `models` and
  `improve` every 168h. The cost watcher's budget is the owner's: *Finish setup*. Wire: an hourly
  schedule runs `runagents.mjs --due`; an agent session runs each due watcher's section of the
  playbook, files findings with `--file … --write` and ends with `--record`. It refuses a watcher
  whose playbook tells it to change code or settings: watchers file, they never act.
- **Planned vs actual cost** (`cost-loop`; needs Alerts' cost lines and a costed Workflow Designer
  map): copy `costloop.mjs` and `playbooks/cost-loop.md`. `ops.json` → `costLoop`: `map:
  "project.botracer"`, `workflow` (when there are several), `thresholdPct: 20`, `usdToMap: 1`.
  *Finish setup*: each cost line's `step` is the map step's node id. Wire: monthly; it writes
  `harness/dashboard/cost-vs-map-YYYY-MM.md` and a re-priced copy, and never edits the map.
- **Registry** (`registry`; needs Alerts; on when the owner names a costly set): copy
  `registry.mjs`, `playbooks/registry.md` and `harness/registry.json`. One entry per set the owner
  names (scheduled jobs, cloud resources, model endpoints, keys): `{ name, live: "<a command that
  prints what is live, one per line>", members: [{ name, owner, purpose, review }] }`, the members
  filled from what `live` prints today. An owner or purpose the repo can't tell: *Finish setup*; a
  set with no way to list what is live: *Decide*. Wire: a daily schedule runs `registry.mjs --alert`.
- **Cross-checks** (`crosschecks`; needs Backlog and Connections): copy `crosschecks.mjs` and
  `playbooks/crosschecks.md`. `ops.json` → `crosschecks`: `maxPerRun: 10` and `pairs`. An issues
  pair `{ name, kind: "issues", tracker: { type: "linear", team }, code: { type: "github", repo }
  }` reads with `LINEAR_API_KEY` and `GITHUB_TOKEN` (read access; each a *you* item; another tool
  through `type: "command"`). A docs pair `{ name, kind: "docs", shared: "<synced folder>", repo:
  "docs", truth: "newer" }`: the folder and which side is the truth are *Finish setup*. Wire: a
  weekly schedule runs `crosschecks.mjs --file`. It never writes to either side.
- **Scan waivers that run out** (`scanwaivers`; optional; *H99, intake #34*): ask
  *Is a dependency or image scan red today?* No, or there is no scan: skip the card. Yes: copy
  `scanwaivers.mjs` from `template/harness/bin/` byte for byte, and write and commit
  `harness/scan-waivers.json`: `{ "waivers": [] }`. Each finding accepted for now gets an entry
  `{ package, advisory, path, reason, link, expires }`: one finding each, `link` the upstream issue or
  advisory, `expires` a `YYYY-MM-DD` at most 30 days out. Never invent a reason: a finding nobody has
  looked at stays red and is a *Decide* item. Write the step that turns the scanner's own report into
  `{ "findings": [{ package, advisory, path, production }] }`: `production` is `false` only when the
  scanner shows the package is not in what ships (a build or test tool); unknown is `true`. Many
  scanners exit 1 both when they find something and when they fail, so on a failed scan the step
  writes no findings file, which is red. Remove an older findings file first. Wire: in CI, as its own
  step in place of the scanner's own pass or fail, and daily on a schedule, since a waiver runs out
  with no push: scan, convert, `scanwaivers.mjs --findings <file>`. Red (exit 1): a finding with no
  waiver, one in production (waiver or not), an expired or malformed waiver, a scan that didn't run.
  The script only prints and exits; the install writes the daily job around it, on the scheduler the
  repo already uses (a GitHub Actions `schedule:` when `ci` is ticked, else a *Finish setup* item
  naming the job). A scanner or converter that exits 1 must not stop the job before `scanwaivers.mjs`
  runs. On exit 1 the job sends the `RED` lines to the owner, as one message a day, through the alert
  route (`ALERT_WEBHOOK` when Alerts is ticked, else the run log, which says *not delivered to a
  person*). Last, it ends red when the script did, whether or not the alert was delivered.

**G15. Insight: how the work is going, month by month** *(Sprint 4, BE-INSIGHT)*. Only the cards
ticked. Copied as they are from `template/harness/`; Node only. Each prints its measure and logs it
to the run log as `type: "kpi"`. A measure with no source says *not measured*, never 0.
- **Evidence report** (`evidence`; needs Alerts): copy `evidence.mjs` and `playbooks/evidence.md`.
  No settings: it reads the run log, git, the backlog and `STATUS.md`, and writes the month just
  ended against the one before to `harness/dashboard/evidence-YYYY-MM.md`. Bypasses and false
  positives need gates that log their runs (`type: "gate"`): *Finish setup: say which gates log
  their runs*. Wire: monthly; `--fresh` gives *evidence-fresh*.
- **Miss rate per gate** (`miss-rate`): copy `missrate.mjs` and `playbooks/miss-rate.md`. `ops.json`
  → `missRate`: `gates` (`[{ name, files: "<path regex>" }]`, from what each gate really covers;
  unknown: *Finish setup: name each gate and the code it guards*), `since: "180 days ago"`. It
  reads escapes from the *Escaped:* lessons (QA's Escaped defects). Wire: monthly, after the
  evidence report.
- **Backlog rates** (`rates`; needs Backlog): copy `rates.mjs` and `playbooks/rates.md`. No
  settings: the backlog file's git history, or a tracker export with `--export`. Wire: weekly; it
  flags opened outrunning closed three weeks running.
- **Review and retro** (`retro`; needs Backlog; *Q60*): copy `retro.mjs` and `playbooks/retro.md`.
  The period is the project's sprint or cycle when it has one, otherwise the week. Wire: a schedule
  at the period's end starts a session with the playbook: `retro.mjs --since … --until … --write`
  drafts `harness/retros/<end>.md` from git, the backlog, the run log and the lessons, the agent
  finishes it, and each proposed lesson goes to the Lesson agent as a draft. The PM adopts or
  drops each; nothing goes into the rules before it is adopted, and the owner may drop one after (2026-12-16).
- **Sprint close** (`sprint-close`; needs Backlog; *H51*): on by default. Copy `tidy.mjs` and
  `playbooks/sprint-close.md`, with tidy as part of it. In the app's Work screen the sprint block shows
  **Close sprint** (the playbook: review, retro, demo; the Reviewer agent accepts the items and the PM adopts the
  lessons), then, once the review shows that acceptance (or the owner's), **Merge and close**, run by the agent:
  `sprint/NN` into `develop` through a pull request with green CI (CI runs the checks), the next sprint branch made when its
  plan is confirmed, open pull requests moved to it, tidy, `sprint/NN` deleted, and a Left to decide
  card that informs; the next sprint doesn't wait on it. The owner can switch it off with a setting in
  git: `"sprintClose": "off"` in `harness/autonomy.json` (committed, so the team sees the change).

**G16. Build: the model seam** *(Sprint 4, BE-BUILD)*. Only the cards ticked, and only when the
design has a model step (or the work isn't code, for Surface adapters). Sign-off after the fact is the
exception: it has nothing to do with models and is asked in every install where it is ticked.
- **Model gateway** (`gateway`; pre-ticked on row H): copy `src/model/gateway.mjs`,
  `src/ops/runlog.mjs`, `gateway.mjs` and `playbooks/gateway.md`. `ops.json` → `gateway`: `shape`
  (`openai` or `anthropic`), `baseUrl`, `keyEnv` (the variable's name; the key itself is a *you*
  item), `model`, `dailyCapUsd`, `prices` (USD per million tokens, from the provider's price
  page). The cap comes from the designer's budget or the owner; neither: *Decide*. Wire: `node
  harness/bin/gateway.mjs` in CI with the other checks, red on any model call that goes around the
  gateway (*one-model-path*); the first refusal each day alerts.
- **Model tiers** (`tiers`; needs the gateway): copy `tiers.mjs` and `playbooks/tiers.md`, and write
  `harness/tiers.json`: `tiers` (each a `model` and the designer's class, *Haiku-class* /
  *Sonnet-class* / *Opus-class*) and `tasks` (each task kind → a tier). The owner confirming the
  table is a *Decide* item. Wire: a playbook that runs a model names its kind on a `Task kind:`
  line; `tiers.mjs` runs in CI; the gateway picks an explicit model, else the tier for the task
  kind, else `gateway.model`.
- **Read-back** (`readback`; pre-ticked on row L): copy `readback-check.mjs` and
  `playbooks/readback.md`. `harness/readback.json`: `steps` (each row-L step from the confirmed
  assessment), `log: "logs/readback.jsonl"`, `drafts: "harness/cases/drafts"`. The product's step
  logs a `reading` line when it shows its reading, an `answer` line (*confirmed* or *corrected*),
  and `{ type: "act", step, request }` when it acts: *Finish setup* until it does. Wire:
  `readback-check.mjs` in `check.mjs` and CI, red when a step acted with no reading shown first; a
  daily `--write` drafts a case from each answered reading. `AGENTS.md` gets: *the requester's
  correction outranks the reading*.
- **Surface adapters** (`surfaces`; when Step 0 says the work lives in scripts, a SaaS tool or a
  low-code tool): copy `surfaces.mjs` and `harness/surfaces/<kind>.md`, and write
  `harness/surfaces.json` from what the repo shows. What it can't tell (owners of low-code steps,
  checklist intervals, outside checks) is *Finish setup*. Wire: the scheduler calls `surfaces.mjs
  --run "<step>"` instead of the script; `surfaces.mjs` runs on the pulse schedule.
- **Sign-off after the fact** (`signoff`; optional; *H98, intake #33*; any repo, model step or not): ask
  *Can a risky change go live switched off?* (a feature flag or a pre-release). No: skip the card and keep the yes-before.
  Yes: copy `signoff.mjs`, `pr-review.mjs` and `merge.mjs` from `template/harness/bin/` byte for byte
  (the last two are the hourly job's review and merge; skip one already there), and write and commit
  `harness/signoffs.json`: `{ "windowHours": 24, "changes": [] }`. Each risky change gets an entry
  `{ id, risk, switchedOff, owner, shippedOn }`, `risk` one of `reversible`, `customer-facing`,
  `billing`, `irreversible`; one named owner per risky area (none named: the agent names a default,
  a *Decide* item). A switched-off reversible change with an owner nobody signs within the window is
  signed `{ by: "auto" }`; customer-facing and billing work never auto-signs; an irreversible act
  needs a recorded `yes { by, on }` before the work starts, and without one `signoff.mjs` is red,
  switched off or not; so is a settings typo (a `windowHours` that isn't a positive number, a `risk`
  outside the four, `changes` that isn't a list). Wire: `signoff.mjs` in CI with the other checks.
  The script only reads and writes `harness/signoffs.json`; the install writes the hourly job around
  it, on the scheduler the repo already uses (a GitHub Actions `schedule:` when `ci` is ticked, else a
  *Finish setup* item naming the job). Each run works on one branch, `work/signoffs`: when its pull
  request is open it checks that branch out and brings the base in (so a change already signed there
  is not signed again, and one added on the base since is read), else cuts it from the base. It runs
  `signoff.mjs --write` and keeps going on exit 1 (a red change must not stop the others'
  sign-offs). When the output has an `auto-signed` line, it commits `harness/signoffs.json` alone
  (`signoff: auto-signed <ids>`), pushes, opens the pull request if none is open (one at a time), and
  sends each `auto-signed` line to the owner through the alert route (`ALERT_WEBHOOK` when Alerts is
  ticked, else the run log, which says *not delivered to a person*). Then, whenever that pull request
  is open, signed this run or not, it runs the Reviewer (`pr-review.mjs`) and `merge.mjs` under the
  repo's `merge` rule, as any green reviewed pull request; a check still running, or a review or merge
  that failed, is tried again on the next run. Where that rule doesn't let an agent merge (base `main`
  or `master` always; `develop` unless `merge: "all"`; anything under `merge: "person"`), or the pull
  request is still open a day after it opened, it waits for a person and the alert says so, with its
  link: the sign-off counts once it merges. Last, the job ends red when the script did, so a red
  change still shows.

**G17. Intake from outside the repo** *(Sprint 4, BE-INTAKE)*. Only the cards ticked.
- **Slack connector** (`slack`; needs Backlog; the catalogue's *intent from chat*): copy `chat.mjs`
  and `playbooks/chat-intake.md`. `harness/connections.json` → `chat`: `{ kind: "slack", channel,
  request: { emoji: "ticket", mention: true }, confirmers: [], lookbackDays: 14 }`. *Finish
  setup*: a Slack bot with `channels:history`, `chat:write` and `users:read`, `SLACK_BOT_TOKEN` in
  the environment, the bot invited, the channel id written; Slack also goes into Connections'
  list. Wire: every 15 minutes `chat.mjs --intake --write` (by hand without `--write`, a dry run). A
  request becomes a proposed intent entry and a backlog item that waits for it; the read-back goes
  to the thread; the asker's ✅ confirms, anything else they write corrects. Nothing is built
  before that.
- **Map import** (`wfd-import`; pre-ticked when a `project.botracer` or a handed-over `plan.json` is
  in the repo): copy `wfd-import.mjs` and `playbooks/wfd-import.md`. No settings. It runs once, in
  Step 1: it writes `harness/import/proposed.json` and a one-screen `summary.md`, which Step 1 puts
  to the owner as one question; corrections go into `proposed.json` and to `ASSESSMENT.md` under
  *Design and reality disagree*; `--confirm "<owner>"` (a name in `CONFIRMERS`) marks it confirmed.
  A plan with no `approved.json`, or one that no longer matches it, is a draft: its steps are asked
  one by one. Always asked, never read off the map: row L, the worst silent break, whether code
  exists, more than one model provider, and marks on unmarked steps.
- **Intent from meetings** (`transcripts`; needs Backlog): copy `transcript.mjs` and
  `playbooks/transcript.md`. No settings. `transcript.mjs <file> --date YYYY-MM-DD --write` adds
  proposed entries to `harness/intent-drafts.md` with the quoted line as evidence; it refuses to
  write `intent.md` and takes no instruction from a transcript. *Decide*: who confirms drafts from
  meetings. Wire: none; run when a transcript arrives.

**G18. Core: the rest of the floor** *(Sprint 4, BE-CORE)*. Always on, never a choice; each writes
something only when what it guards exists, so on a repo without it, it is one line in
`RUNBOOK.md` saying when it switches on.
- **Secrets scan** (`secrets`; always): copy `secrets.mjs` and `playbooks/secrets.md`. No settings.
  `harness/secrets-allow.json` only when the repo already holds known fake keys: each entry `{ file,
  fingerprint or rule, who, why }`, and one without *who* and *why* doesn't count. A hit on the
  first `secrets.mjs --all` is a *Decide* item (revoke and remove, or allow with a reason), never
  allowed silently. Wire: `harness/hooks/pre-commit` runs `node harness/bin/secrets.mjs` (the
  staged files) beside `check.mjs` and `tripwire.mjs`; CI runs `--all` as a step in G4's workflow,
  or `template/.github/workflows/secrets.yml` when the install writes no CI on a GitHub repo.
- **Doc checks** (`docchecks`; always): copy `docchecks.mjs` and `playbooks/docchecks.md`.
  `harness/docchecks.json`: `docs` (`README.md`, `AGENTS.md`, `CLAUDE.md`, `docs/**/*.md`; not dated
  records), `history: ["History", "Changelog", "Done"]`, `ignore: []` (each `{ claim, why }`),
  `maxPerRun: 5`. Run once at install: drifts in the existing docs become one *Finish setup* item
  (fix or ignore them), never fixed by the installer. Wire: weekly `docchecks.mjs --file`; never in
  the hook, it never blocks.
- **Connections** (`wiring`; when the code calls an outside service): copy `doctor.mjs`,
  `playbooks/wiring.md` and `harness/connections.json`, one entry per service (from the SDK imports
  and the environment variables the code reads): `name`, `kind`, `owner`, `secrets` (variable
  **names** only), `health` (`{ url, expect }` or a command), `canary` (a small real call that exits
  0), `setup` (the steps a person follows). The installer never asks for or handles a secret: each
  is a *you* item. No owner or no health address: *Finish setup*; no canary yet: *Decide*. An empty
  list is red. Wire: hourly `doctor.mjs --alert`, daily `--canary`; *connections-healthy*.
- **Audit trail** (`audit`; row K): copy `src/ops/audit.mjs`, `src/ops/runlog.mjs`, `audit.mjs` and
  `playbooks/audit.md`. `harness/audit.json`: `owner` (a named person; none: *Decide*), `log`
  (`logs/audit.jsonl`, gitignored), `everyDays: 1`, `kinds` (each kind of personal data with its
  `days` and a `delete` command that runs with `RETENTION_CUTOFF` set and prints what it deleted). A
  kind with no period or no command is a *Decide* item, and `audit.mjs` stays red until each has
  one. Wire: the product calls `audit({ who, what, record, why })` on every read, export, change or
  delete of personal data (ids, not names); daily `audit.mjs --retention --apply`; CI `--verify`.
- **Replay in CI** (`replay-ci`; row J, and CI): copy `replay-ci.mjs`, `playbooks/replay-ci.md`, and
  `template/.github/workflows/replay.yml` to `.github/workflows/replay.yml`. `harness/replay.json`: `prompts`,
  `model`, `gateway` (globs from where the repo keeps them; unknown: *Finish setup*), `command:
  "node harness/bin/replay.mjs"`, `casesMin: 5`; the workflow's `paths` from the same globs; the
  model key a repository secret (*you*). Wire: CI runs `replay-ci.mjs <base>..<head> --run` on each
  push and pull request; the hook runs it without `--run`, as a gate. *cases-cover*.
- **Approval in chat** (`chat-approval`; row D, with the Slack connector): copy
  `playbooks/chat-approval.md` (and `chat.mjs`). `chat.approvals` (a channel or direct-message id),
  `chat.approvers: { "<step>": "<user id>" }`; who approves each D step is a *Decide* item. Wire:
  the step's approval check calls `chat.mjs --check <id>`; `--ask` writes a *not decided* entry to
  `harness/DECISIONS.md` until the named approver answers. Only their explicit approve counts.
- **Earned autonomy** (`earned`; an approval step that runs often): copy `earned.mjs` and
  `playbooks/earned.md`. `ops.json` → `earned`: `cleanRun: 20`, `sampleEvery: 5`. Each approval
  step records itself (`--record <kind> <run> <as-is|changed>`) and asks first (`--should-ask <kind>
  --run <id>`). *Decide*: which approvals may ever be sampled; the owner signs in
  `harness/autonomy.json`, the installer never does. Wire: daily `earned.mjs --alert --write`.

**G19. Triggered fix: a production error starts its own session** *(2026-12-03, Kimmo; Q62)*. Only
when the `autofix` card is ticked, which needs the loop (G11), triage (G12) and CI on GitHub.
Copied **as they are** from `template/`, like G13's scripts:
- **`harness/bin/autofix.mjs`** and **`harness/playbooks/autofix.md`**.
- **`.github/workflows/autofix.yml`** from `template/.github/workflows/autofix.yml`. Fill in three
  marked lines and nothing else: the base branch (`BASE`), the install line of the confirmed agent
  (`AGENT`, from `autonomy.json` → `agent`), and the secret **names** the agent and triage read
  (`AGENT KEY`, `TRACKER`). Never a value.
- **`harness/autofix.json`**: `base` (as `autonomy.json`), `remote: "origin"`, `backlog` (G8's
  path), `triage: "node harness/bin/triage.mjs --write"`, `loop: "node harness/bin/loop.mjs
  --once"`, `pr: "gh"`, `monthlyCapUsd: 20`, `paused: false`. The cap is under *what I set by
  default*; the owner changes it.
- **The loop reads `LOOP_BASE`, `LOOP_ONLY` and `LOOP_ITEM_MINUTES`** (G11). An install whose `loop.mjs`
  predates them gets them added; `autofix.mjs` refuses nothing, but without the first two the loop would land on
  the base, and without the last (90 minutes for the ticket) a long fix is killed by the CI job instead of parked.
- ***Finish setup* items for *you***: the agent's key and the tracker's read token as repository
  secrets; `AUTOFIX_TOKEN` (a fine-grained or GitHub App token with contents and pull-request
  write), without which GitHub runs no CI on the pull requests it opens; and, for errors to start
  it at once, the tracker's webhook relayed as a `repository_dispatch` of type `error-reported`
  (until then the hourly schedule picks them up).
- **It never merges.** The workflow can push `fix/<id>` branches and open pull requests; a named
  person merges. `RUNBOOK.md` names how to pause it (`paused` in `autofix.json`) and says the
  cap is the owner's.
- A dry run at install (`node harness/bin/autofix.mjs`) shows what it would take; its output goes
  in the hand-over.

What it doesn't get on day one: cases (nothing runs; Step 2's *no cases yet*
holds), `replay.mjs`, a model gateway, traces beyond the cost lines. The
projection says when those arrive, and the tripwires make sure they're not
skipped.

## Step 2 — Baseline

Record how things behave **today**, before changing anything.

**Order** *(N125 i)*: write item 4, the *before* row, first. It measures what is there, so
nothing else the install adds (the cases, `replay.mjs`) comes before it. Then items 1 to 3.

1. **Cases.** Collect 5–10 real examples with **human-confirmed** correct
   outcomes. Write them to `harness/cases/`, with a small `replay.mjs` that
   runs them. This is the one step the installer cannot do alone: it drafts
   the cases, a human marks what is correct. **With zero confirmed cases replay exits 0** and
   says *0 confirmed cases, nothing replayed (n drafts waiting)*. That's a measured outcome,
   not a skipped check, so rule 6 holds; and the case that matters, a model call with too few
   confirmed cases, is row C's tripwire's job, which blocks. Otherwise a switched-on hook would
   block every commit while the cases wait in drafts *(After the N14 fix)*.
   **Cases belong to every baseline, model call or not.** They are how
   "before" gets compared with "after" (BUILD-METHOD, step 2). Row C doesn't
   decide *whether* there are cases. It decides how strict they are: with a
   model call, `CASES_MIN` is binding and replay runs on every model or prompt
   change. Without one, collect what exists; fewer than `CASES_MIN` is
   recorded, not a stall. **If nothing runs yet** (an empty repo), there are
   no cases: record *no cases yet*, draft none, and write no replay script.
   **Drafts.** Cases the installer drafts (boundaries, edge cases) are
   questions, not cases. Put each one so a human can check it: the input, the
   expected figure, and the arithmetic or rule that gives it. Ask "is this
   right?", not "confirm case 4". Only the owner, or someone they named in
   Step 0, can confirm. The installer's own reading of a doc or rule never
   counts as confirmation, and nor does a figure a doc says was "checked" by
   nobody named: put it to the owner like any other draft, citing the doc.
   **One case format** *(N30)*, so replay, tripwires and `status.mjs` agree:
   one JSON file per case, `harness/cases/<id>.json`, with at least `id`,
   `input`, `expected`, `why` (the rule or arithmetic that gives it),
   `confirmedBy` (a human named in Step 0) and `confirmedOn` (a date). A
   draft has the same shape, with `confirmedBy` empty, in
   `harness/cases/drafts/`. A case counts as confirmed only outside
   `drafts/` and with `confirmedBy` set. Extra fields are fine.
   Drafts nobody confirms go in `harness/cases/drafts/`, never beside
   confirmed cases; a confirmed one moves out with `git mv`. Replay counts
   drafts but never gates on them. They stay open, listed in `RUNBOOK.md`
   with who can close them, and the install finishes with them open. A draft the owner
   answered *I don't know* to isn't put to them again, not even at hand-over: ask once
   who else, or what source, could judge it, and record the answer beside the draft
   *(N7; came back on `single-file`, 2026-10-08)*. A draft that shows the target getting something
   wrong is a **suspected defect**: record it in `METRICS.md`; don't fix it
   and don't gate on it.
   **A confirmed case doesn't change under the code** *(N127)*. Replay trusts the files in
   `harness/cases/`, so a commit that edits a case to fit the code goes green. Where a base
   ref exists (CI on a pull request, the loop's tripwire), `replay.mjs --base <ref>` (the
   check lives in `cases.mjs`, so tripwire and replay agree) lists every confirmed case that
   is changed or deleted against the base, and fails with *confirmed case changed: <id>*
   unless the same diff also changes its `confirmedBy` or `confirmedOn` to a named person, the PM agent or the Reviewer agent, never the session
   that changed the case (2026-12-16; the check's code follows in H85).
   Added cases and drafts moving out pass. With no base, as in the hook, it checks nothing and
   says *no base: cases not compared*; `RUNBOOK.md` says so too, and where CI doesn't run the
   gates, nothing guards the cases.
2. **Ratchet: only where code exists** (row I). If there is code for the
   workflow's steps, write `harness/bin/ratchet.mjs` for this target (Step 4,
   row I, says what it checks), then run it with `--freeze`. If there is no
   code yet, write nothing and record *no ratchet: no code yet* in
   `RUNBOOK.md`. (On greenfield the skeleton is code: the runbook says
   *ratchet frozen at zero violations*, from G2, not this *(N70)*.) Today's violations
   become known debt; only new ones will block. A ratchet needs something
   that **lists** findings (a linter, a type checker, a rule check). If
   nothing available lists findings, or the list is empty at freeze, the
   ratchet has nothing to hold. Then say so in `RUNBOOK.md`, in plain words
   and with the reason: *ratchet inactive: gate only*. Never let an empty
   baseline file suggest coverage that isn't there.
3. **Numbers.** Cost per run, error rate, manual effort — whatever exists. If
   nothing exists, record that; "unknown" is a legitimate baseline value and a
   finding in its own right.
4. **Status: the "before" row.** Before writing anything else into the
   target (the `harness/*.md` notes and `intent.md` from Steps 0–1 don't
   count: the row measures what's there, so *intent built* and *decisions open* may already be non-zero, and that's true, not a gap *(N83)*; nor do the shared
   modules `cases.mjs` and `signs.mjs`, which `status.mjs` imports and which
   measure nothing, so they may come first *(N72)*) *(N29, N70)*, write `harness/bin/status.mjs` and run it with
   `--record "before install"`. It **measures** the repo, never asserts:
   code (source and test files), the gates and whether each passes now
   (the gates are `check.mjs`, `tripwire.mjs`, and `replay.mjs`,
   `ratchet.mjs` and each `approval-check-<step>.mjs` where written; not `prove.mjs`,
   not `status.mjs`, `measure.mjs` or `dashboard.mjs`, not shared modules like `cases.mjs`) *(N47)*, hook on or off (`core.hooksPath`), CI workflow and remote,
   agent rules file, confirmed and draft cases, backlog items open and done,
   lesson rows, and the verdict line from `METRICS.md`. Anything absent reads
   *none* or *off*, not blank. Times are UTC, and `STATUS.md` says so *(N48)*.
   It appends one dated row to `STATUS.md` at the
   repo root, with the event name, and prints the same row. **Columns, fixed** *(N74)*, in this order, so `status.mjs` and
   the dashboard parse one format: `date (UTC)`, `event`, `code`, `gates`,
   `hook`, `ci`, `rules`, `cases confirmed`, `cases draft`, `backlog open`,
   `backlog done`, `setup open`, `lessons`, `decisions open`, `intent built`,
   `model calls`, `run signs`, `alert route`, `cost lines`, `autonomy`, `loop merged`, `verdict` *(N84, N92; the two loop columns v1)*: `autonomy` is `off` or `level n` (`, paused`), `loop merged` is `n (m parked)` counted from the loop's commits; the `gates` cell reads `n of m green` plus `(w warnings)` for the tripwire's open warnings. Cell formats:
   `backlog open` and `backlog done` as `build n, harden n, decide n`;
   `lessons` as `n (g gated)`; `decisions open` as `n (S2 row D approval, …)`
   so the action can name them; an *accept the risk* with no revisit date **counts as open**
   and is named `S1 revisit date` *(Kimmo, 2026-10-02)*: an accepted risk nobody will look at
   again is not decided; `alert route` as `stderr` or `webhook,
   tested <date>` or `webhook, untested`; `model calls` and `run signs` as
   *none* or the count; `code` as `none` or `n source, m test` files, counted by walking the
   filesystem (skipping `node_modules/`, `.git/` and ignored output folders), never `git
   ls-files`, so it reads the same in a copy with no git; `ci` as `none`, `workflow, no remote`
   or `workflow, remote <name>` *(N107)*. The dashboard (5, below) reads these columns as they are. *Intent built* counts done Build items against intent entries,
   so with no backlog it's *0 of n*, and `intent.md` needs no special case
   *(N73)*. **Brownfield** *(N125 c)*: `intent.md` and `backlog.md` exist only where Steps 0–1
   wrote them. Without `backlog.md`, `backlog open`, `backlog done` and `intent built` read
   *n/a*, `backlog-moving` and `intent-built` are *not yet needed*, and open *Finish setup*
   items are counted from the `# Finish setup` section of `RUNBOOK.md`. Without `intent.md`,
   `intent built` reads *n/a*. Without
   `--record` it only prints, and `--json` prints the same measured row as one JSON object
   keyed by the column names, for `measure.mjs`. It's a report, not a gate: it exits 0 once it
   has measured, whatever it finds (and it runs the gates, so it follows
   rule 6). `STATUS.md` belongs to the owner and stays if the layer is
   removed: it's the project's tracking, starting from this row. It says at the top that it's
   generated, never edited by hand, and which script makes it. `status.mjs` writes no HTML: the
   page is the dashboard's *(v1, Kimmo 2026-10-03: the dashboard replaces `STATUS.html`)*.
5. **The dashboard** *(v1, Kimmo 2026-10-03: "a dashboard concept that gathers KPIs for the
   installed harness, measures them, and displays them as HTML on demand")*. Three parts in
   `harness/dashboard/` and `harness/bin/`, written at every level **when the `kpis` card is on** *(N126; the
   status ledger above is the safety floor and is written either way, so on greenfield these files
   are written after Step 3's picker, with the G-steps)*:
   - **`harness/dashboard/kpis.json`: which KPIs, and their targets.** Botracer's fixed
     catalogue below, every id listed once, so projects stay comparable. The file is an object,
     `{ "note": "<one line>", "kpis": [ … ] }`, never a bare list. Each entry in `kpis`: `id`,
     `group`, `question`, `on` (true or false; false needs a `why`), `target`, `provisional`
     (true while the target is a guess). The installer turns each one on or off for this
     install (the loop's KPIs are off at level 0: *why: level 0, no loop*) and writes the
     catalogue's targets. The owner tunes targets and `on` there, and nowhere else; it's under
     `harness/`, so the loop's guard parks any item that touches it. Targets are words, one of:
     `all`, `on`, `0`, `rising`, `falling`, `>= <n>%`, `<= <n>%`, `<= <n> days`,
     `<= <n> min`, `<= $<n>`, or `""` for *no target yet*. An id the catalogue doesn't know is
     shown as *no data: unknown KPI*, never dropped.
   - **`harness/bin/measure.mjs`: measures them, now.** It runs `status.mjs --json` for the
     current row (so it measures, never asserts, and follows rule 6 the same way), reads
     `STATUS.md`'s rows for the trend, `git log` for the loop's `done` and `parked` commits
     (G11 step 7 writes their counts in the body), the ops log (`OPS_LOG` first, as `log.ts`
     resolves it) and `backlog.md`. It writes `harness/dashboard/measures.json`: `measuredAt`
     (UTC), the commit, the level, and per KPI `id`, `group`, `question`, `now` (in words),
     `value` (a number or null; a KPI measured as a share, whose target reads `>= <n>%` or
     `<= <n>%`, has its value in percent, 0 to 100, so 1 of 1 is 100, not 1), `target`, `provisional`, `status`, `action`, and `series`
     (`[{ at, value }]`, oldest first, one point per `STATUS.md` row or loop commit). It also
     appends the KPI values to `harness/dashboard/history.jsonl`, so measures with no
     `STATUS.md` column (alerts, errors) get a trend too. Both files are gitignored (the install
     adds `harness/dashboard/measures.json`, `history.jsonl`, `checks.jsonl`, `effort.jsonl`, `index.html` and `sprint.json` to
     `.gitignore`, on brownfield too; with the `report` card also `weekly.json` and `weekly.html`): they are
     regenerated, and the loop needs a clean tree. It prints the scorecard as text, worst first,
     ending on one line: *n on track, m off track, k calibrating, j no data, i not yet needed*.
     A report, not a gate: exit 0 once it has measured, 1 only if it can't.
   - **`harness/bin/dashboard.mjs`: displays them, on demand.** **Copied, never written by
     hand** *(Q54, 2026-11-28)*: copy `dashboard.mjs`, `page.mjs`, `sprint.mjs` and
     `sprint-tab.mjs` from the installer's `template/harness/bin/` into `harness/bin/`, byte for
     byte. They are the scripts Botracer runs on itself, and an upgrade recognises them by
     comparing with the template at `installedWith.rev`. Don't edit them for this target: they
     find the backlog and intent where `choices.json` says (G8), else `backlog.md` and
     `intent.md` at the root. What follows is what they do, so you can check the page.
     Reads `measures.json` and
     `STATUS.md` and writes `harness/dashboard/index.html` (gitignored), then prints its path.
     The page has two tabs: **Health** (below) and **Plan** (`sprint.mjs`: the goals in
     `intent.md`, each state counted from the backlog items that cite it, then the backlog in plain
     words: what's next, what waits for a decision, what's done; written to `sprint.json`).
     With no `measures.json` it says *run measure.mjs first* and exits 1. One self-contained
     page: no external scripts, fonts or requests; light and dark; at phone width nothing
     scrolls sideways and a status word never breaks across lines *(N117)*. It says at the top that it's
     generated, by which scripts, and when it was measured; a small inline script shows how
     long ago **when viewed**, so a page nobody refreshes reads as stale, not as fine *(N75)*.
     Drawn in Signage (`design/concept/`, Q43), with system fonts as the fallback so nothing loads from outside. Above the scorecard, the roadmap (Q41): `harness/intent.md`'s entries in order, each state counted from the Build items in `harness/backlog.md` that cite it (a link instead, when `choices.json` names a `roadmap` tool); below it, the modules band from `choices.json` (each module's cards, on or off, waivers marked, Core as the floor).
     It shows:
     - **The scorecard, worst first**: *off track*, *no data*, *calibrating*, *on track*. Each KPI is its question, its group, its value now, the target (marked
       *provisional* where it's a guess), its status, a small inline SVG trend of its series,
       and **one action** when it isn't on track. Read the slope, not any single value.
       KPIs that are *not yet needed* are not drawn *(N125 d, e)*: one line at the foot says how
       many are hidden and names each with what would bring it in. `measures.json` still carries
       them, so none is dropped.
     - **Every `STATUS.md` row** as a table, *before install* first, so the starting point
       stays on the page however long the project runs.
     - **Nothing that wasn't measured.** Every number comes from `measures.json` or a
       `STATUS.md` row.

     On day one most of it reads *no data*, *calibrating* or *not yet needed*, and that's the
     point: it records where the project started.
   - **The map** *(v1, Kimmo 2026-10-03: "it shows what kind of harness is currently installed,
     and you can click on some main workflows to see which parts of the harness are
     involved")*. A second view on the same page, beside the scorecard.
     - **`harness/dashboard/map.json`**, written by the installer from what it wrote:
       - `lanes`: *intent*, *build*, *verify*, *run*, *learn*, in that order, and `bottom`:
         *learn*, the lane drawn as a full-width row under the others, because it feeds back into
         every lane rather than following *run* (Q59).
       - `parts`: one per component of this install, each with `id`, `lane`, `title`, `who`
         (who does the work there: `person`, `agent`, `machine`, one or more), `plain` (one
         sentence for someone seeing the map for the first time: no file names, no jargon),
         `what` (what it does here, in the project's words: its steps, its owner), `files` (the
         paths that make it up), and `kpis` (the catalogue ids it moves) *(N118)*. The
         catalogue of parts: intent and backlog, the PM, agent rules, gates
         (`check.mjs`), tripwires, hook, CI, the ratchet, cases and replay, each step's
         approval check, the loop, the guard, the reviewer, the ops seam (`log.ts`,
         `alert.ts`, `cost.ts`), the error seam and triage, the report, lessons, status, the
         dashboard. Only what this install has; a part the level doesn't need is listed with
         `files: []` and `why` (*level 0: no loop*), so the map shows what isn't there too.
       - `journeys`: the main workflows, each an `id`, a `name`, one-sentence `summary`, and
         `steps` (`[from, to, label, what happens]`, part ids). The catalogue: *an idea becomes
         code* (PM → intent confirmed → backlog → loop or session: test first, implement,
         gates, guard, review → merged, status row); *a commit* (hook → check → tripwire, worst
         tests, approval checks); *a correction becomes a gate* (lesson → `LESSONS.md` → rule →
         gate → `prove.mjs` seed); *an error comes back* (ops log or tracker → triage → `E-`
         item → loop → fixed with a test); *a failure reaches a person* (alert → route →
         delivered line → report); *the weekly report*; *measuring* (`status.mjs` → `measure.mjs`
         → `dashboard.mjs`). At level 0 the loop steps read *a session*. A journey through a
         part that isn't installed still shows, with that step marked *not installed*.
     - **The page draws it**: first a short *how to read this* for a first-time reader (what the
       harness is for, one line per lane, and what *person*, *agent* and *machine* mean), then
       the lanes as columns of boxes (the `bottom` lane as one row under them all), each with its title, `plain` sentence and `who`; click a
       journey and its parts light up, the rest dim, and a numbered wire runs from box to box for
       each step, in step order; its steps are listed with their labels, and picking a step or
       its number brings that wire forward with its label; click a part for its `plain` sentence,
       who does it, `what`, its files, and its KPIs' current status from `measures.json`. A box
       whose `files` are missing on disk is drawn as *missing*: `dashboard.mjs` checks every
       path, so the map, too, says only what's measured. Same rules as the page: inline, no
       requests, light and dark, phone width.
     - The map changes when the harness does: whoever adds or removes a part (a rerun, a level
       change, a lesson that adds a gate) updates `map.json` in the same commit. A new part or
       journey kind is a catalogue change, for the gap log.
   - **The `measure` helper**: `harness/playbooks/measure.md` runs `measure.mjs`, then
     `dashboard.mjs`, and reports the summary line and the page's path. It changes nothing
     else: no backlog items, no targets *(Kimmo 2026-10-03: "a skill that just runs measures and
     updates the dashboard")*. It's written at every level, even if the owner declined the
     other helpers, because it's how the dashboard is refreshed; `AGENTS.md` lists it, and
     Claude Code gets it as a skill (`.claude/skills/measure/SKILL.md`, or under
     `harness/adapters/` when `.claude/` is protected, G9).

   **Statuses**, in these words: *on track*, *off track*, *calibrating* (a `rising` or
   `falling` target with fewer than three points, a loop KPI with fewer than three items, or no
   target set yet), *no data* (nothing to measure yet; the
   action says what would produce it), *not yet needed* (the row or level that would need it
   hasn't fired). **The v1 catalogue** (*lvl 1+*: on only at level 1 and up):

   | id | group | question | measured as | target |
   |---|---|---|---|---|
   | `gates-green` | discipline | Do the gates pass? | green gates of all gates | `all` |
   | `hook-on` | discipline | Is the hook on? | `core.hooksPath` | `on` |
   | `lessons-gated` | discipline | Do lessons become gates? | lessons with a gate, of all; none: *no data* | `>= 80%` |
   | `worst-guarded` | discipline | Is each step's worst break tested? | steps with code in `src/` that have a `worst-<step>:` test, of those steps (`signs.mjs`'s `WORST`); no step code: *not yet needed* | `all` |
   | `backlog-moving` | delivery | Is the backlog moving? | items done since the previous row | `rising` |
   | `intent-built` | delivery | Is the intent getting built? | entries with a done Build item, of all; none done: *no data* | `rising` |
   | `loop-first-try` | delivery, lvl 1+ | Does the loop get items right first time? | merged on attempt 1, of the last 20 items it took | `>= 70%`, provisional |
   | `loop-parked` | delivery, lvl 1+ | How often does the loop give up? | parked, of the last 20 items it took | `<= 30%`, provisional |
   | `loop-minutes` | delivery, lvl 1+ | How long does an item take? | median minutes per merged item, last 20 | `<= 15 min` (a small item, well inside the 60 minutes one building step gets), provisional |
   | `review-findings` | quality, lvl 1+ | Does the review keep finding things? | R items filed per merged item, last 20; `review: "off"`: *not yet needed* | `falling` |
   | `open-errors` | quality | Are errors getting fixed? | open `E-` items; no run sign: *not yet needed* | `0` |
   | `cases-cover` | quality | Are model steps covered by cases? | confirmed cases against `CASES_MIN`; no model call: *not yet needed* | `>= 100%` |
   | `alert-route` | run | Would a failure reach a person? | route and when last tested; no run sign: *not yet needed* | `on` (a real route, tested) |
   | `alerts-delivered` | run | Did alerts reach a person? | `delivered: true` of all alert lines, last 30 days; none: *no data* | `all` |
   | `cost-known` | run | Do we know what a run costs? | cost lines in the ops log; no model call: *not yet needed* | `all` model calls recorded |
   | `loop-spend` | run, lvl 1+ | What does an item cost? | median spend per merged item, last 20 (*not reported* items left out) | `""` until the owner sets one |
   | `decisions-open` | attention | Are decisions waiting on the owner? | open `DECISIONS.md` entries, undated acceptances included; the action names them *(N62)* | `0` |
   | `setup-open` | attention | Is setup finished? | open *Finish setup* items | `0` |
   | `drafts-waiting` | attention | Are case drafts waiting for a person? | drafts in `harness/cases/drafts/`, counted with or without a model call; no drafts folder: *not yet needed* *(N125 f)* | `0` |
   | `status-fresh` | attention | Is the status being recorded? | days since the last row, recomputed by the page when viewed *(N75)* | `<= 8 days`, provisional |

   A new KPI is a change to Botracer's catalogue, not to one install: an owner who wants one
   says so, and it goes to the gap log.

**Stop point:** assess + baseline in **≤2 days**. Longer means the method is too
heavy, not that the target is unusual.

## Step 3 — Level

For each step of the workflow, look up `LEVEL-TABLE.md`:

- risk marks (asked in Step 1) · attended? · model call? · volume · budget
- write the fired rows and the resulting level into `harness/LEVELS.md`

**The level is per step.** A workflow mixing L0 and L1 is the normal case.

**Its input is a person, attending** *(GAP-09, Kimmo 2026-10-02)*. With no marks the table
returns a question per step, never a level, so the marks, *attended* and volume come from the
owner (or the person they named) in this conversation. A handed-over design (`plan.json`, Step
1 → *When a design was handed over*) or a `map.json`, where one exists, is read first and its
facts put to that person to confirm; it never stands in for them. The levels use the values the
owner confirmed, and a step where they corrected the design gets the corrected value's rows
(a design that says *reviewed* and an owner who says *small ones go out unreviewed* fires row D).
`LEVELS.md` names, per step, whether its inputs came *from the design, confirmed* or *asked*.

**When the owner can't give the marks, the install goes on** *(N161, 2026-11-15)*. If the owner
answers "I don't know" or "ask me later", ask once more in the confirmation batch and no more.
After that, the step stays **unlevelled**: `LEVELS.md` says *no level yet, the marks are not
stated* and lists the marks it is waiting for. No row fires, nothing is inferred, and nothing is
treated as safe. Steps 3 to 6 continue: the picker, the Core floor, the baseline, prove and the
hand-over do not depend on a level. The hand-over lists the missing marks under *open
decisions*. Stopping the install is never the answer to missing marks: a layer with an
unlevelled step catches more than no layer at all.

**Test bed 2 (Trial-B)** *(target note)*:
- **Where replay ran.** One trial ships on a small server; the install runs on a local
  clone with seed data. The replay suite records which of the two it ran against in every
  result, so a green on the clone is never read as a green in production (GAP-02).
- **The Level step:** the owner attends, as above. No `map.json` pre-fill is required.
- **The answer key is never an input.** `docs/testbeds/` stays out of the sandbox; a different
  session scores the run against it.

**No steps yet (an empty repo):** look up the **planned** steps instead and
write them to `LEVELS.md` as a *projection, not applied*: the rows that
would fire per planned step, the projected level, and for each row whether a
tripwire (G3) guards it, a rule (G5) covers it, or nothing does yet. It is
replaced at the first-code rerun.

### The picker *(N126, Kimmo 2026-10-10; design: `docs/INSTALL-PICKER.md`)*

Before anything below is written, the owner sees the parts the install would put in their
repo and ticks what they want. **Nothing is written until they have answered.** The answer goes
to `harness/choices.json`; Step 4, G3–G12, Step 5 and Step 6 do exactly what it lists.

**Read the modules first.** The cards and their modules come from `plugin/modules/*/module.json`
in this plugin (each card's `id`, `name`, `needs`, `state`; a card or module with
`"state": "coming"` is shown but can't be ticked). The installer never makes up a card or moves
one to another module.

**Put it in one message**: one line per module, with its parts indented under it. Each part line
has its tick, who does the work (you, an AI agent, a script, a service) and what it does. Use
plain words: no row letters, and no file paths on the card (paths go under *what it puts in the
repo*, if the owner asks).

```
Intake: turns what people ask for into work that can be built
  [x] Backlog: ...        [x] PM: ...        [ ] Slack connector
  [ ] Map import  [ ] Intent from meetings
Build: ...
  [x] Developer  [x] Reviewer  [ ] Dev session workflow  [ ] GitHub Actions
  [ ] Model gateway  [ ] Model tiers  [ ] Read-back  [ ] Surface adapters  [ ] Sign-off after the fact
Watch: ...
  [x] Alerts + run log (needed by your design)  [ ] Error tracking  [ ] Triage agent
  [ ] Pulse checks  [ ] Cross-checks  [ ] Traces  [ ] Run agents  [ ] Planned vs actual cost
  [ ] Registry  [ ] Scan waivers that run out
Insight: ...
  [x] KPI dashboard  [ ] Weekly report  [ ] Evidence report  [ ] Miss rate per gate
  [ ] Backlog rates  [x] Review and retro  [x] Sprint close
QA: tries to break the product from outside, without reading the code
  [x] Smoke gate  [ ] Test-failure triage  [ ] Black-box tester  [ ] Scripted flows  [ ] Watchdog
  [ ] Nightly explorer  [ ] AI record access
```

Each module's line is the `sentence` from its manifest. A module counts as on when any of its
parts is ticked; it has no tick of its own. Then give **Core in one sentence**. Core is the floor,
always on, never a choice. It holds the agent instructions, the lesson agent, the off switch and
runbook, commit checks with the secrets scan, examples and proof, the status ledger, replay on
model changes (needed for a model step, or for the workflow part), and the tripwires; and, each
only when what it guards exists (G18): doc checks, connections, the audit trail (row K), replay in
CI (row J), approval in chat (row D with Slack) and earned autonomy. Approval before money moves
isn't built yet: say so, and that it stays a *Decide* item with a warning.

| Part (key, module) | Pre-ticked when |
|---|---|
| Backlog (`backlog`, intake), PM (`pm`, intake) | *Recommended*; new repo and existing code. On existing code, say which files it would use or add to (G8 *On existing code*) |
| Developer (`dev`, build), Reviewer (`reviewer`, build) | *Recommended* |
| Dev session workflow (`workflow`, build) | the owner chose autonomy level 1 or more in Step 0 |
| GitHub Actions (`ci`, build) | there is a CI host and Step 0 allows it. It is Step 4's CI wiring |
| Alerts + run log (`alerts`, watch) | a step runs unattended (rows F or G): *needed by your design* |
| Error tracking (`tracker`, watch), Triage agent (`triage`, watch) | the owner picked a tracker in Step 0. It is one part whichever tool they picked: Sentry, Rollbar, GlitchTip or their own (e.g. Better Stack) |
| KPI dashboard (`kpis`, insight) | *Recommended* |
| Weekly report (`report`, insight) | Alerts is ticked and the owner wants a weekly summary; *Everything in v1* |
| Smoke gate (`smoke`, qa) | the repo has tests, or it's a new repo (the gate starts with the suite): *Recommended* |
| Test-failure triage (`testtriage`, qa) | Smoke gate is ticked and Backlog is; *Everything in v1* |
| Black-box tester (`blackbox`, qa) | Backlog is ticked and the product has a way in (a URL, a command); *Everything in v1* |
| Scripted flows (`flows`, qa) | the product has a web surface; *Everything in v1* |
| Nightly explorer (`explorer`, qa) | Backlog is ticked and the product has a way in; *Everything in v1* |
| Watchdog (`watchdog`, qa) | a helper runs on its own (Dev session workflow or Triage agent ticked); *Everything in v1* |
| AI record access (`toolids`, qa) | the owner says the product gives an AI model tools that read or change records |
| Pulse checks (`pulse`, watch) | Alerts is ticked and something runs live (an address users reach, or backups); *Everything in v1* |
| Cross-checks (`crosschecks`, watch) | the owner keeps tickets in a tracker beside GitHub, or specs in a shared folder the repo's docs copy |
| Traces (`traces`, watch) | row F: something runs unattended at or above the traced volume |
| Run agents (`runagents`, watch) | the product runs live with model calls or outside connections; *Everything in v1* |
| Planned vs actual cost (`cost-loop`, watch) | a costed Workflow Designer map is in the repo |
| Registry (`registry`, watch) | the owner names a costly set (scheduled jobs, cloud resources, model endpoints, keys) |
| Scan waivers that run out (`scanwaivers`, watch) | the owner says a dependency or image scan is red today |
| Slack connector (`slack`, intake) | the team says it asks for work in Slack |
| Map import (`wfd-import`, intake) | a `project.botracer` or a handed-over `plan.json` is in the repo |
| Intent from meetings (`transcripts`, intake) | the owner says meetings are recorded or transcribed |
| Model gateway (`gateway`, build) | row H: model calls at volume or at budget, or more than one provider |
| Model tiers (`tiers`, build) | the gateway is ticked and more than one kind of model task is planned |
| Read-back (`readback`, build) | row L: a model acts on a person's free-text request |
| Surface adapters (`surfaces`, build) | Step 0 says the work lives in scripts, a SaaS tool or a low-code tool |
| Sign-off after the fact (`signoff`, build) | the owner says a risky change can go live switched off (a feature flag or a pre-release) |
| Evidence report (`evidence`, insight) | a retainer, or the owner asks for proof of value |
| Miss rate per gate (`miss-rate`, insight) | existing code with history (escaped defects are counted) |
| Backlog rates (`rates`, insight) | the backlog has a few weeks of history, or a tracker export; *Everything in v1* |
| Review and retro (`retro`, insight) | *Recommended* (Q60): on by default |
| Sprint close (`sprint-close`, insight) | *Recommended* (H51): on by default; off by `"sprintClose": "off"` in `harness/autonomy.json` |
| Any card still marked *coming* in its manifest | never: show it as *coming*, not selectable |

Offer these presets by name:
- *Safety floor only*: Core only.
- *Recommended*: Intake (Backlog, PM), Build (Developer, Reviewer), QA's Smoke gate, Watch's
  Alerts when rows F or G fire, and Insight's KPI dashboard, Review and retro, and Sprint close.
- *Everything in v1*: every built part.

Tick from what Step 0 and the fired rows already established. **Do not ask again** what the
owner already answered. Ask for all their changes in one turn.

**Rules for the answer.**
- Ticking a part also ticks what its `needs` lists, in any module, and you say *also added*.
  Today: Developer needs Backlog; Workflow needs Backlog, Developer and Reviewer; Error tracking
  needs Alerts; Triage needs Alerts and Backlog; the Weekly report needs Alerts; Test-failure
  triage needs Backlog; the Black-box tester needs Backlog; the Watchdog needs Alerts; the Nightly explorer needs Backlog; Pulse checks need Alerts; Cross-checks need Backlog and Connections (Core); Traces, Registry, Planned vs actual cost and the Evidence report need Alerts; Run agents need the Watchdog; Model tiers need the gateway; the Slack connector, Intent from meetings, Backlog rates, Review and retro and Sprint close need Backlog.
- Unticking a part that others need: say what goes with it first, and wait for the owner.
- A card the design needs (Alerts when rows F or G fired) can be unticked, and that is a
  **waiver** *(N35)*: who, why, and a date to look again. Ask for all three; none is invented.
  Write it to `choices.json` and to the install's decision for that row (the RUN entry in
  `harness/DECISIONS.md`, so the run tripwire reads *risk accepted by <name>*), and the tripwire **warns, never
  blocks**. `RUNBOOK.md` lists every waiver with its revisit date.
- Unpicked means absent. Nothing for an unpicked part is written, not even empty. A step the
  owner skips is not a gap in the install; a waived row is a blind spot, and Step 5 says so.
- Tool adapters follow the coding tools named in Step 0. They are never a card.

**`harness/choices.json`, version 2.** Write it at this step, before the first G-step. Each card
sits under the module its manifest names (`docs/MODULES.md` → *What `choices.json` records per
module*):

```json
{
  "version": 2,
  "mode": "greenfield",
  "decidedBy": "<the named owner>",
  "decidedOn": "<today, YYYY-MM-DD>",
  "core": {
    "rules":  { "on": true, "why": "always" },
    "lesson": { "on": true, "why": "always" }, "docchecks": { "on": true, "why": "always" },
    "secrets": { "on": true, "why": "always" }, "wiring": { "on": true, "why": "always" },
    "audit": { "on": true, "why": "always" }, "replay-ci": { "on": true, "why": "always" },
    "chat-approval": { "on": true, "why": "always" }, "earned": { "on": true, "why": "always" },
    "safety": { "off": "on", "checks": "on", "cases": "on", "status": "on",
                "replay": "on", "tripwire": "on", "approval": "notInV1" }
  },
  "modules": {
    "intake":  { "backlog": { "on": true }, "pm": { "on": true },
                 "slack": { "on": false }, "wfd-import": { "on": false },
                 "transcripts": { "on": false }, "github-issues": { "on": false } },
    "build":   { "dev": { "on": true }, "reviewer": { "on": true },
                 "workflow": { "on": false }, "ci": { "on": true },
                 "gateway": { "on": false }, "tiers": { "on": false },
                 "readback": { "on": false }, "surfaces": { "on": false },
                 "signoff": { "on": false }, "autofix": { "on": false } },
    "qa":      { "smoke": { "on": true }, "testtriage": { "on": false },
                 "blackbox": { "on": false }, "flows": { "on": false },
                 "watchdog": { "on": false }, "explorer": { "on": false },
                 "toolids": { "on": false } },
    "watch":   { "alerts": { "on": false, "why": "design: row G",
                             "waiver": { "by": "<name>", "reason": "<their words>", "revisit": "<YYYY-MM-DD>" } },
                 "tracker": { "on": false }, "triage": { "on": false },
                 "pulse": { "on": false }, "crosschecks": { "on": false },
                 "traces": { "on": false }, "runagents": { "on": false },
                 "cost-loop": { "on": false }, "registry": { "on": false },
                 "scanwaivers": { "on": false } },
    "insight": { "kpis": { "on": true }, "report": { "on": false },
                 "evidence": { "on": false }, "miss-rate": { "on": false },
                 "rates": { "on": false }, "retro": { "on": true },
                 "sprint-close": { "on": true } }
  },
  "installedWith": { "installer": "installer-v0.1-28-g46a5b6b", "rev": "46a5b6b", "on": "<today>" }
}
```

**`installedWith`: which installer wrote this install** (`docs/UPDATE-CHANNEL.md`), so a later
upgrade knows where it starts. The app writes it when Install is pressed; keep it as it is. From a
terminal, write it yourself from the installer's checkout: `installer` is
`git describe --tags --match 'installer-v*'`, `rev` is `git rev-parse --short HEAD` with `+dirty`
when `git status --porcelain --untracked-files=no` prints anything, `on` is today. Never guess it:
if git can't say, write `"installer": "none"`.

The file holds one key for every card in the manifests, each under its own module, and none
twice. Each card has `on` set to true or false. A coming card carries `"notInV1": true`. Modules
and `core` have **no `on` of their own**: a module is on when any of its cards is. `decidedBy` is
the owner, never an agent. The file sits under `harness/`, so removing the layer removes it.
Check it before going on:
`node harness/bin/modules.mjs --choices harness/choices.json`, when the target has that script.
Otherwise check it against the manifests by hand.

**What each part writes:**

| Part | Writes |
|---|---|
| `backlog`, `pm` | G8 (`intent.md`, `backlog.md`; on existing code, adds to the files that are there); `harness/playbooks/pm.md` (G9). The **`backlog` card's** entry carries `"files": {"intent": "<path>", "backlog": "<path>"}` and `"existing": true` when it adds to the owner's files, inside the card (`modules.intake.backlog.files`, as in `docs/MODULES.md`), never beside the cards: `modules.mjs --choices` reads every key under a module as a card |
| `rules` (core) | G5 (always) |
| `dev`, `reviewer` | `playbooks/dev.md`; for the Reviewer, by its `"tool"` (G9): `botracer` or `"playbook": true` writes `playbooks/reviewer.md` and G7, plus adapters; `claude-ship` writes `REVIEW.md` and a *Finish setup* item; `own` writes nothing more |
| `workflow` | G11 (`loop.mjs`, `guard.mjs`, `autonomy.json` with `paused: false` as G11 says, `playbooks/loop.md`); turns replay on |
| `ci` | Step 4's CI wiring |
| `autofix` | G19: `autofix.mjs`, `playbooks/autofix.md`, `harness/autofix.json` and `.github/workflows/autofix.yml`, copied from `template/`; its secrets are *Finish setup* items |
| `alerts` | G10: `src/ops/`, `harness/ops.json`, the row F and G tripwires |
| `tracker` | `src/ops/errors.ts` with the DSN placeholder for the chosen tool, `tracker` in `ops.json`. Its `choices.json` entry carries `"tool": "<name>"` |
| `triage` | `triage.mjs` and `playbooks/run.md` (G12) |
| `kpis` | the dashboard (Step 2.5: `measure.mjs` written for this target; `dashboard.mjs`, `page.mjs`, `sprint.mjs`, `sprint-tab.mjs` copied from `template/harness/bin/`) and `playbooks/measure.md` |
| `smoke`, `testtriage`, `blackbox`, `flows`, `watchdog`, `explorer` | G13: the script and playbook copied from `template/harness/`, their key in `harness/qa.json`; for `blackbox` also `harness/acceptance/`; for `flows` also `tests/flows/` from `template/tests/flows/` |
| `toolids` | G13: `harness/bin/registry.mjs` and `playbooks/registry.md`, a set of kind `tool-ids` in `harness/registry.json`, the command that prints the tool list, and its line in `check.mjs` |
| `pulse` | G14: `pulse.mjs` and `playbooks/pulse.md` copied from `template/harness/`, `pulse` in `harness/ops.json`, an hourly and a weekly schedule |
| `crosschecks`, `traces`, `runagents`, `cost-loop`, `registry` | G14: each card's script and playbook from `template/harness/`, its key in `harness/ops.json` (Registry: `harness/registry.json`); Traces also `src/ops/trace.mjs` and `runlog.mjs` |
| `scanwaivers` | G14: `harness/bin/scanwaivers.mjs`, `harness/scan-waivers.json`, the step that turns the scanner's report into findings, its CI step, and the daily job that sends what is red to the owner |
| `evidence`, `miss-rate`, `rates`, `retro`, `sprint-close` | G15: each card's script and playbook from `template/harness/` (Sprint close: `tidy.mjs` and `playbooks/sprint-close.md`); Miss rate's key in `harness/ops.json` |
| `gateway`, `tiers`, `readback`, `surfaces` | G16: the script and playbook; the gateway also `src/model/gateway.mjs` and `src/ops/runlog.mjs`; `harness/tiers.json`, `harness/readback.json`, `harness/surfaces.json` and `harness/surfaces/<kind>.md` |
| `signoff` | G16: `harness/bin/signoff.mjs`, `pr-review.mjs` and `merge.mjs`, `harness/signoffs.json`, and the hourly job that commits it and tells the owner |
| `slack`, `wfd-import`, `transcripts` | G17: `chat.mjs`, `wfd-import.mjs` or `transcript.mjs` and its playbook; Slack's `chat` key in `harness/connections.json` |
| `secrets`, `docchecks`, `wiring`, `audit`, `replay-ci`, `chat-approval`, `earned` (core) | G18, each only when what it guards exists; otherwise one `RUNBOOK.md` line saying when it switches on |
| `report` | `harness/bin/report.mjs` and `weekly.mjs`, copied from `template/harness/bin/` (G10's weekly report and the weekly page, read from the run log) |
| `lesson` (core) | G6 (`harness/LESSONS.md`) and `playbooks/lesson.md` (always) |
| `anomaly-logger`, `anomaly-finder` (core) | `harness/ANOMALIES.md` (the owner's log), `harness/anomaly-sources.json` (what may be read; off unless ticked), `harness/sightings/`, `harness/bin/sightings.mjs` and `patterns.mjs` (never block), `playbooks/anomaly-logger.md` and `anomaly-finder.md`; a seeded regression in `prove.mjs` *(Q44)* |

**No picker needed to be shown** only when the owner's Step 0 answers leave nothing to choose
(an existing repo where every row-required part is mandatory and none is optional). Even then
write `choices.json` version 2, with `decidedBy` the owner and the parts as Step 0 decided them.

## Step 4 — Wrap

Attach only the parts `harness/choices.json` has on (under `core` and `modules`, Step 3's
picker), and of those only the controls
the fired rows demand — **written directly for this
target, by hand, in the crudest form that works.** The cases and their replay
script already exist from Step 2 wherever something runs; the rows add to
them, they don't create them.

| Row fired | What gets written |
|---|---|
| A (always) | `harness/RUNBOOK.md`: named owner, what to watch, how to pause, how to switch off, how to remove the layer |
| C (model call) | the Step 2 cases made strict: at least `CASES_MIN` confirmed, replayed on every model or prompt change |
| D (approval) | the approval convention, and something that can check it happened |
| I (code for the step exists) | today's violations frozen; only new ones block. Wired as Step 0 allows (below). If nothing lists findings, or none exist at freeze: a plain gate, with *ratchet inactive* and the reason in the runbook |
| B (model call) | the provider spend limit: a *you* item (it's an account setting), set at the owner's stated budget, in the provider's billing currency; if the budget was given in another currency, ask, and if the conversion is unknown set no figure: a *Decide* item *(N79, N88)* |
| E (personal data) | the redacting log (G10 on greenfield); scopes, a retention answer and the DPA line as *you* items; an `AGENTS.md` rule naming the fields |
| F, G (volume, unattended) | the run seam and run tripwire (G10 on greenfield); on brownfield, traces and an alert route wired to the existing code |
| H (model call at volume) | one model path: the row H tripwire (G3 on greenfield); on brownfield, a gateway or one module, whichever the code allows |
| J, K (high volume) | not in v0: record them in `LEVELS.md` and as Harden items; K is L2, never quoted |
| L (model call, human request in) | the read-back: an `AGENTS.md` rule and a Build item for the step, since it's product behaviour; no gate until the step exists *(N70)* |

**Wiring row I.** The gates are scripts in `harness/bin/` first; hooks and CI
only call them.

- **Hook.** Write it to `harness/hooks/pre-commit`, holding no logic of its
  own. Switching it on is the owner's call, and it's per clone:
  `core.hooksPath` is local git config, not versioned. So `RUNBOOK.md` says
  how each clone switches it on. If the owner says no or doesn't know, or
  nobody knows whether `node` is there for everyone who commits, leave it
  off and record *hook written, not switched on*, with the reason. That is
  an outcome, not a gap. With it off, Step 6's commit runs
  `harness/hooks/pre-commit` by hand first, as in G4 *(N124)*.
- **CI.** Only where there is a CI host and Step 0 allows adding to it. With
  no CI, write no workflow file; record *no CI* in `RUNBOOK.md`, and the
  scripts run by hand. The runbook says what they need (`node`, say), so
  anyone without it knows the gates don't run for them.

**Where a red gate stops a merge** *(N122)*. A gate that nothing enforces is advice. Take
Step 0's answer as written, and never assume a required check exists:

- **Something stops it** (a required check or protection that CI can be made to satisfy):
  name it in `RUNBOOK.md` and wire the gates as that check.
- **Nothing does:** the gates still run, as a visible CI check where Step 0 allows CI, and
  otherwise by hand. Say it plainly in `RUNBOOK.md` and `METRICS.md`: *nothing blocks a
  merge; the gates are advisory here, and a person or an agent can merge a red change*. The
  verdict stays *installed, not yet proven*, and does not read as if the gates held. Add a
  *you* item at the top of *Finish setup*: make a stop possible (a required check, branch
  protection or a paid plan that has it, or a rule that merges need a second person), with
  who can do it.
- **Agents that don't run the hook** (cloud agents, say): note that the hook doesn't cover
  them, and that only CI can.
- **A commit hook that checks only staged files** (lint-staged, say) never sees the whole tree.
  On such a repo the full check must also run at push and in CI; `ready.mjs` is red until it does
  *(intake #32)*.
- **A client's own agent-tool hooks that must block set the tool's fail-closed flag**, so a hook
  that crashes or times out stops the action instead of letting it through. Where the tool has no
  such setting, the hook itself exits with the tool's blocking code on any error of its own
  (exit 2 in Claude Code) *(intake #32)*.

**Writing a gate** *(intake #12, #32)*. Rules for every gate and check the install writes:

- Hand work is never logged as the pipeline's. When a step was done by hand or skipped, the record
  says so, or a broken pipeline looks like a working one.
- A check that reaches the network (a dependency audit, a registry lookup) runs as its own step,
  so an outage isn't reported as failing tests. One step, one cause.
- A gate that waits has an owned way to open. A gate that stays closed until something else
  happens names who opens it and how; otherwise "no verdict yet" quietly becomes "never".
- The agent tool's pointer file (`CLAUDE.md`) imports the one rules file (`@AGENTS.md`) or is a
  symlink to it; `docchecks.mjs` reports one that has become a copy.

**Worst break on brownfield** *(N125 g)*. G3's rule holds here without G3's code. Ask the
owner, per step, for the worst silent break, one line each. A step with code and a test seam
gets a `worst-<step>:` test and its `WORST` entry; a step without one gets a Build item that
names the break, and the check warns, never blocks. The code being the owner's is no reason
to skip the question.

**Agent rules on brownfield** *(N121)*. The layer's rules (run the gates
before every commit, the rules rows E and L add, the playbooks if any) only
work where the team's agents read them, and those files are the owner's.
Step 0 found the file and asked.

- **Allowed:** add one block to that file and leave every other line alone:

  ```
  <!-- BEGIN:harness -->
  ## Harness (added by the install; delete this block to remove it)
  - Before every commit: `node harness/bin/check.mjs` …
  - one line per rule; the rest is in `harness/RUNBOOK.md`
  <!-- END:harness -->
  ```

  Under 15 lines. Put it at the end, outside any other tool's marked block (a
  framework may regenerate its own: Next.js keeps one in `AGENTS.md`). One
  block per file the owner's tools read. A file that only points at
  `AGENTS.md` (`CLAUDE.md` holding `@AGENTS.md`) needs no block.
- **No such file:** create `AGENTS.md`, plus the adapters G9's table
  names (*One source, thin adapters*). Then the whole file is the layer's.
- **Off limits, or the owner says no:** leave it, and ask once whether their
  tool reads a file the layer could own whole (Cursor:
  `.cursor/rules/harness.mdc` with `alwaysApply: true`). Yes: the block goes
  there. No or *don't know*: write it to `harness/agents-block.md`, and `RUNBOOK.md` and
  `METRICS.md` say *no agent sees the layer's rules*, in those words. That's
  the outcome, not a to-do. Never ask the owner to paste it into a file they
  put off limits: that asks them to break their own rule. Only a *not now*
  becomes a *Finish setup* item *(N121; `single-file`, 2026-10-08)*.
- **Never** rewrite, reorder or reformat the owner's lines, fold their rules
  into the block, or move them into `harness/`. Where one of their rules
  conflicts with the layer's, the layer's rule waits as a *Decide* item.

**Without a package manager**, a page script can still be checked: `node
--check` over the script block extracted from the page, if `node` is available
to whoever commits (Step 0). Start there rather than reaching for a linter that
would need a dependency.

## Step 5 — Prove

- `harness/bin/replay.mjs` green against the baseline cases, if any exist
- `harness/bin/ratchet.mjs` green (no new violations), if one was written
- **Seeded regressions**, wherever a gate exists. Write
  `harness/bin/prove.mjs`: it breaks **copies** of the target (in a scratch
  directory or in memory, never the target itself), one plausible change per
  risky surface from Step 1, and runs the gates against each (their logic,
  imported from its module, or the gates as commands; rule 6). Every gate must
  go red on at least one. List the changes nothing catches: each is a blind
  spot, with what would close it (usually a draft to confirm). Seeded
  regressions show the gates work. **They never count as the real catch.**
- **Greenfield:** `prove.mjs` seeds, on copies: a type error, a lint
  violation, a lint warning, a failing test, all tests deleted, and for each
  tripwire the thing it waits for (a model SDK import, a payment SDK import,
  a model import outside `src/model/`, a `Dockerfile` with the alert route
  untested, a model call in `src/model/` without `recordCost` once running).
  **All tests deleted finds the test files**, never lists them, so a test added later can't make
  the seed pass *(v1: the ideal's new `errors.test.ts` did exactly that)*. At level 1 and up, the guard
  gets its own seeds in a `git init` copy: clean is green, then one each for a deleted test, a
  skipped test, a changed linter config and a `confirmed` line written into `intent.md`, every one
  red with its message. A new source file plus a new test stays green *(v1)*.
  Every gate goes red on at least one,
  and each tripwire on its own. **Row D warns while every decision is *not
  decided* or *accept the risk*, so it can't go red.** Prove it in two
  seeds: the warning (exit 0, message names the row, step and decision), then
  the decision flipped to *add the control* in the copy, which must block
  *(N85)*. Two more: a global `approval-check.mjs` in the copy leaves the warning in place (one
  check per step), and a step's signature with no `worst-<step>:` test blocks as *worst*, risk
  accepted or not. Every seed that adds a signature also adds that step's `worst-` test, so it
  tests the row it names, not the worst-break check *(Kimmo, 2026-10-02)*. An SDK seed also turns `check.mjs` red
  (the module can't resolve), so judge each tripwire by its own exit and
  message, not by the gates as a whole. (`check.mjs` calls the tools through `process.execPath node_modules/<pkg>/bin/<tool>`, so a missing `npm ci` gives a clear message; its Node-version refusal is seeded by stubbing `process.versions`, or listed as unseeded; the hook checks the working tree, not the staged tree, a Harden item; for a step marked money, ask whether it stores card or billing data *(N105)*. Biome 2's `noUnusedVariables` is a warning by default.) Check a warning seed is really a
  warning (it passes the linter without `--error-on-warnings`), or it's just
  a second error seed, and the error seed really an error (Biome's defaults
  can change). A blind-spot seed for a package not installed also reddens
  `tsc`: judge it by its own message once the package exists. Every
  positive seed asserts its message text, so a seed whose expectation
  matches nothing can't pass *(N97)*. `prove.mjs` runs after G5–G12 are written, or the
  uninstall seed has nothing to delete *(N70)*. Two more seeds, because a headless install
  can't do them by hand *(N56)*: **uninstall** (on a copy, delete the agent
  files the install created, its `BEGIN:harness` block from any owner's file,
  `.claude/` where the install made it, playbooks and adapters, then run the
  gates: they must still pass; an owner's `AGENTS.md` or `CLAUDE.md` stays
  *(N121)*), and **a real bad commit** (`git init` a
  copy, switch its hook on, commit a type error: the commit must fail).
- **The real catch**: a regression or bad output in the real target, that
  the owner (or someone they named) confirms is wrong. A suspected defect
  from a draft counts once it's confirmed, not before.
- write `harness/METRICS.md`, ending on **one** of these verdicts, in these
  words:
  - ***proven***: cite the real catch.
  - ***installed, not yet proven***: gates exist and pass their seeded
    regressions, but nothing real is confirmed yet. Say what would prove it:
    the draft to confirm, or the first real change a gate stops.
  - ***nothing to prove yet***: no gates, because nothing runs (an empty
    repo without a skeleton). Name what triggers the proof: the first code,
    and rerunning Steps 2–5 then. With a greenfield skeleton the gates
    exist, so the verdict is *installed, not yet proven*.

  *Installed, not yet proven* is a finished install, not a stall. It is not
  a passed test bed (BUILD-METHOD → *Pass criteria*).

## Step 6 — Hand over

**Hand-over summary first, then the row and the commit** *(N123)*. Before the *after* row,
put the summary to the owner in one message and wait for the answer: what was installed
and where, what each *Finish setup* item asks of them, what is not proven, and what you
did not touch. When a design was handed over, the summary also lists *Design and reality
disagree* from `ASSESSMENT.md`, one line per step, so the FDE can correct the design (how it
reaches them is N120). This is the owner's last chance to correct it (a rule they refuse, a
question you asked twice, a file you were not to edit), so fix what they say, then
record the row. Do not write the closing message, or commit, before they have answered.

**Installed as chosen** *(N126)*. The *after* row's note (the text you pass to `status.mjs
--record`) says *installed as chosen*, with the date and who decided, taken from
`harness/choices.json`. `status.mjs` doesn't read the file itself. The hand-over
summary lists what was ticked, what was added by a dependency, and every waiver with its
revisit date; `RUNBOOK.md` carries the same waiver list. A waived row is named a blind spot,
not a fault. Both are written from `choices.json`, never from memory.

**Commit once.** If the owner allowed direct commits, commit everything in
one commit after the *after* row, so `STATUS.md` is in it; the hook runs on that commit and must pass. Otherwise leave it on the
branch or PR Step 0 named *(N57)*. A correction that still comes after the commit is its
own commit with its own status row, and `METRICS.md` names it.

**Status: the "after" row.** Run `harness/bin/status.mjs --record "after
install"` last, after every other file is written and checked: `AGENTS.md`'s line count
(under 40) and every other limit in this file are checked before this row, never after it
*(N107)*. Then run `measure.mjs` and `dashboard.mjs` once (their outputs are gitignored, so
the commit doesn't change), and `weekly.mjs` when the `report` card is on. The closing message points at `harness/dashboard/index.html` (and `weekly.html`) and
says how to refresh it (the `measure` helper, or the two commands; the Botracer app's Home does both with Refresh), and shows the two rows side by side, so the owner sees the change, measured: on an
empty repo, for example, gates *none → 2, green*, hook *off → on*. `RUNBOOK.md`
says when to record a row from now on: after each backlog item, after each
lesson, and whenever the owner wants a checkpoint; `AGENTS.md` tells agents
the same.

**At level 1 and up, the closing message says how to start** *(v1)*:
1. Do the *Finish setup* items.
2. Run `node harness/bin/loop.mjs` to see what it would pick.
3. Run `node harness/bin/loop.mjs --once` for the first item, watched, then `--run`.
4. Pause it with `"paused": true` in `harness/autonomy.json`.

It also says plainly what the loop may do unattended: merge to the base branch. If anything
deploys from that branch, the loop's merges reach production.

`RUNBOOK.md` complete: named owner, what to watch, how to pause it, how to
switch it off, how to remove the layer entirely.

For a cold reader, `RUNBOOK.md` also holds: where the installer and level
table live, what each row letter it uses means, every file the install
wrote (and, on greenfield, which are the owner's skeleton and which are the
layer), and how to remove the layer whether or not it was committed. On
brownfield, removal deletes only what the install added: `harness/`, the files
it created, and its `BEGIN:harness` block in each owner's file. The owner's
lines stay *(N121)*, and so does `harness/architecture-rules.md`, moved to `docs/` *(N139)*. On
greenfield, removal means `harness/`, `AGENTS.md`/`CLAUDE.md`, the PR
template, `harness/playbooks/` and any adapters, `harness/ops.json`, and
`git config --unset core.hooksPath`; the
skeleton (including `src/ops/`), `intent.md`, `backlog.md`, `STATUS.md`,
`README.md` and `reports/` stay (the dashboard is in `harness/`, so it goes with the layer). **The skeleton must still work after
removal** *(N71)*: the npm scripts and the CI workflow call
`harness/bin/check.mjs` (G1, N40), so removal repoints the scripts at the
tools (`tsc --noEmit`, `biome lint --error-on-warnings`, `node --test "src/**/*.test.ts"`, the explicit glob) and
repoints `ci.yml` at the npm scripts, or deletes it; `check` becomes `npm run typecheck && npm run lint && npm test`. Write that
repointing into `RUNBOOK.md` as the removal steps, and have `prove.mjs`'s
uninstall seed carry it out on the copy and run `npm test`.

A cold reader also needs, from the first real trial *(S4-9)*: every term the runbook uses
explained where it is used (*ratchet*, *freeze*, a worst-break id, a row letter); whether
removing the layer is committed, and on which branch; what happens to what stays (`STATUS.md`
stops updating once `status.mjs` is gone; say so); files it cites outside the repo marked as
the installer's, not this repo's; and a decision recorded after the install (in `harness/DECISIONS.md`)
named as the place that wins over the runbook's text.

**Cold-reader check:** a fresh session with *only the runbook* must be able to
run the gates and switch the thing off. If it cannot, the runbook is wrong.
Copy `coldreader.mjs` and `playbooks/cold-reader.md` from `template/harness/` and follow the
playbook: `coldreader.mjs` first checks the runbook has what a cold reader needs, `--prompt`
is the fresh session's brief (the runbook and nothing else), `--removed` checks the copy it
worked in really lost the layer, and `--report <answer> --file` files each gap as an `R-` item
to fix before hand-over.
A headless install can't start that fresh session: it does the check itself,
and `METRICS.md` says *cold reader: self-check only, not independently
verified* *(N56)*.

**Uninstall check:** delete every agent and agent config. **Every script this
install wrote** in `harness/bin/` must still run. That's only the scripts the
fired rows produced: with no row D there's no `approval-check-<step>.mjs`, and that's
correct, not a gap. If nothing was written, removing the layer means deleting
`harness/` and there's nothing to run. If anything breaks, logic leaked into
the conversation and belongs in a script.

---

## The gap log

Keep a gap log open for the whole run. **It goes to the installer, never the
target:** `runs/<YYYY-MM-DD>-<target folder name>.md`, next to this file.
The owner gets the layer, not the installer's notes on itself. (A sim run says
where its log goes; that wins.) One line per stall, wrong output, or moment a
human had to intervene:

```
[step] what happened | what it should have done | fix in installer or target?
```

**Fix the installer, never the target.** Then wipe the clone and rerun. Count
the cycles — that number is the honest measure of v0.
