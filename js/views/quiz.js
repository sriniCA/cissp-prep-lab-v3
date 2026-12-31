import { h, shuffle, fmtTime, pct, bar, toneFor, toast } from '../util.js';
import { DOMAINS, domainByKey, getQuestions } from '../data.js';
import { store } from '../store.js';

const MOCK_COUNT = 125, MOCK_SECONDS = 3 * 3600, PASS = 70;

// ---------- Session building ----------
function weightedPick(all, n) {
  // Sample per CISSP domain weights, then top up randomly.
  const picked = [];
  for (const d of DOMAINS) {
    const pool = shuffle(all.filter(q => q.domain === d.key));
    picked.push(...pool.slice(0, Math.round((d.weight / 100) * n)));
  }
  const ids = new Set(picked.map(q => q.id));
  const rest = shuffle(all.filter(q => !ids.has(q.id)));
  while (picked.length < n && rest.length) picked.push(rest.pop());
  return shuffle(picked).slice(0, n);
}

export async function startSession(cfg) {
  const all = await getQuestions();
  const hard = store.hard(), stats = store.qstats();
  let pool = all.filter(q => !cfg.domains?.length || cfg.domains.includes(q.domain));
  if (cfg.filter === 'hard')   pool = pool.filter(q => hard.has(q.id) || (q.hard && !(q.id in stats)));
  if (cfg.filter === 'missed') pool = pool.filter(q => stats[q.id] && stats[q.id].last === false);
  if (cfg.filter === 'new')    pool = pool.filter(q => !stats[q.id]);
  if (!pool.length) return null;
  const qs = cfg.mode === 'mock' ? weightedPick(pool, Math.min(MOCK_COUNT, pool.length)) : shuffle(pool).slice(0, cfg.count || 25);
  // Shuffle choices but remember the correct one.
  const items = qs.map(q => {
    const order = shuffle([0, 1, 2, 3].slice(0, q.choices.length));
    return { id: q.id, order };
  });
  return { mode: cfg.mode, started: Date.now(), limit: cfg.mode === 'mock' ? MOCK_SECONDS : 0, items, answers: {}, flags: {}, pos: 0 };
}

// ---------- Runner ----------
let tick = null;
export function stopTimer() { clearInterval(tick); tick = null; }

