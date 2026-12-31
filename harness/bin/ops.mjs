// The ops seam for Botracer (G10 on brownfield: no src/, so it lives with the layer and the sim
// runner calls it). One JSON line per event in the ops log; alerts go to a macOS notification.
// OPS_LOG overrides the log path, resolved with path.resolve so an absolute one stays absolute.
import { spawnSync } from 'node:child_process';
import { appendFileSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
export const ops = () => JSON.parse(readFileSync(path.join(ROOT, 'harness/ops.json'), 'utf8'));
export const logPath = () => path.resolve(ROOT, process.env.OPS_LOG || ops().log);

export function log(entry) {
  const line = { time: new Date().toISOString(), level: 'info', ...entry };
  mkdirSync(path.dirname(logPath()), { recursive: true });
  appendFileSync(logPath(), `${JSON.stringify(line)}\n`);
  return line;
}

// Sends a failure to the named owner. Every alert writes one log line with `delivered`.
export function alert(step, message) {
  let delivered = false;
  if (ops().route === 'notification' && process.platform === 'darwin') {
    const script = `display notification ${JSON.stringify(message)} with title "Botracer: ${step}"`;
    delivered = spawnSync('osascript', ['-e', script], { stdio: 'ignore' }).status === 0;
  }
  if (!delivered) console.error(`alert (not delivered to a person): ${step}: ${message}`);
  return log({ level: 'error', type: 'alert', step, message, delivered });
}
