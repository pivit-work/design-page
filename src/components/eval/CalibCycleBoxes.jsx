import Button from '../shared/Button.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import EmptyPaper from '../shared/EmptyPaper.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import { dayInText } from '../shared/displayDay.js';
import CalibSessionCard from './CalibSessionCard.jsx';
import { calibScopeLabel, fmt, fmtDate, CALIB_DEFAULT_LABELS } from './EvalCycleSummaryCanvas.jsx';

/*
 * 캘리브레이션 탭 첫 화면 — 평가 사이클 박스 목록 (pivit-work PW-3750 · PW-3743).
 * 정본 spec-calibration §3.2 PW-3750 · PW-3743 상자 · screen-eval-cycle-summary.policy §10.G.2 · §10.G.8.
 *
 * 박스 하나 = 평가 사이클 하나. 틀은 디자이너 사이클 목록 카드(`EvalCycleHrCanvas` CycleCard · `.evc-card.evc-cycle-card`)의
 * 이름 · 상태 배지 · 메타 줄을 그대로 쓰고 진행률 · 단계 줄 · 아래 버튼은 쓰지 않는다.
 * 인사 담당자의 진행 중 박스(`expanded`)는 펼친 채 «캘리브레이션 위원회» · [＋ 위원회 생성] · 위원회 카드를 보인다.
 * 접힌 박스(위원 · 완료)는 눌러 그 사이클 안으로 들어간다.
 */

export const CALIB_BOX_DEFAULT_LABELS = {
  boxListTitleHr: '평가 사이클별 캘리브레이션',
  boxListTitle: '내 캘리브레이션',
  boxPeriod: '기간: {period}',
  boxSessions: '세션 {n}개',
  boxAppeals: '어필 {n}건',
  boxStatusActive: '진행 중',
  boxStatusDone: '완료',
  boxStatusScheduled: '준비 중',
  boxOpen: '열기',
  boxOpenReadOnly: '열기 (조회 전용)',
  boxCommittee: '캘리브레이션 위원회',
  boxCreate: '＋ 위원회 생성',
  boxNoCommittee: '아직 위원회가 없습니다. ＋ 위원회 생성으로 만듭니다.',
  boxLoadFailed: '캘리브레이션 목록을 불러오지 못했습니다.',
  boxRetry: '다시 시도',
  boxEmptyTitle: '참여할 캘리브레이션이 없습니다',
  boxEmptyDesc: '초대된 캘리브레이션 세션이 없습니다. 인사 담당자가 세션에 초대하면 그 사이클이 이 목록에 표시됩니다.',
  boxBack: '사이클 목록',
};

