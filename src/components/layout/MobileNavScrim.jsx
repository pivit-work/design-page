import Button from '../shared/Button.jsx';
import '../../mobile-layout.css';

/** 휴대폰 배치에서 왼쪽 메뉴 서랍이 열렸을 때 뒤를 덮는 막 — 누르면 서랍을 닫는다(pivit-work PW-3465). */
export default function MobileNavScrim({ onClose, label, testId }) {
  return <Button className="pw-m-nav-scrim" aria-label={label} onClick={onClose} data-testid={testId} />;
}
