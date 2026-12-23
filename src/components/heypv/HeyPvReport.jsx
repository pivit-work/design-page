import { useEffect, useRef, useState } from 'react';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import Button from '../shared/Button.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Spinner from '../shared/Spinner.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';

/**
 * Hey, PV 리포트 보기(pivit-work PW-3428 · PW-4051 · 기획 `V. CEO-비서/screen-ceo-assistant-chat.policy.md` §2-5 · 시연판 «리포트 보기»).
 *
 * 대화 위에 겹쳐 열린다. 대화의 아래 줄(마이크 · 글자)은 가리지 않고 그대로 쓴다. 위 줄은 ‹ · 리포트 이름 · [읽어 줘].
 * 팀 보고서 · 내 리포트 · 성과평가 · 조직 현황이 이 틀 하나를 쓰고, 무엇을 고르고 무엇을 보일지는 앱이 넘긴다.
 * 칸(sections)의 모양은 매니저 «리포트» 탭 본문(TeamReportPanel)과 같은 종류를 받아 좁은 화면으로 그린다.
 * 디자이너 원본이 아직 없어 기획 시연판의 배치를 따랐고 색은 테마 토큰만 쓴다 — design-review 대상(HeyPvShortcuts 와 같다).
 */

/** 대화의 듣기 창 · 얼굴 확인 창(8) 아래, 대화 위 */
const REPORT_Z = 7;

/** 고른 팀 — 옆 주기 고르기의 고른 칸처럼 더 밝고 테두리가 있다 */
const TAB_ON = { background: 'var(--bg-tertiary)', borderColor: 'var(--border-primary)', color: 'var(--text-primary)', fontWeight: 700 };
const TAB_OFF = { background: 'transparent', borderColor: 'transparent', color: 'var(--text-secondary)' };
const SUB = { margin: 0, fontSize: 'var(--font-size-text-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', wordBreak: 'keep-all' };
const TEXT = { margin: 0, fontSize: 'var(--font-size-text-md)', lineHeight: 1.55, wordBreak: 'keep-all', overflowWrap: 'anywhere', whiteSpace: 'pre-line' };
const CARD = { border: '1px solid var(--border-secondary)', borderRadius: 16, background: 'var(--bg-secondary)', overflow: 'hidden' };
const SECTION = { padding: 'var(--spacing-lg) var(--spacing-xl)' };
const TREND = { up: 'var(--text-success-primary)', down: 'var(--text-error-primary)' };

