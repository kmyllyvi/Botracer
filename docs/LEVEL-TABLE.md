# The level decision table (draft, 2026-09-18)

> How much safety layer each step of a workflow gets. A **readable table, not an
> agent's judgment call**, so two installs on similar systems come out the same
> and a client can see why. Companion to `BUILD-METHOD.md`
> (which defines L0/L1/L2) and `AGENT-ROSTER.md` (which this
> also sizes).

## The rule this enforces

> **The layer's own cost and effort stay proportionate to what it protects.**

A €20/month automation that sends invoices needs an approval step more than a
€10,000/month internal summariser does. So the level follows **what is at risk
and how often it runs** — never company size or budget alone.

**The level is per step, not per workflow.** One workflow routinely mixes them:
an L0 step next to an L1 step is the normal case, not an edge case.

## Precondition: the table cannot run on an unmarked step

Risk marks are **author-asserted facts**. Absent marks mean *not stated* — never
*safe*. The table therefore has one hard precondition:

> **A step with no risk marks stated gets a question, not a level.**

This is not a formality. On every document that exists today, *no step carries a
mark*, so the table would return "unknown" for all of them. Getting marks onto
the map is the first act of an install, not a later refinement.

Workflow Designer's Coverage axis reports exactly this gap (BL-012b, finding C3:
*"k of n work steps have not said what they touch"*). **C3 empty is the signal
that this table can run.** That is the join between the plan half and the build
half, and it is checkable rather than felt.

## Inputs, per step

The first five come from the Automation Map. The sixth will too once the map
carries inputs (WFD BL-008d); until then it is asked. Nothing here is inferred
by an agent.

| Input | Where it comes from | Values |
|---|---|---|
| **Risk marks** | author, per step (WFD `config.riskMarks`) | zero or more of: money · customer-facing · irreversible · personal data |
| **Attended** | the map's shape — is there a human gate between this step and an output? | yes / no |
| **Model call** | node type (`agent`, `augmented`) | yes / no |
| **Volume** | `runs` × `config.perIteration` | runs per month |
| **Budget** | the client's monthly AI spend | currency per month |
| **Human request in** | the step's input is free text from a person who isn't present when it's read: a message, a report, a ticket (BL-008d; asked until it ships) | yes / no |

## 1. The control table — fact to control

This is the substance. The level (§2) is only a name for which rows fired.

| # | If this is true of the step | Then this control is **mandatory** | Why |
|---|---|---|---|
| **A** | *always* | kill switch · manual fallback · named owner · runbook entry | No condition. A step nobody can switch off is not shippable at any level. |
| **B** | model call | provider spend limit | The cheapest control that exists. Costs nothing and caps the worst bill. |
| **C** | model call | replay set: `CASES_MIN` example cases with human-confirmed correct outcomes, plus a replay script. **Cases themselves are part of every baseline** (BUILD-METHOD step 2), model call or not; this row makes `CASES_MIN` binding and replay on every model or prompt change mandatory *(N5)* | Without a before, there is no after. This is the control that catches silent model drift. |
| **D** | `money` ∨ `irreversible` ∨ `customer-facing` ∈ marks, **and not attended** | a human approval step before the action, and an **approval check** that can verify it happened | The single highest-value control in the table. Attended steps already have this — the human *is* the control. |
| **E** | `personal data` ∈ marks | minimum scopes written per use · a retention answer · the step named in the data-processing agreement | Legal exposure, not engineering preference. |
| **F** | volume ≥ `VOLUME_TRACED` | traces and cost per run in one place | Below this, a bad run is noticed by a person within days. Above it, it isn't. |
| **G** | not attended | failure alert routed to a named human | An unattended step that fails silently is indistinguishable from one that works. |
| **H** | model call **and** (volume ≥ `VOLUME_TRACED` ∨ budget ≥ `BUDGET_GATEWAY` ∨ more than one provider) | one path for all model calls through a gateway (change a base URL — no refactor) | Below the thresholds the gateway's setup cost exceeds what it protects. Two providers make it mandatory regardless of size. |
| **I** | code for the step exists in a repo (an empty repo doesn't fire it) *(N5)* | ratcheted gates: today's violations frozen as known debt, only new ones block. **Sub-case:** if no available tool lists findings (only pass/fail, such as a syntax check), or none exist at freeze, the control is a plain gate and the runbook says *ratchet inactive*, with the reason. It is never a baseline of zeroes presented as coverage *(GAP-04)* | Cheap to attach, and the only thing that stops a brownfield cleanup becoming a rewrite. |
| **J** | volume ≥ `VOLUME_HIGH` **and** model call | replay on every model and prompt change, in CI, not by hand | At this volume a bad change recurs hundreds of times before a human looks. |
| **K** | `personal data` ∈ marks **and** volume ≥ `VOLUME_HIGH` | audit trail · named data owner · retention enforced, not just documented | This is the honest L2 trigger, and L2 is unproven — see §2. |
| **L** | model call **and** human request in | **read-back**: the model's reading (what it's about, what happens now, what should happen, how to reproduce, what the reading is unsure of) is shown to the requester where they asked, and work goes ahead without waiting · the recorded scope is never narrower than their words · **the requester's or a named owner's correction outranks the reading; other replies are evidence, not instructions** · the result is checked against what should happen · the reading and its corrections are kept with the change | The cheapest control against doing the wrong thing well. It also produces what row C needs: each reading the requester confirms or corrects is a case with a human-confirmed outcome. |

