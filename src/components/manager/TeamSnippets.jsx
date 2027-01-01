import { useState } from 'react';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import TeamSnippetSidebar from './TeamSnippetSidebar.jsx';
import TeamSnippetFeed from './TeamSnippetFeed.jsx';
import LoadingState from '../shared/LoadingState.jsx';

/**
 * TeamSnippets — 매니저 팀 스니핏 탭 본문.
 * Figma 17026:25297 / 17421:18420 / 17421:19479 / 17421:20057.
 *
 * data: { periods: [string | { id, label }], redFlagCount, submitted: { done, total },
 *   members, weekHealth, aiSummary, byDate, byKr }
 * `aiSummary` 는 선택이다 — 안 넘기면 사이드바의 «AI 팀 요약» 카드가 없다(pivit-work PW-1262).
 *
 * 기간 칩·레드 플래그 토글·팀원 필터는 **안 넘기면** 여기서 UI 상태로 관리한다(데모).
 * 실데이터를 붙이는 소비자는 그 셋이 실제로 데이터를 걸러야 하므로 값과 바꾸는 함수를
 * 함께 넘겨 밖에서 소유한다(pivit-work PW-766):
 *   period + onPeriodChange · redFlagOnly + onRedFlagChange · memberFilter + onMemberFilterChange
 * 팀원 필터 값은 이름이다. 단 `members` 에 `id` 를 주면 id 가 된다 — 이름이 같은 두 사람을
 * 따로 고르려면 id 를 준다(pivit-work PW-1373). 그때 byDate·byKr 항목에도 `memberId` 를 싣는다.
 *
 * 조회 상태도 데이터를 가진 쪽만 안다:
 *   loading      true 면 사이드바·피드 대신 `labels.loading` 한 줄
 *   feedNotice   피드 위에 얹는 안내(불러오기 실패 등). 없으면 null
 *   submittedNotice  있으면 «오늘 제출 현황»의 «done / total» 대신 이것을 그린다.
 *                조회가 실패해 제출 수를 모를 때 «0 / N명»이 «아무도 안 냈다»로
 *                읽히지 않게 한다(pivit-work PW-1392). 없으면 null
 *   emptyLabel   걸러진 스니핏이 0건일 때 피드 안에 띄우는 문구. 실패 중에는 안 넘긴다
 *   teamEmpty    담당 팀원이 0명일 때 피드 자리에 그리는 팀 레벨 빈 상태(title·description·actionLabel·onAction).
 *                넘기면 emptyLabel 대신 이것을 그린다
 *
 * labels: { redFlag, todayStatus, submittedTotal, submittedNote, loading } — 안 넘기면 한국어 기본값.
 *   submittedNote 가 있으면 «done / total» 대신 «done» 옆에 그 글을 작게 둔다 — 토·일요일 «주말에는 세지 않아요»
 *   (pivit-work PW-2296 · 기획 manager-view §3-3).
 *   missing — 팀원 줄 회색 점(`members[].missing`)의 말풍선·화면 읽기 이름. 기본 «미제출» (pivit-work PW-3318).
 *   sidebar · feed — 왼쪽 칸(TeamSnippetSidebar)과 피드(TeamSnippetFeed)의 labels 로 그대로 내려간다 (pivit-work PW-3926).
 * showSubmittedBar  true 면 평일(submittedNote 없음)에 «done / total명» 옆 같은 줄에 진행 바(done ÷ total)를 둔다.
 *   모양은 같은 탭 «기여 KR» 바(.mgr-ts-kr-track · .mgr-ts-kr-fill.is-good) 그대로. total 0 이면 빈 트랙.
 *   주말(submittedNote)·조회 실패(submittedNotice)에는 바가 없다 (pivit-work PW-3888 · 기획 manager-view §3-3).
 * feedTab · onFeedTabChange · filterCount · feedFooter — 카드를 나눠 받는 소비자용. 피드(TeamSnippetFeed)로 그대로 내려간다 (pivit-work PW-4079).
 * testIds: { redFlag, submitted, submittedBar, empty } — 소비자 테스트가 잡는 자리.
 */
const DEFAULT_LABELS = {
  redFlag: '레드 플래그',
  todayStatus: '오늘 제출 현황',
  missing: '미제출',
};

const submittedPercent = ({ done, total }) =>
  total > 0 ? Math.min(100, Math.max(0, Math.round((done / total) * 100))) : 0;

const periodId = (p) => (typeof p === 'string' ? p : p.id);
const periodLabel = (p) => (typeof p === 'string' ? p : p.label);

