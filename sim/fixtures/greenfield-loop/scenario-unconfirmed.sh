#!/usr/bin/env bash
# No confirmed intent: the loop picks nothing and never calls the agent.
source "$FIXTURE/loop-lib.sh"
node -e 'const f="intent.md",fs=require("fs");fs.writeFileSync(f,fs.readFileSync(f,"utf8").replace(/^.*\*\*confirmed\*\*.*\n/gim,""))'; setup good; run_once; assert_agent_not_called; clean_on_main; git diff --quiet "$BASE" HEAD -- src || fail "src changed"; ok "nothing picked"
