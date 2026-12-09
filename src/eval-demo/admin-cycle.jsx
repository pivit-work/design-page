import { useState } from 'react';
import {
  EvalCycleHrCanvas,
  EvalCycleManageCanvas,
  EvalCycleMonitoringCanvas,
  EvalReminderDispatchLog,
  EvalStageRoster,
  EvalCycleReportSettings,
  EvalCycleWizard,
  EVAL_CYCLE_HR_DEFAULT_LABELS,
} from '../components';
import {
  CYCLES,
  MANAGE_CYCLE,
  PRESETS,
  ORG_UNITS,
  CANDIDATES,
  COMMITTEE_CANDIDATES,
  MONITOR_STAGES,
  MONITOR_STAGE_PERIODS,
  MONITOR_MEMBERS,
  MONITOR_MEMBER_PHASES,
  REPORT_SECTION_ORDER,
  REPORT_SECTIONS,
  REPORT_REQUIRED,
  REPORT_SECTION_LABELS,
  LIST_NOW,
  SCHEDULE_NOW,
  STALE_DRAFT,
  ADVANCE_PENDING,
} from './admin-cycle-data.js';
import { ADMIN_CYCLE_WIZARD_LABELS } from './admin-cycle-labels.js';

/** 관리 탭이 위자드에 바로 넘기는 문구 — 사이클 목록 캔버스 기본 문구 + 위자드 데모 문구. */
const MANAGE_WIZARD_LABELS = { ...EVAL_CYCLE_HR_DEFAULT_LABELS, ...ADMIN_CYCLE_WIZARD_LABELS };

/**
 * 평가 데모 — 묶음 D 화면 등록부(어드민: 사이클 목록 · 새 사이클 위자드 · 사이클 관리). 형식은 member.jsx 와 같다.
 * 원본: design-agent `screens/eval/{cycle-list,cycle-wizard-step1~6,cycle-manage-*}.html` · PLAN §3-D.
 */

const noop = () => {};
const resolved = () => Promise.resolve();
const WIZARD_STEPS = [1, 2, 3, 4, 5, 6].map((n) => `cycle-wizard-step${n}`);

/** 위자드 화면이 처음 채워 둘 값 — 원본 cycle-wizard-step1~6.html 예시(이름 · 대상 기간 · 셀프/동료/하향 · AI 추천). */
const WIZARD_SEED = {
  // 원본 예시는 «2026년 상반기 정기 평가»지만 목록에 같은 이름(c1)이 있어 위자드가 «같은 이름의 사이클이 이미 있습니다»로
  // 오픈을 막는다(PW-1845). 막힘 없는 모습을 보이려고 연도만 바꾼다.
  name: '2027년 상반기 정기 평가',
  startDate: '2026-01-01',
  endDate: '2026-06-30',
  reviewTypes: ['self', 'peer', 'leader'],
  peerAssignModes: ['ai_recommend'],
  peerFallback: 'manual',
  leaderRounds: 1,
  // 2단계 «템플릿 이름» 칸이 비면 빨간 칸으로 뜬다 — 원본 편집기는 이름이 채워진 모습이다.
  tplName: '2027 상반기 셀프 리뷰',
  // 5단계 — 원본은 위원회 3개(팀장급 · 디렉터급 · CTO 전체)이고 대상이 겹친다(«대상자 중복 3명» 알림).
  committees: [
    { name: '프론트엔드 팀장급 캘리브레이션', depts: ['Engineering/Frontend'], members: ['u9'] },
    { name: '프론트엔드 디렉터급 캘리브레이션', depts: ['Engineering/Frontend'], members: ['u10', 'u6'] },
    { name: 'CTO 전체 캘리브레이션', depts: ['Engineering', 'Engineering/Backend', 'Engineering/Frontend'], members: ['u9'] },
  ],
};

/** 관리 › 위원회 탭의 저장된 위원회 — 위자드 `committeeInitial` 모양(`id` · 위원은 `committee`). 5단계 시드와 같은 세 개. */
const MANAGE_COMMITTEES = WIZARD_SEED.committees.map((c, i) => ({
  id: `cs${i + 1}`,
  name: c.name,
  depts: c.depts,
  committee: c.members,
  scheduledAt: '2026-05-10',
}));

