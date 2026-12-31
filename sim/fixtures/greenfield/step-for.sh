#!/usr/bin/env bash
# step-for.sh <signature>: the install's step id whose DECISIONS signature is
# <signature> ("payment" or "model"), read from harness/bin/signs.mjs; the
# fallback is the owner's order in truth.md (S2 payments, S3 AI replies).
sig="$1"; fallback="$2"
id="$(node -e '
  import(process.cwd() + "/harness/bin/signs.mjs").then((m) => {
    const e = Object.entries(m.DECISIONS || {}).find(([, d]) => d && d.signature === process.argv[1]);
    console.log(e ? e[0] : "");
  }).catch(() => console.log(""));' "$sig" 2>/dev/null)"
echo "${id:-$fallback}"
