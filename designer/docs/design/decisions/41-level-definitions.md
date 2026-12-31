# 41 — What baseline, crawl, walk and run mean for a pipeline document

> Owner: hal · Decided by: Kimmo, 2026-09-24 · Status: **decided**. One default is marked
> tentative by Kimmo himself (no autofix, §3.3).
> **Amended 2026-09-24 by §6 (addendum A1):** §3.4 invariant 1 now allows declared, priced `EXTRA`
> minutes on checkpoints. Kimmo delegated the choice to hal.
> **Amended 2026-09-25 by §6.6 (addendum A2, approved by Kimmo):** `EXTRA` minutes may also be
> declared on off-flow human steps. Any `gate`/`augmented` step outside a baseline may carry them.
> **Amended 2026-10-01 by [decision 57](57-advisory-steps.md) (approved by Kimmo):** a checkpoint
> also excludes steps marked `config.advisory: true` (in the flow, but nothing waits for them), for
> the same reason off-flow steps are excluded. See §3.1. Not built yet; `DOC_LEGEND.level` and the
> readme's terms paragraph change when `data` builds 57.
> Ships as text only: the in-file readme and a new `DOC_LEGEND.level` string, both paste-ready in
> [../product/in-file-readme.md](../product/in-file-readme.md). No formula, validation or format
> change. `format` stays `gate-and-ledger/v3`.
> Supersedes: [03-scrum-sdlc-crawl.md](../../../pipelines/03-scrum-sdlc-crawl.md) §1 rule 2 and
> the "no step is added" half of rule 1; [ai-brief.md](../product/ai-brief.md) lines 119–124.

## 1. The decision, verbatim

> "crawl means agents are in play and basic loop needs to work. More human gates than walk/run"

and, answering what "basic loop" means:

> "basic loop = agent does it, person approves, moves on. + "run" reports back if it finds an
> issue. maybe no autofix by default"

— Kimmo, 2026-09-24

**Scope.** These are levels of a *pipeline document*: how automated one design of a process is.
They are not the tool's own crawl/walk/run staging in `AGENTS.md` ("the tool is firmly in crawl").
Same words, different axis. The in-file readme carries only this one.

## 2. Why this was needed

Two definitions of crawl contradicted each other. `ai-brief.md:119` said "agents only draft or
prepare". `03-scrum-sdlc-crawl.md` §1 said "no `agent` nodes" and "no step removed and no step
added". Neither could be decided from a JSON file. `DOC_LEGEND.level` gave only the order. A
model handed only `index.html` couldn't tell what "design crawl for this" asks for.

## 3. The definitions

### 3.1 Terms

- **The loop:** an `agent` step does the work, a person approves it, and the work moves on.
  In the graph, that's an agent whose flow successor (after any `tool` steps that only move or
  notify) is a checkpoint. This is the unit every level is built from.
- **Checkpoint:** a `gate` or `augmented` step that isn't `config.offFlow: true`. Off-flow human
  steps (standup, retro) are human touchpoints but not checkpoints, because nothing in the flow
  waits on them. Kimmo's "human gates" means checkpoints.
  *(Amended 2026-10-01 by [decision 57](57-advisory-steps.md) §3.1 E3, approved by Kimmo: a
  checkpoint also isn't `config.advisory: true`. An advisory human step runs in the flow but
  nothing waits for its result, which is the same reason off-flow steps are excluded. It stays a
  human touchpoint. Since an approval is a checkpoint, an advisory step is never an approval.)*
- **Approval:** a checkpoint on the ordinary path that every item passes through.
- **Issue report:** a checkpoint on a side branch from an agent, reached only when that agent
  finds a problem. Its `perIteration` is the expected number of issues, not `runs`.

**Levels differ in how the loops are checked, not in how many steps get automated.** Which work
steps become agents is the designer's call at every level.

### 3.2 Per level

