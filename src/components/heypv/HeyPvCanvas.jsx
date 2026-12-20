import Button from '../shared/Button.jsx';
import { FieldError } from '../shared/FormField.jsx';
import { KeyboardGlyph, MicGlyph } from '../shared/lineIcons.jsx';
import HeyPvChat from './HeyPvChat.jsx';
import HeyPvShortcuts from './HeyPvShortcuts.jsx';

/**
 * 대표 앱 Hey, PV 웹앱(pivit-work PW-3428 · 기획 `V. CEO-비서/` · 시연판 `ceo-assistant-prototype.html`).
 *
 * 피빗 웹과 다른 **어두운 단일 테마의 별도 휴대폰 앱**이다(spec §0). 디자이너 원본이 아직 없어
 * 기획 시연판 첫 화면의 배치 · 크기를 따랐고(.wm · .greet · .bigmic · .pull · .pvby), 색은 어두운 테마 토큰만 쓴다
 * — 앱이 문서에 `data-theme="dark"` 를 건 동안 피빗 토큰(`--bg-primary` 등)이 어두운 값이 된다.
 * design-review 대상(개발이 먼저 만든 화면).
 *
 * 화면 갈래(`view`):
 *   loading · failed(불러오기 실패 → [다시 시도]) · notCeo(대표가 아님) · notContracted(계약에 없음 · 끝남 · 동의 전)
 *   · impersonated(운영자 «대신 로그인» — 대표 한 명만 · CA2) · home(첫 화면) · chat(대화 · HeyPvChat) · settings(설정)
 *   · enroll(로그인 때 2단계 인증을 등록해야 함 — [패스키 등록] · [로그아웃]) · enrollUnsupported(패스키를 못 쓰는 기기 — [로그아웃]만)
 *   · appOnly(앱이 없는 기기에서 알림톡 버튼 — 안내 한 줄만)  — 셋 다 spec CA41 ④ ⑤ · PW-4021
 * 첫 화면 위에는 단축 화면(`HeyPvShortcuts` · PW-4075)이 오른쪽에서 들어온다 — `shortcuts` 를 넘기면 그린다.
 * 앱 안에는 PALBIT 웹 화면으로 넘어가는 버튼을 두지 않는다(CA41) — 대표가 아님 · 쓰지 않는 회사의 버튼은 [로그아웃].
 */
const HEY_PV_DEFAULT_LABELS = {
  loading: 'Hey, PV 를 여는 중입니다',
  backToPivit: 'PALBIT으로 돌아가기',
  logout: '로그아웃',
  enrollTitle: '2단계 인증을 등록해야 합니다',
  enrollSub: '이 기기에 패스키를 등록하면 Hey, PV 를 쓸 수 있습니다.',
  enrollAction: '패스키 등록',
  enrollUnsupported: '이 기기에서는 패스키를 쓸 수 없습니다. PC 의 PALBIT 내 설정 › 보안에서 인증 앱이나 패스키를 등록한 뒤 다시 로그인해 주세요.',
  appOnly: '이 알림은 Hey, PV 앱에서 엽니다. 앱이 설치된 휴대폰에서 눌러 주세요.',
  failedTitle: 'Hey, PV 를 열지 못했습니다',
  failedSub: '잠시 뒤 다시 시도해 주세요.',
  retry: '다시 시도',
  notCeoTitle: 'Hey, PV는 대표만 쓸 수 있습니다',
  notCeoSub: '이 계정은 대표로 지정되어 있지 않습니다',
  notContractedTitle: 'Hey, PV를 쓰지 않는 회사입니다',
  settings: '설정',
  wordHey: 'Hey,',
  wordPv: 'PV',
  askAnything: '무엇이든 말씀하십시오.',
  speak: '말하기',
  hint: '누르고 말씀하십시오',
  typeInstead: '글자로',
  modeShort: '짧게 말하기',
  comingSoon: '곧 열립니다 — 지금은 묻고 답하기와 설정만 쓸 수 있습니다.',
  swipeToShortcuts: '옆으로 밀면 단축 화면 ›',
  poweredBy: 'Powered by',
  palbit: 'PALBIT',
  impersonatedSub: '운영자 «대신 로그인»으로는 열 수 없습니다',
  settingsTitle: '설정',
  settingsBack: '첫 화면으로',
  userSection: '이 앱을 쓰는 사람',
  priceSection: '요금',
  viewLogSection: '연봉 · 평가 조회 기록',
  viewLogEmpty: '아직 없습니다',
  settingsFailed: '설정을 불러오지 못했습니다',
  settingsRetry: '다시 불러오기',
};

