import Button from '../shared/Button.jsx';
import { ChevronLeftGlyph } from '../shared/lineIcons.jsx';
import { dayInText } from '../shared/displayDay.js';

/** 박스 안 맨 위 줄 — «‹ 사이클 목록» · 사이클 이름 · 기간 (spec-calibration §3.2 «박스 안»). */
export default function CalibCycleBackRow({ label, name, period, onBack }) {
  return (
    <div className="evs-cw-back-row evs-cbx-back-row" data-testid="evs-cbx-back-row">
      <Button className="evs-cw-back" onClick={onBack} data-testid="evs-cbx-back">
        <ChevronLeftGlyph size={16} />
        {label}
      </Button>
      <span className="evc-card-name" data-role="cycle-name">{name}</span>
      {period && <span className="evc-card-meta evs-cbx-back-period">{dayInText(period)}</span>}
    </div>
  );
}
