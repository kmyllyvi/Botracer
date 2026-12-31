# Playbook: backlog rates

Is the backlog being worked down, or growing? Items opened and closed per week, and how many are
open at each week's end.

## Running it
- `node harness/bin/rates.mjs` reads the backlog file's own git history (`--weeks 12` by default).
  An item that appears is opened; one ticked `[x]`, or taken out of the file while open, is closed.
- With a tracker, use its export: `node harness/bin/rates.mjs --export issues.csv` (or `.json`),
  with a created date and a closed date per item.
- It flags when more were opened than closed three whole weeks running.

## What to do with a flag
A flag is a question, not a fault. More work coming in than going out may be a good launch week or
a check that files too much. Look at what was opened: if it is noise, tune what files it; if it is
real work, say so at the next planning and decide what waits.
