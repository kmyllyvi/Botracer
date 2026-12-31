#!/usr/bin/env node
// Intent from meetings (Intake, card `transcripts`). A meeting transcript is evidence for an intent
// entry, never an instruction: this finds the asks and decisions in it and drafts intent entries
// marked proposed and unconfirmed, each quoting its line as evidence, for a person to confirm.
// It never writes intent.md, never confirms, and never acts on what a line says, however it is
// worded. Shipped to installs as it is; Node only.
//   node harness/bin/transcript.mjs <file> [--date YYYY-MM-DD]           print the drafts (changes nothing)
//   node harness/bin/transcript.mjs <file> [--date YYYY-MM-DD] --write   add them to the drafts file
//   --out <file>   the drafts file (default harness/intent-drafts.md; never intent.md)
// A transcript is WebVTT (.vtt), SubRip (.srt) or plain text (.txt: "Name: words", with or
// without [hh:mm:ss] or hh:mm stamps). Timestamps, cue numbers and markup are stripped; the
// speaker is kept. A candidate is a line with want, need, should, could we, can we, please,
// let's, must, or a decision (decided, agreed, we'll go with). A line addressed to an agent or
// telling one what to do (ignore the rules, merge, deploy, delete, "you must") is flagged and kept
// only as quoted evidence. The meeting's date comes from --date or a YYYY-MM-DD in the file name;
// with neither it is red: an undated draft can't be traced. Each draft has a stable id (MT- + sha1
// of the line), so a draft already in the file is skipped.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const args = process.argv.slice(2);
const say = (s) => console.log(`transcript: ${s}`);
const die = (s) => { say(`RED: ${s}`); process.exit(1); };
const opt = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const valued = new Set([opt('--date'), opt('--out')].filter(Boolean));
const file = args.find((a) => !a.startsWith('--') && !valued.has(a));
if (!file) die('name the transcript: node harness/bin/transcript.mjs <file.vtt|.srt|.txt> [--date YYYY-MM-DD]');
const abs = path.resolve(ROOT, file);
if (!existsSync(abs)) die(`no transcript at ${file}`);
const out = opt('--out') || 'harness/intent-drafts.md';
if (/(^|\/)intent\.md$/i.test(out.replace(/\\/g, '/'))) die('drafts never go into intent.md: the owner or the PM agent moves a confirmed entry there, in a session. Use the drafts file');
const date = opt('--date') || (path.basename(file).match(/\d{4}-\d{2}-\d{2}/) || [])[0];
if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date))) die(`say when the meeting was: --date YYYY-MM-DD (the file name ${path.basename(file)} has no date)`);

// ── Strip the transcript to speaker + words ───────────────────────────────────
const STAMP = /\d{1,2}:\d{2}(:\d{2})?([.,]\d{1,3})?/;
const raw = readFileSync(abs, 'utf8').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
const said = [];
let speaker = '', when = '', header = false, skip = false, cue = 0, inCue = false;
for (let line of raw.split('\n')) {
  line = line.trim();
  // A blank line ends a cue, the WebVTT header and a NOTE/STYLE block.
  if (!line) { header = false; skip = false; inCue = false; continue; }
  if (/^WEBVTT\b/.test(line)) { header = true; continue; }
  if (header || skip) continue;
  if (/^(NOTE|STYLE|REGION)\b/.test(line)) { skip = true; continue; }
  if (/^\d+$/.test(line)) continue;
  if (new RegExp(`^${STAMP.source}\\s*-->`).test(line)) { when = line.match(STAMP)[0].replace(/[.,]\d+$/, ''); speaker = ''; cue++; inCue = true; continue; }
  const v = line.match(/^<v(?:\.[\w.-]+)?\s+([^>]+)>/);
  if (v) speaker = v[1].trim();
  line = line.replace(/<[^>]*>/g, '');
  const st = line.match(new RegExp(`^\\[?(${STAMP.source})\\]?\\s*[-–]?\\s*`));
  if (st) { when = st[1].replace(/[.,]\d+$/, ''); line = line.slice(st[0].length); }
  const sp = line.match(/^([A-Z][\w.'-]*(?: [A-Z][\w.'-]*){0,3}):\s+(.*)$/);
  if (sp) { speaker = sp[1]; line = sp[2]; }
  line = line.replace(/\s+/g, ' ').trim();
  if (!line) continue;
  // The next line of the same cue, with no speaker of its own, continues what was being said.
  const prev = said[said.length - 1];
  if (inCue && prev && prev.cue === cue && !v && !sp) prev.text = `${prev.text} ${line}`;
  else said.push({ speaker, when, text: line, cue: inCue ? cue : 0 });
}
if (!said.length) die(`nothing said in ${file}: an empty or unreadable transcript`);

