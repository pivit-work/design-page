import { useState } from 'react';
import { EvalCycleTeamCalibrationCanvas, EvalTeamCommitteeCanvas } from '../components';

/**
 * 평가 데모 — 묶음 C 「팀 평가 관리」 › 캘리브레이션 위원회 · 캘리브레이션 리포트.
 * 원본 design-agent `screens/eval/team-committee.html` · `team-calib-report.html` (PLAN §3-C).
 * 값은 원본 화면에 찍힌 이름·등급·문구 그대로.
 */

const GRADES = [
  { gradeKey: 'exceeds', label: '탁월' },
  { gradeKey: 'meets', label: '충족' },
  { gradeKey: 'below', label: '미흡' },
];
const APPEAL_REASON =
  '이번 반기 API 성능 개선을 단독 주도했고 결제 모듈 동시성 이슈를 사전에 해소했습니다(OKR 82%). 상대분포에 따른 미흡 하향은 정성 성과가 충분히 반영되지 않은 결과로 판단되어, 위원회 재검토를 요청드립니다.';
const REPORT_ROWS = [
  { memberId: 'm1', name: '박민준', team: 'Engineering', job: 'Backend Engineer', managerGradeKey: 'meets', committeeGradeKey: 'below', changed: true },
  { memberId: 'm2', name: '최현우', team: 'Engineering', job: 'Backend Engineer', managerGradeKey: 'exceeds', committeeGradeKey: 'exceeds', changed: false },
  { memberId: 'm3', name: '정다은', team: 'Data', job: 'Data Analyst', managerGradeKey: 'exceeds', committeeGradeKey: 'exceeds', changed: false },
  { memberId: 'm4', name: '이준혁', team: 'Engineering', job: 'Frontend Engineer', managerGradeKey: 'meets', committeeGradeKey: 'meets', changed: false },
];

function reportRows(view) {
  if (view === 'no-adjust') return REPORT_ROWS.map((r) => (r.changed ? { ...r, committeeGradeKey: r.managerGradeKey, changed: false } : r));
  if (view === 'appeal-submitted') return REPORT_ROWS.map((r) => (r.changed ? { ...r, appeal: { status: 'submitted', reason: APPEAL_REASON } } : r));
  return REPORT_ROWS;
}

