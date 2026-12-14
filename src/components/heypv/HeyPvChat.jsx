import { useEffect, useRef } from 'react';
import Button from '../shared/Button.jsx';

/**
 * Hey, PV 대화 화면(pivit-work PW-3428 · 기획 `V. CEO-비서/screen-ceo-assistant-chat.policy.md` §2 · §3).
 *
 * 디자이너 원본이 아직 없어 기획 시연판의 대화 배치(.turn · .me · .ans · .cardb · .sec · .row · .meta · .src · .dock · .sheet)를
 * 따랐고, 색은 어두운 테마 토큰만 쓴다(앱이 문서에 `data-theme="dark"` 를 건 동안). design-review 대상.
 *
 * 앱이 넘기는 것:
 *   turns — [{ id, question, reveal(한 글자씩 나타나는 중인 글자 수 · null 이면 다 보임), status, answer }]
 *     status: 'pending'(알아보는 중) · 'slow'(3초 넘음) · 'failed'(가져오지 못함) · 'done'
 *     answer: { lead, card, sources, asOf, followUps, choices }
 *       card: { header, sections: [{ title, rows: [{ label, sub, value, bar }], text }], cannot: [{ what, why }], docs: [{ name, uploadedAt }] }
 *   listening: null | { transcript }  — 듣기 창(§2-2)
 *   typeOpen · draft — 글자 입력 칸
 *   offline — 연결 없음(§3)
 */
export const HEY_PV_CHAT_DEFAULT_LABELS = {
  back: 'Hey, PV',
  backAria: '첫 화면으로',
  thinking: '알아보는 중입니다',
  slow: '조금만 기다려 주십시오',
  failed: '지금 답을 가져오지 못했습니다',
  retryAsk: '다시 묻기',
  offline: '인터넷에 연결되어 있지 않습니다',
  cannotTitle: '아직 답하지 못하는 것',
  asOf: '기준',
  listening: '듣고 있습니다',
  stopListening: '그만 듣기',
  typeAria: '글자로 묻기',
  typePlaceholder: '글자로 물어보기',
  ask: '묻기',
  speak: '말하기',
  mode: '짧게 말하기',
  docUploaded: '올림',
};

/** 아래 줄 세 버튼은 같은 높이(한 줄 버튼은 높이를 맞춘다 · button.css) — 가운데 마이크 기준 40. */
const FOOT_BTN = { minHeight: 40, boxSizing: 'border-box' };

const SUB = {
  margin: 0,
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 1.5,
  color: 'var(--text-secondary)',
  wordBreak: 'keep-all',
};

function BackIcon() {
  return (
    <svg width="10" height="18" viewBox="0 0 12 20" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.5 2 2 10l7.5 8" />
    </svg>
  );
}

function MicIcon({ size = 24 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <rect x="10.5" y="3" width="9" height="15" rx="4.5" />
      <path d="M5.5 14.5a9.5 9.5 0 0 0 19 0M15 24v4" />
    </svg>
  );
}

function KeyboardIcon() {
  return (
    <svg width="22" height="17" viewBox="0 0 26 20" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
      <rect x="1" y="1" width="24" height="18" rx="4" />
      <path d="M6 6.5h.1M11 6.5h.1M16 6.5h.1M20.5 6.5h.1M6 10.5h.1M11 10.5h.1M16 10.5h.1M20.5 10.5h.1M9 14.5h8" />
    </svg>
  );
}

/** 소리 파형 — 움직임을 줄이는 설정이면 멈춘 막대(시연판 .wave 자리). */
function Wave() {
  const bars = [10, 22, 34, 18, 40, 26, 14, 30, 20, 36, 16, 24];
  return (
    <div aria-hidden="true" data-testid="heypv-wave" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--spacing-xs)', height: 64 }}>
      {bars.map((h, i) => (
        <i
          key={i}
          className="heypv-wave-bar"
          style={{ width: 4, height: h, borderRadius: 2, background: 'var(--text-primary)', opacity: 0.7, animation: `heypv-wave 1s ease-in-out ${i * 0.08}s infinite alternate` }}
        />
      ))}
      <style>{'@keyframes heypv-wave{from{transform:scaleY(.4)}to{transform:scaleY(1)}}@media (prefers-reduced-motion:reduce){.heypv-wave-bar{animation:none!important}}'}</style>
    </div>
  );
}

