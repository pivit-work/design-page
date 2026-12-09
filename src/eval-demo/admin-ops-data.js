/**
 * 평가 데모 — 묶음 E(어드민 검수 · 외부 데이터 · 템플릿 보관함 · 대시보드 · 캘리브레이션) 데모 값.
 * 문구 · 화면 구성은 design-agent `screens/eval/<화면>.html` 그대로이고(PLAN §3-E · §4),
 * 사람 · 조직 · 인원 수는 회사 명단(`admin-org-data.js` — 직원 1,000명 · 본부 12 · 팀 112)에서 나온다
 * (2026-12-09 사용자 결정 «어드민은 직원 1,000명 · 팀 100개 이상 기준»).
 * 컴포넌트는 이 값을 직접 읽지 않는다 — 등록부(`admin-ops.jsx`)가 props 로 넘긴다.
 */
import { EMPLOYEES, EMPLOYEE_BY_ID, GRADE_COUNTS, LEADERS, ORG_DIVISIONS, ORG_TEAMS, TOTAL_EMPLOYEES } from './admin-org-data.js';
import { COMMITTEE_SEEDS } from './admin-cycle-data.js';

const N = TOTAL_EMPLOYEES;
const pctOf = (n, total) => (total > 0 ? Math.round((100 * n) / total) : 0);
/** 리더별 직속 구성원 */
const REPORTS = EMPLOYEES.reduce((acc, e) => {
  if (e.managerId) (acc[e.managerId] ??= []).push(e);
  return acc;
}, {});
/** 하향 리뷰가 아직 안 끝난 사람(직속 리더가 미제출) — 고정 난수로 약 9% */
const isLeaderReviewOpen = (e) => !!e.managerId && e.dice[2] < 0.088;

/* ── 성과평가 대시보드 공통 (dashboard-*.html 머리 카드) ── */
export const DASH_CYCLE = { id: 'c1', name: '2026년 상반기 정기 평가', status: 'done' };
export const DASH_PERIODS = [
  { cycleId: 'c1', type: 'half', name: '2026 상반기', start: '2026-01-01', end: '2026-06-30' },
  { cycleId: 'c0', type: 'half', name: '2025 하반기', start: '2025-07-01', end: '2025-12-31' },
  { cycleId: 'q1', type: 'quarter', name: '2026 1분기', start: '2026-01-01', end: '2026-03-31' },
  { cycleId: 'y1', type: 'annual', name: '2025 연간', start: '2025-01-01', end: '2025-12-31' },
];
/** dashboard-*.html 머리 카드의 메타 줄 — 평가 기간 · 결과 발송 · 대상 · 제출 완료 */
export const DASH_HEAD = {
  periodLabel: '2026 상반기',
  statusLabel: '완료',
  dates: '2026.01.01 ~ 2026.06.30',
  sentAt: '2026-05-12',
};

export const GRADE_LABELS = { exceeds: '탁월', meets: '충족', below: '미흡' };

/* ── 탭 A 전사 요약 (dashboard-summary.html) ── */
export const GRADE_DIST = [
  { gradeKey: 'exceeds', label: '탁월', count: GRADE_COUNTS.exceeds, pct: pctOf(GRADE_COUNTS.exceeds, N), guidelinePct: 15 },
  { gradeKey: 'meets', label: '충족', count: GRADE_COUNTS.meets, pct: pctOf(GRADE_COUNTS.meets, N), guidelinePct: 70 },
  { gradeKey: 'below', label: '미흡', count: GRADE_COUNTS.below, pct: pctOf(GRADE_COUNTS.below, N), guidelinePct: 15 },
];
export const PREVIOUS_CYCLE = {
  name: '2025 하반기',
  excellentPct: 12,
  gradeDistribution: [
    { gradeKey: 'exceeds', pct: 14 },
    { gradeKey: 'meets', pct: 72 },
    { gradeKey: 'below', pct: 14 },
  ],
};
/** 리더 124명(본부장 12 + 팀장 112)의 하향 리뷰 제출 현황 — 직속 구성원 수 대비 제출 수. */
export const LEADER_STATS = LEADERS.map((l) => {
  const reports = REPORTS[l.id] ?? [];
  const open = reports.filter(isLeaderReviewOpen).length;
  return { leaderId: l.id, name: l.name, dept: l.team ? `${l.department} · ${l.team}` : l.department, done: reports.length - open, total: reports.length, delayed: open >= 2 ? 1 : 0 };
})
  // 미제출이 많은 리더가 위로 — 124줄에서 손봐야 할 곳이 먼저 보이게
  .sort((a, b) => b.total - b.done - (a.total - a.done) || a.done / a.total - b.done / b.total);
/** 머리 카드 수치 — 대상 · 제출 완료 · 미제출 */
const UNSUBMITTED = EMPLOYEES.filter(isLeaderReviewOpen).length;
export const DASH_TOTALS = { total: N, completed: N - UNSUBMITTED, unsubmitted: UNSUBMITTED, graded: N };

