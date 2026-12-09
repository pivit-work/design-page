import { useState } from 'react';
import {
  EvalCycleSummaryCanvas,
  EvalReportReviewCanvas,
  EvalExternalDataCanvas,
  EvalTemplateLibraryCanvas,
  EvalTemplatePreviewPanel,
  EvalTemplateDuplicateModal,
  ConfirmModal,
} from '../components';
import {
  DASH_CYCLE,
  DASH_PERIODS,
  DASH_HEAD,
  GRADE_LABELS,
  GRADE_DIST,
  PREVIOUS_CYCLE,
  LEADER_STATS,
  DASH_TOTALS,
  DEPT_STATS_BY_DIVISION,
  DEPT_STATS_BY_TEAM,
  DEPT_OUTLIERS_BY_DIVISION,
  DEPT_OUTLIERS_BY_TEAM,
  LEADER_PATTERNS,
  CALIB_RESULT,
  INTEGRATED,
  MEMBER_DETAIL,
  EXEC_SUMMARY,
  NINE_BOX,
  PROMOTION_REQUESTS,
  FILTER_PRESETS,
  CALIB_SESSIONS,
  GRADE_APPEALS,
  REPORT_QUEUE,
  SEND_CHANNELS,
  EXTERNAL_UPLOADS,
  EXTERNAL_SETTINGS,
  TEMPLATE_DEFAULTS,
  TEMPLATES,
  TEMPLATE_ARCHIVED_COUNT,
  REPORT_PREVIEWS,
  CALIB_TABLE,
  CALIB_PRESETS,
  TEMPLATE_PREVIEWS,
  CALIB_MEMBER_DETAILS,
  CALIB_COMMENTS_BY_MEMBER,
} from './admin-ops-data.js';

/**
 * 평가 데모 — 묶음 E 화면 등록부(어드민: 리포트 검수 · 외부 데이터 · 템플릿 보관함 · 성과평가 대시보드 · 캘리브레이션 워크스페이스).
 * 형식은 member.jsx 와 같다. 원본: design-agent `screens/eval/<화면 id>.html` (PLAN §3-E).
 * 데모 값은 `admin-ops-data.js` — 원본 HTML 에 찍힌 이름·숫자·문구 그대로.
 */

const noop = () => {};
const resolved = () => Promise.resolve();

/* 탭 E — 정다은 말고는 원본처럼 «요약 없음» 상세(dashboard-reviewee.html none-m* 상태) */
const detailOf = (id) => {
  if (id === MEMBER_DETAIL.memberId) return MEMBER_DETAIL;
  const m = INTEGRATED.find((x) => x.memberId === id);
  if (!m) return null;
  return {
    memberId: m.memberId,
    name: m.name,
    dept: m.dept,
    gradeLabel: m.gradeLabel,
    integratedSummary: { status: 'none' },
    manager: { submitted: true, gradeLabel: m.gradeLabel, answers: [] },
    calibration: null,
  };
};

