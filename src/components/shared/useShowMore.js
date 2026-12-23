import { useState } from 'react';

/**
 * 긴 목록을 앞 20줄부터 보이고 [더 보기]로 20줄씩 잇는다. 목록은 이미 다 받아 둔 것이고 그리는 줄만 줄인다.
 *
 * @param {Array} items
 * @param {number} [keepIndex] 꼭 보여야 하는 줄의 차례 — 알림 · 주소로 열린 줄이 뒤에 있어도 거기까지 편다
 * @returns {{ shown: Array, hasMore: boolean, showMore: () => void }}
 */
export const SHOW_STEP = 20;

export default function useShowMore(items, keepIndex = -1) {
  const [pages, setPages] = useState(1);
  const count = Math.max(pages, Math.ceil((keepIndex + 1) / SHOW_STEP)) * SHOW_STEP;
  return {
    shown: items.slice(0, count),
    hasMore: items.length > count,
    showMore: () => setPages(count / SHOW_STEP + 1),
  };
}
