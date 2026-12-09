/**
 * EvalRichParts — 문장 조각 배열을 그린다. 문자열은 그대로, `{ strong }` 은 진하게(시안 `.tone-secondary text-xs-semibold`).
 * 배열이 아니면 받은 값을 그대로 돌려준다. (2026-12-09 EvalPeerApprovalCanvas 에서 파일당 부품 하나로 뗌)
 */
export default function EvalRichParts({ parts }) {
  if (!Array.isArray(parts)) return parts ?? null;
  return parts.map((p, i) => (typeof p === 'string' ? p : <strong key={i}>{p.strong}</strong>));
}
