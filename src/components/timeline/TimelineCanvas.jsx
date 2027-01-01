import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Icon from '../shared/Icon.jsx';
import NameColumn from './NameColumn.jsx';
import TimelineGrid from './TimelineGrid.jsx';
import CalendarMonthView from './CalendarMonthView.jsx';
import CalendarWeekView from './CalendarWeekView.jsx';
import MeetingModal from './MeetingModal.jsx';
import EventHoverCard from './EventHoverCard.jsx';
import CellPicker from './CellPicker.jsx';
import DayEventsPopover from './DayEventsPopover.jsx';
import DayEventsHoverCard from './DayEventsHoverCard.jsx';
import { CalendarTaskRail, CalendarTaskSwitch } from './CalendarTasks.jsx';
import DatePickerPopover from './DatePickerPopover.jsx';
import CustomSelect from './CustomSelect.jsx';
import DragPreview from './DragPreview.jsx';
import useScrollMirror from './hooks/useScrollMirror.js';
import useHorizontalDragScroll from './hooks/useHorizontalDragScroll.js';
import useTimelineDnD from './hooks/useTimelineDnD.js';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import StepNavButton, { StepNav } from '../shared/StepNav.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import LoadingState from '../shared/LoadingState.jsx';

// 보기 고르기 — 툴바 맨 앞 segmented control (Figma 17757:36490). 종전 머리글 탭 줄은 시안에서 빠졌다.
// 이름은 화면 언어 문구(labels)에서 — 아래 렌더에서 붙인다 (PW-2373).
const TIMELINE_TAB_VALUES = ['gantt', 'calendar'];

// 캘린더 탭 보기 단위 — 주/월. (간트 탭의 viewUnit 과는 별개 개념)
const CAL_VIEW_VALUES = ['week', 'month'];
import { TimelineDataProvider } from './TimelineDataContext.jsx';
import FilterMenuPopover, { FILTER_TYPES } from './FilterMenuPopover.jsx';
import FilterDropdown from './FilterDropdown.jsx';
import GroupAddModal from './GroupAddModal.jsx';
import InternalEmployeeModal from './InternalEmployeeModal.jsx';
import ExternalEmployeeModal from './ExternalEmployeeModal.jsx';
import EventAddModal from './EventAddModal.jsx';
import SnippetModal from './SnippetModal.jsx';
import SnippetDetailModal from './SnippetDetailModal.jsx';
import SnippetPromptModal from './SnippetPromptModal.jsx';
import {
  TODAY_STR,
  HOURS,
  HOUR_W,
  formatIsoDate,
  getTodayStr,
  SNIPPET_COLORS,
  memberTokenPalette,
} from './constants.js';
import { TimelineLabelsContext, mergeTimelineLabels, formatToolbarDate, formatEventDate } from './timelineLabels.js';
import { spanText } from '../shared/displayDay.js';