/** 성과평가 대시보드 탭 A~F — 같은 캔버스의 탭 하나씩. 탭 줄은 셸 내비(안의 탭)가 그리므로 캔버스 탭 줄은 숨긴다. */
function DashboardDemo({ initialTab, go }) {
  const [memberId, setMemberId] = useState(MEMBER_DETAIL.memberId);
  // 부서 표의 조직 깊이 — 본부 12(처음) · 팀 112. 고른 깊이의 수치를 넘긴다.
  const [deptLevel, setDeptLevel] = useState('division');
  const byTeam = deptLevel === 'team';
  return (
      <EvalCycleSummaryCanvas
        initialTab={initialTab}
        hideTabs
        headCard={DASH_HEAD}
        cycle={DASH_CYCLE}
        periods={DASH_PERIODS}
        selectedCycleId="c1"
        onPeriodChange={noop}
        archivedDepartedCount={1}
        showArchivedRecordsPath
        totalParticipants={DASH_TOTALS.total}
        completedCount={DASH_TOTALS.completed}
        unsubmittedReviewCount={DASH_TOTALS.unsubmitted}
        gradedCount={DASH_TOTALS.graded}
        gradeDistribution={GRADE_DIST}
        excellentCount={GRADE_DIST[0].count}
        excellentPct={GRADE_DIST[0].pct}
        excellentGuidelinePct={15}
        avgGradeScore={2.02}
        avgGradeLabel="충족"
        maxGradeScore={3}
        previousCycle={PREVIOUS_CYCLE}
        leaderStats={LEADER_STATS}
        deptStats={byTeam ? DEPT_STATS_BY_TEAM : DEPT_STATS_BY_DIVISION}
        deptOutliers={byTeam ? DEPT_OUTLIERS_BY_TEAM : DEPT_OUTLIERS_BY_DIVISION}
        deptLevels={[
          { value: 'division', label: `본부 ${DEPT_STATS_BY_DIVISION.length}` },
          { value: 'team', label: `팀 ${DEPT_STATS_BY_TEAM.length}` },
        ]}
        deptLevel={deptLevel}
        onDeptLevelChange={setDeptLevel}
        leaderPatterns={LEADER_PATTERNS}
        calibResult={CALIB_RESULT}
        integrated={INTEGRATED}
        selectedMemberId={memberId}
        memberDetail={detailOf(memberId)}
        onSelectMember={setMemberId}
        onOpenCalibSource={() => go('calibration-workspace')}
        onGenerateAiDiagnosis={noop}
        onOpenExecFilter={noop}
        summaryViewerIsHr
        onGenerateSummary={resolved}
        onCompleteSummaryReview={resolved}
        onOpenManagerSource={noop}
        execSummary={EXEC_SUMMARY}
        nineBox={NINE_BOX}
        promotionRequests={PROMOTION_REQUESTS}
        filterPresets={FILTER_PRESETS}
        onExportCsv={noop}
        onSaveFilterPreset={noop}
        gradeLabels={GRADE_LABELS}
        report={{ isPublished: true }}
        onOpenWorkspace={() => go('calibration-workspace')}
      />
  );
}
/*
 * 캘리브레이션 워크스페이스 — 목록에서 [열기] 를 누르면 그 세션 표(CALIB_TABLE)로 들어간다.
 * 어드민은 조회 전용(위원회 생성·위원 관리만), 매니저(위원장·위원)는 «내 세션»에서 조정한다 — PLAN N1-3 · calib §2.
 * 원본 session-hr / session-chair / session-member / session-done 을 세션 모양(canCalibrate·readOnly·status)으로 가른다.
 */
function CalibWorkspaceDemo({ admin, initial }) {
  const appealOpen = initial === 'appeal-open';
  const mode = initial === 'default' || appealOpen ? null : initial === 'session-open' ? (admin ? 'hr' : 'chair') : initial.replace('session-', '');
  const [sessionId, setSessionId] = useState(mode ? 's1' : null);
  // 어필 인박스 [재검토] — 큰 가운데 창으로 연다(cwAppealPresentation="modal")
  const [appealId, setAppealId] = useState(appealOpen ? 'a1' : null);
  const m = mode ?? (admin ? 'hr' : 'chair');
  const table = {
    ...CALIB_TABLE,
    session: {
      ...CALIB_TABLE.session,
      status: m === 'done' ? 'closed' : 'in_progress',
      canCalibrate: m === 'chair',
    },
    readOnly: m !== 'chair',
    canComment: m === 'chair' || m === 'member',
  };
  return (
    <EvalCycleSummaryCanvas
      workspaceOnly
      cwLandingLayout="split"
      cwSessionLayout="split"
      cwSessionPresentation="modal"
      cwDetailPresentation="modal"
      filterPresets={CALIB_PRESETS}
      labels={admin ? { cwSessionsTitle: '캘리브레이션 세션 관리 (HR 준비)' } : undefined}
      cycle={DASH_CYCLE}
      periods={DASH_PERIODS.filter((p) => p.type === 'half')}
      selectedCycleId="c1"
      onPeriodChange={noop}
      gradeDistribution={GRADE_DIST}
      gradeLabels={GRADE_LABELS}
      calibSessions={admin ? CALIB_SESSIONS.map((s) => ({ ...s, myRole: null })) : CALIB_SESSIONS}
      gradeAppeals={GRADE_APPEALS}
      appealCanReview={!admin}
      selectedAppealId={appealId}
      onSelectAppeal={setAppealId}
      onReviewAppeal={resolved}
      cwAppealPresentation="modal"
      selectedCalibSessionId={sessionId}
      onSelectCalibSession={setSessionId}
      calibTable={sessionId ? table : null}
      // [+] 펼침 상세(spec-calibration §4.5) — 행마다의 상세 · 논의 코멘트
      calibMemberDetails={CALIB_MEMBER_DETAILS}
      calibCommentsByMember={CALIB_COMMENTS_BY_MEMBER}
      onAddCalibComment={resolved}
      onAdjustGrade={resolved}
      onCommitCalibSession={resolved}
      onExportCalibCsv={noop}
      canCreateSession={admin}
      onOpenCreateModal={noop}
      onCreateSession={resolved}
      onOpenCommittee={noop}
      onSaveCommittee={resolved}
      cwBannerTone={admin ? 'error' : 'brand'}
    />
  );
}

