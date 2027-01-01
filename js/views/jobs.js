import { h, pct, bar, toast, shuffle } from '../util.js';
import { DOMAINS, domainByKey, getQuestions } from '../data.js';
import { store } from '../store.js';
import { SKILLS, analyzeText, JOB_TERMS } from '../skills.js';
import { JAVA_SKILLS, JAVA_TERMS, SENIOR_RE, JAVA_SEARCHES } from '../skills-java.js';
import { startSession } from './quiz.js';
import { gapAnalysis, composeResume, hasTerm, bulletStarter } from '../resume.js';
import { addJob, renderTracker } from './tracker.js';
import { renderMockInterview } from './mockinterview.js';
import { readDocument, buildDocx, buildOdt, buildMarkdown, toBlocks } from '../docs.js';

const FEED_TTL = 6 * 3600e3;       // be gentle with free public APIs
const MIN_DATA = 8;                 // answers needed in a domain before we trust the accuracy
const HANDS_ON = new Set(['tools', 'automation', 'pam', 'iga', 'directory', 'cloudiam', 'siem']);
const LI = 'https://www.linkedin.com/jobs/';
const SEARCHES = ['IAM Engineer', 'Identity and Access Management', 'CISSP', 'Privileged Access Management', 'IAM Analyst', 'Identity Governance', 'Okta', 'SailPoint', 'CyberArk', 'Security Architect IAM', 'Agentic AI security', 'Agent Identity Management', 'Non-human identity', 'AI agent governance', 'SiteMinder'];

// Java feed precision: a real Java-stack signal AND an engineering-type title (descriptions often mention Java in passing).
const JAVA_SIGNAL = /\b(java|spring boot|spring|j2ee|jakarta|jvm|kotlin|hibernate)\b/i, ENG_TITLE = /\b(developer|engineer|architect|programmer|software|full[- ]?stack|tech(nical)? lead|swe|sde)\b/i;
const acceptJava = (x) => ENG_TITLE.test(x.title) && JAVA_SIGNAL.test(`${x.title} ${(x.tags || []).join(' ')} ${x.text.slice(0, 2000)}`) && !/\b(ruby|rails|php|\.net|golang|ios|android)\b/i.test(x.title);
const PROFILES = {
  iam:  { id: 'iam',  label: '🔐 IAM / CISSP', skills: SKILLS, terms: JOB_TERMS, accept: (x) => JOB_TERMS.test(`${x.title} ${(x.tags || []).join(' ')} ${x.text.slice(0, 1500)}`), searches: SEARCHES, remotive: ['identity', 'security'], hasCert: true, senior: false, exp: '', defaultTitle: 'Identity and Access Management professional',
    intro: 'Find IAM / CISSP roles, see what to focus on from the job description, and prep for interviews skill by skill.', qPlaceholder: 'Search questions (e.g. SAML, Kerberos)…' },
  java: { id: 'java', label: '☕ Java Full Stack (Sr)', skills: JAVA_SKILLS, terms: JAVA_TERMS, accept: acceptJava, searches: JAVA_SEARCHES, remotive: ['java', 'full stack'], hasCert: false, senior: true, exp: '4', defaultTitle: 'Senior Java Full Stack Engineer',
    intro: 'Find senior Java full-stack roles, see which skills each job stresses, rate yourself, and prep for interviews skill by skill.', qPlaceholder: 'Search questions (e.g. Kafka, Spring, N+1)…' },
};
const P = () => PROFILES[ui.profile] || PROFILES.iam;
const ui = { profile: store.get('jobProfile', 'iam'), seniorOnly: store.get('seniorOnly', true), tab: 'find', location: '', recency: 'r604800', text: store.get('jobDraft', ''), jobRef: store.get('jobRef', ''), title: '', resume: store.get('resume', '') };

export async function renderJobs(root, nav) {
  const body = h('div'); const tabs = h('div', { class: 'seg', role: 'tablist' });
  const defs = [['find', 'Find jobs'], ['analyze', 'Analyze a job'], ['resume', 'Resume match'], ['prep', 'Interview prep'], ['tracker', 'Tracker']];
  const draw = () => {
    tabs.replaceChildren(...defs.map(([k, l]) => h('button', { class: 'seg-btn' + (ui.tab === k ? ' on' : ''), role: 'tab', 'aria-selected': ui.tab === k, type: 'button', onclick: () => { ui.tab = k; draw(); } }, l)));
    ({ find: drawFind, analyze: drawAnalyze, resume: drawResume, prep: drawPrep, tracker: (r) => renderTracker(r) })[ui.tab](body, { nav, go: (t) => { ui.tab = t; draw(); window.scrollTo({ top: 0 }); } });
  };
  const profs = h('div', { class: 'seg profiles', role: 'tablist', 'aria-label': 'Job profile' });
  const intro = h('p', { class: 'muted' });
  const drawProfiles = () => {
    profs.replaceChildren(...Object.values(PROFILES).map(pr => h('button', { class: 'seg-btn' + (ui.profile === pr.id ? ' on' : ''), role: 'tab', 'aria-selected': ui.profile === pr.id, type: 'button',
      onclick: () => { if (ui.profile === pr.id) return; ui.profile = pr.id; store.set('jobProfile', pr.id); ui.text = ''; ui.title = ''; store.set('jobDraft', ''); drawProfiles(); draw(); } }, pr.label)));
    intro.textContent = P().intro;
  };
  root.replaceChildren(h('h1', {}, 'Jobs'), profs, intro, tabs, body);
  drawProfiles(); draw();
}

