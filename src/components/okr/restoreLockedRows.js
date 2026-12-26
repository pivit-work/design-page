/**
 * OKR 작성 창에서 뺀 저장된 줄 가운데 지울 수 없게 된 줄을 빼기 전 자리 · 내용으로 되돌린다 (pivit-work PW-4103).
 * 되돌릴 것이 없으면 받은 배열을 그대로 돌려준다.
 *
 * 자리는 순번이 아니라 뺄 때의 앞뒤 이웃(`keys`)으로 찾는다 — 순번은 그 앞에서 다른 줄을 빼거나 되돌리거나
 * 옮기면 어긋나고, 어긋난 자리는 «손으로 옮긴 순서»로 저장된다(pivit-work PW-4297).
 *
 * @param objectives 지금 창의 목표 줄
 * @param removed 뺀 줄 `{ objectives: [{ row, keys }], krs: [{ row, keys, objKey }] }` — 뺀 순서대로.
 *   `keys` 는 빼기 직전 그 목록의 줄 key 전부(뺀 줄 포함)
 * @param locks 지울 수 없는 줄 `{ objectives: { [id]: 글 }, krs: { [id]: 글 } }`
 */
export default function restoreLockedRows(objectives, removed, locks) {
  let next = objectives;
  // 나중에 뺀 것부터 — 같은 줄을 두 번 뺐으면 마지막 내용이 남는다.
  for (const { row, keys } of [...removed.objectives].reverse()) {
    if (!locks.objectives?.[row.id] || next.some((o) => o.id === row.id)) continue;
    next = putBack(next, row, keys);
  }
  for (const { row, keys, objKey } of [...removed.krs].reverse()) {
    if (!locks.krs?.[row.id]) continue;
    const target = next.find((o) => o.key === objKey);
    if (!target || target.krs.some((k) => k.id === row.id)) continue;
    next = next.map((o) => (o === target ? { ...o, krs: putBack(o.krs, row, keys) } : o));
  }
  return next;
}

// 남아 있는 가장 가까운 앞 이웃 바로 뒤, 없으면 가장 가까운 뒤 이웃 바로 앞.
function putBack(list, row, keys) {
  const at = keys.indexOf(row.key);
  const placeOf = (key) => list.findIndex((o) => o.key === key);
  const before = keys.slice(0, at).reverse().map(placeOf).find((i) => i >= 0);
  const after = keys.slice(at + 1).map(placeOf).find((i) => i >= 0);
  const index = before !== undefined ? before + 1 : after ?? list.length;
  return [...list.slice(0, index), row, ...list.slice(index)];
}
