import { useState } from 'react';
import ProgressiveItems from '../shared/ProgressiveItems.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Icon from '../shared/Icon.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import AddOneOnOneModal from './AddOneOnOneModal.jsx';
import StartOneOnOneView from './StartOneOnOneView.jsx';
import OneOnOnePageHeader from './OneOnOnePageHeader.jsx';
import OneOnOneDetailModal from './OneOnOneDetailModal.jsx';
import ManagerNoteModal from './ManagerNoteModal.jsx';
import MicPermissionModal from './MicPermissionModal.jsx';
import ManagerAssignModal from './ManagerAssignModal.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import Button from '../shared/Button.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import EmptyPaper from '../shared/EmptyPaper.jsx';

/**
 * 액션의 «정체» 를 로케일과 무관한 키로 정한다.
 *
 * 라벨은 번역·문구 수정으로 언제든 바뀌는 값이라 동작의 식별자가 될 수 없다. 실제로
 * 영어 라벨('Schedule 1on1'·'Start 1on1')이 한국어 하드코딩 비교에 걸리지 않아 두
 * 버튼이 눌러도 아무 일이 없었다 (PW-407).
 *
 * `kind` 를 아직 주지 않는 기존 호출부(디자인 프리뷰 App.jsx 등)를 위해 한국어 라벨
 * 비교를 폴백으로 남긴다.
 */
function resolveActionKind(action) {
  if (action?.kind) return action.kind;
  // 🔴 라벨 폴백은 **디자인 프리뷰 전용**이다. 소비처가 `onClick` 을 준 액션에는
  // 적용하지 않는다 — 적용하면 호스트가 정해 둔 목적지를 캔버스가 가로챈다.
  //
  // 실제로 그랬다: 「노트」 라벨 폴백이 생기면서 pivit-work 의 매니저 노트 패널
  // (기획 §16.1 이 정본으로 확정한 «카드 → 우측 슬라이드 패널»)이 한국어에서만
  // 캔버스 내부 모달로 바뀌었다. 영어 라벨에서는 폴백이 안 걸려 원래대로 동작해,
  // **로케일에 따라 목적지가 갈리는** 상태였다.
  if (action?.onClick) return undefined;
  if (action?.label === '1on1 잡기') return 'book';
  if (action?.label === '1on1 진행') return 'start';
  if (action?.label === '노트') return 'note';
  return undefined;
}

/**
 * 캔버스에 박혀 있는 고정 문구의 한국어 기본값. 호스트가 `labels` 로 키별로 덮어쓴다
 * (PW-505). 안 넘긴 키는 종전 한국어 그대로라 기존 화면은 변화가 없다.
 *
 * 사람 수·팀원 수처럼 «숫자가 낀» 문구는 여기 두지 않는다 — 언어마다 숫자 자리가
 * 달라서, 조립은 문장을 아는 호스트가 해야 한다. 그쪽은 `teamCountLabel`
 * (헤더)·`section.countLabel`(섹션) 로 완성된 글자를 받는다.
 * `section.cardTone: 'brand'` 를 주면 그 섹션의 카드가 브랜드 50 바탕(시안의 「오늘 예정」)이 된다.
 */
export const DEFAULT_LABELS = {
  addSchedule: '1on1 일정 추가',
  coachingHeading: '이번 달 내 1on1 코칭 지표',
  coachingBasis: '',
  briefingTeamHealth: '팀 헬스 평균',
  briefingRedFlags: '레드 플래그',
  briefingOneOnOneAvg: '1on1 평균',
  kpiCompletion: '완료 횟수',
  kpiActionRate: '액션 완료율',
  kpiSpeakRatio: '발화 비율',
  speakManager: '매니저',
  speakMember: '멤  버',
  severityUrgent: '긴급',
  severityWarning: '주의',
  severityGood: '양호',
  severityPraise: '칭찬',
  scheduleChange: '일정변경',
  healthCheck: 'Health Check',
};

