import Tooltip from '../shared/Tooltip.jsx';
import Spinner from '../shared/Spinner.jsx';
import EvalPageEmpty from './EvalPageEmpty.jsx';
import Button from '../shared/Button.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import { ChevronRightGlyph, ChevronDownGlyph, AlertTriangleSolidGlyph } from '../shared/lineIcons.jsx';
import { PHASE_NAME_KEYS, cyclePhaseName } from './evalLeaderRounds.js';
import { sentenceDay } from '../shared/displayDay.js';
import { isKoreanLocale } from '../shared/uiLocale.js';

/**
 * EvalCycleListBoard — 사이클 목록의 «표 + 단계 패널» 모양 (평가 시안 design-agent `screens/eval/cycle-list.html`).
 *
 * 시안의 «restructure»(composition): 같은 크기의 카드를 쌓던 목록을
 *   ① 한 패널의 전폭 표(사이클 하나 = 한 줄 · 이름 · 평가 유형 · 상태 · 완료율 · 여는 버튼)와
 *   ② 표 아래 사이클별 단계 패널(단계 하나 = 이름 + 상태 글자 한 줄 · 일정 수정 · 일시 중단 · 다음 단계로 진행)
 * 으로 나눴다. 사이클을 «여는» 행동(관리 · 이어서 작성 · 결과 보기)은 표 줄 끝, 단계를 «다루는» 행동은 단계 패널로.
 *
 * 순수 표현 — 판정·확인 창·토스트는 부르는 쪽(EvalCycleHrCanvas)이 갖는다. 값은 사이클 카드와 같은 사이클 모양을 읽는다.
 * 단계 줄은 `reviewSequence`(순서 `order` · 켜짐 `enabled` · 일정 `schedule`)에서 만들고, 단계별 진행 수는
 * `cycle.phaseProgress[단계 id] = { done, total }` 가 있을 때만 말풍선에 적는다.
 */

/** 위자드 단계 id 의 기본 순서 — 위자드 PHASES 와 같다. */
const PHASE_ORDER = ['self', 'peer_confirm', 'peer', 'upward', 'leader', 'calibration', 'report_review', 'share'];
/** 사이클 상태 → 지금 열린 단계 id. 리뷰 작성(peer_review)은 서버가 준 `reviewPhase` 를 따른다. */
const STATUS_PHASE = {
  self_review: 'self',
  peer_assign: 'peer_confirm',
  calibration: 'calibration',
  report_review: 'report_review',
  hr_review: 'share',
};
const REVIEW_PHASE = { peer: 'peer', upward: 'upward', leader: 'leader' };
const TYPE_PHASE = { self: 'self', peer: 'peer', upward: 'upward', leader: 'leader', manager: 'leader' };
const TYPE_SHORT_KEYS = { self: 'reviewSelf', peer: 'reviewPeer', upward: 'reviewUpward', leader: 'reviewLeader', manager: 'reviewLeader' };

const fill = (s, vars) => {
  let out = s == null ? '' : String(s);
  for (const k of Object.keys(vars)) out = out.replace(`{{${k}}}`, vars[k]);
  return out;
};
const dayOf = (v) => (typeof v === 'string' ? v.slice(0, 10) : '');
const periodDay = (v) => sentenceDay(dayOf(v), { en: ({ iso }) => iso.replace(/-/g, '.') });
const stepDay = (v) => sentenceDay(dayOf(v), { en: ({ mm, dd }) => `${mm}/${dd}` });

/** 평가 유형 이름 — 단계 이름(«셀프 리뷰»)이 있으면 그것, 없으면 짧은 이름(«셀프»). */
function typeName(t, L) {
  return L[PHASE_NAME_KEYS[TYPE_PHASE[t]]] ?? L[TYPE_SHORT_KEYS[t]] ?? t;
}

/** 이 사이클의 단계 줄 — `[{ id, name, state: 'done'|'current'|'future', start, end, progress }]`. */
export function cycleStageRows(cycle, L) {
  const rs = cycle?.reviewSequence;
  if (!rs) return [];
  const order = (rs.order ?? PHASE_ORDER).filter((id) => rs.enabled?.[id] !== false && (rs.enabled?.[id] || rs.schedule?.[id]));
  const status = cycle.status === 'on_hold' ? cycle.heldFrom ?? cycle.resumeStatus : cycle.status;
  const currentId =
    status === 'peer_review' ? REVIEW_PHASE[cycle.reviewPhase] ?? 'peer' : STATUS_PHASE[status] ?? null;
  const at = status === 'done' ? order.length : Math.max(0, order.indexOf(currentId));
  return order.map((id, i) => ({
    id,
    name: cyclePhaseName(id, order, L),
    state: i < at ? 'done' : i === at ? 'current' : 'future',
    start: rs.schedule?.[id]?.start ?? '',
    end: rs.schedule?.[id]?.end ?? '',
    progress: cycle.phaseProgress?.[id] ?? null,
  }));
}

