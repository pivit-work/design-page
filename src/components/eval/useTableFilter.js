import { useState } from 'react';
import { EMPTY_CALIB_FILTER, isCalibFilterActive, rowExcludedByCalibFilter, rowPassesCalibFilter } from './evalTableFilter.js';

/** 필터 창의 «프리셋 저장» 칸에 적던 이름 · 공용 여부 — 창을 닫았다 열어도 남는다. */
export function usePresetDraft() {
  const [name, setName] = useState('');
  const [shared, setShared] = useState(false);
  const [saving, setSaving] = useState(false);
  return { name, setName, shared, setShared, saving, setSaving };
}

/** 표 하나의 필터 창 상태와 걸러진 줄. */
export function useTableFilter(rows, fields) {
  const [filter, setFilter] = useState(EMPTY_CALIB_FILTER);
  const [open, setOpen] = useState(false);
  return {
    filter,
    setFilter,
    open,
    setOpen,
    active: isCalibFilterActive(filter),
    shown: rows.filter((r) => rowPassesCalibFilter(r, filter, fields)),
    excluded: rows.filter((r) => rowExcludedByCalibFilter(r, filter, fields)).length,
    clear: () => setFilter(EMPTY_CALIB_FILTER),
  };
}
