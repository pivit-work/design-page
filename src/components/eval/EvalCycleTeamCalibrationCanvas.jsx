import { useMemo, useState } from 'react';
import EvalPageEmpty from './EvalPageEmpty.jsx';
import AvatarPhoto from './AvatarPhoto';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import Button from '../shared/Button.jsx';
import WordTip from '../shared/WordTip.jsx';
import { FieldError } from '../shared/FormField.jsx';
import { isNotifiedFailure } from '../shared/notifiedFailure.js';
import RosterTable from '../shared/RosterTable.jsx';
import { AlertIcon } from './evalIcons.jsx';
// 1차 제출 → 위원회 확정 사이 화살표 — 위원회 탭과 같은 그림이라 공용 한 벌(check:icon-copies)
import { ArrowRightGlyph } from '../shared/lineIcons.jsx';
import { gradeTextTone } from './teamCalibrationGradeTone.js';

/** PW-2684 — 표는 처음 이만큼만 그리고 [N건 더 보기]로 이어 붙인다. */
const PAGE_SIZE = 20;

/**
 * EvalCycleTeamCalibrationCanvas — 매니저(팀장) 팀 캘리브레이션 결과 · 이의(어필). [R8]
 *
 * 팀장은 등급을 직접 조정하지 않는다. 1차 제출 등급과 위원회 확정 등급을 비교하고,
 * 조정된 항목에 대해 사유와 함께 이의(어필)를 제기한다(위원회 1인 재검토).
 * rows/orderedGrades 로 시드, onAppeal(memberId, { reason, gradeChangeLogId }) 위임.
 *
 * 2026-12-09 시안(design-agent screens/eval/team-calib-report.html · PLAN §3-C)부터 흰 판 하나다:
 * 머리(제목 · 조정 건수) → 한 줄 설명 → 위원회가 바꾼 팀원(줄마다 등급 흐름 + [이의(어필)], 이의 입력·접수 사유가
 * 그 줄 아래 열린다) → 조정 없는 팀원 표 → 권한 안내 꼬리 글. 예전 맨 위 «자세히» 안내 카드는 꼬리 글이 됐다.
 * 등급은 딱지가 아니라 색 글자(맨 위 등급 초록 · 맨 아래 빨강 · 그 사이 무채색).
 */