/**
 * 1on1 페이지 v2 — Figma node 16816:33877.
 *
 * 구조:
 *  - 헤더: 타이틀 + 매니저/팀원 메타 + "1on1 일정 추가" 버튼
 *  - 브리핑 바 (border-bottom): "✨ 4/26 · 팀 현황 브리핑" + 우측 지표 3 (팀 헬스 평균/레드 플래그/1on1 평균)
 *  - 한줄 메시지
 *  - 코칭 지표 KPI 3-grid: 완료 횟수 / 액션 완료율 / 발화 비율
 *  - 섹션 (오늘 예정 / 주의 필요 / 양호) + 멤버 카드 그리드
 *
 * 외부 제어 props (pivit-work 등 실제 사용처용):
 *  - onScheduleSubmit(data): 일정 추가 모달의 onSubmit. data 에 { member, search, duration, ...}.
 *    약속을 돌려주면 끝난 뒤에만 창을 닫는다. 거부하면 창이 열린 채 사유를 보인다 (PW-987).
 *  - members: "1on1 일정 추가" 모달 검색 dropdown 에 노출할 팀원 `{ id, name }` 배열
 *    (옛 이름 문자열 배열도 받는다). 고른 사람은 onScheduleSubmit 의 `memberId` 로 온다 (PW-1061).
 *    빈 배열은 「담당 팀원이 0명」으로 그대로 전달된다 — 예시 이름으로 채우지 않는다 (PW-824).
 *  - locale / scheduleLabels: 예약 모달 안 글자의 로케일·번역. 그대로 AddOneOnOneModal
 *    에 넘긴다 (PW-469). 미지정 시 한국어 기본값 — 종전과 같은 화면이다.
 *  - labels: 예약 모달 «바깥», 즉 이 캔버스 본문에 박힌 고정 문구의 번역 (PW-505).
 *    키는 `DEFAULT_LABELS` 참조. 안 넘긴 키는 한국어 기본값이다.
 *  - managerLabel / teamCountLabel: 제목 줄의 「매니저」·「팀원 N명」. 숫자가 껴 있어
 *    호스트가 완성된 글자를 넘긴다. 그대로 OneOnOnePageHeader 로 간다.
 *  - scheduleStartNow: 예약 모달 «언제: 지금 바로» 줄 (PW-2592). 그대로 AddOneOnOneModal 의 `startNow` 로
 *    넘긴다 — 안 넘기면 줄이 없다.
 *  - scheduleDefaultDate: 예약 모달 날짜 칸의 기본값(Date). 호스트가 «사용자 시간대의
 *    내일» 을 계산해 넘긴다. 미지정 시 모달이 브라우저 로컬 기준 내일로 폴백한다.
 *  - onStartMember(member): "1on1 진행" 버튼이 눌렸을 때의 외부 핸들러. 지정 시
 *    내부 StartOneOnOneView 전환 대신 외부 라우팅으로 위임한다.
 *
 * 멤버 카드 액션(`section.members[].actions[]`)은 `kind` 로 정체를 밝힌다:
 *  - `kind: 'book'`  → 캔버스 내부 예약 모달을 연다
 *  - `kind: 'start'` → onStartMember(member) (미지정 시 내부 StartOneOnOneView)
 *  - 그 외/미지정   → action.onClick?.() 으로 호스트에 위임
 */
