/**
 * 명단 표 — 머리 행이 있고 한 줄에 한 사람(또는 한 건)이 오는 표 (PW-839).
 *
 * 어드민·평가 화면이 같은 「머리 행 + 줄」 표를 화면마다 `<table>` 부터 새로 그려서, 줄 높이·
 * 머리 행 색·구분선·열이 넘칠 때의 처리가 화면마다 조금씩 달랐다(2026-09 에 세어 보니 11개
 * 화면에 17벌). 한 곳을 고쳐도 나머지는 그대로였다. 이제 표의 **생김새(칸 여백·머리 행·구분선·
 * 가로 스크롤)는 이 부품 한 곳**이 정하고, 부르는 쪽은 칸 안에 무엇을 넣을지만 정한다.
 * 생김새의 기준은 그중 가장 손이 많이 간 「구성원 설정」 명단이다 — 새로 디자인하지 않았다.
 *
 * 항상 이 컴포넌트를 사용한다. `<table>` 을 새로 그리지 말 것 — `npm run check:roster-tables`
 * (푸시 전 검사·릴리스 워크플로)가 어드민·평가 폴더에서 막는다.
 *
 * ## 두 가지로 쓴다
 *
 * **열 목록을 넘긴다** — 열 개수가 설정에 따라 늘었다 줄었다 해도 `columns` 만 바꾸면 된다.
 *
 * ```jsx
 * <RosterTable
 *   columns={[{ key: 'name', header: '이름' }, { key: 'amount', header: '금액', align: 'right' }]}
 *   rows={rows}
 *   rowKey={(r) => r.id}
 *   renderCell={(row, col) => row[col.key]}
 *   empty="결과가 없습니다"
 * />
 * ```
 *
 * **칸을 직접 늘어놓는다** — 칸 합치기(`colSpan`), 묶음 머리 줄, 펼침 줄처럼 줄마다 모양이
 * 다른 표. 머리 칸·줄·칸도 이 부품의 조각으로 쓴다.
 *
 * ```jsx
 * <RosterTable>
 *   <RosterTable.Head>
 *     <RosterTable.HeadCell>이름</RosterTable.HeadCell>
 *   </RosterTable.Head>
 *   <RosterTable.Body>
 *     <RosterTable.Row tone="warn" onClick={…}>
 *       <RosterTable.Cell>커트</RosterTable.Cell>
 *     </RosterTable.Row>
 *   </RosterTable.Body>
 * </RosterTable>
 * ```
 *
 * ## 스크롤
 *
 * 표는 자기 틀 안에서만 가로로 흐른다(`scroll="x"`, 기본) — 페이지가 통째로 옆으로 밀리면
 * 스크롤 막대가 화면 밖으로 나가 손이 닿지 않는다(PW-400). 머리 행은 표와 **같은 스크롤 안**에
 * 있어 가로로 밀어도 열과 어긋나지 않는다. `scroll="both"` 는 틀 높이를 `maxHeight`(또는
 * 부르는 쪽 클래스)로 자르고 세로로 내릴 때 머리 행을 틀 위에 붙인다. 칸 안에서 드롭다운이
 * 틀 밖으로 열려야 하는 표는 `scroll="none"` 으로 틀을 두지 않는다.
 *
 * @param {object}  props
 * @param {Array<{ key: string|number, header?: React.ReactNode, width?: number|string,
 *   align?: 'left'|'center'|'right', render?: (row, i: number) => React.ReactNode,
 *   headerProps?: object, cellProps?: object|((row, i: number) => object),
 *   sticky?: boolean }>} [props.columns]
 *   `sticky` — 가로로 밀어도 왼쪽에 붙어 있는 열(PW-902 · 열이 서른 개 넘는 초대 CSV 미리보기에서
 *   누구 줄인지 잃지 않게). 붙는 열은 **맨 앞에 이어서** 두고 `width` 를 숫자(px)로 준다 —
 *   앞 열 폭을 더해 자리를 정한다.
 * @param {Array}   [props.rows]
 * @param {(row, i: number) => string|number} [props.rowKey]  기본 `row.id ?? i`
 * @param {(row, col, i: number) => React.ReactNode} [props.renderCell] 열에 `render` 가 없을 때
 * @param {(row, i: number) => object} [props.rowProps]  줄(`RosterTable.Row`)에 얹을 속성
 * @param {React.ReactNode} [props.empty]  줄이 없을 때 한 줄로 보일 글
 * @param {React.ReactNode} [props.children] 열 목록 대신 직접 늘어놓은 조각
 * @param {'x'|'both'|'none'} [props.scroll]
 * @param {number|string} [props.maxHeight] `scroll="both"` 일 때 틀 높이
 * @param {boolean} [props.fitRows] `maxHeight` 를 «머리 + 줄 높이 × 줄 수»로 맞춘 표 — 가로 막대가 생기면 틀을 막대 두께만큼
 *   늘려 마지막 줄이 막대에 가려 잘리지 않게 한다(pivit-work PW-3694). 화면 높이에 맞춘 틀(`calc(100vh …)` · 잰 높이)은
 *   켜지 않는다 — 늘면 그 자리를 넘친다.
 * @param {number|string} [props.minWidth]  이보다 좁아지면 가로 스크롤
 * @param {boolean} [props.fixed]   열 폭을 머리 칸 `width` 대로 고정한다(`table-layout: fixed`)
 * @param {boolean} [props.nowrap]  칸 글을 한 줄로 두고 넘치면 말줄임
 * @param {boolean} [props.dense]   칸마다 입력칸이 들어가는 편집 표 — 칸 여백을 줄인다
 * @param {boolean} [props.framed]  테두리·둥근 모서리 틀을 두른다
 * @param {React.ReactNode} [props.caption] 틀 맨 위 작은 제목 줄
 * @param {string}  [props.className]       바깥 틀 클래스
 * @param {string}  [props.tableClassName]  `<table>` 클래스 (칸 안 내용을 꾸밀 때 쓰는 이름)
 * @param {string}  [props.scrollClassName] 스크롤 틀 클래스 (틀 높이를 화면에 맞출 때)
 * @param {string}  [props.testId]          바깥 틀 `data-testid`
 * @param {string}  [props.scrollTestId]    스크롤 틀 `data-testid`
 * @param {string}  [props.ariaLabel]
 */
