import { useState } from 'react';
import Icon from '../shared/Icon.jsx';
import assetUrl from '../shared/assetUrl.js';
import StatusBadge from '../shared/StatusBadge.jsx';
import keyboardLink, { hideRingWhilePointed } from '../shared/keyboardLink.js';

/**
 * Sidebar — Pivit 공통 좌측 내비게이션.
 *
 * 기본(앱) 사용은 menu / onFeedbackClick / onSettingsClick 만으로 동작한다.
 * 어드민 등 "그룹형" 사이드바를 위한 선택 prop:
 *  - menu 항목에 `{ heading }` 를 넣으면 그룹 헤더로 렌더된다.
 *  - `{ heading, items: [...] }` 는 소제목 아래 항목을 한 묶음으로 세운다 — 상단 메뉴의
 *    「매니저」 그룹(Figma 17757:35714 · 위 12 · 사이 4 · 아래 20).
 *  - menu 항목의 `disabled` 는 비활성(클릭 불가), `tag` 는 우측 보조 라벨.
 *    `tagTone`(뜻 이름 — 'ai' 등)을 함께 넘기면 `tag` 를 그 뜻의 색 딱지로 그린다(pivit-work PW-4032 «해체 N/M»).
 *    안 넘기면 종전 그대로 회색 글자다.
 *    `tagBelow: true` 면 `tag` 를 이름 아랫줄에 둔다 — 이름이 길어 딱지와 한 줄에 못 들어가는 메뉴(pivit-work PW-4206 «리소스 투입현황»).
 *  - menu 항목의 `sub: true` 는 바로 위 항목에 딸린 하위 항목 — 아이콘 없이 위 항목 아이콘 밑에서 꺾여 들어오는
 *    선(└)과 함께 한 단 들여쓴다(pivit-work PW-2621 «조직도» 아래 «스쿼드 편성» · 선 모양은 2026-12-16 디자이너 안 ③).
 *    활성 표시·누르기는 일반 항목과 같다.
 *  - title: 로고 아래 섹션 타이틀 (예: '어드민').
 *  - bottomItem: 하단 영역(의견보내기·설정 사이)의 추가 항목 { icon, label, onClick }.
 *  - bottomItems: 같은 자리에 여러 항목 [{ icon, label, onClick, active?, testId? }] (PW-1129).
 *    둘 다 오면 bottomItem 먼저, 그 뒤 bottomItems 순서. `active` 면 위쪽 메뉴의 활성 항목과
 *    같은 모양(`menu-item active`), `testId` 면 `data-testid`.
 *  - onLogoClick: 좌상단 PALBIT 로고(아이콘+워드마크) 클릭 핸들러. 넘기면 로고가
 *    버튼처럼 동작(홈 이동 등)하며 키보드 접근 가능. 없으면 기존처럼 비클릭 이미지.
 *  - feedbackLabel / settingsLabel: 하단 고정 두 항목의 글자. 상단 항목은 menu 데이터로
 *    들어와 호스트가 번역할 수 있지만 이 둘은 여기에 박혀 있어, 영어 사용자에게도
 *    한국어로 보였다(PW-469). 호스트가 번역을 넘길 자리를 낸다 — 안 넘기면 종전 그대로다.
 *  - showFeedback: false 면 하단 「의견보내기」 항목을 그리지 않는다(PW-1177 — 앱은 「의견보내기」를
 *    없애고 「고객지원·문의」 하나로 합쳤다). 기본 true — 안 넘기면 종전 그대로다.
 *  - beta: true 면 로고 오른쪽 8px 에 「Beta」 마크를 단다 (Figma 17816:27362 · 2026-11-04 — 서비스가
 *    베타인 동안). 0.5px fg-tertiary 테두리 · r2 · 안쪽 4 상자에 글자 그림(beta-mark.svg). 기본 false.
 *    `betaLabel` 은 그 마크의 화면 읽기용 이름(기본 'Beta').
 *  - companyLogo: 회사가 올린 로고 (pivit-work PW-2634 · 기획 arch-nav-routing-policy §1-로고).
 *    `{ src, alt }` 면 맨 위 로고 자리에 PALBIT 로고 대신 그 그림을 높이 27 · 너비 168 이하로 비율을
 *    지켜 그리고(자르지 않는다 · Beta 마크 없음), 맨 아래 「설정」 밑에 «Powered by + PALBIT 로고 + Beta»
 *    한 줄을 단다(누르는 곳이 아니다). `'loading'` 이면 같은 크기의 빈 자리 — PALBIT 로고를 먼저
 *    그렸다가 바꾸면 깜빡인다. 그림을 못 그리면(깨진 파일) 없는 것과 같다. 기본 null — 종전 그대로.
 *    `poweredByLabel` 은 그 줄 앞 글자(기본 'Powered by'). `logoPendingLabel` 을 넘기면 빈 자리에 그 글자를 쓴다
 *    (회사 설정 미리보기의 「올리는 중…」).
 * 선택 prop 을 넘기지 않으면 기존 동작·디자인과 100% 동일하다.
 */
