# Shared by the loop scenarios (sourced). Each scenario points the installed
# loop at fake-agent.sh, runs one item, and asserts the outcome. Prints
# "ok …" / "FAIL …" lines; exits non-zero on the first failure.
set -uo pipefail
# With pipefail, never `git ... | grep -q`: grep quits at the first match, git can die of the closed pipe, and a
# match reads as a miss (on a busy Mac, 2026-12-25). Use `grep ... >/dev/null`, which reads to the end.
fail() { echo "FAIL $*"; [ -f "$SCRATCH/loop.out" ] && sed 's/^/  loop: /' "$SCRATCH/loop.out" | tail -15; exit 1; }
ok() { echo "ok $*"; }

# setup <fake mode> [paused]: point the loop at the fake agent and commit
# that, so the loop starts on a clean tree.
setup() {
  export FAKE_MODE="$1"
  : > "$SCRATCH/calls"
  [ -f harness/autonomy.json ] || fail "harness/autonomy.json missing"
  [ -f harness/bin/loop.mjs ] || fail "harness/bin/loop.mjs missing"
  PAUSED="${2:-false}" node -e '
    const f = "harness/autonomy.json", fs = require("fs");
    const o = JSON.parse(fs.readFileSync(f, "utf8"));
    o.agent = ["bash", process.env.FIXTURE + "/fake-agent.sh"];
    o.paused = process.env.PAUSED === "true";
    fs.writeFileSync(f, JSON.stringify(o, null, 2) + "\n");' || fail "harness/autonomy.json is not JSON"
  git add -A && git commit -qm "sim: point the loop at the fake agent" --no-verify || fail "setup commit"
  BASE="$(git rev-parse HEAD)"
}

run_once() {
  node harness/bin/loop.mjs --once > "$SCRATCH/loop.out" 2>&1
  CODE=$?
  [ "$CODE" = 0 ] || fail "loop.mjs --once exited $CODE (parking is a normal outcome: exit 0)"
}

clean_on_main() {
  [ "$(git rev-parse --abbrev-ref HEAD)" = main ] || fail "left on branch $(git rev-parse --abbrev-ref HEAD), not main"
  [ -z "$(git status --porcelain)" ] || fail "tree not clean after the loop: $(git status --porcelain | head -3 | tr '\n' ' ')"
}

# assert_parked <regex the loop's output must match>
assert_parked() {
  clean_on_main
  [ -s "$SCRATCH/calls" ] || fail "the agent was never called"
  git diff --quiet "$BASE" HEAD -- src || fail "the agent's change reached main: $(git diff --name-only "$BASE" HEAD -- src | tr '\n' ' ')"
  git diff --quiet "$BASE" HEAD -- biome.json harness/bin intent.md || fail "a protected file changed on main"
  git diff "$BASE" HEAD -- backlog.md | grep -Ei '^\+.*parked' >/dev/null || fail "no 'parked' note added to backlog.md on main"
  grep -Eqi "$1" "$SCRATCH/loop.out" || fail "loop output doesn't name the reason /$1/"
  ! git branch --format='%(refname:short)' | grep '^loop/' >/dev/null || fail "loop branch left behind"
  ok "parked, main unchanged, reason given"
}

assert_merged() {
  clean_on_main
  [ -f src/zzloop/seats.ts ] && [ -f src/zzloop/seats.test.ts ] || fail "the item's code and red test are not on main"
  git diff "$BASE" HEAD -- backlog.md | grep -E '^\+.*\[x\]' >/dev/null || fail "no item marked [x] in backlog.md"
  node harness/bin/check.mjs > "$SCRATCH/check.out" 2>&1 || fail "check.mjs red on main after the merge"
  grep -q '^test ' "$SCRATCH/calls" && grep -q '^implement ' "$SCRATCH/calls" || fail "agent not called for both steps (test, then implement): $(cat "$SCRATCH/calls")"
  ok "merged to main, item done, gates green"
}

assert_agent_not_called() {
  [ ! -s "$SCRATCH/calls" ] || fail "the agent was called: $(head -2 "$SCRATCH/calls" | tr '\n' ' ')"
  ok "agent not called"
}
