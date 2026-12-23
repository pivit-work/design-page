/**
 * OKR 작성 창에서 뺀 저장된 줄 가운데 지울 수 없게 된 줄을 빼기 전 자리 · 내용으로 되돌린다 (pivit-work PW-4103).
 * 되돌릴 것이 없으면 받은 배열을 그대로 돌려준다.
 *
 * @param objectives 지금 창의 목표 줄
 * @param removed 뺀 줄 `{ objectives: [{ row, index }], krs: [{ row, index, objKey }] }` — 뺀 순서대로
 * @param locks 지울 수 없는 줄 `{ objectives: { [id]: 글 }, krs: { [id]: 글 } }`
 */
export default function restoreLockedRows(objectives, removed, locks) {
  let next = objectives;
  // 나중에 뺀 것부터 — 빼던 순간의 자리 번호가 그대로 맞는다.
  for (const { row, index } of [...removed.objectives].reverse()) {
    if (!locks.objectives?.[row.id] || next.some((o) => o.id === row.id)) continue;
    next = insertAt(next, index, row);
  }
  for (const { row, index, objKey } of [...removed.krs].reverse()) {
    if (!locks.krs?.[row.id]) continue;
    const target = next.find((o) => o.key === objKey);
    if (!target || target.krs.some((k) => k.id === row.id)) continue;
    next = next.map((o) => (o === target ? { ...o, krs: insertAt(o.krs, index, row) } : o));
  }
  return next;
}

function insertAt(list, index, row) {
  return [...list.slice(0, index), row, ...list.slice(index)];
}
