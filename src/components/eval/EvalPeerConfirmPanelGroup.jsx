import Button from '../shared/Button.jsx';
import { ChevronRightIcon, ChevronDownIcon, CheckCircleIcon, AlertIcon } from './evalIcons.jsx';
import { MODE_KEY, REMOVED, isKept, fill } from './evalPeerConfirmModel.js';
import EvalPeerConfirmWho from './EvalPeerConfirmWho.jsx';
import EvalPeerConfirmSearch from './EvalPeerConfirmSearch.jsx';

/**
 * `layout="panel"` 의 피평가자 한 덩어리 — 머리 줄(펼침 · 사람 · 확정 대상 · 확정 버튼) + 펼치면 리뷰어 줄.
 * 판정(확정 대상 수 · 제출 진척 · 요청 상태)은 `PeerGroupCard` 가 셈한 값을 받는다. 시안 screens/eval/peer-confirm.html.
 * (2026-12-09 EvalCyclePeerConfirmCanvas 에서 파일당 부품 하나로 뗌)
 */
export default function EvalPeerConfirmPanelGroup({
  group,
  L,
  expanded,
  onToggle,
  shown,
  keptCount,
  submittedCount,
  requestState,
  allSubmitted,
  pendingCount,
  changed,
  confirm,
  confirmHint,
  primaryConfirm,
  adoptableIds,
  onAdopt,
  onReject,
  onRemoveNominee,
  onRestoreNominee,
  onRemind,
  addable,
  adding,
  setAdding,
  onAddNominee,
  readOnly = false,
}) {
  const name = group.evaluatee.name || group.evaluatee.id;
  return (
    <section className={`evp-group${expanded ? ' is-open' : ''}`} data-testid="evp-group">
      <div className="evp-group-head evp-row-head" onClick={() => onToggle(!expanded)}>
        <button
          type="button"
          className="evp-row-toggle"
          aria-expanded={expanded}
          aria-label={name}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(!expanded);
          }}
          data-testid="evp-toggle"
        >
          {expanded ? <ChevronDownIcon size={16} /> : <ChevronRightIcon size={16} />}
        </button>
        <span className="evp-row-who">
          <EvalPeerConfirmWho name={name} job={group.evaluatee.job} />
          {/* 시안은 머리 줄에 «자발적 리뷰 N건 검토 대기» 를 두지 않는다 — 신청은 펼친 줄 안 «리뷰 의사 있음 · 채택 · 제외» 로만.
              (`pendingCount` 는 받기만 하고 그리지 않는다 · 2026-12-09) */}
          {changed && (
            <span className="evts-status evts-status--warning" data-testid="evp-changed">
              {L.nominationChanged}
            </span>
          )}
        </span>
        <span className="evp-row-state">
          {group.confirmed ? (
            <>
              <span className="evp-done evts-status evts-status--success" data-testid="evp-confirmed">
                <CheckCircleIcon size={16} />
                {requestState === 'sent'
                  ? fill(L.confirmedBadge, { count: keptCount })
                  : fill(L.confirmedPending, { count: keptCount })}
              </span>
              <span className="evts-role">
                {requestState === 'sent' ? (
                  <>
                    {allSubmitted && (
                      <span className="evts-status evts-status--success is-xs" data-testid="evp-all-submitted">
                        {L.allSubmitted}{' '}
                      </span>
                    )}
                    {fill(L.submittedProgress, { done: submittedCount, total: keptCount })}
                    {group.requestSentAtText && <> · {fill(L.requestSentAt, { time: group.requestSentAtText })}</>}
                  </>
                ) : requestState === 'not_sent' ? (
                  L.requestNotSentHint
                ) : (
                  L.requestPendingHint
                )}
              </span>
            </>
          ) : (
            <>
              <span className="evp-row-count">{fill(L.nominees, { count: keptCount })}</span>
              {!readOnly && (
                <Button
                  variant={primaryConfirm ? 'primary' : 'secondary'}
                  size="sm"
                  disabled={keptCount === 0}
                  onClick={confirm}
                  data-testid="evp-confirm"
                >
                  {L.confirm}
                </Button>
              )}
            </>
          )}
        </span>
      </div>

      {expanded && (
        <div className="evp-row-detail">
          {(confirmHint || changed) && !group.confirmed && (
            <p className="evp-row-notice" role={confirmHint ? 'alert' : undefined} data-testid="evp-changed-hint">
              <AlertIcon size={20} />
              {L.nominationChangedConfirmHint}
            </p>
          )}
          {group.nominees.length === 0 && !group.confirmed && (
            <p className="evts-role" data-testid="evp-no-nominees">{L.noNominees}</p>
          )}
          {shown.map((n) => {
            const removed = REMOVED.has(n.status);
            const pending = n.status === 'pending_leader_review';
            const notRequested = n.requestState === 'pending' || n.requestState === 'not_sent';
            // 확정 뒤에만 동료별 진행을 보인다(§6.4.1). 확정 전 줄은 출처와 손잡이만(시안).
            const status = group.confirmed && !pending
              ? notRequested
                ? { text: n.requestState === 'pending' ? L.statusNotRequested : L.statusNotSent, tone: 'neutral' }
                : n.status === 'completed'
                  ? { text: L.statusCompleted, tone: 'success' }
                  : n.drafting
                    ? { text: L.statusDrafting, tone: 'progress' }
                    : { text: L.statusNotSubmitted, tone: 'neutral' }
              : null;
            return (
              <div
                className={`evp-row-nominee${removed ? ' is-removed' : ''}`}
                key={n.id}
                data-testid="evp-nominee"
              >
                <EvalPeerConfirmWho name={n.evaluator.name || n.evaluator.id} job={n.evaluator.job} />
                <span className="evp-row-src" title={n.evidenceText}>
                  {L[MODE_KEY[n.assignMode]] ?? n.assignMode}
                </span>
                <span className="evp-row-actions">
                  {status && <span className={`evts-status evts-status--${status.tone}`}>{status.text}</span>}
                  {pending && adoptableIds?.has(n.id) && (
                    <>
                      {L.pendingIntent && <span className="evts-role">{L.pendingIntent}</span>}
                      <Button variant="secondary" size="sm" onClick={() => onAdopt?.(n.id)} data-testid="evp-row-adopt">
                        {L.adopt}
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => onReject?.(n.id)} data-testid="evp-row-reject">
                        {L.reject}
                      </Button>
                    </>
                  )}
                  {!readOnly && !group.confirmed && isKept(n) && (
                    <Button variant="ghost" size="sm" onClick={() => onRemoveNominee(n.id)} data-testid="evp-remove">
                      {L.remove}
                    </Button>
                  )}
                  {group.confirmed && onRemind && !pending && !notRequested && n.status !== 'completed' && (n.reminded || n.remindable) && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={!!n.reminded}
                      title={n.reminded ? L.remindSentHint : undefined}
                      onClick={() => onRemind(n.id)}
                      data-testid="evp-remind"
                    >
                      {n.reminded ? L.remindSent : L.remind}
                    </Button>
                  )}
                  {!group.confirmed && n.status === 'leader_rejected' && onRestoreNominee && (
                    <Button variant="ghost" size="sm" onClick={() => onRestoreNominee(n.id)} data-testid="evp-restore">
                      {L.restore}
                    </Button>
                  )}
                </span>
              </div>
            );
          })}
          {!readOnly && !group.confirmed && addable.length > 0 && (
            <div className="evp-row-add">
              {adding ? (
                <EvalPeerConfirmSearch addable={addable} L={L} onPick={(id) => onAddNominee(group.evaluatee.id, id)} />
              ) : (
                <button type="button" className="evpa-add-open" onClick={() => setAdding(true)} data-testid="evp-add-open">
                  {L.addPlaceholder}
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
