import Button from '../shared/Button.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';

/**
 * 캘리브레이션 세션 카드 한 장 — 사이클 안 세션 목록(EvalCycleSummaryCanvas)과
 * 인사 담당자 첫 화면의 펼친 사이클 박스(CalibCycleBoxes)가 같은 카드를 쓴다(pivit-work PW-3750 · PW-3743).
 * 모양은 그 전까지 EvalCycleSummaryCanvas 세션 목록 안에 있던 그대로다(`.evs-cw-landing` 아래에서 그린다).
 *
 * - `appealCount` — 보는 사람에게 보이는 대기 어필 건수. 0 이면 배지를 그리지 않는다(spec-calibration §3.2 «어필 건수»).
 * - `manageLabel` — 인사 담당자 · 세션 «예정»이면 «위원 선정/수정», 그 밖엔 «위원 관리»(§3.2 PW-3743 «카드의 버튼»).
 */
export default function CalibSessionCard({
  session: s,
  L,
  calibScopeLabel,
  fmt,
  fmtDate,
  onOpen,
  onManage,
  manageLabel,
  appealCount = 0,
}) {
  const statusLabel =
    s.status === 'closed'
      ? L.cwStatusClosed
      : s.status === 'in_progress'
        ? L.cwStatusInProgress
        : L.cwStatusDraft;
  // PW-2684 — 공용 뜻→색 표: 완료 = 성공(초록) · 진행 중 = 정보(파랑) · 예정 = 중립(회색).
  // 위원회를 연 제목 줄 딱지(evs-cw-state)와 같은 뜻·색이다.
  const tone =
    s.status === 'closed'
      ? 'success'
      : s.status === 'in_progress'
        ? 'info'
        : 'neutral';
  const closed = s.status === 'closed';
  return (
    /* PW-1927 — 「열기」와 「위원 관리」를 한 상자 안에 둔다. 상자는 바깥 div 가 그리고,
       줄을 눌러 여는 버튼과 위원 관리 버튼은 그 안의 형제라 클릭이 섞이지 않는다. */
    <div className="evs-cw-session-wrap" data-testid="evs-cw-session-box" data-session-id={s.id}>
      <Button
        type="button"
        className={`evs-cw-session${closed ? ' is-closed' : ''}`}
        onClick={() => onOpen?.(s.id)}
        data-testid="evs-cw-session"
      >
        <div className="evs-cw-session-main">
          <div className="evs-cw-session-name">
            <span className="evs-cwl-name-text">{s.name}</span>
            {s.myRole === 'chair' ? (
              <span className="evs-cw-myrole tone-chair">{L.cwRoleChair}</span>
            ) : s.myRole === 'member' ? (
              <span className="evs-cw-myrole tone-member">{L.cwRoleMember}</span>
            ) : s.myRole == null ? (
              <span className="evs-cw-myrole tone-hr">{L.cwRoleHrView}</span>
            ) : null}
          </div>
          <div className="evs-cw-session-meta">
            <span data-testid="evs-cw-session-scope">{calibScopeLabel(s.scope, L)}</span>
            {/* PW-3479 — 개최일이 비면 공란이라, 그 앞 구분점도 함께 뺀다(«QA · · 대상자» 겹침 방지). */}
            {(s.scheduledAt || L.cwScheduledUnset) && ' · '}
            <span data-testid="evs-cw-session-date">
              {s.scheduledAt ? fmtDate(s.scheduledAt) : L.cwScheduledUnset}
            </span>
            {' · '}
            {fmt(L.cwSessionMeta, {
              members: s.memberCount,
              committee: s.committeeCount,
            })}
          </div>
        </div>
        {/* PW-3750 · PW-3741 — 세션별 대기 어필 건수. 표의 «어필 중»과 같은 배지 */}
        {appealCount > 0 && (
          <StatusBadge tone="warning" className="evs-cw-appeal-badge" data-testid="evs-cw-session-appeals">
            {fmt(L.cwSessionAppealCount, { n: appealCount })}
          </StatusBadge>
        )}
        <StatusBadge tone={tone} className="evs-cw-badge" data-testid="evs-cw-session-status">{statusLabel}</StatusBadge>
        {/* 줄 전체가 여는 버튼이라 «열기»는 버튼 안의 글자다 — 모양만 공용 회색 버튼(dp-btn ghost sm). */}
        <span className="evs-cw-open dp-btn dp-btn--ghost dp-btn--sm">{L.cwOpen}</span>
      </Button>
      {/* §10.G.2-D — 줄을 눌러 여는 것과 따로, 그 세션의 위원 관리 창만 연다. */}
      {onManage && (
        <Button
          variant="secondary"
          size="sm"
          className="evs-cw-session-manage"
          onClick={() => onManage(s.id)}
          data-testid="evs-cw-session-manage"
        >
          {manageLabel ?? L.cwSessionManage}
        </Button>
      )}
    </div>
  );
}
