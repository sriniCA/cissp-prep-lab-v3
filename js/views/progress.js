import { h, pct, bar, fmtTime, toast } from '../util.js';
import { DOMAINS, getQuestions } from '../data.js';
import { store } from '../store.js';

export async function renderProgress(root, nav) {
  const hist = store.history(), stats = store.qstats(), all = await getQuestions();
  const hard = store.hard();
  const dRows = DOMAINS.map(d => {
    let s = 0, c = 0; all.filter(q => q.domain === d.key).forEach(q => { const e = stats[q.id]; if (e) { s += e.seen; c += e.correct; } });
    return h('div', { class: 'drow' }, h('span', { class: 'chip', style: { '--hue': d.hue } }, d.num), h('span', { class: 'dname' }, d.label),
      s ? bar(pct(c, s)) : h('div', { class: 'bar' }), h('span', { class: 'dpct' }, s ? `${pct(c, s)}% · ${s}` : '—'));
  });
  const missed = all.filter(q => stats[q.id]?.last === false).length;

  const spark = hist.slice(0, 15).reverse();
  const chart = spark.length ? h('div', { class: 'spark', role: 'img', 'aria-label': 'Recent session scores' },
    spark.map(s => h('div', { class: 'sbar', title: `${s.pct}% · ${new Date(s.date).toLocaleDateString()}` }, h('i', { class: s.pct >= 70 ? 'good' : s.pct >= 60 ? 'mid' : 'bad', style: { height: Math.max(4, s.pct) + '%' } })))) : h('p', { class: 'muted' }, 'No sessions yet.');

  const file = h('input', { type: 'file', accept: 'application/json', hidden: true, onchange: async e => {
    try { store.importJSON(await e.target.files[0].text()); toast('Progress imported'); nav('#/progress'); location.reload(); } catch { toast('Invalid file'); } } });

  root.replaceChildren(
    h('h1', {}, 'Progress'),
    h('section', { class: 'card' }, h('h2', {}, 'Recent scores'), chart, h('p', { class: 'muted' }, 'Green ≥ 70% (pass mark) · amber ≥ 60% · red below.')),
    h('section', { class: 'card' }, h('h2', {}, 'By domain (all answers)'), dRows),
    h('section', { class: 'card' }, h('h2', {}, 'Question banks'),
      h('p', {}, `${hard.size} marked hard · ${missed} currently missed`),
      h('div', { class: 'row' }, h('a', { class: 'btn', href: '#/practice' }, 'Practice missed / hard'))),
    h('section', { class: 'card' }, h('h2', {}, 'History'),
      hist.length ? h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Date', 'Mode', 'Score', 'Time'].map(x => h('th', {}, x)))),
        h('tbody', {}, hist.map(s => h('tr', {}, h('td', {}, new Date(s.date).toLocaleString()), h('td', {}, s.mode === 'mock' ? 'Mock' : 'Practice'),
          h('td', { class: s.pct >= 70 ? 'g' : 'r' }, `${s.correct}/${s.total} · ${s.pct}%`), h('td', {}, fmtTime(s.seconds)))))) : h('p', { class: 'muted' }, 'Nothing yet — take a practice session.')),
    h('section', { class: 'card' }, h('h2', {}, 'Your data'),
      h('p', { class: 'muted' }, 'Everything is stored only in this browser. Export to move progress between devices.'),
      h('div', { class: 'row' },
        h('button', { class: 'btn', type: 'button', onclick: () => {
          const a = h('a', { href: URL.createObjectURL(new Blob([store.exportJSON()], { type: 'application/json' })), download: 'cissp-progress.json' }); a.click(); } }, 'Export'),
        h('button', { class: 'btn', type: 'button', onclick: () => file.click() }, 'Import'), file,
        h('button', { class: 'btn danger-ghost', type: 'button', onclick: () => { if (confirm('Erase all progress on this device?')) { store.resetAll(); location.reload(); } } }, 'Reset'))));
}
