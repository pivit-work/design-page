import { useRef } from 'react';
import { createPortal } from 'react-dom';
import { MeetingRecordingGuide } from '../meetings/MeetingRecordingWidget.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Button from '../shared/Button.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import useMicWave from '../shared/useMicWave.js';
import { CloseGlyph, PauseGlyph, PopOutGlyph } from '../shared/lineIcons.jsx';

/**
 * 1on1 진행 중 녹음 미니 위젯 — Figma 16972:15514.
 *
 * StartOneOnOneView 내부의 sticky 위젯으로도, pivit-work 등에서 다른 탭으로
 * 이동 시 Document Picture-in-Picture 창으로도 동일 마크업을 재사용한다.
 *
 * props:
 *   - member       : { name, avatar, badge? }
 *   - meetingTime  : "2026.04.08 · 11:00 ~" 같은 시작 시각 라벨 (선택)
 *   - elapsed      : "04:29" 포맷 경과 시간 문자열. 외부에서 타이머로 갱신.
 *   - wave         : 파형 막대 높이 배열 (선택). 지정 시 실시간 마이크 분석 대신
 *                    이 값을 그대로 그린다 (호스트가 자체 오디오 파이프라인을
 *                    가진 경우).
 *   - paused       : 녹음 일시정지 여부. true 면 제목·타이머·파형이 정지 색으로 바뀌고
 *                    「재개」 버튼과 안내 문구가 뜬다.
 *   - onPause      : "일시정지" 버튼 클릭 콜백. 없으면 일시정지 버튼 자체를 그리지
 *                    않는다 (일시정지를 지원하지 않는 소비처의 기존 화면 유지).
 *   - onResume     : "재개" 버튼 클릭 콜백
 *   - onStop       : "종료" 버튼 클릭 콜백
 *   - variant      : 'sticky' (기본) | 'pip' | 'panel' | 'mini'
 *                    pip 은 위치 고정 스타일 제거. panel 은 진행 화면 오른쪽 기둥에 놓이는
 *                    카드(Figma 17556:26520) — 떠 있지 않고 기둥 폭을 꽉 채우며 그림자가 없다.
 *                    mini 는 매니저가 진행 중에 다른 탭·다른 페이지로 갔을 때 화면 오른쪽
 *                    아래에 뜨는 241px 위젯(Figma 17698:25548 · PW-578 「접은 뒤의 모습」).
 *                    body 로 포털되어 어느 페이지에서든 같은 자리에 선다. 우상단 maximize 로
 *                    진행 화면에 돌아간다(`onExpand`). 언제 띄울지는 소비처가 정한다.
 *   - title        : 제목 글자. 기본은 변형별로 「1on1 녹음 중...」 / mini 는 「1on1 녹음중...」,
 *                    일시정지면 「1on1 녹음 일시정지됨」.
 *   - onExpand     : mini 의 maximize 버튼 콜백. 없으면 버튼을 그리지 않는다.
 *   - clock        : 녹음 줄을 그리지 않을 때(`recording` false) 그 자리에 회색으로 남길 세션 경과
 *                    글자(예: «--:--»). 녹음 없이 진행하는 회차도 경과 자리를 감추지 않는다
 *                    (pivit-specs policy §5.0 T4 · PW-2124). 파형·일시정지·종료는 그리지 않는다.
 *                    없으면 그 줄을 그리지 않는다(종전).
 *   - expandLabel  : 그 버튼의 접근성 이름.
 *   - notice       : 녹음 바 아래에 한 줄로 덧붙일 안내(문자열 또는 노드). 없으면
 *                    그 줄 자체를 그리지 않는다. 문구·노출 조건은 소비처가 쥔다 —
 *                    이 컴포넌트는 「어떻게 보이는가」만 정한다.
 *   - idle         : 마이크를 잡고 있지 않은 상태. 녹음 바(제목·경과·파형·일시정지·
 *                    종료)를 통째로 그리지 않고 `notice` 줄만 남긴다. `notice` 도
 *                    `onStart` 도 없으면 **아무것도 그리지 않는다**.
 *
 *                    화면이 「녹음 중」이라고 말하는 동안에는 실제로 마이크가 열려
 *                    있어야 한다 (기획 policy §5.4.4 R1). 새로고침·탭 재진입으로
 *                    되살린 회차에는 마이크가 없는데, 회차가 진행 중이라는 이유로
 *                    이 위젯을 그리면 화면이 사실이 아닌 것을 말하게 된다.
 *   - noticeActionLabel / onNoticeAction : `idle` 안내 글 아래 버튼(잠금을 풀러 가는 곳). 둘 다 있어야 그린다.
 *   - onStart      : `idle` 일 때 안내 줄 안에 그리는 다시 시작 버튼의 콜백. 없으면
 *                    버튼 자체를 그리지 않는다 — 눌러도 아무 일이 없는 버튼은 「녹음이
 *                    안 되는구나」를 더 헷갈리게 만든다.
 *   - startLabel   : 그 버튼의 문구. 로케일은 소비처에 있다.
 *   - startDisabled: 그 버튼을 잠근다. 마이크라는 자원이 이미 다른 녹음에 잡혀 있고
 *                    그것은 이 화면에서 풀 수 없을 때 쓴다 — 버튼을 «지우지» 않는
 *                    이유는, 사라진 버튼이 「고장」으로 읽히기 때문이다. 잠긴 이유는
 *                    `notice` 가 말한다(소비처가 문구를 바꿔 준다).
 *   - startDisabledTitle : 잠긴 버튼에 마우스를 올렸을 때의 설명. 🔴 **잠겼을 때만**
 *                    붙인다 — 열려 있는 버튼에 「…하면 시작할 수 있습니다」가 뜨면
 *                    눌리는 버튼이 못 누르는 것처럼 읽힌다.
 *   - onNoticeClose: 안내를 닫는 콜백. 없으면 닫기 버튼을 그리지 않는다.
 *   - closeLabel   : 닫기 버튼의 접근성 이름.
 *   - onCollapse   : 「접기」 버튼 클릭 콜백 (PW-578 · policy §5.7.3 첫째 물음).
 *                    **없으면 버튼 자체를 그리지 않는다** — 접을 곳이 없는 소비처에
 *                    눌러도 아무 일이 없는 버튼을 남기지 않기 위해서다. 접은 뒤의
 *                    모습(앱 안 최소화 위젯)은 소비처가 그린다.
 *   - collapseLabel: 그 버튼의 접근성 라벨. 로케일은 소비처에 있다.
 *   - onOpenPip    : 「미니 창 띄우기」 버튼 클릭 콜백 (PW-1827). 「접기」 바로 왼쪽에
 *                    같은 모양으로 둔다. **없으면 버튼을 그리지 않는다** — 미니 창을 못 여는
 *                    브라우저, 미니 창 안(variant='pip')에서 쓸 때.
 *   - openPipLabel : 그 버튼의 접근성 라벨·마우스를 올렸을 때의 설명.
 *   - limitNotice  : `idle` 일 때 안내 줄 아래에 붙이는 노드 — 회사 녹음 시간을 다 써서
 *                    녹음을 시작할 수 없다는 앰버 안내(`RecordingLimitNotice`, PW-1023 ·
 *                    policy §5.9). 「녹음 시작」을 눌렀을 때 소비처가 넣는다. 녹음 중인
 *                    바에는 그리지 않는다 — 진행 중 녹음은 끝까지 기록하고 안내는 다음
 *                    시작에만 뜬다(screen-tier-gating.policy.md §6.6).
 *
 * 이퀄라이저: wave prop 이 없으면 마이크 입력을 AnalyserNode 로 분석해 6개
 * 막대 높이를 실시간(rAF) 반영한다. 마이크 권한이 없으면 CSS 데모 애니메이션
 * 폴백이 그대로 남는다.
 */

