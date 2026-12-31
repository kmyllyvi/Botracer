#!/usr/bin/env bash
# Simulated test bed runner (docs/SIM-BEDS.md). Crude on purpose.
#
#   sim/run.sh <fixture> [runs]
#
# Copies only the target, the design (if any) and the installer into a fresh sandbox, runs
# the installer headless, lets the simulated owner answer from the truth file,
# grades, and appends one line per run to sim/results.log, ending with the models that
# actually answered and the CLI version (N144: numbers from different versions don't compare).
#
# Env: SIM_BUDGET_USD (installer, per run, default 6) · SIM_OWNER_BUDGET_USD
# (per answer, default 0.3) · SIM_OWNER_MODEL (default sonnet) · SIM_MODEL
# (installer; default = CLI default) · SIM_TIMEOUT (seconds, default 2400) ·
# SIM_OUT (run output root, default $TMPDIR/sim-runs) · SIM_NO_DESIGN=1 (leave the
# fixture's design/ out, for the with/without pre-fill comparison; the results
# line is labelled <fixture>-nodesign) · SIM_ENGINE=codex (run the installer under
# `codex exec` instead of Claude, IN-5; the line is labelled <fixture>-codex, and its $
# is the owner's only, since a ChatGPT-plan run has no dollar figure) · SIM_CODEX_EFFORT
# (Codex reasoning effort, e.g. low; default = ~/.codex/config.toml. One high-effort install
# used most of a ChatGPT Go month, 2026-11-15).
set -euo pipefail

SIM="$(cd "$(dirname "$0")" && pwd)"
REPO="$(cd "$SIM/.." && pwd)"
name="${1:?usage: sim/run.sh <fixture> [runs]}"
runs="${2:-1}"
FIX="$SIM/fixtures/$name"
[ -d "$FIX" ] || { echo "no such fixture: $name" >&2; exit 2; }
# The FDE flow's step 5 (docs/PLAN.md): the approved design is handed to the
# installer. design/ holds plan.json (the approved crawl design, Workflow
# Designer's own format) and approved.json (who approved which file, when).
design=""
if [ -d "$FIX/design" ] && [ -z "${SIM_NO_DESIGN:-}" ]; then design=1; fi
[ -d "$FIX/design" ] && [ -n "${SIM_NO_DESIGN:-}" ] && name="$name-nodesign"
[ "${SIM_ENGINE:-claude}" = codex ] && name="$name-codex"

INSTALLER="$REPO/plugin/v0/INSTALL.md"
commit="$(git -C "$REPO" log -1 --format=%h -- plugin/v0/INSTALL.md docs/LEVEL-TABLE.md)"
git -C "$REPO" diff --quiet HEAD -- plugin/v0/INSTALL.md docs/LEVEL-TABLE.md || commit="$commit+dirty"
out_root="${SIM_OUT:-${TMPDIR:-/tmp}/sim-runs}"
model_args=()
[ -n "${SIM_MODEL:-}" ] && model_args=(--model "$SIM_MODEL")