import { useLayoutEffect, useRef } from 'react';

/** 줄 수로 맞춘 틀 높이 + 가로 막대 두께(`--rt-hbar`, 막대가 없으면 0) — fitRows 표의 마지막 줄이 막대에 가리지 않게. */
function withBar(maxHeight) {
  const base = typeof maxHeight === 'number' ? `${maxHeight}px` : maxHeight;
  return `calc(${base} + var(--rt-hbar, 0px))`;
}

export default function RosterTable({
  columns,
  rows = [],
  rowKey = (row, i) => row?.id ?? i,
  renderCell,
  rowProps,
  empty = null,
  children,
  scroll = 'x',
  maxHeight,
  fitRows = false,
  minWidth,
  fixed = false,
  nowrap = false,
  dense = false,
  framed = false,
  caption,
  className = '',
  tableClassName = '',
  scrollClassName = '',
  testId,
  scrollTestId,
  ariaLabel,
}) {
  const rootClass = ['rt', framed ? 'rt-framed' : '', className].filter(Boolean).join(' ');
  const scrollClass = ['rt-scroll', `is-scroll-${scroll}`, scrollClassName].filter(Boolean).join(' ');
  const tableClass = [
    'rt-table',
    fixed ? 'is-fixed' : '',
    nowrap ? 'is-nowrap' : '',
    dense ? 'is-dense' : '',
    tableClassName,
  ].filter(Boolean).join(' ');

  /* 붙는 열의 왼쪽 자리 — 앞의 붙는 열 폭을 더한다. 붙는 열이 없으면 빈 표다. */
  const stickyLeft = new Map();
  if (columns) {
    let left = 0;
    for (const col of columns) {
      if (!col.sticky) continue;
      stickyLeft.set(col.key, left);
      left += typeof col.width === 'number' ? col.width : 0;
    }
  }
  const stickyProps = (col, extra = {}) =>
    (stickyLeft.has(col.key) ? { ...extra, stickyLeft: stickyLeft.get(col.key) } : extra);

  /* 빈 줄 안내는 표 전체 폭이 아니라 **지금 보이는 틀** 가운데에 둔다(PW-3723). 열이 많아 표가 틀보다
     넓으면 한 줄 전체(colSpan) 가운데가 틀 오른쪽 밖에 그려져 «빈 표»만 보였다. 틀의 보이는 폭을
     `--rt-view-w` 로 넘기면 `.rt-empty-pin` 이 그 폭으로 왼쪽에 붙어(sticky) 옆으로 밀어도 따라온다.
     부르는 쪽이 줄을 직접 그리는 표(`RosterTable.Empty` 를 children 에 둔 것)도 같은 값을 물려받는다. */
  const scrollRef = useRef(null);
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el || scroll === 'none' || typeof ResizeObserver === 'undefined') return undefined;
    /* 줄 수로 높이를 맞춘 틀(fitRows)은 가로 막대 두께(틀 높이 − 안쪽 높이 − 위아래 선)를 `--rt-hbar` 로 넘겨 틀을 그만큼 늘린다.
       막대는 늘 보이게 10px 로 그리므로(roster-table.css) 그대로 두면 마지막 줄 아래 10px 이 막대에 가렸다(PW-3694).
       표만 넓어지고 틀 크기는 그대로인 때도 있어 표도 함께 지켜본다. 그리기 전에 재야(useLayoutEffect) 처음 열 때
       마지막 줄이 한 장면 가렸다가 10px 늘며 아래 내용이 밀리지 않는다. */
    const sync = () => {
      el.style.setProperty('--rt-view-w', `${el.clientWidth}px`);
      if (!fitRows) return;
      const cs = getComputedStyle(el);
      const border = (parseFloat(cs.borderTopWidth) || 0) + (parseFloat(cs.borderBottomWidth) || 0);
      el.style.setProperty('--rt-hbar', `${Math.max(0, el.offsetHeight - el.clientHeight - border)}px`);
    };
    sync();
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    const table = el.querySelector('table');
    if (fitRows && table) ro.observe(table);
    // 틀 없는 모양으로 바뀌면 옛 폭이 남아 빈 줄 칸이 표를 넓히지 않게 지운다
    return () => {
      ro.disconnect();
      el.style.removeProperty('--rt-view-w');
      el.style.removeProperty('--rt-hbar');
    };
  }, [scroll, fitRows]);

  const body = columns ? (
    <>
      <RosterHead>
        {columns.map((col) => (
          <RosterHeadCell key={col.key} width={col.width} align={col.align} {...stickyProps(col, col.headerProps || {})}>
            {col.header}
          </RosterHeadCell>
        ))}
      </RosterHead>
      <RosterBody>
        {rows.length === 0 && empty != null ? (
          <RosterEmpty colSpan={columns.length}>{empty}</RosterEmpty>
        ) : rows.map((row, i) => (
          <RosterRow key={rowKey(row, i)} {...(rowProps ? rowProps(row, i) : {})}>
            {columns.map((col) => {
              const extra = typeof col.cellProps === 'function' ? col.cellProps(row, i) : col.cellProps;
              return (
                <RosterCell key={col.key} align={col.align} {...stickyProps(col, extra || {})}>
                  {col.render ? col.render(row, i) : renderCell ? renderCell(row, col, i) : row?.[col.key]}
                </RosterCell>
              );
            })}
          </RosterRow>
        ))}
      </RosterBody>
    </>
  ) : children;

  return (
    <div className={rootClass} data-testid={testId}>
      {caption != null && <p className="rt-caption">{caption}</p>}
      <div
        ref={scrollRef}
        className={scrollClass}
        data-testid={scrollTestId}
        style={scroll === 'both' && maxHeight != null ? { maxHeight: fitRows ? withBar(maxHeight) : maxHeight } : undefined}
      >
        <table className={tableClass} style={minWidth != null ? { minWidth } : undefined} aria-label={ariaLabel}>
          {body}
        </table>
      </div>
    </div>
  );
}

