import { Fragment, useMemo, useState } from 'react';
import { ChevronRightGlyph } from '../shared/lineIcons.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Avatar from '../shared/Avatar.jsx';
import Button from '../shared/Button.jsx';
import { dayInText, rangeMark, spanText } from '../shared/displayDay.js';
import { LeafIcon, InfoIcon, RefreshIcon, TargetIcon, TagIcon, CalendarIcon } from './evalIcons';

/**
 * EvalCycleExcludedCanvas — 평가 제외 안내 화면 (멤버용).
 *
 * 진행 중 사이클에서 본인이 제외됐을 때 사유별 안내를 렌더하는 순수 컴포넌트.
 * exclusion 이 null 이면 "제외되지 않음" 빈 상태.
 */

const DEFAULT_LABELS = {
  pageTitle: '평가 제외 안내',
  excludedBadge: '평가 제외',
  cycleOngoing: '진행 중',
  cyclePaused: '일시 중단',
  cyclePeriod: '평가 기간',
  noticeBanner: '이번 평가 사이클의 평가 대상에서 제외되었습니다.',
  referenceDate: '평가 기준일',
  reasonNote: '사유',
  home: '홈으로',
  contactManager: '매니저에게 문의',
  notExcludedTitle: '평가 대상입니다',
  notExcludedSub: '진행 중인 사이클에서 제외되지 않았습니다.',
  // [2026-12-09 원본 excluded.html] variant="panel" — 좁은 안내 패널 하나
  panelLead: '이번 평가 사이클에서 제외되었습니다',
  panelNote: '평가 제외 기간에는 셀프 리뷰·동료 리뷰를 작성하지 않습니다.',
  panelPeriod: '평가 기간: {start}~{end}',
  criteriaTitle: '판정 기준',
  viewOkr: '내 OKR 보기',
  contactHr: 'HR에게 문의',
  teamTitle: '팀 현황 보기',
  teamBody: '팀원들의 활동을 타임라인 피드에서 확인하세요.',
  teamLink: '타임라인 피드',
  // [2026-12-09 원본 excluded.html] 맡은 일(duties) · 지난 평가 결과(prevResults)
  dutiesLead: '이번 사이클 평가 대상자가 아닙니다 · 평가자·위원으로 맡은 일만 보입니다',
  reasonShow: '제외 사유 보기',
  reasonHide: '제외 사유 접기',
  prevTitle: '지난 평가 결과',
  prevOpen: '리포트 보기',
  // reason titles
  loadFailedTitle: '데이터를 불러오지 못했습니다.',
  loadFailedMsg: '새로고침 후 다시 시도해 주세요.',
  probationTitle: '수습 기간 중 평가 제외',
  probationMsg: '입사일 기준 수습 기간이 종료되지 않아 이번 평가에서 제외됩니다. 수습 종료 후 첫 사이클부터 참여합니다.',
  leaveTitle: '휴직 기간 중 평가 제외',
  leaveMsg: '휴직 중이므로 이번 평가에서 제외됩니다. 복직 후 첫 평가 사이클부터 참여합니다.',
  manualTitle: '이번 사이클 평가 대상에서 제외되었습니다',
  manualMsg: '자세한 사유는 HR 또는 담당 매니저에게 문의해 주세요.',
  roleChangeTitle: '직무 변경으로 이번 사이클 제외',
  roleChangeMsg: '평가 기간 중 직무가 변경되어 이번 사이클에서 제외됩니다. 다음 사이클부터 새로운 역할 기준으로 평가됩니다.',
  notInScopeTitle: '이번 사이클 평가 대상에 포함되지 않았습니다',
  notInScopeMsg: '이번 사이클은 특정 대상만 평가합니다. 다음 전사 사이클에서 참여하게 됩니다.',
  // C4 날짜 기반 14종 공통 안내 + 유형 라벨.
  dateBasedSuffix: ' 기준 평가 제외',
  dateBasedMsg: '아래 기준일 조건에 해당하여 이번 평가 사이클에서 제외됩니다. 다음 사이클부터 참여합니다.',
  // [PW-1054] 이름표가 없는 유형 — 코드값(employment_type 등)을 제목에 쓰지 않는다.
  unknownTypeTitle: '평가 대상 제외',
  // [PW-1054] 유형별 안내 문구. 날짜가 아닌 조건(고용유형 등)은 「아래 기준일」이 없으므로
  // 소비 측이 그 유형의 문구를 넘긴다. 없으면 날짜 기준 문구를 쓴다.
  typeMessages: {},
  typeLabels: {
    hire_date: '입사일',
    promotion_change: '직급 변경일',
    job_change: '직무 변경일',
    return_from_leave: '복직일',
    location_change: '지역 이동일',
    last_review_date: '마지막 리뷰일',
    grade_confirmed: '등급 확정일',
    contract_change: '계약직 전환일',
    probation_end: '수습 종료일',
    appointment: '인사 발령일',
  },
};

