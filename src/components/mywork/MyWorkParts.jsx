import Button from '../shared/Button.jsx';
import Chip from '../shared/Chip.jsx';
import Icon from '../shared/Icon.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Switch from '../shared/Switch.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { CheckGlyph, LockGlyph, PencilGlyph, PlusGlyph } from '../shared/lineIcons.jsx';

/**
 * «내 일» 화면의 표현 부품 (pivit-work PW-4449). 모양은 `styles/my-work.css`, 글자 · 자료 · 동작은 앱이 준다.
 * `place` 는 okr | ops | ask | team | me | inbox — 자리 색과 그림이 함께 정해진다.
 */
const cx = (...parts) => parts.filter(Boolean).join(' ');

const line = (children) => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);
const PLACE_ART = {
  okr: <Icon src="/icons-solid/target-04.svg" size={16} />,
  ops: line(<path d="M20 11a8 8 0 0 0-14.5-4L3 9.5M3 4v5.5h5.5M4 13a8 8 0 0 0 14.5 4l2.5-2.5M21 20v-5.5h-5.5" />),
  ask: line(<path d="M3 13h5l1.5 3h5L16 13h5M5.5 5h13L21 13v5a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-5L5.5 5Z" />),
  team: line(<><circle cx="9" cy="8" r="4" /><path d="M2 20c.6-3.6 3.4-5.5 7-5.5s6.4 1.9 7 5.5M16 4.3a4 4 0 0 1 0 7.4M18.5 15c2 .8 3.2 2.5 3.5 5" /></>),
  me: line(<><circle cx="12" cy="8" r="4" /><path d="M4.5 20.5c.7-3.8 3.7-6 7.5-6s6.8 2.2 7.5 6" /></>),
  inbox: line(<circle cx="12" cy="12" r="8" strokeDasharray="3 3" />),
};
const SOURCE_ART = {
  meeting: <Icon src="/icons-solid/file-02.svg" size={16} />,
  '1on1': <Icon src="/icons-solid/user-03.svg" size={16} />,
  snippet: <Icon src="/icons-solid/asterisk-01.svg" size={16} />,
  timeline: <Icon src="/icons-solid/calendar.svg" size={16} />,
  direct: <PencilGlyph size={16} />,
  jira: (
    <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="currentColor" d="M12 2 2 12l10 10 10-10L12 2Zm0 6.5 3.5 3.5-3.5 3.5L8.5 12 12 8.5Z" />
    </svg>
  ),
};

export function PlaceIcon({ place, size }) {
  return <span className={cx('mw-place-icon', size && `is-${size}`, `mw-place-${place}`)} aria-hidden="true">{PLACE_ART[place]}</span>;
}

export function SourceIcon({ source, title }) {
  const icon = <span className={cx('mw-src-icon', source === 'jira' && 'is-jira')} aria-hidden="true">{SOURCE_ART[source]}</span>;
  return title ? <Tooltip content={title} wrap={false}>{icon}</Tooltip> : icon;
}

export const LinkButton = ({ children, ...rest }) => <Button className="mw-link" {...rest}>{children}</Button>;
export const IconButton = ({ label, children, ...rest }) => (
  <Tooltip content={label} wrap={false}><Button className="mw-icon-btn" aria-label={label} {...rest}>{children}</Button></Tooltip>
);
export const NameButton = ({ children, ...rest }) => <Button className="mw-name" {...rest}>{children}</Button>;
export const CellButton = ({ high, place, children, ...rest }) => (
  <Button className={cx('mw-cell-btn', high && 'is-high')} {...rest}>
    {place && <PlaceIcon place={place} />}
    <span className="mw-cell-text">{children}</span>
  </Button>
);

export function WorkPage({ tabs, tab, onTab, tabsLabel, meta, metaText, noticeLabel, onNotice, addLabel, onAdd, children }) {
  return (
    <main className="tl-page mw-page" data-testid="my-work-page">
      <div className="tl-page-header">
        <div className="tl-page-title-wrap">
          <div role="tablist" aria-label={tabsLabel}>
            {tabs.map((it) => (
              <button key={it.value} type="button" role="tab" aria-selected={tab === it.value} className={cx('tl-page-title-tab', tab === it.value && 'is-active')} onClick={() => onTab(it.value)}>
                {it.label}
              </button>
            ))}
          </div>
          <div className="tl-page-meta" aria-label={metaText}>
            {meta ? meta.map((m, i) => [
              i > 0 && <span key={`s${m.label}`} className="tl-meta-sep">·</span>,
              <span key={m.label} className="tl-meta-label">{m.label}</span>,
              <span key={`v${m.label}`} className={m.late ? 'mw-head-late' : 'tl-meta-count'}>{m.value}</span>,
            ]) : '\u00a0'}
          </div>
        </div>
        <div className="mw-head-actions">
          <button type="button" className="tl-date-picker" onClick={onNotice}><Icon src="/icons-solid/bell-01.svg" size={16} /><span>{noticeLabel}</span></button>
          <button type="button" className="tl-add-event" onClick={onAdd}><PlusGlyph size={16} /><span>{addLabel}</span></button>
        </div>
      </div>
      {children}
    </main>
  );
}

