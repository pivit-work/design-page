import { useState } from 'react';
import Icon from '../shared/Icon.jsx';
import Button from '../shared/Button.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import SnippetMemberAvatars from './SnippetMemberAvatars.jsx';
import SnippetListRow from './SnippetListRow.jsx';
import DatePicker from '../shared/DatePicker.jsx';
import Switch from '../shared/Switch.jsx';
import { matchesQuery } from './snippetSearch.js';
import { formatToolbarDate } from '../timeline/timelineLabels.js';
import EmptyPaper from '../shared/EmptyPaper.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';
import LoadingState from '../shared/LoadingState.jsx';
import Spinner from '../shared/Spinner.jsx';
import { rangeMark } from '../shared/displayDay.js';

/**
 * SnippetCanvas — "스니핏" (스니핏 히스토리) 페이지 Pure 컴포넌트.
 * Figma: 멤버 뷰 16960:13435 / 매니저 뷰 16960:20541 / 리스트 16960:20172.
 *
 * 매니저 뷰는 멤버 뷰 위에 멤버 아바타 행이 추가된 형태. isManagerView 로 분기.
 * 그 토글은 개발 확인용 — 타이틀 옆 작은 토글 버튼으로 노출.
 *
 * 날짜 범위 시작/종료 버튼은 클릭 시 DatePicker 캘린더 팝오버를 띄운다.
 * dateFrom/dateTo + onDateFromChange/onDateToChange 를 넘기면 호스트가 값을
 * 소유하고(controlled), 안 넘기면 initialDateFrom/To 로 내부 state 를 쓴다(데모).
 *
 * 모든 데이터는 props 로 받는다.
 *
 * `placeholder` 를 주면 헤더·본문 대신 같은 페이지 칸(`.tl-page.snippet-page`)에 그것만
 * 그린다 — 목록을 불러오지 못했을 때처럼 캔버스를 그릴 데이터가 없을 때. 페이지 칸 밖에서
 * 따로 그리면 위·오른쪽 여백이 헤더 카드 자리와 어긋난다.
 */
// 기간 빠른 선택 5종 — 기획 daily-snippet-spec §11.2/§11.3 정본
// (이번 주 / 지난 주 / 이번 달 / 지난 달 / 전체). "지난 주" 가 빠져 있어
// "지난 월~일" 한 주를 한 번에 잡을 방법이 없었다(PW-145).
const PERIOD_KEYS = ['thisWeek', 'lastWeek', 'thisMonth', 'lastMonth', 'all'];

/**
 * 화면 문구 — 기본값은 한국어(디자인 프리뷰·한국어 화면이 지금 그대로 보이게).
 * 앱은 `labels` 로 화면 언어 문구를 넘기고, 넘긴 키만 덮어쓴다 (pivit-work PW-2329).
 * 기간 버튼 날짜는 화면 언어(`<html lang>`)를 따른다 — 한국어 「10월 26일」(올해가 아니면 연도까지) / 영어 「October 26, 2026」.
 */
const DEFAULT_SNIPPET_CANVAS_LABELS = {
  title: '스니핏',
  subtitle: '과거에 작성한 데일리 스니핏을 날짜별로 조회합니다.',
  write: '스니핏 작성',
  periods: { thisWeek: '이번 주', lastWeek: '지난 주', thisMonth: '이번 달', lastMonth: '지난 달', all: '전체' },
  periodAria: '기간 선택',
  searchPlaceholder: '키워드 또는 태그로 검색',
  recordCount: '기록 수',
  recordCountValue: (n) => `${n}개`,
  avgHealth: '평균 헬스',
  avgWrite: '평균 작성',
  clearSearch: '검색 지우기',
  emptyPeriod: '해당 조건에 맞는 스니핏이 없습니다.',
  showAllPeriod: '전체 기간 보기',
  noResult: (q) => `"${q}"에 대한 검색 결과가 없습니다.`,
  emptyTitleOther: '아직 작성된 스니핏이 없습니다',
  emptyTitle: '아직 작성한 스니핏이 없습니다',
  emptyDesc: ['오늘의 스니핏을 작성하여 업무 맥락을 기록해보세요.', 'AI가 OKR 달성 근거로 자동 연결합니다.'],
  writeNow: '지금 작성하기',
  // 목록 줄 오른쪽 끝 시각 — 타임라인 스니핏 상세 「{시각} 작성」과 같은 꼴 (pivit-work PW-3099)
  stampWritten: (date) => `${date} 작성`,
  stampUpdated: (date) => `${date} 수정`,
};

