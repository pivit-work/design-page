import { LockGlyph } from '../shared/lineIcons.jsx';

/**
 * 캘린더 탭의 «내 일정» 표시 (pivit-work PW-3695 · 타임라인 정책서 §5-A-1).
 * 일정 칸 모양(진한 채움)은 `calendarEventPalette`, 여기는 칸 밖의 작은 표시 셋이다.
 */

/** 내가 팀원에게 «바쁨»으로 가린 내 일정 — 칸 제목 앞 자물쇠 16px. 색은 칸 글자색(currentColor)을 따른다. */
export function CalendarEventLock({ ev }) {
  if (!ev?.locked) return null;
  return <LockGlyph size={16} className="tl-cal-event-lock" />;
}

/** 그날 일정 목록 줄 앞 점 — 내 일정은 채운 점, 팀원 일정은 테두리만 있는 점. 색은 일정 색(600). */
export function CalendarOwnerDot({ ev, color }) {
  return (
    <span
      className={`tl-cal-owner-dot${ev?.mine ? ' is-mine' : ''}`}
      style={{ '--owner-dot-color': color }}
      aria-hidden="true"
    />
  );
}

/** 캘린더 탭 머리 오른쪽 범례 «● 내 일정 ○ 팀원 일정» — 회색. 일정 종류 범례와 따로 둔다. */
export function CalendarOwnerLegend({ mineLabel, teamLabel }) {
  return (
    <div className="tl-cal-owner-legend">
      <span className="tl-cal-owner-legend-item">
        <span className="tl-cal-owner-dot is-mine" aria-hidden="true" />
        {mineLabel}
      </span>
      <span className="tl-cal-owner-legend-item">
        <span className="tl-cal-owner-dot" aria-hidden="true" />
        {teamLabel}
      </span>
    </div>
  );
}