// ───────────────────────── Find jobs ─────────────────────────
const liSearch = (kw, loc, remote) => `${LI}search/?keywords=${encodeURIComponent(kw)}${loc ? '&location=' + encodeURIComponent(loc) : ''}${remote ? '&f_WT=2' : ''}${ui.recency ? '&f_TPR=' + ui.recency : ''}${P().exp ? '&f_E=' + P().exp : ''}&sortBy=DD`;

// Location classification: USA (Dallas–Fort Worth first, then remote/US-eligible, then by state) vs Others (by country/region).
const STATES = { AL: 'Alabama', AK: 'Alaska', AZ: 'Arizona', AR: 'Arkansas', CA: 'California', CO: 'Colorado', CT: 'Connecticut', DC: 'Washington, D.C.', FL: 'Florida', GA: 'Georgia', HI: 'Hawaii', ID: 'Idaho', IL: 'Illinois', IN: 'Indiana', IA: 'Iowa', KS: 'Kansas', KY: 'Kentucky', LA: 'Louisiana', ME: 'Maine', MD: 'Maryland', MA: 'Massachusetts', MI: 'Michigan', MN: 'Minnesota', MS: 'Mississippi', MO: 'Missouri', MT: 'Montana', NE: 'Nebraska', NV: 'Nevada', NH: 'New Hampshire', NJ: 'New Jersey', NM: 'New Mexico', NY: 'New York', NC: 'North Carolina', ND: 'North Dakota', OH: 'Ohio', OK: 'Oklahoma', OR: 'Oregon', PA: 'Pennsylvania', RI: 'Rhode Island', SC: 'South Carolina', SD: 'South Dakota', TN: 'Tennessee', TX: 'Texas', UT: 'Utah', VT: 'Vermont', VA: 'Virginia', WA: 'Washington', WV: 'West Virginia', WI: 'Wisconsin', WY: 'Wyoming' };
const STATE_NAMES = Object.entries(STATES).filter(([k]) => k !== 'DC').map(([k, v]) => [new RegExp('\\b' + v + '\\b', 'i'), v]);
const DFW = /\b(dallas|fort worth|ft\.? worth|plano|irving|frisco|richardson|addison|mckinney|southlake|coppell|carrollton|lewisville|grand prairie|dfw)\b|\b(arlington|allen|garland|denton),?\s*(tx|texas)\b/i;
const NON_US = /\b(germany|deutschland|france|uk|united kingdom|england|ireland|canada|india|netherlands|nederland|switzerland|schweiz|austria|österreich|spain|italy|poland|portugal|sweden|norway|denmark|finland|belgium|australia|brazil|mexico|singapore|emea|europe|apac|asia|latam|israel|nigeria|philippines|ukraine|romania|bulgaria|turkey|japan|china)\b/i;
export function classifyLocation(loc) {
  const s = (loc || '').trim();
  if (DFW.test(s)) return { region: 'usa', area: 'Dallas–Fort Worth' };
  const abbr = s.match(/,\s*([A-Z]{2})(?:\s*,?\s*(?:USA|US|United States))?\s*$/);
  if (/\b(usa|u\.s\.a?\.?|united states|us only|us-only|us based)\b/i.test(s) || (abbr && abbr[1] !== 'DE' && STATES[abbr[1]] && !NON_US.test(s))) {
    const st = abbr && STATES[abbr[1]] ? STATES[abbr[1]] : (STATE_NAMES.find(([re]) => re.test(s)) || [])[1];
    if (st === 'Texas') return { region: 'usa', area: 'Texas (other cities)' };
    return { region: 'usa', area: st || (/remote|anywhere|usa|united states/i.test(s) ? 'Remote / nationwide (USA)' : 'USA (location not specified)') };
  }
  if (/^\s*(remote|worldwide|anywhere|global)\s*$/i.test(s) || /\b(worldwide|anywhere|americas|north america)\b/i.test(s)) return { region: 'usa', area: 'Remote — US-eligible (Worldwide / Americas)' };
  const named = !NON_US.test(s) && STATE_NAMES.find(([re]) => re.test(s));
  if (named) return named[1] === 'Texas' ? { region: 'usa', area: 'Texas (other cities)' } : { region: 'usa', area: named[1] };
  const parts = s.split(',').map(x => x.trim()).filter(Boolean);
  return { region: 'other', area: !parts.length ? 'Location not specified' : parts.length === 1 && !NON_US.test(s) ? 'Other (city only)' : parts.at(-1) };
}
const REMOTE_RE = /\b(remote|worldwide|anywhere|work from home|wfh|home[- ]?office|telecommut\w*|distributed|werken op afstand|télétravail|teletrabajo)\b/i;
export const isRemote = (x) => !!(x.remote || x.source === 'Remotive' || REMOTE_RE.test(`${x.location || ''} ${x.title || ''}`));
// One of: USA (on-site/hybrid, Dallas first) · Remote (by eligibility) · Others (by country).
export function classifyJob(x) {
  if (isRemote(x)) {
    const s = (x.location || '').replace(REMOTE_RE, ' ').replace(/[()]/g, ' ').replace(/\s+/g, ' ').trim();      // location with the word "remote" removed
    const c = classifyLocation(s), explicitUs = /\b(usa|u\.s\.a?|united states|us only|us-only)\b/i.test(s) || (c.region === 'usa' && !c.area.startsWith('Remote —') && s.length > 0);
    if (/\b(worldwide|anywhere|global|americas|north america)\b/i.test(x.location || '') && !/\b(usa|united states)\b/i.test(s)) return { region: 'remote', area: 'Remote — Worldwide / Americas' };
    if (explicitUs) return { region: 'remote', area: 'Remote — USA' };
    if (!s) return { region: 'remote', area: /^\s*(remote|anywhere|worldwide|global)?\s*$/i.test(x.location || '') ? 'Remote — Worldwide / Americas' : 'Remote — region not specified' };
    const tail = s.split(',').pop().trim();
    return { region: 'remote', area: 'Remote — ' + (NON_US.test(tail) ? tail : 'region not specified') };
  }
  const c = classifyLocation(x.location);
  return c.region === 'usa' ? c : { region: 'other', area: c.area };
}
export function groupJobs(items) {
  const usa = new Map(), remote = new Map(), other = new Map();
  items.forEach(j => { const c = classifyJob(j); const m = c.region === 'usa' ? usa : c.region === 'remote' ? remote : other; (m.get(c.area) || m.set(c.area, []).get(c.area)).push(j); });
  const pri = (k) => (k === 'Dallas–Fort Worth' ? 0 : k === 'Texas (other cities)' ? 1 : 2);
  const rpri = (k) => (k === 'Remote — USA' ? 0 : k === 'Remote — Worldwide / Americas' ? 1 : 2);
  const sorted = (m, f) => [...m.entries()].sort((a, b) => (f ? f(a[0]) - f(b[0]) : 0) || b[1].length - a[1].length || a[0].localeCompare(b[0]));
  const n = (m) => [...m.values()].flat().length;
  return { usa: sorted(usa, pri), remote: sorted(remote, rpri), other: sorted(other), usaN: n(usa), remoteN: n(remote), otherN: n(other) };
}