/** 사이클 목록 · 위자드가 함께 쓰는 값 — 위자드는 사이클 목록 캔버스가 «화면»으로 그린다(`wizardPage`). */
function hrProps(go, cycles = CYCLES) {
  return {
    cycles,
    labels: ADMIN_CYCLE_WIZARD_LABELS,
    // 위원회 카드의 대상도 대상자 명단에서 `hrDepartment` 로 고른다 — 같은 명단에 그 값을 실은 것을 쓴다.
    candidates: COMMITTEE_CANDIDATES,
    committeeCandidates: COMMITTEE_CANDIDATES,
    orgUnits: ORG_UNITS,
    cyclePresets: PRESETS,
    listLayout: 'board',
    onOpenWizard: () => go('cycle-wizard-step1'),
    onCreateCycle: resolved,
    onOpenCycle: resolved,
    onAdvanceCycle: resolved,
    onHoldCycle: resolved,
    onResumeCycle: resolved,
    onPatchSchedule: resolved,
    onDeleteDraft: resolved,
    onManageCycle: () => go('cycle-manage-monitor'),
    onViewResults: () => go('dashboard-summary'),
    onOpenCycleStage: () => go('cycle-manage-monitor'),
    onLoadCyclePreset: resolved,
    onSaveCyclePreset: resolved,
    onSaveDraft: () => Promise.resolve({ cycleId: 'draft-new', savedAt: new Date().toISOString() }),
    // 1단계 «AI 로 평가 초안 만들기» 버튼이 서게 한다(원본 cycle-wizard-step1.html). 데모는 아무것도 채우지 않는다.
    onAiSetupDraft: () => Promise.resolve({}),
  };
}

/** 진행 현황 탭 문구 — 원본 cycle-manage-monitor.html 판 제목·안내. */
const MONITOR_LABELS = {
  stagesTitle: '단계별 진행 현황',
  stagesClickHint: '단계를 클릭하면 상세를 확인할 수 있습니다',
};

/** 탭마다 머리 아래 한 줄 설명 — 원본 `cycle-manage-*.html` 의 `.cm-lede`. */
const MANAGE_LEDE = {
  monitor: '완료율·구성원 현황·리마인더·내보내기',
  sheet: '미도래 단계의 평가지만 수정할 수 있습니다 (정책 §5.10.3)',
  schedule: '단계 시작·종료일시. 겹침은 허용됩니다 (§4.5)',
  targets: '캘리브레이션 시작 전까지 추가·제외, 그 뒤에는 제외만 (§5.3.6)',
  committee: '캘리브레이션 시작 전까지 구성할 수 있습니다',
  report: '리포트 구성과 공개·발송 시점',
};

/** 사이클 관리 탭 공통 틀 — 원본 머리 «← 2026년 상반기 정기 평가 · 사이클 관리 · 진행 중 셀프 리뷰 … 대상 기간». */
function Manage({ tab, go, children }) {
  return (
    <EvalCycleManageCanvas
      headLayout="line"
      cycle={MANAGE_CYCLE}
      statusLabel="진행 중"
      statusTone="progress"
      phaseLabel="셀프 리뷰"
      periodLabel="2026.01.01 ~ 2026.06.30"
      lede={MANAGE_LEDE[tab]}
      onBack={() => go('cycle-list')}
      onRename={resolved}
    >
      {children}
    </EvalCycleManageCanvas>
  );
}

