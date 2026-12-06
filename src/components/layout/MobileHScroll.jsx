import { useEffect, useRef } from 'react';
import '../../mobile-layout.css';

/**
 * 휴대폰 배치에서 넘치는 한 줄만 가로로 민다(탭 · 기간 · «다른 휴가» 카드) — 페이지는 밀리지 않는다(pivit-work PW-3465).
 * 고른 칸(`aria-selected="true"`)이 바뀌거나 줄 · 감싼 칸의 폭이 바뀌면(휴대폰 배치가 켜지며 칸이 좁아짐 · 건수가 늦게 들어와
 * 탭이 넓어짐) 고른 칸을 줄 안으로 민다(결재함 §2-M «고른 탭이 보이게 맞춘다»). 손으로 밀어 둔 줄은 그 밖의 다시 그림에서 되돌리지 않는다.
 * 고른 칸은 매번 줄 안에서 다시 찾는다 — 탭 단추가 다시 만들어지면 붙들어 둔 옛 단추는 화면에서 떨어져 잴 수 없다.
 */
export default function MobileHScroll({ children, testId, label }) {
  const ref = useRef(null);
  useEffect(() => {
    const box = ref.current;
    if (!box) return undefined;
    let lastKey = null;
    const align = (force) => {
      const picked = box.querySelector('[aria-selected="true"]');
      if (!picked) return;
      const key = picked.getAttribute('data-testid') ?? picked.textContent;
      if (!force && key === lastKey) return;
      lastKey = key;
      const b = box.getBoundingClientRect();
      const p = picked.getBoundingClientRect();
      if (p.left < b.left) box.scrollLeft += p.left - b.left;
      else if (p.right > b.right) box.scrollLeft += p.right - b.right;
    };
    align(true);
    const sizes = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => align(true));
    sizes?.observe(box);
    if (box.firstElementChild) sizes?.observe(box.firstElementChild);
    // 고른 칸이 바뀜(aria-selected) · 칸이 새로 그려짐 — 고른 칸이 바뀐 때만 민다
    const picks = new MutationObserver(() => align(false));
    picks.observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected'] });
    return () => {
      sizes?.disconnect();
      picks.disconnect();
    };
  }, []);
  return (
    <div ref={ref} className="pw-m-hscroll" data-testid={testId} aria-label={label} role={label ? 'group' : undefined}>
      {children}
    </div>
  );
}