export default function Sidebar({
  // 로고 버튼의 화면 읽기용 이름 — 앱이 화면 언어로 넘긴다(pivit-work PW-2415). 안 넘기면 종전 한국어.
  logoAriaLabel = 'PALBIT 홈으로',
  menu,
  currentPage,
  onNavigate,
  icons,
  baseUrl = '',
  onFeedbackClick,
  onSettingsClick,
  title,
  bottomItem,
  bottomItems = [],
  onLogoClick,
  feedbackLabel = '의견보내기',
  settingsLabel = '설정',
  showFeedback = true,
  beta = false,
  betaLabel = 'Beta',
  companyLogo = null,
  poweredByLabel = 'Powered by',
  logoPendingLabel,
}) {
  // 회사 로고 그림을 못 그렸다 — 못 그린 주소만 기억하므로, 주소가 바뀌면 저절로 다시 그려 본다.
  const companySrc = companyLogo && typeof companyLogo === 'object' ? companyLogo.src : null;
  const [failedSrc, setFailedSrc] = useState(null);
  const hasCompanyLogo = !!companySrc && failedSrc !== companySrc;
  const logoPending = companyLogo === 'loading';

  // 로고 · Beta 마크는 SVG 를 모양(mask)으로만 쓰고 색은 토큰이 칠한다(App.css .logo-mark) — <img> 는 파일에 박힌 색(#2C3744)
  // 그대로라 다크 모드에서 어두운 바탕에 묻혔다. 시안: 라이트 #2C3744 · 다크 #ECECED = fg-primary
  const maskOf = (file) => {
    const url = `url("${assetUrl(baseUrl, file)}")`;
    return { WebkitMaskImage: url, maskImage: url };
  };
  const betaMark = beta && (
    <span className="logo-beta" role="img" aria-label={betaLabel} data-testid="logo-beta">
      <span className="logo-mark logo-beta-mark" style={maskOf('beta-mark.svg')} aria-hidden="true" />
    </span>
  );
  let logoImg;
  if (hasCompanyLogo) {
    logoImg = (
      <img
        className="logo-company"
        src={companySrc}
        alt={companyLogo.alt || ''}
        data-testid="logo-company"
        onError={() => setFailedSrc(companySrc)}
      />
    );
  } else if (logoPending) {
    // 왼쪽 메뉴는 빈 자리, 회사 설정 미리보기는 「올리는 중…」 글자를 넘긴다(logoPendingLabel).
    logoImg = (
      <span className="logo-pending" aria-hidden={logoPendingLabel ? undefined : 'true'} data-testid="logo-pending">
        {logoPendingLabel}
      </span>
    );
  } else {
    logoImg = (
      <>
        <span className="logo-mark logo-pivit" role="img" aria-label="PALBIT" style={maskOf('brand/palbit/logo-black.png')} />
        {betaMark}
      </>
    );
  }
  const renderItem = (m) => {
    const isActive = m.page === currentPage;
    const className = ['menu-item', m.sub && 'menu-item-sub', isActive && 'active', m.disabled && 'disabled', m.tag && (m.tagBelow ? 'has-tag-below' : m.tagTone ? 'has-badge' : 'has-tag')]
      .filter(Boolean).join(' ');
    return (
      <div
        key={m.label}
        className={className}
        aria-current={isActive ? 'page' : undefined}
        {...keyboardLink(!m.disabled && m.page ? () => onNavigate(m.page) : undefined)}
      >
        {!m.sub && <Icon src={m.icon} size={16} color={isActive ? 'var(--colors-foreground-fgTertiaryHover)' : 'var(--colors-foreground-fgTertiary)'} baseUrl={baseUrl} />}
        <span className={m.tag ? 'menu-item-label' : undefined}>{m.label}</span>
        {m.tag && !m.tagTone && <span className="menu-item-tag">{m.tag}</span>}
        {m.tag && m.tagTone && (
          <span className="menu-item-tag is-badge">
            <StatusBadge tone={m.tagTone} className="menu-item-badge">{m.tag}</StatusBadge>
          </span>
        )}
      </div>
    );
  };
  return (
    <aside className="sidebar">
      <div className="sidebar-inner">
        <div className="sidebar-top">
          {onLogoClick ? (
            <button
              type="button"
              className="logo-wrap logo-btn"
              {...hideRingWhilePointed}
              onClick={onLogoClick}
              aria-label={logoAriaLabel}
            >
              {logoImg}
            </button>
          ) : (
            <div className="logo-wrap">{logoImg}</div>
          )}
          {title && <div className="sidebar-title">{title}</div>}
          <nav className="menu-list" tabIndex={-1}>
            {menu.map((m, i) => {
              // 소제목 아래 묶인 항목들(`{ heading, items }`) — 「매니저」 그룹 (Figma 17757:35714).
              // 소제목만 있는 `{ heading }` 은 어드민처럼 평평한 목록의 구분 줄이다.
              if (m.heading && Array.isArray(m.items)) {
                return (
                  <div key={`group-${i}`} className="menu-group">
                    <div className="menu-heading">{m.heading}</div>
                    {m.items.map(renderItem)}
                  </div>
                );
              }
              if (m.heading) {
                return <div key={`heading-${i}`} className="menu-heading">{m.heading}</div>;
              }
              return renderItem(m);
            })}
          </nav>
        </div>
        <div className="sidebar-bottom">
          {showFeedback && (
            <div className="menu-item" {...keyboardLink(onFeedbackClick)}><Icon src={icons.send} size={16} color="var(--colors-foreground-fgTertiary)" baseUrl={baseUrl} /><span>{feedbackLabel}</span></div>
          )}
          {[bottomItem, ...bottomItems].filter(Boolean).map((item, i) => (
            <div
              key={`bottom-${i}-${item.label}`}
              className={item.active ? 'menu-item active' : 'menu-item'}
              aria-current={item.active ? 'page' : undefined}
              {...keyboardLink(item.onClick)}
              data-testid={item.testId}
            >
              <Icon src={item.icon} size={16} color={item.active ? 'var(--colors-foreground-fgTertiaryHover)' : 'var(--colors-foreground-fgTertiary)'} baseUrl={baseUrl} />
              <span>{item.label}</span>
            </div>
          ))}
          <div className="menu-item" {...keyboardLink(onSettingsClick)}><Icon src={icons.settings} size={16} color="var(--colors-foreground-fgTertiary)" baseUrl={baseUrl} /><span>{settingsLabel}</span></div>
          {hasCompanyLogo && (
            <div className="sidebar-powered" data-testid="sidebar-powered-by">
              <span className="sidebar-powered-label">{poweredByLabel}</span>
              <span className="logo-mark sidebar-powered-logo" role="img" aria-label="PALBIT" style={maskOf('brand/palbit/logo-black.png')} />
              {betaMark}
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
