import Avatar from '../shared/Avatar.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { LockIcon } from './evalIcons.jsx';

/**
 * 하향 리뷰 › 동료 리뷰 원문 창 (2026-12-09 시안 design-agent `downward-review.html` data-modal="peer-original").
 *
 * 근거 칸 동료 이름 버튼(«원본 보기 →»)이 연다 — 그 작성자 버튼에 묶인 답만. 읽기만 하는 창이라 푸터가 없다.
 * 머리(사람 원 · 이름 · 직무 · «동료 리뷰 원문» 딱지)는 본문 안에 그린다. 제출일·출처 줄은 원본에 값이 없어 그리지 않는다.
 *
 * Props
 *   name · role     작성자 이름 · 직무
 *   rows            [{ key, label, text }] — 항목 이름(굵게) + 원문
 *   secret          { text } | null — «비밀 코멘트 (피평가자 비공개)» 상자. 볼 수 없으면 null
 *   labels          아래 DEFAULT_LABELS 덮기
 *   onClose
 */
const DEFAULT_LABELS = {
  badge: '동료 리뷰 원문',
  secretTitle: '비밀 코멘트 (피평가자 비공개)',
  close: '닫기',
};

export default function EvalLeaderPeerOriginalModal({ name = '', role, rows = [], secret = null, labels, onClose }) {
  const L = { ...DEFAULT_LABELS, ...labels };
  return (
    <ModalShell
      ariaLabel={name}
      closeLabel={L.close}
      onClose={onClose}
      onSubmit={(e) => e?.preventDefault?.()}
      footer={null}
      className="evc-shell"
      testId="evl-peer-original-modal"
    >
      <div className="evlr-self-modal-body">
        <div className="evlr-self-modal-who">
          <Avatar
            name={name}
            text={[...name][0]}
            size={32}
            style={{ fontSize: 'var(--font-size-text-sm)' }}
            className="evlr-initial-avatar"
          />
          <div className="evlr-self-modal-titles">
            <h3 className="evlr-self-modal-title">{name}</h3>
            {role ? <p className="evlr-self-modal-sub">{role}</p> : null}
          </div>
          <StatusBadge tone="neutral" className="evlr-peer-modal-badge">{L.badge}</StatusBadge>
        </div>
        <dl className="evlr-self-modal-dl">
          {rows.map((r) => (
            <div className="evlr-self-modal-row" key={r.key ?? r.label} data-testid="evl-peer-original-row">
              <dt>{r.label}</dt>
              <dd>{r.text}</dd>
            </div>
          ))}
        </dl>
        {secret?.text ? (
          <div className="evlr-self-modal-row" data-testid="evl-peer-original-secret">
            <span className="evlr-peer-modal-secret">
              <LockIcon size={16} />
              {L.secretTitle}
            </span>
            <p className="evlr-self-modal-text">{secret.text}</p>
          </div>
        ) : null}
      </div>
    </ModalShell>
  );
}
