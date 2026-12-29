import Button from '../shared/Button.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';

/**
 * EvalReportReviewSplit — 리포트 검수 «목록 | 고른 한 사람» 배치(2026-12-09 시안 · `layout="split"`).
 *
 * 원본: design-agent `screens/eval/report-review.html` 리포트 탭 · PLAN §3-E. 한 패널을 세로선으로 —
 * 왼쪽(2fr): 머리(리포트 목록 · 일괄 승인 · 일괄 발송) → 단계 칩 → 표(네모 · 구성원 · 리포트 상태 · 톤 정제 상태).
 * 오른쪽(3fr): 점검 칸(머리 · 리포트 승인 / 동료 리뷰 검수 / AI 요약 확인 세 줄 · 발송하기) → 위 선 → 구성원에게
 * 갈 본문 미리보기(종합 평가 요약 · 성과 하이라이트 · 강점/성장 영역 · 동료 피드백 요약 · AI 요약으로만 공개).
 *
 * 계산·창(반려 사유 · 발송 채널)은 `EvalReportReviewCanvas` 가 하고, 여기는 그리기만 한다.
 *
 * @param {object}   props.L
 * @param {Array}    props.stages     [{ key, label, count }]
 * @param {string}   props.stage
 * @param {Function} props.onStage    (key) => void
 * @param {Array}    props.rows       단계에 걸린 줄
 * @param {string}   [props.selectedId] 오른쪽에 보일 사람
 * @param {Function} props.onPick     (memberId) => void
 * @param {Set}      props.checked    네모를 켠 사람
 * @param {Function} props.canCheck   (row) => boolean
 * @param {Function} props.onCheck    (memberId) => void
 * @param {boolean}  props.allChecked
 * @param {Function} props.onCheckAll
 * @param {number}   props.approveCount  · {number} props.sendCount — 일괄 버튼이 켜지는 수
 * @param {Function} props.onBulkApprove · props.onBulkSend
 * @param {string}   [props.cycleName]
 * @param {object}   props.gradeLabels { [gradeKey]: 글 }
 * @param {object}   [props.preview]  고른 사람의 본문 { summary, highlights:[{text, source}], strengths[], growth[],
 *                                    peerSummary, peerKicker, aiOnly:[{ id, title, tag?, who?, state:'ready'|'confirmed'|'empty'|'failed', text? }] }
 * @param {Function} [props.onApprove] (row) => void — 없으면 [승인] 이 없다
 * @param {Function} [props.onReject]  (row) => void — 반려 사유 창을 연다
 * @param {Function} [props.onSendOne] (row) => void
 * @param {Function} [props.onAiConfirm] · [props.onAiGenerate] (memberId, itemId?) => void
 * @param {string}   [props.query] · {Function} [props.onQuery] (text) => void — 주면 칩 아래에 이름 · 소속 · 리더 찾기 칸이 선다
 * @param {number}   [props.total]    거르기 전 전체 줄 수 — BIG_LIST_ROWS 를 넘으면 표가 칸 안에서 스크롤한다(머리 줄 고정)
 *
 * 큰 조직(2026-12-09 «직원 1,000명 기준») — 1,000줄을 다 펴면 화면이 40,000px 였다. 칩에 단계별 건수를 적고, 찾기 칸과
 * 칸 안 스크롤로 목록이 오른쪽 미리보기와 한 화면에 머물게 한다.
 */
const REPORT_STATUS = {
  leader_approved: { key: 'splitStatusHr', tone: 'is-warning' },
  exec_pending: { key: 'statusExecPending', tone: 'is-progress' },
  hr_approved: { key: 'statusApproved', tone: 'is-success' },
  sent: { key: 'statusSent', tone: '' },
  leader_rejected: { key: 'statusRejected', tone: 'is-danger' },
};
const refineOf = (r) =>
  r.peerRefinementStatus === 'refined'
    ? { key: r.peerRefinementUnchanged ? 'splitRefineUnchanged' : 'refineDone', tone: 'is-success' }
    : r.peerRefinementStatus === 'needs_hr_review'
      ? { key: 'splitRefineReview', tone: 'is-warning' }
      : r.peerRefinementStatus === 'failed'
        ? { key: 'splitRefineFailed', tone: 'is-danger' }
        : r.peerRefinementStatus === 'pending'
          ? { key: 'refinePending', tone: '' }
          : null;
