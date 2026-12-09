/**
 * 평가 데모 — 묶음 D(어드민 사이클) 데모 값. 화면 등록부 `admin-cycle.jsx` 만 읽는다.
 * 원본: design-agent `screens/eval/cycle-*.html` 에 찍힌 이름·숫자·문구, PLAN §4.2(사이클 · 단계 일정) · §4.11(HR 모니터링).
 * 사람 · 조직 · 인원 수는 회사 명단(`admin-org-data.js` — 직원 1,000명 · 본부 12 · 팀 112)에서 나온다
 * (2026-12-09 사용자 결정 «어드민은 직원 1,000명 · 팀 100개 이상 기준»).
 */
import { EMPLOYEES, LEADERS, ORG_UNIT_TREE, ORG_DIVISIONS, ORG_TEAMS, TOTAL_EMPLOYEES } from './admin-org-data.js';

const N = TOTAL_EMPLOYEES; // 1,000
const N_LEADERS = LEADERS.length; // 124 (본부장 12 + 팀장 112)
/** 캘리브레이션 위원회 수 — 본부 12 + 팀장급 + 경영진 */
export const N_COMMITTEES = ORG_DIVISIONS.length + 2;
/** 셀프 리뷰를 낸 사람(750명) — 고정 난수 순위로 고른다. 원본 두 사람(박민준 · 최현우)은 낸 사람. */
const SELF_DONE_COUNT = Math.round(N * 0.75);
const selfRank = EMPLOYEES.map((e) => [e.id === 'u1' || e.id === 'u2' ? -1 : e.dice[0], e.id]).sort((a, b) => a[0] - b[0]);
export const SELF_DONE_IDS = new Set(selfRank.slice(0, SELF_DONE_COUNT).map(([, id]) => id));
/** 동료 리뷰어 확정을 마친 리더 수 */
const PEER_CONFIRM_DONE = 84;

/** 위자드 단계 id(EvalCycleWizard PHASES) 별 일정 — PLAN §4.2 «단계 일정» (c1). */
const C1_SCHEDULE = {
  self: { start: '2026-04-14T09:00', end: '2026-04-20T18:00' },
  peer_confirm: { start: '2026-04-21T09:00', end: '2026-04-23T18:00' },
  peer: { start: '2026-04-24T09:00', end: '2026-04-30T18:00' },
  upward: { start: '2026-04-24T09:00', end: '2026-04-30T18:00' },
  // 원본 cycle-list.html 일정 수정 창 «하향 리뷰 2026-05-01 09:00 ~ 2026-05-04 18:00»
  leader: { start: '2026-05-01T09:00', end: '2026-05-04T18:00' },
  calibration: { start: '2026-05-08T09:00', end: '2026-05-12T18:00' },
  report_review: { start: '2026-05-13T09:00', end: '2026-05-14T18:00' },
  share: { start: '2026-05-15T09:00', end: '2026-05-15T18:00' },
};

/** 단계 순서 — 일정 수정 창(ScheduleEditModal)은 `order` 에 있는 단계만 줄로 그린다. */
const ORDER = ['self', 'peer_confirm', 'peer', 'upward', 'leader', 'calibration', 'report_review', 'share'];

export const C1_REVIEW_SEQUENCE = {
  order: ORDER,
  enabled: { self: true, peer_confirm: true, peer: true, upward: true, leader: true, calibration: true, report_review: false, share: true },
  schedule: C1_SCHEDULE,
  leaderRounds: 2,
};

const C4_REVIEW_SEQUENCE = {
  order: ['self', 'leader', 'calibration', 'share'],
  enabled: { self: true, leader: true, calibration: true, share: true },
  schedule: {
    self: { start: '2026-03-02T09:00', end: '2026-03-08T18:00' },
    leader: { start: '2026-03-09T09:00', end: '2026-03-15T18:00' },
    calibration: { start: '2026-03-16T09:00', end: '2026-03-20T18:00' },
    share: { start: '2026-03-23T09:00', end: '2026-03-23T18:00' },
  },
};

