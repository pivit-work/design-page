/**
 * 평가 데모 — 묶음 F(수시 피드백) 예시 값.
 * 원본 design-agent `screens/eval/feedback-{me,team,team-inbox,team-thread,admin}.html` 에 찍힌 이름·숫자·문구 그대로
 * (PLAN.md §3-F · §4.15 · §4.17-F1·F2). 캔버스는 이 값을 props 로만 받는다.
 */

export const PERIOD_OPTIONS = [
  { key: '2026-Q2', label: '2026년 2분기 (현재)', isCurrent: true },
  { key: '2026-Q1', label: '2026년 1분기' },
];

/* ── 내 피드백 (feedback-me.html) — 최현우 ── */
export const ME = { name: '최현우', role: 'Backend Engineer' };

export const MY_KRS = [
  { id: 'kr1', badge: 'KR1', title: '서비스 가동률 99.5% 달성', progress: 82 },
  { id: 'kr2', badge: 'KR2', title: '스프린트 완료율 90% 이상', progress: 71 },
  { id: 'kr3', badge: 'KR3', title: 'P0·P1 버그 재발률 10% 이하', progress: 55 },
  { id: 'kr4', badge: 'KR4', title: 'PR 평균 리뷰 24시간 이내', progress: 60 },
  { id: 'kr5', badge: 'KR5', title: '주요 3화면 LCP 2.5초 이하', progress: 35 },
];
export const MY_INITIATIVES = [
  { id: 'i1', title: '인증 모듈 리팩터링' },
  { id: 'i2', title: '접근성 워킹그룹 참여' },
  { id: 'i3', title: 'CI/CD 파이프라인 개선' },
];
export const MY_OKR_GROUPS = [
  { id: 'o1', unitLabel: '팀', title: '팀 서비스 신뢰성과 개발 속도를 동시에 높인다', progress: 68, krIds: ['kr1', 'kr2', 'kr3', 'kr4'] },
  { id: 'o2', unitLabel: '개인', title: '프론트엔드 렌더링 성능을 내 손으로 끌어올린다', progress: 35, krIds: ['kr5'] },
];

const MANAGER = { name: '민현식' };
const TEXT_KR1 =
  '4월 초 인증 모듈에서 레이스 컨디션이 발견됐을 때 원인을 즉시 추적해 리팩터링을 단독으로 완료했어요. 커버리지 78%에서 94%로 향상, 배포 오류 70% 감소, 배포 시간 42% 단축. KR1(서비스 가동률) 82% 달성에 직접 기여했습니다.';
const TEXT_KR4 =
  '4월 내내 PR 리뷰를 평균 18.2시간 내 완료하며 스스로 SLO를 설정하고 이행했어요. 팀 내 코드 리뷰 속도 문화 형성에 긍정적인 영향을 주고 있습니다.';
const TEXT_I1 =
  '인증 모듈 리팩터링을 통해 Jest 커버리지를 78%에서 94%로 끌어올리고 배포 자동화 스크립트까지 도입해 이니셔티브 목표를 완전히 수행했어요. 팀 전체 배포 프로세스 개선에도 기여했습니다.';

/** 받은 피드백·보낸 요청. KR1 은 답하지 않은 새 피드백(내 차례), KR2 는 매니저에게 보낸 요청(대기). */
export function myItems({ unread = true } = {}) {
  return [
    { id: 'f1', itemType: 'feedback', person: MANAGER, text: TEXT_KR1, sentAt: '2026-04-02T10:00:00', isRead: !unread, linkedTargetType: 'kr', linkedTargetId: 'kr1' },
    {
      id: 'r1',
      itemType: 'request',
      person: { name: '최현우' },
      recipient: { name: '민현식', kind: 'manager' },
      text: '스프린트 완료율이 71%에 머물고 있는데, 우선순위 조정이나 접근 방향에 대한 의견을 듣고 싶습니다.',
      sentAt: '2026-04-18T10:00:00',
      linkedTargetType: 'kr',
      linkedTargetId: 'kr2',
    },
    { id: 'f2', itemType: 'feedback', person: MANAGER, text: TEXT_KR4, sentAt: '2026-04-15T10:00:00', isRead: true, myReply: { text: '감사합니다!' }, linkedTargetType: 'kr', linkedTargetId: 'kr4' },
    { id: 'f3', itemType: 'feedback', person: MANAGER, text: TEXT_I1, sentAt: '2026-04-03T10:00:00', isRead: true, myReply: { text: '' }, linkedTargetType: 'init', linkedTargetId: 'i1' },
    {
      id: 'r2',
      itemType: 'request',
      person: { name: '최현우' },
      recipient: { name: '민현식', kind: 'manager' },
      text: 'CI/CD 파이프라인 개선 방향성에 대해 매니저님의 의견을 미리 듣고 싶습니다.',
      sentAt: '2026-04-19T10:00:00',
      resolvedAt: '2026-04-20T10:00:00',
      linkedTargetType: 'init',
      linkedTargetId: 'i3',
    },
  ];
}

