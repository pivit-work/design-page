import { createPortal } from 'react-dom';
import Button from './Button.jsx';
import Icon from './Icon.jsx';
import { uiText } from './uiLocale.js';

// 톤마다 머리 아이콘 — 디자이너 «캘린더 동기화» 알림(`MeetingSyncToast` · Figma 17420:29469)처럼 칠한 20px 아이콘 (pivit-work PW-3977)
const TONE_ICON = {
  success: { src: 'check-circle', color: 'var(--utility-success-500)' },
  error: { src: 'alert-circle', color: 'var(--utility-error-500)' },
  warning: { src: 'alert-triangle', color: 'var(--utility-warning-500)' },
  info: { src: 'info-circle', color: 'var(--utility-brand-500)' },
};

/**
 * Toast — 화면 아래 가운데에 잠깐 떴다 사라지는 안내.
 *
 * 자리 · 모양은 기획서 arch-design-tokens §6 «저장 알림 (토스트) — 자리 · 모양»(pivit-work PW-3977 · David 2026-12-19):
 * 화면 아래 가운데 · 아래 여백 24 · 흰 카드 · 톤 아이콘 · 글 14px — 디자이너가 그린 회의 목록 «캘린더 동기화» 알림
 * (`.meeting-sync-toast`)과 같은 카드다. 예전의 진한 색으로 채운 알약은 바로 위 «저장됨» 버튼과 같은 초록이라
 * 버튼이 하나 더 생긴 것처럼 보였다. 톤 넷 — 성공(초록 체크) · 안내(브랜드 i) · 실패(빨간 느낌표) · 주의(주황 삼각형 · PW-1010)
 * 은 아이콘만 다르다.
 *
 * 화면마다 따로 만든 토스트(어드민 연동·AI 프롬프트·팀 관리·직원 관리·결제 등)를 이 한 벌로
 * 모았다(PW-1010). `role` 은 기본 `status` 이고, 곧바로 읽혀야 하는 실패는 `role="alert"` 를
 * 넘겨 덮는다.
 *
 * 겹침 순서는 시안 숫자(200)가 아니라 «창 위»를 지킨다 — 앱은 창·드릴다운이 9999 까지
 * 올라가 있어 시안 숫자를 그대로 쓰면 창을 연 채 뜬 토스트가 창 뒤에 깔린다.
 *
 * 떴다 사라지는 시점은 호스트가 정한다 — `message` 가 비면 아무것도 그리지 않는다.
 * `onClose` 를 주면 오른쪽에 닫기(×) 버튼이 붙는다(어드민 항목 관리 · PW-1010).
 * `onAction` · `actionLabel` 을 주면 글 아래 줄에 글자 버튼 하나가 붙는다(예: [다시 시도] · PW-4136).
 * 나머지 속성(data-* 등)은 겉 상자에 그대로 붙는다.
 */
export default function Toast({ message, tone = 'success', onClose, closeLabel = uiText('닫기', 'Close'), actionLabel, onAction, actionTestId, ...rest }) {
  if (!message) return null;
  const icon = TONE_ICON[tone] ?? TONE_ICON.success;
  return createPortal(
    <div
      role="status"
      aria-live="polite"
      className={`pw-toast pw-toast--${tone}`}
      data-tone={tone}
      {...rest}
    >
      <span className="pw-toast__icon" data-icon={icon.src} aria-hidden="true">
        <Icon src={`/icons-solid/${icon.src}.svg`} size={20} color={icon.color} />
      </span>
      {/* 글 칸에도 톤을 단다 — 화면 · 시험이 알림을 «글»로 찾아 톤을 읽는다(아이콘 · 닫기 단추를 감싸기 전부터의 약속) */}
      <span className="pw-toast__text" data-tone={tone}>
        {message}
        {onAction ? (
          <Button className="pw-toast__action" onClick={() => onAction()} data-testid={actionTestId}>
            {actionLabel}
          </Button>
        ) : null}
      </span>
      {onClose ? (
        <button type="button" className="pw-toast__close" onClick={onClose} aria-label={closeLabel}>
          <Icon src="/icons-solid/x-close.svg" size={20} color="var(--text-tertiary)" />
        </button>
      ) : null}
    </div>,
    document.body,
  );
}
