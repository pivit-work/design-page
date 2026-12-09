import { useState } from 'react';
import { EvalPeerApprovalCanvas, EvalCyclePeerConfirmCanvas, EvalExcludeReasonModal } from '../components';

/**
 * 평가 데모 — 매니저 「팀 평가 관리 › 동료리뷰어 승인」 · 「동료 리뷰어 확정」(묶음 C). manager.jsx 가 합친다.
 * 원본 design-agent `screens/eval/{peer-approval,peer-confirm}.html?role=manager` · PLAN.md §3-C.
 * 이름·직함·출처·인원·문구는 원본 그대로(기획 eval-app.jsx PEER_NOMINEES · PEER_REVIEW_NOMINEES).
 */

const VIEWER = { name: '민현식', title: 'Engineering Manager', roleLabel: '평가자 (리더)' };

// ── 동료리뷰어 승인 ───────────────────────────────────────────
const REQ_KIM = {
  id: 'q1',
  volunteer: { name: '김서연', title: 'Product Designer' },
  evaluatee: { name: '박민준', title: 'Backend Engineer' },
  reason: '결제 모듈 리팩터링을 3개월간 함께 진행해 협업 컨텍스트를 알고 있어 리뷰를 남기고 싶습니다.',
};
const REQ_OH = {
  id: 'q2',
  volunteer: { name: '오태양', title: 'Frontend Engineer' },
  evaluatee: { name: '최현우', title: 'Backend Engineer' },
  reason: '장애 대응 온콜을 같은 로테이션으로 돌아 실행 방식을 가까이서 봤습니다.',
};
const EXCLUDE_REASON = '협업 접점이 적어 이번 주기에는 리뷰 대상에서 제외합니다.';

function approvalGroups(view) {
  if (view === 'empty-candidates') {
    return [
      { evaluatee: { id: 'm1', name: '박민준', title: 'Backend Engineer' }, reviewers: [] },
      { evaluatee: { id: 'm2', name: '최현우', title: 'Backend Engineer' }, reviewers: [] },
      { evaluatee: { id: 'm3', name: '정다은', title: 'Data Analyst' }, reviewers: [] },
    ];
  }
  const m1Base = [
    { id: 'n1', name: '최현우', title: 'Backend Engineer', source: 'AI추천', status: 'submitted' },
    { id: 'n2', name: '정다은', title: 'Data Analyst', source: '본인지명', status: 'drafting' },
  ];
  const lee = { id: 'n3', name: '이준혁', title: 'Frontend Engineer', source: 'HR지정', status: 'not_started' };
  const m1 =
    view === 'excluded'
      ? [...m1Base, { ...lee, excluded: true, excludeReason: EXCLUDE_REASON }]
      : view === 'adopted'
        ? [...m1Base, lee, { id: 'n4', name: '김서연', title: 'Product Designer', source: '자발적', status: 'not_started', adopted: true }]
        : [...m1Base, lee];
  return [
    {
      evaluatee: { id: 'm1', name: '박민준', title: 'Backend Engineer' },
      reviewers: m1,
      pendingCount: view === 'adopted' ? 0 : 1,
    },
    {
      evaluatee: { id: 'm2', name: '최현우', title: 'Backend Engineer' },
      reviewers: [
        { id: 'n5', name: '박민준', title: 'Backend Engineer', source: '본인지명', status: 'submitted' },
        { id: 'n6', name: '한지우', title: 'Backend Engineer', source: '조직도 기반 추천', status: 'not_started' },
      ],
      pendingCount: 1,
    },
    {
      evaluatee: { id: 'm3', name: '정다은', title: 'Data Analyst' },
      reviewers: [
        { id: 'n7', name: '최현우', title: 'Backend Engineer', source: 'AI추천', status: 'submitted' },
        { id: 'n8', name: '배수지', title: 'Data Analyst', source: '본인지명', status: 'drafting' },
      ],
    },
    { evaluatee: { id: 'm5', name: '윤서아', title: 'ML Engineer' }, reviewers: [], peerOff: 'small_team' },
  ];
}
const COUNTS = {
  default: { approved: 7, submitted: 3, total: 7 },
  adding: { approved: 7, submitted: 3, total: 7 },
  adopted: { approved: 8, submitted: 3, total: 8 },
  excluded: { approved: 6, submitted: 3, total: 6 },
};