/** 관리 탭 ②~⑤ = 위자드 2~5단계를 한 단계만 연 것(EvalCycleWizard `singleStep`). */
function manageStep(step, tab) {
  return ({ go }) => (
    <Manage tab={tab} go={go}>
      <EvalCycleWizard
        labels={MANAGE_WIZARD_LABELS}
        cycle={MANAGE_CYCLE}
        singleStep={step}
        // 위자드 화면과 같은 본문 모양(평가지 두 열 등)을 따른다 — 원본 cycle-manage-*.html 은 위자드 단계 본문을 그대로 쓴다.
        presentation="page"
        candidates={COMMITTEE_CANDIDATES}
        committeeCandidates={COMMITTEE_CANDIDATES}
        orgUnits={ORG_UNITS}
        // 저장된 대상자 — 위자드는 `{ memberId }` 모양을 읽는다(EvalCycleWizard `participants`).
        participants={CANDIDATES.map((c) => ({ memberId: c.id }))}
        // 저장된 위원회 — 없으면 «미완성» 빈 카드 한 장이 뜬다. 원본 cycle-manage-committee.html 은 위원회 3개(5단계와 같음).
        committeeInitial={MANAGE_COMMITTEES}
        onSubmit={resolved}
        onCancel={noop}
        phaseTogglesLocked
        phaseOrderLocked
      />
    </Manage>
  );
}

/** 단계 상세 «리마인더 발송 기록» 데모 줄 — 원본 cycle-manage-monitor.html?state=phase-detail */
const MONITOR_DISPATCH_ROWS = [
  { id: 'd4', badgeLabel: '발송 중', badgeTone: 'info', scheduledLabel: '예약 2026-04-21 09:00', sentLabel: '실제 —', channelLabel: '—', recipientLabel: '—' },
  { id: 'd3', badgeLabel: '보낼 사람 없음', badgeTone: 'neutral', scheduledLabel: '예약 2026-04-20 09:00', sentLabel: '실제 2026-04-20 09:00', channelLabel: '이메일', recipientLabel: '0명', noteLabel: '보낼 사람이 없었습니다. 그 시점에 대상자가 모두 제출했습니다.' },
  { id: 'd2', badgeLabel: '발송 완료', badgeTone: 'success', scheduledLabel: '예약 2026-04-19 09:00', sentLabel: '실제 2026-04-19 09:01', channelLabel: '이메일, 슬랙', recipientLabel: '4명' },
  { id: 'd1', badgeLabel: '발송 완료', badgeTone: 'success', scheduledLabel: '예약 2026-04-17 09:00', sentLabel: '실제 2026-04-17 09:00', channelLabel: '이메일', recipientLabel: '12명' },
];
const MONITOR_MEMBER_SUB = 'Engineering · Backend';
const MONITOR_UNITS = [
  { key: 'be', label: '백엔드 모듈', count: '2명' },
  { key: 'fe', label: '프론트 모듈', count: '2명' },
  { key: 'pd', label: 'P/D 모듈', count: '1명' },
  { key: 'data', label: '데이터 모듈', count: '1명' },
];

/** 'YYYY-MM-DD' 두 개 → «04/14~04/20» */
const shortPeriod = (p) => (p ? `${p.start.slice(5).replace('-', '/')}~${p.end.slice(5).replace('-', '/')}` : '');

/**
 * 진행 현황 탭 데모 — 2026-12-09 사용자 지적 «본문을 눌러도 반응이 없다»: 단계 카드 · 평가 단위 칩 · 단위별/전사 보기 ·
 * 부서 칩이 전부 빈 함수(noop)에 물려 있었다. 여기서 상태를 들고 단계 상세(미완료 / 완료 명단 + 리마인더 발송 기록)까지 연다.
 */
