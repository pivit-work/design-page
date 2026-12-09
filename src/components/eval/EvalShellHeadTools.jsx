import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

/**
 * EvalShellHeadTools — 평가 셸 머리 오른쪽 끝에 놓는 도구(기간 고르기 · CSV 내보내기 등).
 *
 * 디자이너 시안(design-agent `screens/eval/feedback-me.html` · `feedback-admin.html`)은 이 도구를 내비 머리의
 * 제목 줄 오른쪽 끝에 둔다. 캔버스(.evc-root)는 position: fixed 라 그 안에서 띄우면 내비(z-index 80) 밑에 깔린다.
 * 그래서 셸(EvalShellNav, `.evnav-shell` 안의 `.evnav-nav`) 안에 있으면 그 판 안으로 옮겨 그리고,
 * 셸 밖이면 제자리(본문 첫 줄 오른쪽)에 그린다. 모양은 eval-feedback.css `.evfb-headtools`.
 */
export default function EvalShellHeadTools({ children, className = '', ...rest }) {
  const anchor = useRef(null);
  const [slot, setSlot] = useState(null);
  useLayoutEffect(() => {
    const nav = anchor.current?.closest('.evnav-shell')?.querySelector('.evnav-nav') || null;
    setSlot(nav);
  }, []);
  const box = (
    <div className={['evfb-headtools', className].filter(Boolean).join(' ')} {...rest}>
      {children}
    </div>
  );
  return (
    <>
      <span ref={anchor} hidden />
      {slot ? createPortal(box, slot) : box}
    </>
  );
}
