/**
 * 조직도 «법인 지도» 무대의 자리 계산 (pivit-work PW-3957 · 기획 screen-org-chart-entity.policy.md §2).
 * 그리는 무대는 스쿼드 «한눈에»(`SquadPillarStage` 의 `board`)이고, 여기서는 판 · 기둥이 설 바닥 자리만 정한다(순수 함수).
 *
 * 법인 = 판 · 최상위 조직 = 기둥(높이 = 인원). 줄은 바닥 기준 바둑판 — 모법인 깊이마다 앞쪽 다음 줄에 선다. 치수는 기획 시안 `entStage`.
 */
import { PILLAR } from './squadPillarLayout.js';

const CELL_X = 100; const CELL_Y = 84; const PAD = 26; const STRIP = 64; // STRIP = 판 앞줄, 대표 알약 자리
const GAP_X = 50; const GAP_Y = 130; const COLS = 3;
// PILLAR_MAX — 앞줄 판의 기둥과 그 위 글이 뒤 판(모법인)의 이름까지 올라가지 않는 높이. 넘으면 글이 모법인 조직처럼 읽혔다
const HALF = 15; const PER_PERSON = 2.2; const PILLAR_MAX = 56;
/** 판 밑 글 세 줄(이름 · 인원 · 파견)이 판 앞변에서 바닥으로 내려가는 길이 */
const LABEL_DOWN = 108;
/** 2D 에서 원은 판 앞쪽으로 내려선다 — 위쪽은 이름 · 대표 줄이 쓴다 */
export const FLAT_SHIFT = 52;

/** 최상위 조직 색 — 카드 막대(`.op-tone-*` · org_place.css)와 같은 토큰 · 같은 순서 */
const TONES = ['blue', 'pink', 'purple', 'green', 'orange', 'indigo', 'fuchsia', 'brand'];
export const toneColor = (tone) => `var(--utility-${tone == null ? 'gray' : TONES[tone % TONES.length]}-500)`;

function plateOf(card) {
  const n = card.bars.length;
  const cols = Math.max(COLS, Math.ceil(Math.sqrt(n * 1.7)));
  const rows = Math.max(1, Math.ceil(n / cols));
  return {
    kind: 'plate', id: card.id, name: card.name, card, cols, people: [], children: [],
    w: cols * CELL_X + PAD * 2, d: rows * CELL_Y + STRIP + PAD * 2, z: 0, t: PILLAR.plateT, top: PILLAR.plateT,
  };
}

/** 한 층의 법인은 몇 곳이든 한 줄에 선다 — 넘겨 세우면 모법인 선이 앞 줄 판 뒤로 지나가, 앞 줄 법인의 자법인으로 읽힌다 */
function placeRows(rows, parentOf) {
  const plates = []; const byId = new Map();
  let y = 0;
  rows.filter((row) => row.length > 0).forEach((row) => {
    const line = row.map(plateOf);
    const parent = row.length === 1 ? byId.get(parentOf.get(line[0].id)) : null;
    let x = parent ? parent.ax + parent.w / 2 - line[0].w / 2 : -(line.reduce((s, n) => s + n.w + GAP_X, -GAP_X)) / 2;
    const front = y + Math.max(...line.map((n) => n.d));
    line.forEach((n) => { n.ax = x; n.ay = y; n.front = front; x += n.w + GAP_X; plates.push(n); byId.set(n.id, n); });
    y = front + GAP_Y;
  });
  return { plates, byId };
}

/** 모법인 선이 지나는 바닥 점 — 두 줄 사이 빈 바닥으로만 지난다. 판 가운데끼리 곧게 이으면 먼 자법인의 선이 옆 판 밑으로 들어가 그 판의 선으로 읽힌다 */
const linkPoints = (from, to) => [
  [from.ax + from.w / 2, from.ay + from.d], [from.ax + from.w / 2, from.front], [to.ax + to.w / 2, to.ay],
];

/**
 * @param {object[][]} rows  모법인 깊이 줄마다 법인 카드(`orgEntityModel` 의 rows)
 * @param {[string, string][]} links  [모법인, 자법인]
 * @returns {{ model: object, plates: object[], links: { key, points: number[][] }[], tokens: object[], radius: (count: number) => number }}
 *   model = 무대가 받는 모양(`pillarModel()` 과 같은 칸)
 */
