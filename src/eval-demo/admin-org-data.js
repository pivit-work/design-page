/**
 * 평가 데모 — 어드민 화면이 함께 쓰는 회사 명단. 직원 1,000명 · 본부 12 · 팀 112.
 * 2026-12-09 사용자 결정 «어드민은 사이클 목록부터 직원 1,000명 · 팀 100개 이상을 기준으로 구성».
 *
 * 값은 씨앗이 고정된 난수로 만든다 — 새로 고쳐도 같은 사람 · 같은 숫자가 나온다.
 * 원본 시안에 찍힌 여덟 사람(u1~u10)은 같은 id · 이름 · 소속으로 명단 안에 그대로 있다.
 * 화면 컴포넌트는 이 파일을 읽지 않는다 — 등록부(`admin-cycle.jsx` · `admin-ops.jsx`)가 props 로 넘긴다.
 */

/** 씨앗 고정 난수(mulberry32) */
function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 본부 12 — `teams` 가 그 아래 팀(합 112). `role` 은 직무 이름의 뒷말. */
const DIVISION_SEED = [
  { id: 'o-eng', name: 'Engineering', role: 'Engineer', teams: ['Backend', 'Frontend', 'iOS', 'Android', 'Platform', 'Infra', 'SRE', 'Security', 'QA', 'Search', 'Payments', 'Billing', 'Notification', 'Auth', 'Developer Tools', 'Architecture'] },
  { id: 'o-prod', name: 'Product', role: 'Product Manager', teams: ['Product Core', 'Growth Product', 'Platform Product', 'Payments Product', 'Onboarding', 'Retention', 'Pricing', 'Product Ops', 'Product Research', 'Localization'] },
  { id: 'o-design', name: 'Design', role: 'Designer', teams: ['Product Design', 'Brand Design', 'UX Research', 'Design System', 'Motion', 'Content Design', 'Illustration', 'Design Ops'] },
  { id: 'o-data', name: 'Data', role: 'Analyst', teams: ['Data Engineering', 'Analytics', 'Data Science', 'ML Platform', 'BI', 'Experimentation', 'Data Governance', 'AI Research', 'Applied AI'] },
  { id: 'o-sales', name: 'Sales', role: 'Account Executive', teams: ['Enterprise Sales', 'Mid-Market Sales', 'SMB Sales', 'Inside Sales', 'Sales Ops', 'Solutions Engineering', 'Partnerships', 'Channel Sales', 'APAC Sales', 'Japan Sales', 'Sales Enablement', 'Deal Desk'] },
  { id: 'o-mkt', name: 'Marketing', role: 'Marketer', teams: ['Brand Marketing', 'Performance Marketing', 'Content Marketing', 'Product Marketing', 'CRM Marketing', 'Events', 'PR', 'Community', 'SEO', 'Marketing Ops'] },
  { id: 'o-cs', name: 'Customer Success', role: 'CS Manager', teams: ['Onboarding CS', 'Enterprise CS', 'SMB CS', 'Support Tier 1', 'Support Tier 2', 'Technical Support', 'CS Ops', 'Customer Education', 'Renewals', 'Voice of Customer'] },
  { id: 'o-ops', name: 'Operations', role: 'Operations Manager', teams: ['Business Ops', 'Strategy', 'Procurement', 'Facilities', 'IT', 'Internal Tools', 'Legal Ops', 'Risk', 'Compliance'] },
  { id: 'o-fin', name: 'Finance', role: 'Finance Manager', teams: ['Accounting', 'FP&A', 'Treasury', 'Tax', 'Billing Ops', 'IR', 'Audit', 'Payroll'] },
  { id: 'o-hr', name: 'HR', role: 'HR Manager', teams: ['Recruiting', 'HRBP', 'People Ops', 'L&D', 'Compensation', 'Culture', 'Employer Branding', 'HR Systems'] },
  { id: 'o-legal', name: 'Legal', role: 'Counsel', teams: ['Legal Affairs', 'Privacy', 'IP', 'Contracts'] },
  { id: 'o-newbiz', name: 'New Business', role: 'Business Manager', teams: ['Ventures', 'Incubation', 'Global Expansion', 'Japan Business', 'US Business', 'M&A', 'Alliance', 'New Product'] },
];

/** 원본 시안의 팀 id — 그대로 둔다(위자드 · 위원회 시드가 이 id 를 쓴다). */
const FIXED_TEAM_ID = { 'Engineering/Backend': 'o-be', 'Engineering/Frontend': 'o-fe' };

