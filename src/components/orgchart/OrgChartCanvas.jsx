import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import Icon from '../shared/Icon.jsx';
import { useOrgEntity } from './orgEntityContext.js';
import ModalShell from '../shared/ModalShell.jsx';
import OrgChartViewport from './OrgChartViewport.jsx';
import OrgListView from './OrgListView.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import OrgTabNav from './OrgTabNav.jsx';
import ProfileModal from './ProfileModal.jsx';
import { PositionsContext, ModalContext, MoveContext, DragContext, MemberPatchContext, NodeStatusContext, FocusedMemberContext } from './contexts.js';
import { loadPositions, savePositions, collapsedStorageKey, loadCollapsed, saveCollapsed } from './hooks.js';
import { OrgLabelsContext, makeOrgLabels } from './orgchart-labels.jsx';
import { useOrgChrome, usePinPageX, ORG_VIEW_ATTR } from './orgChrome.js';

/** 조직도 본문 표지 — 이 안에서 굴린 세로 휠로 머리 · 탭 줄이 접히고 펴진다(orgChrome.js · pivit-work PW-3314). */
const orgView = { [ORG_VIEW_ATTR]: '' };

// 조직 축 탭 노출 여부. 소비처가 아직 구현이 끝나지 않은 축을 닫을 수 있게 한다
// (pivit-work PW-249 — 프로젝트 축 phase 게이트). 기본값은 노출이라 기존 화면은 그대로다.
// 가운데 탭은 「리스트」(Figma 16610:35972 · 2026-10-25) — 누르면 onSubTabChange('list'). prop 이름은 그대로 둔다.
// highlight `{ unitIds }` — 회사 루트부터 내 소속까지의 단위 id. 주면 그 길의 연결선을 강조한다
// (pivit-specs org-chart-public-card-spec.md §5.4-B). 안 주면 강조가 없다 — 다른 화면은 넘기지 않는다.
// workspaceId — 접힘 상태를 조직마다 브라우저에 기억할 때 쓴다(§5.4 「상태 유지」). 안 주면 이번 화면에서만 기억한다.
// asOf — 기준일 { value, min, max, onChange, label?, caption?, note?, locale?, display?, pickerLabels? }.
//   캔버스 왼쪽 툴바의 달력 버튼이 된다(Figma 17755:26872). 안 주면 버튼이 없다.
// density / onDensityChange — 보이는 정보의 양 'all' | 'leaders' | 'count' (Figma 17755:26846).
//   안 주면 캔버스가 세션 안에서 스스로 기억한다(기본 'all').
// onDownloadImage({ element, orgData }) — 「이미지로 다운」(17755:26909)을 호스트가 직접 처리할 때.
//   안 주면 캔버스가 지금 펼쳐진 조직도를 JPG 로 바로 내려받는다(exportOrgChartImage.js).
// memberPatches — { [member.id]: { workHours, attendance, … } }. 사람 카드 몇 칸만 바꿀 때 orgData 를 새로 넘기지
//   않고 이것으로 덧씌운다 — orgData 가 새 객체면 끌어 둔 위치·화면 자리가 처음으로 돌아간다(pivit-work PW-2210).
// expandable — «전체 화면»(17755:26946) 버튼. 기본 true. 누르면 같은 조직도를 화면 가득한 창에 띄운다 —
//   리포트 보기 창과 같은 틀(ModalShell)이다.
// view / onViewChange — 같은 카드 안의 보기 'tree' | 'list' (Figma 17788:33051 · 2026-10-28). 왼쪽 툴바 맨 앞
//   세그먼트(트리 · 리스트)로 바꾼다. 리스트는 같은 orgData 를 한 줄에 한 사람인 표로 편다(OrgListView) —
//   옛 「리스트」 탭이 이 안으로 들어왔다. 안 주면 캔버스가 세션 안에서 스스로 기억한다(기본 트리).
// renderList(leading) — 리스트 보기 자리(.canvas-area.is-list)에 OrgListView 대신 그릴 것. `leading` 은 툴바 맨 앞에
//   둘 트리/리스트 전환이다(pivit-work PW-2374 — 앱은 정본 명단 표 OrgMemberListCanvas 에 `leading` 으로 넘긴다).
//   안 주면 OrgListView 그대로다.
// renderIso(leading) — 셋째 보기 «입체»(pivit-work PW-2616 · 기획 조직도 §3-D-0 «전환» v3.49 임시 적용). 주면 전환이
//   «트리 / 리스트 / 입체» 셋이 되고, 그 보기 자리에 그린다(보기 전용 · 기둥 무대의 조직도 쪽). 안 주면 지금처럼 둘이다.
//   트리·리스트에서 맨 위 «스쿼드» 탭을 누르면 트리가 누운 뒤 탭을 옮긴다(동작 줄이기면 바로 옮긴다).
// locale — 리스트 보기의 정렬 글자 순서.
// showListTab — 옛 「리스트」 탭 스위치. 받아도 아무 일도 하지 않는다(탭이 없다).
// 펼친 조직만 사람을 받는 호스트용(pivit-work PW-1137) — 셋 다 안 주면 지금과 같다.
//   onCollapsedIdsChange(ids) — 접힌 조직 id 집합(Set)이 정해질 때마다(처음 열 때 · 기억해 둔 접힘을 읽은 뒤 · 여닫을 때 · 전체 펼치기·접기).
//   renderNodeStatus(node) — 사람 목록을 아직 못 받은 조직의 사람 자리에 그릴 것(«불러오는 중» · 실패 줄). null 이면 안 그린다.
//     조직 카드의 `node.memberCount` 를 주면 사람을 아직 안 받은 조직에도 접기 배지가 선다.
//   refitOnDataChange — false 면 orgData 를 새로 지어도 첫 화면 위치로 돌아가지 않는다(사람을 받아 다시 지을 때). 기본 true.
// focusMember — { id, unitIds, key }. 다른 화면이 주소로 사람을 지목해 열 때(pivit-work PW-1137 · pivit-specs
//   org-chart-public-card-spec §9-0 · §5.4 엣지 2). `key` 가 바뀔 때마다 `unitIds`(회사 카드부터 그 사람이 선 카드까지)를
//   펼치고(접힘 기억에도 적는다), 그 사람 카드가 그려지면 배율은 그대로 두고 화면 가운데로 옮긴 뒤 브랜드 2px 테두리로 강조한다.
//   캔버스를 끌거나 · 다른 카드를 누르거나 · 빈 곳을 누르면 강조가 사라진다(그 카드를 누르면 남는다). 안 주면 지금과 같다.
export default function OrgChartCanvas({ orgData: initialOrgData, icons, statIcons, baseUrl = '', onMemberClick, renderAvatar, editMode = false, onSubTabChange, findSubordinates, adminMode: adminModeProp = false, onAdminModeChange, showGrade = false, showProjectTab = false, lineStyleLabel: lineStyleLabelProp, labels, asOf, highlight, workspaceId, density: densityProp, onDensityChange, onDownloadImage, expandable = true, memberPatches, view: viewProp, onViewChange, renderList, renderIso, locale, /* 탭 줄 끝 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567) — 안 주면 지금과 같다 */ titleHelp, onCollapsedIdsChange, renderNodeStatus, refitOnDataChange = true, focusMember }) {
  // 화면 문구 — 소비자가 번역을 넘긴다(PW-705). 안 넘기면 한국어 기본값.
  const L = useMemo(() => makeOrgLabels(labels), [labels]);
  // 법인 고르기(pivit-work PW-3939 · 정책 §5) — 법인이 하나면 null
  const entityPicker = useOrgEntity()?.picker ?? null;
  // `lineStyleLabel` 은 `labels` 보다 먼저 생긴 자리라 그대로 받는다 — 주면 그것이 이긴다.
  const lineStyleLabel = lineStyleLabelProp || L('org.lineStyle');
  const [orgData, setOrgData] = useState(initialOrgData);
  const [dropTarget, setDropTarget] = useState(null);
  // 연결선 직각(기본) ↔ 곡선 — 세션 상태다. 새로고침하면 직각으로 돌아온다.
  // 직각이 기본인 까닭: 형제 조직의 선이 상위 부서 아래 한 가로줄에서 갈라진다(pivit-work PW-1820, 2026-10-14 회의).
  // 전체 펼치기·접기는 트리 모양을 바꾸는 버튼이라 이 값은 건드리지 않는다.
  const [lineStyle, setLineStyle] = useState('ortho');
  // 보이는 정보의 양 — 호스트가 주면 그 값, 아니면 세션 상태(기본 전체).
  const [densityState, setDensityState] = useState('all');
  const density = densityProp ?? densityState;
  const changeDensity = useCallback((next) => {
    if (densityProp === undefined) setDensityState(next);
    onDensityChange?.(next);
  }, [densityProp, onDensityChange]);
  // 첫 화면은 전체 펼침(빈 집합)이다. 기억해 둔 접힘이 있으면 그대로 연다(§5.4 엣지 8).
  // 기억해 둔 id 가 지금 트리에 없으면(조직 개편) 아무 노드도 안 접힐 뿐이다(엣지 3).
  const collapseKey = collapsedStorageKey(workspaceId);
  const [collapsedIds, setCollapsedIds] = useState(() => loadCollapsed(collapseKey));
  // 주소로 지목한 사람 — 그 카드까지 펼치고 강조한다(focusMember). 같은 key 는 한 번만.
  const [focusedId, setFocusedId] = useState(null);
  const focusKey = focusMember?.key ?? null;
  const [seenFocusKey, setSeenFocusKey] = useState(null);
  if (focusKey != null && focusKey !== seenFocusKey) {
    setSeenFocusKey(focusKey);
    setFocusedId(focusMember.id);
    const open = focusMember.unitIds ?? [];
    if (open.some((id) => collapsedIds.has(id))) {
      const next = new Set([...collapsedIds].filter((id) => !open.includes(id)));
      saveCollapsed(collapseKey, next);
      setCollapsedIds(next);
    }
  }
  const dismissFocus = useCallback(() => setFocusedId(null), []);
  const pageFocus = useMemo(
    () => (focusKey != null && focusedId != null ? { id: focusedId, key: focusKey } : null),
    [focusKey, focusedId],
  );
  // 호스트에 접힘을 알린다 — 펼친 조직만 사람을 받는 호스트가 무엇을 받을지 정한다(PW-1137).
  const collapsedChangeRef = useRef(onCollapsedIdsChange);
  useEffect(() => { collapsedChangeRef.current = onCollapsedIdsChange; });
  useEffect(() => { collapsedChangeRef.current?.(collapsedIds); }, [collapsedIds]);
  // «전체 화면» 창 — 페이지 캔버스와 같은 트리·접힘·연결선·보이는 양을 본다. 팬·줌만 따로다.
  const [expanded, setExpanded] = useState(false);
  // 보기(트리 ↔ 리스트) — 호스트가 주면 그 값, 아니면 세션 상태(기본 트리).
  const [viewState, setViewState] = useState('tree');
  const view = viewProp ?? viewState;
  const changeView = useCallback((next) => {
    if (viewProp === undefined) setViewState(next);
    onViewChange?.(next);
  }, [viewProp, onViewChange]);

  // 외부 데이터가 바뀌면 로컬 편집 상태를 재초기화 (render 중 조정 패턴).
  // 접힘은 사용자가 고른 상태라 두고 간다 — 기준일을 바꿔도 접어 둔 조직은 접힌 채다.
  const [prevInitialOrgData, setPrevInitialOrgData] = useState(initialOrgData);
  if (prevInitialOrgData !== initialOrgData) {
    setPrevInitialOrgData(initialOrgData);
    setOrgData(initialOrgData);
  }

  const [positions, setPositions] = useState(loadPositions);
  const updatePosition = useCallback((id, pos) => {
    setPositions(prev => {
      const next = { ...prev, [id]: pos };
      savePositions(next);
      return next;
    });
  }, []);
  const resetPositions = useCallback(() => {
    setPositions({});
    savePositions({});
  }, []);

  const moveMember = useCallback((sourceNodeId, sourceIndex, targetNodeId, insertIndex) => {
    setOrgData(prev => {
      const next = JSON.parse(JSON.stringify(prev));

      function findNode(node, id) {
        if (node.id === id) return node;
        if (node.children) {
          for (const child of node.children) {
            const found = findNode(child, id);
            if (found) return found;
          }
        }
        return null;
      }

      const sourceNode = findNode(next, sourceNodeId);
      const targetNode = findNode(next, targetNodeId);
      if (!sourceNode || !targetNode || !sourceNode.members) return prev;

      const [member] = sourceNode.members.splice(sourceIndex, 1);
      if (!member) return prev;
      if (!targetNode.members) targetNode.members = [];
      targetNode.members.splice(insertIndex, 0, member);

      return next;
    });
  }, []);

  // 출퇴근 시간 / 휴가는 항상 표시. adminMode 는 consumer 가 사용자 role 기반으로 제어.
  const adminMode = adminModeProp;

  const [selectedMember, setSelectedMember] = useState(null);
  const openModal = useCallback((member) => {
    if (onMemberClick) onMemberClick(member);
    else setSelectedMember(member);
  }, [onMemberClick]);
  const closeModal = useCallback(() => setSelectedMember(null), []);

  // 맨 위 «스쿼드» 탭 — 트리·리스트에서 누르면 트리가 누운 뒤 옮긴다. 그다음 스쿼드 탭 무대가 입체 조직도에서 날아간다
  // (기획 스쿼드 §5-7 «진입» v3.49 임시 적용). «입체»에서는 바로 옮긴다 — 무대가 그 모습 그대로 날아간다.
  const [lying, setLying] = useState(false);
  const lyingTimer = useRef(0);
  useEffect(() => () => clearTimeout(lyingTimer.current), []);
  const goTab = useCallback((tab) => {
    const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if (tab !== 'squad' || !renderIso || view === 'iso' || reduce || lying) {
      onSubTabChange?.(tab);
      return;
    }
    setLying(true);
    lyingTimer.current = setTimeout(() => onSubTabChange?.(tab), 600);
  }, [onSubTabChange, renderIso, view, lying]);

  // 트리/리스트 전환(17788:33262) — 페이지 캔버스의 왼쪽 툴바 맨 앞. 전체 화면 창에는 없다.
  const viewSwitch = (
    <SegmentedControl
      className="org-view-switch"
      items={[
        { value: 'tree', label: L('org.view.tree'), testId: 'org-view-tree' },
        { value: 'list', label: L('org.view.list'), testId: 'org-view-list' },
        ...(renderIso ? [{ value: 'iso', label: L('org.view.iso'), testId: 'org-view-iso' }] : []),
      ]}
      value={view}
      onChange={changeView}
      ariaLabel={L('org.view')}
    />
  );

  // 뷰포트가 받는 것 — 페이지 캔버스와 전체 화면 창이 같은 값을 본다.
  const viewportProps = {
    orgData,
    collapsedIds,
    setCollapsedIds,
    collapseKey,
    resetPositions,
    lineStyle,
    onLineStyleChange: setLineStyle,
    density,
    onDensityChange: changeDensity,
    asOf,
    highlight,
    icons,
    baseUrl,
    editMode,
    adminMode,
    showGrade,
    L,
    lineStyleLabel,
    onDownloadImage,
    refitOnDataChange,
  };

  // 열 때 · 탭을 바꿀 때 머리 · 탭 줄이 보이는 채로 열고, 본문 휠로 접고 편다(§5.1 «탭 줄 숨김»)
  useOrgChrome();
  usePinPageX();

  return (
    // scale 은 카드 드래그가 화면 좌표를 캔버스 로컬 좌표로 되돌릴 때 쓴다(PW-248) — 뷰포트가 넣는다.
    <OrgLabelsContext.Provider value={L}>
    <MemberPatchContext.Provider value={memberPatches ?? null}>
    <NodeStatusContext.Provider value={renderNodeStatus ?? null}>
    <FocusedMemberContext.Provider value={focusedId}>
    <PositionsContext.Provider value={{ positions, updatePosition }}>
    <ModalContext.Provider value={{ openModal }}>
    <MoveContext.Provider value={{ moveMember }}>
    <DragContext.Provider value={{ dropTarget, setDropTarget }}>
      {!onMemberClick && <ProfileModal member={selectedMember} onClose={closeModal} statIcons={statIcons} baseUrl={baseUrl} renderAvatar={renderAvatar} adminMode={adminMode} findSubordinates={findSubordinates} />}

      {/* 조직도 탭 본문 — 평소엔 상자 없이 고정 자리 부품들을 묶기만 하고, 화면이 낮으면 스크롤 칸이 된다(org_chart.css · PW-3314) */}
      <div className="org-tree-page">
      {/* 제목 줄 — 탭 오른쪽 같은 줄에 서브라인(§5.1 «제목 줄» · PW-3314) */}
      <div className="content-header org-head org-title-row" {...orgView}>
        <OrgTabNav active="orgchart" onSubTabChange={goTab} showProjectTab={showProjectTab} L={L} help={titleHelp} />
        <div className="header-subtitle">
          <b>{L('org.totalHeadcount')}</b>
          <span className="dot">&#8729;</span>
          {/* 머리글은 회사 카드와 다른 문구를 받을 수 있다 — 회사 카드에만 `· 미배정 N` 을
              붙이는 소비자가 `summaryCount` 로 머리글 문구를 따로 준다. 없으면 카드와 같다. */}
          <span className="brand-count">{orgData?.summaryCount ?? orgData?.count ?? ''}</span>
          {/* 지난 날짜를 보는 중이면 그 사실을 인원 줄에 잇는다 — 「2026-03-01 기준 · 보기 전용」 */}
          {asOf?.note && (
            <>
              <span className="dot">&#8729;</span>
              <b data-testid="org-asof-note">{asOf.note}</b>
            </>
          )}
        </div>
      </div>

      {/* 끌기 안내 — 시안(16596:49052)은 머리글 줄 오른쪽 끝, 캔버스 위에 둔다. 끌 것이 없는 리스트 보기에는 없다. */}
      {view === 'tree' && (
        <div className="drag-hint org-drag-hint" {...orgView}>
          <Icon src={icons.expand} size={14} color="var(--text-brand-tertiary)" baseUrl={baseUrl} />
          <span>{L('org.dragHint')}</span>
        </div>
      )}

      {view === 'iso' && renderIso ? (
        // 입체 보기 — 기둥 무대의 조직도 쪽(보기 전용). 트리·리스트와 같은 카드 자리(.canvas-area 고정 자리)에 선다
        <div className="canvas-area is-iso org-view-canvas" data-testid="org-canvas-iso" {...orgView}>
          <div className="org-toolbar ol-toolbar org-iso-toolbar">{entityPicker && <span className="oe-picker-row">{entityPicker}</span>}{viewSwitch}</div>
          {renderIso(viewSwitch)}
        </div>
      ) : (
        <div className={`org-lie-wrap${lying ? ' is-lying' : ''}`} data-testid="org-lie-wrap">
          {view === 'list' ? (
            // 리스트 보기 — 트리와 같은 카드 자리(.canvas-area)에 표를 편다. 팬·줌은 없다.
            <div className="canvas-area is-list org-view-canvas" data-testid="org-canvas-list" {...orgView}>
              {renderList ? renderList(viewSwitch) : (
                <OrgListView
                  orgData={orgData}
                  leading={viewSwitch}
                  asOf={asOf}
                  onOpenMember={openModal}
                  L={L}
                  baseUrl={baseUrl}
                  locale={locale}
                />
              )}
            </div>
          ) : (
            <OrgChartViewport {...viewportProps} pageView toolbarLeading={viewSwitch} onExpandView={expandable ? () => setExpanded(true) : undefined} focusMember={pageFocus} onFocusDismiss={dismissFocus} />
          )}
        </div>
      )}
      </div>

      {expanded && view === 'tree' && (
        <ModalShell
          ariaLabel={L('tab.orgchart')}
          closeLabel={L('org.closeExpandView')}
          onClose={() => setExpanded(false)}
          footer={null}
          className="org-expand-shell"
          bodyClassName="org-expand-body"
          testId="org-expand-modal"
          closeTestId="org-expand-close"
        >
          <OrgChartViewport {...viewportProps} expanded />
        </ModalShell>
      )}
    </DragContext.Provider>
    </MoveContext.Provider>
    </ModalContext.Provider>
    </PositionsContext.Provider>
    </FocusedMemberContext.Provider>
    </NodeStatusContext.Provider>
    </MemberPatchContext.Provider>
    </OrgLabelsContext.Provider>
  );
}
