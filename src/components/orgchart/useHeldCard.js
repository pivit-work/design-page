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

/**
 * 구조 그림에서 카드 하나를 접고 펼 때 누른 카드를 화면 제자리에 둔다 — 그림 폭이 바뀌면 카드가 옆으로 밀린다
 * (조직도 트리 OrgChartViewport `toggleAnchorRef` 와 같은 규칙 · 기획 §5.4 «보던 자리가 튀면 안 된다» · pivit-work PW-4363).
 * 트리는 이동(translate)이라 되돌리기만 하면 되지만, 이 판은 스크롤이라 그림이 줄면 갈 수 없는 자리가 생긴다 — 모자란 만큼 `room` 으로 비운다.
 *
 *  - `holdCard(key, toggle, onMore)` — 누르기 직전 자리를 재고 `toggle` 을 부른다. `onMore` = «더 보기 / 접기» 칸을 눌렀다.
 *  - `takeHeld(zoom)` — 다시 그린 직후 한 번: `{ left, top, room }`(둘 스크롤 · 그림 둘레 빈 자리). 붙들 카드가 없으면 null.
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
    const padTop = parseFloat(getComputedStyle(el).paddingTop) || 0; // 머리 줄이 접히며 둔 여백(useHoldInPlace)
    const treeW = Math.round(tr.offsetWidth * zoom);
    let top = h.y - (now.card.top - tree.top) - box.top;
    // 길게 내려와 «접기» 칸을 눌렀으면, 카드를 제자리에 두면 그 칸이 판 위로 사라진다 — 그때는 누른 칸을 제자리에 둔다
    if (h.moreY !== undefined && now.moreTop !== undefined) {
      const moreInTree = now.moreTop - tree.top;
      if (top + moreInTree < TOOLBAR_BOTTOM) top = Math.min(padTop, h.moreY - moreInTree - box.top);
    }
    const x = structHoldAxis({
      at: h.x - (now.card.left - tree.left) - box.left,
      view: el.offsetWidth,
      tree: treeW,
      rest: Math.max(0, (el.clientWidth - treeW) / 2),
    });
    const y = structHoldAxis({ at: top - padTop, view: el.offsetHeight - padTop, tree: Math.round(tr.offsetHeight * zoom) });
    return { left: x.scroll, top: y.scroll, room: { left: x.before, right: x.after, top: y.before, bottom: y.after } };
  }, [treeRef, scrollRef]);

  return { holdCard, takeHeld };
}
