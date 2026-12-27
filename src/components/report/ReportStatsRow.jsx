import Icon from '../shared/Icon.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import Spinner from '../shared/Spinner.jsx';

/**
 * ReportStatsRow — Monthly/Quarterly/Semi-annually/Annually 탭의 한 행.
 * Figma node 16883:28267 (Monthly 기준, 다른 주기도 동일 레이아웃).
 *
 * [기간 셀 | 요약(넓게) | 통계 컬럼들 | 공유] 구조. 이번 기간(current)
 * 행은 "아직 생성 전입니다." + 생성하기 그라데이션 버튼을 보여준다.
 *
 * stats: [{ label, value, note }] — 예: 스니핏 작성/21일/월 작성률 70%.
 */
export default function ReportStatsRow({
  periodLabel,
  isCurrent = false,
  emptyText = '아직 생성 전입니다.',
  generateLabel = '리포트 생성하기',
  // 공유 버튼 읽기용 이름 — 소비처가 언어에 맞춰 넘긴다 (pivit-work PW-2434).
  shareLabel = '공유',
  // 생성 중 — 아이콘 자리에 도는 표시
  generating = false,
  onGenerate,
  summary,
  stats = [],
  baseUrl = '',
  onClick,
  onShare,
}) {
  return (
    <div
      className={`report-mrow ${isCurrent ? 'is-active' : ''}`}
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
      <div className="report-mrow-period">{periodLabel}</div>

      {isCurrent ? (
        <>
          <div className="report-mrow-empty">{emptyText}</div>
          {/* 누를 손잡이가 없으면(읽기 전용 리포트 · pivit-work PW-3260) 죽은 버튼을 그리지 않는다. */}
          {onGenerate && (
          <div className="report-mrow-actions">
            <button
              type="button"
              className="report-generate-btn"
              aria-busy={generating || undefined}
              onClick={(e) => {
                e.stopPropagation();
                onGenerate?.();
              }}
            >
              {generating
                ? <Spinner size={20} />
                : <Icon src="/icons-solid/ai-chat-01.svg" size={20} color="var(--colors-base-white)" baseUrl={baseUrl} />}
              <span>{generateLabel}</span>
            </button>
          </div>
          )}
        </>
      ) : (
        <>
          <p className="report-mrow-summary">{summary}</p>
          {stats.map((stat) => (
            <div className="report-mrow-stat" key={stat.label}>
              <span className="report-mrow-stat-label">{stat.label}</span>
              <span className="report-mrow-stat-value">{stat.value}</span>
              <span className="report-mrow-stat-note">{stat.note}</span>
            </div>
          ))}
          {/* 읽기 전용 리포트는 공유 손잡이가 없다 — 죽은 버튼을 그리지 않는다. */}
          {onShare && (
          <div className="report-mrow-actions">
            <button
              type="button"
              className="report-row-share"
              aria-label={shareLabel}
              onClick={(e) => {
                e.stopPropagation();
                onShare();
              }}
            >
              <Icon src="/icons-solid/share-01.svg" size={20} color="var(--text-tertiary)" baseUrl={baseUrl} />
            </button>
          </div>
          )}
        </>
      )}
    </div>
  );
}