/** 다음 단계 이름에서 꼬리 괄호를 뗀다 — 시안 버튼 «동료 리뷰어 확정 단계로 진행»(단계 줄은 «동료 리뷰어 확정 (리더 검토)»). */
const shortStageName = (name) => String(name ?? '').replace(/\s*\([^)]*\)\s*$/, '');

export default function EvalCycleListBoard({
  cycles = [],
  /** 접어 두는 오래된 초안(정책 §5.1-A-6 · 시안 `?state=old-drafts` «오래된 초안 1건»). 표 끝 접기 줄 아래에 편다. */
  staleCycles = [],
  staleOpen = false,
  onToggleStale,
  labels: L,
  /** 앱이 지은 이름 «제목 없는 사이클 (12/27)»을 보이는 글자만 바꾼다(pivit-work PW-3930). 안 주면 글자 그대로. */
  displayText = (_kind, text) => text,
  /** 사이클 상태 이름 — 부르는 쪽 판정(statusLabel)을 그대로 쓴다. `(cycle) => string`. */
  statusLabelOf,
  /** 초안 카드 아래 줄 — «3/6단계 · 2026-08-23(일) 18:20 저장 · 김지원». `(cycle) => string | null`. */
  draftMetaOf,
  /** 이 초안이 위자드 초안(이어서 작성)인가. `(cycle) => boolean`. */
  isWizardDraftOf = (c) => !!c.draftState,
  readOnly = false,
  advancingId = null,
  resumingIds = null,
  onManage,
  onResumeDraft,
  onDeleteDraft,
  onViewResults,
  onOpenStage,
  onOpenPending,
  onEditSchedule,
  onAdvance,
  onHold,
  onResume,
  title,
  summary,
  /** 사이클이 0개일 때 표 자리 문구와 버튼(정책 §4.2 «아직 평가 사이클이 없습니다. 첫 사이클을 만들어보세요.»). */
  emptyText = '',
  emptyActionLabel = null,
  onEmptyAction,
}) {
  /* 표의 상태 칸은 사이클 상태 5종(진행 중 · 캘리브레이션 · 초안 · 완료 · 일시 중단 — 정책 §4.1 · 시안 표).
     세부 단계 이름(셀프 리뷰 등)은 아래 단계 패널이 말한다. */
  const statusOf = (c) => {
    if (c.status === 'done') return L.statusDone;
    if (c.status === 'on_hold') return L.statusOnHold;
    if (c.status === 'calibration') return L.statusCalibration;
    if (c.status === 'draft') return statusLabelOf?.(c) ?? L.statusDraft;
    return L.listTabActive ?? statusLabelOf?.(c) ?? c.status;
  };
  const opened = cycles.filter((c) => c.status !== 'draft' && c.status !== 'revoked');
  const held = cycles.filter((c) => c.status === 'on_hold');

  return (
    <div className="evcb" data-testid="evc-board">
      {/* 일시 중단된 사이클이 있을 때만 — 시안 «기획이 차단을 말하는 경고 하나»(§13-3) */}
      {!readOnly &&
        held.map((c) => (
          <div className="evcb-notice is-warning" key={c.id} data-testid="evc-onhold-banner">
            <AlertTriangleSolidGlyph size={20} />
            <p className="evcb-notice-text">{L.onHoldBanner}</p>
            <button
              type="button"
              className="evc-btn is-ghost is-sm evcb-btn"
              onClick={() => onResume?.(c)}
              disabled={resumingIds?.has(c.id) || undefined}
              aria-busy={resumingIds?.has(c.id) || undefined}
              data-testid="evc-resume"
            >
              {resumingIds?.has(c.id) ? (
                <span className="dp-busy-inline"><Spinner size={14} />{L.resuming ?? L.resume}</span>
              ) : (
                L.resume
              )}
            </button>
          </div>
        ))}

      <section className="evcb-panel" data-testid="evc-board-table">
        <div className="evcb-panel-head">
          <h2 className="evcb-panel-title">{title}</h2>
          <span className="evcb-panel-meta">{summary}</span>
        </div>
        {cycles.length === 0 && staleCycles.length === 0 ? (
          <div className="evcb-empty">
            <EvalPageEmpty
              data-testid="evc-empty"
              title={<span data-testid="evc-empty-text">{emptyText}</span>}
              actions={emptyActionLabel ? (
                <Button variant="secondary" size="sm" onClick={() => onEmptyAction?.()} data-testid="evc-empty-new-cycle">
                  {emptyActionLabel}
                </Button>
              ) : null}
            />
          </div>
        ) : (
        /* 표는 공용 RosterTable 조각으로 그린다(check:roster-tables · PW-839). 칸 여백·머리 행 모양은 `.rt-table.evcb-table` 이 원본대로 덮는다.
           펼침 단추·툴팁이 칸 밖으로 떠야 해서 가로 스크롤 틀은 두지 않는다(scroll="none"). */
        <RosterTable scroll="none" tableClassName="evcb-table">
          <colgroup>
            <col />
            <col className="w-types" />
            <col className="w-state" />
            <col className="w-rate" />
            <col className="w-action" />
          </colgroup>
          <RosterTable.Head>
            <RosterTable.HeadCell>{L.boardColCycle}</RosterTable.HeadCell>
            <RosterTable.HeadCell>{L.boardColTypes}</RosterTable.HeadCell>
            <RosterTable.HeadCell>{L.boardColStatus}</RosterTable.HeadCell>
            <RosterTable.HeadCell>{L.completion}</RosterTable.HeadCell>
            <RosterTable.HeadCell aria-label={L.boardColActions} />
          </RosterTable.Head>
          <RosterTable.Body>
            {[...cycles, ...(staleOpen ? staleCycles : [])].map((c) => {
              const isDraft = c.status === 'draft';
              const wizardDraft = isDraft && isWizardDraftOf(c);
              const types = (wizardDraft && Array.isArray(c.draftState?.reviewTypes) ? c.draftState.reviewTypes : c.reviewTypes) ?? [];
              const members = wizardDraft
                ? typeof c.draftState?.targetCount === 'number' ? c.draftState.targetCount : null
                : c.participantCount ?? 0;
              return (
                <RosterTable.Row key={c.id} data-testid="evc-cycle-card">
                  <RosterTable.Cell>
                    <span className="evcb-cell2">
                      <span className="evcb-cell2-main">{displayText('evalCycleName', c.name)}</span>
                      <span className="evcb-cell2-sub">
                        {L.period}: {periodDay(c.startDate)} ~ {periodDay(c.endDate)}
                        {members !== null && <> · {fill(L.members, { count: members })}</>}
                      </span>
                    </span>
                  </RosterTable.Cell>
                  <RosterTable.Cell>
                    <span className="evcb-types" data-testid="evc-card-types">
                      {types.map((t) => (
                        <span key={t}>{typeName(t, L)}</span>
                      ))}
                    </span>
                  </RosterTable.Cell>
                  {isDraft ? (
                    <RosterTable.Cell colSpan={2}>
                      <span className="evcb-cell2">
                        <span className="evcb-status">{wizardDraft ? L.statusWritingDraft : statusOf(c)}</span>
                        {wizardDraft && draftMetaOf && (
                          <span className="evcb-cell2-sub" data-testid="evc-draft-meta">{draftMetaOf(c)}</span>
                        )}
                      </span>
                    </RosterTable.Cell>
                  ) : (
                    <>
                      <RosterTable.Cell>
                        <span className="evcb-cell2">
                          <span
                            className={`evcb-status ${
                              c.status === 'done' ? 'is-success' : c.status === 'on_hold' ? 'is-warning' : 'is-progress'
                            }`}
                          >
                            {statusOf(c)}
                          </span>
                          {c.pendingCount > 0 && c.status !== 'done' && (
                            <button
                              type="button"
                              className="evcb-alert"
                              onClick={() => onOpenPending?.(c)}
                              data-testid="evc-pending"
                            >
                              {fill(L.pending, { count: c.pendingCount })}
                              <ChevronRightGlyph size={12} />
                            </button>
                          )}
                        </span>
                      </RosterTable.Cell>
                      <RosterTable.Cell>
                        {typeof c.completionPct === 'number' && (
                          <span className="evcb-bar-value">
                            <span className="evcb-bar" style={{ '--value': `${c.completionPct}%` }} data-testid="evc-completion-bar" />
                            <span className="evcb-bar-num">{c.completionPct}%</span>
                          </span>
                        )}
                      </RosterTable.Cell>
                    </>
                  )}
                  <RosterTable.Cell className="is-action">
                    <span className="evcb-actions">
                      {wizardDraft && !readOnly && (
                        <>
                          <Tooltip content={L.draftDeleteTip}>
                            <button type="button" className="evc-btn is-ghost is-sm evcb-btn" onClick={() => onDeleteDraft?.(c)} data-testid="evc-draft-delete">
                              {L.draftDelete}
                            </button>
                          </Tooltip>
                          <button type="button" className="evc-btn is-ghost is-sm evcb-btn" onClick={() => onResumeDraft?.(c)} data-testid="evc-draft-resume">
                            {L.draftResume}
                          </button>
                        </>
                      )}
                      {c.status === 'done' ? (
                        <button type="button" className="evc-btn is-ghost is-sm evcb-btn" onClick={() => onViewResults?.(c)} data-testid="evc-results">
                          {L.viewResults}
                        </button>
                      ) : (
                        !wizardDraft && (
                          <button type="button" className="evc-btn is-ghost is-sm evcb-btn" onClick={() => onManage?.(c)} data-testid="evc-manage">
                            {L.manage}
                          </button>
                        )
                      )}
                    </span>
                  </RosterTable.Cell>
                </RosterTable.Row>
              );
            })}
          </RosterTable.Body>
        </RosterTable>
        )}
        {staleCycles.length > 0 && (
          <button
            type="button"
            className="evcb-fold"
            aria-expanded={staleOpen}
            onClick={() => onToggleStale?.()}
            data-testid="evc-stale-drafts-toggle"
          >
            <span>{fill(L.staleDraftsToggle, { count: staleCycles.length })}</span>
            <ChevronDownGlyph size={16} className={staleOpen ? 'is-open' : undefined} />
          </button>
        )}
      </section>

      {opened.length > 0 && (
        <div className="evcb-stages" data-testid="evc-board-stages">
          {opened.map((c) => {
            const rows = cycleStageRows(c, L);
            const isActive = c.status !== 'done' && c.status !== 'on_hold';
            const canEdit = (isActive || c.status === 'on_hold') && !!c.reviewSequence && !readOnly;
            const next = rows[rows.findIndex((r) => r.state === 'current') + 1];
            return (
              <section className="evcb-panel" key={c.id} data-testid="evc-board-stage-panel">
                <div className="evcb-panel-head">
                  <h3 className="evcb-panel-title is-ellipsis">{displayText('evalCycleName', c.name)}</h3>
                  {canEdit && (
                    <span className="evcb-panel-tools">
                      <Tooltip content={L.editScheduleTip}>
                        <button type="button" className="evc-btn is-ghost is-sm evcb-btn" onClick={() => onEditSchedule?.(c)} data-testid="evc-edit-schedule">
                          {L.editSchedule}
                        </button>
                      </Tooltip>
                    </span>
                  )}
                </div>
                <div className="evcb-rows">
                  {rows.map((r) => {
                    const tip = [
                      r.name,
                      r.progress ? `${r.progress.done}/${r.progress.total}` : null,
                      r.start || r.end ? `${stepDay(r.start)}${isKoreanLocale() ? ' ~ ' : '~'}${stepDay(r.end)}`.trim() : L.stepNoSchedule,
                    ]
                      .filter(Boolean)
                      .join(' · ');
                    return (
                      <Tooltip key={r.id} content={tip}>
                        <button
                          type="button"
                          className={`evcb-row is-${r.state}`}
                          onClick={() => onOpenStage?.(c, r.id)}
                          data-testid={`evc-step-${r.id}`}
                        >
                          <span className="evcb-row-title">{r.name}</span>
                          <span
                            className={`evcb-status ${r.state === 'done' ? 'is-success' : r.state === 'current' ? 'is-progress' : 'is-neutral'}`}
                          >
                            {r.state === 'done'
                              ? L.boardStageDone
                              : r.state === 'current'
                                ? L.boardStageCurrent
                                : L.boardStageWaiting}
                          </span>
                        </button>
                      </Tooltip>
                    );
                  })}
                </div>
                {/* 진행 안내 띠 · 넘기기 — 진행 중(리뷰 작성 구간)만. 캘리브레이션 카드에는 띠가 없다(PLAN §3-D 충돌 표). */}
                {isActive && c.status !== 'calibration' && !readOnly && (
                  <div className="evcb-panel-foot">
                    <p className="evcb-hold">
                      {L.boardHoldLine}{' '}
                      <button type="button" className="evcb-link" onClick={() => onHold?.(c)} data-testid="evc-hold">
                        {L.hold}
                      </button>
                    </p>
                    {next && c.nextStatus && (
                      <button
                        type="button"
                        className="evc-btn is-primary"
                        disabled={advancingId === c.id}
                        onClick={() => onAdvance?.(c)}
                        data-testid="evc-advance"
                      >
                        {fill(L.advance, { stage: shortStageName(next.name) })}
                      </button>
                    )}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}