/** 회색 안내 한 줄. `push` 면 오른쪽 끝에 단추를 민다. */
export function WorkNote({ source, children, sub, action, push }) {
  return (
    <div className="mw-note" role="status">
      {source ? <SourceIcon source={source} /> : <LockGlyph size={14} />}
      <span className="mw-note-text">{children}</span>
      {push && <span className="mw-spacer" />}
      {sub && <span className="mw-note-sub">{sub}</span>}
      {action}
    </div>
  );
}

export const WorkText = ({ hot, children }) => <p className={cx('mw-text', hot && 'is-hot')}>{children}</p>;
export const WorkHeading = ({ place, note, late, children }) => (
  <h3 className="mw-h3">
    {place && <PlaceIcon place={place} />}
    {children}
    {late && <span className="mw-field-late">{late}</span>}
    {note && <span className="mw-h3-note">{note}</span>}
  </h3>
);

/** `tone` — late 빨강 · soon 주황 · none 흐림 */
export const WorkDue = ({ tone, children }) => <span className={cx('mw-due', tone && `is-${tone}`)}>{children}</span>;

export function WorkCheck({ done, disabled, lockedText, label, onToggle }) {
  if (lockedText) return <Tooltip content={lockedText} wrap={false}><span className="mw-check-lock" role="img" aria-label={lockedText}><LockGlyph size={14} /></span></Tooltip>;
  return (
    <Button className="mw-check" aria-label={label} aria-pressed={!!done} disabled={disabled} onClick={onToggle}>
      {done && <CheckGlyph size={14} />}
    </Button>
  );
}

/** 줄 안 단추를 누른 것은 줄을 누른 것이 아니다. */
const rowPress = (onOpen) => ({
  role: 'button',
  tabIndex: 0,
  onClick: (e) => {
    if (!e.target.closest('button')) onOpen?.(e);
  },
  onKeyDown: (e) => {
    if (e.target !== e.currentTarget || (!isEnterKey(e) && e.key !== ' ')) return;
    e.preventDefault();
    onOpen?.(e);
  },
});
const state = ({ open, done, dragging, dim, ai, late, plain }) => cx(open && 'is-open', done && 'is-done', dragging && 'is-drag', dim && 'is-dim', ai && 'is-ai', late && 'is-late', plain && 'is-plain');

/** «오늘» 칸의 두 줄짜리 할 일. `where` = { place, label } */
export function WorkRow({ title, check, due, where, end, onOpen, open, dragging, dim, ...rest }) {
  return (
    <div {...rest} {...rowPress(onOpen)} aria-label={title} title={title} className={cx('mw-row', state({ open, dragging, dim }))}>
      {check}
      <div className="mw-row-main">
        <span className="mw-row-title">{title}</span>
        <span className="mw-row-sub">
          {due}
          <span className={cx('mw-where', `mw-place-${where.place}`)}><PlaceIcon place={where.place} size="sm" /><span>{where.label}</span></span>
        </span>
      </div>
      {end}
    </div>
  );
}

export function WorkLine({ title, check, lead, children, onOpen, open, done, dragging, ai, late, plain, ...rest }) {
  return (
    <div {...rest} {...rowPress(onOpen)} aria-label={title} title={title} className={cx('mw-line', state({ open, done, dragging, ai, late, plain }))}>
      {lead}
      {check}
      <span className="mw-line-title">{title}</span>
      {children}
    </div>
  );
}

export function WorkPill({ title, onOpen, dragging, onRemove, removeLabel, ...rest }) {
  return (
    <Chip {...rest} as="span" {...rowPress(onOpen)} title={title} className={cx('mw-pill', dragging && 'is-drag')} onRemove={onRemove} removeLabel={removeLabel}>
      {title}
    </Chip>
  );
}
export const WorkPills = ({ wrap, children }) => <div className={cx('mw-pills', wrap && 'is-wrap')}>{children}</div>;

/** 칸막이 막대. `cells` = 'done' | 'late' | '' 의 줄 */
export const WorkSegments = ({ cells, label, large }) => (
  <div className={cx('mw-segs', large && 'is-lg')} role="img" aria-label={label}>{cells.map((c, i) => <i key={i} className={c ? `is-${c}` : ''} />)}</div>
);
export const WorkCount = ({ children }) => <span className="mw-count">{children}</span>;
export const WorkBadge = ({ tone, children }) => <StatusBadge className="ai-badge" tone={tone}>{children}</StatusBadge>;
export const WorkSpacer = () => <span className="mw-spacer" />;

