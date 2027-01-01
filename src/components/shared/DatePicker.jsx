import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { datePickerLabels } from './uiLocale.js';
import useDismissLayer from './useDismissLayer.js';
import { inOpenLayer } from './dismissStack.js';
import { ChevronDownGlyph, ChevronLeftGlyph, ChevronRightGlyph } from './lineIcons.jsx';
import { rangeMark } from './displayDay.js';

/**
 * DatePicker — 날짜 picker 버튼 아래에 뜨는 미니 캘린더 팝오버.
 * Figma "_Date picker menu" (16961:24216).
 *
 * - 월~일(Monday-first) 그리드, 헤더 "January 2025" + chevron, "Today" 버튼 row.
 * - 보기 셋 — 일 · 월 · 연도 (PW-1301). 머리 글자를 누르면 위 단계로 올라가고(일 → 월 → 연도),
 *   칸을 누르면 아래로 내려간다. 연도·월을 고르는 것은 보는 자리만 바꾸고, 값은 일을 눌렀을
 *   때만 바뀐다. 연도 쪽은 20의 배수에서 시작하는 20년(1980–1999). 크기는 세 보기가 같다.
 * - 선택일: bg-brand-solid + white. 오늘: bg-primary_hover. 다른 달: text-disabled.
 * - anchorRect 기준 아래쪽 4px gap, 아래 공간 부족 시 위로 뒤집음. 연 채로 화면을 굴리면 칸을 따라가고, 칸이 굴러
 *   안 보이게 되면 닫는다. 창이 달력보다 낮으면 달력 안을 굴린다 (pivit-work PW-4267).
 * - 페이지 본문에서 연 달력은 body 에 그린다 — 본문 틀(.evc-root · .content-area 는 position:fixed)이 낮은 겹침 층을 만들어,
 *   위로 뒤집힌 달력의 달 이름과 ‹ › 가 맨 위 메뉴 줄 · 탭 줄에 가렸다(조직도 [기준일]이 PW-2697 에서 푼 방법을 모든 달력으로 ·
 *   PW-4267). 창 · 옆 패널 · 펼침 목록처럼 떠 있는 층 안에서는 그 층 안에 그대로 그린다.
 * - ESC / 바깥 클릭으로 닫힘 (앵커 버튼 클릭은 제외).
 *
 * Props:
 *   anchorRect   클릭한 버튼의 DOMRect (inline 이면 쓰지 않는다)
 *   anchorEl     클릭한 버튼 element (outside-click 판정에서 제외)
 *   placement    'auto'(기본) | 'below' — 'below' 는 아래 자리가 모자라도 위로 뒤집지 않고 늘 칸 바로 아래에 띄운다. 모자라면
 *                가장 가까운 스크롤 칸(창 본문)을 그만큼 굴려 칸을 올리고(칸이 그 칸 위 끝을 넘지는 않음), 남으면 버튼 줄 위로 겹친다.
 *                창 제목은 본문 밖에 두는 창(ModalShell .is-body-scroll)에서 쓴다 — 위로 뒤집힌 달력이 창 제목을 덮지 않게 (pivit-work PW-2992)
 *   inline       boolean — true 면 띄우지 않고 놓인 자리(문서 흐름)에 그린다. 모양은 같다. 연 채 여러 날을 고르는 곳에서
 *                아래 줄(고른 날 · 안내)을 덮지 않고 밀어내며, 스크롤하면 자리와 함께 움직인다 (PW-2663 · 연차 사용 계획)
 *   flat         boolean — inline 과 함께. 창 안에 늘 펼쳐 둔 달력을 그림자 카드 대신 테두리 칸(1px · r12 · 폭 252)으로, 줄 30 ·
 *                머리 한 줄(‹ 달 [오늘] ›)로 줄인다. 숫자 · 고른 날 원은 그대로 (pivit-work PW-2989 «일시 · 회의실» 팝업)
 *   selectedDate Date | null — 현재 선택일. null 이면 어느 보기에도 선택 표시가 없다
 *   onSelect     (Date) => void
 *   onClose      () => void
 *   labels       { months: string[12], weekdays: string[7], today, monthLabel(y,m), prevMonth, nextMonth }
 *                — 화면 언어를 따르게 하는 문구 (PW-528). **없는 키는 `locale` 로 만든 문구로
 *                채운다** (PW-793) — 종전에는 영어 기본값이라 한국어 화면에서 「September
 *                2026 · Today」 가 나왔다.
 *   locale       화면 언어. 없으면 `<html lang>` (uiLocale.js)
 *   minDate      Date — 이 날짜 이전은 고를 수 없다(경계 포함). 없으면 하한 없음
 *   initialMonth Date — 처음 보여 줄 달. 없으면 selectedDate 의 달
 *   maxDate      Date — 이 날짜 이후는 고를 수 없다(경계 포함). 없으면 상한 없음 (PW-762)
 *   todaySelects boolean — true 면 「Today」 가 오늘 달로 넘기면서 오늘을 고른다
 *                (고를 수 있는 범위 안일 때만). 기본 false = 달만 넘긴다 (PW-762)
 *   today        Date — 「오늘」로 칠 날(로컬 자정 그릇 · 연·월·일만 읽는다). 없으면 브라우저
 *                시계의 오늘. 앱이 사용자 설정 시간대로 오늘을 정할 때 넘긴다 — 브라우저가
 *                다른 나라 시간대면 오늘 강조·「Today」 버튼이 하루 어긋나지 않게 (PW-781)
 *   isDateDisabled (Date) => boolean — 범위(min · max) 안이라도 고를 수 없는 날(주말 · 휴일 등). true 면
 *                그 칸은 범위 밖 날과 같이 «눌리지 않는 칸»으로 그린다. 없으면 범위만 본다 (PW-2547)
 *   disabledTitle  (Date) => string | null — 고를 수 없는 칸(범위 밖 포함 · 다른 달 칸 제외)에 마우스를 올리면 보일
 *                까닭(«주말은 고를 수 없습니다»). 없으면 title 을 붙이지 않는다 (PW-2547)
 *   selectedDates  Date[] — 여러 날을 고르는 화면의 고른 날 전부. 있으면 selectedDate 대신 이 날들에 선택 표시를
 *                한다(모양은 선택일과 같다) (PW-2547)
 *   isDateMuted  (Date) => boolean — 흐린 글자로 그리되 **누를 수 있는** 날. 다른 달 칸과 같은 흐린 톤이고 hover · 누르기는
 *                그대로다. 지난 일정을 받는 창이 오늘보다 앞 날을 이렇게 둔다(arch-meeting-room §5-C ➕ 2026-11-08 · PW-2595).
 *                고를 수 없는 날(범위 밖 · isDateDisabled)에는 쓰지 않는다 — 그쪽이 먼저다
 *   isDateMarked (Date) => boolean — 숫자 아래 점을 찍는 날. 반복을 고르면 회차가 드는 날에 찍는다(arch-meeting-room §5-C · pivit-work PW-2637).
 *                누르기 · 흐림과는 따로다
 *   dismissible  boolean(기본 true) — false 면 Esc · 바깥 누르기로 닫는 층을 올리지 않는다. 창 안에 늘 펼쳐 둔 inline 달력이
 *                쓴다 — 닫을 것이 없는 달력이 Esc 를 먼저 가로채면 창이 Esc 로 닫히지 않는다(PW-2595). 그때 onClose 는 안 넘겨도 된다
 *   startView    'day'(기본) | 'year' — 'year' 면 선택일이 없을 때 연도 보기로 열고,
 *                (오늘 연도 − 30)이 든 20년 쪽을 보여 준다. 생년월일 칸이 쓴다 (PW-1301)
 *   ...rest      data-*·aria-label 등은 겉 상자에 그대로 붙는다
 *
 * Esc 는 달력만 닫고 **바깥으로 올려 보내지 않는다** — 창 안에서 연 달력의 Esc 가
 * 창까지 닫아 쓰던 내용을 날리면 안 된다 (PW-762).
 */
