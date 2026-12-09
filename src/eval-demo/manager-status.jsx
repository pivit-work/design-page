import { useEffect, useState } from 'react';
import { EvalTeamStatusCanvas, Toast } from '../components';

/**
 * 평가 데모 — 매니저 「팀 평가 관리 › 평가 현황」(묶음 C). manager.jsx 가 합친다.
 * 원본 design-agent `screens/eval/team-status.html?role=manager` · PLAN.md §3-C `team-status.html`.
 * 이름·직함·이전 등급·마감·인원은 원본에 찍힌 값(기획 eval-app.jsx TEAM_MEMBERS · ROUND2_ASSIGNMENTS) 그대로.
 */

const VIEWER = { name: '민현식', title: 'Engineering Manager', roleLabel: '평가자 (리더)' };

const M1 = { id: 'm1', name: '박민준', title: 'Backend Engineer', prevGrade: '충족' };
const M2 = { id: 'm2', name: '최현우', title: 'Backend Engineer', prevGrade: '탁월' };
const M3 = { id: 'm3', name: '정다은', title: 'Data Analyst', prevGrade: '탁월' };
const M4 = { id: 'm4', name: '이준혁', title: 'Frontend Engineer', prevGrade: '충족', selfIncomplete: true };
const R2A = { id: 'r2a', name: '윤서진', title: 'Frontend Engineer' };
const R2B = { id: 'r2b', name: '정하은', title: 'Product Designer' };

// 쓸 수 있는 줄을 위에, 제출한 줄을 아래에(원본 restructure — 정책 §5.13.2 «정렬»)
const ROUND1 = [
  { ...M1, status: 'not_started' },
  { ...M3, status: 'not_started' },
  { ...M4, status: 'not_started' },
  { ...M2, status: 'submitted' },
];
const ROUND2 = [
  { ...R2A, status: 'writable' },
  { ...R2B, status: 'waiting', statusLabel: '1차 제출 대기' },
];

function roundsOf(view) {
  if (view === 'single-round') {
    return [{ id: 'r1', label: '하향 리뷰', due: '05/04', pendingCount: 3, rows: ROUND1 }];
  }
  if (view === 'not-open') {
    const nostart = (m) => ({ ...m, status: 'not_started' });
    return [
      { id: 'r1', label: '하향 리뷰 1차', due: '05/04', rows: [M1, M2, M3, M4].map(nostart) },
      {
        id: 'r2',
        label: '하향 리뷰 2차',
        due: '05/11',
        rows: [R2A, R2B].map((m) => ({ ...m, status: 'waiting', statusLabel: '1차 제출 대기' })),
      },
    ];
  }
  if (view === 'closed') {
    const closed = (m) => ({ ...m, status: 'closed' });
    return [
      {
        id: 'r1',
        label: '하향 리뷰 1차',
        due: '05/04',
        pendingCount: 3,
        rows: [{ ...M2, status: 'submitted' }, closed(M1), closed(M3), closed(M4)],
      },
      {
        id: 'r2',
        label: '하향 리뷰 2차',
        due: '05/11',
        pendingCount: 2,
        waitingCount: 1,
        rows: [closed(R2A), { ...closed(R2B), note: '1차 미제출로 열리지 않았습니다' }],
      },
    ];
  }
  return [
    { id: 'r1', label: '하향 리뷰 1차', due: '05/04', pendingCount: 3, rows: ROUND1 },
    { id: 'r2', label: '하향 리뷰 2차', due: '05/11', pendingCount: 2, waitingCount: 1, rows: ROUND2 },
  ];
}

// 빈 상태 4종(리더 정책 §2-A · 우선순위 EV-2 > EV-1 > EV-4 > EV-3). 문구는 원본 그대로
const EMPTY = {
  'empty-ev2': {
    title: '관리 중인 팀원이 없습니다.',
    body: '조직장으로 지정된 조직이 없습니다. 사이클 운영은 평가 관리 화면에서 합니다.',
    actionLabel: '사이클 관리로 이동',
  },
  'empty-ev1': { title: '관리 중인 팀원이 없습니다.', body: '팀원 배정은 관리자가 합니다. 워크스페이스 관리자에게 요청하세요.' },
  'empty-ev4': {
    title: '진행 중인 평가 사이클이 없습니다.',
    body: '사이클이 시작되면 팀원의 평가가 여기에 표시됩니다.',
    actionLabel: '사이클 만들기',
    adminOnly: true,
  },
  'empty-ev3': {
    title: '이번 사이클의 평가 대상자가 없습니다.',
    body: '제외 조건에 따라 팀원 전원이 대상에서 빠졌을 수 있습니다. HR 에 확인해 주세요.',
  },
};

