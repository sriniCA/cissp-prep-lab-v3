import { h, toast } from '../util.js';
import { store } from '../store.js';

const KEY = 'tracker';
export const STATUSES = [['Saved', 220], ['Applied', 200], ['Phone screen', 40], ['Interview', 280], ['Offer', 140], ['Rejected', 0], ['Withdrawn', 0]];
const ACTIVE = new Set(['Saved', 'Applied', 'Phone screen', 'Interview']);
const today = () => new Date().toISOString().slice(0, 10);
const load = () => store.get(KEY, []);
const save = (l) => store.set(KEY, l);
const safeUrl = (u) => { try { const x = new URL(u); return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : ''; } catch { return ''; } };

// Add from anywhere in the app (job cards, analyzer). Returns false if it already exists.
export function addJob(j) {
  const list = load(), url = safeUrl(j.url || '');
  const dup = list.find(x => (url && x.url === url) || (x.title.toLowerCase() === j.title.toLowerCase() && (x.company || '').toLowerCase() === (j.company || '').toLowerCase()));
  if (dup) { toast('Already in your tracker'); return false; }
  list.unshift({ id: Date.now() + Math.random(), title: j.title.slice(0, 140), company: (j.company || '').slice(0, 100), location: (j.location || '').slice(0, 100), url,
    status: j.status || 'Saved', profile: j.profile || '', applied: j.status === 'Applied' ? today() : '', followUp: '', notes: j.notes || '', created: Date.now(), updated: Date.now() });
  save(list); toast('Added to tracker'); return true;
}

const csvCell = (v) => { let s = String(v ?? ''); if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };

export function renderTracker(root) {
  let filter = 'All';
  const list = h('div'), stats = h('div', { class: 'stats' }), chips = h('div', { class: 'tags', role: 'group', 'aria-label': 'Filter by status' }), due = h('div');

  const f = (label, el) => h('label', { class: 'field' }, label, el);
  const fTitle = h('input', { type: 'search', placeholder: 'Senior Java Full Stack Engineer', 'aria-label': 'Job title' });
  const fCo = h('input', { type: 'search', placeholder: 'Company', 'aria-label': 'Company' });
  const fLoc = h('input', { type: 'search', placeholder: 'Location', 'aria-label': 'Location' });
  const fUrl = h('input', { type: 'search', placeholder: 'https://… (LinkedIn or company link)', 'aria-label': 'Job link' });
  const fStatus = h('select', { 'aria-label': 'Status' }, STATUSES.map(([s]) => h('option', { value: s }, s)));
  const add = () => {
    if (!fTitle.value.trim()) { toast('Enter a job title'); return; }
    if (addJob({ title: fTitle.value.trim(), company: fCo.value.trim(), location: fLoc.value.trim(), url: fUrl.value.trim(), status: fStatus.value })) { [fTitle, fCo, fLoc, fUrl].forEach(i => i.value = ''); paint(); }
  };

  function paint() {
    const all = load(), t = today();
    stats.replaceChildren(...STATUSES.filter(([s]) => ['Saved', 'Applied', 'Interview', 'Offer'].includes(s)).map(([s]) => h('div', { class: 'stat' }, h('b', {}, all.filter(x => x.status === s || (s === 'Interview' && x.status === 'Phone screen')).length), h('span', {}, s === 'Interview' ? 'Interviewing' : s))));
    chips.replaceChildren(...['All', ...STATUSES.map(([s]) => s)].map(s => h('button', { type: 'button', class: 'btn sm' + (filter === s ? ' primary' : ''), onclick: () => { filter = s; paint(); } }, s + (s === 'All' ? ` (${all.length})` : ` (${all.filter(x => x.status === s).length})`))));
    const overdue = all.filter(x => x.followUp && x.followUp <= t && ACTIVE.has(x.status)).sort((a, b) => a.followUp.localeCompare(b.followUp));
    due.replaceChildren(overdue.length ? h('div', { class: 'warn' }, h('strong', {}, `⏰ ${overdue.length} follow-up${overdue.length > 1 ? 's' : ''} due: `), overdue.map(x => `${x.title}${x.company ? ' @ ' + x.company : ''} (${x.followUp})`).join('  ·  ')) : '');
    const shown = all.filter(x => filter === 'All' || x.status === filter);
    list.replaceChildren(...(shown.length ? shown.map(card) : [h('p', { class: 'muted' }, all.length ? 'Nothing with this status.' : 'No jobs yet. Add one above, or tap “＋ Track” on a listing, or “Save to tracker” after analyzing a job.')]));
  }
  function patch(id, changes) { const l = load(), x = l.find(y => y.id === id); if (!x) return; Object.assign(x, changes, { updated: Date.now() }); save(l); }
  function card(x) {
    const hue = (STATUSES.find(([s]) => s === x.status) || [0, 220])[1], t = today(), late = x.followUp && x.followUp <= t && ACTIVE.has(x.status);
    return h('article', { class: 'job trk' },
      h('div', { class: 'grow' },
        h('div', {}, h('strong', {}, x.title), ' ', h('span', { class: 'chip', style: { '--hue': hue } }, x.status), x.profile ? h('span', { class: 'chip', style: { '--hue': 250 } }, x.profile === 'java' ? 'Java' : 'IAM') : null),
        h('div', { class: 'muted' }, [x.company, x.location, x.applied && 'Applied ' + x.applied].filter(Boolean).join(' · ')),
        h('div', { class: 'row' },
          h('select', { 'aria-label': 'Status', onchange: e => { const s = e.target.value; patch(x.id, { status: s, applied: s === 'Applied' && !x.applied ? today() : x.applied }); paint(); } }, STATUSES.map(([s]) => h('option', { value: s, selected: s === x.status }, s))),
          h('label', { class: 'muted' }, 'Follow up ', h('input', { type: 'date', value: x.followUp || '', style: late ? { borderColor: 'var(--bad)' } : {}, onchange: e => { patch(x.id, { followUp: e.target.value }); paint(); } })),
          late ? h('span', { class: 'r' }, '⏰ due') : null),
        h('textarea', { rows: 2, placeholder: 'Notes (recruiter, salary, next steps, questions asked)…', 'aria-label': 'Notes', onchange: e => patch(x.id, { notes: e.target.value }) }, x.notes || '')),
      h('div', { class: 'row' },
        x.url ? h('a', { class: 'btn sm', href: x.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open ↗') : null,
        h('button', { class: 'btn sm danger-ghost', type: 'button', onclick: () => { if (confirm('Remove “' + x.title + '” from the tracker?')) { save(load().filter(y => y.id !== x.id)); paint(); } } }, 'Delete')));
  }
  const exportCsv = () => {
    const rows = [['Title', 'Company', 'Location', 'Status', 'Applied', 'Follow-up', 'Link', 'Notes'], ...load().map(x => [x.title, x.company, x.location, x.status, x.applied, x.followUp, x.url, x.notes])];
    const u = URL.createObjectURL(new Blob([rows.map(r => r.map(csvCell).join(',')).join('\r\n')], { type: 'text/csv' }));
    const a = h('a', { href: u, download: 'job-tracker.csv' }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000);
  };

  root.replaceChildren(
    h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, 'Application tracker'), h('button', { class: 'btn sm', type: 'button', onclick: exportCsv }, '⬇ Export CSV')),
      stats, due,
      h('details', { class: 'card nav-details', open: !load().length ? true : null }, h('summary', {}, '＋ Add a job'),
        h('div', { class: 'checks' }, f('Title', fTitle), f('Company', fCo), f('Location', fLoc), f('Link', fUrl), f('Status', fStatus)),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: add }, 'Add to tracker'))),
      chips, list),
    h('p', { class: 'muted' }, '🔒 Stored only in this browser. Included in Progress → Export / Import for moving between devices.'));
  paint();
}
