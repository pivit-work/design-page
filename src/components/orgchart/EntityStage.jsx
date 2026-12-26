import { memo, useCallback, useMemo } from 'react';
import SquadPillarStage from './SquadPillarStage.jsx';
import { EntityFlagGlyph, countryCodeOf, entityTone } from './EntityParts.jsx';
import { FLAT_SHIFT, cutName, entityStageModel, liftEntityTags } from './entityStageLayout.js';
import { isFlatProj, mixWhite, pillarPts, plateLabelFrame } from './squadPillarLayout.js';
import { roundPath, textW } from './squadPillarShapes.js';

/**
 * 조직도 «법인 지도» 무대 (pivit-work PW-3957 · 기획 screen-org-chart-entity.policy.md §2).
 * 카메라 · 단추 줄 · 끌기 · 확대 · 3D 몸은 스쿼드 «한눈에» 무대(`SquadPillarStage`)가 맡고, 여기서는 판 위 글 · 바닥 선 · 2D 원을 그린다.
 *
 * @param {object} model  `OrgEntityCanvas` 의 model — rows · links · total · entityCount
 * @param {(entityId: string) => void} onPick
 */
export default function EntityStage({ model, onPick, L }) {
  // 고른 법인 · 찾기로 model 이 새로 와도 판 자리 값이 같으면 3D 장면을 다시 짓지 않는다
  const layoutKey = JSON.stringify([model.rows.map((r) => r.map(({ selected, ...card }) => card)), model.links]);
  const laid = useMemo(() => entityStageModel(...JSON.parse(layoutKey)), [layoutKey]);
  const selectedId = model.rows.flat().find((c) => c.selected)?.id ?? null;
  const tints = useMemo(() => laid.plates.map((n) => `${n.id}\tvar(--colors-${toneName(n.card.color)}-500)\t0`).join('\n'), [laid]);
  const render = useCallback((view) => <EntityStageArt laid={laid} selectedId={selectedId} L={L} {...view} />, [laid, selectedId, L]);
  const board = useMemo(() => ({ model: laid.model, tints, onPick, render }), [laid, tints, onPick, render]);
  return (
    <section data-testid="org-entity-map">
      <div className="op-country-head">
        <span className="pj-table-title">{L('entity.mapTitle')}</span>
        <span className="pj-table-subtitle oe-detail-meta">{L('entity.stageMeta', { entities: model.entityCount, count: model.total })}</span>
      </div>
      <SquadPillarStage side="org" squads={NONE} people={NONE} board={board} />
    </section>
  );
}
const NONE = [];
/** 판 밑 글은 옆 판과의 사이(50)로 이만큼 나가도 옆 글과 닿지 않는다 */
const LABEL_OVER = 34;
/** 2D 글자를 멀리서 키우는 상한 — 판 안에 들어가는 만큼 */
const FLAT_K_MAX = 1.75;
/** 2D 에서 인원을 아랫줄로 내린 판에 파견 줄까지 있을 때의 상한 — 세 줄이 조직 원 위에서 끝나는 만큼 */
const FLAT_K_THREE = 1.7;
/** 2D 판 안쪽 좌우 여백 */
const FLAT_PAD = 16;
/** 3D 판 밑 글을 멀리서 키우는 상한 — 앞줄 판과의 사이에 들어가는 만큼(한 줄 · 두 줄 · 세 줄) */
const LABEL_K = [2.2, 1.8, 1.55];
/** 줄 사이(보조 글자의 배수) — 세 줄이면 조금 좁혀 글자를 덜 줄인다 */
const linePitch = (lines) => (lines > 2 ? 1.35 : 1.5);
/** 판 폭을 넘치는 이름 줄에서 이름 · 인원 글자를 이만큼까지만 작게 쓴다 — 더 줄이면 멀리서 안 읽힌다 */
const NAME_MIN = 0.75; const COUNT_MIN = 0.85;
/** 2D 조직 이름 · 인원 글자(보조 글자의 배수) · 옆 이름과의 틈 */
const FLAT_UNIT = 0.92; const UNIT_GAP = 6;
const toneName = (color) => entityTone(color).slice('oe-c-'.length);

const translate = (x, y) => `translate(${x.toFixed(1)} ${y.toFixed(1)})`;
const measure = (size, weight) => (text) => textW(text, size, weight);

