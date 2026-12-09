import Avatar from '../shared/Avatar.jsx';
import ModalShell from '../shared/ModalShell.jsx';

/**
 * 하향 리뷰 › 팀원 셀프 리뷰 전체 보기 창 (2026-12-09 시안 design-agent `downward-review.html` data-modal="self-review").
 *
 * 근거 칸 «팀원 셀프 리뷰 [전체 보기]»가 연다. 읽기만 하는 창이라 푸터가 없다(닫기 X · Esc · 막 누르기 = 닫기).
 * 머리(사람 원 + «{이름}님의 셀프 리뷰» + 한 줄 설명)는 본문 안에 그린다.
 *
 * Props
 *   name        팀원 이름 — 사람 원 글자와 제목에 쓴다
 *   sub         제목 아래 한 줄(«Engineering · Backend Engineer · 작성 참고용 (전체 보기)»)
 *   rows        [{ key, label, text }] — 항목 이름(굵게) + 본인이 쓴 글
 *   labels      { title: '{name}님의 셀프 리뷰', close: '닫기' } 덮기
 *   onClose
 */
const DEFAULT_LABELS = {
  title: '{name}님의 셀프 리뷰',
  close: '닫기',
};

export default function EvalLeaderSelfReviewModal({ name = '', sub, rows = [], labels, onClose }) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const title = L.title.split('{name}').join(name);
  return (
    <ModalShell
      ariaLabel={title}
      closeLabel={L.close}
      onClose={onClose}
      onSubmit={(e) => e?.preventDefault?.()}
      footer={null}
      className="evc-shell"
      testId="evl-self-review-modal"
    >
      <div className="evlr-self-modal-body">
        <div className="evlr-self-modal-who">
          <Avatar name={name} text={name.slice(0, 1)} size={32} color="var(--text-secondary)" />
          <div className="evlr-self-modal-titles">
            <h3 className="evlr-self-modal-title">{title}</h3>
            {sub ? <p className="evlr-self-modal-sub">{sub}</p> : null}
          </div>
        </div>
        <dl className="evlr-self-modal-dl">
          {rows.map((r) => (
            <div className="evlr-self-modal-row" key={r.key ?? r.label} data-testid="evl-self-review-row">
              <dt>{r.label}</dt>
              <dd>{r.text}</dd>
            </div>
          ))}
        </dl>
      </div>
    </ModalShell>
  );
}