// 기본 정적 패턴 — Figma 16817:40677 (막대 4×h, 최대 20px)
export const DEFAULT_WAVE = [5, 5, 20, 12, 9, 12];
// 마이크 분석/튜닝(게이트·게인)은 shared/useMicWave.js 로 옮겼다 —
// 회의 진행 중 모달 등 다른 소비처와 공유한다.
export { default as useMicWave } from '../shared/useMicWave.js';

/* 접기 — 네 귀를 안으로 모으는 화살표 둘 (icons-solid/minimize-01.svg 와 같은 뜻).
   색은 부모의 currentColor 를 상속한다 — SVG 안에 색을 박지 않는다. */
function MinimizeIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 3 14 10" />
      <path d="M14 4v6h6" />
      <path d="M3 21l7-7" />
      <path d="M10 20v-6H4" />
    </svg>
  );
}

/* 펼치기 — 네 귀를 밖으로 내는 화살표 둘 (icons-solid/maximize-01.svg 와 같은 뜻). */
export function MaximizeIcon() {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M14 10 21 3" />
      <path d="M15 3h6v6" />
      <path d="M10 14l-7 7" />
      <path d="M3 15v6h6" />
    </svg>
  );
}

/* 재개 — 삼각형. fill 도 currentColor 라 상태 색을 그대로 따른다. */
function ResumeIcon() {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M7 4.5 19 12 7 19.5Z" />
    </svg>
  );
}