function Line({ label, value, children }) {
  return (
    <div style={{ padding: 'var(--spacing-xs) 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--spacing-lg)', fontSize: 'var(--font-size-text-md)' }}>
        <span style={{ flex: '1 1 0%', minWidth: '30%', wordBreak: 'keep-all', overflowWrap: 'anywhere' }}>{label}</span>
        {value != null && <span style={{ flex: '0 1 auto', maxWidth: '65%', fontWeight: 600, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>{value}</span>}
      </div>
      {children}
    </div>
  );
}

function Bar({ value }) {
  return (
    <div style={{ marginTop: 'var(--spacing-xs)', height: 4, borderRadius: 2, background: 'var(--border-secondary)', overflow: 'hidden' }}>
      <i style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(100, value))}%`, background: 'var(--text-primary)' }} />
    </div>
  );
}

function Block({ block }) {
  switch (block.type) {
    case 'text':
      return <p role={block.role} style={block.help ? SUB : TEXT}>{block.text}</p>;
    case 'okr':
      return (
        <>
          {block.rows.map((r) => (
            <Line
              key={r.key}
              label={r.label}
              value={<>{r.valueText}{r.delta && <span style={{ color: TREND[r.delta.tone] }}>{` ${r.delta.text}`}</span>}</>}
            >
              {r.note && <p style={{ ...SUB, whiteSpace: 'pre-line' }}>{r.note}</p>}
              {r.value != null && <Bar value={r.value} />}
            </Line>
          ))}
        </>
      );
    case 'rows':
      return (
        <>
          {block.rows.map((r) => (
            <Line key={r.key} label={r.label} value={r.value == null && !r.trend ? undefined : <>{r.value}{r.trend && <span style={{ color: TREND[r.trend.tone] }}>{` ${r.trend.text}`}</span>}</>}>
              {r.badges && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-xs)', marginTop: 'var(--spacing-xs)' }}>
                  {r.badges.map((b) => <StatusBadge key={b.text} tone={b.tone} className="mgr-krd-pill">{b.text}</StatusBadge>)}
                </div>
              )}
              {r.sub?.map((s, i) =>
                typeof s === 'string' ? (
                  <p key={i} style={SUB}>{s}</p>
                ) : (
                  <div key={i}>
                    <p style={SUB}>{s.text}</p>
                    {s.points.map((p) => <p key={p} style={{ ...SUB, paddingLeft: 'var(--spacing-lg)' }}>{p}</p>)}
                  </div>
                ),
              )}
            </Line>
          ))}
        </>
      );
    case 'tags':
      return <>{block.rows.map((r) => <Line key={r.key} label={r.label} value={r.countText}><Bar value={r.ratio * 100} /></Line>)}</>;
    case 'box':
      return (
        <div style={{ marginTop: 'var(--spacing-md)' }}>
          <p style={{ ...SUB, fontWeight: 600 }}>{block.title}</p>
          {block.lines.map((l) => <p key={l} style={TEXT}>{l}</p>)}
        </div>
      );
    case 'stats':
      return (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(96px, 1fr))', gap: 'var(--spacing-lg)' }}>
          {block.items.map((s) => (
            <div key={s.key} data-testid="heypv-report-stat">
              <div style={{ fontSize: 'var(--font-size-text-xl)', fontWeight: 700, fontVariantNumeric: 'tabular-nums' }}>{s.value}</div>
              <p style={SUB}>{s.label}</p>
              {s.note && <p style={SUB}>{s.note}</p>}
            </div>
          ))}
        </div>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag style={{ margin: 0, paddingLeft: 'var(--spacing-xl)', listStyle: block.ordered ? 'decimal' : 'disc' }}>
          {block.items.map((x, i) => <li key={i} style={TEXT}>{x}</li>)}
        </Tag>
      );
    }
    default:
      return null;
  }
}

/** 대화 아래 줄(마이크 · 글자)을 가리지 않게 그 높이만큼 띄운다 — 글자 칸 · [그만 읽기]가 나오면 높이가 바뀐다 */
function useDockHeight() {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    const dock = document.querySelector('[data-testid="heypv-app"] footer');
    if (!dock) return;
    const measure = () => setHeight(dock.offsetHeight);
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const seen = new ResizeObserver(measure);
    seen.observe(dock);
    return () => seen.disconnect();
  }, []);
  return height;
}

export default function HeyPvReport({
  type,
  title,
  labels,
  onClose,
  onRead = null,
  notice = null,
  teams = null,
  segments = null,
  pager = null,
  state,
  onReload,
  empty = null,
  unmade = null,
  lead = null,
  reading = false,
  sections = [],
  baseUrl = '',
}) {
  const bottom = useDockHeight();
  const backRef = useRef(null);
  const pickedTeam = useRef(null);
  const teamId = teams?.value;

  useEffect(() => {
    backRef.current?.querySelector('button')?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  useEffect(() => {
    pickedTeam.current?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [teamId]);

  return (
    <section
      data-testid="heypv-report"
      data-report={type}
      role="region"
      aria-label={title}
      style={{ position: 'fixed', top: 0, bottom, left: 0, right: 0, maxWidth: 480, margin: '0 auto', zIndex: REPORT_Z, display: 'flex', flexDirection: 'column', background: 'var(--bg-primary)', color: 'var(--text-primary)' }}
    >
      <header style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center', minHeight: 56, padding: 'var(--spacing-md) var(--spacing-md) 0' }}>
        <span ref={backRef} style={{ justifySelf: 'start' }}>
          <Button variant="ghost" aria-label={labels.back} onClick={onClose}>
            <svg width="12" height="20" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M9.5 2 2 10l7.5 8" /></svg>
          </Button>
        </span>
        <h1 style={{ margin: 0, fontSize: 'var(--font-size-text-md)', fontWeight: 700 }}>{title}</h1>
        <span style={{ justifySelf: 'end' }}>
          <Button variant="ghost" disabled={!lead || !onRead} onClick={() => onRead?.()}>{labels.read}</Button>
        </span>
      </header>
      {notice && (
        <p role="status" data-testid="heypv-report-notice" style={{ ...SUB, color: 'var(--text-primary)', padding: 'var(--spacing-sm) var(--spacing-xl)', textAlign: 'center' }}>
          {notice}
        </p>
      )}
      <main data-testid="heypv-report-body" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: 'var(--spacing-md) var(--spacing-xl) var(--spacing-2xl)' }}>
        {teams && teams.items.length > 0 && (
          <div role="tablist" aria-label={teams.ariaLabel} data-testid="heypv-report-teams" style={{ display: 'flex', gap: 'var(--spacing-sm)', overflowX: 'auto', marginBottom: 'var(--spacing-lg)', scrollbarWidth: 'none' }}>
            {teams.items.map((x) => (
              <span key={x.value} ref={x.value === teamId ? pickedTeam : undefined} style={{ flex: 'none' }}>
                <Button role="tab" aria-selected={x.value === teamId} variant="secondary" style={x.value === teamId ? TAB_ON : TAB_OFF} onClick={() => teams.onChange(x.value)}>{x.label}</Button>
              </span>
            ))}
          </div>
        )}
        {segments && (
          <div style={{ marginBottom: pager ? 0 : 'var(--spacing-lg)' }}>
            <SegmentedControl block equal size="lg" ariaLabel={segments.ariaLabel} value={segments.value} items={segments.items} onChange={segments.onChange} />
          </div>
        )}
        {pager && (
          <div data-testid="heypv-report-period" style={{ display: 'grid', gridTemplateColumns: '44px 1fr 44px', alignItems: 'center', textAlign: 'center', margin: 'var(--spacing-md) 0' }}>
            <Button variant="ghost" aria-label={labels.prev} disabled={!pager.onPrev} onClick={() => pager.onPrev?.()}><span aria-hidden="true">←</span></Button>
            <span style={{ fontSize: 'var(--font-size-text-md)', fontWeight: 600, fontVariantNumeric: 'tabular-nums' }}>{pager.label}</span>
            <Button variant="ghost" aria-label={labels.next} disabled={!pager.onNext} onClick={() => pager.onNext?.()}><span aria-hidden="true">→</span></Button>
          </div>
        )}
        {state === 'loading' && (
          <p role="status" data-testid="heypv-report-loading" style={{ ...SUB, display: 'flex', justifyContent: 'center', alignItems: 'center', gap: 'var(--spacing-md)', padding: 'var(--spacing-3xl) 0' }}>
            <Spinner />
            {labels.loading}
          </p>
        )}
        {state === 'failed' && (
          <div role="alert" data-testid="heypv-report-failed" style={{ padding: 'var(--spacing-xl) 0' }}>
            <p style={{ ...TEXT, fontWeight: 700, marginBottom: 'var(--spacing-md)' }}>{labels.failed}</p>
            <Button variant="secondary" onClick={onReload}>{labels.reload}</Button>
          </div>
        )}
        {empty && (
          <div data-testid="heypv-report-empty" style={{ ...CARD, ...SECTION }}>
            <p style={{ ...TEXT, fontWeight: 600 }}>{labels.emptyTitle}</p>
            <p style={SUB}>{empty}</p>
          </div>
        )}
        {unmade && (
          <div data-testid="heypv-report-unmade" style={{ ...CARD, ...SECTION, display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
            <p role={unmade.role} style={TEXT}>{unmade.message}</p>
            <MemberAiButton aiWord={false} label={unmade.action} pending={unmade.busy} style={{ width: '100%', minHeight: 44, justifyContent: 'center' }} baseUrl={baseUrl} onClick={unmade.onMake} />
            <p style={{ ...SUB, textAlign: 'center' }}>{unmade.note}</p>
          </div>
        )}
        {lead && (
          <p
            data-testid="heypv-report-lead"
            data-reading={reading || undefined}
            style={{ margin: '0 calc(-1 * var(--spacing-md)) var(--spacing-lg)', padding: 'var(--spacing-xs) var(--spacing-md)', borderRadius: 8, fontSize: 'var(--font-size-text-lg)', lineHeight: 1.46, fontWeight: 700, letterSpacing: '-0.02em', wordBreak: 'keep-all', whiteSpace: 'pre-line', background: reading ? 'var(--bg-tertiary)' : 'transparent', transition: 'background-color 0.3s' }}
          >
            {lead.split(/(#[^\s·,]+)/).map((x, i) => (i % 2 ? <span key={i} style={{ display: 'inline-block', maxWidth: '100%' }}>{x}</span> : x))}
          </p>
        )}
        {sections.length > 0 && (
          <div data-testid="heypv-report-card" style={CARD}>
            {sections.map((s, i) => (
              <section key={s.key} data-testid={s.testId} style={{ ...SECTION, borderTop: i ? '1px solid var(--border-secondary)' : 'none' }}>
                {s.title && <h2 style={{ ...SUB, fontWeight: 600, marginBottom: 'var(--spacing-xs)' }}>{s.ai ? `${s.title} · ${s.ai}` : s.title}</h2>}
                {s.blocks.map((b, j) => <Block key={j} block={b} />)}
                {s.note && <p style={SUB}>{s.note}</p>}
              </section>
            ))}
          </div>
        )}
      </main>
    </section>
  );
}
