/**
 * 휴대폰 카드 제목 — 두 줄까지 보이고 넘치면 «…»(결재함 §2-M «1줄 제목» · PW-3465).
 * @param {{ children: import('react').ReactNode, testId?: string }} props
 */
export default function MobileClamp({ children, testId }) {
  return (
    <span className="pw-m-clamp" data-testid={testId}>
      {children}
    </span>
  );
}