function drawFind(root, ctx) {
  const links = h('div');
  const row = (label, loc, kws, remote) => h('div', { class: 'lirow' }, h('strong', {}, label), h('div', { class: 'searches' }, kws.map(k => h('a', { class: 'btn sm', href: liSearch(k, loc, remote), target: '_blank', rel: 'noopener noreferrer' }, k + ' ↗'))));
  const paintLinks = () => links.replaceChildren(
    row('📍 Dallas–Fort Worth, TX', 'Dallas-Fort Worth, Texas, United States', P().searches),
    row('🇺🇸 United States', 'United States', P().searches.slice(0, 6)),
    row('🏠 Remote — United States', 'United States', P().searches.slice(0, 6), true),
    row('🏠 Remote — anywhere', '', P().searches.slice(0, 6), true),
    row('🌍 Others' + (ui.location ? ' — ' + ui.location : ' (type a location above)'), ui.location || '', ui.location ? P().searches.slice(0, 6) : []));
  const feed = h('div', { id: 'feed' });

  const loc = h('input', { type: 'search', placeholder: 'Other location (e.g. London, Toronto, Remote EMEA)', value: ui.location, 'aria-label': 'Other location', oninput: e => { ui.location = e.target.value.trim(); paintLinks(); } });
  const rec = h('select', { 'aria-label': 'Posted within', onchange: e => { ui.recency = e.target.value; paintLinks(); } },
    [['r86400', 'Past 24 hours'], ['r604800', 'Past week'], ['r2592000', 'Past month'], ['', 'Any time']].map(([v, l]) => h('option', { value: v, selected: ui.recency === v }, l)));
  paintLinks();

  root.replaceChildren(
    h('section', { class: 'card' },
      h('h2', {}, 'Search LinkedIn (newest first)'),
      h('p', { class: 'muted' }, 'LinkedIn doesn’t allow other sites to pull its listings, so these buttons open LinkedIn with a ready-made search sorted by most recent. Log in there for full results.'),
      h('div', { class: 'toolbar' }, loc, rec), links),
    h('section', { class: 'card' },
      h('div', { class: 'row between' }, h('h2', {}, 'Live ' + (P().id === 'java' ? 'Java full-stack' : 'IAM / CISSP') + ' listings'), h('button', { class: 'btn sm', type: 'button', id: 'refresh' }, '↻ Refresh')),
      h('p', { class: 'muted' }, 'Pulled in your browser from open job feeds (Remotive and Arbeitnow), filtered for ' + (P().id === 'java' ? 'Java / Spring / full-stack' : 'IAM / identity / CISSP / PAM') + ' terms and grouped by location. Cached for 6 hours.'),
      P().senior ? h('label', { class: 'check inline' }, h('input', { type: 'checkbox', checked: ui.seniorOnly, onchange: e => { ui.seniorOnly = e.target.checked; store.set('seniorOnly', ui.seniorOnly); load(false); } }), ' Senior / Lead / Staff / Principal / Architect roles only') : null,
      feed));
  const btn = root.querySelector('#refresh');
  const load = async (force) => {
    feed.replaceChildren(h('p', { class: 'muted' }, 'Loading latest jobs…'));
    const got = await getFeed(force), errors = got.errors, t = got.t; let items = got.items;
    if (P().senior && ui.seniorOnly) { const n = items.length; items = items.filter(x => SENIOR_RE.test(x.title)); if (!items.length && n) { feed.replaceChildren(h('p', { class: 'muted' }, `${n} matching listings found, but none have a senior-level title. Untick the filter above to see them, or use the LinkedIn buttons.`)); return; } }
    if (!items.length) { feed.replaceChildren(h('p', { class: 'muted' }, errors.length ? 'Couldn’t reach the job feeds (' + errors.join('; ') + '). Your network may block them — use the LinkedIn buttons above, or paste a description in “Analyze a job”.' : 'No matching IAM/CISSP listings right now. Try again later or use the LinkedIn searches above.')); return; }
    const g = groupJobs(items.slice(0, 120));
    const sect = (icon, title, n, groups, emptyMsg) => h('details', { class: 'region', open: true }, h('summary', {}, h('strong', {}, `${icon} ${title}`), ' ', h('span', { class: 'muted' }, `(${n})`)),
      groups.length ? groups.map(([area, js]) => h('details', { class: 'area', open: area === 'Dallas–Fort Worth' || area === 'Remote — USA' || groups.length <= 4 }, h('summary', {}, area, ' ', h('span', { class: 'muted' }, `(${js.length})`)), js.map(x => jobCard(x, ctx)))) : h('p', { class: 'muted' }, emptyMsg));
    const dallas = g.usa.find(([a]) => a === 'Dallas–Fort Worth');
    feed.replaceChildren(h('p', { class: 'muted' }, `${items.length} matches · updated ${new Date(t).toLocaleString()}`),
      sect('🇺🇸', 'USA (on-site / hybrid)', g.usaN, dallas ? g.usa : [['Dallas–Fort Worth', []], ...g.usa], 'No on-site US listings in today’s feeds — use the LinkedIn “United States” row above.'),
      sect('🏠', 'Remote', g.remoteN, g.remote, 'No remote listings right now — use the LinkedIn “Remote” rows above.'),
      sect('🌍', 'Others (on-site outside the USA)', g.otherN, g.other, 'No listings outside the USA right now.'));
    feed.querySelectorAll('details.area').forEach(d => { if (!d.querySelector('.job')) d.querySelector('summary').after(h('p', { class: 'muted' }, 'No listings in today’s feeds — try the “Dallas–Fort Worth” LinkedIn row above.')); });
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
      h('button', { class: 'btn sm', type: 'button', onclick: () => addJob({ title: j.title, company: j.company, location: j.location, url: j.url, profile: ui.profile }) }, '＋ Track'),
      j.url.startsWith('https://') && h('a', { class: 'btn sm', href: j.url, target: '_blank', rel: 'noopener noreferrer' }, 'Open ↗')));
}

