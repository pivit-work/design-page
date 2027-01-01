import Button from '../shared/Button.jsx';
import { MODE_KEY, REMOVED, canRemove } from './evalPeerConfirmModel.js';
import EvalPeerConfirmWho from './EvalPeerConfirmWho.jsx';
import EvalPeerConfirmSearch from './EvalPeerConfirmSearch.jsx';

/**
 * 한 피평가자의 리뷰어 줄들과 [+ 동료 리뷰어 직접 추가]. 리더의 확정 화면(EvalPeerConfirmPanelGroup)과
 * 인사 담당자의 진행 현황 행(EvalPeerHrConfirmDetail)이 같은 줄을 쓴다 (pivit-work PW-4482 에서 뗌).
 */
export default function EvalPeerConfirmNomineeRows({
  group,
  L,
  shown,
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
  return (
    <>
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
            <span className="evp-row-nominee-who">
              <EvalPeerConfirmWho name={n.evaluator.name || n.evaluator.id} job={n.evaluator.job} />
              {pending && n.requestReason && (
                <span className="evts-role is-wrap" data-testid="evp-request-reason">
                  {L.reasonLabel}: {n.requestReason}
                </span>
              )}
            </span>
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
              {!readOnly && !group.confirmed && canRemove(n) && (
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
    </>
  );
}
