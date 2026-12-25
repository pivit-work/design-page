import { useEffect, useId, useRef } from 'react';
import Button from '../shared/Button.jsx';
import Radio from '../shared/Radio.jsx';
import { CheckGlyph } from '../shared/lineIcons.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';

/**
 * Hey, PV 글자 크기(pivit-work PW-4257 · 기획 home.policy §2-2 · settings.policy §2 · 시연판 `.fzb` · `.fsl` · `.fss`).
 *
 * 고른 단계는 앱이 문서에 `data-heypv-text="lg|xl"` 로 달고, 키운 모양은 `heypv.css` 가 그 표시로 그린다.
 * 디자이너 원본이 없어 시연판을 따랐다 — design-review 대상.
 */
export const HEY_PV_TEXT_STEPS = ['md', 'lg', 'xl'];

const DEFAULT_LABELS = {
  title: '글자 크기',
  help: '누르면 바로 바뀝니다. ‘글자 크게 해 줘’라고 말씀하셔도 됩니다.',
  say: '‘글자 크게 해 줘’',
  close: '닫기',
  md: '보통',
  lg: '크게',
  xl: '아주 크게',
};

/** 맨 위 오른쪽 «가가» — 배율을 따르지 않는다 */
export function HeyPvTextSizeButton({ label = DEFAULT_LABELS.title, onClick }) {
  return (
    <Button variant="ghost" className="hpv-ic hpv-gaga" aria-label={label} data-testid="heypv-text-size-open" onClick={onClick}>
      <span aria-hidden="true">가<b>가</b></span>
    </Button>
  );
}

/** 세 단계 고르기 — 단계 이름을 그 크기의 글자로 보인다 */
export function HeyPvTextSizeOptions({ value = 'md', labels: labelsIn = {}, onPick = () => {} }) {
  const labels = { ...DEFAULT_LABELS, ...labelsIn };
  const name = useId();
  return (
    <div role="radiogroup" aria-label={labels.title} className="hpv-sizes">
      {HEY_PV_TEXT_STEPS.map((s) => (
        <Radio key={s} className="hpv-size" name={name} value={s} checked={value === s} onChange={() => onPick(s)}>
          <b data-step={s}>{labels[s]}</b>
          <i aria-hidden="true"><CheckGlyph size={14} strokeWidth={2.4} /></i>
        </Radio>
      ))}
    </div>
  );
}

export default function HeyPvTextSizeSheet({ value, labels: labelsIn = {}, onPick, onClose = () => {} }) {
  const labels = { ...DEFAULT_LABELS, ...labelsIn };
  const overRef = useRef(null);
  // Esc 만 받는다 — 바깥 누름은 막의 click 으로(누르는 순간 닫으면 뒤 화면 버튼이 눌린다)
  useDismissLayer(onClose, overRef);
  useEffect(() => {
    const before = document.activeElement;
    overRef.current?.querySelector('input:checked')?.focus({ preventScroll: true });
    return () => before?.focus?.({ preventScroll: true });
  }, []);
  return (
    <div
      ref={overRef}
      data-testid="heypv-text-size"
      role="dialog"
      aria-modal="true"
      aria-label={labels.title}
      className="hpv-over is-top"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="hpv-sheet">
        <h2>{labels.title}</h2>
        <p className="hpv-sheet-text">{labels.help}</p>
        <HeyPvTextSizeOptions value={value} labels={labels} onPick={onPick} />
        <div className="hpv-stack">
          <Button variant="primary" onClick={onClose}>{labels.close}</Button>
        </div>
      </div>
    </div>
  );
}
