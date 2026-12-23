/**
 * 만든 글 제목 옆 — 그 글이 «만든 때» 읽은 기간 (pivit-work PW-4176 · 1on1 policy §4.3.4).
 * 매니저 «AI 브리핑»·«멤버 AI 보고서», 팀원 «AI 보고서»가 함께 쓴다. 모르면(옛 글) 그리지 않는다.
 */
export default function MadeRange({ children }) {
  if (!children) return null;
  return <span className="ono-made-range" data-testid="ono-made-range">{children}</span>;
}
