import { useState } from 'react';
import Button from '../shared/Button.jsx';

/**
 * RecordMaterialsFold — 회의록 창의 «재료» 묶음을 한 칸(창 폭 1024px 미만)에서 접는 틀 (pivit-work PW-3566).
 *
 * 두 칸(창 폭 1024px 이상)에서는 오른쪽 재료 칸이 늘 펼쳐져 있어 한 줄 요약과 [펼치기]는 보이지 않는다 —
 * 보이고 숨기는 것은 `meetings.css` 의 `@media` 가 한다(같은 DOM).
 *
 * Props:
 *   summary         접힌 한 줄 — 「메모 없음 · 녹음 없음 · Meet 녹취 들어감 · 첨부 2」 (caller 가 만든다)
 *   startCollapsed  처음에 접어 둘지 (요약이 이미 있는 회의록). 요약이 아직 없으면 false 로 펼친 채 시작한다
 *   labels          { expand, collapse } — [펼치기] · [접기]
 *   children        재료 줄·첨부·재생기·회의 중 메모
 */
export default function RecordMaterialsFold({ summary, startCollapsed = false, labels, children }) {
  const [open, setOpen] = useState(!startCollapsed);
  return (
    <div className={`mtg-record-fold${open ? ' is-open' : ' is-collapsed'}`} data-testid="meeting-materials-fold">
      <div className="mtg-record-fold-bar">
        <span className="mtg-record-fold-summary" data-testid="meeting-materials-fold-summary">{summary}</span>
        <Button
          variant="secondary"
          size="sm"
          aria-expanded={open}
          onClick={() => setOpen((v) => !v)}
          data-testid="meeting-materials-fold-toggle"
        >
          {open ? labels.collapse : labels.expand}
        </Button>
      </div>
      <div className="mtg-record-fold-body">{children}</div>
    </div>
  );
}
