import { ChevronDownGlyph, ChevronUpGlyph } from './lineIcons.jsx';

/**
 * 사람 수 한 줄 — 저장 전 확인 창에서 «누가 영향받나»를 보여 준다 (커트 확정 2026-12-22 · pivit-work 접근 권한 저장 창).
 *
 *   <CountRow label="새로 열리는 사람" count={74} value="74명" open={open} onToggle={toggle}>{names}</CountRow>
 *   <CountRow label="닫히는 사람" count={0} value="0명" />
 *   <CountRow label="새로 열리는 사람" count={null} value="세는 중…" />
 *
 * 왼쪽 이름 · 오른쪽 수. 1 이상일 때만 수가 굵고, `onToggle` 을 받으면 눌러 펼친다(화살표).
 * 아직 세는 중이거나 못 셌으면 `count={null}` 과 그 사정을 적은 `value` — 0 으로 바꿔 넘기면 «아무도 없다»로 읽힌다.
 * 모양은 매니저 대시보드 KR 줄(.mgr-krd-row · .mgr-krd-row-title). 스타일은 shared-text.css.
 *
 * @param {{ label: string, count: number | null, value: string, open?: boolean, onToggle?: () => void, children?: import('react').ReactNode, 'data-testid'?: string }} props
 */
export default function CountRow({ label, count, value, open = false, onToggle, children, 'data-testid': testId }) {
  const some = count !== null && count > 0;
  const canOpen = some && !!onToggle;
  const Head = canOpen ? 'button' : 'div';
  const Chevron = open ? ChevronUpGlyph : ChevronDownGlyph;
  return (
    <div className="dp-count-row">
      <Head
        className="dp-count-row__head"
        data-testid={testId}
        {...(canOpen ? { type: 'button', onClick: onToggle, 'aria-expanded': open } : {})}
      >
        <span>{label}</span>{' '}
        <span className={some ? 'dp-count-row__value is-some' : 'dp-count-row__value'}>{value}</span>
        {canOpen && <Chevron size={16} className="dp-count-row__chevron" />}
      </Head>
      {canOpen && open && (
        <div className="dp-count-row__body" data-testid={testId ? `${testId}-names` : undefined} aria-live="polite">
          {children}
        </div>
      )}
    </div>
  );
}
