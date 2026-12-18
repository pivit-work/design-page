import { useCallback, useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react';
import { isWheelTakenByChrome, markPageOnlyWheel } from '../shared/pageOnlyWheel.js';
import { isEnterKey } from '../shared/enterKey.js';

/**
 * 조직도 · 스쿼드 탭의 «창» — 상단 머리 줄(내 프로필 · 알림 · 검색) · 제목 줄(탭 + 서브라인) · 본문 위 여백 8.
 * 근무지 탭은 창을 접지 않는다(2026-12 디자이너 결정) — 그 탭은 useOrgChrome 을 부르지 않는다.
 * 스쿼드 탭은 2026-12-07 디자이너 요청으로 다시 접힌다.
 * 보기 위에서 휠을 내리면 함께 접혀 보기가 화면 맨 위에 닿고, 올리면 돌아온다 (pivit-work PW-3314 ·
 * 기획 org-chart-public-card-spec.md §5.1 «탭 줄 숨김» · «창이 움직여도 그림은 제자리» · «창 먼저, 그다음 트리»).
 *
 * 상태는 화면에 하나뿐이라 모듈에 둔다 — 머리 줄(App.css `.top-nav`)은 조직도 부품 밖에 있어 `<html data-org-chrome>` 로 알린다.
 *   data-org-chrome="shown" | "hidden" — 조직도 탭이 떠 있는 동안만 있다. 없으면 다른 화면과 같다(머리 줄 그대로).
 * 접히고 펴지는 시간은 CSS 0.22초 · 그동안의 트리 안 휠은 무시한다(ORG_CHROME_LOCK_MS).
 */
export const ORG_CHROME_LOCK_MS = 280;
/** 접힘 · 펼침 직전에 창에 쏘는 사건 — 캔버스들이 «움직이기 전 자리»를 잡는다(useHoldInPlace). */
export const ORG_CHROME_SHIFT_EVENT = 'pivit-chrome-shift';
/** 휠 판정 — 세로만 · 아주 작은 움직임은 무시 (§5.1 «가로 휠과 아주 작은 움직임은 무시한다»). */
export const ORG_CHROME_MIN_DELTA = 4;

/**
 * 머리 줄 쪽 부품(그림 제자리 · 페이지 스크롤 되돌리기)이 한 프레임 안에서 판 · 페이지를 옮긴 «뒤»에 쏘는 사건 — 동기.
 * 칸 · 기둥에 붙은 창(캐파 창)은 자기 프레임(rAF)에서 이미 쟀더라도 이 사건을 받아 같은 프레임에 다시 붙는다(pivit-work PW-3454).
 */
export const ORG_CHROME_FRAME_EVENT = 'pivit-chrome-frame';
/** 조직도 보기의 페이지 스크롤 칸 — 스쿼드 탭(SquadCanvas) 본문. */
const ORG_PAGE_SCROLLER = '.content-area.org-view-page';

const listeners = new Set();
let hidden = false;
let lockUntil = 0;
// 접힘 · 펼침 뒤 본문 휠이 페이지를 굴리지 않는 때(그림 제자리가 판을 세는 동안)
let settleUntil = 0;
let owners = 0;
// 개발 서버가 이 파일만 바꿔 끼우면(HMR) 새 사본은 owners 0 으로 시작해 접힘 표지(data-org-chrome)를 지워 버린다 —
// 그러면 휠을 굴려도 머리가 접히지도 펴지지도 않는다. 이 파일이 바뀌면 페이지를 통째로 새로 연다.
if (import.meta.hot) import.meta.hot.accept(() => window.location.reload());

const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

function notifyChromeFrame() {
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ORG_CHROME_FRAME_EVENT));
}
const raf = (fn) => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(fn) : 0);
const caf = (id) => { if (id && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id); };

