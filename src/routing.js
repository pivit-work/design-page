// URL ↔ page 슬러그 매핑.
// GitHub Pages 배포 시 base 는 "/design-page/" 이며, 로컬 dev 에서는 "/".
// pageFromPath 는 매칭되지 않으면 null 을 반환 — 호출자가 DEFAULT_PAGE 로
// 폴백한다.

export const DEFAULT_PAGE = 'orgchart';

// page key → URL slug. key 는 App 의 currentPage 값과 1:1.
// slug 가 빈 문자열인 entry 는 base 그 자체로 매핑된다.
export const PAGE_SLUGS = {
  orgchart: 'orgchart',
  timeline: 'timeline',
  oneonone: 'oneonone',
  okr: 'okr',
  snippet: 'snippet',
  report: 'report',
  meetings: 'meetings',
  manager: 'manager',
  // 평가 — 캔버스에 데모 값을 넘겨 세운다 (src/EvalPage.jsx · 2026-12-09)
  eval: 'eval',
  settings: 'settings',
  // 회사 홈페이지 [로그인] 이 여는 화면 — 사이드바 없이 혼자 선다 (Figma 17767:40732)
  login: 'login',
  // 어드민 브로드캐스트 공지 바 데모 — 사이드바에 없고 주소(/broadcast)로만 연다 (Figma 17816:26924 · 17816:26435)
  broadcast: 'broadcast',
  // 서비스 이름 변경 «특별 안내» 창 데모 — 사이드바에 없고 주소(/brand-notice)로만 연다 (Figma 18043:57514)
  brandnotice: 'brand-notice',
};

function normalizeBase(base) {
  if (!base) return '/';
  return base.endsWith('/') ? base : `${base}/`;
}

export function pageFromPath(pathname, base) {
  const b = normalizeBase(base);
  const stripped = pathname.startsWith(b) ? pathname.slice(b.length) : pathname.replace(/^\//, '');
  const segment = stripped.split('/')[0] || '';
  if (!segment) return DEFAULT_PAGE;
  for (const [key, slug] of Object.entries(PAGE_SLUGS)) {
    if (slug === segment) return key;
  }
  return null;
}

export function pathFromPage(page, base) {
  const slug = PAGE_SLUGS[page];
  if (slug == null) return null;
  return `${normalizeBase(base)}${slug}`;
}
