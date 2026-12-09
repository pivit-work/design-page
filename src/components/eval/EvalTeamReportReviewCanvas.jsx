import { useMemo, useState } from 'react';
import Checkbox from '../shared/Checkbox.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import Button from '../shared/Button.jsx';
import { AlertIcon, CheckCircleIcon, InfoIcon } from './evalIcons.jsx';
import EvalTeamReportApproveModal from './EvalTeamReportApproveModal.jsx';
import { LEADER_COMMENT_POLISH_LABELS } from './leaderCommentPolishLabels.js';

/**
 * EvalTeamReportReviewCanvas — 팀 평가 관리 › 리포트 검수 (조직장 1차 검수).
 *
 * 원본: design-agent `screens/eval/team-report-review.html` · PLAN.md §3-C `team-report-review.html`
 * (근거 `screen-eval-cycle-leader.policy.md` §8.1~§8.5 · spec §4.5.5 R-10~R-15).
 *
 * 패널 하나를 세로선으로 가른다 — 왼쪽은 체크(일괄 승인)·최종 등급·상태가 열로 선 팀원 표, 오른쪽은 고른 사람의
 * 리포트. 리더가 확정할 유일한 글(리더 코멘트)을 리포트 본문 맨 위에, 승인·상태는 리포트 머리 오른쪽에 둔다.
 * 인사담당자의 발송 파이프라인(`EvalReportReviewCanvas`)과 모양·할 일이 달라 따로 세웠다.
 *
 * 값만 받아 그린다(데모 fallback 없음). 고른 사람·체크·승인 창은 화면 안 상태이고 처음 값만 props 로 받는다.
 *
 * rows: [{ memberId, name, role, initial?, gradeLabel, gradeTone: 'success'|'danger'|'neutral',
 *          status: 'pending'|'approved'|'returned'|'sent', gradeAdjusted?, aiGenerated?,
 *          leaderComment?, commentStart?, sections: [{ label, text }] }]
 */

const DEFAULT_LABELS = {
  title: '리포트 검수',
  approveSelected: '선택 항목 일괄 승인',
  reworkTitle: '캘리브레이션이 확정되었습니다.',
  reworkBody: '최종 등급이 조정되었을 수 있으니, 작성하신 리더 코멘트가 최종 등급과 일치하는지 확인하고 수정해주세요.',
  reworkSub: '피드백 발송 예정일 D-1까지 수정 가능 · 리더 코멘트는 충실히 작성해주세요',
  colName: '팀원 목록',
  colGrade: '최종 등급',
  colStatus: '상태',
  selectRow: '{name} 선택',
  gradeAdjusted: '등급 조정됨. 코멘트 검토 필요',
  statusPending: '검수 대기',
  statusApproved: '승인',
  statusReturned: '리더 반려',
  statusSent: '발송 완료',
  legendPending: '검수 대기',
  legendApproved: '승인',
  legendReturned: '수정 요청',
  previewTitle: '{name}의 피드백 리포트',
  previewMeta: 'AI 생성 초안 · 리더 검수 필요',
  aiBadge: 'AI 생성',
  finalGrade: '최종 등급: {grade}',
  requestEdit: 'HR에게 수정 요청',
  approve: '승인',
  approvedMark: '승인 완료',
  noteBefore: '승인하면 리포트가 HR에게 전달됩니다. 수정이 필요하면 사유와 함께 요청해주세요.',
  noteApproved: '승인 완료. HR에게 전달되었습니다.',
  noteAfter: '승인 뒤 고칠 내용이 있으면 인사담당자에게 반려를 요청하세요.',
  leaderComment: '리더 코멘트',
  empty: '검수할 리포트가 없습니다.',
  // 승인 창(§8.4 · §8.5)
  approveModalTitle: '리포트 승인',
  approveModalDesc: '{name}님 리포트를 승인합니다',
  approveCommentLabel: '최종 코멘트 (선택)',
  approveCommentPh: '리포트에 함께 실릴 한마디를 적어 주세요',
  approveCommentCount: '{count}/{max}',
  approveCommentOver: '최대 {max}자까지 입력 가능합니다.',
  approveGradeAdjustedWarn: '캘리브레이션에서 등급이 조정되었습니다. 리더 코멘트가 최종 등급과 맞는지 확인한 뒤 승인하세요.',
  approveCancel: '취소',
  approveClose: '닫기',
  approveError: '승인하지 못했습니다. 다시 시도해 주세요.',
  ...LEADER_COMMENT_POLISH_LABELS,
};

