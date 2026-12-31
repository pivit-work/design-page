/**
 * 그림 보기 «구조» 갈래 — 스쿼드 조직 트리 · 기능 조직 트리 (pivit-work PW-2599 ·
 * 기획 screen-org-chart-squad.policy.md §5-6-A · §5-6-B · §5-6-C 절 머리 · v3.44 · 엣지 86~105).
 *
 * 같은 사람들을 세 축으로 다시 묶어 본다 — `스쿼드 조직`(회사 → 트라이브·그룹 → 스쿼드 → 사람) · `기능 조직`(회사 → 조직 단위 → 사람) ·
 * `근무지`(회사 → 근무지 → 사람 · §5-6-D · 7회차 2026-11-13 — 근무지 노드는 기능 조직 쪽 단위 노드와 같은 부품).
 * 세 쪽은 누르면 **움직임 없이 바로** 그린다. 같은 사람이 옮겨 가는 연출은 맨 위 탭 «한눈에» 하나다(§5-6-C 절 머리).
 * 보기 전용 — 값을 고치지 않는다. 숫자(캐파·비중)는 그리지 않는다(연결 갈래·카드 보기가 보인다).
 *
 * 디자이너 원본은 없다. 3회차(2026-11-09 커트 결정 · 카드 «3회차로 더합니다» A~F)부터 조직도 «트리» 화면의 부품을 그대로 쓴다:
 *   바탕            = 조직도 트리 캔버스의 흰 판 + 점 격자(.canvas-inner::before 와 같은 값)
 *   회사·묶음·스쿼드 = 조직도 부서 카드(DeptCard · 회사는 company 바탕 · 묶음은 고른 색을 옅게 · 미분류는 «직속» 칸처럼 점선)
 *   사람 카드       = 조직도 구성원 카드(.member-node — 사진 + 상태 점 · 이름 · 아래 줄 주 소속) · 리드 = 카드 보기의 LEAD 딱지 부품(글자만 «리드» · v3.66)
 *   선              = 조직도 BezierConnectors(직각) — 사람 카드 줄 아래에서 하위 노드로 나간다. 카드를 꿰뚫는 선이 없다
 *   도구 단추·접기  = 조직도 트리 캔버스 툴바(.org-tool-btn) · 부서 카드 접기 단추(.dept-toggle)
 * 4회차(2026-11-10 커트 결정 · 카드 11-10 21:01·21:13 댓글) — 조직도 «트리» 탭 툴바에 있는데 여기 없던 것을 같은 부품으로 더한다:
 *   휠 확대·축소(마우스 자리 기준) · 왼쪽 «보이는 정보 양»(전체·리더만·인원수만) · 연결선 모양 토글 · 펼치기/접기 토글 하나 ·
 *   [이미지로 다운] · 30 띄운 [전체 화면](조직도와 같은 ModalShell 창). 기준일·자동 정렬은 넣지 않는다(카드 댓글).
 *   전체 화면 창은 접힘·더 보기·보는 쪽·정보 양·선 모양을 페이지 그림과 함께 쓰고, 배율·끌기 위치는 창마다 따로다(조직도와 같다).
 * 디자이너 원본이 없는 조합(묶음 카드 바탕색 · 스쿼드 카드의 색 네모·상태 줄)은 pivit-work 카드에 design-review 라벨.
 * 사유표는 pivit-work `docs/ticket-notes/pw-2599.md` 「화면 점검」.
 */
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { DownloadSolidGlyph, ExpandScreenGlyph, MinusGlyph, PlusGlyph } from '../shared/lineIcons.jsx';
import { OrgExpandAllToggle, OrgLineStyleToggle, OrgToolButton, OrgToolbarGroup } from './OrgCanvasFrame.jsx';
import useHeldCard, { replaceIfOff, treePlace } from './useHeldCard.js';
import useSquadGraphImage from './useSquadGraphImage.js';
import { squadStatusText, useOrgLabels } from './orgchart-labels.jsx';
import { useOrgEntity } from './orgEntityContext.js';
import { EntityBadge, EntityCountBadge } from './EntityParts.jsx';
import AsOfButton from './AsOfButton.jsx';
import Button from '../shared/Button.jsx';
import { LeadTag } from './squadIcons.jsx';
import { squadStatusMeta } from './squad-constants.js';
import { MEMBER_STATUSES } from './constants.js';
import DeptCard from './DeptCard.jsx';
import PhotoOr from './PhotoOr.jsx';
import BezierConnectors from './BezierConnectors.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { isBoardWheelHeldByChrome, isOrgChromeMoving, useFillToBottom, useHoldInPlace } from './orgChrome.js';
import { isWheelTakenByChrome } from '../shared/pageOnlyWheel.js';
import {
  STRUCT_DRAG_THRESHOLD,
  STRUCT_NO_ROOM,
  STRUCT_VIEW_ALL,
  STRUCT_WHEEL_RATE,
  STRUCT_ZOOM_MAX,
  STRUCT_ZOOM_MIN,
  STRUCT_ZOOM_STEP,
  buildOrgSide,
  buildPlaceSide,
  buildSquadSide,
  structFitScale,
  structSquadOpacity,
  structureView,
} from './squadStructureLayout.js';

const DIM = 0.2; // 마우스를 올린 것과 무관한 카드(§5-6-B «마우스 올림»)
const ENTITY_DIM = 0.4; // 법인을 골랐을 때 다른 법인 사람(pivit-work PW-3939 · 정책 §5 · org_entity.css `.oe-dim` 과 같은 값) — 카드가 opacity 를 style 로 들어 class 로는 못 얹는다
/** 흐림을 걷은 뒤 그려지고 전환(.sq-struct-member opacity 0.15초)이 끝날 때까지 기다린다. */
export const settleBeforeCapture = () => new Promise((resolve) => { setTimeout(resolve, 200); });

/** 그림 둘레 빈 자리 — 모자란 축에만 단다. 안 모자란 축은 스타일이 없어 그림이 판보다 좁으면 가운데 선다. */
const roomStyle = (room, w, h) => ({
  boxSizing: 'border-box',
  ...(room.left || room.right ? { width: room.left + w + room.right, paddingLeft: room.left, paddingRight: room.right } : null),
  ...(room.top || room.bottom ? { height: room.top + h + room.bottom, paddingTop: room.top } : null),
});