/** 사이클 목록 — PLAN §4.2 «사이클 목록 전체». 순서는 정책 §4.1(운영 중 → 초안 → 완료). */
export const CYCLES = [
  {
    id: 'c1',
    name: '2026년 상반기 정기 평가',
    status: 'self_review',
    startDate: '2026-01-01',
    endDate: '2026-06-30',
    participantCount: N,
    reviewTypes: ['self', 'peer', 'upward', 'leader'],
    completionPct: 38,
    pendingCount: 2,
    nextStatus: 'peer_assign',
    reviewSequence: C1_REVIEW_SEQUENCE,
    // 단계 말풍선 «셀프 리뷰 · 750/1000 · 04/14~04/20» (원본 cycle-list.html 의 비율 그대로)
    phaseProgress: {
      self: { done: SELF_DONE_COUNT, total: N },
      peer_confirm: { done: PEER_CONFIRM_DONE, total: N_LEADERS },
      peer: { done: 0, total: N },
      upward: { done: 0, total: N },
      leader: { done: 0, total: N_LEADERS },
      calibration: { done: 0, total: N_COMMITTEES },
      share: { done: 0, total: N },
    },
  },
  {
    id: 'c4',
    name: '2026년 1분기 수시 평가',
    status: 'calibration',
    startDate: '2026-01-01',
    endDate: '2026-03-31',
    participantCount: 240,
    reviewTypes: ['self', 'leader'],
    completionPct: 82,
    pendingCount: 1,
    reviewSequence: C4_REVIEW_SEQUENCE,
    phaseProgress: { self: { done: 240, total: 240 }, leader: { done: 28, total: 28 }, calibration: { done: 0, total: 3 }, share: { done: 0, total: 240 } },
  },
  {
    id: 'c3',
    name: '제목 없는 사이클 (08/23)',
    status: 'draft',
    startDate: '2026-07-01',
    endDate: '2026-12-31',
    participantCount: 0,
    reviewTypes: ['self', 'leader'],
    draftStep: 2,
    draftSavedAt: '2026-08-23T18:20:00',
    draftSavedByName: '김지원',
    draftState: { name: '', reviewTypes: ['self', 'leader'], targetCount: 0 },
  },
  {
    id: 'c2',
    name: '2025년 하반기 정기 평가',
    status: 'done',
    startDate: '2025-07-01',
    endDate: '2025-12-31',
    participantCount: 962,
    reviewTypes: ['self', 'leader'],
    completionPct: 100,
    reviewSequence: {
      order: ['self', 'leader', 'calibration', 'share'],
      enabled: { self: true, leader: true, calibration: true, share: true },
      schedule: {
        self: { start: '2026-01-06T09:00', end: '2026-01-12T18:00' },
        leader: { start: '2026-01-13T09:00', end: '2026-01-19T18:00' },
        calibration: { start: '2026-01-20T09:00', end: '2026-01-24T18:00' },
        share: { start: '2026-01-27T09:00', end: '2026-01-27T18:00' },
      },
    },
    phaseProgress: { self: { done: 962, total: 962 }, leader: { done: 118, total: 118 }, calibration: { done: 13, total: 13 }, share: { done: 962, total: 962 } },
  },
];

/**
 * 목록 판정의 «오늘» — 원본 cycle-list.html 은 초안(08/23 저장)이 접히지 않는 날짜에 찍혀 있다.
 * 진짜 오늘로 재면 08/23 초안이 90일을 넘겨 기본 상태에서도 접혀 버린다(EvalCycleHrCanvas `now`).
 */
export const LIST_NOW = '2026-09-01T09:00:00';

/** 일정 수정 창이 «지난 단계»를 재는 시각 — 원본은 c1 셀프 리뷰 진행 중(마감 04/20 전). 브라우저 시계로 재면 모든 단계가 잠긴다. */
export const SCHEDULE_NOW = '2026-04-17T10:00';

/** `?state=old-drafts` — 90일 넘게 손대지 않은 초안 하나(원본 «오래된 초안 1건»). */
export const STALE_DRAFT = {
  id: 'c5',
  name: '제목 없는 사이클 (03/02)',
  status: 'draft',
  startDate: '2026-01-01',
  endDate: '2026-06-30',
  participantCount: 0,
  reviewTypes: ['self'],
  draftStep: 0,
  draftSavedAt: '2026-03-02T10:00:00',
  draftSavedByName: '김지원',
  draftState: { name: '', reviewTypes: ['self'], targetCount: 0 },
};