export default function OneOnOneCanvasV2({
  title = '1on1',
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430). 안 주면 지금과 같다. */
  titleHelp,
  managerName,
  teamCount,
  briefing,
  message,
  kpis,
  /**
   * 코칭 지표 칸 클릭 (PW-1493 · spec §3-2-A 「위젯 클릭 → 멤버별 지난 1on1 리스트」). 넘기면 칸 셋이 버튼이 되고
   * 팀원 카드와 같은 「눌리는 카드」 모양(`is-clickable`)을 입는다. 어느 팀원으로 갈지는 호스트가 정한다.
   */
  onKpiClick,
  sections = [],
  icons,
  baseUrl = '',
  onAddClick,
  /**
   * 헤더 [1on1 일정 추가]가 잠겼을 때 (pivit-work PW-3260 · Free · Work 의 무료 1on1 을 다 씀). 넘기면 창을 열지 않고 이것을 부른다.
   * `addBadge` 는 버튼 글 뒤에 붙일 노드(자물쇠 배지). 둘 다 안 넘기면 지금과 같다.
   */
  onAddLocked,
  addBadge,
  /** 제목 줄과 AI 브리핑 사이 한 줄 안내 노드 (pivit-work PW-3260 · 무료 1on1 남은 횟수). 대시보드일 때만 그린다. */
  planNotice,
  onScheduleSubmit,
  bookingModal,
  members,
  locale = 'ko',
  scheduleLabels,
  /** 캔버스 본문 고정 문구의 번역 (PW-505). 키는 DEFAULT_LABELS 참조. */
  labels,
  /** 제목 줄 「매니저」·「팀원 N명」 — 숫자가 껴 있어 호스트가 완성해 넘긴다. */
  managerLabel,
  teamCountLabel,
  /** 팀 필터·넓힌 상태 표시 (PW-720). 모양은 `OneOnOnePageHeader` 주석 참조. */
  scopeFilter,
  sortControl,
  scopeNotice,
  /** 필터 줄 맨 앞 검색칸 { value, onChange, placeholder, ariaLabel } — 모양은 `OneOnOnePageHeader` 주석. 거르기는 호스트 몫. */
  search,
  /**
   * 팀원 0명일 때의 안내 한 장 (PW-720 · policy P-Q2). { title, description, actionLabel?, onAction? }
   * Figma 17749:20420 — 종이 일러스트 + 제목 + 설명 + 글자 버튼(「전체 팀 보기」) 을 본문 한가운데 세운다.
   * 넘기면 섹션 자리에 그린다 — 0명을 「팀 컨디션이 안정적입니다」로 그리지 않기 위해서다
   * (호스트는 그때 `message` 를 넘기지 않는다). 검색 결과 0건도 같은 자리에 같은 모양으로, 글만 바꿔 넘긴다.
   */
  teamEmpty,
  /**
   * 마지막 섹션 아래에 붙일 호스트 노드 (pivit-work PW-3218). 목록을 나눠 받는 호스트가 «불러오는 중» · 실패 안내 ·
   * 이어 받기 감지 자리를 둔다 — `.ono-page` 가 고정 위치라 캔버스 밖에 두면 스크롤 끝에 오지 않는다. 안 넘기면 아무것도 없다.
   */
  sectionsFooter,
  scheduleDefaultDate,
  scheduleStartNow,
  /** 예약 모달 «지난 시각» 판정 (pivit-work PW-2516). 그대로 AddOneOnOneModal 의 `isPastStart` 로 넘긴다 — 안 넘기면 브라우저 시각. */
  scheduleIsPastStart,
  onStartMember,
  // 사원 카드 본문 클릭 핸들러. 지정 시 내부 상세 모달 대신 호스트에 위임.
  // 호스트가 멤버에 `clickable: false` 를 달면 그 카드만 안 눌린다(hover 그림자도 없음) —
  // 지난 회의가 없는 팀원처럼 열어 볼 상세가 없는 카드 (PW-786).
  onMemberClick,
  /** 최초 '1on1 진행' 시 매니저 지정 모달(17416:27850)에 노출할 후보 목록.
   *  [{ id, name, role, avatar, recommended }] — 비면 셋업 플로우를 건너뛴다. */
  managerCandidates,
  /** 마이크 권한 모달의 [설정 열기] — 브라우저 설정은 JS로 못 열어 호스트에 위임. */
  onOpenMicSettings,
  startOneOnOneData,
  aiDrafts,
  aiDraftRevisions,
  onGenerateDrafts,
  generatingSection,
  /**
   * 제목 줄 «위»에 놓을 화면 탭 줄 (PW-926). 호스트가 공용 `Tabs` 로 만든 노드를 넘긴다 —
   * 매니저가 받는 쪽인 1on1(`/one-on-one/my`)으로 가는 「내 1on1」 탭이 여기 선다
   * (기획 `screen-oneonone-session.policy.md` §10.7.7). 이 캔버스는 화면에 고정(`.ono-page`)이라
   * 호스트가 캔버스 밖에 형제로 두면 왼쪽 메뉴 밑에 깔린다. 안 넘기면 종전 그대로다.
   */
  subNav,
  /** 멤버 카드의 아바타 렌더 콜백. 외부에서 호스트 앱의 Avatar 컴포넌트(이니셜
   *  fallback 등) 를 주입할 때 사용. 미지정 시 member.avatar URL 그대로 <img>. */
  renderMemberAvatar,
  /** «1on1 신청 {N}건» 묶음 노드(`OneOnOneRequestInbox`) — 팀원 묶음들 맨 앞에 선다 (pivit-work PW-2639). */
  requestInbox,
  /**
   * `(member) => node | null` — 카드 클릭으로 연 상세(열람모드) 모달의 **녹음 재생기**
   * (Figma 17413:26357). 호스트가 공용 `RecordingPlayerRow` 로 만든 노드를 돌려준다.
   * 안 넘기거나 null 을 돌려주면 모달은 그 행을 그리지 않는다.
   */
  renderRecordingPlayer,
  /**
   * 대시보드 «대신» 그릴 노드 — 같은 페이지 틀(제목 줄 포함) 안에서 다른 단계 화면을 보일 때.
   * 예) 종료 뒤 DONE 화면(`DoneOneOnOneView`). 넘기면 대시보드·진행 뷰·[1on1 일정 추가] 를
   * 그리지 않는다. 라우팅은 호스트가 한다 — 이 캔버스는 받은 노드를 자리에 놓을 뿐이다.
   */
  bodyOverride = null,
  /** 제목 자리의 탭 (Figma 17556:26509). 모양·규칙은 `OneOnOnePageHeader` 의 `titleTabs` 주석. */
  titleTabs,
  /** 메타 줄 통째 바꿔 끼우기 (「내 원온원」 탭의 「김민준 사원」). `OneOnOnePageHeader` 주석 참조. */
  metaText,
  /**
   * 내부 진행 뷰(`StartOneOnOneView`)에 그대로 펼쳐 넘길 추가 props — `liveGuide`·`readyGuide`·
   * 녹음 제어 등. 외부 라우팅(`onStartMember`)을 쓰는 호스트는 자기 페이지에서 직접 넘기므로
   * 쓸 일이 없다. design-page 데모가 LIVE 네비게이터를 보이기 위해 쓴다.
   */
  startViewProps,
}) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const [addOpen, setAddOpen] = useState(false);
  // "1on1 잡기" 버튼이 눌린 멤버 — null 이면 예약 모달 닫힘.
  /* 앱이 «일시 · 회의실» 칸 상태를 쥔 감싸개를 넘기면 그것으로 그린다 (pivit-work PW-2638). 속성은 같다. */
  const BookingModal = bookingModal || AddOneOnOneModal;
  const [scheduleMember, setScheduleMember] = useState(null);
  // 그 창의 «언제» 처음 값 — 카드 [바로 시작]만 'now' 로 연다 (PW-2593).
  const [scheduleWhen, setScheduleWhen] = useState('later');
  // "1on1 진행" 버튼이 눌린 멤버 — null 이면 대시보드, 객체면 진행 준비 뷰.
  const [startMember, setStartMember] = useState(null);
  // 카드 본문 클릭으로 여는 완료된 1on1 상세(열람모드) 모달 — Figma 17413:26357.
  const [detailMember, setDetailMember] = useState(null);
  // '노트' 버튼으로 여는 매니저 노트 모달 — Figma 17414:27470. 열 때 해당 멤버 선택.
  const [noteMember, setNoteMember] = useState(null);
  // 최초 '1on1 진행' 셋업 플로우 — 마이크 권한(17416:27675) → 매니저 지정(17416:27850)
  // 을 통과해야 진행 뷰로 이동한다. 한 번 완료하면 이 세션에서는 다시 묻지 않는다.
  const [setupDone, setSetupDone] = useState(false);
  const [setupStep, setSetupStep] = useState(null); // null | 'mic' | 'manager'
  const [pendingStart, setPendingStart] = useState(null);
  const handleMemberClick = (m) => {
    if (onMemberClick) { onMemberClick(m); return; }
    if (m.detail) setDetailMember(m);
  };
  const handleAdd = () => {
    if (onAddLocked) { onAddLocked(); return; }
    onAddClick?.();
    setAddOpen(true);
  };
  // 멤버 카드의 액션 버튼 클릭 핸들러.
  //   'book' → 예약 모달, 'startNow' → 같은 모달을 «지금 바로»로, 'start' → 외부 핸들러 우선, 그 외 → 데이터 onClick.
  const handleMemberAction = (m, action) => {
    const kind = resolveActionKind(action);
    if (kind === 'book' || kind === 'startNow') {
      setScheduleWhen(kind === 'startNow' ? 'now' : 'later');
      setScheduleMember(m);
      return;
    }
    if (kind === 'start') {
      if (!setupDone && managerCandidates?.length) {
        setPendingStart(m);
        setSetupStep('mic');
        return;
      }
      proceedStart(m);
      return;
    }
    if (kind === 'note') { setNoteMember(m); return; }
    action.onClick?.();
  };
  const proceedStart = (m) => {
    if (onStartMember) { onStartMember(m); return; }
    setStartMember(m);
  };
  // 셋업 완료(확인/나중에 공통) — 진행 뷰로 이동.
  const finishSetup = () => {
    setSetupDone(true);
    setSetupStep(null);
    if (pendingStart) proceedStart(pendingStart);
    setPendingStart(null);
  };
  // 모달 X/오버레이 닫기 — 진행하지 않고 대시보드에 남는다.
  const cancelSetup = () => { setSetupStep(null); setPendingStart(null); };
  const dashboardShown = !startMember && !bodyOverride;
  return (
    <main className={`ono-page${startMember || bodyOverride ? ' is-focus' : ''}`}>
      {subNav && <div className="ono-subnav">{subNav}</div>}
      {/* 제목 줄은 `OneOnOnePageHeader` 하나로 모았다 — 진행 화면(pivit-work
          /one-on-one)이 같은 모양을 손으로 다시 그리고 있었다 (PW-477). */}
      <OneOnOnePageHeader
        title={title}
        titleTabs={titleTabs}
        titleHelp={titleHelp}
        metaText={metaText}
        managerName={managerName}
        teamCount={teamCount}
        managerLabel={managerLabel}
        teamCountLabel={teamCountLabel}
        /* 검색·범위·정렬 줄은 목록(대시보드)에만 — 진행 화면·DONE 화면(bodyOverride)에서는 [1on1 일정 추가] 처럼 내린다 */
        sortControl={dashboardShown ? sortControl : undefined}
        scopeFilter={dashboardShown ? scopeFilter : undefined}
        scopeNotice={dashboardShown ? scopeNotice : undefined}
        search={dashboardShown ? search : undefined}
        baseUrl={baseUrl}
      >
        {!startMember && !bodyOverride && (
          <button type="button" className="ono-add-btn" onClick={handleAdd}>
            <Icon src={icons?.plus} size={20} color="var(--text-primary-on-brand)" baseUrl={baseUrl} />
            <span>{L.addSchedule}</span>
            {addBadge && <span data-testid="ono-btn-badge" style={{ display: 'inline-flex', marginLeft: 'var(--spacing-xs)', lineHeight: 1 }}>{addBadge}</span>}
          </button>
        )}
      </OneOnOnePageHeader>

      {bodyOverride ? bodyOverride : startMember ? (
        /* "1on1 진행" — 페이지 뷰로 전환 (외부 핸들러 미지정 시 내부 fallback) */
        <StartOneOnOneView
          member={startMember}
          onBack={() => setStartMember(null)}
          baseUrl={baseUrl}
          data={startOneOnOneData}
          aiDrafts={aiDrafts}
          aiDraftRevisions={aiDraftRevisions}
          onGenerateDrafts={onGenerateDrafts}
          generatingSection={generatingSection}
          {...(startViewProps ?? {})}
        />
      ) : (
        <>
          {/* `key` 에 열림 상태를 실어 «열 때마다» 새 폼으로 마운트한다 — 날짜
              기본값(내일)이 지난번에 연 값으로 굳지 않게 한다. */}
          <BookingModal
            key={`add-${addOpen}`}
            open={addOpen}
            onClose={() => setAddOpen(false)}
            onSubmit={async (data) => {
              // 저장이 끝난 뒤에만 닫는다 — 거부는 창이 받아 열린 채 알린다 (PW-987).
              if (onScheduleSubmit) await onScheduleSubmit(data);
              setAddOpen(false);
            }}
            icons={icons}
            baseUrl={baseUrl}
            members={members}
            defaultDate={scheduleDefaultDate}
            locale={locale}
            labels={scheduleLabels}
            startNow={scheduleStartNow}
            isPastStart={scheduleIsPastStart}
          />

          {/* 멤버 카드 "1on1 잡기"·"바로 시작" → 멤버 고정 예약 모달 */}
          <BookingModal
            key={`book-${scheduleMember ? scheduleMember.name : ''}-${scheduleWhen}`}
            open={!!scheduleMember}
            initialWhen={scheduleWhen}
            member={scheduleMember}
            onClose={() => setScheduleMember(null)}
            onSubmit={async (data) => {
              if (onScheduleSubmit) await onScheduleSubmit({ ...data, member: scheduleMember });
              setScheduleMember(null);
            }}
            icons={icons}
            baseUrl={baseUrl}
            defaultDate={scheduleDefaultDate}
            locale={locale}
            labels={scheduleLabels}
            startNow={scheduleStartNow}
            isPastStart={scheduleIsPastStart}
          />

          {planNotice && <div style={{ marginTop: 'var(--spacing-xl)' }}>{planNotice}</div>}

          {briefing && (
            <BriefingBar briefing={briefing} icons={icons} baseUrl={baseUrl} labels={L} />
          )}

          {message && <p className="ono-message">{message}</p>}

          {kpis && (
            <section className="ono-section">
              {L.coachingBasis ? (
                <div className="ono-section-heading-row">
                  <h2 className="ono-section-heading">{L.coachingHeading}</h2>
                  <span className="ono-section-basis">{L.coachingBasis}</span>
                </div>
              ) : (
                <h2 className="ono-section-heading">{L.coachingHeading}</h2>
              )}
              <div className="ono-kpi-grid">
                <CompletionKpi data={kpis.completion} labels={L} onClick={onKpiClick} />
                <ActionRateKpi value={kpis.actionRate} labels={L} onClick={onKpiClick} />
                <SpeakRatioKpi data={kpis.speakRatio} labels={L} onClick={onKpiClick} />
              </div>
            </section>
          )}

          {/* «1on1 신청 {N}건» 묶음 — 팀원 묶음들 맨 앞(«오늘 예정» 위). 검색 · 범위와 상관없어 팀원 목록이 비어도
              선다 (pivit-work PW-2639 · 기획 v3.16 §13-10 «신청 묶음»). 호스트가 노드를 넘긴다. */}
          {requestInbox}

          {teamEmpty && (
            <section className="ono-section ono-team-empty-section">
              <EmptyState
                className="ono-team-empty"
                data-testid="ono-team-empty"
                icon={<EmptyPaper className="ono-team-empty-paper" baseUrl={baseUrl} />}
                title={teamEmpty.title}
                description={teamEmpty.description}
                actions={
                  teamEmpty.actionLabel && teamEmpty.onAction ? (
                    <Button variant="ghost" data-testid="ono-team-empty-action" onClick={teamEmpty.onAction}>
                      {teamEmpty.actionLabel}
                    </Button>
                  ) : null
                }
              />
            </section>
          )}

          {sections.map((sec) => (
            <section key={sec.key} className="ono-section">
              <div className="ono-section-heading-row">
                <h2 className="ono-section-heading">{sec.title}</h2>
                <span className="ono-section-count" style={{ color: sec.countColor }}>
                  {sec.countLabel ?? `${sec.count}명`}
                </span>
              </div>
              <div className="ono-member-grid">
                {/* 카드 수천 장을 한 번에 그리지 않는다 — 다 그린 모습은 같다 (2026-09-23 성능 점검). */}
                <ProgressiveItems
                  items={sec.members}
                  render={(m) => (
                    <MemberCard
                      key={m.id}
                      member={m}
                      tone={sec.cardTone}
                      icons={icons}
                      baseUrl={baseUrl}
                      onAction={handleMemberAction}
                      onCardClick={(onMemberClick ? m.clickable !== false : !!m.detail) ? () => handleMemberClick(m) : undefined}
                      renderAvatar={renderMemberAvatar}
                      labels={L}
                    />
                  )}
                />
              </div>
            </section>
          ))}
          {sectionsFooter}
        </>
      )}
      {detailMember && (
        <OneOnOneDetailModal
          detail={detailMember.detail}
          icons={icons}
          baseUrl={baseUrl}
          onClose={() => setDetailMember(null)}
          onScheduleNext={() => setDetailMember(null)}
          recordingPlayer={renderRecordingPlayer?.(detailMember) ?? null}
        />
      )}
      {setupStep === 'mic' && (
        <MicPermissionModal
          onClose={cancelSetup}
          onComplete={() => setSetupStep('manager')}
          onOpenSettings={onOpenMicSettings}
        />
      )}
      {setupStep === 'manager' && (
        <ManagerAssignModal
          candidates={managerCandidates}
          icons={icons}
          baseUrl={baseUrl}
          onClose={cancelSetup}
          onConfirm={finishSetup}
          onLater={finishSetup}
        />
      )}
      {noteMember && (
        <ManagerNoteModal
          members={sections.flatMap((sec) => sec.members)}
          initialMemberId={noteMember.id}
          icons={icons}
          baseUrl={baseUrl}
          onClose={() => setNoteMember(null)}
        />
      )}
    </main>
  );
}

