import { useEffect, useRef } from 'react';
import Button from '../shared/Button.jsx';
import { HeyPvBackGlyph, KeyboardGlyph, MicGlyph } from '../shared/lineIcons.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import GearIcon from './GearIcon.jsx';
import { HeyPvTextSizeButton } from './HeyPvTextSize.jsx';
import useKeepReadingSpot from './useKeepReadingSpot.js';

/**
 * Hey, PV 대화 화면(pivit-work PW-3428 · 기획 `V. CEO-비서/screen-ceo-assistant-chat.policy.md` §2 · §3).
 *
 * 디자이너 원본이 아직 없어 기획 시연판의 대화 배치(.turn · .me · .ans · .cardb · .sec · .row · .meta · .src · .dock · .sheet)를
 * 따랐고, 모양은 `heypv.css` 에 있다(밝은 테마 토큰 · PW-4253). design-review 대상.
 *
 * 앱이 넘기는 것:
 *   turns — [{ id, question, reveal(한 글자씩 나타나는 중인 글자 수 · null 이면 다 보임), status, answer }]
 *     status: 'pending'(알아보는 중) · 'slow'(3초 넘음) · 'failed'(가져오지 못함) · 'done'
 *     notice — 'failed' 인데 다시 물어도 같은 까닭(AI 실행 횟수를 다 씀)이면 앱이 주는 안내. 실패 글과 [다시 묻기] 대신 선다
 *     answer: { lead, card, sources, asOf, followUps, choices }
 *       card: { header, sections: [{ title, rows: [{ label, sub, value, bar }], text }], cannot: [{ what, why }], docs: [{ name, uploadedAt }] }
 *     answer.undo: { label, done, doneLabel } — 말로 바꾼 설정의 카드 아래 [되돌리기] · 누르면 onUndo(turn.id), 되돌린 뒤엔 doneLabel 만(settings.policy §4)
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
  /** `{at}` 이 들어 있으면 그 자리에 시각을 넣는다 — 영어 «As of {at}»(pivit-work PW-3930). 없으면 시각 뒤에 붙인다. */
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
    <div ref={ref} aria-hidden="true" data-testid="heypv-wave" data-live={getLevel ? 'level' : undefined} className="hpv-wave">
      {WAVE_BARS.map((h, i) => (
        <i key={i} style={{ height: h, animationDelay: `${i * 0.08}s` }} />
      ))}
    </div>
  );
}

function Dots() {
  return <span aria-hidden="true" className="hpv-thinkdots"><i /><i /><i /></span>;
}

/** 얼굴 그림 — 시연판 .face(테두리 상자 76 · 모서리 22) · 확인하는 중엔 숨 쉬듯(움직임을 줄이는 설정이면 멈춤) */
function FaceIcon({ running }) {
  return (
    <div aria-hidden="true" data-heypv-face="" className={`hpv-face${running ? ' is-running' : ''}`}>
      <svg width="38" height="38" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round">
        <path d="M13 14v3M25 14v3M19 15v7h-2M12.5 26.5c3.5 3.5 9.5 3.5 13 0" />
      </svg>
    </div>
  );
}

function Row({ row, hidden, labels, onPress }) {
  const masked = hidden && row.secret;
  const body = (
    <>
      <span className="hpv-row-name">
        {row.label}
        {row.sub && <small className="hpv-sub">{row.sub}</small>}
      </span>
      {row.value != null && (
        <span data-secret={row.secret ? (masked ? 'hidden' : 'shown') : undefined} className={`hpv-row-value${masked ? ' hpv-masked' : ''}`}>
          {masked ? labels.masked : row.value}
          {onPress && <i aria-hidden="true"> ›</i>}
        </span>
      )}
    </>
  );
  return (
    <div className="hpv-rowbox">
      {onPress ? (
        <button type="button" data-testid="heypv-row-press" onClick={onPress}><span className="hpv-row">{body}</span></button>
      ) : (
        <div className="hpv-row">{body}</div>
      )}
      {typeof row.bar === 'number' && (
        <div className="hpv-track">
          <i style={{ width: `${Math.max(0, Math.min(100, row.bar))}%` }} />
        </div>
      )}
    </div>
  );
}

