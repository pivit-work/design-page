import StatusBadge from '../shared/StatusBadge.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import Button from '../shared/Button.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Select from '../shared/Select.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import { dayInText } from '../shared/displayDay.js';
import { StatStrip, NoticeLines, FrameTable } from '../frames/index.js';

/**
 * 조직 현황 다섯째 탭 «입사 · 퇴직» (pivit-work PW-3575 · 기획 org-snapshot-spec.md §8 · screen-admin-snapshot-turnover.policy.md).
 *
 * 디자이너 원본이 없는 탭이라 같은 화면 다른 탭의 디자이너 부품을 그대로 쓴다(어드민 화면 · design-review):
 *   - 머리 줄 — 조회 줄의 이름표(`.admin-snap-querybar-label`) · 공용 `Select`(`.admin-snap-select` — 발령 창과 같은 칸) ·
 *     기간 글자(`.admin-snap-coverage-caption`) · 보기 고르기는 탭 줄과 같은 `SegmentedControl`
 *   - 요약 칸 — 연령 탭 요약과 같은 `StatStrip`(화면 위 조회일 카드 넷과 같은 부품이지만 이 판 안에 놓여 «기간 값»으로 갈린다)
 *   - 표 — 인원 현황 탭 나무 표와 같은 `FrameTable` · 숫자 `.admin-snap-num` · 전사 줄은 나무 표 첫 단(`.admin-snap-tree-cell.is-root`)
 *   - «인원 적음» — 같은 화면 딱지(`.admin-snap-type-badge is-amber`) + 공용 `Tooltip`
 *   - 빈 상태 · 실패 — 같은 화면 `EmptyState` · 다시 받는 동안 흐리게는 As Of 판과 같은 `.admin-snap-asof-body.is-pending`
 * 순증감 · 퇴직률이 크거나 음수여도 색을 바꾸지 않는다(정책 §9 — 높고 낮음의 판정을 화면이 하지 않는다).
 * 사람 이름은 어디에도 없고 칸 · 행을 눌러도 아무 일이 없다(§8-3).
 *
 * @param {object} props
 * @param {object} props.turnover
 *   `{ status: 'loading'|'error'|'ready', refreshing?, data?, period, periods?, requestedRange?: {from,to,n}, view, depth, depthOptions: [{value,label}],
 *      onPeriodChange, onViewChange, onDepthChange, onRetry, onShowFromCoverage }`
 *   `data` 는 pivit-work `GET /admin/organizations/:id/org-turnover` 응답 모양 그대로
 * @param {object} props.labels  OrgSnapshotCanvas 의 합친 문구(`labels.turnover`)
 */