// 체크박스/개별 유형(고정 안내문). 날짜 기반·커스텀은 렌더에서 동적 구성.
const REASON_META = {
  // PW-4270 — 제외됐는데 사유를 못 불러왔다. 사유를 단정하지 않는다(구성원 정책 §3.2-B X6).
  load_failed: { Icon: InfoIcon, titleKey: 'loadFailedTitle', msgKey: 'loadFailedMsg' },
  probation: { Icon: LeafIcon, titleKey: 'probationTitle', msgKey: 'probationMsg' },
  leave: { Icon: LeafIcon, titleKey: 'leaveTitle', msgKey: 'leaveMsg' },
  manual: { Icon: InfoIcon, titleKey: 'manualTitle', msgKey: 'manualMsg' },
  role_change: { Icon: RefreshIcon, titleKey: 'roleChangeTitle', msgKey: 'roleChangeMsg' },
  not_in_scope: { Icon: TargetIcon, titleKey: 'notInScopeTitle', msgKey: 'notInScopeMsg' },
};

/** 제외 사유 → {Icon,title,msg}. 날짜 기반 14종·custom 은 동적으로 구성. */
function resolveReason(exclusion, L) {
  const t = exclusion.exclusionType;
  if (REASON_META[t]) {
    const m = REASON_META[t];
    return { Icon: m.Icon, title: L[m.titleKey], msg: L[m.msgKey] };
  }
  if (t === 'custom') {
    return {
      Icon: TagIcon,
      title: exclusion.customLabel || L.manualTitle,
      msg: exclusion.customDateBasis || L.dateBasedMsg,
    };
  }
  const typeLabel = L.typeLabels && L.typeLabels[t];
  return {
    Icon: CalendarIcon,
    title: typeLabel ? `${typeLabel}${L.dateBasedSuffix}` : L.unknownTypeTitle,
    msg: (L.typeMessages && L.typeMessages[t]) || L.dateBasedMsg,
  };
}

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

/**
 * 제외 사유 카드 — 이 화면의 사유 카드를 그대로 떼어 쓴다.
 *
 * PW-2739 — 대상자가 아니어도 맡은 일이 있는 사람의 «내 평가» 홈 카드에서 «제외 사유 보기»를 누르면 이 카드가
 * 그 아래 펼쳐진다(구성원 정책 §3.2-B). 홈에서는 [홈으로]·[매니저에게 문의]를 넘기지 않아 버튼 줄이 비고,
 * 버튼이 하나도 없으면 줄을 그리지 않는다. `exclusion.action`(요소)을 주면 그 줄에 함께 선다 — 못 불러온 안내의 [다시 시도].
 */
