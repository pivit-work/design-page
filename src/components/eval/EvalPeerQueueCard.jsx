import { ChevronRightGlyph } from '../shared/lineIcons.jsx';

/**
 * EvalPeerQueueCard — 동료 리뷰 작성 큰 창 왼쪽의 «동료 목록» 카드 (2026-12-09 사용자 시안 — 셀프 리뷰 작성 창 왼쪽
 * «주요 일정» 카드 모양). 연회색 둥근 판 · 제목(+ 오른쪽 꺾쇠) · 두 줄 설명 · 줄마다 «점 · 작은 글 · 굵은 이름».
 * 지금 쓰는 사람 줄은 점이 초록이고 이름이 진하다. 줄을 누르면 `onSelect(id)` — 그 동료의 리뷰로 바꾸는 것은 호출부 몫.
 *
 * @param {string} title 카드 제목 (예 «내가 쓸 동료 리뷰»)
 * @param {string} [description] 제목 아래 설명(두 줄에서 말줄임)
 * @param {{ id, name, label?, sub?, active?, done? }[]} items label = 이름 왼쪽 작은 글(예 «작성 중» · «제출» · «대기»),
 *        sub = 이름 아래 한 줄(예 «Engineering · 마감 04/27»)
 * @param {(id) => void} [onSelect]
 * @param {() => void} [onHeaderClick] 주면 제목 줄 오른쪽에 꺾쇠가 서고 제목 줄이 눌린다(예 내 평가 홈으로)
 */
export default function EvalPeerQueueCard({ title, description = '', items = [], onSelect, onHeaderClick }) {
  const head = (
    <>
      <span className="evm-queue-title">{title}</span>
      {onHeaderClick && <ChevronRightGlyph size={20} aria-hidden="true" />}
    </>
  );
  return (
    <section className="evm-queue" data-testid="evm-queue">
      {onHeaderClick ? (
        <button type="button" className="evm-queue-head is-link" onClick={onHeaderClick} data-testid="evm-queue-head">
          {head}
        </button>
      ) : (
        <div className="evm-queue-head">{head}</div>
      )}
      {description && <p className="evm-queue-desc">{description}</p>}
      <ul className="evm-queue-rows">
        {items.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className={`evm-queue-row${p.active ? ' is-active' : ''}${p.done ? ' is-done' : ''}`}
              aria-current={p.active ? 'true' : undefined}
              onClick={() => onSelect?.(p.id)}
              data-testid={`evm-queue-${p.id}`}
            >
              <span className="evm-queue-dot" aria-hidden="true" />
              {p.label && <span className="evm-queue-label">{p.label}</span>}
              <span className="evm-queue-text">
                <span className="evm-queue-name">{p.name}</span>
                {p.sub && <span className="evm-queue-sub">{p.sub}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