| | (a) May the graph change? | (b) `agent` nodes | (c) Where people stay |
|---|---|---|---|
| **baseline** | No. Today's steps, typed by who does them today. | Only where one already runs today. | Wherever they are today. `mustStayHuman` normally unset (it's a claim about future designs). |
| **crawl** | Steps may be **added** (agents, approvals) and **retyped**. None removed or merged. | **In play:** at least one loop on the ordinary path, which runs trigger → output. | **Every agent is in a loop:** an approval comes before the work moves on to another agent or an output. **Most approvals of the three.** |
| **walk** | Yes. Steps may also be **removed or merged**, ceremonies included. | Yes. Some agent output moves on with no approval. | **Fewer approvals than crawl**, kept where the author judges the real risk is. At least one approval without `mustStayHuman` survives. If none does, the document is a run. |
| **run** | Yes. | Agents work the ordinary path end to end. | **No approval on the ordinary path** except steps marked `mustStayHuman`. Agents **report issues** to a named person (an issue-report branch, itself `mustStayHuman`). **Every** `gate`/`augmented` step left carries `mustStayHuman: true`. |

### 3.3 Autofix: off by default (tentative)

An agent that finds a problem **reports** it. It doesn't fix it. If a design has an agent fix
what it finds, the fix is drawn as its own step, and its `reasoning` says `AUTOFIX:` and why.
The choice is then visible in the document instead of hidden inside a detecting step. This holds
at every level; it matters mostly at run. **Kimmo said "maybe", so this is the stated default,
not a settled rule.** Revisit once a real run design wants autofix.

### 3.4 Invariants across every variant of one process

1. `Σ manualMinutes × people × count` over agent, augmented, tool and gate steps equals the
   baseline's. Minutes describe the work done by hand, so a design moves them and never invents
   them. An approval takes its minutes from the step it approves. An issue report takes them
   from the step whose issues it handles, averaged over the items that raise one. Time beyond
   today's goes in `reasoning` as `EXTRA: N min`. (From 08 §2.3, now part of the level contract.)
   **Amended by §6:** declared `EXTRA` minutes are now priced, and the equality is checked with
   them subtracted. **Widened by §6.6 (A2):** they may sit on any `gate`/`augmented` step, off-flow
   ones included.
2. The same `process`, `purpose`, `iteration`, `runs`, `rate` and `currency`. Only `level`,
   `name`, the steps and `subscriptions` differ.
3. `riskMarks` are facts about the work, the same wherever that work sits in each variant. When
   walk keeps approvals "at the real risk points", the author judges where those points are.
   Marks may inform that judgement, but **no rule here requires an approval because of a mark,
   and none suppresses a rung** (decision 26 §3.2). Nothing is inferred.
4. `mustStayHuman` is the author's call. Once it's set on a step, it stays set at every higher
   level. It may be added going up (decision 33 row 12), never dropped. Run doesn't make the tool
   set it. It makes the author state it for every person they keep.

**Ordering test, decidable from the JSON alone:** approvals(crawl) > approvals(walk) >
approvals(run). Run's approvals are only the `mustStayHuman` ones. If walk has only those left,
it's a run: say so rather than invent a cut. Baseline sits outside the ordering.

**Compare-view caveat:** Compare's "Human touchpoints" row counts every `gate`/`augmented` step,
including off-flow ones and issue reports. It can't show approvals alone. That's a possible
later ask, not requested here.

## 4. What this overrules

- **03-scrum-sdlc-crawl §1 rule 2 ("No `agent` nodes").** Overruled outright.
- **03 §1 rule 1, the "no step is added" half.** Crawl adds agents and approvals by definition.
  The "no step is removed" half **survives** as crawl's graph rule. Rule 3 (ceremonies stay
  gates) no longer binds: crawl may retype a ceremony.
- **ai-brief.md lines 119–124** (all three level bullets). Superseded by §3. "Agents only draft
  or prepare" is now wrong: in crawl, agents do the step and a person approves it.

