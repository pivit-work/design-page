/** 상위 KR 묶음(미니맵 `groups`)에서 걸 수 있는 KR 만 — 실제 id(`krId`)가 있는 줄. `gi` 는 묶음 차례. */
export function parentKrCandidates(groups) {
  return (groups ?? []).flatMap((group, gi) =>
    (group.krs ?? [])
      .filter((k) => k.krId)
      .map((k) => ({ krId: k.krId, no: k.id, title: k.title, group: group.title, gi })),
  );
}
