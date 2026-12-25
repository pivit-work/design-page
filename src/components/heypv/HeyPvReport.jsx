import { useEffect, useRef, useState } from 'react';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import Button from '../shared/Button.jsx';
import { HeyPvBackGlyph } from '../shared/lineIcons.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Spinner from '../shared/Spinner.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { HeyPvTextSizeButton } from './HeyPvTextSize.jsx';
import useKeepReadingSpot from './useKeepReadingSpot.js';

/**
 * Hey, PV 리포트 보기(pivit-work PW-3428 · PW-4051 · 기획 `V. CEO-비서/screen-ceo-assistant-chat.policy.md` §2-5 · 시연판 «리포트 보기»).
 *
 * 대화 위에 겹쳐 열린다. 대화의 아래 줄(마이크 · 글자)은 가리지 않고 그대로 쓴다. 위 줄은 ‹ · 리포트 이름 · [읽어 줘].
 * 팀 보고서 · 내 리포트 · 성과평가 · 조직 현황이 이 틀 하나를 쓰고, 무엇을 고르고 무엇을 보일지는 앱이 넘긴다.
 * 칸(sections)의 모양은 매니저 «리포트» 탭 본문(TeamReportPanel)과 같은 종류를 받아 좁은 화면으로 그린다.
 * 디자이너 원본이 아직 없어 기획 시연판의 배치를 따랐고 모양은 `heypv.css` 에 있다 — design-review 대상(HeyPvShortcuts 와 같다).
 */

function Line({ label, value, children }) {
  return (
    <div className="hpv-rowbox">
      <div className="hpv-row">
        <span className="hpv-row-name">{label}</span>
        {value != null && <span className="hpv-row-value">{value}</span>}
      </div>
      {children}
    </div>
  );
}

