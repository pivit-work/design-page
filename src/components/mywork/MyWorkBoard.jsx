import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { CheckGlyph, ChevronDownGlyph, ChevronRightGlyph, SearchGlyph } from '../shared/lineIcons.jsx';
import { NameButton, PlaceIcon, RateTrack, SourceIcon } from './MyWorkParts.jsx';

/** «내 일» 화면의 큰 칸 (pivit-work PW-4449). 놓을 수 있는 칸은 `over` 와 끌기 손잡이를 그대로 받는다. */
const cx = (...parts) => parts.filter(Boolean).join(' ');

export const WorkMain = ({ children, ...rest }) => <div className="mw-main" {...rest}>{children}</div>;
export const BigPicture = ({ children }) => <div className="mw-big">{children}</div>;
export const WorkScroll = ({ children }) => <div className="mw-scroll">{children}</div>;
export const SectionHead = ({ title, sub, actions }) => (
  <div className="mw-sec-head"><h2 className="mw-sec-title">{title}</h2>{sub && <span className="mw-sec-sub">{sub}</span>}{actions && <div className="mw-sec-actions">{actions}</div>}</div>
);
export const SuggestLegend = ({ tone, children }) => <span className={cx('mw-legend', `is-${tone}`)}><i />{children}</span>;

export const TodayColumn = ({ label, over, children, ...rest }) => <section className={cx('mw-today', over && 'is-over')} aria-label={label} {...rest}>{children}</section>;
export const DayRail = ({ children }) => <div className="mw-rail">{children}</div>;
export const NowLine = () => <div className="mw-now"><span>NOW</span></div>;
export const DayRailEvent = ({ past, time, source, title, action, itemsLabel, children }) => (
  <div className={cx('mw-event', past && 'is-past')}>
    <time className="mw-event-time">{time}</time>
    <div className="mw-event-body">
      <div className="mw-event-head"><SourceIcon source={source} /><span className="mw-event-title" title={title}>{title}</span>{action}</div>
      {itemsLabel && <p className="mw-event-label">{itemsLabel}</p>}
      {children}
    </div>
  </div>
);
export const LateBox = ({ children }) => <div className="mw-late">{children}</div>;
export const JiraDueNote = ({ title, children }) => <Tooltip content={title} wrap={false}><span className="mw-jira-note">{children}</span></Tooltip>;
export const DoneFoot = ({ children, buttonLabel, onPress, doneLabel }) => (
  <div className="mw-done-foot">
    <SourceIcon source="snippet" /><span>{children}</span><span className="mw-spacer" />
    {buttonLabel
      ? <button type="button" className="tl-add-event tl-add-event-secondary" onClick={onPress}>{buttonLabel}</button>
      : <span className="mw-done-ok"><CheckGlyph size={14} />{doneLabel}</span>}
  </div>
);

export const SumBar = ({ label, items }) => (
  <div className="mw-sum" role="group" aria-label={label}>
    {items.map((it) => (
      <Button key={it.key} className={cx('mw-sum-item', `mw-place-${it.place}`)} style={{ flexGrow: it.count }} title={it.title} onClick={it.onClick} onMouseEnter={it.onEnter} onMouseLeave={it.onLeave}>
        <span className="mw-sum-bar" /><span className="mw-sum-label">{it.label} <b>{it.count}</b></span>
      </Button>
    ))}
  </div>
);

export const OkrSection = ({ label, children }) => <section className="mw-okr" aria-label={label}>{children}</section>;
export const OkrEmpty = ({ children, action }) => <div className="mw-okr-empty"><span>{children}</span>{action}</div>;

