import '../../mobile-layout.css';

/**
 * 휴대폰 배치가 없는 화면 — «PC 에서 열어 주세요»(pivit-work PW-3465 · 휴가 모바일 정책서 E2 · 기안 상세 §2-M «어드민 모드»).
 * `inline` 이면 버튼 자리에 회색 한 줄만, 아니면 가운데 한 장(제목 + 버튼).
 */
export default function MobilePcOnly({ title, line, action, inline = false, testId }) {
  if (inline) return <p className="pw-m-pc-only-line" data-testid={testId}>{line ?? title}</p>;
  return (
    <div className="pw-m-pc-only" data-testid={testId}>
      <p className="pw-m-pc-only-title">{title}</p>
      {line && <p className="pw-m-pc-only-line">{line}</p>}
      {action}
    </div>
  );
}
