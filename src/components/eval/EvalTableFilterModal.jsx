import Button from '../shared/Button.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import DateInput from '../shared/DateInput.jsx';
import { rangeMark } from '../shared/displayDay.js';
import { CloseGlyph } from '../shared/lineIcons.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import EvalChipPicker from './EvalChipPicker.jsx';
import { CALIB_RANGE_FIELDS, EMPTY_CALIB_FILTER, presetToCalibFilter } from './evalTableFilter.js';

/**
 * 표 위 [필터] 창 — 캘리브레이션 표(spec-calibration §6.3)와 경영진 대시보드의 부서별 분석 표 · 승진 요청 목록
 * (요약 정책 §9.F.5 · pivit-work PW-1749 ④)이 같은 창을 쓴다.
 *
 * @param {object}   props.L
 * @param {string}   props.title
 * @param {string}   props.description
 * @param {string}   props.preview     지금 조건에 걸린 수 한 줄
 * @param {Array}    props.rows
 * @param {Array}    props.fields      [{ key, label, values, get(row) }]
 * @param {object}   props.filter      { includeConds, includeOp, excludeConds, excludeIds, ranges }
 * @param {Function} props.onFilter    setState 처럼 값이나 (이전) => 값
 * @param {Function} props.onClose
 * @param {boolean}  [props.byPerson]  한 줄이 사람인 표 — 값마다 인원 수 · 기간 · 개인 제외 칸이 선다
 * @param {Array}    [props.presets]
 * @param {Function} [props.onDeletePreset]
 * @param {Function} [props.onSavePreset]  (이름, 조건, 공용) => Promise. 없으면 저장 칸이 없다
 * @param {Function} [props.conditionsToSave] (filter) => 저장할 조건 | null(저장할 것이 없다)
 * @param {string}   [props.saveHint]   저장 칸 아래 한 줄
 * @param {boolean}  [props.canSharePreset]
 * @param {object}   [props.draft]     usePresetDraft() — 저장 칸에 적던 이름
 */
