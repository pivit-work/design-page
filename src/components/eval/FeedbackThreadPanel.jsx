import ModalShell from '../shared/ModalShell.jsx';

/**
 * FeedbackThreadPanel — 수시 피드백 KR·이니셔티브 스레드 창의 틀. 내 피드백(EvalFeedbackCanvas)과 팀원 스레드
 * (EvalFeedbackComposeCanvas)의 스레드 창이 같이 쓴다.
 *
 * 🔴 [2026-12-09 사용자 결정] 오른쪽 옆 패널은 쓰지 않는다 — 창은 무조건 화면 가운데에 뜬다(공용 `ModalShell`).
 * 시안(design-agent `feedback-me.html?modal=thread`)은 오른쪽 패널(폭 520)이었지만 따르지 않는다.
 * 머리(제목 · 진행률) / 스크롤되는 대화 / 아래 붙은 작성 칸. 이름(FeedbackThreadPanel)과 받는 값은 그대로라
 * 부르는 쪽(pivit-work 포함)은 고칠 것이 없다.
 *
 * Props: title · description(제목 아래 한 줄) · titleId · closeLabel · onClose · footer(아래 붙은 칸, null 이면 없음) ·
 *        zIndex · className · testId(창) · closeTestId(닫기 X) · children(대화)
 */
export default function FeedbackThreadPanel({
  title,
  description,
  titleId,
  closeLabel,
  onClose,
  footer,
  zIndex,
  className = '',
  testId,
  closeTestId,
  children,
}) {
  return (
    <ModalShell
      title={title}
      description={description != null && description !== '' ? description : undefined}
      titleId={titleId}
      closeLabel={closeLabel}
      onClose={onClose}
      zIndex={zIndex}
      className={['evfb-thread-modal', className].filter(Boolean).join(' ')}
      contentClassName="evfb-thread-modal-content"
      bodyClassName="evfb-thread-modal-body"
      footer={footer || null}
      testId={testId}
      closeTestId={closeTestId}
    >
      {children}
    </ModalShell>
  );
}
