/**
 * 평가 데모 — 「내 평가」 묶음 A·B 의 긴 데모 값(동료 리뷰어 지정 · 자발적 신청 명부).
 * 원본: design-agent `screens/eval/peer-nominate.html` (PLAN §4.4 AI_RECOMMENDED_PEERS · COMPANY_DIRECTORY · MY_VOLUNTEER_REQUESTS).
 */

/** 내 리뷰어 지정 후보 — 원본 표 다섯 줄. 앞의 둘이 AI 추천(기본 체크). */
export const NOMINATE_CANDIDATES = [
  { id: 'p1', initials: 'PM', name: '박민준', department: 'Engineering', collab: '스프린트 3회, 코드 리뷰 12회', aiRecommended: true },
  { id: 'p2', initials: 'JD', name: '정다은', department: 'Data', collab: 'API 연동 협업 2건', aiRecommended: true },
  { id: 'p3', initials: 'LJ', name: '이준혁', department: 'Engineering', collab: '공동 회의 6건' },
  { id: 'p4', initials: 'KS', name: '김서연', department: 'Design', collab: '디자인 리뷰 협업 4건' },
  { id: 'p5', initials: 'OT', name: '오태양', department: 'Engineering', collab: '같은 팀 스프린트 5회' },
];

/** 회사 명부 100명 — 부서마다 10명, 협업 이력 한 줄은 부서마다 같다(원본 그대로). */
const DIRECTORY = [
  ['Engineering', '프로젝트 협업 3회', ['김민준', '한은우', '김서연', '한유진', '김도윤', '한지훈', '김지우', '한다은', '김하준', '한시우']],
  ['Data', '코드 리뷰 8회', ['이수아', '오하은', '이지민', '오준혁', '이현우', '오소율', '이은우', '오민준', '이유진', '오서연']],
  ['Product', '공동 회의 5건', ['박시우', '서하준', '박채원', '서예은', '박태양', '서지호', '박하은', '서수아', '박준혁', '서지민']],
  ['Design', '스프린트 4회', ['최서연', '신유진', '최도윤', '신지훈', '최지우', '신다은', '최하준', '신시우', '최예은', '신채원']],
  ['Marketing', 'API 연동 2건', ['정지민', '권준혁', '정현우', '권소율', '정은우', '권민준', '정유진', '권서연', '정지훈', '권도윤']],
  ['Sales', '디자인 리뷰 4회', ['강채원', '황예은', '강태양', '황지호', '강하은', '황수아', '강준혁', '황지민', '강소율', '황현우']],
  ['HR', '분기 협업 다수', ['조도윤', '안지훈', '조지우', '안다은', '조하준', '안시우', '조예은', '안채원', '조지호', '안태양']],
  ['Finance', '동일 스쿼드', ['윤현우', '송소율', '윤은우', '송민준', '윤유진', '송서연', '윤지훈', '송도윤', '윤다은', '송지우']],
  ['Operations', '교차 기능 협업', ['장태양', '전지호', '장하은', '전수아', '장준혁', '전지민', '장소율', '전현우', '장민준', '전은우']],
  ['CS', '온보딩 멘토', ['임지우', '홍다은', '임하준', '홍시우', '임예은', '홍채원', '임지호', '홍태양', '임수아', '홍하은']],
];
/** 이미 신청한 세 사람(원본 «신청함») */
const REQUESTED = new Set(['김민준', '한은우', '이수아']);

export const VOLUNTEER_CANDIDATES = DIRECTORY.flatMap(([department, collab, names], d) =>
  names.map((name, i) => ({
    id: `v${d}-${i}`,
    name,
    department,
    collab,
    ...(REQUESTED.has(name) ? { relation: 'requested' } : null),
  })),
);

/** 내 신청 내역 세 건 — 원본 표 그대로(이름이 명부와 어긋나는 것도 원본 데이터 그대로). */
export const VOLUNTEER_REQUESTS = [
  {
    id: 'r1',
    evaluatee: { id: 'h1', initials: 'JD', name: '정다은', department: 'Data' },
    createdAt: '2026-04-12',
    requestReason: '데이터 파이프라인 개편을 함께하며 문제해결 역량을 가까이서 관찰했습니다.',
    status: 'leader_approved',
  },
  {
    id: 'r2',
    evaluatee: { id: 'h2', initials: 'PM', name: '박민준', department: 'Engineering' },
    createdAt: '2026-04-14',
    requestReason: '결제 모듈 협업 과정에서 커뮤니케이션과 오너십이 인상적이었습니다.',
    status: 'pending_leader_review',
  },
  {
    id: 'r3',
    evaluatee: { id: 'h3', initials: 'KS', name: '김서연', department: 'Design' },
    createdAt: '2026-04-10',
    requestReason: '디자인 QA 협업 경험을 바탕으로 관점을 남기고 싶습니다.',
    excludeReason: '이번 사이클 지정 리뷰어가 충분하여 제외되었습니다.',
    status: 'declined',
  },
];