// 막대 높이 — 칸(26) 안에서 점수/10 비율, 아주 낮은 점수도 보이게 3 이상 (기획 스니핏 작성 §10-A.1).
const TREND_TRACK_HEIGHT = 26;
const trendBarHeight = (score) =>
  Math.max(3, Math.round((Math.min(10, Math.max(0, score)) / 10) * TREND_TRACK_HEIGHT));
// 색 구간은 매니저 「이번 주 헬스」 점(.mgr-ts-dot)과 같다 — 8↑ 좋음 · 6~7 주의 · 5↓ 나쁨.
const trendTier = (score) => {
  const n = Math.round(score);
  return n >= 8 ? 'good' : n >= 6 ? 'warn' : 'bad';
};

function HealthTrendBars({ days = [] }) {
  return (
    <div className="snippet-trend" data-testid="snippet-health-trend">
      {days.map((d) => (
        <div className="snippet-trend-day" key={d.key} title={d.title}>
          {/* off: 쓸 날이 아니었던 날(종일 휴가 · 시작 전) — 미작성 빈 칸과 가르는 점선 칸 (기획 스니핏 작성 §11-A.1 · §11-A.4 · PW-2376) */}
          <span className={`snippet-trend-track${d.off ? ' is-off' : ''}`}>
            {d.score != null && (
              <span
                className={`snippet-trend-bar is-${trendTier(d.score)}`}
                style={{ height: trendBarHeight(d.score) }}
              />
            )}
          </span>
          <span className={`snippet-trend-weekday${d.isToday ? ' is-today' : ''}`}>{d.weekday}</span>
        </div>
      ))}
    </div>
  );
}

