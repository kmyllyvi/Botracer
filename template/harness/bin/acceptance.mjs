#!/usr/bin/env node
// Acceptance checks for the black-box tester (QA module, card `blackbox`; docs/QA-MODULE.md).
// The checks for a goal (an intent.md entry, I1, I2 …) are written from its outcome and *done
// when* before the build, then frozen: the builder can't change them to fit what it built, and
// the tester never sees the code. Shipped to installs as it is (INSTALL.md G13).
//   node harness/bin/acceptance.mjs                  red if a frozen check changed or went missing
//   node harness/bin/acceptance.mjs --freeze I3      freeze harness/acceptance/I3.md (once; a person unfreezes)
//   node harness/bin/acceptance.mjs --prompt I3      the tester's brief: the goal, its done-when, the
//                                                    public interface, the frozen checks. Refused if
//                                                    it would carry a path to a tracked source file.
//   node harness/bin/acceptance.mjs --preflight      before a build: green only when the builder's agent
//                                                    tool denies it reads of harness/acceptance/ (H96)
// Files: harness/acceptance/<ID>.md (the checks, "- " lines), harness/acceptance/frozen.json
// ({ "<ID>": { "sha": …, "on": "YYYY-MM-DD" } }); the interface from harness/qa.json → blackbox.interface.
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR = path.join(ROOT, 'harness/acceptance');
const FROZEN = path.join(DIR, 'frozen.json');
const args = process.argv.slice(2);
const say = (s) => console.log(`acceptance: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const readJson = (f, d) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return d; } };
const sha = (f) => createHash('sha256').update(readFileSync(f)).digest('hex');
const frozen = readJson(FROZEN, {});
const checksOf = (id) => path.join(DIR, `${id}.md`);

// The intent entries: "## I3. Title" (or ###), with "- **outcome**:" and "- **done when**:" lines.
function intent(id) {
  const files = readJson(path.join(ROOT, 'harness/choices.json'), {})?.modules?.intake?.backlog?.files || {};
  const f = [files.intent, 'intent.md', 'harness/intent.md'].find((x) => x && existsSync(path.join(ROOT, x)));
  if (!f) return null;
  const text = readFileSync(path.join(ROOT, f), 'utf8');
  const m = new RegExp(`^#{2,3}\\s+(?:\\[[ x]\\]\\s+)?${id}\\.\\s+(.+)$`, 'm').exec(text);
  if (!m) return null;
  const rest = text.slice(m.index + m[0].length);
  const body = rest.slice(0, (/^#{1,3}\s/m.exec(rest) || { index: rest.length }).index);
  const field = (k) => ((new RegExp(`^- \\*\\*${k}\\*\\*:\\s*([\\s\\S]*?)(?=^- \\*\\*|$(?![\\s\\S]))`, 'm').exec(body) || [])[1] || '').trim();
  return { id, title: m[1].trim(), outcome: field('outcome'), done: field('done when') };
}

// --preflight (H96): before a build, confirm the builder's session can't read the frozen checks. The builder is
// the agent tool in harness/autonomy.json → agent; for Claude Code that is a Read deny on harness/acceptance/ in
// the settings file the argv names (`--settings <file>`, else .claude/settings.json). Exit 0 only when the deny
// is there; anything else, including "can't tell", refuses the build (exit 1) and says why.
if (args.includes('--preflight')) {
  const refuse = (why) => { say(`pre-flight: build refused: ${why}`); process.exit(1); };
  const COVERS = /^Read\((?:\.\/|\/)?harness\/acceptance(?:\/\*\*|\/\*|\/)?\)$/;
  const agent = readJson(path.join(ROOT, 'harness/autonomy.json'), null)?.agent;
  if (!Array.isArray(agent) || !agent.length) refuse("can't tell: no agent argv in harness/autonomy.json → agent, so it can't see what the builder runs with");
  const tool = path.basename(String(agent[0])).replace(/\.(exe|cmd)$/i, '');
  if (tool !== 'claude') refuse(`can't tell: the agent tool ${agent[0]} is not one it can read a deny for (only Claude Code's settings are read); the builder might read harness/acceptance/`);
  const i = agent.indexOf('--settings');
  const named = i >= 0 ? String(agent[i + 1] || '') : '.claude/settings.json';
  let settings; let where;
  if (named.trim().startsWith('{')) {
    where = 'the --settings JSON in harness/autonomy.json → agent';
    try { settings = JSON.parse(named); } catch (e) { refuse(`can't tell: ${where} does not parse (${e.message})`); }
  } else {
    where = named;
    if (!named || !existsSync(path.join(ROOT, named))) refuse(`can't tell: the builder's settings file ${named || '(none after --settings)'} is missing, so the builder might read harness/acceptance/`);
    try { settings = JSON.parse(readFileSync(path.join(ROOT, named), 'utf8')); } catch (e) { refuse(`can't tell: the builder's settings file ${named} does not parse (${e.message})`); }
  }
  const deny = Array.isArray(settings?.permissions?.deny) ? settings.permissions.deny : [];
  const rule = deny.find((r) => COVERS.test(String(r).trim()));
  if (!rule) refuse(`the builder could read the frozen checks in harness/acceptance/: ${where} → permissions.deny has no Read rule for them. To fix: add "Read(harness/acceptance/**)" to permissions.deny in ${where}`);
  say(`pre-flight: the builder's Read of harness/acceptance/ is denied (${rule} in ${where}); the build may start`);
  process.exit(0);
}

const idArg = (flag) => { const i = args.indexOf(flag); const v = i >= 0 ? args[i + 1] : null; if (i >= 0 && !/^I\d+$/.test(v || '')) die(`${flag} needs a goal id like I3`); return v; };

const fz = idArg('--freeze');
if (fz) {
  if (frozen[fz]) die(`${fz} is frozen since ${frozen[fz].on}; only a person unfreezes it, by deleting its line in harness/acceptance/frozen.json with a reason in the commit`);
  if (!intent(fz)) die(`no ${fz} in intent.md: checks are written for a goal that exists`);
  const f = checksOf(fz);
  if (!existsSync(f) || !/^- \S/m.test(readFileSync(f, 'utf8'))) die(`harness/acceptance/${fz}.md has no checks ("- " lines) to freeze`);
  frozen[fz] = { sha: sha(f), on: new Date().toISOString().slice(0, 10) };
  writeFileSync(FROZEN, `${JSON.stringify(frozen, null, 2)}\n`);
  say(`${fz} frozen (${(readFileSync(f, 'utf8').match(/^- \S/gm) || []).length} checks); the build may start`);
  process.exit(0);
}

const pr = idArg('--prompt');
if (pr) {
  const g = intent(pr);
  if (!g) die(`no ${pr} in intent.md`);
  const iface = readJson(path.join(ROOT, 'harness/qa.json'), {})?.blackbox?.interface;
  if (!iface) die('no public interface in harness/qa.json → blackbox.interface (a URL, a command, an API base). The tester only uses the product through it');
  const checks = frozen[pr] && existsSync(checksOf(pr)) ? readFileSync(checksOf(pr), 'utf8').trim() : null;
  const text = [
    `You are the black-box tester for goal ${pr}: ${g.title}.`,
    'You use the product only from the outside, as a user or an attacker would. You never read its code, its tests, its diff or its repository, and you never ask for them.',
    `Outcome: ${g.outcome || '(not written)'}`,
    `Done when: ${g.done || '(not written)'}`,
    `How to reach it: ${typeof iface === 'string' ? iface : JSON.stringify(iface)}`,
    checks ? `Run these frozen acceptance checks, then try to break it (wrong input, wrong order, twice, too much, someone else's data). For each check say pass, fail or can't tell, with what you saw:\n${checks}`
      : 'Write the acceptance checks for this goal as "- " lines: what a user does and what they must see. Cover the done-when and its other side. They are frozen before the build starts.',
  ].join('\n\n');
  // No path to a tracked source file may reach the tester.
  const tracked = spawnSync('git', ['ls-files'], { cwd: ROOT, encoding: 'utf8' }).stdout.split('\n').filter(Boolean)
    .filter((f) => !/^(intent\.md|harness\/intent\.md|harness\/acceptance\/)/.test(f) && !/\.(md|txt)$/i.test(f));
  const dirs = [...new Set(tracked.map((f) => f.split('/')[0] + '/').filter((d) => d !== '/' && !d.startsWith('harness') && !d.startsWith('.')))];
  const leaks = [...tracked.filter((f) => text.includes(f)), ...dirs.filter((d) => new RegExp(`(^|[\\s\`'"(])${d.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\S`).test(text))];
  if (leaks.length) die(`the brief would name code (${[...new Set(leaks)].slice(0, 3).join(', ')}): the tester must not see it. To fix: reword the goal or its checks in the user's terms`);
  console.log(text);
  process.exit(0);
}

// Default: the frozen checks are as they were frozen.
if (!existsSync(DIR)) { say('no acceptance checks yet'); process.exit(0); }
const changed = Object.entries(frozen).filter(([id, v]) => !existsSync(checksOf(id)) || sha(checksOf(id)) !== v.sha).map(([id]) => id);
if (changed.length) die(`frozen checks changed or removed after the freeze: ${changed.join(', ')}. A frozen check is never edited to fit the build; a person unfreezes it with a reason`);
const drafts = readdirSync(DIR).filter((f) => /^I\d+\.md$/.test(f) && !frozen[f.slice(0, -3)]).map((f) => f.slice(0, -3));
say(`${Object.keys(frozen).length} frozen, unchanged${drafts.length ? `; drafts not frozen yet: ${drafts.join(', ')}` : ''}`);
