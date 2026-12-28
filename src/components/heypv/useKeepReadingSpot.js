import { useCallback, useEffect, useRef } from 'react';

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

/** «…» 뒤로 잘려 안 보이는 줄도 자리는 있다 — 글이 든 칸 아래로 나간 줄은 뺀다 */
function cutOff(node, rect) {
  const cell = node.parentElement.getBoundingClientRect();
  return cell.height > 0 && rect.top > cell.bottom - 1;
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
  return seen(rect, top) && !cutOff(node, rect) ? { node, at: from, rect } : null;
}

/** 맨 위 한 줄에 놓인 글자들 — 먼저 적힌 것부터(이름 · 값 · 옆 칸) */
function topRow(box, seen) {
  const { top, bottom } = box.getBoundingClientRect();
  const lines = [];
  let highest = null;
  const walk = (el) => {
    for (const c of el.childNodes) {
      if (c.nodeType === Node.TEXT_NODE) {
        const line = c.data.trim() ? firstLine(c, top, seen) : null;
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
  return lines.filter((l) => sameRow(l.rect, highest));
}

/** 이름과 값이 함께 든 칸(숫자 칸은 나란히 서는 묶음 전체)에서 온전히 보이던 글자들 */
function wholeLinesBeside({ node }, top) {
  const cell = node.parentElement.closest('.hpv-row, .hpv-stats, button') || node.parentElement;
  const texts = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
  const lines = [];
  while (texts.nextNode()) {
    const line = firstLine(texts.currentNode, top, whole);
    if (line) lines.push(line);
  }
  return lines;
}

/**
 * 읽던 자리 — 맨 위 글자 줄(line)과, 온전히 보이던 글자들(beside · 그 칸과 맨 윗줄의 옆 칸).
 * 요소가 아니라 글자를 본다 — 이름 옆 작은 글을 기준으로 잡으면 키울 때 이름이 화면 위로 밀려난다.
 */
function readingSpot(box) {
  const [line] = topRow(box, readable);
  if (!line) return null;
  const { top } = box.getBoundingClientRect();
  const { rect } = line;
  return { line, past: Math.max(0, top - rect.top) / rect.height, gap: Math.max(0, rect.top - top), beside: [...wholeLinesBeside(line, top), ...topRow(box, whole)] };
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
 * 대표가 넘길 때마다 읽던 자리를 적어 두고, 높이가 바뀌면 그만큼 넘긴 자리를 고친다.
 *
 * 접고 펼 때(폭이 바뀜)는 대표가 넘겨 둔 자리로 돌아가고, 글자 크기나 높이만 바뀔 때는 지금 보이는 맨 윗줄을 지킨다 — 저절로 당겨진 뒤에는 둘이 다르다.
 * 펼쳐서 글이 짧아지면 브라우저가 목록 끝까지 저절로 당긴다. 그 넘김은 읽던 자리로 적지 않는다 — 적으면 접은 뒤 돌아갈 곳을 잃는다.
 * 돌려주는 함수는 앱이 스스로 다른 자리로 넘긴 뒤 부른다(새 답) — 넘길 것이 없어 넘김 신호가 안 와도 옛 자리를 버린다.
 */
export default function useKeepReadingSpot(ref) {
  const rememberRef = useRef(() => {});
  useEffect(() => {
    const box = ref.current;
    if (!box || typeof ResizeObserver === 'undefined' || typeof MutationObserver === 'undefined') return undefined;
    /** 대표가 넘겨 둔 자리 */
    let spot = null;
    /** 지금 화면 맨 위의 줄 — 당겨지지 않았으면 spot 과 같다 */
    let shown = null;
    let width = box.clientWidth;
    let height = box.clientHeight;
    /** 크기가 바뀐 뒤 우리나 브라우저가 맞춰 둔 자리 — 여기 그대로면 대표가 넘긴 것이 아니다 */
    let settled = null;
    const topLine = () => (box.scrollTop > 0 ? readingSpot(box) : null);
    const remember = () => {
      settled = null;
      spot = topLine();
      shown = spot;
    };
    const onScroll = () => {
      // 상자 크기가 막 바뀌었으면 곧 hold 가 맞춘다
      if (box.clientWidth !== width || box.clientHeight !== height || box.scrollTop === settled) return;
      remember();
    };
    const hold = (line) => {
      width = box.clientWidth;
      height = box.clientHeight;
      const off = line ? driftOf(line, box) : 0;
      if (Math.abs(off) >= 1) box.scrollTop += off;
      settled = box.scrollTop;
      shown = line && Math.abs(driftOf(line, box)) < 1 ? line : topLine();
    };
    rememberRef.current = remember;
    box.addEventListener('scroll', onScroll, { passive: true });
    const size = new ResizeObserver(() => hold(box.clientWidth === width ? shown : spot));
    size.observe(box);
    const text = new MutationObserver(() => hold(shown));
    text.observe(document.documentElement, { attributes: true, attributeFilter: ['data-heypv-text'] });
    return () => {
      rememberRef.current = () => {};
      box.removeEventListener('scroll', onScroll);
      size.disconnect();
      text.disconnect();
    };
  }, [ref]);
  return useCallback(() => rememberRef.current(), []);
}
