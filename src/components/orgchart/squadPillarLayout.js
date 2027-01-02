/**
 * 스쿼드 «한눈에» 기둥 무대의 자리 계산 (pivit-work PW-2616 · 기획 screen-org-chart-squad.policy.md §5-7
 * «리소스 표현 후보» 행 v3.49 임시 적용). 화면 부품과 떼어 둔 순수 함수다 — 같은 입력이면 같은 자리가 나온다.
 *
 * 사람 = 기둥. 기둥 높이 = 그 배정의 «개인 캐파 사용»(분모 = 그 사람의 시간 100). 겸임이면 조직도 쪽에서는
 * 조각이 쌓인 한 기둥이고 스쿼드 쪽에서는 조각이 스쿼드마다 선다 — 조각 높이의 합이 원래 높이다.
 * 스쿼드 판 아래에는 트라이브·그룹(PW-2599 «스쿼드 계층») 받침이, 팀 판 아래에는 회사 바로 아래 조직 받침이 선다.
 */
import { isCapacityUnset, isCountedStatus, plannedTotalPct } from './squad-constants.js';

export const PILLAR = {
  cos: Math.cos(Math.PI / 6), sin: 0.5,
  cell: 30, half: 10, rad: 12, plateT: 10, stepT: 9, lane: 34, pad: 14,
  heightPerPct: 0.62,
  unsetH: 14, noneH: 2.5, minH: 6,
};
export const PILLAR_FAMILIES = ['dev', 'design', 'pm', 'biz', 'ops'];
/** 직군 색 — 블록·띠·범례에 쓴다. 디자인 토큰(info · role · brand · warning · sub)이다. */
export const PILLAR_FAMILY_COLOR = {
  dev: 'var(--utility-blue-500)', design: 'var(--utility-purple-500)', pm: 'var(--utility-brand-500)',
  biz: 'var(--utility-orange-500)', ops: 'var(--utility-gray-500)', none: 'var(--text-quaternary)',
};
export const PILLAR_ZOOM_MIN = 0.2;
export const PILLAR_ZOOM_MAX = 2.5;
/** 이 크기(px) 아래로 작아진 일반 이름은 접는다 — 읽히지 않는다(카드 본문 «7px 아래로 내려가면»). */
export const PILLAR_MIN_NAME_PX = 7;
export const PILLAR_OVER = 100;
/** 멀리서 볼 때 이름표를 키우는 상한 — 이름표는 배율 1~이 값 사이로 커진다. */
export const PILLAR_TAG_SCALE_MAX = 1.45;
/** 일반 이름표에 싣는 글자 수 상한 — 넘으면 앞 글자 + «…»(온전한 이름은 마우스 올림 카드·찾기에 있다). */
export const PILLAR_NAME_MAX = 8;
export const shortName = (name) => {
  // 앱이 이름 뒤에 « · 표시»를 붙여 넘기면(AX 조직도 핵심 포지션 등) 이름만 줄이고 뒤 표시는 남긴다 — 줄이면 표시가 통째로 사라진다
  const str = String(name || '');
  const cut = str.indexOf(' · ');
  const head = cut < 0 ? str : str.slice(0, cut);
  const ch = [...head];
  const short = ch.length > PILLAR_NAME_MAX ? `${ch.slice(0, PILLAR_NAME_MAX - 1).join('')}…` : ch.join('');
  return cut < 0 ? short : short + str.slice(cut);
};
const nameTagW = (len) => len * 10.2 + 4;
/** 이름 앞 별 그림(person.stars — 'full' 핵심인재 · 'open' 핵심 포지션 · pivit-work PW-3920)이 차지하는 폭. size = 이름 글자 크기 */
export const starsW = (stars, size) => (stars?.length ? stars.length * (size + 1) + 2 : 0);

const { cos: COS, sin: SIN } = PILLAR;
export const pillarIso = (x, y, z = 0) => [(x - y) * COS, (x + y) * SIN - z];
/** 기본 카메라 기울기 — 수평에서 올려다본 각(라디안). 이 각에서 `pillarIso` 와 같은 그림이 된다 */
export const PILLAR_PITCH0 = Math.asin(1 / Math.sqrt(3));
export const PILLAR_PITCH_MIN = 0.3;
export const PILLAR_PITCH_MAX = 1.4;

/**
 * 카메라 각도에 맞춘 투영 — 바닥을 원점 둘레로 yaw 만큼 돌리고, 기울기 pitch 로 내려다본다.
 * 기본값(yaw 0 · pitch PILLAR_PITCH0)이면 `pillarIso` 와 같다. 배치(판·기둥 자리)는 각도와 무관하다 — 보는 각만 바뀐다.
 * up(0~1) — 판 밑 이름을 바닥에서 일으켜 세운 정도(정면 보기 · pivit-work PW-3639). 그림의 투영은 바꾸지 않고 `plateLabelFrame` 만 읽는다.
 * @returns {{ yaw, pitch, iso: (x, y, z?) => [sx, sy], kz: number, ux: [number, number], uy: [number, number],
 *   depth: (x, y) => number, ground: (sx, sy) => [x, y] }}
 *   kz = 높이 1 이 화면에서 차지하는 길이 · ux/uy = 바닥 x·y 축 한 칸의 화면 방향 · depth = 클수록 카메라에 가깝다 ·
 *   ground = 화면 점이 가리키는 바닥(z = 0) 자리
 */
export function pillarProjector(yaw = 0, pitch = PILLAR_PITCH0, up = 0) {
  const c = Math.cos(yaw); const s = Math.sin(yaw);
  const ky = COS * Math.sin(pitch);
  const kz = Math.sqrt(1.5) * Math.cos(pitch);
  const ax = (c - s) * COS; const bx = -(s + c) * COS;
  const ay = (c + s) * ky; const by = (c - s) * ky;
  const det = ax * by - bx * ay;
  return {
    yaw, pitch, up, kz, ux: [ax, ay], uy: [bx, by],
    iso: (x, y, z = 0) => [ax * x + bx * y, ay * x + by * y - z * kz],
    depth: (x, y) => (c + s) * x + (c - s) * y,
    ground: (sx, sy) => [(sx * by - bx * sy) / det, (ax * sy - ay * sx) / det],
  };
}
export const PILLAR_PROJ0 = pillarProjector();

/**
 * 2D(위에서 내려다본 평면) 카메라 — 바로 위에서 내려다보고(pitch ≈ 90°), 바닥 x 축이 화면 가로와 나란하게 돌린다(yaw −45°).
 * 판은 반듯한 사각형, 판 이름은 똑바로 선 글자가 된다. 정확히 90° 면 3D 카메라의 위쪽 방향이 정해지지 않아 조금 덜 세운다
 */
export const PILLAR_TOP_YAW = -Math.PI / 4;
export const PILLAR_TOP_PITCH = Math.PI / 2 - 0.002;
/**
 * 정면 보기(pivit-work PW-3639 · 정책 §5-7 «정면 보기») — 바닥 x 축이 화면 가로와 나란한 좌우 각. 2D 와 같은 좌우 각이고 기울기는 그대로 둔다.
 * 기획서의 «정면 0°»가 이 각이다(이 투영의 yaw 0 은 기본 비스듬한 각).
 */
export const PILLAR_FRONT_YAW = PILLAR_TOP_YAW;

/**
 * 판 밑 이름(판 이름 · 받침 이름)의 자리와 모양 — 바닥 자리(lx, ly)와 글자 좌표를 화면으로 옮기는 2×2 행렬 m.
 * 평소엔 바닥에 누운 글자(가로 = 바닥 x 축 · 세로 = 바닥 y 축). 카메라를 돌려 x 축이 화면 왼쪽을 향하면 글자가 뒤집히므로
 * 맞은편 가장자리로 옮겨 반 바퀴 돌린다. proj.up 만큼 화면과 나란히 선 글자로 옮긴다 — 크기 · 모양은 기본 각의 글자와 같다(배율 1 ·
 * 정책 «글자 크기는 그대로»). 선 글자는 제 판 앞변에 붙여 앞줄 판까지의 자리를 다 쓴다.
 * «PlateLabel» 과 «plateLabelBoxes» 가 함께 쓴다(그림 · 자리 재기가 같아야 한다).
 * @param fit  fitPlateLabel 결과(v0 = 글자 위 끝)
 */
export function plateLabelFrame(n, proj = PILLAR_PROJ0, fit = null) {
  const flip = proj.ux[0] < 0;
  const sg = flip ? -1 : 1;
  const [lx, ly] = flip ? proj.iso(n.ax + n.w - 2, n.ay - 5, n.z) : proj.iso(n.ax + 2, n.ay + n.d + 5, n.z);
  const floor = [sg * proj.ux[0], sg * proj.ux[1], sg * proj.uy[0], sg * proj.uy[1]];
  const up = Math.min(1, Math.max(0, proj.up || 0));
  if (!up) return { lx, ly, m: floor };
  const edge = proj.iso(n.ax + 2, n.ay + n.d, n.z)[1];
  const stand = [1, 0, 0, 1];
  return { lx, ly: ly + (edge - (fit?.v0 ?? 0) - ly) * up, m: floor.map((v, i) => v + (stand[i] - v) * up) };
}

/** 그림의 한 점(viewBox 좌표)이 가리키는 자리 — 그 점에 보이는 판의 윗면, 판이 없으면 바닥. 정면으로 도는 축으로 쓴다(PW-3639) */
export function pillarPivotAt(nodes, proj, sx, sy) {
  let best = null;
  nodes.forEach((n) => {
    if (n.ax == null || n.kind === 'root' || (best && best[2] >= n.top)) return;
    const [x, y] = proj.ground(sx, sy + n.top * proj.kz);
    if (x >= n.ax && x <= n.ax + n.w && y >= n.ay && y <= n.ay + n.d) best = [x, y, n.top];
  });
  return best || [...proj.ground(sx, sy), 0];
}

