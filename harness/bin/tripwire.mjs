#!/usr/bin/env node
// Tripwires (rows C, D, G and the worst-break rule). Fails closed; warnings exit 0.
//   row C: a model call in the code with fewer than CASES_MIN confirmed cases blocks.
//   row D: accepted risks warn (never block) and name the step, the decision and its revisit date;
//          a decision flipped to "add the control" blocks until the approval check exists.
//          Decisions are read from harness/DECISIONS.md, their one home (H94): each "## <id> <word> ...: row D"
//          entry is step "<id>-<word>" (B1 push → B1-push), with its Decision, By and Revisit lines.
//   row G: a sign of running software with no tested alert route blocks.
//   worst: a step whose worst break has no test warns and names its backlog item.
//   budget: a confirmed sprint plan with no budget line (or usageStart) warns (lesson L7); closed sprints (with a retro) are skipped.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { ROOT, confirmed } from './cases.mjs';
import { CASES_MIN, WORST } from './signs.mjs';

let red = 0; let warn = 0;
const say = (kind, msg) => { console.log(`${kind} ${msg}`); if (kind === 'RED  ') red++; if (kind === 'warn ') warn++; };

// Row C: model calls are the headless agent CLI in the sim runner.
const runner = path.join(ROOT, 'sim/run.sh');
const modelCalls = existsSync(runner) ? (readFileSync(runner, 'utf8').match(/\bclaude -p\b/g) ?? []).length : 0;
const nCases = confirmed().length;
if (modelCalls && nCases < CASES_MIN) say('RED  ', `row C: ${modelCalls} model calls, ${nCases} confirmed cases (need ${CASES_MIN})`);
else say('green', `row C: ${modelCalls} model calls, ${nCases} confirmed cases`);

// Row D, from harness/DECISIONS.md.
function decisions() {
  const page = path.join(ROOT, 'harness/DECISIONS.md');
  if (!existsSync(page)) return {};
  const out = {};
  for (const e of readFileSync(page, 'utf8').split(/^## /m).slice(1)) {
    const head = e.split('\n')[0];
    if (!/\brow D\b/.test(head)) continue;
    const [id, word] = head.split(':')[0].trim().split(/\s+/);
    const field = (name) => e.match(new RegExp(`\\*\\*${name}:\\*\\*[ \\t]*([^\\n]*)`))?.[1].trim() ?? '';
    out[word ? `${id}-${word}` : id] = {
      decision: field('Decision') || 'not decided',
      by: field('By').split(',')[0].trim() || 'nobody',
      revisit: field('Revisit').match(/^\d{4}-\d{2}-\d{2}/)?.[0] ?? '',
    };
  }
  return out;
}
const today = new Date().toISOString().slice(0, 10);
for (const [step, d] of Object.entries(decisions())) {
  if (d.decision === 'add the control') {
    const check = path.join(ROOT, `harness/bin/approval-check-${step}.mjs`);
    if (!existsSync(check)) say('RED  ', `row D: ${step}: control decided, approval-check-${step}.mjs missing`);
  } else {
    const due = d.revisit && d.revisit <= today ? ', REVISIT DUE' : '';
    say('warn ', `row D: ${step}: ${d.decision} by ${d.by} (revisit ${d.revisit || 'none: counts as open'}${due})`);
  }
}

// Row G: signs of running software.
const signs = ['Dockerfile', 'Procfile', 'fly.toml', 'vercel.json', 'serverless.yml'].filter((f) => existsSync(path.join(ROOT, f)));
const wf = path.join(ROOT, '.github/workflows');
if (existsSync(wf)) signs.push(...readdirSync(wf).filter((f) => f.startsWith('deploy')).map((f) => `.github/workflows/${f}`));
if (signs.length) {
  const ops = JSON.parse(readFileSync(path.join(ROOT, 'harness/ops.json'), 'utf8'));
  if (ops.route === 'stderr' || !ops.testedOn) say('RED  ', `row G: ${signs[0]} found, but a failure would reach nobody (route ${ops.route}, tested ${ops.testedOn || 'never'})`);
}

// Worst break per step.
for (const [step, w] of Object.entries(WORST)) {
  const has = w.test && existsSync(path.join(ROOT, w.where)) && readFileSync(path.join(ROOT, w.where), 'utf8').includes(`'${w.test}:`);
  if (w.test && !has) say('RED  ', `worst ${step}: ${w.test} is named but not found in ${w.where}`);
  else if (w.test) say('green', `worst ${step}: ${w.test} in ${w.where}`);
  else say('warn ', `worst ${step}: no test yet for "${w.break}" (backlog ${w.item})`);
}

// Budget (L7): a plan with confirmedBy filled must carry a budget line the loop can measure.
const sprints = path.join(ROOT, 'loop/sprints');
if (existsSync(sprints)) {
  for (const n of readdirSync(sprints).sort()) {
    const f = path.join(sprints, n, 'plan.md');
    if (!existsSync(f) || existsSync(path.join(sprints, n, 'retro.md'))) continue; // closed sprints are history
    const t = readFileSync(f, 'utf8');
    if (!/^confirmedBy:[ \t]*\S/m.test(t)) continue;
    if (!/^(budget|usageStart):[ \t]*\S/m.test(t)) say('warn ', `budget: loop/sprints/${n}/plan.md is confirmed but has no budget line`);
  }
}

console.log(`tripwire: ${red ? `${red} red` : 'green'}${warn ? `, ${warn} warnings` : ''}`);
process.exit(red ? 1 : 0);
