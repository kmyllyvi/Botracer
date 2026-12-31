// The dashboard's Sprint tab (Q54), drawn from sprint.json (sprint.mjs): one sprint at a time with a
// picker, then the backlog in plain words: what's next, what waits, what's done. A project with no
// sprint plans (an install) gets its goals from intent.md there instead, and the tab is called Plan.
// Signage: state is a word in colour, the one yellow thing is the selected sprint, a dashed outline
// is an idea. Shipped to installs as it is (template/harness/bin/).
import path from 'node:path';
import { esc } from './page.mjs';

const up = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const link = (f) => `<a class="mono" href="${esc(path.posix.join('../..', f))}">${esc(path.basename(f))}</a>`;
const st = (s) => (s && s.word ? `<span class="state ${esc(s.key)}">${esc(s.word)}</span>` : '<span class="state none">—</span>');

function oneSprint(s, latest) {
  const reviewed = s.items.filter((i) => i.state);
  const done = s.items.filter((i) => i.state && i.state.key === 'done').length;
  const notDone = s.items.filter((i) => i.state && i.state.key === 'notdone').length;
  const accepted = s.items.filter((i) => i.accepted && i.accepted.key === 'yes').length;
  const band = s.reviewed
    ? `<div class="band"><div><b>${s.items.length}</b><span>items planned</span></div>${reviewed.length ? `<div class="good"><b>${done}</b><span>done</span></div><div class="${notDone ? 'warn' : ''}"><b>${notDone}</b><span>not done</span></div>` : ''}<div><b>${accepted}</b><span>accepted at review</span></div>${s.pulled.length ? `<div><b>${s.pulled.length}</b><span>pulled in, not planned</span></div>` : ''}</div>`
    : `<div class="band"><div><b>${s.items.length}</b><span>items planned</span></div><div class="warn"><b>0</b><span>reviewed: no review.md yet</span></div></div>`;
  const verdict = s.verdict
    ? `<div class="floorband"><b>${esc(s.verdict.word.toUpperCase())}</b> · ${esc(s.verdict.why)}</div>`
    : s.reviewed ? '' : `<div class="empty">${latest ? 'The sprint is running or its review is not written yet.' : 'This sprint has no review.'} States show once loop/sprints/…/review.md exists.</div>`;
  const rows = s.items.map((i) => `<tr><td class="id">${esc(i.id)}</td><td><b>${esc(i.title)}</b>${i.doneWhen ? `<span class="sub">Done when: ${esc(i.doneWhen)}</span>` : ''}${i.stateNote ? `<span class="sub">${esc(up(i.stateNote))}</span>` : ''}</td><td class="who">${esc(i.who)}</td><td>${st(i.state)}</td><td>${st(i.accepted)}</td></tr>`).join('');
  const pulled = s.pulled.length ? `<h3 class="h3">Pulled in during the sprint</h3><div class="scroll"><table class="ledger"><thead><tr><th>Item</th><th>Why</th><th>Accepted</th></tr></thead><tbody>${s.pulled.map((p) => `<tr><td><b>${esc(p.title)}</b></td><td>${esc(p.why)}</td><td>${st(p.accepted)}</td></tr>`).join('')}</tbody></table></div>` : '';
  const side = [
    s.yourPart.length ? `<div class="ask"><div class="cap">Your part this sprint</div><ul class="plain">${s.yourPart.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '',
    s.notIn.length ? `<div class="ask out"><div class="cap">Not in this sprint</div><ul class="plain">${s.notIn.map((x) => `<li>${esc(x)}</li>`).join('')}</ul></div>` : '',
  ].join('');
  return `<div class="sp" data-sp="${s.n}"${latest ? '' : ' hidden'}>
<p class="cap" style="margin-top:14px">${esc(s.title)}${s.when ? ` · ${esc(s.when)}` : ''}</p>
<p class="lead">${esc(s.goal || 'No sprint goal written.')}</p>
<p class="meta">${s.confirmed.by ? `Plan confirmed by ${esc(s.confirmed.by)}${s.confirmed.on ? ` on ${esc(s.confirmed.on)}` : ''}.` : '<b>Plan not confirmed</b> (no confirmedBy in plan.md).'}${s.merge ? ` Merge: ${esc(s.merge)}` : ''}</p>
${verdict}${band}
<div class="scroll"><table class="ledger"><thead><tr><th>Id</th><th>Item</th><th>Who</th><th>State</th><th>Accepted</th></tr></thead><tbody>${rows}</tbody></table></div>
${pulled}
${side ? `<div class="sides">${side}</div>` : ''}
<p class="meta" style="margin-top:12px">Read from ${s.files.map(link).join(' · ')}</p>
</div>`;
}

function backlog(b) {
  if (!b.sections.length) return `<section><h2 class="h">Backlog</h2><div class="empty">No backlog found (looked where harness/choices.json says, then backlog.md, harness/backlog.md and tasks/todo.md).</div></section>`;
  const secs = b.sections.map((sec, k) => {
    const open = sec.items.filter((i) => i.state === 'open');
    const ideas = sec.items.filter((i) => i.state === 'idea');
    const done = sec.items.filter((i) => i.state === 'done');
    const row = (i) => `<tr><td class="id">${esc(i.id)}</td><td><b>${esc(up(i.title))}</b>${i.cites && i.cites.length ? ` <span class="mono cite">${esc(i.cites.join(' '))}</span>` : ''}${i.about ? `<span class="sub">${esc(i.about)}</span>` : ''}${i.doneWhen ? `<span class="sub">Done when: ${esc(i.doneWhen)}</span>` : ''}${i.who ? `<span class="sub">Who: ${esc(i.who)}</span>` : ''}</td><td>${st({ key: i.state, word: i.state === 'idea' ? 'waits' : i.state })}</td></tr>`;
    const counts = [open.length && `${open.length} open`, ideas.length && `${ideas.length} waiting`, done.length && `${done.length} done`].filter(Boolean).join(' · ');
    const list = [...open, ...ideas];
    return `<details${k < 2 && list.length ? ' open' : ''}><summary><b>${esc(sec.title)}</b><span class="meta">${esc(counts)}${sec.note ? ` · ${esc(sec.note)}` : ''}</span></summary>
${list.length ? `<div class="scroll"><table class="ledger bl"><tbody>${list.map(row).join('')}</tbody></table></div>` : '<p class="meta">Nothing open here.</p>'}
${done.length ? `<details class="done"><summary><span class="meta">${done.length} done</span></summary><div class="scroll"><table class="ledger bl"><tbody>${done.map(row).join('')}</tbody></table></div></details>` : ''}
</details>`;
  }).join('\n');
  const firstOpen = b.sections.flatMap((s) => s.items.filter((i) => i.state === 'open').map((i) => ({ ...i, sec: s.title }))).slice(0, 5);
  return `<section><h2 class="h">Backlog</h2>
<p>What is left to do, in the order the backlog lists it. Each line is the item's own title and its first sentence; open a section for the rest. Read from ${b.files.map(link).join(' and ')}.</p>
<div class="band"><div><b>${b.open}</b><span>open</span></div><div><b>${b.ideas}</b><span>ideas that wait</span></div><div class="good"><b>${b.done}</b><span>done</span></div></div>
${firstOpen.length ? `<div class="ask"><div class="cap">Next, at the top of the backlog</div><ul class="plain">${firstOpen.map((i) => `<li>${i.id ? `<span class="mono">${esc(i.id)}</span> ` : ''}<b>${esc(up(i.title))}</b>${i.about ? `: ${esc(i.about)}` : ''}</li>`).join('')}</ul></div>` : ''}
<div style="margin-top:16px">${secs}</div></section>`;
}

// Goals (intent.md): each entry with its state counted from the backlog items that cite it.
function goals(g) {
  if (!g || !g.list.length) return `<section><h2 class="h">Goals</h2><div class="empty">No goals found${g && g.file ? ` in ${esc(g.file)} (entries start "## I1")` : ' (looked for intent.md, then harness/intent.md)'}. The PM writes them with you.</div></section>`;
  const done = g.list.filter((x) => x.state === 'done').length;
  const unconfirmed = g.list.filter((x) => x.state === 'draft').length;
  const rows = g.list.map((x) => `<tr><td class="id">${esc(x.id)}</td><td><b>${esc(x.title)}</b>${x.outcome && x.outcome !== x.title ? `<span class="sub">${esc(x.outcome)}</span>` : ''}${x.doneWhen ? `<span class="sub">Done when: ${esc(x.doneWhen)}</span>` : ''}${x.items.length ? `<span class="sub">${x.items.map((i) => `${i.done ? '✓' : '○'} ${esc(i.text)}`).join(' · ')}</span>` : '<span class="sub">No backlog item cites it yet.</span>'}</td><td>${st({ key: { done: 'done', doing: 'doing', confirmed: 'open', draft: 'notdone' }[x.state], word: x.word })}</td></tr>`).join('');
  return `<section><h2 class="h">Goals</h2>
<p>What the product should do, in the order ${link(g.file)} lists it. A goal is built only once you confirm it; its state is counted from the backlog items that cite it, never typed in.</p>
<div class="band"><div><b>${g.list.length}</b><span>goals</span></div><div class="good"><b>${done}</b><span>done</span></div><div class="${unconfirmed ? 'warn' : ''}"><b>${unconfirmed}</b><span>wait for your confirmation</span></div></div>
<div class="scroll"><table class="ledger bl gl"><tbody>${rows}</tbody></table></div></section>`;
}

export const tabLabel = (d) => (d.sprints.length ? 'Sprint' : 'Plan');

export function sprintTab(d) {
  const ss = d.sprints;
  if (!ss.length) return goals(d.goals) + backlog(d.backlog);
  const picker = ss.length > 1 ? `<div class="stagebar">${ss.map((s, i) => `<button class="spb${i === ss.length - 1 ? ' sel' : ''}" data-sp="${s.n}"><span class="mono">${String(s.n).padStart(2, '0')}</span> ${s.reviewed ? '✓ ' : ''}Sprint ${s.n}</button>`).join('')}</div>` : '';
  const sprintPart = ss.length
    ? `<section><h2 class="h">Sprint</h2>${picker}${ss.map((s, i) => oneSprint(s, i === ss.length - 1)).join('\n')}</section>`
    : `<section><h2 class="h">Sprint</h2><div class="empty">No sprint plans found in ${esc(d.sprintsDir)}/NN/plan.md.</div></section>`;
  return sprintPart + backlog(d.backlog);
}

export const SPRINT_CSS = `
.stagebar{display:flex;flex-wrap:wrap;border:2px solid var(--ink);margin:6px 0 4px}
.spb{font:600 14px var(--sans);padding:8px 16px;border:0;border-right:2px solid var(--ink);background:var(--card);color:var(--ink);cursor:pointer}
.spb:last-child{border-right:0}.spb.sel{background:var(--yellow);color:#111}.spb .mono{font-size:12px;color:inherit;opacity:.7}
.ledger td.who{font-size:12px;color:var(--ink-2);min-width:120px}
.ledger.bl td:first-child{width:110px}.ledger.bl td:last-child{width:80px;text-align:right}.ledger.gl td:last-child{width:130px}
.cite{font-size:11px;color:var(--ink-3)}
.sides{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:4px}.ask.out{border-color:var(--lane-line);border-style:dashed}
details.done{margin:4px 0 8px 22px;border-top:0}
@media (max-width:700px){.sides{grid-template-columns:1fr}.ledger td.who{display:none}.ledger th:nth-child(3){display:none}}`;

export const SPRINT_JS = `document.querySelectorAll('.spb').forEach(b=>b.onclick=()=>{document.querySelectorAll('.spb').forEach(x=>x.classList.toggle('sel',x===b));
document.querySelectorAll('.sp').forEach(p=>p.hidden=p.dataset.sp!==b.dataset.sp);});`;
