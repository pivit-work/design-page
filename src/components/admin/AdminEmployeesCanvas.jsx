import { Fragment, createContext, useContext, useState, useMemo, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import DpStatusBadge from '../shared/StatusBadge.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { TOOLTIP_MARGIN } from '../shared/tooltipPlacement.js';
import { appFailureText, failureText, isNotifiedFailure } from '../shared/notifiedFailure.js';
import AvatarFallback from './AvatarFallback.jsx';
import Card from './Card.jsx';
import SectionLabel from './SectionLabel.jsx';
import { narrowByParent, applyJobAxisChange, jobAxisNoticeText, isValidPair, parentsOf, axisValueLabel, JOB_AXIS_DEFAULT_LABELS } from './jobAxis.js';
import JobAxisSelect from './JobAxisSelect.jsx';
import OrgTreePicker, { OrgPathLabel } from './OrgTreePicker.jsx';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import { LIST_NO_SORT_COLS, nextListSort, sortListMembers } from './employeesListSort.js';
import ModalShell from '../shared/ModalShell.jsx';
import SidePanelShell from '../shared/SidePanelShell.jsx';
import Tabs from '../shared/Tabs.jsx';
import Button from '../shared/Button.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import useShowMore from '../shared/useShowMore.js';
import { AdminButton, AdminNotice } from './kit/CsvImportParts.jsx';
import Switch from '../shared/Switch.jsx';
import {
  buildOrgTree, findOrgEntry, primaryOrgEntry, matchesOrgSubtree, ORG_FILTER_UNASSIGNED, ORG_PATH_SEP,
} from './orgTree.js';
import SquadPicker, { SquadCell, isVisibleSquadStatus } from './SquadPicker.jsx';
import { ExportMenu, SalaryExportModal } from './employeeExport.jsx';
/* 구성원 기록 창 3종 — 폐기된 스프레드시트에서 옮겨 왔다(PW-576). 코드는 그대로다. */
import {
  HrProfileModal, HrProfileInline, flushSalaryPending, SalaryHistoryModal, CeoConfirmModal, CeoBadge, IconSalary, IconCrown, fmtSalaryWithCurrency,
  serviceStartHintText, isoDay, RestrictedNote,
  peekHrProfile, keepHrProfile, keepHrTrainings, keepHrBenefits, forgetLoad as forgetHrProfile, keepLoadForCancel,
  hasHrProfileEntry, armLoad, settleLoadOnEnter, disarmLoad, bumpHandoffEpoch, currentHandoffEpoch,
} from './AdminEmployeeRecordModals.jsx';
import { buildExportItems } from './employeeExportItems.js';
import AdminInviteModal from './AdminInviteModal.jsx';
import DateInput from '../shared/DateInput.jsx';
import { isUnreadableDate } from '../shared/dateText.js';
import FormField from '../shared/FormField.jsx';
import ToneBadge from '../shared/StatusBadge.jsx';
import Chip from '../shared/Chip.jsx';
import TextInput from '../shared/TextInput.jsx';
import ArchivedRecordsSection, { ArchivedNote } from './ArchivedRecordsSection.jsx';
import MemberAssetsSection, { SeatLockedBox } from './MemberAssetsSection.jsx';
import MemberPerformanceSection from './MemberPerformanceSection.jsx';
import MemberLeaveSection from './MemberLeaveSection.jsx';
import MemberAbsenceHistorySection from './MemberAbsenceHistorySection.jsx';
import { todayIsoInZone } from '../shared/calendarDate.js';
import OffboardingReasonSection from './OffboardingReasonSection.jsx';
import LeftEventsSection from './LeftEventsSection.jsx';
import { ARCHIVED_RECORDS_DEFAULT_LABELS } from './archivedRecordsLabels.js';
import Select from '../shared/Select.jsx';
import Radio from '../shared/Radio.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import { EntitySwatch } from '../orgchart/EntityParts.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import {
  parseAddedAtRange, inAddedAtRange, rangeFromDates, datesOfRange, formatAddedAtRange,
} from './addedAtFilter.js';
import RosterTable from '../shared/RosterTable.jsx';
import {
  IconAlert, IconCheck, IconCheckmark, IconChevronDown, IconChevronLeft, IconChevronRight,
  IconMore, IconPlus, IconUser, IconX,
} from './employeesIcons.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { isEnterKey } from '../shared/enterKey.js';
import { ArrowDownGlyph, ArrowUpGlyph, CalendarGlyph, FunnelGlyph, PencilGlyph } from '../shared/lineIcons.jsx';
import { filterSearchOptions } from '../shared/searchOptions.js';
import Pagination from '../shared/Pagination.jsx';
import Skeleton, { SkeletonList } from '../shared/Skeleton.jsx';
import { ColumnJump, ColumnPanel } from './EmployeesColumnPanel.jsx';
import { COLUMN_GROUPS, extraColWidth, orderExtraCols } from './employeesExtraCols.js';
import LoadingState from '../shared/LoadingState.jsx';
import Spinner from '../shared/Spinner.jsx';
import Stack from '../shared/Stack.jsx';
import { NoteText } from '../shared/SharedText.jsx';
import { resolveKoreanParticles } from '../shared/koreanParticle.js';
import { won, seatNum } from '../shared/money.js';
import { affiliationWithLeaders, leadsAfter } from './affiliationLeaders.js';
import { highestFirst, pickOrder } from '../shared/hierarchyPickOrder.js';
import EmptyState from '../shared/EmptyState.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';
import { dayInText } from '../shared/displayDay.js';

/**
 * AdminEmployeesCanvas — 어드민 "직원 관리" 화면 Pure 컴포넌트.
 * pivit-specs 의 admin-employees-view.jsx 시안을 design-page 정본으로 포팅.
 *
 * 시안 대비 차이 (pivit-work 데이터 모델에 맞춤):
 *  - "매니저"(개인 상급자)는 **직접 배정한다** — 미배정 탭의 배정 드롭다운, 전체 구성원
 *    탭(시트)의 매니저 컬럼. 조직장 자리와는 별개 축이다(PW-292).
 *  - "미배정" 은 조직 단위(orgUnit) 기준. 배정은 orgUnit 선택으로 처리.
 *  - 탭은 2 개: 전체 구성원 / 미배정 관리. (초대 관리는 별도 트랙)
 *
 * 모든 데이터·라벨은 props 로 받는다 (page wrapper 가 fetch·매핑·i18n·persist 소유).
 * UI 상태(탭/검색/필터/페이지/열린 메뉴/편집 draft)만 내부에서 관리한다.
 * 스타일은 design-page 토큰 기반 src/admin.css (.admin-emp-*) 클래스.
 * 호스트 앱은 `@pivit-work/design-page/styles/admin.css` 를 import 해야 한다.
 */

const DEFAULT_LABELS = {
  tabs: { members: '전체 구성원', unassigned: '미배정 관리', invites: '초대 관리', appointments: '발령 이력' },
  /** 협의 단가 계약 좌석 안내 (PW-344 ⑤) — **차단이 아니라 과금**이라는 사실을 문구가 밝힌다. */
  contract: {
    seatsLabel: '계약 좌석',
    seatsValue: (min, max) => (max == null ? `${seatNum(min)}명 이상` : `${seatNum(min)}~${seatNum(max)}명`),
    billedLabel: '청구 좌석',
    billedValue: (seats) => `${seatNum(seats)}명`,
    underMinReason: (min) => `(약정 하한 ${seatNum(min)}좌석으로 청구)`,
    overMax: (max, unit) =>
      `계약 좌석 범위(${seatNum(max)}명)를 초과했습니다. 구성원 추가는 계속 가능하며, 초과분은 ${won(unit)} 단가로 청구되고 영업팀에 통지됩니다.`,
  },
  /**
   * 목록 위 좌석·청구 요약 (admin-spec §3.1·§3.7·§3.7-A). 좌석 증감이 언제 청구되는지를
   * 늘리기 **전에** 알게 한다 — 첫 주기는 바로 일할 청구, 그 뒤는 다음 청구일 반영.
   */
  billingSummary: {
    plan: (name) => `${name} 플랜`,
    activeSeats: '활성 좌석',
    // 활성 좌석 중 가입 전인 사람 — 좌석에서 빼지 않고 «그중»으로 보인다 (admin-spec §3.7 · PW-2059)
    unjoinedSeats: (n) => `(그중 미가입 ${n}명)`,
    supportAccounts: (n) => `PALBIT 지원 계정 ${n}명은 좌석에 세지 않습니다`,
    unjoinedSeatsHint: '가입 전이어도 등록된 재직·수습 구성원은 좌석이에요',
    perSeat: (price) => `좌석당 ${won(price)}/월`,
    firstCycle: (days) =>
      days == null
        ? '첫 주기라 좌석 추가분은 즉시 일할 청구됩니다'
        : `첫 주기라 좌석 추가분은 즉시 일할 청구됩니다 (잔여 ${days}일분)`,
    nextCycle: (date) => `좌석 증감은 다음 청구일(${date})에 반영`,
    billingBlocked: '결제수단 미등록: 좌석을 늘릴 수 없습니다',
    seatCapReached: 'Free 상한 도달: 업그레이드 필요',
    goBilling: '결제·구독',
    suspendedStatus: '이용 정지',
    suspendedNote: '정지 중에는 구성원을 늘리거나 줄일 수 없습니다. 결제하시면 그 순간 다시 이용하고, 결제한 날이 새 청구일이 됩니다.',
  },
  countSuffix: '명',
  /** 전체 구성원 인원 합계 한 줄(pivit-work PW-3628 · admin-spec §3.1 PW-3619 물음 3) — 회사 전체 값. */
  headcount: {
    line: '재직 {n}명 = 소속 {a} + 대표 · 직속 {b} + 미배정 {c}',
    concurrent: ' · 겸직 {count}건',
    resigned: ' · 퇴사 {count}명',
  },
  // `dept` 는 «소속(기능조직)» 이다 — 구 «부서»·단일 select 는 폐기됐다(§3.8.1).
  /* 목록 뷰의 필터 칩 (PW-400 · §3.1).
     「직종」은 저장 컬럼이 없어 오래 빠져 있었는데 PW-502 에서 생겼다. 다만 이 칩은
     **워크스페이스가 직종을 쓰기로 한 회사에서만** 선다(§2-1-A) — 안 쓰는 회사에
     세우면 늘 0건인 축이 생긴다(E6, 빠져 있던 것과 같은 이유다). */
  filters: {
    dept: '소속(기능조직)',
    // [PW-1879] 필터 펼침 목록 위 검색칸
    search: '이름으로 찾기',
    searchNoResult: '일치하는 항목이 없습니다',
    jobCategory: '직종',
    businessTitle: '직함',
    squad: '스쿼드',
    position: '직책',
    level: '직급',
    family: '직군',
    ladder: '직렬',
    duty: '직무',
    workLocation: '근무지(도시)',
    workCountry: '근무지(국가)',
    workBuilding: '근무 위치(빌딩)',
    employmentType: '고용형태',
    manager: '매니저',
    // PW-693 — 「매니저」 바로 옆이라 이름이 붙어 다닌다. 재는 것은 서로 다르다.
    role: '권한',
    status: '재직상태',
    /** 재직상태 거르기 처음 값 — 재직 · 수습 · 휴직(퇴사 빼고) (pivit-work PW-3628 · admin-spec §3.1 PW-3619 물음 4). */
    statusWorking: '재직 중',
    /** 처음 값 «재직 중» 때문에 가려진 퇴사자 수 — 누르면 재직상태 «전체». `{count}` 치환. */
    hiddenResigned: ' · 퇴사 {count}명 숨김',
    /* 「새 멤버 합류」 알림의 「구성원 보기」가 이 필터를 건 채 연다 (2026-09-23 커트 결정).
       값·범위 규칙은 `addedAtFilter.js`. */
    addedAt: '추가된 날',
    all: '전체',
    reset: '필터 초기화',
    /** 걸린 열 필터 칩의 ✕ 이름 (PW-1545) — `{label}` 은 열 이름. */
    chipRemove: '{label} 필터 풀기',
    /* 열 머리 — 이름은 정렬, 깔때기는 거르기 (PW-3188 · admin-spec §3.1-G-2). */
    sortTip: '누르면 정렬돼요. 오름차순 → 내림차순 → 해제',
    funnel: '{label} 거르기',
    funnelOn: '{label} 거르기: {value} 적용 중',
    /* 이름 머리 깔때기 — 권한 · 추가된 날 두 묶음 (§3.1-G-2 «둘째 회차» 물음 1). */
    nameFunnel: '권한 · 추가된 날 거르기',
    nameFunnelOn: '권한 · 추가된 날 거르기: {value} 적용 중',
    nameFunnelTip: '권한 · 추가된 날로 거르기',
    optionsUnavailable: '선택지를 불러오지 못했어요. 새로 고침해 주세요',
    /* 칸이 빈(«—») 사람만 — 깔때기 목록 맨 아래 줄과 칩 값 (PW-3299 · admin-spec §3.1-G-2 «셋째 회차»).
       `{count}` = 다른 거르기 · 검색은 그대로 둔 채 이 열을 «값 없음»으로 고르면 남을 사람 수. */
    emptyOption: '값 없음 ({count}명)',
    emptyValue: '값 없음',
    /* 깔때기가 없던 6열 — «전체 · 값 없음» 둘만 있는 거르기의 이름(목록 이름표 · 칩은 열 이름을 쓴다). */
    jobRank: '직위',
    workSchedule: '근무 일정',
    ftePercent: 'FTE',
    hrbp: '담당 HRBP',
    nameEn: '영문명',
    hireDate: '입사일',
    /* 내부 추천인(pivit-work PW-3618 · admin-spec §3.1-G-2) — 담당 HRBP 와 같은 «전체 · 값 없음» */
    referrer: '내부 추천인',
    /* 법인 거르기(pivit-work PW-3940 · admin-spec §3.2-F) */
    legalEntity: '법인',
    legalEntityAll: '전체 법인',
    legalEntityConcurrent: '겸직 법인 포함',
  },
  addedAtFilter: {
    start: '시작일',
    end: '종료일',
    apply: '적용',
    clear: '해제',
  },
  // `csvUpload` 라벨이 여기 있었지만 **어디서도 렌더되지 않았다** — 라벨은 CSV
  // 업로드가 있다고 말하는데 화면에는 없는 상태가 오래 남아 있었다(PW-212).
  // CSV 업로드는 초대 모달의 탭(`AdminInviteModal` §2-4)으로 들어갔으므로,
  // 다음 사람이 같은 오해를 하지 않도록 죽은 라벨을 지운다.
  //
  // 같은 이유로 `search`·`managerFilter`·`assignManager`·`cols`·`edit`·
  // `emptyFiltered`·`pagination`·`picker`·`panel` 도 지웠다(PW-284). 전체 구성원
  // 탭이 이 캔버스의 자체 표에서 시트 위임으로 바뀌면서 이 라벨들을 읽는 자리가
  // 전부 사라졌는데, 기본값만 남아 있었다. (그 시트는 PW-576 으로 폐기됐고, 목록
  // 표가 다시 이 캔버스 안에 있다 — 되살릴 때는 「그리는 자리가 먼저」다.)
  //
  // 특히 `panel` 은 만들어진 적 없는 "구성원 상세 패널" 용이었고, 그 안의
  // `managerAuto`('조직장에서 자동 계산')는 **이 제품의 핵심 규칙**을 말하는
  // 문구였다. 코드만 보면 화면에 그 안내가 있는 것처럼 보였다. 그 규칙을 실제로
  // 알리는 자리는 미배정 탭 아래 `unassigned.teamNote` 하나다 — 지우지 말 것.
  // 다시 넣으려면 라벨보다 **그리는 자리가 먼저** 있어야 한다.
  csvUpload: 'CSV 업로드',
  unassignedPill: '미배정',
  concurrentCount: '겸직 {count}',
  // 소속 칩이 3개를 넘으면 나머지를 접는다 — 말풍선에 전체 (screen-admin-org-units §10 L4).
  moreDepts: '+{count}',
  // 그 소속 조직의 조직장 표시 (admin-spec §3.1 「👤 조직장 배지」 · §3.6-B-4)
  leaderOfDept: '이 조직의 조직장',
  // 직군·직렬·직무 연결표에 없는 조합 (admin-spec §3.1 「미등록 조합 배지」)
  unregisteredPair: "'{pair}'은(는) 더 이상 연결되지 않은 조합입니다. 조직 설정에서 확인하세요.",
  // 직군을 바꿔 고른 직렬이 풀렸을 때 (admin-spec §3.1)
  ladderFilterCleared: '직렬 필터가 해제되었습니다',
  // 직함 열 머리 자물쇠의 말풍선 (admin-spec §3.1 ⚙ 정본표 「직함 🔒」)
  // 소속 칸의 주 소속 배지 · 검색/소속 필터 결과 수의 축 표기 (admin-spec §3.1 · PW-630).
  primaryBadge: '주',
  listCountAxis: '주·겸직 소속 {count}명',
  listCountSubtree: '하위 포함',
  // 목록 뷰 (PW-373) — `#104` 이전 라벨을 되살렸다. 자리가 다시 생겼으므로
  // 「그리는 자리가 먼저」 규칙을 지킨 복원이다.
  // 「목록 / 스프레드시트」 보기 전환 라벨(`viewSwitch`)은 PW-576 으로 함께 걷었다.
  listSearch: '이름·이메일·소속 검색',
  listEmptyFiltered: '조건에 맞는 구성원이 없습니다',
  listRowMenu: '행 메뉴',
  listManagerFilter: {
    assigned: '매니저 있음',
    unassigned: '매니저 미배정',
    prefix: '매니저',
    /* 미배정 행의 그 자리 배정 버튼 (PW-400 §추가①). 배정된 행은 읽기 전용이라
       이 문구가 뜨지 않는다 — 바꾸려면 행 `⋯` 의 「매니저 변경」 을 거친다. */
    assign: '+ 매니저 배정',
    /* 대표 행 — 상급자를 가질 수 없다. 「미배정」 으로 그리면 영원히 처리되지 않는
       빨간 칸이 남는다(§1-3-c R4). */
    ceoTop: '조직 최상위: 상급자를 가질 수 없습니다',
  },
  listPagination: { of: '/', prev: '이전', next: '다음' },
  /* 행 선택 · 「일괄 처리」 드롭다운 (PW-608 · 기획 §3.1).
     스프레드시트 뷰가 폐기되며(PW-576) 갈 곳이 없어진 「여러 명을 골라 하는 조작」이
     이 뷰로 왔다. 라벨의 `{count}` 는 **고른 사람 수**다 — 화면에 보이는 행 수가
     아니다(고른 뒤 필터를 바꿔도 선택은 남는다). */
  listBulk: {
    selectRow: '이 사람 선택',
    selectPage: '이 쪽 전체 선택',
    trigger: '일괄 처리 ({count})',
    /* 선택 바 (PW-3188 · §3.1-G-2) — 체크가 있을 때 표 바로 위. */
    selected: '선택 {count}명',
    selectedHidden: ' (지금 안 보이는 {hidden}명 포함)',
    fill: '한 번에 넣기',
    clear: '선택 해제',
    /* 「변경」이 아니라 「추가」다 — 교체를 허용하면 겸직인 사람의 나머지 소속이
       한 번에 사라진다(PW-326). 서버 계약에도 교체 파라미터가 없다. */
    orgAppend: '소속 일괄 추가',
    orgAppendSubtitle: '선택 {count}명',
    // «소속 일괄 이동» (pivit-work PW-2814 · admin-spec §3.1-G-1 ③)
    orgMove: '소속 일괄 이동',
    orgMoveOverMax: '소속 일괄 이동 (50명까지)',
    orgMoveOverMaxHint: '한 번에 50명까지 옮길 수 있어요. 더 많으면 ‘발령 이력 › 대량 발령’이나 조직단위 설정의 개편을 쓰세요',
    /* 나머지 3종 (PW-610 · 기획 §3.1). 드롭다운의 나열 순서도 그 절 그대로다 —
       매니저 일괄 배정 / 소속 일괄 추가 / 상태 일괄 변경 / 일괄 비활성화. */
    managerAssign: '매니저 일괄 배정',
    /* 대표는 상급자를 가질 수 없다(§3.3 · 서버도 `target_is_ceo` 로 거절한다).
       조용히 빼면 「배정했다」 는 말과 실제 인원이 어긋나므로 **몇 명이 빠지는지**
       창에 적는다. */
    managerCeoExcluded: '대표 {count}명은 상급자를 가질 수 없어 제외됩니다',
    managerAllCeo: '고른 사람이 대표뿐이라 배정할 대상이 없습니다',
    statusChange: '상태 일괄 변경',
    /* 「상태 일괄 변경 → 휴직」 창 (pivit-work PW-2520 · admin-spec §3.1 «상태 일괄 변경 → 휴직»).
       `{count}` 는 건너뛰는 사람을 뺀 수, 건너뛰는 줄은 0 인 항목을 뺀 조각을 « · »로 잇는다. */
    leaveTitle: '{count}명을 휴직으로 바꿉니다',
    leaveSkipOnLeave: '이미 휴직 중인 {count}명',
    leaveSkipResigned: '퇴사자 {count}명',
    leaveSkipScheduled: '휴직 예정 {count}명',
    leaveSkipSuffix: '{list}은(는) 건너뜁니다',
    leaveApply: '휴직으로 바꾸기',
    // 「상태 일괄 변경 → 재직 · 수습」 사유 창 (pivit-work PW-1333)
    statusReasonTitle: '{count}명의 재직상태를 {status}(으)로 바꿉니다',
    statusReasonNote: '그중 재직 ↔ 수습 {count}명은 개인정보 변경 이력에 남아요',
    statusReasonLabel: '변경 사유',
    statusReasonApply: '바꾸기',
    statusPending: '바꾸는 중…',
    statusRetry: '다시 시도',
    statusRetryError: '바꾸지 못했어요. 고른 값은 그대로 있어요',
    leaveEndBeforeStart: '휴직 종료일은 시작일보다 앞설 수 없습니다',
    leaveFutureHint: '{date}에 휴직으로 바뀌어요. 그때까지 발령 이력에 예정으로 보이고, 발효 전에는 취소할 수 있어요',
    /* 「여러 칸 한 번에 고치기」 (PW-901). 스프레드시트 뷰가 폐기되며(PW-576) 함께
       사라졌던 «여러 사람의 여러 항목을 한 번에» 가 이 항목으로 돌아왔다 — 2026-09-02
       회의가 없애기로 한 것은 겹치는 «보여 주는 방식» 이었지 이 기능이 아니었다
       (커트 결정 2026-09-22). 창은 이 캔버스가 아니라 **부르는 쪽이 그린다** — 고칠 수
       있는 항목과 값 검사는 화면(제품)의 규칙이라 디자인 부품이 들고 있을 것이 아니다. */
    fieldsEdit: '여러 칸 한 번에 고치기',
    /* 고른 사람이 `bulkEditFieldsMax` 를 넘으면 항목을 막고 이 라벨·안내를 단다 (PW-1330 · 기획
       admin-spec §3.1-C 「인원」). `{max}` 는 그 상한이다. */
    fieldsEditOverMax: '여러 칸 한 번에 고치기 ({max}명까지)',
    fieldsEditOverMaxHint: '한 번에 {max}명까지 고칠 수 있어요. 더 많으면 ‘구성원 정보 일괄 수정’(CSV)을 쓰세요',
    /* 「초대 보내기」 (PW-1331 · PW-1352) — 고른 사람을 그대로 넘긴다. 가입한 사람·퇴사자를 건너뛰는 판정과
       확인 창은 부르는 쪽이 한다. 모두 가입했어도 항목은 켜 둔다(admin-spec §3.1-D 엣지 ① — 누르면 토스트). */
    inviteSend: '초대 보내기',
    copyRows: '선택한 줄 복사',
    /* 「등록 취소」 (PW-1351 · admin-spec §3.1-D) — 고른 사람을 그대로 넘긴다. 가입한 사람을 건너뛰는
       판정과 확인 창은 부르는 쪽이 한다. 파괴적이라 맨 아래 · 구분선 아래 · 빨간 글씨. */
    cancelRegistration: '등록 취소',
    /* 부분 실패 배너 (§3.1 「부분 실패 원칙」 · TC-ADM-146). `{count}` 는 실패한 사람 수. */
    failedTitle: '{count}건 저장 실패',
    failedOnly: '실패 행만 보기',
    failedShowAll: '전체 보기',
    failedDismiss: '닫기',
    /* 좌석은 **지금 「재직」 인 사람 수**로 센다 — 휴직·수습·퇴사는 자리를 차지하지
       않는다(서버 `isBillableSeat` 와 같은 기준 · §3.2.1 · §3.7).
       🔴 금액은 적지 않는다 — 청구액은 서버 재계산값만 쓴다(§3.7-B ④). */
    seatDrop: '좌석 {count}개가 줄어듭니다',
    deactivate: '일괄 비활성화',
    deactivateBody: '{count}명을 퇴사 처리합니다. 목록에서 사라지지는 않습니다.',
    apply: '적용',
    cancel: '취소',
    /* 창 오른쪽 위 닫기 X 의 이름 — [취소]와 같은 이름이면 화면 읽기 프로그램이 둘을 못 가른다(pivit-work PW-2744) */
    close: '닫기',
  },
  /* 목록 뷰 표의 열 이름과 ⚙ 컬럼 표시 설정 (PW-400).
     🔴 `dept` 는 「부서」 가 아니라 「소속(기능조직)」 이다 — 스쿼드 열과 나란히 두면
        두 축이 같은 것처럼 읽힌다(SQ1). 시트 뷰의 같은 열도 같은 이름을 쓴다. */
  listCols: {
    trigger: '컬럼',
    title: '표시할 열',
    /* 모든 필드 보기 · 묶음 · 열 찾기 · 바로 가기 (pivit-work PW-4306 · admin-spec §3.1-I) */
    showAll: '모든 필드 보기',
    showOriginal: '원래 열로 보기',
    search: '열 이름 찾기',
    searchNone: '그 이름의 열이 없어요',
    count: '{on} / {total}열',
    reset: '기본으로',
    allOn: '모두 켜기',
    allOff: '모두 끄기',
    lockedTip: '늘 보이는 열이에요',
    payNote: '연봉 열람 권한이 있는 어드민에게만 보이는 묶음이에요. 켜면 명부를 내보낼 때 사유와 파일 비밀번호를 물어요',
    jump: '바로 가기',
    jumpAria: '열 묶음으로 이동',
    groups: { basic: '기본 정보', hr: '인사 정보', work: '조직 · 근무', pay: '보상', record: 'HR 기록' },
    extraFailed: '일부 필드를 불러오지 못했어요',
    extraRetry: '다시 시도',
    extraLoading: '불러오는 중',
    separatedTip: '퇴직 처리가 완료되어 따로 보관 중입니다',
    maskedTips: {
      nationalId: '주민번호는 가려서 보여요. 실제 값은 구성원 상세의 [열람]에서 봐요',
      bankAccount: '뒤 4자리만 보여요. 실제 값은 구성원 상세의 [열람]에서 봐요',
    },
    /* 거르기가 있는 열 항목 끝 작은 깔때기 (PW-3188 · §3.1-G-2 «숨긴 열의 거르기»). */
    filterTip: '켜면 열 머리에서 거를 수 있어요',
    cols: {
      name: '이름',
      displayName: '표시 이름',
      email: '이메일',
      phone: '전화번호',
      employeeCode: '사번',
      dept: '소속(기능조직)',
      squads: '스쿼드',
      jobPosition: '직책',
      jobLevel: '직급',
      /* 직위 ≠ 직급. 직급은 내부 등급(Senior), 직위는 국내식 호칭(과장)이다(PW-400). */
      jobRank: '직위',
      /* 직종 ≠ 직군. 직종은 근로 형태 대분류(사무직), 직군은 직렬 묶음(개발)이다. */
      jobCategory: '직종',
      /* 직함 ≠ 직급·직위. 명함에 찍히는 대외 명칭이다(전무). */
      businessTitle: '직함',
      jobFamily: '직군',
      /* ⚠ `jobTitle` 은 직무가 아니라 **직렬**이다(2026-08-10 M5-b). */
      jobTitle: '직렬',
      jobDuty: '직무',
      employmentType: '고용형태',
      /* FTE — 풀타임 환산 비율 %. 고용형태와 다른 축이다(PW-481). */
      ftePercent: 'FTE',
      employmentStatus: '재직상태',
      /* 근무 위치 3층 — 국가 > 도시 > 빌딩(§1-3-g 45·46·47 · PW-503). 도시 이름에
         층위를 안 밝히면 세 열이 전부 「근무지」 로 보인다. */
      workLocation: '근무지(도시)',
      workCountry: '근무지(국가)',
      workBuilding: '근무 위치(빌딩)',
      manager: '매니저',
      hireDate: '입사일',
      terminationDate: '퇴사일',
      education: '학력',
      salary: '연봉',
      /* admin-spec §3.1 ⚙ 선택 컬럼 13종 정본표(PW-401) 중 목록에 없던 다섯. */
      workSchedule: '근무 일정',
      /* 출근 시간(최근) — 출퇴근 상품이 켜진 회사만 ⚙ 후보 (pivit-work PW-3747 · admin-spec §3.1-A) */
      clockInLast: '출근 시간(최근)',
      squadLead: '스쿼드 리드',
      hrbp: '담당 HRBP',
      nameEn: '영문명',
      /* 내부 추천인 — ⚙ 기본 숨김 · 영문명 뒤 (pivit-work PW-3618 · admin-spec §3.1) */
      referrer: '내부 추천인',
      legalEntity: '주 법인',
      finalGrade: '확정등급',
    },
  },
  /* 구성원 상세 페이지 (pivit-work PW-2797) — 앱이 ko.json 으로 덮는다 */
  detail: {
    prev: '이전',
    next: '다음',
    edit: '수정',
    back: '목록으로',
    employSection: '고용 정보',
    loadFailed: '구성원 정보를 불러오지 못했어요',
    retry: '다시 시도',
    saveFailed: '저장하지 못했어요. 다시 시도해 주세요.',
    ceoOn: '대표로 지정됨',
    concurrentMore: '외 {count}',
    salaryHistory: '이력',
    photoBio: '프로필 사진 · 자기소개',
    bioEmpty: '자기소개 미입력',
    tabs: { person: '인사 정보', org: '조직 정보', work: '근무·고용', comp: '보상', records: 'HR 기록', history: '변경 이력' },
  },
  panel: {
    /* 직군 → 직렬 → 직무 3단 연동 안내·빈 목록 사유 (§3.5-A · PW-748) */
    ...JOB_AXIS_DEFAULT_LABELS,
    basicInfo: '기본 정보',
    name: '이름',
    email: '업무 이메일',
    /* 로그인 키라 저장 전에 확인 창이 뜬다(§3.2-A). 종전에는 이 칸이 읽기 전용이었고
       고치는 자리가 스프레드시트뿐이었는데, 그 화면이 폐기돼(PW-576) 여기가 유일한
       입력 경로가 됐다. 확인 창은 호출부의 저장 경로가 그대로 띄운다. */
    emailNote: '로그인·슬랙·캘린더가 이 주소로 사람을 찾습니다. 바꾸면 저장 전에 확인 창이 뜹니다',
    level: '직급',
    position: '직책',
    joined: '입사일',
    serviceStart: '기산일',
    none: '미지정',
    /* PW-576 — 폐기된 스프레드시트에서만 고칠 수 있던 칸들이 여기로 왔다.
       라벨은 그 화면의 열 이름을 그대로 쓴다(같은 값을 다른 이름으로 부르지 않는다). */
    nickname: '닉네임',
    displayName: '표시 이름',
    phone: '전화번호',
    employeeCode: '사번',
    jobRank: '직위',
    jobCategory: '직종',
    jobFamily: '직군',
    jobLadder: '직렬',
    jobDuty: '직무',
    businessTitle: '직함',
    employmentType: '고용형태',
    /* PW-1345 */
    middleName: '중간 이름',
    nameEn: '영문명',
    workDesk: '근무 위치(책상)',
    officePhone: '사무실 전화',
    hrbp: '담당 HRBP',
    /* 내부 추천인 (pivit-work PW-3618 · admin-spec §3.2.2 «내부 추천인» · 상세 정책 E26~E28) */
    referrer: '내부 추천인',
    legalEntity: '주 법인',
    legalEntityConcurrent: '겸직 법인',
    legalEntityFollows: '소속 조직 따라',
    legalEntityPinned: '따로 정함',
    legalEntityFollow: '소속 조직 따라 ({name})',
    referrerHint: '이 사람을 회사에 추천한 동료입니다. 보고 라인 · 조직도와 무관합니다',
    referrerResigned: ' · 퇴사',
    referrerUnknown: '알 수 없는 구성원',
    referrerLoadError: '구성원 목록을 불러오지 못했어요',
    referrerRetry: '다시 시도',
    referrerNone: '없음',
    classifySection: '인사 분류',
    workSection: '근무',
    workCountry: '근무지(국가)',
    workLocation: '근무지(도시)',
    workBuilding: '근무 위치(빌딩)',
    ftePercent: 'FTE (%)',
    /* 층 · 자리 유형 · 자리 미리 보기 · 책상 배치에 앉은 사람의 읽기 전용 상자 (pivit-work PW-2600 · admin-spec §3.2.5) */
    workFloor: '층',
    workFloorPlaceholder: '예: 3층 · 3F · B1',
    nicknamePlaceholder: '예: 데이빗',
    nicknameNote: '사내에서 부르는 호칭입니다. 괄호나 본명은 붙이지 않습니다.',
    seatType: '자리 유형',
    seatDeskRefused: '자유석 · 원격은 책상 칸을 받지 않습니다',
    seatRoomHint: '개인실이면 방 이름을 적습니다. 예: 대표실 · 301호',
    seatPreview: '동료에게 보이는 자리 · {line} (조직도 퍼블릭 카드)',
    seatLocked: '책상 배치에서 정한 자리입니다. 동료에게 보이는 자리 · {line}',
    seatGoLayout: '배치도에서 보기',
    /* «지급된 자산» 묶음 (pivit-work PW-2600 · admin-spec §3.2.13 · spec-company-assets §10) */
    assets: {
      section: '지급된 자산',
      loading: '지급된 자산을 불러오는 중…',
      loadError: '지급된 자산을 불러오지 못했습니다',
      retry: '다시 시도',
      empty: '지급된 자산이 없습니다',
      issue: '자산 지급',
      issuedOn: '지급 {date}',
      resignedNote: '퇴사한 구성원이 가진 자산은 회사 자산 목록에 ‘퇴사자 보유’로 보입니다. 회수는 회사 자산에서 합니다.',
    },
    /* 상세 «HR 기록» 탭 «성과» 묶음 (pivit-work PW-2818 · admin-spec §3.2-D «PW-2818») */
    performance: {
      section: '성과',
      sourceTag: '평가·OKR 참조',
      evalHistory: '평가 이력',
      selfPending: '본인 결과가 발송된 뒤 볼 수 있습니다.',
      rowMeta: '평가자 {evaluator} · 확정 {date}',
      released: '공개 {date}',
      unreleased: '공개 전',
      empty: '확정된 평가 결과가 없어요',
      openDashboard: '성과평가 대시보드 열기',
      promotion: '승진 이력',
      promotionCount: '{count}회',
      okrLabel: '개인 OKR ({period})',
      okrValue: '달성률 {progress}% · 목표 {count}개',
      okrEmpty: '이번 분기 개인 OKR 이 없어요',
      note: '등급은 평가 사이클, 달성률은 OKR, 승진 이력은 발령 이력에서 옵니다. 여기서는 고치지 않습니다.',
      loadError: '평가 · OKR 정보를 불러오지 못했어요',
      retry: '다시 시도',
      loading: '불러오는 중',
    },
    /* 상세 «근무·고용» 탭 «근태·휴가» 묶음 (pivit-work PW-2817 · admin-spec §3.2.10 «PW-2817») */
    leave: {
      section: '근태·휴가',
      readOnlyTag: '조회 전용',
      used: '휴가 사용일수',
      remaining: '남은 연차',
      available: '사용 가능 휴가',
      history: '휴가 이력 ({count})',
      note: '휴가 사용 · 남은 연차 · 사용 가능은 연차 기준입니다. 다른 휴가는 휴가 이력에서 봅니다. 신청·승인은 휴가 모듈에서 처리합니다.',
      loadError: '휴가 잔여를 불러오지 못했어요',
      retry: '다시 시도',
      loading: '불러오는 중',
      modalTitle: '휴가 이력 (조회 전용)',
      empty: '휴가 사용 이력이 없습니다.',
      modalNote: '신청·승인은 휴가 모듈에서 처리합니다',
      openOverview: '휴가 현황 열기',
      close: '닫기',
      colType: '휴가 유형',
      colPeriod: '기간',
      colAmount: '일수',
      colStatus: '승인 상태',
      colApprover: '승인자',
      /* 근태 두 줄 · [근태 기록 ›] (pivit-work PW-3747 · admin-spec §3.2.10 «PW-3747» · TC-ADM-835) */
      attendanceTotal: '총 근무 시간 (이번 달)',
      attendanceOvertime: '초과 근무 시간 (이번 달)',
      attendanceOpen: '근태 기록',
      attendanceLocked: '열람 권한 없음',
      attendanceLoadError: '근태 기록을 불러오지 못했습니다',
    },
    roleSection: '권한',
    role: '권한',
    roles: { admin: '어드민', member: '멤버' },
    paySection: '보상',
    salary: '연봉',
    salaryHistory: '연봉 이력',
    // 전문 분야·스킬 — 읽기 전용(admin-spec §3.2.7). 본인이 내 설정에서만 넣는다.
    skillsSection: '전문 분야·스킬',
    expertise: '업무 전문 분야',
    skillSet: '스킬셋',
    currentWorks: '수행 중인 주요 업무',
    tagsEmpty: '미입력',
    tagUnapproved: '미승인',
    recordSection: '기록',
    education: '학력',
    // 학력 한 줄은 학력 목록에서 만든다 — 칸 아래 안내 세 갈래(admin-spec §3.2.4 «구성원 창 «학력» 칸» · pivit-work PW-2714)
    educationNoteDesignated: '학력 목록의 ‘최종 학력’ 줄을 보여요. 아래 학력 [관리 →]에서 고쳐요',
    educationNoteLatest: '최종 학력으로 지정한 줄이 없어 졸업이 가장 늦은 줄을 보여요',
    educationNoteEmpty: '학력 목록이 비어 있어요. 아래 학력 [관리 →]에서 더해요',
    hrProfile: 'HR 기록',
    hrProfileHint: '학력·경력·자격증·부양가족·서류·신원 정보',
    orgAssign: '소속',
    orgNone: '미배정',
    orgChange: '변경',
    /* 조직 위치 — 대표(CEO) 지정 스위치 (admin-spec §3.2 · §3.6-A-2 ⓑ · W60) */
    orgPosition: '조직 위치',
    ceoToggle: '대표(CEO) 지정',
    ceoToggleHint: '켜거나 끄면 확인 창이 뜹니다',
    managerSection: '매니저',
    managerWhere: '매니저 배정은 ‘미배정 관리’ 탭에서 합니다',
    /* 로그인 잠김 줄 (admin-spec §3.2.12 «로그인 잠금» 행 · pivit-work PW-2286) */
    loginSecuritySection: '로그인 보안',
    loginLockRow: '로그인 잠금',
    statusSection: '재직 상태',
    /* 재직 상태별 날짜 칸 (§3.2.1). 상태를 고르면 그 칸이 라디오 바로 아래에 뜬다. */
    probationEnd: '수습 종료일',
    leaveStart: '휴직 시작일',
    leaveEnd: '휴직 종료일',
    resignedAt: '퇴사일',
    resignedAtHint: '재직 중이면 비워 두거나 퇴사 예정일·계약 종료일을 넣습니다. 넣어도 바로 퇴사로 바뀌지 않고, 퇴사일이 지나면 바뀝니다.',
    resignedAtRequired: '퇴사 상태에서는 퇴사일을 넣어야 저장할 수 있습니다.',
    leaveStartRequired: '휴직 상태에서는 휴직 시작일을 넣어야 저장할 수 있습니다.',
    leaveStartNeeded: '휴직 시작일을 넣어 주세요',
    leaveEndBeforeStart: '휴직 종료일은 시작일보다 앞설 수 없습니다',
    leaveFutureHint: '{date}에 휴직으로 바뀌어요. 그때까지 발령 이력에 예정으로 보이고, 발효 전에는 취소할 수 있어요',
    /* 휴직 사유 (pivit-work PW-2520 · admin-spec §3.2.1 «휴직 사유» 6종) — 휴가 메뉴가 켜진 회사는 필수다. */
    leaveReason: '휴직 사유',
    leaveReasonNone: '미지정',
    leaveReasonRequired: '휴직 사유를 골라야 저장할 수 있습니다. 연차 출근율 계산이 이 값을 씁니다',
    leaveReasonOptional: '선택 입력입니다. 휴가 애드온을 켜면 연차 출근율 계산이 이 값을 씁니다',
    leaveReasonCounts: '연차 출근율 계산에서 이 휴직 기간을 출근한 것으로 봅니다',
    leaveReasonExcludes: '연차 출근율 계산에서 이 휴직 기간을 소정근로일에서 뺍니다',
    leaveReasons: {
      childcare: '육아휴직',
      family_care: '가족돌봄휴직',
      work_injury: '업무상 부상·질병',
      maternity: '출산전후휴가',
      personal: '개인 사유',
      other: '기타',
    },
    resignedAtBeforeLastDay: '퇴사일은 마지막 출근일보다 빠를 수 없습니다. 날짜를 고쳐야 저장할 수 있습니다.',
    resignedAtDueHint: '퇴사일이 되면 회사 기본값으로 퇴사 처리가 자동 실행됩니다.',
    /* 퇴사 예약이 걸린 사람(PW-1081) — 날짜를 비우면 예약이 뜬다. 취소는 목록 메뉴에서만. */
    resignedAtScheduledHint: '퇴사 예약 중입니다. 날짜를 바꾸면 예약 실행일도 바뀝니다. 비우려면 목록 행 메뉴에서 예약을 취소하세요',
    resignedAtScheduled: '퇴사 예약 중입니다. 날짜를 바꾸면 예약 실행일도 바뀝니다. 비우려면 목록 행 메뉴에서 예약을 취소하세요',
    /* 재직 상태 라디오의 「퇴사」 가 꺼진 까닭 — 퇴사는 퇴사 처리 화면에서만 한다. */
    terminatedViaOffboarding: '퇴사는 목록의 ⋯ › 비활성화에서 처리합니다',
    statusDateLoading: '불러오는 중…',
    statusDateLoadError: '날짜를 불러오지 못했습니다. 패널을 닫았다 다시 열어 주세요.',
    statusDateSaveError: '날짜를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
    close: '닫기',
    cancel: '취소',
    save: '저장',
    saving: '저장 중…',
    /* 발령 칸이 바뀌면 [저장] 자리가 셋이 된다 (pivit-work PW-2349 · org-snapshot-spec §6-2 · 발령 이력 정책 §2) */
    draft: '임시저장',
    correct: '수정',
    appoint: '발령',
    /* 「발령으로 남습니다」 묶음 (PW-2034 · admin-spec §3.2-B · admin-app.jsx 시안 문구) */
    appointment: {
      title: '발령으로 남습니다',
      orgField: '소속',
      orgLeader: '조직장',
      leaderAssign: '조직장 지정',
      leaderRelease: '조직장 해제',
      unassigned: '미배정',
      effectiveDate: '적용일',
      type: '발령 유형',
      typePlaceholder: '유형을 골라 주세요',
      typeUnknownLevel: '직급이 목록 밖 값이라 승진·강등을 가를 수 없어 미리 고르지 않았어요. 유형을 골라야 저장할 수 있어요',
      /* 직급이 빈 사람에게 처음 직급을 넣음(다른 발령 칸 그대로) — 직급 칸 아래 · [발령] 꺼짐 · [수정]으로 저장(PW-3299 · 발령 정책서 E52). */
      firstLevelFill: '빈 직급에 처음 넣은 값은 발령으로 남지 않아요. 수정으로 남겨 주세요',
      reason: '사유 (선택)',
      reasonPlaceholder: '발령 사유',
      scheduled: (date) => `적용일(${date})에 반영돼요. 그때까지 발령 이력에 예정으로 보이고, 발효 전에는 취소할 수 있어요`,
      /* 조직도 미리 보기 (pivit-work PW-2349 · §6-5) — 사유 칸 아래 보조 버튼 */
      preview: '조직도 미리 보기',
      /* 임시저장한 발령안을 불러왔는데 그 칸의 지금 값이 그 뒤 바뀌었다 (§6-4 «낡음») */
      staleAfterDraft: (value) => `임시저장한 뒤 바뀌었어요. 지금 ${value}`,
    },
    /* 소속 팝업 아래 상시 안내 (PW-2034 · admin-spec §3.1) */
    orgPickerFooter: '부서를 만들거나 옮기는 개편은 조직단위 설정에서 합니다',
    /* 개인정보 변경 이력 탭 (PW-460 §2-D) */
    tabInfo: '정보',
    tabHistory: '변경 이력',
    historyLoadError: '이력을 불러오지 못했습니다.',
    historyRetry: '다시 시도',
    historyEmpty: '아직 변경 이력이 없습니다.',
    historyEmptyHint: '휴대폰·주소·계좌 등 개인정보가 바뀌면 여기에 쌓입니다.',
    historyBySelf: '본인',
    historyAdded: '추가',
    historyRemoved: '삭제',
    historyPurged: '파기됨',
    historyPurgePending: '파기 예정: {date}',
    historySeparated: '따로 보관 중',
    historyWithheld: '변경됨',
    historyNone: '',
    /* 필드 거르기·더 보기 (정책서 §2-3·§2-4). `{field}` 는 고른 항목 이름. */
    historyFieldLabel: '항목',
    historyAllFields: '전체',
    historyEmptyFiltered: '{field} 변경 이력이 없습니다.',
    historyClearFilter: '필터 해제',
    historyMore: '더 보기',
    historyMoreLoading: '불러오는 중…',
    historyMoreRetry: '다시 시도',
    /* 바꾼 사람이 퇴사·삭제됨(E7) · 값을 지움(E3) · 다건 행 삭제(E18) */
    historyResigned: '(퇴사)',
    historyDeleted: '삭제됨',
    historyDeletedValue: '(삭제됨)',
    /* 조직 위치 — 이 사람이 조직장인 조직(읽기 전용, admin-spec §3.6-B-2) */
    leaderOf: '조직장',
    leaderGoOrgUnits: '조직단위 설정에서 변경',
    squadSection: '스쿼드',
    squadGoView: '조직도 스쿼드 뷰',
  },
  /* 개인정보를 바꾸는 저장에서 사유를 받는 모달 (PW-460 §2-D-4) */
  changeReason: {
    title: '개인정보를 변경합니다',
    lead: '남이 바꾼 기록이라 사유를 남깁니다. 이력에 그대로 보입니다.',
    /* 본인이 고친 기록 — 사유는 선택(prompt.optional · 시안 admin-app.jsx ChangeReasonModal 문구) */
    leadOptional: '본인이 바꾸는 기록이라 사유는 선택입니다.',
    label: '변경 사유',
    /* `{name}` 대상 이름 · `{count}` 바뀌는 항목 수 (정책서 §2-5) */
    summary: '{name} · 변경 항목 {count}개',
    /* pivit-work PW-3434 — 이름은 칸 이름(18 굵게), 개수는 곁말(14 보조)로 나눠 그린다. 없으면 위 `summary` 한 줄 */
    summaryCount: '변경 항목 {count}개',
    /* 값을 이력에 안 남기는 칸(계좌번호)은 이 창에서도 값을 보이지 않는다. */
    masked: '****',
    placeholder: '본인 요청 · 서류 대조 후 정정 등',
    cancel: '취소',
    /* 창 오른쪽 위 닫기 X 의 이름 — [취소]와 같은 이름이면 화면 읽기 프로그램이 둘을 못 가른다(pivit-work PW-2744) */
    close: '닫기',
    submit: '변경 저장',
  },
  loading: '불러오는 중…',
  menu: {
    edit: '수정', changeManager: '조직 배정', deactivate: '비활성화',
    /* 퇴사 예약(PW-1081 · 퇴사 처리 정책 §5-B). 예약된 행에서는 «비활성화» 대신 이 항목만 뜬다. */
    cancelOffboarding: '퇴사 예약 취소',
    /* 미가입 구성원(PW-1351 · admin-spec §3.1-D). 그 행에서는 «비활성화» 대신 이 항목만 뜬다. */
    cancelRegistration: '등록 취소',
    /* 미가입 구성원(PW-1352 · admin-spec §3.1-D 「미가입 구성원」). 행 메뉴로 그 한 명에게 초대를 보내고,
       이름 옆에 회색 배지를 단다. 배지 말풍선(`member.inviteSentNote`)은 부르는 쪽이 만든다. */
    inviteSend: '초대 보내기',
    unjoinedBadge: '미가입',
    ceoTransferBadge: '대표 지정 이관 필요',
    /* 퇴사자 행(PW-1355 · admin-spec §3.1 `⋯` 행 · 초대 §9 E8). 초대 창을 재입사 모드로 연다.
       정정 기간(퇴사일 + 14일) 안에도 뜨고, 그때는 «퇴사 취소»를 먼저 떠올리게 풍선을 단다. */
    rehire: '재입사 초대',
    rehireRevertHint: '퇴사를 없던 일로 하려면 구성원 상세 ‘근무·고용’ 탭에서 ‘퇴사 취소’를 쓰세요. 재입사는 새 재직 구간을 엽니다.',
    /* 재입사자 보조 배지(PW-1355 · offboarding §5-G 「화면 표시」). 풍선은 부르는 쪽이 만든다(`member.rehireNote`). */
    rehireBadge: '재입사',
    cancelOffboardingTip: '퇴사일 {date}(으)로 예약되어 있습니다',
    /* 대표는 퇴사 처리에 들어가지 못한다 — 대표 지정부터 푼다(E2). */
    deactivateCeoBlocked: '대표 지정을 먼저 해제하세요',
    /* 권한 변경 — 누르면 편집 패널이 열린다(권한 칸). 본인 · 마지막 어드민 행에서는 흐리게 두고
       `member.adminGuard.role` 툴팁을 단다(admin-spec §3.2-C · pivit-work PW-2492). */
    changeRole: '권한 변경',
    /* 퇴사자 행의 「대표로 지정」은 흐리게 두고 이 툴팁을 단다(ceo-assign 정책서 §7 E2). */
    ceoResignedBlocked: '퇴사자는 대표로 지정할 수 없습니다',
    /* 대표(CEO) 지정·해제 (§3.6-A · PW-576 로 시트에서 옮겨 왔다) */
    assignCeo: '대표로 지정', releaseCeo: '대표 지정 해제', ceoBadge: '대표',
  },
  /* 기록 창 3종(HR 기록 · 연봉 이력 · 대표 확인)의 문구.
     폐기된 스프레드시트가 `sheetLabels` 로 받던 것과 **같은 묶음**이라 소비자는
     그때 넘기던 객체를 그대로 넘기면 된다(PW-576). 창 안쪽에 한국어 기본값이
     들어 있어 안 넘겨도 렌더는 된다. */
  records: {},
  // 재직상태 4종(§3.2.1) + 폴백. `pending` 이 「수습」 이던 것은 enum 에 `probation` 이
  // 없어 자리를 메우던 것이고, PW-422 에서 실제 값이 생겨 제자리를 찾았다.
  status: {
    active: '재직', probation: '수습', on_leave: '휴직', terminated: '퇴사',
    pending: '대기', other: '기타',
  },
  role: { admin: '어드민', manager: '매니저', member: '멤버' },
  /* 거르기 줄의 「권한」 값 5종 (PW-693). 권한 배지(`role`)와 **다른 묶음**이다 —
     배지는 저장된 권한만 말하고, 여기에는 판정인 「대표」·「조직장」이 함께 선다.
     값 이름도 갈린다(배지 `멤버` ↔ 거르기 `직원`) — 커트가 2026-09-22 에 거르기 값만
     「직원」으로 정했다. */
  roleFilter: {
    admin: '어드민', ceo: '대표', leader: '조직장', member: '직원',
  },
  unassigned: {
    bannerTitle: '조직장이 없는 조직이나 소속이 없는 구성원이 있습니다',
    bannerBody: '1on1·OKR·평가 기능이 정상 작동하려면 조직장 지정과 소속 배정이 필요합니다.',
    noOrgTitle: '조직(부서) 미배정 구성원',
    noOrgEmpty: '모든 구성원에게 조직이 배정되었습니다',
    // PW-873 — 매니저가 빈 사람 대신 그 원인(조직장이 빈 조직 · 대표 미지정)을 경고한다.
    // `{count}` 는 캔버스가 치환한다.
    // PW-3628 — 섹션 이름을 «매니저가 없는 구성원»으로(조직단위 설정 머리 «조직장이 없는 조직»과 다른 것을 센다).
    leaderGapTitle: '매니저가 없는 구성원',
    /** 섹션 머리 아래 회색 한 줄 — 조직단위 설정 머리와 같은 정의 · 같은 숫자(PW-3628). */
    leaderlessLine: '조직장 미지정 조직 {count}곳',
    leaderlessEmpty: ' · 빈 조직 {count}곳',
    leaderlessGo: '조직단위 설정',
    leaderGapPill: '{count}건',
    leaderGapEmpty: '조직장이 비어 매니저가 없는 구성원이 없습니다',
    leaderGapMeta: '조직장이 비어 매니저가 없는 구성원 {count}명',
    leaderGapAction: '조직장 지정',
    ceoGapTitle: '대표가 지정되지 않았습니다',
    ceoGapMeta: '대표에게 보고해야 할 최상위 조직장 {count}명의 매니저가 비어 있습니다',
    ceoGapAction: '전체 구성원에서 대표 지정',
    namesMore: '외 {count}명',
    assignOrg: '조직 배정',
    goTeamMgmt: '팀 관리',
    // PW-292 — 매니저(개인 상급자)는 여기서 직접 배정한다. 종전 문구는
    // '매니저는 조직장에서 자동 계산됩니다' 였는데, 그 규칙 때문에 조직장이 아닌
    // 매니저는 담당이 영구히 0명이었다. 두 축은 별개다.
    assignManager: '매니저 배정',
    managerSearch: '이름·조직으로 검색',
    managerNoCandidate: '배정할 수 있는 매니저가 없습니다',
    teamNote: '※ 매니저는 소속 조직의 조직장입니다. 조직장은 조직단위 설정 화면에서 지정합니다.',
    // PW-300 — 기획 §3.3 의 일괄 배정·원클릭 조직장 배정.
    // `{name}`·`{count}` 는 캔버스가 치환한다(i18next 의 `{{}}` 와 겹치지 않게 중괄호 1개).
    bulkStart: '일괄 배정',
    bulkCancel: '취소',
    bulkAssign: '선택 {count}명에게 매니저 배정',
    bulkSelectAll: '전체 선택',
    bulkClearAll: '전체 해제',
    assignToLeader: '{name}(조직장)로',
  },
  invites: {
    summaryPending: '대기중', summaryPendingSub: '수락 대기',
    summaryAccepted: '수락됨', summaryAcceptedSub: '온보딩 진행',
    summaryExpired: '만료됨', summaryExpiredSub: '재발송 필요',
    filterAll: '전체', newInvite: '새 초대 발송',
    composerEmail: '초대할 이메일', composerName: '이름', composerRole: '권한', composerSend: '발송', composerCancel: '취소',
    composerJobTitle: '직무', composerJobLevel: '직급',
    composerTeam: '소속 팀', composerTeamNone: '선택 안 함 (가입 후 배정)',
    colEmail: '이메일', colInviter: '발송자', colSentAt: '발송일시', colStatus: '상태', colActions: '액션',
    copyLink: '링크 복사', copied: '복사됨', resend: '재발송', cancel: '취소',
    // [PW-1312] 입사일 자동 초대로 예약된 초대 — 배지 뒤에 예정 시각(MM-DD HH:mm)이 붙는다
    scheduled: '발송 예정', scheduleFailed: '발송 실패', sendNow: '지금 보내기', cancelSchedule: '예약 취소',
    // [PW-2348] 조직장을 예약한 대기 초대 — 소속마다 칩, 보낼 때 본 조직장이 있으면 옆에 «교체 예정»
    leaderReserved: '{team} 조직장 예약', leaderReplacing: '교체 예정 · ‘{name}’님',
    statusPending: '대기중', statusAccepted: '수락됨', statusExpired: '만료됨',
    empty: '해당 상태의 초대가 없습니다.',
    emptyAll: '아직 보낸 초대가 없습니다',
    linkType: '링크',
  },
  // 소속 트리 팝업(OrgTreePicker) — 미배정 탭·소속 셀이 같은 라벨을 쓴다(PW-112).
  orgPicker: {
    title: '소속 선택', hint: '상위 조직도 선택할 수 있습니다.',
    search: '조직 검색', empty: '검색 결과가 없어요', unassigned: '미배정',
    none: '선택 없음: 저장하면 미배정이 됩니다',
    apply: '적용', cancel: '취소', expand: '펼치기', collapse: '접기',
  },
  /* 스쿼드 셀·선택 팝업(PW-438) — 목록 뷰가 시트 뷰와 **같은 부품**을 쓰므로 문구도
     같다. 여기 기본값을 두는 것은 라벨을 안 넘겼을 때 화면이 비지 않게 하기 위함이고,
     소비자는 폐기된 시트에 넘기던 `sheetLabels.squad` 를 그대로 넘기면 된다.
     🔴 계획 투입%(SQ6) 문구는 여기 없다 — 넣어 두면 언젠가 화면에 %가 다시 붙는다. */
  squadPicker: {
    cellHint: '클릭해서 스쿼드를 선택합니다',
    planned: '준비중',
    lead: '스쿼드 리드',
    closedCount: '종료 {count}',
  },
};

function merge(base, provided) {
  if (!provided) return base;
  const out = { ...base };
  for (const k of Object.keys(provided)) {
    if (provided[k] && typeof provided[k] === 'object' && !Array.isArray(provided[k])) {
      out[k] = merge(base[k] || {}, provided[k]);
    } else if (provided[k] !== undefined) {
      out[k] = provided[k];
    }
  }
  return out;
}

const PAGE_SIZE = 20;
/*
  상세 페이지 묶음(성과 · 지급 자산 · 근태·휴가 · 따로 보관한 기록)의 «넘겨줄 값» (pivit-work PW-2924 6회차).
  페이지 [취소]·저장은 패널을 새로 붙여 묶음마다 «불러오는 중»부터 그렸다. [취소]·저장 직전에 지금 보이는(또는 저장 뒤 새로 받은)
  값을 한 번만 넘겨주고, 새로 붙은 읽기 화면이 그 값으로 먼저 그린 뒤 뒤에서 다시 불러온다. 들어올 때 · 이전/다음은 넘겨받지 않는다
  (정책서 §4 «불러오는 중 | 페이지에 들어올 때 · 이전/다음»). 칸은 묶음의 불러오는 함수마다 · 구성원마다 따로 둔다.
*/
const SECTION_HANDOFF_MS = 10 * 1000;
const sectionHandoffs = new WeakMap();
function handOffSection(loader, memberId, view) {
  if (typeof loader !== 'function' || !memberId || !view) return;
  if (!sectionHandoffs.has(loader)) sectionHandoffs.set(loader, new Map());
  sectionHandoffs.get(loader).set(memberId, { at: Date.now(), view, epoch: currentHandoffEpoch() });
}
function peekHandoff(loader, memberId) {
  const hit = typeof loader === 'function' && memberId ? sectionHandoffs.get(loader)?.get(memberId) : null;
  return hit && hit.epoch === currentHandoffEpoch() && Date.now() - hit.at < SECTION_HANDOFF_MS ? hit.view : null;
}
function dropHandoff(loader, memberId) {
  if (typeof loader === 'function' && memberId) sectionHandoffs.get(loader)?.delete(memberId);
}

// 기본값으로 쓰는 **고정 빈 배열** — 매 렌더 새 배열을 만들면 하위 memo 가 매번 깨진다.
const EMPTY_ARRAY = [];
const EMPTY_OBJECT = {};
const EMPTY_LEADER_GAPS = { units: EMPTY_ARRAY, ceoMemberIds: EMPTY_ARRAY };

/** 이름 목록을 한 줄로 — 셋까지 쓰고 나머지는 「외 N명」. 조직 하나에 수십 명이 걸릴 수 있다. */
function namesText(names, labels) {
  const shown = names.slice(0, 3).join(', ');
  const rest = names.length - 3;
  return rest > 0 ? `${shown} ${fill(labels.unassigned.namesMore, { count: rest })}` : shown;
}

/* 라벨 안의 `{key}` 를 값으로 바꾼다. i18next 는 `{{key}}` 를 쓰므로 소비자가 넘긴
   문장에서 이 자리는 치환되지 않은 채로 도착한다 — 이름·인원수를 아는 쪽이 여기다. */
// 채운 뒤 「{date}(으)로」 같은 괄호 꼴 조사를 받침에 맞춘다 (PW-2259).
function fill(template, vars) {
  return resolveKoreanParticles(
    Object.keys(vars).reduce(
      (acc, k) => acc.split(`{${k}}`).join(String(vars[k])),
      String(template ?? ''),
    ),
  );
}

/* ── 배지 ─────────────────────────────────────────────── */
/**
 * 4종(§3.2.1) + 폴백. 표에 없는 값은 **회색 「기타」로 그린다** — 칸을 비우면 데이터가
 * 사라진 것처럼 보이고, 코드값(`probation`)을 그대로 흘리면 화면에 영문이 샌다.
 */
/**
 * 좌석·청구 요약 배너 (admin-spec §3.7 · 시안 admin-app.jsx 의 `billingCtx` 배너).
 * 결제수단이 없거나(유료) 무료 상한에 닿으면 red — 좌석을 늘리는 길이 막혔다는 뜻이다.
 */
function BillingSummaryBanner({ summary, labels, onGoBilling }) {
  const suspended = Boolean(summary.usageSuspended);
  const blocked = Boolean(suspended || summary.billingBlocked || summary.seatCapReached);
  const cycleText = summary.firstCycle
    ? labels.firstCycle(summary.firstCycleDaysLeft ?? null)
    : summary.nextBillingDate
      ? labels.nextCycle(summary.nextBillingDate)
      : null;
  return (
    <div
      data-testid="employees-billing-banner"
      data-blocked={blocked ? 'true' : 'false'}
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        flexWrap: 'wrap',
        border: `1px solid ${blocked ? '#FECACA' : '#E2E8F0'}`,
        background: blocked ? '#FEF2F2' : '#F8FAFC',
        borderRadius: 12,
        padding: '10px 14px',
        fontSize: 12.5,
        lineHeight: 1.7,
        color: '#64748B',
      }}
    >
      {suspended ? (
        <div data-testid="employees-billing-banner-suspended">
          <b style={{ color: '#0F172A' }}>{labels.plan(summary.planName)}</b>
          {' · '}
          <b style={{ color: 'var(--text-error-primary)' }}>{labels.suspendedStatus}</b>
          {' · '}
          {labels.activeSeats} <b style={{ color: '#0F172A' }}>{summary.activeSeats}</b>
          <span style={{ marginLeft: 'var(--spacing-md)', color: 'var(--text-secondary)' }}>· {labels.suspendedNote}</span>
        </div>
      ) : (
      <div>
        <b style={{ color: '#0F172A' }}>{labels.plan(summary.planName)}</b>
        {' · '}
        {labels.activeSeats} <b style={{ color: '#0F172A' }}>{summary.activeSeats}</b>
        {summary.seatLimit != null && <> / {summary.seatLimit}</>}
        {summary.unjoinedSeats > 0 && labels.unjoinedSeats && (
          <span data-testid="employees-billing-banner-unjoined" title={labels.unjoinedSeatsHint}>
            {' '}
            {labels.unjoinedSeats(summary.unjoinedSeats)}
          </span>
        )}
        {summary.seatPrice > 0 && <> · {labels.perSeat(summary.seatPrice)}</>}
        {cycleText && <span style={{ marginLeft: 8, color: '#94A3B8' }}>· {cycleText}</span>}
        {summary.supportAccounts > 0 && (
          <div data-testid="employees-billing-banner-support">{labels.supportAccounts(summary.supportAccounts)}</div>
        )}
      </div>
      )}
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        {summary.billingBlocked && (
          <span data-testid="employees-billing-banner-blocked" style={{ fontWeight: 700, color: '#DC2626' }}>
            {labels.billingBlocked}
          </span>
        )}
        {summary.seatCapReached && (
          <span data-testid="employees-billing-banner-cap" style={{ fontWeight: 700, color: '#DC2626' }}>
            {labels.seatCapReached}
          </span>
        )}
        {onGoBilling && (
          <Button className="admin-emp-btn is-ghost is-sm" onClick={onGoBilling}>
            {labels.goBilling}
          </Button>
        )}
      </div>
    </div>
  );
}

function StatusBadge({ status, labels }) {
  const known = ['active', 'probation', 'on_leave', 'terminated', 'pending', 'other'];
  const cls = known.includes(status) ? status.replace('_', '-') : 'other';
  const label = labels.status[status] || labels.status.other;
  return <DpStatusBadge look="text" className={`admin-emp-status is-${cls}`}>{label}</DpStatusBadge>;
}

/**
 * 마지막 출근일 보조 배지 — 「퇴직 예정 D-n」·「출근 종료」 (PW-939, admin-spec §3.2.6).
 *
 * 🔴 재직 상태를 바꾸지 않는 표시다. 상태 배지 «옆에» 따로 붙고, 상태 배지 자체는 그대로다 —
 * 「퇴사 예정」이라는 상태를 새로 만들지 않는다.
 *
 * 날짜를 오늘과 비교하는 일은 앱이 한다(조직 시간대의 «오늘»을 앱만 안다). 캔버스는 앱이
 * 계산해 넘긴 `{ kind, label }` 을 그리기만 한다. 없으면 아무것도 그리지 않는다.
 *   kind 'upcoming' — 마지막 출근일 전(당일 포함) → 주의 색
 *   kind 'ended'    — 마지막 출근일은 지났고 퇴사일 전 → 중립 색
 * `hint` 는 마우스를 올렸을 때 말풍선 — 무엇을 기준으로 붙었나(마지막 출근일)와 재직 상태는 그대로라는 것.
 * 없으면 라벨을 쓴다(PW-1695 — 라벨만 되풀이해 퇴사 예정자로 읽혔다).
 */
function RetirementBadge({ notice }) {
  if (!notice || !notice.label) return null;
  const tone = notice.kind === 'upcoming' ? 'warning' : 'neutral';
  return (
    <DpStatusBadge
      tone={tone}
      className={`admin-emp-status admin-emp-retire is-${notice.kind === 'upcoming' ? 'upcoming' : 'ended'}`}
      data-testid="employees-retirement-badge"
      title={notice.hint || notice.label}
    >
      {notice.label}
    </DpStatusBadge>
  );
}

/** 재직 상태를 못 보는 사람인가 — 값이 안 와 «재직»으로 채워지니, 그대로 그리면 틀린 말이 된다 (pivit-work PW-4308) */
const isStatusRestricted = (member) => Boolean(member.restrictedFields?.includes('employmentStatus'));

/**
 * 상태 배지 + 마지막 출근일 보조 배지. 보조 배지가 없으면 종전과 똑같이 상태 배지 하나다.
 * 둘일 때는 세로로 쌓는다 — 상태 열은 폭이 100px 이라 가로로 두면 칸 밖으로 넘친다.
 */
function StatusCell({ member, labels }) {
  const status = <StatusBadge status={member.employmentStatus} labels={labels} />;
  if (!member.retirementNotice) return status;
  return (
    <span className="admin-emp-status-stack">
      {status}
      <RetirementBadge notice={member.retirementNotice} />
    </span>
  );
}

function RolePill({ role, labels }) {
  if (!role || role === 'member') return null;
  return <DpStatusBadge className={`admin-emp-role-pill is-${role}`}>{labels.role[role] || role}</DpStatusBadge>;
}

/**
 * 목록 이름 뒤 역할 pill — 어드민·매니저에게만 붙는다 (admin-spec §3.1 · §8 「목록 — 역할 pill」).
 * 대표는 바로 앞 👑 대표 배지(`CeoBadge`)가 말한다 — pill 을 또 붙이면 「대표」가 두 번 보인다.
 *
 * 🔴 매니저는 권한 값이 아니라 «어느 조직의 조직장인가»다 (PW-613) — 계정 권한이 옛 `manager` 로
 * 남아 있어도 조직장이 아니면 붙이지 않고, 권한이 멤버여도 조직장이면 붙인다.
 */
function RolePills({ member, isLeader, labels }) {
  const pills = [];
  if (member.orgRole === 'admin') pills.push('admin');
  if (isLeader) pills.push('manager');
  if (pills.length === 0) return null;
  return pills.map((r) => (
    <DpStatusBadge key={r} className={`admin-emp-role-pill is-${r}`} data-testid={`employees-role-pill-${r}-${member.id}`}>
      {labels.role[r] || r}
    </DpStatusBadge>
  ));
}

/* 조직 선택은 계층 트리 팝업(OrgTreePicker)으로 통일했다 — 종전의 평면 드롭다운
   `OrgUnitPicker` 는 이름만 나열해 상하 관계를 볼 수 없었다(PW-112, §5-A). */

/* ── 행 액션 메뉴 ───────────────────────────────────────── */
/** 행 메뉴의 겹침 순서 — 모달 껍데기와 같은 1000. 사이드바(100)·편집 패널(101) 위. */
const ROW_MENU_Z = 1000;

/**
 * 🔴 메뉴는 표 안이 아니라 `document.body` 에 그린다 (PW-865).
 *
 * 표는 세로로 잘리는 스크롤 칸(`.admin-emp-table-wrap`, 최소 200px) 안에 있다. 메뉴를
 * 그 칸 안에 두던 때는 아래로 펴면 칸 바닥에, 위로 펴면 칸 꼭대기에 잘렸다 — 조상의
 * `overflow` 는 z-index 로 못 뚫는다. 줄이 몇 개뿐인 마지막 쪽에서는 칸이 짧아
 * **어느 쪽으로 펴도 모자랐고**, 잘린 자리에 칸 위의 검색·필터 줄이 보여 「필터 줄
 * 뒤로 들어간다」로 보였다(1280×800 · 2줄에서 「수정」·「조직 배정」이 안 눌림).
 * 칸 안에서 방향만 고르던 PW-306 · PW-400 의 처방으로는 닫히지 않는 경우라, 공용
 * 껍데기 `AnchoredLayer`(PW-313 — 포털 · 창 좌표 · 뒤집기 · 클램프 · 스크롤 따라가기)
 * 에 태운다. 면(배경·테두리·그림자)은 종전 `.admin-emp-row-menu` 그대로다.
 *
 * 앵커는 노드가 아니라 **셀렉터**로 준다 — 표가 다시 그려지면 붙들고 있던 트리거
 * 노드가 문서에서 떨어져 좌표를 잃는다(`AnchoredLayer` 의 PW-109 주석).
 */
function RowActionMenu({
  onEdit, onChangeManager, onChangeRole, onDeactivate, onCancelOffboarding, onCancelRegistration, onInviteSend, onRehire, onCeo, ceoMode, ceoBlocked, onClose,
  labels, canEdit, anchorSelector, member = {},
  /* «수정 · 조직 배정»을 세우지 않는다 — 읽기만 하는 사람(pivit-work PW-3583 대표). 기본은 지금 그대로 */
  editHidden = false,
}) {
  const ref = useRef(null);
  useDismissLayer(onClose, ref, anchorSelector);

  /* 파괴적 자리 하나(PW-1081 · 퇴사 처리 정책 §1·§5-B·E2). 넷 중 하나만 뜬다.
     - 퇴사자 행: 없다 — 이미 끝난 사람을 다시 퇴사시킬 길을 두지 않는다
     - 퇴사 예약 행: «퇴사 예약 취소» — 예약을 또 거는 «비활성화»는 숨긴다
     - 대표 행: «비활성화»를 흐리게 두고 이유를 풍선으로 — 대표 지정부터 풀어야 한다
     - 그 밖: «비활성화»
     미가입 구성원(`member.unjoined` · PW-1351)은 그 아래에 «등록 취소»가 더 붙는다 — «비활성화»가 «등록 취소» 바로 위에
     늘 있다. 연결된 기록 때문에 등록 취소가 건너뛴 사람을 이 메뉴로 퇴사 처리한다(admin-spec §3.1-D «표면» · pivit-work PW-4017). */
  // 위에 선 항목(«수정 · 조직 배정» · «초대 보내기»)이 없으면 구분선도 없다
  const invitable = !!onInviteSend && !!member.unjoined && member.inviteBlock === null;
  const divider = editHidden && !invitable ? null : <div className="admin-emp-row-menu-divider" />;
  /* «비활성화» 자리 — 가입한 행과 미가입 행이 같은 규칙이다(pivit-work PW-4017 · admin-spec §3.1-D «표면»). */
  const deactivateItem = () => {
    if (member.employmentStatus === 'terminated') return null;
    if (member.offboardingScheduled) {
      /* 이 행을 퇴사 처리할 수 없는 사람(`offboardHidden`)에게는 «퇴사 예약 취소»도 없다 — 예약 · 처리 · 취소가 한 권한(pivit-work PW-3429). */
      if (!onCancelOffboarding || member.offboardHidden) return null;
      return (
        <Tooltip content={fill(labels.menu.cancelOffboardingTip, { date: dayInText(member.offboardingScheduledDate) })}>
          <button
            type="button"
            className="admin-emp-row-menu-item is-danger"
            data-testid="employees-row-cancel-offboarding"
            onClick={() => { onCancelOffboarding(); onClose(); }}
          >
            {labels.menu.cancelOffboarding}
          </button>
        </Tooltip>
      );
    }
    /* 보는 사람이 이 행을 퇴사 처리할 수 없으면(역할 보유자의 «퇴사 처리» 대상 범위 밖 · pivit-work PW-3429)
       항목을 아예 뺀다 — 흐림 + 사유는 아래 `adminGuard.offboard`. */
    if (member.offboardHidden) return null;
    /* 본인 · 마지막 어드민(admin-spec §3.2-C S1·S2 · pivit-work PW-2492) — 대표 행과 같은 모양.
       대표이기도 하면 위 대표 문구가 먼저다. 사유 문구는 부르는 쪽이 판정해 `member.adminGuard.offboard` 로 준다. */
    const blockedTip = member.isCeo ? labels.menu.deactivateCeoBlocked : member.adminGuard?.offboard;
    if (blockedTip) {
      return (
        <Tooltip content={blockedTip}>
          <button
            type="button"
            className="admin-emp-row-menu-item is-danger is-disabled"
            aria-disabled="true"
            data-testid="employees-row-deactivate-blocked"
          >
            {labels.menu.deactivate}
          </button>
        </Tooltip>
      );
    }
    return (
      <button
        type="button"
        className="admin-emp-row-menu-item is-danger"
        data-testid="employees-row-deactivate"
        onClick={() => { onDeactivate(); onClose(); }}
      >
        {labels.menu.deactivate}
      </button>
    );
  };
  const renderDestructive = () => {
    const deactivate = deactivateItem();
    // 초대 권한이 없으면 «등록 취소»는 없다(admin-spec §3.1-D · pivit-work PW-3941)
    const cancelRegistration = member.unjoined && onCancelRegistration ? (
      <button
        type="button"
        className="admin-emp-row-menu-item is-danger"
        data-testid="employees-row-cancel-registration"
        onClick={() => { onCancelRegistration(); onClose(); }}
      >
        {labels.menu.cancelRegistration}
      </button>
    ) : null;
    if (!deactivate && !cancelRegistration) return null;
    return (
      <>
        {divider}
        {deactivate}
        {cancelRegistration}
      </>
    );
  };

  return (
    <AnchoredLayer
      anchorSelector={anchorSelector}
      align="right"
      panelRef={ref}
      className="admin-emp-row-menu is-floating"
      data-testid="employees-list-rowmenu-panel"
      // 종전 칸 안 메뉴와 같은 바깥 폭(160 + 안쪽 여백·테두리)을 지킨다 — 껍데기의
      // 기본값 border-box 를 따르면 항목 폭이 12px 줄어든다.
      style={{ zIndex: ROW_MENU_Z, boxSizing: 'content-box' }}
    >
      {!editHidden && (
        <>
          <button type="button" className="admin-emp-row-menu-item" onClick={() => { onEdit(); onClose(); }}>
            {labels.menu.edit}
          </button>
          <button type="button" className="admin-emp-row-menu-item" onClick={() => { onChangeManager(); onClose(); }}>
            {labels.menu.changeManager}
          </button>
        </>
      )}
      {/* 권한 변경(admin-spec §3.1 `⋯` 행) — 퇴사자 행에는 두지 않는다(퇴사자의 권한 칸은 잠겨 있다). */}
      {onChangeRole && canEdit && member.employmentStatus !== 'terminated' && (member.adminGuard?.role ? (
        <Tooltip content={member.adminGuard.role}>
          {/* 누를 수 없는 모양은 디자이너 원본이 없다(같은 메뉴의 `is-disabled` 도 개발이 만든 것). 공용 Button 에
              항목 클래스를 얹고 흐림만 style 로 준다 — 옆의 막힌 «비활성화»와 같은 흐림, 올려도 바탕이 안 바뀐다.
              `disabled` 를 걸지 않는 이유: 막힌 버튼에는 마우스가 안 닿아 사유 풍선이 안 뜬다. 디자이너 확인 대기. */}
          <Button
            className="admin-emp-row-menu-item"
            style={{ opacity: 0.45, cursor: 'not-allowed', background: 'transparent' }}
            aria-disabled="true"
            data-testid="employees-row-change-role-blocked"
          >
            {labels.menu.changeRole}
          </Button>
        </Tooltip>
      ) : (
        <button
          type="button"
          className="admin-emp-row-menu-item"
          data-testid="employees-row-change-role"
          onClick={() => { onChangeRole(); onClose(); }}
        >
          {labels.menu.changeRole}
        </button>
      ))}
      {/* 대표(CEO) 지정·해제 (§3.6-A) — 폐기된 스프레드시트에만 있던 자리다(PW-576).
          정본이 정한 위치가 여기 «⋯ 더보기» 다. 지정 경로가 없으면(어드민 아님 ·
          퇴사자 행) 항목 자체를 그리지 않는다 — 눌러도 막히는 자리를 두지 않는다. */}
      {onCeo && (ceoBlocked ? (
        <Tooltip content={labels.menu.ceoResignedBlocked}>
          <button
            type="button"
            className="admin-emp-row-menu-item has-icon is-disabled"
            aria-disabled="true"
            data-testid="employees-row-ceo-blocked"
          >
            <IconCrown size={13} />
            {labels.menu.assignCeo}
          </button>
        </Tooltip>
      ) : (
        <button
          type="button"
          className="admin-emp-row-menu-item has-icon"
          data-testid={`employees-row-ceo-${ceoMode}`}
          onClick={() => { onCeo(ceoMode); onClose(); }}
        >
          <IconCrown size={13} />
          {ceoMode === 'assign' ? labels.menu.assignCeo : labels.menu.releaseCeo}
        </button>
      ))}
      {/* 미가입 구성원 한 명에게 초대 (PW-1352). 퇴사자는 보낼 대상이 아니라(`inviteBlock`) 그리지 않는다. */}
      {invitable && (
        <button
          type="button"
          className="admin-emp-row-menu-item"
          data-testid="employees-row-invite-send"
          onClick={() => { onInviteSend(); onClose(); }}
        >
          {labels.menu.inviteSend}
        </button>
      )}
      {/* 퇴사자 한 명에게 재입사 초대 (PW-1355). 이메일이 지워진 퇴사자(`emailPurged`)는 이을 기록이 없어 새 구성원 초대다. */}
      {onRehire && member.employmentStatus === 'terminated' && !member.emailPurged && (
        member.revertWindow?.state === 'open' ? (
          <Tooltip content={labels.menu.rehireRevertHint}>
            <button
              type="button"
              className="admin-emp-row-menu-item"
              data-testid="employees-row-rehire"
              onClick={() => { onRehire(); onClose(); }}
            >
              {labels.menu.rehire}
            </button>
          </Tooltip>
        ) : (
          <button
            type="button"
            className="admin-emp-row-menu-item"
            data-testid="employees-row-rehire"
            onClick={() => { onRehire(); onClose(); }}
          >
            {labels.menu.rehire}
          </button>
        )
      )}
      {canEdit && renderDestructive()}
    </AnchoredLayer>
  );
}

/**
 * 조직(팀) 배정 여부. `department` 는 조직 단위가 없으면 레거시 텍스트 컬럼으로 폴백되므로
 * (백엔드 listUsers) 그것만 보면 실제 미배정자를 놓친다 — 조직도에 노드가 없는 사람을
 * 어드민이 찾지 못하던 원인. orgUnitIds 를 정본으로 쓰고, 없을 때만 department 로 폴백한다.
 *
 * 소비자가 판정을 직접 주면(`orgUnassigned`) 그것을 따른다 — 조직도·조직단위 설정과 같은
 * 판정으로 세려면 배정 행 수만으로는 모자라다(회사에만 붙은 사람·대표 등).
 */
function hasOrgUnit(m) {
  if (typeof m.orgUnassigned === 'boolean') return !m.orgUnassigned;
  return Array.isArray(m.orgUnitIds) ? m.orgUnitIds.length > 0 : !!m.department;
}

/**
 * 소속 칸이 비었을 때 대신 보일 옛 텍스트 부서 — **소비자가 미배정이라고 판정한 사람에게는 없다.**
 * 서버의 `department` 는 배정이 없으면 옛 텍스트 칸으로 떨어지므로, 그대로 보이면 소속을 다 뺀
 * 사람이 미배정 탭에는 있는데 목록·패널에는 옛 팀 이름(「기술연구소 · 주」)으로 남는다(W58 · MC8).
 */
function legacyDeptOf(m) {
  return m.orgUnassigned === true ? null : (m.department || null);
}

/**
 * 주 소속 없이 조직장 · 대표의 «직속» 칸에 놓인 개인의 소속 칸 글자 — «{조직장} 직속» / «대표 직속»(admin-spec §3.1
 * «PW-2927» ③). 소비자가 `directLabel` 로 준다. «미배정»과 배타라(조직도 D4) 이 값이 있으면 미배정 딱지를 그리지 않는다.
 */
function directLabelOf(m) {
  return typeof m.directLabel === 'string' && m.directLabel ? m.directLabel : null;
}

/**
 * 매니저(개인 상급자) 배정 드롭다운 (PW-292).
 *
 * 검색을 붙이는 이유는 후보가 조직 인원수만큼 늘어나기 때문이다 — 200명 조직에서
 * 스크롤로 사람을 찾게 하면 배정 자체를 안 하게 된다.
 *
 * 후보 목록은 소비자(page wrapper)가 만들어 넘긴다. 캔버스가 규칙을 갖고 있으면
 * 서버 규칙과 갈리는 순간 화면이 거짓말을 한다.
 *
 * 후보 행에는 `leadLabel`(그 사람이 조직장인 조직 경로)을 병기한다(PW-300, 기획 §3.1) —
 * 어느 조직을 맡는지가 배정 판단의 근거이고, 이름만 있으면 동명이인을 가를 수 없다.
 * 문자열은 소비자가 만든다(캔버스는 여전히 규칙을 갖지 않는다).
 *
 * `trigger` 로 여는 버튼을 갈아끼운다 — 개별 배정은 `+ 매니저 배정`, 일괄 배정은
 * `선택 N명에게 매니저 배정` 이 같은 드롭다운을 연다.
 */
function ManagerPicker({ candidates, labels, onPick, trigger, disabled = false }) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const ref = useRef(null);
  useDismissLayer(() => setOpen(false), ref, null, open);

  const ql = q.trim().toLowerCase();
  // 조직 경로로도 찾게 한다 — "인사팀 팀장이 누구였더라" 가 실제 배정 경로다.
  // 화면에 보이는 문자열은 검색으로도 닿아야 한다(시트 검색과 같은 원칙).
  const shown = ql
    ? candidates.filter(
      (c) => (c.label || '').toLowerCase().includes(ql)
        || (c.leadLabel || '').toLowerCase().includes(ql),
    )
    : candidates;

  return (
    <div ref={ref} className={`admin-emp-select is-right${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="admin-emp-btn is-primary is-sm"
        aria-haspopup="listbox"
        aria-expanded={open}
        disabled={disabled}
        onClick={() => { if (!disabled) { setOpen((o) => !o); setQ(''); } }}
      >
        {trigger ?? (<><IconPlus size={13} />{labels.unassigned.assignManager}</>)}
      </button>
      {open && (
        <div className="admin-emp-select-menu" role="listbox">
          <input
            type="text"
            className="admin-emp-select-search"
            value={q}
            autoFocus
            placeholder={labels.unassigned.managerSearch}
            onChange={(e) => setQ(e.target.value)}
          />
          {shown.length === 0 ? (
            <div className="admin-emp-select-empty">{labels.unassigned.managerNoCandidate}</div>
          ) : (
            shown.map((c) => (
              <button
                key={c.id}
                type="button"
                role="option"
                aria-selected="false"
                className="admin-emp-select-item"
                onClick={() => { onPick(c.id); setOpen(false); }}
              >
                <span className="admin-emp-select-item-label">{c.label}</span>
                {c.leadLabel && (
                  <span className="admin-emp-select-item-sub">
                    <IconUser size={11} />{c.leadLabel}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 줄 전체가 상세를 여는 목록 줄(admin-spec §7.1 — 줄 안의 버튼·링크·입력·팝업을 누를 때와
 * 글자를 끌어 고르는 중에는 열지 않는다 · Tab 으로 줄에 초점 · ↑↓ 로 줄 옮김 · Enter 로 연다).
 * React 는 포털 안 클릭도 줄로 올려 보내므로, 화면에서 줄 밖인 클릭(소속 팝업)은 거른다.
 */
// 고르기 문자열이다 — 이 파일이 그 역할의 부품을 그리는 것이 아니다(그래서 역할 이름을 목록으로 둔다).
const ROW_CONTROL_ROLES = ['button', 'checkbox', 'switch', 'menu', 'menuitem', 'dialog', 'listbox', 'link'];
const ROW_CONTROL = ['button, a, input, select, textarea, label, summary, [data-row-skip], .admin-emp-unassigned-action']
  .concat(ROW_CONTROL_ROLES.map((r) => `[role="${r}"]`))
  .join(', ');
function unassignedRowOpenProps(open) {
  return {
    tabIndex: 0,
    onClick: (e) => {
      const row = e.currentTarget;
      if (!(e.target instanceof Node) || !row.contains(e.target)) return;
      const ctl = e.target instanceof Element ? e.target.closest(ROW_CONTROL) : null;
      if (ctl && ctl !== row && row.contains(ctl)) return;
      if (typeof window !== 'undefined' && String(window.getSelection?.() ?? '').length > 0) return;
      open();
    },
    onKeyDown: (e) => {
      if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && e.target === e.currentTarget) {
        // ↑·↓ 로 줄을 옮긴다(§7.1 «키보드») — 같은 목록의 줄끼리만 · pivit-work rowOpen.ts 와 같은 규칙
        const rows = Array.from(e.currentTarget.parentElement?.querySelectorAll(':scope > [tabindex="0"]') ?? []);
        const next = rows[rows.indexOf(e.currentTarget) + (e.key === 'ArrowDown' ? 1 : -1)];
        if (next) {
          e.preventDefault();
          next.focus();
        }
        return;
      }
      if (!isEnterKey(e) || e.target !== e.currentTarget) return;
      e.preventDefault();
      open();
    },
  };
}

/* ── 탭 B: 미배정 관리 ──────────────────────────────────── */
function UnassignedTab({
  members, orgUnits, labels, renderAvatar, onAssignOrgUnit, onChangeAffiliations, affiliationApproval,
  affiliationLockedIds,
  leaderGaps = EMPTY_LEADER_GAPS, leaderlessCounts = null, onGoAssignLeader, onGoAssignCeo,
  /* 조직단위 설정 화면을 열 수 없는 어드민(PW-2494 · admin-spec §3.3 «권한» 행) — 이 글이 오면
     [조직장 지정 →]을 비활성으로 두고 이 글을 툴팁으로 단다. 지정 자격이 아니라 «이동할 화면을
     열 수 있는가»라 버튼을 숨기지 않는다. */
  goOrgUnitsBlockedTip,
  /* 줄 빈 곳을 누르면 구성원 상세(admin-spec §7.1-A «소속 미지정 탭은 구성원 목록과 같이 나» · PW-2797 · PW-3451).
     (member, rows) — 구성원 목록 이름 버튼과 같은 길. 없으면 줄은 눌리지 않는다. */
  onOpenMember,
  /* pivit-work PW-3941 — 이 줄의 사람을 고칠 수 없으면 [조직 배정]을 세우지 않는다(목록 행 ⋯ 와 같은 값) */
  rowEditHidden = false,
}) {
  const isEditOff = (m) => (typeof rowEditHidden === 'function' ? !!rowEditHidden(m) : !!rowEditHidden);
  const [pickerFor, setPickerFor] = useState(null);
  const orgTree = useMemo(() => buildOrgTree(orgUnits), [orgUnits]);

  const noOrg = members.filter((m) => !hasOrgUnit(m) && isEmployedRow(m));
  /**
   * 조직장이 없는 조직 (PW-873).
   *
   * 매니저는 사람마다 고르는 값이 아니라 «그 사람의 조직장»이다(PW-672). 그래서 매니저가
   * 빈 사람을 나열해도 어드민이 그 자리에서 할 일이 없다 — 원인(조직장이 빈 조직 · 대표
   * 미지정)을 가리켜야 고칠 수 있다. 원인 분류는 서버 계산과 같은 규칙이어야 해서 소비자가
   * 하고 캔버스는 받은 대로 그린다(`leaderGaps`). 캔버스가 규칙을 가지면 서버와 갈리는 순간
   * 「여기를 고치면 풀린다」가 거짓이 된다.
   *
   * 조직장이 비어 있어도 위 조직장이 매니저를 채우는 조직은 소비자가 애초에 넣지 않는다
   * (조직장 미지정은 정상 — 커트 결정 2026-09-22).
   */
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);
  const namesOf = (ids) => ids.map((id) => memberById.get(id)?.name).filter(Boolean);
  const gapUnits = leaderGaps.units ?? EMPTY_ARRAY;
  const ceoGapIds = leaderGaps.ceoMemberIds ?? EMPTY_ARRAY;
  const gapCount = gapUnits.length + (ceoGapIds.length > 0 ? 1 : 0);
  // 배너는 손볼 것이 있을 때만 뜬다(admin-spec §3.3 · PW-874) — 늘 떠 있으면 다 고친 뒤에도 경고로 읽힌다.
  const needsAttention = noOrg.length > 0 || gapCount > 0;
  const noOrgRows = useShowMore(noOrg);
  const gapRows = useShowMore(gapUnits);

  return (
    <div className="admin-emp-unassigned">
      {needsAttention && (
      <div className="admin-emp-banner" data-testid="unassigned-banner">
        <span className="admin-emp-banner-icon" aria-hidden="true"><IconAlert size={18} /></span>
        <div>
          <div className="admin-emp-banner-title">{labels.unassigned.bannerTitle}</div>
          <div className="admin-emp-banner-body">{labels.unassigned.bannerBody}</div>
        </div>
      </div>
      )}

      <Card>
        <div className="admin-emp-section-head">
          <SectionLabel>{labels.unassigned.noOrgTitle}</SectionLabel>
          <DpStatusBadge className="admin-emp-pill is-amber">{labels.unassignedPill} {noOrg.length}{labels.countSuffix}</DpStatusBadge>
        </div>
        {noOrg.length === 0 ? (
          <div className="admin-emp-unassigned-empty is-ok"><IconCheck size={16} />{labels.unassigned.noOrgEmpty}</div>
        ) : (
          <div className="admin-emp-unassigned-list">
            {noOrgRows.shown.map((m) => (
              <div
                key={m.id}
                className={`admin-emp-unassigned-row${onOpenMember ? ' is-clickable' : ''}`}
                data-testid={`unassigned-row-${m.id}`}
                {...(onOpenMember ? unassignedRowOpenProps(() => onOpenMember(m, noOrg)) : {})}
              >
                {renderAvatar ? renderAvatar(m, 32) : <AvatarFallback row={m} size={32} />}
                <div className="admin-emp-unassigned-info">
                  <div className="admin-emp-unassigned-name">
                    {m.name}
                    <RolePill role={m.orgRole} labels={labels} />
                  </div>
                  <div className="admin-emp-unassigned-meta">
                    <span className="admin-emp-row-email">{m.email}</span>
                    <span>{m.title || ''}</span>
                    {m.hireDate && <span>{(m.hireDate || '').slice(0, 10)}</span>}
                  </div>
                </div>
                <StatusCell member={m} labels={labels} />
                {/* 배정할 길(`onChangeAffiliations` · `onAssignOrgUnit`)이 둘 다 없으면 [조직 배정]과 칸을 세우지 않는다 —
                    읽기만 하는 사람(어드민이 아닌 대표 · pivit-work PW-3583)에게 눌리는데 저장되지 않는 버튼이 서던 자리. */}
                {(onChangeAffiliations || onAssignOrgUnit) && !isEditOff(m) && (
                <div className="admin-emp-unassigned-action">
                  <Button variant="ghost" size="sm" onClick={() => { setPickerFor(pickerFor === m.id ? null : m.id); }}>
                    <IconPlus size={13} />{labels.unassigned.assignOrg}
                  </Button>
                  {pickerFor === m.id && (
                    // 소속은 계층이다 — 평면 목록이면 하위 조직이 어느 본부 밑인지,
                    // 동명이팀 중 어느 쪽인지 알 수 없다(PW-112, §5-A).
                    // 목록 소속 칸과 같은 팝업·같은 규칙(겸직 다중 선택·주 소속 지정 · admin-spec §3.3 섹션 2).
                    // 주 소속만 잃은 사람은 남은 겸직이 미리 골라져 있다. 다중 저장 경로가
                    // 없는 소비자에게는 종전 단일 선택으로 연다.
                    onChangeAffiliations ? (() => {
                      // 고를 수 없는 조직(회사 맨 위 · pivit-work PW-3161)은 선택에서 빼 «유지» 후보로 넘긴다 — 팀을 고르면
                      // 서버가 그 상위 행을 남기므로 팝업도 «유지»로 말한다(PW-404).
                      const locked = affiliationLockedIds?.(m) ?? [];
                      const selected = (Array.isArray(m.orgUnitIds) ? m.orgUnitIds : []).filter((id) => !locked.includes(id));
                      return (
                        <OrgTreePicker
                          open
                          multi
                          units={orgUnits}
                          subtitle={m.displayName || m.name}
                          selectedIds={selected}
                          retainedIds={retainedOrgIds(m, selected)}
                          // 고를 수 없는 조직(회사 맨 위 · pivit-work PW-3161) — 미리 고르지 않고 못 고른다
                          lockedIds={locked}
                          labels={labels.orgPicker}
                          // 저장을 기다린다 — 거절되면 팝업이 남는다(PW-2909). 닫기는 피커가 onClose 로.
                          onApply={({ unitIds, primaryUnitId }) => (unitIds && unitIds.length > 0
                            ? onChangeAffiliations(m.id, { unitIds, primaryUnitId })
                            : undefined)}
                          onClose={() => { affiliationApproval?.onPick(m.id, null); setPickerFor(null); }}
                          // [적용] 위 승인 안내 — 목록 소속 팝업과 같다(pivit-work PW-3178 · admin-spec §3.3 섹션 2)
                          onPickChange={affiliationApproval ? (pick) => affiliationApproval.onPick(m.id, pick) : undefined}
                          approvalNote={affiliationApproval?.note}
                          applyDisabled={!!affiliationApproval?.applyDisabled}
                          // 목록 소속 팝업과 같은 컴포넌트 · 같은 규칙(admin-spec §3.3 섹션 2) — 하단 안내도 같다(pivit-work PW-2999)
                          footerNote={labels.panel?.orgPickerFooter}
                        />
                      );
                    })() : (
                    <OrgTreePicker
                      open
                      units={orgUnits}
                      value=""
                      subtitle={m.name}
                      lockedIds={affiliationLockedIds?.(m)}
                      labels={labels.orgPicker}
                      onApply={(unitId) => (unitId ? onAssignOrgUnit(m.id, unitId) : undefined)}
                      onClose={() => setPickerFor(null)}
                      footerNote={labels.panel?.orgPickerFooter}
                    />
                    )
                  )}
                </div>
                )}
              </div>
            ))}
            {noOrgRows.hasMore && <LoadMoreButton label={labels.unassigned.more ?? '더 보기'} onClick={noOrgRows.showMore} testId="unassigned-more" />}
          </div>
        )}
      </Card>

      <Card>
        <div className="admin-emp-section-head">
          <SectionLabel>{labels.unassigned.leaderGapTitle}</SectionLabel>
          {/* 빈 상태면 개수 배지도 띄우지 않는다(admin-spec §3.3 섹션 1 «빈 상태» 행 · PW-3628 기획 대조) */}
          {gapCount > 0 && (
            <DpStatusBadge className="admin-emp-pill is-amber" data-testid="leader-gap-pill">{fill(labels.unassigned.leaderGapPill, { count: gapCount })}</DpStatusBadge>
          )}
        </div>
        {/* 조직장 미지정 조직 · 빈 조직 — 조직단위 설정 머리와 같은 정의 · 같은 숫자(PW-3628 · admin-spec §3.3 섹션 1 PW-3619).
            안내 톤 회색 한 줄 · 빨간 숫자 아님 · 둘 다 0 이면 없다. [조직단위 설정 →] 은 행의 [조직장 지정]과 같은 이동 · 같은 막힘. */}
        {leaderlessCounts && (leaderlessCounts.missing > 0 || leaderlessCounts.empty > 0) && (
          <div className="admin-emp-section-head" data-testid="leaderless-line">
            <span className="admin-emp-count">
              {fill(labels.unassigned.leaderlessLine, { count: leaderlessCounts.missing })}
              {leaderlessCounts.empty > 0 ? fill(labels.unassigned.leaderlessEmpty, { count: leaderlessCounts.empty }) : null}
            </span>
            {onGoAssignLeader && (
              <Tooltip content={goOrgUnitsBlockedTip || undefined}>
                <button
                  type="button"
                  className="admin-emp-btn is-ghost is-sm"
                  disabled={Boolean(goOrgUnitsBlockedTip)}
                  data-testid="leaderless-go"
                  onClick={() => onGoAssignLeader(null)}
                >
                  {labels.unassigned.leaderlessGo}
                </button>
              </Tooltip>
            )}
          </div>
        )}
        {gapCount === 0 ? (
          <div className="admin-emp-unassigned-empty is-ok"><IconCheck size={16} />{labels.unassigned.leaderGapEmpty}</div>
        ) : (
          <div className="admin-emp-unassigned-list">
            {ceoGapIds.length > 0 && (
              <div className="admin-emp-unassigned-row" data-testid="leader-gap-ceo">
                <div className="admin-emp-unassigned-info">
                  <div className="admin-emp-unassigned-name">{labels.unassigned.ceoGapTitle}</div>
                  <div className="admin-emp-unassigned-meta">
                    <span>{fill(labels.unassigned.ceoGapMeta, { count: ceoGapIds.length })}</span>
                    <span>{namesText(namesOf(ceoGapIds), labels)}</span>
                  </div>
                </div>
                {/* 대표는 전체 구성원 목록의 행 메뉴에서 지정한다(기획 §3.6-A). 누구를 대표로
                    할지는 이 줄의 사람들과 다를 수 있어 여기서 한 사람을 고르게 하지 않는다. */}
                {onGoAssignCeo && (
                  <div className="admin-emp-unassigned-action">
                    <button type="button" className="admin-emp-btn is-primary is-sm" onClick={onGoAssignCeo}>
                      {labels.unassigned.ceoGapAction}
                    </button>
                  </div>
                )}
              </div>
            )}
            {gapRows.shown.map((g) => {
              const entry = findOrgEntry(orgTree, g.unitId);
              return (
                <div key={g.unitId} className="admin-emp-unassigned-row" data-testid="leader-gap-unit">
                  <div className="admin-emp-unassigned-info">
                    <div className="admin-emp-unassigned-name">
                      <OrgPathLabel
                        entry={entry}
                        fallback={orgUnits.find((u) => u.id === g.unitId)?.name ?? ''}
                        muted="var(--text-secondary)"
                        color="inherit"
                      />
                    </div>
                    <div className="admin-emp-unassigned-meta">
                      <span>{fill(labels.unassigned.leaderGapMeta, { count: g.memberIds.length })}</span>
                      <span>{namesText(namesOf(g.memberIds), labels)}</span>
                    </div>
                  </div>
                  {/* 조직장 지정 자리는 조직이 맥락인 조직단위 설정이다(기획 §3.6-B-1). */}
                  {onGoAssignLeader && (
                    <div className="admin-emp-unassigned-action">
                      <Tooltip content={goOrgUnitsBlockedTip || undefined}>
                        <Button
                          variant="ghost"
                          size="sm"
                          disabled={Boolean(goOrgUnitsBlockedTip)}
                          data-testid="leader-gap-go"
                          onClick={() => onGoAssignLeader(g.unitId)}
                        >
                          {labels.unassigned.leaderGapAction}
                        </Button>
                      </Tooltip>
                    </div>
                  )}
                </div>
              );
            })}
            {gapRows.hasMore && <LoadMoreButton label={labels.unassigned.more ?? '더 보기'} onClick={gapRows.showMore} testId="leader-gap-more" />}
          </div>
        )}
        <div className="admin-emp-team-note">{labels.unassigned.teamNote}</div>
      </Card>
    </div>
  );
}

/* ── 드롭다운 필터 ──────────────────────────────────────────
 * 전체 구성원 탭이 검색형 필터로 넘어가면서 이 컴포넌트가 파일에서 사라졌는데,
 * 초대 관리 탭의 사용처는 남아 있어 그 탭을 열면 ReferenceError 로 화면 전체가
 * 백지가 됐다. 스타일(admin-emp-select*)은 admin.css 에 그대로 있어, 원래
 * 정의를 되살려 붙인다.
 * ------------------------------------------------------------ */
function FilterDropdown({ testId, label, value, options, onChange, searchable = false, searchLabels, footer = null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  const close = () => setOpen(false);
  useDismissLayer(close, ref, null, open);

  const opts = options.map((o) => (typeof o === 'object' ? o : { id: o, label: o }));
  const selected = opts.find((o) => o.id === value) || null;
  const isDefault = value === 'all' || value === '전체';
  const triggerText = isDefault ? label : (selected ? selected.label : label);

  return (
    <div ref={ref} className={`admin-emp-select${open ? ' is-open' : ''}${isDefault ? '' : ' is-active'}`}>
      <button
        type="button"
        className="admin-emp-select-trigger"
        data-testid={testId}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
      >
        <span className="admin-emp-select-value">{triggerText}</span>
        <span className="admin-emp-select-chevron"><IconChevronDown size={13} /></span>
      </button>
      {open && (
        <div className="admin-emp-select-menu" role="listbox">
          <FilterOptionList
            testId={testId}
            options={options}
            value={value}
            onPick={(v) => { onChange(v); close(); }}
            searchable={searchable}
            searchLabels={searchLabels}
          />
          {footer}
        </div>
      )}
    </div>
  );
}

/* 필터 선택지 목록 — 필터 줄 버튼(`FilterDropdown`)과 열 머리 깔때기(`HeadFunnel`)가 **같은 목록**을 연다
 * (PW-1545 · admin-spec §3.1 «필터 자리» — «같은 선택 목록»). 둘이 따로 그리면 검색칸 · 묶음 머리 · 들여쓰기가 한쪽만 바뀐다. */
function FilterOptionList({ testId, options, value, onPick, searchable = false, searchLabels }) {
  const [q, setQ] = useState('');
  const all = options.map((o) => (typeof o === 'object' ? o : { id: o, label: o }));
  /* 맨 아래 «값 없음» 줄(`tail` · PW-3299)은 검색과 상관없이 맨 아래에 남긴다 — 검색 목록에 넣으면 앞 묶음 머리(직군 이름)가 그 줄 위로 따라 붙는다. */
  const opts = all.filter((o) => !o.tail);
  const tail = all.filter((o) => o.tail);
  /* [PW-1879] 값이 수백 개인 회사도 이름 일부로 찾는다. 검색칸·「결과 없음」은 같은 화면 매니저 고르기의
     `admin-emp-select-search`·`-empty` 그대로. 「전체」 줄은 검색과 상관없이 남긴다. */
  const shown = [...(searchable
    ? filterSearchOptions(opts.map((o) => (o.id === ALL || o.id === '전체' ? { ...o, keep: true } : o)), q)
    : opts), ...tail];
  const noResult = searchable && q.trim() !== '' && !shown.some((o) => !o.group && !o.keep && !o.tail);
  return (
    <>
      {searchable && (
        <input
          type="text"
          className="admin-emp-select-search"
          value={q}
          autoFocus
          placeholder={searchLabels?.placeholder}
          aria-label={searchLabels?.placeholder}
          onChange={(e) => setQ(e.target.value)}
          data-testid={testId ? `${testId}-search` : undefined}
        />
      )}
      {noResult && <div className="admin-emp-select-empty" role="status">{searchLabels?.noResult}</div>}
      {shown.map((o, i) => {
        /* 묶음 머리(직군 미선택 때 직렬 선택지의 직군 이름 · admin-spec §3.1) — 고를 수 없다. */
        if (o.group) {
          return (
            <div key={`group-${o.label}-${i}`} role="presentation" className="admin-emp-select-group">
              {o.label}
            </div>
          );
        }
        const isSel = o.id === value;
        return (
          <button
            key={o.groupKey ? `${o.groupKey}:${o.id}` : o.id}
            type="button"
            role="option"
            aria-selected={isSel}
            className={`admin-emp-select-item${isSel ? ' is-selected' : ''}`}
            // 계층 옵션(소속)은 depth 당 12px 들여쓴다 — 공백문자로 들여쓰지
            // 않는다(시트의 같은 목록과 같은 규칙, §5-A P1).
            style={o.depth ? { paddingLeft: 10 + o.depth * 12 } : undefined}
            onClick={() => onPick(o.id)}
          >
            <span className="admin-emp-select-item-label">{o.label}</span>
            {isSel && <span className="admin-emp-select-item-check"><IconCheckmark size={15} /></span>}
          </button>
        );
      })}
    </>
  );
}

/** 필터 값의 화면 글 — 칩 «{열}: {값}» 에 쓴다. 못 찾으면 값 그대로. */
function filterOptionLabel(options, value) {
  for (const o of options) {
    if (typeof o === 'object') {
      if (!o.group && o.id === value) return o.label;
    } else if (o === value) return o;
  }
  return value;
}

/* ── 추가된 날 거르기 ──────────────────────────────────────────
 * 이름 머리 깔때기 목록의 둘째 묶음이다(PW-3188 · admin-spec §3.1-G-2 «둘째 회차» 물음 1 ·
 * 종전에는 필터 줄의 따로 선 칩이었다). 값은 `시작~끝` 문자열이고 규칙은 `addedAtFilter.js`.
 * 알림에서 온 정확한 시각 범위는 칩에 시각까지 보인다 — 날짜 칸으로 다시 고르면 하루 단위 범위로 바뀐다(E18).
 * ------------------------------------------------------------ */
function AddedAtFields({ testId, label, labels, value, onChange, onDone }) {
  const [draft, setDraft] = useState(() => datesOfRange(value));
  const active = !!value;
  return (
    <div className="admin-emp-head-range" role="group" aria-label={label} data-testid={`${testId}-fields`}>
      <div className="admin-emp-select-title">{label}</div>
      <label className="admin-emp-range-field">
        <span className="admin-emp-field-label">{labels.start}</span>
        <DateInput
          className="admin-emp-input"
          data-testid={`${testId}-start`}
          value={draft.start}
          onChange={(v) => setDraft((d) => ({ ...d, start: v }))}
        />
      </label>
      <label className="admin-emp-range-field">
        <span className="admin-emp-field-label">{labels.end}</span>
        <DateInput
          className="admin-emp-input"
          data-testid={`${testId}-end`}
          value={draft.end}
          onChange={(v) => setDraft((d) => ({ ...d, end: v }))}
        />
      </label>
      <div className="admin-emp-range-actions">
        {active && (
          <button
            type="button"
            className="admin-emp-btn is-sm is-ghost"
            data-testid={`${testId}-clear`}
            onClick={() => { onChange(null); onDone(); }}
          >
            {labels.clear}
          </button>
        )}
        <button
          type="button"
          className="admin-emp-btn is-sm is-primary"
          data-testid={`${testId}-apply`}
          disabled={!draft.start && !draft.end}
          onClick={() => { onChange(rangeFromDates(draft.start, draft.end)); onDone(); }}
        >
          {labels.apply}
        </button>
      </div>
    </div>
  );
}

/* ── 탭 C: 초대 관리 ────────────────────────────────────── */
const INVITE_STATUSES = ['pending', 'accepted', 'expired'];

/**
 * 탭 C 헤더의 `+ 새 초대 발송`.
 *
 * [2026-08-10 §8 / PW-114] 종전에는 여기에 **인라인 작성 바**(이메일 1건)가 열렸고,
 * 탭 A 의 `+ 구성원 초대` 는 아예 핸들러가 없었다. 이제 두 진입점이 같은
 * `AdminInviteModal` 을 연다 — 초대를 관리하다 하나 더 보내려고 탭을 옮길 필요가
 * 없고, 겸직 소속·인사 분류도 그 자리에서 지정한다.
 */
/** 조직 id → 지금 조직장 `{ id, name }` — 조직장 맡은 조직 목록(`leaderUnitIdsByMember`)을 뒤집는다 (PW-2348). */
function teamHeadsOf(leaderUnitIdsByMember, members) {
  const nameById = new Map((members || []).map((m) => [String(m.id), m.name]));
  const heads = {};
  for (const [memberId, unitIds] of Object.entries(leaderUnitIdsByMember || {})) {
    for (const unitId of unitIds || []) heads[String(unitId)] = { id: memberId, name: nameById.get(String(memberId)) ?? '' };
  }
  return heads;
}

function InvitesTab({
  invites, labels, canEdit, inviteBlockedReason = null,
  onOpenInvite, onResendInvite, onCancelInvite, onCopyInviteLink,
}) {
  // 처음엔 «대기중»만 (PW-1311) — 수락이 끝난 초대는 할 일이 없는데 «전체»로 열면
  // 대기 건 사이에 섞여, 정작 챙길 대기 건을 찾기 어려웠다. 다른 상태는 필터로 고른다.
  const [filter, setFilter] = useState('pending');
  /* 링크 복사 — 복사되면 그 버튼이 2초 동안 «복사됨»(초대 §4-6). `onCopyInviteLink` 가
     `false` 로 끝나거나 던지면 복사가 안 된 것이다(알림은 호출부가 띄운다). */
  const [copiedId, setCopiedId] = useState(null);
  const copiedTimer = useRef(null);
  useEffect(() => () => clearTimeout(copiedTimer.current), []);
  const copyLink = async (inv) => {
    let ok;
    try { ok = await onCopyInviteLink(inv); } catch { ok = false; }
    if (ok === false) return;
    setCopiedId(inv.id);
    clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopiedId(null), 2000);
  };

  const counts = {
    pending: invites.filter((i) => i.status === 'pending').length,
    accepted: invites.filter((i) => i.status === 'accepted').length,
    expired: invites.filter((i) => i.status === 'expired').length,
  };
  const filtered = invites.filter((inv) => filter === 'all' || inv.status === filter);

  const filterOpts = [
    { id: 'all', label: labels.invites.filterAll },
    { id: 'pending', label: labels.invites.statusPending },
    { id: 'accepted', label: labels.invites.statusAccepted },
    { id: 'expired', label: labels.invites.statusExpired },
  ];
  const summary = [
    { key: 'pending', label: labels.invites.summaryPending, value: counts.pending, sub: labels.invites.summaryPendingSub, cls: 'is-pending' },
    { key: 'accepted', label: labels.invites.summaryAccepted, value: counts.accepted, sub: labels.invites.summaryAcceptedSub, cls: 'is-accepted' },
    { key: 'expired', label: labels.invites.summaryExpired, value: counts.expired, sub: labels.invites.summaryExpiredSub, cls: 'is-expired' },
  ];

  const statusLabel = (s) =>
    s === 'pending' ? labels.invites.statusPending
      : s === 'accepted' ? labels.invites.statusAccepted
        : labels.invites.statusExpired;

  return (
    <div className="admin-emp-unassigned">
      <div className="admin-emp-invite-summary">
        {summary.map((s) => (
          <div key={s.key} className={`admin-emp-invite-stat ${s.cls}`}>
            <div className="admin-emp-invite-stat-label">{s.label}</div>
            <div className="admin-emp-invite-stat-value">{s.value}</div>
            <div className="admin-emp-invite-stat-sub">{s.sub}</div>
          </div>
        ))}
      </div>

      <Card>
        <div className="admin-emp-toolbar">
          {/* «전체»일 때 버튼에 보일 글자 — 구성원 목록의 «재직상태»를 빌려 쓰면 초대 상태가 아니라
              재직 상태로 거르는 것처럼 읽혔다 (PW-1311). */}
          <FilterDropdown label={labels.invites.filterAll} value={filter} options={filterOpts} onChange={setFilter} />
          {/* 좌석이 없으면(무료 상한 · 결제수단 없는 유료) 누를 수 없다 — 사유는 말풍선으로
              (spec-billing §2.2 · admin-spec §3.7-A ② · TC-BILL-122). */}
          {canEdit && (
            <button
              type="button"
              className="admin-emp-btn is-primary"
              onClick={onOpenInvite}
              disabled={Boolean(inviteBlockedReason)}
              title={inviteBlockedReason || undefined}
              aria-label={inviteBlockedReason ? `${labels.invites.newInvite}: ${inviteBlockedReason}` : undefined}
              data-testid="employees-invites-new"
            >
              <IconPlus size={14} />{labels.invites.newInvite}
            </button>
          )}
        </div>

        {filtered.length === 0 ? (
          invites.length === 0 ? (
            <EmptyState
              description={labels.invites.emptyAll}
              data-testid="employees-invites-empty"
              actions={canEdit && !inviteBlockedReason ? (
                <Button variant="secondary" size="sm" onClick={onOpenInvite} data-testid="employees-invites-empty-new">
                  {labels.invites.newInvite}
                </Button>
              ) : undefined}
            />
          ) : (
            <FilteredEmpty text={labels.invites.emptyFiltered} clearLabel={labels.invites.clearFilters} onClear={() => setFilter('all')} testId="employees-invites-no-match" />
          )
        ) : (
          <div className="admin-emp-list">
            {filtered.map((inv) => (
              /* 초대 줄은 상세가 없다 — 눌리지 않고 올려도 배경이 그대로(admin-spec §7.1-A «초대 탭은 다» · PW-3451) */
              <div key={inv.id} className="admin-emp-row is-static" data-testid={`invite-row-${inv.id}`}>
                <div className="admin-emp-row-info">
                  {/* 칩이 여럿이면 다음 줄로 — 한 줄에 몰면 한글이 글자마다 꺾여 행이 세로로 늘어난다 */}
                  <div className="admin-emp-row-name" style={{ flexWrap: 'wrap', rowGap: 'var(--spacing-xs)' }}>
                    {inv.email || labels.invites.linkType}
                    {/* [PW-2348 · 초대 §4-5] 조직장 예약 칩 + «교체 예정» — 대기 중인 초대에만 */}
                    {inv.status === 'pending' && (inv.leaderReservations || []).map((l) => (
                      <span key={l.teamId} className="admin-emp-row-name" style={{ whiteSpace: 'nowrap', maxWidth: '100%' }} data-testid={`invite-leader-${inv.id}-${l.teamId}`}>
                        <DpStatusBadge className="admin-emp-role-pill is-manager">
                          <IconUser size={11} />{String(labels.invites.leaderReserved ?? '').replace('{team}', l.teamName ?? '')}
                        </DpStatusBadge>
                        {l.seenLeaderName && (
                          <span style={{ fontSize: 'var(--font-size-text-xs)', fontWeight: 400, color: 'var(--text-secondary)' }}>
                            {String(labels.invites.leaderReplacing ?? '').replace('{name}', l.seenLeaderName)}
                          </span>
                        )}
                      </span>
                    ))}
                  </div>
                  <div className="admin-emp-row-meta">
                    {/* 발송자를 모르면 칸 이름만 남기지 않고 줄에서 뺀다 — 빈 값을 대시로 채우지 않는다(pivit-work PW-3476) */}
                    {inv.invitedByName && <span>{labels.invites.colInviter} {inv.invitedByName}</span>}
                    {inv.invitedByName && inv.sentAt && <span className="admin-emp-meta-dot" aria-hidden="true">·</span>}
                    {inv.sentAt && <span>{inv.sentAt}</span>}
                  </div>
                </div>
                <div className="admin-emp-row-right">
                  <DpStatusBadge look="text" className={`admin-emp-invite-badge is-${inv.status}`}>{statusLabel(inv.status)}</DpStatusBadge>
                  {/* [PW-1312] 예약 초대 — «대기중» 옆에 예정 시각. 보내지 못했으면 경고색 «발송 실패» */}
                  {inv.status === 'pending' && inv.scheduledLabel && (
                    <DpStatusBadge
                      className={`admin-emp-invite-badge ${inv.scheduleFailed ? 'is-schedule-failed' : 'is-scheduled'}`}
                      data-testid="invite-scheduled-badge"
                    >
                      {inv.scheduleFailed ? labels.invites.scheduleFailed : labels.invites.scheduled} {inv.scheduledLabel}
                    </DpStatusBadge>
                  )}
                  <div className="admin-emp-actions-cell">
                    <div className="admin-emp-actions">
                      {/* 보낼 · 취소할 길(`onResendInvite` · `onCancelInvite`)이 없으면 그 버튼을 세우지 않는다 — 읽기만 하는 사람(pivit-work PW-3583) */}
                      {/* [PW-1312] 예약 초대 — 아직 보내지 않아 링크 복사는 없다. 지금 보내기는 재발송과 같은 호출 */}
                      {inv.status === 'pending' && inv.scheduledLabel && (
                        <>
                          {onResendInvite && <Button className="admin-emp-btn is-primary is-sm" onClick={() => onResendInvite(inv.id)} data-testid="invite-send-now">{labels.invites.sendNow}</Button>}
                          {onCancelInvite && <Button className="admin-emp-btn is-ghost is-sm admin-emp-danger" onClick={() => onCancelInvite(inv.id)} data-testid="invite-cancel-schedule">{labels.invites.cancelSchedule}</Button>}
                        </>
                      )}
                      {inv.status === 'pending' && !inv.scheduledLabel && (
                        <>
                          {onCopyInviteLink && (
                            <button type="button" className="admin-emp-btn is-soft is-sm" data-testid="invite-copy-link" onClick={() => copyLink(inv)}>
                              {copiedId === inv.id ? (labels.invites.copied || labels.invites.copyLink) : labels.invites.copyLink}
                            </button>
                          )}
                          {/* [PW-967·PW-1007] 재발송이 끝날 때까지 잠근다 — 두 번 누르면 메일이 두 통 가고 먼저 온 메일의 링크가 죽었다 */}
                          {onResendInvite && <Button className="admin-emp-btn is-ghost is-sm" onClick={() => onResendInvite(inv.id)}>{labels.invites.resend}</Button>}
                          {onCancelInvite && <Button className="admin-emp-btn is-ghost is-sm admin-emp-danger" onClick={() => onCancelInvite(inv.id)}>{labels.invites.cancel}</Button>}
                        </>
                      )}
                      {/* 만료 행도 취소할 수 있다 — 대기·만료 둘 다 «재발송·취소»(초대 정책서 §4-6) */}
                      {inv.status === 'expired' && (
                        <>
                          {onResendInvite && <Button className="admin-emp-btn is-primary is-sm" onClick={() => onResendInvite(inv.id)}>{labels.invites.resend}</Button>}
                          {onCancelInvite && <Button className="admin-emp-btn is-ghost is-sm admin-emp-danger" onClick={() => onCancelInvite(inv.id)}>{labels.invites.cancel}</Button>}
                        </>
                      )}
                      {inv.status === 'accepted' && <span className="admin-emp-muted" />}
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

/* ── 메인 ───────────────────────────────────────────────── */
/** 필터의 «전체» sentinel. 라벨(`'전체'`)을 값으로 쓰면 로케일을 바꾸는 순간
    「필터 안 걸림」 판정이 깨진다. */
const ALL = 'all';

/* 매니저 배정 여부 필터의 값(PW-300). 사람 id 와 절대 겹치지 않도록 `__`로 감싼다 —
   소비자가 이 값을 URL·저장 상태에 그대로 싣기 때문에(PW-157) 실제 id 와 구분돼야 한다.
   PW-576 으로 스프레드시트 뷰가 폐기되면서 그 파일에 있던 정의를 여기로 옮겼다. */
export const MANAGER_FILTER_ASSIGNED = '__manager_assigned__';
export const MANAGER_FILTER_UNASSIGNED = '__manager_unassigned__';

/* 권한 필터의 값 (PW-693 · 커트 2026-09-22 결정).
   「어드민」·「직원」은 사람마다 저장된 권한 값이라 그대로 쓰고, 「대표」·「조직장」은
   저장 값이 아니라 **판정**이라 `__`로 감싼 특수값으로 둔다 — 소비자가 이 값을 그대로
   서버 반출 조건으로 옮기기 때문에(`employeeExportParams.ts`), 저장 값과 판정이 한눈에
   갈려야 한다. 매니저 필터가 같은 이유로 `__manager_*` 를 쓴다(PW-300 · PW-411).

   🔴 조직장은 권한 값에서 파생하지 않는다 — 정본은 `org_units.headUserId` 하나이고,
   이 뷰에는 `leaderUnitIdsByMember` 로 들어온다. 「매니저 권한이 있으면 조직장」으로
   읽으면 2026-09-10 기획 변경(매니저는 저장 등급이 아니다) 이전으로 되돌아간다. */
export const ROLE_FILTER_CEO = '__role_ceo__';
export const ROLE_FILTER_LEADER = '__role_leader__';

/* ── 보기 전환 «폐기» (PW-576) ─────────────────────────────
   여기에 «목록 / 스프레드시트» 보기 전환(`EmployeesViewSwitch`)이 있었다.
   2026-09-02 정기미팅 §1 (David) 이 스프레드시트 뷰를 폐기해 오갈 곳이 하나뿐이라
   함께 걷었다 — 기획서 `admin-spec.md` §3.8 이 묘비다.
   ⛔ 되살리지 말 것: 세그먼트만 되돌리면 없는 화면을 가리키는 버튼이 된다. */

/**
 * 서버가 접은 상위 경로 행 (PW-404) — 배정 행(`orgUnitIds`) 중 선택(단말)에 없는 것.
 *
 * 서버는 「다른 배정 행의 조상」인 단위를 접어서 내려준다(CSV import 가 본부·부서·팀마다
 * 행을 만들기 때문). 그래서 「선택 2곳」인데 서버가 아는 행은 3개인 상황이 생기고,
 * 화면이 그 한 행을 말하지 않으면 적용해도 지켜지는지 알 방법이 없다.
 *
 * 여기서는 **차집합만** 낸다 — 그중 무엇이 실제로 「유지」인지(= 지금 고른 조직의 조상인지)는
 * 고르는 동안 바뀌므로 팝업이 판정한다.
 */
function retainedOrgIds(member, selectedIds) {
  const rows = Array.isArray(member?.orgUnitIds) ? member.orgUnitIds : [];
  if (rows.length === 0) return [];
  const picked = new Set((selectedIds || []).map(String));
  return rows.map(String).filter((id) => id && !picked.has(id));
}

/**
 * 목록 행의 소속 표기 — 소속을 **전부** 세로로 쌓고, 주 소속에 `주` 배지, 아래에 `겸직 N`.
 *
 * 정본 `admin-spec.md` §3.1 「겸직(중복 소속) 표기」다. 예전에는 주 소속 하나와 `겸직 N`
 * 숫자만 그렸는데, 소속 필터는 겸직까지 매칭하므로(`deptIdsOf`) 「전략기획팀」으로 거른
 * 목록에 UX/UI·B/E팀만 적힌 사람이 섞여 **왜 걸렸는지를 화면에서 복원할 수 없었다**(PW-630).
 * 같은 화면의 스쿼드 필터가 이미 지키는 원칙 — 셀에 안 보이는 값으로 거르지 않는다 — 을
 * 소속 칸에도 적용한 것이다.
 *
 * 행을 복제하지 않는다 — 이 셀만 겸직 수만큼 늘어난다(§3.1).
 *
 * 시트의 소속 셀과 **같은 값**(`depts` / `orgUnitIds`)에서 그린다. 한쪽만 다른 값을
 * 읽으면 두 뷰가 같은 사람을 다르게 그린다(§3.8 「데이터 계약은 두 뷰가 같다」).
 */
/** 소속 칸에 칩으로 그리는 최대 개수 — 넘치면 `+N` 으로 접고 말풍선에 전체를 보인다(org-units §10 L4). */
const LIST_DEPT_CHIP_MAX = 3;

function ListDeptLabel({ member, orgTree, labels, leaderUnitIds }) {
  const legacy = legacyDeptOf(member);
  const list = Array.isArray(member.depts) && member.depts.length > 0
    ? member.depts
    : legacy
      ? [{ name: legacy, isPrimary: true }]
      : [];
  if (list.length === 0) {
    const direct = directLabelOf(member);
    // 개인 직속은 경고 톤이 아니라 회색 글자 · «주» 배지 없음(PW-2927 ③).
    if (direct) return <span className="admin-emp-row-direct" title={direct} data-testid="list-dept-direct">{direct}</span>;
    return <DpStatusBadge className="admin-emp-pill is-amber">{labels.unassignedPill}</DpStatusBadge>;
  }
  const primary = list.find((d) => d.isPrimary) || list[0];
  // 주 소속이 맨 위다 — 서버가 준 순서에 기대면 겸직이 먼저 올 수 있다.
  const stacked = [primary, ...list.filter((d) => d !== primary)];
  const entryOf = (d) => {
    if (d.orgUnitId) return findOrgEntry(orgTree, d.orgUnitId);
    // id 없는 옛 값은 주 소속만 배정 행에서 경로를 복원할 수 있다.
    return d === primary ? primaryOrgEntry(orgTree, member.orgUnitIds) : null;
  };
  const leaders = new Set((leaderUnitIds || []).map(String));
  const shown = stacked.slice(0, LIST_DEPT_CHIP_MAX);
  const hidden = stacked.length - shown.length;
  const pathOf = (d) => entryOf(d)?.pathLabel || d.name;
  return (
    <span className="admin-emp-row-depts" data-testid="list-dept-cell">
      {shown.map((d, i) => (
        <span key={d.orgUnitId ?? `${d.name}-${i}`} className="admin-emp-row-dept">
          <OrgPathLabel entry={entryOf(d)} fallback={d.name} />
          {/* 조직장 표시는 이름 옆이 아니라 그 소속 칩에 — 겸직자는 «A팀 조직장 + B팀 팀원»일 수 있다. */}
          {d.orgUnitId && leaders.has(String(d.orgUnitId)) && (
            <span
              className="admin-emp-row-dept-leader"
              title={labels.leaderOfDept}
              aria-label={labels.leaderOfDept}
              data-testid={`list-dept-leader-${d.orgUnitId}`}
            >
              <IconUser size={12} />
            </span>
          )}
          {d === primary && (
            <DpStatusBadge className="admin-inv-primary-badge">{labels.primaryBadge}</DpStatusBadge>
          )}
        </span>
      ))}
      {hidden > 0 && (
        <Tooltip content={stacked.map(pathOf).join(' · ')}>
          <span className="admin-emp-row-dept-overflow" data-testid="list-dept-more" tabIndex={0}>
            {String(labels.moreDepts).split('{count}').join(String(hidden))}
          </span>
        </Tooltip>
      )}
      {list.length > 1 && (
        <span className="admin-emp-row-dept-more">
          {String(labels.concurrentCount).split('{count}').join(String(list.length - 1))}
        </span>
      )}
    </span>
  );
}

/* ── 목록 뷰 ─────────────────────────────────────────────
   정본 `admin-spec.md §3.1` 의 **표**다. `#104` 가 지운 뒤 PW-373 이 카드-행으로
   되살렸는데, 카드-행에는 「열」 이라는 개념이 없어 ⚙ 컬럼 표시 설정·명부 내보내기
   열 1:1·필터 축이 함께 빌 수밖에 없었다(PW-400). 그래서 표로 되돌린다.

   시각은 새로 만들지 않는다 — 기존 `.admin-emp-*` 토큰과 Pretendard 를 그대로 쓰고,
   mono 는 페이지 카운터에만 남긴다. 어드민 화면이라 디자이너 선행 없이 진행한다
   (CLAUDE.md 「어드민 화면은 예외」). */

/**
 * 선택 열(⚙) 카탈로그 — **저장 값이 있는 열만** 넣는다.
 *
 * 🔴 정본 시안에는 FTE·담당 HRBP·근무 일정처럼 이 코드베이스에 저장 컬럼이 아직 없는
 *    열이 함께 있다. 없는 필드로 열·필터를 만들면 늘 비어 있는 칸이 생기고, 그건
 *    「이 회사는 안 쓰는 값」 과 구분되지 않는다(E6 — 없는 필드는 열도 필터도 만들지
 *    않는다). 컬럼이 생기는 티켓에서 여기 한 줄씩 는다.
 *
 * `optionalField` 가 붙은 열은 **워크스페이스가 켠 회사에서만** 후보가 된다(PW-502).
 * 저장 컬럼은 있지만 그 회사가 「우리는 안 쓴다」고 정한 열이라, ⚙ 메뉴에 남겨 두면
 * 켤 수 없는 항목을 보여주게 된다(§1-3-a M8).
 */
/** 안 받았을 때의 기본 — 선택 적용 항목이 하나도 안 켜진 상태. 모듈 상수라 매 렌더
 *  새 객체가 되지 않는다. */
const NO_OPTIONAL_FIELDS = {};

const LIST_OPTIONAL_COLS = [
  { id: 'employeeCode', width: 100 },
  /** 주 법인 — 법인이 둘 이상인 회사만 · 기본 숨김(pivit-work PW-3940 · admin-spec §3.2-F «목록 열») */
  { id: 'legalEntity', width: 120 },
  /* 닉네임은 여기 없다 — 더 켜는 직원 필드(`extraCols` · admin-spec §3.1-I)로 온다. 고치는 자리는 편집 패널 › 기본 정보뿐이다(PW-2028). */
  { id: 'displayName', width: 130 },
  { id: 'phone', width: 130 },
  /** 직종 — 근로 형태 대분류(사무직·연구직). 선택 적용 항목이고 인사 분류의
   *  꼭대기라 ⚙ 목록에서도 직군 쪽 덩어리 앞이다(PW-502 · PW-547). */
  { id: 'jobCategory', width: 100, optionalField: 'job_category' },
  /** 직위 — 국내식 호칭(과장). 직급(`jobLevel` = Senior)과 별개 축이다(PW-400).
   *  ② 덩어리에서 직급 뒤·직함 앞이다(PW-547). */
  { id: 'jobRank', width: 90 },
  /** 직함 — 명함용 대외 명칭(전무). 직급·직위와 세 축 모두 별개다(PW-502). */
  { id: 'businessTitle', width: 110, optionalField: 'business_title' },
  /** FTE — 풀타임 환산 비율 %. 고용형태와 다른 축이다(PW-481 · §1-3-g 32번). */
  { id: 'ftePercent', width: 96 },
  /** 근무 위치 3층 — 국가 > 도시 > 빌딩(PW-503). 시트 뷰와 같은 세 열이다. */
  { id: 'workCountry', width: 136 },
  { id: 'workLocation', width: 136 },
  { id: 'workBuilding', width: 120 },
  /** 근무 일정 — 고용형태 뒤(13종 정본표). */
  { id: 'workSchedule', width: 110 },
  /** 출근 시간(최근) — 근무 일정 뒤 · 기본 숨김 · 출퇴근 상품이 켜진 회사만(pivit-work PW-3747 · admin-spec §3.1-A «PW-3747» · TC-ADM-835 5).
   *  값은 앱이 행에 싣는 `clockInLast`(«YYYY-MM-DD HH:mm») — 내보내기 같은 열과 같은 글자다. */
  { id: 'clockInLast', width: 200 },
  /** 스쿼드 리드·담당 HRBP·영문명 — 매니저 뒤 차례로(13종 정본표). 스쿼드 리드는 그 사람이 속한 스쿼드의 리드다. */
  { id: 'squadLead', width: 130 },
  { id: 'hrbp', width: 120 },
  { id: 'nameEn', width: 130 },
  /** 내부 추천인 — 영문명 뒤 · 기본 숨김(pivit-work PW-3618 · admin-spec §3.1 «[L] 2026-12-05»). */
  { id: 'referrer', width: 120 },
  { id: 'terminationDate', width: 110 },
  { id: 'education', width: 120 },
  /** 확정등급 — 입사일 뒤, 기본 숨김(평가 결과 노출을 막는다). 앱은 어드민에게만 값을 싣는다. */
  { id: 'finalGrade', width: 100 },
  /** 연봉(T3) — 기본 숨김. 켤 수 있는 사람도 `canViewSalary` 로 한 번 더 걸린다. */
  { id: 'salary', width: 120 },
];

/**
 * ⚙ 기본값 — `admin-spec.md §3.1` 「⚙ 선택 컬럼 13종 정본표」(PW-401)를 따른다.
 *
 * 정본표의 11종은 켜고 **확정등급·연봉은 숨긴다**(평가 결과 노출·반출 사고). 정본표에 없는 열
 * (표시 이름·전화번호·빌딩·퇴사일·학력)은 ⚙ 에서 켤 수 있게 남기되 기본은 끈다.
 * 닉네임은 목록 열이 아니라 반출 열이라고 정본표가 따로 적어, ⚙ 후보에서도 뺐다(PW-2028).
 */
const LIST_DEFAULT_ON_OPT_COLS = new Set([
  'employeeCode', 'jobCategory', 'jobRank', 'businessTitle', 'workSchedule',
  'workCountry', 'workLocation', 'ftePercent', 'squadLead', 'hrbp', 'nameEn',
]);
const LIST_DEFAULT_OPT_COLS = Object.fromEntries(
  LIST_OPTIONAL_COLS.map((c) => [c.id, LIST_DEFAULT_ON_OPT_COLS.has(c.id)]),
);

/** 필터의 «전체» sentinel. 🔴 라벨(`'전체'`)을 쓰면 로케일을 바꾸는 순간 판정이 깨진다. */
const LIST_ALL = ALL;

/**
 * 거르기의 «값 없음» sentinel — 칸이 비어 표에 «—»로 보이는 사람만 (PW-3299 · admin-spec §3.1-G-2 «셋째 회차»).
 * 소비자는 이 글자 그대로 서버에 보낸다(서버 `FILTER_EMPTY` 와 같은 값). 소속 · 매니저의 빈 값은 종전 «미배정»이라 이 값을 쓰지 않는다.
 */
export const LIST_EMPTY = '__empty__';

/** 칸이 빈 값인가 — null · undefined · 공백만. 0(FTE 0%)은 값이 있다. */
function isBlankValue(v) {
  return v === null || v === undefined || String(v).trim() === '';
}

/**
 * 값 하나로 거르는 열(`valueAxes` 의 한 줄)이 값 `v` 로 이 사람을 남기는가 — «전체»면 늘, «값 없음»이면 칸이 빈 사람.
 * 열 줄은 `get`(칸 값) 또는 `isEmpty` · `matches`(스쿼드처럼 값이 목록인 열)를 든다.
 */
function axisPasses(ax, m, v = ax.value) {
  if (v === LIST_ALL) return true;
  if (v === LIST_EMPTY) return ax.isEmpty ? ax.isEmpty(m) : isBlankValue(ax.get(m));
  return ax.matches ? ax.matches(m, v) : ax.get(m) === v;
}

/**
 * 재직 상태 4종과 그 순서 (`admin-spec.md §3.2.1`).
 *
 * 편집 패널의 라디오와 「상태 일괄 변경」 창이 **이 하나를 함께 쓴다** — 목록이 둘로
 * 갈리면 한쪽에서만 고를 수 있는 상태가 생긴다. `pending`·`other` 는 여기 없다:
 * 가입 대기는 초대 관리 탭 몫이고(§3.2.1), `other` 는 데이터 정리 대상이라 사람이
 * 골라 넣을 값이 아니다.
 */
const STATUS_ORDER = ['active', 'probation', 'on_leave', 'terminated'];
/** 일괄 상태 변경의 선택지 — 퇴사는 퇴사 처리 화면에서만 한다(PW-1081). */
const BULK_STATUS_ORDER = STATUS_ORDER.filter((k) => k !== 'terminated');

/**
 * 재직 상태 고르기 — 편집 창과 일괄 상태 변경 창이 같이 쓴다. 공용 라디오(카드 모양)에
 * 상태별 색만 얹는다(`admin-emp-status-option is-<상태>` · admin.css). 전에는 두 곳이 같은
 * 동그라미를 각자 그렸다 (PW-1012).
 */
function StatusRadios({
  order, value, onPick, name, disabled = false, disabledKeys = [], labels, ariaLabel, testIdOf,
}) {
  return (
    <FormField group className="admin-emp-status-options" aria-label={ariaLabel}>
      {order.map((key) => (
        <Radio
          key={key}
          variant="card"
          className={`admin-emp-status-option is-${key.replace('_', '-')}`}
          name={name}
          value={key}
          checked={value === key}
          disabled={disabled || disabledKeys.includes(key)}
          onChange={() => onPick(key)}
          label={labels.status[key]}
          data-testid={testIdOf?.(key)}
        />
      ))}
    </FormField>
  );
}

/**
 * 좌석을 차지하는 사람만 센다 — 서버 `member-status.ts` 의 `isBillableSeat` 와 같은
 * 기준이다(재직만). 휴직·수습·대기는 명부에는 있지만 좌석은 소모하지 않으므로,
 * 그들을 퇴사 처리해도 줄어드는 좌석은 0 이다. 두 기준이 갈리면 화면이 말한 숫자와
 * 다음 청구서가 어긋난다.
 *
 * **판정은 호스트가 한다**(PW-1056) — 호스트가 줄마다 `holdsSeat` 를 넘기면 그 값을
 * 센다. 서버는 계정이 비활성인 사람도 좌석에서 빼는데 이 캔버스는 재직상태만 봐서,
 * 비활성 계정을 섞어 고르면 줄어드는 좌석을 더 많게 말했다. 값이 없을 때(데모)만
 * 재직상태로 센다.
 */
function holdsSeat(m) {
  if (typeof m.holdsSeat === 'boolean') return m.holdsSeat;
  return m.isActive !== false && m.employmentStatus === 'active';
}

function seatsHeldBy(rows) {
  return rows.filter(holdsSeat).length;
}

/**
 * 「이미 구성원」(초대 V5)인가 — **판정은 호스트가 한다**(PW-1056). 호스트가 줄마다
 * `employed` 를 넘기면 그 값을 쓴다. 서버는 퇴사자와 **계정이 비활성인 사람**을 둘 다
 * 다시 초대할 수 있게 받는데, 이 캔버스는 퇴사만 빼서 비활성 계정의 이메일을 화면에서
 * 막았다. 값이 없을 때(데모)만 서버와 같은 조건으로 거른다.
 */
function isEmployedRow(m) {
  if (typeof m.employed === 'boolean') return m.employed;
  return m.isActive !== false && m.employmentStatus !== 'terminated';
}

/**
 * 이 사람에게 초대를 (다시) 보낼 수 있나 — **판정은 호스트가 한다**(PW-1331). 호스트가 줄마다
 * `inviteBlock` 을 넘긴다: `null` = 아직 가입 안 함(보낼 수 있다) · `'joined'` = 이미 가입 ·
 * `'terminated'` = 퇴사. 값이 없으면(데모·옛 호스트) 종전대로 재직이면 「이미 구성원」으로 본다.
 */
function inviteBlockOf(m) {
  if (m.inviteBlock !== undefined) return m.inviteBlock;
  return isEmployedRow(m) ? 'joined' : null;
}
const emailsWhere = (members, pred) => members.filter(pred).map((m) => m.email).filter(Boolean);

/**
 * 구성원 탭 목록에 세우는 사람인가 — 가입 대기(`pending`)는 탭 C(초대 관리) 소관이라
 * 빠진다(§3.2.1 · PW-422). 🔴 목록·탭 숫자·명부 내보내기 ③「전체 구성원」 인원이 **이 한
 * 판정**을 같이 쓴다. 따로 세면 목록 272명·탭 275·③ 275명처럼 숫자가 갈리고, 창에 적힌
 * 인원과 받은 파일 줄 수가 어긋난다(PW-1126).
 */
/** 재직상태 거르기 값 «재직 중»(재직 · 수습 · 휴직 · pivit-work PW-3628). 목록 · 탭 숫자 · 내보내기가 같이 쓴다.
    «재직»은 호스트 판정(`isEmployedRow` — 퇴사와 계정이 꺼진 사람을 뺀다)이다. 호스트 합계 줄 «재직 N명» · 서버 인원 수 · 조직도 머리가
    같은 판정이라, 여기만 재직상태로 가르면 계정이 꺼진 채 재직으로 남은 사람(옛 데이터)만큼 숫자가 어긋난다(dev 1044 ↔ 1042). */
const STATUS_WORKING = 'working';
function statusPasses(status, m) {
  if (status === 'all') return true;
  if (status === STATUS_WORKING) return isEmployedRow(m);
  return m.employmentStatus === status;
}

function isListedMember(m) {
  return m.employmentStatus !== 'pending';
}

/** 결측 칸 — 값이 없는 칸은 대시 없이 공란(pivit-work PW-3476 · 기획 11-30 «빈 값은 공란»). 자리 표시만 남긴다. */
function Dash() {
  return <span className="admin-emp-cell-dash" aria-hidden="true" />;
}

/* 잘린 글을 위로 알리는 자리 — 칸에 이미 말풍선(«고치는 곳» 등)이 있으면 글 칸이 제 말풍선을 따로 달지 않고
   그 말풍선에 전체 글자를 함께 싣는다. 둘이 겹쳐 뜨지 않게. */
const ClipReportContext = createContext(null);

/**
 * 잘린 칸 말풍선의 최대 폭 — 전체 글자가 한 줄에 들게 칸 글 폭 + 말풍선 좌우 안쪽 여백(8+8)까지 넓힌다.
 * 기본 280px 에 두면 긴 이메일이 «example- / company.co.kr» 처럼 «-» 에서 두 줄로 꺾였다(PW-2917 11-18).
 * 칸 글(13px)이 말풍선 글(12px)보다 커서 이 폭이면 남는다. 화면보다 길면 화면 폭(양옆 8px)에서 꺾는다.
 */
const CLIP_TIP_PAD = 16;
const CLIP_TIP_BASE = 280;
function clipTipWidth(textWidth) {
  const want = Math.ceil(textWidth) + CLIP_TIP_PAD + 2;
  const room = typeof window === 'undefined' ? want : window.innerWidth - 2 * TOOLTIP_MARGIN;
  const width = Math.min(want, room);
  return width > CLIP_TIP_BASE ? width : undefined;
}

/**
 * 표 칸 글 — 한 줄로 두고 넘치면 «…», 잘렸을 때만 마우스를 올리면 전체 글자 (PW-2917).
 * 명단 표 칸(td)의 «…» 규칙은 칸 바로 안의 글에만 닿는다. 표에서 고칠 수 있는 칸은 글을 상자로 한 번 더
 * 싸므로 글 자체가 자기 폭에서 줄인다(`.admin-emp-cell-clip`). 열 폭은 고정이라 값이 바뀔 때만 다시 잰다.
 */
function TextCell({ value, className, suffix }) {
  const ref = useRef(null);
  const report = useContext(ClipReportContext);
  const [cut, setCut] = useState(false);
  const [tipWidth, setTipWidth] = useState(undefined);
  const measure = () => {
    const el = ref.current;
    const next = !!el && el.scrollWidth > el.clientWidth + 1;
    const width = next ? clipTipWidth(el.scrollWidth) : undefined;
    setCut(next);
    setTipWidth(width);
    if (report) report(next ? { text: `${value}${suffix || ''}`, width } : null);
  };
  // 마우스를 올릴 때도 다시 잰다 — 칸에 값을 넣고 Enter 친 순간은 칸이 아직 열린 모양(가로로 늘어나는 상자)이라
  // 그때 잰 «안 잘림»이 남는다. 말풍선은 늘 달아 두고 안 잘렸으면 열지 않는다(open=false).
  useLayoutEffect(measure, [value, suffix, report]);
  if (!value) return <Dash />;
  const text = (
    <span ref={ref} onMouseEnter={measure} className={['admin-emp-cell-text', 'admin-emp-cell-clip', className].filter(Boolean).join(' ')}>
      {value}
      {/* 값 뒤 꺼진 상태 표시(«· 퇴사» — pivit-work PW-3618) — 값과 한 줄로 잘리고 말풍선엔 함께 실린다 */}
      {suffix ? <span className="admin-emp-referrer-off">{suffix}</span> : null}
    </span>
  );
  if (report) return text;
  return <Tooltip content={`${value}${suffix || ''}`} open={cut ? undefined : false} maxWidth={tipWidth}>{text}</Tooltip>;
}

/**
 * 내부 추천인 칸 (pivit-work PW-3618 · admin-spec §3.2.2 «명부 표 열») — 이름 · 비면 «—» · 퇴사한 추천인은 «{이름} · 퇴사»
 * («· 퇴사» 회색) · 지워진 계정은 «알 수 없는 구성원»(회색). 행의 `referrerName` · `referrerResigned` 는 소비자가 채운다.
 */
function ReferrerCell({ m, labels }) {
  if (!m.referrerId) return <Dash />;
  if (!m.referrerName) return <TextCell value={labels.referrerUnknown} className="admin-emp-referrer-off" />;
  return <TextCell value={m.referrerName} suffix={m.referrerResigned ? labels.referrerResigned : ''} />;
}

/**
 * 더 켠 직원 필드 칸 (pivit-work PW-4306 · admin-spec §3.1-I) — 보기만 한다. 아직 안 왔으면 회색 자리 표시(빈칸이면 값이
 * 없는 것으로 읽는다), 값이 없으면 빈칸, 퇴직 처리로 따로 보관한 칸은 비우고 말풍선으로 알린다.
 */
function ExtraCell({ colId, value, labels }) {
  const L = labels.listCols;
  if (!value) return <Skeleton height={14} role="img" aria-label={L.extraLoading} data-testid="employees-extra-loading" />;
  if (value.separated) {
    return <Tooltip content={L.separatedTip}><span className="admin-emp-cell-blank" role="img" aria-label={L.separatedTip} /></Tooltip>;
  }
  if (!value.text) return null;
  const masked = L.maskedTips[colId];
  return masked
    ? <Tooltip content={masked}><span className="admin-emp-cell-text">{value.text}</span></Tooltip>
    : <TextCell value={value.text} />;
}

/** 말풍선이 이미 있는 칸 — 안의 글이 잘렸으면 전체 글자를 첫 줄에, 칸 말풍선을 다음 줄에 둔다. */
function CellTip({ tip, children }) {
  const [clipped, setClipped] = useState(null);
  return (
    <ClipReportContext.Provider value={setClipped}>
      <Tooltip content={[clipped?.text, tip].filter(Boolean).join('\n')} maxWidth={clipped?.width}>{children}</Tooltip>
    </ClipReportContext.Provider>
  );
}

/**
 * 직렬·직무 칸 — 위 칸과의 조합이 연결표에 없으면 값 옆에 amber 경고와 말풍선을 붙인다
 * (admin-spec §3.1 「미등록 조합 배지」). 값은 그대로 두고 행을 숨기거나 고치지 않는다.
 * 연결표를 못 받았으면(빈 매핑) 판정하지 않는다 — `isValidPair` 규칙 그대로.
 * 위 칸이 비었으면 그 칸 쪽 문제라 여기서는 경고하지 않는다.
 * `parentLabel` 은 말풍선에 쓸 위 칸 글자다(미분류 `unassigned` → «미분류»). 판정은 `parent` 저장 값으로 한다.
 */
function AxisPairCell({ value, parent, parentLabel, map, labels, testId }) {
  if (!value) return <Dash />;
  const bad = !!parent && !isValidPair(map, parent, value);
  if (!bad) return <TextCell value={value} />;
  const tip = fill(labels.unregisteredPair, { pair: `${parentLabel || parent} · ${value}` });
  return (
    <span className="admin-emp-cell-text admin-emp-cell-unregistered">
      {value}
      <Tooltip content={tip}>
        <span className="admin-emp-unregistered-mark" data-testid={testId} aria-label={tip} tabIndex={0}>
          <IconAlert size={13} />
        </span>
      </Tooltip>
    </span>
  );
}

/** 유니크 값 → FilterDropdown 선택지. 값이 없는 필드는 「전체」 하나만 남는다. */
/** 고르기 목록의 글자를 화면 이름으로 — 거르는 값(id)은 저장값 그대로다(pivit-work 정책서 E9 · 이름만 바꾼 선택지). */
function labeledOptions(options, valueLabels, key) {
  const names = valueLabels && valueLabels[key];
  if (!names) return options;
  return options.map((o) => (o.id === LIST_ALL ? o : { ...o, label: names[o.id] || o.label }));
}

function optionsOf(members, pick, allLabel) {
  const seen = new Set();
  for (const m of members) {
    const v = pick(m);
    if (v) seen.add(v);
  }
  return [
    { id: LIST_ALL, label: allLabel },
    ...[...seen].sort((a, b) => a.localeCompare(b, 'ko')).map((v) => ({ id: v, label: v })),
  ];
}

/**
 * ⚙ 컬럼 표시 설정.
 *
 * 어떤 열을 켜 둘지는 「이 사람이 이 화면을 어떻게 쓰는가」 라서, 상태를 캔버스가
 * 들고 있으면 화면을 떠나는 순간 사라진다. `value`/`onChange` 로 소비자가 들고
 * 있게 하고(=새로고침 후에도 남는다), 미주입이면 내부 상태로 폴백한다.
 */
/**
 * 「일괄 처리 (N)」 드롭다운 — 기획 §3.1 상단 액션 바 (PW-608).
 *
 * 필터 칩(`FilterDropdown`)과 **같은 셸**을 쓴다. 툴바에 두 종류의 드롭다운이 나란히
 * 서면 어느 쪽이 값을 고르는 것이고 어느 쪽이 일을 시키는 것인지 모양으로 구분되지
 * 않는다 — 그래서 셸은 같게 두고 `is-active`(브랜드 색)로 «지금 고른 사람이 있다»만
 * 말한다. 시안(`admin-app.jsx`)이 이 칸을 강조색 알약으로 그린 것과 같은 뜻이다.
 *
 * 🔴 `items` 가 비면 **드롭다운 자체를 렌더하지 않는다.** 권한이 없거나 처리를 주입하지
 * 않으면 항목이 0개가 되는데, 그때 트리거만 남으면 눌러도 아무것도 없는 버튼이 된다.
 *
 * 이 카드가 세우는 항목은 「소속 일괄 추가」 하나다 — 나머지 3종(매니저 일괄 배정 ·
 * 상태 일괄 변경 · 일괄 비활성화)은 PW-610 이 이 배열에 더한다.
 */
function BulkMenu({ count, items, labels, blockedReason = null }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);
  useDismissLayer(() => setOpen(false), ref, null, open);
  /* 고른 사람이 0명이 되면 이 컴포넌트가 통째로 사라진다 — 열려 있던 메뉴도 `open`
     상태와 함께 버려지므로 따로 닫아 줄 필요가 없다. */
  if (count === 0 || items.length === 0) return null;
  /* 표에서 고친 칸이 저장 전이면 드롭다운을 통째로 끈다 (PW-1333 · admin-spec §3.1-G «같은 사람을 다른 길로»).
     두 길이 같은 값을 고치면 나중에 저장한 쪽이 앞의 것을 조용히 덮어쓴다. 꺼진 이유는 말풍선으로. */
  if (blockedReason) {
    return (
      <Tooltip content={blockedReason}>
        <div className="admin-emp-select is-right is-active">
          <button
            type="button"
            className="admin-emp-select-trigger"
            disabled
            aria-disabled
            data-testid="employees-list-bulk-trigger"
          >
            <span className="admin-emp-select-value">{fill(labels.listBulk.trigger, { count })}</span>
            <span className="admin-emp-select-chevron"><IconChevronDown size={13} /></span>
          </button>
        </div>
      </Tooltip>
    );
  }
  return (
    <div ref={ref} className={`admin-emp-select is-right is-active${open ? ' is-open' : ''}`}>
      <button
        type="button"
        className="admin-emp-select-trigger"
        aria-haspopup="menu"
        aria-expanded={open}
        data-testid="employees-list-bulk-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <span className="admin-emp-select-value">{fill(labels.listBulk.trigger, { count })}</span>
        <span className="admin-emp-select-chevron"><IconChevronDown size={13} /></span>
      </button>
      {open && (
        <div className="admin-emp-select-menu" role="menu" data-testid="employees-list-bulk-menu">
          {items.map((it) => (
            <Fragment key={it.id}>
              {/* 파괴적인 항목은 구분선 아래 빨간 글씨 (PW-1351) — 손이 미끄러져 눌리는 자리에 두지 않는다. */}
              {it.danger && <div className="admin-emp-select-divider" role="separator" />}
              <button
                type="button"
                role="menuitem"
                className={`admin-emp-select-item${it.danger ? ' is-danger' : ''}`}
                data-testid={`employees-list-bulk-${it.id}`}
                /* 막힌 항목도 메뉴에 남긴다 — 사라지면 «왜 없지» 를 알 길이 없다. 안내(`hint`)가
                   그 이유를 바로 아래 줄에 적는다 (PW-1330). */
                disabled={it.disabled}
                aria-disabled={it.disabled || undefined}
                onClick={() => { if (it.disabled) return; setOpen(false); it.onPick(); }}
              >
                <span className="admin-emp-select-item-label">{it.label}</span>
                {it.hint && (
                  <span className="admin-emp-select-item-sub" data-testid={`employees-list-bulk-${it.id}-hint`}>
                    {it.hint}
                  </span>
                )}
              </button>
            </Fragment>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 일괄 처리 창 셋의 공통 껍데기 (PW-610).
 *
 * 공용 창 틀(ModalShell · PW-836)로 그린다 — body 직속 포털이라 앱 크롬(사이드바 z:100)
 * 위에 뜨고 조상의 `overflow: hidden` 에도 안 잘린다(종전 `admin-notif-modal-root` 래퍼가
 * 하던 일). 창 이름표(testId)는 카드에 붙는다 — 본문·버튼 줄이 모두 그 안에 있다.
 */
function BulkActionModal({ testId, title, subtitle, children, footer, onClose, closeLabel, busy = false }) {
  return (
    <ModalShell
      title={title}
      description={subtitle}
      titleId={`${testId}-title`}
      closeLabel={closeLabel}
      onClose={onClose}
      zIndex={1000}
      className="adm-shell"
      testId={testId}
      footer={footer}
      /* 기다리는 동안 ✕ 를 흐리게 잠근다(pivit-work PW-3245) — [취소]와 같이 «지금은 닫을 수 없다»가 보이게 */
      busy={busy}
    >
      {children}
    </ModalShell>
  );
}

/* «상태 일괄 변경» 세 창의 거절 줄 (pivit-work PW-3245 · admin-spec §3.1 «부분 실패 원칙»).
   창을 닫지 않고 창 안에 남긴다 — 같은 메뉴 «소속 일괄 이동» 창(`org-move-failure`)과 같은 모양 · 같은 규칙.
   `failure` 는 부르는 쪽이 `onApply` 의 돌려준 값으로 준다:
     { lines: ['{이름}님은 바꾸지 못했어요 — {사유}', …] } — 사람마다 거절(일부만 거절이면 성공한 사람은 이미 바뀌었다)
     { message } — 요청 전체가 업무 거절
     { retry: true } — 연결 끊김 · 서버 오류: 아무도 안 바뀌었다 · 고른 값 그대로 [다시 시도] */
function BulkStatusFailure({ failure, L, busy, onRetry, testId }) {
  if (!failure) return null;
  return (
    <AdminNotice tone="error" testId={testId} role="alert" className="admin-emp-bulk-failure">
      {failure.lines && failure.lines.map((line, i) => (
        <span key={i} className="admin-emp-bulk-failure-line" data-testid={`${testId}-line`}>{line}</span>
      ))}
      {!failure.lines && failure.message}
      {!failure.lines && !failure.message && failure.retry && (
        <>
          {L.statusRetryError}{' '}
          {/* 쓰기를 다시 보내는 버튼이라 공용 Button — 모양은 «소속 일괄 이동» [다시 옮기기] 글자 버튼 그대로 */}
          <Button className="admin-snap-hist-detaillink admin-snap-hist-cancel" disabled={busy}
            data-testid={`${testId}-retry`} onClick={onRetry}>{L.statusRetry}</Button>
        </>
      )}
    </AdminNotice>
  );
}

/** `onApply` 가 돌려준 값에서 거절만 꺼낸다 — 값이 없거나 `failure` 가 없으면 성공(창을 닫는다). */
function bulkFailureOf(result) {
  return result && typeof result === 'object' && result.failure ? result.failure : null;
}

/**
 * 「매니저 일괄 배정」 창 (PW-610 · 기획 §3.1 → §3.3 과 같은 플로우).
 *
 * 탭 B(미배정 관리)의 일괄 배정과 **같은 후보 계약**을 쓴다 — 후보 목록도 조직장 경로
 * 병기(`leadLabel`)도 소비자가 만들어 넘긴 것 그대로다. 캔버스가 배정 규칙을 갖고
 * 있으면 서버 규칙과 갈리는 순간 화면이 거짓말을 한다.
 *
 * 두 가지를 여기서 뺀다:
 *   · **고른 사람** — 자기 자신을 상급자로 둘 수 없다(서버도 거절한다).
 *   · **대표(CEO)** — 상급자를 가질 수 없다(§3.3 · 서버 `target_is_ceo`).
 *     조용히 빼지 않고 **몇 명이 빠지는지** 적는다. 안 적으면 「3명 배정」 을 눌렀는데
 *     2명만 바뀐 이유를 아무도 모른다.
 *
 * 「매니저 없음」 선택지는 두지 않는다(§3.3) — 이 창은 배정만 한다.
 */
function BulkManagerModal({ selectedRows, candidates, labels, onClose, onApply }) {
  const [q, setQ] = useState('');
  const L = labels.listBulk;
  const targets = selectedRows.filter((m) => !m.isCeo);
  const ceoCount = selectedRows.length - targets.length;
  const pickedIds = new Set(selectedRows.map((m) => m.id));
  const ql = q.trim().toLowerCase();
  const pool = candidates.filter((c) => !pickedIds.has(c.id));
  // 조직 경로로도 찾게 한다 — 「인사팀 팀장이 누구였더라」 가 실제 배정 경로다.
  const shown = ql
    ? pool.filter(
      (c) => (c.label || '').toLowerCase().includes(ql)
        || (c.leadLabel || '').toLowerCase().includes(ql),
    )
    : pool;

  return (
    <BulkActionModal
      testId="employees-list-bulk-manager-modal"
      title={L.managerAssign}
      subtitle={fill(L.orgAppendSubtitle, { count: selectedRows.length })}
      onClose={onClose}
      closeLabel={L.close}
      footer={(
        <button type="button" className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={onClose}
          data-testid="employees-list-bulk-manager-cancel">{L.cancel}</button>
      )}
    >
      {ceoCount > 0 && (
        <p className="admin-emp-reason-lead" data-testid="employees-list-bulk-manager-ceo-note">
          {fill(L.managerCeoExcluded, { count: ceoCount })}
        </p>
      )}
      {targets.length === 0 ? (
        <div className="admin-emp-select-empty" data-testid="employees-list-bulk-manager-empty">
          {L.managerAllCeo}
        </div>
      ) : (
        <>
          <input
            type="text"
            className="admin-emp-select-search"
            value={q}
            autoFocus
            placeholder={labels.unassigned.managerSearch}
            aria-label={labels.unassigned.managerSearch}
            onChange={(e) => setQ(e.target.value)}
          />
          {shown.length === 0 ? (
            <div className="admin-emp-select-empty">{labels.unassigned.managerNoCandidate}</div>
          ) : (
            <div className="admin-emp-select-menu is-inline" role="listbox">
              {shown.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="option"
                  aria-selected="false"
                  className="admin-emp-select-item"
                  data-testid={`employees-list-bulk-manager-option-${c.id}`}
                  onClick={() => { onClose(); onApply(targets.map((m) => m.id), c.id); }}
                >
                  <span className="admin-emp-select-item-label">{c.label}</span>
                  {c.leadLabel && (
                    <span className="admin-emp-select-item-sub">
                      <IconUser size={11} />{c.leadLabel}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </>
      )}
    </BulkActionModal>
  );
}

/**
 * 「상태 일괄 변경」 창 (PW-610 · 기획 §3.1 → §3.2.1 의 4종).
 *
 * 상태 **하나만** 바꾼다. 수습 종료일·휴직 시작/종료일·퇴사일을 받는 칸은 두지 않는다 —
 * 그 날짜들은 사람마다 다르고 §3.2.1 이 **편집 패널의 항목**으로 정해 뒀다. 여러 명에게
 * 같은 휴직 시작일을 물리는 칸은 기획서가 정한 적이 없다.
 *
 * 「퇴사」 는 선택지에 없다(PW-1081) — 퇴사는 데이터 처분을 함께 정하는 퇴사 처리 화면
 * (목록 ⋯ › 비활성화)에서만 한다. 재직 상태만 퇴사로 바꾸는 길을 두면 처분 없이 퇴사자가 생긴다.
 */
function BulkStatusModal({ selectedRows, labels, onClose, onApply }) {
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const L = labels.listBulk;
  /* [바꾸기] 는 응답이 올 때까지 창을 연 채 기다린다(pivit-work PW-3245) — 종전엔 누르자마자 닫혀 기다리는 표시가 없었고,
     «일괄 처리»가 켜진 채라 같은 변경을 다시 보낼 수 있었다. 다음 창(사유 · 휴직)으로 넘어가거나 다 바뀌면 닫는다. */
  async function submit() {
    if (!picked || busy) return;
    setBusy(true);
    setFailure(null);
    let next = null;
    try {
      next = bulkFailureOf(await onApply(selectedRows.map((m) => m.id), picked));
    } finally {
      setBusy(false);
    }
    if (next) setFailure(next);
    else onClose();
  }

  return (
    <BulkActionModal
      testId="employees-list-bulk-status-modal"
      busy={busy}
      title={L.statusChange}
      subtitle={fill(L.orgAppendSubtitle, { count: selectedRows.length })}
      onClose={busy ? () => {} : onClose}
      closeLabel={L.close}
      footer={(
        <>
          {/* 같은 메뉴 사유 창과 같은 창 아래 버튼 — 공용 Button 에 그 모양 클래스를 넘긴다(기다리는 표시 `pending`) */}
          {/* 기다리는 동안 닫으면 응답 뒤 같은 변경을 다시 보낼 수 있다 — 응답이 올 때까지 [취소] · ✕ 를 막는다(PW-3245 리뷰) */}
          <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={onClose} disabled={busy}
            data-testid="employees-list-bulk-status-cancel">{L.cancel}</Button>
          <Button
            className="tl-group-modal-btn tl-group-modal-btn-primary"
            disabled={!picked}
            pending={busy}
            pendingLabel={L.statusPending}
            data-testid="employees-list-bulk-status-apply"
            onClick={submit}
          >
            {L.apply}
          </Button>
        </>
      )}
    >
      <StatusRadios
        order={BULK_STATUS_ORDER}
        value={picked}
        onPick={(v) => { setPicked(v); setFailure(null); }}
        disabled={busy}
        name="bulkEmploymentStatus"
        labels={labels}
        testIdOf={(key) => `employees-list-bulk-status-${key}`}
      />
      <BulkStatusFailure failure={failure} L={L} busy={busy} onRetry={submit}
        testId="employees-list-bulk-status-failure" />
    </BulkActionModal>
  );
}

/**
 * 「일괄 비활성화」 확인 창 (PW-610 · 기획 §3.1 · §3.7).
 *
 * 되돌리기 어려운 조작이라 바로 적용하지 않는다. 창은 **몇 명이 퇴사 처리되는지**와
 * **좌석이 몇 개 줄어드는지**를 함께 적는다 — 둘은 같은 수가 아니다(이미 퇴사·휴직인
 * 사람은 좌석을 차지하지 않는다).
 *
 * 금액은 적지 않는다 — 청구액은 서버 재계산값만 쓴다(§3.7-B ④).
 */
/**
 * 「상태 일괄 변경 → 휴직」 창 (pivit-work PW-2520 · admin-spec §3.1 «상태 일괄 변경 → 휴직»).
 *
 * 휴직 시작일(필수 · 기본값 없음) · 종료일(선택) · 사유(휴가 메뉴가 켜진 회사는 필수)를 받는다. 세 값은 대상 모두에게 같게
 * 들어가고 지난 휴직의 값을 덮는다. 누구를 건너뛰는지(이미 휴직 · 퇴사자 · 휴직 예정)는 부르는 쪽이 서버에 물어 `split` 으로
 * 넘긴다 — 휴직 예정 발령은 목록 행에 없는 값이라 캔버스가 셀 수 없다. 시작일 기본값을 두지 않는 것은 «지난주부터 휴직»
 * 같은 경우가 오늘로 그냥 지나가지 않게 하려는 것이다(§3.1 «시작일에 기본값을 두지 않는 이유»).
 */
function BulkLeaveModal({ split, labels, leaveAddon, today, onClose, onApply }) {
  const L = labels.listBulk;
  const P = labels.panel;
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  const endBad = Boolean(start && end && end < start);
  const disabled = busy || !start || endBad || (Boolean(leaveAddon) && !reason);
  const skips = [
    split.onLeave > 0 && fill(L.leaveSkipOnLeave, { count: split.onLeave }),
    split.resigned > 0 && fill(L.leaveSkipResigned, { count: split.resigned }),
    split.scheduled > 0 && fill(L.leaveSkipScheduled, { count: split.scheduled }),
  ].filter(Boolean);
  const future = Boolean(start && today && start > today);
  async function submit() {
    if (disabled) return;
    setBusy(true);
    setFailure(null);
    try {
      // 거절되면 부르는 쪽이 창을 열어 둔 채 `{ failure }` 를 돌려준다(pivit-work PW-3245) — 고른 날짜 · 사유는 그대로다.
      setFailure(bulkFailureOf(await onApply({ leaveStartDate: start, leaveEndDate: end || null, leaveOfAbsenceReason: reason || null })));
    } finally {
      setBusy(false);
    }
  }
  return (
    <BulkActionModal
      testId="employees-list-bulk-leave-modal"
      busy={busy}
      title={fill(L.leaveTitle, { count: split.targets })}
      subtitle={skips.length > 0 ? fill(L.leaveSkipSuffix, { list: skips.join(' · ') }) : undefined}
      onClose={busy ? () => {} : onClose}
      closeLabel={L.close}
      footer={(
        <>
          <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={onClose} disabled={busy}
            data-testid="employees-list-bulk-leave-cancel">{L.cancel}</Button>
          <Button
            className="tl-group-modal-btn tl-group-modal-btn-primary"
            disabled={disabled && !busy}
            pending={busy}
            pendingLabel={L.statusPending}
            data-testid="employees-list-bulk-leave-apply"
            onClick={submit}
          >
            {L.leaveApply}
          </Button>
        </>
      )}
    >
      <div className="admin-emp-status-dates" data-testid="employees-list-bulk-leave-fields">
        <FormField
          className="admin-emp-field"
          labelClassName="admin-emp-field-label"
          label={P.leaveStart}
          required
          hint={future ? fill(L.leaveFutureHint, { date: dayInText(start) }) : undefined}
        >
          <DateInput className="admin-emp-input" data-testid="employees-list-bulk-leave-start"
            value={start} onChange={setStart} disabled={busy} />
        </FormField>
        <FormField
          className="admin-emp-field"
          labelClassName="admin-emp-field-label"
          label={P.leaveEnd}
          error={endBad ? L.leaveEndBeforeStart : undefined}
          errorTestId="employees-list-bulk-leave-end-error"
        >
          <DateInput className="admin-emp-input" data-testid="employees-list-bulk-leave-end"
            value={end} onChange={setEnd} disabled={busy} />
        </FormField>
        <FormField
          className="admin-emp-field"
          labelClassName="admin-emp-field-label"
          label={P.leaveReason}
          required={Boolean(leaveAddon)}
          hint={leaveReasonHint(reason, leaveAddon, P)}
        >
          <LeaveReasonSelect value={reason} onChange={setReason} disabled={busy} L={P} testId="employees-list-bulk-leave-reason" />
        </FormField>
      </div>
      <BulkStatusFailure failure={failure} L={L} busy={busy} onRetry={submit}
        testId="employees-list-bulk-leave-failure" />
    </BulkActionModal>
  );
}

/**
 * 「상태 일괄 변경 → 재직 · 수습」 사유 창 (pivit-work PW-1333 · admin-spec §3.1 «상태 일괄 변경 → 휴직» 표 «여는 때»).
 *
 * 고른 사람 중 재직 ↔ 수습이 바뀌는 사람이 있을 때만 뜬다 — 그 전환은 개인정보 변경 이력에 남고(§3.2.11 «PW-1333» 줄),
 * 어드민이 남의 값을 바꾼 것이라 사유 1건이 필수다. 휴직에서 돌아오는 사람만 있으면 부르는 쪽이 창 없이 바꾼다(발령 «복직»).
 * `pending` = { count, swaps, status } — 몇 명을 · 그중 몇 명이 재직 ↔ 수습인지 · 무엇으로. 저장은 `onApply(reason)`.
 */
function BulkStatusReasonModal({ pending, labels, onClose, onApply }) {
  const L = labels.listBulk;
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState(null);
  /* 좌석 막힘(pivit-work PW-3536 · admin-spec §3.7-C) — 휴직에서 돌아오는 사람이 빈 자리를 넘으면 부르는 쪽이 `pending.seatBlock`(빨간 줄)을
     채운다. «바꾸기» 바로 위에 서고 «바꾸기»가 꺼진다. 재직 ↔ 수습이 없으면(`swaps` 0) 막힐 때만 뜨는 창이라 사유 칸이 없다. */
  const seatBlock = pending.seatBlock || null;
  const asksReason = pending.swaps > 0;
  const disabled = busy || Boolean(seatBlock) || (asksReason && !reason.trim());
  async function submit() {
    if (disabled) return;
    setBusy(true);
    setFailure(null);
    try {
      // 거절되면 부르는 쪽이 창을 열어 둔 채 `{ failure }` 를 돌려준다(pivit-work PW-3245)
      setFailure(bulkFailureOf(await onApply(reason.trim())));
    } finally {
      setBusy(false);
    }
  }
  return (
    <BulkActionModal
      testId="employees-list-bulk-status-reason-modal"
      busy={busy}
      title={fill(L.statusReasonTitle, { count: pending.count, status: labels.status[pending.status] ?? '' })}
      subtitle={asksReason ? fill(L.statusReasonNote, { count: pending.swaps }) : undefined}
      onClose={busy ? () => {} : onClose}
      closeLabel={L.close}
      footer={(
        <>
          {/* 같은 메뉴 «휴직» 창과 같은 창 아래 버튼 모양 — 공용 Button 에 그 모양 클래스를 넘긴다 */}
          <Button className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={onClose} disabled={busy}
            data-testid="employees-list-bulk-status-reason-cancel">{L.cancel}</Button>
          <Button className="tl-group-modal-btn tl-group-modal-btn-primary" disabled={disabled && !busy}
            pending={busy} pendingLabel={L.statusPending}
            data-testid="employees-list-bulk-status-reason-apply" onClick={submit}>{L.statusReasonApply}</Button>
        </>
      )}
    >
      {asksReason && (
      <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={L.statusReasonLabel} required>
        <TextInput
          className="admin-emp-input"
          data-testid="employees-list-bulk-status-reason-input"
          disabled={busy}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
      </FormField>
      )}
      <BulkStatusFailure failure={failure} L={L} busy={busy} onRetry={submit}
        testId="employees-list-bulk-status-reason-failure" />
      {seatBlock && <div data-testid="employees-list-bulk-status-reason-seat">{seatBlock}</div>}
    </BulkActionModal>
  );
}

function BulkDeactivateModal({ selectedRows, labels, onClose, onApply }) {
  const L = labels.listBulk;
  const seatDrop = seatsHeldBy(selectedRows);
  return (
    <BulkActionModal
      testId="employees-list-bulk-deactivate-modal"
      title={L.deactivate}
      onClose={onClose}
      closeLabel={L.close}
      footer={(
        <>
          <button type="button" className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={onClose}
            data-testid="employees-list-bulk-deactivate-cancel">{L.cancel}</button>
          <button
            type="button"
            className="tl-group-modal-btn adm-btn-danger"
            data-testid="employees-list-bulk-deactivate-apply"
            onClick={() => { onClose(); onApply(selectedRows.map((m) => m.id)); }}
          >
            {L.deactivate}
          </button>
        </>
      )}
    >
      <p className="admin-emp-reason-lead" data-testid="employees-list-bulk-deactivate-body">
        {fill(L.deactivateBody, { count: selectedRows.length })}
      </p>
      <p className="admin-emp-reason-lead" data-testid="employees-list-bulk-deactivate-seatdrop">
        {fill(L.seatDrop, { count: seatDrop })}
      </p>
    </BulkActionModal>
  );
}

/**
 * 열 머리 ▾ — 그 열의 필터와 «체크한 N명에게 한 번에 넣기»를 한 메뉴에 (PW-1545 · PW-1333 · admin-spec §3.1 «필터 자리» · §3.1-G 권고 4).
 *
 * - 필터(`filter`) — 필터 줄 버튼과 같은 선택 목록. 고르면 바로 걸리고 닫힌다. 걸려 있으면 ▾ 가 브랜드색.
 *   머리 글자를 누르면 정렬이고 ▾ 를 누르면 이 메뉴다 — 서로 막지 않는다.
 * - 한 번에 넣기(`fill`) — 필터가 있는 열은 필터 아래 구분선 밑. 값을 고르고 [넣기]를 누르면 **체크한 사람에게만**
 *   저장 전 칸으로 들어간다 — 저장이 아니다. 체크가 없으면 항목을 끈다: «보이는 사람 전부»에 넣는 동작은 두지 않는다
 *   (필터를 잘못 건 채 누르면 의도하지 않은 사람 전원이 바뀐다).
 * 창은 body 직속(AnchoredLayer)이라 표 틀의 넘침에 잘리지 않는다.
 */
/* 열 머리 깔때기 (PW-3188 · admin-spec §3.1-G-2) — 이름 옆에서 그 열의 거르기 목록을 연다. 이름(정렬)과 서로 막지 않는다.
   걸리면 안을 브랜드색으로 칠하고 오른쪽 위에 점을 단다. 종전 ▾ 는 거르기와 «한 번에 넣기»를 한 메뉴에 섞었다 —
   한 번에 넣기는 선택 바로 갔다(`SelectionBar`). `children(close)` 가 목록을 그린다(이름 머리는 묶음 둘). */
function HeadFunnel({ colId, testId, active, ariaLabel, tip, filterLabel, children }) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const close = () => setOpen(false);
  // 값 고르기 목록 · 달력은 body 직속 창이라 «바깥»에서 뺀다 — 안 빼면 날짜를 고르는 순간 이 창이 닫힌다.
  useDismissLayer(close, panelRef, [triggerRef, '.dp-search-select-menu', '.dp-datepicker'], open);
  const trigger = (
    <Button
      ref={triggerRef}
      className={`admin-emp-edit-fill-trigger admin-emp-funnel${active ? ' is-active' : ''}`}
      aria-haspopup="dialog"
      aria-expanded={open}
      aria-label={ariaLabel}
      data-testid={testId}
      data-filter-on={active ? 'true' : undefined}
      data-filter-label={filterLabel}
      onClick={(e) => { e.stopPropagation(); setOpen((o) => !o); }}
    >
      <FunnelGlyph size={12} filled={active} />
      {active && <span className="admin-emp-funnel-dot" aria-hidden="true" data-testid={`${testId}-dot`} />}
    </Button>
  );
  return (
    <>
      {tip ? <Tooltip content={tip}>{trigger}</Tooltip> : trigger}
      {open && (
        <AnchoredLayer
          anchorRef={triggerRef}
          panelRef={panelRef}
          width={240}
          className="admin-emp-select-menu"
          data-testid={`list-head-menu-${colId}`}
        >
          {children(close)}
        </AnchoredLayer>
      )}
    </>
  );
}

/* 선택 바의 «한 번에 넣기» (PW-3188 · §3.1-G-2 «한 번에 넣기 — 고르는 순서») — 칸 고르기 → 값 고르기 → 넣기.
   칸 목록은 지금 표에 보이는 열 가운데 한 번에 넣기 열을 표의 열 순서로(`fillCols`), 발령 칸이면 이름 뒤 « · 발령».
   넣은 뒤는 종전 머리 ▾ 와 같다 — `te.onFill` 이 저장 전 칸 · 토스트 · 잠긴 줄 건너뜀을 맡는다. */
/** «(고르지 않음)» 항목 값 — 공용 Select 는 '' 를 «안 고름»(placeholder)으로 그려 둘을 가르려고 따로 둔다. */
const FILL_NO_VALUE = '__fill_no_value__';

function FillMenu({ te, fillCols, selectedIds, hiddenCount, labels }) {
  const [open, setOpen] = useState(false);
  const [colId, setColId] = useState('');
  const [value, setValue] = useState(null); // null = 아직 값을 고르지 않음(«넣기» 끔)
  const [reverted, setReverted] = useState(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const close = () => { setOpen(false); setColId(''); setValue(null); setReverted(null); };
  useDismissLayer(close, panelRef, [triggerRef, '.dp-search-select-menu', '.dp-datepicker'], open);
  const L = te.labels;
  const count = selectedIds.size;
  // ⚙ 로 고른 칸의 열을 끄면 칸 목록에서 빠진다(E16) — 고른 칸도 함께 비운다.
  const col = fillCols.find((c) => c.id === colId) ?? null;
  const spec = col ? te.columns[col.id] : null;
  const opts = spec && spec.kind === 'select' ? te.options(null, spec.key) : [];
  return (
    <>
      <AdminButton
        ref={triggerRef}
        tone="ghost"
        size="sm"
        aria-haspopup="dialog"
        aria-expanded={open}
        data-testid="employees-selbar-fill"
        onClick={() => (open ? close() : setOpen(true))}
      >
        {labels.listBulk.fill}
      </AdminButton>
      {open && (
        <AnchoredLayer
          anchorRef={triggerRef}
          panelRef={panelRef}
          width={300}
          className="admin-emp-select-menu"
          data-testid="employees-fill-menu"
        >
          {/* 체크는 필터를 바꿔도 남는다 — 가려진 사람이 있으면 수를 함께(PW-2814 · §3.1-G-1 ②) */}
          <div className="admin-emp-select-title" data-testid="employees-fill-title">
            {hiddenCount > 0 && L.fillTitleHidden
              ? fill(L.fillTitleHidden, { count, hidden: hiddenCount })
              : fill(L.fillTitle, { count })}
          </div>
          <div className="admin-emp-edit-fill-body">
            <Select
              className="dp-input dp-select admin-emp-edit-fill-input"
              data-testid="employees-fill-column"
              aria-label={L.fillPickColumn}
              value={col ? col.id : ''}
              placeholder={L.fillPickColumn}
              options={fillCols.map((c) => ({
                value: c.id,
                label: te.columns[c.id]?.appointment ? `${c.label} · ${L.appointmentMark}` : c.label,
              }))}
              onChange={(ev) => { setColId(ev.target.value); setValue(null); setReverted(null); }}
            />
            {!spec ? null : spec.kind === 'select' && (opts === null || (te.optionsLoading && L.optionsLoading)) ? (
              /* 선택지를 못 불러왔거나 아직 오는 중이면 값을 고를 수 없다 — «(고르지 않음)» 하나만 남은 목록으로
                 N명을 비우지 않게(§3.1-G «늦거나 실패할 때» · 붙여넣기도 같은 때 막는다). */
              <span className="admin-emp-edit-note" role="status" data-testid="employees-fill-options-failed">
                {opts === null ? L.optionsUnavailable : L.optionsLoading}
              </span>
            ) : spec.kind === 'select' ? (
              <Select
                className="dp-input dp-select admin-emp-edit-fill-input"
                data-testid="employees-fill-value"
                aria-label={L.fillPickValue}
                /* 아직 안 골랐으면 «값 고르기»가 보인다 — «(고르지 않음)»은 «비운다»를 고른 것이라 따로 둔다. */
                value={value === null ? '' : value === '' ? FILL_NO_VALUE : value}
                placeholder={L.fillPickValue}
                options={[{ value: FILL_NO_VALUE, label: L.noValue }, ...opts]}
                onChange={(ev) => setValue(ev.target.value === FILL_NO_VALUE ? '' : ev.target.value)}
              />
            ) : spec.kind === 'date' ? (
              <div>
                <DateInput
                  className="dp-input admin-emp-edit-fill-input"
                  data-testid="employees-fill-value"
                  aria-label={L.fillPickValue}
                  value={value ?? ''}
                  onChange={(v) => setValue(v ? v : null)}
                  onFocus={() => setReverted(null)}
                  onRevert={setReverted}
                />
                {reverted !== null && (
                  <span className="admin-emp-edit-note" role="status" data-testid="employees-fill-reverted">
                    {fill(L.dateReverted, { typed: reverted })}
                  </span>
                )}
              </div>
            ) : (
              <TextInput
                className="dp-input admin-emp-edit-fill-input"
                data-testid="employees-fill-value"
                aria-label={L.fillPickValue}
                placeholder={L.fillPickValue}
                inputMode={spec.kind === 'number' ? 'numeric' : undefined}
                value={value ?? ''}
                /* 쳤다가 다 지우면 다시 «안 고름» — 빈 글로 N명의 칸을 비우지 않는다(값까지 고르기 전 «넣기» 끔 · TC-ADM-583 4). */
                onChange={(e) => setValue(e.target.value.trim() === '' ? null : e.target.value)}
              />
            )}
            <div className="admin-emp-range-actions">
              <Button size="sm" variant="ghost" data-testid="employees-fill-cancel" onClick={close}>{L.fillCancel}</Button>
              <Button
                size="sm"
                variant="primary"
                data-testid="employees-fill-apply"
                disabled={!spec || value === null}
                onClick={() => { te.onFill(spec.key, value, [...selectedIds]); close(); }}
              >
                {L.fillAction}
              </Button>
            </div>
          </div>
        </AnchoredLayer>
      )}
    </>
  );
}

/**
 * 매니저(개인 상급자) 셀 — 배정 여부로 세 갈래 (§3.1 · §3.2).
 *
 * 시트는 모든 행이 `<select>` 라 검색도 조직장 경로도 없다. 목록 뷰는 **배정된 행을
 * 읽기 전용**으로 두고, 바꾸려면 행 `⋯` 의 「매니저 변경」 을 거치게 한다 — 표에서
 * 스치듯 바뀌면 안 되는 값이라서다. 미배정만 그 자리에서 채운다.
 */
function ListManagerCell({ member, labels, candidates, onAssignManager, renderAvatar, managerRow }) {
  if (member.managerName) {
    return (
      <span className="admin-emp-cell-manager" data-testid={`employees-list-manager-${member.id}`}>
        {/* 🔴 아바타는 **사진이 있을 때만** 붙인다.
            이 제품의 아바타는 한글 이름을 이니셜로 줄이지 않고 **전체를 보인다**
            (PW-24, `AvatarFallback`). 그래서 정본대로 「아바타 + 이름」 을 그리면
            사진 없는 사람은 동그라미 안 「박우진」 옆에 또 「박우진」 이 붙어
            한 칸에 이름이 두 번 찍힌다(브라우저 실측에서 잡았다).
            사진이 있으면 얼굴 + 이름이라 겹치지 않으므로 그대로 둔다. */}
        {managerRow?.avatarPhoto && renderAvatar ? renderAvatar(managerRow, 20) : null}
        <span className="admin-emp-cell-text">{member.managerName}</span>
      </span>
    );
  }
  // 대표는 상급자를 가질 수 없다 — 「미배정」 경고를 띄우면 영원히 못 지우는 빨간 칸이 된다.
  if (member.isCeo) {
    return (
      <Tooltip content={labels.listManagerFilter.ceoTop}>
        <span
          className="admin-emp-cell-dash"
          data-testid={`employees-list-manager-${member.id}`}
          /* 글자 없는 빈칸(pivit-work PW-3476)이라 0×0 이 되면 말풍선에 마우스가 닿지 않는다 — 칸 폭만큼 자리를 둔다 */
          style={{ display: 'block', width: '100%', minHeight: '1.5em' }}
        />
      </Tooltip>
    );
  }
  if (!onAssignManager) return <Dash />;
  return (
    <span data-testid={`employees-list-manager-${member.id}`}>
      <ManagerPicker
        candidates={candidates.filter((c) => c.id !== member.id)}
        labels={labels}
        onPick={(managerId) => onAssignManager(member.id, managerId)}
        trigger={<span className="admin-emp-manager-need">{labels.listManagerFilter.assign}</span>}
      />
    </span>
  );
}

function EmployeesListView({
  /* pivit-work PW-3628 — `headcount` 합계 한 줄(소비자가 회사 전체로 센 값 · 없으면 줄 없음) · `onStatusChange` 탭 숫자가 따라갈 재직상태 ·
     `revealTerminatedId` 넘겨받은 퇴사자(상세가 열린 사람)면 재직상태를 «전체»로 연다. */
  headcount = null, onStatusChange, revealTerminatedId = null,
  /* pivit-work PW-1137 · admin-spec PW-3627(David 2026-12-06) — 탭 숫자가 따라갈 «검색 옆 인원 {N}명»(지금 거르기 · 검색 결과 수) */
  onVisibleCountChange,
  /* pivit-work PW-1137 «서버 모드» — 주면 거르기 · 정렬 · 수를 서버가 한다(없으면 지금과 같다).
     `{ ids, hiddenResigned, emptyCounts, optionRows, loading, failed, onRetry, labels: { loading, failed, retry },
        onQueryChange({ search, filters, sort }), onNeedRows(ids) }` — ids = 거르기 · 정렬에 맞는 전원(순서대로),
     optionRows = 깔때기 선택지를 모을 줄(회사 전원이 가진 값). 줄은 `members` 에서 id 로 찾는다 — 아직 덜 받은 줄
     (`partialRow`)은 `onNeedRows` 로 달라고 한다(지금 쪽 · 고른 사람 · 실패한 사람).
     «쪽만 받기» — `{ paged: true, pageIds, page, total, terminatedCount, orderIds, onNeedOrder() }` 를 주면 `ids` 없이
     지금 쪽의 순서만 받는다(`onQueryChange` 에 `page` · `pageSize` 가 더 실린다). 전원의 순서가 있어야 하는 일(상세 이전/다음 ·
     가려진 사람 세기 · 그 사람이 있는 쪽으로 가기)은 그때 `onNeedOrder()`(전원 id 의 Promise)로 받고, 받은 뒤엔 `orderIds` 로 온다. */
  serverList = null,
  /* pivit-work PW-3583 — 행 ⋯ «수정 · 조직 배정»을 빼고, 고칠 수 없어(`canEdit` 거짓) 남는 항목이 없으면 ⋯ 를 그리지 않는다 */
  rowEditHidden = false,
  members, orgUnits, labels, canEdit, pageSize, renderAvatar, jobAxis, valueLabels,
  /* 법인(pivit-work PW-3940 · admin-spec §3.2-F) — `{ list: [{ id, name, shortName, color }], hqId, unitEntity }` · 하나뿐이면 null · 아직 모르면 undefined */
  legalEntities,
  canViewSalary, referrerHidden = false, managerCandidates, optCols: providedOptCols, onOptColsChange, optColsBefore: providedColsBefore, extraCols = null,
  /* pivit-work PW-3747 — 출퇴근 상품이 켜진 회사면 ⚙ 에 «출근 시간(최근)»이 생긴다(값은 행의 `clockInLast`) */
  clockInColumn = false,
  leaderUnitIdsByMember, onToggleOrgLeader, onChangeAffiliations, affiliationApproval, affiliationLockedIds,
  onOpenEdit: onOpenEditWithOrder, onDeactivate, onCancelOffboarding, onAssignManager, onCsvUpload,
  /* 스쿼드 원장(§1-5-b). **배정 값에는 이름이 없다**(`{ squadId, isLead }`) — 원장을
     못 받으면 스쿼드 열도 필터 목록도 통째로 빈다(PW-411 에서 발견). */
  squadOptions = [],
  /* 깔때기 선택지를 따로 받는 목록의 실패(pivit-work PW-3188 · admin-spec §3.1-G-2 «늦거나 실패할 때») — 켜지면 그 깔때기 목록
     자리에 «선택지를 불러오지 못했어요 — 새로 고침해 주세요». 스쿼드 = 스쿼드 원장 · 소속 = 조직 목록 · 직군 · 직렬 · 직무 = 필드 옵션.
     나머지 깔때기는 이미 받은 구성원 목록 · 고정 값에서 만들어 따로 실패하지 않는다. */
  squadsFailed = false, orgUnitsFailed = false, fieldOptionsFailed = false,
  /* 스쿼드 배정 편집(PW-438). 정본 §3.1 은 이 뷰에도 「셀 클릭 → SquadPicker」 를
     정해 뒀는데 시트에만 있었다 — 목록의 스쿼드 칸은 눌러도 아무 일이 없는 죽은
     자리였다. 미주입이면 셀은 **눌리지 않는 표기**로 남는다(소속 셀과 같은 규칙). */
  onChangeSquads,
  // 저장 방식 안내(PW-1350) — 즉시 저장되는 스쿼드·소속 팝업에 넘긴다. 캔버스 prop 주석 참조.
  instantSaveNotice,
  // 목록 «소속» 칸 팝업 안내 — [적용]이 매니저를 바꾸면 승인 대기로 남아 «바로 저장»이 틀린다(pivit-work PW-2999).
  // 미주입이면 종전처럼 instantSaveNotice.
  orgSaveNotice,
  // 명부 내보내기 — 시트와 **같은 부품**을 쓴다(PW-411). 미주입이면 버튼이 없다.
  onExportRoster, exporting = false, exportRetry = null, onExportRetryClose, onExportPick, onExportGateChange, exportLabels, fullExport = false,
  // 「업로드 양식 그대로」(PW-2057) — `{ columnCount, compAllowed }`. 안 주면 항목이 없다.
  uploadForm = null,
  /* 대표(CEO) 지정·해제 (§3.6-A · PW-576 로 시트에서 옮겨 왔다). 미주입이면 행 메뉴에
     그 항목이 아예 없다 — 권한 없는 사람에게 눌리는 자리를 만들지 않는다. */
  onOpenCeo,
  /* 고른 사람 id 집합과 그 변경 통지 (PW-608). 캔버스가 들고 있어야 새로고침을
     넘어 살아남는다 — 위 `ownSelectedIds` 주석 참고. */
  selectedIds: providedSelectedIds, onSelectedIdsChange,
  /* 열 머리 정렬 (PW-1545 · admin-spec §3.1 «정렬 · 고정 열») — `{ col, dir: 'asc'|'desc' } | null` 와 그 변경 통지.
     고른 사람과 같은 까닭으로 캔버스가 든다(새로고침에 살아남는다). 미주입이면 자기 상태로 폴백.
     `sortOrders` — `{ jobLevel, jobPosition }` 값 배열: 직급 · 직책은 라벨이 아니라 이 순서로 줄 세운다. */
  sort: providedSort, onSortChange, sortOrders = EMPTY_OBJECT,
  /* 일괄 «소속 추가» (PW-608 · §3.1 「일괄 처리」 드롭다운). 폐기된 스프레드시트의
     일괄 편집 바가 갖고 있던 계약을 그대로 승계한다 — `(memberIds, unitIds)` 를 받아
     **추가 전용** 서버 경로를 탄다. 미주입이면 드롭다운 항목이 없고, 항목이 하나도
     없으면 드롭다운 자체가 뜨지 않는다. */
  onAppendAffiliations,
  /* 「일괄 처리」 드롭다운의 나머지 3종 (PW-610 · §3.1). 넷 다 **주입받은 것만** 항목이
     되고, 항목이 하나도 없으면 드롭다운 자체가 뜨지 않는다.
       · `onAssignManagerBulk(memberIds, managerId)` — 탭 B 의 일괄 배정과 **같은 계약**이다.
         대표는 이 뷰가 대상에서 빼고 넘긴다(§3.3 · 서버도 `target_is_ceo` 로 거절한다).
       · `onBulkChangeStatus(memberIds, status)` — 재직 상태 4종 중 하나(§3.2.1).
         날짜는 함께 넘기지 않는다 — 사람마다 다르고 편집 패널의 항목이다.
       · `onBulkDeactivate(memberIds)` — 퇴사 처리. 확인 창을 거친 뒤에만 불린다.
       · `onBulkEditFields(memberIds)` — 고른 사람들의 여러 항목을 한 번에 고치는 창을
         **부르는 쪽이** 연다(PW-901). 이 캔버스는 창을 그리지 않는다.
       · `bulkEditFieldsMax` — 그 창이 한 번에 받는 인원 상한(PW-1330). 넘게 고르면 항목이
         막히고 안내가 붙는다. 미주입이면 상한이 없다. */
  onAssignManagerBulk, onBulkChangeStatus, onBulkDeactivate, onBulkEditFields, bulkEditFieldsMax,
  onBulkMoveAffiliations, orgMoveMax,
  /* 일괄 «소속 추가» 창을 부르는 쪽이 그린다 (pivit-work PW-3391 · admin-spec §3.1 «소속 일괄 추가» 발령 충돌) — `(memberIds)`.
     주입하면 항목이 이것을 부르고 이 캔버스의 조직 트리 팝업은 뜨지 않는다. 미주입이면 종전대로 `onAppendAffiliations` 팝업. */
  onOpenBulkAppend,
  onInviteMembers,
  /* 「선택한 줄 복사」 (pivit-work PW-3601 · admin-spec §3.1-G-1 ① «선택한 줄 복사») — `onCopySelectedRows({ columns, rows })`.
     columns = 표에 지금 보이는 열(체크 · ⋯ 빼고 표 순서 · `{ id, label }`), rows = 체크한 사람 전부(다른 쪽 · 필터에 가려진 사람 포함)의
     `{ id, cells: { [열 id]: 글자 } }`. 칸 글자는 화면이 아니라 값에서 만든다 — 다른 쪽 사람의 줄은 그려져 있지 않다. 연봉은 null(비운다).
     클립보드 쓰기 · 머리글 · 키 열 · 토스트는 부르는 쪽이 한다. 미주입이면 항목이 없다. */
  onCopySelectedRows,
  /* 「등록 취소」 (PW-1351) — `onCancelRegistration(memberIds)`. 일괄은 고른 사람 전부, 행 메뉴는
     미가입(`unjoined`) 행 한 명을 넘긴다. 미주입이면 두 자리 모두 없다. */
  onCancelRegistration,
  /* 일괄 처리 부분 실패 (§3.1 「부분 실패 원칙」 · TC-ADM-146) — `{ ids, message }`.
     성공한 사람은 이미 반영됐고, 실패한 사람만 고른 채로 남겨 붉게 칠하고 위에 «N건 저장 실패»
     배너와 [실패 행만 보기]를 띄운다. 새 값이 올 때마다 선택을 실패한 사람으로 갈아 끼운다.
     `onDismissBulkFailure` 는 배너의 [닫기]. 미주입이면 배너가 없다. */
  bulkFailure, onDismissBulkFailure,
  /* 「재입사 초대」 (PW-1355) — 퇴사자 행 한 명. 캔버스가 초대 창을 재입사 모드로 연다. */
  onRehireMember,
  /* 표에서 바로 고치기 (PW-1333 · admin-spec §3.1-G). 미주입이면 칸은 종전대로 읽기 전용이다.
     🔴 저장 전 칸(drafts)·값 판정·저장은 **부르는 쪽이** 든다 — 이 뷰는 새로고침 때마다 통째로 다시
     생기므로(위 `ownSelectedIds` 주석) 여기 두면 소속 팝업 한 번에 고친 칸이 말없이 사라진다.
     이 뷰가 갖는 것은 «지금 입력이 열린 칸» 하나뿐이다. 모양: `TableEdit` (아래 `editCell` 주석). */
  tableEdit,
  /* 보던 상태 되살리기 (PW-157 · PW-576). 종전에는 이 계약을 **스프레드시트만**
     들고 있어서, 그 뷰가 없어지면 다른 화면에 다녀올 때마다 검색어·필터가 풀렸다.
     키는 시트가 쓰던 컬럼 id 그대로다 — 이름을 바꾸면 이미 저장된 값이 버려진다. */
  initialSearch = '', initialFilters = EMPTY_OBJECT, onViewStateChange,
  /* 워크스페이스가 켠 선택 적용 항목 — `{ job_category, business_title }` (PW-502).
     안 받으면 둘 다 꺼진 것으로 본다: 그 열도, ⚙ 메뉴의 후보도 없다. */
  optionalFields = NO_OPTIONAL_FIELDS,
}) {
  /* 씨앗은 소비자가 되살려 준 값이다(PW-157). 없으면 종전과 같은 기본값. */
  const [q, setQ] = useState(initialSearch || '');
  const [dept, setDept] = useState(initialFilters['department'] ?? LIST_ALL);
  const [squad, setSquad] = useState(initialFilters['squads'] ?? LIST_ALL);
  const [position, setPosition] = useState(initialFilters['jobPosition'] ?? LIST_ALL);
  const [level, setLevel] = useState(initialFilters['jobLevel'] ?? LIST_ALL);
  const [family, setFamily] = useState(initialFilters['jobFamily'] ?? LIST_ALL);
  const [ladder, setLadder] = useState(initialFilters['jobTitle'] ?? LIST_ALL);
  const [duty, setDuty] = useState(initialFilters['jobDuty'] ?? LIST_ALL);
  const [location, setLocation] = useState(initialFilters['workLocation'] ?? LIST_ALL);
  const [ladderCleared, setLadderCleared] = useState(false);
  // 근무 위치 3층 — 국가·빌딩은 도시와 **서로 좁히지 않는다**(나라와 사옥을 잇는
  // 표가 기획서에 없다). 직군>직렬>직무처럼 부모를 바꿔도 자식을 풀지 않는다.
  // 직종·직함 — 선택 적용 항목이라 **켠 회사에서만** 칩이 선다(PW-502). 직종은
  // 직군의 상위 계층이지만 매핑이 없어 직군 필터를 좁히지 않는다(겸직에서 막힌다).
  const [category, setCategory] = useState(initialFilters['jobCategory'] ?? LIST_ALL);
  const [bizTitle, setBizTitle] = useState(initialFilters['businessTitle'] ?? LIST_ALL);
  const [country, setCountry] = useState(initialFilters['workCountry'] ?? LIST_ALL);
  const [building, setBuilding] = useState(initialFilters['workBuilding'] ?? LIST_ALL);
  const [empType, setEmpType] = useState(initialFilters['employmentType'] ?? LIST_ALL);
  /* 깔때기가 없던 6열의 거르기 (PW-3299 · «셋째 회차» 물음 2) — 값은 «전체» · «값 없음» 둘뿐이다. 키는 열 id. */
  const [jobRankF, setJobRankF] = useState(initialFilters['jobRank'] ?? LIST_ALL);
  const [scheduleF, setScheduleF] = useState(initialFilters['workSchedule'] ?? LIST_ALL);
  const [fteF, setFteF] = useState(initialFilters['ftePercent'] ?? LIST_ALL);
  const [hrbpF, setHrbpF] = useState(initialFilters['hrbp'] ?? LIST_ALL);
  const [nameEnF, setNameEnF] = useState(initialFilters['nameEn'] ?? LIST_ALL);
  const [hireDateF, setHireDateF] = useState(initialFilters['hireDate'] ?? LIST_ALL);
  const [referrerF, setReferrerF] = useState(initialFilters['referrer'] ?? LIST_ALL);
  const [entityF, setEntityF] = useState(initialFilters['legalEntity'] ?? LIST_ALL);
  const [entityConcurrent, setEntityConcurrent] = useState(initialFilters['legalEntityConcurrent'] === '1');
  // ALL 은 `'all'` 이다 — 라벨을 sentinel 로 쓰면(옛 `'전체'`) 로케일을 바꾸는 순간
  // 「필터 안 걸림」 판정이 깨진다.
  const [mgrFilter, setMgrFilter] = useState(
    initialFilters.managerName === MANAGER_FILTER_ASSIGNED ? 'assigned'
      : initialFilters.managerName === MANAGER_FILTER_UNASSIGNED ? 'unassigned'
      : 'all',
  );
  // 처음 값은 «재직 중»(PW-3628) — 주소 · 세션에 값이 없으면 퇴사자를 뺀 채 연다. «전체»를 고르면 `all` 로 남는다.
  const [status, setStatus] = useState(initialFilters.employmentStatus ?? STATUS_WORKING);
  const onStatusChangeRef = useRef(onStatusChange);
  useEffect(() => { onStatusChangeRef.current = onStatusChange; }, [onStatusChange]);
  useEffect(() => { onStatusChangeRef.current?.(status); }, [status]);
  /* 권한 필터 (PW-693). 되살리기 키는 **시트의 컬럼 id `orgRole`** 이다 — 소비자의
     번역표(`employeeExportParams.ts`)가 그 이름으로 서버 파라미터를 찾는다. */
  const [roleFilter, setRoleFilter] = useState(initialFilters.orgRole ?? LIST_ALL);
  /* 추가된 날 — `시작~끝` 문자열 그대로 든다. 모양이 틀린 값은 거르지 않는 것으로 본다. */
  const [addedAt, setAddedAt] = useState(initialFilters.addedAt ?? LIST_ALL);
  const addedRange = useMemo(
    () => (addedAt === LIST_ALL ? null : parseAddedAtRange(addedAt)),
    [addedAt],
  );
  const [page, setPage] = useState(1);
  /* 넘겨받은 사람(상세 주소 `?member=` 등)이 퇴사자면 그 사람을 목록에서도 찾을 수 있게 재직상태를 «전체»로 연다(PW-3628 ·
     admin-spec §3.1 PW-3619 물음 4 셋째 줄). 처음 값 «재직 중»일 때만 — 어드민이 고른 값은 건드리지 않는다. 그리는 중에 맞춘다(효과 안 setState 금지). */
  const [revealSeen, setRevealSeen] = useState(null);
  if (revealTerminatedId !== revealSeen) {
    setRevealSeen(revealTerminatedId);
    if (revealTerminatedId && status === STATUS_WORKING) { setStatus('all'); setPage(1); }
  }
  const [openMenu, setOpenMenu] = useState(null);
  const closeRowMenu = useCallback(() => setOpenMenu(null), []);
  // 소속 팝업을 연 구성원 id. 조직장 지정([매니저로])이 사는 유일한 자리다(PW-400).
  const [deptPickerFor, setDeptPickerFor] = useState(null);
  // 스쿼드 팝업을 연 구성원 id (PW-438). 시트와 **같은 `SquadPicker`** 를 연다.
  const [squadPickerFor, setSquadPickerFor] = useState(null);
  /* 고른 사람 (PW-608). **id 를 기억한다 — 화면에 보이는 행이 아니다.**
     체크한 뒤 필터를 바꾸거나 쪽을 넘겨도 선택이 살아 있어야 「선택한 N명」 내보내기가
     화면과 무관하게 그 사람들을 담는다(정책 §9 E5). 행 배열로 들고 있으면 필터가
     걸리는 순간 조용히 사라진다.

     🔴 **정본은 바깥(캔버스)이다.** 이 뷰는 새로고침 때마다 통째로 사라졌다 다시
     생긴다 — 캔버스가 `loading` 이면 로딩 문구로 갈아 끼우기 때문이고, 소속·매니저를
     한 번 고치기만 해도 그 새로고침이 돈다. 여기서 들고 있으면 그때마다 체크가
     **말없이 풀린다**(브라우저 검증에서 잡았다: 일괄 추가를 적용한 직후 선택이 0 이 됐다).
     미주입일 때만 자기 상태로 폴백한다 — ⚙ 열 설정과 같은 규칙이다. */
  const [ownSelectedIds, setOwnSelectedIds] = useState(() => new Set());
  const [ownSort, setOwnSort] = useState(null);
  const sort = providedSort === undefined ? ownSort : providedSort;
  const setSort = onSortChange ?? setOwnSort;
  const selectedIds = providedSelectedIds ?? ownSelectedIds;
  const setSelectedIds = onSelectedIdsChange ?? setOwnSelectedIds;

  /* 부분 실패 (§3.1) — 새 실패가 오면 실패한 사람만 고른 채로 남긴다. 성공한 사람까지
     고른 채로 두면 다음 일괄 처리가 이미 반영된 사람에게도 같은 조작을 한 번 더 보낸다.
     선택을 캔버스가 들고 있으면(`onSelectedIdsChange`) 갈아 끼우기도 캔버스가 한다 —
     렌더 중에 남의 상태를 바꿀 수 없어서다. */
  const failedIds = useMemo(
    () => new Set((bulkFailure?.ids ?? EMPTY_ARRAY).map(String)),
    [bulkFailure],
  );
  const [seenFailure, setSeenFailure] = useState(null);
  if (seenFailure !== (bulkFailure ?? null)) {
    setSeenFailure(bulkFailure ?? null);
    if (!onSelectedIdsChange && bulkFailure?.ids?.length) setOwnSelectedIds(new Set(bulkFailure.ids));
  }
  // [실패 행만 보기]는 «그 실패»에만 걸린다 — 새 실패가 오거나 걷히면 저절로 풀린다.
  const [failedOnlyFor, setFailedOnlyFor] = useState(null);
  const failedOnly = failedOnlyFor !== null && failedOnlyFor === bulkFailure;
  const setFailedOnly = (on) => setFailedOnlyFor(on ? bulkFailure : null);
  // 「소속 일괄 추가」 팝업 열림 (PW-608).
  const [bulkOrgOpen, setBulkOrgOpen] = useState(false);
  /* 열려 있는 일괄 처리 창 (PW-610) — `'manager' | 'status' | 'deactivate' | null`.
     셋을 각각의 boolean 으로 두면 둘이 동시에 열리는 조합이 생긴다. */
  const [bulkModal, setBulkModal] = useState(null);
  // ⚙ 는 소비자가 들고 있는 게 정본이고(새로고침 후에도 남아야 한다), 미주입일 때만
  // 내부 상태로 폴백한다.
  const [ownOptCols, setOwnOptCols] = useState(LIST_DEFAULT_OPT_COLS);
  // 저장해 둔 조합에 없는 열(새로 생긴 열)은 기본값을 따른다 — 안 그러면 기본 숨김인
  // 확정등급이 옛 조합을 가진 사람에게 켜진 채 나온다.
  const optCols = useMemo(
    () => ({ ...LIST_DEFAULT_OPT_COLS, ...(providedOptCols ?? ownOptCols) }),
    [providedOptCols, ownOptCols],
  );
  /* [원래 열로 보기]로 돌아갈 열(pivit-work PW-4306 · §3.1-I) — 켠 열과 같이 소비자가 든다. */
  const [ownColsBefore, setOwnColsBefore] = useState(null);
  const colsBefore = onOptColsChange ? providedColsBefore ?? null : ownColsBefore;
  /** 바뀐 열(`changed`)도 함께 알린다 — 저장해 둔 열을 아직 못 읽은 소비자가 기본값으로 덮지 않고 바뀐 것만 얹게. */
  const setOptCols = (next, { before = null, changed = next, restored = false } = {}) => {
    if (onOptColsChange) { onOptColsChange(next, { before, changed, restored }); return; }
    setOwnOptCols(next);
    setOwnColsBefore(before);
  };
  /* 더 켤 수 있는 직원 필드 열(§3.1-I) — 볼 수 있는 열만 온다. 기본은 모두 꺼짐이고 켠 것만 표 뒤에 묶음 차례로 붙는다. */
  const extraAll = useMemo(() => orderExtraCols(extraCols?.columns), [extraCols?.columns]);
  const extraById = useMemo(() => new Map(extraAll.map((c) => [c.id, c])), [extraAll]);

  const orgTree = useMemo(() => buildOrgTree(orgUnits), [orgUnits]);
  /** 매니저 칸이 상급자의 **실제 행**(아바타 사진·이니셜)을 찾는 색인. */
  const memberById = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  /** 그 사람의 소속 이름 전부 — 겸직까지 매칭해야 겸직으로만 그 조직인 사람이 안 사라진다. */
  const deptNamesOf = (m) => {
    const list = Array.isArray(m.depts) && m.depts.length > 0 ? m.depts : [];
    const names = list.map((d) => d.name).filter(Boolean);
    if (names.length === 0 && legacyDeptOf(m)) names.push(legacyDeptOf(m));
    // 검색은 칸에 보이는 글자와 맞춘다 — 개인 직속은 «{조직장} 직속»으로 찾아진다(PW-2927).
    if (names.length === 0 && directLabelOf(m)) names.push(directLabelOf(m));
    return names;
  };
  /** 그 사람의 소속 조직 id 전부 — 주 소속·겸직 칩과 배정 행(계층 포함)을 합친다. */
  const deptIdsOf = (m) => {
    const fromChips = (Array.isArray(m.depts) ? m.depts : [])
      .map((d) => d.orgUnitId).filter(Boolean).map(String);
    const fromRows = (Array.isArray(m.orgUnitIds) ? m.orgUnitIds : []).map(String);
    return [...new Set([...fromChips, ...fromRows])];
  };
  /* 스쿼드는 **원장에서** 이름을 얻는다 — 배정 값은 `{ squadId, isLead }` 뿐이다.
     SQ5 대로 종료·보관 스쿼드는 셀에도 필터에도 넣지 않는다: 셀에 안 보이는 값으로
     목록이 걸러지면 "왜 이 사람이 나오지" 가 된다. */
  const squadById = useMemo(
    () => new Map((squadOptions || []).map((sq) => [String(sq.id), sq])),
    [squadOptions],
  );
  const visibleSquadsOf = useCallback(
    (m) => (Array.isArray(m.squads) ? m.squads : [])
      .map((a) => squadById.get(String(a.squadId ?? a.id)))
      .filter((sq) => sq && isVisibleSquadStatus(sq.status)),
    [squadById],
  );
  const squadNamesOf = useCallback(
    (m) => visibleSquadsOf(m).map((sq) => sq.name).filter(Boolean),
    [visibleSquadsOf],
  );
  /* 스쿼드 셀·팝업 문구(PW-438). 소비자는 한 벌만 넘긴다. */
  const squadPickerLabels = labels.squadPicker || {};

  const allLabel = labels.filters.all;
  /* 소속 옵션은 평면 distinct 가 아니라 **조직 트리 전체**다(§5-A P3) — 시트와 같은
     규칙이다. 이름으로 거르면 (a) 동명 조직이 섞이고 (b) 상위 조직을 골랐을 때
     화면은 그 조직에 직접 붙은 사람만 남기는데 서버 반출은 하위 전원을 담아
     **화면과 파일이 갈린다**(PW-411). 판정도 옵션도 id 로 통일한다. */
  /* 깔때기 선택지를 모을 줄 — 서버 모드면 회사 전원이 가진 값(PW-1137), 아니면 받은 명부 */
  const optionRows = serverList ? (serverList.optionRows ?? EMPTY_ARRAY) : members;
  const depts = useMemo(() => {
    if (orgTree.length === 0) {
      const seen = new Set();
      for (const m of optionRows) for (const n of deptNamesOf(m)) seen.add(n);
      return [
        { id: LIST_ALL, label: allLabel },
        ...[...seen].sort((a, b) => a.localeCompare(b, 'ko')).map((n) => ({ id: n, label: n })),
      ];
    }
    return [
      { id: LIST_ALL, label: allLabel },
      ...orgTree.map((e) => ({ id: e.id, label: e.name, depth: e.depth })),
      { id: ORG_FILTER_UNASSIGNED, label: labels.unassignedPill, depth: 0 },
    ];
  }, [orgTree, optionRows, allLabel, labels.unassignedPill]);
  const squads = useMemo(() => [
    { id: LIST_ALL, label: allLabel },
    ...(squadOptions || [])
      .filter((sq) => isVisibleSquadStatus(sq.status))
      .map((sq) => ({ id: String(sq.id), label: sq.name })),
  ], [squadOptions, allLabel]);
  /* 직책 · 직급 필터는 [조직 설정] 탭과 같은 차례 — «전체» 다음 높은 자리부터(pivit-work PW-3560 · field-options §4-4 ⑨ · TC-ADM-603 6).
     순번 목록(`sortOrders` — 저장 순번 오름차순)에 없는 값은 뒤에 가나다순. */
  const highestAfterAll = (opts, order) => [opts[0], ...highestFirst(opts.slice(1), order || EMPTY_ARRAY, (o) => o.id)];
  const positions = useMemo(() => labeledOptions(highestAfterAll(optionsOf(optionRows, (m) => m.jobPosition, allLabel), sortOrders.jobPosition), valueLabels, 'jobPosition'), [optionRows, allLabel, valueLabels, sortOrders.jobPosition]);
  const levels = useMemo(() => labeledOptions(highestAfterAll(optionsOf(optionRows, (m) => m.jobLevel, allLabel), sortOrders.jobLevel), valueLabels, 'jobLevel'), [optionRows, allLabel, valueLabels, sortOrders.jobLevel]);
  const locations = useMemo(() => labeledOptions(optionsOf(optionRows, (m) => m.workLocation, allLabel), valueLabels, 'workLocation'), [optionRows, allLabel, valueLabels]);
  const categories = useMemo(() => labeledOptions(optionsOf(optionRows, (m) => m.jobCategory, allLabel), valueLabels, 'jobCategory'), [optionRows, allLabel, valueLabels]);
  const bizTitles = useMemo(() => labeledOptions(optionsOf(optionRows, (m) => m.businessTitle, allLabel), valueLabels, 'businessTitle'), [optionRows, allLabel, valueLabels]);
  const countries = useMemo(() => labeledOptions(optionsOf(optionRows, (m) => m.workCountry, allLabel), valueLabels, 'workCountry'), [optionRows, allLabel, valueLabels]);
  const buildings = useMemo(() => labeledOptions(optionsOf(optionRows, (m) => m.workBuilding, allLabel), valueLabels, 'workBuilding'), [optionRows, allLabel, valueLabels]);
  const empTypes = useMemo(() => labeledOptions(optionsOf(optionRows, (m) => m.employmentType, allLabel), valueLabels, 'employmentType'), [optionRows, allLabel, valueLabels]);

  /* 직군 → 직렬 → 직무 3단. 카탈로그(`jobAxis`)가 있으면 그걸 쓰고, 없으면 구성원이
     실제로 가진 값에서 모은다 — 카탈로그가 비어도 필터가 사라지지는 않게. */
  const axis = jobAxis || {};
  const families = useMemo(
    () => (axis.families?.length
      ? [{ id: LIST_ALL, label: allLabel }, ...axis.families.map((v) => ({ id: v, label: axisValueLabel(valueLabels, 'jobFamily', v) }))]
      : optionsOf(optionRows, (m) => m.jobFamily, allLabel).map((o) => (o.id === LIST_ALL ? o : { ...o, label: axisValueLabel(valueLabels, 'jobFamily', o.id) }))),
    [axis.families, optionRows, allLabel, valueLabels],
  );
  const ladders = useMemo(() => {
    // 직군 «값 없음»이면 이어 붙일 직렬이 없다 — «전체»만 두고 맨 아래 «값 없음»이 붙는다(§3.1-G-2 «셋째 회차» 연동).
    if (family === LIST_EMPTY) return [{ id: LIST_ALL, label: allLabel }];
    const narrowed = family !== LIST_ALL
      ? narrowByParent(axis.ladders ?? [], axis.laddersByFamily, family)
      : axis.ladders;
    if (!narrowed?.length) return optionsOf(optionRows, (m) => m.jobTitle, allLabel);
    // 직군을 안 골랐으면 전체 직렬을 직군 묶음 머리 아래에 둔다(admin-spec §3.1).
    // 연결표가 없으면 묶을 수 없으니 한 줄 목록 그대로다.
    const byFamily = axis.laddersByFamily || {};
    if (family === LIST_ALL && Object.keys(byFamily).length > 0) {
      const grouped = [];
      const placed = new Set();
      for (const fam of axis.families?.length ? axis.families : Object.keys(byFamily)) {
        const kids = (byFamily[fam] || []).filter((v) => narrowed.includes(v));
        if (kids.length === 0) continue;
        grouped.push({ group: true, label: fam });
        for (const v of kids) {
          grouped.push({ id: v, label: v, depth: 1, groupKey: fam });
          placed.add(v);
        }
      }
      // 어느 직군에도 안 매달린 직렬은 묶음 없이 맨 뒤에 남긴다 — 빼면 그 값으로 거를 수 없다.
      const loose = narrowed.filter((v) => !placed.has(v)).map((v) => ({ id: v, label: v }));
      return [{ id: LIST_ALL, label: allLabel }, ...grouped, ...loose];
    }
    return [{ id: LIST_ALL, label: allLabel }, ...narrowed.map((v) => ({ id: v, label: v }))];
  }, [axis.ladders, axis.laddersByFamily, axis.families, family, optionRows, allLabel]);
  const duties = useMemo(() => {
    if (ladder === LIST_EMPTY) return [{ id: LIST_ALL, label: allLabel }];
    const narrowed = ladder !== LIST_ALL
      ? narrowByParent(axis.duties ?? [], axis.dutiesByLadder, ladder)
      : axis.duties;
    return narrowed?.length
      ? [{ id: LIST_ALL, label: allLabel }, ...narrowed.map((v) => ({ id: v, label: v }))]
      : optionsOf(optionRows, (m) => m.jobDuty, allLabel);
  }, [axis.duties, axis.dutiesByLadder, ladder, optionRows, allLabel]);

  // 4종만 축으로 둔다. 「대기」(`pending`)는 탭 C 소관이라 여기 목록에 없고,
  // 「기타」(`other`)는 마이그레이션 잔여라 칩을 만들면 「있으나 마나 한 칩」이 는다.
  const statusOpts = [
    { id: STATUS_WORKING, label: labels.filters.statusWorking },
    { id: 'all', label: labels.filters.all },
    { id: 'active', label: labels.status.active },
    { id: 'probation', label: labels.status.probation },
    { id: 'on_leave', label: labels.status.on_leave },
    { id: 'terminated', label: labels.status.terminated },
  ];
  const mgrOpts = [
    { id: 'all', label: labels.filters.all },
    { id: 'assigned', label: labels.listManagerFilter.assigned },
    { id: 'unassigned', label: labels.listManagerFilter.unassigned },
  ];

  /* 권한 4종 + 전체 (PW-693 · 커트 2026-09-22 결정).
     🔴 값은 **고정 목록**이다 — 구성원이 실제로 가진 값에서 모으지 않는다. 어드민이
     한 명도 없는 조직에서 「어드민」 항목이 사라지면 「어드민이 없다」를 확인할 방법이
     함께 사라진다(그게 이 필터를 만든 이유다).
     「결제 담당자」는 권한과 따로 가는 표시라 넣지 않는다(같은 결정). */
  const roleOpts = [
    { id: LIST_ALL, label: labels.filters.all },
    { id: 'admin', label: labels.roleFilter.admin },
    { id: ROLE_FILTER_CEO, label: labels.roleFilter.ceo },
    { id: ROLE_FILTER_LEADER, label: labels.roleFilter.leader },
    { id: 'member', label: labels.roleFilter.member },
  ];

  /** 이 사람이 어느 조직의 장인가 — 정본은 `org_units.headUserId`(소비자가 접어 준다). */
  const isOrgLeader = useCallback(
    (m) => ((leaderUnitIdsByMember || {})[m.id] || []).length > 0,
    [leaderUnitIdsByMember],
  );

  /* 값 하나로 거르는 열들 (PW-3299 · admin-spec §3.1-G-2 «셋째 회차»). 열마다 «값 없음»(칸이 «—»)을 고를 수 있고,
     깔때기의 «값 없음 (N명)»은 이 목록에서 그 열만 «값 없음»으로 바꿔 센다 — 판정이 한 벌이라 목록과 수가 갈리지 않는다.
     키는 열 id(= 깔때기 · 칩 · 반출 키). 소속 · 매니저 · 재직상태 · 권한 · 추가된 날은 «값 없음»이 없어 아래 `passesBase` 에 남는다. */
  const valueAxes = useMemo(() => [
    // 스쿼드 «값 없음» = 보이는 스쿼드(예정 · 활성)가 없는 사람 — 셀에 «—»로 보이는 사람(SQ5).
    { key: 'squads', value: squad, isEmpty: (m) => visibleSquadsOf(m).length === 0, matches: (m, v) => visibleSquadsOf(m).some((sq) => String(sq.id) === v) },
    { key: 'jobCategory', value: category, get: (m) => m.jobCategory },
    { key: 'jobFamily', value: family, get: (m) => m.jobFamily },
    // 직렬 · 직무의 «미등록 조합»은 값이 있어 «값 없음»에 들지 않는다 — 값으로만 본다.
    { key: 'jobTitle', value: ladder, get: (m) => m.jobTitle },
    { key: 'jobDuty', value: duty, get: (m) => m.jobDuty },
    { key: 'jobPosition', value: position, get: (m) => m.jobPosition },
    { key: 'jobLevel', value: level, get: (m) => m.jobLevel },
    { key: 'jobRank', value: jobRankF, get: (m) => m.jobRank },
    { key: 'businessTitle', value: bizTitle, get: (m) => m.businessTitle },
    { key: 'employmentType', value: empType, get: (m) => m.employmentType },
    { key: 'workSchedule', value: scheduleF, get: (m) => m.workSchedule },
    { key: 'workCountry', value: country, get: (m) => m.workCountry },
    { key: 'workLocation', value: location, get: (m) => m.workLocation },
    { key: 'ftePercent', value: fteF, get: (m) => m.ftePercent },
    { key: 'workBuilding', value: building, get: (m) => m.workBuilding },
    // 담당 HRBP «값 없음» = 지정된 사람이 없는 사람 — 칸이 보이는 이름이 없어 «—»인 사람과 같다.
    { key: 'hrbp', value: hrbpF, get: (m) => m.hrbpName },
    { key: 'nameEn', value: nameEnF, get: (m) => m.nameEn },
    { key: 'hireDate', value: hireDateF, get: (m) => m.hireDate },
    // 내부 추천인 «값 없음» = 추천인 칸이 빈 사람 — 지워진 계정을 가리켜도 값이 있다(pivit-work PW-3618 · E-5)
    { key: 'referrer', value: referrerF, get: (m) => m.referrerId },
  ], [squad, category, family, ladder, duty, position, level, jobRankF, bizTitle, empType, scheduleF, country, location, fteF, building, hrbpF, nameEnF, hireDateF, referrerF, visibleSquadsOf]);
  /* 값 하나로 거르지 않는 조건 — 검색 · 소속 · 매니저 · 재직상태 · 권한 · 추가된 날 · 가입 대기 빼기. */
  const passesBase = useCallback(
    (m, statusOverride) => {
      const names = deptNamesOf(m);
      if (q) {
        /* 스쿼드명도 검색에 걸린다(§3.1 · SQ1) — 셀에 보이는 값은 검색으로도
           닿아야 한다. 폐기된 스프레드시트 뷰에만 있던 규칙이라(PW-576) 목록만
           남기면 스쿼드 이름으로 사람을 못 찾게 된다. 보이는 것(진행중·준비중)만
           센다 — 셀에 안 나오는 종료 스쿼드로 검색되면 왜 걸렸는지 알 수 없다. */
        const squadNames = squadNamesOf(m).join(' ');
        /* 소속 이름 · 옛 부서 · «… 직속»이 모두 없으면 칸에 «미배정» 딱지가 보인다 — 검색도 그 글자로 닿는다
           (admin-spec §3.1 «PW-2927» «검색어를 칸에 보이는 글자와 맞춘다»). 소속 필터 후보를 만드는
           `deptNamesOf` 에는 넣지 않는다 — «미배정»은 따로 고르는 항목이 있다. */
        const cellNames = names.length > 0 ? names : [labels.unassignedPill];
        const hay = `${m.name || ''} ${m.email || ''} ${cellNames.join(' ')} ${squadNames}`.toLowerCase();
        if (!hay.includes(q.toLowerCase())) return false;
      }
      // 소속은 선택 조직 + **하위 전체**(서브트리)를 포함한다 — id 판정이라 동명
      // 조직·이름 접두 오탐이 없다. 트리를 못 받은 조직만 이름 폴백으로 남는다.
      if (dept !== LIST_ALL) {
        if (orgTree.length > 0) {
          // 「미배정」 필터도 탭과 같은 판정을 쓴다(소비자가 판정을 주면 그것).
          if (dept === ORG_FILTER_UNASSIGNED && typeof m.orgUnassigned === 'boolean') {
            if (!m.orgUnassigned) return false;
          } else if (!matchesOrgSubtree(deptIdsOf(m), dept, orgTree)) return false;
        } else if (!names.includes(dept)) return false;
      }
      if (entityF !== LIST_ALL && m.legalEntity?.id !== entityF
        && !(entityConcurrent && (m.legalEntity?.concurrent || []).some((e) => e.id === entityF))) return false;
      if (mgrFilter === 'assigned' && !m.managerName) return false;
      // 대표는 상급자를 가질 수 없으므로 「매니저 미배정」 대상이 아니다 — 넣으면
      // 영원히 처리되지 않는 한 건이 목록에 남는다.
      if (mgrFilter === 'unassigned' && (m.managerName || m.isCeo)) return false;
      if (!statusPasses(statusOverride ?? status, m)) return false;
      /* 권한 (PW-693). 값끼리 **배타가 아니다** — 어드민이면서 조직장인 사람은
         「어드민」으로 걸러도 「조직장」으로 걸러도 나온다. 그래서 한 축으로 묶어
         비교하지 않고 고른 값마다 따로 판정한다. */
      if (roleFilter !== LIST_ALL) {
        if (roleFilter === ROLE_FILTER_CEO) {
          if (!m.isCeo) return false;
        } else if (roleFilter === ROLE_FILTER_LEADER) {
          if (!isOrgLeader(m)) return false;
        } else if ((m.orgRole || 'member') !== roleFilter) return false;
      }
      if (addedRange && !inAddedAtRange(m.addedAt, addedRange)) return false;
      // 가입 대기(`pending`)는 여기 목록에 세우지 않는다(§3.2.1 · PW-422). 탭 C(초대
      // 관리)가 이미 담당하는데 두 곳에 뜨면 체크박스 선택·일괄 처리·페이지네이션의
      // 단위가 「사람 수」와 어긋난다. (구 서술 「잔여 행은 스프레드시트 뷰에서
      // 볼 수 있다」는 그 뷰가 폐기돼 성립하지 않는다 — PW-576.)
      if (!isListedMember(m)) return false;
      return true;
    },
    // eslint 이 못 보는 의존: `orgTree` 가 소속 판정을 바꾼다.
    [q, dept, entityF, entityConcurrent, mgrFilter, status, roleFilter, addedRange, isOrgLeader, orgTree, squadNamesOf, labels.unassignedPill],
  );
  const filtered = useMemo(
    () => (serverList ? EMPTY_ARRAY : members.filter((m) => passesBase(m) && valueAxes.every((ax) => axisPasses(ax, m)))),
    [serverList, members, passesBase, valueAxes],
  );
  /** « · 퇴사 {r}명 숨김»의 r — 다른 거르기는 그대로 둔 채 재직상태만 «전체»로 하면 더 보일 사람(PW-3628). 처음 값일 때만 센다. */
  const hiddenResigned = useMemo(
    () => (serverList ? (serverList.hiddenResigned ?? 0) : status === STATUS_WORKING
      ? members.filter((m) => !isEmployedRow(m) && passesBase(m, 'all') && valueAxes.every((ax) => axisPasses(ax, m))).length
      : 0),
    [serverList, members, passesBase, valueAxes, status],
  );
  /** 깔때기 «값 없음 (N명)»의 N — 다른 거르기 · 검색은 그대로 두고 이 열만 «값 없음»으로 바꾸면 남을 사람 수(깔때기를 열 때 센다). */
  const emptyCountOf = (key) => (serverList ? (serverList.emptyCounts?.[key] ?? 0) : members.filter((m) => passesBase(m)
    && valueAxes.every((ax) => (ax.key === key ? axisPasses(ax, m, LIST_EMPTY) : axisPasses(ax, m)))).length);

  // 대표 행은 필터·정렬과 무관하게 최상단 고정 (§3.1).
  // [실패 행만 보기]는 다른 필터와 무관하게 실패한 사람만 보인다 — 필터에 가려 실패 행이 안 보이면 안 된다.
  /* 열 머리 정렬 (PW-1545 · admin-spec §3.1 «정렬 · 고정 열») — 필터 · 검색 결과 **전체**를 줄 세운 뒤 쪽을 나눈다.
     값은 저장된 값이다 — 표에서 고친 저장 전 칸으로 줄이 움직이지 않는다(§3.1-G «쪽 · 필터 · 정렬» · E1).
     소속은 주 소속 경로(소속 칸 맨 위 칩과 같은 경로). 규칙은 `employeesListSort.js`. */
  const deptPathOf = useCallback((m) => {
    const legacy = legacyDeptOf(m);
    const list = Array.isArray(m.depts) && m.depts.length > 0 ? m.depts : legacy ? [{ name: legacy, isPrimary: true }] : [];
    // 개인 직속은 보이는 글자로 줄 선다 · «미배정»(null)은 맨 뒤(PW-2927 · `employeesListSort.js`).
    if (list.length === 0) return directLabelOf(m);
    const primary = list.find((d) => d.isPrimary) || list[0];
    const entry = primary.orgUnitId ? findOrgEntry(orgTree, primary.orgUnitId) : primaryOrgEntry(orgTree, m.orgUnitIds);
    return entry?.pathLabel || primary.name || null;
  }, [orgTree]);
  const failedView = failedOnly && failedIds.size > 0;
  const paged = Boolean(serverList?.paged) && !failedView;
  const ordered = useMemo(
    () => (serverList && !(failedOnly && failedIds.size > 0)
      // 서버 모드 — 서버가 거르고 줄 세운 순서 그대로. 아직 받지 않은 줄은 id 만 든 자리(PW-1137)
      ? ((serverList.paged ? serverList.orderIds ?? serverList.pageIds : serverList.ids) ?? EMPTY_ARRAY).map((id) => memberById.get(id) ?? { id, partialRow: true })
      : sortListMembers(
        failedOnly && failedIds.size > 0 ? members.filter((m) => failedIds.has(String(m.id))) : filtered,
        sort,
        { orders: sortOrders, deptPathOf },
      )),
    [serverList, memberById, filtered, failedOnly, failedIds, members, sort, sortOrders, deptPathOf],
  );
  // 탭 숫자 = 검색 옆 인원(PW-3627) — 서버 모드에서 받는 중이면 받기 전 값을 «0»으로 바꾸지 않고 둔다
  const listCount = paged ? (serverList.total ?? 0) : ordered.length;
  const orderKnown = !paged || Boolean(serverList.orderIds);
  const visibleCount = serverList && (serverList.loading || !(serverList.paged ? serverList.pageIds : serverList.ids)) ? null : listCount;
  const onVisibleCountRef = useRef(onVisibleCountChange);
  useEffect(() => { onVisibleCountRef.current = onVisibleCountChange; }, [onVisibleCountChange]);
  useEffect(() => { if (visibleCount !== null) onVisibleCountRef.current?.(visibleCount); }, [visibleCount]);
  /* 상세 페이지의 이전/다음 순서(PW-2797) — 누른 순간의 필터 · 정렬 결과 전체(쪽 무관)를 함께 넘긴다 */
  const onOpenEdit = (m) => (orderKnown
    ? onOpenEditWithOrder(m, ordered)
    : onOpenEditWithOrder(m, ordered, serverList.onNeedOrder()));
  function toggleSort(colId) {
    setSort(nextListSort(sort, colId));
    setPage(1);
  }

  const totalPages = Math.max(1, Math.ceil(listCount / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageSlice = paged
    ? (serverList.pageIds ?? EMPTY_ARRAY).map((id) => memberById.get(id) ?? { id, partialRow: true })
    : ordered.slice((safePage - 1) * pageSize, safePage * pageSize);
  // 서버 모드는 다 받은 줄만 그린다 — 덜 받은 줄은 받는 동안 «불러오는 중» 한 줄(PW-1137)
  const pageTurning = paged && serverList.page !== safePage;
  const pageRows = pageTurning ? EMPTY_ARRAY : serverList ? pageSlice.filter((m) => !m.partialRow) : pageSlice;
  const pageWaiting = Boolean(serverList) && (serverList.loading || (pageTurning && !serverList.failed) || pageRows.length < pageSlice.length);
  /** 전원의 순서가 있어야 하는 일 — 이미 알면 바로, 쪽만 받았으면 순서를 받은 뒤에 한다(그 사이 거르기가 바뀌었거나 못 받으면 하지 않는다). */
  const orderJobRef = useRef(null);
  useLayoutEffect(() => { orderJobRef.current = { orderKnown, ordered, memberById, serverList }; });
  const withOrder = useCallback((run) => {
    const now = orderJobRef.current;
    if (now.orderKnown) { run(now.ordered); return; }
    now.serverList.onNeedOrder().then((ids) => {
      if (ids) run(ids.map((id) => orderJobRef.current.memberById.get(id) ?? { id, partialRow: true }));
    }, () => {});
  }, []);

  /* «내역 보기» 줄을 누르면 그 사람이 있는 쪽으로 간다 (PW-1333 · admin-spec §3.1-G «내역 보기»).
     `tableEdit.focus` = `{ id, token }` — 토큰이 바뀔 때 한 번. 필터에 가려진 사람이면 옮기지 않고
     `tableEdit.onFocusHidden()` 으로 부르는 쪽에 알린다(토스트는 그쪽 몫 — 부모 상태를 바꾸므로 효과에서 부른다). */
  const focusToken = tableEdit?.focus?.token ?? null;
  const focusRef = useRef({ tableEdit, pageSize });
  useLayoutEffect(() => { focusRef.current = { tableEdit, pageSize }; });
  /* 토큰은 앱이 지우지 않으므로 표를 다시 열 때 처음 그릴 때의 토큰은 건너뛴다(아래 «틀린 칸»과 같다 · PW-2954). */
  const seenFocusToken = useRef(focusToken);
  useEffect(() => {
    if (focusToken == null || focusToken === seenFocusToken.current) return;
    seenFocusToken.current = focusToken;
    const { tableEdit: te0, pageSize: size } = focusRef.current;
    withOrder((rows) => {
      const at = rows.findIndex((r) => String(r.id) === String(te0?.focus?.id));
      if (at < 0) te0?.onFocusHidden?.();
      else setPage(Math.floor(at / size) + 1);
    });
  }, [focusToken, withOrder]);

  /* ── 행 선택 (PW-608 · 기획 §3.1) ─────────────────────────────────────────
   * 체크박스는 **편집 권한이 있을 때만** 세운다. 골라도 할 수 있는 일이 없는 선택을
   * 만들지 않는다 — 내보내기 범위 ② 도 어드민 전용이라 권한 없는 사람에게는 체크칸이
   * 아무 데도 닿지 않는다.
   * -------------------------------------------------------------------------- */
  const selectable = canEdit === true;
  /* pivit-work PW-3941 — 이 줄의 사람을 고칠 수 없나(«보기»로만 닿는 사람) — 행 ⋯ 와 소속 · 스쿼드 · 매니저 칸이 같이 본다 */
  const isEditOff = (m) => (typeof rowEditHidden === 'function' ? !!rowEditHidden(m) : !!rowEditHidden);
  /* 고른 사람 중 **아직 명부에 있는 사람**만 센다. 필터로 화면에서 사라진 사람은 그대로
     세지만(정책 §9 E5), 명부에서 아예 없어진 사람(퇴사 처리·삭제)까지 세면 화면의 N 과
     파일의 행 수가 갈린다. */
  const selectedRows = useMemo(
    () => (selectable ? members.filter((m) => selectedIds.has(m.id)) : []),
    [selectable, members, selectedIds],
  );
  const selectedCount = selectedRows.length;
  /* 체크한 사람 가운데 지금 필터 · 검색에 가려진 사람 (PW-2814 · §3.1-G-1 ② 안전장치) — 체크는 필터를 바꿔도 남으므로
     열 머리 ▾ «한 번에 넣기» · «소속 일괄 이동»이 «지금 안 보이는 {k}명 포함»을 말한다. */
  const shownIdSet = useMemo(() => new Set(ordered.map((m) => m.id)), [ordered]);
  const hiddenCheckedIds = orderKnown ? selectedRows.filter((m) => !shownIdSet.has(m.id)).map((m) => m.id) : [];
  const hiddenChecked = hiddenCheckedIds.length;
  const wantsOrder = paged && !orderKnown && !serverList.loading && Boolean(serverList.pageIds) && (selectedCount > 0 || Boolean(tableEdit?.footer));
  useEffect(() => { if (wantsOrder) withOrder(() => {}); }, [wantsOrder, withOrder]);
  /* 헤더 체크박스는 **지금 보고 있는 쪽**만 켜고 끈다. 안 보이는 쪽까지 켜면 「몇 명을
     골랐나」를 화면이 말해 주지 않은 채 숫자만 뛴다. */
  const pageAllChecked = pageRows.length > 0 && pageRows.every((m) => selectedIds.has(m.id));
  function toggleRow(id) {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }
  function togglePage() {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (pageAllChecked) pageRows.forEach((m) => next.delete(m.id));
      else pageRows.forEach((m) => next.add(m.id));
      return next;
    });
  }

  /**
   * 일괄 «소속 추가» 적용 (PW-608 · PW-373 계약 승계).
   *
   * 🔴 각자의 「기존 + 추가」를 여기서 합성하지 않는다. 합성이 틀리는 순간이 곧 소속
   * 소실이고 그것이 PW-326 의 발단이었다 — 고른 사람 id 와 고른 조직 id 만 넘긴다.
   */
  async function applyBulkOrgAppend(unitIds) {
    setBulkOrgOpen(false);
    if (!onAppendAffiliations || !unitIds || unitIds.length === 0) return;
    const memberIds = selectedRows.map((m) => m.id);
    if (memberIds.length === 0) return;
    await onAppendAffiliations(memberIds, unitIds);
  }

  /* 드롭다운 항목 (PW-608 에서 1종 → PW-610 에서 4종).
     처리를 주입받지 못한 항목은 배열에 들어가지 않고, 배열이 비면 `BulkMenu` 가
     트리거째 렌더하지 않는다.

     🔴 나열 순서는 기획서 §3.1 그대로다 — 매니저 일괄 배정 / 소속 일괄 추가 /
     상태 일괄 변경 / 일괄 비활성화. 파괴적인 것(비활성화)이 맨 아래인 것도 그 절이
     정한 순서이고, 손이 미끄러져 눌리는 자리에 두지 않는다는 뜻이다. */
  const bulkItems = [];
  if (selectable && onAssignManagerBulk) {
    bulkItems.push({
      id: 'manager-assign',
      label: labels.listBulk.managerAssign,
      onPick: () => setBulkModal('manager'),
    });
  }
  if (selectable && onOpenBulkAppend) {
    bulkItems.push({
      id: 'org-append',
      label: labels.listBulk.orgAppend,
      onPick: () => onOpenBulkAppend(selectedRows.map((m) => m.id)),
    });
  } else if (selectable && onAppendAffiliations && orgUnits.length > 0) {
    bulkItems.push({
      id: 'org-append',
      label: labels.listBulk.orgAppend,
      onPick: () => setBulkOrgOpen(true),
    });
  }
  /* «소속 일괄 이동» (PW-2814 · §3.1-G-1 ③) — «소속 일괄 추가» 바로 아래. 체크한 사람 전부(필터에 가려진 사람 포함)가 대상이고,
     창은 부르는 쪽이 그린다(주 소속만 옮기는 계산은 서버가 한다 — 여기서 소속을 합성하지 않는다).
     조직 목록이 비어도(못 불러왔어도) 메뉴는 남긴다 — 창의 트리 자리가 «조직 목록을 불러오지 못했어요» + [다시 불러오기]를
     보인다(§3.1-G-1 ③ «늦거나 실패할 때»). */
  if (selectable && onBulkMoveAffiliations) {
    const overMax = orgMoveMax != null && selectedRows.length > orgMoveMax;
    bulkItems.push({
      id: 'org-move',
      label: overMax ? labels.listBulk.orgMoveOverMax : labels.listBulk.orgMove,
      disabled: overMax,
      hint: overMax ? labels.listBulk.orgMoveOverMaxHint : undefined,
      onPick: () => onBulkMoveAffiliations(selectedRows.map((m) => m.id), hiddenCheckedIds),
    });
  }
  if (selectable && onBulkChangeStatus) {
    bulkItems.push({
      id: 'status-change',
      label: labels.listBulk.statusChange,
      onPick: () => setBulkModal('status'),
    });
  }
  /* 파괴적인 「일괄 비활성화」 **앞**에 둔다 — 기획 §3.1 이 정한 「손이 미끄러져
     눌리는 자리에 파괴적인 것을 두지 않는다」 를 지키면서 값 편집끼리 붙는다. */
  if (selectable && onBulkEditFields) {
    const overMax = bulkEditFieldsMax != null && selectedRows.length > bulkEditFieldsMax;
    bulkItems.push({
      id: 'fields-edit',
      label: overMax
        ? fill(labels.listBulk.fieldsEditOverMax, { max: bulkEditFieldsMax })
        : labels.listBulk.fieldsEdit,
      disabled: overMax,
      hint: overMax ? fill(labels.listBulk.fieldsEditOverMaxHint, { max: bulkEditFieldsMax }) : undefined,
      onPick: () => onBulkEditFields(selectedRows.map((m) => m.id)),
    });
  }
  /* [PW-1331 · PW-1352] 고른 사람을 그대로 넘긴다 — 가입한 사람·퇴사자를 세어 확인 창에 «건너뜁니다»로
     알리고, 모두 가입했으면 창 대신 토스트를 띄우는 것은 부르는 쪽이다(admin-spec §3.1-D 엣지 ①). */
  if (selectable && onInviteMembers) {
    bulkItems.push({
      id: 'invite-send',
      label: labels.listBulk.inviteSend,
      onPick: () => onInviteMembers(selectedRows.map((m) => m.id)),
    });
  }
  /* 「선택한 줄 복사」 (pivit-work PW-3601) — 기획 §3.1 «일괄 처리 드롭다운» «맨 아래(등록 취소 구분선 위)». 고치지 않는 항목이라 비활성화 · 등록 취소보다 위다. */
  if (selectable && onCopySelectedRows) {
    bulkItems.push({
      id: 'copy-rows',
      label: labels.listBulk.copyRows,
      onPick: () => {
        const shown = cols.filter((c) => c.id !== 'select' && c.id !== 'actions');
        // 다른 쪽 사람의 새 열 값은 아직 받지 않았다 — 먼저 받고, 못 받으면 빈칸으로 복사하지 않는다(PW-4306)
        const need = extraShown.filter((c) => c.group !== 'pay').map((c) => c.id);
        const payloadOf = (cellOf) => ({
          paySkipped: extraShown.some((c) => c.group === 'pay'),
          columns: shown.map((c) => ({ id: c.id, label: c.label })),
          rows: selectedRows.map((m) => ({
            id: m.id,
            cells: Object.fromEntries(shown.map((c) => [c.id, extraById.has(c.id) ? extraTextOf(m, c.id, cellOf) : plainTextOf(m, c.id)])),
          })),
        });
        const ids = selectedRows.map((m) => m.id);
        onCopySelectedRows(need.length > 0 && extraCols.load ? extraCols.load(ids, need).then(payloadOf) : payloadOf(extraCols?.cell));
      },
    });
  }
  if (selectable && onCancelRegistration) {
    bulkItems.push({
      id: 'cancel-registration',
      label: labels.listBulk.cancelRegistration,
      danger: true,
      onPick: () => onCancelRegistration(selectedRows.map((m) => m.id)),
    });
  }
  if (selectable && onBulkDeactivate) {
    bulkItems.push({
      id: 'deactivate',
      label: labels.listBulk.deactivate,
      onPick: () => setBulkModal('deactivate'),
    });
  }
  const filterSearch = { placeholder: labels.filters.search, noResult: labels.filters.searchNoResult };
  const hasFilter = q || dept !== LIST_ALL || squad !== LIST_ALL || position !== LIST_ALL
    || level !== LIST_ALL || family !== LIST_ALL || ladder !== LIST_ALL || duty !== LIST_ALL
    || category !== LIST_ALL || bizTitle !== LIST_ALL
    || location !== LIST_ALL || country !== LIST_ALL || building !== LIST_ALL
    || empType !== LIST_ALL || mgrFilter !== 'all' || status !== STATUS_WORKING
    || roleFilter !== LIST_ALL || addedRange !== null
    || jobRankF !== LIST_ALL || scheduleF !== LIST_ALL || fteF !== LIST_ALL
    || hrbpF !== LIST_ALL || nameEnF !== LIST_ALL || hireDateF !== LIST_ALL || referrerF !== LIST_ALL
    || entityF !== LIST_ALL;

  /* 선택 적용을 끈 항목의 거르기는 함께 푼다 (PW-3188 · admin-spec §3.1-G-2 E19). 끄면 열 · ⚙ 항목 · 깔때기가
     사라지는데 값만 남으면 «보이지 않는 거르기»로 목록이 좁혀진 채 이유가 안 보인다. 직종도 같은 꼴이라 함께 본다.
     🔴 «꺼졌다»가 확실할 때(`=== false`)만 푼다 — 회사 설정을 아직 못 받았으면(값 없음) 다른 화면에 다녀와
     되살린 거르기(PW-157)를 지우지 않는다. 그동안은 아래 칩이 남아 보이고 ✕ 로 풀 수 있다. */
  // 렌더 중에 맞춘다(효과 안 setState 는 한 번 더 그린다) — 같은 컴포넌트의 조건부 setState 라 React 가 곧바로 다시 그린다.
  if (optionalFields.business_title === false && bizTitle !== LIST_ALL) setBizTitle(LIST_ALL);
  if (optionalFields.job_category === false && category !== LIST_ALL) setCategory(LIST_ALL);
  // 법인이 다시 하나가 됐거나 고른 법인이 지워졌으면 거르기를 푼다 — 아직 못 받았으면(undefined) 둔다
  if (legalEntities !== undefined && entityF !== LIST_ALL && !legalEntities?.list.some((e) => e.id === entityF)) {
    setEntityF(LIST_ALL);
    setEntityConcurrent(false);
  }

  function resetFilters() {
    setQ(''); setDept(LIST_ALL); setSquad(LIST_ALL); setPosition(LIST_ALL); setLevel(LIST_ALL);
    setFamily(LIST_ALL); setLadder(LIST_ALL); setDuty(LIST_ALL); setLocation(LIST_ALL);
    setCategory(LIST_ALL); setBizTitle(LIST_ALL);
    setCountry(LIST_ALL); setBuilding(LIST_ALL);
    setEmpType(LIST_ALL); setMgrFilter('all'); setStatus(STATUS_WORKING);
    setRoleFilter(LIST_ALL); setAddedAt(LIST_ALL); setPage(1);
    setJobRankF(LIST_ALL); setScheduleF(LIST_ALL); setFteF(LIST_ALL);
    setHrbpF(LIST_ALL); setNameEnF(LIST_ALL); setHireDateF(LIST_ALL); setReferrerF(LIST_ALL);
    setEntityF(LIST_ALL); setEntityConcurrent(false);
    setLadderCleared(false);
  }

  /** 직군을 바꾸면 그 밑에 속하지 않게 된 직렬·직무 필터를 푼다 — 안 풀면 0건인 채 이유가 안 보인다. */
  function changeFamily(v) {
    setFamily(v);
    /* 직렬 · 직무의 «값 없음»은 풀지 않는다 — 빈 값은 어느 짝과도 어긋나지 않는다(§3.1-G-2 «셋째 회차» E22). */
    const cleared = v !== LIST_ALL && ladder !== LIST_ALL && ladder !== LIST_EMPTY
      && !narrowByParent(axis.ladders ?? [], axis.laddersByFamily, v).includes(ladder);
    if (cleared) {
      setLadder(LIST_ALL);
      if (duty !== LIST_EMPTY) setDuty(LIST_ALL);
    }
    // 조용히 풀면 고른 직렬이 왜 사라졌는지 모른다 — 다음 조작까지 한 줄로 알린다(admin-spec §3.1).
    setLadderCleared(cleared);
    setPage(1);
  }
  function changeLadder(v) {
    setLadder(v);
    if (v !== LIST_ALL && duty !== LIST_ALL && duty !== LIST_EMPTY
      && !narrowByParent(axis.duties ?? [], axis.dutiesByLadder, v).includes(duty)) {
      setDuty(LIST_ALL);
    }
    setPage(1);
  }

  const cl = labels.listCols.cols;
  // 연봉 열은 ⚙ 로 켜도 열람 권한이 없으면 뜨지 않는다 — 두 겹으로 막는다.
  /**
   * 이 열을 지금 보여도 되는가 — 세 겹이다.
   *   ① ⚙ 에서 켜져 있는가
   *   ② 연봉은 열람 권한이 있는가 (⚙ 로 켜도 권한이 없으면 안 뜬다)
   *   ③ 선택 적용 항목이면 **워크스페이스가 그 항목을 쓰기로 했는가** (PW-502)
   * ③ 을 ⚙ 로 대신할 수 없다 — ⚙ 는 「내가 지금 보고 싶은가」이고, ③ 은 「이 회사가
   * 이 항목을 쓰는가」다. 안 쓰는 회사에는 켤 수 있는 항목으로도 보이면 안 된다.
   */
  const optOn = (id) => optCols[id] !== false && optAvailable(id);
  const optAvailable = (id) => {
    if (id === 'salary' && !canViewSalary) return false;
    // 내부 추천인은 어드민(HR)만(pivit-work PW-3618 · §3.2.2 «누가 보나») — 앱이 후보를 null 로 주면 열도 없다
    if (id === 'referrer' && referrerHidden) return false;
    if (id === 'clockInLast' && !clockInColumn) return false;
    if (id === 'legalEntity' && !legalEntities) return false;
    const field = LIST_OPTIONAL_COLS.find((c) => c.id === id)?.optionalField;
    return !field || optionalFields[field] === true;
  };
  const extraShown = extraAll.filter((c) => optCols[c.id] === true);
  const buildCols = (optOn, extras) => [
    /* 체크박스 — 상시 컬럼 **첫 항목**이다(§3.1). 권한이 없으면 열째 없다. */
    ...(selectable ? [{ id: 'select', label: '', width: 40 }] : []),
    { id: 'name', label: cl.name, width: 200 },
    ...(optOn('displayName') ? [{ id: 'displayName', label: cl.displayName, width: 130 }] : []),
    { id: 'email', label: cl.email, width: 200 },
    ...(optOn('phone') ? [{ id: 'phone', label: cl.phone, width: 130 }] : []),
    ...(optOn('employeeCode') ? [{ id: 'employeeCode', label: cl.employeeCode, width: 100 }] : []),
    // 🔴 「부서」 가 아니라 「소속(기능조직)」 이다 — 스쿼드와 나란히 두면 두 축이 같은
    //    것처럼 읽힌다(SQ1). 시트 뷰의 같은 열도 같은 이름을 쓴다.
    { id: 'dept', label: cl.dept, width: 180 },
    ...(optOn('legalEntity') ? [{ id: 'legalEntity', label: cl.legalEntity, width: 120 }] : []),
    { id: 'squads', label: cl.squads, width: 150 },
    /* 🔴 인사 분류 8열은 «두 덩어리» 순서다 (PW-547 · 2026-08-30 정기미팅 §7 ·
       David 확정). ① 직종 → 직군 → 직렬 → 직무 «일의 분류» 다음에
       ② 직책 → 직급 → 직위 → 직함 «사람의 위치·호칭».
       종전에는 직책·직급이 직군·직렬 앞이라 두 축이 섞여 읽혔다.
       `jobTitle` 은 **직렬**의 옛 열 id 다(2026-08-10 M5-b, 이름만 남았다). */
    ...(optOn('jobCategory') ? [{ id: 'jobCategory', label: cl.jobCategory, width: 100 }] : []),
    { id: 'jobFamily', label: cl.jobFamily, width: 100 },
    { id: 'jobTitle', label: cl.jobTitle, width: 120 },
    { id: 'jobDuty', label: cl.jobDuty, width: 140 },
    { id: 'jobPosition', label: cl.jobPosition, width: 100 },
    { id: 'jobLevel', label: cl.jobLevel, width: 100 },
    ...(optOn('jobRank') ? [{ id: 'jobRank', label: cl.jobRank, width: 100 }] : []),
    /* 직함 — ② 덩어리의 맨 뒤(대외 명칭). 근무 위치 앞이라는 자리는 그대로다. */
    ...(optOn('businessTitle') ? [{ id: 'businessTitle', label: cl.businessTitle, width: 110 }] : []),
    /* 고용형태·근무지·FTE 는 머리에 «발령» 표시와 ▾ 가 함께 선다 — 머리 칸 안쪽 폭(열 폭 − 여백 24)이 그 합보다 넓어야
       ▾ 가 칸 선 밖으로 나가지 않는다(PW-2917 실측: 근무지 106 · 고용형태 87 · FTE 66px). */
    { id: 'employmentType', label: cl.employmentType, width: 116 },
    ...(optOn('workSchedule') ? [{ id: 'workSchedule', label: cl.workSchedule, width: 110 }] : []),
    ...(optOn('clockInLast') ? [{ id: 'clockInLast', label: cl.clockInLast, width: 200 }] : []),
    /* 140 — 상태 배지 밑에 「퇴직 예정 D-n」·「Past last day」가 쌓인다(PW-939). 표가 고정 폭이라
       100 이면 「퇴직 예정 D-」 에서 숫자가 잘렸다(브라우저 실측: 칸 76px · 배지 92px, 「퇴직 예정 D-365」 108px). */
    { id: 'employmentStatus', label: cl.employmentStatus, width: 140 },
    ...(optOn('workCountry') ? [{ id: 'workCountry', label: cl.workCountry, width: 136 }] : []),
    ...(optOn('workLocation') ? [{ id: 'workLocation', label: cl.workLocation, width: 136 }] : []),
    /* FTE — 도시 뒤 (admin-spec §3.1 ⚙ 정본표). */
    ...(optOn('ftePercent') ? [{ id: 'ftePercent', label: cl.ftePercent, width: 96 }] : []),
    ...(optOn('workBuilding') ? [{ id: 'workBuilding', label: cl.workBuilding, width: 120 }] : []),
    { id: 'manager', label: cl.manager, width: 150 },
    ...(optOn('squadLead') ? [{ id: 'squadLead', label: cl.squadLead, width: 130 }] : []),
    ...(optOn('hrbp') ? [{ id: 'hrbp', label: cl.hrbp, width: 120 }] : []),
    ...(optOn('nameEn') ? [{ id: 'nameEn', label: cl.nameEn, width: 130 }] : []),
    ...(optOn('referrer') ? [{ id: 'referrer', label: cl.referrer, width: 120 }] : []),
    { id: 'hireDate', label: cl.hireDate, width: 110 },
    ...(optOn('finalGrade') ? [{ id: 'finalGrade', label: cl.finalGrade, width: 100 }] : []),
    /* 연봉 — 확정등급 바로 뒤 (admin-spec §3.1 ⚙ 정본표). */
    ...(optOn('salary') ? [{ id: 'salary', label: cl.salary, width: 120 }] : []),
    ...(optOn('terminationDate') ? [{ id: 'terminationDate', label: cl.terminationDate, width: 110 }] : []),
    ...(optOn('education') ? [{ id: 'education', label: cl.education, width: 120 }] : []),
    ...extras.map((c) => ({ id: c.id, label: c.label, width: extraColWidth(c.id) })),
    { id: 'actions', label: '', width: 90 },
  ];
  const cols = buildCols(optOn, extraShown);
  // 열이 스물 가까이 늘면 고정 minWidth 로는 칸이 눌려 글자가 세로로 쪼개진다.
  // **보이는 열 폭의 합**으로 잡고, 넘치는 만큼은 가로 스크롤로 읽는다.
  const minWidth = cols.reduce((n, c) => n + c.width, 0);

  /* ── 모든 필드 보기 · 묶음 · 바로 가기 (pivit-work PW-4306 · admin-spec §3.1-I) ── */
  const pickCols = buildCols(optAvailable, extraAll)
    .filter((c) => c.id !== 'select' && c.id !== 'actions')
    .map((c) => {
      const locked = !extraById.has(c.id) && !(c.id in LIST_DEFAULT_OPT_COLS);
      return {
        id: c.id,
        label: c.label,
        group: extraById.get(c.id)?.group ?? COLUMN_GROUPS[0],
        locked,
        on: locked || (extraById.has(c.id) ? optCols[c.id] === true : optCols[c.id] !== false),
      };
    });
  /** 새 열 목록이 오기 전에는 무엇이 «모두»인지 모른다 — 그때 켜면 돌아갈 열을 잃는다(PW-4306). */
  const allColsKnown = !extraCols || extraCols.ready !== false;
  const allColsOn = allColsKnown && pickCols.every((c) => c.on);
  const setColsOn = (ids, on) => {
    const changed = Object.fromEntries(ids.map((id) => [id, on]));
    setOptCols({ ...optCols, ...changed }, { changed });
  };
  const resetCols = () => setOptCols(LIST_DEFAULT_OPT_COLS, {
    changed: { ...LIST_DEFAULT_OPT_COLS, ...Object.fromEntries(extraAll.map((c) => [c.id, false])) },
  });
  const tableBoxRef = useRef(null);
  const [seenGroup, setSeenGroup] = useState(COLUMN_GROUPS[0]);
  const scrollBox = () => tableBoxRef.current?.querySelector('[data-testid="employees-list-table-wrap"]');
  const toggleAllCols = () => {
    if (allColsOn) {
      setOptCols(colsBefore ?? LIST_DEFAULT_OPT_COLS, { restored: true });
    } else {
      const changed = Object.fromEntries(pickCols.filter((c) => !c.locked).map((c) => [c.id, true]));
      setOptCols({ ...optCols, ...changed }, { before: optCols, changed });
    }
    const box = scrollBox();
    if (box) box.scrollLeft = 0;
    setSeenGroup(COLUMN_GROUPS[0]);
  };
  const liveGroups = COLUMN_GROUPS
    .map((g) => ({ g, list: pickCols.filter((c) => c.group === g && c.on) }))
    .filter((x) => x.list.length > 0);
  const groupStarts = new Set(liveGroups.slice(1).map((x) => x.list[0].id));
  /** 그 묶음의 첫 열이 고정 열(체크박스 · 이름) 바로 오른쪽에 오는 가로 자리. */
  const groupLeft = (box, g) => {
    if (g === COLUMN_GROUPS[0]) return 0;
    const first = liveGroups.find((x) => x.g === g)?.list[0];
    const head = first && box.querySelector(`[data-testid="list-head-${first.id}"]`);
    const pinned = cols.filter((c) => c.id === 'select' || c.id === 'name').reduce((n, c) => n + c.width, 0);
    if (!head) return 0;
    // 머리 칸은 붙는 칸이라 offsetLeft 가 표가 아닌 바깥 기준이다 — 표 틀과의 거리로 잰다
    const inTable = head.getBoundingClientRect().left - box.getBoundingClientRect().left + box.scrollLeft;
    return Math.max(0, inTable - pinned);
  };
  const jumpToGroup = (g) => {
    const box = scrollBox();
    if (box) box.scrollLeft = groupLeft(box, g);
    setSeenGroup(g);
  };
  const onTableScroll = () => {
    const box = scrollBox();
    if (!box || liveGroups.length < 2) return;
    // 맨 끝까지 밀면 마지막 묶음이다 — 폭이 좁은 마지막 묶음은 첫 열이 왼쪽까지 오지 못한다
    const atEnd = box.scrollLeft > 0 && box.scrollLeft + box.clientWidth >= box.scrollWidth - 2;
    setSeenGroup(atEnd
      ? liveGroups[liveGroups.length - 1].g
      : liveGroups.reduce((cur, x) => (groupLeft(box, x.g) <= box.scrollLeft + 2 ? x.g : cur), liveGroups[0].g));
  };
  const currentGroup = liveGroups.some((x) => x.g === seenGroup) ? seenGroup : COLUMN_GROUPS[0];

  /* 열 머리 깔때기의 거르기 (PW-3188 · admin-spec §3.1-G-2 · 종전 PW-1545 의 «머리 ▾ · 필터 줄» 두 자리를 하나로).
     열 id → 거르기. 거르는 자리는 그 열 머리 깔때기 하나다 — 소속 · 재직상태도 머리로 왔고, ⚙ 로 끈 열은 ⚙ 에서 켠 뒤
     머리에서 고른다(종전 «열이 안 보이는 필터는 필터 줄로 돌아온다»는 걷었다). 권한 · 추가된 날은 표에 열이 없어
     이름 머리 깔때기 한 목록에 두 묶음으로 간다(아래 `nameFilterChips` · «둘째 회차» 물음 1).
     🔴 적은 순서가 표의 열 순서다 — 칩 줄도 이 순서로 선다. 값 · 판정 · 1쪽 이동은 그대로다. */
  /* 깔때기가 없던 6열(PW-3299)의 목록 — «전체»뿐이고 맨 아래에 «값 없음 (N명)»이 붙는다(`emptyOption`). */
  const ONLY_ALL = [{ id: LIST_ALL, label: allLabel }];
  const headFilters = {
    dept: { testId: 'list-filter-dept', unavailable: orgUnitsFailed, menuLabel: labels.filters.dept, value: dept, all: LIST_ALL, options: depts, searchable: true, onChange: (v) => { setDept(v); setPage(1); } },
    squads: { testId: 'list-filter-squads', emptyOption: true, unavailable: squadsFailed, menuLabel: labels.filters.squad, value: squad, all: LIST_ALL, options: squads, searchable: true, onChange: (v) => { setSquad(v); setPage(1); } },
    ...(optionalFields.job_category === true
      ? { jobCategory: { testId: 'list-filter-jobCategory', emptyOption: true, menuLabel: labels.filters.jobCategory, value: category, all: LIST_ALL, options: categories, searchable: true, onChange: (v) => { setCategory(v); setPage(1); } } }
      : {}),
    jobFamily: { testId: 'list-filter-jobFamily', emptyOption: true, unavailable: fieldOptionsFailed, menuLabel: labels.filters.family, value: family, all: LIST_ALL, options: families, searchable: true, onChange: changeFamily },
    jobTitle: { testId: 'list-filter-jobTitle', emptyOption: true, unavailable: fieldOptionsFailed, menuLabel: labels.filters.ladder, value: ladder, all: LIST_ALL, options: ladders, searchable: true, onChange: (v) => { setLadderCleared(false); changeLadder(v); } },
    jobDuty: { testId: 'list-filter-jobDuty', emptyOption: true, unavailable: fieldOptionsFailed, menuLabel: labels.filters.duty, value: duty, all: LIST_ALL, options: duties, searchable: true, onChange: (v) => { setDuty(v); setPage(1); } },
    jobPosition: { testId: 'list-filter-jobPosition', emptyOption: true, menuLabel: labels.filters.position, value: position, all: LIST_ALL, options: positions, searchable: true, onChange: (v) => { setPosition(v); setPage(1); } },
    jobLevel: { testId: 'list-filter-jobLevel', emptyOption: true, menuLabel: labels.filters.level, value: level, all: LIST_ALL, options: levels, searchable: true, onChange: (v) => { setLevel(v); setPage(1); } },
    jobRank: { testId: 'list-filter-jobRank', emptyOption: true, menuLabel: labels.filters.jobRank ?? cl.jobRank, value: jobRankF, all: LIST_ALL, options: ONLY_ALL, searchable: false, onChange: (v) => { setJobRankF(v); setPage(1); } },
    ...(optionalFields.business_title === true
      ? { businessTitle: { testId: 'list-filter-businessTitle', emptyOption: true, menuLabel: labels.filters.businessTitle, value: bizTitle, all: LIST_ALL, options: bizTitles, searchable: true, onChange: (v) => { setBizTitle(v); setPage(1); } } }
      : {}),
    employmentType: { testId: 'list-filter-employmentType', emptyOption: true, menuLabel: labels.filters.employmentType, value: empType, all: LIST_ALL, options: empTypes, searchable: true, onChange: (v) => { setEmpType(v); setPage(1); } },
    workSchedule: { testId: 'list-filter-workSchedule', emptyOption: true, menuLabel: labels.filters.workSchedule ?? cl.workSchedule, value: scheduleF, all: LIST_ALL, options: ONLY_ALL, searchable: false, onChange: (v) => { setScheduleF(v); setPage(1); } },
    employmentStatus: { testId: 'list-filter-employmentStatus', menuLabel: labels.filters.status, value: status, all: STATUS_WORKING, options: statusOpts, searchable: false, onChange: (v) => { setStatus(v); setPage(1); } },
    workCountry: { testId: 'list-filter-workCountry', emptyOption: true, menuLabel: labels.filters.workCountry, value: country, all: LIST_ALL, options: countries, searchable: true, onChange: (v) => { setCountry(v); setPage(1); } },
    workLocation: { testId: 'list-filter-workLocation', emptyOption: true, menuLabel: labels.filters.workLocation, value: location, all: LIST_ALL, options: locations, searchable: true, onChange: (v) => { setLocation(v); setPage(1); } },
    ftePercent: { testId: 'list-filter-ftePercent', emptyOption: true, menuLabel: labels.filters.ftePercent ?? cl.ftePercent, value: fteF, all: LIST_ALL, options: ONLY_ALL, searchable: false, onChange: (v) => { setFteF(v); setPage(1); } },
    workBuilding: { testId: 'list-filter-workBuilding', emptyOption: true, menuLabel: labels.filters.workBuilding, value: building, all: LIST_ALL, options: buildings, searchable: true, onChange: (v) => { setBuilding(v); setPage(1); } },
    manager: { testId: 'list-filter-managerId', menuLabel: labels.filters.manager, value: mgrFilter, all: 'all', options: mgrOpts, searchable: true, onChange: (v) => { setMgrFilter(v); setPage(1); } },
    hrbp: { testId: 'list-filter-hrbp', emptyOption: true, menuLabel: labels.filters.hrbp ?? cl.hrbp, value: hrbpF, all: LIST_ALL, options: ONLY_ALL, searchable: false, onChange: (v) => { setHrbpF(v); setPage(1); } },
    nameEn: { testId: 'list-filter-nameEn', emptyOption: true, menuLabel: labels.filters.nameEn ?? cl.nameEn, value: nameEnF, all: LIST_ALL, options: ONLY_ALL, searchable: false, onChange: (v) => { setNameEnF(v); setPage(1); } },
    hireDate: { testId: 'list-filter-hireDate', emptyOption: true, menuLabel: labels.filters.hireDate ?? cl.hireDate, value: hireDateF, all: LIST_ALL, options: ONLY_ALL, searchable: false, onChange: (v) => { setHireDateF(v); setPage(1); } },
    referrer: { testId: 'list-filter-referrer', emptyOption: true, menuLabel: labels.filters.referrer, value: referrerF, all: LIST_ALL, options: ONLY_ALL, searchable: false, onChange: (v) => { setReferrerF(v); setPage(1); } },
  };
  /* ⚙ 메뉴의 작은 깔때기 — 거르기가 있는 열 항목에만(§3.1-G-2 «둘째 회차» 물음 3). */
  const filterableColIds = new Set(Object.keys(headFilters));
  /* 선택 바 «한 번에 넣기»의 칸 목록 — 지금 표에 보이는 열 가운데 한 번에 넣기 열을 표의 열 순서로(§3.1-G-2). */
  const fillCols = tableEdit ? cols.filter((c) => tableEdit.columns[c.id]?.fill) : [];
  /* 이름 머리 깔때기의 두 묶음 — 칩은 열 이름이 아니라 묶음 이름으로 따로 선다(«권한: 어드민 ✕» · «추가된 날: 9월 23일 ✕»). */
  const nameFilterChips = [
    ...(roleFilter !== LIST_ALL ? [{
      key: 'orgRole', label: labels.filters.role, valueText: filterOptionLabel(roleOpts, roleFilter),
      onRemove: () => { setRoleFilter(LIST_ALL); setPage(1); },
    }] : []),
    ...(addedRange ? [{
      key: 'addedAt', label: labels.filters.addedAt, valueText: formatAddedAtRange(addedAt),
      onRemove: () => { setAddedAt(LIST_ALL); setPage(1); },
    }] : []),
  ];
  /* 걸린 거르기 칩 — 열이 보이든(가로로 밀려 머리가 화면 밖이어도 · E13) ⚙ 로 껐든(거르기가 남는다) 모두 선다.
     칩 이름은 열 이름(⚙ 로 끈 열도 같은 이름 — 열 이름표에서), 없으면 거르기 이름. */
  /* 칩 값 글 — 값이 id · 코드인 거르기(소속 · 스쿼드 · 재직상태 · 매니저)는 목록에 없으면(지운 조직 · 주소로 온
     «대기») 그 id · 코드를 보이지 않는다(코드값 노출 금지 · 재직상태는 상태 이름표, 없으면 «—»).
     나머지(근무지 · 직급 · 직함 …)는 값 자체가 이름이라 목록에 없어도 그대로 보인다 — 0명이어도 무엇으로 걸렀는지 안다. */
  const CODE_VALUED_FILTERS = new Set(['dept', 'squads', 'employmentStatus', 'manager']);
  function chipValueText(colId, f) {
    // «값 없음» — 칩에 인원수를 싣지 않는다(§3.1-G-2 «셋째 회차» «칩»).
    if (f.value === LIST_EMPTY) return labels.filters.emptyValue;
    const found = f.options.some((o) => (typeof o === 'object' ? !o.group && o.id === f.value : o === f.value));
    if (found) return filterOptionLabel(f.options, f.value);
    if (!CODE_VALUED_FILTERS.has(colId)) return f.value;
    if (colId === 'employmentStatus' && f.value === 'all') return labels.filters.all;
    if (colId === 'employmentStatus' && labels.status?.[f.value]) return labels.status[f.value];
    return '';
  }
  const filterChips = [
    ...nameFilterChips,
    ...Object.entries(headFilters).filter(([, f]) => f.value !== f.all).map(([colId, f]) => ({
      key: colId,
      label: cl[colId] ?? f.menuLabel,
      valueText: chipValueText(colId, f),
      onRemove: () => f.onChange(f.all),
    })),
    /* 회사 설정을 아직 못 받아 머리 거르기에 없는 직종 · 직함도 값이 남아 있으면 칩으로 보인다 — 보이지 않는 거르기 0. */
    ...(!headFilters.jobCategory && category !== LIST_ALL
      ? [{ key: 'jobCategory', label: cl.jobCategory ?? labels.filters.jobCategory, valueText: category === LIST_EMPTY ? labels.filters.emptyValue : category, onRemove: () => { setCategory(LIST_ALL); setPage(1); } }]
      : []),
    ...(!headFilters.businessTitle && bizTitle !== LIST_ALL
      ? [{ key: 'businessTitle', label: cl.businessTitle ?? labels.filters.businessTitle, valueText: bizTitle === LIST_EMPTY ? labels.filters.emptyValue : bizTitle, onRemove: () => { setBizTitle(LIST_ALL); setPage(1); } }]
      : []),
  ];

  /* ── 표에서 바로 고치기 (PW-1333 · admin-spec §3.1-G) ──────────────────────────────────────
   * `tableEdit`(TableEdit) — 부르는 쪽이 저장 전 칸과 판정을 들고, 이 뷰는 칸을 그리고 입력을 연다.
   *   columns  { [열 id]: { key, kind: 'select'|'date'|'number'|'text', appointment?, fill? } }
   *            고칠 수 있는 열. 칸 목록은 §3.1-C 가 정본이라 부르는 쪽이 정한다.
   *   lockTips { [열 id]: 문구 } — 고칠 수 없는 칸(업무 이메일 등)에 마우스를 올리면 «고치는 곳».
   *   headTips { [열 id]: 문구 } — 머리 말풍선(소속 · 스쿼드 «팝업에서 바로 적용»).
   *   value(m, key) · drafted(m, key) · error(m, key) · locked(m, key)(잠긴 사유 | null)
   *   options(m, key) → [{ value, label }] | null(선택지를 못 불러옴 — 칸을 열지 않는다)
   *   label(key, value) — 고친 칸에 보일 글 · note(key) — 입력 아래 회색 한 줄
   *   onStart(m, key) → boolean(false 면 열지 않는다 — 50명 상한 등) · onChange(m, key, value)
   *   onFill(key, value, memberIds) — 열 머리 «체크한 N명에게 한 번에 넣기»(체크한 사람에게만)
   *   blockedReason — 저장 전 칸이 있으면 일괄 처리 · CSV 업로드를 끈 사유 · disabled — 저장 중
   *   focus { id, token } · onFocusHidden() — «내역 보기» 줄을 누르면 그 사람이 있는 쪽으로(위 `focusReq`)
   *   errorFocus { token } — 저장 바 «틀린 칸 N개» 를 누르면 표 순서로 첫 틀린 칸을 고른다(필터에 가려졌으면 onFocusHidden)
   *   onUndo() — 표의 칸에서 ⌘Z · onRevert(m, key, start) — Esc 로 그 칸에서 친 것만 되돌릴 때(없으면 onChange(start))
   *   footer — 표 아래 저장 바(부르는 쪽이 그린다) · labels — 문구
   */
  const te = tableEdit;
  const [editing, setEditing] = useState(null); // { id, colId, start } — 지금 입력이 열린 칸 하나
  /* 날짜 칸에 날짜로 못 읽는 글을 치고 닫으면 직전 값으로 돌아간다 — 말없이 돌지 않게 그 칸 아래에 알린다(PW-1333 4회차 ·
     «여러 칸 한 번에 고치기» 창의 dateReverted 와 같다). 그 칸을 다시 열면 지운다. { id, colId, typed } */
  const [dateNote, setDateNote] = useState(null);
  const editingRef = useRef(null);
  const editColIds = te ? cols.filter((c) => te.columns[c.id]).map((c) => c.id) : [];

  /* ── 칸 범위 고르기 · 복사 · 붙여넣기 (PW-2814 · admin-spec §3.1-G-1 ①) ──────────────────────────────
   * 범위는 «지금 쪽에 보이는 줄 × 표에 보이는 열»뿐이다 — 필터에 가려진 사람 · 다른 쪽 · ⚙ 로 끈 열은 들 수 없다
   * (2026-11-09 «보이는 사람 전부에 넣지 않는다»와 같은 사유). 체크박스 · 행 액션 열은 범위에 들지 않고, 열 전체 고르기는
   * 두지 않는다(머리 클릭 = 정렬). 끌지 않고 한 칸을 누르면 종전대로 그 칸 입력이 열린다.
   * 붙여넣기의 크기 규칙 · 이름 맞춤 · 50명은 저장 전 칸을 든 쪽(`te.onPaste`)이 정한다 — 여기서는 고른 칸과 글자만 넘긴다. */
  const rangeCols = te ? cols.filter((c) => c.id !== 'select' && c.id !== 'actions').map((c) => c.id) : [];
  const [rangeSel, setRangeSel] = useState(null); // { a: { r, c }, b: { r, c } } — r = 지금 쪽 줄 번호 · c = rangeCols 번호
  const rangeDragRef = useRef(false);
  const rangeBox = rangeSel
    ? {
        r0: Math.min(rangeSel.a.r, rangeSel.b.r), r1: Math.max(rangeSel.a.r, rangeSel.b.r),
        c0: Math.min(rangeSel.a.c, rangeSel.b.c), c1: Math.max(rangeSel.a.c, rangeSel.b.c),
      }
    : null;
  function inRange(ri, colId) {
    if (!rangeBox) return false;
    const ci = rangeCols.indexOf(colId);
    return ci >= rangeBox.c0 && ci <= rangeBox.c1 && ri >= rangeBox.r0 && ri <= rangeBox.r1;
  }
  function rangeDown(e, ri, colId) {
    if (!te || te.disabled || e.button !== 0) return;
    // 열린 입력 안에서 글자를 고르는 끌기는 범위가 아니다
    if (e.target instanceof Element && e.target.closest('input, textarea, .is-editing')) return;
    const c = rangeCols.indexOf(colId);
    if (c < 0) return;
    if (e.shiftKey && rangeSel) {
      e.preventDefault(); // 글자 선택이 아니라 범위 넓히기
      setRangeSel((sel) => ({ a: sel.a, b: { r: ri, c } }));
      return;
    }
    rangeDragRef.current = true;
    setRangeSel({ a: { r: ri, c }, b: { r: ri, c } });
  }
  function rangeEnter(ri, colId) {
    if (!rangeDragRef.current) return;
    const c = rangeCols.indexOf(colId);
    if (c < 0) return;
    setRangeSel((sel) => (sel && (sel.b.r !== ri || sel.b.c !== c) ? { a: sel.a, b: { r: ri, c } } : sel));
  }
  // 쪽 · 필터 · 검색 · 정렬 · 열을 바꾸면 고른 칸이 풀린다(저장 전 칸은 남는다 — §3.1-G 권고 1)
  // 목록은 렌더마다 새 배열일 수 있어 «사람 순서»를 글자로 견준다 — 같은 순서면 풀지 않는다.
  // 효과 안에서 지우면 한 번 더 그리게 되어, 그리는 중에 이전 열쇠와 견줘 바로 푼다(OrgTreePicker 의 syncKey 와 같은 꼴).
  const orderedKey = ordered.map((m) => m.id).join('|');
  const rangeResetKey = [safePage, paged ? pageSlice.map((m) => m.id).join('|') : orderedKey, sort ? `${sort.col}|${sort.dir}` : '', rangeCols.join('|')].join('#');
  const [rangeKeySeen, setRangeKeySeen] = useState(rangeResetKey);
  if (rangeKeySeen !== rangeResetKey) {
    setRangeKeySeen(rangeResetKey);
    if (rangeSel) setRangeSel(null);
  }
  /* 부르는 쪽에 «지금 필터를 지난 사람»을 알린다 — 저장 바 «지금 필터에 가려진 {k}명 포함»(§3.1-G-1 ② 안전장치 ②) */
  const shownReportRef = useRef(null);
  shownReportRef.current = te?.onShownChange ?? null;
  useEffect(() => { if (orderKnown) shownReportRef.current?.(orderedKey ? orderedKey.split('|') : []); }, [orderedKey, orderKnown]);
  /** 새 열 칸 글자(가린 글자 그대로) — 보상 묶음은 연봉처럼 null(비운다) (pivit-work PW-4306 · §3.1-G-1). */
  function extraTextOf(m, colId, cellOf = extraCols?.cell) {
    if (extraById.get(colId)?.group === 'pay') return null;
    return cellOf?.(m.id, colId)?.text ?? '';
  }
  /** 값에서 만든 칸 글자 — «선택한 줄 복사»(PW-3601)가 쓴다. 다른 쪽 사람은 줄이 그려져 있지 않아 `copyTextOf` 처럼 화면을 읽을 수 없다.
      글자는 그 칸이 그리는 값과 같다(배지 · 조직장 표시 같은 꾸밈은 뺀다). 연봉은 null(비운다). 저장된 값이다 — 일괄 처리는 저장 전 칸이 있으면 꺼진다. */
  function plainTextOf(m, colId) {
    if (extraById.has(colId)) return extraTextOf(m, colId);
    const s = (v) => (v === null || v === undefined ? '' : String(v));
    switch (colId) {
      case 'salary': return null;
      case 'name': return s(m.displayName || m.name);
      case 'dept': {
        const legacy = legacyDeptOf(m);
        const list = Array.isArray(m.depts) && m.depts.length > 0 ? m.depts : legacy ? [{ name: legacy, isPrimary: true }] : [];
        if (list.length === 0) return s(directLabelOf(m));
        const primary = list.find((d) => d.isPrimary) || list[0];
        const pathOf = (d) => {
          const entry = d.orgUnitId ? findOrgEntry(orgTree, d.orgUnitId) : d === primary ? primaryOrgEntry(orgTree, m.orgUnitIds) : null;
          return entry?.pathLabel || d.name;
        };
        return [primary, ...list.filter((d) => d !== primary)].map(pathOf).filter(Boolean).join(' | ');
      }
      case 'squads': {
        const byId = new Map((squadOptions || []).map((q) => [String(q.id), q]));
        return (Array.isArray(m.squads) ? m.squads : [])
          .map((a) => byId.get(String(a.squadId)))
          .filter((q) => q && isVisibleSquadStatus(q.status))
          .map((q) => q.name)
          .join(', ');
      }
      case 'employmentStatus': return isStatusRestricted(m) ? '' : s(labels.status[m.employmentStatus] || labels.status.other);
      case 'manager': return s(m.managerName);
      case 'jobPosition': case 'jobLevel': case 'jobRank': case 'jobFamily': case 'workLocation':
      case 'jobCategory': case 'businessTitle': case 'workCountry': case 'workBuilding': case 'employmentType':
        return s(axisValueLabel(valueLabels, colId, m[colId]));
      case 'ftePercent': return m.ftePercent === null || m.ftePercent === undefined ? '' : `${m.ftePercent}%`;
      case 'hireDate': case 'terminationDate': return s(m[colId]).slice(0, 10);
      case 'squadLead': return (m.squadLeadNames || []).join(', ');
      case 'hrbp': return s(m.hrbpName);
      default: return s(m[colId]);
    }
  }
  /** 복사할 칸 글자 — 화면에 보이는 글자(저장 전 칸이면 저장 전 값). 빈 칸 «—» 은 빈 글자. 연봉은 null(비운다). */
  function copyTextOf(m, colId) {
    if (colId === 'salary') return null;
    if (extraById.has(colId)) return extraTextOf(m, colId);
    if (colId === 'name') return m.displayName || m.name || '';
    const el = document.querySelector(`[data-testid="employees-list-row-${m.id}"] td[data-col="${colId}"]`);
    if (!el) return '';
    const textOf = (node, drop) => {
      const copy = node.cloneNode(true);
      copy.querySelectorAll(drop).forEach((x) => x.remove());
      return String(copy.innerText ?? copy.textContent ?? '').replace(/\s+/g, ' ').trim();
    };
    // 소속 — 경로마다 « | »(CSV «조직경로»와 같은 글자). «주» 표시 · 조직장 표시 · «겸직 N» 접힘 글자는 값이 아니라 뺀다
    if (colId === 'dept') {
      return [...el.querySelectorAll('.admin-emp-row-dept')]
        .map((d) => textOf(d, '.admin-inv-primary-badge, .admin-emp-row-dept-leader'))
        .filter(Boolean)
        .join(' | ');
    }
    // 배지를 따로 그린 칸 — 스쿼드(이름 · «준비중» · «종료 N») · 재직상태(상태 · «마지막 출근» 배지)는 조각 사이가 화면에서
    // 띄어 보인다. 떼어 놓은 복제본의 innerText 는 칸 배치를 모르니 조각마다 글자를 띄어 잇는다
    // («PW-1155 추천 확인 준비중» — 붙으면 «확인준비중» · pivit-work PW-2814 11-16 dev)
    if (colId === 'squads' || colId === 'employmentStatus') {
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      const parts = [];
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const s = String(n.nodeValue ?? '').replace(/\s+/g, ' ').trim();
        if (s) parts.push(s);
      }
      const text = parts.join(' ');
      return text;
    }
    // 그 밖은 칸 글자 그대로 — 칸 아래 사유 · 안내 줄만 뺀다(재직상태처럼 배지로 그린 값은 남긴다)
    const text = textOf(el, '.admin-emp-edit-error, .admin-emp-edit-note, [aria-hidden="true"]');
    return text;
  }
  /* 지금 쪽에 보이는 사람과 켠 새 열을 알린다 — 소비자가 그만큼만 받아 온다 (PW-4306) */
  const extraNeedRef = useRef(null);
  extraNeedRef.current = extraCols?.onNeed ?? null;
  const needRows = pageRows.map((m) => m.id).join('|');
  const needCols = extraShown.map((c) => c.id).join('|');
  useEffect(() => {
    extraNeedRef.current?.(needRows ? needRows.split('|') : [], needCols ? needCols.split('|') : []);
  }, [needRows, needCols]);
  const rangeKeysRef = useRef(null);
  /** 아직 못 받은 새 열 칸 — 빈칸으로 복사하면 «값 없음»과 구분되지 않는다(PW-4306). 보상 칸은 어차피 비운다. */
  const copyPending = (m, colId) => extraById.has(colId) && extraById.get(colId).group !== 'pay' && !extraCols?.cell(m.id, colId);
  rangeKeysRef.current = { rangeBox, pageRows, rangeCols, editing, te, copyTextOf, copyPending, onCopyPending: extraCols?.onLoadFailed };
  // 표에서 고칠 수 있을 때만 듣는다. 최신 상태는 rangeKeysRef 로 읽어, 렌더마다 듣기를 다시 걸지 않는다.
  const rangeListening = !!te;
  useEffect(() => {
    if (!rangeListening) return undefined;
    /* 입력칸 · 떠 있는 창 안의 복사 · 붙여넣기 · Esc 는 그쪽 몫이다 */
    const elsewhere = () => {
      const el = document.activeElement;
      if (!el || el === document.body) return false;
      // 떠 있는 창 안(공용 창 틀 .tl-group-modal · 막 .tl-modal-overlay)은 그 창 몫이다
      return !!el.closest('input, textarea, select, [contenteditable="true"], .tl-group-modal, .tl-modal-overlay');
    };
    const onUp = () => { rangeDragRef.current = false; };
    const onCopy = (e) => {
      const st = rangeKeysRef.current;
      if (!st.rangeBox || st.editing || elsewhere()) return;
      if (String(window.getSelection?.() ?? '').length > 0) return; // 글자를 골라 복사하는 것은 브라우저 몫
      let salarySkipped = false;
      let paySkipped = false;
      const lines = [];
      for (let r = st.rangeBox.r0; r <= st.rangeBox.r1 && r < st.pageRows.length; r++) {
        const cells = [];
        for (let c = st.rangeBox.c0; c <= st.rangeBox.c1; c++) {
          if (st.copyPending(st.pageRows[r], st.rangeCols[c])) {
            e.preventDefault();
            st.onCopyPending?.();
            return;
          }
          const text = st.copyTextOf(st.pageRows[r], st.rangeCols[c]);
          if (text === null && st.rangeCols[c] === 'salary') salarySkipped = true;
          else if (text === null) paySkipped = true;
          cells.push(String(text ?? '').replace(/[\t\n]/g, ' '));
        }
        lines.push(cells.join('\t'));
      }
      if (!e.clipboardData) return;
      e.clipboardData.setData('text/plain', lines.join('\n'));
      e.preventDefault();
      st.te.onCopied?.({ salarySkipped, ...(paySkipped ? { paySkipped } : {}) });
    };
    const onPaste = (e) => {
      const st = rangeKeysRef.current;
      if (!st.rangeBox || st.editing || elsewhere() || !st.te.onPaste || st.te.disabled) return;
      e.preventDefault();
      st.te.onPaste({
        text: e.clipboardData ? e.clipboardData.getData('text/plain') : '',
        rows: st.pageRows.slice(st.rangeBox.r0).map((m) => ({ id: m.id })),
        columnIds: st.rangeCols.slice(st.rangeBox.c0),
        height: st.rangeBox.r1 - st.rangeBox.r0 + 1,
        width: st.rangeBox.c1 - st.rangeBox.c0 + 1,
      });
    };
    const onKey = (e) => {
      const st = rangeKeysRef.current;
      if (e.key === 'Escape' && st.rangeBox && !st.editing && !elsewhere()) setRangeSel(null);
    };
    document.addEventListener('mouseup', onUp);
    document.addEventListener('copy', onCopy);
    document.addEventListener('paste', onPaste);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('copy', onCopy);
      document.removeEventListener('paste', onPaste);
      document.removeEventListener('keydown', onKey);
    };
  }, [rangeListening]);
  /* 키보드로 고를 칸 (PW-1333 2회차 · «여러 칸 한 번에 고치기» 창 PW-2642 와 같은 손버릇).
     입력을 닫거나 쪽을 옮긴 «뒤» 그려진 칸에 초점을 줘야 해서, 칸이 그려질 때까지 들고 있다. */
  const pendingFocusRef = useRef(null);
  const cellEl = (id, colId) => document.querySelector(`[data-testid="employees-cell-${colId}-${id}"]`);
  useLayoutEffect(() => {
    const p = pendingFocusRef.current;
    if (!p) return;
    const el = cellEl(p.id, p.colId);
    if (!el) return;
    pendingFocusRef.current = null;
    el.focus();
    el.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  });
  /* 고를 칸만 적어 두면, 쪽·입력이 그대로일 때(저장 바 «틀린 칸 N개» 를 같은 쪽에서 누름) 다시 그려지지 않아 초점이 안 간다(PW-2954).
     한 번 더 그리게 해 위 useLayoutEffect 가 돌게 한다. */
  const [, bumpFocus] = useState(0);
  const selectCell = (id, colId) => { pendingFocusRef.current = { id, colId }; bumpFocus((n) => n + 1); };
  /** 눌러서 열 수 있는 칸인가 — 키보드로 옮길 때 잠긴 칸은 건너뛴다(잠겼는데 고쳐지나 의심하지 않게). */
  function canOpen(m, colId) {
    const spec = te?.columns[colId];
    if (!spec || te.disabled || te.locked(m, spec.key)) return false;
    return !(spec.kind === 'select' && te.options(m, spec.key) === null);
  }
  /** 이 쪽 안에서 (dRow, dCol) 만큼 옮긴 다음 칸. 줄 · 쪽 끝이면 null. `wrap` 이면 줄 끝에서 다음 줄로(Tab). */
  function stepFrom(m, colId, dRow, dCol, wrap) {
    let r = pageRows.findIndex((x) => x.id === m.id);
    let c = editColIds.indexOf(colId);
    if (r < 0 || c < 0) return null;
    for (;;) {
      r += dRow;
      c += dCol;
      if (dCol !== 0 && (c < 0 || c >= editColIds.length)) {
        if (!wrap) return null;
        r += dCol > 0 ? 1 : -1;
        c = dCol > 0 ? 0 : editColIds.length - 1;
      }
      if (r < 0 || r >= pageRows.length) return null;
      if (canOpen(pageRows[r], editColIds[c])) return { m: pageRows[r], colId: editColIds[c] };
    }
  }
  function moveFocus(m, colId, dRow, dCol, wrap) {
    const next = stepFrom(m, colId, dRow, dCol, wrap);
    if (!next) return false;
    const el = cellEl(next.m.id, next.colId);
    el?.focus();
    el?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
    return true;
  }
  /** `typed` — 고른 칸에서 친 글자. 글자 · 날짜 칸은 그 글자로 덮어쓰며 연다(엑셀처럼). */
  function openCell(m, colId, typed) {
    if (!canOpen(m, colId)) return;
    const spec = te.columns[colId];
    if (!te.onStart(m, spec.key)) return;
    const start = te.value(m, spec.key);
    if (dateNote && dateNote.id === m.id && dateNote.colId === colId) setDateNote(null);
    setEditing({ id: m.id, colId, start, m });
    if (typed !== undefined && spec.kind !== 'select') te.onChange(m, spec.key, typed);
  }
  const closeKeep = (m, colId) => { setEditing(null); selectCell(m.id, colId); };
  /* Esc 가 아닌 길(Enter · Tab · ↑↓ · ⌘Z · 칸 밖 누르기)로 닫을 때 부른다. 입력이 blur 없이 사라지는 길이 있어
     DateInput 의 onRevert 를 기다리지 않고 닫기 직전 칸의 친 글을 읽는다. */
  function noteUnreadableDate() {
    if (!editing || te.columns[editing.colId]?.kind !== 'date') return;
    const typed = editingRef.current?.querySelector('input')?.value ?? '';
    if (isUnreadableDate(typed)) setDateNote({ id: editing.id, colId: editing.colId, typed: typed.trim() });
  }
  const revert = (m, colId, start) => {
    const { key } = te.columns[colId];
    if (te.onRevert) te.onRevert(m, key, start);
    else te.onChange(m, key, start);
  };
  const isUndoKey = (e) => (e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'z';
  /* 고치는 중 — Enter 끝(글자 · 날짜는 아랫줄 칸으로) · Esc 그 칸 입력 취소 · Tab 다음 칸(§3.1-G «칸 모양»).
     한글 조합 중 Enter 는 글자를 확정하는 키라 넘긴다. 선택 칸의 Enter 는 펼친 목록이 먼저 받아 값을 고른다. */
  function onCellKey(e, m, colId) {
    if (!editing) return;
    const kind = te.columns[colId].kind;
    if (isEnterKey(e)) {
      e.preventDefault();
      const below = kind === 'select' ? null : stepFrom(m, colId, 1, 0, false);
      noteUnreadableDate();
      setEditing(null);
      if (below) selectCell(below.m.id, below.colId);
      else selectCell(m.id, colId);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      revert(m, colId, editing.start);
      closeKeep(m, colId);
    } else if (e.key === 'Tab') {
      e.preventDefault();
      // 줄 끝이면 다음 줄로(고른 칸의 Tab 과 같다 · 잠긴 칸은 건너뛴다). 더 갈 칸이 없으면 그 칸을 고른 채 남긴다 —
      // 그냥 닫으면 커서가 표 밖(페이지)으로 빠졌다(PW-1333 4회차 로컬 확인).
      const next = stepFrom(m, colId, 0, e.shiftKey ? -1 : 1, true);
      noteUnreadableDate();
      setEditing(null);
      if (next) openCell(next.m, next.colId);
      else selectCell(m.id, colId);
    }
  }
  /* 글자 · 날짜 칸을 고치는 중 ↑↓ 는 칸을 옮기고(날짜 칸이 ↓ 로 달력을 펴기 전에 받는다 · Alt+↓ 는 달력),
     ⌘Z 는 입력의 글자 되돌리기가 아니라 표의 되돌리기다 — 창과 같다. 선택 칸은 펼친 목록이 ↑↓ 를 받는다. */
  function onCellKeyCapture(e, m, colId) {
    if (!editing || e.nativeEvent.isComposing || te.columns[colId].kind === 'select') return;
    if (isUndoKey(e)) {
      e.preventDefault();
      e.stopPropagation();
      noteUnreadableDate();
      setEditing(null);
      te.onUndo?.();
      selectCell(m.id, colId);
    } else if ((e.key === 'ArrowDown' || e.key === 'ArrowUp') && !e.altKey) {
      e.preventDefault();
      e.stopPropagation();
      const next = stepFrom(m, colId, e.key === 'ArrowDown' ? 1 : -1, 0, false);
      noteUnreadableDate();
      setEditing(null);
      selectCell(next ? next.m.id : m.id, next ? next.colId : colId);
    }
  }
  /* 고른 칸(초점만 있는 칸) — 방향키 · Tab 으로 옮기고, 치면 바로 고치기, Enter · F2 · Space · Alt+↓ 로 연다. */
  function onSelectedKey(e, m, colId) {
    if (e.nativeEvent.isComposing) return;
    const kind = te.columns[colId].kind;
    const mod = e.metaKey || e.ctrlKey;
    const arrows = { ArrowRight: [0, 1], ArrowLeft: [0, -1], ArrowDown: [1, 0], ArrowUp: [-1, 0] };
    if (isUndoKey(e)) {
      e.preventDefault();
      te.onUndo?.();
    } else if (e.key === 'ArrowDown' && e.altKey) {
      e.preventDefault();
      openCell(m, colId);
    } else if (arrows[e.key] && !mod && !e.altKey) {
      e.preventDefault();
      moveFocus(m, colId, arrows[e.key][0], arrows[e.key][1], false);
    } else if (e.key === 'Tab') {
      // 표 끝에서는 막지 않는다 — 다음 버튼으로 나간다.
      if (moveFocus(m, colId, 0, e.shiftKey ? -1 : 1, true)) e.preventDefault();
    } else if (isEnterKey(e) || e.key === 'F2' || (e.key === ' ' && kind === 'select')) {
      e.preventDefault();
      openCell(m, colId);
    } else if (mod || e.altKey) {
      // 다른 단축키는 그대로 둔다
    } else if (e.key === 'Backspace' || e.key === 'Delete') {
      if (kind === 'select') return;
      e.preventDefault();
      openCell(m, colId, '');
    } else if (e.key.length === 1 || e.key === 'Process') {
      // 글자 하나(한글 조합 시작 key=Process 는 글자를 알 수 없어 빈 칸으로 연다)
      e.preventDefault();
      openCell(m, colId, kind === 'select' ? undefined : (e.key === 'Process' ? '' : e.key));
    }
  }
  /* 입력 밖을 누르면 닫는다 — 날짜 칸은 달력이 body 직속 창이라 입력의 blur 로는 닫을 수 없다(달력을 누르는 순간 닫힌다).
     Esc 는 그 칸 입력을 처음 값으로 되돌리고 닫는다(목록 · 달력이 위에 열려 있으면 그쪽이 먼저 닫힌다). */
  useDismissLayer(
    () => { noteUnreadableDate(); setEditing(null); },
    editingRef,
    ['.dp-datepicker', '.dp-search-select-menu'],
    !!editing,
    () => {
      if (!editing) return;
      revert(editing.m, editing.colId, editing.start);
      closeKeep(editing.m, editing.colId);
    },
  );
  /* 열린 입력은 글 끝에 커서를 둔다 — 친 글자로 열었을 때 다음 글자가 그 뒤에 붙게. */
  const caretEnd = (e) => {
    const n = e.target.value?.length ?? 0;
    e.target.setSelectionRange?.(n, n);
  };

  /* 저장 바 «틀린 칸 N개» → 표 순서(정렬된 줄 → 열 순서)로 첫 틀린 칸이 있는 쪽으로 가서 그 칸을 고른다(PW-1333 2회차). */
  const errorToken = te?.errorFocus?.token ?? null;
  const errorRef = useRef({ te, pageSize, editColIds, selectCell });
  useLayoutEffect(() => { errorRef.current = { te, pageSize, editColIds, selectCell }; });
  /* 토큰은 앱이 지우지 않으므로, 표를 다시 열 때(탭을 갔다 오기 · 목록 다시 불러오기) 처음 그릴 때의 토큰은 건너뛴다 —
     누르지 않았는데 커서가 틀린 칸으로 가지 않게(PW-2954 리뷰). */
  const seenErrorToken = useRef(errorToken);
  useEffect(() => {
    if (errorToken == null || errorToken === seenErrorToken.current) return;
    seenErrorToken.current = errorToken;
    const { te: te0, pageSize: size, editColIds: colIds } = errorRef.current;
    withOrder((rows) => {
      for (let i = 0; i < rows.length; i += 1) {
        const colId = colIds.find((id) => te0.error(rows[i], te0.columns[id].key));
        if (colId) {
          setPage(Math.floor(i / size) + 1);
          errorRef.current.selectCell(rows[i].id, colId);
          return;
        }
      }
      te0?.onFocusHidden?.();
    });
  }, [errorToken, withOrder]);

  function editCell(m, colId) {
    if (!te) return null;
    // 대표 행 매니저 칸은 칸 안에 «조직 최상위» 말풍선이 따로 있다 — 잠금 말풍선(«조직장이 매니저예요»)을 겹쳐 띄우지 않는다(pivit-work PW-3476)
    const lockTip = colId === 'manager' && m.isCeo ? null : te.lockTips?.[colId];
    if (!lockTip && te.lockTips?.[colId]) {
      return <span className="admin-emp-edit-readonly" data-testid={`employees-cell-lock-${colId}-${m.id}`}>{cell(m, colId)}</span>;
    }
    if (lockTip) {
      return (
        <CellTip tip={lockTip}>
          <span className="admin-emp-edit-readonly" data-testid={`employees-cell-lock-${colId}-${m.id}`}>{cell(m, colId)}</span>
        </CellTip>
      );
    }
    const spec = te.columns[colId];
    if (!spec) return null;
    const { key } = spec;
    const lockedWhy = te.locked(m, key);
    const opts = spec.kind === 'select' ? te.options(m, key) : [];
    const why = lockedWhy || (opts === null ? te.labels.optionsUnavailable : null);
    const changed = te.drafted(m, key);
    const err = te.error(m, key);
    const isEditing = !!editing && editing.id === m.id && editing.colId === colId;
    const value = te.value(m, key);
    const inputId = `employees-cell-input-${colId}-${m.id}`;
    const aria = `${cols.find((c) => c.id === colId)?.label ?? ''}: ${m.displayName || m.name}`;
    let body;
    if (isEditing && spec.kind === 'select') {
      const note = te.note(key);
      /* 칸 안에 상자를 더 넣지 않는다 — 칸 자체가 열린 모양(.is-editing)이고, 칸 글은 닫혔을 때와 같은 자리 · 크기(시안 ①).
         빈 값은 목록 이름 «(고르지 않음)» 이 아니라 닫힌 칸과 같은 «—». */
      body = (
        <>
          <Select
            autoOpen
            className="admin-emp-edit-input"
            valueText={value === '' ? '' : undefined}
            valueClassName={value === '' ? 'admin-emp-cell-dash' : undefined}
            chevronClassName="admin-emp-edit-chevron"
            data-testid={inputId}
            aria-label={aria}
            value={value}
            options={[...(spec.required ? [] : [{ value: '', label: te.labels.noValue }]), ...(opts ?? [])]}
            onChange={(ev) => { te.onChange(m, key, ev.target.value); closeKeep(m, colId); }}
            onOpenChange={(o) => {
              if (o) return;
              // 목록에서 고르거나 Esc 로 닫으면 초점이 칸 버튼에 있다 — 그 칸을 고른 채 남긴다(바깥을 누른 것이면 두지 않는다).
              if (editingRef.current?.contains(document.activeElement)) closeKeep(m, colId);
              else setEditing(null);
            }}
          />
          {note && <span className="admin-emp-edit-note">{note}</span>}
        </>
      );
    } else if (isEditing && spec.kind === 'date') {
      body = (
        <span className="admin-emp-edit-field">
          <DateInput
            autoFocus
            className="admin-emp-edit-input"
            data-testid={inputId}
            aria-label={aria}
            value={value}
            onFocus={caretEnd}
            onChange={(v) => te.onChange(m, key, v)}
          />
          <span className="admin-emp-edit-chevron" aria-hidden="true"><CalendarGlyph size={14} /></span>
        </span>
      );
    } else if (isEditing) {
      body = (
        <TextInput
          autoFocus
          className="admin-emp-edit-input"
          data-testid={inputId}
          aria-label={aria}
          inputMode={spec.kind === 'number' ? 'numeric' : undefined}
          value={value}
          onFocus={caretEnd}
          onChange={(e) => te.onChange(m, key, e.target.value)}
        />
      );
    } else if (changed) {
      body = value === ''
        ? <span className="admin-emp-cell-dash" />
        : <TextCell value={te.label(key, value)} className="admin-emp-edit-value" />;
    } else {
      body = cell(m, colId);
    }
    const cls = [
      'admin-emp-edit-cell',
      changed ? 'is-changed' : '',
      isEditing ? 'is-editing' : '',
      why ? 'is-locked' : '',
    ].filter(Boolean).join(' ');
    const inner = (
      <div
        ref={isEditing ? editingRef : undefined}
        className={cls}
        data-testid={`employees-cell-${colId}-${m.id}`}
        data-changed={changed ? 'true' : undefined}
        role={isEditing || why ? undefined : 'button'}
        tabIndex={isEditing || why ? undefined : 0}
        aria-label={isEditing || why ? undefined : aria}
        onClick={() => { if (!isEditing) openCell(m, colId); }}
        onKeyDownCapture={(e) => { if (isEditing) onCellKeyCapture(e, m, colId); }}
        onKeyDown={(e) => {
          if (isEditing) onCellKey(e, m, colId);
          else if (e.target === e.currentTarget) onSelectedKey(e, m, colId);
        }}
      >
        {body}
        {err && (
          <span className="admin-emp-edit-error" role="alert" data-testid={`employees-cell-error-${colId}-${m.id}`}>{err}</span>
        )}
        {!isEditing && dateNote && dateNote.id === m.id && dateNote.colId === colId && (
          <span className="admin-emp-edit-note" role="status" data-testid={`employees-cell-reverted-${colId}-${m.id}`}>
            {fill(te.labels.dateReverted, { typed: dateNote.typed })}
          </span>
        )}
      </div>
    );
    return why ? <CellTip tip={why}>{inner}</CellTip> : inner;
  }

  /* 열 머리 — 이름을 누르면 정렬(오름차순 → 내림차순 → 해제 · 방향 ↑ · ↓), 깔때기를 누르면 그 열의 거르기
     (PW-3188 · admin-spec §3.1-G-2 · 종전 ▾ 는 거르기와 «한 번에 넣기»를 섞었다). 깔때기는 거르기가 있는 열에만 선다.
     발령 칸 표시 · 직함 자물쇠는 글자 옆에 그대로. 소속 · 스쿼드 말풍선(§3.1-G 권고 3)은 정렬 툴팁과 한 말풍선에 둔다. */
  function headCell(c) {
    const spec = te?.columns[c.id];
    const headTip = te?.headTips?.[c.id];
    let text = c.label;
    /* 직함 머리의 🔒 는 걷었다 — 어드민이 표에서 고치는 칸이고 발령 칸도 아니다(PW-3189 · admin-spec §3.1-G-3). */
    if (spec?.appointment) {
      text = (
        <span className="admin-emp-edit-head">
          {c.label}
          <span className="admin-emp-edit-head-mark">{te.labels.appointmentMark}</span>
        </span>
      );
    }
    const sortable = !LIST_NO_SORT_COLS.has(c.id) && !extraById.has(c.id);
    const active = sortable && sort?.col === c.id;
    const Arrow = sort?.dir === 'desc' ? ArrowDownGlyph : ArrowUpGlyph;
    let labelEl = sortable ? (
      <Button
        className={`admin-emp-sort${active ? ' is-active' : ''}`}
        onClick={() => toggleSort(c.id)}
        data-testid={`list-sort-${c.id}`}
      >
        {text}
        {active && <Arrow size={12} aria-hidden data-testid={`list-sort-arrow-${c.id}`} data-dir={sort.dir} />}
      </Button>
    ) : text;
    const tipLines = [sortable ? labels.filters.sortTip : null, headTip].filter(Boolean);
    if (tipLines.length > 0) {
      labelEl = (
        <Tooltip content={tipLines.length === 1 ? tipLines[0] : <span className="admin-emp-head-tip">{tipLines.map((l) => <span key={l}>{l}</span>)}</span>}>
          {labelEl}
        </Tooltip>
      );
    }
    const funnel = headFunnelFor(c);
    if (!funnel) return labelEl;
    return (
      <span className="admin-emp-edit-head">
        {labelEl}
        {funnel}
      </span>
    );
  }

  /** 그 열의 깔때기 — 거르기가 없는 열이면 null(§3.1-G-2 «깔때기가 붙는 열» · 없는 것은 의도된 것). */
  function headFunnelFor(c) {
    if (c.id === 'name') {
      const on = nameFilterChips.length > 0;
      const onText = nameFilterChips.map((ch) => ch.valueText).join(' · ');
      return (
        <HeadFunnel
          colId="name"
          testId="list-filter-name"
          active={on}
          filterLabel={labels.filters.nameFunnel}
          tip={labels.filters.nameFunnelTip}
          ariaLabel={on ? fill(labels.filters.nameFunnelOn, { value: onText }) : labels.filters.nameFunnel}
        >
          {(close) => (
            <>
              <div role="listbox" aria-label={labels.filters.role} data-testid="list-filter-orgRole-menu">
                <div className="admin-emp-select-title">{labels.filters.role}</div>
                <FilterOptionList
                  testId="list-filter-orgRole"
                  options={roleOpts}
                  value={roleFilter}
                  onPick={(v) => { setRoleFilter(v); setPage(1); close(); }}
                />
              </div>
              <div className="admin-emp-head-menu-divider" role="separator" />
              <AddedAtFields
                testId="list-filter-addedAt"
                label={labels.filters.addedAt}
                labels={labels.addedAtFilter}
                value={addedRange ? addedAt : null}
                onChange={(v) => { setAddedAt(v ?? LIST_ALL); setPage(1); }}
                onDone={close}
              />
            </>
          )}
        </HeadFunnel>
      );
    }
    const f = headFilters[c.id];
    if (!f) return null;
    const on = f.value !== f.all;
    const valueText = on ? chipValueText(c.id, f) : '';
    return (
      <HeadFunnel
        colId={c.id}
        testId={f.testId}
        active={on}
        filterLabel={f.menuLabel}
        ariaLabel={on
          ? fill(labels.filters.funnelOn, { label: c.label, value: valueText })
          : fill(labels.filters.funnel, { label: c.label })}
      >
        {(close) => (f.unavailable ? (
          /* 선택지를 못 받으면 목록 대신 한 줄 — 같은 목록의 «결과 없음» 줄 모양(§3.1-G-2 «늦거나 실패할 때»).
             걸린 거르기는 칩 ✕ 로 푼다. «전체»만 남은 목록을 그리지 않는다(무엇이 빠졌는지 안 보인다). */
          <div className="admin-emp-select-empty" role="status" data-testid={`${f.testId}-unavailable`}>
            {labels.filters.optionsUnavailable}
          </div>
        ) : (
          <div role="listbox" aria-label={f.menuLabel} data-testid={`${f.testId}-menu`}>
            <FilterOptionList
              testId={f.testId}
              /* 맨 아래 «값 없음 (N명)» — N 은 이 목록을 그릴 때(= 깔때기를 열 때) 센다. 0명이어도 보인다. */
              options={f.emptyOption
                ? [...f.options, { id: LIST_EMPTY, tail: true, label: fill(labels.filters.emptyOption, { count: emptyCountOf(c.id) }) }]
                : f.options}
              value={f.value}
              onPick={(v) => { f.onChange(v); close(); }}
              searchable={f.searchable}
              searchLabels={filterSearch}
            />
          </div>
        ))}
      </HeadFunnel>
    );
  }

  /* ── 명부 내보내기 (PW-411 · screen-admin-employees-export.policy.md) ──────
   * 🔴 이 뷰의 **자기 상태**로 payload 를 만든다. 종전에는 버튼이 시트 쪽에만 있어,
   *    목록을 보고 있어도 「현재 화면 그대로」 가 시트의 열·시트의 필터를 셌다.
   * ------------------------------------------------------------------------ */

  // 화면 열 id → 반출 열 키. 「이름이 같아서 그냥 보내면 된다」 가 아니다 —
  // `dept`·`manager` 는 반출 카탈로그에서 다른 이름이고, `actions` 는 열이 아니다.
  const EXPORT_COLUMN_BY_LIST_COL = {
    dept: 'department',
    manager: 'managerName',
    actions: null,
    // 체크박스는 표시용이라 파일의 열이 아니다(정책 §4-1 표 「체크박스 → 제외」).
    select: null,
    // 표시 이름도 화면 전용이라 파일에 싣지 않고 「N열」 에도 세지 않는다(정책 v1.8 §4-0 (1) · PW-2011).
    displayName: null,
    // 휴대폰(`phone`)은 일부러 여기 없다 — 목록에 「전화번호」 열이 있으므로 켜면 파일에도
    // 실리고 「N열」 에도 센다(정책 «보이는 것 = 받는 것», 2026-10-08 커트 결정으로 W21 되돌림).
  };
  const exportColumns = cols
    .map((c) => (c.id in EXPORT_COLUMN_BY_LIST_COL ? EXPORT_COLUMN_BY_LIST_COL[c.id] : c.id))
    .filter(Boolean);
  const salaryVisible = exportColumns.includes('salary');
  // 보상 묶음(PW-4306 · 내보내기 정책서 §2-3-B) — 하나라도 켜졌으면 확인 창이 «보상 열»을 묻고, 빼면 연봉과 함께 빠진다
  const payVisible = extraShown.some((c) => c.group === 'pay');
  const withoutPay = (ids) => ids.filter((id) => id !== 'salary' && extraById.get(id)?.group !== 'pay');

  /* 필터 11축 → 반출 조건. 키는 **시트의 컬럼 id** 로 맞춘다 — 소비자
     (`employeeExportParams.ts`)가 그 이름으로 서버 파라미터를 번역하고, 그 표에 없는
     키는 **보내지지 않는다.** 새 필터를 더하면 여기와 그 표를 함께 고쳐야 한다. */
  const exportFilters = {};
  if (dept !== LIST_ALL) exportFilters.department = dept;
  if (squad !== LIST_ALL) exportFilters.squads = squad;
  if (position !== LIST_ALL) exportFilters.jobPosition = position;
  if (level !== LIST_ALL) exportFilters.jobLevel = level;
  if (family !== LIST_ALL) exportFilters.jobFamily = family;
  if (ladder !== LIST_ALL) exportFilters.jobTitle = ladder;
  if (duty !== LIST_ALL) exportFilters.jobDuty = duty;
  if (location !== LIST_ALL) exportFilters.workLocation = location;
  if (category !== LIST_ALL) exportFilters.jobCategory = category;
  if (bizTitle !== LIST_ALL) exportFilters.businessTitle = bizTitle;
  if (country !== LIST_ALL) exportFilters.workCountry = country;
  if (building !== LIST_ALL) exportFilters.workBuilding = building;
  if (empType !== LIST_ALL) exportFilters.employmentType = empType;
  // 깔때기가 없던 6열(PW-3299) — 값은 «값 없음» 하나다.
  if (jobRankF !== LIST_ALL) exportFilters.jobRank = jobRankF;
  if (scheduleF !== LIST_ALL) exportFilters.workSchedule = scheduleF;
  if (fteF !== LIST_ALL) exportFilters.ftePercent = fteF;
  if (hrbpF !== LIST_ALL) exportFilters.hrbp = hrbpF;
  if (nameEnF !== LIST_ALL) exportFilters.nameEn = nameEnF;
  if (hireDateF !== LIST_ALL) exportFilters.hireDate = hireDateF;
  if (referrerF !== LIST_ALL) exportFilters.referrer = referrerF;
  if (entityF !== LIST_ALL) {
    exportFilters.legalEntity = entityF;
    if (entityConcurrent) exportFilters.legalEntityConcurrent = '1';
  }
  // «전체»는 거르지 않는다 · «재직 중»(처음 값)은 서버도 퇴사자를 뺀다(`working` · PW-3628 — 내보내기 ① 이 보이는 목록과 같게).
  if (status !== 'all') exportFilters.employmentStatus = status;
  // 매니저는 사람 이름이 아니라 **상태 2종**이다(PW-300). 시트와 같은 sentinel 을 써야
  // 소비자의 번역표를 두 벌로 만들지 않는다.
  if (mgrFilter === 'assigned') exportFilters.managerName = MANAGER_FILTER_ASSIGNED;
  if (mgrFilter === 'unassigned') exportFilters.managerName = MANAGER_FILTER_UNASSIGNED;
  /* 권한 (PW-693). 「대표」·「조직장」은 저장 값이 아니라 판정이라 특수값으로 나간다 —
     서버가 그 두 값을 **같은 기준으로 다시 판정**하지 않으면 화면은 3명인데 파일은
     전원이 나간다(PW-411 이 매니저 필터에서 실제로 겪은 경로다). */
  if (roleFilter !== LIST_ALL) exportFilters.orgRole = roleFilter;
  // 추가된 날 — 서버도 같은 규칙(시작 이상 · 끝 미만)으로 다시 거른다.
  if (addedRange) exportFilters.addedAt = addedAt;

  /* 보던 상태가 바뀌면 소비자에게 알린다 (PW-157 · PW-576 로 시트에서 옮겨 왔다).
     `exportFilters` 를 그대로 재사용한다 — 반출 조건과 되살릴 조건이 같은 것이어야
     「보이는 것 = 받는 것」이 성립하고, 두 벌로 두면 한쪽만 고쳐져 갈린다.

     값이 같으면 부르지 않는다 — 소비자가 이 콜백으로 주소를 쓰기 때문에 매번 부르면
     쓰기 → 렌더 → 다시 쓰기의 되먹임이 된다. 콜백은 ref 로 들고 있어서 소비자가
     인라인 함수를 넘겨도 효과가 다시 돌지 않는다.
     열 머리 정렬(PW-1545)은 여기로 알리지 않는다 — `sortCol` 은 늘 null 이다. 소비자는 이 값을 주소 · 세션에
     쓰는데, 정렬은 «저장하지 않는다. 화면에 다시 들어오면 해제»다(admin-spec §3.1 «기억»). */
  const onViewStateChangeRef = useRef(onViewStateChange);
  useEffect(() => { onViewStateChangeRef.current = onViewStateChange; }, [onViewStateChange]);
  /* 주소 · 세션에는 처음 값 «재직 중»을 싣지 않고 «전체»를 싣는다 — 값이 없으면 «재직 중»으로 되살린다(PW-3628). */
  const viewFilters = { ...exportFilters };
  if (status === STATUS_WORKING) delete viewFilters.employmentStatus;
  else if (status === 'all') viewFilters.employmentStatus = 'all';
  const viewStateKey = JSON.stringify([q, viewFilters]);
  const lastViewStateKey = useRef(null);
  useEffect(() => {
    if (lastViewStateKey.current === viewStateKey) return;
    lastViewStateKey.current = viewStateKey;
    onViewStateChangeRef.current?.({
      search: q, filters: JSON.parse(viewStateKey)[1], sortCol: null, sortDir: 'asc',
    });
  }, [viewStateKey, q]);
  /* 서버 모드(PW-1137) — 검색 · 거르기 · 정렬이 바뀌면 알린다(쪽은 ids 에서 이 뷰가 자른다).
     지금 쪽 · 고른 사람 · 실패한 사람 중 아직 덜 받은 줄은 달라고 한다. 콜백은 ref 로 — 인라인 함수여도 다시 돌지 않게. */
  const serverListRef = useRef(serverList);
  useLayoutEffect(() => { serverListRef.current = serverList; });
  const serverQueryKey = serverList
    ? JSON.stringify([q.trim(), { ...exportFilters, employmentStatus: status }, sort ?? null, ...(serverList.paged ? [safePage, pageSize] : [])])
    : null;
  useEffect(() => {
    if (!serverQueryKey) return;
    const [search, filters, sortNow, pageNow, size] = JSON.parse(serverQueryKey);
    serverListRef.current?.onQueryChange?.({ search, filters, sort: sortNow, ...(pageNow ? { page: pageNow, pageSize: size } : {}) });
  }, [serverQueryKey]);
  const needRowsKey = serverList
    ? [...new Set([
      ...pageSlice.map((m) => String(m.id)),
      ...[...selectedIds].map(String),
      ...failedIds,
    ])].filter((id) => !memberById.has(id) || memberById.get(id).partialRow).join(',')
    : '';
  useEffect(() => {
    if (needRowsKey) serverListRef.current?.onNeedRows?.(needRowsKey.split(','));
  }, [needRowsKey]);

  const [salaryGateScope, setSalaryGateScope] = useState(null);
  /* 잠근 파일을 못 받아 [다시 시도]를 눌렀다 — 앞 요청의 조건 그대로 확인 창을 다시 연다. 사유는 남고 비밀번호는 빈칸이다
     (정책 §2-3-A · pivit-work PW-4136). `exportRetry` = `{ key, request, reason }` — 창을 닫으면 `onExportRetryClose` 로
     알려 앱이 비운다. */
  const gateScope = exportRetry?.request.scope ?? salaryGateScope;
  const closeSalaryGate = () => {
    setSalaryGateScope(null);
    if (exportRetry) onExportRetryClose?.();
  };
  const gateOpen = gateScope !== null;
  useEffect(() => {
    if (!gateOpen) return undefined;
    onExportGateChange?.(true);
    return () => onExportGateChange?.(false);
  }, [gateOpen, onExportGateChange]);

  /** `lock` = 확인 창에서 받은 `{ reason, password }` — 민감 열을 포함해 받을 때만 있다. */
  function runExport(scope, includeSalary, lock) {
    if (!onExportRoster) return;
    /* ④ 전체 필드(PW-1913) — 대상은 ① 과 같은 사람(검색·필터), 열은 서버가 정한다(인사 항목 전부).
       연봉은 확인 창에서 고른 대로만 담는다 — 화면 연봉 열이 켜져 있는지와 무관하다. */
    /* ⑤ 업로드 양식 그대로(PW-2057)도 같다 — 대상은 ① 과 같은 사람, 열은 서버가 정한다(업로드 양식).
       보상 열은 확인 창에서 고른 대로만 담는다. */
    if (scope === 'full' || scope === 'upload_form') {
      onExportRoster({
        scope, columns: [], ids: [], search: q.trim(), filters: { ...exportFilters },
        rowCount: listCount, includeSalary, sort, ...lock,
      });
      return;
    }
    // 전체(③)는 화면 상태를 무시한다 — 필터·검색어·열을 아예 보내지 않는다(§5-1).
    if (scope === 'all') {
      onExportRoster({
        scope, columns: [], ids: [], search: '', filters: {},
        rowCount: members.filter(isListedMember).length, includeSalary: false,
      });
      return;
    }
    onExportRoster({
      scope,
      columns: includeSalary ? exportColumns : withoutPay(exportColumns),
      /* ②「선택한 N명」 은 **고른 사람 id 기준**이다 — 검색어·필터를 함께 보내지 않는다.
         체크한 뒤 필터를 바꿔 그 행이 화면에서 사라져도 파일에는 그대로 담겨야 하고,
         조건을 함께 보내면 서버가 교집합을 내 그 사람들이 빠진다(정책 §9 E5). */
      ids: scope === 'selected' ? selectedRows.map((m) => m.id) : [],
      search: scope === 'selected' ? '' : q.trim(),
      filters: scope === 'selected' ? {} : { ...exportFilters },
      // 페이지네이션은 무시한다 — 현재 페이지 20행이 아니라 **필터 결과 전체**다(§4-0).
      // ② 만 필터 결과가 아니라 «고른 사람 수»를 센다.
      rowCount: scope === 'selected' ? selectedCount : listCount,
      includeSalary: includeSalary && (salaryVisible || payVisible),
      /* 파일 줄 순서 = 화면 정렬 순서(admin-spec §3.1 «내보내기»). 서버가 같은 규칙으로 줄 세운다. */
      sort,
      ...lock,
    });
  }

  /** 다시 연 확인 창 — 화면 상태를 다시 읽지 않고 앞 요청에 고른 것만 얹는다. */
  function rerunExport(request, includeSalary, lock) {
    onExportRoster?.({
      ...request,
      columns: includeSalary ? request.columns : withoutPay(request.columns),
      includeSalary,
      ...lock,
    });
  }

  function pickExportScope(scope) {
    onExportPick?.();
    // 업로드 양식(⑤)은 보상 열을 받을 수 있을 때만, 그때는 **늘** 확인 창을 거친다(§2-5). 받을 수 없으면
    // 보상 열이 처음부터 없어 묻지 않는다.
    if (scope === 'upload_form') {
      if (uploadForm?.compAllowed) setSalaryGateScope(scope);
      else runExport(scope, false);
      return;
    }
    // 전체 필드(④)는 열 상태와 무관하게 **늘** 확인 창을 거친다(§2-4 · PW-1913).
    // 전체(③)는 연봉을 포함하지 않으므로 확인 모달을 띄우지 않는다(E13).
    if (scope === 'full' || (scope !== 'all' && (salaryVisible || payVisible))) {
      setSalaryGateScope(scope);
      return;
    }
    runExport(scope, false);
  }

  /* ②「선택한 N명」 은 체크한 행이 있을 때만 렌더되는 항목이다(§2-2). 목록 뷰에도
     행 체크박스가 생겼으므로(PW-608) 고른 사람이 있으면 항목이 나온다 — 정책서가
     PW-411 시점에 적어 둔 「목록 뷰에는 체크박스가 없어 안 나온다」 는 그때의 관측이고
     PW-576 이 그 어긋남을 표시하며 «미조사» 로 남겨 둔 자리다. */
  const exportItems = buildExportItems({
    labels: exportLabels,
    viewRows: ordered,
    viewCount: listCount,
    viewTerminated: paged ? (serverList.terminatedCount ?? 0) : undefined,
    allRows: members.filter(isListedMember),
    columnCount: exportColumns.length,
    hasActiveFilter: Boolean(hasFilter),
    salaryVisible,
    payVisible,
    selectedRows,
    includeFull: fullExport,
    uploadForm,
  });

  /* 소속 팝업의 초기 선택 — 칩이 든 조직 id 가 정본, 없으면 `orgUnitIds` 폴백.
     이름으로 맞추면 동명이팀에서 틀린다(PW-112). */
  const deptPicker = deptPickerFor ? members.find((m) => m.id === deptPickerFor) : null;
  const deptChips = (deptPicker?.depts || []).filter((d) => d.orgUnitId);
  const deptFallbackPrimary = deptPicker
    ? (primaryOrgEntry(orgTree, deptPicker.orgUnitIds)?.id ?? '')
    : '';
  // 고를 수 없는 조직(회사 맨 위 · pivit-work PW-3161)은 선택에서 빼 «유지» 후보로 둔다 — 미배정 팝업과 같다
  const deptPickerLocked = deptPicker ? (affiliationLockedIds?.(deptPicker) ?? []) : [];
  const deptPickerSelected = (deptChips.length > 0
    ? deptChips.map((d) => d.orgUnitId)
    : (deptFallbackPrimary ? [deptFallbackPrimary] : [])).filter((id) => !deptPickerLocked.includes(id));
  const deptPickerPrimary = deptChips.find((d) => d.isPrimary)?.orgUnitId || deptFallbackPrimary;
  /* 선택에 안 나오는 배정 행 = 서버가 접은 상위 경로 (PW-404). 팝업이 「유지」로 말한다 —
     안 말하면 「선택 2곳」인데 서버는 3행이라, 적용하면 상위 소속이 떨어지는 줄 안다. */
  const deptPickerRetained = retainedOrgIds(deptPicker, deptPickerSelected);

  /**
   * 행 액션 메뉴를 연다. 어느 쪽으로 펼지·어디에 놓을지는 메뉴가 트리거를 재서
   * 정한다(`RowActionMenu` · PW-865) — 표 칸 안에서 방향만 고르던 종전 방식은 칸이
   * 짧은 마지막 쪽에서 위아래 어느 쪽으로도 잘렸다.
   */
  function openRowMenu(id) {
    setOpenMenu(openMenu === id ? null : id);
  }

  function cell(m, id) {
    if (extraById.has(id)) return <ExtraCell colId={id} value={extraCols?.cell?.(m.id, id)} labels={labels} />;
    switch (id) {
      /* 행 체크박스 (PW-608). 이름 칸의 버튼과 달리 **편집 패널을 열지 않는다** —
         고르는 동작과 여는 동작이 같은 행에 나란히 있으므로 서로를 삼키지 않게
         체크박스는 자기 칸 안에서만 눌린다. */
      case 'select':
        return (
          <Checkbox
            inputClassName="dp-check-input admin-emp-row-check"
            checked={selectedIds.has(m.id)}
            onChange={() => toggleRow(m.id)}
            data-testid={`employees-list-check-${m.id}`}
            aria-label={`${m.displayName || m.name}: ${labels.listBulk.selectRow}`}
          />
        );
      case 'name':
        return (
          <button type="button" className="admin-emp-cell-name" onClick={() => onOpenEdit(m)}>
            {renderAvatar ? renderAvatar(m, 28) : <AvatarFallback row={m} size={28} />}
            <span className="admin-emp-cell-name-text">
              {m.displayName || m.name}
              {/* 👑 대표 배지 — 이름 «뒤», 조직장 👤(소속 칩)와 자리를 나눈다(§3.1 L8). */}
              {m.isCeo && <CeoBadge label={labels.menu.ceoBadge} />}
              {/* 퇴사일이 지났지만 대표라 자동 퇴사 처리를 멈춘 사람 (PW-1358 · 퇴사 처리 §5-E «대표» 행) — 대표 배지 바로 옆 경고색.
                  말풍선에 퇴사일. 앱이 판정해 글을 넘기고(ceoTransferNote), 대표 지정이 풀리면 사라진다. 규격은 «미가입» 배지와 같다. */}
              {m.isCeo && m.ceoTransferNote && (
                <DpStatusBadge
                  tone="warning"
                  className="admin-emp-role-pill"
                  title={m.ceoTransferNote}
                  data-testid={`employees-ceo-transfer-badge-${m.id}`}
                >
                  {labels.menu.ceoTransferBadge}
                </DpStatusBadge>
              )}
              {/* 아직 가입하지 않은 사람 (PW-1352). 보낸 초대가 있으면 말풍선에 보낸 날·만료일.
                  부르는 쪽이 `unjoinedLabel` 을 주면 그 글로 보인다(초대를 보내기 전 · PW-3956). */}
              {m.unjoined && (
                <DpStatusBadge
                  tone="neutral"
                  className="admin-emp-role-pill"
                  title={m.inviteSentNote || undefined}
                  data-testid={`employees-unjoined-badge-${m.id}`}
                >
                  {m.unjoinedLabel || labels.menu.unjoinedBadge}
                </DpStatusBadge>
              )}
              {/* 재입사자 (PW-1355 · 퇴사 처리 §5-G 「화면 표시」). 말풍선에 최초 입사일·재입사일 — 근속은 현재 구간 기준이라
                  최초 입사일은 말풍선에만 둔다. 규격은 «미가입» 배지와 같다. */}
              {m.isRehire && (
                <DpStatusBadge
                  tone="neutral"
                  className="admin-emp-role-pill"
                  title={m.rehireNote || undefined}
                  data-testid={`employees-rehire-badge-${m.id}`}
                >
                  {labels.menu.rehireBadge}
                </DpStatusBadge>
              )}
              <RolePills member={m} isLeader={isOrgLeader(m)} labels={labels} />
            </span>
          </button>
        );
      case 'displayName': return <TextCell value={m.displayName} />;
      case 'email': return <TextCell value={m.email} />;
      case 'phone': return <TextCell value={m.phone} />;
      case 'employeeCode': return <TextCell value={m.employeeCode} />;
      case 'dept': {
        const label = (
          <ListDeptLabel
            member={m}
            orgTree={orgTree}
            labels={labels}
            leaderUnitIds={(leaderUnitIdsByMember || {})[m.id]}
          />
        );
        // 팝업을 여는 경로는 소속을 **고칠 수 있을 때만** 연다 — 못 고치는 사람에게
        // 눌리는 셀을 주면 눌러 보고 아무 일도 안 일어나는 자리가 된다.
        if (!canEdit || !onChangeAffiliations || isEditOff(m)) return label;
        return (
          <button
            type="button"
            className="admin-emp-cell-dept"
            onClick={() => setDeptPickerFor(m.id)}
            data-testid={`employees-list-dept-${m.id}`}
          >
            {label}
          </button>
        );
      }
      case 'squads': {
        /* 시트 뷰와 **같은 부품**으로 그린다(PW-438) — ⭐리드 표식 · `준비중` 배지 ·
           `종료 N`(SQ5·SQ7). 종전에는 이름을 쉼표로 이어 붙인 한 줄이라 리드가
           누구인지도 준비중인지도 화면에서 사라져 있었다. 두 뷰가 각자 그리면
           별 색·배지 문구가 한쪽만 바뀐다. */
        const chips = (
          <SquadCell
            squads={squadOptions}
            assignments={Array.isArray(m.squads) ? m.squads : []}
            statusLabels={squadPickerLabels}
            closedLabel={squadPickerLabels.closedCount}
          />
        );
        /* 팝업을 여는 경로는 스쿼드를 **고칠 수 있을 때만** 연다 — 소속 셀과 같은
           규칙이다. 못 고치는 사람에게 눌리는 셀을 주면 다시 죽은 자리가 된다.
           `SquadCell` 자체의 `onClick` 대신 `<button>` 으로 감싸는 이유는 키보드로도
           닿아야 하기 때문이다(div 클릭은 Tab 으로 도달하지 않는다). */
        if (!canEdit || !onChangeSquads || squadOptions.length === 0 || isEditOff(m)) return chips;
        return (
          <Tooltip content={squadPickerLabels.cellHint} wrap={false}>
            <button
              type="button"
              className="admin-emp-cell-squads"
              onClick={() => setSquadPickerFor(m.id)}
              data-testid={`employees-list-squads-${m.id}`}
            >
              {chips}
            </button>
          </Tooltip>
        );
      }
      case 'jobPosition': return <TextCell value={axisValueLabel(valueLabels, 'jobPosition', m.jobPosition)} />;
      case 'jobLevel': return <TextCell value={axisValueLabel(valueLabels, 'jobLevel', m.jobLevel)} />;
      case 'jobRank': return <TextCell value={axisValueLabel(valueLabels, 'jobRank', m.jobRank)} />;
      case 'jobFamily': return <TextCell value={axisValueLabel(valueLabels, 'jobFamily', m.jobFamily)} />;
      case 'jobTitle':
        return <AxisPairCell value={m.jobTitle} parent={m.jobFamily} parentLabel={axisValueLabel(valueLabels, 'jobFamily', m.jobFamily)} map={axis.laddersByFamily} labels={labels} testId={`list-unregistered-ladder-${m.id}`} />;
      case 'jobDuty':
        return <AxisPairCell value={m.jobDuty} parent={m.jobTitle} map={axis.dutiesByLadder} labels={labels} testId={`list-unregistered-duty-${m.id}`} />;
      /* 고용형태 — 보이는 글자만 앱이 준 이름표로(영어 화면의 기본 이름 · pivit-work PW-3926). 거르기 · 저장은 저장값 그대로 */
      case 'employmentType': return <TextCell value={axisValueLabel(valueLabels, 'employmentType', m.employmentType)} />;
      /* 미입력(`null`)은 «—» 다 — 0% 가 아니다. `value || ''` 로 쓰면 나중에 0 이
         허용될 때 미입력과 같은 모양이 되어 조용히 틀린다. */
      case 'ftePercent': return <TextCell value={m.ftePercent === null || m.ftePercent === undefined ? '' : `${m.ftePercent}%`} />;
      case 'employmentStatus': return isStatusRestricted(m) ? <TextCell value="" /> : <StatusCell member={m} labels={labels} />;
      case 'workLocation': return <TextCell value={axisValueLabel(valueLabels, 'workLocation', m.workLocation)} />;
      case 'jobCategory': return <TextCell value={axisValueLabel(valueLabels, 'jobCategory', m.jobCategory)} />;
      case 'businessTitle': return <TextCell value={axisValueLabel(valueLabels, 'businessTitle', m.businessTitle)} />;
      case 'workCountry': return <TextCell value={axisValueLabel(valueLabels, 'workCountry', m.workCountry)} />;
      case 'workBuilding': return <TextCell value={axisValueLabel(valueLabels, 'workBuilding', m.workBuilding)} />;
      case 'manager':
        return (
          <ListManagerCell
            member={m}
            labels={labels}
            candidates={managerCandidates}
            onAssignManager={canEdit && !isEditOff(m) ? onAssignManager : undefined}
            renderAvatar={renderAvatar}
            managerRow={m.managerId ? memberById.get(m.managerId) : undefined}
          />
        );
      case 'hireDate': return <TextCell value={(m.hireDate || '').slice(0, 10)} />;
      case 'terminationDate': return <TextCell value={(m.terminationDate || '').slice(0, 10)} />;
      case 'education': return <TextCell value={m.education} />;
      case 'salary': return <TextCell value={m.salary} />;
      case 'workSchedule': return <TextCell value={m.workSchedule} />;
      case 'clockInLast': return <TextCell value={m.clockInLast} />;
      case 'squadLead': return <TextCell value={(m.squadLeadNames || []).join(', ')} />;
      case 'hrbp': return <TextCell value={m.hrbpName} />;
      case 'nameEn': return <TextCell value={m.nameEn} />;
      case 'referrer': return <ReferrerCell m={m} labels={labels.panel} />;
      case 'legalEntity':
        return m.legalEntity
          ? <span className="oe-pick-label" title={m.legalEntity.name}><EntitySwatch color={m.legalEntity.color} />{m.legalEntity.shortName}</span>
          : <Dash />;
      case 'finalGrade': return <TextCell value={m.finalGrade} />;
      case 'actions': {
        /* pivit-work PW-3941 — 함수로 주면 줄마다 가른다: 역할로 여는 사람이 «보기»로만 닿는 사람 줄.
           그 줄에 남을 항목(퇴사 처리 · 초대 · 재입사)이 없으면 ⋯ 도 없다 — 빈 메뉴가 뜨지 않게.
           «등록 취소»는 구성원 설정이 아니라 초대 권한이라 이 줄에도 남는다 */
        const editOff = isEditOff(m);
        /* 고칠 수 없는 사람의 행 메뉴는 «수정 · 조직 배정»뿐이다(나머지 항목은 모두 canEdit 일 때만) — 그 둘을 빼면 ⋯ 도 없다 */
        const resigned = m.employmentStatus === 'terminated';
        const cancelsRegistration = !!m.unjoined && !!onCancelRegistration;
        const keepsItem =
          cancelsRegistration ||
          (!!onDeactivate && !m.unjoined && !resigned && !m.offboardHidden && (!m.offboardingScheduled || !!onCancelOffboarding)) ||
          (!!onInviteMembers && !!m.unjoined && m.inviteBlock === null) ||
          (!!onRehireMember && resigned && !m.emailPurged);
        if (editOff && (!canEdit || !keepsItem)) return <div className="admin-emp-actions-cell" />;
        return (
          <div className="admin-emp-actions-cell">
            <div className="admin-emp-actions">
              <button
                type="button"
                className="admin-emp-btn is-ghost is-sm admin-emp-more"
                onClick={() => openRowMenu(m.id)}
                aria-label={labels.listRowMenu}
                data-testid={`employees-list-rowmenu-${m.id}`}
              >
                <IconMore size={16} />
              </button>
            </div>
            {openMenu === m.id && (
              <RowActionMenu
                labels={labels}
                anchorSelector={`[data-testid="employees-list-rowmenu-${m.id}"]`}
                canEdit={canEdit && (!!onDeactivate || cancelsRegistration)}
                editHidden={editOff}
                onEdit={() => onOpenEdit(m)}
                onChangeManager={() => onOpenEdit(m)}
                onChangeRole={editOff || !onDeactivate ? undefined : () => onOpenEdit(m)}
                onDeactivate={() => onDeactivate?.(m)}
                onCancelOffboarding={onCancelOffboarding ? () => onCancelOffboarding(m) : undefined}
                onCancelRegistration={onCancelRegistration ? () => onCancelRegistration([m.id]) : undefined}
                onInviteSend={onInviteMembers ? () => onInviteMembers([m.id]) : undefined}
                onRehire={onRehireMember ? () => onRehireMember(m) : undefined}
                member={m}
                /* 퇴사자 행은 대표로 지정하지 않는다 — 항목을 흐리게 두고 툴팁으로 까닭을
                   단다(ceo-assign 정책서 §7 E2). 이미 대표면 «해제» 로 바뀌고 그것은 막지 않는다. */
                onCeo={onOpenCeo ? (mode) => onOpenCeo(m, mode) : undefined}
                ceoMode={m.isCeo ? 'release' : 'assign'}
                ceoBlocked={m.employmentStatus === 'terminated' && !m.isCeo}
                onClose={closeRowMenu}
              />
            )}
          </div>
        );
      }
      default: return <Dash />;
    }
  }

  return (
    <Card>
      {/* 인원 합계 한 줄(PW-3628 · admin-spec §3.1 PW-3619 물음 3) — 탭 바 아래 · 검색 줄 위 · 회사 전체 값(거르기 · 검색 · 쪽과 상관없다) */}
      {headcount && (
        <div className="admin-emp-count admin-emp-headcount" data-testid="list-headcount">
          {fill(labels.headcount.line, { n: headcount.employed, a: headcount.inOrg, b: headcount.direct, c: headcount.unassigned })}
          {headcount.concurrent > 0 ? fill(labels.headcount.concurrent, { count: headcount.concurrent }) : null}
          {headcount.resigned > 0 ? fill(labels.headcount.resigned, { count: headcount.resigned }) : null}
        </div>
      )}
      <div className="admin-emp-toolbar">
        <div className="admin-emp-search-wrap">
          <SearchInput
            className="admin-emp-search-box"
            iconClassName="admin-emp-search-icon"
            inputClassName="admin-emp-search"
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder={labels.listSearch}
            data-testid="employees-list-search"
          />
          {/* 검색·소속 필터가 걸리면 결과 수에 «어느 축으로 셌는지»를 적는다
              (admin-spec §3.1 · PW-630). 둘 다 겸직까지 매칭하는데 맨 `3명` 만 보이면
              조직도 카드(`직속 N명`)와 나란히 놓았을 때 정상 차이가 결함으로 읽힌다.
              ⛔ 값은 그대로다 — 겸직자를 빼면 이름으로 못 찾는 사람이 생긴다. */}
          <span className="admin-emp-count" data-testid="list-count">
            {q || dept !== LIST_ALL
              ? String(labels.listCountAxis).split('{count}').join(String(listCount))
              : `${listCount}${labels.countSuffix}`}
            {dept !== LIST_ALL && findOrgEntry(orgTree, dept)?.hasChildren
              ? ` · ${labels.listCountSubtree}`
              : null}
          </span>
          {/* 처음 값 «재직 중» 때문에 가려진 퇴사자(PW-3628) — 누르면 재직상태 «전체». 글자 링크 모양은 같은 화면 `admin-emp-count` 글자 그대로 */}
          {hiddenResigned > 0 && (
            <Button
              className="admin-emp-count admin-emp-count-link"
              data-testid="list-hidden-resigned"
              onClick={() => { setStatus('all'); setPage(1); }}
            >
              {fill(labels.filters.hiddenResigned, { count: hiddenResigned })}
            </Button>
          )}
        </div>
        <div className="admin-emp-toolbar-actions">
          {/* 법인 — 고른 법인을 주 법인으로 둔 사람만 · 아래 체크로 겸직까지(pivit-work PW-3940 · admin-spec §3.2-F «전체 구성원 목록 필터») */}
          {legalEntities && (
            <FilterDropdown
              testId="list-filter-legalEntity"
              label={labels.filters.legalEntity}
              value={entityF === LIST_ALL ? ALL : entityF}
              options={[
                { id: ALL, label: labels.filters.legalEntityAll },
                ...legalEntities.list.map((e) => ({ id: e.id, label: e.name })),
              ]}
              onChange={(v) => {
                setEntityF(v === ALL ? LIST_ALL : v);
                if (v === ALL) setEntityConcurrent(false);
                setPage(1);
              }}
              searchable={legalEntities.list.length >= 10}
              searchLabels={filterSearch}
              footer={(
                <Checkbox
                  className="admin-emp-select-check admin-emp-select-foot"
                  checked={entityConcurrent}
                  disabled={entityF === LIST_ALL}
                  onChange={(e) => { setEntityConcurrent(e.target.checked); setPage(1); }}
                  label={labels.filters.legalEntityConcurrent}
                  data-testid="list-filter-legalEntity-concurrent"
                />
              )}
            />
          )}
          {/* 「일괄 처리 (N)」 은 표 바로 위 선택 바로 옮겼다 (PW-3188 · §3.1-G-2 «일괄 처리»). */}
          {/* 볼 수 있는 열을 한 번에 켜고 되돌린다 (pivit-work PW-4306 · §3.1-I) */}
          <AdminButton tone="ghost" size="sm" data-testid="employees-list-all-cols" disabled={!allColsKnown} onClick={toggleAllCols}>
            {allColsOn ? labels.listCols.showOriginal : labels.listCols.showAll}
          </AdminButton>
          <ColumnPanel
            cols={pickCols.map((c) => ({ ...c, filterable: filterableColIds.has(c.id) }))}
            onSet={setColsOn}
            onReset={resetCols}
            labels={labels}
            filterMark={<FunnelGlyph size={10} />}
          />
          {/* 「⚙ 컬럼」 과 「CSV 업로드」 **사이**다(정책 §2-1) — 업로드와 방향이
              헷갈리지 않게 라벨도 「명부 내보내기」 로 둔다. */}
          {onExportRoster && (
            <ExportMenu
              items={exportItems}
              // E1 — **필터 결과가 0명이면** 잠근다(전체 인원이 남아 있어도).
              // 빈 파일을 만들지 않는 게 규칙이고, 전사 명부는 ③ 으로 받는다.
              disabled={listCount === 0}
              busy={exporting}
              labels={exportLabels}
              onPick={pickExportScope}
            />
          )}
          {canEdit && onCsvUpload && (
            /* 표에서 고친 칸이 저장 전이면 끈다 (PW-1333 · §3.1-G) — 업로드가 같은 칸을 덮어쓴다. 모양은 옆 [컬럼]·[명부 내보내기]와 같은 어드민 버튼(회색 · 작게) — 공용 Button 에 얹어 혼자 36px 였다 (PW-2932). */
            <Tooltip content={te?.blockedReason ?? null}>
              <AdminButton tone="ghost" size="sm" disabled={!!te?.blockedReason} onClick={onCsvUpload} data-testid="employees-list-csv-upload">
                {labels.csvUpload}
              </AdminButton>
            </Tooltip>
          )}
          {/* [PW-1331] 「+ 구성원 초대」는 두지 않는다 — 새 사람 초대는 초대 관리 탭의 「새 초대 발송」 한 곳이다
              (2026-10-05 커트 결정). 명부에 이미 있는 사람에게 다시 보내는 것도 그 창에서 한다. */}
        </div>
      </div>

      {/* 위 줄은 검색과 «적용 중» 칩만 (PW-3188 · admin-spec §3.1-G-2 «위 줄»). 값은 열 머리 깔때기에서 고르고,
          칩은 «{열}: {값} ✕» 로 그 거르기만 푼다. 걸린 것이 없으면 이 줄을 그리지 않는다. */}
      {(filterChips.length > 0 || ladderCleared) && (
        <div className="admin-emp-filterbar" data-testid="list-filter-chips">
          {filterChips.map((ch) => (
            <Chip
              key={`on-${ch.key}`}
              selected
              data-testid={`list-filter-chip-${ch.key}`}
              onRemove={ch.onRemove}
              removeLabel={fill(labels.filters.chipRemove, { label: ch.label })}
              removeProps={{ 'data-testid': `list-filter-chip-${ch.key}-remove` }}
            >
              {ch.label}: {ch.valueText}
            </Chip>
          ))}
          {ladderCleared && (
            <span className="admin-emp-filter-notice" role="status" data-testid="list-filter-ladder-cleared">
              {labels.ladderFilterCleared}
            </span>
          )}
          {filterChips.length > 0 && (
            <Button className="admin-emp-filter-reset" data-testid="list-filter-reset" onClick={resetFilters}>{labels.filters.reset}</Button>
          )}
        </div>
      )}

      {bulkFailure && failedIds.size > 0 && onDismissBulkFailure && (
        <div className="admin-emp-banner is-error" role="alert" data-testid="employees-list-bulk-failure">
          <span className="admin-emp-banner-icon" aria-hidden="true"><IconAlert size={18} /></span>
          <div className="admin-emp-banner-main">
            <div className="admin-emp-banner-title">
              {String(labels.listBulk.failedTitle).split('{count}').join(String(failedIds.size))}
            </div>
            {bulkFailure.message && <div className="admin-emp-banner-body">{bulkFailure.message}</div>}
          </div>
          <div className="admin-emp-banner-actions">
            <Button
              variant="secondary"
              size="sm"
              data-testid="employees-list-failed-only"
              aria-pressed={failedOnly}
              onClick={() => { setFailedOnly(!failedOnly); setPage(1); }}
            >
              {failedOnly ? labels.listBulk.failedShowAll : labels.listBulk.failedOnly}
            </Button>
            <Button
              variant="ghost"
              size="sm"
              data-testid="employees-list-failed-dismiss"
              onClick={() => { setFailedOnly(false); onDismissBulkFailure(); }}
            >
              {labels.listBulk.failedDismiss}
            </Button>
          </div>
        </div>
      )}

      {/* 선택 바 (PW-3188 · admin-spec §3.1-G-2 «한 번에 넣기» · «일괄 처리») — 하나라도 체크하면 표 바로 위.
          체크한 사람이 모두 필터에 가려져도 남는다(E15 · 체크는 필터를 바꿔도 남는다). 세로로 스크롤해도 표 위에 붙어 있다. */}
      {selectable && selectedCount > 0 && (
        <div className="admin-emp-selbar" role="region" aria-label={fill(labels.listBulk.selected, { count: selectedCount })} data-testid="employees-selbar">
          <span className="admin-emp-selbar-count" data-testid="employees-selbar-count">
            {fill(labels.listBulk.selected, { count: selectedCount })}
            {hiddenChecked > 0 && (
              <span className="admin-emp-selbar-hidden">{fill(labels.listBulk.selectedHidden, { hidden: hiddenChecked })}</span>
            )}
          </span>
          {te && fillCols.length > 0 && (
            <FillMenu te={te} fillCols={fillCols} selectedIds={selectedIds} hiddenCount={hiddenChecked} labels={labels} />
          )}
          {/* 표에 저장 전 칸이 있으면 «일괄 처리»만 끈다 — «한 번에 넣기»는 켜 둔다(§3.1-G-2 «일괄 처리» · §3.1-G 권고 2). */}
          <BulkMenu count={selectedCount} items={bulkItems} labels={labels} blockedReason={te?.blockedReason ?? null} />
          <span className="admin-emp-selbar-spacer" />
          <Button
            className="admin-emp-filter-reset"
            data-testid="employees-selbar-clear"
            onClick={() => setSelectedIds(new Set())}
          >
            {labels.listBulk.clear}
          </Button>
        </div>
      )}

      {/* 서버 모드 목록 받기(PW-1137) — 받는 중 · 못 받았을 때 표 위 한 줄. 전역 오류 화면으로 가지 않는다. */}
      {serverList?.failed ? (
        <div className="admin-emp-banner is-error" role="alert" data-testid="employees-list-server-failed">
          <span className="admin-emp-banner-icon" aria-hidden="true"><IconAlert size={18} /></span>
          <div className="admin-emp-banner-main">
            <div className="admin-emp-banner-title">{serverList.labels?.failed}</div>
          </div>
          <div className="admin-emp-banner-actions">
            <Button variant="secondary" size="sm" data-testid="employees-list-server-retry" onClick={() => serverList.onRetry?.()}>
              {serverList.labels?.retry}
            </Button>
          </div>
        </div>
      ) : pageWaiting ? (
        /* 받는 중은 경고가 아니다 — 경고 배너 제목(주황)이 아니라 «불러오는 중» 한 줄(조직도 «구성원을 불러오는 중…»과 같은 모양) */
        <LoadingState size="inline" data-testid="employees-list-server-loading">
          <Stack direction="row" gap="sm">
            <Spinner size={12} />
            <NoteText as="span" tone="read">{serverList.labels?.loading}</NoteText>
          </Stack>
        </LoadingState>
      ) : null}

      {/* 새 열 값을 못 받음 — 이미 보이던 열은 그대로 쓴다 (PW-4306 · §3.1-I «늦거나 실패할 때») */}
      {extraCols?.failed && (
        <div className="admin-emp-banner is-error" role="alert" data-testid="employees-list-extra-failed">
          <span className="admin-emp-banner-icon" aria-hidden="true"><IconAlert size={18} /></span>
          <div className="admin-emp-banner-main">
            <div className="admin-emp-banner-title">{labels.listCols.extraFailed}</div>
          </div>
          <div className="admin-emp-banner-actions">
            <Button variant="secondary" size="sm" data-testid="employees-list-extra-retry" onClick={() => extraCols.onRetry?.()}>
              {labels.listCols.extraRetry}
            </Button>
          </div>
        </div>
      )}

      <ColumnJump groups={liveGroups} current={currentGroup} onJump={jumpToGroup} labels={labels} />

      {/* 표는 이 컨테이너 안에서만 가로로 흐른다 — 페이지가 통째로 옆으로 밀리면
          스크롤 막대가 화면 밖으로 나가 손이 닿지 않는다(PW-400 §3). */}
      <div ref={tableBoxRef} onScrollCapture={onTableScroll}>
      <RosterTable
        scroll="both"
        scrollClassName="admin-emp-table-wrap"
        scrollTestId="employees-list-table-wrap"
        tableClassName={te ? 'admin-emp-table is-range-select' : 'admin-emp-table'}
        fixed
        nowrap
        minWidth={minWidth}
        columns={cols.map((c) => ({
          key: c.id,
          width: c.width,
          /* 체크박스 · 이름 두 열은 가로로 밀어도 왼쪽에 남는다 (PW-1333 · admin-spec §3.1 «정렬 · 고정 열»).
             열이 스물 넘어 오른쪽 칸만 보면 그 줄이 누구인지 알 수 없다. 경계선은 명단 표(roster-table.css)가 긋는다. */
          sticky: c.id === 'select' || c.id === 'name',
          /* 열 id 를 DOM 에 남긴다 — 두 보기의 열 묶음을 견주는 테스트가 여기서
             읽는다(PW-463). 라벨로 견주면 i18n 을 바꿀 때마다 테스트가 깨진다. */
          headerProps: {
            'data-testid': `list-head-${c.id}`,
            'data-group-start': groupStarts.has(c.id) || undefined,
            // 정렬 상태는 머리 칸(th)이 알린다 — 화면 읽기 프로그램은 버튼이 아니라 칸에서 읽는다(조직 현황 목록과 같다).
            'aria-sort': sort?.col === c.id ? (sort.dir === 'desc' ? 'descending' : 'ascending') : undefined,
          },
          cellProps: te && rangeCols.includes(c.id)
            ? (m, ri) => ({
                'data-col': c.id,
                'data-group-start': groupStarts.has(c.id) || undefined,
                /* 고른 칸 (PW-2814 · §3.1-G-1 ① «범위 고르기») — 입력이 열린 칸은 표시하지 않는다(입력 글자를 덮지 않게) */
                'data-range': inRange(ri, c.id) && !(editing && editing.id === m.id && editing.colId === c.id) ? 'true' : undefined,
                onMouseDown: (e) => rangeDown(e, ri, c.id),
                // Shift+클릭은 범위 넓히기 — 칸 입력 · 구성원 창 · 소속 팝업을 열지 않게 칸에서 먼저 받는다
                onClickCapture: (e) => { if (e.shiftKey) e.stopPropagation(); },
                onMouseEnter: () => rangeEnter(ri, c.id),
              })
            : { 'data-col': c.id, 'data-group-start': groupStarts.has(c.id) || undefined },
          header: c.id === 'select' ? (
            /* 지금 보고 있는 «쪽»만 켜고 끈다 — 안 보이는 쪽까지 켜면 화면이
               몇 명을 골랐는지 말해 주지 않은 채 숫자만 뛴다. */
            <Checkbox
              inputClassName="dp-check-input admin-emp-row-check"
              checked={pageAllChecked}
              onChange={togglePage}
              data-testid="employees-list-check-all"
              aria-label={labels.listBulk.selectPage}
            />
          ) : c.id === 'actions' ? c.label : headCell(c),
        }))}
        rows={pageRows}
        rowKey={(m) => m.id}
        rowProps={(m) => (failedIds.has(String(m.id))
          ? { 'data-testid': `employees-list-row-${m.id}`, tone: 'error', 'data-bulk-failed': 'true' }
          : { 'data-testid': `employees-list-row-${m.id}` })}
        renderCell={(m, col) => editCell(m, col.key) ?? cell(m, col.key)}
        // 서버 모드에서 받는 중 · 못 받았을 때는 «맞는 사람 없음»이 아니다 — 위 한 줄이 말한다(PW-1137)
        empty={pageWaiting || serverList?.failed ? '' : (
          <FilteredEmpty text={labels.listEmptyFiltered} clearLabel={labels.filters.reset} onClear={resetFilters} testId="employees-list-no-match" />
        )}
      />
      </div>
      {/* 저장 바 (PW-1333 · §3.1-G «저장 바») — 부르는 쪽이 그린다. 표 바로 아래에 붙는다. */}
      {te?.footer ?? null}

      {/* 소속(기능조직) 팝업 — 겸직 다중 선택 + [매니저로].
          🔴 조직장 지정은 여기와 구성원 상세의 소속 팝업 두 곳이다(PW-326 · PW-3529). 시트의 같은
             팝업에는 `onToggleLeader` 를 주지 않아 버튼이 뜨지 않는다. */}
      {deptPicker && (
        <OrgTreePicker
          open
          multi
          units={orgUnits}
          subtitle={deptPicker.displayName || deptPicker.name}
          selectedIds={deptPickerSelected}
          primaryId={deptPickerPrimary}
          retainedIds={deptPickerRetained}
          // 고를 수 없는 조직(회사 맨 위 · pivit-work PW-3161) — 미배정 [조직 배정] 팝업과 같은 규칙
          lockedIds={deptPickerLocked}
          leaderUnitIds={(leaderUnitIdsByMember || {})[deptPicker.id] || []}
          // 조직장 지정은 서버 한 번의 변경이라 「적용」 을 기다리지 않고 그 자리에서 보낸다 —
          // 소속 선택과 묶으면 취소를 눌렀을 때 무엇이 되돌아가는지가 흐려진다.
          onToggleLeader={onToggleOrgLeader
            ? (unitId, next) => onToggleOrgLeader(deptPicker.id, unitId, next)
            : undefined}
          // L6 — 퇴사자는 조직장이 될 수 없다. 감추지 않고 이유를 남긴다.
          canBeLeader={deptPicker.employmentStatus !== 'terminated'}
          saveNotice={orgSaveNotice ?? instantSaveNotice}
          // 기획서 admin-spec §3.1 PW-1838 «그 아래 한 줄 … 상시 노출» — 구성원 상세 팝업과 같은 줄(pivit-work PW-2999)
          footerNote={labels.panel?.orgPickerFooter}
          // 저장을 기다린다 — 거절되면(발령 충돌 등) 팝업이 고른 값 그대로 남는다(PW-2909). 닫기는 피커가 onClose 로.
          onApply={({ unitIds, primaryUnitId }) => onChangeAffiliations(deptPicker.id, { unitIds, primaryUnitId })}
          // [적용] 위 승인 안내(pivit-work PW-3178) — 고를 때마다 부르는 쪽이 다시 잰다
          onPickChange={affiliationApproval ? (pick) => affiliationApproval.onPick(deptPicker.id, pick) : undefined}
          approvalNote={affiliationApproval?.note}
          applyDisabled={!!affiliationApproval?.applyDisabled}
          onClose={() => { affiliationApproval?.onPick(deptPicker.id, null); setDeptPickerFor(null); }}
          labels={labels.orgPicker}
        />
      )}

      {/* 일괄 «소속 추가» 팝업 (PW-608) — 폐기된 스프레드시트의 같은 팝업을 그대로
          가져왔다. 두 가지가 단건 소속 팝업과 다르다:
            · `selectedIds={[]}` — 고른 사람마다 소속이 달라 「지금 상태」를 그릴 수 없다.
              빈 채로 열어 **더할 것만** 고르게 한다.
            · `primarySelectable={false}` — 주 소속은 이 조작으로 바뀌지 않는다. 칸을
              두면 「여러 명의 주 소속을 한 번에 갈아 끼운다」로 읽힌다.
          조직장 지정(`onToggleLeader`)도 주지 않는다 — 사람마다 따져야 하는 조작이다. */}
      {bulkOrgOpen && selectable && onAppendAffiliations && orgUnits.length > 0 && (
        <OrgTreePicker
          open
          multi
          primarySelectable={false}
          units={orgUnits}
          selectedIds={[]}
          // 회사 맨 위는 더할 조직이 아니다 — 소속 없는 사람이면 주 소속으로 승계돼 미배정으로 남는다(pivit-work PW-3161).
          // 사람마다 다르지 않아 빈 사람으로 묻는다(대표 · 직속 예외는 한 사람을 볼 때만 뜻이 있다).
          lockedIds={affiliationLockedIds?.({})}
          subtitle={fill(labels.listBulk.orgAppendSubtitle, { count: selectedCount })}
          onApply={({ unitIds }) => applyBulkOrgAppend(unitIds)}
          onClose={() => setBulkOrgOpen(false)}
          labels={labels.orgPicker}
        />
      )}

      {/* 일괄 처리 창 3종 (PW-610). 고른 사람이 0명이 되면 창도 함께 닫는다 —
          드롭다운은 사라지는데 창만 남으면 대상 없는 「적용」 버튼이 남는다. */}
      {bulkModal === 'manager' && selectable && onAssignManagerBulk && selectedCount > 0 && (
        <BulkManagerModal
          selectedRows={selectedRows}
          candidates={managerCandidates}
          labels={labels}
          onClose={() => setBulkModal(null)}
          onApply={onAssignManagerBulk}
        />
      )}
      {bulkModal === 'status' && selectable && onBulkChangeStatus && selectedCount > 0 && (
        <BulkStatusModal
          selectedRows={selectedRows}
          labels={labels}
          onClose={() => setBulkModal(null)}
          onApply={onBulkChangeStatus}
        />
      )}
      {bulkModal === 'deactivate' && selectable && onBulkDeactivate && selectedCount > 0 && (
        <BulkDeactivateModal
          selectedRows={selectedRows}
          labels={labels}
          onClose={() => setBulkModal(null)}
          onApply={onBulkDeactivate}
        />
      )}

      {/* 스쿼드 선택 팝업 (PW-438) — 시트 뷰와 **같은 `SquadPicker`** 다.
          정본 §3.1 이 이 뷰에 정해 둔 「셀 클릭 → 팝업」 경로이며, 리드 교체
          확인 모달(SQ10)·승격 안내 없음(SQ11)까지 부품이 그대로 들고 온다. */}
      {squadPickerFor && canEdit && onChangeSquads && squadOptions.length > 0 && (() => {
        const target = members.find((m) => m.id === squadPickerFor) || {};
        /* SQ10 교체 확인 문구용 — **대상 본인은 제외**한다. 자기 자신을 「기존 리드」
           로 보여 주면 리드를 껐다 켜는 것만으로 남의 지정을 해제한다는 문구가 뜬다.
           목록은 페이지 단위로 자르지만 여기서는 **전체 명부**를 훑는다 — 다음
           페이지에 있는 현 리드를 놓치면 확인 문구가 조용히 빈다. */
        const leadNames = {};
        for (const other of members) {
          if (other.id === squadPickerFor) continue;
          for (const a of Array.isArray(other.squads) ? other.squads : []) {
            if (a.isLead) leadNames[String(a.squadId)] = other.displayName || other.name;
          }
        }
        return (
          <SquadPicker
            open
            squads={squadOptions}
            memberName={target.displayName || target.name}
            value={Array.isArray(target.squads) ? target.squads : []}
            leadNameBySquadId={leadNames}
            labels={squadPickerLabels}
            onApply={(next) => onChangeSquads(squadPickerFor, next)}
            saveNotice={instantSaveNotice}
            onClose={() => setSquadPickerFor(null)}
          />
        );
      })()}

      {gateScope && (
        <SalaryExportModal
          key={exportRetry?.key ?? 'first'}
          initialReason={exportRetry?.reason}
          // ② 를 고른 채 연봉 확인 창을 열면 «고른 사람 수»가 맞다 — 필터 결과 수를
          // 보여주면 창이 말한 인원과 실제 파일의 행 수가 갈린다.
          count={exportRetry?.request.rowCount ?? (gateScope === 'selected' ? selectedCount : listCount)}
          columnCount={gateScope === 'upload_form' ? (uploadForm?.columnCount ?? 0) : (exportRetry?.request.columns.length ?? exportColumns.length)}
          // 마지막 조각은 늘 «… 포함»이라 위험 표시(빨강)를 붙인다 — 전체 필드도 «연봉·계좌번호·주민번호 포함»(pivit-work PW-3631 · 정책 §2-4 «민감 3종»).
          riskyLast
          // 전체 필드는 화면 열 수가 아니라 인사 항목 전부라 제목·본문만 그 문구로 바꾼다.
          labels={gateScope === 'full'
            ? {
              ...exportLabels,
              salaryTitle: exportLabels?.fullTitle || '전체 필드 명부를 내보냅니다',
              salaryBody: exportLabels?.fullBody || '대상 {count}명 · 인사 항목 전부 · 연봉·계좌번호·주민번호 포함',
              // [민감 3종 빼고]는 연봉·은행 계좌번호·주민번호 3열을 뺀다(정책 §2-4 · 시안 admin-app.jsx 확인 창 · pivit-work PW-3631).
              salaryExclude: exportLabels?.fullExclude || '민감 3종 빼고 내보내기',
              // 무엇이 나가는지 먼저 알린다 — 다건 항목은 한 셀에 요약(정책 §2-4 «다건 항목» · 시안 admin-app.jsx 확인 창 · pivit-work PW-3631).
              salaryNote: exportLabels?.fullNote || '시트 106항목 전량입니다. 다건 항목(학력·경력·자격증·교육·부양가족·서류·휴가)은 한 셀에 요약됩니다.',
            }
            /* 업로드 양식(⑤ · §2-5) — 보상 «열 묶음»을 묻는 창이라 제목·본문·버튼을 그 말로 바꾸고, 파일에 없는
               기록을 한 줄 알린다. */
            : gateScope === 'upload_form'
              ? {
                ...exportLabels,
                salaryTitle: exportLabels?.compTitle || '보상 열이 포함된 명부를 내보냅니다',
                salaryBody: exportLabels?.compBody || '대상 {count}명 · {columns}열 · 급여·보상·복리후생 열 포함',
                salaryExclude: exportLabels?.compExclude || '보상 열 빼고 내보내기',
                salaryInclude: exportLabels?.compInclude || '포함해 내보내기',
                salaryNote: exportLabels?.uploadNote || '학력 목록·경력·부양가족·증빙서류·보상 이력은 파일에 없어요. 앱에서만 관리해요',
                // 잠근 ZIP 은 그대로 다시 올릴 수 없다 — 이 범위에만 한 문장이 더 붙는다(§2-3-A «안내 한 줄»).
                lockGuide: exportLabels?.lockGuideUpload
                  || '포함해 내보내려면 아래를 채워 주세요. 파일은 비밀번호로 잠근 압축 파일(ZIP)이고, 풀면 CSV가 나옵니다. 다시 올릴 때는 압축을 푼 CSV를 올려 주세요.',
              }
              : (exportRetry ? exportRetry.request.columns.some((id) => extraById.get(id)?.group === 'pay') : payVisible)
                ? {
                  ...exportLabels,
                  salaryTitle: exportLabels?.compTitle || '보상 열이 포함된 명부를 내보냅니다',
                  salaryBody: exportLabels?.compBody || '대상 {count}명 · {columns}열 · 급여·보상·복리후생 열 포함',
                  salaryExclude: exportLabels?.compExclude || '보상 열 빼고 내보내기',
                  salaryInclude: exportLabels?.compInclude || '포함해 내보내기',
                }
                : exportLabels}
          onClose={closeSalaryGate}
          onExclude={() => {
            const scope = gateScope;
            const retry = exportRetry;
            closeSalaryGate();
            if (retry) { rerunExport(retry.request, false); return; }
            // 🔴 화면의 ⚙ 토글은 끄지 않는다 — 파일 선택이 화면 상태를 바꾸지 않는다(§5-1).
            runExport(scope, false);
          }}
          onInclude={(lock) => {
            const scope = gateScope;
            const retry = exportRetry;
            closeSalaryGate();
            if (retry) { rerunExport(retry.request, true, lock); return; }
            runExport(scope, true, lock);
          }}
        />
      )}

      {listCount > 0 && (
        <Pagination
          page={safePage}
          totalPages={totalPages}
          pageSize={pageSize}
          total={listCount}
          onPageChange={setPage}
          labels={labels.listPagination}
          countSuffix={labels.countSuffix}
        />
      )}
    </Card>
  );
}

/**
 * 재직 상태별 날짜 칸 (§3.2.1) — 상태를 고르면 그 상태의 날짜 칸이 즉시 노출된다.
 *
 * 🔴 **칸은 두 자리에 있어도 저장 경로는 하나다.** 같은 값을 두 화면이 각자의 경로로
 * 쓰면 한쪽이 다른 쪽을 덮는다(소속이 실제로 그랬다 — PW-368). 그래서 필드마다
 * «누구의 저장 경로를 타는가»(`via`)를 여기에 못박는다:
 *
 *  · `identity` — 수습 종료일·휴직 시작/종료일. HR 기록 모달과 **같은** 신원 저장
 *    경로(`onSaveIdentity`)를 탄다. 이 패널은 그 값의 두 번째 입력 «자리»일 뿐,
 *    두 번째 «경로» 를 만들지 않는다.
 *  · `member` — 퇴사일. 구성원 저장 patch(`onSave`)가 정본이고, 시트의 퇴사일 열과
 *    같은 경로다. 서버는 명시된 퇴사일을 존중하고, 안 보내면 전환 시각으로 채운다.
 */
const STATUS_DATE_FIELDS = {
  active: [],
  probation: [{ field: 'probationEndDate', label: 'probationEnd', via: 'identity' }],
  on_leave: [
    { field: 'leaveStartDate', label: 'leaveStart', via: 'identity' },
    { field: 'leaveEndDate', label: 'leaveEnd', via: 'identity' },
  ],
  terminated: [],
};

/**
 * 퇴사일 칸 — 상태와 무관하게 **늘** 보인다 (§3.2.1 · PW-943).
 *
 * 재직 중인 사람의 앞으로의 퇴사일(「출근 종료」 표시의 전제)과 계약직·인턴의 계약 종료일
 * (등록 때 넣는데 그때 상태는 재직이다)을 넣을 자리가 필요하다. 종전에는 「퇴사」를 골라야
 * 칸이 떠서, 퇴사로 바꿨다가 날짜를 넣고 재직으로 되돌리는 우회만 있었다.
 * 넣어도 상태는 바로 안 바뀐다 — 퇴사일이 지나면 서버가 퇴사로 바꾼다(§3.2.6).
 * 퇴사 상태에서는 **필수**다(비면 저장 버튼이 꺼진다).
 */
const TERMINATION_DATE_FIELD = { field: 'terminationDate', label: 'resignedAt', via: 'member' };

/**
 * 휴직 사유 6종과 연차 출근율에서 쓰이는 쪽 (pivit-work PW-2520 · admin-spec §3.2.1 «휴직 사유» 표 · spec-leave §6-4).
 * `count` = 출근한 것으로 본다 · `exclude` = 소정근로일에서 뺀다. 순서는 코어 값 순서다.
 */
const LEAVE_REASONS = [
  { key: 'childcare', attend: 'count' },
  { key: 'family_care', attend: 'exclude' },
  { key: 'work_injury', attend: 'count' },
  { key: 'maternity', attend: 'count' },
  { key: 'personal', attend: 'exclude' },
  { key: 'other', attend: 'exclude' },
];

/** 휴직 사유 칸 아래 한 줄 — 고르면 출근율 안내, 안 골랐으면 필수/선택 안내(§3.2.1 «필수 여부» · «고른 뒤 안내»). */
function leaveReasonHint(reason, leaveAddon, L) {
  const picked = LEAVE_REASONS.find((r) => r.key === reason);
  if (picked) return picked.attend === 'count' ? L.leaveReasonCounts : L.leaveReasonExcludes;
  return leaveAddon ? L.leaveReasonRequired : L.leaveReasonOptional;
}

/** 휴직 사유 고르기 — 구성원 창과 일괄 휴직 창이 같은 칸을 쓴다. */
function LeaveReasonSelect({ value, onChange, disabled, L, testId }) {
  return (
    <Select
      className="admin-emp-input"
      value={value || ''}
      disabled={disabled}
      onChange={(e) => onChange(e.target.value)}
      aria-label={L.leaveReason}
      data-testid={testId}
    >
      <option value="">{L.leaveReasonNone}</option>
      {LEAVE_REASONS.map((r) => (
        <option key={r.key} value={r.key}>{L.leaveReasons?.[r.key] ?? r.key}</option>
      ))}
    </Select>
  );
}

/** 날짜 앞 10자(`YYYY-MM-DD`)만 — 서버가 시각까지 붙여 보내도 날짜로 비교한다. */
const ymdOf = (v) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : '');

/**
 * 퇴사일 칸이 저장을 막는 사유 (§3.2.1 ①④ · PW-943 후속 · David 확정) — 없으면 `null`.
 *
 *  · `missing` — 퇴사 상태인데 퇴사일이 비었다. 퇴사 예약(`offboardingScheduled`)이 걸린
 *    사람도 같다 — 예약은 그 날짜에 실행되므로 날짜를 비우면 예약이 떠 버린다(PW-1081).
 *  · `beforeLastDay` — 마지막 출근일이 퇴사일보다 늦다. 같은 날은 된다(남은 휴가를 쓰면
 *    마지막 출근일이 앞서고, 휴가 없이 나가면 같은 날이다).
 *
 * 마지막 출근일은 이 창이 아니라 HR 기록 창에서 고친다. 그래서 비교 대상은 목록 행에
 * 실린 저장된 값이다.
 */
function terminationDateProblem(draft, savedLastWorkingDate, offboardingScheduled = false) {
  const end = ymdOf(draft?.terminationDate);
  if ((draft?.employmentStatus === 'terminated' || offboardingScheduled) && !end) return 'missing';
  const last = ymdOf(savedLastWorkingDate);
  if (end && last && last > end) return 'beforeLastDay';
  return null;
}

/**
 * 계약 칸 (pivit-work PW-3194 · admin-spec §3.2.2 «PW-3190 · PW-3194») — 계약 시작일 · 계약 종료일(마지막 근무일).
 * 고용형태가 계약직 · 인턴인 사람에게만 보이고, 값은 HR 정보에서 읽어 신원 저장 경로로 나간다(퇴사일 · 고용형태와 같은 [저장]).
 */
const CONTRACT_FIELDS = ['contractStartDate', 'contractEndDate'];
/** 계약 기간이 있는 고용형태 — 서버 `CONTRACT_EMPLOYMENT_TYPES` 와 같은 두 값(코어 §1-3-a 4종 중 둘). */
const CONTRACT_EMPLOYMENT_TYPES = ['계약직', '인턴'];
const isContractEmploymentType = (t) => CONTRACT_EMPLOYMENT_TYPES.includes(String(t ?? '').trim());
/** `YYYY-MM-DD` 의 다음 날 — 날짜만 센다(시간대에 흔들리지 않게 UTC 로). 날짜가 아니면 ''. */
function dayAfterYmd(d) {
  const day = ymdOf(d);
  if (!day) return '';
  const x = new Date(`${day}T00:00:00Z`);
  if (Number.isNaN(x.getTime())) return '';
  x.setUTCDate(x.getUTCDate() + 1);
  return x.toISOString().slice(0, 10);
}
/** 비어 있는 계약 시작일이 따르는 날 — 입사일과 현 고용형태 시작일 중 늦은 날(같으면 입사일). `from` 은 안내 문구 갈래. */
function contractStartBasis(hireDate, employmentTypeStartDate) {
  const hire = ymdOf(hireDate);
  const typeStart = ymdOf(employmentTypeStartDate);
  return typeStart && typeStart > hire ? { date: typeStart, from: 'typeStart' } : { date: hire, from: 'hire' };
}
/** 계약 기간이 2년을 넘나 — 종료일이 시작일의 2년 뒤 같은 날이거나 그 뒤(2026-01-01 ~ 2027-12-31 은 딱 2년이라 아니다). */
function contractOverTwoYears(start, end) {
  const s = ymdOf(start);
  const e = ymdOf(end);
  if (!s || !e) return false;
  return e >= `${Number(s.slice(0, 4)) + 2}${s.slice(4)}`;
}
/** 바뀐 계약 종료일의 갈래 — 연장 · 앞당김 · 지움(계약 연장 이력 줄 · «저장하면 한 줄 남습니다»). */
const contractChangeKind = (before, after) => (!after ? 'cleared' : after > before ? 'extended' : 'shortened');
/** 계약 칸 문구 기본값 — 소비자가 `labels.panel.contract` 로 덮는다. `{date}` 등은 캔버스가 채운다. */
const CONTRACT_DEFAULT_LABELS = {
  startLabel: '계약 시작일',
  endLabel: '계약 종료일(마지막 근무일)',
  historyLabel: '계약 연장 이력',
  startFollowsHire: '비어 있으면 입사일({date})을 따릅니다',
  startFollowsTypeStart: '비어 있으면 현 고용형태 시작일({date})을 따릅니다',
  startFollowsNone: '비어 있으면 입사일을 따릅니다',
  startClearHire: '비우기: 입사일 따르기',
  startClearTypeStart: '비우기: 현 고용형태 시작일 따르기',
  startReadHire: '{date} (입사일을 따름)',
  startReadTypeStart: '{date} (현 고용형태 시작일을 따름)',
  endHint: '마지막으로 일하는 날입니다',
  endHintLeave: '마지막으로 일하는 날입니다. 연차 정책에서 ‘계약 기간에 맞춰 줍니다’를 켠 회사는 이 기간의 개월 수로 연차를 줍니다',
  endBeforeStart: '계약 종료일은 계약 시작일({date})보다 앞설 수 없습니다',
  overTwoYears: '계약 기간이 2년을 넘습니다({start} ~ {end}). 기간의 정함이 없는 계약으로 보는지 노무 담당과 확인해 주세요',
  resignFill: '퇴사일을 {date}(으)로 함께 채웁니다(위 퇴사일 칸에서 고칠 수 있습니다). 그날 퇴사 처리가 자동 실행되고, 만료 1개월 전 알림도 퇴사일을 따릅니다',
  resignChange: '퇴사일을 {before} → {after}(으)로 함께 고칩니다(위 퇴사일 칸에서 고칠 수 있습니다). 그날 퇴사 처리가 자동 실행되고, 만료 1개월 전 알림도 퇴사일을 따릅니다',
  resignClear: '퇴사일({date})도 함께 비웁니다',
  resignPast: '계약 종료일 다음 날이 오늘이거나 지나서 퇴사일은 채우지 않습니다. 퇴사했으면 목록 행 ⋯ > 비활성화에서 처리하세요',
  resignScheduled: '퇴사 예약({date})이 걸려 있어 퇴사일은 그대로 둡니다. 계속 일하면 목록 행 메뉴에서 퇴사 예약을 취소하세요',
  resignGuarded: '퇴사일 칸이 잠겨 있어 퇴사일은 채우지 않습니다',
  resignMismatch: '퇴사일({term})이 계약 종료일 다음 날({next})이 아닙니다. 마지막 근무일이 계약 종료일이면 퇴사일은 {next}입니다',
  extendAsk: '계약을 연장했는데 퇴사일({date})이 새 계약 종료일까지 오지 않습니다. 그날 퇴사 처리가 자동 실행됩니다. 퇴사일을 어떻게 할지 골라 주세요',
  resignSetNext: '퇴사일을 {date}(으)로 바꾸기',
  resignKeep: '퇴사일 그대로 두기',
  resignKept: '퇴사일을 그대로 둡니다',
  typeLeaveCleared: '계약 종료일 다음 날이던 퇴사일({date})을 비웁니다. 남겨 두면 그날 퇴사 처리가 자동 실행됩니다',
  typeLeaveRemains: '퇴사일({date})이 남아 있습니다. 그날 퇴사 처리가 자동 실행됩니다. 계속 일하면 퇴사일을 비워 주세요',
  typeLeaveScheduled: '퇴사 예약({date})이 걸려 있습니다. 계속 일하면 목록 행 메뉴에서 퇴사 예약을 취소하세요',
  typeLeaveRestore: '퇴사일 되돌리기',
  resignHint: '재직 중이면 비워 두거나 퇴사 예정일을 넣습니다. 아래 계약 종료일을 넣으면 그 다음 날로 채웁니다. 넣어도 바로 퇴사로 바뀌지 않고, 퇴사일이 되면 회사 기본값으로 퇴사 처리가 자동 실행됩니다.',
  historyLine: '{before} → {after} · {kind}',
  historyPending: '저장하면 한 줄 남습니다: {before} → {after} · {kind}',
  historyCleared: '(비움)',
  historyLoading: '불러오는 중…',
  historyLoadError: '계약 연장 이력을 불러오지 못했습니다',
  kinds: { extended: '연장', shortened: '앞당김', cleared: '지움' },
};

/**
 * 계약 연장 이력 (pivit-work PW-3194 · admin-spec §3.2.2 «계약 연장 이력») — 따로 쌓는 기록이 아니라 개인정보 변경 이력의
 * «계약 종료일» 줄을 골라 보인다. 값이 있던 종료일이 바뀐 저장마다 한 줄 · 새 것이 위 · 빈 칸에 처음 넣은 저장은 줄이 없다.
 * `load(memberId, { field })` 는 변경 이력 탭과 같은 조회(첫 쪽만). 미주입이면 `—`.
 */
function ContractHistoryLines({ memberId, load, L, pending }) {
  const [state, setState] = useState(load ? { status: 'loading', items: [] } : { status: 'ready', items: [] });
  useEffect(() => {
    if (!load) return undefined;
    let alive = true;
    Promise.resolve(load(memberId, { field: 'contractEndDate' }))
      .then((page) => { if (alive) setState({ status: 'ready', items: page?.items || [] }); })
      .catch(() => { if (alive) setState({ status: 'error', items: [] }); });
    return () => { alive = false; };
  }, [memberId, load]);
  const lines = state.items
    .filter((h) => (!h.field || h.field === 'contractEndDate') && ymdOf(h.before))
    .map((h) => {
      const before = ymdOf(h.before);
      const after = ymdOf(h.after);
      const kind = contractChangeKind(before, after);
      // 줄 모양 «{바꾼 날} {바꾼 사람} · {변경 사유}»(admin-spec §3.2.2 «계약 연장 이력») — 날짜와 사람은 띄어 쓰고 사유 앞에 « · »
      const who = [String(h.changedAt || '').slice(0, 10), h.actor?.name].filter(Boolean).join(' ');
      const meta = [who, (h.reason || '').trim()].filter(Boolean).join(' · ');
      return { id: h.id || `${h.changedAt}-${before}-${after}`, text: fill(L.historyLine, { before, after: after || L.historyCleared, kind: L.kinds?.[kind] || kind }), meta };
    });
  return (
    <span className="admin-emp-contract-history" data-testid="employees-panel-contract-history">
      {pending && <div className="admin-emp-manager-note" data-testid="employees-panel-contract-history-pending">{pending}</div>}
      {state.status === 'loading' && <div className="admin-emp-manager-note">{L.historyLoading}</div>}
      {state.status === 'error' && <div className="admin-emp-manager-note" role="alert">{L.historyLoadError}</div>}
      {state.status === 'ready' && lines.length === 0 && !pending && <div className="msc-pair-value is-empty" />}
      {lines.map((ln) => (
        // 줄 글자는 같은 패널 값 칸 모양(msc-pair-value) — 클래스가 없으면 바깥 글자(16px · 검정)를 물려받아 둘레 칸보다 커진다(pivit-work PW-3194 11-28 되돌림)
        <div key={ln.id} className="msc-pair-value" data-testid="employees-panel-contract-history-line">
          {ln.text}
          {ln.meta && <span className="admin-emp-manager-note"> · {ln.meta}</span>}
        </div>
      ))}
    </span>
  );
}

/** 이 컴퓨터의 오늘(`YYYY-MM-DD`) — 소비자가 `today` 를 넘기지 않았을 때만. */
function localTodayYmd() {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}-${String(n.getDate()).padStart(2, '0')}`;
}

/** 신원 저장 경로가 들고 있는 날짜 칸 — 패널이 따로 불러와야 하는 값들. */
const IDENTITY_DATE_FIELDS = ['probationEndDate', 'leaveStartDate', 'leaveEndDate', ...CONTRACT_FIELDS];
/** 신원 저장 경로로 나가는 글자 칸 — 휴직 사유(pivit-work PW-2520). 날짜처럼 다듬지 않고 그대로 싣는다. */
const IDENTITY_TEXT_FIELDS = ['leaveOfAbsenceReason'];

/**
 * 기산일 (pivit-work PW-2418 · admin-spec §3.2.10 «PW-2418» ①④) — 값은 HR 정보에서 읽고(구성원 목록 응답에 없다),
 * 저장은 입사일과 같은 구성원 patch 에 싣는다. 둘을 함께 고쳐도 사유 창·«휴가에 미치는 영향»이 한 번만 뜨고
 * 두 값으로 함께 계산한다(같은 절 ⑤ «창 두 개를 잇달아 띄우지 않는다»).
 */
const SERVICE_START_FIELD = 'serviceStartDate';

/** 구성원 저장 patch 로 나가는 날짜 칸 — 비우면 `''` 이 아니라 `null` 이다. */
const DATE_PATCH_FIELDS = new Set(['hireDate', 'terminationDate']);

/**
 * 패널이 고치는 칸 전량 (PW-576) — 렌더와 patch 판정이 **같은 목록**을 본다.
 * 갈라지면 화면에는 칸이 있는데 저장이 안 되거나, 그 반대가 된다.
 *
 * 종전에는 여섯 칸(이름·직급·직책·입사일·재직상태·퇴사일)뿐이었고 나머지는 전부
 * 스프레드시트 뷰에만 있었다. 그 뷰가 폐기되면서(2026-09-02 정기미팅 §1) 이 목록이
 * 구성원 값을 고치는 **유일한 자리**가 됐다 — 기획서 §3.2 가 규정한 모양이다.
 * 목록은 폐기된 시트의 `EDITABLE_FIELDS` 를 그대로 물려받되, 다른 자리에 정본이 있는
 * 넷은 뺐다: `department`(소속 팝업) · `managerId`(미배정 탭·행 배정) ·
 * `employmentStatus`/`hireDate`/`terminationDate`(재직 상태 절이 이미 다룬다).
 */
const PANEL_PATCH_FIELDS = [
  'name', 'nickname', 'displayName', 'email', 'phone', 'employeeCode',
  'jobLevel', 'jobRank', 'jobPosition', 'jobCategory',
  'jobFamily', 'jobTitle', 'jobDuty', 'businessTitle', 'employmentType',
  'workCountry', 'workLocation', 'workBuilding', 'ftePercent',
  'orgRole',
  'hireDate', 'employmentStatus', 'terminationDate',
  // PW-1345 — 중간 이름·영문명·책상·사무실 전화·담당 HRBP
  'middleName', 'nameEn', 'workDesk', 'officePhone', 'hrbpId',
  // pivit-work PW-3618 — 내부 추천인(admin-spec §3.2.2)
  'referrerId',
  // pivit-work PW-3940 — 주 법인(admin-spec §3.2-F) · 빈 값은 «소속 조직 따라»
  'primaryLegalEntityId',
  // PW-2600 — 층 · 자리 유형 (admin-spec §3.2.5)
  'workFloor', 'seatType',
];

/** 자리 네 칸 — 책상 배치에 앉은 사람이면 배치도가 정해 패널에서 고치지 못한다(spec-company-assets §13-A-5). */
const SEAT_FIELD_KEYS = new Set(['workBuilding', 'workFloor', 'seatType', 'workDesk']);
/* 퇴직 처리가 끝난 밤에 프로필과 함께 따로 보관하는 칸 (pivit-work PW-4269 · admin-spec §3.2 «따로 보관한 기록») */
const ARCHIVED_PROFILE_KEYS = new Set([...SEAT_FIELD_KEYS, 'hrbpId', 'referrerId']);

/**
 * 권한 select 의 값 — **둘뿐이다** (PW-847). admin 승격은 서버가 초대로만 허용한다.
 *
 * 🔴 `'manager'` 를 되살리지 말 것. 「매니저」는 저장하는 등급이 아니라 «그 사람이 어떤
 * 조직의 장인가» 라는 관계라, 여기서 고를 것이 없다. 매니저로 만드는 길은 조직단위
 * 설정·팀 관리에서 그 사람을 조직장으로 지정하는 것 하나다.
 */
const PANEL_ROLE_OPTIONS = ['admin', 'member'];

/**
 * 발령 칸 — 고치면 「발령으로 남습니다」 묶음이 뜨는 칸 (PW-2034 · admin-spec §3.2-B).
 * 소속은 칩이 아니라 소속 팝업이 따로 들고 있어 여기에 없다. 빌딩·책상·사무실 전화·연봉은 발령이 아니다.
 * 순서는 묶음에 줄을 세우는 순서다.
 */
const APPOINTMENT_PANEL_FIELDS = [
  'jobFamily', 'jobTitle', 'jobDuty', 'jobPosition', 'jobLevel', 'jobRank',
  'employmentType', 'workCountry', 'workLocation', 'ftePercent', 'jobCategory', 'primaryLegalEntityId',
  // 직함은 뺐다 — 발령 칸이 아니라 고치면 바로 바뀐다(PW-3189 · admin-spec §3.1-G-3 «구성원 상세»).
];

/**
 * 패널의 칸 배치 (§3.2). `kind` 는 그리는 법이고, `catalog` 는 소비자가 넘긴 선택지
 * 이름이다. 카탈로그를 못 받으면 **자유 텍스트로 떨어진다** — 조회 실패가 값 입력을
 * 막지 않게 하려는 것이고, 폐기된 시트가 쓰던 규칙 그대로다.
 */
const PANEL_FIELD_GROUPS = [
  {
    id: 'basic', labelKey: 'basicInfo',
    fields: [
      { key: 'name', labelKey: 'name', kind: 'text' },
      // 중간 이름·영문명(여권 표기) — 이름 바로 아래 (PW-1345 · §3.2). 영문명은 영어 닉네임과 다른 값이다.
      { key: 'middleName', labelKey: 'middleName', kind: 'text' },
      { key: 'nameEn', labelKey: 'nameEn', kind: 'text' },
      { key: 'email', labelKey: 'email', kind: 'text', note: 'emailNote' },
      { key: 'nickname', labelKey: 'nickname', kind: 'text', maxLength: 50, placeholderKey: 'nicknamePlaceholder', note: 'nicknameNote' },
      { key: 'displayName', labelKey: 'displayName', kind: 'text' },
      { key: 'phone', labelKey: 'phone', kind: 'text' },
      { key: 'employeeCode', labelKey: 'employeeCode', kind: 'text' },
      { key: 'hireDate', labelKey: 'joined', kind: 'date' },
      // 기산일 — 입사일 바로 아래(pivit-work PW-2418 · 11-01 커트 결정 (가) · David ④). HR 기록 창에는 두지 않는다.
      { key: SERVICE_START_FIELD, labelKey: 'serviceStart', kind: 'date', via: 'identity' },
    ],
  },
  {
    id: 'classify', labelKey: 'classifySection',
    /* 🔴 입력 칸의 순서는 «두 덩어리»다 (PW-547 · 2026-08-30 정기미팅 §7 · David 확정).
       ① 직종 → 직군 → 직렬 → 직무 «일의 분류» 다음에
       ② 직책 → 직급 → 직위 → 직함 «사람의 위치·호칭».
       ① 을 먼저 두어야 직군을 고를 때 아래 두 칸의 선택지가 좁아지는 흐름이
       위에서 아래로 읽힌다. 종전에는 직급·직위·직책이 맨 위라, 고르는 순서와
       칸이 놓인 순서가 반대였다. */
    fields: [
      // 직종·직함은 회사가 켠 경우에만 칸이 선다(§3.1 ⚙ 정본표의 «선택 적용 필드»).
      { key: 'jobCategory', labelKey: 'jobCategory', kind: 'select', catalog: 'categoryOptions', optionalKey: 'job_category' },
      // 직군 > 직렬 > 직무 3단 — 위를 고르면 아래 선택지가 좁아진다(INV-3·INV-8).
      { key: 'jobFamily', labelKey: 'jobFamily', kind: 'select', catalog: 'jobFamilies' },
      { key: 'jobTitle', labelKey: 'jobLadder', kind: 'select', catalog: 'jobLadders', narrowBy: 'jobFamily' },
      { key: 'jobDuty', labelKey: 'jobDuty', kind: 'select', catalog: 'jobDuties', narrowBy: 'jobTitle' },
      { key: 'jobPosition', labelKey: 'position', kind: 'select', catalog: 'positionOptions' },
      { key: 'jobLevel', labelKey: 'level', kind: 'select', catalog: 'gradeOptions' },
      { key: 'jobRank', labelKey: 'jobRank', kind: 'select', catalog: 'rankOptions' },
      { key: 'businessTitle', labelKey: 'businessTitle', kind: 'select', catalog: 'businessTitleOptions', optionalKey: 'business_title' },
      { key: 'employmentType', labelKey: 'employmentType', kind: 'select', catalog: 'employmentTypeOptions' },
      /* 담당 HRBP — 구성원 중 한 명을 고른다 (PW-1345 · §3.2 고용 정보). 매니저·조직장과 다른 축이다.
         선택지는 소비자가 `{ value, label, disabled? }` 로 넘긴다 — 고를 수 없지만 지금 값인 사람
         (퇴사한 HRBP)은 `disabled` 로 실려 이름은 보이고 다시 고를 수는 없다. */
      { key: 'hrbpId', labelKey: 'hrbp', kind: 'person', catalog: 'hrbpOptions' },
      /* 내부 추천인 — 담당 HRBP 바로 아래 · 같은 구성원 고르기 (pivit-work PW-3618 · admin-spec §3.2.2 «내부 추천인»).
         후보는 소비자가 넘기는 재직 · 수습 · 휴직 구성원이고 자기 자신은 여기서 뺀다. 지금 값이 후보 밖(퇴사 · 지워진 계정)이면
         `{이름} · 퇴사` / «알 수 없는 구성원»으로 `disabled` 하나를 더 실어 값을 지우지 않는다(E26 · E28). */
      { key: 'referrerId', labelKey: 'referrer', kind: 'person', catalog: 'referrerOptions' },
    ],
  },
  {
    id: 'work', labelKey: 'workSection',
    fields: [
      { key: 'workCountry', labelKey: 'workCountry', kind: 'select', catalog: 'countryOptions' },
      // 도시는 조직 설정 › 필드 옵션 `work_location` 에서 고른다(§3.2.5). 카탈로그에 없는
      // 기존 값은 아래 select 가 선택지 맨 앞에 남겨 지워진 것처럼 보이지 않는다.
      { key: 'workLocation', labelKey: 'workLocation', kind: 'select', catalog: 'workLocationOptions' },
      { key: 'workBuilding', labelKey: 'workBuilding', kind: 'select', catalog: 'buildingOptions' },
      /* 층 · 자리 유형 (pivit-work PW-2600 · §3.2.5). 입력 순서는 빌딩 → 층 → 자리 유형 → 책상 — 자리 유형이 책상 칸을
         켜고 끄므로 먼저 고르게 한다(CSV 열 순서와 일부러 다르다). 소비자가 `seatFields` 를 넘길 때만 칸이 선다. */
      { key: 'workFloor', labelKey: 'workFloor', kind: 'text', maxLength: 20, placeholderKey: 'workFloorPlaceholder', needsSeat: true },
      { key: 'seatType', labelKey: 'seatType', kind: 'choice', catalog: 'seatTypeOptions', needsSeat: true },
      // 책상·사무실 전화 — 빌딩 다음 (PW-1345 · §3.2.5). 책상은 회사마다 표기가 달라 자유 입력이다.
      { key: 'workDesk', labelKey: 'workDesk', kind: 'text' },
      { key: 'officePhone', labelKey: 'officePhone', kind: 'text' },
      { key: 'ftePercent', labelKey: 'ftePercent', kind: 'number' },
    ],
  },
];

const toDateInput = (v) => (typeof v === 'string' ? v.slice(0, 10) : '');

/**
 * 구성원 저장 거절에서 «창 안에 보일 사유» 를 꺼낸다 (PW-727 · §3.5-A).
 *
 * 호출부는 저장이 안 됐으면 되던진다(PW-185 · PW-647). 그중 **서버가 저장을 거절한**
 * 경우에만 `panelError: { message, fields }` 를 실어 보낸다 — `fields` 는 이 패널의 칸
 * 키(`jobFamily`·`jobTitle`·`jobDuty` …)다. 사용자가 확인 창에서 [취소]를 고른 거절에는
 * 실리지 않으므로 아무것도 그리지 않는다(`null`).
 */
function panelErrorOf(e) {
  const pe = e && typeof e === 'object' ? e.panelError : null;
  if (!pe || typeof pe.message !== 'string' || !pe.message) return null;
  // 재지 못한 확정 직전 판정(발령 충돌 · 승인할 사람) — 문장 끝 «다시 시도»가 곧 버튼이고, 다시 재기 전까지 [발령]을 끈다
  // (pivit-work PW-3230 · screen-admin-employees-appointments.policy.md §6 «[L] v1.5 발령 충돌 판정» «확정 버튼 비활성 + … 다시 시도»).
  const retry = pe.retry && typeof pe.retry.lead === 'string' && typeof pe.retry.label === 'string'
    ? { lead: pe.retry.lead, label: pe.retry.label }
    : null;
  return {
    message: pe.message,
    fields: Array.isArray(pe.fields) ? pe.fields.filter((f) => typeof f === 'string') : [],
    retry,
  };
}

/**
 * 슬라이드오버 단건 편집 패널 — 목록 뷰의 «단건 상세 편집» (§3.2).
 *
 * 저장은 시트와 **같은 patch 계약**(`onSaveMembers([{ id, ...changed }])`)을 쓴다.
 * 소속도 시트와 **같은 배열 원자 치환**(`onChangeAffiliations`)을 탄다 — 두 뷰가 같은
 * 값을 다른 계약으로 쓰면 한쪽이 다른 쪽을 덮어쓴다.
 *
 * 이메일은 **읽기 전용**이다. 로그인 키라 확인 모달이 따라붙는데(§3.2-A), 그 경로의
 * 정본은 시트다. 여기에 두 번째 진입점을 만들면 확인 절차가 갈린다.
 */
/**
 * 개인정보 변경 이력 목록 — 어드민 「구성원 편집 패널 > 변경 이력」 탭 (PW-460 §2-D).
 *
 * 표가 아니라 카드형인 이유는 패널 폭이 좁아 `이전 → 이후` 두 값을 나란히 놓아야 하기
 * 때문이다. **읽기 전용이다** — 행을 눌러도 아무 일이 일어나지 않고 되돌리기·삭제가 없다.
 *
 * 값 자리의 세 상태를 회색으로 뭉개지 않는다. 「아무도 못 본다」(파기됨)와 「애초에 안
 * 적었다」(변경됨)는 원인이 달라서, 보는 사람이 다음에 할 수 있는 일도 다르다.
 */
/* «이전 → 이후» 한 줄 — 이전 값의 끝 낱말 · 화살표 · 이후 값의 첫 낱말을 한 묶음(.admin-emp-hist-joint, 꺾지 않음)으로 둔다.
   전화번호처럼 띄어쓰기 없는 값은 줄 전체가 한 묶음이라 칸이 그만큼 넓어지고, 긴 주소는 묶음 밖 띄어쓰기에서만 꺾인다.
   화살표가 줄 끝·줄 처음에 혼자 남지 않는다(PW-3001 — 1280 에서 «010-… / → 010-…»). 글자는 그대로다. */
function histEm(text) {
  let em = 0;
  for (const ch of text) {
    if (/[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af\uff00-\uffef]/.test(ch)) em += 1;
    else if (/[A-Z@mw%]/.test(ch)) em += 0.8;
    else em += 0.55;
  }
  return em;
}

function HistChange({ before, after }) {
  const b = String(before).trim();
  const bi = b.lastIndexOf(' ');
  const bHead = bi >= 0 ? b.slice(0, bi + 1) : '';
  const bLast = bi >= 0 ? b.slice(bi + 1) : b;
  const a = String(after).trim();
  const ai = a.indexOf(' ');
  const aFirst = ai >= 0 ? a.slice(0, ai) : a;
  const aTail = ai >= 0 ? a.slice(ai) : '';
  /* 묶음이 칸(.is-change max-width 18em)보다 넓으면(이메일·한글 주소처럼 띄어쓰기 없는 긴 값) 꺾지 않으면 옆 «사유» 글 위로
     겹친다 — 그때는 묶지 않아 칸 안에서 꺾이게 둔다(.admin-emp-hist-values 의 overflow-wrap). 글자 폭을 넉넉히 어림해
     17em 이하만 묶는다 — 한글·넓은 글자 1em·0.8em, 나머지 0.55em. 휴대폰 «010-0000-0000 → 010-0000-0000» ≈ 15.6em
     묶지 않을 때도 «→» 뒤는 꺾이지 않는 띄어쓰기라 «→»는 이후 값 첫 낱말과 같은 줄에 남는다 — 앞 띄어쓰기에서만 꺾여
     «→»가 첫 줄 끝에 혼자 남지 않는다(PW-3001 되돌림 11-19 · 1280 긴 주소·이메일). */
  const short = histEm(`${bLast} → ${aFirst}`) <= 17;
  return (
    <>
      {bHead && <span className="admin-emp-hist-before">{bHead}</span>}
      <span className={short ? 'admin-emp-hist-joint' : undefined}>
        <span className="admin-emp-hist-before">{bLast}</span>
        {' '}<span className="admin-emp-hist-arrow">→</span>{short ? ' ' : '\u00a0'}
        <span className="admin-emp-hist-after">{aFirst}</span>
      </span>
      {aTail && <span className="admin-emp-hist-after">{aTail}</span>}
    </>
  );
}

function PersonalHistoryList({
  state, labels, onRetry, field = 'all', onFieldChange, onLoadMore, moreLoading = false, moreFailed = false, asTable = false,
}) {
  const L = labels.panel;
  const fields = (state.page && state.page.fields) || [];
  const isFiltered = field !== 'all';

  /* 항목 거르기 — 고르면 서버에 다시 묻는다(§5-1). 받은 20건 안에서 거르면 21번째부터의
     같은 항목이 「없다」로 보인다. 옵션은 «이력이 실제로 있는» 항목만이다(§2-3). */
  const filter = fields.length > 0 && onFieldChange && (
    <label className="admin-emp-hist-filter" data-testid="employees-history-filter">
      <span className="admin-emp-hist-filter-label">{L.historyFieldLabel}</span>
      <Select className="admin-emp-input" value={field}
        onChange={(e) => onFieldChange(e.target.value)}
        aria-label={L.historyFieldLabel} data-testid="employees-history-field-select">
        <option value="all">{L.historyAllFields}</option>
        {fields.map((f) => <option key={f.key} value={f.key}>{f.label}</option>)}
      </Select>
    </label>
  );

  let body;
  if (state.status === 'loading' || state.status === 'idle') {
    body = <SkeletonList height={56} data-testid="employees-history-loading" />;
  } else if (state.status === 'error') {
    body = (
      <div className="admin-emp-hist-empty" data-testid="employees-history-error">
        <div>{L.historyLoadError}</div>
        <button type="button" className="admin-emp-btn is-secondary" style={{ marginTop: 10 }}
          onClick={onRetry} data-testid="employees-history-retry">{L.historyRetry}</button>
      </div>
    );
  } else if (((state.page && state.page.items) || []).length === 0) {
    const picked = fields.find((f) => f.key === field);
    body = isFiltered ? (
      /* 거른 결과 0건은 문구를 가른다 — 같으면 이력이 아예 없는 것으로 읽힌다. */
      <div className="admin-emp-hist-empty" data-testid="employees-history-empty-filtered">
        <div>{fill(L.historyEmptyFiltered, { field: picked ? picked.label : field })}</div>
        <button type="button" className="admin-emp-btn is-secondary" style={{ marginTop: 10 }}
          onClick={() => onFieldChange && onFieldChange('all')}
          data-testid="employees-history-clear-filter">{L.historyClearFilter}</button>
      </div>
    ) : (
      <div className="admin-emp-hist-empty" data-testid="employees-history-empty">
        <div>{L.historyEmpty}</div>
        {/* CTA 를 두지 않는다 — 이력은 만들러 가는 것이 아니다. */}
        <div className="admin-emp-hist-empty-hint">{L.historyEmptyHint}</div>
      </div>
    );
  } else {
    const { items, nextCursor } = state.page;
    /* 한 건을 이루는 조각 — 창은 상자 3줄, 상세 페이지는 표 한 줄(PW-2895 시안)이 같은 조각을 놓는다 */
    /* 휴가 영향 한 줄(pivit-work PW-2852 · 이력 정책서 §2-2) — 날짜·일수가 값이라 값을 가린 행(파기·따로 보관·파기 예정·안 남김)에는 그리지 않는다 */
    const leaveOf = (h) => (h.leaveLine && !['purged', 'separated', 'purge_pending', 'withheld'].includes(h.state)
      ? <div className="admin-emp-hist-leave" data-testid={`employees-history-leave-${h.id}`}>{h.leaveLine}</div>
      : null);
    const partsOf = (h) => {
      const cleared = h.changeKind === 'update' && !h.after && Boolean(h.before);
      const afterText = h.after
        || (h.changeKind === 'remove' ? L.historyDeletedValue : L.historyNone);
      const field = (
        <span className="admin-emp-hist-field">
          {h.itemLabel ? `${h.label} · ${h.itemLabel}` : h.label}
        </span>
      );
      const kindChips = (
        <>
          {h.changeKind === 'add' && <DpStatusBadge className="admin-emp-hist-chip">{L.historyAdded}</DpStatusBadge>}
          {h.changeKind === 'remove' && <DpStatusBadge className="admin-emp-hist-chip">{L.historyRemoved}</DpStatusBadge>}
          {cleared && h.state === 'normal' && (
            <DpStatusBadge className="admin-emp-hist-chip" data-testid={`employees-history-deleted-${h.id}`}>
              {L.historyDeleted}
            </DpStatusBadge>
          )}
        </>
      );
      const source = h.sourceLabel && (
        <DpStatusBadge className="admin-emp-hist-chip" data-testid={`employees-history-source-${h.id}`}>
          {h.sourceLabel}
        </DpStatusBadge>
      );
      const isChange = !['purged', 'separated', 'purge_pending', 'withheld'].includes(h.state);
      /* is-change — «이전 → 이후» 한 줄에만 붙는다. 표는 이 줄만 14px 로 키우고(PW-3001), 보관·파기 같은 값 자리 글은 그대로 둔다 */
      const values = (
        <div className={`admin-emp-hist-values${isChange ? ' is-change' : ''}`}>
          {h.state === 'purged' ? L.historyPurged
            : h.state === 'separated' ? <>{L.historySeparated} · {L.historyWithheld}</>
            : h.state === 'purge_pending' ? fill(L.historyPurgePending, { date: h.purgeDueOn || '' }).replace(/[\s:·—]+$/, '') /* 날짜가 없으면 꼬리 부호 없이 «파기 예정»(pivit-work PW-3476) */
            : h.state === 'withheld' ? L.historyWithheld
              : (
                <>
                  <HistChange before={h.before && h.before.trim() ? h.before : L.historyNone} after={afterText} />
                </>
              )}
        </div>
      );
      const who = (
        <div className={`admin-emp-hist-who${h.actor && h.actor.resigned ? ' is-resigned' : ''}`}
          data-testid={`employees-history-who-${h.id}`}>
          {h.actor && h.actor.name ? h.actor.name : ''}
          {h.actor && h.actor.resigned && <span className="admin-emp-hist-resigned">{L.historyResigned}</span>}
          {h.actor && h.actor.isSelf && <DpStatusBadge className="admin-emp-hist-chip is-self">{L.historyBySelf}</DpStatusBadge>}
        </div>
      );
      const reason = h.reason && <div className="admin-emp-hist-reason">{h.reason}</div>;
      /* 휴가 영향 한 줄(pivit-work PW-2852 · 이력 정책서 §2-2) — 사유 아래, 사유가 없으면 값 아래. 날짜·일수가 값이라 값을 가린 행에는 없다 */
      const leave = leaveOf(h);
      return { field, kindChips, source, values, who, reason, leave };
    };
    if (asTable) {
      body = (
        <>
          <RosterTable
            framed
            className="admin-emp-hist-table"
            testId="employees-history-list"
            columns={[
              { key: 'when', header: L.historyColWhen || '바뀐 때' },
              { key: 'field', header: L.historyColField || '항목' },
              { key: 'value', header: L.historyColValue || '바뀐 값' },
              /* 사유는 바뀐 값 아래 인용 줄이 아니라 옆 칸 — 넓은 표에서 값이 먼저 읽히게(PW-3001 · 커트 11-18 시안 ①).
                 없으면 칸을 비운다(«사유 없음»을 줄마다 되풀이하지 않는다 — 정책서 §2-2) */
              { key: 'reason', header: L.historyColReason || '사유' },
              { key: 'who', header: L.historyColWho || '바꾼 사람' },
              { key: 'source', header: L.historyColSource || '바꾼 곳' },
            ]}
            rows={items}
            rowKey={(h) => h.id}
            rowProps={(h) => ({ 'data-testid': `employees-history-row-${h.id}` })}
            renderCell={(h, col) => {
              const p = partsOf(h);
              if (col.key === 'when') return <span className="admin-emp-hist-when">{h.changedAt}</span>;
              if (col.key === 'field') return <span className="admin-emp-hist-head">{p.field}{p.kindChips}</span>;
              const hasReason = !!(h.reason && h.reason.trim());
              if (col.key === 'value') return hasReason ? p.values : <>{p.values}{p.leave}</>;
              if (col.key === 'reason') return hasReason ? <><span className="admin-emp-hist-reason-cell">{h.reason.trim()}</span>{p.leave}</> : null;
              if (col.key === 'who') return p.who;
              return <span className="admin-emp-hist-src">{p.source}</span>;
            }}
          />
          {nextCursor && onLoadMore && (
            <LoadMoreButton label={moreFailed ? (L.historyMoreRetry || '다시 시도') : L.historyMore}
                loadingLabel={L.historyMoreLoading || '불러오는 중…'} loading={moreLoading} onClick={onLoadMore}
                testId="employees-history-more" />
          )}
        </>
      );
    } else body = (
      <>
        <div className="admin-emp-hist-list" data-testid="employees-history-list">
          {items.map((h) => {
            /* 값을 지운 행(E3)은 이후 자리 「—」 옆에 «삭제됨»을, 다건 행을 지운 행(E18)은
               이후 자리에 «(삭제됨)»을 쓴다 — 빈 「—」만 두면 무엇을 지웠는지 사라진다. */
            const cleared = h.changeKind === 'update' && !h.after && Boolean(h.before);
            const afterText = h.after
              || (h.changeKind === 'remove' ? L.historyDeletedValue : L.historyNone);
            return (
              <div key={h.id} className="admin-emp-hist-row" data-testid={`employees-history-row-${h.id}`}>
                <div className="admin-emp-hist-when">{h.changedAt}</div>
                <div className="admin-emp-hist-main">
                  <div className="admin-emp-hist-head">
                    <span className="admin-emp-hist-field">
                      {h.itemLabel ? `${h.label} · ${h.itemLabel}` : h.label}
                    </span>
                    {h.changeKind === 'add' && <DpStatusBadge className="admin-emp-hist-chip">{L.historyAdded}</DpStatusBadge>}
                    {h.changeKind === 'remove' && <DpStatusBadge className="admin-emp-hist-chip">{L.historyRemoved}</DpStatusBadge>}
                    {cleared && h.state === 'normal' && (
                      <DpStatusBadge className="admin-emp-hist-chip" data-testid={`employees-history-deleted-${h.id}`}>
                        {L.historyDeleted}
                      </DpStatusBadge>
                    )}
                    {/* 어디서 바뀌었는지는 보조 정보라 작은 회색 pill 이다(§2-2). 라벨은 소비자가 준다. */}
                    {h.sourceLabel && (
                      <DpStatusBadge className="admin-emp-hist-chip" data-testid={`employees-history-source-${h.id}`}>
                        {h.sourceLabel}
                      </DpStatusBadge>
                    )}
                  </div>
                  <div className="admin-emp-hist-values">
                    {h.state === 'purged' ? L.historyPurged
                      /* 따로 보관 중 — 값은 보이지 않고 «바뀌었다»만 (변경 이력 정책 §4-1 · pivit-work PW-2576) */
                      : h.state === 'separated' ? <>{L.historySeparated} · {L.historyWithheld}</>
                      /* 시행 전 건의 파기 예정 — 값은 보이지 않고 파기할 날만 (퇴사 정책 v1.25 E45 · pivit-work PW-2083) */
                      : h.state === 'purge_pending' ? fill(L.historyPurgePending, { date: h.purgeDueOn || '' }).replace(/[\s:·—]+$/, '') /* 날짜가 없으면 꼬리 부호 없이 «파기 예정»(pivit-work PW-3476) */
                      : h.state === 'withheld' ? L.historyWithheld
                        : (
                          <>
                            {/* 이전 값에 취소선을 긋지 않는다 — 「지워진 값」으로 읽힌다. */}
                            <span className="admin-emp-hist-before">{h.before || L.historyNone}</span>
                            {' → '}
                            <span className="admin-emp-hist-after">{afterText}</span>
                          </>
                        )}
                  </div>
                  {/* 휴가 영향 한 줄(pivit-work PW-2852 · 이력 정책서 §2-2) — 사유 아래, 사유가 없으면 바뀐 값 바로 아래 */}
                  {!h.reason && leaveOf(h)}
                  <div className={`admin-emp-hist-who${h.actor && h.actor.resigned ? ' is-resigned' : ''}`}
                    data-testid={`employees-history-who-${h.id}`}>
                    {h.actor && h.actor.name ? h.actor.name : ''}
                    {/* 바꾼 사람이 퇴사·삭제돼도 이름은 남긴다 — 지우면 감사 추적이 끊긴다(E7). */}
                    {h.actor && h.actor.resigned && <span className="admin-emp-hist-resigned">{L.historyResigned}</span>}
                    {h.actor && h.actor.isSelf && <DpStatusBadge className="admin-emp-hist-chip is-self">{L.historyBySelf}</DpStatusBadge>}
                  </div>
                  {/* 사유가 없으면 줄 자체를 그리지 않는다 — 「사유 없음」을 매 행에 반복하지 않는다. */}
                  {h.reason && <div className="admin-emp-hist-reason">{h.reason}</div>}
                  {h.reason && leaveOf(h)}
                </div>
              </div>
            );
          })}
        </div>
        {/* 무한 스크롤을 쓰지 않는다 — 패널 본문이 이미 스크롤 칸이라 겹친다(§2-4). */}
        {nextCursor && onLoadMore && (
          <LoadMoreButton label={moreFailed ? (L.historyMoreRetry || '다시 시도') : L.historyMore}
              loadingLabel={L.historyMoreLoading || '불러오는 중…'} loading={moreLoading} onClick={onLoadMore}
              testId="employees-history-more" />
        )}
      </>
    );
  }

  /* 0건이면 건수를 달지 않는다 — 빈 안내가 이미 말한다(시안 빈 화면에도 건수가 없다) */
  const total = state.status === 'ready' && state.page && typeof state.page.total === 'number' && (state.page.total > 0 || isFiltered) ? state.page.total : null;
  return (
    <>
      {asTable && (filter || total != null) ? (
        /* 거르기는 작은 드롭다운 + 오른쪽 «N건»(PW-2895 시안 · 기획서 «8건») */
        <div className="admin-emp-hist-bar">
          {filter}
          {total != null && (
            <span className="admin-emp-hist-count" data-testid="employees-history-count">
              {fill(L.historyCount || '{count}건', { count: total })}
            </span>
          )}
        </div>
      ) : filter}
      {body}
    </>
  );
}

/**
 * 변경 사유 모달 — **저장하는 순간에 받는다**(§2-D-4).
 *
 * 🔴 언제 뜨는지를 이 화면이 스스로 판단하지 않는다. 어떤 항목이 이력 대상인지는 서버가
 * 정하고, 서버가 사유 없이 온 저장을 거부하면(422) 그때 이 모달이 뜬다. 화면이 목록을
 * 따로 들면 그 목록이 낡는 순간 **모달이 안 뜨고 저장만 실패**한다.
 *
 * 사유는 «저장 1회» 단위로 하나다 — 한 번에 세 항목을 고치면 세 기록이 같은 사유를
 * 공유한다. 항목마다 받으면 「수정」·「.」 같은 형식적 입력을 유발한다. 기본값을 채우지
 * 않는 것도 같은 이유다: **사유가 있는데 믿을 수 없는 것이 사유가 없는 것보다 나쁘다.**
 */
function ChangeReasonModal({ prompt, labels }) {
  const L = labels.changeReason;
  const [reason, setReason] = useState('');
  /* pivit-work PW-2460 — `optional`: 본인이 고친 기록이라 사유가 선택이지만 창은 띄울 때(휴가 영향을 먼저 보이려고 ·
     admin-spec §3.2.10 «PW-2418» E-d). `submitBlocked`: 창 안 덩어리가 아직 계산 중이라 저장을 잠근다(같은 블록 «불러오는 중»). */
  /* pivit-work PW-2924 — `pending`: 앱이 이 사유로 저장을 보내는 중(창을 닫지 않고 잠근다 · 저장이 된 채 «취소»로 읽히지 않게).
     `error`: 그 저장이 실패한 안내 — 창을 열어 둔 채 보여, 적은 사유를 그대로 두고 다시 올리게 한다.
     보내는 중 [취소]는 앱이 받지 않는다(onCancel) · Esc·닫기 X 는 ModalShell `busy` 가 막는다. */
  const pending = !!prompt.pending;
  const canSubmit = !pending && !prompt.submitBlocked && (prompt.optional || reason.trim().length > 0);
  const cancel = () => { if (!pending) prompt.onCancel(); };
  return (
    /* 공용 창 틀(ModalShell · PW-836) — body 직속 포털이라 앱 크롬(사이드바 z:100) 위에 뜨고
       조상의 `overflow: hidden` 에 잘리지 않는다. 편집 패널(z:101) 위에 서는 것도 막의
       겹침 순서(1000) 덕이다. */
    <ModalShell
      title={L.title}
      titleId="change-reason-title"
      closeLabel={L.close}
      onClose={cancel}
      busy={pending}
      zIndex={1000}
      className="adm-shell"
      bodyClassName="admin-emp-reason-body"
      testId="change-reason-modal"
      footer={
        <>
          <button type="button" className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={prompt.onCancel}
            data-testid="change-reason-cancel">{L.cancel}</button>
          <button type="button" className="tl-group-modal-btn tl-group-modal-btn-primary" disabled={!canSubmit}
            aria-busy={pending || undefined}
            onClick={() => canSubmit && prompt.onSubmit(reason.trim())}
            data-testid="change-reason-submit">{L.submit}</button>
        </>
      }
    >
      {/* 어떤 항목이 «무엇에서 무엇으로» 바뀌는지 보여 준다 — 개수만 알리면 무엇을 고쳤는지
          모른 채 사유를 쓰게 된다(정책서 §2-5). 서버가 준 목록을 그대로 세운다. 값을 못 받은
          경로(다건 기록 등)는 항목 이름만 칩으로 남긴다. */}
      {/* pivit-work PW-3434 — 칸 셋(바뀌는 값 · 앱이 넣는 덩어리 · 변경 사유)을 덩어리로 나눈다. 칸 이름은 디자이너 «그룹 추가» 창
          칸 이름(.tl-group-modal-label 18/28 굵게), 덩어리 사이는 .admin-emp-reason-body 가 띄운다. */}
      <div className="admin-emp-reason-block" data-testid="change-reason-block-changes">
        {prompt.memberName && (
          <div className="tl-group-modal-label admin-emp-reason-head" data-testid="change-reason-summary">
            {L.summaryCount ? (
              <>
                {prompt.memberName}{' '}
                <small className="admin-emp-reason-head-aside">
                  {fill(L.summaryCount, { count: (prompt.changes || prompt.fields || []).length })}
                </small>
              </>
            ) : fill(L.summary, { name: prompt.memberName, count: (prompt.changes || prompt.fields || []).length })}
          </div>
        )}
        {prompt.changes && prompt.changes.length > 0 ? (
          <div className="admin-emp-reason-changes is-plain" data-testid="change-reason-changes">
            {prompt.changes.map((c) => (
              /* `stacked`: 다건 기록 줄(«자격증 · 정보처리기사») — 이름표가 길어 96 칸에서 꺾이므로 이름표 윗줄 · 값 아랫줄(pivit-work PW-2924) */
              <div key={c.field} className={`admin-emp-reason-change${c.stacked ? ' is-stacked' : ''}`} data-testid={`change-reason-change-${c.field}`}>
                <span className="admin-emp-reason-change-label">{c.label}</span>
                <span className="admin-emp-reason-change-values">
                  {/* 가린 칸(계좌번호)도 비어 있던 쪽은 «—» — 처음 넣는 번호가 «**** → ****»로 «있던 번호를 바꾼다»처럼 읽혔다(pivit-work PW-2924) */}
                  {c.masked && !c.beforeEmpty ? L.masked : ((!c.masked && c.before) || labels.panel.historyNone)}
                  {' → '}
                  {c.masked && !c.afterEmpty ? L.masked : ((!c.masked && c.after) || labels.panel.historyNone)}
                </span>
              </div>
            ))}
          </div>
        ) : (
          <div className="admin-emp-reason-fields">
            {(prompt.fields || []).map((f) => (
              <DpStatusBadge key={f.key} className="admin-emp-hist-chip">{f.label}</DpStatusBadge>
            ))}
          </div>
        )}
      </div>
      {/* 변경 목록과 사유 칸 사이 — 앱이 넣는 덩어리(입사일 · 기산일 정정의 «휴가에 미치는 영향» · pivit-work PW-2460).
          창을 따로 겹쳐 띄우지 않는다(admin-spec §3.2.10 «PW-2418» ⑤ «구성원 창의 모양»). */}
      {prompt.extra || null}
      <div className="admin-emp-reason-block">
        {/* 남이 바꾼 기록이라 사유가 필수다 — 이 창은 서버가 사유를 요구할 때 뜬다. 본인 기록이면 선택(`optional`). */}
        <label className="tl-group-modal-label" htmlFor="change-reason-input">
          {L.label}{!prompt.optional && <span aria-hidden="true"> *</span>}
        </label>
        {/* 입력칸 — 디자이너 «그룹 추가» 창 입력칸 그대로(옅은 회색 40 · 테두리 없음 · 누르면 초록 테두리) */}
        <input
          id="change-reason-input"
          className="tl-group-modal-input"
          value={reason}
          autoFocus
          placeholder={L.placeholder}
          /* 같은 저장의 앞 요청이 이 사유로 이미 저장됐다 — 고치면 사유가 둘이 된다(pivit-work PW-2924) */
          readOnly={!!prompt.reasonLocked}
          onChange={(e) => setReason(e.target.value)}
          data-testid="change-reason-input"
        />
        {/* 저장 실패 안내 — 창 안 오류는 디자이너 마이크 선택 창의 오류 상자(`.mtg-mic-error` · MicSelectModal)와 같은 용도 (pivit-work PW-2924) */}
        {prompt.error && <p className="mtg-mic-error" role="alert" data-testid="change-reason-error">{prompt.error}</p>}
        <p className="admin-emp-reason-help">{prompt.optional && L.leadOptional ? L.leadOptional : L.lead}</p>
      </div>
    </ModalShell>
  );
}

/* ── 구성원 상세 페이지 (pivit-work PW-2797 · admin-spec §3.2-D · screen-admin-employees-detail.policy.md) ──
   종전 오른쪽 420px 창(`SidePanelShell`)을 어드민 셸 안의 페이지로 바꾼다. 같은 `EmployeesEditPanel` 이 `page` 를 받으면
   페이지로 그리고, 안 받으면 종전 창 그대로다(창을 쓰는 시험·미리보기).
   탭 6개 — 칸이 어느 탭에 서는지는 §3.2-D «탭별 칸» 표가 정한다. 칸 묶음(`PANEL_FIELD_GROUPS`)은 저장 판정이 함께 보므로
   그대로 두고, 페이지에서만 묶음을 탭에 맞게 다시 나눈다(`PAGE_FIELD_GROUPS`). */
const DETAIL_TABS = ['person', 'org', 'work', 'comp', 'records', 'history'];
/* 담당 HRBP 는 §3.2.2 «고용 정보» 표의 칸이라 «근무·고용» 탭 «고용 정보» 묶음에 둔다(§3.2-D «탭별 칸» 근무·고용 «고용 정보»). */
const PAGE_EMPLOY_KEYS = ['hireDate', SERVICE_START_FIELD, 'employeeCode', 'employmentType', 'hrbpId', 'referrerId'];
/* «인사 정보» 이름 칸 — §3.2-D 표 «이름 · 닉네임 · 성 · 중간 이름 · 영문명 · 영어 닉네임 · 이메일» 순서.
   성 · 영어 닉네임은 HR 정보 칸이라 HrProfileInline 이 닉네임 · 영문명 바로 뒤에 끼운다.
   표시 이름은 표에 없지만 이름 표기 칸(admin-spec «이름 표기 4필드»)이라 이름 칸 끝(이메일 앞)에 둔다.
   휴대폰(`phone`)은 §3.2.2 «개인 신원 정보» 칸이라 그 묶음(HrProfileInline)으로 간다. */
const PAGE_PERSON_KEYS = ['name', 'nickname', 'middleName', 'nameEn', 'displayName', 'email'];
const PAGE_FIELD_GROUPS = (() => {
  const byId = Object.fromEntries(PANEL_FIELD_GROUPS.map((g) => [g.id, g]));
  const all = PANEL_FIELD_GROUPS.flatMap((g) => g.fields);
  const strip = (g) => ({ ...g, fields: g.fields.filter((f) => !PAGE_EMPLOY_KEYS.includes(f.key)) });
  return [
    { ...byId.basic, tab: 'person', fields: PAGE_PERSON_KEYS.map((k) => all.find((f) => f.key === k)).filter(Boolean) },
    { ...strip(byId.classify), tab: 'org' },
    /* «근무·고용» 차례 — §3.2-D «탭별 칸» «입사일 / 근무지 · 근무 위치 · 사무실 전화번호 / 지급된 자산 / 재직 상태 … / 고용 정보».
       입사일은 표에서 혼자 한 자리라 묶음 제목 없이 맨 위에 선다. «고용 정보»는 재직 상태 뒤라 렌더에서 따로 부른다(PAGE_EMPLOY_GROUP). */
    { id: 'hire', tab: 'work', noLabel: true, fields: [all.find((f) => f.key === 'hireDate')].filter(Boolean) },
    { ...byId.work, tab: 'work' },
    /* «고용 정보» — 기산일 · 사번 · 고용형태 · 담당 HRBP(§3.2.2 «고용 정보») · 뒤에 HR 칸(최초 입사일 · 근무 일정 …)이 이어 붙는다 */
    { id: 'employ', labelKey: 'employSection', tab: 'work', fields: PAGE_EMPLOY_KEYS.filter((k) => k !== 'hireDate').map((k) => all.find((f) => f.key === k)).filter(Boolean) },
  ];
})();
const PAGE_EMPLOY_GROUP = PAGE_FIELD_GROUPS.find((g) => g.id === 'employ');

/** 읽기 상태의 칸 한 개 — 이름표 왼쪽 · 값 오른쪽 한 줄(PW-2895 · 디자이너 «구성원 프로필 창» 줄 모양). 빈 값은 옅은 «—».
    `full` 이면 2열 칸에서 한 줄을 다 쓴다(소속 · 연봉 · 목록처럼 값이 긴 칸). */
function DetailReadField({ label, value, testId, children, full = false }) {
  const empty = !children && (value == null || value === '');
  return (
    <div className={`admin-emp-field${full ? ' is-full' : ''}`} data-testid={testId}>
      <span className="admin-emp-field-label">{label}</span>
      <span className={`msc-pair-value${empty ? ' is-empty' : ''}`}>{children || (empty ? '' : value)}</span>
    </div>
  );
}

/** 상세 페이지 머리 — 왼쪽 사람(내 설정 히어로 `.msc-hero` 모양) · 오른쪽 이전/다음 · 위치 · [수정] · [목록으로](§3.2-D «머리»).
    생김새는 PW-2895 시안 — [목록으로]는 이름 위 «‹ 목록으로» 글자, 이전 · 위치 · 다음은 한 묶음, 버튼은 흰 보조 버튼 작게. */
function DetailPageHead({ member, labels, renderAvatar, deptText, dutyText, page, busy, onMove, canEdit }) {
  const L = labels.detail || {};
  return (
    <div className="admin-emp-detail-top">
      <Button className="admin-emp-detail-back" disabled={busy} onClick={() => onMove(page.onBack)} data-testid="employees-detail-back">
        <IconChevronLeft size={14} />
        {L.back || '목록으로'}
      </Button>
      <div className="admin-emp-detail-head" data-testid="employees-detail-head">
        <div className="msc-hero">
          {renderAvatar ? renderAvatar(member, 56) : <AvatarFallback row={member} size={56} />}
          <div className="admin-emp-detail-id">
            <div className="admin-emp-detail-name-row">
              <span className="msc-hero-name" data-testid="employees-detail-name">{member.displayName || member.name}</span>
              {/* 재직 상태가 가려진 사람에게 «재직»으로 보이면 틀린 말이 된다 — «근무·고용» 탭이 «열람 권한 없음»을 말한다 (pivit-work PW-4308) */}
              {!isStatusRestricted(member) && <StatusBadge status={member.employmentStatus} labels={labels} />}
              {member.retirementNotice && <RetirementBadge notice={member.retirementNotice} />}
              {member.isRehire && (
                <DpStatusBadge tone="neutral" className="admin-emp-role-pill" title={member.rehireNote || undefined} data-testid="employees-detail-rehire">
                  {labels.menu.rehireBadge}
                </DpStatusBadge>
              )}
            </div>
            <div className="msc-hero-sub" data-testid="employees-detail-sub">{[deptText, dutyText].filter(Boolean).join(' · ')}</div>
            {member.employmentPeriodsNote && (
              <div className="msc-hero-meta" data-testid="employees-panel-periods">{member.employmentPeriodsNote}</div>
            )}
          </div>
        </div>
        <div className="admin-emp-detail-nav">
          <div className="admin-emp-detail-pager">
            <Button variant="secondary" size="sm" disabled={busy || !page.canPrev} onClick={() => onMove(page.onPrev)} data-testid="employees-detail-prev">
              {L.prev || '이전'}
            </Button>
            <span className="admin-emp-detail-pos" data-testid="employees-detail-position">{page.pos} / {page.total}</span>
            <Button variant="secondary" size="sm" disabled={busy || !page.canNext} onClick={() => onMove(page.onNext)} data-testid="employees-detail-next">
              {L.next || '다음'}
            </Button>
          </div>
          {canEdit && !page.editing && page.tab !== 'history' && !page.loadFailed && (
            <Button variant="secondary" size="sm" onClick={page.onEdit} data-testid="employees-detail-edit">
              <PencilGlyph size={14} aria-hidden="true" />
              {L.edit || '수정'}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

/* 구성원 상세 «로그인 보안» 의 «2단계 인증» 줄 (pivit-work PW-2320 · admin-spec §3.2.12).
   `twoFactor` = { state:'ready', statusText, tone, enrolledAtText?, canReset, note? } | { state:'error', message } — 문구는 앱이 만든다.
   어드민이 남의 인증을 켜거나 등록하는 컨트롤은 없다. [초기화]만 있고(인증 앱·패스키가 있을 때), 사유가 비면 확인 버튼이 잠긴다.
   사람이 바뀌면 부르는 쪽이 `key` 로 새로 그린다(열린 확인 영역·사유가 다음 사람에게 남지 않게).
   `onReset(memberId, reason) => Promise` — 거절되면 던진 Error 의 message 를 창 안 사유 칸 아래에 보인다(사유는 남긴다). */
function MemberTwoFactorRow({ memberId, twoFactor, labels, onReset }) {
  const L = labels.panel.twoFactor || {};
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  if (twoFactor.state === 'error') {
    return (
      <span className="admin-emp-status-date-note is-error" role="alert" data-testid="employees-panel-two-factor-error">
        {twoFactor.message}
      </span>
    );
  }
  const close = () => { setOpen(false); setReason(''); setError(''); };
  const submit = async () => {
    if (busy || !reason.trim() || !onReset) return;
    setBusy(true);
    setError('');
    try {
      await onReset(memberId, reason.trim());
      setBusy(false);
      close();
    } catch (e) {
      setBusy(false);
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안에 글을 또 쓰지 않는다 — 창과 입력만 남긴다.
      if (!isNotifiedFailure(e)) setError(failureText(e, L.resetFailed || '초기화하지 못했습니다'));
    }
  };
  return (
    <>
      <div className="admin-emp-manager-readonly is-wrap" data-testid="employees-panel-two-factor">
        <span className="admin-emp-manager-name">{L.row || '2단계 인증'}</span>
        <DpStatusBadge tone={twoFactor.tone || 'neutral'} className="admin-emp-status" data-testid="employees-panel-two-factor-status">
          {twoFactor.statusText}
        </DpStatusBadge>
        {twoFactor.enrolledAtText ? (
          <span className="admin-emp-manager-note" data-testid="employees-panel-two-factor-enrolled-at">{twoFactor.enrolledAtText}</span>
        ) : null}
        {twoFactor.canReset && onReset && !open ? (
          <Button className="admin-emp-btn is-secondary is-sm admin-emp-two-factor-reset"
            onClick={() => setOpen(true)} data-testid="employees-panel-two-factor-reset">{L.reset || '초기화'}</Button>
        ) : null}
      </div>
      {open ? (
        <div className="admin-emp-two-factor-confirm" data-testid="employees-panel-two-factor-confirm"
          onKeyDown={(e) => { if (e.key === 'Escape' && !busy) { e.stopPropagation(); close(); } }}>
          <p className="admin-emp-manager-note">{twoFactor.resetHint || L.resetHint}</p>
          <label className="admin-emp-field">
            <span className="admin-emp-field-label">{L.reasonLabel || '초기화 사유'}<span aria-hidden="true"> *</span></span>
            <TextInput className="admin-emp-input" value={reason} autoFocus disabled={busy}
              placeholder={L.reasonPlaceholder}
              onChange={(e) => setReason(e.target.value)}
              data-testid="employees-panel-two-factor-reason" />
          </label>
          {error ? (
            <span className="admin-emp-status-date-note is-error" role="alert" data-testid="employees-panel-two-factor-reset-error">{error}</span>
          ) : null}
          <div className="admin-emp-two-factor-actions">
            <Button className="admin-emp-btn is-secondary is-sm" disabled={busy} onClick={close}
              data-testid="employees-panel-two-factor-cancel">{L.cancel || '취소'}</Button>
            <Button className="admin-emp-btn is-primary is-sm" disabled={busy || !reason.trim()} onClick={() => { submit(); }}
              data-testid="employees-panel-two-factor-confirm-btn">{busy ? (L.resetting || '초기화 중…') : (L.confirm || '초기화하기')}</Button>
          </div>
        </div>
      ) : null}
    </>
  );
}

/* 구성원 상세 «로그인 보안» 의 «비밀번호» 줄 (pivit-work PW-3567 · admin-spec §3.2.12 «비밀번호 재설정 메일» 행 · 상세 정책서 v1.6 §5~§7).
   어드민은 비밀번호를 정하거나 보지 않는다 — 그 사람의 업무 이메일로 재설정 메일만 보낸다. 사유는 받지 않는다.
   `passwordReset` = { state:'ready', confirmTitle, confirmHint, hint?, disabledReason? } | { state:'unjoined', message } — 문구는 앱이 만든다.
   퇴사가 실행된 사람은 부르는 쪽이 `passwordReset` 을 넘기지 않는다(줄이 없다). `disabledReason` 이 있으면(대신 로그인 세션) 버튼을 끄고 그 글을 툴팁으로.
   `onSend(memberId) => Promise` — 풀리면 상자를 닫는다(성공 · 발송 제한 토스트는 앱 몫). 던지면 상자를 두고 그 message 를 상자 안에 보인다.
   줄 모양은 위 «2단계 인증» 줄 · 확인 상자는 [초기화] 확인 영역 그대로(새 시각 언어 0건). 사람이 바뀌면 부르는 쪽이 `key` 로 새로 그린다. */
function MemberPasswordResetRow({ memberId, passwordReset, labels, onSend }) {
  const L = labels.panel.passwordReset || {};
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => { setOpen(false); setError(''); };
  const submit = async () => {
    if (busy || !onSend) return;
    setBusy(true);
    setError('');
    try {
      await onSend(memberId);
      setBusy(false);
      close();
    } catch (e) {
      setBusy(false);
      if (!isNotifiedFailure(e)) setError(failureText(e, L.failed || '메일을 보내지 못했어요. 다시 시도해 주세요.'));
    }
  };
  const rowName = <span className="admin-emp-manager-name">{L.row || '비밀번호'}</span>;
  if (passwordReset.state === 'unjoined') {
    return (
      <div className="admin-emp-manager-readonly is-wrap" data-testid="employees-panel-password-reset">
        {rowName}
        <span className="admin-emp-manager-note" data-testid="employees-panel-password-reset-unjoined">{passwordReset.message}</span>
      </div>
    );
  }
  const sendBtn = (
    <Button className="admin-emp-btn is-secondary is-sm admin-emp-two-factor-reset"
      disabled={!!passwordReset.disabledReason || !onSend}
      aria-disabled={passwordReset.disabledReason ? 'true' : undefined}
      onClick={() => setOpen(true)} data-testid="employees-panel-password-reset-open">{L.send || '재설정 메일 보내기'}</Button>
  );
  return (
    <>
      <div className="admin-emp-manager-readonly is-wrap" data-testid="employees-panel-password-reset">
        {rowName}
        {passwordReset.hint ? <span className="admin-emp-manager-note">{passwordReset.hint}</span> : null}
        {!open ? (
          passwordReset.disabledReason ? (
            <Tooltip content={passwordReset.disabledReason}>
              <span className="admin-emp-two-factor-reset" tabIndex={0} data-testid="employees-panel-password-reset-blocked">{sendBtn}</span>
            </Tooltip>
          ) : sendBtn
        ) : null}
      </div>
      {open ? (
        <div className="admin-emp-two-factor-confirm" data-testid="employees-panel-password-reset-confirm"
          onKeyDown={(e) => { if (e.key === 'Escape' && !busy) { e.stopPropagation(); close(); } }}>
          <p className="admin-emp-field-label" data-testid="employees-panel-password-reset-confirm-title">{passwordReset.confirmTitle}</p>
          <p className="admin-emp-manager-note">{passwordReset.confirmHint}</p>
          {error ? (
            <span className="admin-emp-status-date-note is-error" role="alert" data-testid="employees-panel-password-reset-error">{error}</span>
          ) : null}
          <div className="admin-emp-two-factor-actions">
            <Button className="admin-emp-btn is-secondary is-sm" disabled={busy} onClick={close}
              data-testid="employees-panel-password-reset-cancel">{L.cancel || '취소'}</Button>
            <Button className="admin-emp-btn is-primary is-sm" disabled={busy} autoFocus onClick={() => { submit(); }}
              data-testid="employees-panel-password-reset-send">{busy ? (L.sending || '보내는 중…') : (L.confirm || '보내기')}</Button>
          </div>
        </div>
      ) : null}
    </>
  );
}

function EmployeesEditPanel({
  /* 상세 페이지로 그릴 때(pivit-work PW-2797) — `{ tab, onTab(tab), editing, onEdit(), onCancel(), onSaved({ draft }), pos, total,
     canPrev, canNext, onPrev(), onNext(), onBack(), canViewComp, confirmLeave() => Promise<boolean>, onDirtyChange(bool), loadFailed, onRetry }`.
     미주입이면 종전 오른쪽 창이다. */
  page,
  /* 상세 페이지 «매니저» 줄의 사진 — 매니저의 명단 행(호스트 사진 · PW-2895). 없으면 이름 글자 동그라미 */
  managerRow,
  onRehireMember,
  /* 구성원 2단계 인증 초기화 (pivit-work PW-2320) — `(memberId, reason) => Promise`. 없으면 [초기화]를 그리지 않는다. */
  onTwoFactorReset,
  /* 구성원 비밀번호 재설정 메일 (pivit-work PW-3567) — `(memberId) => Promise`. 없으면 «비밀번호» 줄의 버튼이 꺼진다. */
  onPasswordResetMail,
  member, orgUnits, labels, renderAvatar, canEdit,
  /* 소속 팝업에서 고를 수 없는 조직(회사 맨 위 · pivit-work PW-3161) — 목록 · 미배정 팝업과 같은 `(member) => string[]` */
  affiliationLockedIds,
  gradeOptions, positionOptions, onClose, onSave, onChangeAffiliations,
  onLoadHrProfile, onSaveIdentity,
  today,
  /* 휴가 메뉴(애드온)가 켜진 회사인가 — 휴직 사유가 필수가 된다(pivit-work PW-2520 · §3.2.1 «필수 여부»). */
  leaveAddon,
  onLoadPersonalHistory,
  /* 좌석 막힘 줄(pivit-work PW-3536 · admin-spec §3.7-C) — `(member, draftStatus) => node | null`. 휴직인 사람을 재직 · 수습으로 골라
     빈 자리를 넘으면 부르는 쪽이 빨간 줄을 돌려준다. [저장] 바로 위에 서고 [저장] · [수정] · [발령]이 꺼진다. 미주입이면 없다. */
  seatBlockFor,
  /* 저장 전 칸 검사(pivit-work PW-3701 · admin-spec §3.2.2 employeeNumber ③) — `(member, draft) => { [칸 키]: 문구 } | null`.
     돌려준 칸 아래에 빨간 줄이 서고 [저장] · [수정] · [발령]이 꺼진다(서버가 짚은 사유와 같은 자리). 미주입이면 없다. */
  fieldIssueFor,
  // 저장 방식 안내(PW-1350) — 캔버스 prop 주석 참조.
  instantSaveNotice, manualSaveNotice,
  /* PW-576 — 폐기된 스프레드시트 뷰가 받던 카탈로그가 그대로 내려온다.
     못 받으면 그 칸이 자유 텍스트가 될 뿐 값은 보존된다. */
  rankOptions, categoryOptions, businessTitleOptions, employmentTypeOptions,
  countryOptions, buildingOptions, workLocationOptions, jobAxis, optionalFields,
  /* 담당 HRBP 후보 `[{ value, label, disabled? }]` (PW-1345). 못 받으면 «미지정»만 남는다. */
  hrbpOptions,
  /* 내부 추천인 후보 `[{ value, label, disabled? }]` (pivit-work PW-3618) — 담당 HRBP 와 같은 모양. `disabled` 는 퇴사자이고
     후보에 서지 않는다(지금 값일 때만 그 이름으로 남는다). `referrerOptionsFailed` 면 칸을 잠그고 [다시 시도](E27). */
  /* 법인(pivit-work PW-3940) — `AdminEmployeesCanvas` 의 `legalEntities` 그대로 */
  legalEntities,
  referrerOptions, referrerOptionsFailed = false, onRetryReferrerOptions,
  canViewSalary, onLoadSalaryHistory, onAddSalaryHistory,
  /* 회사 «기본 통화» — 보상 이력 창 통화 칸의 시작값 (W69). 미주입이면 KRW. */
  defaultCurrency,
  hrRecordHandlers,
  nationalIdEnabled,
  /* [조직 설정 →] — 직군·직렬·직무에 고를 값이 없을 때 그 자리로 보낸다(§3.5-A A1·A2·A5).
     미주입이면 사유 글만 남고 버튼은 없다. */
  onOpenFieldOptions,
  /* 비활성 처리된 선택지 값 — 칸 키 → 값 목록 (§3.5 · A3). 미주입이면 `(비활성)` 을 붙이지 않는다. */
  inactiveFieldValues,
  /* 저장 값 → 화면 글자 (`axisValueLabel`). 미주입이면 저장 값 그대로다. */
  valueLabels,
  /* 이 사람이 조직장인 조직 id 목록과 그 조직을 조직단위 설정에서 여는 길(admin-spec §3.6-B-2).
     목록이 비면 「조직장: …」 줄을 그리지 않고, 길이 없으면 링크만 뺀다. */
  leaderUnitIds, onGoOrgUnit,
  /* 소속 팝업의 [조직장으로] · [조직장 해제] 확인 (pivit-work PW-3529) — `(memberId, unitId, next, leaders) => Promise<leaders | null>`.
     확인하면 그 조직을 얹은 새 `{ assign, release }`, [취소]면 null. 없으면 버튼이 안 뜬다. */
  onAskOrgLeader,
  /* 조직단위 설정을 열 수 없는 어드민이면 그 버튼을 비활성 + 이 글 툴팁 (PW-2494). */
  goOrgUnitsBlockedTip,
  /* 스쿼드 — 패널에서는 읽기 전용이다. 배정은 목록 스쿼드 칸 팝업, 비중·캐파는 조직도 스쿼드 뷰가
     정본이라(admin-spec §3.1 · TC-ADM-084) [조직도 스쿼드 뷰 →] 로 보낸다. `squadOptions` 가 비면
     (스쿼드를 안 쓰는 회사) 칸을 그리지 않고, `onGoSquadView` 가 없으면 버튼만 뺀다. */
  squadOptions, squadLabels, onGoSquadView,
  /* 대표(CEO) 지정·해제 — `(mode: 'assign'|'release') => void`. 목록 행 ⋯ 메뉴와 **같은** 확인 창을 연다
     (admin-spec §3.6-A-2 ⓑ). 미주입이면(어드민 아님·퇴사자) «조직 위치» 칸을 그리지 않는다. */
  onOpenCeo,
  /* «조직 위치» 제목 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430). */
  positionHelp,
  /* «정보 · 변경 이력» 탭 줄 끝(«변경 이력» 바로 뒤) «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  historyHelp,
  /* 따로 보관한 기록 (PW-1429 · 퇴사 처리 정책서 v1.19 §3-C) — 퇴사가 확정된 사람의 법정 보존분.
     `onLoadArchivedRecords(memberId) => Promise<{ pendingTerminationDate, segments }>` ·
     `onDownloadArchivedRecords(memberId, retireDate, reason) => Promise<void>`(실패면 reject).
     미주입이면(어드민 아님) 칸도 «따로 보관 중» 표기도 없다. */
  onLoadArchivedRecords, onDownloadArchivedRecords,
  /* 퇴사 사유 칸 (pivit-work PW-1693 · 퇴사 처리 정책 v1.26 §5-I) — 퇴사자에게만. `{ stateOf(memberId), typeOnly,
     onReveal(memberId), onSave(memberId, { type, note }), formatAt }`. 미주입이면(p003 어드민 아님) 칸이 없다(E53). */
  offboardingReason,
  /* 남은 일정 칸 (pivit-work PW-4119 · 퇴사 처리 정책 v1.71 §5-M) — 퇴사자에게만, «퇴사 사유» 칸 아래. `{ stateOf(memberId),
     onRetry(memberId), onOpen(memberId, eventId), onDelete(memberId, eventId) }`. 미주입이면(어드민 아님) 칸이 없다. */
  leftEvents,
  /* 「발령으로 남습니다」 묶음 (PW-2034). `appointmentTypeOptions` `[{ value, label }]` 를 넘기면 묶음이 켜지고
     소속도 팝업 [적용]이 아니라 [저장]에 함께 나간다. `inferAppointmentType(changes)` 는 바뀐 칸
     `[{ field, before, after }]` 로 미리 고를 유형을 돌려준다(못 가르면 null). 저장은
     `onSave(patches, appointment)` · `onChangeAffiliations(id, payload, appointment)` 로 나가고
     `appointment` 는 `{ effectiveDate, appointmentType?, reason?, scheduled, changes }` 다. 미주입이면 종전 그대로다. */
  appointmentTypeOptions, inferAppointmentType,
  /* 발령 충돌 확인 (pivit-work PW-2349 · org-snapshot-spec §6-7 · 발령 이력 정책 v1.5 §2) — [발령]을 누르면 소속·다른 칸을
     보내기 «전에» 한 번 부른다: `onBeforeAppoint(memberId, { affiliation, appointment })`. 같은 칸의 다른 예정 건이나 예약 개편이
     지우는 조직으로 옮기는 발령이면 호출부가 충돌 창(종전 «덮어쓸까요?» 자리)을 띄우고, 고른 대로 이어서 보낸다.
     되던지면(창에서 [취소] 등) 아무것도 보내지 않고 창을 열어 둔다. 미주입이면 종전 그대로다. */
  onBeforeAppoint,
  /* 발령 확정 절차 (pivit-work PW-2349 · org-snapshot-spec §6-2~§6-5) — 넘기면 발령 칸이 바뀐 창의 [저장]이
     [임시저장] · [수정] · [발령] 셋이 된다. 모두 선택이고, 빠진 것은 그 버튼만 없다.
     - `onRequestCorrection(memberId, { lines, changes, affiliation, submit })` — [수정]을 누르면 부른다. 호출부가 확인 창
       (바뀐 칸 · 사유 필수)을 띄우고 [수정]에서 `submit(reason)` 을 부른다. `submit` 은 소속·칸을 «수정»으로 보내고
       성공하면 이 창을 닫는다. 실패하면 되던진다 — 호출부가 확인 창 아래 사유를 보이고 창을 열어 둔다.
     - `onSaveDraft(memberId, { changes, affiliation, effectiveDate, appointmentType, reason, patch })` — [임시저장].
       성공하면 창을 닫는다. 실패하면 되던진다(창 안에 사유).
     - `onPreview(memberId, { date, changes, affiliation })` — 묶음 사유 칸 아래 [조직도 미리 보기].
     - `draftNoticeFor(memberId)` — 창 머리 아래 그릴 «임시저장한 발령안이 있어요» 줄(ReactNode · 없으면 null).
     - `draftLoadFor(memberId)` — 불러온 발령안 `{ token, values, affiliation, effectiveDate, appointmentType, reason, stale }`.
       `token` 이 바뀔 때 한 번 칸에 채운다. `stale` 은 `{ [field]: 지금 값 글자 }` — 그 칸 줄 아래 안내를 단다. */
  appointmentFlow,
  /* 층 · 자리 유형 칸과 자리 미리 보기 줄 (pivit-work PW-2600 · admin-spec §3.2.5). `{ typeOptions: [{ value, label }],
     refusesDesk(type) => boolean, lineOf({ workBuilding, workFloor, workDesk, seatType }) => string|null }`.
     자리 유형이 `refusesDesk` 이면 책상 칸이 잠기고 값이 빈다. 미주입이면 두 칸과 미리 보기 줄이 없다(종전 그대로). */
  seatFields,
  /* 책상 배치 자리 · «지급된 자산» (pivit-work PW-2600 · admin-spec §3.2.5 · §3.2.13). 미주입이면 둘 다 없다.
     - `onLoad(memberId) => Promise<{ seat: { deskId, layoutId, deskName, seatLine } | null, assets: [{ id, assetNo, kindName, name, issuedOn }] }>`
       — 앉아 있으면(`seat`) 자리 네 칸 대신 읽기 전용 상자를 그린다. 실패하면 칸은 그대로 두고 묶음 자리에 실패 + [다시 시도].
     - `onOpenAsset(assetId)` 줄을 누름 · `onOpenSeat(seat)` [배치도에서 보기]
     - `onIssue(member, done)` [자산 지급] — 창은 소비자가 띄우고, 지급하면 `done()` 을 불러 목록을 다시 받는다.
       패널 [저장]과 따로 바로 저장된다. 미주입이거나 퇴사자면 버튼이 없다. */
  memberAssets,
  /* 상세 페이지 «HR 기록» 탭 맨 위 «성과» 묶음 (pivit-work PW-2818 · admin-spec §3.2-D «PW-2818») —
     `{ onLoad(memberId) => Promise<{ evalHistory, promotionCount, individualOkr }>, onOpenDashboard() }`. 미주입이면 묶음이 없다. */
  memberPerformance,
  /* 상세 페이지 «근무·고용» 탭 끝 «근태·휴가» 묶음 (pivit-work PW-2817 · admin-spec §3.2.10 «PW-2817») — 휴가 애드온이 켜진 회사만 넘긴다.
     `{ onLoad(memberId) => Promise<{ used, remaining, available, requests }>, onOpenOverview() }` — 글자(«N일 N시간» · 상태 이름)는 호스트가 만든다.
     미주입이면 묶음이 없다. */
  memberLeave,
  /* 같은 묶음의 근태 두 줄 (pivit-work PW-3747 · admin-spec §3.2.10 «PW-3747» · TC-ADM-835) — 출퇴근 상품이 켜진 회사만 넘긴다.
     `{ onLoad(memberId) => Promise<{ locked, total?, overtime? } | null>, onOpenRecords?(memberId) }` — null 이면 줄이 없다(그 사람에게 근태가 닫힘).
     글자(«N시간 N분»)는 호스트가 만든다. `onOpenRecords` 가 없으면 [근태 기록 ›]이 없다. */
  memberAttendance,
}) {
  const [draft, setDraft] = useState(member);
  const appointmentWired = Array.isArray(appointmentTypeOptions);
  /* 팝업에서 고른 소속 — [저장] 전까지 보류한다. 묶음이 꺼져 있으면 쓰지 않는다(팝업이 바로 저장). */
  const [pendingAffil, setPendingAffil] = useState(null);
  /* 묶음 입력 — 창을 닫을 때까지 남는다(정책서 §구성원 창). 칸을 되돌려 묶음이 사라져도 지우지 않는다. */
  /* 발령의 «오늘» — 그 사람 주 법인 시각의 날짜(pivit-work PW-3940 · admin-spec §3.2-F «적용일»). 법인이 하나면 종전 값 */
  const apptToday = member?.appointmentToday || today;
  const [apptDate, setApptDate] = useState(apptToday || '');
  const [apptType, setApptType] = useState('');
  const [apptReason, setApptReason] = useState('');
  /* 불러온 발령안의 토큰과 «임시저장한 뒤 바뀐» 칸 (PW-2349 · §6-4) */
  const [loadedToken, setLoadedToken] = useState(null);
  const correcting = useRef(false);
  const [staleNotes, setStaleNotes] = useState({});
  const [syncedId, setSyncedId] = useState(member?.id);
  /* 마지막으로 칸 값을 맞춘 저장값 — 상세 페이지 읽기 중 같은 사람의 저장값이 바뀌었나 보려고 (pivit-work PW-3153) */
  const [syncedMember, setSyncedMember] = useState(member);
  const [pickerOpen, setPickerOpen] = useState(false);
  /* 소속 팝업이 열린 동안 고른 조직장 — [적용]하면 `pendingAffil.leaders` 로 옮기고 [취소]면 버린다 */
  const [pickLeaders, setPickLeaders] = useState(null);
  const [saving, setSaving] = useState(false);
  /**
   * 신원 저장 경로가 들고 있는 날짜(수습 종료일·휴직 시작/종료일)는 구성원 목록 응답에
   * 실려 오지 않는다 — HR 전용 값이라 별도 조회 경로에만 있다. 패널이 열릴 때 한 번
   * 불러와 «지금 값» 을 보여준다. 안 불러오면 이미 채워 둔 날짜가 빈칸으로 보이고,
   * 저장을 누르는 순간 멀쩡한 값을 지우게 된다.
   */
  /* 상세 페이지를 읽기로 다시 붙일 때([취소] 뒤)는 1분 안에 불러온 HR 값으로 먼저 그리고 뒤에서 다시 불러온다 —
     다시 불러오는 몇 초 동안 본문이 통째로 비어, [수정] 중 지운 줄이 빠진 채 보였다(pivit-work PW-2924) */
  /* 들어올 때 · 이전/다음은 «불러오는 중»부터 — [취소]·저장이 넘겨준 것만 먼저 그린다(아래 settleLoadOnEnter · 정책서 §4).
     useState 초기화라 붙을 때 한 번만 돈다(두 번 돌아도 같은 결과) */
  useState(() => { if (page && onLoadHrProfile) settleLoadOnEnter(onLoadHrProfile, member?.id); return null; });
  const cachedHr = page && !page.editing && onLoadHrProfile ? peekHrProfile(onLoadHrProfile, member?.id) : null;
  const cachedIdentity = cachedHr ? identityFromProfile(cachedHr) : null;
  const [identity, setIdentity] = useState(cachedIdentity);
  const [identityDraft, setIdentityDraft] = useState(cachedIdentity);
  /* 저장된 휴직 세 칸이 지금 이어지는 휴직(휴직 중 · 휴직 예정 발령 · 퇴사 직전이 휴직)의 것인가 — 서버가 HR 정보에 싣는다(pivit-work PW-3236).
     거짓이면 «휴직»을 고를 때 세 칸을 빈 칸으로 연다(admin-spec §3.2.1 «PW-3236» ①④). 모르면(옛 서버 · 아직 못 받음) 거짓 */
  const [leaveLive, setLeaveLive] = useState(() => Boolean(cachedHr?.leaveValuesLive));
  /* 휴직 세 칸을 빈 칸으로 비워 둔 사람의 id(없으면 null) — HR 정보가 고른 뒤에 와도 빈 칸을 지키고, 되돌릴 때 저장된 값을 되살린다.
     사람 id 로 들고 있어 다른 사람으로 갈아끼워도 따로 지울 필요가 없다 */
  const leaveBlankRef = useRef(null);
  /**
   * 🔴 `loading` 으로 «바꾸는» 것은 효과 밖에서 한다 — 효과 본문에서 setState 를 부르면
   * 렌더가 연쇄한다. 패널이 열리는 순간과 다른 사람으로 갈아끼우는 순간이 곧 조회
   * 시점이므로, 그 두 자리에서 `loading` 을 세우고 효과는 조회만 한다.
   * 조회 경로가 없으면(어드민 아님) 처음부터 `idle` 이라 영영 「불러오는 중」이 되지 않는다.
   */
  const cachedIdentityRef = useRef(cachedIdentity);
  const [identityState, setIdentityState] = useState(
    cachedIdentity ? 'refreshing' : onLoadHrProfile ? 'loading' : 'idle',
  );
  /* «먼저 그린 값으로 다시 불러오는 중»은 칸을 다루는 데 «준비됨»과 같다 */
  const identityReady = identityState === 'ready' || identityState === 'refreshing';
  const [dateError, setDateError] = useState('');
  /* 계약을 연장했는데 따라가지 않은 퇴사일이 새 종료일까지 오지 않을 때 [퇴사일 그대로 두기]를 고른 조합 `종료일|퇴사일`
     (pivit-work PW-3194 · admin-spec §3.2.2 «연장»). 둘 중 하나라도 바뀌면 다시 고른다 */
  const [contractKeep, setContractKeep] = useState('');
  /**
   * 서버가 구성원 저장을 거절한 사유(PW-727) — `{ message, fields }` 또는 `null`.
   * 알림은 몇 초 뒤 사라지므로, 창을 열어 둔 채 **문제 칸 아래**(칸을 모르면 저장 줄
   * 바로 위)에 남긴다. 기획서 §3.5-A 「해당 필드 하단 인라인 에러 · 패널을 닫지 않는다」.
   */
  const [saveError, setSaveError] = useState(null);
  /**
   * 직군·직렬·직무 연동 안내(§3.5-A · PW-748) — `applyJobAxisChange` 의 notice.
   * 위 칸을 바꿔 아래 칸이 비워졌거나 위 칸이 자동으로 채워졌을 때 한 번 띄운다.
   * 안내 없이 비우면 «고른 값이 왜 사라졌지» 가 되고, 안 비우면 저장에서야 거절된다.
   */
  const [axisNotice, setAxisNotice] = useState(null);
  /**
   * 사유를 띄운 뒤 그 자리로 스크롤한다(PW-727). [저장하기]는 패널 맨 아래에 있고 문제
   * 칸(직군 등)은 대개 한참 위라, 스크롤이 맨 위에 머물러 있으면 사유가 창 안에 있어도
   * **화면 밖**이다 — 알림이 사라지면 결국 아무것도 안 보인다(로컬 브라우저로 확인).
   */
  const panelRef = useRef(null);
  useEffect(() => {
    if (!(saveError || dateError) || !panelRef.current) return;
    const target = panelRef.current.querySelector(
      '[data-testid^="employees-panel-error-"], [data-testid="employees-panel-save-error"], [data-testid^="employees-panel-date-"][data-testid$="-error"], [data-testid="hr-last-working-date-error"]',
    );
    target?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
  }, [saveError, dateError]);
  const clearLastDayError = useCallback(() => setSaveError((prev) => (prev && prev.fields.includes('lastWorkingDate') ? null : prev)), []);
  /**
   * 패널 안의 탭 — `info`(편집) / `history`(조회). 편집 흐름과 조회 흐름을 섞지 않는다.
   * 이 패널은 이미 섹션이 열 개가 넘어서, 이력을 또 하나의 섹션으로 붙이면 편집 흐름
   * 한가운데를 읽기 전용 표가 끊는다.
   */
  /* 상세 페이지를 [취소]·저장 뒤 다시 붙일 때는 넘겨받은 값으로 먼저 그리고(`refreshing`) 뒤에서 다시 불러온다 —
     묶음마다 «불러오는 중…»·회색 막대가 몇 초씩 보였다(pivit-work PW-2924 11-21 dev 확인 밖 2 · 위 sectionHandoffs) */
  const sectionFirst = (loader) => {
    const cached = page && !page.editing && loader ? peekHandoff(loader, member?.id) : null;
    return { status: cached ? 'refreshing' : loader ? 'loading' : 'idle', view: cached };
  };
  /* 묶음 부품은 «먼저 그린 값으로 다시 불러오는 중»을 «준비됨»으로 그린다 */
  const shownSection = (st) => (st.status === 'refreshing' ? { status: 'ready', view: st.view } : st);
  /* 따로 보관한 기록 — 불러오기 상태는 효과 밖(사람이 바뀌는 자리·[다시 시도])에서만 'loading' 으로 세운다 */
  const [archive, setArchive] = useState(() => sectionFirst(onLoadArchivedRecords));
  /* 책상 배치 자리 · 지급된 자산 (PW-2600) — `archive` 와 같이 사람이 바뀌는 자리·[다시 시도]·지급 뒤에만 'loading' 으로 세운다 */
  const assetsLoader = memberAssets?.onLoad;
  const [assetsState, setAssetsState] = useState(() => sectionFirst(assetsLoader));
  /* «성과» 묶음 (PW-2818) — 자산과 같이 사람이 바뀌는 자리 · [다시 시도]에서만 'loading' 으로 세운다 */
  const perfLoader = memberPerformance?.onLoad;
  const [perfState, setPerfState] = useState(() => sectionFirst(perfLoader));
  /* «근태·휴가» 묶음 (PW-2817) — 성과 묶음과 같은 불러오기 · [다시 시도]는 이 묶음만 */
  const leaveLoader = memberLeave?.onLoad;
  const [leaveState, setLeaveState] = useState(() => sectionFirst(leaveLoader));
  /* 같은 묶음의 근태 두 줄 (pivit-work PW-3747) — 휴가와 따로 불러오고 따로 실패한다(admin-spec §3.2.10 «PW-3747» «늦거나 실패할 때») */
  const attLoader = memberAttendance?.onLoad;
  const [attState, setAttState] = useState(() => sectionFirst(attLoader));
  /* 저장 쪽 — 아래 markWritten · endPageSave · finishSave 가 쓴다(pivit-work PW-2924) */
  const wroteRef = useRef(false);
  const pageSaveRef = useRef(null);
  const aliveRef = useRef(true);
  useEffect(() => {
    aliveRef.current = true;
    return () => { aliveRef.current = false; };
  }, []);
  const [panelTab, setPanelTab] = useState('info');
  const [historyState, setHistoryState] = useState({ status: 'idle', page: null });
  /* 고른 항목(`all` = 전체)과 「더 보기」 진행 중 여부 (정책서 §2-3·§2-4) */
  const [historyField, setHistoryField] = useState('all');
  const [historyMoreLoading, setHistoryMoreLoading] = useState(false);
  /* 「더 보기」가 실패했나 — 같은 버튼이 «다시 시도» 글로 남는다(LoadMoreButton 규칙 · PW-2932). 알림은 호스트가 띄운다 */
  const [historyMoreFailed, setHistoryMoreFailed] = useState(false);

  // 다른 사람을 열면 draft 를 그 사람으로 갈아끼운다. 같은 사람이면 편집 중인 값을
  // 유지한다 — members 가 재조회될 때마다 입력이 되돌아가면 타이핑을 못 한다.
  if (member && syncedId !== member.id) {
    // 이전/다음 — 그 사람의 HR 칸은 «불러오는 중»부터(넘겨받은 것 없음)
    if (page && onLoadHrProfile) settleLoadOnEnter(onLoadHrProfile, member.id);
    setSyncedId(member.id);
    setSyncedMember(member);
    setDraft(member);
    setPickerOpen(false);
    setPendingAffil(null);
    setApptDate(apptToday || '');
    setApptType('');
    setApptReason('');
    setIdentity(null);
    setIdentityDraft(null);
    setLeaveLive(false);
    setIdentityState(onLoadHrProfile ? 'loading' : 'idle');
    setDateError('');
    setSaveError(null);
    setAxisNotice(null);
    /* 다음 사람을 열었을 때 이력 탭이 먼저 뜨면 「내가 뭘 누른 거지」가 된다. */
    setPanelTab('info');
    setHistoryState({ status: 'idle', page: null });
    setHistoryField('all');
    setHistoryMoreLoading(false);
    setHistoryMoreFailed(false);
    setArchive({ status: onLoadArchivedRecords ? 'loading' : 'idle', view: null });
    setAssetsState({ status: assetsLoader ? 'loading' : 'idle', view: null });
    setPerfState({ status: perfLoader ? 'loading' : 'idle', view: null });
    setLeaveState({ status: leaveLoader ? 'loading' : 'idle', view: null });
    setAttState({ status: attLoader ? 'loading' : 'idle', view: null });
  } else if (member && member !== syncedMember) {
    /* 같은 사람의 저장값이 바뀌면(목록을 다시 받음) 사람이 안 건드린 칸만 새 저장값으로 다시 잡는다(pivit-work PW-3153).
       상세 페이지는 [수정]을 눌러도 창을 다시 그리지 않아, 안 잡으면 직급이 옛 값 «선임»으로 열리고 새 저장값 «팀장»을
       고르면 «바뀐 것 없음»이 되어 «발령으로 남습니다» 묶음과 [수정]·[발령] 대신 [저장하기]만 남았다. [수정]을 누른 뒤
       목록이 늦게 와도 같다 — 그때 안 잡으면 «팀장 → 선임» 묶음이 저절로 뜬다. 고친 칸은 그대로 둔다(입력이 되돌아가면
       안 된다). 이미 불러온 발령안 값은 «고친 칸»으로 본다. */
    const loadedNow = appointmentFlow?.draftLoadFor?.(member.id);
    const loadedVals = loadedNow && loadedNow.token === loadedToken ? (loadedNow.values || {}) : {};
    const before = { ...syncedMember, ...loadedVals };
    setSyncedMember(member);
    /* 칸마다 가른다 — 저장 칸 목록 밖에서 창이 넣은 값(연봉 이력 창이 맞춘 «연봉» 요약 등)도 고친 칸으로 지킨다 */
    const same = (a, b) => a === b || (typeof a !== 'object' && typeof b !== 'object' && String(a ?? '') === String(b ?? ''));
    setDraft((d) => {
      const next = { ...member };
      for (const f of new Set([...Object.keys(d), ...Object.keys(member)])) {
        next[f] = same(d[f], before[f]) ? (f in loadedVals ? loadedVals[f] : member[f]) : d[f];
      }
      return next;
    });
  }

  const memberId = member?.id;
  useEffect(() => {
    if ((assetsState.status !== 'loading' && assetsState.status !== 'refreshing') || !memberId || !assetsLoader) return undefined;
    let alive = true;
    Promise.resolve(assetsLoader(memberId))
      .then((view) => { if (alive) setAssetsState({ status: 'ready', view: view || null }); })
      // 빈 목록으로 보이면 «지급된 것이 없다»로 읽힌다 — 실패는 실패로 보인다(자리 칸은 입력 그대로 둔다)
      .catch(() => { if (alive) setAssetsState({ status: 'error', view: null }); });
    return () => { alive = false; };
  }, [assetsState.status, memberId, assetsLoader]);
  const reloadAssets = useCallback(() => setAssetsState((s) => ({ status: 'loading', view: s.view })), []);
  useEffect(() => {
    if ((perfState.status !== 'loading' && perfState.status !== 'refreshing') || !memberId || !perfLoader) return undefined;
    let alive = true;
    Promise.resolve(perfLoader(memberId))
      .then((view) => { if (alive) setPerfState({ status: 'ready', view: view || null }); })
      // 빈 목록으로 보이면 «확정된 평가가 없다»로 읽힌다 — 실패는 실패로 보인다(§3.2-D «PW-2818» ⑩)
      .catch(() => { if (alive) setPerfState({ status: 'error', view: null }); });
    return () => { alive = false; };
  }, [perfState.status, memberId, perfLoader]);
  const reloadPerf = useCallback(() => setPerfState({ status: 'loading', view: null }), []);
  useEffect(() => {
    if ((leaveState.status !== 'loading' && leaveState.status !== 'refreshing') || !memberId || !leaveLoader) return undefined;
    let alive = true;
    Promise.resolve(leaveLoader(memberId))
      .then((view) => { if (alive) setLeaveState({ status: 'ready', view: view || null }); })
      // 실패를 «0일»로 보이면 «연차가 없다»로 읽힌다 — 세 칸 «—» + 안내(§3.2.10 «PW-2817» «늦거나 실패할 때»)
      .catch(() => { if (alive) setLeaveState({ status: 'error', view: null }); });
    return () => { alive = false; };
  }, [leaveState.status, memberId, leaveLoader]);
  const reloadLeave = useCallback(() => setLeaveState({ status: 'loading', view: null }), []);
  useEffect(() => {
    if ((attState.status !== 'loading' && attState.status !== 'refreshing') || !memberId || !attLoader) return undefined;
    let alive = true;
    Promise.resolve(attLoader(memberId))
      .then((view) => { if (alive) setAttState({ status: 'ready', view: view || null }); })
      // 실패를 «0시간»으로 보이면 «일하지 않았다»로 읽힌다 — 두 줄 «—» + 안내(§3.2.10 «PW-3747» «늦거나 실패할 때»)
      .catch(() => { if (alive) setAttState({ status: 'error', view: null }); });
    return () => { alive = false; };
  }, [attState.status, memberId, attLoader]);
  const reloadAtt = useCallback(() => setAttState({ status: 'loading', view: null }), []);
  /* 책상 배치에 앉은 사람 — 자리 네 칸은 배치도가 정한다(§13-A-5). 못 불러왔으면 입력 그대로다(서버가 막는다). */
  const seatedAt = assetsState.view?.seat || null;
  useEffect(() => {
    if ((archive.status !== 'loading' && archive.status !== 'refreshing') || !memberId || !onLoadArchivedRecords) return undefined;
    let alive = true;
    Promise.resolve(onLoadArchivedRecords(memberId))
      .then((view) => { if (alive) setArchive({ status: 'ready', view }); })
      // 빈 칸으로 보이면 «보관한 것이 없다»로 읽힌다 — 실패는 실패로 보인다
      .catch(() => { if (alive) setArchive({ status: 'error', view: null }); });
    return () => { alive = false; };
  }, [archive.status, memberId, onLoadArchivedRecords]);
  const baseArchivedLabels = { ...ARCHIVED_RECORDS_DEFAULT_LABELS, ...(labels.panel?.archived || {}) };
  /* 3년이 지나 파기한 구간이면 옮긴 칸 자리 글도 바뀐다 (pivit-work PW-2576 · 퇴사 정책 §1-B ⑥) */
  const archivedPurged = (archive.view?.segments ?? []).some(
    (seg) => seg.purged && seg.terminationDate === member?.terminationDate,
  );
  const archivedLabels = archivedPurged
    ? { ...baseArchivedLabels, note: baseArchivedLabels.purgedNote }
    : baseArchivedLabels;
  /* 지금 구간의 기록이 옮겨졌나 — 그러면 옮긴 칸 자리에 «따로 보관 중»을 둔다. 재입사해 재직 중이면
     지금 구간 값은 새로 넣은 값이라 그대로 보인다(정책서 E35). */
  const archivedNow =
    (archive.status === 'ready' || archive.status === 'refreshing') &&
    member?.employmentStatus === 'terminated' &&
    (archive.view?.segments ?? []).some((seg) => seg.terminationDate === member?.terminationDate);
  /* 값 대신 한 줄을 두는 기본 정보 칸 — 휴대폰은 보관하는 동안 값이 보이고 파기한 뒤에만 (pivit-work PW-4139) */
  const isArchivedField = (key) =>
    archivedNow && (key === 'employmentType' || ARCHIVED_PROFILE_KEYS.has(key) || (key === 'phone' && archivedPurged));
  /* 접근 권한 역할에서 끈 섹션의 칸 — 앱이 서버가 준 이름(`restrictedFields`)을 줄에 싣는다. 값 대신 «열람 권한 없음» 한 줄이고 고칠 수 없다
     (pivit-work PW-4308 · 코어 §4-0). 기산일은 명단 칸이 아니라 이름이 따로 오지 않는다 — 같은 «고용 정보» 섹션의 입사일을 따른다. */
  const employmentClosed = Boolean(member?.restrictedFields?.includes('hireDate'));
  const isRestrictedField = (key) =>
    key === SERVICE_START_FIELD ? employmentClosed : Boolean(member?.restrictedFields?.includes(key));
  const restrictedText = labels.records?.hrRestricted || '열람 권한 없음';
  const restrictedNote = (key) => <RestrictedNote text={restrictedText} besideLabel={reading} testId={`employees-detail-restricted-${key}`} />;
  /* HR 기록 칸의 «따로 보관 중» 줄도 같은 글을 쓴다 — 파기한 뒤에는 파기 문구 (pivit-work PW-4139) */
  const hrLabels = archivedNow ? { ...labels.records, hrArchivedNote: archivedLabels.note } : labels.records;
  /* 자기소개 — 본인이 내 프로필에서만 쓰는 값이라 고칠 칸이 없다(상세 «인사 정보» 탭 · admin-spec §3.2-D) */
  const [bioText, setBioText] = useState(() => cachedHr?.identity?.bio ?? '');
  const onGoneRef = useRef(null);
  const pageOnGone = page?.onGone || null;
  useEffect(() => {
    onGoneRef.current = pageOnGone;
  }, [pageOnGone]);
  const pageEditing = Boolean(page?.editing);
  const pageEditingRef = useRef(pageEditing);
  useEffect(() => {
    pageEditingRef.current = pageEditing;
  }, [pageEditing]);
  useEffect(() => {
    if ((identityState !== 'loading' && identityState !== 'refreshing') || !memberId || !onLoadHrProfile) {
      return undefined;
    }
    let alive = true;
    const refreshing = identityState === 'refreshing';
    Promise.resolve(onLoadHrProfile(memberId))
      .then((profile) => {
        keepHrProfile(onLoadHrProfile, memberId, profile);
        if (!alive) return;
        const loaded = identityFromProfile(profile);
        const live = Boolean(profile?.leaveValuesLive);
        setIdentity(loaded);
        setLeaveLive(live);
        // HR 정보가 오기 전에 «휴직»을 골라 빈 칸으로 둔 채면 — 이어지는 휴직이 아닐 때만 빈 칸을 지킨다(PW-3236)
        if (live && leaveBlankRef.current === memberId) leaveBlankRef.current = null;
        const keepBlank = leaveBlankRef.current === memberId;
        // 먼저 그린 값에서 그 사이 손댄 칸만 남기고, 안 건드린 칸은 새로 불러온 값으로 — 옛 값이 «바꾼 값»으로 저장돼
        // 그 사이 다른 곳(일괄 휴직 · CSV · 내 설정)이 바꾼 값을 덮지 않게(적대적 리뷰 Major)
        setIdentityDraft((d) => {
          const next = refreshing ? mergeRefreshedDraft(d, cachedIdentityRef.current, loaded) : loaded;
          return keepBlank ? { ...next, ...BLANK_LEAVE } : next;
        });
        setBioText(profile?.identity?.bio ?? '');
        setIdentityState('ready');
      })
      .catch((err) => {
        if (!alive) return;
        /* 그 사이 등록 취소된 사람(호출부가 `notFound` 를 단다) — 상세 페이지면 다음 사람으로 넘긴다(PW-2797 E2).
           먼저 그린 값이 있어도([취소] 뒤 다시 불러오기) 같다 — 없어진 사람의 옛 값을 남기지 않는다(pivit-work PW-2924 리뷰) */
        if (err?.notFound && onGoneRef.current) { onGoneRef.current(); return; }
        /* 먼저 그린 값이 있어도 실패는 알린다 — 정책서 §6 «불러오기 실패 | 문구 + [다시 시도] · [수정]은 숨는다».
           옛 값을 최신처럼 두고 [수정]을 열면 그 값에서 고치게 된다(pivit-work PW-2924 리뷰).
           전역 오류 화면으로 튕기지 않는다 — 편집 중이던 다른 칸까지 날아간다.
           이미 [수정]을 눌러 칸을 고치는 중이면 그린 칸을 둔다 — 바꾼 값을 버리는 것은 [취소]와 [저장하지 않고 이동]뿐이다
           (admin-spec §3.2-D «저장 안 한 변경» · pivit-work PW-4628). */
        setIdentityState(refreshing && pageEditingRef.current ? 'ready' : 'error');
      });
    return () => { alive = false; };
  }, [identityState, memberId, onLoadHrProfile]);

  /* 이력은 탭에 «처음 들어갈 때» 한 번만 부른다 — 패널을 여는 대부분의 이유가 편집이라
     열자마자 부르면 안 볼 목록을 매번 조회하게 된다. 실패해도 편집 탭은 그대로 돈다.
     `loading` 으로 «바꾸는» 것은 버튼을 누른 자리에서 하고, 효과는 조회만 한다 —
     효과 본문에서 setState 를 부르면 렌더가 연쇄한다. */
  useEffect(() => {
    if (historyState.status !== 'loading' || !memberId || !onLoadPersonalHistory) {
      return undefined;
    }
    let alive = true;
    const query = historyField === 'all' ? {} : { field: historyField };
    Promise.resolve(onLoadPersonalHistory(memberId, query))
      .then((page) => { if (alive) setHistoryState({ status: 'ready', page }); })
      .catch(() => { if (alive) setHistoryState({ status: 'error', page: null }); });
    return () => { alive = false; };
  }, [historyState.status, historyField, memberId, onLoadPersonalHistory]);

  /* 「더 보기」 — 받은 커서로 다음 20건을 붙인다. 실패하면 붙인 목록과 커서를 그대로 둔다
     (§7 — 알림은 소비자가 띄운다). 그 사이 항목을 바꾸거나 다른 사람을 열면 답을 버린다. */
  const historyReqRef = useRef(0);
  const loadMoreHistory = () => {
    const page = historyState.page;
    if (!page || !page.nextCursor || historyMoreLoading || !onLoadPersonalHistory) return;
    const req = ++historyReqRef.current;
    setHistoryMoreLoading(true);
    setHistoryMoreFailed(false);
    const query = { cursor: page.nextCursor, ...(historyField === 'all' ? {} : { field: historyField }) };
    Promise.resolve(onLoadPersonalHistory(memberId, query))
      .then((next) => {
        if (req !== historyReqRef.current) return;
        setHistoryState((prev) => (prev.page ? {
          status: 'ready',
          page: { ...prev.page, items: [...prev.page.items, ...(next.items || [])], nextCursor: next.nextCursor ?? null },
        } : prev));
      })
      .catch(() => { if (req === historyReqRef.current) setHistoryMoreFailed(true); })
      .finally(() => { if (req === historyReqRef.current) setHistoryMoreLoading(false); });
  };
  const changeHistoryField = (next) => {
    historyReqRef.current += 1;
    setHistoryMoreLoading(false);
    setHistoryMoreFailed(false);
    setHistoryField(next);
    setHistoryState((prev) => ({ status: 'loading', page: prev.page ? { ...prev.page, items: [] } : null }));
  };

  const orgTree = useMemo(() => buildOrgTree(orgUnits), [orgUnits]);

  /* 기록 창 셋 — 폐기된 시트에서 옮겨 온 그대로다(PW-576). 여는 자리만 바뀌었다. */
  const [hrOpen, setHrOpen] = useState(false);
  const [salaryOpen, setSalaryOpen] = useState(false);

  /* 상세 페이지(PW-2797) — 훅은 아래 `return null` 보다 위에 둔다. 바꾼 값이 있는지는 렌더 끝에 `pageDirtyRef` 로 채우고
     그 뒤 효과가 바뀐 때만 부모에게 알린다(왼쪽 메뉴 이동이 먼저 묻게 · §3.2-D «저장 안 한 변경»). */
  const inlineFlushes = useRef({});
  const [inlineDirtyParts, setInlineDirtyParts] = useState({});
  const registerInline = useCallback((part) => (fn) => {
    if (fn) inlineFlushes.current[part] = fn;
    else delete inlineFlushes.current[part];
  }, []);
  const inlineDirtyOf = useCallback((part) => (v) => setInlineDirtyParts((p) => (Boolean(p[part]) === Boolean(v) ? p : { ...p, [part]: Boolean(v) })), []);
  /* 탭 안 HR 칸에 고쳐야 저장할 수 있는 값이 있나 — 1일 소정근로시간 범위 밖이면 [저장] · [수정]을 잠근다(pivit-work PW-3190) */
  const [inlineInvalidParts, setInlineInvalidParts] = useState({});
  /* 입사일 · 퇴사일만 바꿔 저장된 마지막 출근일과 어긋난 칸 — 마지막 출근일을 아는 탭 안 HR 칸이 알려 준다(pivit-work PW-4517) */
  const [lastDayClash, setLastDayClash] = useState(null);
  const inlineInvalidOf = useCallback((part) => (v) => setInlineInvalidParts((p) => (Boolean(p[part]) === Boolean(v) ? p : { ...p, [part]: Boolean(v) })), []);
  /* 보상 이력 창에서 수정 중 더하고 고치고 지운 줄 — 페이지 [저장] 때 보낸다(§3.2-D «보상 탭» · 정책서 §5) */
  const [salaryPending, setSalaryPending] = useState(null);
  const [reportedDirty, setReportedDirty] = useState(false);
  const onPageDirtyChange = page?.onDirtyChange;
  useEffect(() => {
    if (!onPageDirtyChange) return undefined;
    onPageDirtyChange(reportedDirty);
    return () => { if (reportedDirty) onPageDirtyChange(false); };
  }, [reportedDirty, onPageDirtyChange]);
  if (!member) return null;
  const set = (k, v) => {
    setDraft((d) => ({ ...d, [k]: v }));
    // 문제 칸을 고치기 시작하면 그 칸의 사유는 거둔다 — 고친 뒤에도 빨간 글이 남아 있으면
    // 「아직 틀렸다」로 읽힌다. 칸을 모르는 사유는 다시 저장할 때까지 둔다.
    setSaveError((prev) => (prev && prev.fields.includes(k) ? null : prev));
  };
  /* 재직 상태 라디오 (admin-spec §3.2.1 «PW-3236») — 끝난 휴직의 값이 새 휴직에 따라 들어가지 않게, 저장된 값이 이어지는 휴직의 것이
     아니면 «휴직»을 고를 때 세 칸을 빈 칸으로 열고, 다른 상태로 되돌리면 저장된 값으로 돌린다(지난 휴직의 값은 지우지 않는다).
     이어지는 휴직이면(이미 휴직 · 휴직 예정 발령 · 퇴사 직전이 휴직) 저장된 값 그대로 — 종전 동작 */
  const leaveOpensBlank = member.employmentStatus !== 'on_leave' && !leaveLive;
  const pickStatus = (key) => {
    const from = draft.employmentStatus;
    set('employmentStatus', key);
    if (key === from || !leaveOpensBlank) return;
    if (key === 'on_leave') {
      leaveBlankRef.current = member.id;
      setIdentityDraft((d) => (d ? { ...d, ...BLANK_LEAVE } : d));
    } else if (leaveBlankRef.current === member.id) {
      leaveBlankRef.current = null;
      setIdentityDraft((d) => (d && identity ? { ...d, ...pickLeave(identity) } : d));
    }
  };
  /* 계약 칸 (pivit-work PW-3194 · admin-spec §3.2.2 «PW-3190 · PW-3194») — 퇴사일을 이끄는 두 동작.
     퇴사일을 건드리지 않는 사람: 퇴사 예약 중 · 퇴사자(저장값 · 고른 값) · 퇴사일 칸이 잠긴 사람(본인 · 마지막 어드민). */
  const todayYmd = ymdOf(today) || localTodayYmd();
  const contractResignLocked = () =>
    Boolean(member.adminGuard?.terminationDate) || Boolean(member.offboardingScheduled)
    || member.employmentStatus === 'terminated' || draft.employmentStatus === 'terminated';
  const savedTermination = member.terminationDate ?? '';
  /* 계약 종료일을 넣거나 바꾸는 순간 퇴사일을 채워 보인다(«퇴사일을 이끈다»). 따라가는 퇴사일은 비었거나 바꾸기 전 종료일의 다음 날인 것뿐 —
     그 밖의 퇴사일은 사람이 따로 정한 날이라 두고, 저장된 종료일로 되돌리거나 다음 날이 오늘이거나 지났으면 저장된 퇴사일로 둔다(E-1 · «채우지 않는 때» ①) */
  const setContractEnd = (v) => {
    const prevEnd = identityDraft?.contractEndDate ?? '';
    setIdentityDraft((d) => ({ ...(d || {}), contractEndDate: v }));
    setSaveError((prev) => (prev && prev.fields.includes('contractEndDate') ? null : prev));
    if (contractResignLocked()) return;
    const term = ymdOf(draft.terminationDate);
    if (term && term !== dayAfterYmd(prevEnd)) return;
    const follow = dayAfterYmd(v);
    const backToSaved = (v || '') === (identity?.contractEndDate ?? '') || (v && follow <= todayYmd);
    set('terminationDate', backToSaved ? savedTermination : follow);
  };
  /* 고용형태 (§3.2.2 «고용형태가 바뀔 때») — 계약직 · 인턴이 되면 지난 계약의 값이 따라오지 않게 두 칸을 빈 칸으로 열고
     (원래 계약직 · 인턴이면 저장값으로 되돌린다), 계약직 · 인턴에서 나가면 «계약 종료일 다음 날»이던 퇴사일을 비워 보인다.
     계약 칸 저장값은 지우지 않는다. 계약직 ↔ 인턴은 아무것도 하지 않는다 */
  const pickEmploymentType = (v) => {
    const was = isContractEmploymentType(draft.employmentType);
    const now = isContractEmploymentType(v);
    set('employmentType', v);
    if (was === now || !identity) return;
    const savedWasContract = isContractEmploymentType(member.employmentType);
    const savedContract = Object.fromEntries(CONTRACT_FIELDS.map((f) => [f, identity[f] ?? '']));
    const locked = contractResignLocked();
    const term = ymdOf(draft.terminationDate);
    if (now) {
      setIdentityDraft((d) => ({ ...(d || {}), ...(savedWasContract ? savedContract : { contractStartDate: '', contractEndDate: '' }) }));
      if (savedWasContract && !locked && !term) set('terminationDate', savedTermination);
    } else {
      const followed = Boolean(term) && term === dayAfterYmd(identityDraft?.contractEndDate);
      setIdentityDraft((d) => ({ ...(d || {}), ...savedContract }));
      if (!locked && followed) set('terminationDate', savedWasContract ? '' : savedTermination);
    }
  };

  /* 칸이 읽는 선택지 — 이름 하나로 찾게 모아 둔다. `PANEL_FIELD_GROUPS` 의
     `catalog` 가 이 키를 가리킨다. */
  const axis = jobAxis || { families: [], ladders: [], duties: [], laddersByFamily: {}, dutiesByLadder: {} };
  const catalogs = {
    gradeOptions, positionOptions, rankOptions, categoryOptions,
    businessTitleOptions, employmentTypeOptions, countryOptions, buildingOptions,
    workLocationOptions: workLocationOptions || [],
    hrbpOptions: hrbpOptions || [],
    referrerOptions: referrerOptions || [],
    seatTypeOptions: seatFields?.typeOptions || [],
    jobFamilies: axis.families,
    jobLadders: axis.ladders,
    jobDuties: axis.duties,
  };
  const narrowMaps = {
    jobTitle: [axis.ladders, axis.laddersByFamily],
    jobDuty: [axis.duties, axis.dutiesByLadder],
  };
  /** 회사가 끈 선택 적용 항목은 칸 자체를 그리지 않는다 — 켤 수 없는 칸을 보여주지 않는다. */
  /* 상세 페이지 (pivit-work PW-2797) — 지금 탭에 서는 칸만 · 읽기면 값만 */
  const reading = Boolean(page) && !page.editing;
  const inTab = (t) => !page || page.tab === t;
  /* «인사 정보» 이름 칸을 HR 정보와 한 묶음으로 — 성 · 영어 닉네임이 HR 정보에서 와서 HrProfileInline 이 이름 칸을 함께 그린다
     (§3.2-D «탭별 칸» 인사 정보 «이름 · 닉네임 · 성 · …» · PW-2797). HR 정보를 부를 수 없는 화면이면 종전처럼 묶음 목록에서 그린다. */
  const inlineNames = Boolean(page && onLoadHrProfile && page.tab === 'person');
  /* 내부 추천인은 어드민(HR)만 본다 — 앱이 후보를 null 로 주면 칸이 없고 계약 칸은 담당 HRBP 뒤에 붙는다 (pivit-work PW-3618) */
  const referrerHidden = referrerOptions === null;
  const fieldOn = (f) =>
    (!f.needsSeat || Boolean(seatFields)) && (!f.optionalKey || (optionalFields || {})[f.optionalKey] === true)
    && !(f.key === 'referrerId' && referrerHidden);
  /* 자유석 · 원격이면 책상 칸을 받지 않는다 — 칸이 잠기고 값이 빈다(spec-company-assets §1-1) */
  const deskRefused = Boolean(seatFields?.refusesDesk?.(draft.seatType));
  const seatPreview = seatFields?.lineOf
    ? seatFields.lineOf({ workBuilding: draft.workBuilding, workFloor: draft.workFloor, workDesk: draft.workDesk, seatType: draft.seatType })
    : null;
  const pickSeatType = (v) => {
    set('seatType', v);
    if (seatFields?.refusesDesk?.(v)) set('workDesk', '');
  };
  /** 지금 이 패널에 서 있는 칸 키 — 거절 사유를 칸 아래에 붙일 수 있는지 가른다(PW-727). */
  const shownFieldKeys = new Set(
    page
      ? PAGE_FIELD_GROUPS.filter((g) => inTab(g.tab)).flatMap((g) => g.fields.filter(fieldOn).map((f) => f.key))
      : PANEL_FIELD_GROUPS.flatMap((g) => g.fields.filter(fieldOn).map((f) => f.key)),
  );
  /* 퇴사일 칸은 위 칸 목록 밖(재직 상태 묶음)에 늘 선다 — 서버가 이 칸을 짚은 거절(입사일보다 앞 · pivit-work PW-3311)도 칸 아래에 붙는다 */
  if (inTab('work')) shownFieldKeys.add('terminationDate');
  /* 마지막 출근일은 탭 안 HR 칸에 선다 — 서버 거절도 그 칸 아래에 붙는다(pivit-work PW-4517) */
  const lastDayShown = Boolean(page?.editing) && page.tab === 'work' && canEdit && Boolean(onLoadHrProfile);
  if (lastDayShown) shownFieldKeys.add('lastWorkingDate');

  const optionsFor = (f) => {
    if (f.key === 'referrerId') return referrerChoices();
    // 직책 · 직급은 높은 자리가 위(pivit-work PW-3560 · §4-4 ⑨) — 배열(저장 순번 오름차순)은 그대로 두고 펼칠 때만
    if (!f.narrowBy) return pickOrder(f.key, catalogs[f.catalog] || []);
    const [all, byParent] = narrowMaps[f.key] || [];
    return narrowByParent(all || [], byParent || {}, draft[f.narrowBy]);
  };
  /* 내부 추천인 선택지 (pivit-work PW-3618 · admin-spec §3.2.2) — 자기 자신 · 퇴사자는 후보에 없다. 지금 값이 후보 밖이면
     그 사람 하나를 `disabled` 로 더한다: 퇴사자는 `{이름} · 퇴사`, 지워진 계정은 «알 수 없는 구성원»(E26 · E28) — 값을 지우지 않는다. */
  const referrerChoices = () => {
    const all = catalogs.referrerOptions;
    const usable = all.filter((o) => !o.disabled && o.value !== member.id);
    const now = draft.referrerId;
    if (!now || usable.some((o) => o.value === now)) return usable;
    const known = all.find((o) => o.value === now);
    // 퇴사자는 «{이름} · 퇴사», 재직상태 «기타»(앱이 `resigned:false` 로 싣는다)는 이름 그대로 — 둘 다 고를 수 없는 지금 값
    const name = known ? known.name ?? known.label : null;
    const label = !known ? labels.panel.referrerUnknown : known.resigned === false ? name : `${name}${labels.panel.referrerResigned}`;
    return [{ value: now, label, disabled: true }, ...usable];
  };
  /* 읽기 · 내부 추천인 — 이름 · «· 퇴사» 회색 · 지워진 계정은 «알 수 없는 구성원» 회색 (pivit-work PW-3618 · TC-ADM-790 1) */
  const referrerReadNode = () => {
    const now = draft.referrerId;
    if (!now) return undefined;
    const known = catalogs.referrerOptions.find((o) => o.value === now);
    if (!known) return <span className="admin-emp-referrer-off">{labels.panel.referrerUnknown}</span>;
    if (!known.disabled || known.resigned === false) return known.name ?? known.label;
    return (<>{known.name ?? known.label}<span className="admin-emp-referrer-off">{labels.panel.referrerResigned}</span></>);
  };
  /** 상세 페이지 «읽기»의 칸 값 — 고른 값은 화면 글자로(코드값을 내보내지 않는다) · 비면 '' → «—» (PW-2797) */
  const readValueOf = (f) => {
    const v = f.key === SERVICE_START_FIELD ? identityDraft?.[SERVICE_START_FIELD] : draft[f.key];
    if (isArchivedField(f.key)) return <ArchivedNote text={archivedLabels.note} testId={`employees-detail-archived-${f.key}`} />;
    if (isRestrictedField(f.key)) return restrictedNote(f.key);
    if (v == null || v === '') return '';
    /* 목록 칸과 같게 «100%» (FTE) */
    if (f.key === 'ftePercent') return `${v}%`;
    if (f.kind === 'select' || f.kind === 'choice' || f.kind === 'person') {
      const mapped = axisValueLabel(valueLabels, f.key, v);
      if (mapped !== v) return mapped;
      const hit = (optionsFor(f) || []).find((o) => (o && typeof o === 'object' ? o.value : o) === v);
      return hit && typeof hit === 'object' ? hit.label : String(v);
    }
    return String(v);
  };
  /* 직군·직렬·직무 세 칸은 `JobAxisSelect` 가 그리고, 고른 결과는 세 칸을 한꺼번에 고친다
     (§3.5-A · PW-748). 직렬 칸 키가 아직 `jobTitle` 이라 여기서 이름을 맞춘다. */
  const AXIS_LEVEL_OF = { jobFamily: 'family', jobTitle: 'ladder', jobDuty: 'duty' };
  const AXIS_KEY_OF = { family: 'jobFamily', ladder: 'jobTitle', duty: 'jobDuty' };
  const axisValues = { family: draft.jobFamily || '', ladder: draft.jobTitle || '', duty: draft.jobDuty || '' };
  const pickAxis = (level, value, group) => {
    const { next, notice } = applyJobAxisChange(axis, axisValues, level, value, group);
    const changed = Object.keys(next).filter((l) => next[l] !== axisValues[l]).map((l) => AXIS_KEY_OF[l]);
    setDraft((d) => ({ ...d, jobFamily: next.family, jobTitle: next.ladder, jobDuty: next.duty }));
    setSaveError((prev) => (prev && prev.fields.some((k) => changed.includes(k) || k === AXIS_KEY_OF[level]) ? null : prev));
    setAxisNotice(notice);
  };
  const inactiveOf = (key) => (inactiveFieldValues && inactiveFieldValues[key]) || EMPTY_ARRAY;
  const familyLabel = (v) => axisValueLabel(valueLabels, 'jobFamily', v);
  /* 미등록 조합(A4) — 연결표에서 끊긴 조합을 가진 사람이면 직군 칸 위에 amber 안내. 값은 고치지 않는다 —
     어드민이 바꿔야 저장된다. 위 칸이 비었거나 연결표를 못 받았으면 판정하지 않는다(`isValidPair`). */
  const unregisteredPair =
    draft.jobFamily && draft.jobTitle && !isValidPair(axis.laddersByFamily, draft.jobFamily, draft.jobTitle)
      ? `${axisValueLabel(valueLabels, 'jobFamily', draft.jobFamily)} · ${draft.jobTitle}`
      : draft.jobTitle && draft.jobDuty && !isValidPair(axis.dutiesByLadder, draft.jobTitle, draft.jobDuty)
        ? `${draft.jobTitle} · ${draft.jobDuty}`
        : null;
  /* 세 칸을 건드렸나 — 안 건드린 저장은 막지 않는다. 옛 값이 끊긴 사람도 다른 칸은 고칠 수
     있어야 한다(서버 INV-5 와 같다). */
  const axisTouched = ['jobFamily', 'jobTitle', 'jobDuty'].some((k) => (draft[k] || '') !== (member[k] || ''));
  /* 위 칸 후보 — 아래 칸만 정해졌고 그 값이 위 칸 여럿에 걸리면 그 후보만 남긴다. 직렬을 먼저 고른
     경우(직군 후보)와 직무를 먼저 골라 직렬이 채워졌지만 그 직렬의 직군이 여럿인 경우가 같은 모양이다.
     세 칸을 안 건드렸으면 그리지 않는다 — 창을 열자마자 칸이 펼쳐지면 안 된다. */
  const axisCandidates = (level) => {
    if (!axisTouched) return undefined;
    const owners =
      level === 'family' && draft.jobTitle && !draft.jobFamily
        ? parentsOf(axis.laddersByFamily, draft.jobTitle)
        : level === 'ladder' && draft.jobDuty && !draft.jobTitle
          ? parentsOf(axis.dutiesByLadder, draft.jobDuty)
          : [];
    return owners.length > 1 ? owners : undefined;
  };
  /* 위 칸 후보가 여럿이면 고르기 전까지 저장하지 않는다(§3.5-A 「선택 전까지 저장 버튼 비활성」).
     후보가 없는데 위 칸이 빈 경우(직군을 지움 등)는 막지 않는다 — 서버가 거절하고 그 사유가 칸 아래에
     뜬다(INV-3 · PW-727). 버튼만 꺼 두면 왜 안 되는지가 안 보인다. */
  const axisIncomplete = Boolean(axisCandidates('family') || axisCandidates('ladder'));

  // §3.2.1 재직상태 4종. `pending`(가입 대기)·`other`(마이그레이션 잔여)는 사람이 고르는
  // 값이 아니라 선택지에 두지 않는다 — 고를 수 있게 두면 탭 C 와 담당이 겹친다.
  const statusOrder = STATUS_ORDER;
  // 소속 팝업의 초기 선택 — 칩이 든 조직 id 가 정본, 없으면 orgUnitIds 폴백.
  const chips = (member.depts || []).filter((d) => d.orgUnitId);
  const fallbackPrimary = primaryOrgEntry(orgTree, member.orgUnitIds)?.id ?? '';
  const savedSelectedIds = chips.length > 0 ? chips.map((d) => d.orgUnitId) : (fallbackPrimary ? [fallbackPrimary] : []);
  const savedPrimaryUnitId = chips.find((d) => d.isPrimary)?.orgUnitId || fallbackPrimary;
  /* 묶음이 켜져 있으면 팝업에서 고른 소속은 [저장] 전까지 이 창에만 보인다 (PW-2034). */
  const selectedIds = pendingAffil ? pendingAffil.unitIds : savedSelectedIds;
  const primaryUnitId = pendingAffil ? (pendingAffil.primaryUnitId || pendingAffil.unitIds[0] || '') : savedPrimaryUnitId;
  const unitsChanged = Boolean(pendingAffil) && (
    primaryUnitId !== savedPrimaryUnitId
    || [...selectedIds].sort().join(',') !== [...savedSelectedIds].sort().join(',')
  );
  /* 소속과 함께 나갈 값 — 지금 조직장과 견줘 실제로 바뀌는 지정 · 해제만 싣는다 (pivit-work PW-3529) */
  const affilToSend = pendingAffil ? affiliationWithLeaders(pendingAffil, pendingAffil.leaders, leaderUnitIds) : null;
  const leaderChanges = affilToSend?.leaders ?? null;
  const affilChanged = unitsChanged || Boolean(leaderChanges);
  /* 고를 수 없는 조직은 팝업에서 미리 고르지 않고 «유지» 후보로 둔다 — 목록 · 미배정 팝업과 같다(pivit-work PW-3161). */
  const lockedIds = affiliationLockedIds?.(member) ?? [];
  const pickerSelectedIds = selectedIds.filter((id) => !lockedIds.includes(id));
  /* 목록 행 팝업과 같은 계산 — 두 자리가 다른 말을 하면 안 된다 (PW-404). */
  const retainedIds = retainedOrgIds(member, pickerSelectedIds);
  const primaryEntry = primaryUnitId ? findOrgEntry(orgTree, primaryUnitId) : null;

  /* 주 법인(pivit-work PW-3940 · admin-spec §3.2-F) — 법인이 하나뿐인 회사에는 칸도 줄도 없다.
     고른 소속이 아직 저장 전이면 그 소속의 법인을 따라간다. */
  const entityOn = Boolean(legalEntities && member.legalEntity);
  const entityOfUnit = (id) => (id && legalEntities?.unitEntity?.[id]) || legalEntities?.hqId;
  const entityName = (id) => legalEntities?.list.find((e) => e.id === id)?.name ?? '';
  const entityPick = draft.primaryLegalEntityId || '';
  const entityPickChanged = entityOn && entityPick !== (member.primaryLegalEntityId || '');
  const unitEntityId = entityOn && unitsChanged ? entityOfUnit(primaryUnitId) : member.legalEntity?.unitEntityId;
  const entityAfterId = entityPick || unitEntityId;
  /* 법인이 실제로 바뀔 때만 발령이다 — «따로 정함» 표시만 붙거나 풀리면 그냥 저장한다 */
  const entityChanged = entityOn && entityAfterId !== member.legalEntity.id;
  const entityFollowed = entityChanged && unitsChanged && !entityPickChanged;
  const concurrentEntityNames = !entityOn ? [] : [...new Set(
    selectedIds.filter((id) => id !== primaryUnitId).map(entityOfUnit),
  )].filter((id) => id !== entityAfterId).map(entityName).filter(Boolean);

  /* 지금 고른 상태가 데리고 오는 날짜 칸 (§3.2.1). `active` 는 빈 배열이라 아무것도
     안 뜬다 — 「추가 필드 없음」 이 그 상태의 규정이다. */
  const dateFields = (STATUS_DATE_FIELDS[draft.employmentStatus] || []).filter(
    // 신원 경로가 없는 호출부(어드민 아님)에는 그 칸을 그리지 않는다. 읽을 수도 저장할
    // 수도 없는 값을 빈칸으로 두면 「비어 있다」 로 읽혀 더 나쁘다.
    (f) => f.via === 'member' || Boolean(onLoadHrProfile),
  );
  const offboardingScheduled = Boolean(member.offboardingScheduled);
  /* 퇴직 처리가 끝난 구성원의 퇴사일을 앞당기면 마지막 출근일은 서버가 함께 옮긴다 — 패널에 없는 칸 때문에 막지 않는다 (pivit-work PW-2576) */
  /* 퇴사일을 안 바꿨으면 견주지 않는다 — 이미 어긋나게 저장된 사람의 다른 칸 저장이 이유 글 없이 잠겼다.
     마지막 출근일 칸이 함께 선 탭에서는 그 칸의 «지금 값»과 견준 결과(`lastDayClash`)를 쓴다 — 저장된 값과 견주면 둘을 함께 옮기는 저장이 잠긴다 (pivit-work PW-4517) */
  const terminationProblem = terminationDateProblem(
    draft,
    member.terminationDateError || lastDayShown || ymdOf(draft.terminationDate) === ymdOf(member.terminationDate) ? null : member.lastWorkingDate,
    offboardingScheduled,
  ) ?? (lastDayShown && lastDayClash === 'terminationDate' ? 'beforeLastDay' : null);
  /* 퇴직 처리가 끝난 구성원의 퇴사일 범위 — 규칙은 소비자가 갖는다(pivit-work PW-2576 · 퇴사 정책 §5-L ① · E100). 문구를 돌려주면 칸 오류 + [저장] 비활성 */
  const terminationRuleError = draft.employmentStatus === 'terminated'
    ? member.terminationDateError?.(draft.terminationDate) ?? null
    : null;
  const terminationRequired = draft.employmentStatus === 'terminated' || offboardingScheduled;
  const enteredTermination = ymdOf(draft.terminationDate);
  /* 입사일보다 앞선 저장값은 앞 재직의 퇴사일이다 — 입사일이 그 뒤인 동안은 저장해도 퇴사 처리되지 않으니 «저장하면 바로»를 띄우지 않는다 (pivit-work PW-4506) */
  const storedTermination = ymdOf(member?.terminationDate);
  const pastTermUntouched = Boolean(storedTermination) && enteredTermination === storedTermination && storedTermination < ymdOf(draft.hireDate);
  const terminationDue = Boolean(enteredTermination) && !pastTermUntouched && enteredTermination <= (ymdOf(member?.leaveToday) || todayYmd);
  /* 휴직 시작일은 휴직의 필수 값이다(커트 2026-10-29). 칸이 뜨는 화면에서만 막는다 — 신원 경로가
     없는 호출부는 칸을 못 그리고, 그때는 서버가 상태를 바꾸는 저장에서 오늘로 채운다.
     이미 휴직인데 시작일이 빈 사람도 같다 — 다른 칸을 고쳐 저장하려면 날짜부터 넣는다. */
  const leaveStartMissing =
    dateFields.some((f) => f.field === 'leaveStartDate') && !ymdOf(identityDraft?.leaveStartDate);
  /* 휴직이 아닌 사람을 «휴직»으로 고른 동안 — 빈 시작일 안내는 «휴직 시작일을 넣어 주세요»(admin-spec §3.2.1 «PW-3236» ③) */
  const becomingLeave = member.employmentStatus !== 'on_leave' && draft.employmentStatus === 'on_leave';
  /* 종료일이 시작일보다 앞이면 막는다 — «상태 일괄 변경 → 휴직» 창과 같은 문장 (pivit-work PW-4252).
     이미 거꾸로 저장된 사람의 다른 칸 저장은 막지 않게, 날짜를 고쳤거나 휴직으로 바꾸는 동안만 본다. */
  const leaveEndReversed = dateFields.some((f) => f.field === 'leaveEndDate') && identityReady
    && (becomingLeave || ['leaveStartDate', 'leaveEndDate'].some((k) => ymdOf(identityDraft?.[k]) !== ymdOf(identity?.[k])))
    && Boolean(ymdOf(identityDraft?.leaveStartDate)) && Boolean(ymdOf(identityDraft?.leaveEndDate))
    && ymdOf(identityDraft?.leaveEndDate) < ymdOf(identityDraft?.leaveStartDate);
  if (inTab('work') && dateFields.some((f) => f.field === 'leaveEndDate')) shownFieldKeys.add('leaveEndDate');
  const seatBlock = seatBlockFor ? seatBlockFor(member, draft.employmentStatus) : null;
  const fieldIssues = fieldIssueFor ? fieldIssueFor(member, draft) : null;
  const fieldIssueBlock = !!fieldIssues && Object.values(fieldIssues).some(Boolean);
  /* 재직 · 수습인 사람을 «휴직»으로 고르고 시작일이 오늘 뒤면 예약 발령 «휴직»이다 — 시작일 칸 아래에 상태 일괄 변경과 같은 안내
     (pivit-work PW-3327 · 구성원 상세 정책서 §8 E20). 문구는 소비자가 넘긴다(`labels.panel.leaveFutureHint` · `{date}`). 퇴사 취소는 아니다.
     휴직 예정이 이미 걸린 재직자(`leaveLive`) · 계정을 끈 사람은 서버가 예약하지 않고 지금 저장한다(정하지 않은 자리 ⓐ · `isEmployedMember`) — 안내를 붙이지 않는다. */
  const leaveFutureStart = becomingLeave && member.employmentStatus !== 'terminated' && member.isActive !== false && !leaveLive
    && ymdOf(identityDraft?.leaveStartDate) > (ymdOf(member?.leaveToday) || todayYmd)
    ? ymdOf(identityDraft?.leaveStartDate)
    : null;
  /* 휴직 사유 (pivit-work PW-2520 · §3.2.1) — 휴직 날짜 칸과 같은 자리·같은 경로다. 휴가 메뉴가 켜진 회사는 필수라
     비면 저장을 막는다 — 사유 없이 저장돼 있던 기존 휴직자도 같다(다른 칸을 고쳐 저장하려면 사유부터). */
  const showLeaveReason = dateFields.some((f) => f.field === 'leaveStartDate');
  /* 휴직 중 퇴사한 사람의 사유는 따로 보관 중이다 — 퇴사를 취소하면 돌아오므로 비어 있어도 저장을 막지 않는다 (pivit-work PW-4188 · 퇴사 정책 E138) */
  const leaveReasonArchived = archivedNow && !archivedPurged && leaveLive && identityReady && !identity?.leaveOfAbsenceReason;
  const leaveReasonMissing =
    showLeaveReason && !leaveReasonArchived && Boolean(leaveAddon) && identityReady && !identityDraft?.leaveOfAbsenceReason;
  /* 계약 칸 (pivit-work PW-3194 · admin-spec §3.2.2 «PW-3190 · PW-3194») — 상세 페이지 «근무·고용» 고용 정보에만 선다.
     HR 정보를 부를 수 없는 화면(어드민 아님)에는 칸이 없다 — 읽을 수도 저장할 수도 없는 값이다. */
  const contractNow = isContractEmploymentType(draft.employmentType);
  const contractWas = isContractEmploymentType(member.employmentType);
  const contractShown = Boolean(page) && Boolean(onLoadHrProfile) && contractNow;
  const contractEnd = ymdOf(identityDraft?.contractEndDate);
  const contractSavedEnd = ymdOf(identity?.contractEndDate);
  const contractOwnStart = ymdOf(identityDraft?.contractStartDate);
  const contractBasis = contractStartBasis(draft.hireDate, identity?.employmentTypeStartDate);
  const contractStart = contractOwnStart || contractBasis.date;
  const contractNext = dayAfterYmd(contractEnd);
  const contractTerm = ymdOf(draft.terminationDate);
  const contractLocked = contractResignLocked();
  /* 종료일 < 시작일(따르는 날 포함) — 칸 테두리 빨강 + [저장] 비활성. 같은 날은 된다 */
  const contractRangeError = contractShown && identityReady && Boolean(contractEnd) && Boolean(contractStart) && contractEnd < contractStart;
  /* 연장했는데 따라가지 않은 퇴사일이 새 종료일보다 앞이거나 같은 날 — 고르기 전에는 [저장]이 눌리지 않는다(«연장») */
  const contractExtendAsk = contractShown && Boolean(page?.editing) && !contractLocked && Boolean(contractSavedEnd)
    && Boolean(contractEnd) && contractEnd > contractSavedEnd && Boolean(contractTerm) && contractTerm <= contractEnd;
  const contractExtendMissing = contractExtendAsk && contractKeep !== `${contractEnd}|${contractTerm}`;
  const contractBlocked = contractRangeError || contractExtendMissing;
  /* 퇴사는 퇴사 처리 화면(목록 ⋯ › 비활성화)에서만 한다(PW-1081) — 여기서 라디오로 바꾸면
     데이터 처분 없이 퇴사자가 생긴다. 이미 퇴사인 사람은 그 값이 그대로 보여야 하므로 연다. */
  const terminatedLocked = member.employmentStatus !== 'terminated';
  /* 퇴사 취소 기간(PW-1336 · 퇴사 처리 §5-F) — 퇴사자는 퇴사일부터 14일까지만 다른 상태로
     되돌릴 수 있고, 그 뒤에는 라디오가 통째로 잠긴다. 날짜 계산은 앱이 서버와 같은 함수로
     해서 넘긴다 — 캔버스가 따로 세면 열린 라디오가 저장에서 거절된다. */
  const revertWindow = member.revertWindow || null;
  const identityBusy = identityState === 'loading';
  const identityBroken = identityState === 'error';
  const dateValue = (f) =>
    f.via === 'identity'
      ? (identityDraft?.[f.field] ?? '')
      : toDateInput(draft[f.field]);
  const setDateValue = (f, v) => {
    setDateError('');
    if (f.via === 'identity') {
      setIdentityDraft((d) => ({ ...(d || {}), [f.field]: v }));
      if (f.field === 'leaveStartDate' || f.field === 'leaveEndDate') {
        setSaveError((prev) => (prev && prev.fields.includes('leaveEndDate') ? null : prev));
      }
    } else set(f.field, v);
  };

  const showDateFailure = (e) => {
    const refused = panelErrorOf(e);
    if (refused?.fields.includes('leaveEndDate') && shownFieldKeys.has('leaveEndDate')) setSaveError(refused);
    else setDateError(appFailureText(e, labels.panel.statusDateSaveError));
  };

  /** 바뀐 칸만 담은 patch — 시트의 dirty → patch 와 같은 모양이다. */
  function buildPatch() {
    const patch = { id: draft.id };
    for (const f of PANEL_PATCH_FIELDS) {
      if ((draft[f] ?? '') === (member[f] ?? '')) continue;
      // 책상 배치에 앉은 사람의 자리 네 칸은 패널이 보내지 않는다 — 배치도가 정한다(§13-A-5 · 서버 SEAT_LOCKED)
      if (seatedAt && SEAT_FIELD_KEYS.has(f)) continue;
      /* 날짜를 비운 것은 `''` 이 아니라 `null` 로 보낸다 — 날짜 칸에 빈 문자열이
         들어가면 저장이 통째로 실패한다. `null` 은 「지웠다」 는 뜻이라 서버도 그렇게
         읽는다(퇴사일은 명시값이 있으면 자동 채움을 건너뛴다). */
      patch[f] = DATE_PATCH_FIELDS.has(f) ? (draft[f] || null) : (draft[f] ?? '');
    }
    // 기산일은 HR 정보를 받은 뒤에만 비교한다 — 못 받았으면 칸이 잠겨 있고, 모르는 값을 «비움»으로 보내지 않는다.
    if (identity && identityDraft && (identityDraft[SERVICE_START_FIELD] ?? '') !== (identity[SERVICE_START_FIELD] ?? '')) {
      patch[SERVICE_START_FIELD] = identityDraft[SERVICE_START_FIELD] || null;
    }
    return patch;
  }
  /** 신원 저장 경로로 나가야 하는 날짜만 담은 patch — 바뀐 칸만. */
  function buildIdentityPatch() {
    if (!identity || !identityDraft) return {};
    const out = {};
    for (const f of [...IDENTITY_DATE_FIELDS, ...IDENTITY_TEXT_FIELDS]) {
      if ((identityDraft[f] ?? '') !== (identity[f] ?? '')) out[f] = identityDraft[f] || null;
    }
    return out;
  }
  const patch = buildPatch();
  const identityPatch = buildIdentityPatch();
  const identityDirty = Object.keys(identityPatch).length > 0;
  const dirty = Object.keys(patch).length > 1 || identityDirty || affilChanged;
  /* 탭 안에 펼친 HR 기록 · 신원 · 보상 칸(`HrProfileInline`)은 바꾼 것을 들고 있다가 페이지 [저장] 때 보낸다(§3.2-D «HR 기록 탭»).
     부품마다 보내는 함수를 여기에 걸어 두고, 바꾼 것이 있는지만 따로 센다. */
  const salaryPendingCount = salaryPending
    ? salaryPending.adds.length + salaryPending.deletes.length + Object.keys(salaryPending.updates || {}).length
    : 0;
  const inlineDirty = Object.values(inlineDirtyParts).some(Boolean) || salaryPendingCount > 0;
  const inlineInvalid = Boolean(page) && Object.values(inlineInvalidParts).some(Boolean);
  const pageDirty = dirty || inlineDirty;
  const wantDirty = Boolean(page?.editing) && pageDirty;
  if (wantDirty !== reportedDirty) setReportedDirty(wantDirty);

  /** 몫마다 따로 나가는 저장([발령] · 소속 · [수정])의 구성원 칸 — 입사일 · 퇴사일을 옮기면 탭 안 칸에서 고친 마지막 출근일도 함께 싣는다.
      서버는 요청마다 세 날짜의 앞뒤를 보므로, 따로 보내면 맞는 값도 옛 날짜와 견줘 거절된다(pivit-work PW-4517) */
  const patchWithLastDay = () => {
    if (!('hireDate' in patch) && !('terminationDate' in patch)) return patch;
    for (const f of Object.values(inlineFlushes.current)) {
      const sent = typeof f.identityPatch === 'function' ? f.identityPatch() : null;
      if (sent && 'lastWorkingDate' in sent) return { ...patch, lastWorkingDate: sent.lastWorkingDate ?? null };
    }
    return patch;
  };

  /** 저장이 끝난 자리 — 페이지는 같은 탭 읽기로 돌아가고(§3.2-D «수정»), 창은 닫힌다(종전). */
  /* 이 [수정]에서 서버에 무엇이든 쓰였나 — 쓰였으면 [취소]가 저장 전 값(HR 칸 · 근태 · 성과 · 보관 기록)을 되살리지 않는다(pivit-work PW-2924).
     묶음 저장은 첫 요청이 성공할 때 묶음 전체가 이미 쓰인 것이라 묶음이든 아니든 성공하면 쓰인 것으로 센다. */
  const markWritten = () => {
    wroteRef.current = true;
    if (onLoadHrProfile) forgetHrProfile(onLoadHrProfile, member?.id, { hard: true });
  };
  /* 진행 중인 [저장하기]의 사유 창 묶음 — 저장 뒤 값을 받는 동안 사유 창을 잠가 두지 않게 먼저 닫는다 */
  const endPageSave = () => {
    const ps = pageSaveRef.current;
    pageSaveRef.current = null;
    ps?.onPageSaveEnd?.(member.id);
  };
  async function finishSave(opts) {
    if (!page) { onClose(); return; }
    const flushes = Object.values(inlineFlushes.current);
    if (salaryPendingCount > 0) {
      flushes.unshift(() => flushSalaryPending(member.id, salaryPending, {
        onAdd: onAddSalaryHistory,
        onUpdate: hrRecordHandlers?.onUpdateSalaryHistory,
        onDelete: hrRecordHandlers?.onDeleteSalaryHistory,
        onProgress: (rest) => { markWritten(); setSalaryPending(rest); },
      }));
    }
    for (const fn of flushes) {

      try {
        await fn();
      } catch (e) {
        // 앱이 이미 알린 실패(이용 정지 등)는 패널 안 글을 겹쳐 쓰지 않는다(PW-2907).
        setSaveError(isNotifiedFailure(e) ? null : panelErrorOf(e) || { message: appFailureText(e, (labels.detail || {}).saveFailed || '저장하지 못했어요. 다시 시도해 주세요.'), fields: [] });
        return;
      }
    }
    markWritten();
    const savedId = member.id;
    endPageSave();
    await keepSavedLoads();
    // 받는 동안 화면을 떠났으면(다른 사람 · 목록) 그 화면의 수정 상태를 건드리지 않는다
    if (aliveRef.current) page.onSaved(opts || {});
    else if (savedId) {
      dropSavedHandoffs(savedId);
      if (onLoadHrProfile) disarmLoad(onLoadHrProfile, savedId);
    }
  }
  /*
    저장이 끝나면 저장 전 HR 값을 버리고, 읽기 화면이 먼저 그릴 «저장 뒤 값»을 받아 둔 다음 읽기로 넘어간다 —
    받아 두지 않으면 읽기 화면이 다시 불러오는 동안 본문이 회색 빈 막대로 비었다(pivit-work PW-2924 11-21 dev 확인 밖 1 ·
    정책서 §4 저장 → «읽기»). 시간 한도 없이 응답까지 «저장 중»으로 기다린다 — 6회차의 8초 한도는 넘으면 읽기 화면이
    회색 빈 막대로 다시 불러와, dev 응답 4~20초에서 새 줄·[수정]이 약 12초 사라졌다(pivit-work PW-2924 11-22 dev 확인 67 ·
    정책서 §6 «저장 중 | … 응답까지 막힌다»). 실패한 불러오기는 넘기지 않아 읽기 화면이 스스로 불러온다(기존 실패 칸).
    성과(발령 승진 횟수) · 근태·휴가(입사일·재직 상태) · 따로 보관한 기록(퇴사 되돌리기)은 저장이 바꿀 수 있어 새로 받아 넘긴다.
    받는 동안 사유 창은 먼저 닫는다(endPageSave) — 저장은 이미 끝났다.
  */
  async function keepSavedLoads() {
    const id = member?.id;
    if (!id) return;
    /* 지급 자산은 [저장하기]가 바꾸지 않는다 — 지금 보이는 값을 넘긴다(다시 불러오는 중이면 넘기지 않는다) */
    const assetsView = assetsState.status === 'ready' || assetsState.status === 'refreshing' ? assetsState.view : null;
    /*
      받은 값은 모두 받은 «뒤»에 한꺼번에 넘긴다 — 넘겨준 값의 유효 시간(SECTION_HANDOFF_MS 10초 · HR 칸 1분)은 넘긴 순간부터라,
      받는 대로 넘기면 가장 느린 응답(dev HR 정보 4~20초)을 기다리는 사이 먼저 온 성과·지급 자산이 만료되어 읽기 화면에서
      «불러오는 중»으로 비었다(pivit-work PW-2924 8회차 적대적 리뷰). 실패한 불러오기는 넘기지 않는다 — 읽기 화면이 스스로 불러온다.
    */
    const keeps = [];
    const fetchInto = (load, keep) => (load
      ? Promise.resolve().then(() => load(id)).then((v) => { keeps.push(() => keep(v)); })
      : null);
    await Promise.allSettled([
      fetchInto(onLoadHrProfile, (p) => keepHrProfile(onLoadHrProfile, id, p)),
      onLoadHrProfile ? fetchInto(hrRecordHandlers?.onLoadTrainings, (r) => keepHrTrainings(onLoadHrProfile, id, r)) : null,
      // 복리후생(«보상» 탭)도 — 받아 두지 않으면 읽기 화면에서 «로딩 중...»으로 비었다(pivit-work PW-2924 7회차 브라우저 확인 77)
      onLoadHrProfile && canViewSalary ? fetchInto(hrRecordHandlers?.onLoadBenefits, (b) => keepHrBenefits(onLoadHrProfile, id, b)) : null,
      fetchInto(perfLoader, (v) => handOffSection(perfLoader, id, v)),
      fetchInto(leaveLoader, (v) => handOffSection(leaveLoader, id, v)),
      fetchInto(attLoader, (v) => handOffSection(attLoader, id, v)),
      fetchInto(onLoadArchivedRecords, (v) => handOffSection(onLoadArchivedRecords, id, v)),
    ]);
    // 기다리는 사이 화면을 떠났으면 넘기지 않는다 — 늦게 온 값이 그 뒤 다시 연 화면의 값을 덮지 않게
    if (!aliveRef.current) return;
    if (assetsView) handOffSection(assetsLoader, id, assetsView);
    for (const keep of keeps) keep();
    if (onLoadHrProfile) armLoad(onLoadHrProfile, id);
  }
  function dropSavedHandoffs(id) {
    for (const loader of [assetsLoader, perfLoader, leaveLoader, attLoader, onLoadArchivedRecords]) dropHandoff(loader, id);
  }
  /** 탭 · 이전/다음 · [목록으로] — 수정 중 바꾼 값이 있으면 먼저 묻는다(§3.2-D «저장 안 한 변경»). */
  const guardMove = (go) => {
    if (!page) { go(); return; }
    if (page.editing && pageDirty && page.confirmLeave) {
      void page.confirmLeave().then((ok) => { if (ok) go(); });
      return;
    }
    go();
  };
  if (page && page.tab === 'history' && onLoadPersonalHistory && historyState.status === 'idle') {
    setHistoryState({ status: 'loading', page: null });
  }


  /* 「발령으로 남습니다」 묶음 (PW-2034) — 발령 칸이 저장값과 다를 때만 뜬다. */
  const fieldLabelKey = (key) =>
    key === 'primaryLegalEntityId' ? 'legalEntity' : PANEL_FIELD_GROUPS.flatMap((g) => g.fields).find((f) => f.key === key)?.labelKey;
  const apptChanges = appointmentWired
    ? APPOINTMENT_PANEL_FIELDS
      .filter((f) => String(draft[f] ?? '') !== String(member[f] ?? ''))
      .filter((f) => f !== 'primaryLegalEntityId' || entityChanged)
      .map((f) => ({ field: f, before: member[f] ?? '', after: draft[f] ?? '' }))
    : [];
  /* 소속을 옮기며 주 법인은 지금 법인으로 정하면 바뀌는 값이 없어 줄로는 안 보이지만, 소속과 한 번에 가야 한다 —
     따로 저장하면 승인 대기인 소속보다 먼저 바뀌고 이력도 둘로 갈린다(pivit-work PW-3940) */
  const sentChanges = appointmentWired && affilChanged && entityPickChanged && !entityChanged
    ? [...apptChanges, { field: 'primaryLegalEntityId', before: member.primaryLegalEntityId ?? '', after: draft.primaryLegalEntityId ?? '' }]
    : apptChanges;
  const showAppointment = appointmentWired && (apptChanges.length > 0 || affilChanged);
  /* 직급만 빈 칸에서 처음 들어갔나(다른 발령 칸 그대로) — 아래 `firstLevelFill` · 소속도 바뀌었으면 그 칸(소속이동)으로 유형이 정해진다(PW-3299). */
  const onlyFirstLevel = apptChanges.length === 1 && apptChanges[0].field === 'jobLevel'
    && String(apptChanges[0].before ?? '').trim() === '' && String(apptChanges[0].after ?? '').trim() !== '';
  /* 소속만 바뀌면 «소속이동»으로 정해진다(빈 직급 첫 값이 함께여도 — 승진 · 강등이 아니라 소속 칸이 유형을 정한다 · PW-3299).
     아니면 사람이 고른 것, 안 골랐으면 바뀐 칸으로 미리 고른 것. */
  /* 주 법인만 함께 바뀐 소속 변경도 «소속이동» 한 건으로 남는다 — «법인 이동»은 주 법인 칸만 바꿀 때다(admin-spec §3.2-F · pivit-work PW-3940) */
  const onlyLegalEntity = apptChanges.length === 1 && apptChanges[0].field === 'primaryLegalEntityId';
  const affilOnly = (affilChanged && apptChanges.length === 0) || (unitsChanged && onlyFirstLevel) || (unitsChanged && onlyLegalEntity);
  /* 소속은 그대로 조직장만 바뀌면 «조직장 지정» · «조직장 해제» 한 건으로 남는다 (pivit-work PW-3529) */
  const affilOnlyType = unitsChanged ? 'transfer' : leaderChanges?.assign.length ? 'leader_assign' : 'leader_release';
  /* 직급이 빈 칸에서 처음 들어갔고 다른 발령 칸 · 소속은 그대로 — 빈 값을 채운 것이라 승진 · 강등이 아니다(PW-3299 · 발령 정책서 E52 ·
     admin-spec §3.2-B). 유형을 미리 고르지 않고, [발령]을 끄고, 직급 칸 아래 안내 — [수정](사유 필수)으로 저장한다.
     다른 발령 칸도 바뀌었으면 그 칸으로 유형이 정해지고 직급은 함께 남는다(이 값은 false). */
  const firstLevelFill = !unitsChanged && onlyFirstLevel;
  const autoApptType = apptChanges.length > 0 && !firstLevelFill ? (inferAppointmentType?.(apptChanges) ?? '') : '';
  const effectiveApptType = affilOnly ? affilOnlyType : (apptType || autoApptType);
  const apptTypeMissing = showAppointment && !affilOnly && !firstLevelFill && !effectiveApptType;
  const apptScheduled = Boolean(apptToday) && apptDate > apptToday;
  const unitNames = (ids) => ids.map((id) => findOrgEntry(orgTree, id)?.name || id);
  const affilBeforeText = savedSelectedIds.length > 0 ? unitNames(savedSelectedIds).join(' · ') : labels.panel.appointment.unassigned;
  const affilAfterText = selectedIds.length > 0 ? unitNames(selectedIds).join(' · ') : labels.panel.appointment.unassigned;
  const leaderLines = [
    ...unitNames(leaderChanges?.assign ?? []).map((name) => ({ before: labels.panel.none, after: name })),
    ...unitNames(leaderChanges?.release ?? []).map((name) => ({ before: name, after: labels.panel.none })),
  ];
  const apptValueText = (field, v, after = false) => {
    if (field === 'primaryLegalEntityId') return entityName(v || (after ? unitEntityId : member.legalEntity?.unitEntityId));
    if (v === '' || v == null) return labels.panel.none;
    // 이름이 없는 값은 그대로 — 직군 «미분류»·이름을 바꾼 선택지만 바뀐다
    return axisValueLabel(valueLabels, field, v) ?? String(v);
  };
  const appointmentPayload = showAppointment
    ? {
        effectiveDate: apptDate,
        appointmentType: apptChanges.length > 0 ? effectiveApptType : undefined,
        reason: apptReason.trim() || undefined,
        scheduled: apptScheduled,
        changes: sentChanges,
      }
    : undefined;

  /* 조직 변경 승인 안내 한 줄 (pivit-work PW-2597 · 발령 이력 정책 §2 «승인 안내») — 아래 `PanelApprovalNotice` 가 그린다 */
  const approvalKey = showAppointment && appointmentFlow?.approvalNotice
    ? JSON.stringify([member?.id, affilChanged ? affilToSend : null, apptChanges.map((c) => [c.field, c.after]), apptDate])
    : '';

  /* 발령안 불러오기 (PW-2349 · §6-4) — 토큰이 바뀔 때 한 번만 칸에 채운다. 불러오기 전에는 지금 값을 보인다. */
  const draftLoad = appointmentFlow?.draftLoadFor?.(member?.id) ?? null;
  if (draftLoad && draftLoad.token !== loadedToken) {
    setLoadedToken(draftLoad.token);
    setDraft((d) => ({ ...d, ...(draftLoad.values || {}) }));
    if (draftLoad.affiliation) setPendingAffil(draftLoad.affiliation);
    if (draftLoad.effectiveDate) setApptDate(draftLoad.effectiveDate);
    setApptType(draftLoad.appointmentType || '');
    setApptReason(draftLoad.reason || '');
    setStaleNotes(draftLoad.stale || {});
  }
  const flowWired = Boolean(appointmentFlow) && showAppointment;
  const draftNotice = appointmentFlow?.draftNoticeFor?.(member?.id) ?? null;
  /* 확인 창에 그릴 바뀐 칸 줄 — 이 창이 보이는 글자 그대로 넘긴다(값 라벨은 여기서만 안다). */
  const changeLines = [
    ...(unitsChanged
      ? [{ field: 'orgUnit', label: labels.panel.appointment.orgField, before: affilBeforeText, after: affilAfterText }]
      : []),
    ...leaderLines.map((l) => ({ field: 'orgLeader', label: labels.panel.appointment.orgLeader, ...l })),
    ...apptChanges.map((c) => ({
      field: c.field,
      label: labels.panel[fieldLabelKey(c.field)] || c.field,
      before: apptValueText(c.field, c.before),
      after: apptValueText(c.field, c.after, true),
    })),
    ...(entityFollowed
      ? [{ field: 'primaryLegalEntityId', label: labels.panel.legalEntity, before: member.legalEntity.name, after: entityName(entityAfterId) }]
      : []),
  ];

  /* «수정» — 소속을 먼저, 그다음 칸. 거절은 되던져 확인 창이 사유를 보인다(정책 §4 «수정 실패»). */
  /*
    [저장하기] 한 번을 앱에 알린다(pivit-work PW-2924 · 개인정보 변경 이력 §2-5 «저장 1회 = 사유 1건»).
    구성원 칸 · 패널 날짜 칸 · 탭 안 HR 칸 · 기록이 따로 나가므로, 보내기 전에 몫마다 무엇을 보낼지 넘긴다 —
    앱이 첫 사유 창에 나머지 몫이 바꿀 칸까지 보이고, 받은 사유로 나머지를 창 없이 보낸다. 끝나면 onPageSaveEnd.
  */
  function beginPageSave({ batchable = false, memberPatch = patch } = {}) {
    if (!page || !hrRecordHandlers?.onPageSaveStart) return null;
    const parts = Object.values(inlineFlushes.current);
    /*
      이번 [저장하기]에 나갈 것 전부 — 보내는 순서(패널 날짜 → 구성원 칸 → 보상 이력 → 탭 안 칸)대로 (pivit-work PW-2924 4회차).
      앱이 이것을 한 묶음으로 서버에 보내 «다 되거나 하나도 안 됨»으로 만든다. `batchable` 이 false 거나 파일 올리기가 끼면
      앱은 종전처럼 몫마다 보낸다.
    */
    const sp = salaryPendingCount > 0 ? salaryPending : null;
    const requests = [
      ...(identityDirty ? [{ type: 'identity', patch: identityPatch }] : []),
      ...(Object.keys(patch).length > 1 ? [{ type: 'member', patch: memberPatch }] : []),
      ...(sp ? [
        ...Object.entries(sp.updates || {}).map(([id, body]) => ({ type: 'salary', op: 'update', id, body })),
        ...(sp.adds || []).map((a) => ({ type: 'salary', op: 'add', body: a.body })),
        ...(sp.deletes || []).map((id) => ({ type: 'salary', op: 'delete', id })),
      ] : []),
      ...parts.flatMap((f) => (typeof f.requests === 'function' ? f.requests() : [])),
    ];
    hrRecordHandlers.onPageSaveStart(
      member.id,
      parts.flatMap((f) => (typeof f.lines === 'function' ? f.lines() : [])),
      {
        member: Object.keys(patch).length > 1 ? memberPatch : null,
        identities: [
          identityDirty ? identityPatch : null,
          ...parts.map((f) => (typeof f.identityPatch === 'function' ? f.identityPatch() : null)),
        ].filter(Boolean),
        batch: batchable ? requests : null,
      },
    );
    return hrRecordHandlers;
  }

  async function submitCorrection(reason) {
    const memberPatch = patchWithLastDay();
    const pageSave = beginPageSave({ memberPatch });
    pageSaveRef.current = pageSave;
    try {
      await submitCorrectionInner(reason, memberPatch);
    } finally {
      if (pageSaveRef.current === pageSave) endPageSave();
    }
  }

  /* 먼저 보낸 날짜 칸 전부를 저장 전 값으로 — 칸이 같아야 앱이 같은 [저장하기]로 알아보고 받은 변경 사유를 싣는다(사유 창이 또 뜨지 않게) */
  async function writeDatesBack() {
    const back = Object.fromEntries(Object.keys(identityPatch).map((f) => [f, identity?.[f] || null]));
    try {
      await onSaveIdentity(member.id, back);
      setIdentity(identity);
    } catch {
      /* 되돌리기도 실패하면 칸에 친 값은 남아 있으니 다시 저장할 수 있다 — 앞 실패의 알림을 덮지 않는다 */
    }
  }

  async function submitCorrectionInner(reason, memberPatch) {
    const payload = { correction: { reason }, changes: sentChanges };
    forgetHrProfile(onLoadHrProfile, member?.id);
    /* 소속 · 직책이 거절되면 먼저 보낸 날짜도 되돌린다 — [발령]과 같다. 소속이 저장된 뒤에는 되돌리지 않는다 (pivit-work PW-4209) */
    let datesOnly = false;
    try {
      if (identityDirty && onSaveIdentity) {
        await onSaveIdentity(member.id, identityPatch);
        markWritten();
        datesOnly = true;
        setIdentity((prev) => ({ ...(prev || {}), ...identityDraft }));
      }
      if (affilChanged && onChangeAffiliations) {
        await onChangeAffiliations(member.id, affilToSend, payload);
        markWritten();
        datesOnly = false;
        setPendingAffil(null);
      }
      if (Object.keys(patch).length > 1) {
        await onSave([memberPatch], payload);
        markWritten();
        datesOnly = false;
      }
    } catch (e) {
      if (datesOnly) await writeDatesBack();
      throw e;
    }
    await finishSave();
  }

  async function handleCorrect() {
    if (!appointmentFlow?.onRequestCorrection || correcting.current) return;
    // 두 번 눌러 확인 창이 둘 뜨지 않게 — 첫 요청이 끝날 때까지 다시 받지 않는다(PW-2349 리뷰 17)
    correcting.current = true;
    setSaveError(null);
    try {
      await appointmentFlow.onRequestCorrection(member.id, {
        lines: changeLines,
        changes: apptChanges,
        affiliation: affilChanged ? affilToSend : null,
        submit: submitCorrection,
      });
    } catch (e) {
      /* 확인 창에서 [취소] — 사유 없는 거절이면 아무것도 안 띄운다. */
      setSaveError(panelErrorOf(e));
    } finally {
      correcting.current = false;
    }
  }

  async function handleSaveDraft() {
    if (!appointmentFlow?.onSaveDraft) return;
    setSaving(true);
    setSaveError(null);
    try {
      await appointmentFlow.onSaveDraft(member.id, {
        changes: sentChanges,
        affiliation: affilChanged ? affilToSend : null,
        effectiveDate: apptDate,
        appointmentType: apptChanges.length > 0 ? effectiveApptType || undefined : undefined,
        reason: apptReason.trim() || undefined,
        patch,
      });
      // 임시 저장은 구성원 값을 바꾸지 않는다 — [취소]처럼 지금 값을 넘긴다(pivit-work PW-2924)
      if (page) { handOffLive(); page.onSaved({ draft: true }); }
      else onClose();
    } catch (e) {
      setSaveError(panelErrorOf(e));
    } finally {
      setSaving(false);
    }
  }

  /* 페이지 [취소] — [수정]을 1분 넘게 켜 두어도 읽기 화면이 [수정] 전 값으로 바로 붙게 한다(keepLoadForCancel · pivit-work PW-2924) */
  function cancelPage() {
    handOffLive();
    page.onCancel();
  }
  /* [취소] · 경고 창 [닫기] · 발령 [임시 저장] 뒤처럼 읽기로 다시 붙을 때 — 지금 값을 넘겨준다 */
  function handOffLive() {
    const id = member?.id;
    if (onLoadHrProfile) keepLoadForCancel(onLoadHrProfile, id);
    /* 묶음은 지금 보이는 값을 넘긴다. 이 [수정]에서 무엇이든 쓰였으면 저장이 바꿀 수 있는 묶음(성과 · 근태 · 보관 기록)은 넘기지 않는다 —
       HR 값이 지워졌으면(서버에 쓰인 뒤) 쓰인 것이다. 다시 불러오는 중·실패인 묶음도 넘기지 않는다(자산 지급 뒤 등) */
    const written = wroteRef.current || Boolean(onLoadHrProfile && !hasHrProfileEntry(onLoadHrProfile, id));
    const live = [[assetsLoader, assetsState], ...(written ? [] : [[perfLoader, perfState], [leaveLoader, leaveState], [attLoader, attState], [onLoadArchivedRecords, archive]])];
    for (const [loader, st] of live) {
      if (st.status === 'ready' || st.status === 'refreshing') handOffSection(loader, id, st.view);
    }
  }

  async function handleSave() {
    if (!dirty && !(page && inlineDirty)) { if (page) cancelPage(); else onClose(); return; }
    forgetHrProfile(onLoadHrProfile, member?.id);
    if (terminationProblem || terminationRuleError || leaveStartMissing || leaveEndReversed || leaveReasonMissing || contractBlocked) return;
    if (apptTypeMissing || firstLevelFill || (showAppointment && !apptDate)) return;
    setSaving(true);
    setDateError('');
    setSaveError(null);
    /* [저장하기] 한 번을 앱에 알린다(pivit-work PW-2924 · 개인정보 변경 이력 §2-5 «저장 1회 = 사유 1건»).
       구성원 칸과 탭 안 HR 칸은 따로 나가므로, 보내기 전에 HR 쪽 줄을 넘겨 첫 사유 창이 다 보이고 나머지는 같은 사유로 간다. */
    /* 소속·발령·퇴사 되돌리기는 확인 창이 끼는 따로 된 흐름이라 묶음(한 트랜잭션)에 싣지 않는다 — 앱이 종전처럼 몫마다 보낸다 */
    const batchable = !appointmentPayload && !affilChanged
      && !(member.employmentStatus === 'terminated' && draft.employmentStatus !== 'terminated');
    /* 묶음(한 트랜잭션)이 아니면 앞 몫만 저장되고 뒤 몫이 실패할 수 있다 — 무엇이든 «쓰인 뒤»에 지워, 그 뒤 [취소]가 저장 전 값을 되살리지 않게 한다.
       확인 창 [취소]·날짜 조건으로 아무것도 안 쓰인 채 막히면 만료로만 두어 [취소]가 [수정] 전 값으로 바로 그린다(기획서·디자이너 리뷰) */
    const wroteOnce = markWritten;
    const reverting = member.employmentStatus === 'terminated' && draft.employmentStatus !== 'terminated';
    const memberPatch = batchable || reverting ? patch : patchWithLastDay();
    const pageSave = beginPageSave({ batchable, memberPatch });
    pageSaveRef.current = pageSave;
    try {
      /* 날짜를 **먼저** 보낸다. 상태 저장이 성공한 뒤 날짜가 실패하면 「수습으로 바뀌었는데
         종료일은 안 들어간」 반쪽 상태가 남는데, 순서를 뒤집으면 그 조합이 안 생긴다.
         실패는 **인라인으로만** 알리고 패널을 열어 둔다 — 닫으면 방금 친 날짜가 사라진다.
         퇴사 취소만 거꾸로다 — 확인 창·경고 창에서 [취소]하면 아무것도 저장되지 않아야 하므로 되돌린 뒤에 날짜를 보낸다 (pivit-work PW-2576 · 퇴사 정책 §5-L ①). */
      const revertingResignation = member.employmentStatus === 'terminated' && draft.employmentStatus !== 'terminated';
      /* 휴직에서 다른 상태로 바꾸며 휴직 시작일을 지운 저장도 상태를 먼저 보낸다 — 서버는 «지금 휴직인 사람»의 시작일
         비우기를 막는다(pivit-work PW-3019). 날짜를 먼저 보내면 아직 휴직이라 거절되고 상태 변경까지 막힌다. */
      const leavingLeaveClearingStart = member.employmentStatus === 'on_leave' && draft.employmentStatus !== 'on_leave'
        && 'leaveStartDate' in identityPatch && !identityPatch.leaveStartDate;
      /* 발령 충돌을 먼저 묻는다 — 무엇이든 쓰기 전에(창에서 [취소]하면 아무것도 저장되지 않게 · pivit-work PW-3236 리뷰). 소속과 다른 칸이 따로 나가므로, 하나씩 물으면 창이 두 번 뜨고 한쪽만 고른 채 반쯤 저장된다. */
      if (appointmentPayload && onBeforeAppoint) {
        try {
          await onBeforeAppoint(member.id, {
            affiliation: affilChanged ? affilToSend : null,
            appointment: appointmentPayload,
          });
        } catch (e) {
          setSaveError(panelErrorOf(e));
          return;
        }
      }
      const datesAfterStatus = revertingResignation || leavingLeaveClearingStart;
      /* 휴직이 되는 저장의 날짜가 먼저 쓰였는데 뒤(소속 · 구성원 저장)가 막히면 — 상태는 그대로인데 지난 휴직 값만 빈 칸으로 지워진 채 남는다.
         휴직 세 칸을 저장 전 값으로 되돌려 둔다(admin-spec §3.2.1 «PW-3236» ② «휴직이 아닌 상태로 저장해도 지난 휴직의 값은 지워지지 않는다») */
      let leaveWritten = false;
      /* [발령]의 날짜(계약 종료일 등)도 같다 — 소속 · 직책이 거절되면 날짜만 바뀐 채 남지 않게 되돌린다. 발령이 저장된 뒤에는 되돌리지 않는다 (pivit-work PW-4209) */
      let apptDatesWritten = false;
      const undoDatesWrite = async () => {
        if ((leaveWritten || apptDatesWritten) && onSaveIdentity) await writeDatesBack();
      };
      if (!datesAfterStatus && identityDirty && onSaveIdentity) {
        try {
          await onSaveIdentity(member.id, identityPatch);
          wroteOnce();
          leaveWritten = becomingLeave && LEAVE_FIELDS.some((f) => f in identityPatch);
          apptDatesWritten = Boolean(appointmentPayload);
        } catch (e) {
          // 앱이 이미 알린 실패(이용 정지 등)는 날짜 옆 글을 겹쳐 쓰지 않는다(PW-2907).
          showDateFailure(e);
          return;
        }
        setIdentity((prev) => ({ ...(prev || {}), ...identityDraft }));
      }
      /* 구성원 저장이 실패하거나 사용자가 확인 창에서 [취소]를 누르면 호출부가 되던진다 —
         알림·확인 창은 호출부가 이미 띄웠다. 되던지는 이유는 «저장이 안 됐는데 패널이
         닫히는 것» 을 막기 위해서다. 그러니 여기서 **받아서** 패널을 열어 둔다(방금 친
         값이 남는다). 받지 않고 흘려보내면 [저장] 클릭의 처리되지 않은 오류로 기록돼,
         사용자가 고른 [취소]까지 피드백 제보에 버그처럼 섞인다(PW-647). */
      /* 소속을 먼저 보낸다 — 소속이 거절되면 직급 등은 아직 안 바뀐 채로 창이 열려 있다. */
      if (affilChanged && onChangeAffiliations) {
        try {
          /* false = 충돌 창에서 소속을 «예정 발령으로» 골라 아직 아무것도 안 보냈다 */
          const sent = await onChangeAffiliations(member.id, affilToSend, appointmentPayload);
          wroteOnce();
          if (sent !== false) apptDatesWritten = false;
        } catch (e) {
          await undoDatesWrite();
          setSaveError(panelErrorOf(e));
          return;
        }
        setPendingAffil(null);
      }
      if (Object.keys(patch).length > 1) {
        try {
          /* 묶음이 없는 저장은 종전과 같은 한 인자 호출이다 — 시트·목록 저장과 같은 계약. */
          if (sentChanges.length > 0 && appointmentPayload) await onSave([memberPatch], appointmentPayload);
          else await onSave([memberPatch]);
          wroteOnce();
        } catch (e) {
          /* appointmentSaved = 발령(예약 · 승인 대기)은 저장됐고 연락처 같은 나머지 칸만 거절됐다 */
          if (e?.appointmentSaved) apptDatesWritten = false;
          await undoDatesWrite();
          /* 호출부가 확인 창에서 [닫기]를 받으면 되돌릴 칸을 알려 준다(PW-1336 퇴사 취소 —
             닫으면 재직 상태가 «퇴사» 그대로 보여야 한다). */
          /* 경고 창 [재입사로 진행] — 바꾼 값은 저장하지 않고 패널을 닫은 뒤 초대 창 재입사 모드를 연다 (pivit-work PW-2576 · 퇴사 정책 §5-L ① · E98) */
          if (e?.closePanel) {
            if (page) cancelPage();
            else onClose();
            return;
          }

          if (e?.openRehire) {
            onClose();
            onRehireMember?.(member);
            return;
          }
          if (e && Array.isArray(e.resetFields)) {
            setDraft((d) => {
              const next = { ...d };
              for (const f of e.resetFields) next[f] = member[f];
              return next;
            });
          }
          /* 서버가 거절한 경우엔 사유를 창 안에 남긴다(PW-727). 되던진 거절이 «저장 0명 +
             오류» 정상 응답에서 온 것이어도 호출부가 같은 모양으로 실어 보낸다. */
          setSaveError(panelErrorOf(e));
          return;
        }
      }
      if (datesAfterStatus && identityDirty && onSaveIdentity) {
        try {
          await onSaveIdentity(member.id, identityPatch);
          wroteOnce();
        } catch (e) {
          // 앱이 이미 알린 실패(이용 정지 등)는 날짜 옆 글을 겹쳐 쓰지 않는다(PW-2907).
          showDateFailure(e);
          return;
        }
      }
      /* 예약 «휴직»을 건 저장 — 이 사람은 이제 휴직 예정이 걸린 재직자다. 창을 닫지 않고 다시 고치면 예약 안내를 붙이지 않는다(pivit-work PW-3327 리뷰 2) */
      if (leaveFutureStart) setLeaveLive(true);
      await finishSave();
    } finally {
      if (pageSaveRef.current === pageSave) endPageSave();
      if (aliveRef.current) setSaving(false);
    }
  }

  /* 페이지면 캔버스 자리를 차지하는 틀, 아니면 종전 오른쪽 창 */
  /* 페이지에서는 «탭별 칸» 표 순서로 다시 놓는 묶음 — 창(page 없음)에서는 종전 자리 그대로 그린다(PW-2797). */
  const roleBlock = inTab('person') && (<>
  <SectionLabel>{labels.panel.roleSection}</SectionLabel>
  {reading ? (
    /* 권한 칸은 §3.2-D «탭별 칸» 표에 없어 «인사 정보»에 둔다 — 행 ⋯ › 권한 변경이 이 탭으로 연다(정책서 §5) */
    <div className="admin-emp-detail-read-grid">
      <DetailReadField label={labels.panel.role} full testId="employees-detail-read-orgRole">
        {draft.orgRole && labels.panel.roles?.[draft.orgRole]
          ? <DpStatusBadge tone="neutral" className="admin-emp-role-pill">{labels.panel.roles[draft.orgRole]}</DpStatusBadge>
          : null}
      </DetailReadField>
    </div>
  ) : (
  <div className="admin-emp-field-group">
    {/* 본인 · 마지막 어드민이면 잠그고 사유 한 줄(admin-spec §3.2-C · pivit-work PW-2492). */}
    <FormField
      className="admin-emp-field"
      labelClassName="admin-emp-field-label"
      label={labels.panel.role}
      hint={member.adminGuard?.role || undefined}
    >
      <Select
        className="admin-emp-input"
        value={draft.orgRole || ''}
        disabled={!canEdit || !!member.adminGuard?.role}
        data-testid="employees-panel-orgRole"
        onChange={(e) => set('orgRole', e.target.value)}
      >
        <option value="">{labels.panel.none}</option>
        {PANEL_ROLE_OPTIONS.map((r) => (
          <option key={r} value={r}>{labels.panel.roles?.[r] || r}</option>
        ))}
      </Select>
    </FormField>
  </div>
  )}
  </>);

  /* 읽기 — «소속» 한 줄: 위 조직 경로는 옅게, 마지막 조직만 진하게(PW-2895 시안). 고르는 버튼은 수정 중에만 */
  const orgCrumb = primaryEntry ? (
    <span className="admin-emp-detail-crumb" title={primaryEntry.pathLabel}>
      {primaryEntry.pathNames.slice(0, -1).map((n) => `${n}${ORG_PATH_SEP}`).join('')}
      <b>{primaryEntry.pathNames[primaryEntry.pathNames.length - 1]}</b>
    </span>
  ) : (legacyDeptOf(member) || directLabelOf(member) || labels.panel.orgNone);
  const orgAssignBlock = reading ? (<>
  <SectionLabel>{labels.panel.orgAssign}</SectionLabel>
  <div className="admin-emp-detail-read-grid" data-testid="employees-panel-org">
    <DetailReadField label={labels.panel.orgAssign} full>
      {orgCrumb}
      {orgCrumb && selectedIds.length > 1 && (
        <span className="admin-emp-row-dept-more">
          {String(labels.concurrentCount).split('{count}').join(String(selectedIds.length - 1))}
        </span>
      )}
    </DetailReadField>
    {entityOn && (
      <DetailReadField label={labels.panel.legalEntity} full testId="employees-panel-legalEntity">
        {member.legalEntity.name}
        <span className="admin-emp-entity-source">{member.legalEntity.pinned ? labels.panel.legalEntityPinned : labels.panel.legalEntityFollows}</span>
      </DetailReadField>
    )}
    {concurrentEntityNames.length > 0 && (
      <DetailReadField label={labels.panel.legalEntityConcurrent} full testId="employees-panel-legalEntity-concurrent" value={concurrentEntityNames.join(', ')} />
    )}
  </div>
  </>) : (<>
  <SectionLabel>{labels.panel.orgAssign}</SectionLabel>
  <div className="admin-emp-org-assign">
    <button
      type="button"
      className={`admin-emp-org-current${primaryEntry || legacyDeptOf(member) || directLabelOf(member) ? '' : ' is-empty'}`}
      disabled={reading || !canEdit || !onChangeAffiliations}
      onClick={() => { setPickLeaders(pendingAffil?.leaders ?? null); setPickerOpen(true); }}
      data-testid="employees-panel-org"
    >
      <span className="admin-emp-org-current-name">
        <OrgPathLabel entry={primaryEntry} fallback={legacyDeptOf(member) || directLabelOf(member) || labels.panel.orgNone} />
        {selectedIds.length > 1 && (
          <span className="admin-emp-row-dept-more">
            {String(labels.concurrentCount).split('{count}').join(String(selectedIds.length - 1))}
          </span>
        )}
      </span>
      {!reading && <span className="admin-emp-org-current-arrow">{labels.panel.orgChange}<IconChevronDown size={13} /></span>}
    </button>
    {pickerOpen && onChangeAffiliations && (
      <OrgTreePicker
        open
        units={orgUnits}
        multi
        selectedIds={pickerSelectedIds}
        primaryId={primaryUnitId}
        retainedIds={retainedIds}
        lockedIds={lockedIds}
        subtitle={draft.name}
        labels={labels.orgPicker}
        leaderUnitIds={leadsAfter(leaderUnitIds, pickLeaders)}
        onToggleLeader={appointmentWired && onAskOrgLeader
          ? async (unitId, next) => {
            const asked = await onAskOrgLeader(member.id, unitId, next, pickLeaders ?? { assign: [], release: [] });
            if (asked) setPickLeaders(asked);
          }
          : undefined}
        canBeLeader={member.employmentStatus !== 'terminated'}
        onApply={(payload) => (appointmentWired
          ? setPendingAffil(affiliationWithLeaders(payload, pickLeaders, leaderUnitIds))
          : onChangeAffiliations(member.id, payload))}
        onClose={() => setPickerOpen(false)}
        // 묶음이 없으면 소속은 [적용] 즉시 저장된다 — 패널의 [취소]로 안 되돌아간다.
        // 묶음이 있으면 [저장]에 함께 나가므로 그 안내를 띄우지 않는다(PW-2034).
        saveNotice={appointmentWired ? undefined : instantSaveNotice}
        footerNote={labels.panel.orgPickerFooter}
      />
    )}
  </div>
  {entityOn && (
    <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel.legalEntity}>
      <Select
        className="admin-emp-input"
        value={entityPick}
        disabled={!canEdit}
        onChange={(e) => set('primaryLegalEntityId', e.target.value)}
        data-testid="employees-panel-legalEntity"
      >
        <option value="">{fill(labels.panel.legalEntityFollow, { name: entityName(unitEntityId) })}</option>
        {legalEntities.list.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
      </Select>
      {concurrentEntityNames.length > 0 && (
        <span className="admin-emp-manager-note" data-testid="employees-panel-legalEntity-concurrent">
          {labels.panel.legalEntityConcurrent} {concurrentEntityNames.join(', ')}
        </span>
      )}
    </FormField>
  )}
  </>);

  const squadCell = Array.isArray(squadOptions) && (
    <SquadCell
      squads={squadOptions}
      assignments={Array.isArray(member.squads) ? member.squads : []}
      statusLabels={squadLabels || {}}
      closedLabel={(squadLabels || {}).closedCount}
    />
  );
  /* 읽기 — «스쿼드» 한 줄 · [조직도 스쿼드 뷰 ›]는 제목 옆 초록 글자 링크(PW-2895 시안 · 기획서도 링크) */
  const squadBlock = Array.isArray(squadOptions) && squadOptions.length > 0 && (reading ? (
    <>
      <div className="admin-emp-section-head">
        <SectionLabel>{labels.panel.squadSection}</SectionLabel>
        {onGoSquadView && (
          <Button className="admin-emp-detail-link" onClick={onGoSquadView} data-testid="employees-panel-squads-go">
            {labels.panel.squadGoView}<IconChevronRight size={14} />
          </Button>
        )}
      </div>
      <div className="admin-emp-detail-read-grid" data-testid="employees-panel-squads">
        <DetailReadField label={labels.panel.squadSection} full>{squadCell}</DetailReadField>
      </div>
    </>
  ) : (
    <>
      <SectionLabel>{labels.panel.squadSection}</SectionLabel>
      <div className="admin-emp-leader-of" data-testid="employees-panel-squads">
        <SquadCell
          squads={squadOptions}
          assignments={Array.isArray(member.squads) ? member.squads : []}
          statusLabels={squadLabels || {}}
          closedLabel={(squadLabels || {}).closedCount}
        />
        {onGoSquadView && (
          <button type="button" className="admin-emp-btn is-secondary is-sm"
            onClick={onGoSquadView}
            data-testid="employees-panel-squads-go">{labels.panel.squadGoView}<IconChevronRight size={14} /></button>
        )}
      </div>
    </>
  ));

  /* «로그인 보안» — 섹션은 늘 보인다(pivit-work PW-2320). 위에서부터 «2단계 인증» 줄 · 잠긴 동안에만 «로그인 잠금» 줄.
     머리의 `필수 대상 / 대상 아님` 배지는 앱이 판정을 내려 준다(`twoFactor.requiredLabel`). 해제 버튼은 두지 않는다(§3.9-G-5). */
  const loginLockBlock = inTab('person') && (member.twoFactor || member.loginLock || member.passwordReset) && (
    <>
      <SectionLabel>
        {labels.panel.loginSecuritySection || '로그인 보안'}
        {member.twoFactor && member.twoFactor.state === 'ready' && member.twoFactor.requiredLabel ? (
          <DpStatusBadge tone={member.twoFactor.required ? 'info' : 'neutral'} className="admin-emp-status admin-emp-login-sec-badge"
            data-testid="employees-panel-two-factor-required">{member.twoFactor.requiredLabel}</DpStatusBadge>
        ) : null}
      </SectionLabel>
      {member.twoFactor ? (
        <MemberTwoFactorRow key={`2fa-${member.id}`} memberId={member.id} twoFactor={member.twoFactor} labels={labels} onReset={onTwoFactorReset} />
      ) : null}
      {member.loginLock && member.loginLock.state === 'locked' ? (
        <div className="admin-emp-manager-readonly is-wrap" data-testid="employees-panel-login-lock">
          <span className="admin-emp-manager-name">{labels.panel.loginLockRow || '로그인 잠금'}</span>
          <DpStatusBadge tone="danger" className="admin-emp-status" data-testid="employees-panel-login-lock-badge">
            {member.loginLock.badge}
          </DpStatusBadge>
          <span className="admin-emp-manager-note">{member.loginLock.hint}</span>
        </div>
      ) : null}
      {member.loginLock && member.loginLock.state === 'error' ? (
        <span className="admin-emp-status-date-note is-error" role="alert" data-testid="employees-panel-login-lock-error">
          {member.loginLock.message}
        </span>
      ) : null}
      {/* pivit-work PW-3567 — «로그인 잠금» 줄(없으면 «2단계 인증» 줄) 아래 «비밀번호» 줄. 잠금 해제 버튼은 여전히 없다(§3.9-G-5) */}
      {member.passwordReset ? (
        <MemberPasswordResetRow key={`pw-${member.id}`} memberId={member.id} passwordReset={member.passwordReset} labels={labels} onSend={onPasswordResetMail} />
      ) : null}
      {/* pivit-work PW-3643 — 회사가 2단계 인증을 필수로 켰나 · 등록은 본인만. 문구는 앱이 만든다 */}
      {member.twoFactor && member.twoFactor.note ? (
        <p className="admin-emp-manager-note" data-testid="employees-panel-two-factor-note">{member.twoFactor.note}</p>
      ) : null}
    </>
  );

  const skillsBlock = inTab('person') && (<>
  <SectionLabel>{labels.panel.skillsSection}</SectionLabel>
  <div className="admin-emp-field-group" data-testid="employees-panel-personal-tags">
    {[
      ['expertise', 'expertise'],
      ['skillSet', 'skills'],
      ['currentWorks', 'currentWorks'],
    ].map(([labelKey, field]) => {
      const tags = Array.isArray(draft[field]) ? draft[field] : [];
      return (
        <div key={field} className="admin-emp-field">
          <div className="admin-emp-field-label">{labels.panel[labelKey]}</div>
          {archivedNow && field !== 'currentWorks' ? (
            <div>
              <ArchivedNote text={archivedLabels.note} testId={`employees-panel-archived-${field}`} />
            </div>
          ) : tags.length === 0 ? (
            <div className="admin-emp-manager-note" data-testid={`employees-panel-${field}-empty`}>
              {labels.panel.tagsEmpty}
            </div>
          ) : (
            <div className="admin-emp-tags" data-testid={`employees-panel-${field}`}>
              {tags.map((tag) => (
                <Chip key={tag}>
                  {tag}
                  <ToneBadge tone="warning" className="admin-pill admin-emp-tag-unapproved">
                    {labels.panel.tagUnapproved}
                  </ToneBadge>
                </Chip>
              ))}
            </div>
          )}
        </div>
      );
    })}
  </div>
  </>);

  /* 칸 묶음 하나 — 목록 렌더와 «인사 정보» 이름 칸(HrProfileInline 이 성 · 영어 닉네임을 끼움)이 함께 쓴다.
     `after[key]` 는 그 칸 바로 뒤에 붙일 칸(§3.2-D «탭별 칸» 인사 정보 순서 · PW-2797). */
  /* `lead` — 묶음 칸 맨 앞에 끼우는 칸(인사 정보 «기본 정보» 첫 줄 «프로필 사진 · 자기소개» · PW-2895 시안) */
  const renderGroup = (g, after = {}, lead = null) => {
    const fieldNode = (f) => {
      if (reading && !(seatedAt && SEAT_FIELD_KEYS.has(f.key))) {
        if (f.key === SERVICE_START_FIELD && !onLoadHrProfile) return null;
        return (
          <DetailReadField key={f.key} label={labels.panel[f.labelKey]} value={readValueOf(f)} testId={`employees-detail-read-${f.key}`}>
            {f.key === 'referrerId' ? referrerReadNode() : undefined}
          </DetailReadField>
        );
      }
      /* 책상 배치에 앉은 사람 — 자리 네 칸 자리에 읽기 전용 상자 하나(§3.2.5 · spec-company-assets §13-A-5) */
      if (seatedAt && SEAT_FIELD_KEYS.has(f.key)) {
        return f.key === 'workBuilding' ? (
          <SeatLockedBox
            key="seat-locked"
            member={member}
            seat={seatedAt}
            labels={labels.panel}
            typeOptions={seatFields?.typeOptions || []}
            onOpenSeat={memberAssets?.onOpenSeat}
          />
        ) : null;
      }
      if (isRestrictedField(f.key) && !isArchivedField(f.key)) {
        return (
          <FormField group key={f.key} className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel[f.labelKey]}>
            {restrictedNote(f.key)}
          </FormField>
        );
      }
      if (f.key === SERVICE_START_FIELD) {
        /* 기산일 (pivit-work PW-2418) — 값은 HR 정보에서 온다. HR 정보를 부를 수 없는 화면이면 칸을 두지 않고,
           불러오는 중·실패면 잠근다(모르는 값을 빈 칸으로 보여 «비우기»로 저장되지 않게). */
        if (!onLoadHrProfile) return null;
        const own = identityDraft?.[SERVICE_START_FIELD] ?? '';
        const recordLabels = labels.records || {};
        return (
          <FormField key={f.key} className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel[f.labelKey]}>
            <DateInput
              className="admin-emp-input"
              value={own}
              disabled={!canEdit || !identityReady}
              data-testid={`employees-panel-${f.key}`}
              onChange={(v) => setIdentityDraft((d) => ({ ...(d || {}), [SERVICE_START_FIELD]: v }))}
            />
            {identityReady && (
              <span className="admin-emp-manager-note" data-testid="employees-panel-serviceStartDate-hint">
                {serviceStartHintText(recordLabels, own, draft.hireDate)}
              </span>
            )}
            {identityReady && canEdit && isoDay(own) && (
              <div>
                <Button
                  variant="ghost"
                  size="sm"
                  data-testid="employees-panel-serviceStartDate-clear"
                  onClick={() => setIdentityDraft((d) => ({ ...(d || {}), [SERVICE_START_FIELD]: '' }))}
                >
                  {recordLabels.hrServiceStartClear || '비우기: 입사일 따르기'}
                </Button>
              </div>
            )}
          </FormField>
        );
      }
      if (isArchivedField(f.key)) {
        return (
          <FormField group key={f.key} className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel[f.labelKey]}>
            <ArchivedNote text={archivedLabels.note} testId={`employees-panel-archived-${f.key}`} />
          </FormField>
        );
      }
      const opts = f.kind === 'select' && !AXIS_LEVEL_OF[f.key] ? optionsFor(f) : null;
      const axisLevel = AXIS_LEVEL_OF[f.key];
      return (
        <FormField
          key={f.key}
          className="admin-emp-field"
          labelClassName="admin-emp-field-label"
          label={labels.panel[f.labelKey]}
          /* 서버가 이 칸을 짚어 거절한 사유 (PW-727) — 칸 바로 아래에 뜨고 칸과 이어진다
             (PW-1012). 스크롤은 위 효과가 이 testid 로 찾아간다. */
          error={fieldIssues?.[f.key] || (f.key === 'hireDate' && lastDayShown && lastDayClash === 'hireDate' ? labels.records?.hrLastWorkingDateBeforeHire || '마지막 출근일은 입사일보다 앞설 수 없습니다' : null) || (saveError && saveError.fields.includes(f.key) ? saveError.message : null)}
          errorTestId={`employees-panel-error-${f.key}`}
        >
          {axisLevel === 'family' && unregisteredPair && (
            <span
              className="admin-emp-manager-note admin-emp-axis-notice is-warn"
              role="status"
              data-testid="employees-panel-axis-unregistered"
            >
              {fill(labels.panel.axisUnregisteredPair, { pair: unregisteredPair })}
            </span>
          )}
          {axisLevel ? (
            /* 🔴 고를 값이 0개여도 자유 입력 칸으로 바꾸지 않는다 — 적어 넣은 값은
               저장에서 거절된다(PW-748). 사유 + [조직 설정 →] 를 그린다. */
            <JobAxisSelect
              candidates={axisCandidates(axisLevel)}
              inactive={inactiveOf(f.key)}
              familyLabel={familyLabel}
              level={axisLevel}
              values={axisValues}
              jobAxis={axis}
              labels={labels.panel}
              onPick={pickAxis}
              onOpenFieldOptions={onOpenFieldOptions}
              className="admin-emp-input"
              disabled={!canEdit}
              testId={`employees-panel-${f.key}`}
            />
          ) : f.kind === 'choice' ? (
            /* 고정 선택지 `{ value, label }` — 자리 유형 4종(PW-2600). 화면엔 라벨만, 코드값은 내보내지 않는다 */
            <Select
              className="admin-emp-input"
              value={draft[f.key] || ''}
              disabled={!canEdit}
              data-testid={`employees-panel-${f.key}`}
              onChange={(e) => (f.key === 'seatType' ? pickSeatType(e.target.value) : set(f.key, e.target.value))}
            >
              <option value="">{labels.panel.none}</option>
              {optionsFor(f).map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </Select>
          ) : f.kind === 'person' ? (<>
            <Select
              className="admin-emp-input"
              value={draft[f.key] || ''}
              disabled={!canEdit || (f.key === 'referrerId' && referrerOptionsFailed)}
              data-testid={`employees-panel-${f.key}`}
              onChange={(e) => set(f.key, e.target.value)}
            >
              {/* 내부 추천인의 빈 선택지는 «없음»(admin-spec §3.2.2 «칸» · pivit-work PW-3618) — 담당 HRBP 는 종전 «미지정» */}
              <option value="">{f.key === 'referrerId' ? labels.panel.referrerNone ?? labels.panel.none : labels.panel.none}</option>
              {optionsFor(f).map((o) => (
                <option key={o.value} value={o.value} disabled={!!o.disabled}>{o.label}</option>
              ))}
            </Select>
            {/* 내부 추천인 — 칸 아래 안내 · 후보를 못 불러오면 잠그고 [다시 시도] (pivit-work PW-3618 · 상세 정책 E27).
                다른 칸의 저장은 막지 않는다. */}
            {f.key === 'referrerId' && (referrerOptionsFailed ? (
              <span className="admin-emp-manager-note" role="status" data-testid="employees-panel-referrerId-loadError">
                {labels.panel.referrerLoadError}{' '}
                <Button variant="ghost" size="sm" onClick={onRetryReferrerOptions} data-testid="employees-panel-referrerId-retry">
                  {labels.panel.referrerRetry}
                </Button>
              </span>
            ) : (
              <span className="admin-emp-manager-note" data-testid="employees-panel-referrerId-hint">{labels.panel.referrerHint}</span>
            ))}
          </>) : f.kind === 'select' && opts.length > 0 ? (
            <Select
              className="admin-emp-input"
              value={draft[f.key] || ''}
              disabled={!canEdit}
              data-testid={`employees-panel-${f.key}`}
              /* 고용형태는 계약 칸 · 퇴사일을 함께 다룬다(pivit-work PW-3194 · §3.2.2 «고용형태가 바뀔 때») */
              onChange={(e) => (f.key === 'employmentType' ? pickEmploymentType(e.target.value) : set(f.key, e.target.value))}
            >
              <option value="">{labels.panel.none}</option>
              {/* 저장된 값이 카탈로그에서 사라졌어도 선택지에 남긴다 —
                  없으면 select 가 «미지정» 으로 보여, 다른 칸만 고쳐
                  저장해도 멀쩡한 값이 지워진다. */}
              {(opts.includes(draft[f.key]) || !draft[f.key]
                ? opts
                : [draft[f.key], ...opts]
              ).map((o) => (
                <option key={o} value={o}>
                  {/* 화면엔 탭에서 바꾼 이름, 저장은 저장값 그대로(pivit-work 정책서 E9) */}
                  {!opts.includes(o) && inactiveOf(f.key).includes(o)
                    ? `${axisValueLabel(valueLabels, f.key, o)} ${labels.panel.inactiveSuffix}`
                    : axisValueLabel(valueLabels, f.key, o)}
                </option>
              ))}
            </Select>
          ) : f.kind === 'select' ? (
            /* 🔴 고를 값이 0개여도 자유 입력 칸으로 바꾸지 않는다(§3.5 「빈 드롭다운 금지」) —
               적어 넣은 값은 회사가 등록한 값이 아니다. 지금 값이 있으면 그 값만 남기고,
               사유 + [조직 설정 →] 를 보인다. 고정 4종 고용형태는 조직 설정에서 늘릴 수 없어 버튼이 없다. */
            <span className="admin-emp-axis-empty" data-testid={`employees-panel-${f.key}-empty`}>
              {draft[f.key] && (
                <Select
                  className="admin-emp-input"
                  value={draft[f.key]}
                  disabled={!canEdit}
                  data-testid={`employees-panel-${f.key}`}
                  onChange={(e) => set(f.key, e.target.value)}
                >
                  <option value="">{labels.panel.none}</option>
                  <option value={draft[f.key]}>
                    {inactiveOf(f.key).includes(draft[f.key]) ? `${draft[f.key]} ${labels.panel.inactiveSuffix}` : draft[f.key]}
                  </option>
                </Select>
              )}
              <span className="admin-emp-manager-note">{labels.panel.optionsEmpty}</span>
              {onOpenFieldOptions && f.key !== 'employmentType' && (
                <button
                  type="button"
                  className="admin-emp-btn is-ghost is-sm"
                  /* 어느 칸의 버튼인지 넘긴다 — 근무지 칸은 앱이 회사 설정 «근무지» 탭으로 보낸다(pivit-work PW-3346) */
                  onClick={() => onOpenFieldOptions(f.key)}
                  data-testid={`employees-panel-${f.key}-go-field-options`}
                >
                  {labels.panel.axisGoFieldOptions}
                  <IconChevronRight size={14} />
                </button>
              )}
            </span>
          ) : f.kind === 'date' ? (
            /* 🔴 날짜는 브라우저 기본 날짜 칸(`type="date"`)으로 그리지 않는다 —
               그 칸의 표시 형식은 브라우저 언어가 정해서, 앱이 한국어여도 영어
               크롬에서 「mm/dd/yyyy」 로 보인다. 같은 창의 재직 상태 날짜 칸과
               같은 `DateInput` 을 쓴다 (PW-793). */
            <DateInput
              className="admin-emp-input"
              value={(draft[f.key] || '').slice(0, 10)}
              disabled={!canEdit}
              data-testid={`employees-panel-${f.key}`}
              onChange={(v) => set(f.key, v)}
            />
          ) : (
            <TextInput
              className="admin-emp-input"
              type={f.kind === 'number' ? 'number' : 'text'}
              value={draft[f.key] ?? ''}
              /* 자유석 · 원격이면 책상 칸을 잠근다 — 값은 유형을 고르는 순간 비웠다(PW-2600 · §3.2.5) */
              disabled={!canEdit || (f.key === 'workDesk' && deskRefused)}
              maxLength={f.maxLength}
              placeholder={f.placeholderKey ? labels.panel[f.placeholderKey] : undefined}
              data-testid={`employees-panel-${f.key}`}
              onChange={(e) => set(f.key, f.maxLength ? e.target.value.slice(0, f.maxLength) : e.target.value)}
            />
          )}
          {f.note && <span className="admin-emp-manager-note">{labels.panel[f.note]}</span>}
          {f.key === 'jobLevel' && firstLevelFill && (
            /* 같은 창 직군 칸 «미등록 조합» 경고와 같은 모양 */
            <span className="admin-emp-manager-note admin-emp-axis-notice is-warn" role="status" data-testid="employees-panel-first-level-fill">
              {labels.panel.appointment.firstLevelFill}
            </span>
          )}
          {f.key === 'workDesk' && seatFields && (deskRefused || seatFields.isRoom?.(draft.seatType)) && (
            <span className="admin-emp-manager-note" data-testid="employees-panel-workDesk-hint">
              {deskRefused ? labels.panel.seatDeskRefused : labels.panel.seatRoomHint}
            </span>
          )}
          {/* 표시 한 줄 미리 보기 — 조직도 퍼블릭 카드에 늘 보인다. 한 줄이 없으면 그리지 않는다(spec-company-assets §1-2) */}
          {f.key === 'workDesk' && seatPreview && (
            <span className="admin-emp-manager-note" data-testid="employees-panel-seat-preview">
              {fill(labels.panel.seatPreview, { line: seatPreview })}
            </span>
          )}
          {axisLevel && axisNotice && axisNotice.field === axisLevel && (
            <span
              className={`admin-emp-manager-note admin-emp-axis-notice${/Reset|Ambiguous/.test(axisNotice.kind) ? ' is-warn' : ''}`}
              role="status"
              data-testid="employees-panel-axis-notice"
            >
              {jobAxisNoticeText(axisNotice, labels.panel)}
            </span>
          )}
        </FormField>
      );
    };
    const shown = g.fields.filter(fieldOn);
    if (shown.length === 0) return null;
    return (
      <div key={g.id}>
        {!g.noLabel && <SectionLabel>{labels.panel[g.labelKey] || (g.id === 'employ' ? detailL.employSection : '')}</SectionLabel>}
        <div className={reading ? 'admin-emp-detail-read-grid' : 'admin-emp-field-group'}>
          {lead}
          {shown.flatMap((f) => [fieldNode(f), after[f.key] ? <Fragment key={`${f.key}-after`}>{after[f.key]}</Fragment> : null])}
        </div>
      </div>
    );
  };

  /* «고용 정보» 계약 칸 셋 · 고용형태 아래 안내 (pivit-work PW-3194 · admin-spec §3.2.2 «PW-3190 · PW-3194»).
     모양은 같은 묶음의 기산일 칸 그대로 — 날짜 칸(DateInput) · 칸 아래 안내(admin-emp-manager-note) · 앰버 줄(axis notice is-warn) · ghost 작은 버튼 */
  const contractParts = () => {
    if (!page || !onLoadHrProfile) return {};
    const CL = { ...CONTRACT_DEFAULT_LABELS, ...(labels.panel.contract || {}) };
    const editing = Boolean(page.editing) && canEdit;
    const warn = (testId, text, extra = null) => (
      <span key={testId} className="admin-emp-manager-note admin-emp-axis-notice is-warn" role="status" data-testid={testId}>
        {text}
        {extra}
      </span>
    );
    const smallBtn = (testId, text, onClick, pressed) => (
      <div key={testId}>
        <Button variant="ghost" size="sm" data-testid={testId} aria-pressed={pressed} onClick={onClick}>{text}</Button>
      </div>
    );
    const out = {};
    /* 계약직 · 인턴에서 나가는 동안 — 퇴사일을 비웠는지 · 남았는지(«고용형태가 바뀔 때») */
    if (editing && contractWas && !contractNow && member.employmentStatus !== 'terminated' && (ymdOf(savedTermination) || contractTerm)) {
      out.employmentType = offboardingScheduled
        ? warn('employees-panel-contract-type-note', fill(CL.typeLeaveScheduled, { date: dayInText(contractTerm) }))
        : contractTerm
          ? warn('employees-panel-contract-type-note', fill(CL.typeLeaveRemains, { date: dayInText(contractTerm) }))
          : (<Fragment key="type-note">
              {warn('employees-panel-contract-type-note', fill(CL.typeLeaveCleared, { date: dayInText(ymdOf(savedTermination)) }))}
              {smallBtn('employees-panel-contract-restore-resign', CL.typeLeaveRestore, () => set('terminationDate', savedTermination))}
            </Fragment>);
    }
    if (!contractShown) return out;
    const overTwo = !contractRangeError && contractOverTwoYears(contractStart, contractEnd);
    const overTwoNote = overTwo && warn('employees-panel-contract-over-two-years', fill(CL.overTwoYears, { start: dayInText(contractStart), end: dayInText(contractEnd) }));
    const pendingKind = contractSavedEnd && contractEnd !== contractSavedEnd ? contractChangeKind(contractSavedEnd, contractEnd) : null;
    const history = (
      <ContractHistoryLines
        key={`${member.id}-${contractSavedEnd}`}
        memberId={member.id}
        load={onLoadPersonalHistory}
        L={CL}
        pending={editing && pendingKind ? fill(CL.historyPending, {
          before: contractSavedEnd, after: contractEnd || CL.historyCleared, kind: CL.kinds?.[pendingKind] || pendingKind,
        }) : null}
      />
    );
    if (archivedNow) {
      out[referrerHidden ? 'hrbpId' : 'referrerId'] = [['start', CL.startLabel], ['end', CL.endLabel], ['history', CL.historyLabel]].map(([k, label]) => (
        <FormField group key={`contract-${k}`} className="admin-emp-field" labelClassName="admin-emp-field-label" label={label}>
          <ArchivedNote text={archivedLabels.note} testId={`employees-panel-archived-contract-${k}`} />
        </FormField>
      ));
      return out;
    }
    if (!editing) {
      const startText = contractOwnStart
        || (contractBasis.date ? fill(contractBasis.from === 'typeStart' ? CL.startReadTypeStart : CL.startReadHire, { date: contractBasis.date }) : '');
      out[referrerHidden ? 'hrbpId' : 'referrerId'] = (
        <Fragment key="contract-read">
          <DetailReadField label={CL.startLabel} value={identityReady ? startText : ''} testId="employees-detail-read-contractStartDate" />
          <DetailReadField label={CL.endLabel} testId="employees-detail-read-contractEndDate" value={contractEnd}>
            {contractEnd && overTwo ? (<>{contractEnd}{overTwoNote}</>) : undefined}
          </DetailReadField>
          <DetailReadField label={CL.historyLabel} full testId="employees-detail-read-contractHistory">{history}</DetailReadField>
        </Fragment>
      );
      return out;
    }
    const busy = !identityReady;
    const startHint = contractOwnStart ? ''
      : contractBasis.date
        ? fill(contractBasis.from === 'typeStart' ? CL.startFollowsTypeStart : CL.startFollowsHire, { date: dayInText(contractBasis.date) })
        : CL.startFollowsNone;
    const notes = [];
    const changed = contractEnd !== contractSavedEnd;
    const savedTerm = ymdOf(savedTermination);
    if (!contractRangeError && changed && !contractLocked && contractTerm !== savedTerm) {
      notes.push(warn('employees-panel-contract-resign-follow', !contractTerm
        ? fill(CL.resignClear, { date: dayInText(savedTerm) })
        : savedTerm
          ? fill(CL.resignChange, { before: dayInText(savedTerm), after: dayInText(contractTerm) })
          : fill(CL.resignFill, { date: dayInText(contractTerm) })));
    }
    if (contractEnd && !contractTerm && !contractLocked && contractNext <= todayYmd) {
      notes.push(warn('employees-panel-contract-resign-past', CL.resignPast));
    }
    if (contractEnd && member.adminGuard?.terminationDate) {
      notes.push(<span key="guard" className="admin-emp-manager-note" data-testid="employees-panel-contract-resign-guarded">{CL.resignGuarded}</span>);
    }
    if (contractEnd && offboardingScheduled && contractTerm !== contractNext) {
      notes.push(warn('employees-panel-contract-resign-scheduled', fill(CL.resignScheduled, { date: dayInText(contractTerm) })));
    }
    if (!contractRangeError && contractEnd && contractTerm && !contractLocked && contractTerm !== contractNext) {
      notes.push(warn(
        'employees-panel-contract-resign-mismatch',
        contractExtendAsk ? fill(CL.extendAsk, { date: dayInText(contractTerm) }) : fill(CL.resignMismatch, { term: dayInText(contractTerm), next: dayInText(contractNext) }),
      ));
      if (contractNext > todayYmd) {
        notes.push(smallBtn('employees-panel-contract-resign-set-next', fill(CL.resignSetNext, { date: dayInText(contractNext) }), () => set('terminationDate', contractNext)));
      }
      if (contractExtendAsk) {
        notes.push(smallBtn(
          'employees-panel-contract-resign-keep',
          contractExtendMissing ? CL.resignKeep : CL.resignKept,
          () => setContractKeep(`${contractEnd}|${contractTerm}`),
          !contractExtendMissing,
        ));
      }
    }
    const endError = contractRangeError
      ? fill(CL.endBeforeStart, { date: dayInText(contractStart) })
      : saveError && saveError.fields.includes('contractEndDate') ? saveError.message : null;
    out[referrerHidden ? 'hrbpId' : 'referrerId'] = (
      <Fragment key="contract-edit">
        <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={CL.startLabel}>
          <DateInput
            className="admin-emp-input"
            value={identityDraft?.contractStartDate ?? ''}
            disabled={busy}
            data-testid="employees-panel-contractStartDate"
            onChange={(v) => setIdentityDraft((d) => ({ ...(d || {}), contractStartDate: v }))}
          />
          {!busy && startHint && <span className="admin-emp-manager-note" data-testid="employees-panel-contractStartDate-hint">{startHint}</span>}
          {!busy && contractOwnStart && smallBtn(
            'employees-panel-contractStartDate-clear',
            contractBasis.from === 'typeStart' && contractBasis.date ? CL.startClearTypeStart : CL.startClearHire,
            () => setIdentityDraft((d) => ({ ...(d || {}), contractStartDate: '' })),
          )}
        </FormField>
        <FormField
          className="admin-emp-field"
          labelClassName="admin-emp-field-label"
          label={CL.endLabel}
          error={endError}
          errorTestId="employees-panel-error-contractEndDate"
        >
          <DateInput
            className="admin-emp-input"
            value={identityDraft?.contractEndDate ?? ''}
            disabled={busy}
            data-testid="employees-panel-contractEndDate"
            onChange={setContractEnd}
          />
          {!busy && <span className="admin-emp-manager-note" data-testid="employees-panel-contractEndDate-hint">{leaveAddon ? CL.endHintLeave : CL.endHint}</span>}
          {overTwoNote}
          {notes}
        </FormField>
        <FormField group className="admin-emp-field" labelClassName="admin-emp-field-label" label={CL.historyLabel}>
          {history}
        </FormField>
      </Fragment>
    );
    return out;
  };
  if (contractShown) shownFieldKeys.add('contractEndDate');

  const frame = (children) => (page ? (
    <div ref={panelRef} className={`admin-emp-detail${page.editing ? ' is-editing' : ''}`} data-testid="employees-detail-page">{children}</div>
  ) : (
    <SidePanelShell ref={panelRef} className="admin-emp-panel" onClose={onClose} closeOnEscape testId="employees-edit-panel">{children}</SidePanelShell>
  ));
  const detailL = labels.detail || {};
  /* 프로필 사진 · 자기소개 — 본인이 내 프로필에서 넣는 값이라 읽기 · 수정 모두 보기만 한다
     (admin-spec §3.2-D «탭별 칸» 인사 정보 첫 칸 · PW-2797). 이름 칸 묶음이 있으면 그 첫 줄(PW-2895 시안) */
  const bioField = page && (
            <DetailReadField label={detailL.photoBio || '프로필 사진 · 자기소개'} full testId="employees-detail-photo-bio">
              <span className="admin-emp-manager-readonly is-wrap">
                {renderAvatar ? renderAvatar(member, 44) : <AvatarFallback row={member} size={44} />}
                {archivedNow
                  ? <ArchivedNote text={archivedLabels.note} testId="employees-detail-archived-bio" />
                  : bioText
                  ? <span className="msc-pair-value" data-testid="employees-detail-bio">{bioText}</span>
                  : <span className="admin-emp-manager-note" data-testid="employees-detail-bio">{detailL.bioEmpty || '자기소개 미입력'}</span>}
              </span>
            </DetailReadField>
  );
  // «변경 이력»은 불러올 길이 있을 때만 — 오른쪽 창(아래 `!page && onLoadPersonalHistory`)과 같게(pivit-work PW-3286 역할 보유자에게는 열지 않음)
  const pageTabs = page
    ? DETAIL_TABS.filter((t) => (t !== 'comp' || page.canViewComp) && (t !== 'history' || !!onLoadPersonalHistory))
    : [];
  const deptText = page
    ? `${primaryEntry?.name || legacyDeptOf(member) || directLabelOf(member) || labels.panel.orgNone}${selectedIds.length > 1 ? ` ${String(detailL.concurrentMore || '외 {count}').split('{count}').join(String(selectedIds.length - 1))}` : ''}`
    : '';
  const dutyText = page && member.jobDuty ? axisValueLabel(valueLabels, 'jobDuty', member.jobDuty) : '';
  const pageLoadFailed = Boolean(page) && identityState === 'error';
  const pageLoading = Boolean(page) && identityState === 'loading';
  const savebar = (node) => (page ? (page.editing ? <div className="admin-emp-detail-savebar" data-testid="employees-detail-savebar">{node}</div> : null) : node);

  return frame(
    <>
        {page ? (
          <DetailPageHead
            member={member}
            labels={labels}
            renderAvatar={renderAvatar}
            deptText={deptText}
            dutyText={dutyText}
            page={{ ...page, loadFailed: pageLoadFailed || pageLoading }}
            busy={saving}
            canEdit={canEdit}
            onMove={guardMove}
          />
        ) : (
        <div className="admin-emp-panel-header">
          <div className="admin-emp-panel-id">
            {renderAvatar ? renderAvatar(draft, 36) : <AvatarFallback row={draft} size={36} />}
            <div>
              <div className="admin-emp-panel-name">{draft.displayName || draft.name}</div>
              <div className="admin-emp-panel-email">{draft.email}</div>
              {/* «재직 구간» 줄 (PW-1355 · admin-spec §3.2 · 퇴사 처리 §5-G) — 퇴사 시점과 재입사 시점을 갈라 보인다.
                  문장은 부르는 쪽이 발령 이력으로 만들어 넘긴다(`member.employmentPeriodsNote`). 없으면 줄이 없다. */}
              {member?.employmentPeriodsNote && (
                <div className="admin-emp-panel-email" data-testid="employees-panel-periods">{member.employmentPeriodsNote}</div>
              )}
              {/* 패널에는 상태 배지 자리가 없다(재직 상태는 아래 라디오다). 그래서 보조 배지는
                  이름 밑에 둔다 — 라디오 옆에 두면 스크롤을 내려야 보인다 (PW-939). 값은
                  편집 중 초안이 아니라 목록 행(`member`)의 것이다: 마지막 출근일은 이 패널이
                  아니라 인사 기록 창에서 저장된다. */}
              {member?.retirementNotice && (
                <div className="admin-emp-panel-badges">
                  <RetirementBadge notice={member.retirementNotice} />
                </div>
              )}
            </div>
          </div>
          <button type="button" className="admin-emp-panel-close" onClick={onClose} aria-label={labels.panel.close}><IconX size={16} /></button>
        </div>
        )}
        {/* «임시저장한 발령안이 있어요» 줄 (PW-2349 · §6-4) — 호출부가 그린다. */}
        {draftNotice && <div data-testid="employees-panel-draft-notice">{draftNotice}</div>}

        {/* 탭 바 — 본문 스크롤 «밖» 이라 아래로 내려도 고정이다.
            건수 배지를 달지 않는다: 이력이 많은 것은 문제 신호가 아니라 오래 다닌
            사람이라는 뜻이라 주의를 끌 이유가 없다. */}
        {page && (
          /* 탭 6개 — 구성원 설정 탭 줄과 같은 부품 · 건수 배지 없음(§3.2-D «탭 6개»). 저장 중에는 옮기지 않는다(정책서 §6). */
          <div className="tl-tabs-row adm-tabs-row" data-testid="employees-detail-tabs">
            <Tabs
              items={pageTabs.map((t) => ({
                value: t,
                label: (detailL.tabs || {})[t] || t,
                testId: `employees-detail-tab-${t}`,
                disabled: saving,
              }))}
              value={page.tab}
              onChange={(t) => {
                if (t === page.tab || saving) return;
                /* [수정] 중 탭을 옮기면 패널이 새로 붙는다 — 탭 옮김은 «읽기»라(정책서 §4) [취소]처럼 지금 값을 넘긴다(pivit-work PW-2924) */
                guardMove(() => { if (page.editing) handOffLive(); page.onTab(t); });
              }}
            />
          </div>
        )}
        {!page && onLoadPersonalHistory && (
          <div className="tl-tabs-row adm-tabs-row is-panel" data-testid="employees-panel-tabs">
            {/* 줄이 양 끝으로 벌리므로 «?»는 탭과 한 묶음에 넣어 «변경 이력» 바로 뒤에 붙인다(목록 탭 줄과 같다).
                «?»가 없으면 묶음 상자가 줄 배치에 끼지 않게 contents 로 둔다 — 지금과 같다. */}
            <div className={historyHelp ? 'tvh-help-group' : undefined} style={historyHelp ? undefined : { display: 'contents' }}>
              <Tabs
                items={[
                  { value: 'info', label: labels.panel.tabInfo, testId: 'employees-panel-tab-info' },
                  { value: 'history', label: labels.panel.tabHistory, testId: 'employees-panel-tab-history' },
                ]}
                value={panelTab}
                onChange={(id) => {
                  setPanelTab(id);
                  if (id === 'history' && historyState.status === 'idle') {
                    setHistoryState({ status: 'loading', page: null });
                  }
                }}
              />
              {historyHelp}
            </div>
          </div>
        )}

        <div className={page ? 'admin-emp-detail-body' : 'admin-emp-panel-body'}>
          {pageLoadFailed ? (
            /* 불러오지 못하면 본문 자리에 문구 + [다시 시도] — 머리의 이전/다음 · [목록으로]는 그대로 쓴다(§3.2-D «늦거나 실패할 때») */
            <div className="admin-emp-manager-readonly is-wrap" role="alert" data-testid="employees-detail-load-failed">
              <span className="admin-emp-manager-note">{detailL.loadFailed || '구성원 정보를 불러오지 못했어요'}</span>
              <Button className="admin-emp-btn is-ghost is-sm" onClick={() => setIdentityState('loading')} data-testid="employees-detail-retry">
                {detailL.retry || '다시 시도'}
              </Button>
            </div>
          ) : pageLoading && page.tab !== 'history' ? (
            <div data-testid="employees-detail-loading"><SkeletonList count={4} height={52} /></div>
          ) : (page ? page.tab === 'history' : panelTab === 'history') ? (
            <PersonalHistoryList
              asTable={Boolean(page)}
              state={historyState}
              labels={labels}
              onRetry={() => setHistoryState({ status: 'loading', page: null })}
              field={historyField}
              onFieldChange={changeHistoryField}
              onLoadMore={loadMoreHistory}
              moreLoading={historyMoreLoading}
              moreFailed={historyMoreFailed}
            />
          ) : (
          <>
          {/* 칸은 `PANEL_FIELD_GROUPS` 한 곳에서 온다 — 렌더와 저장 판정이 같은
              목록을 봐야 「화면엔 있는데 저장이 안 되는 칸」이 안 생긴다(PW-576). */}
          {/* 프로필 사진 · 자기소개 — 본인이 내 프로필에서 넣는 값이라 읽기 · 수정 모두 보기만 한다
              (admin-spec §3.2-D «탭별 칸» 인사 정보 첫 칸 · 화면 admin-app.jsx «프로필 사진 · 자기소개» · PW-2797) */}
          {page && inTab('person') && !inlineNames && bioField}
          {/* 조직 정보 — 표 순서 «소속(겸직) · 스쿼드 / 인사 분류 / 조직 위치 / 매니저»(§3.2-D «탭별 칸») */}
          {page && inTab('org') && (<>{orgAssignBlock}{squadBlock}</>)}
          {(page ? PAGE_FIELD_GROUPS.filter((g) => inTab(g.tab) && g !== PAGE_EMPLOY_GROUP && !(inlineNames && g.id === 'basic')) : PANEL_FIELD_GROUPS).map((g) => renderGroup(g))}

          {/* «지급된 자산» — 근무지 묶음 바로 아래(자리와 함께 보는 정보 · admin-spec §3.2.13 · pivit-work PW-2600) */}
          {inTab('work') && memberAssets && (
            <MemberAssetsSection
              state={shownSection(assetsState)}
              labels={labels.panel.assets}
              resigned={member.employmentStatus === 'terminated'}
              onRetry={reloadAssets}
              onOpenAsset={memberAssets.onOpenAsset}
              onIssue={memberAssets.onIssue ? () => memberAssets.onIssue(member, reloadAssets) : undefined}
              buttonInHead={reading}
            />
          )}

          {/* 권한 — 시트의 «권한» 열이 여기로 왔다(PW-576). 조직장 지정에 따른 자동
              승격은 서버가 하고(L10), 이 칸은 그 값을 직접 고치는 자리다. */}
          {!inlineNames && roleBlock}

          {inTab('org') && (<>
          {!page && orgAssignBlock}

          {(onOpenCeo || (leaderUnitIds && leaderUnitIds.length > 0)) && (
            <>
              <SectionLabel>
                {labels.panel.orgPosition}
                {positionHelp}
              </SectionLabel>
              {onOpenCeo && reading && (
                /* 읽기에서는 지정 여부만 — 켜고 끄는 스위치는 [수정] 중에만(§3.2-D «읽기») */
                <div className="admin-emp-detail-read-grid">
                  <DetailReadField
                    label={labels.panel.ceoToggle}
                    value={member.isCeo ? (labels.detail || {}).ceoOn || '대표로 지정됨' : ''}
                    testId="employees-detail-read-ceo"
                  />
                </div>
              )}
              {onOpenCeo && !reading && (
              <div className="admin-emp-ceo-row">
                <div className="admin-emp-ceo-text">
                  <span className="admin-emp-manager-name">{labels.panel.ceoToggle}</span>
                  <span className="admin-emp-manager-note">{labels.panel.ceoToggleHint}</span>
                </div>
                {/* 값은 저장된 상태(member) 그대로 — 지정·해제는 패널 [저장]과 따로 확인 창에서 끝난다. */}
                <Switch
                  checked={Boolean(member.isCeo)}
                  onChange={(next) => onOpenCeo(next ? 'assign' : 'release')}
                  label={labels.panel.ceoToggle}
                  data-testid="employees-panel-ceo-toggle"
                />
              </div>
              )}
              {/* 이 사람이 조직장인 조직 — 읽기 전용이다. 지정·해제 자리는 조직이 맥락인
                  조직단위 설정이라(admin-spec §3.6-B-1) 그리로 보낸다. 겸직 조직장은 전부 나열한다. */}
              {leaderUnitIds && leaderUnitIds.length > 0 && (
                <div className="admin-emp-leader-of" data-testid="employees-panel-leader-of">
                  {leaderUnitIds.map((unitId) => (
                    <div key={unitId} className="admin-emp-leader-of-row" data-testid={`employees-panel-leader-of-${unitId}`}>
                      <span className="admin-emp-manager-note">{labels.panel.leaderOf}:</span>
                      <OrgPathLabel
                        entry={findOrgEntry(orgTree, unitId)}
                        fallback={(orgUnits || []).find((u) => String(u.id) === String(unitId))?.name ?? ''}
                        muted="var(--text-secondary)"
                        color="inherit"
                      />
                    </div>
                  ))}
                  {onGoOrgUnit && (
                    <Tooltip content={goOrgUnitsBlockedTip || undefined}>
                      <button type="button" className="admin-emp-btn is-secondary is-sm"
                        disabled={Boolean(goOrgUnitsBlockedTip)}
                        onClick={() => onGoOrgUnit(leaderUnitIds[0])}
                        data-testid="employees-panel-leader-of-go">{labels.panel.leaderGoOrgUnits}</button>
                    </Tooltip>
                  )}
                </div>
              )}
            </>
          )}

          {!page && squadBlock}

          <SectionLabel>{labels.panel.managerSection}</SectionLabel>
          {reading ? (
            /* 읽기 — «매니저» 한 줄: 사진 동그라미 + 이름(PW-2895 시안 · 앱 공용 Avatar) */
            <div className="admin-emp-detail-read-grid" data-testid="employees-panel-manager">
              <DetailReadField label={labels.panel.managerSection} full>
                {member.isCeo ? (
                  <span className="admin-emp-manager-note" data-testid="employees-panel-manager-ceo">{labels.listManagerFilter.ceoTop}</span>
                ) : draft.managerName ? (
                  <span className="admin-emp-detail-person">
                    <span className="admin-emp-detail-avatar">
                      {managerRow && renderAvatar ? renderAvatar(managerRow, 28) : <AvatarFallback row={managerRow || { name: draft.managerName }} size={28} />}
                    </span>
                    <span className="admin-emp-manager-name">{draft.managerName}</span>
                  </span>
                ) : null}
              </DetailReadField>
            </div>
          ) : (<>
          {/* 안내문이 길어 이름 자리를 밀면 이름이 한 글자씩 세로로 꺾였다 — 줄을 넘기게 두고 이름은 줄지 않는다 (pivit-work PW-2693). */}
          <div className="admin-emp-manager-readonly is-wrap is-manager" data-testid="employees-panel-manager">
            {member.isCeo ? (
              /* 대표는 상급자를 가질 수 없다 — 매니저 칸이 이 문구로 바뀐다(admin-spec §3.2 조직 위치). */
              <span className="admin-emp-manager-note" data-testid="employees-panel-manager-ceo">
                {labels.listManagerFilter.ceoTop}
              </span>
            ) : (
              <>
                <span className="admin-emp-manager-name">{draft.managerName || ''}</span>
                {/* 매니저(개인 상급자) 배정 자리는 미배정 탭이다 — 두 곳에 두면 규칙이 갈린다. */}
                {/* 상세 페이지 읽기에서는 안내를 감춘다 — 읽기는 값만(§3.2-D «읽기» · PW-2797) */}
                {!reading && <span className="admin-emp-manager-note">{labels.panel.managerWhere}</span>}
              </>
            )}
          </div>
          </>)}
          </>)}

          {/* 로그인 보안 — 섹션은 늘 보인다: «2단계 인증» 줄 + 잠긴 동안에만 «로그인 잠금» 줄(잠기지 않음은 쓰지 않는다).
              해제 버튼은 두지 않는다(admin-spec §3.2.12 · §3.9-G-5 · pivit-work PW-2286 · PW-2320). 줄 모양은 바로 위 «매니저» 읽기 전용 줄을 그대로 쓴다. */}
          {!inlineNames && loginLockBlock}

          {inTab('work') && (<>
          <SectionLabel>{labels.panel.statusSection}</SectionLabel>
          {reading || employmentClosed ? (
            <div className="admin-emp-detail-read-grid" data-testid="employees-detail-read-status">
              <DetailReadField label={labels.panel.statusSection} value={isRestrictedField('employmentStatus') ? restrictedNote('employmentStatus') : labels.status[draft.employmentStatus] || ''} testId="employees-detail-read-employmentStatus" />
              {dateFields.map((f) => (
                <DetailReadField key={f.field} label={labels.panel[f.label]} value={employmentClosed ? restrictedNote(f.field) : dateValue(f)} testId={`employees-detail-read-${f.field}`} />
              ))}
              {showLeaveReason && !employmentClosed && (
                <DetailReadField
                  label={labels.panel.leaveReason}
                  value={identityDraft?.leaveOfAbsenceReason ? labels.panel.leaveReasons?.[identityDraft.leaveOfAbsenceReason] || '' : ''}
                  testId="employees-detail-read-leaveReason"
                />
              )}
              <DetailReadField label={labels.panel.resignedAt} value={employmentClosed ? restrictedNote('terminationDate') : dateValue(TERMINATION_DATE_FIELD)} testId="employees-detail-read-terminationDate" />
            </div>
          ) : (<>
          <StatusRadios
            order={statusOrder}
            value={draft.employmentStatus}
            onPick={pickStatus}
            name={`employmentStatus-${member.id}`}
            disabled={!canEdit}
            disabledKeys={terminatedLocked ? ['terminated'] : []}
            labels={labels}
            ariaLabel={labels.panel.statusSection}
            testIdOf={(key) => `employees-panel-status-${key}`}
          />
          {terminatedLocked && canEdit && (
            <span className="admin-emp-status-date-note" data-testid="employees-panel-status-terminated-hint">
              {labels.panel.terminatedViaOffboarding}
            </span>
          )}
          {revertWindow?.state === 'open' && canEdit && (
            <span className="admin-emp-status-date-note" data-testid="employees-panel-revert-until">
              {/* 완료 전 · 뒤 두 판 — 기한이 없어 날짜를 말하지 않는다 (pivit-work PW-2576 · 퇴사 정책 §5-L ③) */}
              {revertWindow.completed ? labels.panel.revertCompleted : labels.panel.revertOpenUntil}
            </span>
          )}

          {/* 고른 상태의 날짜 칸 (§3.2.1). 라디오 **바로 아래**에 둔다 — 다른 화면을
              열어 채우게 하면 상태만 바뀌고 날짜는 비는 조합이 그대로 남는다. */}
          <div className="admin-emp-status-dates" data-testid="employees-panel-status-dates">
              {dateFields.map((f) => (
                <FormField
                  key={f.field}
                  className="admin-emp-field"
                  labelClassName="admin-emp-field-label"
                  label={labels.panel[f.label]}
                  /* 별표는 휴직이 아닌 사람을 «휴직»으로 고른 동안만(구성원 상세 정책서 v1.2 §3 «휴직 세 칸» · pivit-work PW-3250).
                     이미 휴직인 사람은 저장된 값으로 열려 별표가 없다 — 시작일을 비우면 막는 규칙(아래 error)은 그대로다. */
                  required={f.field === 'leaveStartDate' && becomingLeave}
                  hint={f.field === 'leaveStartDate' && leaveFutureStart && labels.panel.leaveFutureHint
                    ? fill(labels.panel.leaveFutureHint, { date: dayInText(leaveFutureStart) })
                    : undefined}
                  error={
                    f.field === 'leaveStartDate' && leaveStartMissing && identityReady
                      ? (becomingLeave ? labels.panel.leaveStartNeeded || labels.panel.leaveStartRequired : labels.panel.leaveStartRequired)
                      : f.field === 'leaveEndDate' && leaveEndReversed ? labels.panel.leaveEndBeforeStart
                        : f.field === 'leaveEndDate' && saveError?.fields.includes('leaveEndDate') ? saveError.message : undefined
                  }
                  errorTestId={`employees-panel-date-${f.field}-error`}
                >
                  <DateInput
                    className="admin-emp-input"
                    data-testid={`employees-panel-date-${f.field}`}
                    value={dateValue(f)}
                    disabled={!canEdit || (f.via === 'identity' && identityState !== 'ready')}
                    onChange={(v) => setDateValue(f, v)}
                  />
                </FormField>
              ))}
              {showLeaveReason && (
                <FormField
                  className="admin-emp-field"
                  labelClassName="admin-emp-field-label"
                  label={labels.panel.leaveReason}
                  required={Boolean(leaveAddon) && !leaveReasonArchived}
                  error={leaveReasonMissing ? labels.panel.leaveReasonRequired : undefined}
                  errorTestId="employees-panel-leave-reason-error"
                  hint={leaveReasonArchived ? undefined : leaveReasonHint(identityDraft?.leaveOfAbsenceReason, leaveAddon, labels.panel)}
                >
                  {leaveReasonArchived ? <ArchivedNote text={archivedLabels.note} testId="employees-panel-archived-leave-reason" /> : <LeaveReasonSelect
                    value={identityDraft?.leaveOfAbsenceReason}
                    onChange={(v) => setIdentityDraft((d) => ({ ...(d || {}), leaveOfAbsenceReason: v }))}
                    disabled={!canEdit || identityState !== 'ready'}
                    L={labels.panel}
                    testId="employees-panel-leave-reason"
                  />}
                </FormField>
              )}
              {dateFields.some((f) => f.via === 'identity') && identityBusy && (
                <span className="admin-emp-status-date-note">{labels.panel.statusDateLoading}</span>
              )}
              {dateFields.some((f) => f.via === 'identity') && identityBroken && (
                <span className="admin-emp-status-date-note is-error" role="alert">
                  {labels.panel.statusDateLoadError}
                </span>
              )}
              {/* 퇴사일은 상태와 무관하게 늘 여기 선다 (§3.2.1 · PW-943) — 위 상태별 칸과
                  달리 고른 상태가 데려오는 칸이 아니다. */}
              <FormField
                className="admin-emp-field"
                labelClassName="admin-emp-field-label"
                label={labels.panel.resignedAt}
                required={terminationRequired}
                error={terminationRuleError ?? (terminationProblem ? labels.panel[
                  terminationProblem === 'missing'
                    ? (draft.employmentStatus === 'terminated' ? 'resignedAtRequired' : 'resignedAtScheduled')
                    : 'resignedAtBeforeLastDay'
                ] : (saveError && saveError.fields.includes('terminationDate') ? saveError.message : undefined))}
                errorTestId="employees-panel-date-terminationDate-error"
                hint={
                  /* 아직 퇴사일이 없는 본인 · 마지막 어드민이면 칸을 잠그고 사유 한 줄
                     (admin-spec §3.2-C · pivit-work PW-2492). 이미 퇴사일이 있으면 부르는 쪽이 비워 보낸다. */
                  member.adminGuard?.terminationDate
                    ? member.adminGuard.terminationDate
                    : offboardingScheduled
                      ? labels.panel.resignedAtScheduledHint
                      : terminationRequired
                        ? undefined
                        /* 오늘이거나 지난 날짜는 저장하면 바로 퇴사 처리된다 — «바로 퇴사로 바뀌지 않고»를 뺀 문장만 (pivit-work PW-4472) */
                        : terminationDue ? labels.panel.resignedAtDueHint
                        /* 계약직 · 인턴은 아래 계약 종료일이 퇴사일을 채운다는 것까지(pivit-work PW-3194 · §3.2.1 «퇴사일» 덧붙임) */
                        : contractShown ? (labels.panel.contract?.resignHint || CONTRACT_DEFAULT_LABELS.resignHint) : labels.panel.resignedAtHint
                }
              >
                <DateInput
                  className="admin-emp-input"
                  data-testid="employees-panel-date-terminationDate"
                  value={dateValue(TERMINATION_DATE_FIELD)}
                  disabled={!canEdit || !!member.adminGuard?.terminationDate}
                  onChange={(v) => setDateValue(TERMINATION_DATE_FIELD, v)}
                />
              </FormField>
              {dateError && (
                <span className="admin-emp-status-date-note is-error" role="alert" data-testid="employees-panel-date-save-error">{dateError}</span>
              )}
          </div>
          </>)}

          {/* «휴직 이력» — 재직 상태 아래(pivit-work PW-3811 · admin-spec §3.2.1 «PW-3811» ①). 휴가 애드온이 켜진 회사에서 호스트가
              «근태·휴가» 연결에 실어 보낸다. 읽기 · 수정 모두 같은 모습이고 고치기 · 지우기는 패널 [저장]과 따로 바로 저장된다. */}
          {page && memberId && memberLeave?.absences && (
            <MemberAbsenceHistorySection
              // 바로 아래 «퇴사 사유» 칸도 같은 사람 번호를 키로 써서 겹쳤다 — 칸마다 앞말을 붙인다 (pivit-work PW-4139)
              key={`absence-${memberId}`}
              // 패널 [저장]으로 재직 상태 · 휴직 칸이 바뀌면 다시 읽는다(«재직»으로 되돌린 뒤 같은 화면에서 줄이 맞게 · TC-ADM-884).
              // 인사 정보를 불러오기 전(null)에는 두 번 읽지 않게 null
              reloadKey={identity ? [member?.employmentStatus, identity.leaveStartDate, identity.leaveEndDate, identity.leaveOfAbsenceReason].join('|') : null}
              memberId={memberId}
              absences={memberLeave.absences}
              reasonLabels={labels.panel.leaveReasons}
              reasonKeys={LEAVE_REASONS.map((r) => r.key)}
              reasonNone={labels.panel.leaveReasonNone}
              reasonRequired={Boolean(leaveAddon)}
              leaveFieldsShown={draft?.employmentStatus !== 'terminated'}
              reasonRequiredText={labels.panel.leaveReasonRequired}
              reasonHint={(reason) => leaveReasonHint(reason, leaveAddon, labels.panel)}
              today={todayIsoInZone()}
              canEdit={canEdit}
              archivedNote={archivedNow ? archivedLabels.note : null}
              restrictedNote={employmentClosed ? restrictedText : null}
              renderReason={(prompt) => <ChangeReasonModal key={prompt.seq} prompt={prompt} labels={labels} />}
            />
          )}

          {offboardingReason && member.employmentStatus === 'terminated' && (
            <OffboardingReasonSection
              key={`offboarding-reason-${member.id}`}
              state={offboardingReason.stateOf?.(member.id)}
              typeOnly={Boolean(offboardingReason.typeOnly)}
              onReveal={() => offboardingReason.onReveal(member.id)}
              onSave={(input) => offboardingReason.onSave(member.id, input)}
              formatAt={offboardingReason.formatAt}
              labels={labels.panel?.offboardingReason}
            />
          )}

          {leftEvents && member.employmentStatus === 'terminated' && (
            <LeftEventsSection
              key={`left-events-${member.id}`}
              state={leftEvents.stateOf(member.id)}
              onRetry={() => leftEvents.onRetry(member.id)}
              onOpen={(eventId) => leftEvents.onOpen(member.id, eventId)}
              onDelete={leftEvents.onDelete && ((eventId) => leftEvents.onDelete(member.id, eventId))}
              labels={labels.panel?.leftEvents}
            />
          )}

          {onLoadArchivedRecords && (
            <ArchivedRecordsSection
              memberName={member.name}
              state={shownSection(archive)}
              labels={archivedLabels}
              onRetry={() => setArchive({ status: 'loading', view: null })}
              onDownload={
                onDownloadArchivedRecords
                  ? async (retireDate, reason) => {
                      await onDownloadArchivedRecords(member.id, retireDate, reason);
                      // 칸 아래 «내려받은 기록»에 방금 줄이 붙도록 다시 읽는다
                      setArchive({ status: 'loading', view: null });
                    }
                  : undefined
              }
            />
          )}
          </>)}

          {/* 보상 — 연봉 열람 권한이 없으면 칸도 이력 버튼도 그리지 않는다(T3).
              값을 «—» 로 가려 두면 「비어 있다」로 읽혀 덮어쓰는 사고가 난다. */}
          {inTab('comp') && canViewSalary && (
            <>
              <SectionLabel>{labels.panel.paySection}</SectionLabel>
              {reading ? (
                /* 읽기 — «연봉» 한 줄 · [이력]은 그 줄 오른쪽 작은 흰 버튼(PW-2895 시안 · 기획서도 연봉 옆 버튼) */
                <div className="admin-emp-detail-read-grid">
                  <DetailReadField label={labels.panel.salary} full testId="employees-detail-read-salary">
                    {archivedNow ? (
                      <ArchivedNote text={archivedLabels.note} testId="employees-panel-archived-salary" />
                    ) : (
                      <span className="admin-emp-detail-value-row">
                        <span
                          className={draft.salary == null || draft.salary === '' ? 'admin-emp-manager-note' : undefined}
                          data-testid="employees-panel-salary"
                        >
                          {fmtSalaryWithCurrency(draft.salary, draft.salaryCurrency, defaultCurrency || undefined)}
                        </span>
                        {onLoadSalaryHistory && (
                          <Button variant="secondary" size="sm" onClick={() => setSalaryOpen(true)} data-testid="employees-panel-salary-history">
                            {labels.detail?.salaryHistory || '이력'}
                          </Button>
                        )}
                      </span>
                    )}
                  </DetailReadField>
                </div>
              ) : (
              <div className="admin-emp-field-group">
                <FormField group className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel.salary}>
                  {archivedNow ? (
                    <ArchivedNote text={archivedLabels.note} testId="employees-panel-archived-salary" />
                  ) : (
                    /* 읽기 전용 — 연봉을 바꾸는 길은 아래 [연봉 이력] 하나다(admin-spec §3.2.2 · pivit-work PW-2612).
                       값은 오늘 반영되는 «기본급·연봉» 이력 줄의 금액과 통화이고, 그 줄이 없으면 흐린 «—».
                       줄 모양은 같은 창의 «매니저» 읽기 전용 줄을 그대로 쓴다. */
                    <div className="admin-emp-manager-readonly">
                      <span
                        className={draft.salary == null || draft.salary === '' ? 'admin-emp-manager-note' : 'admin-emp-manager-name'}
                        data-testid="employees-panel-salary"
                      >
                        {fmtSalaryWithCurrency(draft.salary, draft.salaryCurrency, defaultCurrency || undefined)}
                      </span>
                    </div>
                  )}
                </FormField>
                {onLoadSalaryHistory && !archivedNow && (
                  <button
                    type="button"
                    className="admin-emp-btn is-ghost admin-emp-btn-block"
                    onClick={() => setSalaryOpen(true)}
                    data-testid="employees-panel-salary-history"
                  >
                    {page ? (labels.detail?.salaryHistory || '이력') : (<><IconSalary size={14} />{labels.panel.salaryHistory}</>)}
                  </button>
                )}
              </div>
              )}
            </>
          )}

          {/* 전문 분야·스킬 — 읽기 전용 (admin-spec §3.2.7). 본인이 내 설정에서만 넣는 값이라 입력 칸이
              없다(어드민이 대신 채우면 담당자 조회 값의 신뢰가 떨어진다). 조직장 승인은 2차(OPEN-10)라
              지금은 모든 값에 「미승인」이 붙고, 비어 있으면 종류마다 「미입력」. 입력 유도 문구는 없다. */}
          {!inlineNames && skillsBlock}

          {/* 기록 — HR 기록 창은 조회 경로가 있을 때만 연다(어드민 전용).
              폐기된 시트의 행 버튼이 여기로 왔다(PW-576). */}
          {/* «성과» 묶음 — «HR 기록» 탭 맨 위 · 읽기 · 수정 모두 같은 모습(§3.2-D «PW-2818» · pivit-work PW-2818).
              퇴직 처리가 끝난 사람은 평가 이력을 옮겼으니 그 자리에 옮긴 칸 한 줄(파기면 파기 문구) · 대시보드 링크도 없다.
              보관 여부를 아직 모르는 동안(퇴직자의 보관 기록을 불러오는 중)은 줄을 먼저 보였다 바꾸지 않게 자리 표시로 둔다. */}
          {page && inTab('records') && memberPerformance && (
            <MemberPerformanceSection
              state={member.employmentStatus === 'terminated' && archive.status === 'loading' ? { status: 'loading', view: null } : shownSection(perfState)}
              labels={labels.panel.performance}
              archivedNote={archivedNow ? archivedLabels.note : null}
              onRetry={reloadPerf}
              onOpenDashboard={memberPerformance.onOpenDashboard && !archivedNow
                ? () => guardMove(() => memberPerformance.onOpenDashboard())
                : undefined}
            />
          )}
          {inTab('records') && (<>
          {/* «추가 · 삭제는 [수정]에서 할 수 있어요»는 읽기에서 묶음마다 줄 아래에 둔다(TC-ADM-553 ⑥ · pivit-work PW-3012) —
              PW-2895 때 «기록» 제목 줄 오른쪽 한 줄이었다. */}
          <SectionLabel>{labels.panel.recordSection}</SectionLabel>
          {reading ? (
            <div className="admin-emp-detail-read-grid">
              <DetailReadField label={labels.panel.education} full testId="employees-detail-read-education">
                {archivedNow ? <ArchivedNote text={archivedLabels.note} testId="employees-panel-archived-education" /> : (
                  isRestrictedField('education') ? restrictedNote('education') : member.education ? (
                    <span title={member.education} data-testid="employees-panel-education">{member.education}</span>
                  ) : null
                )}
              </DetailReadField>
            </div>
          ) : (
          <div className="admin-emp-field-group">
            <FormField group className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel.education}>
              {archivedNow ? (
                <ArchivedNote text={archivedLabels.note} testId="employees-panel-archived-education" />
              ) : isRestrictedField('education') ? restrictedNote('education') : (
                /* 읽기 전용 — 학력 한 줄은 학력 목록의 «최종 학력» 줄에서 만들고, 고치는 길은 학력 [관리 →] 하나다
                   (admin-spec §3.2.4 · pivit-work PW-2714). 줄 모양은 같은 창 «매니저» 읽기 전용 줄 그대로 —
                   값 다음에 안내가 이어지고 넘치면 다음 줄로 간다. 긴 값은 말줄임, 전체는 title 로. */
                <div className="admin-emp-manager-readonly is-wrap is-manager">
                  {/* 고칠 수 없는 값이라 draft 가 아니라 명단 값을 읽는다 — 학력 창에서 줄을 고치면 앱이 명단을 바꾸고,
                      이 창을 닫았다 열지 않아도 바로 바뀐다. */}
                  <span
                    className={member.education ? 'admin-emp-manager-name' : 'admin-emp-manager-note'}
                    title={member.education || undefined}
                    data-testid="employees-panel-education"
                  >
                    {member.education || ''}
                  </span>
                  {/* 안내 갈래가 없으면(열람이 막힌 칸) 안내를 달지 않는다 */}
                  {/* 상세 페이지에는 [관리 →] 가 없어 그것을 가리키는 안내를 달지 않는다 — 학력 목록이 같은 탭 바로 아래다 */}
                  {member.educationLineSource && !page && (

                    <span className="admin-emp-manager-note" data-testid="employees-panel-education-note">
                      {member.educationLineSource === 'empty' || !member.education
                        ? labels.panel.educationNoteEmpty
                        : member.educationLineSource === 'designated'
                          ? labels.panel.educationNoteDesignated
                          : labels.panel.educationNoteLatest}
                    </span>
                  )}
                </div>
              )}
            </FormField>
            {!page && onLoadHrProfile && (
              <button
                type="button"
                className="admin-emp-btn is-ghost admin-emp-btn-block"
                onClick={() => setHrOpen(true)}
                data-testid="employees-panel-hr-profile"
              >
                {labels.panel.hrProfile}
                <span className="admin-emp-manager-note">{labels.panel.hrProfileHint}</span>
              </button>
            )}
          </div>
          )}
          </>)}
          {/* «근무·고용» 고용 정보 — 재직 상태 · 따로 보관한 기록 다음, HR 칸(최초 입사일 · 근무 일정 …) 바로 위(§3.2-D «탭별 칸») */}
          {page && inTab('work') && renderGroup(PAGE_EMPLOY_GROUP, contractParts())}
          {/* HR 기록 창에 있던 칸을 탭 안에 펼친다(§3.2-D «탭별 칸» · «HR 기록 탭») — 수정 중 바꾼 것은 페이지 [저장] 때 보낸다 */}
          {page && onLoadHrProfile && ['person', 'work', 'comp', 'records'].includes(page.tab) && (page.tab !== 'comp' || canViewSalary) && (
            <HrProfileInline
              key={`${member.id}-${page.tab}-${page.editKey || 0}`}
              part={page.tab}
              savedHireDate={member.hireDate ?? null}
              onWrote={() => { wroteRef.current = true; }}
              row={draft}
              labels={hrLabels}
              valueLabels={valueLabels}
              archived={archivedNow}
              archivedPurged={archivedPurged}
              onLoad={onLoadHrProfile}
              today={today}
              editable={Boolean(page.editing) && canEdit} canStartEdit={Boolean(canEdit)}
              registerFlush={registerInline(page.tab)}
              onDirtyChange={inlineDirtyOf(page.tab)}
              dailyWork={labels.panel.dailyWork}
              onInvalidChange={inlineInvalidOf(page.tab)}
              savedTerminationDate={member.terminationDate ?? null}
              onLastDayClash={setLastDayClash}
              lastWorkingDateError={saveError?.fields.includes('lastWorkingDate') ? saveError.message : null}
              onLastWorkingDateEdit={clearLastDayError}
              onSaveIdentity={canEdit ? onSaveIdentity : undefined}
              renderNames={inlineNames ? ({ lastName, nicknameEn }) => renderGroup(PAGE_FIELD_GROUPS[0], {
                nickname: lastName.onChange ? (
                  <FormField key="lastName" className="admin-emp-field" labelClassName="admin-emp-field-label" label={lastName.label}>
                    <TextInput className="admin-emp-input" value={lastName.value} data-testid="employees-panel-lastName" onChange={(e) => lastName.onChange(e.target.value)} />
                  </FormField>
                ) : (
                  <DetailReadField key="lastName" label={lastName.label} value={lastName.value} testId="employees-detail-read-lastName" />
                ),
                /* 영어 닉네임은 본인이 넣는 칸 — 수정 중에도 값만(§3.2.2 `nicknameEn`) */
                nameEn: <DetailReadField key="nicknameEn" label={nicknameEn.label} value={nicknameEn.value} testId="employees-detail-read-nicknameEn" />,
              }, bioField) : undefined}
              namesTail={inlineNames ? loginLockBlock : undefined}
              phone={inlineNames ? {
                label: labels.records?.hrPhone || '휴대폰',
                value: draft.phone,
                onChange: page.editing && canEdit ? (v) => set('phone', v) : undefined,
              } : undefined}
              onLoadTrainings={hrRecordHandlers?.onLoadTrainings}
              onAddTraining={canEdit ? hrRecordHandlers?.onAddTraining : undefined}
              onUpdateTraining={canEdit ? hrRecordHandlers?.onUpdateTraining : undefined}
              onDeleteTraining={canEdit ? hrRecordHandlers?.onDeleteTraining : undefined}
              onLoadBenefits={hrRecordHandlers?.onLoadBenefits}
              onSaveBenefits={canEdit ? hrRecordHandlers?.onSaveBenefits : undefined}
              confirmDelete={hrRecordHandlers?.confirmDelete}
              onRevealNationalId={hrRecordHandlers?.onRevealNationalId}
              nationalIdEnabled={nationalIdEnabled}
              onRevealBankAccount={hrRecordHandlers?.onRevealBankAccount}
              onSaveRecord={canEdit ? hrRecordHandlers?.onSaveRecord : undefined}
              onDeleteRecord={canEdit ? hrRecordHandlers?.onDeleteRecord : undefined}
              onUploadDocument={canEdit ? hrRecordHandlers?.onUploadDocument : undefined}
              checkDocumentFile={hrRecordHandlers?.checkDocumentFile}
              onDownloadDocument={hrRecordHandlers?.onDownloadDocument}
              onSaveSession={canEdit ? hrRecordHandlers?.onSaveSession : undefined}
            />
          )}
          {/* «근태·휴가» 묶음 — «근무·고용» 탭 맨 끝(§3.2-D «탭별 칸») · 휴가 애드온이 켜진 회사에서만 호스트가 넘긴다(pivit-work PW-2817 ·
              admin-spec §3.2.10 «PW-2817»). 읽기 · 수정 모두 같은 모습 · [휴가 현황 열기]는 수정 중 바꾼 값이 있으면 확인 창을 거친다. */}
          {page && inTab('work') && (memberLeave || memberAttendance) && (
            <MemberLeaveSection
              state={memberLeave ? shownSection(leaveState) : null}
              labels={labels.panel.leave}
              onRetry={reloadLeave}
              onOpenOverview={memberLeave?.onOpenOverview}
              guardMove={guardMove}
              attendance={memberAttendance ? {
                state: shownSection(attState),
                onRetry: reloadAtt,
                onOpenRecords: memberAttendance.onOpenRecords && memberId ? () => memberAttendance.onOpenRecords(memberId) : undefined,
              } : null}
            />
          )}
          {/* 인사 정보 — 표 끝 «전문 분야·스킬»은 HR 정보(개인 신원 · 병역·장애) 뒤, 표에 없는 «권한»은 맨 끝 */}
          {inlineNames && skillsBlock}
          {inlineNames && roleBlock}
          </>
          )}

        </div>

        {/* 기록 창 둘 — 패널 «안» 이 아니라 패널과 나란히 그린다. 패널 본문은 스크롤
            영역이라 그 안에 두면 창이 잘린다. */}
        {hrOpen && onLoadHrProfile && (
          <HrProfileModal
            row={draft}
            labels={hrLabels}
            archived={archivedNow}
            archivedPurged={archivedPurged}
            onLoad={onLoadHrProfile}
            today={today}
            onSaveIdentity={canEdit ? onSaveIdentity : undefined}
            onLoadTrainings={hrRecordHandlers?.onLoadTrainings}
            onAddTraining={canEdit ? hrRecordHandlers?.onAddTraining : undefined}
            onUpdateTraining={canEdit ? hrRecordHandlers?.onUpdateTraining : undefined}
            onDeleteTraining={canEdit ? hrRecordHandlers?.onDeleteTraining : undefined}
            onLoadBenefits={hrRecordHandlers?.onLoadBenefits}
            onSaveBenefits={canEdit ? hrRecordHandlers?.onSaveBenefits : undefined}
            confirmDelete={hrRecordHandlers?.confirmDelete}
            onRevealNationalId={hrRecordHandlers?.onRevealNationalId}
            nationalIdEnabled={nationalIdEnabled}
            onRevealBankAccount={hrRecordHandlers?.onRevealBankAccount}
            onSaveRecord={canEdit ? hrRecordHandlers?.onSaveRecord : undefined}
            onDeleteRecord={canEdit ? hrRecordHandlers?.onDeleteRecord : undefined}
            onUploadDocument={canEdit ? hrRecordHandlers?.onUploadDocument : undefined}
            checkDocumentFile={hrRecordHandlers?.checkDocumentFile}
            onDownloadDocument={hrRecordHandlers?.onDownloadDocument}
            onClose={() => setHrOpen(false)}
          />
        )}
        {salaryOpen && onLoadSalaryHistory && (
          <SalaryHistoryModal
            row={draft}
            labels={labels.records}
            onLoad={onLoadSalaryHistory}
            onAdd={canEdit ? onAddSalaryHistory : undefined}
            onUpdate={canEdit ? hrRecordHandlers?.onUpdateSalaryHistory : undefined}
            onDelete={canEdit ? hrRecordHandlers?.onDeleteSalaryHistory : undefined}
            confirmDelete={hrRecordHandlers?.confirmDelete}
            confirmDiscard={hrRecordHandlers?.confirmDiscardSalaryRow}
            defaultCurrency={defaultCurrency || undefined}
            onClose={() => setSalaryOpen(false)}
            onSalarySynced={(v, currency) => { set('salary', v); set('salaryCurrency', currency); }}
            /* 상세 페이지(PW-2797) — 읽기면 보기만, 수정 중이면 줄을 들고 있다가 페이지 [저장] 때 보낸다 */
            readOnly={reading || undefined}
            pending={page && !reading ? salaryPending || { adds: [], updates: {}, deletes: [] } : undefined}
            onPendingChange={page && !reading ? setSalaryPending : undefined}
          />

        )}

        {savebar(<>
        {/* 이력 탭은 읽기 전용이라 저장 줄을 그리지 않는다 — 누를 수 없는 버튼을 두면
            「여기서도 고칠 수 있나」로 읽힌다. */}
        {/* 칸을 짚지 못한 거절 사유(PW-727) — 저장 버튼 바로 위. 칸을 짚었어도 그 칸이
            이 패널에 안 서 있으면(선택 적용 필드가 꺼짐 등) 여기로 온다. */}
        {(page ? true : panelTab === 'info') && saveError && !saveError.fields.some((k) => shownFieldKeys.has(k)) && (
          <div className="admin-emp-panel-save-error" role="alert" data-testid="employees-panel-save-error">
            {saveError.retry ? (
              <>
                {saveError.retry.lead}{' '}
                <Button
                  className="admin-snap-hist-detaillink admin-snap-hist-cancel"
                  onClick={handleSave}
                  disabled={saving}
                  data-testid="employees-panel-save-retry"
                >
                  {saveError.retry.label}
                </Button>
              </>
            ) : saveError.message}
          </div>
        )}
        {(page ? true : panelTab === 'info') && showAppointment && (
          <div className="admin-emp-panel-appointment" data-testid="employees-panel-appointment">
            <SectionLabel>{labels.panel.appointment.title}</SectionLabel>
            <div className="admin-emp-hist-values is-change" data-testid="employees-panel-appointment-changes">
              {unitsChanged && (
                <div>
                  {labels.panel.appointment.orgField}{' '}
                  <span className="admin-emp-hist-before">{affilBeforeText}</span>
                  {' → '}
                  <span className="admin-emp-hist-after">{affilAfterText}</span>
                  {staleNotes.orgUnit != null && (
                    <div className="admin-emp-panel-appointment-warn" data-testid="employees-panel-draft-stale-orgUnit">
                      {labels.panel.appointment.staleAfterDraft(String(staleNotes.orgUnit))}
                    </div>
                  )}
                </div>
              )}
              {leaderLines.map((l) => (
                <div key={`${l.before}>${l.after}`} data-testid="employees-panel-appointment-leader">
                  {labels.panel.appointment.orgLeader}{' '}
                  <span className="admin-emp-hist-before">{l.before}</span>
                  {' → '}
                  <span className="admin-emp-hist-after">{l.after}</span>
                </div>
              ))}
              {leaderLines.length > 0 && staleNotes.orgLeader != null && (
                <div className="admin-emp-panel-appointment-warn" data-testid="employees-panel-draft-stale-orgLeader">
                  {labels.panel.appointment.staleAfterDraft(String(staleNotes.orgLeader))}
                </div>
              )}
              {apptChanges.map((c) => (
                <div key={c.field}>
                  {labels.panel[fieldLabelKey(c.field)] || c.field}{' '}
                  <span className="admin-emp-hist-before">{apptValueText(c.field, c.before)}</span>
                  {' → '}
                  <span className="admin-emp-hist-after">{apptValueText(c.field, c.after, true)}</span>
                  {staleNotes[c.field] != null && (
                    <div className="admin-emp-panel-appointment-warn" data-testid={`employees-panel-draft-stale-${c.field}`}>
                      {labels.panel.appointment.staleAfterDraft(apptValueText(c.field, staleNotes[c.field]))}
                    </div>
                  )}
                </div>
              ))}
              {/* 소속을 따라 주 법인도 바뀐다 — 따로 낸 발령이 아니라 이 소속이동에 함께 적힌다(pivit-work PW-3940) */}
              {entityFollowed && (
                <div data-testid="employees-panel-appointment-legalEntity">
                  {labels.panel.legalEntity}{' '}
                  <span className="admin-emp-hist-before">{member.legalEntity.name}</span>
                  {' → '}
                  <span className="admin-emp-hist-after">{entityName(entityAfterId)}</span>
                </div>
              )}
            </div>
            <div className="admin-emp-field-group">
              <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel.appointment.effectiveDate}>
                <DateInput
                  className="admin-emp-input"
                  value={apptDate}
                  onChange={setApptDate}
                  data-testid="employees-panel-appointment-date"
                />
              </FormField>
              {apptScheduled && (
                <div className="admin-emp-manager-note" data-testid="employees-panel-appointment-scheduled">
                  {labels.panel.appointment.scheduled(apptDate)}
                </div>
              )}
              <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel.appointment.type}>
                <Select
                  className="admin-emp-input"
                  value={effectiveApptType}
                  disabled={affilOnly}
                  onChange={(e) => setApptType(e.target.value)}
                  data-testid="employees-panel-appointment-type"
                >
                  {affilOnly ? (
                    <option value={effectiveApptType}>
                      {{
                        transfer: appointmentTypeOptions.find((o) => o.value === 'transfer')?.label || labels.panel.appointment.orgField,
                        leader_assign: labels.panel.appointment.leaderAssign,
                        leader_release: labels.panel.appointment.leaderRelease,
                      }[effectiveApptType]}
                    </option>
                  ) : (
                    <>
                      {!effectiveApptType && <option value="">{labels.panel.appointment.typePlaceholder}</option>}
                      {appointmentTypeOptions.filter((o) => o.value !== 'transfer').map((o) => (
                        <option key={o.value} value={o.value}>{o.label}</option>
                      ))}
                    </>
                  )}
                </Select>
              </FormField>
              {apptTypeMissing && (
                <div className="admin-emp-panel-appointment-warn" role="alert" data-testid="employees-panel-appointment-type-missing">
                  {labels.panel.appointment.typeUnknownLevel}
                </div>
              )}
              <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={labels.panel.appointment.reason}>
                <TextInput
                  className="admin-emp-input"
                  value={apptReason}
                  placeholder={labels.panel.appointment.reasonPlaceholder}
                  onChange={(e) => setApptReason(e.target.value)}
                  data-testid="employees-panel-appointment-reason"
                />
              </FormField>
              {approvalKey && (
                <PanelApprovalNotice
                  key={approvalKey}
                  load={() => appointmentFlow.approvalNotice(member.id, {
                    affiliation: affilChanged ? affilToSend : null,
                    changes: apptChanges,
                    effectiveDate: apptDate,
                  })}
                />
              )}
              {appointmentFlow?.onPreview && (
                <div>
                  <Button
                    className="admin-emp-btn is-secondary is-sm"
                    onClick={() => appointmentFlow.onPreview(member.id, {
                      date: apptDate,
                      changes: apptChanges,
                      affiliation: affilChanged ? affilToSend : null,
                    })}
                    disabled={!apptDate}
                    data-testid="employees-panel-appointment-preview"
                  >
                    {labels.panel.appointment.preview}
                  </Button>
                </div>
              )}
            </div>
          </div>
        )}
        {/* «[저장]을 눌러야 반영됩니다» 안내는 [저장]이 있을 때만 — 발령 칸이 바뀌어 [임시저장]·[수정]·[발령]이 되면 뺀다(PW-2349) */}
        {!page && panelTab === 'info' && manualSaveNotice && !flowWired && (
          <div className="admin-emp-panel-save-mode" data-testid="employees-panel-save-mode">{manualSaveNotice}</div>
        )}
        {/* 좌석 막힘 줄 — 같은 자리의 안내(.admin-emp-panel-save-mode)와 같은 안쪽 여백 · 줄이 [취소]·[저장하기] 폭에 맞고 버튼 줄과 틈이 생긴다(pivit-work PW-3536 디자인 대조) */}
        {(page ? true : panelTab === 'info') && seatBlock && (
          <div data-testid="employees-panel-seat-block" style={{ padding: 'var(--spacing-lg) var(--spacing-2xl) 0' }}>{seatBlock}</div>
        )}
        {(page ? true : panelTab === 'info') && (
          <div className="admin-emp-panel-footer">
            <Button className="admin-emp-btn is-secondary admin-emp-btn-block" onClick={page ? cancelPage : onClose} disabled={Boolean(page) && saving} data-testid="employees-panel-cancel">{labels.panel.cancel}</Button>

            {/* 발령 칸이 바뀐 창은 [임시저장] · [수정] · [발령] (PW-2349 · §6-2). 확정 없이 저장하는 길은 없다. */}
            {flowWired && appointmentFlow.onSaveDraft && (
              <Button
                className="admin-emp-btn is-secondary admin-emp-btn-block"
                onClick={handleSaveDraft}
                disabled={saving || !canEdit}
                data-testid="employees-panel-draft"
              >
                {labels.panel.draft}
              </Button>
            )}
            {flowWired && appointmentFlow.onRequestCorrection && (
              <Button
                className="admin-emp-btn is-secondary admin-emp-btn-block"
                onClick={handleCorrect}
                disabled={saving || !canEdit || Boolean(terminationProblem) || Boolean(terminationRuleError) || leaveStartMissing || leaveEndReversed || leaveReasonMissing || contractBlocked || axisIncomplete || inlineInvalid || Boolean(seatBlock) || fieldIssueBlock}
                data-testid="employees-panel-correct"
              >
                {labels.panel.correct}
              </Button>
            )}
            <button
              type="button"
              className="admin-emp-btn is-primary admin-emp-btn-block"
              onClick={handleSave}
              disabled={saving || !canEdit || !(dirty || (page && inlineDirty)) || Boolean(terminationProblem) || Boolean(terminationRuleError) || leaveStartMissing || leaveEndReversed || leaveReasonMissing || contractBlocked || axisIncomplete || apptTypeMissing || firstLevelFill || (showAppointment && !apptDate) || Boolean(saveError?.retry) || inlineInvalid || Boolean(seatBlock) || fieldIssueBlock}
              data-testid="employees-panel-save"
            >
              {saving ? labels.panel.saving : flowWired ? labels.panel.appoint : labels.panel.save}
            </button>
          </div>
        )}
        </>)}
    </>,
  );
}

export default function AdminEmployeesCanvas({
  /** 목록 행 ⋯ 메뉴의 «수정 · 조직 배정»을 세우지 않는다 — 읽기만 하는 사람(pivit-work PW-3583 대표). 고칠 수 없으면(`canEdit` 거짓) ⋯ 도 없다. 기본은 지금 그대로 */
  rowEditHidden = false,
  /** 구성원 상세 페이지(pivit-work PW-2797 · admin-spec §3.2-D) — 주어지면 이름 · [수정] · 행 ⋯ 메뉴가 오른쪽 창 대신 페이지를 연다.
      주소는 부르는 쪽이 든다: `{ memberId, tab, editToken?, onNavigate({ memberId, tab, replace }), onBack(), onNotFound(),
      onSkipped(), onDraftSaved(), confirmLeave() => Promise<boolean>, onDirtyChange(bool) }`. 미주입이면 종전 오른쪽 창이다. */
  detailRoute,
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430). 안 주면 지금과 같다. */
  positionHelp,
  /** 구성원 상세 «정보 · 변경 이력» 탭 줄 끝 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  historyHelp,
  /**
   * 화면 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430 · 커트 2026-10-31) — 이 화면엔 제목 글자가 없어
   * 탭 줄 마지막 탭 바로 뒤에 둔다(매니저 대시보드와 같은 자리). 안 주면 지금과 같다.
   */
  titleHelp,
  members = [],
  /* pivit-work PW-1137 — 목록 «서버 모드»(`EmployeesListView` 주석). 없으면 지금과 같다. `members` 의 덜 받은 줄은
     `partialRow: true` 로 온다 — 그 줄로는 상세 · 편집 창을 열지 않고 «불러오는 중»을 보인다. */
  serverList = null,
  orgUnits = [],
  invites = [],
  initialTab,
  /**
   * 넷째 탭 「발령 이력」 (PW-2034 · admin-spec §3.0) — `{ render, takeover }`.
   * `render()` 가 탭 본문(`AppointmentHistoryPanel`)을 그린다. 이 탭에는 숫자를 달지 않는다 — 누적 이력이라
   * 건수가 뜻이 없고, 예정 건은 목록의 «예정» 배지로 본다(PW-2174).
   * `takeover: true` 면 탭 줄과 안내 띠 없이 `render()` 만 그린다 — [대량 발령]이 화면 전체를
   * 대량 발령으로 바꾸는 자리다. 미주입이면 탭이 없다.
   */
  appointmentsTab,
  /* 구성원 창 「발령으로 남습니다」 묶음 (PW-2034) — `EmployeesEditPanel` 주석 참조. 미주입이면 묶음이 없다. */
  appointmentTypeOptions,
  /* 구성원 창 [발령] 직전 발령 충돌 확인 (PW-2349) — 단건 편집 패널로 그대로 넘긴다 */
  onBeforeAppoint,
  /* 발령 확정 절차 (PW-2349) — `EmployeesEditPanel` 의 `appointmentFlow` 주석 참조. 미주입이면 종전 [저장] 하나다. */
  appointmentFlow,
  /* 층 · 자리 유형 칸 · 책상 배치 자리 · «지급된 자산» (pivit-work PW-2600) — `EmployeesEditPanel` 의 같은 이름 주석 참조 */
  seatFields,
  memberAssets,
  /* 상세 «HR 기록» «성과» 묶음 (pivit-work PW-2818) — `EmployeesEditPanel` 의 같은 이름 주석 참조 */
  memberPerformance,
  /* 상세 «근무·고용» «근태·휴가» 묶음 (pivit-work PW-2817) — `EmployeesEditPanel` 의 같은 이름 주석 참조 */
  memberLeave,
  /* 상세 «근태·휴가» 묶음의 근태 두 줄 (pivit-work PW-3747) — `EmployeesEditPanel` 의 같은 이름 주석 참조 */
  memberAttendance,
  /* 구성원 창을 여는 요청 `{ memberId, token }` (PW-2349 · «임시저장» 묶음 [이어서]) */
  openMemberRequest,
  inferAppointmentType,
  // 전체 구성원 탭의 초기 검색어(딥링크용) — 개요에서 특정 인원 클릭 시 사용.
  initialSearch = '',
  /**
   * 보던 상태 되살리기 (PW-157) — 목록 표로 내려간다.
   * `onTabChange` 는 탭을 옮길 때마다 부른다(딥링크의 `initialTab` 과 짝이다).
   *
   * ⛔ `initialSort` 는 **없다** (PW-576). 사람이 고르는 정렬은 폐기된 스프레드시트
   * 뷰에만 있었고, 목록 표의 정렬은 «대표 최상단 고정» 하나뿐이라 되살릴 것이 없다.
   * `onViewStateChange` 는 그래서 `sortCol: null` 을 늘 함께 준다.
   */
  initialFilters,
  onViewStateChange,
  onTabChange,
  /* ⛔ `initialViewMode`·`onViewModeChange` 폐기 (PW-576) — 「전체 구성원」 탭은
     목록 한 화면이라 오갈 뷰가 없다. 2026-09-02 정기미팅 §1 (David). */
  /** 목록 뷰 한 쪽에 보여 줄 인원 수. */
  pageSize = 20,
  /** 목록 뷰 행 메뉴의 «비활성화». 미주입이면 그 항목이 없다. */
  onDeactivateMember,
  /** 목록 뷰 행 메뉴의 «퇴사 예약 취소» — `offboardingScheduled` 인 행에만 뜬다(PW-1081). */
  onCancelOffboarding,
  /**
   * 목록 뷰 ⚙ 컬럼 표시 설정 `{ [colId]: boolean }` (PW-400).
   *
   * 상태를 **소비자가 들고 있는 게 정본**이다 — 캔버스가 들고 있으면 화면을 떠나는
   * 순간 사라져서, 20여 개 열을 매번 다시 켜야 한다. 미주입이면 내부 상태로
   * 폴백하므로 옛 호출부도 그대로 돈다.
   */
  listOptCols,
  onListOptColsChange,
  /** [모든 필드 보기]를 누르기 전에 켜 둔 열 — [원래 열로 보기]로 돌아갈 곳 (pivit-work PW-4306 · §3.1-I). */
  listOptColsBefore,
  /**
   * 더 켤 수 있는 직원 필드 열 (PW-4306) — 볼 수 있는 열만 넘긴다. 미주입이면 새 열이 없다.
   * `{ columns: [{ id, label, group: 'hr'|'work'|'pay'|'record' }], cell(userId, colId) → { text, separated } | undefined(아직),
   *    failed, onRetry(), onNeed(userIds, colIds), load(userIds, colIds) → Promise<cell>, onLoadFailed() }`
   */
  extraCols = null,
  /**
   * 그 구성원이 **조직장인 조직 id 목록** `{ [memberId]: string[] }` (PW-400).
   *
   * `orgLeaderByMember`(그 사람의 상급 조직장)와 방향이 반대다 — 헷갈리지 말 것.
   * 소속 팝업의 `[매니저로]` 가 이 값으로 「이미 매니저」 상태를 그린다.
   */
  leaderUnitIdsByMember,
  /**
   * 조직장 지정·해제 `(memberId, unitId, next: boolean) => void` (PW-400).
   *
   * 미주입이면 소속 팝업에 `[매니저로]` 가 **아예 뜨지 않는다**. 권한 자동 승격과
   * 「팀당 1명」 은 서버 규칙이다 — 캔버스가 흉내 내면 두 곳으로 갈린다.
   */
  onToggleOrgLeader,
  /* 구성원 상세의 소속 팝업에서 조직장 지정 · 해제를 확인한다 (pivit-work PW-3529) — 위 `EmployeesEditPanel` 설명 */
  onAskOrgLeader,
  loading = false,
  labels: providedLabels,
  canEdit = true,
  /** pivit-work PW-3286 — 거짓이면 초대 창의 권한 고르기에 «어드민»이 없다(역할로 초대하는 사람). 기본 참(지금 그대로). */
  canInviteAdmin = true,
  /**
   * 초대를 보낼 수 있나 — 안 주면 `canEdit` 를 따른다. 구성원 편집 권한 없이 «구성원 초대 · 추가»만 가진 역할은
   * 앱이 `true` 를 넘겨 초대 창 입구를 연다(pivit-work PW-3701 · spec-access-control §4-1 p004 «초대하고 추가합니다»).
   */
  canSendInvites,
  /**
   * 거짓이면 «초대 관리» 탭이 없다 — 초대 목록을 볼 수 없는 역할에게 늘 0인 탭을 세우지 않는다
   * (pivit-work PW-4497 · spec-access-control §4 «없음 = 메뉴와 버튼이 보이지 않음»). 기본 참(지금 그대로).
   */
  invitesTab = true,
  /**
   * 초대 목록을 못 읽었다 — «초대 관리»의 숫자와 목록을 그리지 않는다(0건 · «아직 보낸 초대가 없습니다»로 읽히지 않게).
   * 실패 안내와 [다시 시도]는 부르는 쪽이 화면 위에 띄운다(pivit-work PW-4497). 기본 거짓.
   */
  invitesFailed = false,
  renderAvatar,
  onAssignOrgUnit,
  /**
   * 소속(겸직) 집합 치환 — `(memberId, { unitIds, primaryUnitId }) => void` (PW-368).
   *
   * 스프레드시트 탭의 소속 셀이 이걸 쓴다. 미주입이면 종전처럼 `onAssignOrgUnit`
   * 단일 선택으로 열리는데, 그 경로는 **겸직자의 나머지 소속을 지운다** —
   * 겸직을 다루는 화면이라면 반드시 이 prop 을 준다.
   */
  onChangeAffiliations,
  /**
   * 목록 «소속» 칸 · 미배정 «+ 조직 배정» 팝업의 [적용] 위 «승인 안내» (pivit-work PW-3178 · admin-spec §3.1 소속 팝업 줄).
   * `{ onPick(memberId, { unitIds, primaryUnitId } | null), note, applyDisabled }` — 팝업이 고른 값을 알리면(닫을 때 null)
   * 부르는 쪽이 재서 `note`(줄) · `applyDisabled`(승인자를 정하지 못함)를 돌려준다. 구성원 상세 팝업에는 넘기지 않는다
   * — 그 화면의 확정은 묶음의 [발령] · [수정]이고 묶음에 같은 줄이 있다. 미주입이면 줄이 없다.
   */
  affiliationApproval,
  /**
   * 소속 팝업에서 고를 수 없는 조직 id (pivit-work PW-3161). `(member) => string[]` — 목록 «소속» 칸 · 미배정
   * «+ 조직 배정» 팝업이 사람마다 부른다. 회사 맨 위처럼 주 소속으로 두면 미배정으로 남는 자리를 넘긴다 —
   * 누구에게 잠글지(대표 · 직속 칸은 빼는 등)는 부르는 쪽 판정이다. 미주입이면 잠그지 않는다(종전).
   */
  affiliationLockedIds,
  onCsvUpload,
  /* ⛔ `onManageTeams` 폐기 (PW-576) — 폐기된 시트의 「팀 관리로」 링크가 쓰던 것이다.
     목록 표에는 그 링크가 없고, 조직 편집은 소속 팝업 안내가 가리킨다. */
  /**
   * 매니저(개인 상급자) 배정 (PW-292). `(memberId, managerId) => void`.
   *
   * 미주입이면 미배정 탭의 배정 버튼이 아예 안 뜬다 — 눌러도 아무 일도 안 하는
   * 버튼을 보여줄 이유가 없다(초대 발송과 같은 계약).
   */
  onAssignManager,
  /**
   * 여러 명에게 한 매니저를 일괄 배정 (PW-300, 기획 §3.3). `(memberIds, managerId) => void`.
   *
   * 미주입이면 "일괄 배정" 진입 버튼이 아예 안 뜬다 — 개별 배정만 남는다.
   * 소비자는 **한 번의 저장 호출**로 보내야 한다. 사람 수만큼 요청을 쪼개면 중간에
   * 실패했을 때 어디까지 반영됐는지가 화면과 어긋난다.
   */
  onAssignManagerBulk,
  /* 목록 뷰 「일괄 처리」 드롭다운의 나머지 2종 (PW-610 · §3.1).
     `onBulkChangeStatus(memberIds, status)` — 재직 상태 4종 중 하나로 바꾼다(§3.2.1).
     `onBulkDeactivate(memberIds)` — 퇴사 처리. 확인 창을 거친 뒤에만 불린다(§3.7).
     미주입이면 그 항목이 드롭다운에 없다. */
  onBulkChangeStatus,
  /* 「상태 일괄 변경 → 휴직」 창 (pivit-work PW-2520) — 부르는 쪽이 휴직을 받으면 서버에 대상을 물어 `bulkLeave`
     (`{ split: { targets, onLeave, resigned, scheduled } }`)를 채운다. 비면 창이 닫혀 있다. 저장은 `onBulkLeaveApply(values)`. */
  bulkLeave, onBulkLeaveApply, onBulkLeaveClose,
  /* 「상태 일괄 변경 → 재직 · 수습」 사유 창 (pivit-work PW-1333) — 재직 ↔ 수습이 바뀌는 사람이 있으면 부르는 쪽이
     `bulkStatusReason`(`{ count, swaps, status }`)를 채운다. 저장은 `onBulkStatusReasonApply(reason)`. */
  bulkStatusReason, onBulkStatusReasonApply, onBulkStatusReasonClose,
  /* 편집 패널의 좌석 막힘 줄 (pivit-work PW-3536 · §3.7-C) — `(member, draftStatus) => node | null`. 패널 `seatBlockFor` 로 그대로 넘긴다. */
  panelSeatBlockFor,
  /* 편집 패널의 저장 전 칸 검사 (pivit-work PW-3701) — `(member, draft) => { [칸 키]: 문구 } | null`. 패널 `fieldIssueFor` 로 그대로 넘긴다. */
  panelFieldIssueFor,
  /* 휴가 메뉴(애드온)가 켜진 회사 — 휴직 사유가 필수가 된다(§3.2.1). */
  leaveAddon,
  onBulkDeactivate,
  /* 「여러 칸 한 번에 고치기」 (PW-901) — `onBulkEditFields(memberIds)`. 고른 사람들의
     여러 항목을 한 번에 고치는 창을 **부르는 쪽이** 연다. 이 캔버스는 창을 그리지 않는다:
     고칠 수 있는 항목·선택 적용 항목·직군/직렬 매핑은 화면의 규칙이라 디자인 부품이
     알 일이 아니다. 미주입이면 그 항목이 드롭다운에 없다. */
  onBulkEditFields,
  /* 「초대 보내기」 (PW-1331 · PW-1352) — `onInviteMembers(memberIds)`. 일괄은 고른 사람 전부, 미가입 행(`unjoined` · 퇴사 아님)의
     ⋯ 메뉴는 그 한 명을 넘긴다. 가입한 사람·퇴사자를 거르는 판정과 확인 창은 부르는 쪽이 한다. */
  onInviteMembers,
  /* 「선택한 줄 복사」 (pivit-work PW-3601) — 목록 뷰 `onCopySelectedRows` 로 그대로 넘긴다. */
  onCopySelectedRows,
  /* 편집 패널을 연 사람 (PW-1355) — `onOpenMember(memberId)`. 패널에만 쓰는 값(«재직 구간» 줄)을 부르는 쪽이
     그때 불러와 그 사람 행에 실어 준다(`employmentPeriodsNote`). 미주입이면 아무 일도 없다. */
  onOpenMember,
  /* 표에서 바로 고치기 (PW-1333 · admin-spec §3.1-G) — 목록 뷰의 `tableEdit` 계약 그대로 넘긴다. 캔버스가 더 쓰는 것:
       · `guard(m, run)` — 저장 전 칸이 있는 사람을 구성원 창 · 비활성화(퇴사 처리) · 대표 지정으로 열려 할 때
         부르는 쪽이 그 사람만 막는 확인을 띄우고, 통과하면 `run()` 한다.
       · `confirmLeave()` → Promise<boolean> — 다른 탭으로 옮기기 전에 묻는다(«고친 칸 N개가 사라져요»). */
  tableEdit,
  /* 「등록 취소」 (PW-1351 · admin-spec §3.1-D) — `onCancelRegistration(memberIds)`. 일괄 처리 맨 아래와
     미가입 행(`member.unjoined`)의 ⋯ 메뉴(«비활성화» 바로 아래 · pivit-work PW-4017)에 뜬다. 가입한 사람을 거르는 판정·확인 창은
     부르는 쪽이 한다. 미주입이면 두 자리 모두 없다. */
  onCancelRegistration,
  /* 구성원 상세 «로그인 보안» 2단계 인증 [초기화] (pivit-work PW-2320) — `(memberId, reason) => Promise` */
  onTwoFactorReset,
  /* 구성원 상세 «로그인 보안» [재설정 메일 보내기] (pivit-work PW-3567) — `(memberId) => Promise` */
  onPasswordResetMail,
  /* 일괄 처리 부분 실패 — 목록 뷰로 그대로 넘긴다(`EmployeesListView` 주석). */
  bulkFailure,
  onDismissBulkFailure,
  /* 그 창이 한 번에 받는 인원 상한 (PW-1330). 넘게 고르면 항목이 막히고 안내가 붙는다. */
  bulkEditFieldsMax,
  /* 일괄 처리 «소속 일괄 이동» (PW-2814 · admin-spec §3.1-G-1 ③) — `(memberIds, hiddenCount)`. 창은 부르는 쪽이 그린다.
     미주입이면 항목이 없다. `orgMoveMax` 를 넘게 체크하면 항목이 막히고 안내가 붙는다. */
  onBulkMoveAffiliations,
  orgMoveMax,
  /* 일괄 «소속 추가» 창을 부르는 쪽이 그린다 (pivit-work PW-3391) — `(memberIds)`. 아래 목록 뷰 주석 */
  onOpenBulkAppend,
  /**
   * 매니저 후보 `[{ id, label, leadLabel? }]`. 후보 규칙은 소비자가 서버와 맞춰 만든다.
   * `leadLabel` 은 그 후보가 조직장인 조직 경로 — 배정 판단 근거로 후보 행에 병기된다.
   */
  managerCandidates = EMPTY_ARRAY,
  /**
   * 미배정 탭 «조직장이 없는 조직» 경고 (PW-873).
   * `{ units: [{ unitId, memberIds }], ceoMemberIds }` — 매니저가 빈 사람을 원인별로 묶은 것.
   *
   * 분류 규칙(회사 카드 제외 · 조직장 본인은 위 조직부터 · 위 조직장이 채우면 경고 아님)은
   * 서버 매니저 계산과 같아야 해서 **소비자가** 만든다. 미주입이면 경고할 것이 없는 것으로 그린다.
   */
  leaderGaps = EMPTY_LEADER_GAPS,
  /* pivit-work PW-3628 — 미배정 관리 섹션 1 아래 `{ missing, empty }`(조직장 미지정 조직 · 빈 조직) · 전체 구성원 인원 합계
     `{ employed, inOrg, direct, unassigned, concurrent, resigned }`. 둘 다 부르는 쪽이 회사 전체로 센다 — 안 주면 그 줄이 없다. */
  leaderlessCounts = null,
  headcount = null,
  /** [조직장 지정] `(unitId) => void` — 조직단위 설정으로 보낸다. 미주입이면 버튼이 없다. */
  onGoAssignLeader,
  /* 조직단위 설정을 열 수 없는 어드민(p011 꺼짐)에게 줄 툴팁 — 오면 그 화면으로 가는 버튼이 비활성이 된다 (PW-2494). */
  goOrgUnitsBlockedTip,
  /* [조직도 스쿼드 뷰 →] — 편집 패널 스쿼드 칸에서 조직도 스쿼드 뷰로 보낸다(TC-ADM-084). */
  onGoSquadView,
  /**
   * 일괄 초대 발송 (PW-114). `(rows) => Promise<{sent, failed[]}>`.
   *
   * 미주입이면 두 진입점의 `+ 구성원 초대` 버튼이 아예 안 뜬다 — 콜백 없이 모달만
   * 열면 design-page 가 데모 모드로 돌아 **보낸 척**을 하게 된다.
   */
  onSendInvites,
  /** `{ limit, remaining }` — null 이면 좌석 조회 실패(발송은 허용, 서버가 최종 방어) */
  seats = null,
  /** 좌석 조회가 아직 안 끝났나 — 초대 창 머리글이 «확인 중»과 «못 불러왔어요»를 가른다(pivit-work PW-2695) */
  seatsLoading = false,
  /** `{ jobLevel: [], jobFamily: [], jobTitle: [], workLocation: [] }` — `jobTitle` 은 **직렬** */
  fieldOptions,
  /**
   * 직군 값 → 그 직군의 직렬 값 목록(§1-3-d). 초대 모달이 직렬 Select 를 이 표로
   * 좁히고 직군 미선택 시 잠근다(INV-3 · PW-412). 비면 좁히지 않는다.
   */
  laddersByFamily,
  /**
   * 직렬 값 → 그 직렬의 직무 값 목록(INV-8). 초대 CSV 의 `(직렬, 직무)` 짝을 본다(PW-902).
   * 비면 좁히지 않는다 — 서버가 짝을 판정한다.
   */
  dutiesByLadder,
  /** 초대 모달 문구 — i18n 은 소비자(pivit-work)가 소유한다. */
  inviteLabels,
  /** pivit-work PW-3506 — 초대 창 좌석 막힘 줄을 앱이 그린다(`AdminInviteModal` `renderSeatBlock`) · 연간 머리 «빈 자리». */
  renderInviteSeatBlock,
  inviteSeatsVacant = false,
  /**
   * 초대 창이 쓸 규칙 — 앱이 서버와 맞춰 넘긴다 (PW-1057). 그대로 초대 창 props 로 간다:
   * `{ emailValid, nameMaxLength, csvFieldLimits, resolveOrgPath, seatExemptEmails }`.
   * 안 넘기면 초대 창의 예전 판정 그대로다.
   */
  inviteRules,
  /** 초대 창 머리글 청구 안내 `{ text, emphasis }` — 그대로 초대 창 `billingNotice` 로 간다 (W60). */
  inviteBillingNotice = null,
  /** 초대 창의 좌석 차지 행 수가 바뀔 때 `(n) => void` — 초대 창 `onSeatNeedChange` 로 간다 (W60). */
  onInviteSeatNeedChange,
  onInviteSeatFreeChange,
  /** 좌석 부족 배너의 `결제·구독` 이동. */
  onGoBilling,
  /**
   * 협의 단가 **계약** 좌석 안내 (PW-344 ⑤). `accepted` 견적이 있을 때만 채워지고,
   * 정가 플랜은 `null` 이라 계약 표기가 하나도 뜨지 않는다.
   *
   * 🔴 **차단이 아니라 안내다.** 이 값은 어떤 `disabled` 조건에도 들어가지 않는다 —
   * 계약 상한을 넘어도 초대·재직 전환은 그대로 된다. Free 좌석 상한 게이팅
   * (`seats.remaining`)과 경로가 다르다: 협의 계약 고객은 이미 결제 중이고, 초과분은
   * 초과 단가로 청구될 뿐이다. 서버도 계약 상한으로 402 를 내지 않는다.
   *
   * `{ minSeats, maxSeats, overageSeatPrice, seatPrice, activeSeats, billedSeats }`
   */
  contract = null,
  /**
   * 목록 위 좌석·청구 요약 배너 (admin-spec §3.7). `null` 이면 배너가 없다(구독을 못 읽음).
   *
   * `{ planName, activeSeats, seatLimit, seatPrice, nextBillingDate, firstCycle,
   *    firstCycleDaysLeft, billingBlocked, seatCapReached }`
   *  - `firstCycle` 이면 「즉시 일할 청구 (잔여 N일분)」, 아니고 `nextBillingDate` 가 있으면
   *    「다음 청구일(날짜)에 반영」. 둘 다 아니면(무료) 청구 문구를 쓰지 않는다.
   *  - `billingBlocked`(유료인데 결제수단 없음)·`seatCapReached`(무료 상한) 이면 red 로 칠한다.
   *  - [결제·구독 →] 은 `onGoBilling` 이 있을 때만 선다.
   */
  billingSummary = null,
  /**
   * 초대 관리 탭 `+ 새 초대 발송` 을 끄는 사유 — 문자열이면 버튼이 꺼지고 그 글이 말풍선이 된다.
   * 좌석이 남지 않았을 때(무료 상한 도달 · 결제수단 없는 유료) 앱이 넘긴다. `null` 이면 켜져 있다.
   */
  inviteBlockedReason = null,
  /** 딥링크 `?invite=new` 로 모달이 열린 상태로 진입(§1 URL). */
  initialInviteOpen = false,
  /** pivit-work PW-3661 «AI와 함께 설정하기» — 초대 창 직접 입력에 채울 사람(AdminInviteModal `ai`). 줄이 오면 창을 연다. */
  inviteAi = null,
  onResendInvite,
  onCancelInvite,
  onCopyInviteLink,
  /* 기록 창 3종(HR 기록 · 연봉 이력 · 대표 확인)의 문구 (PW-576).
     폐기된 스프레드시트가 `sheetLabels` 로 받던 것과 **같은 묶음**이다 — 소비자는
     그때 넘기던 객체를 그대로 넘기면 된다. 창 셋이 시트에서 이 캔버스로 옮겨 왔다. */
  recordLabels,
  canViewSalary = false,
  gradeOptions,
  positionOptions,
  /** 목록 표 열 머리 정렬의 직급 · 직책 순서 — `{ jobLevel, jobPosition }` 각 값 배열(꺼 둔 값 포함 · 조직 설정 순서).
      PW-1545 · admin-spec §3.1 «직급 · 직책» — 라벨이 아니라 순번으로 줄 세운다. 안 주면 `gradeOptions` · `positionOptions`. */
  listSortOrders,
  /** 직위·고용형태 카탈로그 — 시트의 두 열로 그대로 내려간다(PW-463).
      빠뜨리면 두 열이 자유 텍스트로 폴백해 목록 뷰와 고를 수 있는 값이 갈린다. */
  rankOptions,
  employmentTypeOptions,
  /** 근무지(국가)·근무 위치(빌딩) 카탈로그 — 시트의 두 열로 그대로 내려간다(PW-503).
      근무 위치는 국가 > 도시 > 빌딩 세 층이고, 도시는 예부터 자유 텍스트 열이다. */
  countryOptions,
  buildingOptions,
  /** 담당 HRBP 후보 `[{ value: userId, label, disabled? }]` — 편집 패널의 «담당 HRBP» 칸 (PW-1345). */
  hrbpOptions,
  /** 내부 추천인 후보 · 불러오기 실패 · [다시 시도] — 편집 패널의 «내부 추천인» 칸 (pivit-work PW-3618). */
  legalEntities,
  referrerOptions,
  referrerOptionsFailed,
  onRetryReferrerOptions,
  /** 출퇴근 상품이 켜진 회사 — 목록 ⚙ 에 «출근 시간(최근)» 열(기본 숨김 · 값은 행의 `clockInLast` «YYYY-MM-DD HH:mm») (pivit-work PW-3747). */
  clockInColumn = false,
  /** 구성원 목록을 못 불러왔다(pivit-work PW-3628) — 호스트가 «불러오지 못했습니다 [다시 시도]»를 그린다. 받은 것이 없으니
      탭 숫자를 비우고 구성원 · 미배정 · 초대 탭 안쪽을 그리지 않는다 — 빈 배열을 «0명» · «조건에 맞는 구성원이 없습니다»로 읽지 않게. */
  loadFailed = false,
  /** 직종·직함 카탈로그 — 시트의 두 열로 그대로 내려간다(PW-502). */
  categoryOptions,
  businessTitleOptions,
  /**
   * 워크스페이스가 켠 선택 적용 항목 — `{ job_category, business_title }` (PW-502).
   *
   * 직종·직함은 **쓰지 않는 회사가 더 많아** 회사가 켜야 나타난다(§2-1-A, 기본 꺼짐).
   * 두 뷰(목록·스프레드시트)에 **같은 값**을 내려 준다 — 한쪽에만 주면 시트에서는
   * 채울 수 있는데 목록에서는 보이지 않는, 설명할 수 없는 상태가 생긴다.
   */
  optionalFields,
  // 직군 > 직렬 > 직무 3단 축 (PW-323). 편집 패널의 3단 연동 select 와 목록 필터가
  // 같은 축을 읽는다. 빠뜨리면 좁히기가 사라지고 자유 텍스트로 폴백한다.
  jobAxis,
  /* 직군·직렬·직무에 고를 값이 없을 때 편집 창의 [조직 설정 →] 이 부른다 (§3.5-A · PW-748).
     초대 창의 「옵션 없음」 칸도 같은 자리로 보낸다(초대 §2-2). */
  onOpenFieldOptions,
  /* 비활성 처리된 선택지 값 — 편집 창 칸 키 → 값 목록 (§3.5 · A3). 구성원이 지금 이 값을 갖고
     있으면 선택지에 `(비활성)` 을 붙여 그 값만 남긴다. 미주입이면 붙이지 않는다. */
  inactiveFieldValues,
  /* 저장 값 → 화면 글자 — `{ jobFamily: { unassigned: '미분류' } }` (PW-1595). 목록 직군 칸·직렬 칸
     말풍선·직군 필터, 편집 창 직군 칸·미등록 조합 안내가 이걸로 그린다. 고르기·저장은 저장 값 그대로다.
     미주입이면 저장 값을 그대로 그린다. */
  valueLabels,
  /** pivit-work PW-3931 — 초대 창만 쓰는 이름표(양식 예시 줄의 이름 · 주소까지). 안 넘기면 `valueLabels` 그대로다. */
  inviteValueLabels,
  /** 초대 창 CSV 가 읽는 기본 선택지 이름의 영어(pivit-work PW-4581). */
  csvOptionNamesEn = null,
  /* 초대 창 — 선택지·조직 조회가 실패했나와 다시 부르는 길 (초대 §3 · §8). */
  fieldOptionsFailed = false,
  onRetryFieldOptions,
  orgUnitsFailed = false,
  /* 스쿼드 원장을 못 받았다 — 목록 «스쿼드» 깔때기에 «선택지를 불러오지 못했어요»(pivit-work PW-3188). */
  squadsFailed = false,
  onRetryOrgUnits,
  onSaveMembers,
  /* ⛔ `onDeleteMember` 폐기 (PW-576) — 행을 지우는 것은 폐기된 시트에만 있었다.
     목록 행의 파괴적 동작은 «비활성화»(`onDeactivateMember`) 하나다(§3.1 행 액션). */
  /* 일괄 «소속 추가» — `(memberIds, unitIds) => Promise` (PW-373 → PW-576 로 잠시
     사라졌다가 PW-608 로 돌아왔다). 목록 표의 행 체크박스로 여러 명을 고른 뒤
     「일괄 처리」 드롭다운에서 부른다. 서버 계약은 **추가 전용**이라 교체 파라미터가
     없다 — 교체를 허용하면 겸직인 사람의 나머지 소속이 한 번에 사라진다(PW-326).
     미주입이면 드롭다운에 그 항목이 없다. */
  onAppendAffiliations,
  onLoadSalaryHistory,
  onAddSalaryHistory,
  /** 회사 «기본 통화» (`KRW`·`USD`·`JPY`·`EUR`) — 보상 이력 창 통화 칸의 시작값 (W69). 미주입이면 KRW. */
  defaultCurrency,
  /**
   * 여러 줄로 쌓이는 인사 기록을 넣고 고치고 지우는 콜백 묶음 (PW-920 재작업).
   * `{ onLoadTrainings, onAddTraining, onUpdateTraining, onDeleteTraining,
   *    onLoadBenefits, onSaveBenefits, onUpdateSalaryHistory, onDeleteSalaryHistory,
   *    confirmDelete }`
   * `confirmDelete({ kind: 'salary'|'training', label }) => Promise<boolean>` 를 넘기면 줄을
   * 지우기 전에 묻는다(PW-942) — false 면 아무것도 지우지 않는다.
   * — 수료한 교육 과정·복리후생은 HR 기록 창에, 계약 기간·초과근무 수당은 보상 이력 창에
   * 선다. 빠진 콜백의 자리는 그리지 않는다(교육·복리후생 묶음 / 줄마다 고치기·지우기).
   */
  hrRecordHandlers,
  /**
   * 회사가 주민등록번호 받기를 켰나 (PW-1923 · admin-spec §3.9-F-3 · §3.2.9). `false` 면 HR 기록 창의
   * 주민등록번호 줄을 그리지 않는다(비활성으로도 두지 않는다). 미주입이면 종전대로 보인다.
   */
  nationalIdEnabled = true,
  onLoadArchivedRecords,
  onDownloadArchivedRecords,
  /** 퇴사자 상세 «퇴사 사유» 칸 (pivit-work PW-1693) — `EmployeesEditPanel` 의 같은 이름 주석 참조. */
  offboardingReason,
  leftEvents,
  onLoadHrProfile,
  /** 「오늘」 `YYYY-MM-DD` — 보는 사람의 내 설정 타임존(PW-781). 인사 기록 생년월일 달력의 상한 (PW-1301) */
  today,
  // 시트가 HR 모달을 렌더하므로 여기서 함께 내려줘야 신원 편집이 열린다(PW-25).
  onSaveIdentity,
  /**
   * 개인정보 변경 이력 조회 (PW-460 §2-D). `(memberId, query) => Promise<{items, …}>`.
   * 미주입이면 편집 패널에 「변경 이력」 탭을 그리지 않는다 — 읽을 수 없는 탭을 두면
   * 「비어 있다」로 읽혀 더 나쁘다.
   */
  onLoadPersonalHistory,
  /**
   * 변경 사유를 받아야 할 때 호출부가 세우는 값 — `{ fields, onSubmit, onCancel }`.
   * 🔴 «언제» 필요한지는 서버가 정한다(422). 화면이 대상 필드 목록을 따로 들면 그 목록이
   * 낡는 순간 모달이 안 뜨고 저장만 실패한다.
   */
  changeReasonPrompt = null,
  // 대표(CEO) 지정·해제 — 전체 구성원 탭 시트로 내려간다. 권한이 없으면 미주입.
  onAssignCeo,
  onReleaseCeo,
  // 스쿼드 축(§1-5-b) — 전체 구성원 탭 시트의 별도 컬럼·선택 팝업으로 내려간다.
  // 원장 CRUD 는 조직도 스쿼드 뷰 전용이라 여기로 내려오지 않는다(SQ3).
  squadOptions,
  /* 저장 방식 안내 (PW-1350). 이 화면은 한 화면 안에 두 방식이 섞여 있다 —
     스쿼드·소속(조직장 지정) 팝업은 [적용]·버튼을 누르는 즉시 서버에 저장되고,
     편집 창은 아래 [저장]을 눌러야 반영된다. 편집 창 안의 [소속 변경] 팝업도
     즉시 저장이라 그 창의 [취소]로 되돌아가지 않는다. 그래서 머리 한 줄이 아니라
     방식이 갈리는 자리마다 붙인다. 안내 자체(문구·아이콘)는 소비자가 그려 넘긴다.
     미주입이면 아무것도 그리지 않는다. */
  instantSaveNotice,
  /* 목록 «소속» 칸 팝업에만 쓰는 안내(pivit-work PW-2999) — 미주입이면 instantSaveNotice. */
  orgSaveNotice,
  manualSaveNotice,
  onChangeSquads,
  // 명부 내보내기 — 탭 A(전체 구성원)에만 둔다. 미배정·초대 탭에는 두지 않는다(E10):
  // 미배정은 탭 A 의 `매니저=미배정` 필터로 같은 결과를 받을 수 있고,
  // 초대는 아직 구성원이 아니라 명부의 대상이 아니다.
  onExportRoster,
  exporting = false,
  exportRetry = null,
  onExportRetryClose,
  onExportPick,
  onExportGateChange,
  exportLabels,
  // 「전체 필드」 범위(PW-1913) — 어드민 화면만 켠다. 안 주면 항목이 없다.
  fullExport = false,
  // 「업로드 양식 그대로」 범위(PW-2057) — `{ columnCount, compAllowed }`. 안 주면 항목이 없다.
  uploadForm = null,
}) {
  /* `recordLabels` 는 기록 창 3종의 문구다 — 폐기된 시트가 `sheetLabels` 로 받던
     묶음이라 소비자가 그것을 그대로 넘길 수 있게 별도 prop 으로 받고, 여기서 한 번만
     합쳐 `labels.records` 로 내려보낸다(PW-576). */
  const labels = useMemo(
    () => merge(merge(DEFAULT_LABELS, providedLabels), recordLabels ? { records: recordLabels } : null),
    [providedLabels, recordLabels],
  );
  // 협의 단가 계약 표기 (PW-344 ⑤). 판정은 표기용이며 **어떤 disabled 조건에도
  // 들어가지 않는다** — 위 prop 주석의 이유 그대로다.
  const contractOverMax =
    Boolean(contract) &&
    contract.maxSeats != null &&
    contract.activeSeats > contract.maxSeats;
  const contractUnderMin =
    Boolean(contract) && contract.activeSeats < contract.minSeats;
  const [pickedTab, setTab] = useState(
    ['members', 'unassigned', 'invites', ...(appointmentsTab ? ['appointments'] : [])].includes(initialTab)
      ? initialTab
      : 'members',
  );
  // 고른 탭은 그대로 두고 그릴 때만 가린다 — 앱이 권한을 늦게 받아도 주소의 «초대 관리»로 돌아온다(PW-4497).
  const tab = pickedTab === 'invites' && !invitesTab ? 'members' : pickedTab;
  // 편집 패널이 열린 구성원 id. 패널은 표 **바깥**에 그린다 — 표 안에 두면 탭을
  // 옮길 때 패널까지 함께 묻힌다.
  const [editMemberId, setEditMemberId] = useState(null);
  /* 상세 페이지 (PW-2797). 이전/다음 순서는 들어온 순간 목록의 필터 · 정렬 결과로 고정한다 — 저장해 그 사람이 필터에서
     빠져도 순서와 분모가 그대로다(§3.2-D «이전 / 다음» · 정책서 E1). 목록을 거치지 않고 들어오면 전체 구성원 기본 순서. */
  const detailId = detailRoute?.memberId || null;
  const [detailSeq, setDetailSeq] = useState(null);
  const [detailEdit, setDetailEdit] = useState(false);
  const [detailEditKey, setDetailEditKey] = useState(0);
  const detailSyncKey = detailId ? `${detailId}|${detailRoute.tab || ''}|${detailRoute.editToken || ''}` : null;
  const [detailSynced, setDetailSynced] = useState(null);
  /* 사람이 바뀌면(들어올 때 · 이전/다음 · 목록으로) [취소]·저장이 넘겨준 값을 무효로 — «불러오는 중»부터(정책서 §4 · pivit-work PW-2924) */
  const [handoffFor, setHandoffFor] = useState(detailId);
  if (detailId !== handoffFor) {
    setHandoffFor(detailId);
    bumpHandoffEpoch();
  }
  if (detailSyncKey !== detailSynced) {
    setDetailSynced(detailSyncKey);
    /* 탭 · 사람을 옮기면 수정이 끝난다 — 바꾼 값은 버린다(확인 창 [저장하지 않고 이동] · 정책서 §4) */
    if (detailEdit) setDetailEditKey((k) => k + 1);
    setDetailEdit(Boolean(detailId && detailRoute.editToken));
  }
  /* 상세에서 저장해 명단을 다시 불러오는 동안에는 뒤에 숨긴 목록을 떼지 않는다 — 떼면 [목록으로] 때 스크롤이 맨 위로 간다 (pivit-work PW-4385) */
  const [listKept, setListKept] = useState(false);
  const keepList = loading && (listKept || (Boolean(detailId) && members.length > 0));
  if (keepList !== listKept) setListKept(keepList);
  const defaultSeq = useMemo(() => sortListMembers(members, null).map((m) => m.id), [members]);
  const detailOrder = detailId && detailSeq && detailSeq.includes(detailId) ? detailSeq : defaultSeq;
  const detailFound = Boolean(detailId) && members.some((m) => m.id === detailId);
  /* 목록의 재직상태(탭 숫자가 따라간다) · 상세가 열린 퇴사자(목록을 «전체»로 연다) — PW-3628. */
  const [listStatus, setListStatus] = useState((initialFilters ?? EMPTY_OBJECT).employmentStatus ?? STATUS_WORKING);
  /** 목록이 알려 준 «검색 옆 인원» — 목록을 아직 그리지 않았으면 null(재직상태로만 센 값을 쓴다) */
  const [listVisibleCount, setListVisibleCount] = useState(null);
  const revealTerminatedId = detailFound && members.some((m) => m.id === detailId && !isEmployedRow(m)) ? detailId : null;
  const onDetailNotFound = detailRoute?.onNotFound;
  useEffect(() => {
    if (detailId && !loading && members.length > 0 && !detailFound) onDetailNotFound?.();
  }, [detailId, loading, members.length, detailFound, onDetailNotFound]);
  const detailTab = (() => {
    const t = detailRoute?.tab;
    if (!t || !DETAIL_TABS.includes(t)) return 'person';
    return t === 'comp' && !canViewSalary ? 'person' : t;
  })();
  const seqAsk = useRef(0);
  const [seqWaiting, setSeqWaiting] = useState(false);
  const openDetail = (m, rows, later) => {
    const ask = ++seqAsk.current;
    const own = Array.isArray(rows) ? rows.map((r) => r.id) : null;
    setDetailSeq(own);
    /* 쪽만 받은 목록 — 이전/다음의 순서와 분모는 전원의 순서를 받은 뒤에 보인다. 못 받으면 보이던 쪽 안에서 넘긴다. */
    setSeqWaiting(Boolean(later));
    later?.catch(() => null).then((ids) => {
      if (ask !== seqAsk.current) return;
      if (ids) setDetailSeq(ids);
      setSeqWaiting(false);
    });
    detailRoute.onNavigate({ memberId: m.id, tab: 'person', replace: false });
  };
  /** 목록에서 한 사람을 연다 — 구성원 목록 이름 버튼 · 소속 미지정 탭 줄이 같은 길(PW-3451). */
  const openMemberFromList = (m, rows, later) => guardMember(m, () => {
    if (detailRoute) openDetail(m, rows, later);
    else setEditMemberId(m.id);
    onOpenMember?.(m.id);
  });
  /** 순서의 앞/뒤 사람 — 그 사이 등록 취소돼 없는 사람은 건너뛰고 알린다(정책서 E2) */
  /* 목록에는 아직 있는데 열어 보니 서버에 없던 사람(다른 창에서 등록 취소 · 404) — 다시 넘길 때도 건너뛴다 */
  const [goneIds, setGoneIds] = useState(() => new Set());
  const [lastStepDir, setLastStepDir] = useState(0);
  const stepDetail = (dir, alsoGone) => {
    const ids = new Set(members.map((m) => m.id));
    const gone = alsoGone ? new Set([...goneIds, alsoGone]) : goneIds;
    let i = detailOrder.indexOf(detailId) + dir;
    let skipped = Boolean(alsoGone);
    while (i >= 0 && i < detailOrder.length && (!ids.has(detailOrder[i]) || gone.has(detailOrder[i]))) { i += dir; skipped = true; }
    if (i < 0 || i >= detailOrder.length) return false;
    setLastStepDir(dir);
    detailRoute.onNavigate({ memberId: detailOrder[i], tab: detailTab, replace: true });
    if (skipped) detailRoute.onSkipped?.();
    return true;
  };
  /** 연 사람이 서버에 없다(404) — 넘겨 온 길이면 같은 쪽으로 한 칸 더 넘기고 알린다(정책서 E2 · 분모 그대로).
      주소로 바로 왔거나 그쪽에 더 없으면 목록 + «찾을 수 없어» 토스트(A7). */
  const onDetailGone = () => {
    const id = detailId;
    setGoneIds((prev) => new Set([...prev, id]));
    const dir = lastStepDir;
    if (dir && stepDetail(dir, id)) return;
    onDetailNotFound?.();
  };
  /* 호출부가 구성원 창을 여는 요청 (pivit-work PW-2349 · «임시저장» 묶음의 [이어서]) — `{ memberId, token }`.
     토큰이 바뀔 때 한 번 «구성원» 탭으로 옮겨 그 사람의 창을 연다. */
  const [openedToken, setOpenedToken] = useState(null);
  if (openMemberRequest && openMemberRequest.token !== openedToken) {
    setOpenedToken(openMemberRequest.token);
    setTab('members');
    setEditMemberId(openMemberRequest.memberId);
  }

  /* 목록 표에서 고른 사람 (PW-608).
     🔴 **목록 뷰가 아니라 여기가 정본이다.** 아래에서 `loading` 일 때 그 뷰를 로딩
     문구로 갈아 끼우므로, 뷰 안에 두면 새로고침 한 번에 체크가 말없이 풀린다 —
     소속·매니저를 한 번 고치기만 해도 그 새로고침이 돈다. */
  const [listSelectedIds, setListSelectedIds] = useState(() => new Set());
  /* 목록 표 열 머리 정렬 (PW-1545 · admin-spec §3.1 «정렬 · 고정 열»). 고른 사람과 같은 까닭으로 여기 든다 —
     목록 뷰는 새로고침마다 다시 생기는데, 저장 뒤 «정렬이 새 값으로 다시 적용»되어야 한다(§3.1-G «저장»).
     주소 · 세션에는 쓰지 않는다 — «정렬 상태는 저장하지 않는다. 화면에 다시 들어오면 해제»(§3.1 «기억»). */
  const [listSort, setListSort] = useState(null);
  // 일괄 처리 부분 실패가 새로 오면 고른 사람을 실패한 사람으로 갈아 끼운다(§3.1 · 목록 뷰 `bulkFailure` 주석).
  const [seenBulkFailure, setSeenBulkFailure] = useState(null);
  if (seenBulkFailure !== (bulkFailure ?? null)) {
    setSeenBulkFailure(bulkFailure ?? null);
    if (bulkFailure?.ids?.length) setListSelectedIds(new Set(bulkFailure.ids));
  }
  /* 대표(CEO) 지정·해제 확인 창 (§3.6-A · PW-576). 행 «⋯» 메뉴가 연다. */
  const [ceoConfirm, setCeoConfirm] = useState(null);
  // 탭 이동도 소비자에게 알린다 — 돌아왔을 때 보던 탭이 그대로여야 한다(PW-157).
  const moveTab = (id) => {
    setTab(id);
    onTabChange?.(id);
  };
  /* 표에서 고친 칸이 저장 전이면 다른 탭으로 가기 전에 묻는다 (PW-1333 · §3.1-G «화면을 떠날 때»). */
  const goTab = (id) => {
    if (id === tab || !tableEdit?.confirmLeave) { moveTab(id); return; }
    void tableEdit.confirmLeave().then((ok) => { if (ok) moveTab(id); });
  };
  const guardMember = (m, run) => (tableEdit?.guard ? tableEdit.guard(m, run) : run());
  /* [PW-114] 초대 발송 모달 — 탭 A `+ 구성원 초대` 와 탭 C `+ 새 초대 발송` 이
     **같은 모달**을 연다. 권한이 없거나 발송 콜백이 없으면 진입점 자체가 없다(§7). */
  const canInvite = (canSendInvites ?? canEdit) && typeof onSendInvites === 'function';
  const [inviteOpen, setInviteOpen] = useState(initialInviteOpen && canInvite);
  const openInvite = () => setInviteOpen(true);
  /* PW-3661 — 채울 사람이 왔는데 창이 닫혀 있으면 연다(창이 받아 채우고 바깥 줄을 걷는다) */
  const inviteAiWaiting = Boolean(inviteAi?.rows?.length) && canInvite;
  if (inviteAiWaiting && !inviteOpen) setInviteOpen(true);
  /* 재입사 초대 (PW-1355 · admin-spec §3.1 `⋯` 행 · 초대 §9 E8) — 그 퇴사자로 미리 채운 한 명으로 초대 창을 연다. */
  const [rehireOf, setRehireOf] = useState(null);
  const openRehire = (m) => {
    setRehireOf(m.email || null);
    setInviteOpen(true);
  };
  /* 재입사 대상 — 명부의 퇴사자 중 이메일이 남은 사람. 초대 창은 이 이메일을 넣은 행을 재입사 모드로 다룬다. */
  const rehireMembers = useMemo(
    () => members
      .filter((m) => m.employmentStatus === 'terminated' && !m.emailPurged && m.email)
      .map((m) => ({
        email: m.email,
        name: m.name,
        employeeCode: m.employeeCode || '',
        teamIds: Array.isArray(m.orgUnitIds) ? m.orgUnitIds : [],
        jobLevel: m.jobLevel || '',
        jobPosition: m.jobPosition || '',
        jobFamily: m.jobFamily || '',
        jobTitle: m.jobTitle || '',
        jobDuty: m.jobDuty || '',
        workLocation: m.workLocation || '',
        employmentType: m.employmentType || '',
        /* 완료 전(처리한 그날)만 — 완료 뒤에는 고정값만 미리 채운다 (pivit-work PW-2576 · 퇴사 정책 §5-G-1 · §5-L ⑥) */
        revertOpen: m.revertWindow?.state === 'open' && !m.revertWindow.completed,
        // 재입사 모드 안내의 «퇴사 취소 기간({date}까지)» (pivit-work PW-2142)
        revertUntil: null,
      })),
    [members],
  );

  const leaderGapIds = useMemo(
    () => new Set([
      ...(leaderGaps.ceoMemberIds ?? EMPTY_ARRAY),
      ...(leaderGaps.units ?? EMPTY_ARRAY).flatMap((g) => g.memberIds),
    ]),
    [leaderGaps],
  );
  const unassignedCount = useMemo(
    () =>
      members.filter(
        (m) =>
          isEmployedRow(m) &&
          // 배지는 «손볼 사람» 수다(기획 §3.0 합집합). 조직이 없는 사람 + 조직장이 빈
          // 조직·대표 미지정 때문에 매니저가 빈 사람(PW-873). 조직장이 비어도 위 조직장이
          // 매니저를 채우는 사람은 세지 않는다 — 그걸 세면 파트를 두는 회사는 늘 켜져 있다.
          (!hasOrgUnit(m) || leaderGapIds.has(m.id)),
      ).length,
    [members, leaderGapIds],
  );
  const pendingInviteCount = useMemo(
    () => invites.filter((i) => i.status === 'pending').length,
    [invites],
  );

  const tabs = [
    // 탭 숫자 = 검색 옆 인원 {N}명(admin-spec PW-3627 · David 2026-12-06) — 거르기 · 검색까지 같은 값. 목록을 그리기 전엔
    // 보이는 목록과 같은 재직상태로 센다 — 처음 값 «재직 중»이면 퇴사자를 뺀다(PW-3628).
    { id: 'members', label: labels.tabs.members, count: loadFailed ? null : (listVisibleCount ?? members.filter((m) => isListedMember(m) && statusPasses(listStatus, m)).length) },
    { id: 'unassigned', label: labels.tabs.unassigned, count: loadFailed ? null : unassignedCount, warn: !loadFailed && unassignedCount > 0 },
    ...(invitesTab
      ? [{ id: 'invites', label: labels.tabs.invites, count: loadFailed || invitesFailed ? null : pendingInviteCount }]
      : []),
    ...(appointmentsTab
      ? [{ id: 'appointments', label: labels.tabs.appointments, count: null }]
      : []),
  ];

  if (appointmentsTab?.takeover && tab === 'appointments' && !detailId) {
    return <div className="admin-emp-canvas">{appointmentsTab.render()}</div>;
  }

  // 탭 줄 — «?»(titleHelp)가 있으면 마지막 탭 바로 뒤에 붙인다
  const tabsNode = (
    <Tabs
      items={tabs.map((t) => ({
        value: t.id,
        label: (
          <span className="adm-tab-label">
            {t.label}
            {t.count != null && (
              <span className={`admin-emp-tab-count${t.warn ? ' is-warn' : ''}${tab === t.id ? ' is-active' : ''}`}>
                {t.count}
              </span>
            )}
          </span>
        ),
      }))}
      value={tab}
      onChange={goTab}
    />
  );

  /* 구성원 한 명의 창 — 종전 오른쪽 창과 상세 페이지(PW-2797)가 같은 칸 · 저장 경로를 쓴다 */
  const panelFor = (target, extra) => (
          <EmployeesEditPanel
            key={extra.key}
            page={extra.page}
            seatBlockFor={panelSeatBlockFor}
            fieldIssueFor={panelFieldIssueFor}
            member={target}
            affiliationLockedIds={affiliationLockedIds}
            managerRow={extra.page && target.managerId ? members.find((m) => m.id === target.managerId) : undefined}
            positionHelp={positionHelp}
            historyHelp={historyHelp}
            leaderUnitIds={(leaderUnitIdsByMember || {})[target.id] || EMPTY_ARRAY}
            onAskOrgLeader={canEdit ? onAskOrgLeader : undefined}
            onGoOrgUnit={canEdit ? onGoAssignLeader : undefined}
            goOrgUnitsBlockedTip={goOrgUnitsBlockedTip}
            squadOptions={squadOptions}
            squadLabels={labels.squadPicker}
            onGoSquadView={onGoSquadView}
            onOpenCeo={
              canEdit && onAssignCeo && onReleaseCeo && target.employmentStatus !== 'terminated'
                ? (mode) => setCeoConfirm({ row: target, mode })
                : undefined
            }
            orgUnits={orgUnits}
            labels={labels}
            canEdit={canEdit}
            renderAvatar={renderAvatar}
            gradeOptions={gradeOptions ?? EMPTY_ARRAY}
            positionOptions={positionOptions ?? EMPTY_ARRAY}
            onClose={extra.onClose}
            onSave={onSaveMembers}
            onRehireMember={canEdit && canInvite ? openRehire : undefined}
            onTwoFactorReset={onTwoFactorReset}
            onPasswordResetMail={onPasswordResetMail}
            onChangeAffiliations={onChangeAffiliations}
            appointmentTypeOptions={canEdit ? appointmentTypeOptions : undefined}
            inferAppointmentType={inferAppointmentType}
            onBeforeAppoint={onBeforeAppoint}
            appointmentFlow={canEdit ? appointmentFlow : undefined}
            seatFields={seatFields}
            memberAssets={memberAssets}
            memberPerformance={memberPerformance}
            memberLeave={memberLeave}
            memberAttendance={memberAttendance}
            /* 재직 상태별 날짜 칸(§3.2.1) — HR 기록 모달과 **같은** 조회·저장 경로다.
               미주입이면(어드민 아님) 그 칸을 아예 그리지 않는다. */
            onLoadHrProfile={onLoadHrProfile}
            leaveAddon={leaveAddon}
            today={today}
            onSaveIdentity={onSaveIdentity}
            onLoadPersonalHistory={onLoadPersonalHistory}
            instantSaveNotice={instantSaveNotice}
            manualSaveNotice={manualSaveNotice}
            /* PW-576 — 폐기된 시트가 받던 카탈로그·기록 콜백이 그대로 패널로 간다.
               같은 값을 두 화면이 다른 목록으로 고르던 상태가 없어졌으므로, 여기가
               그 값들을 고치는 유일한 자리다. */
            rankOptions={rankOptions ?? EMPTY_ARRAY}
            categoryOptions={categoryOptions ?? EMPTY_ARRAY}
            businessTitleOptions={businessTitleOptions ?? EMPTY_ARRAY}
            employmentTypeOptions={employmentTypeOptions ?? EMPTY_ARRAY}
            countryOptions={countryOptions ?? EMPTY_ARRAY}
            buildingOptions={buildingOptions ?? EMPTY_ARRAY}
            workLocationOptions={fieldOptions?.workLocation ?? EMPTY_ARRAY}
            hrbpOptions={hrbpOptions ?? EMPTY_ARRAY}
            legalEntities={legalEntities}
            referrerOptions={referrerOptions === null ? null : referrerOptions ?? EMPTY_ARRAY}
            referrerOptionsFailed={!!referrerOptionsFailed}
            onRetryReferrerOptions={onRetryReferrerOptions}
            jobAxis={jobAxis}
            onOpenFieldOptions={onOpenFieldOptions}
            inactiveFieldValues={inactiveFieldValues}
            valueLabels={valueLabels}
            optionalFields={optionalFields ?? NO_OPTIONAL_FIELDS}
            canViewSalary={canViewSalary}
            onLoadSalaryHistory={onLoadSalaryHistory}
            onAddSalaryHistory={onAddSalaryHistory}
            defaultCurrency={defaultCurrency}
            hrRecordHandlers={hrRecordHandlers}
            nationalIdEnabled={nationalIdEnabled}
            onLoadArchivedRecords={onLoadArchivedRecords}
            onDownloadArchivedRecords={onDownloadArchivedRecords}
            offboardingReason={offboardingReason}
            leftEvents={leftEvents}
          />
  );

  return (
    <div className="admin-emp-canvas">
      {/* 상세 페이지가 열리면 목록은 숨기기만 한다 — [목록으로] 때 필터 · 정렬 · 쪽 · 켠 열이 그대로다(§3.2-D «주소») */}
      <div className="admin-emp-canvas-list" hidden={Boolean(detailRoute && detailId) || undefined}>
      {billingSummary && (
        <BillingSummaryBanner summary={billingSummary} labels={labels.billingSummary} onGoBilling={onGoBilling} />
      )}
      {/* 협의 단가 계약 좌석 안내 (PW-344 ⑤). 정가 플랜에는 이 배너가 아예 없다. */}
      {contract && (
        <div
          data-testid="employees-contract-banner"
          style={{
            border: `1px solid ${contractOverMax ? '#FDE68A' : '#E2E8F0'}`,
            background: contractOverMax ? '#FFFBEB' : '#F8FAFC',
            borderRadius: 12,
            padding: '11px 14px',
            fontSize: 12.5,
            lineHeight: 1.7,
            color: '#0F172A',
          }}
        >
          <span style={{ color: '#64748B' }}>{labels.contract.seatsLabel} </span>
          <b>{labels.contract.seatsValue(contract.minSeats, contract.maxSeats)}</b>
          <span style={{ color: '#64748B' }}> · {labels.contract.billedLabel} </span>
          <b>{labels.contract.billedValue(contract.billedSeats)}</b>
          {contractUnderMin && (
            <span style={{ color: '#94A3B8' }}>
              {' '}
              {labels.contract.underMinReason(contract.minSeats)}
            </span>
          )}
          {/* 🔴 상한 초과는 **경고 줄**이지 차단이 아니다. 배경을 red 로 물들이면
              문구와 무관하게 「막혔다」로 읽히므로 amber 로 둔다. */}
          {contractOverMax && (
            <div style={{ marginTop: 6, color: '#B45309', fontWeight: 600 }}>
              {labels.contract.overMax(
                contract.maxSeats,
                contract.overageSeatPrice ?? contract.seatPrice,
              )}
            </div>
          )}
        </div>
      )}
      <div className="tl-tabs-row adm-tabs-row">
        {/* 줄이 양 끝으로 벌리므로(space-between) «?»는 탭과 한 묶음에 넣어 마지막 탭 바로 뒤에 붙인다 */}
        {titleHelp ? (
          <div className="tvh-help-group">
            {tabsNode}
            {titleHelp}
          </div>
        ) : (
          tabsNode
        )}
      </div>

      {loading && !keepList ? (
        <LoadingState>{labels.loading}</LoadingState>
      ) : (loadFailed && tab !== 'appointments') || (invitesFailed && tab === 'invites') ? null : tab === 'members' ? (
        <div data-testid="employees-view-list">
            <EmployeesListView
            serverList={serverList}
            headcount={headcount}
            rowEditHidden={rowEditHidden}
            onStatusChange={setListStatus}
            onVisibleCountChange={setListVisibleCount}
            revealTerminatedId={revealTerminatedId}
            members={members}
            orgUnits={orgUnits}
            labels={labels}
            canEdit={canEdit}
            pageSize={pageSize}
            renderAvatar={renderAvatar}
            // 직군>직렬>직무 좁히기 — 편집 패널의 3단 연동 select 와 같은 축이다.
            jobAxis={jobAxis}
            valueLabels={valueLabels}
            canViewSalary={canViewSalary}
            legalEntities={legalEntities}
            referrerHidden={referrerOptions === null}
            clockInColumn={clockInColumn}
            managerCandidates={managerCandidates}
            optCols={listOptCols}
            onOptColsChange={onListOptColsChange}
            optColsBefore={listOptColsBefore}
            extraCols={extraCols}
            leaderUnitIdsByMember={leaderUnitIdsByMember}
            onToggleOrgLeader={canEdit ? onToggleOrgLeader : undefined}
            onChangeAffiliations={onChangeAffiliations}
            affiliationApproval={canEdit ? affiliationApproval : undefined}
            affiliationLockedIds={affiliationLockedIds}
            /* 같은 사람을 다른 길로 고칠 때(PW-1333 · §3.1-G 권고 2) — 저장 전 칸이 있는 사람만 막는다 */
            onOpenEdit={openMemberFromList}
            onDeactivate={canEdit && onDeactivateMember ? (m) => guardMember(m, () => onDeactivateMember(m)) : undefined}
            onCancelOffboarding={canEdit ? onCancelOffboarding : undefined}
            onAssignManager={onAssignManager}
            onCsvUpload={onCsvUpload}
            // 스쿼드 원장 — 배정 값에 이름이 없어 원장 없이는 열도 필터도 빈다(PW-411).
            squadOptions={squadOptions}
            // 깔때기 선택지를 따로 받는 목록의 실패 — 그 깔때기 목록 자리에 안내 한 줄(pivit-work PW-3188)
            squadsFailed={squadsFailed}
            orgUnitsFailed={orgUnitsFailed}
            fieldOptionsFailed={fieldOptionsFailed}
            // 스쿼드 배정 편집(PW-438) — 없으면 스쿼드 칸이 죽은 자리가 된다.
            onChangeSquads={onChangeSquads}
            instantSaveNotice={instantSaveNotice}
            orgSaveNotice={orgSaveNotice}
            // 선택 적용 항목(PW-502) — 회사가 켠 것만 열이 선다.
            optionalFields={optionalFields ?? NO_OPTIONAL_FIELDS}
            // 명부 내보내기(PW-411).
            onExportRoster={onExportRoster}
            exportRetry={exportRetry}
            onExportRetryClose={onExportRetryClose}
            onExportPick={onExportPick}
            onExportGateChange={onExportGateChange}
            exporting={exporting}
            exportLabels={exportLabels}
            fullExport={fullExport}
            uploadForm={uploadForm}
            /* 보던 상태 되살리기 (PW-157) — 시트가 들고 있던 계약이 목록으로 왔다. */
            initialSearch={initialSearch}
            initialFilters={initialFilters ?? EMPTY_OBJECT}
            onViewStateChange={onViewStateChange}
            /* 고른 사람 (PW-608) — 새로고침으로 이 뷰가 사라졌다 다시 생겨도 남는다. */
            selectedIds={listSelectedIds}
            onSelectedIdsChange={setListSelectedIds}
            sort={listSort}
            onSortChange={setListSort}
            sortOrders={listSortOrders ?? { jobLevel: gradeOptions ?? EMPTY_ARRAY, jobPosition: positionOptions ?? EMPTY_ARRAY }}
            /* 일괄 «소속 추가» (PW-608) — 미주입이면 「일괄 처리」 드롭다운에 항목이
               없고, 항목이 하나도 없으면 드롭다운 자체가 뜨지 않는다. */
            onAppendAffiliations={canEdit ? onAppendAffiliations : undefined}
            /* 「일괄 처리」 나머지 3종 (PW-610 · §3.1). 매니저 일괄 배정은 탭 B 가 쓰던
               **같은 콜백**을 그대로 탄다 — 두 화면이 다른 경로로 배정하면 규칙이 갈린다. */
            onAssignManagerBulk={canEdit ? onAssignManagerBulk : undefined}
            onBulkChangeStatus={canEdit ? onBulkChangeStatus : undefined}
            onBulkDeactivate={canEdit ? onBulkDeactivate : undefined}
            /* 「여러 칸 한 번에 고치기」 (PW-901) — 고른 사람 id 만 넘긴다. */
            onBulkEditFields={canEdit ? onBulkEditFields : undefined}
            onInviteMembers={canEdit ? onInviteMembers : undefined}
            onCopySelectedRows={canEdit ? onCopySelectedRows : undefined}
            onCancelRegistration={canEdit ? onCancelRegistration : undefined}
            bulkFailure={bulkFailure}
            onDismissBulkFailure={onDismissBulkFailure}
            onRehireMember={canEdit && canInvite ? openRehire : undefined}
            bulkEditFieldsMax={bulkEditFieldsMax}
            onBulkMoveAffiliations={canEdit ? onBulkMoveAffiliations : undefined}
            onOpenBulkAppend={canEdit ? onOpenBulkAppend : undefined}
            orgMoveMax={orgMoveMax}
            /* 대표 지정 — 두 콜백이 다 있어야 행 메뉴에 항목이 선다(§3.6-A). */
            onOpenCeo={
              canEdit && onAssignCeo && onReleaseCeo
                ? (m, mode) => guardMember(m, () => setCeoConfirm({ row: m, mode }))
                : undefined
            }
            tableEdit={tableEdit}
          />
        </div>
      ) : tab === 'appointments' && appointmentsTab ? (
        <div data-testid="employees-view-appointments">{appointmentsTab.render()}</div>
      ) : tab === 'unassigned' ? (
        <UnassignedTab
          members={members}
          orgUnits={orgUnits}
          labels={labels}
          renderAvatar={renderAvatar}
          onAssignOrgUnit={onAssignOrgUnit}
          onChangeAffiliations={onChangeAffiliations}
          affiliationApproval={affiliationApproval}
          affiliationLockedIds={affiliationLockedIds}
          leaderGaps={leaderGaps}
          leaderlessCounts={leaderlessCounts}
          onGoAssignLeader={canEdit ? onGoAssignLeader : undefined}
          goOrgUnitsBlockedTip={goOrgUnitsBlockedTip}
          rowEditHidden={rowEditHidden}
          onOpenMember={openMemberFromList}
          /* 대표는 전체 구성원 행 메뉴에서 지정한다 — 그 메뉴가 서는 조건과 같게 건다. */
          onGoAssignCeo={canEdit && onAssignCeo && onReleaseCeo ? () => goTab('members') : undefined}
        />
      ) : (
        <InvitesTab
          invites={invites}
          labels={labels}
          canEdit={canInvite}
          inviteBlockedReason={inviteBlockedReason}
          onOpenInvite={openInvite}
          onResendInvite={onResendInvite}
          onCancelInvite={onCancelInvite}
          onCopyInviteLink={onCopyInviteLink}
        />
      )}

      </div>
      {detailRoute && detailId && (() => {
        const target = members.find((m) => m.id === detailId);
        // 덜 받은 줄(서버 모드 · PW-1137)로는 창을 열지 않는다 — 빈 칸이 저장되지 않게. 다 받을 때까지 «불러오는 중»
        if (!target || target.partialRow) return loading || target?.partialRow ? <LoadingState>{labels.loading}</LoadingState> : null;
        if (seqWaiting) return <LoadingState>{labels.loading}</LoadingState>;
        const pos = detailOrder.indexOf(detailId) + 1;
        return panelFor(target, {
          key: `${target.id}:${detailEditKey}`,
          onClose: detailRoute.onBack,
          page: {
            tab: detailTab,
            onTab: (t) => detailRoute.onNavigate({ memberId: detailId, tab: t, replace: true }),
            editing: detailEdit,
            editKey: detailEditKey,
            onEdit: () => setDetailEdit(true),
            onCancel: () => { setDetailEdit(false); setDetailEditKey((k) => k + 1); detailRoute.onEditCanceled?.(detailId); },
            onSaved: (o) => {
              setDetailEdit(false);
              setDetailEditKey((k) => k + 1);
              if (o?.draft) detailRoute.onDraftSaved?.();
            },
            pos: Math.max(pos, 1),
            total: detailOrder.length,
            canPrev: pos > 1,
            canNext: pos > 0 && pos < detailOrder.length,
            onPrev: () => stepDetail(-1),
            onNext: () => stepDetail(1),
            onGone: onDetailGone,
            onBack: detailRoute.onBack,
            canViewComp: canViewSalary,
            confirmLeave: detailRoute.confirmLeave,
            onDirtyChange: detailRoute.onDirtyChange,
          },
        });
      })()}

      {/* 목록 뷰의 단건 편집 패널 — 두 뷰 바깥에 그린다(위 hidden 주석 참조).
          `members` 가 갱신되면 그 최신 행으로 다시 찾는다 — 저장 직후 부모가
          재조회하면 옛 객체를 붙들고 있던 패널이 방금 저장한 값을 안 보여준다.
          탭을 옮기면 감춘다 — 미배정·초대 탭 위에 남의 화면의 패널이 떠 있으면 안 된다. */}
      {!detailRoute && editMemberId && tab === 'members' && (() => {
        const target = members.find((m) => m.id === editMemberId);
        if (target?.partialRow) return <LoadingState>{labels.loading}</LoadingState>;
        if (!target) return null;
        return panelFor(target, { onClose: () => setEditMemberId(null) });
      })()}

      {/* 변경 사유 모달 — 서버가 「사유가 필요하다」고 답했을 때만 뜬다(§2-D-4). */}
      {changeReasonPrompt && (
        /* `seq`: 앱이 창을 새로 띄울 때마다 바뀐다 — 잠가 둔 창 위에 새로 물을 때 사유 칸이 앞 글을 들지 않게(pivit-work PW-2924) */
        <ChangeReasonModal key={changeReasonPrompt.seq ?? 0} prompt={changeReasonPrompt} labels={labels} />
      )}

      {/* 초대 발송 모달 — 탭 A·탭 C 두 진입점이 **공유**한다(§1).
          직급 선택지는 캔버스가 이미 받는 `gradeOptions` 를 기본으로 쓰고,
          직군·직렬·근무지는 `fieldOptions` 로, 직군↔직렬 매핑은 `laddersByFamily`
          로 받는다(직렬 2단 연동 · PW-412). */}
      {/* 대표 지정·해제 확인 창 — 폐기된 시트에서 옮겨 온 그대로다(PW-576 · §3.6-A).
          실패해도 닫지 않고 창 안에 사유를 띄운다. */}
      {ceoConfirm && onAssignCeo && onReleaseCeo && (
        <CeoConfirmModal
          row={ceoConfirm.row}
          mode={ceoConfirm.mode}
          otherCeoNames={members.filter((m) => m.isCeo && m.id !== ceoConfirm.row.id).map((m) => m.name)}
          labels={labels.records}
          positionOptions={positionOptions ?? EMPTY_ARRAY}
          onOpenFieldOptions={onOpenFieldOptions}
          onConfirm={(opts) =>
            ceoConfirm.mode === 'assign'
              ? onAssignCeo(ceoConfirm.row.id, opts)
              : onReleaseCeo(ceoConfirm.row.id)
          }
          onClose={() => setCeoConfirm(null)}
        />
      )}

      {inviteOpen && canInvite && (
        <AdminInviteModal
          open
          canInviteAdmin={canInviteAdmin}
          valueLabels={inviteValueLabels ?? valueLabels}
          csvOptionNamesEn={csvOptionNamesEn}
          onClose={() => { setInviteOpen(false); setRehireOf(null); }}
          onSend={onSendInvites}
          orgUnits={orgUnits}
          existingEmails={emailsWhere(members, (m) => inviteBlockOf(m) === 'joined')}
          // [PW-1331 · V5] 가입 전 구성원은 «이미 멤버»로 막고 목록 «초대 보내기»를 안내, 퇴사자는 막는다 — 호스트가 판정을 넘길 때만.
          resendEmails={emailsWhere(members, (m) => m.inviteBlock === null)}
          terminatedEmails={emailsWhere(members, (m) => m.inviteBlock === 'terminated')}
          referrerBlockedEmails={emailsWhere(members, (m) => m.employmentStatus === 'other')}
          // [PW-1355] 퇴사자 이메일은 막지 않고 재입사 모드 — 재입사 대상이 위 막기보다 먼저다.
          rehireMembers={rehireMembers}
          rehireOf={rehireOf}
          // 상급자 칸이 찾는 명부는 종전 그대로(퇴사자만 뺀다) — 「이미 구성원」과 기준을
          // 나눈다. 비활성 계정을 상급자로 적을 수 있나는 이 카드가 정할 일이 아니다.
          supervisorEmails={members
            .filter((m) => m.employmentStatus !== 'terminated')
            .map((m) => m.email)
            .filter(Boolean)}
          // 직접 입력 «상급자» 칸의 후보(PW-1310) — 위 명부와 같은 기준(퇴사자만 뺀다)에 이름을 붙인다.
          supervisorCandidates={members
            .filter((m) => m.employmentStatus !== 'terminated' && m.email)
            .map((m) => ({ email: m.email, name: m.name }))}
          pendingEmails={invites
            .filter((i) => i.status === 'pending')
            .map((i) => i.email)
            .filter(Boolean)}
          // V6 [재발송] — 초대 관리 탭의 [재발송]과 같은 호출(초대 §4-6)
          onResendPending={onResendInvite ? (email) => {
            const inv = invites.find((i) => i.status === 'pending'
              && String(i.email || '').trim().toLowerCase() === email);
            return inv ? onResendInvite(inv.id) : Promise.reject(new Error('no pending invite'));
          } : undefined}
          seats={seats}
          seatsLoading={seatsLoading}
          contract={contract}
          fieldOptions={{
            jobLevel: gradeOptions ?? [],
            jobCategory: categoryOptions ?? [],
            ...(fieldOptions || {}),
          }}
          laddersByFamily={laddersByFamily}
          dutiesByLadder={dutiesByLadder}
          fieldOptionsFailed={fieldOptionsFailed}
          onRetryFieldOptions={onRetryFieldOptions}
          orgUnitsFailed={orgUnitsFailed}
          onRetryOrgUnits={onRetryOrgUnits}
          onOpenFieldOptions={onOpenFieldOptions}
          // 초대 CSV 의 스쿼드·상급자 칸(PW-902) — 스쿼드 칸은 목록에 있는 이름만, 상급자 칸은
          // 주 소속 조직에 조직장이 있으면 쓰이지 않는다고 안내한다.
          squadNames={(squadOptions || []).map((sq) => sq.name).filter(Boolean)}
          headTeamIds={[...new Set(Object.values(leaderUnitIdsByMember || {}).flat().map(String))]}
          // [PW-2348] 조직 → 지금 조직장 — 조직장 체크 아래 교체 안내 · 보낼 때 본 조직장
          teamHeads={teamHeadsOf(leaderUnitIdsByMember, members)}
          // 직종은 조직이 켰을 때만 받는다(PW-644). 목록 열과 같은 스위치·같은 직종 목록을 쓴다.
          jobCategoryEnabled={optionalFields?.job_category === true}
          onGoBilling={onGoBilling}
          renderSeatBlock={renderInviteSeatBlock}
          seatsVacant={inviteSeatsVacant}
          {...(inviteRules || {})}
          billingNotice={inviteBillingNotice}
          onSeatNeedChange={onInviteSeatNeedChange}
          onSeatFreeChange={onInviteSeatFreeChange}
          labels={inviteLabels}
          ai={inviteAi}
        />
      )}
      {bulkStatusReason && onBulkStatusReasonApply && (
        <BulkStatusReasonModal
          pending={bulkStatusReason}
          labels={labels}
          onClose={onBulkStatusReasonClose}
          onApply={onBulkStatusReasonApply}
        />
      )}
      {bulkLeave && onBulkLeaveApply && (
        <BulkLeaveModal
          split={bulkLeave.split}
          labels={labels}
          leaveAddon={leaveAddon}
          today={bulkLeave.today || today}
          onClose={onBulkLeaveClose}
          onApply={onBulkLeaveApply}
        />
      )}
    </div>
  );
}

/**
 * 구성원 창 발령 묶음의 조직 변경 승인 안내 한 줄 (pivit-work PW-2597 · 발령 이력 정책 §2 «승인 안내»).
 * 입력이 바뀌면 호출부가 `key` 를 바꿔 새로 연다 — 한 번 부르고, 받은 글을 정보 톤 안내(`admin-emp-manager-note`)로 그린다.
 * 못 받거나 빈 글이면 그리지 않는다(확정 때 서버가 같은 판정으로 다시 잰다).
 */
function PanelApprovalNotice({ load }) {
  const [text, setText] = useState(null);
  const loadRef = useRef(load);
  useEffect(() => {
    let alive = true;
    Promise.resolve(loadRef.current()).then(
      (v) => { if (alive) setText(v || null); },
      () => { if (alive) setText(null); },
    );
    return () => { alive = false; };
  }, []);
  if (!text) return null;
  return (
    <div className="admin-emp-manager-note" data-testid="employees-panel-approval-notice">
      {text}
    </div>
  );
}

/** 휴직 세 칸 — «휴직»을 고를 때 빈 칸으로 여는 값과 되돌릴 때 저장된 값을 꺼내는 자리(pivit-work PW-3236) */
const LEAVE_FIELDS = ['leaveStartDate', 'leaveEndDate', 'leaveOfAbsenceReason'];
const BLANK_LEAVE = Object.fromEntries(LEAVE_FIELDS.map((f) => [f, '']));
function pickLeave(identity) {
  return Object.fromEntries(LEAVE_FIELDS.map((f) => [f, identity?.[f] ?? '']));
}

/** 상세 패널이 쓰는 신원 칸 — HR 프로필 응답에서 꺼낸다(처음 불러오기 · 먼저 그리기가 같은 모양) */
function identityFromProfile(profile) {
  const src = profile?.identity || {};
  const loaded = {};
  for (const f of IDENTITY_DATE_FIELDS) loaded[f] = toDateInput(src[f]);
  for (const f of IDENTITY_TEXT_FIELDS) loaded[f] = src[f] ?? '';
  loaded[SERVICE_START_FIELD] = toDateInput(src[SERVICE_START_FIELD]);
  /* 현 고용형태 시작일 — 계약 시작일이 따르는 날을 셀 때만 읽는다(PW-3194). 고치는 칸은 HR 칸(HrProfileInline)이라 이 패널은 보내지 않는다 */
  loaded.employmentTypeStartDate = toDateInput(src.employmentTypeStartDate);
  return loaded;
}

/**
 * 먼저 그린 값(`was`)으로 연 칸에 새로 불러온 값(`loaded`)이 오면 — 손댄 칸(`draft[k] !== was[k]`)만 남기고 나머지는 새 값으로
 * (pivit-work PW-2924 4회차 · 적대적 리뷰 Major). 안 건드린 칸의 옛 값이 «바꾼 값»으로 실리면 그 사이 다른 곳이 바꾼 값을 덮는다.
 */
export function mergeRefreshedDraft(draft, was, loaded) {
  if (!draft || !was || draft === was) return loaded;
  return Object.fromEntries(Object.keys(loaded).map((k) => [k, draft[k] === was[k] ? loaded[k] : draft[k]]));
}