const plain = (html) => {
  let t = new DOMParser().parseFromString(html || '', 'text/html').body.textContent || '';
  if (/<\/?[a-z][^>]*>/i.test(t)) t = new DOMParser().parseFromString(t, 'text/html').body.textContent || t; // double-escaped feeds
  return t.replace(/\s+/g, ' ').trim();
};
async function getFeed(force) {
  const KEY = ui.profile === 'iam' ? 'jobsFeed' : 'jobsFeed_' + ui.profile, pr = P();
  const c = store.get(KEY, null);
  if (!force && c && Date.now() - c.t < FEED_TTL) return { ...c, errors: [] };
  if (force && c && Date.now() - c.t < 3600e3) return { ...c, errors: [] }; // at most hourly
  const opt = { signal: AbortSignal.timeout(15000) }, errors = [], items = [];
  const jobs = await Promise.allSettled([
    ...pr.remotive.map(q => fetch('https://remotive.com/api/remote-jobs?search=' + encodeURIComponent(q), opt).then(r => r.json())),
    fetch('https://www.arbeitnow.com/api/job-board-api', opt).then(r => r.json()),
  ]);
  jobs.forEach((r, i) => {
    if (r.status !== 'fulfilled') { errors.push(i < pr.remotive.length ? 'Remotive' : 'Arbeitnow'); return; }
    if (i < pr.remotive.length) (r.value.jobs || []).forEach(j => items.push({ id: 'r' + j.id, title: j.title, company: j.company_name, location: j.candidate_required_location || 'Remote', date: j.publication_date, url: j.url, tags: j.tags, source: 'Remotive', remote: true, text: plain(j.description) }));
    else (r.value.data || []).forEach(j => items.push({ id: 'a' + j.slug, title: j.title, company: j.company_name, location: j.location, date: j.created_at ? j.created_at * 1000 : null, url: j.url, tags: j.tags, source: 'Arbeitnow', remote: !!j.remote, text: plain(j.description) }));
  });
  const seen = new Set();
  const out = items.filter(j => !seen.has(j.id) && seen.add(j.id) && pr.accept(j))
    .sort((a, b) => new Date(b.date) - new Date(a.date)).map(j => ({ ...j, text: j.text.slice(0, 8000) }));
  if (out.length) store.set(KEY, { t: Date.now(), items: out });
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
      h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => run() }, (P().id === 'java' ? 'Analyze this job' : 'Analyze against my results')),
        h('button', { class: 'btn', type: 'button', onclick: () => {
          const title = prompt('Job title to save:', ui.title || ''); if (!title) return; const company = prompt('Company (optional):', '') || '';
          addJob({ title, company, url: ui.jobRef ? `${LI}view/${ui.jobRef}/` : '', profile: ui.profile, notes: ui.text.slice(0, 0) }); } }, '＋ Save to tracker'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { ta.value = ''; ui.text = ''; store.set('jobDraft', ''); result.replaceChildren(); } }, 'Clear'))),
    result);

  async function run() {
    const text = ta.value.trim();
    if (text.length < 80) { toast('Paste a longer job description first'); return; }
    if (P().id === 'java') return runJava(text);
    result.replaceChildren(h('p', { class: 'muted' }, 'Analyzing…'));
    const all = await getQuestions(), stats = store.qstats();
    const detected = analyzeText(text, P().skills);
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
  function runJava(text) {
    const detected = analyzeText(text, JAVA_SKILLS);
    if (!detected.length) { result.replaceChildren(h('div', { class: 'card' }, h('p', {}, 'No known Java / full-stack skills detected. Make sure you pasted the full description.'))); return; }
    const ratings = store.get('selfRatings', {});
    const years = [...text.matchAll(/(\d{1,2})\s*\+?\s*(?:-\s*\d+\s*)?years?/gi)].map(m => +m[1]).filter(n => n > 0 && n < 25);
    const lead = detected.find(d => d.skill.id === 'leadership'), maxN = Math.max(...detected.map(d => d.count));
    const focusBox = h('div'), LBL = ['Not rated', 'Beginner', 'Basic', 'Comfortable', 'Strong', 'Expert'];
    const paintFocus = () => {
      const r = store.get('selfRatings', {});
      const rows = detected.map(d => { const v = +r[d.skill.id] || 0; return { d, v, score: d.count * (0.25 + (v ? (5 - v) / 4 : .6)) }; }).filter(x => x.v === 0 || x.v <= 3).sort((a, b) => b.score - a.score).slice(0, 6);
      focusBox.replaceChildren(rows.length ? h('ol', { class: 'focus' }, rows.map(x => h('li', {}, h('strong', {}, x.d.skill.name), ' — ', h('span', { class: 'muted' }, x.v ? `you rated yourself ${x.v}/5 (${LBL[x.v]}); the JD mentions it ${x.d.count}×` : `not rated yet; the JD mentions it ${x.d.count}×`),
        h('div', { class: 'muted' }, 'Terms: ' + x.d.terms.join(', ')),
        h('button', { class: 'btn sm primary', type: 'button', onclick: () => { const el = result.querySelector(`details.skillq[data-skill="${x.d.skill.id}"]`); if (el) { el.open = true; el.scrollIntoView({ behavior: 'smooth', block: 'center' }); } } }, 'Review interview questions'))))
        : h('p', {}, '✅ You rated yourself 4+ on every skill this role stresses. Sharpen with system-design practice and the interview questions below.'));
    };
    result.replaceChildren(
      h('section', { class: 'card' }, h('h2', {}, ui.title ? 'Analysis · ' + ui.title : 'Analysis'),
        h('p', { class: 'muted' }, [years.length ? `Experience asked: ${Math.max(...years)}+ years. ` : '', `${detected.length} skill areas detected.`, lead ? ` Senior-level expectations: ${lead.terms.slice(0, 6).join(', ')}.` : ''].join('')),
        h('div', { class: 'tags' }, detected.map(d => h('span', { class: 'chip skill', title: d.terms.join(', ') }, `${d.skill.name.split(' (')[0]} ×${d.count}`)))),
      h('section', { class: 'card' }, h('h2', {}, '🎯 Where to focus (from your self-ratings)'), h('p', { class: 'muted' }, 'Rate yourself honestly below — the focus list updates instantly. Anything under 4/5 that the job stresses is ranked by how often it appears.'), focusBox),
      h('section', { class: 'card' }, h('h2', {}, 'Rate yourself on what this job asks for'),
        detected.map(d => h('div', { class: 'drow rate' }, h('span', { class: 'dname' }, d.skill.name + ' · JD weight ' + pct(d.count, maxN) + '%'),
          h('select', { 'aria-label': 'Your level in ' + d.skill.name, onchange: e => { const r = store.get('selfRatings', {}); if (e.target.value) r[d.skill.id] = +e.target.value; else delete r[d.skill.id]; store.set('selfRatings', r); paintFocus(); } },
            LBL.map((l, i) => h('option', { value: i || '', selected: (+ratings[d.skill.id] || 0) === i }, i ? `${i} · ${l}` : l))), h('span', { class: 'dpct' }, d.terms.slice(0, 3).join(', '))))),
      h('section', { class: 'card' }, h('h2', {}, '💬 Likely interview questions for this role'), detected.slice(0, 8).map(d => skillQs(d.skill))));
    paintFocus(); result.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  if (ui.text.trim().length >= 80 && ui.title) run();
}

// ───────────────────────── Interview prep ─────────────────────────
function skillQs(skill) {
  return h('details', { class: 'skillq', dataset: { skill: skill.id } },
    h('summary', {}, h('strong', {}, skill.name), ' ', h('span', { class: 'muted' }, skill.qs.length + ' questions')),
    skill.qs.map((x, i) => h('details', { class: 'qa' }, h('summary', {}, `${i + 1}. ${x.q}`), h('p', { class: 'explain' }, h('strong', {}, 'Key points: '), x.a))));
}
function drawPrep(root) {
  let group = 'all', q = '';
  const list = h('div');
  const SK = P().skills, groups = ['all', ...new Set(SK.map(s => s.group))];
  const sel = h('select', { 'aria-label': 'Skill group', onchange: e => { group = e.target.value; paint(); } }, groups.map(g => h('option', { value: g }, g === 'all' ? 'All skill areas' : g)));
  const search = h('input', { type: 'search', placeholder: P().qPlaceholder, 'aria-label': 'Search questions', oninput: e => { q = e.target.value.trim().toLowerCase(); paint(); } });
  const random = h('button', { class: 'btn', type: 'button', onclick: () => {
    const all = SK.flatMap(s => s.qs.map(x => ({ s, x }))).filter(o => group === 'all' || o.s.group === group); const o = shuffle(all)[0];
    random.replaceChildren('🎲 Another'); card.replaceChildren(h('div', { class: 'card' }, h('span', { class: 'chip' }, o.s.name.split(' (')[0]), h('p', { class: 'qtext' }, o.x.q), h('details', {}, h('summary', {}, 'Reveal key points'), h('p', { class: 'explain' }, o.x.a)))); } }, '🎲 Ask me a random question');
  const card = h('div');
  function paint() {
    const items = SK.filter(s => (group === 'all' || s.group === group) && (!q || s.name.toLowerCase().includes(q) || s.qs.some(x => (x.q + x.a).toLowerCase().includes(q))));
    list.replaceChildren(...(items.length ? items.map(s => skillQs(s)) : [h('p', { class: 'muted' }, 'No matches.')]));
    if (q) list.querySelectorAll('details.skillq').forEach(d => d.open = true);
  }
  root.replaceChildren(h('p', { class: 'muted' }, `${SK.reduce((n, s) => n + s.qs.length, 0)} questions across ${SK.length} skill areas. Answer out loud first, then reveal the key points.`),
    h('div', { class: 'toolbar' }, search, sel), h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: () => renderMockInterview(root, { skills: SK, profile: ui.profile, detectedIds: ui.text.trim().length >= 80 ? analyzeText(ui.text, SK).map(d => d.skill.id) : [], onExit: () => drawPrep(root) }) }, '🎤 Timed mock interview'), random), card, list);
  paint();
}