/* ── 캘리브레이션 위원회 (team-committee.html) ── */
const COMMITTEES = [
  { id: 'mc1', name: 'Engineering 팀장급 캘리브레이션', meta: '개최 2026-05-04 · 대상자 12명', role: 'member' },
  { id: 'mc2', name: '프런트엔드 파트 캘리브레이션', meta: '개최 2026-05-06 · 대상자 8명', role: 'chair' },
  { id: 'mc3', name: '2025 하반기 Engineering 캘리브레이션', meta: '개최 2025-11-20 · 대상자 14명', role: 'member', done: true },
];
const COMMITTEE_DESC = {
  mc1: '개최 2026-05-04 · 대상자 12명. 위원은 대상자 평가·조정안을 조회합니다. 등급 조정·확정은 위원장이 캘리브레이션 워크스페이스에서 수행합니다.',
  mc2: '개최 2026-05-06 · 대상자 8명. 등급 조정·의견 입력·확정은 캘리브레이션 워크스페이스에서 수행합니다. 이 탭에서는 대상자 상세와 조정 결과를 확인합니다.',
  mc3: '개최 2025-11-20 · 대상자 14명. 확정 완료된 위원회입니다. 조정·확정은 더 이상 할 수 없고 결과만 조회합니다.',
};
const DISTRIBUTION = [
  { label: '탁월', count: 2, ratio: 50, guide: 15, over: true },
  { label: '충족', count: 1, ratio: 25, guide: 70 },
  { label: '미흡', count: 1, ratio: 25, guide: 15 },
];
const INSIGHT = { lead: '탁월 비율(50%)이 가이드(15%)를 초과합니다.', rest: '위원회 조정 결과를 확인하세요.' };
const LEADER_LOG = (note = '리더 1차 등급 제출') => ({ who: '팀장 민현식', role: '1차 평가자', note });
const SCORES = (a, b, c, d) => [
  { label: '주도성 / 오너십', value: `${a}/5` },
  { label: '협업 · 커뮤니케이션', value: `${b}/5` },
  { label: '실행력', value: `${c}/5` },
  { label: '성장 가능성', value: `${d}/5` },
];
const SUBJECTS = [
  {
    id: 'm1', name: '박민준', job: 'Backend Engineer', firstGradeKey: 'meets', finalGradeKey: 'below', adjustedBy: '본부장 김성호',
    trend: ['meets', 'meets', 'meets', 'meets'],
    history: [
      { who: '본부장 김성호', role: '캘리브레이션 위원장', fromKey: 'meets', toKey: 'below', note: '본부 상대 분포 조정: 탁월·충족 비율이 가이드를 초과해 하향 검토' },
      LEADER_LOG(),
    ],
    okr: { rate: 82, krs: [{ title: 'KR1: API 성능 개선(응답시간 단축)', rate: 90 }, { title: 'KR2: 결제 모듈 동시성 안정화', rate: 74 }] },
    answers: [
      { label: '업적 (What)', text: '이번 반기 API 성능 개선 프로젝트를 단독 주도해 응답시간을 크게 단축하고, 결제 모듈의 동시성 이슈를 사전에 해소했습니다. OKR 달성률 82%로 목표를 안정적으로 달성했습니다.' },
      { label: '역량 (How)', text: '코드 리뷰 단계에서 엣지케이스·동시성 문제를 선제적으로 식별하는 실행력이 강점입니다. 협업 시 소통은 원활하나 API 스펙 문서화 속도를 높일 여지가 있습니다.' },
      { label: '성장 (Growth)', text: '시니어(리드) 전환을 위한 설계 리드십 확대가 다음 과제입니다. 안정적인 딜리버리를 바탕으로 리드 역할 확대를 검토할 시점입니다.' },
    ],
    scores: SCORES(4, 4, 4, 4),
    note: {
      author: '팀장 민현식',
      comment: '이번 반기 API 성능 개선을 단독 주도했고 결제 모듈 동시성 이슈를 사전에 해소했습니다(OKR 82%). 상대분포에 따른 미흡 하향은 정성 성과가 충분히 반영되지 않은 결과로 판단되어, 위원회 재검토를 요청드립니다.',
      promotion: { value: '아직 아님', text: '리드 전환 로드맵을 진행 중이며, 다음 사이클에 설계 리드십 성과를 확인한 뒤 승진 검토가 적절합니다.' },
      compensation: { value: '어느 정도 필요', text: '안정적 딜리버리 대비 보상이 시장 중위 수준이라 단계적 조정을 권장합니다.' },
    },
    profile: [{ label: '직급', value: '대리' }, { label: '직책', value: 'Backend Engineer' }, { label: '입사', value: '2023-03-01' }, { label: '승급', value: '2024-09-01' }],
    summary: [{ label: '성과 요약', text: '이번 반기 API 성능 개선 프로젝트를 주도. OKR 달성률 82%.' }, { label: '매니저 코멘트', text: '안정적인 딜리버리. 리드 역할 확대를 검토할 시점.' }],
  },
  {
    id: 'm2', name: '최현우', job: 'Backend Engineer', firstGradeKey: 'exceeds', finalGradeKey: 'exceeds',
    trend: ['meets', 'exceeds', 'exceeds', 'exceeds'],
    history: [{ who: '본부장 김성호', role: '캘리브레이션 위원장', note: '위원회 검토: 성과 근거 충분, 등급 유지' }, LEADER_LOG()],
    okr: { rate: 95, krs: [{ title: 'KR1: pgvector 최적화', rate: 100 }, { title: 'KR2: API 응답 개선', rate: 90 }] },
    answers: [
      { label: '업적 (What)', text: 'pgvector 최적화로 검색 응답시간을 3.2배 개선하고, Whisper 파이프라인 배치 처리량을 2배 향상시켜 KR1·KR2를 초과 달성했습니다. API 문서 자동화로 팀 온보딩 효율도 크게 높였습니다.' },
      { label: '역량 (How)', text: '높은 자기주도성과 기술적 실행력으로 복잡한 최적화 과제를 체계적으로 해결했습니다. 협업 시 명확한 소통과 문서화로 팀 생산성에 기여했습니다.' },
      { label: '성장 (Growth)', text: '리드 역할로의 전환 준비가 되어 있습니다. 다음 분기에는 주니어 멘토링과 팀 기술 방향 설정에 기여하는 역할을 부여할 예정입니다.' },
    ],
    scores: SCORES(5, 5, 5, 5),
    note: {
      author: '팀장 민현식',
      comment: 'pgvector·Whisper 최적화로 팀 전반 생산성에 기여했고, 리드 역할 전환 준비가 충분합니다. 위원회에서 탁월 등급 유지를 적극 지지합니다.',
      promotion: { value: '대상임', text: '기술 리드 역할을 실질적으로 수행했고 KR 초과 달성. 차기 Tech Lead 승진을 추천합니다.' },
      compensation: { value: '어느 정도 필요', text: '기여도 대비 보상이 시장 중위 이하로, 이탈 방지를 위해 단계적 조정을 권장합니다.' },
    },
    profile: [{ label: '직급', value: '과장' }, { label: '직책', value: 'Backend Engineer' }, { label: '입사', value: '2022-07-01' }, { label: '승급', value: '2025-01-01' }],
    summary: [{ label: '성과 요약', text: '헬스체크 데이터 파이프라인 설계 완료. 팀 내 기술 리드십 발휘.' }, { label: '매니저 코멘트', text: '3회 연속 탁월. 승진 대상으로 강력 추천.' }],
  },
  {
    id: 'm3', name: '정다은', job: 'Data Analyst', firstGradeKey: 'exceeds', finalGradeKey: 'exceeds',
    trend: ['meets', 'exceeds', 'exceeds', 'exceeds'],
    history: [LEADER_LOG('리더 1차 등급 제출 (위원회 검토 대기)')],
    okr: { rate: 91, krs: [{ title: 'KR1: 레드플래그 알고리즘', rate: 94 }, { title: 'KR2: 데이터 파이프라인', rate: 88 }] },
    answers: [
      { label: '업적 (What)', text: '레드플래그 탐지 알고리즘을 설계해 94% 정확도를 달성했으며, 팀 KPI 기준 수립을 주도해 전원 합의를 이끌었습니다. 12주 연속 데일리 스니핏 작성으로 팀 내 업무 투명성 문화를 선도했습니다.' },
      { label: '역량 (How)', text: '데이터 기반 의사결정과 꼼꼼한 문서화로 팀 전체의 작업 효율을 높였습니다. 협업 시 능동적인 소통과 리더십으로 합의 도출에 기여했습니다.' },
      { label: '성장 (Growth)', text: '기술 리드십 경험을 확대할 시점입니다. 다음 분기에는 데이터 엔지니어링 영역으로 역량을 확장하고, 팀 내 데이터 표준화 주도를 제안합니다.' },
    ],
    scores: SCORES(5, 5, 5, 4),
    note: {
      author: '팀장 민현식',
      comment: '데이터 표준화와 KPI 합의 도출에서 리더십을 보였습니다. 데이터 엔지니어링으로의 역량 확장 가능성이 높습니다.',
      promotion: { value: '대상임', text: '분석가에서 데이터 리드로 성장 중. 다음 분기 데이터 표준화 주도 부여와 함께 승진 검토를 추천합니다.' },
      compensation: { value: '어느 정도 필요', text: '성과·기여 대비 보상 정렬이 필요합니다.' },
    },
    profile: [{ label: '직급', value: '과장' }, { label: '직책', value: 'Data Analyst' }, { label: '입사', value: '2022-09-01' }, { label: '승급', value: '2024-07-01' }],
    summary: [{ label: '성과 요약', text: '데이터 파이프라인 신뢰도 94% 개선. OKR 달성률 91% 초과 달성.' }, { label: '매니저 코멘트', text: '업적·역량 양면 기대 초과. 기술 리드십 역할 확대 권장.' }],
  },
  {
    id: 'm4', name: '이준혁', job: 'Frontend Engineer', firstGradeKey: 'meets', finalGradeKey: 'meets',
    trend: [null, null, 'meets', 'meets'],
    history: [LEADER_LOG('리더 1차 등급 제출 (위원회 검토 대기)')],
    okr: { rate: 78, krs: [{ title: 'KR1: UI 컴포넌트 표준화', rate: 88 }, { title: 'KR2: 신규 화면 대응 속도', rate: 68 }] },
    answers: [
      { label: '업적 (What)', text: '입사 후 빠르게 적응하며 공통 UI 컴포넌트 표준화에 기여했습니다. KR1(컴포넌트 표준화)은 목표를 상회했고, 신규 화면 대응 속도는 성장 중입니다.' },
      { label: '역량 (How)', text: '학습 속도가 빠르고 코드 품질에 대한 기준이 안정적입니다. 요구사항 변경에 대한 선제적 커뮤니케이션을 조금 더 강화하면 좋겠습니다.' },
      { label: '성장 (Growth)', text: '프론트엔드 기술 심화와 화면 설계 주도 경험 확대가 다음 사이클 과제입니다. 성장 곡선이 좋아 기대가 큽니다.' },
    ],
    scores: SCORES(4, 4, 3, 4),
    note: {
      author: '팀장 민현식',
      comment: '입사 후 빠르게 적응하며 공통 UI 컴포넌트 표준화에 기여했습니다. 요구사항 변경 대응의 선제 커뮤니케이션이 성장 과제이나, 성장 곡선이 좋아 다음 사이클이 기대됩니다.',
      promotion: { value: '판단 유보', text: '주니어 단계로, 프론트엔드 기술 심화와 화면 설계 주도 경험을 한 사이클 더 축적한 뒤 판단이 적절합니다.' },
      compensation: { value: '현 상태 유지 적합', text: '현 성과·연차 기준으로는 현 수준 유지가 적합합니다.' },
    },
    profile: [{ label: '직급', value: '사원' }, { label: '직책', value: 'Frontend Engineer' }, { label: '입사', value: '2024-01-01' }, { label: '승급', value: '이력 없음' }],
    summary: [{ label: '성과 요약', text: '입사 후 빠른 적응. UI 컴포넌트 표준화 기여.' }, { label: '매니저 코멘트', text: '성장 곡선이 좋음. 다음 사이클 기대.' }],
  },
];