export default function SnippetCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430). 안 주면 지금과 같다. */
  titleHelp,
  baseUrl,
  // 필터 — 기간 segmented
  periodTab,
  onPeriodTabChange,
  // 날짜 범위 초기값 (Date). 생략 시 데모 기본값. controlled 일 때는 무시된다.
  initialDateFrom,
  initialDateTo,
  // 날짜 범위 — controlled. 값을 넘기면 호스트가 소유하고, 캘린더에서 고른 날짜는
  // onDateFromChange/onDateToChange 로만 나간다(내부 state 를 쓰지 않음).
  dateFrom: dateFromProp,
  dateTo: dateToProp,
  onDateFromChange,
  onDateToChange,
  // 화면 문구 — DEFAULT_SNIPPET_CANVAS_LABELS 의 키 중 넘긴 것만 덮어쓴다
  labels,
  // 검색어 (표시만) — 안 주면 labels.searchPlaceholder
  searchPlaceholder,
  // 통계 카드
  recordCount = 0,
  avgHealth = '-',
  avgWrite = '-',
  // 「평균 헬스」 칸 안 최근 5영업일 막대 (기획 스니핏 작성 §10-A · PW-1513). 생략하면 칸은 예전 그대로다.
  //   { status: 'loading' | 'ready' | 'empty' | 'error', caption, days: [{ key, weekday, title, score, isToday }] }
  //   loading 은 빈 칸 5개, ready 는 막대, empty·error 는 막대 없이 caption 만. 문구는 호스트가 정한다.
  healthTrend,
  // 매니저 뷰 토글 + 멤버 목록
  // showManagerToggle: 호스트가 역할 게이트를 걸 때 false (기본은 노출 — 데모 유지).
  showManagerToggle = true,
  isManagerView = false,
  onToggleManagerView,
  members = [],
  selectedMemberId,
  onSelectMember,
  // 작성 액션
  onWriteSnippet,
  onWriteNow,
  // 스니핏 리스트 — 비어 있으면 빈 상태, 있으면 리스트 렌더.
  //   shape: { id, dateLabel, summary, timestamp, recent?, edited? }
  //   edited — 「… 수정」으로 쓸 줄(앱이 넘김, PW-3099). 안 주면 recent 를 따른다(미리보기).
  snippets = [],
  onSnippetClick,
  // 헤더·본문 대신 페이지 칸에 그릴 것(불러오기 실패 등). 없으면 평소 화면.
  placeholder,
  // 리스트 맨 아래 [더 보기] `{ label, loadingLabel?, loading? }` (pivit-work PW-1941) — 호스트가 앞 몇 건만
  // 받았을 때. 검색 중에는 그리지 않는다(검색은 호스트가 기간 안을 다 받아 둔 뒤 거른다 — `searchOnHost` 면 그린다). 누르면 `onMore`.
  more,
  onMore,
  // 검색어가 바뀔 때 호스트에 알린다 (PW-1941) — 앞 몇 건만 받은 호스트가 검색 전에 나머지를 받게.
  onSearchChange,
  // 'loading' · 'failed' 이면 0건이어도 빈 화면 글을 그리지 않는다 (공통 글 정책서 §4 · pivit-work PW-4387)
  listState = 'ready',
  // 다른 기간에는 쓴 스니핏이 있다 — 0건이면 «아직 없습니다»가 아니라 기간을 푸는 단추를 보인다
  hasOtherPeriod = false,
  // true 면 호스트가 검색어로 찾아 온 행을 그대로 그린다 (pivit-work PW-2445) — 서버가 본문까지 찾아 온 행을
  // 여기서 요약·날짜·태그로 다시 걸러 지우지 않게. 검색 중에도 [더 보기]를 그린다.
  searchOnHost = false,
  // 목록 맨 위(헤더 아래 · 기간 필터 위) 안내 한 줄 (pivit-work PW-3260 · spec-billing §6.3.10 ①) — 닫기 없음.
  //   { text, actionLabel?, onAction?, trailingText? } — actionLabel + onAction 이면 끝에 글자 버튼, 아니면 trailingText 한 마디.
  //   안 주면 지금과 같다.
  notice,
}) {
  const L = labels ? { ...DEFAULT_SNIPPET_CANVAS_LABELS, ...labels } : DEFAULT_SNIPPET_CANVAS_LABELS;
  const periodItems = PERIOD_KEYS.map((value) => ({
    value,
    label: L.periods[value] ?? DEFAULT_SNIPPET_CANVAS_LABELS.periods[value],
  }));
  const [innerDateFrom, setInnerDateFrom] = useState(initialDateFrom ?? new Date(2026, 3, 10));
  const [innerDateTo, setInnerDateTo] = useState(initialDateTo ?? new Date(2026, 3, 15));
  const dateFrom = dateFromProp ?? innerDateFrom;
  const dateTo = dateToProp ?? innerDateTo;
  // 열린 picker: null | 'from' | 'to' + anchor 정보.
  const [picker, setPicker] = useState(null);
  // 검색어 — summary/dateLabel/tags 로 필터 + 결과 하이라이트.
  const [searchQuery, setSearchQuery] = useState('');
  const hasSearch = searchQuery.trim().length > 0;
  const filteredSnippets = hasSearch && !searchOnHost
    ? snippets.filter((s) => matchesQuery(s, searchQuery))
    : snippets;
  const isEmpty = filteredSnippets.length === 0;

  const openPicker = (which, e) => {
    const el = e.currentTarget;
    setPicker({ which, rect: el.getBoundingClientRect(), el });
  };
  const closePicker = () => setPicker(null);
  const handlePick = (d) => {
    if (picker?.which === 'from') {
      if (dateFromProp === undefined) setInnerDateFrom(d);
      onDateFromChange?.(d);
    } else if (picker?.which === 'to') {
      if (dateToProp === undefined) setInnerDateTo(d);
      onDateToChange?.(d);
    }
    closePicker();
  };

  if (placeholder != null) {
    return <main className="tl-page snippet-page">{placeholder}</main>;
  }

  return (
    <main className="tl-page snippet-page">
      {/* 헤더 카드 — 타이틀 + 부제 + 우측 "스니핏 작성" 버튼 */}
      <div className="snippet-header">
        <div className="snippet-header-info">
          <div className="snippet-title-row">
            <h1 className="snippet-title">{L.title}</h1>
            {titleHelp}
            {/* 개발 확인용 매니저 뷰 토글 */}
            {showManagerToggle && (
              <label className="snippet-view-switch" title="개발 확인용: 매니저/멤버 뷰 전환">
                <Switch checked={isManagerView} onChange={() => onToggleManagerView?.()} />
                매니저 모드
              </label>
            )}
          </div>
          <p className="snippet-subtitle">
            {L.subtitle}
          </p>
        </div>
        <button type="button" className="snippet-write-btn" onClick={onWriteSnippet}>
          <Icon src="/icons-solid/pencil-01.svg" size={20} color="var(--text-primary-on-brand)" baseUrl={baseUrl} />
          <span>{L.write}</span>
        </button>
      </div>

      <div className="snippet-body">
        {isManagerView && (
          <SnippetMemberAvatars
            members={members}
            selectedId={selectedMemberId}
            onSelect={onSelectMember}
          />
        )}

        {notice && (
          <div className="snippet-notice" role="note" data-testid="snippet-notice">
            <span>{notice.text}</span>
            {notice.actionLabel && notice.onAction ? (
              <Button className="snippet-notice-action" onClick={notice.onAction}>
                {notice.actionLabel}
              </Button>
            ) : (
              notice.trailingText && <span className="snippet-notice-tail">{notice.trailingText}</span>
            )}
          </div>
        )}

        {/* 필터 row — 기간 segmented + 날짜 범위 + 검색 */}
        <div className="snippet-filter-row">
          <SegmentedControl
            items={periodItems}
            value={periodTab}
            onChange={onPeriodTabChange}
            ariaLabel={L.periodAria}
          />
          <button
            type="button"
            className={`snippet-date-btn ${picker?.which === 'from' ? 'is-open' : ''}`}
            onClick={(e) => openPicker('from', e)}
          >
            <Icon src="/icons/calendar.svg" size={20} color="var(--text-tertiary)" baseUrl={baseUrl} />
            <span>{formatToolbarDate(dateFrom)}</span>
          </button>
          <span className="snippet-date-sep">{rangeMark()}</span>
          <button
            type="button"
            className={`snippet-date-btn ${picker?.which === 'to' ? 'is-open' : ''}`}
            onClick={(e) => openPicker('to', e)}
          >
            <Icon src="/icons/calendar.svg" size={20} color="var(--text-tertiary)" baseUrl={baseUrl} />
            <span>{formatToolbarDate(dateTo)}</span>
          </button>
          <div className={`snippet-search ${hasSearch ? 'is-active' : ''}`}>
            <Icon src="/icons/search-sm.svg" size={20} color="var(--text-tertiary)" baseUrl={baseUrl} />
            <input
              type="text"
              placeholder={searchPlaceholder ?? L.searchPlaceholder}
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                onSearchChange?.(e.target.value);
              }}
            />
          </div>
        </div>

        {/* 통계 카드 3개 */}
        <div className="snippet-stats">
          <div className="snippet-stat-card">
            <span className="snippet-stat-label">{L.recordCount}</span>
            <span className="snippet-stat-value">{L.recordCountValue(recordCount)}</span>
          </div>
          {healthTrend ? (
            <div className="snippet-stat-card">
              <div className="snippet-stat-head">
                <span className="snippet-stat-label">{L.avgHealth}</span>
                <span className="snippet-stat-caption">{healthTrend.caption}</span>
              </div>
              <div className="snippet-stat-value-row">
                <span className="snippet-stat-value">{avgHealth}</span>
                {(healthTrend.status === 'loading' || healthTrend.status === 'ready') && (
                  <HealthTrendBars days={healthTrend.days} />
                )}
              </div>
            </div>
          ) : (
            <div className="snippet-stat-card">
              <span className="snippet-stat-label">{L.avgHealth}</span>
              <span className="snippet-stat-value">{avgHealth}</span>
            </div>
          )}
          <div className="snippet-stat-card">
            <span className="snippet-stat-label">{L.avgWrite}</span>
            <span className="snippet-stat-value">{avgWrite}</span>
          </div>
        </div>

        {/* 본문 — 빈 상태 / 검색 결과 없음 / 스니핏 리스트 */}
        {isEmpty && listState !== 'ready' ? (
          listState === 'loading' && <LoadingState size="inline" data-testid="snippet-list-loading"><Spinner /></LoadingState>
        ) : isEmpty ? (
          hasSearch ? (
            <div className="snippet-noresult">
              <FilteredEmpty
                text={L.noResult(searchQuery.trim())}
                by="search"
                clearLabel={L.clearSearch}
                onClear={() => {
                  setSearchQuery('');
                  onSearchChange?.('');
                }}
                testId="snippet-no-match"
              />
            </div>
          ) : hasOtherPeriod ? (
            <div className="snippet-noresult">
              <FilteredEmpty
                text={L.emptyPeriod}
                clearLabel={L.showAllPeriod}
                onClear={() => onPeriodTabChange?.('all')}
                testId="snippet-empty-period"
              />
            </div>
          ) : (
            <div className="snippet-empty">
              <div className="snippet-empty-inner">
                <EmptyPaper className="snippet-empty-paper" baseUrl={baseUrl} />
                {isManagerView ? (
                  // 매니저가 멤버의 스니핏을 볼 때 — 안내문/작성 버튼 없이 타이틀만.
                  <p className="snippet-empty-title">{L.emptyTitleOther}</p>
                ) : (
                  <>
                    <p className="snippet-empty-title">{L.emptyTitle}</p>
                    <p className="snippet-empty-desc">
                      {L.emptyDesc[0]}
                      <br />
                      {L.emptyDesc[1]}
                    </p>
                    <button type="button" className="snippet-empty-btn" onClick={onWriteNow}>
                      <Icon src="/icons-solid/pencil-01.svg" size={20} color="var(--text-secondary)" baseUrl={baseUrl} />
                      <span>{L.writeNow}</span>
                    </button>
                  </>
                )}
              </div>
            </div>
          )
        ) : (
          <div className="snippet-list">
            {filteredSnippets.map((s) => (
              <SnippetListRow
                key={s.id}
                dateLabel={s.dateLabel}
                summary={s.summary}
                timestamp={s.timestamp}
                recent={s.recent}
                stampText={(s.edited ?? s.recent) ? L.stampUpdated(s.timestamp) : L.stampWritten(s.timestamp)}
                highlight={searchQuery}
                badge={s.badge}
                onClick={onSnippetClick ? () => onSnippetClick(s) : undefined}
              />
            ))}
          </div>
        )}
        {(!hasSearch || searchOnHost) && !isEmpty && more && (
          <LoadMoreButton
            label={more.label}
            loadingLabel={more.loadingLabel}
            loading={!!more.loading}
            onClick={onMore}
          />
        )}
      </div>

      {picker && (
        <DatePicker
          anchorRect={picker.rect}
          anchorEl={picker.el}
          selectedDate={picker.which === 'from' ? dateFrom : dateTo}
          onSelect={handlePick}
          onClose={closePicker}
        />
      )}
    </main>
  );
}
