import SegmentedControl from '../shared/SegmentedControl.jsx';
import assetUrl from '../shared/assetUrl.js';
import LoginLanguageRow from './LoginLanguageRow.jsx';

/**
 * LoginShell — 로그인 화면(Figma 17767:40732)의 틀. 로그인·회원가입(온보딩 진입)이 같이 쓴다.
 *
 * 사이드바·상단 메뉴 없이 화면 전체: 왼쪽 위 로고, 위 가운데 로그인·회원가입 전환, 가운데 제목 묶음 + 흰 카드,
 * 아래 안내. 카드 안(children)과 아래 안내(foot), 카드 위에 끼우는 것(above — 온보딩 진행 표시)은 호출부가 준다.
 *
 * Props:
 *   hideSignup     true 면 위 전환 컨트롤을 그리지 않는다 — 가입할 일이 없는 자리(Hey, PV 앱 · pivit-work PW-4087). 띠 높이 · 로고는 그대로이고, 화면 높이만 앱에서 실제로 보이는 높이에 맞춘다
 *   layout         'center'(로그인 — 카드가 화면 세로 중심) | 'top'(온보딩 — 위 띠 바로 아래부터 제목·진행 띠·카드)
 *   baseUrl        정적 에셋 base ('/' 로 끝남) — 로고
 *   mode           'login' | 'signup'
 *   onModeChange   (next) => void
 *   modeLabels     { login, signup } — 전환 컨트롤 글자
 *   title · subtitle   제목 묶음
 *   above          카드 바로 위에 두는 것(선택)
 *   children       카드 — 호출부가 <form className="login-card"> 를 넘긴다
 *   foot           아래 안내(선택)
 *   fluid          true 면 1280 아래 폭에서도 화면 폭에 맞춘다(휴대폰으로 여는 바깥 앱 연결 화면) — 1280 이상은 같다
 */
export default function LoginShell({
  layout = 'center',
  baseUrl = '',
  mode = 'login',
  onModeChange,
  modeLabels = { login: '로그인', signup: '회원가입' },
  title,
  subtitle,
  above,
  children,
  foot,
  fluid = false,
  hideSignup = false,
}) {
  // 로고는 SVG 를 모양(mask)으로만 쓰고 색은 토큰(fg-primary)이 칠한다 — <img> 는 파일에 박힌 색(#2C3744) 그대로라
  // 다크에서 어두운 바탕에 묻혔다. 시안: 라이트 #2C3744 · 다크 #ECECED(Figma 17963:81405) = fg-primary
  const logoUrl = `url("${assetUrl(baseUrl, 'brand/palbit/logo-black.png')}")`;
  return (
    <div className={`login-page${fluid ? ' is-fluid' : ''}${hideSignup ? ' is-in-app' : ''}`} data-mode={mode}>
      {/* 위 띠 — 로고 · 전환 컨트롤 · 로고 폭 빈칸(컨트롤이 정중앙에 오게). 스크롤해도 위에 붙고 뒤가 흐려진다 */}
      <div className="login-topbar">
        <span className="login-logo" role="img" aria-label="PALBIT" style={{ WebkitMaskImage: logoUrl, maskImage: logoUrl }} />
        {!hideSignup && (
          <div className="login-mode">
            <SegmentedControl
              ariaLabel={`${modeLabels.login} · ${modeLabels.signup}`}
              items={[
                { value: 'login', label: modeLabels.login },
                { value: 'signup', label: modeLabels.signup },
              ]}
              value={mode}
              onChange={(next) => onModeChange?.(next)}
            />
          </div>
        )}
        <div className="login-topbar-spacer" aria-hidden="true" />
      </div>

      <div className={`login-body is-${layout}`}>
      <div className="login-main">
        <div className="login-heading">
          <h1 className="login-title">{title}</h1>
          {subtitle && <p className="login-subtitle">{subtitle}</p>}
        </div>
        {above}
        {children}
      </div>

      {foot && <div className="login-foot">{foot}</div>}
      <LoginLanguageRow baseUrl={baseUrl} />
      </div>
    </div>
  );
}