// ───────────────────────── Resume match & ATS keyword builder ─────────────────────────
const esc = (s) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// Text-based PDF: render clean HTML in a hidden frame and open the print dialog ("Save as PDF").
function printPdf(text, title) {
  const body = toBlocks(text).map(b => b.t === 'name' ? `<h1>${esc(b.text)}</h1>` : b.t === 'h' ? `<h2>${esc(b.text)}</h2>` : b.t === 'li' ? `<ul><li>${esc(b.text)}</li></ul>` : `<p>${esc(b.text)}</p>`).join('').replace(/<\/ul><ul>/g, '');
  const f = h('iframe', { style: { position: 'fixed', width: 0, height: 0, border: 0 }, 'aria-hidden': 'true' });
  f.srcdoc = `<!doctype html><meta charset="utf-8"><title>${esc(title)}</title><style>@page{margin:14mm}body{font:11pt/1.35 Calibri,Arial,sans-serif;color:#000}h1{font-size:20pt;margin:0 0 4px}h2{font-size:12.5pt;text-transform:uppercase;border-bottom:1px solid #777;margin:14px 0 4px;padding-bottom:2px}p{margin:2px 0}ul{margin:2px 0 2px 18px;padding:0}li{margin:1px 0}</style>${body}`;
  f.onload = () => { f.contentWindow.focus(); f.contentWindow.print(); setTimeout(() => f.remove(), 60000); };
  document.body.append(f);
}
const short = (s) => s.name.split(' (')[0];
const download = (blob, name) => { const u = URL.createObjectURL(blob); const a = h('a', { href: u, download: name }); document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };

