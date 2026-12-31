import Button from '../shared/Button.jsx';
import Chip from '../shared/Chip.jsx';
import Stack from '../shared/Stack.jsx';
import { DownloadIcon } from './evalIcons.jsx';

/**
 * 표 바로 위 도구 줄 — 프리셋 알약 → [필터] → 필터 초기화 → CSV(요약 정책 §9.F.5 · pivit-work PW-1749 ④).
 * 알약은 누르면 그 조건으로 거르고, 다시 누르면 푼다.
 */
export default function EvalTableTools({ L, testId, presets = [], presetId = null, onPreset, filterOn, onOpenFilter, onReset, onExportCsv }) {
  return (
    <Stack gap="sm" direction="row" wrap testId={`${testId}-tools`}>
      {presets.map((p) => (
        <Chip key={p.id} selected={presetId === p.id} onClick={() => onPreset(presetId === p.id ? null : p.id)} data-testid={`${testId}-preset`}>
          {p.isShared ? L.j4Shared : L.j4Personal} · {p.name}
        </Chip>
      ))}
      <Button
        variant="secondary"
        size="sm"
        className={`evs-cw-tool evs-cw-filter-btn${filterOn ? ' is-active' : ''}`}
        onClick={onOpenFilter}
        data-testid={`${testId}-filter`}
      >
        {L.cwFilterBtn}
        {filterOn ? ' ●' : ''}
      </Button>
      <Button variant="ghost" size="sm" onClick={onReset} data-testid={`${testId}-reset`}>{L.j4Reset}</Button>
      {onExportCsv && (
        <Button variant="secondary" size="sm" onClick={onExportCsv} data-testid={`${testId}-csv`}>
          <DownloadIcon size={16} />
          {L.j4Csv}
        </Button>
      )}
    </Stack>
  );
}
