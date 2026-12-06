import { useEffect, useRef } from 'react';

/** 사람이 화면을 만졌다고 보는 입력 — 이것이 오면 «프로그램이 열어 둔 자리 지키기»를 그만둔다. */
const INPUT_EVENTS = ['wheel', 'pointerdown', 'keydown', 'touchstart'];
/** 입력이 없어도 이만큼 지나면 그만둔다 — 늦게 오는 자료도 대개 이 안에 온다. */
const SETTLE_MAX_MS = 10000;

/** 칸을 감싼 세로 스크롤 상자 — 없으면 창(window). `scrollCellForPopover` 와 같은 잣대. */
export function findCellScroller(cell) {
  let el = cell?.parentElement || null;
  while (el && !(el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
  return el;
}

/**
 * 프로그램이 칸을 올려 놓고 연 배정 편집 창(「내 캐파」 배너 · ?squad=&member= 로 가리켜 온 배정)의 칸 자리를,
 * 사람이 화면을 만지기 전까지 지킨다(pivit-work PW-3526 dev 확인 27).
 *
 * 주소로 열면 스쿼드 목록이 오자마자 칸을 올리고 창을 여는데, 그 뒤 늦게 오는 자료(프로젝트 연결 · 그룹 등)가 표 위·아래 높이를
 * 바꿔 칸이 움직인다. 매트릭스가 짧아 끝까지 내려간 조직에서 본인이 맨 아래 줄이면 칸이 머리 줄 밑으로 밀려 창이 «칸이 화면을 벗어남»으로
 * 0.2초 만에 닫혔다. 스크롤 상자 안 내용의 크기가 바뀔 때마다 칸을 연 때의 화면 높이로 되돌린다.
 *
 * `active` 가 참인 동안만 지키고, 사람 입력이 오거나 10초가 지나면 `onSettled` 를 부른다(부모가 창의 «지키는 중» 표시를 끈다).
 */
export default function useKeepCellPlaced(active, anchorSelector, onSettled) {
  // 부모가 매 렌더 새 함수를 넘겨도 지키기를 다시 시작하지 않게 ref 로 든다
  const settledRef = useRef(onSettled);
  useEffect(() => { settledRef.current = onSettled; });
  useEffect(() => {
    const settle = () => settledRef.current?.();
    if (!active || !anchorSelector) return undefined;
    const cell0 = document.querySelector(anchorSelector);
    if (!cell0) { settle(); return undefined; }
    const wantTop = cell0.getBoundingClientRect().top;
    const scroller = findCellScroller(cell0);
    const restore = () => {
      const cell = document.querySelector(anchorSelector);
      if (!cell) return;
      const drift = cell.getBoundingClientRect().top - wantTop;
      if (Math.abs(drift) > 1) (scroller || window).scrollBy?.(0, drift);
    };
    const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(restore) : null;
    const host = scroller || document.body;
    if (ro) [...host.children].forEach((c) => ro.observe(c));
    let done = false;
    const stop = () => {
      if (done) return;
      done = true;
      ro?.disconnect();
      INPUT_EVENTS.forEach((e) => window.removeEventListener(e, stop, true));
      clearTimeout(timer);
      settle();
    };
    INPUT_EVENTS.forEach((e) => window.addEventListener(e, stop, true));
    const timer = setTimeout(stop, SETTLE_MAX_MS);
    return () => {
      done = true;
      ro?.disconnect();
      INPUT_EVENTS.forEach((e) => window.removeEventListener(e, stop, true));
      clearTimeout(timer);
    };
  }, [active, anchorSelector]);
}
