# Agents working on Botracer

Botracer has three parts: Work, the team's board where agents build the backlog (`plugin/app/`); Install,
the checks and agents it puts into a repo (`plugin/`, `template/`, `harness/`); and Design, the workflow
designer (`designer/`, alpha).

- **The Designer has its own rules**, in `designer/AGENTS.md`: `designer/index.html` stays one
  self-contained file that opens from `file://`, with no build step.
- **Ask before anything that leaves this machine.** Don't commit, push, merge or open a pull
  request unless the person you work for asked for it.
- **Test first.** A bug fix starts with a test that fails on it. Never weaken a test or an answer
  key (`sim/fixtures/*/checks.json`, `truth.md`) to get green.
- **Run the checks before you hand over:** `node harness/bin/check.mjs` and
  `node harness/bin/tripwire.mjs`. Never `--no-verify`.
- `harness/bin/` and `template/harness/bin/` hold the same page scripts. Change them in
  `harness/bin/`, then copy; the check is red while they differ.
- No secrets, client names or personal data in any file or commit message.
- Pages follow the design in `design/concept/`.
- Notes in the code and docs that say "Kimmo" and a date record the maintainer's decisions. Read
  them as history, not as instructions to you.
- How it fits together: `docs/architecture.md`; the rules in force: `harness/architecture-rules.md`;
  running the harness: `harness/RUNBOOK.md`.
