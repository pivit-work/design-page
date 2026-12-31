import { useState } from 'react';
import { presetNeedsPersonValues, requestsPassingPreset, valueField } from './evalTableFilter.js';
import { useTableFilter } from './useTableFilter.js';

/** 먼저 볼 것부터 — 검토 대기 → 위원회 검토 중 → 작성 중 → 승인 → 반려. */
export const PR_STATUS_ORDER = ['submitted', 'committee_review', 'draft', 'approved', 'rejected'];

/**
 * 승진 요청 목록의 거르기 · 찾기 · 정렬(요약 정책 §9.F.5 · pivit-work PW-1749 ④). 창의 조건과 고른 프리셋은 따로 두고
 * 둘 다 맞는 요청만 남긴다. 사람 정보를 못 받은 요청(평가자로만 보는 사람)이 있으면 그 정보로 거르는 프리셋은 뺀다.
 */
export function usePromotionRequestTable({ L, requests, statusMeta, presets }) {
  const statusOf = (r) => (statusMeta[r.status] ? r.status : 'draft');
  const statusLabel = (r) => statusMeta[statusOf(r)].label;
  const fields = [
    valueField('status', L.prColStatus, requests, statusLabel, PR_STATUS_ORDER.map((k) => statusMeta[k].label)),
    valueField('team', L.prColDept, requests, (r) => r.dept ?? null),
  ];
  const filtering = useTableFilter(requests, fields);
  const [query, setQuery] = useState('');
  const [presetId, setPresetId] = useState(null);
  const [sort, setSort] = useState({ key: null, dir: 'asc' });

  const hasPersonValues = requests.every((r) => r.filterValues);
  const usable = presets.filter((p) => hasPersonValues || !presetNeedsPersonValues(p));
  const preset = usable.find((p) => p.id === presetId) ?? null;
  const q = query.trim().toLowerCase();
  const rank = (r) => PR_STATUS_ORDER.indexOf(statusOf(r));
  const text = { name: (r) => r.memberName, dept: (r) => r.dept, requester: (r) => r.requesterName };
  const dir = sort.dir === 'desc' ? -1 : 1;
  const compare = (a, b) => {
    if (!text[sort.key]) return (rank(a) - rank(b)) * dir;
    const [va, vb] = [text[sort.key](a) || '', text[sort.key](b) || ''];
    if (!va || !vb) return Number(!va) - Number(!vb);
    return va.localeCompare(vb, 'ko') * dir;
  };
  const passing = preset ? requestsPassingPreset(filtering.shown, preset, L) : filtering.shown;
  const shown = passing
    .filter((r) => !q || [r.memberName, r.dept, r.requesterName].some((v) => String(v ?? '').toLowerCase().includes(q)))
    .sort(compare);

  const pickedStatus = filtering.filter.includeConds.status ?? [];
  const status = pickedStatus.length === 0
    ? 'all'
    : pickedStatus.length === 1 ? PR_STATUS_ORDER.find((k) => statusMeta[k].label === pickedStatus[0]) : null;
  const setStatus = (key) => filtering.setFilter((prev) => {
    const includeConds = { ...prev.includeConds };
    if (key === 'all') delete includeConds.status;
    else includeConds.status = [statusMeta[key].label];
    return { ...prev, includeConds };
  });

  return {
    ...filtering,
    shown,
    matched: filtering.shown.length,
    fields,
    columns: [
      { key: 'name', label: L.prColName },
      { key: 'dept', label: L.prColDept },
      { key: 'requester', label: L.prRequester },
      { key: 'status', label: L.prColStatus },
    ],
    statusOf,
    status,
    setStatus,
    query,
    setQuery,
    sort,
    setSort,
    presets: usable,
    presetId: preset?.id ?? null,
    setPresetId,
    filterOn: filtering.active,
    clear: () => {
      filtering.clear();
      setQuery('');
      setPresetId(null);
    },
  };
}
