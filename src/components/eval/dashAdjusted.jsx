/**
 * 리더 줄 «조정된 인원» 글 — 대시보드 시안 배치(EvalDashLeaderTab · EvalDashExecTab)가 같이 쓴다.
 *
 * 한쪽으로만 움직였으면 원본(dashboard-leader.html · dashboard-exec.html)대로 «▲ 2명» / «▼ 1명».
 * 올리고 내린 사람이 함께 있으면 순변화 하나로 줄이지 않는다(PW-3605 · 정책서 §6.C.2) — «3명 (▲2 · ▼1)».
 * 조정된 사람이 0명이면 null(칸을 비운다).
 */
export default function dashAdjusted(p, unit) {
  const up = p.calibUp ?? 0;
  const down = p.calibDown ?? 0;
  if (up + down === 0) return null;
  if (down === 0) return <span className="evd-up">▲ {up}{unit}</span>;
  if (up === 0) return <span className="evd-down">▼ {down}{unit}</span>;
  return (
    <>
      {up + down}
      {unit} (<span className="evd-up">▲{up}</span> · <span className="evd-down">▼{down}</span>)
    </>
  );
}