export function ExclusionReasonCard({
  exclusion,
  labels: providedLabels,
  onHome,
  onContactManager,
  testId = 'evx-reason',
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const reason = resolveReason(exclusion, L);
  const contact = exclusion.exclusionType === 'manual' && onContactManager;
  return (
    <section className="evc-card" data-testid={testId}>
      <div className="evx-reason-head">
        <span className="evx-emoji" aria-hidden="true"><reason.Icon size={20} /></span>
        <h3 className="evc-card-name">{reason.title}</h3>
      </div>
      <p className="evx-reason-msg">{reason.msg}</p>
      {/* 기준일은 날짜 피커 유형에만 존재 — 개별/커스텀 등 비-날짜 제외는 행 자체를 숨김 */}
      {exclusion.referenceDate && (
        <div className="evx-detail-row">
          <span>{L.referenceDate}</span>
          <b>
            {exclusion.referenceDate}
            {exclusion.referenceDateDirection
              ? exclusion.referenceDateDirection === 'before'
                ? uiText(' 이전', ' or earlier')
                : uiText(' 이후', ' or later')
              : ''}
            {exclusion.dateMode === 'range' && exclusion.referenceDateEnd
              ? ` ${rangeMark()} ${exclusion.referenceDateEnd}`
              : ''}
          </b>
        </div>
      )}
      {exclusion.reason && (
        <div className="evx-detail-row">
          <span>{L.reasonNote}</span>
          <b>{exclusion.reason}</b>
        </div>
      )}
      {(onHome || contact || exclusion.action) && (
        <div className="evc-card-actions">
          <div className="evc-card-buttons">
            {exclusion.action}
            {onHome && (
              <button type="button" className="evc-btn is-ghost" onClick={onHome} data-testid="evx-home">
                {L.home}
              </button>
            )}
            {contact && (
              <button type="button" className="evc-btn is-primary" onClick={onContactManager} data-testid="evx-contact">
                {L.contactManager}
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

export default function EvalCycleExcludedCanvas({
  member,
  cycle,
  exclusion,
  /** PW-4270 — 진행 중인 다른 평가에서도 제외됐으면 그 평가마다 `{ cycle, exclusion }`. 평가 배너와 사유 카드를 아래로 이어 세운다('cards' 전용). */
  others = [],
  /** PW-4270 — 다른 평가 화면(`.evc-root`) 안에 놓인다. 화면 틀은 고정 자리 · 바탕을 가져 겹치면 위의 띠를 덮으므로 틀 없이 그린다. */
  embedded = false,
  /** PW-4245 — 사유 카드 아래에 서는 것(«지난 사이클»). 'cards' 전용. */
  children = null,
  labels: providedLabels,
  onHome,
  onContactManager,
  /**
   * [2026-12-09 원본 design-agent screens/eval/excluded.html] 'panel' 이면 좁은 안내 패널 하나로 그린다 —
   * 사람 머리(아바타 · 이름 · 부서 · «평가 제외») → 머리 문장 + 사이클 줄 → 사유(제목 · 글) → «판정 기준» 줄 상자
   * → 다음 참여 안내 → 행동 버튼 → «팀 현황 보기». 기본 'cards' 는 지금 모양 그대로.
   */
  variant = 'cards',
  /** panel 전용 — «판정 기준» 줄 `{ label, value?, note? }[]`. 비면 상자를 그리지 않는다. */
  criteria = [],
  /** panel 전용 — 사유 아래 «언제 다시 들어오나» 한 줄(글 또는 요소). */
  nextNote = null,
  /** panel 전용 — [내 OKR 보기 →]. 넘기면 주 버튼으로 그린다. */
  onViewOkr,
  /** panel 전용 — [HR에게 문의]. 넘기면 주 버튼으로 그린다. */
  onContactHr,
  /** panel 전용 — «팀 현황 보기» 줄을 누르면 부른다. 없으면 칸을 그리지 않는다. */
  onViewTimeline,
  /**
   * [2026-12-09 원본 excluded.html ?state=duties] panel 전용 — 대상자는 아니지만 평가자·위원으로 맡은 일.
   * `{ id, title, meta, status, tone: 'warning'|'progress'|'disabled', onOpen? }[]`. 비어 있지 않으면 머리 문장이
   * «대상자가 아닙니다 · 맡은 일만 보입니다» + 맡은 일 줄로 바뀌고, 사유는 «제외 사유 보기»로 접었다 편다.
   */
  duties = [],
  /** duties 가 있을 때 사유를 처음부터 펼쳐 둘지(원본 ?state=duties-reason-open). */
  defaultReasonOpen = false,
  /** [원본 ?state=prev-result] panel 전용 — «지난 평가 결과» 줄 `{ label, value }[]`. 비면 칸을 그리지 않는다. */
  prevResults = [],
  /** «지난 평가 결과» 칸의 «리포트 보기» 줄. 없으면 그 줄을 그리지 않는다. */
  onViewPrevReport,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const [reasonOpen, setReasonOpen] = useState(defaultReasonOpen);

  if (variant === 'panel' && exclusion && cycle) {
    const reason = resolveReason(exclusion, L);
    const contactManager = exclusion.exclusionType === 'manual' && onContactManager;
    const hasDuties = duties.length > 0;
    const showReason = !hasDuties || reasonOpen;
    const cycleLine = (
      <p className="evxp-cycle">
        <strong>{cycle.name}</strong>
        <span>{L.panelPeriod.replace('{start}', dayInText(cycle.startDate)).replace('{end}', dayInText(cycle.endDate))}</span>
        <span className="evxp-progress">{L.cycleOngoing}</span>
      </p>
    );
    return (
      <div className="evc-root">
        <section className="evxp-panel" data-testid="evx-panel">
          <div className="evxp-head">
            <Avatar
              name={member?.name}
              text={member?.initials}
              size={24}
              style={{ fontSize: 'var(--font-size-text-xs)' }}
              className="evmh-avatar"
            />
            <h2 className="evxp-name">{member?.name ?? ''}</h2>
            {member?.department && <span className="evxp-meta">{member.department}</span>}
            <span className="evxp-status">{L.excludedBadge}</span>
          </div>
          <div className="evxp-body">
            {hasDuties ? (
              <section className="evxp-sec" data-testid="evx-duties">
                <header className="evxp-text" data-testid="evx-cycle-banner">
                  <div className="evxp-lead-row">
                    <h3 className="evxp-title">{L.dutiesLead}</h3>
                    <button
                      type="button"
                      className="evxp-link"
                      aria-expanded={reasonOpen}
                      onClick={() => setReasonOpen((v) => !v)}
                      data-testid="evx-reason-toggle"
                    >
                      {reasonOpen ? L.reasonHide : L.reasonShow}
                    </button>
                  </div>
                  {cycleLine}
                </header>
                <div className="evxp-group">
                  {duties.map((d) => {
                    const off = d.tone === 'disabled' || !d.onOpen;
                    const Tag = off ? 'div' : 'button';
                    return (
                      <Tag
                        key={d.id}
                        {...(off ? {} : { type: 'button', onClick: d.onOpen })}
                        className={`evxp-row${off ? '' : ' is-button'}${d.tone === 'disabled' ? ' is-disabled' : ''}`}
                        data-testid={`evx-duty-${d.id}`}
                      >
                        <span className="evxp-cell">
                          <span className="evxp-duty-title">{d.title}</span>
                          {d.meta && <span className="evxp-row-note">{d.meta}</span>}
                        </span>
                        <span className="evxp-end">
                          <span className={`evxp-duty-status is-${d.tone || 'progress'}`}>{d.status}</span>
                          {!off && <ChevronRightGlyph size={16} />}
                        </span>
                      </Tag>
                    );
                  })}
                </div>
              </section>
            ) : (
              <header className="evxp-text" data-testid="evx-cycle-banner">
                <h3 className="evxp-title">{L.panelLead}</h3>
                {cycleLine}
                <p className="evxp-note">{L.panelNote}</p>
              </header>
            )}
            {showReason && (
            <section className="evxp-sec" data-testid="evx-reason">
              <div className="evxp-text">
                <h3 className="evxp-title">{reason.title}</h3>
                <p className="evxp-note">{reason.msg}</p>
              </div>
              {criteria.length > 0 && (
                <div className="evxp-text">
                  <span className="evxp-label">{L.criteriaTitle}</span>
                  <div className="evxp-group" data-testid="evx-criteria">
                    {criteria.map((c) => (
                      <div className="evxp-row" key={c.label}>
                        <span className="evxp-cell">
                          <span>{c.label}</span>
                          {c.note && <span className="evxp-row-note">{c.note}</span>}
                        </span>
                        {c.value && <span className="evxp-end">{c.value}</span>}
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {nextNote && <p className="evxp-note">{nextNote}</p>}
              {(onHome || onViewOkr || contactManager || onContactHr) && (
                <div className="evxp-actions">
                  {onHome && !onViewOkr && (
                    <Button variant="secondary" onClick={onHome} data-testid="evx-home">
                      {L.home}
                    </Button>
                  )}
                  {onViewOkr && (
                    <Button variant="primary" onClick={onViewOkr} data-testid="evx-view-okr">
                      {L.viewOkr}
                    </Button>
                  )}
                  {contactManager && (
                    <Button variant="primary" onClick={onContactManager} data-testid="evx-contact">
                      {L.contactManager}
                    </Button>
                  )}
                  {onContactHr && !contactManager && (
                    <Button variant="primary" onClick={onContactHr} data-testid="evx-contact-hr">
                      {L.contactHr}
                    </Button>
                  )}
                </div>
              )}
            </section>
            )}
            {prevResults.length > 0 && (
              <section className="evxp-sec" data-testid="evx-prev-result">
                <h3 className="evxp-title">{L.prevTitle}</h3>
                <div className="evxp-group">
                  {prevResults.map((r) => (
                    <div className="evxp-row" key={r.label}>
                      <span className="evxp-cell">{r.label}</span>
                      {r.value && <span className="evxp-end evxp-strong">{r.value}</span>}
                    </div>
                  ))}
                  {onViewPrevReport && (
                    <button type="button" className="evxp-row is-button" onClick={onViewPrevReport} data-testid="evx-prev-open">
                      <span className="evxp-cell">{L.prevOpen}</span>
                      <span className="evxp-end">
                        <ChevronRightGlyph size={16} />
                      </span>
                    </button>
                  )}
                </div>
              </section>
            )}
            {onViewTimeline && (
              <section className="evxp-sec">
                <h3 className="evxp-title">{L.teamTitle}</h3>
                <div className="evxp-group">
                  <button type="button" className="evxp-row is-button" onClick={onViewTimeline} data-testid="evx-team">
                    <span className="evxp-cell">{L.teamBody}</span>
                    <span className="evxp-end">{L.teamLink}</span>
                  </button>
                </div>
              </section>
            )}
          </div>
        </section>
      </div>
    );
  }

  if (!exclusion || !cycle) {
    return (
      <div className="evc-root">
        <div className="evc-empty" data-testid="evx-not-excluded">
          <p className="evc-empty-title">{L.notExcludedTitle}</p>
          <p className="evc-empty-sub">{L.notExcludedSub}</p>
          {onHome && (
            <button type="button" className="evc-btn is-primary" onClick={onHome}>
              {L.home}
            </button>
          )}
        </div>
      </div>
    );
  }

  const notices = [{ cycle, exclusion }, ...others];
  return (
    <div className={embedded ? 'evx-embedded' : 'evc-root'}>
      <header className="evc-header">
        <div className="evx-identity">
          <h1 className="evc-title">{member?.name ?? ''}</h1>
          {member?.department && <span className="evx-dept">{member.department}</span>}
          <StatusBadge className="evc-status-badge tone-neutral">{L.excludedBadge}</StatusBadge>
        </div>
      </header>

      <div className="evc-list">
        {notices.map((n, i) => (
          <Fragment key={n.cycle.id ?? i}>
            {/* 사이클 배너 */}
            <section className="evc-card" data-testid={i === 0 ? 'evx-cycle-banner' : `evx-cycle-banner-${i}`}>
              <div className="evc-card-head">
                <h3 className="evc-card-name">{n.cycle.name}</h3>
                {/* PW-4316 — `cycle.paused` 면 내 평가 홈 카드와 같은 «일시 중단»(warning) */}
                {n.cycle.paused ? (
                  <StatusBadge tone="warning" className="evc-status-badge">{L.cyclePaused}</StatusBadge>
                ) : (
                  <StatusBadge className="evc-status-badge tone-info">{L.cycleOngoing}</StatusBadge>
                )}
              </div>
              <div className="evc-card-meta">
                <span>{L.cyclePeriod}: {spanText(dayInText(n.cycle.startDate), dayInText(n.cycle.endDate))}</span>
              </div>
              <p className="evx-notice">{L.noticeBanner}</p>
            </section>

            {/* 제외 사유 — [홈으로]는 화면에 하나, 마지막 카드에만 */}
            <ExclusionReasonCard
              exclusion={n.exclusion}
              labels={L}
              onHome={i === notices.length - 1 ? onHome : undefined}
              onContactManager={onContactManager}
              testId={i === 0 ? 'evx-reason' : `evx-reason-${i}`}
            />
          </Fragment>
        ))}
      </div>
      {children}
    </div>
  );
}
