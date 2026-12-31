import { Fragment, useMemo, useState } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Button from '../shared/Button.jsx';
import Avatar from '../shared/Avatar.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import EvalPageEmpty from './EvalPageEmpty.jsx';
import { ExclusionReasonCard } from './EvalCycleExcludedCanvas.jsx';
import { AnnouncementIcon, InfoIcon, PauseIcon } from './evalIcons.jsx';
import { CheckGlyph } from '../shared/lineIcons.jsx';
import { dayInText } from '../shared/displayDay.js';

/**
 * EvalMyHomeCanvas — 구성원 「내 평가 홈」 (PW-1468).
 *
 * 기획 `spec-eval-cycle.md` §4.4-C E1 · 시안 `eval-app.jsx` `MyEvalDashboard` 를 옮겼다.
 * 셀프 + 동료(주는 리뷰) + 팀원 하향 + 캘리브레이션 + 결과를 «내가 해야 할 일» 한 장에 모은다.
 * 무엇을 그릴지(어느 단계가 있나·상태·마감)는 앱이 정해 넘기고, 이 캔버스는 그리기만 한다.
 *
 *   cycles[{ id, name, period, calibrationEnabled?, paused?, phases[{ id, label, due, status, actionable, evaluator, countLabel?, lines? }] }]
 *     countLabel·lines — [PW-2784] 상향 리뷰 평가지가 둘인 겸직한 사람: «2건» 딱지와 리더마다 한 줄
 *       lines[{ key, name, tag, status }] — 이름 · «주 소속»/«겸직» 꼬리표 · 그 장의 상태 딱지(같은 라벨 사전·색).
 *     paused === true 면 관리자가 일시 중단한 평가다(PW-2423) — 배지를 「일시 중단」(warning)으로, 카드에 중단 안내 줄.
 *     calibrationEnabled === false 면 캘리브레이션 칩을 그리지 않는다 (member §10.1 M2).
 *     status: 라벨 사전(member §3.2-A · PW-1970) — 모양은 §3.2 세 가지 중 하나다
 *       완료(초록+체크): 'submitted' 제출 완료 · 'arrived' 도착
 *       진행: 'not_started' 작성 전(주황) · 'in_progress' 작성 중(파랑) · 'open' 진행 중(파랑) — PW-2684 카드가
 *         «작성 중»을 디자이너 진행 상태 색(파랑)으로 정했다. 손대지 않은 «작성 전»만 주황으로 남는다
 *       대기(회색): 'not_open' 열리기 전 · 'missed' 미제출 · 'closed' 마감 · 'pending'(옛 값)
 *     waitsForSelf: 셀프를 먼저 내야 열린다 — 보조 줄 「셀프 완료 후 오픈」. 안 주면 옛 판정(동료·대기·못 누름)
 *     actionable: 누르면 갈 곳이 있다 · evaluator: 평가자 자격으로 열리는 상자(하향·캘리브레이션)
 *     owner?: 담당 표기 딱지 — 글, 또는 true 면 labels.owner[id](「리더 작성 중」·「캘리브레이션 위원회」·「HR 발송 예정」). 안 주면 딱지 없음(종전)
 *     actionLabel?: 오른쪽 버튼 글(안 주면 labels.actionById[id][status] → labels.action[status])
 *     todo?: 「내가 해야 할 일」 표시를 채울지. 안 주면 내 작성 상자는 있으면 채우고, 평가자 상자는 «지금 할 수 있을 때»
 *       (actionable · 진행 모양)만 채운다 — 원본 my-home.html 은 매니저여도 하향·캘리브레이션이 열리기 전이면 빈 점이다.
 *   reportBanner: { cycleId, cycleName, gradeLabel } | null
 *   selfDueBanner: { cycleId, daysLeft, dueDate } | null — 셀프 마감 D-3 이내 띠(배너 2순위). reportBanner 가 있으면 서지 않는다
 *   peerDueBanner: { cycleId, count } | null — 동료 리뷰 마감 D-3 이내 + 안 낸 count 건 띠(배너 3순위 · pivit-work PW-3765).
 *     reportBanner·selfDueBanner 가 있으면 서지 않는다. 모양은 2순위 띠와 같고 둘째 줄이 없다(기획서에 없음)
 *   peerTasks[{ cycleId, evaluateeId, name, due, submitted, avatar?, sub? }] — sub: 이름 아래 한 줄(부서 · 협업 이력)
 *   peerReceiveOff: 나는 이번 평가에서 동료 리뷰를 받지 않는다(PW-1945) — 동료 리뷰 카드 머리에 안내
 *   state: 'ready' | 'loading' | 'failed'
 *
 * 🔴 [2026-12-09] 구성을 디자이너 시안(Figma PDS 17023:19477 «멤버»)으로 바꿨다 — 넘겨받는 값(props)·testid 는 그대로다.
 *   · 결과 도착 띠: 회색 채운 띠(bg-secondary-solid) + 오른쪽 글자 버튼
 *   · 본문은 면 하나(.evmh-sheet), 그 가운데 좁은 한 열(최대 720 · 안쪽 624). 카드·단계 상자·화살표가 없다
 *   · 사이클마다 큰 제목(30) + 「진행 중」 딱지 + 대상 기간, 그 아래 단계가 번호 줄로 선다
 *     (번호 · 이름 20 Bold · 마감 · 상태 글자 · 오른쪽 버튼 모양). 줄 아래 3px 선 — 내가 할 단계는 진한 선,
 *     열리지 않았고 누를 수도 없는 단계는 옅은 선·옅은 글자. 끝난 단계는 번호 자리에 체크
 *   · 누를 수 있는 단계는 예전처럼 줄 전체가 버튼 하나다(testid 자리 그대로) — 오른쪽 «작성하기» 는 그 안의 모양
 *   · 내가 주는 동료 리뷰도 같은 번호 줄(사람 · 마감 · [리뷰 작성])
 *
 * 시안과 다른 곳: 상태 낱말은 라벨 사전(member §3.2-A)을 따른다(시안의 «시작 전» 은 쓰지 않는다). 색은 공용 딱지 뜻(tone)으로 —
 * 시안의 «팀 3인 미만 띠»는 막는 띠가 아니라 안내로만 그린다 — 내가 주는 리뷰는 그대로 쓴다(PW-1945 · 구성원 정책 §3.3.1).
 */