/** 기둥 하나의 겉모양 세 면 — 앞(바닥 y) · 옆(바닥 x) · 위 */
function pillarFaces(t, iso) {
  const { x, y, z } = t.O; const s = t.half; const top = z + t.h;
  return [
    pillarPts([[x - s, y + s, top], [x + s, y + s, top], [x + s, y + s, z], [x - s, y + s, z]], iso),
    pillarPts([[x + s, y + s, top], [x + s, y - s, top], [x + s, y - s, z], [x + s, y + s, z]], iso),
    pillarPts([[x - s, y - s, top], [x + s, y - s, top], [x + s, y + s, top], [x - s, y + s, top]], iso),
  ];
}
/** 기둥이 보이는 자리 — 마름모라 네 귀퉁이가 비어, 폭은 조금 좁혀 잰다 */
function pillarBox(t, iso) {
  const { x, y, z } = t.O; const s = t.half;
  const pts = [z, z + t.h].flatMap((h) => [[-s, -s], [s, -s], [s, s], [-s, s]].map(([dx, dy]) => iso(x + dx, y + dy, h)));
  const xs = pts.map((p) => p[0]); const ys = pts.map((p) => p[1]);
  const top = Math.min(...ys); const bottom = Math.max(...ys); const l = Math.min(...xs); const r = Math.max(...xs);
  return { key: t.key, x: (l + r) / 2, y: bottom, w: (r - l) * 0.8, h: bottom - top };
}
const platePath = (n, iso, z = n.top) => roundPath(n.ax, n.ay, n.w, n.d, 8, z, iso);
const plateLayers = (n) => { const out = []; for (let z = n.z; z < n.top; z += 2) out.push(z); return out; };
const isEmptyCard = (c) => c.count === 0 && !c.concurrent && !c.dispatched;

