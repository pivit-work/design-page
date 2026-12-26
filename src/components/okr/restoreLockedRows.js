/**
 * OKR 작성 창에서 뺀 저장된 줄 가운데 지울 수 없게 된 줄을 빼기 전 자리 · 내용으로 되돌린다 (pivit-work PW-4103).
 * 되돌릴 것이 없으면 받은 배열을 그대로 돌려준다.
 *
 * @param objectives 지금 창의 목표 줄
 * @param removed 뺀 줄 `{ objectives: [{ row, index }], krs: [{ row, index, objKey }] }` — 뺀 순서대로
 * @param locks 지울 수 없는 줄 `{ objectives: { [id]: 글 }, krs: { [id]: 글 } }`
 */
export default function restoreLockedRows(objectives, removed, locks) {
  let next = restoreInto(objectives, removed.objectives, locks.objectives);
  for (const objKey of new Set(removed.krs.map((r) => r.objKey))) {
    const target = next.find((o) => o.key === objKey);
    if (!target) continue;
    const krs = restoreInto(target.krs, removed.krs.filter((r) => r.objKey === objKey), locks.krs);
    if (krs !== target.krs) next = next.map((o) => (o === target ? { ...o, krs } : o));
  }
  return next;
}

// 나중에 뺀 것부터 모두 제자리에 넣어 본 뒤 지울 수 있는 줄만 다시 뺀다 — 자리 번호는 그 뒤에 뺀 줄까지 있을 때의 것이라,
// 되돌릴 줄만 넣으면 앞줄을 나중에 뺐을 때 한 칸 뒤로 밀린다(pivit-work PW-4297).
function restoreInto(list, removed, locks) {
  const back = removed.filter(({ row }) => locks?.[row.id] && !list.some((o) => o.id === row.id));
  if (back.length === 0) return list;
  const passing = new Set(removed.map(({ row }) => row).filter((row) => !back.some((r) => r.row === row)));
  let next = list;
  for (const { row, index } of [...removed].reverse()) {
    if (!next.includes(row)) next = insertAt(next, index, row);
  }
  return next.filter((row) => !passing.has(row) || list.includes(row));
}

function insertAt(list, index, row) {
  return [...list.slice(0, index), row, ...list.slice(index)];
}
