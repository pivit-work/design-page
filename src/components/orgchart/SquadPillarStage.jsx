/**
 * 스쿼드 «한눈에» · 조직도 «입체» — 사람을 기둥으로 세운 2.5D 무대 (pivit-work PW-2616 · 기획 screen-org-chart-squad.policy.md
 * §5-7 v3.49 «임시 적용»). 디자이너 존의 다듬기 안(PW-2614)이 오기 전까지 PW-2616 첨부 시안(mock.html)대로 그린다.
 *
 * - 기둥 높이 = 그 배정의 개인 캐파 사용. 겸임이면 조직도 쪽은 조각이 쌓인 한 기둥, 스쿼드 쪽은 조각마다 한 기둥.
 * - 리드(스쿼드)·조직장(조직도) = 고리 두른 원기둥 + 알약 이름표. 판 맨 앞에 선다.
 * - 판 앞 막대 = 주 프로젝트 진행률 · 트라이브·그룹(스쿼드 계층)은 받침 단 · 조직도 쪽 받침은 회사 바로 아래 조직.
 * - 찾기(초성) · 살펴보기 단추 · 직군 거르기 · 남의 기둥 = 정보 고정 · 내 기둥 = 내 캐파 창(onOpenMine) · 판·받침 = 다가가며 요약.
 *
 * 디자이너 원본이 없다 — 요약 카드는 디자이너 스쿼드 카드 값(제목 20 · 색 상자 20 · 여백 24 · 모서리 16 · 막대 12),
 * 과부하 띠·LEAD 태그·검색칸·확대 단추는 같은 탭의 디자이너 부품을 쓴다. 재생 중에는 기둥 자리를 rAF 로 직접 옮긴다.
 */
import { memo, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import Button from '../shared/Button.jsx';
import { LIVE_COMMIT_MS } from '../shared/usePanZoom.js';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import { ArrowDownGlyph, ArrowRightGlyph, ArrowUpGlyph, CloseGlyph, MinusGlyph, PlusGlyph } from '../shared/lineIcons.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { useOrgLabels } from './orgchart-labels.jsx';
import { useOrgEntity } from './orgEntityContext.js';
import { EntityBadge, EntityCountBadge } from './EntityParts.jsx';
import { LeadStarIcon, LeadStarOutlineIcon, LeadTag, STAR_POINTS, UserIcon, WarningIcon } from './squadIcons.jsx';
import { GAUGE_SCALE, OVER_HATCH, gaugeSegWidth, gaugeSegs } from './squad-constants.js';
import Tooltip from '../shared/Tooltip.jsx';
import { useChromeShiftRect, useFillToBottom, ORG_CHROME_SHIFT_EVENT, ORG_GLANCE_STAGE_ATTR, ORG_GLANCE_ZOOM_ATTR } from './orgChrome.js';
import SquadPillarScene3D from './SquadPillarScene3D.jsx';
import { roundPath, textW } from './squadPillarShapes.js';
import useSquadDrop from './useSquadDrop.js';
import SquadDropLayer from './SquadDropLayer.jsx';
import { judgeSquadDrop } from './squadDropRules.js';
import useStageEdit from './useStageEdit.js';
import {
  PILLAR,
  PILLAR_CHIPS,
  PILLAR_FAMILIES,
  PILLAR_FAMILY_COLOR,
  PILLAR_MIN_NAME_PX,
  PILLAR_TAG_SCALE_MAX,
  shortName,
  starsW,
  PILLAR_OVER,
  PILLAR_ZOOM_MAX,
  PILLAR_ZOOM_MIN,
  flattenNodes,
  placeTagBoxes,
  tagBox,
  fitPlateLabel,
  plateLabelBoxes,
  plateLabelFrame,
  pillarHoldScroll,
  pillarPivotAt,
  plateLabelRooms,
  mixWhite,
  normQuery,
  pillarHit,
  pillarIso,
  pillarProjector,
  PILLAR_PROJ0,
  PILLAR_PITCH0,
  PILLAR_PITCH_MIN,
  PILLAR_PITCH_MAX,
  PILLAR_TOP_PITCH,
  PILLAR_TOP_YAW,
  PILLAR_FRONT_YAW,
  isFlatProj,
  pillarTagAnchor,
  pillarScreenBox,
  tagAvoidPillars,
  pillarModel,
  pillarPts,
  pillarFitZoom, pillarFoldShift, pillarSlack, pillarSlackRefit, pillarOverByBar,
  pillarViewBox,
  shadeDark,
  squadPeriod,
} from './squadPillarLayout.js';

const { half: HALF, rad: RAD } = PILLAR;
const RX = RAD * 1.2247; const RY = RAD * 0.7071;
const ALERT_D = 'M12.8126 1.66837C12.2953 1.43834 11.7047 1.43834 11.1874 1.66837C10.7878 1.84602 10.5283 2.15894 10.3477 2.41391C10.1701 2.66461 9.98004 2.99303 9.77096 3.35422L1.50381 17.6339C1.2939 17.9964 1.10315 18.3258 0.973806 18.6054C0.842356 18.8895 0.699752 19.2714 0.745201 19.7074C0.804012 20.2715 1.09955 20.7841 1.55827 21.1176C1.91276 21.3753 2.31476 21.4433 2.62652 21.4719C2.93327 21.5 3.31392 21.5 3.73281 21.5H20.2671C20.686 21.5 21.0667 21.5 21.3734 21.4719C21.6852 21.4433 22.0872 21.3753 22.4417 21.1176C22.9004 20.7841 23.1959 20.2715 23.2547 19.7074C23.3002 19.2714 23.1576 18.8895 23.0261 18.6054C22.8968 18.3258 22.7061 17.9964 22.4962 17.6339L14.229 3.35419C14.0199 2.99301 13.8298 2.66459 13.6522 2.41391C13.4716 2.15894 13.2121 1.84602 12.8126 1.66837ZM13 9C13 8.44772 12.5523 8 12 8C11.4477 8 11 8.44772 11 9V13C11 13.5523 11.4477 14 12 14C12.5523 14 13 13.5523 13 13V9ZM12 16C11.4477 16 11 16.4477 11 17C11 17.5523 11.4477 18 12 18H12.01C12.5623 18 13.01 17.5523 13.01 17C13.01 16.4477 12.5623 16 12.01 16H12Z';
/** 무대 색 — 토큰만 쓴다. SVG 속성은 var() 를 풀지 못해 모두 style 로 칠한다. */
const C = {
  ink: 'var(--text-primary)', sub: 'var(--text-tertiary)', muted: 'var(--text-quaternary)', paper: 'var(--bg-primary)',
  line: 'var(--border-primary)', err: 'var(--text-error-primary)', errLine: 'var(--utility-error-500)',
  brand: 'var(--utility-brand-700)', brandSoft: 'var(--bg-brand-primary)', warn: 'var(--utility-warning-600)',
  side: 'var(--utility-gray-200)', sideDark: 'var(--utility-gray-400)', groupTop: 'var(--bg-secondary)', gray: 'var(--utility-gray-500)',
};
/**
 * 내 캐파 창을 열 때 내 기둥 윗끝을 둘 자리(화면 위에서 px). 기둥 위 이름표(약 50px)까지 고정 머리글(아래끝 약 160) 밑으로
 * 들어가지 않고, 창(약 560px)이 기둥 아래에 들어갈 만큼 위다 — 200 이면 이름표 윗줄이 머리글에 가렸다(브라우저 확인 12).
 */
const MINE_TOP = 250;
/** 내 기둥으로 옮길 때 그 이름표 위에 남길 판 안쪽 여백(px) — 판 위 끝에 이름표가 잘리지 않게(PW-3003) */
const MINE_LABEL_ROOM = 16;
/** 이보다 기둥이 많으면 재생하지 않는다 — 움직임이 끊긴다(PW-2607 과 같은 값 · 개발이 정함). */
const PLAY_MAX = 500;
const NO_TOKENS = [];
/** 바깥 판(board)은 이 거리(px) 안에서 떼면 판 누름이다(법인 정책 §2) */
const BOARD_PRESS_PX = 6;

/** 무대가 창 아래로 나간 높이 — 둘레 여백의 아래쪽을 이만큼은 둬야 끝까지 끌었을 때 맨 아래 판 이름이 창 안에 들어온다(pivit-work PW-3639) */
const belowWindow = (el) => Math.max(0, Math.ceil(el.getBoundingClientRect().bottom - window.innerHeight));
// 막대 두께 — 떠 있는 막대(손가락 기기)는 0. 아직 안 생긴 막대도 알아야 해 공용 값(--scrollbar-room)을 읽는다
// 막대를 일부러 숨긴 무대(법인 지도)도 0 이다
const barSize = (el) => {
  const cs = getComputedStyle(el);
  return cs.scrollbarWidth === 'none' ? 0 : Math.max(el.offsetWidth - el.clientWidth, el.offsetHeight - el.clientHeight, parseFloat(cs.getPropertyValue('--scrollbar-room')) || 0);
};
// 그림은 무대에 들어가는데 세로 막대가 폭을 가져가 막대 두께 안쪽으로만 넘치면 가로 막대를 내지 않는다 — 옆으로 더 볼 것이 없다(pivit-work PW-4174)
const fitBarX = (el) => {
  const next = pillarOverByBar(el, barSize(el)) ? 'hidden' : '';
  if (el.style.overflowX !== next) el.style.overflowX = next;
};
const slackFor = (el, steps, top) => pillarSlack(steps, { w: el.offsetWidth, h: el.offsetHeight }, barSize(el), top, belowWindow(el));
/** 무대에서 실제로 보이는 아래 끝(화면 좌표) — 무대가 창 아래로 나갔으면 창 끝 */
const viewBottom = (rect) => Math.min(rect.bottom, window.innerHeight);
const prefersReducedMotion = () =>
  typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
const clamp01 = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - ((-2 * t + 2) ** 3) / 2);
const famOf = (p) => (PILLAR_FAMILIES.includes(p?.jobFamilyGroup) ? p.jobFamilyGroup : 'none');
const colorOf = (p) => PILLAR_FAMILY_COLOR[famOf(p)];
const localToday = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const at = (tk, side) => (side === 'squad' ? tk.S : tk.O);
const translate = (x, y, z, iso = pillarIso) => {
  const [sx, sy] = iso(x, y, z);
  return `translate(${sx.toFixed(1)} ${sy.toFixed(1)})`;
};

const faceFront = (x0, x1, y, z, h) => pillarPts([[x0, y, z], [x1, y, z], [x1, y, z - h], [x0, y, z - h]]);
const faceRight = (x, y0, y1, z, h) => pillarPts([[x, y1, z], [x, y0, z], [x, y0, z - h], [x, y1, z - h]]);

// 아래 그림 조각들은 memo — 집기가 멎어 배율만 바뀌면(PW-3726) 배율을 쓰지 않는 조각은 다시 만들지 않는다
/** 판·받침 — 두께 · 오른쪽 면 · 앞 띠(스쿼드 = 주 프로젝트 진행률, 받침 = 색) · 윗면 */
const Plate = memo(function Plate({ n, ghost, proj = PILLAR_PROJ0 }) {
  const isStep = n.kind !== 'plate';
  const r = isStep ? 12 : 7;
  const c = n.squad?.color || n.color || (n.family ? PILLAR_FAMILY_COLOR[n.family] : null);
  // 직군이 정해진 사람이 없는 부문은 색이 없다 — 빈 색을 섞으면 깨진 값이 돼 검게 칠해지므로 옆면 색을 쓴다(pivit-work PW-4192)
  const topFill = n.dashed ? 'transparent' : isStep ? (n.kind === 'group' ? C.groupTop : c ? mixWhite(c, 9) : C.side) : (c && n.squad ? mixWhite(c, 11) : C.paper);
  const side = n.kind === 'group' ? mixWhite(C.sideDark, 60) : C.side;
  const dark = n.kind === 'group' ? C.sideDark : mixWhite(C.sideDark, 70);
  const x0 = n.ax + 7; const x1 = n.ax + n.w - 7; const y = n.ay + n.d; const W = x1 - x0;
  const layers = [];
  if (!n.dashed) for (let k = n.t; k > 0; k -= 1.5) layers.push(k);
  let band = null;
  if (!n.dashed) {
    if (n.squad) {
      const pj = n.info?.project;
      const pct = pj ? Math.max(0, Math.min(100, Number(pj.progress) || 0)) : 0;
      band = (
        <>
          <polygon points={faceFront(x0, x1, y, n.top, n.t)} style={{ fill: mixWhite(pj ? c : C.sub, 16) }} />
          {pj && pct > 0 && <polygon data-pillar-progress={n.squad.id} points={faceFront(x0, x0 + (W * pct) / 100, y, n.top, n.t)} style={{ fill: mixWhite(c, 92) }} />}
        </>
      );
    } else if (c) {
      band = <polygon points={faceFront(x0, x1, y, n.top, n.t)} style={{ fill: mixWhite(c, n.kind === 'group' ? 48 : 62) }} />;
    } else {
      band = <polygon points={faceFront(x0, x1, y, n.top, n.t)} style={{ fill: C.line }} />;
    }
  }
  // ghost — 3D 캔버스가 몸을 그린다. 윗면만 안 보이게 남겨 누름·올림 자리로 쓴다
  if (ghost) {
    return (
      <>
        <path className="sq-pillar-body" d={roundPath(n.ax, n.ay, n.w, n.d, r, n.top, proj.iso)} />
        {n.dashed && <path d={roundPath(n.ax + 5, n.ay + 5, n.w - 10, n.d - 10, 7, n.top, proj.iso)} fill="none" strokeWidth={1} strokeDasharray="5 4" pointerEvents="none" style={{ stroke: C.muted }} />}
      </>
    );
  }
  return (
    <>
      {layers.map((k) => <path key={k} d={roundPath(n.ax, n.ay, n.w, n.d, r, n.top - k)} style={{ fill: side }} />)}
      {!n.dashed && <polygon points={faceRight(n.ax + n.w, n.ay + r, n.ay + n.d - r, n.top, n.t)} style={{ fill: dark }} />}
      {band}
      <path
        d={roundPath(n.ax, n.ay, n.w, n.d, r, n.top)}
        style={{ fill: topFill, stroke: n.dashed ? C.muted : 'var(--alpha-white-90)' }}
        strokeWidth={1}
        strokeDasharray={n.dashed ? '5 4' : undefined}
      />
    </>
  );
});

/** 기울기 버튼 한 번에 바뀌는 각(rad) — 오른쪽 끌기 20px 과 같다 */
const PILLAR_TILT_STEP = 0.1;
const PILLAR_TILT_MS = 280;
/** 확대 · 축소 단추 한 번에 배율이 넘어가는 시간(ms) */
const PILLAR_ZOOM_BTN_MS = 240;
/** 2D ↔ 3D 전환 때 카메라가 돌아가는 시간(ms) */
const PILLAR_TURN_MS = 650;
/** 떠오르기 — 스쿼드판에 마우스를 이만큼(ms) 올려 두면 화면에서 이만큼(px) 뜬다.
    100% 보다 작게 볼 때는 그림과 같은 비율로 줄인다(20% = 1px) — 기둥 높이가 5~9px 인데 5px 떠오르면 보이는 기둥과 마우스 받는 자리가 한 칸 어긋난다(pivit-work PW-3864) */
const PILLAR_LIFT_WAIT = 0;
const PILLAR_LIFT_PX = 5;
/** 기둥 잇는 점선의 화면 두께(px) 아래·위 끝 — 아무리 다가가도 MIN 보다 가늘지 않고, 아무리 물러나도 MAX 보다 굵지 않다 */
const PILLAR_LINK_PX_MIN = 1.2;
const PILLAR_LINK_PX_MAX = 2.0;
/** 점선 굵기의 길이 방향 배율 — 가운데는 MID 배, 양 끝(기둥 쪽)은 END 배. 사이는 사인 곡선으로 부드럽게 잇는다 */
const PILLAR_LINK_MID = 1.5;
const PILLAR_LINK_END = 0.3;
/** 끌어 놓기(§5-7-A) — 집은 사람의 기둥 · 놓을 수 없는 판을 이만큼만 보인다 */
const DROP_SELF_FADE = 0.35;
const DROP_PLATE_FADE = 0.4;
/** 다듬기 끌어 놓기(pivit-work PW-3920) — 판 머리(조직장 · 리드 자리) · 아래 가장자리 놓는 띠의 깊이(바닥 단위) */
const EDIT_ZONE_D = 24;
const NO_AGENTS = [];
/** 안 준 목록 — 기본값을 `[]` 로 적으면 그릴 때마다 새 목록이라, 마우스만 올려도 무대 자료와 3D 그림을 처음부터 다시 지었다(pivit-work PW-4212) */
const NO_LIST = [];
/** 스크롤 자리와 스크롤할 수 있는 범위 */
const scrollSpot = (el) => ({ x: el.scrollLeft, y: el.scrollTop, w: el.scrollWidth - el.clientWidth, h: el.scrollHeight - el.clientHeight });

/**
 * 에이전트 낮은 기둥(pivit-work PW-3920 · AX 조직도 정책 §3.3-A) — 사람 기둥보다 낮은 회색 면 · 채울 자리는 점선.
 * 3D 캔버스는 에이전트를 그리지 않아 SVG 로 그리고, 앞에 선 사람 기둥은 무대가 마스크로 가린다
 */
const AgentPillar = memo(function AgentPillar({ ag, proj = PILLAR_PROJ0 }) {
  const { h } = ag;
  const s = HALF * 0.8;
  const open = !!ag.agent.open;
  const dash = open ? { fillOpacity: 0.35, stroke: C.muted, strokeWidth: 1, strokeDasharray: '3 2.5' } : null;
  return (
    <g>
      <polygon points={pillarPts([[-s, s, h], [s, s, h], [s, s, 0], [-s, s, 0]], proj.iso)} style={{ fill: C.side, ...dash }} />
      <polygon points={pillarPts([[s, s, h], [s, -s, h], [s, -s, 0], [s, s, 0]], proj.iso)} style={{ fill: mixWhite(C.sideDark, 70), ...dash }} />
      <polygon points={pillarPts([[-s, -s, h], [s, -s, h], [s, s, h], [-s, s, h]], proj.iso)} strokeWidth={0.8} style={{ fill: C.groupTop, stroke: 'var(--alpha-white-80)', ...dash }} />
    </g>
  );
});

