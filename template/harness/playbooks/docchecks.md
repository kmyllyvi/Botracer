# Playbook: doc checks

Checks what the docs claim against the code, so an agent or a new person isn't sent to a file,
link or command that isn't there. Drift becomes a proposed fix. The script never edits a doc.

## What it checks (`harness/docchecks.json` → `docs`)
- **Paths**: a path in backticks (`src/app.js`, `docs/`) exists. A sentence that says the thing
  was removed, replaced or renamed, or a section under a `history` heading, is left alone.
  Paths git ignores (a database file, a build folder) are made at run time and not checked.
- **Links**: a relative link resolves from the doc's own folder, the way GitHub follows it, and
  its `#anchor` matches a heading.
- **Commands**: in a shell code block, `npm run x`, `npm test`, `yarn x`, `pnpm x` name a script
  a `package.json` has; `node tools/x.mjs` and `./bin/x` name a file that exists; `make x` names a
  Makefile target.
- **Counts**: only a number the doc marks: `12 checks <!-- count: checks/*.mjs -->`. Then the
  number must equal how many files the glob matches. Other numbers are never checked.

Leave dated records out of `docs` (decision records, changelogs, archived tickets): they describe
the past on purpose. A claim that is a placeholder, not a path, goes under `ignore` with a `why`.

## Running it
- `node harness/bin/docchecks.mjs` lists each drift with where it is, what was found, and a
  proposed fix (a diff when the fix is mechanical: a moved file, a typo in a script name, a
  near heading). It changes nothing.
- `node harness/bin/docchecks.mjs --file` also files each new drift in the backlog under
  `# Harden`, as `D-<key>`. A key already there is skipped, so running it weekly is safe. At most
  `maxPerRun` (default 5) are filed per run.
- It is a report, not a gate: drifts never block a commit.

## Work one item
Decide which side is right: usually the code, so fix the doc. If the doc is right and the code
drifted, the item becomes a code fix. Apply the proposed fix only after reading it; it is a
suggestion. The item is done when `docchecks.mjs` no longer lists its key.
