import StatusBadge from '../shared/StatusBadge.jsx';
import ListText from './ListText.jsx';
/**
 * SnippetListRow — 스니핏 히스토리 리스트의 한 행.
 * Figma node 16960:20345 (active/recent) / 16960:20362 (regular).
 *
 * 좌측 날짜 컬럼(166px 고정·한 줄, border-right) + 우측 요약 텍스트(truncate) + 우측 끝
 * 타임스탬프. recent=true 행은 bg-brand-primary 그린 틴트 + 「{날짜} 수정」,
 * 그 외는 white bg(h:90) + 「{날짜} 작성」. 앱은 stampText 로 화면 언어 문구를 넘긴다
 * (pivit-work PW-3099 — 예전엔 영어 "Written :"·"Updated :" 를 박아 두어 앱이 바꿀 자리가 없었다).
 *
 * highlight 가 주어지면 요약 텍스트 안의 검색어를 brand 색으로 강조.
 *
 * Props:
 *   dateLabel   '12월 31일 (목)' · 올해가 아니면 '2025년 12월 31일 (수)'
 *   summary     요약 텍스트
 *   timestamp   '2026.12.31'
 *   recent      true 면 그린 틴트 + 「… 수정」, false 면 white + 「… 작성」
 *   stampText   타임스탬프 자리에 그대로 그릴 문구 — 안 주면 위 한국어 기본값
 *   highlight   검색어(공백 구분 토큰) — summary 안에서 강조
 *   onClick
 */
function escapeRegExp(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function renderSummary(text, highlight) {
  const q = (highlight ?? '').trim();
  if (!q) return text;
  const tokens = q.split(/\s+/).filter(Boolean).map(escapeRegExp);
  if (!tokens.length) return text;
  const re = new RegExp(`(${tokens.join('|')})`, 'gi');
  const parts = String(text).split(re);
  return parts.map((p, i) =>
    i % 2 === 1 ? (
      <mark key={i} className="snippet-row-hl">{p}</mark>
    ) : (
      <span key={i}>{p}</span>
    ),
  );
}

export default function SnippetListRow({
  dateLabel,
  summary,
  timestamp,
  recent = false,
  stampText,
  highlight = '',
  onClick,
  // 행 끝 딱지 — 본인 히스토리의 확인 전 AI 초안 날짜 «AI 초안»(pivit-work PW-3498). 주지 않으면 종전 그대로.
  badge,
}) {
  return (
    <div
      className={`snippet-row ${recent ? 'is-recent' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
    >
      <div className="snippet-row-date">{dateLabel}</div>
      <div className="snippet-row-body">
        {/* «- »·«1. » 줄은 목록으로 (PW-3855) — 2줄 자르기는 .snippet-row-summary 그대로 */}
        <ListText
          className="snippet-row-summary"
          text={summary}
          renderText={(s) => renderSummary(s, highlight)}
        />
        <span className="snippet-row-stamp">
          {stampText ?? (recent ? `${timestamp} 수정` : `${timestamp} 작성`)}
        </span>
        {badge ? (
          // 디자이너는 «AI» 딱지를 늘 ono-done-badge 모양과 함께 쓴다(DoneOneOnOneView · MemberField · MemberReportCard).
          <StatusBadge tone="ai" className="ono-done-badge">{badge}</StatusBadge>
        ) : null}
      </div>
    </div>
  );
}
