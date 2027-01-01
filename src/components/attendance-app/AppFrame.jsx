import Button from '../shared/Button.jsx';
import assetUrl from '../shared/assetUrl.js';
import { ChevronLeftGlyph } from '../shared/lineIcons.jsx';
import { BellSolidGlyph } from './glyphs.jsx';

/**
 * 휴대폰 근태 앱의 틀(pivit-work PW-4614) — 디자이너 John 이 2027-01-01 에 고른 시안 «다 · 여백» 그대로.
 * 바탕 · 아래 떠 있는 탭 · 화면 머리. 값은 `src/attendance-app.css`.
 */

/**
 * 탭 목록은 밖에서 준다 — 나중에 기능이 늘면 가운데에 끼우기만 하면 되고 첫 탭(홈)과 끝 탭(메뉴) 자리는 그대로다.
 *
 * tabs: [{ key, label, icon, dot }] · active: key · onTab(key) · look: 'home' | 'inner' · label: 탭 묶음 이름(화면 읽기)
 */
export function AppFrame({ tabs, active, onTab, look = 'inner', label, children }) {
  return (
    <div className={`aapp${look === 'home' ? ' is-home' : ''}`}>
      <div className="aapp-bg" aria-hidden="true" />
      <main className="aapp-scroll" key={active}>{children}</main>
      <nav className="aapp-tabs" aria-label={label} data-testid="attendance-app-tabs">
        {tabs.map((tab) => (
          <Button
            key={tab.key}
            className={`aapp-tab${tab.key === active ? ' is-on' : ''}`}
            aria-current={tab.key === active ? 'page' : undefined}
            onClick={() => { onTab(tab.key); }}
            data-testid={`attendance-app-tab-${tab.key}`}
          >
            {tab.icon}
            <span>{tab.label}</span>
            {tab.dot && <i className="aapp-dot" role="img" aria-label={tab.dot} />}
          </Button>
        ))}
      </nav>
    </div>
  );
}

/** 홈 머리 — 로고 · 종. `unread` 는 안 읽은 알림이 있을 때 화면 읽기 글 */
export function AppBrandBar({ baseUrl = '', bellLabel, onBell, unread }) {
  const mask = `url("${assetUrl(baseUrl, 'brand/palbit/logo-black.png')}")`;
  return (
    <div className="aapp-brand">
      <span className="aapp-logo" role="img" aria-label="PALBIT" style={{ WebkitMaskImage: mask, maskImage: mask }} />
      <Button className="aapp-bell" aria-label={unread ? `${bellLabel} · ${unread}` : bellLabel} onClick={() => { onBell(); }} data-testid="attendance-app-bell">
        <BellSolidGlyph size={20} />
        {unread && <i className="aapp-dot" aria-hidden="true" />}
      </Button>
    </div>
  );
}

/** 탭 첫 화면 제목 */
export function AppTitle({ children }) {
  return <h1 className="aapp-title">{children}</h1>;
}

/** 안쪽 화면 머리 — ‹ + 이름 */
export function AppSubHead({ title, onBack, backLabel }) {
  return (
    <div className="aapp-subhead">
      <Button className="aapp-back" aria-label={backLabel} onClick={() => { onBack(); }} data-testid="attendance-app-back">
        <ChevronLeftGlyph size={24} />
      </Button>
      <h1>{title}</h1>
    </div>
  );
}
