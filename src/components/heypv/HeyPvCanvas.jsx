import { useRef } from 'react';
import Button from '../shared/Button.jsx';
import { FieldError } from '../shared/FormField.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import { HeyPvBackGlyph, KeyboardGlyph, MicGlyph } from '../shared/lineIcons.jsx';
import HeyPvChat from './HeyPvChat.jsx';
import GearIcon from './GearIcon.jsx';
import HeyPvShortcuts from './HeyPvShortcuts.jsx';
import HeyPvTextSizeSheet, { HeyPvTextSizeButton, HeyPvTextSizeOptions } from './HeyPvTextSize.jsx';
import useKeepReadingSpot from './useKeepReadingSpot.js';

/**
 * 대표 앱 Hey, PV 웹앱(pivit-work PW-3428 · 기획 `V. CEO-비서/` · 시연판 `ceo-assistant-prototype.html`).
 *
 * 피빗 웹과 다른 **밝은 단일 테마의 별도 휴대폰 앱**이다(spec CA45 · PW-4253). 디자이너 원본이 아직 없어
 * 기획 시연판 첫 화면의 배치 · 크기를 따랐고(.pc · .wm · .greet · .bigmic · .pull · .pvby), 모양은 `heypv.css` 한 곳에 있다.
 * 색은 밝은 테마 토큰이라 앱이 문서에서 `data-theme="dark"` 를 떼어 둔다. design-review 대상(개발이 먼저 만든 화면).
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
  swipeToShortcuts: '옆으로 밀면 단축 화면 ›',
  poweredBy: 'Powered by',
  palbit: 'PALBIT',
  impersonatedSub: '운영자 ‘대신 로그인’으로는 열 수 없습니다',
  settingsTitle: '설정',
  settingsBack: '첫 화면으로',
  userSection: '이 앱을 쓰는 사람',
  priceSection: '요금',
  viewLogSection: '연봉 · 평가 조회 기록',
  viewLogEmpty: '아직 없습니다',
  settingsFailed: '설정을 불러오지 못했습니다',
  settingsRetry: '다시 불러오기',
};

function LockIcon() {
  return (
    <svg width="30" height="30" viewBox="0 0 30 30" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <rect x="6" y="13" width="18" height="13" rx="3" />
      <path d="M10 13V9a5 5 0 0 1 10 0v4" />
    </svg>
  );
}

/** 열 수 없을 때의 한 화면 — 자물쇠 · 제목 · 설명 · 버튼 하나(home.policy §6). */
function Locked({ testId, title, sub, actionLabel, onAction, pending = false, secondaryLabel = null, onSecondary = () => {}, secondaryPending = false, error = null }) {
  return (
    <div data-testid={testId} className="hpv-center">
      <div className="hpv-lockicon">
        <LockIcon />
      </div>
      <h1>{title}</h1>
      {sub && <p className="hpv-sub">{sub}</p>}
      <div className="hpv-act">
        <Button variant="primary" pending={pending} onClick={onAction}>{actionLabel}</Button>
      </div>
      {secondaryLabel && (
        <div>
          <Button variant="ghost" pending={secondaryPending} onClick={onSecondary}>{secondaryLabel}</Button>
        </div>
      )}
      {error && (
        <div>
          <FieldError data-testid="heypv-locked-error">{error}</FieldError>
        </div>
      )}
    </div>
  );
}

