// H34 review finding: moving the backlog's last card, or a card below it, must leave the file laid out as
// before: one blank line between cards, the file's end unchanged. The diff is the moved block only.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { open as openTemplate } from '../../../template/harness/bin/backlog.mjs';
import { open as openHarness } from '../../../harness/bin/backlog.mjs';

const one = '## [ ] H1. one\n- **who**: a session\n';
const two = '## [ ] H2. two\n- **who**: a session\n';
const three = '## [ ] H3. three\n- **who**: a session\n';

function run(open, text, id, where) {
  const root = mkdtempSync(path.join(tmpdir(), 'botracer-move-last-'));
  writeFileSync(path.join(root, 'backlog.md'), text);
  const bl = open(root, { backlogHome: 'file', backlog: 'backlog.md' });
  const r = bl.move(id, { ...where, rev: bl.rev() });
  assert.equal(r.ok, true, r.error);
  return readFileSync(path.join(root, 'backlog.md'), 'utf8');
}

for (const [name, open] of [['template', openTemplate], ['harness', openHarness]]) {
  test(`${name}: the last card moved up keeps one blank line between cards and the file's end`, () => {
    const text = `# Build\n\n${one}\n${two}`;
    assert.equal(run(open, text, 'H2', { before: 'H1' }), `# Build\n\n${two}\n${one}`);
  });
  test(`${name}: a card moved below the last card keeps the layout`, () => {
    const text = `# Build\n\n${one}\n${two}`;
    assert.equal(run(open, text, 'H1', { after: 'H2' }), `# Build\n\n${two}\n${one}`);
  });
  test(`${name}: a middle card moved to the end, three cards`, () => {
    const text = `# Build\n\n${one}\n${two}\n${three}`;
    assert.equal(run(open, text, 'H2', { after: 'H3' }), `# Build\n\n${one}\n${three}\n${two}`);
    assert.equal(run(open, text, 'H3', { before: 'H2' }), `# Build\n\n${one}\n${three}\n${two}`);
  });
  test(`${name}: a file with no last newline, or extra blank lines at its end, keeps that end`, () => {
    const bare = `# Build\n\n${one}\n${two}`.replace(/\n$/, '');
    assert.equal(run(open, bare, 'H2', { before: 'H1' }), `# Build\n\n${two}\n${one}`.replace(/\n$/, ''));
    const extra = `# Build\n\n${one}\n${two}\n\n`;
    assert.equal(run(open, extra, 'H1', { after: 'H2' }), `# Build\n\n${two}\n${one}\n\n`);
  });
  test(`${name}: cards followed by a note section move as before`, () => {
    const text = `# Build\n\n${one}\n${two}\n# Notes\n\nsome note\n`;
    assert.equal(run(open, text, 'H2', { before: 'H1' }), `# Build\n\n${two}\n${one}\n# Notes\n\nsome note\n`);
  });
}
