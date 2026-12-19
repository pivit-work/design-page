import { useState } from 'react';
import { EvalCycleLeaderCanvas, EvalPeerQueueCard, Toast } from '../components';

/**
 * 평가 데모 — 묶음 C 「하향 리뷰 작성」(downward-review). manager.jsx 가 합친다.
 * 원본: design-agent `screens/eval/downward-review.html?role=manager` · PLAN.md §3-C `downward-review.html`.
 * 값은 원본 HTML 에 찍힌 이름·숫자·문구 그대로(박민준 1차 · 이준혁 셀프 미제출 · 윤서진 2차 · 최현우 다시 연 리뷰).
 */

const WHO = {
  m1: { name: '박민준', sub: 'Backend Engineer · 마감 05/04' },
  m2: { name: '최현우', sub: 'Backend Engineer · 마감 05/04' },
  m4: { name: '이준혁', sub: 'Frontend Engineer · 마감 05/04' },
  r2: { name: '윤서진', sub: 'Frontend Engineer · 마감 05/11' },
};

/** 큰 창 왼쪽 «하향 리뷰 작성» 팀원 목록 — 평가 현황 1차 명단(manager-status 데모와 같은 사람 · 상태). */
const DOWNWARD_QUEUE = [
  { id: 'm1', name: '박민준', sub: 'Backend Engineer · 마감 05/04' },
  { id: 'm3', name: '정다은', sub: 'Data Analyst · 마감 05/04' },
  { id: 'm4', name: '이준혁', sub: 'Frontend Engineer · 마감 05/04' },
  { id: 'm2', name: '최현우', sub: 'Backend Engineer · 마감 05/04', done: true },
];

/** 평가지 — 원본 «평가 템플릿» 패널의 세 구획(업적 · 역량 · 강점·보완·성장). 최종 등급은 캔버스가 따로 그린다. */
const SEC_WORK = '업적(What) · 성과(Performance) 하위';
const SEC_HOW = '역량(How) 평가';
const SEC_GROWTH = '강점 · 보완점 · 성장영역';
const TEMPLATE = {
  items: [
    { id: 'perf', category: 'work_achievement', section: SEC_WORK, responseType: 'text', label: '', placeholder: '이번 기간 팀원의 주요 업적(OKR 달성, 산출물 등)을 평가해주세요', descriptionDisplay: 'hidden' },
    { id: 'own', category: 'competency', section: SEC_HOW, responseType: 'scale', label: '주도성 / 오너십', scaleMax: 5 },
    { id: 'col', category: 'competency', section: SEC_HOW, responseType: 'scale', label: '협업 · 커뮤니케이션', scaleMax: 5 },
    { id: 'exe', category: 'competency', section: SEC_HOW, responseType: 'scale', label: '실행력', scaleMax: 5 },
    { id: 'how', category: 'competency', section: SEC_HOW, responseType: 'text', label: '', placeholder: '행동 방식, 리더십, 직무 역량 등 역량 발휘에 대한 평가를 작성해주세요', descriptionDisplay: 'hidden' },
    { id: 'str', category: 'growth', growthType: 'strengths', section: SEC_GROWTH, responseType: 'text', label: '강점 (Strengths)', placeholder: '팀원이 이번 기간 특히 잘한 점, 두드러진 강점을 작성해주세요' },
    { id: 'imp', category: 'growth', growthType: 'improvements', section: SEC_GROWTH, responseType: 'text', label: '향후 보완할 점 (Areas for Improvement)', placeholder: '다음 기간 개선이 필요한 영역, 보완할 행동 패턴을 작성해주세요' },
    { id: 'gro', category: 'growth', growthType: 'growth_demonstrated', section: SEC_GROWTH, responseType: 'text', label: '이번 기간 성장한 영역 (Growth Demonstrated)', placeholder: 'AI 생성 버튼을 누르면 초안이 채워집니다' },
    { id: 'pot', category: 'growth', section: SEC_GROWTH, responseType: 'scale', label: '성장 가능성', scaleMax: 5 },
  ],
};

const GRADES = [
  { key: 'exceeds', label: '탁월', description: '기대를 초과하는 성과' },
  { key: 'meets', label: '충족', description: '기대에 부합하는 성과' },
  { key: 'below', label: '미흡', description: '기대에 미달하는 성과' },
];

