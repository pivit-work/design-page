import { useState, useMemo, useRef, useCallback, useEffect } from 'react';
import Toast from '../shared/Toast.jsx';
import { isNotifiedFailure } from '../shared/notifiedFailure.js';
import Button from '../shared/Button.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import { DownloadIcon, AlertIcon, CheckCircleIcon, RefreshIcon } from './evalIcons';
import EvalShellHeadTools from './EvalShellHeadTools.jsx';
import Avatar from '../shared/Avatar.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import EvalFeedbackHrListModal from './EvalFeedbackHrListModal.jsx';
import EvalPageEmpty from './EvalPageEmpty.jsx';

/**
 * EvalFeedbackHrCanvas — 피드백 관리 (HR 대시보드, v2 재설계).
 *
 * KPI(커버리지·평균주기·리액션율) + 팀별 커버리지 + 피드백 필요 멤버 +
 * 매니저별 활동 점수(커버리지50+주기30+SBI20) + NudgeModal + [CSV 내보내기] 버튼.
 * 시안 feedback-hr-view.jsx.
 *
 * 네 섹션(KPI·팀 커버리지·피드백 필요 멤버·매니저 활동)은 앱이 따로 불러온다 (PW-1456 · 정책 §5·§6).
 * `sectionStatus` 로 섹션마다 «불러오는 중»·«실패»를 받아, 그 섹션 자리에만 자리 표시나 실패 안내 +
 * [다시 시도](`onRetrySection`)를 그린다. 상태를 안 주면 받은 값을 그대로 그린다.
 *
 * CSV 파일은 여기서 만들지 않는다 (PW-1028). 버튼은 `onExport` 로 앱에 알리기만 하고, 파일은
 * 앱이 다른 내려받기 파일과 같은 공용 처리로 만든다 — 엑셀 수식 막기 같은 규칙이 화면 원본에
 * 한 벌 더 있으면 한쪽만 고쳐질 때 파일이 조용히 갈린다(PW-970 이 그렇게 새어 나갔다).
 */

// 디자인시스템 토큰화(전면). navy(HR 강조)→system accent(brand)로 수렴(3화면 통일).
const C = {
  bg: 'var(--bg-primary)',
  surface: 'var(--bg-quaternary)',
  border: 'var(--border-secondary)',
  borderL: 'var(--border-tertiary)',
  text: 'var(--text-primary)',
  sub: 'var(--text-secondary)',
  muted: 'var(--text-tertiary)',
  navy: 'var(--utility-brand-700)',
  accent: 'var(--utility-brand-600)',
  accentBg: 'var(--utility-brand-50)',
  accentBd: 'var(--utility-brand-200)',
  green: 'var(--utility-success-600)',
  greenBg: 'var(--utility-success-50)',
  greenBd: 'var(--utility-success-200)',
  amber: 'var(--utility-warning-700)',
  amberBg: 'var(--utility-warning-50)',
  amberBd: 'var(--utility-warning-200)',
  red: 'var(--utility-error-600)',
  redBg: 'var(--utility-error-50)',
  redBd: 'var(--utility-error-200)',
};
const FONT = 'var(--font-family-body)';

