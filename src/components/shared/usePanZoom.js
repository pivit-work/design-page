import { useState, useRef, useCallback, useEffect, useLayoutEffect } from 'react';
import { flushSync } from 'react-dom';
import { isWheelTakenByChrome } from './pageOnlyWheel.js';

/**
 * usePanZoom — 캔버스 팬/줌 공용 훅 (OrgChartCanvas 에서 추출).
 *
 * 휠 스크롤로 마우스 위치 기준 줌, 드래그로 패닝, zoomIn/zoomOut 은
 * 캔버스 중심 기준 줌. `ignoreSelector` 에 매칭되는 요소에서 시작한
 * 드래그는 패닝하지 않는다(카드 클릭·자체 드래그 요소 보호).
 *
 * canvasRef 를 캔버스 컨테이너에, canvasProps 를 같은 요소에 스프레드하고
 * scale/translate 로 inner 요소를 transform 한다.
 *
 * `wheelZoom: false` — 휠을 가로채지 않는다(줌은 버튼으로만). 페이지 한가운데 놓인 판처럼
 * 휠이 페이지 스크롤이어야 하는 곳이 쓴다 — 휠을 줌에 쓰면 판 위에서 페이지가 안 내려간다
 * (pivit-work 스쿼드 그림 보기 · screen-org-chart-squad.policy.md §5-6).
 *
 * `plainWheelScroll` — 집기(Ctrl + 휠)만 확대하고 세로가 큰 일반 휠은 가로채지 않는다(페이지가 스크롤). 가로가 큰 휠과 `wheelHold` 가 «쉬라»고 한
 * 일반 휠은 막기만 한다(판에 스크롤이 없어 가로 쓸기가 맥 «뒤로 가기»로 새지 않게) — 스쿼드 «그림» «연결» 판의 «창 먼저, 그다음 판 · 페이지 스크롤»(기획 §5.1 «대상» · pivit-work PW-3454 12-17).
 *
 * `anchorSelector` — 판 안의 카드. 집다가 멎을 때 집은 자리에서 가장 가까운 카드를 화면 제자리에 붙든다(안 주면 판 안 그림의 왼쪽 위).
 */
