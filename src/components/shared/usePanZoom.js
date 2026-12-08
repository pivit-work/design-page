import { useState, useRef, useCallback, useEffect } from 'react';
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
 */
export default function usePanZoom({ ignoreSelector, minScale = 0.2, maxScale = 3, wheelZoom = true, wheelHold } = {}) {
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const scaleRef = useRef(1);
  const translateRef = useRef({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStart = useRef({ x: 0, y: 0 });
  const translateStart = useRef({ x: 0, y: 0 });
  const canvasRef = useRef(null);

  const applyView = useCallback((nextScale, nextTranslate) => {
    scaleRef.current = nextScale;
    translateRef.current = nextTranslate;
    setScale(nextScale);
    setTranslate(nextTranslate);
  }, []);

  // 앵커 포인트(캔버스 좌표) 기준으로 배율 변경 — 앵커 아래 콘텐츠가 고정된다.
  const zoomAt = useCallback((anchorX, anchorY, nextScaleRaw) => {
    const prevScale = scaleRef.current;
    const nextScale = Math.min(Math.max(minScale, nextScaleRaw), maxScale);
    const ratio = nextScale / prevScale;
    const prevT = translateRef.current;
    applyView(nextScale, {
      x: anchorX - ratio * (anchorX - prevT.x),
      y: anchorY - ratio * (anchorY - prevT.y),
    });
  }, [applyView, minScale, maxScale]);

  const holdRef = useRef(wheelHold);
  useEffect(() => { holdRef.current = wheelHold; });
  const handleWheel = useCallback((e) => {
    // 바깥(조직도 · 스쿼드 탭의 머리 · 탭 줄 접기)이 먼저 받아 막아 둔 휠 · 부르는 쪽이 «지금은 쉬라»고 한 동안의 휠로는 확대하지 않는다.
    // 집기 · Ctrl + 휠은 늘 확대한다(pivit-work PW-3454 · 기획 §5.1 «창 먼저, 그다음 트리» «대상»)
    // 페이지 스크롤만 막은 휠(창을 움직이지 않음)은 확대한다(pivit-work PW-3454 기획서 리뷰)
    const hold = !e.ctrlKey && (isWheelTakenByChrome(e) || !!holdRef.current?.());
    e.preventDefault();
    if (hold) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    zoomAt(e.clientX - rect.left, e.clientY - rect.top, scaleRef.current - e.deltaY * 0.002);
  }, [zoomAt]);

  useEffect(() => {
    if (!wheelZoom) return undefined;
    const el = canvasRef.current;
    if (!el) return undefined;
    el.addEventListener('wheel', handleWheel, { passive: false });
    return () => el.removeEventListener('wheel', handleWheel);
  }, [handleWheel, wheelZoom]);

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
    // 초기 카메라 정렬 등에서 소비 측이 배율/이동을 직접 지정할 때 사용.
    setView: applyView,
  };
}
