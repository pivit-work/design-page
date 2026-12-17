import { useState } from 'react';
import {
  SegmentedControl,
  EvalPeerNominateCanvas,
  EvalPeerVolunteerCanvas,
  EvalCycleExcludedCanvas,
  EvalMyHomeCanvas,
  EvalCycleMemberCanvas,
  EvalUpwardReviewCanvas,
  EvalCycleReportCanvas,
  EvalReviewTargetRow,
  EvalPeerQueueCard,
  EvalExclusionInquiryModal,
} from '../components';
import {
  NOMINATE_CANDIDATES,
  VOLUNTEER_CANDIDATES,
  VOLUNTEER_REQUESTS,
  PEER_TEMPLATE,
} from './member-data.js';

/**
 * 평가 데모 — 「내 평가」 화면들(구성원 여섯 탭 + 평가 제외 안내). 묶음 A·B.
 * 원본: design-agent `screens/eval/{my-home,self-review,peer-nominate,peer-review,upward-review,my-report,excluded}.html`
 * 예시 값은 기획 `G. 성과평과 & feedback/eval-app.jsx` 의 ME · MY_EVAL · PEER_REQUESTS.
 *
 * 등록부 한 칸: { knobs?: [상태 스위처 knob], render(ctx) } — ctx = { role, k(knob 값), go(view), closeProps }
 */

/**
 * 내 평가 홈 단계 일곱 — 원본 my-home.html 의 ?state= 다섯 가지(default · deadline · after · not-target · empty).
 * 매니저(?role=manager)는 하향·캘리브레이션 줄에 들어갈 버튼이 생기지만 아직 «열리기 전»이라
 * 「내가 해야 할 일」 점은 비어 있다(원본 그대로). 어드민은 구성원과 같다.
 */
function phases(view, role) {
  const after = view === 'after';
  const notTarget = view === 'not-target';
  const evaluator = role === 'manager';
  // Figma PDS 17023:19477(2026-12-09 디자이너 시안) — 다섯 줄: 셀프(작성 중 · 계속 작성) · 동료(셀프 완료 후 오픈) ·
  // 하향 · 캘리브레이션(옅게) · 결과 확인(체크 · 리포트 보기). design-agent my-home.html 의 「동료 리뷰어 지정」·「상향 리뷰」
  // 줄은 시안에 없어 뺐다(탭으로는 그대로 간다).
  const selfStatus = after ? 'submitted' : view === 'deadline' ? 'not_started' : 'in_progress';
  const all = [
    { id: 'self', label: '셀프 리뷰', due: '04/20', status: selfStatus, actionable: !after },
    {
      id: 'peer',
      label: '동료 리뷰',
      due: '04/27',
      status: after ? 'not_started' : 'not_open',
      actionable: after,
      // 대상자가 아니면 셀프가 없으니 «셀프 완료 후 오픈»도 없다(PLAN §3-A PW-1761)
      waitsForSelf: !after && !notTarget,
    },
    { id: 'manager', label: '하향 리뷰', due: '05/04', status: 'not_open', actionable: evaluator, evaluator: true, owner: true },
    { id: 'calibration', label: '캘리브레이션', due: '05/09', status: 'not_open', actionable: evaluator, evaluator: true, owner: true },
    { id: 'report', label: '결과 확인', due: '05/12', status: after ? 'not_open' : 'arrived', actionable: !after, owner: true },
  ];
  // 대상자가 아니면 «받는 자리»(셀프 · 결과)는 서지 않는다 (구성원 정책 §3.2-B · PLAN §3-A 상태 non-target).
  return notTarget ? all.filter((p) => !['self', 'report'].includes(p.id)) : all;
}

/** 내 평가 홈 글 — Figma PDS 17023:19477 의 상태 글 · 담당 알약 · 「내가 해야 할 일」 줄 없음 */
const MY_HOME_LABELS = {
  todo: '',
  period: '대상 기간: {period}',
  status: { not_open: '시작 전', in_progress: '작성 중..', arrived: '제출 완료' },
  owner: { calibration: 'HR 경영진 조율' },
};

// 사람·사진은 Figma PDS 17023:19477 «내가 작성해야 할 동료 리뷰» 그대로(사진은 시안에서 내려받은 데모 파일)
const PEER_TASKS = [
  { cycleId: 'c1', evaluateeId: 'u2', name: '윤시우', avatar: '/eval-demo/peer-yoon.jpg', due: '04/27', submitted: false, sub: 'Engineering · 같은 스프린트 3회 참여, 상호 코드 리뷰 12회' },
  { cycleId: 'c1', evaluateeId: 'u3', name: '신예은', avatar: '/eval-demo/peer-shin.jpg', due: '04/27', submitted: false, sub: 'Data · API 연동 협업 2건, 공동 회의록 8개' },
];