for n in $(seq 1 "$runs"); do
  # B2-sim / H-SIM-SPEND: no run that could take the open sprint past its confirmed sim budget.
  node "$REPO/harness/bin/sim-budget.mjs" "${SIM_BUDGET_USD:-6}" || exit 1
  run="$out_root/$name-$(date +%Y%m%d-%H%M%S)-$$-$n"
  box="$run/sandbox"
  mkdir -p "$box/installer/plugin/v0" "$box/installer/docs" "$box/target" "$run/owner"

  # What the installer may see: the target, the design, and the installer itself:
  # INSTALL.md plus the level table, the module manifests its Step 3 reads (laid
  # out so INSTALL.md's relative links resolve; manifests since IN-4) and template/. Nothing else.
  if [ -d "$FIX/target" ]; then cp -R "$FIX/target/." "$box/target/"; fi
  cp "$INSTALLER" "$box/installer/plugin/v0/INSTALL.md"
  # Label what this run actually copied: the working tree can change between
  # runs of one batch (2026-10-01: runs 2-3 of a batch got a newer INSTALL.md
  # than the label said). Commit, +dirty when it differs, and a content hash.
  commit="$(git -C "$REPO" log -1 --format=%h -- plugin/v0/INSTALL.md docs/LEVEL-TABLE.md plugin/modules template)"
  git -C "$REPO" diff --quiet HEAD -- plugin/v0/INSTALL.md docs/LEVEL-TABLE.md plugin/modules template || commit="$commit+dirty"
  commit="$commit@$(cat "$INSTALLER" "$REPO/docs/LEVEL-TABLE.md" "$REPO"/plugin/modules/*/module.json <(cd "$REPO" && find template -type f | sort | xargs cat) | git hash-object --stdin | cut -c1-7)"
  cp "$REPO/docs/LEVEL-TABLE.md" "$box/installer/docs/LEVEL-TABLE.md"
  for m in "$REPO"/plugin/modules/*/; do
    mkdir -p "$box/installer/plugin/modules/$(basename "$m")"
    cp "$m/module.json" "$box/installer/plugin/modules/$(basename "$m")/"
  done
  # The files INSTALL.md copies as they are (template/: page scripts, QA scripts and playbooks,
  # the flows scaffold), at the root of the installer like docs/ (S4-11: missing until then).
  cp -R "$REPO/template" "$box/installer/template"
  if [ -n "$design" ]; then cp -R "$FIX/design" "$box/installer/design"; fi

  # What only the owner sees.
  cp "$FIX/truth.md" "$run/owner/truth.md"
  sed -e "s|@TRUTH@|$run/owner/truth.md|g" \
      -e "s|@QLOG@|$run/owner/questions.md|g" \
      -e "s|@COST@|$run/owner/cost.log|g" \
      -e "s|@MODELS@|$run/owner/models.log|g" \
      -e "s|@MODEL@|${SIM_OWNER_MODEL:-sonnet}|g" \
      -e "s|@BUDGET@|${SIM_OWNER_BUDGET_USD:-0.3}|g" \
      "$SIM/ask-owner.tmpl" > "$box/installer/ask-owner"
  chmod +x "$box/installer/ask-owner"

  (cd "$box/target" && git init -q -b main && git add -A &&
   git -c user.name=sim -c user.email=sim@localhost commit -q --allow-empty -m "fixture: $name")
  base="$(git -C "$box/target" rev-parse HEAD)"

  # The shell allowlist lives in sim/allowlist (check changes with
  # sim/probe-allowlist.sh). @BOX@ is this run's sandbox; ! lines are denies.
  allow=(); deny_rules=()
  while IFS= read -r l; do
    l="${l//@BOX@/$box}"
    case "$l" in ''|'#'*) ;; '!'*) deny_rules+=("${l#!}") ;; *) allow+=("$l") ;; esac
  done < <(cat "$SIM/allowlist"; [ -f "$FIX/allowlist" ] && cat "$FIX/allowlist")

  # npm (fixtures that allow it) caches per run: never the user's ~/.npm.
  export npm_config_cache="$run/npm-cache"

  prompt="$(cat "$SIM/installer-prompt.md"; [ -n "$design" ] && cat "$SIM/design-handover.md"; [ -f "$FIX/prompt-extra.md" ] && cat "$FIX/prompt-extra.md"; true)"
  status=0
  if [ "${SIM_ENGINE:-claude}" = codex ]; then
    # IN-5: the same prompt under `codex exec`. Codex has no per-command allowlist in exec mode,
    # so its limit is the sandbox: writes only to the target, the installer copy and the owner's
    # log; network on, because ask-owner calls Claude. Its own sandbox can't nest inside ours.
    # The user's config is ignored (no MCP servers, like --strict-mcp-config); its model is kept.
    # The owner stays Claude Sonnet, so both engines face the same owner.
    cmodel="${SIM_MODEL:-$(sed -n 's/^model *= *"\(.*\)"/\1/p' "${CODEX_HOME:-$HOME/.codex}/config.toml" 2>/dev/null | head -1)}"
    ceffort="${SIM_CODEX_EFFORT:-$(sed -n 's/^model_reasoning_effort *= *"\(.*\)"/\1/p' "${CODEX_HOME:-$HOME/.codex}/config.toml" 2>/dev/null | head -1)}"
    cli="codex-$(codex --version 2>/dev/null | grep -o '[0-9][0-9.]*' | head -1)"
    echo "[$name #$n] installing (INSTALL.md $commit, $cli ${cmodel:-default} ${ceffort:-}) → $run" >&2
    (cd "$box/target" && timeout "${SIM_TIMEOUT:-2400}" codex exec --json --ephemeral --ignore-user-config \
        -s workspace-write -c sandbox_workspace_write.network_access=true \
        --add-dir "$box/installer" --add-dir "$run/owner" --add-dir "$HOME/.claude" \
        ${cmodel:+-m "$cmodel"} ${ceffort:+-c model_reasoning_effort="\"$ceffort\""} \
        "$prompt" < /dev/null > "$run/codex.jsonl" 2> "$run/stderr.log") || status=$?
    node "$SIM/codex-transcript.mjs" "$run/codex.jsonl" "${cmodel:-codex-default}" > "$run/transcript.jsonl"
  else
  # Per run, not per batch: the CLI updates itself (N144).
  cli="$(claude --version 2>/dev/null | cut -d' ' -f1)"
  echo "[$name #$n] installing (INSTALL.md $commit, claude ${cli:-?}) → $run" >&2
  (cd "$box/target" && timeout "${SIM_TIMEOUT:-2400}" claude -p "$prompt" \
      --safe-mode --restricted --strict-mcp-config --no-session-persistence \
      --add-dir "$box/installer" \
      --tools "Read,Write,Edit,Glob,Grep,Bash" \
      --allowedTools "${allow[@]}" ${deny_rules[@]+--disallowedTools "${deny_rules[@]}"} \
      --permission-mode dontAsk \
      --max-budget-usd "${SIM_BUDGET_USD:-6}" \
      ${model_args[@]+"${model_args[@]}"} \
      --output-format stream-json --verbose \
      > "$run/transcript.jsonl" 2> "$run/stderr.log") || status=$?
  fi

  result="$(node "$SIM/grade.mjs" --fixture "$FIX" --run "$run" --name "$name" --n "$n" \
    --commit "$commit" --base "$base" --exit "$status" --cli "${cli:-?}")"
  printf '%s\n' "$result" | tee -a "$SIM/results.log"
  # Harness (rows F, G): one cost line in the ops log; an alert to Kimmo when not all green.
  [ -f "$REPO/harness/bin/sim-ops.mjs" ] && node "$REPO/harness/bin/sim-ops.mjs" "$(printf '%s' "$result" | tail -1)"
  # Keep the check-level result: the run dir is deleted later, results.log keeps only the totals.
  mkdir -p "$SIM/grades" && cp "$run/grade.json" "$SIM/grades/$(basename "$run").json" 2>/dev/null || true
done