export default function usePanZoom({ ignoreSelector, minScale = 0.2, maxScale = 3, wheelZoom = true, wheelHold, anchorSelector, plainWheelScroll = false } = {}) {
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const scaleRef = useRef(1);
  const translateRef = useRef({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const translateStart = useRef({ x: 0, y: 0 });
  const canvasRef = useRef(null);

  // 집는 중(휠 · 트랙패드 집기) — 상태로 넘기지 않고 이동 상자에 배율을 덧건 동안. { timer }
  // (pivit-work PW-3726) 조직도 판은 배율을 CSS `zoom` 으로 건다(OrgCanvasFrame — 글자 선명도 PW-2645).
  // 휠마다 상태로 넘기면 카드 전부를 다시 배치·다시 렌더해 손가락을 못 따라왔다(카드 173개 · 두 프레임에 한 번 바뀜).
  // 집는 동안은 이동 상자(data-canvas-pan)에 `scale` 만 덧걸고, 멎으면(LIVE_COMMIT_MS) 한 번만 상태로 넘긴다.
  const liveRef = useRef(null);
  const [liveEpoch, setLiveEpoch] = useState(0);
  const shownScaleRef = useRef(1);   // 화면(zoom)에 걸려 있는 배율 = 마지막으로 그린 상태값
  useEffect(() => () => clearTimeout(liveRef.current?.timer), []);

  const applyView = useCallback((nextScale, nextTranslate) => {
    const wasLive = !!liveRef.current;
    if (wasLive) {
      clearTimeout(liveRef.current.timer);
      liveRef.current = null;
    }
    scaleRef.current = nextScale;
    translateRef.current = nextTranslate;
    setScale(nextScale);
    setTranslate(nextTranslate);
    // 값이 같아 다시 그리지 않더라도 덧건 배율은 걷어야 한다 — 아래 layout effect 를 한 번 더 태운다
    if (wasLive) setLiveEpoch((n) => n + 1);
  }, []);

  // 집던 값 그대로 상태로 넘긴다. 넘기기 직전 그림 자리를 재 두고, 넘긴 뒤 같은 자리에 오게 맞춘다(아래 layout effect) —
  // 판 안 트리는 가로 가운데 정렬(.canvas-inner min-width 100% · justify-content center)이라 zoom 이 바뀌면 가운데 자리가 다시 셈해진다.
  // 덧건 scale 은 옛 배율의 배치를 그대로 늘리고 줄인 것이라, 맞추지 않으면 손을 뗄 때 트리가 옆으로 한 번에 튄다(1 → 0.2 에서 +81px).
  const anchorRef = useRef(null);
  const commitLiveNow = useCallback(() => {
    if (!liveRef.current) return;
    anchorRef.current = readAnchor(livePanBox(canvasRef.current), anchorSelector, liveRef.current.at);
    applyView(scaleRef.current, translateRef.current);
  }, [applyView, anchorSelector]);

  // 상태가 화면에 걸린 직후(그리기 전) — 집는 동안 이동 상자에 덧건 배율을 걷는다. 한 프레임도 두 배율이 겹치지 않는다.
  useLayoutEffect(() => {
    shownScaleRef.current = scale;
    if (liveRef.current) return;
    const pan = livePanBox(canvasRef.current);
    const anchor = anchorRef.current;
    anchorRef.current = null;
    if (!pan || !pan.hasAttribute(LIVE_ATTR)) return;
    pan.removeAttribute(LIVE_ATTR);
    for (const el of liveLines(pan)) el.style.removeProperty(LIVE_LINE_VAR);
    pan.style.transformOrigin = '';
    // 덧건 배율만 뗀다 — 이동은 React 가 새로 썼거나, 그 사이 소비 측이 직접 쓴(조직도 트리 «창 먼저») 값 그대로 둔다
    pan.style.transform = pan.style.transform.replace(/\s*scale\([^)]*\)/, '');
    if (!anchor) return;
    const now = anchor.el.getBoundingClientRect();
    const dx = anchor.x - (now.left + now.right) / 2;
    const dy = anchor.top - now.top;
    if (Math.abs(dx) < 0.05 && Math.abs(dy) < 0.05) return;
    const t = { x: translateRef.current.x + dx, y: translateRef.current.y + dy };
    translateRef.current = t;
    pan.style.transform = `translate(${t.x}px, ${t.y}px)`;
    setTranslate(t);
  }, [scale, translate, liveEpoch]);

  // 앵커 포인트(캔버스 좌표) 기준으로 배율 변경 — 앵커 아래 콘텐츠가 고정된다.
  // `nextScaleRaw` 는 숫자 또는 «지금 배율 → 다음 배율» 함수. 함수는 아직 화면에 안 그린 배율에서 이어 센다
  // (한 프레임에 휠이 여럿 와도 하나도 버리지 않는다 · PW-3726).
  // `{ live: true }` — 휠 · 집기처럼 잇달아 오는 확대. 이동 상자가 있으면 위 «집는 중»으로 그린다.
  // 돌려주는 값은 적용한 { scale, translate }.
  const zoomAt = useCallback((anchorX, anchorY, nextScaleRaw, { live = false } = {}) => {
    const prevScale = scaleRef.current;
    const raw = typeof nextScaleRaw === 'function' ? nextScaleRaw(prevScale) : nextScaleRaw;
    const nextScale = Math.min(Math.max(minScale, raw), maxScale);
    const ratio = nextScale / prevScale;
    const prevT = translateRef.current;
    const next = {
      x: anchorX - ratio * (anchorX - prevT.x),
      y: anchorY - ratio * (anchorY - prevT.y),
    };
    const pan = live ? livePanBox(canvasRef.current) : null;
    if (!pan) {
      applyView(nextScale, next);
      return { scale: nextScale, translate: next };
    }
    scaleRef.current = nextScale;
    translateRef.current = next;
    pan.setAttribute(LIVE_ATTR, String(nextScale / shownScaleRef.current));
    // 연결선 «축소해도 화면 2px»(A16) — 그려 둔 굵기(화면 배율 기준)에 곱하면 덧건 배율에서도 같은 규칙이 되는 값
    // 이동 상자에 달면 물려받는 그 아래 요소 전부(dev 큰 조직 7,500개)가 이벤트마다 다시 계산돼 프레임마다 끊겼다 — 선에만 단다
    const lineFix = String(Math.min(1, shownScaleRef.current) / Math.min(1, nextScale));
    const lines = liveRef.current?.lines ?? liveLines(pan);
    for (const el of lines) el.style.setProperty(LIVE_LINE_VAR, lineFix);
    pan.style.transformOrigin = '0 0';
    pan.style.transform = liveTransform(next, pan);
    if (liveRef.current) clearTimeout(liveRef.current.timer);
    liveRef.current = { lines, at: { x: anchorX, y: anchorY }, timer: setTimeout(commitLiveNow, LIVE_COMMIT_MS) };
    return { scale: nextScale, translate: next };
  }, [applyView, commitLiveNow, minScale, maxScale]);

  // 집는 중이면 지금 값으로 바로 상태에 넘긴다 — 끌기처럼 상태로 이동을 그리는 동작 전에 부른다.
  const commitLive = commitLiveNow;
  const isLive = useCallback(() => !!liveRef.current, []);
  // 집는 중 이동만 더한다(배율 그대로) — 집는 동안 창이 움직여 트리를 제자리에 두는 쪽(조직도 «창 먼저»)이 쓴다.
  const shiftLive = useCallback((dx, dy) => {
    const t = translateRef.current;
    const next = { x: t.x + dx, y: t.y + dy };
    translateRef.current = next;
    const pan = livePanBox(canvasRef.current);
    if (pan) pan.style.transform = liveTransform(next, pan);
    return { scale: scaleRef.current, translate: next };
  }, []);

  const holdRef = useRef(wheelHold);
  const plainRef = useRef(plainWheelScroll);
  useEffect(() => { holdRef.current = wheelHold; plainRef.current = plainWheelScroll; });
  const handleWheel = useCallback((e) => {
    if (plainRef.current && !e.ctrlKey) {
      // 가로가 큰 휠도 막는다 — 판은 스스로 스크롤이 없어, 그대로 두면 맥 크롬의 «뒤로 가기» 쓸기 몸짓으로 넘어간다(PW-3454 리뷰 1회차)
      const sideways = Math.abs(e.deltaY || 0) < Math.abs(e.deltaX || 0);
      if (sideways || holdRef.current?.(e)) e.preventDefault();
      return;
    }
    // 바깥(조직도 · 스쿼드 탭의 머리 · 탭 줄 접기)이 먼저 받아 막아 둔 휠 · 부르는 쪽이 «지금은 쉬라»고 한 동안의 휠로는 확대하지 않는다.
    // 집기 · Ctrl + 휠은 늘 확대한다(pivit-work PW-3454 · 기획 §5.1 «창 먼저, 그다음 트리» «대상»)
    // 페이지 스크롤만 막은 휠(창을 움직이지 않음)은 확대한다(pivit-work PW-3454 기획서 리뷰)
    const hold = !e.ctrlKey && (isWheelTakenByChrome(e) || !!holdRef.current?.(e));
    e.preventDefault();
    if (hold) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, (s) => s - e.deltaY * 0.002, { live: true });
  }, [zoomAt]);

  useEffect(() => {
    if (!wheelZoom) return undefined;
    const el = canvasRef.current;
    if (!el) return undefined;
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [handleWheel, wheelZoom]);

  // 집는 중 판 안 어디를 누르든(카드 · 툴바 포함) 먼저 넘긴다 — 카드는 누름을 판까지 안 올려 보낸다.
  // 카드 끌기는 상태 배율로 화면 좌표를 되돌리므로(PW-248) 누르는 그 순간 화면에 그려져 있어야 한다(flushSync)
  useEffect(() => {
    const el = canvasRef.current;
    if (!el) return undefined;
    const onDown = () => {
      if (liveRef.current) flushSync(commitLiveNow);
    };
    el.addEventListener('mousedown', onDown, true);
    el.addEventListener('touchstart', onDown, { capture: true, passive: true });
    return () => {
      el.removeEventListener('mousedown', onDown, true);
      el.removeEventListener('touchstart', onDown, { capture: true });
    };
  }, [commitLiveNow]);

  const onMouseDown = (e) => {
    if (ignoreSelector && e.target.closest(ignoreSelector)) return;
    setIsDragging(true);
    dragStart.current = { x: e.clientX, y: e.clientY };
    translateStart.current = { ...translateRef.current };
  };
  const onMouseMove = (e) => {
    if (!isDragging) return;
    const t = {
      x: translateStart.current.x + (e.clientX - dragStart.current.x),
      y: translateStart.current.y + (e.clientY - dragStart.current.y),
    };
    translateRef.current = t;
    setTranslate(t);
  };
  const onMouseUp = () => setIsDragging(false);

  const zoomByStep = useCallback((delta) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    zoomAt(rect.width / 2, rect.height / 2, scaleRef.current + delta);
  }, [zoomAt]);

  const zoomIn = useCallback(() => zoomByStep(0.1), [zoomByStep]);
  const zoomOut = useCallback(() => zoomByStep(-0.1), [zoomByStep]);
  const resetView = useCallback(() => applyView(1, { x: 0, y: 0 }), [applyView]);

  return {
    canvasRef,
    scale,
    translate,
    isDragging,
    canvasProps: { onMouseDown, onMouseMove, onMouseUp, onMouseLeave: onMouseUp },
    zoomIn,
    zoomOut,
    resetView,
    // 앵커(캔버스 좌표) 기준 배율 바꾸기 — 휠을 따로 맡는 소비 측(조직도 트리 «창 먼저» · PW-3314)이 Ctrl+휠 확대에 쓴다.
    zoomAt,
    // 집는 중(휠 확대를 아직 상태로 안 넘김)인가 · 지금 바로 넘기기 — 이동 상자에 직접 쓰는 소비 측(조직도 트리 «창 먼저»)이 쓴다.
    isLive,
    commitLive,
    shiftLive,
    // 초기 카메라 정렬 등에서 소비 측이 배율/이동을 직접 지정할 때 사용.
    setView: applyView,
  };
}

