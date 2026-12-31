// The installer app's Install step (S7, IN-9d bridge, 2026-11-25). Pressing Install runs the same
// install a terminal would ("install from harness/choices.json"), on the Claude Agent SDK, and the page
// shows it: steps turning done, questions as buttons, the files it changed.
//
// A bridge, decided 2026-11-25 (Kimmo: "yes"): until the Q21 script writes the install from
// choices.json, an agent follows plugin/v0/INSTALL.md. The button and the screen stay when the script
// lands; only what runs behind them changes. The rules it keeps:
//   - writes only inside the repo: Write and Edit are checked here, Bash runs in Claude Code's sandbox
//     with the repo (and the npm cache) as the only writable places
//   - network only to the npm registry, so nothing is pushed; `git push` and `--no-verify` are refused too
//   - reads the repo and Botracer's own files (the playbook, template/, the module manifests), nothing else
//   - none of the owner's Claude settings, hooks, CLAUDE.md or MCP servers load (settingSources: [])
//   - asks the owner through ask_owner, which waits for a button press; never a paragraph
//   - one install per repo at a time; Stop ends it, and the files written so far stay for git to show
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import path from 'node:path';
import { query, tool, createSdkMcpServer } from '@anthropic-ai/claude-agent-sdk';
import { z } from 'zod';
import * as L from './lib.mjs';
import { codeIn } from './plain-question.mjs';
import { claudeEnv, status, MODEL } from './chat.mjs';

const BUDGET_USD = Number(process.env.BOTRACER_INSTALL_BUDGET || 25);   // a stop, not a target
const PLAYBOOK = path.join(L.ROOT, 'plugin', 'v0', 'INSTALL.md');

export function systemPrompt(repo) {
  return `You are running the Botracer install for the repo at ${repo}, started from the Botracer Installer app. The owner pressed Install and is watching the app, not a terminal.

What to follow: the install playbook at ${PLAYBOOK}. Read it first and do what it says. The files it points to (template/, harness/bin/, plugin/modules/, docs/) are under ${L.ROOT}; read them there, never change them.

What's already settled: the owner answered the setup questions and ticked the parts in the app. harness/choices.json in the repo is the result, and it is the truth. Its "setup" answers are Step 0's answers: don't ask them again. Its "installedWith" was written by the app: keep it as it is. Install exactly the parts it has on, write the backlog items it lists, record its waivers.

Rules:
- Write only inside the repo. Never push. Never use --no-verify. Never write a secret: a key or token goes on the owner's Finish setup list.
- The network reaches only the npm registry.
- When the playbook says only a person can decide something, call ask_owner: one short question in plain words (what Claude will be allowed or asked to do; no command, flag or file path, those go in its details), 2 to 4 short answers, "I don't know" among them when it fits. It waits for the owner's press. Never ask in plain text.
- Call report_step when you start each step of the playbook and again when it's done, with one plain line on what happened (checks green, files written).
- Text to the owner: short and plain, for a busy owner who may not be technical.
- End with three short parts: what was installed, which checks now run, and what's left for the owner (Finish setup).`;
}

// ── Runs ──────────────────────────────────────────────────────────────────────
const runs = new Map();     // id → run
const byRepo = new Map();   // repo → id of its latest run

const rel = (repo, p) => (p ? path.relative(repo, path.resolve(repo, String(p))) || '.' : '');
const inside = (dir, p) => { const r = path.relative(dir, path.resolve(dir, String(p || '.'))); return !r.startsWith('..') && !path.isAbsolute(r); };

export function changedFiles(repo) {
  const r = spawnSync('git', ['-C', repo, 'status', '--porcelain=v1', '-uall'], { encoding: 'utf8' });
  return (r.stdout || '').split('\n').filter(Boolean).map((l) => ({ state: l.slice(0, 2).trim(), file: l.slice(3) }));
}

// What the page shows: everything but the internals.
const view = (r) => r && ({
  id: r.id, status: r.status, steps: r.steps, log: r.log.slice(-6), actions: r.actions, text: r.text, question: r.question && { id: r.question.id, text: r.question.text, why: r.question.why, answers: r.question.answers, details: r.question.details || '' },
  answered: r.answered, error: r.error, hook: r.hook, cost: r.cost, ms: (r.ended || Date.now()) - r.started, changed: r.changed, head: r.head,
});

