// 간트에서 한 사람 행의 기록을 위아래 «단»으로 나누는 계산 (pivit-work PW-3564 · 정책서 B. TimeLine screen-timeline-feed §5-E B).
// 화면 부품이 아니라 순수 계산이다 — NameColumn(왼쪽 이름 칸 높이)과 TimelineGrid(막대·스니핏 자리)가 같은 결과로 행 높이를 맞춘다.
//
// 규칙(정책서 §5-E B):
// - 단을 받는 것: 그 사람이 참석자인 회의 막대(바쁨 막대 포함) · 그 사람의 스니핏 칸.
// - 겹침: 그려진 가로 구간이 겹칠 때. 앞 끝 = 뒤 시작은 겹침이 아니다.
// - 단 순서: 시작이 이른 것이 위 → 같으면 긴 것이 위 → 같으면 회의·바쁨 막대가 스니핏보다 위 → 제목 가나다순.
// - 한 행은 최대 3단. 한 자리에서 겹치는 기록이 넷 이상이면 위 두 단에 앞선 둘, 셋째 단에 «+N» 칸(N = 그리지 않은 나머지 수).
// - 단이 하나뿐인 행은 지금 높이(ROW_H) 그대로다.
import { HOURS, HOUR_W, ROW_H } from './constants.js';

// 단 높이·여백(개발이 정함 · 정책서 §5-E D). 단 하나 = 34 + 52 = 86 = ROW_H 라 겹침 없는 행은 그대로다.
export const LANE_H = 52;
export const ROW_PAD_Y = (ROW_H - LANE_H) / 2;
export const MAX_LANES = 3;
// 막대 곡선·표지가 그리는 둘레와 스니핏 칸 둘레 여백 — TimelineGrid 와 같은 값.
export const SNIPPET_INSET_X = 3;

/** 단이 n 개인 행의 높이. 1단 = ROW_H(86), 2단 = 138, 3단 = 190. */
export function rowHeightForLanes(laneCount) {
  const n = Math.max(1, laneCount || 1);
  return n === 1 ? ROW_H : ROW_PAD_Y * 2 + LANE_H * n;
}

/** 행 위쪽에서 n 번째 단 가운데까지의 거리. */
export function laneCenterOffset(lane) {
  return ROW_PAD_Y + LANE_H * lane + LANE_H / 2;
}

const totalInnerW = () => HOURS.length * HOUR_W;

/** 회의 막대가 그려지는 가로 구간(px) — TimelineGrid 의 gradientLeft/Width 와 같다. */
export function meetingSpan(mt) {
  const left = (mt.startHour - HOURS[0]) * HOUR_W + 2;
  return { start: left, end: left + mt.durationH * HOUR_W - 4 };
}

/** 스니핏 칸이 그려지는 가로 구간(px) — 23시대는 마지막 칸에 붙여 그린다. */
export function snippetSpan(s) {
  const width = HOUR_W - SNIPPET_INSET_X * 2;
  const rawLeft = (s.hour - HOURS[0]) * HOUR_W + SNIPPET_INSET_X;
  const left = Math.max(0, Math.min(rawLeft, totalInnerW() - width - SNIPPET_INSET_X));
  return { start: left, end: left + width, left, width };
}

export const meetingKey = (mt) => `m:${mt.id}`;
export const snippetKey = (s) => `s:${s.id}`;

const byTitle = (a, b) => String(a.title ?? '').localeCompare(String(b.title ?? ''), 'ko');

function compareItems(a, b) {
  if (a.start !== b.start) return a.start - b.start;
  const la = a.end - a.start;
  const lb = b.end - b.start;
  if (la !== lb) return lb - la;
  if (a.kind !== b.kind) return a.kind === 'meeting' ? -1 : 1;
  return byTitle(a, b);
}

// 한 묶음(서로 이어져 겹치는 기록들)을 단에 넣는다. maxLanes 가 있으면 그 단 수 안에서만 넣고 못 넣은 것을 돌려준다.
function packCluster(items, maxLanes) {
  const laneEnds = [];
  const placed = [];
  const rest = [];
  items.forEach((it) => {
    let lane = laneEnds.findIndex((end) => end <= it.start);
    if (lane < 0) {
      if (laneEnds.length >= maxLanes) {
        rest.push(it);
        return;
      }
      lane = laneEnds.length;
      laneEnds.push(0);
    }
    laneEnds[lane] = it.end;
    placed.push({ ...it, lane });
  });
  return { placed, rest, laneCount: laneEnds.length };
}

/**
 * 한 사람 행의 기록 → 단.
 * items: [{ key, kind: 'meeting'|'snippet', start, end, title }]
 * 돌려주는 것: { laneCount, lanes: Map<key, lane>, hiddenLane: Map<key, lane>, plus: [{ lane, start, end, items }] }
 *   hiddenLane — «+N» 칸에 들어가 그리지 않은 기록(그 사람 행의 표지는 «+N» 단 높이에 둔다).
 */
