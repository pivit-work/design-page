import { revealIfHidden } from '../shared/scrollToFocus.js';
import { useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import TextArea from '../shared/TextArea.jsx';
import { AlertIcon } from './evalIcons.jsx';
import useLeaderCommentPolish from './useLeaderCommentPolish.js';
import { LeaderCommentPolishUsed, LeaderCommentPolishResult } from './LeaderCommentPolish.jsx';
import { appFailureText } from '../shared/notifiedFailure.js';

/**
 * EvalTeamReportApproveModal — 리포트 승인 창(최종 코멘트 한 편을 확정한다).
 * 원본 design-agent `team-report-review.html` `?modal=approve` · PLAN §3-C `team-report-review--approve.html`
 * (leader.policy §8.4 · §8.5 · §5.6-A · spec §4.5.5 R-11·R-14).
 *
 * 칸은 리더 코멘트(`row.commentStart?.text ?? row.leaderComment`)로 시작한다. 등급이 조정된 사람은 칸 아래에
 * 주의 한 줄(막지 않는다). 한도를 넘으면 [승인]이 꺼진다.
 */
export default function EvalTeamReportApproveModal({ row, L, commentMax = 500, onPolishComment, onApprove, onClose }) {
  const [comment, setComment] = useState(row.commentStart?.text ?? row.leaderComment ?? '');
  const [polished, setPolished] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const polish = useLeaderCommentPolish({
    comment,
    onPolish: (text) => onPolishComment?.(row.memberId, text),
  });
  const over = comment.length > commentMax;
  const testId = `etr-comment-${row.memberId}`;

  const submit = async () => {
    setBusy(true);
    setError('');
    try {
      await onApprove?.(row.memberId, comment.trim() || null);
      onClose?.();
    } catch (e) {
      setError(appFailureText(e, L.approveError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={L.approveModalTitle}
      description={L.approveModalDesc.replace('{name}', row.name)}
      titleId="etr-approve-title"
      className="evc-fit-shell"
      submitLabel={L.approve}
      cancelLabel={L.approveCancel}
      closeLabel={L.approveClose}
      canSubmit={!over && !busy}
      busy={busy}
      submitSpinner
      onOverlayClick={null}
      onClose={onClose}
      onSubmit={submit}
      testId="etr-approve-modal"
    >
      <div className="etr-approve-field">
        <div className="etr-approve-head">
          <label className="etr-approve-label" htmlFor={testId}>
            {L.approveCommentLabel}
          </label>
          {polished && <LeaderCommentPolishUsed L={L} testId={testId} />}
          <span className={`etr-approve-count${over ? ' is-over' : ''}`}>
            {L.approveCommentCount.replace('{count}', String(comment.length)).replace('{max}', String(commentMax))}
          </span>
        </div>
        <TextArea
          id={testId}
          rows={4}
          value={comment}
          placeholder={L.approveCommentPh}
          className={`ono-my-textarea etr-approve-textarea${polished ? ' is-ai-confirmed' : ''}`}
          onChange={(e) => {
            setComment(e.target.value);
            setPolished(false);
          }}
        />
        {over && (
          <p className="evl-lc-over" role="alert">
            {L.approveCommentOver.replace('{max}', String(commentMax))}
          </p>
        )}
        {onPolishComment && (
          <div className="etr-polish">
            {/* 시안(team-report-review.html ?modal=approve)은 회색 작은 버튼 — 하향 리뷰의 보라 AI 버튼이 아니다 */}
            <button
              type="button"
              className="etr-polish-btn"
              disabled={polish.empty || polish.disabled || polish.loading}
              aria-busy={polish.loading || undefined}
              title={polish.empty ? L.polishEmptyHint : undefined}
              onClick={() => void polish.run()}
              data-testid={`${testId}-polish`}
            >
              {polish.loading ? L.polishBusy : L.polishButton}
            </button>
            <p className="etr-polish-hint">{L.polishHint}</p>
          </div>
        )}
        {onPolishComment && (
          <LeaderCommentPolishResult
            polish={polish}
            onUse={(text) => {
              setComment(text);
              setPolished(true);
            }}
            stacked
            L={L}
            testId={testId}
          />
        )}
        {row.gradeAdjusted && (
          <div className="etr-notice is-warning etr-approve-warn">
            <AlertIcon size={20} />
            <div className="etr-notice-text">
              <p className="etr-notice-body">{L.approveGradeAdjustedWarn}</p>
            </div>
          </div>
        )}
        {error && (
          <p ref={revealIfHidden} className="evl-lcp-line is-error" role="alert">
            <AlertIcon size={16} />
            <span className="evl-lcp-line-text">{error}</span>
          </p>
        )}
      </div>
    </ModalShell>
  );
}