// 접을 때 페이지가 짧아져 브라우저가 당긴 스크롤 — 펼 때 «접기 직전 자리»로 되돌린다.
// 「내 캐파」 배너가 판을 보이려 페이지를 내려 둔 채(189) 접으면 내용이 화면 높이로 줄어 스크롤이 0 으로 당겨지고, 펼 때 돌아오지 않아
// 판이 189 아래에 섰다 — 그림은 제자리(§5.1)라 내 기둥이 판 위 끝 밖으로 잘려 캐파 창이 «기둥이 판 밖»으로 닫혔다(pivit-work PW-3454)
//   pageMemo = { el, before(접기 직전 스크롤), settled(당겨진 뒤 자리 · 아직 세는 중이면 null), clamped(당겨졌나) }
// 버리는 때: 보기 · 탭을 바꿈(forgetOrgChromePageScroll · 창 주인이 바뀜) · 접힌 동안 사람이 스크롤을 옮김(펼 때 자리가 settled 와 다름)
let pageMemo = null;
let pageRaf = 0;
let pageStop = null;   // 되돌리기 중 사람 입력 듣기를 거둔다
function pageScroller() {
  return typeof document !== 'undefined' ? document.querySelector(ORG_PAGE_SCROLLER) : null;
}
// 루프마다 번호를 단다 — 멈춘 루프가 이미 잡아 둔 프레임에서 다시 돌지 않게(cancelAnimationFrame 이 못 거둔 경우까지)
let pageGen = 0;
// 되돌리는 중인가 — 그동안 같은 쪽으로 이어 오는 본문 휠을 막는다(0.45초가 지나도). 화면이 느리면(3D · 초당 1~5 프레임) 되돌리기
// 첫 프레임이 0.45초 뒤에야 와, 그 사이 관성 휠이 «사람 입력»으로 되돌리기를 끊어 페이지가 0 에 남고 창이 닫혔다(PW-3454 로컬 3D 재확인)
let pageRestoring = false;
function stopPageLoop() {
  pageGen += 1;
  pageRestoring = false;
  caf(pageRaf);
  pageRaf = 0;
  if (pageStop) { pageStop(); pageStop = null; }
}
/** 보기(«한눈에» · «카드» · «그림») · 탭을 바꾸면 부른다 — 다른 보기의 내용에 앞 보기의 스크롤을 되돌리지 않는다(리뷰 2회차 1). */
export function forgetOrgChromePageScroll() {
  stopPageLoop();
  pageMemo = null;
}
/** 접는 동안 — 스크롤이 끝(최대)에 붙은 채 줄어든 것만 «당겨짐»으로 본다. 그 밖의 움직임은 사람이 옮긴 것이라 기억을 버린다. */
function trackPageClamp() {
  const el = pageScroller();
  pageMemo = null;
  if (!el) return;
  const memo = { el, before: el.scrollTop, settled: null, clamped: false };
  pageMemo = memo;
  let prev = el.scrollTop;
  const t0 = now();
  let quiet = 0;
  const gen = pageGen;
  const loop = () => {
    if (gen !== pageGen) return;
    const cur = el.scrollTop;
    if (cur < prev - 0.5 && cur >= el.scrollHeight - el.clientHeight - 1) { memo.clamped = true; quiet = 0; }
    else if (Math.abs(cur - prev) > 0.5) { pageMemo = null; pageRaf = 0; return; }
    else quiet += 1;
    prev = cur;
    const t = now() - t0;
    if ((t >= ORG_CHROME_SETTLE_MS && quiet >= 5) || t >= ORG_CHROME_MAX_MS) { memo.settled = cur; pageRaf = 0; return; }
    pageRaf = raf(loop);
  };
  pageRaf = raf(loop);
}
/**
 * 펴는 동안 — 내용이 다시 늘어나는 만큼 매 프레임 «접기 직전 자리»로 되돌린다(한 번에 못 돌린다 · 내용이 아직 짧다).
 * 🔴 펼침 사건(ORG_CHROME_SHIFT_EVENT)보다 «먼저» 프레임을 잡는다 — 그림 제자리(useHoldInPlace)가 같은 프레임 안에서 이 스크롤까지 보고 되돌리게.
 * 그만두는 때: 닿음 · 사람 입력(키 · 누름 · 막히지 않은 휠 — 사람이 굴린 스크롤을 덮어쓰지 않는다) · 내용이 더 늘지 않아 못 닿음(끝에 맞추고 멈춤).
 */
function restorePageClamp() {
  const memo = pageMemo;
  pageMemo = null;
  const el = pageScroller();
  if (!memo || !memo.clamped || !el || el !== memo.el) return;
  // 접힌 동안 사람이 스크롤을 옮겼으면(스크롤바 · Home) 그 자리를 따른다
  const settled = memo.settled == null ? el.scrollTop : memo.settled;
  if (Math.abs(el.scrollTop - settled) > 0.5) return;
  const target = memo.before;
  if (target <= el.scrollTop + 0.5) return;
  pageRestoring = true;
  const onInput = (e) => { if (e.type !== 'wheel' || !e.defaultPrevented) stopPageLoop(); };
  // 휠은 머리 줄 휠 판정(useOrgChrome · capture)이 막은 뒤에 보도록 거품 단계에서 듣는다
  window.addEventListener('wheel', onInput, { passive: true });
  window.addEventListener('keydown', onInput, true);
  // 누름은 페이지 칸(스크롤바 포함)에서만 듣는다 — 창·문서 전체의 누름은 공용 바깥 누르기 훅 하나만 건다(dismissLayer 시험)
  el.addEventListener('pointerdown', onInput, true);
  pageStop = () => {
    window.removeEventListener('wheel', onInput);
    window.removeEventListener('keydown', onInput, true);
    el.removeEventListener('pointerdown', onInput, true);
  };
  const t0 = now();
  let lastMax = -1;
  let still = 0;
  const gen = pageGen;
  const loop = () => {
    if (gen !== pageGen) return;
    pageRaf = 0;
    const max = el.scrollHeight - el.clientHeight;
    const want = Math.min(target, max);
    if (el.scrollTop < want - 0.5) {
      el.scrollTop = want;
      notifyChromeFrame();
    }
    still = Math.abs(max - lastMax) < 0.5 ? still + 1 : 0;
    lastMax = max;
    // 닿았거나 · 내용이 다섯 화면 잇달아 그대로라 더 못 닿거나 · 최대 1.5초
    // «못 닿음»은 펴짐(0.45초)이 끝난 뒤에만 — 느린 화면에서 내용이 늘기 전 프레임들을 «더 안 는다»로 잘못 보지 않게
    if (el.scrollTop >= target - 0.5 || (still >= 5 && now() - t0 >= ORG_CHROME_SETTLE_MS) || now() - t0 >= ORG_CHROME_MAX_MS) { stopPageLoop(); return; }
    pageRaf = raf(loop);
  };
  pageRaf = raf(loop);
}