export function layoutRowLanes(items) {
  const sorted = [...items].sort(compareItems);
  const lanes = new Map();
  const hiddenLane = new Map();
  const plus = [];
  let laneCount = sorted.length ? 1 : 0;

  // 이어져 겹치는 묶음으로 나눈다(끝 = 시작은 끊긴다).
  const clusters = [];
  let cur = null;
  sorted.forEach((it) => {
    if (cur && it.start < cur.end) {
      cur.items.push(it);
      cur.end = Math.max(cur.end, it.end);
    } else {
      cur = { items: [it], end: it.end };
      clusters.push(cur);
    }
  });

  clusters.forEach((cl) => {
    let { placed, laneCount: n } = packCluster(cl.items, Infinity);
    if (n > MAX_LANES) {
      // 한 자리에서 넷 이상 겹침 — 위 두 단에 앞선 둘, 셋째 단에 «+N».
      // 단 «한 자리에서 겹치는 기록이 셋 이하면 다 그린다»: 자기 구간 어디서도 넷 미만으로만 겹치는 기록은 셋째 단에 그린다.
      const depthOf = (it) =>
        Math.max(
          ...cl.items
            .filter((o) => o.start < it.end && it.start < o.end)
            .flatMap((o) => [o.start, it.start])
            .filter((x) => x >= it.start && x < it.end)
            .map((x) => cl.items.filter((o) => o.start <= x && x < o.end).length),
        );
      const laneEnds = [0, 0, 0];
      placed = [];
      const hidden = [];
      cl.items.forEach((it) => {
        let lane = laneEnds.slice(0, MAX_LANES - 1).findIndex((end) => end <= it.start);
        if (lane < 0 && laneEnds[MAX_LANES - 1] <= it.start && depthOf(it) < MAX_LANES + 1) lane = MAX_LANES - 1;
        if (lane < 0) {
          hidden.push(it);
          return;
        }
        laneEnds[lane] = it.end;
        placed.push({ ...it, lane });
      });
      // 가려진 기록은 이어져 겹치는 묶음마다 «+N» 칸 하나.
      const plusLane = MAX_LANES - 1;
      let grp = null;
      const groups = [];
      hidden.forEach((h) => {
        if (grp && h.start < grp.end) {
          grp.items.push(h);
          grp.end = Math.max(grp.end, h.end);
        } else {
          grp = { items: [h], start: h.start, end: h.end };
          groups.push(grp);
        }
      });
      groups.forEach((g) => plus.push({ lane: plusLane, start: g.start, end: g.end, items: g.items }));
      hidden.forEach((h) => hiddenLane.set(h.key, plusLane));
      n = MAX_LANES;
    }
    placed.forEach((p) => lanes.set(p.key, p.lane));
    laneCount = Math.max(laneCount, n);
  });

  return { laneCount, lanes, hiddenLane, plus };
}

/**
 * 간트 전체 단 나누기.
 *  rows       — [{ memberId }] 그려지는 사람 행(접힌 그룹의 사람은 빼고 준다 = 안 보이는 기록은 단을 안 차지한다)
 *  meetings   — 그 날의 회의(바쁨 막대 포함, participants 에 사람 id)
 *  snippets   — 그 날의 스니핏(memberId · hour)
 * 돌려주는 것: Map<memberId, { laneCount, height, lanes, hiddenLane, plus }>
 */
export function layoutGanttRows({ rows, meetings, snippets }) {
  const rowIds = new Set(rows.map((r) => r.memberId));
  const itemsOf = new Map();
  const push = (mid, it) => {
    if (!itemsOf.has(mid)) itemsOf.set(mid, []);
    itemsOf.get(mid).push(it);
  };
  (meetings || []).forEach((mt) => {
    const span = meetingSpan(mt);
    // 같은 사람이 participants 에 두 번 들어와도 그 행의 기록은 하나다(구글 일정 참석자 중복).
    [...new Set(mt.participants || [])].forEach((pid) => {
      if (!rowIds.has(pid)) return;
      push(pid, { key: meetingKey(mt), kind: 'meeting', title: mt.title, ref: mt, ...span });
    });
  });
  (snippets || []).forEach((s) => {
    if (typeof s.hour !== 'number' || !rowIds.has(s.memberId)) return;
    const span = snippetSpan(s);
    push(s.memberId, { key: snippetKey(s), kind: 'snippet', title: s.text, ref: s, start: span.start, end: span.end });
  });

  const out = new Map();
  rows.forEach(({ memberId }) => {
    const one = layoutRowLanes(itemsOf.get(memberId) || []);
    out.set(memberId, { ...one, height: rowHeightForLanes(one.laneCount) });
  });
  return out;
}

/**
 * 여러 사람 회의의 제목 알약 높이 — 참석자 표지 높이의 평균에서 시작해, 다른 기록(한 줄·스니핏 칸·«+N» 칸)이나
 * 이미 놓은 다른 알약과 겹치면 겹치지 않는 가장 가까운 자리로 옮긴다(정책서 §5-E B «여러 사람 회의»).
 *  ideal      — 곡선이 모이는 높이의 평균
 *  range      — [위, 아래] 알약 가운데가 놓일 수 있는 범위(참석자 행 묶음 안)
 *  obstacles  — [{ top, bottom, start, end }] 가로 구간이 [start,end] 와 겹치는 것만 센다
 */
export const PILL_H = 36;
export function placeTitleY({ ideal, range, span, obstacles }) {
  const half = PILL_H / 2;
  const hits = (cy) =>
    obstacles.some(
      (o) => o.start < span.end && span.start < o.end && o.top < cy + half && cy - half < o.bottom,
    );
  const [lo, hi] = range;
  const clamp = (v) => Math.max(lo, Math.min(hi, v));
  const start = clamp(ideal);
  if (!hits(start)) return start;
  for (let d = 1; d <= hi - lo; d += 1) {
    const up = start - d;
    if (up >= lo && !hits(up)) return up;
    const down = start + d;
    if (down <= hi && !hits(down)) return down;
  }
  return start;
}