export function entityStageModel(rows, links) {
  const parentOf = new Map(links.map(([p, c]) => [c, p]));
  const max = Math.max(1, ...rows.flat().flatMap((c) => c.bars.map((b) => b.count)));
  const per = Math.min(PER_PERSON, PILLAR_MAX / max);
  const { plates, byId } = placeRows(rows, parentOf);
  const tokens = plates.flatMap((n) => n.card.bars.map((b, i, all) => {
    // 한 줄의 조직은 판 폭을 고르게 나눈다 — 조직이 적으면 이름 자리도 그만큼 넓다
    const inRow = Math.min(n.cols, all.length - Math.floor(i / n.cols) * n.cols);
    const cell = (n.w - PAD * 2) / inRow;
    const at = { x: n.ax + PAD + (i % n.cols + 0.5) * cell, y: n.ay + PAD + (Math.floor(i / n.cols) + 0.5) * CELL_Y, z: n.top };
    return {
      key: `${n.id}:${b.key}`, entityId: n.id, cell, name: b.name, count: b.count, color: toneColor(b.tone), half: HALF, h: b.count * per,
      a: { unset: false }, x: { id: `${n.id}:${b.key}`, total: 0 }, lead: false, head: false, top: true, bottom: true, O: at, S: at,
    };
  }));
  // 그림 범위에 기둥 위 글과 판 밑 글까지 넣는다(pillarViewBox)
  const peaks = [
    ...tokens.map((t) => ({ x: t.O.x, y: t.O.y, z: t.O.z + t.h, up: 36, down: 0 })),
    ...plates.flatMap((n) => [n.ax, n.ax + n.w].map((x) => ({ x, y: n.ay + n.d, z: 0, up: 0, down: 84 }))),
    // 바닥에 누운 아랫줄은 비스듬한 각에서 판보다 왼쪽으로 나간다 — 옆으로만 넓힌다(up 128 = 위아래 여백 없이 그 점까지)
    ...plates.map((n) => ({ x: n.ax, y: n.ay + n.d + LABEL_DOWN, z: 0, up: 128, down: 0 })),
  ];
  const tree = { kind: 'root', id: 'root', children: plates, w: 0, d: 0, peaks };
  const spread = Math.min(2.8, 26 / Math.sqrt(max));
  return {
    model: { sTree: tree, oTree: tree, tokens, agentTokens: [], persons: [], personById: new Map(), squadInfo: [], layers: 0, teamCount: 0, headcount: 0 },
    plates, tokens,
    links: links.filter(([p, c]) => byId.has(p) && byId.has(c)).map(([p, c]) => ({ key: `${p}>${c}`, points: linkPoints(byId.get(p), byId.get(c)) })),
    radius: (count) => 8 + Math.sqrt(count) * spread,
  };
}

/**
 * 기둥 위 글이 서로 · 다른 글(blocks)과 겹치면 위 · 아래 중 가까운 쪽으로 비켜 세운다 — 아래 글부터 제자리를 잡는다.
 * 위로만 비키면 뒤 판의 두 줄 글을 넘어 떠올라, 모법인 조직처럼 읽힌다. 아래는 제 기둥 위라 남의 것으로 안 읽힌다.
 * @param {{ key: string, x: number, y: number, w: number, h: number }[]} tags  x = 가운데 · y = 아래 끝
 * @param {{ x: number, y: number, w: number, h: number }[]} blocks  같은 모양의 피할 자리
 * @returns {Map<string, number>}  key → 아래 끝 y
 */
export function liftEntityTags(tags, blocks = []) {
  const placed = [...blocks];
  const out = new Map();
  [...tags].sort((a, b) => b.y - a.y).forEach((t) => {
    const slide = (next) => {
      let at = t.y;
      for (let guard = 0; guard <= placed.length; guard++) {
        const hit = placed.find((p) => Math.abs(p.x - t.x) < (p.w + t.w) / 2 && at > p.y - p.h && at - t.h < p.y);
        if (!hit) break;
        at = next(hit);
      }
      return at;
    };
    const up = slide((hit) => hit.y - hit.h - 1); const down = slide((hit) => hit.y + t.h + 1);
    const y = down - t.y < t.y - up ? down : up;
    placed.push({ ...t, y });
    out.set(t.key, y);
  });
  return out;
}

/** 이름만 줄여 폭에 맞춘다 — 인원 수는 이름 밖에 따로 그려 잘리지 않는다 */
export function cutName(name, room, measure) {
  const text = String(name ?? '');
  if (measure(text) <= room) return text;
  const ch = [...text];
  let n = ch.length - 1;
  while (n > 1 && measure(`${ch.slice(0, n).join('')}…`) > room) n--;
  return `${ch.slice(0, n).join('')}…`;
}