export async function renderRun(root, nav) {
  const sess = store.active();
  if (!sess) { nav('#/'); return; }
  const bank = Object.fromEntries((await getQuestions()).map(q => [q.id, q]));
  const hardSet = store.hard();
  const isMock = sess.mode === 'mock';
  const save = () => store.saveActive(sess);

  const timerEl = h('span', { class: 'timer', 'aria-live': 'off' });
  const body = h('div');
  root.replaceChildren(body);

  function remaining() { return sess.limit - (Date.now() - sess.started) / 1000; }
  function updateTimer() {
    if (!sess.limit) { timerEl.textContent = '⏱ ' + fmtTime((Date.now() - sess.started) / 1000); return; }
    const r = remaining(); timerEl.textContent = '⏱ ' + fmtTime(r);
    timerEl.classList.toggle('warn', r < 600);
    if (r <= 0) finish(true);
  }
  stopTimer(); tick = setInterval(updateTimer, 1000);

  function score() {
    let c = 0, w = 0;
    sess.items.forEach(it => { const a = sess.answers[it.id]; if (a == null) return; bank[it.id].correctIndex === a ? c++ : w++; });
    return { c, w };
  }

  function finish(timeUp) {
    stopTimer();
    const byDomain = {}; let correct = 0;
    sess.items.forEach(it => {
      const q = bank[it.id], a = sess.answers[it.id], ok = a === q.correctIndex;
      const d = (byDomain[q.domain] ||= { total: 0, correct: 0 });
      d.total++; if (ok) { d.correct++; correct++; }
      if (a != null) store.recordAnswer(q.id, ok);
      else if (isMock) store.recordAnswer(q.id, false);
    });
    const res = { date: Date.now(), mode: sess.mode, total: sess.items.length, correct, answered: Object.keys(sess.answers).length,
      pct: pct(correct, sess.items.length), seconds: Math.round((Date.now() - sess.started) / 1000), byDomain,
      review: sess.items.map(it => ({ id: it.id, a: sess.answers[it.id] ?? null, order: it.order })) , timeUp: !!timeUp };
    store.addSession({ ...res, review: undefined });
    store.set('lastResult', res);
    store.clearActive();
    nav('#/results');
  }

  function render() {
    const it = sess.items[sess.pos], q = bank[it.id];
    const answered = sess.answers[it.id] != null;
    const reveal = !isMock && answered;
    const { c, w } = score();
    const total = sess.items.length, d = domainByKey[q.domain];

    const choices = it.order.map((orig, i) => {
      const letter = 'ABCD'[i];
      const picked = sess.answers[it.id] === orig;
      let cls = 'choice';
      if (reveal) { if (orig === q.correctIndex) cls += ' correct'; else if (picked) cls += ' wrong'; }
      else if (picked) cls += ' picked';
      return h('button', { class: cls, type: 'button', disabled: reveal || null, 'aria-pressed': picked, onclick: () => choose(orig) },
        h('span', { class: 'letter' }, letter), h('span', {}, q.choices[orig]));
    });

    const explain = reveal ? h('div', { class: 'explain ' + (sess.answers[it.id] === q.correctIndex ? 'ok' : 'no') },
      h('strong', {}, sess.answers[it.id] === q.correctIndex ? '✅ Correct' : '❌ Incorrect — answer: ' + 'ABCD'[it.order.indexOf(q.correctIndex)]),
      h('p', {}, q.explanation || '')) : null;

    const grid = h('div', { class: 'qgrid', role: 'group', 'aria-label': 'Question navigator' },
      sess.items.map((x, i) => {
        const st = sess.answers[x.id] != null ? (isMock ? 'done' : (sess.answers[x.id] === bank[x.id].correctIndex ? 'ok' : 'no')) : '';
        return h('button', { type: 'button', class: `qdot ${st} ${i === sess.pos ? 'cur' : ''} ${sess.flags[x.id] ? 'flag' : ''}`,
          'aria-label': `Question ${i + 1}`, onclick: () => { sess.pos = i; save(); render(); } }, i + 1);
      }));

    body.replaceChildren(
      h('div', { class: 'runbar card' },
        h('div', {}, h('strong', {}, `Question ${sess.pos + 1} / ${total}`), ' ', h('span', { class: 'chip', style: { '--hue': d.hue } }, d.num + ' · ' + d.short)),
        h('div', { class: 'runstats' },
          !isMock ? h('span', { class: 'live' }, h('b', { class: 'g' }, '✔ ' + c), ' ', h('b', { class: 'r' }, '✘ ' + w), ' ', h('b', {}, pct(c, c + w) + '%')) : h('span', { class: 'muted' }, Object.keys(sess.answers).length + ' answered'),
          timerEl),
        bar(Math.round(((sess.pos + 1) / total) * 100), '')),
      h('article', { class: 'card question' },
        h('p', { class: 'qtext' }, q.text),
        h('div', { class: 'choices' }, choices),
        explain,
        h('div', { class: 'qtools' },
          h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { const on = store.toggleHard(q.id); on ? hardSet.add(q.id) : hardSet.delete(q.id); toast(on ? 'Marked as hard' : 'Removed from hard'); render(); } },
            hardSet.has(q.id) ? '★ Hard' : '☆ Mark hard'),
          isMock && h('button', { class: 'btn ghost sm', type: 'button', onclick: () => { sess.flags[it.id] = !sess.flags[it.id]; save(); render(); } }, sess.flags[it.id] ? '🚩 Flagged' : '⚑ Flag for review'))),
      h('div', { class: 'row between' },
        h('button', { class: 'btn', type: 'button', disabled: sess.pos === 0 || null, onclick: () => go(-1) }, '← Prev'),
        h('button', { class: 'btn danger-ghost', type: 'button', onclick: () => { if (confirm(isMock ? 'Submit the exam now?' : 'End this session and see results?')) finish(); } }, isMock ? 'Submit exam' : 'End & score'),
        sess.pos < total - 1
          ? h('button', { class: 'btn primary', type: 'button', onclick: () => go(1) }, 'Next →')
          : h('button', { class: 'btn primary', type: 'button', onclick: () => finish() }, 'Finish')),
      h('details', { class: 'card nav-details' }, h('summary', {}, 'Question navigator'), grid));
    updateTimer();
  }

  function choose(orig) {
    const it = sess.items[sess.pos];
    if (!isMock && sess.answers[it.id] != null) return;
    sess.answers[it.id] = orig; save(); render();
  }
  function go(dx) { sess.pos = Math.min(sess.items.length - 1, Math.max(0, sess.pos + dx)); save(); render(); window.scrollTo({ top: 0 }); }

  // Keyboard: 1-4 / A-D answer, ←/→ navigate
  root._keys = (e) => {
    if (e.target.closest?.('input,textarea,select') || e.ctrlKey || e.metaKey || e.altKey) return;
    const k = e.key.toLowerCase(), idx = '1234'.indexOf(k) >= 0 ? '1234'.indexOf(k) : 'abcd'.indexOf(k);
    const it = sess.items[sess.pos];
    if (k.length === 1 && idx >= 0 && idx < it.order.length) choose(it.order[idx]);
    else if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
    else if (e.key === 'Enter' && !isMock && sess.answers[it.id] != null) go(1);
  };
  document.addEventListener('keydown', root._keys);
  root._cleanup = () => { document.removeEventListener('keydown', root._keys); stopTimer(); };
  render();
}

