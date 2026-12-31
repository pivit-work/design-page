import EvalTableFilterModal from './EvalTableFilterModal.jsx';
import { fmt, teamConditionsOf } from './evalTableFilter.js';
import { usePresetDraft } from './useTableFilter.js';

/** 승진 요청 목록의 [필터] 창 — 상태 · 대상자 부서(pivit-work PW-1749 ④). `table` 은 usePromotionRequestTable() 값. */
export default function EvalPromotionRequestFilter({ L, table, requests, onSavePreset, canSharePreset }) {
  const draft = usePresetDraft();
  if (!table.open) return null;
  return (
    <EvalTableFilterModal
      L={L}
      title={L.prWindowTitle}
      description={L.prWindowDesc}
      preview={fmt(L.prWindowPreview, { n: table.matched, total: requests.length, k: table.excluded })}
      rows={requests}
      fields={table.fields}
      filter={table.filter}
      onFilter={table.setFilter}
      onClose={() => table.setOpen(false)}
      onSavePreset={onSavePreset}
      conditionsToSave={teamConditionsOf}
      saveHint={L.prWindowSaveHint}
      canSharePreset={canSharePreset}
      draft={draft}
    />
  );
}