// 휠 확대가 멎은 뒤 상태로 넘기기까지 — 트랙패드 집기 이벤트 사이(8~17ms)보다 넉넉히 길고, 손을 뗀 뒤 글자가 다시 또렷해지기까지 짧게.
// 큰 조직(카드 800장)은 넘기는 데만 60ms 남짓 걸려, 더 길면 멈춘 뒤 0.2초가 지나야 또렷해졌다.
export const LIVE_COMMIT_MS = 80;
// 집는 동안 이동 상자에 다는 표지 — 값은 화면에 걸린 배율 대비 덧건 배율. 연결선(BezierConnectors)은 이 동안 다시 재지 않는다.
export const LIVE_ATTR = 'data-live-zoom';
// 집는 동안 연결선(`data-live-line` 을 단 요소)에 다는 CSS 변수 — 굵기에 곱한다(`calc(2px * var(--live-line-fix, 1))`). 멎어 넘기면 걷는다.
// 상태 배율로 굵기를 그리는 쪽(pivit-work 어드민 조직단위 설정 판)이 쓴다. 조직도 트리 연결선(BezierConnectors)은 같은 셈을 직접 한다.
export const LIVE_LINE_VAR = '--live-line-fix';

function liveLines(pan) {
  return pan.querySelectorAll('[data-live-line]');
}

