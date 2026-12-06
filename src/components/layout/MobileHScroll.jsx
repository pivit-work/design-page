import { useLayoutEffect, useRef } from 'react';
import '../../mobile-layout.css';

/**
 * 휴대폰 배치에서 넘치는 한 줄만 가로로 민다(탭 · 기간 · «다른 휴가» 카드) — 페이지는 밀리지 않는다(pivit-work PW-3465).
 * 고른 칸(`aria-selected="true"`)이 바뀌었는데 줄 밖에 있으면 보이게 민다(결재함 §2-M «고른 탭이 보이게 맞춘다»).
 */
export default function MobileHScroll({ children, testId, label }) {
  const ref = useRef(null);
  const lastPicked = useRef(null);
  useLayoutEffect(() => {
    const box = ref.current;
    const picked = box?.querySelector('[aria-selected="true"]');
    // 고른 칸이 바뀔 때만 민다 — 손으로 밀어 둔 줄을 다시 그릴 때마다 되돌리지 않는다
    if (!box || !picked || picked === lastPicked.current) return;
    lastPicked.current = picked;
    const b = box.getBoundingClientRect();
    const p = picked.getBoundingClientRect();
    if (p.left < b.left) box.scrollLeft += p.left - b.left;
    else if (p.right > b.right) box.scrollLeft += p.right - b.right;
  });
  return (
    <div ref={ref} className="pw-m-hscroll" data-testid={testId} aria-label={label} role={label ? 'group' : undefined}>
      {children}
    </div>
  );
}
