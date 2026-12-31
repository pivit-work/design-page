import { useMemo, useState } from 'react';
import Card from './Card.jsx';
import SectionLabel from './SectionLabel.jsx';
import LinkButton from './LinkButton.jsx';
import AdminStatTile from './AdminStatTile.jsx';
import AdminTeamRow from './AdminTeamRow.jsx';
import { pinnedName } from './teamNameColumn.js';
import RosterTable from '../shared/RosterTable.jsx';
import { ChevronRightGlyph, CloseGlyph, CrownGlyph } from '../shared/lineIcons.jsx';
import AdminEvalCard from './AdminEvalCard.jsx';
import AdminIntegrationRow from './AdminIntegrationRow.jsx';
import AdminActivityLogRow from './AdminActivityLogRow.jsx';
import Pagination from '../shared/Pagination.jsx';
import Button from '../shared/Button.jsx';

/**
 * AdminDashboardCanvas — 어드민 개요 대시보드 Pure 컴포넌트.
 * pivit-specs 의 admin-dashboard-view.jsx 시안을 design-page 정본으로 포팅.
 *
 * 모든 데이터·라벨은 props 로 받는다 (page wrapper 가 fetch·매핑·i18n 소유).
 * 스타일은 design-page 토큰을 쓴 src/admin.css 클래스로 작성됨.
 * 호스트 앱은 `@pivit-work/design-page/styles/admin.css` 를 import 해야 한다.
 *
 * 톤 레퍼런스:
 *  - 요약 카드 → manager StatTile
 *  - 헬스 점수 → ReportWeeklyRow (check-heart 아이콘 + good/warning/error 색)
 *  - 배지 (레드플래그/활성/비활성) → 1on1 severity 배지
 *  - 상시 평가 그래프 → 1on1 KPI 그래프 (블루)
 */

const DEFAULT_LABELS = {
  /* 팀원 현황 표 페이지 — 구성원 설정 목록과 같은 모양·문구 (2026-09-23 성능 점검:
     3,000명 조직에서 2,952줄을 한꺼번에 그려 화면이 1.5초씩 굳었다). */
  teamPagination: { of: '/', prev: '이전', next: '다음' },
  countSuffix: '명',
  pageTitle: '개요',
  pageSubtitle: '',
  inviteButton: '+ 팀원 초대',
  teamSectionTitle: '팀원 현황',
  manageEmployees: '직원 관리',
  tableHeaders: {
    name: '이름', dept: '부서', snippet: '오늘 스니핏',
    health: '헬스체크', redFlag: '레드플래그', status: '상태',
  },
  submitted: '제출',
  notSubmitted: '미제출',
  leaveSnippet: '휴가',
  invitePending: '초대 대기 중',
  activeStatus: '활성',
  inactiveStatus: '비활성',
  // 경고 표시는 AdminTeamRow 가 인라인 SVG 로 그린다 — 라벨에 ⚠ 를 섞지 않는다(PW-298).
  detected: '감지',
  emptyTeam: '팀원이 없습니다',
  evalSectionTitle: '상시 평가',
  evalCardHeading: '상시 평가',
  manageEval: '평가 관리',
  inProgressBadge: '진행 중 0건',
  selfReviewDone: '셀프 리뷰 완료',
  managerReviewDone: '매니저 평가 완료',
  sendReminder: '미완료 평가 리마인더 발송',
  emptyEval: '진행 중인 평가가 없습니다',
  integrationsSectionTitle: '외부 연동',
  manageIntegrations: '연동 설정',
  connected: '연결됨',
  connectAction: '연결',
  integrationError: '오류',
  integrationsLoadFailed: '외부 연동을 불러오지 못했어요',
  integrationsRetry: '다시 시도',
  activitySectionTitle: '오늘 활동 로그',
  activityCount: '0건',
  emptyActivity: '오늘 활동 기록이 없습니다',
  logTypes: { snippet: '스니핏', alert: '알림', oneonone: '1on1', meeting: '회의록', eval: '평가' },
  ceoBannerTitle: '대표(CEO)가 지정되지 않았습니다',
  ceoBannerBody: '조직도 최상위가 비어 있어 회사 노드로 표시됩니다',
  ceoBannerCta: '지정하기',
  ceoBannerDismiss: '닫기',
};

