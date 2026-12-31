import { useState } from 'react';
import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import { FieldInfo } from './evalFieldMeta.jsx';

const fill = (str, vars) => String(str).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));

/**
 * 경영진 대시보드 «역량/업적 비율 분석» 아래의 «역량 탁월 N명 · 역량 미흡 N명» (pivit-work PW-1749 · 요약 정책 §9.F.2).
 * 버튼을 누르면 그 명단이 아래에 펼쳐지고 다시 누르면 닫힌다. 누가 드는지 · 반올림은 서버가 정한다 — 여기서는 보이기만 한다.
 *
 * @param {object} props.L
 * @param {Array}  props.people  [{ memberId, name, dept, competencyGap: { side: 'excellent'|'lacking', competencyPct, workPct, diffPoints } | null }]
 * @param {number} props.points  기준값(%p) — ⓘ 문장이 이 값을 읽는다
 * @param {React.ReactNode} [props.pending] 명단을 아직 못 받았을 때 대신 그릴 것(받는 중 · 실패)
 */
export default function EvalCompetencyGapList({ L, people, points, pending = null }) {
  const [open, setOpen] = useState(null);
  if (pending) return <div className="evs-gap">{pending}</div>;
  const of = (side) => people.filter((p) => p.competencyGap?.side === side);
  const sides = [
    { key: 'excellent', label: L.j1GapExcellent, rows: of('excellent') },
    { key: 'lacking', label: L.j1GapLacking, rows: of('lacking') },
  ];
  const shown = sides.find((s) => s.key === open);
  const pct = (n) => fill(L.j1GapPct, { n });
  const signed = (n) => fill(L.j1GapPoints, { n: `${n > 0 ? '+' : '−'}${Math.abs(n)}` });
  return (
    <Stack gap="md" className="evs-gap" testId="evs-j1-gap">
      <Stack gap="md" direction="row" wrap>
        {sides.map((s) => (
          <Button
            key={s.key}
            variant="secondary"
            size="sm"
            aria-expanded={open === s.key}
            onClick={() => setOpen((cur) => (cur === s.key ? null : s.key))}
            data-testid={`evs-j1-gap-${s.key}`}
          >
            {fill(s.label, { n: s.rows.length })}
          </Button>
        ))}
        <FieldInfo description={fill(L.j1GapInfo, { p: points })} />
      </Stack>
      {shown && (shown.rows.length === 0 ? (
        <p className="evc-empty-sub" data-testid="evs-j1-gap-empty">{L.j1GapEmpty}</p>
      ) : (
        <div className="evs-leader-table" role="table" data-testid="evs-j1-gap-list">
          <div className="evs-leader-row evs-gap-row evs-leader-head" role="row">
            <span role="columnheader">{L.j1GapColName}</span>
            <span role="columnheader">{L.deptColDept}</span>
            <span role="columnheader" className="evs-leader-num">{L.j1GapColComp}</span>
            <span role="columnheader" className="evs-leader-num">{L.j1GapColWork}</span>
            <span role="columnheader" className="evs-leader-num">{L.j1GapColDiff}</span>
          </div>
          {shown.rows.map((p) => (
            <div className="evs-leader-row evs-gap-row" role="row" key={p.memberId} data-testid="evs-j1-gap-row">
              <span role="cell" className="evs-leader-name">{p.name}</span>
              <span role="cell" className="evs-leader-dept">{p.dept}</span>
              <span role="cell" className="evs-leader-num">{pct(p.competencyGap.competencyPct)}</span>
              <span role="cell" className="evs-leader-num">{pct(p.competencyGap.workPct)}</span>
              <span role="cell" className="evs-leader-num">{signed(p.competencyGap.diffPoints)}</span>
            </div>
          ))}
        </div>
      ))}
    </Stack>
  );
}
