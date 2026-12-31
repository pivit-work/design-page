import { useState } from 'react';
import Button from '../shared/Button.jsx';
import Chip from '../shared/Chip.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import { ArrowRightIcon, LockIcon } from './evalIcons.jsx';
import { opinionSummaryText } from './CalibOpinionParts.jsx';
import { clockText } from '../shared/displayDay.js';

/**
 * pivit-work PW-3752 · spec-calibration §7.6.1 · screen-eval-cycle-summary.policy.md §10.G.13 — 캘리브레이션 표의
 * 단계별 등급 칸(셀프 점수 · 하향 차수)과 위원장 · 인사 담당자용 «변경 이력» 칸 · 옆 패널.
 *
 * 디자이너 원본이 없어 시안(designer-first `after/calib-history.html`)대로 같은 화면의 디자이너 값을 빌렸다(design-review):
 * 패널 틀은 어필 옆 패널(`.evs-cw-appeal-panel` · `.evs-cw-review*`), 기록 줄은 조정 기록(`.evs-cw-timeline-*`),
 * 위원 칩은 공용 `Chip`, 실패 줄은 레벨 조정 작은 창의 실패 칸(`.evs-cw-lvadj-pop-error`).
 */

const fill = (str, vars) =>
  String(str ?? '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? '' : String(vars[k])));

/** 시안 문구(기획서 §10.G.13 그대로). 앱은 같은 키로 덮는다. */
export const CALIB_HISTORY_TEXT = {
  cwColSelf: '셀프',
  cwColSelfSub: '점수 · {max}점 만점',
  cwColSelfSubNoMax: '점수',
  cwColRound: '{n}차',
  cwColRoundFirstSub: '조직장',
  cwColAdjustGrade: '조정 등급',
  cwColAdjustGradeSub: '위원장 결정',
  cwAdjustViewOnly: '조회',
  cwAdjustViewOnlyHint: '최종 등급은 위원장만 고릅니다',
  cwColHistory: '변경 이력',
  cwSelfHidden: '비공개',
  cwNotSubmitted: '미제출',
  cwRoundSkipped: '',
  cwHistCount: '이력 {n}',
  cwHistChanged: '바뀜 {n}',
  cwHistOpen: '{name} 변경 이력 열기',
  cwHistTitle: '{name} · 변경 이력',
  cwHistClose: '닫기',
  cwHistDone: '확정 완료',
  // §10.G.13 «확정 뒤» — 표 위 안내(패널 안에는 머리 «확정 완료» 딱지만).
  cwHistDoneNote: '확정 완료 · 조회 전용입니다. 이력은 그대로 남아 볼 수 있습니다.',
  // §10.G.13 «위원 시점» — 표 위 안내.
  cwHistMemberNote: '위원은 내 의견 칸에서 자기 의견 등급만 고르고 봅니다. 다른 위원의 의견과 변경 이력은 보이지 않습니다. 최종 등급은 위원장이 고릅니다.',
  cwHistLoading: '변경 이력 불러오는 중',
  cwHistFailed: '변경 이력을 불러오지 못했습니다.',
  cwHistRetry: '다시 시도',
  cwHistSumSelf: '셀프',
  cwHistSumAdjust: '조정',
  cwHistSumOpinion: '위원 의견',
  cwHistAdjustNone: '조정 없음',
  cwHistChipsLabel: '위원별 보기',
  cwHistChipAll: '전체 {n}',
  cwHistChipPerson: '{name} {n}',
  cwHistListLabel: '변경 이력 (최신이 위)',
  cwHistKindOpinion: '의견 등급',
  cwHistKindAdjust: '조정 등급',
  cwHistFirstPick: '처음 고름',
  cwHistCleared: '비움',
  cwHistNote: '사유: {note}',
  cwHistEmpty: '아직 바뀐 기록이 없습니다.',
  cwHistEmptySub: '위원이 의견 등급을 고르거나 위원장이 조정 등급을 고르면 여기에 쌓입니다.',
  cwHistPersonEmpty: '{name} 님이 고르거나 바꾼 기록이 없습니다.',
};

const T = (L, k) => L?.[k] ?? CALIB_HISTORY_TEXT[k];

/** 서버가 새 칸(`leaderRounds`)을 실어 보내는 표인가 — 옛 응답이면 종전 «현재 등급» 칸을 그대로 그린다. */
export function hasStageColumns(calibTable) {
  return Array.isArray(calibTable?.leaderRounds);
}

/** 셀프 칸 머리 보조 줄의 만점 — 점수가 있는 첫 줄의 척도. 없으면 null. */
export function selfScoreMax(rows) {
  const r = (rows ?? []).find((x) => x?.selfScore?.kind === 'score');
  return r ? r.selfScore.max : null;
}

/** 셀프 칸 — «3.8 / 5» · «비공개»(흐린 글) · «미제출»(회색 딱지). */
export function CalibSelfScore({ L, value }) {
  if (!value) return <span className="evs-cw-muted" />;
  if (value.kind === 'hidden') {
    return (
      <span className="evs-cw-muted" data-testid="evs-cw-self-hidden">
        {T(L, 'cwSelfHidden')}
      </span>
    );
  }
  if (value.kind === 'not_submitted') {
    return (
      <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-self-missing">
        {T(L, 'cwNotSubmitted')}
      </StatusBadge>
    );
  }
  return (
    <span className="evs-cw-self-score" data-testid="evs-cw-self-score">
      {Number(value.value).toFixed(1)}
      <span className="evs-cw-num"> / {value.max}</span>
    </span>
  );
}

/** 하향 차수 칸 — 등급 딱지 · «미제출» · 건너뛴 차수는 빈칸. */
export function CalibRoundGrade({ L, grade, toneOf }) {
  if (!grade || grade.state === 'skipped') {
    return (
      <span className="evs-cw-muted" data-testid="evs-cw-round-skipped">
        {T(L, 'cwRoundSkipped')}
      </span>
    );
  }
  if (grade.state === 'not_submitted' || !grade.gradeKey) {
    return (
      <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-round-missing">
        {T(L, 'cwNotSubmitted')}
      </StatusBadge>
    );
  }
  return (
    <StatusBadge className={`evs-cw-badge tone-${toneOf(grade.gradeKey)}`} data-testid="evs-cw-round-grade">
      {grade.gradeLabel}
    </StatusBadge>
  );
}

/** «변경 이력» 칸 — [이력 N] 단추 + 바꾼 기록이 있으면 «바뀜 M». */
export function CalibHistoryCell({ L, row, open, onOpen }) {
  if (row.historyCount == null) return <span className="evs-cw-muted" />;
  return (
    <span className="evs-cw-opinion-cell">
      <Button
        variant="secondary"
        size="sm"
        aria-pressed={!!open}
        aria-label={fill(T(L, 'cwHistOpen'), { name: row.name })}
        data-testid="evs-cw-history-open"
        onClick={() => onOpen?.(row.memberId)}
      >
        {fill(T(L, 'cwHistCount'), { n: row.historyCount })}
      </Button>
      {(row.historyChangedCount ?? 0) > 0 && (
        <StatusBadge className="evc-status-badge tone-info" data-testid="evs-cw-history-changed">
          {fill(T(L, 'cwHistChanged'), { n: row.historyChangedCount })}
        </StatusBadge>
      )}
    </span>
  );
}

/** 시각 — `YYYY-MM-DD HH:mm`(보는 사람 브라우저 시계). */
function fmtAt(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso ?? '');
  const p = (n) => String(n).padStart(2, '0');
  return clockText(`${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`);
}