/**
 * 휠로 배율을 바꿀 때 — 빈 자리가 있던 축은 마우스 아래 점이 제자리에 남게 빈 자리를 다시 셈한다. 없던 축은 종전대로 스크롤만.
 * 그림 밖 빈 바탕을 가리켰으면 가장 가까운 그림 가장자리를 붙든다 — 빈 바탕을 지키면 그림이 판 밖으로 통째로 밀려난다.
 */
const zoomPlace = (a, room, el, tr, sizer, zoom) => {
  const edge = (point, mouse, length) => {
    const inside = Math.min(length, Math.max(0, point));
    return mouse + (inside - point) * a.from - inside * zoom;
  };
  const place = treePlace(el, tr, zoom, edge(a.px, a.mx, tr.offsetWidth), edge(a.py, a.my, tr.offsetHeight));
  if (!room.left && !room.right) {
    place.left = Math.max(0, a.px * zoom + sizer.offsetLeft - a.mx);
    place.room = { ...place.room, left: 0, right: 0 };
  }
  if (!room.top && !room.bottom) {
    place.top = Math.max(0, a.py * zoom + sizer.offsetTop - a.my);
    place.room = { ...place.room, top: 0, bottom: 0 };
  }
  return { ...place, settled: true };
};

const toggleIn = (setter) => (key) => setter((prev) => {
  const next = new Set(prev);
  if (next.has(key)) next.delete(key); else next.add(key);
  return next;
});

/** 사람 카드의 상태 점 — 조직도 구성원 카드와 같은 색표(휴직은 회색 점). */
const statusOf = (person) => MEMBER_STATUSES[person?.status]
  || MEMBER_STATUSES[person?.employmentStatus === 'on_leave' || person?.employmentStatus === 'leave' ? 'leave' : 'working'];

export default function SquadStructureView({
  shown,
  all,
  levelNames = [],
  groups = [],
  people = [],
  units = [],
  // 근무지 쪽(7회차 · §5-6-D) — 필드 옵션 «근무지» 값을 순번 순으로(«사용 중»을 끈 값 포함). 사람의 `workLocation` 으로 묶는다
  placeOrder = [],
  companyName = '',
  personOf,
  onMemberClick,
  // [이미지로 다운] — ({ element, branch: 'tree' }) => void | Promise. 안 주면 여기서 JPG 로 뜬다(useSquadGraphImage).
  onDownloadImage,
  /* 기준일(pivit-work PW-2697) — 조직도 트리 탭과 같은 AsOfButton 을 «스쿼드 조직» 쪽 왼쪽 툴바(보이는 정보 양 다음)에 단다.
     { value, min, max, onChange, label?, locale?, outOfRange?: { title, body, backLabel } }. 안 주면 버튼이 없다(구성원).
     지난 날짜는 «스쿼드 조직» 쪽만 그린다 — «기능 조직»으로 바꾸면 오늘로 돌린다(onChange(max)). */
  asOf,
}) {
  const L = useOrgLabels();
  // 법인(pivit-work PW-3939 · 정책 §4 · §5) — 법인이 하나인 회사는 null 이라 지금 모양 그대로
  const entityCtx = useOrgEntity();
  // 기본·탭을 다시 열 때 = 스쿼드 조직(§5-6-C «트리거»)
  const [side, setSide] = useState('squad');
  const [noneOpen, setNoneOpen] = useState(false);
  const [folded, setFolded] = useState(() => new Set());
  const [more, setMore] = useState(() => new Set());
  // 보이는 정보 양 · 연결선 모양 — 조직도 트리 탭과 같은 기본값(전체 · 직각). 저장하지 않는다.
  const [density, setDensity] = useState('all');
  const [lineStyle, setLineStyle] = useState('ortho');
  const [centerTick, setCenterTick] = useState(0);
  const [expanded, setExpanded] = useState(false);

  // «스쿼드 없음» 재료 — 조직도 명부의 재직 중 사람(스쿼드에만 남은 퇴사자 이름은 빼고)
  const roster = useMemo(() => people.filter((p) => p.employmentStatus !== 'terminated'), [people]);
  const tree = useMemo(() => {
    if (side === 'squad') return buildSquadSide({ shown, all, levelNames, groups, roster, personOf, noneOpen });
    if (side === 'place') return buildPlaceSide({ people, placeOrder });
    return buildOrgSide({ units, people });
  }, [side, shown, all, levelNames, groups, roster, personOf, noneOpen, units, people, placeOrder]);
  const view = useMemo(() => structureView(tree, { folded, more, density }), [tree, folded, more, density]);
  const foldable = useMemo(() => structureView(tree, STRUCT_VIEW_ALL).foldable, [tree]);
  // 펼치기/접기 토글 — 접을 수 있는 노드가 모두 접혀 있으면 «접힘»(누르면 펼친다). 조직도 트리 탭과 같은 판정.
  const allCollapsed = foldable.length > 0 && foldable.every((k) => folded.has(k));

  // 쪽을 바꾸면 바로 그린다 · 접힘과 더 보기는 처음 모습으로 · 배율은 그대로(§5-6-B ⑤)
  const changeSide = (to) => {
    if (to === side) return;
    if (to !== 'squad' && asOf && asOf.value !== asOf.max) asOf.onChange?.(asOf.max);
    setFolded(new Set());
    setMore(new Set());
    setSide(to);
    setCenterTick((t) => t + 1);
  };
  const expandAll = () => { setFolded(new Set()); setMore(new Set()); setCenterTick((t) => t + 1); };
  const collapseAll = () => { setFolded(new Set(foldable)); setCenterTick((t) => t + 1); };
  const { download, exporting } = useSquadGraphImage({ onDownloadImage, L });

  const sideControl = (
    <SegmentedControl
      ariaLabel={L('squad.struct.sideLabel')}
      items={[
        { value: 'org', label: L('squad.struct.side.org'), testId: 'squad-struct-side-org' },
        { value: 'squad', label: L('squad.struct.side.squad'), testId: 'squad-struct-side-squad' },
        { value: 'place', label: L('squad.struct.side.place'), testId: 'squad-struct-side-place' },
      ]}
      value={side}
      onChange={changeSide}
    />
  );
  const canvas = {
    L,
    view,
    side,
    density,
    lineStyle,
    noneOpen,
    centerTick,
    allCollapsed,
    shown,
    personOf,
    onMemberClick,
    companyName,
    exporting,
    onToggleFold: toggleIn(setFolded),
    onToggleMore: toggleIn(setMore),
    onToggleNone: () => setNoneOpen((v) => !v),
    onExpandAll: expandAll,
    onCollapseAll: collapseAll,
    onDensityChange: setDensity,
    onLineStyleChange: setLineStyle,
    onDownload: (el) => download(el, 'tree'),
    asOf: side === 'squad' ? asOf : undefined,
  };
  const outOfRange = side === 'squad' && asOf?.outOfRange;

  const levels = levelNames.length;
  const pathDesc = levels
    ? L('squad.struct.descSquad', { path: [...levelNames].reverse().join(' → '), level: levelNames[0] })
    : L('squad.struct.descSquadFlat');

  return (
    <div data-testid="squad-struct" data-side={side}>
      <div className="sq-struct-bar">
        {sideControl}
        <p className="pj-table-subtitle" data-testid="squad-struct-desc">{side === 'squad' ? pathDesc
          : side === 'place' ? L(tree.data.placed ? 'squad.struct.descPlace' : 'squad.struct.descPlaceEmpty')
            : L('squad.struct.descOrg')}</p>
      </div>

      {outOfRange ? (
        /* 기록 시작 전 날짜 — 조직도 트리 탭 기준일의 «기록 밖» 안내와 같은 문구(PW-2697) · 그림 빈 상태와 같은 칸 */
        <div className="sq-empty sq-graph-empty" data-testid="squad-struct-asof-out-of-range">
          <p className="sq-empty-title">{outOfRange.title}</p>
          <p className="sq-empty-desc">{outOfRange.body}</p>
          <Button type="button" className="sq-btn sq-btn-secondary" onClick={() => asOf.onChange?.(asOf.max)} data-testid="squad-struct-asof-back">
            {outOfRange.backLabel}
          </Button>
        </div>
      ) : (
        <StructureCanvas {...canvas} onExpandView={() => setExpanded(true)} />
      )}

      <div className="sq-graph-legend" data-testid="squad-struct-legend">
        <p className="pj-table-subtitle">
          {side === 'squad'
            ? `${L('squad.struct.legendSquad')}${levels ? L('squad.struct.legendGroups', { level: levelNames[0] }) : ''}`
            : side === 'place' ? L('squad.struct.legendPlace') : L('squad.struct.legendOrg')}
        </p>
        <p className="pj-table-subtitle">{L('squad.struct.legendNote')}</p>
      </div>

      {/* 전체 화면 — 조직도 트리 탭 «전체 화면»과 같은 창(ModalShell .org-expand-shell). 보는 쪽 고르기는 창 툴바 맨 앞에 */}
      {expanded && !outOfRange && (
        <ModalShell
          ariaLabel={L('squad.graph.treeTitle')}
          closeLabel={L('org.closeExpandView')}
          onClose={() => setExpanded(false)}
          footer={null}
          className="org-expand-shell"
          bodyClassName="org-expand-body"
          testId="squad-struct-expand-modal"
          closeTestId="squad-struct-expand-close"
        >
          <StructureCanvas {...canvas} expanded toolbarLeading={sideControl} />
        </ModalShell>
      )}
    </div>
  );
}