const EntityStageArt = memo(function EntityStageArt({ laid, selectedId, L, proj, solid, k, z, uid, vb }) {
  const { plates, tokens, links, radius } = laid;
  const { iso } = proj;
  const flat = isFlatProj(proj);
  const depth = (n) => proj.depth(n.ax + n.w / 2, n.ay + n.d / 2);
  const ordered = [...plates].sort((a, b) => depth(a) - depth(b));
  const pillars = flat ? [] : [...tokens].sort((a, b) => proj.depth(a.O.x, a.O.y) - proj.depth(b.O.x, b.O.y));
  const lineMask = `es-line-${uid}`; const frontMask = `es-front-${uid}`;
  const selected = plates.find((n) => n.id === selectedId);
  // 인원을 이름 뒤에 쓰면 이름이 잘리는 판이 한 곳이라도 있으면 모든 판이 인원을 아랫줄에 쓴다(판마다 줄 순서가 같게).
  // 글자가 가장 클 때(멀리서 볼 때)로 재서, 확대 · 기울기에 줄 수가 바뀌지 않는다
  const wrap = plates.some((n) => (flat ? flatFit(n, n.w * proj.ux[0], FLAT_K_MAX, false, L) : floorFit(n, LABEL_K[n.card.dispatched > 0 ? 1 : 0], false, L)).line.cut);
  // 2D 원 아래 «{조직} n명»이 한 줄에 다 안 들어가는 조직이 한 곳이라도 있으면 모든 원이 인원을 이름 아랫줄에 쓴다 — 위 wrap 과 같은 까닭 · 같은 재는 법
  const stack = flat && tokens.some((t) => {
    const size = 13 * FLAT_K_MAX * FLAT_UNIT;
    return textW(t.name, size, 700) + unitCountW(L('entity.stageUnitCount', { count: t.count }), size) > t.flatCell * proj.ux[0] - UNIT_GAP;
  });
  const bodies = pillars.flatMap((t) => pillarFaces(t, iso).map((pts, i) => <polygon key={`${t.key}|${i}`} points={pts} />));
  const labels = new Map(plates.map((n) => [n.id, flat ? null : floorLabel(n, proj, z, wrap, L)]));
  const mids = new Map(plates.map((n) => [n.id, flat ? null : plateMid(n, proj, k, L)]));
  const tagSize = 15 * k;
  const tags = pillars.map((t) => {
    const count = L('entity.stageUnitCount', { count: t.count });
    const countW = textW(count, tagSize, 500) + tagSize * 0.3;
    const name = cutName(t.name, 210 - countW, measure(tagSize, 700));
    const [x, y] = iso(t.O.x, t.O.y, t.O.z + t.h);
    return { key: t.key, t, name, count, x, y: y - 6, w: textW(name, tagSize, 700) + countW + 4, h: tagSize * 1.2 };
  }).map((t) => ({ ...t, side: Math.max(0, t.w / 2 - tagSize) }));
  const lifted = liftEntityTags(tags, [...labels.values(), ...mids.values()].flatMap((l) => l?.boxes ?? []), pillars.map((t) => pillarBox(t, iso)));

  return (
    <g data-testid="entity-stage-art" data-dim={flat ? '2d' : '3d'}>
      <mask id={lineMask} maskUnits="userSpaceOnUse" x={vb.x} y={vb.y} width={vb.w} height={vb.h}>
        <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="white" />
        <g fill="black">{plates.flatMap((n) => plateLayers(n).concat(n.top).map((z) => <path key={`${n.id}|${z}`} d={platePath(n, iso, z)} />))}{bodies}</g>
      </mask>
      <mask id={frontMask} maskUnits="userSpaceOnUse" x={vb.x} y={vb.y} width={vb.w} height={vb.h}>
        <rect x={vb.x} y={vb.y} width={vb.w} height={vb.h} fill="white" />
        <g fill="black">{bodies}</g>
      </mask>
      <g mask={`url(#${lineMask})`} pointerEvents="none" data-testid="entity-stage-links">
        {links.map(({ key, points }) => (
          <path key={key} data-entity-link={key} className="es-link" d={`M${points.map(([x, y]) => iso(x, y, 0).map((v) => v.toFixed(1)).join(' ')).join('L')}`} />
        ))}
      </g>
      {ordered.map((n) => (
        <g
          key={n.id} data-board-plate={n.id} data-entity-plate={n.id} className={`es-plate ${entityTone(n.card.color)}`}
          role="button" tabIndex={0} aria-pressed={n.id === selectedId} aria-label={L('entity.plateAria', { name: n.card.name })}
        >
          <title>{n.card.name}</title>
          {!solid && plateLayers(n).map((z) => <path key={z} d={platePath(n, iso, z)} style={{ fill: mixWhite('var(--oe-c)', 34) }} />)}
          <path className="es-plate-top" d={platePath(n, iso)} style={{ fill: solid ? 'transparent' : mixWhite('var(--oe-c)', 12) }} />
          {pillars.filter((t) => t.entityId === n.id).map((t) => (
            <g key={t.key} data-entity-pillar={t.key} data-count={t.count} data-height={t.h.toFixed(2)}>
              {pillarFaces(t, iso).map((pts, i) => <polygon key={i} points={pts} style={{ fill: solid ? 'transparent' : mixWhite(t.color, [72, 92, 42][i]) }} />)}
            </g>
          ))}
        </g>
      ))}
      {selected && (
        <path className="es-picked" data-entity-picked={selected.id} mask={`url(#${frontMask})`} d={platePath(selected, iso)} />
      )}
      {plates.map((n) => (
        <g key={n.id} data-board-plate={n.id} data-entity-text={n.id} className={`es-text ${entityTone(n.card.color)}`}>
          <title>{n.card.name}</title>
          {flat ? <FlatPlate n={n} tokens={tokens} radius={radius} proj={proj} k={Math.min(FLAT_K_MAX, Math.max(1, 0.75 / z))} wrap={wrap} stack={stack} uid={uid} L={L} /> : (
            <>
              {labels.get(n.id).node}
              {mids.get(n.id).node}
            </>
          )}
        </g>
      ))}
      {tags.map(({ key, t, name, count, x }) => (
        <g key={key} data-board-plate={t.entityId} data-entity-tag={key} className="es-text" transform={translate(lifted.get(key).x, lifted.get(key).y)}>
          <title>{`${t.name} ${count}`}</title>
          <UnitText name={name} count={count} size={tagSize} />
        </g>
      ))}
    </g>
  );
});

/** 한 줄로 쓸 때 이름 뒤에 붙는 인원의 폭(빈칸 포함) */
const unitCountW = (count, size) => textW(count, size, 500) + size * 0.3;

/** 판 하나의 2D 조직 이름 크기 — 가장 긴 이름에 맞춰 NAME_MIN 까지 함께 줄인다. 그래도 안 들어가는 아주 긴 이름은 «…» 로 줄이므로 세지 않는다 */
function flatUnitSize(tokens, base, roomOf) {
  const fits = tokens.map((t) => (roomOf(t) / textW(t.name, base, 700)) * 0.99).filter((v) => v >= NAME_MIN);
  return base * Math.min(1, ...fits);
}

