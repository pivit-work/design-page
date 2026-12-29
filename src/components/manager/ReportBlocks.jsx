import { Fragment, useState } from 'react';
import Button from '../shared/Button.jsx';
import Chip from '../shared/Chip.jsx';
import ProgressiveItems from '../shared/ProgressiveItems.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';

/**
 * 매니저 «리포트» 탭 본문의 칸들. 모양의 근거와 `Section` · `Block` 의 종전 종류는 `TeamReportPanel` 머리 주석에 있다.
 * pivit-work PW-4273 이 더한 종류(디자이너 원본 없음 · design-review):
 *   { type: 'subtitle', text }
 *   { type: 'chips', items: [{ key, text }] }                                 담은 소스와 수
 *   { type: 'fold', label, blocks }                                          누르면 펼쳐지는 칸
 *   { type: 'table', ariaLabel, columns: [{ key, label, align? }], rows: [{ key, cells, detail?: { label, items: Work[] } }] }
 *     cells 한 칸은 글이거나 { text?, tone?, badge?: { text, tone }, ai? }
 *   { type: 'work', items: Work[] }   Work { key, state?: { text, tone }, name, who?, ai?, notes?: string[], sources?: [{ key, label, ariaLabel, evidence: string[] }] }
 *   { type: 'goal', overall?: { name, valueText, meta, bar }, objectives: [{ key, title, valueText, delta?, krs: [{ key, title, valueText, bar, meta, trend?, works? }] }] }
 *     bar { start, end, elapsed, label } — 연한 부분은 기간 시작, 세로선은 분기 경과
 *     trend { label, points: [{ at: 0~1, value }] } — at 은 기간 안에서 그날의 자리
 */
const LINE_COLORS = [
  'var(--utility-blue-500)',
  'var(--utility-green-500)',
  'var(--utility-error-500)',
  'var(--utility-purple-500)',
  'var(--utility-warning-500)',
];

export function toneClass(tone) {
  if (tone === 'up') return ' is-up';
  if (tone === 'down') return ' is-down';
  return '';
}