/**
 * 축(pivot)이 무대(w×h) 가운데에 오는 스크롤 — 그림이 무대보다 작거나 축이 그림 끝에 가까워 스크롤이 모자라면 둘레에 빈 여백(slack)을 붙인다.
 * 위 여백은 떠 있는 줄(barsH) 높이 이상, 아래 여백은 무대가 창 아래로 나간 만큼(belowH) 이상이다(확대 단추와 같다).
 * 여백은 pillarSlack 이 센다 — view = 막대를 빼지 않은 무대 크기, bar = 막대 두께.
 */
export function pillarHoldScroll(vb, proj, pivot, z, w, h, barsH = 0, belowH = 0, view = { w, h }, bar = 0) {
  const [gx, gy] = proj.iso(...pivot);
  const sx = (gx - Math.round(vb.x)) * z - w / 2; const sy = (gy - Math.round(vb.y)) * z - h / 2;
  const slack = pillarSlack([{ sx, sy, W: Math.round(vb.w * z), H: Math.round(vb.h * z) }], view, bar, barsH, belowH);
  return { slack, x: slack.l + sx, y: slack.t + sy };
}
/**
 * 창(머리 줄)이 접히고 펴지며 무대가 dy 만큼 옮겨질 때 그림을 되돌릴 길이 — 평소엔 dy 그대로(그림은 화면 제자리 · 기획 §5.1).
 * 정면에서는 접히며 올라온 무대 아래 끝에 맨 아래 판 이름이 잘려(pivit-work PW-3639), 그림이 무대에 다 들어가는 크기일 때만 아래 끝까지만 되돌린다.
 * give = 앞서 덜 되돌린 길이 — 펼 때 그만큼 돌려줘 처음 자리로 온다. kept = 이번에 되돌린 길이 — 무대보다 더 올린 그림은 음수.
 * 접기 전부터 아래가 잘려 있던 그림도 다 들어가는 크기가 되면 더 올린다(기울기 ↓ 뒤 접으면 267명 회사에서 이름이 16px 잘렸다).
 * 한 걸음에 접힌 길이(dy)만큼까지만 — 많이 끌어 둔 그림이 한꺼번에 튀거나, 펴도 처음 자리로 못 오지 않게. 더 올린 만큼은 펼 때 함께 돌려준다.
 * @param {{ picBottom: number, picH: number, viewBottom: number, viewH: number }} m  지금 화면의 그림 아래 끝 · 높이, 보이는 무대 아래 끝 · 단추 줄을 뺀 높이
 * @returns {{ dy: number, give: number, kept: number }}
 */
export function pillarFoldShift(dy, m, { give = 0, kept = 0 } = {}) {
  let use = dy;
  if (dy < 0) use = dy + Math.min(give, Math.min(give, -dy) + Math.min(Math.max(0, -kept), -dy)); // 펼 때는 창이 낮아져 «다 들어가는 크기»가 아니게 되어도 돌려준다
  else if (m.picH <= m.viewH) use = Math.max(-Math.max(0, kept) - dy, Math.min(dy, m.viewBottom - m.picBottom));
  return { dy: use, give: give + dy - use, kept: kept + use };
}
/** 높이가 화면에서 거의 사라진 각(위에서 내려다봄) — 기둥 대신 윗면 + 캐파 숫자로 그린다 */
export const isFlatProj = (proj) => proj.kz < 0.05;
/** 평면 그림에서 이름표가 서는 자리 — 기둥 윗면(사각 반 폭 10 · 리드 원기둥 고리 반지름 약 17) 위 끝에서 조금 띄운다 */
const flatTagGap = (tk, side) => ((side === 'squad' ? tk.lead : tk.head) ? 19 : 13);
/** 사람 이름표 밑점(화면 자리) — 3D 는 기둥 꼭대기, 평면은 윗면 위 끝 */
export function pillarTagAnchor(tk, side, proj = PILLAR_PROJ0) {
  const q = side === 'squad' ? tk.S : tk.O;
  return isFlatProj(proj) ? proj.iso(q.x, q.y - flatTagGap(tk, side), q.z) : proj.iso(q.x, q.y, q.z + tk.h);
}

/**
 * 기둥이 화면에서 차지하는 상자(가운데 x · 위 top · 폭 w · 높이 h) — 이름표가 이름표 없는 기둥을 통째로 덮는지 잴 때 쓴다(PW-3864).
 * 기둥 모양은 SquadPillarStage «Pillar» 처럼 기본 투영(pillarIso)으로 그리고, 3D 무대(ghost)에서는 세로를 kz 로 눌러 기둥 자리
 * (proj.iso)에 옮긴다 — 지금 카메라 투영으로 꼭짓점을 내면 윗면이 1.2px 낮게 잡혀 덮인 기둥을 놓쳤다(로컬 확인 PW-3864 16).
 * 평면은 윗면 동그라미(지름 = 리드 40 · 그 밖 26).
 */
export function pillarScreenBox(tk, side, proj = PILLAR_PROJ0, kz = 1) {
  const q = side === 'squad' ? tk.S : tk.O;
  const lead = side === 'squad' ? tk.lead : tk.head;
  const [ox, oy] = proj.iso(q.x, q.y, q.z);
  if (isFlatProj(proj)) {
    const r = lead ? 20 : 13;
    return { key: tk.key, x: ox, top: oy - r, w: r * 2, h: r * 2, order: q.x + q.y, z: q.z, pid: tk.x?.id };
  }
  // 모양마다 «Pillar» 가 그리는 몸 그대로(덧그림 · 바닥 그림자 · 리드 고리는 빼고 작게 — 작게 잡아야 덮였는지를 놓치지 않는다).
  // 배정 없는 사람은 높이 h 의 납작한 타일(반 폭 7)뿐이다 — 반 폭 10 기둥으로 잡으면 바닥까지 5.5 만큼 커져 덮인 것을 놓쳤다(로컬 확인 16)
  const RX = PILLAR.rad * 1.2247; const RY = PILLAR.rad * 0.7071;
  let pts;
  if (!tk.a && side === 'org' && lead) pts = [[-RX - 5, -RY - 3], [RX + 5, RY + 3]];
  else if (!tk.a) pts = [[-7, -7], [7, -7], [7, 7], [-7, 7]].map(([dx, dy]) => pillarIso(dx, dy, tk.h));
  else if (lead) pts = [[-RX, -tk.h - RY], [RX, RY]];
  else {
    const r = PILLAR.half;
    pts = [];
    [-r, r].forEach((dx) => [-r, r].forEach((dy) => [0, tk.h].forEach((dz) => pts.push(pillarIso(dx, dy, dz)))));
  }
  const xs = pts.map((v) => ox + v[0]); const ys = pts.map((v) => oy + v[1] * kz);
  const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys);
  // order · z = 무대가 기둥을 그리는 차례(SquadPillarStage — 카메라 깊이 proj.depth, 같으면 z) · pid = 같은 사람 조각끼리는 서로 가리지 않는 것으로 친다
  return { key: tk.key, x: (x0 + x1) / 2, top: y0, w: x1 - x0, h: Math.max(...ys) - y0, order: proj.depth(q.x, q.y), z: q.z, pid: tk.x?.id, kz };
}

/**
 * 이름표가 피해야 할 기둥 — 이름표가 안 보이는 기둥을 보이는 이름표가 통째로 덮으면 마우스가 닿지 않는다(PW-3864).
 * - 멀리서(far) 숨긴 일반 이름 — 숨기는 CSS(.is-far … .is-name:not(.is-lit):not(.is-me))와 같은 조건: 리드 · 장 · keep(내 것 · 나 · 켜짐) 아님
 * - 조직 쪽은 배정이 여럿인 사람을 조각을 쌓아 한 기둥으로 그리고 이름표는 맨 위 조각에만 단다 — 아래 조각은 늘 이름표가 없다
 *   (12-17 사본 — 송지아의 아래 조각 2개가 «강도윤 · 팀장» 이름표 밑에 4~5px 만 드러났다)
 * 접힌 이름표의 기둥은 placeTagBoxes 가 놓아 보며 더한다. 3D 무대는 기둥 세로를 kz 로 눌러 그린다(«Pillar» ghost).
 * @returns {{ pillars: Array<{ key: string, x: number, top: number, w: number, h: number }>, bare: string[] }}
 */
export function tagAvoidPillars(tokens, tagList, side, { far = false, keep = () => false, proj = PILLAR_PROJ0, kz = 1 } = {}) {
  const under = side === 'squad' ? [] : tokens.filter((t) => !t.top);
  const quiet = far ? tagList.filter((t) => !(side === 'squad' ? t.lead : t.head) && !keep(t)) : [];
  return {
    pillars: [...tagList, ...under].map((t) => pillarScreenBox(t, side, proj, kz)),
    bare: [...quiet, ...under].map((t) => t.key),
  };
}

export const pillarPts = (list, iso = pillarIso) => list.map(([x, y, z]) => iso(x, y, z).map((v) => v.toFixed(1)).join(',')).join(' ');

