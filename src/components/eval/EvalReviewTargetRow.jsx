import Avatar from '../shared/Avatar.jsx';

/**
 * EvalReviewTargetRow — 리뷰 작성 머리 판 아래 «누구에 대해 쓰는지» 한 줄 (원본 design-agent peer-review.html `.prv-who`).
 * 아바타(성 한 글자) · 이름 · 꼬리표(예 «AI 협업 이력 기반 초안», 보라 글자) / 아래 작은 줄(부서 · 협업 이력).
 * `size="lg"` — 큰 창 문항지 머리(2026-12-09 시안 PDS 17987:86894): 아바타 48 · 이름 Display sm Bold · 아래 줄 Text xs Semibold.
 * 순수 컴포넌트 — props 가 유일한 입력.
 */
export default function EvalReviewTargetRow({ name, sub = null, tag = null, photo = null, size = 'md' }) {
  const lg = size === 'lg';
  return (
    <div className={`evm-who${lg ? ' is-lg' : ''}`} data-testid="evm-who">
      <Avatar
        name={name}
        text={[...String(name ?? '')][0]}
        photo={photo}
        size={lg ? 48 : 32}
        style={{ fontSize: lg ? 'var(--font-size-text-lg)' : 'var(--font-size-text-sm)' }}
        className="evmh-avatar"
      />
      <div className="evm-who-text">
        <div className="evm-who-line">
          <span className="evm-who-name">{name}</span>
          {tag && <span className="evm-who-tag">{tag}</span>}
        </div>
        {sub && <p className="evm-who-sub">{sub}</p>}
      </div>
    </div>
  );
}