/** 셀프 리뷰 데모 값 — 기획 eval-app.jsx 의 활동 요약 · KR. 평가지는 주지 않아 기본 폼(성과 · 역량 · 성장)이 선다. */
const SELF_ACTIVITY = {
  oneOnOne: ['2회 진행 (1/25, 3/15)', '번아웃 징후 논의 후 업무 조정 합의', '시니어 전환 로드맵 논의'],
  receivedFeedback: ['긍정 2건: 코드 리뷰 꼼꼼함, 엣지케이스', '개선 1건: 번들 최적화 신경 쓸 것', '동료 리뷰 4명이 남긴 피드백'],
  snippets: ['Auth 플로우 리팩토링 완료 (3/11)', '컴포넌트 라이브러리 정리 (3/8)', 'pgvector 검색 응답 3.2배 개선'],
};
const SELF_KRS = [
  // percent — 사람이 이미 넣은 달성률(Figma PDS 17978:82968 은 100 · 90 · 100 이 들어 있다)
  { id: 'kr1', title: 'pgvector 최적화', progress: 100, percent: 100 },
  { id: 'kr2', title: 'API 응답 3배 개선', progress: 90, percent: 90 },
  { id: 'kr3', title: '문서화 완료', progress: 100, percent: 100 },
];
/** 셀프 리뷰 평가지 — 원본 self-review.html 의 여덟 문항(서술 4 · 척도 4). 「0/8 항목 작성」 이 여기서 나온다. */
/** 셀프 리뷰 AI 상자 카드 넷 — 원본 self-review.html */
const SELF_AI_SUMMARY = {
  basis: '작성 기준: Backend Engineer · 핵심 가치 — 실행력 / 협업 / 성장',
  cards: [
    { title: 'OKR', items: ['KR1 pgvector 최적화 100%', 'KR2 API 응답 3배 개선', 'KR3 문서화 완료'] },
    { title: '데일리 스니핏', items: ['21일 작성 (기간 내 91%)', '평균 헬스체크 7.5점', '주요 키워드: 최적화·성능·문서화'] },
    { title: '받은 피드백', items: ['총 4건', '긍정 3건: 실행력·문서화 품질', '개선 제안 1건: 테스트 커버리지'] },
    { title: '1on1', items: ['2회 진행', '합의 사항: 리드 역할 전환 검토', '액션: Q2 목표 수립'] },
  ],
};
const SELF_TEMPLATE = {
  items: [
    { id: 'sq1', category: 'work_achievement', section: 'What / 성과', responseType: 'text', label: '이번 기간 주요 성과를 서술해주세요.', placeholder: '직접 작성하거나 아래 AI 초안을 활용하세요', aiReady: { badges: true, sources: ['스니핏 3/11', '스니핏 3/10', '스니핏 3/9'] } },
    { id: 'sq2', category: 'work_achievement', section: 'What / 성과', responseType: 'text', label: 'OKR/KR 달성도에 대한 코멘트를 작성해주세요.', placeholder: '직접 작성하거나 아래 AI 초안을 활용하세요', aiReady: { badges: true, sources: ['OKR 데이터'] } },
    { id: 'sq3', category: 'competency', section: 'How / 역량', responseType: 'scale', scaleMax: 5, rationale: false, label: '주도성 / 오너십' },
    { id: 'sq4', category: 'competency', section: 'How / 역량', responseType: 'scale', scaleMax: 5, rationale: false, label: '협업 · 커뮤니케이션' },
    { id: 'sq5', category: 'competency', section: 'How / 역량', responseType: 'scale', scaleMax: 5, rationale: false, label: '실행력' },
    { id: 'sq6', category: 'growth', section: 'Growth / 성장', responseType: 'text', label: '강점', placeholder: '직접 작성하거나 아래 AI 초안을 활용하세요', aiReady: { badges: true, sources: ['피드백 3건', '원온원 3/3'] } },
    { id: 'sq7', category: 'growth', section: 'Growth / 성장', responseType: 'text', label: '성장 영역', placeholder: '직접 작성하거나 아래 AI 초안을 활용하세요', aiReady: { badges: true, sources: ['피드백(개선 제안)', '원온원 합의 사항'] } },
    { id: 'sq8', category: 'growth', section: 'Growth / 성장', responseType: 'scale', scaleMax: 5, rationale: false, label: '성장 가능성' },
  ],
};
/** 상향 리뷰 데모 — 직속 리더 민현식. 문항·예시 글·공개 안내는 원본 upward-review.html 그대로. */
const UPWARD_VIS = {
  text: '이 항목은 평가 대상 리더에게 공개되지 않으며 인사담당자에게만 공개됩니다. 응답이 3명 이상 모였을 때만 공개됩니다.',
  toEvaluatee: false,
};
const UPWARD_DATA = {
  cycle: { id: 'c1', name: '2026년 상반기 정기 평가' },
  window: 'open',
  endsAt: '2026-04-30',
  target: { id: 'u9', name: '민현식', jobPosition: 'Engineering Manager', department: 'Engineering', sharedPeriod: '함께한 기간 1년 4개월' },
  reviewerCount: 5,
  minResponses: 3,
  answers: [],
  submitted: false,
  template: {
    items: [
      { id: 'uq1', category: 'direction', section: '방향 제시 (What)', responseType: 'text', required: true, visibilityNote: UPWARD_VIS, aiReady: { badges: true, sources: ['원온원 기록 12회', '의사결정 이력 4건'] }, label: '리더가 팀의 목표와 우선순위를 얼마나 분명하게 제시했는지 사례로 서술해주세요.', placeholder: '예: 분기 목표가 바뀌었을 때 어떤 방식으로 배경을 공유했는지' },
      { id: 'uq2', category: 'support', section: '성장 지원 (How)', responseType: 'text', required: true, visibilityNote: UPWARD_VIS, aiReady: { badges: true, sources: ['원온원 기록 12회', '팀 피드백 8건'] }, label: '리더가 나의 성장과 업무 수행을 어떻게 지원했는지 서술해주세요.', placeholder: '예: 피드백의 구체성, 막혔을 때의 도움, 성장 기회 제공 방식' },
      { id: 'uq3', category: 'support', section: '성장 지원 (How)', responseType: 'text', required: true, visibilityNote: UPWARD_VIS, aiDraftEnabled: false, label: '소통 방식에서 잘 이어가면 좋을 점과, 바뀌면 더 좋을 점을 각각 적어주세요.', placeholder: '이어가면 좋을 점 / 바뀌면 좋을 점을 나눠 적어주시면 요약에 그대로 반영됩니다' },
      { id: 'uq4', category: 'fairness', section: '공정성과 신뢰', responseType: 'text', required: true, visibilityNote: UPWARD_VIS, aiDraftEnabled: false, label: '업무 배분·평가·의사결정이 납득할 수 있게 이뤄졌는지 서술해주세요.', placeholder: '특정 사건을 지목하기보다 반복해서 관찰된 패턴을 적어주세요' },
    ],
  },
};
/** 내 리포트 데모 — 기획 eval-app.jsx MY_REPORT. */
const REPORT = {
  cycle: { id: 'c1', name: '2026년 상반기 정기 평가' },
  gradeMeta: '2026년 상반기 · 리더 확정 · 2026.05.12 발행',
  // 워크스페이스 등급 색(기본 탁월 = 초록 · PLAN §3-B 영역 5)
  gradeColor: 'var(--text-brand-secondary)',
  gradeKey: 'exceeds',
  gradeLabel: '탁월',
  insight: {
    sources: ['self', 'leader', 'peer', 'okr'],
    insight: '최현우 님은 2026년 상반기, 핵심 인프라 성능 개선과 문서화를 통해 팀 생산성을 눈에 띄게 높였습니다. pgvector 최적화, Whisper 파이프라인 개선, API 문서 자동화 등 KR 전반에 걸쳐 탁월한 실행력을 발휘했습니다.',
  },
  highlights: [
    { text: '검색 응답시간 3.2배 개선 (120ms에서 38ms로)', date: '2026-03-11' },
    { text: 'Whisper 배치 처리 동시 처리량 2배 달성', date: '2026-03-10' },
    { text: 'API 문서 자동화로 팀 온보딩 효율 향상', date: '2026-03-09' },
  ],
  peerSummary: {
    sub: '익명 종합 · 작성자 비공개',
    text: '동료들은 꼼꼼한 코드 리뷰 문화와 기술적 신뢰성을 높이 평가했습니다. 협업 시 명확한 커뮤니케이션이 팀 작업 속도를 높이는 데 기여한다는 의견이 있었습니다.',
  },
  peerAiSummaries: [
    { itemLabel: '함께 일하며 아쉬웠던 점', summary: '일정이 몰리는 시기에 진행 상황 공유가 늦어져 협업 부서가 기다리는 일이 있었다는 의견이 여러 건 있었습니다. 작업 범위를 미리 나눠 알려 주면 좋겠다는 제안이 이어졌습니다.', responseCount: 4 },
    { itemLabel: '이 동료에게 바라는 한 가지', summary: '리뷰에서 쌓은 판단 기준을 문서로 남겨 팀 전체가 쓸 수 있게 해 주기를 바란다는 의견이 공통으로 나왔습니다.', responseCount: 3, authorNames: ['이서연', '박도윤', '최민재'] },
    { itemLabel: '갈등 상황에서의 태도', summary: null, responseCount: 3 },
  ],
  // 성장 영역 & 개선 — 내 셀프 리뷰 답 중 리포트 칸이 기록된 것(강점 1 · 보완점 1)
  selfAnswers: [
    { id: 'sa-s', itemCategory: 'growth', growthType: 'strengths', textAnswer: '데이터 기반 성능 분석과 실행력이 뛰어납니다. 복잡한 백엔드 최적화 문제를 체계적으로 분해하고, 측정 가능한 결과로 연결하는 역량이 탁월합니다.' },
    { id: 'sa-i', itemCategory: 'growth', growthType: 'improvements', textAnswer: '테스트 커버리지를 체계적으로 높이는 습관이 필요합니다. 기능 구현 속도에 집중한 나머지 단위 테스트 작성이 후순위로 밀린 패턴이 반복되었습니다.' },
  ],
  leaderCommentAuthor: { name: '민현식', title: 'Engineering Manager', role: '하향 리뷰 작성자' },
  leaderComment: '이번 반기 동안 기대 이상의 성과를 달성했습니다. 다음 분기에는 리드 역할로 전환하여 팀 성장에도 기여해주길 기대합니다.',
  nextGoals: ['Q3 기술 리드 역할 1건 맡기', '테스트 커버리지 70% 이상 달성', '주니어 멤버 온보딩 주도'],
};
/** 평가 제외 안내 — 원본 excluded.html 사유별 문구 */
const EXCLUDED_LABELS = {
  probationMsg: '수습 기간 중인 구성원은 이번 사이클 평가 대상에 포함되지 않습니다.',
  leaveMsg: '휴직 중인 기간에는 평가 사이클에 참여하지 않습니다.',
  manualMsg: 'HR 또는 관리자가 이번 평가 사이클에서 직접 제외 처리했습니다.',
  roleChangeMsg: '평가 기간 중 직무가 변경된 경우, 공정한 평가를 위해 이번 사이클에서 제외됩니다.',
  notInScopeTitle: '이번 사이클 평가 대상자가 아닙니다',
  notInScopeMsg: '이번 평가 사이클은 HR이 직접 지정한 특정 구성원만을 대상으로 운영됩니다. 수습 사원, 특정 인원 대상 별도 사이클 등에 활용되는 방식입니다.',
  dateBasedMsg: '평가 기준일 전후 직급 변경이 발생한 경우, 정확한 역할 기준 평가를 위해 해당 사이클에서 제외됩니다.',
  typeLabels: { promotion_change: '승진/직급 변경' },
  dateBasedSuffix: '으로 이번 평가에서 제외됩니다',
  unknownTypeTitle: '이번 평가 사이클 대상에 포함되지 않습니다',
  typeMessages: { employment_type: 'HR에 문의하세요.' },
};
const EXCLUDED_CRITERIA = [
  { label: '입사일', value: '2025-12-01' },
  { label: '평가 기준일', value: '2026-01-01' },
  { label: '수습 종료일', value: '2026-02-28', note: '입사일 기준 수습 기간이 아직 종료되지 않아 이번 사이클 대상에서 제외되었습니다.' },
  { label: '다음 참여 예상', note: '2026 하반기 정기평가 (2026-07-01 시작)부터 정식 평가 대상에 포함됩니다.' },
];
/** 맡은 일 3건 — 원본 excluded.html ?state=duties */
const EXCLUDED_DUTIES = [
  { id: 'peer', title: '동료 리뷰', meta: '마감 04/27', status: '작성 전', tone: 'warning', onOpen: () => {} },
  { id: 'down', title: '팀원 하향 리뷰', meta: '평가자 · 팀 평가 관리 · 마감 05/04', status: '진행 중', tone: 'progress', onOpen: () => {} },
  { id: 'calib', title: '캘리브레이션', meta: '위원(초대) · 캘리브레이션 · 마감 05/09', status: '열리기 전', tone: 'disabled' },
];
const EXCLUDED_PREV = [{ label: '2025 하반기 정기평가 ∙ 2025.07 – 2025.12', value: '충족' }];
const EXCLUDED_INQUIRY = {
  manager: {
    title: '매니저에게 문의',
    description: '평가 제외 사유 또는 기타 문의 사항을 전달합니다.',
    placeholder: '문의 내용을 입력하세요 (예: 평가 제외 사유를 알고 싶습니다)',
    sentText: '매니저에게 전달되었습니다',
    countLabel: '{n} / {max}',
    rows: 5,
    testId: 'evx-inquiry-manager',
  },
  hr: {
    title: 'HR에게 문의',
    description: '평가 제외 사유 또는 기타 문의 사항을 전달합니다.',
    placeholder: '문의 내용을 입력하세요',
    sentText: 'HR에게 전달되었습니다',
    rows: 4,
    testId: 'evx-inquiry-hr',
  },
  hrScopeDesc: '이번 사이클 평가 대상 포함 여부에 대해 문의합니다.',
};
const EXCLUDED_NEXT = {
  probation: null,
  leave: '복직 후 첫 번째 평가 사이클부터 자동으로 평가 대상에 포함됩니다. 별도 신청이나 설정은 필요하지 않습니다.',
  manual: '자세한 사유는 HR 또는 담당 매니저에게 문의하세요. 정보 보호 정책에 따라 제외 사유를 시스템에서 직접 표시하지 않습니다.',
  role_change: '다음 사이클부터 새로운 역할 기준으로 평가에 참여합니다. 평가 항목 및 기준이 새 직무에 맞게 재구성됩니다.',
  not_in_scope: '이번 사이클 대상 포함 여부는 HR 또는 담당 매니저에게 문의하세요.',
  unknown: null,
  dateBased: '해당 사유가 해소되면 다음 사이클부터 자동으로 평가 대상에 포함됩니다.',
};
const CYCLE = { id: 'c1', name: '2026년 상반기 정기 평가 · 마감 04/20 · 적용 템플릿 표준' };
// 셀프 리뷰 창 머리 부제 — Figma PDS 17978:82968 은 «적용 템플릿» 없이 사이클 · 마감만
const SELF_CYCLE = { id: 'c1', name: '2026년 상반기 정기 평가 · 마감 04/20' };


