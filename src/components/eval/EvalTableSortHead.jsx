import Button from '../shared/Button.jsx';

/** 부서별 분석 표 · 승진 요청 목록의 머리글 한 칸 — 누르면 오름↔내림. `SortTh` 와 같은 화살표를 쓴다. */
export default function EvalTableSortHead({ sortKey, label, sort, onSort, className = 'evs-leader-num', testIdPrefix = 'evs-j1-th' }) {
  const active = sort.key === sortKey;
  return (
    <span
      role="columnheader"
      className={className}
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <Button
        className={`evs-j1-sort${active ? ' is-active' : ''}`}
        onClick={() =>
          onSort((prev) =>
            prev.key === sortKey
              ? { key: sortKey, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
              : { key: sortKey, dir: 'asc' },
          )
        }
        data-testid={`${testIdPrefix}-${sortKey}`}
      >
        {label}
        <span className="evs-cw-th-arrow">{active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</span>
      </Button>
    </span>
  );
}
