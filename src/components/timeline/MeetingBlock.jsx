import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { memberPalette } from './constants.js';
import { fitGanttLabel } from './ganttLabelFit.js';
import StatusBadge from '../shared/StatusBadge.jsx';
import { CalendarEventLock } from './CalendarEventMarks.jsx';

/**
 * MeetingBlock
 *
 * Layer stack (z-index low → high):
 *   0. gradient background — top color = first participant's color,
 *                            bottom color = last participant's color (both low alpha)
 *   1. SVG bezier curves (member-colored, from each marker to title center)
 *   2. chevron markers (left/right at each participant row edge)
 *   3. title pill + participant count (black pill | outside count)
 *
 * Coordinate system (gradient block local):
 *   Chevron markers sit 4 px inside every gradient block edge. The block itself
 *   is positioned 2 px inside the cell edges so the markers land 6 px inside the
 *   hour cell edges (2 + 4 = 6).
 *
 * Props:
 *   meeting       meeting object { id, title, participants, colorKey?, ... }
 *                 colorKey — palette key; 주면 참석자 색 대신 이 한 색으로 칠한다
 *   left          gradient block left (px)
 *   width         gradient block width (px)
 *   gradientTop   gradient block top (px)
 *   gradientHeight gradient block height (px)
 *   titleY        absolute Y of the title pill center (grid body coordinate)
 *   participants  [{ member, rowCenterY }, ...] — sorted by rowCenterY
 *   onTitleHover / onTitleHoverEnd  제목 알약에 마우스가 들어오고 나갈 때 — (meeting, rect) / () (pivit-work PW-2798 · 기획서 §13.3)
 *   onMinutesClick  meeting.minutes 가 있을 때 참석자 수 옆 «회의록» 딱지를 누르면 (meeting) (pivit-work PW-2798 · 기획서 §5-C)
 *                   meeting.minutes = { id, badge } — badge 는 딱지 글자(호스트가 준다)
 */
const MARKER = 12;       // chevron pill size
const MARKER_INSET = 4;  // 4 px padding from gradient block edges to markers

