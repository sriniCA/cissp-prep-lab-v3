import { h, pct, bar, toast, shuffle } from '../util.js';
import { DOMAINS, domainByKey, getQuestions } from '../data.js';
import { store } from '../store.js';
import { SKILLS, analyzeText, JOB_TERMS } from '../skills.js';
import { startSession } from './quiz.js';

const FEED_TTL = 6 * 3600e3;       // be gentle with free public APIs
const MIN_DATA = 8;                 // answers needed in a domain before we trust the accuracy
const HANDS_ON = new Set(['tools', 'automation', 'pam', 'iga', 'directory', 'cloudiam', 'siem']);
const LI = 'https://www.linkedin.com/jobs/';
const SEARCHES = ['IAM Engineer', 'Identity and Access Management', 'CISSP', 'Privileged Access Management', 'IAM Analyst', 'Identity Governance', 'Okta', 'SailPoint', 'CyberArk', 'Security Architect IAM'];

const ui = { tab: 'find', location: '', recency: 'r604800', text: store.get('jobDraft', ''), jobRef: store.get('jobRef', ''), title: '' };

export async function renderJobs(root, nav) {
  const body = h('div'); const tabs = h('div', { class: 'seg', role: 'tablist' });
  const defs = [['find', 'Find jobs'], ['analyze', 'Analyze a job'], ['prep', 'Interview prep']];
  const draw = () => {
    tabs.replaceChildren(...defs.map(([k, l]) => h('button', { class: 'seg-btn' + (ui.tab === k ? ' on' : ''), role: 'tab', 'aria-selected': ui.tab === k, type: 'button', onclick: () => { ui.tab = k; draw(); } }, l)));
    ({ find: drawFind, analyze: drawAnalyze, prep: drawPrep })[ui.tab](body, { nav, go: (t) => { ui.tab = t; draw(); window.scrollTo({ top: 0 }); } });
  };
  root.replaceChildren(h('h1', {}, 'Jobs'), h('p', { class: 'muted' }, 'Find IAM / CISSP roles, see what to focus on from the job description, and prep for interviews skill by skill.'), tabs, body);
  draw();
}

// ───────────────────────── Find jobs ─────────────────────────
const liSearch = (kw) => `${LI}search/?keywords=${encodeURIComponent(kw)}${ui.location ? '&location=' + encodeURIComponent(ui.location) : ''}${ui.recency ? '&f_TPR=' + ui.recency : ''}&sortBy=DD`;

function drawFind(root, ctx) {
  const links = h('div', { class: 'searches' });
  const paintLinks = () => links.replaceChildren(...SEARCHES.map(k => h('a', { class: 'btn', href: liSearch(k), target: '_blank', rel: 'noopener noreferrer' }, k + ' ↗')));
  const feed = h('div', { id: 'feed' });

  const loc = h('input', { type: 'search', placeholder: 'Location (e.g. Remote, Dallas, London)', value: ui.location, 'aria-label': 'Location', oninput: e => { ui.location = e.target.value.trim(); paintLinks(); } });
  const rec = h('select', { 'aria-label': 'Posted within', onchange: e => { ui.recency = e.target.value; paintLinks(); } },
    [['r86400', 'Past 24 hours'], ['r604800', 'Past week'], ['r2592000', 'Past month'], ['', 'Any time']].map(([v, l]) => h('option', { value: v, selected: ui.recency === v }, l)));
  paintLinks();

  root.replaceChildren(
    h('section', { class: 'card' },
      h('h2', {}, 'Search LinkedIn (newest first)'),
      h('p', { class: 'muted' }, 'LinkedIn doesn’t allow other sites to pull its listings, so these buttons open LinkedIn with a ready-made search sorted by most recent. Log in there for full results.'),
      h('div', { class: 'toolbar' }, loc, rec), links),
    h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', {}, 'Live IAM / CISSP listings'), h('button', { class: 'btn sm', type: 'button', id: 'refresh' }, '↻ Refresh')),
      h('p', { class: 'muted' }, 'Pulled in your browser from open job feeds (Remotive and Arbeitnow), filtered for IAM / identity / CISSP / PAM terms. Cached for 6 hours.'),
      feed));
  const btn = root.querySelector('#refresh');
  const load = async (force) => {
    feed.replaceChildren(h('p', { class: 'muted' }, 'Loading latest jobs…'));
    const { items, errors, t } = await getFeed(force);
    if (!items.length) { feed.replaceChildren(h('p', { class: 'muted' }, errors.length ? 'Couldn’t reach the job feeds (' + errors.join('; ') + '). Your network may block them — use the LinkedIn buttons above, or paste a description in “Analyze a job”.' : 'No matching IAM/CISSP listings right now. Try again later or use the LinkedIn searches above.')); return; }
    feed.replaceChildren(h('p', { class: 'muted' }, `${items.length} matches · updated ${new Date(t).toLocaleString()}`), ...items.slice(0, 40).map(j => jobCard(j, ctx)));
  };
  btn.addEventListener('click', () => load(true));
  load(false);
}

