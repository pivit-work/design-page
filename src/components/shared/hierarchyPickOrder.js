/**
 * 직책 · 직급 선택지를 펼칠 때의 차례 (pivit-work PW-3560 · field-options §4-4 ⑨).
 *
 * 저장 순번은 0 이 가장 낮고 클수록 높다. 앱이 넘기는 `gradeOptions` · `fieldOptions.jobLevel` 같은 배열은
 * 그 오름차순 그대로이고, 높낮이 판정(발령 승진 · 강등)과 사람 줄 세우기가 그 배열의 앞뒤를 읽는다.
 * 그래서 배열은 뒤집지 않고 **드롭다운 · 필터 · 조건 값 · 칩 목록을 그리는 자리에서만** 높은 자리부터 보인다.
 * 다른 축(직종 · 직군 · 직무 · 근무지 …)은 순번이 위계가 아니라 그대로다.
 *
 * pivit-work 앱 쪽 같은 규칙은 `frontend/src/lib/hierarchyPickOrder.ts`.
 */

const HIERARCHY_KEYS = new Set(['job_position', 'job_level', 'jobPosition', 'jobLevel']);

export function isHierarchyField(fieldKey) {
  return !!fieldKey && HIERARCHY_KEYS.has(fieldKey);
}

/** 선택지 배열(저장 순번 오름차순)을 펼칠 차례로 — 직책 · 직급이면 높은 자리가 위. 새 배열을 돌려준다. */
export function pickOrder(fieldKey, ascending) {
  const list = Array.isArray(ascending) ? [...ascending] : [];
  return isHierarchyField(fieldKey) ? list.reverse() : list;
}

/**
 * 순번 목록에 없는 값이 섞인 선택지(구성원이 가진 값을 모은 목록 등)를 높은 자리부터 —
 * `ascendingOrder` 는 저장 순번 오름차순 값 목록. 거기 없는 값은 뒤에 가나다순.
 */
export function highestFirst(items, ascendingOrder, valueOf = (item) => String(item)) {
  const rank = new Map((ascendingOrder || []).map((v, i) => [v, i]));
  return [...items].sort((a, b) => {
    const va = valueOf(a);
    const vb = valueOf(b);
    const ra = rank.get(va);
    const rb = rank.get(vb);
    if (ra !== undefined && rb !== undefined) return rb - ra;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return va.localeCompare(vb, 'ko');
  });
}
