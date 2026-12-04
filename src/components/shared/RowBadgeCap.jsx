import { isEnterKey } from './enterKey.js';
import Tooltip from './Tooltip.jsx';
import { InfoGlyph } from './lineIcons.jsx';
import { capBadges } from './rowOpen.js';

/**
 * 배지·경고 묶음 — 합쳐 둘까지 보이고 넘으면 `외 {N}`(말풍선에 나머지 글). 어드민 표 공통 규칙 PW-3451.
 * `moreLabel(count)` 는 «외 3» 같은 글을 만든다(문구는 쓰는 쪽이 준다).
 */
export function BadgeCap({ items, limit = 2, testId, moreLabel }) {
  const { shown, rest } = capBadges(items, limit);
  if (shown.length === 0) return null;
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-xs)', flexWrap: 'nowrap', minWidth: 0 }} data-testid={testId}>
      {shown.map((i) => (
        <span key={i.key} style={{ display: 'inline-flex', minWidth: 0 }}>{i.node}</span>
      ))}
      {rest.length > 0 && (
        <Tooltip content={rest.map((r) => r.text).join('\n')}>
          <span
            tabIndex={0}
            data-row-skip=""
            data-testid={testId ? `${testId}-more` : undefined}
            style={{ color: 'var(--text-secondary)', fontSize: 'var(--font-size-text-xs)', whiteSpace: 'nowrap' }}
          >
            {moreLabel(rest.length)}
          </span>
        </Tooltip>
      )}
    </span>
  );
}

/** 열 머리 이름 옆 ⓘ — 마우스를 올리거나 초점이 가면 열린다. 누르는 것이 정렬을 바꾸지 않는다. */
export function HeadInfo({ label, info, infoLabel, testId }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-xs)' }}>
      {label}
      <Tooltip content={info}>
        <span
          role="img"
          tabIndex={0}
          aria-label={infoLabel}
          data-row-skip=""
          data-testid={testId}
          onClick={(e) => e.stopPropagation()}
          // Enter·Space 만 막는다(머리 칸 정렬이 눌리지 않게) — Esc 는 위로 올라가야 말풍선이 닫힌다
          onKeyDown={(e) => { if (isEnterKey(e) || e.key === ' ') e.stopPropagation(); }}
          style={{ display: 'inline-flex', color: 'var(--text-secondary)', cursor: 'help' }}
        >
          <InfoGlyph size={14} />
        </span>
      </Tooltip>
    </span>
  );
}
