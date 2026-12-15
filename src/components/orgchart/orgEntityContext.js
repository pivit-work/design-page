import { createContext, useContext } from 'react';

/**
 * 조직도 «법인»(pivit-work PW-3939 · 기획 screen-org-chart-entity.policy.md §1 · §4 · §5).
 *
 * 법인이 둘 이상인 회사에서만 소비자가 값을 넣는다 — 안 넣으면(기본값) 네 탭 모두 지금 모양 그대로다(정책 §1 «하나면 모든 자리가 없다»).
 * 캔버스마다 prop 을 하나씩 뚫지 않고, 탭 줄 · 툴바 · 스쿼드 보기들이 여기서 읽는다.
 *
 * - `showTab` — 탭 줄 넷째 «법인»
 * - `picker` — 네 탭 툴바 맨 왼쪽 «전체 법인 ▾»(소비자가 `EntityPicker` 로 그려 넘긴다)
 * - `badgeOf(personId)` — 사람 이름 뒤 법인 딱지 `{ shortName, color }` · 본사 사람은 `null`(§4)
 * - `mixOf(memberIds)` — 스쿼드의 법인별 인원 `[{ name, shortName, color, count }]`(많은 순) · «법인 N곳»은 둘 이상일 때만
 * - `dimOf(personId)` — 법인을 골랐을 때 다른 법인 사람을 흐리게(§5 스쿼드 .4)
 * - `openEntity(entityId)` — 조직도 트리 법인 노드를 누르면 그 법인을 고른 법인 탭으로(§3)
 * - `pickedCount(memberIds)` — 고른 법인 사람 수(«그 법인 m명 / 전체 n명») · 안 골랐으면 `null`
 * - `picked` — 고른 법인 `{ id, name, shortName, color }` · 안 골랐으면 `null`
 * - `entityOf(personId)` — 주 법인(본사 포함) `{ id, name, shortName, color }` · 리스트 «법인» 열
 */
export const OrgEntityContext = createContext(null);

export function useOrgEntity() {
  return useContext(OrgEntityContext);
}