/** 제외 사유 창 — 승인·확정 두 화면이 같은 창(원본 peer-approval--exclude-reason.html · 리더 정책 §6.3.1-a) */
function ExcludeModal({ name, failed, onClose, onDone }) {
  return (
    <EvalExcludeReasonModal
      title={`${name} 님을 제외합니까?`}
      description="제외 사유는 제외되는 리뷰어에게 전달됩니다. 피평가자에게는 알리지 않습니다. (자발적으로 신청한 동료 리뷰를 거절하는 경우 사유 안내 필수)"
      label="제외 사유 *"
      placeholder={`예: ${EXCLUDE_REASON}`}
      submitLabel="제외하기"
      cancelLabel="취소"
      closeLabel="닫기"
      error={failed ? '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.' : null}
      onClose={onClose}
      onSubmit={onDone}
    />
  );
}

function PeerApprovalDemo({ k, go }) {
  const view = k.peerApproval;
  const [excluding, setExcluding] = useState(
    k.modal_peerApproval === 'default' ? null : { name: '이준혁', failed: k.modal_peerApproval === 'save-failed' },
  );
  const state = ['loading', 'error', 'no-members'].includes(view) ? view : 'ready';
  const requests = view === 'adopted' ? [REQ_OH] : view === 'empty-candidates' || view === 'loading' ? [] : [REQ_KIM, REQ_OH];
  return (
    <>
      <EvalPeerApprovalCanvas
        viewer={VIEWER}
        state={state}
        requests={requests}
        counts={COUNTS[view] || null}
        groups={approvalGroups(view)}
        addingFor={view === 'adding' ? 'm1' : null}
        onAdopt={() => {}}
        onRejectRequest={(id) => setExcluding({ name: id === 'q1' ? '김서연' : '오태양' })}
        onExclude={(r) => setExcluding({ name: r.name })}
        onRestore={() => {}}
        onAdd={() => {}}
        onOpenConfirm={() => go('peer-confirm')}
        onRetry={() => {}}
      />
      {excluding ? (
        <ExcludeModal
          name={excluding.name}
          failed={excluding.failed}
          onClose={() => setExcluding(null)}
          onDone={() => setExcluding(null)}
        />
      ) : null}
    </>
  );
}

// ── 동료 리뷰어 확정 ───────────────────────────────────────────
const CONFIRM_VIEWER = { name: '민현식', title: 'Engineering · Engineering Manager', roleLabel: '리더 (평가자)' };
const ev = (id, name, job) => ({ id, name, job });
const STAGE = {
  nominate: '확정한 동료에게는 동료 리뷰 단계가 시작될 때 리뷰 요청이 갑니다.',
  open: '동료 리뷰 단계가 이미 시작되어, 확정하면 바로 리뷰 요청이 갑니다.',
  closed: '동료 리뷰 기간이 끝나, 지금 확정해도 리뷰 요청은 가지 않습니다.',
};
const CONFIRM_LABELS = {
  titleTip: '동료 리뷰 워크플로우의 최종 확정 단계 · AI/본인/HR 추천, 리더 검토·가감, 최종 확정, 발송 순서',
  feedbackOnlyNotice:
    'AI·본인·HR이 추천한 동료 리뷰 대상자를 검토하고, 가감 후 최종 확정하세요. 동료 리뷰는 서술형 피드백만 가능합니다. 등급·레이팅 부여 권한은 담당 매니저에게만 있습니다.',
  confirmedBadge: '확정 · {{count}}명에게 발송됨',
  confirmedPending: '확정 · {{count}}명',
  modeAiRecommend: 'AI추천',
  modeSelfSelect: '본인지명',
  modeHrAssign: 'HR지정',
  pendingIntent: '리뷰 의사 있음',
  searchBarLabel: '동료 검색',
  searchBarDeptAll: '전체',
  searchBarPlaceholder: '이름 또는 영문명 검색 (예: 최현우, Choi Hyunwoo)',
  searchBarReset: '초기화',
  searchBarHint: '조직+이름 AND 검색',
};

