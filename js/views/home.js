import { h, pct, bar } from '../util.js';
import { DOMAINS, getQuestions } from '../data.js';
import { store } from '../store.js';
import { startSession } from './quiz.js';

export async function renderHome(root, nav) {
  const hist = store.history(), stats = store.qstats(), active = store.active();
  const all = await getQuestions();
  const seen = Object.keys(stats).length;
  const totalAns = Object.values(stats).reduce((s, e) => s + e.seen, 0);
  const totalOk = Object.values(stats).reduce((s, e) => s + e.correct, 0);
  const dStat = (k) => { const ids = all.filter(q => q.domain === k).map(q => q.id); let s = 0, c = 0; ids.forEach(i => { if (stats[i]) { s += stats[i].seen; c += stats[i].correct; } }); return { s, c, n: ids.length }; };

  const quick = async (key) => { const s = await startSession({ mode: 'practice', domains: [key], count: 10 }); if (s) { store.saveActive(s); nav('#/run'); } };

  root.replaceChildren(
    active && h('section', { class: 'card resume' },
      h('div', {}, h('strong', {}, 'Session in progress'), h('p', { class: 'muted' }, `${active.mode === 'mock' ? 'Mock exam' : 'Practice'} · ${Object.keys(active.answers).length}/${active.items.length} answered`)),
      h('div', { class: 'row' }, h('a', { class: 'btn primary', href: '#/run' }, 'Resume'), h('button', { class: 'btn ghost', type: 'button', onclick: () => { store.clearActive(); nav('#/'); location.reload(); } }, 'Discard'))),
    h('section', { class: 'hero-home' },
      h('h1', {}, 'Pass the CISSP, one domain at a time.'),
      h('p', { class: 'muted' }, `${all.length} questions · 8 domains · works offline on any device.`),
      h('div', { class: 'stats' },
        stat(totalAns, 'answers'), stat(pct(totalOk, totalAns) + '%', 'accuracy'), stat(`${seen}/${all.length}`, 'seen'), stat(hist.length, 'sessions'))),
    h('section', { class: 'tiles' },
      tile('📝', 'Mock exam', '125 questions · 3 hours · weighted by domain', '#/mock'),
      tile('🎯', 'Practice', 'Pick domains, instant feedback & explanations', '#/practice'),
      tile('📚', 'Key concepts', 'Domain-by-domain study notes', '#/concepts'),
      tile('🃏', 'Acronyms', 'Reference list and flashcards', '#/acronyms'),
      tile('💼', 'Jobs', 'Latest IAM/CISSP roles, focus areas & interview prep', '#/jobs'),
      tile('📈', 'Progress', 'Scores, history & weak spots', '#/progress')),
    h('section', {}, h('h2', {}, 'Quick domain test'), h('p', { class: 'muted' }, '10 random questions. Tap a domain to start.'),
      h('div', { class: 'domgrid' }, DOMAINS.map(d => {
        const s = dStat(d.key), p = pct(s.c, s.s);
        return h('button', { class: 'dom', type: 'button', style: { '--hue': d.hue }, onclick: () => quick(d.key) },
          h('span', { class: 'dnum' }, d.num), h('span', { class: 'dtitle' }, d.label),
          h('span', { class: 'dmeta' }, s.s ? `${p}% · ${s.s} answered` : `${s.n} questions`), s.s ? bar(p) : null);
      }))));
}
const stat = (v, l) => h('div', { class: 'stat' }, h('b', {}, v), h('span', {}, l));
const tile = (ic, t, d, href) => h('a', { class: 'tile card', href }, h('span', { class: 'tic', 'aria-hidden': 'true' }, ic), h('strong', {}, t), h('span', { class: 'muted' }, d));