/* ── 탭 B 부서별 분석 (dashboard-dept.html) ── */
const gc = (e, m, b, total) => [
  { gradeKey: 'exceeds', label: '탁월', count: e, pct: Math.round((100 * e) / total) },
  { gradeKey: 'meets', label: '충족', count: m, pct: Math.round((100 * m) / total) },
  { gradeKey: 'below', label: '미흡', count: b, pct: Math.round((100 * b) / total) },
];
const deptRow = (dept, people, seed, extra = {}) => {
  const total = people.length;
  const e = people.filter((x) => x.gradeKey === 'exceeds').length;
  const b = people.filter((x) => x.gradeKey === 'below').length;
  const ePct = pctOf(e, total);
  return {
    dept,
    total,
    gradeCounts: gc(e, total - e - b, b, total),
    avgAchieve: Math.min(97, 72 + Math.round(ePct * 0.7)),
    deltaVsGuide: ePct - 15,
    competencyAvg: Math.round((3.4 + seed * 0.7) * 10) / 10,
    workAchievementAvg: Math.round((3.6 + seed * 0.7) * 10) / 10,
    ...extra,
  };
};
/** 본부 12 */
export const DEPT_STATS_BY_DIVISION = ORG_DIVISIONS.map((d, i) =>
  deptRow(d.name, EMPLOYEES.filter((x) => x.department === d.name), ((i * 37) % 10) / 10),
);
/** 팀 112 — `group` 은 본부 이름(표가 본부로 묶거나 거를 때 쓴다) */
export const DEPT_STATS_BY_TEAM = ORG_TEAMS.map((t, i) =>
  deptRow(t.name, EMPLOYEES.filter((x) => x.orgUnitId === t.id), ((i * 53) % 10) / 10, { group: t.divisionName }),
);
export const DEPT_STATS = DEPT_STATS_BY_DIVISION;
const outliersOf = (rows, min) =>
  rows
    .filter((r) => Math.abs(r.deltaVsGuide) >= min)
    .sort((a, b) => Math.abs(b.deltaVsGuide) - Math.abs(a.deltaVsGuide))
    .map((r) => ({ dept: r.dept, grade: '탁월', actual: r.gradeCounts[0].pct, guide: 15, delta: r.deltaVsGuide, severity: Math.abs(r.deltaVsGuide) >= 20 ? 'high' : 'medium' }));
export const DEPT_OUTLIERS_BY_DIVISION = outliersOf(DEPT_STATS_BY_DIVISION, 4);
export const DEPT_OUTLIERS_BY_TEAM = outliersOf(DEPT_STATS_BY_TEAM, 15);
export const DEPT_OUTLIERS = DEPT_OUTLIERS_BY_DIVISION;

/* ── 탭 C 리더별 평가 패턴 (dashboard-leader.html) ── */
const ld = (e, m, b) => [
  { gradeKey: 'exceeds', label: '탁월', pct: e },
  { gradeKey: 'meets', label: '충족', pct: m },
  { gradeKey: 'below', label: '미흡', pct: b },
];
/** 리더 124명의 1차 등급 분포 — 직속 구성원의 등급 비율. 탁월 25% 이상 = 관대, 미흡 25% 이상 = 엄격. */
export const LEADER_PATTERNS = LEADERS.map((l) => {
  const reports = REPORTS[l.id] ?? [];
  const e = pctOf(reports.filter((x) => x.gradeKey === 'exceeds').length, reports.length);
  const b = pctOf(reports.filter((x) => x.gradeKey === 'below').length, reports.length);
  const tendency = e >= 25 ? 'lenient' : b >= 25 ? 'strict' : 'balanced';
  return {
    leaderId: l.id,
    name: l.name,
    dept: l.team ? `${l.department} · ${l.team}` : l.department,
    tendency,
    gradeDistribution: ld(e, 100 - e - b, b),
    ...(tendency === 'lenient' ? { calibUp: 0, calibDown: 1 + Math.floor(l.dice[0] * 2) } : {}),
    ...(tendency === 'strict' ? { calibUp: 1, calibDown: 0 } : {}),
  };
});

/* ── 탭 D 캘리브레이션 결과 (dashboard-calib-result.html) ── */
export const CALIB_RESULT = {
  adjustedCount: 48,
  upwardCount: 6,
  downwardCount: 42,
  total: N,
  before: [
    { gradeKey: 'exceeds', label: '탁월', count: 196, pct: 20 },
    { gradeKey: 'meets', label: '충족', count: 664, pct: 66 },
    { gradeKey: 'below', label: '미흡', count: 140, pct: 14 },
  ],
  after: GRADE_DIST.map(({ gradeKey, label, count, pct }) => ({ gradeKey, label, count, pct })),
  afterExcellentGuidelinePct: 15,
  adjustments: [
    { fromGradeKey: 'exceeds', toGradeKey: 'meets', count: 42 },
    { fromGradeKey: 'meets', toGradeKey: 'exceeds', count: 6 },
  ],
  summary:
    '이번 사이클 캘리브레이션 결과 총 48건이 조정되었습니다 (상향 6 · 하향 42). Engineering·Data 본부의 탁월 비율 과다로 탁월에서 충족으로 42명 하향, Product는 동료 리뷰·임팩트 반영으로 충족에서 탁월로 6명 상향 조정되었습니다. 조정 후 전사 탁월 비율은 16%로, 가이드라인(15%) 대비 +1%p 수준입니다. 다음 사이클 캘리브레이션 시 참조 기준으로 활용하세요.',
};