export default function OrgSnapshotTurnoverView({ turnover, labels }) {
  const L = labels.turnover;
  const { status, refreshing, data, period, view, depth, depthOptions = [] } = turnover;
  // 앱이 조회일로 고를 수 있는 기간을 준다(1월이면 «올해» 없음) — 응답을 받기 전에도 같은 목록
  const periods = turnover.periods ?? data?.periods ?? ['12m', 'ytd', 'prev_year'];
  const c1 = status === 'ready' && data?.state === 'out_of_range';
  const ok = status === 'ready' && data?.state === 'ok';
  const typesVisible = !!data?.typesVisible;

  const head = (
    // 거르는 칸 모양은 발령 이력 거르는 줄(`.is-framed .admin-snap-hist-toolbar` — 회색 채움 36 · 폭 auto)과 같다
    <div className="is-framed">
    <div className="admin-snap-hist-toolbar" style={HEAD_STYLE} data-testid="turnover-head">
      <span className="admin-snap-querybar-label">{L.period}</span>
      <Select
        className="admin-snap-select admin-snap-hist-typefilter"
        aria-label={L.period}
        value={period}
        onChange={(e) => turnover.onPeriodChange?.(e.target.value)}
        options={periods.map((p) => ({ value: p, label: L.periods[p] ?? p }))}
        data-testid="turnover-period"
      />
      <span className="admin-snap-coverage-caption" data-testid="turnover-range">
        {/* 늘 보인다(정책 §2) — 받기 전 · 실패 · 기록 시작 전에는 고른 기간, 받은 뒤엔 실제로 센 기간 */}
        {ok
          ? fill(L.range, { from: data.from, to: data.to, n: data.monthCount })
          : turnover.requestedRange
            ? fill(L.range, turnover.requestedRange)
            : ''}
      </span>
      {view === 'dept' && depthOptions.length > 0 && (<>
        <span className="admin-snap-querybar-label">{L.depth}</span>
        <Select
          className="admin-snap-select admin-snap-hist-typefilter"
          aria-label={L.depth}
          value={String(depth)}
          onChange={(e) => turnover.onDepthChange?.(Number(e.target.value))}
          options={depthOptions.map((o) => ({ value: String(o.value), label: o.label }))}
          data-testid="turnover-depth"
        />
      </>)}
      <span className="admin-snap-querybar-spacer" />
      <SegmentedControl
        items={['dept', 'level', 'tenure', 'monthly'].map((v) => ({ value: v, label: L.views[v] }))}
        value={view}
        onChange={(v) => turnover.onViewChange?.(v)}
      />
    </div>
    </div>
  );

  const summaryItems = summaryCells(L, data, typesVisible).map(([key, label, value]) => ({
    key,
    label,
    testId: `turnover-summary-${key}`,
    value:
      status === 'loading' ? <Skeleton width="60%" height={24} />
        : ok ? value
          : '',
  }));

  let body;
  if (status === 'loading') {
    body = (
      <div data-testid="turnover-loading" aria-busy="true">
        <Skeleton height={40} />
        {[0, 1, 2].map((i) => <Skeleton key={i} height={16} style={{ marginTop: 'var(--spacing-lg)' }} />)}
      </div>
    );
  } else if (status === 'error') {
    body = (
      <EmptyState
        size="lg"
        data-testid="turnover-error"
        title={L.loadError}
        actions={turnover.onRetry ? (
          <Button variant="secondary" size="sm" onClick={() => turnover.onRetry()}>{L.retry}</Button>
        ) : undefined}
      />
    );
  } else if (c1) {
    body = (
      <EmptyState
        size="lg"
        data-testid="turnover-c1"
        title={fill(L.c1Title, { date: dayInText(data.coverageFrom) })}
        description={L.c1Body}
        actions={turnover.onShowFromCoverage ? (
          <Button variant="secondary" size="sm" onClick={() => turnover.onShowFromCoverage()}>{L.c1Action}</Button>
        ) : undefined}
      />
    );
  } else if (ok && data.monthly.every((m) => m.end === 0) && data.summary.start === 0) {
    body = <EmptyState size="lg" data-testid="turnover-no-members" description={L.noMembers} />;
  } else if (ok && view === 'tenure' && data.summary.exits === 0) {
    body = <EmptyState size="lg" data-testid="turnover-no-exits" description={L.noExits} />;
  } else if (ok) {
    body = <TurnoverTable view={view} data={data} labels={labels} />;
  }

  return (
    <div className="admin-snap-bars" data-testid="status-turnover">
      {head}
      {ok && data.clipped && (
        <NoticeLines tone="muted" testId="turnover-clipped" lines={[fill(L.clipped, { date: dayInText(data.coverageFrom), n: data.monthCount })]} />
      )}
      <div className={`admin-snap-asof-body${refreshing ? ' is-pending' : ''}`} data-testid="turnover-body" aria-busy={refreshing || undefined}>
        <div className="admin-snap-bars">
          {/* 칸 8개를 한 줄에 두면 1440 화면에서 값이 «…»로 잘린다 — 넷씩 줄을 나눈다(숫자를 자르지 않는다) */}
          <div className="admin-snap-bars" data-testid="turnover-summary" aria-label={L.summaryLabel}>
            {chunk(summaryItems, 4).map((items, i) => <StatStrip key={i} items={items} />)}
          </div>
          {body}
        </div>
      </div>
      {/* 퇴사일이 빈 퇴사자가 회사에 한 명이라도 있으면 각주 아래 한 줄(N 은 회사 전체 · 기간 · 보기와 무관 · CSV 에는 싣지 않는다 — PW-3575 · 정책 §2 · E17) */}
      <NoticeLines
        tone="muted"
        testId="turnover-footnote"
        lines={[
          L.footnote,
          data?.blankExitDateCount > 0 && fill(L.blankExitDate, { n: data.blankExitDateCount.toLocaleString('ko-KR') }),
        ]}
      />
    </div>
  );
}

