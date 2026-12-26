import { ArchivedNote } from './ArchivedRecordsSection.jsx';
import DetailNoteLines from './DetailNoteLines.jsx';
import { useState } from 'react';
import SectionLabel from './SectionLabel.jsx';
import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import { IconChevronRight } from './employeesIcons.jsx';
import { IconLock } from './employeeExport.jsx';

const fill = (tpl, map) =>
  Object.entries(map).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v ?? ''), String(tpl ?? ''));

/** 읽기 칸 한 개 — 같은 페이지 읽기 칸(«성과» 묶음 `ReadField`)과 같은 모양: 라벨 위 · 값 아래. */
function ReadField({ label, value, testId, empty = !String(value ?? '').trim(), full = false }) {
  return (
    <div className={`admin-emp-field${full ? ' is-full' : ''}`} data-testid={testId}>
      <span className="admin-emp-field-label">{label}</span>
      <span className={`msc-pair-value${empty ? ' is-empty' : ''}`}>{value}</span>
    </div>
  );
}

/**
 * 휴가 이력 창 — 그 사람의 휴가 신청(조회 전용 · 추가 · 삭제 없음 · admin-spec §3.2.10 표 «휴가 이력»).
 * 틀은 같은 페이지 «보상 이력» 창(`adm-shell` + `RosterTable framed`)과 같고 폭만 880 이다(`admin-emp-leave-shell`) —
 * 720 에서는 긴 유형 이름 · 승인자 줄에 밀려 «기간»이 세 줄 · «일수»가 두 줄로 꺾였다(pivit-work PW-2817 11-16 되돌림 · 커트 ② 안).
 * 열 폭을 고정하고 기간 날짜 · 일수는 줄바꿈 없이, 반차 · 시간 단위 표시(`periodUnit`)만 날짜 아래 작은 글로 둔다.
 * 일수 아래 `amountNote` 는 낸 때의 1일이 지금 1일과 다를 때의 «1일 8시간 기준»(pivit-work PW-3796 · 기획 S179 ⑤ — 내 휴가 신청 내역과 같은 글).
 * 아래 줄은 안내 문장 «아래»에 [휴가 현황 열기](admin-spec §3.2.10 · 기획 시안 marginTop 8 = Stack md).
 */
function LeaveHistoryModal({ requests, labels, onClose, onOpenOverview }) {
  const L = labels || {};
  return (
    <ModalShell
      title={L.modalTitle}
      titleId="member-leave-history-title"
      closeLabel={L.close}
      onClose={onClose}
      zIndex={1000}
      className="adm-shell admin-emp-sal-shell admin-emp-leave-shell"
      bodyClassName="adm-shell-body admin-emp-sal-body"
      testId="member-leave-history-modal"
      footer={
        <Stack gap="md" className="admin-emp-leave-foot" testId="member-leave-history-footer">
          <span className="admin-emp-manager-note">{L.modalNote}</span>
          {onOpenOverview && (
            <Button variant="secondary" size="sm" onClick={onOpenOverview} data-testid="member-leave-history-open-overview">
              {L.openOverview}
              <IconChevronRight size={14} />
            </Button>
          )}
        </Stack>
      }
    >
      {requests.length === 0 ? (
        // 빈 안내는 바탕 없이 가운데 옅은 글 — 같은 페이지 «지급된 자산이 없습니다»와 같은 모양(pivit-work PW-2983 ⑤ 시안 F)
        <div className="admin-emp-detail-empty" data-testid="member-leave-history-empty">{L.empty}</div>
      ) : (
        <RosterTable
          framed
          fixed
          rows={requests}
          rowKey={(r) => r.id}
          testId="member-leave-history-table"
          columns={[
            { key: 'type', header: L.colType, render: (r) => r.typeName },
            {
              key: 'period',
              header: L.colPeriod,
              width: 180,
              render: (r) => (
                <>
                  <span className="admin-emp-leave-period">{r.period}</span>
                  {r.periodUnit && <span className="admin-emp-leave-period-unit">{r.periodUnit}</span>}
                </>
              ),
            },
            {
              key: 'amount',
              header: L.colAmount,
              align: 'right',
              width: 116,
              cellProps: { className: 'admin-emp-leave-amount' },
              render: (r) => (
                <>
                  {r.amount}
                  {r.amountNote && <span className="admin-emp-leave-amount-note">{r.amountNote}</span>}
                </>
              ),
            },
            {
              key: 'status',
              header: L.colStatus,
              width: 124,
              render: (r) => <StatusBadge look="text" className="admin-pill" tone={r.statusTone || 'neutral'}>{r.statusLabel}</StatusBadge>,
            },
            { key: 'approver', header: L.colApprover, width: 220, render: (r) => r.approver || '' },
          ]}
        />
      )}
    </ModalShell>
  );
}

