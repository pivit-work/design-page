/**
 * 평가 데모 — 묶음 E(어드민 검수 · 외부 데이터 · 템플릿 보관함 · 대시보드 · 캘리브레이션) 데모 값.
 * 이름·숫자·문구는 design-agent `screens/eval/<화면>.html` 에 찍힌 값 그대로다(PLAN §3-E · §4).
 * 컴포넌트는 이 값을 직접 읽지 않는다 — 등록부(`admin-ops.jsx`)가 props 로 넘긴다.
 */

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
  { gradeKey: 'exceeds', label: '탁월', count: 16, pct: 16, guidelinePct: 15 },
  { gradeKey: 'meets', label: '충족', count: 70, pct: 70, guidelinePct: 70 },
  { gradeKey: 'below', label: '미흡', count: 14, pct: 14, guidelinePct: 15 },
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
export const LEADER_STATS = [
  { leaderId: 'l1', name: '커트', dept: 'Engineering', done: 36, total: 40, delayed: 0 },
  { leaderId: 'l2', name: '어니스트', dept: 'Product', done: 20, total: 22, delayed: 1 },
  { leaderId: 'l3', name: '황성현', dept: 'Design', done: 16, total: 18, delayed: 0 },
  { leaderId: 'l4', name: '정다은', dept: 'Data', done: 19, total: 20, delayed: 0 },
];

/* ── 탭 B 부서별 분석 (dashboard-dept.html) ── */
const gc = (e, m, b, total) => [
  { gradeKey: 'exceeds', label: '탁월', count: e, pct: Math.round((100 * e) / total) },
  { gradeKey: 'meets', label: '충족', count: m, pct: Math.round((100 * m) / total) },
  { gradeKey: 'below', label: '미흡', count: b, pct: Math.round((100 * b) / total) },
];
export const DEPT_STATS = [
  { dept: 'Engineering', total: 40, gradeCounts: gc(9, 27, 4, 40), avgAchieve: 88, deltaVsGuide: 8, competencyAvg: 3.7, workAchievementAvg: 4.0 },
  { dept: 'Product', total: 22, gradeCounts: gc(3, 16, 3, 22), avgAchieve: 79, deltaVsGuide: -1, competencyAvg: 3.7, workAchievementAvg: 4.0 },
  { dept: 'Design', total: 18, gradeCounts: gc(1, 14, 3, 18), avgAchieve: 74, deltaVsGuide: -9, competencyAvg: 3.7, workAchievementAvg: 4.0 },
  { dept: 'Data', total: 20, gradeCounts: gc(3, 13, 4, 20), avgAchieve: 83, deltaVsGuide: 0, competencyAvg: 3.7, workAchievementAvg: 4.0 },
];
export const DEPT_OUTLIERS = [{ dept: 'Engineering', grade: '탁월', actual: 23, guide: 15, delta: 8, severity: 'medium' }];

/* ── 탭 C 리더별 평가 패턴 (dashboard-leader.html) ── */
const ld = (e, m, b) => [
  { gradeKey: 'exceeds', label: '탁월', pct: e },
  { gradeKey: 'meets', label: '충족', pct: m },
  { gradeKey: 'below', label: '미흡', pct: b },
];
export const LEADER_PATTERNS = [
  { leaderId: 'l1', name: '커트', dept: 'Engineering', tendency: 'lenient', gradeDistribution: ld(23, 68, 9), calibUp: 2, calibDown: 0 },
  { leaderId: 'l3', name: '황성현', dept: 'Design', tendency: 'strict', gradeDistribution: ld(6, 78, 16), calibUp: 0, calibDown: 1 },
  { leaderId: 'l2', name: '어니스트', dept: 'Product', tendency: 'balanced', gradeDistribution: ld(14, 72, 14) },
  { leaderId: 'l4', name: '정다은', dept: 'Data', tendency: 'balanced', gradeDistribution: ld(15, 65, 20) },
];

