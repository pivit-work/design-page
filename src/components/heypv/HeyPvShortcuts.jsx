/**
 * Hey, PV 단축 화면(pivit-work PW-4075 · 기획 `V. CEO-비서/screen-ceo-assistant-home.policy.md` §3 · §3-1 · §4 · 시연판 «단축 화면»).
 *
 * 첫 화면을 왼쪽으로 밀거나 맨 아래 줄을 누르면 오른쪽에서 들어온다. 맨 위 «‹ 첫 화면»을 누르거나 오른쪽으로 밀면 닫힌다
 * — 밀기 판정은 앱(pivit-work `useHeyPvSwipe`)이 하고, 이 부품은 `open` 에 따라 들어오고 나간다.
 * 디자이너 원본이 아직 없어 기획 시연판의 배치(.ks · .first · .keys · .kg · .key)를 따랐고 색은 어두운 테마 토큰만 쓴다
 * — design-review 대상(개발이 먼저 만든 화면 · HeyPvCanvas 와 같다).
 *
 * state: loading(값 자리 회색 막대 · 버튼은 누를 수 있다) · ready · failed(맨 위 안내 + [다시 불러오기] · 값 «—»)
 *        · offline(맨 위 «인터넷에 연결되어 있지 않습니다» · 값 «—»)
 */

const SUB = { margin: 0, fontSize: 'var(--font-size-text-sm)', lineHeight: 1.5, color: 'var(--text-secondary)', wordBreak: 'keep-all' };

const TONE_COLOR = {
  warn: 'var(--text-warning-primary)',
  good: 'var(--text-success-primary)',
  risk: 'var(--text-error-primary)',
  info: 'var(--text-primary)',
};
const DOT_COLOR = { risk: 'var(--fg-error-primary)', warn: 'var(--fg-warning-primary)' };

/** 누르는 동안 옅어진다(home.policy §5) — 눌림은 :active 대신 속성으로(인라인 스타일이라) */
function pressProps() {
  const on = (e) => e.currentTarget.setAttribute('data-pressed', 'true');
  const off = (e) => e.currentTarget.removeAttribute('data-pressed');
  return { onPointerDown: on, onPointerUp: off, onPointerCancel: off, onPointerLeave: off };
}

function KeyValue({ state, value, tone, labels }) {
  if (state === 'loading') {
    return <i data-testid="heypv-key-skeleton" aria-hidden="true" style={{ display: 'block', width: 56, height: 12, marginTop: 'var(--spacing-xs)', borderRadius: 4, background: 'var(--border-secondary)' }} />;
  }
  const text = state === 'failed' || state === 'offline' ? labels.valueDash : value ?? labels.noRecord;
  const color = state === 'ready' && value != null && tone ? TONE_COLOR[tone] : 'var(--text-secondary)';
  return (
    <span data-testid="heypv-key-value" style={{ fontSize: 'var(--font-size-text-sm)', fontWeight: tone && value != null ? 600 : 400, color, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }}>
      {text}
    </span>
  );
}

const HEY_PV_SHORTCUT_LABELS = {
  closeShortcuts: '첫 화면 · 오른쪽으로 밀면 닫힙니다',
  closeShortcutsAria: '첫 화면으로 닫기',
  shortcutsAria: '단축 화면',
  firstLookTitle: '오늘 먼저 보실 것',
  firstLookCount: '오늘 먼저 보실 것 {{n}}가지',
  firstLookEmpty: '지금 먼저 보실 것은 없습니다',
  shortcutsFailed: '지금 값을 불러오지 못했습니다',
  shortcutsRetry: '다시 불러오기',
  shortcutsOffline: '인터넷에 연결되어 있지 않습니다',
  noRecord: '기록 없음',
  valueDash: '—',
  shortcutGroups: { report: '리포트', goal: '목표와 사람', money: '돈과 인원', signal: '조직 신호' },
  shortcutKeys: {
    rTeam: '팀 보고서',
    rMine: '내 리포트',
    rEval: '성과평가',
    rOrg: '조직 현황',
    goal: '목표 현황',
    people: '사람 투입',
    idle: '여유 있는 사람',
    cost: '이번 달 인건비',
    hr: '입사와 퇴사',
    share: '조직별 비중',
    cond: '컨디션',
    gap: '1on1 공백',
    win: '이번 주 성과',
    eval: '평가 진행',
  },
};