const DEFAULT_LABELS = {
  loading: '불러오는 중…',
  loadFailed: '평가 정보를 불러오지 못했습니다.',
  retry: '다시 시도',
  // 원본 my-home.html ?state=empty — 문구 한 줄만(기획 원문). 보조 글은 앱이 주면 선다.
  empty: '현재 진행 중인 평가가 없습니다.',
  emptySub: '',
  reportTitle: '피드백 리포트가 도착했습니다',
  reportSub: '{cycle} 결과를 확인하세요.',
  reportGrade: '최종 등급: {grade}',
  reportCta: '리포트 보기',
  // 배너 2순위 — 셀프 마감 D-3 이내 + 미제출 (원본 my-home.html ?state=deadline · PLAN §3-A 영역 3)
  selfDueTitle: '셀프 리뷰 마감 D-{days}',
  selfDueSub: '{date} 자정까지 제출해야 합니다. AI 초안을 활용하면 빠르게 완료할 수 있습니다.',
  selfDueCta: '작성하기',
  peerDueTitle: '동료 리뷰 {count}건 마감 임박',
  peerDueCta: '작성하기',
  inProgress: '진행 중',
  paused: '일시 중단',
  pausedNotice: '현재 평가가 일시 중단되었습니다. 재개 안내를 기다려주세요.',
  // PW-2739 — 대상자가 아닌 사람의 카드 맨 위 안내 줄(구성원 정책 §3.2-B «화면»).
  notTargetNotice: '이번 사이클 평가 대상자가 아닙니다 · 평가자·위원으로 맡은 일만 보입니다',
  showReason: '제외 사유 보기',
  hideReason: '제외 사유 접기',
  period: '대상 기간: {period}',
  due: '마감 {due}',
  status: {
    not_open: '열리기 전',
    not_started: '작성 전',
    in_progress: '작성 중',
    submitted: '제출 완료',
    missed: '미제출',
    open: '진행 중',
    closed: '마감',
    arrived: '도착',
    pending: '시작 전',
  },
  chips: {
    self: '셀프 리뷰',
    peer: '동료 리뷰 (주는)',
    manager: '팀원 하향',
    calibration: '캘리브레이션',
  },
  chipNote: {
    manager: '매니저 역할 보유 시',
    calibration: '위원 초대 시만 생성 (조직장)',
  },
  evaluatorHint: { manager: '평가자 · 팀 평가 관리', calibration: '위원(초대) · 캘리브레이션' },
  // 담당 표기 — 내 작성 상자가 아닌 단계에 늘 붙는 회색 알약(원본 my-home.html · PLAN §3-A 상자 표 «담당 표기»)
  owner: { manager: '리더 작성 중', calibration: '캘리브레이션 위원회', report: 'HR 발송 예정' },
  peerWaitsSelf: '셀프 완료 후 오픈',
  // [2026-12-09 시안] 줄 오른쪽 버튼 모양의 글 — 상태마다. 평가자 단계(하향·캘리브레이션)는 evaluatorHint 를 쓴다.
  action: {
    not_started: '작성하기',
    in_progress: '계속 작성',
    open: '열기',
    submitted: '보기',
    arrived: '리포트 보기',
    fallback: '열기',
  },
  // 단계마다 다른 버튼 글 — 원본 my-home.html: 동료 리뷰어 지정 «지정하기», 동료 리뷰 «리뷰 작성»
  actionById: {
    peer_nominate: { not_started: '지정하기' },
    peer: { not_started: '리뷰 작성' },
  },
  // '' 면 「내가 해야 할 일」 줄을 세우지 않는다
  todo: '내가 해야 할 일',
  dueColon: '마감: {due}',
  // 원본 my-home.html 구획 제목(정책 M2 의 이름은 「내가 주는 동료 리뷰」 — 시안 글을 따른다)
  peerTitle: '내가 작성해야 할 동료 리뷰',
  peerPending: '{count}건 대기 중',
  peerWrite: '리뷰 작성',
  peerDone: '제출 완료',
  peerReceiveOffTitle: '팀 인원이 3명 미만이라 이번 평가에서는 동료 리뷰를 받지 않습니다',
  peerReceiveOffSub:
    '소속 조직의 재직자가 3명보다 적으면 익명이 지켜지지 않아 동료 리뷰를 운영하지 않습니다. 다른 동료에게 쓰는 동료 리뷰는 그대로 작성합니다.',
};

