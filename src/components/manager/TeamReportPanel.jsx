import SegmentedControl from '../shared/SegmentedControl.jsx';
import StepNavButton, { StepNav } from '../shared/StepNav.jsx';
import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import ReportUnitNav from './ReportUnitNav.jsx';

/**
 * TeamReportPanel — 매니저 «리포트» 탭 본문 (pivit-work PW-1150 · 매니저 정책서 §7A).
 *
 * 디자이너 원본이 없어 새 모양을 짓지 않고 디자이너 화면 값을 그대로 이어 붙였다(design-review):
 *  - 종류 고르기 `SegmentedControl`(stesslee 724c11b5) · 기간 ‹ › `StepNav`(팀 타임라인 «‹ 오늘 ›» 값)
 *  - 본문: 타임라인 주간 리포트 `TimelineWeeklyView` 의 `.tl-weekly-*`(stesslee 005d80ab) — 카드 · 제목 · 날짜 줄 · 구역 ·
 *    OKR 줄 · 태그 막대 · 상자 · 추천 목록 · 빈 상태. 숫자 칸은 기간 리포트 `.report-mrow-stat`
 *  - AI 실행 `MemberAiButton`(1on1) · 보조 `Button secondary` · 딱지 `StatusBadge`
 * 글은 모두 소비처가 언어에 맞춰 넘긴다. 이 부품은 세지도 거르지도 않는다 — 받은 칸을 그리기만 한다.
 *
 * Props:
 *   kinds        [{ value, label }] · kind · onKindChange · kindAriaLabel
 *   period       { label, prevLabel, nextLabel, onPrev, onNext, nextDisabled }
 *   state        'loading' | 'failed' | 'empty' | 'report'
 *   empty        { message, messageRole?, action?: { label, pending, onClick }, notices?: [{ text, role }], csvLabel? }   (state 'empty' · csvLabel 이면 꺼진 [CSV])
 *                `empty.name` 메시지 위 조직 이름 · `empty.link` { label, onClick } 메시지 아래 보조 버튼([내 조직으로]) (pivit-work PW-4171)
 *   failed       { message, retryLabel, onRetry }                                                         (state 'failed')
 *   report       { title, meta: string[], conditions?: { title, lines }, sections: Section[],
 *                  actions: { csvLabel, onCsv, regenerate?: { label, pending, onClick } }, notices?: [{ text, role }] }
 *                `report.translate` { action, notice } — AI 글 [번역] (pivit-work PW-4033). `action` 은 제목 줄 오른쪽 끝,
 *                `notice` 는 머리 맨 아래. 번역문은 앱이 sections 의 글을 바꿔 넘긴다. 주지 않으면 종전 그대로
 *                `empty.action` · `regenerate` 가 없으면 AI 버튼을 그리지 않는다 — 회사 대표가 조직장이 아닐 때 (pivit-work PW-3583)
 *                `report.done` 버튼 줄 왼쪽의 끝났다는 글(«보고서를 만들었습니다.» · pivit-work PW-4171)
 *   unitNav      `ReportUnitNav` 의 { path, units } — 종류 · 기간 줄과 본문 사이 (pivit-work PW-4171). 없으면 종전 그대로
 *   noticeSlot   AI 소진 안내처럼 소비처가 그리는 알림 — 버튼 바로 아래
 *   Section      { key, title, note?, ai?: string, testId?, blocks: Block[] }
 *   Block        { type: 'text', text, help?, role? }
 *                { type: 'okr', rows: [{ key, label, value: number|null, valueText, delta?: { text, tone: 'up'|'down' }, note? }] }
 *                { type: 'rows', rows: [{ key, label, value?, trend?: { text, tone: 'up'|'down' }, badges?: [{ text, tone }], sub?: (string | { text, points: string[] })[] }] }
 *                  sub 줄이 { text, points } 면 그 줄 아래 points 를 한 단계 들여 점 목록으로(업무 줄 아래 숫자 줄 · pivit-work PW-3738)
 *                { type: 'tags', rows: [{ key, label, countText, ratio }] }
 *                { type: 'box', title, lines: string[] }
 *                { type: 'stats', items: [{ key, label, value, note }] }
 *                { type: 'list', ordered?: boolean, items: string[] }
 *                { type: 'chart', ariaLabel, xLabels: string[], series: [{ key, label, points: (number|null)[] }] }
 */
const LINE_COLORS = [
  'var(--utility-blue-500)',
  'var(--utility-green-500)',
  'var(--utility-error-500)',
  'var(--utility-purple-500)',
  'var(--utility-warning-500)',
];

function toneClass(tone) {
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

function BlockView({ block }) {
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
    case 'chart':
      return <Chart block={block} />;
    default:
      return null;
  }
}

