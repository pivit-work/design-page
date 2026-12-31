import Icon from '../shared/Icon.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import Spinner from '../shared/Spinner.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { rangeMark } from '../shared/displayDay.js';

/**
 * ReportWeeklyRow — 리포트 페이지 Weekly 탭의 한 행.
 * Figma node 16883:27926.
 *
 * 좌측 날짜 셀(두 줄: 시작일 / ~ 종료일) + 본문(메타 라인 + 요약 미리보기)
 * + 우측 액션. 이번 주(active) 행은 그린 틴트 배경에 [지금 생성하기]
 * 그라데이션 버튼, 생성된 행은 요약 텍스트와 share 버튼을 보여준다.
 *
 * Health level → 점수 색상: good/warning/error.
 */
export default function ReportWeeklyRow({
  dateRange,
  status,
  isActive = false,
  // showGenerate=true 면 "지금 생성하기" 버튼 렌더 (이번 주 미생성 상태).
  showGenerate = false,
  // shareable=true 면 다시 생성할 수 있는 이번 주 줄에도 공유 버튼을 함께 둔다 (PW-4286)
  shareable = false,
  // «이번 주» · «지난 주» — 줄 앞에 붙는 말. 그 밖의 주는 비운다 (PW-4286)
  weekLabel,
  generateLabel = '지금 생성하기',
  // 생성 중 — 버튼을 잠그고 아이콘 자리에 도는 표시 (ReportStatsRow 와 같은 모양 · PW-4286)
  generating = false,
  onGenerate,
  snippetCount,
  activeDays,
  // 줄 글자 — 소비처가 언어에 맞춰 넘긴다. 안 넘기면 한국어 (pivit-work PW-2434).
  snippetCountText,
  activeDaysText,
  shareLabel = '공유',
  healthScore,
  healthLevel = 'good',
  // 생성된 리포트의 본문 미리보기 (2줄 클램프)
  summary,
  baseUrl = '',
  onClick,
  onShare,
}) {
  const [dateStart, dateEnd] = dateRange.split(` ${rangeMark()} `);

  return (
    <div
      className={`report-row ${isActive ? 'is-active' : ''}`}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      // 줄에 포커스를 두고 Enter·Space 로도 연다 — 안쪽 버튼(공유·생성)에서 누른 키는 그 버튼 몫이다 (pivit-work PW-2399)
      onKeyDown={onClick ? (e) => {
        if (e.target !== e.currentTarget || (!isEnterKey(e) && e.key !== ' ')) return;
        e.preventDefault();
        onClick();
      } : undefined}
    >
      <div className="report-row-datecell">
        <span>{dateStart}</span>
        {dateEnd && <span>{rangeMark()} {dateEnd}</span>}
      </div>
      <div className="report-row-body">
        <div className="report-row-info">
          <div className="report-row-meta">
            {weekLabel && (
              <>
                <span>{weekLabel}</span>
                <span className="report-row-meta-dot">•</span>
              </>
            )}
            <span>{snippetCountText ?? `스니핏 ${snippetCount}개`}</span>
            <span className="report-row-meta-dot">•</span>
            <span>{activeDaysText ?? `활동일 ${activeDays}일`}</span>
            <span className="report-row-meta-dot">•</span>
            <span className={`report-row-health is-${healthLevel}`}>
              <Icon
                src="/icons/check-heart.svg"
                size={14}
                color="currentColor"
                baseUrl={baseUrl}
              />
              {healthScore}
            </span>
            {status && <StatusBadge className="report-row-status">{status}</StatusBadge>}
          </div>
          {summary && <p className="report-row-summary">{summary}</p>}
        </div>
        <div className="report-row-actions">
          {showGenerate && (
            <button
              type="button"
              className="report-generate-btn"
              disabled={generating}
              aria-busy={generating || undefined}
              onClick={(e) => {
                e.stopPropagation();
                onGenerate?.();
              }}
            >
              {generating ? (
                <Spinner size={20} />
              ) : (
                <Icon
                  src="/icons-solid/ai-chat-01.svg"
                  size={20}
                  color="currentColor"
                  baseUrl={baseUrl}
                />
              )}
              <span>{generateLabel}</span>
            </button>
          )}
          {/* Share 는 리포트가 생성된 행에만, 누를 손잡이가 있을 때만 노출 (읽기 전용 리포트) */}
          {(!showGenerate || shareable) && onShare && (
            <button
              type="button"
              className="report-row-share"
              aria-label={shareLabel}
              onClick={(e) => {
                e.stopPropagation();
                onShare();
              }}
            >
              <Icon
                src="/icons-solid/share-01.svg"
                size={20}
                color="var(--text-tertiary)"
                baseUrl={baseUrl}
              />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
