import Radio from '../shared/Radio.jsx';
import Select from '../shared/Select.jsx';
import Button from '../shared/Button.jsx';
import Spinner from '../shared/Spinner.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import RosterTable from '../shared/RosterTable.jsx';

/**
 * PW-3691 · spec-calibration §7.6 · screen-eval-cycle-summary.policy.md §10.G.11 — 캘리브레이션 «조정 방식»과 위원 의견 등급.
 *
 * - `CalibAdjustmentModeField` — 위원회 만들기 창(② 참여 위원 아래)·위원 관리 창(명단 위)·사이클 위자드 카드의 라디오 둘.
 *   모양은 공용 `Radio variant="card"` + 이름/설명 두 줄(내 설정 «선호 설정» 탭과 같은 짜임).
 * - `CalibOpinionSummary` — 위원장 · HR 표의 «위원 의견» 칸: «의견 2/3 · A 1 · B 1» + «의견 갈림» 딱지. 누르면 펼친다.
 * - `CalibMyOpinion` — 위원 표의 «내 의견» 칸: 확정 전 셀렉트(옆 «1차→위원회 조정» 셀렉트와 같은 모양), 확정 뒤 글자.
 * - `CalibOpinionEntriesRow` — 펼친 줄: 위원마다 «이름 · 등급» / «아직 고르지 않음». 위원장 자기 줄은 셀렉트.
 */