const alignClass = (align) => (align && align !== 'left' ? `is-${align}` : '');
const join = (...names) => names.filter(Boolean).join(' ') || undefined;
/** 붙는 칸 — 왼쪽(`stickyLeft`)이 오른쪽(`stickyRight`)보다 먼저다. 둘 다 없으면 보통 칸. */
const stickyClass = (left, right) => (left != null ? 'is-sticky' : right != null ? 'is-sticky is-sticky-right' : '');
const stickyStyle = (left, right, style) =>
  (left != null ? { left, ...style } : right != null ? { right, ...style } : style);

/**
 * 머리 행. 머리 칸(`RosterTable.HeadCell`)을 늘어놓는다.
 * `groups` 를 주면 그 위에 묶음 이름 줄을 하나 더 그린다 — `[{ label, span }]` 을 왼쪽 열부터 차례로, `label` 이
 * 비면(null) 그 열은 묶음 없이 아래 머리 칸만 보인다(PW-2853 과거 이력 검증 표 «올린 파일 / 시스템에 있던 값»).
 */
function RosterHead({ children, groups }) {
  return (
    <thead>
      {groups && (
        <tr data-rt-head-groups="">
          {groups.map((g, i) =>
            g.label == null ? (
              <th key={i} colSpan={g.span ?? 1} className="rt-head-gap" aria-hidden="true" />
            ) : (
              <th key={i} scope="colgroup" colSpan={g.span ?? 1} className="is-center">
                {g.label}
              </th>
            ),
          )}
        </tr>
      )}
      <tr>{children}</tr>
    </thead>
  );
}