/** 근거 데이터 — 원본 오른쪽 «근거 데이터» 패널(박민준). */
const SIGNALS_M1 = {
  periodStart: '2026.01.01',
  periodEnd: '2026.06.30',
  okr: {
    averagePct: 82,
    keyResults: [
      { id: 'kr1', title: 'KR1: API 성능 개선(응답시간 단축)', progressPct: 90 },
      { id: 'kr2', title: 'KR2: 결제 모듈 동시성 안정화', progressPct: 74 },
    ],
  },
  healthTrend: {
    average: 7.4,
    weeks: [7, 7.2, 7.5, 7.1, 7.6, 7.4, 7.3, 7.8, 7.5, 7.2, 7.4, 7.6].map((average, i) => ({ weekStart: `W${i + 1}`, average })),
  },
  oneOnOneActions: { total: 0 },
  snippetActivity: { writtenDays: 18, periodDays: 31, ratePct: 58 },
  snippetHighlights: [
    { snippetId: 's1', text: '결제 모듈 동시성 이슈 해결', date: '2026-03-11' },
    { snippetId: 's2', text: 'API 응답시간 34% 단축', date: '2026-03-08' },
  ],
};
const SELF_M1 = [
  { id: 'sa1', itemCategory: 'work_achievement', textAnswer: '박민준 님이 제출한 셀프 리뷰 요약입니다. 이번 기간 주요 업적과 기여를 본인 관점에서 서술했습니다.' },
];
const PAST_GRADES = ['24Q3', '24Q4', '25Q1', '25Q2'].map((q, i) => ({
  cycleId: `p${i}`,
  cycleName: q,
  gradeLabel: '충족',
  gradeScore: 2,
  gradeCount: 3,
}));

const AI_TEXT = {
  perf: '이번 반기 API 성능 개선 프로젝트를 단독 주도해 응답시간을 크게 단축하고, 결제 모듈의 동시성 이슈를 사전에 해소했습니다. OKR 달성률 82%로 목표를 안정적으로 달성했습니다.',
  how: '코드 리뷰 단계에서 엣지케이스·동시성 문제를 선제적으로 식별하는 실행력이 강점입니다. 협업 시 소통은 원활하나 API 스펙 문서화 속도를 높일 여지가 있습니다.',
  gro: '시니어(리드) 전환을 위한 설계 리드십 확대가 다음 과제입니다. 안정적인 딜리버리를 바탕으로 리드 역할 확대를 검토할 시점입니다.',
};
const REOPENED_TEXT = {
  perf: 'pgvector 최적화로 검색 응답시간을 3.2배 개선하고, Whisper 파이프라인 배치 처리량을 2배 향상시켜 KR1·KR2를 초과 달성했습니다. API 문서 자동화로 팀 온보딩 효율도 크게 높였습니다.',
  how: '높은 자기주도성과 기술적 실행력으로 복잡한 최적화 과제를 체계적으로 해결했습니다. 협업 시 명확한 소통과 문서화로 팀 생산성에 기여했습니다.',
  gro: '리드 역할로의 전환 준비가 되어 있습니다. 다음 분기에는 주니어 멘토링과 팀 기술 방향 설정에 기여하는 역할을 부여할 예정입니다.',
};
const AI_GRADE = {
  status: 'ok',
  gradeKey: 'meets',
  gradeLabel: '충족',
  rationale:
    'OKR 달성률 82% 로 목표를 안정적으로 채웠고, 결제 모듈 동시성 이슈를 사전에 해소한 기록이 스니핏과 동료 피드백에 함께 남아 있습니다. 다만 API 스펙 문서화가 늦었다는 피드백이 있어 기대를 넘어섰다고 보기는 어렵습니다.',
  sources: ['okr', 'snippet', 'peer_feedback'],
};

function aiAnswers(confirmed) {
  const tpl = (id, text) => ({ templateItemId: id, textAnswer: text, aiDraft: text, isConfirmed: confirmed });
  const score = (id) => ({ templateItemId: id, aiSuggestedScore: 4 });
  return [tpl('perf', AI_TEXT.perf), tpl('how', AI_TEXT.how), tpl('gro', AI_TEXT.gro), score('own'), score('col'), score('exe'), score('pot')];
}
const REOPENED_ANSWERS = [
  { templateItemId: 'perf', textAnswer: REOPENED_TEXT.perf },
  { templateItemId: 'how', textAnswer: REOPENED_TEXT.how },
  { templateItemId: 'gro', textAnswer: REOPENED_TEXT.gro },
];

