import '../../mobile-layout.css';
import { ChevronLeftGlyph, MenuGlyph } from '../shared/lineIcons.jsx';
import Button from '../shared/Button.jsx';

/**
 * 휴대폰 배치의 머리(h52) — «‹ 뒤로 + 화면 이름» · 오른쪽 버튼 · [메뉴](pivit-work PW-3465).
 * 휴가 모바일 정책서 §2-A · 결재함 · 새 기안 · 기안 상세 정책서 §2-M 의 «머리(h52)» 행. 색 · 글꼴은 `mobile-layout.css`.
 *
 * @param {string} title          화면 이름(한 줄 말줄임 — 본문 제목은 따로 줄바꿈해 다 보인다)
 * @param {() => void} [onBack]   없으면 ‹ 뒤로 를 그리지 않는다
 * @param {string} backLabel      ‹ 뒤로 의 화면 읽기 이름
 * @param {() => void} [onMenu]   없으면 [메뉴] 를 그리지 않는다 — 누르면 왼쪽 메뉴 서랍
 * @param {string} menuLabel
 * @param {boolean} [menuOpen]
 * @param {import('react').ReactNode} [actions]  이름 오른쪽 버튼(예: `부재 · 대결 설정`)
 */
export default function MobileTopBar({ title, onBack, backLabel, onMenu, menuLabel, menuOpen = false, actions, testId }) {
  return (
    <header className="pw-m-head" data-testid={testId}>
      {onBack && (
        <Button className="pw-m-head-btn" aria-label={backLabel} onClick={onBack} data-testid={testId ? `${testId}-back` : undefined}>
          <ChevronLeftGlyph size={22} />
        </Button>
      )}
      <h1 className="pw-m-head-title">{title}</h1>
      {actions && <div className="pw-m-head-actions">{actions}</div>}
      {onMenu && (
        <Button
          className="pw-m-head-btn"
          aria-label={menuLabel}
          aria-expanded={menuOpen}
          onClick={onMenu}
          data-testid={testId ? `${testId}-menu` : undefined}
        >
          <MenuGlyph size={22} />
        </Button>
      )}
    </header>
  );
}
