# What goes in the installer (draft, 2026-09-18)

> How to decide which parts of a complex agent system are *core* to the
> installer, and how to find what's missing. Companion to
> `BUILD-METHOD.md` (the method the installer runs),
> `AGENT-ROSTER.md` (the roles) and
> [`../plugin/README.md`](../plugin/README.md) (installer v0).

## The mistake this document prevents

The tempting move, when a mature agent system is available as a reference, is
to read its component list and ask which parts to keep. That produces a
derived design, an IP problem, and — worse — the wrong answer.

**A mature system is the ceiling, not the spec.** It is
evidence the idea scales to many capabilities. It is not evidence about what
to build first, for one reason that settles the question:

> **A mature system cannot tell you what L0 is.** It has no concept of "how
> much layer" — it has all of it. But the sizing decision is the installer's
> most important content. On that, the reference system has zero data.

Only the test beds produce it. The reference system's role is to **check** an
answer the razors below produced, never to supply one.

## The four razors

Run every candidate — agent, script, convention, template — through all four.
Anything that survives is a core candidate.

| # | Razor | The question | What it cuts |
|---|---|---|---|
| 1 | **Uninstall** | Delete this agent. Does anything stop being *enforced*? | If nothing does, it's how the work got done, not what keeps it true. The invariant is already in `PLAN.md` and rule 5 of `AGENT-ROSTER.md`. |
| 2 | **Scale** | Does this job exist with three agents, or only with forty? | Routing, roster drift, context handoff and ownership tracking answer a *scale* problem. A client with one workflow doesn't have that problem; solving it is waste. |
| 3 | **Budget** | Is this justified by a five-figure monthly token spend? | Then it's L1/L2 at best. The rule in `BUILD-METHOD.md` holds: the layer's cost stays proportionate to what it protects. Early clients are two orders of magnitude cheaper. |
| 4 | **Cold start** | Does a client need it on **day one**, with no incident history, no ledger, no conventions? | Most of a mature system's value is accumulated *content*, not mechanism. Ship the mechanism; the content starts empty and accretes. |

### The expected result

Written down in advance, so running the audit can disconfirm it:

**Scripts** (these are what survive razor 1 — the target keeps them when every
agent is gone): case replay runner · ratchet · approval check · doctor script
+ health check · kill switch.

**Readable files** (judgment, frozen so two similar installs come out the same
and the client can see why): the level decision table · connection cards.

**Templates** (the artifacts the offer promises): case format · runbook ·
evidence report · metrics log · connection manifest.

**Conversation**: assess → baseline → wrap → change in thin slices → prove →
hand over.

**Agents in the installed core: zero** — meaning nothing installed *depends*
on an agent to stay safe. Going from a large roster to none is not a loss of
substance; it is the seam the uninstall test defines.

Read that precisely, because it is easy to over-read. A client who keeps
*building* still runs a small **resident** roster — five agents at crawl, one
per operating cluster, listed in `AGENT-ROSTER.md` →
*The second cut*. Removing them costs **speed, not safety**: the gates,
replays, runbook and kill switch keep running. The claim here is about what
the installer must leave behind for the thing to keep working, not about what
it takes to keep shipping.

## Finding what's missing — derive from the offer, not the reference

The second question ("what would we add?") has to be asked from the opposite
direction. A mature internal system has its builders present and exactly one
client: itself. So there are whole categories it never had a reason to build,
and each of them is something the consulting offer promises.

| Missing piece | Why no internal system has it | Where it's promised |
|---|---|---|
| **Baseline capture from someone else's mess** — 5–10 real cases out of existing logs in ≤2 days, a human confirming correct outcomes | A mature system *grew* its baseline over years; it never had to bootstrap one from a stranger's system | `BUILD-METHOD.md` step 2; the ≤2-day pass criterion |
| **The sizing table (L0/L1/L2)** | An internal system has one level: its own, maxed | `BUILD-METHOD.md` → *One installer, sized by the assessment* |
| **The uninstall test as an executable check**, not a principle | Internal systems never have to prove they work with their agents removed | `PLAN.md`; the handover pass criterion |
| **Per-run cost attribution, and planned vs. actual fed back into the map** | A monthly budget pool tells you the total, never whether *one* workflow is worth it | `MAP-TO-BUILD.md` → *The loop back* |
| **Handover artifacts** — runbook, named owner, cold-reader check | Only built when the builders leave | `BUILD-METHOD.md` step 6; Run & Improve |

**Baseline capture is the hardest and most valuable of these.** It is what
makes brownfield sellable at all, and it has no prior art to borrow from.

### One small gap found this way

A setup running two model systems (a frontier API plus a self-hosted model)
already proves the *model call* boundary is load-bearing, and that per-step
model choice is a real planning field. Workflow Designer covers that: per-step
`config.model`, a price table, subscription vs. API mode, and a composed
self-hosted LLM card (model × runtime).

What it does not carry is **fallback** — which model takes over when the
primary is unavailable or over budget, and who is told. That belongs in
WFD's BL-008e (*failure path*) rather than as a new field.

## Why the derivation direction matters

The two routes reach a similar answer by different paths:

- Deriving the core **from a reference system's component list** copies that
  system's shape, assumptions included.
- Deriving it **from the razors, the uninstall invariant and the offer**
  produces our own answer, which a reference system can at most *validate*.

Only the second holds up. This file is the method.

## What to do with this

1. Run the razors against a reference system. Record what survives all
   four.
2. Compare it to the expected result above. **Anything that survives and is
   not on that list is the interesting finding** — it means a razor is wrong
   or the core is bigger than predicted.
3. Feed the survivors into installer v0 only where test bed 1 actually asks
   for them. The gap log stays the spec; this document is a hypothesis.
