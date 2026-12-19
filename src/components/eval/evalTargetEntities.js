/**
 * 평가 사이클 «대상 법인» 계산 (pivit-work PW-3945 · spec-eval-cycle §4.1.1-O · HR 정책 §5.5.12).
 *
 * 사람은 «주 법인» 하나로만 가른다 — 겸직 법인은 보지 않고, 파견자는 주 법인 쪽이다. 주 법인은 후보가 들고 온다
 * (`candidate.legalEntity` = `{ id, name, shortName, color }`). 법인이 하나뿐인 회사의 후보에는 이 칸이 없다.
 */

export const ENTITY_AXIS = { key: 'legalEntity', labelKey: 'targetAxisLegalEntity' };

/** 트리 법인 줄의 초점 열쇠 — 조직 id 와 겹치지 않게 앞말을 붙인다. */
export const entityFocusId = (entityId) => `entity:${entityId}`;

/**
 * 지금 화면이 쓸 법인 정보 한 벌.
 *
 * - `on` 법인이 둘 이상인 회사인가. 목록이 아직 없으면(받는 중 · 실패) 후보가 법인을 들고 왔는지로 안다.
 * - `gone` 고른 법인이 모두 지워졌나 — «전체 법인»으로 본다(OE2). 목록을 받았을 때만 판정한다.
 * - `targetIds` 모집단을 좁힐 법인들. `null` 이면 좁히지 않는다.
 */
export function resolveTargetEntities({ legalEntities, loading, error, candidates, mode, ids }) {
  const known = !loading && !error;
  const byId = new Map();
  candidates.forEach((c) => {
    if (c.legalEntity && !byId.has(c.legalEntity.id)) byId.set(c.legalEntity.id, c.legalEntity);
  });
  const given = known ? (legalEntities?.list ?? []) : [];
  const on = known ? given.length > 1 : byId.size > 0;
  if (!on) {
    return { on: false, known, list: [], picked: [], gone: false, isAll: true, targetIds: null };
  }
  const list = known ? given : [...byId.values()];
  const valid = new Set(list.map((e) => e.id));
  const picked = known ? ids.filter((id) => valid.has(id)) : ids;
  const gone = known && mode === 'pick' && ids.length > 0 && picked.length === 0;
  const isAll = mode !== 'pick' || gone;
  return {
    on: true,
    known,
    list,
    picked,
    gone,
    isAll,
    targetIds: isAll ? null : new Set(picked),
  };
}

/** 주 법인이 대상 법인인 사람만. `keepIds` 는 오픈 뒤 이미 대상자인 사람 — 주 법인이 바뀌어도 빠지지 않는다(O-9). */
export function populationOf(candidates, targetIds, keepIds) {
  if (!targetIds) return candidates;
  return candidates.filter(
    (c) => (c.legalEntity && targetIds.has(c.legalEntity.id)) || keepIds?.has(c.id),
  );
}

/** 법인 → 주 법인 기준 인원. */
export function countByEntity(people) {
  return people.reduce((acc, c) => {
    const id = c.legalEntity?.id;
    if (id) acc[id] = (acc[id] ?? 0) + 1;
    return acc;
  }, {});
}
