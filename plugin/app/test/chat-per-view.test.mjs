// H29: one chat per view (Overview, Work, Workflows, Dashboard); Weekly stops being its own tab.
// Fails until chats.mjs keeps a current chat per view and index.html drops the Weekly tab.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const home = mkdtempSync(path.join(tmpdir(), 'chatview-'));
process.env.BOTRACER_APP_HOME = home;
const CH = await import('../chats.mjs');
const repo = path.join(home, 'repo');
const here = path.dirname(fileURLToPath(import.meta.url));

test('each view has its own current chat, kept apart', () => {
  const work = CH.ensure(repo, 'build');
  CH.addTurn(repo, work.id, { question: 'what is next in the backlog?', text: 'H29.' });
  const wf = CH.ensure(repo, 'workflows');
  assert.notEqual(wf.id, work.id, 'Workflows opens its own chat, not the Work one');
  assert.equal(wf.turns.length, 0, 'the Workflows chat starts empty');
  CH.addTurn(repo, wf.id, { question: 'where does the review stall?', text: 'At merge.' });
  assert.equal(CH.currentChat(repo, 'build').id, work.id, 'back on Work, its thread is still there');
  assert.equal(CH.turnsOf(repo, CH.currentChat(repo, 'build').id)[0].question, 'what is next in the backlog?');
  assert.equal(CH.currentChat(repo, 'workflows').id, wf.id);
});

test('Earlier chats lists only that view\'s chats; New chat is per view', () => {
  const work = CH.currentChat(repo, 'build');
  const next = CH.fresh(repo, 'build');
  assert.notEqual(next.id, work.id);
  assert.equal(CH.currentChat(repo, 'workflows').id, CH.list(repo, 'workflows').current, 'a new Work chat leaves Workflows alone');
  const ids = (v) => CH.list(repo, v).chats.map((c) => c.id);
  assert.ok(ids('build').includes(work.id));
  assert.ok(!ids('workflows').includes(work.id), 'a Work chat is not listed under Workflows');
  assert.deepEqual(ids('dashboard'), []);
});

test('opening an earlier chat makes it current for its own view only', () => {
  const work = CH.list(repo, 'build').chats[0];
  const wfNow = CH.currentChat(repo, 'workflows').id;
  CH.open(repo, work.id);
  assert.equal(CH.currentChat(repo, 'build').id, work.id);
  assert.equal(CH.currentChat(repo, 'workflows').id, wfNow);
});

test('the chats come back after a restart (read from chats.json)', async () => {
  const again = await import('../chats.mjs?reload=1');
  assert.ok(again.currentChat(repo, 'workflows')?.turns.length, 'Workflows thread kept on disk');
  assert.ok(again.list(repo, 'build').chats.length >= 1, 'Work chats kept on disk');
});

test('older chats saved with no view go to Overview', () => {
  const old = path.join(home, 'old');
  const k = path.resolve(path.join(home, 'oldrepo'));
  const all = JSON.parse(readFileSync(path.join(home, 'chats.json'), 'utf8'));
  all[k] = { current: 'c1', chats: [{ id: 'c1', sessionId: null, title: 'old one', at: 1, turns: [{ question: 'hi', text: 'hello' }], compactedAt: 0 }] };
  mkdirSync(old, { recursive: true });
  writeFileSync(path.join(home, 'chats.json'), JSON.stringify(all));
  assert.equal(CH.currentChat(k, 'overview')?.id, 'c1');
  assert.ok(CH.list(k, 'overview').chats.some((c) => c.id === 'c1'));
  assert.equal(CH.currentChat(k, 'build'), null, 'an old chat does not show up under Work');
});

test('Home has five tabs (Brain since H62) and no Weekly', () => {
  const html = readFileSync(path.join(here, '..', 'index.html'), 'utf8');
  const m = html.match(/const HTABS = (\[.*\]);/);
  assert.ok(m, 'HTABS found');
  const tabs = JSON.parse(m[1].replace(/'/g, '"')).map(([id]) => id);
  assert.deepEqual(tabs, ['overview', 'build', 'workflows', 'dashboard', 'brain']);
  assert.ok(!tabs.includes('weekly'), 'Weekly is not its own tab');
});

test('Overview on This week carries What moved and What broke', () => {
  const src = ['index.html', 'overview.mjs'].map((f) => readFileSync(path.join(here, '..', f), 'utf8')).join('\n');
  assert.ok(src.includes('What moved'), 'Overview shows What moved');
  assert.ok(src.includes('What broke'), 'Overview shows What broke');
});