/* 템플릿 보관함 — 창 상태는 이 데모(페이지 자리)가 갖는다. 줄의 [미리보기]·[복제]·«더 보기» 가 같은 창을 연다. */
function TemplateLibraryDemo({ initial }) {
  const start =
    initial === 'preview' ? { kind: 'preview', id: 't1' }
    : initial === 'preview-empty-usage' ? { kind: 'preview', id: 't4' }
    : initial === 'delete-confirm' ? { kind: 'delete', id: 't4' }
    : initial === 'delete-blocked' ? { kind: 'delete', id: 't1' }
    : initial.startsWith('duplicate') ? { kind: 'duplicate', id: 't1' }
    : null;
  const [dialog, setDialog] = useState(start);
  const close = () => setDialog(null);
  const t = dialog ? TEMPLATES.find((x) => x.id === dialog.id) : null;
  const blocked = dialog?.kind === 'delete' && !!t?.lastUsed;
  return (
    <>
      <EvalTemplateLibraryCanvas
        templates={TEMPLATES}
        defaults={TEMPLATE_DEFAULTS}
        archivedCount={TEMPLATE_ARCHIVED_COUNT}
        onCreate={noop}
        onPreview={(id) => setDialog({ kind: 'preview', id })}
        onEdit={noop}
        onDuplicate={(id) => setDialog({ kind: 'duplicate', id })}
        onMore={(id) => setDialog({ kind: 'delete', id })}
        onSetDefault={noop}
      />
      {dialog?.kind === 'preview' && t && (
        <EvalTemplatePreviewPanel
          template={{ name: t.name, desc: TEMPLATE_PREVIEWS[t.id]?.desc ?? `${t.typeLabel} · ${t.preset}` }}
          preview={TEMPLATE_PREVIEWS[t.id] ?? TEMPLATE_PREVIEWS.t4}
          gradeNames={Object.values(GRADE_LABELS)}
          onClose={close}
          onDuplicate={() => setDialog({ kind: 'duplicate', id: t.id })}
          onEdit={close}
        />
      )}
      {dialog?.kind === 'delete' && t && (
        <ConfirmModal
          title={blocked ? '사용 이력이 있는 템플릿은 삭제할 수 없습니다. 보관을 사용하세요.' : `'${t.name}' 템플릿을 삭제합니다.`}
          body={blocked ? null : '되돌릴 수 없습니다.'}
          confirmLabel={blocked ? '대신 보관하기' : '삭제'}
          cancelLabel="취소"
          danger={!blocked}
          onConfirm={close}
          onCancel={close}
          testId="evtl-delete-confirm"
        />
      )}
      {dialog?.kind === 'duplicate' && t && (
        <EvalTemplateDuplicateModal
          initialName={`${t.name} (복사)`}
          types={TEMPLATE_DEFAULTS}
          initialType={t.type}
          error={initial === 'duplicate-conflict' ? '같은 유형에 같은 이름의 템플릿이 이미 있습니다' : ''}
          onSubmit={close}
          onClose={close}
        />
      )}
    </>
  );
}

/* 외부 데이터 — 미리보기 단계 [반영하기] 의 확인 창 둘(원본 ?modal=). 가져오기 단계 화면 자체는 아직 없다. */
function ExternalDataDemo({ initial }) {
  const [dialog, setDialog] = useState(initial === 'default' ? null : initial);
  const close = () => setDialog(null);
  return (
    <>
      <EvalExternalDataCanvas
        uploads={EXTERNAL_UPLOADS}
        settings={EXTERNAL_SETTINGS}
        onImport={noop}
        onOpenDashboard={noop}
        onChangeSetting={noop}
      />
      {dialog && (
        <ConfirmModal
          title={
            dialog === 'overwrite-confirm'
              ? '기존 데이터를 덮어쓰시겠습니까?'
              : '오류가 있는 행은 제외됩니다. 나머지 3행을 가져오시겠습니까?'
          }
          confirmLabel="확인"
          cancelLabel="취소"
          onConfirm={close}
          onCancel={close}
          testId={`evx-${dialog}`}
        />
      )}
    </>
  );
}

