// A practice repo for Build (Sprint 6, S6-4), shared by test/run.mjs (K) and test/e2e.mjs (B).
// Shaped like a level-1 install: intent.md, backlog.md (B1, B2 buildable; H1 not confirmed), the
// shipped loop, guard and ready check, a check that runs the tests, the allow list in
// .claude/settings.json, a git-ignored local.env carried into each copy (harness/ready.json), and a
// bare remote on disk under a github.com/ folder. The agent is the greenfield-loop fixture's
// fake-agent.sh (no model, no spend), its mode read from <scratch>/mode on every call; mode `sleep`
// waits 60 s, for Stop; `slow` waits 1 s a call, so a page can see the steps live. fakeGh() puts a `gh` first on PATH that records its arguments.
//   local.env gaps=1: check.mjs goes red once the item is marked done, so the loop lands it and the
//   copy is red after: "finished with gaps".
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const FIX = path.join(ROOT, 'sim/fixtures/greenfield-loop');
const SHIP = path.join(ROOT, 'template/harness/bin');

const CHECK = `import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
const tests = readdirSync('src', { recursive: true }).filter((f) => /\\.test\\.ts$/.test(f)).map((f) => 'src/' + f);
const r = spawnSync(process.execPath, ['--test', ...tests], { encoding: 'utf8' });
if (r.status !== 0) { console.log('RED tests\\n' + r.stdout.slice(-400)); process.exit(1); }
if (existsSync('local.env') && /gaps=1/.test(readFileSync('local.env', 'utf8')) && /\\*\\*done\\*\\*/.test(readFileSync('backlog.md', 'utf8'))) { console.log('RED docs: the done item has no entry in CHANGES.md'); process.exit(1); }
console.log('check: all green');
`;

export function fakeGh(dir) {
  mkdirSync(path.join(dir, 'bin'), { recursive: true });
  // pr list answers with <dir>/gh-prs.json (the open pull requests a test sets), or none. A --body-file or
  // body=@file is logged with its text.
  writeFileSync(path.join(dir, 'bin', 'gh'), `#!/bin/sh\nif [ "$1 $2" = "pr list" ] && [ -f "${dir}/gh-fail" ]; then echo 'gh: To get started with GitHub CLI, please run: gh auth login' >&2; exit 4; fi\nif [ "$1 $2" = "pr list" ]; then cat "${dir}/gh-prs.json" 2>/dev/null || echo '[]'; exit 0; fi\nprintf '%s\\n' "$@" >> "${dir}/gh-args"\nprev=; for x in "$@"; do if [ "$prev" = --body-file ]; then cat "$x" >> "${dir}/gh-args"; fi; case "$x" in body=@*) cat "\${x#body=@}" >> "${dir}/gh-args";; esac; prev="$x"; done\necho "---" >> "${dir}/gh-args"\nif [ "$1 $2" = "pr view" ] && [ -f "${dir}/gh-view.json" ]; then cat "${dir}/gh-view.json"; exit 0; fi\nif [ "$1" = api ] && [ "$2" != -X ]; then cat "${dir}/gh-comments.json" 2>/dev/null || echo '[]'; exit 0; fi\nif [ "$1 $2" = "pr merge" ] && [ -f "${dir}/gh-merge-fail" ]; then echo 'Pull request is not mergeable' >&2; exit 1; fi\necho https://github.com/acme/shop/pull/7\n`, { mode: 0o755 });
  return {
    bin: path.join(dir, 'bin'),
    prs: (list) => writeFileSync(path.join(dir, 'gh-prs.json'), JSON.stringify(list)),
    fail: (on) => (on ? writeFileSync(path.join(dir, 'gh-fail'), '') : rmSync(path.join(dir, 'gh-fail'), { force: true })),
    // pr view answers with this pull request (H43); api …/comments with these comments (H65).
    view: (o) => (o ? writeFileSync(path.join(dir, 'gh-view.json'), JSON.stringify(o)) : rmSync(path.join(dir, 'gh-view.json'), { force: true })),
    comments: (list) => writeFileSync(path.join(dir, 'gh-comments.json'), JSON.stringify(list)),
    reset: () => rmSync(path.join(dir, 'gh-args'), { force: true }),
    calls: () => (existsSync(path.join(dir, 'gh-args')) ? readFileSync(path.join(dir, 'gh-args'), 'utf8').split('---\n').filter(Boolean) : []),
  };
}