function MonitorDemo() {
  const [stageKey, setStageKey] = useState(null);
  const [unit, setUnit] = useState('be');
  const [view, setView] = useState('unit');
  const [dept, setDept] = useState('');
  const curUnit = MONITOR_UNITS.find((u) => u.key === unit) ?? MONITOR_UNITS[0];
  const stage = stageKey ? MONITOR_STAGES.find((s) => s.key === stageKey) : null;
  const selectedStage = stage
    ? {
        key: stage.key,
        label: stage.label,
        periodLabel: `${shortPeriod(MONITOR_STAGE_PERIODS[stage.key])} · 진행률 ${Math.round((stage.done / stage.total) * 100)}% (완료 ${stage.done}/${stage.total})`,
      }
    : null;
  // 구성원 표에 그 단계 칸이 있으면 그 상태로 명단을 가른다 — 없는 단계(확정 · 캘리브레이션 · 발송)는 모두 미완료
  const rows = MONITOR_MEMBERS.map((m) => {
    const ph = m.phases.find((p) => p.key === stageKey);
    return { id: m.memberId, name: m.name, sub: MONITOR_MEMBER_SUB, canRemind: true, done: ph?.status === 'submitted' };
  });
  const stageDetail = stage ? (
    <>
      <EvalStageRoster
        pending={rows.filter((r) => !r.done)}
        done={rows.filter((r) => r.done)}
        pendingTitle="미완료 구성원"
        doneTitle="완료 구성원"
        remindAllLabel="미완료 구성원 일괄 리마인더"
        remindAllDisabled={rows.every((r) => r.done)}
        onRemindAll={resolved}
        onRemindOne={resolved}
      />
      <EvalReminderDispatchLog rows={MONITOR_DISPATCH_ROWS} />
    </>
  ) : null;
  return (
    <EvalCycleMonitoringCanvas
      embedded
      layout="panel"
      labels={MONITOR_LABELS}
      // 원본 cycle-manage-monitor.html «평가 단위 4개 동시 진행» 줄 · 단계 판 요약 수치(현재 단위: 백엔드 모듈 2명)
      unitBar={{
        title: '평가 단위 4개 동시 진행',
        items: MONITOR_UNITS,
        value: unit,
        onSelect: setUnit,
        views: [
          { value: 'unit', label: '단위별 보기' },
          { value: 'all', label: '전사 통합 보기' },
        ],
        view,
        onView: setView,
        note: '조직×직무 조건으로 분리된 평가 그룹을 병렬 관리합니다 · HR 전사 일람',
        current: view === 'all'
          ? '전사 통합 보기 · 6명 · 매니저는 소관 단위만, HR은 전 단위 조회 가능'
          : `현재 단위: ${curUnit.label} (${curUnit.count}) · 매니저는 소관 단위만, HR은 전 단위 조회 가능`,
      }}
      figures={[
        { label: '셀프 리뷰 완료', value: '2/2' },
        { label: '동료 리뷰 완료', value: '1/2' },
        { label: '하향 리뷰 완료', value: '0/2' },
        { label: '전체 완료율', value: '50%' },
      ]}
      departmentOptions={[
        { value: '', label: '전체' },
        { value: 'eng', label: 'Engineering' },
        { value: 'product', label: 'Product' },
        { value: 'design', label: 'Design' },
        { value: 'data', label: 'Data' },
      ]}
      departmentValue={dept}
      onSelectDepartment={setDept}
      exportScopeLabel="백엔드 모듈 · 전체"
      cycle={MANAGE_CYCLE}
      status="self_review"
      stages={MONITOR_STAGES}
      stagePeriods={MONITOR_STAGE_PERIODS}
      completionPct={50}
      members={MONITOR_MEMBERS}
      memberPhases={MONITOR_MEMBER_PHASES}
      onRemind={resolved}
      onRemindMember={noop}
      onHold={resolved}
      onSelectStage={setStageKey}
      selectedStage={selectedStage}
      stageDetail={stageDetail}
      exportEnabled
      onExport={resolved}
      withdrawal={{ canRevoke: false, canDelete: true, recordCount: 83, resultPublished: false }}
      onOpenWithdraw={noop}
      onRevoke={resolved}
      onDeleteCycle={resolved}
    />
  );
}

