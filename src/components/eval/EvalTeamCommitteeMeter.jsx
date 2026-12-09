/**
 * EvalTeamCommitteeMeter — 캘리브레이션 위원회 대상자 상세의 달성률 막대 한 줄(라벨 · % · 막대).
 * `lead` 면 첫 줄(OKR 달성률)의 굵은 모양. 시안 design-agent screens/eval/team-committee.html «평가 상세».
 * (2026-12-09 EvalTeamCommitteeCanvas 에서 파일당 부품 하나로 뗌)
 */
export default function EvalTeamCommitteeMeter({ lead = false, label, rate }) {
  return (
    <div className={`evtcm-meter${lead ? ' is-lead' : ''}`}>
      <div className="evtcm-meter-head">
        <span>{label}</span>
        <span>{rate}%</span>
      </div>
      <div className="evtcm-bar">
        <span style={{ width: `${Math.max(0, Math.min(100, rate))}%` }} />
      </div>
    </div>
  );
}
