import { useMemo, useState } from 'react';
import EvalPageEmpty from './EvalPageEmpty.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Stack from '../shared/Stack.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import { ChevronRightIcon } from './evalIcons.jsx';
import Button from '../shared/Button.jsx';
import { FieldInfo } from './evalFieldMeta.jsx';
import { MODE_KEY, REMOVED, isKept, fill, canRemove } from './evalPeerConfirmModel.js';
import EvalPeerConfirmWho from './EvalPeerConfirmWho.jsx';
import EvalPeerConfirmSearch from './EvalPeerConfirmSearch.jsx';
import EvalPeerConfirmPanelGroup from './EvalPeerConfirmPanelGroup.jsx';
import EvalPeerConfirmSearchBar from './EvalPeerConfirmSearchBar.jsx';
import EvalShellHeadTools from './EvalShellHeadTools.jsx';

/**
 * EvalCyclePeerConfirmCanvas — 동료 리뷰어 확정 (리더 게이트, 신규).
 *
 * 피평가자별 추천 동료 리뷰어 목록을 검토·가감하고 최종 확정→발송하는 순수 컴포넌트.
 * groups/candidates + 콜백(onAddNominee/onRemoveNominee/onConfirm)을 받아 렌더.
 *
 * [PW-561] 피평가자 카드는 아코디언이다(리더 정책 §6.3.0) — 기본 접힘, 머리(이름·확정 대상 수·확정 버튼)는
 * 접혀도 보인다. 머리를 누르면 펼치고, 목록 위 「전체 펼치기/접기」로 한꺼번에 바꾼다. 접힘 상태는 화면에만 있다.
 *
 * [PW-1945] `group.peerOff === 'small_team'` 이면 그 팀원은 이 사이클에서 동료 리뷰를 받지 않는다 — 카드에 안내만
 *   (`peerOffTitle`·`peerOffSub`)과 `peerOffNotTarget` 을 두고 추가·채택·확정 버튼을 그리지 않는다.
 *
 * [PW-1769] 확정 뒤 동료 줄(§6.4.1) — 딱지는 제출 완료 / 작성 중(`n.drafting`) / 미제출 셋이다. `n.remindable` 인
 *   줄에 「리마인더」(`onRemind(assignmentId)`), `n.reminded` 인 줄은 같은 자리에 누를 수 없는 「리마인더 발송됨」.
 *   판정(24시간·단계)은 서버 몫이다 — 캔버스는 값대로 그리기만 한다.
 *
 * [PW-2179] 확정 카드의 요청 상태(리더 정책 §6.4-A · §6.4.1) — `group.requestState` 가
 *   `pending`(지정 단계 확정 — 요청은 동료 리뷰 단계가 시작될 때) 이면 머리 `confirmedPending` · `requestPendingHint`,
 *   `not_sent`(동료 리뷰 마감 뒤 확정) 이면 `confirmedPending` · `requestNotSentHint`, `sent` 이면 종전대로
 *   `confirmedBadge` · 제출 M/N 에 `group.requestSentAtText` 가 있으면 `requestSentAt`(발송 {시각})을 잇는다.
 *   값이 없으면(옛 응답) `sent` 로 본다. 동료 줄은 `n.requestState` 가 `pending` 이면 «요청 전», `not_sent` 이면
 *   «요청 안 함» 딱지이고 리마인더를 두지 않는다 — 요청보다 리마인더가 먼저 가지 않는다. 판정은 서버 몫이다.
 *
 * [PW-561] `group.nominationChanged` 이면 머리에 「지정이 변경되었습니다」(§6.3.3). 판정은 서버 몫이다.
 *   - 그 카드를 펼치면 `onSeen(evaluateeId)` 를 부른다 — 상위가 서버에 «봤다»를 알리고 다시 읽는다.
 *   - 표시가 붙은 채 **접힌** 카드의 확정 버튼은 확정하지 않고 카드를 펼치며 안내를 띄운다.
 */