/** 근거 칸 «팀원 셀프 리뷰» 세 줄 요약 · «원온원 기록» 글 · 셀프 리뷰 전체 보기 창 — 원본 값 그대로. */
const SELF_SUMMARY_M1 = '박민준 님이 제출한 셀프 리뷰 요약입니다. 이번 기간 주요 업적과 기여를 본인 관점에서 서술했습니다.';
const ONE_ON_ONE = {
  m1: 'API 성능 개선 프로젝트 회고 (3/15). 커리어 방향성: 시니어(리드) 전환 로드맵 (1/25)',
  m4: '온보딩 회고 및 Q2 목표 설정 (3/10). 프론트엔드 기술 심화 방향 논의 (2/15)',
  m2: 'AI 파이프라인 기술 방향 논의 (3/3). 리드 역할 전환 가능성 (2/17)',
};
const SELF_REVIEW_ROWS = [
  { key: 'w', label: '업적 요약 (본인 작성)', text: SELF_SUMMARY_M1 },
  { key: 's', label: '강점 (본인 작성)', text: '데이터 기반 문제 해결과 실행력. 복잡한 작업을 체계적으로 분해해 측정 가능한 결과로 연결.' },
  { key: 'i', label: '보완 영역 (본인 작성)', text: '테스트 커버리지 확대 및 기술 리드십 경험 확대를 다음 기간 목표로 설정.' },
];

/** 구성원 이의(§7.0-A) — 원본 objection-opinion · objection-decide · objection-decided 블록 값. */
const OBJ_AI_TEXT =
  'AI 초안 사용: 2차 하향 리뷰에서 업적·역량 초안을 만들었고 평가자가 고쳐 확정했습니다. AI 등급 제안: 참고로만 표시됐고 등급은 평가자가 직접 골랐습니다. 캘리브레이션: 이 사이클에서 대상이 아니었습니다.';
const OBJ_DECIDE_VIEW = {
  kind: 'full',
  id: 'obj2',
  status: 'submitted',
  submittedAt: '2026-05-30',
  daysLeft: 2,
  dueAt: '2026-06-09',
  pathLine: 'judge',
  targets: ['grade', 'ai'],
  reason: '결제 화면 리뉴얼의 전환율 개선은 제가 설계한 실험 결과인데, 리뷰에는 협업 조율만 언급되어 있습니다. 등급 판단에 AI 가 어떻게 쓰였는지도 알고 싶습니다.',
  files: [
    { id: 'f1', name: '결제-리뉴얼-전환율-리포트.pdf' },
    { id: 'f2', name: '실험-설계-문서.png' },
  ],
  disclosureRound: 2,
  opinions: [],
  canOpinion: true,
  canDecide: true,
  grades: GRADES.map((g) => ({ gradeKey: g.key, label: g.label })),
  currentGradeKey: 'meets',
  currentGradeLabel: '충족',
  shareCandidates: [{ userId: 'u-cms', name: '최민서', round: 1, sees: false }],
  aiSummary: OBJ_AI_TEXT,
};
const OBJ_VIEWS = {
  'objection-opinion': {
    ...OBJ_DECIDE_VIEW,
    id: 'obj1',
    status: 'in_review',
    submittedAt: '2026-06-03',
    daysLeft: 6,
    dueAt: '2026-06-13',
    pathLine: 'committee',
    targets: ['grade', 'content'],
    reason: '상반기 데이터 파이프라인 이관을 일정보다 3주 앞당겨 마쳤는데, 평가 내용에는 ‘일정 지연이 잦았다’고 적혀 있습니다. 지연은 이관 전 분기의 일이었습니다.',
    files: [{ id: 'f0', name: '파이프라인-이관-완료-보고.pdf' }],
    disclosureRound: 1,
    opinions: [{ id: 'op1', authorName: '한지원', seat: 'committee', createdAt: '2026-06-04T10:12', body: '이관 일정표를 확인했습니다. 지연 기술은 직전 분기 기록과 섞인 것으로 보입니다.' }],
    canDecide: false,
  },
  'objection-decide': OBJ_DECIDE_VIEW,
  'objection-decided': {
    ...OBJ_DECIDE_VIEW,
    status: 'decided',
    decision: { result: 'accepted', reason: '실험 설계 기여를 확인했습니다. 리뷰 내용에 반영합니다.', aiExplanation: OBJ_AI_TEXT, decidedAt: '2026-06-05', deciderName: '민현식', shareWithNames: ['최민서'] },
  },
};
/** 이의 화면 오른쪽 «제출한 리뷰» — 원본 data-measure="submitted-review" 값. */
const SUBMITTED_REVIEW = {
  'objection-opinion': {
    gradeLabel: '탁월',
    gradeTone: 'success',
    rows: [
      { key: 'perf', label: '성과', text: REOPENED_TEXT.perf },
      { key: 'how', label: '역량(How) 평가', text: REOPENED_TEXT.how },
      { key: 'gro', label: '이번 기간 성장한 영역 (Growth Demonstrated)', text: REOPENED_TEXT.gro },
    ],
    extraRows: [
      { key: 'conf', label: '캘리브레이션 위원회 전용 코멘트', text: 'pgvector·Whisper 최적화로 팀 전반 생산성에 기여했고, 리드 역할 전환 준비가 충분합니다. 위원회에서 탁월 등급 유지를 적극 지지합니다.' },
      { key: 'promo', label: '승진 고려 여부', text: '대상임 — 기술 리드 역할을 실질적으로 수행했고 KR 초과 달성. 차기 Tech Lead 승진을 추천합니다.' },
      { key: 'comp', label: '보상 조정 필요 수준', text: '어느 정도 필요 — 기여도 대비 보상이 시장 중위 이하로, 이탈 방지를 위해 단계적 조정을 권장합니다.' },
    ],
  },
  'objection-decide': { gradeLabel: '충족', gradeTone: 'progress' },
  'objection-decided': { gradeLabel: '충족', gradeTone: 'progress' },
};

