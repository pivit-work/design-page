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
  COMMITTEE_SEEDS,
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
import { ORG_DIVISIONS, ORG_TEAMS } from './admin-org-data.js';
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
  // 5단계 — 직원 1,000명 기준 위원회 14개(본부 12 + 팀장급 + 경영진). 경영진 위원회에 더한 팀장 세 사람이 겹쳐 «대상자 중복 3명» 알림이 선다.
  committees: COMMITTEE_SEEDS.map(({ key, ...c }) => c),
  // 4단계 «하향 평가자» — 조직도 추천 그대로(팀원 → 팀장, 팀장 → 본부장). 본부장 12명은 위에 조직장이 없어 «평가자 없음» 경고로 남는다.
  leaderAssignments: CANDIDATES.map((c) => ({
    evaluateeId: c.id,
    round: 1,
    evaluatorId: c.managerId ?? null,
    recommendedEvaluatorId: c.managerId ?? null,
    origin: 'recommended',
    skipped: false,
  })),
};

/** 관리 › 위원회 탭의 저장된 위원회 — 위자드 `committeeInitial` 모양(`id` · 위원은 `committee`). 5단계 시드와 같은 열네 개. */
const MANAGE_COMMITTEES = COMMITTEE_SEEDS.map((c, i) => ({
  id: `cs${i + 1}`,
  name: c.name,
  depts: c.depts,
  jobLevels: c.jobLevels,
  added: c.added,
  committee: c.members,
  scheduledAt: '2026-05-10',
}));

/**
 * 목록에서 여는 «새 평가 사이클» 창 문구 — 실서버(app.pivit.work) 창과 같게(2026-12-09 «실서버 모달이 더 낫다»).
 * 화면형 위자드(`cycle-wizard-step1~6`)는 원본 시안 문구(ADMIN_CYCLE_WIZARD_LABELS)를 그대로 쓴다.
 */
const CYCLE_MODAL_LABELS = {
  ...ADMIN_CYCLE_WIZARD_LABELS,
  createTitle: '새 평가 사이클',
  basicCardPeriod: '이름과 대상 기간',
  basicCardReview: '리뷰 구성',
  requiredSuffix: ' (필수)',
  // AI 버튼은 «AI» 를 스스로 그린다 — 문구는 동작 낱말만(EvalCycleWizard PW-2646)
  aiSetupOpen: '초안 만들기',
  presetLoadOpen: '불러오기',
  presetDialogTitle: '이전 설정에서 시작하기',
  presetDialogSub: '완료된 이전 사이클이나 저장한 설정을 시작점으로 씁니다. 이전 사이클의 일정은 가져오지 않습니다.',
  // 실서버 창에는 종료일 아래 안내 줄이 없다
  periodScheduleHint: '',
};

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
    // 2026-12-09 «실서버의 새 사이클 만들기 모달이 더 낫다» — 목록의 [+ 새 평가 사이클] · [저장된 템플릿 불러오기] · [이어서 작성]은
    // 실서버(pivit-work)처럼 캔버스가 띄우는 가운데 창(모달) 위자드로 연다(`onOpenWizard` 를 넘기지 않는다).
    // 화면형 위자드(`cycle-wizard-step1~6`)는 시안 확인용 주소로 남는다.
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
  sheet: '미도래 단계의 평가지만 수정할 수 있습니다',
  schedule: '단계 시작·종료일시. 겹침은 허용됩니다',
  targets: '캘리브레이션 시작 전까지 추가·제외, 그 뒤에는 제외만',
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
  { id: 'd2', badgeLabel: '발송 완료', badgeTone: 'success', scheduledLabel: '예약 2026-04-19 09:00', sentLabel: '실제 2026-04-19 09:01', channelLabel: '이메일, 슬랙', recipientLabel: '312명' },
  { id: 'd1', badgeLabel: '발송 완료', badgeTone: 'success', scheduledLabel: '예약 2026-04-17 09:00', sentLabel: '실제 2026-04-17 09:00', channelLabel: '이메일', recipientLabel: '468명' },
];
/** 평가 단위 = 본부 12 — 칩에 본부 이름과 인원. */
const MONITOR_UNITS = ORG_DIVISIONS.map((d) => ({ key: d.id, label: d.name, count: `${d.headcount}명` }));

