import { useEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';

/**
 * 「○○ 단계로 넘길까요?」 확인 창 — 맨 아래에 «누구 몇 명에게 알림이 가는지» 한 줄을 적는다
 * (pivit-work PW-4416 · HR 정책 §4.1). 세는 중이거나 못 셌으면 넘기기만 잠그고 취소는 된다.
 *
 * `loadRecipients` — `() => Promise<string | null>`. 다 만든 문장을 준다. null 이면 시작 알림이 없는 단계라 줄이 없다.
 * 안 넘기면 줄도 잠금도 없는 종전 창이다.
 */
export default function AdvanceConfirmModal({
  title,
  body,
  confirmLabel,
  labels: L,
  loadRecipients,
  onConfirm,
  onCancel,
}) {
  const asks = typeof loadRecipients === 'function';
  const [attempt, setAttempt] = useState(0);
  const [answer, setAnswer] = useState(null);
  /* 그릴 때마다 새 함수가 와도 다시 세지 않는다 — 창을 열 때와 [다시 시도]에만 센다. */
  const load = useRef(loadRecipients);
  useEffect(() => {
    if (!asks) return undefined;
    let alive = true;
    Promise.resolve()
      .then(() => load.current())
      .then((text) => alive && setAnswer({ attempt, text: text ?? null }))
      .catch(() => alive && setAnswer({ attempt, failed: true }));
    return () => {
      alive = false;
    };
  }, [asks, attempt]);
  const current = answer?.attempt === attempt ? answer : null;
  const ready = !asks || (!!current && !current.failed);

  return (
    <ConfirmModal
      title={title}
      body={
        <>
          {body}
          {asks && (!ready || current.text) && (
            <div role="status" data-testid="evc-advance-recipients">
              {ready ? (
                current.text
              ) : current?.failed ? (
                <>
                  {L.confirmAdvanceRecipientsFailed}{' '}
                  <Button
                    className="evc-link-btn evc-retry-link"
                    onClick={() => setAttempt((n) => n + 1)}
                    data-testid="evc-advance-recipients-retry"
                  >
                    {L.confirmAdvanceRecipientsRetry}
                  </Button>
                </>
              ) : (
                L.confirmAdvanceRecipientsLoading
              )}
            </div>
          )}
        </>
      }
      confirmLabel={confirmLabel}
      cancelLabel={L.cancel}
      confirmDisabled={!ready}
      onConfirm={onConfirm}
      onCancel={onCancel}
    />
  );
}