/**
 * 구조 트리를 그리는 판 하나 — 페이지 안 판과 «전체 화면» 창이 같은 트리·같은 접힘을 그린다(조직도 OrgChartViewport 와 같은 나눔).
 * 배율 · 스크롤 위치 · 마우스 올림 강조는 판마다 따로다.
 */
function StructureCanvas({
  L,
  view,
  side,
  density,
  lineStyle,
  noneOpen,
  centerTick,
  allCollapsed,
  shown,
  personOf,
  onMemberClick,
  companyName,
  exporting,
  onToggleFold,
  onToggleMore,
  onToggleNone,
  onExpandAll,
  onCollapseAll,
  onDensityChange,
  onLineStyleChange,
  onDownload,
  onExpandView,
  expanded = false,
  toolbarLeading,
  asOf,
}) {
  // 법인 딱지·흐리게(PW-3939) — 위 SquadStructureView 와 따로 떨어진 함수라 여기서 다시 읽는다
  const entityCtx = useOrgEntity();
  // 마우스를 올린 것 { kind: 'p' | 'sq' | 'g', id, ids? } — 올린 쪽(side)과 함께 둔다. 쪽을 바꾸면 강조가 풀린다(쪽마다 카드가 다르다).
  const [focusAt, setFocusAt] = useState(null);
  const focus = focusAt && focusAt.side === side ? focusAt : null;
  const setFocus = (f) => setFocusAt(f ? { ...f, side } : null);
  const [zoom, setZoom] = useState(1);
  const zoomRef = useRef(1);
  const [size, setSize] = useState({ w: 0, h: 0 });
  // 그림 둘레의 빈 자리 — 접어서 좁아진 그림에서 누른 카드를 제자리에 두는 데 모자란 만큼만(useHeldCard)
  const [room, setRoom] = useState(STRUCT_NO_ROOM);
  const scrollRef = useRef(null);
  const sizerRef = useRef(null);
  const treeRef = useRef(null);
  const rootCardRef = useRef(null);
  const drag = useRef(null);
  // 휠로 바꾼 배율 — 그 자리(트리 좌표)와 판 안 마우스 위치. 다시 그린 뒤 그 점이 마우스 아래 남게 스크롤을 옮긴다.
  const wheelAnchor = useRef(null);
  const drawnZoom = useRef(1); // 지금 그려진 배율 — 휠이 그리기보다 빨리 이어 오면 zoomRef 가 앞서 있다
  useLayoutEffect(() => { zoomRef.current = zoom; drawnZoom.current = zoom; }, [zoom]);

  // ── 보기 영역 · 창이 움직여도 그림은 제자리 (pivit-work PW-3314 · 기획 §5.1) ──
  // 페이지 판(전체 화면 창 아님)은 화면 아래 끝까지 찬다. 머리 · 탭 줄이 접히고 펴져 판 윗변이 움직이면 그만큼 판의 위 여백으로
  // 그림을 되돌린다(위에 붙어 그려지는 그림 · 휠 확대의 자리 계산이 sizer.offsetTop 으로 이 여백을 함께 센다). 배율은 그대로다.
  // 종전 최대 높이 760(STRUCT_CANVAS_MAX_H)은 걷었다 — 높이는 useFillToBottom 이 준다(기획 squad v3.76)
  useFillToBottom(scrollRef, { enabled: !expanded });
  const holdPad = useRef(0);
  const holdOwed = useRef(0);
  useHoldInPlace(scrollRef, (dy) => {
    const el = scrollRef.current;
    if (!el) return;
    const pad = holdPad.current + dy;
    holdPad.current = Math.max(0, pad);
    el.style.paddingTop = holdPad.current > 0.3 ? `${holdPad.current}px` : '';
    if (pad >= 0) return;
    // 접힌 동안 회사 카드를 맨 위로 옮겨 여백을 걷었으면(아래 가운데 맞춤), 펴질 때는 스크롤로 되돌린다.
    // 그림이 짧아 스크롤할 자리가 모자라면 그만큼 아래를 비운다. 프레임마다 온 소수는 모아 둔다
    holdOwed.current -= pad;
    const whole = Math.round(holdOwed.current);
    holdOwed.current -= whole;
    const top = el.scrollTop + whole;
    // scrollHeight 는 그림이 판보다 짧으면 판 높이라, 그림 높이로 직접 센다
    // 판의 안쪽 여백으로 주면 여백이 판보다 클 때 판이 늘어나므로 그림 감싸개의 바깥 여백으로 준다
    const pic = sizerRef.current?.parentElement;
    const short = top + el.clientHeight - holdPad.current - (pic?.offsetHeight || 0);
    if (pic && short > 0) pic.style.marginBottom = `${short}px`;
    el.scrollTop = top;
  }, { enabled: !expanded });

  // 트리 크기는 흐름 배치가 정한다 — 그린 뒤 재서 스크롤 판(배율만큼) 크기를 맞춘다.
  // 처음 · 쪽을 바꿀 때 · ⊞ ⊟ · 버튼으로 배율을 바꿀 때 회사 카드가 가로 가운데 · 맨 위(§5-6-B «큰 조직» ①).
  // 휠로 바꿀 때는 마우스 자리를 지킨다(조직도 트리 탭과 같다 · 4회차). 펼침·더 보기로 트리가 바뀔 때는 옮기지 않는다.
  // [맞춤]은 배율이 그대로여도 회사 카드를 가운데로 — 카드를 접으며 둔 빈 자리에서 그림이 판 밖에 남지 않게
  const [fitTick, setFitTick] = useState(0);
  const pendingCenter = useRef(true);
  useLayoutEffect(() => { if (!wheelAnchor.current) pendingCenter.current = true; }, [centerTick, zoom, fitTick]);
  // 카드 하나를 접고 펴도 누른 카드는 화면 제자리(기획 §5.4 · pivit-work PW-4363)
  const { holdCard, takeHeld } = useHeldCard(treeRef, scrollRef);
  const toggleFold = (key) => holdCard(key, () => onToggleFold(key));
  const toggleMore = (key) => holdCard(key, () => onToggleMore(key), true);
  const heldPlace = useRef(null);
  useLayoutEffect(() => {
    const tr = treeRef.current;
    const el = scrollRef.current;
    if (!tr || !el) return;
    const w = tr.offsetWidth;
    const h = tr.offsetHeight;
    const resized = w !== size.w || h !== size.h;
    const a = wheelAnchor.current;
    let place = heldPlace.current || takeHeld(zoom);
    if (place) wheelAnchor.current = null;
    else if (a && Object.values(room).some(Boolean)) {
      wheelAnchor.current = null;
      place = zoomPlace(a, room, el, tr, sizerRef.current, zoom);
    }
    heldPlace.current = place;
    // 빈 자리는 누른 카드를 붙들 때만 — 회사 카드가 가운데로 가거나 다른 까닭으로 그림 크기가 바뀌면 걷는다
    let nextRoom = room;
    if (place) nextRoom = place.room;
    else if (!a && (pendingCenter.current || resized)) nextRoom = STRUCT_NO_ROOM;
    const reroomed = Object.keys(STRUCT_NO_ROOM).some((k) => nextRoom[k] !== room[k]);
    if (resized) setSize({ w, h });
    if (reroomed) setRoom(nextRoom);
    if (resized || reroomed) return;
    if (place) {
      el.scrollLeft = place.left;
      el.scrollTop = place.top;
      const again = place.settled ? null : replaceIfOff(el, tr, zoom, place);
      heldPlace.current = again && { ...again, settled: true };
      if (again) setRoom({ ...again.room });
      return;
    }
    if (a) {
      wheelAnchor.current = null;
      const s = sizerRef.current;
      el.scrollLeft = Math.max(0, a.px * zoom + (s?.offsetLeft || 0) - a.mx);
      el.scrollTop = Math.max(0, a.py * zoom + (s?.offsetTop || 0) - a.my);
      return;
    }
    if (!pendingCenter.current) return;
    pendingCenter.current = false;
    const card = rootCardRef.current;
    const tRect = tr.getBoundingClientRect();
    const cRect = card ? card.getBoundingClientRect() : null;
    // 전체 화면 창은 작은 데서 커지며 열린다 — 커지는 중에 잰 자리를 다 커진 크기로 되돌린다
    const opening = tRect.width ? (w * zoom) / tRect.width : 1;
    const cx = cRect ? (cRect.left + cRect.width / 2 - tRect.left) * opening : (w * zoom) / 2;
    // 머리 줄이 접히며 둔 위 여백이 남으면 «맨 위»가 그만큼 내려앉는다
    holdPad.current = 0;
    holdOwed.current = 0;
    el.style.paddingTop = '';
    if (sizerRef.current) sizerRef.current.parentElement.style.marginBottom = '';
    el.scrollLeft = Math.max(0, cx - el.clientWidth / 2);
    el.scrollTop = 0;
  }, [view, zoom, centerTick, size.w, size.h, room, takeHeld, fitTick]);

  // 집기(Ctrl + 휠) = 마우스 자리 기준 확대·축소(조직도 트리 탭 usePanZoom 과 같은 세기 · 한도는 버튼과 같은 40~150% · pivit-work PW-2599).
  // 일반 휠은 «창 먼저, 그다음 판 스크롤»(기획 §5.1 «대상» · David 결정 2026-12-17 «정본 유지» · pivit-work PW-3454) — 머리 · 탭 줄을 접고 편 휠 ·
  // 접히고 펴지는 0.28초 · 창이 보이는 채 내린 휠은 판을 움직이지 않고, 그 밖의 일반 휠은 판이 스스로 스크롤한다(확대 아님).
  // 전체 화면 창(expanded)은 머리 줄이 없어 종전대로 휠 = 확대·축소. React onWheel 은 수동(passive)이라 막지 못해 직접 붙인다.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return undefined;
    const onWheel = (e) => {
      if (!expanded && !e.ctrlKey) {
        // 창이 보이는 채 대각선으로 쓸면(가로가 큼 · 세로 내림) 가로만 판이 옮기고 세로는 막는다 — 창보다 판이 먼저 내려가지 않게(«창 먼저» · PW-3454 리뷰 2회차)
        const dy = e.deltaY || 0;
        if (Math.abs(dy) < Math.abs(e.deltaX || 0) && isBoardWheelHeldByChrome({ deltaY: dy, deltaX: 0 })) {
          e.preventDefault();
          el.scrollLeft += e.deltaX;
          return;
        }
        if (isBoardWheelHeldByChrome(e)) e.preventDefault();
        return;
      }
      const held = !e.ctrlKey && (isWheelTakenByChrome(e) || isOrgChromeMoving());
      e.preventDefault();
      if (held) return;
      const z = zoomRef.current;
      const next = Math.min(STRUCT_ZOOM_MAX, Math.max(STRUCT_ZOOM_MIN, z - e.deltaY * STRUCT_WHEEL_RATE));
      if (next === z) return;
      const drawn = drawnZoom.current;
      const r = el.getBoundingClientRect();
      const s = sizerRef.current;
      const mx = e.clientX - r.left;
      const my = e.clientY - r.top;
      wheelAnchor.current = next === drawn ? null : {
        from: drawn,
        px: (el.scrollLeft + mx - (s?.offsetLeft || 0)) / drawn,
        py: (el.scrollTop + my - (s?.offsetTop || 0)) / drawn,
        mx,
        my,
      };
      zoomRef.current = next;
      setZoom(next);
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [expanded]);

  // [이미지로 다운] — 마우스 올림 흐림(DIM)을 걷고 흐림 전환(0.15초)이 끝난 뒤 뜬다. 안 그러면 누르기 직전 올려 둔
  // 카드 밖 사람 카드가 20% 로 흐린 채 찍힌다(4회차 브라우저 확인).
  const downloadImage = async () => {
    setFocusAt(null);
    await settleBeforeCapture();
    onDownload(treeRef.current);
  };
  const zoomBy = (d) => setZoom((z) => Math.round(Math.min(STRUCT_ZOOM_MAX, Math.max(STRUCT_ZOOM_MIN, z + d)) * 10) / 10);
  const fit = () => {
    const el = scrollRef.current;
    // 맞춘 뒤 세로 스크롤 막대가 생겨도 가로로 넘치지 않게 막대 폭만큼 남긴다
    if (!el) return;
    setZoom(structFitScale(el.clientWidth - 24, size.w));
    setFitTick((t) => t + 1);
  };

  // 끌어서 옮기기 — 4px 넘게 움직였으면 놓을 때 클릭으로 치지 않는다(엣지 104)
  const onDown = (e) => {
    const el = scrollRef.current;
    if (!el || e.button !== 0) return;
    drag.current = { x: e.clientX, y: e.clientY, sl: el.scrollLeft, st: el.scrollTop, moved: false };
  };
  const onMove = (e) => {
    const d = drag.current;
    const el = scrollRef.current;
    if (!d || !el) return;
    const dx = e.clientX - d.x;
    const dy = e.clientY - d.y;
    if (Math.abs(dx) + Math.abs(dy) > STRUCT_DRAG_THRESHOLD) d.moved = true;
    if (d.moved) { el.scrollLeft = d.sl - dx; el.scrollTop = d.st - dy; }
  };
  const onUp = () => { setTimeout(() => { drag.current = null; }, 0); };
  const dragged = () => !!drag.current?.moved;
  const guard = (fn) => (e) => { e?.stopPropagation?.(); if (!dragged()) fn(); };
  const asButton = (fn) => ({
    role: 'button',
    tabIndex: 0,
    onClick: guard(fn),
    onKeyDown: (e) => { if (isEnterKey(e) || e.key === ' ') { e.preventDefault(); fn(); } },
  });

  const cardOn = useCallback((c) => {
    if (!focus) return true;
    if (focus.kind === 'p') return c.userId === focus.id;
    if (focus.kind === 'sq') return c.squadId === focus.id;
    if (focus.kind === 'g') return c.groupKey === focus.id || focus.ids.has(c.squadId);
    return true;
  }, [focus]);

  // 접기 단추 — 조직도 부서 카드의 단추 그대로(DeptCard). 숫자는 말풍선에.
  const foldProps = (n, name) => (n.foldTotal > 0 ? {
    isCollapsible: true,
    isCollapsed: n.folded,
    onToggle: () => { if (!dragged()) toggleFold(n.key); },
    toggleLabel: L(n.folded ? 'org.expandChildren' : 'org.collapseChildren', { name }),
    toggleProps: {
      'data-testid': `squad-struct-fold-${n.key}`,
      title: L(n.folded ? 'squad.struct.foldOpen' : 'squad.struct.foldClose', { count: n.foldTotal }),
    },
  } : {});

  const renderCard = (n) => {
    if (n.kind === 'root') {
      const d = n.data;
      const line = d.side === 'squad'
        ? L('squad.struct.rootSquad', { squads: d.squads, people: d.people })
        : d.side === 'place'
          ? L('squad.struct.rootPlace', { places: d.places, people: d.people })
          : d.ceo
          ? L('squad.struct.rootOrgCeo', { name: d.ceo.name, people: d.people })
          : L('squad.struct.rootOrg', { people: d.people });
      return (
        <DeptCard
          node={{ name: companyName, type: L('squad.struct.companyType'), count: line, level: 'company' }}
          cardProps={{ className: 'sq-struct-dept', 'data-testid': 'squad-struct-root', ref: rootCardRef }}
        />
      );
    }
    if (n.kind === 'unit') {
      const u = n.data;
      // 근무지 노드 — 2줄 «근무지 n명»(§5-6-D «근무지 노드») · 값 없음은 «근무지 미지정»(미배정과 같은 점선)
      const name = u.virtual ? L(u.place ? 'squad.struct.placeUnset' : 'squad.struct.unassigned') : u.name;
      const count = L('squad.struct.unitCount', { count: n.ownCount });
      return (
        <DeptCard
          node={u.place ? { name, type: L('squad.struct.placeType'), count } : { name, type: count }}
          cardProps={{ className: `sq-struct-dept${u.virtual ? ' is-virtual' : ''}`, 'data-testid': `squad-struct-unit-${u.id || 'none'}`, title: name }}
          {...foldProps(n, name)}
        />
      );
    }
    if (n.kind === 'squad') {
      const sq = n.data;
      const st = squadStatusMeta(sq.status);
      const count = (sq.members || []).length;
      const lead = (sq.members || []).find((m) => m.role === 'lead');
      const hasLead = !!lead;
      // 리드 이름은 쓰지 않는다 — 바로 아래 첫 사람 카드가 리드다(3회차 · 커트 결정). 없을 때만 «리드 미지정».
      // 말풍선에는 리드 이름을 둔다 — 노드를 접어 리드 카드가 숨어도 찾을 수 있게(기획 v3.49 §5-6-B «스쿼드 노드»).
      // 이름 값은 연결 갈래 노드(SquadGraphView)의 «리드 {이름|미지정}»과 같다.
      const leadName = lead ? (personOf(lead.userId)?.name || '') : L('squad.card.leadUnset');
      const memberIds = (sq.members || []).map((m) => m.userId);
      // 법인을 골랐으면 «그 법인 m명 / 전체 n명»(정책 §5) — 리드 미지정은 뒤에 그대로 붙인다
      const pickedN = entityCtx?.picked ? entityCtx.pickedCount(memberIds) : null;
      const countText = pickedN == null
        ? L(hasLead ? 'squad.struct.squadPeople' : 'squad.struct.squadPeopleNoLead', { count })
        : L(hasLead ? 'entity.pickedOfTotal' : 'entity.pickedOfTotalNoLead', { entity: entityCtx.picked.shortName || entityCtx.picked.name, picked: pickedN, total: count });
      return (
        <DeptCard
          node={{
            name: sq.name,
            type: (
              <span className="sq-struct-state" style={{ color: st.textColor }}>
                <span className="pj-status-dot" style={{ background: st.dotColor || st.textColor }} aria-hidden />
                {squadStatusText(L, sq.status)}
              </span>
            ),
          }}
          nameSlot={(
            <span className="sq-struct-dept-name">
              <span className="sq-color-box sq-struct-color-box" style={{ background: `${sq.color}cc` }} aria-hidden />
              <span className="sq-graph-ellipsis">{sq.name}</span>
            </span>
          )}
          titleExtra={entityCtx && <EntityCountBadge mix={entityCtx.mixOf(memberIds)} L={L} />}
          metaExtra={(
            <span className="dept-type">{countText}</span>
          )}
          cardProps={{
            className: 'sq-struct-dept is-squad',
            'data-testid': `squad-struct-squad-${sq.id}`,
            style: { background: 'var(--bg-quaternary)', opacity: structSquadOpacity(sq) },
            onMouseEnter: () => setFocus({ kind: 'sq', id: sq.id }),
            title: L('squad.struct.squadTip', { name: sq.name, lead: leadName }),
          }}
          {...foldProps(n, sq.name)}
        />
      );
    }
    if (n.kind === 'group') {
      const g = n.data;
      const ids = n.squadIds || new Set();
      const count = ids.size
        ? L('squad.struct.groupCount', { squads: ids.size, people: n.peopleCount })
        : L(n.allCount ? 'squad.struct.groupNoneOn' : 'squad.struct.groupEmpty');
      const name = g.virtual ? L('squad.struct.ungrouped') : g.name;
      const headUnset = !g.virtual && !n.ownCount;
      return (
        <DeptCard
          node={{ name, type: n.levelName, count, countColor: g.virtual ? 'var(--text-tertiary)' : g.color }}
          metaExtra={headUnset && (
            <span className="dept-type" data-testid={`squad-struct-head-unset-${g.id}`}>{L('squad.struct.headUnset')}</span>
          )}
          cardProps={{
            className: `sq-struct-dept${g.virtual ? ' is-virtual' : ''}`,
            'data-testid': `squad-struct-group-${g.id || `none${g.level}`}`,
            // 고른 색을 옅게 깐 바탕 — 흰 카드 위에 겹쳐 칠해 영역 바탕보다 진하다
            style: g.virtual ? undefined : { backgroundColor: 'var(--bg-quaternary)', backgroundImage: `linear-gradient(${g.color}14, ${g.color}14)` },
            onMouseEnter: () => setFocus({ kind: 'g', id: n.key, ids }),
            title: g.virtual ? L('squad.struct.ungroupedTip', { level: n.levelName }) : `${n.levelName} · ${g.name}`,
          }}
          {...foldProps(n, name)}
        />
      );
    }
    if (n.kind === 'none') {
      return (
        <DeptCard
          node={{ name: L('squad.struct.none'), type: L(noneOpen ? 'squad.struct.noneOpen' : 'squad.struct.noneClosed', { count: n.data.count }) }}
          cardProps={{
            className: 'sq-struct-dept is-virtual is-clickable',
            'data-testid': 'squad-struct-none',
            'aria-expanded': noneOpen,
            title: L('squad.struct.noneTip', { count: n.data.count }),
            ...asButton(() => holdCard(n.key, onToggleNone)),
          }}
        />
      );
    }
    return null;
  };

  const renderPerson = (c) => {
    const person = personOf(c.userId);
    const name = person?.name || '';
    const line2 = side === 'org' ? (person?.businessTitle || unitText(L, person)) : unitText(L, person);
    const mine = side === 'squad' && c.multi > 1;
    const squadNames = side === 'squad'
      ? shown.filter((sq) => (sq.members || []).some((m) => m.userId === c.userId)).map((sq) => sq.name)
      : [];
    const tip = [
      name,
      [person?.businessTitle, unitText(L, person)].filter(Boolean).join(' · '),
      squadNames.length ? L('squad.struct.cardTipSquads', { count: squadNames.length, names: squadNames.join(', ') }) : '',
    ].filter(Boolean).join('\n');
    const clickable = !!(person && onMemberClick);
    const status = statusOf(person);
    return (
      <Tooltip key={c.key} content={tip}>
        <div
          className={`member-node sq-struct-member${clickable ? ' is-clickable' : ''}`}
          data-testid={c.headOf ? `squad-struct-head-${c.headOf}` : `squad-struct-card-${c.key}`}
          style={{ opacity: (c.dim ?? 1) * (cardOn(c) ? 1 : DIM) * (entityCtx?.dimOf(c.userId) ? ENTITY_DIM : 1), '--member-border-color': status.borderColor }}
          onMouseEnter={() => setFocus({ kind: 'p', id: c.userId })}
          onClick={clickable ? () => { if (!dragged()) onMemberClick(person); } : undefined}
        >
          <div className="member-content">
            <div className="member-row">
              <div className="avatar-wrap">
                {/* 조직도 구성원 카드(MemberCard)와 같은 사진 칸 — 사진이 없으면 조직도와 같은 빈 사람 그림 */}
                <PhotoOr src={person?.photoUrl || null} className="avatar-sm" fallback={<BlankPerson />} />
                <span className="online-dot" style={{ background: status.dotColor }} />
              </div>
              <span className="member-name">{name}</span>
              {entityCtx && <EntityBadge entity={entityCtx.badgeOf(c.userId)} />}
              {c.lead && <LeadTag label={L('squad.struct.leadBadge')} />}
              {c.headOf && <StatusBadge tone="neutral" className="role-badge modal-team-chip">{L('squad.struct.headBadge')}</StatusBadge>}
              {c.unitHead && <StatusBadge tone="neutral" className="role-badge modal-team-chip">{L('squad.struct.unitHeadBadge')}</StatusBadge>}
              {mine && (
                <StatusBadge tone="neutral" className="role-badge modal-team-chip" data-testid={`squad-struct-multi-${c.key}`}>
                  {L('squad.struct.multi', { count: c.multi })}
                </StatusBadge>
              )}
            </div>
            <div className="member-grade">{line2}</div>
          </div>
        </div>
      </Tooltip>
    );
  };

  // 조직도 OrgNode 와 같은 뼈대 — 카드 · 사람 카드 줄(.members-list) · 하위 줄(.children-row > .child-branch).
  // 선은 BezierConnectors 가 이 뼈대를 읽어 긋는다(사람 카드가 있으면 마지막 사람 카드 아래에서 하위로).
  const renderNode = (n) => {
    const region = side === 'squad' && n.kind === 'group' && !n.data.virtual;
    const hasPeople = n.people.length > 0 || n.moreTotal > 0 || n.summaryCount > 0;
    // 완료·보관 스쿼드 가지(v3.69 §5-6-B «완료·보관 스쿼드») — 노드·사람 카드와 같은 .6 을 «더 보기» 칸·«N명» 줄에,
    // 선은 data-faded 를 BezierConnectors 가 읽어 흐린 선으로 따로 긋는다.
    const fade = n.kind === 'squad' ? structSquadOpacity(n.data) : 1;
    return (
      <div
        className={`org-node${n.children.length ? ' has-children' : ''}${region ? ' sq-struct-region' : ''}`}
        data-node-id={n.key}
        data-faded={fade < 1 ? 'true' : undefined}
        data-testid={region ? `squad-struct-region-${n.key}/region` : undefined}
        style={region ? { background: `${n.data.color}0a`, boxShadow: `inset 0 0 0 1px ${n.data.color}2e` } : undefined}
      >
        {renderCard(n)}
        {hasPeople && (
          <div className="members-list">
            {n.people.map(renderPerson)}
            {n.moreTotal > 0 && (
              <div
                className="member-node sq-struct-more"
                data-testid={`squad-struct-more-${n.key}`}
                style={{ opacity: fade }}
                onMouseDown={(e) => e.stopPropagation()}
                {...asButton(() => toggleMore(n.key))}
              >
                {n.moreOpen ? L('squad.struct.moreClose') : L('squad.struct.more', { count: n.hidden })}
              </div>
            )}
            {/* «리더만»·«인원수만» — 카드 대신 그 노드 사람 수 한 줄(조직도 트리 탭 .members-summary 와 같다) */}
            {n.summaryCount > 0 && (
              <div className="members-summary" data-testid={`squad-struct-summary-${n.key}`} style={{ opacity: fade }}>
                {L('org.headcount', { count: n.summaryCount })}
              </div>
            )}
          </div>
        )}
        {n.children.length > 0 && (
          <div className="children-row">
            {n.children.map((c) => <div key={c.key} className="child-branch">{renderNode(c)}</div>)}
          </div>
        )}
      </div>
    );
  };


  const densityItems = [
    { value: 'all', label: L('org.density.all'), testId: 'squad-struct-density-all' },
    { value: 'leaders', label: L('org.density.leaders'), testId: 'squad-struct-density-leaders' },
    { value: 'count', label: L('org.density.count'), testId: 'squad-struct-density-count' },
  ];

  return (
    <div className={`sq-struct-canvas${expanded ? ' is-expanded' : ''}`} data-testid={expanded ? 'squad-struct-canvas-expanded' : 'squad-struct-canvas'}>
      {/* 왼쪽 툴바 — (보는 쪽) · 보이는 정보 양. 조직도 트리 탭 왼쪽 툴바와 같다(Figma 17755:26880) */}
      <div className="org-toolbar org-toolbar-left sq-struct-tools-left" data-testid="squad-struct-tools-left">
        {toolbarLeading}
        <SegmentedControl
          className="org-density"
          items={densityItems}
          value={density}
          onChange={onDensityChange}
          ariaLabel={L('org.density')}
        />
        {/* 기준일 — 조직도 트리 탭 왼쪽 툴바와 같은 자리(보이는 정보 양 다음 · OrgChartViewport) */}
        {asOf && <AsOfButton asOf={asOf} L={L} />}
      </div>
      {/* 오른쪽 툴바 — 확대 · 축소 · 맞춤 · 연결선 · 펼치기/접기 · 이미지 + 30 띄운 전체 화면(조직도 Figma 17755:26881) */}
      <div className="org-toolbar org-toolbar-right sq-struct-tools" data-testid="squad-struct-tools">
        <OrgToolbarGroup>
          <button type="button" className="org-tool-btn" onClick={() => zoomBy(STRUCT_ZOOM_STEP)} disabled={zoom >= STRUCT_ZOOM_MAX}
            title={L('org.zoomIn')} aria-label={L('org.zoomIn')} data-action="zoom-in">
            <PlusGlyph size={20} />
          </button>
          <button type="button" className="org-tool-btn" onClick={() => zoomBy(-STRUCT_ZOOM_STEP)} disabled={zoom <= STRUCT_ZOOM_MIN}
            title={L('org.zoomOut')} aria-label={L('org.zoomOut')} data-action="zoom-out">
            <MinusGlyph size={20} />
          </button>
          <button type="button" className="org-tool-btn has-label" onClick={fit} title={L('squad.graph.zoomFitTip')} data-action="zoom-fit">
            <span>{L('squad.graph.zoomFit')}</span>
          </button>
          <OrgLineStyleToggle lineStyle={lineStyle} onChange={onLineStyleChange} label={L('org.lineStyle')} L={L} />
          <OrgExpandAllToggle
            allCollapsed={allCollapsed}
            onExpandAll={onExpandAll}
            onCollapseAll={onCollapseAll}
            L={L}
            title={L(allCollapsed ? 'squad.struct.expandAllTip' : 'squad.struct.collapseAllTip')}
          />
          <button
            type="button"
            className="org-tool-btn has-label"
            onClick={downloadImage}
            disabled={exporting || undefined}
            aria-busy={exporting || undefined}
            data-action="download-image"
          >
            <DownloadSolidGlyph size={20} />
            <span>{L('org.downloadImage')}</span>
          </button>
        </OrgToolbarGroup>
        {onExpandView && (
          <OrgToolButton label={L('org.expandView')} onClick={onExpandView} data-action="expand-view">
            <ExpandScreenGlyph size={20} />
          </OrgToolButton>
        )}
      </div>
      <div
        ref={scrollRef}
        className="sq-struct-scroll"
        data-testid={expanded ? 'squad-struct-scroll-expanded' : 'squad-struct-scroll'}
        onMouseDown={onDown}
        onMouseMove={onMove}
        onMouseUp={onUp}
        onMouseLeave={onUp}
        // 일반 휠이 판을 스크롤하게 되면서(PW-3454) 왼쪽 · 오른쪽 끝에 닿은 가로 쓸기가 페이지로 넘어가 맥 크롬 «뒤로 가기»가 걸리지 않게 한다(리뷰 1회차)
        style={{ overscrollBehaviorX: 'contain' }}
      >
        <div data-testid="squad-struct-room" style={roomStyle(room, Math.round(size.w * zoom), Math.round(size.h * zoom))}>
          <div ref={sizerRef} className="sq-struct-sizer" style={{ width: Math.round(size.w * zoom), height: Math.round(size.h * zoom) }}>
            <div
              ref={treeRef}
              className="sq-struct-tree"
              style={{ transform: `scale(${zoom})` }}
              data-scale={zoom.toFixed(2)}
              data-line-style={lineStyle}
              onMouseLeave={() => setFocus(null)}
            >
              <BezierConnectors containerRef={treeRef} scale={zoom} lineStyle={lineStyle} />
              {renderNode(view.root)}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * 사진 없는 사람 — 조직도 «트리» 탭 구성원 카드와 같은 빈 사람 그림(pivit-work orgChartData.ts DEFAULT_AVATAR_SVG 와 같은 모양·색).
 * 조직도는 앱이 그림 주소로 넣어 주지만 이 판은 사진 주소만 받으므로 같은 그림을 여기서 그린다.
 */
function BlankPerson() {
  return (
    <svg className="avatar-sm" width={32} height={32} viewBox="0 0 24 24" fill="none" aria-hidden data-testid="squad-struct-blank-photo">
      <circle cx="12" cy="12" r="12" fill="var(--colors-grayLight-200)" />
      <circle cx="12" cy="9" r="3.5" fill="var(--colors-grayLight-400)" />
      <path d="M4.5 20.5c0-3.5 3.2-6 7.5-6s7.5 2.5 7.5 6" fill="var(--colors-grayLight-400)" />
    </svg>
  );
}

/** 사람 카드 2줄 — 주 소속 조직 단위 이름(§5-6 «사람 노드»와 같은 값 · `미배정` · `대표 직속`). */
function unitText(L, person) {
  const kind = person?.unitKind;
  if (kind === 'unit' && person?.unitName) return person.unitName;
  return L(`list.unit.${kind === 'ceo' || kind === 'ceoDirect' ? kind : 'unassigned'}`);
}