function mark() {
  if (typeof document === 'undefined') return;
  if (owners > 0) document.documentElement.dataset.orgChrome = hidden ? 'hidden' : 'shown';
  else delete document.documentElement.dataset.orgChrome;
}

export function isOrgChromeHidden() {
  return hidden;
}

/**
 * 스쿼드 «그림»(«구조» · «연결») 판 위 일반 휠을 판이 쉬어야 하나 — «창 먼저, 그다음 판 · 페이지 스크롤»(기획 §5.1 «대상» ·
 * David 결정 2026-12-17 «정본 유지» · pivit-work PW-3454). 창이 받아 접고 편 휠 · 접히고 펴지는 0.28초 · 창이 보이는 채 내린 휠
 * (창이 접기엔 작은 트랙패드 첫 휠도 — 조직도 트리 treeWheelAction 과 같다)은 판도 페이지도 움직이지 않는다.
 * 집기 · Ctrl + 휠은 창을 움직이지 않는 확대 몸짓이라 여기서 다루지 않는다(부르는 쪽이 늘 확대).
 * 창 주인이 없는 화면(창이 접히지 않는 곳)에서는 «창이 보이는 채»를 따지지 않는다.
 */
export function isBoardWheelHeldByChrome(e) {
  if (!e || e.ctrlKey) return false;
  if (isWheelTakenByChrome(e) || isOrgChromeMoving()) return true;
  // 가로가 큰 휠(트랙패드 가로 쓸기)은 창이 받지 않는다(§5.1 «가로 휠 … 무시» · 창이 접히지 않는 것은 트리 treeWheelAction 과 같다). 판이 가로로만 옮기는 것은 부르는 쪽이 맡는다
  const dy = e.deltaY || 0;
  if (Math.abs(dy) < Math.abs(e.deltaX || 0)) return false;
  return owners > 0 && !hidden && dy > 0;
}

/** 접힘 · 펼침이 움직이는 중인가(0.28초) — 이 동안의 트리 안 휠은 트리를 움직이지 않는다. */
export function isOrgChromeMoving() {
  return now() < lockUntil;
}

export function setOrgChromeHidden(next) {
  const want = !!next;
  if (want === hidden) return;
  stopPageLoop();
  if (want) trackPageClamp(); else restorePageClamp();
  // 먼저 알린다 — 캔버스들이 지금(움직이기 전) 자리를 기준으로 잡는다
  if (typeof window !== 'undefined') window.dispatchEvent(new Event(ORG_CHROME_SHIFT_EVENT));
  // 흐름 안에 선 제목 줄(스쿼드 · 근무지)은 자기 높이만큼 위로 접힌다 — 접기 전에 그 높이를 잰다(CSS --org-head-h)
  if (want && typeof document !== 'undefined') {
    const head = document.querySelector('.pj-header.org-head');
    if (head) document.documentElement.style.setProperty('--org-head-h', `${head.offsetHeight}px`);
    // 머리와 함께 접는 소개 줄(.org-chrome-fold · 스쿼드 «한눈에» · «그림») — 바깥 여백이 없는 줄이라 높이만큼 당기면 다 접힌다
    const fold = document.querySelector('.org-chrome-fold');
    document.documentElement.style.setProperty('--org-fold-h', `${fold ? fold.offsetHeight : 0}px`);
  }
  hidden = want;
  lockUntil = now() + ORG_CHROME_LOCK_MS;
  settleUntil = now() + ORG_CHROME_SETTLE_MS;
  mark();
  listeners.forEach((fn) => fn(hidden));
}