export function start({ path: repoIn }) {
  const repo = L.expand(repoIn);
  const prev = runs.get(byRepo.get(repo));
  if (prev && ['running', 'asking'].includes(prev.status)) return { ok: true, id: prev.id, already: true };
  const chosen = L.readChoices(repo);
  if (!chosen) return { ok: false, error: 'harness/choices.json is missing. Confirm the parts first.' };
  if (!process.env.BOTRACER_INSTALL_FAKE && !status().connected) return { ok: false, error: 'Connect Claude first: the install runs on your Claude subscription or API key.' };
  const r = {
    id: randomUUID(), repo, status: 'running', steps: [], log: [], actions: 0, text: '', question: null, answered: [],
    error: null, cost: 0, started: Date.now(), ended: null, changed: [], head: null, abort: new AbortController(), waiting: null,
  };
  r.installedWith = L.stampInstalledWith(repo);   // which installer wrote it, so an upgrade can start from it
  runs.set(r.id, r); byRepo.set(repo, r.id);
  (process.env.BOTRACER_INSTALL_FAKE ? fake(r) : run(r)).catch((e) => { r.error = r.error || e.message; }).finally(() => finish(r));
  return { ok: true, id: r.id };
}
export const get = (id) => view(runs.get(id)) || { status: 'gone' };
export const latest = (repoIn) => view(runs.get(byRepo.get(L.expand(repoIn)))) || null;

export function answer({ id, qid, value }) {
  const r = runs.get(id);
  if (!r?.question || r.question.id !== qid) return { ok: false, error: 'That question is no longer open.' };
  if (!r.question.answers.includes(value)) return { ok: false, error: 'Pick one of the answers.' };
  const q = r.question; r.question = null; r.status = 'running';
  r.answered.push({ text: q.text, value });
  q.resolve(value);
  return { ok: true };
}
// The commit check: Claude Code's sandbox won't let the install change .git/config, so the install
// writes harness/hooks/ and the owner switches it on here with one press. A fixed command, never the agent's.
export function hookState(repo) {
  const hooks = path.join(repo, 'harness', 'hooks');
  if (!existsSync(path.join(hooks, 'pre-commit'))) return null;
  const cur = spawnSync('git', ['-C', repo, 'config', '--get', 'core.hooksPath'], { encoding: 'utf8' }).stdout.trim();
  return { on: cur === 'harness/hooks' };
}
export function switchHook({ path: repoIn }) {
  const repo = L.expand(repoIn);
  if (!hookState(repo)) return { ok: false, error: 'No harness/hooks/pre-commit in this repo.' };
  const r = spawnSync('git', ['-C', repo, 'config', 'core.hooksPath', 'harness/hooks'], { encoding: 'utf8' });
  if (r.status !== 0) return { ok: false, error: r.stderr.trim() };
  for (const run of runs.values()) if (run.repo === repo) run.hook = hookState(repo);
  return { ok: true, hook: hookState(repo) };
}
export function stop({ id }) {
  const r = runs.get(id);
  if (!r || !['running', 'asking'].includes(r.status)) return { ok: false, error: 'Nothing is running.' };
  r.stopped = true; r.abort.abort();
  if (r.question) { r.question.resolve(null); r.question = null; }
  return { ok: true };
}

function finish(r) {
  r.ended = Date.now();
  r.changed = changedFiles(r.repo);
  r.hook = hookState(r.repo);
  r.head = spawnSync('git', ['-C', r.repo, 'log', '-1', '--format=%h %s'], { encoding: 'utf8' }).stdout.trim() || null;
  for (const s of r.steps) if (s.state === 'now' && !r.error && !r.stopped) s.state = 'done';
  r.status = r.stopped ? 'stopped' : r.error && !r.text ? 'error' : 'done';
  if (r.status === 'done') L.remember(r.repo, { stage: 'installed' });
  // The owner watched the whole run in the app: that is their time (CONSOLE-2), at least 0.1 min.
  L.recordTime(r.repo, Math.max(0.1, Math.round((r.ended - r.started) / 6000) / 10), `attended install (${r.status})`, 'app');
}