/** 'YYYY-MM-DD' 두 개 → «04/14~04/20» */
const shortPeriod = (p) => (p ? `${p.start.slice(5).replace('-', '/')}~${p.end.slice(5).replace('-', '/')}` : '');
const pctOf = (done, total) => (total > 0 ? Math.round((done / total) * 100) : 0);
const phaseOf = (m, key) => m.phases.find((p) => p.key === key);
const phaseDone = (m, key) => {
  const ph = phaseOf(m, key);
  return !!ph && ph.status !== null && ph.total > 0 && ph.done >= ph.total;
};

/** 보고 있는 범위(본부 · 팀 · 전사)의 단계 칸 — 전사 수치(MONITOR_STAGES)를 그 범위 인원으로 다시 센다. */
function stagesOf(rows, whole) {
  if (whole) return MONITOR_STAGES;
  const n = rows.length;
  const leaders = rows.filter((m) => m.isLeader).length;
  const count = (key) => rows.filter((m) => phaseDone(m, key)).length;
  const per = { self: [count('self'), n], peer_confirm: [Math.round(leaders * 0.68), leaders], peer: [count('peer'), n], upward: [count('upward'), n], leader: [0, leaders], calibration: [0, 1], share: [0, n] };
  return MONITOR_STAGES.map((s) => ({ ...s, done: per[s.key][0], total: per[s.key][1] }));
}

/**
 * 진행 현황 탭 데모 — 2026-12-09 사용자 지적 «본문을 눌러도 반응이 없다»: 단계 카드 · 평가 단위 칩 · 단위별/전사 보기 ·
 * 부서 칩이 전부 빈 함수(noop)에 물려 있었다. 여기서 상태를 들고 단계 상세(미완료 / 완료 명단 + 리마인더 발송 기록)까지 연다.
 * 직원 1,000명 기준(2026-12-09) — 평가 단위는 본부 12, 부서 거르기는 그 본부의 팀(전사 통합 보기에서는 본부 · 팀 전체)이다.
 * 구성원 표 · 요약 수치 · 단계 칸은 고른 범위의 사람으로 다시 센다.
 */