/** 판 앞 글자 — 이름만(스쿼드는 색 상자 + 이름 · 받침은 층 이름 + 이름). 판이 놓인 바닥에 판과 같은 방향으로 눕는다 */
const PlateLabel = memo(function PlateLabel({ n, name, ghost, proj = PILLAR_PROJ0, part = 'all', room = Infinity, fade, note, noteTitle, seats }) {
  const barId = `pl-bar-${useId().replace(/:/g, '')}`;
  // 글자의 가로는 바닥 x 축, 세로는 바닥 y 축 — 세워진 옆면이 아니라 바닥에 누운 글자다(뒤집힘 · 정면 세움은 plateLabelFrame)
  const tfOf = ({ lx, ly, m }) => `matrix(${m.map((v) => v.toFixed(4)).join(' ')} ${lx.toFixed(1)} ${ly.toFixed(1)})`;
  // 3D 바닥에 누운 글자에는 흰 테두리를 두르지 않는다 — 테두리는 평면 그림에서 판 옆면과 겹칠 때 읽히라고 둔 것이다
  const halo = ghost ? null : { paintOrder: 'stroke', stroke: 'var(--alpha-white-90)', strokeWidth: 3.5, strokeLinejoin: 'round' };
  // 3D 무대 — 주 프로젝트 달성률 막대를 이름 아래 바닥에 눕힌다(평면 그림에서는 판 앞면에 그린다): 흰 길 위에 스쿼드 색이 달성률만큼 찬다
  const pj = ghost && n.squad ? n.info?.project : null;
  let bar = null;
  if (pj) {
    const pct = Math.max(0, Math.min(100, Number(pj.progress) || 0));
    const W = n.w - 4; const fillW = Math.max(pct > 0 ? 7 : 0, (W * pct) / 100);
    bar = (
      <g data-pillar-floor-progress={n.squad.id}>
        <defs>
          <linearGradient id={barId} x1="0" x2="1" y1="0" y2="0">
            <stop offset="0" style={{ stopColor: n.squad.color }} /><stop offset="1" style={{ stopColor: mixWhite(n.squad.color, 55) }} />
          </linearGradient>
          <linearGradient id={`${barId}-in`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" className="sq-pillar-floor-shade" stopOpacity="0.22" /><stop offset="0.55" className="sq-pillar-floor-shade" stopOpacity="0" />
          </linearGradient>
        </defs>
        {/* 바닥에 파인 홈 — 바닥이 비치는 옅은 길, 아래 턱에 가는 밝은 선, 홈 안 위쪽에 그늘(안쪽 그림자).
            턱은 선으로만 긋는다 — 길이 비치므로 그 밑에 흰 면을 깔면 길이 통째로 희게 보인다 */}
        <path d={`M3.5 33.5H${(W - 3.5).toFixed(1)}`} fill="none" strokeWidth={0.8} strokeLinecap="round" className="sq-pillar-floor-lip" />
        <rect x={0} y={26} width={W} height={7} rx={3.5} className="sq-pillar-floor-track" />
        <rect x={0} y={26} width={W} height={7} rx={3.5} fill={`url(#${barId}-in)`} />
        {fillW > 0 && <rect x={0} y={26} width={fillW} height={7} rx={3.5} fill={`url(#${barId})`} />}
      </g>
    );
  }
  // 막대는 정면에서도 바닥에 누워 있다 — 이름과 함께 세우면 앞줄 판 위로 올라가 그 판의 달성률로 읽힌다
  // part — 'bar' 는 달성률 막대만(무대가 기둥 뒤로 가리는 묶음에 따로 모은다), 'text' 는 막대를 뺀 이름만
  if (part === 'bar') return bar ? <g transform={tfOf(plateLabelFrame(n, { ...proj, up: 0 }))} pointerEvents="none" opacity={fade}>{bar}</g> : null;
  if (part === 'text') bar = null;
  // 판 앞변 폭 안으로 맞춘 이름(PW-3864) — 판 이름끼리 · 옆 판 자리로 넘어가지 않는다
  // 법인 «법인 N곳»(pivit-work PW-3939 · 정책 §4) — 이름 뒤에 붙으니 그 폭만큼 이름 자리를 줄인다
  // + 12 — 이름표 원점이 판 앞변 왼끝보다 안쪽이라 «판 폭»만큼 쓰면 오른끝을 넘는다(로컬에서 원점 −12 → 판 끝 152 로 잼)
  const noteW = note ? textW(note, 12, 600) + 8 + 12 : 0;
  const fit = fitPlateLabel(n, name, textW, room, noteW);
  const tf = tfOf(plateLabelFrame(n, proj, fit));
  // part 'note' — «법인 N곳» 글 자리의 안 보이는 받침. 글은 기둥보다 위에 그려져 마우스를 받으면 앞 기둥 누르기 · 끌어 놓기를 가로막는다.
  // 받침은 판 묶음(기둥 뒤) 안에 서서 그 스쿼드 판과 똑같이 눌리고 놓이며, 올리면 법인별 인원이 나온다
  if (part === 'note') {
    return (
      <g transform={tf}>
        <rect x={16 + textW(fit.text, 15, 700) + 4} y={4} width={textW(note, 12, 600) + 8} height={18} fill="transparent" data-pillar-entity-hit=""><title>{noteTitle}</title></rect>
      </g>
    );
  }
  let body;
  if (n.squad) {
    body = (
      <>
        <rect x={2} y={7} width={9} height={9} rx={2} style={{ fill: n.squad.color }} />
        <text x={16} y={18} fontSize={15} fontWeight={700} style={{ ...halo, fill: C.ink }}>
          {fit.text}
          {note && <tspan dx={8} fontSize={12} fontWeight={600} style={{ fill: 'var(--text-secondary)' }} data-pillar-entity-count="">{note}</tspan>}
        </text>
        {bar}
      </>
    );
  } else if (n.kind === 'plate') {
    body = (
      <>
        <text x={2} y={17} fontSize={14} fontWeight={700} style={{ ...halo, fill: n.team ? C.ink : C.sub }}>
          {fit.text}
          {note && <tspan dx={8} fontSize={12} fontWeight={600} style={{ fill: 'var(--text-secondary)' }} data-pillar-plate-note="">{note}</tspan>}
        </text>
        {/* 빈 핵심 포지션(pivit-work PW-3920) — 이름 아랫줄에 테두리 별과 글. 이름 뒤에 붙이면 좁은 판에서 조직 이름이 밀려 사라진다 */}
        {seats?.map((text, i) => (
          <g key={`${text}-${i}`} data-pillar-plate-seat="">
            <Stars stars={['open']} x={2} y={31 + i * 14} size={12} color="var(--text-secondary)" />
            <text x={2 + starsW(['open'], 12)} y={31 + i * 14} fontSize={12} fontWeight={600} style={{ ...halo, fill: 'var(--text-secondary)' }}>{text}</text>
          </g>
        ))}
      </>
    );
  } else {
    // 묶음 층(사업장 등) 받침의 이름은 2.2배로 키운다 — 넓은 받침에서 멀리서도 읽힌다.
    // 받침 앞변보다 길면 층 접두를 먼저 빼고, 그래도 길면 이름 끝을 줄인다(fitPlateLabel · PW-3864) — 온전한 이름은 마우스 올림 카드에 있다
    const k = fit.k;
    body = (
      <text x={2} y={20 * k} fontSize={fit.size} fontWeight={700} style={{ ...halo, fill: C.ink }}>
        {fit.layer && <tspan fontSize={12 * k} fontWeight={600} style={{ fill: shadeDark(n.color, 75) }}>{`${n.layer} `}</tspan>}
        {fit.text}
      </text>
    );
  }
  return <g transform={tf} pointerEvents="none" opacity={fade} data-pillar-label={n.id} data-pillar-label-cut={fit.cut || (n.layer && !fit.layer) ? '' : undefined}>{body}</g>;
});

/** 기둥 하나(조각 하나). side = 그 기둥이 그려지는 쪽의 모양 */
const Pillar = memo(function Pillar({ tk, side, gradId, hatchId, unsetOn, ghost, proj = PILLAR_PROJ0, liftY = 0 }) {
  const p = tk.x.person;
  const c = colorOf(p);
  const { a, h } = tk; const { kz } = proj;
  // 사각 기둥의 누름 자리 · 초점 표시도 지금 보는 각으로 — 정면이면 3D 몸처럼 앞면이 정면을 본다(높이는 아래 scale 이 맞춘다)
  const iso = (x, y, z) => { const q = proj.iso(x, y, z); return [q[0], q[1] / kz]; };
  const isCyl = side === 'squad' ? tk.lead : tk.head;
  const ring = <ellipse cx={0} cy={0} rx={RX + 5} ry={RY + 3} strokeWidth={1.6} style={{ fill: C.paper, stroke: C.ink }} />;
  // ghost — 3D 캔버스가 몸을 그린다. 몸은 안 보이는 누름 자리로만 남고, 겸임 점·경고 표 같은 덧그림만 보인다
  // kz — 카메라 기울기에 따라 높이가 화면에서 차지하는 비율(기본 1). 누름 자리는 세로로만 맞추고, 덧그림은 꼭대기 자리를 따른다
  // liftY — 판이 떠오른 높이. 덧그림만 3D 몸을 따라 뜨고, 마우스는 제자리에 남는 몸과 경고 표 자리(alertHit)가 받는다
  const hv = h * kz;
  const alertHit = a && tk.x.total > PILLAR_OVER && (side === 'squad' || tk.top);
  const wrap = (body, over = null) => (ghost
    ? (
      <>
        <g className="sq-pillar-body" transform={kz === 1 ? undefined : `scale(1 ${kz.toFixed(3)})`}>{body}</g>
        {alertHit && <rect data-pillar-alert-hit="" x={-7} y={-hv - 20} width={14} height={14} fill="transparent" />}
        {over?.length > 0 && <g className="sq-pillar-lift" pointerEvents="none" style={liftY ? { transform: `translateY(${(-liftY).toFixed(1)}px)` } : undefined}>{over}</g>}
      </>
    )
    : <>{body}{over}</>);
  if (!a && side === 'org' && tk.head) {
    return wrap(<>{ring}<ellipse cx={0} cy={-2} rx={RX} ry={RY} style={{ fill: mixWhite(c, 34) }} /></>);
  }
  if (!a) {
    const s = 7;
    return wrap(<polygon points={pillarPts([[-s, -s, h], [s, -s, h], [s, s, h], [-s, s, h]], iso)} opacity={0.85} style={{ fill: mixWhite(c, 22) }} />);
  }
  const unset = unsetOn && a.unset;
  const dash = unset ? { fillOpacity: 0.18, stroke: mixWhite(c, 70), strokeWidth: 1, strokeDasharray: '3 2.5' } : null;
  const len = h * 0.42;
  const out = [];
  const over = [];
  if (isCyl && (side === 'squad' || tk.bottom)) out.push(<g key="ring">{ring}</g>);
  out.push(<polygon key="sh" points={pillarPts([[HALF, -HALF, 0], [HALF + len, -HALF + len * 0.15, 0], [HALF + len, HALF + len * 0.15, 0], [HALF, HALF, 0]], iso)} style={{ fill: 'var(--alpha-black-5)' }} />);
  if (isCyl) {
    const ty = -h;
    out.push(<path key="b" d={`M${-RX} ${ty}L${-RX} 0A${RX} ${RY} 0 0 0 ${RX} 0L${RX} ${ty}Z`} fill={`url(#${gradId}-${famOf(p)})`} style={dash || undefined} />);
    out.push(<ellipse key="t" cx={0} cy={ty} rx={RX} ry={RY} strokeWidth={0.8} style={{ fill: mixWhite(c, 34), stroke: 'var(--alpha-white-80)', ...dash }} />);
  } else {
    out.push(<polygon key="f" points={pillarPts([[-HALF, HALF, h], [HALF, HALF, h], [HALF, HALF, 0], [-HALF, HALF, 0]], iso)} style={{ fill: mixWhite(c, 66), ...dash }} />);
    out.push(<polygon key="s" points={pillarPts([[HALF, HALF, h], [HALF, -HALF, h], [HALF, -HALF, 0], [HALF, HALF, 0]], iso)} style={{ fill: mixWhite(c, 92), ...dash }} />);
    out.push(<polygon key="t" points={pillarPts([[-HALF, -HALF, h], [HALF, -HALF, h], [HALF, HALF, h], [-HALF, HALF, h]], iso)} strokeWidth={0.8} style={{ fill: mixWhite(c, 30), stroke: 'var(--alpha-white-80)', ...dash }} />);
  }
  if (side === 'squad' && tk.multi > 1) {
    for (let i = 0; i < tk.multi; i++) {
      over.push(<circle key={`d${i}`} data-pillar-dot cx={(i - (tk.multi - 1) / 2) * 6} cy={-hv} r={2} strokeWidth={0.7} style={{ fill: C.paper, stroke: shadeDark(c, 70) }} />);
    }
  }
  if (tk.x.total > PILLAR_OVER) {
    const L100 = PILLAR_OVER * PILLAR.heightPerPct;
    const off = side === 'org' ? tk.off : 0;
    const lo = Math.max(0, L100 - off);
    // 빗금·눈금은 기둥에서 100을 넘은 부분에만. 스쿼드 쪽 조각은 그 자리 높이로는 100을 넘지 않으면 아이콘만 남는다
    if (h > lo) {
      if (isCyl) {
        out.push(<path key="hc" data-pillar-hatch d={`M${-RX} ${-h}L${-RX} ${-lo}A${RX} ${RY} 0 0 0 ${RX} ${-lo}L${RX} ${-h}A${RX} ${RY} 0 0 1 ${-RX} ${-h}Z`} fill={`url(#${hatchId})`} />);
        if (off < L100) out.push(<path key="mk" data-pillar-mark d={`M${-RX} ${-lo}A${RX} ${RY} 0 0 0 ${RX} ${-lo}`} fill="none" strokeWidth={1.6} style={{ stroke: C.errLine }} />);
      } else {
        out.push(<polygon key="h1" data-pillar-hatch points={pillarPts([[-HALF, HALF, h], [HALF, HALF, h], [HALF, HALF, lo], [-HALF, HALF, lo]], iso)} fill={`url(#${hatchId})`} />);
        out.push(<polygon key="h2" points={pillarPts([[HALF, HALF, h], [HALF, -HALF, h], [HALF, -HALF, lo], [HALF, HALF, lo]], iso)} fill={`url(#${hatchId})`} />);
        if (off < L100) out.push(<polyline key="mk" data-pillar-mark points={pillarPts([[-HALF, HALF, lo], [HALF, HALF, lo], [HALF, -HALF, lo]], iso)} fill="none" strokeWidth={1.6} style={{ stroke: C.errLine }} />);
      }
    }
    // 조직도 쪽은 한 사람이 조각으로 쌓이므로 꼭대기 조각에만 단다
    if (side === 'squad' || tk.top) {
      over.push(<path key="al" data-pillar-alert transform={`translate(-7 ${-hv - 20}) scale(.5833)`} fillRule="evenodd" clipRule="evenodd" strokeWidth={3} paintOrder="stroke" d={ALERT_D} style={{ fill: C.err, stroke: C.paper }} />);
    }
  }
  return wrap(out, over);
});

/**
 * 기둥의 윤곽 — 바닥에 누운 달성률 막대를 그 앞에 선 기둥이 가리게 하는 마스크에 검게 칠한다.
 * 막대는 3D 캔버스 위 SVG 에 그려져, 가리지 않으면 앞 판의 기둥을 덮는다. 모양은 `Pillar` 의 몸과 같다
 */
const PillarShade = memo(function PillarShade({ tk, side, proj = PILLAR_PROJ0 }) {
  const { a, h } = tk; const { kz } = proj;
  if (!a) return null;
  const isCyl = side === 'squad' ? tk.lead : tk.head;
  const body = isCyl
    ? <><ellipse cx={0} cy={0} rx={RX + 5} ry={RY + 3} /><path d={`M${-RX} ${-h}L${-RX} 0A${RX} ${RY} 0 0 0 ${RX} 0L${RX} ${-h}Z`} /><ellipse cx={0} cy={-h} rx={RX} ry={RY} /></>
    : (
      <>
        <polygon points={pillarPts([[-HALF, HALF, h], [HALF, HALF, h], [HALF, HALF, 0], [-HALF, HALF, 0]], proj.iso)} />
        <polygon points={pillarPts([[HALF, HALF, h], [HALF, -HALF, h], [HALF, -HALF, 0], [HALF, HALF, 0]], proj.iso)} />
        <polygon points={pillarPts([[-HALF, -HALF, h], [HALF, -HALF, h], [HALF, HALF, h], [-HALF, HALF, h]], proj.iso)} />
      </>
    );
  // 사각 기둥은 지금 보는 각으로 그린다(정면이면 앞면 하나) · 원기둥은 어느 쪽에서 봐도 같아 높이만 맞춘다
  return <g transform={!isCyl || kz === 1 ? undefined : `scale(1 ${kz.toFixed(3)})`}>{body}</g>;
});

/**
 * 평면(2D · 위에서 내려다봄) 그림의 사람 — 윗면(사각 = 사람 · 고리 두른 원 = 리드·조직장)은 3D 캔버스가 그린다.
 * 높이가 보이지 않으므로 윗면 가운데에 캐파 숫자(자기 시간 중 %)를 얹는다. 자기 시간을 넘긴 사람은 숫자를 빨갛게 칠한다(3D 의 경고 표 대신).
 * 누름 자리는 윗면만 한 안 보이는 동그라미다
 */
const PillarFlat = memo(function PillarFlat({ tk, side }) {
  const { a } = tk;
  const isCyl = side === 'squad' ? tk.lead : tk.head;
  // 스쿼드 쪽 = 그 스쿼드 몫 · 조직도 쪽 = 쌓인 기둥의 꼭대기 조각에만 그 사람의 합
  let text = null;
  if (a && side === 'squad') text = a.unset ? null : `${a.capa}%`; // 시간을 안 적은 사람은 숫자 없이
  else if (a && tk.top) text = `${tk.x.total}%`;
  const over = !!a && tk.x.total > PILLAR_OVER;
  // 겸임 점(맡은 스쿼드 수) — 3D 윗면의 점과 같다. 숫자 아래에 둔다
  const dots = side === 'squad' && a && tk.multi > 1 ? tk.multi : 0;
  const ty = dots ? 1.2 : 3.2;
  return (
    <>
      <circle className="sq-pillar-body" cx={0} cy={0} r={isCyl ? 20 : 15} style={{ fill: C.paper }} />
      {[...Array(dots).keys()].map((i) => (
        <circle key={i} data-pillar-dot cx={(i - (dots - 1) / 2) * 4.6} cy={7} r={1.5} strokeWidth={0.6} pointerEvents="none"
          style={{ fill: C.paper, stroke: shadeDark(colorOf(tk.x.person), 70) }} />
      ))}
      {text && (
        <text
          data-pillar-pct x={0} y={ty} textAnchor="middle" fontSize={8.5} fontWeight={700}
          paintOrder="stroke" strokeWidth={2.4} strokeLinejoin="round" pointerEvents="none"
          // 다크는 org_squad.css 의 --sq-pillar-pct-fill(밝은 글자)이 이긴다 — 어두운 사람 색 글자는 어두운 윗면에 묻혔다
          style={{ fill: over ? `var(--sq-pillar-pct-over, ${C.err})` : `var(--sq-pillar-pct-fill, ${shadeDark(colorOf(tk.x.person), 55)})`, stroke: 'var(--alpha-white-80)' }}
        >{text}</text>
      )}
    </>
  );
});

/** LEAD 칩 글자(Figma 17945:81123 · 22.53×6.33) — 글꼴이 아니라 시안의 윤곽선 그대로다 */
const LEAD_GLYPH = [
  'M16.7783 6.327V0H19.2443C21.1163 0 22.5293 1.332 22.5293 3.159C22.5293 4.986 21.1163 6.327 19.2623 6.327H16.7783ZM19.2263 1.089H18.0023V5.238H19.2263C20.4413 5.238 21.2693 4.419 21.2693 3.15C21.2693 1.899 20.4323 1.089 19.2263 1.089Z',
  'M9.94704 6.327L12.494 0H13.493L16.031 6.327H14.726L14.276 5.148H11.675L11.225 6.327H9.94704ZM12.071 4.122H13.889L12.989 1.728L12.071 4.122Z',
  'M5.00098 6.327V0H9.35698V1.08H6.22498V2.574H9.08698V3.618H6.22498V5.247H9.40198V6.327H5.00098Z',
  'M0 6.327V0H1.224V5.238H4.122V6.327H0Z',
];

/** 이름표 — 리드 = LEAD 알약 · 조직장 = «이름 · 팀장» 알약 · 나 = 초록 테두리 두 줄 · 고른 사람 = 민트 알약 · 그 밖 = 이름만 */
/** 이름 앞 별 그림 — 2D 칩과 같은 별(채움 = 핵심인재 · 테두리 = 핵심 포지션). y 는 이름 글자의 밑줄(baseline) */
function Stars({ stars, x, y, size, color = C.ink, halo = false }) {
  if (!stars?.length) return null;
  return stars.map((kind, i) => (
    <polygon key={kind} data-pillar-star={kind} points={STAR_POINTS} transform={`translate(${x + i * (size + 1)} ${y - size * 0.88}) scale(${size / 24})`}
      strokeWidth={halo ? 5 : 2} strokeLinejoin="round" paintOrder="stroke"
      style={{ fill: kind === 'full' ? color : 'var(--alpha-white-90)', stroke: halo && kind === 'full' ? 'var(--alpha-white-90)' : color }} />
  ));
}

const Tag = memo(function Tag({ tk, side, name, mine, L, picked, pickFill, flat = false }) {
  const p = tk.x;
  // 3D 는 기둥 위 경고 표만큼 이름표를 올린다 — 평면 그림에는 경고 표가 없다
  const lift = tk.a && p.total > PILLAR_OVER && !flat ? 20 : 0;
  const stars = p.person?.stars;
  const sw = starsW(stars, 11.5);
  if (side === 'squad' && mine) {
    const w = Math.max([...name].length + 2, 7) * 11 + 24 + sw;
    const mineName = L('squad.pillar.mineName', { name });
    const y = -10 - lift;
    const unset = tk.a.unset;
    const sub = unset ? L('squad.pillar.mineUnset') : L('squad.pillar.minePct', { pct: tk.a.capa });
    return (
      <g data-pillar-mine-tag>
        <rect x={-w / 2} y={y - 32} width={w} height={34} rx={8} strokeWidth={1.6} strokeDasharray={unset ? '4 3' : undefined} style={{ fill: C.brandSoft, stroke: C.brand }} />
        <Stars stars={stars} x={-(textW(mineName) + sw) / 2} y={y - 18} size={11.5} />
        <text x={sw / 2} y={y - 18} textAnchor="middle" fontSize={11.5} fontWeight={700} style={{ fill: C.ink }}>{mineName}</text>
        <text x={0} y={y - 4} textAnchor="middle" fontSize={10.5} fontWeight={600} style={{ fill: unset ? C.warn : C.brand }}>{sub}</text>
      </g>
    );
  }
  if (picked && side === 'squad') {
    // 고른 사람 — Figma 17945:81130: 민트 그라데이션 알약(테두리 없음 · 그림자) + 초록 이름. 리드면 초록 LEAD 칩이 앞에 붙는다.
    // 시안(14)을 무대 글자(11.5)에 맞춰 줄였다
    const y = -10 - lift;
    const chip = tk.lead ? 31.5 : 0;
    const w = textW(name) + 20 + chip + sw; const x0 = -w / 2;
    return (
      <g data-pillar-pick-tag>
        <rect x={x0} y={y - 19} width={w} height={26} rx={6.5} className="sq-pillar-pick-pill" fill={pickFill} />
        {tk.lead && <rect x={x0 + 10} y={y - 11} width={25} height={10} rx={3.3} style={{ fill: 'var(--utility-brand-600-alt)' }} />}
        {tk.lead && <g transform={`translate(${x0 + 13.25} ${y - 8.6}) scale(.8214)`} style={{ fill: 'var(--utility-gray-50)' }}>{LEAD_GLYPH.map((d) => <path key={d} d={d} />)}</g>}
        <Stars stars={stars} x={x0 + 10 + chip} y={y - 1.9} size={11.5} color="var(--text-brand-tertiary)" />
        <text x={x0 + 10 + chip + sw} y={y - 1.9} fontSize={11.5} fontWeight={600} style={{ fill: 'var(--text-brand-tertiary)' }}>{name}</text>
      </g>
    );
  }
  const lead = side === 'squad' ? tk.lead : tk.head;
  if (lead) {
    const y = -10 - lift;
    if (side === 'squad') {
      const w = textW(name) + 44 + sw; const x0 = -w / 2;
      return (
        <g>
          <rect x={x0} y={y - 15} width={w} height={22} rx={8} style={{ fill: C.paper, stroke: C.line }} />
          <rect x={x0 + 6} y={y - 10.5} width={27} height={13} rx={3} style={{ fill: 'var(--alpha-black-40)' }} />
          <text x={x0 + 19.5} y={y - 1} textAnchor="middle" fontSize={7.5} fontWeight={700} letterSpacing={0.6} style={{ fill: C.paper }}>LEAD</text>
          <Stars stars={stars} x={x0 + 38} y={y + 0.5} size={11.5} />
          <text x={x0 + 38 + sw} y={y + 0.5} fontSize={11.5} fontWeight={600} style={{ fill: C.ink }}>{name}</text>
        </g>
      );
    }
    const label = L('squad.pillar.headName', { name });
    const w = [...label].length * 11.5 + 12 + sw;
    return (
      <g>
        <rect x={-w / 2} y={y - 15} width={w} height={22} rx={8} style={{ fill: C.paper, stroke: C.line }} />
        <Stars stars={stars} x={-(textW(label) + sw) / 2} y={y + 0.5} size={11.5} />
        <text x={sw / 2} y={y + 0.5} textAnchor="middle" fontSize={11.5} fontWeight={600} style={{ fill: C.ink }}>{label}</text>
      </g>
    );
  }
  const plainW = starsW(stars, 10);
  const color = tk.a ? C.ink : C.sub;
  const text = (
    <text x={plainW / 2} y={-5 - lift} textAnchor="middle" fontSize={10} fontWeight={600}
      paintOrder="stroke" strokeWidth={2.6} strokeLinejoin="round" style={{ fill: color, stroke: 'var(--alpha-white-90)' }}>{shortName(name)}</text>
  );
  if (!plainW) return text;
  return (
    <g>
      <Stars stars={stars} x={-(textW(shortName(name), 10) + plainW) / 2} y={-5 - lift} size={10} color={color} halo />
      {text}
    </g>
  );
});

/** 3D 캔버스가 그리는 동안 이름표의 마우스 받는 자리 — 떠오르는 그림(Tag)과 달리 제자리에 있다. 높이는 이름표 자리 계산의 상자(tagBox), 폭은 Tag 가 그린 폭,
    고른 사람은 더 큰 민트 알약(Tag «picked») 크기. 과부하 20 올림은 Tag 와 같이 평면 그림에서는 없다.
    켜진 이름표는 기둥 꼭대기를 기준으로 커져 아래 끝이 위로 달아난다 — 커지기 전 아래 끝까지 받는다(rest = 커지기 전 배율 ÷ 지금 배율) */
function TagHit({ tk, side, name, mine, picked, flat = false, rest = 1, shrink = false }) {
  let b = tagBox(tk, side, name, mine);
  const stars = tk.x.person?.stars;
  if (side === 'squad' && !mine) {
    if (picked) b = { w: textW(name) + 20 + (tk.lead ? 31.5 : 0) + starsW(stars, 11.5), top: 29, h: 26 };
    else if (tk.lead) b = { ...b, w: textW(name) + 44 + starsW(stars, 11.5) };
  }
  if (!b.lead && !(picked && side === 'squad')) b = { ...b, w: textW(shortName(name), 10) + starsW(stars, 10) + 2.6 };
  const up = b.top + (tk.a && tk.x.total > PILLAR_OVER && !flat ? 20 : 0);
  // 마우스를 올려서만 켜진 이름표 — 커지기 전 자리 그대로(커진 몫이 옆 기둥을 덮지 않게)
  if (shrink) return <rect data-pillar-tag-hit="" x={(-b.w / 2) * rest} y={-up * rest} width={b.w * rest} height={b.h * rest} fill="transparent" />;
  return <rect data-pillar-tag-hit="" x={-b.w / 2} y={-up} width={b.w} height={up - (up - b.h) * Math.min(1, rest)} fill="transparent" />;
}

/** 범례 작은 기둥 */
function Mini({ h, c, cyl, dash, dots, warn }) {
  const w = 34; const H = h + 22; const ox = 17; const oy = h + 12; const s = 7;
  const q = (x, y, z) => { const [a, b] = pillarIso(x, y, z); return `${(a + ox).toFixed(1)},${(b + oy).toFixed(1)}`; };
  const f = (arr) => arr.map((v) => q(...v)).join(' ');
  const d = dash ? { fillOpacity: 0.18, stroke: mixWhite(c, 70), strokeDasharray: '3 2.5' } : null;
  return (
    <svg width={w} height={H} viewBox={`0 0 ${w} ${H}`} aria-hidden>
      {cyl ? (
        <>
          <path d={`M${ox - 10} ${oy - h}L${ox - 10} ${oy}A10 5.8 0 0 0 ${ox + 10} ${oy}L${ox + 10} ${oy - h}Z`} style={{ fill: mixWhite(c, 74) }} />
          <ellipse cx={ox} cy={oy - h} rx={10} ry={5.8} style={{ fill: mixWhite(c, 34) }} />
        </>
      ) : (
        <>
          <polygon points={f([[-s, s, h], [s, s, h], [s, s, 0], [-s, s, 0]])} style={{ fill: mixWhite(c, 66), ...d }} />
          <polygon points={f([[s, s, h], [s, -s, h], [s, -s, 0], [s, s, 0]])} style={{ fill: mixWhite(c, 92), ...d }} />
          <polygon points={f([[-s, -s, h], [s, -s, h], [s, s, h], [-s, s, h]])} style={{ fill: mixWhite(c, 30), ...d }} />
        </>
      )}
      {dots && [-3.5, 3.5].map((dx) => <circle key={dx} cx={ox + dx} cy={oy - h} r={2} strokeWidth={0.7} style={{ fill: C.paper, stroke: shadeDark(c, 70) }} />)}
      {warn && <path transform={`translate(${ox - 6} ${oy - h - 16}) scale(.5)`} fillRule="evenodd" clipRule="evenodd" d={ALERT_D} style={{ fill: C.err }} />}
    </svg>
  );
}

/** 평면(2D) 범례의 작은 윗면 — 사각(사람) · 고리 두른 원(리드·조직장) + 숫자 */
function FlatMini({ c, cyl, text, warn, dots = 0 }) {
  return (
    <svg width={26} height={22} viewBox="0 0 26 22" aria-hidden>
      {cyl ? (
        <>
          <circle cx={13} cy={11} r={10} strokeWidth={1.2} style={{ fill: C.paper, stroke: C.ink }} />
          <circle cx={13} cy={11} r={7.5} style={{ fill: mixWhite(c, 34) }} />
        </>
      ) : <rect x={3} y={1} width={20} height={20} rx={3} style={{ fill: mixWhite(c, 30) }} />}
      {text && <text x={13} y={dots ? 12 : 14} textAnchor="middle" fontSize={8.5} fontWeight={700} style={{ fill: warn ? C.err : shadeDark(c, 55) }}>{text}</text>}
      {[...Array(dots).keys()].map((i) => (
        <circle key={i} cx={13 + (i - (dots - 1) / 2) * 4.6} cy={17} r={1.5} strokeWidth={0.6} style={{ fill: C.paper, stroke: shadeDark(c, 70) }} />
      ))}
    </svg>
  );
}

/**
 * @param {'squad'|'org'} side  그리는 쪽(재생이 끝난 뒤의 쪽)
 * @param {'squad'|'org'|null} playFrom  이 쪽에서 출발해 side 로 날아간다. 없으면 바로 그린다
 * @param {(arg: { squadId, userId, rect, selector }) => void} onOpenMine  내 기둥(스쿼드 쪽) 누름 → 내 캐파 창
 * @param {(person) => void} onOpenProfile  고정한 사람 정보의 [프로필 보기]
 * @param {React.ReactNode} headStart  머리줄 요약 글 앞에 세울 것(스쿼드 탭의 보기 전환)
 * @param {React.ReactNode} notice  캔버스 위 칩 줄 끝에 세울 알림(종료일이 지난 스쿼드 안내)
 * @param {{ squadId: string, n: number } | null} focusMine  「내 캐파」 배너 — 그 스쿼드의 내 기둥으로 옮겨 가 창을 연다
 * @param {'2d'|'3d'} [dimension]  보는 방식 — '3d' = 기둥을 세운 입체(기본) · '2d' = 위에서 내려다본 평면(카메라가 바로 위로 옮겨 가고
 *   판 이름은 똑바로 선다 · 사람 자리에 캐파 숫자). 주면 바깥이 쥔다(앱이 사용자 선택을 기억할 때). 안 주면 안에서 쥔다
 * @param {'2d'|'3d'} [defaultDimension]  안에서 쥘 때 처음 보는 방식
 * @param {(next: '2d'|'3d') => void} [onDimensionChange]  [2D | 3D] 전환을 눌렀을 때
 */
export default function SquadPillarStage({
  side, playFrom = null,
  squads, people, orgUnits = NO_LIST, groupLevelNames = NO_LIST, squadGroups = NO_LIST,
  currentUserId = null, onOpenMine, onOpenProfile, onDone, focusMine = null,
  // fill — 판을 화면 아래 끝까지 채운다(스쿼드 탭 «한눈에» · pivit-work PW-3314 · 기획 §5.1 «보기 영역»). 안 주면 종전 높이
  fill = false,
  headStart = null, notice = null,
  // renderAvatar(person, size) — 사람 카드 머리의 사진 동그라미. 앱이 넘긴다(안 주면 이름만)
  renderAvatar = null,
  dimension, defaultDimension = '3d', onDimensionChange,
  // 끌어 놓아 배정(§5-7-A · pivit-work PW-3890) — { canAssignSquad(squadId, userId), onAssign, onNotice, onOpenProject }.
  // 놓을 곳이 하나도 없는 사람에게는 안 준다(null) — 무대가 종전 그대로다
  assign = null,
  // 다듬기 끌어 놓기(pivit-work PW-3920 · AX 조직도) — { judge(item, target, mods), onDrop(item, target, mods), canPick?(item),
  //   ghost?(item, { alt }), strips?: [{ id, text, tone?: 'error' }] }. 무대는 집기 · 놓을 곳 표시 · 고스트만, 판정과 결과는 앱이 정한다.
  //   item = { kind: 'person', id, from } · { kind: 'agent', id, from } · { kind: 'plate', id } (id 는 사람 · 에이전트 · 조직(unitId) · 스쿼드 id)
  //   target = { kind: 'plate', id, part: 'body'|'head'|'edge' } · { kind: 'person', id, plate } · { kind: 'empty' } · { kind: 'strip', id }
  //   mods = { alt: ⌥ 누름, heldMs: 그 놓을 곳에 머문 시간 }. 주면 «한눈에» 배정 끌기(assign)는 쉰다
  edit = null,
  // 조직도 쪽 판에 사람 뒤로 세울 에이전트 낮은 기둥(pivit-work PW-3920) — [{ id, name, unitId, open, warn? }] (warn = 이름 뒤 주의색 글)
  agents = NO_AGENTS,
  // 사람 기둥을 흐리게(pivit-work PW-3920 · AX 조직도 [핵심인재 보기]) — (personId) => true 면 그 사람 기둥 · 이름표를 .4 로. 안 주면 그대로
  dimOf = null,
  // 사람이 없는 조직도 조직도 쪽 판으로 세운다(pivit-work PW-3920 · AX 조직도 — 거기로 사람 · 에이전트를 놓는다). 안 주면 종전대로
  emptyUnits = false,
  // 조직도 쪽 판 이름 뒤에 붙일 글(pivit-work PW-3920 · AX «비어 있습니다» · 빈 핵심 포지션) — (unitId) => string | null
  plateNoteOf = null,
  // 조직도 쪽 판 이름 아랫줄에 세울 빈 자리 글 — (unitId) => string[] (pivit-work PW-3920)
  plateSeatsOf = null,
  // 이 사람 · 이 조직(스쿼드)으로 무대가 옮겨 간다(pivit-work PW-3920 · AX 핵심인재 카드 줄). 값이 바뀔 때마다 한 번 — 찾기에서 고른 것과 같다
  focusId = null,
  // 무대 오른쪽 위 [2D | 3D] 전환 — 바깥이 같은 전환을 따로 세울 때 false(pivit-work PW-3920 · AX 조직도 무대 머리)
  dimToggle = true,
  // 사람 · 스쿼드 대신 바깥이 만든 판을 세운다(pivit-work PW-3957 · 조직도 «법인 지도») — { model, tints, onPick(판 id), render(그림 값) }.
  //   카메라 · 단추 줄 · 끌기 · 확대는 그대로 쓰고, 찾기 · 살펴보기 · 범례 · 사람 카드는 없다. 판 그림은 render 가 SVG 로 그린다(EntityStage)
  board = null,
}) {
  // 법인(PW-3939) — 판 이름표 «법인 N곳» · 법인을 고르면 다른 법인 사람 기둥을 흐리게(.4)
  const entityCtx = useOrgEntity();
  const entityNote = (n) => {
    if (!entityCtx || !n.squad) return undefined;
    const mix = entityCtx.mixOf((n.people || []).map((x) => x.id));
    if (mix.length < 2) return undefined;
    // 마우스를 올리면 «한국 4 · 독일 2 · 미국 1»(정책 §4) — 카드 보기 딱지와 같은 글
    return { text: L('entity.countBadge', { count: mix.length }), detail: mix.map((m) => `${m.shortName} ${m.count}`).join(' · ') };
  };
  const L = useOrgLabels();
  const uid = useId().replace(/:/g, '');
  const gradId = `pl-cyl-${uid}`; const hatchId = `pl-hatch-${uid}`; const barMaskId = `pl-barmask-${uid}`; const pickGradId = `pl-pick-${uid}`; const linkGradId = `pl-link-${uid}`;
  const model = useMemo(
    // 바깥 판의 기둥은 3D 장면에만 넘긴다 — 무대의 사람 이름표 · 카드 · 거르기가 사람으로 읽지 않게
    () => (board ? { ...board.model, tokens: NO_TOKENS } : pillarModel({ squads, people, orgUnits, groupLevelNames, squadGroups, agents, emptyUnits })),
    [board?.model, squads, people, orgUnits, groupLevelNames, squadGroups, agents, emptyUnits],
  );
  const [canPlay] = useState(() => !!playFrom && playFrom !== side && !prefersReducedMotion() && model.tokens.length <= PLAY_MAX);
  const [view, setView] = useState(canPlay ? playFrom : side);
  const [playing, setPlaying] = useState(canPlay);
  const [platesUp, setPlatesUp] = useState(canPlay ? playFrom : side);
  const [zoom, setZoom] = useState(null);
  const [hov, setHov] = useState(null);
  const [sel, setSel] = useState(null); // { type: 'person'|'node', id }
  const [q, setQ] = useState('');
  const [resultsOpen, setResultsOpen] = useState(false);
  const [resultOn, setResultOn] = useState(0);
  const [chip, setChip] = useState(null);
  const [fam, setFam] = useState(null);
  const [box, setBox] = useState({ w: 1000, h: 640 });
  const svgRef = useRef(null);
  const scrollRef = useRef(null);
  const cardRef = useRef(null);
  const qRef = useRef(null);
  const drag = useRef(null);
  const flyRef = useRef(0);
  // 3D 캔버스(SquadPillarScene3D)가 준비되면 SVG 의 몸을 숨긴다 · 재생 중 기둥 자리(바닥 좌표)는 재생 루프가 flight 에 쓴다
  const [solid, setSolid] = useState(false);
  // 들어오는 움직임 — 3D 그림이 뜰지 정해질 때까지, 그리고 판이 올라오고 기둥이 자라는 동안 이름표(SVG)를 감춘다
  const [intro, setIntro] = useState(true);
  const introTimer = useRef(0);
  const onSceneReady = useCallback((on, introMs) => {
    setSolid(on);
    // introMs 가 없는 false 는 3D 부품이 내려가는 것(개발 모드의 다시 붙기 포함) — 감춤은 그대로 둔다
    if (!on && introMs === undefined) return;
    window.clearTimeout(introTimer.current);
    if (on && introMs > 0) introTimer.current = window.setTimeout(() => setIntro(false), introMs * 0.8);
    else setIntro(false);
  }, []);
  // 3D 가 끝내 답하지 않아도 이름표는 보여야 한다
  useEffect(() => { introTimer.current = window.setTimeout(() => setIntro(false), 4000); }, []);
  useEffect(() => () => window.clearTimeout(introTimer.current), []);
  const [angle, setAngle] = useState(null);
  // 정면 보기(pivit-work PW-3639 · 정책 §5-7) — 켜면 좌우만 정면으로 돌고 판 밑 이름이 선다. 남기지 않는다(새로 열면 꺼짐)
  const [front, setFront] = useState(false);
  // 보는 방식(2D · 3D) — dimension 을 주면 바깥이 쥔다
  const [dimOwn, setDimOwn] = useState(defaultDimension);
  const dim = dimension ?? dimOwn;
  const changeDim = (next) => {
    if (next === dim) return;
    if (dimension == null) setDimOwn(next);
    onDimensionChange?.(next);
  };
  const orbit = useRef(null);
  const flight = useRef(null);
  const recenter = useRef(true);
  // «맞춤» 뒤 사람이 확대 · 끌기 · 다가가기로 그림을 옮겼나 — 보는 방식을 바꿀 때 «맞춤» 그대로인지 가린다(PW-4151). 누르기만 한 것 · 기울기 · 정면 · 창 접힘은 아니다
  const moved = useRef(false);
  const foldGive = useRef({}); // 정면에서 창이 접힐 때 덜 되돌린 길이(pillarFoldShift) — 그림을 옮기면 잊는다
  // 머리 줄이 펴지며 «제자리» 이동을 스크롤로 바꿔 둔 자리 — 이동이 걷혔어도 다시 그릴 때 가운데로 튀지 않게 세로 맞춤을 건너뛴다(PW-4276)
  const held = useRef(false);
  const markMoved = useCallback(() => { moved.current = true; foldGive.current = {}; }, []);
  // 카메라가 그림 끝까지 다가가도록 그림 둘레에 붙이는 빈 여백(px) — 없으면 null(가운데 맞춤 그대로)
  const [slack, setSlack] = useState(null);
  // «맞춤»이 비워 둘 위쪽 — 무대 위에 떠 있는 살펴보기 칩 · 확대 단추 줄의 아래 끝. 안 비우면 맨 위 판의 LEAD 이름표와 기둥이 그 줄에 덮여
  // 안 보이고 마우스도 안 닿았다(pivit-work PW-3864 dev). 휠 · 확대 단추 · 다가가기는 스크롤 자리를 이 여백 없이 셈하므로 그때 걷고(barsClear),
  // 대신 둘레 여백(slack)의 위쪽을 줄 높이 이상으로 둔다 — 없으면 확대한 뒤 끝까지 끌어내려도 맨 위 이름표가 단추 줄 밑에서 안 나왔다
  const chipsRef = useRef(null);
  const zoomBarRef = useRef(null);
  const barsHRef = useRef(0); // 재생 루프가 읽는다
  const [barsH, setBarsH] = useState(0);
  const [barsClear, setBarsClear] = useState(true);
  const runRef = useRef({ raf: 0, timers: [] });
  const onDoneRef = useRef(onDone);
  useLayoutEffect(() => { onDoneRef.current = onDone; });
  // 재생은 첫 그림 때 한 번 시작하지만, 그 사이 데이터(묶음·스쿼드)가 늦게 오면 배치가 바뀐다.
  // 날아가는 목표·화면 범위는 매 걸음 최신 모델에서 읽어, 끝나는 순간 튀지 않게 한다
  const liveRef = useRef(model);
  useLayoutEffect(() => { liveRef.current = model; });
  // 재생 중 React 가 그리는 기둥 자리는 처음 그린 값으로 묶는다 — 데이터가 바뀌어 출발 자리가 달라지면 React 가
  // 그 자리를 다시 써 날던 기둥이 한 프레임 튀었다(PW-2892 2회차 로컬 묶음 1.5초 늦춤 143~255px). 자리는 재생 루프가 쓴다
  const playStart = useRef(new Map());
  const playStartOf = (key, p) => {
    if (!playStart.current.has(key)) playStart.current.set(key, translate(p.x, p.y, p.z));
    return playStart.current.get(key);
  };
  const today = useMemo(localToday, []);

  const { tokens, personById } = model;
  const tree = view === 'squad' ? model.sTree : model.oTree;
  const nodes = useMemo(() => flattenNodes(tree), [tree]);
  // 판 밑 이름이 아래로 쓸 수 있는 자리 — 받침 이름이 감싼 받침 이름과 겹치지 않게 크기를 맞춘다(PW-3864)
  const labelRooms = useMemo(() => new Map([...plateLabelRooms(model.sTree), ...plateLabelRooms(model.oTree)]), [model]);
  // 카메라 각도 — 3D 로 그릴 때만 오른쪽 끌기로 바꾼다(재생 중에는 기본 각). null = 기본 각
  const proj = useMemo(
    () => (solid && !playing && angle ? pillarProjector(angle.yaw, angle.pitch, angle.up || 0) : PILLAR_PROJ0),
    [solid, playing, angle],
  );
  const projRef = useRef(proj);
  useLayoutEffect(() => { projRef.current = proj; });
  // 위에서 내려다본 평면 — 높이가 화면에서 사라져 기둥 대신 윗면 + 캐파 숫자로 그린다
  const flat = isFlatProj(proj);
  // 바깥 판은 평면에서 기둥 대신 원을 그린다(render) — 3D 기둥은 걷는다
  const sceneModel = board && !flat ? board.model : model;
  const VB = useMemo(() => pillarViewBox(tree, proj.iso), [tree, proj]);
  // 바깥 판(법인 지도)은 법인이 많아도 «맞춤»이 전부를 담는다 — 최저 배율보다 더 줄여야 하면 거기까지 줄인다(법인 정책 §7 엣지 2)
  const fitFloor = board ? 0.01 : PILLAR_ZOOM_MIN;
  const fitZoom = pillarFitZoom(box.w, box.h, VB, barsH, fitFloor);
  const z = zoom == null ? fitZoom : zoom;
  // 지금 배율도 하한에 넣는다 — 줄여 둔 채 기울기를 바꾸면 새 «맞춤» 배율이 더 커서 [−]가 거꾸로 키웠다
  const zoomMin = Math.min(PILLAR_ZOOM_MIN, fitZoom, z);
  const k = Math.min(PILLAR_TAG_SCALE_MAX, Math.max(1, 0.95 / z));
  const far = z * k * 10 < PILLAR_MIN_NAME_PX;
  // 고르거나 마우스 올린 사람의 이름표는 상한(1.45) 없이 같은 공식으로 — 겸임 기둥 둘을 함께 넣는 먼 배율에서도
  // 화면 글자가 9.5px 로 읽힌다(PW-2764 dev 힘펠 0.26 배율에서 4.5px 이하)
  const litK = Math.max(1, 0.95 / z);

  const nameOf = useCallback((x) => x?.person?.name || L('squad.unknownMember'), [L]);
  const isMine = useCallback((tk) => !!currentUserId && tk.x.id === currentUserId && !!tk.a, [currentUserId]);
  const unitName = useCallback((t) => (t?.kind === 'unit' ? t.name : L(`list.unit.${t?.kind === 'ceo' || t?.kind === 'ceoDirect' ? t.kind : 'unassigned'}`)), [L]);
  const nodeName = (n) => (n.dashed ? L('squad.iso.noSquad') : n.team ? unitName(n.team) : n.name);
  const famName = (f) => L(`squad.iso.family.${f}`);

  // 판 크기를 잰다 — «맞춤» 배율의 바탕
  useLayoutEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const bars = [chipsRef.current, zoomBarRef.current].filter(Boolean);
    const measure = () => {
      setBox((b) => (b.w === el.clientWidth && b.h === el.clientHeight ? b : { w: el.clientWidth || 1000, h: el.clientHeight || 640 }));
      const h = Math.max(0, ...bars.map((b) => b.offsetTop + b.offsetHeight));
      barsHRef.current = h;
      setBarsH(h);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    [el, ...bars].forEach((x) => ro.observe(x));
    return () => ro.disconnect();
  }, []);
  // 스크롤 막대(· 키보드 스크롤)로 옮긴 것도 끌기와 똑같이 «사람이 옮긴 자리»다 — 모르면 기둥에 마우스만 올려도(다시 그림)
  // 처음 자리로 튀었다(pivit-work PW-4236). 무대가 스스로 놓은 자리를 적어 두고(settle), 스크롤 범위는 그대로인데 그 자리와 다르면
  // 사람이 옮긴 것이다(판 · 그림 크기가 바뀌어 브라우저가 자리를 당긴 것은 범위도 바뀐다). 기울기 · 정면 뒤에도 같게 센다 —
  // 무대가 스크롤을 직접 쓰는 자리를 더하면 쓴 뒤에 settle 을 부른다
  const settled = useRef(null);
  // 무대 윗변에서 잰 그림 윗변 — 무대가 스스로 옮긴 뒤마다 다시 적는다(settle). 그 뒤 달라진 몫은 머리 줄이 접히고 펴지며 무대 높이가 바뀐 탓이다:
  // 가운데 맞춤이 밀린 것도, 스크롤 범위가 줄어 브라우저가 스크롤을 당긴 것도 함께 들어 있다(pivit-work PW-4276)
  const picTop = useRef(null);
  const notePicTop = useCallback(() => {
    if (scrollRef.current && svgRef.current) picTop.current = svgRef.current.getBoundingClientRect().top - scrollRef.current.getBoundingClientRect().top;
  }, []);
  const snapScroll = useCallback(() => { if (scrollRef.current) settled.current = { ...scrollSpot(scrollRef.current), box: scrollRef.current.clientHeight, hold: holdY.current }; }, []);
  const settle = useCallback(() => { notePicTop(); snapScroll(); }, [notePicTop, snapScroll]);
  const noteBarScroll = useCallback(() => {
    const el = scrollRef.current; const was = settled.current;
    if (!el || !was) return;
    snapScroll();
    const now = settled.current;
    // 머리 줄이 접히고 펴지는 동안에는 «제자리» 이동이 범위를 도로 채워 범위만으로는 못 가른다 — 판 높이 · 그 이동도 그대로여야 한다
    if (now.w !== was.w || now.h !== was.h || now.box !== was.box || now.hold !== was.hold) return;
    if (Math.abs(now.x - was.x) <= 1 && Math.abs(now.y - was.y) <= 1) { settled.current = was; return; }
    recenter.current = false;
    notePicTop();
    markMoved();
  }, [markMoved, notePicTop, snapScroll]);
  // 배율을 단추·키·맞춤으로 바꾸면 가운데로 — 휠·다가가기는 스스로 자리를 잡는다
  const toCenter = () => {
    const el = scrollRef.current;
    // 창이 접히고 펴져 그림을 «제자리» 이동(translateY)으로 붙들고 있는 동안은 세로를 건너뛴다(가로는 이동과 무관해 맞춘다) — 그 이동으로 늘어난 스크롤 높이로 가운데를 다시 잡아
    // 접혀 있는 동안(재생이 끝난 뒤 포함) 판이 113px 위로 올라가 있었다(pivit-work PW-3454 로컬 확인 25 · 12-05 «빠진 것 1»).
    // 이동이 걷히면(펼침 · [맞춤] · 확대 단추) 다시 맞춘다
    if (!el || !recenter.current) return;
    el.scrollLeft = (el.scrollWidth - el.clientWidth) / 2;
    // 최저 배율에 걸려 그림이 판을 넘치는 큰 조직은 위부터 보인다 — 가운데로 두면 떠 있는 줄 몫으로 비운 위 여백이 밀려 나가 이름표가 다시 덮인다(PW-3864)
    const home = barsClear && barsH ? 0 : (el.scrollHeight - el.clientHeight) / 2;
    if (Math.abs(el.scrollTop - home) <= 1) held.current = false;
    if (!holdY.current && !held.current) el.scrollTop = home;
    settle();
  };
  useLayoutEffect(() => { if (scrollRef.current) fitBarX(scrollRef.current); noteBarScroll(); toCenter(); });
  // 여백을 붙인 뒤 무대 폭이 줄면(머리 줄이 펴져 세로 막대가 생김 · 창이 좁아짐) 다 들어가 있던 그림 아래에 가로 막대가 생긴다 — 여백을 줄인 폭에 맞춘다
  // 배율 · 여백은 그대로인데 그림 폭만 늘어도([2D] · [3D]) 같다. 배율이나 여백이 함께 바뀐 것은 그 조작이 스스로 맞춘 것이라 건드리지 않는다
  const picW = Math.round(VB.w * z);
  const wasFit = useRef({ box: box.w, pic: picW, z, slack });
  useLayoutEffect(() => {
    const was = wasFit.current; wasFit.current = { box: box.w, pic: picW, z, slack };
    const turned = picW > was.pic && z === was.z && slack === was.slack;
    if (slack && (box.w < was.box || turned)) setSlack((v) => pillarSlackRefit(v, picW, was.box, box.w, turned ? was.pic : picW));
  }, [box.w, picW, z, slack]);
  const setZoomCentered = (v) => {
    flyRef.current++; recenter.current = true; moved.current = false; foldGive.current = {}; setSlack(null); setBarsClear(true); resetHold(); setZoom(v);
    // 이미 «맞춤» 배율이면 바뀌는 상태가 없어 다시 그리지 않는다 — 막대나 끌기로 옮긴 자리를 여기서 바로 되돌린다(PW-4236)
    toCenter();
  };

  // ── 창(머리 · 탭 줄)이 접히고 펴져도 무대 그림은 화면 제자리 · 배율 그대로 (pivit-work PW-3314 · 기획 §5.1) ──
  // 판 높이가 바뀌면 «맞춤» 배율이 따라 바뀌므로, 창이 움직이기 직전 지금 배율로 묶는다(멈춘 뒤에도 다시 맞추지 않는다).
  // 그림은 판 가운데(margin auto) 또는 위에 붙어 있어, 판 윗변 · 높이가 바뀐 만큼 svg 를 세로로 되돌린다. [맞춤]을 누르면 풀린다
  useFillToBottom(scrollRef, { enabled: fill });
  const zNowRef = useRef(z);
  const zoomMinRef = useRef(zoomMin);
  const zoomNowRef = useRef(zoom);
  useLayoutEffect(() => { zNowRef.current = z; zoomNowRef.current = zoom; zoomMinRef.current = zoomMin; });
  // 다가가기(flyTo)가 이 배율에 맞춰 둘 스크롤 — 그 배율이 그려진 직후에 맞춘다
  const flyScroll = useRef(null);
  // ref 만 읽는다 — 다가가기(flyTo · useCallback)가 의존하지 않아도 늘 같다
  const applyFlyScroll = useCallback(() => {
    const f = flyScroll.current; const el = scrollRef.current;
    flyScroll.current = null;
    if (!f || !el || f.id !== flyRef.current) return;
    // 스크롤은 «제자리» 이동(translateY) 없이 셈한 값이다 — 이동을 같은 때 걷는다(휠 확대와 같다 · resetHold)
    holdY.current = 0; held.current = false;
    if (svgRef.current) svgRef.current.style.transform = '';
    el.scrollLeft = f.x; el.scrollTop = f.y;
    settle();
    f.then?.();
  }, [settle]);
  useLayoutEffect(() => {
    if (flyScroll.current && flyScroll.current.z === zoom) applyFlyScroll();
  });

  // 확대 · 축소 단추(+ − 키 포함) — 지금 보고 있는 화면 가운데를 축으로 PILLAR_ZOOM_BTN_MS 동안 부드럽게 바꾼다.
  // 종전에는 배율을 한 번에 바꾸고 무대 전체 가운데로 되돌려, 보던 자리를 잃었다. 잇달아 누르면 가던 목표에서 한 칸 더 간다
  const zoomBtn = useRef(null);
  const zoomAtView = (dir) => {
    if (tilt.current?.finish) flushSync(tilt.current.finish);
    const z = zNowRef.current; // 위에서 각이 바뀌면 «맞춤» 배율도 바뀐다 — 그린 뒤의 배율로 셈한다
    const el = scrollRef.current; const svg = svgRef.current;
    const going = zoomBtn.current && zoomBtn.current.id === flyRef.current ? zoomBtn.current.to : z;
    const to = Math.min(PILLAR_ZOOM_MAX, Math.max(zoomMin, going + dir * 0.1));
    if (!el || !svg) { setZoomCentered(to); return; }
    const vb = svg.viewBox.baseVal;
    const a = svg.getBoundingClientRect(); const b = el.getBoundingClientRect();
    if (!vb || vb.width <= 0 || a.width <= 0) { setZoomCentered(to); return; }
    hideCard();
    const id = ++flyRef.current;
    zoomBtn.current = { id, to };
    markMoved();
    recenter.current = false;
    // 화면 가운데가 가리키는 그림 자리(그림 왼쪽 위에서 잰 viewBox 길이) — 보이는 그림으로 잰다
    const zDom = a.width / vb.width;
    const px = el.clientWidth / 2; const py = el.clientHeight / 2;
    const wx = (b.left + el.clientLeft + px - a.left) / zDom; const wy = (b.top + el.clientTop + py - a.top) / zDom;
    const z0 = z; const t0 = performance.now();
    const T = prefersReducedMotion() ? 0 : PILLAR_ZOOM_BTN_MS;
    const frame = (now) => {
      if (id !== flyRef.current) return;
      const u = T ? Math.min(1, Math.max(0, (now - t0) / T)) : 1;
      const zz = z0 + (to - z0) * easeOut(u);
      // 그 자리가 화면 가운데에 남게 — 스크롤이 음수거나 끝을 넘으면 그만큼 둘레에 빈 여백을 붙인다(휠 확대와 같다)
      const sx = wx * zz - px; const sy = wy * zz - py;
      const W = Math.round(vb.width * zz); const H = Math.round(vb.height * zz);
      const sl = slackFor(el, [{ sx, sy, W, H }], barsHRef.current);
      setSlack(sl.l || sl.t || sl.r || sl.b ? sl : null);
      setBarsClear(false);
      flyScroll.current = { id, z: zz, x: sl.l + sx, y: sl.t + sy, then: null };
      if (zz === zoomNowRef.current) applyFlyScroll(); else setZoom(zz);
      if (u < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  };
  useEffect(() => {
    const onShift = () => {
      if (zoomNowRef.current == null) setZoom(zNowRef.current);
      // 움직이기 직전 자리 — 막대로 옮겨 두고 아직 다시 그리지 않은 자리도 여기서 센다
      noteBarScroll();
      settle();
    };
    window.addEventListener(ORG_CHROME_SHIFT_EVENT, onShift);
    return () => window.removeEventListener(ORG_CHROME_SHIFT_EVENT, onShift);
  }, [noteBarScroll, settle]);
  const holdY = useRef(0);
  // 집는 중(휠 · 트랙패드 집기 · pivit-work PW-3726) — 배율을 상태로 넘기지 않고 svg 를 감싼 상자에 이동 · 배율만 덧건 동안. { x, y, k, z, mx, my, timer }
  // 휠마다 상태로 넘기면 무대 전체(큰 조직 요소 12,000개)를 다시 그려 한 프레임에 200ms 가 걸렸다. svg 에 바로 걸면 안의 글자 전부를
  // 다시 배치해(브라우저가 svg 글자를 배율마다 다시 잰다) 여전히 100ms 였다. 3D 캔버스는 svg 의 화면 자리를 읽어 저절로 따라온다.
  const pinch = useRef(null);
  const pinchBox = useRef(null);
  // 휠이 마지막으로 가리킨 마우스 자리(mx · my)와 그 밑 그림 자리(x · y, viewBox 길이)
  const aim = useRef(null);
  // 정면으로 · 정면에서 도는 중이면 그 끝 모습을 바로 그리는 함수(turnHeld) — 도는 중에 다른 조작이 들어오면 먼저 끝내고 그 조작을 한다
  const turnEnd = useRef(null);
  function drawPinch(p) {
    pinchBox.current.style.transform = `translate(${p.x}px, ${p.y}px) scale(${p.k})`;
  }
  function resetHold() {
    holdY.current = 0; held.current = false;
    if (svgRef.current) svgRef.current.style.transform = '';
    const box = pinchBox.current;
    if (!box) return;
    box.style.transform = '';
    box.style.transformOrigin = '';
  }
  // 여백이 붙으면 상자를 늘리지 않는다(flex-start) — 무대 높이로 늘어난 상자에서는 아래 여백이 스크롤 길이에 안 들어가 아래쪽 자리를 못 붙든다
  const liveStyle = (barsClear && barsH) || slack
    ? { ...(barsClear && barsH ? { paddingTop: barsH } : null), ...(slack ? { marginTop: 0, marginBottom: 0, alignSelf: 'flex-start' } : null) }
    : undefined;
  useChromeShiftRect(scrollRef, (prev, cur) => {
    const s = svgRef.current; const el = scrollRef.current;
    if (!s || !el) return;
    // 무대가 옮겨 간 만큼 + 무대 안에서 그림이 밀린 만큼 되돌린다. 안에서 밀린 몫은 셈하지 않고 잰다 — «가운데면 높이의 절반»으로 셈했더니
    // 그림이 무대보다 커서 스크롤이 당겨진 몫이 빠져, 기울인 채 접었다 펴면 그림이 내려가 있었다(PW-4276)
    const top0 = picTop.current;
    // 끄는 중에 브라우저가 스크롤을 당겼으면 끌기 시작 자리도 그만큼 옮긴다 — 안 그러면 다음 움직임에 당겨지기 전 자리로 튄다
    if (drag.current && settled.current) drag.current.st += el.scrollTop - settled.current.y;
    const top1 = s.getBoundingClientRect().top - el.getBoundingClientRect().top;
    let dy = -((cur.top - prev.top) + (top0 == null ? 0 : top1 - top0));
    // 정면이면 맨 아래 판 이름이 접히며 올라온 무대 아래 끝에 잘리지 않는 데까지만 되돌린다(PW-3639). 그 뒤 그림을 옮겼으면 덜 되돌린 길이는 잊는다
    if (front && Math.abs(dy) > 0.3) {
      const a = s.getBoundingClientRect(); const b = el.getBoundingClientRect();
      const bottom = Math.min(b.bottom, window.innerHeight);
      const r = pillarFoldShift(dy, { picBottom: a.bottom, picH: a.height, viewBottom: bottom, viewH: bottom - b.top - barsHRef.current }, foldGive.current);
      foldGive.current = r;
      dy = r.dy;
    }
    if (Math.abs(dy) <= 0.3) { settle(); return; }
    if (pinch.current) { pinch.current.y += dy; drawPinch(pinch.current); settle(); return; } // 집는 중이면 덧건 이동에 더한다 — 멎어 넘길 때 함께 넘어간다
    holdY.current += dy;
    // 접었다 펴면 1px 안쪽 찌꺼기가 남는다(0.3px 미만 프레임은 버림) — 그 찌꺼기가 가운데 맞춤을 영영 막지 않게 0 으로 걷는다(PW-3454 리뷰 2회차)
    if (Math.abs(holdY.current) <= 1) holdY.current = 0;
    s.style.transform = holdY.current ? `translateY(${holdY.current}px)` : '';
    // 위로 옮긴 몫은 스크롤로 바꾼다 — 접히며 브라우저가 당긴 스크롤이 펴질 때 제자리로 돌아온다. 이동으로 남겨 두면 막대를 맨 위로 올려도
    // 그림 위쪽이 안 보인다. 범위가 모자라면 되는 데까지만 — 나머지는 다음 화면에
    if (holdY.current < 0) {
      const at = el.scrollTop;
      el.scrollTop = at - holdY.current;
      const back = el.scrollTop - at;
      holdY.current += back;
      if (back) held.current = true;
      if (drag.current) drag.current.st += back; // 끄는 중이면 끌기 시작 자리도 함께 옮긴다
      if (Math.abs(holdY.current) <= 1) holdY.current = 0;
      s.style.transform = holdY.current ? `translateY(${holdY.current}px)` : '';
    }
    settle();
  });

  // ── 재생: 기둥이 떠올라 포물선으로 날아 도착 판에 내려앉는다 ──
  const finish = useCallback(() => {
    const r = runRef.current;
    cancelAnimationFrame(r.raf);
    r.timers.forEach(clearTimeout);
    r.timers = [];
    const svg = svgRef.current;
    const byKey = new Map(liveRef.current.tokens.map((t) => [t.key, t]));
    svg?.querySelectorAll('[data-pillar-key]').forEach((el) => {
      const tk = byKey.get(el.getAttribute('data-pillar-key'));
      if (tk) { const p = at(tk, side); el.setAttribute('transform', translate(p.x, p.y, p.z)); }
    });
    flight.current = null;
    recenter.current = true;
    settled.current = null;
    moved.current = false;
    setSlack(null);
    setBarsClear(true);
    setView(side); setPlatesUp(side); setPlaying(false);
    onDoneRef.current?.();
  }, [side]);

  useLayoutEffect(() => {
    if (!canPlay) return undefined;
    const r = runRef.current;
    const svg = svgRef.current;
    const from = playFrom;
    const ord = [...tokens].sort((a, b) => (at(a, side).x + at(a, side).y) - (at(b, side).x + at(b, side).y) || at(a, side).z - at(b, side).z);
    const n = ord.length || 1;
    const items = ord.map((t, i) => ({ key: t.key, a: at(t, from), s1: i * (260 / n), s2: 640 + i * (380 / n) }));
    const vb0 = pillarViewBox(from === 'squad' ? model.sTree : model.oTree);
    const scroller = scrollRef.current;
    const fitOf = (vb) => {
      const bw = scroller?.clientWidth || 1000; const bh = scroller?.clientHeight || 640;
      return pillarFitZoom(bw, bh, vb, barsHRef.current, fitFloor);
    };
    let seen = null; let byKey = null;
    const lift = 26;
    flight.current = new Map(items.map((it) => [it.key, [it.a.x, it.a.y, it.a.z]]));
    // 재생 도중 데이터가 늦게 와 목표(자리·범위)가 바뀌면 한 프레임에 옮기지 않고 RETARGET 동안 새 목표로 미끄러진다 —
    // 이미 내려앉은 기둥이 한꺼번에 튀었다(PW-2892 dev 힘펠 묶음 1.5초 늦춤 · 재생 1.44초에 323/324개 912px)
    const RETARGET = 480;
    const glide = (g, now, mixFn) => (g.t === -Infinity ? g.to : mixFn(g.from, g.to, easeInOut(clamp01((now - g.t) / RETARGET))));
    const retarget = (g, next, now, mixFn, same) => {
      if (!g.to) { g.from = next; g.to = next; g.t = -Infinity; return; }
      if (same(g.to, next)) return;
      g.from = glide(g, now, mixFn); g.to = next; g.t = now;
    };
    const mixP = (p, q, e) => ({ x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e, z: p.z + (q.z - p.z) * e });
    const sameP = (p, q) => p.x === q.x && p.y === q.y && p.z === q.z;
    const mixV = (p, q, e) => ({ x: p.x + (q.x - p.x) * e, y: p.y + (q.y - p.y) * e, w: p.w + (q.w - p.w) * e, h: p.h + (q.h - p.h) * e });
    const sameV = (p, q) => p.x === q.x && p.y === q.y && p.w === q.w && p.h === q.h;
    const vbG = {};
    const gliding = (g, now) => g.t !== -Infinity && now - g.t < RETARGET;
    r.timers.push(setTimeout(() => setPlatesUp(side), 620));
    let t0 = 0;
    const step = (now) => {
      if (!t0) t0 = now;
      const el = now - t0;
      let busy = false;
      const live = liveRef.current;
      if (live !== seen) {
        seen = live;
        byKey = new Map(live.tokens.map((t) => [t.key, t]));
        // 재생 도중 새로 생긴 기둥(새 배정)도 출발 자리에서 함께 날린다 — 빼 두면 끝나는 순간 제자리로 튄다
        const have = new Set(items.map((it) => it.key));
        live.tokens.forEach((t) => {
          if (!have.has(t.key)) items.push({ key: t.key, a: at(t, from), s1: (n - 1) * (260 / n), s2: 640 + (n - 1) * (380 / n) });
        });
        items.forEach((it) => {
          const tk = byKey.get(it.key);
          if (tk) { it.g = it.g || {}; retarget(it.g, at(tk, side), el, mixP, sameP); }
        });
        retarget(vbG, pillarViewBox(side === 'squad' ? live.sTree : live.oTree), el, mixV, sameV);
      }
      const vb1 = glide(vbG, el, mixV);
      if (gliding(vbG, el)) busy = true;
      const els = new Map([...(svg?.querySelectorAll('[data-pillar-key]') ?? [])].map((g) => [g.getAttribute('data-pillar-key'), g]));
      const ve = easeInOut(clamp01(el / 1500));
      // 기둥이 적어 먼저 다 내려앉아도 그림 범위 옮김(1.5초)을 마저 끝낸다 — 덜 끝난 채 멈추면 끝나는 순간 틀이 움직인다
      if (ve < 1) busy = true;
      const vw = vb0.w + (vb1.w - vb0.w) * ve; const vh = vb0.h + (vb1.h - vb0.h) * ve;
      svg?.setAttribute('viewBox', [vb0.x + (vb1.x - vb0.x) * ve, vb0.y + (vb1.y - vb0.y) * ve, vw, vh].map((v) => v.toFixed(0)).join(' '));
      // 틀(가로·세로)은 걸음마다 지금 범위의 «맞춤» 배율로 — 처음·끝은 출발·도착 맞춤과 같아 끝나는 순간 틀이 튀지 않고,
      // 폭·배율을 따로 섞으면 곱이 무대보다 커져 재생 중 스크롤바가 생겼다(PW-2892 1440·1280 실측)
      const zz0 = fitOf({ w: vw, h: vh });
      svg?.setAttribute('width', String(Math.round(vw * zz0)));
      svg?.setAttribute('height', String(Math.round(vh * zz0)));
      items.forEach(({ key, a, s1, s2, g }) => {
        if (!g?.to || !byKey.get(key)) return;
        const b = glide(g, el, mixP);
        if (gliding(g, el)) busy = true;
        let x = a.x; let y = a.y; let zz;
        if (el < s2) { zz = a.z + lift * easeOut(clamp01((el - s1) / 340)); busy = true; } else {
          const e = easeInOut(clamp01((el - s2) / 760));
          if (e < 1) busy = true;
          x = a.x + (b.x - a.x) * e; y = a.y + (b.y - a.y) * e;
          zz = (a.z + lift) * (1 - e) + b.z * e + Math.sin(Math.PI * e) * (22 + Math.hypot(b.x - a.x, b.y - a.y) * 0.08);
        }
        els.get(key)?.setAttribute('transform', translate(x, y, zz));
        flight.current?.set(key, [x, y, zz]);
      });
      if (busy) r.raf = requestAnimationFrame(step);
      else finish();
    };
    r.raf = requestAnimationFrame(step);
    return () => { cancelAnimationFrame(r.raf); r.timers.forEach(clearTimeout); };
    // 한 번만 돈다 — 다시 재생은 부모가 key 를 바꿔 새로 띄운다
  }, []);

  // ── 찍은 곳으로 카메라가 다가간다. 휠·끌기를 하면 바로 멈춘다 ──
  // withDock = 고르면서 왼쪽 위 고정 카드를 띄우는 때. 카드는 다음 그림에서야 뜨므로 지금 DOM 이 아니라 이 값으로
  // 카드 폭만큼 비킨다 — 찾기 칸은 고르기 전에 고정을 풀어, DOM 으로 보면 늘 «카드 없음»이라 고른 사람이 카드 밑에 갔다(PW-2764)
  const flyTo = useCallback((wx0, wy0, wx1, wy1, maxZ, then, withDock = false) => {
    const el = scrollRef.current; const svg = svgRef.current;
    if (!el || !svg) { then?.(); return; }
    const id = ++flyRef.current;
    markMoved();
    const m = 90;
    const pad = withDock ? 364 : 0;
    const target = Math.max(PILLAR_ZOOM_MIN, Math.min(maxZ, (el.clientWidth - pad - m * 2) / Math.max(1, wx1 - wx0), (el.clientHeight - m * 2) / Math.max(1, wy1 - wy0)));
    const z0 = z; const cx = (wx0 + wx1) / 2; const cy = (wy0 + wy1) / 2;
    const a = svg.getBoundingClientRect(); const b = el.getBoundingClientRect();
    const c0x = VB.x + (b.left + (b.width + pad) / 2 - a.left) / z0;
    const c0y = VB.y + (b.top + b.height / 2 - a.top) / z0;
    const T = prefersReducedMotion() ? 1 : 460;
    const t0 = performance.now();
    recenter.current = false;
    const cw = el.clientWidth; const ch = el.clientHeight;
    // 그림 왼쪽 위 = 스크롤 0 일 때 카메라가 원하는 스크롤
    const want = (e) => {
      const zz = z0 + (target - z0) * e;
      return [(c0x + (cx - c0x) * e - VB.x) * zz - (cw + pad) / 2, (c0y + (cy - c0y) * e - VB.y) * zz - ch / 2, zz];
    };
    // 배율이 맞춤 가까이에 머물면 그림이 무대와 거의 같은 크기라 스크롤이 그림 끝에 걸려, 끝에 선 기둥이
    // 오른쪽 위 확대 단추 밑으로 밀렸다(PW-2764 dev 힘펠 이재관). 가는 길 내내 모자란 만큼 빈 여백을 둘레에 붙인다
    const sl = slackFor(el, Array.from({ length: 11 }, (_, i) => {
      const [sx, sy, zz] = want(i / 10);
      return { sx, sy, W: Math.round(VB.w * zz), H: Math.round(VB.h * zz) };
    }), barsHRef.current);
    const useSl = sl.l || sl.t || sl.r || sl.b ? sl : null;
    const ox = useSl ? useSl.l : 0; const oy = useSl ? useSl.t : 0;
    // 여백을 지금 바로 붙이고 같은 만큼 스크롤해 첫 그림에서 무대가 튀지 않게 한다(다음 그림은 state 가 같은 값을 그린다)
    const offX = a.left - b.left + el.scrollLeft; const offY = a.top - b.top + el.scrollTop;
    svg.style.margin = useSl ? `${sl.t}px ${sl.r}px ${sl.b}px ${sl.l}px` : '';
    if (pinchBox.current) pinchBox.current.style.paddingTop = '';
    // offX · offY 는 보이는 그림(«제자리» 이동 translateY 포함)으로 잰 자리다 — 이동을 같은 때 걷어야 첫 그림이 제자리에 남고,
    // 이후 스크롤(이동 없이 셈한 값)과도 맞는다. 남겨 두면 다가간 뒤 그 이동만큼 어긋난 자리에 멈췄다
    resetHold();
    el.scrollLeft += ox - offX; el.scrollTop += oy - offY;
    settle();
    setSlack(useSl);
    setBarsClear(false);
    // «맞춤»(배율 없음)에서 떠날 때 지금 배율로 묶는다 — 여백이 붙어 스크롤 줄이 생기면 맞춤 배율이 줄어, 다가가기 전에 한 번 물러났다
    setZoom(z0);
    const frame = (now) => {
      if (id !== flyRef.current) return;
      // 프레임 시각(now)은 그 프레임이 시작된 때라 누른 순간(t0)보다 앞설 수 있다 — 음수면 배율이 출발점 아래로 내려가
      // 한 번 물러났다 다가갔다(떨림). 0 아래로 내려가지 않게 묶는다. 기울이기 · 보는 방식 전환도 같다
      const u = Math.min(1, Math.max(0, (now - t0) / T)); const e = 1 - (1 - u) ** 3;
      const [sx, sy, zz] = want(e);
      // 스크롤은 이 배율이 그려진 바로 그때(그리기 전 layout effect) 맞춘다. 다음 프레임에 맞추면 배율만 바뀐 그림이 한 번씩 끼어
      // 무대가 떨었다(새 배율 · 옛 스크롤). 배율이 그대로면 다시 그리지 않으므로 곧바로 맞춘다
      flyScroll.current = { id, z: zz, x: ox + sx, y: oy + sy, then: u >= 1 ? then : null };
      if (zz === zoomNowRef.current) applyFlyScroll(); else setZoom(zz);
      if (u < 1) requestAnimationFrame(frame);
    };
    requestAnimationFrame(frame);
  }, [z, VB, applyFlyScroll, markMoved, settle]);

  const tokenTopOnScreen = (tk) => { const qq = at(tk, view); return proj.iso(qq.x, qq.y, qq.z + tk.h / 2); };
  const selectPerson = (pid) => {
    setSel({ type: 'person', id: pid }); setHov(null); hideCard();
    const ts = tokens.filter((t) => t.x.id === pid && (view === 'squad' || t.top)).map(tokenTopOnScreen);
    if (!ts.length) return;
    const X = ts.map((v) => v[0]); const Y = ts.map((v) => v[1]);
    flyTo(Math.min(...X) - 60, Math.min(...Y) - 80, Math.max(...X) + 60, Math.max(...Y) + 60, 1.6, undefined, true);
  };
  const selectNode = (id) => {
    const n = nodes.find((x) => x.id === id);
    if (!n) return;
    setSel({ type: 'node', id }); setHov(null); hideCard();
    const c = [[n.ax, n.ay, n.top + 70], [n.ax + n.w, n.ay, n.top], [n.ax, n.ay + n.d + PILLAR.lane, n.z], [n.ax + n.w, n.ay + n.d + PILLAR.lane, n.z]].map((v) => proj.iso(...v));
    const X = c.map((v) => v[0]); const Y = c.map((v) => v[1]);
    flyTo(Math.min(...X), Math.min(...Y), Math.max(...X), Math.max(...Y), 2, undefined, true);
  };
  const clearAll = () => {
    setSel(null); setQ(''); setChip(null); setFam(null); setHov(null); setResultsOpen(false); hideCard();
    setZoomCentered(null);
  };

  // 「내 캐파」 배너 — 그 스쿼드의 내 기둥으로 옮겨 가 그 자리에서 창을 연다
  const openMine = useCallback((tk, { fitWhole = false } = {}) => {
    const el = svgRef.current?.querySelector(`[data-pillar-key="${tk.key}"]`);
    if (!el || !onOpenMine) return;
    const selector = `[data-pillar-key="${tk.key}"]`;
    // 창이 기둥 바로 아래에 열리게 기둥을 화면 위쪽으로 올린다 — 창이 높아 아래 자리가 모자라면 위로 떠서 기둥을 덮는다(브라우저 확인 11·12)
    recenter.current = false;
    el.scrollIntoView?.({ block: 'start', inline: 'center' });
    // 맨 위로 올리면 위쪽 고정 머리글 밑에 깔린다 — 기둥 윗끝이 화면 위에서 MINE_TOP 아래에 오게 조상 스크롤을 되돌린다
    let need = el.getBoundingClientRect().top - MINE_TOP;
    for (let a = el.parentElement; a && need < 0; a = a.parentElement) {
      if (a.scrollHeight > a.clientHeight && /auto|scroll/.test(getComputedStyle(a).overflowY)) {
        const back = Math.min(a.scrollTop, -need);
        a.scrollTop -= back;
        need += back;
      }
    }
    if (need < 0) window.scrollBy?.(0, need);
    // 위 scrollIntoView 가 페이지까지 올려 흰 판 아래 끝이 화면 아래 끝보다 위에 남으면, 페이지를 그만큼 되돌리고
    // 무대 안 스크롤을 같은 만큼 내린다 — 기둥은 그 자리에 있고 판 아래 남는 높이만 는다. 창은 판 안에만 뜨므로(PW-3003)
    // 판이 짧게 남으면 창이 잘려 ② 개인 캐파 칸이 첫 화면에서 안 보였다(배너 [조정 →] · 1440×900 판 아래 228px 빔).
    const wrap = el.closest?.('.sq-pillar-wrap');
    const sc = el.closest?.('.sq-pillar-scroll');
    if (wrap && sc) {
      let page = wrap.parentElement;
      while (page && !(page.scrollTop > 0 && /auto|scroll/.test(getComputedStyle(page).overflowY))) page = page.parentElement;
      const pageTop = page ? page.scrollTop : (window.scrollY || 0);
      const wr = wrap.getBoundingClientRect();
      const gap = window.innerHeight - wr.bottom;
      const room = sc.scrollHeight - sc.clientHeight - sc.scrollTop;
      // 판 위 끝이 내려오는 만큼 기둥 위 이름표(«이름 · 나»)가 판에 잘리지 않게 — 이름표 위 끝이 판 위 끝 + MINE_LABEL_ROOM 아래에 남는 데까지만
      const tag = svgRef.current?.querySelector(`[data-pillar-tag="${tk.key}"]`) || el;
      const head = tag.getBoundingClientRect().top - wr.top - MINE_LABEL_ROOM;
      const d = Math.floor(Math.min(gap, pageTop, room, head));
      if (d > 0) {
        if (page) page.scrollTop -= d; else window.scrollBy?.(0, -d);
        sc.scrollTop += d;
      }
    }
    settle();
    requestAnimationFrame(() => {
      onOpenMine({ squadId: tk.a.squadId, userId: tk.x.id, rect: el.getBoundingClientRect(), selector, fitWhole });
    });
  }, [onOpenMine, settle]);
  const focusKey = focusMine ? `${focusMine.squadId}:${focusMine.n}` : null;
  useEffect(() => {
    if (!focusMine || playing || view !== 'squad' || !currentUserId) return;
    const tk = tokens.find((t) => t.x.id === currentUserId && t.a?.squadId === focusMine.squadId);
    if (!tk) return;
    const [x, y] = tokenTopOnScreen(tk);
    // 배너로 연 창은 창 전체가 스크롤 없이 — 흰 판 안에서 맞춘다(PW-3526) · 기둥을 직접 누른 창은 종전대로
    flyTo(x - 160, y - 120, x + 160, y + 160, 1.4, () => openMine(tk, { fitWhole: true }));
    // focusKey 가 바뀔 때만 — 같은 요청을 두 번 열지 않는다
  }, [focusKey, playing, view]);

  // ── 찾기·살펴보기·직군 거르기 ──
  const hay = (x) => {
    const p = x.person;
    return [p.name, p.unitName, p.businessTitle, famName(famOf(p)),
      ...x.as.flatMap((a) => [a.squad.name, ...(a.squad.projects || []).map((pj) => pj.name), groupNameOf(a.squad)])].filter(Boolean).join(' ');
  };
  const groupNameOf = (sq) => (sq.groupId ? squadGroups.find((g) => g.id === sq.groupId)?.name || '' : '');
  const nq = normQuery(q);
  const chipFn = chip ? PILLAR_CHIPS.find((c) => c[0] === chip)[1] : null;
  const passFilters = (x) => (!nq || pillarHit(hay(x), nq)) && (!chipFn || chipFn(x)) && (!fam || famOf(x.person) === fam);
  const plateIdOf = (t) => (view === 'squad' ? t.squadPlateId : t.orgPlateId);
  const matcherFor = (pid) => {
    if (pid) return (t) => t.x.id === pid;
    if (sel?.type === 'node') {
      const n = nodes.find((x) => x.id === sel.id);
      if (n) { const ids = new Set(flattenNodes(n).filter((x) => x.kind === 'plate').map((x) => x.id)); return (t) => ids.has(plateIdOf(t)); }
    }
    if (nq || chip || fam) return (t) => passFilters(t.x);
    return null;
  };
  const selPid = sel?.type === 'person' ? sel.id : null;
  const matcher = matcherFor(hov || selPid);

  // 3D 쪽 흐림 — 마우스 올림은 빼고(올릴 때마다 그림을 다시 모으지 않게) 고름·찾기·거르기만 따른다
  const steady = hov ? matcherFor(selPid) : matcher;
  const dimKeys = steady ? tokens.filter((t) => !steady(t)).map((t) => t.key).join('\n') : '';
  // 고른 사람의 기둥 — 3D 쪽에서 그라데이션이 위아래로 천천히 흐른다
  const flowKeys = selPid ? tokens.filter((t) => t.x.id === selPid).map((t) => t.key).join('\n') : '';

  // 3D 쪽 판 색 — 고른 판(스쿼드든 받침이든 그 판 하나) · 고른 사람이 선 판에만 그 색을 입힌다. 나머지는 흰 판 그대로다
  const tints = (() => {
    let picked = [];
    if (sel?.type === 'node') {
      const n = nodes.find((x) => x.id === sel.id);
      if (n) picked = [n]; // 받침(사업장·본부)을 골라도 그 위 스쿼드 판은 흰 판 그대로 둔다
    } else if (selPid) {
      const ids = new Set(tokens.filter((t) => t.x.id === selPid && (view === 'squad' ? t.a : true)).map(plateIdOf));
      picked = nodes.filter((n) => ids.has(n.id));
    }
    const on = new Set(picked.map((n) => n.id));
    const colorOf = (n) => n.squad?.color || n.color || (n.family ? PILLAR_FAMILY_COLOR[n.family] : null);
    // 평소 판은 흰 점토 그대로다 — 고른 판만 제 색의 유리 그라데이션으로 바뀐다
    return nodes.filter((n) => on.has(n.id))
      .map((n) => [n.id, colorOf(n), 1])
      .filter((v) => v[1]).map((v) => v.join('\t')).join('\n');
  })();

  const results = useMemo(() => {
    if (!nq) return [];
    const ps = model.persons.filter((x) => pillarHit(hay(x), nq))
      .sort((a, b) => pillarHit(b.person.name || '', nq) - pillarHit(a.person.name || '', nq)).slice(0, 8)
      .map((x) => ({
        type: 'person', id: x.id, title: nameOf(x),
        sub: [x.person.unitName || unitName({ kind: x.person.unitKind }), x.person.businessTitle,
          x.as.length ? x.as.map((a) => a.squad.name).join(', ') : L('squad.iso.noSquad')].filter(Boolean).join(' · '),
      }));
    const ns = nodes.filter((n) => pillarHit(nodeName(n), nq)).slice(0, 5).map((n) => ({
      type: 'node', id: n.id, title: nodeName(n),
      sub: n.squad ? L('squad.pillar.resultSquad', { count: n.people.length })
        : n.layer ? L('squad.pillar.resultLayer', { layer: n.layer, count: n.peopleCount })
          : n.kind === 'div' ? L('squad.pillar.resultDiv', { count: n.peopleCount })
            : L('squad.pillar.resultTeam', { count: n.people.length }),
    }));
    return [...ns, ...ps];
    // hay·이름 함수는 문구(L)·묶음에 따라서만 바뀐다
  }, [nq, model, nodes, L, squadGroups]);

  const pick = (r) => {
    setResultsOpen(false); setQ(''); qRef.current?.blur();
    if (r.type === 'person') selectPerson(r.id); else selectNode(r.id);
  };

  // ── 키 — / 찾기 · Esc 원래대로 · + − 0 배율 ──
  useEffect(() => {
    const onKey = (e) => {
      const ae = document.activeElement;
      const typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
      if (!board && e.key === 'Escape' && (ae === qRef.current || !typing)) { clearAll(); qRef.current?.blur(); return; }
      if (typing || playing) return;
      if (e.key === '+' || e.key === '=') zoomAtView(1);
      else if (e.key === '-') zoomAtView(-1);
      else if (e.key === '0') setZoomCentered(null);
    };
    // «/» 만 캡처 단계에서 받는다 — 앱이 document 에 단 «/» 전체 검색보다 먼저 받아 무대 찾기 칸으로 보낸다
    // (정본 «/ 로 들어감» · PW-2764). Esc 등은 그대로 거품 단계 — 위에 뜬 창이 먼저 받게 둔다
    const onSlash = (e) => {
      const ae = document.activeElement;
      const typing = ae && (ae.tagName === 'INPUT' || ae.tagName === 'TEXTAREA' || ae.isContentEditable);
      if (board || e.key !== '/' || typing || playing || e.metaKey || e.ctrlKey) return;
      e.preventDefault(); e.stopPropagation(); qRef.current?.focus();
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('keydown', onSlash, true);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('keydown', onSlash, true); };
  });

  // ── 휠 = 확대·축소 — 마우스가 가리키는 자리가 그대로 남는다(조직도 트리와 같다) ──
  // 그림이 판보다 작거나 끝에 닿아 있으면 스크롤만으로는 그 자리를 지킬 수 없다(가운데로 끌려갔다) —
  // 모자란 만큼 둘레에 빈 여백(slack)을 붙여 스크롤할 자리를 만든다. 다가가기(flyTo)와 같은 수다
  const zRef = useRef(z); if (!pinch.current) zRef.current = z; // 집는 중에는 화면이 상태보다 앞서 있다
  const playingRef = useRef(playing); playingRef.current = playing;
  const wheelFix = useRef(null);
  useLayoutEffect(() => {
    const f = wheelFix.current; const el = scrollRef.current;
    if (!f || !el) return;
    wheelFix.current = null;
    // 배율을 바꾼 그림이 그려진 바로 뒤 — 마우스 밑 자리가 제자리에 오게 옮긴다.
    // 자리는 화면에 보이는 그림(창이 접히고 펴질 때 붙인 «제자리» 이동 translateY 포함)으로 쟀고, 여백 · 스크롤은 그 이동 없이 셈한 값이다 —
    // 이동을 함께 걷는다. 남겨 두면 휠 한 번마다 그 이동만큼 그림이 밀려, 접힌 뒤 무대를 굴리면 그림이 통째로 화면 밖으로 사라졌다
    resetHold();
    el.scrollLeft = f.x; el.scrollTop = f.y;
    // 그림 크기 · 스크롤이 정수로 맞춰져 가리킨 자리가 1px 넘게 벗어나면 그려진 자리를 재서 바로잡는다(PW-4276).
    // 반올림 몫(2px 안)만 — [정면]에서 접히며 함께 올라간 그림은 되돌리지 않는다
    const at = f.at; const m = at && svgRef.current?.getScreenCTM?.();
    if (m) {
      const ex = m.e + at.ux * m.a - at.mx; const ey = m.f + at.uy * m.d - at.my;
      if (Math.max(Math.abs(ex), Math.abs(ey)) <= 2) { el.scrollLeft += Math.round(ex); el.scrollTop += Math.round(ey); }
    }
    settle();
  });
  // 집기가 멎었다 — 지금 화면 자리 그대로 배율 · 여백 · 스크롤을 상태로 넘긴다. 덧건 이동 · 배율은 그려진 바로 뒤(위 layout effect)에 걷는다
  const [, setPinchEpoch] = useState(0);
  const commitPinch = useCallback(() => {
    const p = pinch.current; const el = scrollRef.current; const svg = svgRef.current;
    if (!p) return;
    clearTimeout(p.timer);
    pinch.current = null;
    if (!el || !svg) return;
    const next = zRef.current;
    const vb = svg.viewBox.baseVal;
    const a = svg.getBoundingClientRect(); const b = el.getBoundingClientRect();
    const zDom = a.width / vb.width;
    const px = p.mx - b.left - el.clientLeft; const py = p.my - b.top - el.clientTop;
    // 여백이 없을 때 그 자리가 마우스 밑에 오려면 필요한 스크롤 — 음수거나 끝을 넘으면 그만큼 여백을 붙인다
    const sx = ((p.mx - a.left) / zDom) * next - px; const sy = ((p.my - a.top) / zDom) * next - py;
    const W = Math.round(vb.width * next); const H = Math.round(vb.height * next);
    const sl = slackFor(el, [{ sx, sy, W, H }], barsHRef.current);
    wheelFix.current = { x: sl.l + sx, y: sl.t + sy, at: p.at };
    setSlack(sl.l || sl.t || sl.r || sl.b ? sl : null);
    setBarsClear(false);
    setZoom(next);
    setPinchEpoch((n) => n + 1); // 배율이 제자리로 돌아와 같아도 덧건 것은 걷어야 한다
  }, []);
  // 집자마자 누르거나 키를 치면 그 동작이 옛 배율에서 시작하지 않게 먼저 넘긴다
  const flushPinch = useCallback(() => {
    if (turnEnd.current) flushSync(turnEnd.current);
    if (pinch.current) flushSync(commitPinch);
  }, [commitPinch]);
  useEffect(() => {
    const flush = flushPinch;
    // 보조 키(Ctrl 등) · 누르고 있어 되풀이되는 키는 거른다 — 마우스 Ctrl+휠은 Ctrl 을 누른 채라 되풀이 keydown 이 와, 그때마다 넘기면 다시 끊겼다
    const onKey = (e) => { if (!e.repeat && !['Control', 'Shift', 'Alt', 'Meta'].includes(e.key)) flush(); };
    // 누르기는 무대 안에서만 본다(onMouseDownCapture) — 창 전체에 mousedown 을 거는 곳은 공용 바깥 누르기 훅 하나뿐이어야 한다
    window.addEventListener('keydown', onKey, true);
    return () => {
      window.removeEventListener('keydown', onKey, true);
      clearTimeout(pinch.current?.timer);
    };
  }, [flushPinch]);
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      // 무대 위 휠은 늘 확대 · 축소다 — 창(머리 · 탭 줄 · 소개 줄)이 보이면 그 휠이 창을 함께 접고(useOrgChrome · ORG_GLANCE_STAGE_ATTR),
      // 접히는 동안에도 확대 · 축소한다. 접힌 뒤 무대 휠은 창을 펴지 않는다(pivit-work PW-4031 · 기획 §5.1 «대상» 2026-12-18 ·
      // 종전 PW-3454: 창을 접고 편 휠과 그 뒤 0.28초는 확대하지 않음)
      e.preventDefault();
      if (playingRef.current) return;
      if (turnEnd.current) flushSync(turnEnd.current);
      if (tilt.current?.finish) flushSync(tilt.current.finish);
      flyRef.current++;
      const unit = e.deltaMode === 1 ? 16 : 1; const rate = e.ctrlKey ? 0.01 : 0.0015;
      const next = Math.min(PILLAR_ZOOM_MAX, Math.max(zoomMinRef.current, zRef.current * Math.exp(-e.deltaY * unit * rate)));
      const svg = svgRef.current; if (!svg) return;
      const a = svg.getBoundingClientRect();
      const vb = svg.viewBox.baseVal;
      if (!vb || vb.width <= 0 || a.width <= 0) return;
      const zDom = a.width / vb.width; // 화면에 지금 보이는 배율
      let p = pinch.current;
      if (!p) {
        p = { x: 0, y: 0, z: zDom, k: 1, timer: 0 };
        pinch.current = p;
        const box = pinchBox.current;
        const o = box.getBoundingClientRect();
        box.style.transformOrigin = `${a.left - o.left}px ${a.top - o.top}px`; // 여백(slack)을 뺀 그림의 왼쪽 위
        hideCard();
      }
      // 마우스 밑 그림 자리가 그대로 남게 — 지금 자리에서 모자란 만큼 옮긴다
      // 마우스를 안 옮기고 이어 굴리면 처음 가리킨 그림 자리를 계속 쓴다 — 넘길 때마다 스크롤이 정수로 맞춰져 생긴 1px 안쪽 오차가 굴릴수록 쌓였다(PW-4276)
      let wx = (e.clientX - a.left) / zDom; let wy = (e.clientY - a.top) / zDom;
      const was = aim.current;
      if (was && was.mx === e.clientX && was.my === e.clientY && Math.max(Math.abs(was.x - wx), Math.abs(was.y - wy)) * zDom <= 1.5) { wx = was.x; wy = was.y; aim.current = was; }
      else {
        const m = svg.getScreenCTM?.();
        aim.current = { mx: e.clientX, my: e.clientY, x: wx, y: wy, ux: m ? (e.clientX - m.e) / m.a : vb.x + wx, uy: m ? (e.clientY - m.f) / m.d : vb.y + wy };
      }
      p.x += e.clientX - a.left - wx * next;
      p.y += e.clientY - a.top - wy * next;
      p.k = next / p.z;
      p.mx = e.clientX; p.my = e.clientY; p.at = aim.current;
      recenter.current = false;
      moved.current = true;
      zRef.current = next; // 그리기 전에 휠이 또 와도 이어서 센다
      drawPinch(p);
      notePicTop();
      clearTimeout(p.timer);
      // 잰 자리와 그 자리를 그리는 일을 한 번에 끝낸다 — 큰 회사는 그리기가 다음 화면으로 밀려, 그 사이 머리 줄이 접히며 되돌린 이동이나
      // 새로 굴린 휠의 이동을 그린 뒤 함께 걷어 버렸다(가리킨 기둥이 226px 밀림 · PW-4276)
      p.timer = setTimeout(() => flushSync(commitPinch), LIVE_COMMIT_MS);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [commitPinch, notePicTop]);

  // ── 사람을 끌어 판 · 프로젝트에 놓아 배정 (§5-7-A) ──
  const dropOn = !!assign && !edit && view === 'squad' && !playing;
  const drop = useSquadDrop({
    enabled: dropOn, dim, scrollRef, svgRef, model, squads, proj, vb: VB, canAssignSquad: assign?.canAssignSquad,
    onHold: () => { flyRef.current++; },
    onPick: (x, y) => { releaseHold(x, y); recenter.current = false; hideCard(); setHov(null); setSel(null); armLift(null); },
    onMoveStage: () => { recenter.current = false; markMoved(); },
  });
  const carry = dropOn ? drop.carry : null;

  // ── 다듬기 — 기둥 · 판을 집어 앱이 가른 곳에 놓는다 (pivit-work PW-3920) ──
  const editOn = !!edit && !playing;
  const plateIds = useMemo(() => {
    const m = new Map();
    [...flattenNodes(model.sTree), ...flattenNodes(model.oTree)].forEach((n) => {
      const id = n.squad?.id ?? n.team?.unitId ?? (n.kind === 'div' ? n.id.slice(2) : null);
      if (id) m.set(n.id, id);
    });
    return m;
  }, [model]);
  // 바깥이 고른 사람 · 조직(스쿼드)으로 옮겨 간다 — 사람이면 그 기둥, 아니면 그 판(이 쪽에 없으면 그대로)
  useEffect(() => {
    if (!focusId || playing) return undefined;
    // 다음 그림에서 — 무대 크기를 잰 뒤에 날아간다
    const raf = requestAnimationFrame(() => {
      if (tokens.some((t) => t.x.id === focusId)) { selectPerson(focusId); return; }
      const n = nodes.find((x) => plateIds.get(x.id) === focusId);
      if (n) selectNode(n.id);
    });
    return () => cancelAnimationFrame(raf);
    // focusId 가 바뀔 때 · 재생이 끝났을 때만 — 무대를 다시 그릴 때마다 다시 날아가지 않는다
  }, [focusId, playing]);
  const editTokenOf = (el) => {
    const key = el?.closest?.('[data-pillar-key]')?.getAttribute('data-pillar-key') || el?.closest?.('[data-pillar-tag]')?.getAttribute('data-pillar-tag');
    return key ? tokens.find((t) => t.key === key) || null : null;
  };
  const editAgentOf = (el) => {
    if (view !== 'org') return null;
    const key = el?.closest?.('[data-pillar-agent]')?.getAttribute('data-pillar-agent');
    return key ? model.agentTokens.find((a) => a.key === key) || null : null;
  };
  const shaping = useStageEdit({
    enabled: editOn, edit, view, scrollRef,
    plateIdOf: (nodeId) => plateIds.get(nodeId) ?? null,
    tokenOf: editTokenOf, agentOf: editAgentOf,
    onPick: (x, y) => { releaseHold(x, y); recenter.current = false; hideCard(); setHov(null); setSel(null); armLift(null); },
    onMoveStage: () => { recenter.current = false; markMoved(); },
  });
  const shape = editOn ? shaping.carry : null;
  // 집는 순간 판마다 가른다 — 놓을 수 있는 판(윗면 초록) · 판 머리 · 아래 가장자리 띠
  const editMarks = useMemo(() => {
    if (!shape) return null;
    const ever = { alt: shape.alt, heldMs: Infinity };
    const ok = []; const zones = [];
    nodes.forEach((n) => {
      const id = plateIds.get(n.id);
      if (!id) return;
      const body = edit.judge(shape.item, { kind: 'plate', id, part: 'body' }, ever);
      if (body?.ok) ok.push({ n, id });
      if (n.kind !== 'plate') return;
      ['head', 'edge'].forEach((part) => {
        if (edit.judge(shape.item, { kind: 'plate', id, part }, ever)) zones.push({ n, id, part });
      });
    });
    return { ok, zones };
  }, [shape, nodes, plateIds, edit]);
  const editOver = shape ? shaping.over : null;
  const overPlateId = editOver ? (editOver.target.kind === 'plate' && editOver.target.part === 'body' ? editOver.target.id : editOver.target.kind === 'person' ? editOver.target.plate : null) : null;
  const overZone = editOver?.target.kind === 'plate' && editOver.target.part !== 'body' ? `${editOver.target.part}:${editOver.target.id}` : null;
  const editSelf = shape && shape.item.kind !== 'plate' ? shape.item.id : null;
  // 새로 선 기둥 하나만 아래에서 자란다 — 값 끝의 수는 같은 자리에 다시 배정해도 한 번 더 자라게 한다
  const [grow, setGrow] = useState({ key: '', n: 0 });
  const onGrow = useCallback((key) => setGrow((cur) => ({ key, n: cur.n + 1 })), []);
  const dropMarks = useMemo(() => {
    if (!carry || carry.phase === 'back') return { ok: [], plates: new Set(), tokens: new Map() };
    const self = tokens.filter((t) => t.x.id === carry.pid).map((t) => [t.key, DROP_SELF_FADE]);
    if (carry.phase === 'ask') return { ok: nodes.filter((n) => n.squad?.id === drop.ask?.squad.id), plates: new Set(), tokens: new Map(self) };
    const ok = nodes.filter((n) => n.squad && judgeSquadDrop(drop.squadById.get(n.squad.id) ?? n.squad, carry.pid, assign.canAssignSquad).ok);
    const okIds = new Set(ok.map((n) => n.id));
    const plates = new Set(nodes.filter((n) => !okIds.has(n.id)).map((n) => n.id));
    return { ok, plates, tokens: new Map([...tokens.filter((t) => plates.has(t.squadPlateId)).map((t) => [t.key, DROP_PLATE_FADE]), ...self]) };
  }, [carry, drop.ask, drop.squadById, nodes, tokens, assign]);
  // 법인을 골랐을 때 다른 법인 사람 .4(정책 §5) — 3D 몸은 SVG 기둥이 아니라 이 값으로 옅어진다
  const tokenFades = new Map(dropMarks.tokens);
  if (entityCtx) tokens.forEach((t) => { if (entityCtx.dimOf(t.x.id)) tokenFades.set(t.key, (tokenFades.get(t.key) ?? 1) * 0.4); });
  const fades = [...[...dropMarks.plates].map((id) => `n\t${id}\t${DROP_PLATE_FADE}`), ...[...tokenFades].map(([key, o]) => `t\t${key}\t${o}`)].join('\n');

  // ── 끌기 — 끌어서 옮긴 것은 누른 것으로 치지 않는다 ──
  // 창이 펴지며 그림을 «제자리» 이동으로 올려 둔 채면 스크롤이 0 이어도 그림 위쪽이 판 밖이라 끌어내려도 안 나왔다(PW-3864 리뷰) —
  // 무대를 옮기기 전에 그 이동을 둘레 여백 · 스크롤로 바꿔 둔다(화면 자리는 그대로 · 휠 확대가 멎을 때와 같은 셈)
  const releaseHold = (x, y) => {
    if (!holdY.current || playing) return;
    recenter.current = false;
    pinch.current = { mx: x, my: y, timer: 0 };
    flushPinch();
  };
  const onDown = (e) => {
    const el = scrollRef.current;
    if (!el) return;
    if (drop.active() || shaping.active()) return; // 사람을 집은 채로는 각도가 안 바뀐다(§5-7-A)
    // 오른쪽 끌기 = 카메라 기울기(3D 일 때만) — 위아래로 끌어 내려다보는 각을 바꾼다. 화면 가운데가 가리키는 바닥 자리가 그대로 남는다
    if (e.button === 2 && solid && !playing && dim === '3d') {
      const svg = svgRef.current; if (!svg) return;
      e.preventDefault();
      flyRef.current++;
      // 돌던 중(정면으로 · 정면에서)이면 도착할 좌우 각으로 — 끌기는 위아래만 바꾼다. 멈추기 전에 읽는다
      const aim = turnAim(proj);
      const turning = aim.yaw !== proj.yaw || aim.up !== (proj.up || 0);
      const pitch = turning ? tilt.current.to : proj.pitch;
      stopTilt(); // 버튼으로 가던 기울기는 끌기가 이어받는다
      // 끌지 않고 누르기만 해도 중간 각에 멈춰 서지 않게 도착 각으로 맞춘다
      if (turning) setAngle({ ...aim, pitch });
      orbit.current = { x: e.clientX, y: e.clientY, ...aim, pitch, ...tiltAxis(el, svg, turning), raf: 0, next: null };
      return;
    }
    if (e.button !== 0) return;
    if (editOn && shaping.press(e)) return; // 다듬기 — 기둥 · 판을 누르고 끌면 그것을 집는다(PW-3920)
    if (drop.press(e)) return; // 사람을 누르고 끌면 무대가 아니라 사람이 움직인다
    flyRef.current++;
    releaseHold(e.clientX, e.clientY);
    drag.current = { x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: el.scrollTop, moved: false };
  };
  // 기울이는 축 — 화면 가운데가 가리키는 바닥 자리(pivot)를 가운데에 붙든다. 그런데 기울기 ↓ 는 그림을 길게 해, 가운데만 붙들면
  // 맨 아래까지 끌어 다 보이던 판 이름이 무대 아래로 나갔다(pivit-work PW-3639 · 267명 회사 27px). 맨 아래 이름까지 다 보이던 때만
  // below = 그림 아래 끝이 보이는 무대 아래 끝을 넘어도 되는 길이를 함께 붙든다(아래 effect). 그 밖(가운데를 보던 때)은 null
  // turning = 정면으로(또는 정면에서) 돌던 중 — 이름이 일어서며 그림 틀에 더 가까워져, 넘친 길이를 봐주지 않는다(1,260명 회사에서 45px 잘림)
  const tiltAxis = (el, svg, turning) => {
    const sr = svg.getBoundingClientRect(); const er = el.getBoundingClientRect();
    const cx = er.left + er.width / 2; const cy = er.top + er.height / 2; const s = sr.width / VB.w;
    const bottom = viewBottom(er);
    // 다른 쪽(조직도 ↔ 스쿼드) 이름도 투명하게 그려져 있다 — 지금 보이는 쪽 판의 이름만 잰다
    const shown = new Set(nodes.map((n) => n.id));
    const names = [...svg.querySelectorAll('[data-pillar-label]')].filter((g) => shown.has(g.dataset.pillarLabel)).map((g) => g.getBoundingClientRect().bottom);
    const below = names.length && Math.max(...names) <= bottom + 1 ? (turning ? 0 : Math.max(0, sr.bottom - bottom)) : null;
    return { cx, cy, s, below, pivot: proj.ground(VB.x + (cx - sr.left) / s, VB.y + (cy - sr.top) / s) };
  };
  // 기울기 버튼 — 오른쪽 끌기 20px 만큼(위 화살표 = 위로 끌기). 각도는 PILLAR_TILT_MS 동안 부드럽게 넘어간다.
  // 넘어가는 중에 또 누르면 가던 목표에 한 걸음을 더한다. 움직임을 줄이라고 한 사람에게는 곧바로 바꾼다
  const tilt = useRef(null);
  const stopTilt = () => { turnEnd.current = null; if (tilt.current) { cancelAnimationFrame(tilt.current.raf); tilt.current = null; } };
  // 좌우 각 · 이름 세움의 도착 값 — 정면으로(또는 정면에서) 돌던 중이면 그 도착 값, 아니면 지금 값
  const turnAim = (p) => {
    const t = tilt.current;
    return t && t.yawTo != null ? { yaw: t.yawTo, up: t.upTo } : { yaw: p.yaw, up: p.up || 0 };
  };
  useEffect(() => stopTilt, []);
  const tiltBy = (d) => {
    hideCard();
    recenter.current = false;
    const clamp = (v) => Math.min(PILLAR_PITCH_MAX, Math.max(PILLAR_PITCH_MIN, v));
    // 좌우 각 · 이름 세움은 그대로 — 정면으로 돌던 중이면 도착할 값까지 함께 간다(정면은 기울여도 풀리지 않는다 · 엣지 163)
    const yaw0 = proj.yaw; const up0 = proj.up || 0; const aim = turnAim(proj);
    const from = proj.pitch;
    const to = clamp((tilt.current ? tilt.current.to : from) + d);
    stopTilt();
    // 축 — 끌어 기울일 때와 같다. 이어 누르면 지금 보이는 자리에서 다시 잡는다
    const el = scrollRef.current; const svg = svgRef.current;
    const run = { to, yawTo: aim.yaw, upTo: aim.up, raf: 0, done: false, ...(el && svg ? tiltAxis(el, svg, aim.yaw !== yaw0 || aim.up !== up0) : null) };
    if (prefersReducedMotion()) {
      if (run.pivot) { run.done = true; tilt.current = run; } // 한 번에 바꿔도 보던 자리는 아래 effect 가 맞춘다
      setAngle({ yaw: aim.yaw, pitch: to, up: aim.up });
      return;
    }
    const t0 = performance.now();
    const step = (now) => {
      const k = Math.min(1, Math.max(0, (now - t0) / PILLAR_TILT_MS));
      const e = 1 - (1 - k) ** 3; // 빨리 떠나 천천히 멈춘다
      setAngle({ yaw: yaw0 + (aim.yaw - yaw0) * e, pitch: from + (to - from) * e, up: up0 + (aim.up - up0) * e });
      if (k < 1) run.raf = requestAnimationFrame(step); else run.done = true; // 마지막 그림까지 축을 맞춘 뒤 아래 effect 가 치운다
    };
    // 기울이는 도중 확대하면 도착 각으로 먼저 끝낸다 — 둘이 스크롤을 다퉈, 다 기운 뒤 확대한 것과 자리가 27px 달랐다(PW-3639)
    run.finish = () => { cancelAnimationFrame(run.raf); run.done = true; setAngle({ yaw: aim.yaw, pitch: to, up: aim.up }); };
    tilt.current = run;
    run.raf = requestAnimationFrame(step);
  };
  // 보는 방식 전환 · 정면 보기 — 카메라가 그 각(2D = 바로 위 · 3D = 기본 각 · 정면)으로 PILLAR_TURN_MS 동안 돌아간다. 축은 기울이기와 같다.
  // up = 판 밑 이름을 세운 정도(정면 1 · 그 밖 0) — 각과 같은 걸음으로 일어서고 눕는다
  const turnTo = (yaw, pitch, up = 0) => {
    hideCard();
    const from = projRef.current;
    const up0 = from.up || 0;
    stopTilt();
    const fitted = !moved.current;
    if (fitted) setZoomCentered(null);
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setAngle({ yaw, pitch, up }); return; }
    const el = scrollRef.current; const svg = svgRef.current;
    let axis = null;
    // «맞춤» 자리 그대로면(배율 · 자리를 건드리지 않음) 축을 붙들지 않고 새 각의 «맞춤» 자리로 간다 — 3D 의 가운데를 붙들면
    // 최저 배율에 걸린 큰 조직에서 [2D] 그림이 아래로 밀린 채 남아 위 줄 판과 LEAD 이름표가 무대 위로 잘렸다(pivit-work PW-4151)
    if (el && svg && !fitted) {
      const sr = svg.getBoundingClientRect(); const er = el.getBoundingClientRect();
      const cx = er.left + er.width / 2; const cy = er.top + er.height / 2; const s = sr.width / VB.w;
      axis = { cx, cy, pivot: from.ground(VB.x + (cx - sr.left) / s, VB.y + (cy - sr.top) / s) };
    }
    const t0 = performance.now();
    const run = { to: pitch, yawTo: yaw, upTo: up, raf: 0, done: false, ...axis };
    const step = (now) => {
      const u = Math.min(1, Math.max(0, (now - t0) / PILLAR_TURN_MS));
      const e = easeInOut(u);
      setAngle({ yaw: from.yaw + (yaw - from.yaw) * e, pitch: from.pitch + (pitch - from.pitch) * e, up: up0 + (up - up0) * e });
      if (u < 1) run.raf = requestAnimationFrame(step); else if (run.pivot) run.done = true; else stopTilt();
    };
    tilt.current = run;
    if (fitted) turnEnd.current = () => { stopTilt(); setAngle({ yaw, pitch, up }); }; // 도는 중에 휠 · 누르기가 오면 도착 각으로 끝낸다
    run.raf = requestAnimationFrame(step);
  };
  const turnRef = useRef(turnTo);
  useLayoutEffect(() => { turnRef.current = turnTo; });
  // 보는 방식이 바뀌면(처음 2D 로 뜰 때 · 재생이 끝난 뒤 포함) 카메라를 옮긴다 — 3D 그림이 떠 있고 재생 중이 아닐 때만
  const dimShown = useRef(null);
  useEffect(() => {
    if (!solid || playing || dimShown.current === dim) return;
    const prev = dimShown.current;
    dimShown.current = dim;
    // 정면은 2D 를 다녀오면 풀린다 — 3D 로 돌아오면 기본 각(엣지 162)
    setFront(false);
    if (dim === '2d') turnRef.current(PILLAR_TOP_YAW, PILLAR_TOP_PITCH);
    else if (prev === '2d') turnRef.current(0, PILLAR_PITCH0);
  }, [dim, solid, playing]);
  // 정면으로 · 정면에서 돌기 — 걸음은 turnTo 와 같고, 배율을 지금 값으로 묶고 화면 가운데가 가리키던 자리를 가운데에 붙든다.
  // «맞춤» 배율은 그림 범위를 따라 바뀌어 이름표까지 커졌고, 그림이 무대보다 작으면 스크롤이 없어 가운데가 밀렸다 — 모자란 만큼 여백을 붙인다
  const turnHeld = (yaw, pitch, up) => {
    const el = scrollRef.current; const svg = svgRef.current;
    const vb = svg?.viewBox?.baseVal; const a = svg?.getBoundingClientRect();
    if (!el || !vb || vb.width <= 0 || a.width <= 0) { flyRef.current++; recenter.current = false; turnTo(yaw, pitch, up); return; }
    hideCard();
    stopTilt();
    foldGive.current = {};
    const id = ++flyRef.current; // 찾기로 다가가던 카메라와 스크롤을 다투지 않는다
    recenter.current = false;
    const from = projRef.current; const up0 = from.up || 0;
    const z0 = a.width / vb.width;
    const w = el.clientWidth; const h = el.clientHeight; const b = el.getBoundingClientRect();
    const pivot = pillarPivotAt(nodes, from, vb.x + (b.left + el.clientLeft + w / 2 - a.left) / z0, vb.y + (b.top + el.clientTop + h / 2 - a.top) / z0);
    const draw = (e) => {
      const p = [from.yaw + (yaw - from.yaw) * e, from.pitch + (pitch - from.pitch) * e, up0 + (up - up0) * e];
      setAngle({ yaw: p[0], pitch: p[1], up: p[2] });
      if (id !== flyRef.current) return; // 도는 중에 끌거나 확대했으면 자리는 그 조작이 쥔다
      const next = pillarProjector(...p);
      const hold = pillarHoldScroll(pillarViewBox(tree, next.iso), next, pivot, z0, w, h, barsHRef.current, belowWindow(el), { w: el.offsetWidth, h: el.offsetHeight }, barSize(el));
      setZoom(z0); setSlack(hold.slack); setBarsClear(false);
      flyScroll.current = { id, z: z0, x: hold.x, y: hold.y, then: null };
    };
    if (prefersReducedMotion()) { draw(1); return; }
    const t0 = performance.now();
    const run = { to: pitch, yawTo: yaw, upTo: up, raf: 0, done: false };
    const step = (now) => {
      const u = Math.min(1, Math.max(0, (now - t0) / PILLAR_TURN_MS));
      draw(easeInOut(u));
      if (u < 1) run.raf = requestAnimationFrame(step); else stopTilt();
    };
    tilt.current = run;
    turnEnd.current = () => { stopTilt(); draw(1); };
    run.raf = requestAnimationFrame(step);
  };
  // 정면 단추 — 지금 기울기는 그대로 두고 좌우만 정면으로 · 다시 누르면 기본 각(30°)으로 — 정면에서 바꾼 기울기도 기본으로(TC-ORG-228 4)
  const toggleFront = () => {
    if (playing) return;
    const on = !front;
    const pitch = !on ? PILLAR_PITCH0 : tilt.current ? tilt.current.to : proj.pitch;
    setFront(on);
    turnHeld(on ? PILLAR_FRONT_YAW : 0, pitch, on ? 1 : 0);
  };

  const onMove = (e) => {
    const o = orbit.current;
    if (o) {
      hideCard();
      recenter.current = false;
      o.next = {
        // 좌우로는 돌리지 않는다 — 위아래 기울기만
        yaw: o.yaw,
        up: o.up,
        pitch: Math.min(PILLAR_PITCH_MAX, Math.max(PILLAR_PITCH_MIN, o.pitch + (e.clientY - o.y) * 0.005)),
      };
      // 한 프레임에 한 번만 다시 그린다
      if (!o.raf) o.raf = requestAnimationFrame(() => { o.raf = 0; if (orbit.current === o && o.next) setAngle(o.next); });
      return;
    }
    const d = drag.current; const el = scrollRef.current;
    if (!d || !el) return;
    const dx = Math.abs(e.clientX - d.x); const dy = Math.abs(e.clientY - d.y);
    if (board ? Math.hypot(dx, dy) > BOARD_PRESS_PX : dx + dy > 4) { d.moved = true; hideCard(); }
    if (!d.moved) return; // 누르다 조금 흔들린 것은 끌기가 아니다
    recenter.current = false;
    markMoved();
    el.scrollLeft = d.sl - (e.clientX - d.x);
    el.scrollTop = d.st - (e.clientY - d.y);
    settle(); // 머리 줄이 접히는 중이면 끈 거리를 «머리 줄이 민 것»으로 세어 되돌리지 않게
  };
  const onUp = () => { orbit.current = null; setTimeout(() => { drag.current = null; }, 0); };
  // 돌리는 동안 축(화면 가운데가 가리키던 바닥 자리)이 화면 가운데에 그대로 남게 스크롤을 맞춘다 — 각도가 바뀌면 그림 범위도 바뀐다
  useLayoutEffect(() => {
    const o = orbit.current || (tilt.current?.pivot ? tilt.current : null); const el = scrollRef.current; const svg = svgRef.current;
    if (!o || !el || !svg) return;
    const sr = svg.getBoundingClientRect();
    const s = sr.width / VB.w;
    const [px, py] = proj.iso(o.pivot[0], o.pivot[1], 0);
    el.scrollLeft += sr.left + (px - VB.x) * s - o.cx;
    el.scrollTop += sr.top + (py - VB.y) * s - o.cy;
    // 맨 아래 이름까지 다 보이던 그림은 아래 끝이 밀려 나간 만큼만 더 올린다. 기울이는 도중 확대했으면(배율이 1% 넘게 다름) 가리킨 자리를 놓치지 않게 그만둔다
    if (o.below != null && Math.abs(s / o.s - 1) > 0.01) o.below = null;
    if (o.below != null) el.scrollTop += Math.max(0, svg.getBoundingClientRect().bottom - viewBottom(el.getBoundingClientRect()) - o.below);
    settle();
    if (o === tilt.current && o.done) tilt.current = null;
  }, [proj, VB, settle]);

  // ── 마우스 올림 카드 — 매 움직임마다 화면 전체를 다시 그리지 않게 자리만 직접 옮긴다 ──
  function hideCard() { if (cardRef.current) cardRef.current.style.display = 'none'; }
  const moveCard = (e) => {
    const c = cardRef.current; if (!c) return;
    const w = 340;
    c.style.left = `${Math.min(e.clientX + 16, window.innerWidth - w - 12)}px`;
    c.style.top = `${Math.min(e.clientY + 14, window.innerHeight - c.offsetHeight - 12)}px`;
  };
  // 이름표도 그 기둥과 같다 — 이름표 글자를 누르면 뒤의 판이 아니라 그 사람(내 이름표면 내 캐파 창)을 연다
  const tokenAt = (target) => {
    const key = target?.closest?.('[data-pillar-key]')?.getAttribute('data-pillar-key')
      || target?.closest?.('[data-pillar-tag]')?.getAttribute('data-pillar-tag');
    return key ? tokens.find((t) => t.key === key) : null;
  };
  const onOver = (e) => {
    if (playing || drag.current?.moved || pinch.current || drop.active() || shaping.active()) return; // 집는 동안 그림이 마우스 밑을 지나가도 다시 그리지 않는다
    const tk = tokenAt(e.target);
    const pid = tk ? tk.x.id : null;
    if (pid !== hov) setHov(pid);
    if (tk && !(sel?.type === 'person' && sel.id === pid)) {
      if (cardRef.current) { cardRef.current.style.display = 'block'; moveCard(e); }
    } else hideCard();
    // 떠오르기 — 스쿼드판(또는 그 위 기둥·이름표)에 올리면 곧바로
    const nd = tk ? null : e.target.closest?.('[data-pillar-node]')?.getAttribute('data-pillar-node');
    armLift(view === 'squad' && solid ? (tk ? squadPlates.byId.get(tk.a?.squad?.id) : squadPlates.ids.has(nd) ? nd : null) || null : null);
  };
  const onLeave = () => { setHov(null); hideCard(); armLift(null); };
  const onClick = (e) => {
    if (drag.current?.moved || playing || drop.justDropped() || shaping.justDropped()) return;
    if (board) {
      const id = e.target.closest?.('[data-board-plate]')?.getAttribute('data-board-plate');
      if (id) board.onPick?.(id);
      return;
    }
    const tk = tokenAt(e.target);
    if (tk) {
      if (view === 'squad' && isMine(tk) && onOpenMine) { openMine(tk); return; }
      selectPerson(tk.x.id);
      return;
    }
    const nd = e.target.closest?.('[data-pillar-node]')?.getAttribute('data-pillar-node');
    if (nd) selectNode(nd); else setSel(null);
  };
  const onKeyDown = (e) => {
    if (!isEnterKey(e) && e.key !== ' ') return;
    if (!e.target.closest?.(board ? '[data-board-plate]' : '[data-pillar-key]')) return;
    e.preventDefault();
    onClick(e);
  };

  // ── 떠오르기 ── 스쿼드판에 마우스를 올리면 곧바로 판과 그 위 기둥·이름표가 화면에서 5px 쯤 뜬다(3D 그림에서만).
  // 뜨는 것은 그림뿐이다 — 기둥·이름표의 마우스 받는 자리는 제자리에 둔다. 함께 뜨면 가만히 둔 마우스 밑이 옆 사람 기둥이 되어 카드가 바뀐다(pivit-work PW-3864)
  const squadPlates = useMemo(() => {
    const byId = new Map(); const ids = new Set(); const squadOf = new Map();
    flattenNodes(model.sTree).forEach((n) => { if (n.squad) { byId.set(n.squad.id, n.id); ids.add(n.id); squadOf.set(n.id, n.squad.id); } });
    return { byId, ids, squadOf };
  }, [model.sTree]);
  const [lift, setLift] = useState(null); // { id: 판 id, dy: 뜨는 높이(SVG 단위) }
  const liftArm = useRef({ id: null, timer: 0 });
  const armLift = (id) => {
    const a = liftArm.current;
    if (a.id === id) return;
    a.id = id;
    window.clearTimeout(a.timer);
    setLift(null);
    if (!id) return;
    a.timer = window.setTimeout(() => {
      const svg = svgRef.current;
      const vbw = svg?.viewBox.baseVal.width || 0;
      const sc = vbw > 0 ? svg.getBoundingClientRect().width / vbw : 1;
      setLift({ id, dy: PILLAR_LIFT_PX / Math.max(1, sc) });
    }, PILLAR_LIFT_WAIT);
  };
  useEffect(() => () => window.clearTimeout(liftArm.current.timer), []);
  // 평면 그림에서는 띄우지 않는다 — 위에서 보면 뜬 높이가 보이지 않는다
  const liftOn = lift && view === 'squad' && solid && !playing && !flat ? lift : null;
  const liftKeys = useMemo(() => {
    const sq = liftOn ? squadPlates.squadOf.get(liftOn.id) : null;
    return new Set(sq ? tokens.filter((t) => t.a?.squad?.id === sq).map((t) => t.key) : []);
  }, [liftOn, squadPlates, tokens]);
  const liftProp = liftOn ? `${liftOn.id}\t${(liftOn.dy / proj.kz).toFixed(2)}\t${[...liftKeys].join(',')}` : '';

  // ── 그리기 순서 ──
  const shapeSide = playing ? side : view;
  const drawn = useMemo(() => [...tokens].sort((a, b) => {
    const pa = at(a, shapeSide); const pb = at(b, shapeSide);
    return proj.depth(pa.x, pa.y) - proj.depth(pb.x, pb.y) || pa.z - pb.z;
  }), [tokens, shapeSide, proj]);
  const tagList = useMemo(() => (view === 'squad' ? tokens : tokens.filter((t) => t.top)), [tokens, view]);
  const tagNameOf = useCallback((t) => nameOf(t.x), [nameOf]);
  // 평면 그림에서 이름표가 피할 자리 — 사람 윗면(캐파 숫자 · 리드는 고리 두른 원)과 판 이름(아래 달성률 막대까지)
  const nodeNameKey = nodes.map((n) => (n.kind === 'plate' ? nodeName(n) : '')).join('\n');
  const nodeNameAllKey = nodes.map((n) => nodeName(n)).join('\n');
  const tagObstacles = useMemo(() => {
    if (!flat) return [];
    const out = [];
    tokens.forEach((t) => {
      if (view !== 'squad' && !t.top) return;
      const q = at(t, view);
      const [x, y] = proj.iso(q.x, q.y, q.z);
      const r = (view === 'squad' ? t.lead : t.head) ? 20 : 13;
      out.push({ key: t.key, x, top: y - r, w: r * 2, h: r * 2 });
    });
    const sc = Math.hypot(proj.ux[0], proj.ux[1]);
    const names = nodeNameKey.split('\n');
    nodes.forEach((n, i) => {
      if (n.kind !== 'plate') return;
      const [lx, ly] = proj.iso(n.ax + 2, n.ay + n.d + 5, n.z);
      // 줄여 그린 이름의 폭으로 잰다(PW-3864) — 줄이기 전 폭이면 빈 자리 때문에 이름표가 괜히 밀린다
      const w = (fitPlateLabel(n, names[i], textW, labelRooms.get(n.id)).w + 2) * sc;
      out.push({ key: `plate:${n.id}`, x: lx + w / 2, top: ly, w, h: 34 * sc, soft: true });
    });
    return out;
  }, [flat, tokens, view, proj, nodes, nodeNameKey, labelRooms]);
  // 이름표가 피할 판 밑 이름 자리(PW-3864) — 그리는 이름(fitPlateLabel)과 같은 폭 · 크기로 잰다(3D · 평면 모두)
  const labelBoxes = useMemo(() => {
    const names = nodeNameAllKey.split('\n');
    return nodes.flatMap((n, i) => plateLabelBoxes(n, fitPlateLabel(n, names[i], textW, labelRooms.get(n.id)), proj));
  }, [nodes, nodeNameAllKey, proj, labelRooms]);
  // 찾기 · 칩 · 직군 거르기에 걸린 사람 — 일반 이름표보다 먼저 자리를 잡고 접히지 않는다(PW-3864 «검색 일치는 늘 보인다»)
  const firstKeys = (nq || chip || fam) ? tokens.filter((t) => passFilters(t.x)).map((t) => t.key).join('\n') : '';
  // 고름·찾기·거르기로 켜진 이름표(마우스 올림 제외) — 멀리서도 보이므로 숨은 기둥이 아니다(적대적 리뷰 1회차)
  const steadyMatch = matcherFor(selPid);
  const litKeys = steadyMatch ? tagList.filter(steadyMatch).map((t) => t.key).join('\n') : '';
  const tagPlaces = useMemo(() => {
    const first = new Set(firstKeys ? firstKeys.split('\n') : []);
    // 조직 쪽에서는 내 이름표가 일반 이름 모양이라 isMine 으로 넘기지 않는다 — 대신 먼저 자리를 잡고 접히지 않게(«나는 늘 보인다»)
    const me = (t) => !!currentUserId && t.x.id === currentUserId;
    const mineOf = (t) => view === 'squad' && isMine(t);
    // 이름표가 안 보이는 기둥(멀리서 숨긴 이름 · 조직 쪽 아래 조각)을 보이는 이름표가 통째로 덮지 않게 비켜선다(PW-3864) — 고르는 법은 tagAvoidPillars.
    // 켜짐은 고름·찾기·거르기만 본다 — 마우스 올림으로 켜진 것까지 따르면 올릴 때마다 이름표가 자리를 옮겨 마우스 밑에서 튄다
    const lit = new Set(litKeys ? litKeys.split('\n') : []);
    const { pillars, bare } = tagAvoidPillars(tokens, tagList, view, {
      far, keep: (t) => mineOf(t) || me(t) || lit.has(t.key), proj, kz: solid ? proj.kz : 1,
    });
    // 화면에서 6px 넘게 드러나면 마우스가 닿는다(확인 14 · 16 의 기준) — 1px 넉넉히 7px, 무대 단위로는 배율로 나눈다
    return placeTagBoxes(tagList, view, k, tagNameOf, mineOf, proj, tagObstacles, { labels: labelBoxes, isFirst: (t) => first.has(t.key) || me(t), pillars, bare, reach: 7 / z });
  }, [tagList, tokens, view, k, z, far, solid, litKeys, tagNameOf, isMine, proj, tagObstacles, labelBoxes, firstKeys, currentUserId]);
  const lifts = useMemo(() => new Map(tagPlaces.map((p) => [p.key, p.dy])), [tagPlaces]);
  // 자리가 없어 접은 일반 이름표 — 그 기둥에 마우스를 올리거나 고르면(is-lit) 보인다
  const folded = useMemo(() => new Set(tagPlaces.filter((p) => p.fold).map((p) => p.key)), [tagPlaces]);
  const tagsSorted = useMemo(() => [...tagList].sort((a, b) => (at(a, view).x + at(a, view).y) - (at(b, view).x + at(b, view).y)), [tagList, view]);

  // 잇는 선의 두께(무대 단위) — 화면 두께 2.2/√배율 px 을 PILLAR_LINK_PX_MIN~MAX 로 묶어 배율로 나눈다
  const linkW = Math.min(PILLAR_LINK_PX_MAX, Math.max(PILLAR_LINK_PX_MIN, 2.2 / Math.sqrt(z))) / z;
  const litPid = hov || (sel?.type === 'person' ? sel.id : null);
  const links = (() => {
    const pid = hov || (sel?.type === 'person' ? sel.id : null);
    if (!pid || view !== 'squad' || playing) return [];
    const tops = tokens.filter((t) => t.x.id === pid && t.a).map((t) => proj.iso(t.S.x, t.S.y, t.S.z + t.h));
    const out = [];
    for (let i = 1; i < tops.length; i++) {
      const [a, b] = tops[i - 1]; const [c, d] = tops[i]; const my = Math.min(b, d) - 46;
      // 굵기가 달라지는 선 — 획 하나로는 못 그려, 곡선을 따라 «가운데가 굵고 양 끝이 가는» 띠 모양을 만들고 점선은 가림막(mask)으로 낸다
      const mx = (a + c) / 2; const N = 28; const L = []; const R = [];
      for (let j = 0; j <= N; j++) {
        const t = j / N; const u = 1 - t;
        const x = u * u * a + 2 * u * t * mx + t * t * c; const y = u * u * b + 2 * u * t * my + t * t * d;
        const tx = 2 * u * (mx - a) + 2 * t * (c - mx); const ty = 2 * u * (my - b) + 2 * t * (d - my);
        const len = Math.hypot(tx, ty) || 1;
        const hw = (linkW * (PILLAR_LINK_END + (PILLAR_LINK_MID - PILLAR_LINK_END) * Math.sin(Math.PI * t))) / 2;
        L.push(`${(x - (ty / len) * hw).toFixed(2)} ${(y + (tx / len) * hw).toFixed(2)}`);
        R.push(`${(x + (ty / len) * hw).toFixed(2)} ${(y - (tx / len) * hw).toFixed(2)}`);
      }
      out.push({ d: `M${a} ${b}Q${mx} ${my} ${c} ${d}`, shape: `M${L.join('L')}L${R.reverse().join('L')}Z` });
    }
    return out;
  })();

  // ── 고정·요약 카드 ──
  const overList = model.persons.filter((x) => x.total > PILLAR_OVER);
  const hovPerson = hov ? personById.get(hov) : null;
  const personCard = (x, pinned) => <PersonCard x={x} L={L} avatar={renderAvatar ? renderAvatar(x.person, 32) : null} nameOf={nameOf} unitName={unitName} famName={famName} mineHint={!pinned && view === 'squad' && x.id === currentUserId && x.as.length > 0} />;
  let dock = null;
  if (sel?.type === 'person') {
    const x = personById.get(sel.id);
    if (x) {
      dock = (
        <>
          {personCard(x, true)}
          {onOpenProfile && !x.person.unknown && (
            <div className="sq-pillar-dock-foot">
              <Button variant="secondary" size="sm" onClick={() => onOpenProfile(x.person)} data-testid="squad-pillar-profile">{L('squad.pillar.openProfile')}</Button>
            </div>
          )}
        </>
      );
    }
  } else if (sel?.type === 'node') {
    const n = nodes.find((x) => x.id === sel.id);
    if (n) dock = <NodeCard n={n} L={L} nameOf={nameOf} famName={famName} today={today} onGo={selectNode} unitName={unitName} />;
  }

  const chipCount = (fn) => model.persons.filter(fn).length;
  const atSquad = view === 'squad';
  // 다듬기 고스트(끌리는 이름표) · 무대 아래 놓는 줄 — 끄는 동안만(PW-3920)
  let shapeName = ''; let shapeSub = '';
  if (shape) {
    const it = shape.item;
    if (it.kind === 'person') {
      const x = personById.get(it.id);
      shapeName = nameOf(x);
      shapeSub = [x?.person?.businessTitle, x?.person?.unitName].filter(Boolean).join(' · ');
    } else if (it.kind === 'agent') {
      shapeName = `◆ ${model.agentTokens.find((a) => a.agent.id === it.id)?.agent.name ?? ''}`;
    } else {
      const n = nodes.find((x) => plateIds.get(x.id) === it.id);
      shapeName = n ? nodeName(n) : '';
    }
  }
  // 고스트 둘째 줄 — 글자만 주거나 { icon: 'move'(→) | 'add'(+), text }
  const shapeModeRaw = shape ? edit.ghost?.(shape.item, { alt: shape.alt }) : null;
  const shapeMode = typeof shapeModeRaw === 'string' ? { text: shapeModeRaw } : shapeModeRaw || null;
  const shapeStrips = shape ? (edit.strips || []).filter((st) => edit.judge(shape.item, { kind: 'strip', id: st.id }, { alt: shape.alt, heldMs: Infinity })) : [];
  const hasMine = !!currentUserId && tokens.some((t) => isMine(t));

  return (
    <div className={`sq-pillar${far ? ' is-far' : ''}${solid ? ' is-3d' : ''}${intro ? ' is-intro' : ''}${dropOn ? ' can-drop' : ''}${editOn ? ' can-edit' : ''}${carry?.phase === 'drag' || shape ? ' is-carrying' : ''}${board ? ' is-board' : ''}`} data-testid="squad-pillar-stage" onMouseDownCapture={flushPinch} data-phase={playing ? 'play' : 'done'} data-side={view} data-zoom={z.toFixed(2)}>
      {!board && (
      <div className="sq-pillar-head">
        <div className="sq-pillar-head-lead">
        {headStart}
        <p className="pj-table-title sq-iso-summary" data-testid="squad-iso-summary">
          <span className={atSquad ? 'sq-iso-off' : undefined}>{L('squad.iso.summaryTeams', { teams: model.teamCount, people: model.headcount })}</span>
          <span className="sq-iso-off"> {side === 'squad' ? '→' : '←'} </span>
          <span className={atSquad ? undefined : 'sq-iso-off'}>{L('squad.iso.summarySquads', { count: model.squadInfo.length })}</span>
        </p>
        </div>
        {/* 재생 중에도 찾기 칸 자리를 숨긴 채 잡아 둔다 — [건너뛰기]만 두면 머리줄이 8px 낮아,
            끝나는 순간 아래 무대가 통째로 내려갔다(PW-2892 dev 힘펠 60px → 68px) */}
        <div className="sq-pillar-head-slot">
          {playing && <Button variant="secondary" size="sm" onClick={finish} data-testid="squad-iso-skip">{L('squad.iso.skip')}</Button>}
          <div className="sq-pillar-search" style={playing ? { visibility: 'hidden' } : undefined} aria-hidden={playing || undefined}>
            <SearchInput
              ref={qRef}
              value={q}
              placeholder={L('squad.pillar.searchPlaceholder')}
              aria-label={L('squad.pillar.searchLabel')}
              title={L('squad.pillar.searchTip')}
              data-testid="squad-pillar-search"
              onChange={(e) => { setQ(e.target.value); setSel(null); setResultsOpen(true); setResultOn(0); }}
              onFocus={() => setResultsOpen(true)}
              onBlur={() => setTimeout(() => setResultsOpen(false), 0)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown' && results.length) { e.preventDefault(); setResultOn((i) => (i + 1) % results.length); } else if (e.key === 'ArrowUp' && results.length) { e.preventDefault(); setResultOn((i) => (i - 1 + results.length) % results.length); } else if (isEnterKey(e) && results[resultOn]) { e.preventDefault(); pick(results[resultOn]); }
              }}
            />
            {!q && <kbd className="sq-pillar-kbd" aria-hidden>/</kbd>}
            {resultsOpen && nq && (
              <div className="sq-pillar-results" role="listbox" data-testid="squad-pillar-results">
                {results.length ? results.map((r, i) => (
                  <Button
                    type="button" key={`${r.type}-${r.id}`} role="option" aria-selected={i === resultOn}
                    className={i === resultOn ? 'is-on' : undefined}
                    onMouseDown={(e) => { e.preventDefault(); pick(r); }}
                  >
                    <b>{r.title}</b>{r.sub}
                  </Button>
                )) : <div className="sq-pillar-empty">{L('squad.pillar.noResult')}</div>}
              </div>
            )}
          </div>
        </div>
      </div>
      )}

      {chip === 'over' && (
        <div className="sq-overload sq-pillar-overload" data-testid="squad-pillar-overload" role="status">
          <span className="sq-overload-title"><WarningIcon size={14} /> {L('squad.overload.title')}</span>
          {overList.map((x) => (
            <Button key={x.id} type="button" className="sq-overload-person sq-pillar-ov-person" title={`${nameOf(x)} ${x.total}%`} onClick={() => selectPerson(x.id)}>
              <span>{nameOf(x)}</span>
            </Button>
          ))}
          <span className="sq-overload-body">{L('squad.overload.body')}</span>
        </div>
      )}

      {/* 무대 표지는 무대 위에 얹힌 칩 줄 · 왼쪽 카드 · 확대 단추까지 감싼다 — 그 위 휠도 «무대 안»이라 접힌 메뉴를 펴지 않는다(PW-4031 리뷰 1회차 2) */}
      <div className="sq-pillar-wrap" {...{ [ORG_GLANCE_STAGE_ATTR]: '' }}>
        {/* 살펴보기 칩 + 알림 — 캔버스 왼쪽 위에 얹는다 (Figma 17946:81144) */}
        {/* 왼쪽 카드가 뜨면 그 자리의 칩 줄은 물러난다(겹치지 않게) — 카드를 닫으면 돌아온다 */}
        {!board && (
        <div ref={chipsRef} className={`sq-pillar-tools${dock ? ' is-away' : ''}`} inert={dock ? true : undefined} data-testid="squad-pillar-chips" role="group" aria-label={L('squad.pillar.chipsLabel')}>
          {PILLAR_CHIPS.map(([key, fn]) => (
            <Button
              key={key} type="button" className="sq-pillar-chip" aria-pressed={chip === key} disabled={playing}
              data-testid={`squad-pillar-chip-${key}`}
              onClick={() => { setChip(chip === key ? null : key); setSel(null); }}
            >
              {L(`squad.pillar.chip.${key}`)} <b>{L('squad.iso.count', { count: chipCount(fn) })}</b>
            </Button>
          ))}
          {notice}
        </div>
        )}
        <div ref={zoomBarRef} className="org-toolbar org-toolbar-right sq-pillar-zoom" data-testid="squad-iso-tools">
          <div className="org-toolbar-group">
            {/* 보는 방식 — 3D(기둥) · 2D(위에서 내려다본 평면). 3D 캔버스가 떠야 카메라를 옮길 수 있다 */}
            {solid && dimToggle && (
              <SegmentedControl
                className="sq-pillar-dim"
                ariaLabel={L('squad.pillar.dim.label')}
                items={[
                  { value: '2d', label: L('squad.pillar.dim.2d'), title: L('squad.pillar.dim.2dTip'), disabled: playing, testId: 'squad-pillar-dim-2d' },
                  { value: '3d', label: L('squad.pillar.dim.3d'), title: L('squad.pillar.dim.3dTip'), disabled: playing, testId: 'squad-pillar-dim-3d' },
                ]}
                value={dim}
                onChange={changeDim}
              />
            )}
            {/* 기울기 — 마우스 오른쪽 끌기와 같은 일(위아래 기울기)을 한 번에 한 칸씩. 3D 그림일 때만(2D 는 바로 위에서 본다) */}
            {solid && dim === '3d' && (
              <>
                <Button type="button" className="org-tool-btn" disabled={playing || proj.pitch <= PILLAR_PITCH_MIN} onClick={() => tiltBy(-PILLAR_TILT_STEP)} title={L('squad.pillar.tiltUp')} aria-label={L('squad.pillar.tiltUp')} data-action="tilt-up"><ArrowUpGlyph size={20} /></Button>
                <Button type="button" className="org-tool-btn" disabled={playing || proj.pitch >= PILLAR_PITCH_MAX} onClick={() => tiltBy(PILLAR_TILT_STEP)} title={L('squad.pillar.tiltDown')} aria-label={L('squad.pillar.tiltDown')} data-action="tilt-down"><ArrowDownGlyph size={20} /></Button>
                {/* 정면 보기(pivit-work PW-3639 · 정책 §5-7) — 같은 줄 [맞춤]과 같은 글자 단추. 눌림 색은 같은 무대 «살펴보기» 칩의 눌림 값(org_squad.css) */}
                <Button type="button" className="org-tool-btn has-label sq-pillar-front" aria-pressed={front} disabled={playing} onClick={toggleFront} title={L('squad.pillar.frontTip')} data-action="front" data-testid="squad-pillar-front"><span>{L('squad.pillar.front')}</span></Button>
              </>
            )}
            <Button type="button" className="org-tool-btn" onClick={() => zoomAtView(1)} title={L('org.zoomIn')} aria-label={L('org.zoomIn')} data-action="zoom-in"><PlusGlyph size={20} /></Button>
            <Button type="button" className="org-tool-btn" onClick={() => zoomAtView(-1)} title={L('org.zoomOut')} aria-label={L('org.zoomOut')} data-action="zoom-out"><MinusGlyph size={20} /></Button>
            <Button type="button" className="org-tool-btn has-label" onClick={() => { stopTilt(); setFront(false); setAngle(dim === '2d' ? { yaw: PILLAR_TOP_YAW, pitch: PILLAR_TOP_PITCH } : null); setZoomCentered(null); }} title={L('squad.iso.zoomFitTip')} data-action="zoom-fit"><span>{L('squad.graph.zoomFit')}</span></Button>
          </div>
        </div>
        <div className="sq-pillar-dock" hidden={!dock} data-testid="squad-pillar-dock">
          <Button type="button" className="sq-pillar-dock-x" aria-label={L('squad.pillar.close')} onClick={() => setSel(null)}><CloseGlyph size={14} /></Button>
          {dock}
        </div>
        <SquadPillarScene3D
          svgRef={svgRef} model={sceneModel} side={view} shapeSide={shapeSide} plates={platesUp}
          playing={playing} flightRef={flight} projRef={projRef} dimKeys={dimKeys} flowKeys={flowKeys} tints={board ? board.tints : tints} lift={liftProp} fades={fades} grow={grow.key ? `${grow.key}\t${grow.n}` : ''} onReady={onSceneReady}
        />
        <div
          ref={scrollRef}
          className="sq-pillar-scroll"
          data-testid="squad-iso-scroll"
          {...{ [ORG_GLANCE_ZOOM_ATTR]: '' }}
          onScroll={noteBarScroll}
          onMouseDown={onDown}
          onMouseMove={onMove}
          onMouseUp={onUp}
          onMouseLeave={onUp}
          onContextMenu={(e) => { if (solid || drop.active()) e.preventDefault(); }}
        >
          {/* 휠 확대 · 축소가 둘레 여백(slack)을 붙였으면 상자를 판 위에 붙인다(세로 margin auto 를 끈다) — 그림을 되돌리는 셈은 여백이 있으면
              가운데를 치지 않는데, 창이 접혀 판이 커지면 상자가 다시 가운데로 가 그림이 높이 변화의 절반(32px)만큼 밀렸다(pivit-work PW-4031 로컬 확인 13) */}
          <div ref={pinchBox} className="sq-pillar-live" style={liveStyle}>
          <svg
            ref={svgRef}
            className="sq-pillar-svg"
            viewBox={`${VB.x.toFixed(0)} ${VB.y.toFixed(0)} ${VB.w.toFixed(0)} ${VB.h.toFixed(0)}`}
            width={Math.round(VB.w * z)}
            height={Math.round(VB.h * z)}
            /* 넘친 이름표도 보인다 — 정면에서 맨 윗줄 «나» 이름표 위 끝이 그림 틀에 2 ~ 9px 잘렸다(pivit-work PW-3639) */
            style={{ overflow: 'visible', ...(slack ? { margin: `${slack.t}px ${slack.r}px ${slack.b}px ${slack.l}px` } : null) }}
            data-slack={slack ? 'on' : undefined}
            onMouseOver={onOver}
            onMouseMove={(e) => { if (cardRef.current?.style.display === 'block') moveCard(e); }}
            onMouseLeave={onLeave}
            onClick={onClick}
            onKeyDown={onKeyDown}
          >
            <defs>
              {/* 여러 스쿼드에 선 사람의 기둥을 잇는 선 — 브랜드 그라데이션(양 끝이 짙고 가운데가 조금 밝다) */}
              <linearGradient id={linkGradId} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" style={{ stopColor: 'var(--utility-brand-700)' }} /><stop offset=".5" style={{ stopColor: 'var(--utility-brand-500)' }} /><stop offset="1" style={{ stopColor: 'var(--utility-brand-700)' }} />
              </linearGradient>
              <linearGradient id={pickGradId} x1="0" x2="1" y1="0" y2="0">
                <stop offset="0" style={{ stopColor: 'var(--utility-brand-300)' }} /><stop offset="1" style={{ stopColor: 'var(--utility-brand-50)' }} />
              </linearGradient>
              <pattern id={hatchId} patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(45)"><rect width="4" height="4" style={{ fill: 'var(--bg-quaternary)' }} /><rect width="2" height="4" style={{ fill: C.errLine }} /></pattern>
              {[...PILLAR_FAMILIES, 'none'].map((f) => {
                const c = PILLAR_FAMILY_COLOR[f];
                return (
                  <linearGradient key={f} id={`${gradId}-${f}`} x1="0" x2="1" y1="0" y2="0">
                    <stop offset="0" style={{ stopColor: mixWhite(c, 58) }} /><stop offset=".55" style={{ stopColor: mixWhite(c, 74) }} /><stop offset="1" style={{ stopColor: mixWhite(c, 96) }} />
                  </linearGradient>
                );
              })}
            </defs>
            {board?.render({ proj, solid, k, z, uid, vb: VB })}
            {!board && ['org', 'squad'].map((s) => (
              <g key={s} className="sq-pillar-plates" data-side={s} style={{ opacity: platesUp === s ? 1 : 0, pointerEvents: platesUp === s && !playing ? 'auto' : 'none' }}>
                {flattenNodes(s === 'squad' ? model.sTree : model.oTree).map((n) => (
                  <g key={n.id} data-pillar-node={n.id} className="sq-pillar-node" style={s === 'squad' && dropMarks.plates.has(n.id) ? { opacity: DROP_PLATE_FADE } : undefined}>
                    <title>{n.squad
                      ? `${n.squad.name} · ${n.info?.project ? `${n.info.project.name} ${n.info.project.progress ?? 0}%` : L('squad.pillar.noProject')}`
                      : nodeName(n)}</title>
                    <Plate n={n} ghost={solid} proj={proj} />
                  </g>
                ))}
                {s === 'squad' && entityCtx && flattenNodes(model.sTree).map((n) => {
                  const note = entityNote(n);
                  return note && (
                    <g key={`note-${n.id}`} data-pillar-node={n.id} className="sq-pillar-node">
                      <PlateLabel n={n} name={nodeName(n)} ghost={solid} proj={proj} part="note" room={labelRooms.get(n.id)} note={note.text} noteTitle={note.detail} />
                    </g>
                  );
                })}
              </g>
            ))}
            {/* 놓을 수 있는 판 테두리 — 앞에 선 기둥이 가린다 */}
            {dropMarks.ok.length > 0 && (
              <g pointerEvents="none" mask={solid ? `url(#${barMaskId})` : undefined} data-testid="squad-drop-plates">
                {dropMarks.ok.map((n) => <path key={n.id} data-drop-plate={n.squad.id} className={`sq-drop-plate${drop.overId === n.id ? ' is-over' : ''}`} d={roundPath(n.ax, n.ay, n.w, n.d, 8, n.top, proj.iso)} />)}
              </g>
            )}
            {/* 다듬기(PW-3920) — 놓을 수 있는 판 윗면 초록 · 커서 아래 판(못 놓으면 빨간 테두리) · 판 머리 · 아래 가장자리 띠 */}
            {editMarks && (
              <g data-testid="stage-edit-marks">
                <g pointerEvents="none" mask={solid ? `url(#${barMaskId})` : undefined}>
                  {nodes.filter((n) => editMarks.ok.some((o) => o.n === n) || (overPlateId && plateIds.get(n.id) === overPlateId)).map((n) => {
                    const hovered = !!overPlateId && plateIds.get(n.id) === overPlateId;
                    const v = hovered ? editOver.verdict : null;
                    const cls = !v ? ' is-fill' : !v.ok ? ' is-bad' : v.merge ? ' is-fill is-merge' : ' is-fill is-over';
                    return <path key={n.id} data-edit-plate={plateIds.get(n.id)} data-edit-state={!v ? 'ok' : !v.ok ? 'bad' : v.merge ? 'merge' : 'over'} className={`sq-drop-plate${cls}`} d={roundPath(n.ax, n.ay, n.w, n.d, 8, n.top, proj.iso)} />;
                  })}
                </g>
                {editMarks.zones.map(({ n, id, part }) => {
                  const key = `${part}:${id}`;
                  const v = overZone === key ? editOver.verdict : null;
                  const y = part === 'head' ? n.ay + 3 : n.ay + n.d - 3 - EDIT_ZONE_D;
                  return <path key={`${n.id}|${part}`} data-drop-zone={key} className={`sq-drop-zone${v ? (v.ok ? ' is-over' : ' is-bad') : ''}`} d={roundPath(n.ax + 6, y, n.w - 12, EDIT_ZONE_D, 5, n.top, proj.iso)} />;
                })}
              </g>
            )}
            {/* 에이전트 낮은 기둥(PW-3920) — 조직도 쪽에서만 · 사람 기둥 뒤 */}
            {view === 'org' && model.agentTokens.length > 0 && (
              <g data-testid="squad-pillar-agents" mask={solid ? `url(#${barMaskId})` : undefined} style={{ opacity: playing ? 0 : 1 }}>
                {model.agentTokens.map((ag) => (
                  <g key={ag.key} data-pillar-agent={ag.key} className="sq-pillar-agent" role="img" aria-label={ag.agent.warn ? `${ag.agent.name} · ${ag.agent.warn}` : ag.agent.name}
                    transform={translate(ag.O.x, ag.O.y, ag.O.z, proj.iso)} style={{ opacity: editSelf === ag.agent.id && shape?.item.kind === 'agent' ? DROP_SELF_FADE : 1 }}>
                    <AgentPillar ag={ag} proj={proj} />
                    <text className="sq-pillar-agent-name" x={0} y={(-ag.h * proj.kz - 6).toFixed(1)} textAnchor="middle">
                      {`◆ ${ag.agent.name}`}
                      {ag.agent.warn && <tspan className="sq-pillar-agent-warn">{` · ${ag.agent.warn}`}</tspan>}
                    </text>
                  </g>
                ))}
              </g>
            )}
            <g data-testid="squad-pillar-tokens">
              {drawn.map((t) => {
                const p = at(t, view);
                const on = matcher ? matcher(t) : true;
                const mine = view === 'squad' && isMine(t);
                return (
                  <g
                    key={t.key}
                    data-pillar-key={t.key}
                    data-person={t.x.id}
                    data-mine={mine ? 'true' : undefined}
                    className={`sq-pillar-token${mine ? ' is-mine' : ''}`}
                    transform={playing ? playStartOf(t.key, p) : translate(p.x, p.y, p.z, proj.iso)}
                    style={{ opacity: playing ? 1 : (dropMarks.tokens.get(t.key) ?? (editSelf === t.x.id && shape?.item.kind === 'person' ? DROP_SELF_FADE : null) ?? (matcher ? (on ? 1 : 0.13) : (t.a ? 1 : 0.6))) * (entityCtx?.dimOf(t.x.id) || dimOf?.(t.x.id) ? 0.4 : 1) }}
                    role="button"
                    tabIndex={playing ? -1 : 0}
                    aria-label={mine ? L('squad.pillar.mineAria', { name: nameOf(t.x), squad: t.a.squad.name }) : nameOf(t.x)}
                  >
                    <g className={grow.key === t.key ? 'sq-pillar-lift is-growing' : undefined}>
                      {flat
                        ? <PillarFlat tk={t} side={shapeSide} />
                        : <Pillar tk={t} side={shapeSide} gradId={gradId} hatchId={hatchId} unsetOn ghost={solid} proj={proj} liftY={liftKeys.has(t.key) ? liftOn.dy : 0} />}
                    </g>
                  </g>
                );
              })}
            </g>
            <g pointerEvents="none" className="sq-pillar-links">
              {/* 화면에서 본 두께 — 다가갈수록 가늘고(기둥을 가리지 않게) 물러날수록 굵다(멀리서도 보이게). 마디도 두께를 따라간다 */}
              {links.map((l, i) => (
                <g key={l.d}>
                  {/* 가림막 — 흐르는 점선(넉넉한 굵기). 보이는 굵기는 아래 띠 모양이 정한다: 가운데가 굵고 양 끝으로 갈수록 가늘다 */}
                  <mask id={`${linkGradId}-m${i}`} maskUnits="userSpaceOnUse" x={VB.x} y={VB.y} width={VB.w} height={VB.h}>
                    <path className="sq-pillar-link-dash" d={l.d} fill="none" stroke="white" strokeWidth={linkW * PILLAR_LINK_MID + 2} strokeDasharray={`${(linkW * 2.6).toFixed(2)} ${(linkW * 1.9).toFixed(2)}`} style={{ '--link-period': (linkW * 4.5).toFixed(2) }} />
                  </mask>
                  <path d={l.shape} fill={`url(#${linkGradId})`} mask={`url(#${linkGradId}-m${i})`} />
                </g>
              ))}
            </g>
            {!board && ['org', 'squad'].map((s) => (
              <g key={s} className="sq-pillar-labels" style={{ opacity: platesUp === s ? 1 : 0 }}>
                {flattenNodes(s === 'squad' ? model.sTree : model.oTree).map((n) => <PlateLabel key={n.id} n={n} name={nodeName(n)} ghost={solid} proj={proj} part={solid ? 'text' : 'all'} room={labelRooms.get(n.id)} fade={s === 'squad' && dropMarks.plates.has(n.id) ? DROP_PLATE_FADE : undefined} note={s === 'squad' ? entityNote(n)?.text : n.team?.unitId ? plateNoteOf?.(n.team.unitId) || undefined : undefined} seats={s === 'org' && n.team?.unitId ? plateSeatsOf?.(n.team.unitId) : undefined} />)}
              </g>
            ))}
            {/* 3D 무대의 달성률 막대 — 바닥에 누운 것이라 앞 판에 선 기둥이 가린다(막대가 기둥을 덮지 않는다) */}
            {solid && !board && (
              <>
                <mask id={barMaskId} maskUnits="userSpaceOnUse" x={VB.x} y={VB.y} width={VB.w} height={VB.h}>
                  <rect x={VB.x} y={VB.y} width={VB.w} height={VB.h} fill="white" />
                  {!playing && (
                    <g fill="black" stroke="black" strokeWidth={1.5} strokeLinejoin="round">
                      {drawn.map((t) => {
                        const p = at(t, view);
                        return <g key={t.key} transform={translate(p.x, p.y, p.z, proj.iso)}><PillarShade tk={t} side={shapeSide} proj={proj} /></g>;
                      })}
                    </g>
                  )}
                </mask>
                <g className="sq-pillar-labels" mask={`url(#${barMaskId})`} style={{ opacity: platesUp === 'squad' ? 1 : 0 }}>
                  {flattenNodes(model.sTree).map((n) => <PlateLabel key={n.id} n={n} name={nodeName(n)} ghost proj={proj} part="bar" fade={dropMarks.plates.has(n.id) ? DROP_PLATE_FADE : undefined} />)}
                </g>
              </>
            )}
            <g pointerEvents="none" style={{ opacity: playing ? 0 : 1 }} data-testid="squad-pillar-tags">
              {!playing && tagsSorted.map((t) => {
                const [sx, sy] = pillarTagAnchor(t, view, proj);
                const lead = view === 'squad' ? t.lead : t.head;
                const mine = view === 'squad' && isMine(t);
                const on = matcher ? matcher(t) : false;
                const tagK = on && litPid ? litK : k;
                // 마우스를 올려 커진 이름표 — 숨어 있던 것은 마우스를 받지 않고, 보이던 것(찾기 · 칩 · 거르기로 켜진 것 포함)은 커지기 전 자리만 받는다.
                // 지나온 옆 기둥의 이름표가 켜지며 가려던 기둥을 덮어 옆 사람 카드가 남았다(pivit-work PW-3864 12-23). 고른 사람은 올리기 전부터 커져 있다
                const grown = on && !!hov && t.x.id !== selPid;
                const isName = !lead && !mine;
                const wasHidden = grown && !steadyMatch?.(t) && (folded.has(t.key) || (far && isName && !(currentUserId && t.x.id === currentUserId)));
                const ownHit = solid || grown;
                return (
                  <g key={t.key} transform={`translate(${sx.toFixed(1)} ${sy.toFixed(1)})`}>
                    <g
                      className={`sq-pillar-tag${lead || mine ? '' : ' is-name'}${on ? ' is-lit' : ''}${folded.has(t.key) ? ' is-folded' : ''}${!mine && currentUserId && t.x.id === currentUserId ? ' is-me' : ''}`}
                      data-pillar-tag={t.key}
                      transform={`translate(0 ${(-(lifts.get(t.key) || 0)).toFixed(1)}) scale(${tagK.toFixed(3)})`}
                      style={{ opacity: (dropMarks.tokens.get(t.key) ?? (matcher ? (on ? 1 : 0.1) : 1)) * (entityCtx?.dimOf(t.x.id) || dimOf?.(t.x.id) ? 0.4 : 1), pointerEvents: wasHidden ? 'none' : 'auto' }}
                    >
                      {ownHit && !wasHidden && <TagHit tk={t} side={view} name={nameOf(t.x)} mine={mine} picked={sel?.type === 'person' && sel.id === t.x.id} flat={flat} rest={k / tagK} shrink={grown} />}
                      <g className="sq-pillar-lift" pointerEvents={ownHit ? 'none' : undefined} style={liftKeys.has(t.key) ? { transform: `translateY(${(-liftOn.dy / tagK).toFixed(1)}px)` } : undefined}>
                        <Tag tk={t} side={view} name={nameOf(t.x)} mine={mine} L={L} picked={sel?.type === 'person' && sel.id === t.x.id} pickFill={`url(#${pickGradId})`} flat={flat} />
                      </g>
                    </g>
                  </g>
                );
              })}
            </g>
          </svg>
          </div>
        </div>
        {shapeStrips.length > 0 && (
          <div className="sq-drop-strips" data-testid="stage-edit-strips">
            {shapeStrips.map((st) => (
              <div key={st.id} data-drop-strip={st.id} data-testid={`stage-edit-strip-${st.id}`}
                className={`sq-drop-strip${st.tone === 'error' ? ' is-error' : ''}${editOver?.target.kind === 'strip' && editOver.target.id === st.id ? ' is-over' : ''}`}>
                {st.text}
              </div>
            ))}
          </div>
        )}
      </div>

      {!board && (
      <div className="sq-pillar-legend" data-testid="squad-iso-legend">
        {flat ? (
          <>
            <span className="sq-pillar-legend-item"><FlatMini c={PILLAR_FAMILY_COLOR.dev} text="60%" /><b>{L(atSquad ? 'squad.pillar.legendNumber' : 'squad.pillar.legendNumberOrg')}</b></span>
            <span className="sq-pillar-legend-item"><FlatMini c={PILLAR_FAMILY_COLOR.dev} cyl />{L(atSquad ? 'squad.pillar.legendLeadFlat' : 'squad.pillar.legendHeadFlat')}</span>
            {atSquad && <span className="sq-pillar-legend-item"><FlatMini c={PILLAR_FAMILY_COLOR.dev} text="30%" dots={2} />{L('squad.pillar.legendDotsFlat')}</span>}
            <span className="sq-pillar-legend-item"><FlatMini c={PILLAR_FAMILY_COLOR.dev} />{L('squad.pillar.legendUnsetFlat')}</span>
            <span className="sq-pillar-legend-item"><FlatMini c={PILLAR_FAMILY_COLOR.dev} text="120%" warn />{L('squad.pillar.legendOverFlat')}</span>
          </>
        ) : (
          <>
            <span className="sq-pillar-legend-item"><b>{L('squad.pillar.legendHeight')}</b></span>
            {[25, 50, 100].map((v) => (
              <span key={v} className="sq-pillar-legend-item"><Mini h={v * PILLAR.heightPerPct * 0.5} c={PILLAR_FAMILY_COLOR.dev} />{`${v}%`}</span>
            ))}
            <span className="sq-pillar-legend-item"><Mini h={12} c={PILLAR_FAMILY_COLOR.dev} cyl />{L(atSquad ? 'squad.pillar.legendLead' : 'squad.pillar.legendHead')}</span>
            {atSquad
              ? <span className="sq-pillar-legend-item"><Mini h={12} c={PILLAR_FAMILY_COLOR.dev} dots />{L('squad.pillar.legendDots')}</span>
              : <span className="sq-pillar-legend-item"><Mini h={16} c={PILLAR_FAMILY_COLOR.dev} />{L('squad.pillar.legendStack')}</span>}
            <span className="sq-pillar-legend-item"><Mini h={10} c={PILLAR_FAMILY_COLOR.dev} dash />{L('squad.pillar.legendUnset')}</span>
            <span className="sq-pillar-legend-item"><Mini h={10} c={PILLAR_FAMILY_COLOR.dev} warn />{L('squad.pillar.legendOver')}</span>
          </>
        )}
        <span className="sq-pillar-legend-item" data-testid="squad-pillar-families">
          {PILLAR_FAMILIES.map((f) => (
            <Button key={f} type="button" className="sq-pillar-fam" aria-pressed={fam === f} disabled={playing}
              onClick={() => { setFam(fam === f ? null : f); setSel(null); }} data-testid={`squad-pillar-fam-${f}`}>
              <i className="sq-pillar-sw" style={{ background: mixWhite(PILLAR_FAMILY_COLOR[f], 72) }} />{famName(f)}
            </Button>
          ))}
        </span>
        <span className="sq-pillar-legend-item"><b>{L(atSquad ? (flat ? 'squad.pillar.legendBandFlat' : 'squad.pillar.legendBand') : 'squad.pillar.legendDiv')}</b></span>
        {atSquad && model.layers > 0 && <span className="sq-pillar-legend-item">{L('squad.pillar.legendLayers', { layers: groupLevelNames.slice(0, model.layers).join('·') })}</span>}
        {atSquad && hasMine && <span className="sq-pillar-legend-item">{L('squad.pillar.legendMine')}</span>}
        {atSquad && assign && <span className="sq-pillar-legend-item" data-testid="squad-drop-hint">{L('squad.drop.hint')}</span>}
      </div>
      )}
      <div className="sq-pillar-hovercard" ref={cardRef} aria-hidden data-testid="squad-pillar-hovercard">
        {hovPerson && personCard(hovPerson, false)}
      </div>
      {dropOn && (
        <SquadDropLayer
          drop={drop} squads={squads} personById={personById} nameOf={nameOf} assign={assign} onGrow={onGrow}
          unitOf={(x) => x?.person?.unitName || unitName({ kind: x?.person?.unitKind })}
        />
      )}
      {shape && (
        <div ref={shaping.labelRef} className="sq-drop-person" data-testid="stage-edit-ghost" aria-hidden>
          <b>{shapeName}</b>
          {shapeSub && <span>{shapeSub}</span>}
          {shapeMode && (
            <span className="sq-drop-mode" data-testid="stage-edit-mode" data-icon={shapeMode.icon}>
              {shapeMode.icon === 'add' ? <PlusGlyph size={14} /> : shapeMode.icon === 'move' ? <ArrowRightGlyph size={14} /> : null}
              {shapeMode.text}
            </span>
          )}
          {editOver && (
            <span className={`sq-drop-say ${editOver.verdict.ok ? 'is-ok' : 'is-bad'}`} data-testid="stage-edit-say">{editOver.verdict.text}</span>
          )}
        </div>
      )}
    </div>
  );
}

