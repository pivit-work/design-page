import Button from '../shared/Button.jsx';
import LoginShell from './LoginShell.jsx';
import { AlertCircleGlyph, ArrowUpGlyph, ClockGlyph } from '../shared/lineIcons.jsx';
import { SignupCard, SignupSubmit, SignupNotice, SignupLink } from './SignupPieces.jsx';

/**
 * AttendanceAppCanvas — 휴대폰 근태 앱에만 있는 한 장짜리 화면(pivit-work PW-3814 · 기획 screen-attendance-app.policy.md).
 * 새 모양은 없다 — 로그인 틀(Figma 17767:40732)의 비밀번호 재설정 «메일을 확인해 주세요» · «비밀번호가 변경되었습니다» 장면과
 * 같은 부품(LoginShell · login-card · login-notice · login-done · login-submit)을 그대로 쓴다. 휴대폰이라 늘 좁은 폭(fluid)이고
 * 회원가입 전환은 없다. 디자이너 검수 전 초안(pivit-work design-review).
 *
 *   alwaysAllow   «항상 허용» 안내 — 약속 세 줄 · 바꾸는 길 · [설정 열기] · 「나중에」
 *   forceUpdate   새 버전으로 업데이트 — [업데이트] 하나뿐, 닫기 없음
 *   noAttendance  근태를 쓰지 않는 회사 — [로그아웃]
 *   loadFailed    근태 정보를 불러오지 못함 — [다시 시도]
 *
 * Props: baseUrl · stage · onPrimary(장면의 큰 버튼) · onLater(alwaysAllow 「나중에」) · pending · labels · testId
 */
const DEFAULT_LABELS = {
  alwaysTitle: '앱을 열지 않아도 출퇴근이 기록되게 하려면',
  alwaysBody: '휴대폰 설정에서 PIVIT 의 위치 권한을 «항상 허용»으로 바꿔 주세요. 그러면 회사 장소에 들어올 때 출근이, 나갈 때 퇴근이 기록됩니다.',
  promises: [
    '위치는 지정된 근무 장소의 경계를 넘을 때, 근무 시간대 안에서만 씁니다.',
    '좌표는 서버로 보내지 않고 남기지 않습니다.',
    '«내 근태» 맨 아래에서 언제든 위치 확인을 끌 수 있습니다.',
  ],
  pathTitle: '바꾸는 길',
  pathIos: '설정 › PIVIT › 위치 › 항상',
  pathAndroid: '설정 › 애플리케이션 › PIVIT › 권한 › 위치 › 항상 허용',
  openSettings: '설정 열기',
  later: '나중에',
  updateTitle: '새 버전으로 업데이트해 주세요',
  updateBody: '지금 버전으로는 출근 · 퇴근을 기록할 수 없습니다. 업데이트하면 바로 이어서 쓸 수 있습니다.',
  update: '업데이트',
  updateWebHint: '급하면 웹 브라우저에서 PIVIT 을 열어 출근 · 퇴근을 기록할 수 있습니다.',
  noAttendanceTitle: '이 회사는 PIVIT 근태를 쓰지 않습니다',
  noAttendanceBody: '근태 담당자에게 문의해 주세요. 다른 기능은 웹 브라우저에서 PIVIT 을 열어 쓸 수 있습니다.',
  logout: '로그아웃',
  loadFailedTitle: '근태 정보를 불러오지 못했습니다.',
  retry: '다시 시도',
};

export default function AttendanceAppCanvas({
  baseUrl = '',
  stage = 'alwaysAllow',
  onPrimary,
  onLater,
  pending = false,
  labels: labelsProp,
  testId = 'attendance-app',
}) {
  const l = { ...DEFAULT_LABELS, ...labelsProp };
  const head = {
    alwaysAllow: [l.alwaysTitle, l.alwaysBody],
    forceUpdate: [l.updateTitle, l.updateBody],
    noAttendance: [l.noAttendanceTitle, l.noAttendanceBody],
    loadFailed: [l.loadFailedTitle, undefined],
  }[stage];

  return (
    <LoginShell baseUrl={baseUrl} fluid modeSwitch={false} title={head[0]} subtitle={head[1]}>
      <SignupCard onSubmit={() => onPrimary?.()} testId={`${testId}-${stage}`}>
        {stage === 'alwaysAllow' && (
          <>
            <SignupNotice>
              {l.promises.map((line) => <p key={line}>{line}</p>)}
            </SignupNotice>
            <SignupNotice title={l.pathTitle}>
              <p><b className="login-notice-strong">iPhone</b> {l.pathIos}</p>
              <p><b className="login-notice-strong">Android</b> {l.pathAndroid}</p>
            </SignupNotice>
            <div className="login-actions">
              <SignupSubmit pending={pending}>{l.openSettings}</SignupSubmit>
              <SignupLink onClick={onLater}>{l.later}</SignupLink>
            </div>
          </>
        )}
        {stage === 'forceUpdate' && (
          <>
            <div className="login-done" aria-hidden="true"><ArrowUpGlyph size={28} /></div>
            <SignupSubmit pending={pending}>{l.update}</SignupSubmit>
            <SignupNotice><p>{l.updateWebHint}</p></SignupNotice>
          </>
        )}
        {stage === 'noAttendance' && (
          <>
            <div className="login-done" aria-hidden="true"><ClockGlyph size={28} /></div>
            <Button type="submit" className="login-google" pending={pending}>{l.logout}</Button>
          </>
        )}
        {stage === 'loadFailed' && (
          <>
            <div className="login-done" aria-hidden="true"><AlertCircleGlyph size={28} /></div>
            <SignupSubmit pending={pending}>{l.retry}</SignupSubmit>
          </>
        )}
      </SignupCard>
    </LoginShell>
  );
}