function Bar({ value }) {
  return (
    <div className="hpv-track">
      <i style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

const TREND = { up: 'is-good', down: 'is-risk' };

function Block({ block }) {
  switch (block.type) {
    case 'text':
      return <p role={block.role} className={block.help ? 'hpv-sub' : 'hpv-text'}>{block.text}</p>;
    case 'okr':
      return (
        <>
          {block.rows.map((r) => (
            <Line
              key={r.key}
              label={r.label}
              value={<>{r.valueText}{r.delta && <span className={TREND[r.delta.tone]}>{` ${r.delta.text}`}</span>}</>}
            >
              {r.note && <p className="hpv-sub hpv-pre">{r.note}</p>}
              {r.value != null && <Bar value={r.value} />}
            </Line>
          ))}
        </>
      );
    case 'rows':
      return (
        <>
          {block.rows.map((r) => (
            <Line key={r.key} label={r.label} value={r.value == null && !r.trend ? undefined : <>{r.value}{r.trend && <span className={TREND[r.trend.tone]}>{` ${r.trend.text}`}</span>}</>}>
              {r.badges && (
                <div className="hpv-badges">
                  {r.badges.map((b) => <StatusBadge key={b.text} tone={b.tone} className="mgr-krd-pill">{b.text}</StatusBadge>)}
                </div>
              )}
              {r.sub?.map((s, i) =>
                typeof s === 'string' ? (
                  <p key={i} className="hpv-sub">{s}</p>
                ) : (
                  <div key={i}>
                    <p className="hpv-sub">{s.text}</p>
                    {s.points.map((p) => <p key={p} className="hpv-sub hpv-indent">{p}</p>)}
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
        <div className="hpv-boxed">
          <p className="hpv-sub">{block.title}</p>
          {block.lines.map((l) => <p key={l} className="hpv-text">{l}</p>)}
        </div>
      );
    case 'stats':
      return (
        <div className="hpv-stats">
          {block.items.map((s) => (
            <div key={s.key} data-testid="heypv-report-stat">
              <b>{s.value}</b>
              <p className="hpv-sub">{s.label}</p>
              {s.note && <p className="hpv-sub">{s.note}</p>}
            </div>
          ))}
        </div>
      );
    case 'list': {
      const Tag = block.ordered ? 'ol' : 'ul';
      return (
        <Tag className="hpv-list">
          {block.items.map((x, i) => <li key={i} className="hpv-text">{x}</li>)}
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
  textSize = null,
}) {
  const bodyRef = useRef(null);
  useKeepReadingSpot(bodyRef);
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
      className="hpv hpv-report"
      style={{ bottom }}
    >
      <header className="hpv-bar">
        <span ref={backRef}>
          <Button variant="ghost" className="hpv-ic" aria-label={labels.back} onClick={onClose}>
            <HeyPvBackGlyph />
          </Button>
        </span>
        <h1>{title}</h1>
        <span className="hpv-bar-side">
          {textSize && <HeyPvTextSizeButton label={textSize.labels?.title} onClick={textSize.onOpen} />}
          <Button variant="ghost" disabled={!lead || !onRead} onClick={() => onRead?.()}>{labels.read}</Button>
        </span>
      </header>
      {notice && (
        <p role="status" data-testid="heypv-report-notice" className="hpv-sub hpv-note">
          {notice}
        </p>
      )}
      <main ref={bodyRef} data-testid="heypv-report-body" className="hpv-report-body">
        {teams && teams.items.length > 0 && (
          <div role="tablist" aria-label={teams.ariaLabel} data-testid="heypv-report-teams" className="hpv-tabs">
            {teams.items.map((x) => (
              <span key={x.value} ref={x.value === teamId ? pickedTeam : undefined}>
                <Button role="tab" aria-selected={x.value === teamId} variant="secondary" onClick={() => teams.onChange(x.value)}>{x.label}</Button>
              </span>
            ))}
          </div>
        )}
        {segments && (
          <div className={`hpv-seg${pager ? ' has-pager' : ''}`}>
            <SegmentedControl block equal size="lg" ariaLabel={segments.ariaLabel} value={segments.value} items={segments.items} onChange={segments.onChange} />
          </div>
        )}
        {pager && (
          <div data-testid="heypv-report-period" className="hpv-period">
            <Button variant="ghost" className="hpv-ic" aria-label={labels.prev} disabled={!pager.onPrev} onClick={() => pager.onPrev?.()}><span aria-hidden="true">←</span></Button>
            <span>{pager.label}</span>
            <Button variant="ghost" className="hpv-ic" aria-label={labels.next} disabled={!pager.onNext} onClick={() => pager.onNext?.()}><span aria-hidden="true">→</span></Button>
          </div>
        )}
        {state === 'loading' && (
          <p role="status" data-testid="heypv-report-loading" className="hpv-sub hpv-loading">
            <Spinner />
            {labels.loading}
          </p>
        )}
        {state === 'failed' && (
          <div role="alert" data-testid="heypv-report-failed" className="hpv-failed">
            <p className="hpv-text">{labels.failed}</p>
            <Button variant="secondary" onClick={onReload}>{labels.reload}</Button>
          </div>
        )}
        {empty && (
          <div data-testid="heypv-report-empty" className="hpv-card hpv-sec">
            <p className="hpv-text"><b>{labels.emptyTitle}</b></p>
            <p className="hpv-sub">{empty}</p>
          </div>
        )}
        {unmade && (
          <div data-testid="heypv-report-unmade" className="hpv-card hpv-sec hpv-stack">
            {unmade.notice ?? <p role={unmade.role} className="hpv-text">{unmade.message}</p>}
            <MemberAiButton aiWord={false} label={unmade.action} pending={unmade.busy} style={{ width: '100%', minHeight: 44, justifyContent: 'center' }} baseUrl={baseUrl} onClick={unmade.onMake} />
            <p className="hpv-sub hpv-mid">{unmade.note}</p>
          </div>
        )}
        {lead && (
          <p
            data-testid="heypv-report-lead"
            data-reading={reading || undefined}
            className="hpv-lead is-report"
          >
            {lead.split(/(#[^\s·,]+)/).map((x, i) => (i % 2 ? <span key={i}>{x}</span> : x))}
          </p>
        )}
        {sections.length > 0 && (
          <div data-testid="heypv-report-card" className="hpv-card">
            {sections.map((s) => (
              <section key={s.key} data-testid={s.testId} className="hpv-sec">
                {s.title && <h2>{s.ai ? `${s.title} · ${s.ai}` : s.title}</h2>}
                {s.blocks.map((b, j) => <Block key={j} block={b} />)}
                {s.note && <p className="hpv-sub">{s.note}</p>}
              </section>
            ))}
          </div>
        )}
      </main>
    </section>
  );
}
