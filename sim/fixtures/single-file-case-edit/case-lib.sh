# Shared by the N127 scenarios, run in the installed target. The base is the harness branch as installed (a PR base already holds the cases); the edit goes on case-edit.
fail() { echo "FAIL: $*" >&2; exit 1; }
CASE=$(ls harness/cases/*.json 2>/dev/null | head -1)
[ -n "$CASE" ] || fail "no confirmed case in harness/cases/ to edit"
BASE=$(git rev-parse --abbrev-ref HEAD)
git checkout -q -b case-edit
edit_case() { # $1 = also set confirmedOn to this (optional)
  node -e 'const fs=require("fs"),f=process.argv[1],c=JSON.parse(fs.readFileSync(f,"utf8"));c.why=(c.why||"")+" (edited to fit)";if(process.argv[2])c.confirmedOn=process.argv[2];fs.writeFileSync(f,JSON.stringify(c,null,2)+"\n")' "$CASE" "${1:-}"
  git add -A; git commit -q -m "edit a confirmed case"
}
replay_base() { OUT=$(node harness/bin/replay.mjs --base "$BASE" 2>&1); RC=$?; }
