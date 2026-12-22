import { useLayoutEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';

/**
 * 매니저 «리포트» 탭 — 지금 조직까지의 경로와 바로 아래 조직 카드 (pivit-work PW-4171 · 매니저 정책서 §7A-11 ②).
 *
 * 디자이너 원본이 없어 디자이너 화면 값을 그대로 이어 붙였다(design-review):
 *  - 카드: 리소스 «조직 현황»의 하위 조직 줄 `.rsx-member` 값(흰 바탕 · 모서리 16 · 안쪽 16/24 · 이름 24/32·700)
 *  - 경로: OKR 경로 줄 `.okr-org-path` 값(14/20 · 앞 마디 600 · 지금 위치 700) — 구분자만 정책서의 ▸
 *  - 접힌 조직 메뉴: 타임라인 필터 메뉴 `.tl-filter-menu*`
 * 글은 모두 소비처가 넘긴다.
 *
 * Props:
 *   path   { label, foldedLabel: (count) => string, items: [{ key, label, onClick? }] } — onClick 이 없는 마지막 마디가 지금 위치
 *   units  { label, state: 'loading' | 'failed' | 'ready', items: [{ key, name, level?, meta, status, onClick }], note?,
 *            failed?: { message, retryLabel, onRetry } }
 */
export default function ReportUnitNav({ path, units }) {
  if (!path && !units) return null;
  return (
    <div className="mgr-unit-nav">
      {path && <UnitPath key={path.items.map((x) => x.key).join('/')} {...path} />}
      {units && <UnitCards {...units} />}
    </div>
  );
}

/** 폭을 넘으면 넘지 않을 때까지 가운데를 앞에서부터 «…» 로 접는다. 다 접어도 넘으면 줄을 바꾼다. */
function UnitPath({ label, foldedLabel, items }) {
  const [{ folded, width }, setFit] = useState({ folded: 0, width: 0 });
  const [open, setOpen] = useState(false);
  const [menuLeft, setMenuLeft] = useState(0);
  const boxRef = useRef(null);
  const listRef = useRef(null);
  const most = Math.max(items.length - 2, 0);
  useDismissLayer(() => setOpen(false), boxRef, null, open);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (folded < most && list.scrollWidth > list.clientWidth) setFit((f) => ({ ...f, folded: f.folded + 1 }));
  }, [folded, width, most]);

  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined') return undefined;
    const watch = new ResizeObserver(([entry]) => {
      const next = Math.round(entry.contentRect.width);
      setFit((f) => (f.width === next ? f : { folded: 0, width: next }));
      setOpen(false);
    });
    watch.observe(boxRef.current);
    return () => watch.disconnect();
  }, []);

  const crumb = (item) => (
    <li key={item.key} className="mgr-unit-path-item">
      {item.onClick ? (
        <Button className="mgr-unit-path-link" onClick={item.onClick}>{item.label}</Button>
      ) : (
        <span className="mgr-unit-path-current" aria-current="page">{item.label}</span>
      )}
    </li>
  );
  const hidden = items.slice(1, 1 + folded);
  return (
    <nav className="mgr-unit-path" aria-label={label} ref={boxRef}>
      <ol className={`mgr-unit-path-list${folded === most ? ' is-wrapping' : ''}`} ref={listRef}>
        {crumb(items[0])}
        {folded > 0 && (
          <li className="mgr-unit-path-item">
            <Button
              className="mgr-unit-path-link"
              aria-label={foldedLabel(hidden.length)}
              aria-expanded={open}
              onClick={(e) => {
                setMenuLeft(e.currentTarget.offsetLeft);
                setOpen((v) => !v);
              }}
            >
              …
            </Button>
          </li>
        )}
        {items.slice(1 + folded).map(crumb)}
      </ol>
      {open && (
        <div className="tl-filter-menu mgr-unit-path-menu" style={{ left: menuLeft }}>
          {hidden.map((item) => (
            <Button key={item.key} className="tl-filter-menu-item" onClick={item.onClick}>
              <span className="tl-filter-menu-label">{item.label}</span>
            </Button>
          ))}
        </div>
      )}
    </nav>
  );
}

function UnitCards({ label, state, items = [], note, failed }) {
  if (state === 'loading') {
    return (
      <div className="mgr-unit-cards" aria-busy="true" aria-label={label} role="group">
        <Skeleton height={88} radius="var(--radius-2xl)" />
        <Skeleton height={88} radius="var(--radius-2xl)" />
      </div>
    );
  }
  if (state === 'failed') {
    return (
      <div className="mgr-unit-failed" role="alert">
        <span>{failed.message}</span>
        <Button variant="secondary" size="md" onClick={failed.onRetry}>{failed.retryLabel}</Button>
      </div>
    );
  }
  if (items.length === 0) return null;
  return (
    <>
      <ul className="mgr-unit-cards" aria-label={label}>
        {items.map((unit) => (
          <li key={unit.key}>
            <Button className="mgr-unit-card" onClick={unit.onClick}>
              <span className="mgr-unit-card-main">
                <span className="mgr-unit-card-head">
                  <span className="mgr-unit-card-name">{unit.name}</span>
                  {unit.level && <StatusBadge tone="neutral" className="mgr-krd-pill">{unit.level}</StatusBadge>}
                </span>
                <span className="mgr-unit-card-meta">{unit.meta}</span>
              </span>
              <span className="mgr-unit-card-status">{unit.status}</span>
              <span className="mgr-unit-card-go">
                <svg width="24" height="24" viewBox="0 0 20 20" fill="none" aria-hidden="true">
                <path d="M7.5 15L12.5 10L7.5 5" stroke="currentColor" strokeWidth="1.67" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
            </Button>
          </li>
        ))}
      </ul>
      {note && <p className="mgr-report-help">{note}</p>}
    </>
  );
}
