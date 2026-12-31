import { ChevronDownIcon, ChevronRightIcon } from './evalIcons';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import { spanText } from '../shared/displayDay.js';

/**
 * 팀 피드백 목록의 조직별 · 프로젝트별 묶음 (pivit-work PW-3884 · screen-feedback-manager.policy §2.7).
 * 줄 모양은 목록(TeamListScreen)이 `renderRow(member, { tags, unitName })` 로 그대로 그린다.
 */

const OVERDUE_DAYS = 30;
const isOverdue = (m) => m.lastFeedbackAt != null && m.daysSince != null && m.daysSince >= OVERDUE_DAYS;

const dateOnly = (v) => (v ? String(v).slice(0, 10) : '');
function periodOf({ startDate, endDate }) {
  const [from, to] = [dateOnly(startDate), dateOnly(endDate)];
  return from || to ? spanText(from, to).trim() : '';
}

/** 묶음 안 사람 — 목록 정렬(members 순서)을 지키고, 목록에 없는 사람은 뺀다. */
function rowsOf(groupMembers, members, toRow) {
  const byId = new Map(groupMembers.map((g) => [g.id, g]));
  return members.filter((m) => byId.has(m.id)).map((m) => ({ member: m, ...toRow(byId.get(m.id), m) }));
}

function orgGroupsOf(team, members, L) {
  const groups = (team.orgGroups || []).map((g) => {
    const rows = rowsOf(g.members, members, (x) => ({
      isHead: x.isHead,
      tags: [x.isHead && L.tagUnitHead, x.isConcurrent && L.tagConcurrent].filter(Boolean),
    }));
    return {
      key: g.id,
      title: g.name,
      path: g.path === g.name ? '' : g.path,
      head: g.headName ? L.groupUnitHead.replace('{name}', () => g.headName) : '',
      rows: [...rows.filter((r) => r.isHead), ...rows.filter((r) => !r.isHead)],
    };
  });
  groups.push({
    key: 'direct',
    title: L.groupDirect,
    rows: rowsOf((team.directMemberIds || []).map((id) => ({ id })), members, () => ({ tags: [] })),
  });
  // 대표 목록에만 — 회사에만 붙은 사람(§2.7.3 «미배정», pivit-work PW-3884). 맨 끝, 직속 뒤.
  groups.push({
    key: 'unassigned',
    title: L.groupUnassigned,
    rows: rowsOf((team.unassignedMemberIds || []).map((id) => ({ id })), members, () => ({ tags: [] })),
  });
  return groups
    .filter((g) => g.rows.length > 0)
    .map((g) => ({ ...g, count: `${g.rows.length}${L.peopleSuffix}` }));
}

function projectGroupsOf(team, members, L) {
  const projects = (team.projectGroups || [])
    .map((g) => ({
      key: g.id,
      title: g.name,
      color: g.color,
      detail: [{ planned: L.projectPlanned, active: L.projectActive }[g.status], periodOf(g)].filter(Boolean).join(' · '),
      rows: rowsOf(g.members, members, (x, m) => ({ tags: x.isPo ? [L.tagPo] : [], unitName: m.unitName ?? m.department })),
    }))
    .filter((g) => g.rows.length > 0)
    .map((g) => ({ ...g, count: L.groupMyMembers.replace('{count}', g.rows.length) }));
  const placed = new Set(projects.flatMap((g) => g.rows.map((r) => r.member.id)));
  const rest = members.filter((m) => !placed.has(m.id));
  if (rest.length > 0) {
    projects.push({
      key: 'none',
      title: L.groupNoProject,
      count: `${rest.length}${L.peopleSuffix}`,
      rows: rest.map((m) => ({ member: m, tags: [], unitName: m.unitName ?? m.department })),
    });
  }
  return { groups: projects, noProject: placed.size === 0 };
}

function GroupHead({ group, open, onToggle, L, testId }) {
  const people = group.rows.map((r) => r.member);
  const counts = [
    { key: 'noFeedback', tone: 'is-danger', label: L.cardNoFeedback, n: people.filter((m) => m.lastFeedbackAt == null).length },
    { key: 'overdue', tone: 'is-warning', label: L.cardOverdue, n: people.filter(isOverdue).length },
    { key: 'requests', tone: 'is-progress', label: L.requestChip, n: people.reduce((sum, m) => sum + (m.pendingRequests || 0), 0) },
  ].filter((c) => c.n > 0);
  return (
    <button type="button" className="evfb-row-btn" aria-expanded={open} onClick={onToggle} data-testid={testId}>
      <span className="evfb-group-head">
        {open ? <ChevronDownIcon size={16} /> : <ChevronRightIcon size={16} />}
        {group.color && <span className="evfb-group-dot" style={{ background: group.color }} aria-hidden="true" />}
        <span className="evfb-group-name">{group.title}</span>
        {group.path && <span className="evfb-ellipsis">{group.path}</span>}
        {group.head && <span className="evfb-ellipsis">{group.head}</span>}
        {group.detail && <span className="evfb-group-fixed">{group.detail}</span>}
        <span className="evfb-group-fixed">{group.count}</span>
        {counts.map((c) => (
          <span key={c.key} className={`evfb-status ${c.tone}`}>{`${c.label} ${c.n}`}</span>
        ))}
      </span>
    </button>
  );
}

export function TeamViewSwitch({ view, onChange, L }) {
  return (
    <div className="evfb-view-switch">
      <SegmentedControl
        items={[
          { value: 'org', label: L.viewOrg, testId: 'fbmgr-view-org' },
          { value: 'project', label: L.viewProject, testId: 'fbmgr-view-project' },
        ]}
        value={view}
        onChange={onChange}
        ariaLabel={L.viewAria}
      />
    </div>
  );
}

/** @param {Record<string, boolean>} closed 접은 묶음 — 열쇠는 `보기:묶음` 이라 보기마다 따로다 */
export default function FeedbackTeamGroups({ view, team, members, L, closed, onToggle, renderRow }) {
  const { groups, noProject } = view === 'project'
    ? projectGroupsOf(team, members, L)
    : { groups: orgGroupsOf(team, members, L), noProject: false };
  return (
    <>
      {noProject && <p className="evfb-group-note" data-testid="fbmgr-no-project">{L.noProjectNote}</p>}
      {groups.map((g) => {
        const key = `${view}:${g.key}`;
        const open = !closed[key];
        return (
          <div key={key} className="evfb-group" data-testid={`fbmgr-group-${g.key}`}>
            <GroupHead group={g} open={open} onToggle={() => onToggle(key)} L={L} testId={`fbmgr-group-head-${g.key}`} />
            {open && g.rows.map(({ member, tags, unitName }) => renderRow(member, { tags, unitName }))}
          </div>
        );
      })}
    </>
  );
}