export default function HeyPvShortcuts({
  open = false,
  state = 'ready',
  firstLooks = [],
  groups = [],
  labels: labelsIn = {},
  onClose = () => {},
  onRetry = () => {},
  onPick = () => {},
}) {
  const labels = {
    ...HEY_PV_SHORTCUT_LABELS,
    ...labelsIn,
    shortcutGroups: { ...HEY_PV_SHORTCUT_LABELS.shortcutGroups, ...(labelsIn.shortcutGroups ?? {}) },
    shortcutKeys: { ...HEY_PV_SHORTCUT_LABELS.shortcutKeys, ...(labelsIn.shortcutKeys ?? {}) },
  };
  const showFirst = state === 'ready' || state === 'loading';
  const title =
    state === 'ready' && firstLooks.length
      ? labels.firstLookCount.replace('{{n}}', String(firstLooks.length))
      : labels.firstLookTitle;
  return (
    <section
      data-testid="heypv-shortcuts"
      data-heypv-shortcuts=""
      data-open={open ? 'true' : 'false'}
      aria-label={labels.shortcutsAria}
      aria-hidden={open ? undefined : 'true'}
      inert={!open}
      style={{
        position: 'absolute',
        inset: '56px 0 0 0',
        zIndex: 5,
        display: 'flex',
        flexDirection: 'column',
        background: 'var(--bg-primary)',
        borderTop: '1px solid var(--border-secondary)',
        borderLeft: '1px solid var(--border-secondary)',
        borderRadius: '26px 0 0 0',
        transform: open ? 'none' : 'translateX(104%)',
        visibility: open ? 'visible' : 'hidden',
        transition: 'transform 0.34s cubic-bezier(0.2, 0.8, 0.2, 1), visibility 0.34s',
        touchAction: 'pan-y',
      }}
    >
      <style>{`
        [data-heypv-shortcuts] [data-pressed="true"] { opacity: 0.6; }
        @media (prefers-reduced-motion: reduce) { [data-heypv-shortcuts] { transition: none !important; } }
      `}</style>
      <button
        type="button"
        data-testid="heypv-shortcuts-close"
        aria-label={labels.closeShortcutsAria}
        onClick={onClose}
        {...pressProps()}
        style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)', width: '100%', minHeight: 44, padding: 'var(--spacing-md) var(--spacing-xl) var(--spacing-xs)', border: 0, background: 'none', color: 'var(--text-secondary)', fontSize: 'var(--font-size-text-sm)', textAlign: 'left', cursor: 'pointer' }}
      >
        <span aria-hidden="true">‹</span>
        <span>{labels.closeShortcuts}</span>
      </button>

      <div data-testid="heypv-shortcuts-body" style={{ flex: 1, minHeight: 0, overflowY: 'auto', overscrollBehavior: 'contain', padding: 'var(--spacing-xs) var(--spacing-xl) var(--spacing-3xl)', touchAction: 'pan-y' }}>
        {state === 'failed' && (
          <div role="alert" data-testid="heypv-shortcuts-failed" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-md)', margin: 'var(--spacing-sm) 0 var(--spacing-lg)' }}>
            <p style={{ ...SUB, color: 'var(--text-primary)' }}>{labels.shortcutsFailed}</p>
            <button type="button" onClick={onRetry} {...pressProps()} style={{ flex: 'none', minHeight: 36, padding: '0 var(--spacing-lg)', borderRadius: 10, border: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: 'var(--font-size-text-sm)', cursor: 'pointer' }}>
              {labels.shortcutsRetry}
            </button>
          </div>
        )}
        {state === 'offline' && (
          <p role="alert" data-testid="heypv-shortcuts-offline" style={{ ...SUB, color: 'var(--text-primary)', margin: 'var(--spacing-sm) 0 var(--spacing-lg)' }}>
            {labels.shortcutsOffline}
          </p>
        )}

        {showFirst && (
          <>
            <h2 style={{ margin: 'var(--spacing-sm) 0', fontSize: 'var(--font-size-text-xl)', lineHeight: 1.4, fontWeight: 700, color: 'var(--text-primary)' }}>{title}</h2>
            {state === 'ready' && firstLooks.length === 0 && (
              <p data-testid="heypv-first-empty" style={{ ...SUB, margin: '0 0 var(--spacing-2xl)' }}>{labels.firstLookEmpty}</p>
            )}
            {firstLooks.length > 0 && (
              <div data-testid="heypv-first-looks" style={{ display: 'flex', flexDirection: 'column', marginBottom: 'var(--spacing-2xl)' }}>
                {firstLooks.map((f, i) => (
                  <button
                    key={f.kind}
                    type="button"
                    data-testid="heypv-first-look"
                    data-tone={f.tone}
                    onClick={() => onPick(f.ask)}
                    {...pressProps()}
                    style={{ display: 'grid', gridTemplateColumns: '10px minmax(0, 1fr) 14px', gap: 'var(--spacing-lg)', alignItems: 'center', padding: 'var(--spacing-lg) 0', border: 0, borderTop: '1px solid var(--border-secondary)', borderBottom: i === firstLooks.length - 1 ? '1px solid var(--border-secondary)' : 0, background: 'none', color: 'var(--text-primary)', textAlign: 'left', cursor: 'pointer' }}
                  >
                    <i aria-hidden="true" style={{ width: 9, height: 9, borderRadius: '50%', background: DOT_COLOR[f.tone] }} />
                    <span style={{ minWidth: 0 }}>
                      {/* 큰 글은 두 줄까지 «…», 작은 글은 줄이지 않는다(§3-1) */}
                      <span data-testid="heypv-first-title" style={{ display: '-webkit-box', WebkitBoxOrient: 'vertical', WebkitLineClamp: 2, overflow: 'hidden', fontSize: 'var(--font-size-text-md)', lineHeight: 1.45, overflowWrap: 'anywhere' }}>{f.title}</span>
                      <span data-testid="heypv-first-sub" style={{ display: 'block', ...SUB, overflowWrap: 'anywhere' }}>{f.sub}</span>
                    </span>
                    <span aria-hidden="true" style={{ color: 'var(--text-secondary)' }}>›</span>
                  </button>
                ))}
              </div>
            )}
          </>
        )}

        <div data-testid="heypv-key-groups" style={{ border: '1px solid var(--border-secondary)', borderRadius: 16, background: 'var(--bg-secondary)' }}>
          {groups.map((g, gi) => (
            <div key={g.id} data-testid="heypv-key-group" style={{ padding: 'var(--spacing-lg) var(--spacing-lg) var(--spacing-lg)', borderTop: gi ? '1px solid var(--border-secondary)' : 0 }}>
              <h3 style={{ margin: '0 0 var(--spacing-md)', fontSize: 'var(--font-size-text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>{labels.shortcutGroups[g.id] ?? g.id}</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)', gap: 'var(--spacing-md)' }}>
                {g.keys.map((k) => {
                  const plain = g.id === 'report';
                  return (
                    <button
                      key={k.id}
                      type="button"
                      data-testid="heypv-key"
                      data-key={k.id}
                      onClick={() => onPick(k.ask)}
                      {...pressProps()}
                      style={{ display: 'flex', flexDirection: 'column', justifyContent: plain ? 'center' : 'space-between', alignItems: plain ? 'center' : 'flex-start', gap: 'var(--spacing-xxs, 2px)', minHeight: plain ? 54 : 70, padding: 'var(--spacing-md) var(--spacing-lg)', borderRadius: 12, border: '1px solid var(--border-secondary)', background: 'var(--bg-primary)', color: 'var(--text-primary)', textAlign: plain ? 'center' : 'left', cursor: 'pointer' }}
                    >
                      <b style={{ fontSize: 'var(--font-size-text-md)', fontWeight: 600 }}>{labels.shortcutKeys[k.id] ?? k.id}</b>
                      {!plain && <KeyValue state={state} value={k.value} tone={k.tone} labels={labels} />}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