function drawResume(root, ctx) {
  const out = h('div');
  const jdIn = h('textarea', { rows: 6, placeholder: 'Paste the job description (shared with the “Analyze a job” tab)…', 'aria-label': 'Job description', oninput: e => { ui.text = e.target.value; store.set('jobDraft', ui.text); } }, ui.text);
  const rsIn = h('textarea', { rows: 12, placeholder: 'Paste your resume text here, or upload a file…', 'aria-label': 'Resume text', oninput: e => { ui.resume = e.target.value; store.set('resume', ui.resume); } }, ui.resume);
  const fileMsg = h('p', { class: 'muted', role: 'status' }, 'Upload .docx, .odt, .txt or .md. For a PDF, copy its text and paste it above.');
  const file = h('input', { type: 'file', accept: '.txt,.md,.docx,.odt,text/plain', hidden: true, onchange: async e => {
    const f = e.target.files[0]; if (!f) return;
    try { rsIn.value = ui.resume = await readDocument(f); store.set('resume', ui.resume); fileMsg.textContent = `Loaded ${f.name} (${ui.resume.length.toLocaleString()} characters). Check the text looks right.`; }
    catch (err) { fileMsg.textContent = err.message; } e.target.value = ''; } });

  root.replaceChildren(
    h('section', { class: 'card' }, h('h2', {}, '1 · Job description'), jdIn,
      h('h2', { style: { marginTop: '14px' } }, '2 · Your resume'), rsIn,
      h('div', { class: 'row' }, h('button', { class: 'btn', type: 'button', onclick: () => file.click() }, '📄 Upload resume'), file,
        h('button', { class: 'btn primary', type: 'button', onclick: () => analyze() }, 'Check match & skill gaps'),
        h('button', { class: 'btn ghost', type: 'button', onclick: () => { rsIn.value = ui.resume = ''; store.set('resume', ''); out.replaceChildren(); } }, 'Clear resume')),
      fileMsg, h('p', { class: 'muted' }, '🔒 Your resume never leaves this browser — it’s processed locally and saved only in this browser’s storage.')),
    versionsCard(rsIn, () => ui.resume, (t) => { rsIn.value = ui.resume = t; store.set('resume', t); }),
    out);

  function analyze() {
    if (ui.text.trim().length < 80) { toast('Paste the job description first'); return; }
    if (ui.resume.trim().length < 80) { toast('Paste or upload your resume first'); return; }
    const g = gapAnalysis(ui.text, ui.resume, P().skills);
    if (!g.skills.length) { out.replaceChildren(h('div', { class: 'card' }, h('p', {}, 'No known security skills detected in the job description.'))); return; }
    const verdict = g.score >= 75 ? ['Strong match — likely to pass keyword screening.', 'good'] : g.score >= 50 ? ['Moderate match — add the missing keywords you genuinely have.', 'mid'] : ['Low match — at real risk of being filtered out by an ATS.', 'bad'];
    const picked = new Set(); const boxes = [];
    const chipSt = { covered: ['✔ Covered', 'good'], partial: ['◐ Partial', 'mid'], missing: ['✘ Missing', 'bad'] };

    const groups = g.skills.filter(s => s.terms.some(t => !t.in)).map(s => {
      const miss = s.terms.filter(t => !t.in).map(t => t.term);
      const cbs = miss.map(t => { const cb = h('input', { type: 'checkbox', onchange: () => { cb.checked ? picked.add(t) : picked.delete(t); } }); cb._t = t; boxes.push(cb); return h('label', { class: 'check inline' }, cb, ' ', t); });
      return h('div', { class: 'grp' }, h('div', { class: 'row between' }, h('strong', {}, short(s.skill)),
        h('button', { class: 'btn sm ghost', type: 'button', onclick: () => cbs.forEach(l => { const c = l.firstChild; c.checked = true; picked.add(c._t); }) }, 'I have all of these')),
        s.synonym ? h('p', { class: 'muted' }, 'You mention this area with different wording — add the exact phrase below so keyword scanners catch it.') : null,
        h('div', { class: 'checks tight' }, cbs));
    });
    const certIn = (v) => h('label', { class: 'check inline' }, h('input', { type: 'radio', name: 'cert', value: v, checked: v === 'none' }), ' ', { none: 'Don’t add', have: 'I hold the CISSP', pursuing: 'I’m pursuing it (exam planned)' }[v]);
    const titleIn = h('input', { type: 'search', placeholder: P().id === 'java' ? 'Target title, e.g. Senior Java Full Stack Engineer' : 'Target title, e.g. IAM Engineer', value: ui.title || '', 'aria-label': 'Target job title' });
    const sumCb = h('input', { type: 'checkbox' });
    const result = h('div');

    out.replaceChildren(
      h('section', { class: 'card' }, h('h2', {}, 'ATS keyword match'),
        h('div', { class: 'row' }, h('div', { class: 'ring', style: { '--p': g.score } }, h('span', {}, g.score + '%')), h('div', {}, h('strong', {}, verdict[0]), h('p', { class: 'muted' }, `Exact JD phrasing found: ${g.exact}% of keywords. ATS products differ — treat this as an estimate, not a guarantee.`))),
        bar(g.score, verdict[1])),
      h('section', { class: 'card' }, h('h2', {}, 'Skill gap by area'),
        g.skills.map(s => h('div', { class: 'gaprow' }, h('span', { class: 'chip', style: { '--hue': { covered: 140, partial: 40, missing: 5 }[s.status] } }, chipSt[s.status][0]),
          h('strong', {}, short(s.skill)), h('span', { class: 'muted' }, ' ' + s.terms.map(t => (t.in ? '✔ ' : '✘ ') + t.term).join('  '))))),
      groups.length ? h('section', { class: 'card' }, h('h2', {}, 'Add the skills you genuinely have'),
        h('p', { class: 'warn' }, '⚠ Only tick skills you have real experience with and could discuss in an interview. Padding a resume with skills you don’t have fails at the screening call (and can get offers rescinded). The tool adds plain, visible text only — no hidden or white text.'),
        groups, P().hasCert ? h('div', {}, h('h2', { style: { marginTop: '16px' } }, 'CISSP'), h('div', { class: 'checks tight' }, ['none', 'have', 'pursuing'].map(certIn))) : null,
        h('div', { class: 'toolbar', style: { marginTop: '12px' } }, titleIn, h('label', { class: 'check inline' }, sumCb, ' Add a keyword-rich summary (if you have none)')),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: build }, 'Build updated resume'))) : h('section', { class: 'card' }, h('p', {}, '✅ Your resume already contains every keyword from this job description.'),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', type: 'button', onclick: build }, 'Prepare export'))),
      result,
      h('section', { class: 'card' }, h('h2', {}, 'Getting past the bots'), h('ul', { class: 'facts' }, [
        'Mirror the job’s exact wording (e.g. “Identity and Access Management (IAM)”) — write both the full term and the acronym once.',
        'Use standard headings (Summary, Skills, Experience, Education, Certifications); avoid tables, text boxes, columns, headers/footers and images.',
        'Submit .docx (or a text-based PDF); put keywords in your Skills section and inside experience bullets with real results.',
        'Put the target job title near the top when it honestly matches your background.',
        'Tailor per job — the same resume rarely scores well everywhere.'].map(t => h('li', {}, t)))));

    function build() {
      const cert = P().hasCert ? (out.querySelector('input[name=cert]:checked') || { value: 'none' }).value : 'none';
      const groupsSel = g.skills.map(s => ({ label: short(s.skill), terms: s.terms.filter(t => picked.has(t.term)).map(t => t.term), skill: s.skill })).filter(x => x.terms.length);
      const covered = g.skills.flatMap(s => s.terms.filter(t => t.in).map(t => t.term));
      ui.title = titleIn.value.trim();
      const text = composeResume(ui.resume, { groups: groupsSel, cert, summary: sumCb.checked, title: ui.title || P().defaultTitle, summaryTerms: [...covered, ...groupsSel.flatMap(x => x.terms)] });
      const ta = h('textarea', { rows: 22, 'aria-label': 'Updated resume text', oninput: () => update() });
      ta.value = text;
      const scoreEl = h('strong', {});
      const update = () => { const s = gapAnalysis(ui.text, ta.value, P().skills).score; scoreEl.textContent = `${g.score}% → ${s}%`; };
      const nm = (ext) => `resume-${(ui.title || 'ats').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}.${ext}`;
      result.replaceChildren(h('section', { class: 'card' }, h('h2', {}, 'Updated resume (editable)'),
        h('p', { class: 'muted' }, 'Keyword match: ', scoreEl, '. Review and edit freely — the score updates as you type. Exports use clean, ATS-friendly formatting.'), ta,
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', type: 'button', onclick: () => download(buildDocx(ta.value), nm('docx')) }, '⬇ Word (.docx)'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => download(buildOdt(ta.value), nm('odt')) }, '⬇ OpenDocument (.odt)'),
          h('button', { class: 'btn primary', type: 'button', onclick: () => printPdf(ta.value, nm('pdf').replace(/\.pdf$/, '')) }, '⬇ PDF (print → Save as PDF)'),
          h('button', { class: 'btn', type: 'button', onclick: () => download(new Blob([buildMarkdown(ta.value)], { type: 'text/markdown' }), nm('md')) }, '⬇ Markdown'),
          h('button', { class: 'btn', type: 'button', onclick: () => download(new Blob([ta.value], { type: 'text/plain' }), nm('txt')) }, '⬇ Text'),
          h('button', { class: 'btn', type: 'button', onclick: () => saveVersion(ta.value, ui.title) }, '💾 Save version'),
          h('button', { class: 'btn ghost', type: 'button', onclick: () => { navigator.clipboard?.writeText(ta.value).then(() => toast('Copied')); } }, 'Copy')),
        groupsSel.length ? h('div', {}, h('h2', { style: { marginTop: '14px' } }, 'Back it up in your experience bullets'),
          h('p', { class: 'muted' }, 'Keywords carry more weight (and survive interviews) when they appear in accomplishments. Fill in the brackets with your real numbers and add under the relevant job:'),
          h('ul', { class: 'facts' }, groupsSel.map(x => h('li', {}, bulletStarter(x.skill, x.terms))))) : null));
      update(); result.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
    out.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
}

