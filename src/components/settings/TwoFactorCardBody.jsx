import { useMemo } from 'react';
import Button from '../shared/Button.jsx';
import TextInput from '../shared/TextInput.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { AdminNotice } from '../admin/kit/index.js';

/**
 * 보안 탭 «2단계 인증» 카드 몸통 (pivit-work PW-682 · 기획 my-settings-spec §8.2 ③ · 시안 K. 내-설정/settings-app.jsx TwoFactorCard).
 *
 * ⚠️ 디자이너 원본이 없다 — 보안 탭이 이미 쓰는 조각만 조합했다(새 시각 언어 없음 · design-review):
 *   제목 `admin-section-label` · 줄 `msc-row`(제목 14/700 · 부제 `msc-row-sub`) · 버튼 `admin-notif-btn is-sm` ·
 *   삭제 성격 버튼 `is-danger-soft`(로그인 방법 카드 [연결 해제]와 같은 모양) · 오류 `msc-input-error` · 주황 안내 AdminNotice(warn).
 * 상태와 동작은 앱이 쥔다 — 이 부품은 받은 값을 그리기만 한다.
 *
 * view: 'loading' | 'failed' | 'none' | 'scan' | 'verify' | 'codes' | 'enrolled' | 'sso'
 */
const ROW_ACTIONS = { display: 'flex', gap: 'var(--spacing-sm)', flexWrap: 'wrap', justifyContent: 'flex-end' };
const STEP_FOOT = { display: 'flex', justifyContent: 'flex-end', gap: 'var(--spacing-md)', marginTop: 'var(--spacing-lg)' };
const CODE_GRID = {
  display: 'grid',
  gridTemplateColumns: 'repeat(5, minmax(0, 1fr))',
  gap: 'var(--spacing-sm)',
  marginTop: 'calc(var(--spacing-md) + var(--spacing-xxs))',
  padding: 'var(--spacing-lg)',
  borderRadius: 10,
  background: 'var(--bg-secondary)',
  border: '1px solid var(--border-secondary)',
};
const MONO = {
  fontSize: 12,
  color: 'var(--text-primary)',
  textAlign: 'center',
  whiteSpace: 'nowrap',
};

/** QR 그림 — 칸 행렬(어두운 칸 true)을 그대로 그린다. 바깥 여백 2칸(인증 앱이 읽는 조용한 띠). */
function QrImage({ cells, alt }) {
  const path = useMemo(() => {
    const quiet = 2;
    let d = '';
    cells.forEach((row, r) =>
      row.forEach((dark, c) => {
        if (dark) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
      }),
    );
    return d;
  }, [cells]);
  const size = cells.length + 4;
  return (
    <svg
      role="img"
      aria-label={alt}
      viewBox={`0 0 ${size} ${size}`}
      width={112}
      height={112}
      shapeRendering="crispEdges"
      data-testid="two-factor-qr"
      style={{ flexShrink: 0, borderRadius: 8, border: '1px solid var(--border-secondary)', background: 'var(--colors-base-white)' }}
    >
      <path d={path} fill="var(--colors-base-black)" />
    </svg>
  );
}

