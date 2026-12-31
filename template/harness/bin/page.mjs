// Shared parts of the harness's own HTML pages (Q54): the Signage tokens (design/concept/), the
// black header, and tabs. Two pages use it: dashboard.mjs (Health + Sprint, the team's view) and
// weekly.mjs (Weekly + Anomalies, the business view). Each tab reads its own data file in
// harness/dashboard/ (Q55), so an app can take a tab over later. Self-contained output: no
// external requests or fonts, light and dark, phone width, opens from file://.

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Markdown inline → plain text: drop emphasis and code ticks, keep a link's words.
export const plain = (s) => String(s ?? '')
  .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
  .replace(/\*\*|__|`/g, '')
  .replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,:;]|$)/g, '$1$2')
  .replace(/\s+/g, ' ')
  .trim();

// One sentence, at most n characters, cut on a word.
export const sentence = (s, n = 220) => {
  const t = plain(s);
  const first = (t.match(/^.+?[.!?](?=\s|$)/) || [t])[0];
  return first.length <= n ? first : `${first.slice(0, first.lastIndexOf(' ', n))} …`;
};

// Inline JSON for a <script type="application/json"> block.
export const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');

export const BASE_CSS = `*{margin:0;box-sizing:border-box}
:root{--bg:#FFFFFF;--ink:#111111;--ink-2:#555555;--ink-3:#8A8A85;--rule:#DDDDDD;--lane:#F2F2F0;--lane-line:#BDBDB8;--card:#FFFFFF;
--yellow:#FFC400;--hl:#FFF6CC;--agent:#2747D9;--human:#E8562A;--tool:#1E8E5A;--file:#111111;--done:#1E8E5A;--waiting:#E8562A;
--sans:"Inter Tight","Inter",system-ui,-apple-system,"Segoe UI",sans-serif;--mono:"IBM Plex Mono",ui-monospace,Menlo,Consolas,monospace}
@media (prefers-color-scheme:dark){:root{--bg:#121211;--ink:#F2F2F0;--ink-2:#B5B5AF;--ink-3:#85857F;--rule:#34342F;--lane:#1D1D1B;--lane-line:#4A4A45;--card:#171716;
--hl:#3A3212;--agent:#7D93FF;--human:#FF8A5C;--tool:#4CC38A;--file:#F2F2F0;--done:#4CC38A;--waiting:#FF8A5C}}
body{font:15px/1.45 var(--sans);color:var(--ink);background:var(--bg)}
.mono,.num{font-family:var(--mono)}.num{font-weight:600;letter-spacing:-.02em}
.cap{font-size:11px;font-weight:600;letter-spacing:.08em;text-transform:uppercase}
.mark{font:700 10px var(--sans);letter-spacing:.08em;text-transform:uppercase;background:var(--yellow);color:#111;padding:1px 5px;font-style:normal}
.meta{font-size:12px;color:var(--ink-2)}
a{color:inherit}
header{background:#111;color:#fff;padding:14px 16px;position:sticky;top:0;z-index:5}
header .in{max-width:1180px;margin:0 auto;display:flex;gap:12px;align-items:center;flex-wrap:wrap}
.logo{width:18px;height:18px;background:var(--yellow);flex:none}.brand{font-weight:800;letter-spacing:-.01em}.sub{color:#bbb;font-size:13px}
header .meta{color:#bbb;margin-left:auto}
.tabs{max-width:1180px;margin:16px auto 0;padding:0 16px;display:flex}
.tabs a{font:700 14px var(--sans);text-decoration:none;padding:9px 18px;border:2px solid var(--ink);margin-right:-2px;background:var(--card);color:var(--ink);display:flex;gap:8px;align-items:center}
.tabs a.sel{background:var(--yellow);color:#111}
.tabs a .mark{background:var(--human);color:#fff}
main{max-width:1180px;margin:0 auto;padding:8px 16px 48px}
.tab[hidden]{display:none}
section{margin-top:36px}.tab>section:first-child{margin-top:22px}
.h{font-size:22px;font-weight:800;letter-spacing:-.01em;border-top:2px solid var(--ink);padding-top:10px;margin-bottom:10px}
.h3{font-size:16px;font-weight:700;letter-spacing:-.01em;margin:18px 0 6px}
p{max-width:72ch}.read p+p{margin-top:6px}
.lead{font-size:20px;font-weight:700;letter-spacing:-.01em;max-width:60ch;margin:6px 0}
.band{display:flex;flex-wrap:wrap;border:2px solid var(--ink);margin:12px 0}
.band>div{padding:10px 16px;border-right:2px solid var(--ink);min-width:120px}.band>div:last-child{border-right:0}
.band b{display:block;font:600 28px var(--mono);letter-spacing:-.02em}.band span{font-size:12px;color:var(--ink-2)}
.band .warn b{color:var(--human)}.band .good b{color:var(--done)}
.floorband{background:#111;color:#fff;padding:10px 14px;margin:12px 0;font-size:14px}.floorband b{color:var(--yellow)}
.floorband a{color:#fff}
.ledger{width:100%;border-collapse:collapse;font-size:14px}
.ledger th{font:600 11px var(--sans);letter-spacing:.08em;text-transform:uppercase;text-align:left;padding:6px 8px;border-bottom:2px solid var(--ink);color:var(--ink)}
.ledger td{padding:7px 8px;border-bottom:1px solid var(--rule);vertical-align:top}
.ledger td.id{font:12px var(--mono);white-space:nowrap;color:var(--ink-2)}
.ledger .sub{display:block;font-size:12px;color:var(--ink-2);margin-top:2px}
.state{font:700 11px var(--sans);letter-spacing:.06em;text-transform:uppercase;white-space:nowrap;padding:1px 6px}
.state.done{color:var(--done)}.state.open{color:var(--ink)}.state.notdone{color:var(--human)}.state.waiting{color:var(--human)}
.state.none{color:var(--ink-3)}.state.doing{background:var(--yellow);color:#111}.state.idea{color:var(--ink-3);border:1.5px dashed var(--lane-line)}
.state.yes{color:var(--done)}.state.dropped{color:var(--ink-3);text-decoration:line-through}
details{border-top:1px solid var(--rule)}details>summary{cursor:pointer;padding:8px 0;list-style:none;display:flex;gap:10px;align-items:baseline;flex-wrap:wrap}
details>summary::before{content:"+";font:700 14px var(--mono);width:12px}details[open]>summary::before{content:"−"}
details>summary b{font-size:15px}
.ask{border:2px solid var(--yellow);padding:12px 14px;margin-top:12px;background:var(--card)}
.ask .cap{color:var(--ink-2)}
.empty{border:2px dashed var(--lane-line);color:var(--ink-3);padding:14px;margin-top:8px}
ul.plain{margin:6px 0 0 18px}ul.plain li{margin:3px 0}
.scroll{overflow-x:auto}
@media (max-width:600px){header .meta{margin-left:0;width:100%}.band>div{flex:1 1 50%;border-bottom:2px solid var(--ink)}.tabs a{flex:1;justify-content:center;padding:9px 8px}}`;

// Tabs follow the URL hash (#health, #sprint …), so a link or a reload lands on the same tab.
const TAB_JS = `(()=>{const tabs=[...document.querySelectorAll('.tabs a')],panes=[...document.querySelectorAll('.tab')];
function show(){const id=(location.hash||'').slice(1),t=tabs.find(a=>a.dataset.tab===id)?id:(tabs[0]?tabs[0].dataset.tab:panes[0]&&panes[0].id.slice(4));
tabs.forEach(a=>a.classList.toggle('sel',a.dataset.tab===t));panes.forEach(p=>p.hidden=p.id!=='tab-'+t);}
addEventListener('hashchange',show);show();
document.querySelectorAll('[data-goto]').forEach(a=>a.addEventListener('click',()=>scrollTo(0,0)));})();`;

// tabs: [{ id, label, badge?, html }]. extraCss and script are the page's own. One tab draws no tab bar.
// wide: the page fills the window's width instead of the 1180px column (the Health page).
export function page({ title, sub, meta, tabs, extraCss = '', script = '', wide = false }) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(title)}</title><style>
${BASE_CSS}
${extraCss}
${wide ? 'header .in,.tabs,main{max-width:none}' : ''}
</style></head><body>
<header><div class="in"><span class="logo" aria-hidden="true"></span><span class="brand">Botracer</span><span class="sub">${esc(sub)}</span>
<span class="meta">${meta}</span></div></header>
${tabs.length > 1 ? `<nav class="tabs">${tabs.map((t) => `<a href="#${t.id}" data-tab="${t.id}">${esc(t.label)}${t.badge ? ` <i class="mark">${esc(t.badge)}</i>` : ''}</a>`).join('')}</nav>` : ''}
<main>
${tabs.map((t) => `<div class="tab" id="tab-${t.id}">${t.html}</div>`).join('\n')}
</main>
<script>${TAB_JS}
${script}</script></body></html>
`;
}
