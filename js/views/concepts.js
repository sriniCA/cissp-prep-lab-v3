import { h } from '../util.js';
import { getConcepts, domainByKey } from '../data.js';

export async function renderConcepts(root) {
  const data = await getConcepts();
  let q = '';
  const list = h('div');
  const search = h('input', { type: 'search', placeholder: 'Search concepts…', 'aria-label': 'Search concepts', oninput: e => { q = e.target.value.trim().toLowerCase(); draw(); } });
  function draw() {
    list.replaceChildren(...data.map(dom => {
      const d = domainByKey[dom.domain] || { hue: 230 };
      const topics = dom.topics.filter(t => !q || t.title.toLowerCase().includes(q) || t.points.some(p => p.toLowerCase().includes(q)));
      if (!topics.length) return null;
      return h('section', { class: 'card', style: { '--hue': d.hue } },
        h('h2', {}, h('span', { class: 'chip' }, dom.num), ' ', dom.label),
        topics.map(t => h('details', { open: q ? true : null }, h('summary', {}, t.title), h('ul', { class: 'facts' }, t.points.map(p => h('li', {}, p))))));
    }));
    if (!list.children.length) list.append(h('p', { class: 'muted' }, 'No matches.'));
  }
  root.replaceChildren(h('h1', {}, 'Key concepts'), h('div', { class: 'searchbar' }, search), list);
  draw();
}
