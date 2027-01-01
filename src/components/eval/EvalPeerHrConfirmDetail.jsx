import { useState } from 'react';
import Button from '../shared/Button.jsx';
import EvalPeerConfirmNomineeRows from './EvalPeerConfirmNomineeRows.jsx';
import { REMOVED, isKept, fill } from './evalPeerConfirmModel.js';

/**
 * pivit-work PW-4482 — 진행 현황에서 확정할 리더가 없는 사람의 행을 펼친 안쪽. 리더 확정 화면과 같은 리뷰어 줄에
 * 확정 버튼을 아래에 둔다(행 머리의 버튼 자리는 펼치는 버튼이 쓴다). 누가 확정할 수 있는지는 호출부가 정한다.
 */
export default function EvalPeerHrConfirmDetail({
  group,
  candidates = [],
  labels: L,
  adoptableIds,
  onAdopt,
  onReject,
  onAddNominee,
  onRemoveNominee,
  onRestoreNominee,
  onConfirm,
  onRemind,
  confirming = false,
  /** 본인 지명이 바뀐 뒤 처음 보는 명단이다 — 확인하고 확정하라는 줄을 세운다. */
  changed = false,
  readOnly = false,
}) {
  const [adding, setAdding] = useState(false);
  const keptCount = group.nominees.filter(isKept).length;
  const submittedCount = group.nominees.filter((n) => n.status === 'completed').length;
  const taken = new Set([group.evaluatee.id, ...group.nominees.map((n) => n.evaluator.id)]);
  const sent = (group.requestState ?? 'sent') === 'sent';
  return (
    <div className="evmon-roster-detail" data-testid="evmon-roster-detail">
      <EvalPeerConfirmNomineeRows
        group={group}
        L={L}
        shown={group.confirmed ? group.nominees.filter((n) => !REMOVED.has(n.status)) : group.nominees}
        adoptableIds={adoptableIds}
        onAdopt={onAdopt}
        onReject={onReject}
        onRemoveNominee={onRemoveNominee}
        onRestoreNominee={onRestoreNominee}
        onRemind={onRemind}
        addable={candidates.filter((c) => !taken.has(c.id))}
        adding={adding}
        setAdding={setAdding}
        onAddNominee={onAddNominee}
        readOnly={readOnly}
      />
      {changed && !group.confirmed && (
        <p className="evp-changed-hint" role="alert" data-testid="evp-changed-hint">{L.nominationChangedConfirmHint}</p>
      )}
      <div className="evmon-roster-detail-foot">
        {group.confirmed ? (
          <span className="evts-role" data-testid="evmon-roster-detail-progress">
            {(sent
              ? [
                  fill(L.confirmedBadge, { count: keptCount }),
                  fill(L.submittedProgress, { done: submittedCount, total: keptCount }),
                  group.requestSentAtText && fill(L.requestSentAt, { time: group.requestSentAtText }),
                ]
              : [
                  fill(L.confirmedPending, { count: keptCount }),
                  group.requestState === 'not_sent' ? L.requestNotSentHint : L.requestPendingHint,
                ]
            ).filter(Boolean).join(' · ')}
          </span>
        ) : (
          <>
            <span className="evp-row-count">{fill(L.nominees, { count: keptCount })}</span>
            {!readOnly && (
              <Button
                variant="primary"
                size="sm"
                disabled={keptCount === 0}
                pending={confirming}
                onClick={() => onConfirm(group.evaluatee.id)}
                data-testid="evp-confirm"
              >
                {L.confirm}
              </Button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
