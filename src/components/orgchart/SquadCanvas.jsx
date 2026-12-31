/**
 * 조직도 — 스쿼드 뷰 (스쿼드 원장 관리 · 팀원 할당 · 배치 매트릭스).
 *
 * 정본 기획: `screen-org-chart-squad.policy.md` v3.7
 * 디자인 시안: `조직도-renewal-with-public-card/org-chart-v2.jsx` 의 `SquadView`
 *
 * 시안과 다른 점 — 실서비스로 옮기며 의도적으로 바꾼 것들:
 *  1. **키가 이름이 아니라 `userId`** 다. 시안은 데모라 동명이인이 없지만 실조직에는 있다.
 *  2. **상태·역할은 서버 코드값**(`planned|active|done|archived`, `lead|member`)을 그대로
 *     받고 라벨은 `squad-constants.js` 가 해석한다 — 코드값이 화면에 새지 않는 단일 지점.
 *  3. **로컬에서 데이터를 고치지 않는다.** 모든 편집은 `on*` 콜백으로 부모에 올리고,
 *     부모가 낙관적 반영·롤백을 책임진다. 콜백이 없으면 그 버튼을 **렌더하지 않는다** —
 *     핸들러 부재를 "데모 모드" 로 흡수하면 저장된 것처럼 보이는 가짜 저장이 된다.
 *  4. 이모지 글리프 대신 인라인 SVG(`squadIcons.jsx`).
 *
 * **생김새는 프로젝트 탭(`ProjectCanvas`)이 정본이다.** 같은 조직도 안의 이웃 탭이라
 * 카드 그리드(`pj-cards-grid`)·카드(`pj-card`)·상태 점(`pj-card-status`+`pj-status-dot`)·
 * 진행 바(`pj-progress-bar`)·멤버 표(`pj-table`/`pj-th`/`pj-td`/`pj-member-*`)를 그대로
 * 가져다 쓰고, 스쿼드에만 있는 조각만 `org_squad.css` 의 `sq-*` 로 정의한다.
 * 인라인 스타일에는 **데이터에서 오는 값**(스쿼드 색·계산된 폭·팝오버 좌표)과 z 층만 남긴다.
 *
 * 프로젝트 연결(`SquadProject`)은 카드의 「담당 프로젝트」 칸(`SquadProjectSection`)이 그린다
 * (PW-1428). `squad.projects` 를 넘긴 스쿼드에만 칸이 생긴다 — 안 넘기면 종전 카드 그대로다.
 */

import { useState, useMemo, useCallback, useEffect, useRef } from 'react';
import { useOrgEntity } from './orgEntityContext.js';
import { EntityBadge, EntityCountBadge } from './EntityParts.jsx';
import Icon from '../shared/Icon.jsx';
import useKeepCellPlaced, { CELL_LIFT_RATIO, findCellScroller, scrollRoomOf } from './useKeepCellPlaced.js';
import Button from '../shared/Button.jsx';
import DateInput from '../shared/DateInput.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import ChipFold from '../shared/ChipFold.jsx';
import OrgTabNav from './OrgTabNav.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import SquadFormCard from './SquadFormCard.jsx';
import SquadProjectSection from './SquadProjectSection.jsx';
import SquadGraphView from './SquadGraphView.jsx';
import SquadGroupPanel from './SquadGroupPanel.jsx';
import SquadPillarStage from './SquadPillarStage.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import AssignmentGrid from './AssignmentGrid.jsx';
import {
  CapacityBar,
  SquadComposition,
  SquadAssignPopover,
  SquadHistoryPopover,
} from './SquadPieces.jsx';
import {
  CAPACITY,
  SQUAD_PALETTE,
  SQUAD_MENU_Z,
  SQUAD_MODAL_Z,
  SQUAD_ANCHOR_MORE,
  SQUAD_ANCHOR_STATUS,
  avatarFontPx,
  avatarLabelLayout,
  capacityState,
  fmtYmd,
  isCapacityIdle,
  isCapacityUnset,
  isCountedStatus,
  leadOf,
  planSegments,
  plannedTotalPct,
  squadCountOf,
  squadStatusMeta,
  transitionsFrom,
  unsetCapacityCount,
} from './squad-constants.js';
import {
  LeadStarIcon, CalendarIcon, WarningIcon, LockIcon, SearchIcon,
  CloseIcon, MoreIcon, ChevronDownIcon, PlusIcon, CheckIcon, EditIcon, LeadTag,
} from './squadIcons.jsx';
import { useDismissLayer } from './hooks.js';
import { orderSquadsByGroups } from './squadStructureLayout.js';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import PhotoOr from './PhotoOr.jsx';
import SquadLeaderPicker from './SquadLeaderPicker.jsx';
import { MEMBER_STATUSES } from './constants.js';
import { OrgLabelsContext, makeOrgLabels, rich, squadStatusText } from './orgchart-labels.jsx';

import { todayIsoInZone } from '../shared/calendarDate.js';
import { clampToToday } from './squadEffectiveDate.js';
import LoadingState from '../shared/LoadingState.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import { ORG_VIEW_ATTR, forgetOrgChromePageScroll, useOrgChrome, useOrgChromeEdgeReveal, useOrgChromeHidden, usePinPageX } from './orgChrome.js';
import { FoldToggleGlyph } from '../shared/lineIcons.jsx';
import { spanText } from '../shared/displayDay.js';

/** 나간 사람 — 새 리드로 세울 수 없다(서버 `rejectResignedAssignees` 와 같다). */
const LEFT = new Set(['terminated']);
/** 묶음 헤드로 고를 수 없는 재직 상태(엣지 89). */
const NOT_HEADABLE = new Set(['terminated', 'on_leave']);

/**
 * 셀 툴팁의 마지막 줄 — 이 셀을 눌렀을 때 무엇을 할 수 있는지.
 * 본인 행은 «내 캐파 설정» 이 정상 경로라 관리자 문구와 다르게 안내한다(§5-3.7).
 */
function cellHint(L, isMine, editable) {
  if (isMine) return L('squad.tip.clickMyCapacity');
  // 타인 셀에서 열리는 것은 ①·③ 뿐이다 — 「캐파 편집」 을 약속하면 비활성 슬라이더가
  // 버그로 읽힌다(§5-3.9 2).
  return editable ? L('squad.tip.clickEditShare') : '';
}

/**
 * 「캐파 사용」 열의 아래 문구 (§5-3.2 상태표).
 *
 * 합계 0 은 두 가지 이유로 생긴다 — 정말 배정이 없거나, 배정은 있는데 **캐파가 아직
 * 아무도 정해지지 않아 합계에서 빠진** 것이다. 둘을 같은 「미배정」 으로 쓰면 왜 0인지
 * 화면이 설명하지 못한다(§10-A19).
 */
function capacityNote(L, { total, diff, count, unsetCount }) {
  if (total === 0) return L(unsetCount > 0 ? 'squad.matrix.noteExcluded' : 'squad.matrix.noteUnassigned');
  if (diff > 0) return L('squad.matrix.noteOver', { diff, count });
  return L('squad.matrix.noteSlack', { diff: -diff, count });
}

/**
 * 스쿼드에 새로 넣을 수 있는 사람인가 — **판정은 호스트가 한다**(PW-1056).
 *
 * 호스트가 `person.assignable` 을 넘기면 그 값을 그대로 쓴다. 서버가 쓰는 재직상태
 * 코드값과 이 캔버스가 비교하던 코드값이 달라서(서버 퇴사 = `terminated`, 여기 =
 * `resigned`) 퇴사자가 후보에 남고 고르면 서버가 거절했다 — 규칙을 화면이 따로 들고
 * 있으면 이렇게 갈린다. 값이 없을 때(데모·옛 호스트)만 아래 폴백으로 거른다.
 */
function isAssignable(person) {
  if (typeof person.assignable === 'boolean') return person.assignable;
  const s = person.employmentStatus;
  return s !== 'terminated' && s !== 'resigned' && s !== 'on_leave' && s !== 'leave';
}

/** 표의 칸을 그 칸 아래로 여는 배정 편집 창이 다 들어갈 자리로 옮긴다(카드 보기 · 「내 캐파」 버튼 · 가리켜 온 배정).
    가로로는 가운데 — 매트릭스 오른쪽에 고정된 «캐파 사용» 열 밑에 내 칸이 깔리지 않게.
    세로는 화면 위쪽(약 4분의 1)으로 더 올린다 — 칸 아래로 여는 창의 «개인 캐파 사용» 칸까지 화면에 들어오게.
    위에 고정된 머리 띠 밑으로는 올리지 않는다(4분의 1 지점이 그보다 아래다). */
function scrollCellForPopover(cell) {
  cell.scrollIntoView?.({ block: 'center', inline: 'center' });
  const lift = cell.getBoundingClientRect().top - window.innerHeight * CELL_LIFT_RATIO;
  if (lift > 0) {
    // 칸 되돌리기(useKeepCellPlaced)와 같은 상자를 본다(PW-3526 리뷰 1회차)
    (findCellScroller(cell) || window).scrollBy?.(0, lift);
  }
  // 올린 순간 전체 스크롤 길이 — 칸 지키기가 이보다 페이지가 길어지면 칸을 마저 올린다(PW-3526 로컬 확인 46)
  return scrollRoomOf(findCellScroller(cell));
}