function confirmGroups(view) {
  const confirmed = /confirmed|all-submitted/.test(view);
  if (view === 'empty-candidates') {
    return [
      { evaluatee: ev('m1', '박민준', 'Backend Engineer'), nominees: [] },
      { evaluatee: ev('m2', '최현우', 'Backend Engineer'), nominees: [] },
      { evaluatee: ev('m3', '정다은', 'Data Analyst'), nominees: [] },
    ];
  }
  const requestState = view === 'nominate-confirmed' ? 'pending' : view === 'peer-closed-confirmed' ? 'not_sent' : 'sent';
  const nom = (id, evaluator, assignMode, extra = {}) => ({
    id,
    evaluator,
    assignMode,
    status: confirmed ? 'leader_approved' : 'assigned',
    ...(confirmed ? { requestState } : {}),
    ...extra,
  });
  // 확정 뒤 진척(§6.4.1): 발송 직후 1/2(정다은 작성 중 · 리마인더), 전원 제출 2/2
  const done = view === 'peer-open-confirmed' || view === 'all-submitted' ? { status: 'completed' } : {};
  const second =
    view === 'all-submitted' ? { status: 'completed' } : view === 'peer-open-confirmed' ? { drafting: true, remindable: true } : {};
  const m1 = confirmed
    ? [nom('a1', ev('u2', '최현우', 'Backend Engineer'), 'ai_recommend', done), nom('a2', ev('u3', '정다은', 'Data Analyst'), 'self_select', second)]
    : [
        nom('a1', ev('u2', '최현우', 'Backend Engineer'), 'ai_recommend'),
        nom('a2', ev('u3', '정다은', 'Data Analyst'), 'self_select'),
        nom('a3', ev('u4', '이준혁', 'Frontend Engineer'), 'hr_assign', { status: 'leader_rejected' }),
        nom('a4', ev('u6', '김서연', 'Product Designer'), 'unsolicited', { status: 'pending_leader_review' }),
      ];
  const two = (prefix, a, b) => [nom(`${prefix}1`, a[0], a[1], done), nom(`${prefix}2`, b[0], b[1], second)];
  return [
    { evaluatee: ev('m1', '박민준', 'Backend Engineer'), nominees: m1, confirmed, requestState, requestSentAtText: '방금 전' },
    {
      evaluatee: ev('m2', '최현우', 'Backend Engineer'),
      nominees: two('b', [ev('u1', '박민준', 'Backend Engineer'), 'self_select'], [ev('u7', '한지우', 'Backend Engineer'), 'org_chart']),
      confirmed,
      requestState,
      requestSentAtText: '방금 전',
    },
    {
      evaluatee: ev('m3', '정다은', 'Data Analyst'),
      nominees: two('c', [ev('u2', '최현우', 'Backend Engineer'), 'ai_recommend'], [ev('u8', '배수지', 'Data Analyst'), 'self_select']),
      confirmed,
      requestState,
      requestSentAtText: '방금 전',
      nominationChanged: view === 'nomination-changed',
    },
    { evaluatee: ev('m5', '윤서아', 'ML Engineer'), nominees: [], peerOff: 'small_team' },
  ];
}

