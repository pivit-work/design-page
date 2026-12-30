import { useEffect, useRef, useState } from 'react';
import Button from './Button.jsx';
import Tooltip from './Tooltip.jsx';
import useDismissLayer from './useDismissLayer.js';
import { InfoGlyph } from './lineIcons.jsx';

/**
 * 어려운 말 옆 ⓘ — 뜻을 한두 문장으로 알려 준다 (PW-4387 · 공통 글 정책서 §1).
 *
 * 공용 말풍선(`Tooltip`)과 정보 아이콘을 그대로 쓴다. 다른 ⓘ 와 다른 점은 **누르면 열린다**는 것이다 —
 * 휴대폰에는 마우스를 올리는 일이 없다. 마우스를 올리거나 Tab 으로 멈춰도 열리고, 벗어나거나 Esc 를
 * 누르거나 바깥을 누르면 닫힌다. Esc 는 말풍선만 닫고, 뒤에 있는 창은 닫지 않는다.
 *
 * 한 화면에서 그 말이 처음 나오는 제목 · 칸 이름 · 열 머리 옆에 하나만 둔다.
 * 디자이너 원본에 «낱말 옆 ⓘ» 모양이 없어 평가 화면 ⓘ(`EvalHintTip`)의 크기를 따르고, 색은 읽을 수 있게 보조 글자색이다 (design-review).
 *
 * @param {string} text  말풍선 글. 비었으면 아무것도 그리지 않는다
 * @param {string} [label]  화면 읽기 이름 — 기본은 말풍선 글 그대로
 */
export default function WordTip({ text, label, testId }) {
  // auto: 마우스·키보드를 따른다 / open: 눌러서 열었다 / closed: Esc 로 닫았다(벗어날 때까지)
  const [mode, setMode] = useState('auto');
  const [near, setNear] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!near || mode !== 'auto') return undefined;
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      e.stopImmediatePropagation();
      setMode('closed');
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [near, mode]);

  useDismissLayer(() => setMode('auto'), ref, undefined, mode === 'open', () => setMode('closed'));

  if (!text) return null;

  const enter = () => setNear(true);
  const leave = () => {
    setNear(false);
    setMode('auto');
  };

  return (
    <span ref={ref} className="dp-word-tip">
      <Tooltip content={text} open={mode === 'auto' ? undefined : mode === 'open'}>
        <Button
          className="dp-word-tip__btn"
          aria-label={label || text}
          data-testid={testId}
          onMouseEnter={enter}
          onMouseLeave={leave}
          onFocus={enter}
          onBlur={leave}
          onClick={(e) => {
            e.stopPropagation();
            setMode((m) => (m === 'open' ? 'closed' : 'open'));
          }}
        >
          <InfoGlyph size={14} />
        </Button>
      </Tooltip>
    </span>
  );
}