const FRAME = {
  minHeight: '100dvh',
  maxWidth: 480,
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
  background: 'var(--bg-primary)',
  color: 'var(--text-primary)',
  position: 'relative',
  overflowX: 'hidden',
};

const CENTER = {
  margin: 'auto',
  padding: '0 var(--spacing-4xl)',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
};

const SUB_TEXT = {
  margin: 0,
  fontSize: 'var(--font-size-text-sm)',
  lineHeight: 1.55,
  color: 'var(--text-secondary)',
  wordBreak: 'keep-all',
};

function LockIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="6" y="13" width="18" height="13" rx="3" />
      <path d="M10 13V9a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

function GearIcon() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" />
    </svg>
  );
}

/** 열 수 없을 때의 한 화면 — 자물쇠 · 제목 · 설명 · 버튼 하나(home.policy §6). */
function Locked({ testId, title, sub, actionLabel, onAction, pending = false, secondaryLabel = null, onSecondary = () => {}, secondaryPending = false, error = null }) {
  return (
    <div data-testid={testId} style={CENTER}>
      <div
        style={{
          width: 80,
          height: 80,
          borderRadius: 18,
          border: '1px solid var(--border-secondary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: 'var(--text-secondary)',
          marginBottom: 'var(--spacing-3xl)',
        }}
      >
        <LockIcon />
      </div>
      <h1 style={{ margin: 0, fontSize: 'var(--font-size-text-lg)', fontWeight: 700, lineHeight: 1.45, wordBreak: 'keep-all' }}>
        {title}
      </h1>
      {sub && <p style={{ ...SUB_TEXT, marginTop: 'var(--spacing-md)' }}>{sub}</p>}
      <div style={{ marginTop: 'var(--spacing-4xl)' }}>
        <Button variant="primary" pending={pending} onClick={onAction}>{actionLabel}</Button>
      </div>
      {secondaryLabel && (
        <div style={{ marginTop: 'var(--spacing-md)' }}>
          <Button variant="ghost" pending={secondaryPending} onClick={onSecondary}>{secondaryLabel}</Button>
        </div>
      )}
      {error && (
        <div style={{ marginTop: 'var(--spacing-md)' }}>
          <FieldError data-testid="heypv-locked-error">{error}</FieldError>
        </div>
      )}
    </div>
  );
}