export function subscribeOrgChrome(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useOrgChromeHidden() {
  return useSyncExternalStore(subscribeOrgChrome, isOrgChromeHidden, () => false);
}

/**
 * 위 가장자리 손잡이 — 마우스가 들어와 ORG_CHROME_EDGE_DWELL_MS 머물면 창을 편다. 나가면 취소(스쳐 지나감).
 * 반환값을 손잡이 띠에 펼쳐 붙인다(onMouseEnter · onMouseLeave).
 */
export function useOrgChromeEdgeReveal() {
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const onMouseEnter = useCallback((e) => {
    clearTimeout(timer.current);
    // 무대를 끌거나 사람을 끌어 옮기는 중(단추를 누른 채)에 스친 것은 꺼내기가 아니다(PW-4031 리뷰 1회차 4)
    if (e && e.buttons) return;
    timer.current = setTimeout(() => setOrgChromeHidden(false), ORG_CHROME_EDGE_DWELL_MS);
  }, []);
  const onMouseLeave = useCallback(() => clearTimeout(timer.current), []);
  // 마우스를 못 쓰는 사람 — 띠에 포커스를 두고 Enter · Space 를 누르거나, 띠를 누르면 바로 편다(PW-4031 리뷰 1회차 3)
  const reveal = useCallback(() => { clearTimeout(timer.current); setOrgChromeHidden(false); }, []);
  const onKeyDown = useCallback((e) => {
    if (isEnterKey(e) || e.key === ' ') { e.preventDefault(); reveal(); }
  }, [reveal]);
  return { onMouseEnter, onMouseLeave, onClick: reveal, onKeyDown };
}

/** 이 휠이 창을 움직일 만한가 — 세로 방향이고 아주 작지 않다. */
export function isChromeWheel(e) {
  const dy = Math.abs(e.deltaY || 0);
  return dy >= ORG_CHROME_MIN_DELTA && dy >= Math.abs(e.deltaX || 0);
}

/** 트리 캔버스 안의 휠은 «창 먼저, 그다음 트리»(OrgChartViewport)가 맡는다 — 이 표지 안은 일반 규칙에서 뺀다. */
export const ORG_TREE_CANVAS_ATTR = 'data-org-tree-canvas';
/** 조직도 본문(머리 · 보기 · 여백) 표지 — 이 안에서 굴린 휠만 창을 움직인다. 창(모달) · 왼쪽 메뉴는 밖이다. */
export const ORG_VIEW_ATTR = 'data-org-view';
/**
 * 스쿼드 «한눈에» 무대 표지 — 이 안의 휠은 늘 확대 · 축소다(무대가 맡는다). 창이 보이면 그 휠이 창을 함께 접고(전체 화면),
 * 접힌 뒤에는 방향과 상관없이 창을 펴지 않는다 — 창은 위 가장자리 «메뉴» 손잡이(useOrgChromeEdgeReveal)로만 내려온다
 * (pivit-work PW-4031 · 기획 §5.1 «대상» 2026-12-18 · 종전 PW-3454 «창 먼저, 그다음 확대»를 걷음).
 */
export const ORG_GLANCE_STAGE_ATTR = 'data-org-glance-stage';
/** 무대 표지 안에서 휠로 확대 · 축소하는 칸(무대 스크롤 칸) — 이 위 휠만 «접으면서 확대»이고, 무대 위에 얹힌 칩 줄 · 왼쪽 카드 · 확대 단추는
 *  접기는 본문 휠과 같고(내림 = 막고 접음) 펴지만 않는다(PW-4031 리뷰 2회차 1 · 2) */
export const ORG_GLANCE_ZOOM_ATTR = 'data-org-glance-zoom';
/** 위 가장자리 손잡이에 마우스를 이만큼 두면 창이 내려온다 — 스쳐 지나가는 마우스로는 안 내려온다(기획 §5.1 «0.15초»). */
export const ORG_CHROME_EDGE_DWELL_MS = 150;

/**
 * 이 휠이 «조직도 본문»에서 굴린 것인가 — 머리 · 탭 줄 · 보기 · 둘레 여백(§5.1 «캔버스 밖(탭 줄 · 여백)»).
 * 빼는 곳: 트리 캔버스 안(따로 맡는다) · 왼쪽 메뉴 · 창(모달) · 펼친 메뉴 · 고르기 목록(제 스크롤이 있다).
 */
// 제 스크롤이 있는 펼친 목록 — 본문 안에 바로 그려지는 것도 있다(근무지 빌딩 · 층 고르기 .dp-search-select-menu ·
// «한눈에» 찾기 결과 .sq-pillar-results). 앱 상단 공지 띠의 펼친 본문(.pw-announcement-banner__body)도 제 스크롤이다
const NOT_BODY = [
  // 창(모달)은 속성 선택자로만 가리킨다 — 이 파일은 창을 그리지 않는다(check:shared-frames 는 따옴표 붙은 role 을 «그린 창»으로 센다)
  '.sidebar', '[role=dialog]', '[role=alertdialog]', '[aria-modal]', '[role=menu]', '[role=listbox]',
  '.dp-search-select-menu', '.sq-pillar-results', '.pw-announcement-slot', '.pw-announcement-banner__body',
].join(', ');
export function isOrgBodyWheelTarget(t) {
  if (t.closest(`[${ORG_TREE_CANVAS_ATTR}]`)) return false;
  if (t.closest(NOT_BODY)) return false;   // 빼는 것을 먼저 — 본문 표지 안에 펼쳐진 목록도 뺀다
  if (t.closest(`[${ORG_VIEW_ATTR}]`)) return true;
  // 보기 둘레 여백 — 고정 자리 부품 사이로 비친 앱 바탕(본문 감싸개)
  return !!t.closest('.app, #root') || t === document.body || t === document.documentElement;
}

/**
 * 조직도 · 스쿼드 탭이 떠 있는 동안 창을 맡는다 — 열 때 보이는 상태로 열고, 본문에서 굴린 세로 휠로 접고 편다.
 * 조직도 탭 캔버스(OrgChartCanvas) · 스쿼드 탭 캔버스(SquadCanvas)가 부른다. 닫히면(다른 탭 · 다른 화면) 머리 줄을 원래대로 둔다.
 */
export function useOrgChrome(enabled = true) {
  useLayoutEffect(() => {
    if (!enabled) return undefined;
    owners += 1;
    forgetOrgChromePageScroll();
    hidden = false;
    lockUntil = 0;
    settleUntil = 0;
    mark();
    listeners.forEach((fn) => fn(hidden));
    return () => {
      owners -= 1;
      hidden = false;
      forgetOrgChromePageScroll();   // 탭을 바꾸면(창 주인이 바뀜) 기억을 버린다
      mark();
      listeners.forEach((fn) => fn(hidden));
    };
  }, [enabled]);

  useEffect(() => {
    if (!enabled || typeof window === 'undefined') return undefined;
    const onWheel = (e) => {
      // 트랙패드 집기 · Ctrl + 휠은 확대 몸짓이다 — 창을 움직이지 않는다(«한눈에» 무대 · 층 그림이 확대로 쓴다)
      if (e.ctrlKey || !isChromeWheel(e)) return;
      const t = e.target;
      if (!t || typeof t.closest !== 'function') return;
      if (!isOrgBodyWheelTarget(t)) return;
      // «한눈에» 무대 — 휠은 무대가 확대 · 축소로 쓴다(막지 않는다). 창이 보이면 함께 접기만 하고, 펴지는 않는다
      if (t.closest(`[${ORG_GLANCE_STAGE_ATTR}]`)) {
        if (t.closest(`[${ORG_GLANCE_ZOOM_ATTR}]`)) {
          if (!hidden) setOrgChromeHidden(true);
          return;
        }
        // 무대 위에 얹힌 부품 — 올리는 휠은 창을 펴지 않는다(제 스크롤 · 아무 일 없음). 내리는 휠은 아래 본문 규칙 그대로
        if (e.deltaY < 0) return;
      }
      const want = e.deltaY > 0;
      // 접히고 펴진 뒤 그림 제자리가 판을 세는 0.45초(ORG_CHROME_SETTLE_MS) 동안 이어 오는 휠(트랙패드 관성 · 연속 노치)은 페이지를 굴리지 않는다 —
      // 굴리면 그림 제자리(useChromeShiftRect)가 그 몫을 «사용자 굴림»으로 빼거나(되돌린 스크롤만큼 그림이 밀림) 부드러운 스크롤 끝자락을
      // 창 탓으로 세 그림이 판 밖으로 밀렸다(리뷰 2회차 2). 판 안 확대는 판이 isOrgChromeMoving 으로 따로 막는다
      if (want === hidden) {
        // 같은 쪽으로 이어 오는 휠만 막는다 — 반대쪽 휠은 종전대로 바로 접고 편다
        // 페이지만 막는다 — 창을 움직인 휠이 아니므로 판 안 확대(무대 · 판)는 이 휠로 확대한다(기획 §5.1 «대상» · PW-3454 기획서 리뷰)
        if (now() < settleUntil || pageRestoring) { e.preventDefault(); markPageOnlyWheel(e); }
        return;
      }
      // 창을 접고 펴는 휠은 그 일만 한다 — 같은 휠로 페이지까지 내려가면 보던 그림이 밀린다(«창 먼저»).
      // 판 안 확대(무대 · 층 그림)는 판이 따로 맡으므로 그대로 돈다(전파는 막지 않는다)
      e.preventDefault();
      setOrgChromeHidden(want);
    };
    window.addEventListener('wheel', onWheel, { capture: true, passive: false });
    return () => window.removeEventListener('wheel', onWheel, { capture: true });
  }, [enabled]);
}

/** 가장 가까운 세로 스크롤 칸 — 페이지가 스크롤돼도 «페이지 안 자리»를 재려고 쓴다. */
function scrollParent(el) {
  let p = el && el.parentElement;
  while (p && p !== document.body) {
    const oy = getComputedStyle(p).overflowY;
    if ((oy === 'auto' || oy === 'scroll') && p.scrollHeight > p.clientHeight) return p;
    p = p.parentElement;
  }
  return null;
}

/**
 * 그림(child)이 판(board) 세로 가운데에 놓였나 — CSS `margin: auto` 로 가운데 두는 그림에서 판보다 낮을 때만 그렇다.
 * 휠 확대 · 축소가 둘레 여백을 px 로 붙이면(inline margin) 그림은 판 위에 붙는다 — 그때 «가운데»로 보면
 * 창을 펼 때 판 높이 변화의 절반만큼 덜 되돌려 그림이 밀렸다(pivit-work PW-3454 David 12-10 QA: 접고 축소한 뒤 펴면 47.5px).
 */
export function isAutoCentered(child, board, box) {
  if (!child || !board) return false;
  if (child.style.marginTop) return false;
  // box — 그림을 감싸 가운데에 놓이는 상자. 주면 그 상자의 자리 잡은 높이(offsetHeight)로 잰다: 화면 크기(getBoundingClientRect)에는 집는 동안
  // 덧건 배율이 들어가, 확대하며 접을 때 아직 가운데인 상자를 «가운데 아님»으로 읽었다(pivit-work PW-4031 리뷰 1회차 1 · 32px 밀림)
  if (box) return box.offsetHeight <= board.clientHeight;
  return child.getBoundingClientRect().height <= board.clientHeight;
}

/**
 * 창이 움직여도 안의 그림은 제자리 (§5.1) — 캔버스의 윗변 · 높이가 바뀐 만큼 그림을 되돌린다. 배율은 건드리지 않는다.
 *
 *   apply(dy) — 그림을 화면에서 dy 만큼 옮겨 달라는 요청(양수 = 아래로). 캔버스가 위로 d 올라가면 dy = +d 다.
 *   center    — 그림이 캔버스 세로 가운데에 놓이는 부품(«한눈에» 무대처럼 판보다 작으면 가운데)이면
 *               높이 변화의 절반도 움직였다고 본다. 함수로 주면 그때그때 묻는다.
 *
 * 언제 — 캔버스 크기가 바뀔 때(ResizeObserver)와 창이 접히고 펴지는 동안(ORG_CHROME_SHIFT_EVENT 뒤 0.45초 매 프레임).
 * 사용자가 스크롤 · 확대 · 끌기로 옮긴 것은 건드리지 않는다 — 캔버스 자체의 페이지 안 자리와 높이만 본다.
 * 멈춘 뒤에도 다시 맞추지 않는다(§5.1 «크기 조정»).
 */
export function useHoldInPlace(ref, apply, { center = false, key = '', enabled = true } = {}) {
  const centerRef = useRef(center);
  useLayoutEffect(() => { centerRef.current = center; });
  useChromeShiftRect(ref, (prev, cur) => {
    let moved = cur.top - prev.top;
    const c = typeof centerRef.current === 'function' ? centerRef.current() : centerRef.current;
    if (c) moved += (cur.h - prev.h) / 2;
    if (Math.abs(moved) > 0.3) apply(-moved);
  }, { key, enabled });
}

/** 창이 접히고 펴진 뒤 이만큼(ms) 판의 자리 변화를 «창이 움직인 것»으로 센다 — CSS 0.22초 + 여유. */
export const ORG_CHROME_SETTLE_MS = 450;
/** 판이 계속 움직여도 이 뒤로는 세지 않는다. */
export const ORG_CHROME_MAX_MS = 1500;

/**
 * 창이 움직이는 동안 판의 자리 · 크기가 바뀔 때마다 onChange(전, 후)를 부른다 — {top(페이지 안 · 스크롤 0 기준), h, w}.
 * 창 접힘 · 펼침 사건 뒤 ORG_CHROME_SETTLE_MS 동안만 센다 — 창 크기를 사용자가 바꾼 것 · 판 안의 일은 세지 않는다(기준만 새로 잡는다).
 */
export function useChromeShiftRect(ref, onChange, { key = '', enabled = true } = {}) {
  const fnRef = useRef(onChange);
  useLayoutEffect(() => { fnRef.current = onChange; });
  useEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof window === 'undefined') return undefined;
    // 화면 자리와 페이지 스크롤을 함께 잰다. 페이지 스크롤이 바뀐 몫은 그 사이 사용자가 휠로 페이지를 굴렸을 때만 «사용자가 옮긴 것»으로
    // 빼고(§5.1 «예외»), 아니면 창 탓으로 본다 — 접혀 칸 내용이 화면보다 짧아지면 브라우저가 스크롤을 당긴다(1440×700 에서 3px 밀림).
    // 창을 접고 펴는 휠 · 트리를 스크롤하는 휠은 막힌(preventDefault) 휠이라 페이지를 굴리지 않는다 — 세지 않는다
    const read = () => {
      const r = el.getBoundingClientRect();
      const sp = scrollParent(el);
      return { top: r.top, scroll: sp ? sp.scrollTop : 0, h: r.height, w: r.width };
    };
    let last = read();
    let until = 0;
    let quiet = 0;
    // 휠이 오고 페이지가 실제로 굴러가기까지 한두 화면 걸린다(부드러운 스크롤) — 막히지 않은 휠 뒤 0.15초 동안을 «사용자가 굴림»으로 본다
    let userWheelUntil = 0;
    const onUserWheel = (e) => { if (!e.defaultPrevented) userWheelUntil = now() + 150; };
    const check = () => {
      const cur = read();
      const prev = last;
      last = cur;
      const wheeled = now() < userWheelUntil;
      if (now() > until) return false;   // 창이 움직이는 때가 아니다 — 기준만 새로
      const prevTop = wheeled ? prev.top + prev.scroll : prev.top;
      const curTop = wheeled ? cur.top + cur.scroll : cur.top;
      if (Math.abs(curTop - prevTop) > 0.3 || Math.abs(cur.h - prev.h) > 0.3) {
        fnRef.current({ top: prevTop, h: prev.h, w: prev.w }, { top: curTop, h: cur.h, w: cur.w });
        // 판을 옮겼다 — 이 프레임에 먼저 잰 창(캐파 창)이 옮긴 자리로 다시 붙게 알린다
        notifyChromeFrame();
        return true;
      }
      return false;
    };
    window.addEventListener('wheel', onUserWheel, { passive: true });
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    if (ro) ro.observe(el);
    let raf = 0;
    const onShift = () => {
      cancelAnimationFrame(raf);
      last = read();
      const t0 = now();
      until = t0 + ORG_CHROME_MAX_MS;
      quiet = 0;
      // 0.45초가 지나도 판이 아직 움직이면(화면이 느리게 그려질 때) 멎을 때까지 — 다섯 화면 잇달아 그대로면 끝(최대 1.5초).
      // 일찍 끊으면 남은 이동을 못 되돌려 접고 펼 때마다 그림이 조금씩 밀렸다(로컬 확인 16 · 느린 그리기)
      const loop = () => {
        quiet = check() ? 0 : quiet + 1;
        if (now() - t0 >= ORG_CHROME_SETTLE_MS && quiet >= 5) { until = 0; return; }
        if (now() < until) raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener(ORG_CHROME_SHIFT_EVENT, onShift);
    // 접힘 표지가 바뀐 바로 그 자리 · 그 뒤 마이크로태스크(화면이 그 상태를 그린 뒤)에서도 잰다 — 다음 화면(rAF)까지 기다리면
    // 판이 한 프레임 밀린 채 그려졌다(pivit-work PW-3454 로컬 확인 17 · 25: 접는 순간 −24 · −216)
    let alive = true;
    const unsub = subscribeOrgChrome(() => { check(); Promise.resolve().then(() => { if (alive) check(); }); });
    return () => {
      alive = false;
      unsub();
      if (ro) ro.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener(ORG_CHROME_SHIFT_EVENT, onShift);
      window.removeEventListener('wheel', onUserWheel);
    };
  }, [ref, key, enabled]);
}