/** `?modal=advance-confirm` 미제출 줄(원본 «셀프 리뷰 미제출 N명» + PW-2583 안내 줄). */
export const ADVANCE_PENDING = [`셀프 리뷰 미제출 ${N - SELF_DONE_COUNT}명`, { note: '셀프 리뷰 마감일(04/20 18:00)까지는 계속 쓸 수 있습니다.' }];

/** 사이클 관리 화면이 다루는 사이클 — c1. 위자드 관리 모드(`cycle`)가 읽는 모양. */
export const MANAGE_CYCLE = {
  id: 'c1',
  name: '2026년 상반기 정기 평가',
  status: 'self_review',
  startDate: '2026-01-01',
  endDate: '2026-06-30',
  reviewTypes: ['self', 'peer', 'upward', 'leader'],
  peerAssignModes: ['ai_recommend'],
  reviewSequence: C1_REVIEW_SEQUENCE,
};

/** 저장된 사이클 프리셋 — PLAN §4.2 «저장된 사이클 프리셋». */
export const PRESETS = [
  { id: 'p1', name: '정기 평가 표준 세트', createdAt: '2026-04-10', createdByName: '김지원', data: { name: '정기 평가 표준 세트 (복사)', reviewTypes: ['self', 'peer', 'leader'] } },
  { id: 'p2', name: '리더 하향 평가 간소형', createdAt: '2026-01-22', createdByName: '김지원', data: { name: '리더 하향 평가 간소형 (복사)', reviewTypes: ['leader'] } },
];

/** 조직 — 본부 12 아래 팀 112(회사 명단). */
export const ORG_UNITS = ORG_UNIT_TREE;

/** 대상자 후보 — 회사 명단 1,000명. 위원회 단계는 조직 칩을 `hrDepartment`('본부/팀')로 견준다(EvalCycleWizard `committeeCandidates`). */
export const CANDIDATES = EMPLOYEES.map((e) => ({
  id: e.id,
  name: e.name,
  department: e.department,
  orgUnitId: e.orgUnitId,
  hrDepartment: e.hrDepartment,
  dept: e.hrDepartment,
  jobLevel: e.jobLevel,
  jobTitle: e.jobTitle,
  managerId: e.managerId,
  hireDate: e.hireDate,
}));
export const COMMITTEE_CANDIDATES = CANDIDATES;

/**
 * 캘리브레이션 위원회 14개 — 본부마다 하나(팀원) + 팀장급 + 경영진. 위자드 5단계 · 관리 › 위원회 탭 · 워크스페이스 세션이 같이 쓴다.
 * `depts` 는 대상 조직('본부/팀'), `jobLevels` 는 대상 직급, `members` 는 위원(첫 사람 = 위원장).
 * 경영진 위원회에 팀장 세 사람을 따로 더해(`added`) 원본 시안의 «대상자 중복 3명» 알림이 그대로 선다.
 */
const HR_HEAD = ORG_DIVISIONS.find((d) => d.id === 'o-hr').headId;
const TEAM_LEADS = EMPLOYEES.filter((e) => e.isLead);
export const COMMITTEE_SEEDS = [
  ...ORG_DIVISIONS.map((d) => ({
    key: d.id,
    name: `${d.name} 전체 캘리브레이션`,
    depts: ORG_TEAMS.filter((t) => t.divisionId === d.id).map((t) => t.path),
    jobLevels: ['Junior', 'Mid', 'Senior'],
    members: [d.headId, ...TEAM_LEADS.filter((e) => e.department === d.name).slice(0, 2).map((e) => e.id)],
  })),
  { key: 'leads', name: '팀장급 캘리브레이션', depts: [], jobLevels: ['Lead'], members: [HR_HEAD, 'u9', 'u10'] },
  {
    key: 'exec',
    name: '경영진 캘리브레이션',
    depts: [],
    jobLevels: ['Director'],
    added: TEAM_LEADS.slice(0, 3).map((e) => e.id),
    members: [HR_HEAD, ...ORG_DIVISIONS.slice(4, 6).map((d) => d.headId)],
  },
];