/* ── 탭 E 피평가자 통합 요약 (dashboard-reviewee.html) ── */
/** 1,000명 — 정다은(시안에서 고른 사람)이 맨 앞. 요약 상태는 고정 난수로 약 12%만 검토 완료. */
const GRADE_LABEL_OF = { exceeds: '탁월', meets: '충족', below: '미흡' };
export const INTEGRATED = [EMPLOYEE_BY_ID.u3, ...EMPLOYEES.filter((e) => e.id !== 'u3')].map((e) => ({
  memberId: e.id,
  name: e.name,
  dept: e.team ? `${e.department} · ${e.team}` : e.department,
  gradeLabel: GRADE_LABEL_OF[e.gradeKey],
  summaryStatus: e.id === 'u3' || e.dice[3] < 0.12 ? 'reviewed' : 'none',
}));
export const MEMBER_DETAIL = {
  memberId: 'u3',
  name: '정다은',
  dept: 'Data · Data Engineering',
  gradeLabel: '탁월',
  integratedSummary: {
    status: 'reviewed',
    selfSummary:
      '이번 반기 데이터 파이프라인 신뢰도를 94%까지 개선했습니다. OKR 달성률 91%로 목표를 초과 달성했으며, 팀 KPI 기준 수립에 주도적으로 참여했습니다.',
    peerSummary:
      "동료 4명 모두 꼼꼼한 문서화 습관과 데이터 기반 소통 방식을 강점으로 꼽았습니다. '협업 및 합의 도출 능력'이 평균 4.7/5로 가장 높게 평가되었습니다.",
    managerSummary:
      '업적과 역량 양면에서 기대를 초과했습니다. 헬스체크 데이터 파이프라인 설계 완료가 특히 인상적이었으며, 기술 리드십 역할 확대를 권장합니다.',
  },
  self: { submitted: true, answers: [] },
  peer: { count: 4, answers: [] },
  manager: { submitted: true, gradeLabel: '탁월', answers: [] },
  calibration: {
    adjusted: false,
    finalGradeLabel: '탁월',
    history: [{ fromLabel: '탁월', toLabel: '탁월', note: '매니저 등급 그대로 확정. 캘리브레이션 위원회 의견: 전사 탁월 비율 이내이며 근거 충분.' }],
  },
};

/* ── 탭 F 경영진 대시보드 (dashboard-exec.html) ── */
export const EXEC_SUMMARY = {
  hasCompetencyItems: true,
  competencyAvg: 3.8,
  competencyScaleMax: 5,
  workAchievementAvg: 4.1,
  workAchievementScaleMax: 5,
};
/**
 * 9블록 — 승진 판단을 받은 96명(Senior · Mid 가운데 등급 높은 순). 칸마다 인원은 원본 비율을 키운 값.
 * 가로 = 시급성(urgent · moderate · maintain), 세로 = 추천(recommended · not_yet · deferred).
 */
const NB_SIZES = { recommended: [8, 14, 6], not_yet: [9, 22, 15], deferred: [3, 9, 10] };
const nbPool = [
  EMPLOYEE_BY_ID.u1,
  EMPLOYEE_BY_ID.u2,
  EMPLOYEE_BY_ID.u3,
  ...EMPLOYEES.filter((e) => !e.isHead && !e.isLead && !['u1', 'u2', 'u3'].includes(e.id) && e.jobLevel !== 'Junior').sort(
    (a, b) => (a.gradeKey === b.gradeKey ? a.dice[3] - b.dice[3] : a.gradeKey === 'exceeds' ? -1 : b.gradeKey === 'exceeds' ? 1 : a.gradeKey === 'meets' ? -1 : 1),
  ),
];
let nbAt = 0;
const nbTake = (n) => nbPool.slice(nbAt, (nbAt += n)).map((e) => ({ memberId: e.id, name: e.name }));
export const NINE_BOX = {
  assessedCount: Object.values(NB_SIZES).flat().reduce((a, b) => a + b, 0),
  cells: Object.fromEntries(
    Object.entries(NB_SIZES).map(([y, [u, m, k]]) => [y, { urgent: nbTake(u), moderate: nbTake(m), maintain: nbTake(k) }]),
  ),
};
/** 승진 요청 — «추천 × 시급» 칸의 여덟 사람. 첫 줄(최현우)은 시안 문구 그대로. */
export const PROMOTION_REQUESTS = NINE_BOX.cells.recommended.urgent.map((m, i) => {
  const e = EMPLOYEE_BY_ID[m.memberId];
  return {
    memberId: e.id,
    memberName: e.name,
    dept: `${e.department} · ${e.team}`,
    requesterId: e.managerId,
    requesterName: e.managerName,
    status: 'submitted',
    evalHistorySummary: i === 0 ? '2024H2 충족, 2025H1 탁월, 2025H2 탁월, 2026H1 탁월. 3회 연속 탁월.' : '2025H1 충족, 2025H2 탁월, 2026H1 탁월. 2회 연속 탁월.',
    reviewBackground: i === 0 ? '시니어 엔지니어 역할 수행 2년 경과. 팀 기술 리드십 확립.' : `${e.jobLevel} 역할 수행 2년 경과. 팀 안에서 상위 직급 역할을 이미 맡고 있음.`,
    levelRoleExamples: i === 0 ? '헬스체크 파이프라인 신규 설계(단독), 주니어 2명 온보딩 주도, 분기 TechTalk 2회 발표.' : '분기 핵심 과제 단독 리드, 신규 입사자 온보딩 주도, 팀 간 협업 과제 조율.',
    additionalNotes: i === 0 ? '본인도 승진 준비됐다고 인지. 전 직장 대비 처우 갭 존재.' : '본인과 승진 기대치를 맞춘 상태.',
  };
});
export const FILTER_PRESETS = [
  { id: 'p1', name: '탁월 + 승진 추천', isShared: true },
  { id: 'p2', name: '부장급 전체', isShared: false },
];

/* ── 캘리브레이션 워크스페이스 (calibration-workspace.html) ── */
/**
 * 세션 14개 — 위자드 위원회(COMMITTEE_SEEDS)와 같은 묶음: 본부 12(팀원) + 팀장급 + 경영진. 대상 수는 명단에서 센다.
 * 상태 · 내 역할은 원본 여섯 줄의 섞임(진행 중 · 완료, 위원장 · 위원 · 없음)을 열네 줄로 늘린 것.
 */
