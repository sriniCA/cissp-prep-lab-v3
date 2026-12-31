// Resume ↔ job-description keyword gap analysis and truthful keyword insertion.
import { analyzeText } from './skills.js';
import { isHeading } from './docs.js';

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
export const hasTerm = (text, term) => new RegExp('(?:^|[^a-z0-9])' + esc(term) + '(?=$|[^a-z0-9])', 'i').test(text);

// Compare a job description with a resume. Returns score + per-skill coverage + missing terms.
export function gapAnalysis(jd, resume, list) {
  const detected = analyzeText(jd, list), resumeSkills = new Set(analyzeText(resume, list).map(d => d.skill.id));
  let total = 0, found = 0;
  const skills = detected.map(d => {
    const terms = d.terms.map(t => ({ term: t, in: hasTerm(resume, t) }));
    const have = terms.filter(t => t.in).length; total += d.count; found += d.count * (terms.filter(t => t.in).length / terms.length) + (have === 0 && resumeSkills.has(d.skill.id) ? d.count * 0.5 : 0);
    return { skill: d.skill, count: d.count, terms, status: have === terms.length ? 'covered' : have === 0 && !resumeSkills.has(d.skill.id) ? 'missing' : 'partial', synonym: have === 0 && resumeSkills.has(d.skill.id) };
  });
  const cissp = { jd: /cissp/i.test(jd), resume: /cissp/i.test(resume) };
  const termsTotal = skills.reduce((n, s) => n + s.terms.length, 0), termsHave = skills.reduce((n, s) => n + s.terms.filter(t => t.in).length, 0);
  return { skills, cissp, score: total ? Math.round((found / total) * 100) : 0, exact: termsTotal ? Math.round((termsHave / termsTotal) * 100) : 0 };
}

const SKILLS_H = /^(core\s+|key\s+|technical\s+)?(skills|competencies)\s*:?$|^core\s+competencies\s*:?$/i;
const EXP_H = /^(work|professional|relevant)?\s*experience\s*:?$|^employment(\s+history)?\s*:?$|^work\s+history\s*:?$/i;
const CERT_H = /^(licenses?\s*(&|and)\s*)?certifications?(\s*(&|and)\s*training)?\s*:?$/i;
const SUM_H = /^(professional\s+summary|summary|profile|career\s+summary|objective)\s*:?$/i;

function sectionEnd(lines, start) { let i = start + 1; while (i < lines.length && !isHeading(lines[i])) i++; while (i > start + 1 && !lines[i - 1].trim()) i--; return i; }

// groups: [{label, terms[]}] — only terms the user confirmed they genuinely have.
export function composeResume(resume, { groups = [], cert = 'none', summary = false, title = '', summaryTerms = [] } = {}) {
  const lines = resume.replace(/\r/g, '').split('\n');
  const idx = re => lines.findIndex(l => re.test(l.trim()));
  const clean = groups.map(g => ({ label: g.label, terms: g.terms.filter(t => !hasTerm(resume, t)) })).filter(g => g.terms.length);
  const hasCissp = /cissp/i.test(resume);
  const certLabel = cert === 'have' ? 'CISSP' : cert === 'pursuing' ? 'CISSP (in progress)' : '';

  // Certification line
  let certInSkills = '';
  if (certLabel && !hasCissp) {
    const ci = idx(CERT_H);
    if (ci >= 0) { const e = sectionEnd(lines, ci), bullet = lines.slice(ci + 1, e).some(l => /^\s*[-•*–·]\s/.test(l)); lines.splice(e, 0, (bullet ? '- ' : '') + certLabel); }
    else certInSkills = certLabel;
  }
  const skillLines = clean.map(g => `${g.label}: ${g.terms.join(', ')}`); if (certInSkills) skillLines.push('Certifications: ' + certInSkills);

  // Skills section
  if (skillLines.length) {
    const si = idx(SKILLS_H);
    if (si >= 0) lines.splice(sectionEnd(lines, si), 0, ...skillLines);
    else { const ei = idx(EXP_H), at = ei >= 0 ? ei : lines.length; lines.splice(at, 0, 'CORE COMPETENCIES', ...skillLines, ''); }
  }
  // Summary
  if (summary && idx(SUM_H) < 0) {
    const terms = [...new Set([...summaryTerms])].slice(0, 7);
    if (terms.length) {
      const first = lines.findIndex((l, i) => i > 0 && isHeading(l)), at = first > 0 ? first : Math.min(lines.length, 2);
      lines.splice(at, 0, 'PROFESSIONAL SUMMARY', `${title || 'Security professional'} with hands-on experience in ${terms.slice(0, -1).join(', ')}${terms.length > 1 ? ' and ' : ''}${terms.at(-1)}${certLabel && !hasCissp ? '; ' + certLabel : ''}.`, '');
    }
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}

export const bulletStarter = (skill, terms) =>
  `Delivered ${skill.name.split(' (')[0].toLowerCase()} improvements using ${terms.slice(0, 3).join(', ')} — [scope: # users/apps/systems], resulting in [measurable outcome, e.g. −40% access-request time].`;