const DEFAULT_LABELS = {
  title: '피드백 관리',
  subtitle: '조직 전체 · {asOf} 기준',
  subtitleNoDate: '조직 전체',
  // 커버리지를 셀 대상이 없을 때 머리 옆 글 (시안 no-data)
  coverageNone: '커버리지 집계 없음',
  exportCsv: 'CSV 내보내기',
  kpiTotal: '전체 멤버',
  kpiCoverage: '커버리지',
  kpiInterval: '평균 주기',
  kpiReaction: '답변 완료율',
  // 값이 없는(집계 대상 0) 지표 자리 (시안 feedback-admin.html?state=no-data · reply-rate-none)
  emptyValue: '—',
  unitPeople: '명',
  unitDays: '일',
  teamCoverageTitle: '팀별 피드백 커버리지 (30일 기준)',
  teamCovered: '커버',
  teamAvg: '평균',
  // [2026-12-09 시안] 팀 줄 가운데 «28/34명 · 평균 18일»
  teamCoveredLine: '{covered}/{total}명 · 평균 {avg}일',
  coverageTargetLegend: '기준 커버리지 {pct}%',
  atRiskTitle: '피드백 필요 멤버',
  atRiskNone: '사각지대 멤버가 없습니다',
  noData: '집계할 데이터가 없습니다',
  teamsEmpty: '집계할 팀 데이터가 없습니다',
  managersEmpty: '표시할 매니저 활동이 없습니다',
  sectionLoadFailed: '이 영역을 불러오지 못했습니다.',
  retry: '다시 시도',
  notWritten: '미작성',
  daysOver: '일 경과',
  managerName: '담당',
  nudgeManager: '매니저 알림',
  sent: '발송됨',
  noManager: '매니저 없음',
  noManagerTooltip: '담당 매니저 미지정 — HR이 직접 배정 필요',
  sentTooltip: '최근 발송됨 (24시간 후 재발송 가능)',
  managerActivityTitle: '매니저별 피드백 활동',
  managerActivitySub: '활동 점수 = 커버리지 × 50% + 주기 × 30% + 품질 × 20%',
  // 품질 축(SBI 판정)은 사람 확인 없는 AI 판정이라 평가·보상·인사 입력으로 쓰지 않는다 (screen-feedback-hr.policy §2.5 · D3 ⓑ).
  managerActivityUsageNotice: '피드백 활동을 독려하기 위한 지표입니다. 평가·보상·인사 결정에 쓰지 않습니다.',
  colCoverage: '커버리지',
  colInterval: '평균 주기',
  // [2026-12-09 시안] 표 머리 — 피드백 필요 멤버 · 매니저별 활동
  colMember: '멤버',
  colRoleDept: '직무 · 소속',
  colLastFeedback: '마지막 피드백',
  colManager: '담당 매니저',
  colManagerName: '매니저',
  colTeam: '팀',
  colIntervalShort: '평균',
  colScore: '활동 점수',
  colSbi: 'SBI 준수',
  encourage: '독려 알림',
  nudgeTitle: '알림 발송 방법 선택',
  nudgeTarget: '대상 매니저',
  nudgeMember: '대상 멤버',
  channelCollab: '협업툴 (Slack/Discord)',
  channelEmail: '업무 이메일',
  notIntegrated: '미연동',
  channelNone: '발송 가능한 채널이 없습니다',
  channelEmailOnly: '협업툴 미연동. 이메일로만 발송됩니다.',
  channelHint: '선택한 채널로 동시 발송됩니다. 24시간 내 동일 알림은 재발송할 수 없습니다.',
  // [2026-12-09 시안 feedback-admin--nudge.html] 창 제목 아래 «누구에게 무슨 알림» 한 줄
  nudgeHeadRequest: '{manager} 매니저에게 피드백 요청 알림',
  nudgeHeadEncourage: '{manager} 매니저에게 독려 알림',
  cancel: '취소',
  /* 창 오른쪽 위 닫기 X 의 이름 — [취소]와 같은 이름이면 화면 읽기 프로그램이 둘을 못 가른다(pivit-work PW-2744) */
  close: '닫기',
  send: '발송',
  toastSentRequest: '{manager} 매니저에게 {member} 님 피드백 요청 알림을 보냈습니다 ({channels})',
  toastSentEncourage: '{manager} 매니저에게 독려 알림을 보냈습니다 ({channels})',
  toastChannelCollab: '협업툴',
  toastChannelEmail: '이메일',
  toastPartial: '일부 채널 발송 실패',
  toastError: '발송에 실패했습니다',
  // [2026-12-09 사용자 지적 «피드백 필요 100명+ · 팀 50개+ 대비»] 패널은 급한 몇 줄만, 전체는 가운데 창(검색 · 정렬)
  viewAllPeople: '전체 {n}명 보기',
  viewAllTeams: '전체 {n}개 팀 보기',
  atRiskPreviewNote: '오래 못 받은 순 {shown}명만 보입니다 · 전체 {total}명',
  teamsPreviewNote: '커버리지 낮은 {shown}개 팀만 보입니다 · 전체 {total}개 팀',
  managersPreviewNote: '활동 점수 낮은 {shown}명만 보입니다 · 전체 {total}명',
  listCount: '전체 {total}{unit}',
  listCountFiltered: '전체 {total}{unit} 중 {shown}{unit}',
  unitTeams: '개 팀',
  searchMembers: '이름 · 직무 · 소속 · 매니저로 검색',
  searchTeams: '팀 이름으로 검색',
  searchManagers: '매니저 · 팀 이름으로 검색',
  sortAria: '정렬',
  sortUrgent: '오래된 순',
  sortName: '이름순',
  sortTeamName: '팀 이름순',
  sortLow: '낮은 순',
  sortHigh: '높은 순',
  sortRank: '순위순',
  sortScoreLow: '점수 낮은 순',
  listEmpty: '검색 결과가 없습니다',
  csvEmpty: '내보낼 데이터가 없습니다',
  exportFailed: '내보내기 실패',
};

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}
function mergeLabels(base, provided) {
  if (!provided) return base;
  const out = { ...base };
  for (const k of Object.keys(provided)) {
    if (isObj(provided[k])) out[k] = mergeLabels(base[k] || {}, provided[k]);
    else if (provided[k] !== undefined) out[k] = provided[k];
  }
  return out;
}
function fmtLabel(tpl, vars) {
  return String(tpl ?? '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : `{${k}}`));
}
/** PW-1047 ⑥ 팀 커버리지 막대에 긋는 기준선. 아래 초록 문턱과 같은 값이다. */
const COVERAGE_TARGET_PCT = 90;

/**
 * 패널에 바로 보이는 줄 수 — 이보다 많으면 급한 것부터 이만큼만 보이고 [전체 N명 보기] 창에서 다 본다
 * (2026-12-09 사용자 지적: 피드백 필요 100명+ · 팀 50개+ 조직). 앱이 `previewLimits` 로 바꿀 수 있다.
 */
const PREVIEW_LIMITS = { atRisk: 6, teams: 6, managers: 8 };
const byName = (a, b) => String(a ?? '').localeCompare(String(b ?? ''), 'ko');
/** 오래 못 받은 순 — 한 번도 못 받은(미작성) 사람이 맨 앞, 그다음 지난 날수가 큰 순. */
const urgencyOf = (m) => (m.lastFeedbackAt == null ? Number.MAX_SAFE_INTEGER : m.daysSince ?? 0);
const byUrgency = (a, b) => urgencyOf(b) - urgencyOf(a);

/** 알림 토스트가 떠 있는 시간 — 정책 §3.1 「2.5초 자동 소멸」. */
const TOAST_MS = 2500;

/** 사람 원 안 글자 — 시안 kit `.avatar--initial` 은 회색 원에 이름 한 글자다. */
function initialOf(name) {
  const chars = [...(name || '')];
  return chars.length >= 2 ? chars[1] : chars[0];
}
function PersonMini({ name, photo }) {
  return (
    <span className="evfb-person">
      <Avatar name={name} text={initialOf(name)} photo={photo} size={24} className="evfb-avatar" style={{ fontSize: 'var(--font-size-text-xs)' }} />
      <span className="evfb-person-text"><span className="evfb-person-name">{name}</span></span>
    </span>
  );
}
/** 값 → 색 글자 뜻. 문턱은 예전 막대·숫자 색 함수와 같다. */
const covTone = (pct) => (pct >= COVERAGE_TARGET_PCT ? 'is-success' : pct >= 70 ? 'is-warning' : 'is-danger');
const scoreTone = (s) => (s >= 80 ? 'is-success' : s >= 60 ? 'is-warning' : 'is-danger');

/** 한 영역 = 패널 하나(시안 kit .panel). 머리 제목 + 옆 글. */
function Panel({ title, meta, tools, children, ...rest }) {
  return (
    <section className="evfb-panel" {...rest}>
      <header className="evfb-panel-head">
        <h2 className="evfb-panel-title">{title}</h2>
        {meta}
        {tools && <div className="evfb-panel-tools">{tools}</div>}
      </header>
      {children}
    </section>
  );
}

/** 섹션을 불러오는 동안의 자리 표시 (정책 §5 「각 섹션 스켈레톤 카드」). */
function SectionLoading({ testId, rows = 3, title }) {
  return (
    <Panel title={title} data-testid={testId}>
      <div className="evfb-skel" style={{ paddingTop: 'var(--spacing-md)' }}><SkeletonList count={rows} height={36} /></div>
    </Panel>
  );
}

/** 섹션 하나만 실패했을 때 그 자리의 안내 + [다시 시도] (정책 §5·§6). */
function SectionError({ L, onRetry, testId, title }) {
  return (
    <Panel title={title} role="alert" data-testid={testId}>
      <div className="evfb-notice is-error" style={{ margin: '0 var(--spacing-2xl) var(--spacing-2xl)' }}>
        <AlertIcon size={20} />
        <span>{L.sectionLoadFailed}</span>
        <Button variant="secondary" size="sm" className="evfb-notice-action" onClick={onRetry} data-testid={`${testId}-retry`}>
          <RefreshIcon size={14} />
          {L.retry}
        </Button>
      </div>
    </Panel>
  );
}

/**
 * [2026-12-09 시안 feedback-admin.html] 맨 위 패널 — 머리 「피드백 관리 · 조직 전체 · 기준일 · 커버리지 N%」 아래
 * 회색 띠 하나에 지표 넷(전체 멤버 · 커버리지 · 평균 주기 · 답변 완료율). 지표마다 카드를 만들지 않는다.
 */
function KpiRow({ kpi, L, head }) {
  const noCoverage = kpi.coveragePct == null;
  const noReply = kpi.reactionRate == null;
  const items = [
    { label: L.kpiTotal, value: kpi.total, unit: L.unitPeople },
    // 집계 대상 0명이면 0% 가 아니라 공란(«—») (정책 §8-8 · PW-3479).
    { label: L.kpiCoverage, value: noCoverage ? null : kpi.coveragePct, unit: '%' },
    { label: L.kpiInterval, value: kpi.avgInterval, unit: L.unitDays },
    // 최근 30일 분모(퇴사자가 받은 것 제외)가 0건이면 서버가 null — 공란, 색 기준을 걸지 않는다(정책 §2.2 v2.8).
    { id: 'reply', label: L.kpiReaction, value: noReply ? null : kpi.reactionRate, unit: '%' },
  ];
  return (
    <section className="evfb-panel">
      {head}
      <div className="evfb-strip evfb-hr-kpi">
        {items.map((c) => (
          <div key={c.label} className="evfb-strip-item">
            <span className="evfb-strip-label">{c.label}</span>
            <strong className="evfb-strip-value" data-testid={c.id ? `fbhr-kpi-${c.id}-value` : undefined}>
              {c.value == null || c.value === '' ? L.emptyValue : `${c.value}${c.unit}`}
            </strong>
          </div>
        ))}
      </div>
    </section>
  );
}

function teamRow(t, L) {
  // 팀 이름 · «덮음/전체명 · 평균 N일» · 막대 · % — 막대 색은 % 색과 같은 문턱. 기준선(PW-1047 ⑥)은 막대 위 점선으로 남긴다.
  return (
    <div key={t.team} className="evfb-row evfb-cov-cols">
      <span className="evfb-ellipsis evfb-strong" title={t.team}>{t.team}</span>
      <span className="evfb-ellipsis evfb-person-role">{fmtLabel(L.teamCoveredLine, { covered: t.covered, total: t.total, avg: t.avgInterval })}</span>
      <span style={{ position: 'relative', display: 'block' }}>
        <span className="evfb-bar"><span className={covTone(t.ratePct)} style={{ width: `${Math.min(100, t.ratePct)}%` }} /></span>
        <span aria-hidden data-testid="fbhr-coverage-target" className="evfb-bar-target" style={{ left: `${COVERAGE_TARGET_PCT}%` }} />
      </span>
      <span className="is-num evfb-strong">{t.ratePct}%</span>
    </div>
  );
}

function TeamCoverage({ teams, L, limit, onViewAll }) {
  if (!teams || teams.length === 0) {
    return (
      <Panel title={L.teamCoverageTitle} data-testid="fbhr-teams-empty">
        <p className="evfb-panel-foot">{L.teamsEmpty}</p>
      </Panel>
    );
  }
  // 팀이 많으면(50개+) 커버리지 낮은 팀부터 limit 개만 — 손이 가야 할 팀이 먼저 보이게.
  const cut = teams.length > limit;
  const shown = cut ? [...teams].sort((a, b) => a.ratePct - b.ratePct).slice(0, limit) : teams;
  return (
    <Panel
      title={L.teamCoverageTitle}
      tools={cut ? (
        <Button variant="secondary" size="sm" onClick={onViewAll} data-testid="fbhr-teams-all">{fmtLabel(L.viewAllTeams, { n: teams.length })}</Button>
      ) : null}
    >
      <div className="evfb-rows">
        {shown.map((t) => teamRow(t, L))}
      </div>
      <p data-testid="fbhr-coverage-legend" className="evfb-panel-foot">
        {cut && <span data-testid="fbhr-teams-preview-note">{fmtLabel(L.teamsPreviewNote, { shown: shown.length, total: teams.length })} · </span>}
        {fmtLabel(L.coverageTargetLegend, { pct: COVERAGE_TARGET_PCT })}
      </p>
    </Panel>
  );
}

function AtRiskHead({ L }) {
  return (
    <div className="evfb-rows-head evfb-atrisk-cols">
      <span>{L.colMember}</span>
      <span>{L.colRoleDept}</span>
      <span>{L.colLastFeedback}</span>
      <span>{L.colManager}</span>
      <span />
    </div>
  );
}
function atRiskRow(m, { L, onNudge, isSent }) {
  const sent = isSent('request', null, m.id);
  return (
    <div key={m.id} className="evfb-row evfb-atrisk-cols">
      <PersonMini name={m.name} photo={m.avatar} />
      {/* 「역할 · 팀」 (정책 §2.4) — 역할(직무)이 없으면 팀만. */}
      <span className="evfb-ellipsis" data-testid={`fbhr-atrisk-sub-${m.id}`}>{[m.role, m.department].filter(Boolean).join(' · ')}</span>
      <span className={`evfb-status ${m.urgent ? 'is-danger' : 'is-warning'}`}>
        {m.lastFeedbackAt == null ? L.notWritten : `${m.daysSince}${L.daysOver}`}
      </span>
      <span className="evfb-ellipsis" title={m.managerName || undefined}>{m.managerName || '-'}</span>
      {/* 못 누르는 이유를 말풍선으로 (정책 §3.3·§8-1). 읽기만(pivit-work PW-3286)이면 onNudge 가 없어 그리지 않는다 */}
      {onNudge ? (
        <Tooltip content={!m.managerName ? L.noManagerTooltip : sent ? L.sentTooltip : null}>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            disabled={!m.managerName || sent}
            onClick={() => onNudge({ type: 'request', targetManagerId: m.managerId, targetManagerName: m.managerName, memberId: m.id, memberName: m.name })}
            data-testid={`fbhr-nudge-atrisk-${m.id}`}
          >
            {!m.managerName ? L.noManager : sent ? L.sent : L.nudgeManager}
          </Button>
        </Tooltip>
      ) : <span />}
    </div>
  );
}

function AtRiskMembers({ atRisk, L, onNudge, isSent, limit, onViewAll }) {
  // 100명이 넘어도 패널은 오래 못 받은 순 limit 명만 — 나머지는 [전체 N명 보기] 창에서.
  const cut = atRisk.length > limit;
  const shown = cut ? [...atRisk].sort(byUrgency).slice(0, limit) : atRisk;
  return (
    <Panel
      title={L.atRiskTitle}
      // 0명이어도 수를 보인다 (정책 §5 「섹션 인원 칩 0명」).
      meta={
        <span data-testid="fbhr-atrisk-count" className={`evfb-status ${atRisk.length ? 'is-danger' : 'is-success'}`} style={{ fontSize: 'var(--font-size-text-sm)' }}>
          {atRisk.length}{L.unitPeople}
        </span>
      }
      tools={cut ? (
        <Button variant="secondary" size="sm" onClick={onViewAll} data-testid="fbhr-atrisk-all">{fmtLabel(L.viewAllPeople, { n: atRisk.length })}</Button>
      ) : null}
    >
      {atRisk.length === 0 ? (
        // 기획 문구의 🎉 는 화면에 이모지를 쓰지 않는 규칙에 따라 같은 자리의 체크 아이콘으로 그린다.
        <p className="evfb-panel-foot" data-testid="fbhr-atrisk-none" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <span className="evfb-status is-success" style={{ display: 'inline-flex' }}><CheckCircleIcon size={14} /></span>
          {L.atRiskNone}
        </p>
      ) : (
        <>
          <div className="evfb-rows">
            <AtRiskHead L={L} />
            {shown.map((m) => atRiskRow(m, { L, onNudge, isSent }))}
          </div>
          {cut && (
            <p className="evfb-panel-foot" data-testid="fbhr-atrisk-preview-note">
              {fmtLabel(L.atRiskPreviewNote, { shown: shown.length, total: atRisk.length })}
            </p>
          )}
        </>
      )}
    </Panel>
  );
}

function ManagerHead({ L }) {
  return (
    <div className="evfb-rows-head evfb-mgr-cols">
      <span className="is-num" style={{ textAlign: 'center' }}>#</span>
      <span>{L.colManagerName}</span>
      <span>{L.colTeam}</span>
      <span className="is-num">{L.colCoverage}</span>
      <span className="is-num">{L.colIntervalShort}</span>
      <span className="is-num">{L.colSbi}</span>
      <span className="is-num">{L.colScore}</span>
      <span />
    </div>
  );
}
/** 한 줄 — `rank` 는 받은 목록(순위) 안의 자리라, 점수 낮은 순으로 줄 세워도 순위 숫자는 그대로다. */
function managerRow({ r, rank }, { L, onNudge, isSent }) {
  const sent = isSent('encourage', r.id, null);
  return (
    <div key={r.id} className="evfb-row evfb-mgr-cols">
      <span className="is-num" style={{ textAlign: 'center' }}>{rank}</span>
      <PersonMini name={r.name} photo={r.avatar} />
      <span className="evfb-ellipsis">{r.team}</span>
      <span className="is-num">{r.coveragePct}%</span>
      <span className="is-num">{r.avgInterval == null ? '' : `${r.avgInterval}${L.unitDays}`}</span>
      <span className="is-num">{r.sbiPct == null ? '' : `${r.sbiPct}%`}</span>
      <span className={`is-num evfb-status ${scoreTone(r.activityScore)}`}>{r.activityScore}</span>
      {onNudge && r.activityScore < 70 ? (
        <span className="is-end">
          <Tooltip content={sent ? L.sentTooltip : null}>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              disabled={sent}
              onClick={() => onNudge({ type: 'encourage', targetManagerId: r.id, targetManagerName: r.name, memberId: null, memberName: null })}
              data-testid={`fbhr-nudge-encourage-${r.id}`}
            >
              {sent ? L.sent : L.encourage}
            </Button>
          </Tooltip>
        </span>
      ) : <span />}
    </div>
  );
}
const rankedOf = (rows) => rows.map((r, i) => ({ r, rank: i + 1 }));
const byScoreLow = (a, b) => a.r.activityScore - b.r.activityScore || a.rank - b.rank;

function ManagerActivity({ rows, L, onNudge, isSent, notice, limit, onViewAll }) {
  if (!rows || rows.length === 0) {
    return (
      <Panel title={L.managerActivityTitle} data-testid="fbhr-managers-empty">
        <p className="evfb-panel-foot">{L.managersEmpty}</p>
      </Panel>
    );
  }
  // 매니저가 많으면(50명+) 활동 점수 낮은 — 독려가 필요한 — limit 명만. 순위 숫자는 전체 안의 자리 그대로.
  const ranked = rankedOf(rows);
  const cut = rows.length > limit;
  const shown = cut ? [...ranked].sort(byScoreLow).slice(0, limit) : ranked;
  return (
    <Panel
      title={L.managerActivityTitle}
      meta={<span className="evfb-panel-meta">{L.managerActivitySub}</span>}
      tools={cut ? (
        <Button variant="secondary" size="sm" onClick={onViewAll} data-testid="fbhr-managers-all">{fmtLabel(L.viewAllPeople, { n: rows.length })}</Button>
      ) : null}
    >
      {/* PW-1848 — 체험 AI 소진이면 SBI 판정을 안 해 준수율이 멈춘다. 그 까닭을 누르지 않아도 표 위에 띄운다(feedback-hr.policy §2.5) */}
      {notice && <div style={{ margin: '0 var(--spacing-2xl) var(--spacing-md)' }}>{notice}</div>}
      <div className="evfb-rows">
        <ManagerHead L={L} />
        {shown.map((x) => managerRow(x, { L, onNudge, isSent }))}
      </div>
      {/* 품질 축(SBI 판정)은 사람 확인 없는 AI 판정이라 평가·보상·인사 입력으로 쓰지 않는다 (screen-feedback-hr.policy §2.5 · D3 ⓑ). */}
      <p data-testid="fbhr-activity-usage-notice" className="evfb-panel-foot">
        {cut && <span data-testid="fbhr-managers-preview-note">{fmtLabel(L.managersPreviewNote, { shown: shown.length, total: rows.length })} · </span>}
        {L.managerActivityUsageNotice}
      </p>
    </Panel>
  );
}
function NudgeModal({ target, channels, L, onConfirm, onClose }) {
  const collabAvail = !!channels?.collab;
  const emailAvail = !!channels?.email;
  const [collab, setCollab] = useState(collabAvail);
  const [email, setEmail] = useState(emailAvail);
  const [busy, setBusy] = useState(false);

  const selected = [collab && collabAvail && 'collab', email && emailAvail && 'email'].filter(Boolean);
  const canSend = selected.length > 0 && !busy;

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm(selected);
    } finally {
      setBusy(false);
    }
  };

  return (
    <ModalShell
      title={L.nudgeTitle}
      description={
        <>
          <span style={{ display: 'block', color: 'var(--text-secondary)' }}>
            {fmtLabel(target.type === 'request' ? L.nudgeHeadRequest : L.nudgeHeadEncourage, { manager: target.targetManagerName })}
          </span>
          {target.memberName && <span style={{ display: 'block' }}>{L.nudgeMember}: {target.memberName}</span>}
        </>
      }
      titleId="fbhr-nudge-title"
      submitLabel={L.send}
      cancelLabel={L.cancel}
      closeLabel={L.close}
      canSubmit={canSend}
      busy={busy}
      onClose={onClose}
      onSubmit={confirm}
      zIndex={1000}
      className="evc-shell"
      testId="fbhr-nudge-modal"
    >
      <div>
        <div style={{ padding: '8px 0', opacity: collabAvail ? 1 : 0.5 }}>
          <Checkbox checked={collab && collabAvail} disabled={!collabAvail} onChange={(e) => setCollab(e.target.checked)} data-testid="fbhr-ch-collab">
            {L.channelCollab}
            {!collabAvail && <span style={{ fontSize: 12, color: C.sub }}> ({L.notIntegrated})</span>}
          </Checkbox>
        </div>
        <div style={{ padding: '8px 0', opacity: emailAvail ? 1 : 0.5 }}>
          <Checkbox checked={email && emailAvail} disabled={!emailAvail} onChange={(e) => setEmail(e.target.checked)} data-testid="fbhr-ch-email">
            {L.channelEmail}
            {!emailAvail && <span style={{ fontSize: 12, color: C.sub }}> ({L.notIntegrated})</span>}
          </Checkbox>
        </div>
        <p style={{ fontSize: 12, margin: '8px 0 0', color: !collabAvail && !emailAvail ? C.red : !collabAvail ? C.amber : C.sub }}>
          {!collabAvail && <><AlertIcon size={13} /> </>}
          {!collabAvail && !emailAvail ? L.channelNone : !collabAvail ? L.channelEmailOnly : L.channelHint}
        </p>
      </div>
    </ModalShell>
  );
}