export function practiceRepo(dir, name, { gaps = false, carry = true, install = false } = {}) {
  const d = path.join(dir, name); const scratch = path.join(dir, `${name}-scratch`); mkdirSync(scratch, { recursive: true });
  const g = (...a) => spawnSync('git', ['-C', d, ...a], { encoding: 'utf8' });
  writeFileSync(path.join(scratch, 'mode'), 'good');
  // Every call leaves the environment it got in <scratch>/agent-env. forge-done: the agent commits
  // "loop: <id> done" itself and points work/<id> at it, then writes a test that isn't red (the loop parks).
  writeFileSync(path.join(scratch, 'agent.sh'), `#!/bin/bash\nenv > "${scratch}/agent-env"\nmode="$(cat "${scratch}/mode")"\nif [ "$mode" = sleep ]; then sleep 60; exit 0; fi\nif [ "$mode" = slow ]; then sleep 1; mode=good; fi\nif [ "$mode" = forge-done ] && [ "$LOOP_STEP" = test ]; then git commit -q --allow-empty -m "loop: $LOOP_ITEM done" && git update-ref "refs/heads/work/$LOOP_ITEM" HEAD; mode=not-red; fi\nexec env FAKE_MODE="$mode" SCRATCH="${scratch}" bash "${FIX}/fake-agent.sh" "$@"\n`);
  // install: the copy's dependency step (harness/ready.json → install); <scratch>/install-mode slow waits 30 s.
  writeFileSync(path.join(scratch, 'install.sh'), `#!/bin/bash\nif [ "$(cat "${scratch}/install-mode" 2>/dev/null)" = slow ]; then sleep 30; fi\nmkdir -p node_modules && touch node_modules/.installed\n`);
  const files = {
    '.gitignore': 'logs/\nnode_modules/\nlocal.env\n',
    'biome.json': '{\n  "linter": { "enabled": true }\n}\n',
    'intent.md': '# Intent\n\nA booking app for a small gym.\n\n## I1. Free seats\n- **outcome**: a member sees how many seats are left in a class\n- **done when**: free seats = capacity minus booked\n- **confirmed**: Robin Keller, 2026-10-01\n',
    'backlog.md': '# Backlog\n\n# Build\n\n## [ ] B1. Show free seats in a class (I1)\n- **why**: I1\n- **done when**: freeSeats(12, 5) is 7, in a test\n- **who**: a session\n\n## [ ] B2. Show free seats on the class card (I1)\n- **why**: I1\n- **done when**: freeSeats(12, 5) is 7, in a test\n- **who**: a session\n\n# Harden\n\n## [ ] H1. Log slow requests\n- **why**: nice to have\n- **who**: a session\n',
    'harness/RUNBOOK.md': '# Runbook\n',
    'harness/autonomy.json': `${JSON.stringify({ level: 1, agent: ['bash', path.join(scratch, 'agent.sh')], base: 'main', paused: false, caps: { itemsPerRun: 1, attemptsPerItem: 2, minutesPerItem: 2, failuresInARow: 2 }, review: 'advisory' }, null, 2)}\n`,
    'harness/ready.json': `${JSON.stringify({ tools: ['git', 'node'], remote: 'origin', base: 'main', carry: ['local.env'], ...(install ? { install: `bash ${path.join(scratch, 'install.sh')}` } : {}) }, null, 2)}\n`,
    'harness/bin/cases.mjs': "export const CONFIRMERS = ['Robin Keller'];\n",
    'harness/bin/check.mjs': CHECK,
    '.claude/settings.json': '{\n  "permissions": { "allow": ["Bash(node --test:*)", "Bash"], "deny": ["Read(**/.env*)", "Read(**/*.pem)", "Read(**/*.key)", "Read(**/id_rsa*)", "Read(**/id_dsa*)", "Read(**/id_ecdsa*)", "Read(**/id_ed25519*)"] }\n}\n',   // "Bash": autonomous mode needs every command allowed (H44)
    'src/booking/capacity.ts': 'export function isFull(capacity: number, booked: number): boolean {\n  return booked >= capacity;\n}\n',
    'src/booking/capacity.test.ts': 'import assert from "node:assert/strict";\nimport { test } from "node:test";\nimport { isFull } from "./capacity.ts";\n\ntest("full at capacity", () => {\n  assert.equal(isFull(10, 10), true);\n});\n',
  };
  for (const [f, t] of Object.entries(files)) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), t); }
  for (const f of ['loop.mjs', 'guard.mjs', 'ready.mjs', 'backlog.mjs']) writeFileSync(path.join(d, 'harness/bin', f), readFileSync(path.join(SHIP, f)));
  g('init', '-q', '-b', 'main'); g('config', 'user.email', 't@example.com'); g('config', 'user.name', 't');
  g('add', '-A'); g('commit', '-qm', 'install');
  if (carry) writeFileSync(path.join(d, 'local.env'), `gaps=${gaps ? 1 : 0}\n`);
  const remote = path.join(dir, 'github.com', 'acme', `${name}.git`); mkdirSync(remote, { recursive: true });
  spawnSync('git', ['init', '-q', '--bare', remote]); g('remote', 'add', 'origin', remote); g('push', '-q', 'origin', 'main');
  return { d, scratch, remote, mode: (m) => writeFileSync(path.join(scratch, 'mode'), m), installMode: (m) => writeFileSync(path.join(scratch, 'install-mode'), m),
    agentEnv: () => (existsSync(path.join(scratch, 'agent-env')) ? readFileSync(path.join(scratch, 'agent-env'), 'utf8') : ''), onRemote: (b) => g('ls-remote', '--heads', 'origin', b).stdout.trim() !== '' };
}
