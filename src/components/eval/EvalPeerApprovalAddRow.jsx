import { useState } from 'react';
import Button from '../shared/Button.jsx';
import RosterTable from '../shared/RosterTable.jsx';

/**
 * EvalPeerApprovalAddRow — 동료리뷰어 승인 표 안 «+ 동료 리뷰어 직접 추가» 를 누르면 펼치는 입력 줄(이름 · 추가 · 취소).
 * 표 한 줄 전체(4칸)를 쓴다. (2026-12-09 EvalPeerApprovalCanvas 에서 파일당 부품 하나로 뗌)
 *
 * Props: L(라벨 addPlaceholder · addSubmit · addCancel) · onAdd(name) · onCancel
 */
export default function EvalPeerApprovalAddRow({ L, onAdd, onCancel }) {
  const [name, setName] = useState('');
  return (
    <RosterTable.Row className="evpa-add">
      <RosterTable.Cell colSpan={4}>
        <div className="evpa-add-in">
          <input
            className="evc-input"
            type="text"
            value={name}
            placeholder={L.addPlaceholder}
            aria-label={L.addPlaceholder}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />
          <Button variant="secondary" disabled={!name.trim()} onClick={() => onAdd?.(name.trim())}>
            {L.addSubmit}
          </Button>
          <Button variant="ghost" onClick={onCancel}>
            {L.addCancel}
          </Button>
        </div>
      </RosterTable.Cell>
    </RosterTable.Row>
  );
}