function UnitText({ name, count, size, stack = false }) {
  if (stack) {
    return (
      <>
        <text className="es-ink es-halo" textAnchor="middle" fontSize={size} fontWeight={700}>{name}</text>
        <text className="es-sub es-halo" y={size * 1.15} textAnchor="middle" fontSize={size} fontWeight={500}>{count}</text>
      </>
    );
  }
  return (
    <text className="es-ink es-halo" textAnchor="middle" fontSize={size} fontWeight={700}>
      {name} <tspan className="es-sub" fontWeight={500}>{count}</tspan>
    </text>
  );
}

const countText = (card, L) => `${L('entity.cardCount', { count: card.count })}${card.concurrent > 0 ? ` ${L('entity.cardConcurrent', { count: card.concurrent })}` : ''}`;

/**
 * 이름과 인원을 room 안에 놓는다. 넘치면 글자를 NAME_MIN · COUNT_MIN 까지 작게 쓰고, 그래도 넘치면 이름만 «…» 로 줄인다.
 * wrap 이면 인원이 아랫줄이라 이름이 room 을 혼자 쓴다
 */
function fitLabel({ card, count, size, countSize, countWeight, room, minApart, wrap, L }) {
  const nameW = nameLine(card, size, Infinity, L).end;
  const fullCountW = textW(count, countSize, countWeight);
  const countK = Math.max(COUNT_MIN, Math.min(1, (room - minApart) / (wrap ? fullCountW : nameW + fullCountW)));
  const nameRoom = wrap ? room : room - minApart - fullCountW * countK;
  // 0.99 — 딱 맞는 폭에서 소수점 차이로 마지막 글자가 잘리지 않게
  const nameK = Math.max(NAME_MIN, Math.min(1, (nameRoom / nameW) * 0.99));
  const countW = textW(count, countSize * countK, countWeight);
  return { size: size * nameK, countSize: countSize * countK, countW, line: nameLine(card, size * nameK, wrap ? room : room - minApart - countW, L) };
}

const floorFit = (n, s, wrap, L) => fitLabel({
  card: n.card, count: countText(n.card, L), size: 20 * s, countSize: 17 * s, countWeight: 600, room: n.w + LABEL_OVER, minApart: 8 * s, wrap, L,
});
const flatFit = (n, w, k, wrap, L) => fitLabel({
  card: n.card, count: countText(n.card, L), size: 17 * k, countSize: 15 * k, countWeight: 500, room: w - FLAT_PAD * 2, minApart: 12, wrap, L,
});

/** 국기 · 이름 · 본사 알약 한 줄 — 원점은 글자 밑줄 왼쪽. room 안에 이름만 줄인다 */
function nameLine(card, size, room, L) {
  const flagW = countryCodeOf(card.country) ? size * 1.5 : 0;
  const pill = card.isHq ? L('entity.hqPill') : null;
  const pillSize = size * 0.7;
  const pillW = pill ? textW(pill, pillSize, 700) + size * 0.7 : 0;
  const nameRoom = Math.max(size * 2, room - flagW - size * 0.3 - (pillW ? pillW + size * 0.4 : 0));
  const name = cutName(card.name, nameRoom, measure(size, 700));
  const x = flagW ? flagW + size * 0.3 : 0;
  const nameEnd = x + textW(name, size, 700);
  return {
    cut: name !== card.name,
    end: pill ? nameEnd + size * 0.4 + pillW : nameEnd,
    node: (
      <>
        {flagW > 0 && <EntityFlagGlyph country={card.country} x={0} y={-size * 0.88} width={flagW} height={size} />}
        <text x={x} y={0} className="es-ink es-halo" fontSize={size} fontWeight={700} data-entity-name={card.id}>{name}</text>
        {pill && (
          <g transform={translate(nameEnd + size * 0.4, 0)} data-entity-hq="">
            <rect y={-size * 0.86} width={pillW} height={size * 1.06} rx={size * 0.3} className="es-hq" />
            <text x={pillW / 2} y={-size * 0.08} textAnchor="middle" className="es-hq-text" fontSize={pillSize} fontWeight={700}>{pill}</text>
          </g>
        )}
      </>
    ),
  };
}