/** 지금 보기의 표 — 화면과 집계 CSV 가 같은 열 · 같은 글을 쓴다(`turnoverTable` 을 앱도 부른다) */
function TurnoverTable({ view, data, labels }) {
  const t = turnoverTable(view, data, labels);
  const L = labels.turnover;
  return (
    <FrameTable
      testId={`turnover-table-${view}`}
      ariaLabel={L.views[view]}
      rows={t.rows}
      rowKey={(r) => r.key}
      empty={L.noMembers}
      columns={t.columns.map((c, i) => ({
        key: c.key,
        header: c.header,
        align: i === 0 ? 'left' : 'right',
        // 폭을 안 주면 표 틀이 열마다 160 을 잡아 11열이 1,760px — 판(1440 화면에서 1,072px)을 넘어 가로로 굴렀다.
        // 머리 글 길이에 맞춘 폭(칸 여백 20×2 포함)으로 1,066px 안에 든다
        width: c.width ?? COL_WIDTH[c.key] ?? 68,
        render: (r) => (i === 0 ? <NameCell row={r} labels={L} /> : <NumCell row={r} col={c} labels={L} />),
      }))}
    />
  );
}

function NameCell({ row, labels: L }) {
  const notes = [
    row.gone ? L.gone : null,
    row.partialMonths ? fill(L.partialMonths, { n: row.partialMonths }) : null,
    row.inactive ? L.inactive : null,
  ].filter(Boolean);
  const partialMonth = row.partial ? (
    <Tooltip content={L.partialHint}>
      <span className="admin-snap-heading-note" style={HINT_STYLE} data-testid="turnover-partial-month">{L.partialMonth}</span>
    </Tooltip>
  ) : null;
  // «그때 이름»은 꼭 읽을 글 — 이름 아래 줄 `--text-secondary`(정책 E7). «지금 없음» 같은 상태 곁 글만 흐리게
  const former = row.formerName ? fill(L.formerName, { name: row.formerName }) : null;
  return (
    <span
      className={`admin-snap-tree-cell${row.total ? ' is-root' : ''}${row.muted ? ' is-unassigned' : ''}`}
      data-testid="turnover-row-name"
    >
      <span style={STACK_STYLE}>
        <span className="admin-snap-tree-name" title={row.cells[0]}>{row.cells[0]}</span>
        {former && <span className="admin-snap-heading-note" data-testid="turnover-former-name">{former}</span>}
        {/* 상태 곁 글도 이름 아래 줄 — 이름 옆에 두면 긴 조직 이름이 «…»로 잘린다(로컬 확인 11 «데이터엔…») */}
        {notes.length > 0 && (
          <span>
            {notes.map((n) => <span key={n} className="admin-snap-num-aside" data-testid="turnover-row-note">{n}</span>)}
          </span>
        )}
      </span>
      {partialMonth}
    </span>
  );
}

function NumCell({ row, col, labels: L }) {
  const text = row.cells[col.index];
  const zero = text === '' || /^0(\D|$)/.test(text);
  // 굵게는 «전사» 줄만(정책 §2) — 다른 줄 숫자는 표 글 굵기 그대로, 0 은 흐리게(인원 나무 표와 같은 뜻)
  const cls = row.total ? `admin-snap-num${zero ? ' is-zero' : ''}` : zero ? 'admin-snap-num is-zero' : undefined;
  return (
    <span className={cls} style={NUM_STYLE}>
      {text}
      {col.key === 'rate' && row.small && (
        <Tooltip content={L.smallHint}>
          <StatusBadge className="admin-snap-type-badge is-amber" style={BADGE_STYLE} data-testid="turnover-small">{L.small}</StatusBadge>
        </Tooltip>
      )}
    </span>
  );
}