/** 왼쪽 KR 과 오른쪽 묶음 카드를 잰 자리에 이음선을 긋는다. */
export function KrRow({ goal, name, percent, amount, ariaLabel, onOpen, over, children, ...rest }) {
  const rowRef = useRef(null);
  const [wire, setWire] = useState(null);
  const measure = useCallback(() => {
    const row = rowRef.current;
    const kr = row?.querySelector('.mw-kr')?.getBoundingClientRect();
    const col = row?.querySelector('.mw-branches')?.getBoundingClientRect();
    if (!kr || !col) return;
    const box = row.getBoundingClientRect();
    const width = col.left - kr.right;
    const from = kr.top - box.top + kr.height / 2;
    const ends = width < 8 ? [] : [...row.querySelectorAll('.mw-branch')].map((el) => {
      const r = el.getBoundingClientRect();
      const kind = ['is-empty', 'is-ai'].find((c) => el.classList.contains(c)) ?? '';
      return { y: r.top - box.top + Math.min(r.height / 2, kr.height / 2), kind };
    });
    const next = { left: kr.right - box.left, width, height: box.height, from, ends };
    setWire((prev) => (JSON.stringify(prev) === JSON.stringify(next) ? prev : next));
  }, []);
  useLayoutEffect(measure);
  useLayoutEffect(() => {
    if (typeof ResizeObserver === 'undefined' || !rowRef.current) return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(rowRef.current);
    return () => ro.disconnect();
  }, [measure]);
  const shown = wire && wire.ends.length > 0;
  return (
    <div {...rest} ref={rowRef} className={cx('mw-kr-row mw-place-okr', over && 'is-over')}>
      <Button className="mw-kr" onClick={onOpen} title={name} aria-label={ariaLabel}>
        <span className="mw-kr-goal">{goal}</span>
        <span className="mw-kr-name">{name}</span>
        {percent != null && <span className="mw-kr-value"><RateTrack percent={percent} /><b>{percent}%</b><span>{amount}</span></span>}
      </Button>
      <svg className="mw-wire" aria-hidden="true" {...(shown ? { viewBox: `0 0 ${wire.width} ${wire.height}`, style: { left: wire.left, width: wire.width, height: wire.height } } : {})}>
        {shown && wire.ends.map((e, i) => (
          <g key={i} className={e.kind}>
            <path d={`M0 ${wire.from}C${wire.width * 0.55} ${wire.from} ${wire.width * 0.45} ${e.y} ${wire.width} ${e.y}`} />
            <circle cx={wire.width} cy={e.y} r="4" />
          </g>
        ))}
        {shown && <circle cx="0" cy={wire.from} r="4" />}
      </svg>
      <div className="mw-branches">{children}</div>
    </div>
  );
}

/** `tone` — ai 노랑(제안) · ok 초록(방금 확정) · empty 점선 */
export const BranchCard = ({ tone, over, head, why, children, ...rest }) => (
  <article {...rest} className={cx('mw-branch', tone && `is-${tone}`, over && 'is-over')}>
    {head && <div className="mw-branch-head">{head}</div>}
    {why && <p className="mw-ai-why">{why}</p>}
    {children}
  </article>
);
export const InboxStrip = ({ over, children, ...rest }) => <div {...rest} className={cx('mw-inbox mw-place-inbox', over && 'is-over')}>{children}</div>;
export const SuggestWait = ({ children }) => <span className="mw-ai-wait" aria-live="polite">{children}</span>;

export const KindTiles = ({ label, heading, children }) => <section className="mw-out" aria-label={label}>{heading}<div className="mw-tiles">{children}</div></section>;
export const KindTile = ({ place, name, title, onOpen, late, count, tone, over, children, ...rest }) => (
  <article {...rest} className={cx('mw-tile', `mw-place-${place}`, tone && `is-${tone}`, over && 'is-over')}>
    <div className="mw-tile-head"><PlaceIcon place={place} size="box" /><NameButton onClick={onOpen} title={title}>{name}</NameButton>{late && <span className="mw-due is-late">{late}</span>}<span className="mw-tile-count">{count}</span></div>
    {children}
  </article>
);
export const MiniBundle = ({ name, count, segments, over, ...rest }) => (
  <div {...rest} className={cx('mw-mini', over && 'is-over')}><div className="mw-mini-head">{name}<span className="mw-count">{count}</span></div>{segments}</div>
);
export const KindSuggestion = ({ title, actions, dragging, ...rest }) => (
  <div {...rest} className={cx('mw-suggest', dragging && 'is-drag')} title={title}><span className="mw-line-title">{title}</span><div className="mw-suggest-actions">{actions}</div></div>
);

