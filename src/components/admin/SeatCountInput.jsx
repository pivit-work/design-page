import { useState } from 'react';
import { isEnterKey } from '../shared/enterKey.js';

/**
 * 좌석 수 직접 입력 칸 — 요금제 · 결제하기 화면 좌석 스테퍼가 함께 쓴다 (pivit-work PW-3731).
 * 치는 동안에는 글자를 그대로 둔다. 범위 안의 수는 바로 알리고, 범위 밖(«130» 을 치는 중의 «1» · 빈칸)은
 * 칸을 떠나거나 Enter 를 누를 때 알려 부모가 하한 · 상한으로 맞춘다 — 글자마다 맞추면 «130» 이 999 가 된다.
 * max 를 안 넘기면 위로는 막지 않는다(PW-3632 · 좌석 수 상한 없음).
 */
export default function SeatCountInput({ value, min, max, onCommit, ...rest }) {
  const [draft, setDraft] = useState(null);
  const commit = () => {
    if (draft == null) return;
    setDraft(null);
    onCommit(parseInt(draft, 10));
  };
  return (
    <input
      {...rest}
      type="number" min={min} max={max} value={draft ?? value}
      onChange={(e) => {
        const n = parseInt(e.target.value, 10);
        if (n >= min && (max == null || n <= max)) {
          setDraft(null);
          onCommit(n);
        } else {
          setDraft(e.target.value);
        }
      }}
      onBlur={commit}
      onKeyDown={(e) => { if (isEnterKey(e)) commit(); }} />
  );
}