const SESSION_STATE = [
  ['in_progress', 'chair'], ['in_progress', 'member'], ['closed', null], ['in_progress', 'member'], ['in_progress', null], ['closed', null],
  ['in_progress', null], ['closed', 'member'], ['in_progress', null], ['closed', null], ['in_progress', null], ['in_progress', null],
  ['in_progress', 'chair'], ['in_progress', null],
];
const sessionMembers = (c) =>
  EMPLOYEES.filter(
    (e) => (c.added ?? []).includes(e.id) || ((c.depts.length === 0 || c.depts.includes(e.hrDepartment)) && c.jobLevels.includes(e.jobLevel)),
  );
export const CALIB_SESSIONS = COMMITTEE_SEEDS.map((c, i) => {
  const division = ORG_DIVISIONS.find((d) => d.id === c.key);
  return {
    id: `s${i + 1}`,
    name: c.name,
    status: SESSION_STATE[i][0],
    myRole: SESSION_STATE[i][1],
    scope: division ? { departments: [division.name] } : { jobLevels: c.key === 'leads' ? ['팀장'] : ['본부장'] },
    scheduledAt: `2026-0${i < 3 ? 4 : 5}-${String(i < 3 ? 28 + i : i - 2).padStart(2, '0')}T10:00:00`,
    memberCount: sessionMembers(c).length,
    committeeCount: c.members.length,
  };
});

/* 어필 인박스 — 앞의 세 건은 시안 문구 그대로(사람 · 세션은 명단에 맞춤), 뒤는 본부마다 한두 건씩 늘린 것. 대기 13 · 처리 4. */
const appealBase = (id, e, sessionName, from, to, extra) => ({
  id,
  status: 'pending',
  source: 'manager_appeal',
  memberName: e.name,
  job: e.jobTitle,
  team: e.team ?? '',
  sessionName,
  fromGradeLabel: GRADE_LABEL_OF[from],
  toGradeLabel: GRADE_LABEL_OF[to],
  raisedByName: e.managerName,
  currentGradeKey: to,
  currentGradeLabel: GRADE_LABEL_OF[to],
  ...extra,
});
const APPEAL_REASONS = [
  '분기 핵심 과제를 일정 안에 마쳤고 협업 부서 평가도 좋았습니다. 위원회 조정 전 등급이 맞다고 봅니다.',
  '상반기 조직 개편으로 담당 범위가 두 번 바뀌었습니다. 바뀐 범위 기준으로 다시 봐 주시길 요청합니다.',
  '목표 지표는 미달했지만 외부 요인(계약 지연)이 컸습니다. 과정 기여를 반영해 주시길 요청합니다.',
  '팀 안 상대 비교에서 밀렸지만 절대 기준으로는 기대 수준을 채웠습니다.',
];
const generatedAppeals = ORG_DIVISIONS.flatMap((d, di) => {
  const pool = EMPLOYEES.filter((e) => e.department === d.name && !e.isHead && !e.isLead && !/^u\d+$/.test(e.id) && e.gradeKey !== 'exceeds');
  return pool.slice(0, di % 3 === 0 ? 2 : 1).map((e, k) => {
    const n = di * 2 + k;
    const to = e.gradeKey;
    const from = to === 'below' ? 'meets' : 'exceeds';
    const decided = n % 5 === 4;
    return appealBase(`g${n}`, e, `${d.name} 전체 캘리브레이션`, from, to, {
      status: decided ? (n % 2 ? 'accepted' : 'rejected') : 'pending',
      source: n % 4 === 3 ? 'member_objection' : 'manager_appeal',
      createdAt: `2026-05-${String(2 + (n % 12)).padStart(2, '0')}T${String(9 + (n % 8)).padStart(2, '0')}:20:00`,
      ...(n % 4 === 3 ? { objection: { dueAt: '2026-05-24' } } : {}),
      reason: APPEAL_REASONS[n % APPEAL_REASONS.length],
      gradeTrend: [{ cycleName: '2025 하반기', gradeLabel: GRADE_LABEL_OF[from] }, { cycleName: '2026 상반기', gradeLabel: GRADE_LABEL_OF[to] }],
      sessionDistribution: [{ gradeKey: 'exceeds', label: '탁월', count: 12 }, { gradeKey: 'meets', label: '충족', count: 54 }, { gradeKey: 'below', label: '미흡', count: 10 }],
    });
  });
});
const A3_MEMBER = EMPLOYEES.find((e) => e.hrDepartment === 'Engineering/Frontend' && !e.isLead && e.id !== 'u4');
export const GRADE_APPEALS = [
  { id: 'a1', status: 'pending', source: 'manager_appeal', memberName: '박민준', job: 'Backend Engineer', team: 'Backend', sessionName: 'Engineering 전체 캘리브레이션', fromGradeLabel: '충족', toGradeLabel: '미흡', raisedByName: EMPLOYEE_BY_ID.u2.managerName, createdAt: '2026-04-28T17:40:00',
    // 재검토 창 판단 자료(데모) — 어필 사유 · 지난 등급 · 이 세션 분포
    reason: '2분기 결제 장애 대응을 혼자 맡아 일정이 밀렸고, 그 사정이 1차 평가에 반영되지 않았습니다. 장애 뒤 재발 방지 작업까지 마쳐 충족 유지가 맞다고 봅니다.',
    currentGradeKey: 'below', currentGradeLabel: '미흡',
    gradeTrend: [{ cycleName: '2025 상반기', gradeLabel: '충족' }, { cycleName: '2025 하반기', gradeLabel: '충족' }, { cycleName: '2026 상반기', gradeLabel: '미흡' }],
    sessionDistribution: [{ gradeKey: 'exceeds', label: '탁월', count: 2 }, { gradeKey: 'meets', label: '충족', count: 7 }, { gradeKey: 'below', label: '미흡', count: 1 }] },
  { id: 'a2', status: 'pending', source: 'manager_appeal', memberName: '정다은', job: 'Data Engineer', team: 'Data Engineering', sessionName: 'Data 전체 캘리브레이션', fromGradeLabel: '탁월', toGradeLabel: '충족', raisedByName: EMPLOYEE_BY_ID.u3.managerName, createdAt: '2026-04-29T18:20:00',
    reason: '신규 데이터 파이프라인 전환을 주도했지만 지표 목표의 절반만 달성했습니다. 위원회 조정으로 충족이 된 결과를 그대로 유지해 주시길 요청합니다.',
    currentGradeKey: 'meets', currentGradeLabel: '충족',
    gradeTrend: [{ cycleName: '2025 하반기', gradeLabel: '탁월' }, { cycleName: '2026 상반기', gradeLabel: '충족' }],
    sessionDistribution: [{ gradeKey: 'exceeds', label: '탁월', count: 6 }, { gradeKey: 'meets', label: '충족', count: 30 }, { gradeKey: 'below', label: '미흡', count: 6 }] },
  { id: 'a3', status: 'pending', source: 'member_objection', memberName: A3_MEMBER.name, job: A3_MEMBER.jobTitle, team: 'Frontend', sessionName: 'Engineering 전체 캘리브레이션', fromGradeLabel: '충족', toGradeLabel: '미흡', createdAt: '2026-05-14T10:12:00', objection: { dueAt: '2026-05-24' } },
  ...generatedAppeals,
];