const SURNAMES = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '전', '홍', '고', '문', '양', '손', '배', '백', '허', '유', '남', '심', '노', '하', '곽', '성', '차', '주', '우', '구', '민'];
const GIVEN = ['민준', '서준', '도윤', '예준', '시우', '하준', '주원', '지호', '지후', '준우', '준서', '건우', '현우', '지훈', '우진', '선우', '서진', '유준', '연우', '은우', '민재', '현준', '정우', '시윤', '승우', '지환', '승현', '유찬', '준혁', '수호', '서연', '서윤', '지우', '서현', '하은', '하윤', '민서', '지유', '윤서', '채원', '수아', '지민', '지아', '다은', '은서', '예은', '수빈', '소율', '예린', '지원', '소윤', '지안', '하린', '시은', '유진', '채은', '윤아', '가은', '서영', '민지', '예서', '수연', '주아', '나은', '혜원', '태윤', '성민', '재현', '동현', '상우', '영훈', '경민', '진우', '세영', '보람', '은지', '혜진', '소희', '다인', '태양'];

/** 원본 시안 여덟 사람 — 자리(본부/팀)와 직급을 그대로 갖고 들어간다. */
const FIXED = [
  { id: 'u9', name: '민현식', path: 'Engineering', jobLevel: 'Director', jobTitle: 'Head of Engineering', head: true },
  { id: 'u10', name: '오세훈', path: 'Product', jobLevel: 'Director', jobTitle: 'Head of Product', head: true },
  { id: 'u1', name: '최현우', path: 'Engineering/Backend', jobLevel: 'Senior', jobTitle: 'Backend Engineer' },
  { id: 'u2', name: '박민준', path: 'Engineering/Backend', jobLevel: 'Senior', jobTitle: 'Backend Engineer' },
  { id: 'u4', name: '이서연', path: 'Engineering/Frontend', jobLevel: 'Mid', jobTitle: 'Frontend Engineer' },
  { id: 'u3', name: '정다은', path: 'Data/Data Engineering', jobLevel: 'Mid', jobTitle: 'Data Engineer' },
  { id: 'u5', name: '김도윤', path: 'Design/Product Design', jobLevel: 'Senior', jobTitle: 'Product Designer' },
  { id: 'u6', name: '한지민', path: 'Product/Product Core', jobLevel: 'Lead', jobTitle: 'Product Manager', lead: true },
];