function mergeLabels(provided) {
  if (!provided) return DEFAULT_LABELS;
  return {
    ...DEFAULT_LABELS,
    ...provided,
    tableHeaders: { ...DEFAULT_LABELS.tableHeaders, ...(provided.tableHeaders || {}) },
    logTypes: { ...DEFAULT_LABELS.logTypes, ...(provided.logTypes || {}) },
    teamPagination: { ...DEFAULT_LABELS.teamPagination, ...(provided.teamPagination || {}) },
  };
}

export default function AdminDashboardCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430). 안 주면 지금과 같다. */
  titleHelp,
  /** 제목 아래 안내 한 줄(대표 보기 · pivit-work PW-3583) */
  titleNotice = null,
  dateLabel = '',
  stats = [],              // [{ label, value, sub }]
  teamRows = [],
  evalCard = null,
  /* pivit-work PW-4374 — 리마인더를 보내지 않은 까닭 한 줄(평가 카드 버튼 바로 아래). 안 주면 지금 모양 그대로. */
  evalNotice = null,
  integrations = [],
  activityLog = [],
  /* pivit-work PW-3801 — 활동 기록을 못 불러왔을 때 칸 맨 위에 그릴 호스트 안내(«불러오지 못했습니다.» + [다시 시도]).
     주면 칸 맨 위에 이것만 그리고 목록·빈 문구는 그리지 않는다(실패 때만 줄 것) — 실패를 «기록 없음»으로 보이지 않게
     (arch-nav-routing-policy §3-4 (3)). 없으면 지금 모양 그대로. */
  activityNotice = null,
  /* pivit-work PW-4014 — 연동 목록을 못 불러왔을 때 참. 카드 제목 · [연동 설정]은 그대로 두고 본문은 서비스 줄 대신
     «외부 연동을 불러오지 못했어요» + [다시 시도] 한 줄(시작 점검 카드의 «불러오지 못했어요» 줄과 같은 모양) —
     실제로 연결된 회사가 «연결 안 됨»으로 읽히지 않게(admin-spec §2.4 «불러오기 · 실패»). 안 주면 지금 모양 그대로. */
  integrationsFailed = false,
  onRetryIntegrations,
  labels: providedLabels,
  baseUrl = '',
  onInvite,
  onManageEmployees,
  onManageEval,
  onSendReminder,
  onManageIntegrations,
  onConnectIntegration,
  onStatClick,   // (id) => void — 클릭 가능한 stat 타일(팀원 현황 필터 토글)
  renderAvatar,
  // 대표(CEO) 미지정 안내 — 차단이 아니라 경고(amber)다. 미지정(0명)은 정상 상태이며
  // 모든 기능이 동작한다(arch-core-data-model.md §1-3-c R2).
  // 배너는 showCeoBanner 가 true 이고 onAssignCeo 가 있을 때만(=어드민) 뜬다.
  showCeoBanner = false,
  /* pivit-work PW-3286 «접근 권한» — 어드민이 아닌 사람이 역할로 이 화면을 열 때 그 사람이 못 쓰는 자리를 거둔다.
     셋 다 기본은 참(지금 모양 그대로). canInvite=false 면 [구성원 초대] 없음, canManageIntegrations=false 면
     [연동 설정 →]·[연결] 없음, showIntegrations=false 면 연동 카드 통째로 없음,
     canOpenEmployees=false 면 팀원 현황의 [구성원 관리 →] 없음. */
  canInvite = true,
  canOpenEmployees = true,
  canManageIntegrations = true,
  showIntegrations = true,
  onAssignCeo,
  onDismissCeoBanner,
  /* 팀원 현황 표 한 쪽의 줄 수. 구성원 설정 목록과 같은 20줄이 기본이다. */
  teamPageSize = 20,
  /* 서버가 한 쪽씩 줄 때 { page, total, onPageChange } — teamRows 는 그 쪽의 줄만 받아 받은 순서로 그린다.
     안 주면 지금처럼 teamRows 전체를 여기서 나눈다. */
  teamPaging = null,
  /* pivit-work PW-3471 «시작 점검» — 머리 바로 아래 · 요약 카드 위 자리(admin-spec §2.7). 보통 AdminStartChecklist.
     안 주면 지금 모양 그대로(어드민이 아니거나 숨긴 사람). */
  startChecklist = null,
}) {
  const labels = mergeLabels(providedLabels);
  const headerKeys = ['name', 'dept', 'snippet', 'health', 'redFlag', 'status'];

  // 재직 중인 사람 먼저, 그 뒤 나머지 — 예전 두 묶음과 같은 순서를 한 줄로 이어 페이지로 나눈다.
  const orderedRows = useMemo(
    () => [...teamRows.filter((r) => r.active), ...teamRows.filter((r) => !r.active)],
    [teamRows],
  );
  // 요약 카드로 표를 거르면(목록이 바뀌면) 첫 쪽으로 돌아간다 — 남은 쪽 번호가 빈 쪽을 가리키지 않게.
  // 쪽 번호를 «어느 목록의 쪽인가»와 함께 들고, 목록이 바뀌었으면 1쪽으로 읽는다.
  const [pageState, setPageState] = useState({ rows: teamRows, page: 1 });
  const teamPage = pageState.rows === teamRows ? pageState.page : 1;
  const setTeamPage = (update) =>
    setPageState({ rows: teamRows, page: typeof update === 'function' ? update(teamPage) : update });
  const teamTotal = teamPaging ? teamPaging.total : orderedRows.length;
  const teamTotalPages = Math.max(1, Math.ceil(teamTotal / teamPageSize));
  const safeTeamPage = Math.min(teamPaging ? teamPaging.page : teamPage, teamTotalPages);
  const pageRows = teamPaging
    ? teamRows
    : orderedRows.slice((safeTeamPage - 1) * teamPageSize, safeTeamPage * teamPageSize);

  return (
    <div className="admin-canvas">
      <header className="admin-header">
        <div className="admin-header-titles">
          <h1 className="admin-page-title">{labels.pageTitle}{titleHelp}</h1>
          {labels.pageSubtitle && <p className="admin-page-subtitle">{labels.pageSubtitle}</p>}
          {titleNotice}
        </div>
        <div className="admin-header-actions">
          {dateLabel && <span className="admin-header-date">{dateLabel}</span>}
          {canInvite && (
            <Button variant="primary" className="admin-invite-button" onClick={onInvite}>
              {labels.inviteButton}
            </Button>
          )}
        </div>
      </header>

      {startChecklist}

      {showCeoBanner && onAssignCeo && (
        <div className="admin-ceo-banner" role="status" data-testid="admin-ceo-banner">
          <CrownGlyph size={18} focusable="false" />
          <div className="admin-ceo-banner-text">
            <strong>{labels.ceoBannerTitle}</strong>
            <span>{labels.ceoBannerBody}</span>
          </div>
          <button type="button" className="admin-ceo-banner-cta" onClick={onAssignCeo}>
            {labels.ceoBannerCta}
            {/* [지정하기 →] (admin-spec §2.2) — 화살표는 글자가 아니라 아이콘이다(번역문에 기호를 두지 않는다). */}
            <ChevronRightGlyph size={14} focusable="false" />
          </button>
          {onDismissCeoBanner && (
            <button type="button" className="admin-ceo-banner-dismiss" onClick={onDismissCeoBanner} aria-label={labels.ceoBannerDismiss}>
              <CloseGlyph size={14} focusable="false" />
            </button>
          )}
        </div>
      )}

      <div className="admin-stats-grid">
        {stats.map((s) => (
          <AdminStatTile
            key={s.label}
            label={s.label}
            value={s.value}
            sub={s.sub}
            sub2={s.sub2}
            sub2Hint={s.sub2Hint}
            active={!!s.active}
            onClick={onStatClick && s.filterKey ? () => onStatClick(s.filterKey) : undefined}
          />
        ))}
      </div>

      <div className="admin-main-grid">
        <Card>
          <div className="admin-section-header">
            <SectionLabel>{labels.teamSectionTitle}</SectionLabel>
            {canOpenEmployees && (
              <LinkButton onClick={onManageEmployees}>{labels.manageEmployees}</LinkButton>
            )}
          </div>
          <RosterTable>
            <RosterTable.Head>
              {headerKeys.map((k, i) => <RosterTable.HeadCell key={k} {...(i === 0 ? pinnedName() : {})}>{labels.tableHeaders[k]}</RosterTable.HeadCell>)}
            </RosterTable.Head>
            <RosterTable.Body>
              {pageRows.map((row) => (
                <AdminTeamRow
                  key={row.id}
                  row={row}
                  labels={labels}
                  baseUrl={baseUrl}
                  renderAvatar={renderAvatar}
                />
              ))}
              {teamRows.length === 0 && (
                <RosterTable.Empty colSpan={headerKeys.length}>{labels.emptyTeam}</RosterTable.Empty>
              )}
            </RosterTable.Body>
          </RosterTable>
          {teamTotal > teamPageSize && (
            <Pagination
              data-testid="admin-team-pagination"
              page={safeTeamPage}
              totalPages={teamTotalPages}
              pageSize={teamPageSize}
              total={teamTotal}
              onPageChange={teamPaging ? teamPaging.onPageChange : setTeamPage}
              labels={labels.teamPagination}
              countSuffix={labels.countSuffix}
            />
          )}
        </Card>

        <div className="admin-side-col">
          <AdminEvalCard
            evalCard={evalCard}
            labels={{
              sectionTitle: labels.evalSectionTitle,
              cardHeading: labels.evalCardHeading,
              manageEval: labels.manageEval,
              inProgressBadge: labels.inProgressBadge,
              selfReviewDone: labels.selfReviewDone,
              managerReviewDone: labels.managerReviewDone,
              sendReminder: labels.sendReminder,
              emptyEval: labels.emptyEval,
            }}
            onManageEval={onManageEval}
            onSendReminder={onSendReminder}
            notice={evalNotice}
          />

          {showIntegrations && (
          <Card>
            <div className="admin-section-header">
              <SectionLabel>{labels.integrationsSectionTitle}</SectionLabel>
              {canManageIntegrations && (
                <LinkButton onClick={onManageIntegrations}>{labels.manageIntegrations}</LinkButton>
              )}
            </div>
            {integrationsFailed ? (
              <div className="admin-start-check-failed" role="status" data-testid="admin-integrations-failed">
                <span>{labels.integrationsLoadFailed}</span>
                <LinkButton onClick={onRetryIntegrations} data-testid="admin-integrations-retry">{labels.integrationsRetry}</LinkButton>
              </div>
            ) : (
            <div className="admin-integration-list">
              {integrations.map((intg) => (
                <AdminIntegrationRow
                  key={intg.name}
                  integration={intg}
                  labels={{ connected: labels.connected, connectAction: labels.connectAction, error: labels.integrationError }}
                  baseUrl={baseUrl}
                  onConnect={onConnectIntegration}
                  readOnly={!canManageIntegrations}
                />
              ))}
            </div>
            )}
          </Card>
          )}
        </div>
      </div>

      <Card>
        <div className="admin-section-header">
          <SectionLabel>{labels.activitySectionTitle}</SectionLabel>
          <span className="admin-activity-count">{labels.activityCount}</span>
        </div>
        {activityNotice}
        {activityNotice ? null : activityLog.length === 0 ? (
          <div className="admin-activity-empty">{labels.emptyActivity}</div>
        ) : (
          <div className="admin-activity-list">
            {activityLog.map((log, i) => (
              <AdminActivityLogRow
                key={log.id ?? `${log.time}-${log.actor}-${i}`}
                log={log}
                logTypes={labels.logTypes}
              />
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