/* ── 리포트 검수 (report-review.html) ── */
/** 검수 줄 1,000 — 앞의 세 줄(박민준 · 최현우 · 정다은)은 시안 상태 그대로, 나머지는 고정 난수로 상태를 나눈다. */
const ORIGINAL_QUEUE = {
  u2: { status: 'pending', peerRefinementStatus: 'refined', peerRefinementUnchanged: true },
  u1: { status: 'pending', peerRefinementStatus: 'needs_hr_review', unresolvedPeerRefinements: 1 },
  u3: { status: 'leader_approved', canApprove: true, aiGenerated: true, peerRefinementStatus: 'refined', peerRefinementUnchanged: true, pendingAiSummaries: 2, aiSummaryTargets: 3 },
};
const queueState = (e) => {
  const [, , a, r] = e.dice;
  const status = a < 0.44 ? 'pending' : a < 0.46 ? 'leader_rejected' : a < 0.8 ? 'leader_approved' : 'hr_approved';
  const refine =
    r < 0.72 ? { peerRefinementStatus: 'refined', peerRefinementUnchanged: true }
    : r < 0.82 ? { peerRefinementStatus: 'needs_hr_review', unresolvedPeerRefinements: 1 }
    : r < 0.92 ? { peerRefinementStatus: 'pending' }
    : r < 0.95 ? { peerRefinementStatus: 'failed' }
    : { peerRefinementStatus: 'refined' };
  return { status, ...(status === 'leader_approved' ? { canApprove: true } : {}), ...refine };
};
const queueRows = [EMPLOYEE_BY_ID.u2, EMPLOYEE_BY_ID.u1, EMPLOYEE_BY_ID.u3, ...EMPLOYEES.filter((e) => !['u1', 'u2', 'u3'].includes(e.id))].map((e) => ({
  memberId: e.id,
  name: e.name,
  department: e.team ? `${e.department} · ${e.team}` : e.department,
  gradeKey: e.gradeKey,
  leaderName: e.managerName ?? '—',
  ...(ORIGINAL_QUEUE[e.id] ?? queueState(e)),
}));
const queueCount = (st) => queueRows.filter((r) => r.status === st).length;
export const REPORT_QUEUE = {
  rows: queueRows,
  counts: {
    pending: queueCount('pending'),
    leaderRejected: queueCount('leader_rejected'),
    execPending: 0,
    leaderApproved: queueCount('leader_approved'),
    hrApproved: queueCount('hr_approved'),
    sent: 0,
  },
  canSend: true,
  canReject: true,
  canApproveAsLeader: false,
  canEditSections: true,
};
export const SEND_CHANNELS = {
  options: [
    { id: 'in_app', label: '앱 알림', locked: true },
    { id: 'email', label: '이메일' },
    { id: 'slack', label: 'Slack' },
  ],
  defaults: ['in_app', 'email'],
};

/* ── 외부 데이터 (external-data.html) ── */
export const EXTERNAL_UPLOADS = [
  { id: 'x1', period: '2025 H2 성과 평가 결과', source: '레몬베이스', memberCount: 962, uploadedAt: '2026-01-15' },
  { id: 'x2', period: '2025 H1 성과 평가 결과', source: '레몬베이스', memberCount: 948, uploadedAt: '2025-07-10' },
];
export const EXTERNAL_SETTINGS = {
  matchKey: 'email',
  matchKeyOptions: [
    { value: 'email', label: '이메일 (기본)' },
    { value: 'employeeNo', label: '사번' },
  ],
  nameFormat: 'nick_real',
  nameFormatOptions: [
    { value: 'nick_real', label: '닉네임 (본명) · 기본' },
    { value: 'real', label: '본명' },
    { value: 'nick', label: '닉네임' },
  ],
};