export const MY_RECIPIENTS = [
  { id: 'u-min', name: '민현식', kind: 'manager' },
  { id: 'u-park', name: '박지호', kind: 'peer' },
  { id: 'u-lee', name: '이서연', kind: 'peer' },
];

/** 동료로서 받은 피드백 요청 — 기본 1건, «여러 건» 상태는 3건. */
export const MY_INCOMING = [
  {
    id: 'pr1',
    person: { name: '박지호', role: 'Product Designer' },
    sentAt: '2026-04-19T10:00:00',
    linkedTargetTitle: '디자인 시스템 컴포넌트 30개 완성',
    text: '핸드오프 과정에서 프론트 입장에서 불편했던 지점이 있으면 알려 주세요. 다음 스프린트에 반영하려고 합니다.',
  },
  {
    id: 'pr2',
    person: { name: '이서연', role: 'Frontend Engineer' },
    sentAt: '2026-04-21T10:00:00',
    linkedTargetTitle: '결제 전환율 3.2% 달성',
    text: '결제 단계 개편 때 API 응답 형식을 여러 번 바꿨는데, 협업하면서 아쉬웠던 점을 듣고 싶습니다.',
  },
  {
    id: 'pr3',
    person: { name: '정도윤', role: 'QA Engineer' },
    sentAt: '2026-04-22T10:00:00',
    linkedTargetTitle: '# 회귀 테스트 자동화',
    text: '자동화 범위를 정할 때 개발 쪽에서 느낀 빈틈이 있으면 알려 주세요.',
  },
];

/* ── 팀 피드백 (feedback-team.html) — 매니저 민현식 ── */
export const TEAM = {
  summary: { requests: 3, noFeedback: 1, overdue: 2, normal: 1 },
  members: [
    { id: 'm4', name: '최유진', role: 'Data Analyst', department: '데이터팀', lastFeedbackAt: null, daysSince: null, pendingRequests: 0 },
    { id: 'm1', name: '박지호', role: 'Product Designer', department: '디자인팀', lastFeedbackAt: '2026-02-14', daysSince: 65, pendingRequests: 1 },
    { id: 'm3', name: '이서연', role: 'Backend Engineer', department: '개발팀', lastFeedbackAt: '2026-03-20', daysSince: 31, pendingRequests: 0 },
    { id: 'm2', name: '최현우', role: 'Backend Engineer', department: '개발팀', lastFeedbackAt: '2026-04-02', daysSince: 18, pendingRequests: 2 },
  ],
  // 조직별 · 프로젝트별 묶음 (pivit-work PW-3884)
  orgGroups: [
    { id: 'u1', name: '디자인팀', path: '제품본부 › 디자인팀', headName: '민현식', members: [{ id: 'm1', isHead: false, isConcurrent: false }] },
    { id: 'u2', name: '개발팀', path: '제품본부 › 개발팀', headName: '이서연', members: [{ id: 'm3', isHead: true, isConcurrent: false }, { id: 'm2', isHead: false, isConcurrent: false }, { id: 'm1', isHead: false, isConcurrent: true }] },
  ],
  directMemberIds: ['m4'],
  projectGroups: [
    { id: 'p1', name: '결제 개편', color: '#4F6AF5', status: 'active', startDate: '2026-04-01', endDate: '2026-06-30', members: [{ id: 'm1', isPo: true }, { id: 'm3', isPo: false }] },
    { id: 'p2', name: '온보딩 개선', color: '#22A06B', status: 'planned', startDate: '2026-05-01', endDate: null, members: [{ id: 'm2', isPo: false }] },
  ],
};
export const TEAM_MANAGER = { name: '민현식', title: 'Engineering Manager' };