function BriefingBar({ briefing, icons, baseUrl, labels = DEFAULT_LABELS }) {
  return (
    <div className="ono-briefing-bar">
      <div className="ono-briefing-title">
        <Icon src={icons?.summarySparkle} size={18} color="var(--utility-purple-500)" baseUrl={baseUrl} />
        <span>{briefing.date}  •  {briefing.title}</span>
      </div>
      <div className="ono-briefing-metrics">
        {briefing.metrics?.teamHealth != null && (
          <span className="ono-briefing-metric">
            <Icon src={icons?.activityHeart} size={14} color="var(--utility-pink-500, #ee46bc)" baseUrl={baseUrl} />
            <span>{labels.briefingTeamHealth}</span>
            <span>{briefing.metrics.teamHealth}</span>
          </span>
        )}
        {briefing.metrics?.redFlags != null && (
          <span className="ono-briefing-metric">
            <Icon src={icons?.alertTriangle} size={14} color="var(--colors-error-500)" baseUrl={baseUrl} />
            <span>{labels.briefingRedFlags}</span>
            <span>{briefing.metrics.redFlags}</span>
          </span>
        )}
        {briefing.metrics?.oneOnOneAvg != null && (
          <span className="ono-briefing-metric">
            <Icon src={icons?.messageSmile} size={14} color="var(--colors-foreground-fgSuccessPrimary)" baseUrl={baseUrl} />
            <span>{labels.briefingOneOnOneAvg}</span>
            <span>{briefing.metrics.oneOnOneAvg}</span>
          </span>
        )}
      </div>
      {/* 평균에서 뺀 점수가 있거나 평균을 비운 까닭 한 줄 (pivit-work PW-4391). 안 넘기면 지금과 같다. */}
      {briefing.note && <p className="ono-briefing-note" data-testid="ono-briefing-note">{briefing.note}</p>}
    </div>
  );
}