/** 위원회·대상자 고르기는 데모 wrapper 가 들고 캔버스에 내린다(캔버스는 props 만 받는다). */
function TeamCommitteeDemo({ view, go }) {
  const first = { chair: 'mc2', 'auto-chair': 'mc2', done: 'mc3' }[view] || 'mc1';
  const [committeeId, setCommitteeId] = useState(first);
  const [subjectId, setSubjectId] = useState('m1');
  const committees = view === 'empty' ? [] : view === 'single' ? COMMITTEES.slice(0, 1) : COMMITTEES;
  const selected = COMMITTEES.find((c) => c.id === committeeId);
  return (
    <EvalTeamCommitteeCanvas
      state={view === 'error-list' ? 'error' : 'ready'}
      detailState={view === 'loading' ? 'loading' : view === 'error-detail' ? 'error' : 'ready'}
      calibrationEnabled={view !== 'calib-off' && view !== 'calib-off-invited'}
      invitedWhileOff={view === 'calib-off-invited'}
      committees={committees}
      selectedCommitteeId={committeeId}
      onSelectCommittee={(id) => {
        setCommitteeId(id);
        setSubjectId('m1');
      }}
      autoChair={view === 'auto-chair'}
      committee={{ title: selected?.name, description: COMMITTEE_DESC[committeeId], distribution: DISTRIBUTION, insight: INSIGHT }}
      grades={GRADES}
      subjects={SUBJECTS}
      selectedSubjectId={subjectId}
      onSelectSubject={setSubjectId}
      okrPrivate={view === 'okr-private'}
      onOpenWorkspace={() => go('calibration-workspace')}
      onRetry={() => {}}
      onRetryDetail={() => {}}
    />
  );
}

