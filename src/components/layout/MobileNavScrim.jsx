import Button from '../shared/Button.jsx';
import '../../mobile-layout.css';

/** 휴대폰 배치에서 왼쪽 메뉴 서랍이 열렸을 때 뒤를 덮는 막 — 누르면 서랍을 닫는다(pivit-work PW-3465).
 * 메뉴 단추를 빠르게 두 번 눌러 막이 두 번째 누름을 받으면 닫지 않는다(click detail ≥ 2 · pivit-work PW-3952). */
export default function MobileNavScrim({ onClose, label, testId }) {
  return <Button className="pw-m-nav-scrim" aria-label={label} onClick={(e) => { if (e.detail <= 1) onClose?.(e); }} data-testid={testId} />;
}