/** 흰색과 섞기 — pct 100 이면 원색. c 는 토큰(var)이나 스쿼드 색(데이터)이다. SVG 에서는 style 로만 칠한다(속성은 var 를 못 푼다). */
export const mixWhite = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, white)`;
/** 검정과 섞기 — 글자·점 테두리처럼 진하게 쓸 때. */
export const shadeDark = (c, pct) => `color-mix(in srgb, ${c} ${pct}%, black)`;

/** 이름 아래 목표율 막대가 서는 판(주 프로젝트가 있는 스쿼드) — 그 줄 앞은 막대만큼 더 띄운다 */
const BAR_LANE = 16;
const hasBar = (it) => it.bar ?? !!it.info?.project;

/** 자식을 가로로 놓다가 넘치면 다음 줄. 줄에 목표율 막대가 있으면 다음 줄(· 받침 끝)과의 사이를 barLane 만큼 넓힌다(맨 위 줄은 간격이 이미 넓어 0) */
function pack(items, maxW, gapX, lane, barLane = BAR_LANE) {
  let x = 0; let y = 0; let rowD = 0; let W = 0; let rowBar = false;
  items.forEach((it) => {
    if (x > 0 && x + it.w > maxW) { x = 0; y += rowD + lane + (rowBar ? barLane : 0); rowD = 0; rowBar = false; }
    it.x = x; it.y = y; x += it.w + gapX; rowD = Math.max(rowD, it.d); W = Math.max(W, x - gapX);
    rowBar = rowBar || hasBar(it);
  });
  return { w: W, d: y + rowD + (rowBar ? barLane : 0) };
}

function plate(id, name, people, opts = {}) {
  // extra — 사람 뒤에 세울 에이전트 칸 수(pivit-work PW-3920 · AX 조직도 [◆ 에이전트 층]). 맨 뒤 칸부터 차지한다
  const extra = opts.extra || 0;
  const n = Math.max(1, people.length + extra);
  const cols = Math.ceil(Math.sqrt(n * (opts.wide ? 1.7 : 1.25)));
  const rows = Math.ceil(n / cols);
  // 앞쪽(오른쪽 아래 꼭지)일수록 뒤 번호 — 맨 뒤 사람(리드·조직장)은 판의 맨 앞 꼭지 칸에 선다.
  // 칸이 남으면 앞 꼭지와 같은 줄의 칸이 빌 수 있어, 앞 사람들은 뒤에서부터 채우고 마지막 사람만 꼭지로 보낸다.
  const cell = opts.cell || PILLAR.cell;
  const all = [...Array(cols * rows).keys()].map((k) => [k % cols, Math.floor(k / cols)]).sort((a, b) => (a[0] + a[1]) - (b[0] + b[1]));
  const agentSlots = all.slice(0, extra);
  const cells = all.slice(extra);
  const m = extra ? people.length : n;
  const slots = m === 0 ? [] : m === 1 ? [cells[0]] : [...cells.slice(0, m - 1), cells[cells.length - 1]];
  return {
    kind: 'plate', id, name, people, cols, rows, slots, agentSlots,
    w: Math.max(cols * cell + PILLAR.pad * 2, 164), d: rows * cell + PILLAR.pad * 2, ...opts, cell,
  };
}

function box(kind, id, name, children, maxW, opts = {}) {
  const p = pack(children, maxW, 26, opts.rowLane || PILLAR.lane);
  return { kind, id, name, children, w: p.w + PILLAR.pad * 2 + 6, d: p.d + PILLAR.pad + 6 + PILLAR.lane, ...opts };
}

/** 두께 — 판은 plateT, 받침은 그 위에 얹힌 것의 절반(위로 갈수록 두껍고, 아래 받침일수록 얇다) */
function thicknessOf(node) {
  if (node.kind === 'plate') return PILLAR.plateT;
  if (node.kind === 'root') return 0;
  const kids = (node.children || []).map(thicknessOf).filter((v) => v > 0);
  return kids.length ? Math.min(...kids) / 2 : PILLAR.stepT;
}

function place(node, ox, oy, z) {
  node.ax = ox; node.ay = oy; node.z = z;
  const t = thicknessOf(node);
  node.t = t; node.top = z + t;
  const inset = node.kind === 'root' ? 0 : PILLAR.pad + 3;
  (node.children || []).forEach((c) => place(c, ox + inset + c.x, oy + inset + c.y, node.top));
}

export function flattenNodes(n, out = []) {
  if (n.kind !== 'root') out.push(n);
  (n.children || []).forEach((c) => flattenNodes(c, out));
  return out;
}

/**
 * 판 배치 «바닥 바둑판» (pivit-work PW-3639 · 기획 스쿼드 §5-7 «맨 위 줄» v3.93 · David 결정 2026-12-22 — PW-2718 의 화면 기준 가로 줄을 대신한다).
 * ① 맨 위(받침 · 받침 없는 판 · «스쿼드 없음» 판)는 바닥의 왼쪽 끝에서 오른쪽으로 놓고, 줄이 차면 앞쪽 다음 줄의 왼쪽 끝부터 놓는다(pack).
 *    앞뒤 줄 사이 틈에 끼우지 않는다 — [정면] · [2D] 에서 가로 줄로 반듯하고, 처음 여는 30° 에서는 비스듬한 줄이다. 보는 각에 따라 다시 놓지 않는다.
 * ② 받침 안은 바닥 줄 채우기 그대로 두고, 모든 받침이 같은 가로세로 비가 되게 줄 폭만 다시 고른다(repackBox).
 * ③ 그 비와 맨 위 줄 폭은 1440×900 무대(안쪽 1101×592)의 «맞춤»이 가장 크게 되는 짝 — 창 크기와 상관없이 한 번 정한다.
 */
const STAGE_RATIO = 1101 / 592;
const BOX_RATIOS = [0.6, 0.8, 1, 1.3, 1.7, 2.2, 3, 4, 6, 9];

/** 받침 안 줄 폭 — 받침의 가로세로 비가 rho 에 가장 가까운 폭 */
function aspectWidth(items, gapX, lane, rho) {
  const minW = Math.max(...items.map((it) => it.w));
  const total = items.reduce((s, it) => s + it.w + gapX, 0);
  let best = minW; let bestErr = Infinity;
  for (let k = 0; k <= 24; k++) {
    const maxW = minW + ((total - minW) * k) / 24;
    const p = pack(items.map((it) => ({ w: it.w, d: it.d, bar: hasBar(it) })), maxW, gapX, lane);
    const err = Math.abs(Math.log((p.w + PILLAR.pad * 2 + 6) / (p.d + PILLAR.pad + 6 + PILLAR.lane) / rho));
    if (err < bestErr - 1e-6) { bestErr = err; best = maxW; }
  }
  return best;
}

function repackBox(n, rho) {
  if (n.kind === 'plate') return;
  n.children.forEach((c) => repackBox(c, rho));
  const lane = n.rowLane || PILLAR.lane;
  const p = pack(n.children, aspectWidth(n.children, 26, lane, rho), 26, lane);
  n.w = p.w + PILLAR.pad * 2 + 6; n.d = p.d + PILLAR.pad + 6 + PILLAR.lane; // box() 와 같은 식
}

function fitScore(tops) {
  const X = []; const Y = [];
  tops.forEach((n) => [[n.x, n.y], [n.x + n.w, n.y], [n.x, n.y + n.d + PILLAR.lane], [n.x + n.w, n.y + n.d + PILLAR.lane]].forEach(([x, y]) => {
    const [a, b] = pillarIso(x, y); X.push(a); Y.push(b);
  }));
  // 둘레 가로 48 · 세로 112 — pillarViewBox 의 세로는 128 이지만, 맞추면 판 배치가 바뀔 수 있어 그대로 둔다
  return Math.min(STAGE_RATIO / (Math.max(...X) - Math.min(...X) + 48), 1 / (Math.max(...Y) - Math.min(...Y) + 112));
}

function rootOf(tops, gap, lane) {
  const hasBox = tops.some((n) => n.kind !== 'plate');
  const alone = tops.length === 2 && tops[1].id === 'none';
  let best = -1; let pick = null;
  if (tops.length > 0) {
    (hasBox ? BOX_RATIOS : [1]).forEach((rho) => {
      if (hasBox) tops.forEach((n) => repackBox(n, rho));
      const maxW = Math.max(...tops.map((it) => it.w)); const sumW = tops.reduce((s, it) => s + it.w + gap, 0);
      // 판 · 받침이 하나뿐이고 «스쿼드 없음» 판이 함께면 둘이 한 줄(엣지 142) — 줄 폭을 고르지 않는다
      for (let k = alone ? 30 : 0; k <= 30; k++) {
        const rowW = maxW + ((sumW - maxW) * k) / 30;
        pack(tops, rowW, gap, lane, 0);
        const s = fitScore(tops);
        if (s > best + 1e-9) { best = s; pick = { rho, rowW }; }
      }
    });
  }
  if (pick) {
    if (hasBox) tops.forEach((n) => repackBox(n, pick.rho));
    pack(tops, pick.rowW, gap, lane, 0);
  }
  const root = { kind: 'root', id: 'root', children: tops, w: 0, d: 0 };
  place(root, 0, 0, 0);
  return root;
}

/**
 * «스쿼드 없음» 판의 칸 크기 — 납작한 타일이라 이름표가 모두 같은 높이에 선다. 화면에서 같은 줄에 놓이는 이웃 칸은
 * 가로로 2·cell·cos 떨어지므로, 가장 긴 이름표(멀리서 키운 크기까지)가 그 안에 들어가게 칸을 넓힌다.
 * 앞뒤 줄의 세로 간격도 키운 이름표 높이보다 넓게 잡아 짧은 이름만 있어도 40 이다(시안 30 은 멀리서 겹쳤다).
 */
function noneCell(list) {
  const wide = Math.max(nameTagW(0), ...list.map((x) => nameTagW([...shortName(x.person?.name)].length) + starsW(x.person?.stars, 10)));
  const across = (wide * PILLAR_TAG_SCALE_MAX) / (2 * COS) + 2;
  // 앞뒤 줄은 세로로 cell·sin 떨어진다 — 키운 이름표 높이(13)보다 넓어야 위로 밀어 올리지 않는다.
  const down = (13 * PILLAR_TAG_SCALE_MAX + 1) / SIN;
  return Math.max(PILLAR.cell, Math.ceil(Math.max(across, down)));
}

/** 판 위 에이전트 자리(바닥 좌표) — 사람 뒤 칸(pivit-work PW-3920) */
export function agentCellAt(pl, j) {
  const [c, r] = pl.agentSlots[j];
  return [
    pl.ax + PILLAR.pad + (pl.w - PILLAR.pad * 2 - pl.cols * pl.cell) / 2 + (c + 0.5) * pl.cell,
    pl.ay + PILLAR.pad + (r + 0.5) * pl.cell,
  ];
}

/** 판 위 사람 자리(바닥 좌표) */
export function cellAt(pl, i) {
  const [c, r] = pl.slots[i];
  return [
    pl.ax + PILLAR.pad + (pl.w - PILLAR.pad * 2 - pl.cols * pl.cell) / 2 + (c + 0.5) * pl.cell,
    pl.ay + PILLAR.pad + (r + 0.5) * pl.cell,
  ];
}

/** 기둥 높이 — 배정이 없으면 납작한 타일, 캐파 미설정이면 점선 기둥(고정 높이). */
export function pillarHeight(a) {
  if (!a) return PILLAR.noneH;
  if (a.unset) return PILLAR.unsetH;
  return Math.max(PILLAR.minH, a.capa * PILLAR.heightPerPct);
}

const teamKeyOf = (p) => {
  if (p.unitKind === 'unit' && p.unitId) return `u:${p.unitId}`;
  return p.unitKind === 'ceo' || p.unitKind === 'ceoDirect' ? p.unitKind : 'unassigned';
};

function topFamily(list) {
  let best = null; let bestN = 0;
  PILLAR_FAMILIES.forEach((f) => {
    const n = list.filter((p) => p.jobFamilyGroup === f).length;
    if (n > bestN) { best = f; bestN = n; }
  });
  return best;
}

/** 이 스쿼드의 «주 프로젝트» — 이 스쿼드가 주 스쿼드(主)인 첫 프로젝트, 없으면 연결된 첫 프로젝트(개발이 정함). */
export function mainProjectOf(squad) {
  const list = squad?.projects || [];
  return list.find((p) => p.isPrimary) || list[0] || null;
}

/**
 * @param {object} args
 * @param {Array} args.squads  스쿼드 응답(+ `projects`). 준비중·진행중만 그린다.
 * @param {Array} args.people  명부(주 소속·직군)
 * @param {Array} [args.orgUnits]  조직도 순서의 조직 단위 `{ id, name, depth }` — depth 0 이 회사 바로 아래
 * @param {string[]} [args.groupLevelNames]  스쿼드 계층 이름 — [0] 아래 층(트라이브) · [1] 위 층(그룹)
 * @param {Array} [args.squadGroups]  `{ id, level, name, color, headUserId, headActive, parentId }` — headActive=false(휴직·퇴사)면 헤드 미지정
 */
/** 에이전트 낮은 기둥 높이(pivit-work PW-3920 · AX 조직도 정책 §3.3-A «높이 26») */
export const PILLAR_AGENT_H = 26;
/** 에이전트 기둥은 그 판에서 가장 높은 사람 기둥의 이 몫을 넘지 않는다 — 기획서 «사람보다 낮은 기둥»(시안 사람 40 · 에이전트 26) */
export const PILLAR_AGENT_RATIO = 0.65;

/** 판의 에이전트 기둥 높이 — 26 을 넘지 않고, 그 판 가장 높은 사람(쌓은 높이)의 0.65 를 넘지 않는다. 사람이 없으면 26 */
export function agentPillarHeight(tallestPerson) {
  if (!(tallestPerson > 0)) return PILLAR_AGENT_H;
  return Math.max(PILLAR.minH, Math.min(PILLAR_AGENT_H, tallestPerson * PILLAR_AGENT_RATIO));
}

/**
 * @param {Array<{ id: string, name: string, unitId: string, open?: boolean }>} [agents]  조직도 쪽 판에 사람 뒤로 세울 에이전트(낮은 기둥).
 *   사람 · 머리 수 · 스쿼드 수에 세지 않는다. 그 조직 판이 없으면(사람이 없는 조직 · emptyUnits 를 안 줄 때) 세우지 않는다
 * @param {boolean} [emptyUnits]  사람이 없는 조직(orgUnits)도 조직도 쪽 판으로 세운다(pivit-work PW-3920 · AX 조직도 — 거기로 사람 · 에이전트를 놓는다).
 *   회사 바로 아래 조직이 하위 조직을 받침으로 감싸면 그 받침이 자리라 판을 따로 세우지 않는다. 안 주면 종전대로 사람이 있는 조직만
 */
export function pillarModel({ squads = [], people = [], orgUnits = [], groupLevelNames = [], squadGroups = [], agents = [], emptyUnits = false }) {
  const shown = squads.filter((sq) => isCountedStatus(sq.status));
  const byId = new Map(people.map((p) => [p.id, p]));
  shown.forEach((sq) => (sq.members || []).forEach((m) => {
    if (!byId.has(m.userId)) byId.set(m.userId, { id: m.userId, name: '', unknown: true });
  }));
  const assigned = new Set(shown.flatMap((sq) => (sq.members || []).map((m) => m.userId)));
  const persons = [...byId.values()].filter((p) => p.employmentStatus !== 'terminated' || assigned.has(p.id));

  // 사람마다 배정(조각) — 스쿼드 순서대로
  const asOf = new Map(persons.map((p) => [p.id, []]));
  const squadInfo = shown.map((sq) => {
    const members = (sq.members || []).filter((m) => asOf.has(m.userId));
    const lead = members.find((m) => m.role === 'lead');
    const info = { squad: sq, id: `s:${sq.id}`, members, leadId: lead ? lead.userId : null, project: mainProjectOf(sq) };
    members.forEach((m) => {
      asOf.get(m.userId).push({
        squadId: sq.id, squad: sq, info,
        unset: isCapacityUnset(m),
        capa: isCapacityUnset(m) ? 0 : Math.max(0, Number(m.allocationPct) || 0),
        share: Number(m.sharePct) || 0,
        lead: m.role === 'lead',
      });
    });
    return info;
  });
  const totalOf = new Map(persons.map((p) => [p.id, plannedTotalPct(shown, p.id)]));
  const P = persons.map((p) => ({
    id: p.id, person: p, as: asOf.get(p.id), total: totalOf.get(p.id) || 0,
  }));
  const pById = new Map(P.map((x) => [x.id, x]));
  const NONE = P.filter((x) => x.as.length === 0);

  // ── 스쿼드 쪽 ──
  const capaIn = (x, sqId) => {
    const a = x.as.find((v) => v.squadId === sqId);
    return a && !a.unset ? a.capa : -1;
  };
  const squadPlate = (info) => {
    const xs = info.members.map((m) => pById.get(m.userId)).filter(Boolean);
    const lead = xs.find((x) => x.id === info.leadId);
    const rest = xs.filter((x) => x !== lead).sort((a, b) => capaIn(b, info.squad.id) - capaIn(a, info.squad.id));
    return plate(info.id, info.squad.name, lead ? [...rest, lead] : rest, { squad: info.squad, info });
  };
  const plateOf = new Map(squadInfo.map((info) => [info.squad.id, squadPlate(info)]));
  const layers = Math.min(2, groupLevelNames.length);
  const groupById = new Map(squadGroups.map((g) => [g.id, g]));
  const nameOfPerson = (id) => (id ? byId.get(id)?.name || null : null);
  // 묶음 헤드 이름 — 휴직·퇴사(headActive=false)면 없음 → «헤드 미지정»(기획 §10 엣지 89 · 카드 보기·그림 보기와 같다 · pivit-work PW-3687)
  const headNameOf = (g) => (g.headActive ? nameOfPerson(g.headUserId) : null);
  // 같은 층 묶음은 이름 가나다(기획 §5-6-A «순서» · 카드 보기·그림 보기와 같다 · PW-3687). 서버는 정렬하지 않고 준다.
  const byGroupName = (a, b) => a.name.localeCompare(b.name, 'ko');
  const uniqPeople = (plates) => new Set(plates.flatMap((pl) => pl.people.map((x) => x.id))).size;
  let tops = [];
  const used = new Set();
  if (layers > 0) {
    const lowerBox = (g) => {
      const plates = shown.filter((sq) => sq.groupId === g.id).map((sq) => plateOf.get(sq.id));
      if (plates.length === 0) return null;
      plates.forEach((pl) => used.add(pl.squad.id));
      return box('tribe', `g:${g.id}`, g.name, plates, 520, {
        color: g.color, group: g, layer: groupLevelNames[0], headName: headNameOf(g),
        squadCount: plates.length, peopleCount: uniqPeople(plates),
      });
    };
    const lowers = squadGroups.filter((g) => g.level === 0).sort(byGroupName).map((g) => ({ g, b: lowerBox(g) })).filter((x) => x.b);
    if (layers === 1) {
      tops = lowers.map((x) => x.b);
    } else {
      const uppers = squadGroups.filter((g) => g.level === 1).sort(byGroupName).map((g) => {
        const kids = lowers.filter((x) => x.g.parentId === g.id).map((x) => x.b);
        if (kids.length === 0) return null;
        const plates = kids.flatMap((k) => k.children);
        return box('group', `g:${g.id}`, g.name, kids, 640, {
          rowLane: 116, color: g.color, group: g, layer: groupLevelNames[1], headName: headNameOf(g),
          squadCount: plates.length, peopleCount: uniqPeople(plates),
        });
      }).filter(Boolean);
      const orphanLowers = lowers.filter((x) => !x.g.parentId || !groupById.has(x.g.parentId) || !uppers.some((u) => u.group.id === x.g.parentId)).map((x) => x.b);
      tops = [...uppers, ...orphanLowers];
    }
  }
  shown.forEach((sq) => { if (!used.has(sq.id)) tops.push(plateOf.get(sq.id)); });
  const nonePlate = NONE.length ? plate('none', '', NONE, { dashed: true, wide: true, cell: noneCell(NONE) }) : null;
  if (nonePlate) tops.push(nonePlate);
  const sTree = rootOf(tops, 68, 124);

  // ── 조직도 쪽 ──
  const teamMap = new Map();
  P.forEach((x) => {
    const p = x.person;
    const key = teamKeyOf(p);
    if (!teamMap.has(key)) {
      teamMap.set(key, {
        key, kind: p.unitKind === 'unit' && p.unitId ? 'unit' : key, unitId: p.unitKind === 'unit' ? p.unitId : null,
        name: p.unitKind === 'unit' ? p.unitName : '', order: p.unitOrder ?? Number.MAX_SAFE_INTEGER, headId: null, list: [],
      });
    }
    const t = teamMap.get(key);
    t.list.push(x);
    if (p.unitHeadId) {
      t.headId = p.unitHeadId;
      t.headName = p.unitHeadName;
    }
  });
  if (emptyUnits) {
    // 하위 조직을 감싸는 회사 바로 아래 조직 — 그 받침(d:)이 놓을 곳이다
    const wraps = new Set();
    let top = null;
    orgUnits.forEach((u) => { if (u.depth === 0) top = u; else if (top) wraps.add(top.id); });
    orgUnits.forEach((u, i) => {
      const key = `u:${u.id}`;
      if (teamMap.has(key) || (u.depth === 0 && wraps.has(u.id))) return;
      teamMap.set(key, { key, kind: 'unit', unitId: u.id, name: u.name, order: i, headId: null, list: [] });
    });
  }
  const teams = [...teamMap.values()].sort((a, b) => a.order - b.order);
  // 팀장 이름은 그 판에 선 사람이 아니라 앱이 준 이름(unitHeadName)이나 명단에서 찾는다 — 주 소속이 다른 조직장도 팀장이고,
  // 법인을 고르면 명단이 그 법인 사람뿐이라 이름을 따로 받는다(pivit-work PW-4575). 퇴사자는 뺀다
  teams.forEach((t) => {
    const head = t.headId ? byId.get(t.headId) : null;
    t.headName = t.headName || (head && head.employmentStatus !== 'terminated' ? head.name : null);
  });
  const agentsOf = new Map();
  agents.forEach((g) => { if (g?.unitId) agentsOf.set(g.unitId, [...(agentsOf.get(g.unitId) || []), g]); });
  // 회사 바로 아래 조직(받침) — 조직도 순서에서 depth 0 을 만날 때마다 바뀐다
  const topOfUnit = new Map();
  let curTop = null;
  orgUnits.forEach((u) => {
    if (u.depth === 0) curTop = u;
    if (curTop) topOfUnit.set(u.id, curTop);
  });
  const nested = orgUnits.some((u) => u.depth > 0);
  const teamPlates = teams.map((t) => {
    const ordered = [...t.list].sort((a, b) => ((a.id === t.headId) - (b.id === t.headId)) || (b.total - a.total));
    const extra = t.unitId ? (agentsOf.get(t.unitId) || []).length : 0;
    return plate(`t:${t.key}`, t.name, ordered, { team: t, family: topFamily(t.list.map((x) => x.person)), ...(extra ? { extra } : {}) });
  });
  let orgTops;
  if (nested) {
    orgTops = [];
    const boxOf = new Map();
    teamPlates.forEach((pl) => {
      const top = pl.team.unitId ? topOfUnit.get(pl.team.unitId) : null;
      if (!top) { orgTops.push(pl); return; }
      if (!boxOf.has(top.id)) {
        const b = { top, plates: [] };
        boxOf.set(top.id, b);
        orgTops.push(b);
      }
      boxOf.get(top.id).plates.push(pl);
    });
    orgTops = orgTops.map((it) => {
      if (it.kind === 'plate') return it;
      const ppl = it.plates.flatMap((pl) => pl.people.map((x) => x.person));
      return box('div', `d:${it.top.id}`, it.top.name, it.plates, 560, {
        rowLane: 116, family: topFamily(ppl), teamCount: it.plates.length, peopleCount: ppl.length,
      });
    });
  } else {
    orgTops = teamPlates;
  }
  const oTree = rootOf(orgTops, 60, 136);

  // ── 기둥(조각) ──
  const sPlates = new Map(flattenNodes(sTree).filter((n) => n.kind === 'plate').map((n) => [n.id, n]));
  const oPlateOf = new Map();
  flattenNodes(oTree).filter((n) => n.kind === 'plate').forEach((n) => n.people.forEach((x) => oPlateOf.set(x.id, n)));
  const headIds = new Set(teams.filter((t) => t.headId && t.list.some((x) => x.id === t.headId)).map((t) => t.headId));
  const tokens = [];
  P.forEach((x) => {
    const org = oPlateOf.get(x.id);
    const [ox, oy] = cellAt(org, org.people.indexOf(x));
    let stack = 0;
    const list = x.as.length ? x.as : [null];
    list.forEach((a, k) => {
      const pl = a ? sPlates.get(`s:${a.squadId}`) : nonePlate;
      const [sx, sy] = cellAt(pl, pl.people.indexOf(x));
      const h = pillarHeight(a);
      tokens.push({
        key: `${x.id}::${a ? a.squadId : '-'}`, x, a, h, off: stack,
        top: k === list.length - 1, bottom: k === 0, base: org.top,
        lead: !!a && a.lead, head: headIds.has(x.id), multi: x.as.length,
        S: { x: sx, y: sy, z: pl.top }, O: { x: ox, y: oy, z: org.top + stack },
        squadPlateId: pl.id, orgPlateId: org.id,
      });
      stack += h;
    });
  });

  // 에이전트 낮은 기둥 — 조직도 쪽 판의 사람 뒤 칸
  const agentTokens = [];
  const stackOf = new Map();
  tokens.forEach((t) => stackOf.set(t.x.id, (stackOf.get(t.x.id) || 0) + t.h));
  const tallestOn = new Map();
  tokens.forEach((t) => tallestOn.set(t.orgPlateId, Math.max(tallestOn.get(t.orgPlateId) || 0, stackOf.get(t.x.id) || 0)));
  flattenNodes(oTree).filter((n) => n.kind === 'plate' && n.agentSlots?.length).forEach((n) => {
    (agentsOf.get(n.team?.unitId) || []).forEach((g, j) => {
      const [ax, ay] = agentCellAt(n, j);
      agentTokens.push({ key: `agent:${g.id}`, agent: g, h: agentPillarHeight(tallestOn.get(n.id)), O: { x: ax, y: ay, z: n.top }, orgPlateId: n.id });
    });
  });

  return {
    sTree, oTree, tokens, agentTokens, persons: P, personById: pById, squadInfo, nonePlate, layers,
    teamCount: teams.length,
    headcount: P.filter((x) => !x.person.unknown && x.person.employmentStatus !== 'terminated').length,
  };
}

/** 그 쪽 그림 전체가 들어가는 viewBox */
export function pillarViewBox(tree, iso = pillarIso) {
  const X = []; const Y = [];
  flattenNodes(tree).forEach((n) => {
    [[n.ax, n.ay], [n.ax + n.w, n.ay], [n.ax, n.ay + n.d + PILLAR.lane], [n.ax + n.w, n.ay + n.d + PILLAR.lane]].forEach(([x, y]) => {
      const [a, b] = iso(x, y, n.z);
      X.push(a); Y.push(b);
    });
  });
  // 판 자리만으로는 모자란 그림(법인 지도의 높은 기둥 · 판 밑 글) — 그 점에서 위 up · 아래 down 만큼 더 넣는다(아래 96 · 32 는 여기서 뺀다)
  (tree.peaks || []).forEach((p) => {
    const [a, b] = iso(p.x, p.y, p.z);
    X.push(a); Y.push(b + 96 - p.up, b - 32 + p.down);
  });
  if (X.length === 0) return { x: -200, y: -100, w: 400, h: 200 };
  const x0 = Math.min(...X); const x1 = Math.max(...X); const y0 = Math.min(...Y); const y1 = Math.max(...Y);
  // 위 96 = 기둥 · 이름표 자리, 아래 32 = 맨 아래 받침 이름 자리(16 이면 위에서 본 평면에서 글자 밑이 4px 잘렸다 · pivit-work PW-3864)
  return { x: x0 - 24, y: y0 - 96, w: x1 - x0 + 48, h: y1 - y0 + 128 };
}

/**
 * «맞춤» 배율 — 그림 범위(vb) 전체가 무대(w×h)에서 위에 떠 있는 줄(barsH)을 뺀 자리에 들어오는 배율(pivit-work PW-3864).
 */
export function pillarFitZoom(w, h, vb, barsH = 0, min = PILLAR_ZOOM_MIN) {
  return Math.min(1.5, Math.max(min, Math.min((w - 8) / vb.w, (h - barsH - 8) / vb.h)));
}

/**
 * 그림 둘레에 붙일 빈 여백(l · t · r · b) — 그 자리가 화면에 남도록 스크롤할 자리를 만든다.
 * steps = 지나는 자리마다 { sx, sy, W, H }(여백이 없을 때 필요한 스크롤 · 그림 크기), view = { w, h }(막대를 뺀 적 없는 무대 크기),
 * bar = 막대 두께, top = 위에 떠 있는 줄 높이, below = 창 아래로 내려간 무대 높이.
 * 여백을 붙이면 세로 막대가 생겨 폭이 bar 만큼 준다 — 막대가 생긴 뒤의 폭으로 채워야 아래에 가로 막대가 따라 생기지 않는다(pivit-work PW-4174).
 */
export function pillarSlack(steps, view, bar = 0, top = 0, below = 0) {
  const l = Math.ceil(Math.max(0, ...steps.map((s) => -s.sx)));
  const t = Math.ceil(Math.max(top, ...steps.map((s) => -s.sy)));
  // 모자란 만큼 — 스크롤할 것이 1px 도 안 되면 무대에 꼭 맞춘다(올림 1px 에도 막대가 생긴다)
  const fill = (lead, scroll, size, room) => (bar > 0 && lead + scroll < 1 ? room - lead - size : Math.ceil(scroll + room - size));
  let barV = false; let barH = false; let r = 0; let b = 0;
  for (let i = 0; i < 3; i++) {
    const w = view.w - (barV ? bar : 0); const h = view.h - (barH ? bar : 0);
    r = Math.max(0, ...steps.map((s) => fill(l, s.sx, s.W, w)));
    b = Math.max(below, ...steps.map((s) => fill(t, s.sy, s.H, h)));
    const v = barV || steps.some((s) => t + s.H + b > h); const x = barH || steps.some((s) => l + s.W + r > w);
    if (v === barV && x === barH) break;
    barV = v; barH = x;
  }
  // 세로 막대가 가져간 폭 때문에만 넘치면 왼쪽 여백에서 그만큼 덜어 낸다 — 그림은 들어가는데 여백이 가로 막대를 만든다
  const over = Math.max(...steps.map((s) => l + s.W + r)) - (view.w - (barV ? bar : 0));
  const cut = barV && over > 0 && over <= bar ? Math.min(l, over) : 0;
  return { l: l - cut, t, r, b: cut === over && cut ? Math.max(below, ...steps.map((s) => fill(t, s.sy, s.H, view.h))) : b };
}

/**
 * 무대 폭이 줄거나(창 · 머리 줄 · 새로 생긴 세로 막대) 그림 폭이 늘었을 때([2D] · [3D]) 여백을 줄여 맞춘다 — 그전에(그림 wasPic · 무대 wasW) 가로로 다 들어갔던 그림만. 옆으로 밀 것이 있던 그림은 그대로 둔다.
 */
export function pillarSlackRefit(slack, W, wasW, nowW, wasPic = W) {
  const over = slack ? slack.l + W + slack.r - nowW : 0;
  if (over <= 0 || slack.l + wasPic + slack.r > wasW + 1) return slack; // 1 = 막대가 없는 기기의 올림 몫
  const r = Math.min(slack.r, over);
  return { ...slack, r: slack.r - r, l: slack.l - Math.min(slack.l, over - r) };
}

/** 세로 막대가 폭을 가져가 막대 두께 안쪽으로만 가로로 넘쳤나 — 그림은 무대에 들어가 있다 */
export function pillarOverByBar({ scrollWidth, clientWidth, scrollHeight, clientHeight }, bar) {
  const over = scrollWidth - clientWidth;
  return scrollHeight > clientHeight && over > 0 && over <= bar;
}

/**
 * 사람 이름표 상자(바닥 단위 · 배율 1) — 그리는 모양(SquadPillarStage «Tag»)과 같은 자리.
 * top = 기둥 꼭대기에서 상자 위 끝까지(과부하 20 올림 전), h = 상자 높이.
 * 내 이름표는 두 줄 알약(위 끝 42 · 높이 34), 리드·조직장 알약(위 끝 25 · 높이 22), 일반 이름 글자(위 끝 15 · 높이 13).
 */
export function tagBox(tk, side, name, mine) {
  const lead = side === 'squad' ? tk.lead : tk.head;
  const len = [...String(name || '')].length;
  const stars = tk.x?.person?.stars;
  if (side === 'squad' && mine) return { w: Math.max(len + 2, 7) * 11 + 24 + starsW(stars, 11.5), top: 42, h: 34, lead: true };
  if (lead) return { w: (side === 'squad' ? len * 11.5 + 44 : (len + 5) * 11.5 + 16) + starsW(stars, 11.5), top: 25, h: 22, lead: true };
  return { w: nameTagW(Math.min(len, PILLAR_NAME_MAX)) + starsW(stars, 10), top: 15, h: 13, lead: false };
}

/** 일반 이름표를 이 칸 수(제 높이)보다 더 올려야 자리가 나면 접는다 — 기둥에 마우스를 올리면 보인다(pivit-work PW-3864) */
export const PILLAR_TAG_FOLD_ROWS = 3;

/**
 * 이름표 자리 — 겹치면 겹친 상자 위로 올린다. 리드·조직장·내 이름표가 먼저, 그다음 찾기 일치(opts.isFirst), 그다음 앞쪽 사람부터 자리를 잡는다.
 * 리드·조직장·나·찾기 일치는 올리는 거리에 상한을 두지 않는다 — 상한에서 멈추면 그 자리에서 겹친 채 남는다
 * (11-10 dev: 높이 34 인 내 이름표 바로 뒤 이름이 세 줄 상한에 걸려 통째로 덮였다).
 * 일반 이름표는 제 높이의 PILLAR_TAG_FOLD_ROWS 칸보다 더 올려야 하면 접는다(fold) — 접힌 이름표는 자리를 차지하지 않는다(PW-3864).
 * 판 밑 이름 상자(opts.labels · 화면 단위)도 피한다 — 이름표가 판 이름 위에 겹치지 않게(PW-3864 · 3D · 평면 모두).
 * @param {{ labels?: Array<{ key: string, x: number, top: number, w: number, h: number }>, isFirst?: (t) => boolean }} [opts]
 * @returns [{ key, x, top, w, h, dy, fold }] (화면 단위 · 배율 k · 올린 뒤 자리 · dy = 위로 올린 거리 · fold = 접힘)
 */
export function placeTagBoxes(list, side, k, nameOf, isMine, proj = PILLAR_PROJ0, obstacles = [], opts = {}) {
  const pillars = opts.pillars || [];
  if (!pillars.length) return placeTagBoxesOnce(list, side, k, nameOf, isMine, proj, obstacles, opts, []);
  // 이름표가 안 보이는 기둥(멀리서 숨긴 이름 · 접힌 이름표)은 다른 이름표가 통째로 덮으면 마우스가 닿지 않는다(PW-3864 12-15 dev —
  // 윤태민 기둥이 «LEAD 전나은» 이름표 밑). 누가 접힐지는 놓아 봐야 알므로, 접힌 사람의 기둥을 피할 대상에 더해 다시 놓는다.
  // 피할 기둥은 늘기만 하니 몇 번 안에 멈춘다. 4번으로 끊으면 마지막에 접힌 이름표의 기둥이 빠졌다(로컬 조각 1,479 회사 입체 배율 25% 에서
  // «오예은» 이름표에 덮인 기둥 1 · 적대적 리뷰 4회차 1번째 Minor 3) — 늘 몇 번 안에 멎어(기둥 1,550 셈 시간 그대로) 한도는 넉넉히 8.
  const byKey = new Map(pillars.map((p) => [p.key, p]));
  const open = new Set([...(opts.bare || [])].filter((key) => byKey.has(key)));
  // 앞에 선 기둥이 아래쪽을 가린 기둥은 그 위 끝까지만 셈한다 — 가려진 아래 끝을 드러내 봐야 마우스는 앞 기둥에 닿는다
  // (적대적 리뷰 4회차 — 겸임자 아래 조각이 «7px 드러남»으로 셈해졌는데 그 7px 가 바로 앞 칸 기둥 밑이었다)
  const seen = clipByFront(pillars, isFlatProj(proj));
  const boxOf = (key) => seen.get(key) || byKey.get(key);
  let out = [];
  for (let pass = 0; pass < 8; pass++) {
    out = placeTagBoxesOnce(list, side, k, nameOf, isMine, proj, obstacles, opts, [...open].map(boxOf));
    const before = open.size;
    out.forEach((b) => { if (b.fold && byKey.has(b.key)) open.add(b.key); });
    if (open.size === before) break;
  }
  return out;
}

/**
 * 기둥마다 앞(나중에 그려지는 · 다른 사람) 기둥에 아래쪽이 가려지면, 보이는 부분(가린 기둥 위 끝까지)으로 줄인 상자.
 * 앞 기둥들이 합쳐 가로로 3/4 넘게 가리는 높이에서 줄인다 — 다 걸칠 때만 줄이면 옆으로 조금 삐져나온 기둥에서 1~2개가,
 * 한 기둥씩만 보면 양쪽에서 반씩 가린 기둥이 남았다(기둥 조각 1,550개 셈 · 적대적 리뷰 4회차 2번째). 덜 가리면 그 옆이 닿는다. 다 가려져 남는 것이 없으면 줄이지 않는다 — 옛 셈 그대로.
 * 평면은 기둥이 윗면 동그라미뿐이라 앞뒤로 가리지 않는다.
 */
function clipByFront(pillars, flat) {
  const out = new Map();
  if (flat || pillars.length < 2) return out;
  const xs = [...pillars].sort((a, b) => a.x - b.x);
  const maxHalf = pillars.reduce((a, p) => Math.max(a, p.w / 2), 0); // 펼쳐 넘기면 기둥 수천 개에서 인자 수 한도에 걸린다
  const front = (o, p) => o.order > p.order || (o.order === p.order && o.z > p.z);
  pillars.forEach((p) => {
    // 가로로 p 에 걸치려면 가운데가 p 가운데에서 maxHalf + p.w/2 안쪽이다 — 정렬해 둔 줄에서 그 범위만 본다
    let lo = 0; let hi = xs.length;
    const reachX = maxHalf + p.w / 2;
    while (lo < hi) { const m = (lo + hi) >> 1; if (xs[m].x < p.x - reachX) lo = m + 1; else hi = m; }
    const pl = p.x - p.w / 2; const pr = p.x + p.w / 2; const pb = p.top + p.h;
    const cover = [];
    for (let i = lo; i < xs.length && xs[i].x <= p.x + reachX; i++) {
      const o = xs[i];
      if (o === p || o.pid === p.pid || !front(o, p)) continue;
      const l = Math.max(o.x - o.w / 2, pl); const r = Math.min(o.x + o.w / 2, pr);
      if (r > l && o.top < pb && o.top + o.h >= pb) cover.push({ l, r, top: o.top });
    }
    // 위 끝이 높은 앞 기둥부터 더해 가며, 그 높이 아래를 가로로 3/4 넘게 가리는 첫 높이에서 자른다 — 양쪽에서 반씩 가린 경우도 잡는다
    cover.sort((a, b) => a.top - b.top);
    let bottom = pb;
    for (let n = 1; n <= cover.length; n++) {
      // 위 끝이 cover[n-1].top 이하인 앞 기둥들만 그 높이 아래를 가린다 — 이 위 끝이 가장 낮으므로 아래가 아니라 «이 높이까지 내려와서야» 가린다
      const ivs = cover.slice(0, n).map((c) => [c.l, c.r]).sort((a, b) => a[0] - b[0]);
      let len = 0; let cur = null;
      ivs.forEach(([l, r]) => { if (!cur || l > cur[1]) { if (cur) len += cur[1] - cur[0]; cur = [l, r]; } else cur[1] = Math.max(cur[1], r); });
      if (cur) len += cur[1] - cur[0];
      if (len >= p.w * 0.75) { bottom = cover[n - 1].top; break; }
    }
    if (bottom < p.top + p.h && bottom - p.top > 1) {
      // 기둥 윗면은 마름모라 위 끝에서 깊이 d 아래의 폭은 2·d·√3(세로를 kz 로 누르면 그만큼 넓다) — 위 끝만 조금 남으면 가운데 좁은 곳만 닿는다
      // (네모로 셈하면 기둥 폭 전체가 남은 것으로 보여, 옆 빈 곳을 «드러남»으로 셌다 · 적대적 리뷰 4회차 2번째 — 2.7 남은 기둥이 5px 만 닿음)
      const h = bottom - p.top;
      const w = Math.min(p.w, (2 * h * Math.sqrt(3)) / (p.kz || 1));
      out.set(p.key, { ...p, h, w });
    }
  });
  return out;
}

/** 기둥 상자 p 를 이름표 상자(가운데 x · 폭 w · 위 top · 높이 h)가 통째로 덮나 — 어느 쪽으로든 need 만큼 드러나면 마우스가 닿는다 */
function hidesPillar(p, x, w, top, h, need) {
  if (!(Math.abs(p.x - x) < (p.w + w) / 2 && top < p.top + p.h && top + h > p.top)) return false;
  // 위아래로 드러난 길이는 기둥 높이까지만, 옆으로는 기둥 폭까지만 잴 수 있다 — 쪽마다 그 쪽 크기로 줄인다.
  // 한 값(폭 · 높이 중 작은 것)으로 줄이면 [맞춤]에서 폭 5px 인 기둥이 아래로 5px 만 드러나고 멈췄다(PW-3864 12-17 사본 확인 16)
  // 소수점 오차 — 딱 need 만큼 드러나게 올린 자리를 다음 검사가 «모자람»으로 보면 같은 기둥 때문에 헛올림을 되풀이한다(적대적 리뷰 1회차)
  const mv = Math.min(need, p.h) - 1e-6; const mh = Math.min(need, p.w) - 1e-6;
  return !(top - p.top >= mv || p.top + p.h - (top + h) >= mv || (x - w / 2) - (p.x - p.w / 2) >= mh || (p.x + p.w / 2) - (x + w / 2) >= mh);
}

function placeTagBoxesOnce(list, side, k, nameOf, isMine, proj, obstacles, opts, bare) {
  const flat = isFlatProj(proj);
  const reach = opts.reach ?? 6;
  const hidden = new Set(opts.bare || []);
  const isFirst = opts.isFirst || (() => false);
  const labels = opts.labels || [];
  // 이름표는 위로만 움직이고 가로 자리는 그대로다 — 가로 칸으로 나눠 두고 이름표 폭에 걸친 칸의 기둥만 본다(기둥 1천 개대에서 이름표마다 전부 훑지 않게 · 적대적 리뷰 4회차)
  const CELL = 64;
  const grid = new Map();
  bare.forEach((p) => {
    for (let c = Math.floor((p.x - p.w / 2) / CELL); c <= Math.floor((p.x + p.w / 2) / CELL); c++) {
      if (!grid.has(c)) grid.set(c, []);
      grid.get(c).push(p);
    }
  });
  const near = (x, w, key) => {
    const got = new Set();
    for (let c = Math.floor((x - w / 2) / CELL); c <= Math.floor((x + w / 2) / CELL); c++) (grid.get(c) || []).forEach((p) => { if (p.key !== key) got.add(p); });
    return [...got];
  };
  const items = list.map((t) => {
    const q = side === 'squad' ? t.S : t.O;
    const [x, y] = pillarTagAnchor(t, side, proj);
    const b = tagBox(t, side, nameOf(t), isMine(t));
    // 평면 그림에는 기둥 위 경고 표가 없다(숫자를 빨갛게 칠한다) — 이름표를 올리지 않는다
    const over = t.a && t.x.total > PILLAR_OVER && !flat ? 20 : 0;
    const top = y - (b.top + over) * k;
    // 평면 그림의 아래 자리 — 윗면 가운데를 사이에 두고 위 자리와 마주 본다(윗면과 이름표 사이 틈이 같다)
    const cy = proj.iso(q.x, q.y, q.z)[1];
    const below = cy + (cy - (top + b.h * k));
    return { key: t.key, x, top, below, w: b.w * k, h: b.h * k, lead: b.lead, first: !b.lead && !!isFirst(t), order: proj.depth(q.x, q.y) };
  });
  items.sort((a, b) => (b.lead - a.lead) || (b.first - a.first) || (b.order - a.order));
  const placed = [];
  const out = [];
  items.forEach((it) => {
    let top = it.top;
    // 평면 그림 — 이름표가 다른 사람의 윗면(캐파 숫자)·판 이름을 덮지 않게, 위 자리가 막히면 아래 자리와 견줘 덜 덮는 쪽에 둔다.
    // 사람 윗면·다른 이름표를 덮는 것은 판 이름을 조금 덮는 것보다 무겁게 친다(soft = 판 이름)
    if (flat && obstacles.length) {
      const cost = (tp) => [...obstacles, ...placed].reduce((acc, p) => {
        if (p.key === it.key) return acc;
        const ox = Math.min(p.x + p.w / 2, it.x + it.w / 2) - Math.max(p.x - p.w / 2, it.x - it.w / 2);
        const oy = Math.min(p.top + p.h, tp + it.h) - Math.max(p.top, tp);
        return ox > 0 && oy > 0 ? acc + ox * oy * (p.soft ? 1 : 4) : acc;
      }, 0);
      const up = cost(top);
      if (up > 0 && cost(it.below) < up) top = it.below;
    }
    // 한 번 올릴 때마다 겹친 상자 하나의 위로 넘어가므로, 놓인 상자 수만큼이면 반드시 빈 자리에 닿는다.
    // 안 보이는 이름표는 기둥을 피하지 않는다(덮어도 안 보인다) — 보이는 이름표만 이름표 없는 기둥을 드러낸다
    const own = hidden.has(it.key) || !bare.length ? [] : near(it.x, it.w, it.key);
    const blocks = labels.length ? [...placed, ...labels] : placed;
    // 올림은 늘 위로만 가고 넘은 상자는 다시 걸리지 않는다 — 상자 수의 두 배면 기둥을 드러낸 마지막 올림 뒤에도 겹침을 한 번 더 본다
    for (let i = 0; i <= 2 * (blocks.length + own.length) + 1; i++) {
      const c = blocks.find((p) => boxHits(p, it.x, it.w, top, it.h));
      if (c) {
        // 판 이름은 비스듬한 네모 — 이름표 가로 자리 안에서 그 네모의 위 끝 바로 위로 올린다(감싼 사각형 위 끝까지 올리지 않는다)
        top = (c.poly ? quadTopIn(c.poly, it.x - it.w / 2, it.x + it.w / 2) : c.top) - it.h - 1;
        continue;
      }
      // 이름표 없는 기둥을 통째로 덮었으면 그 기둥 아래 끝이 reach 만큼 드러나게만 올린다(기둥 위로 다 넘기지 않는다)
      const p = own.find((q) => hidesPillar(q, it.x, it.w, top, it.h, reach));
      if (!p) break;
      top = p.top + p.h - Math.min(reach, p.h) - it.h;
    }
    const dy = it.top - top;
    const fold = !it.lead && !it.first && dy > it.h * PILLAR_TAG_FOLD_ROWS;
    const box = { key: it.key, x: it.x, top, w: it.w, h: it.h, dy, fold };
    if (!fold) placed.push(box);
    out.push(box);
  });
  return out;
}

export const PLATE_LABEL_MARGIN = 4;
/** 이름표 상자(가운데 x · 폭 w · 위 top · 높이 h)가 막는 것과 겹치나 — 판 이름(poly 가 있는 것)은 비스듬한 네모 그대로 견준다 */
function boxHits(p, x, w, top, h) {
  if (!(Math.abs(p.x - x) < (p.w + w) / 2 && top < p.top + p.h && top + h > p.top)) return false;
  if (!p.poly) return true;
  const rect = [[x - w / 2, top], [x + w / 2, top], [x + w / 2, top + h], [x - w / 2, top + h]];
  const axes = [[1, 0], [0, 1]];
  for (let i = 0; i < p.poly.length; i++) {
    const a = p.poly[i]; const b = p.poly[(i + 1) % p.poly.length];
    axes.push([a[1] - b[1], b[0] - a[0]]);
  }
  return axes.every(([ax, ay]) => {
    const pr = (pts) => { const v = pts.map(([px, py]) => px * ax + py * ay); return [Math.min(...v), Math.max(...v)]; };
    const [r0, r1] = pr(rect); const [q0, q1] = pr(p.poly);
    return r0 < q1 && q0 < r1;
  });
}

/** 볼록 네모 poly 의 가로 x0~x1 안쪽 부분에서 가장 위(작은 y) */
function quadTopIn(poly, x0, x1) {
  let best = Infinity;
  const take = (y) => { if (y < best) best = y; };
  poly.forEach(([px, py]) => { if (px >= x0 && px <= x1) take(py); });
  for (let i = 0; i < poly.length; i++) {
    const [ax, ay] = poly[i]; const [bx, by] = poly[(i + 1) % poly.length];
    [x0, x1].forEach((X) => {
      if ((X - ax) * (X - bx) <= 0 && ax !== bx) take(ay + ((X - ax) / (bx - ax)) * (by - ay));
    });
  }
  return best === Infinity ? Math.min(...poly.map((q) => q[1])) : best;
}

/**
 * 판 밑 이름 맞추기(pivit-work PW-3864) — 이름이 판 앞변(판 폭 − 여백)보다 길면 ① 층 접두(«트라이브 »)를 먼저 빼고
 * ② 그래도 길면 이름 끝을 «…»로 줄인다. 글자 자리·크기는 SquadPillarStage «PlateLabel» 과 같다(바닥 단위).
 * @param measure (text, size, weight) => 폭
 * @returns {{ text: string, layer: boolean, cut: boolean, w: number, h: number, size: number, k: number }}
 *   w = 그리는 글자 전체 폭(색 상자 포함 · 왼쪽 2 부터), h = 글자 줄 높이(판 앞변에서 바닥 쪽으로)
 */
export function fitPlateLabel(n, name, measure, room = Infinity, reserve = 0) {
  const text = String(name ?? '');
  // reserve — 이름 뒤에 붙는 글(«법인 N곳» · pivit-work PW-3939)의 폭. 그만큼 이름 자리를 줄인다
  const avail = Math.max(0, n.w - PLATE_LABEL_MARGIN - reserve);
  const ellipsize = (start, size, weight) => {
    const room = avail - start;
    if (measure(text, size, weight) <= room) return { text, cut: false };
    const ch = [...text];
    let lo = 1; let hi = ch.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (measure(`${ch.slice(0, mid).join('')}…`, size, weight) <= room) lo = mid; else hi = mid - 1;
    }
    const short = `${ch.slice(0, Math.max(1, lo)).join('')}…`;
    // 한 글자 + «…» 도 안 들어가는 아주 좁은 판 — 원래 글자보다 넓어지지 않게 «…» 만(그것도 안 되면 비운다)
    if (measure(short, size, weight) <= room) return { text: short, cut: true };
    return { text: measure('…', size, weight) <= room ? '…' : '', cut: true };
  };
  if (n.squad) {
    const r = ellipsize(16, 15, 700);
    return { ...r, layer: false, w: r.text ? 16 + measure(r.text, 15, 700) + reserve : 0, h: 24, size: 15, k: 1, v0: 6, v1: 22 };
  }
  if (n.kind === 'plate') {
    const r = ellipsize(2, 14, 700);
    return { ...r, layer: false, w: r.text ? 2 + measure(r.text, 14, 700) : 0, h: 22, size: 14, k: 1, v0: 5, v1: 21 };
  }
  // 받침 이름은 2.2배 — 다만 그 아래(감싼 받침의 이름 · 아래 줄 받침)까지 자리(room)가 모자라면 그만큼 줄인다(1배 아래로는 안 줄인다).
  // 그룹 받침 맨 아래 줄 트라이브 이름이 그룹 이름과 위아래로 붙어 겹쳤다(PW-3864 로컬 확인 1)
  const k = n.layer ? Math.max(1, Math.min(2.2, (room - 6) / 20)) : 1;
  const size = (n.kind === 'group' ? 17 : n.kind === 'div' ? 16 : 15) * k;
  const h = 20 * k + 6;
  // 글자가 실제로 차지하는 세로(바닥 단위) — 글자 줄 20k 에서 위로 글자 크기의 0.8, 아래로 0.25
  const band = { v0: Math.max(0, 20 * k - size * 0.8), v1: 20 * k + size * 0.25 };
  if (n.layer) {
    const pre = measure(`${n.layer} `, 12 * k, 600);
    const full = 2 + pre + measure(text, size, 700);
    if (full <= avail) return { text, cut: false, layer: true, w: full, h, size, k, ...band };
  }
  const r = ellipsize(2, size, 700);
  return { ...r, layer: false, w: r.text ? 2 + measure(r.text, size, 700) : 0, h, size, k, ...band };
}

/**
 * 판 밑 이름이 아래로 쓸 수 있는 자리(바닥 단위) — 이름은 판 앞변 5 아래에서 시작한다. 감싼 판의 이름이 시작하는 줄,
 * 같은 판 안 바로 아래 줄에서 가로로 겹치는 판의 윗변 중 가까운 것까지. 막는 것이 없으면 Infinity.
 * @returns Map<노드 id, number>
 */
export function plateLabelRooms(root) {
  const out = new Map();
  const walk = (p) => {
    const kids = p.children || [];
    kids.forEach((c) => {
      const start = c.ay + c.d + 5;
      let room = p.kind === 'root' || p.ay == null ? Infinity : p.ay + p.d + 5 - start;
      kids.forEach((sb) => {
        if (sb === c || sb.ay < c.ay + c.d) return;
        if (sb.ax >= c.ax + c.w || sb.ax + sb.w <= c.ax) return;
        room = Math.min(room, sb.ay - start);
      });
      out.set(c.id, room - 2);
      walk(c);
    });
  };
  walk(root);
  return out;
}

/**
 * 판 밑 이름이 화면에서 차지하는 자리 — 바닥에 비스듬히 누운 글자 띠(글자 폭 × 글자 높이)를 화면 네모(poly)로 낸다.
 * 감싼 사각형(x = 가운데 · top · w · h)은 빠른 거름용이고, 겹침은 poly 로 정확히 본다 — 사각형으로 막으면 빈 모서리까지 막혀
 * 앞줄 기둥 이름표가 괜히 접혔다(적대적 리뷰 1회차 · 70스쿼드에서 1/3). 자리 잡는 법은 «PlateLabel» 과 같다(plateLabelFrame — flip · 정면 세움 포함).
 */
export function plateLabelBoxes(n, fit, proj = PILLAR_PROJ0) {
  if (!fit.w) return [];
  const { lx, ly, m } = plateLabelFrame(n, proj, fit);
  const at = (u, v) => [lx + m[0] * u + m[2] * v, ly + m[1] * u + m[3] * v];
  const v0 = fit.v0 ?? 0; const v1 = fit.v1 ?? fit.h;
  const poly = [at(0, v0), at(fit.w, v0), at(fit.w, v1), at(0, v1)];
  const xs = poly.map((q) => q[0]); const ys = poly.map((q) => q[1]);
  const x0 = Math.min(...xs); const x1 = Math.max(...xs); const y0 = Math.min(...ys); const y1 = Math.max(...ys);
  return [{ key: `label:${n.id}`, x: (x0 + x1) / 2, top: y0, w: x1 - x0, h: y1 - y0, poly }];
}

/** @returns Map<key, dy> (화면 단위 · 위로 올린 거리, 배율 k 를 곱한 값) */
/**
 * @param {Array<{ key: string, x: number, top: number, w: number, h: number }>} [obstacles]  평면 그림에서 이름표가 피할 자리
 *   (사람 윗면 · 판 이름 — 화면 단위, x 는 가운데 · soft = 조금 덮어도 되는 판 이름). key 가 같은 이름표는 제 윗면을 피하지 않는다
 */
export function layoutTags(list, side, k, nameOf, isMine, proj = PILLAR_PROJ0, obstacles = [], opts = {}) {
  return new Map(placeTagBoxes(list, side, k, nameOf, isMine, proj, obstacles, opts).map((p) => [p.key, p.dy]));
}

// ── 찾기 (초성 포함) ──
const JAMO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
const cho = (s) => [...s].map((c) => {
  const v = c.charCodeAt(0) - 0xac00;
  return v >= 0 && v <= 11171 ? JAMO[Math.floor(v / 588)] : c;
}).join('');
export const normQuery = (s) => String(s || '').toLowerCase().replace(/\s+/g, '');
/** 글자가 들어 있거나, 찾는 말이 초성만이면 초성으로 들어 있나 */
export function pillarHit(text, q) {
  if (!q) return false;
  const t = normQuery(text);
  return t.includes(q) || ([...q].every((c) => JAMO.includes(c)) && cho(t).includes(q));
}

/** 살펴보기 단추 — 과부하 · 캐파 미설정 · 겸임 · 스쿼드 없음 */
export const PILLAR_CHIPS = [
  ['over', (x) => x.total > PILLAR_OVER],
  ['unset', (x) => x.as.some((a) => a.unset)],
  ['multi', (x) => x.as.length > 1],
  ['none', (x) => x.as.length === 0],
];

/** 스쿼드 기간 — `D-n` · 종료일 없음 · 종료일 n일 지남. today 는 'YYYY-MM-DD' */
export function squadPeriod(squad, today) {
  if (!squad?.endDate) return { kind: 'open' };
  const day = (s) => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10));
  const diff = Math.round((day(squad.endDate) - day(today)) / 86400000);
  return diff < 0 ? { kind: 'overdue', days: -diff } : { kind: 'left', days: diff };
}