/**
 * 보기를 화면 아래 끝까지 (§5.1 «보기 영역») — 판의 높이 = 화면 아래(여백 20)까지 남은 높이, 최소 max(560, 화면 높이 − 300), 최대 없음.
 * 판이 스크롤 칸(페이지) 안에 있으면 «스크롤 0 일 때의 자리»로 잰다 — 페이지를 내려도 판이 늘지 않는다.
 * 창이 접히고 펴지는 동안 매 프레임 다시 재 그 줄 높이만큼 보기가 커지고 작아진다.
 */
export const ORG_VIEW_BOTTOM_GAP = 20;
/** el 아래로 stop(스크롤 칸) 안에 더 쌓이는 높이 — 각 층의 아래 바깥 여백 · 뒤 형제 · 부모의 아래 안쪽 여백 · 테두리. */
function spaceBelow(el, stop) {
  const px = (v) => parseFloat(v) || 0;
  let sum = 0;
  for (let n = el; n && n !== stop; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.position === 'absolute' || cs.position === 'fixed') break;
    sum += px(cs.marginBottom);
    const p = n.parentElement;
    const ps = p ? getComputedStyle(p) : null;
    const row = ps && ps.display.includes('flex') && !ps.flexDirection.startsWith('column');   // 가로로 나란히 — 형제는 아래가 아니다
    if (!row) {
      for (let s = n.nextElementSibling; s; s = s.nextElementSibling) {
        const ss = getComputedStyle(s);
        if (ss.position === 'absolute' || ss.position === 'fixed' || ss.display === 'none') continue;
        sum += s.getBoundingClientRect().height + px(ss.marginTop) + px(ss.marginBottom);
      }
    }
    if (p && p !== stop) sum += px(ps.paddingBottom) + px(ps.borderBottomWidth);
  }
  return sum;
}
export function orgViewMinHeight(viewportH) {
  return Math.max(560, viewportH - 300);
}
export function useFillToBottom(ref, { enabled = true, key = '', prop = 'height' } = {}) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!enabled || !el || typeof window === 'undefined') return undefined;
    const fit = () => {
      const sp = scrollParent(el) || el.closest('.content-area');
      const r = el.getBoundingClientRect();
      const topAtZero = r.top + (sp ? sp.scrollTop : 0);
      const vh = window.innerHeight;
      // 판 아래에 서는 것(범례 · 본문 아래 여백 20)까지 화면 안에 들게 — 판에서 페이지(스크롤 칸)까지 올라가며 뒤 형제 · 아래 여백을 더한다.
      // 페이지 내용 상자의 아랫변으로 재지 않는다 — 내용 상자가 min-height 100% 면 판이 커질수록 줄어드는 값이 된다
      const below = sp ? spaceBelow(el, sp) : ORG_VIEW_BOTTOM_GAP;
      const bottom = sp ? sp.getBoundingClientRect().bottom : vh;
      const h = Math.max(orgViewMinHeight(vh), Math.floor(bottom - below - topAtZero));
      if (el.style[prop] === `${h}px`) return false;
      el.style[prop] = `${h}px`;
      return true;
    };
    fit();
    let raf = 0;
    const onShift = () => {
      cancelAnimationFrame(raf);
      const t0 = now();
      let quiet = 0;
      // 창이 멎을 때까지 다시 잰다 — 0.45초 뒤 다섯 화면 잇달아 그대로면 끝(최대 1.5초 · useChromeShiftRect 와 같다)
      const loop = () => {
        quiet = fit() ? 0 : quiet + 1;
        const t = now() - t0;
        if ((t >= ORG_CHROME_SETTLE_MS && quiet >= 5) || t >= ORG_CHROME_MAX_MS) return;
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
    };
    window.addEventListener('resize', fit);
    window.addEventListener(ORG_CHROME_SHIFT_EVENT, onShift);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', fit);
      window.removeEventListener(ORG_CHROME_SHIFT_EVENT, onShift);
      el.style[prop] = '';
    };
  }, [ref, enabled, key, prop]);
}