const HEAD_STYLE = { marginBottom: 0 };
/** 표 칸 줄 높이(24)를 물려받아 딱지가 30 이 되던 것 — 같은 판 연령 탭 딱지(높이 20 = 글 14 + 위아래 3)와 같게(spec-design-review) */
const BADGE_STYLE = { lineHeight: '14px' };
/** 열 폭(칸 여백 포함) — 두 글자 머리(기초 · 입사 …)는 68 */
// 칸 안 글 폭 = 폭 − 좌우 여백 40. 숫자는 «…»로 자르지 않는다 — «5,000명»(기초 · 기말) · «5,000.0명»(평균 인원) · «5,000명»(자발 · 비자발) · «29.3% 인원 적음»(퇴직률)이 들어가게(로컬 확인 1440 · 1280 잼)
const COL_WIDTH = {
  name: 160, bucket: 200, month: 120,
  start: 104, end: 104, hires: 84, exits: 84,
  net: 150, avg: 128, rate: 180, voluntary: 104, involuntary: 104, unclassified: 112,
  monthEnd: 120, delta: 120, share: 180,
};
const STACK_STYLE = { display: 'inline-flex', flexDirection: 'column', minWidth: 0 };
const HINT_STYLE = { textDecoration: 'underline dotted', textUnderlineOffset: 3, cursor: 'help' };
const NUM_STYLE = { display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-sm)', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' };

function chunk(list, size) {
  const out = [];
  for (let i = 0; i < list.length; i += size) out.push(list.slice(i, i + size));
  return out;
}

// ── 글 모양(화면 · CSV 가 함께 쓴다) ───────────────────────────────────