const WAIT_TOAST = '정하은의 1차 리뷰가 제출되면 작성할 수 있습니다.';

function TeamStatusDemo({ role, k, go }) {
  const view = k.teamStatus;
  const [confirmRow, setConfirmRow] = useState(k.modal_teamStatus === 'self-not-submitted' ? M4 : null);
  // round-wait = 앞 차수 대기 줄을 누른 뒤의 토스트(원본 ?state=round-wait). 그 밖에는 줄을 누르면 2.5초 뜬다(jsx)
  const [toast, setToast] = useState(view === 'round-wait' ? WAIT_TOAST : '');
  useEffect(() => {
    if (!toast || view === 'round-wait') return undefined;
    const t = setTimeout(() => setToast(''), 2500);
    return () => clearTimeout(t);
  }, [toast, view]);

  const emptyDef = EMPTY[view];
  // 원본은 EV-4 [사이클 만들기]를 어드민에게만 둔다. EV-2 는 어드민일 때만 서는 빈 상태라 버튼도 늘 둔다
  const empty = emptyDef
    ? {
        ...emptyDef,
        actionLabel: emptyDef.adminOnly && role !== 'admin' ? undefined : emptyDef.actionLabel,
        onAction: () => go(view === 'empty-ev4' ? 'cycle-wizard-step1' : 'cycle-list'),
      }
    : null;

  return (
    <>
      <EvalTeamStatusCanvas
        viewer={VIEWER}
        state={view === 'loading' ? 'loading' : view === 'error' ? 'error' : 'ready'}
        rounds={roundsOf(view)}
        notOpen={view === 'not-open'}
        // 사이클이 없으면(EV-4) 내 셀프 리뷰 묶음도 서지 않는다(원본 data-only)
        selfReview={view === 'empty-ev4' ? null : { name: VIEWER.name, title: VIEWER.title, status: 'in_progress' }}
        empty={empty}
        onSelect={(row) => (row.selfIncomplete ? setConfirmRow(row) : go('downward-review'))}
        onSelectWaiting={() => setToast(WAIT_TOAST)}
        onSelfReview={() => go('self-review')}
        onRetry={() => {}}
        confirmRow={confirmRow}
        onConfirmProceed={() => go('downward-review')}
        onConfirmCancel={() => setConfirmRow(null)}
      />
      <Toast message={toast} tone="info" />
    </>
  );
}

export const TEAM_STATUS_VIEWS = {
  'team-status': {
    knobs: [
      {
        key: 'teamStatus',
        label: '평가 현황',
        options: [
          { value: 'default', label: '기본 (하향 리뷰 · 2차수)' },
          { value: 'single-round', label: '차수 1' },
          { value: 'not-open', label: '하향 리뷰 미오픈' },
          { value: 'closed', label: '마감 뒤 미제출' },
          { value: 'round-wait', label: '앞 차수 대기 줄을 누른 뒤 (토스트)' },
          { value: 'empty-ev2', label: '빈 상태 EV-2 (어드민 · 관리범위 없음)' },
          { value: 'empty-ev1', label: '빈 상태 EV-1 (팀원 0명)' },
          { value: 'empty-ev4', label: '빈 상태 EV-4 (사이클 없음)' },
          { value: 'empty-ev3', label: '빈 상태 EV-3 (대상자 0명)' },
          { value: 'loading', label: '불러오는 중' },
          { value: 'error', label: '불러오기 실패' },
        ],
      },
      {
        key: 'modal_teamStatus',
        label: '평가 현황 창',
        options: [
          { value: 'default', label: '없음' },
          { value: 'self-not-submitted', label: '셀프 리뷰 미제출 확인' },
        ],
      },
    ],
    render: (ctx) => <TeamStatusDemo key={`${ctx.k.teamStatus}:${ctx.k.modal_teamStatus}`} {...ctx} />,
  },
};