function Home({ labels, companyName, logoSrc, greeting, comingSoon, onComingSoon, onOpenSettings, onSpeak, onOpenType, onOpenShortcuts, firstLookNote, offlineNote }) {
  return (
    <>
      <header
        style={{
          display: 'grid',
          gridTemplateColumns: '44px 1fr 44px',
          alignItems: 'center',
          padding: 'var(--spacing-lg) var(--spacing-lg) 0',
          minHeight: 56,
        }}
      >
        <span />
        <div data-testid="heypv-logo" style={{ display: 'flex', justifyContent: 'center', minWidth: 0 }}>
          {logoSrc ? (
            // 회사 로고를 흰 단색으로(home.policy §2) · 높이 24 · 최대 너비 132(E1)
            <img src={logoSrc} alt={companyName} style={{ display: 'block', height: 24, maxWidth: 132, objectFit: 'contain', filter: 'brightness(0) invert(1)' }} />
          ) : (
            <span style={{ fontSize: 'var(--font-size-text-md)', fontWeight: 700, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {companyName}
            </span>
          )}
        </div>
        <Button variant="ghost" aria-label={labels.settings} onClick={onOpenSettings}>
          <GearIcon />
        </Button>
      </header>
      {/* 연결 없음 — 맨 위에 한 줄(home.policy §4 · 대화 화면과 같은 문구 · PW-4075) */}
      {offlineNote && (
        <p role="alert" data-testid="heypv-home-offline" style={{ ...SUB_TEXT, margin: 0, padding: 'var(--spacing-sm) var(--spacing-xl)', textAlign: 'center', borderBottom: '1px solid var(--border-secondary)' }}>
          {offlineNote}
        </p>
      )}

      <main style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: '0 var(--spacing-3xl)' }}>
        <h1 style={{ margin: '0 0 var(--spacing-lg)', fontSize: 'clamp(38px, 12vw, 53px)', lineHeight: 1.04, letterSpacing: '-0.04em', whiteSpace: 'nowrap' }}>
          <span style={{ fontWeight: 300 }}>{labels.wordHey}</span> <span style={{ fontWeight: 800 }}>{labels.wordPv}</span>
        </h1>
        <p style={{ ...SUB_TEXT, fontSize: 'var(--font-size-text-md)', fontWeight: 500 }}>
          {greeting}
          <span style={{ display: 'block', fontSize: 'var(--font-size-text-sm)', fontWeight: 400 }}>{labels.askAnything}</span>
        </p>
        <div style={{ marginTop: 'var(--spacing-3xl)' }}>
          <Button variant="primary" onClick={onSpeak}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
              <MicGlyph size={18} strokeWidth={2.4} />
              {labels.speak}
            </span>
          </Button>
        </div>
        <p style={{ ...SUB_TEXT, marginTop: 'var(--spacing-lg)' }}>{labels.hint}</p>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-xs)', marginTop: 'var(--spacing-md)' }}>
          <Button variant="ghost" onClick={onOpenType}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-sm)' }}>
              <KeyboardGlyph width={20} height={16} strokeWidth={1.8} />
              {labels.typeInstead}
            </span>
          </Button>
          <span aria-hidden="true" style={{ width: 1, height: 14, background: 'var(--border-secondary)' }} />
          <Button variant="ghost" onClick={onComingSoon}>{labels.modeShort}</Button>
        </div>
        {comingSoon && (
          <p role="status" data-testid="heypv-coming-soon" style={{ ...SUB_TEXT, marginTop: 'var(--spacing-xl)' }}>
            {labels.comingSoon}
          </p>
        )}
      </main>

      <footer style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 'var(--spacing-sm)', padding: 'var(--spacing-lg) 0 var(--spacing-xl)' }}>
        <span aria-hidden="true" style={{ display: 'flex', gap: 'var(--spacing-sm)' }}>
          <i style={{ width: 6, height: 6, borderRadius: 3, background: 'var(--text-primary)' }} />
          <i style={{ width: 6, height: 6, borderRadius: 3, background: 'var(--border-secondary)' }} />
        </span>
        {/* 맨 아래 줄 — «옆으로 밀면 단축 화면 › · 먼저 보실 것 N가지»(home.policy §2 · 0가지 · 실패면 뒤를 그리지 않는다 · PW-4075) */}
        <Button variant="ghost" data-testid="heypv-open-shortcuts" onClick={onOpenShortcuts}>
          {firstLookNote ? `${labels.swipeToShortcuts} · ${firstLookNote}` : labels.swipeToShortcuts}
        </Button>
        <span data-testid="heypv-powered-by" style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-sm)', fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)' }}>
          {labels.poweredBy}
          {/* 확정 PALBIT 로고 흰색(PW-3859 brand/palbit · David 2026-12-14) */}
          <img src="/brand/palbit/logo-white.png" alt={labels.palbit} style={{ display: 'block', height: 15, width: 'auto', opacity: 0.62 }} />
        </span>
      </footer>
    </>
  );
}