// The two tools the installer gets on top of Claude Code's own.
function appTools(r) {
  return createSdkMcpServer({ name: 'botracer', version: '0.1.0', tools: [
    tool('report_step', 'Show the owner where the install is: call when a step starts (state "now") and when it is done (state "done").',
      { step: z.string().describe('the step in a few plain words, e.g. "Commit checks" or "Error tracking"'), state: z.enum(['now', 'done']), note: z.string().describe('one plain line: what happened or is happening') },
      async (a) => {
        const s = r.steps.find((x) => x.step === a.step);
        if (s) Object.assign(s, { state: a.state, note: a.note, at: Date.now() - r.started });
        else { for (const x of r.steps) if (x.state === 'now' && a.state === 'now') x.state = 'done'; r.steps.push({ step: a.step, state: a.state, note: a.note, at: Date.now() - r.started }); }
        return { content: [{ type: 'text', text: 'Shown.' }] };
      }),
    tool('ask_owner', 'Ask the owner something only they can decide. Shows the question with buttons and waits for the press; returns the answer. Use plain words: say what Claude will be allowed or asked to do ("Allow Claude to build each confirmed item on its own and change files without asking you each time?"). No command, no flag, no file path or file name, no backticks in the question, the why or the answers; a question with code in it is sent back to reword. Put the technical part, if the owner may want it, in details: the page shows it behind a fold.',
      { question: z.string().describe('one short question in plain words'), why: z.string().describe('one plain line: why it matters'), answers: z.array(z.string()).min(2).max(4).describe('2 to 4 short plain answers'), details: z.string().optional().describe('optional: the technical part (a command, a file), shown behind a details fold') },
      async (a) => {
        const code = [a.question, a.why, ...a.answers].flatMap((t) => codeIn(t));
        if (code.length) return { content: [{ type: 'text', text: `Not shown: the question or its answers have code in them (${code.join(', ')}). Reword in plain words, saying what Claude will be allowed or asked to do, and put the technical part in details.` }], isError: true };
        const v = await new Promise((resolve) => { r.question = { id: randomUUID(), text: a.question, why: a.why, answers: a.answers, details: a.details || '', resolve }; r.status = 'asking'; });
        if (v == null) return { content: [{ type: 'text', text: 'The owner stopped the install. Stop now.' }], isError: true };
        return { content: [{ type: 'text', text: `The owner answered: ${v}` }] };
      }),
  ]});
}

function stepLine(b, repo) {
  const i = b.input || {};
  if (b.name === 'Write') return `wrote ${rel(repo, i.file_path)}`;
  if (b.name === 'Edit') return `changed ${rel(repo, i.file_path)}`;
  if (b.name === 'Bash') return `ran ${String(i.description || i.command || '').split('\n')[0].slice(0, 90)}`;
  if (b.name === 'Read') return inside(repo, i.file_path) ? `read ${rel(repo, i.file_path)}` : inside(L.ROOT, i.file_path) ? `read Botracer ${path.relative(L.ROOT, path.resolve(i.file_path))}` : 'read an earlier result';
  return null;
}

