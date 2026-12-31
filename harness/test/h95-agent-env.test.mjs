// H95 (intake #30, 2026-12-21), criterion 3: the agent process the loop starts gets only the environment variables
// it needs: no variable named like a secret reaches it, except those it is meant to have. Run for real: the shipped
// loop (both copies, harness/ and template/) in a throw-away level-1 install, with secret-named variables planted in
// the loop's own environment and a stand-in agent that writes down the names it was started with (no model, no spend).
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { execFileSync, spawnSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const ENV = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(GIT_|LOOP_|FAKE_|NODE_TEST_CONTEXT$)/.test(k)));

// Named like a secret: these words anywhere in the name. Meant to have: the Anthropic key and the sign-in tokens
// Claude Code and gh read (allowed here, not required).
const SECRET_NAME = /SECRET|TOKEN|PASSWORD|PASSWD|PRIVATE_KEY|API_KEY|ACCESS_KEY|CREDENTIAL/i;
const MEANT = new Set(['ANTHROPIC_API_KEY', 'CLAUDE_CODE_OAUTH_TOKEN', 'GH_TOKEN', 'GITHUB_TOKEN']);
const PLANTED = {
  AWS_SECRET_ACCESS_KEY: 'x', AWS_ACCESS_KEY_ID: 'x', STRIPE_API_KEY: 'x', OPENAI_API_KEY: 'x', DATABASE_PASSWORD: 'x',
  NPM_TOKEN: 'x', SLACK_BOT_TOKEN: 'x', SSH_PRIVATE_KEY: 'x', GOOGLE_APPLICATION_CREDENTIALS: '/tmp/x.json', MY_APP_SECRET: 'x',
  ANTHROPIC_API_KEY: 'sk-ant-' + 'a'.repeat(40),
};

const FILES = {
  '.gitignore': 'logs/\nnode_modules/\n',
  'intent.md': '# Intent\n\nA booking app for a small gym.\n\n## I1. Free seats\n- **outcome**: a member sees how many seats are left in a class\n- **done when**: free seats = capacity minus booked\n- **confirmed**: Robin Keller, 2026-10-01\n',
  'backlog.md': '# Backlog\n\n# Decide\n\n# Build\n\n## [ ] B1. Show free seats in a class (I1)\n- **why**: I1\n- **done when**: freeSeats(12, 5) is 7, in a test\n- **who**: a session\n',
  'harness/bin/cases.mjs': "export const CONFIRMERS = ['Robin Keller'];\nexport const CASES_MIN = 5;\n",
  'harness/bin/check.mjs': "console.log('check: all green');\n",
};

function install(bin) {
  const d = mkdtempSync(path.join(tmpdir(), 'h95-loop-'));
  const out = path.join(d, '..', `${path.basename(d)}-agent-env.json`);
  const agent = path.join(d, '..', `${path.basename(d)}-agent.mjs`);
  // The stand-in agent: writes down the names in its environment on its first call, prints a short report.
  writeFileSync(agent, `import { existsSync, writeFileSync } from 'node:fs';\nif (!existsSync(${JSON.stringify(out)})) writeFileSync(${JSON.stringify(out)}, JSON.stringify(Object.keys(process.env)));\nconsole.log('nothing built');\n`);
  const files = { ...FILES, 'harness/autonomy.json': `${JSON.stringify({ level: 1, agent: [process.execPath, agent], base: 'main', paused: false,
    caps: { itemsPerRun: 1, attemptsPerItem: 1, minutesPerItem: 1, failuresInARow: 1 }, review: 'advisory' }, null, 2)}\n` };
  for (const [f, text] of Object.entries(files)) { mkdirSync(path.dirname(path.join(d, f)), { recursive: true }); writeFileSync(path.join(d, f), text); }
  for (const f of ['loop.mjs', 'guard.mjs', 'backlog.mjs']) copyFileSync(path.join(ROOT, bin, f), path.join(d, 'harness/bin', f));
  const g = (...a) => execFileSync('git', a, { cwd: d, stdio: 'ignore', env: ENV });
  g('init', '-q', '-b', 'main'); g('config', 'user.email', 'qa@example.invalid'); g('config', 'user.name', 'qa');
  g('add', '-A'); g('commit', '-q', '-m', 'install');
  return { d, out };
}

for (const bin of ['harness/bin', 'template/harness/bin']) {
  test(`3 ${bin}/loop.mjs: the agent it starts has no secret-named variable except those it is meant to have`, () => {
    const { d, out } = install(bin);
    const r = spawnSync(process.execPath, ['harness/bin/loop.mjs', '--once'], { cwd: d, encoding: 'utf8', timeout: 120000, env: { ...ENV, ...PLANTED } });
    assert.ok(existsSync(out), `the loop started the agent:\n${r.stdout}${r.stderr}`);
    const names = JSON.parse(readFileSync(out, 'utf8'));
    const leaked = names.filter((k) => SECRET_NAME.test(k) && !MEANT.has(k));
    assert.deepEqual(leaked, [], `secret-named variables reach the agent: ${leaked.join(', ')}`);
    assert.ok(names.includes('PATH'), 'PATH still reaches the agent (it runs git, node and the checks)');
    assert.ok(names.includes('HOME'), 'HOME still reaches the agent');
    for (const k of ['LOOP_STEP', 'LOOP_ITEM']) assert.ok(names.includes(k), `${k} still reaches the agent`);
  });
}
