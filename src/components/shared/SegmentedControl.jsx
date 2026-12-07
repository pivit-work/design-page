import { useMemo } from 'react';
import useSegmentedIndicator from './useSegmentedIndicator.js';
import Tooltip from './Tooltip.jsx';

/**
 * SegmentedControl — pivit 전역 segmented control.
 *
 * Figma 16961:27054 / image #14 기준. 컨테이너 alpha-black-3, 비선택은
 * transparent (텍스트만), 선택은 white pill + 0.5px fgQuaternary border +
 * shadowLg01. 활성 pill 은 useSegmentedIndicator 훅으로 슬라이딩 이동.
 *
 * 항상 이 컴포넌트를 사용한다. 새로 만들지 말 것.
 *
 * Props:
 *   items     [{ value, label, disabled?, title?, testId? }] — 표시될 segment 목록 (2~N).
 *             testId 는 그 칸 버튼의 data-testid (PW-832)
 *             ariaLabel 은 그 칸의 읽어 줄 이름 — label 이 아이콘뿐인 칸(내 설정 › 화면 모드)에 준다
 *             disabled 인 항목은 고를 수 없다. 왜 못 고르는지는 caller 가 title 로
 *             주거나 컨트롤 바깥에 안내 문구로 적는다 — 이 컴포넌트는 사유를 모른다.
 *   value     현재 선택된 value (controlled)
 *   onChange  (next) => void — segment 클릭 시 호출
 *   block     true 면 width:100% (가로 꽉 채움), false(기본) 는 content-sized
 *   equal     true 면 칸들이 줄 폭을 똑같이 나눠 갖는다 (block 과 함께 쓴다)
 *   size      'md'(기본, 높이 34 — 타임라인·리포트) | 'lg'(높이 44 — 매니저 팀원 상세 창, stesslee c4d2e402)
 *   ariaLabel role=tablist 의 aria-label
 *   className 추가 클래스 (래퍼)
 */
export default function SegmentedControl({
  items,
  value,
  onChange,
  block = false,
  equal = false,
  size = 'md',
  ariaLabel,
  className = '',
}) {
  const values = useMemo(() => items.map((it) => it.value), [items]);
  const { itemsRef, indicator } = useSegmentedIndicator(values, value);

  return (
    <div
      className={['seg-control', block && 'is-block', equal && 'is-equal', size === 'lg' && 'is-lg', className].filter(Boolean).join(' ')}
      role="tablist"
      aria-label={ariaLabel}
    >
      {indicator && (
        <span
          className="seg-indicator"
          style={{
            left: indicator.left,
            top: indicator.top,
            width: indicator.width,
            height: indicator.height,
          }}
          aria-hidden="true"
        />
      )}
      {items.map((it, i) => (
        // 왜 못 고르는지 같은 설명은 0.3초 뒤 뜨는 말풍선으로 (PW-1123). 꺼진 탭도 바깥을 둘러 받는다
        <Tooltip key={it.value} content={it.title} className="seg-tip">
          <button
            ref={(el) => {
              itemsRef.current[i] = el;
            }}
            type="button"
            role="tab"
            aria-selected={value === it.value}
            aria-disabled={it.disabled ? 'true' : undefined}
            disabled={it.disabled || undefined}
            className={`seg-item ${value === it.value ? 'is-active' : ''}`}
            data-testid={it.testId}
            aria-label={it.ariaLabel}
            onClick={() => {
              if (it.disabled) return;
              onChange?.(it.value);
            }}
          >
            {it.label}
          </button>
        </Tooltip>
      ))}
    </div>
  );
}