/** 진행 현황 — 원본 `cycle-manage-monitor.html` 의 단계 칸 일곱. */
export const MONITOR_STAGES = [
  { key: 'self', label: '셀프 리뷰', done: SELF_DONE_COUNT, total: N, status: 'active' },
  { key: 'peer_confirm', label: '동료 리뷰어 확정 (리더 검토)', done: PEER_CONFIRM_DONE, total: N_LEADERS, status: 'pending' },
  { key: 'peer', label: '동료 리뷰', done: 0, total: N, status: 'pending' },
  { key: 'upward', label: '상향 리뷰', done: 0, total: N, status: 'pending' },
  { key: 'leader', label: '하향 리뷰', done: 0, total: N_LEADERS, status: 'pending' },
  { key: 'calibration', label: '캘리브레이션', done: 0, total: N_COMMITTEES, status: 'pending' },
  { key: 'share', label: '결과 발송', done: 0, total: N, status: 'pending' },
];

export const MONITOR_STAGE_PERIODS = {
  self: { start: '2026-04-14', end: '2026-04-20' },
  peer_confirm: { start: '2026-04-21', end: '2026-04-23' },
  peer: { start: '2026-04-24', end: '2026-04-30' },
  upward: { start: '2026-04-24', end: '2026-04-30' },
  leader: { start: '2026-05-01', end: '2026-05-07' },
  calibration: { start: '2026-05-08', end: '2026-05-12' },
  share: { start: '2026-05-15', end: '2026-05-15' },
};

/**
 * 진행 현황 구성원 표 — 회사 명단 1,000명. 동료·상향은 배정 건수(제출 N / 배정 M).
 * 지금은 셀프 리뷰 단계라 뒤 단계는 모두 대기다. 원본 두 줄(박민준 · 최현우)은 시안 값 그대로.
 * `divisionId` · `teamId` · `sub` 는 등록부가 평가 단위 · 부서로 거를 때 쓴다.
 */
const ORIGINAL_PHASES = {
  u1: [
    { key: 'self', status: 'submitted', done: 1, total: 1 },
    { key: 'peer', status: 'submitted', done: 5, total: 5 },
    { key: 'upward', status: 'submitted', done: 1, total: 1 },
    { key: 'leader', status: 'pending', done: 0, total: 1 },
  ],
};
export const MONITOR_MEMBERS = EMPLOYEES.map((e) => {
  const selfDone = SELF_DONE_IDS.has(e.id);
  const team = ORG_TEAMS.find((t) => t.id === e.orgUnitId);
  return {
    memberId: e.id,
    name: e.name,
    sub: e.team ? `${e.department} · ${e.team}` : `${e.department} · 본부장`,
    divisionId: team ? team.divisionId : e.orgUnitId,
    teamId: team ? team.id : null,
    isLeader: e.isHead || e.isLead,
    phases: ORIGINAL_PHASES[e.id] ?? [
      { key: 'self', status: selfDone ? 'submitted' : 'pending', done: selfDone ? 1 : 0, total: 1 },
      { key: 'peer', status: 'pending', done: 0, total: 3 + Math.floor(e.dice[1] * 3) },
      { key: 'upward', status: e.isHead ? null : 'pending', done: 0, total: e.isHead ? 0 : 1 },
      { key: 'leader', status: 'pending', done: 0, total: 1 },
    ],
  };
});

export const MONITOR_MEMBER_PHASES = [
  { key: 'self', label: '셀프 리뷰' },
  { key: 'peer', label: '동료 리뷰' },
  { key: 'upward', label: '상향 리뷰' },
  { key: 'leader', label: '하향 리뷰' },
];

/** 리포트 탭 — 원본 `cycle-manage-report.html`. */
export const REPORT_SECTION_ORDER = ['summary', 'highlights', 'okr', 'peer', 'leader', 'growth', 'grade'];
export const REPORT_SECTIONS = { summary: true, highlights: true, okr: true, peer: true, leader: true, growth: true, grade: true };
export const REPORT_REQUIRED = ['summary', 'highlights'];
export const REPORT_SECTION_LABELS = {
  summary: '종합 평가 요약',
  highlights: '성과 하이라이트',
  okr: 'OKR 달성 현황',
  peer: '동료 피드백',
  leader: '리더 코멘트',
  growth: '성장·보완 영역',
  grade: '최종 등급',
};