/* ── 탭 D 캘리브레이션 결과 (dashboard-calib-result.html) ── */
export const CALIB_RESULT = {
  adjustedCount: 6,
  upwardCount: 1,
  downwardCount: 5,
  total: 100,
  before: [
    { gradeKey: 'exceeds', label: '탁월', count: 20, pct: 20 },
    { gradeKey: 'meets', label: '충족', count: 66, pct: 66 },
    { gradeKey: 'below', label: '미흡', count: 14, pct: 14 },
  ],
  after: [
    { gradeKey: 'exceeds', label: '탁월', count: 16, pct: 16 },
    { gradeKey: 'meets', label: '충족', count: 70, pct: 70 },
    { gradeKey: 'below', label: '미흡', count: 14, pct: 14 },
  ],
  afterExcellentGuidelinePct: 15,
  adjustments: [
    { fromGradeKey: 'exceeds', toGradeKey: 'meets', count: 5 },
    { fromGradeKey: 'meets', toGradeKey: 'exceeds', count: 1 },
  ],
  summary:
    '이번 사이클 캘리브레이션 결과 총 6건이 조정되었습니다 (상향 1 · 하향 5). Engineering·Data 부서 탁월 비율 과다로 탁월 → 충족 5명 하향, Product는 동료 리뷰·임팩트 반영으로 충족 → 탁월 1명 상향 조정되었습니다. 조정 후 전사 탁월 비율은 18%로, 가이드라인(15%) 대비 +3%p 수준입니다. 다음 사이클 캘리브레이션 시 참조 기준으로 활용하세요.',
};