/** 동료 리뷰 작성 — 원본 peer-review.html 문항지(7문항 + 비공개 코멘트). 셀프 참조·AI 준비 근거는 박민준 기준. */
const PEER_VIS = { text: '이 항목은 피평가자 본인에게 공개되지 않으며 매니저·HR·캘리브레이션 위원회에 공유됩니다.', toEvaluatee: false };
const PEER_REF_TITLE = '박민준님의 셀프 리뷰 참조 (작성 참고용)';
const PEER_PH = '직접 작성하거나 AI 초안을 활용하세요';
const SRC_DEFAULT = ['상호 코드 리뷰 12회', '공동 회의록 2건'];
export const PEER_TEMPLATE = {
  id: 'tpl-peer',
  items: [
    {
      id: 'pq1', section: '업적 (What)', category: 'work_achievement', responseType: 'text', required: true, visibilityNote: PEER_VIS, placeholder: PEER_PH,
      label: '이 동료가 이번 기간 달성한 주요 업적과 팀 기여를 서술해주세요.',
      selfReference: { title: PEER_REF_TITLE, label: '업적 요약', text: 'pgvector 인덱스 최적화를 통해 검색 응답시간을 3.2배 개선하여 KR1을 100% 달성했습니다. Whisper 파이프라인 개선으로 동시 처리량 2배 증가, API 문서 자동화 완료.' },
      aiReady: { sources: ['공동 회의록 2건', '상호 코드 리뷰 12회'] },
    },
    {
      id: 'pq2', section: '역량 (How)', keepSectionName: true, category: 'competency', responseType: 'text', required: true, visibilityNote: PEER_VIS, placeholder: PEER_PH,
      label: '이 동료가 발휘한 역량(협업 방식, 문제 해결 접근, 소통 스타일 등)을 서술해주세요.',
      aiReady: { sources: SRC_DEFAULT },
    },
    {
      id: 'pq3', aiDraftEnabled: false, section: '역량 (How)', keepSectionName: true, category: 'competency', responseType: 'text', required: true, visibilityNote: PEER_VIS,
      label: '협업 및 소통 역량: 관찰한 협업 방식·소통 스타일을 구체적 사례로 서술해주세요.',
      placeholder: '예: 의견 충돌 시 어떤 방식으로 접근했는지, 팀 논의를 어떻게 이끌었는지 등',
    },
    {
      id: 'pq4', aiDraftEnabled: false, section: '역량 (How)', keepSectionName: true, category: 'competency', responseType: 'text', required: true, visibilityNote: PEER_VIS,
      label: '팀 기여도 및 신뢰성: 이 동료가 팀에 기여한 방식과 신뢰할 수 있었던 경험을 서술해주세요.',
      placeholder: '예: 마감 준수, 약속 이행, 팀 목표 달성에 기여한 행동 등',
    },
    {
      id: 'pq5', section: '강점 (Strengths)', category: 'growth', growthType: 'strengths', responseType: 'text', required: true, visibilityNote: PEER_VIS, placeholder: PEER_PH,
      label: '이 동료의 두드러진 강점을 서술해주세요.',
      selfReference: { title: PEER_REF_TITLE, label: '강점 (본인 작성)', text: '데이터 기반 성능 분석과 실행력. 복잡한 백엔드 최적화를 체계적으로 분해하고 측정 가능한 결과로 연결.' },
      aiReady: { sources: SRC_DEFAULT },
    },
    {
      id: 'pq6', section: '향후 보완할 점 (Areas for Improvement)', category: 'growth', growthType: 'improvements', responseType: 'text', required: true, visibilityNote: PEER_VIS, placeholder: PEER_PH,
      label: '더 발전할 수 있는 부분에 대한 의견을 남겨주세요.',
      selfReference: { title: PEER_REF_TITLE, label: '보완 영역 (본인 작성)', text: '테스트 커버리지 확대 필요. 다음 기간 팀 내 기술 리드십 역할 경험 목표.' },
      aiReady: { sources: ['스니핏 3/11 (번들 사이즈 언급)'] },
    },
    {
      id: 'pq7', section: '이번 기간 성장한 영역 (Growth Demonstrated)', category: 'growth', growthType: 'growth_demonstrated', responseType: 'text', required: true, visibilityNote: PEER_VIS, placeholder: PEER_PH,
      label: '이 동료가 이번 기간 성장했다고 느낀 부분을 서술해주세요.',
      aiReady: { sources: SRC_DEFAULT },
    },
    {
      id: 'pq-secret', aiDraftEnabled: false, detached: true, section: '비공개 코멘트', responseType: 'text', required: false,
      visibilityNote: { text: '매니저, 상위 경영진, HR, 캘리브레이션 위원회에만 공유됩니다.', toEvaluatee: false },
      label: '매니저 및 위원회에게 전하고 싶은 말 (피평가자에게 공개되지 않습니다)',
      placeholder: '매니저 및 위원회에게 전하고 싶은 말을 자유롭게 작성하세요. 피평가자에게 공개되지 않습니다.',
    },
  ],
};

/** 오른쪽 «내가 주는 동료 리뷰» — 원본 두 사람 */
export const PEER_GIVING = [
  { id: 'p1', name: '박민준', sub: 'Engineering · 마감 04/27', active: true },
  { id: 'p2', name: '정다은', sub: 'Data · 마감 04/27' },
];