function HistoryEntry({ L, e }) {
  const from = e.fromGradeKey ? <StatusBadge className="evs-cw-badge tone-muted">{e.fromGradeLabel}</StatusBadge> : null;
  const to = e.toGradeKey ? <StatusBadge className="evs-cw-badge tone-accent">{e.toGradeLabel}</StatusBadge> : null;
  const arrow = (
    <span className="ev-flow-arrow" aria-hidden="true">
      <ArrowRightIcon size={12} />
    </span>
  );
  return (
    <li className="evs-cw-timeline-item is-hist" data-testid="evs-cw-history-entry">
      <div className="evs-cw-hist-head">
        <span className="evs-cw-opinion-name">{e.actorName}</span>
        <span className={`evs-cw-myrole ${e.actorRole === 'chair' ? 'tone-chair' : 'tone-member'}`}>
          {e.actorRole === 'chair' ? T(L, 'cwRoleChair') : T(L, 'cwRoleMember')}
        </span>
        <StatusBadge className="evc-type-badge">
          {e.kind === 'adjust' ? T(L, 'cwHistKindAdjust') : T(L, 'cwHistKindOpinion')}
        </StatusBadge>
        <span className="evs-cw-timeline-at">{fmtAt(e.at)}</span>
      </div>
      <div className="evs-cw-timeline-move evs-cw-hist-move" data-testid="evs-cw-history-move">
        {!from ? (
          <>
            {T(L, 'cwHistFirstPick')} {to}
          </>
        ) : !to ? (
          <>
            {from}
            {arrow}
            {T(L, 'cwHistCleared')}
          </>
        ) : (
          <>
            {from}
            {arrow}
            {to}
          </>
        )}
      </div>
      {e.note ? (
        <div className="evs-cw-review-reason">
          <div className="evs-cw-review-reason-body">{fill(T(L, 'cwHistNote'), { note: e.note })}</div>
        </div>
      ) : null}
    </li>
  );
}