function fill(text, vars) {
  return Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(v ?? ''), String(text ?? ''));
}
const persons = (L, n) => (n == null ? '' : fill(L.persons, { n: n.toLocaleString('ko-KR') }));
/** 평균 인원 — 소수 첫째 자리 · 천 단위 쉼표는 같은 표 다른 인원 칸(«1,262명»)과 같게(PW-3575 되돌림 3 «1109.3명») */
const avgText = (L, n) => (n == null ? '' : fill(L.persons, { n: n.toLocaleString('ko-KR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) }));
const pct = (L, n) => (n == null ? '' : fill(L.percent, { n: n.toFixed(1) }));
/** 부호 붙은 정수 — «+3» · «−1» · «0» (정책 §2 숫자 모양) */
export function signed(n) {
  if (n == null) return '';
  if (n > 0) return `+${n}`;
  if (n < 0) return `−${Math.abs(n)}`;
  return '0';
}

function summaryCells(L, data, typesVisible) {
  const s = data?.summary;
  const S = L.summary;
  return [
    ['start', S.start, s ? persons(L, s.start) : ''],
    ['hires', S.hires, s ? persons(L, s.hires) : ''],
    ['exits', S.exits, s ? persons(L, s.exits) : ''],
    ['end', S.end, s ? persons(L, s.end) : ''],
    ['net', S.net, s ? signed(s.net) : ''],
    ['avg', S.avg, s ? avgText(L, s.avg) : ''],
    ['rate', S.rate, s ? pct(L, s.rate) : ''],
    ...(typesVisible ? [['voluntaryRate', S.voluntaryRate, s ? pct(L, s.voluntaryRate) : '']] : []),
  ];
}

/**
 * 보기 하나의 표 — 열(머리 글) · 줄(칸 글). 앱의 집계 CSV 가 같은 함수로 같은 열 · 같은 글을 싣는다(정책 T6 — 열 = 화면 표 열).
 * @returns {{ columns: Array<{key, header, index, width?}>, rows: Array<{key, cells: string[], total?, muted?, small?, gone?, formerName?, partialMonths?, inactive?, partial?}> }}
 */
export function turnoverTable(view, data, labels) {
  const L = labels.turnover;
  const C = L.cols;
  const cols = (list) => list.map(([key, header, width], index) => ({ key, header, index, width }));
  if (view === 'monthly') {
    return {
      columns: cols([['month', C.month], ['monthEnd', C.monthEnd], ['delta', C.delta], ['hires', C.hires], ['exits', C.exits]]),
      rows: data.monthly.map((m) => ({
        key: m.month,
        partial: m.partial,
        cells: [m.month, persons(L, m.end), signed(m.delta), persons(L, m.hires), persons(L, m.exits)],
      })),
    };
  }
  if (view === 'tenure') {
    return {
      columns: cols([['bucket', C.tenure], ['exits', C.tenureExits], ['share', C.share]]),
      rows: data.tenure.map((t) => ({
        key: t.bucket,
        muted: t.bucket === 'unknown',
        cells: [L.tenureBuckets[t.bucket] ?? t.bucket, persons(L, t.exits), pct(L, t.share)],
      })),
    };
  }
  const rows = view === 'level' ? data.level : data.dept;
  const typeCols = data.typesVisible
    ? [['voluntary', C.voluntary], ['involuntary', C.involuntary], ['unclassified', C.unclassified]]
    : [];
  return {
    columns: cols([
      ['name', view === 'level' ? C.level : C.dept],
      ['start', C.start], ['hires', C.hires], ['exits', C.exits], ['end', C.end],
      ['net', C.net], ['avg', C.avg], ['rate', C.rate],
      ...typeCols,
    ]),
    rows: rows.map((r) => {
      const name = r.kind === 'total' ? L.total
        : r.kind === 'unassigned' ? L.unassigned
          : r.kind === 'unset' ? L.unsetLevel
            : r.label;
      return {
        key: r.key,
        total: r.kind === 'total',
        muted: r.kind === 'unassigned' || r.kind === 'unset',
        small: r.small,
        gone: r.gone,
        formerName: r.formerName,
        partialMonths: r.partialMonths,
        inactive: r.inactive,
        cells: [
          name,
          persons(L, r.start), persons(L, r.hires), persons(L, r.exits), persons(L, r.end),
          signed(r.net), avgText(L, r.avg), pct(L, r.rate),
          ...(data.typesVisible && r.types
            ? [persons(L, r.types.voluntary), persons(L, r.types.involuntary), persons(L, r.types.unclassified)]
            : []),
        ],
      };
    }),
  };
}

export const TURNOVER_DEFAULT_LABELS = {
  period: '기간',
  periods: { '12m': '최근 12개월', ytd: '올해', prev_year: '지난해' },
  range: '{from} ~ {to} · {n}개월',
  depth: '조직 차수',
  views: { dept: '부서별', level: '직급별', tenure: '재직 기간별', monthly: '달별' },
  clipped: '기록 시작 {date} 이후 {n}개월로 셉니다',
  summaryLabel: '입사 · 퇴직 요약',
  summary: {
    start: '기초 인원', hires: '입사', exits: '퇴직', end: '기말 인원', net: '순증감',
    avg: '기간 평균 인원', rate: '퇴직률', voluntaryRate: '자발 퇴직률',
  },
  cols: {
    dept: '부서', level: '직급', start: '기초', hires: '입사', exits: '퇴직', end: '기말',
    net: '순증감(이동 포함)', avg: '평균 인원', rate: '퇴직률',
    voluntary: '자발', involuntary: '비자발', unclassified: '나누지 않음',
    month: '달', monthEnd: '말일 인원', delta: '전달 대비',
    tenure: '재직 기간', tenureExits: '퇴직', share: '퇴직자 가운데 비율',
  },
  tenureBuckets: {
    lt1: '1년 미만', '1to3': '1년 이상 3년 미만', '3to5': '3년 이상 5년 미만', gte5: '5년 이상', unknown: '입사일 없음',
  },
  total: '전사',
  unassigned: '미배정',
  unsetLevel: '미지정',
  small: '인원 적음',
  smallHint: '인원이 적어 한두 명으로 비율이 크게 바뀝니다',
  gone: '지금 없음',
  formerName: '그때 이름: {name}',
  partialMonths: '{n}개월만 있음',
  inactive: '비활성',
  partialMonth: '기록 일부',
  partialHint: '이 달은 기록 일부로 되살린 인원입니다.',
  c1Title: '{date} 부터 셀 수 있어요',
  c1Body: '그 이전 조직 기록은 남아 있지 않습니다. 조직이 없었다는 뜻은 아닙니다.',
  c1Action: '기록 시작 이후로 보기',
  loadError: '입사 · 퇴직 현황을 불러오지 못했습니다',
  retry: '다시 시도',
  noMembers: '이 기간에 재직한 구성원이 없습니다',
  noExits: '이 기간에 퇴직한 구성원이 없습니다',
  footnote: '인원은 그 달 말일 기준 · 주 소속 · 조직 스냅샷 As Of 와 같은 수 · 퇴직률 = 퇴직 ÷ 기간 평균 인원 · 연으로 환산하지 않습니다',
  blankExitDate: '퇴사일이 비어 있는 퇴사자 {n}명은 입사 · 퇴직에 세지 않았습니다 · 구성원 설정에서 퇴사일을 채우면 셉니다',
  persons: '{n}명',
  percent: '{n}%',
};
