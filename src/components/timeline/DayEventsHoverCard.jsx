import { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import DayEventRow from './DayEventRow.jsx';
import { CalendarTaskPill } from './CalendarTasks.jsx';
import { useTimelineLabels, formatWeekdayShort, formatMonthDay } from './timelineLabels.js';

const parseIsoDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

/**
 * DayEventsHoverCard — 월 보기 «+N more» 에 마우스를 올려 0.3초가 지나면 뜨는 그날 일정 전체 카드
 * (pivit-work PW-3730 · 기획서 screen-timeline-feed §13.2 · §13.3-A).
 *
 * 디자이너 원본은 없다. 내용이 같은 그날 목록 창(DayEventsPopover)의 틀(.tl-day-popover)과 줄(DayEventRow)을
 * 그대로 쓰고, 닫기 버튼만 뺀다 — 일정 호버 카드(EventHoverCard)처럼 머리 띠는 비워 둔다.
 * 뜨는 자리는 일정 호버 카드 규칙 — «+N more» 가 화면 오른쪽 절반이면 왼쪽에, 아니면 오른쪽에 16 떨어져 붙고
 * 위아래는 화면 안으로 접는다. 일정이 많으면 목록 칸(.tl-day-popover-events)이 카드 안에서 스크롤된다.
 * 목록 창과 달리 막(overlay)이 없다 — 마우스가 카드 밖으로 나가면 호스트가 0.3초 뒤에 닫는다.
 *
 * 0.3초 대기·닫기는 호스트(TimelineCanvas)가 한다. 줄에 마우스를 올려도 일정 호버 카드를 또 띄우지 않는다 —
 * 카드 위에 카드가 겹친다(카드 본문 ④). 줄마다 카드는 «+N more» 를 눌러 여는 목록 창에서 본다(PW-2888).
 *
 * Props:
 *   dateIso      그날 'YYYY-MM-DD'
 *   events       그날 일정 — 앱이 정한 순서(종일 먼저 · 시간 순) 그대로 그린다
 *   anchorRect   «+N more» 의 getBoundingClientRect()
 *   onEventClick 줄을 누르면 (ev, rect) — 목록 창 줄과 같다
 *   onMouseEnter / onMouseLeave  카드 드나듦 — 남아 있는 시간은 호스트가 정한다
 */
export default function DayEventsHoverCard({
  dateIso,
  events = [],
  // 그날 내 할 일 — 일정 아래에 놓고, 있으면 날짜 아래에 «일정 n개 · 할 일 n개»(countText)를 적는다 (pivit-work PW-4449)
  tasks = [],
  countText,
  onTaskOpen,
  anchorRect,
  onEventClick,
  onMouseEnter,
  onMouseLeave,
}) {
  const L = useTimelineLabels();
  const cardRef = useRef(null);
  const [pos, setPos] = useState({ left: 0, top: 0, opacity: 0 });

  // 일정 호버 카드(EventHoverCard)와 같은 자리 규칙. 일정 수가 바뀌면 높이가 바뀌므로 다시 잡는다.
  useLayoutEffect(() => {
    if (!cardRef.current || !anchorRect) return;
    const m = cardRef.current.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const gap = 16;
    const VERT_MARGIN = 40;
    const HORIZ_MARGIN = 8;
    const placeOnLeft = (anchorRect.left + anchorRect.right) / 2 > vw / 2;
    let left = placeOnLeft ? anchorRect.left - m.width - gap : anchorRect.right + gap;
    left = Math.max(HORIZ_MARGIN, Math.min(left, vw - m.width - HORIZ_MARGIN));
    let top = (anchorRect.top + anchorRect.bottom) / 2 - m.height / 2;
    top = Math.max(VERT_MARGIN, Math.min(top, vh - m.height - VERT_MARGIN));
    setPos({ left, top, opacity: 1 });
  }, [anchorRect, events.length, tasks.length]);

  const d = parseIsoDate(dateIso);

  return createPortal(
    <div
      ref={cardRef}
      className="tl-day-popover tl-day-hover-card"
      style={{ left: pos.left, top: pos.top, opacity: pos.opacity }}
      // 창(dialog)이 아니다 — 호스트는 새 창이 뜨면 카드를 닫는데, 이 카드가 창으로 보이면 뜨자마자 닫힌다
      role="group"
      aria-label={L.dayEvents(formatMonthDay(d))}
      data-testid="calendar-day-hover-card"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={(e) => e.stopPropagation()}
    >
      <div className="tl-day-popover-header">
        <div className="tl-day-popover-date">
          <span className="tl-day-popover-daynum">{d.getDate()}</span>
          <span className="tl-day-popover-weekday">{formatWeekdayShort(d)}{tasks.length > 0 && countText ? ` · ${countText}` : ''}</span>
        </div>
      </div>
      <div className="tl-day-popover-events">
        {events.map((ev) => (
          <DayEventRow key={ev.id} ev={ev} onClick={onEventClick} />
        ))}
        {tasks.map((task) => <CalendarTaskPill key={task.id} task={task} onOpen={onTaskOpen} draggable={false} />)}
      </div>
    </div>,
    document.body,
  );
}