/* ── 탭 E 피평가자 통합 요약 (dashboard-reviewee.html) ── */
export const INTEGRATED = [
  { memberId: 'u3', name: '정다은', dept: 'Data', gradeLabel: '탁월', summaryStatus: 'reviewed' },
  { memberId: 'u5', name: '김서연', dept: 'Design', gradeLabel: '미흡', summaryStatus: 'none' },
  { memberId: 'u2', name: '박민준', dept: 'Engineering', gradeLabel: '충족', summaryStatus: 'none' },
  { memberId: 'u4', name: '이준혁', dept: 'Engineering', gradeLabel: '충족', summaryStatus: 'none' },
  { memberId: 'u1', name: '최현우', dept: 'Engineering', gradeLabel: '탁월', summaryStatus: 'none' },
];
export const MEMBER_DETAIL = {
  memberId: 'u3',
  name: '정다은',
  dept: 'Data',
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
const nb = (...names) => names.map((name) => ({ memberId: name, name }));
export const NINE_BOX = {
  assessedCount: 10,
  cells: {
    recommended: { urgent: nb('최현우', '박민준'), moderate: nb('정다은'), maintain: [] },
    not_yet: { urgent: nb('이준혁'), moderate: nb('김서연', '어니스트'), maintain: nb('커트') },
    deferred: { urgent: [], moderate: nb('황성현'), maintain: nb('정다은2') },
  },
};
export const PROMOTION_REQUESTS = [
  {
    memberId: '최현우',
    memberName: '최현우',
    dept: 'Engineering',
    requesterId: 'u9',
    requesterName: '민현식',
    status: 'submitted',
    evalHistorySummary: '2024H2 충족 → 2025H1 탁월 → 2025H2 탁월 → 2026H1 탁월. 3회 연속 탁월.',
    reviewBackground: '시니어 엔지니어 역할 수행 2년 경과. 팀 기술 리드십 확립.',
    levelRoleExamples: '헬스체크 파이프라인 신규 설계(단독), 주니어 2명 온보딩 주도, 분기 TechTalk 2회 발표.',
    additionalNotes: '본인도 승진 준비됐다고 인지. 전 직장 대비 처우 갭 존재.',
  },
];
export const FILTER_PRESETS = [
  { id: 'p1', name: '탁월 + 승진 추천', isShared: true },
  { id: 'p2', name: '부장급 전체', isShared: false },
];

/* ── 캘리브레이션 워크스페이스 (calibration-workspace.html) ── */
export const CALIB_SESSIONS = [
  { id: 's1', name: 'Engineering 전체 캘리브레이션', status: 'in_progress', myRole: 'chair', scope: { departments: ['Engineering'] }, scheduledAt: '2026-04-28T10:00:00', memberCount: 40, committeeCount: 3 },
  { id: 's2', name: 'Product × Data 캘리브레이션', status: 'in_progress', myRole: 'member', scope: { departments: ['Product', 'Data'] }, scheduledAt: '2026-04-29T10:00:00', memberCount: 42, committeeCount: 3 },
  { id: 's3', name: '경영진 캘리브레이션', status: 'closed', myRole: null, scope: {}, scheduledAt: '2026-04-30T10:00:00', memberCount: 12, committeeCount: 2 },
  { id: 's4', name: '프런트엔드 팀장급 캘리브레이션', status: 'in_progress', myRole: 'chair', scope: { departments: ['Engineering'], jobLevels: ['팀장'] }, scheduledAt: '2026-05-04T10:00:00', memberCount: 12, committeeCount: 2 },
  { id: 's5', name: '프런트엔드 디렉터급 캘리브레이션', status: 'in_progress', myRole: 'member', scope: { departments: ['Engineering'], jobLevels: ['디렉터'] }, scheduledAt: '2026-05-05T10:00:00', memberCount: 6, committeeCount: 3 },
  { id: 's6', name: 'CTO 전체 캘리브레이션', status: 'in_progress', myRole: null, scope: {}, scheduledAt: '2026-05-06T10:00:00', memberCount: 45, committeeCount: 2 },
];
export const GRADE_APPEALS = [
  { id: 'a1', status: 'pending', source: 'manager_appeal', memberName: '박민준', job: '백엔드 엔지니어', team: '', sessionName: 'Engineering 전체 캘리브레이션', fromGradeLabel: '충족', toGradeLabel: '미흡', raisedByName: '커트', createdAt: '2026-04-28T17:40:00' },
  { id: 'a2', status: 'pending', source: 'manager_appeal', memberName: '정다은', job: '프로덕트 매니저', team: '', sessionName: 'Product × Data 캘리브레이션', fromGradeLabel: '탁월', toGradeLabel: '충족', raisedByName: '제인', createdAt: '2026-04-29T18:20:00' },
  { id: 'a3', status: 'pending', source: 'member_objection', memberName: '오태양', job: '프론트엔드 엔지니어', team: '', sessionName: 'Engineering 전체 캘리브레이션', fromGradeLabel: '충족', toGradeLabel: '미흡', createdAt: '2026-05-14T10:12:00', objection: { dueAt: '2026-05-24' } },
];

/* ── 리포트 검수 (report-review.html) ── */
export const REPORT_QUEUE = {
  rows: [
    { memberId: 'u2', name: '박민준', department: 'Engineering', gradeKey: 'meets', leaderName: '커트', status: 'pending', peerRefinementStatus: 'refined', peerRefinementUnchanged: true },
    { memberId: 'u1', name: '최현우', department: 'Engineering', gradeKey: 'exceeds', leaderName: '커트', status: 'pending', peerRefinementStatus: 'needs_hr_review', unresolvedPeerRefinements: 1 },
    { memberId: 'u3', name: '정다은', department: 'Data', gradeKey: 'exceeds', leaderName: '정다은', status: 'leader_approved', canApprove: true, aiGenerated: true, peerRefinementStatus: 'refined', peerRefinementUnchanged: true, pendingAiSummaries: 2, aiSummaryTargets: 3 },
    { memberId: 'u4', name: '이준혁', department: 'Engineering', gradeKey: 'meets', leaderName: '커트', status: 'pending', peerRefinementStatus: 'pending' },
    { memberId: 'u5', name: '김서연', department: 'Design', gradeKey: 'below', leaderName: '황성현', status: 'pending', peerRefinementStatus: 'failed' },
    { memberId: 'u6', name: '오태양', department: 'Engineering', gradeKey: 'meets', leaderName: '커트', status: 'pending', peerRefinementStatus: 'needs_hr_review', unresolvedPeerRefinements: 1 },
  ],
  counts: { pending: 5, leaderRejected: 0, execPending: 0, leaderApproved: 1, hrApproved: 0, sent: 0 },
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
  { id: 'x1', period: '2025 H2 성과 평가 결과', source: '레몬베이스', memberCount: 22, uploadedAt: '2026-01-15' },
  { id: 'x2', period: '2025 H1 성과 평가 결과', source: '레몬베이스', memberCount: 20, uploadedAt: '2025-07-10' },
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
export const CALIB_TABLE = {
  session: { id: 's1', name: 'Engineering 전체 캘리브레이션', status: 'in_progress', scope: { departments: ['Engineering'] }, canCalibrate: true },
  orderedGrades: [
    { gradeKey: 'exceeds', label: '탁월', score: 3, guidelinePct: 15 },
    { gradeKey: 'meets', label: '충족', score: 2, guidelinePct: 70 },
    { gradeKey: 'below', label: '미흡', score: 1, guidelinePct: 15 },
  ],
  excludedCount: 0,
  canExportCsv: true,
  rows: [
    calibRow('c1', '박민준', '백엔드 엔지니어', 'Engineering', '민현식', '대리', 'L3', '2023-03-01', '2024-09-01', 'meets', trend('meets', 'meets', 'meets', 'meets'), {}),
    calibRow('c2', '최현우', '백엔드 엔지니어', 'Engineering', '민현식', '과장', 'L4', '2022-07-01', '2025-01-01', 'exceeds', trend('meets', 'exceeds', 'exceeds', 'exceeds'), { promotionStatus: 'recommended' }),
    calibRow('c3', '이준혁', '프론트엔드 엔지니어', 'Engineering', '민현식', '사원', 'L2', '2024-01-01', null, 'meets', trend(null, null, 'meets', 'meets'), {}),
    calibRow('c4', '김민준', '백엔드 엔지니어', 'Engineering', '민현식', '사원', 'L2', '2020-01-01', null, 'exceeds', trend('meets', 'exceeds', 'exceeds', 'exceeds'), { promotionStatus: 'recommended' }),
    calibRow('c5', '이수아', '프로덕트 오너', 'Product', '제이슨', '대리', 'L3', '2021-02-01', '2022-05-01', 'below', trend('meets', 'below', 'meets', 'below'), {}),
    calibRow('c6', '박시우', '프로덕트 디자이너', 'Design', '한예슬', '과장', 'L4', '2022-03-01', '2023-06-01', 'meets', trend(null, null, 'meets', 'meets'), { priorTenureArchived: true }),
    calibRow('c7', '최서연', '데이터 엔지니어', 'Data', '정다은', '차장', 'L5', '2023-04-01', null, 'meets', trend('meets', 'meets', 'meets', 'meets'), {}),
    calibRow('c8', '정지민', '재무 담당', 'Finance', '손예진', '부장', 'L6', '2024-05-01', '2025-08-01', 'meets', trend('meets', 'meets', 'meets', 'meets'), {}),
    calibRow('c9', '강채원', 'HR 제너럴리스트', 'HR', '김지원', '사원', 'L2', '2020-06-01', null, 'meets', trend('meets', 'meets', 'meets', 'meets'), {}),
    calibRow('c10', '조도윤', '운영 매니저', 'Operations', '신동엽', '대리', 'L3', '2021-07-01', null, 'meets', trend('meets', 'meets', 'meets', 'meets'), {}),
  ],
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