const DEFAULT_LABELS = {
  // 꼬리 글 — `**굵게**` 는 굵은 글자로 그린다(시안 tcr-foot).
  footTitle: '캘리브레이션 등급 조정·확정',
  footTitleSub: '위원회 워크스페이스로 이동',
  redirectSummary: '등급 조정은 위원회가 합니다. 조정된 팀원에게만 이의를 낼 수 있고, 위원회가 다시 검토합니다.',
  redirectBody:
    '등급 조정·확정은 **그 세션의 캘리브레이션 위원장** 권한으로, **성과평가 대시보드 › 캘리브레이션 워크스페이스**(테이블 뷰)에서 일원화되어 수행됩니다. 팀장(1차 평가자)은 이 화면에서 직접 조정하지 않으며, 1차 평가 제출 후 위원회 조정 결과를 **통보**받고 필요 시 **이의(어필)**를 제기합니다.',
  redirectNote:
    '워크스페이스 접근은 **위원 초대(조직장 지정)** 기반입니다. 초대된 위원만 조정·확정할 수 있으며, HR은 조회 전용입니다.',
  resultTitle: '내 팀 캘리브레이션 결과 · 이의(어필)',
  resultDesc: '1차 제출 등급과 위원회 확정 등급을 비교합니다. 조정된 항목은 이의(어필)를 제기할 수 있으며, 위원회가 1인 재검토합니다.',
  adjustedBadge: '위원회 조정 {n}건',
  colMember: '팀원',
  colFirst: '1차 제출',
  // [pivit-work PW-2784 물음 6] 내가 «겸직 조직장» 칸으로 평가한 팀원 — 이름 옆 무채색 꼬리표.
  concurrentTag: '겸직',
  colConcurrent: '겸직 조직장 제출',
  colCommittee: '위원회 확정',
  colAdjust: '조정',
  moreRows: '{n}건 더 보기',
  noChange: '조정 없음',
  appealCta: '이의(어필)',
  appealClose: '닫기',
  appealReasonLabel: '이의 사유',
  appealReasonHint: '위원회 재검토 시 참고됩니다',
  // {name}·{grade} 를 채운다. 비우면 appealPlaceholder 를 쓴다.
  appealPlaceholderFor:
    '{name} 님의 위원회 확정 등급({grade})에 이의가 있는 근거를 구체적으로 작성해주세요. (예: OKR 달성 근거, 성과 사실관계, 평가 컨텍스트 등)',
  appealPlaceholder:
    '위원회 확정 등급에 이의가 있는 근거를 구체적으로 작성해주세요. (예: OKR 달성 근거, 성과 사실관계, 평가 맥락 등)',
  appealCancel: '취소',
  appealSubmit: '이의 접수',
  appealSubmittedBadge: '어필 접수됨',
  // PW-1612 — 위원회가 이 이의의 재검토 화면을 연 뒤.
  appealReviewingBadge: '재검토 중',
  appealAcceptedBadge: '어필 수용',
  appealRejectedBadge: '어필 반려',
  appealReasonTitle: '접수된 이의 사유',
  appealReviewTitle: '위원회 재검토 결과',
  empty: '표시할 팀 캘리브레이션 결과가 없습니다.',
  // PW-486 캘리브레이션을 끈 사이클 — 이의는 「1차 제출 등급 ↔ 위원회 확정 등급」의 차이에
  // 제기하는 것인데 끈 사이클에서는 두 값이 항상 같다. 창구를 열어 두면 팀장이 자기가 매긴
  // 등급에 자기가 이의를 제기하는 구조가 된다(§12.3).
  calibOffTitle: '이 사이클은 캘리브레이션을 사용하지 않습니다',
  calibOffBody:
    '하향 리뷰에서 제출하신 등급이 그대로 최종 등급이 됩니다. 위원회 조정·결과 통보·이의(어필) 절차가 없습니다.',
  // leader §12.3 — 안내 판 아래 평가 현황으로 돌아가는 버튼.
  calibOffBack: '평가 현황으로',
  calibReleasedBanner: '이 사이클은 진행 중 캘리브레이션이 해제되었습니다',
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
function fmt(tpl, vars) {
  return tpl.replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? vars[k] : `{${k}}`));
}
/** `**굵게**` 만 굵은 글자로 — 꼬리 글 라벨용. */
function Rich({ text }) {
  return String(text || '')
    .split('**')
    .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}
function initial(name) {
  return (name || '?').trim().slice(0, 1);
}

function Person({ row, L }) {
  return (
    <span className="evtcx-person">
      <span className="evtcx-avatar">
        <span aria-hidden="true">{initial(row.name)}</span>
        <AvatarPhoto photo={row.avatar} name={row.name} />
      </span>
      <span className="evtcx-person-text">
        <span className="evtcx-person-name">{row.name}</span>
        {row.concurrent && (
          <span className="evtcx-status evtcx-xs" data-testid="evtcal-concurrent-tag">
            {L.concurrentTag}
          </span>
        )}
        <span className="evtcx-person-role">{[row.team, row.job].filter(Boolean).join(' · ')}</span>
      </span>
    </span>
  );
}