export default function TwoFactorCardBody({
  view = 'loading',
  labels = {},
  heading = true,
  required = false,
  introless = false,
  enrollOnly = false,
  busy = false,
  error = null,
  warning = null,
  // scan
  qrCells = null,
  secretText = '',
  keyCopied = false,
  onCopyKey,
  onNext,
  // verify
  code = '',
  onCodeChange,
  onConfirm,
  // codes
  codes = [],
  regenerated = false,
  codesCopied = false,
  onCopyCodes,
  onDownload,
  kept = false,
  onKeptChange,
  onDone,
  // enrolled
  enrolledTitle = '',
  backupLeftText = '',
  lowWarningText = null,
  showDisable = true,
  onRegenerate,
  onReplace,
  onDisable,
  // none · failed
  onEnroll,
  onRetry,
}) {
  const l = labels;
  const messages = (
    <>
      {error && (
        <p className="msc-input-error" role="alert" data-testid="two-factor-error" style={{ margin: 'var(--spacing-sm) 0 0' }}>
          {error}
        </p>
      )}
      {warning && (
        <p className="msc-row-sub" role="status" data-testid="two-factor-warning" style={{ margin: 'var(--spacing-xs) 0 0', color: 'var(--text-warning-primary)' }}>
          {warning}
        </p>
      )}
    </>
  );

  let body;
  if (view === 'loading') {
    body = (
      <p className="msc-row-sub" data-testid="two-factor-loading" style={{ margin: 0 }}>
        {l.loading}
      </p>
    );
  } else if (view === 'failed') {
    body = (
      <div className="msc-row" data-testid="two-factor-load-failed">
        <div className="msc-row-sub">{l.loadFailed}</div>
        {/* 다시 해도 안 되는 실패(대신 로그인 세션)는 [다시 시도]를 두지 않는다 — 부르는 쪽이 onRetry 를 안 준다. */}
        {onRetry && (
          <Button variant="secondary" size="sm" className="admin-notif-btn" onClick={onRetry} data-testid="two-factor-retry">
            {l.retry}
          </Button>
        )}
      </div>
    );
  } else if (view === 'scan') {
    body = (
      <div data-testid="two-factor-step-scan">
        <p className="msc-row-sub" style={{ margin: 0 }}>
          {l.step1}
        </p>
        <div style={{ display: 'flex', gap: 'var(--spacing-xl)', alignItems: 'center', marginTop: 'calc(var(--spacing-md) + var(--spacing-xxs))', flexWrap: 'wrap' }}>
          {qrCells && <QrImage cells={qrCells} alt={l.qrAlt} />}
          <div className="msc-row-sub" style={{ lineHeight: 1.7, minWidth: 0 }}>
            {l.manualKey}
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)', flexWrap: 'wrap' }}>
              <code className="msc-mono" data-testid="two-factor-secret" style={{ ...MONO, textAlign: 'left', whiteSpace: 'normal', wordBreak: 'break-all' }}>
                {secretText}
              </code>
              <Button variant="secondary" size="sm" className="admin-notif-btn" onClick={onCopyKey} data-testid="two-factor-copy-key">
                {keyCopied ? l.copied : l.copy}
              </Button>
            </div>
          </div>
        </div>
        {messages}
        <div style={STEP_FOOT}>
          <Button variant="primary" size="sm" className="admin-notif-btn" onClick={onNext} data-testid="two-factor-next">
            {l.next}
          </Button>
        </div>
      </div>
    );
  } else if (view === 'verify') {
    body = (
      <form
        data-testid="two-factor-step-verify"
        onSubmit={(e) => {
          e.preventDefault();
          onConfirm?.();
        }}
      >
        <p className="msc-row-sub" style={{ margin: 0 }}>
          {l.step2}
        </p>
        <div style={{ display: 'flex', gap: 'var(--spacing-md)', marginTop: 'calc(var(--spacing-md) + var(--spacing-xxs))', alignItems: 'flex-start' }}>
          <TextInput
            className="admin-emp-input"
            value={code}
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            placeholder={l.codePlaceholder}
            aria-label={l.codePlaceholder}
            onChange={(e) => onCodeChange?.(e.target.value)}
            disabled={busy}
            autoFocus
            data-testid="two-factor-code-input"
            style={{ maxWidth: 160 }}
          />
          <Button
            type="submit"
            variant="primary"
            size="sm"
            className="admin-notif-btn"
            pending={busy}
            disabled={busy || code.length !== 6}
            data-testid="two-factor-confirm"
          >
            {l.confirm}
          </Button>
        </div>
        {messages}
      </form>
    );
  } else if (view === 'codes') {
    body = (
      <div data-testid="two-factor-step-codes">
        <p className="msc-row-sub" style={{ margin: 0 }}>
          {regenerated ? l.regenerated : l.step3}
        </p>
        <div style={CODE_GRID} data-testid="two-factor-backup-codes">
          {codes.map((c) => (
            <code key={c} className="msc-mono" style={MONO}>
              {c}
            </code>
          ))}
        </div>
        <div style={{ display: 'flex', gap: 'var(--spacing-md)', marginTop: 'var(--spacing-md)' }}>
          <Button variant="secondary" size="sm" className="admin-notif-btn" onClick={onCopyCodes} data-testid="two-factor-copy-codes">
            {codesCopied ? l.copied : l.copy}
          </Button>
          <Button variant="secondary" size="sm" className="admin-notif-btn" onClick={onDownload} data-testid="two-factor-download">
            {l.download}
          </Button>
        </div>
        <div style={{ marginTop: 'calc(var(--spacing-md) + var(--spacing-xxs))' }}>
          <Checkbox checked={kept} onChange={(e) => onKeptChange?.(e.target.checked)} data-testid="two-factor-kept">
            {l.kept}
          </Checkbox>
        </div>
        {messages}
        <div style={STEP_FOOT}>
          <Button
            variant="primary"
            size="sm"
            className="admin-notif-btn"
            pending={busy}
            disabled={!kept || busy}
            onClick={onDone}
            data-testid="two-factor-done"
          >
            {l.done}
          </Button>
        </div>
      </div>
    );
  } else if (view === 'sso') {
    body = (
      <p className="msc-row-sub" style={{ margin: 0 }} data-testid="two-factor-sso">
        {l.sso}
      </p>
    );
  } else if (view === 'enrolled') {
    body = (
      <div data-testid="two-factor-enrolled">
        <div className="msc-row">
          <div>
            <div className="msc-row-title" data-testid="two-factor-enrolled-title">
              {enrolledTitle}
            </div>
            <div className="msc-row-sub" data-testid="two-factor-backup-left">
              {backupLeftText}
            </div>
          </div>
          {!enrollOnly && (
            <div style={ROW_ACTIONS}>
              <Button variant="secondary" size="sm" className="admin-notif-btn" onClick={onRegenerate} data-testid="two-factor-regenerate">
                {l.regenerate}
              </Button>
              <Button variant="secondary" size="sm" className="admin-notif-btn" onClick={onReplace} data-testid="two-factor-replace">
                {l.replace}
              </Button>
              {/* 필수 대상은 [해제]를 그리지 않는다 — 비활성 버튼이 아니라 없다(§8.2 ③). */}
              {showDisable && (
                <Button className="admin-notif-btn is-danger-soft is-sm" onClick={onDisable} data-testid="two-factor-disable">
                  {l.disable}
                </Button>
              )}
            </div>
          )}
        </div>
        {!showDisable && !enrollOnly && (
          <p className="msc-row-sub" style={{ margin: 'var(--spacing-md) 0 0' }} data-testid="two-factor-cannot-disable">
            {l.cannotDisable}
          </p>
        )}
        {lowWarningText && !enrollOnly && (
          <div style={{ marginTop: 'var(--spacing-md)' }}>
            <AdminNotice tone="warn" testId="two-factor-low-warning">
              {lowWarningText}
            </AdminNotice>
          </div>
        )}
        {messages}
      </div>
    );
  } else if (introless) {
    body = (
      <div data-testid="two-factor-none">
        <Button variant="primary" size="sm" className="admin-notif-btn" pending={busy} disabled={busy} onClick={onEnroll} data-testid="two-factor-enroll">
          {error ? l.retry : l.enroll}
        </Button>
        {messages}
      </div>
    );
  } else {
    body = (
      <div data-testid="two-factor-none">
        <div className="msc-row">
          <div>
            <div className="msc-row-title">{l.appTitle}</div>
            <div className="msc-row-sub">
              {l.intro}
              {required && (
                <>
                  <br />
                  <strong style={{ color: 'var(--text-error-primary)' }} data-testid="two-factor-required-notice">
                    {l.requiredNotice}
                  </strong>
                </>
              )}
            </div>
          </div>
          <Button variant="secondary" size="sm" className="admin-notif-btn" pending={busy} disabled={busy} onClick={onEnroll} data-testid="two-factor-enroll">
            {error ? l.retry : l.enroll}
          </Button>
        </div>
        {messages}
      </div>
    );
  }

  return (
    <div data-testid="two-factor-panel">
      {heading && (
        <div className="admin-section-label" style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)', marginBottom: 'var(--spacing-xl)' }}>
          <span>{l.title}</span>
          {required && view !== 'enrolled' && view !== 'sso' && (
            <StatusBadge className="admin-pill" tone="danger" data-testid="two-factor-required-badge">
              {l.required}
            </StatusBadge>
          )}
        </div>
      )}
      {body}
    </div>
  );
}