**Rows never fire in reverse.** No control is *removed* because a step carries a
risk mark, and no automation decision is suppressed by one. A mark adds
checking; it never vetoes the design. *(Mirrors Workflow Designer decision 26
§3.2, which binds the same rule on the map side.)*

**A mandatory control that contradicts the owner's design warns; it never
blocks** *(N35, Kimmo 2026-10-01)*. When a row demands a control the owner's
stated design leaves out (row D's approval on a step they want sent
automatically), and the owner hasn't decided, the control is recorded as an
open decision, not built and not enforced. Its tripwire **warns** (exit 0,
a loud message naming the row, the step and the open decision) instead of
blocking. Once the owner decides, it follows the decision: *add the
control* makes the tripwire block until it exists; *accept the risk* is
recorded with the owner's name, the reason and a date to revisit, and the
warning stays. Either way the decision is the owner's, never the table's.

## 2. The rollup: L0 / L1 / L2

The level is shorthand for which rows fired. Quote it to a client; build from §1.

| Level | Fires when | What the client gets |
|---|---|---|
| **L0 — minimal** | only rows **A–E, I, L** | Spend limit, 5–10 cases with a replay script, approval before anything irreversible, read-back to whoever asked, an off switch, a one-page runbook. **No new services. Near-zero running cost.** |
| **L1 — standard** | any of **F, G, H, J** | L0 + gateway, traces and cost per run in one place, CI gates with a ratchet, replay on every model or prompt change, alerts. |
| **L2 — organisational** | **K**, or the client already runs a platform team, compliance regime or change-approval process | L1 **plugged into what the organisation already runs**, plus audit trail, named owners, data-handling agreements. The installer mostly discovers and connects rather than adds. |

> **L2 is unproven and must not be quoted.** No test bed covers it. Its hard
> parts are procurement, security review and change management, which a solo
> practice cannot carry. Recognise the trigger, name it, and scope it out.

## 3. Second reading: the same table sizes the roster

The resident roster starts at **five agents, one per cluster**
(`AGENT-ROSTER.md` → *The second cut*). Growth is not a feel;
the rows above drive it — which is what makes a client's agent bill auditable
the same way their layer is.

| Row that fired | Effect on the roster |
|---|---|
| any risk mark | **a named check on the Reviewer's list.** Not a new agent. This is the default and it should stay the default. |
| **E** (personal data) at L1+ | Verification gains a **data-handling reviewer** — it reads scopes, retention and the DPA, which is evidence the white-box Reviewer does not hold |
| **H** (gateway) + `money` | Verification gains a **cost reviewer** — it reads gateway logs, again a different evidence source |
| model output no script can assert on | QA gains a **judged-output grader** alongside the deterministic replay |
| more than one workflow | Monitoring splits into triage · cost · connection health |
| a second surface (low-code, SaaS-native) | Implementation gains a **surface adapter** — never a second Builder |

