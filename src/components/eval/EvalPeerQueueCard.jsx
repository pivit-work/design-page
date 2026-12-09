import { CheckGlyph } from '../shared/lineIcons.jsx';

/**
 * EvalPeerQueueCard — 동료 리뷰 작성 큰 창 왼쪽의 «동료 목록» (2026-12-09 시안 PDS 17987:87150).
 * 바탕 판 없이 제목(Text xl Bold) · 아래 한 줄(기간 · 마감) · 줄마다 «상태(점 + 작은 글) · 이름».
 * 지금 쓰는 사람(active)은 점이 초록, 끝난 사람(done)은 점 대신 체크 + 초록 글. 줄을 누르면 `onSelect(id)` —
 * 그 동료의 리뷰로 바꾸는 것은 호출부 몫.
 *
 * @param {string} title 제목 (예 «동료 리뷰 작성»)
 * @param {string} [description] 제목 아래 한 줄 (예 «2026년 상반기 정기 평가 · 마감 04/20»)
 * @param {{ id, name, label?, sub?, active?, done? }[]} items label = 상태 글(예 «작성 중» · «대기» · «완료»),
 *        sub = 이름 아래 한 줄(선택)
 * @param {(id) => void} [onSelect]
 */
export default function EvalPeerQueueCard({ title, description = '', items = [], onSelect }) {
  return (
    <section className="evm-queue" data-testid="evm-queue">
      <div className="evm-queue-head">
        <span className="evm-queue-title">{title}</span>
        {description && <p className="evm-queue-desc">{description}</p>}
      </div>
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
              <span className="evm-queue-state">
                {p.done
                  ? <CheckGlyph size={12} className="evm-queue-check" aria-hidden="true" />
                  : <span className="evm-queue-dot" aria-hidden="true" />}
                {p.label && <span className="evm-queue-label">{p.label}</span>}
              </span>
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
