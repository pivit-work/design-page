import React, { useState, useRef, useCallback } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Icon from '../shared/Icon.jsx';
import Avatar from '../shared/Avatar.jsx';
import PhotoOr from './PhotoOr.jsx';
import { EntityBadge } from './EntityParts.jsx';
import { MEMBER_STATUSES } from './constants.js';
import { ModalContext, DragContext, MoveContext, MemberPatchContext, FocusedMemberContext } from './contexts.js';
import { usePositions, useDrag } from './hooks.js';
import assetUrl from '../shared/assetUrl.js';
import { useOrgLabels } from './orgchart-labels.jsx';

// `rowOnly` — 사진·이름·배지 줄만 그린다(맨 위 회사 카드 안의 대표 · pivit-work PW-3874 · org-chart-public-card-spec §3-0
// «회사 카드에 대표 아바타·이름·대표 배지(클릭 = 퍼블릭 카드)»). 직급 줄·휴가·근무 시간·점수·재직 딱지는 누르면 열리는 퍼블릭 카드 몫.
// 미리 보기의 바뀐 칸 줄(changeLines)은 그 사람이 바뀌었다는 알림이라 그대로 둔다. 안 넘기면 지금과 같다.
export default function MemberCard({ member: rawMember, parentId, index, showWorkHours: showWorkHoursProp, showVacation: showVacationProp, showGrade: showGradeProp, editMode, adminMode: adminModeProp, baseUrl = '', onMemberClick, rowOnly = false, focusable = true }) {
  const showWorkHours = rowOnly ? false : showWorkHoursProp;
  const showVacation = rowOnly ? false : showVacationProp;
  const showGrade = rowOnly ? false : showGradeProp;
  const adminMode = rowOnly ? false : adminModeProp;
  // 캔버스가 받은 memberPatches 가 이 사람 몫을 갖고 있으면 그 칸만 덧씌운다 (OrgChartCanvas memberPatches)
  const patch = React.useContext(MemberPatchContext)?.[rawMember?.id];
  const member = patch ? { ...rawMember, ...patch } : rawMember;
  const memberId = `${parentId}_member_${index}`;
  // 호스트가 주소로 지목한 사람이면 테두리로 강조한다(OrgChartCanvas focusMember) — 지목이 없으면 아무 표시도 없다
  const focusedId = React.useContext(FocusedMemberContext);
  // `focusable={false}` — 겸직 자리에 한 번 더 선 카드. 지목 강조는 주 소속 자리의 카드만 받는다(정책 §5-1 · PW-4053)
  const isFocused = focusable && focusedId != null && rawMember?.id === focusedId;
  const L = useOrgLabels();
  const modalCtx = React.useContext(ModalContext);
  const openModal = onMemberClick || modalCtx?.openModal;
  const { positions, updatePosition } = usePositions();
  const { moveMember } = React.useContext(MoveContext);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const memberNodeRef = useRef(null);

  const { setDropTarget } = React.useContext(DragContext);

  const findDropTarget = useCallback((cardEl) => {
    if (!cardEl) return null;
    const allLists = document.querySelectorAll('.members-list');
    const cardRect = cardEl.getBoundingClientRect();
    const cardCenterX = cardRect.left + cardRect.width / 2;
    const cardCenterY = cardRect.top + cardRect.height / 2;

    let bestList = null;
    let bestDist = 150;

    allLists.forEach(list => {
      const listRect = list.getBoundingClientRect();
      const expandedTop = listRect.top - 40;
      const expandedBottom = listRect.bottom + 40;
      const listCenterX = listRect.left + listRect.width / 2;
      const dx = Math.abs(cardCenterX - listCenterX);
      const isVerticallyClose = cardCenterY >= expandedTop && cardCenterY <= expandedBottom;
      if (dx < bestDist && isVerticallyClose) {
        bestDist = dx;
        bestList = list;
      }
    });

    if (!bestList) return null;

    const targetOrgNode = bestList.closest('.org-node');
    const targetNodeId = targetOrgNode?.dataset.nodeId;
    if (!targetNodeId || targetNodeId === parentId) return null;

    const memberNodes = bestList.querySelectorAll(':scope > .member-node');
    let insertIdx = memberNodes.length;
    for (let i = 0; i < memberNodes.length; i++) {
      const mRect = memberNodes[i].getBoundingClientRect();
      if (cardCenterY < mRect.top + mRect.height / 2) {
        insertIdx = i;
        break;
      }
    }

    // 회사 카드 안으로 꺼낸 대표만큼 줄의 자리가 밀려 있다(OrgNode `data-index-offset` · PW-3874) — 사람 목록 자리로 되돌린다.
    return { targetNodeId, insertIndex: insertIdx + (Number(bestList.dataset.indexOffset) || 0) };
  }, [parentId]);

  const handleDragMove = useCallback((ev, pos) => {
    if (!editMode || Math.abs(pos.x) < 200) {
      setDropTarget(null);
      return;
    }
    const target = findDropTarget(memberNodeRef.current);
    setDropTarget(target);
  }, [editMode, findDropTarget, setDropTarget]);

  const handleDrop = useCallback((ev) => {
    setDropTarget(null);
    if (!editMode) return;
    const pos = positions[memberId] || { x: 0, y: 0 };
    if (Math.abs(pos.x) < 200) return;

    const target = findDropTarget(memberNodeRef.current);
    if (!target) return;

    moveMember(parentId, index, target.targetNodeId, target.insertIndex);
    updatePosition(memberId, { x: 0, y: 0 });
  }, [memberId, parentId, index, positions, moveMember, updatePosition, findDropTarget, setDropTarget, editMode]);

  const { isDragging, onDown, style, didDragRef } = useDrag(memberId, handleDrop, handleDragMove);

  const handleMouseDown = (e) => {
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    // 회사 카드 안의 대표(rowOnly)는 끌지 않는다 — 끌면 카드 밖에 따로 선 대표가 남아 «카드는 하나다»가 깨진다(PW-3874).
    if (rowOnly) return;
    onDown(e);
  };

  const handleClick = (e) => {
    // 4px 넘게 끌었다가 누른 자리 가까이 돌아와 놓아도 끌기다 — 격자에 붙어 제자리로 돌아가도
    // 클릭으로 치지 않는다(§5.4-D «격자에 붙기» · PW-2009). 조직 카드(OrgNode)와 같은 판정.
    if (didDragRef.current) return;
    const dx = Math.abs(e.clientX - dragStartPos.current.x);
    const dy = Math.abs(e.clientY - dragStartPos.current.y);
    if (dx < 5 && dy < 5) {
      openModal(member);
    }
  };

  const status = member.statusColors || MEMBER_STATUSES[member.status] || MEMBER_STATUSES.working;
  // 상태 문구는 소비자 번역을 따른다(PW-705). 모르는 상태 코드는 «재직중» 으로 — 색과 같은 폴백.
  const statusLabel = member.statusLabel
    || member.statusColors?.label
    || L(`member.status.${MEMBER_STATUSES[member.status] ? member.status : 'working'}`);
  const pos = positions[memberId] || { x: 0, y: 0 };
  const absX = Math.abs(pos.x);
  // detach 히스테리시스: 200 을 넘어야 detach, 50 아래로 돌아와야 복귀.
  // 단위는 **캔버스 로컬 px**(카드 폭과 같은 좌표계)이라 배율과 무관하게
  // "카드 한 장 폭쯤 끌어냈으면 떼어낸 것" 으로 일정하게 판정된다(PW-248).
  // "Adjusting state while rendering" 패턴으로 state 로 관리 — ref 를
  // 렌더 중 읽는 안티패턴을 피한다.
  const [isDetached, setIsDetached] = useState(false);
  const targetDetached = !editMode
    ? false
    : isDetached
    ? absX > 50
    : absX > 200;
  if (targetDetached !== isDetached) setIsDetached(targetDetached);

  return (
    <div
      ref={memberNodeRef}
      className={`member-node ${isDragging ? 'member-dragging' : ''} ${isDetached ? 'member-detached' : ''}${member.changedHint ? ' is-asof-changed' : ''}${isFocused ? ' is-focused' : ''}`}
      data-member-id={member.id ?? undefined}
      data-focused={isFocused ? 'true' : undefined}
      data-detached={isDetached ? 'true' : undefined}
      // 지난 날짜 조직도(어드민 As Of · pivit-work PW-1998)에서 지금과 다른 사람 — 앰버 점선 + ▲,
      // 올리면 «현재: …». 명단의 변경 하이라이트와 같은 기준이다. 다른 화면은 이 값을 넘기지 않는다.
      title={member.changedHint || undefined}
      data-asof-changed={member.changedHint ? 'true' : undefined}
      data-self={member.isSelf ? 'true' : undefined}
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      style={{
        ...style,
        '--member-border-color': status.borderColor,
      }}
    >
      {showVacation && member.onVacation && <img src={assetUrl(baseUrl, 'vacation.png')} alt="" className="vacation-img" />}
      <div className="member-content">
        <div className="member-row">
          <div className="avatar-wrap">
            <PhotoOr src={member.avatar} className="avatar-sm" fallback={<Avatar name={member.name} size={32} className="avatar-sm" />} />
            <span className="online-dot" style={{ background: status.dotColor }} />
          </div>
          <span className="member-name">{member.name}</span>
          {member.changedHint && <span className="member-asof-mark" aria-hidden>▲</span>}
          {/* 겸직 단위에 한 번 더 그린 카드(As Of · 정책 E20) — 생김새는 조직도 «소속 칩»(`.modal-team-chip` — 무채색 · 11px), 이름 줄 안에서 꺾이거나 줄지 않는 것은 옆 직책 배지(`.role-badge`
              — nowrap · flex-shrink 0). 칩이 CSS 에서 뒤라 색·글씨는 칩이 이긴다. 새 CSS 를 칠하지 않는다(PW-840 딱지 검사). */}
          {member.concurrentLabel && <StatusBadge tone="neutral" className="role-badge modal-team-chip" data-testid="org-member-concurrent">{member.concurrentLabel}</StatusBadge>}
          {member.role && <StatusBadge className={`role-badge role-badge-${member.role.toLowerCase()}`}>{member.role}</StatusBadge>}
          {/* 주 법인 딱지 `{ shortName, color }` — 스쿼드 사람 줄과 같은 부품. 본사 사람이면 호출부가 넘기지 않는다(pivit-work PW-4053) */}
          {member.entityBadge && <EntityBadge entity={member.entityBadge} />}
          {/* 조직 구조상의 대표 1인. isCeo 만 근거로 삼는다 — 권한이 대표거나
              직책 문자열이 '대표'인 것만으로는 붙지 않는다. */}
          {member.isCeo && <StatusBadge className="role-badge role-badge-ceo">{member.ceoLabel || L('org.ceoBadge')}</StatusBadge>}
          {/* 로그인한 본인 표식. 문구는 소비 측이 로케일에 맞춰 넘긴다(selfLabel) —
              ceoLabel 과 같은 규약. 안 넘기면 한국어로 폴백한다. */}
          {member.isSelf && <StatusBadge className="role-badge role-badge-self">{member.selfLabel || L('org.selfBadge')}</StatusBadge>}
        </div>
        {showGrade && (member.grade || member.position) && (
          <div className="member-grade">
            {[member.grade, member.position].filter(Boolean).join(' · ')}
          </div>
        )}
        {/* 조직도 미리 보기의 바뀐 칸 줄 (pivit-work PW-2349 · org-snapshot-spec §6-5 «{칸} {이전} → {이후}» · «← {이전 소속}»).
            호출부가 줄 글자를 만들어 넘긴다(두 줄 + «외 N»). 없으면 그리지 않는다 — 직급 줄과 같은 글씨, 꼭 읽을 글이라 글자색만 secondary(휴가 줄과 같다 · PW-3243). */}
        {Array.isArray(member.changeLines) && member.changeLines.map((line, i) => (
          <div key={i} className="member-grade" style={{ color: 'var(--text-secondary)' }} data-testid="org-member-change-line">{line}</div>
        ))}
        {/* 휴가 한 줄 (pivit-work PW-3190 · 조직도 정본 §7 compact — «휴가 중» · «휴가 중 · 휴가 14:00–18:00» · «3일 후 휴가»). 호출부가 글자를 만들어 넘긴다.
            줄 모양은 위 바뀐 칸 줄과 같은 직급 줄, 꼭 읽을 글이라 글자색만 secondary. 없으면 그리지 않는다.
            vacationNoteTitle — 앞날 휴가의 기간 · 라벨(«12/3 – 12/3 · 휴가 10:00–12:00»)을 줄의 툴팁으로(TC-ORG-133 4 · 7) */}
        {showVacation && member.vacationNote && (
          <div className="member-grade" style={{ color: 'var(--text-secondary)' }} title={member.vacationNoteTitle || undefined} data-testid="org-member-vacation">{member.vacationNote}</div>
        )}
        {showWorkHours && member.workHours && (
          <>
            <div className="working-time-bar">
              <div className="active-bar" style={{ width: `${member.attendance || 0}%` }} />
            </div>
            <div className="working-time-info">
              <div className="working-time-left">
                <Icon src="/icons/clock-stopwatch.svg" size={14} color="#b1b6be" baseUrl={baseUrl} />
                <span>{member.attendance || 0}%</span>
              </div>
              <span className="working-time-right">{member.workHours}</span>
            </div>
          </>
        )}
        {adminMode && member.hcScore != null && (() => {
          const score = member.hcScore;
          // 색은 토큰(org_chart.css .hc-score-section.is-*) — hex 를 박으면 다크 모드에서도 라이트 색이 나왔다
          const tone = score >= 7 ? 'is-good' : score >= 5 ? 'is-warn' : 'is-bad';
          return (
            <div className={`hc-score-section ${tone}`}>
              <div className="hc-score-bar">
                <div className="hc-score-active" style={{ width: `${score * 10}%` }} />
              </div>
              <div className="hc-score-info">
                <Icon src="/icons/check-heart.svg" size={14} baseUrl={baseUrl} />
                <span>{score}</span>
              </div>
            </div>
          );
        })()}
      </div>
      {!rowOnly && <StatusBadge className="status-badge-member" style={{ background: status.badgeBg }}>{statusLabel}</StatusBadge>}
    </div>
  );
}
