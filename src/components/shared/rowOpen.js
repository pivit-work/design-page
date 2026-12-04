import { useCallback, useRef } from 'react';
import { isEnterKey } from './enterKey.js';

/**
 * 어드민 표 «줄 전체가 상세를 여는» 줄 속성 (admin-spec §7.1 · PW-3451).
 *
 *  - 줄 안의 버튼·링크·체크박스·토글·⋯ 를 누르면 그것만 동작하고 줄은 열리지 않는다.
 *  - 글자를 끌어 고르는 동안에도 열지 않는다.
 *  - Tab 으로 줄에 초점이 가고 Enter 로 연다(한글 조합 확정 Enter 는 세지 않는다).
 *  - 닫으면 초점이 열었던 줄로 돌아온다(`useRowFocusReturn`).
 *
 * 앱의 frontend/src/components/admin/rowOpen.ts 와 같은 값이다 — 패키지는 앱을 import 할 수 없어 따로 둔다.
 */

/** 줄 안에서 «그 자리의 동작»을 가진 요소 — 이걸 누르면 줄은 열리지 않는다. */
export const ROW_SKIP_SELECTOR = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  'label',
  'summary',
  '[role="button"]',
  '[role="switch"]',
  '[role="checkbox"]',
  '[role="menuitem"]',
  '[role="link"]',
  '[data-row-skip]',
].join(',');

/** 눌린 자리가 줄 안의 버튼·링크 같은 «그 자리 동작»이면 true. 줄 자체는 세지 않는다. */
export function isInsideRowControl(target, row) {
  if (typeof Element === 'undefined' || !(target instanceof Element)) return false;
  // 포털(드롭다운·창)로 그려진 자식은 DOM 으로는 줄 밖이지만 React 이벤트는 줄까지 올라온다.
  if (!row.contains(target)) return true;
  const hit = target.closest(ROW_SKIP_SELECTOR);
  return hit != null && hit !== row && row.contains(hit);
}

function hasTextSelection() {
  if (typeof window === 'undefined' || typeof window.getSelection !== 'function') return false;
  const sel = window.getSelection();
  return sel != null && !sel.isCollapsed && sel.toString().length > 0;
}

/** `RosterTable` 의 `rowProps` 가 돌려줄 줄 속성. `onOpen(rowElement)`. */
export function rowOpenProps({ onOpen, selected, testId, rowKey, label }) {
  return {
    onClick: (e) => {
      const row = e.currentTarget;
      if (isInsideRowControl(e.target, row)) return;
      if (hasTextSelection()) return;
      onOpen(row);
    },
    onKeyDown: (e) => {
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        // ↑·↓ 로 줄을 옮긴다(§7.1 «키보드») — 같은 표의 줄끼리만
        if (isInsideRowControl(e.target, e.currentTarget) || e.target !== e.currentTarget) return;
        const rows = Array.from(e.currentTarget.parentElement?.querySelectorAll(':scope > [data-row-key]') ?? []);
        const next = rows[rows.indexOf(e.currentTarget) + (e.key === 'ArrowDown' ? 1 : -1)];
        if (next) {
          e.preventDefault();
          next.focus();
        }
        return;
      }
      if (!isEnterKey(e) || e.defaultPrevented) return;
      if (isInsideRowControl(e.target, e.currentTarget)) return;
      e.preventDefault();
      onOpen(e.currentTarget);
    },
    tabIndex: 0,
    'aria-selected': selected ? true : undefined,
    'aria-label': label,
    'data-selected': selected ? 'true' : undefined,
    'data-row-key': rowKey,
    'data-testid': testId,
    style: selected ? { background: 'var(--bg-secondary)', cursor: 'pointer' } : { cursor: 'pointer' },
  };
}

/**
 * 창·서랍을 닫으면 초점이 열었던 줄로 돌아온다. `remember(row)` 를 열 때, `restore()` 를 닫은 뒤에 부른다.
 * 줄 요소가 다시 그려져 바뀌었으면 `data-row-key` 로 다시 찾는다.
 */
export function useRowFocusReturn(scope) {
  const last = useRef({ el: null, key: null });
  const remember = useCallback((row) => {
    last.current = { el: row, key: row?.getAttribute?.('data-row-key') ?? null };
  }, []);
  const restore = useCallback(() => {
    const { el, key } = last.current;
    const root = (scope && scope()) || document;
    const target = el && el.isConnected
      ? el
      : key
        ? root.querySelector(`[data-row-key="${CSS.escape(key)}"]`)
        : null;
    // 서랍이 닫히며 초점을 되돌리는 틈을 지난 뒤에 준다.
    if (target) window.setTimeout(() => target.focus(), 0);
  }, [scope]);
  return { remember, restore };
}

/** 급한 것 먼저 정렬해 앞 `limit` 개와 나머지를 가른다. 항목: `{ key, node, text, urgent? }` */
export function capBadges(items, limit = 2) {
  const ordered = [...items.filter((i) => i.urgent), ...items.filter((i) => !i.urgent)];
  return { shown: ordered.slice(0, limit), rest: ordered.slice(limit) };
}