/**
 * 동료 리뷰어 지정 허브 — [내 리뷰어 지정 | 자발적 리뷰 신청] 두 칸(원본 peer-nominate.html ?tab=).
 * 탭은 화면 안에서 바뀌므로 데모 감싸개가 상태를 갖는다(처음 탭은 knob).
 */
/** 동료 리뷰 작성 창 왼쪽 목록 — 줄을 누르면 그 동료의 리뷰로 바뀐다(데모는 머리 줄 이름 · 부서만 바꾼다). */
const PEER_QUEUE = [
  { id: 'p1', name: '박민준', photo: '/eval-demo/peer-yoon.jpg', dept: 'Engineering', history: '같은 스프린트 3회 참여, 상호 코드 리뷰 12회', status: '작성 중' },
  { id: 'p2', name: '정다은', photo: '/eval-demo/peer-shin.jpg', dept: 'Data', history: '공동 회의 4회, 데이터 파이프라인 공동 작업', status: '대기' },
  { id: 'p3', name: '이서연', dept: 'Design', history: '디자인 리뷰 6회 참여', status: '완료', done: true },
];

function PeerReviewDemo({ go, closeProps }) {
  const [peerId, setPeerId] = useState('p1');
  const peer = PEER_QUEUE.find((p) => p.id === peerId) ?? PEER_QUEUE[0];
  const asModal = !!closeProps.onClose;
  const queue = (
    <EvalPeerQueueCard
      title="동료 리뷰 작성"
      description="2026년 상반기 정기 평가 · 마감 04/27"
      items={PEER_QUEUE.map((p) => ({ id: p.id, name: p.name, label: p.status, active: p.id === peer.id, done: p.done }))}
      onSelect={setPeerId}
    />
  );
  return (
    <EvalCycleMemberCanvas
      key={peer.id}
      noScore
      showVisibility
      progressChips={false}
      sheetLook={asModal ? 'pds' : 'default'}
      labels={{
        title: '동료 리뷰 작성',
        back: '내 평가 홈',
        pageNotice: '이 내용은 작성 참고용으로만 제공됩니다. 이 화면에서 피평가자에게 보이는 항목과 공개 범위는 각 항목 하단의 가시성 안내를 확인하세요.',
        submitNote: '제출 후에는 마감 전까지 수정 가능합니다',
        ...(asModal ? { save: '임시 저장' } : {}),
      }}
      cycle={{ id: 'c1', name: '2026년 상반기 정기 평가 · 마감 04/27' }}
      template={PEER_TEMPLATE}
      status={peer.done ? 'submitted' : 'draft'}
      answers={[]}
      onBack={() => go('my-home')}
      headNote="이 리뷰는 익명으로 종합 요약됩니다."
      headerSlot={
        asModal ? (
          <EvalReviewTargetRow size="lg" name={peer.name} photo={peer.photo} sub={`${peer.dept} · 협업 이력: ${peer.history}`} />
        ) : (
          <EvalReviewTargetRow
            name={peer.name}
            tag="AI 협업 이력 기반 초안"
            sub={`${peer.dept} · 협업 이력: ${peer.history}`}
          />
        )
      }
      countOptional={false}
      rail={queue}
      onSave={() => Promise.resolve()}
      onSubmit={() => Promise.resolve()}
      onAiDraft={() => Promise.resolve({})}
      aiDraftAllButton={false}
      {...closeProps}
    />
  );
}