/**
 * 근태 두 줄이 보이나 — 불러오는 중 · 실패면 자리를 두고, 받은 값이 없으면(서버가 «줄 없음» — 상품을 안 씀 · 섹션 꺼짐) 그리지 않는다.
 * @param {{ state?: { status: string, view: object|null } } | null | undefined} attendance
 */
function attendanceShown(attendance) {
  const st = attendance?.state;
  if (!st || st.status === 'idle') return false;
  if (st.status === 'ready') return Boolean(st.view);
  return true;
}

/** 실패 줄 — «불러오지 못했어요 [다시 시도]» 한 줄 · 흰 보조 버튼(같은 페이지 [자산 지급]) · 아래 안내와 띄움(pivit-work PW-2983 ⑤ 시안 C) */
function FailRow({ text, retryLabel, onRetry, testId }) {
  return (
    <div className="lv-mls-err" data-testid={`${testId}-error`}>
      <span className="admin-emp-status-date-note is-error" role="alert">{text}</span>
      {onRetry && (
        <Button variant="secondary" size="sm" onClick={onRetry} data-testid={`${testId}-retry`}>{retryLabel}</Button>
      )}
    </div>
  );
}

/**
 * 구성원 상세 «근무·고용» 탭 «근태·휴가» 묶음 (pivit-work PW-2817 · admin-spec §3.2.10 «PW-2817» ·
 * screen-admin-employees-detail.policy.md v1.1). 휴가 애드온이 켜진 회사 · 출퇴근 상품이 켜진 회사에서 호스트가 그린다. 읽기 전용 —
 * [수정] 중에도 같은 모습이다.
 *
 * 휴가 세 칸(휴가 사용일수 · 남은 연차 · 사용 가능 휴가)은 셋 다 연차이고 글자는 호스트가 «N일 N시간»으로 만들어 준다.
 * 병가는 두지 않는다. 불러오는 중은 세 칸 자리 회색 블록 · 실패는 세 칸 빈칸 + 안내 + [다시 시도](이 묶음만).
 *
 * 근태 두 줄(pivit-work PW-3747 · admin-spec §3.2.10 «PW-3747» · TC-ADM-835) — `attendance` 를 받았을 때만. 휴가 칸 앞에
 * 같은 읽기 칸으로 «총 근무 시간 (이번 달)» · «초과 근무 시간 (이번 달)»(글자는 호스트가 만든다), 잠긴 사람(직급 역전)은 두 값 자리에
 * «열람 권한 없음»이고 버튼이 없다. [근태 기록 ›]은 제목 줄 오른쪽 — 옆 [휴가 이력 (N) ›]과 같은 버튼. 휴가와 따로 불러오고 따로 실패한다.
 * `state`(휴가)를 안 받으면 휴가 칸 · 안내 · [휴가 이력]이 없다(근태만 켠 회사).
 *
 * 모양 — «HR 기록» 탭 «성과» 묶음(MemberPerformanceSection)과 같은 머리 · 읽기 칸 · 실패 줄 · 회색 줄.
 *
 * @param {{ status: 'idle'|'loading'|'ready'|'error', view: { used: string, remaining: string, available: string, archivedNote?: string|null,
 *   requests: Array<{ id: string, typeName: string, period: string, periodUnit?: string|null, amount: string, amountNote?: string|null, statusLabel: string,
 *   statusTone?: 'warning'|'success'|'neutral', approver: string|null }> } | null } | null} props.state 휴가 — 없으면 휴가 칸이 없다
 * @param {{ state: { status: 'idle'|'loading'|'ready'|'error', view: { locked: boolean, total?: string, overtime?: string } | null },
 *   onRetry?: () => void, onOpenRecords?: () => void } | null} [props.attendance] 근태 두 줄 — 없으면 줄이 없다
 * @param {(go: () => void) => void} [props.guardMove] 수정 중 바꾼 값이 있으면 확인 창을 거쳐 이동한다
 */
