/**
 * 평가 데모 — 묶음 D(어드민 사이클) 데모 값. 화면 등록부 `admin-cycle.jsx` 만 읽는다.
 * 원본: design-agent `screens/eval/cycle-*.html` 에 찍힌 이름·숫자·문구, PLAN §4.2(사이클 · 단계 일정) · §4.11(HR 모니터링).
 */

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
    participantCount: 100,
    reviewTypes: ['self', 'peer', 'upward', 'leader'],
    completionPct: 38,
    pendingCount: 2,
    nextStatus: 'peer_assign',
    reviewSequence: C1_REVIEW_SEQUENCE,
    // 단계 말풍선 «셀프 리뷰 · 75/100 · 04/14~04/20» (원본 cycle-list.html)
    phaseProgress: {
      self: { done: 75, total: 100 },
      peer_confirm: { done: 8, total: 12 },
      peer: { done: 0, total: 100 },
      upward: { done: 0, total: 100 },
      leader: { done: 0, total: 12 },
      calibration: { done: 0, total: 1 },
      share: { done: 0, total: 100 },
    },
  },
  {
    id: 'c4',
    name: '2026년 1분기 수시 평가',
    status: 'calibration',
    startDate: '2026-01-01',
    endDate: '2026-03-31',
    participantCount: 24,
    reviewTypes: ['self', 'leader'],
    completionPct: 82,
    pendingCount: 1,
    reviewSequence: C4_REVIEW_SEQUENCE,
    phaseProgress: { self: { done: 24, total: 24 }, leader: { done: 6, total: 6 }, calibration: { done: 0, total: 1 }, share: { done: 0, total: 24 } },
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
    participantCount: 96,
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
    phaseProgress: { self: { done: 96, total: 96 }, leader: { done: 12, total: 12 }, calibration: { done: 1, total: 1 }, share: { done: 96, total: 96 } },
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

/** `?modal=advance-confirm` 미제출 줄(원본 «셀프 리뷰 미제출 25명» + PW-2583 안내 줄). */
export const ADVANCE_PENDING = ['셀프 리뷰 미제출 25명', { note: '셀프 리뷰 마감일(04/20 18:00)까지는 계속 쓸 수 있습니다.' }];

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

/** 조직 — PLAN §4.6. */
export const ORG_UNITS = [
  { id: 'o-eng', name: 'Engineering', parentId: null },
  { id: 'o-be', name: 'Backend', parentId: 'o-eng' },
  { id: 'o-fe', name: 'Frontend', parentId: 'o-eng' },
  { id: 'o-prod', name: 'Product', parentId: null },
  { id: 'o-design', name: 'Design', parentId: null },
  { id: 'o-data', name: 'Data', parentId: null },
  { id: 'o-hr', name: 'HR', parentId: null },
];

/** 대상자 후보 — PLAN §4.3 팀원 + 몇 명. */
export const CANDIDATES = [
  { id: 'u1', name: '최현우', department: 'Engineering', orgUnitId: 'o-be', jobLevel: 'Senior', jobTitle: 'Backend Engineer', managerId: 'u9' },
  { id: 'u2', name: '박민준', department: 'Engineering', orgUnitId: 'o-be', jobLevel: 'Senior', jobTitle: 'Backend Engineer', managerId: 'u9' },
  { id: 'u3', name: '정다은', department: 'Data', orgUnitId: 'o-data', jobLevel: 'Mid', jobTitle: 'Data Engineer', managerId: 'u9' },
  { id: 'u4', name: '이서연', department: 'Engineering', orgUnitId: 'o-fe', jobLevel: 'Mid', jobTitle: 'Frontend Engineer', managerId: 'u9' },
  { id: 'u5', name: '김도윤', department: 'Design', orgUnitId: 'o-design', jobLevel: 'Senior', jobTitle: 'Product Designer', managerId: 'u10' },
  { id: 'u6', name: '한지민', department: 'Product', orgUnitId: 'o-prod', jobLevel: 'Lead', jobTitle: 'Product Manager', managerId: 'u10' },
  { id: 'u9', name: '민현식', department: 'Engineering', orgUnitId: 'o-eng', jobLevel: 'Lead', jobTitle: 'Engineering Manager', managerId: null },
  { id: 'u10', name: '오세훈', department: 'Product', orgUnitId: 'o-prod', jobLevel: 'Director', jobTitle: 'Head of Product', managerId: null },
];

/** 위원회 단계가 대상·위원을 고르는 명단 — 위자드는 조직 칩을 `hrDepartment` 로 견준다(EvalCycleWizard `committeeCandidates`). */
const HR_DEPT = { 'o-be': 'Engineering/Backend', 'o-fe': 'Engineering/Frontend', 'o-eng': 'Engineering', 'o-data': 'Data', 'o-design': 'Design', 'o-prod': 'Product' };
export const COMMITTEE_CANDIDATES = CANDIDATES.map((c) => ({ ...c, hrDepartment: HR_DEPT[c.orgUnitId] ?? c.department }));

/** 진행 현황 — 원본 `cycle-manage-monitor.html` 의 단계 칸 일곱. */
export const MONITOR_STAGES = [
  { key: 'self', label: '셀프 리뷰', done: 75, total: 100, status: 'active' },
  { key: 'peer_confirm', label: '동료 리뷰어 확정 (리더 검토)', done: 8, total: 12, status: 'pending' },
  { key: 'peer', label: '동료 리뷰', done: 0, total: 100, status: 'pending' },
  { key: 'upward', label: '상향 리뷰', done: 0, total: 100, status: 'pending' },
  { key: 'leader', label: '하향 리뷰', done: 0, total: 12, status: 'pending' },
  { key: 'calibration', label: '캘리브레이션', done: 0, total: 1, status: 'pending' },
  { key: 'share', label: '결과 발송', done: 0, total: 100, status: 'pending' },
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

/** 진행 현황 구성원 표 — 원본 두 줄(백엔드 모듈). 동료·상향은 배정 건수(제출 N / 배정 M). */
export const MONITOR_MEMBERS = [
  {
    memberId: 'u2',
    name: '박민준',
    phases: [
      { key: 'self', status: 'submitted', done: 1, total: 1 },
      { key: 'peer', status: 'pending', done: 0, total: 4 },
      { key: 'upward', status: 'pending', done: 0, total: 1 },
      { key: 'leader', status: 'pending', done: 0, total: 1 },
    ],
  },
  {
    memberId: 'u1',
    name: '최현우',
    phases: [
      { key: 'self', status: 'submitted', done: 1, total: 1 },
      { key: 'peer', status: 'submitted', done: 5, total: 5 },
      { key: 'upward', status: 'submitted', done: 1, total: 1 },
      { key: 'leader', status: 'pending', done: 0, total: 1 },
    ],
  },
];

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
