import { forwardRef, useState } from 'react';
import Icon from '../shared/Icon.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { ChevronDownGlyph, ChevronRightGlyph, CloseGlyph, DragHandleGlyph } from '../shared/lineIcons.jsx';
import { SUBHEADER_H, ROW_H, memberPalette } from './constants.js';
import useTimelineData from './useTimelineData.js';
import { isEnterKey } from '../shared/enterKey.js';
import { ganttEmptyState } from './ganttEmptyState.js';
import { layoutGanttRows } from './ganttLanes.js';
import { useTimelineLabels } from './timelineLabels.js';

function GroupHeader({ group, collapsed, onToggleCollapse, onAddMember, onRemoveGroup, onRenameGroup }) {
  const L = useTimelineLabels();
  const [editing, setEditing] = useState(false);
  const commitRename = (value) => {
    setEditing(false);
    const trimmed = value.trim();
    // 빈값·동일값이면 무시 (pivit-specs renameGroup 정책).
    if (trimmed && trimmed !== group.label) onRenameGroup?.(group.id, trimmed);
  };
  return (
    <div
      className="tl-group-header"
      style={{ height: SUBHEADER_H }}
      data-tl-group={group.id}
    >
      <div className="tl-group-header-label">
        {onToggleCollapse && (
          <button
            type="button"
            className={`tl-group-header-collapse${collapsed ? ' is-collapsed' : ''}`}
            aria-label={collapsed ? L.groupExpand : L.groupCollapse}
            aria-expanded={!collapsed}
            title={collapsed ? L.expand : L.collapse}
            onClick={() => onToggleCollapse(group.id)}
          >
            <ChevronDownGlyph size={10} strokeWidth={3} />
          </button>
        )}
        {editing ? (
          <input
            className="tl-group-header-edit"
            defaultValue={group.label}
            autoFocus
            aria-label={L.groupName}
            onBlur={(e) => commitRename(e.target.value)}
            onKeyDown={(e) => {
              if (isEnterKey(e)) commitRename(e.currentTarget.value);
              else if (e.key === 'Escape') setEditing(false);
            }}
          />
        ) : (
          <Tooltip content={onRenameGroup ? L.groupRename : undefined}>
            <span
              className={`tl-group-header-name${onRenameGroup ? ' is-editable' : ''}`}
              onClick={onRenameGroup ? () => setEditing(true) : undefined}
            >
              {group.label}
            </span>
          </Tooltip>
        )}
        <span className="tl-group-header-count">{group.memberIds.length}</span>
        {/* 조직도 연결 그룹 표시와 안내 (pivit-work PW-1689). 생김새는 디자이너 카드(PW-1690)가 정할
            때까지 기존 딱지 부품으로 자리만 잡는다 — badge: { label, hint },
            notice: { label, hint, onAction? } (onAction 이 있으면 눌러서 다시 시도). */}
        {group.badge && (
          <StatusBadge tone="info" className="intg-pill" title={group.badge.hint}>
            {group.badge.label}
          </StatusBadge>
        )}
        {group.notice && (
          <StatusBadge
            tone="warning"
            className="intg-pill"
            title={group.notice.hint}
            {...(group.notice.onAction
              ? { as: 'button', type: 'button', onClick: group.notice.onAction }
              : null)}
          >
            {group.notice.label}
          </StatusBadge>
        )}
      </div>
      <div className="tl-group-header-actions">
        {onRemoveGroup && !group.isDefault && (
          <button
            type="button"
            className="tl-group-header-remove"
            aria-label={L.groupDelete}
            title={L.groupDelete}
            onClick={() => onRemoveGroup(group.id)}
          >
            <CloseGlyph size={12} strokeWidth={3} />
          </button>
        )}
        <button
          type="button"
          className="tl-group-header-add"
          aria-label={L.memberAdd}
          onClick={() => onAddMember?.(group.id)}
        >
          <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
            <path d="M6 2.5v7M2.5 6h7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
          </svg>
        </button>
      </div>
    </div>
  );
}