/** 동료 리뷰 원문 창(창 peer-original) — 원본 최현우 값. 정다은은 원문 값이 없어 동료 답을 그대로 쓴다. */
const PEER_ORIGINAL = {
  pr1: {
    name: '최현우',
    role: 'Backend Engineer',
    rows: [
      { key: 'w', label: '업적 (What)', text: '박민준 님은 결제 모듈 리팩터링에서 엣지케이스를 사전에 식별해 장애를 예방했습니다. 특히 동시성 이슈를 코드 리뷰 단계에서 잡아낸 사례가 인상적이었습니다.' },
      { key: 'h', label: '역량 (How)', text: '리뷰 코멘트가 구체적이고 근거가 명확해 팀의 코드 품질 기준을 높였습니다.' },
      { key: 's', label: '강점', text: '결함 예방력, 꼼꼼한 코드 리뷰' },
      { key: 'i', label: '향후 보완할 점', text: 'API 스펙 문서화(KR2)는 기대만큼 진척되지 않아 다음 분기 보완이 필요합니다.' },
      { key: 'g', label: '이번 기간 성장한 영역', text: '리뷰 범위를 인프라 영역까지 확장하며 성장한 모습을 보였습니다.' },
    ],
    secret: { text: '승진 후보로 충분한 기술 역량을 갖췄다고 판단합니다. (피평가자 비공개)' },
  },
};

/** 06/04 10:12 꼴 — 원본 날짜 표기. */
const fmtObjDate = (iso) => {
  const s = String(iso ?? '');
  const md = s.slice(5, 10).replace('-', '/');
  return s.length > 10 ? `${md} ${s.slice(11, 16)}` : md;
};

const PEER_REVIEWERS = [
  { key: 'pr1', label: '최현우', named: true, role: 'Backend Engineer', submittedAt: '2026-04-26', answers: [{ id: 'pq1', itemCategory: 'work_achievement', itemLabel: '이번 기간 함께 일하며 인상 깊었던 점', textAnswer: '결제 모듈 동시성 이슈를 먼저 찾아 정리해 줘서 릴리스 일정을 지킬 수 있었습니다.' }] },
  { key: 'pr2', label: '정다은', named: true, role: 'Data Analyst', submittedAt: '2026-04-27', answers: [{ id: 'pq2', itemCategory: 'competency', itemLabel: '함께 일하며 아쉬웠던 점', textAnswer: 'API 스펙이 바뀔 때 공유가 조금 늦었던 적이 있습니다.' }] },
];
const PEER_NONE = { reviewers: PEER_REVIEWERS, writerCount: 2, canSummarize: true, summary: { status: 'none' } };
const PEER_SUMMARY_DONE = {
  ...PEER_NONE,
  summary: {
    status: 'ready',
    chunks: [
      { chunk: 'work_achievement', text: '코드 리뷰 과정에서 엣지케이스·동시성 문제를 꼼꼼히 잡아내는 강점이 여러 동료에게 언급되었습니다. API 스펙 문서화 속도에 대한 아쉬움도 일부 제기되었습니다.', sourceCount: 1 },
      { chunk: 'competency', text: '협업 시 소통은 친절하나 변경사항을 선제적으로 공유하는 빈도가 낮다는 의견이 있었습니다.', sourceCount: 1 },
    ],
  },
};

