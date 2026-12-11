import rowKey from './rowKey.js';
import { useOkrLabels } from './okr-labels.jsx';

/**
 * OkrLinkedParents — 연결된 상위 OKR 섹션.
 * 헤더(제목 20/30 + 상위 링크 알약들) + 흰 요약 카드 세로 줄(카드 높이 116). 바깥 테두리 상자는 없다
 * (Figma 17999:46689 · 2026-12-11 개정). 보드 맨 위 줄 왼쪽 칸에 선다 — `OkrBoard` 의 `linked`.
 */
export default function OkrLinkedParents({ links, parents }) {
  const L = useOkrLabels();
  return (
    <div className="okr-p-linked">
      <div className="okr-p-linked-head">
        <span className="okr-p-linked-title">{L('board.linkedParents')}</span>
        {links.map((link, i) => (
          <span key={rowKey(link, i, 'label')} className={`okr-p-linked-link is-${link.tone || 'blue'}`}>{link.label}</span>
        ))}
      </div>
      <div className="okr-p-linked-cards">
        {parents.map((parent, i) => (
          <div className="okr-p-linked-card" key={rowKey(parent, i, 'label')}>
            <p className="okr-p-linked-label">{parent.label}</p>
            <p className="okr-p-linked-name">{parent.title}</p>
            <p className="okr-p-linked-sub">{parent.summary}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
