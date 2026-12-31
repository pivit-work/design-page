import { useId, useState, useMemo, useRef, useCallback, useEffect } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Chip from '../shared/Chip.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import Button from '../shared/Button.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { applyJobAxisChange, jobAxisNoticeText, JOB_AXIS_DEFAULT_LABELS } from './jobAxis.js';
import JobAxisSelect from './JobAxisSelect.jsx';
import { IconUpload } from './employeesIcons.jsx';
import DateInput from '../shared/DateInput.jsx';
import {
  LockGlyph, ChevronDownGlyph, ChevronRightGlyph, ChevronUpGlyph,
  ClockGlyph, DownloadGlyph, InfoGlyph,
} from '../shared/lineIcons.jsx';
import { Panel, StatStrip, NoticeLines, FrameTable } from '../frames/index.js';
import { groupHistoryRows } from './appointmentHistoryRows.js';
import Tabs from '../shared/Tabs.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import { readCsvFileText } from '../shared/csvFileText.js';
import Pagination from '../shared/Pagination.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import LoadingState from '../shared/LoadingState.jsx';
import Skeleton, { SkeletonList } from '../shared/Skeleton.jsx';
import Select from '../shared/Select.jsx';
import SearchSelect from '../shared/SearchSelect.jsx';
import OrgChartTreeView from '../orgchart/OrgChartTreeView.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { rowOpenProps, useRowFocusReturn } from '../shared/rowOpen.js';
import { BadgeCap } from '../shared/RowBadgeCap.jsx';
import RowDrawer from '../shared/RowDrawer.jsx';
import { failureText } from '../shared/notifiedFailure.js';
import OrgSnapshotTurnoverView, { TURNOVER_DEFAULT_LABELS } from './OrgSnapshotTurnoverView.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';
import { dayInText, rangeMark } from '../shared/displayDay.js';

/**
 * OrgSnapshotCanvas — 어드민 "조직 스냅샷" 화면 Pure 컴포넌트.
 * pivit-specs 의 org-snapshot-views.jsx 시안을 design-page 정본으로 포팅.
 *
 * 4 서브뷰 (상단 탭으로 전환):
 *   - snapshot : 조직 현황 스냅샷 (요약 카드 + 조직트리/고용/직군/연령 탭 + CSV 내보내기)
 *   - single   : 인사발령 단건 (대상자 검색 + 변경 항목 + 변경 전/후)
 *   - bulk     : 인사발령 대량 (3-step: 항목선택 → 파일업로드 → 검증/확정)
 *   - history  : 발령 이력 (테이블 + 화면 가운데 상세 창)
 *
 * 모든 데이터·라벨은 props 로 받는다 (page wrapper 가 fetch·매핑·i18n·persist·CSV 소유).
 * UI 상태(현재 탭/검색/선택 항목/스텝/파일 파싱/선택 행)만 내부에서 관리한다.
 * 스타일은 design-page 토큰 기반 src/admin.css (.admin-snap-*) 클래스.
 * 호스트 앱은 `@pivit-work/design-page/styles/admin.css` 를 import 해야 한다.
 */

const DEFAULT_LABELS = {
  /* 직군 → 직렬 → 직무 3단 연동 안내·빈 목록 사유 (§3.5-A · PW-748) */
  ...JOB_AXIS_DEFAULT_LABELS,
  views: {
    snapshot: '조직 스냅샷',
    single: '발령 단건',
    bulk: '발령 대량',
    history: '발령 이력',
    asof: 'As Of',
  },
  loading: '불러오는 중…',
  // 현황 스냅샷
  statusTitle: '조직 현황',
  /** 숫자 칸 줄 · 인원 나무 머리 · 연령 요약(PW-3134) */
  statusSummaryLabel: '요약',
  treeOrg: '조직',
  treeCount: '인원',
  treePct: '비율',
  treeExpand: '펼치기',
  treeCollapse: '접기',
  ageSummaryLabel: '관공서 기준 집계',
  statusSubtitle: '인사 정보 기준 스냅샷',
  queryDate: '조회일',
  applyDate: '적용',
  export: '내보내기 (CSV)',
  exportRoster: '원본 명단',
  exportRosterHint: '조회일 기준 재직자 전원 1인 1행',
  exportSummary: '현재 탭 집계',
  exportSummaryHint: '현재 탭의 요약 통계',
  // 원본 명단 — 인사 필드 표준 14열(arch-core-data-model §1-3-a)
  rosterTitle: '원본 명단',
  rosterHint: '내보내기 CSV와 동일한 열',
  rosterCollapse: '접기',
  rosterExpand: '펼치기',
  /* 명단 쪽 넘김 — 구성원 설정 목록과 같은 모양·문구 (2026-09-23 성능 점검). */
  rosterPagination: { of: '/', prev: '이전', next: '다음' },
  rosterEmpty: '조회일 기준 재직 인원이 없습니다',
  /** 명단만 따로 받다 실패했을 때 판 안 안내 · 다시 받기(org-snapshot-spec §1 «원본 명단 판» · PW-3216) */
  /** 판 머리 «{조회일} 기준 재직 {N}명» — `{count}` 는 `countText`(기록 시작 전이면 «—») (org-snapshot-spec v1.56 §1 «원본 명단 판» · TC-ADM-724) */
  rosterHeadCount: '{date} 기준 재직 {count}',
  /** 기록 시작 전(C1) 판 머리 인원 자리 — «—»·공란·«0»·«명» 없이 이 말(org-snapshot-spec v1.70 §1 · pivit-work PW-3216 David 12-15) */
  rosterHeadNoRecord: '기록 없음',
  rosterLoadError: '명단을 불러오지 못했습니다',
  rosterRetry: '다시 시도',
  roster: {
    index: '#',
    name: '이름',
    employeeCode: '사번',
    teamPath: '소속',
    jobPosition: '직책',
    jobLevel: '직급',
    jobFamily: '직군',
    // 🔴 `jobTitle` 은 **직렬**이다 (2026-08-10 M5-b 승격, 키 이름만 남았다).
    //    직무는 아래 `jobDuty` 하나뿐 — 한 표에 '직무' 헤더가 두 번 나오면
    //    어느 칸이 무엇인지 사람이 구분할 수 없다(PW-189 어휘 정정 · PW-323).
    jobTitle: '직렬',
    jobDuty: '직무',
    employmentType: '고용형태',
    employmentStatus: '재직상태',
    workLocation: '근무지',
    managerName: '매니저',
    hireDate: '입사일',
    finalGrade: '확정등급',
    salary: '연봉',
  },
  // As Of — 시점별 조직 스냅샷(org-snapshot-spec §5)
  asofTitle: '시점별 조직 스냅샷',
  asofSubtitle: '발령 이력을 되감아 그 시점의 명부를 재구성합니다',
  asofPresetLabel: '기준 시점',
  asofToday: '현재',
  // 시점 드롭다운(pivit-work PW-1546) — `{date}` 자리에 발령 기록 날짜
  asofPresetPick: '기준 시점 고르기',
  asofPresetGroupRecords: '발령 기록',
  asofPresetGroupQuarters: '분기말',
  asofPresetCustom: '직접 입력',
  asofPresetRecordHint: '{date} 에 고정된 증빙 스냅샷입니다',
  asofShowComp: '보상 표시',
  asofBackToToday: '현재로 복귀',
  asofExport: '조직 스냅샷 CSV',
  asofEmpty: '이 시점의 스냅샷이 없습니다',
  // 명단 조회 실패(5xx·네트워크)·시간 초과 — 정책 §3. 빈 명단으로 보이면 안 된다.
  asofLoadError: '명단을 불러오지 못했어요',
  asofLoadErrorTimeout: '잠시 후 다시 시도해 주세요',
  asofRetry: '다시 시도',
  statusLoadError: '조직 현황을 불러오지 못했어요',
  /** `{date}` 자리에 기준일이 들어간다. */
  asofBanner: '{date} 시점으로 조회 중입니다',
  asofPartialNote: '옛 스냅샷이라 일부 열은 기록되지 않아 비어 있습니다',
  /** 그 날짜엔 아직 없던 열 안내(E18) — 비어 있으면 안 그린다. 앱이 열 이름을 넣어 만든다. */
  asofBlankColumnsNote: '',
  // 조직도 보기에서 보일 빈 열 안내 — 표 열 안내는 조직도에 맞지 않아 앱이 조직도에 닿는 열(겸직)만 골라 준다(PW-1998).
  asofChartBlankColumnsNote: '',
  // 기록 없는 재입사 전 기간 줄이 섞인 날짜의 안내 한 줄(명단·조직도 보기 공통) — 비어 있으면 안 그린다. 앱이 인원 수를 넣어 만든다.
  asofRehireUnrecordedNote: '',
  // 그 줄의 빈 칸에 마우스를 올리면 — 행에 `unrecordedPastPeriod` 가 있을 때만.
  asofRehireUnrecordedCell: '재입사 전 기간이라 기록이 남아 있지 않습니다',
  // 커버리지 경계 · 빈 상태 2종 (org-snapshot-spec §5-A · PW-139).
  // C1 = 기록의 부재, C2 = 사실의 확인. 문구를 서로 바꿔 쓰지 않는다.
  asofCoverageCaption: '',
  asofNoRecord: '기록 없음',
  asofOutOfRangeTitle: '기록이 시작된 날짜부터 조회할 수 있어요',
  asofOutOfRangeBody: '그 이전 조직 기록은 PALBIT 에 남아 있지 않습니다. 조직이 없었다는 뜻은 아닙니다.',
  asofGoToCoverage: '기록 시작일로 이동',
  asofEmptyFact: '이 시점에 재직 중인 구성원이 없습니다',
  statusEmptyFact: '',
  asofFixedCopy: '증빙 고정본',
  asofCeoBadge: '대표',
  asofFixedCopyHint: '이 날짜에 고정된 값입니다',
  asofCards: {
    total: '그 시점 재직',
    joined: '이후 입사',
    left: '이후 퇴사',
    moved: '발령·승급 변경',
  },
  drilldownAll: '전체 재직 구성원',
  drilldownHint: '구성원 보기',
  // 탭 이름은 기획서 그대로 (org-snapshot-spec §1 레이아웃 — 인원 현황 | 고용 유형 | 직군/직렬 | 연령).
  tabs: { summary: '인원 현황', employment: '고용 유형', jobgroup: '직군/직렬', age: '연령', turnover: '입사 · 퇴직' },
  /** 다섯째 탭 «입사 · 퇴직»(pivit-work PW-3575) — `OrgSnapshotTurnoverView` */
  turnover: TURNOVER_DEFAULT_LABELS,
  orgTreeHeading: '조직 구성',
  noOrgStructure: '조직 구조 데이터가 없습니다',
  /** 조직 현황 탭 조회일 아래 상시 캡션 `기록 시작 {날짜}` — 비어 있으면 안 그린다(§1 · As Of 와 같은 하한). */
  statusCoverageCaption: '',
  /** 날짜만 바꾸고 [적용]을 안 눌렀을 때 — 결과는 직전 적용 기준 그대로다(§1 적용 버튼 방식). */
  applyHint: '적용을 눌러 조회하세요',
  /** 트리 행 인원 뒤 `+N 겸직` 의 «겸직» — 합계에 섞지 않는다(MC2). */
  concurrentSuffix: '겸직',
  /** 주 소속이 없는 재직자 행 이름(MC8). */
  unassigned: '미배정',
  countSuffix: '명',
  /** 인원 수 글자. 주면 `{n}{countSuffix}` 대신 쓴다 — 영어처럼 1명/여러 명 표기가 갈리는 언어용(PW-1663). */
  formatCount: undefined,
  employmentHeading: '고용 유형별 인원',
  govFormatTitle: '관공서 제출 양식',
  govFormatDesc: '고용 유형별 인원 수 및 인건비 추이 데이터는 내보내기 → 관공서 양식에서 서식 포맷으로 다운로드 가능합니다.',
  jobFamilyHeading: '직군별 인원 (투자사 제출용)',
  noJobGroups: '직군 데이터가 없습니다',
  leaderPrefix: '리더',
  ageHeading: '연령대별 인원',
  ageNotAvailable: '연령 데이터가 없습니다',
  govAgeTitle: '관공서 기준 집계',
  // 발령 공통
  target: '대상자',
  searchMember: '이름 또는 사번 검색',
  selectFields: '변경 항목 선택',
  appointmentType: '발령 유형',
  appointmentDate: '발령 일자',
  reason: '사유',
  reasonPlaceholder: '발령 사유 입력',
  selectPlaceholder: '선택...',
  fieldBefore: '변경 전',
  fieldAfter: '변경 후',
  /** 변경 전/후 한쪽이 비었을 때(«없음 → 대표»). 그 밖의 빈 칸은 공란이다 (pivit-work PW-3477) */
  valueNone: '없음',
  noFieldsSelected: '변경 항목을 선택해주세요',
  cancel: '취소',
  // 「발령 완료」 화면의 버튼 — 이미 확정한 뒤라 되돌릴 것이 없다. 「취소」로 두면
  // 방금 한 발령을 무르는 버튼으로 읽힌다(PW-785).
  close: '닫기',
  confirmAppointment: '발령 확정',
  appointmentDone: '발령 완료',
  // 대량
  stepSelectFields: '항목 선택',
  stepFileUpload: '파일 업로드',
  stepValidate: '검증 & 확정',
  selectColumns: '변경할 항목을 선택하세요',
  selectedColumnsPrefix: '선택된 항목',
  next: '다음',
  prev: '이전',
  downloadTemplate: '템플릿 다운로드 (CSV)',
  templateColumnsPrefix: '이름, 사번,',
  /* 양식 열 이름(선택) — templateTarget · templateEmployeeCode · templateFieldLabels. 없으면 target · '사번' · fieldLabels.
     예시 줄의 이름은 templateSampleName, 없으면 '홍길동' */
  templateColumnsSuffix: '컬럼 포함',
  dragOrClick: '파일을 드래그하거나 클릭하여 업로드',
  supportedFormats: 'xlsx, csv 지원',
  statusOk: '정상',
  statusWarn: '미매칭',
  okCount: '정상',
  warnCount: '경고',
  countUnit: '건',
  bulkReasonPlaceholder: '일괄 발령 사유',
  bulkPreviewPending: '파일 검증 대기 중',
  confirmBulkPrefix: '발령 확정',
  // 겸직(다중 소속) 배열 포맷 — org-snapshot-spec.md §3-A
  affFormatTitle: '겸직은 행을 나누지 않습니다.',
  affFormatBody: '조직경로 한 칸에 | 로 나열하세요: 프로덕트 > 백엔드 | 플랫폼 > 데이터',
  affFormatRule: '배열이면 주소속이 필수이고, 조직장은 조직경로에 포함된 값만 쓸 수 있습니다.',
  affOverwriteWarning:
    '업로드는 소속을 배열대로 덮어씁니다. 파일에 없는 기존 소속은 제거됩니다(− 표시). 한 사람의 소속 중 하나라도 실패하면 그 사람 전체를 되돌립니다.',
  affColChange: '소속 변경',
  affColPrimary: '주 소속',
  affColLeader: '조직장',
  affColRole: '권한',
  affNoChange: '변경 없음',
  // 미리보기 «소속 변경» 칸 — 줄이 많으면 앞 3줄만 두고 나머지는 +N 에 접는다(§3-A A7).
  affMoreLines: '+{n}',
  affDuplicatePrefix: '중복',
  // 오류 행이 섞여도 정상 행만 확정하거나, 아무것도 반영하지 않고 처음으로 돌아간다(§3).
  cancelAll: '전체 취소',
  affPromote: '멤버 → 매니저',
  affSelectPrimary: '주 소속 선택',
  errorCount: '제외',
  statusError: '제외',
  // 이력
  historyEmpty: '발령 이력이 없습니다',
  historyEmptyFiltered: '조건에 맞는 발령 이력이 없습니다',
  clearFilters: '필터 초기화',
  historyDate: '발령일',
  historyTarget: '대상자',
  historyType: '발령 유형',
  historyMode: '처리 유형',
  historyHandler: '처리자',
  historyDetail: '상세',
  historyDetailClose: '닫기',
  historyModeSingle: '단건',
  historyModeBulk: '대량',
  /** 조직단위 설정 편집기의 저장·예약 개편 (PW-2349 · 발령 이력 정책 E6) */
  historyModeReorg: '개편',
  historyField: '항목',
  historyReason: '사유',
  // «퇴직» 상세의 퇴사 유형 — 직원 정보 수정 권한 어드민에게만 앱이 실어 준다 (pivit-work PW-1693 · org-snapshot-spec §4)
  historyOffboardType: '퇴사 유형',
  historyOffboardNoteWhere: '세부 사유는 구성원 상세에서 봅니다',
  searchEmployee: '이름 또는 사번 검색',
  /* 구성원 설정 › 발령 이력 탭 (PW-2034 · screen-admin-employees-appointments.policy §발령 이력 탭) */
  historyTitle: '발령 이력',
  openBulk: '대량 발령',
  // 공지 게시판으로 옮겨 «발령 고르기» 창을 연다(pivit-work PW-2598 · spec-notice-board §10-1). 호스트가 onMakeNotice 를 넘길 때만.
  makeNotice: '발령 공지 만들기',
  bulkTitle: '인사 발령(대량)',
  backToHistory: '발령 이력',
  /* 조직 스냅샷 › 발령 이력은 읽기만 한다 — 발령을 내는 곳으로 보내는 한 줄 */
  historyReadOnlyNotice: '발령을 내거나 취소하는 곳은 구성원 설정 › 발령 이력이에요',
  historyReadOnlyAction: '구성원 설정으로',
  /** 대량 발령 한 번을 접은 줄의 대상자 칸. `{count}` 자리에 사람 수 (org-snapshot-spec §4) */
  historyBulkAll: '전체 {count}명',
  historyPeriodFrom: '발령일 시작',
  historyPeriodTo: '발령일 끝',
  /** 상세 패널 아래 줄 — `{by}` 처리자 · `{at}` 처리 시각 (§4 상세 패널) */
  historyProcessed: '처리자: {by} · {at}',
  // 단건 발령 — 직렬이 직군 여럿에 걸릴 때 직군 행 아래 (§2 [L] 2026-08-07)
  apptFamilyRequired: '직군도 함께 선택해 주세요',
  /** 직함 행 🔒 말풍선 (§2 직함변경의 발령 주체) */
  titleLockHint: 'HR·소속 팀장 이상만 변경할 수 있습니다',
  // 예약 발령 (org-snapshot-spec §2 · §4 · PW-1422)
  /** 발령 일자가 오늘 이후일 때 그 칸 아래. `{date}` 자리에 발령일. */
  scheduledHint: '발령일({date})에 반영돼요. 그때까지 발령 이력에 예정으로 보이고, 발효 전에는 취소할 수 있어요',
  /** 같은 사람·같은 항목에 예정 건이 있을 때. `{date}` 발령일 · `{fields}` 항목 */
  pendingOverwriteAsk: '예정된 발령이 있어요({date} {fields}). 덮어쓸까요?',
  pendingOverwriteConfirm: '덮어쓰기',
  historyScheduled: '예정',
  /** 발령일 칸 배지가 둘을 넘을 때 — `{n}` 자리에 나머지 수 (admin-spec §7.1-A · PW-3451) */
  historyMore: '외 {n}',
  historyCancelScheduled: '발효 전 취소',
  /** 예약 개편 줄 — 취소는 조직단위 설정의 예약 배너에서 묶음째 한다 (PW-2349 · org-snapshot-spec §4 «예약 개편 행») */
  historyReservationCancel: '조직단위 설정에서 취소',
  // 구조 개정 (org-snapshot-spec §4 · §5)
  historyTypeAll: '전체 유형',
  historyTypeRevision: '구조 개정',
  revisionNo: '개정 번호',
  revisionSavedAt: '저장 시각',
  revisionSavedBy: '저장한 사람',
  revisionChangedUnits: '바뀐 단위 수',
  revisionEmpty: '구조 개정 이력이 없습니다',
  revisionUnit: '부서',
  revisionBefore: '개정 전',
  revisionAfter: '개정 후',
  revisionNoChanges: '바뀐 부서가 없습니다',
  revisionLoading: '로딩 중...',
  revisionDrawer: { loading: '로딩 중...', loadFailed: '내용을 불러오지 못했습니다.', retry: '다시 시도', close: '닫기' },
  /** As Of 배너 뒤에 붙는다. `{version}` · `{date}` */
  asofTreeRevision: ' · 부서 트리는 구조 개정 #{version}({date}) 기준입니다',
  fieldLabels: {},
  typeLabels: {},
};

/** 문구의 `{key}` 자리를 채운다. */
function fill(text, vars) {
  return Object.entries(vars).reduce((s, [k, v]) => s.split(`{${k}}`).join(v ?? ''), String(text ?? ''));
}

function countText(labels, n) {
  return typeof labels.formatCount === 'function' ? labels.formatCount(n) : `${n}${labels.countSuffix}`;
}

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

// 발령 유형 key → 배지 톤 (admin.css .admin-snap-type-badge.is-*)
const TYPE_TONE = {
  typeTitleChange: 'blue',
  typeDeptMove: 'amber',
  typePromotion: 'green',
  typeDemotion: 'red',
  typeEmploymentChange: 'amber',
  typeLocationChange: 'blue',
  typeSalaryChange: 'amber',
  typeHire: 'green',
  typeTermination: 'gray',
};

/* ── CSV 헬퍼 (대량 발령 템플릿/파싱) ─────────────────────── */
function triggerCSVDownload(csvContent, filename) {
  const BOM = '﻿';
  const blob = new Blob([BOM + csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  setTimeout(() => {
    if (a.parentNode) a.parentNode.removeChild(a);
    URL.revokeObjectURL(url);
  }, 100);
}

function parseCSVLine(line) {
  const result = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"' && line[i + 1] === '"') { current += '"'; i++; }
      else if (ch === '"') { inQuotes = false; }
      else { current += ch; }
    } else if (ch === '"') { inQuotes = true; }
    else if (ch === ',') { result.push(current.trim()); current = ''; }
    else { current += ch; }
  }
  result.push(current.trim());
  return result;
}

/* ── 원본 명단(Raw 명단) — 인사 필드 표준 14열 ────────────────
   조직 현황(조회일 기준)과 As Of(시점 재구성)가 같은 표를 쓴다. 열·라벨·순서를
   한 곳에 두어 두 화면과 CSV 가 어긋나지 않게 한다("보이는 것 = 받는 것").

   직무(`jobDuty`)는 직렬(`jobTitle`) 바로 뒤다 — 직렬에 매달린 값이라 떨어뜨려
   놓으면 표에서 상하 관계가 안 보인다(§1-3-a 표시 열 · PW-323).

   🔴 직군·직렬·직무가 직책·직급 «앞»이다 (PW-547 · 2026-08-30 정기미팅 §7 ·
   David 확정). 「일의 분류」와 「사람의 위치」 두 덩어리를 섞지 않는다. 같은 순서를
   pivit-work 의 `orgSnapshotMappers.ROSTER_COLUMNS`(CSV)와 백엔드
   `STANDARD_COLUMNS`(명부 반출)가 함께 쓴다 — 셋이 같이 움직여야 한다. */