function Chart({ block }) {
  const W = 600;
  const H = 140;
  const n = block.xLabels.length;
  const x = (i) => (n <= 1 ? W / 2 : (i / (n - 1)) * W);
  const y = (v) => H - (Math.max(0, Math.min(100, v)) / 100) * H;
  return (
    <div className="mgr-report-chart">
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" height={H} role="img" aria-label={block.ariaLabel} preserveAspectRatio="none">
        {[0, 50, 100].map((v) => (
          <line key={v} x1={0} x2={W} y1={y(v)} y2={y(v)} className="mgr-report-chart-grid" />
        ))}
        {block.series.map((s, i) => {
          const pts = s.points.map((p, j) => (p == null ? null : `${x(j)},${y(p)}`)).filter(Boolean);
          return pts.length ? (
            <polyline key={s.key} fill="none" stroke={LINE_COLORS[i % LINE_COLORS.length]} strokeWidth={2} points={pts.join(' ')} />
          ) : null;
        })}
      </svg>
      <div className="tl-weekly-chart-xlabels">
        {block.xLabels.map((l, i) => (
          <span key={`${l}-${i}`}>{l}</span>
        ))}
      </div>
      <ul className="mgr-report-legend">
        {block.series.map((s, i) => (
          <li key={s.key} className="mgr-report-legend-item">
            <svg width={16} height={4} aria-hidden="true">
              <rect width={16} height={4} rx={2} fill={LINE_COLORS[i % LINE_COLORS.length]} />
            </svg>
            <span>{s.label}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Fold({ block }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button className="mgr-report-link" aria-expanded={open} onClick={() => setOpen((v) => !v)}>{block.label}</Button>
      {open && block.blocks.map((b, i) => <BlockView key={i} block={b} />)}
    </>
  );
}

function Delta({ delta }) {
  return delta ? <span className={`mgr-report-delta${toneClass(delta.tone)}`}>{delta.text}</span> : null;
}

function WorkLine({ item }) {
  const [open, setOpen] = useState([]);
  const flip = (key) => setOpen((now) => (now.includes(key) ? now.filter((k) => k !== key) : [...now, key]));
  return (
    <li className="mgr-report-work">
      <div className="mgr-report-work-head">
        <span className="mgr-report-work-name">
          {item.state && <StatusBadge tone={item.state.tone} className="mgr-krd-pill">{item.state.text}</StatusBadge>}
          {item.name}
        </span>
        {item.who && <span className="mgr-report-work-note">{item.who}</span>}
        {item.ai && <StatusBadge tone="ai" className="mgr-krd-pill">{item.ai}</StatusBadge>}
        {(item.sources ?? []).map((s) => (
          <Chip
            key={s.key}
            selected={open.includes(s.key)}
            aria-expanded={open.includes(s.key)}
            aria-label={s.ariaLabel}
            onClick={() => flip(s.key)}
          >
            {s.label}
          </Chip>
        ))}
      </div>
      {(item.notes ?? []).map((n, i) => (
        <p key={i} className="mgr-report-work-note">{n}</p>
      ))}
      {(item.sources ?? [])
        .filter((s) => open.includes(s.key))
        .map((s) => (
          <ul key={s.key} className="mgr-report-evidence">
            {s.evidence.map((e, i) => (
              <li key={i}>{e}</li>
            ))}
          </ul>
        ))}
    </li>
  );
}

function WorkLines({ items }) {
  return (
    <ul className="mgr-report-works">
      {items.map((item) => (
        <WorkLine key={item.key} item={item} />
      ))}
    </ul>
  );
}

function TableBlock({ block }) {
  const [open, setOpen] = useState([]);
  const flip = (key) => setOpen((now) => (now.includes(key) ? now.filter((k) => k !== key) : [...now, key]));
  return (
    <RosterTable framed ariaLabel={block.ariaLabel}>
      <RosterTable.Head>
        {block.columns.map((c) => (
          <RosterTable.HeadCell key={c.key} align={c.align}>{c.label}</RosterTable.HeadCell>
        ))}
      </RosterTable.Head>
      <RosterTable.Body>
        <ProgressiveItems
          items={block.rows}
          render={(row) => (
            <Fragment key={row.key}>
              <RosterTable.Row>
                {block.columns.map((c, i) => {
                  const cell = row.cells[i];
                  return (
                    <RosterTable.Cell key={c.key} align={c.align}>
                      {typeof cell === 'object' && cell !== null ? (
                        <span className="mgr-report-cell">
                          {cell.badge && <StatusBadge tone={cell.badge.tone} className="mgr-krd-pill">{cell.badge.text}</StatusBadge>}
                          {cell.text && <span className={cell.tone ? `mgr-report-delta${toneClass(cell.tone)}` : undefined}>{cell.text}</span>}
                          {cell.ai && <StatusBadge tone="ai" className="mgr-krd-pill">{cell.ai}</StatusBadge>}
                        </span>
                      ) : (
                        <span className="mgr-report-celltext">{cell}</span>
                      )}
                      {i === 0 && row.detail && (
                        <>
                          {' '}
                          <Chip selected={open.includes(row.key)} aria-expanded={open.includes(row.key)} onClick={() => flip(row.key)}>
                            {row.detail.label}
                          </Chip>
                        </>
                      )}
                    </RosterTable.Cell>
                  );
                })}
              </RosterTable.Row>
              {row.detail && open.includes(row.key) && (
                <RosterTable.Row>
                  <RosterTable.Cell colSpan={block.columns.length}>
                    <WorkLines items={row.detail.items} />
                  </RosterTable.Cell>
                </RosterTable.Row>
              )}
            </Fragment>
          )}
        />
      </RosterTable.Body>
    </RosterTable>
  );
}

const percent = (v) => `${Math.max(0, Math.min(100, v ?? 0))}%`;

export function GoalBar({ start, end, elapsed, label }) {
  if (end == null) return null;
  return (
    <div className="mgr-report-goal-bar" role="img" aria-label={label}>
      <span className="mgr-report-goal-end" style={{ width: percent(end) }} />
      {start != null && <span className="mgr-report-goal-start" style={{ width: percent(Math.min(start, end)) }} />}
      {elapsed != null && <span className="mgr-report-goal-elapsed" style={{ left: percent(elapsed) }} />}
    </div>
  );
}

function TrendLine({ points, label }) {
  if (!points || points.length < 2) return null;
  const at = points.map((p) => `${p.at * 100},${30 - (Math.max(0, Math.min(100, p.value)) / 100) * 30}`).join(' ');
  return (
    <svg className="mgr-report-goal-trend" viewBox="0 0 100 30" preserveAspectRatio="none" role="img" aria-label={label}>
      <polyline points={at} fill="none" stroke="var(--bg-brand-solid)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function GoalKr({ kr }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="mgr-report-goal-kr">
      <div className="mgr-report-goal-head">
        <span>{kr.title}</span>
        <span>{kr.valueText}</span>
      </div>
      <GoalBar {...kr.bar} />
      <div className="mgr-report-goal-meta">
        {kr.meta.map((m, i) => (
          <span key={i} className={m.tone ? `mgr-report-delta${toneClass(m.tone)}` : undefined}>{m.text}</span>
        ))}
        {kr.trend && <TrendLine {...kr.trend} />}
        {kr.works && (
          <Chip selected={open} aria-expanded={open} onClick={() => setOpen((v) => !v)}>{kr.works.label}</Chip>
        )}
      </div>
      {open && <WorkLines items={kr.works.items} />}
    </li>
  );
}

function GoalBlock({ block }) {
  return (
    <>
      {block.overall && (
        <div className="mgr-report-goal-overall">
          <span>{block.overall.name}</span>
          <div className="mgr-report-goal-meta">
            <span className="mgr-report-goal-value">{block.overall.valueText}</span>
            {block.overall.meta.map((m, i) => (
              <span key={i} className={m.tone ? `mgr-report-delta${toneClass(m.tone)}` : undefined}>{m.text}</span>
            ))}
          </div>
          <GoalBar {...block.overall.bar} />
        </div>
      )}
      {block.objectives.map((o) => (
        <div key={o.key}>
          <div className="mgr-report-goal-head is-objective">
            <span>{o.title}</span>
            <span>
              {o.valueText} <Delta delta={o.delta} />
            </span>
          </div>
          <ul className="mgr-report-goal-krs">
            {o.krs.map((kr) => (
              <GoalKr key={kr.key} kr={kr} />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}

export function BlockView({ block }) {
  switch (block.type) {
    case 'text':
      return block.help ? (
        <p className="mgr-report-help" role={block.role}>{block.text}</p>
      ) : (
        <p className="tl-weekly-summary">{block.text}</p>
      );
    case 'okr':
      return (
        <ul className="tl-weekly-okr-list">
          {block.rows.map((o) => (
            <li key={o.key} className="tl-weekly-okr-item">
              <div className="tl-weekly-okr-row">
                <span className="tl-weekly-okr-label">{o.label}</span>
                {o.delta && <span className={`tl-weekly-okr-delta mgr-report-delta${toneClass(o.delta.tone)}`}>{o.delta.text}</span>}
                <span className="tl-weekly-okr-value">{o.valueText}</span>
              </div>
              <span className="tl-weekly-okr-bar">
                <span style={{ width: `${Math.max(0, Math.min(100, o.value ?? 0))}%` }} />
              </span>
              {o.note && <span className="tl-weekly-okr-prev">{o.note}</span>}
            </li>
          ))}
        </ul>
      );
    case 'rows':
      return (
        <div className="mgr-report-rows">
          {block.rows.map((r) => (
            <div key={r.key}>
              <div className="mgr-report-row">
                <span className="mgr-report-row-label">{r.label}</span>
                {r.badges ? (
                  <span className="mgr-report-row-badges">
                    {r.badges.map((b) => (
                      <StatusBadge key={b.text} tone={b.tone} className="mgr-krd-pill">{b.text}</StatusBadge>
                    ))}
                  </span>
                ) : (
                  <span className="mgr-report-row-value">
                    {r.value}
                    {r.trend && (
                      <>
                        {' '}
                        <span className={`mgr-report-trend${toneClass(r.trend.tone)}`}>{r.trend.text}</span>
                      </>
                    )}
                  </span>
                )}
              </div>
              {r.sub?.length > 0 && (
                <ul className="tl-weekly-note-list">
                  {r.sub.map((s, i) =>
                    typeof s === 'string' ? (
                      <li key={i}>{s}</li>
                    ) : (
                      <li key={i}>
                        {s.text}
                        {s.points?.length > 0 && (
                          <ul className="tl-weekly-note-list mgr-report-sub-points">
                            {s.points.map((p, j) => (
                              <li key={j}>{p}</li>
                            ))}
                          </ul>
                        )}
                      </li>
                    ),
                  )}
                </ul>
              )}
            </div>
          ))}
        </div>
      );
    case 'tags': {
      return (
        <ul className="tl-weekly-tag-list">
          {block.rows.map((t) => (
            <li key={t.key} className="tl-weekly-tag-row">
              <span className="tl-weekly-tag-name">{t.label}</span>
              <span className="tl-weekly-tag-track">
                <span style={{ width: `${Math.round(t.ratio * 100)}%` }} />
              </span>
              <span className="tl-weekly-tag-count">{t.countText}</span>
            </li>
          ))}
        </ul>
      );
    }
    case 'box':
      return (
        <div className="tl-weekly-box">
          <div className="tl-weekly-box-title">{block.title}</div>
          <ul className="tl-weekly-note-list">
            {block.lines.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ul>
        </div>
      );
    case 'stats':
      return (
        <div className="report-period-stats">
          {block.items.map((s) => (
            <div className="report-mrow-stat" key={s.key}>
              <span className="report-mrow-stat-label">{s.label}</span>
              <span className="report-mrow-stat-value">{s.value}</span>
              <span className="report-mrow-stat-note">{s.note}</span>
            </div>
          ))}
        </div>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag className={block.ordered ? 'tl-weekly-recommend-list' : 'tl-weekly-note-list'}>
          {block.items.map((x, i) => (
            <li key={i}>{x}</li>
          ))}
        </Tag>
      );
    }
    case 'subtitle':
      return <h4 className="mgr-report-subtitle">{block.text}</h4>;
    case 'chips':
      return (
        <Stack direction="row" gap="sm" wrap>
          {block.items.map((c) => (
            <StatusBadge key={c.key} tone="neutral" className="mgr-report-source">{c.text}</StatusBadge>
          ))}
        </Stack>
      );
    case 'fold':
      return <Fold block={block} />;
    case 'table':
      return <TableBlock block={block} />;
    case 'work':
      return <WorkLines items={block.items} />;
    case 'goal':
      return <GoalBlock block={block} />;
    case 'chart':
      return <Chart block={block} />;
    default:
      return null;
  }
}

/** 보고서 구역들 — 매니저 «리포트» 탭의 정기 보고서와 맞춤 리포트가 같이 쓴다 (pivit-work PW-4273). */
export function ReportSections({ sections }) {
  return sections.map((s) => (
    <section key={s.key} className="tl-weekly-section" data-testid={s.testId}>
      {s.title && <div className="tl-weekly-section-title">
        {s.title}
        {s.tag && <span className="tl-weekly-ai-suggest">{s.tag}</span>}
        {s.ai && (
          <>
            <span className="tl-weekly-meta-sep">·</span>
            <span className="tl-weekly-ai-suggest">{s.ai}</span>
          </>
        )}
        {s.note && (
          <>
            <span className="tl-weekly-meta-sep">·</span>
            <span className="mgr-report-title-note">{s.note}</span>
          </>
        )}
        {s.count && <span className="tl-weekly-blocker-count">{s.count}</span>}
      </div>}
      {s.content ?? <ProgressiveItems items={s.blocks} render={(b, i) => <BlockView key={i} block={b} />} />}
    </section>
  ));
}

/** 보고서 맨 위에서 알리는 줄 — 가져오지 못해 빼고 만든 소스 (pivit-work PW-4273). */
export function ReportAlerts({ alerts }) {
  if (!alerts?.length) return null;
  return (
    <section className="tl-weekly-section" role="alert" data-testid="team-report-alerts">
      {alerts.map((a) => (
        <p key={a} className="mgr-report-help">{a}</p>
      ))}
    </section>
  );
}

/** 만드는 동안 — 진행 막대와 글 (pivit-work PW-4273). 막대는 매니저 KR 진행 막대 값. */
export function ReportProgress({ progress }) {
  return (
    <div className="mgr-report-progress" role="status" data-testid="team-report-progress">
      <span className="mgr-report-progress-text">{progress.text}</span>
      <span className="mgr-report-goal-bar" aria-hidden="true">
        <span className="mgr-report-goal-end" style={{ width: percent(progress.percent) }} />
      </span>
      {progress.note && <span>{progress.note}</span>}
    </div>
  );
}