/* ── 받은 요청 (feedback-team-inbox.html) ── */
export const INBOX = [
  { id: 'q1', requester: { name: '이준혁' }, sentAt: '2026-04-13', linkedTargetType: 'kr', linkedTargetId: 'x1', linkedTargetBadge: 'KR1', linkedTargetTitle: '기능 스펙 완성도', text: '기능 스펙 완성도에 대해 리뷰가 필요합니다. 놓친 부분이 있는지 확인 부탁드립니다.', due: { label: 'D+7', tone: 'danger' } },
  { id: 'q2', requester: { name: '최현우' }, sentAt: '2026-04-17', linkedTargetType: 'kr', linkedTargetId: 'kr2', linkedTargetBadge: 'KR2', linkedTargetTitle: '스프린트 완료율 90% 이상', text: '번들 최적화 진행 방향에 대해 매니저님의 피드백을 받고 싶습니다.', due: { label: 'D+3', tone: 'danger' } },
  { id: 'q3', requester: { name: '박지호' }, sentAt: '2026-04-17', linkedTargetType: 'kr', linkedTargetId: 'pkr2', linkedTargetTitle: '사용성 테스트 NPS 75점 이상', text: 'NPS 75점 목표 달성을 위한 추가 사용자 인터뷰 계획에 대해 피드백 부탁드립니다.', due: { label: 'D-4', tone: 'neutral' } },
  { id: 'q4', requester: { name: '최현우' }, sentAt: '2026-04-18', linkedTargetType: 'kr', linkedTargetId: 'kr2', linkedTargetTitle: '스프린트 완료율 90% 이상', text: '스프린트 완료율이 71%에 머물고 있는데, 우선순위 조정이나 접근 방향에 대한 의견을 듣고 싶습니다.', due: { label: 'D-5', tone: 'neutral' } },
  { id: 'q5', requester: { name: '최현우' }, sentAt: '2026-04-19', linkedTargetType: 'init', linkedTargetId: 'i3', linkedTargetTitle: 'CI/CD 파이프라인 개선', text: 'CI/CD 파이프라인 개선 방향성에 대해 매니저님의 의견을 미리 듣고 싶습니다.', due: { label: 'D-6', tone: 'neutral' } },
];