/** [전체 N명 보기] 창 — 세 목록이 같은 창(검색 · 정렬)을 쓰고, 줄은 패널과 같은 줄을 그린다. */
function FullListModal({ kind, L, atRisk, teams, managers, rowCtx, onClose }) {
  const count = (unit) => (shown, total) =>
    shown === total ? fmtLabel(L.listCount, { total, unit }) : fmtLabel(L.listCountFiltered, { total, shown, unit });
  const common = { closeLabel: L.close, onClose, emptyText: L.listEmpty, sortAriaLabel: L.sortAria };
  if (kind === 'teams') {
    return (
      <EvalFeedbackHrListModal
        {...common}
        testId="fbhr-list-teams"
        title={L.teamCoverageTitle}
        countText={count(L.unitTeams)}
        items={teams}
        searchText={(t) => t.team}
        searchPlaceholder={L.searchTeams}
        sortOptions={[
          { value: 'low', label: L.sortLow, compare: (a, b) => a.ratePct - b.ratePct },
          { value: 'high', label: L.sortHigh, compare: (a, b) => b.ratePct - a.ratePct },
          { value: 'name', label: L.sortTeamName, compare: (a, b) => byName(a.team, b.team) },
        ]}
        head={null}
        renderRow={(t) => teamRow(t, L)}
      />
    );
  }
  if (kind === 'managers') {
    return (
      <EvalFeedbackHrListModal
        {...common}
        testId="fbhr-list-managers"
        title={L.managerActivityTitle}
        countText={count(L.unitPeople)}
        items={rankedOf(managers)}
        searchText={(x) => `${x.r.name} ${x.r.team}`}
        searchPlaceholder={L.searchManagers}
        sortOptions={[
          { value: 'low', label: L.sortScoreLow, compare: byScoreLow },
          { value: 'rank', label: L.sortRank, compare: (a, b) => a.rank - b.rank },
          { value: 'name', label: L.sortName, compare: (a, b) => byName(a.r.name, b.r.name) },
        ]}
        head={<ManagerHead L={L} />}
        renderRow={(x) => managerRow(x, rowCtx)}
      />
    );
  }
  return (
    <EvalFeedbackHrListModal
      {...common}
      testId="fbhr-list-atrisk"
      title={L.atRiskTitle}
      countText={count(L.unitPeople)}
      items={atRisk}
      searchText={(m) => [m.name, m.role, m.department, m.managerName].filter(Boolean).join(' ')}
      searchPlaceholder={L.searchMembers}
      sortOptions={[
        { value: 'urgent', label: L.sortUrgent, compare: byUrgency },
        { value: 'name', label: L.sortName, compare: (a, b) => byName(a.name, b.name) },
        { value: 'team', label: L.sortTeamName, compare: (a, b) => byName(a.department, b.department) || byUrgency(a, b) },
      ]}
      head={<AtRiskHead L={L} />}
      renderRow={(m) => atRiskRow(m, rowCtx)}
    />
  );
}

