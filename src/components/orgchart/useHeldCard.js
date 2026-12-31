import { useCallback, useRef } from 'react';
import { structHoldAxis } from './squadStructureLayout.js';

/** 판 안 위 툴바의 아랫변(위 12 · 높이 36) — 이 위에 선 칸은 툴바에 가려 못 누른다. */
const TOOLBAR_BOTTOM = 48;

/** 노드 카드와 그 아래 «더 보기 / 접기» 칸의 화면 자리. */
function nodeRects(tree, key) {
  const node = [...(tree?.querySelectorAll('[data-node-id]') || [])].find((n) => n.dataset.nodeId === String(key));
  const card = node?.querySelector(':scope > .dept-card');
  if (!card) return null;
  const more = node.querySelector(':scope > .members-list > .sq-struct-more');
  return { card: card.getBoundingClientRect(), moreTop: more?.getBoundingClientRect().top };
}

/** 머리 줄이 접히며 판 위에 둔 여백(useHoldInPlace). */
const padTopOf = (el) => parseFloat(getComputedStyle(el).paddingTop) || 0;

/**
 * 그림의 왼쪽 위를 판 안 `(x, y)` 에 두는 `{ left, top, room, at }` — 둘 스크롤 · 그림 둘레 빈 자리 · 두려던 자리.
 */
export function treePlace(el, tr, zoom, x, y) {
  const treeW = Math.round(tr.offsetWidth * zoom);
  const padTop = padTopOf(el);
  const h = structHoldAxis({ at: x, view: el.offsetWidth, tree: treeW, rest: Math.max(0, (el.clientWidth - treeW) / 2) });
  const v = structHoldAxis({ at: y - padTop, view: el.offsetHeight - padTop, tree: Math.round(tr.offsetHeight * zoom) });
  return { left: h.scroll, top: v.scroll, room: { left: h.before, right: h.after, top: v.before, bottom: v.after }, at: { x, y } };
}

/**
 * 스크롤 막대가 자리를 차지하는 컴퓨터(윈도우)에서는 접으며 막대가 사라져 판 폭이 달라지고, 가운데 선 그림이 막대 폭의 절반만큼 밀린다 —
 * 그린 뒤 1px 넘게 어긋났으면 지금 폭으로 다시 셈한 자리, 맞으면 null.
 */
export function replaceIfOff(el, tr, zoom, { at }) {
  const box = el.getBoundingClientRect();
  const tree = tr.getBoundingClientRect();
  const off = Math.max(Math.abs(tree.left - box.left - at.x), Math.abs(tree.top - box.top - at.y));
  return off >= 1 ? treePlace(el, tr, zoom, at.x, at.y) : null;
}

/**
 * 구조 그림에서 카드 하나를 접고 펼 때 누른 카드를 화면 제자리에 둔다 — 그림 폭이 바뀌면 카드가 옆으로 밀린다
 * (조직도 트리 OrgChartViewport `toggleAnchorRef` 와 같은 규칙 · 기획 §5.4 «보던 자리가 튀면 안 된다» · pivit-work PW-4363).
 * 트리는 이동(translate)이라 되돌리기만 하면 되지만, 이 판은 스크롤이라 그림이 줄면 갈 수 없는 자리가 생긴다 — 모자란 만큼 `room` 으로 비운다.
 *
 *  - `holdCard(key, toggle, onMore)` — 누르기 직전 자리를 재고 `toggle` 을 부른다. `onMore` = «더 보기 / 접기» 칸을 눌렀다.
 *  - `takeHeld(zoom)` — 다시 그린 직후 한 번: treePlace 값. 붙들 카드가 없으면 null.
 */
export default function useHeldCard(treeRef, scrollRef) {
  const held = useRef(null);
  // 붙들려던 자리 — 스크롤은 px 로 반올림돼 누를 때마다 0.5px 까지 어긋난다. 같은 카드를 다시 누르면 어긋난 자리가 아니라
  // 이 자리에서 이어 붙들어, 되풀이해 눌러도 쌓이지 않게 한다.
  const aimed = useRef(null);

  const holdCard = useCallback((key, toggle, onMore = false) => {
    const now = nodeRects(treeRef.current, key);
    const last = aimed.current;
    const off = (axis, at) => (last?.key === key && Math.abs(last[axis] - at) < 1 ? last[axis] : at);
    held.current = now && { key, x: off('x', now.card.left), y: off('y', now.card.top), moreY: onMore ? now.moreTop : undefined };
    aimed.current = held.current;
    toggle();
  }, [treeRef]);

  const takeHeld = useCallback((zoom) => {
    const h = held.current;
    const tr = treeRef.current;
    const el = scrollRef.current;
    held.current = null;
    const now = h && nodeRects(tr, h.key);
    if (!now || !el) return null;
    const box = el.getBoundingClientRect();
    const tree = tr.getBoundingClientRect();
    let top = h.y - (now.card.top - tree.top) - box.top;
    // 길게 내려와 «접기» 칸을 눌렀으면, 카드를 제자리에 두면 그 칸이 판 위로 사라진다 — 그때는 누른 칸을 제자리에 둔다
    if (h.moreY !== undefined && now.moreTop !== undefined) {
      const moreInTree = now.moreTop - tree.top;
      if (top + moreInTree < TOOLBAR_BOTTOM) top = Math.min(padTopOf(el), h.moreY - moreInTree - box.top);
    }
    return treePlace(el, tr, zoom, h.x - (now.card.left - tree.left) - box.left, top);
  }, [treeRef, scrollRef]);

  return { holdCard, takeHeld };
}