function PeerNominateDemo({ initialTab, state, onBack }) {
  const [tab, setTab] = useState(initialTab);
  const segment = (
    <SegmentedControl
      items={[
        { value: 'nominate', label: '내 리뷰어 지정' },
        { value: 'volunteer', label: '자발적 리뷰 신청' },
      ]}
      value={tab}
      onChange={setTab}
    />
  );
  if (tab === 'volunteer') {
    return (
      <EvalPeerVolunteerCanvas
        candidates={VOLUNTEER_CANDIDATES}
        requests={state === 'v-no-history' ? [] : VOLUNTEER_REQUESTS}
        segment={segment}
        layout="table"
        onBack={onBack}
        labels={{ headMeta: '2026년 상반기 정기 평가 · 마감 04/23' }}
        onSubmit={() => Promise.resolve()}
      />
    );
  }
  const locked = state === 'locked-confirmed' || state === 'locked-closed';
  return (
    <EvalPeerNominateCanvas
      candidates={NOMINATE_CANDIDATES}
      selected={state === 'under-min' ? NOMINATE_CANDIDATES.slice(0, 1) : NOMINATE_CANDIDATES.slice(0, 2)}
      submitted={state === 'submitted' || locked}
      locked={locked}
      lockReason={state === 'locked-confirmed' ? 'leader_confirmed' : state === 'locked-closed' ? 'phase_closed' : null}
      belowMinimum={state === 'under-min'}
      segment={segment}
      layout="table"
      onBack={onBack}
      labels={{ subtitle: '2026년 상반기 정기 평가 · 마감 04/23' }}
      onSubmit={() => Promise.resolve()}
    />
  );
}