/* ── 팀원 스레드 (feedback-team-thread.html) — 기본 박지호(m1), 상태 m2 는 최현우 ── */
export const THREAD_MEMBERS = {
  m1: {
    member: { id: 'm1', name: '박지호', role: 'Product Designer' },
    krs: [
      { id: 'pkr1', badge: 'KR1', title: '디자인 시스템 컴포넌트 30개 완성', progress: 73 },
      { id: 'pkr2', badge: 'KR2', title: '사용성 테스트 NPS 75점 이상', progress: 68 },
      { id: 'pkr3', badge: 'KR3', title: '피그마 핸드오프 리드타임 2일 이내', progress: 60 },
    ],
    initiatives: [
      { id: 'pi1', title: '디자인 시스템 v2.0 구축' },
      { id: 'pi2', title: '사용자 인터뷰 월 4회 진행' },
    ],
    okrGroups: [{ id: 'po1', unitLabel: '팀', title: '제품 디자인 품질과 사용자 경험 일관성 강화', progress: 74, krIds: ['pkr1', 'pkr2', 'pkr3'] }],
    snippets: [
      { id: 's1', date: '04-25', summary: 'KR1 Button·Input·Modal 컴포넌트 완성 (누적 22개)' },
      { id: 's2', date: '04-10', summary: 'KR2 사용성 테스트 NPS 72점, 인사이트 7개 도출' },
    ],
    items: [
      { id: 'tf1', itemType: 'feedback', mine: true, author: { name: '민현식' }, text: '2월 기준 디자인 시스템 컴포넌트 15개를 완성하며 절반 달성. 컴포넌트별 스펙 문서화도 병행해 개발팀 핸드오프 시간이 30% 단축됐습니다.', sentAt: '2026-02-14T10:00:00', linkedTargetType: 'kr', linkedTargetId: 'pkr1' },
      { id: 'tr1', itemType: 'request', author: { name: '박지호' }, recipient: { toMe: true }, text: 'NPS 75점 목표 달성을 위한 추가 사용자 인터뷰 계획에 대해 피드백 부탁드립니다.', sentAt: '2026-04-17T10:00:00', linkedTargetType: 'kr', linkedTargetId: 'pkr2' },
    ],
  },
  m2: {
    member: { id: 'm2', name: '최현우', role: 'Backend Engineer' },
    krs: MY_KRS,
    initiatives: MY_INITIATIVES,
    okrGroups: MY_OKR_GROUPS,
    snippets: [
      { id: 's1', date: '04-28', summary: 'KR4 PR 리뷰 응답 평균 18.2h, SLO 달성' },
      { id: 's2', date: '04-15', summary: 'KR2 대시보드 UI 개발 3일 선행 납기, WCAG AA 충족' },
      { id: 's3', date: '04-03', summary: 'KR1 인증 모듈 리팩터링 완료, 커버리지 78%에서 94%로' },
    ],
    items: [
      { id: 'tf1', itemType: 'feedback', mine: true, author: { name: '민현식' }, text: TEXT_KR1, sentAt: '2026-04-02T10:00:00', linkedTargetType: 'kr', linkedTargetId: 'kr1' },
      { id: 'tf2', itemType: 'feedback', mine: true, author: { name: '민현식' }, text: TEXT_KR4, sentAt: '2026-04-15T10:00:00', linkedTargetType: 'kr', linkedTargetId: 'kr4' },
      { id: 'tf3', itemType: 'feedback', mine: true, author: { name: '민현식' }, text: TEXT_I1, sentAt: '2026-04-03T10:00:00', memberReply: { text: '', createdAt: '2026-04-04T10:00:00' }, linkedTargetType: 'init', linkedTargetId: 'i1' },
      { id: 'tr1', itemType: 'request', author: { name: '최현우' }, recipient: { toMe: true }, text: '스프린트 완료율이 71%에 머물고 있는데, 우선순위 조정이나 접근 방향에 대한 의견을 듣고 싶습니다.', sentAt: '2026-04-18T10:00:00', linkedTargetType: 'kr', linkedTargetId: 'kr2' },
      { id: 'tr2', itemType: 'request', author: { name: '최현우' }, recipient: { toMe: true }, text: 'CI/CD 파이프라인 개선 방향성에 대해 매니저님의 의견을 미리 듣고 싶습니다.', sentAt: '2026-04-19T10:00:00', linkedTargetType: 'init', linkedTargetId: 'i3' },
    ],
  },
};

/* ── 피드백 관리 (feedback-admin.html) — 어드민 김지원 ── */
export const HR_DASHBOARD = {
  asOf: '2026-04-20',
  kpi: { total: 100, covered: 75, coveragePct: 75, avgInterval: 22, reactionRate: 71 },
  teams: [
    { team: 'Product Engineering', covered: 28, total: 34, avgInterval: 18, ratePct: 82 },
    { team: 'Design', covered: 14, total: 18, avgInterval: 25, ratePct: 78 },
    { team: 'Data', covered: 8, total: 16, avgInterval: 40, ratePct: 50 },
    { team: 'Backend Platform', covered: 14, total: 18, avgInterval: 20, ratePct: 78 },
    { team: 'Growth', covered: 11, total: 14, avgInterval: 35, ratePct: 79 },
  ],
  atRisk: [
    { id: 'a1', name: '최유진', role: 'Data Analyst', department: 'Data', lastFeedbackAt: null, daysSince: null, managerId: 'g5', managerName: '김매니저', urgent: true },
    { id: 'a2', name: '정동현', role: 'Data Engineer', department: 'Data', lastFeedbackAt: '2026-02-10', daysSince: 69, managerId: 'g5', managerName: '김매니저', urgent: true },
    { id: 'a3', name: '오지현', role: 'Growth Marketer', department: 'Growth', lastFeedbackAt: '2026-02-28', daysSince: 51, managerId: 'g4', managerName: '박팀장', urgent: false },
    { id: 'a4', name: '한승우', role: 'Product Designer', department: 'Design', lastFeedbackAt: '2026-03-01', daysSince: 50, managerId: 'g3', managerName: '이디자인', urgent: false },
  ],
  managerActivity: [
    { id: 'g1', name: '민현식', team: 'Product Engineering', coveragePct: 88, avgInterval: 18, sbiPct: 90, activityScore: 89 },
    { id: 'g2', name: '최백엔드', team: 'Backend Platform', coveragePct: 75, avgInterval: 20, sbiPct: 85, activityScore: 80 },
    { id: 'g3', name: '이디자인', team: 'Design', coveragePct: 80, avgInterval: 25, sbiPct: 75, activityScore: 77 },
    { id: 'g4', name: '박팀장', team: 'Growth', coveragePct: 67, avgInterval: 35, sbiPct: 55, activityScore: 59 },
    { id: 'g5', name: '김매니저', team: 'Data', coveragePct: 50, avgInterval: 40, sbiPct: 50, activityScore: 46 },
  ],
};

