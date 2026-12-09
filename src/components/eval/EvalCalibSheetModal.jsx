import ModalShell from '../shared/ModalShell.jsx';

/**
 * 캘리브레이션 워크스페이스 — 세션 화면 · 어필 재검토 화면을 화면을 덮는 가운데 창으로 띄우는 틀(2026-12-09 사용자 요청
 * «열기 버튼 클릭 시 연결되는 페이지를 풀 모달로» · 재검토도 같게). 크기는 리포트 보기 · 리뷰 작성 창(.evm-sheet-shell)과 같다(화면 − 56).
 * 세션 목록 · 어필 인박스는 창 뒤에 그대로 남고, 닫기 X · Esc · 막 누르기가 목록으로 돌아간다.
 *
 * `asModal` 이 거짓이면 아무 틀 없이 children 을 그대로 그린다 — 종전처럼 목록 자리에 세션을 바꿔 그리는 화면.
 *
 * @param {boolean} asModal
 * @param {string} ariaLabel   창 이름(세션 이름) — 제목 줄은 본문 안 세션 머리가 맡는다
 * @param {string} closeLabel  닫기 X 이름
 * @param {() => void} onClose
 * @param {string} testId      창(form)의 data-testid — 닫기 X 는 `${testId}-close`
 */
export default function EvalCalibSheetModal({ asModal, ariaLabel, closeLabel, onClose, testId, children }) {
  if (!asModal) return children;
  return (
    <ModalShell
      ariaLabel={ariaLabel}
      closeLabel={closeLabel}
      onClose={onClose}
      footer={null}
      // 세션 화면 안에서 여는 창들(필터 · 위원 관리 · 확정 확인 …)은 막 z 1000 으로 뜬다 — 이 창은 그 아래여야 한다
      zIndex={999}
      className="evc-shell evm-sheet-shell is-pds evs-cw-session-modal"
      bodyClassName="evs-cw-session-modal-body"
      testId={testId}
      closeTestId={`${testId}-close`}
    >
      <div className="evs-cw-session-modal-scroll">{children}</div>
    </ModalShell>
  );
}