export const WorkBones = ({ heights, list, today, label }) => {
  const Tag = today ? 'section' : 'div';
  return (
    <Tag className={cx(today ? 'mw-today' : list ? 'mw-list' : 'mw-big', 'mw-bones')} aria-busy="true" aria-label={label}>
      {heights.map((h, i) => <Skeleton key={i} height={h} style={{ flexShrink: 0 }} />)}
    </Tag>
  );
};

/* ── 옆 창 · 가운데 창 안 ── */
export const WorkPanelFrame = ({ title, titleId, closeButton, footer, children }) => (
  <>
    <div className="mw-panel-head"><h2 className="mw-panel-title" id={titleId}>{title}</h2>{closeButton}</div>
    <div className="mw-panel-body">{children}</div>
    {footer && <div className="mw-panel-foot">{footer}</div>}
  </>
);
export const PanelClose = ({ label, onClick, children }) => <button type="button" className="tl-group-modal-close" aria-label={label} onClick={onClick}>{children}</button>;
export const WorkFields = ({ children }) => <div className="mw-fields">{children}</div>;
export function WorkField({ title, note, late, children }) {
  return (
    <section className="mw-field">
      {title && <h3 className="mw-h3">{title}{late && <span className="mw-field-late">{late}</span>}{note && <span className="mw-field-note">{note}</span>}</h3>}
      {children}
    </section>
  );
}
export const WorkChips = ({ children }) => <div className="mw-chips">{children}</div>;
export const WorkLines = ({ children }) => <div className="mw-lines">{children}</div>;
export const WorkPair = ({ children }) => <div className="mw-two">{children}</div>;
export const WorkSource = ({ icon, title, children, action }) => (
  <div className="mw-source">{icon}<div className="mw-source-main">{title && <b>{title}</b>}{children}</div>{action}</div>
);
export const WorkSwitch = ({ label, strong, checked, onChange, disabled }) => (
  <div className="mw-switch-row"><span>{strong ? <b>{label}</b> : label}</span>{onChange && <Switch checked={checked} onChange={onChange} label={label} disabled={disabled} />}</div>
);
export const WorkProgress = ({ place, children }) => <div className={cx('mw-progress', `mw-place-${place}`)}>{children}</div>;

export const RateTrack = ({ percent }) => (
  <span className="mgr-kr-progress-track" role="img" aria-label={`${percent}%`}>
    <span className="mgr-kr-progress-fill" style={{ display: 'block', width: `${Math.min(100, Math.max(0, percent))}%` }} />
  </span>
);
export const WorkRate = ({ percent, children }) => <div className="mw-rate"><b>{percent}%</b><RateTrack percent={percent} /><span>{children}</span></div>;
export function WorkRateForm({ title, valueLabel, valueInput, goal, percent, noteLabel, noteInput, noteLength, notify, actions }) {
  return (
    <div className="mw-rate-form">
      <h3 className="mw-h3">{title}</h3>
      <div className="mw-rate-now"><span>{valueLabel}</span>{valueInput}<span>{goal}</span><b>{percent}%</b></div>
      <div className="mw-rate-why"><span>{noteLabel}</span>{noteInput}<span className="mw-rate-len">{noteLength}</span></div>
      {notify && <div className="mw-notify"><Icon src="/icons-solid/bell-01.svg" size={16} /><span>{notify}</span></div>}
      <div className="mw-form-actions">{actions}</div>
    </div>
  );
}
export const WorkHistory = ({ rows }) => (
  <ul className="mw-history">{rows.map((r) => <li key={r.id}><time>{r.date}</time><b>{r.change}</b><span>{r.note}</span></li>)}</ul>
);
export const WorkPreview = ({ when, title, rows }) => (
  <div className="mw-preview"><span>{when}</span><b>{title}</b><ul>{rows.map((r) => <li key={r.key}><PlaceIcon place={r.place} />{r.title}<span className="mw-due">{r.due}</span></li>)}</ul></div>
);

/* ── 골라 쓰는 메뉴 · 날짜 창의 안쪽 ── */
export const WorkMenuItem = ({ selected, place, children, onClick }) => (
  <button type="button" role="menuitem" className={cx('tl-filter-menu-item', selected && 'is-selected')} onClick={onClick}>
    <span className="tl-filter-menu-label">{place && <PlaceIcon place={place} />}{children}</span>
    {selected && <CheckGlyph size={14} />}
  </button>
);
export const DayEvent = ({ source, children }) => <p className="mw-text"><SourceIcon source={source} />{children}</p>;