const STATUS_META = {
  pending: { key: 'statusPending', tone: 'warning' },
  approved: { key: 'statusApproved', tone: 'success' },
  returned: { key: 'statusReturned', tone: 'danger' },
  sent: { key: 'statusSent', tone: 'progress' },
};

/** 승인 버튼이 서는 상태 — 아직 리더가 승인하지 않은 줄(검수 대기 · HR 이 돌려보낸 줄). */
const isApprovable = (status) => status === 'pending' || status === 'returned';

function Person({ row, size = 'xs' }) {
  return (
    <span className="etr-person">
      <span className={`etr-avatar is-${size}`} aria-hidden="true">
        {row.initial ?? (row.name || '').slice(0, 1)}
      </span>
      <span className="etr-person-text">
        <span className="etr-person-name">{row.name}</span>
        {row.role && <span className="etr-person-role">{row.role}</span>}
      </span>
    </span>
  );
}

export default function EvalTeamReportReviewCanvas({
  rows = [],
  /** 처음 고른 사람(오른쪽 리포트). 없으면 첫 줄. */
  initialSelectedId = null,
  /** 처음 켜 둔 체크(일괄 승인 대상) id 목록. */
  initialCheckedIds = [],
  /** 처음부터 승인 창을 열어 둘 사람 id(알림 딥링크 · 데모). */
  initialApproveId = null,
  /** 캘리브레이션 확정 뒤 재작업 안내(§8.3)를 표 위에 띄운다. 캘리브레이션을 끈 사이클은 false. */
  calibrationConfirmed = false,
  /** 일괄 승인 결과 한 줄 `{ tone: 'success'|'neutral'|'error', text }`(§8.6 · R-15). */
  bulkResult = null,
  commentMax = 500,
  /** { name, title, roleLabel } — 패널 위 보는 사람 줄(팀 평가 관리 일곱 화면 공통 · 평가 현황과 같은 모양). 없으면 안 그린다. */
  viewer = null,
  labels: providedLabels,
  /** onApproveSelected(ids) — 고른 사람 일괄 승인. 없으면 머리 버튼을 그리지 않는다. */
  onApproveSelected,
  /** onApprove(memberId, finalComment) — 승인 창 [승인]. 실패하면 throw(창 안에 알린다). */
  onApprove,
  /** onRequestEdit(memberId) — [HR에게 수정 요청]. 없으면 버튼을 그리지 않는다. */
  onRequestEdit,
  /** onPolishComment(memberId, text) — 승인 창 [개선 방향으로 다듬기]. 없으면 버튼을 그리지 않는다. */
  onPolishComment,
  onSelect,
}) {
  const L = useMemo(() => ({ ...DEFAULT_LABELS, ...(providedLabels || {}) }), [providedLabels]);
  const [selectedId, setSelectedId] = useState(initialSelectedId ?? rows[0]?.memberId ?? null);
  const [checked, setChecked] = useState(() => new Set(initialCheckedIds));
  const [approveId, setApproveId] = useState(initialApproveId);
  const selected = rows.find((r) => r.memberId === selectedId) ?? null;
  const approveRow = rows.find((r) => r.memberId === approveId) ?? null;

  const pick = (id) => {
    setSelectedId(id);
    onSelect?.(id);
  };
  const toggle = (id) =>
    setChecked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const statusOf = (row) => STATUS_META[row.status] ?? STATUS_META.pending;

  return (
    <div className="evc-root etr-root">
      {approveRow && (
        <EvalTeamReportApproveModal
          row={approveRow}
          L={L}
          commentMax={commentMax}
          onPolishComment={onPolishComment}
          onApprove={onApprove}
          onClose={() => setApproveId(null)}
        />
      )}
      {viewer && (
        // 모양은 평가 현황(EvalTeamStatusCanvas)의 보는 사람 줄 — 같은 클래스를 쓴다
        <div className="evts-persona">
          <span className="evts-who">
            <span className="evts-avatar" aria-hidden="true">{String(viewer.name || '').slice(0, 1)}</span>
            <span className="evts-who-text">
              <span className="evts-name">{viewer.name}</span>
              {viewer.title && <span className="evts-role">{viewer.title}</span>}
            </span>
          </span>
          {viewer.roleLabel && <span className="evts-role">{viewer.roleLabel}</span>}
        </div>
      )}
      <section className="etr-panel" data-testid="etr-panel">
        <div className="etr-panel-head">
          <h2 className="etr-panel-title">{L.title}</h2>
          {onApproveSelected && (
            <Button
              variant="secondary"
              size="sm"
              className="etr-bulk"
              onClick={() => {
                // 체크는 어느 줄이나 켤 수 있다(시안) — 이미 승인·발송된 줄은 일괄 승인에 싣지 않는다
                const ids = rows.filter((r) => checked.has(r.memberId) && isApprovable(r.status)).map((r) => r.memberId);
                if (ids.length > 0) onApproveSelected(ids);
              }}
              data-testid="etr-approve-selected"
            >
              {L.approveSelected}
            </Button>
          )}
        </div>
        <div className="etr-split">
          {/* 왼쪽: 팀원 표 */}
          <div className="etr-roster">
            {calibrationConfirmed && (
              <div className="etr-notice is-warning" data-testid="etr-rework">
                <AlertIcon size={20} />
                <div className="etr-notice-text">
                  <p className="etr-notice-title">{L.reworkTitle}</p>
                  <p className="etr-notice-body">{L.reworkBody}</p>
                  <p className="etr-notice-sub">{L.reworkSub}</p>
                </div>
              </div>
            )}
            {bulkResult && (
              <div className={`etr-notice is-${bulkResult.tone}`} role="status" data-testid="etr-bulk-result">
                {bulkResult.tone === 'success' ? (
                  <CheckCircleIcon size={20} />
                ) : bulkResult.tone === 'error' ? (
                  <AlertIcon size={20} />
                ) : (
                  <InfoIcon size={20} />
                )}
                <div className="etr-notice-text">
                  <p className="etr-notice-title">{bulkResult.text}</p>
                </div>
              </div>
            )}
            {rows.length === 0 ? (
              <p className="etr-empty">{L.empty}</p>
            ) : (
              // 공용 명단 표(PW-839 check:roster-tables) — 칸 여백·선·글자는 .rt-table.etr-table 이 시안(trr-table)대로 덮는다
              <RosterTable fixed scroll="none" tableClassName="etr-table">
                <RosterTable.Head>
                  <RosterTable.HeadCell width={52} aria-hidden="true" />
                  <RosterTable.HeadCell>{L.colName}</RosterTable.HeadCell>
                  <RosterTable.HeadCell width={76}>{L.colGrade}</RosterTable.HeadCell>
                  <RosterTable.HeadCell width={92}>{L.colStatus}</RosterTable.HeadCell>
                </RosterTable.Head>
                <RosterTable.Body>
                  {rows.map((row) => {
                    const st = statusOf(row);
                    const on = row.memberId === selectedId;
                    return (
                      <RosterTable.Row
                        key={row.memberId}
                        className={on ? 'is-picked' : undefined}
                        aria-selected={on}
                        data-testid={`etr-row-${row.memberId}`}
                      >
                        <RosterTable.Cell className="etr-check">
                          {/* 시안은 모든 줄의 체크를 같은 모양으로 둔다(승인·발송된 줄도). 일괄 승인은 승인할 수 있는 줄만 보낸다 */}
                          <Checkbox
                            checked={checked.has(row.memberId)}
                            onChange={() => toggle(row.memberId)}
                            aria-label={L.selectRow.replace('{name}', row.name)}
                          />
                        </RosterTable.Cell>
                        <RosterTable.Cell>
                          <span className="etr-who">
                            <button type="button" className="etr-name" onClick={() => pick(row.memberId)}>
                              <Person row={row} />
                            </button>
                            {row.gradeAdjusted && <span className="etr-flag">{L.gradeAdjusted}</span>}
                          </span>
                        </RosterTable.Cell>
                        <RosterTable.Cell>
                          <span className={`etr-status is-${row.gradeTone || 'neutral'}`}>{row.gradeLabel}</span>
                        </RosterTable.Cell>
                        <RosterTable.Cell>
                          <span className={`etr-status is-${st.tone}`}>{L[st.key]}</span>
                        </RosterTable.Cell>
                      </RosterTable.Row>
                    );
                  })}
                </RosterTable.Body>
              </RosterTable>
            )}
            {/* 상태 범례 — 기획 화면의 팀원 목록 아래 줄 */}
            <p className="etr-legend">
              <span className="etr-status is-warning">{L.legendPending}</span>
              <span className="etr-status is-success">{L.legendApproved}</span>
              <span className="etr-status is-danger">{L.legendReturned}</span>
            </p>
          </div>

          {/* 오른쪽: 고른 사람의 리포트 */}
          <div>
            {selected && (
              <article className="etr-preview" data-testid={`etr-preview-${selected.memberId}`}>
                <header className="etr-preview-head">
                  <div className="etr-preview-titles">
                    <h3 className="etr-preview-title">
                      <span className="etr-avatar is-sm" aria-hidden="true">
                        {selected.initial ?? (selected.name || '').slice(0, 1)}
                      </span>
                      <span className="etr-preview-title-text">
                        {L.previewTitle.replace('{name}', selected.name)}
                      </span>
                    </h3>
                    <p className="etr-preview-meta">
                      <span>{L.previewMeta}</span>
                      {selected.aiGenerated !== false && <span className="etr-status is-ai">{L.aiBadge}</span>}
                      <span className={`etr-status is-${selected.gradeTone || 'neutral'}`}>
                        {L.finalGrade.replace('{grade}', selected.gradeLabel)}
                      </span>
                      {(selected.status === 'returned' || selected.status === 'sent') && (
                        <span className={`etr-status is-${statusOf(selected).tone}`}>{L[statusOf(selected).key]}</span>
                      )}
                    </p>
                  </div>
                  <div className="etr-preview-action">
                    {isApprovable(selected.status) && (
                      <>
                        {onRequestEdit && (
                          <Button variant="ghost" onClick={() => onRequestEdit(selected.memberId)}>
                            {L.requestEdit}
                          </Button>
                        )}
                        <Button
                          variant="primary"
                          onClick={() => setApproveId(selected.memberId)}
                          data-testid="etr-approve"
                        >
                          {L.approve}
                        </Button>
                      </>
                    )}
                    {selected.status === 'approved' && (
                      <span className="etr-done etr-status is-success">
                        <CheckCircleIcon size={20} />
                        {L.approvedMark}
                      </span>
                    )}
                  </div>
                </header>
                <div className="etr-preview-note">
                  {isApprovable(selected.status) && <p>{L.noteBefore}</p>}
                  {selected.status === 'approved' && <p>{L.noteApproved}</p>}
                  {(selected.status === 'approved' || selected.status === 'sent') && <p>{L.noteAfter}</p>}
                </div>
                {selected.leaderComment && (
                  <section className="etr-comment">
                    <h4 className="etr-comment-title">{L.leaderComment}</h4>
                    <p className="etr-comment-text">“{selected.leaderComment}”</p>
                  </section>
                )}
                <dl className="etr-dl">
                  {(selected.sections || []).map((s) => (
                    <div className="etr-dl-row" key={s.label}>
                      <dt>{s.label}</dt>
                      <dd>{s.text}</dd>
                    </div>
                  ))}
                </dl>
              </article>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