const PRIOR_ROUNDS = {
  status: 'ready',
  rounds: [
    {
      round: 1,
      evaluatorName: '최민서',
      submittedAt: '2026-05-02T17:40:00+09:00',
      editedAfterSubmitAt: '2026-05-03T09:12:00+09:00',
      gradeKey: 'meets',
      answers: [
        { id: 'pa1', itemLabel: '업적: 이번 기간 핵심 성과', textAnswer: '결제 화면 리뉴얼을 일정 안에 출시했고, 전환율 지표 개선에 직접 기여했다.' },
        { id: 'pa2', itemLabel: '역량: 협업', textAnswer: '디자인·백엔드와의 조율을 주도했다. 리뷰 응답이 늦은 주가 두 번 있었다.' },
        { id: 'pa3', itemLabel: '성장 영역: 향후 보완할 점', textAnswer: '테스트 자동화 범위를 넓히는 것을 다음 기간 목표로 제안한다.' },
      ],
      leaderComment: '안정적으로 기대 수준을 채웠다. 다음 기간에는 리드 역할을 맡겨 볼 생각이다.',
    },
  ],
};

/** 원본 화면의 문구(머리 제목 · 패널 머리 · 사유 칸 안내). 캔버스 기본 문구와 다른 것만. */
function labelsFor(round) {
  return {
    roundTitle: round >= 2 ? '{name} · 하향 리뷰 · {round}차' : '{name} · 하향 리뷰',
    formPanelTitle: '평가 템플릿',
    formPanelSub: 'HR 세팅 템플릿 기반 입력 · 등급은 리더가 직접 결정',
    formPanelTag: 'INPUT',
    evidencePanelTitle: '근거 데이터',
    evidencePanelSub: '읽기 전용 · 작성 시 참조',
    evidencePanelTag: 'REFERENCE',
    evidenceTitle: '팀원 셀프 리뷰',
    gradeTitle: '최종 등급 결정',
    assessmentGroupTitle: '',
    promoCompTitle: '승진 / 보상 고려',
    competencyFrameNote: '아래 항목은 어드민 설정의 역량 프레임(공통 / 직무 / 리더십)에서 가져옵니다. 역량 기준 상세는 어드민 역량 관리에서 확인하세요.',
    rationaleOptionalPlaceholder: '{label}에 이 점수를 준 이유를 적어주세요 (선택 · 권장)',
    gradeCaptionCalibOn: '캘리브레이션에서 조정될 수 있습니다 · AI 제안은 참고용입니다',
    gradeDecisionNote: '최종 등급은 리더가 근거를 종합하여 직접 결정합니다 · AI 제안 등급은 참고용입니다',
    submitCaptionCalibOn: '제출 후 캘리브레이션 단계에서 조정 가능',
    confidentialPh: '캘리브레이션 위원회에 전하고 싶은 의견을 작성하세요. 특별한 상황, 컨텍스트, 등급 판단 배경 등을 포함할 수 있습니다.',
    leaderCommentPh: '팀원에게 직접 전하는 메시지를 충실히 작성해주세요. 한 줄 코멘트는 무관심으로 받아들여질 수 있습니다. 다음 분기 기대사항, 응원, 방향성 등을 포함하세요.',
    historyTitle: '과거 평가 추이 (최근 4회)',
    // 제출 전 경고(창 submit-warning) — PLAN §3-C 문구 · 버튼은 원본 «취소 / 확인»
    rationaleMissingOne: '역량 항목 [{first}]에 사유가 입력되지 않았습니다. 계속 제출하시겠습니까?',
    rationaleMissingMany: '역량 항목 [{first} 외 {count}개]에 사유가 입력되지 않았습니다. 계속 제출하시겠습니까?',
    rationaleMissingContinue: '확인',
  };
}

