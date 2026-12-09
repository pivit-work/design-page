import { useState } from 'react';
import EvalPageEmpty from './EvalPageEmpty.jsx';
import Button from '../shared/Button.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import EvalRichParts from './EvalRichParts.jsx';
import EvalPeerConfirmWho from './EvalPeerConfirmWho.jsx';
import EvalPeerApprovalAddRow from './EvalPeerApprovalAddRow.jsx';

/**
 * EvalPeerApprovalCanvas — 매니저 「팀 평가 관리 › 동료리뷰어 승인」.
 *
 * 시안 design-agent `screens/eval/peer-approval.html` (PLAN.md §3-C · 리더 정책 §6.0-A · §6.2 · §6.3 · §6.3.1 · §6.5).
 * 위 = 먼저 결정할 자발적 신청(채택 전에는 승인 수에 들지 않는다 · F3 채택 게이트), 아래 = 전폭 표 하나
 * (팀원 = 묶음 머리 줄, 리뷰어 = 줄 · 출처 · 제출 · [제외]/[복원]). 최종 확정·발송은 «동료 리뷰어 확정» 화면이 한다.
 *
 * 값만 받아 그린다. 채택·제외·추가·이동은 손잡이로 호출부가 한다. 제외 사유 창은 호출부가 띄운다
 * (`EvalExcludeReasonModal` — 같은 창을 확정 화면도 쓴다).
 *
 * Props
 *   viewer       { name, title, roleLabel } — 패널 위 보는 사람 줄. 없으면 그리지 않는다
 *   state        'ready' | 'loading' | 'error' | 'no-members'
 *   requests     [{ id, volunteer:{ name, title }, evaluatee:{ name, title }, reason }] — 채택 대기 자발적 신청
 *   counts       { approved, submitted, total } — 머리의 «승인 N명 · 제출 M/T»
 *   groups       [{ evaluatee:{ id, name, title }, reviewers, pendingCount?, peerOff? }]
 *                reviewers: [{ id, name, title, source, status:'submitted'|'drafting'|'not_started', excluded?, excludeReason?, adopted? }]
 *                peerOff: 'small_team' — 팀이 3명 미만이라 동료 리뷰를 받지 않는 팀원(안내만, 추가 없음)
 *   addingFor    처음부터 추가 칸이 열린 팀원 id(데모 상태용). 열고 닫기는 캔버스가 한다
 *   onAdopt(id) · onRejectRequest(id) · onExclude(reviewer, group) · onRestore(reviewer, group)
 *   onAdd(evaluateeId, name) · onOpenConfirm() · onRetry()
 *   labels       문구 덮어쓰기
 */

const DEFAULT_LABELS = {
  requestsTitle: '자발적 리뷰 {count}건 검토 대기',
  unsolicited: '자발적',
  targetPrefix: '피평가자 {name}',
  reasonPrefix: '신청 사유: ',
  adopt: '채택',
  exclude: '제외',
  restore: '복원',
  title: '동료 리뷰어 승인',
  approved: '승인 {count}명',
  submitted: '제출 {done}/{total}',
  lead: [
    '팀원별 동료 리뷰어(AI추천·본인지명·HR지정·자발적 신청)를 승인합니다. ',
    { strong: '자발적(언솔리시티드) 신청은 채택해야 승인 카운트에 들어가고 요청이 발송' },
    '됩니다. 필요 시 ',
    { strong: '직접 추가' },
    '할 수 있고, 부적절한 리뷰어는 ',
    { strong: '제외 사유를 입력해 제외' },
    '합니다(사유는 제외된 리뷰어에게 통보 · 피평가자에게는 알리지 않음).',
  ],
  colReviewer: '리뷰어',
  colSource: '출처',
  colSubmit: '제출',
  reviewerCount: '리뷰어 {count}명',
  noPeer: '동료 리뷰 없음',
  pendingRequests: '자발적 리뷰 {count}건 검토 대기',
  adopted: '채택함',
  excludeReason: '제외 사유(대상자 통보): {reason}',
  noNominees: '아직 지명된 동료 리뷰어가 없습니다.',
  addOpen: '+ 동료 리뷰어 직접 추가',
  addPlaceholder: '추가할 동료 이름',
  addSubmit: '추가',
  addCancel: '취소',
  peerOffTitle: '팀 인원이 3명 미만이라 이번 평가에서는 동료 리뷰를 받지 않습니다',
  peerOffSub: '이 팀원에게는 동료 리뷰어를 추가하거나 확정하지 않습니다. 사이클을 열 때 정해진 판정이라 이 화면에서 바꿀 수 없습니다.',
  foot: [
    { strong: '최종 확정·발송' },
    ', 조직+이름 복합 검색, 확정 후 제출 추적(리마인더)은 ',
    { strong: '동료 리뷰어 확정 화면' },
    '에서 진행합니다. 이 탭에서 채택·제외한 결과가 그대로 넘어갑니다.',
  ],
  openConfirm: '동료 리뷰어 확정 화면 열기',
  noMembers: '담당 팀원이 없습니다.',
  error: '동료 리뷰어 목록을 불러오지 못했습니다.',
  retry: '다시 시도',
  status: { submitted: '제출 완료', drafting: '작성 중', not_started: '미시작' },
};
const STATUS_TONE = { submitted: 'success', drafting: 'progress', not_started: 'neutral' };

