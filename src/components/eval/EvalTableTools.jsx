import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import { DownloadGlyph, FunnelGlyph } from '../shared/lineIcons.jsx';

/**
 * 표 바로 위 도구 줄 — 프리셋 알약 → [필터] → 필터 초기화 → CSV(요약 정책 §9.F.5 · pivit-work PW-1749 ④).
 * 알약은 누르면 그 조건으로 거르고, 다시 누르면 푼다.
 */
export default function EvalTableTools({ L, testId, presets = [], presetId = null, onPreset, filterOn, onOpenFilter, onReset, onExportCsv }) {
  return (
    <Stack gap="md" direction="row" wrap testId={`${testId}-tools`}>
      {presets.map((p) => (
        <Button key={p.id} className="evd-chip" aria-pressed={presetId === p.id} onClick={() => onPreset(presetId === p.id ? null : p.id)} data-testid={`${testId}-preset`}>
          {p.isShared ? L.j4Shared : L.j4Personal} · {p.name}
        </Button>
      ))}
      <Button
        variant="ghost"
        size="sm"
        className={filterOn ? 'evs-cw-filter-btn is-active' : undefined}
        onClick={onOpenFilter}
        data-testid={`${testId}-filter`}
      >
        <FunnelGlyph size={14} />
        {L.cwFilterBtn}
        {filterOn ? ' ●' : ''}
      </Button>
      <Button variant="ghost" size="sm" className="evtl-plain" onClick={onReset} data-testid={`${testId}-reset`}>{L.j4Reset}</Button>
      {onExportCsv && (
        <Button variant="ghost" size="sm" onClick={onExportCsv} data-testid={`${testId}-csv`}>
          <DownloadGlyph size={14} />
          {L.j4Csv}
        </Button>
      )}
    </Stack>
  );
}
