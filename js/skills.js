// Skill taxonomy: keywords found in job descriptions -> CISSP domains + interview questions.
// kw: case-insensitive terms (matched on word boundaries). dom: CISSP domain keys (see data.js).
const R = 'security_and_risk_management', A = 'asset_security', E = 'security_architecture_engineering',
  N = 'communication_network_security', I = 'identity_access_management', T = 'security_assessment_testing',
  O = 'security_operations', D = 'software_development_security';

export const SKILLS = [
  { id: 'lifecycle', name: 'Identity Lifecycle (Joiner/Mover/Leaver)', group: 'IAM', dom: [I, R],
    kw: ['joiner', 'mover', 'leaver', 'jml', 'lifecycle management', 'onboarding', 'offboarding', 'provisioning', 'deprovisioning', 'scim', 'identity lifecycle'],
    qs: [
      { q: 'Walk me through a joiner-mover-leaver process and where it commonly breaks.', a: 'HR system is the source of truth → triggers account creation with birthright access, role changes trigger access recalculation and removal of old entitlements (mover creep), termination triggers immediate disable then delete. Breaks: delayed HR feeds, orphaned/service accounts, manual tickets, privilege accumulation on transfers.' },
      { q: 'What is SCIM and why use it?', a: 'System for Cross-domain Identity Management: a standard REST/JSON protocol for automating user/group provisioning between an IdP and SaaS apps, reducing manual work and deprovisioning delays.' },
      { q: 'How do you handle orphaned and service accounts?', a: 'Reconcile accounts against authoritative HR data, require named owners, rotate/vault credentials, review periodically, and disable or delete accounts with no owner or activity.' } ] },
  { id: 'rbac', name: 'Access Control Models (RBAC / ABAC / least privilege)', group: 'IAM', dom: [I],
    kw: ['rbac', 'abac', 'role-based', 'role based access', 'attribute-based', 'least privilege', 'separation of duties', 'sod', 'entitlement', 'access control', 'role mining', 'mac', 'dac'],
    qs: [
      { q: 'Compare RBAC, ABAC, DAC and MAC.', a: 'DAC: owner decides. MAC: system enforces labels/clearances. RBAC: permissions via job roles. ABAC: policy decisions from attributes (user, resource, environment) — more granular and dynamic.' },
      { q: 'How would you design roles for 5,000 employees without role explosion?', a: 'Role mining from existing access, layered roles (birthright + business + application), role owners and governance, ABAC for exceptions, periodic recertification.' },
      { q: 'Explain separation of duties with an example.', a: 'No single person can complete a critical process alone, e.g., the person who creates a vendor cannot approve payment. Enforced via SoD rules in IGA and reviewed in access certifications.' } ] },
  { id: 'authn', name: 'Authentication & MFA', group: 'IAM', dom: [I],
    kw: ['mfa', 'multi-factor', 'multifactor', '2fa', 'authentication', 'passwordless', 'fido', 'fido2', 'webauthn', 'biometric', 'otp', 'adaptive authentication', 'conditional access', 'password policy'],
    qs: [
      { q: 'What are the authentication factors, and which MFA methods are phishing-resistant?', a: 'Something you know/have/are (plus location/behavior). FIDO2/WebAuthn passkeys and smart cards are phishing-resistant; SMS and push/OTP can be phished or fatigue-attacked.' },
      { q: 'How would you respond to MFA fatigue attacks?', a: 'Number matching, rate-limit prompts, alert on repeated denials, move to phishing-resistant factors, conditional access, and user education.' },
      { q: 'What is adaptive / risk-based authentication?', a: 'Authentication strength adjusts to context signals (device posture, location, impossible travel, behavior). Low risk = seamless; high risk = step-up MFA or block.' } ] },
  { id: 'federation', name: 'SSO & Federation (SAML / OIDC / OAuth)', group: 'IAM', dom: [I],
    kw: ['saml', 'oidc', 'openid connect', 'oauth', 'oauth2', 'oauth 2.0', 'sso', 'single sign-on', 'single sign on', 'federation', 'federated', 'idp', 'identity provider', 'jwt', 'ws-fed', 'openid'],
    qs: [
      { q: 'Explain the difference between SAML, OAuth 2.0 and OpenID Connect.', a: 'SAML: XML-based authentication assertions, mostly enterprise web SSO. OAuth 2.0: delegated authorization with access tokens. OIDC: authentication layer on OAuth 2.0 that adds an ID token (JWT).' },
      { q: 'Describe the SAML SP-initiated SSO flow.', a: 'User hits the SP → redirected to IdP with AuthnRequest → authenticates → IdP posts a signed assertion to the SP ACS URL → SP validates signature, audience, expiry and creates a session.' },
      { q: 'What OAuth flows would you use for SPA, server app and machine-to-machine, and why?', a: 'SPA/mobile: Authorization Code with PKCE. Server app: Authorization Code. M2M: Client Credentials. Avoid Implicit and ROPC flows.' },
      { q: 'What can go wrong with JWTs?', a: 'alg=none/algorithm confusion, weak signing keys, missing audience/issuer/expiry validation, long lifetimes, tokens in localStorage (XSS), no revocation strategy.' } ] },
  { id: 'pam', name: 'Privileged Access Management (PAM)', group: 'IAM', dom: [I, O],
    kw: ['pam', 'privileged access', 'privileged account', 'cyberark', 'beyondtrust', 'delinea', 'thycotic', 'secret server', 'password vault', 'vaulting', 'just-in-time', 'jit access', 'session recording', 'hashicorp vault', 'privileged identity'],
    qs: [
      { q: 'What does a mature PAM program include?', a: 'Discovery of privileged accounts, vaulting/rotation, just-in-time and just-enough access, session isolation and recording, MFA for admins, secrets management for apps, and monitoring/alerting.' },
      { q: 'How do you reduce standing privilege?', a: 'JIT elevation with approval/time limits, ephemeral credentials, separate admin accounts, tiered administration model, remove local admin rights.' },
      { q: 'How would you onboard service accounts and application secrets into PAM?', a: 'Discover and inventory, assign owners, rotate and vault with dependency mapping, replace hard-coded credentials using API/agent retrieval, test for outages before enforcing rotation.' } ] },
  { id: 'iga', name: 'Identity Governance & Access Reviews (IGA)', group: 'IAM', dom: [I, R, T],
    kw: ['iga', 'identity governance', 'sailpoint', 'saviynt', 'access review', 'access certification', 'recertification', 'attestation', 'user access review', 'uar', 'governance and administration', 'omada', 'access request'],
    qs: [
      { q: 'How do you run an effective access certification campaign?', a: 'Scope by risk, assign meaningful reviewers (managers + app owners), show business-readable entitlements, risk-highlight SoD/privileged items, auto-revoke on denial/timeout, report completion and evidence for auditors.' },
      { q: 'Reviewers rubber-stamp approvals. What do you do?', a: 'Reduce volume via risk-based/micro-certifications, add peer-group outlier analytics, require comments on high risk items, track approval rates and escalate non-compliance.' },
      { q: 'What does IGA add beyond a directory and SSO?', a: 'Governance: lifecycle automation, request/approval workflows, policy and SoD enforcement, certifications, audit evidence and role management.' } ] },
  { id: 'directory', name: 'Directory Services (AD / LDAP / Entra ID)', group: 'IAM', dom: [I, N],
    kw: ['active directory', 'ldap', 'entra', 'azure ad', 'azure active directory', 'kerberos', 'ntlm', 'group policy', 'gpo', 'domain controller', 'adfs', 'ad ds', 'ldaps'],
    qs: [
      { q: 'How does Kerberos authentication work, and what are common attacks?', a: 'Client gets a TGT from the KDC (AS exchange), then service tickets (TGS) for resources. Attacks: Kerberoasting, AS-REP roasting, pass-the-ticket, golden/silver tickets. Mitigate with strong service account passwords/gMSA, AES, monitoring and krbtgt rotation.' },
      { q: 'How would you secure an Active Directory environment?', a: 'Tiered admin model, restrict domain admin use, LAPS, disable NTLM/legacy protocols, patch DCs, monitor privileged groups and replication, ADCS hardening, backups and tested recovery.' },
      { q: 'LDAP vs LDAPS?', a: 'LDAP is cleartext on 389 (can use StartTLS); LDAPS wraps TLS on 636. Enforce signing/channel binding and avoid simple binds over cleartext.' } ] },
  { id: 'zerotrust', name: 'Zero Trust Architecture', group: 'Architecture', dom: [E, I, N],
    kw: ['zero trust', 'zero-trust', 'zta', 'microsegmentation', 'micro-segmentation', 'sase', 'ztna', 'continuous verification', 'device posture'],
    qs: [
      { q: 'What is Zero Trust and how do you start implementing it?', a: 'Never trust, always verify: authenticate and authorize every request based on identity, device and context, assume breach. Start with strong identity/MFA, device posture, asset inventory, segmentation of critical apps, and monitoring (NIST SP 800-207).' },
      { q: 'Where does identity fit in Zero Trust?', a: 'Identity is the new perimeter and policy decision input: authentication strength, least privilege, continuous evaluation, conditional access.' } ] },
  { id: 'cloudiam', name: 'Cloud Security & Cloud IAM', group: 'Cloud', dom: [E, I, O],
    kw: ['aws', 'azure', 'gcp', 'google cloud', 'cloud security', 'iam policy', 'cspm', 'cloud iam', 'multi-cloud', 'saas', 'iaas', 'paas', 'shared responsibility', 'cloudtrail', 'kubernetes', 'container security', 'cnapp', 'casb'],
    qs: [
      { q: 'Explain the shared responsibility model.', a: 'Provider secures the cloud (facilities, hypervisor, core services); customer secures what they put in it (identity, data, configuration, workloads). Split shifts with IaaS/PaaS/SaaS.' },
      { q: 'How do AWS IAM policies evaluate (identity vs resource policies, explicit deny, SCPs)?', a: 'Default deny; explicit deny always wins; access needs an allow in identity and/or resource policy and must not be blocked by SCPs/permission boundaries. Prefer roles with temporary credentials over long-lived keys.' },
      { q: 'Top cloud misconfigurations you would hunt for?', a: 'Public storage, over-permissive roles, unused access keys, missing MFA on root/admins, open security groups, disabled logging, unencrypted data.' } ] },
  { id: 'crypto', name: 'Cryptography & PKI', group: 'Architecture', dom: [E, A],
    kw: ['pki', 'cryptography', 'encryption', 'certificate', 'x.509', 'tls', 'ssl', 'hsm', 'key management', 'kms', 'aes', 'rsa', 'hashing', 'digital signature', 'public key', 'certificate authority', 'cipher'],
    qs: [
      { q: 'Symmetric vs asymmetric encryption — when do you use each?', a: 'Symmetric (AES) is fast for bulk data; asymmetric (RSA/ECC) solves key exchange, signatures and identity. TLS combines both.' },
      { q: 'How does a TLS handshake establish trust?', a: 'Server presents a certificate chained to a trusted CA; client validates chain, expiry, hostname and revocation; keys are negotiated (ECDHE) and a symmetric session key protects traffic.' },
      { q: 'What does good key management look like?', a: 'Generation in HSM/KMS, separation of duties, rotation, least-privilege access, backup/escrow, destruction, and auditing of key usage.' } ] },
  { id: 'grc', name: 'Risk Management & GRC', group: 'Governance', dom: [R],
    kw: ['risk management', 'risk assessment', 'grc', 'governance', 'risk register', 'third-party risk', 'vendor risk', 'tprm', 'policy', 'policies', 'standards', 'risk analysis', 'threat modeling', 'business impact'],
    qs: [
      { q: 'Walk me through a qualitative vs quantitative risk assessment.', a: 'Qualitative: rate likelihood/impact (H/M/L). Quantitative: SLE = AV × EF, ALE = SLE × ARO; compare ALE reduction to control cost. Treat via mitigate, transfer, avoid or accept.' },
      { q: 'How do you communicate risk to executives?', a: 'In business terms: impact, likelihood, options and cost, residual risk and a clear recommendation; tie to objectives and risk appetite.' },
      { q: 'How do you assess third-party / vendor risk?', a: 'Tier vendors by data/criticality, questionnaires and evidence (SOC 2, ISO 27001), contract security clauses, right to audit, continuous monitoring and exit plans.' } ] },
  { id: 'compliance', name: 'Compliance & Frameworks (NIST, ISO 27001, SOX, PCI, GDPR)', group: 'Governance', dom: [R, T],
    kw: ['nist', 'iso 27001', 'iso27001', 'sox', 'sarbanes', 'pci', 'pci-dss', 'hipaa', 'gdpr', 'soc 2', 'soc2', 'fedramp', 'cis controls', 'compliance', 'audit', 'auditor', 'cmmc', 'ccpa'],
    qs: [
      { q: 'How would you map IAM controls to SOX and audit evidence?', a: 'Map to ITGC access controls: provisioning approvals, timely termination, periodic access reviews, privileged access monitoring and SoD; retain tickets, review sign-offs and system reports as evidence.' },
      { q: 'NIST CSF vs ISO 27001?', a: 'CSF is a voluntary outcome-based framework (Identify, Protect, Detect, Respond, Recover, Govern). ISO 27001 is a certifiable ISMS standard with Annex A controls.' },
      { q: 'How do you handle an audit finding on excessive access?', a: 'Contain (remove access), root-cause the process gap, remediate with owners and dates, verify closure, and add preventive controls/monitoring.' } ] },
  { id: 'siem', name: 'Security Monitoring & Incident Response', group: 'Operations', dom: [O],
    kw: ['siem', 'splunk', 'sentinel', 'incident response', 'soc', 'edr', 'xdr', 'crowdstrike', 'threat hunting', 'log management', 'detection engineering', 'forensics', 'ir plan', 'soar', 'monitoring', 'qradar'],
    qs: [
      { q: 'Describe the incident response lifecycle.', a: 'Preparation, detection & analysis, containment, eradication, recovery, lessons learned (NIST 800-61). Preserve evidence and chain of custody.' },
      { q: 'What identity-based detections would you build?', a: 'Impossible travel, MFA fatigue bursts, new privileged group members, Kerberoasting patterns, dormant account use, token theft indicators, and mass failed logins/password spray.' },
      { q: 'An admin account is suspected compromised. First steps?', a: 'Contain: disable/reset, revoke sessions and tokens, isolate hosts; scope via logs; hunt for persistence; rotate related secrets; communicate; then review and harden.' } ] },
  { id: 'vuln', name: 'Vulnerability & Penetration Testing', group: 'Operations', dom: [T, O],
    kw: ['vulnerability', 'vulnerability management', 'penetration test', 'pen test', 'pentest', 'nessus', 'qualys', 'tenable', 'red team', 'patch management', 'cvss', 'scanning', 'security testing', 'bug bounty'],
    qs: [
      { q: 'Vulnerability scan vs penetration test?', a: 'A scan is automated detection of known weaknesses; a pen test is goal-driven manual exploitation proving impact. Both need authorization and defined scope/rules of engagement.' },
      { q: 'How do you prioritize vulnerabilities?', a: 'CVSS plus exploitability (KEV/EPSS), asset criticality, exposure, compensating controls, and business impact — not CVSS alone.' } ] },
  { id: 'network', name: 'Network Security', group: 'Network', dom: [N],
    kw: ['firewall', 'network security', 'vpn', 'ids', 'ips', 'ids/ips', 'dns', 'tcp/ip', 'segmentation', 'vlan', 'proxy', 'waf', 'dmz', 'ipsec', 'nac', '802.1x', 'radius', 'tacacs'],
    qs: [
      { q: 'How does 802.1X with RADIUS work?', a: 'Supplicant authenticates via EAP to an authenticator (switch/AP), which relays to a RADIUS server for authentication/authorization and policy such as VLAN assignment.' },
      { q: 'Explain network segmentation and why it limits blast radius.', a: 'Separate trust zones with controlled flows (firewalls/ACLs/microsegmentation) so a compromise cannot move laterally freely; enforce least-privileged connectivity.' },
      { q: 'Stateful firewall vs WAF?', a: 'Stateful firewalls filter by connection state at L3/L4; WAFs inspect HTTP(S) at L7 to block attacks such as SQLi/XSS.' } ] },
  { id: 'appsec', name: 'Application Security & DevSecOps', group: 'Engineering', dom: [D],
    kw: ['sdlc', 'devsecops', 'owasp', 'secure coding', 'sast', 'dast', 'code review', 'ci/cd', 'api security', 'appsec', 'application security', 'sca', 'threat model', 'secrets management', 'sbom'],
    qs: [
      { q: 'How do you embed security in CI/CD?', a: 'Shift left: threat modeling, SAST/SCA/secrets scanning on commit, DAST/IaC scanning in pipeline, signed artifacts, gated releases, and runtime monitoring.' },
      { q: 'Explain the top OWASP risks related to identity.', a: 'Broken access control, authentication failures, IDOR/BOLA, insecure session management; mitigate with server-side authorization checks, deny by default, and strong session handling.' } ] },
  { id: 'dataprot', name: 'Data Protection & Privacy', group: 'Data', dom: [A, R],
    kw: ['dlp', 'data loss prevention', 'data classification', 'data protection', 'privacy', 'pii', 'data security', 'tokenization', 'masking', 'retention', 'data governance', 'information protection', 'purview'],
    qs: [
      { q: 'How would you roll out data classification?', a: 'Define simple levels, identify owners, label data at creation, tie handling rules to labels, automate discovery/labeling, and train users.' },
      { q: 'DLP deployment pitfalls?', a: 'Starting in block mode, poor tuning causing false positives, no data inventory, ignoring cloud/endpoints, and lack of an incident workflow.' } ] },
  { id: 'resilience', name: 'Business Continuity & Disaster Recovery', group: 'Operations', dom: [R, O],
    kw: ['business continuity', 'disaster recovery', 'bcp', 'drp', 'rto', 'rpo', 'backup', 'resilience', 'high availability', 'failover'],
    qs: [
      { q: 'RTO vs RPO, and how do they drive design?', a: 'RTO is how long recovery may take; RPO is how much data loss is tolerable. They come from the BIA and determine backup frequency, replication and failover architecture.' },
      { q: 'How would you test a DR plan?', a: 'Tabletop, walkthrough, simulation, parallel, then full interruption; document gaps and update the plan.' } ] },
  { id: 'automation', name: 'Automation & Scripting (Python / PowerShell / APIs)', group: 'Engineering', dom: [D, O],
    kw: ['python', 'powershell', 'scripting', 'automation', 'rest api', 'apis', 'terraform', 'ansible', 'infrastructure as code', 'iac', 'java', 'javascript', 'bash', 'graph api'],
    qs: [
      { q: 'Give an example of IAM automation you built or would build.', a: 'e.g., automated leaver workflow: HR event → disable accounts, revoke tokens, transfer data, ticket evidence. Describe trigger, idempotency, error handling, logging and approvals.' },
      { q: 'How do you secure automation credentials?', a: 'Use managed identities/workload identity or vault-issued short-lived secrets, least-privileged service principals, no secrets in code, rotation and audit.' } ] },
  { id: 'tools', name: 'IAM Vendor Tooling (Okta / Ping / ForgeRock / Entra)', group: 'IAM', dom: [I],
    kw: ['okta', 'ping identity', 'pingfederate', 'pingone', 'forgerock', 'auth0', 'entra id', 'microsoft entra', 'oracle identity', 'oim', 'iam platform', 'cic', 'ciam', 'customer identity'],
    qs: [
      { q: 'How would you integrate a new SaaS app with the corporate IdP?', a: 'Choose SAML/OIDC, configure SP metadata/redirect URIs, map attributes/claims, set up SCIM provisioning, apply conditional access/MFA policy, test, and roll out with fallback/break-glass.' },
      { q: 'Workforce IAM vs CIAM — key differences?', a: 'CIAM handles millions of external users: self-registration, social login, consent/privacy, scale and UX; workforce IAM focuses on governance, lifecycle and least privilege.' } ] },
  { id: 'soft', name: 'Behavioral & Stakeholder Skills', group: 'General', dom: [R],
    kw: ['stakeholder', 'communication', 'leadership', 'mentor', 'collaborat', 'cross-functional', 'present', 'project management', 'agile', 'customer'],
    qs: [
      { q: 'Tell me about a time you pushed back on a business request for security reasons.', a: 'Use STAR: situation, the risk, options you offered (secure alternative), outcome measured in business terms.' },
      { q: 'How do you balance security with user experience?', a: 'Risk-based controls, SSO and passwordless to reduce friction, pilot with feedback, and measure both security and support metrics.' },
      { q: 'Describe a security incident or failure you owned.', a: 'Be candid: what happened, your response, root cause, what changed afterwards — focus on learning and prevention.' } ] },
  { id: 'threat', name: 'Threat Modeling & Threat Intelligence', group: 'Operations', dom: [R, O, T],
    kw: ['threat modeling', 'threat model', 'mitre', 'att&ck', 'threat intelligence', 'stride', 'attack surface', 'threat actor', 'ttp', 'kill chain'],
    qs: [
      { q: 'Walk me through STRIDE on a login service.', a: 'Spoofing (credential stuffing → MFA), Tampering (token/session integrity), Repudiation (audit logging), Information disclosure (TLS, error handling), Denial of service (rate limits/lockout), Elevation of privilege (authorization checks, least privilege).' },
      { q: 'How do you use MITRE ATT&CK in an IAM program?', a: 'Map identity techniques (valid accounts, credential dumping, token theft, Kerberoasting) to detections and controls, find coverage gaps and prioritize purple-team exercises.' },
      { q: 'How do you turn threat intel into action?', a: 'Filter for relevance to your assets, convert IOCs/TTPs into detections and blocks, validate by testing, and feed back lessons learned.' } ] },
  { id: 'endpoint', name: 'Endpoint & Device Management (Intune / MDM)', group: 'Operations', dom: [O, E],
    kw: ['intune', 'mdm', 'endpoint management', 'endpoint security', 'byod', 'jamf', 'device compliance', 'endpoint protection', 'configuration management', 'hardening', 'cis benchmark', 'laps', 'edr agent'],
    qs: [
      { q: 'How do device compliance and conditional access work together?', a: 'MDM reports posture (encryption, OS patch level, EDR running); the IdP uses that signal in conditional access to allow, step-up or block access to apps.' },
      { q: 'What is a hardening baseline and how do you keep systems on it?', a: 'A vetted secure configuration (e.g. CIS Benchmarks); enforce via GPO/MDM/IaC, scan for drift, track exceptions, and re-baseline on change.' } ] },
  { id: 'itsm', name: 'ITSM & Change Management (ServiceNow / ITIL)', group: 'Governance', dom: [O, R],
    kw: ['servicenow', 'itil', 'itsm', 'change management', 'change control', 'jira', 'service desk', 'incident management', 'problem management', 'cmdb', 'ticketing'],
    qs: [
      { q: 'Why is change management a security control?', a: 'It provides authorization, impact/risk review, testing, rollback and an audit trail, reducing unauthorized or unstable changes. Emergency changes need retroactive review.' },
      { q: 'How would you integrate access requests with ServiceNow?', a: 'Catalog items trigger IGA workflows via API, approvals map to owners, fulfillment writes back status and evidence, and the CMDB supplies app ownership.' } ] },
  { id: 'authz', name: 'Authorization & Policy-as-Code (OPA / XACML / fine-grained)', group: 'IAM', dom: [I, D],
    kw: ['authorization', 'opa', 'open policy agent', 'xacml', 'policy as code', 'policy-as-code', 'fine-grained', 'entitlement management', 'rebac', 'cedar', 'pdp', 'pep', 'externalized authorization', 'authz'],
    qs: [
      { q: 'What are PEP, PDP, PIP and PAP in an authorization architecture?', a: 'Policy Enforcement Point intercepts requests; Policy Decision Point evaluates policy; Policy Information Point supplies attributes; Policy Administration Point manages policies.' },
      { q: 'Why externalize authorization from application code?', a: 'Consistent, auditable, centrally changeable policy; avoids duplicated logic and enables least privilege at scale. Trade-offs: latency, availability and policy testing.' },
      { q: 'How would you test authorization policies?', a: 'Unit-test policies with allow/deny cases, run in CI, shadow-mode new policies against real traffic, and add regression tests for past incidents.' } ] },
  { id: 'iamarch', name: 'IAM Architecture, Migration & Integration', group: 'IAM', dom: [I, E],
    kw: ['iam architecture', 'identity architecture', 'migration', 'integration', 'onboarding applications', 'application onboarding', 'high availability', 'merger', 'acquisition', 'roadmap', 'design authority', 'reference architecture', 'identity fabric', 'api integration'],
    qs: [
      { q: 'How would you plan a migration from on-prem IAM to a cloud IdP?', a: 'Inventory apps/integrations, classify by protocol and risk, pilot with low-risk apps, run both in parallel with sync, migrate in waves with rollback plans and break-glass access, then decommission and verify logs/evidence.' },
      { q: 'How do you onboard hundreds of applications efficiently?', a: 'Standardize on SAML/OIDC/SCIM, create templates and self-service onboarding, prioritize by risk/usage, and automate testing and documentation.' },
      { q: 'What would you include in a break-glass design?', a: 'Two or more emergency accounts excluded from conditional access, long random secrets in a sealed vault, alerts on any use, regular testing, and post-use rotation and review.' } ] },
  { id: 'agentai', name: 'Agentic AI Security & Governance', group: 'AI', dom: [R, E, D],
    kw: ['agentic ai', 'agentic', 'ai agent', 'ai agents', 'autonomous agent', 'autonomous agents', 'llm agent', 'multi-agent', 'mcp', 'model context protocol', 'a2a', 'agent-to-agent', 'prompt injection', 'tool calling', 'function calling', 'guardrails', 'ai governance', 'generative ai', 'genai', 'llm', 'owasp llm', 'nist ai rmf', 'human in the loop', 'human-in-the-loop', 'excessive agency'],
    qs: [
      { q: 'What new security risks do autonomous AI agents introduce compared with normal applications?', a: 'Agents act on their own with delegated credentials, chain tools, and take untrusted text (prompts, web pages, documents) as instructions. Risks: prompt injection and indirect injection, excessive agency/over-broad permissions, tool misuse, data exfiltration, confused-deputy actions, runaway loops and weak auditability of who did what.' },
      { q: 'How would you defend against prompt injection in an agent that can call tools?', a: 'No single fix: treat all model input as untrusted, separate instructions from data, least-privilege scoped tools, allow-lists for actions, validate and constrain tool arguments, human approval for high-impact actions, egress controls, output filtering and full logging with anomaly detection.' },
      { q: 'What is the Model Context Protocol (MCP) and what are its security considerations?', a: 'An open protocol that lets AI clients connect to tools and data via MCP servers. Concerns: authenticating and authorizing each server and user, scoped tokens (not shared super-keys), trusting third-party servers and tool descriptions (tool poisoning), consent prompts, secret handling and audit logging.' },
      { q: 'Where should a human stay in the loop for agent actions?', a: 'Where actions are irreversible, financial, privileged, or touch sensitive data — use risk-tiered approval, clear action previews, time-boxed approvals and the ability to halt or roll back. Low-risk read-only steps can run autonomously with monitoring.' },
      { q: 'Which frameworks would you use to govern AI systems?', a: 'NIST AI RMF, ISO/IEC 42001, OWASP Top 10 for LLM applications and agentic threats, plus existing controls (NIST 800-53, ISO 27001) applied to AI assets, with model/agent inventory, risk assessment, testing (red-teaming) and incident response.' } ] },
  { id: 'agentid', name: 'Agent Identity Management (non-human / AI agent identities)', group: 'IAM', dom: [I, E],
    kw: ['agent identity', 'agent identities', 'agent identity management', 'ai agent identity', 'non-human identity', 'non-human identities', 'nhi', 'machine identity', 'machine identities', 'workload identity', 'service identity', 'agent authentication', 'agent authorization', 'delegated access', 'on-behalf-of', 'token exchange', 'spiffe', 'spire', 'workload identity federation', 'secrets management', 'agent credentials', 'identity for agents', 'agentic identity'],
    qs: [
      { q: 'Why do AI agents need their own identities instead of reusing a user’s or a shared service account?', a: 'Attribution and accountability (who acted: agent, user or both), least privilege per agent, independent lifecycle and revocation, audit trails, and avoiding shared long-lived secrets. A shared or borrowed identity makes incidents impossible to scope and privileges impossible to limit.' },
      { q: 'How would you manage the lifecycle of agent identities?', a: 'Register every agent with an accountable human owner and purpose, issue credentials at deployment, use short-lived tokens, review access regularly, rotate or eliminate static secrets, and deprovision automatically when the agent or owner is retired. Inventory discovery prevents orphaned agents.' },
      { q: 'How should an agent act on behalf of a user safely?', a: 'Use delegation, not impersonation: OAuth 2.0 token exchange (RFC 8693) / on-behalf-of flows yielding tokens scoped to the intersection of the agent’s and the user’s rights, with audience restriction, short lifetimes, consent and an audit trail recording both actor and subject.' },
      { q: 'What authentication options exist for workloads and agents?', a: 'Workload identity federation/OIDC, SPIFFE/SPIRE SVIDs, mTLS, cloud-native managed identities and client-credentials with short-lived tokens — preferring attested, automatically rotated credentials over static API keys.' },
      { q: 'How do you authorize what an agent may do at runtime?', a: 'Fine-grained, context-aware policy (ABAC/ReBAC, policy-as-code) evaluated per tool call, just-in-time privilege, rate and spend limits, step-up human approval for sensitive actions, and continuous monitoring with kill-switch revocation.' } ] },
  { id: 'agentminder', name: 'AgentMinder / Agent Access Control Platforms', group: 'IAM', dom: [I, E],
    kw: ['agentminder', 'agent minder', 'siteminder', 'symantec siteminder', 'broadcom', 'policy server', 'web access management', 'wam', 'agent gateway', 'ai gateway', 'agent governance', 'agent access management', 'agent policy enforcement', 'ai access management'],
    qs: [
      { q: 'How does a policy-server/agent access-control model (as in web access management products) apply to AI agents?', a: 'A central policy decision point evaluates who/what is calling and what they may do, while lightweight enforcement points at gateways, tools or APIs enforce the decision. For agents this means authenticating the agent, checking delegated user context, and allowing or denying each tool or data access centrally, with consistent audit logs.' },
      { q: 'What would you look for in a product that manages and controls AI agent access?', a: 'Agent discovery and inventory, strong agent authentication, scoped delegation, central policy with runtime enforcement, approval workflows, secrets isolation, tamper-evident audit, integration with existing IdP/IGA/PAM and SIEM, and low-latency high availability.' },
      { q: 'Explain the difference between authenticating an agent and authorizing its individual actions.', a: 'Authentication proves which agent (and which user context) is calling; authorization decides whether this specific action on this resource is allowed right now. Agents need both, because a valid identity can still be tricked into an action it should not take.' },
      { q: 'How would you roll out agent access controls across an enterprise without blocking teams?', a: 'Start with discovery in monitor-only mode, classify agents by risk, onboard via templates and self-service, enforce on high-risk agents first, publish standards and guardrails, and measure exceptions and coverage.' } ] },
];

