import { useLayoutEffect, useRef, useState } from 'react';
import Button from './Button.jsx';
import useDismissLayer from './useDismissLayer.js';

/**
 * 조직 경로 «맨 위 ▸ … ▸ 지금 조직» — 매니저 «리포트» 탭(PW-4171)의 경로를 값 그대로 꺼낸 부품 (pivit-work PW-4027).
 * 쓰는 곳: `ReportUnitNav` · 리소스 «조직 현황»(`OkrResourceOrg`). 모양은 `src/unit-path.css`,
 * 접힌 조직 메뉴는 타임라인 필터 메뉴(`timeline.css` `.tl-filter-menu*`)라 호스트가 그 파일도 부른다.
 *
 * Props: label(화면 읽기 이름) · foldedLabel(count) · items [{ key, label, onClick? }] — onClick 이 없는 마지막 마디가 지금 위치
 */
export default function UnitPath(props) {
  return <Path key={props.items.map((x) => x.key).join('/')} {...props} />;
}

/** 폭을 넘으면 넘지 않을 때까지 가운데를 앞에서부터 «…» 로 접는다. 다 접어도 넘으면 줄을 바꾼다. */
function Path({ label, foldedLabel, items }) {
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
