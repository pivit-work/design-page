import Button from '../shared/Button.jsx';
import FormField, { FieldError } from '../shared/FormField.jsx';
import TextInput from '../shared/TextInput.jsx';

/**
 * 로그인 카드의 2단계 몸통 (pivit-work PW-682 · 로그인 정책 §2 48~50행 · §3 · 53행 문구).
 * `LoginCanvas` 의 `stepBody` 로 넣는다 — 카드 내용만 바뀐다.
 *
 * kind:
 *   'code'   — 인증 앱 6자리(mode='app') 또는 백업 코드(mode='backup') · [확인] · 바꾸기 링크 · [처음으로]
 *   'enroll' — 등록 강제 안내 + [2단계 인증 등록하기] · labels.enrollMethods 가 있으면 버튼 아래 작은 글자로 등록 수단 안내(로그인 정책 §2-A ⑥ · pivit-work PW-3985)
 * children: 'code' 의 입력칸·오류 아래 · [확인] 위 자리 — 체크 «이 기기에서 30일 동안 묻지 않기»(로그인 정책 §2-A ① · pivit-work PW-3538).
 * ⚠️ 디자이너 원본이 없다 — 로그인 카드가 이미 쓰는 조각(`login-label` · `login-field` · `login-input` · `login-submit` ·
 * `login-link` · `login-warning` · `login-foot-text`)만 조합했다(design-review).
 */
/** 설명 줄 — 로그인 카드의 설명 글(부제 `.login-subtitle` · 바닥 줄)과 같은 12px 2단계 글씨. */
const DESC = { margin: 0, fontSize: 12, lineHeight: '18px', color: 'var(--text-secondary)' };

export default function LoginTwoFactorBody({
  kind = 'code',
  mode = 'app',
  labels = {},
  value = '',
  onChange,
  onSubmit,
  onSwitch,
  onRestart,
  onEnroll,
  busy = false,
  error = null,
  warning = null,
  children = null,
}) {
  const l = labels;
  if (kind === 'enroll') {
    return (
      <div data-testid="login-two-factor-enroll" style={{ display: 'contents' }}>
        <div className="login-label" style={{ fontWeight: 600 }}>
          {l.enrollTitle}
        </div>
        <p className="login-foot-text" style={DESC} data-testid="login-two-factor-enroll-notice">
          {l.enrollNotice}
        </p>
        <Button className="login-submit" onClick={onEnroll} data-testid="login-two-factor-enroll-start">
          {l.enrollCta}
        </Button>
        {l.enrollMethods ? (
          <p className="login-foot-text" style={DESC} data-testid="login-two-factor-enroll-methods">
            {l.enrollMethods}
          </p>
        ) : null}
      </div>
    );
  }
  const app = mode === 'app';
  const ready = app ? value.length === 6 : value.trim().length > 0;
  return (
    <form
      data-testid="login-two-factor"
      onSubmit={(e) => {
        e.preventDefault();
        if (ready && !busy) onSubmit?.();
      }}
      style={{ display: 'contents' }}
    >
      <div className="login-label" style={{ fontWeight: 600 }}>
        {l.title}
      </div>
      <p className="login-foot-text" data-testid="login-two-factor-desc" style={DESC}>
        {app ? l.codeDesc : l.backupDesc}
      </p>
      <FormField label={app ? l.codeLabel : l.backupLabel} className="login-field" labelClassName="login-label">
        <TextInput
          className="login-input"
          value={value}
          inputMode={app ? 'numeric' : 'text'}
          autoComplete="one-time-code"
          maxLength={app ? 6 : 20}
          placeholder={app ? l.codeLabel : l.backupLabel}
          onChange={(e) => onChange?.(e.target.value)}
          disabled={busy}
          autoFocus
          data-testid="login-two-factor-input"
        />
      </FormField>
      {error && <FieldError data-testid="login-two-factor-error">{error}</FieldError>}
      {warning && (
        <p className="login-warning" role="status" data-testid="login-two-factor-warning">
          {warning}
        </p>
      )}
      {children}
      <Button type="submit" className="login-submit" pending={busy} disabled={busy || !ready} data-testid="login-two-factor-submit">
        {l.confirm}
      </Button>
      {onSwitch && (
        <Button className="login-link" onClick={onSwitch} disabled={busy} data-testid="login-two-factor-switch">
          {app ? l.useBackup : l.useApp}
        </Button>
      )}
      <Button className="login-link" onClick={onRestart} disabled={busy} data-testid="login-two-factor-restart">
        {l.backToLogin}
      </Button>
    </form>
  );
}