const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const cache = new WeakMap();
const compile = (list) => { if (!cache.has(list)) cache.set(list, list.map(s => ({ s, re: new RegExp('(?:^|[^a-z0-9])(' + [...s.kw].sort((a, b) => b.length - a.length).map(esc).join('|') + ')(?=$|[^a-z0-9])', 'gi') }))); return cache.get(list); };

// Returns detected skills with hit counts + matched terms, sorted by importance.
export function analyzeText(text, list = SKILLS) {
  const out = [];
  for (const { s, re } of compile(list)) {
    re.lastIndex = 0; const hits = {}, form = {}; let m, n = 0;
    while ((m = re.exec(text))) { const k = m[1].toLowerCase(); hits[k] = (hits[k] || 0) + 1; form[k] ||= m[1]; n++; re.lastIndex = m.index + m[0].length - 1; }
    if (n) out.push({ skill: s, count: n, terms: Object.entries(hits).sort((a, b) => b[1] - a[1]).map(([t]) => form[t]) });
  }
  return out.sort((a, b) => b.count - a.count);
}

export const JOB_TERMS = /\b(iam|identity and access|identity & access|identity access|cissp|privileged access|pam|sailpoint|okta|cyberark|entra|iga|identity governance|access management|identity management|agentic|ai agents?|agent identity|agentminder|non-human identity|siteminder)\b/i;