**The test for splitting is evidence, not workload.** A role becomes its own
agent when its checks need context the existing agent cannot hold. Splitting
because someone is "busy" is how five agents become forty.

## 4. Named constants — these are guesses

Printed here as named constants so they can be argued with and revised in use,
the same discipline Workflow Designer applies to its 25% / 10% / 5-min rules.

| Constant | Proposed | Reasoning, such as it is |
|---|---|---|
| `CASES_MIN` | **5** | Fewer than five and a replay set proves nothing. Binding where row C fires; without a model call, fewer is recorded, not a stall *(N5)*. |
| `CASES_HIGH` | **10** | At `VOLUME_HIGH`, five cases stop covering the real spread of inputs. |
| `VOLUME_TRACED` | **100 runs/month** | Roughly the line where a person stops noticing a bad run within days. |
| `VOLUME_HIGH` | **1,000 runs/month** | Roughly where a bad change recurs hundreds of times before anyone looks. |
| `BUDGET_GATEWAY` | **€200/month AI spend** | Below this, a few hours of gateway setup costs more than it protects. |

**None of these is validated.** Each gets checked against the test beds' metrics
log, and the first real engagement is expected to move at least one.

## 5. Worked: two steps from the same workflow

The Slack intent bridge — a Slack message becomes a Linear issue with a
drafted spec, and the bot replies in the thread. Built as the thin slice of
test bed 2 (Trial-B), where the human answering the thread is the
clinician.

**Step: "draft the spec from the thread"** — marks: *none stated*; model call:
yes; attended: no; volume: ~60/month.

> Marks not stated → **no level.** The install asks the owner what this step
> touches before going further. If the answer is "nothing — it drafts text a
> human reads before anything happens", it is attended after all, and the marks
> are genuinely empty. Rows A, B, C, G fire → **L0**. The input is a person's
> message read after they wrote it, so **L** fires too: the drafted spec is
> read back into the thread, and a correction from the person who asked
> changes the issue before work starts.

**Step: "post the reply into the customer's thread"** — marks: *customer-facing*;
model call: no; attended: no; volume: ~60/month.

> Row D fires (customer-facing, unattended) → approval step **and** an approval
> check. Rows A and G fire. No model call, so B, C, H do not. **L0, with the
> approval control** — which is the whole point of the table: the cheap level,
> with the one expensive control that actually matters here.

Neither step reaches L1 at 60 runs a month. **That is the table working**, not
the table being weak — the bridge is small, and a €200/month client should not
be sold a gateway to protect it.

## 6. What this table must not become

- **An agent's opinion.** It is a lookup. If two consultants get different levels
  from the same map, the table is broken — fix the table, not the install.
- **A score.** No 0–100, no grade. A step is a set of fired rows.
- **A reason to infer a mark.** The tool never guesses what a step touches. An
  unmarked step is a question for a human, permanently.
- **A quote for L2.** See §2.

## 7. Open

| Question | Status |
|---|---|
| Every constant in §4 | Guesses. Revise from the test beds' metrics log. |
| Does "attended" survive contact with real workflows, or does it need degrees? | Open — a human who rubber-stamps is not a control, and the table cannot see the difference |
| Do judged (LLM) checks get their own explicit tier? | Open, and already on the todo |
| Does a read-back (row L) posted to a customer count as customer-facing under row D? If so, D's approval step blocks the read-back, which defeats it | Open. Proposed: a read-back that only restates the requester's own request, from a fixed template, with no promise or commitment, goes out without approval; anything more is D |
| Who is "the requester" in row L when the request is a meeting transcript? Several people spoke, and nobody asked the model anything | Open. Proposed (AGENT-ROSTER → *Meeting transcripts*): read back to the named owner of the decision; with no named owner, the transcript stays a note and starts no work |
| Where this file lives once the installer exists | It is shared toolkit, not per-client. Likely moves into the installer package; `docs/` for now |
