import React, { useState, useRef, useCallback, useEffect, useLayoutEffect, useMemo } from 'react';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import { useOrgEntity } from './orgEntityContext.js';
import {
  ExpandScreenGlyph,
  DownloadSolidGlyph,
  AutoArrangeGlyph,
} from '../shared/lineIcons.jsx';
import usePanZoom, { liveTransform } from '../shared/usePanZoom.js';
import {
  useHoldInPlace, treeWheelAction, isOrgChromeHidden, isOrgChromeMoving, setOrgChromeHidden,
  ORG_TREE_CANVAS_ATTR, ORG_VIEW_ATTR,
} from './orgChrome.js';
import OrgNode from './OrgNode.jsx';
import OrgCanvasFrame, { OrgToolButton, OrgToolbarGroup, OrgZoomButtons, OrgLineStyleToggle, OrgExpandAllToggle } from './OrgCanvasFrame.jsx';
import BezierConnectors from './BezierConnectors.jsx';
import { CollapseContext, PositionsContext } from './contexts.js';
import { saveCollapsed, clearCollapsed, countMovedCards } from './hooks.js';
import exportOrgChartImage from './exportOrgChartImage.js';
import AsOfButton from './AsOfButton.jsx';
import { ISO, toIso, pad2 } from './asOfDate.js';

// 흐린 가지(node.faded)로 가는 연결선 — 카드의 `.oe-dim`(org_entity.css .4)과 같은 값(pivit-work PW-4053 · 법인 정책 §5-1)
const AWAY_OPACITY = 0.4;

/**
 * [전체 접기]가 접는 노드 = **루트를 뺀 모든 하위 조직**. 회사 카드와 최상위 조직 카드만 남는다.
 *
 * 2026-10-10 까지는 이것이 첫 화면이었다(PW-63). 2026-10-11 기획서 개정으로 첫 화면은
 * 전체 펼침이 됐고 이 모양은 «전체 접기»의 결과로 남았다(PW-1952 · §5.4 「초기 펼침 범위」).
 *
 * **사람만 있는 조직도 접는다** — 하위 조직만 세면 사람만 있는 최상위 조직이 펼쳐진 채
 * 열려, 기획서의 「회사 카드 + 최상위 조직 카드까지 · 그 안은 접힘」과 어긋난다
 * (pivit-specs org-chart-public-card-spec.md §5.4 · TC-ORG-105).
 */
export function collapsedBelowRoot(root) {
  const ids = new Set();
  const walk = (node) => {
    if (!node?.children?.length) return;
    for (const child of node.children) {
      if (child.children?.length || child.members?.length || child.memberCount > 0) ids.add(child.id);
      walk(child);
    }
  };
  walk(root);
  return ids;
}

/**
 * OrgChartViewport — 조직도를 **그리는 자리** (캔버스 + 툴바). Figma 16596:48857 (2026-10-25 개정).
 *
 * `OrgChartCanvas` 가 데이터·접힘·연결선 모양·보이는 양 같은 상태를 갖고, 이 부품은 그것을
 * 받아 한 뷰포트에 그린다. 같은 상태를 두 곳에 그릴 수 있어서 떼어 냈다 — 페이지 안의 캔버스와
 * «전체 화면»(17755:26946) 창이 같은 트리·같은 접힘을 본다. 팬·줌은 뷰포트마다 따로다.
 *
 * 툴바 (캔버스 안쪽 위 16px):
 *  - 왼쪽(17755:26880): 보이는 정보 양 세그먼트(전체 · 리더만 · 인원수만) + 기준일 버튼(날짜 고르기)
 *  - 오른쪽(17755:26881): 확대 · 축소 · 연결선 모양 토글 · 자동 정렬(PW-2347) · 전체 펼치기/접기 토글 · 「이미지로 다운」
 *    그리고 30px 띄워 «전체 화면» 버튼. 토글 둘은 **지금 상태의 아이콘**을 보인다 —
 *    직각이면 꺾인 모서리(17755:26882), 곡선이면 둥근 모서리(17755:26938);
 *    펼쳐져 있으면 모으기(17755:26898), 접혀 있으면 펼치기(17755:26941).
 */
