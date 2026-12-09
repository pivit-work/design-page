import { LockGlyph } from '../shared/lineIcons.jsx';

/**
 * 캘린더 탭의 «내 일정» 표시 (pivit-work PW-3695 · 타임라인 정책서 §5-A-1).
 * 일정 칸 모양은 `calendarEventLook`(월 칸 · 하루 목록) · `calendarEventPalette`(주 보기), 여기는 자물쇠.
 * 2026-12-09 시안(PDS 17986:84613 · 85735)으로 목록 줄 «채운 점/테두리 점»과 «● 내 일정 ○ 팀원 일정» 범례는 뺐다 —
 * 팀원 일정도 색 점(채움)이고, 빈 동그라미는 툴바 «내 일정» 목록에서 «꺼진 사람» 뜻이다.
 */

/** 내가 팀원에게 «바쁨»으로 가린 내 일정 — 칸 제목 앞 자물쇠 16px. 색은 칸 글자색(currentColor)을 따른다. */
export function CalendarEventLock({ ev }) {
  if (!ev?.locked) return null;
  return <LockGlyph size={16} className="tl-cal-event-lock" />;
}
