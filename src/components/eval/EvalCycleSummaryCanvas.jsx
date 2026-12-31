import { useState, useMemo, useEffect, useLayoutEffect, useRef, Fragment } from 'react';
import RetiringTag from './RetiringTag.jsx';
import ChipFold from '../shared/ChipFold.jsx';
import CommitteePickSummary from './CommitteePickSummary.jsx';
import CommitteeNoteField from './CommitteeNoteField.jsx';
import Chip from '../shared/Chip.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Stack from '../shared/Stack.jsx';
import {
  ObjectionContent,
  ObjectionDecisionForm,
  ObjectionDecisionResult,
  ObjectionOpinionInput,
} from './EvalObjectionShared.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import CalibAppealDeciderModal from './CalibAppealDeciderModal.jsx';
import EvalCalibSheetModal from './EvalCalibSheetModal.jsx';
import CalibSessionCard from './CalibSessionCard.jsx';
import CalibCycleBackRow from './CalibCycleBackRow.jsx';
import { CalibSessionInfoBox, CalibSessionInfoSave, CalibSessionDeleteButton, CalibSessionDeleteConfirm } from './CalibSessionInfoParts.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import MeetingSyncToast from '../meetings/MeetingSyncToast.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Tabs from '../shared/Tabs.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import { AlertIcon, ArrowDownIcon, ArrowRightIcon, ArrowUpIcon, ChevronDownIcon, ChevronRightIcon, ChevronUpIcon, DownloadIcon, EyeIcon, InfoIcon, LockIcon, RefreshIcon, ZapIcon } from './evalIcons.jsx';
import { CheckGlyph, ChevronDownGlyph, ChevronLeftGlyph, ClockGlyph, CloseGlyph, LockGlyph, SearchGlyph, SettingsGlyph } from '../shared/lineIcons.jsx';
import { autoCommitteeIdsOf } from './calibrationAutoCommittee.js';
import AvatarPhoto from './AvatarPhoto';
import Avatar from '../shared/Avatar.jsx';
import LoadingState from '../shared/LoadingState.jsx';
import PagedListEnd from '../shared/PagedListEnd.jsx';
import DateInput from '../shared/DateInput.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import Radio from '../shared/Radio.jsx';
import TextArea from '../shared/TextArea.jsx';
import FormField from '../shared/FormField.jsx';
import { useCalibCompare, CalibCompareCheck, CalibCompareBar, CalibCompareModal } from './CalibCompare.jsx';
import { scaleMaxOf, answerScoreText, checkedAnswerText, answerLineText, categoryKind, storedCategoryName, peerAuthorLabel } from './evalTemplateItemModel.js';
import { leaderGradeMarks } from './evalLeaderLive.js';
import { concurrentLeaderLines } from './calibrationConcurrentGrade.js';
import { pickParticle } from '../shared/koreanParticle.js';
import Select from '../shared/Select.jsx';
import Button from '../shared/Button.jsx';
import WordTip from '../shared/WordTip.jsx';
import Spinner from '../shared/Spinner.jsx';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { FieldInfo } from './evalFieldMeta.jsx';
import {
  CalibAdjustmentModeField,
  CalibMyOpinion,
  CalibOpinionEntriesList,
  CalibOpinionEntriesRow,
  CalibOpinionLoadFailed,
  CalibOpinionSummary,
} from './CalibOpinionParts.jsx';
import {
  CALIB_HISTORY_TEXT,
  CalibChangeHistoryPanel,
  CalibHistoryCell,
  CalibRoundGrade,
  CalibSelfScore,
  hasStageColumns,
  selfScoreMax,
} from './CalibChangeHistory.jsx';
import { appFailureText, failureText, isNotifiedFailure } from '../shared/notifiedFailure.js';
import { SkeletonList } from '../shared/Skeleton.jsx';
import { highestFirst } from '../shared/hierarchyPickOrder.js';
import { revealIfHidden } from '../shared/scrollToFocus.js';
import EmptyPaper from '../shared/EmptyPaper.jsx';
import EvalDashHeadCard from './EvalDashHeadCard.jsx';
import EvalDashSummaryTab from './EvalDashSummaryTab.jsx';
import EvalDashDeptTab from './EvalDashDeptTab.jsx';
import EvalDashLeaderTab from './EvalDashLeaderTab.jsx';
import EvalDashCalibTab from './EvalDashCalibTab.jsx';
import EvalDashRevieweeTab from './EvalDashRevieweeTab.jsx';
import EvalDashExecTab from './EvalDashExecTab.jsx';
import EvalCompetencyGapList from './EvalCompetencyGapList.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';
import { recordDay, sentenceDay, rangeMark, spanText } from '../shared/displayDay.js';

/**
 * 탭이 열리는 사이클 단계 (요약 정책 §3). 통합 요약·캘리브레이션 워크스페이스는 캘리브레이션부터,
 * 나머지는 평가가 끝난 뒤에만 의미가 있다. 위원회 초대 여부는 `showCalibWorkTab` 이 따로 본다.
 */
const TAB_OPEN_STATUSES = {
  overview: ['done'],
  dept: ['done'],
  leaderPattern: ['done'],
  calib: ['done'],
  exec: ['done'],
  // 「캘리브레이션 단계 이후 활성」 — 캘리브레이션 다음의 리포트 검수(report_review)·인사 검토(hr_review)도
  // 그 «이후» 다 (PW-1742 ⑤ 커트 결정 2026-10-13 — 단계가 나아가는데 보이는 탭이 줄지 않게).
  integrated: ['calibration', 'report_review', 'hr_review', 'done'],
  calib_work: ['calibration', 'report_review', 'hr_review', 'done'],
};

/** 일시 중단·긴급 중지는 단계가 아니라 «상태»라, 탭은 멈추기 직전 단계(`prevStatus`)로 연다 (PW-1742 ⑤). */
const PAUSED_STATUSES = ['on_hold', 'emergency_stopped'];
function tabGateStatus(cycle) {
  if (!cycle?.status) return null;
  return PAUSED_STATUSES.includes(cycle.status) ? (cycle.prevStatus ?? cycle.status) : cycle.status;
}

/**
 * EvalCycleSummaryCanvas — HR 종합 리포트.
 * 탭: 전사 요약 / 부서별 / 통합 요약. + 리포트 검수(생성)·발송.
 */

const DEFAULT_LABELS = {
  // PW-3479 — «전 → 후» 의 전 쪽(등급·직위)이 없을 때.
  noneLabel: '없음',
  title: '종합 리포트',
  workspaceTitle: '캘리브레이션 워크스페이스',
  // TC-095/118 조회 기간 선택기
  periodLabel: '조회 기간',
  periodQuarter: '분기',
  periodHalf: '반기',
  periodAnnual: '연간',
  tabOverview: '전사 요약',
  tabDept: '부서별 분석',
  tabIntegrated: '피평가자 통합 요약',
  tabLeaderPattern: '리더별 평가 패턴',
  tabCalib: '캘리브레이션 결과',
  tabExec: '경영진 대시보드',
  tabNotStarted: '이 단계는 아직 시작되지 않았습니다',
  beforeCalibration: '캘리브레이션 완료 후 접근 가능합니다.',
  periodNoData: '선택한 기간에 완료된 평가 데이터가 없습니다.',
  tabCalibWork: '캘리브레이션 워크스페이스',
  // §10.G 캘리브레이션 워크스페이스
  cwBanner: '권한: 캘리브레이션 위원회=조정·확정 / HR=조회 전용. 동급자 이해상충 자동 제외.',
  cwPointerTitle: '캘리브레이션 워크스페이스',
  cwPointerBody: '등급 조정·확정·어필 재검토는 독립 화면인 캘리브레이션 워크스페이스에서 수행됩니다. 이 탭(캘리브레이션 결과)은 조정 결과 통계·분포만 표시합니다.',
  cwPointerCta: '워크스페이스 열기',
  // PW-486 캘리브레이션을 끈 사이클 — 탭을 지우지 않고 «왜 없는지»를 이 자리에 적는다.
  // 「없음」·「0건」·빈 차트로 두지 않는다: 「조정 0건」은 「조정했는데 아무도 안 바뀌었다」
  // 로도 읽혀 두 사실이 화면에서 구별되지 않는다.
  calibOffTitle: '이 사이클은 캘리브레이션을 사용하지 않았습니다',
  calibOffBody:
    '평가 사이클 설정(3단계 단계별 일정)에서 캘리브레이션 단계가 꺼져 있어, 하향 리뷰에서 제출된 등급이 조정 없이 그대로 최종 등급이 되었습니다. 조정 건수·전후 분포 비교·위원회 조정 이력은 생성되지 않습니다.',
  calibOffCta: '사이클 설정 열기',
  calibReleasedBanner: '이 사이클은 진행 중 캘리브레이션이 해제되었습니다.',
  cwSessionsTitle: '내 캘리브레이션 세션',
  cwNoSessions: '참여할 캘리브레이션이 없습니다',
  cwNoSessionsSub: '현재 사이클에서 초대된 세션이 없습니다. HR Admin이 세션에 초대하면 이 목록에 표시됩니다.',
  cwSessionMeta: '대상자 {members}명 · 위원 {committee}명',
  // §3.2 조견표 칸 — 소관 조직 · 개최 날짜. 범위 조건이 없으면 전 조직이다(빈 축 = 전체).
  cwScopeAll: '전체 조직',
  // PW-3479 — 개최일이 비면 공란(hr.policy §4.6.2 «비어 있으면 보이는 자리에서 공란» · 종전 «날짜 미정»).
  cwScheduledUnset: '',
  cwRoleChair: '위원장',
  cwRoleMember: '위원',
  cwRoleHrView: '참관(HR)',
  cwCreateLevelLabel: '레벨 · 직급',
  cwCreateLevelHint: '여러 개 고를 수 있고, 안 고르면 전 레벨입니다.',
  cwOpen: '열기',
  cwStatusDraft: '예정',
  cwStatusInProgress: '진행 중',
  // summary policy §10.G.2 — 완료 세션은 회색 「완료」 배지.
  cwStatusClosed: '완료',
  cwCommitBtn: '최종 확정',
  cwBack: '목록',
  cwColNo: '#',
  cwColName: '이름',
  cwColJob: '직무',
  cwColTeam: '소속팀',
  cwColLevel: '직급·레벨',
  cwColLeader: '팀장',
  cwColDates: '입사일/승급일',
  cwColCurrent: '현재등급',
  // [PW-1594 · spec-calibration §20.1] 하향 차수가 2 이상인 사이클 — 같은 칸의 값이 «하향 등급»(제출된 가장 높은 차수)이다.
  cwColLeaderGrade: '하향 등급',
  cwLeaderGradeRound: '{round}차',
  cwLeaderGradeMissing: '{higher}차 미제출 · {round}차 등급',
  cwLeaderGradeNone: '하향 없음',
  cwLeaderGradePending: '미제출',
  cwLeaderGradeOriginChanged: '원안 변경됨',
  // [pivit-work PW-2784 · spec-calibration §20.1 «겸직한 대상자»] 하향 등급 칸 아래 한 줄 · 펼친 상세의 두 등급.
  cwConcurrentLeaderHead: '겸직 {unit} · {leader}',
  cwConcurrentLeaderHeadNoUnit: '겸직 · {leader}',
  cwConcurrentLeaderLine: '{head}: {grade}',
  cwConcurrentPrimaryGrade: '주 소속 등급',
  cwColTrend: '성과 추이',
  cwColAdjust: '1차 대비 위원회 조정',
  cwAdjustUp: '올림',
  cwAdjustDown: '내림',
  cwAdjustNone: '',
  // [PW-1120] 조정 칸의 빈 선택지 — 조정 전엔 「조정...」, 조정한 줄에선 「조정 해제」(기획 시안 eval-app.jsx G2)
  cwAdjustPlaceholder: '조정...',
  cwAdjustClear: '조정 해제',
  cwAdjustSaving: '등급 저장 중',
  cwColPromo: '승진마킹',
  cwNoPromotion: '승급 이력 없음',
  cwPromoRecommended: '매니저 추천',
  cwPromoNotRecommended: '미추천',
  // §9.1 승진 마킹 요약 스트립 — 가 / 부 / 미마킹 / 매니저 추천 집계.
  cwPromoSummary: '승진 마킹 · 가 {approved} · 부 {rejected} · 미마킹 {unmarked} · 매니저 추천 {recommended}',
  // 2026-12-09 시안 세션 두 칸 배치(cwSessionLayout="split") — 오른쪽 «위원회 승진 마킹» 카드
  cwPromoCardTitle: '위원회 승진 마킹',
  cwPromoCardSummary: '가 {approved}명 · 부 {rejected}명 · 미마킹 {unmarked}명 · 매니저 추천 {recommended}명 (1차 신호)',
  cwPromoCardMatrix: '승진 9블록 매트릭스',
  cwTrendEmpty: '이력 없음',
  // §4.5 상세 요약 칩 — 사이클 기간 개인 OKR 진행률 평균.
  cwOkrChip: 'OKR 달성률 {pct}',
  cwOkrLabel: 'OKR 달성률',
  // PW-3289 — 공개 범위로 못 보는 팀원의 OKR 달성률 자리(OKR 화면 블라인드와 같은 말)
  cwOkrHidden: '비공개',
  // PW-2655 — 펼친 상세 답 묶음 이름. 평가지에 사람이 지은 분류 이름이 있으면 그 이름이 이긴다.
  cwCatNames: { work_achievement: '성과', competency: '역량', growth: '성장' },
  cwExpandAll: '모두 펼치기',
  cwSecExpandAll: '이 대상자 모두 펼치기',
  cwSecCollapseAll: '이 대상자 모두 접기',
  cwCollapseAll: '모두 접기',
  cwAdjustLogIcon: '조정 기록 있음: 펼쳐서 변경 이력을 확인하세요',
  cwPromoNone: '',
  cwPromoApprove: '가',
  cwPromoReject: '부',
  cwPromoNote: '위원회 의견 (선택)',
  cwPromoApproved: '위원회 승진',
  // pivit-work PW-3935 · spec-calibration §9.4 — 레벨(직급 · 직위) 조정 칸 · 작은 창 · 설정 창 · 변경 로그 줄
  cwColLevelAdjust: '레벨 조정',
  cwLevelColHint: '고른 칸을 위원장이 최종 등급과 함께 바꿉니다. 확정하면 예정 발령으로 남습니다.',
  cwLevelFields: { jobLevel: '직급', jobRank: '직위' },
  cwLevelUp: '승진',
  cwLevelDown: '강등',
  cwLevelEdit: '조정',
  cwLevelViewOnly: '조회',
  cwLevelMissing: '{field} 없음',
  cwLevelMissingHint: '어드민 › 구성원 설정에서 먼저 넣어 주세요.',
  cwLevelPopTitle: '{name} · 레벨 조정',
  cwLevelNoChange: '조정 없음',
  cwLevelCurrent: '(현재)',
  cwLevelReasonOptional: '사유 (선택)',
  cwLevelReasonRequired: '강등 사유 (필수)',
  cwLevelReasonHint: '발령 사유 뒤에 붙습니다',
  cwLevelReasonDownPlaceholder: '강등하는 사유를 적어 주세요',
  cwLevelApply: '적용',
  cwLevelCancel: '취소',
  cwLevelSaving: '레벨 조정 저장 중',
  cwLevelOptionsFailed: '직급 목록을 불러오지 못했습니다.',
  cwLevelRetry: '다시 시도',
  cwLevelSummary: '레벨 조정 · 승진 {up} · 강등 {down}',
  cwLevelSettingsBtn: '레벨 조정',
  cwLevelSettingsTitle: '레벨 조정',
  cwLevelSettingsModes: { off: '쓰지 않음', level: '직급 (기본)', rank: '직위', level_rank: '직급 · 직위' },
  cwLevelSettingsNote: '값과 높낮이는 조직 설정 › 필드 옵션의 순서를 따릅니다. 바꾸면 진행 중인 세션에도 바로 적용됩니다.',
  cwLevelSettingsSave: '저장',
  cwLevelSettingsCancel: '취소',
  cwLevelSettingsFailed: '설정을 저장하지 못했습니다.',
  // pivit-work PW-3877 후속 · summary.policy §10.G.14 — «어필 결정» 회사 설정(인사 담당자만)
  cwAppealDeciderBtn: '어필 결정',
  cwAppealDeciderTitle: '어필 결정',
  cwAppealDeciderBadge: '회사 설정',
  cwAppealDeciderDesc: '위원장이 퇴사했는데 퇴사일이 비어 있을 때, 매니저가 낸 어필을 어떻게 다룰지 정합니다.',
  cwAppealDeciderModes: { record: '앱에 퇴사로 기록된 날로 셈', after: '모두 퇴사 뒤 접수로 봄', wait: '퇴사일을 채울 때까지 기다림' },
  cwAppealDeciderModeHints: {
    record: '그날부터 들어온 어필은 다음 순서 위원이 정합니다. 위원이 없으면 인사 담당자가 정합니다.',
    after: '들어온 날과 관계없이 다음 순서 위원이 정합니다. 위원이 없으면 인사 담당자가 정합니다.',
    wait: '퇴사일을 채우기 전에는 아무도 결정할 수 없고 어필이 접수 상태로 남습니다.',
  },
  cwAppealDeciderDefault: '(기본)',
  cwAppealDeciderNote: '바꾸면 아직 결정하지 않은 어필에 바로 적용됩니다. 퇴사일을 채우면 이 설정과 관계없이 그 날짜로 정합니다.',
  cwAppealDeciderLoadFailed: '설정을 불러오지 못했습니다.',
  cwAppealDeciderRetry: '다시 시도',
  cwAppealDeciderSave: '저장',
  cwAppealDeciderCancel: '취소',
  cwAppealDeciderSaveFailed: '설정을 저장하지 못했습니다.',
  cwLevelLogTag: '레벨',
  // PW-519 보상 조정 열 · 위원회 전용 칸 · 보상·연봉 열람 권한
  cwColComp: '보상 조정',
  cwCompStatus: { urgent: '시급', moderate: '필요', maintain: '유지' },
  cwCompLocked: '보상·연봉 열람 권한이 없습니다',
  cwCommitteeOnlyTitle: '위원회 전용: 승진 · 보상',
  cwPromoReasonLabel: '승진 검토 사유',
  // PW-1216 — 매니저가 하향 리뷰 아래쪽 비공개 칸에 적은 것(리더 정책 §5.7·§5.8)
  cwConfidentialLabel: '위원회 전용 코멘트',
  cwPromoReadyLabel: '승진 고려',
  cwPromoReadyYes: '승진 고려 대상으로 표시함',
  cwCompNoteLabel: '보상 메모',
  cwCompOpinionLabel: '보상 조정 의견',
  cwCompOpinionLocked: '열람 권한이 없습니다',
  cwCompAssign: '지정하기',
  cwCompBannerClose: '닫기',
  cwCompAccessBtn: '보상 열람 권한 {n}명',
  cwCompAccessBtnNone: '보상 열람 권한 미지정',
  cwCompAccessTitle: '보상·연봉 열람 권한',
  cwCompAccessDesc:
    '권한은 사람에게 붙고 회사 전체에 적용됩니다. 위원회를 새로 만들거나 다음 사이클이 와도 달라지지 않습니다.',
  cwCompAccessCount: '현재 {n}명이 캘리브레이션에서 보상·연봉을 볼 수 있습니다',
  cwCompAccessNone:
    '아직 아무도 지정되지 않아 전원에게 가려져 있습니다',
  cwCompAccessListLabel: '위원 후보 + 인사담당자',
  cwCompAccessSearch: '이름으로 찾기',
  cwCompAccessSearchEmpty: '검색 결과가 없습니다.',
  cwCompAccessOutside: '후보 밖 · 해제만 가능',
  cwCompAccessSeats: '이번 사이클 {seats}',
  cwCompAccessSeatChair: '위원장 {n}',
  cwCompAccessSeatMember: '위원 {n}',
  cwCompAccessNoSeat: '이번 사이클 위원 아님',
  cwCompAccessLoading: '불러오는 중…',
  cwCompAccessLoadFailed: '목록을 불러오지 못했습니다. 창을 닫고 다시 열어 주세요.',
  cwCompAccessSave: '저장',
  cwCompAccessCancel: '취소',
  cwCompAccessSaveFailed: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  cwCompColumnOff: '회사 설정에서 보상 조정 항목이 꺼져 있습니다',
  // PW-3576 · spec-calibration §4.5-A-8 — 회사 보상 기준표와 견준 두 값(금액은 그 사람 연봉이 아니라 구간)
  cwCompBandLabel: '연봉 구간 위치',
  cwCompRaiseLabel: '기준 인상률',
  cwCompBandPos: {
    below: '구간 아래',
    in_low: '구간 안 · 하위',
    in_mid: '구간 안 · 중위',
    in_high: '구간 안 · 상위',
    above: '구간 위',
    none: '기준 없음',
    no_salary: '연봉 없음',
  },
  cwCompBandAmount: '({min} ~ {max} 원)',
  cwCompRaiseRange: '{min} ~ {max}%',
  cwCompRaiseNone: '기준 없음',
  // PW-520 표시 항목 설정
  cwDisplayBtn: '표시 항목',
  cwDisplayBtnHintEdit: '회사가 띄울 열·칸을 고릅니다',
  cwDisplayBtnHintView: '인사담당자만 고칠 수 있습니다 (조회)',
  cwDisplayTitle: '표시 항목 설정',
  cwDisplayDesc:
    '회사 전체에 적용되는 설정입니다. 사이클이 끝나도 남고 다음 사이클의 캘리브레이션에 그대로 쓰입니다.',
  cwDisplayReadOnly: '인사담당자만 고칠 수 있습니다(조회 중)',
  cwDisplayColumnsGroup: '테이블 열',
  cwDisplaySectionsGroup: '대상자 정보 상자 칸 (행을 펼쳤을 때)',
  // [PW-2041] 고정 줄의 알약 · 묶음 제목 옆 켜진 개수
  cwDisplayFixedPill: '고정',
  cwDisplayOnCount: '켜짐 {n}',
  cwDisplayFixedColumns: [
    { key: 'no', label: '순번', why: '행 식별' },
    { key: 'name', label: '이름', why: '행 식별' },
    { key: 'level', label: '직급·레벨', why: '동일 레벨 비교 축 · 동급자 제외 판정에 쓴다' },
    { key: 'grade', label: '현재 등급', why: '조정의 대상 자체' },
    { key: 'adjust', label: '위원회 조정 등급', why: '조정의 대상 자체: 끄면 무엇을 조정하는지가 사라진다' },
  ],
  cwDisplayOptionalColumns: [
    { key: 'job', label: '직무' },
    { key: 'team', label: '소속 팀' },
    { key: 'lead', label: '소속 팀장' },
    { key: 'joined', label: '입사일 / 최종 승급일' },
    { key: 'trend', label: '과거 성과 추이' },
    { key: 'promo', label: '승진 마킹', note: '끄면 마킹 단추도 함께 내려갑니다(값은 남습니다)' },
    { key: 'comp', label: '보상 조정', note: '켜도 보상·연봉 열람 권한이 있는 사람에게만 값이 보입니다' },
    { key: 'detail', label: '펼침 상세', note: '끄면 대상자 정보 상자를 아예 쓰지 않습니다' },
  ],
  cwDisplayFixedSections: [
    { key: 'profile', label: '개인 프로필', why: '현재 직급·레벨이 여기 있다' },
    { key: 'comment', label: '논의 코멘트', why: '조정 근거를 남기는 자리: 끄면 변경 기록의 ‘왜’가 사라진다' },
    { key: 'summary', label: '요약', why: '행을 판단하는 최소 재료' },
  ],
  cwDisplayOptionalSections: [
    { key: 'strength', label: '강점 · 보완' },
    { key: 'committee', label: '위원회 전용: 승진 · 보상', note: '보상 부분은 열람 권한이 있을 때만 보입니다' },
    { key: 'timeline', label: '직급·레벨 변동' },
  ],
  cwDisplayAnswersTitle: '셀프 · 조직장 · 동료 · 상향 리뷰 답변은 여기서 정하지 않습니다',
  cwDisplayAnswersBody:
    '평가 답변이 위원회에 보이는지는 평가 항목별 공개 범위 설정이 정합니다. 같은 질문에 답하는 자리를 둘로 두지 않으려고 이 목록에서 뺐습니다.',
  cwDisplaySave: '저장',
  cwDisplayCancel: '취소',
  cwDisplayClose: '닫기',
  cwDisplaySaveFailed: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  cwFilterHiddenColumn: '표시 꺼진 열 조건 포함',
  cwPromoRejected: '승진 제외',
  cwEmptyRows: '이 세션 scope에 해당하는 대상자가 없습니다.',
  cwLoadingTable: '테이블을 불러오는 중…',
  cwDistTitle: '등급 분포',
  cwDistCount: '{n}명',
  // 요약 정책 §10.G.3 — 무엇을 셌는지 머리에 적는다. 필터 결과 0명이면 막대에 「대상자 없음」.
  cwDistAll: '{n}명',
  cwDistFiltered: '필터 선별 · {n}명 / 전체 {total}명',
  cwDistNoTargets: '대상자 없음',
  // §10.G.5·§10.G.9 필터 결과 0건
  cwNoMatchRows: '조건에 해당하는 구성원이 없습니다.',
  cwNoMatchReset: '필터 초기화',
  // §10.G.4 행 호버 팝오버(500ms)
  cwHoverSelf: '셀프 요약',
  cwHoverManager: '매니저 코멘트 요약',
  cwHoverOkr: '최종 OKR 달성률 {pct}',
  cwHoverLoading: '불러오는 중…',
  cwHoverFailed: '요약을 불러오지 못했습니다.',
  // §10.G.9 「모두 펼치기」 한도
  cwExpandAllCapped: '50행만 펼쳐집니다',
  // §10.G.7 같은 직급 이해상충 숨김
  cwConflictHidden: '{n}명이 이해상충으로 제외되었습니다.',
  // arch 조정자 표기 · §10.G.6 어필 중
  cwAdjusterBadge: '조정자 {name}',
  cwManagerNotified: '담당 매니저에게 알림 발송됨',
  cwAppealInProgress: '어필 중',
  // §10.G.6 변경 로그 — 이름 옆 역할(코드값을 그대로 내지 않는다)
  cwLogRoles: { leader: '조직장', calibration_chair: '위원장', committee: '위원', hr: 'HR' },
  cwDistRec: '권장 {pct}%',
  cwDistNote: '권장 비율은 정규분포 근사 참고 가이드이며 상대평가를 강제하지 않습니다.',
  cwDistNoGradeBar: '미제출 {n}명 · 비율에 넣지 않음',
  cwDistBasis: '등급이 정해진 {m}명 기준',
  cwDistBasisPending: '미제출 {n}명 제외',
  cwFilterBtn: '필터',
  cwFilterTitle: '대상자 선별 필터',
  cwFilterDesc: '메타데이터(조직·등급·직무·승진)를 조합해 대상자를 선별합니다. 같은 항목의 여러 값은 OR, 특정 조건은 제외할 수 있습니다.',
  cwFilterInclude: '포함 조건',
  cwFilterFieldOp: '필드 간 조합',
  cwFilterExclude: '제외 조건',
  cwFilterExcludeHint: '해당 값을 가진 인원 제외',
  cwFilterApply: '적용',
  cwFilterClear: '초기화',
  cwFilterCancel: '취소',
  cwFilterActive: '필터 {n}명 / 전체 {total}명',
  cwFilterOn: '필터 적용 중',
  cwFilterPresetsLabel: '저장된 프리셋',
  cwFilterPresetShared: '공용',
  cwFilterPresetMine: '개인',
  cwFilterPresetNamePlaceholder: '현재 필터를 프리셋으로 저장 (이름)',
  cwFilterPresetShareLabel: '조직 공용',
  cwFilterPresetSave: '프리셋 저장',
  cwFilterPresetDelete: '프리셋 삭제',
  cwExcludeMember: '이 대상 제외',
  cwExcludedTitle: '개인 제외',
  cwExcludedRemove: '제외 해제',
  cwFilterEmploymentType: '고용형태',
  cwFilterEmploymentStatus: '재직상태',
  cwFilterJobLevel: '직급',
  cwFilterJobRank: '직위',
  cwFilterJobPosition: '직책',
  cwFilterRole: '역할',
  cwRoleLeader: '리더',
  cwRoleIndividual: '개인기여자',
  cwFilterSquad: '스쿼드',
  cwFilterPrevGrade: '이전 등급',
  cwFilterCalibrated: '위원회 조정 등급',
  /** 켜면 조직 층(회사가 정한 층 이름)마다 칸을 세운다. 층 이름은 데이터에서 온다. */
  cwFilterOrgLevels: true,
  cwEmploymentStatusLabels: { active: '재직', probation: '수습', on_leave: '휴직', terminated: '퇴사' },
  cwFilterRangeTitle: '기간',
  cwFilterRangeHireDate: '입사일',
  cwFilterRangePromotedAt: '최종 승급일',
  cwFilterRangeFrom: '시작일',
  cwFilterRangeTo: '종료일',
  cwFilterMembersTitle: '대상자',
  cwFilterMembersHint: '이름을 누르면 제외되고, 다시 누르면 돌아옵니다',
  cwFilterPreview: '선별 {n} / 전체 {total}명 · 제외 {k}',
  cwPresetBarLabel: '프리셋',
  cwPresetBarPlaceholder: '프리셋 적용',
  cwInboxTitle: '어필 재검토 인박스',
  cwInboxEmpty: '재검토 대기 어필 없음',
  cwAppealPending: '재검토 대기',
  cwAppealNoDecider: '접수',
  // PW-1612 — 위원이 1인 재검토 화면을 연 뒤의 이의(기획서 이의 상태 reviewing).
  cwAppealReviewing: '재검토 중',
  cwAppealReviewCta: '재검토',
  // spec-calibration §14 「이미 처리된 어필 재진입」 — 결과를 읽기 전용으로 다시 연다(재결정 불가).
  cwInboxDecidedTitle: '처리된 어필',
  // PW-2684 — 많아질 때(세션·어필·리더·피평가자 수백) 검색칸과 «더 보기».
  cwSessionSearch: '세션 이름 검색',
  cwSessionSearchEmpty: '검색 결과가 없습니다',
  cwDecidedMore: '이전 {n}건 더 보기',
  cwDecidedLess: '접기',
  leaderSearch: '리더 · 부서 검색',
  leaderSearchEmpty: '검색 결과가 없습니다',
  // 2026-12-09 «직원 1,000명 · 팀 100개 이상 기준» — 큰 조직용 찾기 칸 · 접기 문구
  deptSearch: '부서 · 상위 조직 검색',
  dashDeptOutlierMore: '외 {n}곳',
  dashNamesMore: '외 {n}명',
  dashNbMore: '+{n}명',
  dashFoldLess: '접기',
  reSearch: '이름 · 부서 검색',
  reSearchEmpty: '검색 결과가 없습니다',
  reCount: '{n}명',
  cwAppealResultCta: '결과 보기',
  cwBackToInbox: '어필 목록',
  cwAppealTitle: '어필 재검토',
  cwAppealReasonLabel: '이의 사유 (매니저)',
  // pivit-work PW-2636 — 구성원 이의에서 넘어온 재검토는 구성원이 쓴 사유를 그대로 싣는다.
  cwAppealMemberReasonLabel: '이의 사유 (구성원)',
  cwAppealFromTo: '근거 확정 등급',
  cwAppealRaisedBy: '제출 매니저',
  cwAppealRaisedSuffix: '어필',
  // pivit-work PW-2636 · spec-calibration §7.5.1 — 인박스 출처 딱지. 구성원 이의는 제출 매니저 자리에 «피평가자 본인»(§7.5.5 · 2026-11-14).
  cwAppealSourceManager: '매니저 어필',
  cwAppealSourceMember: '구성원 이의',
  // PW-2636 · 2026-11-14 David 결정(spec-calibration §7.5.5) — 인사 담당자가 올리지 않는다: «피평가자 본인» + 접수 시각 + 답변 기한.
  cwAppealMemberRaisedBy: '피평가자 본인',
  /** `{date}` 답변 기한. */
  cwAppealObjectionDue: '답변 기한 {date}',
  cwObjectionInputterChair: '결정 입력: 위원장(회사 설정)',
  cwObjectionInputterHr: '결정 입력: 인사 담당자(회사 설정)',
  cwObjectionWithdrawn: '본인이 철회했습니다',
  // 구성원 이의 결정은 수용 / 거부로 적는다(매니저 어필의 수용 / 반려와 같은 자리).
  cwStatusObjectionRejected: '거부 완료',
  cwAppealNoSession: '',
  cwAppealOriginalNote: '원 조정 사유',
  cwAppealContextTitle: '재검토 판단 자료',
  cwAppealTrend: '과거 등급 추이',
  cwAppealTrendEmpty: '이력 없음',
  cwAppealDistribution: '원 세션 등급 분포 · 현재 위치',
  cwAppealDistributionEmpty: '원 세션을 찾지 못했습니다.',
  cwReviewDecisionTitle: '위원회 재검토 결정',
  cwReviewNoteLabel: '재검토 결정 사유 (필수)',
  cwReviewNotePlaceholder: '재검토 근거를 입력하세요…',
  cwNewGradeLabel: '재조정 등급',
  cwAccept: '수용 (등급 재조정)',
  cwReject: '반려',
  cwStatusAccepted: '수용 완료',
  cwStatusRejected: '반려 완료',
  cwReviewedByLabel: '결정',
  cwReviewOnlyNote: 'HR은 조회 전용입니다. 재검토는 위원회 위원만 가능합니다.',
  cwExclusionBanner: '본인도 이 세션 대상자라 본인 줄은 표에 나오지 않습니다.',
  cwDetailSelf: '올해 셀프 서머리',
  cwDetailManager: '매니저 코멘트',
  // PW-2580 — 실명 항목 답에는 작성자 이름이 붙으므로 «(익명)»을 떼었다(summary §8.3.B).
  cwDetailPeer: '동료 리뷰 요약',
  cwDetailUpward: '상향 리뷰 요약(익명)',
  cwDetailUpwardEmpty: '',
  // [pivit-work PW-2583] 캘리브레이션 뒤에 둔 동료 리뷰는 등급에 들어가지 않아 싣지 않는다(§4.1-C).
  // PW-3479 — David 2026-12-05 결정으로 그 칸도 답 없는 칸도 공란(spec-calibration §4.5 · 종전 «—»·«내용 없음»).
  cwDetailPeerAfterCalib: '',
  cwDetailPeerEmpty: '',
  cwDetailTrait: '강점 · 보완',
  cwDetailTimeline: '직급·레벨 변동',
  cwTimelineEmpty: '직급 변동 이력 없음',
  cwTimelineJoin: '입사',
  cwDetailFailed: '대상자 정보를 불러오지 못했습니다. 접었다 다시 펼치면 다시 불러옵니다.',
  cwDetailLogs: '변경 로그',
  cwLevelMixWarn: '이 세션에 여러 직급·레벨이 혼재합니다. 동일 레벨끼리 비교하는 것을 권장합니다.',
  cwLevelMixCount: '{level} {n}명',
  cwLevelUnassigned: '미지정',
  cwDetailEmpty: '내용 없음',
  // [PW-1594 · spec-calibration §20.2] 하향 차수가 둘 이상인 사이클 — 대상자 상세의 하향 리뷰를 차수별로 나눈다.
  leaderRoundDetail: {
    // [PW-2591 · spec-calibration §20.2] 그 차수가 제출한 리더 코멘트(제출한 글 그대로)
    leaderCommentTitle: '리더 코멘트',
    round: '{k}차',
    skipped: '{k}차: 건너뜀',
    pending: '{k}차: 미제출',
    unknownEvaluator: '평가자 미지정',
    submittedOn: '{date} 제출',
    confidentialTitle: '위원회 전용: 구성원 비공개',
    promoStatusLabel: '승진 의견',
    // [pivit-work PW-2784 · summary §8.3.C · spec-calibration §20.2] «겸직 조직장» 칸 묶음의 딱지(차수 딱지 자리)
    concurrent: '겸직 {unit}',
    concurrentNoUnit: '겸직',
    concurrentPending: '{badge}: 미제출',
  },
  cwDetailLoading: '불러오는 중…',
  cwDetailFinal: '최종 확정',
  cwDetailProfile: '프로필',
  cwDetailPerf: '성과 요약',
  cwCommentsTitle: '위원회 논의',
  cwCommentsEmpty: '',
  cwCommentsFailed: '논의 코멘트를 불러오지 못했습니다. 접었다 다시 펼치면 다시 불러옵니다.',
  cwCommentPlaceholder: '조정 근거·이견을 입력…',
  cwCommentSubmit: '코멘트 등록',
  cwCommentReadonly: 'HR 조회 전용: 위원만 논의 코멘트를 작성할 수 있습니다.',
  // 논의 코멘트 작성자 이름이 비었을 때 대신 보이는 말 (pivit-work PW-2293).
  cwCommentAuthorFallback: '위원',
  cwCreateBtn: '＋ 위원회 생성',
  cwCreateTitle: '캘리브레이션 위원회 생성',
  cwCreateDesc: '① 평가 대상자(조직)를 고르고 ② 참여 위원을 지정합니다. HR 이 준비하고, 조정·확정은 그 세션의 위원장이 합니다.',
  cwCreateNameLabel: '제목',
  cwCreateNamePlaceholder: '예: Engineering 팀장급 캘리브레이션',
  // PW-1611 — 개최 날짜(선택). 상태(예정/진행 중)와는 엮지 않는 «언제 모이나» 표시다.
  cwCreateDateLabel: '개최 날짜 (선택)',
  cwCreateDateHint: '비워 두어도 됩니다. 위원 관리에서 나중에 바꿀 수 있습니다.',
  cwCreateTargetLabel: '① 평가 대상자 · 조직',
  cwCreateTargetHint: '여러 개 고를 수 있습니다. 고른 조직의 대상자가 자동으로 들어가고, 대상 인원은 만든 뒤 표에서 확인할 수 있습니다.',
  cwCreatePreview: '예상 대상자 {n}명',
  // PW-444 — 카운트만으로는 「이 15명이 누구인지」를 볼 수 없어 개인을 뺄 수도 더할 수도 없다.
  cwCreateRosterFound: '· 검색 {n}명',
  cwCreateRosterSearch: '명단에서 찾기: 이름 · 조직 · 직급',
  cwCreateRosterEmpty: '대상자가 없습니다. 조직·직급 선택을 넓히거나 개별로 추가하세요.',
  cwCreateRosterSearchEmpty: '검색 결과가 없습니다.',
  cwCreateAddSearch: '개별 대상자 추가: 이름 · 조직 · 직급 검색',
  cwCreateAddCta: '추가',
  cwCreateAddedTag: '추가',
  cwCreateExclude: '대상자 제외',
  cwCreateExcludedCount: '제외한 대상자 {n}명',
  cwCreateRestore: '되돌리기',
  cwCreateExcludedMore: '더 보기 +{n}',
  cwCreateExcludedLess: '접기',
  cwCreateSearchReset: '검색 초기화',
  cwCreateCommitteeLabel: '② 참여 위원',
  cwCreateCommitteeHint: '조직 구성원 중에서 고릅니다. 먼저 선택한 위원이 위원장이 됩니다. 위원장을 해제하면 다음 선택 순서의 위원이 위원장이 됩니다. 검색·정렬은 표시 순서만 바꾸며 위원장 지정에 영향을 주지 않습니다.',
  cwAutoAssign: '상위 조직장 자동 지정 ({n}명)',
  cwAutoAssignHint: '대상자보다 위에 있는 조직장을 위원으로 더합니다.',
  cwAutoAssignNone: '대상자 위에 조직장이 없어 자동으로 고를 사람이 없습니다. 직접 골라 주세요.',
  cwAutoAssignDone: '대상자 위의 조직장을 모두 위원으로 넣었습니다.',
  cwCreateCommitteeSearch: '이름·부서·직책으로 검색',
  cwCommitteeOutsideSearch: '검색 결과 밖 {count}명 포함',
  cwCommitteePickCount: '선택 {count}명',
  cwCommitteePickEmpty: '위원을 1명 이상 선택하세요.',
  cwCommitteePickHidden: '· 검색 결과 밖 {count}명 포함',
  cwCommitteePickRemove: '{name} 선택 해제',
  cwCreateCommitteeSearchEmpty: '검색 결과가 없습니다.',
  // PW-1874 — 값이 많은 칸(팀·부서·대상자…) 위에 붙는 이름 검색
  cwChipSearch: '이름으로 찾기',
  cwChipSearchEmpty: '찾는 이름이 없습니다.',
  cwPickButton: '{label} 고르기',
  cwPickOrgName: '조직',
  cwPickCount: '{total}개 중 {count}개',
  cwPickCountPeople: '{total}명 중 {count}명',
  cwPickSearch: '{label} 찾기',
  cwPickGroupSelected: '선택됨 {count}',
  cwPickGroupAll: '전체 {count}',
  cwPickFoot: '{total}개 중 {count}개 선택',
  cwPickFootPeople: '{total}명 중 {count}명 선택',
  cwPickClear: '선택 해제',
  cwPickMore: '외 {count}개',
  cwPickMorePeople: '외 {count}명',
  cwPickRemove: '{name} 빼기',
  cwPickRowCount: '{count}명',
  cwKindLead: '조직장',
  cwKindSeniorIc: '시니어 IC',
  cwChair: '위원장',
  cwCreateSubmit: '위원회 생성',
  cwCreateCancel: '취소',
  cwCreateNoCommittee: '선택 가능한 위원 후보가 없습니다.',
  cwCreateNoDept: '조직 옵션이 없습니다.',
  // PW-129 위원 관리 — 생성 모달을 '관리' 모드로 재사용한다(별도 화면 없음).
  cwManageBtn: '위원 {n}명 관리',
  cwManageTitle: '위원 관리',
  cwManageListLabel: '참여 위원',
  // PW-3691 · spec-calibration §7.6 · summary 정책 §10.G.2-C · §10.G.11
  cwModeLabel: '조정 방식',
  cwModeChairOnly: '위원장 단독',
  cwModeChairOnlyDesc: '위원장이 등급을 조정하고 확정합니다.',
  cwModeOpinion: '위원 의견 모아 위원장 결정',
  cwModeOpinionDesc: '위원마다 대상자별 의견 등급을 고르고, 위원장이 모인 의견을 보고 등급을 정해 확정합니다.',
  cwModeSaving: '조정 방식 저장 중',
  cwColOpinions: '위원 의견',
  cwColMyOpinion: '내 의견',
  // PW-3752 · §7.6.1 단계별 등급 열 · 변경 이력 패널 — 기본 글은 CalibChangeHistory.jsx 한 곳.
  ...CALIB_HISTORY_TEXT,
  cwOpinionHelp: '위원마다 고른 의견 등급입니다. 최종 등급은 위원장이 정합니다.',
  cwOpinionCount: '의견 {picked}/{eligible}',
  cwOpinionSplit: '의견 갈림',
  cwOpinionNotPicked: '아직 고르지 않음',
  cwOpinionPlaceholder: '의견 고르기',
  cwOpinionClear: '비우기',
  cwOpinionSaving: '의견 저장 중',
  cwOpinionLoadFailed: '의견을 불러오지 못했습니다',
  cwOpinionRetry: '다시 시도',
  cwManageHint:
    '위원장을 제외하려면 위원장을 이어받을 위원을 지정해야 합니다.',
  // PW-134 위원장 이양 — 별도 화면 없이 이 모달 안에서 고른다.
  cwManageChairTransferLabel: '위원장 이양 대상',
  cwManageChairTransferPlaceholder: '이어받을 위원을 선택하세요',
  cwManageChairTransferHint:
    '{name} 님을 제외합니다. 위원장 권한(등급 조정·확정)이 선택한 위원에게 넘어갑니다.',
  cwManageChairTransferNone:
    '이어받을 위원이 없습니다. 위원을 먼저 추가한 뒤 제외하세요.',
  // 기획 spec-calibration §3.4④ 문구 그대로 — 표 맨 위와 위원 관리 창에 같은 문장.
  cwManageChairAuto: '위원장이 자동 지정되었습니다. 변경하려면 위원 관리에서 이양하세요',
  // PW-1928 표 위 정리 — 제목 옆 상태·권한, 버튼 줄, 오른쪽 아래 알림, 등급 분포 한 줄 범례.
  cwStateClosed: '확정 완료',
  cwModeReadOnly: '조회 전용',
  cwManageHeadTargets: '대상자 {n}명',
  cwModeReadOnlyHint: '등급 조정·확정은 위원장만 할 수 있습니다.',
  cwModeClosedHint: '확정 완료된 위원회는 등급 조정·위원 변경을 할 수 없습니다.',
  cwConflictBtn: '이해상충 제외',
  cwConflictShowHint: '누르면 다시 보입니다.',
  cwConflictShownHint: '이해상충 {n}명을 표에 보이는 중입니다. 누르면 다시 뺍니다.',
  cwManageMenu: '관리',
  cwExportCsvMenu: 'CSV 받기',
  cwCompToastTitle: '보상 열람 권한을 가진 사람이 없습니다',
  cwCompToastDetail: '지정하기 전까지 모든 위원에게 보상 정보가 가려집니다.',
  cwDistSegTip: '{label} {n}명 · {pct}%',
  cwDistPct: '{pct}%',
  cwDistOverRec: '권장보다 {p}%p 많음',
  cwDistUnderRec: '권장보다 {p}%p 적음',
  cwDistSameRec: '권장과 같음',
  distBasisInfo: '등급 분포의 미제출은 아직 최종 등급이 없는 사람입니다. 제출 완료율의 미제출은 써야 할 리뷰가 하나라도 남은 사람이라 수가 다를 수 있습니다.',
  cwLevelMixShort: '직급 {n}개 섞임',
  // summary policy §10.G.2-D — 위원 관리 창 안의 위원장 부재 배너(이름 포함).
  cwManageChairAutoNamed: '위원장이 자동 지정되었습니다({name}). 변경하려면 이양하세요',
  cwManageLastMember: '위원회에는 최소 1명의 위원이 필요합니다',
  // 기획서 「{이름}을 위원회에서…」 — 조사는 받침에 맞춰 붙인다({nameObj}).
  cwManageRemoveConfirm: '{nameObj} 위원회에서 제외합니다. 작성한 논의 코멘트와 조정 이력은 보존됩니다.',
  cwManageRemoveConfirmSubmit: '제외',
  cwConflict: '이해상충',
  cwConflictOption: '{name} (이해상충)',
  cwJoinedAt: '합류 {date}',
  cwSessionManage: '위원 관리',
  /** PW-3743 — 인사 담당자 · 세션 «예정»(캘리브레이션 시작 전)이면 같은 창을 편집으로 연다 */
  cwSessionSelect: '위원 선정/수정',
  /** PW-3743 · summary §10.G.2-D PW-3743 상자 — «위원 관리» 창 인사 담당자 · 예정 */
  cwManageBadgeHrEdit: '인사 담당자 · 시작 전 편집',
  cwManageBadgeHrView: '인사 담당자 · 조회 전용',
  cwInfoTitle: '세션 정보',
  cwInfoSave: '세션 정보 저장',
  cwInfoSaved: '저장했습니다',
  cwInfoSaveFailed: '세션 정보를 저장하지 못했습니다. 다시 시도해 주세요.',
  cwDeleteBtn: '이 위원회 삭제',
  cwDeleteLastHint: '사이클에는 위원회가 1개 이상 있어야 합니다',
  cwDeleteConfirmBody: '{name} 위원회를 지웁니다. 이 세션의 대상자는 다른 위원회가 맡지 않으면 캘리브레이션 대상에서 빠집니다.',
  cwDeleteConfirmSubmit: '지우기',
  cwDeleteFailed: '위원회를 지우지 못했습니다. 다시 시도해 주세요.',
  cwManageSaveFailed: '위원 구성을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  cwCreateFailed: '위원회를 만들지 못했습니다. 잠시 후 다시 시도해 주세요.',
  cwReviewFailed: '재검토 결과를 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  cwManageLoadFailed: '불러오지 못했습니다.',
  cwManageRetry: '다시 시도',
  cwManageDesc: '체크하면 위원으로 추가되고, 체크를 해제하면 제외됩니다.',
  cwManageSubmit: '저장',
  cwManageLocked: '확정 완료된 위원회는 구성을 변경할 수 없습니다.',
  // spec-calibration §3.4③ · summary policy §10.G.2-D — 위원 구성은 위원장만 바꾼다(HR 은 조회 전용).
  cwManageNoPermission: '위원장만 위원 구성을 변경할 수 있습니다.',
  // §3.4③ 위원장 이양(제외 없이 교체) — 위원장이 이 창에서 이어받을 위원을 고른다.
  cwDirectTransferLabel: '위원장 이양',
  cwDirectTransferPlaceholder: '이어받을 위원을 선택하세요',
  cwDirectTransferSubmit: '위원장 넘기기',
  cwDirectTransferConfirmHr: '{name} 님을 위원장으로 바꿉니다.',
  cwDirectTransferConfirm:
    '{name}에게 위원장을 넘깁니다. 이후 내 화면은 조회 전용으로 바뀝니다.',
  cwDirectTransferConfirmSubmit: '넘기기',
  cwDirectTransferCancel: '취소',
  cwDirectTransferFailed: '위원장을 넘기지 못했습니다. 잠시 후 다시 시도해 주세요.',
  cwManageAdjustWarn:
    '제외하는 위원 중 등급 조정 이력이 있는 사람이 있습니다({names}). 저장하면 조정 내역은 그대로 남고 위원 자격만 해제됩니다.',
  cwManagePastMembers: '이미 제외된 위원: {names}',
  cwManagePastMember: '{name}(조정 {n}건 보존)',
  cwManageAdjustCount: '조정 {n}건',
  // §9.F 경영진 대시보드
  execBanner: '인사 관리자는 전체, 조직장·위원회는 집계만 보며 CSV는 인사 관리자만 받습니다.',
  execJ1: '전사 요약',
  execJ2: '리더 평가 패턴',
  execJ3: '9블록 · 승진 요청',
  execJ4: '필터 · CSV',
  execJ4Title: '표 필터/정렬 + CSV 다운로드',
  j4SavePreset: '+ 프리셋 저장',
  j4Shared: '공용',
  j4Personal: '개인',
  j4NoPreset: '저장된 프리셋이 없습니다.',
  j4Desc: '헤더를 눌러 정렬하고 열 필터·프리셋을 쓸 수 있습니다. CSV 다운로드는 인사 관리자만 됩니다.',
  j4Csv: 'CSV 다운로드',
  j4Reset: '필터 초기화',
  execJ1Title: '전사 서머리 (등급분포·역량/업적·부서별)',
  j1DistTitle: '전사 등급 분포',
  j1RatioTitle: '역량 / 업적 비율 분석',
  j1CompLabel: '역량 평균',
  j1WorkLabel: '업적 평균',
  j1RatioNote: '역량/업적 평균 점수는 하향평가(매니저) 답변 기준입니다.',
  j1GapExcellent: '역량 탁월 {n}명',
  j1GapLacking: '역량 미흡 {n}명',
  j1GapInfo: '역량 평균이 업적 평균보다 {p}%p 이상 높으면 탁월, {p}%p 이상 낮으면 미흡입니다. 점수는 척도 만점 대비 비율로 바꿔 비교합니다.',
  j1GapEmpty: '해당하는 사람이 없습니다.',
  j1GapColName: '이름',
  j1GapColComp: '역량',
  j1GapColWork: '업적',
  j1GapColDiff: '차이',
  j1GapPct: '{n}%',
  j1GapPoints: '{n}%p',
  j1DeptTitle: '부서별 상세',
  j1ColComp: '역량 평균',
  j1ColWork: '업적 평균',
  j1ColAchieve: 'OKR 달성률',
  j1NoScore: '',
  j1NoCompetency: '역량 평가 항목이 없어 비율 분석이 불가합니다.',
  execJ2Title: '리더별 관대/엄격 평가 패턴 지표',
  execJ3Title: '승진/보상 9블록 매트릭스 + 승진 요청 페이지',
  // PW-2440 — 열람 범위 정본은 요약 정책 §9.F.4-A(2026-11-01). 기획 화면 J3 안내 띠와 같은 문구.
  nbConfidential: 'HR · 맡은 캘리브레이션 위원 · 그 팀원의 평가자만 봅니다. 평가자가 아닌 윗선 조직장과 구성원에게는 그 팀원이 나오지 않습니다.',
  nbTitle: '승진 × 보상 9블록 (이름 표출)',
  nbWorkspaceOpen: '승진 9블록 매트릭스',
  cwClose: '닫기',
  // pivit-work PW-3741 · spec-calibration §7.5.1 — 어필은 그 세션 안에서 본다(`cwAppealPlacement="session"`)
  cwSessionAppealCount: '어필 {n}건',
  cwSessionAppealsTitle: '어필 재검토 대기 {n}건',
  cwSessionAppealsHint: '카드를 누르면 표 옆에서 판단 자료를 보고 결정합니다',
  cwSessionAppealsHintLocked: '카드를 누르면 표 옆에서 판단 자료를 보고 결정합니다 · 등급 표는 확정 완료로 잠겨 있습니다',
  cwAppealPanelCloseCta: '패널 닫기',
  cwStatusWithdrawn: '철회됨',
  cwReviewOnlyNoteSubstitute: '조회 전용입니다. 위원장 본인 등급에 걸린 어필이라 수용·반려는 위원장 승계 순서의 첫 위원이 합니다.',
  cwReviewOnlyNoteNoDecider: '지금 결정할 수 있는 사람이 없습니다.',
  // PW-3740 §4.6 상대 비교 뷰
  cwCmpHead: '비교할 사람 고르기',
  cwCmpPick: '{name} 비교에 넣기',
  cwCmpFullHint: '최대 3명까지 비교할 수 있습니다. 한 명을 빼고 고르세요.',
  cwCmpBarLabel: '비교할 사람',
  cwCmpCount: '{n}명 선택',
  cwCmpMax: '최대 3명',
  cwCmpRemoveChip: '{name} 빼기',
  cwCmpFilteredOut: '필터에서 빠진 {n}명을 선택에서 뺐습니다.',
  cwCmpClear: '선택 해제',
  cwCmpOpen: '{n}명 비교',
  cwCmpPickerLabel: '비교할 사람 고르기',
  cwCmpPickerSearch: '이름 검색',
  cwCmpPickerEmpty: '맞는 사람이 없습니다.',
  cwCmpTitle: '비교 {n}명',
  cwCmpClosed: '확정 완료 · 조회 전용',
  cwCmpChairLost: '위원장이 바뀌어 등급을 조정할 수 없습니다.',
  cwCmpSwap: '사람 바꾸기',
  cwCmpRemove: '빼기',
  cwCmpAdd: '+ 사람 더하기',
  cwCmpLoadFailed: '불러오지 못했습니다.',
  cwCmpRetry: '다시 시도',
  cwCmpExpandAll: '모든 섹션 펼치기',
  cwCmpCollapseAll: '모든 섹션 접기',
  cwCmpInCompare: '비교 중',
  cwCmpViewOnly: '조회',
  cwCmpRowCurrent: '현재 등급',
  cwCmpRowAdjust: '1차 → 위원회 조정',
  cwCmpRowTrend: '과거 성과 추이',
  cwCmpRowPromo: '승진 마킹',
  cwCmpRowComp: '보상 조정',
  cwCmpRowOkr: 'OKR 달성률',
  cwCmpRowLead: '팀장',
  cwCmpRowDates: '입사일 / 승급일',
  cwCmpSecSelf: '셀프 서머리',
  cwCmpSecManager: '조직장(매니저) 리뷰',
  cwCmpSecPeer: '주요 동료 리뷰',
  cwCmpSecUpward: '상향 리뷰',
  cwCmpSecTrait: '강점·성장 영역',
  cwCmpSecComments: '캘리브레이션 논의 코멘트',
  cwCmpSecCommittee: '위원회 전용(승진·보상)',
  cwCmpSecLogs: '변경 로그',
  nbXUrgent: '시급한 보상',
  nbXModerate: '어느 정도 필요',
  nbXMaintain: '현 수준 유지',
  // §9.2 승진축 — 위원회 마킹이 먼저(가=대상·부=비대상), 미마킹이면 매니저 추천=보류·미추천=비대상.
  // 키 이름은 서버 줄 키(recommended/deferred/not_yet) 그대로다.
  // summary policy §9.F.4 — 칸마다 인원 수, 누르면 이름이 펼쳐진다.
  nbCount: '{n}명',
  // PW-1877 — 펼친 칸은 앞 몇 명만 보이고 나머지는 「외 N명」으로 접힌다. 누르면 검색 + 스크롤 목록.
  nbMore: '외 {n}명',
  nbSearch: '이름·부서로 검색',
  nbSearchEmpty: '검색 결과가 없습니다.',
  nbYRecommended: '대상',
  nbYNotYet: '비대상',
  nbYDeferred: '보류',
  nbCaption: 'X축: 보상 조정 필요 수준 | Y축: 승진 고려 여부',
  nbAxisX: '보상 조정 필요 수준',
  nbAxisY: '세로: 승진 고려 여부',
  distGuideBadgeOver: '{delta}%p 높음',
  distGuideBadgeUnder: '{delta}%p 낮음',
  // PW-2786 — 대시보드 등급 칸(쌓은 막대 아래 등급마다 한 칸)
  gdCount: '{n}명',
  gdGuide: '가이드라인 {pct}%',
  // 칸이 좁으면(경영진 반쪽 카드 · 1280) 앞말 «가이드라인보다»를 감춘다 — 바로 위 줄이 «가이드라인 N%»다.
  gdDevPrefix: '가이드라인보다',
  gdOver: '{delta}%p 높음',
  gdUnder: '{delta}%p 낮음',
  gdSamePrefix: '가이드라인과',
  gdSame: '같음',
  prCount: '{n}건',
  prFilterLabel: '승진 요청 상태',
  prFilterAll: '전체',
  prSearch: '이름 · 부서 · 요청자 검색',
  prFilterEmpty: '조건에 맞는 승진 요청이 없습니다.',
  nbEmpty: '승진·보상 평가 데이터가 아직 제출되지 않았습니다',
  // PW-2537 · spec-calibration §4.5-A-2 6번 — 3×3 칸에 넣지 않은 팀원을 승진 줄만 맞춰 담는 오른쪽 칸 머리.
  nbAsideLocked: '보상 열람 권한 없음',
  nbAsideCompanyOff: '보상 미표시 (회사 설정)',
  nbNoViewable:
    '볼 수 있는 팀원이 없습니다. 이 표에는 내가 평가자인 팀원과 내가 맡은 위원회의 피평가자만 나옵니다.',
  prTitle: '승진 요청 목록',
  prEmpty: '제출된 승진 요청이 없습니다.',
  prRequester: '요청자',
  prShowAll: '전체 목록 보기',
  prF1: '① 평가 이력 요약',
  prF2: '② 검토 배경·필요성',
  prF3: '③ 레벨 역할 수행 사례',
  prF4: '④ 추가 사항',
  prCommitteeNote: '위원회 의견',
  prStatusDraft: '작성 중',
  prStatusSubmitted: '검토 대기',
  prStatusCommittee: '위원회 검토 중',
  prStatusApproved: '승인',
  prStatusRejected: '반려',
  // §7.D 캘리브레이션 결과
  cdAdjusted: '조정된 인원',
  cdUpward: '상향 조정',
  cdDownward: '하향 조정',
  cdOfTotal: '전체 {total}명 중 {pct}%',
  cdUpwardSub: '등급 올라간 인원',
  cdDownwardSub: '등급 내려간 인원',
  cdDistTitle: '조정 전후 등급 분포 비교',
  cdBefore: '조정 전',
  cdAfter: '조정 후',
  cdChangeLine: '조정 전 {before}{unit}, 조정 후 {after}{unit}',
  cdBeforeLegend: '조정 전 인원(달라진 등급만)',
  cdDetailTitle: '등급 조정 상세 (개별)',
  cdEmpty: '이번 사이클에서 등급 조정이 없었습니다',
  cdSummaryLine: '이번 사이클 조정 {n}명',
  cdSummaryDelta: ' (상향 {u} · 하향 {d})',
  cdDelegateNote: '구성원별 등급 변경·변경 사유·변경 로그는 캘리브레이션 워크스페이스에서 실명·이력 원본으로 확인합니다. 본 탭은 전사 분포·통계 관점만 제공합니다.',
  cdOpenWorkspace: '캘리브레이션 워크스페이스 열기',
  cdGuideExceed: '가이드라인 초과',
  // PW-1847 §7.D.2 조정 결과 설명 텍스트 — AI 종합 요약. 상자는 통합 요약 탭의 AI 요약 상자와 같은 모양이다.
  cdAiReasons: 'AI 설명 · 조정 사유',
  cdAiIssues: 'AI 설명 · 주요 이슈',
  cdAiNextCycle: 'AI 설명 · 다음 사이클 참고 사항',
  cdAiLoading: 'AI 가 조정 결과 설명을 쓰고 있습니다…',
  cdAiFailed: '데이터를 불러오지 못했습니다.',
  // PW-2298 · 정책 §2-A — 설명은 전원 기준이라 본인을 뺄 수 없다. 본인 결과 전인 조직장에게는 가린다.
  cdAiSelfPending: '본인 결과가 발송된 뒤 볼 수 있습니다.',
  // [PW-1466] 정책 §7.D.3·§7.D.7 — 조정 내역의 순변화가 분포 차이와 어긋나면 그래프를 그리지 않는다.
  cdMismatch: '조정 내역과 분포가 일치하지 않습니다',
  // §5.B 부서별 분석
  deptHeatTitle: '부서별 등급 분포 히트맵',
  deptRankTitle: '부서별 평균 달성률 랭킹',
  deptDetailTitle: '부서별 상세 현황',
  deptOutlierTitle: '이상치 경고: 캘리브레이션 재검토 권장',
  // 이상치 경고 한 줄. {delta} 자리에 강조 글자 «+N%p» 가 들어간다 — 소비처가 언어에 맞춰 넘긴다 (pivit-work PW-2293).
  deptOutlierRow: '{dept}: {grade} 비율 {actual}% (가이드 {guide}% 대비 {delta})',
  deptColDept: '부서',
  deptColCount: '인원',
  deptColAvgAchieve: '평균 달성률',
  deptColVsGuide: '탁월 비율 vs 가이드',
  deptVsGuideNoteMark: '빨간 숫자',
  deptVsGuideNote: ' = 탁월 비율이 가이드보다 10%p 넘게 높은 부서',
  deptLegendLow: '낮음',
  deptLegendHigh: '높음',
  deptRankCaption: '평균 달성률 = 소속 멤버 OKR 달성률 평균',
  deptDataEmpty: '부서 데이터가 없습니다',
  // §6.C 리더별 평가 패턴
  lpBannerLenient: '관대화 경향',
  lpBannerStrict: '엄격화 경향',
  lpBannerBalanced: '균형',
  lpDistTitle: '리더별 등급 분포 비교',
  lpCalibTitle: '캘리브레이션 전후 등급 변화',
  lpColLeader: '리더',
  lpColDept: '부서',
  lpColTendency: '관대/엄격 경향',
  lpColAdjusted: '조정된 인원',
  lpEmpty: '팀을 담당하는 리더 데이터가 없습니다',
  lpCalibEmpty: '이번 사이클에서 등급 조정이 없었습니다',
  lpMajorityWarn: '과반수 리더가 관대화 경향입니다. 캘리브레이션 재검토 권장.',
  lpTagLenient: '관대화 경향',
  lpTagStrict: '엄격화 경향',
  lpTagBalanced: '균형',
  lpTagNa: '',
  statParticipants: '평가 대상',
  statSelfSubmitted: '셀프 제출',
  statGraded: '등급 확정',
  unit: '명',
  // §4.A Tab A KPI
  kpiTotal: '총 평가 대상',
  kpiSubmitRate: '제출 완료율',
  kpiExcellent: '탁월 비율',
  kpiAvgGrade: '평균 등급',
  guideWord: '가이드',
  scoreWord: '스코어',
  guidelineLabel: '가이드라인',
  // PW-1047 ③ 「이전 사이클 비교」 상자 대신 등급 분포 막대 위 눈금 + 범례
  distPrevLegend: '지난 평가',
  distMoversLabel: '크게 움직인 등급:',
  // [PW-3271] 정책 §4.A.3 «이전 사이클 없음» — 비교할 확정 직전 사이클이 없으면 범례 줄에 안내(«지난 평가» 줄은 안 그린다)
  distPrevEmpty: '이전 사이클 데이터가 없습니다',
  // §4.A 리더별 제출 현황
  leaderTitle: '리더별 제출 현황',
  leaderColLeader: '리더',
  // [PW-2692] 정책 §4.A.2-B — 리더 본인의 소속 조직. 피평가자 소속(부서별 분석 탭의 «부서»)과 섞이지 않게.
  leaderColDept: '리더 소속',
  leaderNone: '담당 리더 없음',
  leaderColDone: '완료',
  leaderColIncomplete: '미완료',
  leaderColDelayed: '지연',
  leaderColProgress: '진행률',
  leaderEmpty: '리더 데이터가 없습니다',
  // §4.A 미제출자 리마인드
  submitAllDone: '전원 제출 완료',
  submitPending: '미제출 {n}명 · 누르면 리마인드',
  submitPendingCount: '미제출 {n}명',
  // [PW-2692] 정책 §4.A.2-A — 미제출(N, 평가가 끝나지 않은 피평가자)과 리마인드 받을 사람(M, 작성자)이 다를 때.
  submitPendingRemind: '미제출 {n}명 · 리마인드 {m}명 · 클릭',
  submitTargetsDoneRemind: '대상 전원 완료 · 리마인드 {m}명 · 클릭',
  submitTargetsDone: '대상 전원 완료',
  kpiSubmitRateInfo: '평가 대상 가운데, 그 사람에 대해 써야 할 리뷰(셀프·동료·상향·하향 중 이 사이클에 든 것)가 모두 제출된 사람의 비율입니다. 리마인드는 아직 안 쓴 사람이 받으므로 평가 대상이 아닌 리더도 받을 수 있습니다.',
  remindTitle: '미제출자 리마인드',
  remindSubtitle: '제출 완료율 {pct}% · 미제출 {n}명 · 리마인드 받을 사람 {m}명',
  remindDiffNote: '하향·동료 리뷰를 아직 안 쓴 리더·동료도 받습니다. 평가 대상이 아니어도 목록에 있습니다.',
  remindSelectAll: '전체 선택',
  remindSelectedOf: '선택 {sel}명 / 대상 {total}명',
  remindLeaderDept: '{dept}',
  // [PW-1466] 정책 §4.A.2.1 — 줄에 부서·리더. 리더가 없으면(조직의 맨 위) 부서만.
  remindDeptLeader: '{dept} · 리더 {leader}',
  // [PW-1466] 정책 §4.A.4 — 탁월 비율이 가이드의 2배를 넘을 때만 경고한다.
  excellentOverBadge: '가이드 2배 초과',
  // [PW-1466] 정책 §4.A.4 — 리더 지연은 «N건» 빨간 배지.
  leaderDelayCount: '{n}건',
  // [PW-1466] 정책 §15.2 S4·§15.4 — 등급 분포 아래 해설. 가이드 이름은 끈 사이클이면 «등급 분포 가이드».
  distNotePrevUp: '{grade} 비율이 직전 사이클 대비 {delta}%p 상승했습니다.',
  distNotePrevDown: '{grade} 비율이 직전 사이클 대비 {delta}%p 하락했습니다.',
  distNotePrevSame: '{grade} 비율이 직전 사이클과 같습니다.',
  distNoteGuideName: '캘리브레이션 가이드라인',
  distNoteGuideOver: '{guideName}({guide}%) 대비 +{delta}%p 높은 수준입니다.',
  distNoteGuideUnder: '{guideName}({guide}%) 대비 {delta}%p 낮은 수준입니다.',
  distNoteGuideSame: '{guideName}({guide}%)와 같은 수준입니다.',
  remindPending: '미제출: {type}',
  remindDue: '마감 {date}',
  remindLast: '최근 리마인드 {date}',
  remindNone: '없음',
  remindSent: '발송됨 ✓',
  remindReSendWarn: '재발송 주의',
  remindReSendTip: '최근 24시간 내 발송 이력',
  remindToast: '리마인드를 발송했습니다 ({n}명)',
  // [PW-1054] 서버가 24시간 안에 받은 사람을 건너뛰었을 때 — 보낸 수와 건너뛴 수를 함께 적는다.
  remindToastSkipped: '리마인드를 발송했습니다 ({n}명) · 24시간 안에 이미 받은 {skipped}명은 건너뛰었습니다',
  // [PW-975] 받는 사람이 내 설정에서 평가 리마인더를 꺼 두어 서버가 보내지 않은 인원 — 발송 문장 뒤에 붙인다.
  remindToastOptedOut: '{optedOut}명은 알림 설정에서 평가 리마인더를 꺼 두어 받지 않았습니다',
  remindErrorToast: '리마인드 발송에 실패했습니다. 다시 시도해주세요.',
  // [PW-975] 관리자가 알림 설정에서 «미완료 평가 리마인더»를 꺼 두어 서버가 보내지 않았을 때.
  remindOrgOffToast: '관리자 알림 설정에서 미완료 평가 리마인더가 꺼져 있어 보내지 않았습니다.',
  remindGuardNote: '동일 대상 24시간 내 재발송 시 확인 안내',
  remindClose: '닫기',
  remindSend: '선택 {n}명에게 리마인드 발송',
  pendingSelf: '셀프 리뷰',
  pendingPeer: '동료 리뷰',
  pendingManager: '하향 평가',
  distributionTitle: '등급 분포',
  empty: '아직 집계할 데이터가 없습니다.',
  deptTitle: '부서별 등급 확정',
  deptEmpty: '부서 데이터가 없습니다.',
  integratedTitle: '구성원 통합 요약',
  colMember: '구성원',
  colGrade: '등급',
  colSelf: '셀프',
  colLeader: '하향',
  // §8 피평가자 통합 요약 (2열)
  reListTitle: '피평가자 목록',
  // 부서가 없는 사람을 묶는 이름 (pivit-work PW-2293).
  reDeptUnassigned: '미지정',
  reAccessNote: '접근: 조직장(1차 검수) · HR · 위원회',
  reEmptyList: '이 사이클에 해당하는 구성원이 없습니다.',
  reSelectPrompt: '왼쪽 목록에서 피평가자를 선택하세요.',
  reNoData: '이 구성원의 통합 리뷰 요약 데이터가 아직 준비되지 않았습니다.',
  // [PW-1466] 정책 §8.4~§8.6·§13 — 통합 요약 AI 생성·검수
  reStatusNone: '요약 없음',
  reStatusGenerating: '생성 중…',
  reStatusUnreviewed: 'AI 초안 미확인',
  reStatusReviewed: '검수 완료',
  reGenerate: 'AI 요약 생성',
  // PW-2684 — AI 버튼 안 동작 낱말(앞의 «AI»는 버튼이 그린다). 화면 읽기 이름은 reGenerate 그대로.
  reGenerateAction: '요약 생성',
  reRegenerate: '요약 재생성',
  reReviewComplete: '1차 검수 완료',
  reGenerateLeaderOnly: 'AI 요약 생성은 조직장만 실행할 수 있습니다.',
  reReviewLeaderOnly: '검수 완료는 조직장만 처리할 수 있습니다',
  reGenFailed: 'AI 요약 생성에 실패했습니다. 다시 시도해 주세요.',
  reRetry: '재시도',
  reNewData: '새 데이터가 추가되었습니다. 재생성을 권장합니다.',
  rePeerFew: '동료 리뷰 데이터 부족({n}건): 요약의 정확도가 낮을 수 있습니다.',
  reAiSummary: 'AI 요약',
  reUnconfirmed: '미확인',
  reFinalGrade: '최종 등급',
  reAdjustedBadge: '캘리브레이션 조정됨',
  reSelfTitle: '셀프 리뷰 요약',
  rePeerTitle: '동료 리뷰 요약',
  // PW-2580 — 동료 AI 요약 위 이름 줄(기획 시안 eval-app.jsx ReportReview). {names} = 실명 작성자를 « · »로 이은 것
  rePeerNamedKicker: 'AI 종합 · 실명 작성자 {names} · 그 밖의 답은 이름 없이 종합',
  rePeerAnonKicker: '익명 종합 · 작성자 비공개',
  reManagerTitle: '매니저 평가 요약',
  /** [pivit-work PW-3253 · summary §8.3.B · §8.3.C ④⑤] 위원회에 공개한 항목의 답만 요약한다. */
  reManagerNoCommittee: '위원회에 공개한 하향 리뷰 답이 없어 코멘트 요약이 없습니다.',
  rePeerNoCommittee: '위원회에 공개한 동료 리뷰 답이 없어 요약이 없습니다.',
  reHiddenUntilRegen: '조직장이 요약을 다시 만들면 보입니다.',
  reCommitteeRegenManager: '위원회에 공개하지 않은 하향 리뷰 항목이 들어 있어 위원에게 보이지 않는 요약입니다. 재생성을 권장합니다.',
  reCommitteeRegenPeer: '위원회에 공개하지 않은 동료 리뷰 항목이 들어 있어 위원에게 보이지 않는 요약입니다. 재생성을 권장합니다.',
  reCommitteeRegenBoth: '위원회에 공개하지 않은 리뷰 항목이 들어 있어 위원에게 보이지 않는 요약입니다. 재생성을 권장합니다.',
  /** [pivit-work PW-3071 · summary §8.3·§8.4] 섹션 우상단 딥링크 — «매니저 평가 요약» → 하향 리뷰. */
  reOpenSource: '원본 보기',
  reCalibTitle: '캘리브레이션 결과',
  reManagerGrade: '매니저 부여 등급',
  reSelfEmpty: '아직 셀프 리뷰가 제출되지 않았습니다.',
  rePeerEmpty: '아직 동료 리뷰가 충분히 수집되지 않았습니다 ({n}건).',
  reManagerEmpty: '매니저 평가가 아직 제출되지 않았습니다.',
  reManagerConfidentialTitle: '위원회 전용: 구성원 비공개',
  reCalibEmpty: '캘리브레이션 진행 전입니다.',
  reCalibAdjusted: '조정 있음',
  reCalibOriginal: '원안 확정',
  reLoading: '불러오는 중…',
  reScore: '점수',
  // [PW-2021] 체크 문항에서 하나도 고르지 않은 답
  reNoneChecked: '고른 항목이 없습니다.',
  // [PW-2426] 상향 리뷰 칸 — 익명 항목 답 앞에 붙는 이름 대신 말(HR 정책 §5.12.3).
  cwDetailUpwardAnonAuthor: '팀원 (익명)',
  // PW-2580 3회차 — 관계만·익명 동료 답 앞 작성자 표시(실명은 이름)
  peerAuthorRoleOnly: '동료',
  peerAuthorAnon: '동료 (익명)',
  // report control
  reportNotGenerated: '리포트 미생성',
  reportGenerated: '검수 대기',
  reportPublished: '발송 완료',
  generate: '리포트 생성',
  publish: '발송',
  yes: '✓',
  no: '·',
  /* PW-1429 · 대시보드 정책 §16.2 — 퇴사 확정으로 결과에서 빠진 인원. {n} 은 사람 수 */
  archivedExcluded: '퇴사 확정 {n}명 제외',
  /* PW-2298 · 정책 §2-A — 조직장이 본인 결과를 받기 전이라 모든 숫자에서 본인 1명을 뺐을 때 */
  selfExcludedNotice: '본인 결과가 아직 발송되지 않아 집계에서 본인을 뺐습니다.',
  okrHiddenNotice: 'OKR 공개 범위 밖이라 볼 수 없는 {count}명은 평균 달성률에서 뺐습니다.',
  cwTrendPriorArchived: '이전 재직 구간 · 따로 보관 중',
  archivedNoticeTitle: '퇴사가 확정된 {n}명의 평가 결과는 따로 보관 중이라 이 화면에서 빠져 있습니다',
  archivedNoticeBody: '인원·등급 분포·비율·내보내기 파일이 모두 {n}명을 뺀 값이라, 처음 집계했을 때보다 인원이 적게 보일 수 있습니다.',
  archivedNoticeHr: '따로 보관한 기록은 어드민 › 구성원 설정의 퇴사자 상세 ‘따로 보관한 기록’에서 사유를 적고 파일로 받습니다.',
  // 대시보드 머리 판(headCard · dashboard-*.html dash:head) 사실 한 줄
  hcDates: '평가 기간',
  hcSent: '결과 발송 완료',
  hcTarget: '대상',
  hcArchived: '퇴직 처리 완료 {n}명 제외',
  hcDone: '제출 완료',
  // 탭 A 시안 배치(EvalDashSummaryTab)
  dashPrevCompare: '이전 사이클 비교',
  dashPrevMissing: '이전 사이클 데이터가 없습니다',
  dashColGrade: '등급',
  dashColDist: '분포',
  dashColCount: '인원',
  dashColNow: '이번',
  dashColPrev: '이전',
  dashColDelta: '변화',
  dashGuideAbove: '캘리브레이션 가이드라인({guide}%) 대비 +{delta}%p 높은 수준입니다.',
  dashGuideBelow: '캘리브레이션 가이드라인({guide}%) 대비 −{delta}%p 낮은 수준입니다.',
  dashGuideSame: '캘리브레이션 가이드라인({guide}%)과 같은 수준입니다.',
  // 탭 B~F 시안 배치(EvalDash*Tab) — 원본 dashboard-*.html 글 그대로
  dashRatioWord: '비율',
  dashVsWord: '대비',
  dashDeptOutlierLead: '이상치 경고: 캘리브레이션 재검토 권장',
  dashDeptOutlierLeadOff: '이상치 경고: 리더 등급 재검토 권장',
  dashLpCalibOff: '이 사이클은 캘리브레이션을 사용하지 않아 전후 비교가 없습니다. 위 리더별 등급 분포가 곧 최종 분포입니다.',
  dashCalibNarr: '조정 결과 설명',
  dashCalibDelegate:
    '구성원별 등급 변경·변경 사유·변경 로그는 캘리브레이션 워크스페이스에서 실명·이력 원본으로 확인합니다. 본 탭은 전사 분포·통계 관점만 제공하며, 개별 조정 내역을 중복 표시하지 않습니다.',
  dashRePrev: '이전 구성원',
  dashReNext: '다음 구성원',
  dashReSummary: '통합 요약',
  dashJumpLabel: '섹션 바로 가기',
  dashJumpJ1: '전사 서머리',
  dashJumpJ2: '리더 평가 패턴',
  dashJumpJ3: '9블록 + 승진 요청',
  dashJumpJ4: '필터/CSV',
  dashExecJ1: '전사 서머리',
  dashExecJ1Sub: '(등급분포·추세·역량/업적 비율·부서별)',
  dashExecJ2: '리더별 관대/엄격 평가 패턴 지표',
  dashExecJ2Card: '리더별 등급 분포 + 캘리브레이션 전후 조정',
  dashExecJ3: '승진/보상 9블록 매트릭스 + 승진 요청',
  dashNbRecommended: '대상',
  dashNbNotYet: '비대상',
  dashNbDeferred: '보류',
  dashNbCaption: 'X축: 보상 조정 필요 수준 | Y축: 승진 고려 여부 | 클릭 시 승진 요청 조회',
  dashCompLabel: '역량(How) 평균',
  dashWorkLabel: '업적(What) 평균',
  dashGapLow: '업적 대비 역량 평균이',
  dashGapHigh: '역량 대비 업적 평균이',
  dashPointWord: '점 낮음',
  dashGapTail: '조직 역량 개발 프로그램 검토 권장.',
  dashAiTitle: 'AI 조직 진단',
  dashAiCreate: 'AI 조직 진단 생성',
  dashAiNone: 'AI 조직 진단이 아직 없습니다.',
  dashDeptSortTitle: '부서별 상세 (클릭 정렬)',
  dashFilter: '필터',
  dashSortWord: '정렬',
  dashColTendency: '경향',
  dashColAdjusted: '조정 인원',
  dashLenientLead: '관대화 경향 리더',
  dashCompanyAvg: '전사 평균',
};

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}
/** PW-2684 — 처리된 어필은 앞 3건만, 나머지는 «이전 N건 더 보기». 세션이 이보다 많으면 이름 검색칸. */
const DECIDED_PREVIEW = 3;
const SESSION_SEARCH_MIN = 5;

export function fmt(str, vars) {
  return String(str).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
}
/**
 * 문구 안 `{slot}` 자리에 글자 대신 노드(강조 span 등)를 끼운다. 나머지 `{key}` 는 fmt 로 채운다.
 * 자리를 먼저 나눠 채우므로 값에 «{slot}» 글자가 들어 있어도 노드가 그 자리로 새지 않는다.
 * 문구에 자리가 없으면 노드를 끝에 붙인다 — 강조 숫자가 빠지지 않게.
 */
function fillAround(str, slot, vars, node) {
  const parts = String(str).split(`{${slot}}`);
  if (parts.length < 2) return <>{fmt(parts[0], vars)}{node}</>;
  return <>{fmt(parts[0], vars)}{node}{fmt(parts.slice(1).join(`{${slot}}`), vars)}</>;
}
/**
 * 이름 뒤 목적격 조사 — 끝소리로 「을」·「를」을 고른다(영문 이름도 읽는다, PW-1790).
 * 「{nameObj} 위원회에서 제외합니다」처럼 쓴다.
 */
function withObjectParticle(name) {
  return `${name}${pickParticle(name, '을(를)')}`;
}
/** §3.3② 위원 후보 검색 — 이름·부서·직책 부분일치(q 는 소문자로 다듬은 검색어). */
function committeeCandidateMatches(c, q) {
  return [c.name, c.dept, c.jobPosition].some((v) => String(v ?? '').toLowerCase().includes(q));
}
/** PW-1874 — 이 개수를 넘는 값 칸에만 이름 검색을 단다. 이하는 예전 화면 그대로다. */
const CHIP_SEARCH_MIN = 12;
/** PW-2716 — 고른 값이 이보다 많으면 칩 줄을 앞 N개 + «외 N개»로 접는다. */
const PICK_CHIP_MAX = 20;
/**
 * PW-1874 — 값 버튼 묶음(필터 칸·대상자·위원회 부서/직급). 회사마다 값 개수가 달라 200개도 온다.
 * 값이 적으면(12개 이하) 예전 버튼 묶음 그대로다 — 한 번에 누르는 버튼이 더 빠르고, 누를 때마다 자리를 옮기지 않는다.
 * PW-2716 — 값이 많으면 버튼을 다 깔지 않고 «고른 값 칩 + [○○ 고르기 · 60개 중 2개] 칸»으로 바꾼다
 * (60개 버튼이 들쭉날쭉 쌓여 160px 에서 잘리고 칸이 210px 를 차지했다 · 커트 11-11 시안 calib-chip-picker-search-demo (다)).
 * 고르는 규칙은 그대로다 — 같은 isOn·onToggle 을 쓴다.
 */
function ChipPicker({
  items,
  keyOf = (v) => v,
  textOf = (v) => v,
  isOn,
  renderChip,
  listClassName,
  searchLabel,
  L,
  testId,
  onToggle,
  onClear,
  pickName,
  tone = 'accent',
  countOf,
  people = false,
}) {
  if (items.length > CHIP_SEARCH_MIN && onToggle) {
    return (
      <ChipDropdown
        items={items}
        keyOf={keyOf}
        textOf={textOf}
        isOn={isOn}
        onToggle={onToggle}
        onClear={onClear}
        name={pickName ?? searchLabel}
        tone={tone}
        countOf={countOf}
        people={people}
        L={L}
        testId={testId}
      />
    );
  }
  return (
    <div data-testid={testId}>
      <div className={`${listClassName} evs-cw-chip-picker-list`}>
        {items.map((v) => (
          <Fragment key={keyOf(v)}>{renderChip(v, isOn(v))}</Fragment>
        ))}
      </div>
    </div>
  );
}
/**
 * PW-2716 — 값이 많은 칸. 닫혀 있으면 고른 값 칩(X 로 빼기)과 고르기 칸만 보인다 — 칸 높이가 값 개수와 상관없다.
 * 펼친 목록은 같은 평가 화면의 «선택» 드롭다운(EvalWizardChipPicker · .evc-pick-*) 값 그대로이고, 칸은 공용 고르기 칸
 * (SearchSelect 칸 모양)이다. 목록은 포털로 칸 밑에 띄운다 — 필터 창 본문 스크롤에 잘리지 않는다.
 * 창 밖을 누르거나 Esc 면 목록만 닫힌다(useDismissLayer — 맨 위 층만 닫는다).
 */
function ChipDropdown({ items, keyOf, textOf, isOn, onToggle, onClear, name, tone, countOf, people, L, testId }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const searchRef = useRef(null);
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  useDismissLayer(close, menuRef, wrapRef, open);
  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  const picked = items.filter((v) => isOn(v));
  const total = items.length;
  const q = query.trim().toLowerCase();
  const hit = (v) => !q || String(textOf(v) ?? '').toLowerCase().includes(q);
  const shownPicked = picked.filter(hit);
  const shownRest = items.filter((v) => !isOn(v) && hit(v));
  const chips = picked.slice(0, PICK_CHIP_MAX);
  const hidden = picked.length - chips.length;
  const nums = { total, count: picked.length };
  const countText = fmt(people ? L.cwPickCountPeople : L.cwPickCount, nums);

  const row = (v) => {
    const on = isOn(v);
    const n = countOf ? countOf(v) : null;
    return (
      <Button
        key={keyOf(v)}
        role="option"
        aria-selected={on}
        className={`evc-pick-item${on ? ' is-on' : ''}`}
        onClick={() => onToggle(v)}
        data-testid="evs-cw-pick-item"
      >
        <span className="evc-pick-box" aria-hidden="true">
          {on && <CheckGlyph size={11} />}
        </span>
        <span className="evc-pick-name" title={textOf(v)}>
          {textOf(v)}
        </span>
        {n != null && <span className="evs-cw-pick-n">{fmt(L.cwPickRowCount, { count: n })}</span>}
      </Button>
    );
  };

  return (
    <div className="evs-cw-pick" ref={wrapRef} data-testid={testId}>
      {picked.length > 0 && (
        <div className="evs-cw-pick-chips" data-testid="evs-cw-pick-chips">
          {chips.map((v) => (
            <Chip
              key={keyOf(v)}
              selected={tone !== 'red'}
              tone={tone === 'red' ? 'danger' : undefined}
              className="evs-cw-pick-chip"
              onRemove={() => onToggle(v)}
              removeLabel={fmt(L.cwPickRemove, { name: textOf(v) })}
              removeProps={{ 'data-testid': 'evs-cw-pick-chip-remove' }}
              data-testid="evs-cw-pick-chip"
            >
              <span title={textOf(v)}>{textOf(v)}</span>
            </Chip>
          ))}
          {hidden > 0 && (
            <Button
              className="evc-pick-more"
              aria-haspopup="listbox"
              onClick={() => setOpen(true)}
              data-testid="evs-cw-pick-more"
            >
              {fmt(people ? L.cwPickMorePeople : L.cwPickMore, { count: hidden })}
            </Button>
          )}
        </div>
      )}
      {/* 목록은 이 칸 폭에 맞춰 칸 밑에 뜬다 — 공용 Button 은 ref 를 넘기지 않아 감싼 칸을 잰다. */}
      <div ref={btnRef}>
      <Button
        className={`dp-input dp-select dp-search-select-trigger evs-cw-pick-trigger${open ? ' is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        data-testid="evs-cw-pick-trigger"
      >
        <span className="dp-search-select-value is-placeholder">{fmt(L.cwPickButton, { label: name })}</span>
        <span className="evs-cw-pick-count">{countText}</span>
        <span className="dp-search-select-chevron" aria-hidden="true">
          <ChevronDownGlyph size={16} />
        </span>
      </Button>
      </div>
      {open && (
        <AnchoredLayer
          anchorRef={btnRef}
          panelRef={menuRef}
          matchAnchorWidth
          maxHeight={360}
          className="evc-pick-menu evs-cw-pick-menu"
          data-testid="evs-cw-pick-menu"
        >
          <label className="evc-pick-search">
            <SearchGlyph size={16} aria-hidden="true" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={fmt(L.cwPickSearch, { label: name })}
              aria-label={fmt(L.cwPickSearch, { label: name })}
              data-testid="evs-cw-chip-search"
            />
          </label>
          <div className="evc-pick-list evs-cw-pick-list" role="listbox" aria-multiselectable="true" aria-label={name}>
            {shownPicked.length > 0 && (
              <>
                <div className="dp-search-select-group" role="presentation">
                  {fmt(L.cwPickGroupSelected, { count: picked.length })}
                </div>
                {shownPicked.map(row)}
              </>
            )}
            {shownRest.length > 0 && (
              <>
                <div className="dp-search-select-group" role="presentation">
                  {fmt(L.cwPickGroupAll, { count: total })}
                </div>
                {shownRest.map(row)}
              </>
            )}
            {q && shownPicked.length + shownRest.length === 0 && (
              <span className="evc-pick-empty" data-testid="evs-cw-chip-search-empty">
                {L.cwChipSearchEmpty}
              </span>
            )}
          </div>
          <div className="evc-pick-foot">
            <span data-testid="evs-cw-pick-foot-count">
              {fmt(people ? L.cwPickFootPeople : L.cwPickFoot, nums)}
            </span>
            {picked.length > 0 && onClear && (
              <Button className="evc-pick-more" onClick={onClear} data-testid="evs-cw-pick-clear">
                {L.cwPickClear}
              </Button>
            )}
          </div>
        </AnchoredLayer>
      )}
    </div>
  );
}
/** §3.2·§3.3 — 세션 범위 라벨(조직 / 레벨). 고르지 않은 축은 빼고, 둘 다 없으면 전체 조직. */
export function calibScopeLabel(scope, L) {
  const depts = Array.isArray(scope?.departments) ? scope.departments.filter(Boolean) : [];
  // PW-1687 — 옛 위원회의 직책 조건(`levels`)과 직급 조건(`jobLevels`)을 함께 보인다.
  const levels = [scope?.levels, scope?.jobLevels]
    .flatMap((v) => (Array.isArray(v) ? v : []))
    .filter(Boolean);
  const parts = [depts.length > 0 ? depts.join(', ') : L.cwScopeAll];
  if (levels.length > 0) parts.push(levels.join(', '));
  return parts.join(' · ');
}
/** 코멘트 시각 — `M/D HH:mm`(보는 사람 시간대). */
/**
 * 이의(어필) 상태 — 수용·반려만 결정된 것이다. 대기(pending)와 위원이 열어 본 재검토 중(reviewing)은
 * 인박스에 남는다(PW-1612). 옛 값 'open' 도 대기로 읽힌다.
 */
/**
 * pivit-work PW-3741 · spec-calibration §7.5.1 «옆 패널» — 등급 표 오른쪽에 어필 재검토 패널. 패널이 없으면 표를 감싸지 않는다
 * (세션 카드의 `is-split` 자식 선택자가 그대로 맞게).
 */
function CwAppealSplit({ panel, children }) {
  if (!panel) return children;
  return (
    <div className="evs-cw-appeal-split" data-testid="evs-cw-appeal-split">
      <div className="evs-cw-appeal-split-main">{children}</div>
      <aside className="evs-cw-appeal-panel" data-testid="evs-cw-appeal-panel">
        {panel}
      </aside>
    </div>
  );
}

/** PW-3741 §7.5.1 «결정 전 철회» — 철회된 구성원 이의는 대기 카드 · 세션 카드 건수에서 뺀다(패널은 «본인이 철회했습니다»로 남는다). */
function isObjectionWithdrawn(a) {
  return a.source === 'member_objection' && !!a.objection && (a.objection.status === 'withdrawn' || !!a.objection.withdrawnAt);
}

function isAppealDecided(status) {
  return status === 'accepted' || status === 'rejected';
}

/** pivit-work PW-2636 — 출처 딱지(매니저 어필 / 구성원 이의). 옛 서버(출처 없음)는 매니저 어필. */
function AppealSourceBadge({ source, L }) {
  const member = source === 'member_objection';
  return (
    <StatusBadge tone="neutral" className="evs-cw-appeal-badge is-source" data-testid="evs-cw-appeal-source">
      {member ? L.cwAppealSourceMember : L.cwAppealSourceManager}
    </StatusBadge>
  );
}

/** 이의를 올린 사람 글자 — 구성원 이의면 «피평가자 본인»(§7.5.5 · 2026-11-14). */
function appealRaiserText(a, L) {
  return a.source === 'member_objection' ? L.cwAppealMemberRaisedBy : a.raisedByName;
}

/** 결정된 어필 딱지 글자 — 구성원 이의의 반려 자리는 «거부»(§7.5.3 PW-2636 줄). */
function appealDecidedText(a, L) {
  if (a.status === 'accepted') return L.cwStatusAccepted;
  return a.source === 'member_objection' ? L.cwStatusObjectionRejected : L.cwStatusRejected;
}

function appealWaitingText(status, L, noDecider = false) {
  // pivit-work PW-3877 후속 — 위원장이 퇴사했는데 지금 아무도 정할 수 없는 건은 «접수»(서버 `noDecider` · 기획 화면 appeal-decider)
  if (noDecider && L.cwAppealNoDecider) return L.cwAppealNoDecider;
  return status === 'reviewing' ? L.cwAppealReviewing : L.cwAppealPending;
}

/** 문장 · 카드 안의 시각 — `12월 15일 14:04`. */
function fmtDateTime(iso) {
  return sentenceDay(iso, { time: true }) || String(iso);
}
/** 코멘트 · 변경 이력 줄의 시각 — `2026-12-15 14:04`. */
function recordDateTime(iso) {
  return recordDay(iso, { time: true }) || String(iso);
}
/** PW-1611 — 조견표 `fmtDate` 와 같은 시계(브라우저 로컬)로 날짜 칸 값을 만든다. */
function isoToDateKey(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}
/** 창 머리 딱지 — 제목 줄 line-height(38px)를 물려받아 42px 로 늘지 않게 디자이너 딱지 높이(약 22px)로. */
const MANAGE_BADGE_STYLE = { lineHeight: 1.5, alignSelf: 'center' };

export function fmtDate(iso) {
  return sentenceDay(iso) || String(iso);
}
/** 기다렸다 한 번 부르기 — 다시 시작하면 앞의 것은 버린다. 렌더 밖에서만 타이머를 만진다. */
function createDelayedCall(delay) {
  let timer = null;
  return {
    start(fn) {
      clearTimeout(timer);
      timer = setTimeout(fn, delay);
    },
    cancel() {
      clearTimeout(timer);
      timer = null;
    },
  };
}

/**
 * 답변 글을 이어 붙여 한 줄 요약으로 — 팝오버가 상자를 넘지 않게 자른다.
 * [PW-2021] 척도 점수(만점과 함께)·체크 답의 고른 이름도 글과 같이 싣는다 — 서술만 모으면 빈 칸으로 보였다.
 */
function answerSummary(answers, max = 140, L = DEFAULT_LABELS) {
  const text = (answers ?? [])
    .map((a) => answerLineText(a, { scoreLabel: L.reScore, noneLabel: L.reNoneChecked }))
    .filter(Boolean)
    .join(' · ');
  return text.length > max ? `${text.slice(0, max)}…` : text;
}

/**
 * 대상자 «OKR 달성률» 값 글 — 보는 사람이 그 팀원의 개인 OKR 을 공개 범위로 못 보면(`okrAchievementHidden`)
 * 값 자리에 «비공개»(PW-3289 · spec-calibration §4.5 «중» PW-3246 줄). 없음은 «—» — 둘이 같은 모습이면 안 된다.
 */
function okrPctText(row, L) {
  if (row.okrAchievementHidden) return L.cwOkrHidden;
  return row.okrAchievementPct == null ? '' : `${row.okrAchievementPct}%`;
}

/**
 * §10.G.4 행 호버 팝오버 — 셀프 요약 · 매니저 코멘트 요약 · 최종 OKR 달성률.
 * 상세는 소비처가 불러온다(`onPreviewCalibRow`). 오기 전에는 「불러오는 중」, 못 받으면 그렇다고 말한다.
 */
function CalibRowPreview({ row, detail, failed, L }) {
  const okr = fmt(L.cwHoverOkr, { pct: okrPctText(row, L) });
  return (
    <div className="evs-cw-preview" data-testid="evs-cw-row-preview">
      <div className="evs-cw-preview-name">{row.name}</div>
      {!detail ? (
        <div className="evs-cw-preview-body">{failed ? L.cwHoverFailed : L.cwHoverLoading}</div>
      ) : (
        <>
          <div className="evs-cw-preview-k">{L.cwHoverSelf}</div>
          <div className="evs-cw-preview-body">{answerSummary(detail.self?.answers, 140, L) || L.cwDetailEmpty}</div>
          <div className="evs-cw-preview-k">{L.cwHoverManager}</div>
          {leaderRoundsOf(detail.manager) ? (
            <div>
              <LeaderRoundsPreview rounds={leaderRoundsOf(detail.manager)} L={L} max={140} />
            </div>
          ) : (
            <div className="evs-cw-preview-body">{answerSummary(detail.manager?.answers, 140, L) || L.cwDetailEmpty}</div>
          )}
        </>
      )}
      <div className="evs-cw-preview-okr">{okr}</div>
    </div>
  );
}

/**
 * PW-1216 — 매니저의 비공개 칸(위원회 전용 코멘트·승진 고려·보상 메모) 줄들.
 * 서버가 보는 사람에게 안 보낸 칸은 키가 없다 — 키가 없거나 비어 있으면 그 줄을 그리지 않는다.
 * 그릴 줄이 하나도 없으면 null.
 */
function ManagerNoteLines({ note, L }) {
  if (!note) return null;
  const comment = note.confidentialComment?.trim();
  const compNote = note.compensationNote?.trim();
  const promoReason = note.promotionReason?.trim();
  const compStatus = note.compensationStatus ? L.cwCompStatus?.[note.compensationStatus] : null;
  const compReason = note.compensationReason?.trim();
  // 세 갈래로 쓴 의견은 하향 리뷰처럼 판정까지 보인다 — 옛 체크(`promotionReady`)로는 비대상·보류가 사라진다.
  const promoStatus = { recommended: L.nbYRecommended, not_yet: L.nbYNotYet, deferred: L.nbYDeferred }[note.promotionStatus];
  if (!comment && !note.promotionReady && !promoStatus && !promoReason && !compNote && !compStatus && !compReason && !note.compensationLocked)
    return null;
  return (
    <>
      {comment && (
        <div className="evs-cw-detail-body" data-testid="evs-mgr-confidential">
          <span className="evs-cw-committee-k">{L.cwConfidentialLabel}</span>
          {comment}
        </div>
      )}
      {promoStatus && (
        <div className="evs-cw-detail-body" data-testid="evs-mgr-promo-status">
          <span className="evs-cw-committee-k">{L.leaderRoundDetail?.promoStatusLabel}</span>
          {promoStatus}
        </div>
      )}
      {!promoStatus && note.promotionReady && (
        <div className="evs-cw-detail-body" data-testid="evs-mgr-promo-ready">
          <span className="evs-cw-committee-k">{L.cwPromoReadyLabel}</span>
          {L.cwPromoReadyYes}
        </div>
      )}
      {promoReason && (
        <div className="evs-cw-detail-body" data-testid="evs-mgr-promo-reason">
          <span className="evs-cw-committee-k">{L.cwPromoReasonLabel}</span>
          {promoReason}
        </div>
      )}
      {(compStatus || compReason) && (
        <div className="evs-cw-detail-body" data-testid="evs-mgr-comp-opinion">
          <span className="evs-cw-committee-k">{L.cwCompOpinionLabel}</span>
          {[compStatus, compReason].filter(Boolean).join(' · ')}
        </div>
      )}
      {compNote && (
        <div className="evs-cw-detail-body" data-testid="evs-mgr-comp-note">
          <span className="evs-cw-committee-k">{L.cwCompNoteLabel}</span>
          {compNote}
        </div>
      )}
      {/* 권한 없는 HR·위원 — 비우면 «값이 없다»로 읽힌다. 하향 리뷰 보상 잠금과 같은 줄 */}
      {note.compensationLocked && (
        <div className="evs-cw-detail-body evs-cw-comp-locked-box" data-testid="evs-mgr-comp-locked">
          <span className="evs-cw-committee-k">{L.cwCompOpinionLabel}</span>
          <LockIcon size={12} /> {L.cwCompOpinionLocked}
        </div>
      )}
    </>
  );
}

/** 원 금액 → «5,000만»(만 원 단위로 떨어질 때) · 아니면 «50,005,000» */
function compManWon(n) {
  if (typeof n !== 'number' || !Number.isFinite(n)) return '';
  return n % 10000 === 0
    ? `${(n / 10000).toLocaleString('ko-KR')}만`
    : n.toLocaleString('ko-KR');
}

/**
 * [PW-3576] 보상 부분의 «연봉 구간 위치» · «기준 인상률»(spec-calibration §4.5-A-8).
 * 서버가 보상을 보이는 사람에게만 `compBandPosition` · `compRaiseByGrade` 를 싣는다 — 없으면 그리지 않는다.
 * 기준 인상률은 지금 등급(조정했으면 조정 등급)을 따라 그 자리에서 바뀐다. 그 사람의 연봉 금액은 어디에도 없다.
 */
export function CompGuidelineLines({ row, raiseByGrade, L }) {
  if (!row?.compBandPosition || !raiseByGrade) return null;
  const gradeKey = row.calibratedGradeKey ?? row.currentGradeKey;
  const range = gradeKey ? raiseByGrade[gradeKey] : null;
  const hasAmounts =
    typeof row.compBandMin === 'number' && typeof row.compBandMax === 'number';
  const fill = (tpl, a, b) => tpl.replace('{min}', a).replace('{max}', b);
  return (
    <>
      <div className="evs-cw-detail-body" data-testid="evs-cw-comp-band">
        <span className="evs-cw-committee-k">{L.cwCompBandLabel}</span>
        {L.cwCompBandPos[row.compBandPosition] ?? L.cwCompBandPos.none}
        {hasAmounts
          ? ` ${fill(L.cwCompBandAmount, compManWon(row.compBandMin), compManWon(row.compBandMax))}`
          : ''}
      </div>
      <div className="evs-cw-detail-body" data-testid="evs-cw-comp-raise">
        <span className="evs-cw-committee-k">{L.cwCompRaiseLabel}</span>
        {range
          ? fill(L.cwCompRaiseRange, range.min.toFixed(1), range.max.toFixed(1))
          : L.cwCompRaiseNone}
      </div>
    </>
  );
}

/**
 * [PW-1466] 통합 요약 AI 요약 한 칸 (정책 §8.3). 검수 전(미확인)이면 노란 배경 — AI 결과는 확인 전까지
 * 노랑(기획 절대 규칙 3). 요약이 없으면 그리지 않는다 — 아래 원문이 그대로 보인다.
 */
/**
 * [PW-1847] 캘리브레이션 결과 탭 §7.D.2 「조정 결과 설명 텍스트 — AI 생성 종합 요약(조정 사유·주요 이슈·다음 사이클
 * 참고 사항)」. 개인 이름은 담지 않는다(§7.D.4). 못 불러오면 §7.D.5 인라인 에러 + 다시 시도.
 * `insight` 가 없거나 `none`(조정 없음)·`unavailable`(AI 를 쓸 수 없는 조직)이면 그리지 않는다 — 계산 요약 문장은 그대로 남는다.
 */
function CalibResultInsight({ L, insight, onRetry, onLoad, translate }) {
  // 아직 없으면(missing) 이 탭이 처음 그려질 때 한 번 만들게 알린다 — 다른 탭만 보는 사람 몫으로 AI 를 부르지 않는다.
  const status = insight?.status;
  useEffect(() => {
    if (status === 'missing') onLoad?.();
  }, [status, onLoad]);
  if (!insight || status === 'unavailable' || status === 'none') return null;
  if (status === 'selfPending') {
    return (
      <div className="evs-re-ai" data-testid="evs-cd-ai-self-pending">
        <p className="evs-re-ai-text">{L.cdAiSelfPending}</p>
      </div>
    );
  }
  if (status === 'loading' || status === 'missing') {
    return (
      <div className="evs-re-ai" data-testid="evs-cd-ai-loading">
        <p className="evs-re-ai-text">{L.cdAiLoading}</p>
      </div>
    );
  }
  if (status === 'failed') {
    return (
      <div className="evs-re-alert is-error" role="alert" data-testid="evs-cd-ai-failed">
        <span>{L.cdAiFailed}</span>
        {onRetry && (
          <button type="button" className="evc-btn is-ghost" onClick={onRetry} data-testid="evs-cd-ai-retry">{L.reRetry}</button>
        )}
      </div>
    );
  }
  const parts = [
    ['reasons', L.cdAiReasons],
    ['issues', L.cdAiIssues],
    ['nextCycle', L.cdAiNextCycle],
  ].filter(([k]) => insight[k]);
  if (parts.length === 0) return null;
  // pivit-work PW-4033 — 이 설명엔 머리 줄이 없어 [번역](`translate.action`)은 첫 칸 이름 줄 오른쪽 끝, 안내(`translate.notice`)는
  // 첫 칸 위에 선다. 주지 않으면 종전 그대로.
  return (
    <div data-testid="evs-cd-ai">
      {translate?.notice}
      {parts.map(([k, label], i) => (
        <div key={k} className="evs-re-ai" data-testid={`evs-cd-ai-${k}`}>
          <div className="evs-re-ai-k">
            {i === 0 && translate?.action ? (
              <Stack direction="row" gap="md" style={{ justifyContent: 'space-between' }}>
                <span>{label}</span>
                {translate.action}
              </Stack>
            ) : (
              label
            )}
          </div>
          <p className="evs-re-ai-text">{insight[k]}</p>
        </div>
      ))}
    </div>
  );
}

/**
 * [pivit-work PW-3253 · summary §8.3.B · §8.3.C ④⑤] AI 글 자리의 안내 — 규칙 전 요약이 위원에게 가려졌으면
 * «조직장이 요약을 다시 만들면 보입니다.», 위원회에 공개한 답이 없어 비운 칸이면 그 문구. 요약을 만든 뒤에만.
 */
function CommitteeSummaryNote({ summary, hidden, empty, emptyText, L, testId }) {
  if (!summary || summary.status === 'none') return null;
  const text = hidden ? L.reHiddenUntilRegen : empty ? emptyText : null;
  if (!text) return null;
  return <p className="evc-empty-sub" data-testid={testId} data-kind={hidden ? 'hidden' : 'empty'}>{text}</p>;
}

function AiSummaryText({ L, text, status, testId, kicker }) {
  if (!text) return null;
  return (
    <div className={`evs-re-ai${status === 'unreviewed' ? ' is-unreviewed' : ''}`} data-testid={testId}>
      <div className="evs-re-ai-k" data-testid={`${testId}-kicker`}>{kicker ?? L.reAiSummary}</div>
      <p className="evs-re-ai-text">{text}</p>
    </div>
  );
}

/**
 * [PW-1466] 통합 요약 상태·버튼·안내 (정책 §8.4~§8.6·§13).
 * 버튼은 조직장(`detail.canManageIntegratedSummary`)에게 켜고, HR 에게는 끈 채 «조직장만» 안내를 보인다.
 * 위원회 등 그 밖의 사람에게는 상태만 보인다.
 */
function IntegratedSummaryActions({ L, detail, status, statusLabel, failed, viewerIsHr, notice, onGenerate, onReview, translate }) {
  const s = detail.integratedSummary;
  const can = detail.canManageIntegratedSummary === true && !!onGenerate;
  const busy = status === 'generating';
  const exists = s && s.status !== 'none';
  const committeeRegen = {
    manager: L.reCommitteeRegenManager,
    peer: L.reCommitteeRegenPeer,
    both: L.reCommitteeRegenBoth,
  }[s?.regenForCommittee] ?? null;
  const tone = status === 'reviewed' ? 'success' : status === 'unreviewed' ? 'warning' : status === 'generating' ? 'warning' : null;
  return (
    <section className="evc-card evs-re-actions" data-testid="evs-re-actions">
      <div className="evs-re-actions-row">
        <StatusBadge tone={tone ?? undefined} className={`evs-re-status is-${status}`} data-testid="evs-re-status" data-status={status}>
          <span className={`evs-re-dot is-${status}`} aria-hidden />
          {statusLabel}
        </StatusBadge>
        {(can || viewerIsHr || translate?.action) && (
          <div className="evs-re-actions-btns">
            {translate?.action}
            {!(can || viewerIsHr) ? null : !exists ? (
              <Tooltip content={can ? '' : L.reGenerateLeaderOnly}>
                {/* PW-2684 — AI 가 도는 버튼은 디자이너 AI 버튼(1on1 «✦ AI 생성», MemberAiButton) 모양. 글자는 «AI» + 동작 낱말. */}
                <MemberAiButton
                  label={L.reGenerateAction}
                  ariaLabel={L.reGenerate}
                  disabled={!can || busy}
                  onClick={() => onGenerate(false)}
                  testId="evs-re-generate"
                />
              </Tooltip>
            ) : (
              <Tooltip content={can ? '' : L.reGenerateLeaderOnly}>
                <button type="button" className="evc-btn is-ghost" disabled={!can || busy} onClick={() => onGenerate(true)} data-testid="evs-re-regenerate">
                  <RefreshIcon size={14} /> {L.reRegenerate}
                </button>
              </Tooltip>
            )}
            {/* pivit-work PW-4033 — 번역문이 보이는 동안엔 [검수 완료]를 그리지 않는다(확인은 원문으로만 · §5.3.2) */}
            {(can || viewerIsHr) && exists && s.status !== 'reviewed' && !translate?.showing && (
              <Tooltip content={can && onReview ? '' : L.reReviewLeaderOnly}>
                <button type="button" className="evc-btn is-primary" disabled={!can || !onReview || busy} onClick={() => onReview?.()} data-testid="evs-re-review-complete">
                  {L.reReviewComplete}
                </button>
              </Tooltip>
            )}
          </div>
        )}
      </div>
      {!can && viewerIsHr && (
        <p className="evs-re-note" data-testid="evs-re-leader-only">{L.reGenerateLeaderOnly}</p>
      )}
      {notice}
      {failed && !busy && (
        <div className="evs-re-alert is-error" role="alert" data-testid="evs-re-gen-failed">
          <span>{L.reGenFailed}</span>
          {can && (
            <button type="button" className="evc-btn is-ghost" onClick={() => onGenerate(exists)} data-testid="evs-re-retry">{L.reRetry}</button>
          )}
        </div>
      )}
      {/* [pivit-work PW-3253 · summary §8.3.C ⑤] 규칙 전 요약이 위원에게 가려졌으면 조직장에게 재생성 권장 — «새 데이터» 안내와 함께 걸리면 이것 하나. */}
      {can && committeeRegen && !busy && (
        <div className="evs-re-alert" data-testid="evs-re-committee-regen" data-kind={s.regenForCommittee}>
          <span>{committeeRegen}</span>
          <Button className="evc-btn is-ghost" onClick={() => onGenerate(true)} data-testid="evs-re-committee-regen-regenerate">{L.reRegenerate}</Button>
        </div>
      )}
      {s?.newDataSinceGeneration && !busy && !(can && committeeRegen) && (
        <div className="evs-re-alert" data-testid="evs-re-new-data">
          <span>{L.reNewData}</span>
          {can && (
            <button type="button" className="evc-btn is-ghost" onClick={() => onGenerate(true)} data-testid="evs-re-new-data-regenerate">{L.reRegenerate}</button>
          )}
        </div>
      )}
      {can && !busy && (detail.peerReviewerCount ?? 0) < 3 && (
        <div className="evs-re-alert is-warn-line" data-testid="evs-re-peer-few"><AlertIcon size={14} />{fmt(L.rePeerFew, { n: detail.peerReviewerCount ?? 0 })}</div>
      )}
    </section>
  );
}

/**
 * 차수별로 나눠 그릴 하향 리뷰 — 하향 차수가 둘 이상일 때만(spec-calibration §20 「차수가 1인 사이클에서는
 * 이 절이 아무것도 바꾸지 않는다」). 차수 1 사이클도 평가자를 확정했으면 서버가 차수 1건을 싣는다 — 그때는 종전 한 덩어리.
 */
function leaderRoundsOf(manager) {
  const rounds = manager?.rounds;
  return rounds?.length > 1 ? rounds : null;
}

/**
 * [pivit-work PW-2784] 서버 `manager.concurrent`(«겸직 조직장» 칸마다 한 묶음)를 차수 묶음 모양으로 — 딱지만
 * `{k}차` 대신 «겸직 B팀». 주 소속 쪽 묶음 아래에 나란히 그린다(summary §8.3.C · spec-calibration §20.2). 없으면 null.
 */
function concurrentRoundsOf(manager, L) {
  const list = manager?.concurrent;
  if (!list?.length) return null;
  const R = L.leaderRoundDetail || {};
  return list.map((c) => ({
    ...c,
    round: 0,
    key: `concurrent-${c.unitId}`,
    skipped: false,
    badge: c.unitName ? fmt(R.concurrent, { unit: c.unitName }) : R.concurrentNoUnit,
  }));
}

/**
 * 답변 글 — 「·」로 잇지 않고 한 줄에 하나씩(PW-1882). 글이 하나도 없으면 `empty` 한 줄.
 * [PW-2021] 한 줄 = 한 답 — 척도 점수(만점과 함께)·체크 답의 고른 이름도 싣는다.
 */
function AnswerLines({ answers, empty, testId, L = DEFAULT_LABELS }) {
  // PW-2580 — 동료 답은 그 항목의 작성자 표기대로: 실명 이름 · 관계만 «동료» · 익명 «동료 (익명)».
  const texts = (answers ?? [])
    .map((a) => {
      const text = answerLineText(a, { scoreLabel: L.reScore, noneLabel: L.reNoneChecked });
      const who = peerAuthorLabel(a, L);
      return text && who ? `${who} · ${text}` : text;
    })
    .filter(Boolean);
  if (!texts.length) return <div className="evs-cw-detail-body">{empty}</div>;
  return (
    <ul className="evs-answer-lines" data-testid={testId}>
      {texts.map((text, i) => (
        <li key={i}>{text}</li>
      ))}
    </ul>
  );
}

/** 차수 묶음 안의 비공개 의견(위원회 전용) — 차수마다 나눠 보인다. 그릴 것이 없으면 null. */
function LeaderRoundNotes({ r, L, showCompensation, boxed = false }) {
  const R = L.leaderRoundDetail || {};
  const promoLabel = { recommended: L.nbYRecommended, not_yet: L.nbYNotYet, deferred: L.nbYDeferred };
  const promoStatus = r.promotionStatus ? promoLabel[r.promotionStatus] : null;
  // 보상은 통합 리뷰 요약에서만(§4.5-A-2 5번) — 캘리브레이션 펼친 칸은 아래 자기 보상 블록이 표 판정을 따른다.
  const comp = showCompensation
    ? {
        compensationStatus: r.compensationStatus,
        compensationReason: r.compensationReason,
        compensationNote: r.compensationNote,
        compensationLocked: r.compensationLocked,
      }
    : {};
  const hasComp = !!(
    comp.compensationStatus ||
    comp.compensationReason?.trim() ||
    comp.compensationNote?.trim() ||
    comp.compensationLocked
  );
  if (!r.confidentialComment?.trim() && !r.promotionReason?.trim() && !promoStatus && !hasComp) return null;
  return (
    <div data-testid="evs-leader-round-notes" className={boxed ? 'evs-cw-confidential-box' : undefined}>
      <div className="evs-cw-review-k">
        <LockIcon size={12} /> {R.confidentialTitle}
      </div>
      {promoStatus && (
        <div className="evs-cw-detail-body" data-testid="evs-leader-round-promo-status">
          <span className="evs-cw-committee-k">{R.promoStatusLabel}</span>
          {promoStatus}
        </div>
      )}
      <ManagerNoteLines
        note={{ confidentialComment: r.confidentialComment, promotionReason: r.promotionReason, ...comp }}
        L={L}
      />
    </div>
  );
}

/**
 * PW-2655 — 캘리브레이션 펼친 상세의 답 줄. 답마다 왼쪽에 평가지 항목 이름(줄이지 않음), 오른쪽에 답.
 * 점수는 둥근 «4/5» 딱지(매니저 대시보드 점수 딱지 값 · 판정 색 없이 회색). 평가지 항목 분류(성과·역량·성장)로 묶고
 * 묶음 사이에 가는 선, 줄 순서는 평가지 항목 순서(spec-calibration §4.5 끝 덧붙임 · David 11-09).
 * 같은 항목에 답이 여럿(동료·상향)이면 이름은 한 번, 답은 그 칸 안에 잇는다 — 같은 항목 안의 차례는 서버 순서
 * (상향은 실명 먼저 · PW-2426). 쓴 사람은 `authorOf` 가 앞에 붙인다(동료 실명 항목 PW-2580 · 상향 PW-2426).
 */
function QuestionAnswerList({ answers, empty, testId, L = DEFAULT_LABELS, authorOf = (a) => a.authorName }) {
  const rows = (answers ?? [])
    .map((a, i) => ({ a, i, score: answerScoreText(a), text: [checkedAnswerText(a, L.reNoneChecked), a.textAnswer].filter(Boolean).join(' · ') }))
    .filter((r) => r.score || r.text);
  if (!rows.length) return <div className="evs-cw-detail-body">{empty}</div>;
  const order = (a) => a.itemOrder ?? Number.MAX_SAFE_INTEGER;
  rows.sort((x, y) => order(x.a) - order(y.a) || x.i - y.i);
  const groups = [];
  for (const r of rows) {
    const gKey = categoryKind(r.a.itemCategory) ?? String(r.a.itemCategory ?? '');
    let g = groups.find((x) => x.key === gKey);
    if (!g) {
      g = {
        key: gKey,
        name: storedCategoryName(r.a.itemCategory) ?? L.cwCatNames?.[gKey] ?? '',
        items: [],
      };
      groups.push(g);
    }
    const iKey = r.a.templateItemId ?? r.a.itemLabel ?? `#${r.i}`;
    let it = g.items.find((x) => x.key === iKey);
    if (!it) {
      it = { key: iKey, label: r.a.itemLabel ?? '', rows: [] };
      g.items.push(it);
    }
    it.rows.push(r);
  }
  return (
    <div className="evs-qa" data-testid={testId}>
      {groups.map((g) => (
        <div className="evs-qa-group" key={g.key} data-testid="evs-qa-group">
          {g.name ? <div className="evs-qa-group-name">{g.name}</div> : null}
          {g.items.map((it) => (
            <div className="evs-qa-row" key={it.key} data-testid="evs-qa-row">
              <div className="evs-qa-q" data-testid="evs-qa-q">{it.label}</div>
              <ul className="evs-qa-a">
                {it.rows.map((r) => {
                  const who = authorOf(r.a);
                  return (
                    <li key={r.i}>
                      {who ? <span className="evs-qa-who">{who}</span> : null}
                      {r.score ? (
                        <span className="evs-qa-score" data-testid="evs-qa-score">{r.score}</span>
                      ) : null}
                      {r.text ? <span className="evs-qa-text">{r.a.ceoHiddenOriginal ? <LockGlyph size={12} aria-hidden style={{ verticalAlign: '-1px', marginRight: 'var(--spacing-xs)' }} data-testid="evs-ceo-lock" /> : null}{r.text}</span> : null}
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

/** 건너뛴 차수·아직 안 낸 차수는 한 줄. */
function LeaderRoundGap({ r, R, className = 'evs-cw-detail-body' }) {
  return (
    <div
      className={className}
      data-testid={r.skipped ? 'evs-leader-round-skipped' : 'evs-leader-round-pending'}
    >
      {r.badge
        ? fmt(R.concurrentPending, { badge: r.badge })
        : fmt(r.skipped ? R.skipped : R.pending, { k: r.round })}
    </div>
  );
}

/**
 * [PW-1594 · spec-calibration §20.2] 대상자 상세의 하향 리뷰를 차수 순으로 나눈다.
 * `rounds` 는 차수별 배정 사이클에서만 서버가 싣는다 — 없으면 소비처가 종전 한 덩어리를 그린다.
 *
 * [PW-1882] 한 차수 = 댓글 하나. 디자이너의 OKR 「KR 피드백」 댓글(2026-07-13, okr.css `.okr-krfb-*`)을
 * 따른다 — 사람 원 + 평가자 이름 + 차수 딱지(역할 딱지 모양), 오른쪽 끝에 제출 날짜 + 등급 딱지, 아래 답변.
 * 등급 딱지는 원본의 초록 하나가 아니라 이 화면의 등급 색(`gradeTone`)이다 — 초록이면 중간 등급도 최고처럼 보인다.
 * 답변 글씨는 원본 16px 대신 14px(상세 열이 좁다). 그 차수의 비공개 의견은 댓글 안에 둔다.
 * `grades` 는 위가 먼저인 등급 목록({ gradeKey }[]) — 모르면 딱지가 회색이다.
 */
function LeaderRoundsDetail({ rounds, L, grades, showCompensation = false, questionNames = false }) {
  const R = L.leaderRoundDetail || {};
  // [pivit-work PW-2784] «겸직 조직장» 묶음(round 0)은 차수 묶음 뒤에 — 들어온 순서를 지킨다.
  const rank = (r) => (r.round >= 1 ? r.round : Number.MAX_SAFE_INTEGER);
  const sorted = [...rounds].sort((a, b) => rank(a) - rank(b));
  return (
    <div className="evs-round-comments" data-testid="evs-leader-rounds">
      {sorted.map((r) => {
        const k = r.round;
        if (r.skipped || !r.submittedAt) return <LeaderRoundGap key={r.key ?? k} r={r} R={R} />;
        return (
          <div key={r.key ?? k} className="evs-round-comment" data-testid="evs-leader-round" data-round={k}>
            <div className="evs-round-comment-head" data-testid="evs-leader-round-head">
              <div className="evs-round-comment-author">
                <Avatar name={r.evaluatorName} size={24} className="evs-round-comment-avatar" />
                <span className="evs-round-comment-name">{r.evaluatorName || R.unknownEvaluator}</span>
                <StatusBadge
                  className={`okr-role-badge ${k === 1 ? 'is-blue' : 'is-gray'}`}
                  data-testid="evs-leader-round-badge"
                >
                  {r.badge ?? fmt(R.round, { k })}
                </StatusBadge>
              </div>
              <div className="evs-round-comment-meta">
                <span className="evs-round-comment-date" data-testid="evs-leader-round-date">
                  {fmt(R.submittedOn || '{date}', { date: fmtDate(r.submittedAt) })}
                </span>
                {r.gradeLabel && (
                  <StatusBadge
                    className={`evs-cw-badge tone-${gradeTone(r.gradeKey, grades)}`}
                    data-testid="evs-leader-round-grade"
                  >
                    {r.gradeLabel}
                  </StatusBadge>
                )}
              </div>
            </div>
            <div className="evs-round-comment-body">
              {/* PW-2655 — 캘리브레이션 펼친 상세는 답마다 질문 이름. 위원회에 공개된 답이 없어도 위원회 전용 코멘트가 있으면
                  작성자 줄과 그 상자만 보인다(§4.5-A-2 4번). 통합 요약은 종전 한 줄씩. */}
              {questionNames ? (
                r.answers?.length || !r.confidentialComment?.trim() ? (
                  <QuestionAnswerList answers={r.answers} empty={L.cwDetailEmpty} testId="evs-leader-round-answers" L={L} />
                ) : null
              ) : (
                <AnswerLines answers={r.answers} empty={L.cwDetailEmpty} testId="evs-leader-round-answers" L={L} />
              )}
              {/* [PW-2591 · spec-calibration §20.2 · R-13] 그 차수가 제출한 리더 코멘트 — 리포트 검수에서 고쳐도 그대로. */}
              {r.leaderComment?.trim() ? (
                <div data-testid="evs-leader-round-comment">
                  <div className="evs-cw-review-k">{R.leaderCommentTitle}</div>
                  <div className="evs-cw-detail-body">{r.leaderComment}</div>
                </div>
              ) : null}
              <LeaderRoundNotes r={r} L={L} showCompensation={showCompensation} boxed={questionNames} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * 행 호버 미리보기의 차수 묶음 — 작은 창이라 종전 모양(`{k}차 · 작성자 · 등급` + 140자로 자른 한 줄)을 지킨다
 * (PW-1882 「이번에 안 하는 것」). 비공개 의견은 그리지 않는다.
 * 글씨는 미리보기 창의 다른 줄(`evs-cw-preview-k`·`-body`)과 같다 — 상세용 클래스를 쓰면 어두운 창 배경에 묻혀 안 보였다.
 */
function LeaderRoundsPreview({ rounds, L, max = 140 }) {
  const R = L.leaderRoundDetail || {};
  const sorted = [...rounds].sort((a, b) => a.round - b.round);
  return (
    <div className="evs-cw-preview" data-testid="evs-leader-rounds">
      {sorted.map((r) => {
        const k = r.round;
        if (r.skipped || !r.submittedAt)
          return <LeaderRoundGap key={k} r={r} R={R} className="evs-cw-preview-body" />;
        const head = [fmt(R.round, { k }), r.evaluatorName || R.unknownEvaluator, r.gradeLabel]
          .filter(Boolean)
          .join(' · ');
        return (
          <div key={k} data-testid="evs-leader-round" data-round={k}>
            <div className="evs-cw-preview-k" data-testid="evs-leader-round-head">{head}</div>
            <div className="evs-cw-preview-body">{answerSummary(r.answers, max, L) || L.cwDetailEmpty}</div>
          </div>
        );
      })}
    </div>
  );
}

function mergeLabels(base, provided) {
  if (!provided) return base;
  const out = { ...base };
  for (const k of Object.keys(provided)) {
    if (isObj(provided[k])) out[k] = mergeLabels(base[k] || {}, provided[k]);
    else if (provided[k] !== undefined) out[k] = provided[k];
  }
  return out;
}

// §10.G 성과 추이 미니 선그래프 (eval_grade_history 스파크라인).
/** §4.5 행 상세 가운데의 정성 섹션 — 접고 펼 수 있는 머리. */
/** §4.5 «강점·성장 영역» — 셀프 · 매니저 · 동료 답 가운데 강점/보완으로 표시된 글. 펼친 상세와 비교 창(PW-3740)이 같이 쓴다. */
function cwTraitsOf(detail) {
  return [
    ...(detail?.self?.answers ?? []),
    ...(detail?.manager?.answers ?? []),
    ...(detail?.peer?.answers ?? []),
  ].filter((a) => a.growthType && a.textAnswer);
}
const DETAIL_SECTION_KEYS = ['self', 'manager', 'peer', 'upward', 'trait', 'committee'];
function DetailSectionHead({ open, onToggle, testId, children }) {
  return (
    <button
      type="button"
      className="evs-cw-card-title evs-cw-sec-toggle"
      aria-expanded={open}
      onClick={onToggle}
      data-testid={testId}
    >
      {/* PW-2655 — 칸마다 흰 카드의 제목(16 굵게) + 오른쪽 접기 꺾쇠. */}
      <span className="evs-cw-sec-title">{children}</span>
      {open ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}
    </button>
  );
}

/* PW-1429 · 대시보드 정책 §16.4 — 재입사한 사람의 이전 재직 구간 등급은 따로 보관돼 추이에 없다. 빈칸은
   «등급을 받은 적 없음»으로 읽히므로 그래프 아래에 그 사실을 한 줄 단다. */
function MiniSparkline({ archivedPrior = false, archivedLabel, ...rest }) {
  if (!archivedPrior) return <MiniSparklineChart {...rest} />;
  // [PW-3182 · 정책 §16.4] 점이 하나도 없으면 «이력 없음» 대신 보관 안내만 — 둘을 함께 적으면 «받은 적 없음»으로 읽힌다.
  if (!(rest.trend ?? []).some((t) => t && t.score != null)) {
    return (
      <span className="evs-cw-spark-cell">
        <span className="evs-cw-spark-archived" data-testid="evs-cw-spark-archived">{archivedLabel}</span>
      </span>
    );
  }
  return (
    <span className="evs-cw-spark-cell">
      <MiniSparklineChart {...rest} />
      <span className="evs-cw-spark-archived" data-testid="evs-cw-spark-archived">{archivedLabel}</span>
    </span>
  );
}

function MiniSparklineChart({ trend, domain, emptyLabel = '' }) {
  const scores = (trend ?? []).map((t) => (t == null ? null : t.score));
  const valid = scores.filter((s) => s != null);
  // [PW-3182 · arch-eval-cycle-data-model «평가 등급 이력»] 추이는 지금 사이클보다 앞선 확정 사이클 최근 N회다(지금 사이클은 없다).
  // 그 사람의 점이 하나도 없을 때만 「이력 없음」 — 하나면 선 없이 점만 그린다. 등급이 없는 사이클은 null 로 와 건너뛰고 잇는다.
  if (valid.length === 0) return <span className="evs-cw-spark-empty" data-testid="evs-cw-spark-empty">{emptyLabel}</span>;
  const min = domain?.min ?? 1;
  const max = Math.max(domain?.max ?? 3, min + 1);
  const W = 60;
  const H = 18;
  // [PW-3182] 양 끝 점이 svg 밖으로 반쪽 잘리지 않게 점 반지름만큼 안쪽에 둔다 — 점이 하나만 끝 칸에 서면 거의 안 보였다.
  const R = 2;
  const x = (i) => (scores.length > 1 ? R + (i / (scores.length - 1)) * (W - R * 2) : W / 2);
  const y = (v) => H - ((v - min) / (max - min)) * (H - 4) - 2;
  const firstIdx = scores.findIndex((v) => v != null);
  const d = scores
    .map((v, i) =>
      v == null ? null : `${i === firstIdx ? 'M' : 'L'} ${x(i).toFixed(1)} ${y(v).toFixed(1)}`,
    )
    .filter(Boolean)
    .join(' ');
  // TC-077/167 호버 툴팁 — 각 점(기간 레이블: 등급)과 전체 추이를 네이티브 SVG title 로 노출.
  // 정책 «호버 시 각 사이클 레이블·등급 툴팁» — 등급 이름(gradeLabel)이 없는 옛 응답이면 점수로.
  const pointText = (t, v) => (t?.cycleName ? `${t.cycleName}: ${t.gradeLabel ?? v}` : String(t?.gradeLabel ?? v));
  const summary = (trend ?? [])
    .filter((t) => t && t.score != null)
    .map((t) => pointText(t, t.score))
    .join('  ·  ');
  return (
    <svg
      width={W}
      height={H}
      className="evs-cw-spark"
      role="img"
      data-testid="evs-cw-spark"
    >
      <title>{summary}</title>
      <path d={d} className="evs-cw-spark-line" fill="none" />
      {scores.map((v, i) =>
        v == null ? null : (
          <circle key={i} cx={x(i)} cy={y(v)} r={R} className="evs-cw-spark-dot">
            <title>
              {pointText(trend[i], v)}
            </title>
          </circle>
        ),
      )}
    </svg>
  );
}

/**
 * [PW-1594 · spec-calibration §20.1] 「하향 등급」 칸의 딸린 배지 — 출처 차수(`2차`, 차수가 2 이상인 사이클만) ·
 * 위 차수 미제출(`3차 미제출 · 2차 등급`, warning) · 하향 없음(muted) · 원안 변경됨. `leaderGrade` 가 없는
 * 행(차수별 배정이 없는 옛 사이클)은 아무것도 그리지 않는다.
 */
function LeaderGradeMarks({ leaderGrade, multiRound, L }) {
  const m = leaderGradeMarks(leaderGrade);
  if (!m) return null;
  return (
    <>
      {m.none && (
        <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-leader-none">
          {L.cwLeaderGradeNone}
        </StatusBadge>
      )}
      {m.pending && (
        <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-leader-pending">
          {L.cwLeaderGradePending}
        </StatusBadge>
      )}
      {m.missing ? (
        <StatusBadge className="evc-status-badge tone-warn" data-testid="evs-cw-leader-missing">
          {fmt(L.cwLeaderGradeMissing, { higher: m.missing.higher, round: m.missing.round })}
        </StatusBadge>
      ) : (
        multiRound &&
        m.round != null && (
          <StatusBadge className="evc-type-badge" data-testid="evs-cw-leader-round">
            {fmt(L.cwLeaderGradeRound, { round: m.round })}
          </StatusBadge>
        )
      )}
      <OriginChangedBadge leaderGrade={leaderGrade} L={L} />
    </>
  );
}

/** 위원회가 조정한 뒤 늦게 낸 하향 등급으로 원안이 바뀌었다(spec-calibration §20.4 C2). */
function OriginChangedBadge({ leaderGrade, L }) {
  if (!leaderGradeMarks(leaderGrade)?.changed) return null;
  return (
    <StatusBadge className="evc-status-badge tone-info" data-testid="evs-cw-leader-changed">
      {L.cwLeaderGradeOriginChanged}
    </StatusBadge>
  );
}

// 등급 톤: 최상위=green, 최하위=red, 그 외=accent.
function gradeTone(gradeKey, orderedGrades) {
  if (!gradeKey || !orderedGrades?.length) return 'muted';
  const idx = orderedGrades.findIndex((g) => g.gradeKey === gradeKey);
  if (idx < 0) return 'muted';
  if (idx === 0) return 'green';
  if (idx === orderedGrades.length - 1) return 'red';
  return 'accent';
}

/**
 * PW-1047 ④ 위원회가 1차 등급을 바꿨는가, 바꿨다면 올렸나 내렸나. orderedGrades 는 위가 먼저다.
 * 바꾸지 않은 줄·등급을 모르는 줄은 null.
 */
/**
 * [PW-1120] 위원회가 조정한 등급 — 조정하지 않았으면 ''. 서버의 `adjusted` 와 같은 판정이다
 * (조정 등급이 있고 1차 등급과 다르다). 조정 안 한 줄의 `calibratedGradeKey` 는 1차 등급과 같다.
 */
function adjustedKey(row) {
  const to = row.calibratedGradeKey;
  return to && to !== row.currentGradeKey ? to : '';
}

function adjustDirection(row, orderedGrades) {
  const from = row.currentGradeKey;
  const to = row.calibratedGradeKey;
  if (!from || !to || from === to) return null;
  const fi = orderedGrades.findIndex((g) => g.gradeKey === from);
  const ti = orderedGrades.findIndex((g) => g.gradeKey === to);
  if (fi < 0 || ti < 0) return null;
  return ti < fi ? 'up' : 'down';
}

// TC-076/166 캘리 테이블 정렬 — 텍스트 컬럼은 로캘 비교, 등급 컬럼은 orderedGrades 순서.
/**
 * PW-520 정렬·필터 키 → 그 값을 보여 주는 선택 열. 회사가 그 열을 끄면 정렬은 기본 순서로
 * 돌아가고(§4.2-A-4), 필터 조건은 그대로 걸린 채 「표시 꺼진 열 조건 포함」을 알린다.
 */
/** §10.G.9 「모두 펼치기」가 한 번에 펼치는 최대 행 수. */
const EXPAND_ALL_MAX = 50;
/** §10.G.4 행 위에 머문 뒤 요약 팝오버가 뜨기까지(ms). */
const ROW_HOVER_DELAY = 500;
// 캘리 표 줄을 눌러 상세 창을 열 때(`cwDetailPresentation="modal"`) 건너뛰는 줄 안 조작들
const ROW_CONTROL_SELECTOR =
  'button, a, input, select, textarea, label, [role="button"], [role="combobox"], [role="listbox"], [role="option"], [role="menuitem"]';
const SORT_KEY_COLUMN = { job: 'job', team: 'team', leader: 'lead', hireDate: 'joined' };
const FILTER_KEY_COLUMN = { job: 'job', team: 'team', promo: 'promo' };

/** PW-519 보상 조정 코드 → 배지 색. 코드값을 화면에 그대로 내지 않는다(라벨은 L.cwCompStatus). */
const COMP_TONE = { urgent: 'red', moderate: 'accent', maintain: 'muted' };

/**
 * PW-1610 §4.2 「직급·레벨」 — 구성원 정보의 직위(사원~부장) + 직급(Junior~C-Level) 배지.
 * 서버가 직위·직급 칸을 주지 않던 옛 응답은 종전 값(`level`)을 그대로 쓴다.
 */
function hasRankFields(row) {
  return !!row && ('jobLevel' in row || 'jobRank' in row);
}
/** «같은 레벨끼리 비교» 축 — 표 위 「레벨 구성」이 이 값으로 센다. */
function levelKeyOf(row) {
  return (hasRankFields(row) ? row.jobLevel : row.level) || null;
}
/** 정렬 — 회사 직급 목록 순서, 목록에 없는 직급, 직급 없음 순. 같은 직급 안에서는 직위. */
function levelSortKey(row) {
  if (!hasRankFields(row)) return row.level ?? '';
  const order = String(row.jobLevelOrder ?? 999).padStart(3, '0');
  return `${order}|${row.jobLevel ?? '\uffff'}|${row.jobRank ?? ''}`;
}
function RankLevel({ row }) {
  if (!hasRankFields(row)) return row.level || '';
  if (!row.jobRank && !row.jobLevel) return '';
  return (
    <>
      {row.jobRank}
      {row.jobRank && row.jobLevel ? ' ' : null}
      {row.jobLevel ? (
        /* PW-2786 — 직급은 뜻 없는 분류라 회색 딱지(파랑은 «충족» 등급 칩과 섞였다). */
        <StatusBadge tone="neutral" className="evc-status-badge" data-testid="evs-cw-level-badge">
          {row.jobLevel}
        </StatusBadge>
      ) : null}
    </>
  );
}
/** 표 위 「레벨 구성」 — 직급별 인원(직급 순서대로, 비어 있는 사람은 맨 뒤 «미지정»). */
function levelComposition(rows) {
  const byKey = new Map();
  for (const r of rows) {
    const key = levelKeyOf(r);
    const cur = byKey.get(key) ?? { key, n: 0, order: r.jobLevelOrder ?? 999 };
    cur.n += 1;
    byKey.set(key, cur);
  }
  const entries = [...byKey.values()].sort(
    (a, b) =>
      (a.key == null) - (b.key == null) ||
      a.order - b.order ||
      String(a.key).localeCompare(String(b.key), 'ko'),
  );
  return { entries, mixed: entries.filter((e) => e.key != null).length > 1 };
}
function sortCalibRows(rows, sort, orderedGrades) {
  if (!sort?.key) return rows;
  const gradeRank = (key) => {
    const idx = orderedGrades.findIndex((g) => g.gradeKey === key);
    return idx < 0 ? Number.POSITIVE_INFINITY : idx;
  };
  const val = (row) => {
    switch (sort.key) {
      case 'name':
        return row.name ?? '';
      case 'job':
        return row.job ?? '';
      case 'team':
        return row.team ?? '';
      case 'level':
        return levelSortKey(row);
      case 'leader':
        return row.leaderName ?? '';
      case 'hireDate':
        return row.hireDate ?? '';
      // pivit-work PW-3753 — §4.2 9번 «현재 등급»(1차 매니저 등급 · 정렬 ✅)은 필터와 같이 1차 등급으로,
      // 10번 «위원회 조정 등급»(정렬 ✅)은 위원회 등급(조정하지 않았으면 1차 등급)으로 줄 세운다.
      case 'current':
        return gradeRank(row.currentGradeKey);
      case 'adjust':
        return gradeRank(row.calibratedGradeKey ?? row.currentGradeKey);
      default:
        return '';
    }
  };
  const dir = sort.dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return String(va).localeCompare(String(vb), 'ko') * dir;
  });
}

/** summary policy §9.F.2 부서별 분석 표 — 머리글 정렬 값. 값이 없는 칸은 늘 맨 뒤. */
function sortDeptStats(rows, sort) {
  if (!sort.key) return rows;
  const val = (d) => {
    if (sort.key === 'dept') return d.dept;
    if (sort.key === 'total') return d.total;
    if (sort.key === 'comp') return d.competencyAvg;
    if (sort.key === 'work') return d.workAchievementAvg;
    if (sort.key === 'achieve') return d.avgAchieve;
    return d.gradeCounts.find((g) => `grade:${g.gradeKey}` === sort.key)?.count ?? null;
  };
  const dir = sort.dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    if (va == null || vb == null) return va == null ? (vb == null ? 0 : 1) : -1;
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return String(va).localeCompare(String(vb), 'ko') * dir;
  });
}

/** 부서별 분석 표 머리글 한 칸 — 누르면 오름↔내림. `SortTh` 와 같은 화살표를 쓴다. */
function DeptSortHead({ sortKey, label, sort, onSort, className = 'evs-leader-num' }) {
  const active = sort.key === sortKey;
  return (
    <span
      role="columnheader"
      className={className}
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      <button
        type="button"
        className={`evs-j1-sort${active ? ' is-active' : ''}`}
        onClick={() =>
          onSort((prev) =>
            prev.key === sortKey
              ? { key: sortKey, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
              : { key: sortKey, dir: 'asc' },
          )
        }
        data-testid={`evs-j1-th-${sortKey}`}
      >
        {label}
        <span className="evs-cw-th-arrow">{active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</span>
      </button>
    </span>
  );
}

// TC-076/166 정렬 가능한 테이블 헤더 — 클릭 시 asc↔desc 토글, 현재 정렬 방향 표시.
/**
 * PW-2786 — 위원회 표의 직무·소속 팀은 이름 아래 작은 글 한 줄(«Backend · 백엔드»).
 * 표시 항목에서 끈 값과 빈 값은 빼고, 둘 다 없으면 줄을 두지 않는다(null).
 */
function nameSubLine(row, showJob, showTeam) {
  // 소속이 없는 사람의 team 은 페이지가 붙인 «미지정» 라벨이다(필터·정렬용) — 이 줄에는 넣지 않는다.
  const parts = [showJob && row.job, showTeam && !row.teamUnassigned && row.team].filter(Boolean);
  return parts.length ? parts.join(' · ') : null;
}

/** 정렬 낱말 하나 — 칸 머리 안의 단추. 누르면 오름 → 내림을 오간다. */
function sortToggle(prev, sortKey) {
  return prev.key === sortKey
    ? { key: sortKey, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
    : { key: sortKey, dir: 'asc' };
}

/**
 * PW-2786 — 이름 칸 머리: «이름» 아래 작은 «직무 · 소속 팀». 직무·소속 팀 칸을 이름 칸에 합친 뒤에도
 * 세 값 모두 머리에서 정렬한다(PW-2787 물음 3 — 정렬 자리를 함께 정함). 필터는 지금처럼 [필터] 창.
 */
function NameSortTh({ L, showJob, showTeam, sort, onSort }) {
  const keys = ['name', showJob && 'job', showTeam && 'team'].filter(Boolean);
  const activeKey = keys.includes(sort.key) ? sort.key : null;
  const word = (sortKey, label) => {
    const active = activeKey === sortKey;
    return (
      <Button
        className={`evs-cw-th-word${active ? ' is-active' : ''}`}
        aria-pressed={active}
        onClick={() => onSort((prev) => sortToggle(prev, sortKey))}
        data-testid={`evs-cw-th-${sortKey}`}
      >
        {label}
        <span className="evs-cw-th-arrow">{active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : ''}</span>
      </Button>
    );
  };
  const subs = [showJob && word('job', L.cwColJob), showTeam && word('team', L.cwColTeam)].filter(Boolean);
  return (
    <RosterTable.HeadCell
      className="evs-cw-th-name"
      aria-sort={activeKey ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
    >
      {word('name', L.cwColName)}
      {subs.length > 0 && (
        <div className="evs-cw-th-name-sub">
          {subs.map((el, i) => (
            <Fragment key={i}>
              {i > 0 && <span aria-hidden="true"> · </span>}
              {el}
            </Fragment>
          ))}
        </div>
      )}
    </RosterTable.HeadCell>
  );
}

function SortTh({ sortKey, label, sort, onSort, sub = null }) {
  const active = sort.key === sortKey;
  const arrow = active ? (sort.dir === 'asc' ? ' ▲' : ' ▼') : '';
  return (
    <RosterTable.HeadCell
      className={`evs-cw-th-sort${active ? ' is-active' : ''}`}
      aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
      onClick={() =>
        onSort((prev) =>
          prev.key === sortKey
            ? { key: sortKey, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
            : { key: sortKey, dir: 'asc' },
        )
      }
      data-testid={`evs-cw-th-${sortKey}`}
    >
      {label}
      <span className="evs-cw-th-arrow">{arrow}</span>
      {/* PW-3752 — 머리 아래 보조 줄(«위원장 결정»). 이름 칸 보조 줄과 같은 모양. */}
      {sub && <div className="evs-cw-th-name-sub">{sub}</div>}
    </RosterTable.HeadCell>
  );
}

// §4.1 실시간 등급 분포 바 — 유효등급(위원회조정 우선) 집계 + 권장비율 편차(±10%p).
// PW-1116 막대는 비율, 아래 칸은 인원 — 같은 비율을 두 번 싣지 않는다. 등급이 아직 없는 사람은
// 막대 끝 회색 빗금과 마지막 칸 「등급 없음 N」으로 센다. 안내문은 제목 줄 ⓘ 에 올렸을 때만.
/**
 * 쌓은 막대의 가이드라인 경계 점선 자리.
 * 앞에서부터 가이드라인이 이어지는 동안만 더한다(맨 끝 등급 뒤는 100% 라 긋지 않는다).
 *
 * PW-1034 — 조각 사이에 틈(--evs-gd-gap)이 있어 조각 길이의 합은 «막대 폭 − 틈 수 × 틈»이다.
 * 점선을 막대 폭의 누적 % 에 그으면 비율이 가이드라인과 같아도 틈 가운데에서 최대 틈 하나만큼 비켜나고,
 * 가이드라인이 한쪽으로 쏠리면(60·30·10%) 조각 위에 떨어진다. 그래서 점선도 조각과 같은 자(폭 − 틈)로 재고
 * 그 앞에 놓인 조각 수만큼 틈을 더한다. 경계가 조각 끝과 같으면(0.5%p 안) 그 틈 가운데에 긋는다.
 *
 * 위원회 막대(CalibDistributionBar)는 등급 조각 뒤에 «등급 없음» 회색 조각이 붙고 권장의 분모는 등급이 정해진
 * 사람이다(PW-2787). `tail` 에 회색 조각 무게(pct 와 같은 단위)를 주면 점선은 회색 조각을 뺀 앞부분 안에서 잰다.
 *
 * `inset` — 막대가 flex 틈 없이 조각 양쪽을 틈 절반씩 깎아 틈을 만들면(위원회 막대 · .evs-cw-dist-seg) 조각 경계가
 * 비율 % 에 그대로 놓인다. 그때 점선은 권장 % 그대로 — 조각 수와 상관없는 자라, 한 등급이 0명이 되어 조각이
 * 하나 줄어도 점선이 움직이지 않는다(PW-1034 11-19 되돌림: flex 틈이면 «폭 − 틈 수 × 틈» 자가 바뀌어 0.9~6.3px 움직였다).
 * @param {{ tail?: number, inset?: boolean }} [opts]
 * @returns {Array<{ at: number, left: string }>} at = 누적 가이드라인 %, left = CSS left 값
 */
export function gradeDistBounds(grades, { tail = 0, inset = false } = {}) {
  const graded = grades.filter((g) => g.count > 0 && g.pct > 0).map((g) => g.pct);
  const segs = tail > 0 ? [...graded, tail] : graded;
  const gradedTotal = graded.reduce((a, b) => a + b, 0);
  const total = segs.reduce((a, b) => a + b, 0);
  // 아무도 등급이 없는 빈 막대(대시보드)는 막대 폭 그대로 긋는다 — 위원회는 그때 부르지 않는다.
  const span = gradedTotal > 0 ? gradedTotal / total : 1;
  const gaps = Math.max(segs.length - 1, 0);
  const r = (x) => Math.round(x * 10000) / 10000;
  const left = (pct, gapsBefore) => (gaps === 0
    ? `${r(pct)}%`
    : `calc((100% - ${gaps} * var(--evs-gd-gap)) * ${r(pct / 100)} + ${gapsBefore} * var(--evs-gd-gap))`);
  const out = [];
  let acc = 0;
  for (let i = 0; i < grades.length - 1; i += 1) {
    if (grades[i].guidelinePct == null) break;
    acc += grades[i].guidelinePct;
    if (!(acc > 0 && acc < 100)) continue;
    const pos = acc * span;
    if (inset) { out.push({ at: acc, left: `${r(pos)}%` }); continue; }
    let cum = 0;
    let before = 0;
    let edge = null;
    for (let k = 0; k < graded.length - 1; k += 1) {
      const end = ((cum + segs[k]) / total) * 100;
      // «같은 비율»은 등급 비율(분모 = 등급이 정해진 사람)로 0.5%p 안 — 미제출이 많아도 판정 폭이 넓어지지 않게
      if (Math.abs(end / span - acc) < 0.5) { edge = { end, gapsBefore: k + 0.5 }; break; }
      if (end > pos) break;
      cum += segs[k];
      before = k + 1;
    }
    out.push({ at: acc, left: edge ? left(edge.end, edge.gapsBefore) : left(pos, before) });
  }
  return out;
}

/**
 * PW-2786 — 성과평가 대시보드의 등급 분포: 쌓은 막대 하나 + 그 아래 등급마다 칸 하나.
 * 막대는 리소스 쌓은 막대(.rsx-stackbar, stesslee b7eb7caa — 높이 12 · 조각 사이 10 · 모서리 4)에
 * 옅은 등급 색(200), 칸은 리소스 숫자 칸(.rsx-stat — 이름 위 · 큰 숫자 · 바탕 없음)을 따른다.
 * 가이드라인 경계는 앞 등급부터 가이드라인을 더해 간 자리에 점선. 등급이 늘어도 칸이 늘 뿐 꺾이지 않는다.
 *
 * @param {Array<{ gradeKey: string, label: string, count: number, pct: number, guidelinePct?: number|null, extra?: any }>} grades
 * @param {boolean} [showDeviation] 칸 맨 아래 «가이드라인보다 N%p 낮음» — 10%p 이상이면 빨간 글
 */
const GD_ALERT_PP = 10;
function GradeDistCells({ grades, L, showDeviation = false, testId }) {
  const n = grades.length;
  const tone = (i) => (i === 0 ? 'seg-top' : i === n - 1 ? 'seg-bottom' : 'seg-mid');
  const bounds = gradeDistBounds(grades);
  return (
    <div className="evs-gd" data-testid={testId}>
      <div
        className="evs-gd-bar"
        role="img"
        aria-label={grades.map((g) => `${g.label} ${fmt(L.gdCount, { n: g.count })} ${g.pct}%`).join(', ')}
      >
        {grades.map((g, i) => (g.count > 0 && g.pct > 0 ? (
          <span
            key={g.gradeKey}
            className={`evs-gd-seg ${tone(i)}`}
            style={{ flexGrow: g.pct }}
            data-testid="evs-gd-seg"
          />
        ) : null))}
        {bounds.map((b, i) => (
          <span key={`${i}-${b.at}`} className="evs-gd-bound" style={{ left: b.left }} data-at={b.at} aria-hidden data-testid="evs-gd-bound" />
        ))}
      </div>
      <div className="evs-gd-cells">
        {grades.map((g, i) => {
          const d = g.guidelinePct != null ? g.pct - g.guidelinePct : null;
          return (
            <div className="evs-gd-cell" key={g.gradeKey} data-testid="evs-gd-cell">
              <span className={`evs-gd-name ${tone(i)}`}>{g.label}</span>
              <span className="evs-gd-value">
                {fmt(L.gdCount, { n: g.count })}
                <small>{g.pct}%</small>
              </span>
              {g.guidelinePct != null && (
                <span className="evs-gd-guide">{fmt(L.gdGuide, { pct: g.guidelinePct })}</span>
              )}
              {showDeviation && d != null && (
                <span
                  className={`evs-gd-dev${Math.abs(d) >= GD_ALERT_PP ? ' is-off' : ''}`}
                  data-testid="evs-gd-dev"
                >
                  {d === 0 ? (
                    <>
                      <span className="evs-gd-dev-pre">{L.gdSamePrefix} </span>
                      {L.gdSame}
                    </>
                  ) : (
                    <>
                      <span className="evs-gd-dev-pre">{L.gdDevPrefix} </span>
                      {fmt(d > 0 ? L.gdOver : L.gdUnder, { delta: Math.abs(d) })}
                    </>
                  )}
                </span>
              )}
              {g.extra}
            </div>
          );
        })}
      </div>
    </div>
  );
}

const DIST_MIDDLE_HUES = {
  1: ['blue'],
  2: ['blue', 'orange'],
  3: ['sky', 'blue', 'orange'],
  4: ['sky', 'blue', 'indigo', 'orange'],
  5: ['sky', 'blue', 'indigo', 'purple', 'orange'],
};
const DIST_EXTRA_HUES = ['sky', 'blue', 'indigo', 'purple', 'orange'];

/** 분포 카드 전용 색 — 첫 등급 초록 · 끝 등급 빨강 · 가운데는 등급마다 다른 색. 표의 등급 배지(gradeTone)와는 따로 간다. */
function distributionHue(index, total) {
  if (total <= 1) return 'green';
  if (index === 0) return 'green';
  if (index === total - 1) return 'red';
  const middle = total - 2;
  const hues = DIST_MIDDLE_HUES[middle];
  return hues ? hues[index - 1] : DIST_EXTRA_HUES[(index - 1) % DIST_EXTRA_HUES.length];
}

/**
 * §4.1 등급 분포 · §4.5 레벨 구성 (PW-1928) — 테두리 상자 없이 머리 한 줄 + 높이 12 쌓은 막대 + 등급 칸.
 * 막대는 OKR 내 리소스의 쌓은 막대(.rsx-stackbar), 직급 경고 세모는 팀 스니핏 KR별 탭의 경고 세모를 따른다.
 * PW-2787(David 2026-11-14) — 칸은 대시보드 등급 칸(GradeDistCells)과 같은 모양, 인원·비율·권장·차이를 늘 보인다
 * (위원회는 화면 공유로 진행해 말풍선 숫자는 참석자가 못 본다 · PW-1929 의 «말풍선으로만»은 이 결정으로 바뀜).
 */
function CalibDistributionBar({ rows, orderedGrades, L, total = rows.length, filterActive = false, levelMix = null }) {
  const n = rows.length;
  const seg = orderedGrades.map((g, i) => ({
    ...g,
    hue: distributionHue(i, orderedGrades.length),
    count: rows.filter(
      (r) => (r.calibratedGradeKey ?? r.currentGradeKey) === g.gradeKey,
    ).length,
  }));
  // PW-2787 — 비율·권장 대비 차이의 분모는 등급이 정해진 사람(M). 미제출(N)은 머리 문구와 막대 끝 회색 조각으로만 센다
  // (미제출을 넣으면 모든 등급이 함께 내려가 «권장보다 적음»이 거짓으로 뜬다 · spec-calibration §4.1 PW-2787 덧붙임).
  const graded = seg.reduce((sum, g) => sum + g.count, 0);
  const noGrade = n - graded;
  const pct = (c) => (graded ? Math.round((c / graded) * 1000) / 10 : null);
  const levels = (levelMix?.entries ?? []).filter((e) => e.key != null);
  // 막대의 바깥 끝 조각 — 틈은 조각 양쪽을 깎아 만들므로(eval-cycle.css .evs-cw-dist-seg) 막대 끝 쪽은 깎지 않는다.
  const shown = [...seg.filter((g) => g.count > 0).map((g) => g.gradeKey), ...(noGrade > 0 ? ['__nograde'] : [])];
  const edgeClass = (key) =>
    `${key === shown[0] ? ' is-first' : ''}${key === shown[shown.length - 1] ? ' is-last' : ''}`;
  return (
    <div className="evs-cw-dist" data-testid="evs-cw-dist">
      <div className="evs-cw-dist-head">
        <span className="evs-cw-dist-title">{L.cwDistTitle} ·</span>
        <span className="evs-cw-dist-count" data-testid="evs-cw-dist-count">
          {filterActive ? fmt(L.cwDistFiltered, { n, total }) : fmt(L.cwDistAll, { n })}
        </span>
        {n > 0 && (
          <span className="evs-cw-dist-basis" data-testid="evs-cw-dist-basis">
            {'· '}
            {fmt(L.cwDistBasis, { m: graded })}
            {noGrade > 0 && <>{' · '}{fmt(L.cwDistBasisPending, { n: noGrade })}</>}
          </span>
        )}
        <Tooltip content={L.cwDistNote}>
          <span
            className="evs-cw-dist-info"
            aria-label={L.cwDistNote}
            role="img"
            tabIndex={0}
            data-testid="evs-cw-dist-info"
          >
            <InfoIcon size={16} />
          </span>
        </Tooltip>
        {/* §4.5 — 세션에 직급이 둘 이상 섞이면 경고. 직급을 아무도 안 적은 회사에서는 셀 것이 없어 띄우지 않는다. */}
        {levelMix?.mixed && (
          <Tooltip content={L.cwLevelMixWarn}>
            <span className="evs-cw-dist-levelwarn" tabIndex={0} data-testid="evs-cw-levelmix">
              <AlertIcon size={16} />
              {fmt(L.cwLevelMixShort, { n: levels.length })}
            </span>
          </Tooltip>
        )}
        {levels.length > 0 && (
          <span className="evs-cw-dist-levels" data-testid="evs-cw-levelmix-bar">
            {(levelMix?.entries ?? []).map((e, i) => (
              <Fragment key={e.key ?? '__none'}>
                {i > 0 ? ' · ' : ''}
                <span data-testid="evs-cw-levelmix-chip">
                  {fmt(L.cwLevelMixCount, { level: e.key ?? L.cwLevelUnassigned, n: e.n })}
                </span>
              </Fragment>
            ))}
          </span>
        )}
      </div>
      {n === 0 ? (
        <div className="evs-cw-dist-empty">{L.cwDistNoTargets}</div>
      ) : (
        <div className="evs-cw-dist-bar">
          {seg.map((g) =>
            g.count > 0 ? (
              <Tooltip
                key={g.gradeKey}
                content={fmt(L.cwDistSegTip, { label: g.label, n: g.count, pct: pct(g.count) })}
              >
                <div
                  className={`evs-cw-dist-seg hue-${g.hue}${edgeClass(g.gradeKey)}`}
                  style={{ flexGrow: g.count }}
                  data-testid="evs-cw-dist-seg"
                />
              </Tooltip>
            ) : null,
          )}
          {noGrade > 0 && (
            <Tooltip content={fmt(L.cwDistNoGradeBar, { n: noGrade })}>
              <div
                className={`evs-cw-dist-seg is-nograde${edgeClass('__nograde')}`}
                style={{ flexGrow: noGrade }}
                data-testid="evs-cw-dist-seg-nograde"
              />
            </Tooltip>
          )}
          {/* PW-1034 (09-25 (가)안 · 11-13 커트) — 대시보드 막대와 같은 권장 경계 점선. 회색 조각은 권장 분모 밖이라 그 앞에서 잰다. */}
          {(graded > 0
            ? gradeDistBounds(
              seg.map((g) => ({ count: g.count, pct: g.count, guidelinePct: g.recommendedPct ?? null })),
              { tail: noGrade, inset: true },
            )
            : []
          ).map((b, i) => (
            <span key={`${i}-${b.at}`} className="evs-gd-bound" style={{ left: b.left }} data-at={b.at} aria-hidden data-testid="evs-gd-bound" />
          ))}
        </div>
      )}
      {/* PW-2787 — 칩·빨간 알약 대신 등급마다 칸 하나(대시보드 등급 칸 .evs-gd-cell 과 같은 모양). 인원·비율·권장·차이를
          늘 보이고 ±10%p 이상 벗어난 칸만 차이 줄이 빨간 글자. 등급이 정해진 사람이 0명이면 비율·차이는 «—». */}
      <div className="evs-gd-cells" data-testid="evs-cw-dist-cells">
        {seg.map((g) => {
          const p = pct(g.count);
          const rec = g.recommendedPct;
          const delta = rec == null || p == null ? null : Math.round((p - rec) * 10) / 10;
          const off = delta != null && Math.abs(delta) >= 10;
          const gap = delta == null ? null : Math.round(Math.abs(delta));
          return (
            <div className="evs-gd-cell" key={g.gradeKey} data-testid="evs-cw-dist-cell">
              <span className={`evs-gd-name evs-cw-dist-name hue-${g.hue}`}>{g.label}</span>
              <span className="evs-gd-value">
                {fmt(L.gdCount, { n: g.count })}
                <small>{p == null ? '' : fmt(L.cwDistPct, { pct: p })}</small>
              </span>
              {rec != null && <span className="evs-gd-guide">{fmt(L.cwDistRec, { pct: rec })}</span>}
              {rec != null && (
                <span className={`evs-gd-dev${off ? ' is-off' : ''}`} data-testid="evs-cw-dist-dev">
                  {gap == null
                    ? ''
                    : gap === 0
                      ? L.cwDistSameRec
                      : fmt(delta > 0 ? L.cwDistOverRec : L.cwDistUnderRec, { p: gap })}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// §6.3 R4 대상자 선별 필터 — 클라이언트 rows 필터.
const EMPTY_CALIB_FILTER = {
  includeConds: {},
  includeOp: 'AND',
  excludeConds: {},
  excludeIds: [], // R4b 개인(멤버) 제외
  // §4.2 6·7번 — 입사일·최종 승급일 범위. { hireDate: { from, to }, promotedAt: { from, to } }, 값은 'YYYY-MM-DD' 또는 ''.
  ranges: {},
};
/** §4.2 범위 필터가 붙는 날짜 열. 둘 다 표의 「입사일/승급일」 한 칸(joined)이 보여 준다. */
const CALIB_RANGE_FIELDS = ['hireDate', 'promotedAt'];
function activeRangeKeys(ranges) {
  return CALIB_RANGE_FIELDS.filter((k) => ranges?.[k]?.from || ranges?.[k]?.to);
}
/** 날짜가 없는 사람(승급 이력 없음 등)은 범위를 건 순간 걸리지 않는다 — 「범위 안」이라고 말할 근거가 없다. */
function rangeHit(row, key, range) {
  const v = row[key];
  if (!v) return false;
  const d = String(v).slice(0, 10);
  if (range.from && d < range.from) return false;
  if (range.to && d > range.to) return false;
  return true;
}
// 행에서 필터 필드값 추출.
// pivit-work PW-3753(spec-calibration §6.3 PW-3753 표) — 등급으로 거르는 축은 둘이다.
// «현재 등급»(키 grade)은 1차 매니저 등급(하향 차수가 둘 이상이면 하향 등급 — 서버가 currentGrade 에 싣는다)이라
// 위원회가 조정해도 결과가 바뀌지 않는다. 키를 그대로 두어 저장된 프리셋도 고치지 않고 1차 등급으로 거른다.
// «위원회 조정 등급»(키 calibrated)은 조정한 사람(adjusted — 조정 등급이 있고 1차와 다름)만 걸린다.
// 두 축의 값은 그 사이클 등급 체계 전부다 — 아무도 조정하지 않았어도 칩이 선다.
// grade: { label: 열 머리글과 같은 이름, values: 등급 체계 라벨(위가 먼저) }
function calibFilterFields(rows, L, positionOrder, grade = {}) {
  const gradeValues = grade.values ?? [];
  const defs = [
    { key: 'team', label: L.cwColTeam, get: (r) => r.team },
    {
      key: 'grade',
      label: grade.label ?? L.cwColCurrent,
      get: (r) => r.currentGradeLabel ?? null,
      values: gradeValues,
    },
    {
      key: 'calibrated',
      label: L.cwFilterCalibrated,
      get: (r) => (r.adjusted ? r.calibratedGradeLabel ?? null : null),
      values: gradeValues,
    },
    {
      key: 'promo',
      label: L.cwColPromo,
      get: (r) =>
        r.promotionStatus === 'recommended' ? L.cwPromoRecommended : L.noneLabel,
    },
    { key: 'job', label: L.cwColJob, get: (r) => r.job || L.noneLabel },
    // §6.3 — 고용형태와 재직상태는 별개 축이다. 고용형태는 회사가 정한 라벨 그대로,
    // 재직상태는 코드값이라 라벨로 바꾼다(라벨이 없는 코드는 칩을 만들지 않는다 — 코드값을 화면에 내지 않는다).
    { key: 'empType', label: L.cwFilterEmploymentType, get: (r) => r.employmentType || null },
    {
      key: 'empStatus',
      label: L.cwFilterEmploymentStatus,
      get: (r) => (r.employmentStatus ? L.cwEmploymentStatusLabels?.[r.employmentStatus] ?? null : null),
    },
    // PW-1847 §6.2·§6.3 — 직급(Intern~C-Level)·직위(사원~부장)·직책·스쿼드·이전 등급. 값이 하나도 없는
    // 축(스쿼드를 안 쓰는 회사 등)은 칸을 세우지 않는다(optional). 스쿼드는 한 사람이 여럿일 수 있다.
    { key: 'jobLevel', label: L.cwFilterJobLevel, get: (r) => r.jobLevel || null, optional: true },
    { key: 'jobRank', label: L.cwFilterJobRank, get: (r) => r.jobRank || null, optional: true },
    { key: 'position', label: L.cwFilterJobPosition, get: (r) => r.level || null, optional: true },
    // PW-1851 §6.3 «역할» — 조직도에서 조직장이면 리더, 아니면 개인기여자(직책과 별개 축). 값을 안 싣는 앱
    // (isOrgUnitHead 없음)이면 칸을 세우지 않는다.
    {
      key: 'role',
      label: L.cwFilterRole,
      get: (r) =>
        typeof r.isOrgUnitHead === 'boolean'
          ? r.isOrgUnitHead ? L.cwRoleLeader : L.cwRoleIndividual
          : null,
      optional: true,
    },
    { key: 'squad', label: L.cwFilterSquad, get: (r) => r.squads ?? [], optional: true },
    { key: 'prevGrade', label: L.cwFilterPrevGrade, get: (r) => r.previousGradeLabel || null, optional: true },
    // PW-1374 §7.1 — 회사의 조직 층(예: 부문·본부·팀)마다 한 칸. 이름은 회사가 정한 층 이름 그대로다.
    // 사람의 조직 경로에 위 층이 들어 있으므로, 위 층을 고르면 그 아래 사람이 모두 걸린다.
    ...(L.cwFilterOrgLevels ? orgLevelFields(rows) : []),
  ];
  return defs
    .map((f) => {
      const values = [...new Set([...(f.values ?? []), ...rows.flatMap((r) => f.get(r)).filter(Boolean)])];
      return { ...f, values: hierarchyValueOrder(f.key, values, rows, positionOrder) };
    })
    .filter((f) => f.label && (!f.optional || f.values.length > 0));
}
/**
 * 직급 · 직책 칩은 높은 자리부터(pivit-work PW-3560 · field-options §4-4 ⑨). 직급은 행이 실은 회사 직급 순번
 * (`jobLevelOrder`, 클수록 높음)으로, 직책은 앱이 준 직책 순번 목록(`positionOrder`, 오름차순)으로 가른다.
 * 순번을 모르는 값은 뒤에 처음 나온 순서대로. 다른 축은 그대로.
 */
export function hierarchyValueOrder(key, values, rows, positionOrder) {
  if (key === 'position') return positionOrder?.length ? highestFirst(values, positionOrder) : values;
  if (key !== 'jobLevel') return values;
  const rank = new Map();
  for (const r of rows) {
    if (r.jobLevel && typeof r.jobLevelOrder === 'number' && !rank.has(r.jobLevel)) rank.set(r.jobLevel, r.jobLevelOrder);
  }
  const known = values.filter((v) => rank.has(v)).sort((a, b) => rank.get(b) - rank.get(a));
  return [...known, ...values.filter((v) => !rank.has(v))];
}
/** 행의 조직 경로(위 층 → 아래 층)에 나온 층을 처음 나온 깊이 순으로 한 칸씩. */
function orgLevelFields(rows) {
  const levels = new Map();
  for (const r of rows) {
    (r.orgPath ?? []).forEach((p, depth) => {
      if (p.levelId && p.levelName && !levels.has(p.levelId)) {
        levels.set(p.levelId, { name: p.levelName, depth });
      }
    });
  }
  return [...levels]
    .sort((a, b) => a[1].depth - b[1].depth)
    .map(([levelId, { name }]) => ({
      key: `org:${levelId}`,
      label: name,
      get: (r) => (r.orgPath ?? []).find((p) => p.levelId === levelId)?.unitName ?? null,
      optional: true,
    }));
}
/** 고른 값에 이 행이 걸리나 — 값이 여럿인 축(스쿼드)은 하나라도 걸리면 걸린다. */
function fieldHit(f, row, picked) {
  const v = f.get(row);
  return Array.isArray(v) ? v.some((x) => picked.includes(x)) : picked.includes(v);
}
function condsMatch(row, conds, fields, op, ranges) {
  const active = fields.filter((f) => conds[f.key]?.length);
  const rangeKeys = activeRangeKeys(ranges);
  if (active.length === 0 && rangeKeys.length === 0) return true;
  const hits = [
    ...active.map((f) => fieldHit(f, row, conds[f.key])),
    ...rangeKeys.map((k) => rangeHit(row, k, ranges[k])),
  ];
  return op === 'OR' ? hits.some(Boolean) : hits.every(Boolean);
}
function condsAny(row, conds, fields) {
  return fields.some(
    (f) => conds[f.key]?.length && fieldHit(f, row, conds[f.key]),
  );
}
function rowPassesCalibFilter(row, fs, fields) {
  if (!fs) return true;
  if (fs.excludeIds?.includes(row.memberId)) return false;
  if (condsAny(row, fs.excludeConds, fields)) return false;
  return condsMatch(row, fs.includeConds, fields, fs.includeOp, fs.ranges);
}
/** 제외(개인·제외 조건)에 걸려 빠진 사람인가 — 미리보기의 「제외 K」를 센다. */
function rowExcludedByCalibFilter(row, fs, fields) {
  return !!fs.excludeIds?.includes(row.memberId) || condsAny(row, fs.excludeConds, fields);
}
/** 필터 상태 → 화면에 보이는 행(필터 + 정렬). 표와 CSV 가 같은 함수를 써야 「화면에 보이는 것」이 파일이 된다. */
function calibVisibleRows(rows, fs, fields, sort, orderedGrades) {
  const filtered = isCalibFilterActive(fs)
    ? rows.filter((r) => rowPassesCalibFilter(r, fs, fields))
    : rows;
  return sortCalibRows(filtered, sort, orderedGrades);
}
/** 저장된 프리셋 조건 → 필터 상태. 옛 프리셋에는 ranges 가 없다. */
// PW-3479 — 예전 프리셋은 «승진 추천 아님»·«직무 없음»을 «—» 로 저장했다. 지금 칩 값(«없음» 라벨)으로 읽는다.
const legacyDashConds = (conds, noneLabel) =>
  Object.fromEntries(
    Object.entries(conds || {}).map(([k, vs]) => [
      k,
      (k === 'promo' || k === 'job') && Array.isArray(vs) ? vs.map((v) => (v === '—' ? noneLabel : v)) : vs,
    ]),
  );
function presetToCalibFilter(p, noneLabel = DEFAULT_LABELS.noneLabel) {
  return {
    includeConds: legacyDashConds(p.filterConditions?.includeConds ?? {}, noneLabel),
    includeOp: p.filterConditions?.includeOp ?? 'AND',
    excludeConds: legacyDashConds(p.filterConditions?.excludeConds ?? {}, noneLabel),
    excludeIds: p.filterConditions?.excludeIds ?? [],
    ranges: p.filterConditions?.ranges ?? {},
  };
}
function isCalibFilterActive(fs) {
  return (
    Object.keys(fs.includeConds || {}).length > 0 ||
    Object.keys(fs.excludeConds || {}).length > 0 ||
    (fs.excludeIds || []).length > 0 ||
    activeRangeKeys(fs.ranges).length > 0
  );
}

// TC-095/118 조회 기간 선택기 — 분기/반기/연간 세그먼트 + 시점 드롭다운 → cycleId 재조회.
const PERIOD_TYPE_KEYS = {
  quarter: 'periodQuarter',
  half: 'periodHalf',
  annual: 'periodAnnual',
};
/**
 * PW-2537 · spec-calibration §4.5-A-2 6번 — 9블록 오른쪽 칸 머리. 서버가 `nineBox.aside` 를 줄 때만 그린다.
 * `locked` = 보는 사람에게 보상 열람 권한이 없다(자물쇠) · `company_off` = 회사가 «보상 조정» 열을 껐다
 * (권한 문제가 아니라 자물쇠를 쓰지 않는다). 그 칸 사람의 보상 값은 서버가 싣지 않는다.
 */
function NineBoxAsideHead({ aside, L }) {
  if (aside.kind === 'company_off') {
    return <span className="evs-nb-xhead is-aside" data-testid="evs-nb-aside-head">{L.nbAsideCompanyOff}</span>;
  }
  return (
    <span className="evs-nb-xhead is-aside" data-testid="evs-nb-aside-head">
      <LockIcon size={12} /> {L.nbAsideLocked}
    </span>
  );
}
/** PW-1877 — 펼친 칸에 바로 보이는 이름 수. 넘는 사람은 「외 N명」으로 접힌다. */
const NINE_BOX_NAME_PREVIEW = 5;
/** PW-2691 — «외 N명» 작은 창 폭·목록 높이(커트 11-11 시안). */
const NINE_BOX_POP_WIDTH = 280;
/**
 * summary policy §9.F.4 9블록 한 칸 — 인원 수를 보이고, 누르면 이름 목록이 펼쳐진다.
 * 칸 안 이름을 그리는 법(누를 수 있는 버튼인지)은 부르는 쪽이 `renderName` 으로 정한다.
 * PW-1877 — 한 칸에 수백 명이 들어와도 칸(과 같은 줄의 다른 칸)이 끝없이 늘지 않게,
 * 앞 NINE_BOX_NAME_PREVIEW 명만 보이고 나머지는 「외 N명」으로 접는다.
 * PW-2691(커트 11-11 시안) — 「외 N명」을 누르면 칸 안이 아니라 칸 아래 작은 창(`NineBoxCellPop`)에 전원이 뜬다.
 * 칸 안에 검색칸·240px 목록을 펼치면 같은 줄 칸까지 빈 상자로 늘고, 좁은 칸에서 검색 안내가 잘렸다.
 */
function NineBoxCellBody({ members, L, renderName, onPick, title, testId }) {
  const [open, setOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const moreRef = useRef(null);
  if (members.length === 0) return <span className="evs-nb-empty-cell"></span>;
  const hidden = members.length - NINE_BOX_NAME_PREVIEW;
  const toggle = () => {
    setOpen((v) => !v);
    setShowAll(false);
  };
  return (
    <>
      <button
        type="button"
        className="evs-nb-count"
        aria-expanded={open}
        onClick={toggle}
        data-testid={testId}
      >
        {fmt(L.nbCount, { n: members.length })}
        {open ? <ChevronUpIcon size={12} /> : <ChevronDownIcon size={12} />}
      </button>
      {open && members.slice(0, NINE_BOX_NAME_PREVIEW).map(renderName)}
      {open && hidden > 0 && (
        <button
          type="button"
          ref={moreRef}
          className="evs-pr-showall evs-nb-more"
          aria-expanded={showAll}
          aria-haspopup="true"
          onClick={() => setShowAll((v) => !v)}
          data-testid={testId ? `${testId}-more` : undefined}
        >
          {fmt(L.nbMore, { n: hidden })}
        </button>
      )}
      {open && showAll && (
        <NineBoxCellPop
          members={members}
          L={L}
          title={title}
          anchorRef={moreRef}
          onPick={onPick}
          onClose={() => setShowAll(false)}
          testId={testId}
        />
      )}
    </>
  );
}

/** PW-3935 — 값(저장값 또는 이름)이 필드 옵션 목록의 몇 번째인가. 높낮이는 옵션 순서다(뒤가 높다 · §9.4.2). */
function levelOptionIndex(opts, v) {
  if (!opts || v == null || v === '') return -1;
  return opts.findIndex((o) => o.value === v || o.label === v);
}

/**
 * PW-3935 · §9.4.3 — «레벨 조정» 칸 안 글. 바꾼 칸만 줄마다 «{현재} → {조정}» + 승진/강등 딱지.
 * 두 칸을 쓰는 회사면 줄 앞에 칸 이름(직급 · 직위)을 붙인다.
 */
function CalibLevelChanges({ L, changes, withField }) {
  return changes.map((c) => (
    <span className="evs-cw-lvadj-chg" key={c.field} data-testid={`evs-cw-lvadj-chg-${c.field}`}>
      {withField && <span className="evs-cw-lvadj-k">{L.cwLevelFields?.[c.field] ?? ''}</span>}
      {c.from}
      <span className="evs-cw-arrow" aria-hidden="true"><ArrowRightIcon size={12} /></span>
      <span className="evs-cw-lvadj-to">{c.to}</span>
      {c.dir === 'up' && <span className="evs-cw-promo tone-green">{L.cwLevelUp}</span>}
      {c.dir === 'down' && <span className="evs-cw-promo evs-cw-lvadj-down">{L.cwLevelDown}</span>}
    </span>
  ));
}

/**
 * PW-3935 · §9.4.3 · 요약 정책 §10.G.12 — 위원장이 «레벨 조정» 칸을 누르면 칸 아래 붙는 작은 창.
 * 설정에 든 칸마다 셀렉트(맨 위 «조정 없음» · 필드 옵션 순서 · 지금 값 «(현재)» · 쓰지 않는 값은 못 고름),
 * 지금보다 낮은 값을 고르면 «강등 사유 (필수)» — 비면 [적용] 꺼짐. 지금 값이 빈 칸(E1)은 잠그고 이유를 단다.
 * 면은 같은 화면 9블록 칸 작은 창(.evs-nb-pop)과 같다. 바깥 누르기 · Esc 로 닫힌다(셀렉트 펼친 목록은 안쪽으로 본다).
 */
function CalibLevelPop({ L, row, view, anchorSelector, saving, onApply, onRetry, onClose }) {
  const panelRef = useRef(null);
  useDismissLayer(onClose, panelRef, [anchorSelector, '.dp-search-select-menu'], true);
  const rl = row.levelAdjust ?? {};
  const fields = view.fields ?? [];
  const empty = rl.emptyFields ?? [];
  const opts = view.options;
  const [draft, setDraft] = useState(() => Object.fromEntries(fields.map((f) => [f, rl.target?.[f] ?? ''])));
  const [reason, setReason] = useState(rl.reason ?? '');
  const [busy, setBusy] = useState(false);
  const dirOf = (f) => {
    if (!opts || empty.includes(f) || !draft[f]) return null;
    const a = levelOptionIndex(opts[f], row[f]);
    const b = levelOptionIndex(opts[f], draft[f]);
    if (a < 0 || b < 0 || a === b) return null;
    return b > a ? 'up' : 'down';
  };
  const down = fields.some((f) => dirOf(f) === 'down');
  const blocked = busy || saving || (down && !reason.trim());
  const apply = async () => {
    if (blocked) return;
    const body = {};
    for (const f of fields) if (!empty.includes(f)) body[f] = draft[f] || null;
    body.reason = reason.trim() || null;
    setBusy(true);
    let ok = false;
    try {
      ok = (await onApply(body)) === true;
    } finally {
      setBusy(false);
    }
    if (ok) onClose();
  };
  const title = fmt(L.cwLevelPopTitle, { name: row.name });
  return (
    <AnchoredLayer
      anchorSelector={anchorSelector}
      panelRef={panelRef}
      width={300}
      className="evs-nb-pop evs-cw-lvadj-pop"
      role="group"
      aria-label={title}
      data-testid="evs-cw-lvadj-pop"
    >
      <div className="evs-nb-pop-head">
        <span className="evs-nb-pop-title">{title}</span>
      </div>
      {!opts ? (
        <div className="evs-cw-lvadj-pop-error" role="alert" data-testid="evs-cw-lvadj-options-failed">
          <span className="evs-cw-lvadj-pop-error-text">{L.cwLevelOptionsFailed}</span>
          {onRetry && (
            <Button variant="secondary" size="sm" onClick={onRetry} data-testid="evs-cw-lvadj-options-retry">
              {L.cwLevelRetry}
            </Button>
          )}
        </div>
      ) : (
        <>
          {fields.map((f) => {
            const locked = empty.includes(f);
            const list = opts[f] ?? [];
            return (
              <FormField
                key={f}
                label={L.cwLevelFields?.[f] ?? ''}
                hint={locked ? L.cwLevelMissingHint : undefined}
                className="evs-cw-lvadj-field"
              >
                <Select
                  value={draft[f] ?? ''}
                  disabled={locked || busy}
                  onChange={(e) => setDraft({ ...draft, [f]: e.target.value })}
                  options={[
                    { value: '', label: L.cwLevelNoChange },
                    ...list.map((o) => {
                      const isCur = o.value === row[f] || o.label === row[f];
                      return {
                        value: o.value,
                        label: isCur ? `${o.label} ${L.cwLevelCurrent}` : o.label,
                        // 쓰지 않는 값은 못 고른다 — 이미 저장된 조정값이면 그대로 보이게 둔다.
                        disabled: o.active === false && o.value !== draft[f],
                      };
                    }),
                  ]}
                  data-testid={`evs-cw-lvadj-select-${f}`}
                />
              </FormField>
            );
          })}
          <FormField
            label={down ? L.cwLevelReasonRequired : L.cwLevelReasonOptional}
            className="evs-cw-lvadj-field"
          >
            <TextArea
              value={reason}
              rows={2}
              maxLength={500}
              disabled={busy}
              placeholder={down ? L.cwLevelReasonDownPlaceholder : L.cwLevelReasonHint}
              onChange={(e) => setReason(e.target.value)}
              data-testid="evs-cw-lvadj-reason"
            />
          </FormField>
        </>
      )}
      <div className="evs-cw-lvadj-pop-foot">
        <Button variant="secondary" size="sm" onClick={onClose} disabled={busy} data-testid="evs-cw-lvadj-cancel">
          {L.cwLevelCancel}
        </Button>
        {opts && (
          <Button
            variant="primary"
            size="sm"
            onClick={apply}
            pending={busy || saving}
            disabled={blocked}
            data-testid="evs-cw-lvadj-apply"
          >
            {L.cwLevelApply}
          </Button>
        )}
      </div>
    </AnchoredLayer>
  );
}

/**
 * PW-2691 — 9블록 한 칸의 전원 목록 작은 창. 칸 아래(모자라면 위)에 body 포털로 떠서 표 높이를 밀지 않는다.
 * 면·줄은 디자이너 사람 고르기 펼친 목록(timeline.css `.tl-emp-search-menu`·`-item`·`-title`, stesslee 005d80ab),
 * 검색칸은 같은 화면 승진 요청 목록과 같은 `SearchInput`. 바깥 누르기·Esc 로 닫힌다(`useDismissLayer`).
 * `onPick` 이 있으면 줄을 눌러 그 사람을 고르고 창을 닫는다(경영진 대시보드 — 오른쪽 승진 요청을 그 사람으로 거름).
 * 없으면 줄은 글만이다(캘리브레이션 워크스페이스 9블록 — 칸 안 이름도 누를 수 없는 글).
 */
function NineBoxCellPop({ members, L, title, anchorRef, onPick, onClose, testId }) {
  const [search, setSearch] = useState('');
  // 처음 열린 목록 높이를 붙들어 둔다 — 검색으로 줄이 줄어 창이 낮아지면 AnchoredLayer 가 다시 재며
  // 위↔아래로 건너뛰고, 아래로 옮긴 뒤엔 남은 자리만큼 목록이 줄어든 채 남았다(PW-2691 로컬 확인 17).
  const [listMinH, setListMinH] = useState(null);
  const panelRef = useRef(null);
  const listRef = useRef(null);
  useDismissLayer(onClose, panelRef, anchorRef, true);
  useLayoutEffect(() => {
    if (listRef.current) setListMinH(listRef.current.offsetHeight);
  }, []);
  const q = search.trim().toLowerCase();
  const listed = q ? members.filter((m) => committeeCandidateMatches(m, q)) : members;
  const tid = (s) => (testId ? `${testId}-${s}` : undefined);
  const rowBody = (m) => (
    <>
      <span className="evs-nb-pop-name">{m.name || m.memberId}</span>
      {m.dept && <span className="tl-emp-search-title evs-nb-pop-dept">{m.dept}</span>}
    </>
  );
  return (
    <AnchoredLayer
      anchorRef={anchorRef}
      panelRef={panelRef}
      width={NINE_BOX_POP_WIDTH}
      className="evs-nb-pop"
      role="group"
      aria-label={title}
      data-testid={tid('pop')}
    >
      <div className="evs-nb-pop-head">
        <span className="evs-nb-pop-title" data-testid={tid('pop-title')}>{title}</span>
        <span className="evs-nb-pop-count">{fmt(L.nbCount, { n: members.length })}</span>
      </div>
      <SearchInput
        className="dp-search evs-nb-pop-search"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        placeholder={L.nbSearch}
        aria-label={L.nbSearch}
        autoFocus
        data-testid={tid('search')}
      />
      <div
        className="evs-nb-pop-list"
        ref={listRef}
        style={listMinH ? { minHeight: listMinH } : undefined}
        data-testid={tid('list')}
      >
        {listed.length === 0 ? (
          <span className="evs-nb-pop-empty">{L.nbSearchEmpty}</span>
        ) : (
          listed.map((m) => (onPick ? (
            <button
              type="button"
              className="tl-emp-search-item"
              key={m.memberId}
              onClick={() => { onPick(m); onClose(); }}
            >
              {rowBody(m)}
            </button>
          ) : (
            <div className="evs-nb-pop-row" key={m.memberId}>{rowBody(m)}</div>
          )))
        )}
      </div>
    </AnchoredLayer>
  );
}

/**
 * PW-2691 — 승진 요청 목록. 대상자마다 1건까지라 대상자 수만큼 쌓인다(예시 60건이면 화면이 약 17,800px 로 늘었다).
 * 요약 정책 §9.F.4 «HR 조회 — 전체 승진 요청 목록 조회 (상태 필터 포함)»: 상태 칩(개수)·이름·부서·요청자 검색,
 * 한 줄 목록(이름 · 부서 · 요청자 · 상태 딱지)을 눌러 펼치고, 목록은 카드 안에서만 스크롤한다.
 * 순서는 먼저 볼 것부터 — 검토 대기 → 위원회 검토 중 → 작성 중 → 승인 → 반려(개발이 정함 · 커트 11-10 시안).
 * 9블록에서 이름을 누르면(selectedMemberId) 그 사람 요청만 펼쳐 보이고, [전체 목록 보기]로 돌아간다.
 * 누가 보이는지는 서버가 이미 걸러 보낸다(§9.F.4-A) — 여기서는 거르기·찾기만 한다.
 */
const PR_STATUS_ORDER = ['submitted', 'committee_review', 'draft', 'approved', 'rejected'];
function PromotionRequestList({ L, requests, selectedMemberId, onShowAll, statusMeta }) {
  const [status, setStatus] = useState('all');
  const [query, setQuery] = useState('');
  const [toggled, setToggled] = useState(() => new Set());
  const statusOf = (r) => (statusMeta[r.status] ? r.status : 'draft');
  const rank = (r) => PR_STATUS_ORDER.indexOf(statusOf(r));
  const sorted = [...requests].sort((a, b) => rank(a) - rank(b));
  const picked = selectedMemberId ? sorted.filter((r) => r.memberId === selectedMemberId) : null;
  const q = query.trim().toLowerCase();
  const shown = picked ?? sorted.filter((r) =>
    (status === 'all' || statusOf(r) === status)
    && (!q || [r.memberName, r.dept, r.requesterName].some((v) => String(v ?? '').toLowerCase().includes(q))));
  const chips = [
    { key: 'all', label: L.prFilterAll, n: requests.length },
    ...PR_STATUS_ORDER.map((k) => ({ key: k, label: statusMeta[k].label, n: sorted.filter((r) => statusOf(r) === k).length })),
  ];
  const toggle = (id) => setToggled((prev) => {
    const next = new Set(prev);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    return next;
  });
  return (
    <>
      <div className="evs-ov-head evs-pr-head">
        <h3 className="evc-card-name">{L.prTitle}</h3>
        {selectedMemberId ? (
          <Button className="evs-pr-showall" onClick={onShowAll}>{L.prShowAll}</Button>
        ) : requests.length > 0 && (
          <span className="evs-head-meta" data-testid="evs-pr-total">{fmt(L.prCount, { n: requests.length })}</span>
        )}
      </div>
      {requests.length === 0 || (picked && picked.length === 0) ? (
        <p className="evc-empty-sub">{L.prEmpty}</p>
      ) : (
        <>
          {!picked && (
            <div className="evs-pr-tools">
              <div className="evs-pr-chips" role="group" aria-label={L.prFilterLabel}>
                {chips.map((c) => (
                  <Chip key={c.key} selected={status === c.key} onClick={() => setStatus(c.key)} data-testid={`evs-pr-chip-${c.key}`}>
                    {c.label} <span className="evs-pr-chip-n">{c.n}</span>
                  </Chip>
                ))}
              </div>
              <SearchInput
                className="dp-search evs-pr-search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={L.prSearch}
                data-testid="evs-pr-search"
              />
            </div>
          )}
          {shown.length === 0 ? (
            <FilteredEmpty
              text={L.prFilterEmpty}
              clearLabel={L.clearFilters}
              onClear={() => {
                setStatus('all');
                setQuery('');
              }}
              testId="evs-pr-filter-empty"
            />
          ) : (
            <div className="evs-pr-list" data-testid="evs-pr-list">
              {shown.map((r) => {
                const meta = statusMeta[statusOf(r)];
                // 9블록에서 고른 사람은 펼친 채로 — 누르면 접힌다
                const open = picked ? !toggled.has(r.memberId) : toggled.has(r.memberId);
                const fields = [
                  { label: L.prF1, val: r.evalHistorySummary },
                  { label: L.prF2, val: r.reviewBackground },
                  { label: L.prF3, val: r.levelRoleExamples },
                  { label: L.prF4, val: r.additionalNotes },
                  // §9.F.4 위원회 검토 결과 — 의견이 있을 때만.
                  { label: L.prCommitteeNote, val: r.committeeNote },
                ].filter((f) => f.val);
                return (
                  <div className={`evs-pr-card${open ? ' is-open' : ''}`} key={r.memberId} data-testid="evs-pr-card">
                    <Button
                      className="evs-pr-card-head"
                      aria-expanded={open}
                      onClick={() => toggle(r.memberId)}
                      data-testid="evs-pr-row"
                    >
                      <span className="evs-leader-avatar">{(r.memberName || '?').slice(0, 1)}</span>
                      <span className="evs-pr-who">
                        <span className="evs-pr-name">{r.memberName || r.memberId}</span>
                        <span className="evs-pr-sub">{r.dept} · {L.prRequester}: {r.requesterName || r.requesterId}</span>
                      </span>
                      <StatusBadge className={`evs-lp-tag tone-${meta.tone}`}>{meta.label}</StatusBadge>
                      <span className="evs-pr-chev" aria-hidden>{open ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}</span>
                    </Button>
                    {open && fields.length > 0 && (
                      <div className="evs-pr-body">
                        {fields.map((f) => (
                          <div className="evs-pr-field" key={f.label}>
                            <div className="evs-pr-field-label">{f.label}</div>
                            <div className="evs-pr-field-val">{f.val}</div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </>
  );
}

function PeriodSelector({ periods, selectedCycleId, onChange, L }) {
  if (!periods || periods.length === 0) return null;
  const current = periods.find((p) => p.cycleId === selectedCycleId);
  const currentType = current?.type ?? periods[0].type;
  const typesPresent = ['quarter', 'half', 'annual'].filter((t) =>
    periods.some((p) => p.type === t),
  );
  const ofType = periods.filter((p) => p.type === currentType);
  return (
    <div className="evc-period evs-period" data-testid="evc-period">
      <span className="evc-period-label">{L.periodLabel}</span>
      <SegmentedControl
        ariaLabel={L.periodLabel}
        items={typesPresent.map((t) => ({
          value: t,
          label: L[PERIOD_TYPE_KEYS[t]],
          testId: `evc-period-type-${t}`,
        }))}
        value={currentType}
        onChange={(t) => {
          const latest = periods.filter((p) => p.type === t)[0];
          if (latest && latest.cycleId !== selectedCycleId) onChange?.(latest.cycleId);
        }}
      />
      <Select
        className="evc-period-select"
        value={selectedCycleId ?? ''}
        onChange={(e) => onChange?.(e.target.value)}
        data-testid="evc-period-select"
      >
        {ofType.map((p) => (
          <option key={p.cycleId} value={p.cycleId}>
            {p.name} ({spanText(p.start, p.end)})
          </option>
        ))}
      </Select>
    </div>
  );
}

/** 늦게 받는 명단 자리 — 받는 중은 막대, 못 받았으면 노란 한 줄 + [다시 시도](위원 관리 창과 같은 모양). */
function SummaryListPending({ L, state, onRetry, testId }) {
  if (state !== 'failed') return <SkeletonList count={5} height={40} data-testid={`${testId}-loading`} />;
  return (
    <div className="evx-notice is-warn" role="alert" data-testid={`${testId}-load-failed`}>
      <span>{L.cwManageLoadFailed}</span>
      <Button variant="secondary" size="sm" onClick={() => onRetry?.()} data-testid={`${testId}-load-retry`}>
        {L.cwManageRetry}
      </Button>
    </div>
  );
}

export default function EvalCycleSummaryCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  /** 회사 직책 순번 목록(저장 순번 오름차순) — 캘리브레이션 필터 «직책» 칩을 높은 직책부터 (pivit-work PW-3560). 안 주면 처음 나온 순서. */
  positionOrder,
  cycle,
  // TC-095/118 조회 기간 선택기(분기/반기/연간 → cycleId 재조회).
  periods = [],
  selectedCycleId = null,
  onPeriodChange,
  // 요약 정책 §1.1 빈 상태 — 고른 기간(사이클 하나)에 확정 데이터가 없다. 안내를 띄우고 탭을 모두 잠근다.
  // 「확정 데이터가 없다」의 판정은 부르는 쪽이 한다(PW-1742 ④).
  noPeriodData = false,
  totalParticipants = 0,
  selfSubmittedCount = 0,
  // [PW-2692] 정책 §4.A.2-A — 제출 완료(써야 할 리뷰가 모두 제출된) 대상자 수. 안 넘기면 옛 셈(셀프 제출)으로.
  completedCount,
  /** [PW-2692] 안 낸 리뷰 수(R · 정책 v2.24 §4.A.2-A) — 끝난 평가 칸 글을 가른다. 없으면 리마인드 받을 사람 수로 */
  unsubmittedReviewCount,
  gradedCount = 0,
  gradeDistribution = [],
  excellentCount = 0,
  excellentPct = 0,
  excellentGuidelinePct = null,
  avgGradeScore = 0,
  avgGradeLabel = null,
  maxGradeScore = 0,
  previousCycle = null,
  nonSubmitters = [],
  /**
   * 명단을 화면을 열 때 받는 호출부용(회사가 커지면 요약 한 번에 전원을 싣지 못한다). 안 주면 종전과 같다.
   * `nonSubmitterCount` — 명단을 받기 전 «리마인드 받을 사람» 수. `nonSubmittersState` · `peopleState` — 'loading' | 'failed' | null
   * (`peopleState` 는 `integrated` · `nineBox.cells` · `scopeRoster` 를 함께 말한다). 'loading' 은 막대, 'failed' 는 노란 한 줄 + [다시 시도].
   * `onNeedNonSubmitters` · `onNeedPeople` — 그 명단이 보이는 탭 · 창이 열릴 때와 [다시 시도]에 부른다.
   */
  nonSubmitterCount,
  nonSubmittersState = null,
  onNeedNonSubmitters,
  peopleState = null,
  onNeedPeople,
  leaderStats = [],
  leaderPatterns = [],
  deptStats = [],
  deptOutliers = [],
  /**
   * 2026-12-09 «팀 100개 이상 기준» — 부서 표의 조직 깊이 고르기(«본부 12 · 팀 112»). `[{ value, label }]` 가 둘 이상이면
   * 부서별 분석 탭 · 경영진 대시보드 부서 표 머리에 고르기 칸이 선다. 고르면 `onDeptLevelChange(value)` — 호출부가 그 깊이의
   * `deptStats` · `deptOutliers` 를 다시 넘긴다. 안 주면 지금과 같다(고르기 칸 없음).
   */
  deptLevels = null,
  deptLevel,
  onDeptLevelChange,
  calibResult = null,
  /**
   * [PW-1847] §7.D.2 AI 종합 설명 — { status: 'none'|'missing'|'loading'|'ready'|'failed'|'unavailable', reasons, issues, nextCycle }.
   * 'missing' 이면 결과 탭이 그려질 때 `onLoadCalibResultInsight` 를 한 번 부른다. 실패 후 [재시도]도 같은 콜백이다.
   */
  calibResultInsight = null,
  onLoadCalibResultInsight,
  /**
   * `{ action, notice }` — 조정 결과 설명의 [번역] (pivit-work PW-4033 · spec-eval-cycle §5.3.2). `action` 은 첫 칸 이름 줄
   * 오른쪽 끝(설명에 머리 줄이 없다), `notice` 는 설명 바로 위. 번역문은 호출부가 `calibResultInsight` 글을 바꿔 넘긴다.
   * 주지 않으면 종전 그대로다.
   */
  calibResultInsightTranslate = null,
  /**
   * PW-486 — 이 사이클이 캘리브레이션 단계를 쓰는가. 기본 `true` 라 켠 사이클은 종전과
   * 동일하게 그려진다. 판정과 「값이 없으면 켠 것」 규칙은 호출부가 가진다.
   * 진행 중 껐지만 조정 이력이 남은 사이클은 호출부가 `true` 로 넘기고
   * `calibrationReleased` 로 해제 사실만 알린다 — 실제로 일어난 조정을 없던 일로 만들지
   * 않기 위해서다.
   */
  calibrationEnabled = true,
  /** 진행 중 해제됐고 조정 이력이 남아 있다 — 켠 것과 같이 그리되 안내 띠를 얹는다. */
  calibrationReleased = false,
  /** 끈 사이클 안내 카드의 «사이클 설정 열기» — HR 권한자에게만 넘어온다. */
  onOpenCycleSettings,
  nineBox = null,
  promotionRequests = [],
  filterPresets = [],
  execSummary = null,
  integrated = [],
  calibSessions = [],
  calibTable = null,
  /**
   * [PW-1594 · spec-calibration §20.1] 사이클의 하향 차수 N(`reviewSequence.leaderRounds`). 2 이상이면 「현재등급」
   * 머리를 「하향 등급」으로 쓰고 칸에 출처 차수 배지를 붙인다. 행의 `leaderGrade` 가 더 높은 차수를 말하면 그것을 따른다.
   */
  leaderRounds = 1,
  calibTableLoading = false,
  /**
   * 2026-12-09 시안(design-agent calibration-workspace.html «list») — `'split'` 이면 세션 목록(왼쪽 넓게)과
   * 어필 인박스(오른쪽)를 두 칸 나란히 둔다. 안 주면(`'stack'`) 인박스 → 세션 세로 쌓기 그대로다.
   */
  cwLandingLayout = 'stack',
  /**
   * 2026-12-09 시안(calibration-workspace.html session-*) — `'split'` 이면 세션을 연 화면을 제목 줄 아래
   * «등급 분포 카드 | 위원회 승진 마킹 카드(확정 버튼)» 두 칸 + 필터·프리셋 칩·모두 펼치기 줄 + 표로 나눈다.
   * 안 주면(`'card'`) 흰 카드 하나에 세 구역 그대로다.
   */
  cwSessionLayout = 'card',
  /**
   * 2026-12-09 사용자 요청 «열기 버튼 클릭 시 연결되는 페이지를 풀 모달로» — `'modal'` 이면 세션을 열어도 목록은 그대로 두고
   * 세션 화면을 화면을 덮는 가운데 창(리포트 보기 창과 같은 크기)으로 띄운다. 닫기 X · Esc · 막 누르기는 `onSelectCalibSession(null)`.
   * 안 주면(`'inline'`) 종전처럼 목록 자리에 세션을 바꿔 그리고 위에 «‹ 목록» 글자를 둔다.
   */
  cwSessionPresentation = 'inline',
  /**
   * 2026-12-09 — 어필 인박스 [재검토]가 여는 «어필 1인 재검토» 화면도 `'modal'` 이면 같은 큰 가운데 창으로 띄운다
   * (닫기 X · Esc · 막 누르기는 `onSelectAppeal(null)`). 안 주면(`'inline'`) 종전처럼 인박스 자리에 바꿔 그리고 «어필 목록» 버튼을 둔다.
   */
  cwAppealPresentation = 'inline',
  /**
   * pivit-work PW-3741 · spec-calibration §7.5.1 — `'session'` 이면 조견표 위 어필 인박스를 걷고, 세션 카드에 «어필 N건»,
   * 세션 안 등급 표 위에 대기 어필 카드 묶음, 카드를 누르면 표를 그대로 둔 채 오른쪽 옆 패널(폭 420)에서 재검토한다.
   * 안 주면(`'inbox'`) 종전 인박스 + 재검토 화면(`cwAppealPresentation`) 그대로다.
   */
  cwAppealPlacement = 'inbox',
  /**
   * 2026-12-09 사용자 요청 «아코디언으로 펼쳐지는 게 따로 논다 — + 버튼을 지우고 줄 전체를 눌러 그 위에 모달로».
   * `'modal'` 이면 줄 끝 [+]/[−] 열과 «모두 펼치기 · 모두 접기»를 그리지 않고, 줄의 빈 자리(조정 고르기 · 가/부 같은 조작 밖)를
   * 누르거나 줄에서 Enter 를 치면 그 대상자 정보 상자(§4.5)를 가운데 창으로 띄운다. 한 번에 한 명 — 열 때
   * `onExpandCalibRows([memberId])` · `onSelectMember(memberId)`, 닫을 때(X · Esc · 막) `onExpandCalibRows([])`.
   * 안 주면(`'inline'`) 종전처럼 줄 아래로 펼친다.
   */
  cwDetailPresentation = 'inline',
  selectedCalibSessionId = null,
  onSelectCalibSession,
  onAdjustGrade,
  /* PW-3362 — 등급 조정 저장 응답을 기다리는 줄의 memberId. 그 줄 조정 칸 옆에서 돈다(칸은 흐리게 하지 않는다).
     기다리는 동안 또 고른 값은 호출부가 보내지 않는다 — 보내면 낙관적으로 바꾼 값을 «이전 값»으로 보내 409 가 난다. */
  calibAdjustingIds = [],
  /** PW-3691 · §10.G.11 — 위원 의견 고르기(`memberId`, 등급 또는 null) · 저장을 기다리는 줄. */
  onPickOpinion,
  opinionPendingIds = [],
  /** 의견만 못 읽었을 때 «다시 시도» — 표를 다시 읽는다. */
  onRetryOpinions,
  /**
   * PW-3752 · spec-calibration §7.6.1 — 위원장 · 인사 담당자의 «변경 이력» 패널. 표에 `canSeeHistory` 가 참일 때만 칸이 선다.
   * `calibHistory` = `{ memberId, loading, failed, entries, readOnly }`(열린 줄 하나 · 없으면 닫힘).
   * [이력 N] → `onOpenCalibHistory(memberId)` · [닫기] → `onCloseCalibHistory()` · 실패 [다시 시도] → `onRetryCalibHistory()`.
   */
  calibHistory = null,
  onOpenCalibHistory,
  onCloseCalibHistory,
  onRetryCalibHistory,
  /** PW-3691 — 위원장이 «위원 관리» 창에서 조정 방식을 바꾼다(바로 저장). */
  onChangeAdjustmentMode,
  adjustmentModePending = false,
  // §7.4 최종 확정 — 위원장(session.canCalibrate)에게만 버튼이 뜬다.
  // 확정 여부는 서버가 판정하므로 여기서는 콜백 유무가 아니라 canCalibrate 로 가른다.
  onCommitCalibSession,
  /* PW-3109 — [최종 확정] 응답을 기다리는 동안 true. 버튼을 잠그고 «확정 중…»(L.cwCommitPending)으로 적는다. */
  calibCommitPending = false,
  onExportCalibCsv,
  /**
   * PW-519 보상·연봉 열람 권한 창 — `{ memberIds, people }`(HR Admin 에게만 온다).
   * 창을 열면 `onOpenCompensationAccess` 로 받아 오고, 저장은 `onSaveCompensationAccess(memberIds)`
   * (Promise). 보는 사람 기준의 보상 표시 판정은 `calibTable.compensation` 이 준다.
   */
  compensationAccess = null,
  /** 권한 창 목록을 못 받아 왔다 — 「불러오는 중」에 멈추지 않고 실패를 알린다. */
  compensationAccessError = false,
  /** 보상·연봉 열람 권한 창의 후보를 서버에서 찾고 나눠 받을 때 — { query, onQueryChange(글), listed, ...PagedListEnd 의 search }. */
  compensationAccessSearch = null,
  /**
   * PW-520 표시 항목 — 고칠 수 있는가(인사담당자)와 저장. 저장은 `(display) => Promise`,
   * display = `{ columns, sections }` 선택 키 전부. 보는 값은 `calibTable.display` 가 준다.
   */
  canEditDisplay = false,
  onSaveDisplaySettings,
  onOpenCompensationAccess,
  onSaveCompensationAccess,
  calibComments = [],
  /**
   * §4.5 여러 행을 함께 펼칠 때 행마다의 상세·코멘트. `{ [memberId]: … }`. 없으면 지금까지처럼
   * 고른 한 사람(`selectedMemberId`)의 `memberDetail`·`calibComments` 만 쓴다.
   */
  calibMemberDetails = null,
  calibCommentsByMember = null,
  /** 상세를 못 받은 대상자 id — 「불러오는 중」에 머물지 않고 사유를 말한다. */
  calibMemberDetailFailed = [],
  // 논의 코멘트를 못 받은 사람 — 「아직 코멘트가 없습니다」로 보이지 않게 가른다 (pivit-work PW-1792).
  calibCommentsFailed = [],
  /** 펼친 행이 바뀔 때마다 펼친 대상자 id 전부를 알린다 — 소비처가 그 사람들의 상세를 불러온다. */
  onExpandCalibRows,
  /**
   * §10.G.4 행 위에 500ms 머물면 그 사람의 상세를 불러 달라는 신호 `(memberId) => void`.
   * 팝오버는 `calibMemberDetails[memberId]` 가 오면 채워진다(펼침과 같은 자리를 쓴다).
   */
  onPreviewCalibRow,
  onAddCalibComment,
  onSetCommitteePromotion,
  onSaveCommitteeNote,
  committeeNoteMaxLength,
  /**
   * pivit-work PW-3935 · spec-calibration §9.4 — «레벨 조정» 칸(`calibTable.levelAdjust` · 행 `levelAdjust`).
   * `onAdjustLevel(memberId, { jobLevel?, jobRank?, reason? })` → Promise<boolean> — 작은 창 [적용]. true 면 창을 닫고,
   * false 면 창을 남긴다(실패 토스트는 앱이). 설정에 든 칸만 보낸다. 없거나 `canEdit` 가 false 면 칸은 글만이다.
   * `levelAdjustPendingIds` — 저장 중인 사람(칸이 잠기고 원형 표시). `onRetryLevelOptions` — 값 목록 «다시 시도».
   * `onSaveLevelAdjustSettings(mode)` → Promise<boolean> — 인사 담당자 «레벨 조정» 설정 창 [저장]. true 면 닫는다.
   * pivit-work PW-3877 후속 · §10.G.14 — `onLoadAppealDeciderSettings()` → Promise<mode> · `onSaveAppealDeciderSettings(mode)` →
   * Promise<boolean>. 둘 다 주면(앱이 인사 담당자에게만 준다) `⚙ 레벨 조정` 옆에 `⚙ 어필 결정` 버튼과 그 창(CalibAppealDeciderModal).
   */
  onAdjustLevel,
  levelAdjustPendingIds = [],
  onRetryLevelOptions,
  onSaveLevelAdjustSettings,
  onLoadAppealDeciderSettings,
  onSaveAppealDeciderSettings,
  canCreateSession = false,
  committeeCandidates = [],
  /**
   * 위원 후보를 서버에서 찾고 나눠 받을 때 — { query, onQueryChange(글), listed, ...PagedListEnd 의 search }.
   * listed 는 query 로 서버가 거른 후보(이어 받은 데까지 · 서버 순서), committeeCandidates 는 지금까지 받은 사람 모두다
   * (고른 사람 · 지금 위원 · 자동 지정 조직장의 이름과 자격을 여기서 찾는다). 안 주면 전과 같다.
   */
  committeeServerSearch = null,
  sessionDeptOptions = [],
  sessionLevelOptions = [],
  scopeRoster = [],
  onOpenCreateModal,
  onCreateSession,
  // PW-129 위원회 생성 후 위원 추가·제외.
  // 별도 화면을 만들지 않고 위 생성 모달을 '관리' 모드로 재사용한다.
  sessionCommittee = null,
  /** PW-3743 — 위원회를 못 불러왔다. 명단 자리에 노란 한 줄 + [다시 시도](arch-nav §3-4 (3) «목록 안 한 줄»). */
  committeeLoadFailed = false,
  onOpenCommittee,
  onSaveCommittee,
  // PW-3743 — 인사 담당자 · 세션 «예정»: «위원 관리» 창 «세션 정보» 저장과 위원회 지우기. (config) => Promise · (sessionId) => Promise
  onSaveSessionConfig,
  calibrationStarted = false,
  onDeleteSession,
  // PW-3750 — 사이클 박스 안: «← 사이클 목록» · 사이클 이름 · 기간. { label, name, period, onBack } — 없으면 그리지 않는다
  cycleBack = null,
  // PW-3743 — 박스 목록에서 누른 창을 열어 둔 채 들어온다. { kind: 'manage', sessionId } | { kind: 'create' } | null
  openOnMount = null,
  // PW-3743 — 만들기 · 위원 관리 창이 닫히면(저장 · 취소 모두) 부른다 — 박스에서 왔으면 목록으로 돌아간다.
  onCommitteeModalClosed,
  // §3.4③ 위원장 이양 — (userId) => Promise. 없으면 이양 칸을 그리지 않는다.
  onTransferChair,
  gradeAppeals = [],
  appealCanReview = false,
  selectedAppealId = null,
  onSelectAppeal,
  /** §7.5 재검토 판단 자료 — 고른 어필 대상자의 상세(셀프·매니저 답변). 없으면 그 칸을 그리지 않는다. */
  appealMemberDetail = null,
  onReviewAppeal,
  /**
   * pivit-work PW-2636 · spec-calibration §7.5.5 — 출처 «구성원 이의» 건(`appeal.objection`)의 의견·결정·증빙.
   * onObjectionDecide(appeal, input) · onObjectionOpinion(appeal, body) → Promise · onObjectionDownload(appeal, file).
   * `objectionLabels` 는 공용 칸(`EvalObjectionShared`) 문구, `objectionFmtDate(iso)` 는 날짜 글자. 매니저 어필 건은 상관없다.
   * `objectionOpinionMaxLength` · `objectionDecisionMaxLength` 는 의견 칸 · 결정 사유/AI 관여 설명 칸 글자 한도(앱이 서버 정본을 넘긴다).
   */
  onObjectionDecide,
  onObjectionOpinion,
  onObjectionDownload,
  objectionLabels,
  objectionFmtDate,
  objectionOpinionMaxLength,
  objectionDecisionMaxLength,
  selectedMemberId = null,
  memberDetail = null,
  memberDetailLoading = false,
  /** 고른 사람의 요약을 못 불러왔다 — «아직 준비되지 않았습니다»로 보이면 «없다»로 읽힌다. */
  memberDetailFailed = false,
  report = null,
  gradeLabels = {},
  labels: providedLabels,
  /* 퇴사가 확정돼 이 사이클의 등급을 따로 보관한 사람 수(PW-1429 · 정책 §16). 이미 다른 모든 수에서 빠진
     값이라 더하지 않는다. 0 이면 안내 줄도 «제외» 표기도 없다. 이름은 받지 않는다. */
  archivedDepartedCount = 0,
  /* 꺼내는 길 문장은 회사 어드민(HR)에게만 — 꺼내는 권한이 HR 에게만 있다(§16.2). */
  showArchivedRecordsPath = false,
  /* PW-2298 · 정책 §2-A — 보는 조직장 본인을 모든 숫자에서 뺀 응답이다. 서브헤더(조회 기간) 아래 회색 한 줄. */
  selfExcluded = false,
  /* PW-3246 · 정책 §5.B.6 — 부서 평균 달성률에서 OKR 공개 범위로 뺀 사람 수(전 부서 합). 1 이상이면 탭 B · J1 맨 위 회색 한 줄.
     그 부서에 남은 값이 없으면 `avgAchieve` 가 null 로 온다 — «비공개». */
  okrHiddenCount = 0,
  onGenerate,
  onPublish,
  onSendReminders,
  onOpenWorkspace,
  onSelectMember,
  /**
   * [PW-1466] 통합 요약 [AI 요약 생성]·[요약 재생성] — `(memberId, { regenerate }) => Promise`.
   * 거절(reject)하면 «생성 실패» 안내와 [재시도]를 그린다. 확인 창은 부르는 쪽이 띄운다.
   */
  onGenerateSummary,
  /** [PW-1466] [1차 검수 완료] — `(memberId) => Promise`. 확인 창은 부르는 쪽이 띄운다. */
  onCompleteSummaryReview,
  /**
   * [pivit-work PW-3071 · summary §8.3·§8.4 «원본 보기 → 항상 표시»] 통합 요약 «매니저 평가 요약» 칸의
   * [원본 보기 →] — `(memberId) => void`. 하향 리뷰 화면으로 보낸다. 없으면 버튼을 그리지 않는다.
   */
  onOpenManagerSource,
  /** [PW-1466] 처음 열 탭. 없으면 전사 요약. */
  initialTab,
  /** [PW-1466] HR 조회 모드 — 생성·검수 버튼을 끈 채 «조직장만» 안내를 보인다(§8.6). */
  summaryViewerIsHr = false,
  /** [PW-1466] 버튼 곁에 띄울 안내(체험 AI 소진 등). 부르는 쪽이 그린다. */
  summaryActionNotice = null,
  /**
   * `{ action, notice, showing }` — 통합 리뷰 요약 패널의 [번역] 하나 (pivit-work PW-4033 · spec-eval-cycle §5.3.2). `action` 은
   * 패널 머리 줄 오른쪽(버튼 묶음 맨 앞), `notice` 는 패널 바로 아래 · 첫 섹션 위. 번역문은 호출부가 `memberDetail.integratedSummary`
   * 의 AI 요약 글을 바꿔 넘긴다. `showing`(번역문이 보이는 중)이면 [검수 완료]를 그리지 않는다. 주지 않으면 종전 그대로다.
   */
  integratedSummaryTranslate = null,
  onNineBoxNameClick,
  onExportCsv,
  onSaveFilterPreset,
  /**
   * 기획 screen-eval-cycle-hr.policy.md §7.D 「삭제는 만든 사람 + 관리자」. `(presetId) => void`.
   * 넘기면 `canDelete` 가 참인 프리셋 옆에만 지우기 단추를 그린다 — 지울 수 있는지는 서버가 정한다.
   */
  onDeleteFilterPreset,
  /**
   * PW-1053 — 「조직 공용」 체크를 보일지. 공용 프리셋은 서버가 인사담당자에게만 받는다.
   * 넘기지 않으면 종전대로 보인다. 프리셋 저장 칸 자체는 `onSaveFilterPreset` 이 있을 때만 그린다.
   */
  canSharePreset = true,
  /**
   * PW-1053 — 어필 재조정 등급 목록({ gradeKey, label }[]). 서버가 수용할 때 검사하는 등급 순서다.
   * 넘기지 않으면 종전대로 `gradeDistribution` 에서 만든다(요약을 못 받는 위원은 그게 비어 있다).
   */
  appealGradeOptions,
  /**
   * `toolbar` — 헤더 아래(이 화면 고유 탭 줄 위)에 놓을 호출부 노드(선택). 사이클 안
   * 형제 화면으로 오가는 탭 줄이 이 자리에 선다. 이 캔버스의 `.evc-root` 는
   * `position: fixed` 라 호출부가 바깥에 놓으면 본문 칸을 벗어난다. 안 주면 아무것도
   * 그리지 않으므로 기존 시각은 그대로다. (PW-606)
   */
  toolbar = null,
  workspaceOnly = false,
  // [PW-1925] 요약 정책 캘리브레이션 워크스페이스 「권한 배너」 — 위원이 보면 'brand'(브랜드 색), HR 이 보면 'error'(빨강).
  // 안 주면 예전처럼 빨강이다.
  cwBannerTone = 'error',
  // [PW-1465] 요약 정책 §3 탭 G — 위원회에 초대된 사람에게만 탭을 만든다. false 면 탭 자체가 없다.
  showCalibWorkTab = true,
  /**
   * 2026-12-09 시안(design-agent dashboard-*.html `dash:head`) — 제목 머리 대신 «기간 · 상태 · 사이클 이름 · 조회 기간 /
   * 사실 한 줄 / 보관 안내» 머리 판을 그린다. `{ periodLabel, statusLabel, statusTone?, dates, sentAt? }`.
   * 안 주면 지금 머리(제목 · 조회 기간 · 리포트 상태) 그대로다. 워크스페이스(`workspaceOnly`)에는 쓰지 않는다.
   */
  headCard = null,
  /** 탭 줄을 바깥(평가 셸 내비의 «안의 탭»)이 그릴 때 이 캔버스의 탭 줄을 숨긴다. 탭은 `initialTab` 으로 고른다. */
  hideTabs = false,
  /* 아래 넷은 머리 판(headCard) 배치에서만 쓴다 — 2026-12-09 시안 dashboard-exec.html · dashboard-reviewee.html */
  /** 탭 F J1 «AI 조직 진단» `{ text }`. 없으면 빈 자리. */
  aiDiagnosis = null,
  /** 탭 F J1 [AI 조직 진단 생성]. 없으면 버튼이 없다. */
  onGenerateAiDiagnosis,
  /** 탭 F 부서별 상세 [필터]. 없으면 버튼이 없다. */
  onOpenExecFilter,
  /** 탭 E «캘리브레이션 결과» 원본 보기 (memberId) => void. 없으면 링크가 없다. */
  onOpenCalibSource,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  // pivit-work PW-2636 — 구성원 이의 날짜 글자(접수 · 답변 기한 · 의견 · 결정). 앱이 보는 사람 시간대로 넘긴다.
  const objDate = objectionFmtDate ?? ((iso) => String(iso ?? '').slice(0, 10));
  // [PW-1594 · spec-calibration §20.1] 하향 차수 2 이상 — 머리 「하향 등급」 · 칸에 출처 차수 배지.
  const multiLeaderRound = useMemo(
    () =>
      Number(leaderRounds) >= 2 ||
      (calibTable?.rows ?? []).some(
        (r) => (r.leaderGrade?.round ?? 0) >= 2 || r.leaderGrade?.missingHigherRound != null,
      ),
    [leaderRounds, calibTable],
  );
  const currentGradeColLabel = multiLeaderRound ? L.cwColLeaderGrade : L.cwColCurrent;
  // [PW-1466] 주소에 고른 구성원이 있으면 통합 요약 탭으로 연다(`initialTab`).
  const [tab, setTab] = useState(workspaceOnly ? 'calib_work' : initialTab || 'overview');
  // 세션을 큰 창으로 띄우면 뒤의 목록 화면은 열기 전과 같아야 한다 — «목록 자리에 세션이 들어선» 상태만 cwSessionInline
  const cwSessionModal = cwSessionPresentation === 'modal' && !!selectedCalibSessionId;
  const cwDetailModal = cwDetailPresentation === 'modal';
  const cwSessionInline = !!selectedCalibSessionId && !cwSessionModal;
  const cwAppealInSession = cwAppealPlacement === 'session';
  const cwAppealModal = !cwAppealInSession && cwAppealPresentation === 'modal' && !!selectedAppealId;
  const cwAppealInline = !cwAppealInSession && !!selectedAppealId && !cwAppealModal;
  // 요약 정책 §2·§3 — 탭마다 열리는 사이클 단계가 다르다. 상태를 모르면(사이클 없음) 막지 않는다.
  const gateStatus = tabGateStatus(cycle);
  const periodEmpty = !workspaceOnly && noPeriodData;
  const tabOpen = (key) =>
    !periodEmpty &&
    (key !== 'calib_work' || workspaceOnly || showCalibWorkTab) &&
    (!gateStatus || (TAB_OPEN_STATUSES[key] ?? []).includes(gateStatus));
  const beforeCalibration =
    !workspaceOnly && !!gateStatus && !TAB_OPEN_STATUSES.integrated.includes(gateStatus);
  const [execSection, setExecSection] = useState('j1');
  const [nbSelectedMember, setNbSelectedMember] = useState(null);
  // §9.F.2 부서별 분석 표 머리글 정렬 — 처음엔 서버 순서.
  const [deptSort, setDeptSort] = useState({ key: null, dir: 'asc' });
  // R7b 워크스페이스 내 승진 9블록 모달
  const [showNineBox, setShowNineBox] = useState(false);
  // §10.G 어필 1인 재검토 폼 상태
  const [reviewNote, setReviewNote] = useState('');
  const [reviewSaving, setReviewSaving] = useState(false);
  const [reviewError, setReviewError] = useState('');
  const [reviewGrade, setReviewGrade] = useState('');
  // 어필 재검토 화면을 닫고 인박스로 — 적던 메모 · 고른 등급 · 오류 줄을 비운다(«어필 목록» 버튼 · 큰 창 닫기 X 같은 동작)
  const closeAppeal = () => {
    onSelectAppeal?.(null);
    setReviewNote('');
    setReviewGrade('');
    setReviewError('');
  };
  // PW-3741 — 옆 패널은 카드끼리 바로 넘어가므로, 다른 건을 열면 앞 건에 적던 메모 · 고른 등급 · 오류 줄을 비운다
  const [reviewFor, setReviewFor] = useState(selectedAppealId);
  // 보낸 결정의 응답이 늦게 와도, 그사이 다른 카드를 열었으면 그 카드 칸을 건드리지 않는다
  const openAppealRef = useRef(selectedAppealId);
  useEffect(() => {
    openAppealRef.current = selectedAppealId;
  }, [selectedAppealId]);
  if (reviewFor !== selectedAppealId) {
    setReviewFor(selectedAppealId);
    setReviewSaving(false);
    setReviewNote('');
    setReviewGrade('');
    setReviewError('');
  }
  // §10.G4 캘리 테이블 행 펼침(아코디언)
  // §4.5 행마다 +/− 로 펼치고, 표 위 「모두 펼치기/모두 접기」로 한꺼번에 — 여러 행이 함께 열린다.
  // 세션을 바꾸면 펼침은 비어서 시작한다 — 펼친 세션을 함께 기억해 다른 세션이면 버린다.
  const [expandedCalib, setExpandedCalib] = useState({ session: null, ids: [] });
  const expandedCalibRows =
    expandedCalib.session === selectedCalibSessionId ? expandedCalib.ids : [];
  const setExpandedRows = (ids) => {
    setExpandedCalib({ session: selectedCalibSessionId, ids });
    onExpandCalibRows?.(ids);
  };
  // §4.5 중앙 정성 섹션 접기 — `{ [memberId]: [접은 섹션 키…] }`. 기본은 모두 펼침.
  const [collapsedDetailSections, setCollapsedDetailSections] = useState({});
  // TC-076/166 캘리 테이블 컬럼 정렬(헤더 클릭 → asc/desc 토글)
  const [calibSort, setCalibSort] = useState({ key: null, dir: 'asc' });
  // 행마다 따로 쓰는 코멘트 입력 — 여러 행을 펼쳐 두면 한 칸을 같이 쓰면 안 된다.
  const [commentDrafts, setCommentDrafts] = useState({});
  // PW-519 보상·연봉 열람 권한 창 · 미지정 안내 띠
  const [showCompAccess, setShowCompAccess] = useState(false);
  const [compDraft, setCompDraft] = useState(null);
  const [compSearch, setCompSearch] = useState('');
  const [compSaving, setCompSaving] = useState(false);
  const [compSaveError, setCompSaveError] = useState('');
  const [compBannerClosed, setCompBannerClosed] = useState(false);
  /** 보는 사람 기준 보상 판정 — 없으면(구 응답) 보상 열·칸을 그리지 않는다. */
  const compView = calibTable?.compensation ?? null;
  /**
   * PW-520 회사가 고른 표시 항목. 표와 같은 응답에 실려 와 기본값으로 먼저 그렸다가 열이 줄어드는
   * 깜빡임이 없다. 없으면(구 응답) 전부 켜진 것으로 본다.
   */
  const calibDisplay = calibTable?.display ?? null;
  const colOn = (k) => calibDisplay?.columns?.[k] !== false;
  const secOn = (k) => calibDisplay?.sections?.[k] !== false;
  // 보상 열은 회사가 켰을 때만 자리가 있다. 켰어도 권한이 없으면 칸만 잠긴다(PW-519).
  const showCompCol = !!compView && colOn('comp');
  const effectiveCalibSort =
    calibSort.key && SORT_KEY_COLUMN[calibSort.key] && !colOn(SORT_KEY_COLUMN[calibSort.key])
      ? { key: null, dir: 'asc' }
      : calibSort;
  /**
   * 고정 5열(순번·이름·직급/레벨·현재 등급·조정 등급) + 켜진 선택 열. 빈 상태·펼친 칸이 따라 준다.
   * 직무·소속 팀은 PW-2786 부터 이름 칸 아래 글이라 열로 세지 않는다.
   */
  /** PW-3691 · §10.G.11 — «위원 의견 모아 위원장 결정» 세션만 의견 칸이 선다(표시 항목 설정으로 끄지 않는다). */
  const calibOpinions = calibTable?.opinions ?? null;
  const [opinionOpen, setOpinionOpen] = useState({ session: null, ids: [] });
  const opinionOpenIds = opinionOpen.session === selectedCalibSessionId ? opinionOpen.ids : [];
  const setOpinionOpenIds = (ids) => setOpinionOpen({ session: selectedCalibSessionId, ids });
  /**
   * PW-3935 · §9.4.3 — 회사 설정이 «쓰지 않음»이 아니면 승진 마킹 바로 뒤에 «레벨 조정» 칸이 선다.
   * 표시 항목 설정으로 끄지 않는다(끄는 자리가 둘이면 «열은 꺼졌는데 확정 때 발령이 나간다»가 생긴다).
   */
  const levelView = calibTable?.levelAdjust ?? null;
  const levelOn = !!levelView && levelView.mode !== 'off' && (levelView.fields?.length ?? 0) > 0;
  const levelEditable = levelOn && !!levelView.canEdit && !!onAdjustLevel;
  const [levelPopFor, setLevelPopFor] = useState(null);
  const [showLevelSettings, setShowLevelSettings] = useState(false);
  const [showAppealDecider, setShowAppealDecider] = useState(false);
  const [levelModeDraft, setLevelModeDraft] = useState(null);
  const [levelSettingsSaving, setLevelSettingsSaving] = useState(false);
  const [levelSettingsError, setLevelSettingsError] = useState('');
  // PW-3752 · §7.6.1 — 새 표 응답이면 «현재 등급» 한 칸 대신 셀프 · 하향 차수 칸들, 위원장 · HR 이면 표 맨 끝(승진 · 레벨 · 보상 뒤 · 펼침 단추 앞)에 «변경 이력».
  const stageCols = hasStageColumns(calibTable);
  const stageRounds = stageCols ? calibTable.leaderRounds : [];
  const historyOn = stageCols && !!calibTable.canSeeHistory;
  const calibColCount =
    6 +
    (stageCols ? stageRounds.length : 0) +
    (historyOn ? 1 : 0) +
    ['lead', 'joined', 'trend', 'promo', ...(cwDetailModal ? [] : ['detail'])].filter(colOn).length +
    (showCompCol ? 1 : 0) +
    (calibOpinions ? 1 : 0) +
    (levelOn ? 1 : 0);
  const [showDisplay, setShowDisplay] = useState(false);
  const [displayDraft, setDisplayDraft] = useState(null);
  const [displaySaving, setDisplaySaving] = useState(false);
  const [displaySaveError, setDisplaySaveError] = useState('');
  const onCompQueryChange = compensationAccessSearch?.onQueryChange;
  useEffect(() => {
    onCompQueryChange?.(compSearch);
  }, [compSearch, onCompQueryChange]);
  const openCompAccess = () => {
    setShowCompAccess(true);
    setCompDraft(null);
    setCompSearch('');
    setCompSaveError('');
    onOpenCompensationAccess?.();
  };
  // §6.3 R4 대상자 선별 필터
  const [showCalibFilter, setShowCalibFilter] = useState(false);
  const [calibFilter, setCalibFilter] = useState(EMPTY_CALIB_FILTER);
  // PW-520 끈 열이 필터 조건에 들어 있다 — 조건은 그대로 걸고 안내만 단다(필터를 고치지 않는다).
  const hiddenFilterInUse = [calibFilter.includeConds, calibFilter.excludeConds].some(
    (conds) =>
      Object.entries(conds || {}).some(
        ([k, v]) => v?.length && FILTER_KEY_COLUMN[k] && !colOn(FILTER_KEY_COLUMN[k]),
      ),
  ) || (activeRangeKeys(calibFilter.ranges).length > 0 && !colOn('joined'));
  /** 표·CSV·미리보기가 함께 쓰는 「지금 화면에 보이는 행」. */
  const calibFields = calibFilterFields(calibTable?.rows ?? [], L, positionOrder, {
    label: currentGradeColLabel,
    values: (calibTable?.orderedGrades ?? []).map((g) => g.label).filter(Boolean),
  });
  /**
   * §6.3 · §8 · §10.G.7 이해상충 — 처음에 숨기고 [이해상충 제외]를 눌러 다시 보인다. 세션을 바꾸면 다시 숨긴 채로 시작한다.
   * 숨기는 사람: ① 이 세션의 위원이기도 한 대상자(서버가 `committeeConflict` 로 표시 · PW-3362)
   * ② 보는 사람이 위원이면 그와 직급(`viewerJobLevel`, Junior~C-Level)이 같은 피평가자.
   */
  const [conflictShownSession, setConflictShownSession] = useState(null);
  // PW-3362 — 다른 위원회(또는 목록)로 갔다가 같은 위원회로 돌아와도 다시 숨긴 채로 시작한다.
  const [conflictSeenSession, setConflictSeenSession] = useState(selectedCalibSessionId);
  if (conflictSeenSession !== selectedCalibSessionId) {
    setConflictSeenSession(selectedCalibSessionId);
    setConflictShownSession(null);
  }
  const conflictShown = conflictShownSession != null && conflictShownSession === selectedCalibSessionId;
  const viewerJobLevel = calibTable?.viewerJobLevel || null;
  const calibLevelMix = levelComposition(calibTable?.rows ?? []);
  const conflictIds = (calibTable?.rows ?? [])
    .filter((r) => r.committeeConflict || (viewerJobLevel && r.jobLevel && r.jobLevel === viewerJobLevel))
    .map((r) => r.memberId);
  const calibBaseRows =
    conflictShown || conflictIds.length === 0
      ? (calibTable?.rows ?? [])
      : (calibTable?.rows ?? []).filter((r) => !conflictIds.includes(r.memberId));
  /** PW-1928 「이해상충 제외 N」 — 지금 표에서 빠져 있는 사람(서버가 뺀 보는 위원 본인 + 숨긴 이해상충). */
  const conflictExcludedCount =
    (calibTable?.excludedCount ?? 0) + (conflictShown ? 0 : conflictIds.length);
  // PW-1928 「관리 ▾」 — 가끔 쓰는 위원 관리·보상 열람 권한·CSV 를 묶는다. 바깥을 누르거나 Esc 로 닫는다(공용 훅).
  const [manageMenuOpen, setManageMenuOpen] = useState(false);
  const manageMenuRef = useRef(null);
  useDismissLayer(() => setManageMenuOpen(false), manageMenuRef, undefined, manageMenuOpen);
  const [chairToastClosed, setChairToastClosed] = useState(false);
  // §10.G.9 「모두 펼치기」가 50행에서 멈췄다는 안내 — 접거나 세션을 바꾸면 걷힌다.
  const [expandCappedSession, setExpandCappedSession] = useState(null);
  // §10.G.4 행 호버 — 500ms 머물면 상세를 불러 달라고 알린다.
  const rowHover = useMemo(() => createDelayedCall(ROW_HOVER_DELAY), []);
  useEffect(() => () => rowHover.cancel(), [rowHover]);
  const expandCapped =
    expandCappedSession != null && expandCappedSession === selectedCalibSessionId && expandedCalib.ids.length > 0;
  // pivit-work PW-3753(spec-calibration §6.3 PW-3753 표 «위원회 조정 등급을 건 채 등급을 바꿈») — 비교 창이 열린 동안에는
  // 다시 거르지 않는다. 연 때 걸린 사람을 묶어 두어 창에서 조정한 사람이 조건에서 벗어나도 열 · 분포 바에 남고(조정 해제할 수 있게),
  // 닫으면 다시 걸러 빠진 사람은 useCalibCompare 가 선택에서 빼고 «필터에서 빠진 N명» 안내를 한 번 보인다.
  const [cmpHeldIds, setCmpHeldIds] = useState(null);
  const cmpHeldSet = useMemo(() => (cmpHeldIds ? new Set(cmpHeldIds) : null), [cmpHeldIds]);
  const calibShownRows = cmpHeldSet
    ? sortCalibRows(
        calibBaseRows.filter((r) => cmpHeldSet.has(r.memberId)),
        effectiveCalibSort,
        calibTable?.orderedGrades ?? [],
      )
    : calibVisibleRows(
        calibBaseRows,
        calibFilter,
        calibFields,
        effectiveCalibSort,
        calibTable?.orderedGrades ?? [],
      );
  // PW-3740 §4.6 상대 비교 — 표(필터 결과)에서 2 ~ 3명을 고른다. 세션을 바꾸면 비어서 시작한다.
  const calibCmp = useCalibCompare({
    sessionId: selectedCalibSessionId,
    baseIds: (calibTable?.rows ?? []).map((r) => r.memberId),
    shownIds: calibShownRows.map((r) => r.memberId),
    editable: !!calibTable && !calibTable.readOnly,
    onLoad: (ids) => onExpandCalibRows?.(ids),
  });
  if (calibCmp.open && !cmpHeldIds) setCmpHeldIds(calibShownRows.map((r) => r.memberId));
  else if (!calibCmp.open && cmpHeldIds) setCmpHeldIds(null);
  // PW-1882 차수 댓글의 등급 딱지 색 — 표의 등급 순서, 표가 없는 탭(리포트 검수)에서는 분포의 순서(위가 먼저).
  const roundGrades = calibTable?.orderedGrades?.length ? calibTable.orderedGrades : gradeDistribution;
  // R4b 프리셋 저장 입력
  const [presetName, setPresetName] = useState('');
  const [presetShared, setPresetShared] = useState(false);
  const [presetSaving, setPresetSaving] = useState(false);
  // PW-2684 — 많아질 때: 세션 이름 검색 · 처리된 어필 앞 3건 + 더 보기 · 리더·피평가자 검색.
  const [sessionQuery, setSessionQuery] = useState('');
  const [decidedOpen, setDecidedOpen] = useState(false);
  const [leaderQuery, setLeaderQuery] = useState('');
  const [revieweeQuery, setRevieweeQuery] = useState('');
  // R1(v0.3) 위원회 생성 모달
  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState('');
  // PW-1611 — 'YYYY-MM-DD' | ''. 시각으로 바꾸는 것(사용자 시간대)은 앱이 한다.
  const [createDate, setCreateDate] = useState('');
  /** PW-3691 · §10.G.2-C — 새 위원회의 조정 방식(기본 «위원장 단독»). */
  const [createMode, setCreateMode] = useState('chair_only');
  const [createDepts, setCreateDepts] = useState([]);
  const [createLevels, setCreateLevels] = useState([]);
  /* PW-444 — 자동 매핑에 대한 사람 손. 유효 대상 = (조건 매칭 ∪ 추가) − 제외 − 위원.
     서버 resolveTargets 와 같은 식이라야 화면과 저장 결과가 갈리지 않는다. */
  const [createAdded, setCreateAdded] = useState([]);
  const [createExcluded, setCreateExcluded] = useState([]);
  const [createRosterSearch, setCreateRosterSearch] = useState('');
  const [createAddSearch, setCreateAddSearch] = useState('');
  const [createCommittee, setCreateCommittee] = useState([]); // userId 배열, 순서=우선(첫=위원장)
  const [committeeSearch, setCommitteeSearch] = useState('');
  const onCommitteeQueryChange = committeeServerSearch?.onQueryChange;
  useEffect(() => {
    onCommitteeQueryChange?.(committeeSearch);
  }, [committeeSearch, onCommitteeQueryChange]);
  // 후보는 재직 구성원 전원(수백 명)이라 스크롤만으로는 못 찾는다 → 이름·부서·직책 부분일치
  // 필터(기획 spec-calibration §3.3②). 검색 중에는 이미 고른 위원을 선택 순서대로 상단에
  // 고정한다. 필터에 걸려 사라지면 실수로 해제하거나 같은 사람을 다시 고르게 된다. 검색어를
  // 비우면 원래 정렬로 복귀.
  const committeeSearchQuery = committeeSearch.trim().toLowerCase();
  // PW-129 — 같은 모달을 '위원 관리' 로 재사용한다. 관리 모드에서는 제목/설명이 바뀌고
  // ①대상자·제목 입력이 숨으며, 후보 목록이 현재 위원으로 미리 체크된 채 열린다.
  const [committeeManage, setCommitteeManage] = useState(false);
  const [manageSid, setManageSid] = useState(null);
  /* §10.G.2-D — 위원 관리 창은 지금 위원을 위에 둔다(서버 순서 = 위원장 → 합류일 순). */
  const committeeMemberOf = useMemo(
    () =>
      new Map(
        (sessionCommittee?.members ?? [])
          .filter((m) => m.isActive !== false)
          .map((m, i) => [m.userId, { ...m, order: i }]),
      ),
    [sessionCommittee],
  );
  const committeePool = committeeServerSearch ? committeeServerSearch.listed : committeeCandidates;
  // 서버에서 찾을 때 후보는 이미 걸러져 온다 — 새 답이 오기 전 옛 답만 지금 글로 거른다.
  const committeeSearchBehind =
    !!committeeServerSearch && committeeServerSearch.query !== committeeSearch.trim();
  const orderedCommitteeCandidates = useMemo(() => {
    if (!committeeManage || committeeMemberOf.size === 0) return committeePool;
    const members = committeeCandidates
      .filter((c) => committeeMemberOf.has(c.id))
      .sort((a, b) => committeeMemberOf.get(a.id).order - committeeMemberOf.get(b.id).order);
    return [...members, ...committeePool.filter((c) => !committeeMemberOf.has(c.id))];
  }, [committeeCandidates, committeePool, committeeMemberOf, committeeManage]);
  const visibleCommitteeCandidates = useMemo(() => {
    if (!committeeSearchQuery) return orderedCommitteeCandidates;
    const matches = (c) =>
      (!!committeeServerSearch && !committeeSearchBehind) || committeeCandidateMatches(c, committeeSearchQuery);
    // PW-3886 — 만들기 창은 고른 위원이 선택 요약 칩으로 늘 보이니 검색은 «표시만» 바꾼다(TC-EVAL-523 5 ·
    // 위자드 §7.A-2 ②). 요약이 없는 위원 관리 창만 고른 위원을 위에 붙여 둔다.
    if (!committeeManage) {
      return committeePool.filter(matches);
    }
    const pinned = createCommittee
      .map((id) => committeeCandidates.find((c) => c.id === id))
      .filter(Boolean);
    const pinnedIds = new Set(pinned.map((c) => c.id));
    const matched = committeePool.filter((c) => !pinnedIds.has(c.id) && matches(c));
    return [...pinned, ...matched];
  }, [
    committeeCandidates, committeePool, committeeServerSearch, committeeSearchBehind,
    orderedCommitteeCandidates, createCommittee, committeeSearchQuery, committeeManage,
  ]);
  // §14 — 검색어를 바꿔 이미 고른 위원이 결과 밖으로 빠져도 선택은 그대로다. 몇 명이
  // 그런지 선택 요약에 밝힌다(「검색 결과 밖 K명 포함」).
  const committeeOutsideSearchCount = committeeSearchQuery
    ? createCommittee.filter((id) => {
        const c = committeeCandidates.find((x) => x.id === id);
        return !c || !committeeCandidateMatches(c, committeeSearchQuery);
      }).length
    : 0;

  /* ── PW-444 위원회 생성 모달 ① 대상자 명단 ──
     종전에는 「예상 대상자 N명」 카운트만 있었다. 카운트만으로는 그 N명이 누구인지
     확인할 수 없고, 확인할 수 없으니 개인을 빼거나 더할 수도 없었다
     (`addedMemberIds`·`excludedMemberIds` 는 서버에 자리가 있는데 값을 만드는
     화면이 어디에도 없었다). 규칙은 서버 `matchesScope` 와 같다 —
     **고르지 않은 축으로는 자르지 않는다**(빈 축 = 전체). */
  const createCommitteeSet = new Set(createCommittee);
  const createAddedSet = new Set(createAdded);
  const createExcludedSet = new Set(createExcluded);
  const matchesCreateScope = (m) =>
    (createDepts.length === 0 || createDepts.includes(m.dept)) &&
    (createLevels.length === 0 || createLevels.includes(m.level));
  /* 유효 대상 = (조건 매칭 ∪ 추가) − 제외. 위원 겸 대상자도 대상자다(PW-3362 · §3.3 — 명단에 «이해상충» 경고). */
  const createRoster = scopeRoster.filter(
    (m) =>
      !createExcludedSet.has(m.memberId) &&
      (matchesCreateScope(m) || createAddedSet.has(m.memberId)),
  );
  const createRosterIds = new Set(createRoster.map((m) => m.memberId));
  /* 되돌리기 목록에는 «조건에 걸렸는데 사람이 뺀» 사람만 — 개별 추가 취소는 제외가 아니다. */
  const createExcludedMembers = scopeRoster.filter(
    (m) => createExcludedSet.has(m.memberId) && matchesCreateScope(m),
  );
  const createRosterQuery = createRosterSearch.trim().toLowerCase();
  /* 명단 검색은 표시만 바꾼다 — 제외·추가 상태도 인원 수도 검색어와 무관하다. */
  const visibleCreateRoster = createRosterQuery
    ? createRoster.filter((m) =>
        [m.name, m.deptLabel ?? m.dept, m.level].some((v) =>
          String(v ?? '')
            .toLowerCase()
            .includes(createRosterQuery),
        ),
      )
    : createRoster;
  const createAddQuery = createAddSearch.trim().toLowerCase();
  const createAddResults = createAddQuery
    ? scopeRoster
        .filter(
          (m) =>
            !createRosterIds.has(m.memberId) &&
            [m.name, m.deptLabel ?? m.dept, m.level].some((v) =>
              String(v ?? '')
                .toLowerCase()
                .includes(createAddQuery),
            ),
        )
        .slice(0, 6)
    : [];
  const excludeFromCreateRoster = (m) => {
    /* 개별 추가분은 추가를 취소하면 사라진다. 조건에도 걸리는 사람이면 제외까지 함께 —
       추가만 지우면 조건 매칭으로 되살아나 눌러도 아무 일이 없어 보인다. */
    setCreateAdded((prev) => prev.filter((x) => x !== m.memberId));
    if (matchesCreateScope(m)) {
      setCreateExcluded((prev) =>
        prev.includes(m.memberId) ? prev : [...prev, m.memberId],
      );
    }
  };
  const restoreToCreateRoster = (id) =>
    setCreateExcluded((prev) => prev.filter((x) => x !== id));
  const addToCreateRoster = (m) => {
    setCreateAdded((prev) =>
      prev.includes(m.memberId) ? prev : [...prev, m.memberId],
    );
    setCreateExcluded((prev) => prev.filter((x) => x !== m.memberId));
    setCreateAddSearch('');
  };

  // PW-1611 — 위원 관리 창이 연 세션의 지금 개최 날짜. 조견표 목록(calibSessions)이 정본이다.
  const savedSessionDate = isoToDateKey(
    calibSessions.find((s) => s.id === sessionCommittee?.sessionId)?.scheduledAt,
  );
  const activeCommittee = useMemo(
    () => (sessionCommittee?.members ?? []).filter((m) => m.isActive !== false),
    [sessionCommittee],
  );
  const pastCommittee = useMemo(
    () => (sessionCommittee?.members ?? []).filter((m) => m.isActive === false),
    [sessionCommittee],
  );
  // 위원 목록은 모달을 연 뒤 비동기로 도착한다. 도착 시 한 번만 체크 상태를 심는다 —
  // 매번 덮으면 사용자가 방금 바꾼 선택이 되돌아간다.
  const seededSessionRef = useRef(null);
  const infoSeededRef = useRef(null);
  /** PW-1928 「관리 ▾」 안의 항목 — 보이는 조건은 예전 버튼마다의 조건 그대로다. */
  const manageItems = [
    onOpenCommittee && {
      key: 'committee',
      testId: 'evs-cw-committee',
      label: fmt(L.cwManageBtn, { n: calibTable?.session?.committeeCount ?? 0 }),
    },
    // PW-519 — 보상·연봉 열람 권한. 인사담당자에게만 있다(명단도 인사 정보다).
    compView?.canManage && onOpenCompensationAccess && {
      key: 'comp',
      testId: 'evs-cw-comp-access-btn',
      label: compView.unassigned
        ? L.cwCompAccessBtnNone
        : fmt(L.cwCompAccessBtn, { n: compView.holderCount ?? 0 }),
    },
    // §10·§14 — 위원회·HR 만 받는다(서버가 canExportCsv 로 알려 준다). 파일은 지금 화면에 걸러진 행 그대로다.
    calibTable?.canExportCsv && onExportCalibCsv && {
      key: 'csv',
      testId: 'evs-cw-csv',
      label: L.cwExportCsvMenu,
    },
  ].filter(Boolean);
  const runManageAction = (key) => {
    if (key === 'committee') {
      setShowCreate(true);
      setCommitteeManage(true);
      setCommitteeSearch('');
      setCreateCommittee([]);
      seededSessionRef.current = null;
      infoSeededRef.current = null;
      setManageSid(calibTable?.session?.id ?? null);
      onOpenCommittee?.();
    } else if (key === 'comp') {
      openCompAccess();
    } else if (key === 'csv') {
      onExportCalibCsv?.(calibShownRows, calibFilter);
    }
  };
  // PW-3743 — «세션 정보» 저장 상태('' · 'saved' · 'failed')와 위원회 지우기 확인 창.
  const [infoState, setInfoState] = useState('');
  const [infoFailText, setInfoFailText] = useState('');
  const failInfo = (state, err, fallback) => {
    const text = appFailureText(err, fallback);
    setInfoFailText(text);
    setInfoState(text ? state : '');
  };
  const [infoSaving, setInfoSaving] = useState(false);
  // PW-3743 — 응답을 기다리다 닫은 창의 늦은 결과가 다음에 연 창에 뜨거나 그 창을 닫지 않게, 연 그 창일 때만 받는다.
  const windowSeqRef = useRef(0);
  const inThisWindow = (fn) => {
    const seq = windowSeqRef.current;
    return (value) => { if (seq === windowSeqRef.current) fn(value); };
  };
  const [deleteAsk, setDeleteAsk] = useState(false);
  const [deleteBusy, setDeleteBusy] = useState(false);
  useEffect(() => {
    if (!showCreate || !committeeManage || !sessionCommittee) return;
    if (seededSessionRef.current === sessionCommittee.sessionId) return;
    seededSessionRef.current = sessionCommittee.sessionId;
    setCreateCommittee(activeCommittee.map((m) => m.userId));
    setCreateDate(savedSessionDate);
  }, [showCreate, committeeManage, sessionCommittee, activeCommittee, savedSessionDate]);
  // PW-3743 — 인사 담당자 · 예정: «세션 정보» 칸을 지금 세션 값으로 채운다(만들기 창과 같은 칸) · 창을 연 세션마다 한 번.
  useEffect(() => {
    if (!showCreate || !committeeManage || !sessionCommittee?.hrCanEdit) return undefined;
    if (infoSeededRef.current === sessionCommittee.sessionId) return undefined;
    const s0 = calibSessions.find((x) => x.id === sessionCommittee.sessionId);
    if (!s0) return undefined;
    // 효과 안에서 바로 상태를 바꾸면 렌더가 이어서 돈다(react-hooks/set-state-in-effect) — 다음 틱에 채운다.
    // 표시(ref)는 채운 뒤에 세운다: 그사이 다시 그려져 타이머가 걷혀도 다음 효과가 다시 건다.
    const timer = setTimeout(() => {
      infoSeededRef.current = s0.id;
      setCreateName(s0.name ?? '');
      setCreateDepts(s0.scope?.departments ?? []);
      setCreateLevels(s0.scope?.jobLevels ?? []);
      setCreateAdded(s0.addedMemberIds ?? []);
      setCreateExcluded(s0.excludedMemberIds ?? []);
      setCreateMode(s0.adjustmentMode ?? 'chair_only');
      setInfoState('');
    }, 0);
    return () => clearTimeout(timer);
  }, [showCreate, committeeManage, sessionCommittee, calibSessions]);
  // PW-3743 — 인사 담당자 · 세션 «예정»이면 같은 창에서 세션 정보 · 위원을 고친다(페이지가 hrCanEdit 로 알려 준다 · 서버가 시작 뒤를 409 로 막는다).
  const hrEdit = committeeManage && sessionCommittee?.hrCanEdit === true;
  const committeeLocked = committeeManage && !hrEdit && sessionCommittee?.locked === true;
  // PW-3743 — 위원회를 불러오는 동안은 고칠 수 있는지 아직 모른다. 위원에게 편집 모양이 잠깐 보이지 않게 조회 전용으로 둔다.
  const committeeReadOnly =
    committeeManage &&
    !hrEdit &&
    (!sessionCommittee || committeeLocked || sessionCommittee.canManage === false);
  // PW-3743 — 조회 전용은 위원회 명단(서버 순서 = 위원장 → 합류일) 그대로, 고칠 수 있으면 후보 전체(검색 반영).
  // 후보 목록에서 거르지 않는다 — 서버가 퇴사 예정자를 후보에서 빼고, 위원에게는 후보를 주지 않는다.
  // 후보에 있으면 직무 구분 · 퇴사 예정 표시만 덧붙인다.
  const listedCommitteeCandidates = committeeReadOnly
    ? [...committeeMemberOf.values()].map((m) => {
        const c = committeeCandidates.find((x) => x.id === m.userId);
        return { ...c, id: m.userId, name: m.name, dept: m.dept ?? c?.dept ?? null, kind: c?.kind ?? m.kind };
      })
    : visibleCommitteeCandidates;
  const committeeListEnd =
    committeeServerSearch && !committeeReadOnly
      ? { ...committeeServerSearch, loading: committeeServerSearch.loading || committeeSearchBehind }
      : null;
  const committeeListOpenEnded =
    !!committeeListEnd && (committeeListEnd.loading || committeeListEnd.loadError || committeeListEnd.hasMore);
  const manageSession = committeeManage && sessionCommittee
    ? calibSessions.find((x) => x.id === sessionCommittee.sessionId) ?? null
    : null;
  // §10.G.2-D PW-3743 — 조회 전용 창 머리 줄: 제목 · 개최일 · 대상자 N명(없는 칸은 뺀다).
  const manageHeadLine = manageSession
    ? [
        manageSession.name,
        createDate ? fmtDate(createDate) : null,
        typeof manageSession.memberCount === 'number'
          ? fmt(L.cwManageHeadTargets, { n: manageSession.memberCount })
          : null,
      ].filter(Boolean).join(' · ')
    : '';
  /** PW-3743 — 카드 버튼 «위원 선정/수정»: 인사 담당자(만들 수 있는 사람) · 세션 «예정». */
  // 세션은 첫 조정 때에야 draft 를 벗는다 — 사이클의 캘리브레이션 시작도 본다(서버 committee-config 와 같은 판정).
  const hrPreStartEdit = (sess) => canCreateSession && !calibrationStarted && sess.status === 'draft';
  // PW-3743 · §10.G.2-D «로딩: 액션 버튼 disabled» — 고칠 사람(위원장 · 시작 전 인사 담당자)에게만 꺼진 버튼을 둔다. 위원에게는 편집 컨트롤이 없다.
  const pendingSession = committeeManage && !sessionCommittee && !committeeLoadFailed
    ? calibSessions.find((x) => x.id === manageSid) ?? null
    : null;
  const pendingHrEdit = !!pendingSession && hrPreStartEdit(pendingSession);
  const pendingEditor = pendingHrEdit || (!!onTransferChair && pendingSession?.myRole === 'chair' && pendingSession.status !== 'closed');
  /* PW-1610 — 서버가 조직도 위쪽 조직장(leadersAbove)을 줄 때만 버튼을 띄운다. */
  const canAutoAssign = !committeeManage && scopeRoster.some((m) => Array.isArray(m.leadersAbove));
  /* 위쪽 조직장 전부(이미 고른 사람 포함) — 0명이면 «없다», 남은 게 0명이면 «다 넣었다»를 가른다. */
  const autoCommitteeAll = canAutoAssign
    ? autoCommitteeIdsOf(
        createRoster.map((m) => ({ id: m.memberId, leadersAbove: m.leadersAbove })),
        committeeCandidates.map((c) => c.id),
        new Set(),
      )
    : [];
  const autoCommitteeIds = autoCommitteeAll.filter((id) => !createCommitteeSet.has(id));
  // 체크가 풀린 위원 중 조정 이력이 있는 사람 — 저장 전에 경고를 보여준다.
  const droppedWithHistory = useMemo(() => {
    if (!committeeManage) return [];
    const keep = new Set(createCommittee);
    return activeCommittee.filter(
      (m) => !keep.has(m.userId) && (m.adjustmentCount ?? 0) > 0,
    );
  }, [committeeManage, createCommittee, activeCommittee]);
  const adjustmentOf = useMemo(
    () =>
      new Map(
        (sessionCommittee?.members ?? []).map((m) => [
          m.userId,
          m.adjustmentCount ?? 0,
        ]),
      ),
    [sessionCommittee],
  );
  const committeeDirty = useMemo(() => {
    if (!committeeManage) return true;
    const before = activeCommittee.map((m) => m.userId).slice().sort();
    const after = createCommittee.slice().sort();
    return (
      before.length !== after.length || before.some((id, i) => id !== after[i])
    );
  }, [committeeManage, activeCommittee, createCommittee]);
  const dateDirty = committeeManage && createDate !== savedSessionDate;

  /**
   * PW-134 위원장 이양 — 위원장을 명단에서 빼면 **이어받을 사람을 사람이 고른다.**
   *
   * 누가 위원장인지는 서버가 준 `chairUserId` 로만 판단한다. 예전에는 명단 첫 사람을
   * 위원장으로 그렸는데(아래 `idx === 0` 배지), 그 규칙대로 이양 대상을 정하면 사용자가
   * 고르지 않은 사람이 조용히 위원장이 된다.
   */
  const chairUserId = sessionCommittee?.chairUserId ?? null;
  const [chairTransferPick, setChairTransferTo] = useState('');
  const chairDropped =
    committeeManage && !!chairUserId && !createCommittee.includes(chairUserId);
  /** 저장 후에도 위원회에 남는, 조정 권한을 가질 수 있는 위원만 후보다. */
  const chairTransferOptions = useMemo(() => {
    if (!chairDropped) return [];
    const keep = new Set(createCommittee);
    return activeCommittee.filter(
      (m) =>
        m.userId !== chairUserId &&
        keep.has(m.userId) &&
        m.role !== 'hr_observer',
    );
  }, [chairDropped, createCommittee, activeCommittee, chairUserId]);
  /**
   * 고른 대상이 후보에서 빠지면(그 사람도 체크 해제) 선택이 없는 것으로 친다.
   * effect 로 state 를 되돌리지 않고 **렌더에서 파생**한다 — 되돌리는 방식은 한 프레임
   * 동안 "사라진 이름이 선택된 채 저장이 열린" 상태를 만든다.
   */
  const chairTransferTo = chairTransferOptions.some(
    (m) => m.userId === chairTransferPick,
  )
    ? chairTransferPick
    : '';
  const chairNameOf = (userId) =>
    (sessionCommittee?.members ?? []).find((m) => m.userId === userId)?.name ??
    '';
  /**
   * §3.4③ 위원장 이양(제외 없이 교체). 명단 편집과 섞지 않으려고 **고친 것이 없을 때만**
   * 연다 — 체크를 바꾼 채 넘기면 저장 전 명단과 넘긴 뒤 명단이 어긋난다.
   */
  const [directTransferPick, setDirectTransferPick] = useState('');
  const [directTransferConfirming, setDirectTransferConfirming] =
    useState(false);
  const directTransferOptions = useMemo(
    () =>
      committeeManage && chairUserId
        ? activeCommittee.filter(
            (m) => m.userId !== chairUserId && m.role !== 'hr_observer',
          )
        : [],
    [committeeManage, chairUserId, activeCommittee],
  );
  const directTransferTo = directTransferOptions.some(
    (m) => m.userId === directTransferPick,
  )
    ? directTransferPick
    : '';
  const showDirectTransfer =
    committeeManage &&
    (!!onTransferChair || hrEdit) &&
    !committeeReadOnly &&
    !committeeDirty &&
    directTransferOptions.length > 0;

  /**
   * 저장 실패를 모달 안에서 말한다. 예전에는 저장 클릭과 동시에 모달을 닫아서, 서버가
   * 거부해도(위원 최소 1명·확정 완료 등) 화면에는 "아무 일도 안 일어난 것" 으로 보였다.
   */
  const [committeeError, setCommitteeError] = useState('');
  const [committeeSaving, setCommitteeSaving] = useState(false);
  /** 서버 «세션 통째 고치기»에 싣는 값 — 만들기 창과 같은 칸 · 위원 순서는 첫 사람이 위원장. */
  const sessionConfigOf = (committeeUserIds) => {
    // «세션 정보» 칸이 보이지 않는 조건(조직 단위 · 옛 직책)은 그대로 실어 보낸다 — 통째 교체라 빠지면 지워진다.
    const base = calibSessions.find((x) => x.id === sessionCommittee?.sessionId)?.scope ?? {};
    const { departments: _d, jobLevels: _j, ...scope } = base;
    if (createDepts.length > 0) scope.departments = createDepts;
    if (createLevels.length > 0) scope.jobLevels = createLevels;
    return {
      name: createName.trim(),
      scope,
      addedMemberIds: createAdded,
      excludedMemberIds: createExcluded,
      scheduledDate: createDate || null,
      adjustmentMode: createMode,
      committeeUserIds,
    };
  };
  const infoInvalid =
    !createName.trim() || !!peopleState || (scopeRoster.length > 0 && createRoster.length === 0);
  const saveSessionInfo = () => {
    if (!sessionCommittee || infoInvalid) return;
    setInfoSaving(true);
    setInfoState('');
    // 명단은 저장된 그대로 싣는다 — 위원 추가 · 제외는 창 아래 [저장](제외 확인 포함)이 맡는다.
    Promise.resolve(
      onSaveSessionConfig?.(sessionCommittee.sessionId, sessionConfigOf(activeCommittee.map((m) => m.userId))),
    ).then(
      inThisWindow(() => { setInfoSaving(false); setInfoState('saved'); }),
      inThisWindow((err) => { setInfoSaving(false); failInfo('failed', err, L.cwInfoSaveFailed); }),
    );
  };
  /**
   * §10.G.2-D 일반 위원 제외 — 저장 전에 「{이름}을 위원회에서 제외합니다…」를 한 번 보이고 다시 눌러야
   * 저장한다. 위원장 제외는 이양 대상 고르기가 그 확인을 대신한다.
   */
  const [removeConfirming, setRemoveConfirming] = useState(false);
  const removedMembers = useMemo(() => {
    if (!committeeManage) return [];
    const keep = new Set(createCommittee);
    return activeCommittee.filter((m) => !keep.has(m.userId) && m.userId !== chairUserId);
  }, [committeeManage, createCommittee, activeCommittee, chairUserId]);

  const openCreateModal = () => {
    setShowCreate(true);
    setCreateName('');
    setCreateDepts([]);
    setCreateLevels([]);
    setCreateCommittee([]);
    setCommitteeSearch('');
    onOpenCreateModal?.();
  };
  const openManageModal = (sid) => {
    setShowCreate(true);
    setCommitteeManage(true);
    setCommitteeSearch('');
    setCreateCommittee([]);
    seededSessionRef.current = null;
    infoSeededRef.current = null;
    setManageSid(sid);
    onOpenCommittee?.(sid);
  };
  // PW-3743 — 박스 목록의 «＋ 위원회 생성» · «위원 선정/수정»으로 들어오면 그 창을 한 번 연다(세션 목록이 온 뒤).
  const openedOnMountRef = useRef(false);
  useEffect(() => {
    if (!openOnMount || openedOnMountRef.current) return undefined;
    const create = openOnMount.kind === 'create' && canCreateSession;
    const sid = openOnMount.kind === 'manage' && onOpenCommittee
      && calibSessions.some((x) => x.id === openOnMount.sessionId) ? openOnMount.sessionId : null;
    if (!create && !sid) return undefined;
    // 효과 안에서 바로 상태를 바꾸면 렌더가 이어서 돈다(react-hooks/set-state-in-effect) — 다음 틱에 연다.
    // 표시(ref)는 실제로 연 뒤에 세운다: StrictMode 가 효과를 걷었다 다시 걸어도 한 번은 열린다.
    const timer = setTimeout(() => {
      openedOnMountRef.current = true;
      if (create) openCreateModal();
      else openManageModal(sid);
    }, 0);
    return () => clearTimeout(timer);
  }, [openOnMount, canCreateSession, calibSessions, onOpenCommittee, openCreateModal, openManageModal]);
  const closeCreateModal = () => {
    onCommitteeModalClosed?.();
    setShowCreate(false);
    setCommitteeManage(false);
    setRemoveConfirming(false);
    setCreateDate('');
    setCreateMode('chair_only');
    setDirectTransferPick('');
    setDirectTransferConfirming(false);
    setCreateAdded([]);
    setCreateExcluded([]);
    setCreateRosterSearch('');
    setCreateAddSearch('');
    setChairTransferTo('');
    setCommitteeError('');
    setInfoState('');
    setInfoSaving(false);
    windowSeqRef.current += 1;
    setCommitteeSaving(false);
    seededSessionRef.current = null;
    infoSeededRef.current = null;
  };
  const doneCount = completedCount ?? selfSubmittedCount;
  const submitPct = totalParticipants > 0 ? Math.round((100 * doneCount) / totalParticipants) : 0;
  // [PW-2692] 정책 §4.A.2-A — N = 평가가 끝나지 않은 피평가자(대상 − 완료). 리마인드 받을 사람(M)은 아래 목록 줄 수.
  const unfinishedCount = Math.max(0, totalParticipants - doneCount);
  const prevPctByKey = new Map((previousCycle?.gradeDistribution ?? []).map((d) => [d.gradeKey, d.pct]));
  // PW-1047 ③ 막대 길이는 «전체 대비 %» — 가이드 점선·지난 평가 눈금과 같은 자로 잰다.
  const distTotal = gradeDistribution.reduce((n, d) => n + (d.count ?? 0), 0);
  // PW-2787 — 등급 분포의 미제출 = 평가 대상 − 최종 등급이 정해진 사람(본인 제외 규칙은 서버가 두 수에 똑같이 건다).
  const distPendingN = Math.max(0, totalParticipants - distTotal);
  const distPct = (d) => (d.pct != null ? d.pct : distTotal > 0 ? Math.round((100 * (d.count ?? 0)) / distTotal) : 0);
  const hasDistGuide = gradeDistribution.some((d) => d.guidelinePct != null);
  // 지난 평가보다 5%p 이상 움직인 등급만 범례에 적는다 — 전부 적으면 눈금을 보는 이유가 없어진다.
  // [PW-1466] 정책 §4.A.4 — 탁월 비율이 가이드의 2배를 넘었나.
  const excellentOverGuide =
    excellentGuidelinePct != null && excellentGuidelinePct > 0 && excellentPct > 2 * excellentGuidelinePct;
  // [PW-1466] 정책 §15.2 S4 — 분포 아래 해설: 직전 대비 최상위 등급 비율 변화 + 가이드 대비 차이.
  const distNote = [];
  const topGrade = gradeDistribution[0];
  if (topGrade && previousCycle && Number.isFinite(previousCycle.excellentPct)) {
    const d = excellentPct - previousCycle.excellentPct;
    distNote.push(
      fmt(d > 0 ? L.distNotePrevUp : d < 0 ? L.distNotePrevDown : L.distNotePrevSame, {
        grade: topGrade.label,
        delta: Math.abs(d),
      }),
    );
  }
  // PW-2786 — 가이드 대비 차이(§15.2 S4)는 등급 칸 «가이드라인보다 N%p 낮음»이 말한다. 여기엔 직전 대비만 남는다.
  // 2026-12-09 시안 — 머리 판 화면의 분포 해석 한 줄: 직전 대비(위 distNote) + 최상위 등급의 가이드 대비(dashboard-summary.html commentary).
  const dashInsight = (() => {
    const parts = [...distNote];
    if (topGrade && excellentGuidelinePct != null) {
      const d = excellentPct - excellentGuidelinePct;
      parts.push(
        fmt(d > 0 ? L.dashGuideAbove : d < 0 ? L.dashGuideBelow : L.dashGuideSame, {
          guide: excellentGuidelinePct,
          delta: Math.abs(d),
        }),
      );
    }
    return parts.join(' ');
  })();
  // [PW-1466] 정책 §7.D.3 — 조정 내역(전→후 쌍별 건수)의 순변화가 조정 전후 분포 차이와 같아야 그린다.
  const calibMismatch = (() => {
    if (!calibResult || !Array.isArray(calibResult.adjustments)) return false;
    const net = new Map();
    for (const adj of calibResult.adjustments) {
      net.set(adj.fromGradeKey, (net.get(adj.fromGradeKey) ?? 0) - adj.count);
      net.set(adj.toGradeKey, (net.get(adj.toGradeKey) ?? 0) + adj.count);
    }
    const afterOf = new Map(calibResult.after.map((a) => [a.gradeKey, a.count]));
    const keys = new Set([...net.keys(), ...calibResult.before.map((b) => b.gradeKey)]);
    return [...keys].some((k) => {
      const before = calibResult.before.find((b) => b.gradeKey === k)?.count ?? 0;
      return (afterOf.get(k) ?? 0) - before !== (net.get(k) ?? 0);
    });
  })();
  const distMovers = previousCycle
    ? gradeDistribution
        .map((d) => {
          const prev = prevPctByKey.get(d.gradeKey);
          return prev == null ? null : { label: d.label ?? gradeLabels[d.gradeKey] ?? d.gradeKey, delta: distPct(d) - prev };
        })
        .filter((m) => m && Math.abs(m.delta) >= 5)
    : [];

  // §4.A 미제출자 리마인드 모달 — pendingCount = 리마인드 받을 사람(M, 작성자 줄 수)
  const pendingCount = nonSubmitterCount ?? nonSubmitters.length;
  // PW-1809 — 독촉 손잡이가 없으면(끝난 평가 등) 카드를 누를 수 없다. 창이 열리고 [발송]이 거절되는 일을 막는다.
  const canRemind = pendingCount > 0 && Boolean(onSendReminders);
  const [showRemind, setShowRemind] = useState(false);
  // null = 아직 고르지 않음 → 보낼 수 있는 사람 모두(명단이 창을 연 뒤에 와도 모두 골라진 채로 시작한다).
  const [picked, setSelected] = useState(null);
  const [sent, setSent] = useState(() => new Set());
  const [remindBusy, setRemindBusy] = useState(false);
  // [PW-1054] { sent, skipped } — 토스트는 «고른 수»가 아니라 서버가 실제로 보낸 수를 적는다.
  const [remindToast, setRemindToast] = useState(null);
  const [remindError, setRemindError] = useState(''); // TC-202 발송 실패 토스트
  // [PW-975] 서버가 «회사 전체에서 꺼져 있어» 보내지 않았다고 돌려줬다 — 0명 발송이 아니다.
  const [remindBlocked, setRemindBlocked] = useState(false);
  // 모달 오픈 시각(재발송 가드 기준) — 이벤트 핸들러에서 캡처(렌더 중 Date.now 회피).
  const [remindOpenedAt, setRemindOpenedAt] = useState(0);
  const pendingTypeLabel = (t) =>
    t === 'peer' ? L.pendingPeer : t === 'manager' ? L.pendingManager : L.pendingSelf;
  const recentlyReminded = (iso) =>
    iso && remindOpenedAt ? remindOpenedAt - new Date(iso).getTime() < 24 * 3600 * 1000 : false;

  const openRemind = () => {
    if (!canRemind) return;
    setRemindOpenedAt(Date.now());
    setSelected(null);
    setShowRemind(true);
    onNeedNonSubmitters?.();
  };
  const selectableIds = nonSubmitters.filter((n) => !sent.has(n.memberId)).map((n) => n.memberId);
  const selected = picked ?? new Set(selectableIds);
  const toggleOne = (id) =>
    setSelected((prev) => {
      const next = new Set(prev ?? selectableIds);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  const allSelected = selectableIds.length > 0 && selectableIds.every((id) => selected.has(id));
  const toggleAll = () =>
    setSelected(allSelected ? new Set() : new Set(selectableIds));
  const handleSend = async () => {
    const ids = [...selected];
    if (ids.length === 0 || !onSendReminders) return;
    setRemindBusy(true);
    setRemindError('');
    setRemindBlocked(false);
    setRemindToast(null);
    try {
      /* [PW-1054] 서버는 24시간 안에 받은 사람을 조용히 건너뛰고 따로 센다. 결과를 돌려주면
         그 값을 쓴다 — 고른 수로 「N명에게 발송」이라 하면 실제보다 많이 보낸 것처럼 보이고,
         건너뛴 사람까지 「발송됨」으로 잠기면 이번에 안 간 사람을 다시 고를 수도 없다.
         결과가 없는 소비 측은 종전대로 고른 사람 전부를 보낸 것으로 본다. */
      const result = await onSendReminders(ids);
      /* [PW-975] 아무에게도 안 갔다 — 「0명에게 발송」으로 적지 않고, 고른 사람도 잠그지 않는다
         (관리자가 다시 켜면 그대로 다시 보낼 수 있게 선택을 둔다). */
      if (result?.blockedReason) {
        setRemindBlocked(true);
        return;
      }
      const sentIds = Array.isArray(result?.memberIds) ? result.memberIds : ids;
      const sentCount = typeof result?.sent === 'number' ? result.sent : sentIds.length;
      const skippedCount = typeof result?.skipped === 'number' ? result.skipped : 0;
      const optedOutCount = typeof result?.optedOut === 'number' ? result.optedOut : 0;
      setSent((prev) => new Set([...prev, ...sentIds]));
      setSelected(new Set());
      /* [PW-1958] 소비 측이 결과를 자기 알림 한 줄로 이미 알렸으면(`notified`) 여기 알림을 또 띄우지
         않는다 — 두 알림이 겹쳐 «N명 발송»과 경고가 따로 뜬다. */
      if (!result?.notified) {
        setRemindToast({ sent: sentCount, skipped: skippedCount, optedOut: optedOutCount });
      }
    } catch (e) {
      // TC-202 실패 시 전역 에러 대신 에러 토스트(선택 유지 → 재시도 가능).
      // 앱이 이미 알린 실패(이용 정지 등)는 토스트를 겹쳐 띄우지 않는다(PW-2907).
      setRemindError(appFailureText(e, L.remindErrorToast));
    } finally {
      setRemindBusy(false);
    }
  };

  const reportState = !report
    ? 'notGenerated'
    : report.isPublished
      ? 'published'
      : 'generated';
  const reportBadge =
    reportState === 'published'
      ? L.reportPublished
      : reportState === 'generated'
        ? L.reportGenerated
        : L.reportNotGenerated;

  const tabs = [
    { key: 'overview', label: L.tabOverview },
    { key: 'dept', label: L.tabDept },
    { key: 'leaderPattern', label: L.tabLeaderPattern },
    { key: 'calib', label: L.tabCalib },
    { key: 'exec', label: L.tabExec },
    { key: 'integrated', label: L.tabIntegrated },
    ...(showCalibWorkTab ? [{ key: 'calib_work', label: L.tabCalibWork }] : []),
  ];
  // 고른 탭이 아직 안 열린 단계면 열린 첫 탭을 보인다 — 하나도 안 열렸으면 아무 탭도 그리지 않는다.
  const shownTab = workspaceOnly || tabOpen(tab) ? tab : (tabs.find((t) => tabOpen(t.key))?.key ?? null);

  const hasCompetencyGap = execSummary?.hasCompetencyItems !== false && execSummary?.competencyGapPoints != null;
  const competencyGapList = hasCompetencyGap && (
    <EvalCompetencyGapList
      L={L}
      people={integrated}
      points={execSummary.competencyGapPoints}
      pending={peopleState && (
        <SummaryListPending L={L} state={peopleState} onRetry={onNeedPeople} testId="evs-j1-gap" />
      )}
    />
  );
  const peoplePending = peopleState ? (
    <SummaryListPending L={L} state={peopleState} onRetry={onNeedPeople} testId="evs-people" />
  ) : null;
  const needsPeople =
    shownTab === 'integrated' ||
    (shownTab === 'exec' && hasCompetencyGap && (!!headCard || execSection === 'j1')) ||
    (shownTab === 'exec' && (!!headCard || execSection === 'j3') && nineBox?.assessedCount > 0 && nineBox.viewableCount !== 0) ||
    showNineBox ||
    (showCreate && (!committeeManage || hrEdit));
  const needPeopleRef = useRef(onNeedPeople);
  useEffect(() => { needPeopleRef.current = onNeedPeople; });
  useEffect(() => {
    if (needsPeople) needPeopleRef.current?.();
  }, [needsPeople]);

  // §6.C 경향 배너 버킷 + 색.
  const tendencyMeta = {
    lenient: { label: L.lpBannerLenient, tone: 'amber' },
    strict: { label: L.lpBannerStrict, tone: 'red' },
    balanced: { label: L.lpBannerBalanced, tone: 'green' },
  };
  const patternBuckets = ['lenient', 'strict', 'balanced'].map((key) => ({
    key,
    ...tendencyMeta[key],
    leaders: leaderPatterns.filter((p) => p.tendency === key),
  }));
  const lenientMajority =
    leaderPatterns.length > 0 &&
    patternBuckets[0].leaders.length > leaderPatterns.length / 2;
  const tagOf = (t) =>
    t === 'lenient' ? L.lpTagLenient : t === 'strict' ? L.lpTagStrict : t === 'balanced' ? L.lpTagBalanced : L.lpTagNa;
  // PW-2691 — 경향 판정이 없는 리더는 딱지 없이 «—» 글(예전엔 «-» 회색 알약이라 무엇인지 몰랐다).
  const tendencyCell = (p) => (tendencyMeta[p.tendency] ? (
    <StatusBadge className={`evs-lp-tag tone-${tendencyMeta[p.tendency].tone}`}>{tagOf(p.tendency)}</StatusBadge>
  ) : (
    <span className="evs-lp-tag-none" data-testid="evs-lp-tag-none"></span>
  ));
  // PW-2691 — 관대화·엄격화·균형: 색 칠한 큰 칸 대신 다른 숫자 칸과 같은 흰 칸 + 이름 상태 딱지.
  const renderPatternBanner = (testId) => (
    <div className="evs-kpis evs-lp-banner" data-testid={testId}>
      {patternBuckets.map((b) => (
        <div className="evs-kpi evs-lp-card" key={b.key} data-testid={testId ? `evs-lp-bucket-${b.key}` : undefined}>
          <span className="evs-kpi-label evs-lp-card-label">
            <StatusBadge className={`evs-lp-tag tone-${b.tone}`}>{b.label}</StatusBadge>
          </span>
          <span className="evs-kpi-value evs-lp-card-count">{b.leaders.length}<span className="evs-kpi-unit">{L.unit}</span></span>
          <span className="evs-kpi-sub evs-lp-card-names">{b.leaders.length ? b.leaders.map((l) => l.name).join(', ') : ''}</span>
        </div>
      ))}
    </div>
  );
  // PW-3605 · 정책서 §6.C.2 — 리더 줄 «조정된 인원»은 조정된 사람 수 + 상향·하향 내역 «2명 (▲1 · ▼1)».
  //   순변화(올린 수 − 내린 수) 하나는 쓰지 않는다. 0 인 쪽은 적지 않고, 조정된 사람이 0명이면 비운다.
  const calibAdjustedOf = (p) => (p.calibUp ?? 0) + (p.calibDown ?? 0);
  const calibAdjustedText = (p) => {
    const up = p.calibUp ?? 0;
    const down = p.calibDown ?? 0;
    if (up + down === 0) return null;
    return (
      <>
        {up + down}{L.unit} (
        {up > 0 && <span className="evs-lp-delta is-up">▲{up}</span>}
        {up > 0 && down > 0 && ' · '}
        {down > 0 && <span className="evs-lp-delta is-down">▼{down}</span>}
        )
      </>
    );
  };
  // withCalibBadge — 탭 F 경영진 J2 리더 카드(§9.F.3). 캘리브레이션을 끈 사이클은 배지를 그리지 않는다(S7 OFF).
  const renderPatternRows = (withTestId, withCalibBadge = false) => (
    <div className="evs-lp-list">
      {leaderPatterns.map((p) => (
        <div className="evs-lp-row" key={p.leaderId} data-testid={withTestId ? 'evs-lp-row' : undefined}>
          <div className="evs-lp-row-head">
            <span className="evs-lp-lead">
              <span className="evs-leader-avatar" style={{ position: 'relative' }}>{(p.name || '?').slice(0, 1)}<AvatarPhoto photo={p.avatar} name={p.name} /></span>
              <span className="evs-leader-name">{p.name || p.leaderId}</span>
              <span className="evs-lp-dept">{p.dept}</span>
            </span>
            {withCalibBadge && calibrationEnabled ? (
              <span className="evs-lp-row-tail">
                {tendencyCell(p)}
                {calibAdjustedOf(p) > 0 && (
                  <span className="evs-lp-adjusted evs-lp-adjusted-badge" data-testid="evs-exec-j2-calib">{calibAdjustedText(p)}</span>
                )}
              </span>
            ) : tendencyCell(p)}
          </div>
          <div className="evs-lp-bar" role="img" aria-label={p.gradeDistribution.map((g) => `${g.label} ${g.pct}%`).join(', ')}>
            {p.gradeDistribution.map((g, i) => (
              g.pct > 0 && (
                <span key={g.gradeKey} className={`evs-lp-seg ${segClass(i, p.gradeDistribution.length)}`} style={{ width: `${g.pct}%` }} />
              )
            ))}
          </div>
          <div className="evs-lp-legend">
            {/* PW-2786 — 위쪽 색 점 범례 대신 숫자를 그 등급 색 글자로(글자 색이 범례다). */}
            {p.gradeDistribution.map((g, i) => (
              <span className={`evs-lp-legend-item ${segClass(i, p.gradeDistribution.length)}`} key={g.gradeKey} data-testid={withTestId ? 'evs-lp-legend-item' : undefined}>{g.label} {g.pct}%</span>
            ))}
          </div>
        </div>
      ))}
    </div>
  );

  // §5.B 부서별 — 달성률 내림차순 랭킹 + 히트맵 셀 명도.
  // PW-3246 §5.B.6 — «비공개»(null) 부서는 맨 아래, 그런 부서끼리는 이름순.
  const rankedDepts = [...deptStats].sort((a, b) => {
    if (a.avgAchieve == null || b.avgAchieve == null) {
      if (a.avgAchieve != null) return -1;
      if (b.avgAchieve != null) return 1;
      return String(a.dept).localeCompare(String(b.dept), 'ko');
    }
    return b.avgAchieve - a.avgAchieve;
  });
  const okrHiddenNotice = okrHiddenCount > 0 && (
    <p className="evc-summary" role="status" data-testid="evs-okr-hidden-notice">
      {fmt(L.okrHiddenNotice, { count: okrHiddenCount })}
    </p>
  );
  // PW-2691 — 히트맵 칸: 브랜드 연초록 네 단계(0 은 옅은 회색), 글은 늘 진한 색이라 숫자가 읽힌다.
  const heatStep = (pct) => (pct <= 0 ? 0 : pct < 25 ? 1 : pct < 50 ? 2 : pct < 75 ? 3 : 4);
  const segClass = (i, n) => (i === 0 ? 'seg-top' : i === n - 1 ? 'seg-bottom' : 'seg-mid');
  // PW-1047 ② 가이드를 10%p 넘게 넘은 부서만 칠한다 — 모든 줄이 칠해지면 어느 부서를 봐야 할지 안 보인다.
  const DEPT_GUIDE_ALERT_PP = 10;
  const vsGuideOver = (delta) => delta > DEPT_GUIDE_ALERT_PP;
  const prStatusMeta = {
    draft: { label: L.prStatusDraft, tone: 'neutral' },
    submitted: { label: L.prStatusSubmitted, tone: 'amber' },
    committee_review: { label: L.prStatusCommittee, tone: 'accent' },
    approved: { label: L.prStatusApproved, tone: 'green' },
    rejected: { label: L.prStatusRejected, tone: 'red' },
  };

  // [PW-1466] 통합 요약 생성 중인 사람·실패한 사람 — 요청 동안만 화면이 든다(§8.5 «생성 중»).
  const [summaryBusy, setSummaryBusy] = useState(() => new Set());
  const [summaryFailed, setSummaryFailed] = useState(() => new Set());
  const markSet = (setter, id, on) =>
    setter((prev) => {
      const next = new Set(prev);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });
  const runGenerate = async (memberId, regenerate) => {
    if (!onGenerateSummary || summaryBusy.has(memberId)) return;
    markSet(setSummaryBusy, memberId, true);
    markSet(setSummaryFailed, memberId, false);
    try {
      await onGenerateSummary(memberId, { regenerate });
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(e)) markSet(setSummaryFailed, memberId, true);
    } finally {
      markSet(setSummaryBusy, memberId, false);
    }
  };
  const runReview = async (memberId) => {
    if (!onCompleteSummaryReview || summaryBusy.has(memberId)) return;
    markSet(setSummaryBusy, memberId, true);
    try {
      await onCompleteSummaryReview(memberId);
    } finally {
      markSet(setSummaryBusy, memberId, false);
    }
  };
  const summaryStatusOf = (memberId, status) =>
    summaryBusy.has(memberId) ? 'generating' : status || 'none';
  const summaryStatusLabel = (st) =>
    st === 'generating'
      ? L.reStatusGenerating
      : st === 'unreviewed'
        ? L.reStatusUnreviewed
        : st === 'reviewed'
          ? L.reStatusReviewed
          : L.reStatusNone;

  // PW-2684 — 리더별 제출 현황 검색(이름·부서).
  const leaderQ = leaderQuery.trim().toLowerCase();
  const shownLeaders = leaderQ
    ? leaderStats.filter((s) => `${s.noLeader ? L.leaderNone : s.name || ''} ${s.dept || ''}`.toLowerCase().includes(leaderQ))
    : leaderStats;
  // PW-2684 — 피평가자 목록 검색(이름·부서).
  const revieweeQ = revieweeQuery.trim().toLowerCase();
  const shownReviewees = revieweeQ
    ? integrated.filter((m) => `${m.name || ''} ${m.dept || ''}`.toLowerCase().includes(revieweeQ))
    : integrated;
  // §8 피평가자 목록 — 부서 그룹핑 + 이름 가나다.
  const revieweeGroups = (() => {
    const byDept = new Map();
    for (const m of shownReviewees) {
      const d = m.dept || L.reDeptUnassigned;
      if (!byDept.has(d)) byDept.set(d, []);
      byDept.get(d).push(m);
    }
    return [...byDept.entries()]
      .sort((a, b) => a[0].localeCompare(b[0], 'ko'))
      .map(([dept, members]) => ({
        dept,
        members: members.sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ko')),
      }));
  })();
  const gradeSeg = (label) => {
    const idx = gradeDistribution.findIndex((d) => (d.label ?? d.gradeKey) === label);
    if (idx < 0) return 'seg-mid';
    return idx === 0 ? 'seg-top' : idx === gradeDistribution.length - 1 ? 'seg-bottom' : 'seg-mid';
  };

  const showHeadCard = !!headCard && !workspaceOnly;
  // 어필 한 건 줄 — 조견표 위 인박스(세션 이름 있음)와 PW-3741 세션 안 카드 묶음(세션 이름 없음 · 고르면 옆 패널)이 같이 쓴다.
  const renderAppealRow = (a, { withSession = false, selected = false } = {}) => (
                        <button
                          type="button"
                          key={a.id}
                          className={`evs-cw-appeal${selected ? ' is-selected' : ''}`}
                          aria-pressed={cwAppealInSession ? selected : undefined}
                          onClick={() => (selected ? closeAppeal() : onSelectAppeal?.(a.id))}
                          data-testid="evs-cw-appeal"
                        >
                          <StatusBadge className="evs-cw-appeal-badge" data-status={a.status}>
                            {appealWaitingText(a.status, L, a.noDecider)}
                          </StatusBadge>
                          <AppealSourceBadge source={a.source} L={L} />
                          <div className="evs-cw-appeal-main">
                            <div className="evs-cw-appeal-name">
                              {a.memberName}
                              <span className="evs-cw-appeal-sub">
                                {[a.job, a.team].filter((v) => v && String(v).trim()).map((v) => ` · ${v}`).join('')}
                              </span>
                            </div>
                            <div className="evs-cw-appeal-meta" data-testid="evs-cw-appeal-meta">
                              {/* §7.5 인박스 줄 — 세션 · 전→후 · 제출 매니저 · 시각 */}
                              {withSession && (a.sessionName || L.cwAppealNoSession) ? `${a.sessionName || L.cwAppealNoSession} · ` : ''}
                              {a.fromGradeLabel && a.toGradeLabel
                                ? <>{a.fromGradeLabel} <span className="ev-flow-arrow" aria-hidden="true"><ArrowRightIcon size={12} /></span> {a.toGradeLabel}{' · '}</>
                                : ''}
                              {a.source === 'member_objection'
                                ? appealRaiserText(a, L)
                                : `${a.raisedByName ? `${a.raisedByName} ` : ''}${L.cwAppealRaisedSuffix}`}
                              {a.createdAt ? ` · ${fmtDateTime(a.createdAt)}` : ''}
                              {/* pivit-work PW-2636 · §7.5.5 — 구성원 이의는 답변 기한을 목록에서 보인다(결정 입력자가 지키는 값). */}
                              {a.source === 'member_objection' && a.objection?.dueAt
                                ? ` · ${fmt(L.cwAppealObjectionDue, { date: objDate(a.objection.dueAt) })}`
                                : ''}
                            </div>
                          </div>
                          <span className="evs-cw-appeal-cta">{selected ? L.cwAppealPanelCloseCta : <>{L.cwAppealReviewCta}<ChevronRightIcon size={14} /></>}</span>
                        </button>
  );

  // §10.G5 어필 1인 재검토 — 인박스 자리 · 큰 창 · PW-3741 세션 표 옆 패널이 같이 쓴다.
  const renderAppealReview = () => {
                const appeal = gradeAppeals.find((a) => a.id === selectedAppealId);
                if (!appeal) return null;
                const decided = isAppealDecided(appeal.status);
                const gradeOpts = (appealGradeOptions ?? gradeDistribution).map((d) => ({
                  gradeKey: d.gradeKey,
                  label: d.label,
                }));
                // PW-966 — 결과를 받은 «뒤에» 메모를 비운다. 예전에는 보내자마자 비워서,
                // 실패하면 적은 검토 메모가 사라지고 안내도 없었다.
                const submit = (decision) => {
                  if (!reviewNote.trim() || reviewSaving) return;
                  setReviewError('');
                  setReviewSaving(true);
                  Promise.resolve(
                    onReviewAppeal?.(appeal.id, {
                      decision,
                      reviewNote: reviewNote.trim(),
                      newGradeKey:
                        decision === 'accept' ? reviewGrade || undefined : undefined,
                    }),
                  ).then(
                    () => {
                      if (openAppealRef.current !== appeal.id) return;
                      setReviewSaving(false);
                      setReviewNote('');
                      setReviewGrade('');
                    },
                    (err) => {
                      if (openAppealRef.current !== appeal.id) return;
                      setReviewSaving(false);
                      setReviewError(failureText(err, L.cwReviewFailed));
                    },
                  );
                };
                const statusTone = decided
                  ? appeal.status === 'accepted'
                    ? 'green'
                    : 'red'
                  : 'accent';
                // pivit-work PW-2636 · §7.5.5 — 출처 «구성원 이의» 건은 어필 내용·결정 칸을 공용 칸으로 바꾼다.
                const obj = appeal.source === 'member_objection' ? appeal.objection : null;
                // PW-3741 · spec-calibration §7.5.1 «결정 전 철회» — 철회된 이의는 머리 딱지도 «철회됨»(본문은 «본인이 철회했습니다»)
                const withdrawn = isObjectionWithdrawn(appeal);
                const statusText = decided
                  ? appealDecidedText(appeal, L)
                  : withdrawn
                    ? L.cwStatusWithdrawn
                    : appealWaitingText(appeal.status, L, appeal.noDecider);
                return (
                  <div className="evs-cw-review" data-testid="evs-cw-review">
                    <div className="evs-cw-review-head">
                      {/* 큰 창으로 뜨면 돌아가기는 창의 닫기 X 가 맡는다 */}
                      {!cwAppealModal && !cwAppealInSession && (
                      <button
                        type="button"
                        className="evc-btn is-ghost"
                        onClick={closeAppeal}
                        data-testid="evs-cw-appeal-back"
                      >
                        {L.cwBackToInbox}
                      </button>
                      )}
                      <div className="evs-cw-review-title">
                        {L.cwAppealTitle} · {appeal.memberName}
                      </div>
                      <span className="evs-cw-review-sub">
                        {[appeal.job, appeal.team].filter((v) => v && String(v).trim()).join(' · ')}
                      </span>
                      <StatusBadge
                        className={
                          decided
                            ? `evs-cw-status tone-${statusTone} evs-cw-review-status`
                            : withdrawn
                              ? 'evs-cw-status tone-muted evs-cw-review-status'
                              : 'evs-cw-appeal-badge evs-cw-review-status'
                        }
                      >
                        {statusText}
                      </StatusBadge>
                      {/* PW-3741 · summary.policy §10.G.2 «옆 패널» — 위 오른쪽 [닫기](닫으면 표만 남는다) */}
                      {cwAppealInSession && (
                        <Button
                          variant="ghost"
                          size="sm"
                          
                          onClick={closeAppeal}
                          data-testid="evs-cw-appeal-close"
                        >
                          {L.cwClose}
                        </Button>
                      )}
                    </div>
                    <div className="evc-card evs-cw-review-card">
                      <div className="evs-cw-review-grid">
                        <div>
                          <div className="evs-cw-review-k">{L.cwAppealRaisedBy}</div>
                          <div className="evs-cw-review-v">{appealRaiserText(appeal, L) || ''}</div>
                        </div>
                        <div>
                          <div className="evs-cw-review-k">{L.cwAppealFromTo}</div>
                          <div className="evs-cw-review-v">
                            {appeal.fromGradeLabel ? (
                              <StatusBadge className="evs-cw-badge tone-muted">
                                {appeal.fromGradeLabel}
                              </StatusBadge>
                            ) : !appeal.toGradeLabel && appeal.currentGradeLabel ? (
                              // pivit-work PW-2636 — 위원회가 조정하지 않은 등급에 낸 구성원 이의는 근거 기록이 없다.
                              // 빈칸 대신 지금 확정 등급을 보인다.
                              <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-review-current-grade">
                                {appeal.currentGradeLabel}
                              </StatusBadge>
                            ) : (
                              appeal.toGradeLabel ? L.noneLabel : ''
                            )}
                            {appeal.toGradeLabel ? (
                              <>
                                {' '}
                                <span className="ev-flow-arrow" aria-hidden="true"><ArrowRightIcon size={12} /></span>{' '}
                                <StatusBadge className="evs-cw-badge tone-accent">
                                  {appeal.toGradeLabel}
                                </StatusBadge>
                              </>
                            ) : null}
                          </div>
                        </div>
                      </div>
                      {obj ? (
                        /* 대상 · 사유 원문 · 증빙 · 공개 시작 단계(평가 라인 차수별 «보는지») · 의견(시각순) + 입력칸 */
                        <div data-testid="evs-cw-review-objection">
                          <ObjectionContent
                            item={obj}
                            showLine
                            fmtDate={objDate}
                            onDownload={(f) => onObjectionDownload?.(appeal, f)}
                            labels={objectionLabels}
                            opinionSlot={
                              obj.canOpinion && !obj.decision && !obj.withdrawnAt && obj.status !== 'withdrawn' ? (
                                <ObjectionOpinionInput
                                  key={appeal.id}
                                  onSubmit={(body) => Promise.resolve(onObjectionOpinion?.(appeal, body))}
                                  maxLength={objectionOpinionMaxLength}
                                  labels={objectionLabels}
                                />
                              ) : null
                            }
                          />
                        </div>
                      ) : (
                        <div className="evs-cw-review-reason">
                          <div className="evs-cw-review-k">
                            {appeal.source === 'member_objection' ? L.cwAppealMemberReasonLabel : L.cwAppealReasonLabel}
                          </div>
                          <div className="evs-cw-review-reason-body">{appeal.reason}</div>
                        </div>
                      )}
                      {appeal.originalNote ? (
                        <div className="evs-cw-review-reason" data-testid="evs-cw-review-original-note">
                          <div className="evs-cw-review-k">{L.cwAppealOriginalNote}</div>
                          <div className="evs-cw-review-reason-body">{appeal.originalNote}</div>
                        </div>
                      ) : null}
                      {/* §7.5 ② 재검토 판단 자료 — blind 판정 방지 */}
                      <div className="evs-cw-review-context" data-testid="evs-cw-review-context">
                        <div className="evs-cw-review-k">{L.cwAppealContextTitle}</div>
                        {appealMemberDetail && (
                          <div className="evs-cw-review-grid">
                            <div>
                              <div className="evs-cw-review-k">{L.cwDetailSelf}</div>
                              <div className="evs-cw-review-v">
                                {answerSummary(appealMemberDetail.self?.answers, 400, L) || L.cwDetailEmpty}
                              </div>
                            </div>
                            <div>
                              <div className="evs-cw-review-k">{L.cwDetailManager}</div>
                              <div className="evs-cw-review-v">
                                {answerSummary(appealMemberDetail.manager?.answers, 400, L) || L.cwDetailEmpty}
                              </div>
                            </div>
                          </div>
                        )}
                        <div className="evs-cw-review-k">{L.cwAppealTrend}</div>
                        <div className="evs-cw-review-trend" data-testid="evs-cw-review-trend">
                          {(appeal.gradeTrend ?? []).length === 0
                            ? L.cwAppealTrendEmpty
                            : appeal.gradeTrend.map((t, ti) => (
                                <span key={ti} className="evs-cw-review-trend-pt">
                                  {t.cycleName} {t.gradeLabel ?? ''}
                                </span>
                              ))}
                        </div>
                        <div className="evs-cw-review-k">{L.cwAppealDistribution}</div>
                        {(appeal.sessionDistribution ?? []).length === 0 ? (
                          <div className="evs-cw-review-v">{L.cwAppealDistributionEmpty}</div>
                        ) : (
                          <div className="evs-cw-review-dist" data-testid="evs-cw-review-dist">
                            {appeal.sessionDistribution.map((d) => (
                              <StatusBadge
                                key={d.gradeKey}
                                className={`evs-cw-badge ${d.gradeKey === appeal.currentGradeKey ? 'tone-accent is-current' : 'tone-muted'}`}
                                data-testid={d.gradeKey === appeal.currentGradeKey ? 'evs-cw-review-dist-current' : undefined}
                              >
                                {d.label} {d.count}
                              </StatusBadge>
                            ))}
                          </div>
                        )}
                      </div>

                      {obj ? (
                        obj.status === 'withdrawn' || obj.withdrawnAt ? (
                          <div className="evs-cw-review-readonly" data-testid="evs-cw-objection-withdrawn">
                            {L.cwObjectionWithdrawn}
                          </div>
                        ) : obj.decision ? (
                          <ObjectionDecisionResult decision={obj.decision} fmtDate={objDate} labels={objectionLabels} />
                        ) : obj.canDecide ? (
                          <ObjectionDecisionForm
                            key={appeal.id}
                            item={obj}
                            grades={gradeOpts}
                            shareCandidates={obj.shareCandidates ?? []}
                            aiSummary={obj.aiSummary ?? null}
                            aiOmitted={!!obj.aiSummaryOmitted}
                            onSubmit={(input) => Promise.resolve(onObjectionDecide?.(appeal, input))}
                            maxLength={objectionDecisionMaxLength}
                            labels={objectionLabels}
                          />
                        ) : (
                          <div className="evs-cw-review-readonly" data-testid="evs-cw-objection-inputter">
                            {obj.inputter === 'hr' ? L.cwObjectionInputterHr : L.cwObjectionInputterChair}
                          </div>
                        )
                      ) : decided ? (
                        <div className="evs-cw-review-decided">
                          <div className="evs-cw-review-k">
                            {L.cwReviewedByLabel}
                            {appeal.reviewedByName ? ` · ${appeal.reviewedByName}` : ''}
                            {appeal.reviewedAt ? ` · ${fmtDateTime(appeal.reviewedAt)}` : ''}
                          </div>
                          {/* PW-2477 · §7.5.3 결정 결과 — 수용하며 고른 재조정 등급(결정 폼의 「새 등급」 줄 모양). */}
                          {appeal.revisedGradeLabel && (
                            <div className="evs-cw-review-row" data-testid="evs-cw-review-revised">
                              <span className="evs-cw-review-k">{L.cwNewGradeLabel}</span>
                              <span className="evs-cw-review-v">{appeal.revisedGradeLabel}</span>
                            </div>
                          )}
                          <div className="evs-cw-review-v">{appeal.reviewNote}</div>
                        </div>
                      ) : appealCanReview ? (
                        <div className="evs-cw-review-form">
                          <div className="evs-cw-review-k">{L.cwReviewDecisionTitle}</div>
                          <div className="evs-cw-review-row">
                            <span className="evs-cw-review-k">{L.cwNewGradeLabel}</span>
                            <Select
                              className="evs-cw-create-input"
                              data-testid="evs-cw-review-grade"
                              value={reviewGrade}
                              onChange={(e) => setReviewGrade(e.target.value)}
                            >
                              <option value="">{''}</option>
                              {gradeOpts.map((g) => (
                                <option key={g.gradeKey} value={g.gradeKey}>
                                  {g.label}
                                </option>
                              ))}
                            </Select>
                          </div>
                          <textarea
                            className="evs-cw-review-note"
                            data-testid="evs-cw-review-note"
                            placeholder={L.cwReviewNotePlaceholder}
                            value={reviewNote}
                            onChange={(e) => setReviewNote(e.target.value)}
                            rows={3}
                          />
                          {reviewError && (
                            <div
                              className="evs-cw-review-error"
                              role="alert"
                              data-testid="evs-cw-review-error"
                            >
                              {reviewError}
                            </div>
                          )}
                          <div className="evs-cw-review-actions">
                            <button
                              type="button"
                              className="evc-btn is-ghost"
                              disabled={!reviewNote.trim() || reviewSaving}
                              onClick={() => submit('reject')}
                              data-testid="evs-cw-appeal-reject"
                            >
                              {L.cwReject}
                            </button>
                            <button
                              type="button"
                              className="evc-btn is-primary"
                              disabled={!reviewNote.trim() || reviewSaving}
                              onClick={() => submit('accept')}
                              data-testid="evs-cw-appeal-accept"
                            >
                              {L.cwAccept}
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="evs-cw-review-readonly">
                          {/* pivit-work PW-3674 — 위원장 본인 등급에 걸린 매니저 어필은 승계 순서 첫 위원이 정한다(서버 `substituteDecider`) */}
                          {appeal.noDecider && L.cwReviewOnlyNoteNoDecider
                            ? L.cwReviewOnlyNoteNoDecider
                            : appeal.substituteDecider
                              ? L.cwReviewOnlyNoteSubstitute
                              : L.cwReviewOnlyNote}
                        </div>
                      )}
                    </div>
                  </div>
                );
  };

  // pivit-work PW-3741 · spec-calibration §7.5.1 — 그 세션의 결정 대기 어필(서버가 보는 사람 기준으로 이미 거른 목록).
  const sessionPendingAppeals = (sid) =>
    sid
      ? gradeAppeals
          .filter((a) => !isAppealDecided(a.status) && !isObjectionWithdrawn(a) && a.sessionId === sid)
          .sort((x, y) => String(y.createdAt ?? '').localeCompare(String(x.createdAt ?? '')))
      : [];
  // PW-3752 · §7.6.1 — «변경 이력» 옆 패널(어필 옆 패널과 같은 자리 · 같은 폭). 표에 그 줄이 없으면(필터·세션 바뀜) 그리지 않는다.
  const renderHistoryPanel = () => {
    if (!historyOn || !calibHistory?.memberId) return null;
    const row = (calibTable?.rows ?? []).find((r) => r.memberId === calibHistory.memberId);
    if (!row) return null;
    const og = calibTable.orderedGrades ?? [];
    return (
      <CalibChangeHistoryPanel
        L={L}
        row={row}
        history={calibHistory}
        opinion={calibOpinions?.view === 'all' && !calibOpinions.failed ? calibOpinions.rows?.[row.memberId] : null}
        showOpinion={!!calibOpinions}
        hrView={calibTable.session?.myRole !== 'chair'}
        closed={calibTable.session?.status === 'closed'}
        toneOf={(k) => gradeTone(k, og)}
        adjustKey={adjustedKey(row)}
        onClose={() => onCloseCalibHistory?.()}
        onRetry={() => onRetryCalibHistory?.()}
      />
    );
  };
  const panelAppeal =
    cwAppealInSession && selectedAppealId
      ? gradeAppeals.find((a) => a.id === selectedAppealId && a.sessionId === selectedCalibSessionId) ?? null
      : null;

  return (
    <div className="evc-root">
      {showHeadCard ? (
        <EvalDashHeadCard
          head={headCard}
          cycleName={cycle?.name}
          total={totalParticipants}
          done={doneCount}
          archivedCount={archivedDepartedCount}
          archivedTitle={L.archivedNoticeTitle.split('{n}').join(String(archivedDepartedCount))}
          archivedBody={
            <>
              {L.archivedNoticeBody.split('{n}').join(String(archivedDepartedCount))}
              {showArchivedRecordsPath && <> {L.archivedNoticeHr}</>}
            </>
          }
          periods={periods}
          selectedCycleId={selectedCycleId}
          onPeriodChange={onPeriodChange}
          L={L}
        />
      ) : (
      <header className="evc-header">
        <div>
          <h1 className={`evc-title${titleHelp ? ' tvh-title-row' : ''}`}>
            {workspaceOnly ? L.workspaceTitle : L.title}
            {/* PW-2655 — 늘 보이던 권한 두 줄은 세션을 열기 전 첫 화면의 제목 옆 ⓘ 로(summary §10.G.2 «권한 배너»). */}
            {workspaceOnly && shownTab === 'calib_work' && !cwSessionInline ? (
              <span data-testid="evs-cw-banner-info">
                {/* ⓘ 는 제목 옆에 하나만 — 낱말 뜻을 먼저, 권한 안내를 아래 줄에 (PW-4387) */}
                <WordTip text={[L.calibrationHelp, L.cwBanner].filter(Boolean).join('\n')} label={L.calibrationHelpLabel} testId="word-help-calibration" />
              </span>
            ) : workspaceOnly ? (
              <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />
            ) : null}
            {titleHelp}
          </h1>
          {workspaceOnly ? (
            /* PW-1928 — 만든 사람의 메모(「조견표 로스터 → …」)는 빼고 사이클 이름만 남긴다.
               PW-3750 — 사이클 박스 안이면 이름은 «‹ 사이클 목록» 줄에 있어 여기서 두 번 적지 않는다. */
            !cycleBack && cycle?.name && <p className="evc-summary">{cycle.name}</p>
          ) : (
            cycle?.name && (
              <p className="evc-summary">
                {cycle.name}
                {archivedDepartedCount > 0 && (
                  <span className="evs-archived-excluded" data-testid="evs-archived-excluded">
                    {' · '}{L.archivedExcluded.split('{n}').join(String(archivedDepartedCount))}
                  </span>
                )}
              </p>
            )
          )}
          {/* PW-2786 — 캘리브레이션 워크스페이스는 조회 기간을 제목 줄 오른쪽으로 */}
          {!workspaceOnly && (
            <PeriodSelector
              periods={periods}
              selectedCycleId={selectedCycleId}
              onChange={onPeriodChange}
              L={L}
            />
          )}
          {!workspaceOnly && selfExcluded && (
            <p className="evc-summary" role="status" data-testid="evs-self-excluded">
              {L.selfExcludedNotice}
            </p>
          )}
        </div>
        {workspaceOnly && (
          <PeriodSelector
            periods={periods}
            selectedCycleId={selectedCycleId}
            onChange={onPeriodChange}
            L={L}
          />
        )}
        {!workspaceOnly && (
          <div className="evmon-controls">
            <StatusBadge
              className={`evc-status-badge tone-${reportState === 'published' ? 'success' : reportState === 'generated' ? 'info' : 'neutral'}`}
              data-testid="evsum-report-state">
              {reportBadge}
            </StatusBadge>
            {reportState === 'notGenerated' && onGenerate && (
              <button type="button" className="evc-btn is-ghost" onClick={() => onGenerate()} data-testid="evsum-generate">
                {L.generate}
              </button>
            )}
            {reportState === 'generated' && onPublish && (
              <button type="button" className="evc-btn is-primary" onClick={() => onPublish()} data-testid="evsum-publish">
                {L.publish}
              </button>
            )}
          </div>
        )}
      </header>
      )}

      {toolbar && <div className="evc-toolbar">{toolbar}</div>}

      {!workspaceOnly && !hideTabs && (
        <div className="tl-tabs-row evc-tabs-row">
          <Tabs
            items={tabs.map((tt) => ({
              value: tt.key,
              label: tt.label,
              testId: `evsum-tab-${tt.key}`,
              disabled: !tabOpen(tt.key),
              title: tabOpen(tt.key) ? undefined : L.tabNotStarted,
            }))}
            value={shownTab}
            onChange={setTab}
          />
        </div>
      )}

      <div className="evc-list">
        {/* PW-1429 · 정책 §16.2 — 탭을 바꿔도 남는다(일곱 탭의 수가 같은 이유로 줄어 있다). 닫기 없음.
            ⛔ 이름·부서·등급·퇴사일을 싣지 않는다 — 전후 분포를 비교해 그 사람의 등급을 읽는 길이 열린다. */}
        {!workspaceOnly && !showHeadCard && archivedDepartedCount > 0 && (
          <div className="evs-archived-notice" role="status" data-testid="evs-archived-notice">
            <p className="evs-archived-notice-title">
              {L.archivedNoticeTitle.split('{n}').join(String(archivedDepartedCount))}
            </p>
            <p className="evs-archived-notice-body">
              {L.archivedNoticeBody.split('{n}').join(String(archivedDepartedCount))}
              {showArchivedRecordsPath && <> {L.archivedNoticeHr}</>}
            </p>
          </div>
        )}
        {beforeCalibration && (
          <p className="evc-empty-sub" role="status" data-testid="evs-before-calibration">
            {L.beforeCalibration}
          </p>
        )}
        {periodEmpty && !beforeCalibration && (
          <p className="evc-empty-sub" role="status" data-testid="evs-period-no-data">
            {L.periodNoData}
          </p>
        )}
        {/* PW-486 §15.6③ 진행 중 껐지만 조정 이력이 남은 사이클 — 켠 것과 같이 그리되
            해제 사실을 알린다. 실제로 일어난 조정을 「사용하지 않았습니다」로 덮지 않는다. */}
        {calibrationReleased && (
          <p className="evs-calib-released" data-testid="evs-calib-released">
            <AlertIcon size={14} /> {L.calibReleasedBanner}
          </p>
        )}
        {/* 2026-12-09 시안(dashboard-summary.html) — 머리 판을 쓰는 화면은 숫자 칸 넷 대신 «등급 분포 · 리더별 제출 현황» 두 패널 */}
        {shownTab === 'overview' && showHeadCard && (
          <EvalDashSummaryTab
            L={L}
            basisCount={distTotal}
            insight={dashInsight}
            excellent={{ pct: excellentPct, count: excellentCount, guide: excellentGuidelinePct }}
            avg={{ label: avgGradeLabel, score: avgGradeScore, max: maxGradeScore }}
            grades={gradeDistribution.map((d) => ({
              gradeKey: d.gradeKey,
              label: d.label ?? gradeLabels[d.gradeKey] ?? d.gradeKey,
              count: d.count ?? 0,
              pct: distPct(d),
              guidelinePct: d.guidelinePct ?? null,
              prevPct: previousCycle ? (prevPctByKey.get(d.gradeKey) ?? null) : null,
            }))}
            prevName={previousCycle?.name ?? null}
            submit={{
              pct: submitPct,
              total: totalParticipants,
              cycleName: cycle?.name,
              doneText:
                unfinishedCount > 0
                  ? fmt(L.submitPendingCount, { n: unfinishedCount })
                  : (unsubmittedReviewCount ?? pendingCount) === 0
                    ? L.submitAllDone
                    : L.submitTargetsDone,
            }}
            onRemind={canRemind ? openRemind : null}
            leaders={leaderStats}
          />
        )}
        {shownTab === 'overview' && !showHeadCard && (
          <>
            {/* §4.A KPI 4종 */}
            <div className="evs-kpis" data-testid="evs-kpis">
              <div className="evs-kpi tone-accent" data-testid="evs-kpi-total">
                <span className="evs-kpi-value">{totalParticipants}<span className="evs-kpi-unit">{L.unit}</span></span>
                <span className="evs-kpi-label">{L.kpiTotal}</span>
                {cycle?.name && <span className="evs-kpi-sub">{cycle.name}</span>}
              </div>
              <div
                className={`evs-kpi tone-green${canRemind ? ' is-clickable' : ''}`}
                data-testid="evs-kpi-submit"
                role={canRemind ? 'button' : undefined}
                tabIndex={canRemind ? 0 : undefined}
                onClick={canRemind ? openRemind : undefined}
                onKeyDown={canRemind ? (e) => { if (isEnterKey(e) || e.key === ' ') openRemind(); } : undefined}
              >
                <span className="evs-kpi-value">
                  {submitPct}%
                </span>
                <span className="evs-kpi-label">
                  {L.kpiSubmitRate}
                  {/* [PW-2692] 정책 §4.A.2-A — 완료의 정의는 제목 옆 ⓘ */}
                  {' '}<span data-testid="evs-kpi-submit-info" onClick={(e) => e.stopPropagation()}><FieldInfo description={L.kpiSubmitRateInfo} /></span>
                </span>
                {canRemind ? (
                  <span className="evs-kpi-sub evs-kpi-hint" data-testid="evs-kpi-submit-hint">
                    {/* 번역 값 끝에 화살표 글자를 두지 않는다(PW-315) — «클릭 →»의 화살표는 아이콘으로 */}
                    {unfinishedCount === 0 ? (
                      <>{fmt(L.submitTargetsDoneRemind, { m: pendingCount })}</>
                    ) : unfinishedCount === pendingCount ? (
                      fmt(L.submitPending, { n: unfinishedCount })
                    ) : (
                      <>{fmt(L.submitPendingRemind, { n: unfinishedCount, m: pendingCount })}</>
                    )}
                  </span>
                ) : unfinishedCount > 0 ? (
                  <span className="evs-kpi-sub" data-testid="evs-kpi-submit-hint">{fmt(L.submitPendingCount, { n: unfinishedCount })}</span>
                ) : totalParticipants > 0 ? (
                  /* [PW-2692] 리마인드를 못 보내는 단계(끝난 평가 · PW-1809)엔 «클릭»을 빼고, 대상이 다 끝났으면
                     안 낸 리뷰(R)가 남았는지로 가른다 — 대상 밖 리더가 받을 상향 리뷰는 리마인드 명단에 없어 M 으로는 못 가린다
                     (정책 v2.24 §4.A.2-A «3차 덧붙임»). «6명 / 6명»으로 떨어지지 않게 */
                  <span className="evs-kpi-sub" data-testid="evs-kpi-submit-hint">{(unsubmittedReviewCount ?? pendingCount) === 0 ? L.submitAllDone : L.submitTargetsDone}</span>
                ) : (
                  <span className="evs-kpi-sub">{doneCount}{L.unit} / {totalParticipants}{L.unit}</span>
                )}
              </div>
              {/* [PW-1466] 정책 §4.A.4 — 주황 경고는 가이드의 2배를 넘을 때만. 늘 주황이면 경고가 아니다. */}
              <div className={`evs-kpi${excellentOverGuide ? ' tone-amber' : ''}`} data-testid="evs-kpi-excellent">
                <span className="evs-kpi-value">{excellentPct}%</span>
                <span className="evs-kpi-label">
                  {L.kpiExcellent}
                  {excellentOverGuide && (
                    <>
                      {' '}
                      <StatusBadge tone="warning" data-testid="evs-kpi-excellent-over">{L.excellentOverBadge}</StatusBadge>
                    </>
                  )}
                </span>
                <span className="evs-kpi-sub">
                  {excellentCount}{L.unit}
                  {excellentGuidelinePct != null && <> / {L.guideWord} {excellentGuidelinePct}%</>}
                </span>
              </div>
              <div className="evs-kpi" data-testid="evs-kpi-avg">
                <span className="evs-kpi-value evs-kpi-value-text">{avgGradeLabel ?? ''}</span>
                <span className="evs-kpi-label">{L.kpiAvgGrade}</span>
                {maxGradeScore > 0 && (
                  <span className="evs-kpi-sub">{L.scoreWord} {avgGradeScore.toFixed(2)} / {maxGradeScore.toFixed(2)}</span>
                )}
              </div>
            </div>

            {/* PW-1047 ③ 등급 분포 — 가이드 점선 + 지난 평가 눈금을 한 막대에 겹친다.
                따로 있던 「이전 사이클 비교」 상자는 없앴다: 막대 길이·점선·눈금이 모두 «전체 대비 %»
                하나의 자로 재여야 셋을 겹쳐 읽을 수 있다(그래서 막대 길이도 최다 인원 대비가 아니라 %다). */}
            <section className="evc-card evs-ov-card" data-testid="evs-dist-card">
              {/* PW-2691 — 범례(지난 평가 눈금·가이드라인)는 제목 줄 오른쪽, 결론 문장만 아래 구분선 밑 */}
              <div className="evs-ov-head">
                <div className="evs-ov-title-stack">
                  <h3 className="evc-card-name">{L.distributionTitle}</h3>
                  {/* PW-2787 — 비율은 최종 등급이 정해진 M명으로 나눈다(서버 pct). 몇 명 기준인지·미제출 몇 명을 뺐는지 제목 아래에.
                      이 미제출(최종 등급 없음)이 제출 완료율 카드의 미제출(리뷰가 남은 사람)과 다르면 ⓘ 로 왜 다른지 말한다. */}
                  {gradeDistribution.length > 0 && totalParticipants > 0 && (
                    <p className="evs-dist-basis" data-testid="evs-dist-basis">
                      {fmt(L.cwDistBasis, { m: distTotal })}
                      {distPendingN > 0 && <>{' · '}{fmt(L.cwDistBasisPending, { n: distPendingN })}</>}
                      {distPendingN > 0 && distPendingN !== unfinishedCount && (
                        <>{' '}<span data-testid="evs-dist-basis-info"><FieldInfo description={L.distBasisInfo} /></span></>
                      )}
                    </p>
                  )}
                </div>
                {gradeDistribution.length > 0 && (
                  <>
                    {(hasDistGuide || distMovers.length > 0 || !previousCycle) && (
                      <p className="evs-chart-legend evs-head-legend" data-testid="evs-dist-legend">
                        {hasDistGuide && (
                          <span className="evs-chart-legend-item">
                            <span className="evs-legend-guide" aria-hidden />
                            {L.guidelineLabel}
                          </span>
                        )}
                        {/* [PW-3271] 정책 §4.A.3 — 확정된 직전 사이클이 없으면(서버 previousCycle null) «지난 평가» 줄 대신 안내.
                            «크게 움직인 등급»과 같은 자리(비교 설명)라 그 항목 모양 그대로. */}
                        {!previousCycle && (
                          <span className="evs-chart-legend-item" data-testid="evs-dist-prev-empty">
                            {L.distPrevEmpty}
                          </span>
                        )}
                        {distMovers.length > 0 && (
                          <span className="evs-chart-legend-item" data-testid="evs-dist-movers">
                            {L.distMoversLabel}{' '}
                            {distMovers.map((m) => `${m.label} ${m.delta > 0 ? '+' : ''}${m.delta}%p`).join(', ')}
                          </span>
                        )}
                      </p>
                    )}
                  </>
                )}
              </div>
              {gradeDistribution.length === 0 ? (
                <p className="evc-empty-sub">{L.empty}</p>
              ) : (
                <>
                  {/* PW-2786 — 등급마다 따로 긋던 막대 세 줄을 쌓은 막대 하나 + 등급 칸으로. 가이드라인 결론 문장·딱지는
                      탁월 칸의 «가이드라인보다 N%p 낮음»과 같은 말이라 칸으로 옮기고, 지난 평가 눈금은 칸 안 «지난 평가 N%» 줄로. */}
                  <GradeDistCells
                    L={L}
                    showDeviation
                    testId="evs-dist-cells"
                    grades={gradeDistribution.map((d) => {
                      const prev = previousCycle ? prevPctByKey.get(d.gradeKey) : undefined;
                      return {
                        gradeKey: d.gradeKey,
                        label: d.label ?? gradeLabels[d.gradeKey] ?? d.gradeKey,
                        count: d.count ?? 0,
                        pct: distPct(d),
                        guidelinePct: d.guidelinePct,
                        extra: prev != null ? (
                          <span className="evs-gd-guide" data-testid="evs-dist-prev">{L.distPrevLegend} {prev}%</span>
                        ) : null,
                      };
                    })}
                  />
                  {distNote.length > 0 && (
                    <div className="evs-dist-foot">
                      <p className="evs-dist-note" data-testid="evs-dist-note">
                        {distNote.join(' ')}
                      </p>
                    </div>
                  )}
                </>
              )}

            </section>

            {/* §4.A 리더별 제출 현황 */}
            {/* PW-2684 — 리더가 수백 명이면: 리더·부서 검색 + 표 칸 안 스크롤(머리줄 고정). */}
            <section className="evc-card evs-ov-card" data-testid="evs-leaders">
              <div className="evs-ov-head">
                <h3 className="evc-card-name">{L.leaderTitle}</h3>
                {leaderStats.length > 0 && (
                  <SearchInput
                    className="dp-search evs-ov-search"
                    value={leaderQuery}
                    onChange={(e) => setLeaderQuery(e.target.value)}
                    placeholder={L.leaderSearch}
                    data-testid="evs-leader-search"
                  />
                )}
              </div>
              {leaderStats.length === 0 ? (
                <p className="evc-empty-sub">{L.leaderEmpty}</p>
              ) : (
                <div className="evs-leader-table" data-testid="evs-leader-table">
                  <div className="evs-leader-row evs-leader-head">
                    <span>{L.leaderColLeader}</span>
                    <span>{L.leaderColDept}</span>
                    <span className="evs-leader-num">{L.leaderColDone}</span>
                    <span className="evs-leader-num">{L.leaderColIncomplete}</span>
                    <span className="evs-leader-num">{L.leaderColDelayed}</span>
                    <span className="evs-leader-prog-head">{L.leaderColProgress}</span>
                  </div>
                  {shownLeaders.length === 0 && (
                    <FilteredEmpty className="evs-ov-search-empty" text={L.leaderSearchEmpty} by="search" onClear={() => setLeaderQuery('')} testId="evs-leader-search-empty" />
                  )}
                  {shownLeaders.map((s) => {
                    const incomplete = s.total - s.done;
                    const pct = s.total > 0 ? Math.round((100 * s.done) / s.total) : 0;
                    return (
                      <div className="evs-leader-row" role="row" key={s.noLeader ? '__no-leader' : s.leaderId} data-testid="evs-leader-row">
                        {/* [PW-2692] 정책 §4.A.2-B — 담당 리더가 없는 피평가자는 «담당 리더 없음» 한 행 */}
                        {s.noLeader ? (
                          <span className="evs-leader-lead">
                            {/* 얼굴 자리를 비워 두어 다른 리더 행과 높이를 맞춘다 */}
                            <span className="evs-leader-avatar" aria-hidden="true" />
                            <span className="evs-leader-name is-muted" data-testid="evs-leader-none">{L.leaderNone}</span>
                          </span>
                        ) : (
                          <span className="evs-leader-lead">
                            <span className="evs-leader-avatar" style={{ position: 'relative' }}>{(s.name || '?').slice(0, 1)}<AvatarPhoto photo={s.avatar} name={s.name} /></span>
                            <span className="evs-leader-name">{s.name || s.leaderId}</span>
                          </span>
                        )}
                        <span className="evs-leader-dept">{s.noLeader ? '' : s.dept}</span>
                        <span className="evs-leader-num evs-leader-done">{s.done}{L.unit}</span>
                        <span className={`evs-leader-num${incomplete > 0 ? ' evs-leader-bad' : ' is-muted'}`}>{incomplete}{L.unit}</span>
                        <span className="evs-leader-num">
                          {s.delayed > 0 ? (
                            <StatusBadge tone="danger" className="evs-cw-badge" data-testid="evs-leader-delay">{fmt(L.leaderDelayCount, { n: s.delayed })}</StatusBadge>
                          ) : (
                            <span className="is-muted"></span>
                          )}
                        </span>
                        <span className="evs-leader-prog">
                          <span className="evs-dist-track evs-leader-track">
                            <span className={`evs-dist-fill${pct >= 100 ? ' is-full' : ''}`} style={{ width: `${pct}%` }} />
                          </span>
                          <span className={`evs-leader-pct${pct >= 100 ? ' is-full' : ''}`}>{pct}%</span>
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}

        {/* 2026-12-09 시안(dashboard-dept.html) — 머리 판 화면은 패널 하나에 경고 한 줄 + 합친 표 */}
        {shownTab === 'dept' && showHeadCard && (
          deptStats.length === 0 ? (
            <section className="evx-panel"><p className="evd-foot" data-testid="evs-dept-empty">{L.deptDataEmpty}</p></section>
          ) : (
            <>
              {okrHiddenNotice}
              <EvalDashDeptTab
                L={L}
                depts={deptStats}
                outliers={deptOutliers}
                rankOf={Object.fromEntries(rankedDepts.filter((d) => d.avgAchieve != null).map((d, i) => [d.dept, i + 1]))}
                calibrationEnabled={calibrationEnabled}
                levels={deptLevels}
                level={deptLevel}
                onLevelChange={onDeptLevelChange}
              />
            </>
          )
        )}
        {shownTab === 'dept' && !showHeadCard && (
          deptStats.length === 0 ? (
            <section className="evc-card"><p className="evc-empty-sub" data-testid="evs-dept-empty">{L.deptDataEmpty}</p></section>
          ) : (
            <>
              {okrHiddenNotice}
              {/* Block 1 — 이상치 경고 배너 */}
              {deptOutliers.length > 0 && (
                <div className="evs-dept-outlier" data-testid="evs-dept-outlier">
                  <div className="evs-dept-outlier-title"><AlertIcon size={14} /> {L.deptOutlierTitle}</div>
                  {deptOutliers.map((o, i) => (
                    // [PW-1466] 정책 §5.B.5 — 심각도 «높음»은 빨강.
                    <div className={`evs-dept-outlier-row${o.severity === 'high' ? ' is-high' : ''}`} key={i} data-testid="evs-dept-outlier-row">
                      {fillAround(L.deptOutlierRow, 'delta', { dept: o.dept, grade: o.grade, actual: o.actual, guide: o.guide },
                        <span className="evs-dept-outlier-delta">+{o.delta}%p</span>)}
                    </div>
                  ))}
                </div>
              )}

              {/* Block 2 — 히트맵 + 달성률 랭킹 */}
              <div className="evs-two-col">
                <section className="evc-card evs-ov-card">
                  <h3 className="evc-card-name">{L.deptHeatTitle}</h3>
                  <div className="evs-heat">
                    <div className="evs-heat-row evs-heat-head" style={{ gridTemplateColumns: `1.4fr repeat(${(deptStats[0]?.gradeCounts.length || 3)}, 1fr) auto` }}>
                      <span>{L.deptColDept}</span>
                      {deptStats[0]?.gradeCounts.map((g, i) => (
                        <span key={g.gradeKey} className={`evs-heat-gh ${segClass(i, deptStats[0].gradeCounts.length)}`}>{g.label}</span>
                      ))}
                      <span className="evs-heat-num">{L.deptColCount}</span>
                    </div>
                    {deptStats.map((d) => (
                      <div className="evs-heat-row" key={d.dept} data-testid="evs-heat-row" style={{ gridTemplateColumns: `1.4fr repeat(${d.gradeCounts.length}, 1fr) auto` }}>
                        <span className="evs-heat-dept">{d.dept}</span>
                        {d.gradeCounts.map((g) => (
                          <span className={`evs-heat-cell is-h${heatStep(g.pct)}`} key={g.gradeKey} data-heat={heatStep(g.pct)}>
                            <span className="evs-heat-cnt">{g.count}</span>
                            <span className="evs-heat-pct">{g.pct}%</span>
                          </span>
                        ))}
                        <span className="evs-heat-num">{d.total}{L.unit}</span>
                      </div>
                    ))}
                    <div className="evs-heat-legend">
                      <span>{L.deptLegendLow}</span>
                      {[1, 2, 3, 4].map((h) => (
                        <span className={`evs-heat-swatch is-h${h}`} key={h} />
                      ))}
                      <span>{L.deptLegendHigh}</span>
                    </div>
                  </div>
                </section>

                <section className="evc-card evs-ov-card">
                  <h3 className="evc-card-name">{L.deptRankTitle}</h3>
                  <div className="evs-rank">
                    {rankedDepts.map((d, i) => (
                      <div className="evs-rank-row" key={d.dept} data-testid="evs-rank-row">
                        {/* PW-3479 — 순위가 없는 부서(비공개)는 «—» 알약 대신 같은 폭의 빈 자리. 빈 알약이 남지 않게 배지를 그리지 않는다. */}
                        {d.avgAchieve == null ? (
                          <span className="evs-rank-badge is-empty" aria-hidden="true" />
                        ) : (
                          <StatusBadge tone="neutral" className="evs-rank-badge">{i + 1}</StatusBadge>
                        )}
                        <span className="evs-rank-dept">{d.dept}</span>
                        <div className="evs-rank-bar">
                          {d.avgAchieve != null && (
                            <span className={`evs-rank-fill${i === 0 ? ' is-first' : ''}`} style={{ width: `${d.avgAchieve}%` }} />
                          )}
                        </div>
                        {d.avgAchieve == null ? (
                          <span className="evs-rank-val is-hidden">{L.cwOkrHidden}</span>
                        ) : (
                          <span className="evs-rank-val">{d.avgAchieve}%</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="evs-dist-guide-cap evs-rank-cap">{L.deptRankCaption}</p>
                </section>
              </div>

              {/* Block 3 — 부서별 상세 현황 */}
              <section className="evc-card evs-ov-card" data-testid="evs-dept-detail">
                <h3 className="evc-card-name">{L.deptDetailTitle}</h3>
                <div className="evs-leader-table">
                  <div className="evs-leader-row evs-dept-drow evs-leader-head" style={{ '--gcols': deptStats[0]?.gradeCounts.length || 3 }}>
                    <span>{L.deptColDept}</span>
                    <span className="evs-leader-num">{L.deptColCount}</span>
                    {deptStats[0]?.gradeCounts.map((g) => (
                      <span className="evs-leader-num" key={g.gradeKey}>{g.label}</span>
                    ))}
                    <span className="evs-leader-num">{L.deptColAvgAchieve}</span>
                    <span className="evs-leader-num">{L.deptColVsGuide}</span>
                  </div>
                  {deptStats.map((d) => (
                    <div className="evs-leader-row evs-dept-drow" role="row" key={d.dept} data-testid="evs-dept-drow" style={{ '--gcols': d.gradeCounts.length }}>
                      <span className="evs-leader-name">{d.dept}</span>
                      <span className={`evs-leader-num${d.total > 0 ? ' is-sub' : ' is-muted'}`}>{d.total}{L.unit}</span>
                      {d.gradeCounts.map((g, i) => (
                        <span className={`evs-leader-num${g.count > 0 ? ` ${segClass(i, d.gradeCounts.length)}-text` : ' is-muted'}`} key={g.gradeKey}>{g.count}{L.unit}</span>
                      ))}
                      {d.avgAchieve == null ? (
                        <span className="evs-leader-num is-muted">{L.cwOkrHidden}</span>
                      ) : (
                        <span className="evs-leader-num">{d.avgAchieve}%</span>
                      )}
                      {/* PW-2691 — 가이드 대비 차이는 주황 딱지, 10%p 넘게 넘은 부서는 빨강 딱지(PW-1047 ② 구분 유지), 0 은 옅은 글 */}
                      <span className="evs-leader-num">
                        {d.deltaVsGuide === 0 ? (
                          <span className="evs-dept-vsguide is-zero" data-testid="evs-dept-vsguide">0%p</span>
                        ) : (
                          <StatusBadge
                            tone={vsGuideOver(d.deltaVsGuide) ? 'danger' : 'warning'}
                           
                            data-testid="evs-dept-vsguide">
                            {d.deltaVsGuide > 0 ? `+${d.deltaVsGuide}` : d.deltaVsGuide}%p
                          </StatusBadge>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                {deptStats.some((d) => vsGuideOver(d.deltaVsGuide)) && (
                  <p className="evs-chart-legend" data-testid="evs-dept-vsguide-note">
                    <span>
                      <StatusBadge tone="danger">{L.deptVsGuideNoteMark}</StatusBadge>
                      {L.deptVsGuideNote}
                    </span>
                  </p>
                )}
              </section>
            </>
          )
        )}

        {/* 2026-12-09 시안(dashboard-leader.html) — 경향별 묶음 줄 표 하나 */}
        {shownTab === 'leaderPattern' && showHeadCard && (
          leaderPatterns.length === 0 ? (
            <section className="evx-panel"><p className="evd-foot" data-testid="evs-lp-empty">{L.lpEmpty}</p></section>
          ) : (
            <EvalDashLeaderTab L={L} patterns={leaderPatterns} calibrationEnabled={calibrationEnabled} />
          )
        )}
        {shownTab === 'leaderPattern' && !showHeadCard && (
          leaderPatterns.length === 0 ? (
            <section className="evc-card"><p className="evc-empty-sub" data-testid="evs-lp-empty">{L.lpEmpty}</p></section>
          ) : (
            <>
              {/* Block 1 — 경향 요약 */}
              {renderPatternBanner('evs-lp-banner')}
              {lenientMajority && (
                <p className="evs-lp-warn" data-testid="evs-lp-warn"><AlertIcon size={14} /> {L.lpMajorityWarn}</p>
              )}

              {/* Block 2 — 리더별 등급 분포 비교 */}
              <section className="evc-card evs-ov-card">
                <div className="evs-ov-head">
                  <h3 className="evc-card-name">{L.lpDistTitle}</h3>
                </div>
                {renderPatternRows(true)}
              </section>

              {/* Block 3 — 캘리브레이션 전후 등급 변화 */}
              <section className="evc-card evs-ov-card" data-testid="evs-lp-calib">
                <h3 className="evc-card-name">{L.lpCalibTitle}<WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" /></h3>
                {leaderPatterns.every((p) => calibAdjustedOf(p) === 0) ? (
                  <p className="evs-ov-search-empty" data-testid="evs-lp-calib-empty">{L.lpCalibEmpty}</p>
                ) : (
                  <div className="evs-leader-table">
                    <div className="evs-leader-row evs-lp-calib-row evs-leader-head">
                      <span>{L.lpColLeader}</span>
                      <span>{L.lpColDept}</span>
                      <span>{L.lpColTendency}</span>
                      <span className="evs-leader-num">{L.lpColAdjusted}</span>
                    </div>
                    {leaderPatterns.map((p) => (
                      <div className="evs-leader-row evs-lp-calib-row" role="row" key={p.leaderId} data-testid="evs-lp-calib-row">
                        <span className="evs-leader-name">{p.name || p.leaderId}</span>
                        <span className="evs-leader-dept">{p.dept}</span>
                        {tendencyCell(p)}
                        <span className="evs-leader-num evs-lp-adjusted" data-testid="evs-lp-calib-adjusted">
                          {calibAdjustedText(p)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )
        )}

        {shownTab === 'calib' && !calibrationEnabled && (
          <div className="evs-calib-off" data-testid="evs-calib-off">
            <div className="evs-calib-off-title">{L.calibOffTitle}</div>
            <p className="evs-calib-off-body">{L.calibOffBody}</p>
            {onOpenCycleSettings && (
              <button
                type="button"
                className="evc-btn is-ghost"
                onClick={() => onOpenCycleSettings()}
                data-testid="evs-calib-off-settings"
              >
                {L.calibOffCta}
              </button>
            )}
          </div>
        )}

        {/* 2026-12-09 시안(dashboard-calib-result.html) — 전후 비교 표 패널 + 3칸 띠·워크스페이스 열기 패널 */}
        {shownTab === 'calib' && calibrationEnabled && calibResult && showHeadCard && (
          <EvalDashCalibTab
            L={L}
            result={calibResult}
            guides={Object.fromEntries(gradeDistribution.filter((d) => d.guidelinePct != null).map((d) => [d.gradeKey, d.guidelinePct]))}
            onOpenWorkspace={onOpenWorkspace}
          />
        )}
        {shownTab === 'calib' && calibrationEnabled && calibResult && !showHeadCard && (
          <>
            {/* Block 1 — 요약 지표 3-up */}
            <div className="evs-kpis evs-cd-cards" data-testid="evs-cd-cards">
              <div className="evs-kpi tone-accent">
                <span className="evs-kpi-value">{calibResult.adjustedCount}<span className="evs-kpi-unit">{L.unit}</span></span>
                <span className="evs-kpi-label">{L.cdAdjusted}</span>
                <span className="evs-kpi-sub">{fmt(L.cdOfTotal, { total: calibResult.total, pct: calibResult.total > 0 ? Math.round((100 * calibResult.adjustedCount) / calibResult.total) : 0 })}</span>
              </div>
              <div className="evs-kpi tone-green">
                <span className="evs-kpi-value">{calibResult.upwardCount}<span className="evs-kpi-unit">{L.unit}</span></span>
                <span className="evs-kpi-label"><span className="evs-cd-arrow is-up"><ArrowUpIcon size={14} /></span>{L.cdUpward}</span>
                <span className="evs-kpi-sub">{L.cdUpwardSub}</span>
              </div>
              <div className="evs-kpi evs-cd-down">
                <span className="evs-kpi-value">{calibResult.downwardCount}<span className="evs-kpi-unit">{L.unit}</span></span>
                <span className="evs-kpi-label"><span className="evs-cd-arrow is-down"><ArrowDownIcon size={14} /></span>{L.cdDownward}</span>
                <span className="evs-kpi-sub">{L.cdDownwardSub}</span>
              </div>
            </div>

            {/* Block 2 — 조정 전후 등급 분포 비교 */}
            <section className="evc-card evs-ov-card">
              <div className="evs-ov-head">
                <h3 className="evc-card-name">{L.cdDistTitle}</h3>
                {calibResult.afterExcellentGuidelinePct != null && (
                  <span className="evs-chart-legend evs-head-legend" data-testid="evs-cd-legend">
                    <span className="evs-chart-legend-item">
                      <span className="evs-legend-guide" aria-hidden />
                      {L.guidelineLabel}
                    </span>
                  </span>
                )}
              </div>
              {/* PW-1047 ① 등급마다 막대 한 줄 — 조정 후를 칠하고, 조정 전은 눈금으로 겹친다.
                  늘었다·줄었다를 초록·빨강으로 칠하지 않는다(최하가 늘어도 초록이 되던 문제). */}
              {calibMismatch ? (
                <p className="evs-cd-mismatch" role="alert" data-testid="evs-cd-mismatch">
                  <AlertIcon size={14} /> {L.cdMismatch}
                </p>
              ) : (
              /* PW-2786 — 쌓은 막대(조정 후) + 등급 칸(인원 · 비율 · 탁월만 가이드라인). 조정 전은 칸 안 줄로 옮긴다.
                 지금 화면에 없던 «벗어난 정도»는 넣지 않는다(11-13 커트). */
              <GradeDistCells
                L={L}
                testId="evs-cd-dist"
                grades={calibResult.before.map((b, i) => {
                  const a = calibResult.after[i] ?? { count: 0, pct: 0 };
                  const changed = a.count !== b.count;
                  const deltaPct = a.pct - b.pct;
                  const guide = i === 0 ? calibResult.afterExcellentGuidelinePct : null;
                  return {
                    gradeKey: b.gradeKey,
                    label: b.label,
                    count: a.count,
                    pct: a.pct,
                    guidelinePct: guide,
                    extra: (
                      <>
                        {changed && (
                          <span className="evs-cd-change" data-testid="evs-cd-change">
                            {fmt(L.cdChangeLine, { before: b.count, after: a.count, unit: L.unit })} ({deltaPct > 0 ? `+${deltaPct}` : deltaPct}%p)
                          </span>
                        )}
                        {guide != null && a.pct > guide && (
                          <span className="evs-cd-over" data-testid="evs-cd-guide-over">{L.cdGuideExceed}</span>
                        )}
                      </>
                    ),
                  };
                })}
              />
              )}
              {/* PW-2691 — 조정 0건이면 같은 문장이 아래 «등급 조정 상세» 카드에 있어 여기선 뺀다 */}
              {calibResult.summary && calibResult.adjustedCount > 0 && (
                <p className="evs-cd-summary" data-testid="evs-cd-summary">{calibResult.summary}</p>
              )}
              <CalibResultInsight L={L} insight={calibResultInsight} onRetry={onLoadCalibResultInsight} onLoad={onLoadCalibResultInsight} translate={calibResultInsightTranslate} />
            </section>

            {/* Block 3 — 개별 조정 위임 카드 */}
            <section className="evc-card evs-ov-card">
              <h3 className="evc-card-name">{L.cdDetailTitle}</h3>
              <div className="evs-cd-delegate">
                <div className="evs-cd-delegate-text">
                  {calibResult.adjustedCount === 0 ? (
                    <div className="evs-cd-delegate-line">{L.cdEmpty}</div>
                  ) : (
                    <div className="evs-cd-delegate-line">
                      {fmt(L.cdSummaryLine, { n: calibResult.adjustedCount })}
                      <span className="evs-cd-delegate-sub">{fmt(L.cdSummaryDelta, { u: calibResult.upwardCount, d: calibResult.downwardCount })}</span>
                    </div>
                  )}
                  <div className="evs-cd-delegate-note">{L.cdDelegateNote}</div>
                </div>
                {/* PW-2691 — 이 화면의 주 동작이 아니라 다른 화면으로 가는 길이라 흰 보조 버튼 */}
                <Button
                  variant="secondary"
                  onClick={() => {
                    setTab('calib_work');
                    onOpenWorkspace?.();
                  }}
                  data-testid="evs-cd-workspace"
                >
                  {L.cdOpenWorkspace}
                  <ChevronRightIcon size={16} />
                </Button>
              </div>
            </section>
          </>
        )}

        {/* 2026-12-09 시안(dashboard-exec.html) — J1~J4 바로 가기 줄 + 섹션 세로 쌓기 */}
        {shownTab === 'exec' && showHeadCard && (
          <EvalDashExecTab
            L={L}
            grades={gradeDistribution.map((d) => ({
              gradeKey: d.gradeKey,
              label: d.label ?? d.gradeKey,
              count: d.count ?? 0,
              pct: distPct(d),
              guidelinePct: d.guidelinePct ?? null,
            }))}
            companyExcellentPct={excellentPct}
            summary={execSummary}
            competencyGapList={competencyGapList}
            depts={deptStats}
            patterns={leaderPatterns}
            calibrationEnabled={calibrationEnabled}
            nineBox={nineBox}
            nineBoxPending={peoplePending}
            requests={promotionRequests}
            statusMeta={prStatusMeta}
            presets={filterPresets}
            onNineBoxNameClick={onNineBoxNameClick}
            onExportCsv={onExportCsv}
            onOpenFilter={onOpenExecFilter}
            aiDiagnosis={aiDiagnosis}
            onGenerateAiDiagnosis={onGenerateAiDiagnosis}
            deptLevels={deptLevels}
            deptLevel={deptLevel}
            onDeptLevelChange={onDeptLevelChange}
          />
        )}
        {shownTab === 'exec' && !showHeadCard && (
          <div className="evs-exec" data-testid="evs-exec">
            {/* PW-2691 — 안쪽 탭은 글 길이만큼의 판, 누가 무엇을 보나는 그 옆 한 줄(ⓘ) */}
            <div className="evs-exec-head">
            <SegmentedControl
              className="evs-exec-tabs"
              items={[
                { value: 'j1', label: L.execJ1, testId: 'evs-exec-tab-j1' },
                { value: 'j2', label: L.execJ2, testId: 'evs-exec-tab-j2' },
                { value: 'j3', label: L.execJ3, testId: 'evs-exec-tab-j3' },
                { value: 'j4', label: L.execJ4, testId: 'evs-exec-tab-j4' },
              ]}
              value={execSection}
              onChange={setExecSection}
            />
            <p className="evs-exec-banner"><InfoIcon size={16} /> {L.execBanner}</p>
            </div>

            {/* J1 — 전사 서머리 */}
            {execSection === 'j1' && (
              <>
                {okrHiddenNotice}
                <div className="evs-two-col">
                  <section className="evc-card evs-ov-card">
                    <div className="evs-ov-head">
                      <h3 className="evc-card-name">{L.j1DistTitle}</h3>
                      {gradeDistribution.some((d) => d.guidelinePct != null) && (
                        <span className="evs-chart-legend evs-head-legend">
                          <span className="evs-chart-legend-item"><span className="evs-legend-guide" aria-hidden />{L.guidelineLabel}</span>
                        </span>
                      )}
                    </div>
                    {gradeDistribution.length === 0 ? (
                      <p className="evc-empty-sub">{L.empty}</p>
                    ) : (
                      /* PW-2786 — 전사 요약과 같은 쌓은 막대 + 등급 칸. 막대 길이도 최다 인원 대비가 아니라 «전체 대비 %». */
                      <GradeDistCells
                        L={L}
                        showDeviation
                        testId="evs-j1-dist-cells"
                        grades={gradeDistribution.map((d) => ({
                          gradeKey: d.gradeKey,
                          label: d.label ?? d.gradeKey,
                          count: d.count ?? 0,
                          pct: distPct(d),
                          guidelinePct: d.guidelinePct,
                        }))}
                      />
                    )}
                  </section>
                  <section className="evc-card evs-ov-card" data-testid="evs-j1-ratio">
                    <h3 className="evc-card-name">{L.j1RatioTitle}</h3>
                    {/* §13 — 하향 평가지에 역량 항목이 없으면 비율을 그리지 않고 이유를 말한다. */}
                    {execSummary?.hasCompetencyItems === false && (
                      <p className="evc-empty-sub" data-testid="evs-j1-no-competency">{L.j1NoCompetency}</p>
                    )}
                    {[
                      execSummary?.hasCompetencyItems === false
                        ? null
                        : { label: L.j1CompLabel, val: execSummary?.competencyAvg, max: scaleMaxOf({ scaleMax: execSummary?.competencyScaleMax }), tone: 'purple' },
                      { label: L.j1WorkLabel, val: execSummary?.workAchievementAvg, max: scaleMaxOf({ scaleMax: execSummary?.workAchievementScaleMax }), tone: 'accent' },
                    ].filter(Boolean).map((r) => (
                      <div className="evs-j1-ratio-row" key={r.label}>
                        <span className="evs-j1-ratio-label">{r.label}</span>
                        <div className="evs-dist-track evs-j1-ratio-track">
                          <div className={`evs-j1-ratio-fill tone-${r.tone}`} style={{ width: `${r.val != null ? (r.val / r.max) * 100 : 0}%` }} />
                        </div>
                        <span className="evs-j1-ratio-val">{r.val != null ? `${r.val.toFixed(1)}/${r.max}` : L.j1NoScore}</span>
                      </div>
                    ))}
                    <p className="evs-dist-guide-cap evs-j1-ratio-note">{L.j1RatioNote}</p>
                    {competencyGapList}
                  </section>
                </div>

                <section className="evc-card evs-ov-card" data-testid="evs-j1-dept">
                  <h3 className="evc-card-name">{L.j1DeptTitle}</h3>
                  {deptStats.length === 0 ? (
                    <p className="evc-empty-sub">{L.deptDataEmpty}</p>
                  ) : (
                    <div className="evs-leader-table">
                      <div className="evs-leader-row evs-j1-drow evs-leader-head" role="row" style={{ '--gcols': deptStats[0]?.gradeCounts.length || 3 }}>
                        <DeptSortHead sortKey="dept" label={L.deptColDept} sort={deptSort} onSort={setDeptSort} className="" />
                        <DeptSortHead sortKey="total" label={L.deptColCount} sort={deptSort} onSort={setDeptSort} />
                        {(deptStats[0]?.gradeCounts ?? []).map((g) => (
                          <DeptSortHead key={g.gradeKey} sortKey={`grade:${g.gradeKey}`} label={g.label} sort={deptSort} onSort={setDeptSort} />
                        ))}
                        <DeptSortHead sortKey="comp" label={L.j1ColComp} sort={deptSort} onSort={setDeptSort} />
                        <DeptSortHead sortKey="work" label={L.j1ColWork} sort={deptSort} onSort={setDeptSort} />
                        <DeptSortHead sortKey="achieve" label={L.j1ColAchieve} sort={deptSort} onSort={setDeptSort} />
                      </div>
                      {sortDeptStats(deptStats, deptSort).map((d) => (
                        <div className="evs-leader-row evs-j1-drow" role="row" key={d.dept} data-testid="evs-j1-dept-row" style={{ '--gcols': d.gradeCounts.length }}>
                          <span className="evs-leader-name">{d.dept}</span>
                          <span className={`evs-leader-num${d.total > 0 ? ' is-sub' : ' is-muted'}`}>{d.total}{L.unit}</span>
                          {d.gradeCounts.map((g, i) => (
                            <span className={`evs-leader-num${g.count > 0 ? ` ${segClass(i, d.gradeCounts.length)}-text` : ' is-muted'}`} key={g.gradeKey}>{g.count}</span>
                          ))}
                          <span className="evs-leader-num">{d.competencyAvg != null ? d.competencyAvg.toFixed(1) : L.j1NoScore}</span>
                          <span className="evs-leader-num">{d.workAchievementAvg != null ? d.workAchievementAvg.toFixed(1) : L.j1NoScore}</span>
                          {d.avgAchieve == null ? (
                            <span className="evs-leader-num is-muted">{L.cwOkrHidden}</span>
                          ) : (
                            <span className="evs-leader-num">{d.avgAchieve}%</span>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}

            {/* J2 — 리더 평가 패턴(탭 C 데이터 재사용) — «리더별 평가 패턴» 탭과 같은 모양 */}
            {execSection === 'j2' && (
              <section className="evc-card evs-ov-card" data-testid="evs-exec-j2">
                <div className="evs-ov-head">
                  <h3 className="evc-card-name">{L.execJ2Title}</h3>
                </div>
                {leaderPatterns.length === 0 ? (
                  <p className="evs-ov-search-empty">{L.lpEmpty}</p>
                ) : (
                  <>
                    {renderPatternBanner()}
                    {renderPatternRows(false, true)}
                  </>
                )}
              </section>
            )}

            {/* J3 — 9블록 매트릭스 + 승진 요청 */}
            {execSection === 'j3' && (
              <>
                {/* PW-2691 — «누가 보이나» 안내: 원온원·매니저 «보는 범위» 줄(.ono-filter-notice) 모양 — 눈 아이콘 + 12px 초록 글 */}
                <p className="evs-exec-confidential"><EyeIcon size={16} /> {L.nbConfidential}</p>
                <div className="evs-two-col evs-exec-j3">
                  <section className="evc-card evs-ov-card">
                    <h3 className="evc-card-name">{L.nbTitle}</h3>
                    {/* PW-2440 §9.F.4-A — 볼 사람이 없는 것과 아직 안 낸 것을 가른다. HR 응답에는 viewableCount 가 없다. */}
                    {nineBox?.viewableCount === 0 ? (
                      <p className="evc-empty-sub" data-testid="evs-nb-no-viewable">{L.nbNoViewable}</p>
                    ) : !nineBox || nineBox.assessedCount === 0 ? (
                      <p className="evc-empty-sub" data-testid="evs-nb-empty">{L.nbEmpty}</p>
                    ) : peoplePending ?? (() => {
                      const yKeys = ['recommended', 'deferred', 'not_yet'];
                      const xKeys = ['urgent', 'moderate', 'maintain'];
                      const yLabel = { recommended: L.nbYRecommended, not_yet: L.nbYNotYet, deferred: L.nbYDeferred };
                      const xLabel = { urgent: L.nbXUrgent, moderate: L.nbXModerate, maintain: L.nbXMaintain };
                      const yTone = { recommended: 'green', not_yet: 'neutral', deferred: 'amber' };
                      return (
                        <div data-testid="evs-ninebox">
                          <p className="evs-nb-axis" data-testid="evs-nb-axis-x">{L.nbAxisX} <ArrowRightIcon size={14} /></p>
                          <div className={`evs-nb-grid${nineBox.aside ? ' has-aside' : ''}`}>
                            <span className="evs-nb-corner" />
                            {xKeys.map((x) => <span className="evs-nb-xhead" key={x}>{xLabel[x]}</span>)}
                            {nineBox.aside && <NineBoxAsideHead aside={nineBox.aside} L={L} />}
                            {yKeys.map((y) => (
                              <Fragment key={y}>
                                <span className={`evs-nb-yhead tone-${yTone[y]}`}>
                                  <StatusBadge className={`evs-lp-tag tone-${yTone[y]}`}>{yLabel[y]}</StatusBadge>
                                </span>
                                {xKeys.map((x) => {
                                  const members = nineBox.cells[y][x];
                                  const highlight = y === 'recommended' && x === 'urgent';
                                  return (
                                    <div className={`evs-nb-cell x-${x}${highlight ? ' is-priority' : ''}`} key={x} data-testid={`evs-nb-cell-${y}-${x}`}>
                                      <NineBoxCellBody
                                        members={members}
                                        L={L}
                                        testId={`evs-nb-count-${y}-${x}`}
                                        title={`${yLabel[y]} × ${xLabel[x]}`}
                                        onPick={(m) => { setNbSelectedMember(m.memberId); if (onNineBoxNameClick) onNineBoxNameClick(m.memberId); }}
                                        renderName={(m) => (
                                          <button type="button" className="evs-nb-name" key={m.memberId} onClick={() => { setNbSelectedMember(m.memberId); if (onNineBoxNameClick) onNineBoxNameClick(m.memberId); }}>{m.name || m.memberId}</button>
                                        )}
                                      />
                                    </div>
                                  );
                                })}
                                {/* PW-2537 — 이름 클릭(승진 요청)은 어느 칸에서나 같다(요약 정책 §9.F.4). */}
                                {nineBox.aside && (
                                  <div className="evs-nb-cell x-aside" data-testid={`evs-nb-aside-${y}`}>
                                    <NineBoxCellBody
                                      members={nineBox.aside.rows[y] ?? []}
                                      L={L}
                                      testId={`evs-nb-count-aside-${y}`}
                                      title={`${yLabel[y]} × ${nineBox.aside.kind === 'company_off' ? L.nbAsideCompanyOff : L.nbAsideLocked}`}
                                      onPick={(m) => { setNbSelectedMember(m.memberId); if (onNineBoxNameClick) onNineBoxNameClick(m.memberId); }}
                                      renderName={(m) => (
                                        <button type="button" className="evs-nb-name" key={m.memberId} onClick={() => { setNbSelectedMember(m.memberId); if (onNineBoxNameClick) onNineBoxNameClick(m.memberId); }}>{m.name || m.memberId}</button>
                                      )}
                                    />
                                  </div>
                                )}
                              </Fragment>
                            ))}
                          </div>
                          <p className="evs-nb-caption" data-testid="evs-nb-axis-y">{L.nbAxisY}</p>
                        </div>
                      );
                    })()}
                  </section>
                  <section className="evc-card evs-ov-card" data-testid="evs-exec-pr">
                    <PromotionRequestList
                      L={L}
                      requests={promotionRequests}
                      selectedMemberId={nbSelectedMember}
                      onShowAll={() => setNbSelectedMember(null)}
                      statusMeta={prStatusMeta}
                    />
                  </section>
                </div>
              </>
            )}

            {/* J4 — 필터 / CSV */}
            {execSection === 'j4' && (
              <section className="evc-card evs-ov-card" data-testid="evs-exec-j4">
                <div className="evs-ov-head">
                  <h3 className="evc-card-name">{L.execJ4Title}</h3>
                  <div className="evs-j4-actions">
                    <Button variant="ghost" size="sm" data-testid="evs-j4-reset">{L.j4Reset}</Button>
                    {/* CSV 는 HR Admin 만 — 조직장·위원회는 조회만(요약 정책 §9.F.5). 핸들러를 안 주면 버튼이 없다. */}
                    {onExportCsv && (
                      <Button variant="primary" size="sm" onClick={() => onExportCsv()} data-testid="evs-j4-csv">
                        <DownloadIcon size={16} />
                        {L.j4Csv}
                      </Button>
                    )}
                  </div>
                </div>
                <p className="evs-j4-desc">{L.j4Desc}</p>
                <div className="evs-j4-presets">
                  {filterPresets.length === 0 ? (
                    <span className="evc-empty-sub">{L.j4NoPreset}</span>
                  ) : (
                    filterPresets.map((p) => (
                      <StatusBadge className="evs-j4-pill" key={p.id} data-testid="evs-j4-pill">
                        <StatusBadge className={`evs-j4-pill-tag${p.isShared ? ' is-shared' : ''}`}>{p.isShared ? L.j4Shared : L.j4Personal}</StatusBadge>
                        {p.name}
                      </StatusBadge>
                    ))
                  )}
                  {onSaveFilterPreset && (
                    <button type="button" className="evs-j4-save" onClick={() => onSaveFilterPreset()} data-testid="evs-j4-save">{L.j4SavePreset}</button>
                  )}
                </div>
              </section>
            )}
          </div>
        )}

        {/* 2026-12-09 시안(dashboard-reviewee.html) — 한 패널: 목록 | 상세(결론 → 근거) */}
        {shownTab === 'integrated' && showHeadCard && (peoplePending ?? (
          <EvalDashRevieweeTab
            L={L}
            groups={revieweeGroups.map((g) => ({
              dept: g.dept,
              members: g.members.map((m) => ({ ...m, status: summaryStatusOf(m.memberId, m.summaryStatus) })),
            }))}
            selectedId={selectedMemberId}
            onSelect={onSelectMember}
            detail={memberDetail}
            loading={memberDetailLoading}
            statusLabel={summaryStatusLabel}
            gradeTone={(label) => ({ 'seg-top': 'success', 'seg-mid': 'progress', 'seg-bottom': 'danger' })[gradeSeg(label)]}
            viewerIsHr={summaryViewerIsHr}
            onGenerate={onGenerateSummary && memberDetail ? (regenerate) => runGenerate(memberDetail.memberId, regenerate) : null}
            onReview={onCompleteSummaryReview && memberDetail ? () => runReview(memberDetail.memberId) : null}
            onOpenCalibSource={onOpenCalibSource}
            onOpenManagerSource={onOpenManagerSource}
            query={revieweeQuery}
            onQuery={integrated.length > 12 ? setRevieweeQuery : undefined}
            total={integrated.length}
          />
        ))}
        {shownTab === 'integrated' && !showHeadCard && (
          <div className="evs-re" data-testid="evs-reviewee">
            {/* 좌: 피평가자 목록 */}
            {/* PW-2684 — 피평가자가 수백 명이면: 이름·부서 검색 + 인원수, 목록만 칸 안에서 스크롤(부서 머리 고정). */}
            <section className="evc-card evs-re-list">
              <h3 className="evc-card-name">
                {L.reListTitle}
                <span data-testid="evs-re-access-info"><FieldInfo description={L.reAccessNote} /></span>
              </h3>
              {!peoplePending && integrated.length > 0 && (
                <div className="evs-re-filter">
                  <SearchInput
                    className="dp-search evs-re-search"
                    value={revieweeQuery}
                    onChange={(e) => setRevieweeQuery(e.target.value)}
                    placeholder={L.reSearch}
                    data-testid="evs-re-search"
                  />
                  <span className="evs-re-count" data-testid="evs-re-count">{fmt(L.reCount, { n: shownReviewees.length })}</span>
                </div>
              )}
              {peoplePending ? peoplePending : integrated.length === 0 ? (
                <p className="evc-empty-sub">{L.reEmptyList}</p>
              ) : shownReviewees.length === 0 ? (
                <FilteredEmpty className="evs-re-search-empty" text={L.reSearchEmpty} by="search" onClear={() => setRevieweeQuery('')} testId="evs-re-search-empty" />
              ) : (
                <div className="evs-re-groups">
                  {revieweeGroups.map((g) => (
                    <div key={g.dept}>
                      <div className="evs-re-group-dept">{g.dept}</div>
                      {g.members.map((m) => (
                        <button
                          type="button"
                          key={m.memberId}
                          className={`evs-re-item${selectedMemberId === m.memberId ? ' is-sel' : ''}`}
                          onClick={() => onSelectMember && onSelectMember(m.memberId)}
                          data-testid={`evs-re-item-${m.memberId}`}
                        >
                          <span className="evs-leader-avatar" style={{ position: 'relative' }}>{(m.name || '?').slice(0, 1)}<AvatarPhoto photo={m.avatar} name={m.name} /></span>
                          {/* [PW-1466] §8.2 — 이름 아래 직함, 그 아래 요약 상태.
                              [PW-2628] 점만 두면 뜻을 몰라 «● 상태 글자»로 보인다(디자이너 매니저 KR 목록 .mgr-kr-status 모양).
                              검수 완료는 따로 있던 초록 딱지와 점을 이 한 줄로 합쳤다. */}
                          <span className="evs-re-item-who">
                            <span className="evs-re-item-name">{m.name || m.memberId}</span>
                            <span className="evs-re-item-sub">
                              {m.title && <span className="evs-re-item-title" title={m.title} data-testid="evs-re-item-title">{m.title}</span>}
                              <span
                                className={`evs-re-item-status is-${summaryStatusOf(m.memberId, m.summaryStatus)}`}
                                data-testid={`evs-re-item-status-${m.memberId}`}
                                data-status={summaryStatusOf(m.memberId, m.summaryStatus)}
                              >
                                <span
                                  className={`evs-re-dot is-${summaryStatusOf(m.memberId, m.summaryStatus)}`}
                                  data-testid={`evs-re-dot-${m.memberId}`}
                                  data-status={summaryStatusOf(m.memberId, m.summaryStatus)}
                                  aria-hidden
                                />
                                <span className="evs-re-item-status-label">{summaryStatusLabel(summaryStatusOf(m.memberId, m.summaryStatus))}</span>
                              </span>
                            </span>
                          </span>
                          {m.gradeLabel && (
                            <StatusBadge className={`evs-re-grade ${gradeSeg(m.gradeLabel)}`}>{m.gradeLabel}</StatusBadge>
                          )}
                        </button>
                      ))}
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 우: 상세 4섹션 */}
            <div className={`evs-re-detail${!memberDetailLoading && !selectedMemberId ? ' is-empty' : ''}`}>
              {memberDetailLoading ? (
                <section className="evc-card"><p className="evc-empty-sub">{L.reLoading}</p></section>
              ) : !selectedMemberId ? (
                <section className="evc-card"><p className="evc-empty-sub evs-re-prompt" data-testid="evs-re-prompt">{L.reSelectPrompt}</p></section>
              ) : !memberDetail ? (
                <section className="evc-card"><p className="evc-empty-sub">{memberDetailFailed ? L.cwHoverFailed : L.reNoData}</p></section>
              ) : (
                <>
                  <div className="evs-re-head">
                    <div>
                      <div className="evs-re-head-name">{memberDetail.name || memberDetail.memberId}</div>
                      <div className="evs-re-head-dept">{memberDetail.dept}</div>
                    </div>
                    <div className="evs-re-head-right">
                      {memberDetail.gradeLabel && (
                        <StatusBadge className={`evs-re-grade lg ${gradeSeg(memberDetail.gradeLabel)}`}>
                          {L.reFinalGrade}: {memberDetail.gradeLabel}
                        </StatusBadge>
                      )}
                      {memberDetail.calibration?.adjusted && (
                        <StatusBadge className="evs-lp-tag tone-amber">{L.reAdjustedBadge}</StatusBadge>
                      )}
                    </div>
                  </div>

                  <IntegratedSummaryActions
                    L={L}
                    detail={memberDetail}
                    status={summaryStatusOf(memberDetail.memberId, memberDetail.integratedSummary?.status)}
                    statusLabel={summaryStatusLabel(summaryStatusOf(memberDetail.memberId, memberDetail.integratedSummary?.status))}
                    failed={summaryFailed.has(memberDetail.memberId)}
                    viewerIsHr={summaryViewerIsHr}
                    notice={summaryActionNotice}
                    onGenerate={onGenerateSummary ? (regenerate) => runGenerate(memberDetail.memberId, regenerate) : null}
                    onReview={onCompleteSummaryReview ? () => runReview(memberDetail.memberId) : null}
                    translate={integratedSummaryTranslate}
                  />
                  {integratedSummaryTranslate?.notice}

                  {/* A. 셀프 */}
                  <section className="evc-card evs-re-sec">
                    <h3 className="evc-card-name evs-re-sec-self">{L.reSelfTitle}</h3>
                    <AiSummaryText L={L} text={memberDetail.integratedSummary?.selfSummary} status={memberDetail.integratedSummary?.status} testId="evs-re-ai-self" />
                    {memberDetail.self?.submitted && memberDetail.self.answers.length ? (
                      <div className="evs-re-answers">
                        {memberDetail.self.answers.map((a) => (
                          /* [PW-1466] §8.3.A — 확인하지 않은 AI 초안 답은 노란 배경 + «미확인» */
                          <div className={`evs-re-answer${a.aiUnconfirmed ? ' is-unconfirmed' : ''}`} key={a.id} data-testid="evs-re-self-answer">
                            {a.aiUnconfirmed && (
                              <StatusBadge tone="warning" className="evs-re-unconfirmed" data-testid="evs-re-unconfirmed">{L.reUnconfirmed}</StatusBadge>
                            )}
                            {answerScoreText(a) && <span className="evs-re-score">{L.reScore} <b className="evs-re-score-v">{answerScoreText(a)}</b></span>}
                            {checkedAnswerText(a, L.reNoneChecked) && <span className="evs-re-atext" data-testid="evs-re-checked">{checkedAnswerText(a, L.reNoneChecked)}</span>}
                            {a.textAnswer && <span className="evs-re-atext">{a.textAnswer}</span>}
                          </div>
                        ))}
                      </div>
                    ) : (
                      <p className="evc-empty-sub">{L.reSelfEmpty}</p>
                    )}
                  </section>

                  {/* B. 동료 — 이름은 그 답을 쓴 항목의 작성자 표기를 따른다(PW-2580 · summary §8.3.B) */}
                  <section className="evc-card evs-re-sec">
                    <h3 className="evc-card-name evs-re-sec-peer">{L.rePeerTitle}</h3>
                    <AiSummaryText
                      L={L}
                      text={memberDetail.integratedSummary?.peerSummary}
                      status={memberDetail.integratedSummary?.status}
                      testId="evs-re-ai-peer"
                      kicker={
                        memberDetail.integratedSummary?.peerNamedAuthors?.length
                          ? fmt(L.rePeerNamedKicker, { names: memberDetail.integratedSummary.peerNamedAuthors.join(' · ') })
                          : L.rePeerAnonKicker
                      }
                    />
                    <CommitteeSummaryNote
                      summary={memberDetail.integratedSummary}
                      hidden={memberDetail.integratedSummary?.peerHiddenForCommittee}
                      empty={memberDetail.integratedSummary?.peerNoCommitteeAnswers}
                      emptyText={L.rePeerNoCommittee}
                      L={L}
                      testId="evs-re-peer-committee-note"
                    />
                    {memberDetail.peer?.answers.length ? (
                      <div className="evs-re-answers">
                        {memberDetail.peer.answers.map((a) => (
                          <div className="evs-re-answer" key={a.id}>
                            {peerAuthorLabel(a, L) && <span className="evc-field-label" data-testid="evs-re-peer-author">{peerAuthorLabel(a, L)}</span>}
                            {answerScoreText(a) && <span className="evs-re-score">{L.reScore} <b className="evs-re-score-v">{answerScoreText(a)}</b></span>}
                            {checkedAnswerText(a, L.reNoneChecked) && <span className="evs-re-atext" data-testid="evs-re-checked">{checkedAnswerText(a, L.reNoneChecked)}</span>}
                            {a.textAnswer && <span className="evs-re-atext">{a.ceoHiddenOriginal ? <LockGlyph size={12} aria-hidden style={{ verticalAlign: '-1px', marginRight: 'var(--spacing-xs)' }} data-testid="evs-ceo-lock" /> : null}{a.textAnswer}</span>}
                          </div>
                        ))}
                      </div>
                    ) : memberDetail.integratedSummary?.status !== 'none' &&
                      (memberDetail.integratedSummary?.peerNoCommitteeAnswers || memberDetail.integratedSummary?.peerHiddenForCommittee) ? null : (
                      /* [pivit-work PW-3253 · §8.3.B] 위 «위원회에 공개한 동료 리뷰 답이 없어…» 안내와 «미완료 상태» 문구를 섞지 않는다. */
                      <p className="evc-empty-sub">{fmt(L.rePeerEmpty, { n: memberDetail.peer?.count ?? 0 })}</p>
                    )}
                  </section>

                  {/* C. 매니저 */}
                  <section className="evc-card evs-re-sec">
                    <div className="evs-ov-head">
                      <h3 className="evc-card-name evs-re-sec-manager">{L.reManagerTitle}</h3>
                      {onOpenManagerSource && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => onOpenManagerSource(memberDetail.memberId)}
                          data-testid="evs-re-manager-source"
                        >
                          {L.reOpenSource}
                          <ChevronRightIcon size={14} />
                        </Button>
                      )}
                    </div>
                    <AiSummaryText L={L} text={memberDetail.integratedSummary?.managerSummary} status={memberDetail.integratedSummary?.status} testId="evs-re-ai-manager" />
                    {/* [pivit-work PW-3253 · §8.3.C ④⑤] ⑤ «조직장이 요약을 다시 만들면 보입니다.»는 글 대신 이 자리. ④ «…답이 없어»는
                        «매니저 부여 등급» 배지 아래 — 배지가 없는 차수 화면 · 미제출이면 이 자리. */}
                    <CommitteeSummaryNote
                      summary={memberDetail.integratedSummary}
                      hidden={memberDetail.integratedSummary?.managerHiddenForCommittee}
                      empty={
                        memberDetail.integratedSummary?.managerNoCommitteeAnswers &&
                        !(!leaderRoundsOf(memberDetail.manager) && memberDetail.manager?.submitted && memberDetail.manager.gradeLabel)
                      }
                      emptyText={L.reManagerNoCommittee}
                      L={L}
                      testId="evs-re-manager-committee-note"
                    />
                    {/* [pivit-work PW-2784 · summary §8.3.C] 겸직 조직장마다의 AI 요약 — 주 소속 쪽 요약과 나란히, 머리는 그 칸의 «겸직 B팀» 꼬리표. */}
                    {(concurrentRoundsOf(memberDetail.manager, L) ?? []).map((c) => {
                      const text = memberDetail.integratedSummary?.managerConcurrentSummaries?.find(
                        (x) => x.evaluatorId === c.evaluatorId,
                      )?.summary;
                      const kicker = `${L.reAiSummary} · ${c.badge}${c.evaluatorName ? ` · ${c.evaluatorName}` : ''}`;
                      if (!text && memberDetail.integratedSummary?.status !== 'none' && memberDetail.integratedSummary?.concurrentNoCommitteeAnswers?.includes(c.evaluatorId)) {
                        return (
                          <p className="evc-empty-sub" key={`ai-${c.key}`} data-testid={`evs-re-manager-concurrent-committee-note-${c.evaluatorId}`}>
                            {`${c.badge}${c.evaluatorName ? ` · ${c.evaluatorName}` : ''}`} · {L.reManagerNoCommittee}
                          </p>
                        );
                      }
                      return text ? (
                        <AiSummaryText
                          key={`ai-${c.key}`}
                          L={L}
                          text={text}
                          status={memberDetail.integratedSummary?.status}
                          kicker={kicker}
                          testId={`evs-re-ai-manager-concurrent-${c.evaluatorId}`}
                        />
                      ) : null;
                    })}
                    {/* [pivit-work PW-2784 · summary §8.3.C] «겸직 조직장» 칸 묶음은 아래 주 소속 쪽 묶음 다음에 나란히. */}
                    {leaderRoundsOf(memberDetail.manager) ? (
                      <LeaderRoundsDetail
                        rounds={[...leaderRoundsOf(memberDetail.manager), ...(concurrentRoundsOf(memberDetail.manager, L) ?? [])]}
                        L={L}
                        grades={roundGrades}
                        showCompensation
                      />
                    ) : memberDetail.manager?.submitted ? (
                      <>
                        {memberDetail.manager.gradeLabel && (
                          <StatusBadge className="evs-lp-tag tone-green evs-re-mgrade">{L.reManagerGrade}: {memberDetail.manager.gradeLabel}</StatusBadge>
                        )}
                        {memberDetail.manager.gradeLabel && !memberDetail.integratedSummary?.managerHiddenForCommittee && (
                          <CommitteeSummaryNote
                            summary={memberDetail.integratedSummary}
                            hidden={false}
                            empty={memberDetail.integratedSummary?.managerNoCommitteeAnswers}
                            emptyText={L.reManagerNoCommittee}
                            L={L}
                            testId="evs-re-manager-committee-note"
                          />
                        )}
                        <div className="evs-re-answers">
                          {memberDetail.manager.answers.map((a) => (
                            <div className="evs-re-answer" key={a.id}>
                              {answerScoreText(a) && <span className="evs-re-score">{L.reScore} <b className="evs-re-score-v">{answerScoreText(a)}</b></span>}
                              {checkedAnswerText(a, L.reNoneChecked) && <span className="evs-re-atext" data-testid="evs-re-checked">{checkedAnswerText(a, L.reNoneChecked)}</span>}
                              {a.textAnswer && <span className="evs-re-atext">{a.textAnswer}</span>}
                            </div>
                          ))}
                        </div>
                        {memberDetail.manager.assessment && (
                          <div className="evs-cw-detail-block" data-testid="evs-re-mgr-confidential">
                            <div className="evs-cw-review-k">
                              <LockIcon size={12} /> {L.reManagerConfidentialTitle}
                            </div>
                            <ManagerNoteLines note={memberDetail.manager.assessment} L={L} />
                          </div>
                        )}
                      </>
                    ) : (
                      <p className="evc-empty-sub">{L.reManagerEmpty}</p>
                    )}
                    {!leaderRoundsOf(memberDetail.manager) && concurrentRoundsOf(memberDetail.manager, L) && (
                      <LeaderRoundsDetail rounds={concurrentRoundsOf(memberDetail.manager, L)} L={L} grades={roundGrades} />
                    )}
                  </section>

                  {/* D. 캘리브레이션 */}
                  <section className="evc-card evs-re-sec">
                    <h3 className="evc-card-name">{L.reCalibTitle}<WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" /></h3>
                    {memberDetail.calibration?.finalGradeLabel ? (
                      <>
                        <div className="evs-re-calib-final">
                          {L.reFinalGrade}: <strong>{memberDetail.calibration.finalGradeLabel}</strong>
                          <StatusBadge className={`evs-lp-tag ${memberDetail.calibration.adjusted ? 'tone-amber' : 'tone-green'}`}>
                            {memberDetail.calibration.adjusted ? L.reCalibAdjusted : L.reCalibOriginal}
                          </StatusBadge>
                        </div>
                        {memberDetail.calibration.history.map((h, i) => (
                          h.kind === 'level' ? (
                            // PW-3935 — 레벨 조정 줄은 등급 화살표 대신 «레벨 · 직급 Senior → Lead».
                            <div className="evs-re-calib-hist" key={i} data-testid="evs-re-calib-hist-level">
                              {L.cwLevelLogTag} · <strong>{h.levelText ?? ''}</strong>{h.note ? ` · ${h.note}` : ''}
                            </div>
                          ) : (
                          <div className="evs-re-calib-hist" key={i}>
                            {h.fromLabel ?? L.noneLabel} <span className="ev-flow-arrow" aria-hidden="true"><ArrowRightIcon size={12} /></span> <strong>{h.toLabel ?? L.noneLabel}</strong>{h.note ? ` · ${h.note}` : ''}
                          </div>
                          )
                        ))}
                      </>
                    ) : (
                      <p className="evc-empty-sub">{L.reCalibEmpty}</p>
                    )}
                  </section>
                </>
              )}
            </div>
          </div>
        )}

        {shownTab === 'calib_work' && !workspaceOnly && (
          /* 요약 대시보드에서는 워크스페이스를 직접 렌더하지 않고 독립 화면으로 유도(포인터 카드). */
          <div className="evs-cw-pointer" data-testid="evs-calib-pointer">
            <div className="evs-cw-pointer-title">
              {L.cwPointerTitle}
              <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />
            </div>
            {/* PW-486 끈 사이클 — 이동 안내 «위에» 미사용 안내를 얹고, 이동 버튼은 없앤다.
                살려 두면 빈 워크스페이스로 보내게 된다(§15.6⑤). */}
            {!calibrationEnabled ? (
              <div className="evs-calib-off" data-testid="evs-calib-off-workspace">
                <div className="evs-calib-off-title">{L.calibOffTitle}</div>
                <p className="evs-calib-off-body">{L.calibOffBody}</p>
              </div>
            ) : (
              <>
                <p className="evs-cw-pointer-body">{L.cwPointerBody}</p>
                <button
                  type="button"
                  className="evc-btn is-primary"
                  onClick={() => onOpenWorkspace?.()}
                  data-testid="evs-cw-pointer-cta"
                >
                  {L.cwPointerCta}
                </button>
              </>
            )}
          </div>
        )}

        {shownTab === 'calib_work' && workspaceOnly && (
          <div className="evs-cw" data-testid="evs-calib-workspace">
            {/* PW-1928 — 위원회를 열면 권한은 제목 옆 「조회 전용」/「위원장」이 말하므로 이 줄을 걷는다. */}
            {!cwSessionInline && nineBox && nineBox.assessedCount > 0 && (
            <div className="evs-cw-banner-row">
              {/* 세션을 열면 같은 버튼이 표 위 승진 마킹 요약 줄로 옮겨 간다(§9.1). */}
              {!cwSessionInline && nineBox && nineBox.assessedCount > 0 && (
                <button
                  type="button"
                  className="evc-btn is-ghost evs-cw-ninebox-btn"
                  onClick={() => setShowNineBox(true)}
                  data-testid="evs-cw-ninebox-open"
                >
                  {L.nbWorkspaceOpen}
                </button>
              )}
            </div>
            )}

            {showNineBox && nineBox && (
              <ModalShell
                title={L.nbTitle}
                description={
                  <span className="evs-exec-confidential"><LockIcon size={14} /> {L.nbConfidential}</span>
                }
                titleId="evs-cw-ninebox-title"
                closeLabel={L.cwClose}
                onClose={() => setShowNineBox(false)}
                footer={null}
                zIndex={1000}
                className="evc-shell is-xwide"
                overlayTestId="evs-cw-ninebox-modal"
              >
                {peoplePending ?? (() => {
                  const yKeys = ['recommended', 'deferred', 'not_yet'];
                  const xKeys = ['urgent', 'moderate', 'maintain'];
                  const yLabel = {
                    recommended: L.nbYRecommended,
                    not_yet: L.nbYNotYet,
                    deferred: L.nbYDeferred,
                  };
                  const xLabel = {
                    urgent: L.nbXUrgent,
                    moderate: L.nbXModerate,
                    maintain: L.nbXMaintain,
                  };
                  const yTone = {
                    recommended: 'green',
                    not_yet: 'neutral',
                    deferred: 'amber',
                  };
                  return (
                    <div data-testid="evs-cw-ninebox-grid">
                      <div className={`evs-nb-grid${nineBox.aside ? ' has-aside' : ''}`}>
                        <span className="evs-nb-corner" />
                        {xKeys.map((x) => (
                          <span className="evs-nb-xhead" key={x}>
                            {xLabel[x]}
                          </span>
                        ))}
                        {nineBox.aside && <NineBoxAsideHead aside={nineBox.aside} L={L} />}
                        {yKeys.map((y) => (
                          <Fragment key={y}>
                            <span className={`evs-nb-yhead tone-${yTone[y]}`}>
                              {yLabel[y]}
                            </span>
                            {xKeys.map((x) => {
                              const members = nineBox.cells[y][x];
                              const highlight =
                                y === 'recommended' && x === 'urgent';
                              return (
                                <div
                                  className={`evs-nb-cell x-${x}${highlight ? ' is-priority' : ''}`}
                                  key={x}
                                >
                                  <NineBoxCellBody
                                    members={members}
                                    L={L}
                                    title={`${yLabel[y]} × ${xLabel[x]}`}
                                    testId={`evs-cw-nb-count-${y}-${x}`}
                                    renderName={(m) => (
                                      <span
                                        className="evs-nb-name"
                                        key={m.memberId}
                                      >
                                        {m.name || m.memberId}
                                      </span>
                                    )}
                                  />
                                </div>
                              );
                            })}
                            {nineBox.aside && (
                              <div className="evs-nb-cell x-aside" data-testid={`evs-cw-nb-aside-${y}`}>
                                <NineBoxCellBody
                                  members={nineBox.aside.rows[y] ?? []}
                                  L={L}
                                  title={`${yLabel[y]} × ${nineBox.aside.kind === 'company_off' ? L.nbAsideCompanyOff : L.nbAsideLocked}`}
                                  renderName={(m) => (
                                    <span className="evs-nb-name" key={m.memberId}>
                                      {m.name || m.memberId}
                                    </span>
                                  )}
                                />
                              </div>
                            )}
                          </Fragment>
                        ))}
                      </div>
                      <p className="evs-nb-caption">{L.nbCaption}</p>
                    </div>
                  );
                })()}
              </ModalShell>
            )}

            {selectedAppealId && !cwAppealInSession && (
            <EvalCalibSheetModal
              asModal={cwAppealModal}
              ariaLabel={gradeAppeals.find((a) => a.id === selectedAppealId)?.memberName ?? ''}
              closeLabel={L.cwClose}
              onClose={closeAppeal}
              testId="evs-cw-appeal-modal"
            >
              {/* G5 — 어필 1인 재검토 */}
              {renderAppealReview()}
            </EvalCalibSheetModal>
            )}
            {/* 2026-12-09 — `cwAppealPresentation="modal"` 이면 재검토를 열어도 인박스 · 세션 목록은 그대로 둔다 */}
            {!cwAppealInline && (
            <>
            {/* 2026-12-09 — `cwSessionPresentation="modal"` 이면 세션을 열어도 목록은 그대로 두고 세션은 큰 가운데 창으로 뜬다 */}
            {!cwSessionInline && (
              /* G1 — 어필 인박스 + 내가 초대된 세션 조견표.
                 PW-2684 — 구역마다 흰 카드 하나에 줄 목록(줄 사이 옅은 선). 많아지면 처리된 어필은 앞 3건 + «이전 N건 더 보기»,
                 세션은 이름 검색 + 칸 안 스크롤. */
              (() => {
                const pendingAppeals = gradeAppeals.filter((a) => !isAppealDecided(a.status));
                const decidedAppeals = gradeAppeals.filter((a) => isAppealDecided(a.status));
                const shownDecided = decidedOpen ? decidedAppeals : decidedAppeals.slice(0, DECIDED_PREVIEW);
                const q = sessionQuery.trim().toLowerCase();
                const shownSessions = q ? calibSessions.filter((s) => (s.name || '').toLowerCase().includes(q)) : calibSessions;
                return (
              <>
              {/* PW-3750 · spec-calibration §3.2 «박스 안» — 사이클 박스 목록으로 돌아가기 · 이 사이클 이름 · 기간 */}
              {cycleBack && (
                <CalibCycleBackRow
                  label={cycleBack.label}
                  name={cycleBack.name}
                  period={cycleBack.period}
                  onBack={cycleBack.onBack}
                />
              )}
              <div className={`evs-cw-roster evs-cw-landing${cwLandingLayout === 'split' ? ' is-split' : ''}`}>
                {/* PW-3741 — 어필을 세션 안에서 보면(`cwAppealPlacement="session"`) 인박스 · 처리된 어필 칸을 그리지 않는다 */}
                {!cwAppealInSession && (<>
                <section className="evs-cwl-card evs-cw-inbox" data-testid="evs-cw-inbox-card">
                  <div className="evs-cwl-head">
                    <h3 className="evs-section-label evs-cwl-title">
                      {L.cwInboxTitle}
                      {pendingAppeals.length > 0 && (
                        <>{' '}<span className="evs-cwl-count">{pendingAppeals.length}</span></>
                      )}
                    </h3>
                  </div>
                  {pendingAppeals.length === 0 ? (
                    <div className="evs-cw-empty evs-cwl-empty">
                      <div className="evs-cw-empty-sub">{L.cwInboxEmpty}</div>
                    </div>
                  ) : (
                    pendingAppeals
                      .map((a) => (
                        renderAppealRow(a, { withSession: true })
                      ))
                  )}
                </section>
                  {decidedAppeals.length > 0 && (
                    <section className="evs-cwl-card" data-testid="evs-cw-decided-card">
                      <div className="evs-cwl-head">
                        <h3 className="evs-section-label evs-cwl-title" data-testid="evs-cw-decided-title">
                          {L.cwInboxDecidedTitle}{' '}<span className="evs-cwl-count">{decidedAppeals.length}</span>
                        </h3>
                      </div>
                      {shownDecided
                        .map((a) => (
                          <button
                            type="button"
                            key={a.id}
                            className="evs-cw-appeal"
                            onClick={() => onSelectAppeal?.(a.id)}
                            data-testid="evs-cw-appeal-decided"
                          >
                            {/* PW-2684 — 결과 딱지는 공용 뜻→색 표로: 반려 = 위험(빨강), 수용 = 성공(초록).
                                예전 클래스 겹침(.evs-cw-appeal-badge)이 색을 주황으로 덮어 «반려 완료»가 경고처럼 보였다. */}
                            <StatusBadge
                              tone={a.status === 'accepted' ? 'success' : 'danger'}
                              className="evs-cw-badge"
                              data-testid="evs-cw-decided-badge"
                            >
                              {appealDecidedText(a, L)}
                            </StatusBadge>
                            <AppealSourceBadge source={a.source} L={L} />
                            <div className="evs-cw-appeal-main">
                              <div className="evs-cw-appeal-name">
                                {a.memberName}
                                <span className="evs-cw-appeal-sub">
                                  {[a.job, a.team].filter((v) => v && String(v).trim()).map((v) => ` · ${v}`).join('')}
                                </span>
                              </div>
                              <div className="evs-cw-appeal-meta">
                                {L.cwReviewedByLabel}
                                {a.reviewedByName ? ` · ${a.reviewedByName}` : ''}
                                {a.reviewedAt ? ` · ${fmtDateTime(a.reviewedAt)}` : ''}
                              </div>
                            </div>
                            <span className="evs-cw-appeal-cta">{L.cwAppealResultCta}<ChevronRightIcon size={14} /></span>
                          </button>
                        ))}
                      {decidedAppeals.length > DECIDED_PREVIEW && (
                        <div className="evs-cwl-more">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setDecidedOpen((v) => !v)}
                            aria-expanded={decidedOpen}
                            data-testid="evs-cw-decided-more"
                          >
                            {decidedOpen
                              ? L.cwDecidedLess
                              : fmt(L.cwDecidedMore, { n: decidedAppeals.length - DECIDED_PREVIEW })}
                          </Button>
                        </div>
                      )}
                    </section>
                  )}
                </>)}
                <section className="evs-cwl-card" data-testid="evs-cw-sessions-card">
                <div className="evs-cw-roster-head evs-cwl-head">
                  <h3 className="evs-section-label evs-cwl-title">
                    {L.cwSessionsTitle}
                    {calibSessions.length > 0 && (
                      <>{' '}<span className="evs-cwl-count" data-testid="evs-cw-session-count">{calibSessions.length}</span></>
                    )}
                  </h3>
                  {canCreateSession && (
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={openCreateModal}
                      data-testid="evs-cw-create"
                    >
                      {L.cwCreateBtn}
                    </Button>
                  )}
                </div>
                {calibSessions.length > SESSION_SEARCH_MIN && (
                  <div className="evs-cwl-filter">
                    <SearchInput
                      className="dp-search evs-cwl-search"
                      value={sessionQuery}
                      onChange={(e) => setSessionQuery(e.target.value)}
                      placeholder={L.cwSessionSearch}
                      data-testid="evs-cw-session-search"
                    />
                  </div>
                )}
                {calibSessions.length === 0 ? (
                  /* 디자이너 원온원 «팀원 0명» 안내(종이 그림 + 제목 + 설명, .ono-team-empty) 모양 */
                  <EmptyState
                    className="evs-cw-empty evs-cwl-empty-page"
                    data-testid="evs-cw-empty"
                    icon={<EmptyPaper className="evs-cwl-paper" baseUrl={''} />}
                  >
                    <p className="dp-empty__title evs-cw-empty-title">{L.cwNoSessions}</p>
                    <p className="dp-empty__desc evs-cw-empty-sub">{L.cwNoSessionsSub}</p>
                  </EmptyState>
                ) : (
                  <div className="evs-cwl-scroll" data-testid="evs-cw-session-list">
                  {shownSessions.length === 0 && (
                    <FilteredEmpty text={L.cwSessionSearchEmpty} by="search" onClear={() => setSessionQuery('')} testId="evs-cw-session-search-empty" />
                  )}
                  {shownSessions.map((s) => (
                    <CalibSessionCard
                      key={s.id}
                      session={s}
                      L={L}
                      calibScopeLabel={calibScopeLabel}
                      fmt={fmt}
                      fmtDate={fmtDate}
                      onOpen={onSelectCalibSession}
                      appealCount={cwAppealInSession ? sessionPendingAppeals(s.id).length : 0}
                      manageLabel={hrPreStartEdit(s) ? L.cwSessionSelect : L.cwSessionManage}
                      onManage={onOpenCommittee ? openManageModal : null}
                    />
                  ))}
                  </div>
                )}
                </section>
              </div>
              </>
                );
              })()
            )}
            {!!selectedCalibSessionId && (
            <EvalCalibSheetModal
              asModal={cwSessionModal}
              ariaLabel={calibTable?.session?.name ?? ''}
              closeLabel={L.cwClose}
              onClose={() => onSelectCalibSession?.(null)}
              testId="evs-cw-session-modal"
            >
              {/* G2 — 세션 9칼럼 테이블 (read-only) */}
              <div className="evs-cw-table-view">
                {/* PW-2786 — «목록»은 카드 위 «‹ 목록» 돌아가기 글자 — 원온원 «‹ 목록으로»(.ono-my-back, stesslee 41a7f3d1) 값을 옮긴 .evs-cw-back. */}
                {!cwSessionModal && (
                <div className="evs-cw-back-row">
                  <Button
                    className="evs-cw-back"
                    onClick={() => onSelectCalibSession?.(null)}
                    data-testid="evs-cw-back"
                  >
                    <ChevronLeftGlyph size={16} />
                    {L.cwBack}
                  </Button>
                </div>
                )}
                {/* PW-2786 — 위원회 하나에 속한 것(이름·버튼·분포·승진 마킹·표)을 흰 카드 하나로 묶는다. 카드 안은 가는 선 세 구역. */}
                <div className={`evc-card evs-cw-session-card${cwSessionLayout === 'split' ? ' is-split' : ''}`} data-testid="evs-cw-session-card">
                {/* PW-1927 · PW-1928 — 제목 줄: 이름 · 범위 · 상태 딱지 · 내가 고칠 수 있나.
                    모양은 1on1 상세 창 머리(제목 + 완료 딱지 + 「열람모드」 회색 글)를 따른다. */}
                <div className="evs-cw-table-head" data-testid="evs-cw-table-head">
                  <div className="evs-cw-table-title">{calibTable?.session?.name ?? ''}</div>
                  {calibTable?.session && (
                    <span className="evs-cw-session-meta" data-testid="evs-cw-table-scope">
                      {calibScopeLabel(calibTable.session.scope, L)}
                    </span>
                  )}
                  {calibTable?.session && (
                    /* 공용 상태 딱지 — 확정 완료 초록(success) · 진행 중 파랑(info) · 예정 회색(neutral). */
                    <StatusBadge
                      className="evc-status-badge"
                      tone={
                        calibTable.session.status === 'closed'
                          ? 'success'
                          : calibTable.session.status === 'in_progress'
                            ? 'info'
                            : 'neutral'
                      }
                      data-testid="evs-cw-state"
                    >
                      {calibTable.session.status === 'closed'
                        ? L.cwStateClosed
                        : calibTable.session.status === 'in_progress'
                          ? L.cwStatusInProgress
                          : L.cwStatusDraft}
                    </StatusBadge>
                  )}
                  {calibTable?.session &&
                    (calibTable.session.canCalibrate ? (
                      <span className="evs-cw-mode" data-testid="evs-cw-mode">
                        {L.cwRoleChair}
                      </span>
                    ) : (
                      /* §7.4 확정 완료는 위원장에게도 조회 전용이라 사유를 말풍선으로 밝힌다. */
                      <Tooltip
                        content={
                          calibTable.session.status === 'closed'
                            ? L.cwModeClosedHint
                            : L.cwModeReadOnlyHint
                        }
                      >
                        {/* PW-2477 · spec-calibration §2 — 위원·HR·확정 완료는 버튼 대신 자물쇠 «조회 전용». */}
                        <span className="evs-cw-mode" tabIndex={0} data-testid="evs-cw-mode">
                          <LockIcon size={12} /> {L.cwModeReadOnly}
                        </span>
                      </Tooltip>
                    ))}
                </div>
                {/* 버튼 줄 — 자주 쓰는 것은 밖에, 가끔 쓰는 것은 「관리 ▾」 안에, 마지막 한 번은 오른쪽 끝.
                    회색 버튼은 팀 스니핏 버튼 줄(.mgr-ts-chip), 내림 메뉴는 OKR 「고르기」 메뉴 값을 따른다. */}
                <div className="evs-cw-table-actions" data-testid="evs-cw-table-actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    className={`evs-cw-tool evs-cw-filter-btn${isCalibFilterActive(calibFilter) ? ' is-active' : ''}`}
                    onClick={() => setShowCalibFilter(true)}
                    data-testid="evs-cw-filter-btn"
                  >
                    {L.cwFilterBtn}
                    {isCalibFilterActive(calibFilter) ? ' ●' : ''}
                  </Button>
                  {/* §6.3 · §8 · §10.G.7 — 이해상충으로 빠진 사람. 보는 위원 본인(서버가 뺀다)은 되돌릴 수 없고,
                      다른 위원 겸 대상자 · 나와 직급이 같은 사람(화면이 숨긴다)은 눌러서 다시 보인다(PW-3362). */}
                  {calibTable && (calibTable.excludedCount > 0 || conflictIds.length > 0) && (
                    <Tooltip
                      content={[
                        calibTable.excludedCount > 0
                          ? fmt(L.cwExclusionBanner, { n: calibTable.excludedCount })
                          : null,
                        conflictIds.length > 0
                          ? conflictShown
                            ? fmt(L.cwConflictShownHint, { n: conflictIds.length })
                            : `${fmt(L.cwConflictHidden, { n: conflictIds.length })} ${L.cwConflictShowHint}`
                          : null,
                      ]
                        .filter(Boolean)
                        .join(' ')}
                    >
                      <Button
                        variant="secondary"
                        size="sm"
                        className={`evs-cw-tool${conflictExcludedCount > 0 ? ' is-active' : ''}`}
                        aria-pressed={conflictExcludedCount > 0}
                        aria-disabled={conflictIds.length === 0}
                        onClick={() => {
                          if (conflictIds.length === 0) return;
                          setConflictShownSession(conflictShown ? null : selectedCalibSessionId);
                        }}
                        data-testid="evs-cw-conflict-toggle"
                      >
                        {L.cwConflictBtn}
                        {conflictExcludedCount > 0 && (
                          <b data-testid="evs-cw-conflict-count">{conflictExcludedCount}</b>
                        )}
                      </Button>
                    </Tooltip>
                  )}
                  {/* §6.3 — 저장한 프리셋은 창을 열지 않고 표 위에서 한 번에 적용한다. */}
                  {/* 두 칸 배치(시안 .cw-presets) — 프리셋을 고르기 칸 대신 «프리셋 [이름 공용] …» 칩 줄로 늘어놓는다. 누르면 같은 적용. */}
                  {cwSessionLayout === 'split' && filterPresets.length > 0 && (
                    <span className="evs-cw-preset-chips" role="group" aria-label={L.cwPresetBarLabel} data-testid="evs-cw-preset-chips">
                      <span className="evs-cw-preset-chips-label">{L.cwPresetBarLabel}</span>
                      {filterPresets.map((p) => (
                        <Button
                          key={p.id}
                          size="sm"
                          variant="secondary"
                          onClick={() => setCalibFilter(presetToCalibFilter(p, L.noneLabel))}
                          data-testid="evs-cw-preset-chip"
                        >
                          {p.name}
                          <span className="evs-cw-preset-chip-scope">{p.isShared ? L.cwFilterPresetShared : L.cwFilterPresetMine}</span>
                        </Button>
                      ))}
                    </span>
                  )}
                  {cwSessionLayout !== 'split' && filterPresets.length > 0 && (
                    <Select
                      className="evc-period-select evs-cw-preset-bar"
                      aria-label={L.cwPresetBarLabel}
                      value=""
                      onChange={(e) => {
                        const p = filterPresets.find((x) => x.id === e.target.value);
                        if (p) setCalibFilter(presetToCalibFilter(p, L.noneLabel));
                      }}
                      data-testid="evs-cw-preset-bar"
                    >
                      <option value="">{L.cwPresetBarPlaceholder}</option>
                      {filterPresets.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name} · {p.isShared ? L.cwFilterPresetShared : L.cwFilterPresetMine}
                        </option>
                      ))}
                    </Select>
                  )}
                  {/* PW-520 표시 항목 — 필터(행 고르기)와 별개 버튼·별개 창이다. 위원도 열어 볼 수는 있다. */}
                  {calibDisplay && (
                    <Tooltip content={canEditDisplay ? L.cwDisplayBtnHintEdit : L.cwDisplayBtnHintView}>
                      <Button
                        variant="secondary"
                        size="sm"
                        className="evs-cw-tool"
                        onClick={() => {
                          setDisplayDraft(null);
                          setDisplaySaveError('');
                          setShowDisplay(true);
                        }}
                        data-testid="evs-cw-display-btn"
                      >
                        {L.cwDisplayBtn}
                      </Button>
                    </Tooltip>
                  )}
                  {/* PW-3935 · §9.4.2 — 확정 때 발령을 남기는 «동작» 설정이라 표시 항목 창에 넣지 않고 옆 별개 버튼.
                      인사 담당자에게만(«쓰지 않음»이어도 보인다). */}
                  {levelView?.canManage && onSaveLevelAdjustSettings && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="evs-cw-tool"
                      onClick={() => {
                        setLevelModeDraft(null);
                        setLevelSettingsError('');
                        setShowLevelSettings(true);
                      }}
                      data-testid="evs-cw-lvadj-settings-btn"
                    >
                      <SettingsGlyph size={14} aria-hidden="true" />
                      {L.cwLevelSettingsBtn}
                    </Button>
                  )}
                  {/* pivit-work PW-3877 후속 · §10.G.14 — 위원장 퇴사일이 빌 때 어필을 다루는 회사 설정. 인사 담당자에게만 `⚙ 레벨 조정` 옆. */}
                  {onLoadAppealDeciderSettings && onSaveAppealDeciderSettings && (
                    <Button
                      variant="secondary"
                      size="sm"
                      className="evs-cw-tool"
                      onClick={() => setShowAppealDecider(true)}
                      data-testid="evs-cw-appeal-decider-btn"
                    >
                      <SettingsGlyph size={14} aria-hidden="true" />
                      {L.cwAppealDeciderBtn}
                    </Button>
                  )}
                  <span className="evs-cw-actions-spacer" />
                  {/* 두 칸 배치 — 시안처럼 «모두 펼치기 · 모두 접기»를 필터 줄 오른쪽에 둔다(카드 배치에서는 승진 마킹 줄에 있다). */}
                  {cwSessionLayout === 'split' && colOn('detail') && !cwDetailModal && calibShownRows.length > 0 && (
                    <span className="evs-cw-expand-all">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setExpandedRows(calibShownRows.slice(0, EXPAND_ALL_MAX).map((r) => r.memberId));
                          setExpandCappedSession(calibShownRows.length > EXPAND_ALL_MAX ? selectedCalibSessionId : null);
                        }}
                        data-testid="evs-cw-expand-all"
                      >
                        {L.cwExpandAll}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setExpandedRows([]);
                          setExpandCappedSession(null);
                        }}
                        disabled={expandedCalibRows.length === 0}
                        data-testid="evs-cw-collapse-all"
                      >
                        {L.cwCollapseAll}
                      </Button>
                      {expandCapped && (
                        <span className="evs-cw-expand-capped" role="status" data-testid="evs-cw-expand-capped">
                          {L.cwExpandAllCapped}
                        </span>
                      )}
                    </span>
                  )}
                  {manageItems.length > 0 && (
                    <div className="evs-cw-manage-wrap" ref={manageMenuRef}>
                      <Button
                        variant="secondary"
                        size="sm"
                        className={`evs-cw-tool${manageMenuOpen ? ' is-open' : ''}`}
                        aria-haspopup="menu"
                        aria-expanded={manageMenuOpen}
                        onClick={() => setManageMenuOpen((v) => !v)}
                        data-testid="evs-cw-manage-btn"
                      >
                        {L.cwManageMenu}
                        <ChevronDownIcon size={16} />
                      </Button>
                      {manageMenuOpen && (
                        <div className="evs-cw-manage-menu" role="menu" data-testid="evs-cw-manage-menu">
                          {manageItems.map((item) => (
                            <div className="evs-cw-manage-item" key={item.key}>
                              <button
                                type="button"
                                role="menuitem"
                                className="evs-cw-manage-item-inner"
                                onClick={() => {
                                  setManageMenuOpen(false);
                                  runManageAction(item.key);
                                }}
                                data-testid={item.testId}
                              >
                                {item.label}
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  )}
                  {/* §7.4 최종 확정 — 위원장이고 아직 확정 전일 때만.
                      canCalibrate 는 서버가 (chair && status !== 'closed') 로 내려준다. */}
                  {calibTable?.session?.canCalibrate && cwSessionLayout !== 'split' && (
                    <button
                      type="button"
                      className="evc-btn is-primary"
                      onClick={() => onCommitCalibSession?.()}
                      disabled={calibCommitPending}
                      aria-busy={calibCommitPending || undefined}
                      data-testid="evs-cw-commit"
                    >
                      {calibCommitPending ? (
                        <span className="dp-busy-inline">
                          <Spinner size={14} />
                          {L.cwCommitPending ?? L.cwCommitBtn}
                        </span>
                      ) : (
                        L.cwCommitBtn
                      )}
                    </button>
                  )}
                </div>

                {/* §3.4④ 위원장 자동 승계 · PW-519 §4.5-A-4 보상 열람 권한 없음 — 어쩌다 생기는 알림이라
                    표 위 상자 대신 화면 오른쪽 아래 알림으로 띄운다(회의록 목록의 캘린더 동기화 알림 모양). */}
                {/* 이 화면의 창이 열려 있는 동안은 숨긴다 — 알림이 창의 어두운 막 위에 밝게 남아 창과 겹쳤다. */}
                {!(showCompAccess || showCreate || showDisplay || showLevelSettings || showAppealDecider || showCalibFilter || showNineBox) &&
                  ((calibTable?.chairAutoAssigned && !chairToastClosed) ||
                  (compView?.unassigned && !compBannerClosed)) && (
                    <div className="evs-cw-toast-dock" data-testid="evs-cw-toast-dock">

                      {calibTable?.chairAutoAssigned && !chairToastClosed && (
                        <MeetingSyncToast
                          portal={false}
                          title={L.cwManageChairAuto}
                          onClose={() => setChairToastClosed(true)}
                          closeLabel={L.cwCompBannerClose}
                          data-testid="evs-cw-chair-auto-banner"
                        />
                      )}
                      {compView?.unassigned && !compBannerClosed && (
                        <MeetingSyncToast
                          portal={false}
                          title={L.cwCompToastTitle}
                          detail={L.cwCompToastDetail}
                          retryLabel={L.cwCompAssign}
                          onRetry={
                            compView.canManage && onOpenCompensationAccess ? openCompAccess : undefined
                          }
                          onClose={() => setCompBannerClosed(true)}
                          closeLabel={L.cwCompBannerClose}
                          data-testid="evs-cw-comp-banner"
                        />
                      )}
                    </div>
                  )}
                {/* PW-3741 · spec-calibration §7.5.1 «세션 안 어필 카드 묶음» — 등급 표 위 · 접수 최신순 · 0건이면 묶음 없음 */}
                {cwAppealInSession && sessionPendingAppeals(selectedCalibSessionId).length > 0 && (
                  <section className="evs-cw-inbox evs-cw-session-appeal-list" data-testid="evs-cw-session-appeal-list">
                    <h3 className="evs-section-label evs-cw-session-appeal-title">
                      {fmt(L.cwSessionAppealsTitle, { n: sessionPendingAppeals(selectedCalibSessionId).length })}
                      <span className="evs-cw-session-appeal-hint">
                        {' · '}
                        {calibTable?.session?.status === 'closed' ? L.cwSessionAppealsHintLocked : L.cwSessionAppealsHint}
                      </span>
                    </h3>
                    {sessionPendingAppeals(selectedCalibSessionId).map((a) =>
                      renderAppealRow(a, { selected: a.id === selectedAppealId }),
                    )}
                  </section>
                )}
                <CwAppealSplit panel={panelAppeal ? renderAppealReview() : renderHistoryPanel()}>
                {calibTableLoading || !calibTable ? (
                  <div className="evs-cw-empty">
                    <div className="evs-cw-empty-sub">{L.cwLoadingTable}</div>
                  </div>
                ) : calibTable.rows.length === 0 ? (
                  <div className="evs-cw-empty">
                    <div className="evs-cw-empty-sub">{L.cwEmptyRows}</div>
                  </div>
                ) : (
                  (() => {
                    const og = calibTable.orderedGrades ?? [];
                    const scores = og.map((g) => g.score);
                    const domain = {
                      min: scores.length ? Math.min(...scores) : 1,
                      max: scores.length ? Math.max(...scores) : 3,
                    };
                    const filterActive = isCalibFilterActive(calibFilter);
                    const visibleRows = calibShownRows;
                    // PW-3740 — 펼친 상세(§4.5)와 비교 창(§4.6 «줄 — 상세 섹션»)이 같은 섹션 본문을 그린다.
                    const cwSec = {
                      self: (row, detail) => {
                        return (
                          <QuestionAnswerList answers={detail.self?.answers} empty={L.cwDetailEmpty} testId="evs-cw-self-answers" L={L} />
                        );
                      },
                      manager: (row, detail) => {
                        return (
                          leaderRoundsOf(detail.manager) ? (
                            <LeaderRoundsDetail
                              rounds={[...leaderRoundsOf(detail.manager), ...(concurrentRoundsOf(detail.manager, L) ?? [])]}
                              L={L}
                              grades={roundGrades}
                              questionNames
                            />
                          ) : (
                            <>
                              {/* 위원회에 공개된 답이 없어도 위원회 전용 코멘트가 있으면 이 상자만 보인다(§4.5-A-2 4번). */}
                              {(detail.manager?.answers?.length || !row.confidentialComment?.trim()) ? (
                                <QuestionAnswerList answers={detail.manager?.answers} empty={L.cwDetailEmpty} testId="evs-cw-manager-answers" L={L} />
                              ) : null}
                              {row.confidentialComment?.trim() ? (
                                <div className="evs-cw-confidential-box" data-testid="evs-cw-manager-confidential">
                                  <div className="evs-cw-review-k">
                                    <LockIcon size={12} /> {L.leaderRoundDetail?.confidentialTitle}
                                  </div>
                                  <div className="evs-cw-detail-body">{row.confidentialComment}</div>
                                </div>
                              ) : null}
                              {concurrentRoundsOf(detail.manager, L) && (
                                <LeaderRoundsDetail rounds={concurrentRoundsOf(detail.manager, L)} L={L} grades={roundGrades} questionNames />
                              )}
                            </>
                          )
                        );
                      },
                      peer: (row, detail) => {
                        return (
                          <QuestionAnswerList
                            answers={detail.peer?.answers}
                            /* [pivit-work PW-2583] 캘리브레이션 뒤에 둔 동료 리뷰는 싣지 않는다(§4.1-C). PW-3479 — 그 칸도 답 없는 칸도 공란(§4.5). */
                            empty={detail.peer?.afterCalibration ? L.cwDetailPeerAfterCalib : (L.cwDetailPeerEmpty ?? '')}
                            testId="evs-cw-peer-answers"
                            L={L}
                            authorOf={(a) => peerAuthorLabel(a, L)}
                          />
                        );
                      },
                      upward: (row, detail) => {
                        return (
                          <QuestionAnswerList
                            answers={detail.upward?.answers}
                            empty={L.cwDetailUpwardEmpty}
                            testId="evs-cw-upward-answers"
                            L={L}
                            authorOf={(a) => a.authorName || L.cwDetailUpwardAnonAuthor}
                          />
                        );
                      },
                      trait: (row, detail) => {
                        const traits = cwTraitsOf(detail);
                        return (
                          <QuestionAnswerList answers={traits} empty={L.cwDetailEmpty} testId="evs-cw-trait-answers" L={L} />
                        );
                      },
                      comments: (row) => {
                        const rowComments = calibCommentsByMember
                          ? (calibCommentsByMember[row.memberId] ?? [])
                          : selectedMemberId === row.memberId
                            ? calibComments
                            : [];
                        return (
                          rowComments.length === 0 && calibCommentsFailed.includes(row.memberId) ? (
                            <div className="evs-cw-comment-empty" role="alert" data-testid="evs-cw-comments-failed">
                              {L.cwCommentsFailed}
                            </div>
                          ) : rowComments.length === 0 ? (
                            <div className="evs-cw-comment-empty">
                              {L.cwCommentsEmpty}
                            </div>
                          ) : (
                            rowComments.map((cm) => (
                              <div
                                className="evs-cw-comment"
                                key={cm.id}
                                data-testid="evs-cw-comment"
                              >
                                <span className="evs-cw-comment-author">
                                  {cm.authorName || L.cwCommentAuthorFallback}
                                </span>
                                {/* §4.5 코멘트 목록 — 작성자·시각·본문. */}
                                {cm.createdAt ? (
                                  <span className="evs-cw-comment-at" data-testid="evs-cw-comment-at">
                                    {recordDateTime(cm.createdAt)}
                                  </span>
                                ) : null}
                                <span className="evs-cw-comment-body">
                                  {cm.body}
                                </span>
                              </div>
                            ))
                          )
                        );
                      },
                      committee: (row, detail) => {
                        return (
                          <>
                            <ManagerNoteLines
                              note={{
                                /* PW-2655 — 위원회 전용 코멘트는 매니저 코멘트 안 상자에 한 번만(§4.5 «중» 덧붙임). */
                                promotionReady: row.promotionReady,
                              }}
                              L={L}
                            />
                            <div className="evs-cw-detail-body">
                              <span className="evs-cw-committee-k">
                                {L.cwPromoReasonLabel}
                              </span>
                              {row.promotionReason || ''}
                            </div>
                            {compView.visible ? (
                              <>
                              <div
                                className="evs-cw-detail-body"
                                data-testid="evs-cw-comp-detail"
                              >
                                <span className="evs-cw-committee-k">
                                  {L.cwCompOpinionLabel}
                                </span>
                                {row.compensationStatus &&
                                L.cwCompStatus[row.compensationStatus] ? (
                                  <StatusBadge
                                    className={`evs-cw-badge tone-${COMP_TONE[row.compensationStatus] ?? 'muted'}`}>
                                    {L.cwCompStatus[row.compensationStatus]}
                                  </StatusBadge>
                                ) : (
                                  ''
                                )}{' '}
                                {row.compensationReason || ''}
                              </div>
                              <ManagerNoteLines
                                note={{ compensationNote: row.compensationNote }}
                                L={L}
                              />
                              <CompGuidelineLines
                                row={row}
                                raiseByGrade={calibTable?.compRaiseByGrade}
                                L={L}
                              />
                              </>
                            ) : (
                              <div
                                className="evs-cw-detail-body evs-cw-comp-locked-box"
                                data-testid="evs-cw-comp-locked-detail"
                              >
                                <LockIcon size={12} />{' '}
                                {/* PW-520 — 가린 이유를 둘로 가른다. 담당자가 무엇을 만져야 하는지 알 수 있어야 한다. */}
                                {colOn('comp') ? L.cwCompLocked : L.cwCompColumnOff}
                              </div>
                            )}
                          </>
                        );
                      },
                      logs: (row, detail) => {
                        return (
                          detail.calibration.history.map(
                            (h, hi) => h.kind === 'level' ? (
                              // PW-3935 · §9.4.3 — 레벨 조정 줄: «레벨» 딱지 · «직급 Senior → Lead» · 사유 · 바꾼 사람 · 시각.
                              <div className="evs-cw-detail-log" key={hi} data-testid="evs-cw-detail-log-level">
                                <StatusBadge className="evs-cw-badge tone-accent">{L.cwLevelLogTag}</StatusBadge>
                                <span className="evs-cw-lvadj-log-text">{h.levelText ?? ''}</span>
                                {h.note ? <span className="evs-cw-detail-log-note">{h.note}</span> : null}
                                {h.byLabel ?? h.changedByName ? (
                                  <span className="evs-cw-detail-log-by">
                                    {h.byLabel ?? h.changedByName}
                                    {h.adjusterRole && L.cwLogRoles?.[h.adjusterRole] ? ` · ${L.cwLogRoles[h.adjusterRole]}` : ''}
                                  </span>
                                ) : null}
                                {h.at ? (
                                  <span className="evs-cw-detail-log-at" data-testid="evs-cw-log-at">
                                    {recordDateTime(h.at)}
                                  </span>
                                ) : null}
                              </div>
                            ) : (
                              <div
                                className={`evs-cw-detail-log${h.isFinal ? ' is-final' : ''}`}
                                key={hi}
                                data-testid="evs-cw-detail-log"
                              >
                                {/* §10.G.6 확정 기록 — 「최종 확정」 배지 + 굵은 테두리. */}
                                {h.isFinal && (
                                  <StatusBadge className="evs-cw-badge tone-accent" data-testid="evs-cw-log-final">
                                    {L.cwDetailFinal}
                                  </StatusBadge>
                                )}
                                <StatusBadge className="evs-cw-badge tone-muted">
                                  {h.fromLabel ?? L.noneLabel}
                                </StatusBadge>
                                <span className="ev-flow-arrow" aria-hidden="true"><ArrowRightIcon size={12} /></span>
                                {/* [PW-3779] «하향 없음» 사람의 [조정 해제]는 후 등급이 비어 «없음». */}
                                <StatusBadge className="evs-cw-badge tone-accent">
                                  {h.toLabel ?? L.noneLabel}
                                </StatusBadge>
                                {h.note ? (
                                  <span className="evs-cw-detail-log-note">
                                    {h.note}
                                  </span>
                                ) : null}
                                {/* PW-1016 — 누가 바꿨나. 문구 조합(대신 로그인 표기)은 소비처가 한다. */}
                                {h.byLabel ? (
                                  <span className="evs-cw-detail-log-by">
                                    {h.byLabel}
                                    {h.adjusterRole && L.cwLogRoles?.[h.adjusterRole]
                                      ? ` · ${L.cwLogRoles[h.adjusterRole]}`
                                      : ''}
                                  </span>
                                ) : null}
                                {h.at ? (
                                  <span className="evs-cw-detail-log-at" data-testid="evs-cw-log-at">
                                    {recordDateTime(h.at)}
                                  </span>
                                ) : null}
                              </div>
                            ),
                          )
                        );
                      },
                    };
                    // PW-3740 — 표 칸과 비교 창(§4.6 «줄 — 늘 보이는 요약»)이 같은 값을 그리도록 칸 안을 한 곳에서 그린다.
                    const cwCell = {
                      current: (row) => (
                        <>
                          <span className="evs-cw-leader-grade">
                            {row.currentGradeKey ? (
                              <StatusBadge
                                className={`evs-cw-badge tone-${gradeTone(row.currentGradeKey, og)}`}>
                                {row.currentGradeLabel}
                              </StatusBadge>
                            ) : leaderGradeMarks(row.leaderGrade)?.none ||
                              leaderGradeMarks(row.leaderGrade)?.pending ? null : (
                              <span className="evs-cw-muted"></span>
                            )}
                            <LeaderGradeMarks leaderGrade={row.leaderGrade} multiRound={multiLeaderRound} L={L} />
                          </span>
                          {/* [pivit-work PW-2784 · §20.1 «겸직한 대상자»] 열은 늘리지 않고 칸 아래 작은 글씨 한 줄 — 이름 칸의
                              작은 줄(.evs-cw-name-sub, 12px 회색 · 넘치면 «…» · 전체 글은 title)과 같은 모양. */}
                          {concurrentLeaderLines(row.concurrentLeaderGrades, L).map((x) => (
                            <div
                              key={x.key}
                              className="evs-cw-name-sub"
                              data-testid="evs-cw-concurrent-grade"
                              title={x.text}
                            >
                              {x.text}
                            </div>
                          ))}
                        </>
                      ),
                      trend: (row) => (
                        <>
                          <MiniSparkline trend={row.gradeTrend} domain={domain} emptyLabel={L.cwTrendEmpty} archivedPrior={row.priorTenureArchived} archivedLabel={L.cwTrendPriorArchived} />
                        </>
                      ),
                      opinion: (row) => (
                        <>
                          {calibOpinions.failed ? (
                            <CalibOpinionLoadFailed L={L} onRetry={onRetryOpinions} />
                          ) : calibOpinions.view === 'all' ? (
                            <CalibOpinionSummary
                              L={L}
                              op={calibOpinions.rows?.[row.memberId]}
                              expanded={opinionOpenIds.includes(row.memberId)}
                              onToggle={() =>
                                setOpinionOpenIds(
                                  opinionOpenIds.includes(row.memberId)
                                    ? opinionOpenIds.filter((x) => x !== row.memberId)
                                    : [...opinionOpenIds, row.memberId],
                                )
                              }
                            />
                          ) : (
                            <CalibMyOpinion
                              L={L}
                              op={calibOpinions.rows?.[row.memberId]}
                              grades={og}
                              rowName={row.name}
                              pending={opinionPendingIds.includes(row.memberId)}
                              onPick={(k) => onPickOpinion?.(row.memberId, k)}
                            />
                          )}
                        </>
                      ),
                      adjust: (row) => (
                        <>
                          {/* PW-1047 ④ 「현재등급」 칸에 이미 있는 배지를 여기서 또 그리지 않는다.
                              색은 위원회가 바꾼 줄에만 — 바뀐 등급의 좋고 나쁨으로 칠하지 않는다
                              (빨간 테두리 입력칸은 «입력이 틀렸다»로 읽힌다). */}
                          {(() => {
                            const dir = adjustDirection(row, og);
                            /* PW-2738 — «바뀐 줄»은 서버 `adjusted` 와 같은 판정(adjustedKey)이다. 1차 등급이 비어
                               위원회가 직접 정한 줄(spec-calibration §20.1)은 위·아래를 가를 수 없어 ▲/▼ 만 뺀다.
                               예전엔 방향으로 «바뀐 줄»을 갈라, 조회 전용 칸이 «—»로 비고 조정자만 남았다. */
                            const changed = !!adjustedKey(row);
                            // §15 「조정 셀 — 변경 시 로그 아이콘」. 기록 자체는 펼친 상세의 변경 이력에 있다.
                            const dirTag = changed && (
                              <>
                                {dir && (
                                <span className={`evs-cw-adjust-dir is-${dir}`} data-testid="evs-cw-adjust-dir">
                                  {dir === 'up' ? <ChevronUpIcon size={12} /> : <ChevronDownIcon size={12} />}
                                  {dir === 'up' ? L.cwAdjustUp : L.cwAdjustDown}
                                </span>
                                )}
                                <span
                                  className="evs-cw-adjust-log"
                                  role="img"
                                  aria-label={L.cwAdjustLogIcon}
                                  title={L.cwAdjustLogIcon}
                                  data-testid="evs-cw-adjust-log"
                                >
                                  <ClockGlyph size={12} aria-hidden="true" />
                                </span>
                              </>
                            );
                            // arch 조정자 표기 — 실제로 등급이 바뀐 가장 최근 기록의 사람. 모두 유지면 없다.
                            /* PW-2477 · hr.policy §7.C — 확정된 줄에만(확정 전 줄은 서버가 false).
                               PW-2655 — 늘 보이던 «담당 매니저에게 알림 발송됨»은 «조정자 …» 옆 ⓘ 로(§7.C «화면 표시» 덧붙임). */
                            const notifiedInfo = row.managerNotified ? (
                              <span data-testid="evs-cw-manager-notified">
                                <FieldInfo description={L.cwManagerNotified} />
                              </span>
                            ) : null;
                            const adjusterTag = row.adjusterName ? (
                              <span className="evs-cw-adjuster" data-testid="evs-cw-adjuster">
                                {fmt(L.cwAdjusterBadge, { name: row.adjusterName })}
                                {notifiedInfo}
                              </span>
                            ) : notifiedInfo;
                            return (
                              <div className="evs-cw-adjust">
                                {calibTable.readOnly ? (
                                  changed ? (
                                    <>
                                      <span className="evs-cw-adjust-value is-changed" data-testid="evs-cw-adjust-value">
                                        {row.calibratedGradeLabel}
                                      </span>
                                      {dirTag}
                                    </>
                                  ) : (
                                    /* PW-3752 · §10.G.13 «조정 등급» 칸 — 조회 전용이면 «조정 없음»(패널 요약과 같은 글).
                                       옛 표(단계 열 없음)는 PW-3479 대로 빈 칸. */
                                    <span className="evs-cw-muted" data-testid="evs-cw-adjust-none">
                                      {stageCols ? L.cwHistAdjustNone : L.cwAdjustNone}
                                    </span>
                                  )
                                ) : (
                                  <>
                                    {/* [PW-1120] 조정 안 한 줄은 칸을 비운다. 예전에는 빈 선택지가 없어
                                        조정값이 없는 줄에 첫 등급(「탁월」)이 골라진 것처럼 보였고, 그 등급을
                                        고르려 해도 바뀌지 않았다. 「조정 해제」를 고르면 `onAdjustGrade(id, '')`
                                        — 1차 등급으로 되돌리는 것은 호출부가 한다. [PW-3779] 1차 등급이 없는 줄
                                        («하향 없음»)도 해제할 수 있다 — 위원회 등급이 빈 값으로 남는다(§20.1). */}
                                    <Select
                                      className={`evs-cw-adjust-select${changed ? ' is-changed' : ''}`}
                                      data-testid="evs-cw-adjust-select"
                                      aria-label={`${row.name} ${stageCols ? L.cwColAdjustGrade : L.cwColAdjust}`}
                                      value={adjustedKey(row)}
                                      onChange={(e) =>
                                        onAdjustGrade?.(row.memberId, e.target.value)
                                      }
                                    >
                                      <option value="">
                                        {adjustedKey(row) ? L.cwAdjustClear : L.cwAdjustPlaceholder}
                                      </option>
                                      {og.map((g) => (
                                        <option key={g.gradeKey} value={g.gradeKey}>
                                          {g.label}
                                        </option>
                                      ))}
                                    </Select>
                                    {calibAdjustingIds.includes(row.memberId) && (
                                      <span
                                        className="dp-busy-inline"
                                        role="status"
                                        aria-label={L.cwAdjustSaving}
                                        data-testid="evs-cw-adjust-saving"
                                      >
                                        <Spinner size={14} />
                                      </span>
                                    )}
                                    {dirTag}
                                  </>
                                )}
                                {adjusterTag}
                              </div>
                            );
                          })()}
                        </>
                      ),
                      promo: (row) => (
                        <>
                          <div className="evs-cw-promo-cell">
                            {row.promotionStatus === 'recommended' && (
                              <span className="evs-cw-promo tone-green">
                                {L.cwPromoRecommended}
                              </span>
                            )}
                            {/* §9.1 매니저 추천 축 — 미추천은 회색으로 함께 보인다(위원회 마킹과 나란히). */}
                            {row.promotionStatus === 'not_yet' && (
                              <span className="evs-cw-promo tone-muted" data-testid="evs-cw-promo-not-recommended">
                                {L.cwPromoNotRecommended}
                              </span>
                            )}
                            {calibTable.readOnly ? (
                              row.committeePromotion ? (
                                <span
                                  className={`evs-cw-promo tone-${row.committeePromotion === 'approved' ? 'green' : 'red'}`}
                                >
                                  {row.committeePromotion === 'approved'
                                    ? L.cwPromoApproved
                                    : L.cwPromoRejected}
                                </span>
                              ) : row.promotionStatus !== 'recommended' ? (
                                <span className="evs-cw-muted">
                                  {L.cwPromoNone}
                                </span>
                              ) : null
                            ) : (
                              <div className="evs-cw-promo-toggle">
                                <Tooltip content={L.cwPromoApproved}>
                                  <button
                                    type="button"
                                    className={`evs-cw-promo-btn${row.committeePromotion === 'approved' ? ' is-on tone-green' : ''}`}
                                    data-testid="evs-cw-promo-approve"
                                    onClick={() =>
                                      onSetCommitteePromotion?.(
                                        row.memberId,
                                        row.committeePromotion === 'approved'
                                          ? null
                                          : 'approved',
                                      )
                                    }
                                  >
                                    {L.cwPromoApprove}
                                  </button>
                                </Tooltip>
                                <Tooltip content={L.cwPromoRejected}>
                                  <button
                                    type="button"
                                    className={`evs-cw-promo-btn${row.committeePromotion === 'rejected' ? ' is-on tone-red' : ''}`}
                                    onClick={() =>
                                      onSetCommitteePromotion?.(
                                        row.memberId,
                                        row.committeePromotion === 'rejected'
                                          ? null
                                          : 'rejected',
                                      )
                                    }
                                  >
                                    {L.cwPromoReject}
                                  </button>
                                </Tooltip>
                              </div>
                            )}
                            {/* pivit-work PW-1749 · spec-calibration §9.4.6 — 위원회 의견. 쓰는 것은 위원장(확정 전)만, 위원·HR 은 읽기만. */}
                            {row.committeePromotion && !calibTable.readOnly && onSaveCommitteeNote && (
                              <CommitteeNoteField
                                value={row.committeeNote}
                                label={L.cwPromoNote}
                                maxLength={committeeNoteMaxLength}
                                onSave={(note) => onSaveCommitteeNote(row.memberId, note)}
                              />
                            )}
                            {row.committeePromotion && calibTable.readOnly && row.committeeNote && (
                              <span className="evs-cw-promo-note-text" data-testid="evs-cw-promo-note-text">
                                {row.committeeNote}
                              </span>
                            )}
                          </div>
                        </>
                      ),
                      // PW-3935 · §9.4.3 — 조정 없음 = 빈칸(위원장에게는 «조정» 글자 버튼) · 지금 값이 빈 칸(E1) = «직급 없음» ⓘ.
                      // `readOnly` 는 비교 창 요약 줄 — 같은 사람의 표 칸이 작은 창을 붙들고 있어 거기서는 글만 그린다.
                      level: (row, opts) => {
                        const rl = row.levelAdjust;
                        if (!rl) return <span className="evs-cw-muted"></span>;
                        const fields = levelView.fields;
                        const changes = rl.changes ?? [];
                        const empty = (rl.emptyFields ?? []).filter((f) => fields.includes(f));
                        const saving = levelAdjustPendingIds.includes(row.memberId);
                        const canClick = levelEditable && !opts?.readOnly && empty.length < fields.length;
                        const lines =
                          changes.length > 0 ? <CalibLevelChanges L={L} changes={changes} withField={fields.length > 1} /> : null;
                        const missing =
                          empty.length > 0 ? (
                            <span className="evs-cw-lvadj-missing" data-testid="evs-cw-lvadj-missing">
                              {fmt(L.cwLevelMissing, { field: empty.map((f) => L.cwLevelFields?.[f] ?? '').join(' · ') })}
                              <FieldInfo description={L.cwLevelMissingHint} />
                            </span>
                          ) : null;
                        return (
                          <div className="evs-cw-lvadj-cell" data-testid="evs-cw-lvadj-cell">
                            {canClick ? (
                              <Button
                                className={`evs-cw-lvadj-edit${lines ? '' : ' is-empty'}`}
                                data-level-cell={row.memberId}
                                aria-expanded={levelPopFor === row.memberId}
                                aria-label={lines ? fmt(L.cwLevelPopTitle, { name: row.name }) : undefined}
                                disabled={saving}
                                onClick={() => setLevelPopFor(levelPopFor === row.memberId ? null : row.memberId)}
                                data-testid="evs-cw-lvadj-edit"
                              >
                                {lines ?? L.cwLevelEdit}
                              </Button>
                            ) : (
                              lines
                            )}
                            {missing}
                            {saving && (
                              <span className="dp-busy-inline" role="status" aria-label={L.cwLevelSaving} data-testid="evs-cw-lvadj-saving">
                                <Spinner size={14} />
                              </span>
                            )}
                          </div>
                        );
                      },
                      comp: (row) => (
                        <>
                          {!compView.visible ? (
                            <StatusBadge
                              className="evs-cw-badge tone-muted evs-cw-comp-lock"
                              title={L.cwCompLocked}
                              aria-label={L.cwCompLocked}
                              data-testid="evs-cw-comp-locked">
                              <LockIcon size={12} />
                            </StatusBadge>
                          ) : row.compensationStatus && L.cwCompStatus[row.compensationStatus] ? (
                            <StatusBadge
                              className={`evs-cw-badge tone-${COMP_TONE[row.compensationStatus] ?? 'muted'}`}>
                              {L.cwCompStatus[row.compensationStatus]}
                            </StatusBadge>
                          ) : (
                            <span className="evs-cw-muted"></span>
                          )}
                        </>
                      ),
                    };
                    // PW-3935 · §9.4.3 요약 줄 — 보이는 사람을 방향으로 센다. 둘 다 0 이면 그리지 않는다.
                    const levelUp = levelOn ? visibleRows.filter((r) => r.levelAdjust?.direction === 'up').length : 0;
                    const levelDown = levelOn ? visibleRows.filter((r) => r.levelAdjust?.direction === 'down').length : 0;
                    const levelSummary =
                      levelUp + levelDown > 0 ? (
                        <span className="evs-cw-lvadj-summary" data-testid="evs-cw-lvadj-summary">
                          {fmt(L.cwLevelSummary, { up: levelUp, down: levelDown })}
                        </span>
                      ) : null;
                    const levelPopRow = levelEditable && levelPopFor ? visibleRows.find((r) => r.memberId === levelPopFor) : null;
                    return (
                      <>
                      {levelPopRow && (
                        <CalibLevelPop
                          key={levelPopRow.memberId}
                          L={L}
                          row={levelPopRow}
                          view={levelView}
                          anchorSelector={`[data-level-cell="${levelPopRow.memberId}"]`}
                          saving={levelAdjustPendingIds.includes(levelPopRow.memberId)}
                          onApply={(body) => onAdjustLevel(levelPopRow.memberId, body)}
                          onRetry={onRetryLevelOptions}
                          onClose={() => setLevelPopFor(null)}
                        />
                      )}
                      <CalibDistributionBar
                        rows={visibleRows}
                        orderedGrades={og}
                        L={L}
                        total={calibBaseRows.length}
                        filterActive={filterActive}
                        levelMix={calibLevelMix}
                      />
                      {/* 두 칸 배치(시안 .cw-promo) — 분포 카드 오른쪽 «위원회 승진 마킹» 카드: 수 · 9블록 · 최종 확정 */}
                      {cwSessionLayout === 'split' && (
                        <section className="evs-cw-promo-card" data-testid="evs-cw-promo-card">
                          <div className="evs-cw-promo-card-head">
                            <h3 className="evs-cw-promo-card-title">{L.cwPromoCardTitle}</h3>
                            {nineBox && nineBox.assessedCount > 0 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                className="evs-cw-promo-card-link"
                                onClick={() => setShowNineBox(true)}
                                data-testid="evs-cw-ninebox-open"
                              >
                                {L.cwPromoCardMatrix}
                              </Button>
                            )}
                          </div>
                          {colOn('promo') && (
                            <p className="evs-cw-promo-card-sum" data-testid="evs-cw-promo-summary">
                              {fmt(L.cwPromoCardSummary, {
                                approved: visibleRows.filter((r) => r.committeePromotion === 'approved').length,
                                rejected: visibleRows.filter((r) => r.committeePromotion === 'rejected').length,
                                unmarked: visibleRows.filter((r) => !r.committeePromotion).length,
                                recommended: visibleRows.filter((r) => r.promotionStatus === 'recommended').length,
                              })}
                            </p>
                          )}
                          {levelSummary && <p className="evs-cw-promo-card-sum">{levelSummary}</p>}
                          {calibTable?.session?.canCalibrate && (
                            <Button
                              variant="primary"
                              className="evs-cw-promo-card-commit"
                              onClick={() => onCommitCalibSession?.()}
                              disabled={calibCommitPending}
                              aria-busy={calibCommitPending || undefined}
                              data-testid="evs-cw-commit"
                            >
                              {calibCommitPending ? L.cwCommitPending ?? L.cwCommitBtn : L.cwCommitBtn}
                            </Button>
                          )}
                        </section>
                      )}
                      {filterActive && (
                        <div
                          className="evs-cw-filter-active"
                          data-testid="evs-cw-filter-active"
                        >
                          {L.cwFilterOn} ·{' '}
                          {fmt(L.cwFilterActive, {
                            n: visibleRows.length,
                            total: calibBaseRows.length,
                          })}
                          {hiddenFilterInUse && (
                            <span
                              className="evs-cw-filter-hidden-col"
                              data-testid="evs-cw-filter-hidden-col"
                            >
                              {' · '}
                              {L.cwFilterHiddenColumn}
                            </span>
                          )}
                          <Button
                            className="evs-cw-filter-clear"
                            onClick={() => setCalibFilter(EMPTY_CALIB_FILTER)}
                          >
                            {L.cwFilterClear}
                          </Button>
                        </div>
                      )}
                      {cwSessionLayout !== 'split' && (colOn('promo') || colOn('detail') || levelSummary) && (
                        <div className="evs-cw-promo-summary">
                          {colOn('promo') && (
                          <span data-testid="evs-cw-promo-summary">
                            {fmt(L.cwPromoSummary, {
                              approved: visibleRows.filter((r) => r.committeePromotion === 'approved').length,
                              rejected: visibleRows.filter((r) => r.committeePromotion === 'rejected').length,
                              unmarked: visibleRows.filter((r) => !r.committeePromotion).length,
                              recommended: visibleRows.filter((r) => r.promotionStatus === 'recommended').length,
                            })}
                          </span>
                          )}
                          {levelSummary}
                          {/* 데이터가 없으면 빈 칸만 뜨는 창이라 버튼을 두지 않는다. */}
                          {colOn('promo') && nineBox && nineBox.assessedCount > 0 && (
                            <Button
                              variant="secondary"
                              size="sm"
                              className="evs-cw-ninebox-btn"
                              onClick={() => setShowNineBox(true)}
                              data-testid="evs-cw-ninebox-open"
                            >
                              {L.nbWorkspaceOpen}
                            </Button>
                          )}
                          {/* §4.5 Collapse All / Unfold All — 보이는 행 전부를 한꺼번에. */}
                          {colOn('detail') && !cwDetailModal && (
                            <span className="evs-cw-expand-all">
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  // §10.G.9 최대 50행 — 넘으면 앞 50행만 펼치고 알린다.
                                  setExpandedRows(visibleRows.slice(0, EXPAND_ALL_MAX).map((r) => r.memberId));
                                  // PW-3691 §10.G.11 — 위원 의견 펼친 줄도 함께 펼친다.
                                  if (calibOpinions?.view === 'all') {
                                    setOpinionOpenIds(visibleRows.slice(0, EXPAND_ALL_MAX).map((r) => r.memberId));
                                  }
                                  setExpandCappedSession(
                                    visibleRows.length > EXPAND_ALL_MAX ? selectedCalibSessionId : null,
                                  );
                                }}
                                data-testid="evs-cw-expand-all"
                              >
                                {L.cwExpandAll}
                              </Button>
                              <Button
                                variant="secondary"
                                size="sm"
                                onClick={() => {
                                  setExpandedRows([]);
                                  setOpinionOpenIds([]);
                                  setExpandCappedSession(null);
                                }}
                                disabled={expandedCalibRows.length === 0 && opinionOpenIds.length === 0}
                                data-testid="evs-cw-collapse-all"
                              >
                                {L.cwCollapseAll}
                              </Button>
                              {expandCapped && (
                                <span className="evs-cw-expand-capped" role="status" data-testid="evs-cw-expand-capped">
                                  {L.cwExpandAllCapped}
                                </span>
                              )}
                            </span>
                          )}
                        </div>
                      )}
                      {/* PW-3752 · §10.G.13 표 위 안내 — 위원 시점(원온원 «보는 범위» 줄 .ono-filter-notice · 눈 아이콘),
                          확정 뒤 위원장 · HR 표(세션 머리 «조회 전용»과 같은 .evs-cw-mode · 자물쇠). */}
                      {stageCols && calibOpinions && calibOpinions.view !== 'all' && (
                        <p className="ono-filter-notice evs-cw-table-note" data-testid="evs-cw-member-note">
                          <EyeIcon size={16} /> {L.cwHistMemberNote}
                        </p>
                      )}
                      {historyOn && calibTable.session?.status === 'closed' && (
                        <p className="evs-cw-mode evs-cw-table-note" data-testid="evs-cw-closed-note">
                          <LockIcon size={12} /> {L.cwHistDoneNote}
                        </p>
                      )}
                      {/* §15 헤더 고정 — 머리 행은 세로로 스크롤하는 틀 안에서만 붙는다(roster-table.css). */}
                      <RosterTable
                        className="evs-cw-table-wrap"
                        framed
                        /* PW-2684 — 1280 창에서 표를 담는 칸이 898px 이라 900 이면 2px 가로 스크롤이 생겼다.
                           칸이 이보다 좁을 때만 가로로 민다(1280 이상에서는 칸 폭에 맞춘다). */
                        minWidth={860}
                        scroll="both"
                        maxHeight="calc(100vh - 220px)"
                        scrollTestId="evs-cw-table-scroll"
                      >
                          <RosterTable.Head>
                              {/* PW-3740 §4.6 — 비교할 사람 고르는 칸. 최대 3명이라 «전체 선택»은 두지 않는다. */}
                              <RosterTable.HeadCell className="evs-cw-cmp-check-cell" aria-label={L.cwCmpHead}></RosterTable.HeadCell>
                              <RosterTable.HeadCell>{L.cwColNo}</RosterTable.HeadCell>
                              <NameSortTh
                                L={L}
                                showJob={colOn('job')}
                                showTeam={colOn('team')}
                                sort={effectiveCalibSort}
                                onSort={setCalibSort}
                              />
                              <SortTh sortKey="level" label={L.cwColLevel} sort={effectiveCalibSort} onSort={setCalibSort} />
                              {colOn('lead') && <SortTh sortKey="leader" label={L.cwColLeader} sort={effectiveCalibSort} onSort={setCalibSort} />}
                              {colOn('joined') && <SortTh sortKey="hireDate" label={L.cwColDates} sort={effectiveCalibSort} onSort={setCalibSort} />}
                              {/* §7.6.1 «셀프 · 1차 · 2차 · 위원 의견 · 조정 등급 순으로 나란히» — 차수 열이 서면 추이는 셀프 앞(칸도 같은 자리). */}
                              {stageCols && colOn('trend') && <RosterTable.HeadCell>{L.cwColTrend}</RosterTable.HeadCell>}
                              {stageCols ? (
                                <>
                                  {/* PW-3752 · §10.G.13 표 머리 — 셀프(점수 · 만점) · 하향 차수(1차 보조 «조직장»). */}
                                  <RosterTable.HeadCell data-testid="evs-cw-self-head">
                                    {L.cwColSelf}
                                    <div className="evs-cw-th-name-sub">
                                      {selfScoreMax(calibTable?.rows) != null
                                        ? fmt(L.cwColSelfSub, { max: selfScoreMax(calibTable?.rows) })
                                        : L.cwColSelfSubNoMax}
                                    </div>
                                  </RosterTable.HeadCell>
                                  {stageRounds.map((n) => (
                                    <RosterTable.HeadCell key={n} data-testid="evs-cw-round-head">
                                      {fmt(L.cwColRound, { n })}
                                      {n === 1 && <div className="evs-cw-th-name-sub">{L.cwColRoundFirstSub}</div>}
                                    </RosterTable.HeadCell>
                                  ))}
                                </>
                              ) : (
                                <SortTh sortKey="current" label={currentGradeColLabel} sort={effectiveCalibSort} onSort={setCalibSort} />
                              )}
                              {!stageCols && colOn('trend') && <RosterTable.HeadCell>{L.cwColTrend}</RosterTable.HeadCell>}
                              {calibOpinions && (
                                <RosterTable.HeadCell data-testid="evs-cw-opinion-head">
                                  {calibOpinions.view === 'all' ? L.cwColOpinions : L.cwColMyOpinion}
                                  <FieldInfo description={L.cwOpinionHelp} />
                                </RosterTable.HeadCell>
                              )}
                              {stageCols ? (
                                <SortTh
                                  sortKey="adjust"
                                  label={
                                    <span className="evs-cw-lvadj-head">
                                      {L.cwColAdjustGrade}
                                      {calibTable.readOnly && (
                                        <span className="evs-cw-lvadj-ro" data-testid="evs-cw-adjust-view-only">
                                          <LockIcon size={12} />
                                          {L.cwAdjustViewOnly}
                                          <FieldInfo description={L.cwAdjustViewOnlyHint} />
                                        </span>
                                      )}
                                    </span>
                                  }
                                  sub={L.cwColAdjustGradeSub}
                                  sort={effectiveCalibSort}
                                  onSort={setCalibSort}
                                />
                              ) : (
                                <SortTh sortKey="adjust" label={L.cwColAdjust} sort={effectiveCalibSort} onSort={setCalibSort} />
                              )}
                              {colOn('promo') && <RosterTable.HeadCell>{L.cwColPromo}</RosterTable.HeadCell>}
                              {levelOn && (
                                <RosterTable.HeadCell data-testid="evs-cw-lvadj-head">
                                  <span className="evs-cw-lvadj-head">
                                    {L.cwColLevelAdjust}
                                    <FieldInfo description={L.cwLevelColHint} />
                                    {!levelEditable && (
                                      <span className="evs-cw-lvadj-ro" data-testid="evs-cw-lvadj-view-only">
                                        <LockIcon size={12} />
                                        {L.cwLevelViewOnly}
                                      </span>
                                    )}
                                  </span>
                                </RosterTable.HeadCell>
                              )}
                              {showCompCol && <RosterTable.HeadCell>{L.cwColComp}</RosterTable.HeadCell>}
                              {historyOn && <RosterTable.HeadCell data-testid="evs-cw-history-head">{L.cwColHistory}</RosterTable.HeadCell>}
                              {colOn('detail') && !cwDetailModal && <RosterTable.HeadCell aria-label="expand"></RosterTable.HeadCell>}
                            </RosterTable.Head>
                          <RosterTable.Body>
                            {visibleRows.length === 0 && (
                              <RosterTable.Empty colSpan={calibColCount} data-testid="evs-cw-no-match">
                                {L.cwNoMatchRows}
                                {filterActive && (
                                  <>
                                    {' '}
                                    <Button
                                      className="evs-cw-filter-clear"
                                      onClick={() => setCalibFilter(EMPTY_CALIB_FILTER)}
                                      data-testid="evs-cw-no-match-reset"
                                    >
                                      {L.cwNoMatchReset}
                                    </Button>
                                  </>
                                )}
                              </RosterTable.Empty>
                            )}
                            {visibleRows.map((row, i) => {
                              const expanded = expandedCalibRows.includes(row.memberId);
                              const detail = !expanded
                                ? null
                                : calibMemberDetails
                                  ? (calibMemberDetails[row.memberId] ?? null)
                                  : selectedMemberId === row.memberId
                                    ? memberDetail
                                    : null;
                              const rowComments = calibCommentsByMember
                                ? (calibCommentsByMember[row.memberId] ?? [])
                                : selectedMemberId === row.memberId
                                  ? calibComments
                                  : [];
                              const commentDraft = commentDrafts[row.memberId] ?? '';
                              const setCommentDraft = (v) =>
                                setCommentDrafts((d) => ({ ...d, [row.memberId]: v }));
                              const collapsedSecs = collapsedDetailSections[row.memberId] ?? [];
                              const secOpen = (k) => !collapsedSecs.includes(k);
                              const toggleSec = (k) =>
                                setCollapsedDetailSections((m) => ({
                                  ...m,
                                  [row.memberId]: secOpen(k)
                                    ? [...collapsedSecs, k]
                                    : collapsedSecs.filter((x) => x !== k),
                                }));
                              const openRowDetail =
                                cwDetailModal && colOn('detail')
                                  ? () => {
                                      rowHover.cancel();
                                      setExpandedRows([row.memberId]);
                                      onSelectMember?.(row.memberId);
                                    }
                                  : null;
                              const setAllSecs = (open) =>
                                setCollapsedDetailSections((m) => ({
                                  ...m,
                                  [row.memberId]: open ? [] : [...DETAIL_SECTION_KEYS],
                                }));
                              return (
                              <Fragment key={row.memberId}>
                              <Tooltip
                                content={
                                  expanded ? null : (
                                    <CalibRowPreview
                                      row={row}
                                      detail={calibMemberDetails?.[row.memberId] ?? null}
                                      failed={calibMemberDetailFailed.includes(row.memberId)}
                                      L={L}
                                    />
                                  )
                                }
                                delay={ROW_HOVER_DELAY}
                                placement="bottom"
                                maxWidth={360}
                              >
                              <RosterTable.Row
                                data-testid="evs-cw-row"
                                tone={
                                  (panelAppeal ? panelAppeal.memberId === row.memberId : calibHistory?.memberId === row.memberId)
                                    ? 'selected'
                                    : undefined
                                }
                                onMouseEnter={() => rowHover.start(() => onPreviewCalibRow?.(row.memberId))}
                                onMouseLeave={() => rowHover.cancel()}
                                {...(openRowDetail
                                  ? {
                                      onClick: (e) => {
                                        // 줄 안의 조작(조정 고르기 · 가/부 · 딱지 버튼 …)과 그 조작이 띄운 포털 목록은 제 일을 하게 두고,
                                        // 빈 자리를 누를 때만 상세 창을 연다.
                                        if (!e.currentTarget.contains(e.target)) return;
                                        if (e.target.closest(ROW_CONTROL_SELECTOR)) return;
                                        openRowDetail();
                                      },
                                      onKeyDown: (e) => {
                                        if (e.target !== e.currentTarget || !isEnterKey(e)) return;
                                        e.preventDefault();
                                        openRowDetail();
                                      },
                                      tabIndex: 0,
                                      'aria-haspopup': 'dialog',
                                      'aria-label': row.name,
                                    }
                                  : {})}
                              >
                                <RosterTable.Cell className="evs-cw-cmp-check-cell">
                                  <CalibCompareCheck L={L} row={row} cmp={calibCmp} />
                                </RosterTable.Cell>
                                <RosterTable.Cell className="evs-cw-num">{i + 1}</RosterTable.Cell>
                                <RosterTable.Cell className="evs-cw-name">
                                  {row.name}
                                  {row.appealPending && (
                                    <StatusBadge className="evs-cw-appeal-badge evs-cw-row-appeal" data-testid="evs-cw-row-appeal">
                                      {L.cwAppealInProgress}
                                    </StatusBadge>
                                  )}
                                  {/* PW-3362 · §3.3 «이해상충 표시» — [이해상충 제외]를 풀어 보이는 위원 겸 대상자 줄. */}
                                  {row.committeeConflict && (
                                    <StatusBadge className="evs-cw-appeal-badge evs-cw-row-appeal" data-testid="evs-cw-row-conflict">
                                      {L.cwConflict}
                                    </StatusBadge>
                                  )}
                                  {nameSubLine(row, colOn('job'), colOn('team')) && (
                                    /* PW-2684 — 긴 직무·소속 팀은 «…»로 줄이므로 전체 글을 마우스를 올리면 보이게 둔다. */
                                    <div
                                      className="evs-cw-name-sub"
                                      data-testid="evs-cw-name-sub"
                                      title={nameSubLine(row, colOn('job'), colOn('team'))}
                                    >
                                      {nameSubLine(row, colOn('job'), colOn('team'))}
                                    </div>
                                  )}
                                </RosterTable.Cell>
                                <RosterTable.Cell className="evs-cw-muted" data-testid="evs-cw-level-cell">
                                  <RankLevel row={row} />
                                </RosterTable.Cell>
                                {colOn('lead') && <RosterTable.Cell className="evs-cw-muted evs-cw-nowrap">{row.leaderName ?? ''}</RosterTable.Cell>}
                                {colOn('joined') && (
                                <RosterTable.Cell className="evs-cw-nowrap">
                                  <div className="evs-cw-date">{row.hireDate ?? ''}</div>
                                  <div className="evs-cw-date is-sub">
                                    {row.promotedAt ?? L.cwNoPromotion}
                                  </div>
                                </RosterTable.Cell>
                                )}
                                {stageCols && colOn('trend') && (
                                <RosterTable.Cell className="evs-cw-nowrap">
                                  {cwCell.trend(row)}
                                </RosterTable.Cell>
                                )}
                                {stageCols ? (
                                  <>
                                    <RosterTable.Cell data-testid="evs-cw-self-cell">
                                      <CalibSelfScore L={L} value={row.selfScore} />
                                    </RosterTable.Cell>
                                    {stageRounds.map((n, ri) => (
                                      <RosterTable.Cell key={n} data-testid="evs-cw-round-cell">
                                        <span className="evs-cw-leader-grade">
                                          <CalibRoundGrade
                                            L={L}
                                            grade={(row.roundGrades ?? []).find((g) => g.round === n)}
                                            toneOf={(k) => gradeTone(k, og)}
                                          />
                                          {n === (row.leaderGrade?.round ?? stageRounds[0]) && (
                                            <OriginChangedBadge leaderGrade={row.leaderGrade} L={L} />
                                          )}
                                        </span>
                                        {/* §7.6.1 «하향 차수 열» — 겸직한 대상자는 §20.1 그대로 칸 아래 작은 글씨 한 줄(첫 차수 칸). */}
                                        {ri === 0 &&
                                          concurrentLeaderLines(row.concurrentLeaderGrades, L).map((x) => (
                                            <div key={x.key} className="evs-cw-name-sub" data-testid="evs-cw-concurrent-grade" title={x.text}>
                                              {x.text}
                                            </div>
                                          ))}
                                      </RosterTable.Cell>
                                    ))}
                                  </>
                                ) : (
                                <RosterTable.Cell>
                                  {cwCell.current(row)}
                                </RosterTable.Cell>
                                )}
                                {!stageCols && colOn('trend') && (
                                <RosterTable.Cell className="evs-cw-nowrap">
                                  {cwCell.trend(row)}
                                </RosterTable.Cell>
                                )}
                                {calibOpinions && (
                                  <RosterTable.Cell data-testid="evs-cw-opinion-cell">
                                    {cwCell.opinion(row)}
                                  </RosterTable.Cell>
                                )}
                                <RosterTable.Cell>
                                  {cwCell.adjust(row)}
                                </RosterTable.Cell>
                                {colOn('promo') && (
                                <RosterTable.Cell>
                                  {cwCell.promo(row)}
                                </RosterTable.Cell>
                                )}
                                {levelOn && (
                                  <RosterTable.Cell>
                                    {cwCell.level(row)}
                                  </RosterTable.Cell>
                                )}
                                {/* PW-519 §4.2 13번 보상 조정 — 권한이 없으면 열은 두고 칸만 잠근다.
                                    열을 숨기면 사람마다 열 개수가 달라 「내 화면이 고장 났나」가 된다.
                                    열이 통째로 없어지는 것은 회사가 껐을 때뿐이다(PW-520). */}
                                {showCompCol && (
                                  <RosterTable.Cell data-testid="evs-cw-comp-cell">
                                    {cwCell.comp(row)}
                                  </RosterTable.Cell>
                                )}
                                {historyOn && (
                                  <RosterTable.Cell data-testid="evs-cw-history-cell">
                                    <CalibHistoryCell
                                      L={L}
                                      row={row}
                                      open={calibHistory?.memberId === row.memberId}
                                      onOpen={(memberId) => {
                                        // 패널 자리는 하나 — 어필 패널이 열려 있으면 닫고 이력을 연다.
                                        if (panelAppeal) closeAppeal();
                                        if (calibHistory?.memberId === memberId) onCloseCalibHistory?.();
                                        else onOpenCalibHistory?.(memberId);
                                      }}
                                    />
                                  </RosterTable.Cell>
                                )}
                                {colOn('detail') && !cwDetailModal && (
                                <RosterTable.Cell>
                                  <button
                                    type="button"
                                    className="evs-cw-expand"
                                    data-testid="evs-cw-expand"
                                    aria-expanded={expanded}
                                    onClick={() => {
                                      if (expanded) {
                                        setExpandedRows(
                                          expandedCalibRows.filter((x) => x !== row.memberId),
                                        );
                                      } else {
                                        setExpandedRows([...expandedCalibRows, row.memberId]);
                                        onSelectMember?.(row.memberId);
                                      }
                                    }}
                                  >
                                    {expanded ? '−' : '+'}
                                  </button>
                                </RosterTable.Cell>
                                )}
                              </RosterTable.Row>
                              </Tooltip>
                              {calibOpinions?.view === 'all' && !calibOpinions.failed && opinionOpenIds.includes(row.memberId) && (
                                <CalibOpinionEntriesRow
                                  L={L}
                                  op={calibOpinions.rows?.[row.memberId]}
                                  grades={og}
                                  colSpan={calibColCount}
                                  rowName={row.name}
                                  pending={opinionPendingIds.includes(row.memberId)}
                                  onPick={(k) => onPickOpinion?.(row.memberId, k)}
                                />
                              )}
                              {/* PW-520 — 「펼침 상세」를 끄면 대상자 정보 상자를 아예 쓰지 않는다. */}
                              {expanded && colOn('detail') && (() => {
                                const detailBody = (
                                  <>
                                    {!detail && calibMemberDetailFailed.includes(row.memberId) ? (
                                      <div className="evs-cw-empty-sub" role="alert" data-testid="evs-cw-detail-failed">
                                        {L.cwDetailFailed}
                                      </div>
                                    ) : !detail ? (
                                      <LoadingState size="inline">
                                        {L.cwDetailLoading}
                                      </LoadingState>
                                    ) : (
                                      <div className="evs-cw-detail evs-cw-detail-board">
                                        {/* PW-2655 — 펼친 상세 배치(spec-calibration §4.5 끝 덧붙임 · David 11-09): 맨 위 사람 카드 한 장 +
                                            왼쪽 넓은 단(셀프 · 매니저 · 동료 · 상향 · 강점·보완) + 오른쪽 좁은 단(논의 · 위원회 전용 · 변경 로그).
                                            디자이너 원본이 없어 1on1 숫자 카드(.ono-kpi-card)의 회색 판·흰 카드 값을 빌렸다(design-review). */}
                                        <div className="evs-cw-detail-person" data-testid="evs-cw-detail-person">
                                          <Avatar name={row.name} size={cwDetailModal ? 48 : 40} className="evs-cw-detail-person-avatar" />
                                          <div className="evs-cw-detail-person-who">
                                            <div className="evs-cw-detail-profile-name">
                                              {row.name}
                                            </div>
                                            <div className="evs-cw-detail-profile-role">
                                              {[row.job, row.team].filter(Boolean).join(' · ')}
                                            </div>
                                            {/* §4.5 좌측 프로필의 매니저 승진 추천 배지(§9.1 매니저 축과 같은 값). */}
                                          {row.promotionStatus === 'recommended' ? (
                                            <span className="evs-cw-promo tone-green" data-testid="evs-cw-detail-promo">
                                              {L.cwPromoRecommended}
                                            </span>
                                          ) : row.promotionStatus === 'not_yet' ? (
                                            <span className="evs-cw-promo tone-muted" data-testid="evs-cw-detail-promo">
                                              {L.cwPromoNotRecommended}
                                            </span>
                                          ) : null}
                                          </div>
                                          {/* 직급·레벨·현재 등급·«1차 → 위원회»는 끌 수 없는 표 열이라 바로 위 줄에 늘 있다 — 여기서 뺀다.
                                              팀장·입사일/승급일·과거 성과 추이는 표의 그 열을 회사가 껐을 때만 여기 남긴다(§4.5 «좌»·«중» 덧붙임). */}
                                          <dl className="evs-cw-detail-facts" data-testid="evs-cw-detail-chips">
                                            {!colOn('lead') && (
                                              <div data-testid="evs-cw-detail-fact-lead">
                                                <dt>{L.cwColLeader}</dt>
                                                <dd>{row.leaderName ?? ''}</dd>
                                              </div>
                                            )}
                                            {!colOn('joined') && (
                                              <div data-testid="evs-cw-detail-fact-joined">
                                                <dt>{L.cwColDates}</dt>
                                                <dd>
                                                  {[row.hireDate, row.promotedAt ?? L.cwNoPromotion].filter(Boolean).join(' / ')}
                                                </dd>
                                              </div>
                                            )}
                                            {!colOn('trend') && (
                                              <div data-testid="evs-cw-detail-fact-trend">
                                                <dt>{L.cwColTrend}</dt>
                                                <dd><MiniSparkline trend={row.gradeTrend} domain={domain} emptyLabel={L.cwTrendEmpty} archivedPrior={row.priorTenureArchived} archivedLabel={L.cwTrendPriorArchived} /></dd>
                                              </div>
                                            )}
                                            {/* [pivit-work PW-2784 · §4.5 · §20.2] 겸직한 대상자 — 주 소속 등급과 겸직 등급을 나란히. */}
                                            {concurrentLeaderLines(row.concurrentLeaderGrades, L).length > 0 && (
                                              <>
                                                <div data-testid="evs-cw-detail-fact-primary-grade">
                                                  <dt>{L.cwConcurrentPrimaryGrade}</dt>
                                                  <dd>
                                                    {row.currentGradeKey ? (
                                                      <StatusBadge className={`evs-cw-badge tone-${gradeTone(row.currentGradeKey, og)}`}>
                                                        {row.currentGradeLabel}
                                                      </StatusBadge>
                                                    ) : leaderGradeMarks(row.leaderGrade)?.pending ? (
                                                      L.cwLeaderGradePending
                                                    ) : (
                                                      ''
                                                    )}
                                                  </dd>
                                                </div>
                                                {concurrentLeaderLines(row.concurrentLeaderGrades, L).map((x) => (
                                                  <div key={x.key} data-testid="evs-cw-detail-fact-concurrent-grade">
                                                    <dt>{x.head}</dt>
                                                    <dd>
                                                      {x.pending ? (
                                                        x.grade
                                                      ) : (
                                                        <StatusBadge className={`evs-cw-badge tone-${gradeTone(x.gradeKey, og)}`}>
                                                          {x.grade}
                                                        </StatusBadge>
                                                      )}
                                                    </dd>
                                                  </div>
                                                ))}
                                              </>
                                            )}
                                            <div data-testid="evs-cw-detail-chip-okr">
                                              <dt>{L.cwOkrLabel}</dt>
                                              <dd className={row.okrAchievementHidden ? 'evs-cw-okr-hidden' : undefined}>
                                                {okrPctText(row, L)}
                                              </dd>
                                            </div>
                                          </dl>
                                          {/* R5b 직급·레벨 변동 타임라인 — PW-520 선택 칸 */}
                                          {secOn('timeline') && (
                                          <div className="evs-cw-timeline" data-testid="evs-cw-timeline">
                                            <div className="evs-cw-review-k">
                                              {L.cwDetailTimeline}
                                            </div>
                                            {detail.assignmentHistory?.length || row.hireDate ? (
                                              <ol className="evs-cw-timeline-list">
                                                {/* §4.5 이력은 입사부터 — 첫 노드는 입사일이다. */}
                                                {row.hireDate ? (
                                                  <li className="evs-cw-timeline-item" data-testid="evs-cw-timeline-join">
                                                    <span className="evs-cw-timeline-at">
                                                      {row.hireDate}
                                                    </span>
                                                    <span className="evs-cw-timeline-move">
                                                      {L.cwTimelineJoin}
                                                    </span>
                                                  </li>
                                                ) : null}
                                                {(detail.assignmentHistory ?? []).map(
                                                  (h, ti) => (
                                                    <li
                                                      className="evs-cw-timeline-item"
                                                      key={ti}
                                                    >
                                                      <span className="evs-cw-timeline-at">
                                                        {recordDay(h.at) || String(h.at)}
                                                      </span>
                                                      <span className="evs-cw-timeline-move">
                                                        {h.fromPosition ?? L.noneLabel}{' '}
                                                        <span className="ev-flow-arrow" aria-hidden="true"><ArrowRightIcon size={12} /></span>{' '}
                                                        {h.toPosition}
                                                      </span>
                                                      {h.note ? (
                                                        <span className="evs-cw-timeline-note">
                                                          {h.note}
                                                        </span>
                                                      ) : null}
                                                    </li>
                                                  ),
                                                )}
                                              </ol>
                                            ) : (
                                              <div className="evs-cw-timeline-empty">
                                                {L.cwTimelineEmpty}
                                              </div>
                                            )}
                                          </div>
                                          )}
                                          <button
                                            type="button"
                                            className="evc-btn is-ghost evs-cw-exclude-btn"
                                            onClick={() =>
                                              setCalibFilter((fs) => ({
                                                ...fs,
                                                excludeIds: [
                                                  ...(fs.excludeIds || []),
                                                  row.memberId,
                                                ],
                                              }))
                                            }
                                            data-testid="evs-cw-exclude-member"
                                          >
                                            {L.cwExcludeMember}
                                          </button>
                                          </div>

                                        <div className="evs-cw-detail-cols">
                                        <div className="evs-cw-detail-main">
                                          <div className="evs-cw-detail-card">
                                            <DetailSectionHead open={secOpen('self')} onToggle={() => toggleSec('self')} testId="evs-cw-sec-self">
                                              {L.cwDetailSelf}
                                            </DetailSectionHead>
                                            {secOpen('self') && cwSec.self(row, detail)}
                                          </div>
                                          <div className="evs-cw-detail-card">
                                            <DetailSectionHead open={secOpen('manager')} onToggle={() => toggleSec('manager')} testId="evs-cw-sec-manager">
                                              {L.cwDetailManager}
                                            </DetailSectionHead>
                                            {/* [pivit-work PW-2784 · §20.2] «겸직 조직장» 칸 묶음은 주 소속 쪽 묶음 뒤에 나란히. */}
                                            {secOpen('manager') && cwSec.manager(row, detail)}
                                          </div>
                                          <div className="evs-cw-detail-card">
                                            <DetailSectionHead open={secOpen('peer')} onToggle={() => toggleSec('peer')} testId="evs-cw-sec-peer">
                                              {L.cwDetailPeer}
                                            </DetailSectionHead>
                                            {secOpen('peer') && cwSec.peer(row, detail)}
                                          </div>
                                          <div className="evs-cw-detail-card">
                                            <DetailSectionHead open={secOpen('upward')} onToggle={() => toggleSec('upward')} testId="evs-cw-sec-upward">
                                              {L.cwDetailUpward}
                                            </DetailSectionHead>
                                            {secOpen('upward') && cwSec.upward(row, detail)}
                                          </div>
                                          {(() => {
                                            const traits = cwTraitsOf(detail);
                                            // PW-520 「강점·성장 영역」은 회사가 끌 수 있는 칸이다.
                                            if (!traits.length || !secOn('strength')) return null;
                                            return (
                                              <div className="evs-cw-detail-card">
                                                <DetailSectionHead open={secOpen('trait')} onToggle={() => toggleSec('trait')} testId="evs-cw-sec-trait">
                                                  {L.cwDetailTrait}
                                                </DetailSectionHead>
                                                {secOpen('trait') && cwSec.trait(row, detail)}
                                              </div>
                                            );
                                          })()}
                                        </div>

                                        <div className="evs-cw-detail-side">
                                        <div className="evs-cw-detail-card evs-cw-detail-comments">
                                          <div className="evs-cw-card-title">
                                            {L.cwCommentsTitle}
                                            {/* PW-2655 — 조회 전용 안내는 제목 옆 ⓘ 로(§4.5 «우» 덧붙임). 입력칸이 없는 것이 사실을 보인다. */}
                                            {!(calibTable.canComment ?? !calibTable.readOnly) ? (
                                              <span data-testid="evs-cw-comment-readonly">
                                                <FieldInfo description={L.cwCommentReadonly} />
                                              </span>
                                            ) : null}
                                          </div>
                                          <div className="evs-cw-comment-list">
                                            {cwSec.comments(row)}
                                          </div>
                                          {/* PW-2477 — 위원도 확정 전에는 이견을 코멘트로 남긴다(조정만 위원장).
                                              옛 소비처는 canComment 를 안 넘기므로 조정 권한으로 읽는다. */}
                                          {!(calibTable.canComment ?? !calibTable.readOnly) ? null : (
                                            <div className="evs-cw-comment-form">
                                              <textarea
                                                className="evs-cw-comment-input"
                                                data-testid="evs-cw-comment-input"
                                                value={commentDraft}
                                                onChange={(e) =>
                                                  setCommentDraft(e.target.value)
                                                }
                                                placeholder={L.cwCommentPlaceholder}
                                                rows={2}
                                              />
                                              <Button
                                                className="evc-btn is-primary evs-cw-comment-submit"
                                                data-testid="evs-cw-comment-submit"
                                                disabled={!commentDraft.trim()}
                                                onClick={() => {
                                                  // PW-2477 — 저장이 거절되면(예: 그사이 위원장이 확정) 쓴 글을 지우지 않는다.
                                                  // 공용 Button 이 저장이 끝날 때까지 잠가 두 번 눌러도 한 번만 올라간다.
                                                  return Promise.resolve(
                                                    onAddCalibComment?.(
                                                      row.memberId,
                                                      commentDraft.trim(),
                                                    ),
                                                  ).then(
                                                    () => setCommentDraft(''),
                                                    () => undefined,
                                                  );
                                                }}
                                              >
                                                {L.cwCommentSubmit}
                                              </Button>
                                            </div>
                                          )}
                                        </div>
                                          {/* PW-519 위원회 전용 — 승진 사유는 그대로, 보상 부분만 권한으로 가린다.
                                              칸째로 닫으면 승진 검토 사유까지 함께 사라진다(§4.5-A-2). */}
                                          {compView && secOn('committee') && (
                                            <div
                                              className="evs-cw-detail-card"
                                              data-testid="evs-cw-committee-only"
                                            >
                                              <DetailSectionHead open={secOpen('committee')} onToggle={() => toggleSec('committee')} testId="evs-cw-sec-committee">
                                                <LockIcon size={12} /> {L.cwCommitteeOnlyTitle}
                                              </DetailSectionHead>
                                              {secOpen('committee') && cwSec.committee(row, detail)}
                                            </div>
                                          )}
                                          {detail.calibration?.history?.length > 0 && (
                                            <div className="evs-cw-detail-card evs-cw-detail-logs">
                                              <div className="evs-cw-card-title">
                                                {L.cwDetailLogs}
                                              </div>
                                              {cwSec.logs(row, detail)}
                                            </div>
                                          )}
                                          </div>
                                        </div>
                                        {/* §4.5 이 대상자 한정 모두 접기/펼치기. */}
                                          <div className="evs-cw-detail-sec-all">
                                            <button
                                              type="button"
                                              className="evc-btn is-ghost"
                                              onClick={() => setAllSecs(false)}
                                              data-testid="evs-cw-sec-collapse-all"
                                            >
                                              {L.cwSecCollapseAll}
                                            </button>
                                            <button
                                              type="button"
                                              className="evc-btn is-ghost"
                                              onClick={() => setAllSecs(true)}
                                              data-testid="evs-cw-sec-expand-all"
                                            >
                                              {L.cwSecExpandAll}
                                            </button>
                                          </div>
                                      </div>
                                    )}
                                  </>
                                );
                                // 2026-12-09 `cwDetailPresentation="modal"` — 줄 아래 펼침 대신 세션 창(z 999) 위 가운데 창으로.
                                return cwDetailModal ? (
                                  <ModalShell
                                    ariaLabel={row.name}
                                    closeLabel={L.cwClose}
                                    onClose={() => setExpandedRows([])}
                                    footer={null}
                                    zIndex={1000}
                                    className="evc-shell is-pds evs-cw-detail-modal"
                                    bodyClassName="evs-cw-detail-modal-body"
                                    testId="evs-cw-detail"
                                    closeTestId="evs-cw-detail-close"
                                  >
                                    <div className="evs-cw-detail-modal-scroll">{detailBody}</div>
                                  </ModalShell>
                                ) : (
                                  <RosterTable.Row data-testid="evs-cw-detail">
                                    <RosterTable.Cell colSpan={calibColCount} className="evs-cw-detail-cell">
                                      {detailBody}
                                    </RosterTable.Cell>
                                  </RosterTable.Row>
                                );
                              })()}
                              </Fragment>
                              );
                            })}
                          </RosterTable.Body>
                      </RosterTable>
                      {(() => {
                        const cmpPeople = calibCmp.picked
                          .map((id) => visibleRows.find((r) => r.memberId === id))
                          .filter(Boolean);
                        return (
                          <>
                            <CalibCompareBar L={L} people={cmpPeople} cmp={calibCmp} />
                            {calibCmp.open && cmpPeople.length >= 2 && (
                              <CalibCompareModal
                                L={L}
                                people={cmpPeople}
                                candidates={visibleRows}
                                cmp={calibCmp}
                                closed={calibTable.session?.status === 'closed'}
                                readOnly={!!calibTable.readOnly}
                                // §4.6 엣지 — 창을 연 뒤 조회 전용이 된 까닭이 «위원장이 바뀜»일 때만 그 안내(요금제 잠금 등은 아님).
                                chairLost={calibCmp.lostEditable && calibTable.session?.myRole !== 'chair' && calibTable.session?.status !== 'closed'}
                                renderRank={(r) => <RankLevel row={r} />}
                                distBar={
                                  <CalibDistributionBar
                                    rows={visibleRows}
                                    orderedGrades={og}
                                    L={L}
                                    total={calibBaseRows.length}
                                    filterActive={filterActive}
                                    levelMix={calibLevelMix}
                                  />
                                }
                                summary={[
                                  { key: 'current', label: multiLeaderRound ? L.cwColLeaderGrade : L.cwCmpRowCurrent, render: cwCell.current },
                                  ...(calibOpinions
                                    ? [{ key: 'opinion', label: calibOpinions.view === 'all' ? L.cwColOpinions : L.cwColMyOpinion, render: (row) => (
                                          <>
                                            {cwCell.opinion(row)}
                                            {calibOpinions.view === 'all' && !calibOpinions.failed && opinionOpenIds.includes(row.memberId) && (
                                              <CalibOpinionEntriesList
                                                L={L}
                                                op={calibOpinions.rows?.[row.memberId]}
                                                grades={og}
                                                rowName={row.name}
                                                pending={opinionPendingIds.includes(row.memberId)}
                                                onPick={(k) => onPickOpinion?.(row.memberId, k)}
                                              />
                                            )}
                                          </>
                                        ) }]
                                    : []),
                                  {
                                    key: 'adjust',
                                    label: L.cwCmpRowAdjust,
                                    // §4.6 «조정 권한» — 위원 · HR · 확정 완료는 등급 칸 자리에 «조회» 딱지.
                                    render: (row) => (
                                      <>
                                        {cwCell.adjust(row)}
                                        {calibTable.readOnly && (
                                          <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-cmp-view-only">
                                            {L.cwCmpViewOnly}
                                          </StatusBadge>
                                        )}
                                      </>
                                    ),
                                  },
                                  ...(colOn('trend') ? [{ key: 'trend', label: L.cwCmpRowTrend, render: cwCell.trend }] : []),
                                  ...(colOn('promo') ? [{ key: 'promo', label: L.cwCmpRowPromo, render: cwCell.promo }] : []),
                                  ...(showCompCol ? [{ key: 'comp', label: L.cwCmpRowComp, render: cwCell.comp }] : []),
                                  { key: 'okr', label: L.cwCmpRowOkr, render: (row) => okrPctText(row, L) },
                                  // §4.6 «회사가 끈 열» — 팀장 · 입사일/승급일은 표에서 꺼도 비교 요약에 남긴다.
                                  { key: 'lead', label: L.cwCmpRowLead, render: (row) => row.leaderName ?? '' },
                                  {
                                    key: 'joined',
                                    label: L.cwCmpRowDates,
                                    render: (row) => (
                                      <>
                                        <div className="evs-cw-date">{row.hireDate ?? ''}</div>
                                        <div className="evs-cw-date is-sub">{row.promotedAt ?? L.cwNoPromotion}</div>
                                      </>
                                    ),
                                  },
                                ]}
                                sections={
                                  !colOn('detail')
                                    ? []
                                    : [
                                        { key: 'self', label: L.cwCmpSecSelf, render: cwSec.self, present: (r, d) => !!d?.self?.answers?.length },
                                        {
                                          key: 'manager',
                                          label: L.cwCmpSecManager,
                                          render: cwSec.manager,
                                          present: (r, d) => !!(leaderRoundsOf(d?.manager) || d?.manager?.answers?.length || r.confidentialComment?.trim()),
                                        },
                                        { key: 'peer', label: L.cwCmpSecPeer, render: cwSec.peer, present: (r, d) => !!(d?.peer?.answers?.length || d?.peer?.afterCalibration) },
                                        { key: 'upward', label: L.cwCmpSecUpward, render: cwSec.upward, present: (r, d) => !!d?.upward?.answers?.length },
                                        {
                                          key: 'trait',
                                          label: L.cwCmpSecTrait,
                                          render: cwSec.trait,
                                          present: (r, d) => secOn('strength') && cwTraitsOf(d).length > 0,
                                        },
                                        { key: 'comments', label: L.cwCmpSecComments, render: (r) => cwSec.comments(r), present: () => true },
                                        { key: 'committee', label: L.cwCmpSecCommittee, render: cwSec.committee, present: () => !!compView && secOn('committee') },
                                        { key: 'logs', label: L.cwCmpSecLogs, render: cwSec.logs, present: (r, d) => d?.calibration?.history?.length > 0 },
                                      ]
                                }
                                details={calibMemberDetails ?? {}}
                                failedIds={calibMemberDetailFailed}
                                onRetry={(id) => onExpandCalibRows?.([id])}
                              />
                            )}
                          </>
                        );
                      })()}
                      </>
                    );
                  })()
                )}
                </CwAppealSplit>
                </div>
              </div>
            </EvalCalibSheetModal>
            )}
            </>
            )}
          </div>
        )}
      </div>

      {/* PW-520 표시 항목 설정 창 — 고정 항목은 목록에서 빼지 않고 자물쇠와 이유로 보인다.
          빼면 「왜 이 열은 못 끄나」를 물을 자리가 없어져 다음 사람이 누락으로 읽고 토글을 붙인다. */}
      {showDisplay && calibDisplay && (() => {
        const draft = displayDraft ?? calibDisplay;
        const toggle = (group, key) =>
          setDisplayDraft({
            ...draft,
            [group]: { ...draft[group], [key]: draft[group]?.[key] === false },
          });
        // [PW-2041] 줄마다 매니저 지정 창(.ons-candidate)의 선택 카드 — 켠 줄은 흰 바탕 + 초록 테두리, 끈 줄은 회색.
        // 고정 줄은 자물쇠 + «고정» 알약. 묶음 제목은 18px + 켜진 개수 초록 딱지.
        const group = (title, fixed, optional, groupKey) => (
          <div className="evs-cw-create-section">
            <div className="evs-cw-display-group-title">
              {title}
              <StatusBadge className="evc-label-chip" data-testid={`evs-cw-display-on-count-${groupKey}`}>
                {fmt(L.cwDisplayOnCount, {
                  n: optional.filter((it) => draft[groupKey]?.[it.key] !== false).length,
                })}
              </StatusBadge>
            </div>
            <div className="evs-cw-display-list">
              {fixed.map((it) => (
                <div
                  key={it.key}
                  className="evs-cw-display-row is-fixed"
                  data-testid={`evs-cw-display-fixed-${it.key}`}
                >
                  <span className="evs-cw-display-lock">
                    <LockIcon size={16} />
                  </span>
                  <span className="evs-cw-display-text">
                    <span className="evs-cw-display-label">{it.label}</span>
                    <span className="evs-cw-display-note">{it.why}</span>
                  </span>
                  <StatusBadge className="evc-meta-pill">{L.cwDisplayFixedPill}</StatusBadge>
                </div>
              ))}
              {optional.map((it) => {
                const on = draft[groupKey]?.[it.key] !== false;
                return (
                  <Checkbox
                    key={it.key}
                    className={`evs-cw-display-row${on ? ' is-on' : ''}`}
                    inputClassName="dp-check-input"
                    checked={on}
                    disabled={!canEditDisplay}
                    onChange={() => toggle(groupKey, it.key)}
                    data-testid={`evs-cw-display-toggle-${it.key}`}
                    label={
                      <span className="evs-cw-display-text">
                        <span className="evs-cw-display-label">{it.label}</span>
                        {it.note ? (
                          <span className="evs-cw-display-note">{it.note}</span>
                        ) : null}
                      </span>
                    }
                  />
                );
              })}
            </div>
          </div>
        );
        return (
          <ModalShell
            title={L.cwDisplayTitle}
            description={
              <>
                {L.cwDisplayDesc}
                {!canEditDisplay && (
                  <span className="evs-cw-display-readonly" data-testid="evs-cw-display-readonly">
                    {' · '}
                    {L.cwDisplayReadOnly}
                  </span>
                )}
              </>
            }
            titleId="evs-cw-display-title"
            closeLabel={L.cwClose}
            onClose={() => setShowDisplay(false)}
            busy={displaySaving}
            zIndex={1000}
            className="evc-shell is-wide"
            overlayTestId="evs-cw-display-modal"
            footer={
              <>
                <button
                  type="button"
                  className="tl-group-modal-btn tl-group-modal-btn-secondary"
                  onClick={() => setShowDisplay(false)}
                >
                  {canEditDisplay ? L.cwDisplayCancel : L.cwDisplayClose}
                </button>
                {canEditDisplay && (
                  <button
                    type="button"
                    className="tl-group-modal-btn tl-group-modal-btn-primary"
                    data-testid="evs-cw-display-save"
                    disabled={displaySaving}
                    onClick={async () => {
                      setDisplaySaving(true);
                      setDisplaySaveError('');
                      try {
                        await onSaveDisplaySettings?.({
                          columns: draft.columns,
                          sections: draft.sections,
                        });
                        setShowDisplay(false);
                      } catch (e) {
                        // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
                        setDisplaySaveError(appFailureText(e, L.cwDisplaySaveFailed));
                      } finally {
                        setDisplaySaving(false);
                      }
                    }}
                  >
                    {L.cwDisplaySave}
                  </button>
                )}
              </>
            }
          >
            <div className="evc-shell-body">
              {group(L.cwDisplayColumnsGroup, L.cwDisplayFixedColumns, L.cwDisplayOptionalColumns, 'columns')}
              {group(L.cwDisplaySectionsGroup, L.cwDisplayFixedSections, L.cwDisplayOptionalSections, 'sections')}
              {/* 평가 답변 네 칸이 목록에 «없는» 이유를 화면에서 말한다 — 없는 것은 설명되지 않으면
                  「빠뜨렸다」로 읽힌다. 답은 평가 항목별 공개 범위 설정 한 곳이 한다(PW-433). */}
              <div className="evs-cw-display-answers" data-testid="evs-cw-display-answers">
                <div className="evs-cw-display-label">{L.cwDisplayAnswersTitle}</div>
                <div className="evs-cw-display-note">{L.cwDisplayAnswersBody}</div>
              </div>
              {displaySaveError && (
                <div ref={revealIfHidden} className="evs-cw-create-hint evs-cw-comp-access-error" role="alert">
                  {displaySaveError}
                </div>
              )}
            </div>
          </ModalShell>
        );
      })()}

      {/* PW-3935 · §9.4.2 «레벨 조정» 회사 설정 창 — 인사 담당자만. 줄 모양은 표시 항목 창의 선택 줄(.evs-cw-display-row)과 같다. */}
      {showLevelSettings && levelView?.canManage && (() => {
        const mode = levelModeDraft ?? levelView.mode;
        const modes = ['off', 'level', 'rank', 'level_rank'];
        return (
          <ModalShell
            title={L.cwLevelSettingsTitle}
            description={L.cwLevelColHint}
            titleId="evs-cw-lvadj-settings-title"
            closeLabel={L.cwClose}
            onClose={() => setShowLevelSettings(false)}
            busy={levelSettingsSaving}
            zIndex={1000}
            className="evc-shell"
            overlayTestId="evs-cw-lvadj-settings-modal"
            footer={
              <>
                <button
                  type="button"
                  className="tl-group-modal-btn tl-group-modal-btn-secondary"
                  onClick={() => setShowLevelSettings(false)}
                >
                  {L.cwLevelSettingsCancel}
                </button>
                <button
                  type="button"
                  className="tl-group-modal-btn tl-group-modal-btn-primary"
                  data-testid="evs-cw-lvadj-settings-save"
                  disabled={levelSettingsSaving}
                  onClick={async () => {
                    setLevelSettingsSaving(true);
                    setLevelSettingsError('');
                    let ok = false;
                    try {
                      ok = (await onSaveLevelAdjustSettings?.(mode)) === true;
                      if (!ok) setLevelSettingsError(L.cwLevelSettingsFailed);
                    } catch (e) {
                      setLevelSettingsError(appFailureText(e, L.cwLevelSettingsFailed));
                    } finally {
                      setLevelSettingsSaving(false);
                    }
                    if (ok) setShowLevelSettings(false);
                  }}
                >
                  {L.cwLevelSettingsSave}
                </button>
              </>
            }
          >
            <div className="evc-shell-body">
              <div className="evs-cw-display-list" role="radiogroup" aria-labelledby="evs-cw-lvadj-settings-title">
                {modes.map((m) => (
                  <Radio
                    key={m}
                    name="evs-cw-lvadj-mode"
                    value={m}
                    checked={mode === m}
                    disabled={levelSettingsSaving}
                    onChange={() => setLevelModeDraft(m)}
                    className={`evs-cw-display-row${mode === m ? ' is-on' : ''}`}
                    data-testid={`evs-cw-lvadj-mode-${m}`}
                    label={
                      <span className="evs-cw-display-text">
                        <span className="evs-cw-display-label">{L.cwLevelSettingsModes?.[m] ?? ''}</span>
                      </span>
                    }
                  />
                ))}
              </div>
              <div className="evs-cw-display-note">{L.cwLevelSettingsNote}</div>
              {levelSettingsError && (
                <div ref={revealIfHidden} className="evs-cw-create-hint evs-cw-comp-access-error" role="alert" data-testid="evs-cw-lvadj-settings-error">
                  {levelSettingsError}
                </div>
              )}
            </div>
          </ModalShell>
        );
      })()}

      {showAppealDecider && onLoadAppealDeciderSettings && onSaveAppealDeciderSettings && (
        <CalibAppealDeciderModal
          L={L}
          onLoad={onLoadAppealDeciderSettings}
          onSave={onSaveAppealDeciderSettings}
          onClose={() => setShowAppealDecider(false)}
        />
      )}

      {/* PW-519 보상·연봉 열람 권한 부여 창 — 표시 항목 설정과 별개 창이다(두 스위치의 소유자가 다르다). */}
      {showCompAccess && (
        <ModalShell
          title={L.cwCompAccessTitle}
          description={L.cwCompAccessDesc}
          titleId="evs-cw-comp-access-title"
          closeLabel={L.cwClose}
          onClose={() => setShowCompAccess(false)}
          busy={compSaving}
          zIndex={1000}
          className="evc-shell is-wide"
          overlayTestId="evs-cw-comp-access-modal"
          footer={
            <>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-secondary"
                onClick={() => setShowCompAccess(false)}
              >
                {L.cwCompAccessCancel}
              </button>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-primary"
                data-testid="evs-cw-comp-access-save"
                disabled={!compensationAccess || compSaving}
                onClick={async () => {
                  const next = compDraft ?? compensationAccess?.memberIds ?? [];
                  setCompSaving(true);
                  setCompSaveError('');
                  try {
                    await onSaveCompensationAccess?.(next);
                    setShowCompAccess(false);
                    setCompBannerClosed(false);
                  } catch (e) {
                    // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
                    setCompSaveError(appFailureText(e, L.cwCompAccessSaveFailed));
                  } finally {
                    setCompSaving(false);
                  }
                }}
              >
                {L.cwCompAccessSave}
              </button>
            </>
          }
        >
          <div className="evc-shell-body">
            {!compensationAccess ? (
              <div
                className={`evs-cw-create-muted evs-cw-comp-access-loading${compensationAccessError ? ' evs-cw-comp-access-error' : ''}`}
                role={compensationAccessError ? 'alert' : undefined}
                data-testid="evs-cw-comp-access-loading"
              >
                {compensationAccessError ? L.cwCompAccessLoadFailed : L.cwCompAccessLoading}
              </div>
            ) : (
              (() => {
                const checked = compDraft ?? compensationAccess.memberIds ?? [];
                const q = compSearch.trim().toLowerCase();
                const people = compensationAccess.people ?? [];
                const inPool = people.filter((p) => p.inPool);
                const outside = people.filter(
                  (p) => !p.inPool && checked.includes(p.id),
                );
                const pool = compensationAccessSearch ? compensationAccessSearch.listed : inPool;
                const searchBehind =
                  !!compensationAccessSearch && compensationAccessSearch.query !== compSearch.trim();
                const shown =
                  q && (!compensationAccessSearch || searchBehind)
                    ? pool.filter((p) => (p.name ?? '').toLowerCase().includes(q))
                    : pool;
                const listEnd = compensationAccessSearch && {
                  ...compensationAccessSearch,
                  loading: compensationAccessSearch.loading || searchBehind,
                };
                const openEnded = !!listEnd && (listEnd.loading || listEnd.loadError || listEnd.hasMore);
                const toggle = (id) =>
                  setCompDraft(
                    checked.includes(id)
                      ? checked.filter((x) => x !== id)
                      : [...checked, id],
                  );
                const seatText = (p) => {
                  const parts = [
                    p.chairSessions > 0
                      ? fmt(L.cwCompAccessSeatChair, { n: p.chairSessions })
                      : null,
                    p.memberSessions > 0
                      ? fmt(L.cwCompAccessSeatMember, { n: p.memberSessions })
                      : null,
                  ].filter(Boolean);
                  return parts.length
                    ? fmt(L.cwCompAccessSeats, { seats: parts.join(' · ') })
                    : L.cwCompAccessNoSeat;
                };
                const row = (p, isOutside) => {
                  const on = checked.includes(p.id);
                  // `people[].locked` — 체크를 풀 수 없는 줄(회사 대표는 늘 본다 · pivit-work PW-3583). 위원 관리 창의 «마지막 1인»과
                  // 같이 disabled 대신 aria-disabled 로 둔다. 안 주면 지금처럼 눌러 켜고 끈다.
                  return (
                    <button
                      type="button"
                      key={p.id}
                      className={`evs-cw-candidate${on ? ' is-on' : ''}${isOutside ? ' is-outside' : ''}`}
                      data-testid={`evs-cw-comp-person-${p.id}`}
                      aria-disabled={p.locked || undefined}
                      onClick={() => {
                        if (!p.locked) toggle(p.id);
                      }}
                    >
                      <span className={`evc-member-check${on ? ' is-on' : ''}`} />
                      <span className="evs-cw-candidate-name">{p.name || ''}</span>
                      {p.jobPosition || p.dept ? (
                        <span className="evs-cw-candidate-dept">
                          {[p.jobPosition, p.dept].filter(Boolean).join(' · ')}
                        </span>
                      ) : null}
                      <span className="evs-cw-candidate-dept evs-cw-comp-seat">
                        {isOutside ? L.cwCompAccessOutside : seatText(p)}
                      </span>
                    </button>
                  );
                };
                return (
                  <>
                    <div
                      className={`evs-cw-comp-access-status${checked.length ? '' : ' is-warn'}`}
                      data-testid="evs-cw-comp-access-status"
                    >
                      {checked.length
                        ? fmt(L.cwCompAccessCount, { n: checked.length })
                        : L.cwCompAccessNone}
                    </div>
                    <div className="evs-cw-create-section">
                      <div className="evs-cw-create-lbl">{L.cwCompAccessListLabel}</div>
                      <input
                        className="evs-cw-create-input evs-cw-create-search"
                        value={compSearch}
                        onChange={(e) => setCompSearch(e.target.value)}
                        placeholder={L.cwCompAccessSearch}
                        aria-label={L.cwCompAccessSearch}
                        data-testid="evs-cw-comp-access-search"
                      />
                      <div className="evs-cw-create-candidates">
                        {shown.length === 0 && !openEnded ? (
                          <div className="evs-cw-create-muted">{L.cwCompAccessSearchEmpty}</div>
                        ) : (
                          shown.map((p) => row(p, false))
                        )}
                        {openEnded && <PagedListEnd search={listEnd} />}
                        {outside.map((p) => row(p, true))}
                      </div>
                    </div>
                    {compSaveError && (
                      <div ref={revealIfHidden} className="evs-cw-create-hint evs-cw-comp-access-error" role="alert">
                        {compSaveError}
                      </div>
                    )}
                  </>
                );
              })()
            )}
          </div>
        </ModalShell>
      )}

      {/* §6.3 R4 대상자 선별 필터 모달 */}
      {showCalibFilter && calibTable && (() => {
        const fields = calibFields;
        const excludedCount = calibTable.rows.filter((r) =>
          rowExcludedByCalibFilter(r, calibFilter, fields),
        ).length;
        const setRange = (key, edge, value) =>
          setCalibFilter((prev) => {
            const ranges = { ...(prev.ranges || {}) };
            const next = { ...(ranges[key] || {}), [edge]: value };
            if (!next.from && !next.to) delete ranges[key];
            else ranges[key] = next;
            return { ...prev, ranges };
          });
        const toggleMember = (mid) =>
          setCalibFilter((fs) => {
            const ids = fs.excludeIds || [];
            return {
              ...fs,
              excludeIds: ids.includes(mid) ? ids.filter((x) => x !== mid) : [...ids, mid],
            };
          });
        const toggleCond = (which, key, value) =>
          setCalibFilter((prev) => {
            const conds = { ...(prev[which] || {}) };
            const cur = conds[key] || [];
            const next = cur.includes(value)
              ? cur.filter((v) => v !== value)
              : [...cur, value];
            if (next.length === 0) delete conds[key];
            else conds[key] = next;
            return { ...prev, [which]: conds };
          });
        /* PW-2716 — 값이 많은 칸의 «선택 해제»·줄마다 인원 수. 인원은 표 전체에서 그 값을 가진 사람 수다. */
        const clearCond = (which, key) =>
          setCalibFilter((prev) => {
            const conds = { ...(prev[which] || {}) };
            delete conds[key];
            return { ...prev, [which]: conds };
          });
        const valueCount = (f, v) =>
          calibTable.rows.filter((r) => {
            const got = f.get(r);
            return Array.isArray(got) ? got.includes(v) : got === v;
          }).length;
        const palette = (which, tone) => (
          <div>
            {fields.map((f) => (
              <div key={f.key} className="evs-cw-filter-field">
                <div className="evs-cw-filter-field-label">{f.label}</div>
                <ChipPicker
                  items={f.values}
                  isOn={(v) => (calibFilter[which]?.[f.key] || []).includes(v)}
                  onToggle={(v) => toggleCond(which, f.key, v)}
                  onClear={() => clearCond(which, f.key)}
                  tone={tone}
                  countOf={(v) => valueCount(f, v)}
                  listClassName="evs-cw-filter-chips"
                  searchLabel={f.label}
                  L={L}
                  testId={`evs-cw-filter-field-${f.key}`}
                  renderChip={(v, on) => (
                    <button
                      type="button"
                      className={`evs-cw-chip${on ? ` is-on tone-${tone}` : ''}`}
                      onClick={() => toggleCond(which, f.key, v)}
                    >
                      {on ? (tone === 'red' ? '✕ ' : '✓ ') : ''}
                      {v}
                    </button>
                  )}
                />
              </div>
            ))}
          </div>
        );
        return (
          <ModalShell
            title={L.cwFilterTitle}
            description={L.cwFilterDesc}
            titleId="evs-cw-filter-title"
            closeLabel={L.cwClose}
            onClose={() => setShowCalibFilter(false)}
            zIndex={1000}
            className="evc-shell is-wide"
            overlayTestId="evs-cw-filter-modal"
            footer={
              <>
                <button
                  type="button"
                  className="tl-group-modal-btn tl-group-modal-btn-secondary"
                  onClick={() => setCalibFilter(EMPTY_CALIB_FILTER)}
                >
                  {L.cwFilterClear}
                </button>
                <button
                  type="button"
                  className="tl-group-modal-btn tl-group-modal-btn-primary"
                  data-testid="evs-cw-filter-apply"
                  onClick={() => setShowCalibFilter(false)}
                >
                  {L.cwFilterApply}
                </button>
              </>
            }
          >
            <div className="evc-shell-body">
              {/* §6.2·§6.3 매칭 실시간 프리뷰 — 칩을 누를 때마다 바로 바뀐다. */}
              <div
                className="evs-cw-filter-preview"
                aria-live="polite"
                data-testid="evs-cw-filter-preview"
              >
                {fmt(L.cwFilterPreview, {
                  n: calibShownRows.length,
                  total: calibTable.rows.length,
                  k: excludedCount,
                })}
              </div>
              {filterPresets.length > 0 && (
                <div
                  className="evs-cw-filter-presets"
                  data-testid="evs-cw-filter-presets"
                >
                  <span className="evs-cw-filter-presets-label">
                    {L.cwFilterPresetsLabel}
                  </span>
                  {filterPresets.map((p) => (
                    <span key={p.id} className="evs-cw-filter-preset-item">
                      <button
                        type="button"
                        className="evs-cw-filter-preset-pill"
                        onClick={() => setCalibFilter(presetToCalibFilter(p, L.noneLabel))}
                        data-testid="evs-cw-filter-preset-pill"
                      >
                        {p.name}
                        <span className="evs-cw-filter-preset-tag">
                          {p.isShared ? L.cwFilterPresetShared : L.cwFilterPresetMine}
                        </span>
                      </button>
                      {onDeleteFilterPreset && p.canDelete && (
                        <button
                          type="button"
                          className="evs-cw-filter-preset-del"
                          aria-label={`${L.cwFilterPresetDelete}: ${p.name}`}
                          title={L.cwFilterPresetDelete}
                          onClick={() => onDeleteFilterPreset(p.id)}
                          data-testid="evs-cw-filter-preset-delete"
                        >
                          <CloseGlyph size={12} />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              )}
              <div className="evs-cw-filter-body">
                <div>
                  <div className="evs-cw-filter-sec-head">
                    <span className="evs-cw-filter-sec-title">
                      {L.cwFilterInclude}
                    </span>
                    <div className="evs-cw-filter-op">
                      <span className="evs-cw-filter-op-label">
                        {L.cwFilterFieldOp}
                      </span>
                      {/* 하나만 고르는 두 값 — 공용 세그먼트 버튼 (PW-1891) */}
                      <SegmentedControl
                        items={['AND', 'OR'].map((op) => ({ value: op, label: op, testId: `evs-cw-filter-op-${op}` }))}
                        value={calibFilter.includeOp}
                        onChange={(op) =>
                          setCalibFilter((prev) => ({
                            ...prev,
                            includeOp: op,
                          }))
                        }
                        ariaLabel={L.cwFilterFieldOp}
                      />
                    </div>
                  </div>
                  {palette('includeConds', 'accent')}
                  {/* §4.2 6·7번 — 입사일·최종 승급일 범위. 포함 조건의 한 항목이라 필드 간 조합(AND/OR)을 따른다. */}
                  <div className="evs-cw-filter-field" data-testid="evs-cw-filter-ranges">
                    <div className="evs-cw-filter-field-label">{L.cwFilterRangeTitle}</div>
                    {CALIB_RANGE_FIELDS.map((key) => {
                      const r = calibFilter.ranges?.[key] || {};
                      const label =
                        key === 'hireDate' ? L.cwFilterRangeHireDate : L.cwFilterRangePromotedAt;
                      return (
                        <div key={key} className="evs-cw-filter-range">
                          <span className="evs-cw-filter-range-label">{label}</span>
                          <DateInput
                            className="evs-cw-create-input evs-cw-filter-range-input"
                            value={r.from || ''}
                            max={r.to || undefined}
                            onChange={(v) => setRange(key, 'from', v)}
                            aria-label={`${label} ${L.cwFilterRangeFrom}`}
                            data-testid={`evs-cw-filter-range-${key}-from`}
                          />
                          <span aria-hidden>{rangeMark()}</span>
                          <DateInput
                            className="evs-cw-create-input evs-cw-filter-range-input"
                            value={r.to || ''}
                            min={r.from || undefined}
                            onChange={(v) => setRange(key, 'to', v)}
                            aria-label={`${label} ${L.cwFilterRangeTo}`}
                            data-testid={`evs-cw-filter-range-${key}-to`}
                          />
                        </div>
                      );
                    })}
                  </div>
                </div>
                <div className="evs-cw-filter-sec-exclude">
                  <span className="evs-cw-filter-sec-title">
                    {L.cwFilterExclude}{' '}
                    <span className="evs-cw-filter-sec-hint">
                      · {L.cwFilterExcludeHint}
                    </span>
                  </span>
                  {palette('excludeConds', 'red')}
                </div>
              </div>
              {/* §6.3 특정 개인 수동 제외 — 대상자 칩을 누르면 빠지고(취소선), 다시 누르면 돌아온다. */}
              <div className="evs-cw-filter-excluded" data-testid="evs-cw-filter-members">
                <span className="evs-cw-filter-sec-title">
                  {L.cwFilterMembersTitle}
                  {calibFilter.excludeIds?.length > 0 &&
                    ` · ${L.cwExcludedTitle} ${calibFilter.excludeIds.length}`}{' '}
                  <span className="evs-cw-filter-sec-hint">· {L.cwFilterMembersHint}</span>
                </span>
                <ChipPicker
                  items={calibTable.rows}
                  keyOf={(r) => r.memberId}
                  textOf={(r) => r.name}
                  isOn={(r) => !!calibFilter.excludeIds?.includes(r.memberId)}
                  onToggle={(r) => toggleMember(r.memberId)}
                  onClear={() => setCalibFilter((fs) => ({ ...fs, excludeIds: [] }))}
                  tone="red"
                  people
                  listClassName="evs-cw-filter-excluded-list evs-cw-filter-members-list"
                  searchLabel={L.cwFilterMembersTitle}
                  L={L}
                  renderChip={(r, off) => (
                    <button
                      type="button"
                      className={`evs-cw-chip evs-cw-member-chip${off ? ' is-excluded' : ''}`}
                      aria-pressed={off}
                      title={off ? L.cwExcludedRemove : L.cwExcludeMember}
                      onClick={() => toggleMember(r.memberId)}
                      data-testid="evs-cw-filter-member-chip"
                    >
                      {r.name}
                    </button>
                  )}
                />
              </div>
              {/* PW-1053 — 저장이 받아들여지는 사람에게만 그린다(호출부가 핸들러를 넘기는 사람).
                  이름은 저장이 «성공한 뒤에» 비운다 — 실패하면 적은 이름이 남는다(PW-966 과 같은 틀). */}
              {onSaveFilterPreset && (
              <div className="evs-cw-filter-save">
                <input
                  className="evs-cw-create-input evs-cw-filter-save-name"
                  placeholder={L.cwFilterPresetNamePlaceholder}
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  data-testid="evs-cw-filter-preset-name"
                />
                {canSharePreset && (
                <Checkbox
                  checked={presetShared}
                  onChange={(e) => setPresetShared(e.target.checked)}
                  label={L.cwFilterPresetShareLabel}
                  data-testid="evs-cw-filter-preset-shared"
                />
                )}
                <button
                  type="button"
                  className="evc-btn is-ghost"
                  disabled={!presetName.trim() || presetSaving}
                  onClick={() => {
                    setPresetSaving(true);
                    Promise.resolve(
                      onSaveFilterPreset(
                        presetName.trim(),
                        {
                          includeConds: calibFilter.includeConds,
                          includeOp: calibFilter.includeOp,
                          excludeConds: calibFilter.excludeConds,
                          excludeIds: calibFilter.excludeIds,
                          ranges: calibFilter.ranges ?? {},
                        },
                        canSharePreset && presetShared,
                      ),
                    ).then(
                      () => {
                        setPresetSaving(false);
                        setPresetName('');
                        setPresetShared(false);
                      },
                      () => setPresetSaving(false),
                    );
                  }}
                  data-testid="evs-cw-filter-preset-save"
                >
                  {L.cwFilterPresetSave}
                </button>
              </div>
              )}
            </div>
          </ModalShell>
        );
      })()}

      {/* R1(v0.3) 캘리브레이션 위원회 생성 모달 */}
      {showCreate && (
        <ModalShell
          title={committeeManage ? L.cwManageTitle : L.cwCreateTitle}
          titleAside={committeeManage ? (
            /* PW-3743 · summary §10.G.2-D — 창 머리 배지: 인사 담당자 · 예정은 «시작 전 편집», 그 밖의 인사 담당자는 «조회 전용» */
            hrEdit ? (
              <StatusBadge className="evc-status-badge tone-info" data-testid="evs-cw-manage-badge" style={MANAGE_BADGE_STYLE}>{L.cwManageBadgeHrEdit}</StatusBadge>
            ) : manageSession && manageSession.myRole == null ? (
              <StatusBadge className="evc-status-badge tone-neutral" data-testid="evs-cw-manage-badge" style={MANAGE_BADGE_STYLE}>{L.cwManageBadgeHrView}</StatusBadge>
            ) : null
          ) : (
            <span data-testid="evs-cw-create-desc-info"><FieldInfo description={L.cwCreateDesc} /></span>
          )}
          description={
            committeeManage
              ? committeeReadOnly
                ? /* PW-3743 · §10.G.2-D — 조회 전용은 칸 없이 창 머리 줄(제목 · 개최일 · 대상자 N명)만 */
                  manageHeadLine || undefined
                : L.cwManageDesc
              : undefined
          }
          titleId="evs-cw-create-title"
          closeLabel={L.cwClose}
          onClose={closeCreateModal}
          busy={committeeSaving}
          zIndex={1000}
          className="evc-shell is-wide"
          overlayTestId="evs-cw-create-modal"
          footer={
            <>
              {/* PW-3743 — 인사 담당자 · 예정만: 위원회 지우기. 사이클의 마지막 위원회는 지울 수 없다(서버도 막는다). */}
              {(hrEdit || pendingHrEdit) && (
                <CalibSessionDeleteButton
                  L={L}
                  last={calibSessions.length <= 1}
                  disabled={committeeSaving || deleteBusy || pendingHrEdit}
                  onClick={() => setDeleteAsk(true)}
                />
              )}
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-secondary"
                onClick={closeCreateModal}
                data-testid="evs-cw-committee-cancel"
              >
                {/* PW-3743 — 조회 전용(위원 · 시작 뒤 인사 담당자)은 고칠 것이 없어 «닫기» 하나만(summary §10.G.2-D «편집 컨트롤 비노출») */}
                {committeeReadOnly && !pendingEditor ? L.cwClose : L.cwCreateCancel}
              </button>
              {committeeReadOnly && !pendingEditor ? null : committeeManage ? (
                <button
                  type="button"
                  className="tl-group-modal-btn tl-group-modal-btn-primary"
                  data-testid="evs-cw-committee-submit"
                  disabled={
                    committeeReadOnly ||
                    committeeSaving ||
                    createCommittee.length === 0 ||
                    (hrEdit ? infoInvalid || !committeeDirty : !committeeDirty && !dateDirty) ||
                    // PW-134 — 위원장을 빼는데 이어받을 사람이 정해지지 않았으면
                    // 저장 자체를 막는다. 서버도 400 으로 막지만, 여기서 막아야
                    // "저장을 눌렀는데 에러" 대신 "고르면 저장" 이 된다.
                    (chairDropped && !chairTransferTo)
                  }
                  onClick={() => {
                    if (removedMembers.length > 0 && !removeConfirming) {
                      setRemoveConfirming(true);
                      return;
                    }
                    setCommitteeError('');
                    setCommitteeSaving(true);
                    // PW-3743 — 인사 담당자 · 예정: 위원장 엔드포인트가 아니라 «세션 통째 고치기»로 저장한다(첫 사람 = 위원장).
                    const chairNext = chairTransferTo || (createCommittee.includes(chairUserId) ? chairUserId : createCommittee[0]);
                    // 성공했을 때만 닫는다 — 실패하면 사용자가 고른 명단이 그대로
                    // 남아 있어야 다시 시도할 수 있다.
                    Promise.resolve(
                      hrEdit
                        ? onSaveSessionConfig?.(
                            sessionCommittee.sessionId,
                            sessionConfigOf([chairNext, ...createCommittee.filter((u) => u !== chairNext)]),
                          )
                        : onSaveCommittee?.(createCommittee, {
                        transferChairTo: chairTransferTo || undefined,
                        // PW-1611 — 바뀐 때만 싣는다. '' 는 «날짜 미정»으로 되돌린다는 뜻이라 null.
                        ...(dateDirty ? { scheduledDate: createDate || null } : {}),
                      }),
                    ).then(
                      inThisWindow(() => closeCreateModal()),
                      inThisWindow((err) => {
                        setCommitteeSaving(false);
                        setCommitteeError(failureText(err, L.cwManageSaveFailed));
                      }),
                    );
                  }}
                >
                  {removeConfirming && removedMembers.length > 0
                    ? L.cwManageRemoveConfirmSubmit
                    : L.cwManageSubmit}
                </button>
              ) : (
                <button
                  type="button"
                  className="tl-group-modal-btn tl-group-modal-btn-primary"
                  data-testid="evs-cw-create-submit"
                  /* PW-444 — 대상 0명이면 서버가 400 으로 끊는다. 여기서 같은 것을
                     보지 않으면 「생성」을 눌러야 실패를 알게 된다. */
                  disabled={
                    committeeSaving ||
                    !createName.trim() ||
                    createCommittee.length === 0 ||
                    !!peopleState ||
                    (scopeRoster.length > 0 && createRoster.length === 0)
                  }
                  onClick={() => {
                    const scope = {};
                    if (createDepts.length > 0) scope.departments = createDepts;
                    // PW-1687 — 칩 값은 직급(jobLevel)이다. 옛 `levels`(직책)에 넣지 않는다.
                    if (createLevels.length > 0) scope.jobLevels = createLevels;
                    setCommitteeError('');
                    setCommitteeSaving(true);
                    // PW-966 — 만들어진 «뒤에» 닫는다. 예전에는 누르자마자 닫아서, 실패하면
                    // 이름·대상·위원 입력이 다 사라지고 거절 사유도 안 보였다.
                    Promise.resolve(onCreateSession?.({
                      name: createName.trim(),
                      scope,
                      scheduledDate: createDate || null,
                      adjustmentMode: createMode,
                      // PW-444 — 명단에서 손으로 더하고 뺀 결과. 서버 유효 대상 계산식
                      // (조건 매칭 ∪ 추가) − 제외 의 두 항이다.
                      addedMemberIds: createAdded,
                      excludedMemberIds: createExcluded,
                      committee: createCommittee.map((userId, i) => ({
                        userId,
                        role: i === 0 ? 'chair' : 'member',
                      })),
                    })).then(
                      inThisWindow(() => closeCreateModal()),
                      inThisWindow((err) => {
                        setCommitteeSaving(false);
                        setCommitteeError(failureText(err, L.cwCreateFailed));
                      }),
                    );
                  }}
                >
                  {L.cwCreateSubmit}
                </button>
              )}
            </>
          }
        >
          <div className="evc-shell-body">
            {/* PW-3743 · summary §10.G.2-D — 인사 담당자 · 예정이면 명단 위 «세션 정보» 칸(만들기 창과 같은 제목 · 개최일 · 대상 · 조정 방식). */}
            <CalibSessionInfoBox L={L} on={hrEdit}>
            {(!committeeManage || hrEdit) && (
              <>
                <label className="evs-cw-create-lbl" htmlFor="evs-cw-create-name">{L.cwCreateNameLabel}</label>
                <input
                  id="evs-cw-create-name"
                  className="evs-cw-create-input"
                  data-testid="evs-cw-create-name"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  placeholder={L.cwCreateNamePlaceholder}
                />
              </>
            )}

            {/* PW-3743 — 조회 전용은 개최일을 칸이 아니라 창 머리 줄에 싣는다 */}
            {!committeeReadOnly && (
              <>
                <label className="evs-cw-create-lbl" htmlFor="evs-cw-create-date">
                  {L.cwCreateDateLabel}
                  <span data-testid="evs-cw-create-date-info"><FieldInfo description={L.cwCreateDateHint} /></span>
                </label>
                <DateInput
                  id="evs-cw-create-date"
                  className="evs-cw-create-input"
                  value={createDate}
                  onChange={setCreateDate}
                  data-testid="evs-cw-create-date"
                />
              </>
            )}

            {(!committeeManage || hrEdit) && (
            <div className="evs-cw-create-section">
              <div className="evs-cw-create-lbl">
                {L.cwCreateTargetLabel}
                <span data-testid="evs-cw-create-target-info"><FieldInfo description={L.cwCreateTargetHint} /></span>
              </div>
              {peoplePending ?? (<>
              {sessionDeptOptions.length === 0 ? (
                <div className="evs-cw-create-muted">{L.cwCreateNoDept}</div>
              ) : (
                <ChipPicker
                  items={sessionDeptOptions}
                  isOn={(d) => createDepts.includes(d)}
                  onToggle={(d) =>
                    setCreateDepts((prev) => (prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d]))
                  }
                  onClear={() => setCreateDepts([])}
                  pickName={L.cwPickOrgName}
                  listClassName="evs-cw-create-chips"
                  searchLabel={L.cwCreateTargetLabel}
                  L={L}
                  testId="evs-cw-create-depts"
                  renderChip={(d, on) => (
                    <button
                      type="button"
                      className={`evs-cw-chip${on ? ' is-on tone-accent' : ''}`}
                      onClick={() =>
                        setCreateDepts((prev) =>
                          prev.includes(d)
                            ? prev.filter((x) => x !== d)
                            : [...prev, d],
                        )
                      }
                    >
                      {on ? '✓ ' : ''}
                      {d}
                    </button>
                  )}
                />
              )}
              {sessionLevelOptions.length > 0 && (
                <>
                  <div className="evs-cw-create-lbl">
                    {L.cwCreateLevelLabel}
                    <span data-testid="evs-cw-create-level-info"><FieldInfo description={L.cwCreateLevelHint} /></span>
                  </div>
                  <ChipPicker
                    items={sessionLevelOptions}
                    isOn={(lv) => createLevels.includes(lv)}
                    onToggle={(lv) =>
                      setCreateLevels((prev) => (prev.includes(lv) ? prev.filter((x) => x !== lv) : [...prev, lv]))
                    }
                    onClear={() => setCreateLevels([])}
                    listClassName="evs-cw-create-chips"
                    searchLabel={L.cwCreateLevelLabel}
                    L={L}
                    testId="evs-cw-create-levels"
                    renderChip={(lv, on) => (
                      <button
                        type="button"
                        className={`evs-cw-chip${on ? ' is-on tone-accent' : ''}`}
                        onClick={() =>
                          setCreateLevels((prev) =>
                            prev.includes(lv)
                              ? prev.filter((x) => x !== lv)
                              : [...prev, lv],
                          )
                        }
                      >
                        {on ? '✓ ' : ''}
                        {lv}
                      </button>
                    )}
                  />
                </>
              )}
              {scopeRoster.length > 0 && (
                <div className="evs-cw-roster">
                  <div
                    className="evs-cw-create-preview"
                    data-testid="evs-cw-create-preview"
                  >
                    {fmt(L.cwCreatePreview, { n: createRoster.length })}
                    {createRosterQuery && (
                      <span className="evs-cw-roster-sub">
                        {fmt(L.cwCreateRosterFound, {
                          n: visibleCreateRoster.length,
                        })}
                      </span>
                    )}
                  </div>

                  {/* 개별 추가 — 조직·직급으로는 안 걸리는 사람을 이름으로 더한다 */}
                  <div className="evs-cw-roster-add">
                    <input
                      className="evs-cw-create-input"
                      value={createAddSearch}
                      onChange={(e) => setCreateAddSearch(e.target.value)}
                      placeholder={L.cwCreateAddSearch}
                      aria-label={L.cwCreateAddSearch}
                      data-testid="evs-cw-roster-add-search"
                    />
                    {createAddResults.length > 0 && (
                      <div
                        className="evs-cw-roster-add-results"
                        data-testid="evs-cw-roster-add-results"
                      >
                        {createAddResults.map((m) => (
                          <button
                            type="button"
                            key={m.memberId}
                            className="evs-cw-roster-add-row"
                            onClick={() => addToCreateRoster(m)}
                            data-testid={`evs-cw-roster-add-${m.memberId}`}
                          >
                            <span className="evs-cw-roster-name">
                              {m.name || m.memberId}
                            </span>
                            <span className="evs-cw-roster-meta">
                              {[m.deptLabel ?? m.dept, m.level].filter(Boolean).join(' · ')}
                            </span>
                            <span className="evs-cw-roster-cta">
                              {L.cwCreateAddCta}
                            </span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* 명단 검색 — 명단이 길 때만. 뺄 사람을 눈으로 찾을 수 없다 */}
                  {createRoster.length > 5 && (
                    <input
                      className="evs-cw-create-input"
                      value={createRosterSearch}
                      onChange={(e) => setCreateRosterSearch(e.target.value)}
                      placeholder={L.cwCreateRosterSearch}
                      aria-label={L.cwCreateRosterSearch}
                      data-testid="evs-cw-roster-search"
                    />
                  )}

                  {createRoster.length === 0 ? (
                    <div
                      className="evs-cw-create-muted"
                      data-testid="evs-cw-roster-empty"
                    >
                      {L.cwCreateRosterEmpty}
                    </div>
                  ) : visibleCreateRoster.length === 0 ? (
                    <div
                      className="evs-cw-create-muted"
                      data-testid="evs-cw-roster-search-empty"
                    >
                      {fmt(L.cwCreateRosterSearchEmpty, {
                        n: createRoster.length,
                      })}
                    </div>
                  ) : (
                    <ul className="evs-cw-roster-list">
                      {visibleCreateRoster.map((m, i) => (
                        <li
                          key={m.memberId}
                          className="evs-cw-roster-row"
                          data-testid="evs-cw-roster-row"
                        >
                          <span className="evs-cw-roster-num">{i + 1}</span>
                          <span className="evs-cw-roster-name">
                            {m.name || m.memberId}
                          </span>
                          <span className="evs-cw-roster-meta">
                            {[m.deptLabel ?? m.dept, m.level].filter(Boolean).join(' · ')}
                          </span>
                          {createAddedSet.has(m.memberId) && (
                            <StatusBadge className="evs-cw-roster-tag">
                              {L.cwCreateAddedTag}
                            </StatusBadge>
                          )}
                          {/* PW-3362 · §3.3 «이해상충 표시» — 위원으로 고른 대상자는 명단에 남고 경고 딱지를 단다. */}
                          {createCommitteeSet.has(m.memberId) && (
                            <StatusBadge className="evs-cw-roster-tag is-conflict" data-testid="evs-cw-create-roster-conflict">
                              {L.cwConflict}
                            </StatusBadge>
                          )}
                          <button
                            type="button"
                            className="evs-cw-roster-x"
                            onClick={() => excludeFromCreateRoster(m)}
                            aria-label={`${m.name || m.memberId} ${L.cwCreateExclude}`}
                            data-testid={`evs-cw-roster-remove-${m.memberId}`}
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* 제외한 사람은 계속 보여 준다 — 조용히 사라지면 실수로 뺀 사람을
                      다시 찾을 방법이 없다(정책 §7.A-1 누락 인원 트래킹). */}
                  {createExcludedMembers.length > 0 && (
                    <div
                      className="evs-cw-roster-excluded"
                      data-testid="evs-cw-roster-excluded"
                    >
                      <div className="evs-cw-roster-excluded-head">
                        {fmt(L.cwCreateExcludedCount, {
                          n: createExcludedMembers.length,
                        })}
                      </div>
                      {/* 두 줄까지만 보이고 「더 보기 +N」(PW-2570) — 열어서 되돌릴 수 있어야 한다 */}
                      <ChipFold
                        className="evs-cw-roster-excluded-chips"
                        testId="evs-cw-roster-excluded-chips"
                        items={createExcludedMembers}
                        getKey={(m) => m.memberId}
                        moreLabel={(n) => fmt(L.cwCreateExcludedMore, { n })}
                        lessLabel={L.cwCreateExcludedLess}
                        renderItem={(m) => (
                          <StatusBadge
                            key={m.memberId}
                            className="evs-cw-roster-excluded-chip">
                            {m.name || m.memberId}
                            <button
                              type="button"
                              className="evs-cw-roster-restore"
                              onClick={() => restoreToCreateRoster(m.memberId)}
                              aria-label={`${m.name || m.memberId} ${L.cwCreateRestore}`}
                              data-testid={`evs-cw-roster-restore-${m.memberId}`}
                            >
                              <RefreshIcon size={12} />
                            </button>
                          </StatusBadge>
                        )}
                      />
                    </div>
                  )}
                </div>
              )}
              </>)}
            </div>
            )}

            {/* PW-3691 §10.G.2-D — 위원 관리 창: 명단 위 «조정 방식». 위원장 · 확정 전만 고치고(바로 저장) 그 밖에는 글로만. */}
            {/* 값 · 고칠 수 있나는 창이 가리키는 세션의 위원회 응답으로 본다 — 세션 목록 «위원 관리»로 열면 표는 다른 세션이다.
                위원장(canManage)이 확정 전에만 고친다. 위원회를 아직 못 읽었으면 칸을 그리지 않는다. */}
            {hrEdit && (
              <>
                <CalibAdjustmentModeField
                  L={L}
                  name="calib-adjustment-mode-info"
                  testId="evs-cw-info-mode"
                  value={createMode}
                  onChange={(m) => { setCreateMode(m); setInfoState(''); }}
                />
                <CalibSessionInfoSave
                  L={L}
                  state={infoState}
                  failText={infoFailText}
                  pending={infoSaving}
                  disabled={infoInvalid || committeeSaving}
                  onSave={saveSessionInfo}
                />
              </>
            )}
            </CalibSessionInfoBox>
            {committeeManage && !hrEdit && sessionCommittee && (
              <CalibAdjustmentModeField
                L={L}
                name="calib-adjustment-mode-manage"
                testId="evs-cw-manage-mode"
                value={sessionCommittee.adjustmentMode}
                readOnly={!sessionCommittee.canManage || sessionCommittee.locked || !onChangeAdjustmentMode}
                pending={adjustmentModePending}
                onChange={(m) => onChangeAdjustmentMode?.(m)}
              />
            )}
            <div className="evs-cw-create-section">
              <div className="evs-cw-create-lbl">
                {committeeManage ? L.cwManageListLabel : L.cwCreateCommitteeLabel}
                {!committeeManage && (
                  <span data-testid="evs-cw-create-committee-info"><FieldInfo description={L.cwCreateCommitteeHint} /></span>
                )}
              </div>
              {committeeManage && !sessionCommittee ? (
                committeeLoadFailed ? (
                  <div className="evx-notice is-warn" role="alert" data-testid="evs-cw-committee-load-failed">
                    <span>{L.cwManageLoadFailed}</span>
                    <Button variant="secondary" size="sm" onClick={() => onOpenCommittee?.(manageSid ?? undefined)} data-testid="evs-cw-committee-load-retry">
                      {L.cwManageRetry}
                    </Button>
                  </div>
                ) : (
                  <SkeletonList count={3} height={40} data-testid="evs-cw-committee-loading" />
                )
              ) : committeeCandidates.length === 0 && !committeeReadOnly ? (
                <div className="evs-cw-create-muted">{L.cwCreateNoCommittee}</div>
              ) : (
                <>
                {canAutoAssign && (
                  <div className="evs-cw-auto-assign" data-testid="evs-cw-auto-assign-row">
                    <button
                      type="button"
                      className="evc-btn is-ghost evs-cw-auto-assign-btn"
                      disabled={committeeReadOnly || autoCommitteeIds.length === 0}
                      onClick={() =>
                        setCreateCommittee((prev) => [...prev, ...autoCommitteeIds.filter((id) => !prev.includes(id))])
                      }
                      data-testid="evs-cw-auto-assign"
                    >
                      <ZapIcon size={12} /> {fmt(L.cwAutoAssign, { n: autoCommitteeIds.length })}
                    </button>
                    <span data-testid="evs-cw-auto-assign-hint">
                      <FieldInfo
                        description={
                          autoCommitteeAll.length === 0
                            ? L.cwAutoAssignNone
                            : autoCommitteeIds.length === 0
                              ? L.cwAutoAssignDone
                              : L.cwAutoAssignHint
                        }
                      />
                    </span>
                  </div>
                )}
                {/* PW-3886 — 선택 요약: 자동 지정 바로 아래 · 검색칸과 후보 목록 위(summary §10.G.2-C «선택 요약»).
                    후보 목록만 스크롤되므로 이 줄은 움직이지 않는다. 위원 관리 창은 서버 위원장이라 두지 않는다. */}
                {!committeeManage && !committeeReadOnly && (
                  <CommitteePickSummary
                    testId="evs-cw-committee-summary"
                    items={createCommittee.map((id) => {
                      const c = committeeCandidates.find((x) => x.id === id);
                      return { id, name: c?.name ?? id, kind: c?.kind };
                    })}
                    hiddenCount={committeeOutsideSearchCount}
                    onRemove={(id) => setCreateCommittee((prev) => prev.filter((x) => x !== id))}
                    labels={{
                      count: (n) => fmt(L.cwCommitteePickCount, { count: n }),
                      empty: L.cwCommitteePickEmpty,
                      hidden: (n) => fmt(L.cwCommitteePickHidden, { count: n }),
                      chair: L.cwChair,
                      kindLead: L.cwKindLead,
                      kindMember: L.cwKindSeniorIc,
                      remove: (name) => fmt(L.cwCommitteePickRemove, { name }),
                      more: (n) => fmt(L.cwCreateExcludedMore, { n }),
                      less: L.cwCreateExcludedLess,
                    }}
                  />
                )}
                {/* PW-3743 — 조회 전용은 지금 위원 명단만 보인다(후보 검색 · 체크 줄 없음, summary §10.G.2-D) */}
                {!committeeReadOnly && (
                <input
                  className="evs-cw-create-input evs-cw-create-search"
                  value={committeeSearch}
                  onChange={(e) => setCommitteeSearch(e.target.value)}
                  placeholder={L.cwCreateCommitteeSearch}
                  aria-label={L.cwCreateCommitteeSearch}
                  data-testid="evs-cw-committee-search"
                />
                )}
                {committeeManage && !committeeReadOnly && committeeOutsideSearchCount > 0 && (
                  <div
                    className="evs-cw-create-muted"
                    data-testid="evs-cw-committee-outside-search"
                  >
                    {fmt(L.cwCommitteeOutsideSearch, { count: committeeOutsideSearchCount })}
                  </div>
                )}
                {listedCommitteeCandidates.length === 0 && !committeeListOpenEnded ? (
                  <div
                    className="evs-cw-create-muted"
                    data-testid="evs-cw-committee-search-empty"
                  >
                    {L.cwCreateCommitteeSearchEmpty}
                  </div>
                ) : (
                <div className={`evs-cw-create-candidates${committeeManage ? '' : ' is-create'}`}>
                  {listedCommitteeCandidates.map((c) => {
                    const idx = createCommittee.indexOf(c.id);
                    const on = idx >= 0;
                    const member = committeeManage ? committeeMemberOf.get(c.id) : null;
                    /* §10.G.2-D 마지막 1인 — 체크를 풀 수 없다. 툴팁이 뜨도록 disabled 대신 aria-disabled. */
                    const lastOne = committeeManage && on && createCommittee.length === 1;
                    // 조회 전용 줄은 누를 것이 아니라 글이다 — 버튼 · 체크 표시 없이 같은 줄 모양.
                    const RowTag = committeeReadOnly ? 'div' : 'button';
                    // 글 줄은 손가락 커서를 쓰지 않는다(.evs-cw-candidate 는 버튼 줄 기준 cursor: pointer).
                    const rowAct = committeeReadOnly ? { style: { cursor: 'default' } } : {
                      type: 'button',
                      // disabled 칸이 있어야 Tooltip 이 줄을 감싼다(마지막 1인 말풍선 · is-block 폭).
                      disabled: false,
                      'aria-disabled': lastOne || undefined,
                      onClick: () => {
                        if (lastOne) return;
                        setRemoveConfirming(false);
                        setCreateCommittee((prev) =>
                          prev.includes(c.id)
                            ? prev.filter((x) => x !== c.id)
                            : [...prev, c.id],
                        );
                      },
                    };
                    const row = (
                      <RowTag
                        key={c.id}
                        className={`evs-cw-candidate${on && !committeeReadOnly ? ' is-on' : ''}`}
                        data-testid="evs-cw-candidate"
                        {...rowAct}
                      >
                        {!committeeReadOnly && (
                        <span
                          className={`evc-member-check${on ? ' is-on' : ''}`}
                          data-testid={`evs-cw-candidate-check-${c.id}`}
                        />
                        )}
                        <span className="evs-cw-candidate-name">{c.name}</span>
                        {/* PW-2029 — 캘리브레이션 마감 전에 떠나는 사람은 서버가 후보에서 뺐다. 남은 사람에 «퇴사 예정 D-N». */}
                        <RetiringTag label={c.retiringLabel} testId={`evs-cw-candidate-retiring-${c.id}`} />
                        {c.kind ? (
                          <span className="evs-cw-candidate-kind">
                            {c.kind === 'lead' ? L.cwKindLead : L.cwKindSeniorIc}
                          </span>
                        ) : null}
                        {c.dept ? (
                          <span className="evs-cw-candidate-dept">{c.dept}</span>
                        ) : null}
                        {committeeManage && adjustmentOf.get(c.id) > 0 ? (
                          <span className="evs-cw-candidate-dept">
                            {fmt(L.cwManageAdjustCount, {
                              n: adjustmentOf.get(c.id),
                            })}
                          </span>
                        ) : null}
                        {/* 관리 모드에서는 서버가 준 위원장이 정본이다. 생성 모드에서는
                            아직 세션이 없으니 "먼저 고른 사람" 규칙이 그대로 맞다. */}
                        {(committeeManage
                          ? c.id === chairUserId
                          : on && idx === 0) ? (
                          <span className="evs-cw-candidate-chair">{L.cwChair}</span>
                        ) : member ? (
                          <span className="evs-cw-candidate-dept">{L.cwRoleMember}</span>
                        ) : null}
                        {member && (member.jobRank || member.jobLevel) ? (
                          <span className="evs-cw-candidate-dept" data-testid="evs-cw-member-rank">
                            {[member.jobRank, member.jobLevel].filter(Boolean).join(' · ')}
                          </span>
                        ) : null}
                        {member?.addedAt ? (
                          <span className="evs-cw-candidate-dept" data-testid="evs-cw-member-joined">
                            {fmt(L.cwJoinedAt, { date: fmtDate(member.addedAt) })}
                          </span>
                        ) : null}
                        {member?.isTarget ? (
                          <span className="evs-cw-candidate-conflict" data-testid="evs-cw-member-conflict">
                            <AlertIcon size={12} /> {L.cwConflict}
                          </span>
                        ) : null}
                      </RowTag>
                    );
                    return lastOne && !committeeReadOnly ? (
                      /* is-block — 두른 쪽이 줄 폭을 다 채워 다른 후보 줄과 폭이 같다. */
                      <Tooltip key={c.id} content={L.cwManageLastMember} className="is-block">
                        {row}
                      </Tooltip>
                    ) : (
                      row
                    );
                  })}
                  {committeeListOpenEnded && <PagedListEnd search={committeeListEnd} />}
                </div>
                )}
                </>
              )}
              {committeeManage && !committeeReadOnly && <div className="evs-cw-create-hint">{L.cwManageHint}</div>}
              {committeeManage && pastCommittee.length > 0 && (
                <div
                  className="evs-cw-create-hint"
                  data-testid="evs-cw-committee-past"
                >
                  {fmt(L.cwManagePastMembers, {
                    names: pastCommittee
                      .map((m) =>
                        fmt(L.cwManagePastMember, {
                          name: m.name,
                          n: m.adjustmentCount ?? 0,
                        }),
                      )
                      .join(', '),
                  })}
                </div>
              )}
              {committeeManage && committeeLocked && (
                <div
                  className="evs-cw-exclusion"
                  data-testid="evs-cw-committee-locked"
                >
                  {L.cwManageLocked}
                </div>
              )}
              {committeeManage &&
                !committeeLocked &&
                !hrEdit &&
                sessionCommittee?.canManage === false && (
                  <div
                    className="evs-cw-exclusion"
                    data-testid="evs-cw-committee-readonly"
                  >
                    {L.cwManageNoPermission}
                  </div>
                )}
              {committeeManage && droppedWithHistory.length > 0 && (
                <div
                  className="evs-cw-exclusion"
                  data-testid="evs-cw-committee-warn"
                >
                  {fmt(L.cwManageAdjustWarn, {
                    names: droppedWithHistory.map((m) => m.name).join(', '),
                  })}
                </div>
              )}
              {committeeManage && removeConfirming && removedMembers.length > 0 && (
                <div
                  ref={revealIfHidden}
                  className="evs-cw-exclusion"
                  role="alert"
                  data-testid="evs-cw-committee-remove-confirm"
                >
                  {removedMembers.map((m) => (
                    <div key={m.userId}>
                      {fmt(L.cwManageRemoveConfirm, { name: m.name, nameObj: withObjectParticle(m.name) })}
                    </div>
                  ))}
                </div>
              )}
              {/* 저장 실패 글은 같은 창의 «세션 정보 저장» 실패 줄(.evs-cw-info-error)과 같은 모양 — PW-3750 */}
              {committeeError && (
                <div
                  ref={revealIfHidden}
                  className="evs-cw-info-error"
                  role="alert"
                  data-testid="evs-cw-committee-error"
                >
                  {committeeError}
                </div>
              )}
              {/* PW-134 — 위원장이 자동 지정된 상태임을 숨기지 않는다. */}
              {committeeManage && sessionCommittee?.chairAutoAssigned && (
                <div
                  className="evs-cw-exclusion"
                  data-testid="evs-cw-committee-chair-auto"
                >
                  {fmt(L.cwManageChairAutoNamed, { name: chairNameOf(chairUserId) })}
                </div>
              )}
              {/* §3.4③ — 위원장이 제외 없이 위원장만 넘긴다. */}
              {showDirectTransfer && (
                <div
                  className="evs-cw-create-section evs-cw-chair-transfer"
                  data-testid="evs-cw-direct-transfer"
                >
                  <div className="evs-cw-create-lbl">
                    {L.cwDirectTransferLabel}
                  </div>
                  <Select
                    className="evs-cw-create-input"
                    data-testid="evs-cw-direct-transfer-select"
            searchable
                    aria-label={L.cwDirectTransferLabel}
                    value={directTransferTo}
                    disabled={committeeSaving}
                    onChange={(e) => {
                      setDirectTransferPick(e.target.value);
                      setDirectTransferConfirming(false);
                    }}
                  >
                    <option value="">{L.cwDirectTransferPlaceholder}</option>
                    {directTransferOptions.map((m) => (
                      <option key={m.userId} value={m.userId}>
                        {m.isTarget ? fmt(L.cwConflictOption, { name: m.name }) : m.name}
                      </option>
                    ))}
                  </Select>
                  {directTransferConfirming && directTransferTo ? (
                    <>
                      <div
                        className="evs-cw-create-hint"
                        data-testid="evs-cw-direct-transfer-confirm-text"
                      >
                        {fmt(hrEdit ? L.cwDirectTransferConfirmHr : L.cwDirectTransferConfirm, {
                          name: chairNameOf(directTransferTo),
                        })}
                      </div>
                      <div className="evs-cw-direct-transfer-actions">
                        <button
                          type="button"
                          className="tl-group-modal-btn tl-group-modal-btn-secondary"
                          data-testid="evs-cw-direct-transfer-cancel"
                          disabled={committeeSaving}
                          onClick={() => setDirectTransferConfirming(false)}
                        >
                          {L.cwDirectTransferCancel}
                        </button>
                        <button
                          type="button"
                          className="tl-group-modal-btn tl-group-modal-btn-primary"
                          data-testid="evs-cw-direct-transfer-confirm"
                          disabled={committeeSaving}
                          onClick={() => {
                            setCommitteeError('');
                            setCommitteeSaving(true);
                            // 성공했을 때만 닫는다 — 실패하면 고른 사람이 남아 다시 누를 수 있다.
                            // PW-3743 — 인사 담당자 · 예정: 위원장 넘기기 길(위원장만)이 아니라 세션 통째 고치기로(첫 사람 = 위원장).
                            Promise.resolve(
                              hrEdit
                                ? onSaveSessionConfig?.(
                                    sessionCommittee.sessionId,
                                    sessionConfigOf([
                                      directTransferTo,
                                      ...activeCommittee.map((m) => m.userId).filter((u) => u !== directTransferTo),
                                    ]),
                                  )
                                : onTransferChair(directTransferTo),
                            ).then(
                              inThisWindow(() => closeCreateModal()),
                              inThisWindow((err) => {
                                setCommitteeSaving(false);
                                setCommitteeError(
                                  failureText(err, L.cwDirectTransferFailed),
                                );
                              }),
                            );
                          }}
                        >
                          {L.cwDirectTransferConfirmSubmit}
                        </button>
                      </div>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="tl-group-modal-btn tl-group-modal-btn-secondary"
                      data-testid="evs-cw-direct-transfer-submit"
                      disabled={!directTransferTo || committeeSaving}
                      onClick={() => setDirectTransferConfirming(true)}
                    >
                      {L.cwDirectTransferSubmit}
                    </button>
                  )}
                </div>
              )}
              {/* PW-134 — 위원장을 뺄 때만 나타나는 이양 대상 선택. */}
              {chairDropped && (
                <div
                  className="evs-cw-create-section evs-cw-chair-transfer"
                  data-testid="evs-cw-chair-transfer"
                >
                  <div className="evs-cw-create-lbl">
                    {L.cwManageChairTransferLabel}
                  </div>
                  {chairTransferOptions.length === 0 ? (
                    <div
                      className="evs-cw-exclusion"
                      data-testid="evs-cw-chair-transfer-empty"
                    >
                      {L.cwManageChairTransferNone}
                    </div>
                  ) : (
                    <>
                      <Select
                        className="evs-cw-create-input"
                        data-testid="evs-cw-chair-transfer-select"
            searchable
                        aria-label={L.cwManageChairTransferLabel}
                        value={chairTransferTo}
                        disabled={committeeReadOnly}
                        onChange={(e) => setChairTransferTo(e.target.value)}
                      >
                        <option value="">
                          {L.cwManageChairTransferPlaceholder}
                        </option>
                        {chairTransferOptions.map((m) => (
                          <option key={m.userId} value={m.userId}>
                            {m.isTarget ? fmt(L.cwConflictOption, { name: m.name }) : m.name}
                          </option>
                        ))}
                      </Select>
                      <div className="evs-cw-create-hint">
                        {fmt(L.cwManageChairTransferHint, {
                          name: chairNameOf(chairUserId),
                        })}
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
            {/* PW-3691 §10.G.2-C — 만들기 창: ② 참여 위원 아래 «조정 방식»(기본 «위원장 단독»). */}
            {!committeeManage && (
              <CalibAdjustmentModeField
                L={L}
                name="calib-adjustment-mode-create"
                testId="evs-cw-create-mode"
                value={createMode}
                onChange={setCreateMode}
              />
            )}

          </div>
        </ModalShell>
      )}
      {/* PW-3743 — «이 위원회 삭제» 확인 창. 실패하면 창 안 빨간 줄로 알리고 위원회는 남는다. */}
      {deleteAsk && hrEdit && (
        <CalibSessionDeleteConfirm
          L={L}
          name={manageSession?.name ?? ''}
          busy={deleteBusy}
          onCancel={() => setDeleteAsk(false)}
          onConfirm={() => {
            setDeleteBusy(true);
            setCommitteeError('');
            setInfoState('');
            Promise.resolve(onDeleteSession?.(sessionCommittee.sessionId)).then(
              () => { setDeleteBusy(false); setDeleteAsk(false); closeCreateModal(); },
              (err) => { setDeleteBusy(false); setDeleteAsk(false); failInfo('deleteFailed', err, L.cwDeleteFailed); },
            );
          }}
        />
      )}

      {/* §4.A 미제출자 리마인드 모달 */}
      {showRemind && (
        <ModalShell
          title={L.remindTitle}
          description={
            <>
              {fmt(L.remindSubtitle, { pct: submitPct, n: unfinishedCount, m: pendingCount })}
              {cycle?.name && <> · {cycle.name}</>}
              {/* [PW-2692] 정책 §4.A.2.1 덧붙임 — N ≠ M 이면 왜 다른지 회색 한 줄 */}
              {unfinishedCount !== pendingCount && (
                <>
                  <br />
                  <span className="evs-remind-note" data-testid="evs-remind-diff-note">{L.remindDiffNote}</span>
                </>
              )}
            </>
          }
          titleId="evs-remind-title"
          closeLabel={L.remindClose}
          onClose={() => setShowRemind(false)}
          busy={remindBusy}
          zIndex={1000}
          className="evc-shell is-wide"
          overlayTestId="evs-remind-modal"
          closeTestId="evs-remind-close"
          footer={
            <>
              <button type="button" className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={() => setShowRemind(false)}>{L.remindClose}</button>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-primary"
                disabled={selected.size === 0 || remindBusy || !!nonSubmittersState}
                onClick={handleSend}
                data-testid="evs-remind-send"
              >
                {fmt(L.remindSend, { n: selected.size })}
              </button>
            </>
          }
        >
          <div className="evc-shell-body">
            {/* PW-1892 — 브라우저 기본 체크박스 대신 공용 체크박스(새 평가 사이클 마법사와 같은 모양). */}
            <div className="evs-remind-selectall">
              <Checkbox checked={allSelected} disabled={!!nonSubmittersState} onChange={toggleAll} label={L.remindSelectAll} data-testid="evs-remind-selectall" />
              <span className="evs-remind-counter">{fmt(L.remindSelectedOf, { sel: selected.size, total: selectableIds.length })}</span>
            </div>

            <div className="evs-remind-list">
              {nonSubmittersState ? (
                <SummaryListPending L={L} state={nonSubmittersState} onRetry={onNeedNonSubmitters} testId="evs-remind" />
              ) : nonSubmitters.map((n) => {
                const isSent = sent.has(n.memberId);
                const warn = recentlyReminded(n.lastRemindedAt);
                return (
                  <div className={`evs-remind-row${isSent ? ' is-sent' : ''}`} key={n.memberId} data-testid="evs-remind-row">
                    <Checkbox
                      checked={selected.has(n.memberId)}
                      disabled={isSent}
                      onChange={() => toggleOne(n.memberId)}
                      aria-label={n.name || n.memberId}
                      data-testid={`evs-remind-check-${n.memberId}`}
                    />
                    <span className="evs-remind-avatar" style={{ position: 'relative', background: n.color || 'var(--utility-blue-500)' }}>
                      {(n.name || '?').slice(0, 1)}
                      <AvatarPhoto photo={n.avatar} name={n.name} />
                    </span>
                    <div className="evs-remind-info">
                      <div className="evs-remind-name">{n.name || n.memberId}</div>
                      <div className="evs-remind-meta">
                        {n.leaderName
                          ? fmt(L.remindDeptLeader, { dept: n.dept, leader: n.leaderName })
                          : fmt(L.remindLeaderDept, { dept: n.dept })}
                        {' · '}
                        {/* [PW-1466] 한 사람이 여러 유형을 안 냈으면 모두 적는다(셀프 → 동료 → 하향 순). */}
                        <span className="evs-remind-pending">{fmt(L.remindPending, { type: (n.pendingTypes || [n.pendingType]).map(pendingTypeLabel).join(' · ') })}</span>
                        {n.dueDate && <> · {fmt(L.remindDue, { date: fmtDate(n.dueDate) })}</>}
                        {' · '}
                        {fmt(L.remindLast, { date: n.lastRemindedAt ? fmtDate(n.lastRemindedAt) : L.remindNone })}
                      </div>
                    </div>
                    <span className="evs-remind-status">
                      {isSent ? (
                        <span className="evs-remind-done">{L.remindSent}</span>
                      ) : warn ? (
                        <Tooltip content={L.remindReSendTip}>
                          <span className="evs-remind-warn">{L.remindReSendWarn}</span>
                        </Tooltip>
                      ) : null}
                    </span>
                  </div>
                );
              })}
            </div>

            {remindToast && (
              <div className="evs-remind-toast" data-testid="evs-remind-toast">
                {remindToast.skipped > 0
                  ? fmt(L.remindToastSkipped, { n: remindToast.sent, skipped: remindToast.skipped })
                  : fmt(L.remindToast, { n: remindToast.sent })}
                {remindToast.optedOut > 0
                  ? ` · ${fmt(L.remindToastOptedOut, { optedOut: remindToast.optedOut })}`
                  : null}
              </div>
            )}
            {remindBlocked && (
              <div
                className="evs-remind-toast is-error"
                role="alert"
                data-testid="evs-remind-blocked"
              >
                {L.remindOrgOffToast}
              </div>
            )}
            {remindError && (
              <div
                className="evs-remind-toast is-error"
                role="alert"
                data-testid="evs-remind-error"
              >
                {remindError}
              </div>
            )}

            <span className="evs-remind-note">{L.remindGuardNote}</span>
          </div>
        </ModalShell>
      )}
    </div>
  );
}

/** PW-3750 — 사이클 박스 목록(CalibCycleBoxes)이 세션 카드 문구를 같은 기본값으로 쓴다. */
export { DEFAULT_LABELS as CALIB_DEFAULT_LABELS };
