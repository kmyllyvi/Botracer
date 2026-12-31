# Playbook: map import

If the team drew its workflow in the Designer, the install starts from that drawing instead
of asking every question again. The map pre-fills; the owner confirms in one batch. A value in the
map is what whoever drew it asserted (maybe a model's output pasted in), so it never decides a
control until the owner confirms it.

## Steps
1. `node harness/bin/wfd-import.mjs [map] [--workflow <id>]`. The map is the project's own
   `project.botracer`, or an exported `plan.json` with `approved.json` beside it. It writes
   `harness/import/proposed.json` and `harness/import/summary.md`.
2. **A draft** (an export with no `approved.json`, or one that doesn't match the file): nothing is
   pre-filled. Use the steps as the list to ask about, one by one, as without a map.
3. **Otherwise** put `summary.md` to the owner in **one** question that names the design: *the
   design says step 2 handles personal data, step 4 touches money, nobody checks step 5 before it
   reaches the customer; confirm or correct*. Plain words, no row letters.
4. Write each correction into `proposed.json` (the step's `marks`, `attended`, `modelCall`,
   `perMonth` or `costPerRun`; `marksStated: true` where the owner says a step touches none of the
   four marks). Then `node harness/bin/wfd-import.mjs --confirm "<owner's name>"`. It recomputes the
   rows from the corrected values and lists each correction.
5. Every correction is a finding: copy them to `ASSESSMENT.md` under *Design and reality
   disagree* (the step, what the design says, what the owner says, which the levels use: the
   owner's).

## Always asked, never read off the map
- whether a person's free-text request reaches a model step (row L);
- the worst silent break of each step;
- whether code for the step exists, and whether more than one model provider is used;
- marks on a step the map leaves unmarked: not stated is not safe.

## Never
- Never confirm for the owner, and never treat a confirmed proposal as the end of the questions
  above. The owner confirms the map's values: they are the owner's own intent, given at the install.
- Never edit the map. The Designer owns it; a changed export no longer matches its approval.