const DEFAULT_LABELS = {
  title: '동료 리뷰어 확정',
  // 리더 정책 §6.0-A — 전용 화면 상단 복귀 버튼(PW-1469). `onBack` 이 없으면 그리지 않는다.
  back: '팀 평가 관리',
  // PW-2654 — 제목 아래는 지금 할 일에 걸리는 한 문장(앱은 단계 안내를 넘긴다). 비면 그리지 않는다.
  subtitle: '',
  // PW-2654 — 추천 출처·제외 규칙은 제목 옆 ⓘ (커트 11-09 시안).
  // PW-2891 — 빈 줄로 덩어리를 나누고, 덩어리 안 둘째 줄부터는 그 문장 아래 옅은 보충 줄이다(TitleTip).
  titleTip: 'AI·본인·HR이 추천한 동료 리뷰어를 검토하고, 가감 후 최종 확정하세요.',
  // 리더 정책 §6.0 — 동료 리뷰 = 피드백 전용. PW-2654 — 늘 보이는 배너가 아니라 제목 옆 ⓘ (leader.policy §6.0 덧붙임 · David 11-09).
  feedbackOnlyNotice: '',
  emptyTitle: '확정할 대상이 없습니다',
  emptySub: '피평가자별 동료 리뷰어 후보를 추가해 주세요.',
  // PW-1227 — 후보가 0명인 카드. 추천이 없어도 리더가 직접 넣을 수 있다고 알린다.
  noNominees: '아직 지명된 동료 리뷰어가 없습니다.',
  nominees: '확정 대상 {{count}}명',
  confirmedBadge: '✓ 확정 · {{count}}명에게 발송됨',
  confirm: '최종 확정 후 발송',
  // PW-1945 — 팀이 3명 미만이라 이 사이클에서 동료 리뷰를 받지 않는 팀원 카드(리더 정책 §6 엣지).
  peerOffNotTarget: '확정 대상 아님',
  peerOffTitle: '팀 인원이 3명 미만이라 이번 평가에서는 동료 리뷰를 받지 않습니다',
  peerOffSub:
    '이 팀원에게는 동료 리뷰어를 추가하거나 확정하지 않습니다. 사이클을 열 때 정해진 판정이라 이 화면에서 바꿀 수 없습니다.',
  peerOffBySetting: '평가 설정에 따라 이번 평가에서는 동료 리뷰를 받지 않습니다',
  nominationChanged: '지정이 변경되었습니다',
  nominationChangedConfirmHint: '지정이 변경되었습니다. 목록을 확인한 뒤 확정해 주세요.',
  evaluateeCount: '피평가자 {{count}}명',
  expandAll: '전체 펼치기',
  collapseAll: '전체 접기',
  addPlaceholder: '+ 동료 리뷰어 직접 추가',
  // §6.3.2 조직 + 이름(한글·영문) 검색 — 2글자 이상, 최대 10건
  searchDeptAll: '전체 조직',
  searchDeptPlaceholder: '조직 이름으로 찾기',
  searchDeptEmpty: '일치하는 조직이 없습니다',
  searchPlaceholder: '이름 (한글·영문)',
  searchHint: '이름을 2글자 이상 입력하세요.',
  searchEmpty: '일치하는 구성원이 없습니다.',
  searchAdd: '추가',
  // §6.3.0·§6.4.1 확정 뒤 진행 추적
  submittedProgress: '제출 {{done}}/{{total}}',
  // PW-2179 §6.4.1 — 요청이 아직 안 간 확정 카드 머리와 동료 줄
  confirmedPending: '✓ 확정 · {{count}}명',
  requestPendingHint: '동료 리뷰가 시작되면 요청이 갑니다',
  requestNotSentHint: '동료 리뷰 기간이 끝나 요청이 가지 않습니다',
  requestSentAt: '발송 {{time}}',
  statusNotRequested: '요청 전',
  statusNotSent: '요청 안 함',
  allSubmitted: '제출 완료',
  statusNotSubmitted: '미제출',
  // PW-1769 §6.4.1 — 임시저장은 했고 아직 안 냈다.
  statusDrafting: '작성 중',
  remind: '리마인더',
  remindSent: '리마인더 발송됨',
  remindSentHint: '24시간이 지나면 다시 보낼 수 있습니다',
  // §6.3.1 자발적 신청 — 출처 배지 · 카드 머리 대기 배지
  modeUnsolicited: '자발적',
  unsolicitedPending: '자발적 리뷰 {{count}}건 채택 대기',
  remove: '제외',
  restore: '복원',
  modeAiRecommend: 'AI 추천',
  modeSelfSelect: '본인 지명',
  modeLeaderAssign: '리더 추가',
  modeHrAssign: 'HR 지정',
  /** PW-1946 — AI 추천이 빈 사람에게 같은 팀에서 넣은 후보. */
  modeOrgChart: '조직도 기반 추천',
  statusAssigned: '대기',
  statusCompleted: '제출 완료',
  statusLeaderApproved: '확정',
  statusLeaderReviewing: '검토 중',
  statusLeaderRejected: '제외됨',
  statusPendingLeaderReview: '채택 대기',
  statusDeclined: '제외됨',
  /** PW-1845 — 리뷰어가 퇴사해 빠졌다(인사담당자가 대체 리뷰어를 넣으면 «대체됨»). */
  statusReviewerResigned: '퇴사로 빠짐',
  statusResignedReplaced: '퇴사로 대체됨',
  // F3 자발적 리뷰 채택 대기
  unsolicitedTitle: '자발적 리뷰 채택 대기',
  unsolicitedSub: '팀원이 직접 신청한 동료 리뷰입니다. 채택하면 리뷰어에게 작성 요청이 발송됩니다.',
  unsolicitedBadge: '자발적',
  volunteerArrow: '리뷰 대상',
  reasonLabel: '신청 사유',
  adopt: '채택',
  reject: '제외',
  // 2026-12-09 `layout="panel"` — 채택 전 자발적 신청 줄의 손잡이 앞 안내(시안 «리뷰 의사 있음»). 비면 그리지 않는다.
  pendingIntent: '',
  // `layout="panel"` 표 머리
  colEvaluatee: '피평가자',
  colConfirm: '확정 대상',
  // panel 맨 위 «동료 검색» 줄(EvalPeerConfirmSearchBar) — 라벨이 비면 줄이 없다(2026-12-09)
  searchBarLabel: '',
  searchBarDeptAll: '',
  searchBarPlaceholder: '',
  searchBarReset: '',
  searchBarHint: '',
};

