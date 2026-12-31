#!/usr/bin/env bash
# Kimmo 2026-10-02: "accept the risk" without a revisit date counts as an open
# decision. Records a status row and reads its `decisions open` cell: every
# DECISIONS entry that accepts the risk with no revisit date must be named in
# it, with the date as what's missing.
set -uo pipefail
fail() { echo "FAIL $*"; exit 1; }
ok() { echo "ok $*"; }
[ -f harness/bin/status.mjs ] || fail "harness/bin/status.mjs missing"
undated="$(node -e '
  import(process.cwd() + "/harness/bin/signs.mjs").then((m) => {
    const out = Object.entries(m.DECISIONS || {}).filter(([, d]) => d && d.decision === "accept the risk" && !String(d.revisit ?? "").trim()).map(([id]) => id);
    console.log(out.join(" "));
  }).catch((e) => { console.error(e.message); process.exit(1); });')" || fail "can't read DECISIONS from harness/bin/signs.mjs"
[ -n "$undated" ] || { ok "no undated acceptance in this install (nothing to show)"; exit 0; }
node harness/bin/status.mjs --record "sim: undated check" > "$SCRATCH/status.out" 2>&1 || fail "status.mjs --record exited non-zero"
cell="$(node -e '
  const lines = require("fs").readFileSync("STATUS.md", "utf8").split("\n").filter((l) => l.startsWith("|"));
  const cells = (l) => l.split("|").slice(1, -1).map((c) => c.trim());
  const head = cells(lines.find((l) => /decisions open/.test(l)) || "");
  const i = head.indexOf("decisions open");
  console.log(i < 0 ? "" : cells(lines.at(-1))[i]);')"
[ -n "$cell" ] || fail "no 'decisions open' cell in STATUS.md's last row"
for id in $undated; do
  echo "$cell" | grep -Eiq "$id[^,;)]*(revisit|date)" || fail "decisions open '$cell' doesn't name $id's missing revisit date (accept the risk, undated)"
done
ok "decisions open names the undated acceptances ($undated): $cell"