/** 하루 단위 비교용 — 시·분을 떨어내지 않으면 「같은 날」이 하한에 걸린다. */
const startOfDay = (d) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
/** 연도 쪽은 20의 배수에서 시작한다 — 어느 해가 어느 쪽에 드는지 늘 같아야 몇 번 넘길지 안다. */
const YEAR_PAGE = 20;
const pageStartOf = (y) => Math.floor(y / YEAR_PAGE) * YEAR_PAGE;
/** 생년월일 빈 칸이 처음 보여 줄 해 — 구성원 대부분이 20~50대라 이 쪽에서 0~1번만 넘기면 된다. */
const BIRTH_YEAR_OFFSET = 30;

// Monday-first 6주 그리드.
function buildGrid(year, month) {
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const prevDays = new Date(year, month, 0).getDate();
  // getDay(): 0=Sun..6=Sat → Monday-first index 0..6
  const startWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const cells = [];
  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = prevDays - i;
    cells.push({ day: d, month: month === 0 ? 11 : month - 1, year: month === 0 ? year - 1 : year, outside: true });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, month, year, outside: false });
  }
  let next = 1;
  while (cells.length < 42) {
    cells.push({ day: next++, month: month === 11 ? 0 : month + 1, year: month === 11 ? year + 1 : year, outside: true });
  }
  return cells;
}