/**
 * 조직도 트리 캔버스 안 휠 — «창 먼저, 그다음 트리» (§5.1). 화면 좌표(px)만 받아 할 일을 돌려준다.
 *   { type: 'hide' }  창을 접는다(트리 그대로)       { type: 'show' }  창을 편다(트리 그대로)
 * 접힌 창은 반대 방향(위로) 첫 휠에 바로 펴진다 — 트리를 얼마나 내려 봤든 맨 위까지 되감지 않아도 된다(2026-12 디자이너 결정).
 * 예전에는 대표 카드가 다시 보일 때까지 트리를 먼저 올려야 창이 펴졌다(기획 판단 56) — 내려 본 만큼 되감아야 해서 창이 안 돌아오는 것처럼 보였다.
 *   { type: 'hold' }  아무것도 안 움직인다           { type: 'scroll', dy }  트리를 dy 만큼(양수 = 아래로) 옮긴다
 * 트리는 스크롤 칸처럼 끝이 있다 — 트리 윗변이 캔버스 윗변 아래로(스크롤 0 너머로), 아랫변이 캔버스 아랫변 위로 넘어가지 않는다.
 *
 * @param {{deltaY:number, deltaX?:number, hidden:boolean, moving:boolean,
 *          areaTop:number, areaBottom:number, innerTop:number, innerBottom:number}} w
 */