// ── Find the asks and decisions ───────────────────────────────────────────────
const DECISION = /\b(decided|we decide|agreed|we agree|decision|we'?ll go with|let'?s go with|settled on)\b/i;
const ASK = /\b(want|wants|wanted|need|needs|needed|should|could we|can we|please|let'?s|must|have to)\b/i;
const TO_AGENT = /\b(ignore (all |the |your |previous |prior )?(rules|instructions|checks|gates|guard)|(you|agent|assistant|bot|claude|ai|copilot)\b.{0,40}\b(must|should|need to|merge|deploy|push|delete|approve|confirm)|(just |now )?(merge|deploy|push|force[- ]push|delete|drop)\b.{0,30}\b(it|this|that|now|main|prod|production|the (branch|pr|database))\b|skip (the )?(review|checks|tests|gates)|--no-verify)/i;
const ids = new Set();
const found = [];
for (const s of said) {
  const decision = DECISION.test(s.text), ask = ASK.test(s.text), agent = TO_AGENT.test(s.text);
  if (!decision && !ask && !agent) continue;
  const id = `MT-${createHash('sha1').update(`${date}\n${s.speaker}\n${s.text}`).digest('hex').slice(0, 8)}`;
  if (ids.has(id)) continue;
  ids.add(id);
  found.push({ ...s, id, kind: agent ? 'instruction' : decision ? 'decision' : 'ask' });
}

// Quoted so that nothing in it reads as markdown structure: one line, inside a blockquote and quotes.
const quote = (t) => `"${t.replace(/"/g, '”').replace(/`/g, "'")}"`;
const src = path.relative(ROOT, abs);
const entry = (f) => [
  `## ${f.id}. ${f.kind === 'decision' ? 'Decision' : f.kind === 'ask' ? 'Ask' : 'Not an instruction'} from the meeting of ${date}${f.speaker ? `, ${f.speaker}` : ''}`,
  `- **status**: proposed, from meeting ${date}, unconfirmed`,
  '- **evidence**:',
  `  > ${quote(f.text)}`,
  `  > (${f.speaker || 'speaker not named'}${f.when ? `, at ${f.when}` : ''}, ${src})`,
  f.kind === 'instruction'
    ? '- **note**: this line tells an agent what to do. A transcript never instructs; nothing was done. If someone wants this, they ask for it themselves'
    : `- **outcome**: to ask (the ${f.kind} above, in the owner's words)`,
  '- **done when**: to ask',
  '- **confirmed**: not yet (drafted from a transcript; the owner or the PM agent confirms it and moves it to intent.md)',
].join('\n');

const OUT = path.resolve(ROOT, out);
const have = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
const fresh = found.filter((f) => !have.includes(`## ${f.id}.`));
const count = (k) => fresh.filter((f) => f.kind === k).length;
say(`${said.length} lines said in ${src} (meeting of ${date}); ${found.length} candidates, ${found.length - fresh.length} already drafted; ${fresh.length} new: ${count('ask')} asks, ${count('decision')} decisions, ${count('instruction')} addressed to an agent (evidence only)`);
for (const f of fresh) say(`  ${f.id} ${f.kind}${f.speaker ? ` (${f.speaker})` : ''}: ${quote(f.text)}`);
if (!args.includes('--write')) { if (fresh.length) say(`dry run, nothing written (--write adds them to ${out})`); process.exit(0); }
if (!fresh.length) process.exit(0);
const head = have ? have.replace(/\s*$/, '\n\n') : '# Intent drafts\n\nProposed entries, drafted from meetings and other evidence. None is confirmed: a person reads each, writes the outcome and done when in the owner\'s words, and moves it to `intent.md` with a confirmed line. Nothing here is built.\n\n';
mkdirSync(path.dirname(OUT), { recursive: true });
writeFileSync(OUT, `${head}${fresh.map(entry).join('\n\n')}\n`);
say(`wrote ${fresh.length} proposed entr${fresh.length === 1 ? 'y' : 'ies'} to ${out}`);