/** 3D — 판 앞변 바닥에 누운 이름 · 인원(wrap 이면 아랫줄) · 파견 줄(정면이면 선다). boxes = 기둥 위 글이 피할 자리 */
function floorLabel(n, proj, z, wrap, L) {
  const { card } = n;
  const count = countText(card, L);
  // 앞줄 판과의 사이가 화면에서 좁아지면(많이 기울였을 때) 선 글자가 앞 판을 덮지 않게 줄인다
  const lines = 1 + (wrap ? 1 : 0) + (card.dispatched > 0 ? 1 : 0);
  const up = Math.min(1, Math.max(0, proj.up || 0));
  const k = Math.min(LABEL_K[lines - 1], Math.max(1, 0.95 / z));
  const room = 124 * Math.abs(proj.uy[1]);
  const tight = Math.min(k, lines > 2 ? (room - 12) / (18 + 32 * linePitch(lines)) : room / (28 * lines));
  const s = k + (tight - k) * up;
  const { size, countSize, countW, line } = floorFit(n, s, wrap, L);
  const sub = 16 * s; const step = sub * linePitch(lines);
  const away = card.dispatched > 0 ? L('entity.dispatchedIn', { count: card.dispatched }) : null;
  const { lx, ly, m } = plateLabelFrame(n, proj, { v0: 4 });
  const base = 4 + Math.max(size, wrap ? 0 : countSize) * 0.9;
  const countX = wrap ? 0 : line.end + size * 0.4; const countY = wrap ? step : 0;
  const width = Math.max(line.end, countX + countW, away ? textW(away, sub, 500) : 0); const height = base + (lines - 1) * step + 6;
  const at = (u, v) => [lx + m[0] * u + m[2] * v, ly + m[1] * u + m[3] * v];
  const boxes = [];
  for (let u = 0; u < width; u += 24) {
    const c = [at(u, 0), at(u + 24, 0), at(u, height), at(u + 24, height)];
    const X = c.map((p) => p[0]); const Y = c.map((p) => p[1]);
    boxes.push({ x: (Math.min(...X) + Math.max(...X)) / 2, y: Math.max(...Y), w: Math.max(...X) - Math.min(...X), h: Math.max(...Y) - Math.min(...Y) });
  }
  return {
    boxes,
    node: (
      <g transform={`matrix(${m.map((v) => v.toFixed(4)).join(' ')} ${lx.toFixed(1)} ${ly.toFixed(1)})`} data-entity-label={n.id}>
        <g transform={translate(0, base)}>
          {line.node}
          <text x={countX} y={countY} className="es-sub es-halo" fontSize={countSize} fontWeight={600} data-entity-count={n.id}>{count}</text>
          {away && <text x={0} y={countY + step} className="es-sub es-halo" fontSize={sub} fontWeight={500} data-entity-dispatched={n.id}>{away}</text>}
        </g>
      </g>
    ),
  };
}

/** 흰 알약 «대표 {이름}» — 원점은 왼쪽 위. room 을 넘치면 NAME_MIN 까지 작게 쓰고, 그래도 넘치면 줄인다 */
function repPill({ name, size: base, room, L }) {
  const full = L('entity.cardRep', { name });
  const size = base * Math.max(NAME_MIN, Math.min(1, (room / (textW(full, base, 600) + base * 1.4)) * 0.99));
  const dy = (base - size) * 0.9; // 작아져도 줄 가운데에 선다
  const text = cutName(full, room - size * 1.4, measure(size, 600));
  const w = textW(text, size, 600) + size * 1.4;
  return {
    w,
    node: (
      <>
        {text !== full && <title>{full}</title>}
        <rect y={dy} width={w} height={size * 1.8} rx={size * 0.9} className="es-rep" />
        <text x={w / 2} y={dy + size * 1.25} textAnchor="middle" className="es-ink" fontSize={size} fontWeight={600}>{text}</text>
      </>
    ),
  };
}

/** 3D 판 윗면 — 앞줄 가운데 대표 알약 · 빈 법인이면 가운데 «구성원 없음». boxes = 기둥 위 글이 피할 자리 */
function plateMid(n, proj, k, L) {
  const { card } = n;
  const cx = n.ax + n.w / 2;
  let rep = null; let box = null;
  if (card.rep) {
    const pill = repPill({ name: card.rep, size: 13 * k, room: 230, L });
    const [x, y] = proj.iso(cx, n.ay + n.d - 30, n.top);
    box = { x, y: y - 12 * k + 13 * k * 1.8, w: pill.w, h: 13 * k * 1.8 };
    rep = <g transform={translate(x - pill.w / 2, y - 12 * k)} data-entity-rep={n.id}>{pill.node}</g>;
  }
  const [ex, ey] = proj.iso(cx, n.ay + n.d / 2 - (card.rep ? 24 : 0), n.top);
  return {
    boxes: box ? [box] : [],
    node: (
      <>
        {rep}
        {isEmptyCard(card) && <text x={ex} y={ey + 5} textAnchor="middle" className="es-sub" fontSize={16 * k} fontWeight={600} data-entity-empty={n.id}>{L('entity.cardEmpty')}</text>}
      </>
    ),
  };
}