/* ── 템플릿 보관함 (template-library.html) ── */
export const TEMPLATE_DEFAULTS = [
  { type: 'self', typeLabel: '셀프 리뷰', name: '표준 셀프 리뷰 템플릿', state: 'default' },
  { type: 'peer', typeLabel: '동료 리뷰', name: '동료 리뷰 템플릿', state: 'default' },
  { type: 'upward', typeLabel: '상향 리뷰', name: '상향 리뷰 템플릿', state: 'assignable' },
  { type: 'leader', typeLabel: '하향 리뷰', name: '하향 리뷰 세분화 템플릿 (5단계)', state: 'default' },
];
export const TEMPLATES = [
  {
    id: 't1', name: '표준 셀프 리뷰 템플릿', isDefault: true, version: 'v2', author: 'HR 김지원', updatedAt: '2026.06.02',
    type: 'self', typeLabel: '셀프 리뷰', preset: '중간형', composition: '항목 9개 · 등급 3단계',
    usage: '3개 사이클에서 사용', lastUsed: '최근 2026년 상반기 정기 평가 (2026.06.14)',
  },
  {
    id: 't2', name: '하향 리뷰 세분화 템플릿 (5단계)', isDefault: true, author: 'HR 김지원', updatedAt: '2026.01.22',
    type: 'leader', typeLabel: '하향 리뷰', preset: '세분화형', composition: '항목 14개 · 등급 5단계',
    usage: '2개 사이클에서 사용', lastUsed: '최근 2026년 상반기 정기 평가 (2026.06.14)',
  },
  {
    id: 't3', name: '동료 리뷰 템플릿', isDefault: true, author: 'HR 김지원', updatedAt: '2026.04.10',
    type: 'peer', typeLabel: '동료 리뷰', preset: '간소형', composition: '항목 2개 · 등급 3단계', compositionSub: '절대 평가',
    usage: '1개 사이클에서 사용', lastUsed: '최근 2025년 하반기 정기 평가 (2025.12.20)',
  },
  {
    id: 't4', name: '상향 리뷰 템플릿', author: 'HR 김지원', updatedAt: '2026.04.12',
    type: 'upward', typeLabel: '상향 리뷰', preset: '간소형', composition: '항목 2개 · 등급 3단계', compositionSub: '절대 평가',
    usage: null, lastUsed: null,
  },
];
export const TEMPLATE_ARCHIVED_COUNT = 1;

/* ── 리포트 검수 split 배치의 본문 미리보기 (report-review.html 정다은) ── */
export const REPORT_PREVIEWS = {
  u3: {
    summary:
      '2026년 상반기 정다은 님은 데이터 분석 팀의 핵심 기여자로, OKR 달성률 91%를 기록하며 팀 목표 달성에 결정적으로 기여했습니다. 헬스체크 평균 8.8점으로 팀 내 가장 안정적인 컨디션을 유지했으며, 12일 연속 데일리 스니핏 작성으로 투명한 업무 공유 문화를 선도했습니다.',
    highlights: [
      { text: '레드플래그 탐지 알고리즘 정확도 94% 달성', source: '데일리 스니핏 3/11' },
      { text: '팀 KPI 기준 수립 및 전원 합의 도출', source: '원온원 3/6' },
      { text: '헬스체크 데이터 파이프라인 설계 완료', source: '스니핏 3/8' },
    ],
    strengths: ['데이터 기반 의사결정 역량', '일관된 업무 투명성', '협업 및 합의 도출 능력'],
    growth: ['기술 리드십 역할 경험 확대', '외부 데이터 포맷 표준화 주도'],
    peerSummary: '동료들은 정다은 님의 꼼꼼한 문서화 습관과 데이터 기반 소통 방식을 높이 평가했습니다.',
    peerKicker: '익명 종합 · 작성자 비공개',
    aiOnly: [
      {
        id: 'q3',
        title: '함께 일하며 아쉬웠던 점',
        tag: 'AI 요약 · 응답 4건',
        state: 'ready',
        text: '일정이 몰리는 시기에 진행 상황 공유가 늦어져 협업 부서가 기다리는 일이 있었다는 의견이 여러 건 있었습니다. 작업 범위를 미리 나눠 알려 주면 좋겠다는 제안이 이어졌습니다.',
      },
      { id: 'q5', title: '이 동료에게 바라는 한 가지', who: '이서연 · 박도윤 · 최민재', state: 'empty' },
      { id: 'q7', title: '갈등 상황에서의 태도', state: 'failed' },
    ],
  },
};