/** PW-4001 · spec-eval-cycle §4.4-F — 근거 칸 맨 아래 «결과물» 칸(평가 기간 안에 끝낸 건만 · 끝낸 건 많은 순). */
const DELIVERABLES_M1 = {
  status: 'ready',
  groups: [
    {
      id: 'g1', name: '고객 제안서', projectName: 'PIVIT 개편', expectedCount: 5, doneCount: 2,
      items: [
        { id: 'd1', name: '국민카드 제안서', doneAt: '2026-03-10T01:00:00Z', aiAssisted: true, participants: [{ userId: 'm1', name: '박민준' }, { userId: 'm2', name: '이서연' }] },
        { id: 'd2', name: '신한 제안서', doneAt: '2026-04-02T01:00:00Z', aiAssisted: false, participants: [{ userId: 'm1', name: '박민준' }] },
      ],
    },
    {
      id: 'g2', name: '월간 릴리스', projectName: '결제 개편', expectedCount: null, doneCount: 1,
      items: [{ id: 'd3', name: '4월 릴리스 노트', doneAt: '2026-04-30T01:00:00Z', aiAssisted: false, participants: [{ userId: 'm1', name: '박민준' }] }],
    },
  ],
  onRetry: () => {},
};

const STATE_KNOB = {
  key: 'downwardState',
  label: '하향 리뷰 상태',
  options: [
    { value: 'default', label: '작성 전 (박민준 · 1차)' },
    { value: 'grade-required', label: '등급 없이 제출 (토스트)' },
    { value: 'ai-done', label: 'AI 초안 미확인' },
    { value: 'grade-selected', label: 'AI 초안 + 등급 고름' },
    { value: 'ai-confirmed', label: 'AI 초안 확인' },
    { value: 'align-partial', label: '정합성 검토 · 부분 부합' },
    { value: 'peer-summary-done', label: '동료 피드백 요약' },
    { value: 'deliverables', label: '근거 칸 결과물 (PW-4001)' },
    { value: 'ai-exhausted-trial', label: '체험 AI 한도 소진' },
    { value: 'self-not-submitted', label: '셀프 미제출 (이준혁)' },
    { value: 'round2', label: '2차 (윤서진)' },
    { value: 'submitted-done', label: '제출 완료' },
    { value: 'reopened', label: '다시 연 리뷰 (최현우)' },
    { value: 'readonly', label: '조회 전용' },
    { value: 'objection-opinion', label: '구성원 이의 · 의견만 (위원회 결정)' },
    { value: 'objection-decide', label: '구성원 이의 · 결정할 차례' },
    { value: 'objection-decided', label: '구성원 이의 · 결정 보냄' },
  ],
};
const MODAL_KNOB = {
  key: 'modal_downward',
  label: '하향 리뷰 창',
  options: [
    { value: 'default', label: '없음' },
    { value: 'self-review', label: '셀프 리뷰 전체 보기' },
    { value: 'peer-original', label: '동료 리뷰 원문 (최현우)' },
    { value: 'leave-confirm', label: '이탈 확인' },
    { value: 'submit-warning', label: '제출 전 경고 · 미확인 AI 초안' },
    { value: 'submit-warning-rationale', label: '제출 전 경고 · 사유 빈 역량' },
    { value: 'submit-warning-promo', label: '제출 전 경고 · 승진 사유 없음' },
    { value: 'objection-confirm', label: '이의 결정 확인' },
    { value: 'objection-confirm-error', label: '이의 결정 확인 · 보내기 실패' },
    { value: 'objection-confirm-already', label: '이의 결정 확인 · 이미 결정됨' },
  ],
};
const SUBMIT_WARNING = {
  'submit-warning': 'ai-unconfirmed',
  'submit-warning-rationale': 'rationale-missing',
  'submit-warning-promo': 'promo-reason-missing',
};
const OBJ_CONFIRM_STATE = {
  'objection-confirm': 'default',
  'objection-confirm-error': 'error',
  'objection-confirm-already': 'already-decided',
};
const GRADE_TOAST = '등급을 선택해야 제출할 수 있습니다.';
const DECIDED_TOAST = '결정을 보냈습니다';

/**
 * 하향 리뷰 데모 한 장 — 셀프 리뷰 창 열기/닫기 · 토스트처럼 누르면 바뀌는 것만 여기서 쥔다.
 * 상태·창 knob 은 처음 그릴 값이다.
 */
