import Button from '../shared/Button.jsx';
import { ChevronRightIcon, ChevronDownIcon, CheckCircleIcon, AlertIcon } from './evalIcons.jsx';
import { fill } from './evalPeerConfirmModel.js';
import EvalPeerConfirmWho from './EvalPeerConfirmWho.jsx';
import EvalPeerConfirmNomineeRows from './EvalPeerConfirmNomineeRows.jsx';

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
          <EvalPeerConfirmNomineeRows
            group={group}
            L={L}
            shown={shown}
            adoptableIds={adoptableIds}
            onAdopt={onAdopt}
            onReject={onReject}
            onRemoveNominee={onRemoveNominee}
            onRestoreNominee={onRestoreNominee}
            onRemind={onRemind}
            addable={addable}
            adding={adding}
            setAdding={setAdding}
            onAddNominee={onAddNominee}
            readOnly={readOnly}
          />
        </div>
      )}
    </section>
  );
}
