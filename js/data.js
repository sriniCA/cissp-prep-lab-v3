export const DOMAINS = [
  { key: 'security_and_risk_management',      num: 'D1', short: 'Risk Mgmt',  label: 'Security and Risk Management',               weight: 16, hue: 232 },
  { key: 'asset_security',                    num: 'D2', short: 'Assets',     label: 'Asset Security',                             weight: 10, hue: 175 },
  { key: 'security_architecture_engineering', num: 'D3', short: 'Arch & Eng', label: 'Security Architecture and Engineering',      weight: 13, hue: 262 },
  { key: 'communication_network_security',    num: 'D4', short: 'Network',    label: 'Communication and Network Security',         weight: 13, hue: 200 },
  { key: 'identity_access_management',        num: 'D5', short: 'IAM',        label: 'Identity and Access Management',             weight: 13, hue: 295 },
  { key: 'security_assessment_testing',       num: 'D6', short: 'Assessment', label: 'Security Assessment and Testing',            weight: 12, hue: 40  },
  { key: 'security_operations',               num: 'D7', short: 'Ops',        label: 'Security Operations',                        weight: 13, hue: 15  },
  { key: 'software_development_security',     num: 'D8', short: 'Dev Sec',    label: 'Software Development Security',              weight: 10, hue: 140 },
];
export const domainByKey = Object.fromEntries(DOMAINS.map(d => [d.key, d]));

const cache = {};
async function load(name) {
  if (!cache[name]) {
    cache[name] = fetch(`data/${name}.json`).then(r => {
      if (!r.ok) throw new Error(`Failed to load ${name}.json (${r.status})`);
      return r.json();
    }).catch(e => { delete cache[name]; throw e; });
  }
  return cache[name];
}
export const getQuestions = () => load('questions');
export const getConcepts  = () => load('concepts');
export const getAcronyms  = () => load('acronyms');