/**
 * 옆 패널 본문. `history` = `{ memberId, loading, failed, entries, readOnly }`(앱이 이력 API 로 채운다).
 * 칩 위원은 의견 모음 명단(위원장 · 위원 순) 뒤에 기록에만 있는 사람(빠진 위원 · 위원장 단독 세션의 위원장)을 잇는다.
 */
export function CalibChangeHistoryPanel({
  L,
  row,
  history,
  opinion,
  showOpinion,
  hrView,
  closed,
  toneOf,
  adjustKey,
  onClose,
  onRetry,
}) {
  const [who, setWho] = useState({ memberId: null, id: null });
  const pickedWho = who.memberId === row.memberId ? who.id : null;
  const entries = history?.entries ?? [];
  const people = [];
  const seen = new Set();
  for (const p of opinion?.entries ?? []) {
    if (seen.has(p.userId)) continue;
    seen.add(p.userId);
    people.push({ id: p.userId, name: p.name });
  }
  for (const e of entries) {
    if (seen.has(e.actorId)) continue;
    seen.add(e.actorId);
    people.push({ id: e.actorId, name: e.actorName });
  }
  const shown = pickedWho ? entries.filter((e) => e.actorId === pickedWho) : entries;
  const pickedName = people.find((p) => p.id === pickedWho)?.name ?? '';
  const rounds = row.roundGrades ?? [];
  let body;
  if (history?.loading) {
    body = (
      <SkeletonList count={6} height={12} gap={12} role="status" aria-label={T(L, 'cwHistLoading')} data-testid="evs-cw-history-loading" />
    );
  } else if (history?.failed) {
    body = (
      <div className="evs-cw-review-error evs-cw-lvadj-pop-error" role="alert" data-testid="evs-cw-history-failed">
        <span className="evs-cw-lvadj-pop-error-text">{T(L, 'cwHistFailed')}</span>
        <Button variant="secondary" size="sm" onClick={() => onRetry?.()} data-testid="evs-cw-history-retry">
          {T(L, 'cwHistRetry')}
        </Button>
      </div>
    );
  } else {
    body = (
      <>
        <div className="evc-card evs-cw-review-card" data-testid="evs-cw-history-summary">
          <div className="evs-cw-review-grid">
            <div>
              <div className="evs-cw-review-k">{T(L, 'cwHistSumSelf')}</div>
              <div className="evs-cw-review-v">
                <CalibSelfScore L={L} value={row.selfScore} />
              </div>
            </div>
            {rounds.map((g) => (
              <div key={g.round}>
                <div className="evs-cw-review-k">{fill(T(L, 'cwColRound'), { n: g.round })}</div>
                <div className="evs-cw-review-v">
                  <CalibRoundGrade L={L} grade={g} toneOf={toneOf} />
                </div>
              </div>
            ))}
            <div>
              <div className="evs-cw-review-k">{T(L, 'cwHistSumAdjust')}</div>
              <div className="evs-cw-review-v">
                {adjustKey ? (
                  <StatusBadge className={`evs-cw-badge tone-${toneOf(adjustKey)}`}>{row.calibratedGradeLabel}</StatusBadge>
                ) : (
                  <span className="evs-cw-muted">{T(L, 'cwHistAdjustNone')}</span>
                )}
              </div>
            </div>
          </div>
          {showOpinion && opinion && (
            <div data-testid="evs-cw-history-opinion">
              <div className="evs-cw-review-k">{T(L, 'cwHistSumOpinion')}</div>
              <span className="evs-cw-opinion-cell">
                <span className="evs-cw-review-v">{opinionSummaryText(L, opinion)}</span>
                {opinion.split && (
                  <StatusBadge tone="warning" className="evc-status-badge evs-cw-opinion-split">
                    {T(L, 'cwOpinionSplit')}
                  </StatusBadge>
                )}
              </span>
            </div>
          )}
        </div>
        <div className="evs-cw-pick-chips" role="group" aria-label={T(L, 'cwHistChipsLabel')}>
          <Chip selected={!pickedWho} onClick={() => setWho({ memberId: row.memberId, id: null })}>
            {fill(T(L, 'cwHistChipAll'), { n: entries.length })}
          </Chip>
          {people.map((p) => (
            <Chip
              key={p.id}
              selected={pickedWho === p.id}
              onClick={() => setWho({ memberId: row.memberId, id: p.id })}
            >
              {fill(T(L, 'cwHistChipPerson'), { name: p.name, n: entries.filter((e) => e.actorId === p.id).length })}
            </Chip>
          ))}
        </div>
        {shown.length > 0 ? (
          <ol className="evs-cw-timeline-list is-hist" aria-label={T(L, 'cwHistListLabel')} data-testid="evs-cw-history-list">
            {shown.map((e) => (
              <HistoryEntry key={e.id} L={L} e={e} />
            ))}
          </ol>
        ) : entries.length === 0 ? (
          <div className="evs-cw-timeline-empty" role="status" data-testid="evs-cw-history-empty">
            {T(L, 'cwHistEmpty')}
            <br />
            {T(L, 'cwHistEmptySub')}
          </div>
        ) : (
          <div className="evs-cw-timeline-empty" role="status" data-testid="evs-cw-history-person-empty">
            {fill(T(L, 'cwHistPersonEmpty'), { name: pickedName })}
          </div>
        )}
      </>
    );
  }
  return (
    <div className="evs-cw-review" role="region" aria-label={fill(T(L, 'cwHistTitle'), { name: row.name })} data-testid="evs-cw-history-panel">
      <div className="evs-cw-review-head">
        <div className="evs-cw-review-title">{fill(T(L, 'cwHistTitle'), { name: row.name })}</div>
        <span className={`evs-cw-myrole ${hrView ? 'tone-hr' : 'tone-chair'}`} data-testid="evs-cw-history-role">
          {hrView ? T(L, 'cwRoleHrView') : T(L, 'cwRoleChair')}
        </span>
        {closed && (
          <StatusBadge className="evc-status-badge tone-neutral" data-testid="evs-cw-history-closed">
            <LockIcon size={12} />
            {'\u00a0'}
            {T(L, 'cwHistDone')}
          </StatusBadge>
        )}
        <Button variant="ghost" size="sm" className="evs-cw-review-status" onClick={() => onClose?.()} data-testid="evs-cw-history-close">
          {T(L, 'cwHistClose')}
        </Button>
      </div>
      {body}
    </div>
  );
}
