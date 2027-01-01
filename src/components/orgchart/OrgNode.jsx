import React from 'react';
import DeptCard from './DeptCard.jsx';
import MemberCard from './MemberCard.jsx';
import { DragContext, CollapseContext, NodeStatusContext } from './contexts.js';
import { useDrag } from './hooks.js';
import { useOrgLabels } from './orgchart-labels.jsx';
import { useOrgEntity } from './orgEntityContext.js';

/** 리더인가 — 호스트가 `isLeader` 를 주면 그것, 아니면 직책 배지(DL·TL 같은 `role`)가 있는 사람. */
const isLeader = (m) => (m.isLeader !== undefined ? !!m.isLeader : Boolean(m.role));

/**
 * 「리더만」일 때 카드로 안 보이는 사람들을 직급별로 센 한 줄 — 「매니저 2명 · 사원 5명」.
 * 직급은 `grade`(없으면 `position`)이고, 둘 다 없으면 「직급 미정」 한 묶음이다. 처음 나온 순서대로 적는다.
 */
function gradeSummary(members, L) {
  const counts = new Map();
  for (const m of members) {
    const grade = m.grade || m.position || null;
    counts.set(grade, (counts.get(grade) || 0) + 1);
  }
  return formatGradeCounts([...counts].map(([grade, count]) => ({ grade, count })), L);
}

function formatGradeCounts(counts, L) {
  if (!counts.length) return null;
  return counts
    .map(({ grade, count }) => L('org.gradeCount', { grade: grade || L('org.gradeUnknown'), count }))
    .join(' · ');
}

/**
 * 「리더만」 한 줄을 호스트가 정해 줄 때(`node.membersSummary` · `node.directReportsSummary`).
 *  - `{ headcount: true }` 직급 구분 없이 그 칸 인원 전부(리더 포함) — 회사가 직급 표시를 끈 경우.
 *    「인원수만」과 같은 수다(pivit-specs org-chart-public-card-spec.md §3-B 2026-10-19).
 *  - `{ grades }` 직급별 인원수 `[{ grade, count }]` — 사람마다 직급 값이 없어도(본인이 숨김) 셀 수 있게
 *    서버가 센 수. `grade` 가 비면 「직급 미정」.
 * 없으면 사람 값으로 센다.
 */
function hostSummary(summary, members, L) {
  if (!summary) return undefined;
  if (summary.headcount) return members.length ? L('org.headcount', { count: members.length }) : null;
  if (Array.isArray(summary.grades)) return formatGradeCounts(summary.grades, L);
  return undefined;
}

/**
 * 보이는 정보의 양(density · Figma 17755:26846)에 맞춰 한 칸의 사람 목록을 가른다.
 *  - all     모두 카드.
 *  - leaders 리더만 카드, 나머지는 직급별 인원수 한 줄.
 *  - count   카드 없이 인원수 한 줄(「12명」).
 * 카드로 남는 사람은 원래 자리(index)를 지닌다 — 끌어 옮기기가 그 자리를 쓴다.
 */
function splitByDensity(members, density, L, leadersSummary) {
  const indexed = members.map((m, i) => ({ m, i }));
  if (density === 'count') {
    return { shown: [], summary: members.length ? L('org.headcount', { count: members.length }) : null };
  }
  if (density === 'leaders') {
    const rest = members.filter((m) => !isLeader(m));
    const fromHost = hostSummary(leadersSummary, members, L);
    return {
      shown: indexed.filter(({ m }) => isLeader(m)),
      summary: fromHost !== undefined ? fromHost : rest.length ? gradeSummary(rest, L) : null,
    };
  }
  return { shown: indexed, summary: null };
}

