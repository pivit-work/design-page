import { useCallback, useRef } from 'react';

/**
 * [pivit-work PW-4070 · member policy §4.11 ①] 리뷰 작성 큰 창의 근거 칸이 아래 버튼 줄에 가리지 않는 높이를 잰다.
 *
 * 근거 칸은 처음에는 제목 · 안내 줄 아래에 서 있다가 굴리면 머리 줄 아래에 붙는다. 창 높이만으로 정한 값은 «붙은 뒤»에만
 * 맞아서, 처음 자리에서는 제목 높이만큼(안내 줄이 서면 더) 버튼 줄 밑으로 내려갔다. 지금 서 있는 자리에서 남은 높이를
 * `--evm-evidence-room` 으로 넘기고, 최대 760 은 CSS 가 정한다. 내용은 줄이지 않는다 — 넘치면 칸 안에서 스크롤한다.
 *
 * 칸에 `ref` 로 붙인다 — 칸이 늦게 서거나(불러오는 중 · 시작 전) 사라져도 그때마다 걸고 푼다. 높이는 셀프 · 동료 큰 창에서만 잰다
 * (하향 리뷰 칸은 처음부터 붙는 자리에 서서 CSS 값으로 맞는다).
 * 아래는 24 만 비우다가(하향 리뷰 칸과 같다) 문항이 끝나는 자리가 올라오면 거기에 맞춘다 — 문항보다 아래로 내려가면 맨 끝에서 칸이
 * 위로 밀린다. 문항이 칸보다 짧은 평가지는 문항지 아래 여백까지 — 더 길게 잡으면 칸이 문항지를 늘려 굴릴 자리가 끝없이 생긴다.
 */
const GAP = 24;

function watchRoom(el) {
  const scroller = el.closest('.evm-sheet-scroll');
  const sheet = scroller && el.closest('.evm-sheet-col');
  if (!sheet) return null;
  const form = el.nextElementSibling;
  let last = null;
  const fit = () => {
    const box = scroller.getBoundingClientRect();
    const scale = box.height / scroller.offsetHeight || 1; // 창이 커지며 열리는 동안에는 잰 자리가 줄어 있다
    const at = (y) => (y - box.top) / scale;
    const start = at(el.parentElement.getBoundingClientRect().top);
    const stuck = parseFloat(getComputedStyle(el).top) || 0;
    const below = parseFloat(getComputedStyle(sheet).paddingBottom) || 0;
    const view = scroller.clientHeight;
    const formEnd = form ? at(form.getBoundingClientRect().bottom) : 0;
    const end = Math.min(view - GAP, Math.max(formEnd, view - below));
    const room = Math.max(0, Math.floor(end - Math.max(start, stuck)));
    if (room === last) return;
    last = room;
    el.style.setProperty('--evm-evidence-room', `${room}px`);
  };
  fit();
  scroller.addEventListener('scroll', fit, { passive: true });
  // 창 크기 · 버튼 줄에 경고가 섬(스크롤 칸이 줄어듦) · 제목 아래 안내 줄이 서거나 사라짐(문항지 높이가 바뀜)
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(fit) : null;
  ro?.observe(scroller);
  ro?.observe(sheet);
  return () => {
    scroller.removeEventListener('scroll', fit);
    ro?.disconnect();
  };
}

/**
 * 칸 끝에서 더 굴려도 문항지가 따라 움직이지 않게 한다(member 정책 §4.11 W4 · leader 정책 §5.0.1).
 * 넘칠 때만 — 내용이 다 들어간 칸까지 가두면 그 위에서 휠을 굴려도 아무것도 움직이지 않는다.
 */
function containWhenFull(el) {
  const check = () => {
    el.style.overscrollBehavior = el.scrollHeight > el.clientHeight ? 'contain' : '';
  };
  check();
  // 내용이 늦게 와 넘치기 시작하거나 줄어 다 들어가면 칸 높이가 바뀐다
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
  ro?.observe(el);
  return () => ro?.disconnect();
}

export default function useEvidenceRoom() {
  const stopRef = useRef(null);
  return useCallback((el) => {
    stopRef.current?.();
    const stops = el ? [watchRoom(el), containWhenFull(el)] : [];
    stopRef.current = () => stops.forEach((stop) => stop?.());
  }, []);
}