function PeerConfirmDemo({ k, go }) {
  const view = k.peerConfirm;
  const [excluding, setExcluding] = useState(null);
  const stage = /^peer-open|all-submitted/.test(view) ? 'open' : /^peer-closed/.test(view) ? 'closed' : 'nominate';
  const groups = confirmGroups(view);
  // 담당 팀원 없음 · 불러오기 실패는 캔버스의 빈 상태 칸에 문구만 바꿔 보인다(원본은 패널 없는 회색 면)
  return (
    <>
      <EvalCyclePeerConfirmCanvas
        layout="panel"
        viewer={CONFIRM_VIEWER}
        initialOpen={view === 'nomination-changed' ? ['m3'] : ['m1']}
        loading={view === 'loading'}
        groups={view === 'no-members' || view === 'error' ? [] : groups}
        candidates={[ev('u9', '오태양', 'Frontend Engineer'), ev('u10', '한지우', 'Backend Engineer')].map((c) => ({
          ...c,
          department: 'Engineering',
        }))}
        unsolicited={[{ id: 'a4' }]}
        labels={{
          ...CONFIRM_LABELS,
          subtitle: STAGE[stage],
          confirm: stage === 'open' ? '최종 확정 후 발송' : '최종 확정',
          ...(view === 'no-members' ? { emptyTitle: '담당 팀원이 없습니다.', emptySub: '' } : {}),
          ...(view === 'error' ? { emptyTitle: '동료 리뷰어 목록을 불러오지 못했습니다.', emptySub: '' } : {}),
        }}
        onBack={() => go('peer-approval')}
        onAddNominee={() => {}}
        onRemoveNominee={(id) => {
          const n = groups.flatMap((g) => g.nominees).find((x) => x.id === id);
          setExcluding({ name: n?.evaluator.name || '' });
        }}
        onRestoreNominee={() => {}}
        onConfirm={() => {}}
        onRemind={() => {}}
        onAdopt={() => {}}
        onReject={() => setExcluding({ name: '김서연' })}
        onSeen={() => {}}
      />
      {excluding ? <ExcludeModal name={excluding.name} onClose={() => setExcluding(null)} onDone={() => setExcluding(null)} /> : null}
    </>
  );
}

export const PEER_VIEWS = {
  'peer-confirm': {
    knobs: [
      {
        key: 'peerConfirm',
        label: '동료 리뷰어 확정',
        options: [
          { value: 'default', label: '지정 단계 · 미확정' },
          { value: 'peer-open', label: '동료 리뷰 진행 중 · 미확정' },
          { value: 'peer-closed', label: '동료 리뷰 마감 뒤 · 미확정' },
          { value: 'nomination-changed', label: '지정이 변경됨' },
          { value: 'nominate-confirmed', label: '지정 단계 · 확정 (요청 전)' },
          { value: 'peer-open-confirmed', label: '진행 중 · 확정 (제출 1/2)' },
          { value: 'all-submitted', label: '전원 제출' },
          { value: 'peer-closed-confirmed', label: '마감 뒤 · 확정 (요청 안 함)' },
          { value: 'empty-candidates', label: '후보 0명' },
          { value: 'no-members', label: '담당 팀원 없음' },
          { value: 'loading', label: '불러오는 중' },
          { value: 'error', label: '불러오기 실패' },
        ],
      },
    ],
    render: (ctx) => <PeerConfirmDemo key={ctx.k.peerConfirm} {...ctx} />,
  },
  'peer-approval': {
    knobs: [
      {
        key: 'peerApproval',
        label: '동료리뷰어 승인',
        options: [
          { value: 'default', label: '기본 (자발적 신청 2건)' },
          { value: 'adding', label: '직접 추가 칸 열림' },
          { value: 'adopted', label: '김서연 채택 뒤' },
          { value: 'excluded', label: '이준혁 제외 뒤' },
          { value: 'empty-candidates', label: '후보 0명' },
          { value: 'no-members', label: '담당 팀원 없음' },
          { value: 'loading', label: '불러오는 중' },
          { value: 'error', label: '불러오기 실패' },
        ],
      },
      {
        key: 'modal_peerApproval',
        label: '동료리뷰어 승인 창',
        options: [
          { value: 'default', label: '없음' },
          { value: 'exclude-reason', label: '제외 사유 입력' },
          { value: 'save-failed', label: '제외 사유 — 저장 실패' },
        ],
      },
    ],
    render: (ctx) => <PeerApprovalDemo key={`${ctx.k.peerApproval}:${ctx.k.modal_peerApproval}`} {...ctx} />,
  },
};