// 배율을 덧걸 이동 상자 — 판(OrgCanvasFrame)의 바로 아래 `data-canvas-pan`. 없는 판(스쿼드 그림 · OKR)은 늘 상태로 그린다.
function livePanBox(canvas) {
  return canvas?.querySelector(':scope > [data-canvas-pan]') ?? null;
}

// 넘기기 전후로 잴 그림 — 집은 자리(at · 판 좌표)에서 가장 가까운 카드. 글자 폭은 배율대로 딱 안 줄어 먼 카드일수록 몇 px 씩 밀린다.
// 카드를 모르면 배율 상자(.canvas-inner) 안에서 흐름대로 놓인 첫 요소(연결선 svg 처럼 덮어 놓인 것은 가운데 정렬을 안 따른다)
function readAnchor(pan, selector, at) {
  const inner = pan?.firstElementChild;
  if (!inner) return null;
  let el = null;
  if (selector && at) {
    const area = pan.parentElement.getBoundingClientRect();
    let near = Infinity;
    for (const card of inner.querySelectorAll(selector)) {
      const r = card.getBoundingClientRect();
      const d = Math.hypot((r.left + r.right) / 2 - area.left - at.x, (r.top + r.bottom) / 2 - area.top - at.y);
      if (r.width && d < near) { near = d; el = card; }
    }
  }
  el ??= Array.from(inner.children).find((c) => getComputedStyle(c).position !== 'absolute');
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { el, x: (r.left + r.right) / 2, top: r.top };
}

/** 집는 중 이동 상자의 transform — 이동은 그대로, 덧건 배율(LIVE_ATTR)이 있으면 붙인다. 이동 상자에 이동을 직접 쓰는 쪽도 이것으로 쓴다. */
export function liveTransform(t, pan) {
  const k = pan?.getAttribute(LIVE_ATTR);
  return `translate(${t.x}px, ${t.y}px)${k ? ` scale(${k})` : ''}`;
}
