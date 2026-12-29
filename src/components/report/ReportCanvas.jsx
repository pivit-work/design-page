import { useState } from 'react';
import Icon from '../shared/Icon.jsx';
import Tabs from '../shared/Tabs.jsx';
import ReportWeeklyRow from './ReportWeeklyRow.jsx';
import ReportStatsRow from './ReportStatsRow.jsx';
import ReportViewerModal from './ReportViewerModal.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';

/**
 * ReportCanvas — "리포트" 페이지 Pure 컴포넌트.
 * Figma node 16883:27926 기준 (Weekly 탭).
 *
 * 페이지 chrome:
 *   - 헤더: "리포트" 타이틀 + "생성된 리포트 · N개" 메타
 *   - 탭 row: Weekly / Monthly / Quarterly / Semi-annually / Annually
 *   - AI 안내 배너 (보라 톤)
 *   - 본문: 활성 탭에 따라 달라짐. Weekly = 주차별 리포트 row 리스트.
 *           Monthly/Quarterly/Semi-annually/Annually 는 추후 디자인 — 현재는
 *           동일 리스트를 표시 (placeholder 데이터).
 *
 * 모든 데이터는 props 로 받는다.
 */
const PERIOD_VALUES = ['weekly', 'monthly', 'quarterly', 'semiAnnually', 'annually'];

/**
 * 화면 문구 기본값. 소비자가 `labels` 로 덮는다 — 이 패키지는 i18n 을 모른다 (pivit-work PW-2434).
 * `{count}` 는 숫자로 바뀐다.
 */
const DEFAULT_LABELS = {
  title: '리포트',
  countLabel: '생성된 리포트',
  count: '{count}개',
  weekly: 'Weekly',
  monthly: 'Monthly',
  quarterly: 'Quarterly',
  semiAnnually: 'Semi-annually',
  annually: 'Annually',
  snippetCount: '스니핏 {count}개',
  activeDays: '활동일 {count}일',
  notGenerated: '아직 생성 전입니다.',
  share: '공유',
};

const fill = (text, count) => text.replace('{count}', String(count));

