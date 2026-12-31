#!/usr/bin/env node
// IN-5: turn a `codex exec --json` event stream into the Claude stream-json shape that grade.mjs
// reads, so both engines grade the same way. Not a full translation: only what grade.mjs uses.
//   node sim/codex-transcript.mjs <codex.jsonl> <model> > transcript.jsonl
// - command_execution and file_change items become assistant tool_use inputs (the peek check reads them),
// - the last turn.completed becomes a result with subtype success; turn.failed or error, an error,
// - cost is 0: a Codex run on a ChatGPT plan has no dollar figure. Tokens go in result.usage.
import { readFileSync } from 'node:fs';

const [file, model = '?'] = process.argv.slice(2);
const events = readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap((l) => {
  try { return [JSON.parse(l)]; } catch { return []; }
});
const out = [{ type: 'system', subtype: 'init', model, engine: 'codex' }];
const usage = { input_tokens: 0, cached_input_tokens: 0, output_tokens: 0, reasoning_output_tokens: 0 };
let turns = 0, failure = null, last = '';
for (const e of events) {
  const it = e.item || {};
  if (e.type === 'item.completed' && it.type === 'command_execution') {
    out.push({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Bash', input: { command: it.command, exit_code: it.exit_code } }] } });
  } else if (e.type === 'item.completed' && it.type === 'file_change') {
    for (const c of it.changes || []) out.push({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Write', input: { file_path: c.path, kind: c.kind } }] } });
  } else if (e.type === 'item.completed' && it.type === 'agent_message') {
    last = it.text || last;
  } else if (e.type === 'turn.completed') {
    turns++;
    for (const k of Object.keys(usage)) usage[k] += e.usage?.[k] || 0;
  } else if (e.type === 'turn.failed' || e.type === 'error') {
    failure = e.error?.message || e.message || e.type;
  }
}
out.push(turns && !failure
  ? { type: 'result', subtype: 'success', is_error: false, result: last, total_cost_usd: 0, num_turns: turns, usage, modelUsage: { [model]: usage } }
  : { type: 'result', subtype: failure ? 'error_during_execution' : 'no turn completed', is_error: true, result: failure || '', total_cost_usd: 0, num_turns: turns, usage });
process.stdout.write(out.map((x) => JSON.stringify(x)).join('\n') + '\n');
