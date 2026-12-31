// Traces (Watch module, card `traces`; INSTALL.md G14, row F). Wraps one run of the product, a job,
// a request, an agent's task, so its steps, their timings, its model calls and how it ended sit in
// the run log together. Plain JavaScript (ES module, no dependencies): import it from Node or TypeScript.
//   import { startRun } from './ops/trace.mjs';
//   const run = startRun('nightly-digest', { customers: 42 });
//   const rows = await run.step('fetch', async (span) => { span.set({ rows: 10 }); return load(); });
//   run.model({ model: 'claude-haiku-4-5', inputTokens: 1200, outputTokens: 300 });  // a call made
//       // outside the gateway; the gateway logs its own when given { run }
//   run.end('done');   // or 'failed', 'parked', ...; a step that throws ends its span as failed
// Every line goes to the run log (runlog.mjs: OPS_LOG, else harness/ops.json → log), personal data
// hidden first (runlog.mjs redact: field names with a personal word, emails and phone numbers in text):
//   { type: "trace", run, kind: "run",  event: "start" | "end", name, outcome, ms, attrs }
//   { type: "trace", run, kind: "span", name, span, parent, ms, ok, error, attrs }
//   { type: "cost",  run, span, step, model, inputTokens, outputTokens, costUsd, ms }   one per model
//       call, the same cost line as cost.ts writes, so the weekly report counts the spend once.
//       costUsd comes from the call, else from harness/ops.json → gateway.prices; unknown is null,
//       which lowers the cost-known KPI.
// harness/bin/traces.mjs reads it: cost and time per run, the slowest and costliest runs.
import { randomBytes } from 'node:crypto';
import { append, priceOf, readOps, redact, scrub } from './runlog.mjs';

export function startRun(name, attrs = {}, opts = {}) {
  const ops = readOps(opts);
  const o = { ...opts, ops };
  const run = randomBytes(6).toString('hex');
  const t0 = Date.now();
  let ended = false, n = 0;
  const write = (e) => append(e, o);
  const hide = (a) => (a && Object.keys(a).length ? redact(a, o) : undefined);
  write({ type: 'trace', run, kind: 'run', event: 'start', name, attrs: hide(attrs) });

  function span(spanName, spanAttrs = {}, parent) {
    const id = `s${++n}`, s0 = Date.now(), bag = { ...spanAttrs };
    let done = false;
    const sp = {
      id,
      set(a) { Object.assign(bag, a); return sp; },
      span: (child, a) => span(child, a, id),
      end({ ok = true, error, attrs: a } = {}) {
        if (done) return; done = true;
        Object.assign(bag, a || {});
        write({ type: 'trace', run, kind: 'span', name: spanName, span: id, parent, ms: Date.now() - s0, ok, error: error ? scrub(error.message || error) : undefined, attrs: hide(bag) });
      },
    };
    return sp;
  }
  const api = {
    id: run,
    name,
    span: (spanName, a) => span(spanName, a),
    async step(spanName, fn, a) {
      const sp = span(spanName, a);
      try { const r = await fn(sp); sp.end(); return r; } catch (e) { sp.end({ ok: false, error: e }); throw e; }
    },
    model({ model, inputTokens, outputTokens, costUsd, ms, span: sp, task } = {}) {
      const cost = costUsd ?? priceOf(model, inputTokens, outputTokens, ops.gateway?.prices);
      write({ type: 'cost', run, span: sp?.id || sp, step: name, task, model, inputTokens, outputTokens, costUsd: cost ?? null, ms });
      return cost ?? null;
    },
    end(outcome = 'done', a) {
      if (ended) return; ended = true;
      write({ type: 'trace', run, kind: 'run', event: 'end', name, outcome, ms: Date.now() - t0, attrs: hide(a) });
    },
  };
  return api;
}

// Runs fn inside a run: 'done' when it returns, 'failed' (and rethrown) when it throws.
export async function traced(name, fn, attrs, opts) {
  const run = startRun(name, attrs, opts);
  try { const r = await fn(run); run.end('done'); return r; } catch (e) { run.end('failed', { error: e.message }); throw e; }
}
