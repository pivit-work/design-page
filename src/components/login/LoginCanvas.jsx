import LoginShell from './LoginShell.jsx';
import FormField, { FieldError } from '../shared/FormField.jsx';
import TextInput from '../shared/TextInput.jsx';
import PasswordInput from '../shared/PasswordInput.jsx';
import Button from '../shared/Button.jsx';
import assetUrl from '../shared/assetUrl.js';

/**
 * LoginCanvas — 회사 홈페이지의 [로그인] 을 누르면 나오는 로그인 화면.
 * Figma 17767:40732. 틀은 LoginShell, 여기는 카드(이메일 · 비밀번호 · [로그인] · 또는 · [Google로 로그인])와
 * 아래 안내(비밀번호 찾기 · 회원가입 · 초기 관리자 안내).
 *
 * 입력값·모드는 밖(page wrapper · 앱)이 들고 있다 — 여기서는 그리기만 한다.
 *
 * Props:
 *   baseUrl           정적 에셋 base ('/' 로 끝남). 로고·Google 아이콘에 쓴다
 *   mode              'login' | 'signup' — 위 전환 컨트롤의 선택값
 *   onModeChange      (next) => void
 *   email · password  칸 값
 *   onEmailChange · onPasswordChange  (e) => void
 *   onSubmit          [로그인] · Enter. 폼 submit 이벤트는 여기서 막는다
 *   onGoogle          [Google로 로그인]
 *   onForgotPassword  「비밀번호를 잊으셨나요?」
 *   onSignup          아래 「회원가입」
 *   emailError · passwordError  칸 아래 오류 문구(없으면 안 그린다)
 *   pending           [로그인] 요청 중 잠금
 *   labels            문구 덮어쓰기 — 안 넘기면 한국어 기본값
 *   testIds           { email, password, submit, google, formError, warning } — 소비자 테스트가 잡는 자리
 *
 * 앱이 기능을 잇는 자리(시안에 없는 상태 — 안 넘기면 시안 그대로다):
 *   notice      카드 맨 위에 끼우는 것(계정 잠김 안내 등)
 *   above       카드 바로 «위»에 두는 안내 — 60분 미사용 로그아웃 안내(login.policy §2 «유휴 만료 안내» · pivit-work PW-3932)
 *   formError   칸 하나에 묶이지 않는 오류(회사 정지·안내 메일 링크 거절 등) — 비밀번호 칸 아래, 칸 오류와 같은 글씨
 *   warning     남은 시도 횟수 같은 경고 한 줄 — formError 아래
 *   disabled    잠긴 동안 칸·[로그인]·[Google로 로그인]을 끈다
 *   fluid       true 면 휴대폰 폭에서도 화면에 맞춘다(LoginShell fluid 그대로 — 1280 이상 · 480 이상은 같다).
 *               안드로이드 앱이 처음 여는 로그인 화면에서 칸·[로그인]이 화면 밖으로 밀렸다(pivit-work PW-3428)
 *   hideSignup  true 면 위 전환과 「계정이 없으신가요? 회원가입」 줄을 그리지 않는다 — Hey, PV 앱(pivit-work PW-4087)
 *   signupNote  주면 「계정이 없으신가요? 회원가입」 줄 대신 이 안내 한 줄(회원가입이 없는 휴대폰 근태 앱 · pivit-work PW-3814)
 */
const DEFAULT_LABELS = {
  modeLogin: '로그인',
  modeSignup: '회원가입',
  title: 'Login',
  subtitle: '목표 관리와 리소스 관리 중심의 HR SaaS',
  email: '이메일',
  emailPlaceholder: '이메일 주소를 입력해 주세요',
  password: '비밀번호',
  passwordPlaceholder: '비밀번호를 입력해 주세요',
  submit: '로그인',
  or: '또는',
  google: 'Google로 로그인',
  forgot: '비밀번호를 잊으셨나요?',
  noAccount: '계정이 없으신가요?',
  signup: '회원가입',
  adminNote: '초기 관리자 계정 정보는 관리자에게 문의하세요.',
};

export default function LoginCanvas({
  baseUrl = '',
  mode = 'login',
  onModeChange,
  email = '',
  password = '',
  onEmailChange,
  onPasswordChange,
  onSubmit,
  onGoogle,
  onForgotPassword,
  onSignup,
  emailError,
  passwordError,
  pending = false,
  labels: labelsProp,
  testIds = {},
  notice,
  above,
  formError,
  warning,
  disabled = false,
  fluid = false,
  hideSignup = false,
  /**
   * 1단계(이메일·비밀번호) 대신 카드에 그릴 몸통 — 2단계 인증 코드 입력처럼 카드 내용만 바뀌는 단계
   * (pivit-work PW-682 · 로그인 정책 §2 «카드 내용이 바뀐다»). 주면 1단계 아래 링크 줄도 감춘다(§2 «1단계일 때»).
   */
  stepBody = null,
  signupNote,
}) {
  const l = { ...DEFAULT_LABELS, ...labelsProp };

  return (
    <LoginShell
      fluid={fluid}
      hideSignup={hideSignup}
      baseUrl={baseUrl}
      mode={mode}
      onModeChange={onModeChange}
      modeLabels={{ login: l.modeLogin, signup: l.modeSignup }}
      title={l.title}
      subtitle={l.subtitle}
      above={above && <div className="login-above">{above}</div>}
      foot={
        stepBody ? null : <>
          <Button className="login-link" onClick={onForgotPassword}>{l.forgot}</Button>
          {signupNote ? <p className="login-foot-note">{signupNote}</p> : !hideSignup && (
            <p className="login-foot-row">
              <span className="login-foot-text">{l.noAccount}</span>
              <Button className="login-link" onClick={onSignup}>{l.signup}</Button>
            </p>
          )}
          <p className="login-foot-note">{l.adminNote}</p>
        </>
      }
    >
      {stepBody ? <div className="login-card">{stepBody}</div> : <form
        className="login-card"
        onSubmit={(e) => {
          e.preventDefault();
          onSubmit?.();
        }}
      >
        {notice}
        <FormField label={l.email} error={emailError} className="login-field" labelClassName="login-label">
          <TextInput
            className="login-input"
            type="email"
            name="email"
            autoComplete="username"
            placeholder={l.emailPlaceholder}
            value={email}
            onChange={onEmailChange}
            disabled={disabled}
            data-testid={testIds.email}
          />
        </FormField>
        <FormField label={l.password} error={passwordError} className="login-field" labelClassName="login-label">
          <PasswordInput
            className="login-input"
            name="password"
            autoComplete="current-password"
            placeholder={l.passwordPlaceholder}
            value={password}
            onChange={onPasswordChange}
            disabled={disabled}
            data-testid={testIds.password}
          />
        </FormField>
        {formError && (
          <FieldError data-testid={testIds.formError}>
            {formError}
          </FieldError>
        )}
        {warning && (
          <p className="login-warning" role="status" data-testid={testIds.warning}>
            {warning}
          </p>
        )}

        <Button type="submit" className="login-submit" pending={pending} disabled={disabled} data-testid={testIds.submit}>
          {l.submit}
        </Button>

        <div className="login-divider" aria-hidden="true">
          <span className="login-divider-line" />
          <span className="login-divider-text">{l.or}</span>
          <span className="login-divider-line" />
        </div>

        <Button className="login-google" onClick={onGoogle} disabled={disabled} data-testid={testIds.google}>
          <img className="login-google-icon" src={assetUrl(baseUrl, '/icons-brand/google.svg')} alt="" draggable={false} />
          {l.google}
        </Button>
      </form>}
    </LoginShell>
  );
}