function DownwardReviewDemo({ k, go, closeProps = {} }) {
  const asModal = !!closeProps.onClose;
  // 큰 창 왼쪽 목록에서 고른 팀원 — 고르기 전에는 상태가 정한 사람(who)
  const [pickId, setPickId] = useState(null);
  const modal = k.modal_downward;
  const s0 = k.downwardState;
  // 창 knob 이 그 창이 뜨는 상태를 요구하면 상태를 맞춘다(미확인 AI 초안 경고 = AI 초안 · 이의 확인 = 결정할 차례).
  const s =
    modal === 'submit-warning' && !['ai-done', 'grade-selected'].includes(s0)
      ? 'grade-selected'
      : (modal === 'submit-warning-rationale' || modal === 'submit-warning-promo') && s0 === 'default'
        ? 'ai-confirmed'
        : OBJ_CONFIRM_STATE[modal] && s0 !== 'objection-decide'
          ? 'objection-decide'
          : s0;
  const [selfOpen, setSelfOpen] = useState(modal === 'self-review');
  // 동료 리뷰 원문 창 — 연 작성자 key. 원문 값이 없는 작성자(정다은)는 그가 낸 답으로 채운다.
  const [peerOpen, setPeerOpen] = useState(modal === 'peer-original' ? 'pr1' : null);
  const peerReviewer = PEER_REVIEWERS.find((r) => r.key === peerOpen);
  const peerOriginal = peerOpen
    ? PEER_ORIGINAL[peerOpen] ?? {
        name: peerReviewer?.label,
        role: peerReviewer?.role,
        rows: (peerReviewer?.answers ?? []).map((a) => ({ key: a.id, label: a.itemLabel, text: a.textAnswer })),
      }
    : null;
  const [objConfirm, setObjConfirm] = useState(OBJ_CONFIRM_STATE[modal] ?? null);
  const [toast, setToast] = useState(
    s === 'grade-required' ? GRADE_TOAST : s === 'objection-decided' ? DECIDED_TOAST : '',
  );
  const objection = OBJ_VIEWS[s];
  const who = s === 'self-not-submitted' ? WHO.m4 : s === 'round2' || objection ? WHO.r2 : s === 'reopened' || s === 'readonly' ? WHO.m2 : WHO.m1;
  const ai = ['ai-done', 'grade-selected', 'ai-confirmed', 'align-partial'].includes(s) || !!objection;
  const answers = ai ? aiAnswers(s !== 'ai-done' && s !== 'grade-selected') : s === 'reopened' || s === 'readonly' ? REOPENED_ANSWERS : undefined;
  const grade =
    ['grade-selected', 'ai-confirmed', 'align-partial'].includes(s) || objection ? 'meets' : s === 'reopened' || s === 'readonly' ? 'exceeds' : null;
  const submitted = s === 'reopened' || s === 'readonly' || !!objection;
  const back = () => go('team-status');
  const whoId = Object.keys(WHO).find((id) => WHO[id] === who);
  const picked = DOWNWARD_QUEUE.find((q) => q.id === pickId) ?? null;
  const shown = picked ?? who;
  const activeId = picked?.id ?? whoId;
  const rail = asModal ? (
    <EvalPeerQueueCard
      title="하향 리뷰 작성"
      description={`2026년 상반기 정기 평가 · 마감 ${s === 'round2' || objection ? '05/11' : '05/04'}`}
      items={DOWNWARD_QUEUE.map((q) => ({
        id: q.id,
        name: q.name,
        label: q.done ? '완료' : q.id === activeId ? '작성 중' : '대기',
        active: q.id === activeId,
        done: q.done,
      }))}
      onSelect={setPickId}
    />
  ) : null;
  const oneOnOne = s === 'self-not-submitted' ? ONE_ON_ONE.m4 : s === 'reopened' || s === 'readonly' ? ONE_ON_ONE.m2 : ONE_ON_ONE.m1;
  return (
    <>
      <EvalCycleLeaderCanvas
        key={`${s}-${modal}-${pickId}`}
        onClose={asModal ? back : undefined}
        closeLabel={closeProps.closeLabel}
        rail={rail}
        layout="form-first"
        deliverables={s === 'deliverables' ? DELIVERABLES_M1 : undefined}
        onBack={back}
        aiInHeader
        fieldVisibility={false}
        labels={labelsFor(s === 'round2' || objection ? 2 : 1)}
        evaluateeName={shown.name}
        cycle={{ id: 'c1', name: shown.sub, reviewSequence: { gradeCardPosition: 'bottom' } }}
        template={TEMPLATE}
        gradeOptions={GRADES}
        selfAnswers={s === 'self-not-submitted' ? [] : SELF_M1}
        selfSubmitted={s !== 'self-not-submitted'}
        selfReviewSummary={s === 'self-not-submitted' ? undefined : SELF_SUMMARY_M1}
        onOpenSelfReview={() => setSelfOpen(true)}
        selfReviewModal={
          selfOpen
            ? {
                name: who.name,
                sub: 'Engineering · Backend Engineer · 작성 참고용 (전체 보기)',
                rows: SELF_REVIEW_ROWS,
                onClose: () => setSelfOpen(false),
              }
            : null
        }
        oneOnOneNotes={oneOnOne}
        onOpenPeerOriginal={(r) => setPeerOpen(r.key)}
        peerOriginalModal={peerOriginal ? { ...peerOriginal, onClose: () => setPeerOpen(null) } : null}
        submittedReview={SUBMITTED_REVIEW[s] ?? null}
        showGradeMissing={s === 'grade-required'}
        leaderAnswers={answers}
        gradeKey={grade}
        submitted={submitted}
        locked={s === 'readonly' || objection ? true : submitted ? false : undefined}
        readOnlyView={s === 'readonly'}
        evidenceSignals={SIGNALS_M1}
        pastGrades={PAST_GRADES}
        peerSummary={s === 'peer-summary-done' ? PEER_SUMMARY_DONE : PEER_NONE}
        onPeerSummaryGenerate={() => {}}
        round={s === 'round2' || objection ? 2 : 1}
        rounds={2}
        higherRoundAssigned={s !== 'round2' && !objection}
        priorRounds={s === 'round2' ? PRIOR_ROUNDS : null}
        aiGradeSuggestion={ai && !objection ? AI_GRADE : null}
        aiDraftDisabledReason={s === 'ai-exhausted-trial' ? '체험 AI 사용량을 모두 썼습니다' : null}
        leaderComment=""
        onPolishLeaderComment={() => Promise.resolve(null)}
        onAlignmentCheck={() => Promise.resolve({ verdict: 'partial', matched: ['안정적', '협업'], missing: ['목표 달성'], total: 3 })}
        alignPreview={s === 'align-partial' ? { verdict: 'partial', matched: ['안정적', '협업'], missing: ['목표 달성'], total: 3 } : undefined}
        submitWarning={SUBMIT_WARNING[modal]}
        objection={
          objection
            ? {
                state: 'ready',
                view: objection,
                fmtDate: fmtObjDate,
                onOpinion: () => Promise.resolve(),
                onDecide: () => Promise.resolve(),
                onDownload: () => {},
              }
            : null
        }
        objectionConfirm={
          objConfirm
            ? {
                result: 'accepted',
                shareCount: 1,
                state: objConfirm,
                onCancel: () => setObjConfirm(null),
                onConfirm: () => {
                  setObjConfirm(null);
                  setToast(DECIDED_TOAST);
                },
              }
            : null
        }
        onAiDraft={submitted || s === 'submitted-done' ? undefined : () => new Promise(() => {})}
        showCompletion={s === 'submitted-done'}
        onBackToList={back}
        onGoCalibration={() => go('team-calib-report')}
        leavePrompt={modal === 'leave-confirm'}
        onLeaveSave={back}
        onLeaveDiscard={back}
        onLeaveStay={() => {}}
        onBlocked={(why) => why === 'grade' && setToast(GRADE_TOAST)}
        onSave={() => Promise.resolve()}
        onSubmit={() => Promise.resolve()}
        onSaveAssessment={() => Promise.resolve()}
        autoSaveMs={0}
      />
      <Toast
        message={toast}
        tone={toast === GRADE_TOAST ? 'warning' : 'success'}
        role={toast === GRADE_TOAST ? 'alert' : 'status'}
        onClose={() => setToast('')}
      />
    </>
  );
}

export const DOWNWARD_VIEWS = {
  'downward-review': {
    knobs: [STATE_KNOB, MODAL_KNOB],
    // knob 이 바뀌면 처음 값부터 다시 그린다.
    render: ({ k, go, closeProps }) => (
      <DownwardReviewDemo key={`${k.downwardState}-${k.modal_downward}`} k={k} go={go} closeProps={closeProps} />
    ),
  },
};