const fill = (s, n) => s.split('{count}').join(String(n));
const BIG_LIST_ROWS = 12;

export default function EvalReportReviewSplit({
  L,
  stages,
  stage,
  onStage,
  rows,
  selectedId,
  onPick,
  checked,
  canCheck,
  onCheck,
  allChecked,
  onCheckAll,
  approveCount,
  sendCount,
  onBulkApprove,
  onBulkSend,
  cycleName,
  gradeLabels,
  preview,
  onApprove,
  onReject,
  onSendOne,
  onAiConfirm,
  onAiGenerate,
  query,
  onQuery,
  total = 0,
}) {
  const row = rows.find((r) => r.memberId === selectedId) ?? null;
  const status = row ? REPORT_STATUS[row.status] : null;
  const refine = row ? refineOf(row) : null;
  const sendable = row?.status === 'hr_approved' && (row.unresolvedPeerRefinements ?? 0) === 0 && (row.pendingAiSummaries ?? 0) === 0;

  return (
    <section className="evx-panel evd-split evrp-split" data-testid="evrr-split">
      <div className="evrp-list">
        <div className="evx-panel-head">
          <h2 className="evx-panel-title">{L.splitListTitle}</h2>
          <span className="evx-panel-tools">
            <Button variant="ghost" size="sm" disabled={approveCount === 0} onClick={() => onBulkApprove()} data-testid="evrr-bulk-approve">
              {L.splitBulkApprove}
            </Button>
            <Button variant="ghost" size="sm" disabled={sendCount === 0} onClick={() => onBulkSend()} data-testid="evrr-bulk-send">
              {L.splitBulkSend}
            </Button>
          </span>
        </div>
        <div className="evrp-chips" role="group" aria-label={L.splitStageLabel}>
          {stages.map((s) => (
            <Button key={s.key} className="evd-chip" aria-pressed={stage === s.key} onClick={() => onStage(s.key)} data-testid={`evrr-tab-${s.key}`}>
              {s.label}
              {s.count != null && <span className="evrp-chip-count">{s.count}</span>}
            </Button>
          ))}
        </div>
        {onQuery && total > BIG_LIST_ROWS && (
          <div className="evrp-search">
            <SearchInput value={query ?? ''} onChange={(e) => onQuery(e.target.value)} placeholder={L.searchPh} data-testid="evrr-split-search" />
          </div>
        )}
        <RosterTable
          fixed
          nowrap
          {...(total > BIG_LIST_ROWS ? { scroll: 'both', scrollClassName: 'evrp-scroll' } : { scroll: 'none' })}
          tableClassName="evx-table evrp-table"
          testId="evrr-split-table"
        >
          <RosterTable.Head>
            <RosterTable.HeadCell width={56}>
              <Checkbox checked={allChecked} onChange={onCheckAll} aria-label={L.splitCheckAll} />
            </RosterTable.HeadCell>
            <RosterTable.HeadCell>{L.splitColMember}</RosterTable.HeadCell>
            <RosterTable.HeadCell width={88}>{L.splitColStatus}</RosterTable.HeadCell>
            <RosterTable.HeadCell width={116}>{L.splitColTone}</RosterTable.HeadCell>
          </RosterTable.Head>
          <RosterTable.Body>
            {rows.length === 0 && (
              <RosterTable.Empty colSpan={4}>
                {total > 0 ? (
                  <FilteredEmpty
                    text={query?.trim() ? L.searchEmpty : L.tabEmpty}
                    clearLabel={L.clearFilters}
                    onClear={() => {
                      onQuery?.('');
                      onStage('all');
                    }}
                    testId="evrr-split-empty"
                  />
                ) : L.noRows}
              </RosterTable.Empty>
            )}
            {rows.map((r) => {
              const st = REPORT_STATUS[r.status];
              const rf = refineOf(r);
              return (
                <RosterTable.Row
                  key={r.memberId}
                  tone={r.memberId === selectedId ? 'selected' : undefined}
                  aria-selected={r.memberId === selectedId || undefined}
                  onClick={() => onPick(r.memberId)}
                  data-testid={`evrr-row-${r.memberId}`}
                >
                  <RosterTable.Cell onClick={(e) => e.stopPropagation()}>
                    <Checkbox
                      checked={checked.has(r.memberId)}
                      disabled={!canCheck(r)}
                      onChange={() => onCheck(r.memberId)}
                      aria-label={`${r.name} ${L.splitCheckOne}`}
                    />
                  </RosterTable.Cell>
                  <RosterTable.Cell>
                    <span className="evd-who">
                      <span className="evd-ava" aria-hidden="true">{(r.name || '?').slice(0, 1)}</span>
                      <span className="evd-who-name">{r.name}</span>
                      <span className="evrp-dept">{r.department}</span>
                    </span>
                  </RosterTable.Cell>
                  <RosterTable.Cell>
                    {st ? <span className={`evd-tone is-strong ${st.tone}`}>{L[st.key]}</span> : <span className="evd-muted">-</span>}
                  </RosterTable.Cell>
                  <RosterTable.Cell>
                    {rf && <span className={`evd-tone is-strong ${rf.tone}`}>{L[rf.key]}</span>}
                  </RosterTable.Cell>
                </RosterTable.Row>
              );
            })}
          </RosterTable.Body>
        </RosterTable>
      </div>

      <div className="evrp-detail" data-testid="evrr-split-detail">
        {!row ? (
          <p className="evd-foot">{L.splitPickPrompt}</p>
        ) : (
          <>
            <section className="evrp-check">
              <header className="evrp-head">
                <span className="evd-ava" aria-hidden="true">{(row.name || '?').slice(0, 1)}</span>
                <span className="evrp-head-titles">
                  <h2 className="evrp-head-title">{fill(L.splitReportTitle, row.name).replace('{name}', row.name)}</h2>
                  {cycleName && <span className="evrp-head-sub">{cycleName}</span>}
                </span>
                <span className="evrp-head-badges">
                  {row.aiGenerated && <StatusBadge tone="ai" className="evx-plain-tag">{L.aiBadge}</StatusBadge>}
                  {gradeLabels[row.gradeKey] && (
                    <span className="evd-tone is-strong evrp-brand">
                      {L.splitFinalGrade}: {gradeLabels[row.gradeKey]}
                    </span>
                  )}
                </span>
              </header>
              <div className="evrp-gate evd-line-top">
                <span className="evrp-gate-name">{L.splitGateApprove}</span>
                <span>
                  {status ? <span className={`evd-tone is-strong ${status.tone}`}>{L[status.key]}</span> : <span className="evd-tone">{L.statusPending}</span>}
                </span>
                <span className="evrp-gate-actions">
                  {onReject && (
                    <Button variant="ghost" size="sm" onClick={() => onReject(row)} data-testid="evrr-split-reject">
                      {L.reject}
                    </Button>
                  )}
                  {onApprove && row.canApprove && (
                    <Button variant="ghost" size="sm" onClick={() => onApprove(row)} data-testid="evrr-split-approve">
                      {L.approve}
                    </Button>
                  )}
                </span>
              </div>
              <div className="evrp-gate evd-line-top">
                <span className="evrp-gate-name">{L.splitGatePeer}</span>
                <span>
                  {refine && (
                    <span className={`evd-tone is-strong ${refine.tone}`}>
                      {row.peerRefinementStatus === 'refined' && row.peerRefinementUnchanged ? L.refineUnchanged : L[refine.key]}
                    </span>
                  )}
                </span>
              </div>
              {(row.aiSummaryTargets ?? 0) > 0 && (
                <div className="evrp-gate evd-line-top">
                  <span className="evrp-gate-name">{L.splitGateAi}</span>
                  <span>
                    {(row.pendingAiSummaries ?? 0) > 0 ? (
                      <span className="evd-tone is-strong evrp-brand">{fill(L.splitAiLeft, row.pendingAiSummaries)}</span>
                    ) : (
                      <span className="evd-tone is-strong is-success">{L.splitAiDone}</span>
                    )}
                  </span>
                </div>
              )}
              <footer className="evrp-send evd-line-top">
                <Button variant="primary" disabled={!sendable || !onSendOne} onClick={() => onSendOne?.(row)} data-testid="evrr-split-send">
                  {L.splitSend}
                </Button>
              </footer>
            </section>

            {preview && (
              <article className="evrp-doc evd-line-top" data-testid="evrr-split-doc">
                {preview.summary && (
                  <section className="evrp-sec">
                    <h3 className="evrp-sec-title">{L.splitDocSummary}</h3>
                    <p className="evrp-prose">{preview.summary}</p>
                  </section>
                )}
                {preview.highlights?.length > 0 && (
                  <section className="evrp-sec">
                    <h3 className="evrp-sec-title">{L.splitDocHighlights}</h3>
                    <ul className="evrp-points">
                      {preview.highlights.map((h) => (
                        <li key={h.text}>
                          <span className="evrp-points-text">{h.text}</span>
                          {h.source && <StatusBadge tone="neutral" className="evx-plain-tag">{h.source}</StatusBadge>}
                        </li>
                      ))}
                    </ul>
                  </section>
                )}
                {(preview.strengths?.length > 0 || preview.growth?.length > 0) && (
                  <section className="evrp-sec evrp-pair">
                    {[
                      [L.splitDocStrengths, preview.strengths],
                      [L.splitDocGrowth, preview.growth],
                    ].map(([title, items]) => (
                      <div className="evrp-pair-col" key={title}>
                        <h3 className="evrp-sec-title">{title}</h3>
                        <ul className="evrp-bullets">
                          {(items ?? []).map((t) => (
                            <li key={t}>{t}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </section>
                )}
                {preview.peerSummary && (
                  <section className="evrp-sec">
                    <div className="evrp-sec-head">
                      <h3 className="evrp-sec-title">{L.splitDocPeer}</h3>
                      {preview.peerKicker && <span className="evrp-kicker">{preview.peerKicker}</span>}
                    </div>
                    <p className="evrp-prose">{preview.peerSummary}</p>
                  </section>
                )}
                {preview.aiOnly?.length > 0 && (
                  <section className="evrp-sec" data-testid="evrr-split-ai-only">
                    <div className="evrp-sec-head">
                      <h3 className="evrp-sec-title">{L.splitDocAiOnly}</h3>
                      {onAiGenerate && (
                        <span className="evrp-sec-action">
                          <Button variant="ghost" size="sm" onClick={() => onAiGenerate(row.memberId)}>{L.splitAiMake}</Button>
                        </span>
                      )}
                    </div>
                    {preview.aiOnly.map((b) => (
                      <div className="evrp-block evd-line-top" key={b.id}>
                        <div className="evrp-block-head">
                          <span className="evd-em-text">{b.title}</span>
                          {b.tag && <StatusBadge tone="ai" className="evx-plain-tag">{b.tag}</StatusBadge>}
                          {b.who && <span className="evrp-kicker">{b.who}</span>}
                          <span className="evrp-block-actions">
                            {b.state === 'ready' && onAiConfirm && (
                              <Button variant="ghost" size="sm" onClick={() => onAiConfirm(row.memberId, b.id)}>{L.splitAiConfirm}</Button>
                            )}
                            {b.state !== 'empty' && onAiGenerate && (
                              <Button variant="ghost" size="sm" onClick={() => onAiGenerate(row.memberId, [b.id])}>{L.splitAiRemake}</Button>
                            )}
                          </span>
                        </div>
                        {b.state === 'empty' ? (
                          <p className="evrp-prose is-muted">{L.splitAiEmpty}</p>
                        ) : b.state === 'failed' ? (
                          <>
                            <p className="evrp-prose is-error">{L.splitAiFailed}</p>
                            <p className="evrp-note">{L.splitAiFailedNote}</p>
                          </>
                        ) : (
                          <p className="evrp-prose">{b.text}</p>
                        )}
                      </div>
                    ))}
                  </section>
                )}
              </article>
            )}
          </>
        )}
      </div>
    </section>
  );
}