export const MEMBER_VIEWS = {
  'my-home': {
    knobs: [
      {
        key: 'myHome',
        label: '내 평가 홈',
        options: [
          { value: 'default', label: '기본 (리포트 도착)' },
          { value: 'deadline', label: '셀프 마감 D-1' },
          { value: 'peer-deadline', label: '동료 마감 임박' },
          { value: 'after', label: '셀프 제출 뒤' },
          { value: 'not-target', label: '대상자 아님' },
          { value: 'empty', label: '진행 중 평가 없음' },
          { value: 'loading', label: '불러오는 중' },
          { value: 'failed', label: '불러오기 실패' },
        ],
      },
    ],
    render: ({ role, k, go }) => {
      const view = k.myHome;
      const cycles =
        view === 'empty'
          ? []
          : [
              {
                id: 'c1',
                name: '2026년 상반기 정기 평가',
                period: '2026.01.01 – 2026.06.30',
                phases: phases(view, role),
                notTarget: view === 'not-target' ? { exclusion: { exclusionType: 'not_in_scope' } } : undefined,
              },
            ];
      return (
        <EvalMyHomeCanvas
          labels={MY_HOME_LABELS}
          state={view === 'loading' ? 'loading' : view === 'failed' ? 'failed' : 'ready'}
          cycles={cycles}
          reportBanner={view === 'default' ? { cycleId: 'c1', cycleName: '2026년 상반기 정기 평가', gradeLabel: 'Exceeds' } : null}
          selfDueBanner={view === 'deadline' ? { cycleId: 'c1', daysLeft: 1, dueDate: '2026.04.20' } : null}
          peerDueBanner={view === 'peer-deadline' ? { cycleId: 'c1', count: 2 } : null}
          peerTasks={view === 'empty' || view === 'not-target' ? [] : PEER_TASKS}
          onRetry={() => {}}
          onPhaseClick={(_, phaseId) => {
            // 하향 → 팀 평가 관리, 캘리브레이션 → 팀 평가 관리 «캘리브레이션 위원회» 탭(원본 버튼 href · 정책 PW-2739)
            const to = {
              self: 'self-review',
              peer_nominate: 'peer-nominate',
              peer: 'peer-review',
              upward: 'upward-review',
              manager: 'team-status',
              calibration: 'team-committee',
              report: 'my-report',
            }[phaseId];
            if (to) go(to);
          }}
          onViewReport={() => go('my-report')}
          onWriteSelf={() => go('self-review')}
          onWritePeer={() => go('peer-review')}
        />
      );
    },
  },
  'self-review': {
    render: ({ closeProps }) => (
      <EvalCycleMemberCanvas
        selfReview
        trackAiDraft
        progressChips={false}
        sheetLook="pds"
        labels={{
          title: '셀프 리뷰 작성',
          // 아래 글은 Figma PDS 17978:82968(2026-12-09 디자이너 시안) 그대로
          actPeriodLine: '2026.01.01 ~ 2026.06.30',
          actOneOnOne: '1on1 미팅',
          writeDivider: '',
          aiDraft: '전체 AI 초안 생성',
          save: '임시 저장',
          actKrMemoPlaceholder: '달성 근거를 간략히 메모',
          actKrNote: '이 정보는 AI 초안 생성에도 활용됩니다. 내용이 다르다면 수동으로 수정해주세요.',
          actPeriodSub: '셀프 리뷰 작성 전 아래 내용을 참고하세요. 잘 기억나지 않는 성과를 확인하고 정리해보세요.',
          evidenceSelfTitle: '',
          scoreLabel: '',
          competencyRefBadge: '',
          submitNote: '제출 후에는 마감 전까지 수정 가능합니다',
          sectionSub: {
            'What / 성과': '서술 2문항 · KR 달성률',
            'How / 역량': '척도 3문항',
            'Growth / 성장': '서술 2문항 · 척도 1문항',
          },
        }}
        aiSummary={SELF_AI_SUMMARY}
        krPlacement="first-item"
        // 2026-12-17 사용자 결정 — 근거 칸은 동료 리뷰 «동료 목록»과 같은 창 왼쪽 칸 모양으로
        evidencePlacement="side"
        submitRow="plain"
        template={SELF_TEMPLATE}
        cycle={SELF_CYCLE}
        status="draft"
        answers={[]}
        activitySummary={SELF_ACTIVITY}
        krProgress={SELF_KRS}
        aiPeriod="2026.01 – 2026.06"
        onSave={() => Promise.resolve()}
        onSubmit={() => Promise.resolve()}
        onAiDraft={() => Promise.resolve({})}
        onAiPolish={() => Promise.resolve({})}
        onKrProgressSave={() => Promise.resolve()}
        {...closeProps}
      />
    ),
  },
  'peer-nominate': {
    knobs: [
      {
        key: 'peerNominateTab',
        label: '동료 리뷰어 지정 탭',
        options: [
          { value: 'default', label: '내 리뷰어 지정' },
          { value: 'volunteer', label: '자발적 리뷰 신청' },
        ],
      },
      {
        key: 'peerNominate',
        label: '동료 리뷰어 지정 상태',
        options: [
          { value: 'default', label: '지정 전 (AI 추천 2명 체크)' },
          { value: 'under-min', label: '최소 인원 미달' },
          { value: 'submitted', label: '제출함 (리더 확정 전)' },
          { value: 'locked-confirmed', label: '리더 확정으로 잠김' },
          { value: 'locked-closed', label: '단계 종료로 잠김' },
          { value: 'v-no-history', label: '자발적 신청 — 내역 없음' },
        ],
      },
    ],
    render: ({ k, go }) => (
      <PeerNominateDemo
        initialTab={k.peerNominateTab === 'volunteer' ? 'volunteer' : 'nominate'}
        state={k.peerNominate}
        onBack={() => go('my-home')}
      />
    ),
  },
  'peer-review': {
    // 🔴 2026-12-09 사용자 결정 — 셀프 리뷰 작성과 같은 큰 창(pds 모양) + 창 왼쪽에 동료 목록 카드.
    // 창으로 띄우지 않으면(상태 스위처 «화면 안») 예전처럼 2열 본문 페이지로 그린다.
    render: ({ go, closeProps }) => <PeerReviewDemo go={go} closeProps={closeProps} />,
  },
  'upward-review': {
    render: ({ closeProps }) => (
      <EvalUpwardReviewCanvas
        state="ready"
        data={UPWARD_DATA}
        progressChips={false}
        // 2026-12-09 평가 메뉴 점검 — 셀프 · 동료 리뷰 작성 창과 같은 시안 모양(면 없는 X · 그라데이션 [초안 보기] · 아래 줄 버튼 둘)
        sheetLook="pds"
        labels={{ form: { submitNote: '제출 후에는 마감 전까지 수정 가능합니다' } }}
        aiDraftAllButton={false}
        onSave={() => Promise.resolve()}
        onSubmit={() => Promise.resolve()}
        onAiDraft={() => Promise.resolve({})}
        {...closeProps}
      />
    ),
  },
  'my-report': {
    knobs: [
      {
        key: 'objection',
        label: '이의 제기',
        options: [
          { value: 'default', label: '접수 가능' },
          { value: 'submitted', label: '접수됨' },
          { value: 'in-review', label: '검토 중' },
          { value: 'accepted', label: '결정 · 수용' },
          { value: 'rejected', label: '결정 · 기각' },
          { value: 'closed', label: '접수 기간 지남' },
        ],
      },
    ],
    render: ({ k, closeProps }) => <MyReportDemo key={k.objection} k={k} closeProps={closeProps} />,
  },
  excluded: {
    knobs: [
      {
        key: 'excluded',
        label: '평가 제외 사유',
        options: [
          { value: 'default', label: '수습 기간' },
          { value: 'leave', label: '휴직' },
          { value: 'manual', label: '개별 제외' },
          { value: 'role_change', label: '직무 변경' },
          { value: 'not_in_scope', label: '대상 아님' },
          { value: 'promotion_change', label: '승진/직급 변경(기준일)' },
          { value: 'custom', label: '커스텀 조건' },
          { value: 'unknown', label: '모르는 유형' },
          { value: 'duties', label: '맡은 일 있음' },
          { value: 'duties-reason-open', label: '맡은 일 · 사유 펼침' },
          { value: 'prev-result', label: '지난 평가 결과' },
        ],
      },
      {
        key: 'inquiry',
        label: '문의 창',
        options: [
          { value: 'default', label: '닫힘' },
          { value: 'manager', label: '매니저에게 문의' },
          { value: 'manager-sent', label: '매니저 · 전달됨' },
          { value: 'hr', label: 'HR에게 문의' },
          { value: 'hr-sent', label: 'HR · 전달됨' },
        ],
      },
    ],
    render: ({ k, go }) => <ExcludedDemo key={k.inquiry} k={k} go={go} />,
  },
};