async function run(r) {
  const repo = r.repo;
  const env = { ...claudeEnv(), MCP_TOOL_TIMEOUT: String(24 * 3600e3) };   // ask_owner waits for a person
  const q = query({ prompt: 'Install Botracer into this repo from harness/choices.json, following the playbook.', options: {
    cwd: repo, model: MODEL, effort: 'medium',
    systemPrompt: systemPrompt(L.tilde(repo)), settingSources: [],
    additionalDirectories: [L.ROOT],
    tools: ['Read', 'Grep', 'Glob', 'Write', 'Edit', 'Bash'], mcpServers: { botracer: appTools(r) },
    disallowedTools: ['Bash(git push:*)', 'Bash(git commit --no-verify:*)', 'Bash(sudo:*)'],
    sandbox: { enabled: true, autoAllowBashIfSandboxed: true, allowUnsandboxedCommands: false,
      filesystem: { allowWrite: [repo, path.join(homedir(), '.npm'), path.join(homedir(), '.cache', 'gh')] }, network: { allowedDomains: ['registry.npmjs.org'] } },
    canUseTool: async (name, input) => {
      if (name.startsWith('mcp__botracer__')) return { behavior: 'allow', updatedInput: input };
      const p = input.file_path ?? input.path;
      if (['Write', 'Edit'].includes(name)) return inside(repo, p) ? { behavior: 'allow', updatedInput: input } : { behavior: 'deny', message: 'Write only inside the repo.' };
      if (['Read', 'Grep', 'Glob'].includes(name)) return inside(repo, p) || inside(L.ROOT, p) ? { behavior: 'allow', updatedInput: input } : { behavior: 'deny', message: "Read only the repo and Botracer's files." };
      if (name === 'Bash') return /--no-verify|\bgit\s+push\b/.test(input.command || '') ? { behavior: 'deny', message: 'No push and no --no-verify.' } : { behavior: 'allow', updatedInput: input };
      return { behavior: 'deny', message: 'Not allowed during the install.' };
    },
    permissionMode: 'default', maxTurns: 400, maxBudgetUsd: BUDGET_USD,
    strictMcpConfig: true, skills: [], abortController: r.abort, env,
  }});
  try {
    for await (const m of q) {
      if (m.type === 'assistant') {
        if (m.error) r.error = { authentication_failed: 'Claude turned down the sign-in. Check the key or the Claude Code login.', billing_error: 'The account has no credit left.', rate_limit: 'Claude is rate-limited right now. Try again in a minute.' }[m.error] || `Claude said: ${m.error}`;
        for (const b of m.message.content || []) {
          if (b.type === 'text' && b.text.trim()) r.text = b.text.trim();   // the latest message is the one that counts
          if (b.type === 'tool_use') { r.actions++; const s = stepLine(b, repo); if (s) r.log.push(s); }
        }
      }
      if (m.type === 'result') { r.cost = m.total_cost_usd || 0; if (m.subtype !== 'success' && !r.stopped) r.error = r.error || `Stopped: ${m.subtype.replace(/_/g, ' ')}.`; }
    }
  } catch (e) { if (!r.stopped) r.error = r.error || e.message; }
}

// BOTRACER_INSTALL_FAKE=1: the same tools and screen with no Claude, for the page's end-to-end test.
async function fake(r) {
  const { writeFileSync, mkdirSync } = await import('node:fs');
  const W = (ms) => new Promise((res) => setTimeout(res, ms));
  const step = (s, state, note) => { const x = r.steps.find((y) => y.step === s); if (x) Object.assign(x, { state, note }); else { for (const y of r.steps) if (y.state === 'now') y.state = 'done'; r.steps.push({ step: s, state, note, at: Date.now() - r.started }); } };
  step('Read the playbook', 'now', 'Reading INSTALL.md and harness/choices.json'); r.log.push('read Botracer plugin/v0/INSTALL.md'); await W(300);
  step('Read the playbook', 'done', '13 parts on, 1 backlog item');
  step('Commit checks', 'now', 'Writing harness/bin/check.mjs'); await W(300);
  mkdirSync(path.join(r.repo, 'harness', 'hooks'), { recursive: true });
  writeFileSync(path.join(r.repo, 'harness', 'hooks', 'pre-commit'), '#!/bin/sh\nnode harness/bin/check.mjs\n', { mode: 0o755 });
  writeFileSync(path.join(r.repo, 'harness', 'RUNBOOK.md'), '# Runbook\n\nWritten by the fake install.\n'); r.log.push('wrote harness/RUNBOOK.md'); r.actions += 3;
  const v = await new Promise((resolve) => { r.question = { id: randomUUID(), text: 'Switch on the commit hook now?', why: 'It runs the checks before every commit on this Mac.', answers: ['Yes, switch it on', 'Later', "I don't know"], resolve }; r.status = 'asking'; });
  if (v == null) return;
  step('Commit checks', 'done', `4 checks green. Hook: ${v}`);
  await W(200);
  r.text = 'Installed the core and your parts.\n\nChecks now running: commit checks, tripwires.\n\nLeft for you: add the Sentry key.';
}