/** 지표 칸 틀 — `onClick` 이 있으면 키보드로도 누를 수 있는 버튼이 된다. */
function KpiCard({ onClick, children }) {
  if (!onClick) return <div className="ono-kpi-card">{children}</div>;
  return (
    <div
      className="ono-kpi-card is-clickable"
      role="button"
      tabIndex={0}
      onClick={onClick}
      onKeyDown={(e) => {
        if (isEnterKey(e) || e.key === ' ') {
          e.preventDefault();
          onClick();
        }
      }}
    >
      {children}
    </div>
  );
}

function CompletionKpi({ data, labels = DEFAULT_LABELS, onClick }) {
  return (
    <KpiCard onClick={onClick}>
      <p className="ono-kpi-label">{labels.kpiCompletion}</p>
      <div className="ono-kpi-completion-row">
        <p className="ono-kpi-value-large">{data.current}/{data.total}</p>
        <p className="ono-kpi-side">{data.label}</p>
      </div>
    </KpiCard>
  );
}

function ActionRateKpi({ value, labels = DEFAULT_LABELS, onClick }) {
  return (
    <KpiCard onClick={onClick}>
      <p className="ono-kpi-label">{labels.kpiActionRate}</p>
      {/* 시안(16816:33879): 완료율은 초록 */}
      <p className="ono-kpi-value-blue ono-kpi-value-green">{value}%</p>
      <div className="ono-kpi-bar">
        <div className="ono-kpi-bar-fill ono-kpi-bar-green" style={{ width: `${value}%` }} />
      </div>
    </KpiCard>
  );
}