export default function EvalTableFilterModal({
  L,
  title,
  description,
  preview,
  rows,
  fields,
  filter,
  onFilter,
  onClose,
  byPerson = false,
  presets = [],
  onDeletePreset,
  onSavePreset,
  conditionsToSave = (f) => ({ ...f, ranges: f.ranges ?? {} }),
  canSharePreset = false,
  saveHint,
  draft,
}) {
  const savedConditions = onSavePreset ? conditionsToSave(filter) : null;
  const setRange = (key, edge, value) =>
    onFilter((prev) => {
      const ranges = { ...(prev.ranges || {}) };
      const next = { ...(ranges[key] || {}), [edge]: value };
      if (!next.from && !next.to) delete ranges[key];
      else ranges[key] = next;
      return { ...prev, ranges };
    });
  const toggleMember = (mid) =>
    onFilter((fs) => {
      const ids = fs.excludeIds || [];
      return {
        ...fs,
        excludeIds: ids.includes(mid) ? ids.filter((x) => x !== mid) : [...ids, mid],
      };
    });
  const toggleCond = (which, key, value) =>
    onFilter((prev) => {
      const conds = { ...(prev[which] || {}) };
      const cur = conds[key] || [];
      const next = cur.includes(value)
        ? cur.filter((v) => v !== value)
        : [...cur, value];
      if (next.length === 0) delete conds[key];
      else conds[key] = next;
      return { ...prev, [which]: conds };
    });
  /* PW-2716 — 값이 많은 칸의 «선택 해제»·줄마다 인원 수. 인원은 표 전체에서 그 값을 가진 사람 수다. */
  const clearCond = (which, key) =>
    onFilter((prev) => {
      const conds = { ...(prev[which] || {}) };
      delete conds[key];
      return { ...prev, [which]: conds };
    });
  const valueCount = (f, v) =>
    rows.filter((r) => {
      const got = f.get(r);
      return Array.isArray(got) ? got.includes(v) : got === v;
    }).length;
  const palette = (which, tone) => (
    <div>
      {fields.map((f) => (
        <div key={f.key} className="evs-cw-filter-field">
          <div className="evs-cw-filter-field-label">{f.label}</div>
          <EvalChipPicker
            items={f.values}
            isOn={(v) => (filter[which]?.[f.key] || []).includes(v)}
            onToggle={(v) => toggleCond(which, f.key, v)}
            onClear={() => clearCond(which, f.key)}
            tone={tone}
            countOf={byPerson ? (v) => valueCount(f, v) : undefined}
            listClassName="evs-cw-filter-chips"
            searchLabel={f.label}
            L={L}
            testId={`evs-cw-filter-field-${f.key}`}
            renderChip={(v, on) => (
              <Button
                className={`evs-cw-chip${on ? ` is-on tone-${tone}` : ''}`}
                onClick={() => toggleCond(which, f.key, v)}
              >
                {on ? (tone === 'red' ? '✕ ' : '✓ ') : ''}
                {v}
              </Button>
            )}
          />
        </div>
      ))}
    </div>
  );
  return (
    <ModalShell
      title={title}
      description={description}
      titleId="evs-cw-filter-title"
      closeLabel={L.cwClose}
      onClose={() => onClose()}
      zIndex={1000}
      className="evc-shell is-wide"
      overlayTestId="evs-cw-filter-modal"
      footer={
        <>
          <Button
            className="tl-group-modal-btn tl-group-modal-btn-secondary"
            onClick={() => onFilter(EMPTY_CALIB_FILTER)}
          >
            {L.cwFilterClear}
          </Button>
          <Button
            className="tl-group-modal-btn tl-group-modal-btn-primary"
            data-testid="evs-cw-filter-apply"
            onClick={() => onClose()}
          >
            {L.cwFilterApply}
          </Button>
        </>
      }
    >
      <div className="evc-shell-body">
        {/* §6.2·§6.3 매칭 실시간 프리뷰 — 칩을 누를 때마다 바로 바뀐다. */}
        <div
          className="evs-cw-filter-preview"
          aria-live="polite"
          data-testid="evs-cw-filter-preview"
        >
          {preview}
        </div>
        {presets.length > 0 && (
          <div
            className="evs-cw-filter-presets"
            data-testid="evs-cw-filter-presets"
          >
            <span className="evs-cw-filter-presets-label">
              {L.cwFilterPresetsLabel}
            </span>
            {presets.map((p) => (
              <span key={p.id} className="evs-cw-filter-preset-item">
                <Button
                  className="evs-cw-filter-preset-pill"
                  onClick={() => onFilter(presetToCalibFilter(p, L.noneLabel))}
                  data-testid="evs-cw-filter-preset-pill"
                >
                  {p.name}
                  <span className="evs-cw-filter-preset-tag">
                    {p.isShared ? L.cwFilterPresetShared : L.cwFilterPresetMine}
                  </span>
                </Button>
                {onDeletePreset && p.canDelete && (
                  <Button
                    className="evs-cw-filter-preset-del"
                    aria-label={`${L.cwFilterPresetDelete}: ${p.name}`}
                    title={L.cwFilterPresetDelete}
                    onClick={() => onDeletePreset(p.id)}
                    data-testid="evs-cw-filter-preset-delete"
                  >
                    <CloseGlyph size={12} />
                  </Button>
                )}
              </span>
            ))}
          </div>
        )}
        <div className="evs-cw-filter-body">
          <div>
            <div className="evs-cw-filter-sec-head">
              <span className="evs-cw-filter-sec-title">
                {L.cwFilterInclude}
              </span>
              {fields.length > 1 && (
              <div className="evs-cw-filter-op">
                <span className="evs-cw-filter-op-label">
                  {L.cwFilterFieldOp}
                </span>
                {/* 하나만 고르는 두 값 — 공용 세그먼트 버튼 (PW-1891) */}
                <SegmentedControl
                  items={['AND', 'OR'].map((op) => ({ value: op, label: op, testId: `evs-cw-filter-op-${op}` }))}
                  value={filter.includeOp}
                  onChange={(op) =>
                    onFilter((prev) => ({
                      ...prev,
                      includeOp: op,
                    }))
                  }
                  ariaLabel={L.cwFilterFieldOp}
                />
              </div>
              )}
            </div>
            {palette('includeConds', 'accent')}
            {/* §4.2 6·7번 — 입사일·최종 승급일 범위. 포함 조건의 한 항목이라 필드 간 조합(AND/OR)을 따른다. */}
            {byPerson && (
            <div className="evs-cw-filter-field" data-testid="evs-cw-filter-ranges">
              <div className="evs-cw-filter-field-label">{L.cwFilterRangeTitle}</div>
              {CALIB_RANGE_FIELDS.map((key) => {
                const r = filter.ranges?.[key] || {};
                const label =
                  key === 'hireDate' ? L.cwFilterRangeHireDate : L.cwFilterRangePromotedAt;
                return (
                  <div key={key} className="evs-cw-filter-range">
                    <span className="evs-cw-filter-range-label">{label}</span>
                    <DateInput
                      className="evs-cw-create-input evs-cw-filter-range-input"
                      value={r.from || ''}
                      max={r.to || undefined}
                      onChange={(v) => setRange(key, 'from', v)}
                      aria-label={`${label} ${L.cwFilterRangeFrom}`}
                      data-testid={`evs-cw-filter-range-${key}-from`}
                    />
                    <span aria-hidden>{rangeMark()}</span>
                    <DateInput
                      className="evs-cw-create-input evs-cw-filter-range-input"
                      value={r.to || ''}
                      min={r.from || undefined}
                      onChange={(v) => setRange(key, 'to', v)}
                      aria-label={`${label} ${L.cwFilterRangeTo}`}
                      data-testid={`evs-cw-filter-range-${key}-to`}
                    />
                  </div>
                );
              })}
            </div>
            )}
          </div>
          <div className="evs-cw-filter-sec-exclude">
            <span className="evs-cw-filter-sec-title">
              {L.cwFilterExclude}{' '}
              <span className="evs-cw-filter-sec-hint">
                · {L.cwFilterExcludeHint}
              </span>
            </span>
            {palette('excludeConds', 'red')}
          </div>
        </div>
        {/* §6.3 특정 개인 수동 제외 — 대상자 칩을 누르면 빠지고(취소선), 다시 누르면 돌아온다. */}
        {byPerson && (
        <div className="evs-cw-filter-excluded" data-testid="evs-cw-filter-members">
          <span className="evs-cw-filter-sec-title">
            {L.cwFilterMembersTitle}
            {filter.excludeIds?.length > 0 &&
              ` · ${L.cwExcludedTitle} ${filter.excludeIds.length}`}{' '}
            <span className="evs-cw-filter-sec-hint">· {L.cwFilterMembersHint}</span>
          </span>
          <EvalChipPicker
            items={rows}
            keyOf={(r) => r.memberId}
            textOf={(r) => r.name}
            isOn={(r) => !!filter.excludeIds?.includes(r.memberId)}
            onToggle={(r) => toggleMember(r.memberId)}
            onClear={() => onFilter((fs) => ({ ...fs, excludeIds: [] }))}
            tone="red"
            people
            listClassName="evs-cw-filter-excluded-list evs-cw-filter-members-list"
            searchLabel={L.cwFilterMembersTitle}
            L={L}
            renderChip={(r, off) => (
              <Button
                className={`evs-cw-chip evs-cw-member-chip${off ? ' is-excluded' : ''}`}
                aria-pressed={off}
                title={off ? L.cwExcludedRemove : L.cwExcludeMember}
                onClick={() => toggleMember(r.memberId)}
                data-testid="evs-cw-filter-member-chip"
              >
                {r.name}
              </Button>
            )}
          />
        </div>
        )}
        {/* PW-1053 — 저장이 받아들여지는 사람에게만 그린다(호출부가 핸들러를 넘기는 사람).
            이름은 저장이 «성공한 뒤에» 비운다 — 실패하면 적은 이름이 남는다(PW-966 과 같은 틀). */}
        {onSavePreset && (
        <div className="evs-cw-filter-save">
          <input
            className="evs-cw-create-input evs-cw-filter-save-name"
            placeholder={L.cwFilterPresetNamePlaceholder}
            value={draft.name}
            onChange={(e) => draft.setName(e.target.value)}
            data-testid="evs-cw-filter-preset-name"
          />
          {canSharePreset && (
          <Checkbox
            checked={draft.shared}
            onChange={(e) => draft.setShared(e.target.checked)}
            label={L.cwFilterPresetShareLabel}
            data-testid="evs-cw-filter-preset-shared"
          />
          )}
          <Button
            className="evc-btn is-ghost"
            disabled={!draft.name.trim() || draft.saving || !savedConditions}
            onClick={() => {
              draft.setSaving(true);
              Promise.resolve(
                onSavePreset(
                  draft.name.trim(),
                  savedConditions,
                  canSharePreset && draft.shared,
                ),
              ).then(
                () => {
                  draft.setSaving(false);
                  draft.setName('');
                  draft.setShared(false);
                },
                () => draft.setSaving(false),
              );
            }}
            data-testid="evs-cw-filter-preset-save"
          >
            {L.cwFilterPresetSave}
          </Button>
        </div>
        )}
        {onSavePreset && saveHint && <p className="evs-cw-filter-sec-hint">{saveHint}</p>}
      </div>
    </ModalShell>
  );
}
