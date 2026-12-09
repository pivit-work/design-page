/**
 * EvalPeerConfirmWho — 동료 리뷰어 확정 panel 모양의 사람 칸(머리글자 원 + 이름 + 직무, 시안 kit .person).
 * 스타일은 팀 평가 관리 공용 evts-*. (2026-12-09 EvalCyclePeerConfirmCanvas 에서 파일당 부품 하나로 뗌)
 * 동료리뷰어 승인(EvalPeerApprovalCanvas)도 같은 칸을 쓴다 — `initials` 를 주면 원 안 글자를 그것으로(없으면 이름 첫 글자).
 */
export default function EvalPeerConfirmWho({ name, job, initials }) {
  return (
    <span className="evts-who">
      <span className="evts-avatar" aria-hidden="true">
        {initials ?? String(name || '').slice(0, 1)}
      </span>
      <span className="evts-who-text">
        <span className="evts-name">{name}</span>
        {job ? <span className="evts-role">{job}</span> : null}
      </span>
    </span>
  );
}