/*
 * 큰 조직 상태 — 피드백 필요 120명 · 팀 56개 · 매니저 56명 (2026-12-09 사용자 지적 «100명+ · 팀 50개+ 대비»).
 * 이름·숫자는 정해진 규칙으로 만든다(새로 고쳐도 같은 화면).
 */
const BIG_FAMILY = ['김', '이', '박', '최', '정', '강', '조', '윤', '장', '임', '한', '오', '서', '신', '권', '황', '안', '송', '류', '홍'];
const BIG_GIVEN = ['민준', '서연', '도윤', '하은', '시우', '지우', '예준', '수아', '주원', '지아', '하준', '서윤', '건우', '채원', '현우', '유진'];
const BIG_AREAS = ['Platform', 'Payments', 'Search', 'Growth', 'Data', 'Design', 'Mobile', 'Infra', 'Security', 'Ads', 'Commerce', 'CX', 'Content', 'ML', 'Finance', 'People'];
const BIG_ROLES = ['Backend Engineer', 'Frontend Engineer', 'Product Designer', 'Data Analyst', 'Product Manager', 'QA Engineer', 'Marketer'];
const bigName = (i) => `${BIG_FAMILY[i % BIG_FAMILY.length]}${BIG_GIVEN[(i * 7) % BIG_GIVEN.length]}`;
const BIG_TEAMS = Array.from({ length: 56 }, (_, i) => {
  const total = 8 + ((i * 5) % 17);
  const ratePct = 38 + ((i * 23) % 60);
  return {
    team: `${BIG_AREAS[i % BIG_AREAS.length]} ${Math.floor(i / BIG_AREAS.length) + 1}팀`,
    covered: Math.round((total * ratePct) / 100),
    total,
    avgInterval: 14 + ((i * 11) % 34),
    ratePct,
  };
});
const BIG_MANAGERS = BIG_TEAMS.map((t, i) => {
  const coveragePct = t.ratePct;
  const sbiPct = 40 + ((i * 17) % 56);
  return {
    id: `bg${i + 1}`,
    name: bigName(i + 3),
    team: t.team,
    coveragePct,
    avgInterval: t.avgInterval,
    sbiPct,
    activityScore: Math.round(coveragePct * 0.5 + Math.max(0, 100 - t.avgInterval) * 0.3 + sbiPct * 0.2),
  };
}).sort((a, b) => b.activityScore - a.activityScore);
const BIG_AT_RISK = Array.from({ length: 120 }, (_, i) => {
  const t = i % BIG_TEAMS.length;
  const never = i % 9 === 0;
  const daysSince = never ? null : 31 + ((i * 13) % 60);
  return {
    id: `ba${i + 1}`,
    name: bigName(i * 3 + 1),
    role: BIG_ROLES[i % BIG_ROLES.length],
    department: BIG_TEAMS[t].team,
    lastFeedbackAt: never ? null : '2026-03-01',
    daysSince,
    managerId: i % 23 === 5 ? null : `bg${t + 1}`,
    managerName: i % 23 === 5 ? null : BIG_MANAGERS.find((m) => m.id === `bg${t + 1}`).name,
    urgent: never || daysSince >= 60,
  };
});
export const HR_DASHBOARD_LARGE = {
  asOf: '2026-04-20',
  kpi: { total: 1240, covered: 1120, coveragePct: 90, avgInterval: 24, reactionRate: 68 },
  teams: BIG_TEAMS,
  atRisk: BIG_AT_RISK,
  managerActivity: BIG_MANAGERS,
};