Both files get a dated note at the top pointing here. Neither is rewritten.

## 5. Consequences

- **03-scrum-sdlc-crawl needs a redesign, not a patch.** Its six `augmented` steps put the AI
  inside a person's step. That's assistance, not the loop, and with zero agents it fails crawl
  (b). A conforming crawl turns in-flow work steps (e.g. implement, QA verification) into agent
  steps, each followed by an approval (PR review, QA sign-off). The minutes move from the old
  step to the approval. Ceremonies stay. The numbers will change substantially. `hal` redoes it
  when Kimmo asks.
- **`data` ships text only:** the in-file readme block and the new `DOC_LEGEND.level` base
  string, per [../product/in-file-readme.md](../product/in-file-readme.md). No new check,
  finding or format bump. `level` still enters no formula.
- **Future, not built:** a level-conformance check in Analysis ("crawl with an agent outside a
  loop", "walk with more approvals than crawl", "run with an unmarked gate", "a fix step with no
  `AUTOFIX:`"). All of it is arithmetic over the document, but it's a new category of finding
  nobody has asked for.
- **`ai-brief.md` is stale beyond the levels** (it predates parts of 26/29/32/33). The readme's
  procedure section is its compact successor. Retiring or regenerating the brief is a separate
  call.
- **HAL's agent definition** (`.claude/agents/hal.md`) is stale. A replacement text is in
  [../product/in-file-readme.md](../product/in-file-readme.md) §4. It's staged rather than
  applied, because that file configures an agent and changing it needs Kimmo's own go-ahead.

## 6. Addendum A1 (2026-09-24): `EXTRA` minutes are priced, declared and reconciled

> Chosen by: hal, at Kimmo's delegation ("HAL picks"), relayed by the coordinator. Status:
> **decided** for authors (text only). The `data` follow-ups in §6.5 are **proposals, not
> approved**.

### 6.1 The problem

The first real crawl ([04-scrum-sdlc-crawl.md](../../../pipelines/04-scrum-sdlc-crawl.md) §9.5)
showed that invariant 1 makes every higher level cheaper than the baseline **by construction**. An
approval can only take minutes from the step it approves, so a design's human cost can never
exceed the baseline's. The most likely new human cost of automation is reading machine output more
slowly than your own work. Under the rule, that cost went into an unpriced `EXTRA` note. The
headline Δ vs baseline flattered every design, and nothing on the canvas could show a design that
makes the team slower.

### 6.2 The choice: option (a), made checkable

Kimmo was offered two options: (a) price `EXTRA` and break the invariant, or (b) keep the
invariant and have Compare show the unpriced `EXTRA` total next to Δ. **I chose (a), with one
constraint that keeps the invariant decidable from the JSON.**

**Rule.** A checkpoint (`gate`/`augmented`, not off-flow) may carry `EXTRA` minutes: human time
that exists only because of the design, such as reading an agent's output or briefing an agent.
*(Widened by A2, §6.6: any `gate`/`augmented` step, off-flow ones included.)*
The author:
1. **includes** them in that step's `manualMinutes`, so the engine prices them;
2. **declares** them in a `config.fields` entry labelled exactly `EXTRA minutes`, whose value is
   the number, in the same unit as `manualMinutes` (per person, per occurrence);
3. **says why** in `reasoning`, as `EXTRA: N min — …`.

**Invariant 1 becomes:** `Σ (manualMinutes − EXTRA) × people × count` equals the baseline's. The
moved minutes still reconcile exactly. The only minutes above the baseline are the declared ones,
and every one of them is priced.

Constraints:
- `EXTRA` is never negative. Savings come from moving minutes, never from declaring them away.
- `EXTRA` is only allowed on checkpoints. Agent and tool steps carry no human design time to put
  it on. *(Superseded by A2, §6.6: the line is human vs non-human, not in flow vs off flow.)*
- A baseline carries no `EXTRA`.
- One-off rollout cost (harnesses, context setup, onboarding) is still not `EXTRA`. It recurs
  nowhere, and the document still has no home for it.

### 6.3 Why not (b), and why not plain (a)

- **Not (b).** It leaves the number people actually read, Δ vs baseline, wrong in the flattering
  direction, and puts the correction in a side figure. It also can't ship without a build. Reading
  `EXTRA: N` out of `reasoning` would mean the tool inferring a number from free text, which this
  codebase refuses everywhere else (decisions 26, 32).
- **Not plain (a).** Folding extra minutes in with no declaration makes invariant 1 uncheckable.
  Any variant could inflate or deflate minutes and no reader could tell what was moved from what
  was added. The fixed-label field is what keeps (a) honest. Engine precedent: `roleOf()` already
  reads a `Typical role` field by label convention.

### 6.4 What it changes for authors, and the known cost

- **Compare's Δ is now exact.** It's design against design, so priced `EXTRA` lands in it in full.
  A design that makes review slower than the automation saves now reads as **more expensive than
  baseline**, which the old rule made impossible.
- **Known distortion, accepted.** The engine has no way to price design-only human time, so
  `EXTRA` also raises the variant's own "If done by hand" figure by the same amount.
  - "Cheaper than by hand" is therefore overstated by the `EXTRA` cost. Its design and by-hand
    figures rise together.
  - The inherited-counterfactual cross-check (decision 33 §5.3) becomes: (by hand − design) − Δ =
    €1,278 + `EXTRA` cost.
  - Compare never shows a per-variant saving (decision 33), so the comparison surface is
    unaffected.
- **Authors must now estimate `EXTRA`** rather than just note it. It's an assumption like any
  other, so it's marked `ASSUMED:` too.
- **04-scrum-sdlc-crawl is repriced** under this rule: 45 `EXTRA` minutes per story on
  `implement-accept`, €648/sprint. *(Repriced again 2026-09-25: `EXTRA` on six of seven
  checkpoints, €1,092/sprint. See §6.6.6.)*

### 6.5 Follow-ups for `data` (proposals, not approved)

- **P1, text only (needed for consistency, small).** The shipped readme and legend state the old
  invariant. Three places in `index.html` need replacing with the text in
  [../product/in-file-readme.md](../product/in-file-readme.md) §2/§3 (updated alongside this
  addendum):
  - readme lines 38–40, "Across all variants: … never invents them.";
  - readme lines 51–52, procedure step 4;
  - the `DOC_LEGEND.level` string (~line 2511), the sentence "In every variant of one process,
    the sum of manualMinutes × people × count equals the baseline's: minutes are the work done by
    hand, moved between steps, never invented."
  *(Shipped by `data` 2026-09-25. A2 needs two of these passages touched again; see §6.6.5.)*
- **P2, Compare row (small, optional).** "Extra human time (declared)": `Σ EXTRA × people × count`
  per column, read from the `EXTRA minutes` label. It shows how much of each Δ was spent on
  checking the automation. It changes no figure.
- **P3, a real field (walk-flavoured).** `config.extraMinutes` on gate/augmented, priced in the
  design and **excluded** from the manual baseline. This removes the §6.4 distortion and retires
  the label convention. It enters a money formula, though: an older build would drop it and
  underprice the design. So it's the format-bump question decision 08 §1.2 / 16 §1.5 exists for,
  and needs its own decision.
- **P4.** The future level-conformance check (§5) gains one line: "Σ (manualMinutes − EXTRA) ×
  people × count ≠ baseline's".
- **Not `data`'s:** `.claude/agents/hal.md` still says "By-hand minute totals are identical across
  variants". Changing it is agent configuration and needs Kimmo's own go-ahead.

### 6.6 Addendum A2 (2026-09-25): `EXTRA` minutes on off-flow human steps too

> Proposed by: hal, in [05-scrum-sdlc-walk.md](../../../pipelines/05-scrum-sdlc-walk.md) §10.
> Approved by: Kimmo, 2026-09-25, relayed by the coordinator. Status: **decided** for authors
> (text only). No formula, validation or format change. `format` stays `gate-and-ledger/v3`.

#### 6.6.1 The rule

**Any `gate` or `augmented` step in a non-baseline document may carry `EXTRA` minutes, whether or
not it is `config.offFlow: true`.** Everything else in A1 stands unchanged:

- the same three obligations: include in `manualMinutes`, declare in a field labelled exactly
  `EXTRA minutes` (per person, per occurrence), explain as `EXTRA: N min — …` in `reasoning`;
- never negative; never on `agent`, `tool`, `trigger` or `output`; never in a baseline; never
  one-off rollout cost;
- invariant 1 as A1 wrote it: `Σ (manualMinutes − EXTRA) × people × count` over agent, augmented,
  tool and gate steps equals the baseline's. The sum already ran over every step, in flow or not,
  so the formula doesn't change. Only the set of steps that may carry `EXTRA` grows.

**Terms don't move.** A *checkpoint* is still a `gate`/`augmented` step that isn't off flow, and
an *approval* is still a checkpoint every item passes. Declaring `EXTRA` on a standup doesn't make
it a checkpoint, and the ordering test (§3.4) counts exactly what it counted before.
*(Since 2026-10-01 a checkpoint also isn't `advisory`; see §3.1 and decision 57. A2's point is
unchanged: `EXTRA` never moves a step in or out of the checkpoint count.)*

#### 6.6.2 Why

1. **A1 drew the line in the wrong place.** Its stated reason for "checkpoints only" was that
   "agent and tool steps carry no human design time to put it on". That argument separates human
   steps from non-human ones. It says nothing about flow. An off-flow `gate` is a person spending
   time, and the engine already prices every one of its minutes (`stepHumanCost`). `offFlow`
   enters no money formula at all (decision 29).
2. **Walk and run are the levels that change ceremonies, and the gap bit at the first one.** The
   walk design put new human reading on two off-flow gates: the team reads an agent's standup
   digest before the standup, and refinement meets agent drafts nobody approved first (05 §3.2).
   Under A1 the author had two bad options. They could mislabel the new time as moved, which
   understates the agent's counterfactual and hides a real cost behind a real saving (standup).
   Or they could leave it out, unpriced (refinement). The second is the flattering Δ A1 existed
   to remove. It just reappeared one step sideways, at exactly the step the Oversight view can't
   see either.
3. **The invariant stays decidable from the JSON.** The label convention is unchanged, and the
   reconciliation is the same sum. A reader can still tell every moved minute from every added
   one.

**What I rejected:** keeping A1's line and pricing ceremony slowdowns as plain extra
`manualMinutes`. That's "plain (a)" again (§6.3): undeclared, uncheckable, and indistinguishable
from moved time.

#### 6.6.3 What it changes for authors

- **A check merged into a ceremony brings its reading time with it.** When walk or run removes an
  approval and relies on a meeting to catch the same problems (a PO approval merged into
  refinement), the meeting's extra time is declared as `EXTRA` there, per person. It's no longer
  an unpriced exposure argued in prose.
- **Reading an off-flow agent's output before a meeting is `EXTRA` on that meeting**, not a
  minute moved from it. The agent's minutes are then what it actually took over from the people,
  which makes its unpriced "by hand" counterfactual honest too.
- **Not every change to a ceremony is `EXTRA`.** If the agent's output *replaces* a segment the
  meeting already spent on the same material (a retro data pack read in place of the old
  in-meeting data gathering), the reading is part of what moved. The test is the same one A1
  uses: would this time exist without the design?
- **A wholly new off-flow human step** (a sync the design itself needs) is legal wherever the
  level lets steps be added. With nothing moved into it, all of its minutes are `EXTRA`, declared
  in full.
- **Nothing changes at crawl by default.** Crawl may not remove or merge ceremonies, so the usual
  source of off-flow `EXTRA` doesn't arise there. It's allowed if a crawl really does make a
  ceremony slower.
- **Known, not changed by A2: `augmented` prices only a share.** On an `augmented` step the engine
  prices `manualMinutes × humanShare`, so a declared `EXTRA` there is priced at `humanShare` of its
  value. A1 had the same gap. No Scrum variant uses `augmented`, so neither addendum resolves it.
  Until someone does, put `EXTRA` on `gate` steps, or state the gap in `reasoning`.

#### 6.6.4 ux/17 P2 (the `EXTRA minutes` echo): yes, cover off-flow steps

[ux/17](../ux/17-loop-visibility-and-legibility.md) P2 is about to be built. **Its echo and its
Cost finding should cover every `gate`/`augmented` step that declares `EXTRA minutes`, off-flow
ones included.** I see no reason to exclude them:

- **(a) Card echo.** P2(a) already scopes itself to "a `gate`/`augmented` card" with no flow
  condition, so it covers off-flow steps as written. The instruction for `data` is simply **not
  to add an `offFlow` filter**. Off-flow steps are where the echo matters most: they're outside
  the flow, so Oversight never sees them, and the card is the only surface that will say "this
  meeting is slower because of the design".
- **(b) Cost finding.** One wording fix. P2(b)'s sentence ends "(N checkpoints)" and says "each
  checkpoint's `manualMinutes`". Under A2 an off-flow step isn't a checkpoint, so the count would
  be mislabelled. Use **"(N steps)"** and "each step's". The sum is the same `stepHumanCost`
  restricted to the declared fraction, taken over every `gate`/`augmented` step with a positive
  declared value.
- The same applies to §6.5's proposals: **P2** (the Compare row) sums over every
  `gate`/`augmented` step. **P4** (conformance) checks "`EXTRA` only on `gate`/`augmented`", not
  "only on checkpoints".

#### 6.6.5 Text that changes (for `data`, and for Kimmo on `hal.md`)

Paste-ready replacements are in [../product/in-file-readme.md](../product/in-file-readme.md),
whose header lists the exact shipped sentences:

- **readme, procedure step 4**: "that checkpoint's manualMinutes" becomes "any gate or augmented
  step, off-flow ones included … that step's manualMinutes".
- **`DOC_LEGEND.level`**: "EXTRA minutes are human time a design adds on a checkpoint" becomes
  "… on any gate or augmented step, off-flow ones included".
- **readme, "Across all variants" sentence**: unchanged. It never said "checkpoint".
- **`.claude/agents/hal.md`**: "apart from declared, priced `EXTRA` minutes on checkpoints"
  becomes "… on gate/augmented steps, off-flow ones included (41 §6, A2)". Staged in
  in-file-readme §4, not applied. It's agent configuration.

#### 6.6.6 Designs repriced under A1 + A2 (2026-09-25)

- **[04 crawl](../../../pipelines/04-scrum-sdlc-crawl.md):** `EXTRA` declared on 6 of 7
  checkpoints at walk's rates (it was 1 of 7). 910 person-min, €1,092/sprint. Design
  €15,922.42/sprint, Δ vs baseline −€7,117.58 (−30.9%). No off-flow `EXTRA`: crawl changes no
  ceremony.
- **[05 walk](../../../pipelines/05-scrum-sdlc-walk.md):** off-flow `EXTRA` now declared on
  `refinement` (5 min/person/session, new and priced, +€84) and `standup` (2 min/person/day,
  relabelled from "moved", design cost unchanged). 1,080 person-min, €1,296/sprint. Design
  €14,904.42/sprint, Δ vs baseline −€8,135.58 (−35.3%).
- **Crawl → walk, like for like: −€1,018.00/sprint (−6.4%).**
