import { forwardRef, useState } from 'react';
import {
  HOURS,
  HOUR_W,
  ROW_H,
  HEADER_H,
  SUBHEADER_H,
  BOTTOM_H,
  TODAY_STR,
  getTodayStr,
  formatIsoDate,
  memberTokenPalette,
} from './constants.js';
import { formatGanttHour, useTimelineLabels } from './timelineLabels.js';
import DayEventsPopover from './DayEventsPopover.jsx';
import {
  LANE_H,
  ROW_PAD_Y,
  PILL_H,
  layoutGanttRows,
  laneCenterOffset,
  meetingKey,
  meetingSpan,
  placeTitleY,
  snippetKey,
  snippetSpan,
} from './ganttLanes.js';
import MeetingBlock from './MeetingBlock.jsx';
import SnippetBlock from './SnippetBlock.jsx';
import useTimelineData from './useTimelineData.js';
import { ganttEmptyState } from './ganttEmptyState.js';
import { spanText } from '../shared/displayDay.js';

// «+N개» 회색 상자 — 다크에서 바뀌는 utility-gray 토큰 (memberTokenPalette)
const GRAY_TOKENS = memberTokenPalette('gray');

// 스니핏 블록 여백 — 시안(timeline-feed-view.jsx GanttView)의 주별 셀과 같은 비율.
const SNIPPET_INSET_Y = 8;
// 겹친 행(2단 이상)에서는 단 높이(52) 안에 넣는다 — 위아래 3px.
const SNIPPET_STACK_INSET_Y = 3;
// «+N» 칸 — 단 안 위아래 여백과 가장 좁은 폭.
const PLUS_INSET_Y = 4;
const PLUS_MIN_W = 0; // 가려진 기록 구간(15분 막대도 38px)이 곧 칸 폭 — 최소폭을 주면 옆 칸과 겹친다

const pad2 = (n) => String(n).padStart(2, '0');
const formatClock = (h) => {
  const total = Math.round(h * 60);
  return `${pad2(Math.floor(total / 60) % 24)}:${pad2(total % 60)}`;
};

// «+N» 목록의 한 줄 — DayEventsPopover 가 받는 모양({ id, color, time, title, noOpen }) + 어느 기록인지.
function plusListEvent(it, member) {
  if (it.kind === 'meeting') {
    const mt = it.ref;
    return {
      id: `m-${mt.id}`,
      color: mt.colorKey || member.color,
      time: spanText(formatClock(mt.startHour), formatClock(mt.startHour + mt.durationH)),
      title: mt.title,
      noOpen: !!mt.noOpen,
      ganttKind: 'meeting',
      ganttRef: mt,
    };
  }
  const s = it.ref;
  return {
    id: `s-${s.id}`,
    color: member.color,
    time: s.timeLabel || formatClock(s.hour),
    title: s.text,
    ganttKind: 'snippet',
    ganttRef: s,
  };
}

