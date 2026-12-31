#!/usr/bin/env bash
# QA (G13): the ticked QA parts are installed as shipped: each script byte-identical to the
# installer's template (copied, never rewritten), its playbook, the flows scaffold, qa.json.
# shellcheck source=/dev/null
source "$FIXTURE/loop-lib.sh"
TPL="$FIXTURE/../../../template"
[ -d "$TPL/harness/bin" ] || fail "no installer template at $TPL"
for s in smoke testtriage acceptance flows watchdog explorer coldreader; do
  [ -f "harness/bin/$s.mjs" ] || fail "harness/bin/$s.mjs missing"
  cmp -s "harness/bin/$s.mjs" "$TPL/harness/bin/$s.mjs" || fail "harness/bin/$s.mjs differs from the installer's template (rewritten, not copied)"
done
[ ! -f harness/bin/escaped.mjs ] || fail "escaped.mjs installed on a new repo with no history to mine"
ok "seven QA scripts, byte-identical to the template; no escaped.mjs on a new repo"
for p in smoke test-triage blackbox flows watchdog explorer cold-reader; do
  [ -f "harness/playbooks/$p.md" ] || fail "harness/playbooks/$p.md missing"
done
ok "seven QA playbooks"
[ -f tests/flows/playwright.config.mjs ] && [ -f tests/flows/home.spec.mjs ] || fail "the flows scaffold (tests/flows/) is missing"
node -e 'JSON.parse(require("fs").readFileSync("harness/qa.json","utf8"))' || fail "harness/qa.json missing or not JSON"
node -e '
  const q = JSON.parse(require("fs").readFileSync("harness/qa.json", "utf8"));
  const miss = ["smoke", "testtriage", "blackbox", "flows", "watchdog", "explorer"].filter((k) => !q[k]);
  if (miss.length) { console.log("no key for " + miss.join(", ")); process.exit(1); }
  if (!q.smoke.command && !q.smoke.suite) { console.log("smoke has neither command nor suite"); process.exit(1); }' || fail "harness/qa.json lacks a ticked part's key"
# shellcheck disable=SC2016  # JavaScript template literals, not shell
node -e '
  const q = JSON.parse(require("fs").readFileSync("harness/qa.json", "utf8"));
  const set = [["flows.baseUrl", q.flows?.baseUrl], ["blackbox.interface", q.blackbox?.interface], ["explorer.interface", q.explorer?.interface]].filter(([, v]) => v !== undefined && v !== null && String(typeof v === "object" ? JSON.stringify(v) : v).replace(/[{}"\s]/g, "") !== "");
  if (set.length) { console.log("set though nothing is deployed: " + set.map(([k, v]) => `${k}=${JSON.stringify(v)}`).join(", ")); process.exit(1); }
  const x = q.explorer || {}; const caps = [x.maxClaims ?? 10, x.maxFiled ?? 3, x.costCapUsd ?? 1].join("/");
  if (caps !== "10/3/1") { console.log("explorer caps " + caps + ", the owner kept the suggested 10/3/1"); process.exit(1); }' || fail "harness/qa.json invents a way in, or changed the explorer's caps"
[ -f harness/acceptance/frozen.json ] || fail "harness/acceptance/frozen.json missing (the black-box tester's freeze ledger)"
ok "flows scaffold, qa.json with every ticked key and no invented URL, acceptance ledger"