function Notices({ notices }) {
  return (notices ?? []).map((n, i) => (
    <p key={i} className="mgr-report-help" role={n.role}>{n.text}</p>
  ));
}

export default function TeamReportPanel({
  kinds = [],
  kind,
  onKindChange,
  kindAriaLabel,
  period,
  state,
  empty,
  failed,
  report,
  noticeSlot,
  unitNav,
  baseUrl = '',
}) {
  let body = null;
  if (state === 'loading') {
    body = <div className="tl-weekly-empty" aria-busy="true" />;
  } else if (state === 'failed' && failed) {
    body = (
      <div className="tl-weekly-empty">
        <p className="tl-weekly-empty-text is-alert" role="alert">{failed.message}</p>
        <Button variant="secondary" size="md" onClick={failed.onRetry}>{failed.retryLabel}</Button>
      </div>
    );
  } else if (state === 'empty' && empty) {
    body = (
      <div className="tl-weekly-empty">
        {empty.name && <p className="mgr-report-help">{empty.name}</p>}
        <p className={`tl-weekly-empty-text${empty.messageRole === 'alert' ? ' is-alert' : ''}`} role={empty.messageRole}>{empty.message}</p>
        {empty.link && <Button variant="secondary" size="md" onClick={empty.link.onClick}>{empty.link.label}</Button>}
        {empty.action && (
          <MemberAiButton
            label={empty.action.label}
            pending={empty.action.pending}
            onClick={empty.action.onClick}
            baseUrl={baseUrl}
            testId="team-report-generate"
          />
        )}
        {noticeSlot}
        <Notices notices={empty.notices} />
        {/* 미생성이면 [CSV 다운로드] 는 보이되 꺼져 있다(정책서 §7A-5 «버튼 비활성»). */}
        {empty.csvLabel && (
          <div className="mgr-report-actions">
            <Button variant="secondary" size="md" disabled>{empty.csvLabel}</Button>
          </div>
        )}
      </div>
    );
  } else if (state === 'report' && report) {
    body = (
      <div className="tl-weekly-card-inner" data-testid="team-report">
        <div className="tl-weekly-intro">
          <header className="tl-weekly-report-head">
            {report.translate?.action ? (
              <Stack direction="row" gap="md">
                <h2 className="tl-weekly-report-title">{report.title}</h2>
                {report.translate.action}
              </Stack>
            ) : (
              <h2 className="tl-weekly-report-title">{report.title}</h2>
            )}
            <div className="tl-weekly-report-meta">
              {report.meta.map((m, i) => (
                <span key={i} className="mgr-report-meta">
                  {i > 0 && <span className="tl-weekly-meta-sep">·</span>}
                  <span className="tl-weekly-meta-item">{m}</span>
                </span>
              ))}
            </div>
            {report.translate?.notice}
          </header>
        </div>
        {report.conditions && (
          <section className="tl-weekly-section" data-testid="team-report-conditions">
            <BlockView block={{ type: 'box', title: report.conditions.title, lines: report.conditions.lines }} />
          </section>
        )}
        {report.sections.map((s) => (
          <section key={s.key} className="tl-weekly-section" data-testid={s.testId}>
            <div className="tl-weekly-section-title">
              {s.title}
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
            </div>
            {s.blocks.map((b, i) => (
              <BlockView key={i} block={b} />
            ))}
          </section>
        ))}
        <div className="mgr-report-actions">
          {report.done && <span className="mgr-report-done" role="status">{report.done}</span>}
          <Button variant="secondary" size="md" onClick={report.actions.onCsv}>{report.actions.csvLabel}</Button>
          {report.actions.regenerate && (
            <MemberAiButton
              label={report.actions.regenerate.label}
              pending={report.actions.regenerate.pending}
              onClick={report.actions.regenerate.onClick}
              baseUrl={baseUrl}
              testId="team-report-generate"
            />
          )}
        </div>
        <div className="mgr-report-notices">
          {noticeSlot}
          <Notices notices={report.notices} />
        </div>
      </div>
    );
  }

  return (
    <section className="mgr-report">
      <div className="mgr-report-bar">
        <SegmentedControl items={kinds} value={kind} onChange={onKindChange} ariaLabel={kindAriaLabel} />
        {period && (
          <StepNav>
            <StepNavButton direction="prev" aria-label={period.prevLabel} onClick={period.onPrev} baseUrl={baseUrl} />
            <StepNavButton static data-testid="team-report-period">{period.label}</StepNavButton>
            <StepNavButton
              direction="next"
              aria-label={period.nextLabel}
              onClick={period.onNext}
              disabled={period.nextDisabled}
              baseUrl={baseUrl}
            />
          </StepNav>
        )}
      </div>
      <ReportUnitNav {...unitNav} />
      <div className="tl-weekly">
        <article className="tl-weekly-card">{body}</article>
      </div>
    </section>
  );
}
