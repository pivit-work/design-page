/**
 * 성과평가 대시보드 표가 큰 조직(직원 1,000명 · 팀 100개 이상)에서도 한 화면에 머물게 하는 공통 값
 * (2026-12-09 사용자 결정 «어드민은 직원 1,000명 · 팀 100개 이상 기준»).
 *
 * 줄이 DASH_BIG_ROWS 를 넘는 표는 ① 높이를 자르고 칸 안에서 스크롤하며(머리 줄은 위에 붙는다) ② 머리에 찾기 칸을 둔다.
 * 그보다 적은 표는 예전과 똑같이 그린다(틀 없음 · 찾기 칸 없음).
 */
export const DASH_BIG_ROWS = 12;
export const DASH_TABLE_MAX_HEIGHT = 560;

/** RosterTable 에 펼쳐 넣는 스크롤 속성 — 줄 수(거르기 전 전체)로 정한다. */
export function dashTableScroll(total) {
  return total > DASH_BIG_ROWS ? { scroll: 'both', maxHeight: DASH_TABLE_MAX_HEIGHT } : { scroll: 'none' };
}

/** 찾기 칸 글자로 줄을 거른다. `textOf(row)` 가 찾을 글자를 준다. */
export function dashFilter(rows, query, textOf) {
  const q = String(query ?? '').trim().toLowerCase();
  return q ? rows.filter((r) => String(textOf(r) ?? '').toLowerCase().includes(q)) : rows;
}

/** 이름을 `max` 개까지만 잇고 나머지는 «외 N명»(`moreText`, `{n}` = 남은 수)으로 줄인다. */
export function dashFoldNames(names, max, moreText) {
  if (names.length <= max) return names.join(', ');
  return `${names.slice(0, max).join(', ')} ${String(moreText).split('{n}').join(String(names.length - max))}`;
}
