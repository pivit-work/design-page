import '../../mobile-layout.css';

/** 휴대폰 배치에서 넘치는 한 줄만 가로로 민다(탭 · 기간 · «다른 휴가» 카드) — 페이지는 밀리지 않는다(pivit-work PW-3465). */
export default function MobileHScroll({ children, testId, label }) {
  return (
    <div className="pw-m-hscroll" data-testid={testId} aria-label={label} role={label ? 'group' : undefined}>
      {children}
    </div>
  );
}
