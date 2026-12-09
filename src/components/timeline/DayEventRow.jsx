import { calendarEventLook } from './constants.js';
import { CalendarEventLock } from './CalendarEventMarks.jsx';

/**
 * DayEventRow — 그날 일정 한 줄. «+N more» 를 눌러 여는 목록 창(DayEventsPopover)과
 * «+N more» 에 마우스를 올려 뜨는 카드(DayEventsHoverCard · pivit-work PW-3730)가 같은 줄을 쓴다 —
 * 두 곳의 줄 내용이 갈리지 않게 한 곳에 둔다.
 *
 * 월 칸과 같은 규칙 — 내 일정은 색 칸, 팀원 일정은 점 + 글자만 (calendarEventLook).
 * «바쁨»(noOpen) 줄은 눌러도 아무 일이 없다.
 */
export default function DayEventRow({ ev, onClick, onMouseEnter, onMouseLeave }) {
  const look = calendarEventLook(ev);
  return (
    <div
      className={`tl-cal-event${look.className}`}
      style={{
        ...look.style,
        cursor: ev.noOpen ? 'default' : 'pointer',
      }}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onClick={(e) => {
        e.stopPropagation();
        if (!ev.noOpen) onClick?.(ev, e.currentTarget.getBoundingClientRect());
      }}
    >
      <span className="tl-cal-event-dot" aria-hidden="true" />
      <span className="tl-cal-event-time" style={{ color: look.timeColor }}>
        {ev.time}
      </span>
      <span className="tl-cal-event-title" style={{ color: look.titleColor }}>
        <CalendarEventLock ev={ev} />
        {ev.title}
        {ev.roomName ? ` · ${ev.roomName}` : ''}
      </span>
    </div>
  );
}