function MemberRow({ member, groupId, idx, filteredIdx, hidden, rowH = ROW_H, canRemove, onMouseDown, onDetail, onRemove }) {
  const L = useTimelineLabels();
  return (
    <div
      className="tl-member-row"
      style={{ height: rowH, ...(hidden ? { display: 'none' } : null) }}
      data-tl-member={member.id}
      data-tl-group={groupId}
      data-tl-filtered-idx={filteredIdx}
      onMouseDown={(e) => {
        // Left button only
        if (e.button !== 0) return;
        // Avoid stealing clicks meant for the arrow button etc.
        if (e.target.closest('button')) return;
        onMouseDown(e, member, groupId, idx);
      }}
    >
      <div className="tl-drag-handle" aria-hidden="true">
        <DragHandleGlyph />
      </div>
      <div className="tl-member-avatar">
        {/* draggable=false prevents the native image drag from swallowing
            the mousedown that would otherwise start our custom drag */}
        <img src={member.photo} alt={member.name} draggable={false} />
      </div>
      <div className="tl-member-info">
        <div className="tl-member-name">{member.name}</div>
        <div className="tl-member-title">{member.title}</div>
      </div>
      <div className="tl-member-actions">
        {canRemove && (
          <button
            type="button"
            className="tl-member-remove"
            aria-label={L.memberRemove(member.name)}
            title={L.memberRemoveTitle}
            onClick={() => onRemove?.(groupId, member.id)}
          >
            <CloseGlyph size={10} strokeWidth={3} />
          </button>
        )}
        <button
          type="button"
          className="tl-member-arrow"
          style={{ background: memberPalette(member).solid }}
          aria-label={L.memberDetail(member.name)}
          onClick={() => onDetail?.(member.id)}
        >
          <ChevronRightGlyph size={10} strokeWidth={3} color="#fff" />
        </button>
      </div>
    </div>
  );
}

function PlaceholderRow({ groupId, index, rowH = ROW_H }) {
  return (
    <div
      className="tl-member-placeholder-wrap"
      style={{ height: rowH }}
      data-tl-group={groupId}
      data-tl-index={index}
    >
      <div className="tl-member-placeholder" />
    </div>
  );
}

function BottomButtons({ icons, baseUrl, onAddGroup, onAddInternalMember, onAddExternalMember }) {
  const L = useTimelineLabels();
  return (
    <div className="tl-left-bottom-inner">
      <button type="button" className="tl-btn-group-add" onClick={onAddGroup}>
        <span className="tl-btn-group-add-icon">
          <Icon src={icons.plus} size={14} color="var(--text-tertiary)" baseUrl={baseUrl} />
        </span>
        <span>{L.addGroup}</span>
      </button>
      <button type="button" className="tl-btn-add-member" onClick={onAddInternalMember}>
        <Icon src="/icons-solid/user-circle.svg" size={20} color="var(--colors-foreground-fgTertiary)" baseUrl={baseUrl} />
        <span>{L.addInternal}</span>
      </button>
      <button type="button" className="tl-btn-add-member" onClick={onAddExternalMember}>
        <Icon src="/icons-solid/user-plus-01.svg" size={20} color="var(--colors-foreground-fgTertiary)" baseUrl={baseUrl} />
        <span>{L.addExternal}</span>
      </button>
    </div>
  );
}

