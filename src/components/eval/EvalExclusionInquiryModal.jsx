import { useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import TextArea from '../shared/TextArea.jsx';

/**
 * EvalExclusionInquiryModal — 평가 제외 화면의 «매니저에게 문의» · «HR에게 문의» 창.
 *
 * [2026-12-09 원본 design-agent screens/eval/excluded.html ?modal=inquiry-manager | inquiry-hr]
 * 입력 단계(설명 · 글칸 · 글자 수 · [취소][보내기]) → 보낸 뒤 단계(«…에게 전달되었습니다» 한 줄, 아래 줄 없음).
 * 새 모양을 짓지 않는다 — 껍데기는 공용 `ModalShell`, 글칸은 공용 `TextArea`.
 *
 * Props (전부 호출부가 넘긴다 — 데모 문구 기본값 없음):
 *   title, description   머리 문구
 *   placeholder          글칸 안내
 *   sentText             보낸 뒤 한 줄
 *   countLabel           글자 수 «{n} / {max}» — 비우면 줄을 그리지 않는다
 *   maxLength            글자 상한(기본 500)
 *   rows                 글칸 줄 수(기본 5)
 *   sent                 true 면 보낸 뒤 단계
 *   busy                 보내는 중
 *   submitLabel, cancelLabel, closeLabel
 *   onSubmit(text), onClose
 */
export default function EvalExclusionInquiryModal({
  title,
  description,
  placeholder,
  sentText,
  countLabel = '',
  maxLength = 500,
  rows = 5,
  sent = false,
  busy = false,
  submitLabel,
  cancelLabel,
  closeLabel,
  onSubmit,
  onClose,
  testId = 'evx-inquiry',
}) {
  const [text, setText] = useState('');
  return (
    <ModalShell
      title={title}
      description={sent ? undefined : description}
      titleId={`${testId}-title`}
      submitLabel={submitLabel}
      cancelLabel={cancelLabel}
      closeLabel={closeLabel}
      canSubmit={!busy && text.trim().length > 0}
      busy={busy}
      onSubmit={() => onSubmit?.(text.trim())}
      onClose={onClose}
      footer={sent ? null : undefined}
      // 공용 창의 고정 높이를 이 창에서만 풀어 글 양만큼만 차지한다(원본 excluded--inquiry-*)
      className={`evx-inquiry-modal${sent ? ' is-sent' : ''}`}
      testId={testId}
    >
      {sent ? (
        <p className="evx-inquiry-sent" role="status" data-testid={`${testId}-sent`}>
          {sentText}
        </p>
      ) : (
        <div className="evx-inquiry-field">
          <TextArea
            rows={rows}
            maxLength={maxLength}
            value={text}
            placeholder={placeholder}
            aria-label={placeholder || title}
            onChange={(e) => setText(e.target.value)}
            data-testid={`${testId}-text`}
          />
          {countLabel && (
            <span className="evx-inquiry-count">
              {countLabel.replace('{n}', String(text.length)).replace('{max}', String(maxLength))}
            </span>
          )}
        </div>
      )}
    </ModalShell>
  );
}
