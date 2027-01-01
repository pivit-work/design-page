import { useState } from 'react';
import SummaryCard from './SummaryCard.jsx';
import { spanTabProps } from '../shared/tabRole.js';
import StatTile from './StatTile.jsx';
import SectionHeading from './SectionHeading.jsx';
import MemberCard from './MemberCard.jsx';
import ProgressiveItems from '../shared/ProgressiveItems.jsx';
import ProfileModal from './ProfileModal.jsx';
import KrDrilldown from './KrDrilldown.jsx';
import TeamSnippets from './TeamSnippets.jsx';
import ManagerTeamEmpty from './ManagerTeamEmpty.jsx';
import CustomSelect from '../timeline/CustomSelect.jsx';
import Icon from '../shared/Icon.jsx';
import Button from '../shared/Button.jsx';
import { ArrowRightGlyph } from '../shared/lineIcons.jsx';

/**
 * 매니저 페이지 Pure 컴포넌트.
 * 모든 데이터는 props 로 받는다 (page wrapper 가 데모/실데이터 소유).
 *
 * 멤버 카드 클릭 시 ProfileModal v2 가 열린다 (선택된 멤버 정보 + AI 브리핑/아젠다/지표).
 *
 * 리스팅 카드와 ProfileModal 머리는 130px 둥근 사진이다(Figma 17873:32424 · 2026-11-12).
 * 예전 육각 아바타(`MemberHex`)·3D 는 쓰지 않는다.
 */
