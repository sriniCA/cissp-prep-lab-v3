import { h } from '../util.js';
import { DOMAINS, getQuestions } from '../data.js';
import { store } from '../store.js';
import { startSession } from './quiz.js';

export async function renderSetup(root, nav, mode) {
  const isMock = mode === 'mock';
  const all = await getQuestions();
  const hard = store.hard(), stats = store.qstats();
  const sel = new Set(DOMAINS.map(d => d.key));
  let filter = 'all', count = 25;
  const msg = h('p', { class: 'muted', role: 'status' });

  const poolSize = () => {
    let p = all.filter(q => sel.has(q.domain));
    if (filter === 'hard') p = p.filter(q => hard.has(q.id) || (q.hard && !(q.id in stats)));
    if (filter === 'missed') p = p.filter(q => stats[q.id]?.last === false);
    if (filter === 'new') p = p.filter(q => !stats[q.id]);
    return p.length;
  };
  const refresh = () => { msg.textContent = `${poolSize()} questions available with these settings.`; };

  const domBoxes = DOMAINS.map(d => {
    const cb = h('input', { type: 'checkbox', checked: true, onchange: () => { cb.checked ? sel.add(d.key) : sel.delete(d.key); refresh(); } });
    return h('label', { class: 'check', style: { '--hue': d.hue } }, cb, h('span', { class: 'chip' }, d.num), ' ', d.label);
  });
  const radio = (name, val, label, checked, on) => h('label', { class: 'check' }, h('input', { type: 'radio', name, checked, onchange: () => { on(val); refresh(); } }), label);

  const go = async () => {
    if (!sel.size) { msg.textContent = 'Select at least one domain.'; return; }
    const s = await startSession({ mode: isMock ? 'mock' : 'practice', domains: [...sel], filter, count });
    if (!s) { msg.textContent = 'No questions match these settings — try a different filter.'; return; }
    store.saveActive(s); nav('#/run');
  };

  root.replaceChildren(
    h('h1', {}, isMock ? 'Mock exam' : 'Practice session'),
    h('p', { class: 'muted' }, isMock
      ? '125 questions, 3-hour timer, answers revealed only at the end. Weighted to match the real exam domain mix.'
      : 'Instant feedback with explanations and a live score after every question.'),
    h('section', { class: 'card' }, h('h2', {}, 'Domains'),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', type: 'button', onclick: () => { sel.clear(); DOMAINS.forEach(d => sel.add(d.key)); root.querySelectorAll('.check input[type=checkbox]').forEach(c => c.checked = true); refresh(); } }, 'All'),
        h('button', { class: 'btn sm', type: 'button', onclick: () => { sel.clear(); root.querySelectorAll('.check input[type=checkbox]').forEach(c => c.checked = false); refresh(); } }, 'None')),
      h('div', { class: 'checks' }, domBoxes)),
    h('section', { class: 'card' }, h('h2', {}, 'Questions'),
      h('div', { class: 'checks' },
        radio('f', 'all', 'All questions', true, v => filter = v),
        radio('f', 'new', 'Not yet seen', false, v => filter = v),
        radio('f', 'missed', 'Previously missed', false, v => filter = v),
        radio('f', 'hard', 'Hard bank ★', false, v => filter = v)),
      !isMock && h('label', { class: 'field' }, 'Number of questions ',
        h('select', { onchange: e => count = +e.target.value }, [10, 25, 50, 100].map(n => h('option', { value: n, selected: n === 25 }, n))))),
    msg,
    h('div', { class: 'row' }, h('button', { class: 'btn primary lg', type: 'button', onclick: go }, isMock ? 'Start exam' : 'Start practice')));
  refresh();
}