/**
 * 머리 칸. `width` 는 `fixed` 표에서 열 폭이 된다.
 * 누르면 정렬되는 머리 칸처럼 속을 부르는 쪽이 채워도 된다 — 칸 자체는 여기서 그린다.
 */
function RosterHeadCell({ children, align, width, stickyLeft, stickyRight, className, style, ...rest }) {
  const sized = width != null ? { width, ...style } : style;
  return (
    <th
      scope="col"
      className={join(alignClass(align), stickyClass(stickyLeft, stickyRight), className)}
      style={stickyStyle(stickyLeft, stickyRight, sized)}
      {...rest}
    >
      {children}
    </th>
  );
}

/** 줄 묶음. 묶음 머리 줄(`GroupRow`)로 나뉜 표는 묶음마다 하나씩 둔다. */
function RosterBody({ children }) {
  return <tbody>{children}</tbody>;
}

/**
 * 한 줄. `tone` 으로 줄 전체의 바탕을 바꾼다 — 경고(warn)·오류(error)·지금 값(current)·
 * 고른 줄(selected)·경보(flagged)·흐리게(muted). `onClick` 을 주면 누를 수 있는 줄로 보인다.
 */
function RosterRow({ children, tone, onClick, className, ...rest }) {
  return (
    <tr
      className={join('rt-row', tone ? `is-${tone}` : '', onClick ? 'is-clickable' : '', className)}
      data-tone={tone || undefined}
      onClick={onClick}
      {...rest}
    >
      {children}
    </tr>
  );
}

/**
 * 칸 하나. `stickyLeft`(px)를 주면 가로로 밀어도 그 자리에 붙어 있다 — 머리 칸에도 같은 값을 준다.
 * 열 목록으로 쓰는 표는 열의 `sticky` 로 자동 계산된다.
 * `stickyRight`(px)는 오른쪽 끝에 붙는 칸이다(PW-1425 · CSV 값 검토의 「비고」처럼 넘겨도 그 줄의 사유를
 * 한 곳에서 봐야 할 때). 맨 끝 열부터 이어서 두고, 머리 칸에도 같은 값을 준다.
 */
function RosterCell({ children, align, stickyLeft, stickyRight, className, style, ...rest }) {
  return (
    <td
      className={join(alignClass(align), stickyClass(stickyLeft, stickyRight), className)}
      style={stickyStyle(stickyLeft, stickyRight, style)}
      {...rest}
    >
      {children}
    </td>
  );
}

/** 묶음 머리 줄 — 표를 갈래별로 나눌 때 갈래 이름을 한 줄 전체에 쓴다. */
function RosterGroupRow({ colSpan, children, ...rest }) {
  return (
    <tr className="rt-group" {...rest}>
      <td colSpan={colSpan}>{children}</td>
    </tr>
  );
}

/** 줄이 하나도 없을 때 한 줄 전체에 쓰는 글. */
function RosterEmpty({ colSpan, children, ...rest }) {
  return (
    <tr>
      <td colSpan={colSpan} className="rt-empty" {...rest}>
        <div className="rt-empty-pin">{children}</div>
      </td>
    </tr>
  );
}

RosterTable.Head = RosterHead;
RosterTable.HeadCell = RosterHeadCell;
RosterTable.Body = RosterBody;
RosterTable.Row = RosterRow;
RosterTable.Cell = RosterCell;
RosterTable.GroupRow = RosterGroupRow;
RosterTable.Empty = RosterEmpty;