export const CALIB_VIEWS = {
  'team-committee': {
    knobs: [
      {
        key: 'teamCommittee',
        label: '캘리브레이션 위원회',
        options: [
          { value: 'default', label: '기본 (위원)' },
          { value: 'chair', label: '위원장' },
          { value: 'done', label: '확정 완료 위원회' },
          { value: 'single', label: '위원회 1개' },
          { value: 'okr-private', label: 'OKR 비공개' },
          { value: 'empty', label: '초대된 위원회 없음' },
          { value: 'calib-off', label: '캘리브레이션 끈 사이클' },
          { value: 'calib-off-invited', label: '끈 사이클 · 초대 받음' },
          { value: 'loading', label: '상세 불러오는 중' },
          { value: 'error-list', label: '목록 불러오기 실패' },
          { value: 'error-detail', label: '상세 불러오기 실패' },
          { value: 'auto-chair', label: '위원장 자동 지정' },
        ],
      },
    ],
    render: ({ k, go }) => <TeamCommitteeDemo key={k.teamCommittee} view={k.teamCommittee} go={go} />,
  },
  'team-calib-report': {
    knobs: [
      {
        key: 'teamCalibReport',
        label: '캘리브레이션 리포트',
        options: [
          { value: 'default', label: '기본 (조정 1건)' },
          { value: 'appeal-open', label: '이의 입력 열림' },
          { value: 'appeal-filled', label: '이의 사유 입력됨' },
          { value: 'appeal-submitted', label: '이의 접수됨' },
          { value: 'no-adjust', label: '조정 없음' },
          { value: 'calib-off', label: '캘리브레이션 끈 사이클' },
          { value: 'calib-off-history', label: '진행 중 해제 (이력 남음)' },
        ],
      },
    ],
    render: ({ k, go }) => {
      const view = k.teamCalibReport;
      return (
        <EvalCycleTeamCalibrationCanvas
          // 상태를 바꾸면 펼침·입력 초기값을 다시 받게 새로 세운다
          key={view}
          rows={reportRows(view)}
          orderedGrades={GRADES}
          adjustedCount={view === 'no-adjust' ? 0 : 1}
          calibrationEnabled={view !== 'calib-off'}
          calibrationReleased={view === 'calib-off-history'}
          defaultAppealOpenId={view === 'appeal-open' || view === 'appeal-filled' ? 'm1' : null}
          defaultAppealDraft={view === 'appeal-filled' ? APPEAL_REASON : ''}
          onAppeal={() => Promise.resolve()}
          onBackToStatus={() => go('team-status')}
        />
      );
    },
  },
};