function jobCard(j, ctx) {
  return h('article', { class: 'job' },
    h('div', {}, h('strong', {}, j.title), h('div', { class: 'muted' }, [j.company, j.location, j.date && new Date(j.date).toLocaleDateString(), j.source].filter(Boolean).join(' · ')),
      j.tags?.length ? h('div', { class: 'tags' }, j.tags.slice(0, 6).map(t => h('span', { class: 'chip' }, t))) : null),
    h('div', { class: 'row' },
      h('button', { class: 'btn sm primary', type: 'button', onclick: () => { ui.text = j.text; ui.title = j.title; ui.jobRef = ''; store.set('jobDraft', ui.text); store.set('jobRef', ''); ctx.go('analyze'); } }, 'Analyze'),
      j.url.startsWith('https://') && h('a', { class: 'btn sm', href: j.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open ↗')));
}

const plain = (html) => {
  let t = new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '';
  if (/<\/?[a-z][^>]*>/i.test(t)) t = new DOMParser().parseFromString(t, 'text/html').body.textContent || t; // double-escaped feeds
  return t.replace(/\s+/g, ' ').trim();
};
async function getFeed(force) {
  const c = store.get('jobsFeed', null);
  if (!force && c && Date.now() - c.t < FEED_TTL) return { ...c, errors: [] };
  if (force && c && Date.now() - c.t < 3600e3) return { ...c, errors: [] }; // at most hourly
  const opt = { signal: AbortSignal.timeout(15000) }, errors = [], items = [];
  const jobs = await Promise.allSettled([
    fetch('https://remotive.com/api/remote-jobs?search=identity', opt).then(r => r.json()),
    fetch('https://remotive.com/api/remote-jobs?search=security', opt).then(r => r.json()),
    fetch('https://www.arbeitnow.com/api/job-board-api', opt).then(r => r.json()),
  ]);
  jobs.forEach((r, i) => {
    if (r.status !== 'fulfilled') { errors.push(i < 2 ? 'Remotive' : 'Arbeitnow'); return; }
    if (i < 2) (r.value.jobs || []).forEach(j => items.push({ id: 'r' + j.id, title: j.title, company: j.company_name, location: j.candidate_required_location || 'Remote', date: j.publication_date, url: j.url, tags: j.tags, source: 'Remotive', text: plain(j.description) }));
    else (r.value.data || []).forEach(j => items.push({ id: 'a' + j.slug, title: j.title, company: j.company_name, location: j.location, date: j.created_at ? j.created_at * 1000 : null, url: j.url, tags: j.tags, source: 'Arbeitnow', text: plain(j.description) }));
  });
  const seen = new Set();
  const out = items.filter(j => !seen.has(j.id) && seen.add(j.id) && JOB_TERMS.test(`${j.title} ${(j.tags || []).join(' ')} ${j.text.slice(0, 1500)}`))
    .sort((a, b) => new Date(b.date) - new Date(a.date)).map(j => ({ ...j, text: j.text.slice(0, 8000) }));
  if (out.length) store.set('jobsFeed', { t: Date.now(), items: out });
  return { items: out, errors: [...new Set(errors)], t: Date.now() };
}

// ───────────────────────── Analyze a job ─────────────────────────
export const parseJobId = (s) => {
  s = (s || '').trim(); if (/^\d{6,}$/.test(s)) return s;
  const m = s.match(/currentJobId=(\d{6,})/) || s.match(/\/view\/(?:[^/?#]*?-)?(\d{6,})/) || s.match(/(\d{8,})/);
  return m ? m[1] : '';
};

function drawAnalyze(root, ctx) {
  const result = h('div', { id: 'result' });
  const idIn = h('input', { type: 'search', placeholder: 'LinkedIn job ID or URL (e.g. 3912345678)', value: ui.jobRef, 'aria-label': 'LinkedIn job ID or URL' });
  const idMsg = h('p', { class: 'muted', role: 'status' });
  const ta = h('textarea', { rows: 10, placeholder: 'Paste the full job description here…', 'aria-label': 'Job description', oninput: e => { ui.text = e.target.value; store.set('jobDraft', ui.text); } }, ui.text);
  const openBtn = h('button', { class: 'btn', type: 'button', onclick: () => {
    const id = parseJobId(idIn.value);
    if (!id) { idMsg.textContent = 'Enter a numeric LinkedIn job ID or paste the job URL.'; return; }
    ui.jobRef = id; store.set('jobRef', id); idIn.value = id;
    idMsg.textContent = 'Job ' + id + ' — open it on LinkedIn, copy the “About the job” text and paste it below. (LinkedIn blocks apps from reading it directly.)';
    window.open(`${LI}view/${id}/`, '_blank', 'noopener,noreferrer');
  } }, 'Open job on LinkedIn ↗');

  root.replaceChildren(
    h('section', { class: 'card' },
      h('h2', {}, '1 · Job ID (optional)'), h('div', { class: 'toolbar' }, idIn, openBtn), idMsg,
      h('h2', { style: { marginTop: '14px' } }, '2 · Paste the job description'), ta,
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => run() }, 'Analyze against my results'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { ta.value = ''; ui.text = ''; store.set('jobDraft', ''); result.replaceChildren(); } }, 'Clear'))),
    result);

  async function run() {
    const text = ta.value.trim();
    if (text.length < 80) { toast('Paste a longer job description first'); return; }
    result.replaceChildren(h('p', { class: 'muted' }, 'Analyzing…'));
    const all = await getQuestions(), stats = store.qstats();
    const detected = analyzeText(text);
    if (!detected.length) { result.replaceChildren(h('div', { class: 'card' }, h('p', {}, 'No known security skills detected. Make sure you pasted the full description.'))); return; }

    // Domain need (from JD) vs your accuracy (from test history)
    const need = {}; detected.forEach(d => d.skill.dom.forEach((k, i) => { need[k] = (need[k] || 0) + d.count * (i === 0 ? 1 : .5); }));
    const acc = {};
    DOMAINS.forEach(d => { let s = 0, c = 0; all.filter(q => q.domain === d.key).forEach(q => { const e = stats[q.id]; if (e) { s += e.seen; c += e.correct; } }); acc[d.key] = { s, c, p: pct(c, s) }; });
    const rows = Object.entries(need).map(([k, n]) => {
      const a = acc[k], known = a.s >= MIN_DATA, p = known ? a.p : null;
      const status = !known ? 'unknown' : p >= 75 ? 'strong' : p >= 60 ? 'fair' : 'weak';
      const gap = known ? Math.max(0, 80 - p) / 80 : .6;   // unknown ≈ moderately risky
      return { d: domainByKey[k], n, a, p, status, score: n * (0.25 + gap) };
    }).sort((x, y) => y.score - x.score);
    const maxN = Math.max(...rows.map(r => r.n));
    const focus = rows.filter(r => r.status !== 'strong');
    const years = [...text.matchAll(/(\d{1,2})\s*\+?\s*(?:-\s*\d+\s*)?years?/gi)].map(m => +m[1]).filter(n => n > 0 && n < 25);
    const cisspMention = /cissp/i.test(text), hands = detected.filter(d => HANDS_ON.has(d.skill.id));

    const label = { weak: ['Needs work', 'bad'], fair: ['Fair', 'mid'], strong: ['Strong', 'good'], unknown: ['Not enough data', ''] };
    result.replaceChildren(
      h('section', { class: 'card' }, h('h2', {}, ui.title ? 'Analysis · ' + ui.title : 'Analysis'),
        h('p', { class: 'muted' }, [cisspMention ? 'CISSP is mentioned. ' : 'CISSP is not mentioned. ', years.length ? `Experience asked: ${Math.max(...years)}+ years. ` : '', `${detected.length} skill areas detected.`].join('')),
        h('div', { class: 'tags' }, detected.map(d => h('span', { class: 'chip skill', title: d.terms.join(', ') }, `${d.skill.name.split(' (')[0]} ×${d.count}`)))),
      h('section', { class: 'card' }, h('h2', {}, '🎯 Where to focus (from your test results)'),
        focus.length ? h('ol', { class: 'focus' }, focus.slice(0, 5).map(r => h('li', {},
          h('strong', {}, `${r.d.num} ${r.d.label}`), ' — ', h('span', { class: 'muted' }, r.status === 'unknown' ? `only ${r.a.s} answers so far; take a practice set to measure it` : `you score ${r.p}% over ${r.a.s} answers (target 75%+)`),
          h('div', { class: 'muted' }, 'Appears in the JD via: ' + detected.filter(d => d.skill.dom.includes(r.d.key)).map(d => d.skill.name.split(' (')[0]).join(', ')),
          h('button', { class: 'btn sm primary', type: 'button', onclick: async () => { const s = await startSession({ mode: 'practice', domains: [r.d.key], count: 15 }); if (s) { store.saveActive(s); ctx.nav('#/run'); } } }, `Practice ${r.d.num} (15 Qs)`))))
          : h('p', {}, '✅ You’re scoring 75%+ in every domain this role needs. Keep sharpening with mock exams and the interview questions below.')),
      h('section', { class: 'card' }, h('h2', {}, 'Domains this role touches'),
        rows.map(r => h('div', { class: 'drow' }, h('span', { class: 'chip', style: { '--hue': r.d.hue } }, r.d.num), h('span', { class: 'dname' }, r.d.label + ' · JD weight ' + pct(r.n, maxN) + '%'),
          bar(r.p ?? 0, r.status === 'unknown' ? '' : undefined), h('span', { class: 'dpct' }, label[r.status][0] + (r.p != null ? ` · ${r.p}%` : ''))))),
      hands.length ? h('section', { class: 'card' }, h('h2', {}, '🛠 Hands-on depth (not covered by CISSP-style questions)'),
        h('p', { class: 'muted' }, 'Interviewers will probe real experience with these. Prepare concrete examples (STAR) and review each product’s docs.'),
        h('ul', { class: 'facts' }, hands.map(d => h('li', {}, h('strong', {}, d.skill.name), ' — mentioned: ' + d.terms.join(', '))))) : null,
      h('section', { class: 'card' }, h('h2', {}, '💬 Likely interview questions for this role'),
        detected.slice(0, 7).map(d => skillQs(d.skill))));
    result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (ui.text.trim().length >= 80 && ui.title) run();
}

// ───────────────────────── Interview prep ─────────────────────────
function skillQs(skill) {
  return h('details', { class: 'skillq' },
    h('summary', {}, h('strong', {}, skill.name), ' ', h('span', { class: 'muted' }, skill.qs.length + ' questions')),
    skill.qs.map((x, i) => h('details', { class: 'qa' }, h('summary', {}, `${i + 1}. ${x.q}`), h('p', { class: 'explain' }, h('strong', {}, 'Key points: '), x.a))));
}
function drawPrep(root) {
  let group = 'all', q = '';
  const list = h('div');
  const groups = ['all', ...new Set(SKILLS.map(s => s.group))];
  const sel = h('select', { 'aria-label': 'Skill group', onchange: e => { group = e.target.value; paint(); } }, groups.map(g => h('option', { value: g }, g === 'all' ? 'All skill areas' : g)));
  const search = h('input', { type: 'search', placeholder: 'Search questions (e.g. SAML, Kerberos)…', 'aria-label': 'Search questions', oninput: e => { q = e.target.value.trim().toLowerCase(); paint(); } });
  const random = h('button', { class: 'btn', type: 'button', onclick: () => {
    const all = SKILLS.flatMap(s => s.qs.map(x => ({ s, x }))).filter(o => group === 'all' || o.s.group === group); const o = shuffle(all)[0];
    random.replaceChildren('🎲 Another'); card.replaceChildren(h('div', { class: 'card' }, h('span', { class: 'chip' }, o.s.name.split(' (')[0]), h('p', { class: 'qtext' }, o.x.q), h('details', {}, h('summary', {}, 'Reveal key points'), h('p', { class: 'explain' }, o.x.a)))); } }, '🎲 Ask me a random question');
  const card = h('div');
  function paint() {
    const items = SKILLS.filter(s => (group === 'all' || s.group === group) && (!q || s.name.toLowerCase().includes(q) || s.qs.some(x => (x.q + x.a).toLowerCase().includes(q))));
    list.replaceChildren(...(items.length ? items.map(s => skillQs(s)) : [h('p', { class: 'muted' }, 'No matches.')]));
    if (q) list.querySelectorAll('details.skillq').forEach(d => d.open = true);
  }
  root.replaceChildren(h('p', { class: 'muted' }, `${SKILLS.reduce((n, s) => n + s.qs.length, 0)} questions across ${SKILLS.length} skill areas. Answer out loud first, then reveal the key points.`),
    h('div', { class: 'toolbar' }, search, sel), h('div', { class: 'row' }, random), card, list);
  paint();
}