function Settings({ labels, userRow, priceRow, priceSub, viewLog, onCloseSettings, onRetrySettings }) {
  const rows = [
    { section: labels.userSection, title: userRow, testId: 'heypv-settings-user' },
    { section: labels.priceSection, title: priceRow, sub: priceSub, testId: 'heypv-settings-price' },
  ];
  return (
    <>
      <header style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-xs)', padding: 'var(--spacing-lg) var(--spacing-md) 0', minHeight: 56 }}>
        <Button variant="ghost" aria-label={labels.settingsBack} onClick={onCloseSettings}>
          <span aria-hidden="true">‹</span>
        </Button>
        <h1 style={{ margin: 0, fontSize: 'var(--font-size-text-md)', fontWeight: 700 }}>{labels.settingsTitle}</h1>
      </header>
      <main style={{ padding: 'var(--spacing-md) var(--spacing-2xl) var(--spacing-4xl)' }}>
        {viewLog && viewLog.state === 'failed' && (
          <div role="alert" data-testid="heypv-settings-failed" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--spacing-md)', marginTop: 'var(--spacing-md)', padding: 'var(--spacing-md) var(--spacing-xl)', borderRadius: 12, border: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)' }}>
            <span style={{ fontSize: 'var(--font-size-text-md)', fontWeight: 600, wordBreak: 'keep-all' }}>{labels.settingsFailed}</span>
            <Button variant="secondary" size="sm" onClick={onRetrySettings}>{labels.settingsRetry}</Button>
          </div>
        )}
        {rows.map((row) => (
          <section key={row.testId} style={{ marginTop: 'var(--spacing-2xl)' }}>
            <h2 style={{ margin: '0 0 var(--spacing-md)', fontSize: 'var(--font-size-text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>
              {row.section}
            </h2>
            <div
              data-testid={row.testId}
              style={{ padding: 'var(--spacing-lg) var(--spacing-xl)', borderRadius: 12, border: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)' }}
            >
              <div style={{ fontSize: 'var(--font-size-text-md)', fontWeight: 600, lineHeight: 1.5, wordBreak: 'keep-all' }}>{row.title}</div>
              {row.sub && <div style={{ ...SUB_TEXT, marginTop: 'var(--spacing-xxs)' }}>{row.sub}</div>}
            </div>
          </section>
        ))}
        {viewLog && (
          <section style={{ marginTop: 'var(--spacing-2xl)' }}>
            <h2 style={{ margin: '0 0 var(--spacing-md)', fontSize: 'var(--font-size-text-sm)', fontWeight: 600, color: 'var(--text-secondary)' }}>
              {labels.viewLogSection}
            </h2>
            <div
              data-testid="heypv-settings-viewlog"
              style={{ padding: 'var(--spacing-md) var(--spacing-xl)', borderRadius: 12, border: '1px solid var(--border-secondary)', background: 'var(--bg-secondary)' }}
            >
              {viewLog.state === 'loading' ? (
                <div role="status" aria-busy="true" style={{ height: 14, margin: 'var(--spacing-xs) 0', borderRadius: 4, background: 'var(--border-secondary)' }} />
              ) : viewLog.state === 'failed' ? (
                <div aria-hidden="true" style={{ height: 14, margin: 'var(--spacing-xs) 0', borderRadius: 4, background: 'var(--border-secondary)' }} />
              ) : viewLog.rows.length === 0 ? (
                <div style={{ ...SUB_TEXT, padding: 'var(--spacing-xs) 0' }}>{labels.viewLogEmpty}</div>
              ) : (
                viewLog.rows.map((r) => (
                  <div key={r.id} data-testid="heypv-viewlog-row" style={{ padding: 'var(--spacing-xs) 0', fontSize: 'var(--font-size-text-md)', lineHeight: 1.5, wordBreak: 'keep-all' }}>
                    {r.text}
                  </div>
                ))
              )}
            </div>
          </section>
        )}
      </main>
    </>
  );
}

export default function HeyPvCanvas({
  view = 'home',
  labels: labelsIn = {},
  companyName = '(주)NOVAREN',
  logoSrc = null,
  greeting = '정하윤 대표님, 좋은 아침입니다.',
  userRow = '정하윤 · 대표 한 명 · 다른 사람은 추가할 수 없습니다',
  priceRow = 'Hey, PV · Pro 계약에 포함',
  priceSub = '값과 기간은 계약서를 따릅니다',
  viewLog = null,
  comingSoon = false,
  onComingSoon = () => {},
  onOpenSettings = () => {},
  onCloseSettings = () => {},
  onRetrySettings = () => {},
  onRetry = () => {},
  onBackToPivit = () => {},
  onLogout = () => {},
  logoutPending = false,
  logoutError = null,
  onEnroll = () => {},
  onSpeak = () => {},
  onOpenType = () => {},
  chat = {},
  // 단축 화면(PW-4075) — 밀기 판정은 앱이 하고 이 부품은 받은 손가락 처리기를 바탕에 단다
  onOpenShortcuts = () => {},
  firstLookNote = null,
  offlineNote = null,
  shortcuts = null,
  gesture = {},
  // 누를 때 짧은 딸깍 소리(home.policy §5 · PW-4075) — 소리를 내는 것은 앱이 한다
  onPress = null,
}) {
  const labels = { ...HEY_PV_DEFAULT_LABELS, ...labelsIn };
  return (
    <div
      data-testid="heypv-app"
      {...(view === 'home' ? gesture : {})}
      // 딸깍은 누름이 확정될 때(click) — 손가락이 닿자마자 내면 밀기도 딸깍이 났다. 민 직후 누름은 앱의 막기(capture)가 여기까지 오지 않게 한다
      onClick={onPress ? (e) => { if (e.target instanceof Element && e.target.closest('button')) onPress(); } : undefined}
      // 첫 화면은 세로 넘김만 브라우저에 맡기고 가로 밀기는 앱이 받는다(home.policy §3 · E4)
      style={view === 'chat' ? { ...FRAME, height: '100dvh' } : view === 'home' ? { ...FRAME, touchAction: 'pan-y' } : FRAME}
    >
      {/* 버튼을 길게 눌러도 글자 선택 · 휴대폰 메뉴 없이 그냥 누름(home.policy §5) — 답 글은 그대로 고를 수 있다 */}
      {(view === 'home' || view === 'chat') && <style>{'[data-testid="heypv-app"] button{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}'}</style>}
      {view === 'loading' && (
        <div role="status" style={{ ...CENTER, ...SUB_TEXT }}>{labels.loading}</div>
      )}
      {view === 'failed' && (
        <Locked testId="heypv-failed" title={labels.failedTitle} sub={labels.failedSub} actionLabel={labels.retry} onAction={onRetry} />
      )}
      {view === 'notCeo' && (
        <Locked testId="heypv-not-ceo" title={labels.notCeoTitle} sub={labels.notCeoSub} actionLabel={labels.logout} onAction={onLogout} pending={logoutPending} error={logoutError} />
      )}
      {view === 'impersonated' && (
        <Locked testId="heypv-impersonated" title={labels.notCeoTitle} sub={labels.impersonatedSub} actionLabel={labels.backToPivit} onAction={onBackToPivit} />
      )}
      {view === 'notContracted' && (
        <Locked testId="heypv-not-contracted" title={labels.notContractedTitle} actionLabel={labels.logout} onAction={onLogout} pending={logoutPending} error={logoutError} />
      )}
      {view === 'enroll' && (
        <Locked testId="heypv-enroll-required" title={labels.enrollTitle} sub={labels.enrollSub} actionLabel={labels.enrollAction} onAction={onEnroll} secondaryLabel={labels.logout} onSecondary={onLogout} secondaryPending={logoutPending} error={logoutError} />
      )}
      {view === 'enrollUnsupported' && (
        <Locked testId="heypv-enroll-unsupported" title={labels.enrollTitle} sub={labels.enrollUnsupported} actionLabel={labels.logout} onAction={onLogout} pending={logoutPending} error={logoutError} />
      )}
      {view === 'appOnly' && (
        <p data-testid="heypv-app-only" style={{ ...SUB_TEXT, margin: 'auto', padding: '0 var(--spacing-4xl)', textAlign: 'center', color: 'var(--text-primary)', fontSize: 'var(--font-size-text-md)' }}>{labels.appOnly}</p>
      )}
      {view === 'home' && (
        <Home
          labels={labels}
          companyName={companyName}
          logoSrc={logoSrc}
          greeting={greeting}
          comingSoon={comingSoon}
          onComingSoon={onComingSoon}
          onOpenSettings={onOpenSettings}
          onSpeak={onSpeak}
          onOpenType={onOpenType}
          onOpenShortcuts={onOpenShortcuts}
          firstLookNote={firstLookNote}
          offlineNote={offlineNote}
        />
      )}
      {view === 'home' && shortcuts && <HeyPvShortcuts {...shortcuts} />}
      {view === 'chat' && (
        <>
          <HeyPvChat {...chat} />
          {comingSoon && (
            <p role="status" data-testid="heypv-coming-soon" style={{ ...SUB_TEXT, padding: '0 var(--spacing-xl) var(--spacing-lg)', textAlign: 'center' }}>
              {labels.comingSoon}
            </p>
          )}
        </>
      )}
      {view === 'settings' && (
        <Settings labels={labels} userRow={userRow} priceRow={priceRow} priceSub={priceSub} viewLog={viewLog} onCloseSettings={onCloseSettings} onRetrySettings={onRetrySettings} />
      )}
    </div>
  );
}