function SpeakRatioKpi({ data, labels = DEFAULT_LABELS, onClick }) {
  return (
    <KpiCard onClick={onClick}>
      <p className="ono-kpi-label">{labels.kpiSpeakRatio}</p>
      {/* 시안(16816:33879): 매니저 줄은 빨강, 멤버 줄은 파랑 — 매니저가 많이 말할수록 경고라는 뜻 */}
      <SpeakRow label={labels.speakManager} value={data.manager} tone="red" />
      <SpeakRow label={labels.speakMember} value={data.member} tone="blue" />
    </KpiCard>
  );
}

function SpeakRow({ label, value, tone = 'blue' }) {
  return (
    <div className="ono-kpi-speak-row">
      <span className="ono-kpi-speak-label">{label}</span>
      <span className={`ono-kpi-value-blue${tone === 'red' ? ' ono-kpi-value-red' : ''}`}>{value}%</span>
      <div className="ono-kpi-bar">
        <div className={`ono-kpi-bar-fill ${tone === 'red' ? 'ono-kpi-bar-red' : 'ono-kpi-bar-blue'}`} style={{ width: `${value}%` }} />
      </div>
    </div>
  );
}

const SEVERITY_BADGE = {
  urgent: { labelKey: 'severityUrgent', bg: 'var(--utility-error-50)', color: 'var(--text-error-primary)', icon: '⚠' },
  warning: { labelKey: 'severityWarning', bg: 'var(--componentColors-utility-warning-utilityWarning100, #fef0c7)', color: 'var(--colors-text-textWarningPrimary, #dc6803)', icon: '⚠' },
  good: { labelKey: 'severityGood', bg: 'var(--utility-green-100)', color: 'var(--utility-green-600)', icon: null },
  praise: { labelKey: 'severityPraise', bg: 'var(--utility-blue-100)', color: 'var(--utility-blue-600)', icon: null },
};

const HEALTH_COLORS = {
  critical: { text: 'var(--text-error-primary)', bar: 'var(--utility-error-100)' },
  warning: { text: 'var(--text-error-primary)', bar: 'var(--utility-error-100)' },
  good: { text: 'var(--utility-green-600)', bar: 'var(--utility-green-100)' },
};

const SCHEDULE_TEXT = { display: 'flex', flexWrap: 'wrap', alignItems: 'center', columnGap: 'var(--spacing-sm)', minWidth: 0 };
const SCHEDULE_ROOM = { display: 'inline-flex', gap: 'var(--spacing-sm)', minWidth: 0, whiteSpace: 'normal', overflowWrap: 'anywhere' };