/** 카드 위 «{대표 이름} · {날짜 시각}» — 캡처되면 함께 찍힌다 · 값을 가리지 않게 옅게 · 누를 수 없다(spec CA40) */
function SecureMark({ mark }) {
  return (
    <div data-testid="heypv-secure-mark" aria-hidden="true" className="hpv-mark">
      {[0, 1, 2].map((i) => <span key={i}>{mark}</span>)}
    </div>
  );
}

function Card({ card, labels, secure = null, hidden = false, onReveal = () => {}, onRowPress = () => {} }) {
  const sections = card.sections || [];
  const hasSecret = sections.some((s) => s.secret || (s.rows || []).some((r) => r.secret));
  const cannot = card.cannot || [];
  const docs = card.docs || [];
  return (
    <div data-testid="heypv-card" className="hpv-card">
      {card.header && (
        <p data-testid="heypv-card-header" className="hpv-sub hpv-card-header">{card.header}</p>
      )}
      {sections.map((s, i) => (
        <section key={i} data-divider={s.divider ? 'true' : undefined} className={`hpv-sec${s.divider ? ' is-divided' : ''}`}>
          {s.title && <h3>{s.title}</h3>}
          {s.text && (
            <p data-secret={s.secret ? (hidden ? 'hidden' : 'shown') : undefined} className={`hpv-text${hidden && s.secret ? ' hpv-masked' : ''}`}>
              {hidden && s.secret ? labels.masked : s.text}
            </p>
          )}
          {(s.rows || []).map((r, j) => <Row key={j} row={r} hidden={hidden} labels={labels} onPress={r.reveal ? () => onRowPress(r) : undefined} />)}
        </section>
      ))}
      {docs.length > 0 && (
        <section data-testid="heypv-card-docs" className="hpv-sec">
          {docs.map((d, i) => (
            <p key={i} className="hpv-sub">{`${d.name} · ${d.uploadedAt} ${labels.docUploaded}`}</p>
          ))}
        </section>
      )}
      {hidden && hasSecret && (
        <section className="hpv-sec is-joined">
          <Button variant="ghost" size="sm" onClick={onReveal}>{labels.reveal}</Button>
        </section>
      )}
      {secure && !hidden && <SecureMark mark={secure.mark} />}
      {cannot.length > 0 && (
        <section data-testid="heypv-cannot" className="hpv-sec">
          <h3>{labels.cannotTitle}</h3>
          {cannot.map((c, i) => (
            <p key={i} className="hpv-sub">{`${c.what}: ${c.why}`}</p>
          ))}
        </section>
      )}
    </div>
  );
}

