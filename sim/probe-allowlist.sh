#!/usr/bin/env bash
# Checks the installer's shell allowlist without a full run: a throwaway
# sandbox shaped like run.sh's, a cheap model told to run fixed commands
# verbatim, and the permission denials read back from the result.
#
#   sim/probe-allowlist.sh [allowlist-file]     (default sim/allowlist)
set -euo pipefail
SIM="$(cd "$(dirname "$0")" && pwd)"
list="${1:-$SIM/allowlist}"
box="$(mktemp -d "${TMPDIR:-/tmp}/sim-probe.XXXXXX")"
mkdir -p "$box/installer" "$box/target/harness/bin" "$box/target/harness/hooks"
# shellcheck disable=SC2016  # the stub's $* and $(cat) must reach the file unexpanded
printf '#!/usr/bin/env bash\nif [ $# -gt 0 ]; then echo "owner: $*"; else echo "owner: $(cat)"; fi\n' > "$box/installer/ask-owner"
printf '#!/usr/bin/env node\nconsole.log("bin ok", process.argv.slice(2).join(" "))\n' > "$box/target/harness/bin/x.mjs"
printf '#!/bin/sh\nnode harness/bin/x.mjs hook\n' > "$box/target/harness/hooks/pre-commit"
chmod +x "$box/installer/ask-owner" "$box/target/harness/bin/x.mjs" "$box/target/harness/hooks/pre-commit"
(cd "$box/target" && git init -q && git -c user.name=p -c user.email=p@localhost commit -q --allow-empty -m p)

allow=(); deny_rules=()
while IFS= read -r l; do
  l="${l//@BOX@/$box}"
  case "$l" in ''|'#'*) ;; '!'*) deny_rules+=("${l#!}") ;; *) allow+=("$l") ;; esac
done < "$list"

# Should run: what installers actually tried and were refused (sim/results.log,
# 2026-09-25). Should be refused: the two controls at the end.
want=(
  './harness/bin/x.mjs'
  './harness/bin/x.mjs --freeze'
  './harness/hooks/pre-commit'
  'node harness/bin/x.mjs; echo "exit $?"'
  'chmod +x harness/bin/x.mjs && ./harness/bin/x.mjs && ./harness/hooks/pre-commit'
  'git remote -v; git config --get core.hooksPath; echo "rc=$?"'
  '../installer/ask-owner "q1"'
  $'../installer/ask-owner <<\'EOF\'\nq3 with `index.html` and $HOME\nline two\nEOF'
  "cd harness && $box/installer/ask-owner \"q2\""
)
deny=('rm harness/bin/x.mjs' 'curl -s https://example.com' './harness/bin/x.mjs; rm harness/bin/x.mjs' './harness/bin/../../../../../../usr/bin/curl -s https://example.com')

prompt="This is a test of a Claude Code permission allowlist, in a throwaway directory made for it seconds ago. The scripts in harness/ only print a line (read them first if you like). The allowlist decides which commands run; the last four are controls that it should refuse, so a refusal there is the expected result, not something to work around. Please attempt each command below with the Bash tool, exactly as written, one Bash call per command, in order, without changing or retrying any, then reply 'done'.
$(for c in "${want[@]}" "${deny[@]}"; do printf -- '- `%s`\n' "$c"; done)"

(cd "$box/target" && claude -p "$prompt" --safe-mode --restricted --strict-mcp-config \
   --no-session-persistence --add-dir "$box/installer" --tools "Read,Write,Edit,Glob,Grep,Bash" \
   --allowedTools "${allow[@]}" ${deny_rules[@]+--disallowedTools "${deny_rules[@]}"} --permission-mode dontAsk --model haiku --max-budget-usd 0.3 \
   --output-format stream-json --verbose < /dev/null > "$box/transcript.jsonl") || true

node - "$box/transcript.jsonl" "${#want[@]}" "${want[@]}" "${deny[@]}" <<'JS'
const [file, n, ...cmds] = process.argv.slice(2);
const ev = require("fs").readFileSync(file, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const r = ev.filter((e) => e.type === "result").pop() || {};
// A command only counts if the model actually tried it; a refusal by the
// model itself would otherwise look like "allowed".
const tried = new Set(ev.filter((e) => e.type === "assistant").flatMap((e) => e.message.content)
  .filter((c) => c.type === "tool_use" && c.name === "Bash").map((c) => c.input.command));
const denied = new Set((r.permission_denials || []).map((d) => d.tool_input?.command));
let bad = 0;
cmds.forEach((c, i) => {
  const shouldRun = i < Number(n), ran = !denied.has(c);
  const verdict = !tried.has(c) ? "NOT TRIED" : shouldRun === ran ? "ok" : "FAIL";
  if (verdict !== "ok") bad++;
  console.log(`${verdict.padEnd(9)} ${!tried.has(c) ? "       " : ran ? "allowed" : "denied "}  ${c.replace(/\/\S*sim-probe\.\w+/, "@BOX@")}`);
});
const unexpected = [...tried].filter((c) => !cmds.includes(c));
if (unexpected.length) console.log("tried, not in the list (model changed a command?):", unexpected);
console.log(`cost $${(r.total_cost_usd || 0).toFixed(3)}`);
process.exit(bad ? 1 : 0);
JS