export default function MemberLeaveSection({ state, labels, onRetry, onOpenOverview, guardMove, attendance }) {
  const L = labels || {};
  const [historyOpen, setHistoryOpen] = useState(false);
  const leaveOn = Boolean(state);
  const view = state?.status === 'ready' ? state.view : null;
  const failed = state?.status === 'error';
  const leaveLoading = leaveOn && !view && !failed;
  const dash = '\u00a0'; // 값을 못 받은 칸 — 비우되 줄 높이는 지킨다
  const requests = view?.requests || [];
  /* 휴가 기록을 따로 보관으로 옮긴 퇴사자 — 세 칸 · [휴가 이력] · 회색 줄 대신 한 줄 (pivit-work PW-4269 · admin-spec §3.2.10) */
  const archivedNote = view?.archivedNote || null;
  const attOn = attendanceShown(attendance);
  const attState = attendance?.state;
  const attView = attState?.status === 'ready' ? attState.view : null;
  const attFailed = attOn && attState?.status === 'error';
  const attLoading = attOn && !attView && !attFailed;
  const attLocked = Boolean(attView?.locked);
  if (!leaveOn && !attOn) return null;
  const attValue = (v) => (attLocked ? (
    <><IconLock size={12} /> {L.attendanceLocked}</>
  ) : attView ? v : dash);
  const openRecords = attView && !attLocked && attendance?.onOpenRecords
    ? () => (guardMove ? guardMove(attendance.onOpenRecords) : attendance.onOpenRecords())
    : null;
  const body = (
    <Stack gap="lg">
      {(attLoading || leaveLoading) && (
        <SkeletonList count={2} height={44} aria-label={L.loading} data-testid={leaveLoading ? 'employees-detail-leave-loading' : 'employees-detail-attendance-loading'} />
      )}
      {((attOn && !attLoading) || (leaveOn && !leaveLoading && !archivedNote)) && (
        <div className="admin-emp-detail-read-grid">
          {attOn && !attLoading && (
            <>
              <ReadField label={L.attendanceTotal} value={attValue(attView?.total)} empty={!attView} testId="employees-detail-attendance-total" />
              <ReadField label={L.attendanceOvertime} value={attValue(attView?.overtime)} empty={!attView} testId="employees-detail-attendance-overtime" />
            </>
          )}
          {leaveOn && !leaveLoading && !archivedNote && (
            <>
              <ReadField label={L.used} value={view ? view.used : dash} testId="employees-detail-leave-used" />
              <ReadField label={L.remaining} value={view ? view.remaining : dash} testId="employees-detail-leave-remaining" />
              <ReadField label={L.available} value={view ? view.available : dash} testId="employees-detail-leave-available" />
            </>
          )}
        </div>
      )}
      {attFailed && (
        <FailRow text={L.attendanceLoadError} retryLabel={L.retry} onRetry={attendance?.onRetry} testId="employees-detail-attendance" />
      )}
      {failed && <FailRow text={L.loadError} retryLabel={L.retry} onRetry={onRetry} testId="employees-detail-leave" />}
      {archivedNote && <ArchivedNote text={archivedNote} testId="employees-detail-leave-archived" />}
      {leaveOn && !leaveLoading && !archivedNote && <DetailNoteLines text={L.note} testId="employees-detail-leave-note" />}
    </Stack>
  );
  return (
    // lv-mls — [수정] 중에도 읽기와 같은 모습(흰 카드 · 이름표 옆 값 · 제목 옆 «조회 전용»)을 지키는 이름표(leave.css · pivit-work PW-2983 ⑤ 시안 B)
    <div className="lv-mls" data-testid="employees-detail-leave">
      <div className="admin-emp-section-head">
        <SectionLabel>{L.section}</SectionLabel>
        <StatusBadge tone="neutral" className="admin-pill" data-testid="employees-detail-leave-tag">{L.readOnlyTag}</StatusBadge>
        {/* [근태 기록 ›] · [휴가 이력 (N) ›]은 묶음 제목 줄 오른쪽(PW-2895 시안) — 불러온 뒤에만 */}
        {(openRecords || (view && !failed && !archivedNote)) && (
          <div className="admin-emp-section-head-actions">
            {openRecords && (
              <Button variant="secondary" size="sm" onClick={openRecords} data-testid="employees-detail-attendance-open">
                {L.attendanceOpen}
                <IconChevronRight size={14} />
              </Button>
            )}
            {view && !failed && !archivedNote && (
              <Button variant="secondary" size="sm" onClick={() => setHistoryOpen(true)} data-testid="employees-detail-leave-history">
                {fill(L.history, { count: requests.length })}
                <IconChevronRight size={14} />
              </Button>
            )}
          </div>
        )}
      </div>
      {body}
      {historyOpen && view && (
        <LeaveHistoryModal
          requests={view.requests || []}
          labels={L}
          onClose={() => setHistoryOpen(false)}
          onOpenOverview={
            onOpenOverview
              ? () => {
                  const go = () => {
                    setHistoryOpen(false);
                    onOpenOverview();
                  };
                  if (guardMove) guardMove(go);
                  else go();
                }
              : undefined
          }
        />
      )}
    </div>
  );
}