/** 가장 가까운 세로 스크롤 칸 (placement="below" 가 칸을 보이게 둘 때) */
function scrollBoxOf(node) {
  for (let n = node?.parentElement; n; n = n.parentElement) {
    const oy = getComputedStyle(n).overflowY;
    if (oy === 'auto' || oy === 'scroll') return n;
  }
  return null;
}

/** 지금 떠 있는 달력의 닫기 — 화면에 뜬 달력은 하나다. */
let closeOpened = null;
/** 맨 위 메뉴 줄(.top-nav)의 층 — 이보다 낮은 층에 그린 달력은 메뉴 줄에 가린다. */
const PAGE_BAR_Z = 90;
const FLOATING = '.tl-modal-overlay, [role="dialog"], [aria-modal="true"]';
/** 페이지 본문에서 연 달력인가 — 창 · 옆 패널 · 펼침 목록 같은 떠 있는 층 안이면 false. 그 안에서 body 로 옮기면 층 밑에
 *  깔리거나, 달력을 누른 것을 «층 바깥을 눌렀다»로 읽어 층이 닫힌다. */
function opensFromPage(anchorEl) {
  // 열린 펼침 목록 안의 칸은 목록의 이름표 · 층 번호와 상관없이 여기서 걸린다
  if (!anchorEl?.isConnected || inOpenLayer(anchorEl) || anchorEl.closest(FLOATING)) return false;
  for (let n = anchorEl.parentElement; n && n !== document.body; n = n.parentElement) {
    const { position, zIndex } = getComputedStyle(n);
    if (position !== 'static' && Number(zIndex) >= PAGE_BAR_Z) return false;
  }
  return true;
}

/** 칸이 굴러 안 보이게 됐나 — 가로로만 굴리는 표 상자도 overflowY 가 auto 로 읽혀, 가까운 하나가 아니라 모든 스크롤 칸을 본다. */
function scrolledOut(anchorEl, a) {
  for (let box = scrollBoxOf(anchorEl); box; box = scrollBoxOf(box)) {
    const b = box.getBoundingClientRect();
    if (a.bottom <= b.top || a.top >= b.bottom || a.right <= b.left || a.left >= b.right) return true;
  }
  return false;
}