export default function EvalCycleTeamCalibrationCanvas({
  cycle,
  rows = [],
  orderedGrades = [],
  adjustedCount = 0,
  /**
   * PW-486 — 이 사이클이 캘리브레이션 단계를 쓰는가. 기본 `true` 라 켠 사이클은 종전과
   * 동일하다. 진행 중 껐지만 조정 이력이 남았으면 호출부가 `true` 로 넘기고
   * `calibrationReleased` 로 해제 사실만 알린다.
   */
  calibrationEnabled = true,
  /** 진행 중 해제됐고 조정 이력이 남아 있다 — 켠 것과 같이 그리되 안내 띠를 얹는다. */
  calibrationReleased = false,
  labels: providedLabels,
  /**
   * 이의 접수. **넘기지 않으면 [이의] 버튼과 입력 창을 그리지 않는다** (PW-1053) — 호출부가
   * 서버 판정(완료된 사이클이면 이의 불가)을 보고 넘길지 정한다.
   */
  onAppeal,
  /**
   * PW-3818 — 서버가 이의 접수를 거절한 이유. 호스트가 거절 문구를 넣고 `onAppeal` 을 reject 하면
   * 열린 입력 창 안 [이의 접수] 줄 바로 위에 남는다(팀원 이의 창과 같은 `FieldError`).
   * 사유를 고치거나 창을 닫거나 다시 접수하면 지운다 — 거절 전에 넘어온 값은 그리지 않는다.
   */
  appealError = null,
  /** 끈 사이클 안내 판의 [평가 현황으로]. 넘기지 않으면 버튼을 그리지 않는다. */
  onBackToStatus,
  /** 처음부터 이의 입력을 펼쳐 둘 팀원(memberId)과 그 칸의 첫 글 — 화면을 그 상태로 여는 자리(데모·딥링크). */
  defaultAppealOpenId = null,
  defaultAppealDraft = '',
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const [openId, setOpenId] = useState(defaultAppealOpenId);
  const [drafts, setDrafts] = useState(() =>
    defaultAppealOpenId ? { [defaultAppealOpenId]: defaultAppealDraft } : {},
  );
  const [busyId, setBusyId] = useState(null);
  // PW-3818 — 거절된 줄(memberId). 이 줄의 창이 열려 있는 동안만 appealError 를 그린다.
  const [failedId, setFailedId] = useState(null);
  const [shown, setShown] = useState(PAGE_SIZE);

  const labelOf = (key) => orderedGrades.find((g) => g.gradeKey === key)?.label ?? key ?? '';
  const grade = (key, size = 'evtcx-sm') => (
    <span className={`evtcx-status ${size} ${gradeTextTone(key, orderedGrades)}`}>{labelOf(key)}</span>
  );

  const submitAppeal = async (row) => {
    const reason = (drafts[row.memberId] || '').trim();
    if (!reason || busyId) return;
    setBusyId(row.memberId);
    setFailedId(null);
    try {
      await onAppeal?.(row.memberId, {
        reason,
        gradeChangeLogId: row.gradeChangeLogId ?? null,
      });
      setOpenId((o) => (o === row.memberId ? null : o));
      setDrafts((d) => ({ ...d, [row.memberId]: '' }));
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)면 창 안에 글을 또 그리지 않는다 — 입력 창과 사유는 그대로.
      if (isNotifiedFailure(e)) return;
      // 거절 이유는 호스트가 appealError 로 넘긴다 — 입력 창과 사유는 그대로 둔다.
      // 기다리는 사이 창을 닫았어도 거절된 줄의 창을 다시 펼쳐 이유를 보인다
      // (기다리는 동안 다른 줄 [이의(어필)]는 잠겨 있어 다른 줄 창을 덮지 않는다).
      setFailedId(row.memberId);
      setOpenId(row.memberId);
    } finally {
      setBusyId(null);
    }
  };

  // PW-486 끈 사이클 — 본문 전체를 안내 판 하나로 대체한다. 결과표도 이의 창구도 두지 않는다.
  if (!calibrationEnabled) {
    return (
      <div className="evc-root evtcx-root">
        <section className="evtcx-panel evtcal-off" data-testid="evtcal-calib-off">
          <h2>{L.calibOffTitle}</h2>
          {cycle?.name && <p className="evtcx-dim">{cycle.name}</p>}
          <p>{L.calibOffBody}</p>
          {onBackToStatus && (
            <Button variant="primary" data-testid="evtcal-calib-off-back" onClick={onBackToStatus}>
              {L.calibOffBack}
            </Button>
          )}
        </section>
      </div>
    );
  }

  const changed = rows.filter((r) => r.changed);
  const unchangedAll = rows.filter((r) => !r.changed);
  const unchanged = [...unchangedAll.filter((r) => !r.concurrent), ...unchangedAll.filter((r) => r.concurrent)];
  const shownUnchanged = unchanged.slice(0, shown);
  const unchangedGroups = [
    { label: L.colFirst, rows: shownUnchanged.filter((r) => !r.concurrent) },
    { label: L.colConcurrent, rows: shownUnchanged.filter((r) => r.concurrent) },
  ].filter((group) => group.rows.length > 0);

  const appealStatus = (appeal) =>
    // 수용 = 성공(초록) · 반려 = 주의(주황) · 접수됨·재검토 중 = 진행(파랑).
    appeal?.status === 'accepted'
      ? { cls: 'is-success', txt: L.appealAcceptedBadge }
      : appeal?.status === 'rejected'
        ? { cls: 'is-warning', txt: L.appealRejectedBadge }
        : appeal?.status === 'reviewing'
          ? { cls: 'is-progress', txt: L.appealReviewingBadge }
          : appeal
            ? { cls: 'is-progress', txt: L.appealSubmittedBadge }
            : null;

  return (
    <div className="evc-root evtcx-root">
      {calibrationReleased && (
        <p className="evtcx-notice" data-testid="evtcal-released">
          <AlertIcon size={20} />
          {L.calibReleasedBanner}
        </p>
      )}

      <section className="evtcx-panel" data-testid="evtcal-result">
        <div className="evtcx-head">
          <h2 className="evtcx-title">
            {L.resultTitle}
            <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />
          </h2>
          <span
            className={`evtcx-status evtcx-sm ${adjustedCount ? 'is-warning' : 'is-plain'}`}
            data-testid="evtcal-adjusted-badge">
            {fmt(L.adjustedBadge, { n: adjustedCount })}
          </span>
        </div>
        <p className="evtcx-body">{cycle?.name ? `${cycle.name} · ${L.resultDesc}` : L.resultDesc}</p>

        {rows.length === 0 && (
          <EvalPageEmpty data-testid="evtcal-empty" title={L.empty} />
        )}

        {/* 위원회가 바꾼 팀원 — 등급 흐름과 이의가 한 자리에서 상태만 바뀐다 */}
        {changed.map((r) => {
          const isOpen = openId === r.memberId;
          const draft = drafts[r.memberId] || '';
          const appeal = r.appeal;
          const st = appealStatus(appeal);
          return (
            <div key={r.memberId} className="evtcal-case is-changed" data-testid="evtcal-row">
              <div className="evtcal-case-head">
                <Person row={r} L={L} />
                <span className="evtcx-flow evtcal-case-flow">
                  <span className="evtcx-dim evtcx-xs">{r.concurrent ? L.colConcurrent : L.colFirst}</span>
                  {grade(r.managerGradeKey)}
                  <ArrowRightGlyph size={14} />
                  <span className="evtcx-dim evtcx-xs">{L.colCommittee}</span>
                  {grade(r.committeeGradeKey)}
                </span>
                <span className="evtcal-case-action">
                  {st ? (
                    <span className={`evtcx-status evtcx-sm ${st.cls}`} data-testid="evtcal-appeal-status">
                      {st.txt}
                    </span>
                  ) : onAppeal ? (
                    <Button
                      variant={isOpen ? 'ghost' : 'primary'}
                      size="sm"
                      // PW-3818 — 다른 줄 접수를 기다리는 동안은 잠근다(응답이 오면 그 줄 창을 닫거나 다시 펼친다).
                      disabled={busyId != null && busyId !== r.memberId}
                      onClick={() => {
                        setFailedId(null);
                        setOpenId(isOpen ? null : r.memberId);
                      }}
                      data-testid="evtcal-appeal-cta">
                      {isOpen ? L.appealClose : L.appealCta}
                    </Button>
                  ) : null}
                </span>
              </div>

              {/* 이의 사유 입력 — 사유 필수 */}
              {isOpen && !appeal && onAppeal && (
                <div className="evtcal-appeal">
                  <div className="evtcal-field">
                    <label className="evtcal-field-label" htmlFor={`evtcal-appeal-${r.memberId}`}>
                      {L.appealReasonLabel} <span className="evtcal-req" aria-hidden="true">*</span>
                    </label>
                    <textarea
                      id={`evtcal-appeal-${r.memberId}`}
                      className="evtcal-textarea"
                      rows={3}
                      value={draft}
                      placeholder={
                        L.appealPlaceholderFor
                          ? fmt(L.appealPlaceholderFor, { name: r.name, grade: labelOf(r.committeeGradeKey) })
                          : L.appealPlaceholder
                      }
                      onChange={(e) => {
                        setFailedId(null);
                        setDrafts((d) => ({ ...d, [r.memberId]: e.target.value }));
                      }}
                      data-testid="evtcal-appeal-textarea"
                    />
                    <p className="evtcal-field-hint">{L.appealReasonHint}</p>
                  </div>
                  {failedId === r.memberId && appealError ? (
                    <FieldError data-testid="evtcal-appeal-error">{appealError}</FieldError>
                  ) : null}
                  <div className="evtcal-appeal-foot">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => {
                        setFailedId(null);
                        setOpenId(null);
                      }}>
                      {L.appealCancel}
                    </Button>
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={!draft.trim() || busyId === r.memberId}
                      onClick={() => submitAppeal(r)}
                      data-testid="evtcal-appeal-submit">
                      {L.appealSubmit}
                    </Button>
                  </div>
                </div>
              )}

              {/* 접수된 이의 사유 + 재검토 결과(읽기 전용) */}
              {appeal && (
                <div className="evtcal-appeal">
                  <div className="evtcal-received">
                    <h4>{L.appealReasonTitle}</h4>
                    <p className="evtcm-text">{appeal.reason}</p>
                  </div>
                  {appeal.reviewNote && (
                    <div className="evtcal-received">
                      <h4>
                        {L.appealReviewTitle}
                        {appeal.reviewedByName ? ` · ${appeal.reviewedByName}` : ''}
                      </h4>
                      <p className="evtcm-text">{appeal.reviewNote}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {/* 조정 없는 팀원 — 칸 이름은 머리줄에 한 번 */}
        {unchanged.length > 0 && (
          <div data-testid="evtcal-table">
            {/* 표 틀은 공용 RosterTable(check:roster-tables). 열 폭(등급 140 · 결과 120)은 머리 칸 width 로 */}
            {unchangedGroups.map((group) => (
              <div key={group.label} className="evtcal-tbl-group">
                <RosterTable fixed scroll="none" tableClassName="evtcal-tbl">
                  <RosterTable.Head>
                    <RosterTable.HeadCell>{L.colMember}</RosterTable.HeadCell>
                    <RosterTable.HeadCell width={140}>{group.label}</RosterTable.HeadCell>
                    <RosterTable.HeadCell width={140}>{L.colCommittee}</RosterTable.HeadCell>
                    <RosterTable.HeadCell width={120} aria-label={L.colAdjust} />
                  </RosterTable.Head>
                  <RosterTable.Body>
                    {group.rows.map((r) => (
                      <RosterTable.Row key={r.memberId} data-testid="evtcal-row">
                        <RosterTable.Cell>
                          <Person row={r} L={L} />
                        </RosterTable.Cell>
                        <RosterTable.Cell>{grade(r.managerGradeKey)}</RosterTable.Cell>
                        <RosterTable.Cell>{grade(r.committeeGradeKey)}</RosterTable.Cell>
                        <RosterTable.Cell>
                          <span className="evtcx-dim evtcx-xs">{L.noChange}</span>
                        </RosterTable.Cell>
                      </RosterTable.Row>
                    ))}
                  </RosterTable.Body>
                </RosterTable>
              </div>
            ))}
            {unchanged.length > shown && (
              <LoadMoreButton
                className="evtcal-more"
                label={fmt(L.moreRows, { n: Math.min(PAGE_SIZE, unchanged.length - shown) })}
                onClick={() => setShown((n) => n + PAGE_SIZE)}
              />
            )}
          </div>
        )}

        {/* 권한 안내 — 판 맨 아래 꼬리 글(예전 «자세히» 안내 카드) */}
        <div className="evtcal-foot" data-testid="evtcal-redirect">
          <h3>
            {L.footTitle} <span className="evtcx-dim">{L.footTitleSub}</span>
          </h3>
          <p>
            <Rich text={L.redirectBody} />
          </p>
          <p>
            <Rich text={L.redirectNote} />
          </p>
        </div>
      </section>
    </div>
  );
}