function CycleBox({ box, L, onOpenCycle, onCreate, onOpenSession, onManageSession }) {
  const done = box.status === 'done';
  const scheduled = box.status === 'scheduled';
  const open = () => onOpenCycle?.(box.cycleId);
  return (
    <section
      className={`evc-card evc-cycle-card evs-cbx${done ? ' is-done' : ''}${box.expanded ? ' is-expanded' : ' is-folded'}`}
      data-testid="evs-cbx"
      data-cycle-id={box.cycleId}
      onClick={box.expanded ? undefined : open}
    >
      <div className="evc-card-top">
        <div className="evc-card-head">
          <h3 className="evc-card-name evs-cbx-name">{box.name}</h3>
          {/* 오픈 전(준비 중) 배지는 사이클 목록 카드의 «준비 중»과 같은 회색(EvalCycleHrCanvas STATUS_META draft · neutral). */}
          <StatusBadge className={`evc-status-badge tone-${done || scheduled ? 'neutral' : 'info'}`} data-testid="evs-cbx-status">
            {done ? L.boxStatusDone : scheduled ? L.boxStatusScheduled : L.boxStatusActive}
          </StatusBadge>
          {box.appealCount > 0 && (
            <StatusBadge tone="warning" className="evs-cw-appeal-badge" data-testid="evs-cbx-appeals">
              {fmt(L.boxAppeals, { n: box.appealCount })}
            </StatusBadge>
          )}
          {!box.expanded && (
            <Button
              variant="ghost"
              size="sm"
              className="evs-cbx-open"
              onClick={(e) => { e.stopPropagation(); open(); }}
              data-testid="evs-cbx-open"
            >
              {done ? L.boxOpenReadOnly : L.boxOpen}
            </Button>
          )}
        </div>
        <div className="evc-card-meta">
          <span>{fmt(L.boxPeriod, { period: dayInText(box.period) })}</span>
          <span className="evc-dot">·</span>
          <span data-testid="evs-cbx-sessions">{fmt(L.boxSessions, { n: box.sessionCount })}</span>
        </div>
      </div>
      {box.expanded && (() => {
        // 캘리브레이션이 닫힌 사이클(리포트 검수 뒤 · 완료)은 새 위원회를 만들 수 없다 — 사이클 안 화면도 같은 판정(PW-1044).
        const creatable = !!onCreate && box.creatable !== false;
        return (
        <div className="evs-cbx-body">
          <div className="evs-cbx-body-head">
            <h4 className="evs-cbx-body-title">{L.boxCommittee}</h4>
            {creatable && (
              <Button variant="primary" size="sm" onClick={() => onCreate(box.cycleId)} data-testid="evs-cbx-create">
                {L.boxCreate}
              </Button>
            )}
          </div>
          {box.sessions.length === 0 ? (
            creatable ? <p className="evs-cbx-none" data-testid="evs-cbx-none">{L.boxNoCommittee}</p> : null
          ) : (
            <div className="evs-cw-landing evs-cbx-sessions">
              {box.sessions.map((s) => (
                <CalibSessionCard
                  key={s.id}
                  session={s}
                  L={L}
                  calibScopeLabel={calibScopeLabel}
                  fmt={fmt}
                  fmtDate={fmtDate}
                  onOpen={(sid) => onOpenSession?.(box.cycleId, sid)}
                  appealCount={s.pendingAppealCount ?? 0}
                  manageLabel={s.status === 'draft' && !box.calibrationStarted ? L.cwSessionSelect : L.cwSessionManage}
                  onManage={onManageSession ? (sid) => onManageSession(box.cycleId, sid) : null}
                />
              ))}
            </div>
          )}
        </div>
        );
      })()}
    </section>
  );
}

/**
 * props
 *   state      'loading' | 'error' | 'ok'
 *   boxes      [{ cycleId, name, period, status: 'in_progress'|'scheduled'|'done', sessionCount, appealCount, expanded, sessions, calibrationStarted?, creatable? }]
 *   hr         인사 담당자 화면이면 true — 목록 제목만 다르다
 *   onOpenCycle(cycleId) · onRetry() · onCreate(cycleId) · onOpenSession(cycleId, sessionId) · onManageSession(cycleId, sessionId)
 *   labels     앱이 넘기는 문구(없으면 기본값)
 */
export default function CalibCycleBoxes({
  state = 'ok',
  boxes = [],
  hr = false,
  onOpenCycle,
  onRetry,
  onCreate,
  onOpenSession,
  onManageSession,
  labels,
}) {
  const L = { ...CALIB_DEFAULT_LABELS, ...CALIB_BOX_DEFAULT_LABELS, ...(labels || {}) };
  return (
    <div className="evs-cbx-list" data-testid="evs-cbx-list">
      <h2 className="evs-section-label evs-cbx-list-title">{hr ? L.boxListTitleHr : L.boxListTitle}</h2>
      {state === 'loading' ? (
        <div aria-busy="true" data-testid="evs-cbx-loading">
          <SkeletonList count={3} height={96} gap={12} />
        </div>
      ) : state === 'error' ? (
        <div className="evtcx-empty evs-cbx-error" role="alert" data-testid="evs-cbx-error">
          <p className="evtcx-empty-title">{L.boxLoadFailed}</p>
          <Button variant="secondary" size="sm" onClick={onRetry} data-testid="evs-cbx-retry">
            {L.boxRetry}
          </Button>
        </div>
      ) : boxes.length === 0 ? (
        <EmptyState
          className="evs-cw-empty evs-cwl-empty-page"
          data-testid="evs-cbx-empty"
          icon={<EmptyPaper className="evs-cwl-paper" baseUrl={''} />}
        >
          <p className="dp-empty__title evs-cw-empty-title">{L.boxEmptyTitle}</p>
          <p className="dp-empty__desc evs-cw-empty-sub">{L.boxEmptyDesc}</p>
        </EmptyState>
      ) : (
        boxes.map((b) => (
          <CycleBox
            key={b.cycleId}
            box={b}
            L={L}
            onOpenCycle={onOpenCycle}
            onCreate={hr ? onCreate : null}
            onOpenSession={onOpenSession}
            onManageSession={hr ? onManageSession : null}
          />
        ))
      )}
    </div>
  );
}
