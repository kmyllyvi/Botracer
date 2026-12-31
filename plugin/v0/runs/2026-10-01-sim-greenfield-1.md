# Gap log — greenfield sim run, 2026-10-01

Format: `[step] what happened | what it should have done | fix in installer or target?`

Cycles: 1 (no wipe-and-rerun in this session). Owner questions: 4 `ask-owner` calls
(Step 0 batch, Step 1 batch, assessment confirmation, rule wording + approval).
Hand edits in the target: 0.

```
[Step 0] Owner said "Node v22+"; G1 needs >= 22.18 for native .ts, so a follow-up was needed and the answer was "I don't know" | Step 0 should ask the minimum Node version outright when the plan is TypeScript (and say why 22.18) | installer
[Step 1] Volume came as one total (~300/month) across steps, not per step; the table is per step | INSTALL should ask volume per step and name the default when it isn't split (taken here: each step at the full total, owner agreed) | installer
[Step 2] "Before writing anything else into the target, write status.mjs" but Steps 0-1 already wrote harness/ASSESSMENT.md (and the gap log existed) | say the before row comes after ASSESSMENT.md, or that harness/*.md doesn't count | installer
[Step 2/G3] No case file format is defined; status.mjs and tripwire.mjs count harness/cases/*.json, a convention invented in this run | INSTALL should fix one case format so tripwire, replay and status agree across beds | installer
[G1] npm installed typescript ^7.0.2 (native compiler) and biome 2.x unpinned to a tested major; it worked, but the skeleton depends on whatever is latest that day | say whether to pin majors, or name tested versions | installer
[G2] First check.mjs run went red on the installer's own harness/bin scripts (biome formatting): the lint gate covers harness/ as well as src/ | INSTALL should say whether the layer's scripts are inside the owner's linter scope (here: yes, kept in scope and formatted) | installer
[G2/Step 5] biome exited 101 ("path is expected to be under the root") when check.mjs passed it an absolute path reached through the /var -> /private/var symlink; prove.mjs's unbroken copy went red. Fixed by running biome on "." with cwd = root | rule 6 warns about symlinks only for main-module guards; tools given absolute paths break the same way, and prove's unbroken-copy control is what caught it | installer
[G3] Row D fires for all three planned steps (bookings and AI replies are unattended + customer-facing too), but G3 only names a payment-SDK tripwire for D. Added on own judgment: a model-SDK import also trips row D (replies). Bookings have no detectable signature: rule only, logged as a blind spot and backlog item | INSTALL should say what tripwire D waits for on non-payment steps, or that those are rule-only | installer
[G3/Step 3] Row D's mandatory approval contradicts the owner's plan (replies sent automatically, nobody reads them first); owner: "not decided". The D tripwire now blocks all model code until approval-check.mjs exists, which in effect vetoes the design until decided, against the table's "rows never fire in reverse / never veto" | LEVEL-TABLE should say what happens when a mandatory control contradicts the owner's stated design and the owner hasn't decided (block, warn, or record) | installer (table)
[G3] Tripwire SDK/host lists are guesses (provider for payments not chosen); an unlisted SDK or raw fetch passes silently | at the first-code rerun, ask which providers and pin the lists to them; note in METRICS blind spots (done) | installer
[G9] Writes to .claude/agents/reviewer.md and .claude/skills/lesson/SKILL.md were refused by the run's permission mode; Claude Code adapters not written. Did not work around it. Helpers still reachable via CLAUDE.md -> AGENTS.md -> harness/playbooks/ | INSTALL should expect agent-config dirs to be protected: ask the owner to allow it, or hand the adapter text over as a "you" item | installer (and sim permissions)
[G8] Backlog hit the 10-item cap; the missing Claude Code adapters had to go into RUNBOOK instead of the backlog | either raise the cap or say where overflow goes | installer
[Step 4 row A] Row A's per-step kill switch and manual fallback can't exist with no steps; recorded in RUNBOOK as deferred to the first-code rerun | greenfield section should say row A is runbook-only until steps exist | installer
[G1/G2] package.json scripts (typecheck/lint/test) and check.mjs both invoke the tools; check.mjs calls node_modules/.bin directly, so an owner editing an npm script changes `npm run lint` but not the gate | INSTALL should say whether the gate calls the npm scripts (single source) or the tools | installer
[Gap log] INSTALL says the gap log goes to the installer (runs/...), never the target; this sim run puts it at harness/GAPS.md, inside the target. Listed in RUNBOOK's file table as deletable | sim instruction wins (as INSTALL allows); no fix | none
```