/** 섹션 하나의 상태 — 상태를 안 준 섹션은 받은 값을 그대로 그린다. */
function sectionView(status, key) {
  const st = status?.[key];
  return st === 'loading' || st === 'error' ? st : 'ready';
}

export default function EvalFeedbackHrCanvas({
  dashboard = null,
  /** 섹션별 상태 `{ kpi, teams, atRisk, managerActivity }` — 값은 'loading' | 'error' | 'ready' (PW-1456). */
  sectionStatus,
  /** 실패한 섹션의 [다시 시도] — 섹션 키를 넘긴다. */
  onRetrySection,
  channels = { collab: false, email: true },
  labels: providedLabels,
  /**
   * 알림 발송. 돌려주는 값(있으면) `{ sent, reason?, channels?: [{ channel, ok }] }` 로 결과를 가른다 —
   * 이미 보냄(`reason: 'duplicate'`)·일부 채널 실패·전부 실패 (정책 §3.2·§3.3·§8-6).
   */
  onNudge,
  /**
   * [CSV 내보내기] — 파일은 앱이 만든다 (PW-1028). 실패하면 던진다 → 「내보내기 실패」.
   * 앱이 명단을 다시 받아 보니 비었으면 `'empty'` 를 돌려준다 → 「내보낼 데이터가 없습니다」.
   */
  onExport,
  /** 「매니저별 피드백 활동」 안내문 아래에 거는 안내(ReactNode) — 체험 AI 소진 때 앱이 결제 안내를 넣는다 (PW-1848). */
  managerActivityNotice = null,
  /**
   * pivit-work PW-3286 — 읽기만(«접근 권한» 보기). 참이면 [작성 요청] · [독려]와 보내기 창을 그리지 않는다.
   * [CSV 내보내기]는 남는다. 거짓(기본)이면 지금과 같다.
   */
  readOnly = false,
  /**
   * 처음부터 열어 둘 알림 발송 창 — `{ type, targetManagerId, targetManagerName, memberId, memberName }`.
   * 데모·시안(feedback-admin--nudge.html)이 창을 연 채로 보이려고 쓴다. 안 주면 닫혀 있다.
   */
  initialNudge = null,
  /**
   * 패널에 바로 보이는 줄 수 `{ atRisk, teams, managers }` — 넘는 만큼은 [전체 N명 보기] 가운데 창에서 본다.
   * 안 주면 6 · 6 · 8. 그보다 적으면 종전과 같이 전부 보인다.
   */
  previewLimits,
  /** 처음부터 열어 둘 전체 보기 창 — 'atRisk' | 'teams' | 'managers'. 데모가 창을 연 채로 보이려고 쓴다. */
  initialList = null,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const kpi = dashboard?.kpi ?? { total: 0, covered: 0, coveragePct: null, avgInterval: 0, reactionRate: null };
  const teams = dashboard?.teams ?? [];
  const atRisk = dashboard?.atRisk ?? [];
  const managerActivity = dashboard?.managerActivity ?? [];
  const view = {
    kpi: sectionView(sectionStatus, 'kpi'),
    teams: sectionView(sectionStatus, 'teams'),
    atRisk: sectionView(sectionStatus, 'atRisk'),
    managerActivity: sectionView(sectionStatus, 'managerActivity'),
  };
  const [nudgeTarget, setNudgeTarget] = useState(initialNudge);
  const [listOpen, setListOpen] = useState(initialList);
  const limits = { ...PREVIEW_LIMITS, ...previewLimits };
  const [sentKeys, setSentKeys] = useState(() => new Set());
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), TOAST_MS);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const keyOf = (type, mgrId, memberId) => `${type}:${mgrId || ''}:${memberId || ''}`;
  const isSent = (type, mgrId, memberId) => sentKeys.has(keyOf(type, mgrId, memberId));

  const handleNudgeConfirm = async (selected) => {
    if (!nudgeTarget) return;
    const target = nudgeTarget;
    const markSent = () =>
      setSentKeys((prev) => {
        const next = new Set(prev);
        next.add(keyOf(target.type, target.type === 'encourage' ? target.targetManagerId : null, target.memberId));
        return next;
      });
    try {
      const res = await onNudge?.({
        type: target.type,
        targetManagerId: target.targetManagerId,
        memberId: target.memberId,
        channels: selected,
      });
      if (res && res.sent === false) {
        // 오늘 이미 보낸 알림 — 버튼을 「발송됨」으로 두고 이유를 말한다(정책 §3.3).
        // 그 밖(채널 전부 실패 `all_channels_failed` 등)은 실패 토스트 + 버튼 그대로 열어 둔다.
        if (res.reason === 'duplicate') {
          markSent();
          showToast(L.sentTooltip, 'error');
        } else {
          showToast(L.toastError, 'error');
        }
        return;
      }
      const results = Array.isArray(res?.channels) ? res.channels : [];
      const failed = results.filter((c) => !c.ok).length;
      if (failed > 0 && failed === results.length) {
        // 전부 실패 — 보낸 것이 아니다. 버튼을 다시 열어 둔다(정책 §5 「버튼 재활성, 쿨다운 미적용」).
        showToast(L.toastError, 'error');
        return;
      }
      // 일부 실패면 실패한 채널은 서버가 나중에 다시 보낸다 — 같은 알림을 또 누르지 않게 「발송됨」.
      markSent();
      if (failed > 0) {
        showToast(L.toastPartial, 'error');
      } else {
        const chLabel = selected.map((c) => (c === 'collab' ? L.toastChannelCollab : L.toastChannelEmail)).join('·');
        const tpl = target.type === 'request' ? L.toastSentRequest : L.toastSentEncourage;
        showToast(fmtLabel(tpl, { manager: target.targetManagerName, member: target.memberName, channels: chLabel }));
      }
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 토스트를 겹쳐 띄우지 않는다(PW-2907).
      if (!isNotifiedFailure(e)) showToast(L.toastError, 'error');
    } finally {
      setNudgeTarget(null);
    }
  };

  const handleExport = async () => {
    if (view.atRisk === 'ready' && !atRisk.length) {
      showToast(L.csvEmpty, 'error');
      return;
    }
    try {
      const res = await onExport?.();
      if (res === 'empty') showToast(L.csvEmpty, 'error');
    } catch {
      showToast(L.exportFailed, 'error');
    }
  };

  const openNudge = (t) => setNudgeTarget(t);
  const retry = (key) => () => onRetrySection?.(key);
  const asOf = dashboard?.asOf;
  const showBadge = view.kpi === 'ready' && dashboard?.kpi != null;
  const noCoverage = kpi.coveragePct == null;

  return (
    <div className="evc-root evfb-root" style={{ fontFamily: FONT }}>
      {/* PW-983 — 공용 Toast 로 그린다(<body> 바로 아래). `.evc-root` 가 position: fixed 라 그 안에
          그리면 z-index 가 앱 위쪽 바를 넘지 못해 알림이 바 밑에 깔려 보이지 않았다(PW-978 과 같은 원인). */}
      <Toast
        message={toast?.msg}
        tone={toast?.type === 'success' ? 'success' : 'error'}
        data-testid="fbhr-toast"
      />
      {/* [2026-12-09 시안 feedback-admin.html] [CSV 내보내기]는 셸 머리 오른쪽 끝 — 화면 제목은 셸이 맡고,
          «피드백 관리 · 조직 전체 · 기준일 · 커버리지» 는 첫 패널 머리로 내렸다. */}
      <EvalShellHeadTools>
        <Button variant="secondary" onClick={handleExport} data-testid="fbhr-csv"><DownloadIcon size={18} />{L.exportCsv}</Button>
      </EvalShellHeadTools>
      {view.kpi === 'loading' ? <SectionLoading testId="fbhr-kpi-loading" rows={1} title={L.title} />
        : view.kpi === 'error' ? <SectionError L={L} onRetry={retry('kpi')} testId="fbhr-kpi-error" title={L.title} />
        : (
          <KpiRow
            kpi={kpi}
            L={L}
            head={
              <header className="evfb-panel-head">
                <h1 className="evfb-panel-title">{L.title}</h1>
                {/* 「조직 전체 · {기준일} 기준」 — 기준일은 서버 집계 기준일 (정책 §1·§2.1). */}
                <span className="evfb-panel-meta" data-testid="fbhr-subtitle">{asOf ? fmtLabel(L.subtitle, { asOf }) : L.subtitleNoDate}</span>
                {showBadge && (
                  <span data-testid="fbhr-coverage-badge" className={`evfb-status ${noCoverage ? '' : covTone(kpi.coveragePct)}`} style={{ fontSize: 'var(--font-size-text-xs)' }}>
                    {noCoverage ? L.coverageNone : `${L.kpiCoverage} ${kpi.coveragePct}%`}
                  </span>
                )}
              </header>
            }
          />
        )}
      {/* 집계 대상이 0명이면 아래 세 섹션 대신 빈 상태 하나(Figma 17982:83125 «평가 - 없음» · 2026-12-09) */}
      {view.kpi === 'ready' && kpi.total === 0 ? (
        <EvalPageEmpty fill data-testid="fbhr-no-data" title={L.noData} />
      ) : (<>
      {/* 두 열 — 피드백 필요 멤버(넓게) | 팀별 커버리지 (원본 .split · fa-two 3:2) */}
      <div className="evfb-hr-grid">
        {view.atRisk === 'loading' ? <SectionLoading testId="fbhr-atrisk-loading" title={L.atRiskTitle} />
          : view.atRisk === 'error' ? <SectionError L={L} onRetry={retry('atRisk')} testId="fbhr-atrisk-error" title={L.atRiskTitle} />
          : <AtRiskMembers atRisk={atRisk} L={L} onNudge={readOnly ? null : openNudge} isSent={isSent} limit={limits.atRisk} onViewAll={() => setListOpen('atRisk')} />}
        {view.teams === 'loading' ? <SectionLoading testId="fbhr-teams-loading" title={L.teamCoverageTitle} />
          : view.teams === 'error' ? <SectionError L={L} onRetry={retry('teams')} testId="fbhr-teams-error" title={L.teamCoverageTitle} />
          : <TeamCoverage teams={teams} L={L} limit={limits.teams} onViewAll={() => setListOpen('teams')} />}
      </div>
      {view.managerActivity === 'loading' ? <SectionLoading testId="fbhr-managers-loading" title={L.managerActivityTitle} />
        : view.managerActivity === 'error' ? <SectionError L={L} onRetry={retry('managerActivity')} testId="fbhr-managers-error" title={L.managerActivityTitle} />
        : <ManagerActivity rows={managerActivity} L={L} onNudge={readOnly ? null : openNudge} isSent={isSent} notice={managerActivityNotice} limit={limits.managers} onViewAll={() => setListOpen('managers')} />}
      </>)}
      {listOpen && (
        <FullListModal
          kind={listOpen}
          L={L}
          atRisk={atRisk}
          teams={teams}
          managers={managerActivity}
          rowCtx={{ L, onNudge: readOnly ? null : openNudge, isSent }}
          onClose={() => setListOpen(null)}
        />
      )}
      {!readOnly && nudgeTarget && (
        <NudgeModal target={nudgeTarget} channels={channels} L={L} onConfirm={handleNudgeConfirm} onClose={() => setNudgeTarget(null)} />
      )}
    </div>
  );
}
