import ConfirmModal from '../shared/ConfirmModal.jsx';
import Stack from '../shared/Stack.jsx';
import { FieldError } from '../shared/FormField.jsx';
import { ArrowRightIcon } from './evalIcons.jsx';

/**
 * 하향 리뷰 › 구성원 이의 결정 보내기 확인 창 (2026-12-09 시안 `downward-review.html` data-modal="objection-confirm" ·
 * PLAN §3-C `downward-review--objection-confirm`).
 *
 * 공용 `ConfirmModal` 에 요약 상자(결과 · 받는 사람)를 끼운다. 상태 셋:
 *   state 'default'          위 그대로
 *   state 'error'            창 안에 «결정을 보내지 못했습니다…» · [보내기] 다시 켜짐
 *   state 'already-decided'  창 안에 «이미 결정된 이의입니다» · [보내기] 잠김
 *
 * Props
 *   result         'accepted' | 'rejected'
 *   gradeChange    { from, to } | null — 수용이고 등급을 바꾸면 «결과: 수용 · 충족 → 탁월»
 *   shareCount     공유 대상 수
 *   state          위 셋
 *   busy
 *   labels         아래 DEFAULT_LABELS 덮기
 *   onConfirm · onCancel
 */
const DEFAULT_LABELS = {
  title: '결정을 보낼까요?',
  body: '보낸 뒤에는 고칠 수 없습니다.',
  result: '결과: {result}',
  accepted: '수용',
  rejected: '거부',
  recipients: '받는 사람: 구성원 본인(답변) · 인사 담당자(결정과 변경 기록) · 공유 대상 {n}명(결정 사유)',
  failed: '결정을 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요',
  alreadyDecided: '이미 결정된 이의입니다',
  send: '보내기',
  cancel: '취소',
};

const fill = (s, vars) =>
  Object.entries(vars).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v ?? ''), String(s ?? ''));

export default function EvalLeaderObjectionConfirmModal({
  result = 'accepted',
  gradeChange = null,
  shareCount = 0,
  state = 'default',
  busy = false,
  labels,
  onConfirm,
  onCancel,
}) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const resultText = (
    <>
      {fill(L.result, { result: result === 'accepted' ? L.accepted : L.rejected })}
      {gradeChange ? <>{' · '}{gradeChange.from} <span className="ev-flow-arrow" aria-hidden="true"><ArrowRightIcon size={12} /></span> {gradeChange.to}</> : null}
    </>
  );
  return (
    <ConfirmModal
      title={L.title}
      body={
        <Stack gap="md">
          <span>{L.body}</span>
          <div className="evlr-confirm-box" data-testid="evl-objection-confirm-summary">
            <p className="evlr-confirm-box-title">{resultText}</p>
            <p className="evlr-confirm-box-text">{fill(L.recipients, { n: shareCount })}</p>
          </div>
          {state === 'error' ? (
            <FieldError data-testid="evl-objection-confirm-error">{L.failed}</FieldError>
          ) : state === 'already-decided' ? (
            <FieldError data-testid="evl-objection-confirm-already">{L.alreadyDecided}</FieldError>
          ) : null}
        </Stack>
      }
      confirmLabel={L.send}
      cancelLabel={L.cancel}
      busy={busy}
      confirmDisabled={state === 'already-decided'}
      onConfirm={onConfirm}
      onCancel={onCancel}
      testId="evl-objection-confirm"
    />
  );
}