/** 상태 → 상자 모양(member §3.2 표의 완료·진행 중·시작 전). 모르는 값은 대기 모양이다. */
const STATUS_SHAPE = {
  submitted: 'done',
  arrived: 'done',
  not_started: 'active',
  in_progress: 'active',
  open: 'active',
  not_open: 'idle',
  missed: 'idle',
  closed: 'idle',
  pending: 'idle',
};
const SHAPE_TONE = { done: 'success', active: 'warning', idle: 'neutral' };
/** 진행 모양 안에서도 이미 쓰고 있는 상태는 파랑(진행) — 딱지 뜻 표(statusBadgeTones) «progress» (PW-2684) */
const STATUS_TONE = { in_progress: 'progress', open: 'progress' };
const CHIP_ORDER = ['self', 'peer', 'manager', 'calibration'];

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}
function mergeLabels(base, provided) {
  if (!provided) return base;
  const out = { ...base };
  for (const k of Object.keys(provided)) {
    if (isObj(provided[k])) out[k] = mergeLabels(base[k] || {}, provided[k]);
    else if (provided[k] !== undefined) out[k] = provided[k];
  }
  return out;
}
function fill(tpl, vars) {
  return String(tpl).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

function PhaseRow({ cycleId, phase, index, L, onPhaseClick }) {
  const shape = STATUS_SHAPE[phase.status] || 'idle';
  const done = shape === 'done';
  const waitsForSelf =
    phase.waitsForSelf !== undefined
      ? phase.waitsForSelf === true
      : phase.id === 'peer' && phase.status === 'pending' && !phase.actionable && !phase.evaluator;
  // 옅은 줄 — 남이 하는 단계(하향·캘리브레이션)가 아직 열리지 않았을 때(원본 my-home.html `.step--muted`).
  // 매니저처럼 그 단계로 들어갈 버튼이 있어도 줄은 옅고 버튼만 또렷하다. 내 작성 단계(상향 등)는 열리기 전이어도 진하게 둔다.
  const muted = !!phase.evaluator && shape === 'idle';
  const classes = ['evmh-step', muted ? 'is-muted' : '', done ? 'is-done' : '', phase.actionable ? '' : 'is-idle']
    .filter(Boolean)
    .join(' ');
  const actionLabel =
    phase.actionLabel ||
    (phase.evaluator
      ? L.evaluatorHint[phase.id] || L.action.fallback
      : (L.actionById[phase.id] || {})[phase.status] || L.action[phase.status] || L.action.fallback);
  // 담당 딱지는 호스트가 `owner` 를 넘길 때만 — `true` 면 labels.owner[id] 기본 글, 글이면 그 글. 안 넘기면 종전처럼 없다.
  const owner = phase.owner === true ? L.owner[phase.id] : phase.owner || null;
  const body = (
    <>
      <span className="evmh-step-lead" aria-hidden>
        {done ? <CheckGlyph size={22} strokeWidth={2.2} /> : index + 1}
      </span>
      <span className="evmh-step-body">
        <span className="evmh-step-top">
          <span className="evmh-step-label">{phase.label}</span>
          {/* 누가 하는 단계인지 — 담당 표기 회색 알약(원본 my-home.html 하향·캘리브레이션·결과 확인 줄) */}
          {owner && (
            <StatusBadge tone="neutral" className="evc-status-badge evmh-owner" data-testid={`evmh-phase-${cycleId}-${phase.id}-owner`}>
              {owner}
            </StatusBadge>
          )}
          {/* [PW-2784] 평가지 수 — 알려 주기만 하는 회색 딱지(statusBadgeTones «neutral»). */}
          {phase.countLabel && (
            <StatusBadge tone="neutral" className="evc-status-badge" data-testid={`evmh-phase-${cycleId}-${phase.id}-count`}>
              {phase.countLabel}
            </StatusBadge>
          )}
        </span>
        {phase.due && <span className="evmh-step-sub">{fill(L.dueColon, { due: dayInText(phase.due) })}</span>}
        {/* [PW-2784] 리더마다 한 줄 — 이름 · 꼬리표 · 그 장의 상태 딱지. */}
        {(phase.lines || []).map((line) => (
          <span key={line.key} className="evmh-step-line" data-testid={`evmh-phase-${cycleId}-${phase.id}-line-${line.key}`}>
            <span className="evmh-step-sub">{line.name}</span>
            <StatusBadge tone="neutral" className="evc-status-badge">
              {line.tag}
            </StatusBadge>
            <StatusBadge
              tone={STATUS_TONE[line.status] || SHAPE_TONE[STATUS_SHAPE[line.status] || 'idle']}
              className="evc-status-badge"
            >
              {L.status[line.status] || line.status}
            </StatusBadge>
          </span>
        ))}
      </span>
      <span className="evmh-step-status">{L.status[phase.status] || phase.status}</span>
      {phase.actionable && <span className="evmh-step-action">{actionLabel}</span>}
      {!phase.actionable && waitsForSelf && <span className="evmh-step-action is-locked">{L.peerWaitsSelf}</span>}
    </>
  );
  if (!phase.actionable) {
    return (
      <div className={classes} data-testid={`evmh-phase-${cycleId}-${phase.id}`} data-status={phase.status}>
        {body}
      </div>
    );
  }
  return (
    <button
      type="button"
      className={classes}
      data-testid={`evmh-phase-${cycleId}-${phase.id}`}
      data-status={phase.status}
      onClick={() => onPhaseClick && onPhaseClick(cycleId, phase.id)}
    >
      {body}
    </button>
  );
}

/**
 * «최종 등급: 탁월» — 문구 틀은 앱이 준 그대로 쓴다. 채운 띠 위라 딱지 대신 글자로 두고(시안), 등급 낱말만 따로 감싼다.
 */
function GradeText({ tpl, grade }) {
  const parts = String(tpl).split('{grade}');
  if (parts.length < 2) return <>{` ${fill(tpl, { grade })}`}</>;
  return (
    <>
      {` ${parts[0]}`}
      <span data-testid="evmh-report-grade">{grade}</span>
      {parts.slice(1).join(grade)}
    </>
  );
}

export default function EvalMyHomeCanvas({
  state = 'ready',
  cycles = [],
  reportBanner = null,
  selfDueBanner = null,
  peerDueBanner = null,
  peerTasks = [],
  /**
   * PW-1945 — 나는 이번 평가에서 동료 리뷰를 «받지» 않는다(팀이 3명 미만 · 구성원 정책 §3.3.1). 내가 «주는»
   * 리뷰 목록은 막지 않고 카드 머리에 안내만 붙인다. 판정은 오픈 때 서버가 내렸다.
   */
  peerReceiveOff = false,
  /** PW-2739 — 펼친 제외 사유 카드의 글(제외 안내 화면 `EvalCycleExcludedCanvas` 의 labels 와 같다). */
  reasonLabels,
  labels: providedLabels,
  onRetry,
  onPhaseClick,
  onViewReport,
  onWritePeer,
  /** 셀프 마감 띠의 「작성하기」 — (cycleId) */
  onWriteSelf,
  /** 동료 마감 띠의 「작성하기」 — (cycleId) 그 평가의 동료 리뷰로(앱이 안 낸 첫 사람 작성 창을 연다) */
  onOpenPeerReview,
  /** 빈 상태 종이 그림(public/paper-empty*.svg) 경로 기준 — assetUrl 과 같다. 안 주면 앱 루트 */
  baseUrl = '',
  /** PW-4270 — 평가 카드가 없을 때 «진행 중인 평가가 없습니다» 대신 띠 아래에 세울 내용(제외 안내). */
  emptyContent = null,
  /** PW-4316 — 평가 카드가 있을 때 그 판 아래에 세울 내용(빠진 평가의 제외 안내). */
  belowCycles = null,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  // 제외 사유를 펼친 카드(사이클 id). 처음에는 모두 접혀 있다.
  const [openReasons, setOpenReasons] = useState(() => new Set());
  const toggleReason = (id) =>
    setOpenReasons((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  if (state === 'loading') {
    return (
      <div className="evc-root" role="status" data-testid="evmh-loading">
        {L.loading}
      </div>
    );
  }
  const failed = state === 'failed' && (
    <EmptyState
      role="status"
      data-testid="evmh-failed"
      description={L.loadFailed}
      actions={
        onRetry ? (
          <button type="button" className="evc-btn is-ghost" onClick={onRetry} data-testid="evmh-retry">
            {L.retry}
          </button>
        ) : null
      }
    />
  );
  // PW-4270 — 이미 받은 리포트 띠는 본문을 못 불러와도 남기고, 실패 안내를 그 아래에 세운다
  if (failed && !reportBanner) {
    return (
      <div className="evc-root" data-testid="evmh-root">
        {failed}
      </div>
    );
  }

  const pendingPeers = peerTasks.filter((p) => !p.submitted).length;

  return (
    <div className="evc-root evmh-root" data-testid="evmh-root">
      {reportBanner && (
        <section className="evmh-banner" data-testid="evmh-report-banner">
          <span className="evmh-banner-icon" aria-hidden>
            <AnnouncementIcon size={24} />
          </span>
          <span className="evmh-banner-text">
            <span className="evmh-banner-title">{L.reportTitle}</span>
            <span className="evmh-banner-sub">
              {fill(L.reportSub, { cycle: reportBanner.cycleName })}
              {reportBanner.gradeLabel ? <GradeText tpl={L.reportGrade} grade={reportBanner.gradeLabel} /> : null}
            </span>
          </span>
          <button
            type="button"
            className="evmh-banner-cta"
            onClick={() => onViewReport && onViewReport(reportBanner.cycleId)}
            data-testid="evmh-report-cta"
          >
            {L.reportCta}
          </button>
        </section>
      )}
      {/* 배너는 하나만 — 리포트 도착(1순위)이 없을 때 셀프 마감(2순위). 모양은 같은 회색 채운 띠(원본 my-home.html ?state=deadline) */}
      {!reportBanner && selfDueBanner && (
        <section className="evmh-banner" data-testid="evmh-self-due-banner">
          <span className="evmh-banner-icon" aria-hidden>
            <AnnouncementIcon size={24} />
          </span>
          <span className="evmh-banner-text">
            <span className="evmh-banner-title">{fill(L.selfDueTitle, { days: selfDueBanner.daysLeft })}</span>
            <span className="evmh-banner-sub">{fill(L.selfDueSub, { date: dayInText(selfDueBanner.dueDate) })}</span>
          </span>
          <button
            type="button"
            className="evmh-banner-cta"
            onClick={() => onWriteSelf && onWriteSelf(selfDueBanner.cycleId)}
            data-testid="evmh-self-due-cta"
          >
            {L.selfDueCta}
          </button>
        </section>
      )}
      {/* 3순위 — 리포트·셀프 띠가 없을 때 동료 리뷰 마감 임박. 2순위와 같은 회색 채운 띠, 둘째 줄 없음 (pivit-work PW-3765) */}
      {!reportBanner && !selfDueBanner && peerDueBanner && (
        <section className="evmh-banner" data-testid="evmh-peer-due-banner">
          <span className="evmh-banner-icon" aria-hidden>
            <AnnouncementIcon size={24} />
          </span>
          <span className="evmh-banner-text">
            <span className="evmh-banner-title">{fill(L.peerDueTitle, { count: peerDueBanner.count })}</span>
          </span>
          <button
            type="button"
            className="evmh-banner-cta"
            onClick={() => onOpenPeerReview && onOpenPeerReview(peerDueBanner.cycleId)}
            data-testid="evmh-peer-due-cta"
          >
            {L.peerDueCta}
          </button>
        </section>
      )}

      {failed ? (
        failed
      ) : cycles.length === 0 && emptyContent ? (
        emptyContent
      ) : cycles.length === 0 ? (
        // Figma PDS 17982:83125 «평가 - 없음» — 평가 화면 공용 빈 상태(판 · 종이 그림 · 옅은 한 줄)
        <EvalPageEmpty fill data-testid="evmh-empty" baseUrl={baseUrl} title={L.empty} description={L.emptySub} />
      ) : (
        <div className="evmh-sheet">
          <div className="evmh-col">
            {cycles.map((c) => {
              // 「내가 해야 할 일」 — 평가자 상자는 지금 들어가 할 수 있을 때만 채운다(원본 my-home.html: 매니저여도 열리기 전이면 빈 점)
              const present = new Set(
                c.phases
                  .filter((p) =>
                    p.todo !== undefined
                      ? p.todo === true
                      : !p.evaluator || (p.actionable && STATUS_SHAPE[p.status] === 'active'),
                  )
                  .map((p) => p.id),
              );
              const reasonOpen = !!c.notTarget && openReasons.has(c.id);
              return (
                <Fragment key={c.id}>
                  <section className="evmh-section" data-testid={`evmh-cycle-${c.id}`}>
                    {/* PW-2739 — 대상자가 아니어도 맡은 일이 있으면 그 줄만 선다. 왜 셀프·리포트 줄이 없는지 늘 보이는 회색 한 줄로 알린다. */}
                    {c.notTarget && (
                      <div className="evx-notice evmh-not-target" data-testid={`evmh-not-target-${c.id}`}>
                        <span className="evmh-not-target-icon" aria-hidden>
                          <InfoIcon size={20} />
                        </span>
                        <span>{L.notTargetNotice}</span>
                        <Button
                          className="evc-link-btn evmh-not-target-toggle"
                          aria-expanded={reasonOpen}
                          onClick={() => toggleReason(c.id)}
                          data-testid={`evmh-not-target-toggle-${c.id}`}
                        >
                          {reasonOpen ? L.hideReason : L.showReason}
                        </Button>
                      </div>
                    )}
                    {reasonOpen && (
                      <ExclusionReasonCard
                        exclusion={c.notTarget.exclusion}
                        labels={reasonLabels}
                        testId={`evmh-not-target-reason-${c.id}`}
                      />
                    )}
                    <header className="evmh-head">
                      <div className="evmh-title-row">
                        <h2 className="evmh-title">{c.name}</h2>
                        <StatusBadge
                          tone={c.paused ? 'warning' : 'progress'}
                          className="evc-status-badge is-pill"
                          data-testid={`evmh-cycle-${c.id}-status`}
                        >
                          {c.paused ? L.paused : L.inProgress}
                        </StatusBadge>
                      </div>
                      {c.period && <p className="evmh-sub">{fill(L.period, { period: dayInText(c.period) })}</p>}
                      {/* labels.todo 를 '' 로 주면 이 줄을 세우지 않는다 — Figma PDS 17023:19477(2026-12-09)은 이 줄이 없다 */}
                      {L.todo && (
                      <div className="evmh-chips">
                        <span className="evmh-sub">{L.todo}</span>
                        {/* member §10.1 M2 — 캘리브레이션을 끈 평가는 그 표시를 흐리게도 남기지 않는다. */}
                        {CHIP_ORDER.filter((id) => id !== 'calibration' || c.calibrationEnabled !== false).map((id) => {
                          const on = present.has(id);
                          return (
                            <span
                              key={id}
                              className={on ? 'evmh-chip is-on' : 'evmh-chip'}
                              title={on ? undefined : L.chipNote[id]}
                              data-testid={`evmh-chip-${c.id}-${id}`}
                              data-on={on ? 'true' : 'false'}
                            >
                              {L.chips[id]}
                            </span>
                          );
                        })}
                      </div>
                      )}
                    </header>
                    {/* HR 정책 §6.6 — 멈춘 동안 구성원 화면에 중단 안내. 모양은 관리자 화면의 중단 줄(재개 버튼 없이). */}
                    {c.paused && (
                      <div className="evc-onhold-banner" role="status" data-testid={`evmh-paused-${c.id}`}>
                        <span className="evc-onhold-icon" aria-hidden>
                          <PauseIcon size={14} />
                        </span>
                        <span className="evc-onhold-text">{L.pausedNotice}</span>
                      </div>
                    )}
                    <div className="evmh-steps">
                      {c.phases.map((ph, idx) => (
                        <PhaseRow key={ph.id} cycleId={c.id} phase={ph} index={idx} L={L} onPhaseClick={onPhaseClick} />
                      ))}
                    </div>
                  </section>
                </Fragment>
              );
            })}

            {peerTasks.length > 0 && (
              <section className="evmh-section" data-testid="evmh-peers">
                <header className="evmh-head">
                  <div className="evmh-title-row">
                    <h2 className="evmh-title">{L.peerTitle}</h2>
                  </div>
                  <p className="evmh-sub">{fill(L.peerPending, { count: pendingPeers })}</p>
                </header>
                {peerReceiveOff && (
                  <div className="evc-wiz-soft-warn" data-testid="evmh-peer-receive-off">
                    <strong>{L.peerReceiveOffTitle}</strong>
                    <br />
                    {L.peerReceiveOffSub}
                  </div>
                )}
                <div className="evmh-steps">
                  {peerTasks.map((p, idx) => (
                    <div className="evmh-step is-person" key={`${p.cycleId}-${p.evaluateeId}`} data-testid="evmh-peer-row">
                      <span className="evmh-step-lead" aria-hidden>
                        {p.submitted ? <CheckGlyph size={22} strokeWidth={2.2} /> : idx + 1}
                      </span>
                      <span className="evmh-person">
                        {/* 원본 my-home.html `.avatar--initial` — 회색 원에 성 한 글자 */}
                        <Avatar
                          name={p.name}
                          text={p.name ? [...p.name][0] : undefined}
                          photo={p.avatar}
                          size={32}
                          style={{ fontSize: 'var(--font-size-text-sm)' }}
                          className="evmh-avatar"
                        />
                        <span className="evmh-person-text">
                          <span className="evmh-peer-name">{p.name}</span>
                          {/* 부서 · 협업 이력 — 앱이 주면 이름 아래 한 줄(기획 §3.3.1 «각 행: 대상자 이름, 부서, 협업 이력 요약»). */}
                          {p.sub && <span className="evmh-person-sub">{p.sub}</span>}
                        </span>
                      </span>
                      {p.due && !p.submitted && <span className="evmh-step-due">{fill(L.due, { due: dayInText(p.due) })}</span>}
                      {p.submitted ? (
                        <span className="evmh-step-status">{L.peerDone}</span>
                      ) : (
                        <Button variant="secondary" onClick={() => onWritePeer && onWritePeer(p)} data-testid="evmh-peer-write">
                          {L.peerWrite}
                        </Button>
                      )}
                    </div>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>
      )}
      {!failed && cycles.length > 0 && belowCycles}
    </div>
  );
}