export const WeekStrip = ({ label, title, note, hot, action, children }) => (
  <section className="mw-strip" aria-label={label}>
    <div className="mw-strip-head"><h3 className="mw-h3">{title}</h3><span className={cx('mw-text', hot && 'is-hot')}>{note}</span>{action}</div>
    <div className="mw-days">{children}</div>
  </section>
);
/** `bars` = [{ place, dim }] 최대 5개 */
export const DayCell = ({ bars, value, name, today, hot, holiday, weekStart, over, ...rest }) => (
  <Button {...rest} className={cx('mw-day-cell', today && 'is-today', hot && 'is-hot', holiday && 'is-holiday', weekStart && 'is-week-start', over && 'is-over')}>
    <span className="mw-day-bars">{bars.map((b, i) => <i key={i} className={cx(`mw-place-${b.place}`, b.dim && 'is-dim')} />)}</span>
    <span className="mw-day-num">{value}</span>
    <span className="mw-day-name">{name}</span>
  </Button>
);

/* ── 전체 목록 ── */
export const ListFilters = ({ query, onQuery, searchLabel, states, state, onState, stateLabel, children, groupLabel, groups, group, onGroup }) => (
  <div className="mw-filters">
    <label className="ono-filter-search"><SearchGlyph size={16} /><input type="search" value={query} onChange={(e) => onQuery(e.target.value)} placeholder={searchLabel} aria-label={searchLabel} /></label>
    <SegmentedControl ariaLabel={stateLabel} items={states} value={state} onChange={onState} />
    {children}
    <div className="mw-filter-group"><span className="mw-text">{groupLabel}</span><SegmentedControl ariaLabel={groupLabel} items={groups} value={group} onChange={onGroup} /></div>
  </div>
);
export const FilterButton = ({ set, children, ...rest }) => (
  <button type="button" aria-haspopup="menu" {...rest} className="tl-date-picker" data-set={set || undefined}><span>{children}</span><ChevronDownGlyph size={16} /></button>
);
export const WorkTable = ({ columns, children }) => (
  <div className="mw-list">{columns && <div className="mw-list-head"><span />{columns.map((c, i) => <span key={i}>{c}</span>)}</div>}{children}</div>
);
export const TableGroup = ({ folded, onToggle, place, name, percent, count }) => (
  <Button className="mw-group" aria-expanded={!folded} onClick={onToggle}>
    {folded ? <ChevronRightGlyph size={16} /> : <ChevronDownGlyph size={16} />}
    {place && <PlaceIcon place={place} />}
    <b>{name}{percent != null && <> <span className="mw-group-pct">{percent}%</span></>}</b>
    <span>{count}</span>
  </Button>
);
export const TableRow = ({ title, check, source, sourceLabel, sourceTitle, due, done, open, onOpen, priority, place, bundle }) => (
  <div
    className={cx('mw-list-row', done && 'is-done', open && 'is-open')}
    role="button"
    tabIndex={0}
    aria-label={title}
    onClick={(e) => { if (!e.target.closest('button')) onOpen(); }}
    onKeyDown={(e) => { if (e.target === e.currentTarget && (isEnterKey(e) || e.key === ' ')) { e.preventDefault(); onOpen(); } }}
  >
    {check}<span className="mw-line-title" title={title}>{title}</span>
    <span className="mw-cell" title={sourceTitle}><SourceIcon source={source} />{sourceLabel}</span>
    {priority}{due}{place}{bundle}
  </div>
);