/** 평가 제외 데모 — 사유 · 맡은 일 · 지난 결과 · 문의 창(원본 excluded.html / excluded--inquiry-*) */
/** 이의 데모의 바탕 — 접수 기간 · 답변 기한 · 공개 시작 단계(1차 팀장 → 2차 본부장) · 판단자(평가위원회). */
const OBJECTION_BASE = {
  windowEndsLabel: '2026.05.26',
  replyDays: 10,
  line: [
    { round: 1, name: '박준서' },
    { round: 2, name: '민현식' },
  ],
  judge: { route: 'committee', name: '' },
};
const OBJECTION_ITEM = {
  status: 'submitted',
  targets: ['content'],
  reason: '상반기 Whisper 파이프라인 개선 과제의 기여 범위가 리더 코멘트에 일부만 반영되어 있습니다. 배치 처리 설계와 장애 대응까지 맡았던 내용을 다시 확인해 주시기 바랍니다.',
  dueLabel: '2026.05.26',
  overdue: false,
  disclosureRound: 2,
  files: [{ id: 'f1', name: 'whisper-개선-작업기록.pdf' }],
  interimNote: null,
  decision: null,
};
const OBJECTION_DECISION = {
  accepted: {
    result: 'accepted',
    reason: '배치 처리 설계와 장애 대응 기여를 확인했습니다. 리더 코멘트에 해당 기여를 추가로 기록하고, 다음 평가의 근거 자료로 남깁니다.',
    decidedLabel: '2026.05.22',
    route: 'committee',
  },
  rejected: {
    result: 'rejected',
    reason: '제출하신 작업 기록을 검토했으나, 리더 코멘트가 이미 같은 기여를 근거로 작성되어 있어 평가 내용은 그대로 유지합니다.',
    decidedLabel: '2026.05.22',
    route: 'committee',
  },
};
/** 상태 스위처 값 → 화면이 받는 `objection`(서버가 정한 상태 그대로 · EvalReportObjection.jsx 머리 주석). */
function objectionOf(knob) {
  if (knob === 'closed') return { ...OBJECTION_BASE, state: 'closed', item: null };
  if (knob === 'submitted') return { ...OBJECTION_BASE, state: 'active', item: OBJECTION_ITEM };
  if (knob === 'in-review') return { ...OBJECTION_BASE, state: 'active', item: { ...OBJECTION_ITEM, status: 'in_review' } };
  if (knob === 'accepted' || knob === 'rejected') {
    return { ...OBJECTION_BASE, state: 'decided', item: { ...OBJECTION_ITEM, status: 'decided', decision: OBJECTION_DECISION[knob] } };
  }
  return { ...OBJECTION_BASE, state: 'open', item: null };
}

