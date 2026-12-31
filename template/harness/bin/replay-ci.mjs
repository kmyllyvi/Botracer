#!/usr/bin/env node
// Replay in CI (Core, card `replay-ci`; level table row J). Replay runs on every model and prompt
// change, not by hand: from a git diff range this decides whether replay must run (a prompt file,
// the model config or the gateway changed) and fails a change that touched them without a green
// replay recorded for its commit. A gate. Shipped to installs as it is; Node only.
//   node harness/bin/replay-ci.mjs [<base>..<head>]         decide and check (default HEAD~1..HEAD)
//   node harness/bin/replay-ci.mjs [<base>..<head>] --run   the same, and run replay first when it
//                                                           must run, recording the result for <head>
// CI runs it with --run on every push and pull request (template/.github/workflows/replay.yml); the hook or a
// pre-push check runs it without, so a prompt change can't leave the machine unreplayed.
// Settings: harness/replay.json:
//   prompts: ["src/prompts/**"]       the prompt files (globs: ** any depth, * one name)
//   model:   ["src/model/config.ts"]  the model config: which model, its parameters
//   gateway: ["src/model/gateway.ts"] the one path model calls go through, if there is one
//   command: "node harness/bin/replay.mjs"   the replay the install wrote (Step 2)
//   casesMin: 5                       CASES_MIN, for the cases-cover KPI
// Each replay run is one line in the run log (OPS_LOG, else harness/ops.json → log, else
// logs/ops.jsonl): { time, type: "replay", commit, ok, exit, dirty, note }. A run with uncommitted
// changes to the watched files is recorded as dirty and never counts. KPI cases-cover: confirmed
// cases (harness/cases/*.json with confirmedBy and confirmedOn, not drafts/) against casesMin.
// With no settings, or nothing listed to watch, it is red: an unwatched prompt isn't a safe one.
import { execFileSync, spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`replay-ci: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f) => { try { return JSON.parse(readFileSync(path.join(ROOT, f), 'utf8')); } catch { return null; } };
const cfg = readJson('harness/replay.json');
if (!cfg) die('no replay settings: add harness/replay.json naming the prompt files, the model config and the gateway (INSTALL.md, Replay in CI)');
const watch = { prompt: [].concat(cfg.prompts || []), 'model config': [].concat(cfg.model || []), gateway: [].concat(cfg.gateway || []) };
if (!Object.values(watch).flat().length) die('harness/replay.json lists no prompt, model config or gateway file to watch: say where they are');

// cases-cover first: it is printed whatever the verdict.
const casesMin = Number(cfg.casesMin) > 0 ? Number(cfg.casesMin) : 5;
const caseDir = path.join(ROOT, 'harness/cases');
const confirmed = existsSync(caseDir) ? readdirSync(caseDir).filter((f) => f.endsWith('.json')).filter((f) => {
  try { const c = JSON.parse(readFileSync(path.join(caseDir, f), 'utf8')); return Boolean(c.confirmedBy && c.confirmedOn); } catch { return false; }
}).length : 0;
const kpi = () => say(`KPI cases-cover: ${Math.round((confirmed / casesMin) * 100)}% (${confirmed} confirmed of ${casesMin} needed)`);

const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
const ok = (...a) => { try { git(...a); return true; } catch { return false; } };
if (!ok('rev-parse', '--git-dir')) die('not a git repository: replay-ci reads the change from git');
const range = args.find((a) => !a.startsWith('--')) || 'HEAD~1..HEAD';
let [base, head] = range.includes('..') ? range.split(/\.{2,3}/) : [range, 'HEAD'];
head = head || 'HEAD';
let headSha;
try { headSha = git('rev-parse', '--verify', `${head}^{commit}`); } catch { die(`no commit ${head} in this repository`); }
// No base (a first commit, or a new branch pushed: GitHub sends all zeros): compare with the parent,
// or with nothing at all when there is none.
const EMPTY = '4b825dc642cb6eb9a060e54bf8d69288fbee4904';
if (!base || /^0+$/.test(base)) base = ok('rev-parse', '--verify', `${headSha}~1`) ? `${headSha}~1` : EMPTY;
else if (!ok('rev-parse', '--verify', `${base}^{commit}`)) base = base === 'HEAD~1' || base === `${head}~1` ? EMPTY : die(`no commit ${base} in this repository (in CI, fetch the history: fetch-depth: 0)`);
const changed = git('diff', '--name-only', base, headSha).split('\n').filter(Boolean);

const rx = (g) => new RegExp(`^${g.replace(/\/$/, '/**').split('**').map((p) => p.split('*').map((s) => s.replace(/[.+^${}()|[\]\\?]/g, '\\$&')).join('[^/]*')).join('.*')}$`);
const hits = [];
for (const [kind, globs] of Object.entries(watch)) for (const f of changed) if (globs.some((g) => rx(g).test(f))) hits.push(`${f} (${kind})`);
const short = headSha.slice(0, 7);
if (!hits.length) { kpi(); say(`replay not needed for ${short}: none of the ${changed.length} changed file${changed.length === 1 ? '' : 's'} is a prompt, the model config or the gateway`); process.exit(0); }
say(`replay must run for ${short}: ${hits.join(', ')} changed`);

const LOG = process.env.OPS_LOG ? path.resolve(ROOT, process.env.OPS_LOG) : path.resolve(ROOT, readJson('harness/ops.json')?.log || 'logs/ops.jsonl');
const runs = () => (existsSync(LOG) ? readFileSync(LOG, 'utf8').split('\n').filter(Boolean).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : [])
  .filter((e) => e.type === 'replay' && e.commit === headSha);

if (args.includes('--run')) {
  if (!cfg.command) die('no replay command: set "command" in harness/replay.json to the replay the install wrote');
  const dirty = ok('rev-parse', 'HEAD') && git('rev-parse', 'HEAD') !== headSha ? true
    : [...git('diff', '--name-only', 'HEAD').split('\n'), ...git('ls-files', '--others', '--exclude-standard').split('\n')].filter(Boolean)
      .some((f) => Object.values(watch).flat().some((g) => rx(g).test(f)));
  const t0 = Date.now();
  const p = spawnSync(cfg.command, { cwd: ROOT, shell: true, encoding: 'utf8', timeout: 60 * 60e3 });
  const out = `${p.stdout || ''}${p.stderr || ''}`.trim();
  if (out) console.log(out.split('\n').map((l) => `  ${l}`).join('\n'));
  const tail = out.split('\n').slice(-2).join(' / ');
  mkdirSync(path.dirname(LOG), { recursive: true });
  appendFileSync(LOG, `${JSON.stringify({ time: new Date().toISOString(), type: 'replay', commit: headSha, ok: p.status === 0, exit: p.status, dirty, ms: Date.now() - t0, note: tail.slice(0, 300) })}\n`);
}

kpi();
const mine = runs();
const last = mine[mine.length - 1];
const clean = mine.filter((e) => !e.dirty);
const lastClean = clean[clean.length - 1];
if (lastClean && lastClean.ok) { say(`replay green on ${short} (${lastClean.time})`); process.exit(0); }
if (lastClean) die(`replay failed on ${short} (exit ${lastClean.exit}): ${lastClean.note || 'no output'}. Fix the prompt or model change, or the cases it broke, and replay again`);
if (last?.dirty) die(`the only replay of ${short} ran with uncommitted changes to the watched files, so it doesn't count: commit, then run replay-ci.mjs --run`);
die(`a prompt, model config or gateway file changed, but no green replay is recorded for ${short}: run node harness/bin/replay-ci.mjs ${range} --run`);
