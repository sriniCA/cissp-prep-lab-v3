import { h, $ } from './util.js';
import { store } from './store.js';
import { renderHome } from './views/home.js';
import { renderSetup } from './views/setup.js';
import { renderRun, renderResults, stopTimer } from './views/quiz.js';
import { renderConcepts } from './views/concepts.js';
import { renderAcronyms } from './views/acronyms.js';
import { renderProgress } from './views/progress.js';
import { renderJobs } from './views/jobs.js';

const ROUTES = {
  '/':          { label: 'Home',     icon: '🏠', view: r => renderHome(r, nav) },
  '/mock':      { label: 'Mock',     icon: '📝', view: r => renderSetup(r, nav, 'mock') },
  '/practice':  { label: 'Practice', icon: '🎯', view: r => renderSetup(r, nav, 'practice') },
  '/concepts':  { label: 'Concepts', icon: '📚', view: r => renderConcepts(r) },
  '/acronyms':  { label: 'Acronyms', icon: '🃏', view: r => renderAcronyms(r) },
  '/jobs':      { label: 'Jobs',     icon: '💼', view: r => renderJobs(r, nav) },
  '/progress':  { label: 'Progress', icon: '📈', view: r => renderProgress(r, nav) },
  '/run':       { hidden: true, view: r => renderRun(r, nav) },
  '/results':   { hidden: true, view: r => renderResults(r, nav) },
};
const app = $('#app');
export function nav(hash) { if (location.hash === hash) render(); else location.hash = hash; }

function buildNav() {
  const items = Object.entries(ROUTES).filter(([, r]) => !r.hidden);
  $('#nav').replaceChildren(...items.map(([p, r]) => h('a', { href: '#' + p, 'data-p': p }, r.label)));
  $('#tabbar').replaceChildren(...items.filter(([p]) => p !== '/acronyms').map(([p, r]) => h('a', { href: '#' + p, 'data-p': p }, h('span', { 'aria-hidden': 'true' }, r.icon), h('small', {}, r.label))));
}
async function render() {
  app._cleanup?.(); app._cleanup = null; stopTimer();
  const path = location.hash.replace(/^#/, '') || '/';
  const route = ROUTES[path] || ROUTES['/'];
  document.querySelectorAll('[data-p]').forEach(a => a.classList.toggle('on', a.dataset.p === path || (path === '/run' && a.dataset.p === '/practice')));
  document.body.dataset.route = path.slice(1) || 'home';
  app.replaceChildren(h('p', { class: 'muted center' }, 'Loading…'));
  try { await route.view(app); }
  catch (e) { console.error(e); app.replaceChildren(h('div', { class: 'card' }, h('h2', {}, 'Something went wrong'), h('p', { class: 'muted' }, String(e.message || e)), h('a', { class: 'btn', href: '#/' }, 'Home'))); }
  window.scrollTo({ top: 0 }); app.focus({ preventScroll: true });
}
$('#theme').addEventListener('click', () => {
  const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  const nxt = cur === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = nxt; store.set('theme', nxt);
});
window.addEventListener('hashchange', render);
buildNav(); render();

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}
