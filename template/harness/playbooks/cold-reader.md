# Playbook: cold reader

Before hand-over, a fresh session with only `RUNBOOK.md` must be able to run the gates, switch
the layer off and remove it. If it can't, the runbook isn't good enough yet. Run it again
whenever the runbook changes a lot.

## The run
1. `node harness/bin/coldreader.mjs` checks the runbook has what a cold reader needs: a named
   owner, the gates, how to pause, how to switch off, how to remove the layer, and that every
   command it names is there. Fix what it reports first.
2. Make a throw-away copy of the repository (a fresh clone, never the owner's working copy).
3. `node harness/bin/coldreader.mjs --prompt` prints the brief. Start a **fresh** session (no
   memory of the install, no other files) with that brief, working in the copy.
4. Save its JSON answer, then in the copy: `node <path to coldreader.mjs> --removed` checks the
   layer really is gone (no `harness/`, no harness hook). Run it from a copy of the script
   outside `harness/`, since the layer was just removed.
5. In the real repository: `node harness/bin/coldreader.mjs --report <answer.json> --file`.
   Each gap becomes one `R-` item under `# Harden`; it is red if the reader ran no gates or
   could not switch the layer off or remove it.
6. Fix the runbook for each gap, then run a fresh cold reader again until it is clean.

A gap the copy caused (a branch that only exists on the owner's machine, a setting you changed
for the test) is closed with that reason, not fixed.

A headless install that can't start a fresh session does the check itself and says so in
`METRICS.md`: *cold reader: self-check only, not independently verified*.
