/**
 * «한눈에» 무대에서 사람을 끌어 놓을 때의 판정 — 정책서 screen-org-chart-squad.policy.md §5-7-A (pivit-work PW-3890).
 * 화면에 있는 값으로만 가른다. 저장할 때는 서버가 다시 판정한다.
 */

/** 참여 자격 스쿼드(arch-data-model §2-7) — 주 스쿼드 → 유일 소속 → 둘 이상이면 고르기 → 없으면 빈 목록. 서버 `resolveViaSquad` 와 같은 규칙 */
export function viaSquadOptions(memberSquadIds, linked) {
  const mine = linked.filter((l) => memberSquadIds.has(l.squadId));
  const primary = mine.find((l) => l.isPrimary);
  return (primary ? [primary] : mine).map((l) => l.squadId);
}

/** 놓기 목록의 프로젝트 — 완료는 빼고, 이 스쿼드가 주 스쿼드인 것 먼저 · 나머지 이름순 */
export function dropProjects(squad) {
  return (squad?.projects || [])
    .filter((p) => p.status !== 'done')
    .sort((a, b) => Number(!!b.isPrimary) - Number(!!a.isPrimary) || a.name.localeCompare(b.name, 'ko'));
}

/** 스쿼드 · TF 판에 놓을 수 있나 — reason: already(이미 배정) · forbidden(③ 배정 권한 없음) */
export function judgeSquadDrop(squad, userId, canAssignSquad) {
  if ((squad.members || []).some((m) => m.userId === userId)) return { ok: false, reason: 'already' };
  if (!canAssignSquad(squad.id, userId)) return { ok: false, reason: 'forbidden' };
  return { ok: true, reason: null };
}

/**
 * 판 `squad` 의 프로젝트 줄에 놓을 수 있나 — reason: assigned(배정됨) · forbidden(프로젝트 인원 배정 권한 없음) · needSquad(스쿼드 배정 필요).
 * options = 고를 수 있는 참여 자격 스쿼드(하나면 그것으로 정해진다) · withSquad = 놓은 판에도 함께 배정한다
 */
export function judgeProjectDrop({ project, squad, userId, squads, canAssignSquad }) {
  const no = (reason) => ({ ok: false, reason, options: [], withSquad: false });
  // 원장을 열 수 없는 프로젝트는 저장도 안 된다 — 누가 배정돼 있는지도 안 온다
  if (project.canOpen === false) return no('forbidden');
  if ((project.assignedMemberIds || []).includes(userId)) return no('assigned');
  const linked = project.linkedSquads || [];
  const canAssignVia = (id) => !!linked.find((l) => l.squadId === id)?.canAssign;
  const mine = new Set(squads.filter((s) => (s.members || []).some((m) => m.userId === userId)).map((s) => s.id));
  const options = viaSquadOptions(mine, linked);
  if (options.length === 0) {
    if (!canAssignVia(squad.id)) return no('forbidden');
    if (!canAssignSquad(squad.id, userId)) return no('needSquad');
    return { ok: true, reason: null, options: [squad.id], withSquad: true };
  }
  const allowed = options.filter(canAssignVia);
  if (allowed.length === 0) return no('forbidden');
  return { ok: true, reason: null, options: allowed, withSquad: false };
}

/** 점에서 선분까지 거리 — 기둥(발치 ~ 꼭대기)을 화면에서 24px 폭으로 집게 한다 */
export function distToSegment(px, py, [ax, ay], [bx, by]) {
  const dx = bx - ax; const dy = by - ay;
  const len = dx * dx + dy * dy;
  const t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}

/** 가장자리 자동 이동 — 안쪽 `edge` px 에 들면 그쪽으로. 무대 밖이면 움직이지 않는다 */
export function edgeScroll(x, y, r, edge = 40, max = 14) {
  if (x < r.left || x > r.right || y < r.top || y > r.bottom) return [0, 0];
  const pull = (lo, hi) => (lo < edge ? -Math.ceil(((edge - lo) / edge) * max) : hi < edge ? Math.ceil(((edge - hi) / edge) * max) : 0);
  return [pull(x - r.left, r.right - x), pull(y - r.top, r.bottom - y)];
}