export default function ManagerCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430). 안 주면 지금과 같다. */
  titleHelp,
  /**
   * «팀원 ∙ N명» 줄 오른쪽 끝의 글자 링크 `{ label, onClick, testId? }` — 세 탭이 함께 쓰는 줄의 이동 링크
   * (pivit-work PW-3804 · 매니저 뷰 §2-1-A «근태 현황 →» 14/600 · 배경 · 테두리 없음). 안 주면 지금과 같다.
   */
  teamMetaLink,
  tabs = [],
  activeTab,
  onTabChange,
  krDrilldown,
  // KR 드릴다운 선택 제어 — 소비자가 선택된 KR/멤버 것만 불러오도록 위임한다 (§7-6).
  selectedObjectiveId,
  onSelectObjective,
  selectedKrId,
  onSelectKr,
  selectedMemberId,
  onSelectMember,
  onRetryDetail,
  krLabels,
  // 팀 KR 이 없을 때 문구 아래에 둘 버튼(슬롯 · pivit-work PW-4079)
  krEmptyAction,
  // KR 드릴다운 본문 대신 그릴 것(슬롯). 넘어오면 `krDrilldown` 보다 먼저 그린다 — 회사 요금제에
  // OKR 이 없을 때 소비자가 요금제 잠금 카드를 넣는 자리다(pivit-work PW-2487 · 팀 스니핏 슬롯과 같은 모양).
  krDrilldownSlot,
  teamSnippets,
  // 팀 스니핏 본문을 소비자가 직접 그리고 싶을 때 넘기는 자리(슬롯). 넘어오면
  // `teamSnippets` 대신 이걸 그린다.
  //
  // 왜 필요한가: 이 탭의 컨트롤(기간 세그먼트·레드 플래그·팀원 선택)은 **데이터를
  // 실제로 걸러야** 의미가 있는데, 아래 `TeamSnippets` 는 기간 상태를 자기가 들고
  // 있으면서 어디에도 쓰지 않아 기간 칩이 장식이 된다. 조회 중·조회 실패·빈 상태도
  // 데이터를 가진 쪽만 구분할 수 있다. 그래서 실데이터를 붙이는 소비자는 필터를
  // 적용한 뒤의 화면을 통째로 넘긴다. `teamSnippets` 경로(데모/시안)는 그대로 둔다.
  teamSnippetsSlot,
  /**
   * «오늘 현황» 탭 맨 아래, «팀원 현황» 다음 섹션 자리(pivit-work PW-1149 «작업 흐름» · manager-view §5-B).
   * 소비자가 섹션을 통째로 그린다. 함수로 넘기면 `{ openMember(id) }` 를 받아 — 이름을 누르면 헥사곤 카드를
   * 누를 때와 같은 팀원 상세 창을 연다(목록에 없는 팀원이면 열지 않는다).
   */
  workFlowSlot,
  // «리포트» 탭 본문 (pivit-work PW-1150) — 보고서를 만들고 불러오는 상태를 데이터를 가진 쪽이 그린다. 안 주면 탭이 없다.
  reportSlot,
  // 팀 스니핏 피드 카드의 [1on1] 버튼. 없으면 그 버튼이 눌러도 아무 일이 없다.
  onTeamSnippetOneOnOne,
  teamMemberCount,
  /**
   * 머리글 「N명」 오른쪽의 팀 범위 고르기 (pivit-work PW-2606) — 원온원 대시보드 필터와 같은 부품·같은 값
   * (`OneOnOnePageHeader` 의 `scopeFilter`·`scopeNotice`). 모양은 `styles/one-on-one.css`, 드롭다운은
   * `styles/timeline.css` 에 있으니 이것을 넘기는 화면은 그 스타일도 불러야 한다.
   * `scopeFilter` = { value, options: [{value,label}], onChange, ariaLabel }
   * `scopeNotice` = 넓혀 본 상태를 알리는 글자. 둘 다 안 넘기면 종전과 같은 화면이다.
   */
  scopeFilter,
  scopeNotice,
  summary,
  kpis = [],
  kpiNote,
  /**
   * 팀 레벨 빈 상태 — 조회 범위 안 팀원이 **0명**일 때만 넘어온다
   * (`{ title, description, actionLabel?, onAction? }`). 없으면 아무것도 그리지 않는다.
   *
   * 아래 섹션들의 `emptyText`(= 「팀원은 있는데 이 분류가 비었다」)와 **층위가 다르다.**
   * 팀원이 0명이면 섹션 문구는 0명 상황을 설명하지 못하고 둘이 나란히 뜨면 서로
   * 모순돼 보이므로, 그때는 소비자가 `emptyText` 를 넘기지 않고 이 카드 한 장만 준다.
   *
   * 문구·라벨은 전부 소비자가 만든다 — 이 패키지는 i18n 을 모른다.
   */
  teamEmpty,
  actionQueue = { title: '오늘의 액션 큐', count: 0, countColor: 'var(--colors-error-500)', subtitle: '', members: [] },
  teamStatus = { title: '팀원 현황', count: 0, countColor: 'var(--colors-foreground-fgSuccessPrimary)', subtitle: '', members: [] },
  icons,
  baseUrl = '',
  onMemberOneOnOne,
  onMemberMessage,
  /**
   * 팀원 상세 모달 「인사 정보」 탭의 줄 옆 버튼 (PW-1094 — 직함 줄의 [고치기]). 버튼은
   * `member.profile.hrProfile` 의 줄에 `action: { label }` 이 있을 때만 보인다. 누르면 상세
   * 모달은 **그대로 두고** `(member, rowKey)` 로 이 콜백만 부른다 — 소비자가 창을 그 위에 띄운다.
   */
  onMemberHrRowAction,
  /**
   * 프로필 모달이 열리고 닫힐 때 알린다 (열림=member, 닫힘=null).
   *
   * 팀원 상세 패널의 「액션 아이템」 탭(PW-182)처럼 **열었을 때만** 부르면 되는
   * 데이터가 있어서다. 팀원 전원 것을 미리 받으면 팀 규모만큼 조회가 나가고
   * 대부분은 쓰이지 않는다.
   */
  onMemberOpen,
  /** 1on1 탭 [다시 시도] (pivit-work PW-2486). */
  onOneOnOneRetry,
  onHrProfileRetry,
  onSnippetsMore,
  /** 팀원 상세 창에서 탭을 옮길 때 그 탭 키 (pivit-work PW-2702 — 펼친 «수정 기록»을 접는다). */
  onProfileTabChange,
  onActionItemsMore,
  // 팀원 상세 「AI 브리핑」 탭 — 생성·새로고침, 불러오기 다시 시도, 카드 아래 안내 칸 (pivit-work PW-1531)
  onAiBriefingGenerate,
  onAiBriefingReload,
  aiBriefingNotice,
  /**
   * KR 드릴다운 멤버 카드 id → 팀원 카드 id. 둘이 다른 id 를 쓰는 소비자(사용자 id ↔ 명부 id)가
   * 넘긴다. 없으면 같은 id 로 본다. 찾는 팀원이 없으면(조회 범위 밖) 상세 창을 열지 않는다(기획 §7-4).
   */
  krMemberProfileId,
  /**
   * 이 id 의 팀원 상세 창을 열어 둔 채로 시작한다 — 알림(헬스 하락 등)을 눌러 들어온
   * 소비자가 «그 팀원» 을 가리킬 때 (pivit-work PW-2016). 값이 바뀔 때마다 한 번씩 열고,
   * 목록에 그 팀원이 없으면(조회 범위 밖·아직 불러오는 중) 열지 않는다.
   * 열 때 `onMemberOpen` 은 부르지 않는다 — 가리킨 쪽이 소비자라 이미 알고 있다.
   */
  requestedMemberId = null,
  /**
   * 화면 문구 묶음 (pivit-work PW-2216) — 이 패키지는 i18n 을 모르므로 소비자가 넘긴다. 빠진 키는 기본 한국어.
   * - `teamMember` 머리글 「팀원」 · `teamMemberCount` 「N명」을 소비자가 만든 글자(없으면 `${teamMemberCount}명`)
   * - `memberCard` 팀원 카드 [원온원]·[메시지] (`MemberCard` 의 `labels`)
   * - `profile` 팀원 상세 창 문구 (`ProfileModal` 의 `labels`)
   */
  labels,
}) {
  const teamMemberLabel = labels?.teamMember ?? '팀원';
  const teamMemberCountLabel = labels?.teamMemberCount ?? `${teamMemberCount}명`;
  // 🔴 열린 멤버는 **id 로** 기억하고 객체는 지금 props 에서 다시 찾는다.
  // 객체를 통째로 state 에 담아 두면, 모달이 열린 뒤 소비자가 그 멤버의 데이터를
  // 채워 넣어도(예: 「액션 아이템」 탭을 연 뒤에 읽어 오는 PW-182) 모달은 클릭 순간의
  // 낡은 객체를 계속 들고 있어 화면이 갱신되지 않는다.
  const [openMemberId, setOpenMemberId] = useState(null);
  const openMember =
    openMemberId == null
      ? null
      : [...(actionQueue?.members ?? []), ...(teamStatus?.members ?? [])].find(
          (m) => m.id === openMemberId,
        ) ?? null;
  const [openedRequest, setOpenedRequest] = useState(null);
  if (
    requestedMemberId != null &&
    openedRequest !== requestedMemberId &&
    [...(actionQueue?.members ?? []), ...(teamStatus?.members ?? [])].some((m) => m.id === requestedMemberId)
  ) {
    setOpenedRequest(requestedMemberId);
    setOpenMemberId(requestedMemberId);
  }
  const openProfile = (m) => { setOpenMemberId(m?.id ?? null); onMemberOpen?.(m); };
  const closeProfile = () => { setOpenMemberId(null); onMemberOpen?.(null); };
  const openKrMemberProfile = (krMemberId) => {
    const id = krMemberProfileId ? krMemberProfileId(krMemberId) : krMemberId;
    if (id == null) return;
    const m = [...(actionQueue?.members ?? []), ...(teamStatus?.members ?? [])].find((x) => x.id === id);
    if (m) openProfile(m);
  };

  return (
    <main className="manager-page">
      <header className="manager-page-header">
        <div className="manager-tabs" role="tablist">
          {tabs.map((tab) => (
            <span
              key={tab.label}
              className={`manager-tab ${(activeTab ? activeTab === tab.key : tab.active) ? 'active' : ''}`}
              {...spanTabProps(Boolean(activeTab ? activeTab === tab.key : tab.active), () => onTabChange?.(tab.key))}
            >
              {tab.label}
            </span>
          ))}
          {titleHelp}
        </div>
        {(teamMemberCount != null || scopeFilter || teamMetaLink) && (
          <div className="manager-team-meta">
            {teamMemberCount != null && (
              <>
                <span className="manager-team-meta-label">{teamMemberLabel}</span>
                <span className="manager-team-meta-divider">∙</span>
                <span className="manager-team-meta-count">{teamMemberCountLabel}</span>
              </>
            )}
            {scopeFilter && (
              <span className={`ono-filter${scopeNotice ? ' is-widened' : ''}`}>
                <CustomSelect
                  value={scopeFilter.value}
                  onChange={scopeFilter.onChange}
                  options={scopeFilter.options}
                  ariaLabel={scopeFilter.ariaLabel}
                  size="sm"
                />
              </span>
            )}
            {scopeNotice && (
              <span className="ono-filter-notice" role="status">
                <Icon src="/icons-solid/eye.svg" size={16} color="var(--text-brand-tertiary)" baseUrl={baseUrl} />
                <span>{scopeNotice}</span>
              </span>
            )}
            {teamMetaLink && (
              <Button
                className="manager-team-meta-link"
                onClick={teamMetaLink.onClick}
                data-testid={teamMetaLink.testId}
              >
                {teamMetaLink.label}
                <ArrowRightGlyph size={16} aria-hidden="true" />
              </Button>
            )}
          </div>
        )}
      </header>

      {activeTab === 'kr' && krDrilldownSlot ? (
        krDrilldownSlot
      ) : activeTab === 'kr' && krDrilldown ? (
        <KrDrilldown
          data={krDrilldown}
          selectedObjectiveId={selectedObjectiveId}
          onSelectObjective={onSelectObjective}
          selectedKrId={selectedKrId}
          onSelectKr={onSelectKr}
          selectedMemberId={selectedMemberId}
          onSelectMember={onSelectMember}
          onRetryDetail={onRetryDetail}
          labels={krLabels}
          emptyAction={krEmptyAction}
          onMemberOpen={openKrMemberProfile}
        />
      ) : activeTab === 'report' && reportSlot ? (
        reportSlot
      ) : activeTab === 'snippets' && (teamSnippetsSlot || teamSnippets) ? (
        teamSnippetsSlot || (
          <TeamSnippets
            data={teamSnippets}
            showSubmittedBar
            onOneOnOne={onTeamSnippetOneOnOne}
            icons={icons}
            baseUrl={baseUrl}
          />
        )
      ) : (
      <>
      <section className="manager-kpi-grid">
        {summary && <SummaryCard text={summary} />}
        {kpis.map((kpi) => (
          <StatTile key={kpi.label} label={kpi.label} value={kpi.value} />
        ))}
      </section>
      {/* 지표 값의 셈을 설명하는 한 줄 (pivit-work PW-4390). 안 넘기면 지금과 같다. */}
      {kpiNote && <p className="manager-kpi-note" data-testid="manager-kpi-note">{kpiNote}</p>}

      {/* 팀 레벨 빈 상태 — KPI 그리드 바로 아래, 섹션들보다 위.
          0명의 사유는 화면에서 한 번만 말한다. */}
      {teamEmpty && (
        <section className="manager-section manager-team-empty-section">
          <ManagerTeamEmpty teamEmpty={teamEmpty} baseUrl={baseUrl} />
        </section>
      )}

      <section className="manager-section">
        <SectionHeading
          title={actionQueue.title}
          count={actionQueue.count}
          countColor={actionQueue.countColor}
          subtitle={actionQueue.subtitle}
        />
        {/* 섹션 레벨 빈 상태 — 「팀원은 있는데 이 분류가 비었다」.
            팀원 자체가 0명이면 소비자가 `emptyText` 를 넘기지 않는다(위 `teamEmpty` 참조).
            헤딩·카운트 0 은 어느 경우든 그대로 둔다 — 숨기면 고장난 것처럼 보인다. */}
        {actionQueue.members.length === 0 && actionQueue.emptyText ? (
          <p className="manager-section-empty">{actionQueue.emptyText}</p>
        ) : (
        <div className="manager-member-grid">
          {/* 카드 수천 장을 한 번에 그리지 않는다 — 다 그린 모습은 같다 (2026-09-23 성능 점검). */}
          <ProgressiveItems
            items={actionQueue.members}
            render={(m) => (
              <MemberCard
                key={m.id}
                {...m}
                icons={icons}
                baseUrl={baseUrl}
                labels={labels?.memberCard}
                onCardClick={() => openProfile(m)}
                onOneOnOneClick={() => onMemberOneOnOne?.(m)}
                onMessageClick={() => onMemberMessage?.(m)}
              />
            )}
          />
        </div>
        )}
      </section>

      <section className="manager-section">
        <SectionHeading
          title={teamStatus.title}
          count={teamStatus.count}
          countColor={teamStatus.countColor}
          subtitle={teamStatus.subtitle}
        />
        {teamStatus.members.length === 0 && teamStatus.emptyText ? (
          <p className="manager-section-empty">{teamStatus.emptyText}</p>
        ) : (
        <div className="manager-member-grid">
          {/* 카드 수천 장을 한 번에 그리지 않는다 — 다 그린 모습은 같다 (2026-09-23 성능 점검). */}
          <ProgressiveItems
            items={teamStatus.members}
            render={(m) => (
              <MemberCard
                key={m.id}
                {...m}
                icons={icons}
                baseUrl={baseUrl}
                labels={labels?.memberCard}
                onCardClick={() => openProfile(m)}
                onOneOnOneClick={() => onMemberOneOnOne?.(m)}
                onMessageClick={() => onMemberMessage?.(m)}
              />
            )}
          />
        </div>
        )}
      </section>

      {typeof workFlowSlot === 'function'
        ? workFlowSlot({
            openMember: (id) => {
              const m = [...(actionQueue?.members ?? []), ...(teamStatus?.members ?? [])].find((x) => x.id === id);
              if (m) openProfile(m);
            },
          })
        : workFlowSlot}

      </>
      )}

      {/*
        모달 헤더의 [1on1]·[메시지] 는 카드의 같은 버튼과 같은 핸들러로 간다.
        누르면 모달을 먼저 닫는다 — 두 동선 모두 이 화면을 떠나거나(1on1) 다른 모달을
        띄우므로(메시지), 프로필 모달을 남겨두면 모달이 겹친다.
      */}
      <ProfileModal
        onHrProfileRetry={onHrProfileRetry}
        onOneOnOneRetry={onOneOnOneRetry}
        onSnippetsMore={onSnippetsMore}
        onTabChange={onProfileTabChange}
        onActionItemsMore={onActionItemsMore}
        onAiBriefingGenerate={onAiBriefingGenerate}
        onAiBriefingReload={onAiBriefingReload}
        aiBriefingNotice={aiBriefingNotice}
        labels={labels?.profile}
        member={openMember}
        onClose={closeProfile}
        baseUrl={baseUrl}
        icons={icons}
        onOneOnOneClick={() => { const m = openMember; closeProfile(); onMemberOneOnOne?.(m); }}
        onMessageClick={() => { const m = openMember; closeProfile(); onMemberMessage?.(m); }}
        onHrRowAction={(m, key) => onMemberHrRowAction?.(m, key)}
      />
    </main>
  );
}
