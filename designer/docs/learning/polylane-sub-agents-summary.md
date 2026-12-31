# Summary: "Sub-agents are just wrong" (Polylane)

**Source:** https://polylane.com/blog/sub-agents-are-just-wrong/
**Authors:** Aleksandr Diamond and Boris Tane
**Published:** 14 September 2026

## What it is about

A post-mortem from Polylane, an autofix product for cloud incidents, on replacing a pipeline of up to 18 agents (triage, coordinator, up to 15 hypothesis sub-agents, coding agent) with a single agent that handles everything from triage to pull request.

Their core argument is that summarised handoffs lose context. The coding agent received only a plan, without the evidence behind it, and so produced fixes that treated symptoms rather than root causes. Per-stage evaluation passed while the end result failed, and debugging meant reading through dozens of traces.

## What is interesting

They publish before-and-after numbers around the 3 September cutover:

| Metric | Sub-agent pipeline | Single agent |
| --- | --- | --- |
| Median time from detection to pull request | 2.2 hours | 35 minutes |
| p90 time to pull request | 9 days | under 2 hours |
| Share of detected issues ending in a pull request | 0.6% | 4.2% (and rising) |
| Average cost per pull request (USD, as published) | $111 | about $18 |

## Caveats

- One company's before-and-after, with no control.
- The authors concede the cost drop is partly due to other ongoing changes, and every run now starts on a stronger model.
- More pull requests is not the same as better pull requests; no merge or acceptance rate is reported.
- The title overstates the case. The failing pattern was coupled stages with lossy summary handoffs, plus a fifteen-agent ensemble working on the same issue, not sub-agents in general.

## Where the lesson applies (and where it may not)

Polylane's setup is close to a worst case for sub-agents: the final fix depended on raw investigation evidence, so every summary boundary cost something.

Sub-agents remain a reasonable fit for independent, breadth-first, read-heavy work (searching many sources, scanning a large codebase, exploring options in parallel), where the sub-agent consumes a lot of context and returns something small that the parent only needs in condensed form.

Two open points the article does not address:

- If downstream work needs upstream evidence rather than a conclusion, you either pass the evidence through (defeating the isolation) or accept the loss.
- A single agent doing everything in one trace works while investigations fit comfortably in context. For larger investigations, a middle route (sub-agents gather evidence, the main agent keeps the decision and the fix) may be worth testing; the authors do not say whether they tried it.

## Verdict

Worth a skim rather than a full read. The failure-mode diagnosis and the three closing takeaways (handoffs lose more than they save; evaluate the run, not the agents; keep one trace per run) are the useful parts. The daily data tables add little.