const ROSTER_COLUMNS = [
  'name', 'employeeCode', 'teamPath',
  'jobFamily', 'jobTitle', 'jobDuty', 'jobPosition', 'jobLevel',
  'employmentType', 'employmentStatus',
  'workLocation', 'managerName', 'hireDate', 'finalGrade',
];

/**
 * `rowBadge` — 이름 셀 뒤에 붙는 출처 배지(As Of 의 `증빙 고정본`, S2). 줄에 `fixedCopy: false` 가 있으면 그 줄은 달지 않는다(PW-3575).
 * AI 데이터 소스 배지가 아니라 **시점 출처 표기**라 중립색을 쓴다(정책 §8).
 */
/* 명단 한 쪽의 줄 수. 🔴 3,000명 조직에서 명단을 통째로 그리면 화면이 0.3초씩 여러 번
   굳었다(2026-09-23 성능 점검). 명단은 높이 520px 스크롤 상자 안이라 한 쪽을 넉넉히 50줄로 둔다. */
const ROSTER_PAGE_SIZE = 50;

/**
 * `baseColumns` — 표준 열 목록을 앱이 정해 넘길 때(키 배열 · 헤더는 `labels.roster[key]`). 직종·직함처럼
 * 회사 설정을 따라 켜지는 열, 닉네임·직위·근무지(국가)·FTE·스쿼드 리드처럼 앱의 CSV 에 있는 열을
 * 화면에도 같은 순서로 그리려고 둔다(「보이는 것 = 받는 것」). 없으면 위 `ROSTER_COLUMNS`.
 *
 * `extraColumns` — 표준 열(+연봉) 뒤에 덧붙일 열 `[{ key, comp }]` (PW-1295 · 구성원 CSV 양식 열).
 * 헤더는 `labels.roster[key]`. `comp: true` 는 보상 열이라 연봉과 같은 조건(`showSalary`)에서만 나온다.
 * 무엇을 덧붙일지는 앱이 정한다 — 앱의 CSV 와 같은 목록을 넘겨야 「보이는 것 = 받는 것」이 맞는다.
 */
/** 기록 없는 재입사 전 기간 줄에서도 그대로 두는 칸(asof 정책 E29) — 비어 있어도 그 이유가 아니다. */
const REHIRE_KEPT_COLUMNS = new Set(['name', 'nickname', 'displayName', 'email', 'employeeCode', 'employmentStatus']);

/** 명단을 받는 동안 표 자리 — 머리 줄 + 회색 줄 3개(회사 자산 목록 로딩과 같은 꼴 · PW-3216). 열은 받은 뒤와 같다. */
const ROSTER_SKELETON_ROWS = [0, 1, 2];

