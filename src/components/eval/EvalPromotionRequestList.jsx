import { useState } from 'react';
import Button from '../shared/Button.jsx';
import Chip from '../shared/Chip.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { ChevronDownIcon, ChevronUpIcon } from './evalIcons.jsx';
import EvalPromotionRequestFilter from './EvalPromotionRequestFilter.jsx';
import EvalTableSortHead from './EvalTableSortHead.jsx';
import EvalTableTools from './EvalTableTools.jsx';
import { fmt } from './evalTableFilter.js';
import { PR_STATUS_ORDER, usePromotionRequestTable } from './usePromotionRequestTable.js';

/**
 * PW-2691 — 승진 요청 목록. 대상자마다 1건까지라 대상자 수만큼 쌓인다(예시 60건이면 화면이 약 17,800px 로 늘었다).
 * 요약 정책 §9.F.4 «HR 조회 — 전체 승진 요청 목록 조회 (상태 필터 포함)»: 상태 칩(개수)·이름·부서·요청자 검색,
 * 한 줄 목록(이름 · 부서 · 요청자 · 상태 딱지)을 눌러 펼치고, 목록은 카드 안에서만 스크롤한다.
 * 순서는 먼저 볼 것부터 — 검토 대기 → 위원회 검토 중 → 작성 중 → 승인 → 반려(개발이 정함 · 커트 11-10 시안).
 * 9블록에서 이름을 누르면(selectedMemberId) 그 사람 요청만 펼쳐 보이고, [전체 목록 보기]로 돌아간다.
 * 누가 보이는지는 서버가 이미 걸러 보낸다(§9.F.4-A) — 여기서는 거르기·찾기만 한다.
 */
/**
 * [PW-1749 ④] 요약 정책 §9.F.5 — 머리를 눌러 정렬하고, 캘리브레이션 표와 같은 [필터] 창 · 프리셋을 쓰고, CSV 는 지금 보이는 줄 그대로다.
 * 상태 칩은 [필터] 창의 «상태» 조건과 한 값이다.
 *
 * @param {Array}    props.presets          filterPresets — 캘리브레이션과 같은 목록
 * @param {Function} [props.onSavePreset]   없으면 저장 칸이 없다
 * @param {boolean}  [props.canSharePreset]
 * @param {Function} [props.onExportCsv]    (보이는 요청들) — 없으면 버튼이 없다(HR 만)
 */
export default function EvalPromotionRequestList({
  L,
  requests,
  selectedMemberId,
  onShowAll,
  statusMeta,
  presets = [],
  onSavePreset,
  canSharePreset,
  onExportCsv,
}) {
  const table = usePromotionRequestTable({ L, requests, statusMeta, presets });
  const [toggled, setToggled] = useState(() => new Set());
  const { statusOf } = table;
  const picked = selectedMemberId ? requests.filter((r) => r.memberId === selectedMemberId) : null;
  const shown = picked ?? table.shown;
  const chips = [
    { key: 'all', label: L.prFilterAll, n: requests.length },
    ...PR_STATUS_ORDER.map((k) => ({ key: k, label: statusMeta[k].label, n: requests.filter((r) => statusOf(r) === k).length })),
  ];
  const toggle = (id) => setToggled((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  return (
    <>
      <div className="evs-ov-head evs-pr-head">
        <h3 className="evc-card-name">{L.prTitle}</h3>
        {selectedMemberId ? (
          <Button className="evs-pr-showall" onClick={onShowAll}>{L.prShowAll}</Button>
        ) : requests.length > 0 && (
          <span className="evs-head-meta" data-testid="evs-pr-total">{fmt(L.prCount, { n: requests.length })}</span>
        )}
      </div>
      {requests.length === 0 || (picked && picked.length === 0) ? (
        <p className="evc-empty-sub">{L.prEmpty}</p>
      ) : (
        <>
          {!picked && (
            <div className="evs-pr-tools">
              <EvalTableTools
                L={L}
                testId="evs-pr"
                presets={table.presets}
                presetId={table.presetId}
                onPreset={table.setPresetId}
                filterOn={table.filterOn}
                onOpenFilter={() => table.setOpen(true)}
                onReset={table.clear}
                onExportCsv={onExportCsv && (() => onExportCsv(shown))}
              />
              <div className="evs-pr-chips" role="group" aria-label={L.prFilterLabel}>
                {chips.map((c) => (
                  <Chip key={c.key} selected={table.status === c.key} onClick={() => table.setStatus(c.key)} data-testid={`evs-pr-chip-${c.key}`}>
                    {c.label} <span className="evs-pr-chip-n">{c.n}</span>
                  </Chip>
                ))}
              </div>
              <SearchInput
                className="dp-search evs-pr-search"
                value={table.query}
                onChange={(e) => table.setQuery(e.target.value)}
                placeholder={L.prSearch}
                data-testid="evs-pr-search"
              />
            </div>
          )}
          {shown.length === 0 ? (
            <FilteredEmpty
              text={L.prFilterEmpty}
              clearLabel={L.clearFilters}
              onClear={table.clear}
              testId="evs-pr-filter-empty"
            />
          ) : (
            <div className="evs-pr-list" data-testid="evs-pr-list">
              {!picked && (
                <div className="evs-leader-head evs-pr-sort" role="row" aria-label={L.prSortLabel}>
                  {table.columns.map((c) => (
                    <EvalTableSortHead key={c.key} sortKey={c.key} label={c.label} sort={table.sort} onSort={table.setSort} className={`evs-pr-sort-${c.key}`} testIdPrefix="evs-pr-th" />
                  ))}
                </div>
              )}
              {shown.map((r) => {
                const meta = statusMeta[statusOf(r)];
                // 9블록에서 고른 사람은 펼친 채로 — 누르면 접힌다
                const open = picked ? !toggled.has(r.memberId) : toggled.has(r.memberId);
                const fields = [
                  { label: L.prF1, val: r.evalHistorySummary },
                  { label: L.prF2, val: r.reviewBackground },
                  { label: L.prF3, val: r.levelRoleExamples },
                  { label: L.prF4, val: r.additionalNotes },
                  // §9.F.4 위원회 검토 결과 — 의견이 있을 때만.
                  { label: L.prCommitteeNote, val: r.committeeNote },
                ].filter((f) => f.val);
                return (
                  <div className={`evs-pr-card${open ? ' is-open' : ''}`} key={r.memberId} data-testid="evs-pr-card">
                    <Button
                      className="evs-pr-card-head"
                      aria-expanded={open}
                      onClick={() => toggle(r.memberId)}
                      data-testid="evs-pr-row"
                    >
                      <span className="evs-leader-avatar">{(r.memberName || '?').slice(0, 1)}</span>
                      <span className="evs-pr-who">
                        <span className="evs-pr-name">{r.memberName || r.memberId}</span>
                        <span className="evs-pr-sub">{r.dept} · {L.prRequester}: {r.requesterName || r.requesterId}</span>
                      </span>
                      <StatusBadge className={`evs-lp-tag tone-${meta.tone}`}>{meta.label}</StatusBadge>
                      <span className="evs-pr-chev" aria-hidden>{open ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}</span>
                    </Button>
                    {open && fields.length > 0 && (
                      <div className="evs-pr-body">
                        {fields.map((f) => (
                          <div className="evs-pr-field" key={f.label}>
                            <div className="evs-pr-field-label">{f.label}</div>
                            <div className="evs-pr-field-val">{f.val}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
      <EvalPromotionRequestFilter L={L} table={table} requests={requests} onSavePreset={onSavePreset} canSharePreset={canSharePreset} />
    </>
  );
}