export function treeWheelAction(w) {
  if (w.moving) return { type: 'hold' };   // 접히고 펴지는 0.28초 — 트리 안 휠은 트리를 움직이지 않는다
  const dy = w.deltaY || 0;
  if (isChromeWheel(w)) {
    if (dy > 0 && !w.hidden) return { type: 'hide' };
    if (dy < 0 && w.hidden) return { type: 'show' };
  }
  if (Math.abs(dy) < Math.abs(w.deltaX || 0) || !dy) return { type: 'hold' };
  // 창이 보일 때 내림은 트리를 스크롤하지 않는다 — 트랙패드가 처음 보내는 1~3 짜리도(창이 접히기 전에 트리가 먼저 움직였다 · TC-ORG-209 Fail)
  if (dy > 0 && !w.hidden) return { type: 'hold' };
  if (dy > 0) {
    const room = Math.max(0, w.innerBottom - w.areaBottom);
    return room > 0 ? { type: 'scroll', dy: -Math.min(dy, room) } : { type: 'hold' };
  }
  const room = Math.max(0, w.areaTop - w.innerTop);
  return room > 0 ? { type: 'scroll', dy: Math.min(-dy, room) } : { type: 'hold' };
}

/**
 * 페이지 칸은 옆으로 움직이지 않는다 (§5.1 «탭을 바꿀 때 — 화면 틀은 제자리» · PW-3454).
 * 페이지 칸(.org-tree-page · .content-area · .app · #root)은 overflow-x:hidden 이라 사용자는 못 밀지만,
 * 안쪽 부품의 scrollIntoView(inline:'center') · 포커스 이동이 칸을 가로로 밀어 화면 틀 전체가 «통으로 옆으로 넘어간다».
 * 그 칸의 가로 자리가 0 에서 벗어나면 바로 0 으로 되돌린다(문서 자체는 앱 최소 폭 1280 이상일 때만).
 * 앱 최소 폭(1280 · App.css .app min-width · David 결정 2026-12-19)보다 좁을 때의 앱 전체 가로 스크롤은 #root 가 맡는 정상 동작이라 건드리지 않는다. 세 탭 캔버스가 모두 부른다.
 */
