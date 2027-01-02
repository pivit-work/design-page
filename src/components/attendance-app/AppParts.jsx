import { useLayoutEffect, useRef } from 'react';
import Button from '../shared/Button.jsx';
import { AlertTriangleSolidGlyph, ChevronLeftGlyph, ChevronRightGlyph } from '../shared/lineIcons.jsx';
import { PersonSolidGlyph, PinSolidGlyph } from './glyphs.jsx';

/** 휴대폰 근태 앱의 화면 조각(pivit-work PW-4614 · 시안 «다 · 여백»). 기록을 세거나 고르는 일은 하지 않는다 — 받은 대로 그린다. */

/** 회색 칸 — 제목과 오른쪽 글자 버튼은 선택 */
export function AppCard({ title, action, children, testId, ...rest }) {
  return (
    <section className="aapp-card" data-testid={testId} {...rest}>
      {(title || action) && (
        <div className="aapp-card-head">
          <h2>{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

/** 칸 머리 · 안내 옆의 글자 버튼 */
export function AppTextButton({ children, ...rest }) {
  return <Button className="aapp-text-btn" {...rest}>{children}</Button>;
}

/** 큰 버튼(폭 전체). kind: 'primary' | 'plain' | 'quiet' */
export function AppButton({ kind = 'primary', children, ...rest }) {
  return <Button className={`aapp-btn is-${kind}`} {...rest}>{children}</Button>;
}

/** 나란한 작은 버튼 묶음 — 안에는 AppButton */
export function AppButtons({ children }) {
  return <div className="aapp-btns">{children}</div>;
}

/** 홈 날짜 줄 — 아래에 근무 시간대 같은 곁글 */
export function AppDate({ title, children, testId }) {
  return (
    <div className="aapp-date">
      <p data-testid={testId}>{title}</p>
      {children}
    </div>
  );
}

/** 홈 가운데 묶음 — 원 · 위치 줄 · 큰 버튼 · 안내 */
export function AppPunch({ children, testId }) {
  return <section className="aapp-punch" data-testid={testId}>{children}</section>;
}

/** 확인할 일 칸(홈 원 위) */
export function AppTodo({ title, children, actions, testId, ...rest }) {
  return (
    <section className="aapp-todo" role="status" data-testid={testId} {...rest}>
      <AlertTriangleSolidGlyph size={20} />
      <div className="aapp-todo-body">
        <b>{title}</b>
        {children}
        {actions}
      </div>
    </section>
  );
}

const R = 104;
const ROUND = 2 * Math.PI * R;

/**
 * 근무 시간이 차오르는 원.
 * ratio 0~1 · null 이면 채우지 않는다(근무 시간이 정해지지 않은 날). parts: [{ n, unit }] 또는 text(글로 된 상태).
 */
export function AppRing({ ratio, status, working = false, parts, text, sub, testId }) {
  const fill = ratio === null ? 0 : Math.max(0, Math.min(1, ratio));
  const words = useRef(null);
  // 휴대폰 글자를 크게 키우면 글이 원 밖으로 나간다 — 원 안에 들 만큼만 줄인다(보통 크기에서는 그대로)
  useLayoutEffect(() => {
    const el = words.current;
    const ring = el?.parentElement?.clientWidth;
    if (!ring) return;
    const scale = Math.min(1, (ring * 0.76) / el.scrollWidth, (ring * 0.72) / el.scrollHeight);
    el.style.transform = scale < 1 ? `scale(${scale.toFixed(3)})` : '';
  });
  return (
    <div className="aapp-ring" data-testid={testId} data-ratio={ratio === null ? 'none' : fill.toFixed(3)}>
      <svg viewBox="0 0 240 240" aria-hidden="true">
        <defs>
          <linearGradient id="aapp-ring-fill" x1="0" y1="1" x2="1" y2="0">
            <stop className="aapp-ring-a" />
            <stop className="aapp-ring-b" offset=".55" />
            <stop className="aapp-ring-c" offset="1" />
          </linearGradient>
        </defs>
        <circle className="aapp-ring-track" cx="120" cy="120" r={R} />
        {fill > 0 && <circle className="aapp-ring-bar" cx="120" cy="120" r={R} strokeDasharray={`${ROUND * fill} ${ROUND}`} transform="rotate(-90 120 120)" />}
      </svg>
      <div className="aapp-ring-text" ref={words}>
        <span className={`aapp-ring-status${working ? ' is-on' : ''}`}>{status}</span>
        {parts ? (
          <p className="aapp-ring-value">
            {parts.map((p) => <span key={p.unit || 'n'}>{p.n}{p.unit && <em>{p.unit}</em>}</span>)}
          </p>
        ) : (
          <p className="aapp-ring-value is-text">{text}</p>
        )}
        {sub && <span className="aapp-ring-sub">{sub}</span>}
      </div>
    </div>
  );
}

/** 원 아래 위치 상태 한 줄 — on 이면 핀이 초록 */
export function AppPlaceLine({ on = false, children, action, ...rest }) {
  return (
    <div className="aapp-place" role="status" {...rest}>
      <p className={on ? 'is-on' : undefined}><PinSolidGlyph size={14} /><span>{children}</span></p>
      {action}
    </div>
  );
}

/** 안내 글 — center 는 원 아래, 기본은 칸 아래 */
export function AppNote({ children, center = false, as: Tag = 'p', ...rest }) {
  return <Tag className={`aapp-note${center ? ' is-center' : ''}`} {...rest}>{children}</Tag>;
}

/** «8시간»이 한 줄에 안 들 때 «8» · «시간»으로만 갈리게 숫자 뒤에 끊을 자리를 둔다 */
function breakBeforeUnit(text) {
  const [, n, unit] = /^(\d+)(\D+)$/.exec(text) ?? [];
  return n ? <>{n}<wbr />{unit}</> : text;
}

/** 줄인 요일 글 사이(px) — 줄이지 않을 때의 가장 좁은 사이는 이 절반(--aapp-week-pad 양쪽) */
const WEEK_GAP = 6;

/** 이번 주 요일 막대. days: [{ key, label, sub, ratio(0~1|null), today, onClick, name }] */
export function AppWeek({ days, testId }) {
  const week = useRef(null);
  // 글자를 크게 키우면 일곱 칸에는 두 글자도 안 든다 — 넘칠 때만, 옆 요일 글과 띄어쓰기 한 칸이 떨어지게 다 같이 줄인다
  // (offsetWidth 는 반올림한 값이라 1px 은 넘친 것으로 보지 않는다)
  useLayoutEffect(() => {
    const el = week.current;
    const subs = [...el.querySelectorAll('small')];
    const fit = () => {
      const widest = Math.max(0, ...subs.map((sub) => sub.offsetWidth));
      const cell = el.clientWidth / subs.length;
      const scale = widest > cell - WEEK_GAP / 2 + 1 ? (cell - WEEK_GAP) / widest : 1;
      subs.forEach((sub) => { sub.style.transform = scale < 1 ? `scale(${scale.toFixed(3)})` : ''; });
    };
    fit();
    if (typeof ResizeObserver === 'undefined') return undefined;
    // 휴대폰을 돌리거나 글꼴이 늦게 오면 다시 맞춘다
    const watch = new ResizeObserver(fit);
    [el, ...subs].forEach((node) => watch.observe(node));
    return () => watch.disconnect();
  });
  return (
    <div className="aapp-week" ref={week} data-testid={testId}>
      {days.map((d) => (
        <Button key={d.key} className={`aapp-week-day${d.today ? ' is-today' : ''}`} disabled={!d.onClick} onClick={() => { d.onClick?.(); }} aria-label={d.name} data-testid={`${testId}-${d.key}`}>
          <span className={`aapp-week-bar${d.ratio === null ? ' is-empty' : ''}`}>
            {d.ratio !== null && <i style={{ height: `${Math.max(0, Math.min(1, d.ratio)) * 100}%` }} />}
          </span>
          <b>{d.label}</b>
          <small>{breakBeforeUnit(d.sub)}</small>
        </Button>
      ))}
    </div>
  );
}

/** 달 넘기기 */
export function AppMonthNav({ title, onPrev, onNext, prevLabel, nextLabel }) {
  return (
    <div className="aapp-month" data-testid="attendance-month-nav">
      <Button className="aapp-month-btn" aria-label={prevLabel} disabled={!onPrev} onClick={() => { onPrev?.(); }} data-testid="attendance-month-prev"><ChevronLeftGlyph size={20} /></Button>
      <b data-testid="attendance-month-label">{title}</b>
      <Button className="aapp-month-btn" aria-label={nextLabel} disabled={!onNext} onClick={() => { onNext?.(); }} data-testid="attendance-month-next"><ChevronRightGlyph size={20} /></Button>
    </div>
  );
}

/** 달력. weekdays: 일~토 글 · lead: 1일 앞 빈 칸 수 · days: [{ key, n, today, tone('red'|'orange'|'blue'), onClick, name }] · legend: [{ tone, label }] */
export function AppCalendar({ weekdays, lead, days, legend, testId }) {
  return (
    <div data-testid={testId}>
      <div className="aapp-cal">
        {weekdays.map((w) => <span key={w} className="aapp-cal-week">{w}</span>)}
        {lead > 0 && <span style={{ gridColumn: `span ${lead}` }} />}
        {days.map((d) => (
          <Button key={d.key} className={`aapp-cal-day${d.today ? ' is-today' : ''}${d.tone ? ` is-${d.tone}` : ''}`} disabled={!d.onClick} onClick={() => { d.onClick?.(); }} aria-label={d.name} aria-current={d.today ? 'date' : undefined} data-tone={d.tone} data-testid={`attendance-app-day-${d.key}`}>
            {d.n}
          </Button>
        ))}
      </div>
      {legend.length > 0 && (
        <p className="aapp-cal-legend">
          {legend.map((l) => <span key={l.tone} className={`is-${l.tone}`}>{l.label}</span>)}
        </p>
      )}
    </div>
  );
}

/** 합계 세 칸. items: [{ key, label, value }] */
export function AppSums({ items, testId }) {
  return (
    <dl className="aapp-sums" data-testid={testId}>
      {items.map((i) => (
        <div key={i.key} data-testid={`${testId}-${i.key}`}><dt>{i.label}</dt><dd>{i.value}</dd></div>
      ))}
    </dl>
  );
}

/** 그날 출근 · 퇴근 두 칸. items: [{ key, label, value, empty, sub }] */
export function AppTimes({ items, foot, testId }) {
  return (
    <div className="aapp-times-box" data-testid={testId}>
      <dl className="aapp-times">
        {items.map((i) => (
          <div key={i.key} data-testid={`attendance-slot-${i.key}`}><dt>{i.label}</dt><dd className={i.empty ? 'is-empty' : undefined}>{i.value}</dd><dd className="aapp-times-sub">{i.sub}</dd></div>
        ))}
      </dl>
      {foot && <p className="aapp-times-foot">{foot}</p>}
    </div>
  );
}

/**
 * 한 줄 — onClick 이 있으면 눌리는 줄(오른쪽 ›), 없으면 보기만 하는 줄.
 * value: 오른쪽 값 · control: 오른쪽 스위치 등 · danger: 지우기 글자색
 */
export function AppRow({ title, sub, value, control, onClick, danger = false, disabled = false, pending = false, testId, ...rest }) {
  const body = (
    <>
      <span className="aapp-row-text">
        <b className={danger ? 'is-danger' : undefined}>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      {value && <span className="aapp-row-value">{value}</span>}
      {control}
      {onClick && <ChevronRightGlyph size={16} />}
    </>
  );
  if (!onClick) return <div className="aapp-row" data-testid={testId} {...rest}>{body}</div>;
  return <Button className="aapp-row" disabled={disabled} pending={pending} onClick={() => { onClick(); }} data-testid={testId} {...rest}>{body}</Button>;
}

/** 이력 줄 묶음 */
export function AppLines({ lines, testId }) {
  return (
    <ul className="aapp-lines" data-testid={testId}>
      {lines.map((l) => <li key={l.key}><time>{l.at}</time><span>{l.text}</span></li>)}
    </ul>
  );
}

/** 메뉴 맨 위 내 이름 · 이메일 */
export function AppProfile({ name, email }) {
  return (
    <section className="aapp-card aapp-me" data-testid="attendance-app-me">
      <span className="aapp-me-face" aria-hidden="true"><PersonSolidGlyph size={22} /></span>
      <span className="aapp-row-text"><b>{name}</b><small>{email}</small></span>
    </section>
  );
}