/** 사람 정보 — 마우스 올림 카드와 고정 카드가 같이 쓴다. 생김새는 배정 창과 같다(Figma 17765:39341 people_modal) */
function PersonCard({ x, L, avatar = null, nameOf, unitName, famName, mineHint }) {
  const p = x.person;
  // 이름 뒤 법인 딱지(pivit-work PW-3939 · 정책 §4) — 법인이 하나인 회사 · 본사 사람은 없음
  const entityCtx = useOrgEntity();
  // 캐파 게이지와 같은 규칙 — 트랙 125 고정 · 100 넘은 몫은 빨간 빗금 (pivit-work PW-3067 · §5-3.2-A)
  const segs = gaugeSegs(x.as.filter((a) => !a.unset).map((a) => ({ a, v: a.capa })), 100).filter((s) => s.w > 0);
  const over = x.total > PILLAR_OVER;
  return (
    <div data-testid="squad-pillar-person">
      <div className="sq-pillar-person-head">
        {avatar}
        {p.stars?.map((kind) => (kind === 'full' ? <LeadStarIcon key={kind} /> : <LeadStarOutlineIcon key={kind} />))}
        <div className="sq-pillar-person-name">{nameOf(x)}</div>
        {entityCtx && <EntityBadge entity={entityCtx.badgeOf(x.id)} />}
      </div>
      <div className="sq-pillar-person-sub">{[p.businessTitle, p.unitName || unitName({ kind: p.unitKind }), famName(famOf(p))].filter(Boolean).join(' · ')}</div>
      {x.as.length > 0 ? (
        <>
          <p className="sq-pillar-axis"><UserIcon size={20} /> {L('squad.pop.capacityAxis')}</p>
          <div className="sq-pillar-person-body">
            <div className={`sq-pillar-capline${over ? ' is-over' : ''}`} data-testid="squad-pillar-capline">
              <span className="sq-pillar-caplabel">{L('squad.pop.capacityPreview')}</span>
              {over && <WarningIcon size={14} />}
              <b>{x.total}</b><span className="sq-pillar-capmax">/ 100</span>
              <span className="sq-pillar-capstate">{L(over ? 'squad.mycap.over' : 'squad.mycap.slack', { diff: Math.abs(x.total - 100) })}</span>
            </div>
            <div className="sq-pillar-gwrap">
              <div className="sq-pillar-gauge">
                {segs.map(({ a, w, fill, over: ov }, i) => (
                  <i key={a.squadId} className="sq-pillar-gseg" style={{ width: gaugeSegWidth(w, i < segs.length - 1) }}>
                    <i style={{ width: `${(fill / w) * 100}%`, background: a.squad.color }} />
                    {ov > 0 && <i style={{ width: `${(ov / w) * 100}%`, background: OVER_HATCH }} />}
                  </i>
                ))}
              </div>
              {over && (
                <Tooltip content={L('squad.gauge.capacity100')}>
                  <i className="sq-pillar-gmark" style={{ left: `${(100 / GAUGE_SCALE) * 100}%` }} />
                </Tooltip>
              )}
            </div>
            {x.as.map((a) => (
              <div key={a.squadId} className="sq-pillar-row">
                <span><i className="sq-pillar-dot" style={{ background: a.squad.color }} />{a.squad.name}{a.lead && <> <LeadTag /></>}</span>
                <span>{a.unset ? L('squad.pillar.rowUnset', { share: a.share }) : L('squad.pillar.row', { capa: a.capa, share: a.share })}</span>
              </div>
            ))}
            {mineHint && <div className="sq-pillar-note">{L('squad.pillar.mineHint')}</div>}
          </div>
        </>
      ) : <div className="sq-pillar-note">{L('squad.pillar.noActiveSquad')}</div>}
    </div>
  );
}