function SnapshotRoster({ rows, labels, showSalary, changedHint, onMemberClick, rowBadge, ceoBadge = null, extraColumns = [], baseColumns, loading = false, failure = null, paging = null }) {
  // 기록 없는 재입사 전 기간 줄의 빈 칸 — 왜 비었는지(asof 정책 E29). 조직 현황 지난 조회일 명단도 같은 줄이다.
  // 서버가 비운 칸(발령성 칸·매니저·입사일·확정등급·연봉)에만 — 그대로 두는 칸과 양식 열은 다른 이유로 빈다.
  const extraKeys = new Set(extraColumns.map((c) => c.key));
  const blankHint = (r, c) => (r.unrecordedPastPeriod && !REHIRE_KEPT_COLUMNS.has(c) && !extraKeys.has(c)
    ? labels.asofRehireUnrecordedCell ?? DEFAULT_LABELS.asofRehireUnrecordedCell
    : undefined);
  const columns = [
    ...(baseColumns ?? ROSTER_COLUMNS),
    ...(showSalary ? ['salary'] : []),
    ...extraColumns.filter((c) => showSalary || !c.comp).map((c) => c.key),
  ];
  // 명단이 바뀌면(다른 날짜·비교) 첫 쪽으로 — 쪽 번호를 «어느 명단의 쪽인가»와 함께 든다.
  const [pageState, setPageState] = useState({ rows, page: 1 });
  const page = paging ? paging.page : pageState.rows === rows ? pageState.page : 1;
  const totalRows = paging ? paging.total : rows.length;
  const totalPages = Math.max(1, Math.ceil(totalRows / ROSTER_PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const offset = (safePage - 1) * ROSTER_PAGE_SIZE;
  const pageRows = paging ? rows : rows.slice(offset, offset + ROSTER_PAGE_SIZE);
  const goTo = (p) => {
    const next = Math.max(1, Math.min(totalPages, p));
    if (paging) paging.onPageChange(next);
    else setPageState({ rows, page: next });
  };
  const pager = labels.rosterPagination ?? DEFAULT_LABELS.rosterPagination;
  // 받는 동안 · 받지 못했을 때 — 표 머리 줄은 그대로 두고 그 아래만 바꾼다(회사 자산 목록과 같은 꼴 · PW-3216).
  if (loading || failure) {
    return (
      <RosterTable
        scroll="both"
        maxHeight={520}
        minWidth={1100}
        nowrap
        tableClassName="admin-snap-table admin-snap-roster"
        testId={loading ? 'status-roster-loading' : 'status-roster-failed'}
        rows={loading ? ROSTER_SKELETON_ROWS : []}
        rowKey={(i) => i}
        columns={[
          { key: '#', header: labels.roster.index, width: 40, sticky: true, render: () => <Skeleton height={14} /> },
          ...columns.map((c) => ({
            key: c,
            header: labels.roster[c],
            ...(c === 'name' ? { sticky: true } : {}),
            render: () => <Skeleton height={14} />,
          })),
        ]}
        empty={failure}
      />
    );
  }
  if (rows.length === 0) {
    return <EmptyState size="lg" description={labels.rosterEmpty} />;
  }
  return (
    <>
    <RosterTable
      scroll="both"
      maxHeight={520}
      minWidth={1100}
      nowrap
      tableClassName="admin-snap-table admin-snap-roster"
      rows={pageRows}
      rowKey={(r, i) => r.userId ?? `${r.name}-${offset + i}`}
      columns={[
        {
          key: '#',
          header: labels.roster.index,
          /* 40 — 브라우저에서 잰 순번 칸 폭(PW-1333). 44 면 이름 칸이 4px 떨어져 붙어 그 틈으로 밀린 칸이 비친다. */
          width: 40,
          /* 순번 · 이름은 가로로 밀어도 왼쪽에 남는다 (PW-1333) — 열이 열다섯 넘어 오른쪽 칸만 보면 누구 줄인지 모른다.
             직종을 켠 회사는 이름 앞에 직종이 있다 — 직종은 밀려 이름 밑으로 지나가고 이름이 순번 옆에 붙는다. */
          sticky: true,
          cellProps: { className: 'admin-snap-roster-idx' },
          render: (r, i) => offset + i + 1,
        },
        ...columns.map((c) => ({
          key: c,
          header: labels.roster[c],
          ...(c === 'name' ? { sticky: true } : {}),
          cellProps: (r) => {
            const changed = (r.changedFields ?? []).includes(c);
            const blank = (r[c] ?? null) === null || r[c] === '';
            return {
              className: changed ? 'is-changed' : undefined,
              title: changed && changedHint ? changedHint(c, r) : blank ? blankHint(r, c) : undefined,
            };
          },
          render: (r) => {
            const changed = (r.changedFields ?? []).includes(c);
            const clickable = !!(r.userId && onMemberClick);
            return (
              <>
                {c === 'name' && clickable ? (
                  <button type="button" className="admin-snap-roster-name" onClick={() => onMemberClick(r.userId)}>
                    {r.name}
                  </button>
                ) : (
                  (r[c] ?? null) === null || r[c] === ''
                    ? <span className="admin-snap-roster-dash" />
                    : r[c]
                )}
                {/* 그날의 대표(`isCeo`) — 조직도 카드와 같은 «대표» 배지(As Of 정책 E10 · PW-3849). 앱이 `ceoBadge` 를 넘긴 표에서만. */}
                {c === 'name' && ceoBadge && r.isCeo === true && (
                  <StatusBadge className="role-badge role-badge-ceo admin-snap-roster-ceo">{ceoBadge}</StatusBadge>
                )}
                {/* 고정본에 없어 입사일 · 퇴사일로 더한 줄(`fixedCopy: false`)은 재구성 값이라 배지를 달지 않는다(PW-3575 · As Of 정책 배지 행) */}
                {c === 'name' && rowBadge && r.fixedCopy !== false && (
                  <StatusBadge className="admin-snap-roster-badge" title={rowBadge.title}>
                    {rowBadge.label}
                  </StatusBadge>
                )}
                {changed && <span className="admin-snap-roster-changed" aria-hidden>▲</span>}
              </>
            );
          },
        })),
      ]}
    />
    {totalRows > ROSTER_PAGE_SIZE && (
      <Pagination
        data-testid="admin-snap-roster-pagination"
        page={safePage}
        totalPages={totalPages}
        pageSize={ROSTER_PAGE_SIZE}
        total={totalRows}
        // «1–50 / 504명»의 «/ 504명»은 명단 머리 «{날짜} · 504명»과 같은 숫자라 걷는다(PW-3134)
        showTotal={false}
        onPageChange={goTo}
        labels={pager}
        countSuffix={labels.countSuffix}
      />
    )}
    </>
  );
}

/** 내보내기 — 기본은 원본 명단, 집계는 보조(org-snapshot-spec §1 "내보내기"). */
/** `summaryDisabledHint` — 집계를 낼 수 없을 때(입사 · 퇴직 탭이 기록 시작 전) 그 항목을 끄고 설명 자리에 이유를 보인다(PW-3575 · 정책 T6) */
/** `rosterDisabledHint` — 기록 시작 전(C1)이면 «원본 명단» 항목을 끄고 설명 자리에 C1 문구 — 0행 CSV 가 «그날 아무도 없었다»는 문서로 나가지 않게(org-snapshot-spec §1 «동일 커버리지» · §5-A CSV · pivit-work PW-3216) */
function ExportMenu({ labels, onExportRoster, onExportSummary, summaryDisabledHint = null, rosterDisabledHint = null }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  // Esc 로도 닫는다 — 막과 메뉴가 같은 `open` 이라 함께 사라진다(pivit-work PW-3950 · 없을 때는 Esc 뒤에도 투명한 막이 남아
  // 그 화면 버튼이 안 눌렸다). 바깥 닫기는 막의 클릭 그대로 — 막·버튼·메뉴가 다 이 안이라 누르는 순간엔 닫지 않는다.
  useDismissLayer(() => setOpen(false), wrapRef, null, open);
  return (
    <div className="admin-snap-export-wrap" ref={wrapRef}>
      <Button
        variant="secondary"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((o) => !o)}
        data-testid="snap-export-trigger"
      >
        <DownloadGlyph size={16} />
        {labels.export}
        <ChevronDownGlyph size={16} />
      </Button>
      {open && (
        <>
          <div className="admin-snap-export-backdrop" onClick={(e) => { if (e.detail <= 1) setOpen(false); }} />
          <div className="admin-snap-export-menu" role="menu">
            <button
              type="button"
              role="menuitem"
              disabled={!!rosterDisabledHint}
              aria-disabled={!!rosterDisabledHint || undefined}
              title={rosterDisabledHint || undefined}
              data-testid="snap-export-roster"
              onClick={() => { setOpen(false); onExportRoster?.(); }}
            >
              <span className="admin-snap-export-item-title">{labels.exportRoster}</span>
              <span className="admin-snap-export-item-hint">{rosterDisabledHint || labels.exportRosterHint}</span>
            </button>
            <button
              type="button"
              role="menuitem"
              disabled={!!summaryDisabledHint}
              aria-disabled={!!summaryDisabledHint || undefined}
              title={summaryDisabledHint || undefined}
              data-testid="snap-export-summary"
              onClick={() => { setOpen(false); onExportSummary?.(); }}
            >
              <span className="admin-snap-export-item-title">{labels.exportSummary}</span>
              <span className="admin-snap-export-item-hint">{summaryDisabledHint || labels.exportSummaryHint}</span>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════
 * 1. 조직 현황 스냅샷
 * ════════════════════════════════════════════════════════════ */

/** 입사 · 퇴직 탭의 집계 CSV 를 끌 이유 — 기록 시작 전(C1) · 아직 못 받음(정책 T6 — 0행 집계를 밖으로 내보내지 않는다) */
function turnoverExportBlock(turnover, labels) {
  if (!turnover) return null;
  const L = labels.turnover;
  if (turnover.status === 'ready' && turnover.data?.state === 'out_of_range')
    return fill(L.c1Title, { date: dayInText(turnover.data.coverageFrom) });
  if (turnover.status !== 'ready') return turnover.status === 'error' ? L.loadError : labels.loading;
  return null;
}

/** 칸 안 글자 단추 — 모양 없이 글만 누르게(이름 · 펼침). 색 · 글꼴은 놓인 칸을 따른다. */
const PLAIN_BUTTON = {
  background: 'none',
  border: 0,
  padding: 0,
  font: 'inherit',
  color: 'inherit',
  cursor: 'pointer',
  textAlign: 'left',
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
};
const TOGGLE_BUTTON = { ...PLAIN_BUTTON, display: 'inline-flex', flexShrink: 0, color: 'var(--text-tertiary)' };
/** 인원 나무 — 칸 안에 보이는 줄 수. 넘치면 표 안에서 스크롤하고 머리 줄은 붙어 있다(PW-3134 · 60줄이 페이지를 2,900px 밀던 것). */
const TREE_MAX_ROWS = 10;

/** 막대 — 디자이너 매니저 KR 진행 막대(manager.css `.mgr-kr-progress-track` · `-fill` 12px · 모서리 4). `muted` 면 회색(값 없음 · 강조 밖). */
function ShareBar({ value, max, muted }) {
  const width = max > 0 ? Math.min(100, (value / max) * 100) : 0;
  return (
    <div className="mgr-kr-progress-track admin-snap-bar" aria-hidden="true">
      <div className={`mgr-kr-progress-fill${muted ? ' admin-snap-bar-fill-muted' : ''}`} style={{ width: `${width}%` }} />
    </div>
  );
}

const treeKey = (parent, node) => `${parent}/${node.id ?? node.name}`;

/**
 * 인원 현황 나무 — 펼친 줄만 한 목록으로 펴서 표 틀(FrameTable)에 싣는다. 머리 줄 고정 · 칸 안 스크롤은 틀이 맡는다.
 * 맨 위 줄(회사)은 처음부터 펼친다. 조직 이름을 누르면 그 조직 구성원 창(onDrilldown) — 종전 그대로.
 */
function OrgTreeTable({ tree, unassignedCount, total, labels, onDrilldown }) {
  const rootKeys = useMemo(() => new Set(tree.map((n) => treeKey('', n))), [tree]);
  const [state, setState] = useState({ tree, open: rootKeys });
  const open = state.tree === tree ? state.open : rootKeys;
  const toggle = (key) => {
    const next = new Set(open);
    if (next.has(key)) next.delete(key); else next.add(key);
    setState({ tree, open: next });
  };
  const rows = [];
  const walk = (nodes, depth, parent) => nodes.forEach((node) => {
    const key = treeKey(parent, node);
    const hasChildren = !!(node.children && node.children.length);
    rows.push({ key, node, depth, hasChildren, isOpen: open.has(key) });
    if (hasChildren && open.has(key)) walk(node.children, depth + 1, key);
  });
  walk(tree, 0, '');
  if (unassignedCount > 0) {
    // 주 소속이 없는 재직자 — 어느 조직에도 세지 않고 따로(MC8)
    rows.push({ key: '__unassigned', node: { name: labels.unassigned, count: unassignedCount, unassigned: true }, depth: 0 });
  }
  const drill = (node) => onDrilldown?.(node.unassigned
    ? { unassigned: true, label: node.name }
    : { unit: node.name, unitId: node.id, label: node.name });
  return (
    <FrameTable
      testId="snap-org-tree"
      ariaLabel={labels.tabs.summary}
      maxRows={TREE_MAX_ROWS}
      rows={rows}
      rowKey={(r) => r.key}
      empty={labels.noOrgStructure}
      columns={[
        {
          key: 'name',
          header: labels.treeOrg,
          render: (r) => (
            <span
              className={`admin-snap-tree-cell${r.depth === 0 && !r.node.unassigned ? ' is-root' : ''}${r.node.unassigned ? ' is-unassigned' : ''}`}
              style={{ paddingLeft: `calc(var(--spacing-2xl) * ${r.depth})` }}
              data-testid="snap-tree-row"
            >
              <span className="admin-snap-tree-toggle-slot">
                {r.hasChildren && (
                  <button
                    type="button"
                    style={TOGGLE_BUTTON}
                    aria-expanded={r.isOpen}
                    aria-label={r.isOpen ? labels.treeCollapse : labels.treeExpand}
                    onClick={() => toggle(r.key)}
                    data-testid="snap-tree-toggle"
                  >
                    {r.isOpen ? <ChevronDownGlyph size={16} /> : <ChevronRightGlyph size={16} />}
                  </button>
                )}
              </span>
              {onDrilldown ? (
                <button type="button" style={PLAIN_BUTTON} title={labels.drilldownHint} onClick={() => drill(r.node)}>
                  {r.node.name}
                </button>
              ) : (
                <span className="admin-snap-tree-name">{r.node.name}</span>
              )}
            </span>
          ),
        },
        {
          key: 'count',
          header: labels.treeCount,
          align: 'right',
          width: 160,
          render: (r) => (
            <span className={`admin-snap-num${r.node.count === 0 ? ' is-zero' : ''}`}>
              {r.node.count}
              {/* 「12 +2 겸직」 — 겸직은 합계에 섞지 않고 따로 보인다(MC2) */}
              {r.node.concurrentCount > 0 && (
                <span className="admin-snap-num-aside" data-testid="snap-tree-concurrent">
                  +{r.node.concurrentCount} {labels.concurrentSuffix}
                </span>
              )}
            </span>
          ),
        },
        {
          key: 'bar',
          header: '',
          render: (r) => <ShareBar value={r.node.count} max={total} muted={!!r.node.unassigned} />,
        },
        {
          key: 'pct',
          header: labels.treePct,
          align: 'right',
          width: 120,
          render: (r) => (
            <span className="admin-snap-pct">{total > 0 ? Math.round((r.node.count / total) * 100) : 0}%</span>
          ),
        },
      ]}
    />
  );
}

/**
 * 막대 목록 한 줄 — 이름 · 막대 · 인원 · 끝 칸(비율 또는 구간 딱지). 고용 유형 · 연령이 같이 쓴다.
 * 줄 높이 36 · 칸 사이 12 — 시안(after/snapshot.html `.sn-hb`) · 막대는 디자이너 KR 진행 막대.
 */
function ShareBarRow({ name, count, max, muted, nameMuted, labels, tail, testId }) {
  return (
    <div className="admin-snap-bar-row" data-testid={testId}>
      <span className={`admin-snap-bar-name${nameMuted ? ' is-muted' : ''}`} title={name}>{name}</span>
      <ShareBar value={count} max={max} muted={muted} />
      <span className="admin-snap-num">{countText(labels, count)}</span>
      <span className="admin-snap-bar-tail">{tail}</span>
    </div>
  );
}

function OrgSnapshotStatusView({
  data, labels, queryDate, onQueryDateChange, onExport, onExportRoster,
  activeTab, onTabChange, onDrilldown, onRosterMemberClick,
  showComp, onShowCompChange, rosterExtraColumns, rosterColumns,
  today, coverageFrom,
  // 집계 조회가 실패했다(`'failed'`·`'timeout'`). 카드·명단을 빈 값으로 그리면 «조직 구조가 없습니다»처럼
  // 실패가 «없음»으로 보인다 — 날짜 줄은 두고 그 아래를 안내 하나로 바꾼다(As Of 탭의 실패와 같은 모양).
  error = null, onRetry,
  /** 지난 날짜 안내 `{ title, body }` — 조회 줄 바로 아래 바탕 없는 안내 줄(PW-3134 · 종전엔 탭 위 주황 띠) */
  notice = null,
  /**
   * 원본 명단만 따로 받을 때(PW-3216 · org-snapshot-spec §1 «원본 명단 판») — `'loading'` 이면 표 자리에 머리 줄 + 회색 줄 3개,
   * `'error'` 면 판 안에 `rosterLoadError` + [다시 시도](`onRosterRetry` · 판만 다시 받는다). 미주입이면 종전대로 `data.roster` 를 그린다.
   */
  rosterState = null, onRosterRetry,
  /** 판 머리 «재직 N명» — 명단을 아직 안 받았을 때도 요약 카드 «재직 인원»과 같은 수를 바로 보인다. 미주입이면 명단 줄 수 */
  rosterCount = null,
  /** 서버가 명단을 50명씩 줄 때 `{ page, total, onPageChange }` — `data.roster` 는 그 쪽의 줄만이다. 미주입이면 종전대로 `data.roster` 전체를 여기서 나눈다 */
  rosterPaging = null,
  /** 다섯째 탭 «입사 · 퇴직»(pivit-work PW-3575) — `OrgSnapshotTurnoverView` 의 `turnover`. 미주입이면 탭이 넷이다 */
  turnover = null,
}) {
  const tabKeys = turnover ? ['summary', 'employment', 'jobgroup', 'age', 'turnover'] : ['summary', 'employment', 'jobgroup', 'age'];
  const {
    summaryCards = [], orgTree = [], totalCount = 0,
    employment = [], jobFamilies = [], ageDist = [], ageSummary = [],
    roster = [],
    // 연령 탭 분모(PW-3129) — 막대 머리 옆 회색 «· 생년월일이 있는 K명 기준» · 막대 너비의 분모(K) · 맨 아래 회색 «생년월일 없음 N명»
    ageHeadingNote = null, ageBarMax = null, ageNoBirthLabel = null,
    // 서버가 나이를 셌나 — false 면 «연령 데이터 없음»(기록이 얕은 지난 사본). 생년월일이 있는 사람이 0명이어도 센 것이다(재직 0명 포함)
    ageCounted = null,
    // 주 소속 없는 재직자 수(MC8) · 기록 시작 전 날짜인가(§1 — As Of 와 같은 C1 빈 상태)
    unassignedCount = 0, noRecord = false,
  } = data;
  const blankDay = noRecord
    ? <EmptyState size="lg" data-testid="status-empty-c1" title={labels.asofOutOfRangeTitle} description={labels.asofOutOfRangeBody} />
    : labels.statusEmptyFact
      ? <EmptyState size="lg" data-testid="status-empty-c2" description={labels.statusEmptyFact} />
      : null;
  const [rosterOpen, setRosterOpen] = useState(true);
  // 연봉은 Tier3 — 응답에 값이 있어도 '보상 표시' 를 켠 뒤에만 열이 나온다(기획 §1 토글).
  const showSalary = !!showComp && roster.some((r) => r.salary !== undefined);
  // 조회일 draft — 날짜를 바꾼 뒤 '적용' 을 눌러야 조회된다(외부에서 queryDate 바뀌면 동기화).
  const [draftDate, setDraftDate] = useState(queryDate);
  const [seenQuery, setSeenQuery] = useState(queryDate);
  if (queryDate !== seenQuery) { setSeenQuery(queryDate); setDraftDate(queryDate); }
  const canApply = draftDate && draftDate !== queryDate;
  const empMax = Math.max(1, ...employment.map((e) => e.count));
  // 막대 너비는 «생년월일이 있는 사람 가운데 몇»(org-snapshot-spec v1.46 §1 PW-3129) — 분모를 안 주면 가장 큰 막대 기준
  const ageMax = ageBarMax > 0 ? ageBarMax : Math.max(1, ...ageDist.map((a) => a.count));

  return (
    <div className="admin-snap-stack">
      {/* 조회 줄 — 한 줄(PW-3134). 탭 이름과 겹치던 «조직 현황» 제목은 뺐다 */}
      <div className={`admin-snap-querybar${labels.statusCoverageCaption ? ' has-date-caption is-flat' : ''}`} data-testid="status-querybar">
        <span className="admin-snap-querybar-label">{labels.queryDate}</span>
        {/* 하한 = 기록 시작일, 상한 = 오늘 — As Of 탭과 같은 재구성 경로라 같은 범위다(§1) */}
        <div className="admin-snap-asof-date">
          <DateInput
            className="tl-emp-input admin-snap-querybar-date"
            min={coverageFrom || undefined}
            max={today || undefined}
            value={draftDate}
            onChange={(v) => setDraftDate(v)}
            onKeyDown={(e) => { if (isEnterKey(e) && canApply) onQueryDateChange?.(draftDate); }}
          />
          {/* 상시 캡션 — 날짜 칸 바로 아래(org-snapshot-spec §1). 날짜만 바꾼 적용 전에도 남는다 */}
          {labels.statusCoverageCaption && (
            <div className="admin-snap-coverage-caption" data-testid="status-coverage-caption">{labels.statusCoverageCaption}</div>
          )}
        </div>
        <Button variant="secondary" disabled={!canApply} onClick={() => canApply && onQueryDateChange?.(draftDate)}>
          {labels.applyDate}
        </Button>
        {onShowCompChange && (
          <Checkbox
            className="admin-snap-comp-toggle"
            inputClassName="dp-check-input"
            checked={!!showComp}
            onChange={(e) => onShowCompChange(e.target.checked)}
            label={labels.asofShowComp}
          />
        )}
        <span className="admin-snap-querybar-spacer" />
        {/* 날짜만 바꾸고 미적용이면 안내 — 결과는 직전 적용 기준 그대로다 */}
        {canApply && (
          <span className="admin-snap-coverage-caption" data-testid="status-apply-hint">{labels.applyHint}</span>
        )}
        <ExportMenu
          labels={labels}
          onExportRoster={() => onExportRoster?.()}
          onExportSummary={() => onExport?.(activeTab)}
          summaryDisabledHint={activeTab === 'turnover' ? turnoverExportBlock(turnover, labels) : null}
          rosterDisabledHint={noRecord ? [labels.asofOutOfRangeTitle, labels.asofOutOfRangeBody].filter(Boolean).join(' ') : null}
        />
      </div>

      {notice && (
        <div className="admin-snap-asof-note" role="status" data-testid="status-asof-note">
          <ClockGlyph size={18} />
          <div className="admin-snap-asof-note-text">
            {notice.title && <strong>{notice.title}</strong>}
            {notice.body && <span>{notice.body}</span>}
          </div>
        </div>
      )}

      {error ? (
        <Panel testId="status-load-error-panel">
          <EmptyState
            size="lg"
            data-testid="status-load-error"
            title={labels.statusLoadError}
            description={error === 'timeout' ? labels.asofLoadErrorTimeout : undefined}
            actions={onRetry ? (
              <Button variant="secondary" size="sm" onClick={() => onRetry()}>
                {labels.asofRetry}
              </Button>
            ) : undefined}
          />
        </Panel>
      ) : (<>
      <StatStrip
        testId="status-summary"
        ariaLabel={labels.statusSummaryLabel}
        items={summaryCards.map((c) => ({
          key: c.key ?? c.label,
          label: c.label,
          value: c.value,
          sub: c.sub,
          onClick: c.drill && onDrilldown ? () => onDrilldown({ card: c.key, label: c.label }) : undefined,
          hint: labels.drilldownHint,
        }))}
      />

      {/* 탭과 내용이 한 흰 판 — 머리에 세그먼트(PW-836 공용 SegmentedControl), 오른쪽에 «인사 정보 기준 스냅샷» */}
      <Panel testId="status-tab-panel">
        <div className="admin-snap-tabhead">
          <SegmentedControl
            items={tabKeys.map((k) => ({ value: k, label: labels.tabs[k] }))}
            value={activeTab}
            onChange={onTabChange}
          />
          <span className="admin-snap-querybar-spacer" />
          <span className="admin-snap-coverage-caption">{labels.statusSubtitle}</span>
        </div>

        {activeTab === 'summary' && (
          blankDay
            // 기록 시작 전 날짜 — «조직 구조가 없다»(사실 주장)가 아니라 «기록이 없다»(C1)
            ? blankDay
            : orgTree.length === 0 && unassignedCount === 0
              ? <EmptyState size="lg" description={labels.noOrgStructure} />
              : (
                <OrgTreeTable
                  tree={orgTree}
                  unassignedCount={unassignedCount}
                  total={totalCount}
                  labels={labels}
                  onDrilldown={onDrilldown}
                />
              )
        )}

        {activeTab === 'employment' && (
          // 기록 시작 전 날짜 — 인원 현황 탭과 같은 C1 안내(spec §1 «C1/C2 빈 상태 문구가 이 탭에도» · PW-3129)
          blankDay
            ? blankDay
            : (
              <div className="admin-snap-bars" data-testid="status-employment">
                <NoticeLines lines={[labels.employmentHeading]} />
                <div>
                  {employment.map((e) => (
                    <ShareBarRow
                      key={e.type || 'none'}
                      name={e.type || ''}
                      count={e.count}
                      max={empMax}
                      // «미지정»(값 없음)은 회색 — 정규직과 같은 초록이면 가장 큰 갈래처럼 읽힌다(PW-3134)
                      muted={!!e.unset || !e.type}
                      nameMuted={!!e.unset || !e.type}
                      labels={labels}
                      tail={<span className="admin-snap-pct">{e.pct}%</span>}
                      testId="status-employment-row"
                    />
                  ))}
                </div>
                {/* 빈 문자열을 넘기면 안내 줄을 숨긴다 — 안내하는 기능이 아직 없을 때 (PW-1583) */}
                {labels.govFormatDesc ? <NoticeLines tone="muted" lines={[labels.govFormatDesc]} /> : null}
              </div>
            )
        )}

        {activeTab === 'jobgroup' && (
          blankDay
            ? blankDay
            : jobFamilies.length === 0
            ? <EmptyState size="lg" description={labels.noJobGroups} />
            : (
              <div className="admin-snap-bars" data-testid="status-jobgroup">
                <NoticeLines lines={[labels.jobFamilyHeading]} />
                <div>
                  {jobFamilies.map((jg) => (
                    <div key={jg.group} className="admin-snap-jg-row">
                      <span className="admin-snap-jg-name" title={jg.group}>{jg.group}</span>
                      <div className="admin-snap-jg-pills">
                        {/* 같은 화면 «직책변경» 딱지와 같은 생김새(.admin-snap-type-badge) · 뜻 없는 분류라 회색 */}
                        {jg.roles.map((r) => <StatusBadge key={r} className="admin-snap-type-badge is-gray">{r}</StatusBadge>)}
                      </div>
                      <span className="admin-snap-num">{countText(labels, jg.count)}</span>
                      {jg.lead != null && <span className="admin-snap-jg-lead">{labels.leaderPrefix}: {jg.lead || labels.valueNone}</span>}
                    </div>
                  ))}
                </div>
              </div>
            )
        )}

        {activeTab === 'age' && (
          blankDay
            ? blankDay
            : (ageCounted == null ? ageDist.length === 0 && !ageNoBirthLabel : !ageCounted)
            ? <EmptyState size="lg" description={labels.ageNotAvailable} />
            : (
              <div className="admin-snap-bars" data-testid="status-age">
                <NoticeLines
                  lines={[ageHeadingNote
                    ? <>{labels.ageHeading} <span className="admin-snap-heading-note" data-testid="status-age-basis">{ageHeadingNote}</span></>
                    : labels.ageHeading]}
                />
                <div>
                  {ageDist.map((a) => (
                    <ShareBarRow
                      key={a.range}
                      name={a.range}
                      count={a.count}
                      max={ageMax}
                      // 관공서 기준 구간(청년 ~39세 / 장년 50+)만 초록 막대 — 나머지는 회색(기획 «강조»)
                      muted={!a.flagLabel}
                      labels={labels}
                      tail={a.flagLabel ? <StatusBadge className="admin-snap-type-badge is-green">{a.flagLabel}</StatusBadge> : null}
                      testId="status-age-row"
                    />
                  ))}
                  {/* 나이를 모르는 사람 — 막대 · 비율 없이 회색 줄 하나(0명이면 그리지 않는다 · PW-3129) */}
                  {ageNoBirthLabel ? <NoticeLines tone="muted" lines={[ageNoBirthLabel]} testId="status-age-nobirth" /> : null}
                </div>
                {ageSummary.length > 0 && (
                  <StatStrip
                    testId="status-age-summary"
                    ariaLabel={labels.ageSummaryLabel}
                    items={ageSummary.map((s) => ({
                      key: s.key ?? s.label,
                      label: s.label,
                      value: s.value,
                      sub: s.sub,
                      testId: s.key ? `status-age-summary-${s.key}` : undefined,
                    }))}
                  />
                )}
              </div>
            )
        )}
        {activeTab === 'turnover' && turnover && (
          <OrgSnapshotTurnoverView turnover={turnover} labels={labels} />
        )}
      </Panel>

      {/* 원본 명단 — 집계만으로는 "실제 누가 있었나"에 답할 수 없다. 화면의 표와
          내보내기 CSV 가 같은 열·같은 데이터를 쓴다(org-snapshot-spec §1). */}
      <Panel
        testId="status-roster-panel"
        title={labels.rosterTitle}
        actions={(
          <Button
            variant="secondary"
            size="sm"
            aria-expanded={rosterOpen}
            onClick={() => setRosterOpen((v) => !v)}
            data-testid="status-roster-toggle"
          >
            {rosterOpen ? labels.rosterCollapse : labels.rosterExpand}
            {rosterOpen ? <ChevronUpGlyph size={16} /> : <ChevronDownGlyph size={16} />}
          </Button>
        )}
      >
        {/* 기록 시작 전(C1)이면 인원은 «—» — 0 으로 쓰면 «그날 0명»이라는 사실 주장이 된다(§1 «0 금지») */}
        {/* 기록 시작 전에도 머리 줄은 «{조회일} 기준 재직 기록 없음 · …» — 인원 자리에 «—»·공란·«0»·«명»을 쓰지 않는다(TC-ADM-724 4단계 · pivit-work PW-3216 David 12-15) */}
        <NoticeLines tone="muted" lines={[`${fill(labels.rosterHeadCount ?? DEFAULT_LABELS.rosterHeadCount, { date: dayInText(queryDate), count: noRecord ? (labels.rosterHeadNoRecord ?? DEFAULT_LABELS.rosterHeadNoRecord) : countText(labels, rosterCount ?? roster.length) })} · ${labels.rosterHint}`]} />
        {rosterOpen && (
          noRecord
            ? <EmptyState size="lg" data-testid="status-roster-c1" title={labels.asofOutOfRangeTitle} description={labels.asofOutOfRangeBody} />
            : (
                <SnapshotRoster
                  failure={rosterState === 'error' ? (
                    <EmptyState
                      data-testid="status-roster-error"
                      title={labels.rosterLoadError}
                      actions={
                        <Button variant="secondary" size="sm" onClick={() => onRosterRetry?.()} data-testid="status-roster-retry">
                          {labels.rosterRetry}
                        </Button>
                      }
                    />
                  ) : null}
                  rows={roster}
                  labels={labels}
                  showSalary={showSalary}
                  onMemberClick={onRosterMemberClick}
                  extraColumns={rosterExtraColumns}
                  baseColumns={rosterColumns}
                  loading={rosterState === 'loading'}
                  paging={rosterPaging}
                />
              )
        )}
      </Panel>
      </>)}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════
 * 2. 인사발령 단건
 * ════════════════════════════════════════════════════════════ */
/** 발령 항목 키 ↔ 3단 축 단계. 직렬 항목 키는 `jobLadder` 다(대시보드가 넘기는 이름). */
const AXIS_LEVEL_OF_FIELD = { jobFamily: 'family', jobLadder: 'ladder', jobDuty: 'duty' };
const AXIS_FIELD_OF_LEVEL = { family: 'jobFamily', ladder: 'jobLadder', duty: 'jobDuty' };

/** 발령일이 오늘 이후면 그 칸 아래 안내 — 저장해도 그날까지는 값이 안 바뀐다 (§2 · PW-1422). */
function ScheduledHint({ date, today, labels }) {
  if (!date || !today || date <= today) return null;
  return (
    <div className="admin-snap-sched-hint" data-testid="snap-scheduled-hint">
      {fill(labels.scheduledHint, { date: dayInText(date) })}
    </div>
  );
}

function AppointmentSingleView({
  members, fieldOptions, changeableFields, selectFieldKeys, appointmentTypes,
  jobAxis, onOpenFieldOptions,
  labels, onSubmit, defaultDate = '', today = '',
}) {
  // 이름표와 칸을 잇는 id (PW-3897)
  const fid = useId();
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedMember, setSelectedMember] = useState(null);
  /**
   * 같은 사람·같은 항목의 예정 발령과 부딪쳤을 때 `{ date, fields }` (PW-1422 · §2).
   * 앱이 거절 응답을 이 모양으로 `err.pendingConflict` 에 실어 던진다. 덮어쓰면 같은
   * 발령을 `replacePending: true` 로 다시 보낸다.
   */
  const [pendingConflict, setPendingConflict] = useState(null);
  const [selectedFields, setSelectedFields] = useState(() => new Set());
  const [appointmentType, setAppointmentType] = useState('');
  const [appointmentDate, setAppointmentDate] = useState(defaultDate);
  const [reason, setReason] = useState('');
  const [changes, setChanges] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  /** 3단 연동 안내 — `applyJobAxisChange` 의 notice (PW-748) */
  const [axisNotice, setAxisNotice] = useState(null);

  /**
   * 세 칸의 «발령 뒤» 값 — 체크한 항목은 고른 값, 안 체크한 항목은 그 사람의 지금 값.
   * 직렬만 바꾸는 발령이면 그 사람의 지금 직군으로 좁히고, 지금 직무가 새 직렬에 안
   * 맞는지도 이 값으로 본다(PW-748). 체크만 하고 아직 안 고른 칸은 빈 값이다.
   */
  const axisValues = {};
  for (const level of ['family', 'ladder', 'duty']) {
    const f = AXIS_FIELD_OF_LEVEL[level];
    axisValues[level] = selectedFields.has(f)
      ? (changes[f] ?? '')
      : (selectedMember?.fieldValues?.[f] ?? '');
  }
  const pickAxis = (level, value, group) => {
    const applied = applyJobAxisChange(jobAxis, axisValues, level, value, group);
    const { next } = applied;
    let { notice } = applied;
    // 고른 직렬이 직군 둘 이상에 걸리면 직군 행을 함께 열고 «직군도 함께 선택해 주세요»
    // (org-snapshot-spec §2 [L] 2026-08-07). 묶음에서 골라 직군이 채워졌어도 그 직군이 맞는지
    // 어드민이 보게 한다 — 그대로 두면 확정 때 이 행은 빠진다. 지운 칸 안내가 있으면 그게 먼저다.
    const familyOwners = level === 'ladder' && value
      ? Object.entries(jobAxis?.laddersByFamily ?? {}).filter(([, ls]) => (ls ?? []).includes(value)).length
      : 0;
    const familyRequired = familyOwners > 1;
    if (familyRequired && !/Reset/.test(notice?.kind ?? '')) {
      notice = { kind: 'familyRequired', field: 'family' };
    }
    // 바뀌는 칸은 «변경 후» 에 싣고, 체크 안 된 칸이면 항목을 함께 체크한다 — 직렬만 바꿨는데
    // 지금 직무가 새 직렬에 없으면 직무를 비우는 것까지 이 발령에 들어가야 저장된다.
    const touched = ['family', 'ladder', 'duty'].filter(
      (l) => l === level || next[l] !== axisValues[l],
    );
    setChanges((p) => {
      const out = { ...p };
      for (const l of touched) out[AXIS_FIELD_OF_LEVEL[l]] = next[l];
      if (familyRequired && !(AXIS_FIELD_OF_LEVEL.family in out)) out[AXIS_FIELD_OF_LEVEL.family] = next.family;
      return out;
    });
    setSelectedFields((prev) => {
      const out = new Set(prev);
      for (const l of touched) out.add(AXIS_FIELD_OF_LEVEL[l]);
      // 고른 직렬이 직군 여럿에 걸리면(직무면 직렬 여럿) 위 칸을 비운 채 행을 연다 —
      // 쌍 검증(INV-3·INV-8)을 통과하려면 어드민이 그 칸을 골라야 한다(org-snapshot-spec §2).
      if (familyRequired || notice?.kind === 'familyAmbiguous') out.add(AXIS_FIELD_OF_LEVEL.family);
      if (notice?.kind === 'ladderAmbiguous') out.add(AXIS_FIELD_OF_LEVEL.ladder);
      return out;
    });
    setAxisNotice(notice);
  };

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return members;
    const q = searchQuery.toLowerCase();
    return members.filter((m) =>
      m.name.toLowerCase().includes(q) || (m.employeeCode && m.employeeCode.toLowerCase().includes(q)));
  }, [members, searchQuery]);

  const toggleField = (f) => {
    const adding = !selectedFields.has(f);
    // 직무만 체크하면 위 칸인 직렬 행을 함께 연다(org-snapshot-spec §2 [L] 2026-08-16) — 직무
    // 선택지는 직렬 아래로 좁혀지고 (직렬, 직무) 쌍이 맞아야 저장된다. 지금 직렬을 «변경 후»에
    // 채워 두므로 좁히는 기준은 그대로고, 바꾸지 않으면 확정 때 이 행은 빠진다.
    const ladderField = AXIS_FIELD_OF_LEVEL.ladder;
    const openLadder = adding && jobAxis && f === AXIS_FIELD_OF_LEVEL.duty
      && !selectedFields.has(ladderField) && changeableFields.includes(ladderField);
    if (openLadder) {
      setChanges((p) => (ladderField in p
        ? p
        : { ...p, [ladderField]: selectedMember?.fieldValues?.[ladderField] ?? '' }));
    }
    setSelectedFields((prev) => {
      const next = new Set(prev);
      if (next.has(f)) next.delete(f); else next.add(f);
      if (openLadder) next.add(ladderField);
      return next;
    });
  };

  const reset = () => {
    setSelectedMember(null); setSelectedFields(new Set());
    setAppointmentType(''); setAppointmentDate(defaultDate); setReason('');
    setChanges({}); setDone(false); setSubmitError(''); setAxisNotice(null);
    setPendingConflict(null);
  };

  const handleConfirm = async ({ replacePending = false } = {}) => {
    if (!selectedMember) return;
    setSubmitting(true);
    setSubmitError('');
    setPendingConflict(null);
    try {
      const allChanges = Array.from(selectedFields).map((f) => ({
        field: f,
        before: selectedMember.fieldValues?.[f] ?? '',
        after: changes[f] ?? '',
      }));
      // 함께 열린 직군·직렬 행을 그대로 두었으면(전 = 후) 이력에 「직렬: A → A」로 남기지 않는다.
      const AXIS_PARENTS = [AXIS_FIELD_OF_LEVEL.family, AXIS_FIELD_OF_LEVEL.ladder];
      const unchangedParent = (c) => AXIS_PARENTS.includes(c.field) && c.after === c.before;
      const changeList = allChanges.some((c) => !unchangedParent(c))
        ? allChanges.filter((c) => !unchangedParent(c))
        : allChanges;
      await onSubmit?.({
        userId: selectedMember.id,
        type: appointmentType,
        date: appointmentDate,
        reason,
        changes: changeList,
        ...(replacePending ? { replacePending: true } : {}),
      });
      setDone(true);
    } catch (err) {
      if (err?.pendingConflict && !replacePending) {
        setPendingConflict(err.pendingConflict);
        return;
      }
      // 실패를 삼키고 '발령 완료' 를 띄우면 어드민은 반영된 줄 알고 화면을 닫는다.
      setSubmitError(failureText(err, String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="admin-snap-done">
        <div className="admin-snap-done-icon">✓</div>
        <div className="admin-snap-done-title">{labels.appointmentDone}</div>
        <button type="button" className="admin-emp-btn is-soft" onClick={reset}>{labels.close}</button>
      </div>
    );
  }

  return (
    <div className="admin-snap-canvas">
      <div className="admin-snap-appt-grid">
        <div className="admin-snap-panel">
          <p className="admin-snap-panel-head">{labels.target}</p>
          <input
            className="admin-snap-search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={labels.searchMember}
          />
          <div className="admin-snap-target-list">
            {filtered.map((m) => (
              <button
                key={m.id}
                type="button"
                className={`admin-snap-target-item${selectedMember?.id === m.id ? ' is-selected' : ''}`}
                onClick={() => { setSelectedMember(m); setAxisNotice(null); }}
              >
                <div>
                  <div className="admin-snap-target-name">{m.name}</div>
                  <div className="admin-snap-target-meta">
                    {m.employeeCode && <span className="admin-snap-mono">{m.employeeCode}</span>}
                    {m.title && <span> · {m.title}</span>}
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="admin-snap-panel">
          <p className="admin-snap-panel-head">{labels.selectFields}</p>
          {/* 여럿 고르는 칸이라 공용 체크박스 — 하나만 고르는 칩과 구별된다(PW-1895). */}
          <div className="admin-snap-check-row">
            {changeableFields.map((f) => (
              <Checkbox
                key={f}
                checked={selectedFields.has(f)}
                onChange={() => toggleField(f)}
                label={labels.fieldLabels[f] ?? f}
              />
            ))}
          </div>

          <div className="admin-snap-appt-info">
            <div className="admin-snap-field">
              <label className="admin-snap-field-label" htmlFor={`${fid}-type`}>{labels.appointmentType}</label>
              <Select id={`${fid}-type`} className="admin-snap-select" value={appointmentType} onChange={(e) => setAppointmentType(e.target.value)} data-testid="appointment-single-type">
                <option value="">{labels.selectPlaceholder}</option>
                {appointmentTypes.map((at) => <option key={at} value={at}>{labels.typeLabels[at] ?? at}</option>)}
              </Select>
            </div>
            <div className="admin-snap-field">
              <label className="admin-snap-field-label" htmlFor={`${fid}-date`}>{labels.appointmentDate}</label>
              <DateInput id={`${fid}-date`} className="admin-snap-input" value={appointmentDate} onChange={setAppointmentDate} />
              <ScheduledHint date={appointmentDate} today={today} labels={labels} />
            </div>
            <div className="admin-snap-field">
              <label className="admin-snap-field-label" htmlFor={`${fid}-reason`}>{labels.reason}</label>
              <input id={`${fid}-reason`} className="admin-snap-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={labels.reasonPlaceholder} />
            </div>
          </div>

          {selectedFields.size > 0 && selectedMember ? (
            <div className="admin-snap-card-section">
              <RosterTable scroll="none" tableClassName="admin-snap-table">
                <RosterTable.Head>
                  <RosterTable.HeadCell>{labels.selectFields}</RosterTable.HeadCell>
                  <RosterTable.HeadCell>{labels.fieldBefore}</RosterTable.HeadCell>
                  <RosterTable.HeadCell aria-hidden="true" />
                  <RosterTable.HeadCell>{labels.fieldAfter}</RosterTable.HeadCell>
                </RosterTable.Head>
                <RosterTable.Body>
                  {Array.from(selectedFields).map((f) => {
                    const opts = fieldOptions[f] ?? [];
                    const axisLevel = jobAxis ? AXIS_LEVEL_OF_FIELD[f] : null;
                    const useSelect = selectFieldKeys.includes(f) && opts.length > 0;
                    return (
                      <RosterTable.Row key={f}>
                        <RosterTable.Cell className="admin-snap-ba-field">
                          {labels.fieldLabels[f] ?? f}
                          {/* 직함은 HR·소속 팀장 이상만 낸다 — 발령 주체를 화면에서 못 박는다(§2 직함변경의 발령 주체) */}
                          {f === 'businessTitle' && (
                            <Tooltip content={labels.titleLockHint}>
                              <span className="admin-snap-lock" aria-label={labels.titleLockHint} data-testid="appointment-single-title-lock">
                                <LockGlyph size={12} />
                              </span>
                            </Tooltip>
                          )}
                        </RosterTable.Cell>
                        <RosterTable.Cell className="admin-snap-ba-before">{selectedMember.fieldValues?.[f] || labels.valueNone}</RosterTable.Cell>
                        <RosterTable.Cell className="admin-snap-ba-arrow">→</RosterTable.Cell>
                        <RosterTable.Cell>
                          {axisLevel ? (
                            /* §3.5-A — 위 칸으로 좁히고, 고를 값이 없으면 자유 입력 대신 사유 +
                               [조직 설정 →]. 적어 넣은 값은 발령 확정에서 거절된다(PW-748). */
                            <>
                              <JobAxisSelect
                                level={axisLevel}
                                values={axisValues}
                                jobAxis={jobAxis}
                                labels={labels}
                                placeholder={labels.selectPlaceholder}
                                onPick={pickAxis}
                                onOpenFieldOptions={onOpenFieldOptions}
                                className="admin-snap-select"
                                testId={`appointment-single-${f}`}
                              />
                              {axisNotice && axisNotice.field === axisLevel && (
                                <div
                                  className={`admin-snap-aff-msg${/Reset|Ambiguous|Required/.test(axisNotice.kind) ? ' is-warn' : ''}`}
                                  role="status"
                                  data-testid="appointment-single-axis-notice"
                                >
                                  {/^family(Required|Ambiguous)$/.test(axisNotice.kind) && labels.apptFamilyRequired
                                    ? labels.apptFamilyRequired
                                    : jobAxisNoticeText(axisNotice, labels)}
                                </div>
                              )}
                            </>
                          ) : useSelect ? (
                            <Select
                              className="admin-snap-select"
                              value={changes[f] ?? ''}
                              searchable
                              onChange={(e) => setChanges((p) => ({ ...p, [f]: e.target.value }))}
                            >
                              <option value="">{labels.selectPlaceholder}</option>
                              {opts.map((o) => <option key={o} value={o}>{o}</option>)}
                            </Select>
                          ) : (
                            <input
                              className="admin-snap-input is-mono"
                              value={changes[f] ?? ''}
                              onChange={(e) => setChanges((p) => ({ ...p, [f]: e.target.value }))}
                              placeholder={labels.selectPlaceholder}
                            />
                          )}
                        </RosterTable.Cell>
                      </RosterTable.Row>
                    );
                  })}
                </RosterTable.Body>
              </RosterTable>
            </div>
          ) : (
            <EmptyState description={labels.noFieldsSelected} />
          )}

          {/* 저장 실패는 오류(빨강). 노란 상자는 덮어쓰기를 묻는 경고에만 쓴다(PW-1895). */}
          {submitError && (
            <p className="dp-field-error admin-snap-error" role="alert">{submitError}</p>
          )}
          {pendingConflict && (
            <div className="admin-snap-warnbox admin-snap-overwrite" role="alert" data-testid="snap-pending-overwrite">
              <span>{fill(labels.pendingOverwriteAsk, { ...pendingConflict, date: dayInText(pendingConflict.date) })}</span>
              <span className="admin-snap-overwrite-actions">
                <button type="button" className="admin-emp-btn is-soft" onClick={() => setPendingConflict(null)}>{labels.cancel}</button>
                <button
                  type="button"
                  className="admin-emp-btn is-primary"
                  disabled={submitting}
                  onClick={() => handleConfirm({ replacePending: true })}
                  data-testid="snap-pending-overwrite-confirm"
                >
                  {labels.pendingOverwriteConfirm}
                </button>
              </span>
            </div>
          )}
          <div className="admin-snap-actions">
            <button type="button" className="admin-emp-btn is-soft" onClick={reset}>{labels.cancel}</button>
            {/* 발령 유형도 있어야 누른다(PW-1058) — 서버는 유형이 없으면 거절한다. */}
            <button
              type="button"
              className="admin-emp-btn is-primary"
              onClick={() => handleConfirm()}
              disabled={!selectedMember || !appointmentType || selectedFields.size === 0 || !appointmentDate || submitting}
              data-testid="snap-single-confirm"
            >
              {labels.confirmAppointment}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════
 * 3. 인사발령 대량
 * ════════════════════════════════════════════════════════════ */
/* 상태 아이콘 — 이모지 글리프 대신 인라인 SVG(색은 부모 color 상속). */
function StatusIcon({ tone, size = 12 }) {
  const path = tone === 'ok'
    ? <polyline points="20 6 9 17 4 12" />
    : tone === 'error'
      ? <><circle cx="12" cy="12" r="9" /><line x1="8" y1="12" x2="16" y2="12" /></>
      : <><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></>;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      {path}
    </svg>
  );
}

/* ── 인사 발령 — 대량 ────────────────────────────────────────
   겸직(다중 소속)은 행을 나누지 않고 조직경로 한 칸에 `|` 배열로 넣는다
   (org-snapshot-spec.md §3-A). 파싱·검증 규칙은 소비자가 `parseUpload` 로
   주입한다 — 조직 트리·현재 소속·조직장 같은 판정 근거가 앱에 있기 때문이다. */
/* 미리보기 «소속 변경» 칸 — 추가(+)·제거(−) 줄과 두 번 적힌 경로(A6 · 강조).
   줄이 3개를 넘으면 앞 3줄만 두고 나머지는 +N 으로 접고, 마우스를 올리면 전체를 보인다(§3-A A7). */
const AFF_VISIBLE_LINES = 3;
function AffiliationChangeLines({ row, labels }) {
  // 같은 경로가 두 번 적힌 행은 추가 줄에도 같은 경로가 두 번 온다 — 키에 순번을 붙인다.
  const lines = [
    ...(row.duplicates ?? []).map((tPath, i) => ({ key: `dup-${i}-${tPath}`, className: 'admin-snap-aff-dup', text: `${labels.affDuplicatePrefix} · ${tPath}` })),
    ...(row.added ?? []).map((tPath, i) => ({ key: `add-${i}-${tPath}`, className: 'admin-snap-aff-add', text: `+ ${tPath}` })),
    ...(row.removed ?? []).map((tPath, i) => ({ key: `rm-${i}-${tPath}`, className: 'admin-snap-aff-remove', text: `− ${tPath}` })),
  ];
  if (lines.length === 0) return <span className="admin-snap-pv-before">{labels.affNoChange}</span>;
  const shown = lines.slice(0, AFF_VISIBLE_LINES);
  const hidden = lines.slice(AFF_VISIBLE_LINES);
  return (
    <>
      {shown.map((l) => <div key={l.key} className={l.className}>{l.text}</div>)}
      {hidden.length > 0 && (
        <span className="admin-snap-aff-more" title={lines.map((l) => l.text).join('\n')}>
          {fill(labels.affMoreLines, { n: hidden.length })}
        </span>
      )}
    </>
  );
}

function AppointmentBulkView({
  members, bulkFields, labels, onSubmit, defaultDate = '',
  parseUpload, onFixPrimary, onRowAction, affiliationTemplate, fieldValueText = (f, v) => v,
  /* 앱이 목록을 못 받아 파일 검사를 못 하는 동안 true (pivit-work PW-4436) — 그 까닭으로 거절한 파일
     (`parseUpload` 결과의 `blocked`)의 빨간 줄과 파일 이름을, 풀리는 순간 함께 지운다. */
  uploadBlocked = false,
  /* 구성원 설정에서 연 대량 발령의 [← 발령 이력] (PW-2034). 넘기면 머리 줄이 생긴다 — 조직 현황 머리와 같은 모양 */
  onBack,
  /* 발령 충돌 얼럿 자리 (PW-2349 · org-snapshot-spec §6-7 · 발령 이력 정책 v1.5 §3) — ③ 요약 아래·«발령 확정» 위.
     충돌을 재고 고르는 일은 앱이 한다: ③ 의 확정 대상·발령일이 바뀔 때마다 `onReviewChange` 로 확정과 같은 모양을 넘기고,
     앱이 그린 얼럿(`beforeConfirm`)을 이 자리에 둔다. `confirmBlocked` 면 «발령 확정»을 막는다(다 고르기 전 등) */
  onReviewChange,
  beforeConfirm,
  /* 조직 변경 승인 안내 한 줄 (pivit-work PW-2597 · 발령 이력 정책 §3 «대량 발령 ③ 승인 안내») — 앱이 지은 글.
     «매니저가 바뀌는 {N}명은 승인자 {M}명의 승인을 받은 뒤 반영돼요 …». 확정 버튼을 막지 않는다 */
  approvalNote,
  confirmBlocked = false,
  /* «발령 완료» 아래 덧붙일 한 줄 (PW-2349 · 발령 이력 정책 v1.5 — «예정 발령으로 N건을 남겼어요»). 앱이 확정이 끝난 뒤 채운다 */
  doneNote,
  /* ③ «발령 확정» 옆 [조직도 미리 보기] (pivit-work PW-2349 · org-snapshot-spec §6-5) — `({ rows, date, errorRows }) => void`.
     정상 행만 싣고 오류 행 수를 함께 넘긴다(«오류 N행은 넣지 않았어요»). 미주입이면 버튼이 없다. */
  onPreview,
  /* ③ [임시저장] (PW-2349 · §6-4) — `({ fields, rows, previewRows, date, reason, affiliationMode, fileName }) => Promise`.
     성공하면 앱이 화면을 닫는다. 미주입이면 버튼이 없다. */
  onSaveDraft,
  /* 임시저장한 발령안 이어서 열기 (PW-2349 · §6-4 «이어서») — `{ token, fields, previewRows, date, reason, affiliationMode, fileName }`.
     토큰이 바뀔 때 한 번 ③ 검증 & 확정을 채운 채로 연다. */
  resume,
}) {
  // 이름표와 칸을 잇는 id (PW-3897)
  const fid = useId();
  const [step, setStep] = useState(1);
  const [selectedColumns, setSelectedColumns] = useState(() => new Set());
  const [file, setFile] = useState(null);
  const [reason, setReason] = useState('');
  // 발령 일자는 비워 두지 않는다 — 빈 값으로 확정하면 서버가 400 을 돌려주는데
  // 화면에는 아무 설명도 남지 않아 "확정이 안 눌린다" 로 보인다.
  const [date, setDate] = useState(defaultDate);
  const [previewRows, setPreviewRows] = useState([]);
  const [affiliationMode, setAffiliationMode] = useState(false);
  const [parseError, setParseError] = useState('');
  // 파일에서 읽지 않은 열 등 파일 단위 안내 — 조용히 버리지 않는다(§3 [L] 2026-08-16).
  const [parseNotices, setParseNotices] = useState([]);
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const fileInputRef = useRef(null);
  const [resumedToken, setResumedToken] = useState(null);
  const [draftSaving, setDraftSaving] = useState(false);
  const [rejectedWhileBlocked, setRejectedWhileBlocked] = useState(false);
  if (rejectedWhileBlocked && !uploadBlocked) {
    setRejectedWhileBlocked(false);
    setParseError('');
    setFile(null);
  }
  if (resume && resume.token !== resumedToken) {
    setResumedToken(resume.token);
    setSelectedColumns(new Set(resume.fields ?? []));
    setPreviewRows(resume.previewRows ?? []);
    setDate(resume.date || defaultDate);
    setReason(resume.reason ?? '');
    setAffiliationMode(Boolean(resume.affiliationMode));
    setFile(resume.fileName ? { name: resume.fileName } : null);
    setStep(3);
  }

  const fields = Array.from(selectedColumns);
  const okRows = previewRows.filter((r) => r.status === 'ok');
  // 겸직 미리보기에서는 조직경로가 '소속 변경' 열로 이미 표현된다 — 같은 값을
  // '변경 전/후 조직경로' 로 한 번 더 두면 늘 비어 있는 빈 열이 남는다.
  const previewFields = affiliationMode ? fields.filter((f) => f !== 'orgPath') : fields;
  const warnRows = previewRows.filter((r) => r.status === 'warn');
  const errorRows = previewRows.filter((r) => r.status === 'error');
  // 확정 대상 = 정상 + 경고(진행 가능). 제외 행은 빠진다(§3-A-3).
  const applicableRows = useMemo(() => previewRows.filter((r) => r.status !== 'error'), [previewRows]);

  const toggleColumn = (f) => setSelectedColumns((prev) => {
    const next = new Set(prev);
    if (next.has(f)) next.delete(f); else next.add(f);
    return next;
  });

  /* 템플릿 — 겸직 열(주소속·조직장)과 **실제 겸직 샘플 행**을 함께 싣는다.
     빈 행만 주면 HR 이 구분자를 모른 채 행을 쪼개고, 그러면 뒤 행이 앞 행을
     덮어써 겸직이 아니라 이동이 된다(B1 선언형 덮어쓰기). */
  const downloadTemplate = useCallback(() => {
    // 양식 열 이름은 화면 이름표와 다를 수 있다(CSV 공통 열 이름) — 앱이 주면 그것을, 없으면 화면 이름표를 쓴다
    const headerOf = labels.templateFieldLabels ?? labels.fieldLabels;
    const fieldLabels = fields.map((f) => headerOf[f] ?? labels.fieldLabels[f] ?? f);
    const extraCols = affiliationTemplate?.columns ?? [];
    const headers = [labels.templateTarget ?? labels.target, labels.templateEmployeeCode ?? '사번', ...fieldLabels, ...extraCols];
    const sampleByField = affiliationTemplate?.sampleByField ?? {};
    const sample = [
      labels.templateSampleName ?? '홍길동', 'EMP001',
      ...fields.map((f) => sampleByField[f] ?? ''),
      ...(affiliationTemplate?.sample ?? extraCols.map(() => '')),
    ];
    const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : v);
    triggerCSVDownload(
      [headers.map(esc).join(','), sample.map(esc).join(',')].join('\n'),
      'pivit_appointment_template.csv',
    );
  }, [fields, labels, affiliationTemplate]);

  const parseUploaded = useCallback(async (f) => {
    // 한국어 엑셀이 저장한 EUC-KR 파일도 열 이름이 깨지지 않게 읽는다 (PW-968).
    const text = await readCsvFileText(f);
    // 소비자가 파서를 주입하면 겸직 검증(§3-A)을 그쪽 규칙으로 돌린다.
    // XLSX 처럼 글자로 못 읽는 파일은 소비자가 `file` 로 직접 읽는다 — 그래서 결과가 약속(Promise)일 수 있다.
    if (parseUpload) {
      const parsed = await parseUpload(text, { fields, fileName: f.name, file: f });
      setPreviewRows(parsed?.rows ?? []);
      setAffiliationMode(!!parsed?.hasAffiliationColumns);
      setParseError(parsed?.error ?? '');
      setRejectedWhileBlocked(!!parsed?.blocked);
      setParseNotices(parsed?.notices ?? []);
      // 거절 이유는 Step 2 에만 그린다 — 넘어가면 이유 대신 «파일 검증 대기 중»만 남는다 (PW-1532).
      return !parsed?.error;
    }
    const lines = text.replace(/^﻿/, '').split(/\r?\n/).filter((l) => l.trim());
    if (lines.length < 2) return;
    const header = parseCSVLine(lines[0]);
    const codeIdx = header.findIndex((h) => h === '사번');
    const colMap = new Map();
    for (let i = 0; i < header.length; i++) {
      if (i === 0 || i === codeIdx) continue;
      const matched = bulkFields.find((fk) => (labels.fieldLabels[fk] ?? fk) === header[i]);
      if (matched) colMap.set(i, matched);
    }
    const rows = [];
    for (let r = 1; r < lines.length; r++) {
      const cols = parseCSVLine(lines[r]);
      const name = cols[0]?.trim() ?? '';
      if (!name) continue;
      const code = codeIdx >= 0 ? (cols[codeIdx]?.trim() ?? '') : '';
      let matched = code ? members.find((m) => m.employeeCode === code) : null;
      if (!matched) matched = members.find((m) => m.name === name) ?? null;
      const changes = {};
      colMap.forEach((fk, idx) => {
        const after = cols[idx]?.trim() ?? '';
        if (after) changes[fk] = { before: matched ? (matched.fieldValues?.[fk] ?? '') : '', after };
      });
      rows.push({ name, employeeCode: code || undefined, matchedMember: matched, changes, status: matched ? 'ok' : 'warn' });
    }
    setPreviewRows(rows);
    setAffiliationMode(false);
    setParseError('');
    setParseNotices([]);
  }, [members, bulkFields, labels, parseUpload, fields]);

  // 파싱을 마쳐야 Step 3 으로 넘어간다 — 검증을 건너뛴 확정 경로를 두지 않는다.
  const acceptFile = (f) => {
    if (!f) return;
    if (rejectedWhileBlocked) {
      setRejectedWhileBlocked(false);
      setParseError('');
    }
    setFile(f);
    Promise.resolve(parseUploaded(f)).then((ok) => { if (ok !== false) setStep(3); });
  };
  const onFileChange = (e) => {
    acceptFile(e.target.files?.[0]);
    // 거절된 파일을 고쳐 같은 이름으로 다시 골라도 change 가 오게 비운다.
    e.target.value = '';
  };
  const onDrop = (e) => {
    e.preventDefault();
    acceptFile(e.dataTransfer.files?.[0]);
  };

  /* 주 소속 인라인 수정(§3-A-3) — 소비자가 재검증한 행으로 갈아 끼운다. */
  const fixPrimary = (row, value) => {
    if (!onFixPrimary) return;
    const next = onFixPrimary(row, value);
    if (!next) return;
    setPreviewRows((prev) => prev.map((r) => (r === row ? next : r)));
  };

  /* 행 처리 선택(신규 옵션 등록·직군 자동 보정·팀 자동 생성 — §3) — 주소속처럼 소비자가 재검증한 행으로 갈아 끼운다. */
  const toggleRowAction = (row, key, checked) => {
    if (!onRowAction) return;
    const next = onRowAction(row, key, checked);
    if (!next) return;
    setPreviewRows((prev) => prev.map((r) => (r === row ? next : r)));
  };

  /** 확정에 실리는 행 — «발령 확정»과 발령 충돌 미리 재기가 같은 모양을 쓴다(갈리면 미리 잰 충돌이 거짓이 된다). */
  const confirmRows = useMemo(
    () => applicableRows
      .filter((r) => r.memberId || r.matchedMember)
      .map((r) => ({
        memberId: r.memberId ?? r.matchedMember.id,
        changes: r.fieldChanges ?? r.changes ?? {},
        ...(r.teams ? { affiliation: { teams: r.teams, primary: r.primary, leaders: r.leaders ?? [] } } : {}),
      })),
    [applicableRows],
  );
  useEffect(() => {
    if (step === 3 && onReviewChange) onReviewChange({ rows: confirmRows, date });
  }, [step, confirmRows, date, onReviewChange]);

  const handleConfirm = async () => {
    if (applicableRows.length === 0) return;
    setSubmitting(true);
    setSubmitError('');
    try {
      // 소비자가 false 를 돌려주면 확정하지 않은 것이다 — 그 위에 띄운 확인 창에서 [돌아가기]를 눌렀다(pivit-work PW-2349
      // «같은 예정 발령 나눠 고름 팝업»). ③ 에 그대로 남고 오류도 없다.
      const outcome = await onSubmit?.({
        rows: confirmRows,
        date,
        reason,
        fields,
      });
      if (outcome !== false) setDone(true);
    } catch (err) {
      // 실패를 삼키고 '발령 완료' 를 띄우면 어드민은 반영된 줄 알고 화면을 닫는다.
      setSubmitError(failureText(err, String(err)));
    } finally {
      setSubmitting(false);
    }
  };

  const reset = () => {
    setStep(1); setSelectedColumns(new Set()); setFile(null);
    setReason(''); setDate(defaultDate); setPreviewRows([]); setDone(false);
    setAffiliationMode(false); setParseError(''); setParseNotices([]); setSubmitError('');
  };

  if (done) {
    return (
      <div className="admin-snap-done">
        <div className="admin-snap-done-icon">✓</div>
        <div className="admin-snap-done-title">{labels.appointmentDone}</div>
        <div className="admin-snap-done-sub">{labels.okCount} {applicableRows.length}{labels.countUnit}</div>
        {doneNote && <div className="admin-snap-done-sub">{doneNote}</div>}
        <button type="button" className="admin-emp-btn is-soft" onClick={reset}>{labels.close}</button>
      </div>
    );
  }

  const steps = [
    { num: 1, label: labels.stepSelectFields },
    { num: 2, label: labels.stepFileUpload },
    { num: 3, label: labels.stepValidate },
  ];

  return (
    <div className="admin-snap-canvas">
      {onBack && (
        <header className="admin-snap-header">
          <div>
            <div className="admin-snap-header-title">{labels.bulkTitle}</div>
          </div>
          <div className="admin-snap-header-side">
            <div className="admin-snap-header-actions">
              <Button variant="secondary" size="sm" onClick={() => onBack()} data-testid="snap-bulk-back">
                {labels.backToHistory}
              </Button>
            </div>
          </div>
        </header>
      )}
      <div className="admin-snap-steps">
        {steps.map((s, idx) => (
          <div key={s.num} style={{ display: 'flex', alignItems: 'center' }}>
            <div
              className={`admin-snap-step${step > s.num ? ' admin-snap-step-clickable' : ''}`}
              onClick={() => { if (step > s.num) setStep(s.num); }}
            >
              <div className={`admin-snap-step-badge${step >= s.num ? ' is-active' : ''}`}>
                {step > s.num ? '✓' : s.num}
              </div>
              <span className={`admin-snap-step-label${step === s.num ? ' is-active' : ''}`}>{s.label}</span>
            </div>
            {idx < steps.length - 1 && (
              <div className={`admin-snap-step-connector${step > s.num ? ' is-done' : ''}`} />
            )}
          </div>
        ))}
      </div>

      <div className="admin-snap-content">
        {step === 1 && (
          <div>
            <p className="admin-snap-subheading">{labels.selectColumns}</p>
            <div className="admin-snap-check-row" style={{ marginBottom: 16 }}>
              {bulkFields.map((f) => (
                <Checkbox
                  key={f}
                  checked={selectedColumns.has(f)}
                  onChange={() => toggleColumn(f)}
                  label={labels.fieldLabels[f] ?? f}
                />
              ))}
            </div>
            {selectedColumns.size > 0 && (
              <div className="admin-snap-hint">
                {labels.selectedColumnsPrefix}: <strong>{fields.map((f) => labels.fieldLabels[f] ?? f).join(', ')}</strong>
              </div>
            )}
            <div className="admin-snap-actions">
              <button type="button" className="admin-emp-btn is-primary" disabled={selectedColumns.size === 0} onClick={() => setStep(2)}>
                {labels.next}
              </button>
            </div>
          </div>
        )}

        {step === 2 && (
          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 16, flexWrap: 'wrap' }}>
              <button type="button" className="admin-emp-btn is-soft" onClick={downloadTemplate}>↓ {labels.downloadTemplate}</button>
              <span className="admin-snap-dropzone-sub" style={{ marginTop: 0 }}>
                {labels.templateColumnsPrefix} {fields.map((f) => (labels.templateFieldLabels ?? labels.fieldLabels)[f] ?? labels.fieldLabels[f] ?? f).join(', ')} {labels.templateColumnsSuffix}
              </span>
            </div>
            <div className="admin-snap-field is-form" style={{ marginBottom: 24 }}>
              <label className="admin-snap-field-label" htmlFor={`${fid}-reason1`}>{labels.reason}</label>
              <input id={`${fid}-reason1`} className="admin-snap-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={labels.bulkReasonPlaceholder} />
            </div>
            <div
              className={`admin-snap-dropzone${file ? ' is-loaded' : ''}`}
              onClick={() => fileInputRef.current?.click()}
              onDrop={onDrop}
              onDragOver={(e) => e.preventDefault()}
            >
              <input ref={fileInputRef} type="file" accept=".xlsx,.csv" onChange={onFileChange} style={{ display: 'none' }} />
              <div className="admin-snap-dropzone-icon"><IconUpload size={24} /></div>
              {file ? (
                <div className="admin-snap-dropzone-title">{file.name}</div>
              ) : (
                <>
                  <div className="admin-snap-dropzone-title">{labels.dragOrClick}</div>
                  <div className="admin-snap-dropzone-sub">{labels.supportedFormats}</div>
                </>
              )}
            </div>
            {/* 겸직 포맷 안내 — 구분자를 모르면 행을 쪼개고, 그러면 뒤 행이 앞 행을 덮어쓴다(B1). */}
            {affiliationTemplate && (
              <div className="admin-snap-hint">
                <strong>{labels.affFormatTitle}</strong> {labels.affFormatBody}
                <br />
                {labels.affFormatRule}
              </div>
            )}
            {parseError && (
              <p className="dp-field-error admin-snap-error" role="alert">{parseError}</p>
            )}
            <div className="admin-snap-actions">
              <button type="button" className="admin-emp-btn is-soft" onClick={() => setStep(1)}>{labels.prev}</button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div className="admin-snap-status-badges">
              <StatusBadge className="admin-snap-status-badge is-ok">
                <StatusIcon tone="ok" /> {labels.okCount} {okRows.length}{labels.countUnit}
              </StatusBadge>
              {warnRows.length > 0 && (
                <StatusBadge className="admin-snap-status-badge is-warn">
                  <StatusIcon tone="warn" /> {labels.warnCount} {warnRows.length}{labels.countUnit}
                </StatusBadge>
              )}
              {errorRows.length > 0 && (
                <StatusBadge className="admin-snap-status-badge is-error">
                  <StatusIcon tone="error" /> {labels.errorCount} {errorRows.length}{labels.countUnit}
                </StatusBadge>
              )}
            </div>
            {/* B2 — 선언형 덮어쓰기의 파괴성을 확정 전에 반드시 알린다. 이 문장이 없으면
                어드민이 "추가만 되는" 동작을 기대하고 남의 겸직을 통째로 날린다. */}
            {affiliationMode && (
              <div className="admin-snap-warnbox">{labels.affOverwriteWarning}</div>
            )}
            {parseNotices.map((text, ni) => (
              <div key={`notice-${ni}`} className="admin-snap-hint" role="status">{text}</div>
            ))}
            {previewRows.length > 0 ? (
              <RosterTable nowrap tableClassName="admin-snap-table admin-snap-preview-table">
                  <RosterTable.Head>
                      <RosterTable.HeadCell>{labels.target}</RosterTable.HeadCell>
                      {affiliationMode && (
                        <>
                          <RosterTable.HeadCell>{labels.affColChange}</RosterTable.HeadCell>
                          <RosterTable.HeadCell>{labels.affColPrimary}</RosterTable.HeadCell>
                          <RosterTable.HeadCell>{labels.affColLeader}</RosterTable.HeadCell>
                          <RosterTable.HeadCell>{labels.affColRole}</RosterTable.HeadCell>
                        </>
                      )}
                      {previewFields.map((f) => <RosterTable.HeadCell key={`b-${f}`}>{labels.fieldBefore} {labels.fieldLabels[f] ?? f}</RosterTable.HeadCell>)}
                      {previewFields.length > 0 && <RosterTable.HeadCell aria-hidden="true" />}
                      {previewFields.map((f) => <RosterTable.HeadCell key={`a-${f}`}>{labels.fieldAfter} {labels.fieldLabels[f] ?? f}</RosterTable.HeadCell>)}
                      <RosterTable.HeadCell>{labels.historyDetail}</RosterTable.HeadCell>
                    </RosterTable.Head>
                  <RosterTable.Body>
                    {previewRows.map((row, i) => {
                      const changes = row.fieldChanges ?? row.changes ?? {};
                      return (
                        <RosterTable.Row key={i} tone={row.status === 'warn' || row.status === 'error' ? row.status : undefined}>
                          <RosterTable.Cell className="admin-snap-pv-name">{row.name || ''}</RosterTable.Cell>
                          {affiliationMode && (
                            <>
                              <RosterTable.Cell>
                                <AffiliationChangeLines row={row} labels={labels} />
                              </RosterTable.Cell>
                              <RosterTable.Cell>
                                {/* 주소속 미지정·불일치는 여기서 바로 고칠 수 있다(§3-A-3). */}
                                {onFixPrimary && (row.primaryOptions ?? []).length > 1 ? (
                                  <Select
                                    className="admin-snap-input"
                                    aria-label={labels.affSelectPrimary}
                                    searchable
                                    value={row.primary || ''}
                                    onChange={(e) => fixPrimary(row, e.target.value)}
                                  >
                                    <option value="">{labels.affSelectPrimary}</option>
                                    {(row.primaryOptions ?? []).map((opt) => (
                                      <option key={opt} value={opt}>{opt}</option>
                                    ))}
                                  </Select>
                                ) : (
                                  <span className="admin-snap-pv-after">{row.primary || ''}</span>
                                )}
                              </RosterTable.Cell>
                              <RosterTable.Cell>
                                {(row.leaders ?? []).length
                                  ? (row.leaders ?? []).map((l) => <div key={l}>{l}</div>)
                                  : null}
                              </RosterTable.Cell>
                              <RosterTable.Cell>
                                {row.promote
                                  ? <span className="admin-snap-aff-promote">{labels.affPromote}</span>
                                  : <span className="admin-snap-pv-before">{labels.affNoChange}</span>}
                              </RosterTable.Cell>
                            </>
                          )}
                          {previewFields.map((f) => <RosterTable.Cell key={`b-${f}`} className="admin-snap-pv-before">{changes[f] ? (fieldValueText(f, changes[f].before) || labels.valueNone) : ''}</RosterTable.Cell>)}
                          {previewFields.length > 0 && <RosterTable.Cell className="admin-snap-ba-arrow">→</RosterTable.Cell>}
                          {previewFields.map((f) => <RosterTable.Cell key={`a-${f}`} className="admin-snap-pv-after">{changes[f] ? (fieldValueText(f, changes[f].after) || labels.valueNone) : ''}</RosterTable.Cell>)}
                          <RosterTable.Cell>
                            {row.status === 'ok' && (
                              <StatusBadge className="admin-snap-pv-status-ok"><StatusIcon tone="ok" /> {labels.statusOk}</StatusBadge>
                            )}
                            {row.status === 'warn' && (
                              <StatusBadge className="admin-snap-pv-status-warn"><StatusIcon tone="warn" /> {labels.warnCount}</StatusBadge>
                            )}
                            {row.status === 'error' && (row.statusTone === 'warn' ? (
                              <StatusBadge className="admin-snap-pv-status-warn"><StatusIcon tone="warn" /> {row.statusLabel || labels.statusError}</StatusBadge>
                            ) : (
                              <StatusBadge className="admin-snap-pv-status-error"><StatusIcon tone="error" /> {row.statusLabel || labels.statusError}</StatusBadge>
                            ))}
                            {(row.messages ?? []).map((m, mi) => (
                              <div
                                key={mi}
                                className={m.severity === 'error' ? 'admin-snap-aff-msg is-error' : 'admin-snap-aff-msg is-warn'}
                              >
                                {m.text}
                              </div>
                            ))}
                            {onRowAction && (row.actions ?? []).map((a) => (
                              <Checkbox
                                key={a.key}
                                className="admin-snap-aff-action"
                                inputClassName="dp-check-input"
                                checked={!!a.checked}
                                onChange={(e) => toggleRowAction(row, a.key, e.target.checked)}
                                label={a.label}
                              />
                            ))}
                          </RosterTable.Cell>
                        </RosterTable.Row>
                      );
                    })}
                  </RosterTable.Body>
              </RosterTable>
            ) : (
              <EmptyState description={labels.bulkPreviewPending} />
            )}
            <div className="admin-snap-appt-info" style={{ gridTemplateColumns: '1fr 1fr' }}>
              <div className="admin-snap-field">
                <label className="admin-snap-field-label" htmlFor={`${fid}-date`}>{labels.appointmentDate}</label>
                <DateInput id={`${fid}-date`} className="admin-snap-input" value={date} onChange={setDate} />
                <ScheduledHint date={date} today={defaultDate} labels={labels} />
              </div>
              <div className="admin-snap-field">
                <label className="admin-snap-field-label" htmlFor={`${fid}-reason`}>{labels.reason}</label>
                <input id={`${fid}-reason`} className="admin-snap-input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder={labels.bulkReasonPlaceholder} />
              </div>
            </div>
            {approvalNote && (
              <div className="admin-snap-sched-hint" data-testid="snap-bulk-approval-note">{approvalNote}</div>
            )}
            {beforeConfirm}
            {submitError && (
              <p className="dp-field-error admin-snap-error" role="alert">{submitError}</p>
            )}
            <div className="admin-snap-actions" style={{ justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="admin-emp-btn is-soft" onClick={() => setStep(2)}>{labels.prev}</button>
                <button type="button" className="admin-emp-btn is-soft" disabled={submitting} onClick={reset}>{labels.cancelAll}</button>
              </div>
              <div style={{ display: 'flex', gap: 'var(--spacing-md)' }}>
                {onPreview && (
                  <Button
                    className="admin-emp-btn is-secondary"
                    disabled={confirmRows.length === 0 || !date}
                    onClick={() => onPreview({ rows: confirmRows, date, errorRows: errorRows.length })}
                    data-testid="bulk-preview"
                  >
                    {labels.bulkPreview ?? '조직도 미리 보기'}
                  </Button>
                )}
                {onSaveDraft && (
                  <Button
                    className="admin-emp-btn is-secondary"
                    disabled={draftSaving || submitting || previewRows.length === 0}
                    onClick={async () => {
                      setDraftSaving(true);
                      setSubmitError('');
                      try {
                        await onSaveDraft({
                          fields, rows: confirmRows, previewRows, date, reason, affiliationMode, fileName: file?.name ?? null,
                        });
                      } catch (err) {
                        setSubmitError(failureText(err, String(err)));
                      } finally {
                        setDraftSaving(false);
                      }
                    }}
                    data-testid="bulk-save-draft"
                  >
                    {labels.bulkSaveDraft ?? '임시저장'}
                  </Button>
                )}
                {/* 확정 대상 = 정상 + 경고. 0건이면 누를 수 없다(§3-A-3). */}
                <Button className="admin-emp-btn is-primary" disabled={applicableRows.length === 0 || !date || submitting || confirmBlocked} onClick={handleConfirm}>
                  {labels.confirmBulkPrefix} ({applicableRows.length}{labels.countUnit})
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════
 * 4. 발령 이력
 * ════════════════════════════════════════════════════════════ */
const CEO_TYPE_KEYS = ['ceo_assign', 'ceo_release'];

/** 이력 상세의 변경 전/후 표 — 빈 값은 «—»(§2 대표 발령 `— → 대표`). */
function HistoryChangesTable({ changes, labels }) {
  if (!changes || changes.length === 0) return null;
  return (
    <RosterTable scroll="none" tableClassName="admin-snap-table">
      <RosterTable.Head>
        <RosterTable.HeadCell>{labels.historyField}</RosterTable.HeadCell>
        <RosterTable.HeadCell>{labels.fieldBefore}</RosterTable.HeadCell>
        <RosterTable.HeadCell>{labels.fieldAfter}</RosterTable.HeadCell>
      </RosterTable.Head>
      <RosterTable.Body>
        {changes.map((ch, i) => (
          <RosterTable.Row key={i}>
            <RosterTable.Cell className="admin-snap-ba-field">{labels.fieldLabels[ch.field] ?? ch.field}</RosterTable.Cell>
            <RosterTable.Cell className="admin-snap-ba-before">{ch.before || labels.valueNone}</RosterTable.Cell>
            <RosterTable.Cell className="admin-snap-ba-after">{ch.after || labels.valueNone}</RosterTable.Cell>
          </RosterTable.Row>
        ))}
      </RosterTable.Body>
    </RosterTable>
  );
}

/** 발령 이력 표 높이(조직 스냅샷 · 구성원 설정) — 넘치면 판 안에서 스크롤하고 머리 줄은 붙어 있다(PW-3134 · 945줄이 페이지를 4만 px 로 늘였다). 시안 `.sn-hscroll` */
const HISTORY_TABLE_MAX_HEIGHT = 620;
/** 앱이 넘기는 승인 딱지 뜻 → 딱지 색 클래스 */
const APPROVAL_BADGE_TONE = { amber: 'amber', red: 'red' };
/** 상세 창 본문 — 창은 body 로 나가 표 틀(`.is-framed`) 밖이라, 그 틀의 글자색 규칙을 여기서 다시 단다 (pivit-work PW-4195) */
function HistoryDetailBody({ framed, children }) {
  return (
    <div className={framed ? 'is-framed' : undefined}>
      <div className="admin-snap-hist-panel-body">{children}</div>
    </div>
  );
}

/** 조직 스냅샷(framed)에서는 거르는 줄 · 표를 흰 판 하나에 담는다 — 아니면 종전처럼 그대로 */
function HistoryMainFrame({ framed, children }) {
  return framed ? <Panel testId="snap-hist-panel">{children}</Panel> : children;
}

function AppointmentHistoryView({
  records, error, labels, onExport, onCancelScheduled,
  /* 이력을 못 받았을 때 [다시 시도] (pivit-work PW-4436) — 넘기면 표 자리에 가운데 안내(조직 현황 실패와 같은 모양)를 그린다. */
  onRetry,
  /* 상세 «승인» 블록의 버튼(다시 알림 · 승인 없이 확정) — `(record, key) => void` (PW-2597). 읽기 전용 서브탭은 넘기지 않는다 */
  onApprovalAction,
  structureRevisions, structureRevisionsError, onLoadStructureRevision,
  /* 구성원 설정 › 발령 이력 탭의 머리 줄 [대량 발령] (PW-2034). 넘기면 제목·버튼 머리 줄이 생긴다.
     조직 스냅샷의 발령 이력은 읽기만 해서 넘기지 않는다 */
  onOpenBulk,
  /** 머리 줄 [발령 공지 만들기] — 넘길 때만 그린다(pivit-work PW-2598). */
  onMakeNotice,
  /* 예약 개편 줄(`rec.reservation`)의 «조직단위 설정에서 취소 →» (PW-2349). 조직단위 설정을 열 수 있는 사람(p011)에게만
     넘긴다 — 안 넘기면 그 줄에는 «상세 ▸» 만 남는다(매니저). 예약 개편 줄에는 «발효 전 취소»를 그리지 않는다 — 개편은 묶음이라
     한 줄만 취소하면 «조직은 옮기는데 사람은 남는» 개편이 된다(편집기 정책 §4-8 R10). 구성원 설정 탭·조직 스냅샷 서브탭 둘 다 같다 */
  onOpenReservation,
  /* «임시저장 {N}» 묶음 (pivit-work PW-2349 · org-snapshot-spec §6-4) — 이력 목록 위. 호출부가 그린다(어드민 · 구성원 설정 탭만).
     비어 있으면(null) 자리도 없다. */
  draftsSlot,
  /* 처음 열 때 상세를 펼칠 발령 id (pivit-work PW-2597) — 승인 결과 알림 링크(`?appointment=`)가 그 발령을 바로 연다.
     묶음 줄이면 그 사람이 든 묶음을 연다. 목록에 없으면 아무것도 펼치지 않는다. 값이 바뀌면 다시 연다 */
  focusRecordId,
  /* 처음 받는 중 (pivit-work PW-2689) — 받기 전의 빈 목록을 «발령 이력이 없습니다»로 그리지 않고 표 자리에 회색 줄 5개를 둔다
     (기획 screen-admin-employees-appointments §4 「이력 로딩」). 머리 줄·검색·칩은 그대로. 다시 받을 때는 넘기지 않는다(목록·상세 유지) */
  loading: firstLoading = false,
  /* 조직 스냅샷 › 발령 이력 모양(pivit-work PW-3134) — 표 흰 판 머리 한 줄 · 판 안 620 스크롤 + 머리 고정 · 결과는 상태 글자 ·
     상세 판 폭 고정. 구성원 설정 › 발령 이력은 넘기지 않아 종전 모양 그대로다(다른 사이드바 페이지) */
  framed = false,
  /* 서버가 이력을 나눠 줄 때 (행 수 줄이기 2026-12-29) — records 는 받은 줄까지만이고, 찾기 · 거르기는 `onQueryChange` 로 서버에 맡긴다.
     `{ loading, total, recordTotal, typeKeys, hasCorrections, approvalPendingCount, extraRecords, hasMore, more: { label, loadingLabel, loading }, onMore, onQueryChange, onNeedRecord }`
     · total 은 지금 거르기에 맞는 전체 줄 수 · extraRecords 는 목록에 없지만 상세로 여는 발령. 안 넘기면 종전대로 records 전체를 여기서 거른다 */
  paging = null,
}) {
  const loading = firstLoading || !!paging?.loading;
  const [searchQuery, setSearchQuery] = useState('');
  /** 발령 유형 필터 — '' 전체 · 유형 키 · `revision` 구조 개정 (§4 · PW-1422) */
  const [typeFilter, setTypeFilter] = useState('');
  const [selected, setSelected] = useState(null);
  // 상세를 닫으면 초점이 열었던 줄로 돌아온다(admin-spec §7.1 «키보드» · PW-3451)
  const rowFocus = useRowFocusReturn();
  const restoreRowFocus = rowFocus.restore;
  // 상세가 닫히면(× · 취소 · 필터) 초점을 열었던 줄로 — 다른 줄로 바뀔 때는 아니다
  const prevSelected = useRef(null);
  useEffect(() => {
    if (prevSelected.current && !selected) restoreRowFocus();
    prevSelected.current = selected;
  }, [selected, restoreRowFocus]);
  const [cancelError, setCancelError] = useState('');
  const [cancelErrorId, setCancelErrorId] = useState(null);
  const cancelErrorInDetail = !!selected && (selected.id === cancelErrorId || (selected.members ?? []).some((m) => m.id === cancelErrorId));
  const [cancellingId, setCancellingId] = useState(null);
  /** 구조 개정 상세 — `{ version, status: 'loading'|'ready'|'error', changes, error }` */
  const [revision, setRevision] = useState(null);

  /** 승인 필터 칩 — 승인 대기 건만 보기(PW-2597) */
  const [approvalOnly, setApprovalOnly] = useState(false);
  /** 기간 — 발령일 시작·끝 (YYYY-MM-DD, 빈 값은 열린 끝) (§4 필터) */
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');

  // 대표 지정·해제는 발령 화면에서 만들 수는 없지만 이력 필터에는 늘 보인다(§2 대표 발령의 특수 규칙).
  const typeKeys = useMemo(
    () => Array.from(new Set([...(paging ? paging.typeKeys : records.map((r) => r.typeKey)).filter(Boolean), ...CEO_TYPE_KEYS])),
    [records, paging],
  );
  const listRows = useMemo(() => groupHistoryRows(records, labels), [records, labels]);
  const extraRecords = paging?.extraRecords;
  // 상세로 여는 줄을 찾을 때만 쓴다 — 목록에는 받은 줄만 그린다
  const rows = useMemo(() => {
    if (!extraRecords?.length) return listRows;
    const listed = new Set(records.map((r) => r.id));
    return [...listRows, ...groupHistoryRows(extraRecords.filter((r) => !listed.has(r.id)), labels)];
  }, [listRows, records, extraRecords, labels]);
  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const hit = (r) => !q
      || (r.name ?? '').toLowerCase().includes(q)
      || (r.employeeCode ?? '').toLowerCase().includes(q);
    return listRows.filter((row) =>
      // «수정» 줄은 발령 유형이 없어(«—») 유형 키 대신 처리 유형으로 거른다 (PW-2349 · §6-3 R6 «유형 필터에 수정»)
      (!typeFilter || (typeFilter === 'correction' ? row.mode === 'correction' : row.typeKey === typeFilter)) &&
      (!periodFrom || (row.date ?? '') >= periodFrom) &&
      (!periodTo || (row.date ?? '') <= periodTo) &&
      // 묶음은 한 사람이라도 맞으면 남기고 «전체 N명»은 그대로 둔다 — 걸러 낸 수로 바꾸면
      // 그 발령이 몇 명짜리였는지가 거짓이 된다.
      (row.members ? row.members.some(hit) : hit(row)) &&
      // 승인 필터 칩 «승인 대기 N»(PW-2597 · 정책 §3) — 승인 대기 · 승인자 없음 건만
      (!approvalOnly || !!row.approvalPending));
  }, [listRows, searchQuery, typeFilter, periodFrom, periodTo, approvalOnly]);
  const onQueryChange = paging?.onQueryChange;
  useEffect(() => {
    if (typeFilter === 'revision') return;
    onQueryChange?.({ q: searchQuery.trim(), type: typeFilter, from: periodFrom, to: periodTo, pending: approvalOnly });
  }, [onQueryChange, searchQuery, typeFilter, periodFrom, periodTo, approvalOnly]);
  const approvalPendingCount = useMemo(
    () => (paging ? paging.approvalPendingCount : listRows.filter((r) => r.approvalPending).length),
    [listRows, paging],
  );
  // 상세 안 링크로 다른 발령을 연다 — 묶음 줄이면 그 사람이 든 묶음(pivit-work PW-3854). 필터에 가려도 전체 목록에서 찾는다
  const [neededId, setNeededId] = useState(null);
  const openRecord = (id) => {
    const row = rows.find((r) => r.id === id || (r.members ?? []).some((m) => m.id === id));
    if (!row) {
      if (paging?.onNeedRecord) {
        setNeededId(id);
        paging.onNeedRecord(id);
      }
      return;
    }
    setCancelError('');
    setSelected(row);
  };
  // 링크로 연 발령 — 목록이 들어온 뒤 한 번 펼친다(렌더 중 상태 맞추기 · 효과 없이)
  const [focusedId, setFocusedId] = useState(null);
  if (neededId) {
    const row = rows.find((r) => r.id === neededId || (r.members ?? []).some((m) => m.id === neededId));
    if (row) {
      setNeededId(null);
      setCancelError('');
      setSelected(row);
    }
  }
  if (focusRecordId && focusedId !== focusRecordId) {
    const row = rows.find((r) => r.id === focusRecordId || (r.members ?? []).some((m) => m.id === focusRecordId));
    if (row) {
      setFocusedId(focusRecordId);
      setSelected(row);
    }
  }

  // 목록을 다시 받으면 열린 상세도 새 줄로 바꾼다 — 처음 연 줄을 붙들면 [다시 알림] 뒤 «마지막 알림»·꺼진 버튼이
  // 새로고침 전까지 안 보인다(pivit-work PW-2597). 목록이 바뀐 때만 맞춘다(렌더 중 상태 맞추기 · 효과 없이).
  const [syncedRows, setSyncedRows] = useState(rows);
  if (syncedRows !== rows) {
    setSyncedRows(rows);
    // 묶음에서 사람이 빠져 줄 번호가 바뀌었으면(1명이 되면 사람 줄) 그 사람들이 든 줄로 이어 연다
    const ids = selected ? new Set([selected.id, ...(selected.members ?? []).map((m) => m.id)]) : null;
    const fresh = selected
      ? rows.find((r) => r.id === selected.id)
        ?? rows.find((r) => ids.has(r.id) || (r.members ?? []).some((m) => ids.has(m.id)))
      : undefined;
    if (fresh && fresh !== selected) setSelected(fresh);
  }

  // 구조 개정 필터를 배선하지 않은 호스트는 종전처럼 발령만 본다.
  const noRecords = paging ? paging.recordTotal === 0 : records.length === 0;
  const revisionsWired = Array.isArray(structureRevisions) || !!structureRevisionsError;
  // 못 불러온 것을 «발령 이력이 없습니다»로 보이면 어드민은 이력이 지워진 줄 안다.
  /* 구성원 설정 › 발령 이력 머리 줄 — 목록을 못 불러와도 남는다([대량 발령]은 목록 없이도 쓸 수 있다). */
  const bulkHeader = onOpenBulk ? (
    <header className="admin-snap-header">
      <div>
        <div className="admin-snap-header-title">{labels.historyTitle}</div>
      </div>
      <div className="admin-snap-header-side">
        <div className="admin-snap-header-actions">
          {onMakeNotice && (
            <Button variant="secondary" size="sm" onClick={() => onMakeNotice()} data-testid="snap-hist-make-notice">
              {labels.makeNotice}
            </Button>
          )}
          <Button variant="primary" size="sm" onClick={() => onOpenBulk()} data-testid="snap-hist-open-bulk">
            {labels.openBulk}
          </Button>
        </div>
      </div>
    </header>
  ) : null;

  const loadErrorNode = onRetry ? (
    <div role="alert">
      <EmptyState
        size={records.length === 0 ? 'lg' : 'md'}
        data-testid="snap-hist-load-error"
        title={error}
        actions={<Button variant="secondary" size="sm" onClick={() => onRetry()}>{labels.asofRetry}</Button>}
      />
    </div>
  ) : (
    <div className={framed ? 'mgr-krm-alert' : 'admin-snap-warnbox'} role="alert" data-testid="snap-hist-load-error">{error}</div>
  );

  // 조직 스냅샷(framed)은 실패 · 빈 목록도 흰 판 안에 그린다 — 아래 본문이 빨간 띠 · 빈 안내를 둔다(PW-3134)
  if (!framed && !loading && error && (paging ? records.length === 0 && !paging.recordTotal : noRecords) && !revisionsWired) {
    return bulkHeader ? (
      <div className="admin-snap-canvas">
        {bulkHeader}
        {loadErrorNode}
      </div>
    ) : loadErrorNode;
  }
  if (!framed && !loading && noRecords && !revisionsWired) {
    return draftsSlot ? (
      <div className="admin-snap-canvas">
        {bulkHeader}
        {draftsSlot}
        <EmptyState size="lg" description={labels.historyEmpty} />
      </div>
    ) : <EmptyState size="lg" description={labels.historyEmpty} />;
  }
  const hasCorrections = paging ? paging.hasCorrections : records.some((r) => r.mode === 'correction');
  /* 처리 유형 글자 — 호출부가 키마다 넘긴 라벨이 먼저(구성원 창 · CSV 업로드 · 대량 · 개편 · 수정 · PW-2349), 없으면 종전 셋 */
  const modeLabel = (mode) => labels.historyModeLabels?.[mode]
    ?? (mode === 'reorg' ? labels.historyModeReorg : mode === 'bulk' ? labels.historyModeBulk : labels.historyModeSingle);
  const showRevisions = typeFilter === 'revision';

  /* 승인 필터 칩(PW-2597 · 정책 §3) — 승인 대기 건이 1건 이상일 때만. 0건이면 줄째 그리지 않는다.
     조직 스냅샷(framed)은 거르는 줄 안에 함께 둔다(PW-3134) */
  const approvalChips = (
            <div className="admin-snap-approval-chips" data-testid="snap-hist-approval-chips">
              <Chip
                selected={!approvalOnly}
                onClick={() => { setApprovalOnly(false); setSelected(null); }}
                data-testid="snap-hist-approval-all"
              >
                {labels.historyApprovalAll ?? '전체'}
              </Chip>
              <Chip
                selected={approvalOnly}
                onClick={() => { setApprovalOnly(true); setSelected(null); }}
                data-testid="snap-hist-approval-only"
              >
                {String(labels.historyApprovalPending ?? '승인 대기 {n}').replace('{n}', String(approvalPendingCount))}
              </Chip>
            </div>
  );

  const cancelScheduled = async (rec) => {
    setCancelError('');
    setCancellingId(rec.id);
    try {
      await onCancelScheduled?.(rec);
      setSelected((now) => (now?.id === rec.id ? null : now));
    } catch (err) {
      // 실패하면 배지가 그대로 남고, 왜 안 됐는지를 이 화면 안에 띄운다.
      setCancelErrorId(rec.id);
      setCancelError(failureText(err, String(err)));
    } finally {
      setCancellingId(null);
    }
  };

  const openRevision = async (rev, row) => {
    if (row) rowFocus.remember(row);
    setSelected(null);
    setRevision({ version: rev.version, savedAt: rev.savedAt, status: 'loading' });
    try {
      const detail = await onLoadStructureRevision?.(rev.version);
      setRevision((cur) => (cur?.version === rev.version
        ? { ...cur, status: 'ready', changes: detail?.changes ?? [], note: detail?.note ?? '' }
        : cur));
    } catch (err) {
      setRevision((cur) => (cur?.version === rev.version
        ? { ...cur, status: 'error', error: err?.message || String(err) }
        : cur));
    }
  };

  return (
    <div className="admin-snap-canvas">
      {bulkHeader}
      {draftsSlot}
      <div className={`admin-snap-hist-layout${framed ? ' is-framed' : ''}`}>
        <div className="admin-snap-hist-main">
          <HistoryMainFrame framed={framed}>
          <div className="admin-snap-hist-toolbar" data-testid="snap-hist-toolbar">
            {!showRevisions && (
              <input
                className="admin-snap-search admin-snap-hist-search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder={labels.searchEmployee}
              />
            )}
            {!showRevisions && (
              <>
                <span className="admin-snap-hist-period-group">
                <DateInput
                  className="admin-snap-input admin-snap-hist-period"
                  value={periodFrom}
                  max={periodTo || undefined}
                  onChange={setPeriodFrom}
                  aria-label={labels.historyPeriodFrom}
                  data-testid="snap-hist-period-from"
                />
                <span className="admin-snap-hist-period-sep" aria-hidden="true">{rangeMark()}</span>
                <DateInput
                  className="admin-snap-input admin-snap-hist-period"
                  value={periodTo}
                  min={periodFrom || undefined}
                  onChange={setPeriodTo}
                  aria-label={labels.historyPeriodTo}
                  data-testid="snap-hist-period-to"
                />
                </span>
              </>
            )}
            {(
              <Select
                className="admin-snap-select admin-snap-hist-typefilter"
                aria-label={labels.historyType}
                value={typeFilter}
                onChange={(e) => { setTypeFilter(e.target.value); setSelected(null); setRevision(null); }}
                data-testid="snap-hist-type-filter"
              >
                <option value="">{labels.historyTypeAll}</option>
                {typeKeys.map((k) => <option key={k} value={k}>{labels.typeLabels[k] ?? k}</option>)}
                {hasCorrections && <option value="correction">{labels.historyTypeCorrection ?? '수정'}</option>}
                {revisionsWired && <option value="revision">{labels.historyTypeRevision}</option>}
              </Select>
            )}
            {framed && approvalPendingCount > 0 && !showRevisions && approvalChips}
            {framed ? (
              <span className="admin-snap-hist-tail">
                {!showRevisions && !loading && !(error && records.length === 0) && (
                  <span className="admin-snap-coverage-caption" data-testid="snap-hist-count">{paging ? paging.total : filtered.length}{labels.historyCountSuffix ?? '건'}</span>
                )}
                {!showRevisions && (
                  <Button variant="secondary" size="sm" onClick={() => onExport?.()} data-testid="snap-hist-export">
                    <DownloadGlyph size={16} />
                    {labels.export}
                  </Button>
                )}
              </span>
            ) : !showRevisions && (
              <button type="button" className="admin-snap-export-btn" onClick={() => onExport?.()}>↓ {labels.export}</button>
            )}
          </div>
          {/* 승인 필터 칩(PW-2597 · 정책 §3) — 승인 대기 건이 1건 이상일 때만. 0건이면 줄째 그리지 않는다 */}
          {!framed && approvalPendingCount > 0 && !showRevisions && approvalChips}
          {cancelError && !cancelErrorInDetail && (
            <div className="admin-snap-warnbox" role="alert">{cancelError}</div>
          )}
          {!loading && error && !showRevisions && loadErrorNode}
          {showRevisions ? (
            <StructureRevisionTable
              revisions={structureRevisions}
              error={structureRevisionsError}
              selectedVersion={revision?.version}
              labels={labels}
              onOpen={openRevision}
            />
          ) : loading ? (
            <SkeletonList count={5} height={28} gap={6} data-testid="snap-hist-skeleton" />
          ) : filtered.length === 0 ? (
            error ? null : searchQuery.trim() || typeFilter || periodFrom || periodTo || approvalOnly ? (
              <FilteredEmpty
                size="lg"
                text={labels.historyEmptyFiltered}
                clearLabel={labels.clearFilters}
                onClear={() => {
                  setSearchQuery('');
                  setTypeFilter('');
                  setPeriodFrom('');
                  setPeriodTo('');
                  setApprovalOnly(false);
                }}
                testId="snap-hist-no-match"
              />
            ) : <EmptyState size="lg" description={labels.historyEmpty} />
          ) : (
          <div className={framed ? 'admin-snap-hist-tablebox' : 'admin-snap-hist-tablewrap'}>
            <RosterTable tableClassName="admin-snap-table" scroll="both" maxHeight={HISTORY_TABLE_MAX_HEIGHT}>
              <RosterTable.Head>
                  <RosterTable.HeadCell>{labels.historyDate}</RosterTable.HeadCell>
                  <RosterTable.HeadCell>{labels.historyTarget}</RosterTable.HeadCell>
                  <RosterTable.HeadCell>{labels.historyType}</RosterTable.HeadCell>
                  <RosterTable.HeadCell>{labels.historyMode}</RosterTable.HeadCell>
                  <RosterTable.HeadCell>{labels.historyHandler}</RosterTable.HeadCell>
                  <RosterTable.HeadCell aria-hidden="true" />
                </RosterTable.Head>
              <RosterTable.Body>
                {filtered.map((rec) => (
                  <RosterTable.Row
                    key={rec.id}
                    className="admin-snap-hist-row"
                    tone={selected?.id === rec.id ? 'selected' : undefined}
                    // 줄 전체가 상세 창을 연다 — 줄 안 버튼은 그것만, Enter 로 열고 닫으면 초점이 줄로(§7.1-A 분류 나 · PW-3451)
                    {...rowOpenProps({
                      onOpen: (row) => { rowFocus.remember(row); setCancelError(''); setRevision(null); setSelected(rec); },
                      selected: selected?.id === rec.id,
                      rowKey: `appt-${rec.id}`,
                      testId: `snap-hist-row-${rec.id}`,
                    })}
                  >
                    <RosterTable.Cell className="admin-snap-hist-date">
                      {/* 날짜 글은 «-» 뒤에서 꺾지 않는다 — 딱지만 자리가 모자라면 아래로(pivit-work PW-3002) */}
                      <span className="admin-snap-hist-datetext">{rec.date ?? ''}</span>
                      {/* 배지는 합쳐 둘까지 + «외 {N}» — «승인자 없음»(어드민이 할 일) 먼저 (§7.1-A · PW-3451) */}
                      <BadgeCap
                        moreLabel={(n) => String(labels.historyMore ?? '외 {n}').replace('{n}', String(n))}
                        testId={`snap-hist-badges-${rec.id}`}
                        items={[
                          rec.scheduled && {
                            key: 'scheduled',
                            text: labels.historyScheduled,
                            node: <StatusBadge className="admin-snap-type-badge is-gray admin-snap-sched-badge">{labels.historyScheduled}</StatusBadge>,
                          },
                          // 조직 변경 승인(PW-2597 · 정책 §3) — «승인 대기» · «승인자 없음»(앰버). 앱이 글과 톤을 넘긴다.
                          rec.approvalBadge && {
                            key: 'approval',
                            text: rec.approvalBadge.text,
                            urgent: rec.approvalBadge.tone === 'red',
                            node: (
                              <StatusBadge
                                // «승인자 없음»은 막힌 상태라 빨강(위험), «승인 대기»는 주황(주의) — status-badge.css 뜻 표(pivit-work PW-3134)
                                className={`admin-snap-type-badge is-${APPROVAL_BADGE_TONE[rec.approvalBadge.tone] ?? 'gray'} admin-snap-sched-badge`}
                                data-testid={`snap-hist-approval-${rec.id}`}
                              >
                                {rec.approvalBadge.text}
                              </StatusBadge>
                            ),
                          },
                          rec.correctionCancelled && {
                            key: 'correction-cancelled',
                            text: labels.historyCorrectionCancelled ?? '수정으로 취소',
                            node: (
                              <StatusBadge
                                className="admin-snap-type-badge is-gray admin-snap-sched-badge"
                                data-testid={`snap-hist-correction-cancelled-${rec.id}`}
                              >
                                {labels.historyCorrectionCancelled ?? '수정으로 취소'}
                              </StatusBadge>
                            ),
                          },
                        ].filter(Boolean)}
                      />
                    </RosterTable.Cell>
                    <RosterTable.Cell className="admin-snap-hist-name" title={rec.name ?? undefined}>{rec.name ?? ''}</RosterTable.Cell>
                    <RosterTable.Cell>
                      {/* «수정» 줄(유형 없음)은 발령 유형 자리가 배지 없는 «—» 하나다 (org-snapshot-spec §6-3 R6 · 시안 admin-app.jsx «r.kind === "correction"») */}
                      {rec.typeKey ? (
                        <StatusBadge look="text" className={`admin-snap-type-badge is-${TYPE_TONE[rec.typeKey] ?? 'gray'}`}>
                          {labels.typeLabels[rec.typeKey] ?? rec.typeKey}
                        </StatusBadge>
                      ) : (
                        <span className="admin-snap-hist-type-empty" data-testid={`snap-hist-type-empty-${rec.id}`} />
                      )}
                      {/* 승인이 끝난 상태 — «거절» · «승인 없이 확정» · «취소»(회색 · 정책 §3) */}
                      {rec.approvalOutcome && framed && (
                        // 결과는 딱지 없이 상태 글자 — 유형 딱지 옆 같은 회색 딱지면 «소속이동취소» 한 유형처럼 읽혔다(PW-3134)
                        <span
                          className={`mgr-kr-status ${rec.approvalOutcomeTone === 'error' ? 'is-error' : 'is-muted'} admin-snap-hist-outcome`}
                          data-testid={`snap-hist-approval-outcome-${rec.id}`}
                        >
                          {rec.approvalOutcome}
                        </span>
                      )}
                      {rec.approvalOutcome && !framed && (
                        <StatusBadge
                          className="admin-snap-type-badge is-gray admin-snap-sched-badge"
                          data-testid={`snap-hist-approval-outcome-${rec.id}`}
                        >
                          {rec.approvalOutcome}
                        </StatusBadge>
                      )}
                    </RosterTable.Cell>
                    <RosterTable.Cell className={`admin-snap-hist-mode${rec.mode === 'bulk' ? ' is-bulk' : ''}`}>
                      {/* 처리 유형 — `processMode` 가 있으면 그 경로(«수정» 줄을 남긴 «소속 일괄 이동»은 «일괄 처리» · pivit-work PW-2814) */}
                      {/* 상세 창이 열려 표가 좁아져도 한 줄 — 넘치면 «…», 마우스를 올리면 전체(pivit-work PW-3002) */}
                      <span className="admin-snap-hist-clip" title={modeLabel(rec.processMode ?? rec.mode)}>
                        {modeLabel(rec.processMode ?? rec.mode)}
                      </span>
                    </RosterTable.Cell>
                    <RosterTable.Cell className="admin-snap-hist-mode">
                      <span className="admin-snap-hist-clip is-by" title={rec.by ?? undefined}>{rec.by ?? ''}</span>
                    </RosterTable.Cell>
                    {/* 행 끝 «발효 전 취소 · 상세 ▸» — 상세 창이 열려 표가 좁아져도 꺾지 않는다(pivit-work PW-2597 11-19 dev) */}
                    <RosterTable.Cell className="admin-snap-hist-actions">
                      {rec.scheduled && rec.reservation && onOpenReservation && (
                        <>
                          <Button
                            className="admin-snap-hist-detaillink admin-snap-hist-cancel is-reservation"
                            onClick={(e) => { e.stopPropagation(); onOpenReservation(rec); }}
                            data-testid={`snap-hist-reservation-${rec.id}`}
                          >
                            {labels.historyReservationCancel}
                          </Button>
                          <span className="admin-snap-hist-detaillink">{'\u00a0·\u00a0'}</span>
                        </>
                      )}
                      {(rec.scheduled || rec.approvalPending) && !rec.reservation && !rec.members && !rec.boundToLeader && onCancelScheduled && (
                        <>
                          <button
                            type="button"
                            className="admin-snap-hist-detaillink admin-snap-hist-cancel"
                            disabled={cancellingId === rec.id}
                            onClick={(e) => { e.stopPropagation(); cancelScheduled(rec); }}
                            data-testid={`snap-hist-cancel-${rec.id}`}
                          >
                            {labels.historyCancelScheduled}
                          </button>
                          <span className="admin-snap-hist-detaillink">{'\u00a0·\u00a0'}</span>
                        </>
                      )}
                      <span className="admin-snap-hist-detaillink">{labels.historyDetail} ▸</span>
                    </RosterTable.Cell>
                  </RosterTable.Row>
                ))}
              </RosterTable.Body>
            </RosterTable>
            {paging?.hasMore && (
              <LoadMoreButton
                label={paging.more?.label ?? '더 보기'}
                loadingLabel={paging.more?.loadingLabel}
                loading={!!paging.more?.loading}
                onClick={paging.onMore}
                testId="snap-hist-more"
              />
            )}
          </div>
          )}
          </HistoryMainFrame>
        </div>

        {/* 줄 상세는 화면 가운데 창 (admin-spec §7.1-A 분류 나 · pivit-work PW-4195) */}
        {selected && !showRevisions && (
          <RowDrawer
            key={selected.id}
            title={selected.name}
            sub={(
              <>
                {selected.date}
                {selected.scheduled && <> {labels.historyScheduled}</>}
                {selected.typeKey && <>{' · '}{labels.typeLabels[selected.typeKey] ?? selected.typeKey}</>}
              </>
            )}
            ariaLabel={selected.name || labels.historyDetail}
            onClose={() => setSelected(null)}
            labels={{ close: labels.historyDetailClose }}
            testId="snap-hist-detail"
          >
            <HistoryDetailBody framed={framed}>
              {cancelError && cancelErrorInDetail && <div className="admin-snap-warnbox" role="alert" ref={showInView}>{cancelError}</div>}
              {selected.members ? (
                /* 대량 발령 묶음 — 사람마다 이름 + 변경 전/후 (§4 «전체 N명») */
                selected.members.map((m) => (
                  <div key={m.id} className="admin-snap-hist-member" data-testid="snap-hist-group-member">
                    <div className="admin-snap-hist-member-name">
                      {m.name || ''}
                      {m.scheduled && <> · {labels.historyScheduled}</>}
                      {/* 승인 대기 사람도 발효 전 취소할 수 있다 — 사람 줄(scheduled || approvalPending)과 같게(pivit-work PW-2597) */}
                      {/* 조직장 줄에 묶인 사람은 혼자 취소하지 않는다 — 조직장 줄을 취소하면 함께 취소된다(pivit-work PW-3854 · E59) */}
                      {(m.scheduled || m.approvalPending) && !m.boundToLeader && onCancelScheduled && (
                        <button
                          type="button"
                          className="admin-snap-hist-detaillink admin-snap-hist-cancel"
                          disabled={cancellingId === m.id}
                          onClick={() => cancelScheduled(m)}
                          data-testid={`snap-hist-cancel-${m.id}`}
                        >
                          {' · '}{labels.historyCancelScheduled}
                        </button>
                      )}
                    </div>
                    <HistoryChangesTable changes={m.changes} labels={labels} />
                    {m.applyFailure && <div className="admin-snap-warnbox" data-testid="snap-hist-apply-failure" style={{ marginTop: 'var(--spacing-lg)' }}>{m.applyFailure}</div>}
                    <HistoryApprovalBlock rec={m} onApprovalAction={onApprovalAction} onOpenRecord={openRecord} />
                  </div>
                ))
              ) : (
                <HistoryChangesTable changes={selected.changes} labels={labels} />
              )}
              {/* «수정» 상세 — 칸마다 고친 시작 기록(그 값을 들인 발령, 없으면 처음 들어온 값부터) (PW-2349 · §6-3 R6) */}
              {selected.mode === 'correction' && Array.isArray(selected.correctionStarts) && selected.correctionStarts.length > 0 && (
                <div data-testid="snap-hist-correction-from">
                  <div className="admin-snap-hist-reason-label">{labels.historyCorrectionFromTitle ?? '고친 시작 기록'}</div>
                  {selected.correctionStarts.map((c) => (
                    <div key={c.field} className="admin-snap-hist-reason">{labels.historyCorrectionFrom?.(c) ?? c.field}</div>
                  ))}
                </div>
              )}
              {selected.reason && (
                <>
                  <div className="admin-snap-hist-reason-label">{labels.historyReason}</div>
                  <div className="admin-snap-hist-reason">{selected.reason}</div>
                </>
              )}
              {/* 적용일에 반영하지 못한 예정 발령 — 알림 본문과 같은 문장(pivit-work PW-4188 · 발령 정책 v1.29) */}
              {selected.applyFailure && <div className="admin-snap-warnbox" data-testid="snap-hist-apply-failure" style={{ marginTop: 'var(--spacing-lg)' }}>{selected.applyFailure}</div>}
              <HistoryApprovalBlock rec={selected} onApprovalAction={onApprovalAction} onOpenRecord={openRecord} />
              {/* «퇴직» 상세: 퇴사 유형 한 줄 + 세부 사유는 구성원 상세에서 — 앱이 `offboardTypeLabel` 을 실어 줄 때만
                  (p003 어드민). 위 «사유»에는 퇴사 사유를 싣지 않는다 (pivit-work PW-1693 · org-snapshot-spec §4) */}
              {selected.typeKey === 'retire' && selected.offboardTypeLabel && (
                <div data-testid="snap-hist-offboard-type">
                  <div className="admin-snap-hist-reason-label">{labels.historyOffboardType}</div>
                  <div className="admin-snap-hist-reason">{selected.offboardTypeLabel}</div>
                  <div className="admin-snap-hist-processed">{labels.historyOffboardNoteWhere}</div>
                </div>
              )}
              <div className="admin-snap-hist-processed" data-testid="snap-hist-processed">
                {/* 처리자를 못 찾으면(다른 조직 운영자·지운 사람) «처리자: 없음»이라 하지 않고 시각만 — 이력 표·CSV 의 빈칸과 같다(PW-3477) */}
                {String((selected.by ? labels.historyProcessed : '{at}') ?? '')
                  .replace('{by}', selected.by)
                  .replace('{at}', selected.processedAt || '')
                  .replace(/\s*·\s*$/, '')}
              </div>
            </HistoryDetailBody>
          </RowDrawer>
        )}

        {revision && showRevisions && (
          <RowDrawer
            title={`${labels.historyTypeRevision} #${revision.version}`}
            sub={revision.savedAt}
            ariaLabel={`${labels.historyTypeRevision} #${revision.version}`}
            state={revision.status === 'loading' ? 'loading' : revision.status === 'error' ? 'failed' : 'ready'}
            onRetry={() => openRevision(revision)}
            onClose={() => { setRevision(null); restoreRowFocus(); }}
            labels={labels.revisionDrawer}
            testId="snap-revision-panel"
          >
            <HistoryDetailBody framed={framed}>
              {revision.status === 'ready' && revision.note && (
                <div className="admin-snap-sched-hint" data-testid="snap-revision-note">{revision.note}</div>
              )}
              {revision.status === 'ready' && (revision.changes.length === 0 ? (
                <EmptyState description={labels.revisionNoChanges} />
              ) : (
                <RosterTable scroll="none" tableClassName="admin-snap-table">
                  <RosterTable.Head>
                    <RosterTable.HeadCell>{labels.revisionUnit}</RosterTable.HeadCell>
                    <RosterTable.HeadCell>{labels.revisionBefore}</RosterTable.HeadCell>
                    <RosterTable.HeadCell>{labels.revisionAfter}</RosterTable.HeadCell>
                  </RosterTable.Head>
                  <RosterTable.Body>
                    {revision.changes.map((ch, i) => (
                      <RosterTable.Row key={i}>
                        <RosterTable.Cell className="admin-snap-ba-field">{ch.unit}</RosterTable.Cell>
                        <RosterTable.Cell className="admin-snap-ba-before">{ch.before || labels.valueNone}</RosterTable.Cell>
                        <RosterTable.Cell className="admin-snap-ba-after">{ch.after || labels.valueNone}</RosterTable.Cell>
                      </RosterTable.Row>
                    ))}
                  </RosterTable.Body>
                </RosterTable>
              ))}
            </HistoryDetailBody>
          </RowDrawer>
        )}
      </div>
    </div>
  );
}

const showInView = (el) => el?.scrollIntoView?.({ block: 'nearest' });

/**
 * 구조 개정 목록 (§4 「구조 개정」 필터 · PW-1422) — 행 = 개정 번호 · 저장 시각 · 저장한 사람 ·
 * 바뀐 단위 수. 불러오기 실패는 「없습니다」가 아니라 사유로 보인다.
 */
function StructureRevisionTable({ revisions, error, selectedVersion, labels, onOpen }) {
  if (error) return <div className="admin-snap-warnbox" role="alert">{error}</div>;
  if (!revisions) return <LoadingState>{labels.revisionLoading}</LoadingState>;
  if (revisions.length === 0) return <EmptyState size="lg" description={labels.revisionEmpty} />;
  return (
    <div className="admin-snap-hist-tablewrap">
      <RosterTable tableClassName="admin-snap-table">
        <RosterTable.Head>
          <RosterTable.HeadCell>{labels.revisionNo}</RosterTable.HeadCell>
          <RosterTable.HeadCell>{labels.revisionSavedAt}</RosterTable.HeadCell>
          <RosterTable.HeadCell>{labels.revisionSavedBy}</RosterTable.HeadCell>
          <RosterTable.HeadCell>{labels.revisionChangedUnits}</RosterTable.HeadCell>
          <RosterTable.HeadCell aria-hidden="true" />
        </RosterTable.Head>
        <RosterTable.Body>
          {revisions.map((rev) => (
            <RosterTable.Row
              key={rev.version}
              className="admin-snap-hist-row"
              tone={selectedVersion === rev.version ? 'selected' : undefined}
              {...rowOpenProps({
                onOpen: (row) => onOpen(rev, row),
                selected: selectedVersion === rev.version,
                rowKey: `revision-${rev.version}`,
                testId: `snap-revision-row-${rev.version}`,
              })}
            >
              <RosterTable.Cell className="admin-snap-hist-name">#{rev.version}</RosterTable.Cell>
              {/* 발령 이력 표와 같은 줄 규칙 — 저장 시각·«상세 ▸»는 한 줄, 저장한 사람은 «처리자»처럼 «…» + 전체 title(pivit-work PW-3002) */}
              <RosterTable.Cell className="admin-snap-hist-date"><span className="admin-snap-hist-datetext">{rev.savedAt ?? ''}</span></RosterTable.Cell>
              <RosterTable.Cell className="admin-snap-hist-mode">
                <span className="admin-snap-hist-clip is-by" title={rev.savedBy ?? undefined}>{rev.savedBy ?? ''}</span>
              </RosterTable.Cell>
              <RosterTable.Cell className="admin-snap-hist-mode">{rev.changedUnits}</RosterTable.Cell>
              <RosterTable.Cell className="admin-snap-hist-actions"><span className="admin-snap-hist-detaillink">{labels.historyDetail} ▸</span></RosterTable.Cell>
            </RosterTable.Row>
          ))}
        </RosterTable.Body>
      </RosterTable>
    </div>
  );
}

/* ════════════════════════════════════════════════════════════
 * 5. As Of — 시점별 조직 스냅샷 (타임머신)
 * ════════════════════════════════════════════════════════════ */
/**
 * As Of 시점 드롭다운 — «기준 시점» 날짜 칸 바로 왼쪽 (pivit-work PW-1546 · org-snapshot-spec §5 «시점 선택 컨트롤» PW-1546 블록).
 *
 * 종전 칩 두 줄(PW-1438)은 날짜 칸과 함께 시점 고르는 자리가 두 군데로 보였다. 고를 수 있는 항목은 그대로다.
 * - 펼친 모양: 묶음 `현재` · `발령 기록` · `분기말` 차례. 항목이 없는 묶음은 제목도 그리지 않는다.
 *   발령 기록은 최신순 «전부»(목록 안 스크롤 · «최대 3개»는 칩 줄 자리를 아끼려던 값) — 날짜 아래에 설명을 작은 회색 글씨로.
 * - 닫힌 모양: 드롭다운에서 고른 항목 이름(`현재` · `{날짜} · {설명}` · `{YYYY} Q{n} 분기말`). 날짜 칸에 직접 넣은 날이면 `직접 입력`.
 *   닫힌 칸 글은 말줄임으로 자르지 않는다 — 설명에 «전 → 후» 값이 든다. 길면 칸 안에서 줄을 바꾼다(frontend-traps «말줄임» 절).
 * - 고르면 그 날짜로 바로 바꾼다(호출부가 즉시 다시 조회한다).
 * 커버리지 밖 항목은 호출부가 이미 걸렀다 — 비활성 항목을 남기면 «누르면 되는데 왜 안 되지»가 된다(§5).
 * `kind` 가 없는 프리셋은 발령 기록으로 친다(옛 호출부). `description` 이 없으면 짧은 문구(`label`)로 닫힌 모양을 만든다.
 */
const ASOF_NOW_VALUE = 'asof-now';

function AsOfPresetSelect({ presets, labels, asOfDate, isPast, today, pickedKey, onPick }) {
  const records = presets.filter((p) => p.kind !== 'quarter');
  const quarters = presets.filter((p) => p.kind === 'quarter');
  const recordName = (p) => (p.description ? `${p.date} · ${p.description}` : p.label);
  const group = (key, label) => ({ value: `group:${key}`, label, group: true });
  const options = [
    group('now', labels.asofToday),
    { value: ASOF_NOW_VALUE, label: labels.asofToday },
    ...(records.length > 0 ? [group('records', labels.asofPresetGroupRecords)] : []),
    ...records.map((p) => ({
      value: p.key,
      label: p.description ? p.date : p.label,
      description: p.description || undefined,
      title: labels.asofPresetRecordHint ? String(labels.asofPresetRecordHint).replace('{date}', dayInText(p.date)) : undefined,
    })),
    ...(quarters.length > 0 ? [group('quarters', labels.asofPresetGroupQuarters)] : []),
    ...quarters.map((p) => ({ value: p.key, label: p.label })),
  ];
  // 닫힌 모양은 드롭다운에서 고른 항목만 그 이름이다. 날짜 칸에 직접 넣은 날은 목록 날짜와 같아도 «직접 입력»(§5 «닫힌 모양»).
  // 날짜만으로 찾지 않는 것은 같은 날 항목이 여럿(같은 날 발령 · 그날과 겹치는 분기말)일 수 있어서다.
  // 오늘 날짜 기록을 골라도 «현재»가 아니라 그 기록 이름이다 — 고른 것이 없을 때만 오늘을 «현재»로 읽는다.
  const picked = presets.find((p) => p.key === pickedKey && p.date === asOfDate) ?? null;
  const value = picked?.key ?? (isPast ? '' : ASOF_NOW_VALUE);
  const unpicked = isPast ? labels.asofPresetCustom : labels.asofToday;
  const pickedName = picked && (picked.kind === 'quarter' ? picked.label : recordName(picked));
  const closed = pickedName ?? unpicked;

  return (
    <SearchSelect
      className="tl-emp-input admin-snap-querybar-preset"
      valueClassName="admin-snap-querybar-preset-value"
      searchable={false}
      value={value}
      valueText={closed}
      title={closed}
      options={options}
      aria-label={labels.asofPresetPick}
      data-testid="asof-preset-select"
      onChange={(v) => {
        if (v === ASOF_NOW_VALUE) {
          onPick?.(null, today);
          return;
        }
        const p = presets.find((x) => x.key === v);
        if (p) onPick?.(p.key, p.date);
      }}
    />
  );
}

/**
 * As Of(시점별 조직 스냅샷) — org-snapshot-spec §5 · screen-admin-snapshot-asof.policy.md
 *
 * 🔴 빈 상태는 **두 가지뿐이고 문구가 서로 달라야 한다**(§5-A · PW-139):
 *   C1 기록 시작 전(`out_of_range`) — 기록의 부재. 요약 카드 전부 `—`, CSV 비활성,
 *      톤은 중립 회색(사용자가 잘못한 게 아니다. 앰버는 타임머신 배너 전용).
 *   C2 그 시점 재직 0명(`full` 인데 명단 0) — 사실의 확인. 카드는 `0` 을 쓴다.
 *
 * 이 둘을 한 화면으로 보여 준 것이 PW-139 다. 분기는 **서버가 준 `meta.state`** 로
 * 하고 `totalMembers === 0` 으로 추측하지 않는다 — 추측하면 둘이 다시 합쳐진다.
 */
function AsOfSnapshotView({
  data, labels, asOfDate, today, coverageFrom, onAsOfDateChange, showComp, onShowCompChange,
  // 시점 드롭다운에서 고른 항목의 열쇠(PW-1546) — 캔버스가 들고 있어 다른 탭에 다녀와도 남는다
  pickedPresetKey = null, onPickedPresetKeyChange,
  onExport, onRosterMemberClick, rosterExtraColumns, rosterColumns, onRetry,
  // [명단 · 조직도] 보기 전환(org-snapshot-spec §5-B · pivit-work PW-1998). 같은 기준 시점·같은 응답 —
  // 보기를 바꿔도 다시 조회하지 않는다. `chart` 를 안 주면 전환도 없다(종전 화면).
  asOfView = 'roster', onAsOfViewChange, chart,
}) {
  const {
    presets = [], meta = null, delta = null, roster = [], totalMembers = 0, pending = false,
    error = null,
  } = data;
  // error — 명단 조회가 실패했다(`'failed'` · 시간 초과면 `'timeout'`). 정책 §3: 표 자리에
  // «불러오지 못했어요» + [다시 시도], 요약 카드는 직전 값을 남기지 않고 `—`. 실패를 빈 명단·
  // 0명으로 그리면 «그날 아무도 없었다»는 없는 사실이 된다.
  const failed = !!error && !pending;
  // 아직 한 번도 응답이 없다(첫 로딩) — 표 자리에 8줄 뼈대. 날짜를 바꾼 재조회는 직전 명단을
  // 흐리게 남긴다(아래 is-pending). 시점 드롭다운·날짜 칸은 어느 쪽이든 바로 누를 수 있다.
  const firstLoad = pending && !meta && roster.length === 0;
  // pending — 고른 날짜의 응답이 아직 안 왔다. 화면에 남은 숫자는 **이전 날짜의 것**이라
  // 그대로 보이면 새 날짜의 값으로 읽힌다(PW-1248). 카드 값은 자리 표시로 바꾸고 명단은
  // 흐리게 남긴다(정책 §3 「날짜 변경 재조회」 — 표를 비우지 않는다). 날짜 칸·시점 드롭다운은 그대로 둔다.
  const isPast = !!asOfDate && asOfDate !== today;
  // 드롭다운이 아닌 길(날짜 칸 직접 입력 · [현재로 복귀] · 기록 시작으로 이동)로 날짜가 바뀌면 고른 항목 기억을 지운다 —
  // 날짜 칸에 넣은 날은 목록 날짜와 같아도 «직접 입력»이다(org-snapshot-spec §5 PW-1546 블록 «닫힌 모양»).
  const changeDate = (v) => {
    onPickedPresetKeyChange?.(null);
    onAsOfDateChange?.(v);
  };
  // 커버리지 하한은 prop 우선, 없으면 응답 메타. 옛 백엔드와 섞여도 화면이 죽지 않는다.
  const minDate = coverageFrom || meta?.coverageFrom || undefined;
  const isOut = !failed && meta?.state === 'out_of_range';
  // C2 는 "재구성은 **됐는데** 그날 아무도 없었다" 이다 — 사실 주장이므로 재구성이
  // 실제로 성공했을 때만 쓴다. 응답이 없거나 실패해서 명단이 빈 것을 C2 로 그리면
  // "그날 아무도 없었다" 고 없는 사실을 만들어 낸다(이 티켓이 고치는 것과 같은 오류).
  const reconstructed = meta?.state === 'full' || meta?.state === 'partial';
  const isEmptyFact = !failed && !isOut && reconstructed && roster.length === 0;
  // 재구성 여부를 모른 채 명단만 빈 경우 — 중립 문구로 남긴다.
  const isEmptyUnknown = !failed && !isOut && !reconstructed && roster.length === 0 && isPast;
  // 그 날짜의 증빙 고정본에서 온 값인가(S2). 배지는 AI 출처 표기가 아니라 시점 출처다.
  const fromFixedCopy = meta?.reconstructedFrom === 'snapshot' && !!meta?.snapshotDate;

  // ⚠️ 0 금지 규칙 — 재구성 불가일 때 숫자 0 을 쓰지 않는다. "0명" 은 "그날 아무도
  // 없었다" 는 사실 주장이고, 실제로는 "그날은 기록이 없다" 이다.
  const dash = '';
  const noValue = isOut || failed;
  const showChart = !!chart && asOfView === 'chart';
  // 머리의 «전체 펼치기»·«↓ 조직도 이미지» — 그릴 조직도가 없으면(C1·C2) 비활성, 툴팁은 그 빈 상태 문구(정책 §2 · TC-ADM-385 ⑥).
  const chartBlockedHint = isOut ? labels.asofOutOfRangeTitle : isEmptyFact ? (labels.asofEmptyFact || labels.asofEmpty) : undefined;
  // 날짜를 바꿔 다시 불러오는 중(pending)에도 막는다 — 화면에 남은 직전 날짜 그림이 새 날짜 이름·머리로 나간다(PW-1998 리뷰).
  const chartDisabled = isOut || isEmptyFact || isEmptyUnknown || failed || firstLoad || pending || !chart?.orgData;
  const cards = [
    { key: 'total', value: noValue ? dash : totalMembers },
    { key: 'joined', value: noValue || !delta ? dash : `+${delta.joinedCount}` },
    { key: 'left', value: noValue || !delta ? dash : `-${delta.leftCount}` },
    {
      key: 'moved',
      value: noValue || !delta ? dash : delta.movedCount + (delta.statusChangedCount ?? 0),
    },
  ];

  return (
    <div className="admin-snap-stack">
      {/* 조회 줄 — 한 줄(PW-3134): 제목 + 설명 · 보기 전환 · 보상 표시 · 기준 시점 · 버튼.
          제목 묶음과 조작 묶음 둘로 나눈다(PW-1546) — 시점 드롭다운이 더해져 자리가 모자라면 조작 묶음이 «통째로»
          오른쪽 정렬된 채 다음 줄로 내려간다. 낱개로 꺾이면 CSV 버튼 하나만 아래 줄 왼쪽에 떨어졌다. */}
      <div className={`admin-snap-querybar${labels.asofCoverageCaption ? ' has-date-caption' : ''}`} data-testid="asof-querybar">
        <div className="admin-snap-asof-head">
          <span className="admin-snap-querybar-title">{labels.asofTitle}</span>
          <span className="admin-snap-querybar-sub" title={labels.asofSubtitle}>{labels.asofSubtitle}</span>
        </div>
        <div className="admin-snap-asof-tools" data-testid="asof-querybar-tools">
          {/* 시점 고르기 묶음 | 버튼 묶음 — 줄이 모자라면 이 둘 사이에서만 꺾여 CSV 가 옆 버튼과 함께 내려간다(PW-1546) */}
          <div className="admin-snap-asof-pick">
            {/* 보기 전환 — 조직 현황 탭의 세그먼트와 같은 부품(§9-F). 기준 시점 왼쪽 */}
            {chart && (
              <SegmentedControl
                items={[
                  { value: 'roster', label: labels.asofViewRoster, testId: 'asof-view-roster' },
                  { value: 'chart', label: labels.asofViewChart, testId: 'asof-view-chart' },
                ]}
                value={asOfView}
                onChange={(v) => onAsOfViewChange?.(v)}
                ariaLabel={labels.asofViewLabel}
              />
            )}
            {/* 보상을 못 보는 계정이면 앱이 콜백을 안 준다 — 토글 자체를 그리지 않는다(정책 §2 · PW-4068) */}
            {onShowCompChange && (
              <Checkbox
                className="admin-snap-comp-toggle"
                inputClassName="dp-check-input"
                checked={!!showComp}
                onChange={(e) => onShowCompChange(e.target.checked)}
                label={labels.asofShowComp}
              />
            )}
            <span className="admin-snap-querybar-label">{labels.asofPresetLabel}</span>
            {/* 시점 드롭다운 — 날짜 칸 바로 왼쪽(PW-1546). 커버리지 밖 항목은 호출부가 걸렀다(§5) */}
            <AsOfPresetSelect
              presets={presets}
              labels={labels}
              asOfDate={asOfDate}
              isPast={isPast}
              today={today}
              pickedKey={pickedPresetKey}
              onPick={(key, date) => {
                onPickedPresetKeyChange?.(key);
                onAsOfDateChange?.(date);
              }}
            />
            {/* 미래 시점은 재구성할 이력이 없다 — max 로 선택 자체를 막는다.
                min 은 커버리지 하한 — 그 이전은 어떤 소스로도 재구성할 수 없다. */}
            <div className="admin-snap-asof-date">
              <DateInput
                className="tl-emp-input admin-snap-querybar-date"
                min={minDate}
                max={today}
                value={asOfDate}
                onChange={(v) => changeDate(v)}
              />
              {/* 상시 캡션 — 날짜 칸 바로 아래(정책 §2-1). 경계를 만난 뒤 알리면 늦다 */}
              {labels.asofCoverageCaption && (
                <div className="admin-snap-coverage-caption" data-testid="asof-coverage-caption">
                  {labels.asofCoverageCaption}
                </div>
              )}
            </div>
          </div>
          <div className="admin-snap-asof-actions">
            {/* 조직도 보기에서만 — 모양은 옆 CSV 버튼 그대로(org-snapshot-spec §5-B «큰 조직»·«조직도 이미지» 행) */}
            {showChart && (
              <>
                <Tooltip content={chartDisabled ? chartBlockedHint : undefined}>
                  <Button
                    variant="secondary"
                    data-testid="asof-chart-toggle-all"
                    disabled={chartDisabled}
                    onClick={() => chart.onToggleAll?.()}
                  >
                    {chart.allExpanded ? labels.asofChartCollapseAll : labels.asofChartExpandAll}
                  </Button>
                </Tooltip>
                <Tooltip content={chartDisabled ? chartBlockedHint : undefined}>
                  <Button
                    variant="secondary"
                    data-testid="asof-chart-image"
                    disabled={chartDisabled || !!chart.downloading}
                    aria-busy={chart.downloading || undefined}
                    onClick={() => chart.onDownloadImage?.()}
                  >
                    <DownloadGlyph size={16} />
                    {labels.asofChartImage}
                  </Button>
                </Tooltip>
              </>
            )}
            {/* 0행 CSV 를 내보내면 "그날 아무도 없었다" 는 문서가 밖으로 나간다 */}
            {/* 툴팁 = C1 문구(제목 + 부문구) — TC-ADM-096 6단계 */}
            <Tooltip content={isOut ? [labels.asofOutOfRangeTitle, labels.asofOutOfRangeBody].filter(Boolean).join(' ') : undefined}>
              <Button
                variant="secondary"
                data-testid="asof-export"
                disabled={isOut || failed || pending}
                onClick={() => onExport?.()}
              >
                <DownloadGlyph size={16} />
                {labels.asofExport}
              </Button>
            </Tooltip>
          </div>
        </div>
      </div>

      {/* 타임머신 배너 — 앰버는 여기에만. C1 은 중립 톤이다(§5-A) */}
      {isPast && !isOut && !failed && (
        <div className="admin-snap-timemachine" role="status">
          <ClockGlyph size={18} />
          <div className="admin-snap-timemachine-text">
            <strong>{String(labels.asofBanner).replace('{date}', dayInText(asOfDate))}</strong>
            {data?.meta?.structureRevision && (
              <span data-testid="asof-structure-revision">
                {fill(labels.asofTreeRevision, {
                  version: data.meta.structureRevision.version, date: dayInText(data.meta.structureRevision.savedDate),
                })}
              </span>
            )}
          </div>
          <Button variant="secondary" size="sm" onClick={() => changeDate(today)} data-testid="asof-back-to-today">
            {labels.asofBackToToday}
          </Button>
        </div>
      )}

      <div aria-busy={pending || undefined}>
        <StatStrip
          testId="asof-summary"
          ariaLabel={labels.statusSummaryLabel}
          items={cards.map((c) => ({
            key: c.key,
            label: labels.asofCards[c.key],
            value: pending ? <Skeleton width={56} height={24} inline /> : c.value,
            sub: isOut && !pending ? labels.asofNoRecord : undefined,
            testId: `asof-card-${c.key}`,
          }))}
        />
      </div>

      <Panel testId="asof-content-panel">
      <div className={`admin-snap-asof-body${pending ? ' is-pending' : ''}`} aria-busy={pending || undefined}>
        {failed ? (
          <EmptyState
            size="lg"
            data-testid="asof-load-error"
            title={labels.asofLoadError}
            description={error === 'timeout' ? labels.asofLoadErrorTimeout : undefined}
            actions={onRetry ? (
              <Button variant="secondary" size="sm" onClick={() => onRetry()}>
                {labels.asofRetry}
              </Button>
            ) : undefined}
          />
        ) : firstLoad ? (
          <SkeletonList count={8} height={28} gap={6} data-testid="asof-roster-skeleton" />
        ) : isOut ? (
          <EmptyState
            size="lg"
            data-testid="asof-empty-c1"
            title={labels.asofOutOfRangeTitle}
            description={labels.asofOutOfRangeBody}
            actions={(
              <>
                {minDate && (
                  <Button variant="primary" size="sm" onClick={() => changeDate(minDate)}>
                    {labels.asofGoToCoverage}
                  </Button>
                )}
                <Button variant="secondary" size="sm" onClick={() => changeDate(today)}>
                  {labels.asofBackToToday}
                </Button>
              </>
            )}
          />
        ) : isEmptyFact ? (
          <EmptyState
            size="lg"
            data-testid="asof-empty-c2"
            description={labels.asofEmptyFact || labels.asofEmpty}
            actions={(
              <Button variant="secondary" size="sm" onClick={() => changeDate(today)}>
                {labels.asofBackToToday}
              </Button>
            )}
          />
        ) : isEmptyUnknown ? (
          <EmptyState size="lg" data-testid="asof-empty-unknown" description={labels.asofEmpty} />
        ) : showChart ? (
          // 그날의 조직도 — 조직도 화면의 카드·연결선 그대로(§5-B «새 시각 언어를 만들지 않는다»).
          // 재료(orgData)가 아직 없으면(탭을 연 직후 응답 전) 자리만 두고 기다린다 — null 을 그리면 화면 전체가 깨진다.
          !chart.orgData ? (
            <div className="admin-snap-orgchart" data-testid="asof-orgchart" aria-busy="true" />
          ) : (
          <div className="admin-snap-orgchart" data-testid="asof-orgchart">
            <OrgChartTreeView
              orgData={chart.orgData}
              collapsedIds={chart.collapsedIds}
              onCollapsedIdsChange={chart.onCollapsedIdsChange}
              labels={chart.labels}
              icons={chart.icons}
              baseUrl={chart.baseUrl}
              onMemberClick={chart.onMemberClick}
              onInnerElement={chart.onInnerElement}
              fitKey={chart.fitKey}
            />
          </div>
          )
        ) : (
          <SnapshotRoster
            rows={roster}
            labels={labels}
            showSalary={!!showComp && roster.some((r) => r.salary !== undefined)}
            // 바뀐 칸 툴팁 `현재: {값}`(정책 I13 · PW-1998). 옛 서버가 지금 값을 안 주면 종전 문구.
            changedHint={(col, row) => (row.currentValues && labels.asofCurrentValue
              ? fill(labels.asofCurrentValue, { value: row.currentValues[col] ?? dash })
              : `${labels.roster[col]} · ${row.name}`)}
            onMemberClick={onRosterMemberClick}
            extraColumns={rosterExtraColumns}
            baseColumns={rosterColumns}
            ceoBadge={labels.asofCeoBadge}
            rowBadge={fromFixedCopy ? {
              label: labels.asofFixedCopy,
              title: labels.asofFixedCopyHint,
            } : null}
          />
        )}
      </div>
      </Panel>
      {/* 표 아래 각주 — 한 묶음(정보 아이콘 + 옅은 줄 · PW-3134). partial 은 명단을 가리지 않는다 — 한 줄만 붙인다(§5-A).
          그 날짜엔 아직 없던 열 — 열은 두고 값만 빈다(정책 E13·E18). 문장은 앱이 만든다(어느 열이 비는지는 서버가 안다).
          재직 0명이면 표가 없으니 각주도 없다(정책 §3 C2 · PW-4010). */}
      {!isOut && !failed && roster.length > 0 && (meta?.state === 'partial' || labels.asofRehireUnrecordedNote
        || (!showChart && labels.asofBlankColumnsNote) || (showChart && labels.asofChartBlankColumnsNote)) && (
        <div className="admin-snap-footnotes" data-testid="asof-footnotes">
          <InfoGlyph size={16} />
          <NoticeLines
            tone="muted"
            lines={[
              meta?.state === 'partial' && <span key="p">{labels.asofPartialNote}</span>,
              labels.asofRehireUnrecordedNote && (
                <span key="r" data-testid="asof-rehire-unrecorded-note">{labels.asofRehireUnrecordedNote}</span>
              ),
              !showChart && labels.asofBlankColumnsNote && (
                <span key="b" data-testid="asof-blank-columns-note">{labels.asofBlankColumnsNote}</span>
              ),
              showChart && labels.asofChartBlankColumnsNote && (
                <span key="c" data-testid="asof-chart-blank-columns-note">{labels.asofChartBlankColumnsNote}</span>
              ),
            ]}
          />
        </div>
      )}
    </div>
  );
}

/* ════════════════════════════════════════════════════════════
 * Wrapper — 서브뷰 탭 + 라우팅
 * ════════════════════════════════════════════════════════════ */
export default function OrgSnapshotCanvas({
  view = 'snapshot',
  onViewChange,
  loading = false,
  // 현황
  snapshot = {},
  queryDate = '',
  onQueryDateChange,
  snapshotTab = 'summary',
  onSnapshotTabChange,
  onExportSnapshot,
  onExportRoster,
  onDrilldown,
  onRosterMemberClick,
  /** 원본 명단만 따로 받는 상태 `'loading' | 'error' | null` · 다시 받기 · 판 머리 인원 (PW-3216 — `OrgSnapshotStatusView` 참고) */
  rosterState = null,
  onRosterRetry,
  rosterCount = null,
  rosterPaging = null,
  /** 조직 현황 다섯째 탭 «입사 · 퇴직»(pivit-work PW-3575) — `OrgSnapshotTurnoverView` 의 `turnover` 그대로. 안 주면 탭이 넷이다 */
  turnover = null,
  // As Of (시점별 조직 스냅샷)
  asOf = {},
  asOfDate = '',
  today = '',
  /** 조회 가능 하한 — 피커 min · C1 문구 · '기록 시작' 캡션이 공유한다(PW-139). */
  coverageFrom = '',
  onAsOfDateChange,
  showComp = false,
  onShowCompChange,
  onExportAsOf,
  /** As Of 명단 조회 실패(`asOf.error`) 때 [다시 시도] — 없으면 버튼을 그리지 않는다. */
  onAsOfRetry,
  /**
   * As Of 보기 `'roster' | 'chart'` 와 조직도 보기 재료(PW-1998 · org-snapshot-spec §5-B).
   * asOfChart = { orgData, collapsedIds, onCollapsedIdsChange, allExpanded, onToggleAll, onDownloadImage,
   *               downloading, onInnerElement, fitKey, labels, icons, baseUrl, onMemberClick } — 안 주면 보기 전환이 없다.
   */
  asOfView = 'roster',
  onAsOfViewChange,
  asOfChart,
  /** 조직 현황 집계 조회 실패(`'failed'`·`'timeout'`). 있으면 날짜 줄 아래를 안내 하나로 바꾼다. */
  snapshotError = null,
  /** 조직 현황 실패 때 [다시 시도] — 없으면 버튼을 그리지 않는다. */
  onSnapshotRetry,
  // 발령 공통
  members = [],
  fieldOptions = {},
  changeableFields = [],
  bulkFields = [],
  selectFieldKeys = [],
  appointmentTypes = [],
  /**
   * 직군 > 직렬 > 직무 3단 축 `{ families, ladders, duties, laddersByFamily, dutiesByLadder }`
   * (PW-748). 발령 단건의 「변경 후」 세 칸이 이것으로 좁혀지고 서로 연동한다
   * (org-snapshot-spec §2 → admin-spec §3.5-A). 미주입이면 종전처럼 평면 목록이다.
   */
  jobAxis,
  /** 세 칸에 고를 값이 없을 때 [조직 설정 →] 이 부른다. 미주입이면 버튼 없이 사유만 */
  onOpenFieldOptions,
  onSubmitSingle,
  onSubmitBulk,
  /**
   * 겸직 CSV 파서 주입(§3-A). `(text, {fields, fileName}) => { rows, summary,
   * hasAffiliationColumns, error }`. 조직 트리·현재 소속·조직장 같은 판정 근거가
   * 앱에 있으므로 검증 규칙은 소비자가 갖는다. 없으면 기존 필드 파서로 동작한다.
   */
  parseBulkUpload,
  /** 미리보기에서 주 소속을 고쳤을 때 재검증한 행을 돌려준다. `(row, value) => row` */
  onFixBulkPrimary,
  onBulkRowAction,
  /** 템플릿에 덧붙일 겸직 열/샘플: `{ columns: [], sample: [], sampleByField: {} }` */
  bulkAffiliationTemplate,
  // 이력
  historyRecords = [],
  /** 이력을 서버가 나눠 줄 때 — `AppointmentHistoryView` 의 `paging` */
  historyPaging = null,
  /** 발령 이력 목록을 못 불러왔을 때 사유 — 있으면 «이력이 없습니다» 대신 이것을 띄운다 (W66) */
  historyError,
  /** 이력 다시 받기 — 넘기면 실패 안내에 [다시 시도]가 붙는다 (pivit-work PW-4436) */
  onHistoryRetry,
  onExportHistory,
  /**
   * 예정 발령(행의 `scheduled: true`) 발효 전 취소 — `(record) => Promise` (PW-1422 · §4).
   * 거절되면 그 사유를 이력 화면 안에 띄운다. 미주입이면 취소 버튼이 없다.
   */
  onCancelScheduled,
  /** 예약 개편 줄 «조직단위 설정에서 취소 →» (PW-2349) — 조직단위 설정 권한(p011)이 있는 사람에게만 넘긴다 */
  onOpenReservation,
  /**
   * 구조 개정 목록 `[{ version, savedAt, savedBy, changedUnits }]` (§4 · PW-1422).
   * 넘기면 발령 유형 필터에 「구조 개정」이 생긴다. `null` = 불러오는 중.
   */
  structureRevisions,
  /** 구조 개정 목록을 못 불러왔을 때 사유 — 「없습니다」 대신 이것이 보인다. */
  structureRevisionsError = '',
  /** 개정 한 건 상세 `(version) => Promise<{ changes: [{ unit, before, after }] }>` */
  onLoadStructureRevision,
  /**
   * 뷰 탭 위 안내 띠 `{ title, body }` (PW-760). 조직 현황을 과거 날짜로 조회했을 때
   * 「그 시점 스냅샷이 없어 가장 가까운 기록으로 재구성했다」를 앱이 문장으로 만들어 넘긴다 —
   * 재구성 상태 판정은 서버 응답을 읽는 앱의 몫이다. 없으면 안 그린다.
   */
  notice = null,
  /**
   * 원본 명단 표준 열 뒤에 덧붙일 열 `[{ key, comp }]` (PW-1295). 조직 현황·As Of 두 명단이 같이 쓴다.
   * `comp: true` 는 보상 열 — 보상 표시를 켜고 연봉 값이 실려 온 경우에만 나온다. 헤더는 `labels.roster[key]`.
   */
  rosterExtraColumns = [],
  rosterColumns,
  /**
   * 보일 탭 — 기본은 종전 다섯(As Of 는 배선했을 때만). 조직 스냅샷 화면은 발령을 내는 탭을
   * 구성원 설정으로 옮겨(PW-2034 · spec-admin-rail-ia 3-A) `['snapshot', 'asof', 'history']` 를 넘긴다.
   */
  views,
  /**
   * 발령 이력 탭 위 한 줄 [구성원 설정으로 →] — 조직 스냅샷의 발령 이력은 읽기만 해서, 발령을
   * 내는 곳을 알려 준다(PW-2034). 미주입이면 줄이 없다.
   */
  onGoAppointments,
  labels: providedLabels,
}) {
  const labels = merge(DEFAULT_LABELS, providedLabels);
  const [internalTab, setInternalTab] = useState(snapshotTab);
  // As Of 시점 드롭다운에서 고른 항목(PW-1546) — 서브 탭을 오가도 닫힌 칸이 «직접 입력»으로 바뀌지 않게 여기 둔다
  const [asOfPickedKey, setAsOfPickedKey] = useState(null);
  const activeTab = onSnapshotTabChange ? snapshotTab : internalTab;
  const setTab = onSnapshotTabChange || setInternalTab;

  // As Of 는 시점 조회 전용 서브탭이다(org-snapshot-spec §5). 호스트가 배선하지
  // 않으면(onAsOfDateChange 없음) 탭 자체를 숨겨 죽은 탭을 만들지 않는다.
  const viewKeys = (views || ['snapshot', 'single', 'bulk', 'history', 'asof'])
    .filter((v) => v !== 'asof' || onAsOfDateChange);

  return (
    <div className="admin-snap-canvas">
      {/* 화면 전환 탭 — 공용 Tabs(PW-836) */}
      <div className="tl-tabs-row adm-tabs-row">
        <Tabs
          items={viewKeys.map((v) => ({ value: v, label: labels.views[v] }))}
          value={view}
          onChange={(v) => onViewChange?.(v)}
        />
      </div>

      {loading ? (
        <LoadingState>{labels.loading}</LoadingState>
      ) : (
        <>
          {view === 'snapshot' && (
            <OrgSnapshotStatusView
              error={snapshotError}
              onRetry={onSnapshotRetry}
              notice={notice}
              data={snapshot}
              labels={labels}
              queryDate={queryDate}
              onQueryDateChange={onQueryDateChange}
              onExport={onExportSnapshot}
              onExportRoster={onExportRoster}
              activeTab={activeTab}
              onTabChange={setTab}
              onDrilldown={onDrilldown}
              onRosterMemberClick={onRosterMemberClick}
              showComp={showComp}
              onShowCompChange={onShowCompChange}
              rosterExtraColumns={rosterExtraColumns}
              rosterColumns={rosterColumns}
              today={today}
              coverageFrom={coverageFrom}
              rosterState={rosterState}
              onRosterRetry={onRosterRetry}
              rosterCount={rosterCount}
              rosterPaging={rosterPaging}
              turnover={turnover}
            />
          )}
          {view === 'asof' && (
            <AsOfSnapshotView
              data={asOf}
              labels={labels}
              pickedPresetKey={asOfPickedKey}
              onPickedPresetKeyChange={setAsOfPickedKey}
              asOfDate={asOfDate}
              today={today}
              coverageFrom={coverageFrom}
              onAsOfDateChange={onAsOfDateChange}
              showComp={showComp}
              onShowCompChange={onShowCompChange}
              onExport={onExportAsOf}
              onRetry={onAsOfRetry}
              onRosterMemberClick={onRosterMemberClick}
              rosterExtraColumns={rosterExtraColumns}
              rosterColumns={rosterColumns}
              asOfView={asOfView}
              onAsOfViewChange={onAsOfViewChange}
              chart={asOfChart}
            />
          )}
          {view === 'single' && (
            <AppointmentSingleView
              members={members}
              fieldOptions={fieldOptions}
              changeableFields={changeableFields}
              selectFieldKeys={selectFieldKeys}
              appointmentTypes={appointmentTypes}
              jobAxis={jobAxis}
              onOpenFieldOptions={onOpenFieldOptions}
              labels={labels}
              onSubmit={onSubmitSingle}
              defaultDate={today}
              today={today}
            />
          )}
          {view === 'bulk' && (
            <AppointmentBulkView
              members={members}
              bulkFields={bulkFields}
              labels={labels}
              onSubmit={onSubmitBulk}
              defaultDate={today}
              parseUpload={parseBulkUpload}
              onFixPrimary={onFixBulkPrimary}
              onRowAction={onBulkRowAction}
              affiliationTemplate={bulkAffiliationTemplate}
            />
          )}
          {view === 'history' && onGoAppointments && (
            /* 길 안내 한 줄 — 경고가 아니라서 노란 안내 띠가 아니라 조직 현황 머리 줄의 부제 모양을 쓴다. */
            <header className="admin-snap-header" data-testid="snap-hist-readonly-note">
              <div>
                <div className="admin-snap-header-sub">{labels.historyReadOnlyNotice}</div>
              </div>
              <div className="admin-snap-header-side">
                <div className="admin-snap-header-actions">
                  <Button variant="secondary" size="sm" onClick={() => onGoAppointments()} data-testid="snap-hist-go-appointments">
                    {labels.historyReadOnlyAction}
                  </Button>
                </div>
              </div>
            </header>
          )}
          {view === 'history' && (
            <AppointmentHistoryView
              framed
              records={historyRecords}
              error={historyError}
              onRetry={onHistoryRetry}
              paging={historyPaging}
              labels={labels}
              onExport={onExportHistory}
              onCancelScheduled={onCancelScheduled}
              onOpenReservation={onOpenReservation}
              structureRevisions={structureRevisions}
              structureRevisionsError={structureRevisionsError}
              onLoadStructureRevision={onLoadStructureRevision}
            />
          )}
        </>
      )}
    </div>
  );
}

/**
 * 상세 «승인» 블록(PW-2597 · 정책 §3) — 승인자마다 한 줄 · 요청 · 마지막 알림 · 처리. 글은 앱이 짓는다.
 * 버튼(다시 알림 · 승인 없이 확정)은 앱이 넘긴 것만 — 조직 스냅샷 서브탭(읽기 전용)은 넘기지 않는다.
 * 대량 발령 묶음 상세는 사람마다 그린다 — 버튼은 그 사람의 발령으로 간다(묶음 줄 번호로 보내면 서버가 못 찾는다).
 */
function HistoryApprovalBlock({ rec, onApprovalAction, onOpenRecord }) {
  if (!rec.approvalBlock) return null;
  return (
    <div className="admin-snap-hist-approval" data-testid="snap-hist-approval-block">
      <div className="admin-snap-hist-reason-label">{rec.approvalBlock.title}</div>
      <div className="admin-snap-hist-reason">
        {rec.approvalBlock.lines.map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
      {/* 조직장 줄에 묶인 줄 — 그 조직장 줄로 가는 링크(pivit-work PW-3854 · 발령 정책 E59). 같은 묶음이면 그 묶음이 이미 열려 있다 */}
      {onOpenRecord && (rec.approvalBlock.links ?? []).map((l) => (
        <Button
          key={l.id}
          className="admin-snap-hist-detaillink admin-snap-hist-cancel"
          onClick={() => onOpenRecord(l.id)}
          data-testid={`snap-hist-approval-link-${l.id}`}
        >
          {l.label}
        </Button>
      ))}
      {rec.approvalBlock.hint && (
        <div className="admin-snap-hist-processed">{rec.approvalBlock.hint}</div>
      )}
      {onApprovalAction && (rec.approvalBlock.actions ?? []).length > 0 && (
        <div className="admin-snap-approval-actions">
          {rec.approvalBlock.actions.map((a) => (
            <Button
              key={a.key}
              variant="secondary"
              size="sm"
              disabled={a.disabled}
              title={a.title}
              // 앱이 약속을 돌려주면 Button 이 그동안 스스로 잠근다 — 두 번 보내지 않게(pivit-work PW-2597)
              onClick={() => onApprovalAction(rec, a.key)}
              data-testid={`snap-hist-approval-${a.key}`}
            >
              {a.label}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * 발령 이력 화면만 따로 — 구성원 설정 › 발령 이력 탭이 쓴다 (PW-2034). 조직 스냅샷의 발령 이력과
 * 같은 부품이라 표·필터·상세·예정 취소가 그대로다. `labels` 는 캔버스와 같은 모양으로 덮어쓴다.
 */
export function AppointmentHistoryPanel({ labels: providedLabels, records = [], ...rest }) {
  const labels = merge(DEFAULT_LABELS, providedLabels);
  return <AppointmentHistoryView records={records} labels={labels} {...rest} />;
}

/**
 * 대량 발령 화면만 따로 — 구성원 설정 › 발령 이력 탭의 [대량 발령]이 연다 (PW-2034). `onBack` 을 넘기면
 * [← 발령 이력] 머리 줄이 생긴다.
 */
export function AppointmentBulkPanel({ labels: providedLabels, members = [], bulkFields = [], ...rest }) {
  const labels = merge(DEFAULT_LABELS, providedLabels);
  return <AppointmentBulkView members={members} bulkFields={bulkFields} labels={labels} {...rest} />;
}
