// Prints the alert route and whether it has been tested. A report, not a gate.
//   node harness/bin/alert-test.mjs          exit 0
//   node harness/bin/alert-test.mjs --send   send one test alert; exit 1 if the route is stderr or the send fails.
// Payload { "text": message } (Slack-compatible) is a guess until Sam names the service.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT } from './cases.mjs';

const file = join(ROOT, 'harness', 'ops.json');
const ops = JSON.parse(readFileSync(file, 'utf8'));
console.log(`alert route: ${ops.route}; to: ${ops.alertTo}; tested: ${ops.testedOn || 'never'}`);
if (!process.argv.includes('--send')) process.exit(0);

const text = `Quote Builder harness: test alert for ${ops.alertTo} (${new Date().toISOString()})`;
if (ops.route === 'stderr') {
  console.error(`${text}\nnot delivered to a person: the route is stderr. Set a route first (RUNBOOK.md → Finish setup).`);
  process.exit(1);
}
const url = process.env.ALERT_WEBHOOK;
if (!url) { console.log('ALERT_WEBHOOK is not set in this environment: nothing sent.'); process.exit(1); }
try {
  const res = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ text }) });
  if (!res.ok) { console.log(`send failed: HTTP ${res.status}`); process.exit(1); }
} catch (e) { console.log(`send failed: ${e.message}`); process.exit(1); }
ops.testedOn = new Date().toISOString().slice(0, 10);
writeFileSync(file, `${JSON.stringify(ops, null, 2)}\n`);
console.log(`sent; testedOn set to ${ops.testedOn}. Check that ${ops.alertTo} received it.`);
