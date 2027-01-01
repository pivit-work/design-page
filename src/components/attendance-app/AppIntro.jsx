import { CheckGlyph } from '../shared/lineIcons.jsx';
import { AppButton, AppTextButton } from './AppParts.jsx';

/**
 * 아래 탭이 없는 한 장짜리 화면 — 위치 사용 동의 · «항상 허용» 안내 · 강제 업데이트 · 근태를 쓰지 않는 회사 · 불러오기 실패
 * (pivit-work PW-4614 · 시안 «다 · 여백» 시작 화면).
 *
 * steps · step   위 진행 띠(선택) · kicker 작은 윗글 · title(줄바꿈은 \n) · body
 * checks         체크 줄 글 목록 · children 더 둘 것(회색 칸) · error 버튼 위 실패 글
 * primary · secondary  { label, onClick, pending, disabled, testId }
 */
export default function AppIntro({ steps = 0, step = 0, kicker, title, body, checks = [], children, error, primary, secondary, links = [], testId }) {
  const button = (b, kind) => (
    <AppButton kind={kind} pending={b.pending} disabled={b.disabled} onClick={() => { b.onClick?.(); }} data-testid={b.testId}>{b.label}</AppButton>
  );
  return (
    <div className="aapp aapp-intro" data-testid={testId}>
      <div className="aapp-bg" aria-hidden="true" />
      <main className="aapp-intro-body">
        {steps > 0 && (
          <div className="aapp-steps" aria-hidden="true">
            {Array.from({ length: steps }, (_, i) => <i key={i} className={i <= step ? 'is-on' : undefined} />)}
          </div>
        )}
        {kicker && <p className="aapp-intro-kicker">{kicker}</p>}
        <h1>{title}</h1>
        {body && <p className="aapp-intro-lead">{body}</p>}
        {checks.length > 0 && (
          <ul className="aapp-checks">
            {checks.map((c) => <li key={c}><CheckGlyph size={20} /><span>{c}</span></li>)}
          </ul>
        )}
        {children}
      </main>
      <div className="aapp-intro-foot">
        {error && <p className="aapp-intro-error" role="alert">{error}</p>}
        {primary && button(primary, primary.kind ?? 'primary')}
        {secondary && button(secondary, 'quiet')}
        {links.length > 0 && (
          <div className="aapp-intro-links">
            {links.map((l) => <AppTextButton key={l.label} onClick={() => { l.onClick?.(); }} data-testid={l.testId}>{l.label}</AppTextButton>)}
          </div>
        )}
      </div>
    </div>
  );
}
