import { useEffect, useRef, useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import Radio from '../shared/Radio.jsx';
import Button from '../shared/Button.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import { appFailureText } from '../shared/notifiedFailure.js';
import { revealIfHidden } from '../shared/scrollToFocus.js';

/**
 * 캘리브레이션 «어필 결정» 회사 설정 창 (pivit-work PW-3877 후속 · summary.policy §10.G.14 · 기획 화면
 * screen-eval-calibration-appeal-decider.html). 위원장이 퇴사했는데 퇴사일이 비었을 때 매니저 어필을 다루는 법을 고른다.
 *
 * 틀은 옆 «레벨 조정» 설정 창(PW-3935)과 같다 — ModalShell · 표시 항목 창의 선택 줄(.evs-cw-display-row) ·
 * 고정 항목 줄의 «이름 + 설명» 두 줄(.evs-cw-display-text) · 창 머리 딱지는 위원회 관리 창의 머리 배지(StatusBadge).
 *
 * props
 *   L        문구(앱이 넘김): cwAppealDeciderTitle · cwAppealDeciderBadge · cwAppealDeciderDesc · cwAppealDeciderModes{record,after,wait}
 *            · cwAppealDeciderModeHints{…} · cwAppealDeciderDefault · cwAppealDeciderNote · cwAppealDeciderLoadFailed · cwAppealDeciderRetry
 *            · cwAppealDeciderSave · cwAppealDeciderCancel · cwAppealDeciderSaveFailed · cwClose
 *   onLoad() → Promise<'record'|'after'|'wait'>  창을 열 때 지금 값을 읽는다. 실패하면 «불러오지 못했습니다» + 다시 시도
 *   onSave(mode) → Promise<boolean>              true 면 닫는다(토스트는 앱 몫). false · 실패면 창 그대로 저장 실패 글
 *   onClose()
 */
const APPEAL_DECIDER_MODES = ['record', 'after', 'wait'];
const BADGE_STYLE = { lineHeight: 1.5, alignSelf: 'center' };

export default function CalibAppealDeciderModal({ L, onLoad, onSave, onClose }) {
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const savingRef = useRef(false);

  useEffect(() => {
    let alive = true;
    Promise.resolve()
      .then(() => onLoad())
      .then((mode) => {
        if (alive) setSaved(APPEAL_DECIDER_MODES.includes(mode) ? mode : 'record');
      })
      .catch(() => {
        if (alive) setLoadFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [onLoad, attempt]);

  const loading = saved == null && !loadFailed;
  const mode = draft ?? saved;
  const canSave = !loading && !loadFailed && !saving && mode != null;

  const save = async () => {
    if (savingRef.current || !canSave) return;
    savingRef.current = true;
    setSaving(true);
    setError('');
    let ok = false;
    try {
      ok = (await onSave(mode)) === true;
      if (!ok) setError(L.cwAppealDeciderSaveFailed);
    } catch (e) {
      setError(appFailureText(e, L.cwAppealDeciderSaveFailed));
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
    if (ok) onClose();
  };

  return (
    <ModalShell
      title={L.cwAppealDeciderTitle}
      titleAside={
        <StatusBadge className="evc-status-badge tone-info" style={BADGE_STYLE} data-testid="evs-cw-appeal-decider-badge">
          {L.cwAppealDeciderBadge}
        </StatusBadge>
      }
      description={L.cwAppealDeciderDesc}
      titleId="evs-cw-appeal-decider-title"
      closeLabel={L.cwClose}
      onClose={onClose}
      busy={saving}
      zIndex={1000}
      className="evc-shell"
      overlayTestId="evs-cw-appeal-decider-modal"
      footer={
        <>
          <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={onClose} disabled={saving}>
            {L.cwAppealDeciderCancel}
          </Button>
          <Button
            className="tl-group-modal-btn tl-group-modal-btn-primary"
            data-testid="evs-cw-appeal-decider-save"
            disabled={!canSave}
            aria-busy={saving || undefined}
            onClick={save}
          >
            {L.cwAppealDeciderSave}
          </Button>
        </>
      }
    >
      <div className="evc-shell-body">
        {loading ? (
          <div aria-busy="true" data-testid="evs-cw-appeal-decider-loading">
            <SkeletonList count={3} height={56} />
          </div>
        ) : loadFailed ? (
          <div className="evs-cw-lvadj-pop-error" role="alert" data-testid="evs-cw-appeal-decider-load-failed">
            <span className="evs-cw-lvadj-pop-error-text">{L.cwAppealDeciderLoadFailed}</span>
            <Button variant="secondary" size="sm" onClick={() => {
                setLoadFailed(false);
                setSaved(null);
                setAttempt((n) => n + 1);
              }} data-testid="evs-cw-appeal-decider-retry">
              {L.cwAppealDeciderRetry}
            </Button>
          </div>
        ) : (
          <div className="evs-cw-display-list" role="radiogroup" aria-labelledby="evs-cw-appeal-decider-title">
            {APPEAL_DECIDER_MODES.map((m) => (
              <Radio
                key={m}
                name="evs-cw-appeal-decider-mode"
                value={m}
                checked={mode === m}
                disabled={saving}
                onChange={() => setDraft(m)}
                className={`evs-cw-display-row${mode === m ? ' is-on' : ''}`}
                data-testid={`evs-cw-appeal-decider-mode-${m}`}
                label={
                  <span className="evs-cw-display-text">
                    <span className="evs-cw-display-label">
                      {L.cwAppealDeciderModes?.[m] ?? ''}
                      {m === 'record' && L.cwAppealDeciderDefault ? ` ${L.cwAppealDeciderDefault}` : ''}
                    </span>
                    <span className="evs-cw-display-note">{L.cwAppealDeciderModeHints?.[m] ?? ''}</span>
                  </span>
                }
              />
            ))}
          </div>
        )}
        <div className="evs-cw-display-note">{L.cwAppealDeciderNote}</div>
        {error && (
          <div ref={revealIfHidden} className="evs-cw-create-hint evs-cw-comp-access-error" role="alert" data-testid="evs-cw-appeal-decider-error">
            {error}
          </div>
        )}
      </div>
    </ModalShell>
  );
}
