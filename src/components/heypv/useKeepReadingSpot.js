import { useEffect } from 'react';

/** 맨 위에 걸친 줄 — 바깥 칸부터 가장 안쪽까지. 요소마다 지나간 비율(past)이나 아직 남은 간격(gap) */
function topLine(box) {
  const top = box.getBoundingClientRect().top;
  const line = [];
  let at = box;
  while (at) {
    let r;
    at = [...at.children].find((c) => {
      r = c.getBoundingClientRect();
      return r.height > 0 && r.bottom > top + 1;
    });
    if (at) line.push({ el: at, past: Math.max(0, top - r.top) / r.height, gap: Math.max(0, r.top - top) });
  }
  return line;
}

/**
 * 글자 크기를 바꾸거나 화면을 접고 펴서 글 높이가 달라져도 맨 위에 보이던 줄을 그 자리에 둔다(home.policy §2-1 · §2-2).
 * 넘길 때마다 맨 위 요소와 «그 요소의 얼마만큼이 지나갔나»를 적어 두고, 높이가 바뀌면 그만큼 넘긴 자리를 고친다.
 */
export default function useKeepReadingSpot(ref) {
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    let line = [];
    const remember = () => {
      line = box.scrollTop > 0 ? topLine(box) : [];
    };
    const restore = () => {
      // 키운 글자에서는 상자가 없어지는 칸이 있다(`display: contents`) — 그러면 바로 바깥 칸으로 맞춘다
      const spot = line.findLast((s) => s.el.isConnected && s.el.getBoundingClientRect().height > 0);
      if (!spot) return;
      const r = spot.el.getBoundingClientRect();
      const off = r.top + spot.past * r.height - spot.gap - box.getBoundingClientRect().top;
      if (Math.abs(off) >= 1) box.scrollTop += off;
    };
    box.addEventListener('scroll', remember, { passive: true });
    const size = new ResizeObserver(restore);
    size.observe(box);
    const text = new MutationObserver(restore);
    text.observe(document.documentElement, { attributes: true, attributeFilter: ['data-heypv-text'] });
    return () => {
      box.removeEventListener('scroll', remember);
      size.disconnect();
      text.disconnect();
    };
  }, [ref]);
}
