import StatusBadge from '../shared/StatusBadge.jsx';

/**
 * 하향 리뷰 › 구성원 이의가 있을 때 오른쪽 «제출한 리뷰» 읽기 전용 참조 칸
 * (2026-12-09 시안 design-agent `downward-review.html` data-measure="submitted-review").
 *
 * `EvalCycleLeaderCanvas` 의 `layout="form-first"` + `objection` 이 있을 때 이의 블록 오른쪽에 선다.
 * 위 묶음 = 최종 등급 딱지 + 낸 답(성과 · 역량 · 성장), 선 아래 묶음 = 위원회 전용 코멘트 · 승진 · 보상(볼 수 있을 때만).
 *
 * Props
 *   gradeLabel   최종 등급 이름(«충족»). 비면 그 줄을 그리지 않는다
 *   gradeTone    StatusBadge 뜻(기본 'success')
 *   rows         [{ key, label, text }] — 낸 답
 *   extraRows    [{ key, label, text }] — 선 아래 묶음
 *   labels       { grade: '최종 등급' } 덮기
 */
const DEFAULT_LABELS = { grade: '최종 등급' };

export default function EvalLeaderSubmittedReviewPanel({ gradeLabel, gradeTone = 'success', rows = [], extraRows = [], labels }) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const row = (r) => (
    <div className="evlr-sub-row" key={r.key ?? r.label}>
      <dt>{r.label}</dt>
      <dd>{r.text}</dd>
    </div>
  );
  return (
    <div className="evlr-sub-review" data-testid="evl-submitted-review">
      <dl className="evlr-sub-dl">
        {gradeLabel ? (
          <div className="evlr-sub-row">
            <dt>{L.grade}</dt>
            <dd>
              <StatusBadge tone={gradeTone} data-testid="evl-submitted-review-grade">{gradeLabel}</StatusBadge>
            </dd>
          </div>
        ) : null}
        {rows.map(row)}
      </dl>
      {extraRows.length > 0 && <dl className="evlr-sub-dl evlr-sub-dl-extra">{extraRows.map(row)}</dl>}
    </div>
  );
}
