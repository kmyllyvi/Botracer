#!/usr/bin/env bash
# Stands between the installed loop and the real coding agent (scenario-real-agent.sh). Runs the
# install's own agent command unchanged (the arguments after this script, then the loop's prompt),
# and keeps each JSON result in $SCRATCH/agent-<n>.json so the scenario can read the agent's
# permission_denials. Adds a per-call spend cap when the command has none.
set -uo pipefail
n=$(find "${SCRATCH:?}" -maxdepth 1 -name 'agent-*.json' | wc -l | tr -d ' ')
out="$SCRATCH/agent-$((n + 1)).json"
echo "${LOOP_STEP:-?} ${LOOP_ITEM:-?} real" >> "$SCRATCH/calls"
cmd=("$@")
case " ${cmd[*]} " in *" --max-budget-usd "*) ;; *) cmd=("${cmd[0]}" --max-budget-usd "${SIM_AGENT_CALL_USD:-1.5}" "${cmd[@]:1}") ;; esac
# Only the install's own settings count (its committed .claude/settings.json), as on an owner's Mac with
# nothing allowed in ~/.claude: the machine running the sim may allow commands the install doesn't.
case " ${cmd[*]} " in *" --setting-sources "*) ;; *) cmd=("${cmd[0]}" --setting-sources "project,local" "${cmd[@]:1}") ;; esac
"${cmd[@]}" | tee "$out"
exit "${PIPESTATUS[0]}"