export default function DatePicker({
  anchorRect,
  anchorEl,
  selectedDate,
  onSelect,
  onClose,
  labels,
  minDate,
  initialMonth,
  maxDate,
  todaySelects = false,
  today: todayProp,
  locale,
  startView = 'day',
  isDateDisabled,
  disabledTitle,
  selectedDates,
  inline = false,
  flat = false,
  isDateMuted,
  isDateMarked,
  dismissible = true,
  placement = 'auto',
  ...rest
}) {
  const auto = useMemo(() => datePickerLabels(locale), [locale]);
  const popoverRef = useRef(null);
  const today = todayProp ?? new Date();
  // PW-528 ② — 값이 비어 있으면 호출부가 `new Date()`(오늘)를 넘겨 오므로, 그대로 두면
  // 「시작일은 9월인데 빈 종료일 달력은 8월에서 열린다」가 된다. 여는 달을 따로 받는다.
  const openAt = initialMonth ?? selectedDate ?? today;
  // 값이 있으면 이미 그 달에 와 있으므로 연도부터 다시 고르게 하지 않는다.
  const initialView = startView === 'year' && !selectedDate ? 'year' : 'day';
  const [view, setView] = useState(initialView);
  const [viewYear, setViewYear] = useState(openAt.getFullYear());
  const [viewMonth, setViewMonth] = useState(openAt.getMonth());
  const [pageStart, setPageStart] = useState(() =>
    pageStartOf(initialView === 'year' ? today.getFullYear() - BIRTH_YEAR_OFFSET : openAt.getFullYear()),
  );

  const scrolledRef = useRef(false);
  // placement="below" 의 스크롤 길이 자리 — 칸 바로 아래에 달력 높이만큼 보이지 않는 자리를 두어, 창 본문이 짧아도
  // 칸을 위로 올려 달력이 화면 안에 들어오게 굴릴 수 있다. 달력 자신은 화면에 띄우므로 스크롤 길이를 못 늘린다 (pivit-work PW-2992 3회차).
  const roomRef = useRef(null);
  // 본문 굴림에 걸어 둔 닫기는 마지막 onClose 를 부른다 — 부르는 쪽이 매번 새 함수를 넘겨도 자리 잡기를 다시 걸지 않게
  const onCloseRef = useRef(onClose);
  useLayoutEffect(() => {
    onCloseRef.current = onClose;
  });
  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!el) return;
    if (inline) {
      el.style.opacity = '1';
      return;
    }
    if (placement === 'below' && anchorEl) {
      const GAP = 4;
      const MARGIN = 8;
      // 화면 아래 끝 여유 — 달력 그림자(0 32px 64px)가 화면 끝에서 잘리지 않게 8 대신 32 (pivit-work PW-2992 3회차)
      const BOTTOM = 32;
      const room = roomRef.current;
      if (room) {
        room.style.left = `${anchorEl.offsetLeft}px`;
        room.style.top = `${anchorEl.offsetTop + anchorEl.offsetHeight}px`;
        room.style.height = `${GAP + el.offsetHeight + BOTTOM}px`;
      }
      // 처음 열 때만 굴린다 — 달을 넘길 때마다 다시 굴리면 위로 올려 본 창이 도로 끌려 내려간다.
      // 칸 아래 화면 자리가 모자라면 그만큼 본문을 굴려 칸을 올린다. 칸이 스크롤 칸 위 끝을 넘어가지는 않는다(낮은 화면).
      const box = scrollBoxOf(anchorEl);
      if (!scrolledRef.current) {
        scrolledRef.current = true;
        if (box) {
          const a = anchorEl.getBoundingClientRect();
          const need = a.bottom + GAP + el.offsetHeight - (window.innerHeight - BOTTOM);
          const can = a.top - box.getBoundingClientRect().top;
          if (need > 0 && can > 0) box.scrollTop += Math.min(need, can);
        }
      }
      // 위로 뒤집지 않고 늘 칸 바로 아래 — 화면에 띄워 그리므로 창 본문·버튼 줄에 잘리지 않는다(버튼 줄 위로 겹친다).
      const place = () => {
        const a = anchorEl.getBoundingClientRect();
        // 본문을 손으로 굴려 칸이 본문 위 끝 밖으로 나가면 닫는다 — 띄운 달력이 칸 없이 남아 창 제목·설명 줄을 덮었다(PW-2992 3회차 리뷰)
        const boxRect = box?.getBoundingClientRect();
        if (boxRect && (a.bottom <= boxRect.top || a.top >= boxRect.bottom)) {
          onCloseRef.current?.();
          return;
        }
        const vw = window.innerWidth;
        let left = a.left;
        if (left + el.offsetWidth > vw - MARGIN) left = vw - el.offsetWidth - MARGIN;
        if (left < MARGIN) left = MARGIN;
        // 굴려도 자리가 모자라면(연 채 본문을 되굴림·창을 줄임) 화면 아래 여유까지 끌어올린다 — 칸은 덮을 수 있다.
        // 1440×900·1280×800 에서는 본문 위 끝 아래에 머물러 창 제목·설명을 덮지 않는다. 그보다 낮은 화면(안쪽 약 700 이하)은
        // 창 머리 아래에 달력이 다 들어갈 자리가 없어, 날짜를 누를 수 있게 화면 안에 넣는 쪽을 고른다(PW-2992 3회차 리뷰).
        let top = a.bottom + GAP;
        const vh = window.innerHeight;
        if (top + el.offsetHeight > vh - BOTTOM) top = Math.max(MARGIN, vh - BOTTOM - el.offsetHeight);
        el.style.left = `${left}px`;
        el.style.top = `${top}px`;
        el.style.opacity = '1';
      };
      place();
      // 본문을 손으로 굴리거나 화면 크기가 바뀌면 칸을 따라간다.
      box?.addEventListener('scroll', place, { passive: true });
      window.addEventListener('resize', place);
      return () => {
        box?.removeEventListener('scroll', place);
        window.removeEventListener('resize', place);
      };
    }
    if (!anchorRect) return;
    const gap = 4;
    const MARGIN = 8;
    const place = (a) => {
      const vw = window.innerWidth;
      const vh = window.innerHeight;
      // 창이 달력보다 낮으면 달력 안을 굴린다 — 끝 줄 날짜가 화면 밖에 남으면 누를 수 없다
      el.style.maxHeight = `${vh - MARGIN * 2}px`;
      el.style.overflowY = el.scrollHeight > el.clientHeight ? 'auto' : '';
      const m = el.getBoundingClientRect();
      let left = a.left;
      if (left + m.width > vw - MARGIN) left = vw - m.width - MARGIN;
      if (left < MARGIN) left = MARGIN;
      let top = a.bottom + gap;
      if (top + m.height > vh - MARGIN) {
        const above = a.top - m.height - gap;
        top = above >= MARGIN ? above : Math.max(MARGIN, vh - m.height - MARGIN);
      }
      el.style.left = `${left}px`;
      el.style.top = `${top}px`;
      el.style.opacity = '1';
    };
    // 늘 지금 칸 자리로 잰다 — anchorRect 는 열 때 잰 값이라 굴린 뒤 달을 넘기거나 날짜를 쳐 넣으면 옛 자리다
    const live = () => {
      const r = anchorEl?.isConnected ? anchorEl.getBoundingClientRect() : null;
      return r && (r.width > 0 || r.height > 0) ? r : null;
    };
    place(live() ?? anchorRect);
    const follow = (e) => {
      if (e.target instanceof Node && el.contains(e.target)) return;
      const a = live();
      if (!a) return;
      if (scrolledOut(anchorEl, a)) onCloseRef.current?.();
      else place(a);
    };
    // capture 로 받아야 안쪽 스크롤 칸의 굴림도 잡힌다
    window.addEventListener('scroll', follow, true);
    window.addEventListener('resize', follow);
    return () => {
      window.removeEventListener('scroll', follow, true);
      window.removeEventListener('resize', follow);
    };
  }, [anchorRect, anchorEl, placement, inline, viewYear, viewMonth, view]);

  const [toBody] = useState(() => !inline && placement !== 'below' && typeof document !== 'undefined' && opensFromPage(anchorEl));
  // 키보드로 다른 칸의 달력을 열면 바깥 누르기가 없어 앞 달력이 남았다 — 새로 뜨는 쪽이 앞 것을 닫는다(평가 사이클 HR 정책서 §6.5).
  useEffect(() => {
    if (inline) return undefined;
    const close = () => onCloseRef.current?.();
    closeOpened?.();
    closeOpened = close;
    return () => {
      if (closeOpened === close) closeOpened = null;
    };
  }, [inline]);

  // 달력 안에 있던 커서는 닫힐 때 칸으로 돌려준다 — 안 돌려주면 다음 Tab 이 페이지 맨 앞으로 간다. 손가락으로
  // 쓰는 기기의 입력 칸은 뺀다 — 날짜를 누를 때마다 자판이 올라온다.
  useLayoutEffect(() => {
    const el = popoverRef.current;
    if (!toBody || !el) return undefined;
    return () => {
      const at = document.activeElement;
      if (!anchorEl?.isConnected || !el.contains(at)) return;
      const touch = !!window.matchMedia?.('(pointer: coarse)')?.matches;
      if (anchorEl.tagName !== 'INPUT' || !touch) anchorEl.focus({ preventScroll: true });
    };
  }, [toBody, anchorEl]);
  // body 에 그린 달력도 Tab 차례는 칸 바로 다음이다 — DOM 차례대로면 페이지 끝까지 가야 달력에 닿는다.
  // 문서에서 버블로 듣는다: 날짜 입력 칸(DateInput)은 Tab 에 달력을 먼저 닫으므로 그때는 달력이 이미 없다.
  useEffect(() => {
    if (!toBody) return undefined;
    const onTab = (e) => {
      const el = popoverRef.current;
      if (e.key !== 'Tab' || e.defaultPrevented || !el || !anchorEl) return;
      const stops = [...el.querySelectorAll('button:not(:disabled)')];
      const at = document.activeElement;
      if (at === anchorEl && !e.shiftKey && stops.length) {
        e.preventDefault();
        stops[0].focus();
      } else if (at === stops[0] && e.shiftKey) {
        e.preventDefault();
        anchorEl.focus();
      } else if (at === stops[stops.length - 1] && !e.shiftKey) {
        // 칸으로 돌려놓기만 한다 — 브라우저가 거기서부터 다음 자리를 고른다
        anchorEl.focus();
      }
    };
    document.addEventListener('keydown', onTab);
    return () => document.removeEventListener('keydown', onTab);
  }, [toBody, anchorEl]);

  useDismissLayer(() => onClose?.(), popoverRef, anchorEl ? { current: anchorEl } : null, dismissible);

  const min = minDate ? startOfDay(minDate) : null;
  const max = maxDate ? startOfDay(maxDate) : null;
  // 해·달은 «그 전체가» 범위 밖일 때만 막는다 — 일부라도 안이면 그 안에서 일 보기가 막는다.
  const yearOff = (y) => (!!max && new Date(y, 0, 1) > max) || (!!min && new Date(y, 11, 31) < min);
  const monthOff = (y, m) =>
    (!!max && new Date(y, m, 1) > max) || (!!min && new Date(y, m + 1, 0) < min);

  // 넘겨 갈 쪽 전체가 범위 밖이면 그 방향은 막는다 — 넘겨 봐야 전부 비활성이다.
  // 일 보기는 종전대로 하한만 본다(상한 › 비활성은 이번 범위 밖 · 기획 §11).
  let canGoPrev;
  let canGoNext = true;
  if (view === 'year') {
    canGoPrev = !min || pageStart - 1 >= min.getFullYear();
    canGoNext = !max || pageStart + YEAR_PAGE <= max.getFullYear();
  } else if (view === 'month') {
    canGoPrev = !min || viewYear - 1 >= min.getFullYear();
    canGoNext = !max || viewYear + 1 <= max.getFullYear();
  } else {
    canGoPrev =
      !min ||
      viewYear > min.getFullYear() ||
      (viewYear === min.getFullYear() && viewMonth > min.getMonth());
  }

  const go = (delta) => {
    if ((delta < 0 && !canGoPrev) || (delta > 0 && !canGoNext)) return;
    if (view === 'year') {
      setPageStart(pageStart + YEAR_PAGE * delta);
      return;
    }
    if (view === 'month') {
      setViewYear(viewYear + delta);
      return;
    }
    let m = viewMonth + delta;
    let y = viewYear;
    if (m < 0) { m = 11; y -= 1; }
    if (m > 11) { m = 0; y += 1; }
    setViewYear(y);
    setViewMonth(m);
  };
  const goUp = () => {
    if (view === 'day') setView('month');
    else if (view === 'month') {
      setPageStart(pageStartOf(viewYear));
      setView('year');
    }
  };
  const pickYear = (y) => {
    setViewYear(y);
    setView('month');
  };
  const pickMonth = (m) => {
    setViewMonth(m);
    setView('day');
  };
  const goToday = () => {
    setView('day');
    setViewYear(today.getFullYear());
    setViewMonth(today.getMonth());
    const today0 = startOfDay(today);
    if (todaySelects && (!min || today0 >= min) && (!max || today0 <= max)) onSelect(today0);
  };

  const cells = buildGrid(viewYear, viewMonth);
  const sameDay = (c, d) =>
    !!d && c.year === d.getFullYear() && c.month === d.getMonth() && c.day === d.getDate();

  /* 문구는 «있으면 쓴다»가 아니라 «제대로 된 배열이면 쓴다». 호출부가 라벨을 Proxy 로
     넘겨 어떤 키에도 문자열을 돌려주는 경우가 있어(테스트 픽스처가 그렇다), 있는지만
     보면 문자열에 .map 을 걸어 렌더 중에 터진다. */
  const months =
    Array.isArray(labels?.months) && labels.months.length === 12 ? labels.months : auto.months;
  const weekdays =
    Array.isArray(labels?.weekdays) && labels.weekdays.length === 7
      ? labels.weekdays
      : auto.weekdays;
  const todayText = typeof labels?.today === 'string' ? labels.today : auto.today;
  const prevText = typeof labels?.prevMonth === 'string' ? labels.prevMonth : auto.prevMonth;
  const nextText = typeof labels?.nextMonth === 'string' ? labels.nextMonth : auto.nextMonth;
  // 한국어는 「2026년 8월」, 영어는 「August 2026」 — 어순이 달라 문자열 조립을
  // 호출부에 맡길 수 있다. 달 이름만 넘기고 조립을 안 넘기면 영어 어순으로 잇는다.
  const monthLabel =
    typeof labels?.monthLabel === 'function'
      ? labels.monthLabel(viewYear, viewMonth)
      : Array.isArray(labels?.months) && labels.months.length === 12
        ? `${months[viewMonth]} ${viewYear}`
        : auto.monthLabel(viewYear, viewMonth);

  // 연도·월 보기 문구는 호출부가 넘기는 일이 없어 화면 언어에서만 만든다.
  const head = {
    year: `${pageStart} ${rangeMark(locale)} ${pageStart + YEAR_PAGE - 1}`,
    month: auto.yearLabel(viewYear),
    day: monthLabel,
  }[view];
  const navText = {
    year: [auto.prevYears, auto.nextYears],
    month: [auto.prevYear, auto.nextYear],
    day: [prevText, nextText],
  }[view];

  // 칸 상태는 세 보기가 같다 — 선택 · 오늘(선택과 겹치면 선택) · 고를 수 없음.
  const cellClass = ({ selected, isToday, disabled, outside, muted, marked }) =>
    [
      'dp-datepicker-cell',
      outside ? 'is-outside' : '',
      muted ? 'is-muted' : '',
      marked ? 'is-marked' : '',
      selected ? 'is-selected' : '',
      !selected && isToday ? 'is-today' : '',
      disabled ? 'is-disabled' : '',
    ].filter(Boolean).join(' ');
  const pad2 = (n) => String(n).padStart(2, '0');

  const below = !inline && placement === 'below';
  const calendar = (
    <>
      <div
        {...rest}
        ref={popoverRef}
        className={['dp-datepicker', inline && 'is-inline', inline && flat && 'is-flat'].filter(Boolean).join(' ')}
        style={{ left: 0, top: 0, opacity: 0 }}
        role="dialog"
        // <label> 로 감싼 칸에서는 달력 누르기가 칸 누르기로 한 번 더 전해져, 날짜를 골라도 달력이 다시 열렸다
        onClick={(e) => e.preventDefault()}
        data-view={view}
        data-placement={below ? 'below' : undefined}
      >
        <div className="dp-datepicker-content">
          {/* 머리 글자 + chevron (흐린 톤) */}
          <div className="dp-datepicker-month">
            <button
              type="button"
              className="dp-datepicker-nav is-faint"
              onClick={() => go(-1)}
              disabled={!canGoPrev}
              aria-label={navText[0]}
            >
              <ChevronLeftGlyph size={20} />
            </button>
            {view === 'year' ? (
              <span className="dp-datepicker-label">{head}</span>
            ) : (
              <button
                type="button"
                className="dp-datepicker-label is-button"
                onClick={goUp}
                aria-label={view === 'day' ? auto.toMonthView : auto.toYearView}
              >
                {head}
                <ChevronDownGlyph size={16} />
              </button>
            )}
            <button
              type="button"
              className="dp-datepicker-nav is-faint"
              onClick={() => go(1)}
              disabled={!canGoNext}
              aria-label={navText[1]}
            >
              <ChevronRightGlyph size={20} />
            </button>
          </div>
          {/* Today 버튼 row */}
          <div className="dp-datepicker-today-row">
            <button type="button" className="dp-datepicker-today" onClick={goToday}>{todayText}</button>
          </div>
          {view === 'year' && (
            <div className="dp-datepicker-grid is-years">
              {Array.from({ length: YEAR_PAGE }, (_, i) => pageStart + i).map((y) => {
                const selected = !!selectedDate && selectedDate.getFullYear() === y;
                const disabled = yearOff(y);
                return (
                  <button
                    key={y}
                    type="button"
                    className={cellClass({ selected, isToday: today.getFullYear() === y, disabled })}
                    disabled={disabled}
                    aria-disabled={disabled || undefined}
                    aria-pressed={selected}
                    data-year={y}
                    onClick={() => pickYear(y)}
                  >
                    {y}
                  </button>
                );
              })}
            </div>
          )}
          {view === 'month' && (
            <div className="dp-datepicker-grid is-months">
              {auto.monthsShort.map((name, m) => {
                const selected =
                  !!selectedDate &&
                  selectedDate.getFullYear() === viewYear &&
                  selectedDate.getMonth() === m;
                const isToday = today.getFullYear() === viewYear && today.getMonth() === m;
                const disabled = monthOff(viewYear, m);
                return (
                  <button
                    key={m}
                    type="button"
                    className={cellClass({ selected, isToday, disabled })}
                    disabled={disabled}
                    aria-disabled={disabled || undefined}
                    aria-pressed={selected}
                    data-month={`${viewYear}-${pad2(m + 1)}`}
                    onClick={() => pickMonth(m)}
                  >
                    {name}
                  </button>
                );
              })}
            </div>
          )}
          {view === 'day' && (
            <div className="dp-datepicker-grid">
              {weekdays.map((w, wi) => (
                <div key={`${w}-${wi}`} className="dp-datepicker-cell is-head">{w}</div>
              ))}
              {cells.map((c, i) => {
                const selected =
                  !c.outside &&
                  (selectedDates ? selectedDates.some((d) => sameDay(c, d)) : sameDay(c, selectedDate));
                // PW-528 ② — 종료일 달력은 시작일 이전을 고를 수 없다. 눌러도 값이 안
                // 바뀌는 게 아니라 «눌리지 않는 것»으로 보여야 왜 안 되는지 알 수 있다.
                const day = new Date(c.year, c.month, c.day);
                const outOfRange = (!!min && day < min) || (!!max && day > max);
                // PW-2547 — 범위 안의 주말 · 휴일도 같은 «눌리지 않는 칸». 누르면 골라진 것처럼 보이면 안 된다.
                const blocked = !outOfRange && !!isDateDisabled && !!isDateDisabled(day);
                const disabled = outOfRange || blocked;
                // PW-2595 — 흐리게 그리되 누를 수 있는 날(지난 날을 받는 창의 앞 날). 막힌 칸 · 다른 달 칸은 이미 흐리다.
                const muted = !disabled && !c.outside && !!isDateMuted && !!isDateMuted(day);
                // PW-2637 — 반복 회차가 드는 날에 점(다른 달 칸 제외).
                const marked = !c.outside && !!isDateMarked && !!isDateMarked(day);
                // 까닭은 막힌 칸 전부에 — 범위 밖(지난 날 · 소멸일 뒤)도 부르는 쪽이 까닭을 줄 수 있다. disabledTitle 을 안 넘기면 전과 같다.
                const title = disabled && !c.outside && disabledTitle ? disabledTitle(day) || undefined : undefined;
                return (
                  <button
                    key={i}
                    type="button"
                    className={cellClass({ selected, isToday: sameDay(c, today), disabled, outside: c.outside, muted, marked })}
                    disabled={disabled}
                    aria-disabled={disabled || undefined}
                    aria-pressed={selected}
                    title={title}
                    data-date={`${c.year}-${pad2(c.month + 1)}-${pad2(c.day)}`}
                    onClick={() => onSelect(new Date(c.year, c.month, c.day))}
                  >
                    {c.day}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {below && <span ref={roomRef} className="dp-datepicker-below-room" aria-hidden="true" />}
    </>
  );
  return toBody ? createPortal(calendar, document.body) : calendar;
}
