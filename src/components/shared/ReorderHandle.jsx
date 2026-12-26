import Tooltip from './Tooltip.jsx';

// 드래그 핸들 그립 아이콘 — 6점 그립(표준 유틸리티 글리프, 인라인 SVG).
// 순서를 바꾸는 목록(평가 항목 · 등급 · 연차 정책 · OKR 편집 창)이 같은 손잡이를 쓴다.
export function GripIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
      <circle cx="6" cy="4" r="1.3" />
      <circle cx="10" cy="4" r="1.3" />
      <circle cx="6" cy="8" r="1.3" />
      <circle cx="10" cy="8" r="1.3" />
      <circle cx="6" cy="12" r="1.3" />
      <circle cx="10" cy="12" r="1.3" />
    </svg>
  );
}

/**
 * ⋮⋮ 손잡이 — 순서를 바꾸는 목록이 모두 같은 것을 쓴다. 조작(마우스·키보드·터치)은
 * `useHandleReorder` 가 갖고, 이 부품은 그 조작을 손잡이 모양에 얹기만 한다.
 * 잠긴 목록에는 그리지 않는다 — 손잡이가 보이면 끌린다고 읽힌다 (spec-eval-cycle §4.2.2-A).
 */
export function ReorderHandle({ handleProps, label, className = 'evc-tpl-item-handle', testId }) {
  return (
    <Tooltip content={label}>
      <span className={className} aria-label={label} data-testid={testId} {...handleProps}>
        <GripIcon size={12} />
      </span>
    </Tooltip>
  );
}