const parseIsoDate = (s) => {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export default function TimelineCanvas({
  icons,
  /**
   * 화면 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430 · 커트 2026-10-31) — 이 화면엔 제목 글자가 없어
   * 도구 줄 왼쪽 묶음의 끝(거르기 바로 뒤)에 둔다. 안 주면 지금과 같다.
   */
  titleHelp,
  baseUrl,
  // 데이터 주입 — 생략하면 constants 의 mock 데이터 사용 (디자인 프리뷰 용도).
  members,
  meetings,
  snippets,
  getEventsForDate,
  // 초기 그룹. 드래그 리오더는 내부 state 로 관리되며 변경 시 onGroupsChange 가 호출된다.
  initialGroups,
  onGroupsChange,
  // 사람을 끌어 놓았을 때 그룹 구성을 정하는 규칙 — ({ groups, memberId, fromGroupId,
  // toGroupId, index }) => 새 groups (바꿀 것이 없으면 null). 미주입 시 출발 그룹에서만
  // 빼서 놓은 그룹에 넣는다(useTimelineDnD 의 moveMemberBetweenGroups).
  resolveMemberDrop,
  // 간트 일 뷰에서 미팅 필터 기준 날짜 (ISO YYYY-MM-DD). 기본값은 TODAY_STR(mock용).
  ganttDayDate,
  // 스니핏 CTA 상태머신은 상위에서 제어할 수도 있다. 생략 시 내부 상태 사용.
  snippetState: snippetStateProp,
  onSnippetCreate,
  // 사용자 기준 오늘(`YYYY-MM-DD`). 주면 그보다 뒤 날짜 칸의 셀 피커에서 스니핏 작성을 끈다 (PW-1421).
  todayDate,
  snippetFutureLabel,
  onSnippetEdit,
  // 스니핏 상세 팝오버의 "스니핏 전체 보기" — (snippet). 미주입이거나 해당
  // 스니핏의 canOpen 이 false 면 버튼 자체가 렌더되지 않는다(권한은 앱이 판단).
  onSnippetOpen,
  // 진입 시 뜨는 스니핏 작성 유도 프롬프트. 주입하면 controlled — 노출 여부를
  // 상위가 정하고(예: 오후 5시 이후·오늘 미작성·오늘 이미 닫음), 닫으면
  // onSnippetPromptDismiss 로 통지한다. 생략하면 지금까지처럼 마운트 시 항상 뜬다.
  snippetPromptOpen: snippetPromptOpenProp,
  onSnippetPromptDismiss,
  // 일 뷰에서만 보이는 "이벤트 추가" 버튼 클릭.
  onAddEvent,
  // NameColumn 하단 버튼 3종. 미주입 시 no-op(버튼 클릭해도 아무 일 없음).
  // onAddGroup(reveal) — 호스트가 그룹을 붙인 뒤 reveal() 을 부르면 새 그룹까지 스크롤한다.
  onAddGroup,
  onAddInternalMember,
  onAddExternalMember,
  // 그룹 헤더 "멤버 추가"(+) 클릭 — 그 그룹 id 를 인자로. 미주입 시 no-op.
  onGroupAddMember,
  // 멤버 행 "상세 보기"(>) 클릭 — 그 멤버 id 를 인자로. 미주입 시 no-op.
  onMemberDetail,
  // 현재 로그인 사용자(ME) id. 디폴트 그룹에서 본인 제거 버튼을 숨기는 데 사용.
  currentUserId,
  // 직접 만든 그룹에 멤버가 0명일 때 그 그룹 자리에 한 줄 띄울 안내 (pivit-work PW-1513 · 피드 view-spec 엣지케이스).
  // 생략하면 예전처럼 머리 행만 그린다.
  emptyGroupText,
  // 간트 빈 상태 안내 (pivit-work PW-2403 · 피드 정책 §9). 고른 날에 아무도 기록이 없으면 시간 칸 가운데에 emptyDayText,
  // 그날 기록은 있는데 그룹 안 사람 모두가 받아 둔 기록에 없으면 그 그룹 아래에 emptyTeamText 한 줄. 둘은 함께 뜨지 않는다.
  // 생략하면 안내를 그리지 않는다 — 호스트는 기록을 다 받기 전·조회 실패 때 넘기지 않는다(«아무도 안 썼다»로 읽히지 않게).
  emptyDayText,
  emptyTeamText,
  // 팀 안내 판정에서 «기록 있음»으로 셀 사람 id 배열 (pivit-work PW-3140). 호스트가 보이는 기간만 받으면, 받아 둔 기록엔 없지만
  // 다른 기간에 기록이 있는 사람이 생긴다 — 그 사람이 든 그룹엔 팀 안내를 달지 않는다. 생략하면 받아 둔 기록만 본다.
  teamRecordMemberIds,
  // 필터 타입 controlled — 주입 시 외부 state 로 동기화되고 onFilterChange 로
  // 통지. 생략하면 내부 state (전체 선택) 로 자체 관리. 선택된 type 에 해당하는
  // meeting/event 만 간트·캘린더에 렌더된다.
  filterSelected: filterSelectedProp,
  onFilterChange,
  // 호스트가 항목을 주는 필터(「보기」). 배열을 주면 옛 6종 대신 그 항목으로 같은 모양의
  // 아이콘 필터 버튼·목록을 그리고, 위의 category 거르기는 끈다 — 무엇을 거를지는 호스트가
  // meetings/snippets/getEventsForDate 를 걸러서 넘긴다. label 은 버튼의 aria-label.
  // allLabel 은 목록 맨 위 「전체」 줄의 이름(다른 줄과 같은 모양).
  // [{ key, label, items: [{ id, label }], selected: string[], onChange(ids), allLabel? }]
  viewFilters,
  // 🔴 [2026-12-09 시안 PDS 17986:85735] 캘린더 탭 «팀원 일정 보기» — 필터 버튼 오른쪽 «● 내 일정» 버튼과 사람 목록.
  // { label(버튼 글), color?(버튼 점 색 키, 기본 brand), active?(기본 true — false 면 버튼이 빈 동그라미 + 흐린 글자, 시안 «내 일정» 꺼짐),
  //   ariaLabel?, items: [{ id, label, color }], selected: string[], onChange(ids) }
  // 목록 줄은 그 사람 색 점(꺼지면 빈 동그라미). 무엇을 보일지 거르는 것은 호스트 몫(getEventsForDate). 안 주면 버튼이 없다.
  calendarPeople,
  // 캘린더 탭의 «내 할 일» { toggle, byDate(iso), onOpen(id), onDropTask(id, iso | null), countText(events, tasks), rail? } —
  // toggle 은 늘 보이고, 나머지는 켰을 때만 준다. 안 주면 지금까지와 같다 (pivit-work PW-4449 · 기획서 §13.12).
  calendarTasks,
  // 구글 캘린더 연동 상태 — 셀 피커 「Google Calendar」 줄이 쓴다. 기본 true.
  gcalConnected = true,
  // 연결은 됐는데 Google 이 인증을 거절함 — 셀 피커에서 미연동으로 본다 (pivit-work PW-2211).
  gcalReauthRequired = false,
  // 초기 selectedDate. 생략 시 TODAY_STR(데모용 고정 2026-04-15). 실 운영
  // 환경에서는 new Date() 를 넘겨 앱 진입 시 실제 오늘이 보이도록.
  initialDate,
  // 「지금」 — 로컬 Date 그릇으로 돌려주는 함수(getHours()/getDate() 가 보여 줄 벽시계).
  // 없으면 브라우저 시계. 앱이 사용자 설정 시간대로 오늘·NOW 선을 그릴 때 넘긴다 (PW-781).
  now,
  // 초기 탭 / 캘린더 보기 단위 — URL 진입점(예: /timeline/week)에서 주입.
  initialTab,
  initialCalViewUnit,
  // 탭 또는 캘린더 보기 단위가 바뀔 때 호출 — { tab, calViewUnit }. 상위에서
  // URL 동기화 등에 사용. 생략 시 내부 state 만 갱신.
  onViewChange,
  // ── 캘린더 보기 일정 (PW-1515 · 기획서 screen-timeline-feed §13.3~13.5 · §8.2) ──
  // getEventsForDate 가 주는 일정에 아래 칸이 있으면 쓴다:
  //   canManage      true 면 일정 창에 「···」 → 수정·삭제 (호스트가 «내가 만든 Pivit 일정»으로 판정)
  //   canEdit · canDelete · canClaim  메뉴 항목을 따로 켠다 — 없으면 canEdit·canDelete 는 canManage 를 따른다.
  //                  canClaim 은 만든 사람이 퇴사한 일정의 「이어받기」 (pivit-work PW-4119 · 기획서 §13.4-B). 간트 막대(meeting)도 같은 칸.
  //   externalUrl    있으면 누를 때 일정 창 대신 그 주소를 새 탭으로 연다 (구글에서 불러온 내 일정)
  //   timeRangeLabel 호버 카드의 「09:00 – 10:00」 · typeLabel 유형 딱지 · minutesLabel 「회의록 있음」(있을 때만)
  // 「수정」·「삭제」를 누르면 일정 창을 닫고 그 일정(getEventsForDate 가 준 그대로)을 넘긴다.
  onCalendarEventEdit,
  onCalendarEventDelete,
  // 「이어받기」를 누르면 — 일정 창은 연 채로 그 일정을 넘긴다(호스트가 확인 창을 위에 띄우고, 이어받으면 창이 새 주최자로 다시 그려진다).
  onCalendarEventClaim,
  // 주소로 바로 여는 일정 { key, event } — key 가 바뀔 때마다 그 일정의 창을 화면 가운데에 연다. event 는 getEventsForDate 가 주는
  // 모양 그대로이고, 보는 목록에 없는 일정(어드민이 여는 퇴사자의 일정)이면 호스트가 고쳐 넘긴 event 를 이어 그린다 (pivit-work PW-4119).
  openCalendarEvent,
  // 일정 창이 닫힐 때 — 호스트가 주소의 일정 번호를 지운다.
  onMeetingWindowClose,
  // { more, claim, edit, delete, attendees(count) } — 「···」 버튼 이름·메뉴 문구·호버 카드 참석자 머리
  calendarEventLabels,
  // 간트 막대·일정 창의 회의록을 열 때 — (minutesId). 막대에 meeting.minutes 가 있을 때만 불린다 (pivit-work PW-2798 · 기획서 §5-C).
  // 간트 막대(meeting)에 아래 칸이 있으면 쓴다:
  //   externalUrl   있으면 제목을 누를 때 일정 창 대신 그 주소를 새 탭으로 연다 (구글에서 불러온 내 일정 · 기획서 §8.2)
  //   minutes       { id, badge, heading, open, nameLine? } — 참석자 수 옆 딱지와 일정 창의 회의록 칸
  //   typeLabel · minutesLabel  호버 카드의 유형 딱지 · 「회의록 있음」 (캘린더 보기와 같다)
  onMinutesOpen,
  // 셀 피커 「Google Calendar」 줄 — 미연동일 때 설명 (기획서 §8.4 「내 설정에서 연동하세요」)
  gcalDisconnectedLabel,
  // 셀 피커 메뉴 문구 묶음과 시각 표기 — `CellPicker` 의 `labels`·`formatHour` 로 그대로 넘긴다 (PW-2216)
  cellPickerLabels,
  cellPickerFormatHour,
  // 툴바·이름 열·캘린더·창의 화면 문구 — 넘긴 키만 한국어 기본값을 덮는다(`timelineLabels.js` 의
  // DEFAULT_TIMELINE_LABELS). 날짜·요일·시각은 문구가 아니라 `<html lang>` 을 따른다 (PW-2373).
  labels,
  // 지금 보이는 날짜 범위 — { fromDate, toDate } ('YYYY-MM-DD'). 캘린더 월 보기는 그리는 주 전부(위아래로 끝없이
  // 붙는다), 주 보기는 그 주, 간트는 고른 하루. 호스트가 받아 둔 일정 범위 밖이면 이 값을 보고 더 받아 온다.
  onVisibleRangeChange,
  // 기록(일정 · 회의 · 스니핏)을 아직 다 못 받았나 (pivit-work PW-3564 · 기획서 §9-A.1 «로딩 완료 조건 — 타임라인 기록을 다 불러왔을 때»).
  // true 면 본문(간트 행 · 캘린더)을 자리는 그대로 두고 감춘 채 그 자리에 «불러오는 중» 글(recordsPendingLabel)을 둔다 —
  // 기록 없는 행이 먼저 그려졌다가 단이 나뉘며 커지지 않게. 감춰도 본문은 그려져 있어 폭 재기·스크롤·«지금 보이는 기간» 알림은 그대로 돈다.
  recordsPending = false,
  recordsPendingLabel,
  // 'body'(기본) — 본문만 감추고 글은 본문 가운데 · 'page' — 도구 줄까지 감추고 글은 화면 로더(ContentArea 안 LoadingState
  // size="page")와 같은 자리에. 처음 열 때 호스트의 화면 로더 뒤를 이어 받아 글이 한 번만 켜지고 자리도 안 옮긴다 (pivit-work PW-3564).
  recordsPendingCover = 'body',
  // 기다림을 센 시작 시각(ms, Date.now()). 주면 1초를 이때부터 센다 — 호스트가 화면 로더로 이미 기다린 시간을 이어 세어,
  // 1초가 지났으면 글을 바로 띄운다(사이 빈 화면 없음). 안 주면 recordsPending 이 켜진 때부터.
  recordsPendingSince,
}) {
  // «불러오는 중» 글은 1초 넘게 기다릴 때만 (기획서 §9-A.4 «API 1초 이내 응답 — 오버레이 표시 없이»). 본문은 그동안에도 감춘다 —
  // 반쯤 그린 행(빈 86 → 138)이 보이지 않게.
  // 기다림 한 번(recordsPending 이 켜진 동안)마다 번호를 매기고, 1초가 지난 기다림 번호만 적어 둔다. 정리 함수에서 글을 끄지
  // 않는다 — 끄면 이미 켠 글이 effect 를 다시 걸 때(개발 모드 이중 실행 · since 가 바뀜) 한 프레임 꺼졌다 켜진다
  // (화면 로더 → 기록 감춤 사이 빈 화면 11~16ms · pivit-work PW-3564 로컬 확인 32). 다 받으면 번호가 어긋나 글이 꺼진다.
  const [pendingEpisode, setPendingEpisode] = useState(0);
  const [prevRecordsPending, setPrevRecordsPending] = useState(recordsPending);
  if (recordsPending !== prevRecordsPending) {
    setPrevRecordsPending(recordsPending);
    if (recordsPending) setPendingEpisode((n) => n + 1);
  }
  const [longEpisode, setLongEpisode] = useState(
    () => (recordsPending && recordsPendingSince != null && Date.now() - recordsPendingSince >= 1000 ? 0 : -1),
  );
  useEffect(() => {
    if (!recordsPending) return undefined;
    const waited = recordsPendingSince != null ? Date.now() - recordsPendingSince : 0;
    const timer = setTimeout(() => setLongEpisode(pendingEpisode), Math.max(0, 1000 - waited));
    return () => clearTimeout(timer);
  }, [recordsPending, recordsPendingSince, pendingEpisode]);
  const pendingLong = recordsPending && longEpisode === pendingEpisode;
  const pendingCoversPage = recordsPending && recordsPendingCover === 'page';
  const bodyPending = recordsPending && !pendingCoversPage;
  // 간트 / 캘린더 탭 — 캘린더 탭은 별도의 월/주 뷰.
  const [currentTab, setCurrentTab] = useState(initialTab ?? 'gantt'); // 'gantt' | 'calendar'
  // 캘린더 탭 보기 단위 — 'week' | 'month'. (간트 탭은 항상 일(day) 뷰.)
  const [calViewUnit, setCalViewUnit] = useState(initialCalViewUnit ?? 'month');

  // 탭 / 캘린더 보기 단위 변경 — 내부 state 갱신 + onViewChange 통지(이벤트
  // 핸들러 내 호출이므로 렌더 중 setState 금지 규칙과 무관).
  const L = useMemo(() => mergeTimelineLabels(labels), [labels]);
  const timelineTabItems = useMemo(
    () => TIMELINE_TAB_VALUES.map((value) => ({ value, label: value === 'gantt' ? L.viewGantt : L.viewCalendar })),
    [L],
  );
  const calViewOptions = useMemo(
    () => CAL_VIEW_VALUES.map((value) => ({ value, label: value === 'week' ? L.unitWeek : L.unitMonth })),
    [L],
  );

  const changeTab = (tab) => {
    setCurrentTab(tab);
    onViewChange?.({ tab, calViewUnit });
  };
  const changeCalViewUnit = (unit) => {
    setCalViewUnit(unit);
    onViewChange?.({ tab: currentTab, calViewUnit: unit });
  };
  const nowFn = now ?? (() => new Date());
  const todayStr = () => formatIsoDate(nowFn());
  const [selectedDate, setSelectedDate] = useState(() =>
    initialDate ?? parseIsoDate(TODAY_STR),
  );
  // 오늘보다 뒤 날짜에는 스니핏을 쓸 수 없다 — 셀 피커와 툴바가 같은 판정을 쓴다 (PW-1421 · PW-1714).
  const isAfterToday = (isoDate) => Boolean(todayDate && isoDate > todayDate);
  // 툴바 「이벤트 추가」·「스니핏 작성」은 날짜 탭의 날짜로 연다. 그 날짜가 오늘보다 뒤면
  // 스니핏 작성만 끈다 (PW-1714 · 정책 §7.2-B).
  const selectedIsoDate = formatIsoDate(selectedDate);
  // 날짜 탭이 «오늘»에 있던 채 자정을 넘기면(호스트가 새 todayDate 를 주면) 새 오늘로 따라간다 (PW-2379).
  // 안 그러면 툴바 「스니핏 작성」이 탭의 어제 날짜로 열린다. 다른 날을 골라 둔 탭은 그대로 둔다(정책 §7.2-B).
  const [seenTodayDate, setSeenTodayDate] = useState(todayDate);
  if (seenTodayDate !== todayDate) {
    setSeenTodayDate(todayDate);
    if (seenTodayDate && todayDate && selectedIsoDate === seenTodayDate) {
      setSelectedDate(parseIsoDate(todayDate));
    }
  }
  const headerSnippetDisabled = isAfterToday(selectedIsoDate);

  const isGantt = currentTab === 'gantt';
  // 간트는 고른 하루가 보이는 범위다 — 날짜를 멀리 골라도 호스트가 그날 일정을 받아 오게 알린다(캘린더 보기는 각 보기가 알린다)
  useEffect(() => {
    if (isGantt) onVisibleRangeChange?.({ fromDate: selectedIsoDate, toDate: selectedIsoDate });
  }, [isGantt, selectedIsoDate, onVisibleRangeChange]);
  // 간트는 항상 일(day) 뷰 — 하루 단위 그리드.
  const dayCount = 1;

  const {
    leftMidRef,
    leftContentRef,
    rightScrollRef,
    spacerH,
    dayColW,
    handleRightScroll,
  } = useScrollMirror({ enabled: isGantt, dayCount });

  const handleHorizontalDragMouseDown = useHorizontalDragScroll(rightScrollRef);

  // 그룹 state — 외부 initialGroups 가 바뀌면 동기화 (부모가 새 그룹 추가 등
  // 외부에서 변경한 경우를 반영). "Adjusting state while rendering" 패턴으로
  // initialGroups ref 변경 시에만 로컬 state 를 갱신.
  const [groups, setGroupsState] = useState(initialGroups ?? []);
  const [syncedInitialGroups, setSyncedInitialGroups] = useState(initialGroups);
  if (initialGroups !== syncedInitialGroups) {
    setSyncedInitialGroups(initialGroups);
    if (initialGroups) setGroupsState(initialGroups);
  }

  const handleGroupsCommit = (next) => {
    setGroupsState(next);
    onGroupsChange?.(next);
  };

  // 그룹 삭제 / 이름변경 / 멤버제거 — 모두 groups 배열을 변형해 commit.
  // 디폴트 그룹은 삭제 버튼 자체가 노출되지 않으나(방어적으로) 재확인.
  const handleRemoveGroup = (groupId) => {
    handleGroupsCommit(groups.filter((g) => g.id !== groupId || g.isDefault));
  };
  const handleRenameGroup = (groupId, label) => {
    handleGroupsCommit(
      groups.map((g) => (g.id === groupId ? { ...g, label } : g)),
    );
  };
  const handleRemoveMember = (groupId, memberId) => {
    handleGroupsCommit(
      groups.map((g) =>
        g.id === groupId
          ? { ...g, memberIds: g.memberIds.filter((id) => id !== memberId) }
          : g,
      ),
    );
  };

  const { dragState, dragOver, startDrag } = useTimelineDnD({
    groups,
    setGroups: handleGroupsCommit,
    resolveDrop: resolveMemberDrop,
  });

  // ── 그룹 접기/펼치기 ─────────────────────────────────────────────────────
  // 접힌 그룹 id 집합. NameColumn(왼쪽 이름 열)과 TimelineGrid(오른쪽 그리드)에
  // 동일하게 전달해 멤버 행을 함께 숨겨야 좌우 Y 좌표가 어긋나지 않는다.
  const [collapsedGroups, setCollapsedGroups] = useState(() => new Set());
  const handleToggleCollapse = (groupId) => {
    setCollapsedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) next.delete(groupId);
      else next.add(groupId);
      return next;
    });
  };

  // ── Empty-cell picker state (본인 행 빈 셀 클릭) ──────────────────────────
  const [cellPicker, setCellPicker] = useState(null); // { pos, hour, date } | null
  // 「스니핏 작성」을 끌지는 연 순간에 정한다 — 연 채 자정을 넘겨도 열린 팝업은 그대로, 닫고 다시 열면 새 오늘로 (정책 §7.2-A).
  const handleCellClick = (pos, hour, date) =>
    setCellPicker({ pos, hour, date, snippetDisabled: isAfterToday(date) });

  // ── Meeting modal state ──────────────────────────────────────────────────
  const [openMeeting, setOpenMeeting] = useState(null);
  const [openMeetingAnchor, setOpenMeetingAnchor] = useState(null);
  const [meetingVariant, setMeetingVariant] = useState(null); // 'calendar' | null

  const handleMeetingClick = (meeting, rect) => {
    endCalendarEventHover();
    // 구글에서 불러온 내 일정 — 간트에서도 구글 캘린더의 그 일정을 연다 (기획서 §8.2 「클릭 동작」 · pivit-work PW-2798).
    if (meeting.externalUrl) {
      window.open(meeting.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setOpenMeeting(meeting);
    setOpenMeetingAnchor(rect);
    setMeetingVariant(null);
  };

  // ── Snippet detail popover state ─────────────────────────────────────────
  // 간트의 스니핏 블록 클릭 → 같은 자리에 앵커된 상세 팝오버.
  const [openSnippet, setOpenSnippet] = useState(null);
  const [openSnippetAnchor, setOpenSnippetAnchor] = useState(null);
  const handleSnippetBlockClick = (snippet, rect) => {
    setOpenSnippet(snippet);
    setOpenSnippetAnchor(rect);
  };
  // 캘린더 셀의 이벤트 pill 클릭 — 간트 미팅 모달과 동일 UI 를 variant 로 열고
  // 캘린더 이벤트 데이터를 미팅 shape 로 어댑트. width 410.
  // 참석자/주최자/알림은 caller 가 ev 에 실어 보내면 그 값을, 없으면(디자인
  // 프리뷰의 mock 이벤트) mock 멤버로 폴백한다.
  // ── 캘린더 일정 호버 카드 (PW-1515 · 기획서 §13.3 · §13.3-A) ─────────────────
  // 칸에 0.3초 머물면 뜨고, 누르면 카드는 닫고 누른 동작을 한다.
  // 회의록 링크가 없는 카드는 칸을 벗어나면 바로 닫힌다(마우스가 걸리지 않는다).
  // 회의록 링크가 있는 카드만 마우스가 칸이나 카드 위에 있는 동안 남고, 둘 다 벗어나 0.3초가 지나면 닫힌다 —
  // 칸에서 떨어져 뜬 카드로 건너가 링크를 누를 수 있게 (pivit-work PW-3210 · 기획서 §13.3-A). 카드는 늘 하나다.
  // 월 보기 «+N more» 에 올린 그날 일정 전체 카드도 같은 자리를 쓴다 — 카드는 늘 하나다 (pivit-work PW-3730)
  const [hoverEvent, setHoverEvent] = useState(null); // { ev, rect } | { meeting, rect } | { day: { dateIso, events }, rect } | null
  const hoverTimerRef = useRef(null); // 여는 0.3초
  const hoverCloseTimerRef = useRef(null); // 링크 있는 카드를 닫는 0.3초
  const hoverShownRef = useRef({ key: null, sticky: false }); // 지금 떠 있는 카드 — 아래 liveHoverCard 를 그릴 때 적는다
  const HOVER_DELAY_MS = 300;
  // 같은 일정이라도 칸이 다르면(두 그룹에 걸친 회의 막대 · 날짜 칸과 «+N more» 목록) 다른 카드다 — 자리까지 넣는다
  const hoverKeyOf = (item) =>
    `${item.ev ? `ev:${item.ev.id}:${item.ev.date}` : item.day ? `day:${item.day.dateIso}` : `mt:${item.meeting.id}`}@${Math.round(item.rect?.left ?? 0)},${Math.round(item.rect?.top ?? 0)}`;
  // ref 와 setState 만 써서 늘 같은 함수다 — 아래 닫기 효과들의 의존 값으로 써도 다시 돌지 않는다
  const endCalendarEventHover = useCallback(() => {
    clearTimeout(hoverTimerRef.current);
    clearTimeout(hoverCloseTimerRef.current);
    hoverTimerRef.current = null;
    hoverCloseTimerRef.current = null;
    // 다시 그리기 전에 바로 비운다 — 닫힌 직후 같은 칸에 들어와도 «떠 있는 그 카드»로 보지 않게
    hoverShownRef.current = { key: null, sticky: false };
    setHoverEvent(null);
  }, []);
  const startHover = (item) => {
    clearTimeout(hoverTimerRef.current);
    // 칸 → 카드 → 같은 칸: 떠 있는 그 카드 그대로 — 깜빡이지 않고 0.3초를 다시 기다리지 않는다
    if (hoverShownRef.current.key === hoverKeyOf(item)) {
      hoverTimerRef.current = null;
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
      return;
    }
    // 다른 칸 — 0.3초 머물면 그 칸의 카드로 바뀐다. 스치기만 하면(그 전에 떠나면) 떠 있던 카드 그대로.
    // 떠 있던 카드의 닫힘 0.3초는 건드리지 않는다 — 지나가는 칸이 닫힘을 늦추지 않는다(기획 시안 timeline-app.jsx 와 같다)
    hoverTimerRef.current = setTimeout(() => {
      hoverTimerRef.current = null;
      clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
      setHoverEvent(item);
    }, HOVER_DELAY_MS);
  };
  // 칸·카드를 벗어날 때 — 링크 있는 카드는 0.3초 뒤에, 없는 카드는 바로 닫는다.
  // 이미 재고 있으면 다시 세지 않는다 — 건너가다 스친 칸을 떠나도 0.3초가 늘지 않는다
  const leaveHover = () => {
    clearTimeout(hoverTimerRef.current);
    hoverTimerRef.current = null;
    if (!hoverShownRef.current.sticky) {
      endCalendarEventHover();
      return;
    }
    if (hoverCloseTimerRef.current) return;
    // 닫힘만 한다 — 그사이 다른 칸에서 걸어 둔 여는 0.3초는 그대로 두어 그 칸의 카드가 뜬다
    hoverCloseTimerRef.current = setTimeout(() => {
      hoverCloseTimerRef.current = null;
      hoverShownRef.current = { key: null, sticky: false };
      setHoverEvent(null);
    }, HOVER_DELAY_MS);
  };
  const enterHoverCard = () => {
    clearTimeout(hoverTimerRef.current);
    clearTimeout(hoverCloseTimerRef.current);
    hoverTimerRef.current = null;
    hoverCloseTimerRef.current = null;
  };
  // 호버 카드에 싣는 칸 — 그리는 순간의 «지금» 일정으로 만든다(아래 liveHoverCard · PW-2501 A30).
  const toEventCard = (ev) => ({
    title: ev.title,
    // 일정 종류 색(typeColor) — 팀원 일정 칸 · 점이 주인 색이어도 호버 카드는 종전대로 종류 색 (pivit-work PW-3826 · 정책서 §5-A-1 C · I-1)
    color: (SNIPPET_COLORS[ev.typeColor ?? ev.color] || SNIPPET_COLORS.gray).solid,
    timeRangeLabel: ev.timeRangeLabel ?? ev.time,
    participants: ev.participants,
    typeLabel: ev.typeLabel,
    minutesLabel: ev.minutesLabel,
    // «회의록 있음» 딱지가 곧 회의록 링크 — 앱이 회의록 id 를 실은 일정만 (pivit-work PW-3210 · 기획서 §13.3-A)
    minutesId: ev.minutesLabel && !ev.noOpen ? ev.minutesId : undefined,
    // 회의실 이름 · 반복 줄 (pivit-work PW-2637 · 정책서 §7.6 B · §7.8 C) — 넘기지 않아 호버 카드에 안 나왔다
    roomHoverLabel: ev.roomHoverLabel,
    roomGone: ev.roomGone === true,
    recurrenceLabel: ev.recurrenceLabel,
  });
  const handleCalendarEventHover = (ev, rect) => startHover({ ev, rect });
  // 간트 막대 제목에 0.3초 머물면 같은 호버 카드 (기획서 §13.3 · pivit-work PW-2798). 동료의 «비공개» 일정(«바쁨»)은
  // 시각과 «바쁨»만 — 참석자·딱지를 싣지 않는다 (기획서 §13.10).
  const toMeetingCard = (meeting) => {
    const busy = meeting.noOpen === true;
    return {
      title: meeting.title,
      color: meeting.color,
      timeRangeLabel: meeting.timeRangeLabel ?? meeting.timeLabel,
      participants: busy ? [] : meeting.participants,
      typeLabel: busy ? undefined : meeting.typeLabel,
      minutesLabel: busy ? undefined : meeting.minutesLabel,
      // 막대의 회의록 뱃지와 같은 회의록 (pivit-work PW-3210 · 기획서 §13.3-A)
      minutesId: !busy && meeting.minutesLabel ? (meeting.minutes?.id ?? meeting.minutesId) : undefined,
      // 간트 호버 카드도 캘린더와 같은 회의실 이름 · 반복 줄 (pivit-work PW-2637 · 정책서 §7.6 B · §7.8 C)
      roomHoverLabel: busy ? undefined : meeting.roomHoverLabel,
      roomGone: !busy && meeting.roomGone === true,
      recurrenceLabel: busy ? undefined : meeting.repeatLabel || undefined,
    };
  };
  const handleMeetingHover = (meeting, rect) => startHover({ meeting, rect });
  // 월 보기 «+N more» 에 0.3초 머물면 그날 일정 전체 카드 (pivit-work PW-3730). 줄을 누르는 카드라 늘 마우스가 걸린다(아래 hoverSticky).
  // 목록 창을 닫으면 마우스가 그 «+N more» 위에 그대로 있어도 브라우저가 다시 «올림»을 보낸다 — 마우스를 움직이지 않았는데
  // 0.3초 뒤 카드가 다시 떴다(로컬 확인). 목록 창을 닫은 날은 마우스가 한 번 떠났다 다시 올 때까지 카드를 띄우지 않는다.
  // 그 «올림»은 마우스를 움직여 생긴 것이 아니다 — 마우스가 실제로 움직이면(mousemove) 풀어, 닫을 때 다른 곳에 있던 마우스가
  // 나중에 그 칸으로 와도 카드가 뜨게 한다.
  const moreHoverMutedRef = useRef(null); // 'YYYY-MM-DD' | null
  const muteMoreHover = (dateIso) => {
    moreHoverMutedRef.current = dateIso;
    if (!dateIso) return;
    window.addEventListener(
      'mousemove',
      () => {
        if (moreHoverMutedRef.current === dateIso) moreHoverMutedRef.current = null;
      },
      { once: true, capture: true },
    );
  };
  const handleMoreHover = (dateIso, events, rect) => {
    if (moreHoverMutedRef.current === dateIso) return;
    startHover({ day: { dateIso, events }, rect });
  };
  const handleMoreHoverEnd = () => {
    moreHoverMutedRef.current = null;
    leaveHover();
  };
  const handleMinutesClick = (meeting) => {
    endCalendarEventHover();
    if (meeting.minutes) onMinutesOpen?.(meeting.minutes.id);
  };
  useEffect(() => () => {
    clearTimeout(hoverTimerRef.current);
    clearTimeout(hoverCloseTimerRef.current);
  }, []);

  const handleCalendarEventClick = (ev, rect) => {
    endCalendarEventHover();
    // 구글에서 불러온 내 일정 — 구글 캘린더의 그 일정을 연다 (기획서 §8.2 「클릭 동작」).
    if (ev.externalUrl) {
      window.open(ev.externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    setOpenMeeting(calendarEventToMeeting(ev));
    setOpenMeetingAnchor(rect);
    setMeetingVariant('calendar');
  };
  const calendarEventToMeeting = (ev) => {
    const d = parseIsoDate(ev.date);
    const hasRealPeople = Array.isArray(ev.participants);
    // 이벤트 색(팔레트 key)을 모달 색 태그용 hex 로 변환 — 하드코딩 teal 대신.
    // 상세 창 색 태그도 일정 종류 색(typeColor)이 있으면 그것 — 호버 카드와 같다 (pivit-work PW-3826 · 정책서 §5-A-1 I-1)
    const palette = SNIPPET_COLORS[ev.typeColor ?? ev.color] || SNIPPET_COLORS.gray;
    const meetingShape = {
      id: ev.id,
      title: ev.title,
      color: palette.solid,
      // 종일 일정은 걸친 날짜 + «종일» — 누른 칸의 날짜가 아니라 일정의 첫날~끝날 (pivit-work PW-2462)
      timeLabel: ev.allDay && ev.allDayStart
        ? `${
            ev.allDayEnd && ev.allDayEnd !== ev.allDayStart
              ? spanText(formatEventDate(parseIsoDate(ev.allDayStart)), formatEventDate(parseIsoDate(ev.allDayEnd)))
              : formatEventDate(parseIsoDate(ev.allDayStart))
          } · ${ev.time}`
        // 자정을 넘는 일정의 이어지는 날 조각을 눌러도 실제 시작 날짜 · 시각 (pivit-work PW-2637 · 정책서 §13.8)
        // — 조각의 date · time 은 그 칸의 0시라, 없으면 누른 칸 값 그대로.
        : `${formatEventDate(ev.startDate ? parseIsoDate(ev.startDate) : d)} · ${ev.startTime ?? ev.time}`,
      // 반복 회차면 «반복 · {반복 이름}{ · 종료}» (pivit-work PW-2637 · 정책서 §7.8 C). 반복이 없는 실데이터는 비운다.
      repeatLabel: hasRealPeople ? (ev.recurrenceLabel || '') : '매주 일요일, 수요일',
      // 회의실 «회의실 {목록 한 줄}» · 없어진 방은 흐린 «회의실 정보 없음» (pivit-work PW-2637 · 정책서 §7.6 B)
      roomLabel: ev.roomDetailLabel || '',
      roomGone: ev.roomGone === true,
      participants: hasRealPeople ? ev.participants : ['m1', 'm2', 'm3', 'm4', 'm5'],
      organizer: ev.organizer ?? 'm1',
      notification: ev.notification ?? '30분 전',
      // 「수정」·「삭제」 콜백에 그대로 돌려줄 원래 일정과, 「···」 를 보일지 (PW-1515)
      calendarEvent: ev,
      canManage: ev.canManage === true,
      canEdit: ev.canEdit,
      canDelete: ev.canDelete,
      canClaim: ev.canClaim === true,
      // 동료의 «바쁨» 일정 — 주소로 바로 연 창도 호버 카드처럼 시각과 «바쁨»만 (pivit-work PW-4437 · 기획서 §13.10)
      noOpen: ev.noOpen === true,
      // 퇴사 참석자를 못 불러온 일정의 안내 (pivit-work PW-2501) — 상세 창만 그린다. 호버 카드는 안내 없이 불러온 사람만.
      attendeesNotice: ev.attendeesNotice,
    };
    return meetingShape;
  };
  const handleCloseMeeting = () => {
    setOpenMeeting(null);
    setOpenMeetingAnchor(null);
    setMeetingVariant(null);
    onMeetingWindowClose?.();
  };
  const [openedEventKey, setOpenedEventKey] = useState(null);
  if (openCalendarEvent && openCalendarEvent.key !== openedEventKey) {
    setOpenedEventKey(openCalendarEvent.key);
    setOpenMeeting(calendarEventToMeeting(openCalendarEvent.event));
    setOpenMeetingAnchor(null);
    setMeetingVariant('calendar');
  }

  // ── Day events popover state ─────────────────────────────────────────────
  // 캘린더 셀의 "+N more" 클릭 시 해당 날짜의 전체 이벤트를 보여주는 팝오버.
  const [dayPopover, setDayPopover] = useState(null); // { dateIso, events, anchorRect }
  const handleMoreClick = (dateIso, events, anchorRect) => {
    setDayPopover({ dateIso, events, anchorRect });
  };
  // 목록 안 일정에 띄운 호버 카드도 함께 내린다 — 목록이 사라지면 마우스가 떠날 곳이 없어 카드가 남는다 (pivit-work PW-2888).
  const handleCloseDayPopover = () => {
    muteMoreHover(dayPopover?.dateIso ?? null);
    endCalendarEventHover();
    setDayPopover(null);
  };
  // 팝오버 안의 이벤트를 클릭하면 팝오버를 닫고 미팅 모달을 연다.
  const handleDayPopoverEventClick = (ev, rect) => {
    muteMoreHover(dayPopover?.dateIso ?? null);
    setDayPopover(null);
    handleCalendarEventClick(ev, rect);
  };

  // ── Snippet CTA state ────────────────────────────────────────────────────
  // 'create'    → "스니핏 작성" 버튼 (아직 이번 주 스니핏 미작성)
  // 'edit'      → "스니핏 수정" 버튼 (작성 완료 상태, 다시 수정 가능)
  // 'requested' → "스니핏 수정 승인 요청 완료" 상태 텍스트 (비인터랙티브)
  const [internalSnippetState, setInternalSnippetState] = useState('create');
  const snippetState = snippetStateProp ?? internalSnippetState;
  const [snippetModalOpen, setSnippetModalOpen] = useState(false);
  // 타임라인 진입 시 자동으로 스니핏 작성 유도 프롬프트 띄움(uncontrolled 기본값).
  const [internalSnippetPromptOpen, setInternalSnippetPromptOpen] = useState(true);
  const snippetPromptOpen = snippetPromptOpenProp ?? internalSnippetPromptOpen;
  const closeSnippetPrompt = () => {
    setInternalSnippetPromptOpen(false);
    onSnippetPromptDismiss?.();
  };
  // 셀 피커는 그 칸의 날짜를, 툴바 버튼은 날짜 탭의 날짜를 넘긴다 — 호스트가 그 날짜로
  // 작성 창을 연다 (PW-1417 · PW-1714). 작성 유도처럼 날짜 없이 부르면 호스트가 오늘로 연다.
  const handleSnippetCreate = (date) => {
    if (onSnippetCreate) onSnippetCreate(date);
    else setSnippetModalOpen(true);
  };
  const handleSnippetEdit = (date) => {
    if (onSnippetEdit) onSnippetEdit(date);
    else setSnippetModalOpen(true);
  };
  const handleSnippetSubmit = () => {
    setSnippetModalOpen(false);
    setInternalSnippetState((prev) => (prev === 'create' ? 'edit' : 'requested'));
  };

  // ── 캘린더 «팀원 일정 보기» 사람 목록 (calendarPeople) ─────────────────────
  const [peopleAnchorEl, setPeopleAnchorEl] = useState(null);
  const togglePeople = (e) => {
    const el = e.currentTarget;
    setPeopleAnchorEl((prev) => (prev ? null : el));
  };
  const togglePerson = (id) => {
    const sel = calendarPeople?.selected ?? [];
    calendarPeople?.onChange?.(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  };

  // ── Filter menu (popover) ────────────────────────────────────────────────
  const [filterOpen, setFilterOpen] = useState(false);
  const [filterAnchor, setFilterAnchor] = useState(null);
  // anchorEl 을 state 로 캡처 — 렌더 중 ref.current 접근 금지 규칙 대응.
  const [filterAnchorEl, setFilterAnchorEl] = useState(null);
  const [internalFilter, setInternalFilter] = useState(FILTER_TYPES);
  // controlled (props) vs uncontrolled (internal) 모두 지원.
  const filterSelected = filterSelectedProp ?? internalFilter;
  const filterBtnRef = useRef(null);
  const toggleFilter = () => {
    if (filterOpen) { setFilterOpen(false); return; }
    const el = filterBtnRef.current;
    if (!el) return;
    setFilterAnchor(el.getBoundingClientRect());
    setFilterAnchorEl(el);
    setFilterOpen(true);
  };
  const handleToggleFilterType = (type) => {
    const next = filterSelected.includes(type)
      ? filterSelected.filter((t) => t !== type)
      : [...filterSelected, type];
    if (filterSelectedProp === undefined) setInternalFilter(next);
    onFilterChange?.(next);
  };

  // 필터가 렌더에 실제로 반영되도록 meeting/event 를 category 기준으로 거른다.
  // meeting.category 또는 event.category 가 FilterMenuPopover 의 FILTER_TYPES
  // (회의/1on1/집중작업/리뷰/외부미팅/기타) 중 하나의 한글 라벨이어야 한다.
  // category 필드가 없는 레거시 데이터는 전체 통과시켜 호환성을 유지.
  // viewFilters 를 받으면 거르기는 호스트 몫이라 여기서는 그대로 통과시킨다.
  const hasViewFilters = Array.isArray(viewFilters) && viewFilters.length > 0;
  const filterSet = useMemo(() => new Set(filterSelected), [filterSelected]);
  const filteredMeetings = useMemo(
    () =>
      (meetings ?? []).filter(
        (m) => hasViewFilters || m.category == null || filterSet.has(m.category),
      ),
    [meetings, filterSet, hasViewFilters],
  );
  const wrappedGetEventsForDate = useMemo(() => {
    if (!getEventsForDate) return getEventsForDate;
    if (hasViewFilters) return getEventsForDate;
    return (iso) =>
      (getEventsForDate(iso) ?? []).filter(
        (ev) => ev.category == null || filterSet.has(ev.category),
      );
  }, [getEventsForDate, filterSet, hasViewFilters]);

  // 열린 상세 창·호버 카드는 누른 순간의 일정이 아니라 같은 일정의 «지금» 자료를 그린다 (pivit-work PW-2501 A30).
  // 앱은 퇴사 참석자를 늦게 불러와 같은 일정에 더하고(실패면 안내를 싣고) 다시 넘긴다. 누른 순간의 일정을
  // 붙들고 있으면 간트 막대는 4명인데 열린 창은 3명으로 남았다. 목록에서 사라진 일정(지움·보기 거름)은 연 모습 그대로.
  const findLiveEvent = (ev) =>
    (getEventsForDate?.(ev.date) ?? []).find((e) => e.id === ev.id) ??
    (openCalendarEvent?.event.id === ev.id ? openCalendarEvent.event : ev);
  const liveOpenMeeting = !openMeeting
    ? null
    : meetingVariant === 'calendar' && openMeeting.calendarEvent
      ? calendarEventToMeeting(findLiveEvent(openMeeting.calendarEvent))
      : (meetings ?? []).find((m) => m.id === openMeeting.id) ?? openMeeting;
  const liveOpenSnippet = openSnippet && ((snippets ?? []).find((s) => s.id === openSnippet.id) ?? openSnippet);
  const canEditOpen = liveOpenMeeting?.canEdit ?? liveOpenMeeting?.canManage;
  const canDeleteOpen = liveOpenMeeting?.canDelete ?? liveOpenMeeting?.canManage;
  // 그날 일정 전체 카드도 «지금» 목록을 그린다 — 칸이 그리는 것과 같은 거름(보기 필터)을 거친 목록
  const liveHoverDayEvents = hoverEvent?.day
    ? (wrappedGetEventsForDate?.(hoverEvent.day.dateIso) ?? hoverEvent.day.events)
    : null;
  const liveHoverCard = !hoverEvent || hoverEvent.day
    ? null
    : hoverEvent.ev
      ? toEventCard(findLiveEvent(hoverEvent.ev))
      : toMeetingCard((meetings ?? []).find((m) => m.id === hoverEvent.meeting.id) ?? hoverEvent.meeting);
  const shownTasks = calendarTasks?.byDate ? calendarTasks : undefined;
  const dayTasksProps = (iso, events) => {
    const tasks = shownTasks?.byDate(iso) ?? [];
    return { tasks, countText: shownTasks?.countText(events.length, tasks.length) };
  };
  const handleDayTaskOpen = (id) => {
    endCalendarEventHover();
    setDayPopover(null);
    shownTasks?.onOpen(id);
  };
  // 카드가 뜬 사이 그 일정이 지워지거나 화면에서 사라지면 카드도 닫는다 (pivit-work PW-3210 · 기획서 §13.3-A 엣지).
  // 열린 상세 창(위 liveOpenMeeting)은 연 모습 그대로 두지만, 호버 카드는 가리킬 칸이 없어졌다.
  const hoverItemGone = !hoverEvent
    ? false
    : hoverEvent.day
      ? liveHoverDayEvents.length === 0 && !shownTasks?.byDate(hoverEvent.day.dateIso).length
      : hoverEvent.ev
      ? !!getEventsForDate && !(getEventsForDate(hoverEvent.ev.date) ?? []).some((e) => e.id === hoverEvent.ev.id)
      : !!meetings && !meetings.some((m) => m.id === hoverEvent.meeting.id);
  const hoverShownKey = hoverEvent && !hoverItemGone ? hoverKeyOf(hoverEvent) : null;
  const hoverSticky = !!hoverShownKey && (!!hoverEvent?.day || !!liveHoverCard?.minutesId);
  // 그린 직후(화면에 보이기 전) 적는다 — 카드가 막 뜬 순간 벗어나도 링크 카드의 0.3초를 지킨다
  useLayoutEffect(() => {
    hoverShownRef.current = { key: hoverShownKey, sticky: hoverSticky };
  }, [hoverShownKey, hoverSticky]);
  useEffect(() => {
    if (hoverItemGone) endCalendarEventHover();
  }, [hoverItemGone, endCalendarEventHover]);
  // 카드가 떠 있는 동안 바로 닫히는 때 — Esc · 스크롤 · 창 크기 변경 · 다른 창이 열림 (기획서 §13.3-A «바로 닫히는 때»).
  // Esc 는 «+N more» 목록보다 먼저 받아 카드만 닫는다 — 한 번 더 누르면 목록이 닫힌다.
  // 스크롤은 사람이 굴린 것만 본다(휠 · 터치 · 스크롤 키). 화면이 스스로 옮기는 스크롤(주 보기가 분마다 «지금 시각»으로
  // 맞추는 것 등)에 카드가 뜨자마자 닫히지 않게 — scroll 이벤트는 누가 움직였는지 가리지 못한다.
  const hoverOpen = !!hoverEvent;
  useEffect(() => {
    if (!hoverOpen) return undefined;
    const SCROLL_KEYS = new Set(['PageUp', 'PageDown', 'Home', 'End', 'ArrowUp', 'ArrowDown', ' ']);
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        e.stopPropagation();
        endCalendarEventHover();
      } else if (SCROLL_KEYS.has(e.key)) {
        endCalendarEventHover();
      }
    };
    const close = () => endCalendarEventHover();
    // 그날 일정 전체 카드의 목록이 넘치면 카드 위 휠은 카드 안 스크롤이다 — 닫지 않는다 (pivit-work PW-3730 ⑤).
    // 끝에 닿았는지로 가르지 않는다 — 맥 트랙패드는 끝에 닿은 뒤에도 관성 휠이 1초 가까이 들어와 맨 아래 줄을 누르기 전에 닫혔다.
    // 넘치지 않으면 종전 규칙대로 닫는다(§13.3-A «카드 위에서 굴리면 카드가 닫히고, 이어서 굴리면 화면이 움직인다»).
    const onWheel = (e) => {
      const list = e.target?.closest?.('.tl-day-hover-card')?.querySelector('.tl-day-popover-events');
      if (list && list.scrollHeight > list.clientHeight + 1) return;
      endCalendarEventHover();
    };
    // 앱 · design-page 의 창은 body 에 막(.tl-modal-overlay)이나 role="dialog" · aria-modal 로 붙는다 — 그것이 생기면 닫는다
    const DIALOG = '.tl-modal-overlay, [role="dialog"], [aria-modal="true"]';
    const observer = typeof MutationObserver === 'undefined' ? null : new MutationObserver((records) => {
      for (const r of records) {
        for (const n of r.addedNodes) {
          if (n.nodeType === 1 && (n.matches?.(DIALOG) || n.querySelector?.(DIALOG))) {
            endCalendarEventHover();
            return;
          }
        }
      }
    });
    observer?.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('wheel', onWheel, { capture: true, passive: true });
    window.addEventListener('touchmove', close, { capture: true, passive: true });
    window.addEventListener('resize', close);
    return () => {
      observer?.disconnect();
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('wheel', onWheel, { capture: true });
      window.removeEventListener('touchmove', close, { capture: true });
      window.removeEventListener('resize', close);
    };
  }, [hoverOpen, endCalendarEventHover]);
  // 보기 · 탭 · 날짜를 바꾸거나 다른 창이 열리면 바로 닫는다 (기획서 §13.3-A «바로 닫히는 때»)
  const otherWindowOpen = !!openMeeting || !!openSnippet || !!cellPicker;
  const dayPopoverDate = dayPopover ? dayPopover.dateIso : null;
  useEffect(() => {
    endCalendarEventHover();
  }, [currentTab, calViewUnit, selectedIsoDate, otherWindowOpen, dayPopoverDate, endCalendarEventHover]);
  const handleHoverMinutesOpen = () => {
    const minutesId = liveHoverCard?.minutesId;
    endCalendarEventHover();
    if (minutesId) onMinutesOpen?.(minutesId);
  };

  // ── 그룹 / 내부·외부 직원 / 이벤트 모달 — parent callback 없을 때 내부 fallback
  const [groupAddOpen, setGroupAddOpen] = useState(false);
  const [internalOpen, setInternalOpen] = useState(false);
  const [externalOpen, setExternalOpen] = useState(false);
  const [eventAddOpen, setEventAddOpen] = useState(false);
  // 새 그룹은 맨 아래에 붙는다 — 리스트가 길면 화면 밖이라 "아무 일도 안 일어난" 것처럼 보이므로
  // 세로 스크롤을 끝까지 내린다. 새 행이 커밋된 뒤 측정하도록 rAF 로 defer.
  const revealLastGroup = () => {
    requestAnimationFrame(() => {
      const sc = rightScrollRef.current;
      if (sc) sc.scrollTop = sc.scrollHeight;
    });
  };
  // 호스트가 자기 창을 띄우면(onAddGroup) 그룹을 붙인 뒤 부를 revealLastGroup 을 넘긴다.
  const handleAddGroupClick = onAddGroup
    ? () => onAddGroup(revealLastGroup)
    : () => setGroupAddOpen(true);
  const handleAddInternalClick = onAddInternalMember ?? (() => setInternalOpen(true));
  const handleAddExternalClick = onAddExternalMember ?? (() => setExternalOpen(true));
  // hour 는 셀 피커에서 클릭한 시각(정수), date 는 그 셀의 날짜(`YYYY-MM-DD`).
  // 툴바 버튼은 시각 없이 날짜 탭의 날짜만 넘긴다 (PW-1714).
  const handleAddEventClick = (hour, date) => {
    if (onAddEvent) onAddEvent(hour, date);
    else setEventAddOpen(true);
  };
  const handleAddGroup = (name) => {
    handleGroupsCommit([
      ...groups,
      { id: `g-${Date.now()}`, label: name, memberIds: [] },
    ]);
    setGroupAddOpen(false);
    revealLastGroup();
  };
  const handleAddInternal = ({ memberId, groupId }) => {
    handleGroupsCommit(
      groups.map((g) =>
        g.id === groupId && !g.memberIds.includes(memberId)
          ? { ...g, memberIds: [...g.memberIds, memberId] }
          : g
      )
    );
    setInternalOpen(false);
  };
  const handleAddExternal = () => setExternalOpen(false);
  const handleAddEvent = () => setEventAddOpen(false);

  // ── Date picker state ────────────────────────────────────────────────────
  const [datePickerOpen, setDatePickerOpen] = useState(false);
  const [datePickerAnchor, setDatePickerAnchor] = useState(null);
  // anchorEl 은 popover 의 outside-click 핸들러에서 "anchor 버튼 클릭은 무시"
  // 판정을 위해 필요. 렌더 중 ref.current 를 읽지 않도록 toggle 시점에 캡처.
  const [datePickerAnchorEl, setDatePickerAnchorEl] = useState(null);
  const dateBtnRef = useRef(null);

  const toggleDatePicker = () => {
    if (datePickerOpen) {
      setDatePickerOpen(false);
      return;
    }
    const el = dateBtnRef.current;
    if (!el) return;
    setDatePickerAnchor(el.getBoundingClientRect());
    setDatePickerAnchorEl(el);
    setDatePickerOpen(true);
  };
  const handleCloseDatePicker = () => setDatePickerOpen(false);
  const handleSelectDate = (d) => {
    setSelectedDate(d);
    setDatePickerOpen(false);
  };

  // 날짜 이동 단위:
  //   캘린더 탭 주     → 7 일
  //   캘린더 탭 월     → 1 개월
  //   간트 일         → 하루
  //   간트 주         → 7 일
  //   간트 월         → 1 개월
  const shiftByViewUnit = (direction) => {
    setSelectedDate((prev) => {
      const next = new Date(prev);
      if (currentTab === 'calendar') {
        if (calViewUnit === 'week') next.setDate(next.getDate() + direction * 7);
        else next.setMonth(next.getMonth() + direction);
      }
      // 간트 탭은 항상 일 단위 이동.
      else next.setDate(next.getDate() + direction);
      return next;
    });
  };
  const goPrevDate = () => shiftByViewUnit(-1);
  const goNextDate = () => shiftByViewUnit(1);
  const goToday = () => {
    // 항상 실시간 오늘. 장시간 세션 중 자정을 넘겨도 올바르게 동작.
    setSelectedDate(parseIsoDate(todayStr()));
  };

  // selectedDate 가 바뀔 때마다 간트 일 뷰의 가로 스크롤 위치를 조정.
  //   selectedDate === 오늘 → 현재 시각(NOW)이 화면 중앙에 오도록
  //   그 외            → 9시 시작 지점이 좌측에 오도록
  // rAF 로 한 프레임 defer 해 grid 가 commit 된 뒤 측정한다.
  useEffect(() => {
    const sc = rightScrollRef.current;
    if (!sc) return;
    if (!isGantt) return;
    requestAnimationFrame(() => {
      const selectedIso = formatIsoDate(selectedDate);
      const startH = HOURS[0];
      // 이펙트 안에서 직접 부른다 — 호스트는 now 를 안정된 함수(useCallback)로 넘긴다.
      const cur = now ? now() : new Date();
      if (selectedIso === formatIsoDate(cur)) {
        const h = cur.getHours() + cur.getMinutes() / 60;
        const offset = (h - startH) * HOUR_W;
        const target = offset - sc.clientWidth / 2;
        const maxScroll = sc.scrollWidth - sc.clientWidth;
        sc.scrollLeft = Math.max(0, Math.min(target, maxScroll));
      } else {
        const offset = (9 - startH) * HOUR_W;
        const maxScroll = sc.scrollWidth - sc.clientWidth;
        sc.scrollLeft = Math.max(0, Math.min(offset, maxScroll));
      }
    });
  }, [selectedDate, isGantt, rightScrollRef, now]);

  return (
    <TimelineLabelsContext.Provider value={L}>
    <TimelineDataProvider
      members={members}
      meetings={filteredMeetings}
      snippets={snippets}
      getEventsForDate={wrappedGetEventsForDate}
    >
    <main className={`tl-page${pendingCoversPage ? ' is-records-pending' : ''}`}>
      {pendingCoversPage && pendingLong && (
        <LoadingState size="page" className="tl-page-pending">{recordsPendingLabel}</LoadingState>
      )}
      {/* 툴바(Figma 17757:36488) — 시안 2차(17757:35821)에서 머리글(제목·진행 중 프로젝트)·탭 줄·구글 캘린더 상태가
          빠지고 이 줄이 첫 줄이 됐다. 왼쪽: 보기 고르기 · 날짜 · ‹ 오늘 › · (주/월) · 필터, 오른쪽: 이벤트 추가 · 스니핏 작성 */}
      <div className="tl-toolbar">
        <div className="tl-toolbar-left">
        <SegmentedControl
          items={timelineTabItems}
          value={currentTab}
          onChange={changeTab}
          ariaLabel={L.viewAria}
        />
        <button
          ref={dateBtnRef}
          type="button"
          className={`tl-date-picker ${datePickerOpen ? 'is-open' : ''}`}
          onClick={toggleDatePicker}
          aria-haspopup="dialog"
          aria-expanded={datePickerOpen}
        >
          <Icon src="/icons/calendar.svg" size={20} color="var(--colors-foreground-fgTertiary)" baseUrl={baseUrl} />
          <span>{formatToolbarDate(selectedDate)}</span>
        </button>

        <StepNav>
          <StepNavButton direction="prev" aria-label={L.prev} onClick={goPrevDate} baseUrl={baseUrl} />
          <StepNavButton onClick={goToday}>{L.today}</StepNavButton>
          <StepNavButton direction="next" aria-label={L.next} onClick={goNextDate} baseUrl={baseUrl} />
        </StepNav>

        {!isGantt && (
          <CustomSelect
            value={calViewUnit}
            onChange={changeCalViewUnit}
            options={calViewOptions}
            size="sm"
            ariaLabel={L.unitAria}
          />
        )}

        {hasViewFilters ? (
          viewFilters.map((filter) => (
            <FilterDropdown
              key={filter.key}
              testId={`tl-filter-dropdown-${filter.key}`}
              label={filter.label}
              items={filter.items}
              selected={filter.selected}
              onChange={filter.onChange}
              allLabel={filter.allLabel}
              baseUrl={baseUrl}
            />
          ))
        ) : (
          <button
            ref={filterBtnRef}
            type="button"
            className={`tl-filter-btn ${filterOpen ? 'is-open' : ''}`}
            aria-label={L.filter}
            aria-haspopup="menu"
            aria-expanded={filterOpen}
            onClick={toggleFilter}
          >
            <Icon src="/icons/filter-lines.svg" size={20} color="var(--colors-foreground-fgPrimary)" baseUrl={baseUrl} />
          </button>
        )}

        {currentTab === 'calendar' && calendarPeople && (
          <button
            type="button"
            className={`tl-people-btn${peopleAnchorEl ? ' is-open' : ''}${calendarPeople.active === false ? ' is-off' : ''}`}
            aria-label={calendarPeople.ariaLabel}
            aria-haspopup="menu"
            aria-expanded={!!peopleAnchorEl}
            onClick={togglePeople}
            data-testid="tl-people-btn"
          >
            <span className="tl-people-btn-dot" aria-hidden="true">
              <span
                className={`tl-filter-menu-dot-mark${calendarPeople.active === false ? ' is-off' : ''}`}
                style={{ '--dot': memberTokenPalette(calendarPeople.color ?? 'brand').dot }}
              />
            </span>
            <span className="tl-people-btn-label">{calendarPeople.label}</span>
          </button>
        )}
        {!isGantt && calendarTasks && <CalendarTaskSwitch {...calendarTasks.toggle} />}

        {titleHelp}
        </div>

        <div className="tl-toolbar-right">
        {isGantt && (
          <button
            type="button"
            className="tl-add-event tl-add-event-secondary"
            onClick={() => handleAddEventClick(undefined, selectedIsoDate)}
          >
            <Icon src={icons.plus} size={20} color="var(--tl-add-event-icon)" baseUrl={baseUrl} />
            <span>{L.addEvent}</span>
          </button>
        )}

        {/* 캘린더 탭 오른쪽은 초록 «+ 이벤트 추가» 하나뿐 — 시안 PDS 17986:85758 (2026-12-09).
            스니핏 작성·수정 버튼은 간트 탭에만 둔다. */}
        {!isGantt ? (
          <button
            type="button"
            className="tl-add-event"
            onClick={() => handleAddEventClick(undefined, selectedIsoDate)}
            data-testid="tl-cal-add-event"
          >
            <Icon src={icons.plus} size={20} color="var(--colors-base-white)" baseUrl={baseUrl} />
            <span>{L.addEvent}</span>
          </button>
        ) : snippetState === 'create' ? (
          <Tooltip content={headerSnippetDisabled ? snippetFutureLabel : undefined}>
            <button
              type="button"
              className="tl-add-event"
              disabled={headerSnippetDisabled}
              onClick={() => handleSnippetCreate(selectedIsoDate)}
            >
              <Icon src="/icons-solid/file-06.svg" size={20} color="var(--colors-base-white)" baseUrl={baseUrl} />
              <span>{L.snippetWrite}</span>
            </button>
          </Tooltip>
        ) : snippetState === 'edit' ? (
          <Tooltip content={headerSnippetDisabled ? snippetFutureLabel : undefined}>
            <button
              type="button"
              className="tl-add-event"
              disabled={headerSnippetDisabled}
              onClick={() => handleSnippetEdit(selectedIsoDate)}
            >
              <Icon src="/icons-solid/pencil-01.svg" size={20} color="var(--colors-base-white)" baseUrl={baseUrl} />
              <span>{L.snippetEdit}</span>
            </button>
          </Tooltip>
        ) : (
          <div className="tl-snippet-status" role="status">
            <Icon src="/icons-solid/hand.svg" size={20} color="var(--colors-text-textBrandTertiary, #21a67a)" baseUrl={baseUrl} />
            <span>{L.snippetEditRequested}</span>
          </div>
        )}
        </div>
      </div>

      {/* Body — 캘린더 탭이면 monthly grid, 간트 탭이면 기존 name col + grid */}
      {currentTab === 'calendar' ? (
        <div className={`tl-body tl-body-calendar${calendarTasks?.rail ? ' has-task-rail' : ''}${bodyPending ? ' is-records-pending' : ''}`}>
          {bodyPending && pendingLong && (
            <LoadingState size="page" className="tl-body-pending">{recordsPendingLabel}</LoadingState>
          )}
          {calViewUnit === 'month' ? (
            <CalendarMonthView
              selectedDate={selectedDate}
              onVisibleRangeChange={onVisibleRangeChange}
              now={now}
              onEventClick={handleCalendarEventClick}
              onMoreClick={handleMoreClick}
              onEventHover={handleCalendarEventHover}
              onEventHoverEnd={leaveHover}
              onMoreHover={handleMoreHover}
              onMoreHoverEnd={handleMoreHoverEnd}
              tasks={shownTasks}
            />
          ) : (
            <CalendarWeekView
              selectedDate={selectedDate}
              onVisibleRangeChange={onVisibleRangeChange}
              now={now}
              onMoreClick={handleMoreClick}
              onEventClick={handleCalendarEventClick}
              onEventHover={handleCalendarEventHover}
              onEventHoverEnd={leaveHover}
              tasks={shownTasks}
            />
          )}
          {calendarTasks?.rail && <CalendarTaskRail rail={calendarTasks.rail} onOpen={calendarTasks.onOpen} onDropTask={calendarTasks.onDropTask} />}
        </div>
      ) : (
        <div className={`tl-body${bodyPending ? ' is-records-pending' : ''}`}>
          {bodyPending && pendingLong && (
            <LoadingState size="page" className="tl-body-pending">{recordsPendingLabel}</LoadingState>
          )}
          <NameColumn
            ref={leftMidRef}
            contentRef={leftContentRef}
            icons={icons}
            baseUrl={baseUrl}
            groups={groups}
            dragState={dragState}
            dragOver={dragOver}
            onStartDrag={startDrag}
            onAddGroup={handleAddGroupClick}
            onAddInternalMember={handleAddInternalClick}
            onAddExternalMember={handleAddExternalClick}
            onGroupAddMember={onGroupAddMember}
            onMemberDetail={onMemberDetail}
            onRemoveGroup={handleRemoveGroup}
            onRenameGroup={handleRenameGroup}
            onRemoveMember={handleRemoveMember}
            currentUserId={currentUserId}
            collapsedGroups={collapsedGroups}
            onToggleCollapse={handleToggleCollapse}
            emptyGroupText={emptyGroupText}
            emptyTeamText={emptyTeamText}
            teamRecordMemberIds={teamRecordMemberIds}
            targetDate={ganttDayDate ?? formatIsoDate(selectedDate)}
          />
          <TimelineGrid
            ref={rightScrollRef}
            onScroll={handleRightScroll}
            onMouseDown={handleHorizontalDragMouseDown}
            groups={groups}
            onMeetingClick={handleMeetingClick}
            onMeetingHover={handleMeetingHover}
            onMeetingHoverEnd={leaveHover}
            onMinutesClick={handleMinutesClick}
            onSnippetClick={handleSnippetBlockClick}
            spacerH={spacerH}
            targetDate={ganttDayDate ?? formatIsoDate(selectedDate)}
            now={now}
            onCellClick={handleCellClick}
            currentUserId={currentUserId}
            collapsedGroups={collapsedGroups}
            emptyGroupText={emptyGroupText}
            emptyDayText={emptyDayText}
            emptyTeamText={emptyTeamText}
            teamRecordMemberIds={teamRecordMemberIds}
          />
        </div>
      )}

      {/* Day events popover — 캘린더 "+N more" 클릭 시 해당 날짜 전체 이벤트 */}
      {dayPopover && (
        <DayEventsPopover
          dateIso={dayPopover.dateIso}
          events={dayPopover.events}
          {...dayTasksProps(dayPopover.dateIso, dayPopover.events)}
          onTaskOpen={handleDayTaskOpen}
          anchorRect={dayPopover.anchorRect}
          onClose={handleCloseDayPopover}
          onEventClick={handleDayPopoverEventClick}
          onEventHover={handleCalendarEventHover}
          onEventHoverEnd={leaveHover}
        />
      )}

      {/* Meeting detail modal */}
      {openMeeting && (
        <MeetingModal
          meeting={liveOpenMeeting}
          anchorRect={openMeetingAnchor}
          onClose={handleCloseMeeting}
          variant={meetingVariant}
          onClaim={
            liveOpenMeeting.canClaim && onCalendarEventClaim
              ? (m) => onCalendarEventClaim(m.calendarEvent)
              : undefined
          }
          onEdit={
            canEditOpen && onCalendarEventEdit
              ? (m) => {
                  handleCloseMeeting();
                  onCalendarEventEdit(m.calendarEvent);
                }
              : undefined
          }
          onDelete={
            canDeleteOpen && onCalendarEventDelete
              ? (m) => {
                  handleCloseMeeting();
                  onCalendarEventDelete(m.calendarEvent);
                }
              : undefined
          }
          actionLabels={calendarEventLabels}
          onMinutesOpen={
            openMeeting.minutes && onMinutesOpen
              ? (m) => {
                  handleCloseMeeting();
                  onMinutesOpen(m.minutes.id);
                }
              : undefined
          }
        />
      )}

      {/* 월 보기 «+N more» 에 올린 그날 일정 전체 카드 (pivit-work PW-3730) — 줄을 누르면 목록 창 줄과 같이 그 일정 창 */}
      {hoverEvent?.day && !hoverItemGone && (
        <DayEventsHoverCard
          dateIso={hoverEvent.day.dateIso}
          events={liveHoverDayEvents}
          {...dayTasksProps(hoverEvent.day.dateIso, liveHoverDayEvents)}
          onTaskOpen={handleDayTaskOpen}
          anchorRect={hoverEvent.rect}
          onEventClick={handleCalendarEventClick}
          onMouseEnter={enterHoverCard}
          onMouseLeave={leaveHover}
        />
      )}

      {/* 캘린더 일정 호버 카드 (PW-1515) */}
      {hoverEvent && !hoverEvent.day && (
        <EventHoverCard
          event={liveHoverCard}
          anchorRect={hoverEvent.rect}
          aboveDayPopover={!!dayPopover}
          // 회의록 링크가 있는 카드만 마우스를 받는다 — 칸에서 건너와 «회의록 있음»을 누른다 (pivit-work PW-3210 · 기획서 §13.3-A)
          interactive={hoverSticky}
          onMinutesOpen={handleHoverMinutesOpen}
          onMouseEnter={enterHoverCard}
          onMouseLeave={leaveHover}
          attendeesLabel={
            calendarEventLabels?.attendees
              ? calendarEventLabels.attendees((liveHoverCard.participants || []).length)
              : `참석자 ${(liveHoverCard.participants || []).length}명`
          }
        />
      )}

      {/* Snippet detail popover — 간트 스니핏 블록 클릭 */}
      {openSnippet && (
        <SnippetDetailModal
          snippet={liveOpenSnippet}
          anchorRect={openSnippetAnchor}
          onClose={() => setOpenSnippet(null)}
          onOpen={onSnippetOpen}
        />
      )}

      {/* Empty-cell action picker */}
      {cellPicker && (
        <CellPicker
          pos={cellPicker.pos}
          hour={cellPicker.hour}
          date={cellPicker.date}
          // 재인증이 필요하면 셀 안내도 «연동»이라고 하지 않는다 — 내 설정으로 가라는 안내가 맞다 (PW-2211)
          gcalConnected={gcalConnected && !gcalReauthRequired}
          gcalDisconnectedLabel={gcalDisconnectedLabel}
          labels={cellPickerLabels}
          formatHour={cellPickerFormatHour}
          baseUrl={baseUrl}
          onSnippet={handleSnippetCreate}
          snippetDisabled={cellPicker.snippetDisabled}
          snippetDisabledLabel={snippetFutureLabel}
          onEvent={handleAddEventClick}
          onClose={() => setCellPicker(null)}
        />
      )}

      {peopleAnchorEl && calendarPeople && currentTab === 'calendar' && (
        <FilterMenuPopover
          anchorEl={peopleAnchorEl}
          items={calendarPeople.items}
          selected={calendarPeople.selected ?? []}
          onToggle={togglePerson}
          onClose={() => setPeopleAnchorEl(null)}
          baseUrl={baseUrl}
        />
      )}

      {filterOpen && (
        <FilterMenuPopover
          anchorRect={filterAnchor}
          anchorEl={filterAnchorEl}
          selected={filterSelected}
          onToggle={handleToggleFilterType}
          onClose={() => setFilterOpen(false)}
          baseUrl={baseUrl}
        />
      )}

      {groupAddOpen && (
        <GroupAddModal
          onClose={() => setGroupAddOpen(false)}
          onSubmit={handleAddGroup}
        />
      )}

      {internalOpen && (
        <InternalEmployeeModal
          groups={groups}
          onClose={() => setInternalOpen(false)}
          onSubmit={handleAddInternal}
        />
      )}

      {externalOpen && (
        <ExternalEmployeeModal
          groups={groups}
          onClose={() => setExternalOpen(false)}
          onSubmit={handleAddExternal}
        />
      )}

      {eventAddOpen && (
        <EventAddModal
          date={selectedDate}
          baseUrl={baseUrl}
          onClose={() => setEventAddOpen(false)}
          onSubmit={handleAddEvent}
        />
      )}

      {snippetModalOpen && (
        <SnippetModal
          date={selectedDate}
          baseUrl={baseUrl}
          onClose={() => setSnippetModalOpen(false)}
          onSubmit={handleSnippetSubmit}
        />
      )}

      {snippetPromptOpen && (
        <SnippetPromptModal
          onCancel={closeSnippetPrompt}
          onConfirm={() => {
            closeSnippetPrompt();
            // 상위가 자체 작성 모달을 소유하면 그걸 연다(onSnippetCreate).
            // 예전엔 항상 내부 데모 모달을 띄워, CTA 버튼과 프롬프트가 서로 다른
            // 모달을 여는 상태였다.
            handleSnippetCreate();
          }}
        />
      )}

      {/* Date picker popover (mini calendar)
          캘린더 탭에서는 chevron 으로 월을 이동하면 main 월 그리드까지
          함께 이동해야 하므로 onMonthChange 를 주입. */}
      {datePickerOpen && (
        <DatePickerPopover
          anchorRect={datePickerAnchor}
          anchorEl={datePickerAnchorEl}
          selectedDate={selectedDate}
          today={now ? nowFn() : undefined}
          onSelect={handleSelectDate}
          onClose={handleCloseDatePicker}
          onMonthChange={
            currentTab === 'calendar'
              ? (y, m) => setSelectedDate(new Date(y, m, 1))
              : undefined
          }
        />
      )}

      {dragState && (
        <DragPreview
          member={dragState.member}
          x={dragState.clientX - dragState.offsetX}
          y={dragState.clientY - dragState.offsetY}
          width={dragState.width}
          height={dragState.height}
        />
      )}
    </main>
    </TimelineDataProvider>
    </TimelineLabelsContext.Provider>
  );
}