/** 2D 판 — 위 띠(법인 색) · 이름 줄 · 대표 줄 · 최상위 조직 원. 오른쪽 끝은 위에서부터 인원 · 파견(wrap 이면 한 줄씩 내려선다) */
function FlatPlate({ n, tokens, radius, proj, k: far, wrap, stack, uid, L }) {
  const { card } = n;
  const [x0, y0] = proj.iso(n.ax, n.ay, n.top); const [x1, y1] = proj.iso(n.ax + n.w, n.ay + n.d, n.top);
  const w = x1 - x0; const pad = FLAT_PAD;
  const clip = `es-band-${uid}-${n.id}`;
  const k = wrap && card.dispatched > 0 ? Math.min(far, FLAT_K_THREE) : far;
  const sub = 13 * k;
  const count = countText(card, L);
  const { size, countSize, countW, line } = flatFit(n, w, k, wrap, L);
  const three = wrap && card.dispatched > 0;
  const y1st = y0 + 10 + Math.max(size, wrap ? 0 : countSize); const y2nd = y1st + sub * (three ? 1.6 : 1.7);
  const away = card.dispatched > 0 ? L('entity.dispatchedIn', { count: card.dispatched }) : null;
  const awayW = away ? textW(away, sub, 500) : 0;
  // 대표와 한 줄을 나눠 쓰는 오른쪽 글 — wrap 이면 인원, 아니면 파견
  const besideW = wrap ? countW : awayW;
  const rep = card.rep ? repPill({ name: card.rep, size: sub * 0.92, room: w - pad * 2 - (besideW ? besideW + 12 : 0), L }) : null;
  const px = proj.iso(1, 0)[0] - proj.iso(0, 0)[0];
  const units = tokens.filter((t) => t.entityId === n.id);
  const roomOf = (t) => t.flatCell * px - UNIT_GAP;
  const unitSize = stack ? flatUnitSize(units, sub * FLAT_UNIT, roomOf) : sub * FLAT_UNIT;
  return (
    <>
      <clipPath id={clip}><path d={platePath(n, proj.iso)} /></clipPath>
      <rect x={x0} y={y0} width={w} height={5} clipPath={`url(#${clip})`} className="es-band" data-entity-band={n.id} />
      <g transform={translate(x0 + pad, y1st)} data-entity-label={n.id}>{line.node}</g>
      <text x={x1 - pad} y={wrap ? y2nd : y1st} textAnchor="end" className="es-sub" fontSize={countSize} fontWeight={500} data-entity-count={n.id}>{count}</text>
      {rep
        ? <g transform={translate(x0 + pad, y2nd - sub * 1.2)} data-entity-rep={n.id}>{rep.node}</g>
        : <text x={x0 + pad} y={y2nd} className="es-sub" fontSize={sub * 0.92} fontWeight={600} data-entity-norep={n.id}>{L('entity.detailRepNone')}</text>}
      {away && <text x={x1 - pad} y={three ? y2nd + sub * linePitch(3) : y2nd} textAnchor="end" className="es-sub" fontSize={sub} fontWeight={500} data-entity-dispatched={n.id}>{away}</text>}
      {isEmptyCard(card) && <text x={(x0 + x1) / 2} y={y0 + (y1 - y0) * 0.68} textAnchor="middle" className="es-sub" fontSize={15 * k} fontWeight={600} data-entity-empty={n.id}>{L('entity.cardEmpty')}</text>}
      {units.map((t) => {
        const [cx, cy] = proj.iso(t.flatX, t.O.y + FLAT_SHIFT, n.top);
        const r = radius(t.count);
        const text = L('entity.stageUnitCount', { count: t.count });
        const name = cutName(t.name, roomOf(t) - (stack ? 0 : unitCountW(text, unitSize)), measure(unitSize, 700));
        return (
          <g key={t.key} data-entity-circle={t.key} data-count={t.count}>
            <title>{`${t.name} ${text}`}</title>
            <circle cx={cx} cy={cy} r={r.toFixed(2)} className="es-circle" style={{ fill: mixWhite(t.color, 55) }} />
            <g transform={translate(cx, cy + r + sub * 1.1)}><UnitText name={name} count={text} size={unitSize} stack={stack} /></g>
          </g>
        );
      })}
    </>
  );
}