const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

/* 보조 부품은 파일당 하나(2026-12-09): 문장 조각 EvalRichParts · 사람 칸 EvalPeerConfirmWho(확정 화면과 공용)
   · 직접 추가 입력 줄 EvalPeerApprovalAddRow */

export default function EvalPeerApprovalCanvas({
  viewer = null,
  state = 'ready',
  requests = [],
  counts = null,
  groups = [],
  addingFor = null,
  onAdopt,
  onRejectRequest,
  onExclude,
  onRestore,
  onAdd,
  onOpenConfirm,
  onRetry,
  labels,
}) {
  const L = { ...DEFAULT_LABELS, ...(labels || {}), status: { ...DEFAULT_LABELS.status, ...(labels?.status || {}) } };
  const [adding, setAdding] = useState(addingFor);

  const persona = viewer ? (
    <div className="evts-persona">
      <EvalPeerConfirmWho name={viewer.name} job={viewer.title} />
      {viewer.roleLabel ? <span className="evts-role">{viewer.roleLabel}</span> : null}
    </div>
  ) : null;

  if (state === 'no-members' || state === 'error') {
    return (
      <div className="evc-root evts-root" data-testid="evpa-root">
        {persona}
        {state === 'error' ? (
          <div className="evts-fill is-bare is-error" role="alert">
            <p className="evts-fill-title">{L.error}</p>
            {onRetry ? (
              <Button variant="secondary" size="sm" className="evts-fill-btn" onClick={onRetry}>
                {L.retry}
              </Button>
            ) : null}
          </div>
        ) : (
          <EvalPageEmpty fill title={L.noMembers} />
        )}
      </div>
    );
  }

  return (
    <div className="evc-root evts-root evts-stack" data-testid="evpa-root">
      {persona}

      {/* 먼저 결정할 것 — 채택 전에는 승인 수에 들지 않는 자발적 신청(§6.3.1). 첫 줄의 [채택]만 주 버튼 */}
      {state === 'ready' && requests.length > 0 ? (
        <section className="evts-panel" data-testid="evpa-requests">
          <div className="evts-panel-head">
            <h2 className="evts-panel-title">{fill(L.requestsTitle, { count: requests.length })}</h2>
          </div>
          <div className="evts-rows">
            {requests.map((r, i) => (
              <div className="evpa-request" key={r.id}>
                <span className="evpa-request-who">
                  <EvalPeerConfirmWho name={r.volunteer.name} job={r.volunteer.title} />
                </span>
                <span className="evpa-request-main">
                  <span className="evpa-request-target">
                    <span className="evts-status evts-status--warning is-xs">{L.unsolicited}</span>{' '}
                    <strong>{fill(L.targetPrefix, { name: r.evaluatee.name })}</strong>
                    {r.evaluatee.title ? ` · ${r.evaluatee.title}` : null}
                  </span>
                  {r.reason ? (
                    <span className="evpa-request-reason">
                      {L.reasonPrefix}
                      {r.reason}
                    </span>
                  ) : null}
                </span>
                <span className="evpa-request-end">
                  <Button variant={i === 0 ? 'primary' : 'secondary'} size="sm" onClick={() => onAdopt?.(r.id)}>
                    {L.adopt}
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => onRejectRequest?.(r.id)}>
                    {L.exclude}
                  </Button>
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="evts-panel" data-testid="evpa-lead">
        <div className="evts-panel-head">
          <h2 className="evts-panel-title">{L.title}</h2>
          {counts && state === 'ready' ? (
            <span className="evpa-counts">
              <span className="evts-status evts-status--success">{fill(L.approved, { count: counts.approved })}</span>
              <span className="evts-status evts-status--progress">
                {fill(L.submitted, { done: counts.submitted, total: counts.total })}
              </span>
            </span>
          ) : null}
        </div>
        <p className="evpa-lead-note">
          <EvalRichParts parts={L.lead} />
        </p>

        {state === 'loading' ? (
          <div className="evpa-loading" aria-hidden="true">
            <span className="evpa-skel is-short" />
            <span className="evpa-skel" />
            <span className="evpa-skel" />
            <span className="evpa-skel is-short" />
          </div>
        ) : (
          <RosterTable fixed scroll="none" tableClassName="evpa-table">
            <RosterTable.Head>
              <RosterTable.HeadCell>{L.colReviewer}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={180}>{L.colSource}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={120}>{L.colSubmit}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={88} />
            </RosterTable.Head>
            <RosterTable.Body>
              {groups.map((g) => {
                const off = g.peerOff === 'small_team';
                const kept = g.reviewers.filter((r) => !r.excluded).length;
                return [
                  <RosterTable.Row data-row="group" key={`${g.evaluatee.id}-head`}>
                    <RosterTable.Cell colSpan={4}>
                      <div className="evpa-group-in">
                        <EvalPeerConfirmWho name={g.evaluatee.name} initials={g.evaluatee.initials} />
                        <span className="evts-role">
                          {g.evaluatee.title} · {off ? L.noPeer : fill(L.reviewerCount, { count: kept })}
                        </span>
                        {g.pendingCount ? (
                          <span className="evts-status evts-status--warning is-xs">
                            {fill(L.pendingRequests, { count: g.pendingCount })}
                          </span>
                        ) : null}
                      </div>
                    </RosterTable.Cell>
                  </RosterTable.Row>,
                  off ? (
                    <RosterTable.Row className="evpa-note" key={`${g.evaluatee.id}-off`}>
                      <RosterTable.Cell colSpan={4}>
                        <span className="evpa-off">
                          <strong>{L.peerOffTitle}</strong>
                          <span>{L.peerOffSub}</span>
                        </span>
                      </RosterTable.Cell>
                    </RosterTable.Row>
                  ) : null,
                  !off && g.reviewers.length === 0 ? (
                    <RosterTable.Row className="evpa-note" key={`${g.evaluatee.id}-none`}>
                      <RosterTable.Cell colSpan={4}>
                        <span className="evts-role">{L.noNominees}</span>
                      </RosterTable.Cell>
                    </RosterTable.Row>
                  ) : null,
                  ...g.reviewers.flatMap((r) => [
                    <RosterTable.Row className={`evpa-reviewer${r.excluded ? ' is-excluded' : ''}`} key={`${g.evaluatee.id}-${r.id}`}>
                      <RosterTable.Cell>
                        <EvalPeerConfirmWho name={r.name} job={r.title} />
                      </RosterTable.Cell>
                      <RosterTable.Cell>
                        <span className="evpa-src">{r.source}</span>
                        {r.adopted ? <span className="evts-role"> {L.adopted}</span> : null}
                      </RosterTable.Cell>
                      <RosterTable.Cell>
                        <span className={`evts-status evts-status--${STATUS_TONE[r.status] || 'neutral'}`}>
                          {L.status[r.status] ?? r.status}
                        </span>
                      </RosterTable.Cell>
                      <RosterTable.Cell className="evpa-act">
                        {r.excluded ? (
                          <Button variant="ghost" size="sm" onClick={() => onRestore?.(r, g)}>
                            {L.restore}
                          </Button>
                        ) : (
                          <Button variant="ghost" size="sm" onClick={() => onExclude?.(r, g)}>
                            {L.exclude}
                          </Button>
                        )}
                      </RosterTable.Cell>
                    </RosterTable.Row>,
                    r.excluded && r.excludeReason ? (
                      <RosterTable.Row className="evpa-note" key={`${g.evaluatee.id}-${r.id}-why`}>
                        <RosterTable.Cell colSpan={4}>
                          <span className="evts-role is-wrap">{fill(L.excludeReason, { reason: r.excludeReason })}</span>
                        </RosterTable.Cell>
                      </RosterTable.Row>
                    ) : null,
                  ]),
                  off ? null : adding === g.evaluatee.id ? (
                    <EvalPeerApprovalAddRow
                      key={`${g.evaluatee.id}-add`}
                      L={L}
                      onAdd={(name) => {
                        onAdd?.(g.evaluatee.id, name);
                        setAdding(null);
                      }}
                      onCancel={() => setAdding(null)}
                    />
                  ) : (
                    <RosterTable.Row className="evpa-addrow" key={`${g.evaluatee.id}-addrow`}>
                      <RosterTable.Cell colSpan={4}>
                        <button type="button" className="evpa-add-open" onClick={() => setAdding(g.evaluatee.id)}>
                          {L.addOpen}
                        </button>
                      </RosterTable.Cell>
                    </RosterTable.Row>
                  ),
                ];
              })}
            </RosterTable.Body>
          </RosterTable>
        )}

        <div className="evpa-foot">
          <p>
            <EvalRichParts parts={L.foot} />
          </p>
          {onOpenConfirm ? (
            <Button variant="ghost" size="sm" className="evpa-foot-btn" onClick={onOpenConfirm}>
              {L.openConfirm}
            </Button>
          ) : null}
        </div>
      </section>
    </div>
  );
}
