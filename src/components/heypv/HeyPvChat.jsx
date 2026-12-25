import { useEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import { HeyPvBackGlyph, KeyboardGlyph, MicGlyph } from '../shared/lineIcons.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';

/**
 * Hey, PV 대화 화면(pivit-work PW-3428 · 기획 `V. CEO-비서/screen-ceo-assistant-chat.policy.md` §2 · §3).
 *
 * 디자이너 원본이 아직 없어 기획 시연판의 대화 배치(.turn · .me · .ans · .cardb · .sec · .row · .meta · .src · .dock · .sheet)를
 * 따랐고, 색은 어두운 테마 토큰만 쓴다(앱이 문서에 `data-theme="dark"` 를 건 동안). design-review 대상.
 *
 * 앱이 넘기는 것:
 *   turns — [{ id, question, reveal(한 글자씩 나타나는 중인 글자 수 · null 이면 다 보임), status, answer }]
 *     status: 'pending'(알아보는 중) · 'slow'(3초 넘음) · 'failed'(가져오지 못함) · 'done'
 *     notice — 'failed' 인데 다시 물어도 같은 까닭(AI 실행 횟수를 다 씀)이면 앱이 주는 안내. 실패 글과 [다시 묻기] 대신 선다
 *     answer: { lead, card, sources, asOf, followUps, choices }
 *       card: { header, sections: [{ title, rows: [{ label, sub, value, bar }], text }], cannot: [{ what, why }], docs: [{ name, uploadedAt }] }
 *     answer.secure: { mark } — 얼굴 확인 뒤 보인 연봉 · 평가(§4-2) — 카드 위에 «{대표 이름} · {날짜 시각}»을 옅게 깐다(spec CA40)
 *     turn.hidden — 10초가 지나 secret 값을 «가려짐»으로 · [다시 보기]는 onReveal(turn.id)
 *     PALBIT 웹 화면으로 넘어가는 [{화면}에서 보기]는 카드에 두지 않는다(spec CA41 ② · PW-4021)
 *   listening: null | { transcript }  — 듣기 창(§2-2)
 *   getListeningLevel — 듣는 동안 마이크 소리 크기(0~1)를 돌려주는 함수. 주면 파형이 그 크기를 따라 움직인다(없으면 늘 같은 움직임)
 *   speaking · onStopSpeaking — 답을 소리로 읽는 동안 아래 줄 위에 [그만 읽기]
 *   verify: null | { state: 'ask' | 'checking' | 'no_passkey' } — 얼굴 확인 창(§2-3 · E21)
 *     onVerify · onVerifyCancel · onRegisterPasskey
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
  stopSpeaking: '그만 읽기',
  typeAria: '글자로 묻기',
  typePlaceholder: '글자로 물어보기',
  ask: '묻기',
  speak: '말하기',
  mode: '짧게 말하기',
  docUploaded: '올림',
  masked: '가려짐',
  reveal: '다시 보기',
  verifyTitle: '본인 확인',
  verifyBody: '민감한 정보라 얼굴이나 지문을 확인합니다',
  verifyGo: '얼굴 확인',
  verifyChecking: '확인하는 중',
  verifyCancel: '취소',
  noPasskey: '이 기기에 패스키를 등록하면 볼 수 있습니다',
  registerPasskey: '등록하러 가기',
};

/** 아래 줄 세 버튼은 같은 높이(한 줄 버튼은 높이를 맞춘다 · button.css) — 가운데 마이크 기준 40. */
const FOOT_BTN = { minHeight: 40, boxSizing: 'border-box' };

/** 아래 판 뒤 막 — 대화가 비쳐 보이는 반투명(디자이너 mobile-layout.css 42행 · profile-card.css 122행과 같은 값) */
const SCRIM = 'color-mix(in srgb, var(--bg-overlay) 50%, transparent)';

const SUB = {
  margin: 0,
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 1.5,
  color: 'var(--text-secondary)',
  wordBreak: 'keep-all',
};

const WAVE_BARS = [10, 22, 34, 18, 40, 26, 14, 30, 20, 36, 16, 24];

/** 마이크 소리 크기(0~1)에 맞춘 막대 하나의 세로 배율 — 조용하면 납작(0.15), 크게 말하면 원래 높이까지. 막대마다 조금씩 엇갈리게 흔든다. */
export function waveScale(level, i, t) {
  const lv = Math.max(0, Math.min(1, Number(level) || 0));
  const wobble = 0.75 + 0.25 * Math.sin(t / 90 + i * 1.7);
  return 0.15 + 0.85 * lv * wobble;
}

/** 소리 파형 — getLevel 을 주면 마이크 소리 크기를 따라, 없으면 늘 같은 움직임. 움직임을 줄이는 설정이면 늘 같은 움직임만 멈춘다(시연판 .wave 자리). */
function Wave({ getLevel }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!getLevel || typeof requestAnimationFrame !== 'function') return undefined;
    let raf = 0;
    const tick = (t) => {
      const bars = ref.current ? ref.current.querySelectorAll('i') : [];
      const level = getLevel();
      bars.forEach((b, i) => {
        b.style.transform = `scaleY(${waveScale(level, i, t).toFixed(3)})`;
      });
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [getLevel]);
  return (
    <div ref={ref} aria-hidden="true" data-testid="heypv-wave" data-live={getLevel ? 'level' : undefined} style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--spacing-xs)', height: 64 }}>
      {WAVE_BARS.map((h, i) => (
        <i
          key={i}
          style={
            getLevel
              ? { width: 4, height: h, borderRadius: 2, background: 'var(--text-primary)', opacity: 0.7, transform: 'scaleY(0.15)', transition: 'transform 80ms linear' }
              : { width: 4, height: h, borderRadius: 2, background: 'var(--text-primary)', opacity: 0.7, animation: `heypv-wave 1s ease-in-out ${i * 0.08}s infinite alternate` }
          }
        />
      ))}
      <style>{'@keyframes heypv-wave{from{transform:scaleY(.4)}to{transform:scaleY(1)}}@media (prefers-reduced-motion:reduce){[data-testid="heypv-wave"]>i{animation:none!important}}'}</style>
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

/** 얼굴 그림 — 시연판 .face(테두리 상자 76 · 모서리 22) · 확인하는 중엔 숨 쉬듯(움직임을 줄이는 설정이면 멈춤) */
function FaceIcon({ running }) {
  return (
    <div aria-hidden="true" data-heypv-face="" style={{ width: 76, height: 76, margin: 'var(--spacing-sm) auto var(--spacing-lg)', border: '2px solid var(--text-primary)', borderRadius: 22, display: 'grid', placeItems: 'center', color: 'var(--text-primary)', animation: running ? 'heypv-face 1s ease-in-out infinite' : 'none' }}>
      <svg width="38" height="38" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M13 14v3M25 14v3M19 15v7h-2M12.5 26.5c3.5 3.5 9.5 3.5 13 0" />
      </svg>
      <style>{'@keyframes heypv-face{0%,100%{opacity:1}50%{opacity:.45}}@media (prefers-reduced-motion:reduce){[data-heypv-face]{animation:none!important}}'}</style>
    </div>
  );
}

function Row({ row, hidden, labels, onPress }) {
  const masked = hidden && row.secret;
  const Line = onPress ? 'button' : 'div';
  const pressable = onPress ? { type: 'button', onClick: onPress, 'data-testid': 'heypv-row-press' } : {};
  const buttonReset = onPress ? { width: '100%', padding: 0, border: 0, background: 'none', color: 'inherit', font: 'inherit', textAlign: 'left', cursor: 'pointer' } : null;
  return (
    <div style={{ padding: 'var(--spacing-xs) 0' }}>
      <Line {...pressable} style={{ ...buttonReset, display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 'var(--spacing-lg)', fontSize: 'var(--font-size-text-md)' }}>
        {/* 이름 칸은 남는 폭을 다 쓰되 30% 아래로 눌리지 않고, 값 칸은 60% 를 넘으면 줄을 바꾼다 — 긴 값이 오면
            이름이 한 글자 폭으로 눌려 «송근/호»처럼 꺾였다(2026-12-19 · 아이폰). 짧은 값은 예전과 같은 모양. */}
        <span style={{ flex: '1 1 0%', minWidth: '30%', wordBreak: 'keep-all' }}>
          {row.label}
          {row.sub && <small style={{ ...SUB, display: 'block' }}>{row.sub}</small>}
        </span>
        {row.value != null && (
          <span data-secret={row.secret ? (masked ? 'hidden' : 'shown') : undefined} style={{ flex: '0 1 auto', maxWidth: '60%', minWidth: 0, fontWeight: 600, fontVariantNumeric: 'tabular-nums', textAlign: 'right', ...(masked ? { color: 'var(--text-secondary)', fontWeight: 400 } : null) }}>
            {masked ? labels.masked : row.value}
            {onPress && <span aria-hidden="true" style={{ marginLeft: 'var(--spacing-xs)', color: 'var(--text-secondary)' }}>›</span>}
          </span>
        )}
      </Line>
      {typeof row.bar === 'number' && (
        <div style={{ marginTop: 'var(--spacing-xs)', height: 4, borderRadius: 2, background: 'var(--border-secondary)', overflow: 'hidden' }}>
          <i style={{ display: 'block', height: '100%', width: `${Math.max(0, Math.min(100, row.bar))}%`, background: 'var(--text-primary)' }} />
        </div>
      )}
    </div>
  );
}

/** 카드 위 «{대표 이름} · {날짜 시각}» — 캡처되면 함께 찍힌다 · 값을 가리지 않게 옅게 · 누를 수 없다(spec CA40) */
function SecureMark({ mark }) {
  return (
    <div data-testid="heypv-secure-mark" aria-hidden="true" style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden', display: 'grid', alignContent: 'space-evenly', justifyItems: 'center', color: 'var(--text-tertiary)', opacity: 0.35, fontSize: 'var(--font-size-text-sm)', fontWeight: 600, whiteSpace: 'nowrap', userSelect: 'none' }}>
      {[0, 1, 2].map((i) => (
        <span key={i} style={{ transform: 'rotate(-12deg)' }}>{mark}</span>
      ))}
    </div>
  );
}

function Card({ card, labels, secure = null, hidden = false, onReveal = () => {}, onRowPress = () => {} }) {
  const sections = card.sections || [];
  const hasSecret = sections.some((s) => s.secret || (s.rows || []).some((r) => r.secret));
  const cannot = card.cannot || [];
  const docs = card.docs || [];
  const sec = { padding: 'var(--spacing-lg) var(--spacing-xl)', borderTop: '1px solid var(--border-secondary)' };
  return (
    <div data-testid="heypv-card" style={{ position: 'relative', border: '1px solid var(--border-secondary)', borderRadius: 16, background: 'var(--bg-secondary)', overflow: 'hidden' }}>
      {card.header && (
        <p data-testid="heypv-card-header" style={{ ...SUB, padding: 'var(--spacing-md) var(--spacing-xl) 0' }}>{card.header}</p>
      )}
      {sections.map((s, i) => (
        <section key={i} data-divider={s.divider ? 'true' : undefined} style={{ ...sec, ...(i === 0 ? { borderTop: 'none' } : null), ...(s.divider ? { borderTop: '2px solid var(--border-primary)' } : null) }}>
          {s.title && <h3 style={{ margin: '0 0 var(--spacing-xs)', fontSize: 'var(--font-size-text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>{s.title}</h3>}
          {s.text && (
            <p data-secret={s.secret ? (hidden ? 'hidden' : 'shown') : undefined} style={{ margin: 0, fontSize: 'var(--font-size-text-md)', lineHeight: 1.55, wordBreak: 'keep-all', whiteSpace: 'pre-line', ...(hidden && s.secret ? { color: 'var(--text-secondary)' } : null) }}>
              {hidden && s.secret ? labels.masked : s.text}
            </p>
          )}
          {(s.rows || []).map((r, j) => <Row key={j} row={r} hidden={hidden} labels={labels} onPress={r.reveal ? () => onRowPress(r) : undefined} />)}
        </section>
      ))}
      {docs.length > 0 && (
        <section data-testid="heypv-card-docs" style={sec}>
          {docs.map((d, i) => (
            <p key={i} style={SUB}>{`${d.name} · ${d.uploadedAt} ${labels.docUploaded}`}</p>
          ))}
        </section>
      )}
      {hidden && hasSecret && (
        <section style={{ ...sec, paddingTop: 'var(--spacing-xs)', borderTop: 'none' }}>
          <Button variant="ghost" size="sm" onClick={onReveal}>{labels.reveal}</Button>
        </section>
      )}
      {secure && !hidden && <SecureMark mark={secure.mark} />}
      {cannot.length > 0 && (
        <section data-testid="heypv-cannot" style={sec}>
          <h3 style={{ margin: '0 0 var(--spacing-xs)', fontSize: 'var(--font-size-text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>{labels.cannotTitle}</h3>
          {cannot.map((c, i) => (
            <p key={i} style={{ ...SUB, padding: 'var(--spacing-xxs) 0' }}>{`${c.what}: ${c.why}`}</p>
          ))}
        </section>
      )}
    </div>
  );
}

function Turn({ turn, labels, onFollowUp, onPick, onRetry, onReveal, onRowPress }) {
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
      ) : turn.status === 'failed' && turn.notice ? (
        turn.notice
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
          {a.card && <Card card={a.card} labels={labels} secure={a.secure || null} hidden={!!turn.hidden} onReveal={() => onReveal(turn.id)} onRowPress={(row) => onRowPress(turn.id, row)} />}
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
  getListeningLevel,
  speaking = false,
  verify = null,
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
  onStopSpeaking = () => {},
  onOpenType = () => {},
  onCloseType = () => {},
  onDraftChange = () => {},
  onSubmit = () => {},
  onFollowUp = () => {},
  onPick = () => {},
  onRetry = () => {},
  onMode = () => {},
  onReveal = () => {},
  onRowPress = () => {},
  onVerify = () => {},
  onVerifyCancel = () => {},
  onRegisterPasskey = () => {},
}) {
  const labels = { ...HEY_PV_CHAT_DEFAULT_LABELS, ...labelsIn };
  const bodyRef = useRef(null);
  const formRef = useRef(null);
  const [typeFocused, setTypeFocused] = useState(false);
  const last = turns[turns.length - 1];
  useEffect(() => {
    const el = bodyRef.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight });
  }, [turns.length, last && last.status, last && last.reveal]);

  // 입력 칸 밖을 누르면 닫는다(TC-CEO-015 단계 2) — 공용 바깥 누르기 훅.
  // 버튼을 누를 땐 칸을 닫지 않는다 — 칸이 닫히며 화면이 밀려 그 버튼 누름이 빗나가지 않게.
  useDismissLayer(onCloseType, formRef, 'button', typeOpen);

  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', padding: 'var(--spacing-md) var(--spacing-md) 0', minHeight: 56 }}>
        <Button variant="ghost" aria-label={labels.backAria} onClick={onBack}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-sm)', fontWeight: 700 }}>
            <HeyPvBackGlyph width={10} height={18} />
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
          <Turn key={turn.id} turn={turn} labels={labels} onFollowUp={onFollowUp} onPick={onPick} onRetry={onRetry} onReveal={onReveal} onRowPress={onRowPress} />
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
              onFocus={() => setTypeFocused(true)}
              onBlur={() => setTypeFocused(false)}
              // 초점 모양 = 공용 입력칸(form-field.css `.dp-input:focus`)과 같은 값 — 브라우저 기본 파란 테두리 대신(PW-3428 6회차)
              style={{ flex: 1, minWidth: 0, padding: 'var(--spacing-md) var(--spacing-lg)', borderRadius: 12, borderWidth: 1, borderStyle: 'solid', borderColor: typeFocused ? 'var(--colors-foreground-fgBrandPrimary, #2dbd82)' : 'var(--border-secondary)', boxShadow: typeFocused ? 'inset 0 0 0 1px var(--colors-foreground-fgBrandPrimary, #2dbd82)' : 'none', background: 'var(--bg-secondary)', color: 'var(--text-primary)', fontSize: 'var(--font-size-text-md)', outline: 'none', transition: 'border-color 0.2s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.2s cubic-bezier(0.16, 1, 0.3, 1)' }}
            />
            <Button variant="primary" type="submit" disabled={!draft.trim()}>{labels.ask}</Button>
          </form>
        )}
        {speaking && !listening && (
          <div data-testid="heypv-speaking" style={{ display: 'flex', justifyContent: 'center', marginBottom: 'var(--spacing-md)' }}>
            <Button variant="ghost" onClick={onStopSpeaking}>{labels.stopSpeaking}</Button>
          </div>
        )}
        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', alignItems: 'center' }}>
          <span style={{ justifySelf: 'start' }}>
            <Button variant="ghost" aria-label={labels.typeAria} onClick={onOpenType} style={FOOT_BTN}>
              <KeyboardGlyph width={22} height={17} strokeWidth={1.8} />
            </Button>
          </span>
          <Button variant="primary" aria-label={labels.speak} onClick={onSpeak} style={FOOT_BTN}>
            <MicGlyph size={24} strokeWidth={2.2} />
          </Button>
          <span style={{ justifySelf: 'end' }}>
            <Button variant="ghost" onClick={onMode} style={FOOT_BTN}>{modeLabel || labels.mode}</Button>
          </span>
        </div>
      </footer>
      {listening && (
        <div data-testid="heypv-listening" role="dialog" aria-label={labels.listening} style={{ position: 'absolute', inset: 0, zIndex: 8, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', background: SCRIM }}>
          <div style={{ padding: 'var(--spacing-2xl) var(--spacing-2xl) var(--spacing-3xl)', borderRadius: '22px 22px 0 0', borderTop: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)' }}>
            <Wave getLevel={getListeningLevel} />
            <p data-testid="heypv-listening-text" style={{ margin: '0 0 var(--spacing-md)', minHeight: 29, textAlign: 'center', fontSize: 'var(--font-size-text-lg)', fontWeight: 600 }}>
              {listening.transcript || labels.listening}
            </p>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <Button variant="ghost" onClick={onStopListening}>{labels.stopListening}</Button>
            </div>
          </div>
        </div>
      )}
      {verify && (
        <div data-testid="heypv-verify" role="dialog" aria-modal="true" aria-label={labels.verifyTitle} style={{ position: 'absolute', inset: 0, zIndex: 8, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end', background: SCRIM }}>
          <div style={{ padding: 'var(--spacing-2xl) var(--spacing-2xl) var(--spacing-3xl)', borderRadius: '22px 22px 0 0', borderTop: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)', textAlign: 'center' }}>
            <h2 style={{ margin: '0 0 var(--spacing-xs)', fontSize: 'var(--font-size-text-lg)', fontWeight: 700 }}>{labels.verifyTitle}</h2>
            <p data-testid="heypv-verify-text" style={{ ...SUB, fontSize: 'var(--font-size-text-md)' }}>
              {verify.state === 'no_passkey' ? labels.noPasskey : labels.verifyBody}
            </p>
            <FaceIcon running={verify.state === 'checking'} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)' }}>
              {verify.state === 'no_passkey' ? (
                <Button variant="primary" onClick={onRegisterPasskey} style={{ width: '100%' }}>{labels.registerPasskey}</Button>
              ) : (
                <Button variant="primary" onClick={onVerify} disabled={verify.state === 'checking'} aria-busy={verify.state === 'checking' || undefined} style={{ width: '100%' }}>
                  {verify.state === 'checking' ? labels.verifyChecking : labels.verifyGo}
                </Button>
              )}
              <Button variant="ghost" onClick={onVerifyCancel} disabled={verify.state === 'checking'}>{labels.verifyCancel}</Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