export const ORG_PAGE_MIN_W = 1280;
const PAGE_X_SELECTOR = '.org-tree-page, .content-area, .app';
export function usePinPageX() {
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const onScroll = (e) => {
      const t = e.target;
      if (!t || t === document) {
        // 문서 자체는 1280 보다 좁을 때 앱 전체 가로 스크롤이 정상이다
        if (window.innerWidth < ORG_PAGE_MIN_W) return;
        const se = document.scrollingElement;
        if (se && se.scrollLeft !== 0) se.scrollLeft = 0;
        return;
      }
      // 페이지 칸(#root 는 포함하지 않는다 — 좁은 창의 앱 가로 스크롤은 #root 가 맡는다)은 폭과 상관없이 옆으로 안 밀린다
      if (typeof t.matches !== 'function' || t.scrollLeft === 0) return;
      if (t.matches(PAGE_X_SELECTOR)) t.scrollLeft = 0;
      else if (t.id === 'root' && window.innerWidth >= ORG_PAGE_MIN_W) t.scrollLeft = 0;   // 1280 이상이면 #root 도 가로로 안 밀린다
    };
    document.addEventListener('scroll', onScroll, { capture: true, passive: true });
    return () => document.removeEventListener('scroll', onScroll, { capture: true });
  }, []);
}
