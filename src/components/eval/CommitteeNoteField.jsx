import { useState } from 'react';
import { isEnterKey } from '../shared/enterKey.js';

/**
 * 위원회 의견 한 줄 — 캘리브레이션 표 «승진 마킹» 칸의 가/부 아래 (pivit-work PW-1749 · spec-calibration §9.4.6).
 * 칸을 벗어나면 저장한다. 저장이 실패하면(`onSave` 가 거절되면) 저장 전 값으로 되돌린다 — 알림은 호출부 몫이다.
 *
 * @param {string|null} props.value     저장된 의견
 * @param {string}      props.label     칸 이름이자 빈 칸 글 («위원회 의견 (선택)»)
 * @param {number}      [props.maxLength]
 * @param {(note: string) => Promise<unknown>|void} props.onSave
 */
export default function CommitteeNoteField({ value, label, maxLength, onSave }) {
  const saved = value ?? '';
  const [draft, setDraft] = useState(saved);
  const [shown, setShown] = useState(saved);
  if (shown !== saved) {
    setShown(saved);
    if (draft === shown) setDraft(saved);
  }
  const save = () => {
    const next = draft.trim();
    if (next === saved) {
      setDraft(saved);
      return;
    }
    setDraft(next);
    Promise.resolve(onSave(next)).catch(() => setDraft((cur) => (cur === next ? saved : cur)));
  };
  return (
    <input
      type="text"
      className="evs-cw-create-input evs-cw-promo-note"
      value={draft}
      maxLength={maxLength}
      placeholder={label}
      aria-label={label}
      title={draft || undefined}
      onChange={(e) => setDraft(e.target.value)}
      onBlur={save}
      onKeyDown={(e) => {
        if (isEnterKey(e)) e.currentTarget.blur();
      }}
      data-testid="evs-cw-promo-note"
    />
  );
}