const fill = (str, vars) =>
  String(str ?? '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] == null ? '' : String(vars[k])));

export const ADJUSTMENT_MODES = ['chair_only', 'committee_opinion'];

/** 사이클 위자드처럼 다른 글 묶음을 받는 화면에서도 같은 글이 서게 기본 글을 둔다(앱은 같은 키로 덮는다). */
const MODE_TEXT = {
  cwModeLabel: '조정 방식',
  cwModeChairOnly: '위원장 단독',
  cwModeChairOnlyDesc: '위원장이 등급을 조정하고 확정합니다.',
  cwModeOpinion: '위원 의견 모아 위원장 결정',
  cwModeOpinionDesc: '위원마다 대상자별 의견 등급을 고르고, 위원장이 모인 의견을 보고 등급을 정해 확정합니다.',
  cwModeSaving: '조정 방식 저장 중',
};

export function CalibAdjustmentModeField({
  L: labels,
  value,
  onChange,
  readOnly = false,
  pending = false,
  name = 'calib-adjustment-mode',
  testId = 'evs-cw-mode',
}) {
  const L = { ...MODE_TEXT, ...Object.fromEntries(Object.entries(labels ?? {}).filter(([, v]) => v != null)) };
  const current = value === 'committee_opinion' ? 'committee_opinion' : 'chair_only';
  const labelOf = (m) => (m === 'committee_opinion' ? L.cwModeOpinion : L.cwModeChairOnly);
  const descOf = (m) => (m === 'committee_opinion' ? L.cwModeOpinionDesc : L.cwModeChairOnlyDesc);
  return (
    <div className="evs-cw-create-section" data-testid={testId}>
      <div className="evs-cw-create-lbl" id={`${name}-label`}>
        {L.cwModeLabel}
        {pending && (
          <span className="dp-busy-inline" role="status" aria-label={L.cwModeSaving} data-testid={`${testId}-pending`}>
            <Spinner size={14} />
          </span>
        )}
      </div>
      {readOnly ? (
        <div className="evs-cw-mode-readonly" data-testid={`${testId}-readonly`}>
          <span className="evs-cw-mode-option-label">{labelOf(current)}</span>
          <span className="evs-cw-mode-option-desc">{descOf(current)}</span>
        </div>
      ) : (
        <div className="evs-cw-mode-options" role="radiogroup" aria-labelledby={`${name}-label`}>
          {ADJUSTMENT_MODES.map((m) => (
            <Radio
              key={m}
              variant="card"
              name={name}
              value={m}
              checked={current === m}
              disabled={pending}
              onChange={() => onChange?.(m)}
              data-testid={`${testId}-${m}`}
              label={
                <span className="evs-cw-mode-option">
                  <span className="evs-cw-mode-option-label">{labelOf(m)}</span>
                  <span className="evs-cw-mode-option-desc">{descOf(m)}</span>
                </span>
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}

/** «의견 {고른 수}/{고를 수 있는 수} · {등급} {인원} · …» — 등급은 체계 순서, 0명은 빠진다. */
export function opinionSummaryText(L, op) {
  const head = fill(L.cwOpinionCount, { picked: op?.picked ?? 0, eligible: op?.eligible ?? 0 });
  const parts = (op?.counts ?? []).map((c) => `${c.label} ${c.count}`);
  return [head, ...parts].join(' · ');
}

/** summary 정책 §10.G.11 «오류» — 의견만 못 읽었을 때 칸 자리: «의견을 불러오지 못했습니다» + «다시 시도» 링크. 표의 다른 칸은 그대로. */
export function CalibOpinionLoadFailed({ L, onRetry }) {
  return (
    <span className="evs-cw-opinion-cell" data-testid="evs-cw-opinion-failed">
      <span className="evs-cw-opinion-none">{L.cwOpinionLoadFailed}</span>
      {onRetry && (
        <Button className="evc-link-btn" onClick={onRetry} data-testid="evs-cw-opinion-retry">
          {L.cwOpinionRetry}
        </Button>
      )}
    </span>
  );
}

export function CalibOpinionSummary({ L, op, expanded, onToggle }) {
  if (!op) return <span className="evs-cw-muted" />;
  return (
    <span className="evs-cw-opinion-cell">
      <Button
        variant="ghost"
        size="sm"
        aria-expanded={!!expanded}
        data-testid="evs-cw-opinion-toggle"
        onClick={() => onToggle?.()}
      >
        {opinionSummaryText(L, op)}
      </Button>
      {op.split && (
        <StatusBadge tone="warning" className="evc-status-badge evs-cw-opinion-split" data-testid="evs-cw-opinion-split">
          {L.cwOpinionSplit}
        </StatusBadge>
      )}
    </span>
  );
}

function OpinionSelect({ L, grades, value, onPick, pending, ariaLabel, testId }) {
  return (
    <span className="evs-cw-opinion-cell">
      <Select
        className="evs-cw-adjust-select"
        data-testid={testId}
        aria-label={ariaLabel}
        aria-busy={pending || undefined}
        value={value ?? ''}
        disabled={pending}
        onChange={(e) => onPick?.(e.target.value || null)}
      >
        <option value="">{value ? L.cwOpinionClear : L.cwOpinionPlaceholder}</option>
        {grades.map((g) => (
          <option key={g.gradeKey} value={g.gradeKey}>
            {g.label}
          </option>
        ))}
      </Select>
      {pending && (
        <span className="dp-busy-inline" role="status" aria-label={L.cwOpinionSaving} data-testid={`${testId}-pending`}>
          <Spinner size={14} />
        </span>
      )}
    </span>
  );
}

export function CalibMyOpinion({ L, op, grades, rowName, onPick, pending }) {
  if (!op) return <span className="evs-cw-muted" />;
  const labelOf = (k) => grades.find((g) => g.gradeKey === k)?.label ?? '';
  if (!op.canPick) {
    return (
      <span className="evs-cw-opinion-text" data-testid="evs-cw-my-opinion-text">
        {op.mine ? labelOf(op.mine) : ''}
      </span>
    );
  }
  return (
    <OpinionSelect
      L={L}
      grades={grades}
      value={op.mine}
      onPick={onPick}
      pending={pending}
      ariaLabel={`${rowName} ${L.cwColMyOpinion}`}
      testId="evs-cw-my-opinion"
    />
  );
}

/** 위원장 자기 줄만 셀렉트다 — `canPick` 은 위원장이 보는 모음 표에서만 참이 된다(HR 은 늘 거짓). */
/** 위원마다 고른 의견 목록 — 표의 펼친 줄과 비교 창(PW-3740 §4.6) 칸이 같이 쓴다. */
export function CalibOpinionEntriesList({ L, op, grades, rowName, onPick, pending }) {
  if (!op?.entries) return null;
  return (
    <ul className="evs-cw-opinion-list">
      {op.entries.map((e) => (
        <li key={e.userId} className="evs-cw-opinion-entry" data-testid="evs-cw-opinion-entry">
          <span className="evs-cw-opinion-name">{e.name}</span>
          {e.chair && <span className="evs-cw-myrole tone-chair">{L.cwRoleChair}</span>}
          <span className="evs-cw-opinion-sep">·</span>
          {e.chair && op.canPick ? (
            <OpinionSelect
              L={L}
              grades={grades}
              value={e.gradeKey}
              onPick={onPick}
              pending={pending}
              ariaLabel={`${rowName} ${L.cwColOpinions}`}
              testId="evs-cw-chair-opinion"
            />
          ) : (
            <span className={e.gradeKey ? 'evs-cw-opinion-text' : 'evs-cw-opinion-none'}>
              {e.gradeKey ? e.gradeLabel : L.cwOpinionNotPicked}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

export function CalibOpinionEntriesRow({ L, op, grades, colSpan, rowName, onPick, pending }) {
  if (!op?.entries) return null;
  return (
    <RosterTable.Row data-testid="evs-cw-opinion-entries">
      <RosterTable.Cell colSpan={colSpan} className="evs-cw-detail-cell">
        <CalibOpinionEntriesList L={L} op={op} grades={grades} rowName={rowName} onPick={onPick} pending={pending} />
      </RosterTable.Cell>
    </RosterTable.Row>
  );
}