function Turn({ turn, labels, onFollowUp, onPick, onRetry, onReveal, onRowPress, onUndo }) {
  const shown = turn.reveal == null ? turn.question : turn.question.slice(0, turn.reveal);
  const a = turn.answer;
  return (
    <article data-testid="heypv-turn" className="hpv-turn">
      <p data-testid="heypv-me" className="hpv-me">{shown}</p>
      {turn.status === 'pending' || turn.status === 'slow' ? (
        <p role="status" data-testid="heypv-thinking" className="hpv-text hpv-thinking">
          {turn.status === 'slow' ? labels.slow : labels.thinking}
          <Dots />
        </p>
      ) : turn.status === 'failed' && turn.notice ? (
        turn.notice
      ) : turn.status === 'failed' ? (
        <div data-testid="heypv-failed-answer">
          <p className="hpv-lead">{labels.failed}</p>
          <Button variant="secondary" onClick={() => onRetry(turn.id)}>{labels.retryAsk}</Button>
        </div>
      ) : a ? (
        <>
          {a.lead && <p data-testid="heypv-lead" className="hpv-lead">{a.lead}</p>}
          {a.choices && a.choices.length > 0 && (
            <div data-testid="heypv-choices" className="hpv-buttons is-choices">
              {a.choices.map((c) => (
                <Button key={c.id} variant="secondary" onClick={() => onPick(turn.id, c)}>{c.label}</Button>
              ))}
            </div>
          )}
          {a.undo && (
            <div data-testid="heypv-undo-card" className="hpv-card hpv-sec">
              {a.undo.done ? <p className="hpv-text">{a.undo.doneLabel}</p> : (
                <>
                  <Row row={a.undo.row} labels={labels} />
                  <Button variant="ghost" className="hpv-undo" onClick={() => onUndo(turn.id)}>{a.undo.label}</Button>
                </>
              )}
            </div>
          )}
          {a.card && <Card card={a.card} labels={labels} secure={a.secure || null} hidden={!!turn.hidden} onReveal={() => onReveal(turn.id)} onRowPress={(row) => onRowPress(turn.id, row)} />}
          {a.sources && a.sources.length > 0 && (
            <div data-testid="heypv-sources" className="hpv-meta">
              {a.sources.map((s) => (
                <span key={s} data-testid="heypv-source" className="hpv-src">{s}</span>
              ))}
              {a.asOf && <span>{labels.asOf.includes('{at}') ? labels.asOf.replace('{at}', () => a.asOf) : `${a.asOf} ${labels.asOf}`}</span>}
            </div>
          )}
          {a.followUps && a.followUps.length > 0 && (
            <div data-testid="heypv-followups" className="hpv-buttons is-next">
              {a.followUps.map((q) => (
                <Button key={q} variant="secondary" onClick={() => onFollowUp(q)}>{q}</Button>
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
  onReveal = () => {},
  onRowPress = () => {},
  onVerify = () => {},
  onVerifyCancel = () => {},
  onRegisterPasskey = () => {},
  onUndo = () => {},
  covered = false,
  textSize = null,
  onOpenSettings = null,
  settingsLabel,
}) {
  const labels = { ...HEY_PV_CHAT_DEFAULT_LABELS, ...labelsIn };
  const bodyRef = useRef(null);
  const formRef = useRef(null);
  const rememberSpot = useKeepReadingSpot(bodyRef);
  const last = turns[turns.length - 1];
  useEffect(() => {
    const el = bodyRef.current;
    if (el && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollHeight });
    rememberSpot();
  }, [turns.length, last && last.status, last && last.reveal, rememberSpot]);
  // 맨 아래가 아닌 질문의 답이 오면 그 질문 자리로 간다 — 기다리는 사이 다른 줄이 붙었거나 옛 질문을 다시 물었을 때
  const waiting = useRef([]);
  useEffect(() => {
    const el = bodyRef.current;
    const at = turns.findIndex((t, i) => i < turns.length - 1 && t.status === 'done' && waiting.current.includes(t.id));
    waiting.current = turns.filter((t) => t.status === 'pending' || t.status === 'slow').map((t) => t.id);
    const spot = at < 0 || !el ? null : el.querySelectorAll('[data-testid="heypv-turn"]')[at];
    if (spot && typeof el.scrollTo === 'function') el.scrollTo({ top: el.scrollTop + spot.getBoundingClientRect().top - el.getBoundingClientRect().top });
    if (spot) rememberSpot();
  }, [turns, rememberSpot]);

  // 입력 칸 밖을 누르면 닫는다(TC-CEO-015 단계 2) — 공용 바깥 누르기 훅.
  // 버튼을 누를 땐 칸을 닫지 않는다 — 칸이 닫히며 화면이 밀려 그 버튼 누름이 빗나가지 않게.
  // 글자 크기를 고르거나 설정을 여는 동안에도 적던 칸을 닫지 않는다
  useDismissLayer(onCloseType, formRef, ['button', '[data-testid="heypv-text-size"]', '[data-testid="heypv-settings"]'], typeOpen);

  return (
    <div className="hpv-chat" inert={covered}>
      <header className="hpv-bar">
        <Button variant="ghost" className="hpv-ic" aria-label={labels.backAria} onClick={onBack}>
          <HeyPvBackGlyph width={10} height={18} />
          {labels.back}
        </Button>
        <span />
        <span className="hpv-bar-side">
          {textSize && <HeyPvTextSizeButton label={textSize.labels?.title} onClick={textSize.onOpen} />}
          {onOpenSettings && <Button variant="ghost" className="hpv-ic" aria-label={settingsLabel} onClick={onOpenSettings}><GearIcon /></Button>}
        </span>
      </header>
      {offline && (
        <p role="alert" data-testid="heypv-offline" className="hpv-sub hpv-note has-line">
          {labels.offline}
        </p>
      )}
      {notice && (
        <div data-testid="heypv-notice" className="hpv-note">
          <p role="status">{notice}</p>
          {noticeActions.length > 0 && (
            <div className="hpv-buttons is-notice">
              {noticeActions.map((a) => (
                <Button key={a.label} variant="secondary" size="sm" onClick={a.onClick}>{a.label}</Button>
              ))}
            </div>
          )}
        </div>
      )}
      <main ref={bodyRef} data-testid="heypv-chat-body" className="hpv-chat-body">
        {turns.map((turn) => (
          <Turn key={turn.id} turn={turn} labels={labels} onFollowUp={onFollowUp} onPick={onPick} onRetry={onRetry} onReveal={onReveal} onRowPress={onRowPress} onUndo={onUndo} />
        ))}
      </main>
      <footer className="hpv-dock">
        {typeOpen && (
          <form
            ref={formRef}
            data-testid="heypv-type"
            onSubmit={(e) => {
              e.preventDefault();
              if (draft.trim()) onSubmit(draft.trim());
            }}
            className="hpv-type"
          >
            <input
              aria-label={labels.typeAria}
              placeholder={labels.typePlaceholder}
              value={draft}
              autoFocus
              autoComplete="off"
              maxLength={maxLength}
              onChange={(e) => onDraftChange(e.target.value)}
            />
            <Button variant="primary" type="submit" disabled={!draft.trim()}>{labels.ask}</Button>
          </form>
        )}
        {speaking && !listening && (
          <div data-testid="heypv-speaking" className="hpv-speaking">
            <Button variant="ghost" onClick={onStopSpeaking}>{labels.stopSpeaking}</Button>
          </div>
        )}
        <div className="hpv-dock-row">
          <span>
            <Button variant="ghost" aria-label={labels.typeAria} onClick={onOpenType}>
              <KeyboardGlyph width={22} height={17} strokeWidth={1.8} />
            </Button>
          </span>
          <Button variant="primary" aria-label={labels.speak} onClick={onSpeak}>
            <MicGlyph size={24} strokeWidth={2.2} />
          </Button>
          <span>
            <Button variant="ghost" data-testid="heypv-chat-mode" onClick={onOpenSettings}>{modeLabel || labels.mode}</Button>
          </span>
        </div>
      </footer>
      {listening && (
        <div data-testid="heypv-listening" role="dialog" aria-label={labels.listening} className="hpv-over">
          <div className="hpv-sheet">
            <Wave getLevel={getListeningLevel} />
            <p data-testid="heypv-listening-text" className="hpv-heard">
              {listening.transcript || labels.listening}
            </p>
            <div className="hpv-stack">
              <Button variant="ghost" onClick={onStopListening}>{labels.stopListening}</Button>
            </div>
          </div>
        </div>
      )}
      {verify && (
        <div data-testid="heypv-verify" role="dialog" aria-modal="true" aria-label={labels.verifyTitle} className="hpv-over">
          <div className="hpv-sheet is-center">
            <h2>{labels.verifyTitle}</h2>
            <p data-testid="heypv-verify-text" className="hpv-sheet-text">
              {verify.state === 'no_passkey' ? labels.noPasskey : labels.verifyBody}
            </p>
            <FaceIcon running={verify.state === 'checking'} />
            <div className="hpv-stack">
              {verify.state === 'no_passkey' ? (
                <Button variant="primary" onClick={onRegisterPasskey}>{labels.registerPasskey}</Button>
              ) : (
                <Button variant="primary" onClick={onVerify} disabled={verify.state === 'checking'} aria-busy={verify.state === 'checking' || undefined}>
                  {verify.state === 'checking' ? labels.verifyChecking : labels.verifyGo}
                </Button>
              )}
              <Button variant="ghost" onClick={onVerifyCancel} disabled={verify.state === 'checking'}>{labels.verifyCancel}</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
