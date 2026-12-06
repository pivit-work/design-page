import '../../mobile-layout.css';

/**
 * 휴대폰 배치의 하단 고정 버튼 · 바(pivit-work PW-3465) — 주 버튼 h48(arch-design-tokens §6 xl).
 * 본문 끝이 바에 가리지 않게 같은 높이의 빈 자리를 본문 흐름에 함께 둔다.
 * 키보드가 올라오면(`hidden`) 바와 빈 자리가 함께 숨는다 — 키보드 위에 버튼을 띄우지 않는다(결재함 E53 · 새 기안 E116 · 기안 상세 E135).
 *
 * @param {import('react').ReactNode} [caption]  위 줄 회색 한 줄(처리 바 «내 차례 — ‹라벨›»)
 * @param {boolean} [hidden]
 * @param {boolean} [spacer]  false 면 빈 자리를 그리지 않는다 — 바를 카드 안에서 그리는 화면은 본문 끝에 `MobileBarSpacer` 를 따로 둔다
 * @param {import('react').ReactNode} children    버튼들 — 한 줄에 같은 폭(자식에 `is-third` · `is-two-thirds` 로 1/3 · 2/3)
 */
export default function MobileBottomBar({ caption, hidden = false, spacer = true, children, testId }) {
  return (
    <>
      {spacer && <MobileBarSpacer tall={!!caption} hidden={hidden} />}
      <div className="pw-m-bar" hidden={hidden} data-testid={testId}>
        {caption && <p className="pw-m-bar-caption" data-testid={testId ? `${testId}-caption` : undefined}>{caption}</p>}
        <div className="pw-m-bar-row">{children}</div>
      </div>
    </>
  );
}

/** 바 안 버튼 칸 — 폭 비율만 정한다(`third` 1/3 · `twoThirds` 2/3 · 없으면 같은 폭). */
export function MobileBarSlot({ size, children }) {
  const cls = size === 'third' ? 'is-third' : size === 'twoThirds' ? 'is-two-thirds' : undefined;
  return <div className={cls}>{children}</div>;
}

/** 본문 끝 빈 자리 — 하단 바 높이만큼(처리 바처럼 위 줄이 있으면 `tall`). 바를 본문 중간(카드 안)에서 그릴 때 본문 맨 끝에 둔다. */
export function MobileBarSpacer({ tall = false, hidden = false }) {
  return <div className={tall ? 'pw-m-bar-spacer is-tall' : 'pw-m-bar-spacer'} hidden={hidden} aria-hidden="true" />;
}
