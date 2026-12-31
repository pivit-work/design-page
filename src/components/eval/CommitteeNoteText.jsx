import { useLayoutEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';

/**
 * 읽기만 하는 위원회 의견 — 캘리브레이션 표 «승진 마킹» 칸의 가/부 아래 (pivit-work PW-1749 · spec-calibration §9.4.6).
 * 세 줄까지만 보이고, 넘치면 [펼치기]로 전문을 본다 — 긴 의견 하나가 표 한 줄을 늘리지 않게 한다.
 *
 * @param {string} props.text
 * @param {string} props.expandLabel
 * @param {string} props.collapseLabel
 */
export default function CommitteeNoteText({ text, expandLabel, collapseLabel }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [long, setLong] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (el && !open) setLong(el.scrollHeight > el.clientHeight + 1);
  }, [text, open]);
  return (
    <>
      <span
        ref={ref}
        className={`evs-cw-promo-note-text${open ? '' : ' evlr-clamp'}`}
        data-testid="evs-cw-promo-note-text"
      >
        {text}
      </span>
      {long && (
        <Button
          variant="ghost"
          size="sm"
          className="evtl-plain"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          data-testid="evs-cw-promo-note-toggle"
        >
          {open ? collapseLabel : expandLabel}
        </Button>
      )}
    </>
  );
}