/**
 * 내 리포트 — [이의 제기] → 접수 칸 → [접수] → «접수됨» 블록 → [철회] 로 다시 접수 가능까지 한 바퀴 돈다.
 * 전에는 없는 상태값(`available`)을 넘겨 버튼만 뜨고 눌러도 아무 일이 없었다 — 접수 가능은 `open` 이다.
 */
function MyReportDemo({ k, closeProps }) {
  const [objection, setObjection] = useState(() => objectionOf(k.objection));
  const [files, setFiles] = useState([]);
  return (
    <EvalCycleReportCanvas
      {...REPORT}
      labels={{ insightTitle: '종합 요약' }}
      sections={{ okr: false }}
      objection={objection}
      objectionReasonMaxLength={2000}
      onObjectionUploadFile={async (file) => {
        const saved = { id: `up-${Date.now()}`, name: file.name };
        setFiles((prev) => [...prev, saved]);
        return saved;
      }}
      onObjectionSubmit={async ({ targets, reason, disclosureRound, fileIds }) => {
        setObjection({
          ...OBJECTION_BASE,
          state: 'active',
          item: {
            ...OBJECTION_ITEM,
            targets,
            reason,
            disclosureRound,
            files: files.filter((f) => (fileIds ?? []).includes(f.id)),
          },
        });
        return true;
      }}
      onObjectionWiden={async (round) => {
        setObjection((prev) => ({ ...prev, item: { ...prev.item, disclosureRound: round } }));
        return true;
      }}
      onObjectionWithdraw={async () => {
        setFiles([]);
        setObjection({ ...OBJECTION_BASE, state: 'open', item: null });
      }}
      onPrint={() => {}}
      {...closeProps}
    />
  );
}