/** 판·받침 요약 — 디자이너 스쿼드 카드 값(제목 20 · 색 상자 20 · 여백 24 · 모서리 16 · 막대 12) */
function NodeCard({ n, L, nameOf, famName, today, onGo, unitName }) {
  // 법인(pivit-work PW-3939 · 정책 §4 · §5) — 판 이름표는 바닥에 누운 SVG 글자라 «법인 N곳»은 이 카드 제목 줄에 단다
  const entityCtx = useOrgEntity();
  const famBar = (list) => {
    const tot = list.length || 1;
    const fams = [...PILLAR_FAMILIES, 'none'].map((f) => [f, list.filter((x) => famOf(x.person) === f).length]).filter((v) => v[1] > 0);
    return (
      <>
        <h4>{L('squad.iso.legendTitle')}</h4>
        <div className="sq-pillar-bar">{fams.map(([f, c]) => <i key={f} style={{ width: `${(c / tot) * 100}%`, background: mixWhite(PILLAR_FAMILY_COLOR[f], 72) }} />)}</div>
        <div className="sq-pillar-famline">{fams.map(([f, c]) => `${famName(f)} ${c}`).join(' · ')}</div>
      </>
    );
  };
  const periodText = (sq) => {
    const pd = squadPeriod(sq, today);
    return pd.kind === 'open' ? L('squad.pillar.periodOpen') : pd.kind === 'overdue' ? L('squad.pillar.periodOverdue', { days: pd.days }) : L('squad.pillar.periodLeft', { days: pd.days });
  };
  const leadOf = (pl) => pl.people.find((x) => x.id === pl.info?.leadId);
  const squadRow = (pl) => {
    const pj = pl.info.project; const lead = leadOf(pl);
    return (
      <Button type="button" key={pl.id} className="sq-pillar-go" onClick={() => onGo(pl.id)}>
        <span className="sq-pillar-row"><span><i className="sq-pillar-dot" style={{ background: pl.squad.color }} /><b>{pl.squad.name}</b></span><span>{L('squad.iso.count', { count: pl.people.length })}</span></span>
        <span className="sq-pillar-line2">{lead && <><LeadTag />{nameOf(lead)} · </>}{pj ? `${pj.name} ${pj.progress ?? 0}%` : L('squad.pillar.noProject')}</span>
        <span className="sq-pillar-bar is-thin"><i style={{ width: `${pj ? pj.progress ?? 0 : 0}%`, background: pl.squad.color }} /></span>
      </Button>
    );
  };
  if (n.squad) {
    const sq = n.squad; const lead = leadOf(n);
    const over = n.people.filter((x) => x.total > PILLAR_OVER).length;
    const unset = n.people.filter((x) => x.as.find((a) => a.squadId === sq.id)?.unset).length;
    const projects = sq.projects || [];
    const memberIds = n.people.map((x) => x.id);
    const pickedN = entityCtx?.picked ? entityCtx.pickedCount(memberIds) : null;
    return (
      <div data-testid="squad-pillar-node-card">
        <div className="sq-pillar-title"><i className="sq-pillar-colorbox" style={{ background: sq.color }} />{sq.name}{entityCtx && <EntityCountBadge mix={entityCtx.mixOf(memberIds)} L={L} className="oe-count-end" />}</div>
        <div className="sq-pillar-meta">{lead && <><LeadTag /><span>{nameOf(lead)}</span></>}<span>{pickedN == null ? L('squad.iso.count', { count: n.people.length }) : L('entity.pickedOfTotal', { entity: entityCtx.picked.shortName || entityCtx.picked.name, picked: pickedN, total: n.people.length })}</span><span>{periodText(sq)}</span></div>
        <h4>{L('squad.pillar.projects')}</h4>
        {projects.length ? projects.map((pj) => (
          <div key={pj.id} className="sq-pillar-pj">
            <div className="sq-pillar-row"><span>{pj.isPrimary ? '主 ' : ''}{pj.name}</span><span>{`${pj.progress ?? 0}%`}</span></div>
            <div className="sq-pillar-bar"><i style={{ width: `${pj.progress ?? 0}%`, background: pj.isPrimary ? sq.color : mixWhite(sq.color, 52) }} /></div>
          </div>
        )) : <div>{L('squad.pillar.noProjects')}</div>}
        {famBar(n.people)}
        {(over || unset) ? (
          <>
            <h4>{L('squad.pillar.notes')}</h4>
            <div className="sq-pillar-notes">
              {over > 0 && <div>{L('squad.pillar.noteOver', { count: over })}</div>}
              {unset > 0 && <div>{L('squad.pillar.noteUnset', { count: unset })}</div>}
            </div>
          </>
        ) : null}
      </div>
    );
  }
  if (n.layer) {
    const plates = flattenNodes(n).filter((x) => x.squad);
    const people = [...new Map(plates.flatMap((pl) => pl.people).map((x) => [x.id, x])).values()];
    const over = people.filter((x) => x.total > PILLAR_OVER).length;
    const unset = people.filter((x) => x.as.some((a) => a.unset)).length;
    const multi = people.filter((x) => x.as.length > 1).length;
    const overdue = plates.filter((pl) => squadPeriod(pl.squad, today).kind === 'overdue').length;
    const noProject = plates.filter((pl) => !pl.info.project).length;
    const noHead = n.kind === 'group' ? n.children.filter((t) => !t.headName).length : 0;
    const notes = [
      over && L('squad.pillar.noteOver', { count: over }),
      unset && L('squad.pillar.noteUnset', { count: unset }),
      multi && L('squad.pillar.noteMulti', { count: multi }),
      overdue && L('squad.pillar.noteOverdue', { count: overdue }),
      noProject && L('squad.pillar.noteNoProject', { count: noProject }),
      !n.headName && L('squad.pillar.noHead'),
      noHead && L('squad.pillar.noteNoHead', { layer: n.children[0]?.layer || '', count: noHead }),
    ].filter(Boolean);
    return (
      <div data-testid="squad-pillar-node-card">
        <div className="sq-pillar-title"><i className="sq-pillar-colorbox" style={{ background: n.color }} />{n.name}</div>
        <div className="sq-pillar-meta">
          <span>{n.layer}</span>
          <span>{n.headName ? L('squad.pillar.head', { name: n.headName }) : L('squad.pillar.noHead')}</span>
          <span>{L('squad.pillar.squadCount', { count: plates.length })}</span>
          <span>{L('squad.iso.count', { count: people.length })}</span>
        </div>
        <h4>{n.kind === 'group' ? L('squad.pillar.layerAndSquads', { layer: n.children[0]?.layer || '' }) : L('squad.pillar.squads')}</h4>
        {n.kind === 'group'
          ? n.children.map((t) => (
            <div key={t.id}>
              <Button type="button" className="sq-pillar-go is-head" onClick={() => onGo(t.id)}>
                {`${t.layer} ${t.name}`}
                <span>{`${t.headName ? L('squad.pillar.head', { name: t.headName }) : L('squad.pillar.noHead')} · ${L('squad.iso.count', { count: t.peopleCount })}`}</span>
              </Button>
              {t.children.map(squadRow)}
            </div>
          ))
          : plates.map(squadRow)}
        {famBar(people)}
        {notes.length > 0 && (<><h4>{L('squad.pillar.notes')}</h4><div className="sq-pillar-notes">{notes.map((t) => <div key={t}>{t}</div>)}</div></>)}
      </div>
    );
  }
  if (n.team) {
    return (
      <div data-testid="squad-pillar-node-card">
        <div className="sq-pillar-title">{unitName(n.team)}</div>
        <div className="sq-pillar-meta"><span>{n.team.headName ? L('squad.pillar.teamHead', { name: n.team.headName }) : L('squad.pillar.teamNoHead')}</span><span>{L('squad.iso.count', { count: n.people.length })}</span></div>
        {famBar(n.people)}
      </div>
    );
  }
  if (n.dashed) {
    return (
      <div data-testid="squad-pillar-node-card">
        <div className="sq-pillar-title">{L('squad.iso.noSquad')}</div>
        <div className="sq-pillar-meta"><span>{L('squad.iso.count', { count: n.people.length })}</span></div>
      </div>
    );
  }
  const ppl = flattenNodes(n).filter((x) => x.kind === 'plate').flatMap((x) => x.people);
  return (
    <div data-testid="squad-pillar-node-card">
      <div className="sq-pillar-title">{n.name}</div>
      <div className="sq-pillar-meta"><span>{L('squad.pillar.divMeta', { teams: n.teamCount, count: n.peopleCount })}</span></div>
      {famBar(ppl)}
    </div>
  );
}
