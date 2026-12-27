import { useEffect } from 'react';

/** 절반 넘게 지나간 줄은 읽던 줄이 아니다 — 끝만 남은 줄을 기준으로 잡으면 그 아래 온전히 보이던 줄이 밀려난다 */
const readable = (r, top) => r.height > 0 && (r.top + r.bottom) / 2 > top;
/** 위쪽이 잘리지 않고 온전히 보이는 줄 */
const whole = (r, top) => r.height > 0 && r.top > top - 1;
/** 같은 줄에 놓인 글자는 크기가 달라 위쪽 끝이 조금 어긋난다 — 줄 높이의 절반 안이면 한 줄로 본다 */
const sameRow = (a, b) => a.top < b.top + b.height / 2;

function charRect({ node, at }) {
  const range = document.createRange();
  range.setStart(node, at);
  range.setEnd(node, at + 1);
  return range.getBoundingClientRect();
}

/** 글자 한 덩이에서 seen 을 채우는 첫 줄 — 그 줄이 몇 번째 글자에서 시작하나(at)와 자리(rect) */
function firstLine(node, top, seen) {
  const range = document.createRange();
  range.selectNodeContents(node);
  if (![...range.getClientRects()].some((r) => seen(r, top))) return null;
  // 줄 끝에서 접힌 빈칸은 자리가 없을 수 있다 — 바로 앞 글자의 자리로 본다
  const lineAt = (i) => {
    let k = i;
    while (k > 0 && !charRect({ node, at: k }).height) k -= 1;
    return charRect({ node, at: k });
  };
  // 글자는 뒤로 갈수록 아래 줄에 있다 — 보이는 첫 글자를 반씩 좁혀 찾는다
  let from = 0;
  let to = node.length - 1;
  while (from < to) {
    const mid = (from + to) >> 1;
    if (seen(lineAt(mid), top)) to = mid;
    else from = mid + 1;
  }
  const rect = charRect({ node, at: from });
  return seen(rect, top) ? { node, at: from, rect } : null;
}

/** 맨 위에 보이는 글자 줄 — 한 줄에 글자가 여럿이면(이름과 값) 먼저 적힌 것(이름) */
function topLine(box) {
  const { top, bottom } = box.getBoundingClientRect();
  const lines = [];
  let highest = null;
  const walk = (el) => {
    for (const c of el.childNodes) {
      if (c.nodeType === Node.TEXT_NODE) {
        const line = c.data.trim() ? firstLine(c, top, readable) : null;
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
  return lines.find((l) => sameRow(l.rect, highest));
}

/** 이름과 값이 함께 든 칸에서 온전히 보이던 글자들 */
function wholeLinesBeside({ node }, top) {
  const cell = node.parentElement.closest('.hpv-row, button') || node.parentElement;
  const texts = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  const lines = [];
  while (texts.nextNode()) {
    const line = firstLine(texts.currentNode, top, whole);
    if (line) lines.push(line);
  }
  return lines;
}

/**
 * 읽던 자리 — 맨 위 글자 줄(line)과, 그 칸에서 온전히 보이던 글자들(beside).
 * 요소가 아니라 글자를 본다 — 이름 옆 작은 글을 기준으로 잡으면 키울 때 이름이 화면 위로 밀려난다.
 */
function readingSpot(box) {
  const line = topLine(box);
  if (!line) return null;
  const { top } = box.getBoundingClientRect();
  const { rect } = line;
  return { line, past: Math.max(0, top - rect.top) / rect.height, gap: Math.max(0, rect.top - top), beside: wholeLinesBeside(line, top) };
}

/** 읽던 자리로 돌아가려면 더 넘길 만큼(px). 글자를 줄이면 아래 있던 값이 이름 첫 줄 옆으로 올라가므로, 보이던 글자가 가려지기 전까지만 */
function driftOf(spot, box) {
  const { top } = box.getBoundingClientRect();
  const rectOf = (l) => (l.node.isConnected && l.at < l.node.length ? charRect(l) : { height: 0 });
  const r = rectOf(spot.line);
  if (!r.height) return 0;
  const beside = spot.beside.map(rectOf).filter((b) => b.height > 0);
  return Math.min(r.top + spot.past * r.height - spot.gap - top, ...beside.map((b) => b.top - top));
}

/**
 * 글자 크기를 바꾸거나 화면을 접고 펴서 글 높이가 달라져도 맨 위에 보이던 글자 줄을 그 자리에 둔다(home.policy §2-1 · §2-2).
 * 넘길 때마다 읽던 자리를 적어 두고, 높이가 바뀌면 그만큼 넘긴 자리를 고친다.
 */
export default function useKeepReadingSpot(ref) {
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    let spot = null;
    const remember = () => {
      spot = box.scrollTop > 0 ? readingSpot(box) : null;
    };
    const restore = () => {
      const off = spot ? driftOf(spot, box) : 0;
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