/* ── 캘리브레이션 워크스페이스 세션을 연 상태 (calibration-workspace.html session-* · Engineering 전체 캘리브레이션) ── */
const T = (k) => ({ exceeds: { score: 3, gradeLabel: '탁월' }, meets: { score: 2, gradeLabel: '충족' }, below: { score: 1, gradeLabel: '미흡' } })[k] ?? null;
const trend = (...ks) => ks.map((k, i) => (k ? { cycleName: ['2024 상반기', '2024 하반기', '2025 상반기', '2025 하반기'][i], ...T(k) } : null));
const calibRow = (memberId, name, job, team, leaderName, jobLevel, level, hireDate, promotedAt, gradeKey, tr, extra = {}) => ({
  memberId, name, job, team, leaderName, jobLevel, level, hireDate, promotedAt,
  currentGradeKey: gradeKey, currentGradeLabel: GRADE_LABELS[gradeKey], calibratedGradeKey: null,
  gradeTrend: tr, okrAchievementPct: null, ...extra,
});
const KR_LEVEL = { Junior: ['사원', 'L2'], Mid: ['대리', 'L3'], Senior: ['과장', 'L4'], Lead: ['차장', 'L5'], Director: ['부장', 'L6'] };
const ENG_MEMBERS = EMPLOYEES.filter((e) => e.department === 'Engineering' && !e.isHead && !e.isLead && !['u1', 'u2', 'u4'].includes(e.id));
export const CALIB_TABLE = {
  session: { id: 's1', name: 'Engineering 전체 캘리브레이션', status: 'in_progress', scope: { departments: ['Engineering'] }, canCalibrate: true },
  orderedGrades: [
    { gradeKey: 'exceeds', label: '탁월', score: 3, guidelinePct: 15 },
    { gradeKey: 'meets', label: '충족', score: 2, guidelinePct: 70 },
    { gradeKey: 'below', label: '미흡', score: 1, guidelinePct: 15 },
  ],
  excludedCount: 0,
  canExportCsv: true,
  // Engineering 전체 캘리브레이션의 대상 — Engineering 팀원(팀장 · 본부장 제외). 앞의 세 줄은 시안 사람(박민준 · 최현우 · 이서연).
  rows: [EMPLOYEE_BY_ID.u2, EMPLOYEE_BY_ID.u1, EMPLOYEE_BY_ID.u4, ...ENG_MEMBERS].map((e) => {
    const lv = KR_LEVEL[e.jobLevel];
    const prev = e.gradeKey === 'exceeds' ? ['meets', 'exceeds', 'exceeds', 'exceeds'] : e.gradeKey === 'below' ? ['meets', 'below', 'meets', 'below'] : ['meets', 'meets', 'meets', 'meets'];
    const fresh = e.hireDate >= '2024-01-01';
    return calibRow(
      e.id, e.name, e.jobTitle, e.team, e.managerName, lv[0], lv[1], e.hireDate,
      e.dice[1] < 0.35 ? `${Math.max(2021, Number(e.hireDate.slice(0, 4)) + 2)}-0${1 + Math.floor(e.dice[2] * 9)}-01` : null,
      e.gradeKey, trend(...(fresh ? [null, null, prev[2], prev[3]] : prev)),
      e.gradeKey === 'exceeds' && e.dice[3] < 0.5 ? { promotionStatus: 'recommended' } : {},
    );
  }),
};
/* 세션 표 위 프리셋 칩 (calibration-workspace.html .cw-presets) */
export const CALIB_PRESETS = [
  { id: 'cp1', name: '탁월 + 승진 추천', isShared: true, filterConditions: {} },
  { id: 'cp2', name: '수습 제외', isShared: true, filterConditions: {} },
  { id: 'cp3', name: '결제 스쿼드만', isShared: false, filterConditions: {} },
];

/* ── 템플릿 미리보기 패널 (template-library.html ?modal=preview) ── */
const TPL_GRADES = [
  { name: '탁월', desc: '기대를 초과하는 성과를 달성함', ratio: 15 },
  { name: '충족', desc: '기대에 부합하는 성과를 달성함', ratio: 70 },
  { name: '미흡', desc: '기대에 미달하는 성과를 보임', ratio: 15 },
];
const q = (text, kind, ai = false) => ({ text, kind, ai, kindLabel: { text: '서술형', grade: '등급 라벨', score: '점수형' }[kind] });
export const TEMPLATE_PREVIEWS = {
  t1: {
    desc: '셀프 리뷰용 · 중간형 · v2',
    sections: [
      { title: '성과 (What)', items: [q('이번 기간 주요 성과를 서술해주세요.', 'text', true), q('OKR/KR 달성도에 대한 코멘트를 작성해주세요.', 'grade', true)] },
      { title: '역량 (How)', items: [q('주도성 / 오너십', 'score'), q('협업 · 커뮤니케이션', 'score'), q('실행력', 'score')] },
      { title: '성장 (Growth)', items: [q('강점', 'text', true), q('성장 영역', 'text', true), q('성장 가능성', 'score')] },
      { title: '최종 등급 결정', items: [q('최종 등급을 선택하세요.', 'grade')] },
    ],
    grades: TPL_GRADES,
    gradeMode: '절대 평가',
    usage: ['2026년 상반기 정기 평가 · 2026.06.14 · 사용 시점 v2', '2025년 하반기 정기 평가 · 2025.12.20 · 사용 시점 v1', '2025년 상반기 정기 평가 · 2025.06.18 · 사용 시점 v1'],
  },
  t4: {
    desc: '상향 리뷰용 · 간소형',
    sections: [{ items: [q('이번 기간 종합 코멘트를 작성해주세요.', 'text', true), q('최종 등급을 선택하세요.', 'grade')] }],
    grades: TPL_GRADES,
    gradeMode: '절대 평가',
    usage: [],
  },
};

/*
 * 캘리브레이션 세션 표 [+] 펼침 상세 — spec-calibration §4.5 «대상자 정보 박스»(2026-12-09 사용자 지적 «펼쳐지긴 하는데 아무 정보가 없다»).
 * 맨 위 사람 카드(직급·레벨 변동) + 왼쪽 넓은 단(셀프 · 매니저 · 동료 · 상향 · 강점·보완) + 오른쪽 좁은 단(위원회 논의 · 변경 로그).
 * 답은 평가지 항목 이름 · 분류(성과 · 역량 · 성장) · 점수/만점 을 갖는다(§4.5 PW-2655 «답마다 질문 이름»).
 */