// ---------- Results ----------
export function renderResults(root, nav) {
  const res = store.get('lastResult', null);
  if (!res) { nav('#/'); return; }
  const pass = res.pct >= PASS;
  const rows = DOMAINS.filter(d => res.byDomain[d.key]).map(d => {
    const r = res.byDomain[d.key], p = pct(r.correct, r.total);
    return h('div', { class: 'drow' }, h('span', { class: 'chip', style: { '--hue': d.hue } }, d.num), h('span', { class: 'dname' }, d.label),
      bar(p), h('span', { class: 'dpct' }, `${r.correct}/${r.total} · ${p}%`));
  });
  const weakest = DOMAINS.filter(d => res.byDomain[d.key]).sort((a, b) => pct(res.byDomain[a.key].correct, res.byDomain[a.key].total) - pct(res.byDomain[b.key].correct, res.byDomain[b.key].total))[0];

  root.replaceChildren(
    h('section', { class: 'card hero ' + (pass ? 'pass' : 'fail') },
      h('div', { class: 'ring', style: { '--p': res.pct } }, h('span', {}, res.pct + '%')),
      h('div', {}, h('h1', {}, pass ? 'Pass 🎉' : 'Keep going 💪'),
        h('p', { class: 'muted' }, `${res.correct} of ${res.total} correct · ${fmtTime(res.seconds)}${res.timeUp ? ' · time expired' : ''} · pass mark ${PASS}%`),
        weakest && h('p', {}, 'Weakest domain: ', h('strong', {}, weakest.label)))),
    h('section', { class: 'card' }, h('h2', {}, 'Domain performance'), rows),
    h('div', { class: 'row' },
      h('a', { class: 'btn primary', href: '#/practice' }, 'Practice again'),
      h('a', { class: 'btn', href: '#/mock' }, 'New mock exam'),
      h('a', { class: 'btn', href: '#/progress' }, 'View progress')),
    h('section', { class: 'card' }, h('h2', {}, 'Review answers'), h('div', { id: 'review' }, h('p', { class: 'muted' }, 'Loading…'))));
  getQuestions().then(all => {
    const bank = Object.fromEntries(all.map(q => [q.id, q]));
    const wrongFirst = [...res.review].sort((a, b) => (bank[a.id].correctIndex === a.a) - (bank[b.id].correctIndex === b.a));
    root.querySelector('#review').replaceChildren(...wrongFirst.map(r => {
      const q = bank[r.id], ok = r.a === q.correctIndex;
      return h('details', { class: 'rev ' + (ok ? 'ok' : 'no') },
        h('summary', {}, (ok ? '✅ ' : r.a == null ? '⏭ ' : '❌ ') + q.text.slice(0, 110) + (q.text.length > 110 ? '…' : '')),
        h('p', { class: 'qtext' }, q.text),
        h('ul', { class: 'revlist' }, q.choices.map((c, i) => h('li', { class: i === q.correctIndex ? 'correct' : i === r.a ? 'wrong' : '' },
          (i === q.correctIndex ? '✔ ' : i === r.a ? '✘ ' : '• ') + c))),
        h('p', { class: 'explain' }, q.explanation || ''));
    }));
  });
}