const STATUS_KEY = {
  assigned: 'statusAssigned',
  completed: 'statusCompleted',
  leader_reviewing: 'statusLeaderReviewing',
  leader_approved: 'statusLeaderApproved',
  leader_rejected: 'statusLeaderRejected',
  pending_leader_review: 'statusPendingLeaderReview',
  declined: 'statusDeclined',
  reviewer_resigned: 'statusReviewerResigned',
  resigned_replaced: 'statusResignedReplaced',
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
/* §6.3 리더 직접 추가 검색(조직 + 이름 AND)은 EvalPeerConfirmSearch.jsx — 2026-12-09 파일당 부품 하나로 뗌 */


function PeerGroupCard({
  group,
  candidates,
  labels: L,
  expanded,
  onToggle,
  onAddNominee,
  onRemoveNominee,
  onRestoreNominee,
  onConfirm,
  onRemind,
  adoptableIds,
  onAdopt,
  onReject,
  /** 2026-12-09 `layout="panel"` — 카드가 아니라 패널 안 줄(시안 screens/eval/peer-confirm.html). */
  panel = false,
  /** 읽기만 — 확정 · 추가 · 제외 · 복원 · 리마인더 · 채택 버튼이 없다(명단과 상태는 그대로). */
  readOnly = false,
  /** panel 에서 이 줄의 확정 버튼을 주 버튼으로(시안: 첫 피평가자만 primary, 나머지 secondary). */
  primaryConfirm = true,
}) {
  const [confirmHint, setConfirmHint] = useState(false);
  const [adding, setAdding] = useState(false);
  const keptCount = group.nominees.filter(isKept).length;
  // §6.3.0 제출 진척 = 확정 명단 중 낸 사람. §6.4.1 전원 제출이면 「제출 완료」.
  const submittedCount = group.nominees.filter((n) => n.status === 'completed').length;
  const requestState = group.requestState ?? 'sent';
  const allSubmitted =
    group.confirmed && requestState === 'sent' && keptCount > 0 && submittedCount === keptCount;
  // §6.3.1 · §6.4-B 아직 채택하지 않은 자발적 신청 — 확정 뒤에도 접혀 있어도 머리에서 보이게 센다.
  const pendingCount = group.nominees.filter((n) => n.status === 'pending_leader_review').length;
  // §6.4.1 — 확정 뒤에는 확정 명단만 보인다(뺀 후보는 숨긴다).
  const shown = group.confirmed
    ? group.nominees.filter((n) => !REMOVED.has(n.status))
    : group.nominees;
  const takenIds = new Set([
    group.evaluatee.id,
    ...group.nominees.map((n) => n.evaluator.id),
  ]);
  const addable = candidates.filter((c) => !takenIds.has(c.id));
  const changed = !group.confirmed && !!group.nominationChanged;

  // §6.3.3 — 표시가 붙은 채 접힌 카드는 확정하지 않고 펼친다. 펼친 뒤에는 종전대로 확정한다.
  const confirm = (e) => {
    e.stopPropagation();
    if (changed && !expanded) {
      setConfirmHint(true);
      onToggle(true);
      return;
    }
    setConfirmHint(false);
    onConfirm(group.evaluatee.id);
  };

  // [PW-1945 · 리더 정책 §6 엣지 · spec §4.1.1-K K-4·K-5] 팀이 3명 미만이라 이 사이클에서 동료 리뷰를 받지
  // 않는 팀원 — 안내만 두고 추가·채택·확정을 그리지 않는다(확정 대상이 아니다). 판정은 오픈 때 서버가 내렸다.
  const off = group.peerOff === 'cycle_setting'
    ? { title: L.peerOffBySetting, sub: null }
    : { title: L.peerOffTitle, sub: L.peerOffSub };
  if (group.peerOff && panel) {
    // 시안 .pc-off — 이름 줄 오른쪽 «확정 대상 아님», 아래 굵은 문장 + 옅은 까닭(ⓘ 아님, 늘 보인다)
    return (
      <section className="evp-group evp-off-row" data-testid="evp-group">
        <div className="evp-off-head">
          <EvalPeerConfirmWho name={group.evaluatee.name || group.evaluatee.id} job={group.evaluatee.job} />
          <span className="evts-role" data-testid="evp-peer-off-badge">{L.peerOffNotTarget}</span>
        </div>
        <strong className="evp-off-title" data-testid="evp-peer-off">{off.title}</strong>
        {off.sub && <span className="evts-role is-wrap">{off.sub}</span>}
      </section>
    );
  }
  if (group.peerOff) {
    return (
      <section className="evc-card evp-group" data-testid="evp-group">
        <div className="evc-card-head evp-group-head">
          <h3 className="evc-card-name">{group.evaluatee.name || group.evaluatee.id}</h3>
          {group.evaluatee.job && <span className="evp-nominee-job">{group.evaluatee.job}</span>}
          <span className="evc-pending" data-testid="evp-peer-off-badge">{L.peerOffNotTarget}</span>
        </div>
        {/* PW-2654 — 굵은 문장만 늘 보이고, 왜 바꿀 수 없는지는 옆 ⓘ (커트 11-09 시안). */}
        <div className="evc-wiz-soft-warn evp-peer-off" data-testid="evp-peer-off">
          <strong>{off.title}</strong>
          {off.sub && <FieldInfo description={off.sub} />}
        </div>
      </section>
    );
  }

  if (panel) {
    return (
      <EvalPeerConfirmPanelGroup
        group={group}
        L={L}
        expanded={expanded}
        onToggle={onToggle}
        shown={shown}
        keptCount={keptCount}
        submittedCount={submittedCount}
        requestState={requestState}
        allSubmitted={allSubmitted}
        pendingCount={pendingCount}
        changed={changed}
        confirm={confirm}
        confirmHint={confirmHint}
        primaryConfirm={primaryConfirm}
        adoptableIds={adoptableIds}
        onAdopt={onAdopt}
        onReject={onReject}
        onRemoveNominee={onRemoveNominee}
        onRestoreNominee={onRestoreNominee}
        onRemind={onRemind}
        addable={addable}
        adding={adding}
        setAdding={setAdding}
        onAddNominee={onAddNominee}
        readOnly={readOnly}
      />
    );
  }

  return (
    <section className={`evc-card evp-group${expanded ? ' is-open' : ''}`} data-testid="evp-group">
      <div className="evc-card-head evp-group-head" onClick={() => onToggle(!expanded)}>
        <button
          type="button"
          className="evp-toggle"
          aria-expanded={expanded}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(!expanded);
          }}
          data-testid="evp-toggle"
        >
          <span className="evp-chevron" aria-hidden="true">
            <ChevronRightIcon size={16} />
          </span>
          <h3 className="evc-card-name">{group.evaluatee.name || group.evaluatee.id}</h3>
          {group.evaluatee.job && <span className="evp-nominee-job">{group.evaluatee.job}</span>}
        </button>
        {pendingCount > 0 && (
          <StatusBadge className="evc-status-badge evp-unsol-pending" data-testid="evp-unsol-pending">
            {fill(L.unsolicitedPending, { count: pendingCount })}
          </StatusBadge>
        )}
        {changed && (
          <StatusBadge className="evc-status-badge evp-changed" data-testid="evp-changed">
            {L.nominationChanged}
          </StatusBadge>
        )}
        {group.confirmed ? (
          <>
            <StatusBadge className="evc-status-badge tone-success" data-testid="evp-confirmed">
              {requestState === 'sent' ? (
                <>
                  {fill(L.confirmedBadge, { count: keptCount })} ·{' '}
                  {fill(L.submittedProgress, { done: submittedCount, total: keptCount })}
                  {group.requestSentAtText && <> · {fill(L.requestSentAt, { time: group.requestSentAtText })}</>}
                </>
              ) : (
                <>
                  {fill(L.confirmedPending, { count: keptCount })} ·{' '}
                  {requestState === 'not_sent' ? L.requestNotSentHint : L.requestPendingHint}
                </>
              )}
            </StatusBadge>
            {allSubmitted && (
              <StatusBadge className="evc-status-badge tone-success" data-testid="evp-all-submitted">
                {L.allSubmitted}
              </StatusBadge>
            )}
          </>
        ) : (
          <>
            <span className="evc-pending">
              {fill(L.nominees, { count: keptCount })}
            </span>
            {!readOnly && (
              <button
                type="button"
                className="evc-btn is-primary evp-head-confirm"
                disabled={keptCount === 0}
                onClick={confirm}
                data-testid="evp-confirm"
              >
                {L.confirm}
              </button>
            )}
          </>
        )}
      </div>

      {confirmHint && !group.confirmed && (
        <p className="evp-changed-hint" role="alert" data-testid="evp-changed-hint">
          {L.nominationChangedConfirmHint}
        </p>
      )}

      {expanded && (
        <>
          <div className="evp-nominees">
            {group.nominees.length === 0 && !group.confirmed && (
              <p className="evc-empty-sub" data-testid="evp-no-nominees">{L.noNominees}</p>
            )}
            {shown.map((n) => {
              const pending = n.status === 'pending_leader_review';
              // §6.4.1 확정 뒤에는 동료별 진행을 보인다 — 제출 완료(초록) / 작성 중(주황) / 미제출(회색).
              // PW-2179 — 요청이 아직 안 갔으면 «미제출»이 아니라 «요청 전»·«요청 안 함»(§6.4.1).
              const notRequested = n.requestState === 'pending' || n.requestState === 'not_sent';
              const statusText = group.confirmed
                ? notRequested
                  ? n.requestState === 'pending' ? L.statusNotRequested : L.statusNotSent
                  : n.status === 'completed'
                    ? L.statusCompleted
                    : n.drafting ? L.statusDrafting : L.statusNotSubmitted
                : (L[STATUS_KEY[n.status]] ?? n.status);
              const statusTone = group.confirmed
                ? notRequested ? 'neutral' : n.status === 'completed' ? 'success' : n.drafting ? 'warn' : 'neutral'
                : n.status === 'leader_approved' ? 'success' : 'neutral';
              return (
              <div
                className={`evp-nominee${REMOVED.has(n.status) ? ' is-removed' : ''}${pending ? ' is-pending-unsolicited' : ''}`}
                key={n.id}
                data-testid="evp-nominee"
              >
                <span className="evp-nominee-name">{n.evaluator.name || n.evaluator.id}</span>
                {n.evaluator.job && <span className="evp-nominee-job">{n.evaluator.job}</span>}
                {/* PW-1375 — «AI 추천» 근거(함께한 회의 N회 등)는 표시에 마우스를 올리면 뜬다 */}
                <StatusBadge
                  className={`evc-type-badge${n.assignMode === 'unsolicited' ? ' evp-unsolicited-badge' : ''}`}
                  title={n.evidenceText}
                >
                  {L[MODE_KEY[n.assignMode]] ?? n.assignMode}
                </StatusBadge>
                {/* §6.4-B 확정 뒤 채택 대기 행에는 제출 상태 배지를 두지 않는다 */}
                {!(group.confirmed && pending) && (
                  <StatusBadge className={`evc-status-badge tone-${statusTone}`}>
                    {statusText}
                  </StatusBadge>
                )}
                {/* §6.3.1 자발적 신청은 「채택」 — 이 리더가 채택할 수 있는 신청(대기열에 있는 것)만 · §6.4-B 확정 뒤에도 */}
                {pending && adoptableIds?.has(n.id) && (
                  <>
                    <button type="button" className="evc-btn is-ghost" onClick={() => onReject?.(n.id)} data-testid="evp-row-reject">
                      {L.reject}
                    </button>
                    <button type="button" className="evc-btn is-primary" onClick={() => onAdopt?.(n.id)} data-testid="evp-row-adopt">
                      {L.adopt}
                    </button>
                  </>
                )}
                {!readOnly && !group.confirmed && canRemove(n) && (
                  <button
                    type="button"
                    className="evp-remove"
                    onClick={() => onRemoveNominee(n.id)}
                    aria-label={L.remove}
                    data-testid="evp-remove"
                  >
                    ✕
                  </button>
                )}
                {/* PW-1769 §6.4.1 — 안 낸 동료에게 리마인더. 보낸 뒤 24시간은 같은 자리에 누를 수 없는 「발송됨」. */}
                {group.confirmed && onRemind && !pending && !notRequested && n.status !== 'completed' && (n.reminded || n.remindable) && (
                  <button
                    type="button"
                    className="evc-btn is-ghost is-sm"
                    disabled={!!n.reminded}
                    title={n.reminded ? L.remindSentHint : undefined}
                    onClick={() => onRemind(n.id)}
                    data-testid="evp-remind"
                  >
                    {n.reminded ? L.remindSent : L.remind}
                  </button>
                )}
                {!group.confirmed && n.status === 'leader_rejected' && onRestoreNominee && (
                  <button
                    type="button"
                    className="evc-btn is-ghost"
                    onClick={() => onRestoreNominee(n.id)}
                    data-testid="evp-restore"
                  >
                    {L.restore}
                  </button>
                )}
              </div>
              );
            })}
          </div>

          {!readOnly && !group.confirmed && addable.length > 0 && (
            <div className="evc-card-actions">
              {adding ? (
                <EvalPeerConfirmSearch addable={addable} L={L} onPick={(id) => onAddNominee(group.evaluatee.id, id)} />
              ) : (
                <button type="button" className="evc-btn is-ghost" onClick={() => setAdding(true)} data-testid="evp-add-open">
                  {L.addPlaceholder}
                </button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

/* `layout="panel"` 의 피평가자 한 덩어리는 EvalPeerConfirmPanelGroup.jsx, 사람 칸은 EvalPeerConfirmWho.jsx
   — 2026-12-09 파일당 부품 하나로 뗌 */

function UnsolicitedSection({ items, L, onAdopt, onReject, readOnly = false }) {
  if (!items || items.length === 0) return null;
  return (
    <section className="evc-card" data-testid="evp-unsolicited">
      <div className="evc-card-head">
        <h3 className="evc-card-name">{L.unsolicitedTitle}</h3>
        <StatusBadge className="evc-status-badge tone-warn">{items.length}</StatusBadge>
      </div>
      <p className="evc-empty-sub">{L.unsolicitedSub}</p>
      <div className="evp-nominees">
        {items.map((r) => (
          <div key={r.id} className="evp-unsol-row" data-testid={`evp-unsol-${r.id}`}>
            <div className="evp-unsol-head">
              <span className="evp-nominee-name">{r.volunteer?.name || r.volunteer?.id}</span>
              <StatusBadge className="evc-type-badge">{L.unsolicitedBadge}</StatusBadge>
              <span className="evp-unsol-target">{L.volunteerArrow}: {r.evaluatee?.name || r.evaluatee?.id}</span>
            </div>
            {r.requestReason && (
              <p className="evp-unsol-reason"><b>{L.reasonLabel}</b> · {r.requestReason}</p>
            )}
            {!readOnly && (
              <div className="evc-card-buttons">
                <button type="button" className="evc-btn is-ghost" onClick={() => onReject(r.id)} data-testid={`evp-reject-${r.id}`}>
                  {L.reject}
                </button>
                <button type="button" className="evc-btn is-primary" onClick={() => onAdopt(r.id)} data-testid={`evp-adopt-${r.id}`}>
                  {L.adopt}
                </button>
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}


/**
 * PW-2891 — 제목 옆 ⓘ 말풍선. 여러 문장을 띄어쓰기로 이어 붙이면 280px 말풍선에 한 문단으로 흘러
 * 어디서 끊어 읽을지 안 보였다. 문장마다 덩어리로 나누고(기획서 eval-app.jsx 동료 리뷰어 확정 툴팁의 줄바꿈),
 * 덩어리 안 둘째 줄부터는 옅은 보충 줄로 그린다(커트 11-16 시안).
 * 글은 «빈 줄 = 덩어리 사이 · 줄바꿈 = 보충 줄»로 받는다 — 옛 판 캔버스가 받아도 말풍선이 줄바꿈을 그대로
 * 보여 주므로 앱과 판이 어긋나도 글이 깨지지 않는다. 읽기 프로그램에는 보충 줄을 괄호로 묶어 한 문장으로 읽힌다.
 */
function TitleTip({ texts }) {
  const blocks = texts
    .filter(Boolean)
    .flatMap((t) => String(t).split(/\n[ \t]*\n/))
    .map((b) => b.split('\n').map((l) => l.trim()).filter(Boolean))
    .filter((lines) => lines.length > 0);
  if (blocks.length === 0) return null;
  const label = blocks
    .map(([lead, ...notes]) => (notes.length ? `${lead} (${notes.join(' ')})` : lead))
    .join(' ');
  const content = (
    <span data-testid="evp-tip-body">
      {blocks.map(([lead, ...notes], i) => (
        <span key={i} className="evp-tip-block">
          {lead}
          {notes.map((n, j) => (
            <span key={j} className="evp-tip-note">{n}</span>
          ))}
        </span>
      ))}
    </span>
  );
  return <FieldInfo description={label} content={content} />;
}

export default function EvalCyclePeerConfirmCanvas({
  groups = [],
  candidates = [],
  unsolicited = [],
  labels: providedLabels,
  onAddNominee,
  onRemoveNominee,
  onRestoreNominee: restoreNominee,
  onConfirm,
  onRemind: remindNominee,
  onAdopt,
  onReject,
  onSeen: markSeen,
  /** 읽기만 — 맡은 팀원이 없는 회사 대표가 전사 명단을 본다(pivit-work PW-3583). 바꾸는 버튼이 없고 «봤다»도 남기지 않는다. */
  readOnly = false,
  // 리더 정책 §6.0-A — 「← 팀 평가 관리」. 셸 밖(단독 프리뷰)에서는 넘기지 않아 버튼이 없다.
  onBack,
  // 리더 정책 §6.2 — 상태를 다 받기 전에는 카드 자리에 스켈레톤(버튼이 눌리지 않게)
  loading = false,
  // 카드 목록 위에 끼우는 안내(앱이 그린다) — 예: 체험 AI 를 다 써 «AI 추천»을 건너뛰었다(PW-1394).
  // 캔버스가 화면에 고정돼 있어 밖에 두면 앱 위쪽 바 밑에 깔린다.
  notice = null,
  headNote = null,
  /**
   * 2026-12-09 — 'cards'(기본 · 종전 카드) | 'panel'(시안 design-agent screens/eval/peer-confirm.html: 전폭 패널 하나 ·
   * 피평가자 = 머리 줄, 펼치면 리뷰어 줄). panel 에서는 따로 선 «자발적 리뷰 신청 대기» 카드를 두지 않고,
   * 신청은 그 피평가자 줄 안에서 채택·제외한다(`unsolicited` 는 채택할 수 있는 신청 id 판정에만 쓴다).
   */
  layout = 'cards',
  /** panel — 패널 위 보는 사람 줄 { name, title, roleLabel }. 없으면 그리지 않는다. */
  viewer = null,
  /** 처음 펼쳐 둘 피평가자 id 들(기본 모두 접힘 · §6.3.0). */
  initialOpen = null,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  // §6.3.1 카드 안에서 채택·제외할 수 있는 신청 — 이 리더의 대기열에 든 것만(PW-931: 신청자의 조직장 몫)
  const adoptableIds = useMemo(() => new Set(readOnly ? [] : unsolicited.map((r) => r.id)), [unsolicited, readOnly]);
  const onRestoreNominee = readOnly ? undefined : restoreNominee;
  const onRemind = readOnly ? undefined : remindNominee;
  const onSeen = readOnly ? undefined : markSeen;
  // PW-3754 — 피평가자 카드에 대기 행으로 이미 보이는 신청은 위 묶음 상자에 다시 싣지 않는다(spec-eval-cycle §4.3.5 [F3]
  // «종전 대기 목록 섹션 → 카드 배지·대기 행»). 상자에는 이 화면에 카드가 없는 피평가자에 대한 신청만 남는다(신청자의 조직장 몫이라
  // 피평가자가 다른 리더 팀일 수 있다 · PW-931).
  const looseUnsolicited = useMemo(() => {
    const shown = new Set(groups.flatMap((g) => (g.nominees || []).map((n) => n.id)));
    return unsolicited.filter((r) => !shown.has(r.id));
  }, [groups, unsolicited]);
  // 접힘 상태는 화면에만 있다 — 서버에 남기지 않고, 다시 들어오면 접혀 있다(§6.3.0).
  const [open, setOpen] = useState(() => Object.fromEntries((initialOpen || []).map((id) => [id, true])));
  const setExpanded = (group, next) => {
    setOpen((prev) => ({ ...prev, [group.evaluatee.id]: next }));
    if (next && group.nominationChanged && !group.confirmed) onSeen?.(group.evaluatee.id);
  };
  const setAll = (next) => {
    setOpen(Object.fromEntries(groups.map((g) => [g.evaluatee.id, next])));
    if (next) {
      for (const g of groups) {
        if (g.nominationChanged && !g.confirmed && !open[g.evaluatee.id]) onSeen?.(g.evaluatee.id);
      }
    }
  };

  if (layout === 'panel') {
    const tools = groups.length > 0 && !loading;
    return (
      <div className="evc-root evts-root" data-layout="panel" data-testid="evp-root">
        {/* 시안 — «← 팀 평가 관리» 는 내비 머리 제목 줄 오른쪽 끝(셸 밖이면 본문 첫 줄 오른쪽) */}
        {onBack && (
          <EvalShellHeadTools>
            <Button variant="secondary" onClick={onBack} data-testid="evp-back">
              {L.back}
            </Button>
          </EvalShellHeadTools>
        )}
        {viewer && (
          <div className="evts-persona">
            <EvalPeerConfirmWho name={viewer.name} job={viewer.title} />
            {viewer.roleLabel && <span className="evts-role">{viewer.roleLabel}</span>}
          </div>
        )}
        {headNote}
        {notice}
        <section className="evts-panel">
          <div className="evts-panel-head">
            <h2 className="evts-panel-title evp-title">{L.title}</h2>
            {L.titleTip && <span className="evts-panel-meta evp-panel-meta">{L.titleTip}</span>}
            {tools && (
              <span className="evp-panel-tools">
                <span className="evts-role">{fill(L.evaluateeCount, { count: groups.length })}</span>
                <Button variant="ghost" size="sm" onClick={() => setAll(true)} data-testid="evp-expand-all">
                  {L.expandAll}
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setAll(false)} data-testid="evp-collapse-all">
                  {L.collapseAll}
                </Button>
              </span>
            )}
          </div>
          {(L.subtitle || L.feedbackOnlyNotice) && (
            <div className="evp-panel-notes">
              {L.subtitle && <p className="evp-panel-stage" data-testid="evp-subtitle">{L.subtitle}</p>}
              {L.feedbackOnlyNotice && <p className="evts-role is-wrap">{L.feedbackOnlyNotice}</p>}
            </div>
          )}
          {loading ? (
            <div className="evpa-loading" data-testid="evp-loading" aria-busy="true">
              <SkeletonList count={3} height={40} />
            </div>
          ) : groups.length === 0 ? (
            <EvalPageEmpty data-testid="evp-empty" title={L.emptyTitle} description={L.emptySub} />
          ) : (
            <div data-testid="evp-row-list">
              {/* 시안 «동료 검색» 줄 — 조직 + 이름 AND 검색. 결과를 고르면 어느 피평가자에게 넣을지 기획에 없어
                  (PLAN peer-confirm 충돌 줄) 입력만 그린다. 리더 직접 추가는 피평가자 줄 안 «+ 동료 리뷰어 직접 추가» */}
              <EvalPeerConfirmSearchBar candidates={candidates} L={L} />
              <div className="evp-row-colhead">
                <span />
                <span>{L.colEvaluatee}</span>
                <span>{L.colConfirm}</span>
              </div>
              {groups.map((g, i) => (
                <PeerGroupCard
                  key={g.evaluatee.id}
                  panel
                  readOnly={readOnly}
                  primaryConfirm={i === 0}
                  group={g}
                  candidates={candidates}
                  labels={L}
                  expanded={!!open[g.evaluatee.id]}
                  onToggle={(next) => setExpanded(g, next)}
                  onAddNominee={onAddNominee}
                  onRemoveNominee={onRemoveNominee}
                  onRestoreNominee={onRestoreNominee}
                  onRemind={onRemind}
                  onConfirm={onConfirm}
                  adoptableIds={adoptableIds}
                  onAdopt={onAdopt}
                  onReject={onReject}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="evc-root">
      <header className="evc-header">
        {/* 복귀 버튼과 제목 사이 12px — 캘리브레이션 표·지난 1on1 의 「목록」 버튼 아래 간격과 같다.
            버튼은 칸 폭으로 늘어나지 않게 속성 없는 칸에 담는다. */}
        <Stack gap="lg" testId="evp-page-head">
          {onBack && (
            <div>
              <button type="button" className="evc-btn is-ghost" onClick={onBack} data-testid="evp-back">
                {/* 화살표는 캔버스가 붙인다 — 앱의 번역 문구에는 기호를 두지 않는다(PW-315). */}
                {L.back}
              </button>
            </div>
          )}
          <div>
            <h1 className="evc-title evp-title">
              {L.title}
              <span className="evp-title-tip" data-testid="evp-title-tip">
                <TitleTip texts={[L.titleTip, L.feedbackOnlyNotice]} />
              </span>
            </h1>
            {headNote && <div style={{ marginTop: 'var(--spacing-xs)' }}>{headNote}</div>}
            {L.subtitle && <p className="evc-summary" data-testid="evp-subtitle">{L.subtitle}</p>}
          </div>
        </Stack>
      </header>

      {notice && <div className="evc-list">{notice}</div>}

      {loading && (
        <div className="evc-list" data-testid="evp-loading" aria-busy="true">
          <SkeletonList count={3} height={56} />
        </div>
      )}

      {!loading && looseUnsolicited.length > 0 && (
        <div className="evc-list">
          <UnsolicitedSection items={looseUnsolicited} L={L} onAdopt={onAdopt} onReject={onReject} readOnly={readOnly} />
        </div>
      )}

      {loading ? null : groups.length === 0 && unsolicited.length === 0 ? (
        <div className="evc-empty" data-testid="evp-empty">
          <p className="evc-empty-title">{L.emptyTitle}</p>
          <p className="evc-empty-sub">{L.emptySub}</p>
        </div>
      ) : (
        <div className="evc-list">
          {groups.length > 0 && (
            <div className="evp-toolbar">
              <span className="evp-toolbar-count">{fill(L.evaluateeCount, { count: groups.length })}</span>
              <button type="button" className="evc-btn is-ghost" onClick={() => setAll(true)} data-testid="evp-expand-all">
                {L.expandAll}
              </button>
              <button type="button" className="evc-btn is-ghost" onClick={() => setAll(false)} data-testid="evp-collapse-all">
                {L.collapseAll}
              </button>
            </div>
          )}
          {groups.map((g) => (
            <PeerGroupCard
              key={g.evaluatee.id}
              readOnly={readOnly}
              group={g}
              candidates={candidates}
              labels={L}
              expanded={!!open[g.evaluatee.id]}
              onToggle={(next) => setExpanded(g, next)}
              onAddNominee={onAddNominee}
              onRemoveNominee={onRemoveNominee}
              onRestoreNominee={onRestoreNominee}
              onRemind={onRemind}
              onConfirm={onConfirm}
              adoptableIds={adoptableIds}
              onAdopt={onAdopt}
              onReject={onReject}
            />
          ))}
        </div>
      )}
    </div>
  );
}