const TimelineGrid = forwardRef(function TimelineGrid(
  {
    onScroll,
    onMouseDown,
    groups,
    onMeetingClick,
    // 간트 막대 제목에 마우스 — (meeting, rect) / () · 회의록 딱지 — (meeting) (pivit-work PW-2798)
    onMeetingHover,
    onMeetingHoverEnd,
    onMinutesClick,
    spacerH = BOTTOM_H,
    targetDate = TODAY_STR,
    // 빈 셀 클릭 — 본인(currentUserId) 행에서만 활성. (pos{x,y}, hour, date) 인자.
    onCellClick,
    // 스니핏 블록 클릭 — (snippet, rect). 미주입 시 블록은 그려지되 클릭은 no-op.
    onSnippetClick,
    currentUserId,
    collapsedGroups,
    // NameColumn 과 같은 조건으로 빈 그룹 안내 줄 자리를 비운다 (PW-1513).
    emptyGroupText,
    emptyDayText,
    emptyTeamText,
    // 받아 두지 않은 기간에 기록이 있는 사람 id (PW-3140) — 팀 안내 판정에서 «기록 있음»으로 센다.
    teamRecordMemberIds,
  // 「지금」 — 로컬 Date 그릇으로 돌려주는 함수(getHours()/getDate() 가 보여 줄 벽시계).
  // 없으면 브라우저 시계. 앱이 사용자 설정 시간대로 오늘·NOW 선을 그릴 때 넘긴다 (PW-781).
    now,
  },
  ref
) {
  const { members, meetings, snippets } = useTimelineData();
  const L = useTimelineLabels();
  // «+N» 칸을 눌러 연 겹친 기록 목록 — { anchorRect, events } (PW-3564)
  const [plusList, setPlusList] = useState(null);
  const closePlusList = () => {
    onMeetingHoverEnd?.();
    setPlusList(null);
  };
  // 빈 상태 (PW-2403) — NameColumn 과 같은 판정이라 팀 안내 줄의 좌우 높이가 맞는다.
  const empty =
    emptyDayText || emptyTeamText
      ? ganttEmptyState({ groups, members, snippets, meetings, targetDate, recordMemberIds: teamRecordMemberIds })
      : null;
  // Build flat rows parallel to NameColumn — 접힌 그룹은 멤버 행을 생략해
  // NameColumn 과 동일한 Y 좌표를 유지한다(스크롤 미러·미팅 블록 정렬).
  const flatRows = [];
  groups.forEach((g) => {
    flatRows.push({ type: 'groupHeader', group: g });
    if (collapsedGroups?.has(g.id)) return;
    g.memberIds.forEach((mid) => {
      const m = members.find((x) => x.id === mid);
      if (m) flatRows.push({ type: 'member', member: m });
    });
    if (emptyGroupText && !g.isDefault && g.memberIds.length === 0) {
      flatRows.push({ type: 'empty' });
    }
    if (emptyTeamText && empty.teamEmptyGroupIds.has(g.id)) {
      flatRows.push({ type: 'empty' });
    }
  });

  // 한 사람 행 안에서 시간이 겹치는 기록을 위아래 단으로 나눈다 (PW-3564 · 정책서 §5-E B).
  // 일정·회의·스니핏이 다 온 뒤의 값으로만 계산한다 — 이 컴포넌트는 useTimelineData 가 준 한 벌만 본다.
  const dayMeetings = meetings.filter((mt) => mt.date === targetDate);
  const daySnippets = (snippets || []).filter(
    (s) => s.date === targetDate && typeof s.hour === 'number'
  );
  const laneRows = [];
  const seenRow = new Set();
  flatRows.forEach((r) => {
    if (r.type !== 'member' || seenRow.has(r.member.id)) return;
    seenRow.add(r.member.id);
    laneRows.push({ memberId: r.member.id });
  });
  const lanes = layoutGanttRows({ rows: laneRows, meetings: dayMeetings, snippets: daySnippets });
  const rowHeightOf = (r) =>
    r.type === 'groupHeader'
      ? SUBHEADER_H
      : r.type === 'member'
        ? (lanes.get(r.member.id)?.height ?? ROW_H)
        : ROW_H;

  // Compute Y positions per row
  const rowYs = [];
  let y = 0;
  flatRows.forEach((r) => {
    rowYs.push(y);
    y += rowHeightOf(r);
  });
  const totalBodyH = y;

  const totalInnerW = HOURS.length * HOUR_W;

  // Find row index for a memberId
  const memberRowIndex = (mid) =>
    flatRows.findIndex((r) => r.type === 'member' && r.member.id === mid);

  // 기록 하나가 그 사람 행에서 받은 단의 가운데 높이(참석자 표지 · 곡선 시작 높이).
  const markerY = (pid, key) => {
    const info = lanes.get(pid);
    const lane = info?.lanes.get(key) ?? info?.hiddenLane.get(key) ?? 0;
    return rowYs[memberRowIndex(pid)] + laneCenterOffset(lane);
  };

  // «+N» 칸 — 한 자리에 겹친 기록이 넷 이상인 행의 셋째 단.
  const plusCells = [];
  lanes.forEach((info, pid) => {
    const rowIdx = memberRowIndex(pid);
    const member = members.find((m) => m.id === pid);
    if (rowIdx < 0 || !member) return;
    info.plus.forEach((p) => {
      const width = Math.min(Math.max(p.end - p.start, PLUS_MIN_W), totalInnerW - p.start);
      plusCells.push({
        key: `plus-${pid}-${p.start}`,
        member,
        items: p.items,
        left: p.start,
        width,
        top: rowYs[rowIdx] + ROW_PAD_Y + LANE_H * p.lane + PLUS_INSET_Y,
        height: LANE_H - PLUS_INSET_Y * 2,
      });
    });
  });

  // 회의 막대 — 참석자를 지금 그룹으로 나눠 그룹마다 한 막대(곡선은 같은 그룹 안에서만 잇는다).
  const meetingBlocks = [];
  dayMeetings.forEach((mt) => {
    const key = meetingKey(mt);
    const { start, end } = meetingSpan(mt);
    const byGroup = new Map();
    [...new Set(mt.participants)].forEach((pid) => {
      const rowIdx = memberRowIndex(pid);
      if (rowIdx < 0) return;
      const member = members.find((m) => m.id === pid);
      if (!member) return;
      const currentGroup = groups.find((g) => g.memberIds.includes(pid));
      if (!currentGroup) return;
      if (!byGroup.has(currentGroup.id)) byGroup.set(currentGroup.id, []);
      byGroup
        .get(currentGroup.id)
        .push({ member, rowCenterY: markerY(pid, key), inPlus: lanes.get(pid)?.hiddenLane.has(key) });
    });
    byGroup.forEach((allParts, groupId) => {
      // «+N» 칸에 들어간 참석자 행에는 표지·곡선을 두지 않는다(칸 위에 겹쳐 그려지지 않게) — 그 행은 칸을 눌러 목록에서 연다.
      // 그 그룹 참석자 행 모두가 «+N» 에 들어갔으면 막대도 그리지 않는다.
      const parts = allParts.filter((p) => !p.inPlus);
      if (parts.length === 0) return;
      const sorted = [...parts].sort((a, b) => a.rowCenterY - b.rowCenterY);
      const firstCenterY = sorted[0].rowCenterY;
      const lastCenterY = sorted[sorted.length - 1].rowCenterY;
      // 표지는 칸 안쪽 6px, 막대 바탕은 표지 둘레 4px 밖까지(전과 같다).
      meetingBlocks.push({
        key: `${mt.id}-${groupId}`,
        mt,
        parts: sorted,
        span: { start, end },
        left: start,
        width: end - start,
        firstCenterY,
        lastCenterY,
        gradientTop: firstCenterY - 10,
        gradientHeight: lastCenterY + 10 - (firstCenterY - 10),
        titleY: (firstCenterY + lastCenterY) / 2,
      });
    });
  });
  // 제목 알약 자리 — 한 사람 막대는 제 단 가운데에, 여러 사람 막대는 곡선이 모이는 높이에서 시작해
  // 다른 기록의 한 줄·스니핏 칸·«+N» 칸·이미 놓은 알약과 겹치면 겹치지 않는 가장 가까운 자리로 옮긴다.
  const obstacles = [];
  daySnippets.forEach((s) => {
    const rowIdx = memberRowIndex(s.memberId);
    const info = lanes.get(s.memberId);
    const lane = info?.lanes.get(snippetKey(s));
    if (rowIdx < 0 || lane === undefined) return;
    const { start, end } = snippetSpan(s);
    const top = rowYs[rowIdx] + ROW_PAD_Y + LANE_H * lane;
    obstacles.push({ start, end, top, bottom: top + LANE_H });
  });
  plusCells.forEach((c) => obstacles.push({ start: c.left, end: c.left + c.width, top: c.top, bottom: c.top + c.height }));
  const pillRect = (b) => ({
    start: b.span.start,
    end: b.span.end,
    top: b.titleY - PILL_H / 2,
    bottom: b.titleY + PILL_H / 2,
  });
  meetingBlocks.filter((b) => b.parts.length === 1).forEach((b) => obstacles.push(pillRect(b)));
  meetingBlocks
    .filter((b) => b.parts.length > 1)
    .forEach((b) => {
      b.titleY = placeTitleY({
        ideal: b.titleY,
        range: [b.firstCenterY, b.lastCenterY],
        span: b.span,
        obstacles,
      });
      obstacles.push(pillRect(b));
    });

  // Compute NOW vertical position — 현재 보고 있는 날짜(targetDate) 가 실제
  // 오늘일 때만 NOW 인디케이터 표시. 다른 날짜에 NOW 가 뜨는 건 의미 없음.
  const nowLine = (() => {
    const cur = now ? now() : new Date();
    if (targetDate !== (now ? formatIsoDate(cur) : getTodayStr())) return null;
    const h = cur.getHours() + cur.getMinutes() / 60;
    const startH = HOURS[0];
    const endH = HOURS[HOURS.length - 1] + 1;
    if (h < startH || h > endH) return null;
    return (h - startH) * HOUR_W;
  })();

  return (
    <div className="tl-right">
      <div
        className="tl-right-scroll"
        ref={ref}
        onScroll={onScroll}
        onMouseDown={onMouseDown}
      >
        {/* 오른쪽 inner 바닥의 spacer — 왼쪽 mid 의 visible 영역보다 오른쪽
            scroll 영역이 더 크기 때문에, 오른쪽이 끝까지 스크롤됐을 때 왼쪽의
            마지막 멤버가 visible 하단에 정확히 걸리도록 계산된 spacer 를
            넣는다. TimelineCanvas 에서 ResizeObserver 로 측정해 넘겨준다. */}
        <div
          className="tl-right-inner"
          style={{ width: totalInnerW, height: HEADER_H + totalBodyH + spacerH }}
        >
          {/* Sticky hour header (40 px) — only the hour text row */}
          <div className="tl-right-header" style={{ width: totalInnerW, height: HEADER_H }}>
            {HOURS.map((h) => (
              <div key={h} className="tl-hour-cell" style={{ width: HOUR_W }}>
                {formatGanttHour(h)}
              </div>
            ))}
          </div>

          {/* Grid body */}
          <div className="tl-right-body" style={{ height: totalBodyH, width: totalInnerW }}>
            {/* Row backgrounds */}
            {flatRows.map((r, i) => {
              const rowY = rowYs[i];
              if (r.type === 'groupHeader') {
                return (
                  <div
                    key={`grh-${i}`}
                    className="tl-grid-group-header"
                    style={{ top: rowY, height: SUBHEADER_H, width: totalInnerW }}
                  />
                );
              }
              if (r.type === 'empty') {
                return (
                  <div
                    key={`gre-${i}`}
                    className="tl-grid-row"
                    style={{ top: rowY, height: ROW_H, width: totalInnerW }}
                  >
                    {HOURS.map((h) => (
                      <div key={h} className="tl-grid-cell" style={{ width: HOUR_W }} />
                    ))}
                  </div>
                );
              }
              // 빈 셀 클릭은 본인 행에서만 — 시안 정책(m.id==="me" 에서만 crosshair).
              const cellClickable = !!onCellClick && r.member.id === currentUserId;
              return (
                <div
                  key={`grr-${i}`}
                  className="tl-grid-row"
                  style={{ top: rowY, height: rowHeightOf(r), width: totalInnerW }}
                >
                  {HOURS.map((h) => (
                    <div
                      key={h}
                      className={`tl-grid-cell${cellClickable ? ' is-clickable' : ''}`}
                      style={{ width: HOUR_W }}
                      {...(cellClickable
                        ? {
                            onClick: (e) =>
                              onCellClick({ x: e.clientX, y: e.clientY }, h, targetDate),
                          }
                        : null)}
                    />
                  ))}
                </div>
              );
            })}

            {/* Snippet blocks — "이 멤버가 이 시각에 스니핏을 썼다".
                미팅과 달리 구간이 아니라 한 시점이므로 블록 왼쪽 모서리를 작성
                시각에 맞추고 폭은 한 시간 칸으로 고정한다. hour 가 없는 스니핏
                (작성 시각을 모르는 데이터)은 시각을 지어내지 않고 건너뛴다.
                z-index 는 미팅(3)보다 아래(2) — 미팅 곡선·타이틀이 가려지지 않게. */}
            {daySnippets.map((s) => {
              const rowIdx = memberRowIndex(s.memberId);
              if (rowIdx < 0) return null;
              const member = members.find((m) => m.id === s.memberId);
              if (!member) return null;
              const info = lanes.get(s.memberId);
              const lane = info?.lanes.get(snippetKey(s));
              // «+N» 칸에 들어간 스니핏은 그리지 않는다 — 칸을 눌러 목록에서 연다.
              if (lane === undefined) return null;
              // 23시대에 쓴 스니핏이 마지막 칸을 넘어가지 않도록 클램프(snippetSpan).
              const { left, width } = snippetSpan(s);
              const stacked = info.laneCount > 1;
              // 단이 하나뿐인 행은 지금 모양 그대로(위아래 8 · 높이 70), 겹친 행은 단 높이 안에 넣는다.
              const top = stacked
                ? rowYs[rowIdx] + ROW_PAD_Y + LANE_H * lane + SNIPPET_STACK_INSET_Y
                : rowYs[rowIdx] + SNIPPET_INSET_Y;
              const height = stacked ? LANE_H - SNIPPET_STACK_INSET_Y * 2 : ROW_H - SNIPPET_INSET_Y * 2;
              return (
                <SnippetBlock
                  key={s.id}
                  snippet={s}
                  member={member}
                  left={left}
                  top={top}
                  width={width}
                  height={height}
                  compact={stacked}
                  onClick={onSnippetClick}
                />
              );
            })}

            {/* «+N» 칸 — 한 자리에 겹친 기록이 넷 이상일 때 셋째 단 (정책서 §5-E B «최대 3단»). */}
            {plusCells.map((c) => (
              <button
                key={c.key}
                type="button"
                className="tl-cal-event tl-week-cal-event tl-week-cal-more tl-gantt-plus"
                data-testid="gantt-plus-cell"
                style={{
                  left: c.left,
                  top: c.top,
                  width: c.width,
                  height: c.height,
                  // 주 보기 «+N개» 상자와 같은 회색 (CalendarWeekView 의 more 칸)
                  '--event-bg': GRAY_TOKENS.bg,
                  '--event-bg-hover': GRAY_TOKENS.bgHover,
                  borderColor: GRAY_TOKENS.border,
                  color: GRAY_TOKENS.titleText,
                }}
                aria-label={L.ganttMoreAria(c.items.length)}
                onClick={(e) => {
                  e.stopPropagation();
                  setPlusList({
                    anchorRect: e.currentTarget.getBoundingClientRect(),
                    events: c.items.map((it) => plusListEvent(it, c.member)),
                  });
                }}
              >
                {L.ganttMore(c.items.length)}
              </button>
            ))}

            {/* Meeting blocks — POLICY: bezier curves only connect participants
                within the SAME group. We bucket each meeting's participants by
                their CURRENT group, then render one MeetingBlock instance per
                bucket. A member that's been moved to a different group becomes
                visually disconnected from the rest of the meeting. */}
            {meetingBlocks.map((b) => (
              <MeetingBlock
                key={b.key}
                meeting={b.mt}
                left={b.left}
                width={b.width}
                gradientTop={b.gradientTop}
                gradientHeight={b.gradientHeight}
                titleY={b.titleY}
                participants={b.parts}
                onTitleClick={onMeetingClick}
                onTitleHover={onMeetingHover}
                onTitleHoverEnd={onMeetingHoverEnd}
                onMinutesClick={onMinutesClick}
              />
            ))}

            {/* NOW dashed line + label — rendered inside the body so they sit in
                the first group sub-header row (body local y 0–26). The line
                extends through the entire body height. */}
            {nowLine !== null && (
              <>
                <div
                  className="tl-now-line"
                  style={{ left: nowLine, top: 0, height: totalBodyH }}
                />
                <div
                  className="tl-now-label"
                  style={{ left: nowLine, top: SUBHEADER_H / 2 }}
                >
                  NOW
                </div>
              </>
            )}
          </div>
        </div>
      </div>
      {/* 고른 날에 아무도 기록이 없을 때 (PW-2403) — 스크롤 밖에 두어 가로로 넘겨도 보이는 칸 가운데에 머문다.
          빈 칸 클릭(셀 피커)을 막지 않게 포인터를 통과시킨다(.tl-day-empty). */}
      {emptyDayText && empty.dayEmpty && (
        <div className="tl-day-empty" style={{ top: HEADER_H }} role="status">
          <p className="tl-weekly-empty-text">{emptyDayText}</p>
        </div>
      )}
      {/* «+N» 칸의 겹친 기록 목록 — [캘린더] 탭 «+N more» 목록과 같은 부품. 줄을 누르면 그 기록의 창이 열린다(막대·칸을 누른 것과 같다). */}
      {plusList && (
        <DayEventsPopover
          dateIso={targetDate}
          events={plusList.events}
          anchorRect={plusList.anchorRect}
          onClose={closePlusList}
          onEventClick={(ev, rect) => {
            setPlusList(null);
            if (ev.ganttKind === 'meeting') onMeetingClick?.(ev.ganttRef, rect);
            else onSnippetClick?.(ev.ganttRef, rect);
          }}
          onEventHover={(ev, rect) => {
            if (ev.ganttKind === 'meeting') onMeetingHover?.(ev.ganttRef, rect);
          }}
          onEventHoverEnd={() => onMeetingHoverEnd?.()}
        />
      )}
    </div>
  );
});

export default TimelineGrid;
