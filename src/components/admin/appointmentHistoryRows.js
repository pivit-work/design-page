/**
 * 발령 이력 줄을 만든다 — 대량 발령 한 번(같은 묶음 id·같은 유형)을 «전체 N명» 한 줄로 접는다
 * (org-snapshot-spec §4). 묶음 id 가 없는 옛 기록과 한 명짜리 묶음은 사람 줄 그대로다.
 * 접은 줄은 맨 앞 기록의 자리에 놓이고 `members` 에 사람 기록을 담는다.
 */
export function groupHistoryRows(records, labels) {
  const byKey = new Map();
  for (const r of records) {
    if (r.mode !== 'bulk' || !r.batchId) continue;
    const key = `${r.batchId}|${r.typeKey ?? ''}`;
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(r);
  }
  const placed = new Set();
  const out = [];
  for (const r of records) {
    const key = r.mode === 'bulk' && r.batchId ? `${r.batchId}|${r.typeKey ?? ''}` : null;
    const members = key ? byKey.get(key) : null;
    if (!members || members.length < 2) { out.push(r); continue; }
    if (placed.has(key)) continue;
    placed.add(key);
    const reasons = new Set(members.map((m) => m.reason || ''));
    out.push({
      ...r,
      id: `batch:${key}`,
      name: String(labels?.historyBulkAll ?? '').replace('{count}', String(members.length)),
      members,
      // 사유가 사람마다 다르면 묶음 줄에는 싣지 않는다 — 사람 칸에 남는다(CSV).
      reason: reasons.size === 1 ? r.reason : '',
      scheduled: members.some((m) => m.scheduled),
      // 묶음 안에 승인 대기 사람이 있으면 «승인 대기 N» 칩이 이 줄을 남긴다(PW-2597)
      approvalPending: members.some((m) => m.approvalPending),
      // «승인» 블록은 사람마다다 — 묶음 줄이 첫 사람 것을 물려받으면 버튼이 묶음 번호(batch:…)로 서버에 간다(pivit-work PW-2597)
      approvalBlock: undefined,
      applyFailure: undefined,
      // 배지도 첫 사람 것을 물려받지 않는다 — 기다리는 사람이 있으면 그 사람의 «승인 대기»·«승인자 없음»,
      // 끝난 표시(«거절»·«승인 없이 확정»·«취소»)는 모두 같을 때만 묶음 줄에 싣는다(사람마다 다르면 상세에서 본다)
      approvalBadge: members.find((m) => m.approvalPending && m.approvalBadge)?.approvalBadge,
      approvalOutcome: members.every((m) => m.approvalOutcome && m.approvalOutcome === members[0].approvalOutcome)
        ? members[0].approvalOutcome
        : undefined,
    });
  }
  return out;
}