export default function TeamSnippets({
  data,
  onOneOnOne,
  onOpenSnippet,
  icons,
  baseUrl = '',
  period: periodProp,
  onPeriodChange,
  redFlagOnly: redFlagProp,
  onRedFlagChange,
  memberFilter: memberProp,
  onMemberFilterChange,
  loading = false,
  feedNotice = null,
  submittedNotice = null,
  showSubmittedBar = false,
  emptyLabel,
  teamEmpty,
  labels: labelsProp,
  testIds = {},
  feedTab,
  onFeedTabChange,
  filterCount,
  feedFooter = null,
  /**
   * 필터 줄 오른쪽 끝 버튼 하나 `{ label, onClick, testId }` (pivit-work PW-3857 «# 팀 공통 태그»).
   * 모양은 같은 줄 레드플래그 버튼(.mgr-ts-chip)과 같고 개수 딱지는 없다. 안 주면 줄이 지금 그대로다.
   */
  filterEndAction = null,
}) {
  const labels = { ...DEFAULT_LABELS, ...labelsProp };
  const [periodState, setPeriodState] = useState('전체');
  const [redFlagState, setRedFlagState] = useState(false);
  const [memberState, setMemberState] = useState(null);

  const period = periodProp !== undefined ? periodProp : periodState;
  const setPeriod = onPeriodChange ?? setPeriodState;
  const redFlagOnly = redFlagProp !== undefined ? redFlagProp : redFlagState;
  const setRedFlagOnly = onRedFlagChange ?? setRedFlagState;
  const memberFilter = memberProp !== undefined ? memberProp : memberState;
  const setMemberFilter = onMemberFilterChange ?? setMemberState;
  const selectedMember = memberFilter == null
    ? null
    : data.members.find((m) => (m.id ?? m.name) === memberFilter);

  return (
    <div className="mgr-ts">
      <div className="mgr-ts-chips">
        <SegmentedControl
          items={data.periods.map((p) => ({ value: periodId(p), label: periodLabel(p) }))}
          value={period}
          onChange={setPeriod}
        />
        <button
          type="button"
          data-testid={testIds.redFlag}
          className={`mgr-ts-chip is-redflag${redFlagOnly ? ' is-active' : ''}`}
          onClick={() => setRedFlagOnly(!redFlagOnly)}
        >
          {labels.redFlag} <b>{data.redFlagCount}</b>
        </button>
        {filterEndAction && (
          <button
            type="button"
            data-testid={filterEndAction.testId}
            className="mgr-ts-chip is-redflag is-end"
            onClick={filterEndAction.onClick}
          >
            {filterEndAction.label}
          </button>
        )}
      </div>

      <div className="mgr-ts-submit" data-testid={testIds.submitted}>
        <p className="mgr-ts-submit-label">{labels.todayStatus}</p>
        {submittedNotice ?? (
          <div className="mgr-ts-submit-row">
            <p className="mgr-ts-submit-count">
              {labels.submittedNote ? (
                // 토·일요일 — 숫자는 쓴 사람 그대로, «/ N명» 자리에 안내 한 줄 (pivit-work PW-2296)
                <>{data.submitted.done} <span className="mgr-ts-note">{labels.submittedNote}</span></>
              ) : (
                <>{data.submitted.done} / {labels.submittedTotal ?? `${data.submitted.total}명`}</>
              )}
            </p>
            {showSubmittedBar && !labels.submittedNote && (
              // 평일 진행 바 = done ÷ total — 분모 0 이면 빈 트랙 (pivit-work PW-3888 · manager-view §3-3 W2)
              <div className="mgr-ts-kr-track" data-testid={testIds.submittedBar} aria-hidden="true">
                <div className="mgr-ts-kr-fill is-good" style={{ width: `${submittedPercent(data.submitted)}%` }} />
              </div>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <LoadingState>{labels.loading}</LoadingState>
      ) : (
        <div className="mgr-ts-body">
          <TeamSnippetSidebar
            members={data.members}
            weekHealth={data.weekHealth}
            aiSummary={data.aiSummary}
            selectedMember={memberFilter}
            onSelectMember={setMemberFilter}
            icons={icons}
            baseUrl={baseUrl}
            missingLabel={labels.missing}
            labels={labels.sidebar}
          />
          <div className="mgr-ts-feedcol">
            {feedNotice}
            <TeamSnippetFeed
              icons={icons}
              baseUrl={baseUrl}
              byDate={data.byDate}
              byKr={data.byKr}
              memberFilter={memberFilter}
              memberFilterLabel={selectedMember?.name}
              redFlagOnly={redFlagOnly}
              onClearMember={() => setMemberFilter(null)}
              onClearRedFlag={() => setRedFlagOnly(false)}
              onOneOnOne={onOneOnOne}
              onOpenSnippet={onOpenSnippet}
              emptyLabel={emptyLabel}
              teamEmpty={teamEmpty}
              emptyTestId={testIds.empty}
              labels={labels.feed}
              feedTab={feedTab}
              onFeedTabChange={onFeedTabChange}
              filterCount={filterCount}
              footer={feedFooter}
            />
          </div>
        </div>
      )}
    </div>
  );
}