const dashboard = (initialTab) => ({ render: ({ go }) => <DashboardDemo initialTab={initialTab} go={go} /> });

export const ADMIN_OPS_VIEWS = {
  'report-review': {
    render: () => (
      <EvalReportReviewCanvas
        layout="split"
        previews={REPORT_PREVIEWS}
        initialSelectedId="u3"
        aiSummaries={{ load: resolved, generate: resolved, confirm: resolved }}
        queue={REPORT_QUEUE}
        cycleName="2026년 상반기 정기 평가"
        myUserId="hr1"
        gradeLabels={GRADE_LABELS}
        objectionTab={{ count: 4 }}
        objectionPanel={null}
        sendChannels={SEND_CHANNELS}
        onReject={resolved}
        onRegenerate={resolved}
        onPromote={resolved}
        onApprove={() => Promise.resolve(true)}
        onSend={() => Promise.resolve({ sent: 0 })}
      />
    ),
  },
  'external-data': {
    knobs: [
      {
        // 원본 external-data.html `?modal=` — 미리보기 단계 [반영하기] 가 여는 확인 창 둘
        key: 'extModal',
        label: '외부 데이터 창',
        options: [
          { value: 'default', label: '창 없음' },
          { value: 'exclude-error-confirm', label: '오류 행 제외 확인' },
          { value: 'overwrite-confirm', label: '재업로드 덮어쓰기 확인' },
        ],
      },
    ],
    render: ({ k }) => <ExternalDataDemo key={k.extModal} initial={k.extModal ?? 'default'} />,
  },
  'template-library': {
    knobs: [
      {
        // 원본 template-library.html `?modal=` — 미리보기 · 삭제 확인 · 복제 (빌더는 사이클 위자드 묶음)
        key: 'tplModal',
        label: '템플릿 창',
        options: [
          { value: 'default', label: '창 없음' },
          { value: 'preview', label: '미리보기 (표준 셀프 리뷰 · 사용 3건)' },
          { value: 'preview-empty-usage', label: '미리보기 (상향 리뷰 · 사용 0건)' },
          { value: 'delete-confirm', label: '삭제 확인' },
          { value: 'delete-blocked', label: '삭제 불가 (사용 이력 있음)' },
          { value: 'duplicate', label: '복제' },
          { value: 'duplicate-conflict', label: '복제 · 이름 겹침' },
        ],
      },
    ],
    render: ({ k }) => <TemplateLibraryDemo key={k.tplModal} initial={k.tplModal ?? 'default'} />,
  },
  'dashboard-summary': dashboard('overview'),
  'dashboard-dept': dashboard('dept'),
  'dashboard-leader': dashboard('leaderPattern'),
  'dashboard-calib-result': dashboard('calib'),
  'dashboard-reviewee': dashboard('integrated'),
  'dashboard-exec': dashboard('exec'),
  /* 어드민은 조회 전용(위원회 생성·위원 관리만), 매니저(위원장·위원)는 «내 세션»에서 조정한다 — PLAN N1-3 · calib §2 */
  'calibration-workspace': {
    knobs: [
      {
        // 원본 calibration-workspace.html `?state=` — 목록(list) 과 세션을 연 상태(session-*).
        key: 'cwSession',
        label: '워크스페이스',
        options: [
          { value: 'default', label: '세션 목록 + 어필 인박스' },
          { value: 'session-open', label: '세션 열림 (역할대로: 어드민=조회 · 매니저=위원장)' },
          { value: 'session-member', label: '세션 열림 · 위원' },
          { value: 'session-done', label: '세션 열림 · 확정 완료' },
          { value: 'appeal-open', label: '어필 재검토 창 (역할대로: 어드민=조회 · 매니저=결정)' },
        ],
      },
    ],
    render: ({ role, k }) => (
      <CalibWorkspaceDemo key={k.cwSession} admin={role === 'admin'} initial={k.cwSession ?? 'default'} />
    ),
  },
};