const VARIANT_CLASS = { pip: 'is-pip', panel: 'is-panel', mini: 'is-mini' };

export default function OneOnOneRecordingWidget({
  member,
  meetingTime,
  elapsed,
  wave,
  paused = false,
  onPause,
  onResume,
  onStop,
  variant = 'sticky',
  notice = null,
  noticeActionLabel,
  onNoticeAction,
  idle = false,
  onStart,
  startLabel = '녹음 다시 시작',
  startDisabled = false,
  startDisabledTitle,
  onNoticeClose,
  closeLabel = '안내 닫기',
  onCollapse,
  collapseLabel = '접기',
  onOpenPip,
  openPipLabel = '미니 창 띄우기',
  limitNotice = null,
  title,
  onExpand,
  expandLabel = '진행 화면으로 돌아가기',
  recording = true,
  clock,
  guide = null,
  labels = {},
}) {
  const bars = wave && wave.length > 0 ? wave : DEFAULT_WAVE;
  // 실시간 마이크 이퀄라이저 — 호스트가 wave 를 직접 주면 그 값을 존중한다.
  // 🔴 `idle` 에서는 켜지 않는다. 마이크가 없는 화면에서 분석기를 열면 브라우저가
  // 권한 프롬프트를 예고 없이 띄우고, 파형은 어차피 그리지 않는다.
  const waveRef = useRef(null);
  useMicWave(waveRef, {
    enabled: recording && !idle && (!wave || wave.length === 0),
    paused,
  });
  // 일시정지 토글은 소비처가 콜백을 준 경우에만 노출한다 — 콜백 없이 버튼만 뜨면
  // 눌러도 아무 일이 없어 "녹음이 멈췄나?" 를 더 헷갈리게 만든다.
  const canPause = !!onPause || !!onResume;

  // 마이크가 없는 화면 — 남기는 것은 안내 한 줄과 다시 시작 버튼뿐이다. 제목·경과·
  // 파형·종료를 여기서 그리면 그 자체가 「녹음 중」이라는 주장이 된다(R1).
  //
  // 할 말도 할 일도 없으면 **아무것도 그리지 않는다.** 빈 카드는 「무언가 있었는데
  // 비었다」로 읽히고, 잃은 것이 없는 회차(녹음을 아예 시작하지 않은 회차)에까지
  // 자리를 남기면 그 자리가 곧 일상이 된다.
  if (idle && !notice && !onStart && !limitNotice) return null;

  if (idle) {
    return (
      <div className={`ono-start-rec-wrap ${VARIANT_CLASS[variant] ?? ''}`}>
        <div className="ono-start-rec-mini is-idle" data-testid="ono-rec-idle">
          <div className="ono-start-rec-notice is-actionable" role="status">
            <span>{notice}</span>
            {onNoticeAction && noticeActionLabel && (
              <div>
                <Button className="ono-start-lock-notice-action" onClick={() => onNoticeAction()}>
                  {noticeActionLabel}
                </Button>
              </div>
            )}
            {(onStart || onNoticeClose) && (
              <div className="ono-start-rec-notice-actions">
                {onStart && (
                  <Tooltip content={startDisabled ? startDisabledTitle : undefined} className="is-block">
                    <button
                      type="button"
                      className="ono-start-rec-restart"
                      onClick={onStart}
                      disabled={startDisabled}
                    >
                      {startLabel}
                    </button>
                  </Tooltip>
                )}
                {onNoticeClose && (
                  <button
                    type="button"
                    className="ono-start-rec-notice-close"
                    aria-label={closeLabel}
                    onClick={onNoticeClose}
                  >
                    <CloseGlyph size={14} />
                  </button>
                )}
              </div>
            )}
          </div>
          {limitNotice && <div className="ono-start-rec-limit">{limitNotice}</div>}
        </div>
      </div>
    );
  }

  const node = (
    <div
      className={`ono-start-rec-wrap ${VARIANT_CLASS[variant] ?? ''}`}
      data-testid={variant === 'mini' ? 'ono-rec-mini' : undefined}
    >
      <div className={`ono-start-rec-mini ${paused ? 'is-paused' : ''}`}>
        {/* 손으로 접기 (PW-578). 회의록 미니 위젯의 «우상단 maximize» 와 같은 자리에
            둔다 — 두 위젯을 오가는 동작이 같은 모서리에서 일어나야 익힐 것이 하나다. */}
        {/* mini 의 펼치기 (Figma 17698:25570) — 회의록 미니 위젯과 같은 모서리·같은 모양. */}
        {onExpand && (
          <button
            type="button"
            className="ono-start-rec-expand"
            aria-label={expandLabel}
            title={expandLabel}
            onClick={onExpand}
          >
            <MaximizeIcon />
          </button>
        )}
        {onCollapse && (
          <button
            type="button"
            className="ono-start-rec-collapse"
            aria-label={collapseLabel}
            title={collapseLabel}
            onClick={onCollapse}
          >
            <MinimizeIcon />
          </button>
        )}
        {/* 미니 창 띄우기 (PW-1827) — 「접기」와 같은 모서리·같은 크기. 접기가 없으면 그 자리에 선다. */}
        {onOpenPip && (
          <button
            type="button"
            className={`ono-start-rec-pip ${onCollapse ? 'has-collapse' : ''}`.trim()}
            aria-label={openPipLabel}
            title={openPipLabel}
            onClick={onOpenPip}
          >
            <PopOutGlyph size={16} />
          </button>
        )}
        <div className="ono-start-rec-head">
          <p className="ono-start-rec-title">
            {title ?? (paused ? '1on1 녹음 일시정지됨' : variant === 'mini' ? '1on1 녹음중...' : '1on1 녹음 중...')}
          </p>
          <div className="ono-start-rec-member">
            <div className="ono-start-rec-avatar">
              {member?.avatar && <img src={member.avatar} alt="" />}
            </div>
            <div className="ono-start-rec-member-info">
              <div className="ono-start-rec-name-row">
                <span className="ono-start-rec-name">{member?.name ?? ''}</span>
                {member?.badge && (
                  <StatusBadge className="ono-start-rec-badge">{member.badge}</StatusBadge>
                )}
              </div>
              {meetingTime && (
                <span className="ono-start-rec-time">{meetingTime}</span>
              )}
            </div>
          </div>
        </div>
        {recording && <div className="ono-start-rec-bar">
          <div className="ono-start-rec-timer">
            <span className="ono-start-rec-elapsed">{elapsed ?? '00:00'}</span>
            <div className="ono-start-rec-wave" ref={waveRef}>
              {bars.map((h, i) => (
                <span key={i} style={{ height: `${h}px` }} />
              ))}
            </div>
          </div>
          {canPause && (
            <button
              type="button"
              className="ono-start-rec-pause"
              aria-label={paused ? (labels.resume ?? '녹음 재개') : (labels.pause ?? '녹음 일시정지')}
              aria-pressed={paused}
              onClick={paused ? onResume : onPause}
            >
              {paused ? <ResumeIcon /> : <PauseGlyph size={16} />}
            </button>
          )}
          <button type="button" className="ono-start-rec-stop" onClick={onStop}>
            {labels.stop ?? '종료'}
          </button>
        </div>
        }
        {/* 녹음 없는 회차의 세션 경과 (T4 · PW-2124) — 녹음 줄과 같은 칸에 시계만, 회색으로. */}
        {!recording && clock && (
          <div className="ono-start-rec-bar">
            <div className="ono-start-rec-timer">
              <span className="ono-start-rec-elapsed is-muted">{clock}</span>
            </div>
          </div>
        )}
        {/* 아이콘만 바뀌면 녹음이 계속되는 줄 알고 자리를 뜬다 — 글로도 알린다. */}
        {recording && paused && (
          <p className="ono-start-rec-paused-note" role="status">
            {labels.pausedNote ?? '녹취가 일시정지되었습니다.'}
          </p>
        )}
        {/* 녹음이 아직 이 브라우저에만 있다는 사전 고지. 브라우저의 이탈 확인창은
            자기 문구를 띄우고 커스텀 메시지를 무시하므로, "무엇을 잃는가" 는 화면이
            미리 말해야 닿는다. 문구는 소비처가 준다(로케일이 소비처에 있다). */}
        {notice && (
          <p className="ono-start-rec-notice" role="status">
            {notice}
          </p>
        )}
      </div>
      <MeetingRecordingGuide guide={guide} />
    </div>
  );
  // mini 는 페이지 레이아웃 밖(body)에 띄운다 — 어느 페이지로 가도 같은 자리에 남아야 해서다.
  if (variant === 'mini' && typeof document !== 'undefined') return createPortal(node, document.body);
  return node;
}