export default function OrgChartViewport({
  orgData,
  collapsedIds,
  setCollapsedIds,
  collapseKey,
  resetPositions,
  lineStyle,
  onLineStyleChange,
  density,
  onDensityChange,
  asOf,
  highlight,
  icons,
  baseUrl = '',
  editMode = false,
  adminMode = false,
  showGrade = false,
  L,
  lineStyleLabel,
  onDownloadImage,
  onExpandView,
  expanded = false,
  // 왼쪽 툴바 맨 앞에 서는 것 — 페이지 캔버스의 트리/리스트 전환(17788:33262). 전체 화면 창은 안 넘긴다.
  toolbarLeading,
  // toolbars=false — 캔버스 안 툴바 둘을 그리지 않는다. 버튼을 화면 머리에 따로 두는 곳(어드민 As Of 조직도 ·
  // pivit-work PW-1998)이 쓴다. 트리·카드·연결선·끌기·확대는 그대로다.
  toolbars = true,
  // onInnerElement(el) — 트리 요소(canvas-inner)를 호스트에 알린다. 머리 버튼으로 이미지를 뜰 때 쓴다(PW-1998).
  onInnerElement,
  // fitKey — 값이 바뀌면 첫 화면 위치로 다시 맞춘다. 호스트가 펼침을 한꺼번에 바꿀 때(전체 펼치기·접기) 넘긴다.
  fitKey,
  // focusTarget — { el, seq }. 값이 바뀌면 그 요소(카드)를 캔버스 가운데로 옮긴다. 배율은 그대로.
  // 캔버스는 스크롤이 아니라 이동(translate)으로 움직여 브라우저 scrollIntoView 가 닿지 않는다
  // (pivit-work PW-2349 조직도 미리 보기 «바뀌는 사람» 누르기).
  focusTarget,
  // pageView — 조직도 탭 페이지의 트리 캔버스(전체 화면 창 · 어드민 미리보기 · 구성원 화면 트리는 아니다).
  // 화면 끝까지 차는 자리(.org-view-canvas)에 서고, 휠은 «창 먼저, 그다음 트리»(orgChrome.js · pivit-work PW-3314)를 따른다 —
  // 확대 · 축소는 [+] · [−] 와 Ctrl + 휠(트랙패드 집기)로.
  pageView = false,
  // refitOnDataChange=false — orgData 가 새 객체여도 첫 화면 위치로 돌아가지 않는다. 호스트가 펼친 조직의 사람을
  // 그때 받아 orgData 를 다시 지을 때(pivit-work PW-1137) 보던 자리가 튀지 않게. 기본 true(지금처럼 다시 맞춘다).
  refitOnDataChange = true,
  // focusMember — { id, key }. 주소로 지목한 사람(pivit-work PW-1137 · 기획 §9-0). 그 사람 카드가 그려지면(펼친 조직의 사람을
  // 받은 뒤일 수 있다) key 마다 한 번 화면 가운데로 옮긴다. 배율은 그대로. onFocusDismiss — 끌기 · 다른 카드 · 빈 곳을
  // 누르면 부른다(강조를 끈다). 둘 다 안 주면 지금과 같다.
  focusMember,
  onFocusDismiss,
}) {
  const entityPicker = useOrgEntity()?.picker ?? null;
  const canvasInnerRef = useRef(null);
  const setInnerRef = useCallback((el) => {
    canvasInnerRef.current = el;
    onInnerElement?.(el);
  }, [onInnerElement]);
  // 배지로 한 조직을 여닫으면 트리 폭이 바뀌고, 트리는 가운데 정렬이라 화면 전체가 옆으로 밀린다
  // (브라우저 실측: 최상위 조직 하나를 접자 632px 튀었다). 기획서는 «보던 자리가 튀면 안 된다» —
  // 누른 카드의 화면 위치를 재 두었다가, 다시 그린 직후 그만큼 이동값을 되돌린다(§5.4 「첫 화면 위치」).
  const toggleAnchorRef = useRef(null);
  const findDeptCard = useCallback((id) => {
    const inner = canvasInnerRef.current;
    if (!inner) return null;
    const node = [...inner.querySelectorAll('[data-node-id]')].find(el => el.dataset.nodeId === String(id));
    return node?.querySelector(':scope > .dept-card') ?? null;
  }, []);

  const isCollapsed = useCallback((id) => collapsedIds.has(id), [collapsedIds]);
  const toggleCollapse = useCallback((id) => {
    const rect = findDeptCard(id)?.getBoundingClientRect();
    toggleAnchorRef.current = rect ? { id, left: rect.left, top: rect.top } : null;
    setCollapsedIds(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      saveCollapsed(collapseKey, next);
      return next;
    });
  }, [collapseKey, findDeptCard, setCollapsedIds]);
  const collapseContext = useMemo(
    () => ({ isCollapsed, toggleCollapse }),
    [isCollapsed, toggleCollapse],
  );

  // 전체 펼치기/접기 토글 — 접을 수 있는 하위 조직이 모두 접혀 있으면 «접힘»(누르면 펼친다).
  const belowRoot = useMemo(() => collapsedBelowRoot(orgData), [orgData]);
  const allCollapsed = belowRoot.size > 0 && [...belowRoot].every((id) => collapsedIds.has(id));

  const chromeWheel = pageView && !expanded;
  const { canvasRef, scale, translate, isDragging, canvasProps, zoomIn, zoomOut, setView, zoomAt, isLive, shiftLive } = usePanZoom({
    ignoreSelector: '.org-toolbar, .member-node, .dept-card',
    wheelZoom: !chromeWheel,
    anchorSelector: '.dept-card, .member-node',
  });

  // 첫 화면 위치 — 회사 카드를 캔버스 가로 가운데 · 맨 위에 둔다. **줌 배율은 바꾸지 않는다**
  // (pivit-specs §5.4 「첫 화면 위치」 2026-10-11). 트리는 canvas-inner 안에서
  // justify-content:center 로 가운데 정렬되므로, 전체 펼침이면 트리가 뷰포트보다 넓어
  // translate 0 에서는 회사 카드가 오른쪽 끝(툴바 밑)에 걸린다.
  // 마운트 후(레이아웃·커넥터 안정화 대기) 한 번 맞추고, 전체 펼치기·접기 직후에도 다시 맞춘다 —
  // nonce 를 올려 effect 를 한 번 더 태운다. 배지로 한 조직을 여닫을 때는 맞추지 않는다(보던 자리가 튀면 안 된다).
  // 지금 배율·이동값은 ref 로 읽는다 — effect 의존성에 넣으면 끌 때마다 다시 맞춰 버린다.
  const viewRef = useRef({ scale, translate });
  // 집는 중에는 화면 값이 상태보다 앞서 있다(아래 집기에서 바로 적는다) — 다른 까닭의 다시 그리기가 옛 상태로 되돌리지 않게 한다
  useEffect(() => { if (!isLive()) viewRef.current = { scale, translate }; }, [scale, translate, isLive]);

  // 창이 움직여도 트리는 화면 제자리 (§5.1) — 캔버스 윗변이 올라간 만큼 트리를 내려 놓는다. 배율 그대로 · 멈춘 뒤 다시 맞추지 않음
  // 매 프레임 React 로 트리 전체를 다시 그리면 한두 프레임 늦어 창이 움직이는 동안 트리가 60px 가까이 끌려갔다(로컬 1440×900 실측) —
  // 이동 상자(data-canvas-pan)에 바로 쓰고, 움직임이 멎으면(80ms) 한 번만 상태로 넘긴다
  const commitTimer = useRef(0);
  useEffect(() => () => clearTimeout(commitTimer.current), []);
  const holdTree = useCallback((dy) => {
    // 집는 중(PW-3726)이면 판 훅의 값에 더한다 — 확대가 멎어 상태로 넘길 때 이 이동도 함께 넘어간다
    if (isLive()) {
      viewRef.current = shiftLive(0, dy);
      return;
    }
    const { scale: s, translate: t } = viewRef.current;
    const next = { x: t.x, y: t.y + dy };
    viewRef.current = { scale: s, translate: next };
    const pan = canvasRef.current?.querySelector(':scope > [data-canvas-pan]');
    if (pan) pan.style.transform = liveTransform(next, pan);
    clearTimeout(commitTimer.current);
    commitTimer.current = setTimeout(() => {
      commitTimer.current = 0;
      setView(viewRef.current.scale, viewRef.current.translate);
    }, 80);
  }, [setView, canvasRef, isLive, shiftLive]);
  // 끌기 · 확대가 시작되기 전에 아직 안 넘긴 이동을 넘긴다 — 판 훅(usePanZoom)은 자기 값에서 출발한다
  const flushHold = useCallback(() => {
    if (!commitTimer.current) return;
    clearTimeout(commitTimer.current);
    commitTimer.current = 0;
    setView(viewRef.current.scale, viewRef.current.translate);
  }, [setView]);
  useHoldInPlace(canvasRef, holdTree, { enabled: chromeWheel });

  // «창 먼저, 그다음 트리» (§5.1) — 트리 캔버스 안의 휠. 판정은 treeWheelAction(orgChrome.js) 한 곳
  useEffect(() => {
    if (!chromeWheel) return undefined;
    const area = canvasRef.current;
    if (!area) return undefined;
    const onWheel = (e) => {
      e.preventDefault();
      const rect = area.getBoundingClientRect();
      if (e.ctrlKey) {   // 트랙패드 집기 · Ctrl + 휠 — 확대 · 축소(가리킨 자리 그대로)
        flushHold();
        // 화면에 아직 안 그린 배율에서 이어 센다 — 한 프레임에 집기 이벤트가 여럿 와도 버리지 않는다(PW-3726)
        viewRef.current = zoomAt(e.clientX - rect.left, e.clientY - rect.top, (s) => s - e.deltaY * 0.002, { live: true });
        return;
      }
      const inner = canvasInnerRef.current;
      if (!inner) return;
      const ir = inner.getBoundingClientRect();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? rect.height : 1;
      const act = treeWheelAction({
        deltaY: e.deltaY * unit,
        deltaX: e.deltaX * unit,
        hidden: isOrgChromeHidden(),
        moving: isOrgChromeMoving(),
        areaTop: rect.top,
        areaBottom: rect.bottom,
        innerTop: ir.top,
        innerBottom: ir.bottom,
      });
      if (act.type === 'hide') setOrgChromeHidden(true);
      else if (act.type === 'show') setOrgChromeHidden(false);
      else if (act.type === 'scroll') holdTree(act.dy);
    };
    area.addEventListener('wheel', onWheel, { passive: false });
    return () => area.removeEventListener('wheel', onWheel);
  }, [chromeWheel, canvasRef, zoomAt, holdTree, flushHold]);
  useLayoutEffect(() => {
    const anchor = toggleAnchorRef.current;
    if (!anchor) return;
    toggleAnchorRef.current = null;
    const rect = findDeptCard(anchor.id)?.getBoundingClientRect();
    if (!rect) return;
    const dx = anchor.left - rect.left;
    const dy = anchor.top - rect.top;
    if (!dx && !dy) return;
    const { scale: s, translate: t } = viewRef.current;
    setView(s, { x: Math.round(t.x + dx), y: Math.round(t.y + dy) });
  }, [collapsedIds, setView, findDeptCard]);
  const didCenterRef = useRef(false);
  const [fitNonce, setFitNonce] = useState(0);
  const refitView = useCallback(() => {
    didCenterRef.current = false;
    setFitNonce(n => n + 1);
  }, []);
  useEffect(() => { if (refitOnDataChange) didCenterRef.current = false; }, [orgData, refitOnDataChange]);
  const fitKeyRef = useRef(fitKey);
  useEffect(() => {
    if (fitKeyRef.current === fitKey) return;
    fitKeyRef.current = fitKey;
    refitView();
  }, [fitKey, refitView]);
  useEffect(() => {
    if (didCenterRef.current) return;
    const area = canvasRef.current;
    const inner = canvasInnerRef.current;
    if (!area || !inner) return;
    let raf = 0;
    const timer = setTimeout(() => {
      raf = requestAnimationFrame(() => {
        // root(회사) 노드의 카드를 뷰포트 가로 중앙에 맞춘다. 트리는 비대칭이라
        // 콘텐츠 폭의 절반이 아니라 root 카드 실제 위치를 기준으로 보정해야 한다.
        // 그사이 지목한 사람 카드로 옮겼으면(focusMember) 덮어쓰지 않는다
        if (didCenterRef.current) return;
        const rootDept = inner.querySelector(':scope > .org-node > .dept-card');
        if (!rootDept) return;
        const areaRect = area.getBoundingClientRect();
        const innerRect = inner.getBoundingClientRect();
        const deptRect = rootDept.getBoundingClientRect();
        if (!areaRect.width || !deptRect.width) return;

        // 재는 좌표는 지금 화면(배율·이동이 걸린 뒤)이다. 배율은 그대로 두고 이동만 그 차이만큼
        // 옮기면 된다 — 이동은 바깥 상자(배율 밖)에 걸려 화면 좌표에 그대로 더해진다(OrgCanvasFrame).
        const { scale: s, translate: t } = viewRef.current;
        const areaCenterX = areaRect.left + areaRect.width / 2;
        const deptCenterX = deptRect.left + deptRect.width / 2;
        setView(s, {
          x: Math.round(t.x + areaCenterX - deptCenterX),
          y: Math.round(t.y + areaRect.top - innerRect.top),
        });
        didCenterRef.current = true;
      });
    }, 160);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [orgData, fitNonce, setView, canvasRef]);

  useEffect(() => {
    const el = focusTarget?.el;
    const area = canvasRef.current;
    if (!el || !area) return;
    // 펼침으로 다시 그린 뒤에 잰다 — 첫 화면 맞추기와 같은 이유로 한 프레임 기다린다.
    const raf = requestAnimationFrame(() => {
      if (!el.isConnected) return;
      const areaRect = area.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      if (!areaRect.width || !elRect.width) return;
      const { scale: s, translate: t } = viewRef.current;
      setView(s, {
        x: Math.round(t.x + (areaRect.left + areaRect.width / 2) - (elRect.left + elRect.width / 2)),
        y: Math.round(t.y + (areaRect.top + areaRect.height / 2) - (elRect.top + elRect.height / 2)),
      });
      // 첫 화면 맞추기가 아직 안 돌았으면 뒤에 덮어쓰지 않게 막는다.
      didCenterRef.current = true;
    });
    return () => cancelAnimationFrame(raf);
  }, [focusTarget, setView, canvasRef]);

  // highlight.focusId — 그 조직 카드로 화면을 옮긴다(pivit-work PW-3939 법인 탭 ① 조직 줄 누름).
  // 가는 길에 접힌 카드가 있으면 펼치고, 첫 화면 맞추기(160ms) 뒤에 옮긴다. 배율은 그대로.
  const focusId = highlight?.focusId ?? null;
  const focusPath = highlight?.unitIds;
  useEffect(() => {
    if (!focusId) return undefined;
    const path = (focusPath ?? []).filter((id) => id !== focusId);
    setCollapsedIds((prev) => {
      if (!path.some((id) => prev.has(id))) return prev;
      const next = new Set(prev);
      path.forEach((id) => next.delete(id));
      return next;
    });
    let raf = 0;
    const timer = setTimeout(() => {
      raf = requestAnimationFrame(() => {
        const el = findDeptCard(focusId);
        const area = canvasRef.current;
        if (!el || !area) return;
        const areaRect = area.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        if (!areaRect.width || !elRect.width) return;
        const { scale: s, translate: t } = viewRef.current;
        setView(s, {
          x: Math.round(t.x + (areaRect.left + areaRect.width / 2) - (elRect.left + elRect.width / 2)),
          y: Math.round(t.y + (areaRect.top + areaRect.height / 3) - (elRect.top + elRect.height / 2)),
        });
        didCenterRef.current = true;
      });
    }, 240);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [focusId, focusPath, orgData, findDeptCard, setView, setCollapsedIds, canvasRef]);

  // 주소로 지목한 사람 카드를 가운데로 — 펼침 · 사람 받기로 다시 그릴 때마다 찾아 보고, 찾으면 key 마다 한 번만 옮긴다.
  // 첫 화면 맞추기와 같은 까닭(레이아웃 · 연결선이 자리 잡기)으로 조금 기다렸다 잰다.
  const placedFocusRef = useRef(null);
  const memberFocusId = focusMember?.id ?? null;
  const memberFocusKey = focusMember?.key ?? null;
  useEffect(() => {
    if (memberFocusKey == null || placedFocusRef.current === memberFocusKey) return undefined;
    const area = canvasRef.current;
    const inner = canvasInnerRef.current;
    if (!area || !inner) return undefined;
    let raf = 0;
    const timer = setTimeout(() => {
      raf = requestAnimationFrame(() => {
        const el = [...inner.querySelectorAll('.member-node[data-member-id]')]
          .find((node) => node.dataset.memberId === String(memberFocusId) && !node.closest('[data-faded="true"]'));
        if (!el) return;
        const areaRect = area.getBoundingClientRect();
        const elRect = el.getBoundingClientRect();
        if (!areaRect.width || !elRect.width) return;
        const { scale: s, translate: t } = viewRef.current;
        setView(s, {
          x: Math.round(t.x + (areaRect.left + areaRect.width / 2) - (elRect.left + elRect.width / 2)),
          y: Math.round(t.y + (areaRect.top + areaRect.height / 2) - (elRect.top + elRect.height / 2)),
        });
        placedFocusRef.current = memberFocusKey;
        didCenterRef.current = true;
      });
    }, 160);
    return () => { clearTimeout(timer); cancelAnimationFrame(raf); };
  }, [memberFocusKey, memberFocusId, orgData, collapsedIds, setView, canvasRef]);
  // 강조 끄기 — 지목한 카드 밖을 누르면(끌기 시작 · 다른 카드 · 빈 곳). 툴바 버튼은 빼고.
  const dismissFocusOn = (e) => {
    if (memberFocusKey == null || !onFocusDismiss) return;
    const target = e.target;
    if (target?.closest?.('.org-toolbar')) return;
    const card = target?.closest?.('.member-node[data-member-id]');
    if (card && card.dataset.memberId === String(memberFocusId)) return;
    onFocusDismiss();
  };

  // 전체 펼치기 — 접힘을 비우고 기억도 지우고, 끌어 옮긴 카드도 제자리로.
  // 전체 접기 — 회사·최상위 조직 카드만 남기고 그 상태를 기억한다.
  // 둘 다 연결선 모양·줌 배율은 그대로 둔다(§5.4 「전체 펼치기·접기」).
  const expandAll = () => {
    resetPositions?.();
    setCollapsedIds(new Set());
    clearCollapsed(collapseKey);
    refitView();
  };
  const collapseAll = () => {
    const next = collapsedBelowRoot(orgData);
    setCollapsedIds(next);
    saveCollapsed(collapseKey, next);
    refitView();
  };
  // 자동 정렬 — 끌어 옮긴 위치만 지우고 첫 화면 위치로. 접힘·연결선·줌·보이는 양은 그대로(§5.4-D).
  // 흐린 버튼은 툴팁이 떠야 해서 disabled 대신 aria-disabled 라, 여기서 무동작으로 막는다.
  const positionsCtx = React.useContext(PositionsContext);
  const movedCount = useMemo(() => countMovedCards(orgData, positionsCtx?.positions), [orgData, positionsCtx?.positions]);
  const autoArrange = () => {
    if (!movedCount) return;
    resetPositions?.();
    refitView();
  };

  // 기준일 — 버튼·달력은 리스트 탭과 같은 AsOfButton 이다. 여기서는 내려받는 파일 이름에만 값을 쓴다.
  const asOfValid = !!asOf?.value && ISO.test(asOf.value);

  // 「이미지로 다운」 — 호스트가 `onDownloadImage` 를 주면 그것을, 아니면 여기서 바로 JPG 로 뜬다.
  // 뜨는 동안(글꼴·아바타 받기) 버튼을 잠근다 — 두 번 눌러 두 장 받지 않게.
  const [exporting, setExporting] = useState(false);
  const downloadImage = async () => {
    const element = canvasInnerRef.current;
    if (onDownloadImage) { onDownloadImage({ element, orgData }); return; }
    if (exporting || !element) return;
    setExporting(true);
    try {
      // 이름: 「조직도_2026-04-10_14-32-05」 — 날짜는 보고 있는 기준일(없으면 오늘), 시각은 내려받은 지금.
      const now = new Date();
      const date = asOfValid ? asOf.value : toIso(now);
      const time = `${pad2(now.getHours())}-${pad2(now.getMinutes())}-${pad2(now.getSeconds())}`;
      await exportOrgChartImage({ element, fileName: L('org.imageFileName', { date, time }) });
    } finally {
      setExporting(false);
    }
  };

  const densityItems = [
    { value: 'all', label: L('org.density.all'), testId: 'org-density-all' },
    { value: 'leaders', label: L('org.density.leaders'), testId: 'org-density-leaders' },
    { value: 'count', label: L('org.density.count'), testId: 'org-density-count' },
  ];

  // 카드 드래그가 화면 좌표를 캔버스 로컬 좌표로 되돌릴 때 쓰는 배율(PW-248)은 뷰포트마다 다르다 —
  // 바깥(OrgChartCanvas)의 위치 상태에 이 뷰포트의 배율만 얹어 다시 내린다.
  const positionsValue = useMemo(() => ({ ...positionsCtx, scale }), [positionsCtx, scale]);

  return (
    <PositionsContext.Provider value={positionsValue}>
    <CollapseContext.Provider value={collapseContext}>
      <OrgCanvasFrame
        canvasRef={canvasRef}
        canvasProps={{
          ...(chromeWheel ? {
            ...canvasProps,
            onMouseDown: (e) => { flushHold(); canvasProps.onMouseDown(e); },
            [ORG_VIEW_ATTR]: '',
            [ORG_TREE_CANVAS_ATTR]: '',
          } : canvasProps),
          ...(memberFocusKey != null && onFocusDismiss ? { onMouseDownCapture: dismissFocusOn } : {}),
        }}
        isDragging={isDragging}
        scale={scale}
        translate={translate}
        innerRef={setInnerRef}
        className={expanded ? 'is-expanded' : chromeWheel ? 'org-view-canvas' : ''}
        testId={expanded ? 'org-canvas-expanded' : 'org-canvas'}
        // 왼쪽 툴바 — (트리/리스트) · 보이는 정보 양 · 기준일 (Figma 17755:26880 · 17788:33261)
        toolbarLeft={toolbars && (<>
          {/* 법인 고르기 — 툴바 맨 왼쪽(pivit-work PW-3939 · 정책 §5). 법인이 하나면 없다 */}
          {entityPicker}
          {toolbarLeading}
          <SegmentedControl
            className="org-density"
            items={densityItems}
            value={density}
            onChange={onDensityChange}
            ariaLabel={L('org.density')}
          />
          {asOf && <AsOfButton asOf={asOf} L={L} />}
        </>)}
        // 오른쪽 툴바 — 확대·축소·연결선·펼침·이미지 + 전체 화면 (Figma 17755:26881 · 17755:26946)
        toolbarRight={toolbars && (<>
          <OrgToolbarGroup>
            <OrgZoomButtons onZoomIn={zoomIn} onZoomOut={zoomOut} icons={icons} baseUrl={baseUrl} L={L} />
            {/* 연결선 모양 토글 — 아이콘은 «지금» 모양을 그린다(어드민 조직단위 설정과 같다 · PW-1820). */}
            <OrgLineStyleToggle lineStyle={lineStyle} onChange={onLineStyleChange} label={lineStyleLabel} L={L} />
            {/* 자동 정렬 — 연결선 모양 바로 다음 · 펼치기/접기 앞(pivit-specs §5.4-D · PW-2347). */}
            <OrgToolButton
              label={L('org.autoArrangeLabel')}
              title={L(movedCount ? 'org.autoArrange' : 'org.autoArrangeEmpty')}
              aria-disabled={movedCount ? undefined : 'true'}
              data-action="auto-arrange"
              onClick={autoArrange}
            >
              <AutoArrangeGlyph size={20} />
            </OrgToolButton>
            {/* 전체 펼치기/접기 토글 — 속성은 «누르면 할 일»을 적는다. */}
            <OrgExpandAllToggle allCollapsed={allCollapsed} onExpandAll={expandAll} onCollapseAll={collapseAll} L={L} />
            <button
              type="button"
              className="org-tool-btn has-label"
              onClick={downloadImage}
              disabled={exporting || undefined}
              aria-busy={exporting || undefined}
              data-action="download-image"
            >
              <DownloadSolidGlyph size={20} />
              <span>{L('org.downloadImage')}</span>
            </button>
          </OrgToolbarGroup>
          {onExpandView && (
            <OrgToolButton label={L('org.expandView')} onClick={onExpandView} data-action="expand-view">
              <ExpandScreenGlyph size={20} />
            </OrgToolButton>
          )}
        </>)}
      >
        <BezierConnectors containerRef={canvasInnerRef} scale={scale} lineStyle={lineStyle} highlightIds={highlight?.unitIds} fadedOpacity={AWAY_OPACITY} />
        <OrgNode node={orgData} showWorkHours={true} showVacation={true} editMode={editMode} adminMode={adminMode} showGrade={showGrade} density={density} baseUrl={baseUrl} />
      </OrgCanvasFrame>
    </CollapseContext.Provider>
    </PositionsContext.Provider>
  );
}