function Home({ labels, companyName, logoSrc, greeting, modeLabel, onOpenSettings, onSpeak, onOpenType, onOpenShortcuts, firstLookNote, offlineNote, textSize }) {
  return (
    <>
      <header className="hpv-bar">
        <span />
        <div data-testid="heypv-logo" className="hpv-logo">
          {/* 회사 로고는 올린 그림의 색 그대로(home.policy §2) · 높이 24 · 최대 너비 132(E1) */}
          {logoSrc ? <img src={logoSrc} alt={companyName} /> : <span>{companyName}</span>}
        </div>
        <span className="hpv-bar-side">
          {textSize && <HeyPvTextSizeButton label={textSize.labels?.title} onClick={textSize.onOpen} />}
          <Button variant="ghost" className="hpv-ic" aria-label={labels.settings} onClick={onOpenSettings}>
            <GearIcon />
          </Button>
        </span>
      </header>
      {/* 연결 없음 — 맨 위에 한 줄(home.policy §4 · 대화 화면과 같은 문구 · PW-4075) */}
      {offlineNote && <p role="alert" data-testid="heypv-home-offline" className="hpv-sub hpv-note has-line">{offlineNote}</p>}

      <main className="hpv-home">
        <div data-testid="heypv-namecard" className="hpv-namecard">
          <h1 className="hpv-word"><span>{labels.wordHey}</span> <span>{labels.wordPv}</span></h1>
          <p className="hpv-greet">
            {greeting}
            <span>{labels.askAnything}</span>
          </p>
        </div>
        <Button variant="primary" className="hpv-bigmic" onClick={onSpeak}>
          <MicGlyph size={18} strokeWidth={2.4} />
          {labels.speak}
        </Button>
        <p className="hpv-sub hpv-hint">{labels.hint}</p>
        <div className="hpv-home-row">
          <Button variant="ghost" onClick={onOpenType}>
            <KeyboardGlyph width={20} height={16} strokeWidth={1.8} />
            {labels.typeInstead}
          </Button>
          <i aria-hidden="true" />
          <Button variant="ghost" data-testid="heypv-home-mode" onClick={onOpenSettings}>{modeLabel || labels.modeShort}</Button>
        </div>
      </main>

      <footer className="hpv-foot">
        <span aria-hidden="true" className="hpv-dots"><i /><i /></span>
        {/* 맨 아래 줄 — «옆으로 밀면 단축 화면 › · 먼저 보실 것 N가지»(home.policy §2 · 0가지 · 실패면 뒤를 그리지 않는다 · PW-4075) */}
        <Button variant="ghost" className="hpv-pull" data-testid="heypv-open-shortcuts" onClick={onOpenShortcuts}>
          <span>
            {labels.swipeToShortcuts}
            {firstLookNote && <><span className="hpv-pull-dot"> · </span><span className="hpv-pull-note">{firstLookNote}</span></>}
          </span>
        </Button>
        <span data-testid="heypv-powered-by" className="hpv-powered">
          {labels.poweredBy}
          {/* 확정 PALBIT 로고 검정(PW-3859 brand/palbit · home.policy v0.14) */}
          <img src="/brand/palbit/logo-black.png" alt={labels.palbit} />
        </span>
      </footer>
    </>
  );
}