function ExcludedDemo({ k, go }) {
  const knobInquiry = k.inquiry && k.inquiry !== 'default' ? k.inquiry : null;
  const [inquiry, setInquiry] = useState(knobInquiry);
  const state = k.excluded;
  const duties = state === 'duties' || state === 'duties-reason-open';
  const prev = state === 'prev-result';
      const type = k.excluded === 'default' || duties || prev ? 'probation' : k.excluded;
      const exclusion =
        type === 'promotion_change'
          ? { exclusionType: type, referenceDate: '2026-01-01', referenceDateDirection: 'after' }
          : type === 'custom'
            ? { exclusionType: type, customLabel: '평가 예외 처리로 이번 평가에서 제외됩니다', customDateBasis: 'HR이 정의한 커스텀 제외 조건에 해당합니다. 자세한 내용은 HR에 문의하세요.' }
            : type === 'unknown'
              ? { exclusionType: 'employment_type' }
              : { exclusionType: type };
      const probation = type === 'probation';
      return (
        <>
        <EvalCycleExcludedCanvas
          variant="panel"
          member={{ name: '김지수', initials: 'KJ', department: 'Engineering · Frontend Engineer' }}
          cycle={{ name: '2026년 상반기 정기 평가', startDate: '2026.01.01', endDate: '2026.06.30' }}
          exclusion={exclusion}
          labels={EXCLUDED_LABELS}
          criteria={probation ? EXCLUDED_CRITERIA : []}
          nextNote={type in EXCLUDED_NEXT ? EXCLUDED_NEXT[type] : EXCLUDED_NEXT.dateBased}
          onHome={probation ? undefined : () => go('my-home')}
          onViewOkr={probation ? () => {} : undefined}
          onContactManager={() => setInquiry('manager')}
          onContactHr={['not_in_scope', 'promotion_change', 'custom'].includes(type) ? () => setInquiry('hr') : undefined}
          onViewTimeline={() => {}}
          duties={duties ? EXCLUDED_DUTIES : []}
          defaultReasonOpen={state === 'duties-reason-open'}
          key={state}
          prevResults={prev ? EXCLUDED_PREV : []}
          onViewPrevReport={prev ? () => go('my-report') : undefined}
        />
        {inquiry && (
          <EvalExclusionInquiryModal
            key={inquiry}
            {...(inquiry.startsWith('manager') ? EXCLUDED_INQUIRY.manager : EXCLUDED_INQUIRY.hr)}
            description={
              inquiry.startsWith('hr') && type === 'not_in_scope'
                ? EXCLUDED_INQUIRY.hrScopeDesc
                : (inquiry.startsWith('manager') ? EXCLUDED_INQUIRY.manager : EXCLUDED_INQUIRY.hr).description
            }
            sent={inquiry.endsWith('-sent')}
            submitLabel="보내기"
            cancelLabel="취소"
            closeLabel="닫기"
            onSubmit={() => setInquiry(inquiry.startsWith('manager') ? 'manager-sent' : 'hr-sent')}
            onClose={() => setInquiry(null)}
          />
        )}
        </>
      );
}