// Saved resume versions (per job / role), stored locally.
const VKEY = 'resumeVersions';
function saveVersion(text, title) {
  const name = prompt('Name this version (e.g. “Okta – Acme Corp”):', title || 'Tailored resume'); if (!name) return;
  const list = store.get(VKEY, []); list.unshift({ id: Date.now() + Math.random(), name: name.slice(0, 80), date: Date.now(), text }); store.set(VKEY, list.slice(0, 25));
  toast('Version saved'); document.dispatchEvent(new Event('cpl-versions'));
}
function versionsCard(rsIn, getText, setText) {
  const box = h('div'); const card = h('section', { class: 'card' }, h('div', { class: 'row between' }, h('h2', {}, 'Saved versions'),
    h('button', { class: 'btn sm', type: 'button', onclick: () => { if (getText().trim().length < 20) { toast('Nothing to save yet'); return; } saveVersion(getText(), ui.title); } }, '💾 Save current resume')), box);
  const paint = () => {
    const list = store.get(VKEY, []);
    box.replaceChildren(...(list.length ? list.map(v => h('div', { class: 'job' }, h('div', {}, h('strong', {}, v.name), h('div', { class: 'muted' }, new Date(v.date).toLocaleString() + ' · ' + v.text.length.toLocaleString() + ' chars')),
      h('div', { class: 'row' }, h('button', { class: 'btn sm', type: 'button', onclick: () => { setText(v.text); toast('Loaded into the resume box'); window.scrollTo({ top: 0, behavior: 'smooth' }); } }, 'Load'),
        h('button', { class: 'btn sm danger-ghost', type: 'button', onclick: () => { if (confirm('Delete “' + v.name + '”?')) { store.set(VKEY, store.get(VKEY, []).filter(x => x.id !== v.id)); paint(); } } }, 'Delete')))) : [h('p', { class: 'muted' }, 'Save tailored resumes per job so you can reuse them. Stored only in this browser — back up via Progress → Export.')]));
  };
  const on = () => card.isConnected ? paint() : document.removeEventListener('cpl-versions', on);
  document.addEventListener('cpl-versions', on); paint(); return card;
}
