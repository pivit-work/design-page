import React from 'react';

export const PositionsContext = React.createContext();
export const ModalContext = React.createContext();
export const MoveContext = React.createContext();
export const DragContext = React.createContext();
// 접힘 상태 — { isCollapsed(nodeId), toggleCollapse(nodeId) }.
// OrgNode 가 재귀 렌더라 prop 으로 내리면 전 depth 를 관통해야 해서 context 로 둔다.
export const CollapseContext = React.createContext(null);
// 카드 값 덧씌우기 — { [member.id]: { workHours, attendance, … } }. 조직도 데이터(orgData)를 새로 짓지 않고
// 카드 몇 칸만 바꿀 때 쓴다(pivit-work PW-2210 — 근무시간 저장 직후). orgData 가 새 객체면 캔버스가 첫 화면 위치로 돌아간다.
export const MemberPatchContext = React.createContext(null);
// 사람 목록을 아직 못 받은 조직의 자리 — (node) => ReactNode | null. 호스트가 펼친 조직의 사람을 그때 받을 때
// «불러오는 중» · 실패 줄을 그 조직 카드 아래 사람 자리에 그린다(pivit-work PW-1137). 없으면 아무것도 안 그린다.
export const NodeStatusContext = React.createContext(null);
// 주소로 지목한 사람(pivit-work PW-1137 · pivit-specs org-chart-public-card-spec §9-0) — 그 사람 카드 id. 카드가 테두리로 강조된다.
// 없으면(null) 강조가 없다 — 지금과 같다.
export const FocusedMemberContext = React.createContext(null);