export default function SquadCanvas({
  /** 탭 줄 끝 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  squads = [],
  /**
   * 「오늘」을 셀 시간대(IANA, 예 `Asia/Seoul`). 새 스쿼드 시작일 기본값과 「종료일 지남」
   * 판정에 쓴다. 비우면 브라우저 시간대 (PW-963).
   */
  timeZone,
  /**
   * 명부. 항목의 `avatar` 는 **이름 글자**(이니셜 규칙)이고, 프로필 **사진 주소**는
   * 별도 필드 `photoUrl` 이다 — 한 필드에 두 뜻을 담으면 소비처가 글자로 그릴지
   * 이미지로 그릴지 알 수 없다. 사진이 없는 사람은 `photoUrl` 이 비어 있고, 그때만
   * 이름 글자 동그라미를 그린다.
   */
  people = [],
  /** `p013` — 스쿼드 원장 생성·수정·상태 전환·삭제 (hr_admin 전용). */
  canManageLedger = false,
  /** 할당 편집 버튼 노출 여부 (hr_admin·manager). */
  canEditAssignments = false,
  /**
   * «한눈에» 무대에서 사람을 끌어 놓아 배정 — `({ userId, name, squadId, projectId, viaSquadId, withSquad }) => Promise<{ status, message?, squadSaved? }>`.
   * status: ok · gone(창을 닫고 호스트가 알린다) · forbidden · blocked(다시 눌러도 안 된다) · failed(다시 시도). 안 주면 끌 수 없다(§5-7-A · PW-3890)
   */
  onStageAssign,
  /** 저장을 기다리다 창이 사라진 뒤의 실패 글 — `(message) => void` */
  onStageAssignNotice,
  /** 권한 거절로 멈춘 확인 창을 닫았다 — 호스트가 권한 · 목록을 다시 읽는다 */
  onStageAssignStale,
  /** 확인 창의 «원장에서 계획 정하기» — `(projectId) => void` */
  onOpenProjectResource,
  /**
   * 읽기 모드의 멤버 0명 카드에 [+ 멤버를 추가하세요]를 둘지 — hr_admin · manager 만(조직도 스쿼드 정책서 §4 · §6 · PW-3330).
   * 누르면 툴바 [편집]과 같이 편집 모드로 들어가면서 그 카드의 [+ 팀원 추가] 창을 바로 연다(정책서 v3.82 §6 · PW-3526).
   * 0명 스쿼드엔 리드가 없어 리드 자격으로는 열리지 않는다.
   */
  canAddFromEmptyCard = false,
  /**
   * manager 의 편집 범위 — 배정 대상 **구성원**의 id 목록.
   * `null` 이면 전체 편집 가능(hr_admin). 빈 배열이면 편집 대상 없음.
   */
  editableUserIds = null,
  /**
   * 내가 **⭐리드인 스쿼드의 id 목록**(§5-3.9 ①③). 조직 역할과 무관한 **데이터 파생
   * 자격**이라 `editableUserIds`(조직 축)와 별개로 받는다 — 리드는 자기 스쿼드 안에서는
   * 조직 서브트리 밖 사람도 배분·구성할 수 있기 때문이다(크로스펑셔널 전제).
   */
  leadSquadIds = null,
  /**
   * 내가 **«스쿼드 편성» 권한을 받은 스쿼드**의 id 목록 (pivit-work PW-2635 · 스쿼드 정책 §5-8-B).
   * 리드처럼 스쿼드마다 따로 서는 자격이다. 그 카드에서는 원장(⋯ 수정·이력·삭제 · 상태 전환)과
   * ①③ 배정·비중 · ④ ⭐리드 지정이 열리고, 팀원 후보가 회사 전원이 된다. 다른 카드로 번지지 않는다.
   */
  organizerSquadIds = null,
  /** «+ 스쿼드 만들기»를 보이나 — 안 주면 `canManageLedger` 그대로다(«스쿼드 만들기» 권한자 · PW-2635). */
  canCreateSquad,
  /**
   * 편성 권한이 있는 카드 이름 옆 `편성 가능` 표시 (§5-8-B). 어드민에게는 그리지 않는다 — 모든 카드가 해당한다.
   */
  showOrganizerBadge = false,
  /**
   * 잠깐 강조할 카드 — 권한 알림을 누르고 들어온 길(§5-8-C). 그 카드로 내려가 테두리를 잠깐 강조한다.
   * 처리하면 `onHighlightSquadDone(found)` 를 부른다 — 카드가 없으면(그 사이 지워짐) `false`.
   */
  highlightSquadId = null,
  onHighlightSquadDone,
  /**
   * 로그인한 본인의 userId (§5-3.7).
   *
   * 캐파 사용의 **소유자는 본인**이라, 이 값이 있어야 «내 행은 역할·편집 모드와 무관하게
   * 열린다» 를 판정할 수 있다. 없으면(비로그인 미리보기 등) 본인 경로 없이 관리자
   * 규칙만 남는다 — 「내 캐파」 배너도 뜨지 않는다.
   */
  currentUserId = null,
  /**
   * 들어오자마자 열 배정 — `{ squadId, userId }` (pivit-work PW-2319).
   * 프로젝트 상세의 [스쿼드 뷰에서 내 캐파 조정] 처럼 «그 스쿼드의 내 캐파»를 가리켜 온 길이다.
   * 그 스쿼드 카드로 내려가 그 사람의 칸을 누른 것과 같은 배정 편집 팝오버를 연다(칸을 못 찾으면
   * 「내 캐파」 배너 버튼과 같은 자리). 고칠 수 없는 칸이거나 그 배정이 없으면 열지 않는다.
   * 한 번 처리하면 `onFocusMemberDone(opened)` 를 부른다 — 호스트가 주소에서 값을 지워 다시 열리지 않게.
   * `squads` 를 다 받은 뒤에 넘긴다(받기 전에 넘기면 «없음»으로 처리된다).
   */
  focusMember = null,
  onFocusMemberDone,
  loading = false,
  error = null,
  onRetry,
  /**
   * 저장·삭제·상태 전환 등 **조작이 실패했을 때** 부모가 보여줄 문구(PW-761).
   * 조회 실패(`error`)와 달리 목록은 그대로 두고 띠만 얹는다. 비우면 띠가 사라진다.
   */
  actionError = null,
  /** 실패 띠의 닫기. 안 넘기면 닫기 버튼을 그리지 않는다. */
  onDismissActionError,
  /** 닫기 버튼 문구 — 호스트가 번역해 넘긴다. 안 주면 `labels` 의 `squad.dismiss`. */
  actionErrorDismissLabel: actionErrorDismissLabelProp,
  /** 서버가 돌려준 폼 인라인 에러 — `{ name?, endDate? }` (409/422). */
  serverFormErrors = null,
  submitting = false,
  history = null,
  historyLoading = false,
  historyError = null,
  onLoadHistory,
  onCreateSquad,
  onUpdateSquad,
  onDeleteSquad,
  onChangeStatus,
  onUpsertMember,
  /**
   * 「캐파 설정 요청」 — 남의 캐파에 대해 ①·③ 권한자가 할 수 있는 **유일한 조치**(§5-3.9).
   *
   * 안 넘기면 팝오버의 요청 버튼이 아예 뜨지 않는다. 값을 대신 넣는 경로는 어디에도 두지
   * 않는다 — 두는 순간 캐파의 주인이 관리자로 되돌아간다.
   * `(squadId, userId) => Promise<void>`
   */
  onRequestCapacity,
  onRemoveMember,
  onSetLead,
  /**
   * 「추천 팀원」을 불러 달라는 요청 — `(squadId) => void` (§5-5 · PW-1155).
   *
   * **넘기면 추천 영역이 생긴다.** 추천은 `hr_admin` 에게만 보이므로(§5-5 결정 3) 호스트가
   * `hr_admin` 일 때만 넘긴다 — ⭐리드·`manager` 가 같은 드롭다운을 열어도 영역이 없다.
   * `[+ 팀원 추가]` 를 **연 순간** 한 번 부른다(절대규칙 5). 리드가 없는 스쿼드는 부르지 않고
   * 안내만 보인다. 에러의 [다시 시도] 도 이 함수를 다시 부른다.
   */
  onLoadMemberSuggestions,
  /**
   * 지금 열린 드롭다운의 추천 — `{ squadId, status, items }`.
   * `status`: `loading` · `error` · `ok` · `lead_unlinked` (`no_lead` 는 캔버스가 스스로 판정).
   * `items`: `[{ userId, name, epics, comments, repos, reviews }]` — 서버가 정렬·상한을 적용한 순서 그대로 그린다.
   * 이미 이 스쿼드에 배정된 사람은 캔버스가 곧바로 뺀다(엣지 58).
   */
  memberSuggestions = null,
  onMemberClick,
  /**
   * 그림 보기 «구조»·«연결» 툴바 [이미지로 다운](PW-2599 4회차) — ({ element, branch: 'tree' | 'link' }) => void | Promise.
   * 조직도 트리 탭과 같은 받기를 쓰게 호스트가 넘긴다. 안 주면 캔버스가 JPG 로 뜬다.
   */
  onDownloadGraphImage,
  /* 기준일(pivit-work PW-2697) — 그림 보기 «구조» 툴바의 [기준일]. { value, min, max, onChange, label?, locale?, note?, outOfRange? }.
     지난 날짜는 «구조»에서만 그린다 — 카드·한눈에 보기로 가면 오늘로 돌린다(onChange(max)). 안 주면 버튼이 없다. */
  structureAsOf,
  /* 머리 서브라인의 인원(pivit-work PW-3237) — 조직도 · 근무지 탭과 같은 «N명 +M 겸직» 글자.
     세 탭이 같은 줄 «전체 인원 ∙ …»을 보인다(근무지 화면 정책 §1 «서브라인»). 호스트가 조직도 탭 값을 그대로 넘긴다. */
  headcount,
  onSubTabChange,
  /**
   * ── 담당 프로젝트 칸 (PW-1428) ──
   * 각 `squad.projects`: `[{ id, name, description?, color?, status: 'planned'|'active'|'done',
   * progress, isPrimary, primarySquadName?, linkedSquads?: [{ squadId, name }], canOpen? }]`. `canOpen === false` 인 행은 원장 링크가 아니다(PW-2278).
   * 배열을 넘긴 스쿼드에만 칸이 생긴다.
   *
   * `projectOptions` — 조직의 모든 프로젝트 `[{ id, name, description?, status, color? }]`.
   * 추가 드롭다운 후보 = 이것 − 이 스쿼드에 이미 붙은 것(다른 스쿼드에 붙은 것은 후보 — N:M).
   */
  projectOptions = [],
  /**
   * 프로젝트 칸을 고칠 수 있는가 — `boolean` 또는 `(squadId) => boolean`(스쿼드마다 다르다:
   * 어드민 전체 · 매니저는 리드가 자기 조직인 스쿼드 · 리드는 자기 스쿼드).
   * 「할당 편집」 이 켜져 있을 때만 「+ 프로젝트 추가」·主 지정·✕ 가 보인다. 거짓인 스쿼드는
   * 편집 모드에서도 읽기 전용이고 칸 머리에 자물쇠가 선다.
   */
  canLinkProjects = false,
  /** 프로젝트 추가 겹창 후보 목록 아래 「+ 새 프로젝트 만들기」 (어드민 · p062). 거짓이면 그 줄을 그리지 않는다.
      2026-10-26 시안(17765:40299)은 겹창에서 뺐지만 기능(PW-1428)은 같은 겹창 모양으로 남긴다. */
  canCreateProject = false,
  /** 프로젝트 행을 눌렀을 때 — `(projectId) => void`. 主 지정·✕ 는 여기로 오지 않는다. */
  onOpenProject,
  /** 「선택 N개 추가」 — `(squadId, projectIds) => Promise`. 거절되면 드롭다운 안에 사유를 띄우고 열어 둔다. */
  onLinkProjects,
  /** 새 프로젝트 만들기 — `(squadId, { name, description }) => Promise`. 거절되면 `error.message` 를 폼에 띄우고 열어 둔다. */
  onCreateProject,
  /** 프로젝트 붙이기·만들기나 묶음 헤드 저장이 실패했는데 그사이 창 · 목록이 사라져 그 안에 쓸 수 없을 때 — `(message) => void`. */
  onProjectDetachedError,
  /** 主 지정 — `(projectId, squadId) => Promise`. 실패는 호스트가 `actionError` 로 알린다. */
  onSetPrimarySquad,
  /**
   * 연결 해제 — `(squadId, projectId) => Promise`. 主 가 아닌 행은 묻지 않고 해제한다.
   * 主 행인데 `linkedSquads` 에 다른 스쿼드가 있으면 「주 스쿼드 이전」 창을 먼저 연다
   * (새 主 지정 → 해제 순서로 두 콜백을 부른다).
   */
  onUnlinkProject,
  // 조직 축 탭 노출 여부. OrgChartCanvas 와 같은 계약 (pivit-work PW-249).
  // 조직 축 탭 — 시안(17788:33051)은 조직도 · 스쿼드. 옛 프로젝트 탭은 호스트가 켤 때만.
  showProjectTab = false,
  /**
   * 화면 문구 — 객체(`{ key: 문구 }`)나 함수(`(key, vars) => 문구`)로 번역을 넘긴다(PW-705).
   * 안 넘기면 한국어 기본값이다. 키 목록은 `orgchart-labels.jsx`.
   */
  labels,
  /** 처음 보기 — 앱은 `stage`(한눈에 · PW-2607 · §5-7). 안 넘기면 `card`. */
  defaultView = 'card',
  /** 참이면 카드 보기로 바꾼다 — 특정 스쿼드·내 캐파를 보러 온 링크가 «한눈에»에 가리지 않게. */
  openCardView = false,
  /** 조직도 탭을 눌러 들어왔을 때만 참 — 팀 → 스쿼드 움직임을 한 번 재생한다. 새로고침·주소로 들어오면 거짓. */
  playEntrance = false,
  /**
   * 묶음 층(트라이브·그룹 · PW-2599 · 기획 §5-6-A) — `groupLevelNames[0]` 아래 층 · `[1]` 위 층, 빈 배열 = 층 없음.
   * `squadGroups` = `{ id, level, name, color, headUserId, headActive, parentId }`. 스쿼드의 소속은 `squad.groupId`.
   * 바꾸는 콜백 넷은 `{ ok, field?, message? }` 를 돌려준다(`SquadGroupPanel` 머리 주석). 없으면 [묶음 관리] 를 그리지 않는다.
   */
  groupLevelNames = [],
  squadGroups = [],
  onSaveGroupLevels,
  onCreateGroup,
  onUpdateGroup,
  onDeleteGroup,
  /** 회사 설정 «스쿼드 장에게 매니저 일 맡기기» `{ lead, head }` — 켠 쪽의 바꾸기 확인 글이 달라진다 (기획 §5-8-A · 엣지 161). */
  managerDuty,
  /** 그림 보기 구조 갈래의 기능 조직 쪽 — 조직도 순서(깊이 우선)의 조직 단위 `{ id, name, depth }` · 회사 이름 */
  orgUnits = [],
  companyName = '',
  /** 그림 보기 구조 갈래의 근무지 쪽 — 필드 옵션 «근무지» 값을 순번 순으로(«사용 중»을 끈 값 포함 · PW-2599 7회차) */
  placeOrder = [],
  /**
   * «한눈에» 무대의 보는 방식 — '3d'(기둥을 세운 입체 · 기본) | '2d'(위에서 내려다본 평면). 주면 앱이 쥔다(사용자 선택을 기억할 때
   * `onStageDimensionChange` 와 함께). 안 주면 캔버스가 쥐어, 탭을 다시 눌러 무대를 새로 그려도 고른 방식이 남는다.
   */
  stageDimension,
  onStageDimensionChange,
}) {
  const [editMode, setEditMode] = useState(false);
  // 보기 — 화면 안 상태라 탭을 다시 열면 처음 보기로 돌아온다(주소·저장 없음)
  const [view, setView] = useState(defaultView);
  if (openCardView && view !== 'card') setView('card');
  const [stagePlay, setStagePlay] = useState(playEntrance);
  // [스쿼드] 탭을 다시 누르면 «한눈에»를 새로 재생한다 — 값이 바뀌면 무대를 새로 그린다.
  const [stageRun, setStageRun] = useState(0);
  // 무대의 보는 방식(2D · 3D) — 무대는 다시 그릴 때 새로 붙으므로 여기서 쥔다
  const [stageDimOwn, setStageDimOwn] = useState('3d');
  const stageDim = stageDimension ?? stageDimOwn;
  const changeStageDim = useCallback((next) => {
    if (stageDimension == null) setStageDimOwn(next);
    onStageDimensionChange?.(next);
  }, [stageDimension, onStageDimensionChange]);
  const [popover, setPopover] = useState(null); // { squadId, userId, x, y }
  const [addTarget, setAddTarget] = useState(null);
  const [addQuery, setAddQuery] = useState('');
  // 팀원 추가 겹창에서 고른 사람들 — 「추가」 를 눌러야 배정된다(시안 17765:40480: 고르기 → 확인).
  const [addPicked, setAddPicked] = useState([]);
  const [squadForm, setSquadForm] = useState(null);
  const [localErr, setLocalErr] = useState({});
  const [moreMenu, setMoreMenu] = useState(null);
  const [histFor, setHistFor] = useState(null);
  const [delAsk, setDelAsk] = useState(null); // { squadId, typed }
  const [statusMenu, setStatusMenu] = useState(null);
  const [statusAsk, setStatusAsk] = useState(null); // { squadId, to, kind, overloads }
  const [projTarget, setProjTarget] = useState(null); // 「+ 프로젝트 추가」 를 연 스쿼드 id
  const [groupPanel, setGroupPanel] = useState(false); // [묶음 관리] 패널(§5-6-A «자리»)
  // 「내 캐파」 배너가 «한눈에»에 보내는 요청 — 그 스쿼드의 내 기둥으로 옮겨 가 창을 연다(§4 배너 행 v3.48)
  const [stageFocus, setStageFocus] = useState(null); // { squadId, n }

  // 화면 문구 — 소비자가 번역을 넘긴다(PW-705). 안 넘기면 한국어 기본값.
  const L = useMemo(() => makeOrgLabels(labels), [labels]);
  // 법인(pivit-work PW-3939) — 고르기 · 딱지 · 흐림. 법인이 하나면 null
  const entityCtx = useOrgEntity();
  const entityPicker = entityCtx?.picker ?? null;
  // 사람 이름 뒤 법인 딱지(본사 사람 · 법인 하나인 회사는 없음) · 고른 법인 밖 사람은 흐리게(정책 §4 · §5)
  const entityBadgeOf = (userId) => (entityCtx ? <EntityBadge entity={entityCtx.badgeOf(userId)} /> : null);
  const entityDimOf = (userId) => (entityCtx?.dimOf(userId) ? ' oe-dim' : '');
  // 스쿼드 인원 — 법인을 골랐으면 «그 법인 m명 / 전체 n명»(§5), 아니면 지금 문구
  const squadCountText = (memberIds, fallback) => {
    const picked = entityCtx?.picked;
    const m = picked ? entityCtx.pickedCount(memberIds) : null;
    if (m == null) return fallback;
    return L('entity.pickedOfTotal', { entity: picked.shortName || picked.name, picked: m, total: memberIds.length });
  };
  const actionErrorDismissLabel = actionErrorDismissLabelProp || L('squad.dismiss');
  const statusText = (status) => squadStatusText(L, status);
  const idleHint = L('squad.capacityIdleHint');

  // 카드 메뉴는 **백드롭 없이** 바깥 클릭으로 닫는다 — 전면 백드롭은 뒤 화면 스크롤을
  // 통째로 죽인다(PW-109 · `useDismissLayer`). `position: absolute` 라 스크롤은 카드와
  // 함께 자연히 따라간다.
  /**
   * 셀·칩을 눌러 배정 편집 팝오버를 연다 (PW-109).
   *
   * 같은 앵커를 다시 누르면 **닫힌다** — 종전에는 전면 백드롭이 그 클릭을 삼켜 닫히는
   * 것처럼 보였는데, 백드롭을 걷어냈으므로 토글을 여기서 직접 준다. 다른 앵커를 누르면
   * 한 번 닫았다 다시 누를 것 없이 **그 셀로 갈아탄다**.
   *
   * `anchorEl` 은 배경 스크롤을 따라가기 위한 실측 대상이다.
   */
  const openAssignPopover = useCallback((squadId, userId, e, dx = 0) => {
    const el = e.currentTarget;
    // 누른 자리(클릭 지점)에 창을 붙인다 — 창 위 끝 = 누른 y, 위로 뒤집으면 창 아래 끝 = 누른 y(§5-3.8 규칙 1 · 2 · pivit-work PW-3454 12-17).
    // 키보드(Enter · Space)로 누르면 좌표가 없어(0, 0) 칸 아래 끝 + 8 · 칸 위 끝 − 10 으로 연다(누른 자리 없음)
    // 기준 좌표는 여는 순간 여기서 잰다 — 팝오버가 렌더 중 ref 를 읽지 않게 한다.
    const anchorRect = el.getBoundingClientRect();
    // 노드가 아니라 **셀렉터**를 넘긴다 — 값을 저장하면 이 셀이 다시 그려져 노드가
    // 바뀌는데, 옛 노드를 붙들면 팝오버가 앵커를 잃고 저 혼자 닫힌다(PW-109).
    const anchorSelector = el.dataset.testid ? `[data-testid="${el.dataset.testid}"]` : null;
    setPopover((cur) => (cur && cur.squadId === squadId && cur.userId === userId
      ? null
      : !e.clientX && !e.clientY
        ? { squadId, userId, x: anchorRect.left + 8, y: anchorRect.bottom + 8, anchorSelector, anchorRect }
        : { squadId, userId, x: e.clientX + dx, y: e.clientY, anchorSelector, anchorRect, atClick: true }));
  }, []);

  const moreMenuRef = useRef(null);
  const statusMenuRef = useRef(null);
  const closeMoreMenu = useCallback(() => setMoreMenu(null), []);
  const closeStatusMenu = useCallback(() => setStatusMenu(null), []);
  useDismissLayer(closeMoreMenu, moreMenuRef, SQUAD_ANCHOR_MORE, moreMenu != null);
  useDismissLayer(closeStatusMenu, statusMenuRef, SQUAD_ANCHOR_STATUS, statusMenu != null);

  /**
   * Escape 로 카드 위 레이어를 닫는다 (§4 — 메뉴·팝오버는 외부 클릭·Escape 로 닫힘).
   * 클릭아웃 배경만 두면 키보드로는 빠져나올 수 없고, 열린 배경이 다음 클릭을 전부
   * 가로채 화면이 멈춘 것처럼 보인다. 확인 모달은 파괴적 작업이라 Escape 로 닫지 않는다.
   */
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape') return;
      setStatusMenu(null);
      setMoreMenu(null);
      setAddTarget(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const peopleById = useMemo(() => {
    const map = new Map();
    people.forEach((p) => map.set(p.id, p));
    return map;
  }, [people]);
  const personOf = useCallback((id) => peopleById.get(id) || null, [peopleById]);
  // 폼 «소속 {층 이름}» 항목 — 맨 아래 층 묶음(이름 가나다). 2층이면 «위 묶음 › 묶음»(§4 생성·수정 폼 행)
  const groupOptions = useMemo(() => {
    if (!groupLevelNames.length) return null;
    const tops = new Map(squadGroups.filter((g) => g.level === 1).map((g) => [g.id, g]));
    return squadGroups
      .filter((g) => g.level === 0)
      .sort((a, b) => a.name.localeCompare(b.name, 'ko'))
      .map((g) => ({
        id: g.id,
        label: groupLevelNames.length === 2 ? `${tops.get(g.parentId)?.name || L('squad.struct.ungrouped')} › ${g.name}` : g.name,
      }));
  }, [groupLevelNames, squadGroups, L]);

  // 카드 보기 묶음(pivit-work PW-3687 · 기획 §5-6-A «카드 보기 묶음 머리 줄») — 층이 있으면 카드를 맨 아래 층 묶음 순서로 놓고
  // (그림 보기와 같은 순서 · 묶음 안은 받은 순서) 묶음이 바뀌는 자리에 묶음 구역 머리. 층이 없으면 순서·화면 그대로.
  // v3.86(pivit-work PW-3863) — 머리는 «묶음 구역 머리»: 색 띠 · {위 묶음 ›} · 이름 · «스쿼드 N · M명»(구성원 중복 없이) ·
  // 헤드 칩(아바타 · 호칭 · «{층}장» 딱지 · 표기만). 헤드 없음·휴직·퇴사면 점선 «{층}장 미지정» · 미분류 묶음은 칩 없음.
  const cardSquads = useMemo(
    () => orderSquadsByGroups(squads, groupLevelNames, squadGroups),
    [squads, groupLevelNames, squadGroups],
  );
  const cardGroupKeyOf = useCallback((sq) => {
    if (!groupLevelNames.length) return null;
    return squadGroups.some((gr) => gr.level === 0 && gr.id === sq.groupId) ? sq.groupId : 'none';
  }, [groupLevelNames, squadGroups]);
  const cardGroupHeads = useMemo(() => {
    const levels = groupLevelNames.length;
    if (!levels) return new Map();
    const level = groupLevelNames[0];
    const byKey = new Map();
    cardSquads.forEach((sq) => {
      const key = cardGroupKeyOf(sq);
      if (!byKey.has(key)) byKey.set(key, []);
      byKey.get(key).push(sq);
    });
    const out = new Map();
    byKey.forEach((list, key) => {
      const g = key === 'none' ? null : squadGroups.find((gr) => gr.level === 0 && gr.id === key);
      const parent = g && levels === 2 ? squadGroups.find((gr) => gr.level === 1 && gr.id === g.parentId) || null : null;
      const headPerson = g && g.headUserId && g.headActive ? personOf(g.headUserId) : null;
      const memberIds = new Set(list.flatMap((sq) => (sq.members || []).map((mb) => mb.userId)));
      const headTag = L('squad.cards.headTag', { level });
      const name = g ? g.name : L('squad.cards.ungroupedName', { level });
      const line = g
        ? L('squad.cards.groupHeadTitle', { level, name: g.name, head: L('squad.cards.headTitle', { tag: headTag, name: headPerson ? headPerson.name : L('squad.cards.headUnset') }) })
        : name;
      out.set(key, {
        key, group: g, parent, headPerson, headTag, name, memberIds,
        count: L('squad.cards.groupCount', { squads: list.length, people: memberIds.size }),
        title: parent ? L('squad.cards.groupHeadParent', { parent: parent.name, line }) : line,
      });
    });
    return out;
  }, [cardSquads, cardGroupKeyOf, groupLevelNames, squadGroups, personOf, L]);
  /** 팀원 추가 목록의 사람 아바타 — 검색 후보 행과 추천 행이 같은 모양을 쓴다(§5-5 · 새 부품 없음). */
  const addItemAvatar = (n, size = 24) => {
    const fit = avatarLabelLayout(n.avatar || n.name.slice(0, 2), size);
    return (
      <div
        className={`sq-avatar${fit.lines.length > 1 ? ' is-two-line' : ''}`}
        style={{
          width: size,
          height: size,
          fontSize: fit.fontPx,
          ...(n.color
            ? { background: `${n.color}24`, color: n.color }
            : { background: 'var(--bg-active)', color: 'var(--text-secondary)' }),
        }}
      >{fit.lines.map((line, i) => <span key={i} className="sq-avatar-line">{line}</span>)}</div>
    );
  };

  /**
   * 사람 동그라미 — 사진(`photoUrl`)이 있으면 사진, 없으면 이름 글자. 카드 기간 줄의 리드(24)·
   * 카드 구성원 줄(32)·과부하 띠(24)가 같은 모양을 쓴다 (Figma 17757:32468 · 17757:34907).
   */
  const personAvatar = (p, size = 24) => {
    const label = p?.avatar || String(p?.name || '').slice(0, 2);
    const fit = avatarLabelLayout(label, size);
    return (
      <PhotoOr
        src={p?.photoUrl || null}
        className={`sq-photo sq-photo-${size}`}
        fallback={(
          <span
            className={`sq-avatar sq-photo sq-photo-${size}${fit.lines.length > 1 ? ' is-two-line' : ''}`}
            style={{
              fontSize: fit.fontPx,
              ...(p?.color
                ? { background: `${p.color}24`, color: p.color }
                : { background: 'var(--bg-active)', color: 'var(--text-secondary)' }),
            }}
          >{fit.lines.map((line, i) => <span key={i} className="sq-avatar-line">{line}</span>)}</span>
        )}
      />
    );
  };

  /** `[+ 팀원 추가]` 를 연다 — 추천은 이 순간에 한 번 계산한다(§5-5 절대규칙 5). */
  const closeAddMember = () => { setAddTarget(null); setAddQuery(''); setAddPicked([]); };
  const togglePick = (id) => setAddPicked((xs) => (xs.includes(id) ? xs.filter((x) => x !== id) : [...xs, id]));
  const confirmAddMember = (sq) => { addPicked.forEach((id) => assign(sq.id, id)); closeAddMember(); };
  const openAddMember = (sq) => {
    setAddTarget(sq.id);
    setAddQuery('');
    setAddPicked([]);
    if (onLoadMemberSuggestions && leadOf(sq)) onLoadMemberSuggestions(sq.id);
  };
  /* 팀원 추가 겹창이 열리면(pivit-work PW-3526) —
     ① 겹창이 화면에 다 들어오게 옮긴다. 열린 카드는 겹창 높이(540)까지 늘어 화면 아래쪽 카드에서는 [취소]/[추가]가 화면 밖에 났다.
        위로는 sticky 머리 줄 밑까지만(`scroll-margin-top` · org_squad.css).
     ② 카드 밖(이웃 카드 · 카드 사이)을 누르면 닫는다 — 막 바깥과 같다. 다른 카드의 「팀원 추가」 알약은 그 카드로 옮겨 가므로 뺀다.
        스크롤바를 누른 것(본문을 끌어 [추가]까지 내려가려는 것)은 바깥이 아니다 — 닫으면 고른 사람이 버려진다. */
  const addOverlaySel = addTarget ? `[data-testid="squad-add-overlay-${addTarget}"]` : null;
  useEffect(() => {
    if (addOverlaySel) document.querySelector(addOverlaySel)?.scrollIntoView?.({ block: 'nearest' });
  }, [addOverlaySel]);
  useDismissLayer(
    closeAddMember, null, [addOverlaySel || '[data-testid^="squad-add-overlay-"]', '.sq-add-member-btn'],
    !!addTarget, undefined, { ignoreScrollbar: true },
  );

  /**
   * 추천 팀원 영역 (§5-5 · §4 · §5-4) — pivit-specs `org-chart-app.jsx` 시안을 옮겼다.
   * 추천 행은 아래 검색 후보 행과 같은 행, 안내는 빈 상태 캡션과 같은 규격이다.
   * 행을 눌러도 드롭다운을 닫지 않는다 — 여러 명을 이어서 한 명씩 넣을 수 있게(§6).
   */
  /** 제목의 리드 이름 앞에 ⭐ 대신 리드 표시 아이콘을 붙인다 — 이모지 글자를 쓰지 않는다. */
  const suggestTitle = (leadName) => {
    const text = L('squad.suggest.titleWithLead', { lead: leadName });
    const at = text.indexOf(leadName);
    if (at < 0) return text;
    return (
      <>
        {text.slice(0, at)}
        <LeadStarIcon size={11} />
        {text.slice(at)}
      </>
    );
  };

  const renderSuggestions = (sq) => {
    if (!onLoadMemberSuggestions) return null;
    const lead = leadOf(sq);
    const mine = memberSuggestions && memberSuggestions.squadId === sq.id ? memberSuggestions : null;
    const status = !lead ? 'no_lead' : (mine?.status || 'loading');
    const assignedHere = new Set((sq.members || []).map((m) => m.userId));
    const rows = status === 'ok'
      ? (mine.items || []).filter((it) => !assignedHere.has(it.userId))
      : [];
    const notice = {
      no_lead: L('squad.suggest.noLead'),
      lead_unlinked: L('squad.suggest.leadUnlinked'),
      ok: rows.length === 0 ? L('squad.suggest.none') : null,
    }[status];
    return (
      <div className="sq-suggest" data-testid={`squad-suggest-${sq.id}`}>
        <div className="sq-suggest-head">{lead ? suggestTitle(nameOf(lead.userId)) : L('squad.suggest.title')}</div>
        {status === 'loading' && (
          <div className="sq-suggest-loading" aria-busy="true">
            {[0, 1, 2].map((i) => <Skeleton key={i} height={24} />)}
          </div>
        )}
        {status === 'error' && (
          <div className="sq-add-none sq-suggest-error" role="alert">
            <span>{L('squad.suggest.error')}</span>
            <button
              type="button" className="sq-btn sq-btn-sm"
              onClick={() => onLoadMemberSuggestions(sq.id)}
            >{L('squad.suggest.retry')}</button>
          </div>
        )}
        {rows.map((it) => {
          const n = personOf(it.userId) || { id: it.userId, name: it.name };
          return (
            <div
              key={it.userId} data-testid={`squad-suggest-row-${it.userId}`}
              className="sq-add-item"
              onClick={() => assign(sq.id, it.userId)}
            >
              {addItemAvatar(n, entityCtx ? 32 : undefined)}
              {/* 법인이 둘 이상인 회사는 아래 후보 줄처럼 이름 · 설명을 두 줄로 — 딱지가 붙으면 설명이 중간에서 꺾인다 */}
              <div className={entityCtx ? 'sq-add-text' : undefined}>
                {entityCtx?.badgeOf(it.userId) ? (
                  <span className="oe-name-row">
                    <span className="sq-add-name">{n.name}</span>
                    {entityBadgeOf(it.userId)}
                  </span>
                ) : <span className="sq-add-name">{n.name}</span>}{' '}
                <span className="sq-add-meta">
                  {L('squad.suggest.caption', { epics: it.epics, comments: it.comments, repos: it.repos, reviews: it.reviews })}
                </span>
              </div>
            </div>
          );
        })}
        {notice && <div className="sq-add-none">{notice}</div>}
      </div>
    );
  };
  const nameOf = useCallback(
    (id) => peopleById.get(id)?.name || L('squad.unknownMember'),
    [peopleById, L],
  );

  /**
   * 툴팁에 쓰는 캐파 문구. **미설정과 0% 를 구분한다** — 미설정은 합계에서 빠져 있으므로
   * 「0%」 로 쓰면 왜 합계가 낮은지 설명이 사라진다(§5-3.7).
   */
  const capText = (m) => (isCapacityUnset(m)
    ? L('squad.tip.capacityUnset')
    : `${m.allocationPct}%`);

  // ── 권한 ──
  // 원장 관리(p013)는 **편집 모드와 무관하게 상시** 동작한다 — 스쿼드가 0건이면 편집할
  // 대상 자체가 없어 편집 모드 진입이 무의미하고, 상태 전환은 '할당' 이 아니라 조직
  // 라이프사이클 관리이기 때문이다(§2).
  // 만들기 — `p013` 또는 «스쿼드 만들기» 권한(PW-2635). 원장 관리(수정·상태·삭제)는 아래 `ledgerOf` 로 카드마다 판정한다.
  const ledgerReady = (canCreateSquad ?? canManageLedger) && !!onCreateSquad;
  const isEditing = editMode && canEditAssignments;
  /* 스쿼드마다 «방금 더한 팀원» 한 명 — 팀원 칩 줄이 접혀도 이 칩은 남긴다(PW-2570 · 조직도 스쿼드 정책서 §4 · 엣지 124).
     여럿을 한 번에 더하면 마지막 한 명. 편집 모드를 끄면 잊어 다시 켤 때 처음 접힌 모양으로 시작한다. */
  const [justAddedBySquad, setJustAddedBySquad] = useState({});
  const [justAddedEditing, setJustAddedEditing] = useState(isEditing);
  if (justAddedEditing !== isEditing) { setJustAddedEditing(isEditing); setJustAddedBySquad({}); }
  /* 편집 토글 — 켜고 끌 때 열려 있던 팝오버·추가 대상은 접는다(모드가 바뀌면 그 맥락이 사라진다). */
  /* 적용일(pivit-work PW-2697) — 편집 중 넣기·빼기·리드 지정이 이 날짜부터 적용된 것으로 남는다. 편집을 켤 때마다 오늘로. */
  const [effectiveDate, setEffectiveDate] = useState(() => todayIsoInZone(timeZone));
  const toggleEditMode = () => {
    if (!editMode) setEffectiveDate(todayIsoInZone(timeZone));
    setEditMode((v) => !v); setPopover(null); setAddTarget(null); setProjTarget(null);
  };
  /* 읽기 모드 0명 카드의 [+ 멤버를 추가하세요](정책서 §4 · §6 · PW-3330) — 인원 줄 아래 카드 폭 전체.
     모양은 같은 카드 편집 모드의 「팀원 추가」 점선 알약(디자이너 10-26)을 폭만 늘린 것이고,
     인원 줄과의 사이도 편집 모드 칩 줄 ↔ 「팀원 추가」 와 같은 12 다. 누르면 툴바 [편집]과 같고,
     그 카드에 「팀원 추가」 가 보이는 사람이면 그 카드의 추가 창을 바로 연다(정책서 v3.82 §6 · TC-ORG-128 2 · pivit-work PW-3526).
     배정 범위 밖이면 종전대로 편집 모드만(판정은 아래 canOpenAddFromEmptyCard). */
  const withEmptyAdd = (sq, isEmpty, row) => {
    if (!(isEmpty && canAddFromEmptyCard && canEditAssignments)) return row;
    return (
      <div className="sq-members-empty">
        {row}
        <button
          type="button" data-testid={`squad-empty-add-${sq.id}`}
          className="sq-add-member-btn is-block"
          onClick={() => {
            if (!editMode) toggleEditMode();
            // 같은 클릭에서 토글이 비운 추가 대상을 이 카드로 다시 연다 — 상태가 몰아서 반영돼 마지막 값이 남는다.
            if (canOpenAddFromEmptyCard(sq.id)) openAddMember(sq);
          }}
        >
          <PlusIcon size={20} /> {L('squad.card.addFirstMember')}
        </button>
      </div>
    );
  };
  /** 프로젝트 칸 편집 — 「할당 편집」 이 켜져 있고, 이 스쿼드에 대해 자격이 있을 때 (PW-1428). */
  const canLinkProjectsOf = (squadId) => isEditing
    && (typeof canLinkProjects === 'function' ? !!canLinkProjects(squadId) : !!canLinkProjects);
  const projectLinkCounts = useMemo(() => {
    const counts = new Map();
    squads.forEach((sq) => (sq.projects || []).forEach((p) => counts.set(p.id, (counts.get(p.id) || 0) + 1)));
    return counts;
  }, [squads]);
  const projectNames = useMemo(
    () => new Set(projectOptions.map((p) => String(p.name || '').trim().toLowerCase())),
    [projectOptions],
  );
  const editableSet = useMemo(
    () => (editableUserIds === null ? null : new Set(editableUserIds)),
    [editableUserIds],
  );
  const inScope = useCallback(
    (userId) => editableSet === null || editableSet.has(userId),
    [editableSet],
  );
  /**
   * 🔴 **한 배정 안에서 값마다 주인이 달라 권한이 네 갈래다**(§5-3.7 · §5-3.9, v3.12·v3.13).
   *
   *  · ① 비중 — **그 스쿼드의 ⭐리드**가 주인이다. 리드(자기 스쿼드 전원) ∪ 조직 범위의
   *    합집합이며, 판정 단위가 **셀(스쿼드 × 사람)** 이다. 본인이라는 사실은 권한이 아니다.
   *  · ② 캐파 사용 — **본인 단독**이다. 판정식은 `요청자 == 대상자` **하나뿐**이며,
   *    관리자 자격을 겹쳐도 넓어지지 않는다. `member` 가 자기 캐파를 정하는 것이 정상 경로다.
   *  · ③ 배정·해제 — ①과 같은 축. 비중만 정하고 사람을 못 넣으면 한시 조직을 못 굴린다.
   *  · ④ ⭐리드 지정·해제 — **조직 범위만**. 리드는 제외된다.
   *
   * 🔴 종전에는 ②를 «본인 **또는** 조직 범위» 로 판정했다(관리자 대행). 그런데 스쿼드
   *    리드는 대개 그 팀의 매니저를 겸하므로, 그 반쪽으로 「리드는 캐파를 못 고친다」 가
   *    자격 이름만 바꿔 그대로 통과했다. 관리자도 그 사람의 100 을 모른다는 점은 리드와
   *    같으므로 대행을 폐기한다 — 남는 조치는 [캐파 설정 요청] 하나다.
   */
  const leadSet = useMemo(
    () => (leadSquadIds === null ? new Set() : new Set(leadSquadIds)),
    [leadSquadIds],
  );
  /** 내가 **이 스쿼드의** ⭐리드인가 — 자격이 스쿼드마다 따로 선다. */
  const isLeadOf = useCallback((squadId) => leadSet.has(squadId), [leadSet]);
  const organizerSet = useMemo(
    () => (organizerSquadIds === null ? new Set() : new Set(organizerSquadIds)),
    [organizerSquadIds],
  );
  /** 이 스쿼드의 «스쿼드 편성» 권한이 있나(PW-2635) — ①③에서는 리드와 같고, ④ 리드 지정까지 연다. */
  const isOrganizerOf = useCallback((squadId) => organizerSet.has(squadId), [organizerSet]);
  /** ①③ 의 스쿼드 축 — 그 스쿼드의 ⭐리드 ∪ 편성 권한자. 둘 다 조직 경계 없이 그 스쿼드 전원이다. */
  const squadAxisOf = useCallback(
    (squadId) => isLeadOf(squadId) || isOrganizerOf(squadId),
    [isLeadOf, isOrganizerOf],
  );
  /** 이 카드의 원장(⋯ 수정·이력·삭제 · 상태 전환) — `p013` ∪ 그 스쿼드의 편성 권한(§5-8-B). */
  const ledgerOf = (squadId) => canManageLedger || isOrganizerOf(squadId);

  /**
   * ① 비중 · ③ 배정·해제 — 리드(자기 스쿼드 전원) ∪ 조직 범위의 **합집합**.
   *
   * 🔴 **판정 단위가 행(사람)이 아니라 셀(스쿼드 × 사람)이다**(§5-3.9 화면 규칙 1).
   * 조직 범위만으로 판정하면 리드에게 **전 행이 잠긴 것처럼** 보이고, 반대로 리드 자격을
   * 사람 단위로 풀면 내가 리드가 아닌 스쿼드 열까지 열려 서버 403 만 돌아온다.
   */
  const canEditShareOf = useCallback(
    (squadId, userId) =>
      isEditing && (squadAxisOf(squadId) || inScope(userId)) && !!onUpsertMember,
    [isEditing, squadAxisOf, inScope, onUpsertMember],
  );
  const isSelfRow = useCallback(
    (userId) => !!currentUserId && userId === currentUserId,
    [currentUserId],
  );
  const canEditCapacityOf = useCallback(
    (userId) => !!onUpsertMember && isSelfRow(userId),
    [onUpsertMember, isSelfRow],
  );
  /**
   * ④ ⭐리드 지정·해제 — **조직 범위만**. 리드 자격은 여기에 **들어오지 않는다**(§5-3.9).
   * ④는 위임 자체를 옮기는 행위라, 리드가 리드를 지명할 수 있으면 조직이 준 위임이 조직
   * 밖에서 순환한다. ①③과 **다른 판정**이어야 하는 이유가 이것이다.
   */
  const canSetLeadOf = useCallback(
    // «스쿼드 편성» 권한자는 그 스쿼드의 ④까지 연다 — 어드민이 스쿼드를 통째로 맡긴 사람이다(§5-8 «리드와의 관계»).
    (squadId, userId) => isEditing && (inScope(userId) || isOrganizerOf(squadId)) && !!onSetLead,
    [isEditing, inScope, isOrganizerOf, onSetLead],
  );
  /** 「캐파 설정 요청」 을 보낼 수 있는가 — ①③ 권한자에게만(본인은 직접 정한다). */
  const canRequestCapacityOf = useCallback(
    (squadId, userId) =>
      !!onRequestCapacity &&
      !isSelfRow(userId) &&
      (squadAxisOf(squadId) || inScope(userId)),
    [onRequestCapacity, isSelfRow, squadAxisOf, inScope],
  );
  /**
   * 이 사용자가 **조직 축**(hr_admin 전체 / manager 서브트리)을 조금이라도 갖고 있는가.
   * 리드 전용 사용자(`editableUserIds: []`)와 관리자를 가르는 값이라, 「왜 잠겼는가」를
   * 말할 때 이것이 없으면 리드에게 「내 조직 아님」 이라는 엉뚱한 사유가 붙는다.
   */
  const hasOrgAxis = editableSet === null || editableSet.size > 0;
  /**
   * ③ 배정 권한이 **이 스쿼드에 대해** 있는가 — 「팀원 추가」 버튼을 낼지 정한다.
   * 정본 :175 「권한이 없으면 버튼 대신 `이 스쿼드의 구성은 리드·관리자가 정합니다` 캡션」.
   * 후보가 언제나 비는 버튼은 막다른 길이라 버튼 자체를 내지 않는다.
   */
  const canAddToSquad = useCallback(
    (squadId) => isEditing && !!onUpsertMember && (squadAxisOf(squadId) || hasOrgAxis),
    [isEditing, onUpsertMember, squadAxisOf, hasOrgAxis],
  );
  /** 0명 카드 [+ 멤버를 추가하세요]가 그 카드의 추가 창까지 열지 — canAddToSquad 에서 「편집 중」 만 뺀 것(누르는 순간엔 아직 읽기 모드 · PW-3526). */
  const canOpenAddFromEmptyCard = useCallback(
    (squadId) => canEditAssignments && !!onUpsertMember && (squadAxisOf(squadId) || hasOrgAxis),
    [canEditAssignments, onUpsertMember, squadAxisOf, hasOrgAxis],
  );
  /**
   * 잠긴 자리(셀·칩)의 **사유**. 판정이 합집합이므로 잠겼다는 건 두 조건이 **모두** 실패
   * 했다는 뜻인데, 조직 축을 가진 사람과 리드만 가진 사람은 고칠 수 있는 조건이 다르다.
   * 실패하지 않은 조건을 사유로 말하면 사용자가 못 고치는 것을 고치려 든다(PW-423).
   */
  const lockReason = useCallback(
    () => L(hasOrgAxis ? 'squad.tip.lockedOrg' : 'squad.tip.lockedLead'),
    [hasOrgAxis, L],
  );
  /** 팝오버를 열 수 있는가 — 둘 중 하나라도 편집 가능하면 연다(안에서 축별로 다시 잠근다). */
  const canEditMemberOf = useCallback(
    (squadId, userId) =>
      canEditShareOf(squadId, userId) || canEditCapacityOf(userId),
    [canEditShareOf, canEditCapacityOf],
  );

  /** 리드 칩을 누를 수 있나 — 지금 리드가 있으면 그 사람이 ④ 범위 안이어야 한다(엣지 150). 없으면 지정할 팀원이 있거나 팀원이 0명(안내를 보인다). */
  const canPickLeadOf = (sq, lead) => {
    if (!isEditing || !onSetLead) return false;
    if (lead) return canSetLeadOf(sq.id, lead.userId);
    const members = sq.members || [];
    return members.length ? members.some((mb) => canSetLeadOf(sq.id, mb.userId)) : hasOrgAxis || isOrganizerOf(sq.id);
  };
  const leadCandidatesOf = (sq) => (sq.members || [])
    .filter((mb) => mb.role === 'lead' || (canSetLeadOf(sq.id, mb.userId) && !LEFT.has(personOf(mb.userId)?.employmentStatus)))
    .sort((a, b) => Number(b.role === 'lead') - Number(a.role === 'lead'))
    .map((mb) => ({ person: { ...personOf(mb.userId), id: mb.userId, name: nameOf(mb.userId) }, sub: L(mb.role === 'lead' ? 'squad.leader.currentLead' : 'squad.leader.member') }));
  /** 묶음 헤드 후보 — 재직자 전체(퇴사 · 휴직 제외) · 이 묶음 스쿼드 구성원 먼저 · 호칭 가나다 (pivit-work PW-3887 · §5-6-A «카드 보기에서 장 고르기»). */
  const headCandidatesOf = (h) => people
    .filter((p) => p.assignable !== false && !NOT_HEADABLE.has(p.employmentStatus))
    .map((p) => ({ person: p, mine: h.memberIds.has(p.id), sub: h.memberIds.has(p.id) ? L('squad.leader.inGroup', { level: groupLevelNames[0] }) : p.team }))
    .sort((a, b) => Number(b.mine) - Number(a.mine) || a.person.name.localeCompare(b.person.name, 'ko'));
  const renderCardGroupHead = (h, first) => (
    <div key={`gh:${h.key}`} className={`sq-cards-group-head${first ? ' is-first' : ''}`} title={h.title} data-testid={`squad-card-group-head-${h.key}`}>
      <span className={`sq-cards-group-bar${h.group ? '' : ' is-none'}`} style={h.group?.color ? { background: h.group.color } : undefined} aria-hidden />
      <span className="sq-cards-group-text">
        {h.parent && <span className="sq-cards-group-parent">{`${h.parent.name} ›`}</span>}
        <span className="sq-cards-group-name">{h.name}</span>
        <span className="sq-cards-group-count">{h.count}</span>
      </span>
      {h.group && (
        <SquadLeaderPicker
          testId={`squad-group-head-chip-${h.key}`} person={h.headPerson} tag={h.headTag}
          canPick={canManageLedger && !!onUpdateGroup} renderAvatar={personAvatar}
          candidates={() => headCandidatesOf(h)} emptyText={L('squad.leader.empty')}
          notes={[managerDuty?.head ? L('squad.leader.dutyNote') : L('squad.leader.headNote', { tag: h.headTag })]}
          onPick={(userId) => onUpdateGroup(h.group.id, { headUserId: userId, effectiveDate: isEditing ? effectiveDate : todayIsoInZone(timeZone) })}
          onDetachedError={onProjectDetachedError}
        />
      )}
    </div>
  );

  /**
   * 서버가 준 필드 에러는 **그 입력값에 대한 판정**이다. 사용자가 값을 고치기 시작하면
   * 낡은 정보가 되므로 즉시 치운다 — 안 그러면 새 이름을 다 입력한 뒤에도 "같은 이름의
   * 스쿼드가 이미 있습니다" 가 남아 무엇이 잘못됐는지 오해하게 된다.
   * 새 에러가 오면(객체 신원이 바뀌면) 다시 보인다.
   */
  const [dismissedErrors, setDismissedErrors] = useState(null);
  // 저장을 기다리다 닫은 폼의 늦은 응답은 그 뒤에 연 폼의 것이 아니다 — 오류를 붙이지도, 그 폼을 닫지도 않는다 (pivit-work PW-3889)
  const [openedWhileSaving, setOpenedWhileSaving] = useState(false);
  const activeServerErrors =
    serverFormErrors && !openedWhileSaving && dismissedErrors !== serverFormErrors ? serverFormErrors : null;
  const errors = { ...localErr, ...(activeServerErrors || {}) };

  const editForm = useCallback(
    (updater) => {
      setSquadForm(updater);
      setLocalErr({});
      setDismissedErrors(serverFormErrors ?? null);
    },
    [serverFormErrors],
  );

  // ── 생성·수정 폼 ──
  const startFreshForm = () => {
    setDismissedErrors(serverFormErrors ?? null); // 앞서 닫은 폼이 받은 서버 오류를 새 폼에 잇지 않는다
    setOpenedWhileSaving(!!submitting);
  };
  const openSquadForm = () => {
    startFreshForm();
    setView('card'); // 첫 스쿼드를 만들면 카드 화면에 남는다 — 만든 카드가 안 보이면 저장이 안 된 것으로 읽힌다
    const used = new Set(squads.map((s) => s.color));
    setSquadForm({
      mode: 'create', kind: 'squad', openKey: {},
      name: '', mission: '', startDate: todayIsoInZone(timeZone), endDate: '',
      color: SQUAD_PALETTE.find((c) => !used.has(c)) || SQUAD_PALETTE[0],
      leadUserId: null,
      groupId: null,
      effectiveDate: todayIsoInZone(timeZone),
    });
    setLocalErr({});
  };

  const openSquadEdit = (sq) => {
    startFreshForm();
    setSquadForm({
      mode: 'edit', id: sq.id, kind: sq.kind || 'squad', openKey: {},
      name: sq.name, mission: sq.mission || '',
      startDate: sq.startDate, endDate: sq.endDate || '', color: sq.color,
      groupId: sq.groupId || null,
      effectiveDate: todayIsoInZone(timeZone),
    });
    setLocalErr({});
    setMoreMenu(null);
  };

  const closeSquadForm = () => { setSquadForm(null); setLocalErr({}); };
  /* 그림은 보기 전용이다 — 넘어가면 편집 모드·배정 팝오버·팀원 추가·프로젝트 추가·스쿼드 폼을 닫는다(§5-6 「보기 전용」).
     그림에서 값을 고치면 §5-3.9 의 값별 권한 잠금을 노드·선마다 다시 세워야 한다. */
  const closeEditing = () => {
    setEditMode(false); setPopover(null); setProjTarget(null);
    closeAddMember(); closeSquadForm();
  };
  const resetAsOf = () => {
    if (structureAsOf && structureAsOf.value !== structureAsOf.max) structureAsOf.onChange?.(structureAsOf.max);
  };
  const changeView = (next) => {
    // 접힌 채 보기를 바꾸면 앞 보기에서 당겨진 페이지 스크롤을 펼 때 새 보기에 되돌리지 않는다(pivit-work PW-3454 리뷰 2회차)
    forgetOrgChromePageScroll();
    if (next !== 'card') closeEditing();
    if (next !== 'graph') resetAsOf();
    setStagePlay(false);
    setView(next);
  };
  const showGraph = view === 'graph' && squads.length > 0;
  // «한눈에» 끌어 놓기(§5-7-A) — 카드 편집 모드와 상관없이 ③ 배정 권한으로만 가른다. 놓을 곳이 하나도 없는 사람에게는 무대가 종전 그대로다
  const canAssignSquad = useCallback((squadId, userId) => squadAxisOf(squadId) || inScope(userId), [squadAxisOf, inScope]);
  const canDropSomewhere = !!onStageAssign && squads.some((sq) => ['planned', 'active'].includes(sq.status)
    && (squadAxisOf(sq.id) || hasOrgAxis || (sq.projects || []).some((p) => p.status !== 'done' && p.canOpen !== false && (p.linkedSquads || []).some((l) => l.canAssign))));
  const stageAssign = useMemo(
    () => (canDropSomewhere ? { canAssignSquad, onAssign: onStageAssign, onNotice: onStageAssignNotice, onStale: onStageAssignStale, onOpenProject: onOpenProjectResource } : null),
    [canDropSomewhere, canAssignSquad, onStageAssign, onStageAssignNotice, onStageAssignStale, onOpenProjectResource],
  );
  const showStage = view === 'stage' && squads.length > 0 && !error;
  const viewOnly = showGraph || showStage;
  // 보기 전환 — 카드·그림에서는 설명 줄 오른쪽, «한눈에»에서는 무대 머리줄에 선다
  const viewSwitch = squads.length > 0 ? (
    <SegmentedControl
      ariaLabel={L('squad.view.label')}
      items={[
        { value: 'stage', label: L('squad.view.stage'), testId: 'squad-view-stage' },
        { value: 'card', label: L('squad.view.card'), testId: 'squad-view-card' },
        { value: 'graph', label: L('squad.view.graph'), testId: 'squad-view-graph' },
      ]}
      value={view}
      onChange={changeView}
    />
  ) : null;
  // [스쿼드] 탭을 다시 누르면 «한눈에»를 새로 재생한다. 조직도로 돌아갈 때는 움직임 없이 곧바로 탭을 옮긴다(pivit-work PW-2616 · 커트 2026-11-10).
  const onTopTab = (tab) => {
    if (tab === 'squad') {
      setView('stage');
      setStagePlay(true);
      setStageRun((n) => n + 1);
      return;
    }
    onSubTabChange?.(tab);
  };

  const submitSquadForm = async () => {
    const f = squadForm;
    const name = f.name.trim();
    const errs = {};
    const isTf = f.kind === 'tf';
    if (!name) errs.name = L(isTf ? 'squad.form.errNameRequiredTf' : 'squad.form.errNameRequired');
    // 동명 검사 — 수정 시에는 자기 자신을 비교에서 제외한다(서버 409 를 앞당겨 잡는다)
    else if (squads.some((s) => s.id !== f.id && s.name.trim().toLowerCase() === name.toLowerCase())) {
      errs.name = L(isTf ? 'squad.form.errNameDuplicateTf' : 'squad.form.errNameDuplicate');
    }
    if (f.endDate && f.endDate < f.startDate) errs.endDate = L('squad.form.errEndBeforeStart');
    if (Object.keys(errs).length) { setLocalErr(errs); return; }

    const payload = {
      name,
      kind: f.kind,
      mission: f.mission.trim() || null,
      color: f.color,
      startDate: f.startDate,
      endDate: f.endDate || null,
      effectiveDate: f.effectiveDate,
      // 소속 묶음 — 층이 있을 때만 보낸다(없으면 서버가 그대로 둔다 · §7-2·§7-3)
      ...(groupLevelNames.length
        ? { groupId: squadGroups.some((g) => g.level === 0 && g.id === f.groupId) ? f.groupId : null }
        : {}),
    };

    setOpenedWhileSaving(false);
    // status 는 어느 경로로도 보내지 않는다 — 전이 규칙 우회 차단(§7)
    const ok = f.mode === 'edit'
      ? await onUpdateSquad?.(f.id, payload)
      : await onCreateSquad?.({ ...payload, leadUserId: f.leadUserId || undefined });
    if (ok === false) return;
    // 보낸 폼만 닫는다. 같은 카드를 다시 연 수정 폼은 저장 전 값으로 채워져 있어 함께 닫는다 — 남기면 방금 저장한 값을 되돌린다
    setSquadForm((cur) => (
      cur && (cur.openKey === f.openKey || (f.mode === 'edit' && cur.id === f.id)) ? null : cur
    ));
  };

  // ── 상태 전이 ──
  const transitionsFor = (sq) => (ledgerOf(sq.id) && onChangeStatus ? transitionsFrom(sq.status) : []);
  // 폼을 연 사이 권한이 거둬지면(호스트가 권한을 다시 읽어 넘긴다) 폼을 닫지 않고 읽기 전용으로 남긴다 —
  // 적던 글을 복사할 수 있게(§7-18 · pivit-work PW-2635). 만들기는 만들기 자격, 수정은 그 카드의 원장 자격으로 본다.
  const squadFormLocked = !!squadForm && (squadForm.mode === 'edit' ? !ledgerOf(squadForm.id) : !ledgerReady);

  // 재개(완료→진행중) 시 이 스쿼드 계획%가 합계에 다시 더해져 과부하가 새로 생길 수 있다.
  // 캐파 미설정 배정은 지금도 합계 밖이라 재개해도 더해지지 않는다.
  const reopenOverloads = (sq) => (sq.members || [])
    .map((m) => ({
      userId: m.userId,
      total: plannedTotalPct(squads, m.userId) + (isCapacityUnset(m) ? 0 : m.allocationPct),
    }))
    .filter((x) => x.total > CAPACITY);

  const applyStatus = async (squadId, to) => {
    setStatusMenu(null);
    setStatusAsk(null);
    await onChangeStatus?.(squadId, to);
  };

  // 재개·보관은 확인 모달을 거친다. 나머지(시작·완료·복원)는 즉시 전환
  const requestStatus = (sq, to) => {
    if (to === 'active' && sq.status === 'done') {
      setStatusAsk({ squadId: sq.id, to, kind: 'reopen', overloads: reopenOverloads(sq) });
    } else if (to === 'archived') {
      setStatusAsk({ squadId: sq.id, to, kind: 'archive', overloads: [] });
    } else {
      applyStatus(sq.id, to);
    }
    setStatusMenu(null);
  };

  // ── 완료 전환 넛지: 종료일이 지난 진행중 스쿼드. 자동 전이는 하지 않는다(안내만) ──
  // 편성 권한자는 맡은 스쿼드만 센다(§5-8-B «종료일 경과 넛지 배너»).
  const overdueSquads = onChangeStatus
    ? squads.filter((sq) => ledgerOf(sq.id) && sq.status === 'active' && sq.endDate && sq.endDate < todayIsoInZone(timeZone))
    : [];

  // ── 배정 ──
  // 신규 배정은 **아무 값도 보내지 않는다** — 서버가 비중 0(미배분) · 캐파 미설정으로
  // 만든다(§5-3.7). 여기서 기본 캐파를 채우면 관리자가 남의 시간에 숫자를 적는 것이 된다.
  const assign = (squadId, userId) => {
    setJustAddedBySquad((prev) => (prev[squadId] === userId ? prev : { ...prev, [squadId]: userId }));
    return onUpsertMember?.(squadId, userId, { effectiveDate });
  };
  // 🔴 두 축은 각각 **자기 필드만** 보낸다. 한 호출에 둘을 같이 실으면 슬라이더 하나를
  // 움직였을 때 다른 값이 함께 저장되고, 그 순간 두 축이 다시 묶인다(§10-A17).
  const setShare = (squadId, userId, share) =>
    onUpsertMember?.(squadId, userId, { sharePct: share });
  const setPct = (squadId, userId, pct) =>
    onUpsertMember?.(squadId, userId, { allocationPct: pct });
  /**
   * 요청은 **한 번**만 의미가 있다 — 눌린 셀을 로컬에 기억해 버튼을 곧바로 `요청됨` 으로
   * 잠근다. 서버가 이미 요청된 배정을 409 로 돌려주더라도 사용자에게는 성공과 같아야
   * 하므로(§7), 실패해도 잠금을 풀지 않는다.
   */
  const [capacityRequested, setCapacityRequested] = useState(() => new Set());
  const requestCapacity = (squadId, userId) => {
    setCapacityRequested((prev) => new Set(prev).add(`${squadId}:${userId}`));
    return onRequestCapacity?.(squadId, userId);
  };
  const isCapacityRequested = (squadId, userId, assignment) =>
    capacityRequested.has(`${squadId}:${userId}`) || !!assignment?.capacityRequested;

  const unassign = (squadId, userId) => {
    setPopover(null);
    return onRemoveMember?.(squadId, userId, { effectiveDate });
  };
  // 리드는 스쿼드당 1명 — 지정 시 기존 리드는 서버가 같은 트랜잭션으로 강등한다
  const toggleLead = (squadId, userId, isLead) => onSetLead?.(squadId, isLead ? null : userId, { effectiveDate });

  // ── 매트릭스 행: 읽기 = 배정 1건 이상 / 편집 = 조직 전체 ──
  const assignedIds = useMemo(
    () => [...new Set(squads.flatMap((sq) => (sq.members || []).map((m) => m.userId)))],
    [squads],
  );
  const rowIds = useMemo(() => {
    if (!isEditing) return assignedIds.filter((id) => peopleById.has(id));
    const ordered = people.map((p) => p.id);
    // 명부에 없는 배정(퇴사 등)도 행을 잃지 않게 뒤에 덧붙인다
    return [...ordered, ...assignedIds.filter((id) => !peopleById.has(id))];
  }, [isEditing, assignedIds, people, peopleById]);

  const overloaded = rowIds.filter((id) => plannedTotalPct(squads, id) > CAPACITY);

  /**
   * 「내 캐파」 요약 배너의 재료 (§5-3.7).
   *
   * `target` = CTA 가 열 배정. **첫 미설정**을 먼저 열고, 미설정이 없으면 캐파가 가장 큰
   * 배정을 연다 — 배너를 눌렀는데 아무 일도 안 일어나는 상태를 만들지 않는다.
   * 활성 스쿼드 배정이 0건이면 배너 자체를 렌더하지 않는다(보여줄 값이 없다).
   */
  const myCapacity = useMemo(() => {
    if (!currentUserId) return null;
    const active = squads.filter((sq) => isCountedStatus(sq.status));
    const mine = active.filter((sq) => (sq.members || []).some((m) => m.userId === currentUserId));
    if (mine.length === 0) return null;

    const total = plannedTotalPct(squads, currentUserId);
    const unset = unsetCapacityCount(squads, currentUserId);
    const memberIn = (sq) => (sq.members || []).find((m) => m.userId === currentUserId);
    const target = mine.find((sq) => isCapacityUnset(memberIn(sq)))
      ?? [...mine].sort((a, b) => (memberIn(b)?.allocationPct || 0) - (memberIn(a)?.allocationPct || 0))[0];

    return { total, unset, target, count: mine.length, diff: total - CAPACITY, state: capacityState(total) };
  }, [squads, currentUserId]);

  /** 무대의 내 기둥을 눌렀다 — 그 기둥 바로 아래 배정 편집 창(본인 모드 · §5-7 «내 블록» v3.48) */
  const openMineFromStage = ({ squadId, userId, rect, selector, fitWhole = false }) => setPopover({
    squadId, userId, x: rect.left + 8, y: rect.bottom + 8, anchorSelector: selector, anchorRect: rect, fitWhole,
    // 흰 판 안에만 — 판 아래 범례 줄을 덮지 않게(PW-3003)
    boundsSelector: '[data-testid="squad-pillar-stage"] .sq-pillar-wrap',
  });
  /** 카드 보기 — 표의 본인 칸으로 옮겨 가 그 칸 아래 창을 연다. 칸이 없으면 가운데.
      가리켜 온 배정을 열 때와 같이 칸을 화면 위쪽으로 올린다 — 가운데에 두면 아래 공간이 창보다 모자라 창이 눌리고
      «개인 캐파 사용» 칸이 창 안 스크롤 아래로 숨었다(pivit-work PW-3526). */
  const openCellPopover = (squadId, userId, { fitWhole = false } = {}) => {
    const selector = `[data-testid="squad-cell-${squadId}-${userId}"]`;
    const cell = document.querySelector(selector);
    if (!cell) {
      setPopover({ squadId, userId, x: window.innerWidth / 2, y: 220 });
      return;
    }
    const liftRoom = scrollCellForPopover(cell);
    const rect = cell.getBoundingClientRect();
    // 칸을 올려 연 창(fitWhole)은 늦게 오는 자료에 칸이 밀려도 사람이 만지기 전까지 자리를 지킨다(settle · PW-3526 확인 27)
    setPopover({ squadId, userId, x: rect.left + 8, y: rect.bottom + 8, anchorSelector: selector, anchorRect: rect, fitWhole, settle: fitWhole, liftRoom });
  };
  /** 「내 캐파」 배너 버튼 — 보기마다(§4 배너 행 v3.48): 한눈에 = 내 기둥 · 그림 = 한눈에로 바꾼 뒤 같다 · 카드 = 표의 본인 칸 */
  const openMyCapacity = () => {
    const target = myCapacity?.target;
    if (!target || !currentUserId) return;
    if (view === 'card') {
      // 매트릭스가 짧아 칸을 더 올릴 수 없으면(작은 조직) 칸 아래 자리가 창보다 모자란다 — 창 전체 높이로 배치를 고른다(PW-3526)
      openCellPopover(target.id, currentUserId, { fitWhole: true });
      return;
    }
    if (view !== 'stage') changeView('stage');
    setStageFocus((f) => ({ squadId: target.id, n: (f?.n || 0) + 1 }));
  };

  const popSquad = popover && squads.find((sq) => sq.id === popover.squadId);
  const popAssign = popSquad && (popSquad.members || []).find((m) => m.userId === popover.userId);
  // 창이 그려질 때만 지킨다 — 다시 받은 자료에서 배정이 빠져 창이 안 그려지면 칸 없는 빈 재기를 돌리지 않는다(리뷰 2회차)
  useKeepCellPlaced(!!popover?.settle && !!popAssign, popover?.anchorSelector || null,
    (heldTop) => setPopover((p) => (p && p.settle ? { ...p, settle: false, heldTop: heldTop ?? null } : p)),
    '.sq-header', popover?.liftRoom ?? null);

  // 가리켜 온 배정을 한 번 연다 (PW-2319). 칸이 그려진 다음 프레임에 재서 연다 — 처리한 값은 기억해
  // 같은 값으로 다시 그려도 두 번 열지 않는다. 그 프레임 전에 값이 바뀌면 취소하고 새 값으로 다시 한다.
  const focusHandledRef = useRef(null);
  const focusSquadId = focusMember?.squadId ?? null;
  const focusUserId = focusMember?.userId ?? null;
  useEffect(() => {
    if (!focusSquadId || !focusUserId) {
      focusHandledRef.current = null; // 지운 뒤 같은 곳을 다시 가리키면 다시 연다
      return undefined;
    }
    const key = `${focusSquadId}:${focusUserId}`;
    if (focusHandledRef.current === key) return undefined;
    const frame = requestAnimationFrame(() => {
      focusHandledRef.current = key;
      const sq = squads.find((x) => x.id === focusSquadId);
      const assigned = !!sq && (sq.members || []).some((m) => m.userId === focusUserId);
      const opened = assigned && canEditMemberOf(focusSquadId, focusUserId);
      if (sq) {
        document.querySelector(`[data-testid="squad-card-${focusSquadId}"]`)?.scrollIntoView?.({ block: 'start' });
      }
      if (opened) {
        const selector = `[data-testid="squad-cell-${focusSquadId}-${focusUserId}"]`;
        const cell = document.querySelector(selector);
        if (cell) {
          const liftRoom = scrollCellForPopover(cell);
          const rect = cell.getBoundingClientRect();
          setPopover({
            squadId: focusSquadId, userId: focusUserId,
            x: rect.left + 8, y: rect.bottom + 8,
            anchorSelector: selector, anchorRect: rect,
            // 배너 버튼과 같이 칸을 올려 여는 길 — 칸을 더 올릴 수 없는 짧은 매트릭스에서도 창 전체가 보이게(PW-3526)
            fitWhole: true,
            // 주소로 열면 스쿼드 목록만 온 뒤라 다른 자료가 늦게 와 칸이 밀린다 — 사람이 만지기 전까지 칸 자리를 지킨다(PW-3526 확인 27)
            settle: true,
            liftRoom,
          });
        } else {
          setPopover({ squadId: focusSquadId, userId: focusUserId, x: window.innerWidth / 2, y: 220 });
        }
      }
      onFocusMemberDone?.(opened);
    });
    return () => cancelAnimationFrame(frame);
  }, [focusSquadId, focusUserId, squads, canEditMemberOf, onFocusMemberDone]);

  // 권한 알림으로 들어온 카드 — 내려가 테두리를 잠깐 강조한다(§5-8-C · PW-2635). 없으면 호스트가 «지워짐»을 알린다.
  const [flashSquadId, setFlashSquadId] = useState(null);
  const highlightHandledRef = useRef(null);
  useEffect(() => {
    if (!highlightSquadId) {
      highlightHandledRef.current = null;
      return undefined;
    }
    if (highlightHandledRef.current === highlightSquadId) return undefined;
    const frame = requestAnimationFrame(() => {
      highlightHandledRef.current = highlightSquadId;
      const found = squads.some((x) => x.id === highlightSquadId);
      if (found) {
        document.querySelector(`[data-testid="squad-card-${highlightSquadId}"]`)?.scrollIntoView?.({ block: 'center' });
        setFlashSquadId(highlightSquadId);
      }
      onHighlightSquadDone?.(found);
    });
    return () => cancelAnimationFrame(frame);
  }, [highlightSquadId, squads, onHighlightSquadDone]);
  useEffect(() => {
    if (!flashSquadId) return undefined;
    const timer = setTimeout(() => setFlashSquadId(null), 2400);
    return () => clearTimeout(timer);
  }, [flashSquadId]);

  /**
   * 「팀원 추가」 검색 후보 — **조직 전체 − 이미 배정 − ③ 권한 밖**(정본 :175).
   *
   * 🔴 판정은 매트릭스 빈 셀(`canEditShareOf`)과 **같은 합집합**이어야 한다. 종전에는
   * `inScope` 만 봐서, 조직 축이 없는 `member` 역할 리드에게는 후보가 **0명**이었고
   * 매니저를 겸한 리드는 자기 서브트리만 보였다 — 스쿼드는 크로스펑셔널 조직이라
   * 후보를 리드의 팀으로 좁히면 구성 자체가 불가능하다(§5-3.9 · 엣지 57, PW-423).
   *
   * 같은 행위(배정 생성)의 두 표면이 다른 축으로 판정하면 한쪽에서만 되는 상태가 남는다.
   * 「조직 전체」의 경계는 **워크스페이스**이며, 그 밖은 서버가 404 로 막는다.
   */
  const candidatesFor = (sq) => {
    const q = addQuery.trim().toLowerCase();
    const openToAll = squadAxisOf(sq.id);
    return people.filter(
      (n) => !(sq.members || []).some((m) => m.userId === n.id)
        // 비활성(퇴사·휴직)은 후보가 아니다 — 서버가 422 로 막는 사람을 목록에 두면
        // 고를 수 있는 것처럼 보였다가 눌러야 안 된다는 걸 안다(§10-32-B · 엣지 13).
        // 이미 배정된 사람의 값 조정은 종전대로 막지 않는다(위 필터가 이미 제외).
        && isAssignable(n)
        && (openToAll || inScope(n.id))
        && (q === '' || `${n.name} ${n.nameEn || ''} ${n.team || ''} ${n.dept || ''} ${n.title || ''}`.toLowerCase().includes(q)),
    );
  };

  // 생성 폼 팀장 후보 — 비활성(퇴사·휴직) 구성원은 제외한다(서버도 422 로 재검증)
  const leadCandidates = people.filter(isAssignable);

  usePinPageX();
  // 열 때 머리 · 탭 줄이 보이는 채로 열고, 본문 휠로 접고 편다 — 조직도 탭과 같다(useOrgChrome · 2026-12-07 디자이너 요청).
  // «한눈에» 무대 안 휠은 «창 먼저, 그다음 확대»(SquadPillarStage onWheel)
  useOrgChrome();
  // «한눈에» 전체 화면 — 창이 접혀 있으면 화면 위 가장자리에 «메뉴» 손잡이 띠를 둔다(아래 sq-menu-edge · PW-4031)
  const chromeHidden = useOrgChromeHidden();
  const edgeReveal = useOrgChromeEdgeReveal();

  const tabStrip = (
    <OrgTabNav active="squad" onSubTabChange={onTopTab} showProjectTab={showProjectTab} L={L} help={titleHelp} />
  );

  /**
   * 🔴 왜 확인 모달을 포털로 띄우나 (PW-533 · 원인은 PW-513 과 같다)
   *
   * 이 캔버스의 뿌리 `.content-area` 는 App.css 에서 `position: fixed` 다 — 그래서
   * **자기 스태킹 컨텍스트를 만든다.** 그 안에 둔 막은 `z-index` 를 아무리 올려도
   * 바깥의 `.sidebar`(100)·`.top-nav`(90) 를 넘지 못한다. 바깥에서 겨루는 것은 막이
   * 아니라 뿌리이고, 뿌리는 `z-index: auto`(=0) 라 언제나 지기 때문이다.
   *
   * 실제로 그랬다 — 막의 z 는 `SQUAD_MODAL_Z`(10050) 인데도 확인 모달을 열면 왼쪽
   * 메뉴와 위쪽 바만 밝게 남아 「저기는 아직 누를 수 있다」로 읽혔다(브라우저에서
   * 메뉴 좌표를 찍으면 막이 아니라 메뉴가 잡혔다).
   *
   * 그래서 아래 두 확인 모달(삭제·상태 전환)은 이 뿌리 **밖**(`document.body`)에 그린다.
   * 지금은 공용 확인 창(`ConfirmModal`)이 그 포털을 대신 한다(PW-836).
   * 메뉴·팝오버는 이미 `AnchoredLayer` 가 같은 이유로 포털을 쓰고 있다 — 새 창을 여기
   * 추가할 때도 반드시 그 둘 중 하나를 쓴다(막을 손으로 그리지 않는다).
   * 회귀 가드: pivit-work `SquadViewPanel.modalLayer.test.tsx`.
   */
  return (
    <OrgLabelsContext.Provider value={L}>
    <div className="content-area pj-content-area org-view-page" data-testid="squad-canvas" {...{ [ORG_VIEW_ATTR]: '' }}>
      {/* «한눈에» 전체 화면에서 메뉴 꺼내기 — 창이 접힌 동안만, 화면 위 가장자리 높이 16 띠. 마우스를 0.15초 두면 창이 내려온다
          (스쳐 지나가면 안 내려온다). 누르는 단추가 아니라 머무는 자리다(pivit-work PW-4031 · 기획 §5.1 «대상» · 시안 glance-menu-edge).
          모양은 부서 카드 접기 손잡이(.dept-toggle)를 따른다 */}
      {showStage && chromeHidden && (
        <div className="sq-menu-edge-anchor">
          <div className="sq-menu-edge" data-testid="glance-menu-edge" role="button" tabIndex={0} aria-label={L('squad.pillar.menuEdgeLabel')} {...edgeReveal}>
            <span className="sq-menu-edge-tab" aria-hidden><span className="sq-menu-edge-glyph"><FoldToggleGlyph /></span>{L('squad.pillar.menuEdge')}</span>
          </div>
        </div>
      )}
      <div className="content-canvas">
        {/* 머리 줄(Figma 17590:23957) — 탭·인원수는 왼쪽, 「스쿼드 만들기」는 오른쪽 아래 맞춤.
            인원수는 탭 오른쪽 같은 줄(기획 §5.1 «제목 줄» · PW-3314) · 휠을 내리면 줄째 위로 접힌다 */}
        <div className="pj-header sq-header org-head">
          <div className="sq-header-main org-title-row">
            {tabStrip}
            <div className="header-subtitle">
              <b>{L('org.totalHeadcount')}</b>
              {/* 지난 날짜 인원을 받는 동안은 비어 온다 — 빈 칸 앞 점만 남지 않게 함께 뺀다 */}
              {headcount ? (
                <>
                  <span className="dot">&#8729;</span>
                  <span className="brand-count" data-testid="squad-headcount">{headcount}</span>
                </>
              ) : null}
              {/* 지난 날짜를 보는 중이면 그 사실을 인원 줄에 잇는다 — 조직도 트리 탭 기준일과 같은 자리(OrgChartCanvas) */}
              {showGraph && structureAsOf?.note && (
                <>
                  <span className="dot">&#8729;</span>
                  <b data-testid="squad-asof-note">{structureAsOf.note}</b>
                </>
              )}
            </div>
          </div>
          {/* 오른쪽 단추(17764:36828) — 「스쿼드 계층 관리」 + 「스쿼드 만들기」 + 「편집」. 머리 줄이 sticky 라 스크롤해도 편집
              토글이 늘 보인다. 계층 관리 · 만들기는 편집 모드와 무관하게 상시다(조직도 스쿼드 정책서 §2 머리 · §4 두 버튼 행) —
              편집 중에 숨기면 스쿼드를 하나 더 만들려고 편집을 끝내고 나와야 했다(pivit-work PW-3526). 편집 중에는
              「편집」 자리에 적용일 + 「편집 완료」 가 온다. */}
          <div className="sq-header-actions">
            {viewOnly ? null : (<>
              {/* [묶음 관리] — p013 · 카드 보기 · 편집 모드와 무관 · [+ 스쿼드 만들기] 왼쪽(§4 · 엣지 86) */}
              {canManageLedger && onSaveGroupLevels && (
                <Button
                  type="button" onClick={() => setGroupPanel((v) => !v)} data-testid="squad-group-open"
                  aria-expanded={groupPanel}
                  className="sq-btn sq-btn-secondary sq-btn-lg"
                >
                  {L('squad.groups.open')}
                </Button>
              )}
              {ledgerReady && !squadForm && (
                <button
                  type="button" onClick={openSquadForm} data-testid="squad-create-open"
                  className="sq-btn sq-btn-primary sq-btn-lg"
                >
                  <PlusIcon size={20} /> {L('squad.create')}
                </button>
              )}
              {isEditing ? (<>
                {/* 적용일(PW-2697) — 계층 관리 패널의 «계층 수» 줄과 같은 이름표 + 칸 */}
                <div className="sq-group-levels" data-testid="squad-edit-effective-date">
                  <span className="sq-field-label">{L('squad.effectiveDate.label')}</span>
                  <div className="sq-group-level-input">
                    <DateInput
                      value={effectiveDate} max={todayIsoInZone(timeZone)}
                      aria-label={L('squad.effectiveDate.label')} title={L('squad.effectiveDate.editHint')}
                      className="sq-field"
                      onChange={(v) => setEffectiveDate(clampToToday(v, todayIsoInZone(timeZone)))}
                    />
                  </div>
                </div>
                <button
                  type="button" data-testid="squad-edit-toggle"
                  className="sq-btn sq-btn-primary sq-btn-lg"
                  onClick={toggleEditMode}
                >
                  <CheckIcon size={20} /> {L('squad.editDone')}
                </button>
              </>) : (<>
              {canEditAssignments && (
                <button
                  type="button" data-testid="squad-edit-toggle"
                  className="sq-btn sq-btn-secondary sq-btn-lg sq-btn-edit"
                  onClick={toggleEditMode}
                >
                  <EditIcon size={20} /> {L('squad.editAssign')}
                </button>
              )}
              </>)}
            </>)}
          </div>
        </div>

        <div className="pj-body">
          {/* 헤더 + 편집 모드 토글 — 판이 화면을 채우는 보기(한눈에 · 그림)에서는 머리 줄과 함께 휠로 접힌다(org-chrome-fold) */}
          <div className={`sq-toolbar${viewOnly ? ' org-chrome-fold' : ''}`}>
            <div>
              <p className="pj-table-title">{L('squad.desc.title')}</p>
              {/*
                편집 범위 안내는 **자격별로 갈린다**(정본 :155). 종전에는 「전체 / 내 조직」
                두 갈래뿐이라, 조직 축이 없는 ⭐리드에게 「내 조직 구성원의 할당만 편집할 수
                있습니다」 가 떴다 — 정작 리드는 조직 밖 사람을 데려오는 중이라 화면이 자기가
                방금 한 일과 반대되는 말을 했다(PW-423).

                🔴 세 문장 모두 ②를 **같은 말로** 끝낸다(v3.13). 자격에 따라 캐파 문장이
                달라지면 「관리자는 대신 넣을 수 있나 보다」 로 읽혀, 폐기한 대행이 문구로
                되살아난다(PW-362).
              */}
              <p className="pj-table-subtitle">
                {isEditing
                  ? (editableSet === null
                    ? L('squad.desc.editAll')
                    : hasOrgAxis
                      ? L('squad.desc.editOrg')
                      : L('squad.desc.editLead'))
                  : showStage
                    ? L('squad.desc.stage')
                    : L('squad.desc.view')}
              </p>
            </div>
          </div>
          {/* 보기 전환 — 설명 아래 줄 왼쪽. «한눈에»에서는 무대 머리줄(요약 글 앞)이 같은 자리에 세운다 (Figma 17946:81178) */}
          {/* 법인 고르기 — 보기 전환 앞(pivit-work PW-3939 · 정책 §5). 고른 법인 스쿼드가 0개여도 남아야 «전체 법인»으로 돌아간다 */}
          {!showStage && (viewSwitch || entityPicker) && <div className="sq-view-row">{entityPicker && <span className="oe-picker-row">{entityPicker}</span>}{viewSwitch}</div>}

          {/* ── 「내 캐파」 요약 배너 (§5-3.7 · §4 배너 행 v3.48) ──
              캐파의 소유자는 본인이므로, 본인이 자기 값을 어디서 정하는지가 화면에 늘 보여야 한다.
              자리는 스쿼드 탭 공통(보기 전환 아래 · 한눈에·카드·그림) — 첫 보기가 «한눈에»라 표 머리에 두면 못 찾는다. */}
          {myCapacity && (
            <div className="sq-mycap sq-mycap-common" data-testid="squad-my-capacity-banner">
              <span className="sq-mycap-label">{L('squad.mycap.label')}</span>
              <span className="sq-mycap-total" style={{ color: myCapacity.state.color }}>
                {myCapacity.total}
              </span>
              <span className="sq-mycap-max">/ 100</span>
              <span className="sq-mycap-note">
                {myCapacity.diff > 0
                  ? L('squad.mycap.over', { diff: myCapacity.diff })
                  : L('squad.mycap.slack', { diff: -myCapacity.diff })}
                {L('squad.mycap.squads', { count: myCapacity.count })}
                {myCapacity.unset > 0 && (
                  <span className="sq-mycap-unset">{L('squad.mycap.unset', { count: myCapacity.unset })}</span>
                )}
              </span>
              <span className="sq-mycap-owner">
                {rich(L('squad.mycap.owner'))}
                {view === 'stage' && <span data-testid="squad-my-capacity-tail">{L('squad.mycap.tailStage')}</span>}
                {view === 'graph' && <span data-testid="squad-my-capacity-tail">{L('squad.mycap.tailGraph')}</span>}
              </span>
              {myCapacity.target && (
                <button
                  type="button"
                  className="sq-btn sq-btn-sm sq-btn-primary"
                  data-testid="squad-my-capacity-cta"
                  onClick={openMyCapacity}
                >
                  {L(myCapacity.unset > 0 ? 'squad.mycap.setCta' : 'squad.mycap.adjustCta')}
                </button>
              )}
            </div>
          )}

          {/* 묶음 관리 패널 — 툴바 아래 인라인(모달·별도 화면 아님 · §5-6-A «자리»). 카드 보기에서만 */}
          {groupPanel && !viewOnly && canManageLedger && onSaveGroupLevels && (
            <SquadGroupPanel
              key={groupLevelNames.join('\n')}
              levelNames={groupLevelNames}
              groups={squadGroups}
              squads={squads}
              people={people}
              palette={SQUAD_PALETTE}
              onSaveLevels={onSaveGroupLevels}
              onCreateGroup={onCreateGroup}
              onUpdateGroup={onUpdateGroup}
              onDeleteGroup={onDeleteGroup}
              today={todayIsoInZone(timeZone)}
              onClose={() => setGroupPanel(false)}
            />
          )}

          {actionError && (
            <div className="sq-banner sq-banner-error" data-testid="squad-action-error" role="alert">
              <div className="sq-banner-title">{actionError}</div>
              {onDismissActionError && (
                <button type="button" onClick={onDismissActionError} className="sq-btn sq-btn-sm sq-btn-outline">
                  {actionErrorDismissLabel}
                </button>
              )}
            </div>
          )}

          {/* 🔴 다시 불러오는 동안 **목록을 걷어내지 않는다** (PW-109).
              걷어내면 스크롤 높이가 0 으로 줄어 컨테이너의 `scrollTop` 이 0 으로
              리셋된다 — 슬라이더를 한 칸 움직여 저장할 때마다 화면이 맨 위로
              튀고, 열어 둔 팝오버는 앵커를 잃는다. 안내는 **첫 조회**(아직 보여줄
              것이 없을 때)에만 띄운다. */}
          {loading && squads.length === 0 && (
            <LoadingState>{L('squad.loading')}</LoadingState>
          )}

          {!loading && error && (
            <div className="sq-banner sq-banner-error" data-testid="squad-error-banner">
              <div className="sq-banner-title">{L('squad.loadFailed')}</div>
              {onRetry && (
                <button type="button" onClick={onRetry} className="sq-btn sq-btn-sm sq-btn-outline">
                  {L('squad.retry')}
                </button>
              )}
            </div>
          )}

          {!error && (loading ? squads.length > 0 : true) && (
            <>
              {/* 완료 전환 넛지 — 자동 전이는 하지 않고 안내만. p013 미보유자에게는 미노출 */}
              {overdueSquads.length > 0 && !showStage && (
                <div className="sq-banner sq-banner-warn" data-testid="squad-overdue-banner">
                  <div className="sq-banner-title">
                    <WarningIcon size={14} /> {L('squad.overdueTitle', { count: overdueSquads.length })}
                  </div>
                  <div className="sq-banner-body">
                    {overdueSquads.map((sq) => `${sq.name} (${fmtYmd(sq.endDate, L('squad.dateUndecided'))})`).join(' · ')}
                  </div>
                  <div className="sq-banner-note">
                    {L('squad.overdueNote')}
                  </div>
                </div>
              )}

              {/* 스쿼드 0건 빈 상태 — 실제 고객 조직은 전부 여기서 시작한다 */}
              {squads.length === 0 && !squadForm && (
                <div className="sq-empty" data-testid="squad-empty-state">
                  <p className="sq-empty-title">{L('squad.empty.title')}</p>
                  {ledgerReady ? (
                    <>
                      <p className="sq-empty-desc">{L('squad.empty.descAdmin')}</p>
                      <button
                        type="button" onClick={openSquadForm} data-testid="squad-create-open-empty"
                        className="sq-btn sq-btn-primary"
                      >
                        <PlusIcon size={14} /> {L('squad.create')}
                      </button>
                    </>
                  ) : (
                    <p className="sq-empty-desc">{L('squad.empty.descViewer')}</p>
                  )}
                </div>
              )}

              {/* 그림 보기(PW-2356) — 카드 그리드·매트릭스 자리에 선다. 같은 스쿼드 응답으로 그린다 */}
              {showStage && (
                <SquadPillarStage
                  fill
                  key={`squad-${stageRun}`}
                  headStart={entityPicker ? <><span className="oe-picker-head">{entityPicker}</span>{viewSwitch}</> : viewSwitch}
                  renderAvatar={personAvatar}
                  /* 완료 전환 넛지 — «한눈에»에서는 캔버스 위 칩 줄에 한 줄로 선다(누구인지 · 안내는 풍선말) (Figma 17945:80677) */
                  notice={overdueSquads.length > 0 ? (
                    <div
                      className="sq-pillar-notice" data-testid="squad-overdue-banner" role="status"
                      title={`${overdueSquads.map((sq) => `${sq.name} (${fmtYmd(sq.endDate, L('squad.dateUndecided'))})`).join(' · ')}\n${L('squad.overdueNote')}`}
                    >
                      <WarningIcon size={14} /> {L('squad.overdueTitle', { count: overdueSquads.length })}
                    </div>
                  ) : null}
                  side="squad"
                  playFrom={stagePlay ? 'org' : null}
                  squads={squads}
                  people={people}
                  orgUnits={orgUnits}
                  groupLevelNames={groupLevelNames}
                  squadGroups={squadGroups}
                  currentUserId={currentUserId}
                  onOpenMine={openMineFromStage}
                  onOpenProfile={onMemberClick}
                  focusMine={stageFocus}
                  assign={stageAssign}
                  dimension={stageDim}
                  onDimensionChange={changeStageDim}
                  onDone={() => setStagePlay(false)}
                />
              )}
              {showGraph && (
                <SquadGraphView
                  squads={squads} personOf={personOf} renderAvatar={personAvatar} onMemberClick={onMemberClick}
                  levelNames={groupLevelNames} groups={squadGroups} people={people} units={orgUnits} placeOrder={placeOrder} companyName={companyName}
                  onDownloadImage={onDownloadGraphImage}
                  structureAsOf={structureAsOf}
                />
              )}
              {!viewOnly && (<>
              {/* 카드 그리드 — 프로젝트 탭과 같은 격자 */}
              <div className="pj-cards-grid sq-cards-grid">
                {squadForm && squadForm.mode === 'create' && (
                  <SquadFormCard
                    form={squadForm} setForm={editForm} errors={errors}
                    palette={SQUAD_PALETTE} onSubmit={submitSquadForm} onCancel={closeSquadForm}
                    leadCandidates={leadCandidates} submitting={submitting} readOnly={squadFormLocked}
                    groupLevelName={groupLevelNames[0] || null} groupOptions={groupOptions}
                    today={todayIsoInZone(timeZone)}
                  />
                )}

                {cardSquads.flatMap((sq, idx) => {
                  const headKey = cardGroupKeyOf(sq);
                  const prevKey = idx > 0 ? cardGroupKeyOf(cardSquads[idx - 1]) : null;
                  const headRow = headKey && (idx === 0 || prevKey !== headKey)
                    ? renderCardGroupHead(cardGroupHeads.get(headKey), idx === 0) : null;
                  const card = (() => {
                    if (squadForm && squadForm.mode === 'edit' && squadForm.id === sq.id) {
                      return (
                        <SquadFormCard
                          key={sq.id}
                          form={squadForm} setForm={editForm} errors={errors}
                          palette={SQUAD_PALETTE} onSubmit={submitSquadForm} onCancel={closeSquadForm}
                          leadCandidates={leadCandidates} submitting={submitting} readOnly={squadFormLocked}
                      groupLevelName={groupLevelNames[0] || null} groupOptions={groupOptions}
                      today={todayIsoInZone(timeZone)}
                        />
                      );
                    }
                    const members = sq.members || [];
                    const lead = leadOf(sq);
                    const candidates = addTarget === sq.id ? candidatesFor(sq) : [];
                    const stBadge = squadStatusMeta(sq.status);
                    const sqTransitions = transitionsFor(sq);
                    const canTransition = sqTransitions.length > 0;

                    return (
                      <div
                        key={sq.id} data-testid={`squad-card-${sq.id}`}
                        className={[
                          'pj-card sq-card',
                          addTarget === sq.id ? 'is-open' : '',
                          sq.status === 'archived' ? 'is-archived' : '',
                          flashSquadId === sq.id ? 'is-focused' : '',
                        ].filter(Boolean).join(' ')}
                      >
                        {/* 카드 메뉴·이력 팝오버의 **앵커**. 여기 붙여야 종전 CSS
                            (`top: calc(100% + 6px); right: 0`) 와 같은 자리에 뜬다 —
                            트리거(⋯ · 상태 배지) 각각에 붙이면 자리가 미묘하게 달라진다. */}
                        <div className="sq-card-actions" data-testid={`squad-actions-${sq.id}`}>
                          {/* 상태 배지 = 전환 트리거 (p013). 편집 모드와 무관하게 동작.
                              부품은 프로젝트 카드의 상태 표시와 같은 것을 쓴다. */}
                          <StatusBadge
                            data-testid={`squad-status-${sq.id}`}
                            className={`pj-card-status sq-status${canTransition ? ' is-clickable' : ''}`}
                            data-squad-popover-anchor="status"
                            data-status={sq.status}
                            onClick={() => canTransition && setStatusMenu((m) => (m === sq.id ? null : sq.id))}
                            title={canTransition ? L('squad.card.changeStatus') : undefined}
                            style={{ color: stBadge.textColor }}
                          >
                            {stBadge.icon ? (
                              <Icon src={stBadge.icon} size={16} color="currentColor" />
                            ) : (
                              <span className="pj-status-dot" style={{ background: stBadge.dotColor }} />
                            )}
                            <span>{statusText(sq.status)}</span>
                            {canTransition && <ChevronDownIcon size={12} />}
                          </StatusBadge>

                          {ledgerOf(sq.id) && (
                            <span
                              data-testid={`squad-more-${sq.id}`}
                              className="sq-more"
                              data-squad-popover-anchor="more"
                              onClick={() => setMoreMenu((m) => (m === sq.id ? null : sq.id))}
                              title={L('squad.card.manage')}
                            >
                              <MoreIcon size={20} />
                            </span>
                          )}

                          {moreMenu === sq.id && ledgerOf(sq.id) && (
                            <>
                              <AnchoredLayer
                                anchorSelector={`[data-testid="squad-actions-${sq.id}"]`}
                                align="right"
                                panelRef={moreMenuRef}
                                className="sq-menu"
                                style={{ zIndex: SQUAD_MENU_Z }}
                              >
                                <div
                                  data-testid={`squad-more-edit-${sq.id}`} onClick={() => openSquadEdit(sq)}
                                  className="sq-menu-item"
                                >{L('squad.card.edit')}</div>
                                <div
                                  data-testid={`squad-more-history-${sq.id}`}
                                  onClick={() => { setHistFor(sq.id); setMoreMenu(null); onLoadHistory?.(sq.id); }}
                                  className="sq-menu-item"
                                >{L('squad.card.history')}</div>
                                {/* 삭제는 보관 상태에서만 활성 — 운영 중 조직의 실수 삭제 방지(§5-2-B 1번).
                                    보관했어도 앱이 `deleteBlockedReason` 을 넘기면(주 스쿼드로 맡은 프로젝트가 다른 스쿼드에도 붙음 등)
                                    누르기 전에 꺼 두고 그 이유를 같은 풍선으로 보인다 — 눌렀다가 서버 거절로 카드가 사라졌다 돌아오지 않게 (pivit-work PW-2571). */}
                                {(() => {
                                  const notArchived = sq.status !== 'archived';
                                  // 보관했어도 지울 수 없는 이유 — 프로젝트 상세 ⋯ 메뉴 «삭제» 아래 사유 줄(.pd-menu-hint)과 같은 모양으로 늘 보인다
                                  const reason = notArchived ? null : (sq.deleteBlockedReason || null);
                                  const delBlocked = notArchived || reason != null;
                                  return (
                                    <Tooltip content={notArchived ? L('squad.card.deleteOnlyArchived') : undefined}>
                                      <div
                                        data-testid={`squad-more-delete-${sq.id}`}
                                        aria-disabled={delBlocked ? 'true' : undefined}
                                        onClick={() => {
                                          if (!delBlocked) { setDelAsk({ squadId: sq.id, typed: '', effectiveDate: todayIsoInZone(timeZone) }); setMoreMenu(null); }
                                        }}
                                        className={`sq-menu-item sq-menu-item-danger${delBlocked ? ' is-disabled' : ''}`}
                                      >
                                        {L('squad.card.delete')}
                                        {reason != null && (
                                          <span className="sq-menu-hint" data-testid={`squad-delete-reason-${sq.id}`}>{reason}</span>
                                        )}
                                      </div>
                                    </Tooltip>
                                  );
                                })()}
                              </AnchoredLayer>
                            </>
                          )}

                          {histFor === sq.id && (
                            <SquadHistoryPopover
                              anchorSelector={`[data-testid="squad-actions-${sq.id}"]`}
                              squad={sq}
                              rows={history?.[sq.id]}
                              loading={historyLoading}
                              error={historyError}
                              onRetry={() => onLoadHistory?.(sq.id)}
                              onClose={() => setHistFor(null)}
                            />
                          )}

                          {statusMenu === sq.id && canTransition && (
                            <>
                              <AnchoredLayer
                                anchorSelector={`[data-testid="squad-actions-${sq.id}"]`}
                                align="right"
                                panelRef={statusMenuRef}
                                data-testid={`squad-status-menu-${sq.id}`}
                                className="sq-menu"
                                style={{ zIndex: SQUAD_MENU_Z }}
                              >
                                {/* 허용된 전이만 렌더 — 차단 전이는 비활성 항목으로도 보여주지 않는다 */}
                                {sqTransitions.map((t) => (
                                  <div
                                    key={t.to} data-testid={`squad-transition-${sq.id}-${t.to}`}
                                    onClick={() => requestStatus(sq, t.to)}
                                    className="sq-menu-item"
                                  >
                                    {L(`squad.transition.${t.key}`)} <span className="sq-menu-item-to">({statusText(t.to)})</span>
                                  </div>
                                ))}
                              </AnchoredLayer>
                            </>
                          )}
                        </div>

                        <div className="pj-card-info">
                          {/* 종류 딱지는 TF 에만 — 스쿼드가 기본이라 시안(16605:49760)은 이름만 쓴다 */}
                          <p className="pj-card-name sq-card-name">
                            {/* 스쿼드 색 네모(시안 17765:40614, 20 · r6) — 신원색의 한 단계 연한 톤(utility-*-400).
                                신원색은 500 톤이라 80% 로 깔면 400 에 맞는다(배치 표 머리 점은 50% 로 300 톤). */}
                            <span className="sq-color-box" style={{ background: `${sq.color}cc` }} aria-hidden />
                            {sq.name}
                            {sq.kind === 'tf' && <StatusBadge tone="neutral" className="modal-team-chip" data-testid="squad-kind">{L('squad.form.tf')}</StatusBadge>}
                            {/* 편성 권한이 있는 카드 — 받은 사람이 «어디서 고치나»를 찾게(§5-8-B · PW-2635). TF 딱지와 같은 작은 칩. */}
                            {showOrganizerBadge && isOrganizerOf(sq.id) && (
                              <StatusBadge tone="neutral" className="modal-team-chip" data-testid={`squad-organizer-${sq.id}`}>{L('squad.card.organizable')}</StatusBadge>
                            )}
                            {/* «법인 N곳» — 이름 줄 오른쪽(pivit-work PW-3939 · 정책 §4) */}
                            {entityCtx && <EntityCountBadge mix={entityCtx.mixOf(members.map((mm) => mm.userId))} L={L} className="oe-count-end" />}
                          </p>
                          <p className="pj-card-desc">{sq.mission}</p>
                          {/* 리드 칩(pivit-work PW-3887 · 기획 §4 «스쿼드 카드 리드 칩») — 종전 기간 줄의 LEAD 표시를 이 자리로 옮겼다 */}
                          <div className="sq-card-lead" data-testid={`squad-lead-${sq.id}`}>
                            <SquadLeaderPicker
                              testId={`squad-lead-chip-${sq.id}`} tag="LEAD" canPick={canPickLeadOf(sq, lead)} renderAvatar={personAvatar}
                              person={lead ? { ...personOf(lead.userId), id: lead.userId, name: nameOf(lead.userId) } : null}
                              candidates={() => leadCandidatesOf(sq)} emptyText={L('squad.leader.noMembers')}
                              notes={[L('squad.leader.leadNote'), ...(managerDuty?.lead ? [L('squad.leader.dutyNote')] : [])]}
                              /* 호스트가 먼저 반영하고 실패하면 되돌리며 알린다 — 응답을 기다리지 않고 닫는다 */
                              onPick={(userId) => { onSetLead(sq.id, userId, { effectiveDate }); }}
                            />
                          </div>
                        </div>

                        {/* 기간(한시 조직) (Figma 17757:32471) — 리드는 위 카드 이름 아래 칩 */}
                        <div className="sq-meta">
                          <span className="sq-period">
                            <CalendarIcon size={16} /> {spanText(fmtYmd(sq.startDate, L('squad.dateUndecided')), fmtYmd(sq.endDate, L('squad.dateUndecided')))}
                          </span>
                        </div>

                        {/* 팀원 리소스 구성 — 스쿼드 100 기준 (매트릭스의 캐파 기준값과 분모가 다름) */}
                        <SquadComposition squad={sq} members={members} personOf={personOf} />

                        {!isEditing ? withEmptyAdd(sq, members.length === 0,
                          <div className="pj-card-members sq-members">
                            {/* 사진 32px 을 겹치지 않고 나란히(이름 글자 동그라미가 섞인다) · 오른쪽은 인원수.
                                리드는 위 칩에 이름으로 서므로 여기서 다시 표시하지 않는다(Figma 16606:25737). */}
                            <div className="sq-avatar-group">
                              {members.map((mm) => {
                                const p = personOf(mm.userId);
                                return (
                                  <Tooltip
                                    key={mm.userId}
                                    content={`${L('squad.tip.memberSummary', { name: nameOf(mm.userId), share: mm.sharePct || 0, capacity: capText(mm) })}${mm.role === 'lead' ? L('squad.tip.leadSuffix') : ''}`}
                                  >
                                    <div
                                      className={`sq-avatar-wrap${p && onMemberClick ? ' is-clickable' : ''}${entityDimOf(mm.userId)}`}
                                      onClick={() => p && onMemberClick?.(p)}
                                    >
                                      {personAvatar(p || { name: nameOf(mm.userId) }, 32)}
                                    </div>
                                  </Tooltip>
                                );
                              })}
                            </div>
                            <span className="pj-member-count">{squadCountText(members.map((mm) => mm.userId), L('squad.card.memberCount', { count: members.length }))}</span>
                          </div>,
                        ) : (
                          <div className="sq-members-edit">
                            {/* 편집 중 팀원 줄(시안 17764:36918) — 흰 알약 칩(사진 32 · 이름 · x)이 4 간격으로
                                감싸 흐르고, 「팀원 추가」 파선 알약이 같은 줄 끝에 선다. 비중·캐파 숫자는
                                칩에 적지 않는다 — 위 「진행률」 범례와 말풍선이 들고 있다. */}
                            {/* 팀원이 많으면 두 줄까지만 보이고 「더 보기 +N」으로 연다(PW-2570) — 칩이 48px 라
                                카드가 금세 길어져 옆 스쿼드와 비교가 안 됐다. 「팀원 추가」는 끝에 남는다. */}
                            <ChipFold
                              className="sq-chip-row"
                              testId={`squad-chip-row-${sq.id}`}
                              items={members}
                              getKey={(mm) => mm.userId}
                              keep={(mm) => mm.userId === justAddedBySquad[sq.id]}
                              moreLabel={(n) => L('squad.card.moreMembers', { count: n })}
                              lessLabel={L('squad.card.foldMembers')}
                              renderItem={(mm) => {
                                const p = personOf(mm.userId);
                                const editable = canEditMemberOf(sq.id, mm.userId);
                                return (
                                  <StatusBadge as="div"
                                    key={mm.userId}
                                    data-testid={`squad-chip-${sq.id}-${mm.userId}`}
                                    className={`sq-chip ${editable ? 'is-clickable' : 'is-locked'}${entityDimOf(mm.userId)}`}
                                    data-lead={mm.role === 'lead' ? 'true' : undefined}
                                    data-squad-popover-anchor="assign"
                                    onClick={(e) => editable && openAssignPopover(sq.id, mm.userId, e, 0)}
                                    title={`${L('squad.tip.memberSummary', { name: nameOf(mm.userId), share: mm.sharePct || 0, capacity: capText(mm) })}${isCapacityIdle(mm) ? `\n${idleHint}` : ''}${editable ? `\n${L('squad.tip.clickEditAll')}` : `\n${lockReason()}`}`}
                                  >
                                    {personAvatar(p || { name: nameOf(mm.userId) }, 32)}
                                    {/* 이유 문구는 칩 말풍선에 들어 있다 — 점에 따로 달면 말풍선이 둘 뜬다 */}
                                    {isCapacityIdle(mm) && (
                                      <span
                                        className="sq-idle-dot"
                                        data-testid={`squad-chip-cap-idle-${sq.id}-${mm.userId}`}
                                        aria-hidden
                                      />
                                    )}
                                    <span className="sq-chip-name">{nameOf(mm.userId)}</span>
                                    {entityBadgeOf(mm.userId)}
                                    {editable && onRemoveMember && (
                                      <span
                                        className="sq-chip-remove"
                                        onClick={(e) => { e.stopPropagation(); unassign(sq.id, mm.userId); }}
                                        title={L('squad.card.unassign')}
                                      >
                                        <CloseIcon size={14} />
                                      </span>
                                    )}
                                  </StatusBadge>
                                );
                              }}
                              trailing={<>
                              {members.length === 0 && !canAddToSquad(sq.id) && (
                                <span className="sq-chip-empty">{L('squad.card.noMembers')}</span>
                              )}
                              {canAddToSquad(sq.id) && (
                                <button
                                  type="button" data-testid={`squad-add-member-${sq.id}`}
                                  className={`sq-add-member-btn${addTarget === sq.id ? ' is-open' : ''}`}
                                  onClick={() => (addTarget === sq.id ? closeAddMember() : openAddMember(sq))}
                                >
                                  <PlusIcon size={20} /> {L('squad.card.addMember')}
                                </button>
                              )}
                              </>}
                            />

                            {!canAddToSquad(sq.id) ? (
                              /* 정본 :175 — 권한이 없으면 버튼 대신 캡션. 후보가 언제나
                                 비는 버튼을 두면 눌러 보고 나서야 못 한다는 걸 안다. */
                              <p className="sq-add-caption">{L('squad.card.addCaption')}</p>
                            ) : (addTarget === sq.id && (
                              /* 팀원 추가 겹창(시안 17765:40299) — 카드 전체를 흐린 흰 막(alpha-white-60 + blur 20)으로
                                 덮고 가운데에 제목 · 검색 · 후보 목록 · 취소/추가 를 세운다. 후보를 눌러 고르고(여럿 가능)
                                 「추가」 로 확정한다 — 전처럼 한 번 눌러 바로 배정되지 않는다. 막 바깥(카드 흐린 부분)을
                                 누르거나 Escape 면 닫는다. */
                              <div
                                className="sq-add-cover" data-testid={`squad-add-overlay-${sq.id}`}
                                onClick={(e) => { if (e.target === e.currentTarget && e.detail <= 1) closeAddMember(); }}
                              >
                                <div
                                  className="sq-add-dialog" role="group" aria-label={L('squad.card.addMember')}
                                  onKeyDown={(e) => { if (e.key === 'Escape') closeAddMember(); }}
                                >
                                  <p className="sq-add-title">{L('squad.card.addMember')}</p>
                                  <div className="sq-add-body">
                                  <label className="sq-add-search">
                                    <SearchIcon size={20} />
                                    <input
                                      autoFocus value={addQuery} aria-label={L('squad.card.searchMember')}
                                      onChange={(e) => setAddQuery(e.target.value)}
                                      placeholder={L('squad.card.searchPlaceholder')}
                                    />
                                  </label>
                                  <div className={`sq-add-list${onLoadMemberSuggestions ? ' has-suggest' : ''}`} role="listbox" aria-multiselectable="true">
                                    {renderSuggestions(sq)}
                                    {candidates.map((n) => (
                                      <div
                                        key={n.id} data-testid={`squad-add-candidate-${n.id}`}
                                        className={`sq-add-item${addPicked.includes(n.id) ? ' is-picked' : ''}`}
                                        role="option" aria-selected={addPicked.includes(n.id)}
                                        onClick={() => togglePick(n.id)}
                                      >
                                        {addItemAvatar(n, 32)}
                                        <div className="sq-add-text">
                                          {entityCtx?.badgeOf(n.id) ? (
                                            <span className="oe-name-row">
                                              <span className="sq-add-name">{n.name}</span>
                                              {entityBadgeOf(n.id)}
                                            </span>
                                          ) : <span className="sq-add-name">{n.name}</span>}
                                          <span className="sq-add-meta">{n.title} · {n.team}</span>
                                        </div>
                                        {addPicked.includes(n.id) && (
                                          <span className="sq-add-pick" aria-hidden><CheckIcon size={16} /></span>
                                        )}
                                      </div>
                                    ))}
                                    {candidates.length === 0 && (
                                      <div className="sq-add-none">
                                        {/* 사유는 **이 자리에서 실제로 후보를 지운 조건**만 말한다.
                                            리드에게는 조직 범위가 사유가 아니다(PW-423). */}
                                        {L(editableSet !== null && !squadAxisOf(sq.id) ? 'squad.card.noCandidatesOutOfScope' : 'squad.card.noCandidates')}
                                      </div>
                                    )}
                                  </div>
                                  </div>
                                  <div className="sq-add-actions">
                                    <button type="button" className="sq-btn sq-btn-sm sq-btn-outline" onClick={closeAddMember}>
                                      {L('squad.card.addCancel')}
                                    </button>
                                    <button
                                      type="button" className="sq-btn sq-btn-sm sq-btn-primary"
                                      data-testid={`squad-add-confirm-${sq.id}`}
                                      disabled={addPicked.length === 0}
                                      onClick={() => confirmAddMember(sq)}
                                    >
                                      {L('squad.card.addConfirm')}
                                    </button>
                                  </div>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {/* 담당 프로젝트 — 구분선 아래 (정책 §4 카드 구조 · PW-1428) */}
                        {Array.isArray(sq.projects) && (
                          <SquadProjectSection
                            squad={sq}
                            linkCountOf={(id) => projectLinkCounts.get(id) || 0}
                            candidates={projTarget === sq.id
                              ? projectOptions.filter((p) => !sq.projects.some((x) => x.id === p.id))
                              : []}
                            existingNames={projectNames}
                            isEditing={isEditing}
                            editable={canLinkProjectsOf(sq.id)}
                            canCreate={canCreateProject}
                            pickerOpen={projTarget === sq.id}
                            onOpenPicker={() => setProjTarget(sq.id)}
                            onClosePicker={() => setProjTarget(null)}
                            onOpenProject={onOpenProject}
                            onLinkProjects={onLinkProjects}
                            onCreateProject={onCreateProject}
                            onDetachedError={onProjectDetachedError}
                            onSetPrimarySquad={onSetPrimarySquad}
                            onUnlinkProject={onUnlinkProject}
                          />
                        )}
                      </div>
                    );
                  })();
                  return headRow ? [headRow, card] : [card];
                })}
              </div>

              {/* ── 멤버 × 스쿼드 배치 매트릭스 ── */}
              {squads.length > 0 && (
                <div className="pj-table-section sq-matrix-section">
                {/* 제목·안내는 흰 표 상자 **바깥 위**에 선다(PW-905). 프로젝트 탭과 달리 위에 붙지 않고
                    본문과 같이 흘러간다 — 2026-10-25 스쿼드 탭 시안(Figma 16606:26015) 반영. */}
                <div className="pj-table-header-text sq-matrix-head">
                  <p className="pj-table-title">{L('squad.matrix.title')}</p>
                  <p className="pj-table-subtitle">
                    {isEditing
                      ? L('squad.matrix.subtitleEdit')
                      : L('squad.matrix.subtitleView')}
                  </p>
                </div>
                {/* 과부하 띠(Figma 17757:34931) — 표 바깥 위. 차단하지 않고 현실을 먼저 드러낸다 */}
                {overloaded.length > 0 && (
                  <div className="sq-overload" data-testid="squad-overload-banner" role="status">
                    <span className="sq-overload-title"><WarningIcon size={14} /> {L('squad.overload.title')}</span>
                    {overloaded.map((id) => (
                      <Tooltip key={id} content={`${nameOf(id)} ${plannedTotalPct(squads, id)}%`}>
                        <span className="sq-overload-person">
                          {personAvatar(personOf(id) || { name: nameOf(id) }, 24)}
                          <span>{nameOf(id)}</span>
                        </span>
                      </Tooltip>
                    ))}
                    <span className="sq-overload-body">{L('squad.overload.body')}</span>
                  </div>
                )}
                <div className="sq-panel">



                  {/* 바둑판 뼈대는 프로젝트 탭과 같은 AssignmentGrid 다(PW-838) — 이름 칸과
                      「캐파 사용」 칸이 가로로 밀어도 좌우에 붙어 있다. 칸 안의 모양만 여기서 정한다. */}
                  {/* 본문을 마우스로 끌어 좌우로 민다(dragScroll) — 스쿼드 열이 많으면 표가 판보다 넓어진다 */}
                  <AssignmentGrid
                    className="sq-grid"
                    tableClassName="sq-table"
                    dragScroll
                    columns={squads}
                    rows={rowIds.map((userId) => {
                      const p = personOf(userId);
                      const count = squadCountOf(squads, userId);
                      const total = plannedTotalPct(squads, userId);
                      const segments = planSegments(squads, userId);
                      const cst = capacityState(total);
                      const diff = total - CAPACITY;
                      // 미설정은 합계에서 빠져 있다 — 합계가 낮은 이유를 화면이 스스로 말한다
                      const unsetCount = unsetCapacityCount(squads, userId);
                      const clickable = !!(p && onMemberClick);
                      const rowLabel = p?.avatar || nameOf(userId).slice(0, 2);
                      // 사진이 있으면 사진, 없으면 이름 글자 — 이웃 탭 「프로젝트」의
                      // `MemberTable` 과 같은 갈래다. `avatar` 는 **이니셜 문자열**이라
                      // 이미지로 못 쓴다(같은 필드에 두 뜻을 담지 않는다).
                      const photo = p?.photoUrl || null;
                      return { userId, p, count, total, segments, cst, diff, unsetCount, clickable, rowLabel, photo };
                    })}
                    rowKey={(row) => row.userId}
                    rowProps={(row) => ({ 'data-testid': `squad-matrix-row-${row.userId}` })}
                    classes={{
                      nameTh: 'sq-th-name',
                      colTh: 'sq-th-col',
                      totalTh: 'sq-th-cap',
                      colTd: 'sq-td-cell',
                      totalTd: 'sq-td-cap',
                      emptyTd: 'sq-empty-row',
                    }}
                    nameHeader={L('squad.matrix.colMember')}
                    totalHeader={(
                      <>
                        {L('squad.matrix.colCapacity')}
                        <span className="sq-th-cap-basis">{L('squad.matrix.colCapacityBasis')}</span>
                      </>
                    )}
                    renderColumnHeader={(sq) => (
                      <span className="sq-th-col-inner">
                        {/* 머리 네모는 스쿼드 색의 반 농도(시안 300 단계) — 칸 바탕(8%)보다 짙어 열을 가리킨다 */}
                        <span className="pj-th-dot" style={{ background: `${sq.color}80` }} />
                        <span className="pj-th-label">{sq.name}</span>
                        {entityCtx && <EntityCountBadge mix={entityCtx.mixOf((sq.members || []).map((mb) => mb.userId))} L={L} />}
                      </span>
                    )}
                    renderName={({ userId, p, clickable, rowLabel, photo }) => (
                      <div
                        className={`sq-name-cell${clickable ? ' is-clickable' : ''}${entityDimOf(userId)}`}
                        onClick={() => p && onMemberClick?.(p)}
                      >
                        <span className="sq-avatar-wrap">
                        <PhotoOr
                          src={photo}
                          className="pj-member-avatar sq-avatar-lg sq-avatar-photo"
                          fallback={(
                        <span
                          className="pj-member-avatar pj-member-initials sq-avatar-lg"
                          style={{
                            fontSize: avatarFontPx(rowLabel, 40),
                            ...(p?.color
                              ? { background: `${p.color}24`, color: p.color, borderColor: 'transparent' }
                              : {}),
                          }}
                        >{rowLabel}</span>
                          )}
                        />
                        {/* 재직 상태 점 — 명부에 `status` 가 있을 때만(조직도 카드와 같은 색표) */}
                        {p?.status && MEMBER_STATUSES[p.status] && (
                          <span className="sq-online-dot" style={{ background: MEMBER_STATUSES[p.status].dotColor }} />
                        )}
                        </span>
                        {/* 자리가 모자라 말줄임으로 끊긴 이름도 읽을 수 있어야 한다 —
                            끊긴 채 확인할 방법이 없으면 그건 그것대로 결함이다. */}
                        <span className="pj-member-name" title={nameOf(userId)}>{nameOf(userId)}</span>
                        {entityBadgeOf(userId)}
                        {/* 🔴 자물쇠는 **그 행에 열린 셀이 하나도 없을 때만** 선다 —
                            §5-3.9 화면 규칙 1 은 행 단위 잠금 표시를 금지한다. 조직 축만
                            보고 세우면, 자기 스쿼드 열이 열려 있는 리드에게 전 행이 잠긴
                            것처럼 보인다 — 한 화면이 「잠겼다」와 「눌린다」를 동시에
                            말하게 된다(PW-423). */}
                        {isEditing && !inScope(userId) && leadSet.size === 0 && (
                          <Tooltip content={L('squad.tip.lockedOrg')}>
                            <span className="sq-lock">
                              <LockIcon size={13} />
                            </span>
                          </Tooltip>
                        )}
                      </div>
                    )}
                    renderCell={({ userId }, sq) => {
                      const mm = (sq.members || []).find((x) => x.userId === userId);
                      const editable = canEditMemberOf(sq.id, userId);
                      // 🔴 **배정을 새로 만드는 것은 조직의 결정**이다(§5-3.7) —
                      // 본인 여부로 열리는 것은 이미 있는 내 배정의 캐파뿐이다.
                      // 서버도 같은 규칙이라, 여기서 열어 두면 403 만 돌아온다.
                      const canAssign = canEditShareOf(sq.id, userId);
                      const isLead = mm?.role === 'lead';
                      const capUnset = !!mm && isCapacityUnset(mm);
                      // 배분은 받았는데 그 시간이 아무의 캐파에도 안 잡힌 상태.
                      // 오류가 아니라 안내 대상이다(§5-3.6 · §10-A15).
                      const capIdle = isCapacityIdle(mm);
                      const mine = isSelfRow(userId);
                      return (
                        mm ? (
                          <Tooltip
                            content={[
                              `${nameOf(userId)} · ${sq.name}`,
                              L('squad.tip.cellCapacity', { capacity: capText(mm) }),
                              L('squad.tip.cellShare', { share: mm.sharePct || 0 }),
                              capIdle ? idleHint : '',
                              isLead ? L('squad.tip.lead') : '',
                              cellHint(L, mine, editable),
                            ].filter(Boolean).join('\n')}
                          >
                          <div
                            data-testid={`squad-cell-${sq.id}-${userId}`}
                            className={[
                              'sq-cell',
                              editable ? 'is-clickable' : '',
                              // 미설정은 **형태**로 말한다 — 색이 죽어도 점선은 남는다(§5-3.7)
                              capUnset ? 'is-cap-unset' : '',
                            ].filter(Boolean).join(' ')}
                            data-squad-popover-anchor="assign"
                            onClick={(e) => editable && openAssignPopover(sq.id, userId, e, 8)}
                            style={capUnset ? undefined : { background: `${sq.color}14` }}
                          >
                            {/* 윗줄 = 캐파 사용(합계의 재료) · 아랫줄 = 스쿼드 내 비중(합계 밖).
                                한 값만 보이면 나머지를 보는 사람이 추측으로 채우고,
                                그 추측이 두 축을 하나로 뭉갠다(§5-3.2) */}
                            {capUnset ? (
                              // 「미설정」은 칸 말풍선의 캐파 줄이 말한다 — 여기 따로 달면 말풍선이 둘 뜬다
                              <span
                                className="sq-cell-pct is-unset"
                                data-testid={`squad-cell-cap-unset-${sq.id}-${userId}`}
                              />
                            ) : (
                              <span className="sq-cell-pct">{mm.allocationPct}%</span>
                            )}
                            {/* 오른쪽 작은 줄 — LEAD 태그(리드만) + 스쿼드 내 비중(합계 밖) (Figma 17757:34956) */}
                            <span className="sq-cell-side">
                              {isLead && <LeadTag filled />}
                              <span
                                className="sq-cell-share"
                                data-testid={`squad-cell-share-${sq.id}-${userId}`}
                              >
                                {capIdle && (
                                  <span
                                    className="sq-idle-dot"
                                    data-testid={`squad-cell-cap-idle-${sq.id}-${userId}`}
                                    aria-hidden
                                  />
                                )}
                                {mm.sharePct ? L('squad.matrix.cellShare', { share: mm.sharePct }) : L('squad.matrix.cellShareNone')}
                              </span>
                            </span>
                          </div>
                          </Tooltip>
                        ) : isEditing ? (
                          <Tooltip
                            content={canAssign
                              ? L('squad.tip.assignEmpty', { squad: sq.name })
                              : lockReason()}
                          >
                            <div
                              data-testid={`squad-empty-cell-${sq.id}-${userId}`}
                              className={`sq-cell-add${canAssign ? '' : ' is-locked'}`}
                              onClick={() => canAssign && assign(sq.id, userId)}
                            >
                              {canAssign && <PlusIcon size={14} />}
                            </div>
                          </Tooltip>
                        ) : (
                          <span className="sq-cell-empty"><span className="pj-cell-dot pj-cell-dot-empty" /></span>
                        )
                      );
                    }}
                    renderTotal={({ userId, count, total, segments, cst, diff, unsetCount }) => (
                      <div className="sq-cap">
                        <div className="sq-cap-nums">
                          {/* 초과 표식 — 「빨강」만으로 초과를 말하지 않기 위한 형태 신호(§5-3.2).
                              색각 이상·흑백 인쇄에서 숫자색이 죽어도 이 표식은 남는다 */}
                          {cst.key === 'over' && (
                            <Tooltip content={L('squad.tip.over100')}>
                              <span
                                data-testid={`squad-capacity-over-${userId}`}
                                className="sq-cap-warn"
                              >
                                <WarningIcon size={14} />
                              </span>
                            </Tooltip>
                          )}
                          <span
                            data-testid={`squad-capacity-total-${userId}`}
                            className="sq-cap-total"
                            style={{ color: cst.color }}
                          >
                            {total}
                          </span>
                          <span className="sq-cap-max">/ 100</span>
                        </div>
                        <CapacityBar segments={segments} total={total} width="100%" />
                        <span className={`sq-cap-note${cst.key === 'over' ? ' is-over' : ''}`}>
                          {unsetCount > 0 && (
                            <span data-testid={`squad-capacity-unset-${userId}`}>
                              {L('squad.matrix.unsetCount', { count: unsetCount })}
                            </span>
                          )}
                          {capacityNote(L, { total, diff, count, unsetCount })}
                        </span>
                      </div>
                    )}
                    empty={L('squad.matrix.emptyRow')}
                  />

                </div>
                </div>
              )}
              </>)}
            </>
          )}
        </div>
      </div>

      {/* 배정 편집 팝오버 */}
      {popover && popSquad && popAssign && (
        <SquadAssignPopover
          key={`${popover.squadId}:${popover.userId}`}
          pos={popover}
          anchorSelector={popover.anchorSelector || null}
          anchorRect={popover.anchorRect || null}
          boundsSelector={popover.boundsSelector || null}
          fitWhole={!!popover.fitWhole}
          holdOpen={!!popover.settle}
          heldTop={popover.heldTop ?? null}
          squad={popSquad}
          assignment={popAssign}
          personName={nameOf(popover.userId)}
          topBoundarySelector=".sq-header"
          avatar={personAvatar(personOf(popover.userId) || { name: nameOf(popover.userId) }, 32)}
          othersPct={plannedTotalPct(squads.filter((sq) => sq.id !== popSquad.id), popover.userId)}
          othersShare={(popSquad.members || [])
            .filter((m) => m.userId !== popover.userId)
            .reduce((t, m) => t + (m.sharePct || 0), 0)}
          counted={isCountedStatus(popSquad.status)}
          canEditShare={canEditShareOf(popover.squadId, popover.userId)}
          canManageMember={canEditShareOf(popover.squadId, popover.userId)}
          canAssignLead={canSetLeadOf(popover.squadId, popover.userId)}
          viaLead={squadAxisOf(popover.squadId)}
          canEditCapacity={canEditCapacityOf(popover.userId)}
          canRequestCapacity={canRequestCapacityOf(popover.squadId, popover.userId)}
          capacityRequested={isCapacityRequested(popover.squadId, popover.userId, popAssign)}
          planSumPct={popAssign.planSumPct ?? null}
          onRequestCapacity={() => requestCapacity(popover.squadId, popover.userId)}
          isSelf={isSelfRow(popover.userId)}
          onSetShare={(share) => setShare(popover.squadId, popover.userId, share)}
          onSetPct={(pct) => setPct(popover.squadId, popover.userId, pct)}
          onToggleLead={() => toggleLead(popover.squadId, popover.userId, popAssign.role === 'lead')}
          onRemove={() => unassign(popover.squadId, popover.userId)}
          onClose={() => setPopover(null)}
        />
      )}

      {/* 스쿼드 삭제 확인 모달 — 파괴적 작업. 스쿼드명 정확 재입력을 요구한다(§5-2-B).
          공용 확인 창(ConfirmModal · PW-836) — 막을 `document.body` 로 포털하는 일(PW-533)도 그 창이
          한다. 확인 버튼은 이름을 맞게 칠 때까지 confirmDisabled 로 잠근다(취소는 늘 열려 있다).
          막을 누르면 취소, Escape 로는 닫지 않는다(위 Escape 처리 주석 — 파괴적 작업). */}
      {delAsk && (() => {
        const sq = squads.find((s) => s.id === delAsk.squadId);
        if (!sq) return null;
        const nameOk = delAsk.typed.trim() === sq.name;
        return (
          <ConfirmModal
            title={L('squad.del.title')}
            body={
              <>
                {/* 사라지는 것 / 남는 것을 나란히 보여준다 */}
                <div className="sq-split">
                  <div className="sq-split-col is-loss">
                    <div className="sq-split-title">{L('squad.del.lost')}</div>
                    <div className="sq-split-body">
                      {L('squad.del.lostAssignments', { count: (sq.members || []).length })}<br />
                      {L('squad.del.lostHistory')}
                    </div>
                  </div>
                  <div className="sq-split-col is-kept">
                    <div className="sq-split-title">{L('squad.del.kept')}</div>
                    <div className="sq-split-body">
                      {L('squad.del.keptLedger')}<br />
                      {L('squad.del.keptActuals')}
                    </div>
                  </div>
                </div>

                <p className="sq-modal-note">
                  {rich(L('squad.del.note', { name: sq.name }))}
                </p>
                <input
                  autoFocus value={delAsk.typed} aria-label={L('squad.del.input')}
                  className="sq-modal-input"
                  onChange={(e) => setDelAsk((d) => ({ ...d, typed: e.target.value }))}
                  placeholder={sq.name}
                />
                {/* 적용일(PW-2697) — 지운 날부터 지난 날짜 구조에서 빠진다. 폼 칸과 같은 이름표 + 칸 */}
                <div className="sq-form-field" data-testid="squad-delete-effective-date">
                  <div className="sq-field-label">{L('squad.effectiveDate.label')}</div>
                  <DateInput
                    value={delAsk.effectiveDate} max={todayIsoInZone(timeZone)}
                    aria-label={L('squad.effectiveDate.label')}
                    className="sq-field"
                    onChange={(v) => setDelAsk((d) => ({ ...d, effectiveDate: clampToToday(v, todayIsoInZone(timeZone)) }))}
                  />
                </div>
              </>
            }
            danger
            confirmDisabled={!nameOk}
            confirmLabel={L('squad.del.confirm')}
            cancelLabel={L('squad.del.cancel')}
            onConfirm={() => { if (nameOk) { onDeleteSquad?.(sq.id, { effectiveDate: delAsk.effectiveDate }); setDelAsk(null); setMoreMenu(null); } }}
            onCancel={() => setDelAsk(null)}
            closeOnEscape={false}
            zIndex={SQUAD_MODAL_Z}
            testId="squad-delete-modal"
            cancelTestId="squad-delete-cancel"
            confirmTestId="squad-delete-confirm"
          />
        );
      })()}

      {/* 상태 전환 확인 모달 — 재개(과부하 경고)·보관만 거친다. 공용 확인 창(ConfirmModal · PW-836) —
          막을 `document.body` 로 포털하는 일(PW-533)도 그 창이 한다. */}
      {statusAsk && (() => {
        const sq = squads.find((s) => s.id === statusAsk.squadId);
        if (!sq) return null;
        const reopen = statusAsk.kind === 'reopen';
        return (
          <ConfirmModal
            title={L(reopen ? 'squad.status.reopenTitle' : 'squad.status.archiveTitle')}
            body={
              <>
                <p className="sq-modal-desc">
                  {rich(L(reopen ? 'squad.status.reopenDesc' : 'squad.status.archiveDesc', { name: sq.name }))}
                </p>

                {/* 재개로 과부하가 새로 생기는 멤버 사전 경고 — 차단하지는 않는다 */}
                {reopen && statusAsk.overloads.length > 0 && (
                  <div className="sq-warnbox">
                    <div className="sq-warnbox-title">
                      <WarningIcon size={14} /> {L('squad.status.reopenOverload', { count: statusAsk.overloads.length })}
                    </div>
                    <div className="sq-warnbox-body">
                      {statusAsk.overloads.map((o) => `${nameOf(o.userId)} ${o.total}%`).join(' · ')}
                    </div>
                    <div className="sq-warnbox-note">{L('squad.status.reopenOverloadNote')}</div>
                  </div>
                )}
              </>
            }
            // 재개든 보관이든 이 창의 **확인** 은 주 동작이다 — 위험(빨강)으로 칠하지 않는다.
            // 성격 차이는 본문 문구가 설명한다.
            confirmLabel={L(reopen ? 'squad.status.reopenConfirm' : 'squad.status.archiveConfirm')}
            cancelLabel={L('squad.status.cancel')}
            onConfirm={() => applyStatus(statusAsk.squadId, statusAsk.to)}
            onCancel={() => setStatusAsk(null)}
            zIndex={SQUAD_MODAL_Z}
            testId="squad-status-modal"
            confirmTestId="squad-status-confirm"
          />
        );
      })()}
    </div>
    </OrgLabelsContext.Provider>
  );
}
