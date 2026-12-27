import Button from '../shared/Button.jsx';
import ModalShell from '../shared/ModalShell.jsx';

/**
 * 리포트 공유 창 (pivit-work PW-4286 · 개인 리포트 정책서 §7). 틀과 아래 버튼은 큰 창 틀(`.tl-group-modal`) 그대로다 (design-review).
 *   lists   [{ key, title, items }] 보이는 것 · 보이지 않는 것
 *   message { text, role } — 한 줄 자리를 늘 비워 둬 글이 떠도 창이 움직이지 않는다
 *   actions [{ key, label, primary, pending, disabled, onClick }]
 */
export default function ReportShareModal({ title, description, closeLabel, onClose, lists, message, actions, busy }) {
  return (
    <ModalShell
      className="my-report-share"
      title={title}
      titleId="my-report-share-title"
      description={description}
      closeLabel={closeLabel}
      onClose={onClose}
      busy={busy}
      zIndex={1100}
      testId="my-report-share"
      footer={actions.map((a) => (
        <Button
          key={a.key}
          className={`tl-group-modal-btn tl-group-modal-btn-${a.primary ? 'primary' : 'secondary'}`}
          pending={a.pending}
          disabled={a.disabled}
          onClick={a.onClick}
        >
          {a.label}
        </Button>
      ))}
    >
      <div className="my-report-share-cols">
        {lists.map((l) => (
          <div key={l.key} className="mgr-report-goal-overall">
            <h4 className="mgr-report-subtitle">{l.title}</h4>
            <ul>
              {l.items.map((x) => (
                <li key={x}>{x}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="my-report-share-message" role={message?.role ?? 'status'}>{message?.text}</div>
    </ModalShell>
  );
}
