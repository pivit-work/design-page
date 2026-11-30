import Button from '../shared/Button.jsx';

/**
 * 2단계 인증 등록 강제 화면 틀 (pivit-work PW-682 · my-settings-spec §8.2 ④ «등록을 마치기 전 세션은 등록 화면만 열 수 있다»).
 *
 * 왼쪽 메뉴 없이 보안 탭의 카드 한 장(`admin-card msc-card` · 같은 폭 640)과 아래 [로그아웃]만 — 바탕은 앱 페이지 바탕.
 * ⚠️ 디자이너 원본이 없다 — 보안 탭 카드와 로그아웃 버튼 모양을 그대로 옮겼다(design-review).
 */
export default function TwoFactorEnrollShell({ children, logoutLabel, onLogout, testId = 'two-factor-enroll-screen' }) {
  return (
    <div
      data-testid={testId}
      style={{
        minHeight: '100vh',
        boxSizing: 'border-box',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'flex-start',
        padding: 'calc(var(--spacing-4xl) * 2) var(--spacing-xl)',
        background: 'var(--bg-secondary)',
      }}
    >
      <div style={{ width: '100%', maxWidth: 640, display: 'flex', flexDirection: 'column', gap: 'var(--spacing-lg)' }}>
        <div className="admin-card msc-card">{children}</div>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <Button variant="secondary" size="sm" className="admin-notif-btn" onClick={onLogout} data-testid="two-factor-enroll-logout">
            {logoutLabel}
          </Button>
        </div>
      </div>
    </div>
  );
}
