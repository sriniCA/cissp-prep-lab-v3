import { h, shuffle, fmtTime, pct, bar, toast } from '../util.js';
import { store } from '../store.js';

// Timed mock interview: question → countdown → reveal key points → self-score → summary.
export function renderMockInterview(root, { skills, profile, detectedIds = [], onExit }) {
  const groups = ['all', ...new Set(skills.map(s => s.group))];
  const cfg = { scope: detectedIds.length ? 'job' : 'all', n: 8, secs: 120 };
  let timer = null; const stop = () => { clearInterval(timer); timer = null; };

  function setup() {
    stop();
    const hist = store.get('mockInterviews', []).filter(x => x.profile === profile).slice(0, 5);
    root.replaceChildren(
      h('section', { class: 'card' }, h('h2', {}, '🎤 Timed mock interview'),
        h('p', { class: 'muted' }, 'Answer out loud as if in a real interview. When time is up (or you tap “Reveal”), compare with the key points and score yourself honestly.'),
        h('div', { class: 'checks' },
          h('label', { class: 'field' }, 'Topics ', h('select', { 'aria-label': 'Topics', onchange: e => cfg.scope = e.target.value },
            detectedIds.length ? h('option', { value: 'job', selected: cfg.scope === 'job' }, 'Skills from the job I analyzed') : null, groups.map(g => h('option', { value: g, selected: cfg.scope === g }, g === 'all' ? 'All areas' : g)))),
          h('label', { class: 'field' }, 'Questions ', h('select', { 'aria-label': 'Number of questions', onchange: e => cfg.n = +e.target.value }, [5, 8, 12, 20].map(n => h('option', { value: n, selected: n === cfg.n }, n)))),
          h('label', { class: 'field' }, 'Time per question ', h('select', { 'aria-label': 'Seconds per question', onchange: e => cfg.secs = +e.target.value }, [[60, '1 min'], [120, '2 min'], [180, '3 min'], [300, '5 min']].map(([v, l]) => h('option', { value: v, selected: v === cfg.secs }, l))))),
        h('div', { class: 'row' }, h('button', { class: 'btn primary lg', type: 'button', onclick: start }, 'Start interview'), h('button', { class: 'btn ghost', type: 'button', onclick: () => { stop(); onExit(); } }, '← Back to question bank'))),
      hist.length ? h('section', { class: 'card' }, h('h2', {}, 'Recent mock interviews'), h('table', { class: 'tbl' }, h('tbody', {}, hist.map(x => h('tr', {}, h('td', {}, new Date(x.date).toLocaleString()), h('td', {}, `${x.n} Qs`), h('td', { class: x.pct >= 70 ? 'g' : 'r' }, x.pct + '%')))))) : null);
  }

  function start() {
    let pool = skills.filter(s => cfg.scope === 'all' || (cfg.scope === 'job' ? detectedIds.includes(s.id) : s.group === cfg.scope)).flatMap(s => s.qs.map(x => ({ s, x })));
    if (!pool.length) { toast('No questions for that topic'); return; }
    // spread across skills: shuffle then take round-robin so one skill doesn't dominate
    const by = {}; shuffle(pool).forEach(o => (by[o.s.id] ||= []).push(o));
    const qs = []; const lists = shuffle(Object.values(by));
    while (qs.length < cfg.n && lists.some(l => l.length)) lists.forEach(l => { if (l.length && qs.length < cfg.n) qs.push(l.shift()); });
    run(qs.map(o => ({ ...o, score: null })), 0);
  }

  function run(qs, i) {
    stop();
    if (i >= qs.length) return finish(qs);
    const { s, x } = qs[i]; let left = cfg.secs, revealed = false;
    const clock = h('span', { class: 'timer' }), area = h('div');
    const tick = () => { clock.textContent = '⏱ ' + fmtTime(left); clock.classList.toggle('warn', left <= 15); if (left <= 0 && !revealed) { stop(); reveal(true); } left--; };
    function reveal(timeUp) {
      revealed = true; stop(); clock.textContent = timeUp ? '⏰ Time’s up' : '✔ Answered';
      area.replaceChildren(h('div', { class: 'explain' }, h('strong', {}, 'Key points: '), x.a), h('p', { class: 'muted' }, 'How did your answer compare?'),
        h('div', { class: 'row' }, [['❌ Missed it', 0], ['◐ Partly', 1], ['✅ Nailed it', 2]].map(([l, v]) => h('button', { class: 'btn' + (v === 2 ? ' primary' : ''), type: 'button', onclick: () => { qs[i].score = v; run(qs, i + 1); } }, l))));
    }
    area.replaceChildren(h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => reveal(false) }, 'I’ve answered — reveal key points'), h('button', { class: 'btn ghost', type: 'button', onclick: () => { qs[i].score = 0; run(qs, i + 1); } }, 'Skip')));
    root.replaceChildren(h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('strong', {}, `Question ${i + 1} / ${qs.length}`), clock), bar(Math.round((i / qs.length) * 100), ''),
      h('span', { class: 'chip', style: { '--hue': 250 } }, s.name.split(' (')[0]), h('p', { class: 'qtext' }, x.q), area,
      h('div', { class: 'row' }, h('button', { class: 'btn sm ghost danger-ghost', type: 'button', onclick: () => { if (confirm('End this interview?')) finish(qs.slice(0, i).concat([])); } }, 'End interview'))));
    tick(); timer = setInterval(() => { if (!root.isConnected || !area.isConnected) { stop(); return; } tick(); }, 1000);
  }

  function finish(qs) {
    stop();
    const done = qs.filter(q => q.score !== null);
    if (!done.length) { setup(); return; }
    const total = done.reduce((n, q) => n + q.score, 0), score = pct(total, done.length * 2), by = {};
    done.forEach(q => { const e = (by[q.s.id] ||= { name: q.s.name.split(' (')[0], pts: 0, n: 0 }); e.pts += q.score; e.n++; });
    const rows = Object.values(by).map(e => ({ ...e, p: pct(e.pts, e.n * 2) })).sort((a, b) => a.p - b.p);
    const missed = done.filter(q => q.score < 2);
    const hist = store.get('mockInterviews', []); hist.unshift({ date: Date.now(), profile, n: done.length, pct: score, bySkill: Object.fromEntries(rows.map(r => [r.name, r.p])) }); store.set('mockInterviews', hist.slice(0, 30));
    root.replaceChildren(
      h('section', { class: 'card hero ' + (score >= 70 ? 'pass' : 'fail') }, h('div', { class: 'ring', style: { '--p': score } }, h('span', {}, score + '%')),
        h('div', {}, h('h1', {}, score >= 80 ? 'Interview-ready 🎉' : score >= 60 ? 'Getting there 💪' : 'Keep practicing'), h('p', { class: 'muted' }, `${done.length} questions · ${done.filter(q => q.score === 2).length} nailed · ${missed.length} to revisit`))),
      h('section', { class: 'card' }, h('h2', {}, 'By skill (weakest first)'), rows.map(r => h('div', { class: 'drow' }, h('span', {}), h('span', { class: 'dname' }, r.name), bar(r.p), h('span', { class: 'dpct' }, `${r.p}% · ${r.n} Q`)))),
      missed.length ? h('section', { class: 'card' }, h('h2', {}, 'Revisit these'), missed.map(q => h('details', { class: 'qa' }, h('summary', {}, q.x.q), h('p', { class: 'explain' }, h('strong', {}, 'Key points: '), q.x.a)))) : null,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => run(shuffle(missed).map(q => ({ ...q, score: null })), 0), disabled: missed.length ? null : true }, 'Retry the missed ones'),
        h('button', { class: 'btn', type: 'button', onclick: setup }, 'New interview'), h('button', { class: 'btn ghost', type: 'button', onclick: onExit }, 'Back to question bank')));
  }
  setup();
}
