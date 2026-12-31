import { h, shuffle, pct } from '../util.js';
import { DOMAINS, domainByKey, getAcronyms } from '../data.js';
import { store } from '../store.js';

export async function renderAcronyms(root) {
  const all = await getAcronyms();
  let mode = 'ref', q = '', dom = 'all';
  const body = h('div');
  const tabs = h('div', { class: 'seg', role: 'tablist' });

  function drawTabs() {
    tabs.replaceChildren(...[['ref', 'Reference'], ['flash', 'Flashcards']].map(([k, l]) =>
      h('button', { class: 'seg-btn' + (mode === k ? ' on' : ''), role: 'tab', 'aria-selected': mode === k, type: 'button', onclick: () => { mode = k; drawTabs(); draw(); } }, l)));
  }
  const domSelect = () => h('select', { 'aria-label': 'Domain', onchange: e => { dom = e.target.value; draw(); } },
    h('option', { value: 'all' }, 'All domains'), DOMAINS.map(d => h('option', { value: d.key, selected: dom === d.key }, `${d.num} ${d.short}`)));
  const filtered = () => all.filter(x => (dom === 'all' || x.d === dom) && (!q || x.a.toLowerCase().includes(q) || x.f.toLowerCase().includes(q)));

  function draw() { mode === 'ref' ? drawRef() : drawFlash(); }

  function drawRef() {
    const list = filtered(), known = store.known();
    body.replaceChildren(
      h('div', { class: 'toolbar' },
        h('input', { type: 'search', placeholder: 'Search acronyms…', value: q, 'aria-label': 'Search acronyms', oninput: e => { q = e.target.value.trim().toLowerCase(); drawRefList(); } }), domSelect()),
      h('p', { class: 'muted', id: 'cnt' }), h('div', { class: 'acrgrid', id: 'acrlist' }));
    drawRefList();
  }
  function drawRefList() {
    const list = filtered(), known = store.known();
    body.querySelector('#cnt').textContent = `${list.length} / ${all.length} · ${known.size} known`;
    body.querySelector('#acrlist').replaceChildren(...list.map(x => {
      const d = domainByKey[x.d] || { hue: 230, num: '' };
      return h('div', { class: 'acr card' + (known.has(x.a) ? ' known' : ''), style: { '--hue': d.hue } },
        h('strong', {}, x.a), h('span', {}, x.f), h('span', { class: 'chip' }, d.num));
    }));
  }

  function drawFlash() {
    const known = store.known();
    let deck = shuffle(filtered().filter(x => !known.has(x.a))), pos = 0, flipped = false;
    const card = h('div');
    function next() { pos++; flipped = false; paint(); }
    function paint() {
      if (!deck.length || pos >= deck.length) {
        card.replaceChildren(h('div', { class: 'card center' }, h('h2', {}, deck.length ? 'Deck complete 🎉' : 'Nothing to study'),
          h('p', { class: 'muted' }, `${store.known().size} of ${all.length} acronyms marked known.`),
          h('button', { class: 'btn primary', type: 'button', onclick: () => { deck = shuffle(filtered().filter(x => !store.known().has(x.a))); pos = 0; paint(); } }, 'Restart deck'),
          ' ', h('button', { class: 'btn', type: 'button', onclick: () => { store.get('known'); [...store.known()].forEach(a => store.setKnown(a, false)); deck = shuffle(filtered()); pos = 0; paint(); } }, 'Reset known')));
        return;
      }
      const x = deck[pos];
      card.replaceChildren(
        h('p', { class: 'muted center' }, `${pos + 1} / ${deck.length}`),
        h('button', { class: 'flash card' + (flipped ? ' flipped' : ''), type: 'button', 'aria-label': flipped ? 'Hide answer' : 'Reveal answer', onclick: () => { flipped = !flipped; paint(); } },
          flipped ? h('span', { class: 'ans' }, x.f) : h('span', { class: 'term' }, x.a),
          h('small', {}, flipped ? 'tap to hide' : 'tap to reveal')),
        h('div', { class: 'row center' },
          h('button', { class: 'btn', type: 'button', onclick: next }, 'Review later'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => { store.setKnown(x.a, true); next(); } }, 'I know it ✔')));
    }
    body.replaceChildren(h('div', { class: 'toolbar' }, domSelect()), card);
    paint();
  }

  root.replaceChildren(h('h1', {}, 'Acronyms'), tabs, body);
  drawTabs(); draw();
}