const qa = (order, category, label, score, text, extra = {}) => ({
  templateItemId: `q${order}`, itemOrder: order, itemCategory: category, itemLabel: label,
  score, scaleMax: score == null ? undefined : 5, textAnswer: text, ...extra,
});
const DETAIL_SEED = {
  u2: {
    self: ['결제 장애 대응을 맡아 재발 방지 작업까지 마쳤습니다. 다만 2분기 신규 API 일정이 3주 밀렸습니다.', '장애 대응 회고를 문서로 남겨 팀 런북을 만들었습니다.', '대규모 트래픽 설계 경험을 더 쌓고 싶습니다.'],
    manager: ['장애 대응은 훌륭했지만 본 업무 일정 지연이 컸습니다. 기대 수준은 충족입니다.', '침착하고 문서화가 꼼꼼합니다.', '일정 리스크를 더 일찍 알리는 연습이 필요합니다.'],
    scores: [3, 4], peer: ['장애 때 끝까지 함께 남아 원인을 찾아 줬습니다.', '리뷰 코멘트가 구체적이라 배울 점이 많습니다.'],
    upward: [],
    history: [{ at: '2024-09-01', fromPosition: '사원 · L2', toPosition: '대리 · L3', note: '승급' }],
    comments: [{ id: 'm1', authorName: '민현식', createdAt: '2026-04-28T10:20:00', body: '장애 대응 기여를 감안하면 충족 유지가 맞다고 봅니다.' }],
  },
  u1: {
    self: ['헬스체크 파이프라인을 새로 설계해 장애 탐지 시간을 40% 줄였습니다.', '주니어 2명의 온보딩을 맡았습니다.', '시니어로서 기술 방향을 정하는 역할을 더 하고 싶습니다.'],
    manager: ['기대를 크게 넘었습니다. 팀 기술 리드 역할을 이미 하고 있습니다.', '설계 리뷰를 주도하고 합의를 잘 이끕니다.', '여러 팀이 얽힌 일에서 우선순위 조율을 더 맡겨 볼 만합니다.'],
    scores: [5, 5], peer: ['설계 문서가 명확해서 바로 따라 구현할 수 있었습니다.', '어려운 질문에도 늘 시간을 내 줍니다.', '회의를 짧고 결론 있게 끝냅니다.'],
    upward: [{ text: '방향을 분명히 말해 주고 막히면 바로 같이 봐 줍니다.', authorName: null }],
    history: [{ at: '2025-01-01', fromPosition: '대리 · L3', toPosition: '과장 · L4', note: '승급' }],
    comments: [{ id: 'm2', authorName: '민현식', createdAt: '2026-04-28T10:32:00', body: '3회 연속 탁월 — 승진 검토 대상으로 올립니다.' }, { id: 'm3', authorName: '오세훈', createdAt: '2026-04-28T10:41:00', body: '동의합니다. 팀 간 조율 사례를 승진 사유에 함께 적어 주세요.' }],
  },
  u4: {
    self: ['디자인 시스템 컴포넌트 12개를 옮겼습니다.', '코드 리뷰를 빠르게 돌려 팀 머지 시간을 줄였습니다.', '접근성 지식을 더 깊게 쌓고 싶습니다.'],
    manager: ['입사 첫해로 기대 수준을 충분히 채웠습니다.', '배우는 속도가 빠르고 질문을 잘 합니다.', '작업 범위를 스스로 나누는 연습이 필요합니다.'],
    scores: [3, 4], peer: ['PR 설명이 친절합니다.'], upward: [],
    history: [],
    comments: [],
  },
};
const fallbackSeed = (row) => ({
  self: [`${row.job}로서 반기 목표를 계획대로 마쳤습니다.`, '팀 안 협업 요청에 빠르게 답했습니다.', '다음 반기에는 맡는 범위를 넓히고 싶습니다.'],
  manager: [`${row.currentGradeLabel} 수준의 성과를 냈습니다.`, '맡은 일을 꾸준히 끝까지 해냅니다.', '주도적으로 문제를 꺼내는 일을 늘리면 좋겠습니다.'],
  scores: row.currentGradeKey === 'exceeds' ? [5, 4] : row.currentGradeKey === 'below' ? [2, 3] : [3, 3],
  peer: ['함께 일하기 편한 동료입니다.'], upward: [],
  // 입사는 화면이 입사일로 첫 줄을 그린다 — 이전 직급을 모르는 나머지 데모 대상자는 이력을 비운다
  history: [],
  comments: [],
});
const PEER_AUTHORS = ENG_MEMBERS.slice(0, 3).map((e) => e.name);
export const CALIB_MEMBER_DETAILS = Object.fromEntries(
  CALIB_TABLE.rows.map((row) => {
    const s = DETAIL_SEED[row.memberId] ?? fallbackSeed(row);
    const answersOf = (texts, scores) => [
      qa(1, 'work_achievement', '이번 반기 핵심 성과', scores?.[0] ?? null, texts[0]),
      qa(2, 'competency', '협업 · 소통', scores?.[1] ?? null, texts[1], { growthType: 'strength' }),
      qa(3, 'growth', '다음 반기 성장 목표', null, texts[2], { growthType: 'improvement' }),
    ];
    return [row.memberId, {
      memberId: row.memberId,
      name: row.name,
      self: { submitted: true, answers: answersOf(s.self) },
      manager: { submitted: true, gradeLabel: row.currentGradeLabel, answers: answersOf(s.manager, s.scores) },
      peer: { count: s.peer.length, answers: s.peer.map((t, i) => qa(10 + i, 'competency', '함께 일하며 본 강점', null, t, { authorName: PEER_AUTHORS[i] })) },
      upward: { answers: s.upward.map((u, i) => qa(20 + i, 'competency', '리더십 · 방향 제시', null, u.text, { authorName: u.authorName })) },
      assignmentHistory: s.history,
      calibration: {
        adjusted: false,
        finalGradeLabel: row.currentGradeLabel,
        history: [{ fromLabel: row.currentGradeLabel, toLabel: row.currentGradeLabel, note: '1차(매니저) 등급으로 세션에 올라옴' }],
      },
      _comments: s.comments,
    }];
  }),
);
export const CALIB_COMMENTS_BY_MEMBER = Object.fromEntries(
  Object.entries(CALIB_MEMBER_DETAILS).map(([id, d]) => [id, d._comments]),
);