function MonitorDemo() {
  const [stageKey, setStageKey] = useState(null);
  const [unit, setUnit] = useState(MONITOR_UNITS[0].key);
  const [view, setView] = useState('unit');
  const [dept, setDept] = useState('');
  const whole = view === 'all';
  const curUnit = MONITOR_UNITS.find((u) => u.key === unit) ?? MONITOR_UNITS[0];
  const teamsHere = ORG_TEAMS.filter((t) => whole || t.divisionId === unit);
  const departmentOptions = [
    { value: '', label: '전체' },
    ...(whole
      ? ORG_DIVISIONS.flatMap((d) => [
          { value: d.id, label: d.name },
          ...ORG_TEAMS.filter((t) => t.divisionId === d.id).map((t) => ({ value: t.id, label: `${d.name} · ${t.name}` })),
        ])
      : teamsHere.map((t) => ({ value: t.id, label: t.name }))),
  ];
  const deptLabel = departmentOptions.find((o) => o.value === dept)?.label ?? '전체';
  const members = MONITOR_MEMBERS.filter(
    (m) => (whole || m.divisionId === unit) && (!dept || m.teamId === dept || m.divisionId === dept),
  );
  const stages = stagesOf(members, whole && !dept);
  const stage = stageKey ? stages.find((s) => s.key === stageKey) : null;
  const selectedStage = stage
    ? {
        key: stage.key,
        label: stage.label,
        periodLabel: `${shortPeriod(MONITOR_STAGE_PERIODS[stage.key])} · 진행률 ${pctOf(stage.done, stage.total)}% (완료 ${stage.done}/${stage.total})`,
      }
    : null;
  // 구성원 표에 그 단계 칸이 있으면 그 상태로 명단을 가른다 — 없는 단계(확정 · 캘리브레이션 · 발송)는 모두 미완료
  const rows = members.map((m) => ({ id: m.memberId, name: m.name, sub: m.sub, canRemind: true, done: phaseDone(m, stageKey) }));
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
        // 전사 통합 보기에서는 미완료 250명 · 완료 750명이다 — 스무 줄씩 끊어 그린다.
        pageSize={20}
      />
      <EvalReminderDispatchLog rows={MONITOR_DISPATCH_ROWS} />
    </>
  ) : null;
  const n = members.length;
  const selfDone = members.filter((m) => phaseDone(m, 'self')).length;
  const peerDone = members.filter((m) => phaseDone(m, 'peer')).length;
  const leaderDone = members.filter((m) => phaseDone(m, 'leader')).length;
  const allDone = members.reduce((acc, m) => acc + m.phases.filter((ph) => ph.status !== null).reduce((x, ph) => x + ph.done, 0), 0);
  const allTotal = members.reduce((acc, m) => acc + m.phases.filter((ph) => ph.status !== null).reduce((x, ph) => x + ph.total, 0), 0);
  const scopeLabel = `${whole ? '전사' : curUnit.label} · ${deptLabel}`;
  return (
    <EvalCycleMonitoringCanvas
      // 범위를 바꾸면 구성원 찾기 칸을 비운다
      key={`${view}-${unit}`}
      embedded
      layout="panel"
      labels={MONITOR_LABELS}
      // 원본 cycle-manage-monitor.html «평가 단위 N개 동시 진행» 줄 · 단계 판 요약 수치(현재 단위)
      unitBar={{
        title: `평가 단위 ${MONITOR_UNITS.length}개 동시 진행`,
        items: MONITOR_UNITS,
        value: whole ? null : unit,
        onSelect: (key) => { setUnit(key); setView('unit'); setDept(''); setStageKey(null); },
        views: [
          { value: 'unit', label: '단위별 보기' },
          { value: 'all', label: '전사 통합 보기' },
        ],
        view,
        onView: (v) => { setView(v); setDept(''); setStageKey(null); },
        note: '조직×직무 조건으로 분리된 평가 그룹을 병렬 관리합니다 · HR 전사 일람',
        current: whole
          ? `전사 통합 보기 · ${MONITOR_MEMBERS.length.toLocaleString()}명 · 매니저는 소관 단위만, HR은 전 단위 조회 가능`
          : `현재 단위: ${curUnit.label} (${curUnit.count}) · 매니저는 소관 단위만, HR은 전 단위 조회 가능`,
      }}
      figures={[
        { label: '셀프 리뷰 완료', value: `${selfDone.toLocaleString()}/${n.toLocaleString()}` },
        { label: '동료 리뷰 완료', value: `${peerDone.toLocaleString()}/${n.toLocaleString()}` },
        { label: '하향 리뷰 완료', value: `${leaderDone.toLocaleString()}/${n.toLocaleString()}` },
        { label: '전체 완료율', value: `${pctOf(allDone, allTotal)}%` },
      ]}
      departmentOptions={departmentOptions}
      departmentValue={dept}
      onSelectDepartment={(v) => { setDept(v); setStageKey(null); }}
      memberSearch
      exportScopeLabel={scopeLabel}
      cycle={MANAGE_CYCLE}
      status="self_review"
      stages={stages}
      stagePeriods={MONITOR_STAGE_PERIODS}
      completionPct={pctOf(allDone, allTotal)}
      members={members}
      memberPhases={MONITOR_MEMBER_PHASES}
      onRemind={resolved}
      onRemindMember={noop}
      onHold={resolved}
      onSelectStage={setStageKey}
      selectedStage={selectedStage}
      stageDetail={stageDetail}
      exportEnabled
      onExport={resolved}
      withdrawal={{ canRevoke: false, canDelete: true, recordCount: 830, resultPublished: false }}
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
          labels={CYCLE_MODAL_LABELS}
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
