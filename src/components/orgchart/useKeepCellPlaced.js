import { useEffect, useRef } from 'react';

/** 사람이 화면을 만졌다고 보는 입력 — 이것이 오면 «프로그램이 열어 둔 자리 지키기»를 그만둔다. */
const INPUT_EVENTS = ['wheel', 'pointerdown', 'keydown', 'touchstart'];
/** 칸을 올려 창을 열 때 칸 위 끝을 둘 높이(화면 높이 비율) — 칸 올리기(SquadCanvas scrollCellForPopover)와 지키기가 같은 값을 쓴다. */
export const CELL_LIFT_RATIO = 0.27;

/**
 * 표 칸을 감싼 세로 스크롤 상자 — 스쿼드 화면 판(`squad-canvas`)이 먼저다. 판이 아직 넘치지 않아도(작은 조직 · 늦은 자료 전) 같은 상자를 돌려준다 —
 * 넘침으로 고르면 그때는 못 찾아 칸을 되돌리지 못했다(PW-3526 리뷰 1회차). 판 밖에서 쓰이면 넘치는 가장 가까운 조상, 없으면 null(창).
 * 칸 올리기(`scrollCellForPopover`)와 칸 되돌리기가 같은 상자를 보게 이 함수 하나만 쓴다.
 */
/** 그 상자(없으면 창)의 전체 스크롤 길이(내용 − 보이는 높이) — 칸을 올린 순간 값과 견줘 «페이지가 길어졌나»를 본다 */
export function scrollRoomOf(el) {
  return el ? el.scrollHeight - el.clientHeight : document.documentElement.scrollHeight - window.innerHeight;
}

export function findCellScroller(cell) {
  const board = cell?.closest?.('[data-testid="squad-canvas"]');
  if (board && /auto|scroll/.test(getComputedStyle(board).overflowY)) return board;
  let el = cell?.parentElement || null;
  while (el && !(el.scrollHeight > el.clientHeight && /auto|scroll/.test(getComputedStyle(el).overflowY))) el = el.parentElement;
  return el;
}

/**
 * 프로그램이 칸을 올려 놓고 연 배정 편집 창(「내 캐파」 배너 · ?squad=&member= 로 가리켜 온 배정)의 칸 자리를,
 * 사람이 화면을 만지기 전까지 지킨다(pivit-work PW-3526 dev 확인 27).
 *
 * 주소로 열면 스쿼드 목록이 오자마자 칸을 올리고 창을 여는데, 그 뒤 늦게 오는 자료(프로젝트 연결 · 그룹 등)가 표 위·아래 높이를
 * 바꾸거나 브라우저가 스크롤을 맞춰 칸이 움직인다. 매트릭스가 짧아 끝까지 내려간 조직에서 본인이 맨 아래 줄이면 칸이 머리 줄 밑으로 밀려
 * 창이 «칸이 화면을 벗어남»으로 0.2초 만에 닫혔다. 매 프레임 칸 자리를 재서 연 때 자리로 되돌리고, 되돌릴 수 없으면(스크롤 끝) 칸을
 * 화면 안으로 다시 들인다 — 지키는 동안 칸이 안 보이는 채 창만 남지 않게(정책서 §5-3.8 v3.78 «안 보이는 칸의 값을 고치는 상태를 만들지 않는다»).
 * 크기 변화만 지켜보면 새로 끼운 요소 · 스크롤만 바뀐 경우를 놓쳐 프레임으로 잰다(리뷰 1회차). 시간으로 끊지 않는다 — 느린 망에서 10초 뒤 오는 자료도 있다.
 *
 * `active` 가 참인 동안만 지키고, 사람 입력이 오면 `onSettled` 를 부른다(부모가 창의 «지키는 중» 표시를 끈다).
 * `topBoundarySelector` — 칸이 그 아랫변 위로 가면 안 보이는 것으로 친다(머리 줄).
 */