function Dots() {
  return (
    <span aria-hidden="true" style={{ display: 'inline-flex', gap: 'var(--spacing-xxs)', marginLeft: 'var(--spacing-sm)', verticalAlign: 'middle' }}>
      {[0, 1, 2].map((i) => (
        <i key={i} style={{ width: 5, height: 5, borderRadius: 3, background: 'var(--text-secondary)', animation: `heypv-dot 1.2s ${i * 0.2}s infinite` }} />
      ))}
      <style>{'@keyframes heypv-dot{0%,80%,100%{opacity:.25}40%{opacity:1}}'}</style>
    </span>
  );
}

function Row({ row }) {
  return (
    <div style={{ padding: 'var(--spacing-xs) 0' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--spacing-lg)', fontSize: 'var(--font-size-text-md)' }}>
        <span style={{ minWidth: 0, wordBreak: 'keep-all' }}>
          {row.label}
          {row.sub && <small style={{ ...SUB, display: 'block' }}>{row.sub}</small>}
        </span>
        {row.value != null && (
          <span style={{ flex: 'none', fontWeight: 600, fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}>{row.value}</span>
        )}
      </div>
      {typeof row.bar === 'number' && (
        <div style={{ marginTop: 'var(--spacing-xs)', height: 4, borderRadius: 2, background: 'var(--border-secondary)', overflow: 'hidden' }}>
          <i style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(100, row.bar))}%`, background: 'var(--text-primary)' }} />
        </div>
      )}
    </div>
  );
}

function Card({ card, labels }) {
  const sections = card.sections || [];
  const cannot = card.cannot || [];
  const docs = card.docs || [];
  const sec = { padding: 'var(--spacing-lg) var(--spacing-xl)', borderTop: '1px solid var(--border-secondary)' };
  return (
    <div data-testid="heypv-card" style={{ border: '1px solid var(--border-secondary)', borderRadius: 16, background: 'var(--bg-secondary)', overflow: 'hidden' }}>
      {card.header && (
        <p data-testid="heypv-card-header" style={{ ...SUB, padding: 'var(--spacing-md) var(--spacing-xl) 0' }}>{card.header}</p>
      )}
      {sections.map((s, i) => (
        <section key={i} data-divider={s.divider ? 'true' : undefined} style={{ ...sec, ...(i === 0 ? { borderTop: 'none' } : null), ...(s.divider ? { borderTop: '2px solid var(--border-primary)' } : null) }}>
          {s.title && <h3 style={{ margin: '0 0 var(--spacing-xs)', fontSize: 'var(--font-size-text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>{s.title}</h3>}
          {s.text && <p style={{ margin: 0, fontSize: 'var(--font-size-text-md)', lineHeight: 1.55, wordBreak: 'keep-all', whiteSpace: 'pre-line' }}>{s.text}</p>}
          {(s.rows || []).map((r, j) => <Row key={j} row={r} />)}
        </section>
      ))}
      {docs.length > 0 && (
        <section data-testid="heypv-card-docs" style={sec}>
          {docs.map((d, i) => (
            <p key={i} style={SUB}>{`${d.name} · ${d.uploadedAt} ${labels.docUploaded}`}</p>
          ))}
        </section>
      )}
      {cannot.length > 0 && (
        <section data-testid="heypv-cannot" style={sec}>
          <h3 style={{ margin: '0 0 var(--spacing-xs)', fontSize: 'var(--font-size-text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>{labels.cannotTitle}</h3>
          {cannot.map((c, i) => (
            <p key={i} style={{ ...SUB, padding: 'var(--spacing-xxs) 0' }}>{`${c.what} — ${c.why}`}</p>
          ))}
        </section>
      )}
    </div>
  );
}

function Turn({ turn, labels, onFollowUp, onPick, onRetry }) {
  const shown = turn.reveal == null ? turn.question : turn.question.slice(0, turn.reveal);
  const a = turn.answer;
  return (
    <article data-testid="heypv-turn" style={{ padding: 'var(--spacing-md) 0 var(--spacing-xl)', borderTop: '1px solid var(--border-secondary)' }}>
      <p
        data-testid="heypv-me"
        style={{ margin: '0 0 var(--spacing-md) auto', width: 'fit-content', maxWidth: '88%', padding: 'var(--spacing-sm) var(--spacing-lg)', borderRadius: '16px 16px 4px 16px', border: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)', fontSize: 'var(--font-size-text-md)', wordBreak: 'keep-all' }}
      >
        {shown}
      </p>
      {turn.status === 'pending' || turn.status === 'slow' ? (
        <p role="status" data-testid="heypv-thinking" style={{ ...SUB, fontSize: 'var(--font-size-text-md)' }}>
          {turn.status === 'slow' ? labels.slow : labels.thinking}
          <Dots />
        </p>
      ) : turn.status === 'failed' ? (
        <div data-testid="heypv-failed-answer">
          <p style={{ margin: '0 0 var(--spacing-md)', fontSize: 'var(--font-size-text-lg)', fontWeight: 700 }}>{labels.failed}</p>
          <Button variant="secondary" onClick={() => onRetry(turn.id)}>{labels.retryAsk}</Button>
        </div>
      ) : a ? (
        <>
          <p data-testid="heypv-lead" style={{ margin: '0 0 var(--spacing-lg)', fontSize: 'var(--font-size-text-lg)', lineHeight: 1.46, fontWeight: 700, letterSpacing: '-0.02em', wordBreak: 'keep-all' }}>
            {a.lead}
          </p>
          {a.choices && a.choices.length > 0 && (
            <div data-testid="heypv-choices" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-sm)', marginBottom: 'var(--spacing-lg)' }}>
              {a.choices.map((c) => (
                <Button key={c.id} variant="secondary" onClick={() => onPick(turn.id, c)}>{c.label}</Button>
              ))}
            </div>
          )}
          {a.card && <Card card={a.card} labels={labels} />}
          {a.sources && a.sources.length > 0 && (
            <div data-testid="heypv-sources" style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 'var(--spacing-xs)', marginTop: 'var(--spacing-md)', fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)' }}>
              {a.sources.map((s) => (
                <span key={s} data-testid="heypv-source" style={{ padding: '0 var(--spacing-md)', borderRadius: 6, border: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)', lineHeight: '21px' }}>{s}</span>
              ))}
              {a.asOf && <span>{`${a.asOf} ${labels.asOf}`}</span>}
            </div>
          )}
          {a.followUps && a.followUps.length > 0 && (
            <div data-testid="heypv-followups" style={{ display: 'flex', flexWrap: 'wrap', gap: 'var(--spacing-sm)', marginTop: 'var(--spacing-lg)' }}>
              {a.followUps.map((q) => (
                <Button key={q} variant="ghost" onClick={() => onFollowUp(q)}>{q}</Button>
              ))}
            </div>
          )}
        </>
      ) : null}
    </article>
  );
}

export default function HeyPvChat({
  labels: labelsIn = {},
  turns = [],
  listening = null,
  typeOpen = false,
  draft = '',
  offline = false,
  notice = null,
  noticeActions = [],
  maxLength = 300,
  modeLabel,
  onBack = () => {},
  onSpeak = () => {},
  onStopListening = () => {},
  onOpenType = () => {},
  onCloseType = () => {},
  onDraftChange = () => {},
  onSubmit = () => {},
  onFollowUp = () => {},
  onPick = () => {},
  onRetry = () => {},
  onMode = () => {},
}) {
  const labels = { ...HEY_PV_CHAT_DEFAULT_LABELS, ...labelsIn };
  const bodyRef = useRef(null);
  const formRef = useRef(null);
  const last = turns[turns.length - 1];
  useEffect(() => {
    const el = bodyRef.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight });
  }, [turns.length, last && last.status, last && last.reveal]);

  // 입력 칸 밖을 누르면 닫는다(TC-CEO-015 단계 2).
  useEffect(() => {
    if (!typeOpen) return undefined;
    const close = (e) => {
      // 버튼을 누를 땐 칸을 닫지 않는다 — 칸이 닫히며 화면이 밀려 그 버튼 누름이 빗나가지 않게.
      if (e.target instanceof Element && e.target.closest('button')) return;
      if (formRef.current && !formRef.current.contains(e.target)) onCloseType();
    };
    document.addEventListener('pointerdown', close);
    return () => document.removeEventListener('pointerdown', close);
  }, [typeOpen, onCloseType]);

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', padding: 'var(--spacing-md) var(--spacing-md) 0', minHeight: 56 }}>
        <Button variant="ghost" aria-label={labels.backAria} onClick={onBack}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-sm)', fontWeight: 700 }}>
            <BackIcon />
            {labels.back}
          </span>
        </Button>
      </header>
      {offline && (
        <p role="alert" data-testid="heypv-offline" style={{ ...SUB, padding: 'var(--spacing-sm) var(--spacing-xl)', textAlign: 'center', borderBottom: '1px solid var(--border-secondary)' }}>
          {labels.offline}
        </p>
      )}
      {notice && (
        <div data-testid="heypv-notice" style={{ padding: 'var(--spacing-sm) var(--spacing-xl)', textAlign: 'center' }}>
          <p role="status" style={{ ...SUB, color: 'var(--text-primary)' }}>{notice}</p>
          {noticeActions.length > 0 && (
            <div style={{ display: 'flex', justifyContent: 'center', gap: 'var(--spacing-sm)', marginTop: 'var(--spacing-sm)' }}>
              {noticeActions.map((a) => (
                <Button key={a.label} variant="secondary" size="sm" onClick={a.onClick}>{a.label}</Button>
              ))}
            </div>
          )}
        </div>
      )}
      <main ref={bodyRef} data-testid="heypv-chat-body" style={{ flex: 1, overflowY: 'auto', padding: '0 var(--spacing-xl)' }}>
        {turns.map((turn) => (
          <Turn key={turn.id} turn={turn} labels={labels} onFollowUp={onFollowUp} onPick={onPick} onRetry={onRetry} />
        ))}
      </main>
      <footer style={{ padding: 'var(--spacing-md) var(--spacing-xl) var(--spacing-xl)', borderTop: '1px solid var(--border-secondary)' }}>
        {typeOpen && (
          <form
            ref={formRef}
            data-testid="heypv-type"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) onSubmit(draft.trim());
            }}
            style={{ display: 'flex', gap: 'var(--spacing-sm)', marginBottom: 'var(--spacing-md)' }}
          >
            <input
              aria-label={labels.typeAria}
              placeholder={labels.typePlaceholder}
              value={draft}
              autoFocus
              autoComplete="off"
              maxLength={maxLength}
              onChange={(e) => onDraftChange(e.target.value)}
              style={{ flex: 1, minWidth: 0, padding: 'var(--spacing-md) var(--spacing-lg)', borderRadius: 12, border: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: 'var(--font-size-text-md)' }}
            />
            <Button variant="primary" type="submit" disabled={!draft.trim()}>{labels.ask}</Button>
          </form>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>
          <span style={{ justifySelf: 'start' }}>
            <Button variant="ghost" aria-label={labels.typeAria} onClick={onOpenType} style={FOOT_BTN}>
              <KeyboardIcon />
            </Button>
          </span>
          <Button variant="primary" aria-label={labels.speak} onClick={onSpeak} style={FOOT_BTN}>
            <MicIcon />
          </Button>
          <span style={{ justifySelf: 'end' }}>
            <Button variant="ghost" onClick={onMode} style={FOOT_BTN}>{modeLabel || labels.mode}</Button>
          </span>
        </div>
      </footer>
      {listening && (
        <div data-testid="heypv-listening" role="dialog" aria-label={labels.listening} style={{ position: 'absolute', inset: 0, zIndex: 8, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', background: 'var(--bg-overlay)' }}>
          <div style={{ padding: 'var(--spacing-2xl) var(--spacing-2xl) var(--spacing-3xl)', borderRadius: '22px 22px 0 0', borderTop: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)' }}>
            <Wave />
            <p data-testid="heypv-listening-text" style={{ margin: '0 0 var(--spacing-md)', minHeight: 29, textAlign: 'center', fontSize: 'var(--font-size-text-lg)', fontWeight: 600 }}>
              {listening.transcript || labels.listening}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Button variant="ghost" onClick={onStopListening}>{labels.stopListening}</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