export default function OrgNode({ node, depth = 0, showWorkHours, showVacation, showGrade, editMode, adminMode, density = 'all', baseUrl = '', onMemberClick, inFaded = false }) {
  const L = useOrgLabels();
  // `node.faded` — 그 노드부터 아래 가지를 통째로 흐리게(pivit-work PW-4053 · 법인을 골랐을 때 다른 법인의 겸직 자리 .4 · 정책 §5-1).
  // 흐리게는 가지 맨 위에 한 번만 건다 — 카드마다 걸면 겹쳐서 더 흐려진다. 선은 data-faded 를 BezierConnectors 가 읽어 긋는다.
  // 이 가지는 겸직자만 세우므로 직급 요약 · 인원수 줄을 그리지 않는다(빠진 사람을 센 수로 읽힌다).
  const faded = inFaded || node.faded === true;
  const hasChildren = node.children && node.children.length > 0;
  // 조직 없이 이 카드의 주인(대표·조직장)에게 바로 보고하는 사람 — «직속» 칸(pivit-specs
  // spec-org-hierarchy-exceptions.md §3 D1~D6). 조직이 아니라 사람이라 계층 이름을 달지 않고,
  // 소속 인원(members)과 섞지 않는다. 연결선은 점선(BezierConnectors)이다.
  const directReports = Array.isArray(node.directReports) ? node.directReports : [];
  // 멤버만 있는 팀/파트 카드도 접을 수 있다 — 시안(17501:19709)에서 파트 카드가
  // 멤버 리스트를 접는다. 접힘은 멤버·하위 조직을 함께 숨긴다.
  // `memberCount` — 호스트가 사람 목록을 펼칠 때 받는 경우(pivit-work PW-1137) 아직 안 받은 조직도 접기 배지를 단다.
  // 안 주면 지금처럼 받은 사람 수로 정한다.
  // 맨 위 회사 카드의 대표(들) — 카드 «안»에 지정한 차례대로 선다(pivit-work PW-3874 · org-chart-public-card-spec §3-0
  // 2026-09-07 개정 «회사 카드에 대표 아바타·이름·대표 배지 … 카드는 하나다» · 12-09 덧붙임 공동대표 «한 카드 안에 나란히»).
  // 호스트가 회사 칸 사람 목록 맨 앞에 대표들을 지정한 차례대로 싣는다 — 그 앞쪽 대표만 꺼낸다. 회사 카드가 아니면 꺼내지 않는다.
  const allMembers = node.members || [];
  let cardCeoCount = 0;
  if (node.level === 'company') {
    while (cardCeoCount < allMembers.length && allMembers[cardCeoCount].isCeo) cardCeoCount++;
  }
  const cardCeos = allMembers.slice(0, cardCeoCount);
  const listMembers = node.members ? allMembers.slice(cardCeoCount) : null;
  const hasBelow = hasChildren || (listMembers && listMembers.length > 0) || node.memberCount > 0;
  const { isDragging, onDown, style, didDragRef } = useDrag(node.id);
  const { dropTarget } = React.useContext(DragContext);
  const isDropTarget = dropTarget && dropTarget.targetNodeId === node.id;

  // 대표 직속 조직(isStaff)은 회사 카드 바로 아래 자식에서만 뜻이 있다 — 최상위 조직
  // 줄에 세우지 않고 회사 카드 아래 세로선의 «곁가지»로 뺀다(pivit-specs
  // org-chart-public-card-spec.md §5.6). 하위 조직의 값은 무시한다.
  const staffChildren = depth === 0 && hasChildren ? node.children.filter((c) => c.isStaff) : [];
  const lineChildren = hasChildren ? (depth === 0 ? node.children.filter((c) => !c.isStaff) : node.children) : [];

  // 접기/펼치기. context 가 없으면(단독 사용) 항상 펼친 상태로 동작한다.
  const collapse = React.useContext(CollapseContext);
  const entityCtx = useOrgEntity();
  const isCollapsed = hasBelow && !!collapse?.isCollapsed(node.id);
  const onDeptClick = () => {
    // 카드를 끌어 옮긴 직후에도 click 이 뒤따라 온다 — 그건 토글이 아니다.
    if (didDragRef.current) return;
    // 법인 노드는 누르면 그 법인을 고른 법인 탭(정책 §3) — 접기는 아래 토글 단추로
    if (node.level === 'entity' && entityCtx?.openEntity && node.legalEntity) {
      entityCtx.openEntity(node.legalEntity.id);
      return;
    }
    if (!hasBelow || !collapse) return;
    collapse.toggleCollapse(node.id);
  };

  const renderChild = (child) => (
    <OrgNode node={child} depth={depth + 1} showWorkHours={showWorkHours} showVacation={showVacation} showGrade={showGrade} editMode={editMode} adminMode={adminMode} density={density} baseUrl={baseUrl} onMemberClick={onMemberClick} inFaded={faded} />
  );

  // 사람 목록을 아직 못 받은 조직 — 호스트가 주는 «불러오는 중» · 실패 줄을 사람 자리에 그린다(없으면 null).
  const renderNodeStatus = React.useContext(NodeStatusContext);
  const nodeStatus = renderNodeStatus ? renderNodeStatus(node) : null;
  // 카드 줄 자리(index)는 원래 사람 목록의 자리다 — 끌어 옮기기가 그 자리를 쓴다.
  const split = listMembers ? splitByDensity(listMembers, density, L, node.membersSummary) : null;
  const members = split ? { ...split, summary: faded ? null : split.summary, shown: split.shown.map(({ m, i }) => ({ m, i: i + cardCeoCount })) } : null;
  const renderMember = ({ m, i }) => (
    <React.Fragment key={`${node.id}_${m.name}_${i}`}>
      {isDropTarget && dropTarget.insertIndex === i && (
        <div className="drop-indicator" />
      )}
      <MemberCard member={m} parentId={node.id} index={i} showWorkHours={showWorkHours} showVacation={showVacation} showGrade={showGrade} editMode={editMode} adminMode={adminMode} baseUrl={baseUrl} onMemberClick={onMemberClick} focusable={!faded} />
    </React.Fragment>
  );
  const directs = splitByDensity(directReports, density, L, node.directReportsSummary);

  return (
    <div
      className={`org-node ${hasChildren ? 'has-children' : ''} ${isDragging ? 'org-node-dragging' : ''}${faded && !inFaded ? ' oe-dim' : ''}`}
      data-node-id={node.id}
      data-faded={faded ? 'true' : undefined}
      style={style}
    >
      <DeptCard
        node={node}
        unitHead={density === 'count' ? undefined : node.unitHead}
        onMouseDown={onDown}
        onClick={onDeptClick}
        isDragging={isDragging}
        isCollapsible={hasBelow && !!collapse}
        isCollapsed={isCollapsed}
        onToggle={() => collapse?.toggleCollapse(node.id)}
      >
        {cardCeos.length > 0 && (
          // 대표를 누르면 그 사람의 퍼블릭 카드 — 회사 카드 접기로 번지지 않게 누름은 여기서 멈춘다. 끌기는 막지 않는다:
          // 대표 자리를 잡고 끌면 회사 카드가 통째로 끌린다(§5.4-B «끌 수 있는 카드 | 회사 루트 카드» · 대표 한 사람은 끌리지 않는다 — MemberCard rowOnly).
          // 대표 사이는 구분선뿐이고 연결선이 없다(서로의 상급자가 아니다). 보고선은 회사 카드 한 장에서 나간다(BezierConnectors).
          <div className="company-ceo-row" data-testid="org-ceo-card" onClick={(e) => e.stopPropagation()}>
            {cardCeos.map((m, i) => (
              <MemberCard key={`${node.id}_ceo_${m.id ?? i}`} member={m} parentId={`${node.id}__ceo`} index={i} showWorkHours={showWorkHours} showVacation={showVacation} showGrade={showGrade} editMode={false} adminMode={adminMode} baseUrl={baseUrl} onMemberClick={onMemberClick} rowOnly />
            ))}
          </div>
        )}
      </DeptCard>
      {nodeStatus != null && !isCollapsed && (
        <div className="members-list" data-testid="org-node-status">{nodeStatus}</div>
      )}
      {members && !isCollapsed && (members.shown.length > 0 || members.summary || isDropTarget) && (
        <div className={`members-list ${isDropTarget ? 'drop-target' : ''}`} data-index-offset={cardCeoCount || undefined}>
          {members.shown.map(renderMember)}
          {isDropTarget && dropTarget.insertIndex >= allMembers.length && (
            <div className="drop-indicator" />
          )}
          {members.summary && (
            <div className="members-summary" data-testid="org-members-summary">{members.summary}</div>
          )}
        </div>
      )}
      {directReports.length > 0 && !isCollapsed && (
        <div className="direct-slot" data-testid="org-direct-slot">
          <div className="direct-slot-label">{node.directReportsLabel || L('org.directSlot', { count: directReports.length })}</div>
          {directs.shown.map(({ m, i }) => (
            <MemberCard key={`${node.id}_direct_${m.id ?? i}`} member={m} parentId={`${node.id}__direct`} index={i} showWorkHours={showWorkHours} showVacation={showVacation} showGrade={showGrade} editMode={false} adminMode={adminMode} baseUrl={baseUrl} onMemberClick={onMemberClick} />
          ))}
          {/* 「인원수만」에서는 머리 문구가 이미 수를 말한다 — 같은 수를 두 번 적지 않는다. */}
          {directs.summary && density !== 'count' && (
            <div className="members-summary" data-testid="org-members-summary">{directs.summary}</div>
          )}
        </div>
      )}
      {!node.members && isDropTarget && (
        <div className={`members-list drop-target`}>
          <div className="drop-indicator" />
        </div>
      )}
      {/* 곁가지 블록은 폭 0 이다 — 회사 카드가 조직도 가운데에 그대로 남고, 조직마다 세로선에서
          오른쪽으로 뻗어 위아래로 선다. 높이는 흐름에 남아 최상위 조직 줄을 아래로 민다.
          세로선·가지 선은 BezierConnectors 가 긋는다. */}
      {staffChildren.length > 0 && !isCollapsed && (
        <div className="staff-branches">
          {staffChildren.map((child) => (
            <div key={child.id} className="staff-branch">
              {renderChild(child)}
            </div>
          ))}
        </div>
      )}
      {lineChildren.length > 0 && !isCollapsed && (
        <div className="children-row">
          {lineChildren.map((child) => (
            <div key={child.id} className="child-branch">
              {renderChild(child)}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
