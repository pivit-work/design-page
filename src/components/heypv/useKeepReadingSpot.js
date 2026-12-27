import { useEffect } from 'react';

/** 같은 줄에 놓인 글자는 크기가 달라 위쪽 끝이 조금 어긋난다 — 줄 높이의 절반 안이면 한 줄로 본다 */
const sameRow = (a, b) => a.top < b.top + b.height / 2;

/** 절반 넘게 지나간 줄은 읽던 줄이 아니다 — 끝만 남은 줄을 기준으로 잡으면 그 아래 온전히 보이던 줄이 밀려난다 */
const readable = (r, top) => r.height > 0 && (r.top + r.bottom) / 2 > top;

/** 글자 한 덩이에서 top 아래로 처음 보이는 줄 — 그 줄이 몇 번째 글자에서 시작하나(at)와 자리(rect) */
function firstLine(node, top) {
  const range = document.createRange();
  const rectAt = (i) => {
    range.setStart(node, i);
    range.setEnd(node, i + 1);
    return range.getBoundingClientRect();
  };
  range.selectNodeContents(node);
  if (![...range.getClientRects()].some((r) => readable(r, top))) return null;
  // 줄 끝에서 접힌 빈칸은 자리가 없을 수 있다 — 바로 앞 글자의 자리로 본다
  const lineAt = (i) => {
    let k = i;
    while (k > 0 && !rectAt(k).height) k -= 1;
    return rectAt(k);
  };
  // 글자는 뒤로 갈수록 아래 줄에 있다 — 보이는 첫 글자를 반씩 좁혀 찾는다
  let from = 0;
  let to = node.length - 1;
  while (from < to) {
    const mid = (from + to) >> 1;
    if (readable(lineAt(mid), top)) to = mid;
    else from = mid + 1;
  }
  const rect = rectAt(from);
  return readable(rect, top) ? { node, at: from, rect } : null;
}

/**
 * 맨 위에 보이는 글자 줄. 한 줄에 글자가 여럿이면(이름과 값) 먼저 적힌 것(이름).
 * 요소가 아니라 글자를 본다 — 이름 옆 작은 글을 기준으로 잡으면 키울 때 이름이 화면 위로 밀려난다.
 */
export function topTextLine(box) {
  const { top, bottom } = box.getBoundingClientRect();
  const lines = [];
  let highest = null;
  const walk = (el) => {
    for (const c of el.childNodes) {
      if (c.nodeType === Node.TEXT_NODE) {
        const line = c.data.trim() ? firstLine(c, top) : null;
        if (line && line.rect.top < bottom) {
          lines.push(line);
          if (!highest || line.rect.top < highest.top) highest = line.rect;
        }
      } else if (c.nodeType === Node.ELEMENT_NODE && c.getAttribute('aria-hidden') !== 'true') {
        const r = c.getBoundingClientRect();
        // 상자가 없는 칸(`display: contents`)은 높이가 0 이라 안을 본다
        const boxed = r.height > 0;
        if (!boxed || (r.bottom > top + 1 && r.top < (highest ? highest.bottom : bottom))) walk(c);
      }
    }
  };
  walk(box);
  const line = lines.find((l) => sameRow(l.rect, highest));
  if (!line) return null;
  const { node, at, rect } = line;
  return { node, at, past: Math.max(0, top - rect.top) / rect.height, gap: Math.max(0, rect.top - top) };
}

/** 적어 둔 글자 줄이 제자리에서 벗어난 만큼(px) — 그 글자가 화면에 없으면 0 */
export function driftOf(line, box) {
  if (!line || !line.node.isConnected || line.at >= line.node.length) return 0;
  const range = document.createRange();
  range.setStart(line.node, line.at);
  range.setEnd(line.node, line.at + 1);
  const r = range.getBoundingClientRect();
  return r.height > 0 ? r.top + line.past * r.height - line.gap - box.getBoundingClientRect().top : 0;
}

/**
 * 글자 크기를 바꾸거나 화면을 접고 펴서 글 높이가 달라져도 맨 위에 보이던 글자 줄을 그 자리에 둔다(home.policy §2-1 · §2-2).
 * 넘길 때마다 맨 위 글자 줄과 «그 줄의 얼마만큼이 지나갔나»를 적어 두고, 높이가 바뀌면 그만큼 넘긴 자리를 고친다.
 */
export default function useKeepReadingSpot(ref) {
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    let line = null;
    const remember = () => {
      line = box.scrollTop > 0 ? topTextLine(box) : null;
    };
    const restore = () => {
      const off = driftOf(line, box);
      if (Math.abs(off) >= 1) box.scrollTop += off;
    };
    box.addEventListener('scroll', remember, { passive: true });
    const size = new ResizeObserver(restore);
    size.observe(box);
    const text = new MutationObserver(restore);
    text.observe(document.documentElement, { attributes: true, attributeFilter: ['data-heypv-text'] });
    return () => {
      box.removeEventListener('scroll', remember);
      size.disconnect();
      text.disconnect();
    };
  }, [ref]);
}
