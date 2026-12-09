import Avatar from '../shared/Avatar.jsx';

/**
 * EvalPeerGivingList — 동료 리뷰 작성 오른쪽 칸 «내가 주는 동료 리뷰» (원본 design-agent peer-review.html `.prv-peers`).
 * 한 사람 = 한 줄(아바타 · 이름 / 부서 · 마감). 지금 쓰는 사람 줄은 회색 바탕. 누르면 `onSelect(id)`.
 *
 * @param {string} title 칸 제목
 * @param {string} [countLabel] 제목 오른쪽 주황 글(예 «2건 대기 중»)
 * @param {{ id, name, sub?, active? }[]} items
 */
export default function EvalPeerGivingList({ title, countLabel = null, items = [], onSelect }) {
  return (
    <section className="evm-rail-panel" data-testid="evm-giving">
      <div className="evm-rail-head">
        <h3 className="evm-rail-title">{title}</h3>
        {countLabel && <span className="evm-giving-count">{countLabel}</span>}
      </div>
      <ul className="evm-giving-rows">
        {items.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className={`evm-giving-row${p.active ? ' is-active' : ''}`}
              aria-current={p.active ? 'true' : undefined}
              onClick={() => onSelect?.(p.id)}
              data-testid={`evm-giving-${p.id}`}
            >
              <Avatar
                name={p.name}
                text={[...String(p.name ?? '')][0]}
                size={24}
                style={{ fontSize: 'var(--font-size-text-xs)' }}
                className="evmh-avatar"
              />
              <span className="evm-giving-text">
                <span className="evm-giving-name">{p.name}</span>
                {p.sub && <span className="evm-giving-sub">{p.sub}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