export default function ReportCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  baseUrl,
  // 헤더 우측 "생성된 리포트 · N개" 카운트.
  count = 0,
  // Period 탭 — controlled or uncontrolled.
  period,
  onPeriodChange,
  // 본문 데이터 (활성 period 의 콘텐츠 — wrapper 가 period 별로 내려줌)
  //   bannerText   AI 안내 배너 문구
  //   periodTitle  '이번 주'/'5월' 등 큰 타이틀
  //   periodRange  '2026년 4월 7일 ~ 4월 14일' 등 부제 (날짜 범위)
  //   listType     'weekly' → ReportWeeklyRow, 'stats' → ReportStatsRow
  //   reports      행 데이터 배열 (listType 별 shape)
  bannerText,
  periodTitle,
  periodRange,
  listType = 'weekly',
  reports = [],
  onReportClick,
  onReportShare,
  onReportGenerate,
  // 디테일 뷰 — selectedReport 가 있으면 본문이 TimelineWeeklyView 로 전환.
  // shape: 위 reports 행의 한 객체 (그 안의 weeklyReport 가 실제 리포트).
  //   기간 탭이면 weeklyReport 대신 periodReport `{ title, dateRange, summary, stats }` 를 실어
  //   같은 창에 ReportPeriodView 로 그린다 (pivit-work PW-2399).
  selectedReport,
  onCloseReport,
  // 리포트 창 닫기 X 의 aria-label (소비처가 i18n 문구를 넘긴다).
  closeLabel,
  // 주간 리포트 «OKR 달성도 변화» 절 제목 — 목표 체계 이름(PW-2587). 안 넘기면 시안 그대로.
  okrChangesLabel,
  blockersEmptyLabel,
  weeklyLabels,
  // 생성 중 — TimelineWeeklyView 의 로딩 비디오를 띄울지 여부.
  // 생성 버튼 클릭 직후 selectedReport 가 세팅되고 isGenerating=true 면
  // weeklyReport 가 도착할 때까지 로딩이 보이고, 도착하면 자연스럽게 리포트로 전환.
  isGenerating = false,
  // 생성 중 문구 — 소비처가 i18n 문구를 넘긴다 (PW-1385). 안 넘기면 시안 그대로.
  generatingLabel,
  // 목록 맨 위(이번 기간 행 자리)에 붙이는 안내 노드 — 체험 AI 를 다 써서 생성 버튼이 막혔거나
  // 금요일 자동 생성을 건너뛴 것을 알리는 앰버 안내 (timeline-feed policy §16 · 시안 timeline-app.jsx).
  aiNotice = null,
  // 목록 맨 아래 [더 보기] `{ label, loadingLabel?, loading? }` (pivit-work PW-1941) — 소비처가 문구까지
  // 만들어 넘기고, 더 남은 것이 없으면 빼서 버튼이 사라진다. 누르면 `onMore`.
  more,
  onMore,
  // 목록을 못 불러왔을 때 목록 자리에 대신 그리는 노드 — 소비처의 실패 안내 + [다시 시도] (pivit-work PW-2401).
  // 있으면 머리의 «N개»·목록·[더 보기]를 그리지 않는다. 실패를 «0개 · 아직 생성 전»으로 보이지 않게 하려는 것이고,
  // 탭·안내 띠·기간 머리는 그대로 둬 어느 탭이 실패했는지 남긴다.
  listStatus = null,
  // 화면 문구 묶음 — 키는 `DEFAULT_LABELS`. 빠진 키는 기본값 (pivit-work PW-2434).
  labels,
  // 여섯째 탭 «맞춤» `{ label, content }` (pivit-work PW-4286) — 값은 'custom'. 고르면 기간 머리 · 목록 자리에 content 를 그린다. 안 주면 다섯 탭 그대로다.
  custom,
  // 리포트 창을 소비처가 직접 그린다 (pivit-work PW-4286) — 주면 selectedReport 창 대신 이 노드를 놓는다.
  viewer,
}) {
  const L = { ...DEFAULT_LABELS, ...(labels ?? {}) };
  // 글자가 바뀌면 새 목록이 내려가 Tabs 가 밑줄 폭을 다시 잰다(언어를 바꾼 뒤).
  const periodItems = PERIOD_VALUES.map((value) => ({ value, label: L[value] }));
  if (custom) periodItems.push({ value: 'custom', label: custom.label });
  const [internalPeriod, setInternalPeriod] = useState('weekly');
  const effectivePeriod = period ?? internalPeriod;
  const handlePeriodClick = (next) => {
    if (onPeriodChange) onPeriodChange(next);
    else setInternalPeriod(next);
  };

  return (
    <main className="tl-page report-page">
      <div className="tl-page-header">
        <div className="tl-page-title-wrap">
          <h1 className={`tl-page-title${titleHelp ? ' tvh-title-row' : ''}`}>{L.title}{titleHelp}</h1>
          {!listStatus && <div className="tl-page-meta">
            <span className="tl-meta-label">{L.countLabel}</span>
            <span className="tl-meta-sep">·</span>
            <span className="tl-meta-count">{fill(L.count, count)}</span>
          </div>}
        </div>
      </div>

      <div className="tl-tabs-row">
        <Tabs
          items={periodItems}
          value={effectivePeriod}
          onChange={handlePeriodClick}
        />
      </div>

      {/* 생성된 리포트 보기 / 지금 생성하기 → 풀 모달 (Figma 17250:19627) */}
      {viewer}
      {!viewer && selectedReport && (
        <ReportViewerModal
          baseUrl={baseUrl}
          report={selectedReport.weeklyReport}
          generatedAt={selectedReport.generatedAt}
          isGenerating={isGenerating}
          generatingLabel={generatingLabel}
          closeLabel={closeLabel}
          okrChangesLabel={okrChangesLabel}
          blockersEmptyLabel={blockersEmptyLabel}
          weeklyLabels={weeklyLabels}
          ariaLabel={selectedReport.dateRange ?? selectedReport.periodLabel}
          periodReport={selectedReport.periodReport}
          onClose={onCloseReport}
        />
      )}

      <div className="report-body">
        <div className="report-ai-banner">
          <Icon
            src="/icons-solid/ai-chat-01.svg"
            size={14}
            color="var(--utility-purple-500, #7a5af8)"
            baseUrl={baseUrl}
          />
          <span>{bannerText}</span>
        </div>

        {custom && effectivePeriod === 'custom' ? custom.content : (<>
        <div className="report-period-head">
          {periodRange && <p className="report-period-range">{periodRange}</p>}
          {periodTitle && <h2 className="report-period-title">{periodTitle}</h2>}
        </div>

        {listStatus ?? (<>
        <div className="report-list">
          {aiNotice && <div className="report-ai-notice" data-testid="report-ai-notice">{aiNotice}</div>}
          {reports.map((r) => (listType === 'weekly' ? (
            <ReportWeeklyRow
              key={r.id}
              dateRange={r.dateRange}
              status={r.status}
              isActive={r.isActive}
              showGenerate={r.showGenerate}
              shareable={r.shareable && !!onReportShare}
              weekLabel={r.weekLabel}
              generateLabel={r.generateLabel}
              generating={isGenerating && !!r.showGenerate}
              snippetCount={r.snippetCount}
              activeDays={r.activeDays}
              healthScore={r.healthScore}
              healthLevel={r.healthLevel}
              summary={r.summary}
              baseUrl={baseUrl}
              snippetCountText={fill(L.snippetCount, r.snippetCount)}
              activeDaysText={fill(L.activeDays, r.activeDays)}
              shareLabel={L.share}
              onClick={onReportClick ? () => onReportClick(r) : undefined}
              onShare={onReportShare ? () => onReportShare(r) : undefined}
              onGenerate={onReportGenerate ? () => onReportGenerate(r) : undefined}
            />
          ) : (
            <ReportStatsRow
              key={r.id}
              periodLabel={r.periodLabel}
              isCurrent={r.isCurrent}
              generateLabel={r.generateLabel}
              generating={isGenerating && r.isCurrent}
              summary={r.summary}
              stats={r.stats}
              baseUrl={baseUrl}
              emptyText={L.notGenerated}
              shareLabel={L.share}
              // 생성 전인 이번 기간 줄은 열 리포트가 없다 — 누를 수 있는 줄(버튼·포커스)로 그리지 않는다 (pivit-work PW-2399)
              onClick={onReportClick && !r.isCurrent ? () => onReportClick(r) : undefined}
              onShare={onReportShare ? () => onReportShare(r) : undefined}
              onGenerate={onReportGenerate ? () => onReportGenerate(r) : undefined}
            />
          )))}
        </div>
        {more && (
          <LoadMoreButton
            label={more.label}
            loadingLabel={more.loadingLabel}
            loading={!!more.loading}
            onClick={onMore}
          />
        )}
        </>)}
        </>)}
      </div>
    </main>
  );
}
