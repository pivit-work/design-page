/* 구성원 상세의 소속 팝업에서 고른 조직장 지정 · 해제 — 소속과 함께 들고 있다가 [발령] · [수정] 때 나간다 (pivit-work PW-3529).
   `leaders` = { assign: 새로 맡을 조직 id[], release: 내려놓을 조직 id[] } */

/** 고른 소속 안에서 실제로 바뀌는 것만 남긴다 — 소속에서 뺀 조직의 조직장은 서버가 함께 해제한다. 바뀌는 것이 없으면 `leaders` 를 뺀다 */
export function affiliationWithLeaders(pick, leaders, leadsNow) {
  const { leaders: _old, ...rest } = pick;
  const leads = new Set(leadsNow || []);
  const picked = new Set(rest.unitIds);
  const assign = (leaders?.assign ?? []).filter((id) => picked.has(id) && !leads.has(id));
  const release = (leaders?.release ?? []).filter((id) => picked.has(id) && leads.has(id));
  return assign.length || release.length ? { ...rest, leaders: { assign, release } } : rest;
}

/** 팝업이 그릴 «조직장» — 지금 맡은 조직에 아직 저장 전인 지정 · 해제를 얹는다 */
export function leadsAfter(leadsNow, leaders) {
  const released = new Set(leaders?.release ?? []);
  return [...new Set([...(leadsNow || []).filter((id) => !released.has(id)), ...(leaders?.assign ?? [])])];
}