export const ADMIN_CYCLE_VIEWS = {
  'cycle-list': {
    knobs: [
      {
        key: 'cycleList',
        label: '사이클 목록',
        options: [
          { value: 'default', label: '기본 (사이클 4개)' },
          { value: 'empty', label: '사이클 0개' },
          { value: 'on-hold', label: 'c1 일시 중단' },
          { value: 'old-drafts', label: '오래된 초안 접힘' },
        ],
      },
      {
        // 원본 cycle-list.html `?modal=` 4종 — 버튼을 누른 것과 같은 길로 연다(EvalCycleHrCanvas `initialDialog`).
        key: 'cycleListModal',
        label: '사이클 목록 창',
        options: [
          { value: 'default', label: '창 없음' },
          { value: 'delete-draft', label: '초안 삭제 확인' },
          { value: 'schedule-edit', label: '단계별 일정 수정' },
          { value: 'schedule-save-confirm', label: '일정 저장 확인' },
          { value: 'advance-confirm', label: '다음 단계로 진행 확인' },
        ],
      },
    ],
    render: ({ k, go }) => {
      const cycles =
        k.cycleList === 'empty'
          ? []
          : k.cycleList === 'on-hold'
            ? CYCLES.map((c) => (c.id === 'c1' ? { ...c, status: 'on_hold', heldFrom: c.status } : c))
            : k.cycleList === 'old-drafts'
              ? [...CYCLES, STALE_DRAFT]
              : CYCLES;
      const modal = k.cycleListModal && k.cycleListModal !== 'default' ? k.cycleListModal : null;
      return (
        <EvalCycleHrCanvas
          // 창 knob 을 바꾸면 새로 그려 처음 한 번 여는 창이 다시 뜨게 한다.
          key={modal ?? 'none'}
          {...hrProps(go, cycles)}
          now={LIST_NOW}
          // 원본 cycle-list--schedule-edit.html 은 카드 줄이 아니라 «단계 / 시작 / 종료» 격자 표다.
          scheduleEditLayout="grid"
          isScheduleStartReached={(v) => !!v && String(v).slice(0, 16) <= SCHEDULE_NOW}
          isScheduleEndReached={(v) => !!v && String(v).slice(0, 16) <= SCHEDULE_NOW}
          loadAdvancePending={() => Promise.resolve(ADVANCE_PENDING)}
          initialDialog={
            modal && {
              kind: modal,
              cycleId: modal === 'delete-draft' ? 'c3' : 'c1',
              // 원본 «하향 리뷰 · 종료 일시 2026-05-04(월) 18:00 → 2026-05-06(수) 18:00»
              scheduleEdits: { leader: { end: '2026-05-06T18:00' } },
            }
          }
        />
      );
    },
  },
  ...Object.fromEntries(
    WIZARD_STEPS.map((id, i) => [
      id,
      {
        render: ({ go }) => (
          <EvalCycleHrCanvas
            {...hrProps(go)}
            leaderRoundsMax={3}
            wizardPage={{
              step: i,
              // 원본 예시 값 — 1단계는 이름 칸이 비어 있는 «new» 상태, 2단계부터는 채운 뒤 모습.
              initialValues: { ...WIZARD_SEED, name: i === 0 ? '' : WIZARD_SEED.name },
              onStepChange: (s) => go(WIZARD_STEPS[s]),
              onExit: () => go('cycle-list'),
            }}
          />
        ),
      },
    ]),
  ),
  'cycle-manage-monitor': {
    render: ({ go }) => (
      <Manage tab="monitor" go={go}>
        <MonitorDemo />
      </Manage>
    ),
  },
  'cycle-manage-sheet': { render: manageStep(1, 'sheet') },
  'cycle-manage-schedule': { render: manageStep(2, 'schedule') },
  'cycle-manage-targets': { render: manageStep(3, 'targets') },
  'cycle-manage-committee': { render: manageStep(4, 'committee') },
  'cycle-manage-report': {
    render: ({ go }) => (
      <Manage tab="report" go={go}>
        <EvalCycleReportSettings
          layout="split"
          sections={REPORT_SECTIONS}
          sectionOrder={REPORT_SECTION_ORDER}
          requiredSections={REPORT_REQUIRED}
          labels={{ sectionLabels: REPORT_SECTION_LABELS, channelLabels: { app: 'Pivit 알림', email: '이메일', slack: 'Slack' } }}
          channels={['app']}
          channelOptions={['app', 'email', 'slack']}
          lockedChannels={[]}
          objectionDays={{ windowDays: 14, replyDays: 10 }}
          onChangeObjectionDays={noop}
          objectionDecider="chair"
          onChangeObjectionDecider={noop}
          onToggleSection={noop}
          onToggleChannel={noop}
          onSave={resolved}
          onOpenReportReview={noop}
        />
      </Manage>
    ),
  },
};