const TOTAL = 1000;
const slug = (s) => s.toLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function build() {
  const rand = rng(20261209);

  // 이름 — 성 × 이름 조합을 섞어 겹치지 않게 뽑는다(원본 여덟 이름은 뺀다).
  const taken = new Set(FIXED.map((f) => f.name));
  const pool = [];
  for (const s of SURNAMES) for (const g of GIVEN) if (!taken.has(s + g)) pool.push(s + g);
  for (let i = pool.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rand() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  let nameAt = 0;
  const nextName = () => pool[nameAt++];

  const divisions = DIVISION_SEED.map((d) => ({ id: d.id, name: d.name, role: d.role, headId: null, teamIds: [], headcount: 0 }));
  const teams = [];
  DIVISION_SEED.forEach((d, di) => {
    d.teams.forEach((name) => {
      const path = `${d.name}/${name}`;
      const id = FIXED_TEAM_ID[path] ?? `${d.id}-${slug(name)}`;
      teams.push({ id, name, path, divisionId: d.id, divisionName: d.name, role: d.role, leadId: null, headcount: 0, size: 5 + Math.floor(rand() * 9) });
      divisions[di].teamIds.push(id);
    });
  });
  // 팀 인원 합을 «전체 − 본부장 12명»에 맞춘다 — 넘치면 큰 팀에서, 모자라면 작은 팀에 한 명씩.
  const want = TOTAL - divisions.length;
  let sum = teams.reduce((n, t) => n + t.size, 0);
  for (let i = 0; sum !== want; i = (i + 1) % teams.length) {
    const t = teams[i];
    if (sum > want && t.size > 5) { t.size -= 1; sum -= 1; }
    else if (sum < want && t.size < 14) { t.size += 1; sum += 1; }
  }

  const employees = [];
  let seq = 0;
  const add = (e) => { employees.push(e); return e; };
  const newId = () => `m${String(++seq).padStart(4, '0')}`;
  const hire = () => `${2015 + Math.floor(rand() * 11)}-${String(1 + Math.floor(rand() * 12)).padStart(2, '0')}-01`;

  // 본부장
  divisions.forEach((d) => {
    const f = FIXED.find((x) => x.head && x.path === d.name);
    const e = add({
      id: f?.id ?? newId(), name: f?.name ?? nextName(), department: d.name, team: null, orgUnitId: d.id, hrDepartment: d.name,
      jobLevel: f?.jobLevel ?? 'Director', jobTitle: f?.jobTitle ?? `Head of ${d.name}`, managerId: null, managerName: null,
      isHead: true, isLead: false, hireDate: hire(),
    });
    d.headId = e.id;
    d.headName = e.name;
  });

  // 팀장 + 팀원
  teams.forEach((t) => {
    const d = divisions.find((x) => x.id === t.divisionId);
    const title = d.name === 'Engineering' ? `${t.name} Engineer` : t.role;
    const fixedHere = FIXED.filter((f) => f.path === t.path);
    const fixedLead = fixedHere.find((f) => f.lead);
    const lead = add({
      id: fixedLead?.id ?? newId(), name: fixedLead?.name ?? nextName(), department: d.name, team: t.name, orgUnitId: t.id, hrDepartment: t.path,
      jobLevel: 'Lead', jobTitle: fixedLead?.jobTitle ?? `${t.name} Lead`, managerId: d.headId, managerName: d.headName,
      isHead: false, isLead: true, hireDate: hire(),
    });
    t.leadId = lead.id;
    t.leadName = lead.name;
    const rest = fixedHere.filter((f) => !f.lead);
    for (let i = 1; i < t.size; i += 1) {
      const f = rest[i - 1];
      const r = rand();
      add({
        id: f?.id ?? newId(), name: f?.name ?? nextName(), department: d.name, team: t.name, orgUnitId: t.id, hrDepartment: t.path,
        jobLevel: f?.jobLevel ?? (r < 0.3 ? 'Junior' : r < 0.72 ? 'Mid' : 'Senior'), jobTitle: f?.jobTitle ?? title,
        managerId: lead.id, managerName: lead.name, isHead: false, isLead: false, hireDate: hire(),
      });
    }
    t.headcount = t.size;
    d.headcount += t.size;
  });
  divisions.forEach((d) => { d.headcount += 1; });

  // 사람마다 고정된 평가 값 — 등급은 인원을 정확히 맞춘다(탁월 160 · 충족 700 · 미흡 140). 원본 여덟 사람은 시안 등급 그대로.
  const fixedGrade = { u1: 'exceeds', u3: 'exceeds' };
  const quota = { exceeds: 160, meets: 700, below: 140 };
  employees.forEach((e) => {
    if (!/^u\d+$/.test(e.id)) return;
    e.gradeKey = fixedGrade[e.id] ?? 'meets';
    quota[e.gradeKey] -= 1;
  });
  // 본부마다 치우침을 조금 둔다 — 원본 시안의 «Engineering 탁월 과다 · Design 엄격»이 큰 명단에서도 보이게.
  const bias = { Engineering: 0.09, Data: 0.05, Design: -0.07, Operations: -0.04 };
  const order = employees.map((e, i) => [rand() - (bias[e.department] ?? 0), i]).filter(([, i]) => !employees[i].gradeKey).sort((a, b) => a[0] - b[0]);
  order.forEach(([, i], rank) => {
    employees[i].gradeKey = rank < quota.exceeds ? 'exceeds' : rank < quota.exceeds + quota.meets ? 'meets' : 'below';
  });
  employees.forEach((e) => { e.dice = [rand(), rand(), rand(), rand()]; });
  return { divisions, teams, employees };
}

const built = build();

/** 본부 12 — { id, name, headId, headName, teamIds, headcount } */
export const ORG_DIVISIONS = built.divisions;
/** 팀 112 — { id, name, path('본부/팀'), divisionId, divisionName, leadId, leadName, headcount } */
export const ORG_TEAMS = built.teams;
/**
 * 직원 1,000명 — { id, name, department(본부), team, orgUnitId, hrDepartment('본부/팀'), jobLevel, jobTitle,
 * managerId, managerName, isHead, isLead, hireDate, gradeKey, dice[4](0~1 고정 난수) }
 */
export const EMPLOYEES = built.employees;
/** 리더(본부장 12 + 팀장 112) */
export const LEADERS = EMPLOYEES.filter((e) => e.isHead || e.isLead);

/** 위자드 · 관리 탭 조직 트리 — 본부(parentId null) 아래 팀. */
export const ORG_UNIT_TREE = [
  ...ORG_DIVISIONS.map((d) => ({ id: d.id, name: d.name, parentId: null })),
  ...ORG_TEAMS.map((t) => ({ id: t.id, name: t.name, parentId: t.divisionId })),
];

export const EMPLOYEE_BY_ID = Object.fromEntries(EMPLOYEES.map((e) => [e.id, e]));
export const TEAM_BY_ID = Object.fromEntries(ORG_TEAMS.map((t) => [t.id, t]));
export const TOTAL_EMPLOYEES = EMPLOYEES.length;

/** 등급별 인원 */
export const GRADE_COUNTS = EMPLOYEES.reduce((acc, e) => ({ ...acc, [e.gradeKey]: (acc[e.gradeKey] ?? 0) + 1 }), {});