export default function useKeepCellPlaced(active, anchorSelector, onSettled, topBoundarySelector = '.sq-header', liftRoom = null) {
  // 부모가 매 렌더 새 함수를 넘겨도 지키기를 다시 시작하지 않게 ref 로 든다
  const settledRef = useRef(onSettled);
  useEffect(() => { settledRef.current = onSettled; });
  useEffect(() => {
    const settle = (top) => settledRef.current?.(top);
    if (!active || !anchorSelector) return undefined;
    const cell0 = document.querySelector(anchorSelector);
    if (!cell0) { settle(); return undefined; }
    let wantTop = cell0.getBoundingClientRect().top;
    // 칸을 올린 순간 더 내릴 수 있던 만큼(liftRoom · 없으면 지금) — 이보다 늘면(늦은 자료로 페이지가 길어짐) 칸을 마저 올린다.
    // 지금 값으로만 재면 창이 열리기 전에 페이지가 길어진 경우를 놓쳤다(PW-3526 로컬 확인 46 다시 보기 · 7번 중 2번)
    let room = liftRoom ?? scrollRoomOf(findCellScroller(cell0));
    let frame = 0;
    let done = false;
    const keep = () => {
      if (done) return;
      const cell = document.querySelector(anchorSelector);
      if (cell) {
        const scroller = findCellScroller(cell);
        const drift = cell.getBoundingClientRect().top - wantTop;
        if (Math.abs(drift) > 1) (scroller || window).scrollBy?.(0, drift);
        // 늦게 온 자료로 페이지가 길어져 칸을 더 올릴 수 있게 되면 처음 올리려던 높이까지 마저 올린다 — 연 순간엔 페이지가 짧아 덜 올라간 칸을
        // 그 자리에 붙들면 창이 아래·위 어디에도 다 안 들어가 칸을 덮었다(PW-3526 로컬 확인 46 · 1440×900 8줄 조직 1/8줄 칸 400 → 310)
        const roomNow = scrollRoomOf(scroller);
        const lift = cell.getBoundingClientRect().top - window.innerHeight * CELL_LIFT_RATIO;
        if (roomNow > room + 1) {
          room = roomNow;
          if (lift > 1) {
            (scroller || window).scrollBy?.(0, lift);
            wantTop = cell.getBoundingClientRect().top;
          }
        }
        const r = cell.getBoundingClientRect();
        const b = topBoundarySelector ? document.querySelector(topBoundarySelector)?.getBoundingClientRect() : null;
        const topLimit = b ? Math.max(0, b.bottom) : 0;
        // 창이 닫히는 기준(칸이 완전히 벗어남 · SquadPieces anchorGone)과 같은 기준으로 들인다 — 조금 걸린 것으로 페이지를 뛰게 하지 않는다.
        // 들인 뒤엔 그 자리를 새 기준으로 잡는다 — 연 때 자리가 화면 밖이 되면(창 높이를 줄임 · 머리 줄이 길어짐) 되돌리기와 들이기를 끝없이 되풀이했다(리뷰 2회차)
        if (r.height > 0 && (r.bottom <= topLimit || r.top >= window.innerHeight)) {
          cell.scrollIntoView?.({ block: 'center' });
          wantTop = cell.getBoundingClientRect().top;
        }
      }
      frame = requestAnimationFrame(keep);
    };
    frame = requestAnimationFrame(keep);
    const stop = () => {
      if (done) return;
      done = true;
      cancelAnimationFrame(frame);
      INPUT_EVENTS.forEach((e) => window.removeEventListener(e, stop, true));
      // 끝낸 순간 칸의 실제 자리를 넘긴다 — 창이 그 뒤 «칸이 움직였나»를 이 자리로 잰다. 지키려던 자리(wantTop)를 넘기면
      // 스크롤 끝이라 못 되돌린 칸에서 창 안을 누르는 것만으로 «움직임»이 되어 창이 뛰었다(PW-3526 리뷰 1회차)
      const now = document.querySelector(anchorSelector)?.getBoundingClientRect();
      settle(now && (now.width > 0 || now.height > 0) ? now.top : undefined);
    };
    INPUT_EVENTS.forEach((e) => window.addEventListener(e, stop, true));
    return () => {
      done = true;
      cancelAnimationFrame(frame);
      INPUT_EVENTS.forEach((e) => window.removeEventListener(e, stop, true));
    };
  }, [active, anchorSelector, topBoundarySelector, liftRoom]);
}