const NameColumn = forwardRef(function NameColumn(
  {
    icons,
    baseUrl,
    contentRef,
    groups,
    dragState,
    dragOver,
    onStartDrag,
    onAddGroup,
    onAddInternalMember,
    onAddExternalMember,
    onGroupAddMember,
    onMemberDetail,
    onRemoveGroup,
    onRenameGroup,
    onRemoveMember,
    currentUserId,
    collapsedGroups,
    onToggleCollapse,
    emptyGroupText,
    emptyTeamText,
    // 받아 두지 않은 기간에 기록이 있는 사람 id (PW-3140) — 팀 안내 판정에서 «기록 있음»으로 센다.
    teamRecordMemberIds,
    targetDate,
  },
  ref
) {
  const L = useTimelineLabels();
  const { members, meetings, snippets } = useTimelineData();
  // 그룹 안 사람 모두가 기록이 없으면 사람 행 아래에 팀 안내 한 줄 (PW-2403) — TimelineGrid 도 같은 판정으로 빈 줄을 넣는다.
  const teamEmptyGroupIds = emptyTeamText
    ? ganttEmptyState({ groups, members, snippets, meetings, targetDate, recordMemberIds: teamRecordMemberIds }).teamEmptyGroupIds
    : null;
  // 한 사람 행의 높이 — 시간이 겹치는 기록을 위아래 단으로 나눈 만큼 오른쪽 그리드 행과 같이 높아진다 (PW-3564 · 정책서 §5-E B).
  // 계산은 TimelineGrid 와 같은 함수·같은 입력이라 좌우 높이가 맞는다. 겹침이 없는 행은 ROW_H 그대로.
  const laneRows = [];
  const seenLaneRow = new Set();
  groups.forEach((g) => {
    if (collapsedGroups?.has(g.id)) return;
    g.memberIds.forEach((mid) => {
      if (seenLaneRow.has(mid) || !members.some((x) => x.id === mid)) return;
      seenLaneRow.add(mid);
      laneRows.push({ memberId: mid });
    });
  });
  const lanes = layoutGanttRows({
    rows: laneRows,
    meetings: (meetings || []).filter((mt) => mt.date === targetDate),
    snippets: (snippets || []).filter((s) => s.date === targetDate && typeof s.hour === 'number'),
  });
  // The dragged member is rendered with display:none so it collapses out of
  // layout (other rows shift up). The placeholder is inserted at dragOver.index
  // in FILTERED space (index ignores the dragged row).
  const flatRows = [];
  groups.forEach((g) => {
    const collapsed = !!collapsedGroups?.has(g.id);
    flatRows.push({ type: 'groupHeader', group: g, collapsed });

    // 접힌 그룹은 멤버 행/플레이스홀더를 건너뛴다. TimelineGrid 도 동일하게
    // 건너뛰므로 좌우 Y 좌표(스크롤 미러·미팅 블록)가 계속 동기화된다.
    if (collapsed) return;

    const sourceIdx = dragState
      ? g.memberIds.indexOf(dragState.member.id)
      : -1;
    const visibleCount =
      sourceIdx >= 0 ? g.memberIds.length - 1 : g.memberIds.length;

    g.memberIds.forEach((mid, idx) => {
      const isDragged = dragState && mid === dragState.member.id;

      let filteredIdx = idx;
      if (sourceIdx >= 0 && idx > sourceIdx) filteredIdx = idx - 1;

      // Insert placeholder BEFORE this row (in filtered space)?
      if (
        !isDragged &&
        dragOver &&
        dragOver.groupId === g.id &&
        dragOver.index === filteredIdx
      ) {
        flatRows.push({
          type: 'placeholder',
          groupId: g.id,
          index: filteredIdx,
          key: `ph-${g.id}-${filteredIdx}`,
        });
      }

      const m = members.find((x) => x.id === mid);
      if (m) {
        flatRows.push({
          type: 'member',
          member: m,
          groupId: g.id,
          groupIsDefault: !!g.isDefault,
          idx,
          filteredIdx: isDragged ? -1 : filteredIdx,
          hidden: isDragged,
        });
      }
    });

    // 직접 만든 그룹이 비었으면 안내 한 줄 (PW-1513) — 끌어 놓는 중에 이 그룹을 겨누면 자리 표시가 대신한다.
    // TimelineGrid 도 같은 조건으로 빈 줄을 하나 넣어 좌우 Y 좌표를 맞춘다.
    if (
      emptyGroupText &&
      !g.isDefault &&
      g.memberIds.length === 0 &&
      !(dragOver && dragOver.groupId === g.id)
    ) {
      flatRows.push({ type: 'empty', groupId: g.id, key: `empty-${g.id}` });
    }
    if (teamEmptyGroupIds?.has(g.id)) {
      flatRows.push({ type: 'teamEmpty', groupId: g.id, key: `team-empty-${g.id}` });
    }

    // Placeholder at the END of this group?
    if (
      dragOver &&
      dragOver.groupId === g.id &&
      dragOver.index >= visibleCount
    ) {
      flatRows.push({
        type: 'placeholder',
        groupId: g.id,
        index: visibleCount,
        key: `ph-${g.id}-end`,
      });
    }
  });

  return (
    <div className="tl-left">
      <div className="tl-left-header">{L.nameHeader}</div>
      {/* tl-left-mid: 자체 스크롤 없음 (overflow:hidden). 내부의
          tl-left-mid-content 가 transform: translateY 로 이동해 오른쪽
          scrollTop 을 mirror 한다. wheel 이벤트는 부모에서 native
          addEventListener(passive:false) 로 잡아 오른쪽 scrollTop 으로
          forward 한다. */}
      <div className="tl-left-mid" ref={ref}>
        <div className="tl-left-mid-content" ref={contentRef}>
          {flatRows.map((r) => {
            if (r.type === 'groupHeader') {
              return (
                <GroupHeader
                  key={`g-${r.group.id}`}
                  group={r.group}
                  collapsed={r.collapsed}
                  onToggleCollapse={onToggleCollapse}
                  onAddMember={onGroupAddMember}
                  onRemoveGroup={onRemoveGroup}
                  onRenameGroup={onRenameGroup}
                />
              );
            }
            if (r.type === 'empty') {
              return (
                <div
                  key={r.key}
                  className="tl-member-row tl-group-empty"
                  style={{ height: ROW_H }}
                  data-tl-group={r.groupId}
                  data-tl-index={0}
                >
                  <span className="tl-member-title">{emptyGroupText}</span>
                </div>
              );
            }
            if (r.type === 'teamEmpty') {
              return (
                <div
                  key={r.key}
                  className="tl-member-row tl-group-empty"
                  style={{ height: ROW_H }}
                >
                  <span className="tl-member-title">{emptyTeamText}</span>
                </div>
              );
            }
            if (r.type === 'placeholder') {
              return (
                <PlaceholderRow
                  key={r.key}
                  groupId={r.groupId}
                  index={r.index}
                  // 끌린 행은 사라지고 그 자리에 자리 표시가 들어간다 — 끌린 사람 행 높이(단 수)와 같아야 오른쪽 격자와 안 어긋난다.
                  rowH={dragState ? (lanes.get(dragState.member.id)?.height ?? ROW_H) : ROW_H}
                />
              );
            }
            // member row — 디폴트 그룹의 본인(ME)만 제거 버튼 미노출
            // (pivit-specs v3.6: 사용자 그룹의 ME 는 제거 가능).
            const canRemove =
              !!onRemoveMember &&
              !(r.groupIsDefault && r.member.id === currentUserId);
            return (
              <MemberRow
                key={`m-${r.groupId}-${r.idx}-${r.member.id}`}
                member={r.member}
                groupId={r.groupId}
                idx={r.idx}
                filteredIdx={r.filteredIdx}
                hidden={r.hidden}
                rowH={lanes.get(r.member.id)?.height ?? ROW_H}
                canRemove={canRemove}
                onMouseDown={onStartDrag}
                onDetail={onMemberDetail}
                onRemove={onRemoveMember}
              />
            );
          })}
        </div>
      </div>
      <div className="tl-left-bottom">
        <BottomButtons
          icons={icons}
          baseUrl={baseUrl}
          onAddGroup={onAddGroup}
          onAddInternalMember={onAddInternalMember}
          onAddExternalMember={onAddExternalMember}
        />
      </div>
    </div>
  );
});

export default NameColumn;
