import ListText from '../snippet/ListText.jsx';
import { memberTokenPalette } from './constants.js';
import { useTimelineLabels } from './timelineLabels.js';

/**
 * SnippetBlock — 간트 일 뷰에서 "이 사람이 이 시각에 스니핏을 썼다" 를 나타내는 블록.
 *
 * 시각 사양은 디자이너가 이미 정의해 둔 `.tl-snippet`(timeline.css,
 * Figma "_Calendar event / Day and week view")을 그대로 쓴다:
 *   배경 = 멤버 팔레트 bg(50) / hover bgHover(100) / 테두리 border(200)
 *   본문 = titleText(700), 시각 라벨 = timeText(600)
 *   글자는 디자이너 캘린더 일정 줄(.tl-cal-event-time 12/18/400 · .tl-cal-event-title 12/18/500).
 * 색은 멤버 색을 그대로 물려받아, 같은 행의 미팅 블록·이름 컬럼과 한 색으로 읽힌다.
 *
 * 위치는 "작성 시각" 이다. 스니핏은 미팅처럼 시작~종료 구간이 아니라 한 시점의
 * 기록이므로, 블록 왼쪽 모서리가 작성 시각에 정확히 걸리고 폭은 한 시간 칸으로
 * 고정한다(칸 안에 본문이 읽힐 만큼은 필요).
 *
 * 컨디션 점수(health)는 블록에 그리지 않는다 — 점만으로는 무슨 뜻인지 읽히지 않아서,
 * 숫자와 라벨이 함께 나오는 상세 창에서만 보여 준다.
 *
 * Props:
 *   snippet  { id, text, timeLabel, ... }
 *   member   멤버 객체 (color 키 보유)
 *   left/top/width/height  그리드 본문 좌표(px)
 *   onClick  (snippet, rect) — 상세 모달을 여는 콜백
 */
export default function SnippetBlock({ snippet, member, left, top, width, height, compact = false, onClick }) {
  const L = useTimelineLabels();
  // 색은 토큰 변수 — Figma: 바탕 utility-50 · 테두리 200 · 본문 700 (다크는 다크 값)
  const palette = memberTokenPalette(member);

  return (
    <button
      type="button"
      className={`tl-snippet tl-snippet-block${compact ? ' is-compact' : ''}`}
      style={{
        left,
        top,
        width,
        height,
        borderColor: palette.border,
        color: palette.titleText,
        '--snip-bg': palette.bg,
        '--snip-bg-hover': palette.bgHover,
      }}
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(snippet, e.currentTarget.getBoundingClientRect());
      }}
      aria-label={L.snippetBlock(member?.name ?? '', snippet.timeLabel ?? '').trim()}
    >
      <span className="tl-snippet-block-inner">
        <span className="tl-snippet-block-head">
          <svg
            className="tl-snippet-block-icon"
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
          >
            <path d="M14 3v4a1 1 0 0 0 1 1h4" />
            <path d="M19 8v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h7z" />
            <path d="M9 12h6M9 16h4" />
          </svg>
          {snippet.timeLabel && (
            <span className="tl-snippet-block-time" style={{ color: palette.timeText }}>
              {snippet.timeLabel}
            </span>
          )}
        </span>
        {/* 버튼 안이라 span 으로만 목록을 그린다 (PW-3855) — 줄 자르기는 .tl-snippet-text 그대로 */}
        <ListText as="span" inline className="tl-snippet-text" text={snippet.text} />
      </span>
    </button>
  );
}
