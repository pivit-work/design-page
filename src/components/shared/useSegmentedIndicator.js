import { useEffect, useLayoutEffect, useRef, useState } from 'react';

// Segmented control sliding indicator.
// 활성 세그먼트의 offset/size 를 측정해 indicator 박스를 절대 배치하고
// transition 으로 이동.
//
// 주의: 측정값이 같으면 같은 state 를 반환해 re-render 를 피한다. 호출부가
// inline 으로 새 배열(values)을 넘기더라도 무한 re-render 루프에 빠지지 않음.
export default function useSegmentedIndicator(values, active, enabled = true) {
  const itemsRef = useRef([]);
  const [indicator, setIndicator] = useState(null);
  // 렌더 없이 칸 자리가 바뀌는 때 — 웹 글꼴이 늦게 들어와 글자 폭이 바뀜 · 줄 폭이 바뀌어 칸이 다음 줄로 내려감.
  // 그때 다시 재지 않으면 흰 표시가 옛 자리(2~3px 옆 · 윗줄)에 남는다(PW-3273 4회차 · 첫 방문 폭 400·1280).
  const [relayout, setRelayout] = useState(0);
  const activeIdx = values.findIndex((v) => v === active);

  useEffect(() => {
    if (!enabled) return undefined;
    const bump = () => setRelayout((n) => n + 1);
    const fonts = typeof document !== 'undefined' ? document.fonts : undefined;
    let alive = true;
    fonts?.ready?.then(() => alive && bump());
    fonts?.addEventListener?.('loadingdone', bump);
    // 칸마다(글자 폭) + 칸을 담은 줄(줄 폭 — 칸이 감싸개 안에 있으면 그 바깥까지) 크기가 바뀌면 다시 잰다
    const nodes = new Set();
    for (const item of itemsRef.current) {
      if (!item) continue;
      nodes.add(item);
      if (item.parentElement) nodes.add(item.parentElement);
      if (item.parentElement?.parentElement) nodes.add(item.parentElement.parentElement);
    }
    const ro = typeof ResizeObserver !== 'undefined' && nodes.size ? new ResizeObserver(bump) : null;
    nodes.forEach((n) => ro?.observe(n));
    return () => {
      alive = false;
      fonts?.removeEventListener?.('loadingdone', bump);
      ro?.disconnect();
    };
  }, [enabled, values.length]);

  useLayoutEffect(() => {
    if (!enabled) return;
    const node = itemsRef.current[activeIdx];
    if (!node) return;
    const next = {
      left: node.offsetLeft,
      top: node.offsetTop,
      width: node.offsetWidth,
      height: node.offsetHeight,
    };
    setIndicator((prev) => {
      if (
        prev &&
        prev.left === next.left &&
        prev.top === next.top &&
        prev.width === next.width &&
        prev.height === next.height
      ) {
        return prev;
      }
      return next;
    });
    // values 는 호출부가 매 렌더 새 배열로 넘기는 경우가 많다 — 그래서 이 effect 는
    // 사실상 매 렌더 다시 측정한다(폰트 로드·리사이즈 후 위치 보정). 의도된 동작이라
    // 그대로 둔다. 측정값이 같으면 같은 state 를 반환해 루프에 빠지지 않는다.
  }, [values, active, activeIdx, enabled, relayout]);

  // active 가 items 에 없으면(예: 어느 프리셋에도 안 맞는 사용자 지정 값) 아무
  // segment 도 선택되지 않은 상태다 — 직전 위치에 pill 을 남기지 않는다.
  return { itemsRef, indicator: activeIdx < 0 ? null : indicator };
}