function Settings({ labels, userRow, priceRow, priceSub, viewLog, onCloseSettings, onRetrySettings, textSize, answerMode }) {
  const bodyRef = useRef(null);
  useKeepReadingSpot(bodyRef);
  return (
    <div data-testid="heypv-settings" className="hpv-set-screen">
      <header className="hpv-bar">
        <Button variant="ghost" className="hpv-ic" aria-label={labels.settingsBack} onClick={onCloseSettings}>
          <HeyPvBackGlyph />
        </Button>
        <h1>{labels.settingsTitle}</h1>
        <span />
      </header>
      <main ref={bodyRef} className="hpv-set">
        {viewLog && viewLog.state === 'failed' && (
          <div role="alert" data-testid="heypv-settings-failed" className="hpv-alert is-card">
            <span>{labels.settingsFailed}</span>
            <Button variant="secondary" size="sm" onClick={onRetrySettings}>{labels.settingsRetry}</Button>
          </div>
        )}
        <div className="hpv-card">
          {textSize && (
            <section data-testid="heypv-settings-text-size" className="hpv-sec">
              <h2>{textSize.labels?.title}</h2>
              <HeyPvTextSizeOptions value={textSize.value} labels={textSize.labels} onPick={textSize.onPick} />
              <p className="hpv-sub hpv-say">{textSize.labels?.say}</p>
            </section>
          )}
          {answerMode && (
            <section data-testid="heypv-settings-answer-mode" className="hpv-sec">
              <h2>{answerMode.title}</h2>
              <div className="hpv-mode">
                <SegmentedControl block equal size="lg" ariaLabel={answerMode.title} value={answerMode.value} items={answerMode.items} onChange={answerMode.onPick} />
                {answerMode.error && <FieldError data-testid="heypv-answer-mode-error">{answerMode.error}</FieldError>}
              </div>
              <p className="hpv-sub hpv-say">{answerMode.say}</p>
            </section>
          )}
          <section className="hpv-sec">
            <h2>{labels.userSection}</h2>
            <div data-testid="heypv-settings-user" className="hpv-line">{userRow}</div>
          </section>
          <section className="hpv-sec">
            <h2>{labels.priceSection}</h2>
            <div data-testid="heypv-settings-price">
              <div className="hpv-line">{priceRow}</div>
              {priceSub && <div className="hpv-sub">{priceSub}</div>}
            </div>
          </section>
          {viewLog && (
            <section className="hpv-sec">
              <h2>{labels.viewLogSection}</h2>
              <div data-testid="heypv-settings-viewlog">
                {viewLog.state === 'loading' ? (
                  <div role="status" aria-busy="true" className="hpv-wait"><Skeleton height={14} radius={4} /></div>
                ) : viewLog.state === 'failed' ? (
                  <div className="hpv-wait"><Skeleton height={14} radius={4} /></div>
                ) : viewLog.rows.length === 0 ? (
                  <div className="hpv-sub">{labels.viewLogEmpty}</div>
                ) : (
                  viewLog.rows.map((r) => <div key={r.id} data-testid="heypv-viewlog-row" className="hpv-line">{r.text}</div>)
                )}
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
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
  // 글자 크기(PW-4257) — { value, open, labels, onOpen, onClose, onPick } · 넘기면 «가가»와 설정 첫 섹션이 생긴다
  textSize = null,
  // 대답 방식(PW-4282 · settings.policy §2 · 시연판 `.segm`) — { value, items: [{ value, label }], title, say, error, onPick } · 넘기면 설정에 섹션이 생기고 첫 화면 · 대화의 버튼 이름이 고른 값이 된다
  answerMode = null,
  // 대화에서 설정을 열면 대화를 그대로 두고 그 위에 겹친다 — 넘겨 둔 자리 · 적던 글이 남게
  chatUnderSettings = false,
  // 누를 때 짧은 딸깍 소리(home.policy §5 · PW-4075) — 소리를 내는 것은 앱이 한다
  onPress = null,
}) {
  const labels = { ...HEY_PV_DEFAULT_LABELS, ...labelsIn };
  const modeLabel = answerMode?.items.find((m) => m.value === answerMode.value)?.label;
  return (
    <div
      data-testid="heypv-app"
      {...(view === 'home' ? gesture : {})}
      // 딸깍은 누름이 확정될 때(click) — 손가락이 닿자마자 내면 밀기도 딸깍이 났다. 민 직후 누름은 앱의 막기(capture)가 여기까지 오지 않게 한다
      onClick={onPress ? (e) => { if (e.target instanceof Element && e.target.closest('button')) onPress(); } : undefined}
      // 첫 화면은 세로 넘김만 브라우저에 맡기고 가로 밀기는 앱이 받는다(home.policy §3 · E4 — `.is-home`)
      className={`hpv hpv-frame${view === 'chat' || view === 'settings' ? ' is-fixed' : view === 'home' ? ' is-home' : ''}`}
    >
      {view === 'loading' && (
        <div role="status" className="hpv-center hpv-sub">{labels.loading}</div>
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
        <p data-testid="heypv-app-only" className="hpv-center hpv-only">{labels.appOnly}</p>
      )}
      {view === 'home' && (
        <Home
          labels={labels}
          companyName={companyName}
          logoSrc={logoSrc}
          greeting={greeting}
          modeLabel={modeLabel}
          onOpenSettings={onOpenSettings}
          onSpeak={onSpeak}
          onOpenType={onOpenType}
          onOpenShortcuts={onOpenShortcuts}
          firstLookNote={firstLookNote}
          offlineNote={offlineNote}
          textSize={textSize}
        />
      )}
      {view === 'home' && shortcuts && <HeyPvShortcuts {...shortcuts} />}
      {(view === 'chat' || (view === 'settings' && chatUnderSettings)) && (
        <HeyPvChat {...chat} covered={view === 'settings'} textSize={textSize} modeLabel={modeLabel} onOpenSettings={onOpenSettings} settingsLabel={labels.settings} />
      )}
      {view === 'settings' && (
        <Settings labels={labels} userRow={userRow} priceRow={priceRow} priceSub={priceSub} viewLog={viewLog} onCloseSettings={onCloseSettings} onRetrySettings={onRetrySettings} textSize={textSize} answerMode={answerMode} />
      )}
      {textSize?.open && <HeyPvTextSizeSheet value={textSize.value} labels={textSize.labels} onPick={textSize.onPick} onClose={textSize.onClose} />}
    </div>
  );
}
