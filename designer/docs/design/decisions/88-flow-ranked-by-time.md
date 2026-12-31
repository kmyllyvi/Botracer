# 88. Flow steps ranked by time (shipped)

Date: 2026-12-05. Kimmo, looking at the Scrum baseline map: "no alerts. 45min step is RED when 16h step is yellow?" and "the point is to make the pipeline faster, which means also cheaper. Steps should be ranked mostly based on time it takes. Doesn't matter if it's working or waiting. Those can be summarised below." Replaces decision 47's wiring rule (people, fan-in, pickups on the longest chain) for the colour of a step.

## The rule
- A step's time for one run = **work** (its hands-on minutes ÷ 60; people working together share one clock) + **pickup wait** (pickups into it × the wait per pickup, when set) + **release wait**.
- **Release wait:** a step that runs less often than work reaches it, and that work can't go around to the output, batches. A run waits on average half the gap between two passes: ½ × working hours per iteration ÷ the step's count (40 h a week; one month = 52/12 weeks). Arrival rates follow the forward edges; a batched step passes work on at its own rate, so the step after it (go/no-go after regression) doesn't wait again.
- **Branch:** if work can go around such a step (a step feeding it has another forward way to the output), only some runs take it. Its time counts at that share (count ÷ arrivals), and the share carries on to the steps after it. Example: the run level's incident path after production deploy.
- **Colour:** share of the run's total. Alert from 25 % (`FLOW_TIME_RED`), Attention from 10 % (`FLOW_TIME_YELLOW`). Headcount, converging steps and cost no longer colour anything. Rework loops stay Attention items. Both thresholds include the edge (exactly 10 % is Attention; `classifyFlowStep()` compares with a 1e-9 tolerance, since summed hours give 9.99… %). Each rework loop is one Attention item and counts in the Attention total of the count line (golden G10: 2 alerts · 1 attention · 2 nothing flagged, the 1 being the loop). *(Added 2026-12-16, from the G7/G10 re-key.)*
- **Summary** under the run line and in the Flow head: "Active human work: x · Waiting: y · Total: z per run · work is n% of it".
- The run line stretches the gap before a step by its waiting (pickup + release), 4 units an hour, capped at 80, labelled "N h wait".

## Scrum seeds
CI moved before review in baseline, crawl and walk (the reviewer reads the CI result; the run level already had it). Files and the embedded copies both. Costs and every G0 figure unchanged.

Scrum, per story: baseline 104.7 h (24.7 h work, 80 h waiting for the release, regression red at 80 %, implement yellow at 15 %); crawl 93.3 h; walk 87.2 h; run 0.9 h (no batched release).

Tried and backed out: putting the incident path on its own clock. It breaks the installer import of the crawl export (`harness/test/parts/wfd-import.mjs`: triage → incident decision is a real handoff, and Off flow drops it). Incidents are a second flow with their own count; open as Q67.

## Verified
Golden runner 108/114. The 6 drifts are all in G7 and G10's flow rows, which state the old rule; new figures proposed in Q67, not written into `expected.json`. Harness parts 24/24 green. Real browser (served page): all four Scrum levels render, no console errors, figures above.