function hexToRgba(hex, alpha) {
  const h = (hex || '#000000').replace('#', '');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

// 이 줄이 쓸 수 있는 폭 = 막대 폭 − 양쪽 표지 자리(표지 안쪽 4 + 12 + 틈 4) (PW-3564)
const LABEL_SIDE = MARKER_INSET + MARKER + 4;

// 참석자 수 — 사람 아이콘 + 숫자. 아이콘과 숫자는 붙어 있다.
function CountChip({ n, probe }) {
  return (
    <div className="tl-meeting-count" data-probe={probe}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
        <path d="M8 8a3 3 0 1 0 0-6 3 3 0 0 0 0 6zm0 1.333c-2.21 0-6 1.11-6 3.334V14h12v-1.333c0-2.224-3.79-3.334-6-3.334z" />
      </svg>
      {probe ? <span className="tl-meeting-probe-text" data-text={n} /> : <span>{n}</span>}
    </div>
  );
}

export default function MeetingBlock({
  meeting,
  left,
  width,
  gradientTop,
  gradientHeight,
  titleY,
  participants,
  onTitleClick,
  onTitleHover,
  onTitleHoverEnd,
  onMinutesClick,
}) {
  const localTitleY = titleY - gradientTop;

  // 제목 알약 · 참석자 수 · 회의록 딱지는 자기 막대 폭 안 한 줄에 둔다 (PW-3564 · 정책서 §5-E A).
  // 숨은 «재는 줄»(probe)에 자연 폭으로 한 번 그려 폭을 재고, 넘치면 참석자 수 → 제목 «…» → 회의록 딱지 순으로 줄인다.
  const probeRef = useRef(null);
  const [fit, setFit] = useState(null);
  const [fontTick, setFontTick] = useState(0);
  useEffect(() => {
    // 웹폰트가 늦게 실리면 글자 폭이 바뀐다 — 실린 뒤 다시 잰다.
    let alive = true;
    document.fonts?.ready?.then(() => alive && setFontTick((t) => t + 1));
    return () => {
      alive = false;
    };
  }, []);
  const minutesBadge = meeting.minutes?.badge ?? null;
  const participantCount = new Set(meeting.participants).size; // 같은 사람이 두 번 들어와도 한 명
  useLayoutEffect(() => {
    const root = probeRef.current;
    if (!root) return;
    const w = (name) => {
      const el = root.querySelector(`[data-probe="${name}"]`);
      if (!el) return 0;
      const cs = window.getComputedStyle(el);
      return el.getBoundingClientRect().width + (parseFloat(cs.marginLeft) || 0) + (parseFloat(cs.marginRight) || 0);
    };
    const pillW = w('pill');
    // 잴 수 없는 곳(글자 폭이 0)에서는 줄이지 않고 그대로 둔다.
    if (!pillW) {
      setFit(null);
      return;
    }
    const minPillW = Math.min(w('ellipsis'), pillW);
    const next = fitGanttLabel({
      // 표지 자리를 빼면 «…» 알약도 못 들어갈 만큼 좁은 막대(15분)는 막대 전체 폭을 쓴다 — 알약은 막대 밖으로 나가지 않는다.
      avail: width - LABEL_SIDE * 2 >= minPillW ? width - LABEL_SIDE * 2 : width,
      pillW,
      ellipsisW: w('ellipsis'),
      countW: w('count'),
      badgeW: w('badge'),
    });
    setFit((prev) =>
      prev &&
      prev.pillW === next.pillW &&
      prev.showCount === next.showCount &&
      prev.showBadge === next.showBadge &&
      prev.groupW === next.groupW && prev.ellipsisOnly === next.ellipsisOnly
        ? prev
        : next
    );
  }, [width, meeting.title, participantCount, minutesBadge, fontTick]);
  const labelLeft = fit ? (width - fit.groupW) / 2 : null;
  // 곡선은 알약 가운데로 모인다 — 줄 전체를 가운데에 두면 알약은 참석자 수·딱지 때문에 왼쪽으로 비킨다.
  const centerX = fit ? labelLeft + fit.pillW / 2 : width / 2;

  // Marker positions inside the gradient block
  const leftMarkerX = MARKER_INSET;                   // left edge of left marker
  const rightMarkerX = width - MARKER_INSET - MARKER; // left edge of right marker
  // Curve start X = marker centers
  const leftCurveX = leftMarkerX + MARKER / 2;
  const rightCurveX = rightMarkerX + MARKER / 2;

  // Dynamic gradient — top = first participant's color, bottom = last participant's color.
  // member.color 는 이제 palette key(예: 'brand') → solid(-600) hex 를 lookup.
  // meeting.colorKey 가 있으면 블록 전체(바탕·곡선·표식)를 그 한 색으로 칠한다 —
  // 사람 수가 많으면 사람별 색이 구분되지 않아 일정 종류 색으로 칠하는 경우 (PW-1924).
  const solidOf = (member) => memberPalette(meeting.colorKey || member).solid;
  const topColor = solidOf(participants[0].member);
  const bottomColor = solidOf(participants[participants.length - 1].member);
  const gradientStyle = {
    background: `linear-gradient(180deg, ${hexToRgba(topColor, 0.1)} 0%, ${hexToRgba(bottomColor, 0.1)} 100%)`,
  };

  return (
    <div
      className="tl-meeting-block"
      style={{
        left,
        top: gradientTop,
        width,
        height: gradientHeight,
      }}
    >
      {/* Layer 0: gradient background (dynamic per meeting) */}
      <div className="tl-meeting-gradient" style={gradientStyle} />

      {/* Layer 1: SVG curves */}
      <svg
        className="tl-meeting-svg"
        width={width}
        height={gradientHeight}
        viewBox={`0 0 ${width} ${gradientHeight}`}
        aria-hidden="true"
      >
        {participants.map((p) => {
          const localY = p.rowCenterY - gradientTop;
          const midY = (localY + localTitleY) / 2;
          const solid = solidOf(p.member);
          // Cubic bezier — starts vertical at the marker, ends horizontal into title center
          const leftPath = `M ${leftCurveX} ${localY} C ${leftCurveX} ${midY}, ${centerX} ${midY}, ${centerX} ${localTitleY}`;
          const rightPath = `M ${rightCurveX} ${localY} C ${rightCurveX} ${midY}, ${centerX} ${midY}, ${centerX} ${localTitleY}`;
          return (
            <g key={p.member.id}>
              <path
                d={leftPath}
                stroke={solid}
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
              />
              <path
                d={rightPath}
                stroke={solid}
                strokeWidth="1.5"
                fill="none"
                strokeLinecap="round"
              />
            </g>
          );
        })}
      </svg>

      {/* Layer 2: chevron markers */}
      {participants.map((p) => {
        const y = p.rowCenterY - gradientTop - MARKER / 2;
        const solid = solidOf(p.member);
        return (
          <Fragment key={p.member.id}>
            <div
              className="tl-chevron-marker"
              style={{ left: leftMarkerX, top: y, background: solid }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path
                  d="M7.25 3.5L4.75 6l2.5 2.5"
                  stroke="#fff"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <div
              className="tl-chevron-marker"
              style={{ left: rightMarkerX, top: y, background: solid }}
            >
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
                <path
                  d="M4.75 3.5L7.25 6l-2.5 2.5"
                  stroke="#fff"
                  strokeWidth="1.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </Fragment>
        );
      })}

      {/* Layer 3: title pill + outside participant count */}
      <div
        className="tl-meeting-label"
        style={
          fit
            ? { left: labelLeft, top: localTitleY, width: fit.groupW, transform: 'translateY(-50%)' }
            : { left: '50%', top: localTitleY, transform: 'translate(-50%, -50%)' }
        }
      >
        {/* noOpen — 열어 보일 내용이 없는 칸(동료의 구글 «비공개» 일정 = «바쁨», pivit-work PW-2641). 누를 수 없는 글자로 둔다. */}
        {meeting.noOpen ? (
          <span
            className="tl-meeting-title-pill"
            style={{ cursor: 'default', ...(fit?.truncated ? { maxWidth: fit.pillW } : null) }}
            onClick={(e) => e.stopPropagation()}
            onMouseEnter={(e) => onTitleHover?.(meeting, e.currentTarget.getBoundingClientRect())}
            onMouseLeave={() => onTitleHoverEnd?.()}
          >
            {fit?.ellipsisOnly ? "…" : meeting.title}
          </span>
        ) : (
          <button
            type="button"
            className="tl-meeting-title-pill"
            aria-label={fit?.ellipsisOnly ? meeting.title : undefined}
            style={fit?.truncated ? { maxWidth: fit.pillW } : undefined}
            onClick={(e) => {
              e.stopPropagation();
              const rect = e.currentTarget.getBoundingClientRect();
              onTitleClick?.(meeting, rect);
            }}
            onMouseEnter={(e) => onTitleHover?.(meeting, e.currentTarget.getBoundingClientRect())}
            onMouseLeave={() => onTitleHoverEnd?.()}
          >
            {/* 내가 팀원에게 «바쁨»으로 가린 내 일정 — 제목 앞 자물쇠(pivit-work PW-3695 · TC-TL-MYCAL-004 «간트 · 캘린더 · 그날 목록»). */}
            {!fit?.ellipsisOnly && <CalendarEventLock ev={meeting} />}
            {fit?.ellipsisOnly ? "…" : meeting.title}
          </button>
        )}
        {(!fit || fit.showCount) && <CountChip n={participantCount} />}
        {/* 회의록이 이어진 구글 일정 막대 — 그 회의 참석자에게만 호스트가 minutes 를 싣는다 (pivit-work PW-2798 · 기획서 §5-C).
            딱지 모양은 같은 일정의 호버 카드 «회의록 있음»과 같은 Weekly 태그(.tl-weekly-entry-tag).
            막대가 «…» 만 남을 만큼 좁으면 숨긴다 — 회의록은 호버 카드 · 일정 창에서 연다 (PW-3564 · 정책서 §5-E A). */}
        {meeting.minutes && (!fit || fit.showBadge) && (
          <StatusBadge
            as="button"
            type="button"
            className="tl-weekly-entry-tag tl-meeting-minutes-badge"
            data-testid="gantt-meeting-minutes-badge"
            onClick={(e) => {
              e.stopPropagation();
              onMinutesClick?.(meeting);
            }}
          >
            {meeting.minutes.badge}
          </StatusBadge>
        )}
      </div>

      {/* 재는 줄 — 자연 폭으로 숨겨 그려 위 한 줄이 막대 폭 안에 드는지 잰다. 보이지도 눌리지도 않는다. */}
      <div className="tl-meeting-probe" aria-hidden="true">
       <div ref={probeRef} className="tl-meeting-probe-in">
        {/* 글자는 CSS(::before + data-text)로 그린다 — 같은 제목·딱지 글자가 DOM 에 둘이 되면 글자로 찾는 시험·보조 기술이 헷갈린다. */}
        <span data-probe="pill" data-text={meeting.title} className="tl-meeting-title-pill tl-meeting-probe-text" />
        <span data-probe="ellipsis" data-text="…" className="tl-meeting-title-pill tl-meeting-probe-text" />
        <CountChip n={participantCount} probe="count" />
        {meeting.minutes && (
          <StatusBadge
            as="span"
            data-probe="badge"
            data-text={meeting.minutes.badge}
            className="tl-weekly-entry-tag tl-meeting-minutes-badge tl-meeting-probe-text"
          />
        )}
       </div>
      </div>
    </div>
  );
}
