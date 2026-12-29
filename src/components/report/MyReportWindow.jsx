import { useId, useRef } from 'react';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import Button from '../shared/Button.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';

/**
 * 개인 리포트 창 (pivit-work PW-4286) — 틀 · 크기는 `ReportViewerModal`(`.report-shell`)과 같다.
 *   above   공유 창 위에 겹쳐 띄울 때(받는 사람 화면 보기)
 *   stamp   왼쪽 위 만든 때 · tools 닫기 X 왼쪽 버튼들 · top 본문 위에 늘 남는 줄(AI로 고치기 · 버전 안내)
 */
export function MyReportWindow({ ariaLabel, closeLabel, onClose, busy, stamp, tools, top, children, testId, above = false }) {
  return (
    <ModalShell
      ariaLabel={ariaLabel}
      closeLabel={closeLabel}
      onClose={onClose}
      busy={busy}
      footer={null}
      zIndex={above ? 1200 : 1000}
      className="report-shell"
      bodyClassName="report-modal-body"
      testId={testId}
    >
      {stamp && <span className="report-modal-generated">{stamp}</span>}
      {tools && <div className="my-report-tools">{tools}</div>}
      {top && <div className="my-report-top">{top}</div>}
      {children}
    </ModalShell>
  );
}

/** 창 가운데 글과 버튼 — 닫힌 링크 · 불러오기 실패 */
export function MyReportNotice({ title, text, action, testId }) {
  return (
    <div className="tl-weekly-empty mgr-report" role="alert" data-testid={testId}>
      <div className="my-report-notice">
        {title && <h2 className="tl-weekly-report-title">{title}</h2>}
        <p className="tl-weekly-empty-text is-alert">{text}</p>
      </div>
      {action && <Button variant="secondary" size="md" onClick={action.onClick}>{action.label}</Button>}
    </div>
  );
}

export function MyReportSkeleton({ label }) {
  return (
    <div className="my-report-loading" role="status" aria-label={label}>
      <Skeleton width={220} height={36} />
      <Skeleton width={320} height={20} />
      <Skeleton width="100%" height={120} />
      <Skeleton width="100%" height={200} />
    </div>
  );
}

/** 버전 고르기. items [{ number, label, current, currentLabel, when, changed, selected, onClick }] */
export function ReportVersionMenu({ label, menuLabel, open, onToggle, items, status, disabled }) {
  const id = `my-report-version-${useId().replace(/:/g, '')}`;
  const panelRef = useRef(null);
  useDismissLayer(() => onToggle(false), panelRef, `#${id}`, open);
  return (
    <>
      <Button id={id} variant="secondary" size="md" aria-expanded={open} disabled={disabled} onClick={() => onToggle(!open)}>
        {label}
      </Button>
      {open && (
          <AnchoredLayer
            panelRef={panelRef}
            anchorSelector={`#${id}`}
            align="right"
            width={340}
            className="tl-filter-menu my-report-versions"
            role="group"
            aria-label={menuLabel}
          >
            {status}
            {items.map((v) => (
              <Button
                key={v.number}
                className="tl-filter-menu-item my-report-version"
                aria-current={v.selected || undefined}
                onClick={() => {
                  onToggle(false);
                  v.onClick();
                }}
              >
                <span className="my-report-version-head">
                  <b>{v.label}</b>
                  {v.current && <StatusBadge tone="accent" className="my-report-version-now">{v.currentLabel}</StatusBadge>}
                </span>
                <span>{v.when}</span>
                {v.changed && <span>{v.changed}</span>}
              </Button>
            ))}
          </AnchoredLayer>
      )}
    </>
  );
}
