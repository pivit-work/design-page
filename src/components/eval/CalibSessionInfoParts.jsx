import { Fragment } from 'react';
import Button from '../shared/Button.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import { revealIfHidden } from '../shared/scrollToFocus.js';

/*
 * «위원 관리» 창 — 인사 담당자 · 세션 «예정»(캘리브레이션 시작 전) 몫 (pivit-work PW-3743).
 * spec-calibration §3.3 «PW-3743 후속» 표 · screen-eval-cycle-summary.policy §10.G.2-D PW-3743 상자.
 * 칸 자체(제목 · 개최일 · 대상 · 조정 방식)는 만들기 창과 같은 것을 EvalCycleSummaryCanvas 가 그린다 — 여기는 그 둘레만.
 */

/** «세션 정보» 묶음 — on 이 아니면 아무 틀 없이 안의 칸만 그린다(만들기 창 · 위원장 위원 관리 창은 그대로). */
export function CalibSessionInfoBox({ L, on, children }) {
  if (!on) return <Fragment>{children}</Fragment>;
  return (
    <section className="evs-cw-info" aria-labelledby="evs-cw-info-title" data-testid="evs-cw-info">
      <h4 className="evs-cw-info-title" id="evs-cw-info-title">{L.cwInfoTitle}</h4>
      {children}
    </section>
  );
}

/** [세션 정보 저장] 줄 — 저장했다 · 못 했다는 버튼 왼쪽에 한 줄로. */
export function CalibSessionInfoSave({ L, state, failText, pending, disabled, onSave }) {
  return (
    <div className="evs-cw-info-foot">
      {state === 'saved' && (
        <span className="evs-cw-info-saved" role="status" data-testid="evs-cw-info-saved">{L.cwInfoSaved}</span>
      )}
      {state === 'failed' && (
        <span ref={revealIfHidden} className="evs-cw-info-error" role="alert" data-testid="evs-cw-info-error">{failText || L.cwInfoSaveFailed}</span>
      )}
      {state === 'deleteFailed' && (
        <span ref={revealIfHidden} className="evs-cw-info-error" role="alert" data-testid="evs-cw-delete-error">{failText || L.cwDeleteFailed}</span>
      )}
      <Button
        variant="primary"
        size="sm"
        pending={pending}
        disabled={disabled}
        onClick={onSave}
        data-testid="evs-cw-info-save"
      >
        {L.cwInfoSave}
      </Button>
    </div>
  );
}

/** 창 아래 왼쪽 [이 위원회 삭제] — 사이클의 마지막 위원회면 꺼지고 까닭을 말풍선으로. */
export function CalibSessionDeleteButton({ L, last, disabled, onClick }) {
  const btn = (
    /* 같은 줄 [취소]·[저장]과 같은 창 아래 버튼 틀(16px) — 글자만 위험 색. */
    <Button
      type="button"
      className="tl-group-modal-btn tl-group-modal-btn-secondary evs-cw-info-delete"
      disabled={last || disabled}
      onClick={onClick}
      data-testid="evs-cw-session-delete"
    >
      {L.cwDeleteBtn}
    </Button>
  );
  if (!last) return btn;
  // 꺼진 버튼은 마우스 이벤트를 받지 않는다 — 말풍선은 감싼 칸이 받는다.
  return (
    <Tooltip content={L.cwDeleteLastHint}>
      <span className="evs-cw-info-delete-wrap" tabIndex={0} data-testid="evs-cw-session-delete-wrap">{btn}</span>
    </Tooltip>
  );
}

export function CalibSessionDeleteConfirm({ L, name, busy, onCancel, onConfirm }) {
  return (
    <ConfirmModal
      title={L.cwDeleteBtn}
      body={L.cwDeleteConfirmBody.replace('{name}', name)}
      confirmLabel={L.cwDeleteConfirmSubmit}
      cancelLabel={L.cwCreateCancel}
      danger
      busy={busy}
      busySpinner
      zIndex={1100}
      onCancel={onCancel}
      onConfirm={onConfirm}
      testId="evs-cw-delete-confirm"
      confirmTestId="evs-cw-delete-confirm-submit"
    />
  );
}