/** 글자가 아닌 장소(꼬리표가 딸린 공유오피스)만 아랫줄로 내린다. 회의실 이름 글자는 줄 끝 그대로. (pivit-work PW-4158) */
function wrapsRoom(room) {
  return !!room && typeof room !== 'string';
}

/* `tone` — 섹션이 정하는 카드 바탕. 시안(16816:34237)에서 「오늘 예정」 카드만 브랜드 50(bg-brand-primary) 위에
   선다 — 오늘 할 1on1 이 먼저 눈에 들어오게. 나머지 섹션은 흰 카드. 어느 섹션이 오늘인지는 소비처가
   `section.cardTone: 'brand'` 로 말한다. */
function MemberCard({ member, tone, icons, baseUrl, onAction, onCardClick, renderAvatar, labels = DEFAULT_LABELS }) {
  const badge = SEVERITY_BADGE[member.severity] ?? SEVERITY_BADGE.good;
  const healthConf = HEALTH_COLORS[member.healthSeverity] ?? HEALTH_COLORS.good;
  const healthPct = Math.max(0, Math.min(100, ((parseFloat(member.healthScore) || 0) / 10) * 100));

  return (
    <div
      className={`ono-member-card${tone === 'brand' ? ' is-brand' : ''}${onCardClick ? ' is-clickable' : ''}`}
      onClick={onCardClick}
      // 알림을 눌러 온 매니저를 그 팀원 카드로 내린다 — 겸직 팀원 신청을 고르지 않은 조직장(pivit-work PW-2784 · §3-0-A U1)
      data-member-id={member.userId ?? undefined}
    >
      <div className="ono-member-top">
        <div className="ono-member-identity">
          <div className="ono-member-avatar">
            {renderAvatar
              ? renderAvatar(member)
              : member.avatar && <img src={member.avatar} alt="" />}
          </div>
          <div className="ono-member-name-block">
            {/* 긴 이름은 한 줄 말줄임 — 전체 이름은 말풍선(title)으로 (pivit-work PW-2885 · 1280 에서 두세 줄로 꺾였다). */}
            <p className="ono-member-name" title={member.name}>{member.name}</p>
            {/* 팀원이 보낸 «대기» 1on1 신청이 있다는 표시만 — 신청 줄과 응답은 대시보드 맨 앞 묶음에 있다
                (pivit-work PW-2639 · 기획 v3.16 §13-10 «신청 묶음» ③ ⑧). 누르는 동작이 없다(카드를 누른 것과 같다).
                직급 줄 안 옆자리에 둔다 — 아래 줄로 쌓으면 카드 높이가 신청 때문에 18px 늘어난다(11-11 로컬 확인).
                직급이 길면 직급을 말줄임하고 칩은 남긴다(기획 v3.17 «신청 묶음» ③ 2026-11-11). */}
            {member.requestChip ? (
              <div className="ono-member-role-row">
                <p className="ono-member-role">{member.role}</p>
                <StatusBadge tone="accent" className="ono-mem-chip ono-member-request-chip" data-testid="ono-member-request-chip">
                  {member.requestChip}
                </StatusBadge>
              </div>
            ) : (
              <p className="ono-member-role">{member.role}</p>
            )}
          </div>
        </div>
        <StatusBadge as="div" className="ono-member-badge" style={{ background: badge.bg, color: badge.color }}>
          {badge.icon && <span className="ono-member-badge-icon">{badge.icon}</span>}
          <span>{labels[badge.labelKey]}</span>
        </StatusBadge>
      </div>

      <div className="ono-member-body">
        <div className="ono-member-health">
          <div className="ono-member-health-row">
            <span className="ono-member-health-label">{labels.healthCheck}</span>
            <span className="ono-member-health-value" style={{ color: healthConf.text }}>
              {member.healthScore}
            </span>
          </div>
          <div className="ono-member-health-bar">
            <div
              className="ono-member-health-bar-fill"
              style={{ width: `${healthPct}%`, background: healthConf.bar }}
            />
          </div>
        </div>
        <p className="ono-member-comment">{member.comment}</p>
      </div>

      <div className="ono-member-footer">
        {member.schedule && (
          <div className="ono-member-schedule" style={{ alignItems: 'flex-start' }}>
            <span style={{ display: 'flex', alignItems: 'center', height: '1lh' }}>
              <Icon src={icons?.clockCheck} size={16} color="var(--text-brand-tertiary)" baseUrl={baseUrl} />
            </span>
            {/* 글을 한 덩어리로 묶어, 좁으면 장소만 날짜 글과 왼쪽을 맞춰 아랫줄로 내려간다. */}
            <div style={SCHEDULE_TEXT}>
              <span>1on1 : {member.schedule.date}</span>
              <span>•</span>
              <span>{member.schedule.time}</span>
              <span>•</span>
              <span>{member.schedule.duration}</span>
              {/* 잡아 둔 회의실 — 줄 끝 «· {방}» (pivit-work PW-2638 · oneonone-spec §13-9 ⓘ).
                  꼬리표가 딸린 장소(공유오피스)는 길어서 늘 아랫줄 한 줄을 통째로 쓴다 (PW-4158). */}
              {member.schedule.room && (wrapsRoom(member.schedule.room) ? (
                <span style={{ flexBasis: '100%', minWidth: 0 }} data-testid="ono-member-schedule-room">{member.schedule.room}</span>
              ) : (
                <span style={SCHEDULE_ROOM}>
                  <span>·</span>
                  <span style={{ minWidth: 0 }} data-testid="ono-member-schedule-room">{member.schedule.room}</span>
                </span>
              ))}
            </div>
          </div>
        )}
        {/* 「일정변경」 — 눌러서 그 회차의 시각을 다시 정하는 자리 (PW-825).
            오랫동안 `<span>` 이라 **누를 자리 자체가 없었다**(CSS 는 이미
            `cursor: pointer` 를 주고 있었다 — 누르라고 그려 놓고 배선만 없었다).
            시안(17749:20881 · 2026-10-23)은 일정 줄 «아래» 카드 폭을 꽉 채우는 버튼이다 —
            줄 끝에 글자로 붙어 있던 때는 1280px 창에서 카드 밖으로 삐져나갔다.
            옮길 수 없는 회차(이미 시작했거나 끝난)에서는 눌리지 않는 모양으로
            남긴다 — 감추면 「원래 없는 기능」으로 읽힌다. */}
        {/* 팀원이 녹음 동의 전 (pivit-work PW-4300 · 1on1 policy §11.3.10) — 한 줄과 [녹음 동의 요청]. 요청 버튼은 「일정변경」 자리에
            같은 모양으로 선다. `member.recordingConsent = { line, requestLabel, requested, onRequest }` 를 넘긴 카드에만 그린다. */}
        {member.recordingConsent && (
          <>
            <p className="ono-member-consent-line" data-testid="ono-member-consent-line">{member.recordingConsent.line}</p>
            {member.recordingConsent.requestLabel && (
              <button
                type="button"
                className="ono-member-schedule-change"
                disabled={member.recordingConsent.requested || !member.recordingConsent.onRequest}
                onClick={(e) => {
                  e.stopPropagation();
                  member.recordingConsent.onRequest?.();
                }}
                data-testid="ono-member-consent-request"
              >
                {member.recordingConsent.requestLabel}
              </button>
            )}
          </>
        )}
        {!member.recordingConsent && member.schedule && member.schedule.changeable !== undefined && (
          <button
            type="button"
            className="ono-member-schedule-change"
            /* 못 옮기는 회차에서도 «보이되 눌리지 않게» 남긴다. 감추면 「원래
               없는 기능」으로 읽혀서, 옮길 수 있는 다른 카드와 설명이 갈린다. */
            disabled={!member.schedule.changeable || !member.schedule.onChange}
            onClick={(e) => {
              e.stopPropagation();
              member.schedule.onChange?.();
            }}
          >
            {labels.scheduleChange}
          </button>
        )}
        {/* 꺼진 버튼은 말풍선 두름(`dp-tip-wrap`)이 클릭을 대신 받는다 — 그 클릭이 카드로 번지면
            「눌러도 아무 일 없어야 할」 버튼이 지난 회의 창을 연다 (PW-1492). 버튼 사이 빈 곳은 종전대로 카드 클릭이다. */}
        <div
          className="ono-member-actions"
          onClick={(e) => { if (e.target !== e.currentTarget) e.stopPropagation(); }}
        >
          {member.actions?.map((a, i) => {
            const button = (
              <button
                key={i}
                type="button"
                className={`ono-member-btn ${a.variant === 'primary' ? 'ono-member-btn-primary' : ''}`}
                disabled={a.disabled}
                onClick={(e) => { e.stopPropagation(); if (!a.disabled) onAction?.(member, a); }}
              >
                {a.label}
                {/* 글 뒤 노드 — 요금제 자물쇠 배지(pivit-work PW-3260). 안 넘기면 지금과 같다. */}
                {a.badge && <span data-testid="ono-btn-badge" style={{ display: 'inline-flex', marginLeft: 'var(--spacing-xs)', lineHeight: 1 }}>{a.badge}</span>}
              </button>
            );
            /* 시각이 안 된 [1on1 진행]처럼 «보이되 눌리지 않는» 액션 — 왜 잠겼는지를 말풍선이 말한다
               (기획 §3-4 「시작」 행). 잠길 수 있는 액션만 감싼다 — 다른 버튼의 줄 배치는 그대로다. */
            if (a.disabled === undefined) return button;
            return (
              <Tooltip key={i} content={a.disabled ? a.disabledReason : undefined} className="is-block ono-member-btn-tip">
                {button}
              </Tooltip>
            );
          })}
        </div>
        {/* 이번 분기 개인 OKR 달성률이 낮을 때의 AI 추천 (pivit-work PW-4072 · oneonone-spec §3-4). 글자는 호스트가 준다. */}
        {(member.okrLowChip || member.healthLowChip) && (
          <div className="ono-member-tags">
            {/* 최근 헬스 점수 평균이 낮다는 사실만 적은 꼬리표 (pivit-work PW-4391 · oneonone-spec §3-4). */}
            {member.healthLowChip && (
              <StatusBadge className="ono-mem-chip" data-testid="ono-member-health-chip">
                {member.healthLowChip}
              </StatusBadge>
            )}
            {member.okrLowChip && (
              <StatusBadge className="ono-mem-chip ono-member-okr-chip" data-testid="ono-member-okr-chip">
                {member.okrLowChip}
              </StatusBadge>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
