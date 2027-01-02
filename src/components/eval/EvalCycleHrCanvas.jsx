import { revealIfHidden } from '../shared/scrollToFocus.js';
import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import EvalShellHeadTools from './EvalShellHeadTools.jsx';
import Toast from '../shared/Toast.jsx';
import { appFailureText, isNotifiedFailure } from '../shared/notifiedFailure.js';
import DpStatusBadge from '../shared/StatusBadge.jsx';
import EvalCycleWizard from './EvalCycleWizard.jsx';
import EvalCycleListBoard from './EvalCycleListBoard.jsx';
// 앱 공용 확인 창·공용 창 틀. 평가 화면은 창을 따로 그리지 않는다(PW-832).
import AppConfirmModal from '../shared/ConfirmModal.jsx';
import AdvanceConfirmModal from './AdvanceConfirmModal.jsx';
import { EvalUpwardMissingItem } from './EvalUpwardMissing.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import Button from '../shared/Button.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { FieldError } from '../shared/FormField.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import EvalProgressBar from './EvalProgressBar.jsx';
import { cycleListTab } from './evalCycleListTab.js';
import { ChevronDownIcon, ChevronUpIcon, PauseIcon, PlayIcon } from './evalIcons.jsx';
import { CheckGlyph, PlusGlyph } from '../shared/lineIcons.jsx';
import { stampScheduleDateTime, stampScheduleInputLine } from './evalScheduleStamp.js';
import {
  countRemindersBeforePhaseStart,
  isPastScheduleEnd,
  isPastScheduleStart,
  phaseHasTemplate,
} from './evalSchedulePast.js';
import { freshOverlapPairs, getOverlapPairs, overlapIdsOf } from './evalScheduleOverlap.js';
import EvalScheduleOverlapAlert from './EvalScheduleOverlapAlert.jsx';
import { cyclePhaseName } from './evalLeaderRounds.js';
import ScheduleChangeConfirm from './ScheduleChangeConfirm.jsx';
import DateInput from '../shared/DateInput.jsx';
import TimeInput from '../shared/TimeInput.jsx';
import LoadingState from '../shared/LoadingState.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';
import { dayInText, sentenceDay, rangeMark, spanText } from '../shared/displayDay.js';

/**
 * 일정 수정 창의 날짜+시각 한 줄 (PW-793). 종전 `datetime-local` 칸은 영어 브라우저에서
 * `09/29/2026, 09:00 AM` 으로 보였다 — 표기를 브라우저 언어가 정해서 앱이 못 고친다.
 * 마법사 3단계와 같은 모양(날짜 칸 + 24시간 시각 칸)으로 바꾸고, 값은 종전 그대로
 * `YYYY-MM-DDTHH:MM` 한 덩어리로 주고받는다.
 */
const SCHED_DEFAULT_TIME = { start: '09:00', end: '18:00' };
function SchedDateTime({ value, field, min, onChange, dateLabel, timeLabel, testId, disabled = false, invalid = false }) {
  const v = String(value || '');
  const date = v.slice(0, 10);
  const time = v.length >= 16 ? v.slice(11, 16) : '';
  return (
    <span className="evc-sched-dt">
      <DateInput
        className="evc-input evc-date-btn"
        value={date}
        min={min}
        onChange={(d) => onChange(d ? `${d}T${time || SCHED_DEFAULT_TIME[field]}` : '')}
        aria-label={dateLabel}
        data-testid={testId}
        disabled={disabled || undefined}
        invalid={invalid || undefined}
      />
      <TimeInput
        className="evc-input evc-time-input"
        value={time}
        disabled={disabled || !date}
        onChange={(t) => onChange(`${date}T${t || SCHED_DEFAULT_TIME[field]}`)}
        aria-label={timeLabel}
        data-testid={`${testId}-time`}
      />
    </span>
  );
}

/**
 * EvalCycleHrCanvas — HR 성과평가 사이클 관리 화면(목록) 정본 컴포넌트.
 *
 * 순수 표현: cycles 데이터 + labels + 콜백을 받아 렌더. 데이터 패칭/서비스 호출은
 * 소비 측 책임. 콜백(onCreateCycle/onOpenCycle/onRevokeCycle/onDeleteCycle)은 async,
 * 실패 시 throw 하면 캔버스가 에러 토스트를 띄운다. 생성 모달·확인 모달·토스트는 캔버스 소유.
 *
 * 이번 슬라이스: 사이클 목록 + 최소 생성 모달 + 오픈/회수. 6-step 마법사·진행현황·
 * 캘리브레이션·리포트검수 탭은 후속 슬라이스에서 확장.
 */

/** PW-2683 사이클 목록 한 번에 보이는 수(시안 admin_cycles). */
const CYCLE_LIST_PAGE = 20;

const DEFAULT_LABELS = {
  title: '성과 평가',
  summary: '평가 사이클 {{count}}개',
  newCycle: '새 평가 사이클',
  /** PW-1461 · 정책 §4.1-A — 목록 머리 ghost 버튼. 새 위자드를 불러오기 목록이 열린 채로 연다. */
  loadSavedTemplate: '저장된 템플릿 불러오기',
  /** PW-1461 · 정책 §4.2 — 한 줄로 이어 적는다(제목 + 권유). */
  emptyTitle: '아직 평가 사이클이 없습니다.',
  emptySub: '첫 사이클을 만들어보세요.',
  /** PW-1461 · 정책 §4.1-A — 카드 단계 말풍선에 일정이 없을 때. */
  stepNoSchedule: '일정 없음',
  manage: '관리',
  viewResults: '결과 보기',
  open: '오픈',
  period: '기간',
  members: '대상 {{count}}명',
  pending: '조치 필요 {{count}}건',
  completion: '완료율',
  revokeAvailable: '회수 가능 · 남은 {{hours}}시간',
  revoke: '사이클 회수',
  emergencyStop: '비상 정지',
  // §5.7.1 일시 중단/재개 (회수·비상정지 대체)
  hold: '일시 중단',
  onHoldBanner: '이 사이클은 일시 중단되었습니다. 구성원의 작성·제출이 차단됩니다.',
  resume: '재개',
  // PW-1458 — 진행 현황의 [평가 일시 중단]과 같은 확인 창 (정책 §6.6 확인 다이얼로그)
  confirmHoldTitle: '평가를 일시 중단할까요?',
  confirmHoldBody: '‘{{name}}’의 제출이 재개할 때까지 막힙니다. 작성 중인 내용은 지워지지 않습니다.',
  listTabsAria: '사이클 상태',
  listTabAll: '전체',
  listTabActive: '진행 중',
  listTabDraft: '초안',
  listTabDone: '완료',
  listTabEmpty: '이 상태의 평가 사이클이 없습니다.',
  listSearchPlaceholder: '사이클 이름으로 찾기',
  listSearchEmpty: '찾는 이름의 평가 사이클이 없습니다.',
  listMore: '더 보기 · {{shown}}개 표시 중 · {{left}}개 남음',
  // PW-1458 — 실패 문구 (정책 §5.7.1 엣지케이스). 실패하면 상태는 그대로다.
  holdError: '일시 중단에 실패했습니다. 다시 시도해 주세요.',
  resumeError: '재개에 실패했습니다. 다시 시도해 주세요.',
  // PW-440 — 작성 중 초안 카드
  statusWritingDraft: '초안',
  draftResume: '이어서 작성',
  draftDelete: '초안 삭제',
  draftCardMeta: '{{step}}/{{total}}단계 · {{stamp}} 저장',
  confirmDraftDeleteTitle: '이 초안을 삭제하시겠습니까?',
  confirmDraftDeleteBody: '작성한 설정이 사라집니다. 되돌릴 수 없습니다.',
  draftLoadError: '초안을 불러올 수 없습니다.',
  toastDraftSaved: '초안이 저장되어 있습니다.',
  toastHeld: '사이클이 일시 중단되었습니다',
  toastResumed: '사이클이 재개되었습니다',
  // §4.1.2-A 진행 중 일정 수정
  editSchedule: '일정 수정',
  editScheduleTitle: '단계별 일정 수정',
  editScheduleNote:
    // [PW-2077 · 정책 §4.5] 「담당자에게 알림이 발송됩니다」는 서버가 보내지 않는 알림이라 걷었다.
    '각 단계의 시작·종료 일시를 조정합니다. 단계 간 일정은 겹쳐도 됩니다(병렬 진행). 저장하면 곧바로 적용되며, 이후 리마인더와 단계 시작 알림은 새 일정으로 나갑니다.',
  // PW-1461 · 정책 §4.5 · §6.5
  overlapAlertTitle: '단계 일정이 겹칩니다',
  overlapAlertBody: '아래 단계는 병렬 진행됩니다. 겹쳐도 저장할 수 있습니다.',
  overlapAlertConfirm: '확인',
  badgeParallel: '동시 진행',
  schedulePhaseDoneLocked: '완료된 단계의 날짜는 변경할 수 없습니다.',
  schedulePhaseEndOnly: '마감이 지난 단계는 종료일만 늘릴 수 있습니다.',
  schedulePastEndNotFuture: '마감이 지난 단계의 종료일은 지금 이후로만 늘릴 수 있습니다.',
  scheduleSaveFailed: '날짜 변경에 실패했습니다. 다시 시도해 주세요.',
  // PW-1461 · 정책 §5.2.2 — 단계별 일정의 리뷰 순서
  phaseOrderLocked: '오픈 이후 리뷰 순서는 변경할 수 없습니다.',
  phaseOrderSaveFailed: '순서 저장에 실패했습니다. 다시 시도해 주세요.',
  phaseOrderCalibrationAfterLeader: '캘리브레이션은 하향 리뷰 뒤에만 둘 수 있습니다. 하향 리뷰 등급을 조정하는 단계입니다.',
  editScheduleOrderErr: '종료 일시는 시작 일시와 같거나 이후여야 합니다.',
  editScheduleSave: '일정 저장',
  toastScheduleSaved: '일정이 수정되었습니다',
  // PW-602 — [일정 저장] 뒤 한 번 더 묻는 창. 바뀐 단계만 «이전 → 변경»으로 보인다.
  scheduleConfirmTitle: '일정을 이렇게 바꿀까요?',
  scheduleConfirmBody: '아래 {{count}}개 단계의 일정이 바뀝니다. 저장하면 곧바로 적용되며, 이후 리마인더와 단계 시작 알림은 새 일정으로 나갑니다.',
  // [PW-2077 · 정책 §4.5] 진행 중 단계의 종료를 당겼을 때만.
  scheduleConfirmShortened: '{{name}} 미제출 {{count}}명: 마감이 {{end}}(으)로 당겨집니다.',
  scheduleConfirmShortenedCases: '{{name}} 미제출 {{count}}건: 마감이 {{end}}(으)로 당겨집니다.',
  scheduleConfirmShortenedNoCount: '{{name}}: 마감이 {{end}}(으)로 당겨집니다.',
  scheduleConfirmShortenedFailed: '{{name}} 미제출 인원을 불러오지 못했습니다. 마감이 {{end}}(으)로 당겨집니다.',
  scheduleConfirmBefore: '이전',
  scheduleConfirmAfter: '변경',
  scheduleConfirmEmpty: '미정',
  scheduleConfirmSave: '저장',
  scheduleConfirmBack: '다시 고치기',
  // PW-614 · 정책 §5.2.1-A — 지난 날짜는 «알리되 막지 않는다». 대상 기간을 벗어난 것
  // 자체는 경고하지 않는다(운영 일정이 대상 기간 뒤에 놓이는 것이 기본값이다).
  // 배지 문구는 마법사 3단계와 같은 키를 쓴다 — 같은 값이 두 화면에서 다르게 보이면 버그다.
  schedulePastBadge: '지난 날짜',
  schedulePastLockNote:
    '시작 일시가 이미 지났습니다. 저장하면 이 단계의 평가지가 잠겨 문항을 고칠 수 없습니다.',
  // status
  statusDraft: '준비 중',
  statusPeerAssign: '동료 배정',
  statusSelfReview: '셀프 리뷰',
  statusPeerReview: '동료 리뷰',
  statusLeaderReview: '하향 리뷰',
  statusUpwardReview: '상향 리뷰',
  statusCalibration: '캘리브레이션',
  statusHrReview: 'HR 검수',
  statusReportReview: '리포트 검수',
  statusDone: '완료',
  statusOnHold: '일시 중단',
  statusRevoked: '회수됨',
  statusEmergency: '비상 정지',
  // review types
  reviewSelf: '셀프',
  reviewPeer: '동료',
  reviewUpward: '상향',
  reviewLeader: '하향',
  // create modal / wizard
  createTitle: '새 평가 사이클',
  cycleName: '사이클 이름',
  cycleNamePlaceholder: '예: 2026년 상반기 정기 평가',
  /** PW-1845 · 정책 §12 — 같은 이름의 사이클이 이미 있다. */
  cycleNameTaken: '같은 이름의 사이클이 이미 있습니다.',
  startDate: '시작일',
  endDate: '종료일',
  reviewTypes: '리뷰 종류',
  cancel: '취소',
  /* 창 오른쪽 위 닫기 X 의 이름 — [취소]와 같은 이름이면 화면 읽기 프로그램이 둘을 못 가른다(pivit-work PW-2744) */
  close: '닫기',
  create: '생성',
  // PW-531 — 저장이 끝날 때까지 버튼이 「생성 중…」으로 잠긴다. 눌렀는지 안 눌렸는지를
  // 화면이 말해 주지 않으면 사용자는 «아무 일도 안 일어났다» 로 읽는다.
  submitting: '저장 중…',
  submitFailed: '저장하지 못했습니다. 다시 시도해 주세요.',
  // 관리(수정) 모드 — 정책 §4.3. 준비 중 사이클의 '관리'는 설정 편집으로 들어간다.
  manageTitle: '{{name}} · 사이클 관리',
  saveChanges: '변경사항 저장',
  manageSaveHint:
    '준비 중(오픈 전) 사이클의 설정을 변경합니다. 오픈 이후에는 이름·기간·평가 방식·대상자를 바꿀 수 없습니다.',
  toastUpdated: '사이클 설정이 저장되었습니다',
  // PW-1388 — 관리 창을 바꾼 채 닫으려 할 때 묻는 창
  manageLeaveTitle: '저장하지 않은 변경이 있습니다',
  manageLeaveBody: '지금 닫으면 이 창에서 바꾼 내용이 사라집니다.',
  // PW-531 — 프리셋 저장 자리. 「무엇이 저장되고 어디서 다시 쓰나」를 그 자리에 적는다
  // (정책 v2.26 §5.9.5 「저장 범위를 그 자리에 표기」).
  presetSaveLabel: '이 설정을 프리셋으로 저장',
  presetSavePlaceholder: '프리셋 이름 (예: 2025 하반기 설정)',
  presetSaveHint:
    '대상자 조건·리뷰 순서·템플릿·일정을 저장해 다음 사이클 1단계에서 불러옵니다(이름·기간 제외).',
  presetSaveButton: '저장',
  presetSaving: '저장 중…',
  // 이름 뒤 조사(으로/로)가 받침에 따라 갈리므로, 조사가 붙지 않는 문장으로 쓴다.
  presetSavedNamed: '‘{{name}}’ 프리셋을 저장했습니다',
  presetSaveFailed: '프리셋을 저장하지 못했습니다. 다시 시도해 주세요.',
  manageLoadError: '사이클 설정을 불러오지 못했습니다',
  // wizard
  wizardStep1: '기본 정보',
  wizardStep2: '단계별 일정',
  wizardStep3: '확인 및 생성',
  next: '다음',
  prev: '이전',
  peerAssignModeLabel: '동료 리뷰어 배정 방식',
  modeAiRecommend: 'AI 추천',
  modeSelfSelect: '본인 선택',
  modeLeaderAssign: '리더 지정',
  modeHrAssign: 'HR 지정',
  recommendedBadge: '권장',
  exceptionBadge: '예외 옵션',
  scheduleHint: '활성화한 리뷰 종류에 따라 필요한 단계만 표시됩니다. 마감일은 선택 사항입니다.',
  dueLabel: '마감',
  createDraftHint: '생성하면 준비 중 상태로 저장됩니다. 대상자 설정 후 목록에서 오픈하세요.',
  // PW-123 평가 템플릿 게이트 — 진행/생성이 막힌 사유를 버튼 옆에 그대로 띄운다.
  // 🔴 [PW-441] 템플릿 관련 두 문구(`blockTemplateLibrary`·`blockTemplateMap`·
  // `submitBlockTemplate`·`submitBlockTemplateMap`)는 더 이상 쓰지 않는다 — 마법사는
  // 미확정으로 막지 않고, 차단은 오픈 버튼으로 옮겼다(policy §5.2.4). 소비자가 계속
  // 넘겨도 깨지지 않게 키만 남긴다.
  blockTemplateLibrary: '이 단계에서 쓸 평가 템플릿을 만들어 저장하세요',
  blockTemplateMap: '적용할 템플릿을 지정하지 않은 단계가 있습니다',
  submitBlockBasics: '1단계 기본 정보를 완성하세요',
  submitBlockTemplate: '2단계에서 평가 템플릿을 만들어 저장하세요',
  submitBlockTemplateMap: '3단계에서 각 리뷰 단계에 템플릿을 지정하세요',
  submitBlockTargets: '4단계에서 대상자를 1명 이상 선택하세요',
  /* ── PW-441 §5.10-D 「이 사이클에 적용할 템플릿」 ─────────────────────────── */
  tplConfirmTitle: '이 사이클에 적용할 템플릿',
  tplConfirmLibraryNote:
    '여기서 만든 템플릿은 조직 라이브러리에 남아 다음 평가에서도 쓸 수 있습니다',
  tplConfirmOpenLibrary: '라이브러리 열기',
  tplConfirmStateNone: '미확정',
  tplConfirmStateDone: '확정',
  tplConfirmStateDirty: '확정 · 수정 중',
  tplConfirmEdit: '이 유형 편집',
  /* PW-1831 §5.10-E — 등급 체계·공개 범위 퍼뜨리기 · 최종 등급 항목 중복 */
  tplShareGrades: '이 등급 체계를 다른 리뷰 종류에도 적용',
  tplShareGradesBody: '{{types}} 템플릿의 등급 체계를 지금 등급 체계로 바꿉니다. 각 템플릿의 평가 항목은 그대로입니다.',
  tplShareGradesDone: '{{types}}에 적용했습니다',
  tplShareDisclosure: '이 공개 범위를 모든 질문 항목에 적용',
  tplShareDisclosureBody: '이 공개 범위를 이 평가지의 다른 질문 항목 {{count}}개에도 똑같이 적용합니다.',
  tplShareApply: '적용',
  /* PW-1540 — 같은 양식을 쓰는 다른 리뷰 종류에도 항목 수정 반영 */
  tplShareItemsTitle: '같은 양식을 쓰는 다른 리뷰 종류에도 반영할까요?',
  tplShareItemsBody: '아래 리뷰 종류는 바꾸기 전 {{type}} 템플릿과 같은 평가 항목을 쓰고 있습니다. 고른 종류의 템플릿 항목도 지금 저장한 항목으로 바꿉니다. 등급 체계는 그대로입니다.',
  tplShareItemsApply: '함께 반영',
  tplShareItemsSkip: '이 종류만 확정',
  tplShareItemsBusy: '반영 중…',
  tplShareItemsDone: '{{types}}에도 반영했습니다',
  tplShareItemsFailed: '{{types}}에는 반영하지 못했습니다. 그 종류의 템플릿은 그대로입니다.',
  tplFinalGradeDupWarn: '‘최종 등급 결정’에 등급 항목이 {{count}}개 있습니다. 한 사람의 최종 등급은 하나라서, 둘 이상이면 어느 값이 최종인지 갈리지 않습니다. 하나만 남기는 것을 권합니다.',
  tplConfirmUnknown: '이름을 확인할 수 없는 템플릿',
  tplConfirmArchived: '보관된 템플릿',
  tplConfirmSwapTitle: '적용 템플릿을 바꿉니다',
  tplConfirmSwapBody: '{{type}} 적용 템플릿을 ‘{{to}}’ 로 바꿉니다. 지금은 ‘{{from}}’ 입니다.',
  tplConfirmGoChange: '2단계에서 변경',
  tplConfirmGoSet: '2단계에서 확정하기',
  tplConfirmMissing: '{{type}}용 템플릿이 아직 확정되지 않았습니다',
  tplConfirmSummaryMissing: '미확정',
  tplConfirmSummaryGo: '2단계에서 확정하기',
  tplSummaryItems: '(항목 {{items}})',
  tplTypeOffTitle: '{{type}} 평가를 끕니다',
  tplTypeOffBody: '{{type}} 적용 템플릿 확정도 함께 해제됩니다. 다시 켜면 새로 확정해야 합니다.',
  // 오픈 차단 — 3단계에서 막던 것을 여기로 옮겼다(policy §5.2.4 엣지 4).
  openBlockTemplate: '{{type}}용 템플릿이 확정되지 않아 평가지를 만들 수 없습니다',
  openBlockTemplateGo: '확정하러 가기',
  // [PW-637] 오픈 확인 창 — 기획서 시안 `OpenConfirmModal` 의 문구를 그대로 옮겼다.
  // 셋째 줄만 다르다: 시안의 「오픈 후 대상자·템플릿 변경은 불가합니다」는 정책 §4.6 ·
  // §5.3.6 · §5.10.3 (2026-09-01 ~ 09-08 확정) 이전 규칙이라 지금 규칙으로 고쳐 썼다.
  openConfirmTitle: '평가 사이클을 오픈합니까?',
  openConfirmSub: '오픈 후에는 진행 중 언제든 {{hold}}할 수 있습니다.',
  openConfirmSubHold: '일시 중단·재개',
  openConfirmPolicyTitle: '오픈 후 정책',
  openConfirmPolicyNotify: "오픈 즉시 구성원에게 '평가가 시작되었습니다' 알림이 발송됩니다",
  openConfirmPolicyHold: '진행 중 언제든 일시 중단·재개 가능 (작성 데이터 보존, 재개 시 이어서 작성)',
  openConfirmPolicyEdit:
    '오픈 후에도 대상자는 캘리브레이션 시작 전까지 추가·제외(이후엔 제외만), 평가 템플릿은 아직 시작하지 않은 단계만 고칠 수 있습니다',
  openConfirmCheck: '대상자 설정 및 템플릿을 최종 확인했습니다',
  openConfirmSubmit: '오픈하기',
  openConfirmSubmitting: '오픈하는 중…',
  openConfirmFailed: '평가 오픈에 실패했습니다. 다시 시도해 주세요.',
  // [PW-2077 · 정책 §5.7.0] 영향 수치를 받을 때의 창 문구.
  openImpactTitle: '오픈하면 일어나는 일',
  openImpactTargets: '대상자 {{count}}명의 평가가 시작됩니다.',
  openImpactFirstPhase: '첫 단계: {{name}} {{start}}~{{end}}',
  openImpactNotify: '{{count}}명에게 ‘평가가 시작되었습니다’ 알림이 갑니다(인앱 + 이메일).',
  openImpactLeaders: '리더 {{count}}명에게 ‘동료 리뷰어 확정’ 요청이 갑니다(인앱).',
  openImpactTemplate: '적용 평가지({{type}}):',
  openImpactTemplateName: '{{name}} v{{revision}}',
  openImpactPolicyHold: '진행 중 언제든 일시 중단·재개할 수 있습니다(작성 데이터 보존).',
  openImpactPolicyEdit: '오픈 뒤 대상자 추가·제외와 아직 시작하지 않은 단계의 평가지는 고칠 수 있습니다.',
  openImpactCheck: '대상 {{count}}명 · 위 평가지로 오픈합니다',
  openImpactFailed: '불러오지 못했습니다',
  // pivit-work PW-4419 — 상향 리뷰 대상이 없는 구성원(6단계 줄과 오픈 확인 창이 함께 쓴다)
  upwardMissingTitle: '상향 리뷰 대상이 없는 구성원 {{count}}명',
  upwardMissingFailed: '상향 리뷰 대상을 확인하지 못했습니다',
  openImpactUpwardWhy: '(직속 리더가 이번 평가 대상에 없습니다)',
  namesMore: '외 {{count}}명',
  openImpactCheckFailed: '대상 수를 불러오지 못해 지금은 오픈할 수 없습니다',
  submitBlockCommittee: '5단계 캘리브레이션 위원회 구성을 완성하세요',
  wizardStepTargets: '대상자',
  targetModeAll: '전체',
  targetModeIndividual: '개별 선택',
  targetAllNote: '전체 구성원 {{count}}명이 대상자로 포함됩니다.',
  searchMember: '구성원 검색',
  selectedCount: '{{count}}명 선택됨',
  noMembers: '구성원이 없습니다',
  targetSummaryLabel: '평가 대상',
  targetSummaryValue: '{{count}}명',
  // confirm
  confirmRevokeTitle: '사이클을 회수하시겠습니까?',
  confirmRevokeBody: '회수하면 사이클이 준비 중 상태로 돌아가고 진행 데이터가 초기화됩니다.',
  confirmDeleteTitle: '사이클을 삭제하시겠습니까?',
  confirmDeleteBody: '준비 중인 사이클이 영구 삭제됩니다.',
  confirm: '확인',
  delete: '삭제',
  // toasts
  // 단계 전진
  advance: '{{stage}} 단계로 진행',
  toastAdvanced: '다음 단계로 진행했습니다',
  // PW-1018 — 완료로 넘길 때 재검토를 기다리는 어필이 남아 있으면 확인을 받는다.
  // 완료 뒤에는 어필을 수용할 수 없어(반려만 된다) 모르고 넘기면 결정할 길이 사라진다.
  confirmCompleteAppealsTitle: '재검토 대기 어필이 남아 있습니다',
  confirmCompleteAppealsBody:
    '재검토 대기 어필이 {{count}}건 있습니다. 완료로 넘기면 이 어필은 수용할 수 없고 반려로만 닫을 수 있습니다. 그래도 진행하시겠습니까?',
  // PW-1242 — «○○ 단계로 진행»은 언제나 확인을 받는다(커트 결정 2026-10-06 (가)).
  // 아직 마치지 않은 사람 수를 보여 주되, 넘기는 것은 막지 않는다.
  confirmAdvanceTitle: '{{stage}} 단계로 넘길까요?',
  confirmAdvanceIrreversible: '넘긴 뒤에는 이전 단계로 되돌릴 수 없습니다.',
  confirmAdvancePendingLead: '아직 마치지 않은 사람이 있습니다. 그래도 넘길 수 있습니다.',
  confirmAdvanceAllDone: '이 단계를 모두 마쳤습니다.',
  confirmAdvancePendingUnknown: '아직 마치지 않은 사람 수를 불러오지 못했습니다.',
  // pivit-work PW-4416 — 넘기면 시작 알림을 받는 사람
  confirmAdvanceRecipientsLoading: '알림 받는 사람을 확인하고 있습니다',
  confirmAdvanceRecipientsFailed: '알림 받는 사람을 불러오지 못했습니다',
  confirmAdvanceRecipientsRetry: '다시 시도',
  toastCreated: '평가 사이클이 생성되었습니다',
  toastOpened: '평가가 오픈되었습니다',
  toastRevoked: '사이클이 회수되었습니다',
  toastDeleted: '사이클이 삭제되었습니다',
  toastError: '오류가 발생했습니다',
  toastNameRequired: '사이클 이름을 입력하세요',
  blockScheduleEmpty: '켠 단계의 시작·종료 일시를 모두 입력하세요',
  openCycleSubmit: '평가 오픈하기',
  submitBlockTemplates: '2단계에서 평가 유형별 템플릿을 확정해야 오픈할 수 있습니다',
  draftSaveFailedShort: '저장 실패',
  draftRetry: '다시 시도',
  draftFailingBanner: '저장되지 않고 있습니다',
  draftLeaveFailedTitle: '저장에 실패했습니다',
  draftLeaveFailedBody: '그래도 나가시겠습니까?',
  draftMigratedBanner: '일부 설정이 최신 양식으로 옮겨졌습니다',
  draftConflictTitle: '다른 사람이 이 초안을 수정했습니다',
  draftConflictSavedAt: '{{time}} 에 저장',
  draftConflictNewer: '내 화면보다 최신',
  draftConflictDesc: '어느 내용을 남길지 고르세요. 덮어쓰면 {{name}}님이 고친 내용은 사라집니다.',
  draftConflictDescSomeone: '어느 내용을 남길지 고르세요. 덮어쓰면 다른 사람이 고친 내용은 사라집니다.',
  draftLeaveDraftLabel: '초안',
  draftConflictSomeone: '다른 사용자',
  draftConflictOverwrite: '내 내용으로 덮어쓰기',
  draftConflictSaveNew: '새 초안으로 저장',
  draftConflictLoad: '상대 내용 불러오기',
  // PW-1594 하향 평가 차수 — 1단계 차수 · 2단계 차수 칩 · 3단계 차수 단계 · 4단계 하향 평가자 · 6단계 요약
  leaderRoundPhaseName: '{{name}} · {{round}}차',
  leaderRoundOwner: '{{round}}차 평가자',
  leaderRoundTypeName: '{{type}} {{round}}차',
  leaderRoundToggleHint: '차수 단계는 따로 끄지 않습니다. 1단계에서 하향 차수를 줄이세요',
  leaderRoundsLabel: '하향 차수',
  leaderRoundsOne: '1차',
  leaderRoundsUpTo: '1~{{n}}차',
  leaderRoundsHintMax: '이 회사의 조직 깊이로는 최대 {{max}}차까지 둘 수 있습니다.',
  leaderRoundsHintSingle: '이 회사는 조직장이 한 단계뿐이라 1차만 둘 수 있습니다.',
  leaderRoundsHintSequential: '2차 평가자는 1차 리뷰가 제출된 뒤 그 내용을 보고 자신의 리뷰를 씁니다.',
  leaderRoundsLoading: '조직 깊이를 계산하는 중…',
  leaderRoundsLoadError: '조직 깊이를 불러오지 못했습니다',
  leaderRoundsRetry: '다시 시도',
  leaderRoundsDownTitle: '하향 차수를 줄일까요?',
  leaderRoundsDownBody: '{{round}}차 이후의 템플릿 확정·일정·하향 평가자 지정이 함께 지워집니다',
  leaderTplStartTitle: '하향 {{round}}차 템플릿을 어떻게 시작할까요?',
  leaderTplStartLoad: '이전 하향 템플릿 불러오기',
  leaderTplStartCopy: '{{round}}차 템플릿 복사',
  leaderTplStartCopyBlocked: '{{round}}차를 먼저 시작해 주세요',
  leaderTplStartNew: '새로 만들기',
  leaderGradeMismatch: '하향 차수끼리 등급 체계가 다릅니다 ({{detail}}). 사람마다 하향 등급이 나온 차수가 달라, 등급 체계가 다르면 캘리브레이션에서 비교할 수 없습니다.',
  leaderGradeMismatchItem: '{{round}}차: {{count}}단계',
  leaderGradeAlign: '1차 등급 체계로 맞추기',
  leaderOpenBlockUnconfirmed: '하향 평가자가 확정되지 않아 평가를 오픈할 수 없습니다',
  leaderOpenBlockGrades: '하향 차수끼리 등급 체계가 달라 평가를 오픈할 수 없습니다',
  leaderOpenBlockGoGrades: '2단계 하향 {{round}}차에서 고치기',
  leaderAsgGoConfirm: '4단계에서 확정하기',
  leaderAsgSummaryConfirmed: '확정됨 · 배정 {{assigned}}칸 · 건너뜀 {{skipped}}칸',
  leaderAsgSummaryUnconfirmed: '미확정',
  leaderAsgTitle: '하향 평가자',
  leaderAsgSub: '조직 단계 기준으로 추천했으며, 확정해야 오픈할 수 있습니다.',
  leaderAsgSummary: '대상 {{n}}명 · 하향 {{rounds}}차',
  leaderAsgTabsAria: '보이는 대상자',
  leaderAsgTabAll: '전체 {{n}}명',
  leaderAsgTabWarn: '경고만 {{w}}건',
  leaderAsgProgressAria: '조직 확정 진행',
  leaderAsgCountNoEvaluator: '평가자 없음 {{n}}',
  leaderAsgCountSelf: '본인 {{n}}',
  leaderAsgCountDuplicate: '중복 {{n}}',
  leaderAsgCountResigned: '퇴사자 {{n}}',
  leaderAsgCountLeaving: '마감 전 퇴사 {{n}}',
  leaderAsgCountOverload: '부담 {{n}}명',
  leaderAsgNoWarnings: '경고 없음',
  leaderAsgSearch: '이름 검색',
  leaderAsgConfirm: '확정',
  leaderAsgConfirming: '확정하는 중…',
  leaderAsgConfirmed: '확정됨 · {{at}} · {{by}}',
  leaderAsgConfirmedNoBy: '확정됨 · {{at}}',
  leaderAsgUnconfirmed: '미확정',
  leaderAsgReconfirm: '다시 확정 필요',
  leaderAsgReason_cellChanged: '하향 평가자가 바뀌었습니다',
  leaderAsgReason_skipped: '건너뛴 칸이 생겼습니다',
  leaderAsgReason_reverted: '추천으로 되돌린 칸이 있습니다',
  leaderAsgReason_roster: '대상 명단이 바뀌었습니다',
  leaderAsgReason_rounds: '하향 차수가 바뀌었습니다',
  leaderAsgReasonRecompute: '조직 변경으로 추천이 바뀐 칸 {{count}}개: 다시 확정해 주세요',
  leaderAsgConfirmBlocked: '본인·퇴사자·마감 전 퇴사 예정자 배정을 먼저 바꿔 주세요 ({{count}}건)',
  leaderAsgColTarget: '대상자',
  leaderAsgColRound: '{{round}}차',
  // pivit-work PW-2784 — 겸직한 대상자의 «겸직 조직장» 칸.
  leaderAsgColConcurrent: '겸직 조직장',
  leaderAsgConcurrentUnit: '겸직 {{unit}}',
  leaderAsgConcurrentRemoved: '뺌',
  leaderAsgConcurrentHint: '{{unit}} 조직장이 하향 리뷰를 따로 씁니다. 차수 순서와 상관없이 1차와 함께 열립니다.',
  leaderAsgConcurrentRemove: '이 칸 빼기',
  leaderAsgConcurrentRestore: '다시 넣기',
  leaderAsgConcurrentAria: '{{name}} 겸직 조직장 칸',
  leaderAsgBadgeRecommended: '추천',
  leaderAsgBadgeAdjusted: '조정됨',
  leaderAsgAdjustedTip: '추천: {{name}}',
  leaderAsgNone: '없음',
  leaderAsgNoEvaluator: '평가자 없음',
  leaderAsgNoEvaluatorHint: '지정하지 않으면 이 차수는 건너뜁니다',
  leaderAsgSkipped: '건너뜀',
  leaderAsgWarnSelf: '본인이 평가자',
  leaderAsgWarnResigned: '퇴사자',
  leaderAsgWarnLeaving: '차수 마감 전 퇴사',
  leaderAsgWarnDuplicate: '다른 차수와 같은 사람',
  leaderAsgPickSearch: '이름·소속 검색',
  leaderAsgPickEmpty: '검색 결과가 없습니다',
  leaderAsgSkip: '이 차수 건너뛰기',
  leaderAsgRevert: '추천으로 되돌리기',
  leaderAsgResignedTag: '퇴사',
  leaderAsgNoChainRow: '상위 조직장이 없습니다. 평가자를 지정하거나 이 사람의 하향 평가를 건너뜁니다',
  leaderAsgNoChainBadge: '상위 조직장 없음',
  leaderAsgEmptyTargets: '대상자가 없습니다. 위 리뷰 & 조정에서 대상을 고르면 하향 평가자를 추천합니다.',
  leaderAsgEmptyWarn: '경고가 없습니다.',
  leaderAsgShowAll: '전체 보기',
  leaderAsgLoadFailed: '하향 평가자 추천을 불러오지 못했습니다',
  leaderAsgRetry: '다시 시도',
  leaderAsgConfirmFailed: '확정하지 못했습니다. 다시 시도해 주세요.',
  leaderAsgConflict: '다른 담당자가 하향 평가자를 바꿨습니다. 새로 불러옵니다.',
  leaderAsgTopRoundEmpty: '{{round}}차에 추천 평가자가 있는 대상자가 없습니다. 1단계에서 차수를 줄이거나 직접 지정하세요',
  leaderAsgCellAria: '{{name}} {{round}}차 평가자 바꾸기',
  leaderAsgToastClose: '닫기',
  leaderAsgSubGrouped: "조직 단계와 배정 규칙으로 추천했으며, 모든 조직을 확정해야 오픈할 수 있습니다.",
  leaderAsgOrder: "순서: ① 조직도에서 조직장 지정 확인 → ② 배정 규칙 → ③ 경고 처리 → ④ 조직별 확정 → ⑤ 6단계에서 오픈",
  leaderAsgVacantHead: "조직장이 빈 조직 {{count}}곳: 추천 평가자를 한 단계 위 조직장으로 올렸습니다.",
  leaderAsgVacantLine: "· {{path}} ({{count}}명) · 추천 1차: {{name}}",
  leaderAsgVacantFoot: "조직장을 지정하려면 어드민 › 조직단위 설정에서 바꾼 뒤 이 섹션을 다시 여세요. 바뀐 추천은 조정하지 않은 칸에만 들어갑니다.",
  leaderAsgVacantShow: "목록 보기",
  leaderAsgVacantHide: "접기",
  leaderRulesHead: "배정 규칙 {{count}}개",
  leaderRulesLoadOn: "· 부담 경고 기준 {{limit}}칸",
  leaderRulesLoadOff: "· 부담 경고 끔",
  leaderRulesExpand: "펼치기",
  leaderRulesCollapse: "접기",
  leaderRulesGuide: "칸 하나에는 위에서부터 처음 맞는 규칙 하나만 적용합니다. 칸을 직접 바꾸면 규칙보다 그 값이 먼저입니다. 조직장 공석 승계와 ‘한 단계 위 조직장’은 기본 추천이 이미 하는 일이라 규칙이 필요 없습니다.",
  leaderRulesEmpty: "규칙이 없습니다. 모든 칸이 조직 단계 기준 추천을 따릅니다.",
  leaderRuleNoRound: "이 사이클에 {{round}}차가 없습니다",
  leaderRuleResigned: "퇴사",
  leaderRuleHandle: "드래그하여 순서 변경",
  leaderRuleDelete: "삭제",
  leaderRuleAddHead: "+ 규칙 추가: 조건(비워 두면 조건 없음)",
  leaderRuleAxisUnit: "조직",
  leaderRuleAxisLevel: "직급",
  leaderRuleAxisPosition: "직책",
  leaderRuleThen: "그러면",
  leaderRuleRound: "차수",
  leaderRuleAction: "동작",
  leaderRuleActionSkip: "건너뛰기",
  leaderRuleActionAssign: "평가자 지정",
  leaderRulePickPerson: "평가자 선택",
  leaderRuleAdd: "규칙 추가",
  leaderLoadBefore: "부담 경고: 한 사람이 맡는 칸(모든 차수 합)이",
  leaderLoadAfter: "칸을 넘으면 경고합니다 (0 = 끔 · 확정은 막지 않습니다)",
  leaderLoadAria: "부담 경고 기준 칸 수",
  leaderLoadRequired: "부담 경고 기준 칸 수를 적어 주세요 (0 = 끔)",
  leaderLoadRange: "부담 경고 기준은 0 이상 정수로 적어 주세요 (0 = 끔)",
  leaderRuleUnitMissing: "없는 조직",
  leaderRuleUnitPick: "조직 선택",
  leaderRuleUnitChange: "조직 변경",
  leaderRuleUnitRemove: "{{name}} 빼기",
  leaderRuleUnitPickerTitle: "조직 선택",
  leaderRuleUnitPickerSearch: "조직 검색",
  leaderRuleUnitPickerHint: "상위 조직도 고를 수 있습니다.",
  leaderRuleUnitPickerMultiHint: "여러 조직을 함께 고를 수 있습니다.",
  leaderRuleUnitPickerNone: "고른 조직이 없습니다. 조직 조건 없이 추가됩니다",
  leaderRuleUnitPickerApply: "적용",
  leaderRuleUnitPickerCancel: "취소",
  leaderRuleValuePick: "{{axis}} 선택",
  leaderRuleValueChange: "{{axis}} 변경",
  leaderRuleValuePickerSearch: "{{axis}} 검색",
  leaderRuleValuePickerHint: "여러 값을 함께 고를 수 있습니다.",
  leaderRuleValuePickerEmptyHint: "고르지 않으면 {{axis}} 조건 없이 추가됩니다.",
  leaderRuleValuePickerNone: "고른 값이 없습니다",
  leaderRuleValuePickerCount: "선택 {count}개",
  leaderRuleAll: "모든 대상자",
  leaderRuleAnd: "이고",
  leaderRuleActSkip: "{{round}}차 건너뛰기",
  leaderRuleActAssign: "{{round}}차 평가자 = {{name}}",
  leaderAsgConfirmedAll: "전체 확정 · {{at}} · {{by}}",
  leaderAsgConfirmedAllNoBy: "전체 확정 · {{at}}",
  leaderAsgGroupProgress: "조직 확정 {{a}} / {{b}}",
  leaderAsgConfirmRemaining: "남은 조직 모두 확정",
  leaderAsgGroupMeta: "{{n}}명 · 경고 {{w}}건",
  leaderAsgGroupConfirmed: "확정 · {{at}}",
  leaderAsgGroupConfirm: "이 조직 확정",
  leaderAsgPickLoad: "· 맡은 칸 {{count}}",
  leaderAsgRevertRule: "규칙으로 되돌리기",
  leaderAsgRuleTip: "규칙: {{rule}}",
  leaderAsgRuleSelfTip: "규칙이 지정한 사람이 본인이라 추천을 썼습니다",
  leaderAsgBadgeRule: "규칙",
  leaderAsgWarnOverload: "맡은 칸 {{count}}개 (기준 {{limit}})",
  leaderAsgGroupRootDirect: "대표 직속",
  leaderAsgReason_rules: "배정 규칙이 바뀌었습니다",
  leaderAsgReason_loadLimit: "부담 경고 기준이 바뀌었습니다",
  leaderAsgReason_pendingFinal: "전체 확정이 남았습니다. ‘남은 조직 모두 확정’을 눌러 주세요",
  tplVanished: '이 단계의 템플릿이 라이브러리에서 사라졌습니다',
  staleDraftsToggle: '오래된 초안 {{count}}건',
  targetOrgLoadError: '조직 정보를 불러오지 못했습니다',
  targetAxisLegalEntity: '법인',
  targetEntityLabel: '대상 법인',
  targetEntityAll: '전체 법인',
  targetEntityPick: '법인 고르기',
  targetEntityCount: '{{count}}명',
  targetEntityPickOne: '법인을 한 곳 이상 고르세요',
  targetEntityNoMember: '고른 법인에 구성원이 없습니다',
  targetEntityGone: '대상 법인이 지워져 전체 법인으로 바꿨습니다',
  targetEntityLocked: '오픈 뒤 바꿀 수 없음',
  targetEntityLockedHint: '오픈한 사이클의 대상 법인은 바꿀 수 없습니다',
  targetEntityLoadError: '법인 목록을 불러오지 못했습니다.',
  targetEntitySummaryAll: '전체',
  targetCandidatesLoadError: '구성원 명단을 불러오지 못했습니다',
  targetInactiveSuffix: '(비활성)',
  exclusionEmploymentTypeSuffix: '에 해당하면 제외',
  targetIncludedToast: '{{count}}명을 포함했습니다',
  targetManualKeptNotice: '수동 조정 {{count}}건은 유지했습니다',
  exclusionUnsupported: '이 조건은 이 회사에서 지원하지 않습니다',
  exclusionUnsupportedLabel: '지원하지 않는 조건',
  presetEmpty: '이전 사이클이 없습니다. 새로 작성하세요.',
  pastCycleSection: '완료된 이전 사이클',
  presetSection: '저장된 설정',
  pastCycleMeta: '{{date}} 종료',
  presetSavedOn: '저장 {{date}}',
  presetUses: '사용 {{uses}}회',
  pastCycleLoadError: '해당 사이클 설정을 불러올 수 없습니다.',
  copiedCycleName: '{{name}} (복사)',
  tplVersionResetTitle: '다른 버전으로 바꿀까요?',
  tplVersionResetBody: '현재 커스터마이징 설정이 프리셋으로 초기화됩니다. 계속하시겠습니까?',
  templateTooManyItems: '항목이 너무 많으면 응답률이 낮아질 수 있습니다.',
  roleLevelsSourceBadge: '회사 설정',
  roleLevelsSourceHint: '직급은 어드민 직급 설정에서 불러옵니다 ({{count}}개)',
  roleLevelsEmpty: '어드민에서 직급을 먼저 설정하세요',
  roleLevelsSettingsLink: '직급 설정으로 이동',

  /* ── 화면 모양(presentation="page") 본문 문구 — 평가 시안 cycle-wizard-step{1..6}.html · cycle-list.html.
        위자드·목록 판은 이 캔버스가 내린 L 을 쓰므로 기본 문구도 여기 한 곳에 둔다(컴포넌트 안 `?? '…'` 금지). */
  // 1단계 평가 종류 판
  basicCardReview: '평가 종류 선택',
  reviewTypesMeta: '다중 선택 가능 · 최소 1개',
  reviewTypesScopeNote: '여기서 고른 종류만 2단계(평가지)·3단계(단계별 일정)에 나타납니다. 고르지 않은 종류는 이후 단계에서 선택할 수 없습니다.',
  reviewTypeDescSelf: '본인이 자신의 성과를 평가',
  reviewTypeDescPeer: '동료가 서로를 평가 (익명)',
  reviewTypeDescLeader: '리더가 팀원을 평가 (등급 부여)',
  reviewTypeDescUpward: '구성원이 리더를 평가 (익명)',
  peerAssignModeMeta: '다중 선택 가능. 선택한 방식이 함께 동작 (예: AI 추천 + 본인 지명)',
  modeAiRecommendDesc: '협업 네트워크 분석(공동 회의·메시지·피드백·OKR) 추천, 피평가자 가감, 리더 최종 확정 순',
  modeSelfSelectDesc: '피평가자가 동료 리뷰어를 직접 지명하고 리더가 확인',
  modeLeaderAssignDesc: '리더가 팀원의 동료 리뷰어를 직접 지정',
  modeHrAssignDesc: 'HR이 전사 리뷰어를 배정 · 협업 데이터 부족 등 예외 상황용',
  peerAiOnlyWarn:
    '협업 기록이 적은 사람은 AI 추천이 비어 나옵니다. 그 사람의 동료 리뷰어는 오픈 뒤 리더가 직접 지정해야 합니다. 본인 지명이나 리더 지명을 함께 고르면 이 일을 줄일 수 있습니다.',
  peerVisibilityMovedTitle: '동료 리뷰 결과 공개는 2단계 · 평가 항목에서 정합니다',
  presetLoadDesc: '저장된 템플릿 또는 완료된 이전 사이클의 설정을 불러와 빠르게 시작합니다',
  presetLoadGo: '불러오기',
  aiSetupRowTitle: 'AI 로 평가 초안 만들기',
  aiSetupRowDesc: '평가 목적과 회사 이야기를 알려 주시면 리뷰 종류·하향 차수와 리뷰 종류별 평가 항목·등급을 채워 드립니다.',
  aiSetupRowGo: '초안 만들기',
  aiSetupRowRedo: '다시 만들기',
  // 3단계 단계 표
  s3ColPhase: '단계',
  s3ColStart: '시작',
  s3ColEnd: '종료',
  s3ColReminder: '리마인더',
  s3ColRecipients: '받는 사람',
  s3ColUse: '사용',
  s3UseOn: '사용',
  s3UseOff: '사용 안 함',
  // 4단계 요약 수치
  s4FigureScoped: '선택 조직',
  s4FigureTarget: '대상',
  s4FigureExcluded: '제외',
  s4FigureLeaderDone: '확정',
  // 5단계 위원회 목록
  s5ListTitle: '캘리브레이션 (위원회)',
  s5ListMeta: '대상 {{targets}}명 · 위원 {{members}}명',
  s5ListChair: '위원장 {{name}}',
  // 6단계 확인 목록
  s6TitleBlocked: '아직 오픈할 수 없습니다. 아래 항목을 확정하세요.',
  s6TitleReady: '설정 완료. 평가를 오픈할 준비가 되었습니다',
  s6TitleSub: '오픈 후에는 일부 설정 변경이 제한됩니다',
  s6CheckTemplates: '단계별 템플릿 조합',
  s6CheckLeader: '하향 평가자 (1차)',
  s6PointsTitle: '오픈 전 확인사항',
  s6Points: [
    '단계별 일정이 올바르게 설정되었는지 확인하세요',
    '동료 리뷰어는 협업 네트워크 분석 기반 AI 추천, 피평가자 가감, 리더 최종 확정 순서로 진행됩니다',
    '구성원에게 평가 시작 알림이 즉시 발송됩니다',
    '오픈 후에도 진행 중 언제든 일시 중단·재개할 수 있습니다',
  ],
  // 사이클 목록 판(EvalCycleListBoard)
  boardColCycle: '사이클',
  boardColTypes: '평가 유형',
  boardColStatus: '상태',
  boardColActions: '동작',
  boardHoldLine: '진행 중인 사이클입니다. 필요 시 일시 중단할 수 있습니다.',
  boardStageCurrent: '진행 중',
  boardStageDone: '완료',
  boardStageWaiting: '대기',
  draftDeleteTip: '이 초안을 삭제합니다',
  editScheduleTip: '각 단계의 시작·종료일 수정',
};

const STATUS_META = {
  draft: { key: 'statusDraft', tone: 'neutral' },
  peer_assign: { key: 'statusPeerAssign', tone: 'info' },
  self_review: { key: 'statusSelfReview', tone: 'info' },
  peer_review: { key: 'statusPeerReview', tone: 'info' },
  calibration: { key: 'statusCalibration', tone: 'purple' },
  hr_review: { key: 'statusHrReview', tone: 'purple' },
  report_review: { key: 'statusReportReview', tone: 'purple' },
  done: { key: 'statusDone', tone: 'success' },
  on_hold: { key: 'statusOnHold', tone: 'warn' },
  revoked: { key: 'statusRevoked', tone: 'neutral' },
  emergency_stopped: { key: 'statusEmergency', tone: 'warn' },
};

const LIFECYCLE = [
  'peer_assign',
  'self_review',
  'peer_review',
  'calibration',
  'hr_review',
  'done',
];

// 상향(upward)이 빠져 있어 사이클 카드 칩이 '셀프 · 하향 · 동료 · upward' 로 영문 노출됐다.
const REVIEW_TYPE_KEYS = {
  self: 'reviewSelf',
  peer: 'reviewPeer',
  upward: 'reviewUpward',
  leader: 'reviewLeader',
  manager: 'reviewLeader',
};

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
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
/** 위자드 단계 수 — 초안 카드의 「N/6단계」 표기가 이 값을 쓴다 (PW-440). */
const WIZARD_STEP_COUNT = 6;

/**
 * [PW-1005] 저장 시각(서버가 주는 UTC ISO `…Z`)을 보는 사람 시각의 `YYYY-MM-DDTHH:MM` 으로.
 * `stampScheduleDateTime` 은 시간대 없는 단계 일정 글자를 그대로 자르는 함수라, UTC 글자를 넘기면
 * 한국에서 9시간 이른 시각이 찍혔다. 옆 `stampDateShort` 와 같은 기준(브라우저 시각)으로 맞춘다.
 */
function localWallClock(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
}

/**
 * `2026-08-23T18:20:00Z` → `08/23 18:20` (PW-440).
 *
 * 24시간제로 적는다(정책 §5.2.2). 초안이 여럿 쌓였을 때 어느 것이 최신인지 훑어
 * 가려야 하는 자리라 「오후 6:20」 보다 자릿수가 고른 편이 읽힌다.
 */
function stampDateShort(iso) {
  return sentenceDay(iso, { time: true });
}

const fill = (s, vars) => {
  let out = s == null ? '' : String(s);
  for (const k of Object.keys(vars)) out = out.replace(`{{${k}}}`, vars[k]);
  return out;
};

/**
 * [PW-637] 오픈 확인 창 — 기획서 시안(`eval-app.jsx` 의 `OpenConfirmModal`)을 옮겼다.
 *
 * 시안에서는 만들기 창 마지막 「평가 오픈하기」에 붙어 있었다. 그 뒤 만들기 창은 「생성」까지만
 * 하고 오픈은 목록 카드의 「오픈」으로 옮겨 갔는데 이 창이 따라오지 않아, 누르는 순간 대상자
 * 전원에게 알림이 나갔다(되돌릴 수 없다). 그래서 카드의 「오픈」 앞에 둔다.
 *
 * - 체크박스를 켜야 「오픈하기」가 눌린다(시안 그대로).
 * - 요청이 끝날 때까지 창을 연 채 잠근다. 성공하면 소비 측이 걷어 가고, 실패하면 창에
 *   실패 문구와 — 던진 값에 `userMessage`(사람이 읽는 사유)가 있으면 — 그 사유를 적는다.
 *   `err.message` 는 쓰지 않는다: HTTP 라이브러리의 영어 기본 문구가 그대로 샌다.
 * - 진행 중에는 「취소」·바깥 클릭을 받지 않는다. 닫혀도 요청은 이미 나갔으므로
 *   「아무것도 안 바뀌었다」로 읽히면 거짓이 된다.
 * - [PW-513] 포털로 body 에 건다 — 공용 창 틀(ModalShell)이 한다. 이유는 아래 `openBlock` 주석과 같다.
 */
function OpenConfirmModal({ cycle, labels: L, onCancel, onConfirm, onLoadImpact, onLoadUpwardMissing }) {
  const [checked, setChecked] = useState(false);
  /*
   * [PW-2077 · 정책 §5.7.0] 영향 수치 — 대상 N · 오픈 알림 M(· 리더 요청 L) · 평가지 이름·버전 · 첫 단계 일정.
   * 수치는 서버가 발송과 같은 계산으로 준다(`onLoadImpact`). 못 받으면 수치 자리에 「불러오지 못했습니다」를
   * 적고 오픈을 막는다 — 회수·삭제 확인 창과 같은 원칙(되돌리기 어려운 조작은 영향을 보고 판단한다).
   * `onLoadImpact` 를 안 넘기면 종전 창 그대로다.
   */
  const withImpact = typeof onLoadImpact === 'function';
  const [impact, setImpact] = useState({ status: withImpact ? 'loading' : 'off' });
  /* 소비 측이 그릴 때마다 새 함수를 넘겨도 다시 세지 않게 ref 로 든다 — 창을 연 대상(`cycle`)이 바뀔 때만 센다. */
  const loadImpact = useRef(onLoadImpact);
  useEffect(() => {
    loadImpact.current = onLoadImpact;
  });
  useEffect(() => {
    if (!withImpact) return undefined;
    let alive = true;
    Promise.resolve()
      .then(() => loadImpact.current(cycle))
      .then((data) => {
        if (!alive) return;
        const ok = data && Number.isFinite(data.targetCount) && Number.isFinite(data.notifyCount);
        setImpact(ok ? { status: 'ready', data } : { status: 'error' });
      })
      .catch(() => alive && setImpact({ status: 'error' }));
    return () => {
      alive = false;
    };
  }, [cycle, withImpact]);
  const impactReady = impact.status === 'ready';
  const canOpen = checked && (!withImpact || impactReady);
  const num = (v) =>
    impact.status === 'ready' && Number.isFinite(v)
      ? String(v)
      : impact.status === 'loading'
        ? '…'
        : null;
  const count = (key, v) => {
    const n = num(v);
    return n == null ? L.openImpactFailed : fill(L[key] ?? '', { count: n });
  };
  const [submitting, setSubmitting] = useState(false);
  const [failure, setFailure] = useState(null);
  /* 한 틱 안의 두 번째 클릭은 아직 `submitting` 이 false 로 보인다 — ref 로 잠근다
     (`ScheduleEditModal` 과 같은 이유). */
  const inFlight = useRef(false);
  const [subHead, ...subTail] = String(L.openConfirmSub ?? '').split('{{hold}}');

  const cancel = () => {
    if (!inFlight.current) onCancel();
  };

  const submit = async () => {
    if (!canOpen || inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setFailure(null);
    try {
      await onConfirm(cycle);
    } catch (err) {
      const reason =
        typeof err?.userMessage === 'string' && err.userMessage.trim()
          ? err.userMessage.trim()
          : null;
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 실패 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(err)) setFailure({ reason, text: appFailureText(err, L.openConfirmFailed) });
      setSubmitting(false);
      inFlight.current = false;
    }
  };

  return (
    <ModalShell
      title={L.openConfirmTitle}
      description={
        <>
            {subHead}
            {subTail.length > 0 && (
              <strong className="evc-open-confirm-em">{L.openConfirmSubHold}</strong>
            )}
            {subTail.join('')}
        </>
      }
      titleId="evc-open-confirm-title"
      closeLabel={L.close}
      onClose={cancel}
      busy={submitting}
      zIndex={1000}
      className="evc-shell"
      testId="evc-open-confirm"
      overlayTestId="evc-open-confirm-overlay"
      footer={
        <>
          <button
            type="button"
            className="tl-group-modal-btn tl-group-modal-btn-secondary"
            onClick={cancel}
            disabled={submitting}
            data-testid="evc-open-confirm-cancel"
          >
            {L.cancel}
          </button>
          <button
            type="button"
            className="tl-group-modal-btn tl-group-modal-btn-primary"
            onClick={submit}
            disabled={!canOpen || submitting}
            data-testid="evc-open-confirm-submit"
          >
            {submitting ? L.openConfirmSubmitting : L.openConfirmSubmit}
          </button>
        </>
      }
    >
        <div className="evc-open-confirm-body">
          {withImpact ? (
            <div className="evc-open-confirm-policy" data-testid="evc-open-confirm-policy">
              <div className="evc-open-confirm-policy-title">{L.openImpactTitle}</div>
              <ul className="evc-open-confirm-policy-list" data-testid="evc-open-impact">
                <li data-testid="evc-open-impact-targets">
                  <strong className="evc-open-confirm-num">
                    {count('openImpactTargets', impact.data?.targetCount)}
                  </strong>
                  {impactReady && impact.data.firstPhase && (
                    <>
                      {' '}
                      {fill(L.openImpactFirstPhase ?? '', {
                        name: impact.data.firstPhase.name,
                        start: impact.data.firstPhase.start ?? '',
                        end: impact.data.firstPhase.end ?? '',
                      })}
                    </>
                  )}
                </li>
                <li data-testid="evc-open-impact-notify">
                  <strong className="evc-open-confirm-num">
                    {count('openImpactNotify', impact.data?.notifyCount)}
                  </strong>
                </li>
                {impactReady && impact.data.leaderCount != null && (
                  <li data-testid="evc-open-impact-leaders">
                    <strong className="evc-open-confirm-num">
                      {count('openImpactLeaders', impact.data.leaderCount)}
                    </strong>
                  </li>
                )}
                {impactReady &&
                  (impact.data.templates ?? []).map((tpl) => (
                    <li key={tpl.phase ?? tpl.type} data-testid="evc-open-impact-template">
                      {fill(L.openImpactTemplate ?? '', { type: tpl.type })}{' '}
                      <strong className="evc-open-confirm-num">
                        {fill(L.openImpactTemplateName ?? '{{name}} v{{revision}}', {
                          name: tpl.name,
                          revision: tpl.revision,
                        })}
                      </strong>
                    </li>
                  ))}
                {onLoadUpwardMissing && (
                  <EvalUpwardMissingItem labels={L} load={onLoadUpwardMissing} target={cycle} />
                )}
                <li>{L.openImpactPolicyHold}</li>
                <li>{L.openImpactPolicyEdit}</li>
              </ul>
            </div>
          ) : (
            <div className="evc-open-confirm-policy" data-testid="evc-open-confirm-policy">
              <div className="evc-open-confirm-policy-title">{L.openConfirmPolicyTitle}</div>
              <ul className="evc-open-confirm-policy-list">
                <li>{L.openConfirmPolicyNotify}</li>
                <li>{L.openConfirmPolicyHold}</li>
                <li>{L.openConfirmPolicyEdit}</li>
              </ul>
            </div>
          )}

          <label className={`evc-open-confirm-check${checked ? ' is-on' : ''}`}>
            <input
              type="checkbox"
              className="evc-open-confirm-input"
              checked={checked}
              disabled={submitting}
              onChange={(e) => setChecked(e.target.checked)}
              data-testid="evc-open-confirm-check"
            />
            <span className={`evc-member-check${checked ? ' is-on' : ''}`} aria-hidden="true" />
            <span className="evc-open-confirm-check-label">
              {!withImpact
                ? L.openConfirmCheck
                : num(impact.data?.targetCount) == null
                  ? L.openImpactCheckFailed
                  : fill(L.openImpactCheck ?? '', { count: num(impact.data?.targetCount) })}
            </span>
          </label>

          {failure && (
            <div ref={revealIfHidden} className="evc-open-confirm-error" role="alert" data-testid="evc-open-confirm-error">
              <div>{failure.text}</div>
              {failure.reason && <div data-testid="evc-open-confirm-reason">{failure.reason}</div>}
            </div>
          )}
        </div>
    </ModalShell>
  );
}

// datetime-local 값 정규화: 날짜만 저장돼 있으면 기본 시각 부여, 이미 datetime 이면 분까지 자름
function toLocalInput(v, defTime) {
  if (!v) return '';
  if (v.includes('T')) return v.slice(0, 16);
  return `${v}T${defTime}`;
}

// §4.1.2-A 진행 중 단계 일정 인라인 수정 모달
/**
 * §4.1.2-A 진행 중 단계 일정 인라인 수정 모달.
 *
 * [PW-529 ③-c] `onGoToReportReview` — 「결과 발송」이 무엇을 하는 자리인지 적고,
 * 실제로 보내는 화면(리포트 검수)으로 보낸다. 진행 중 사이클이라 갈 대상이 특정된다.
 */
export function ScheduleEditModal({
  cycle,
  labels: L,
  onCancel,
  onSave,
  onGoToReportReview,
  isScheduleStartReached,
  isScheduleEndReached,
  pastPhaseEndExtendable = false,
  onLoadPending,
  startedPhaseIds = null,
  /** 연 순간 이미 고쳐 넣은 값 — `{ [단계 id]: { start?, end? } }`. 평가 시안 `cycle-list.html?modal=schedule-save-confirm` 처럼 «바뀐 뒤» 모습으로 연다. */
  initialEdits = null,
  /** 넘기면 «바뀌는 단계» 확인 창이 열린 채로 뜬다(바뀐 단계가 있을 때만). */
  initialConfirm = false,
  /** 'grid' 면 평가 시안 cycle-list--schedule-edit.html 처럼 «단계 / 시작 / 종료» 격자 표. 기본 'cards' 는 종전 카드 줄. */
  layout = 'cards',
  displayText = (_kind, text) => text,
}) {
  const grid = layout === 'grid';
  const rs = cycle.reviewSequence ?? { order: [], enabled: {}, schedule: {} };
  const phases = (rs.order ?? []).filter((id) => rs.enabled?.[id] !== false);
  // 연 순간의 값. PW-602 — 「무엇이 바뀌었나」를 이것과 견준다. 입력 칸과 «같은 정규화»
  // (`toLocalInput`)를 거친 값이라, 날짜만 저장된 단계를 안 건드려도 바뀐 것으로 잡히지 않는다.
  const [initialRows] = useState(() => {
    const init = {};
    for (const id of phases) {
      const s = rs.schedule?.[id] ?? {};
      init[id] = {
        start: toLocalInput(s.start, '09:00'),
        end: toLocalInput(s.end, '18:00'),
      };
    }
    return init;
  });
  const [rows, setRows] = useState(() => {
    if (!initialEdits) return initialRows;
    const next = { ...initialRows };
    for (const id of Object.keys(initialEdits)) {
      if (next[id]) next[id] = { ...next[id], ...initialEdits[id] };
    }
    return next;
  });

  /**
   * [PW-1461 · 정책 §6.5] 완료된 단계 — 저장된 종료 일시가 이미 지난 단계. [PW-4110] 시작은 고칠 수
   * 없고 종료만 지금 이후로 늘린다(서버도 같은 규칙으로 거절한다). 판정은 «연 순간의 값»으로 한다 — 고쳐 넣는 값으로 재면 종료를
   * 어제로 바꾼 순간 그 줄이 잠겨 되돌릴 수 없다. 서버와 같은 시간대로 재는 판정은 소비 측이
   * 넘긴다(`isScheduleEndReached`). 안 넘기면 이 브라우저의 시계로 본다.
   */
  const isDone = (id) =>
    typeof isScheduleEndReached === 'function'
      ? isScheduleEndReached(initialRows[id]?.end)
      : isPastScheduleEnd(initialRows[id]?.end);
  /** [PW-2077 · 정책 §4.5] 연 순간 시작했고 아직 안 끝난 단계 — 종료를 당기면 미제출 인원을 적는다. */
  const isRunning = (id) =>
    !isDone(id) &&
    ((Array.isArray(startedPhaseIds) && startedPhaseIds.includes(id)) ||
      (typeof isScheduleStartReached === 'function'
        ? isScheduleStartReached(initialRows[id]?.start)
        : isPastScheduleStart(initialRows[id]?.start)));

  /** [PW-1461 · 정책 §4.5] 겹침 판정은 마법사 3단계와 같은 모듈을 쓴다. */
  const rowList = (r) =>
    phases.map((id) => ({ id, name: cyclePhaseName(id, phases, L), ...r[id] }));
  const overlapIds = overlapIdsOf(getOverlapPairs(rowList(rows)));
  const [overlapAlert, setOverlapAlert] = useState(null);

  /**
   * [PW-4110 · 정책 §4.1-C «PW-4110» · §6.5] 마감이 지난 단계는 종료만 늘린다 — 고친 종료가 지금보다
   * 앞(또는 빈 값)이면 저장을 막고 그 칸 아래에 적는다. 고치지 않은 줄은 보지 않는다.
   */
  const endReached = (v) =>
    typeof isScheduleEndReached === 'function' ? isScheduleEndReached(v) : isPastScheduleEnd(v);
  const endOnly = (id) => pastPhaseEndExtendable && isDone(id);
  const [serverPastEndId, setServerPastEndId] = useState(null);
  const pastEndBad = (id) =>
    serverPastEndId === id ||
    (endOnly(id) &&
      (rows[id]?.end ?? '') !== (initialRows[id]?.end ?? '') &&
      (!rows[id]?.end || endReached(rows[id].end)));
  const todayIso = (() => {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  })();
  const endMinOf = (id) => {
    const start = (rows[id]?.start || '').slice(0, 10) || undefined;
    if (!endOnly(id)) return start;
    return start && start > todayIso ? start : todayIso;
  };

  const setField = (id, field, value) => {
    if (isDone(id) && (field === 'start' || !pastPhaseEndExtendable)) return;
    if (serverPastEndId === id) setServerPastEndId(null);
    const next = { ...rows, [id]: { ...rows[id], [field]: value } };
    setRows(next);
    // 편집으로 «전에 없던» 겹침이 생긴 순간에만 알린다 — 막지 않는다.
    const fresh = freshOverlapPairs(rowList(rows), rowList(next));
    if (fresh.length > 0) setOverlapAlert(fresh);
  };

  const invalid = phases.filter((id) => {
    const r = rows[id];
    return r?.start && r?.end && new Date(r.end) < new Date(r.start);
  });
  const pastEndInvalid = phases.filter((id) => pastEndBad(id));
  const hasError = invalid.length > 0 || pastEndInvalid.length > 0;

  /**
   * [PW-614 · 정책 §5.2.1-A] 지난 날짜는 «알리되 막지 않는다».
   *
   * 🔴 **대상 기간(`cycle.startDate`~`endDate`)과 견주지 않는다.** 그 두 날짜는 «무엇을
   * 평가하는가»이고 단계 일정은 «언제 진행하는가»라, 단계 일정이 대상 기간 뒤에 놓이는
   * 것이 기본값이다(기준점 D0 = 대상 기간 종료 다음 날). 대상 기간 안으로 가두면 기본값으로
   * 만든 사이클이 전부 저장 불가가 된다. 정책도 「대상 기간 초과를 경고하지 않는다」이다.
   *
   * 판정과 「평가지를 갖는 단계」 목록은 마법사 3단계와 **같은 모듈**을 쓴다.
   */
  const isPast = (id) => isPastScheduleStart(rows[id]?.start);

  /**
   * [PW-1054] 「저장하면 평가지가 잠깁니다」는 «지난 날짜» 배지와 기준이 다르다. 평가지를
   * 잠그는 서버는 **시작 시각**(회사 시간대)이 지났는지로 잠근다 — 오늘 09:00 시작을 10:00 에
   * 저장하면 잠기는데, 날짜로만 보면 안내가 안 뜬다. 그 판정은 서버와 같은 시간대를 아는
   * 소비 측이 넘긴다. 넘기지 않으면 종전대로 날짜로 본다.
   */
  const willLockOnSave = (id) =>
    typeof isScheduleStartReached === 'function'
      ? isScheduleStartReached(rows[id]?.start)
      : isPast(id);

  /**
   * [PW-585 · 정책 §6.10.3] 일정을 미루면 «이미 매달아 둔» 리마인더가 단계 시작보다
   * 앞으로 밀려 영영 안 나갈 수 있다. 창을 여는 사람은 날짜만 보고 있어서 그 사실을
   * 모른다 — 그 단계 줄에서 알린다. 저장은 막지 않는다(§5.2.1 「저장은 허용」).
   * 판정은 마법사 3단계와 **같은 모듈**을 쓴다.
   */
  const strandedReminders = (id) =>
    countRemindersBeforePhaseStart(rs.reminders?.[id], rows[id]);

  /**
   * PW-614 — 저장이 끝난 뒤에 닫는다. 소비 측(`handleSaveSchedule`)이 결과를 기다리므로
   * 여기서는 그 프로미스를 붙들어 «저장 중»을 그리고, 실패하면 창을 연 채 사유를 적는다.
   * 종전에는 던져 놓고 바로 닫혀 고쳐 넣던 일시가 오류 뜨기 전에 이미 사라졌다.
   */
  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState('');
  /* 🔴 단발 보장은 `saving` «상태»로는 못 한다. 한 틱 안에 들어온 두 번째 클릭은 아직
     리렌더 전이라 `saving` 이 false 로 보이고, 버튼의 `disabled` 도 아직 안 붙어 있다.
     즉시 값이 바뀌는 ref 로 잠근다. */
  const inFlight = useRef(false);

  /**
   * PW-602 (커트 결정 2026-09-18) — [일정 저장]은 곧바로 저장하지 않고, 바뀐 단계만 모아
   * «이전 → 변경»을 보여 주는 확인 창을 한 번 더 띄운다. 일정은 담당자 알림과 평가지 잠금으로
   * 곧장 이어져, 여러 칸을 고치다 뜻하지 않은 칸까지 바뀐 채 저장되면 알림이 이미 나간 뒤다.
   * 아무것도 안 바꿨으면 물을 것도 저장할 것도 없으니 창 없이 닫는다(알림도 안 나간다).
   */
  const changed = phases.filter(
    (id) =>
      (rows[id]?.start ?? '') !== (initialRows[id]?.start ?? '') ||
      (rows[id]?.end ?? '') !== (initialRows[id]?.end ?? ''),
  );
  const [confirming, setConfirming] = useState(() => !!initialConfirm && changed.length > 0);

  const requestSave = () => {
    if (hasError || inFlight.current) return;
    if (changed.length === 0) {
      onCancel();
      return;
    }
    setSaveFailed('');
    setConfirming(true);
  };

  const handleSave = async () => {
    if (hasError || inFlight.current) return;
    inFlight.current = true;
    const schedule = {};
    for (const id of phases) {
      schedule[id] = { start: rows[id].start || null, end: rows[id].end || null };
    }
    setSaving(true);
    setSaveFailed('');
    try {
      await onSave(cycle.id, schedule);
    } catch (e) {
      // [PW-4110 · 정책 §4.1-C «PW-4110»] 마감 지난 단계의 종료가 저장 사이 지금보다 앞이 됐다 — 고친 값은 두고 그 칸 아래에 적는다.
      if (e?.pastEndPhaseId && phases.includes(e.pastEndPhaseId)) {
        setServerPastEndId(e.pastEndPhaseId);
        setConfirming(false);
        setSaving(false);
        inFlight.current = false;
        return;
      }
      // 사유는 «누른 자리 옆»에 적는다 — 토스트는 스쳐 지나가고, 그때 창은 이미 닫힌 뒤였다.
      // [PW-1461 · 정책 §6.5] 화면의 날짜는 원래 값으로 되돌린다 — 저장되지 않은 날짜가 남아
      // 있으면 그것이 저장된 일정인 줄 안다. 확인 창은 걷는다.
      setRows(initialRows);
      setConfirming(false);
      // 앱이 이미 알린 실패(이용 정지 등)는 옆 글을 겹쳐 쓰지 않는다(PW-2907).
      setSaveFailed(appFailureText(e, L.scheduleSaveFailed ?? L.submitFailed));
      setSaving(false);
      inFlight.current = false;
    }
    // 성공하면 소비 측이 이 창을 걷어 간다. 여기서 `setSaving(false)` 를 부르면
    // 이미 사라진 컴포넌트에 상태를 쓰게 된다.
  };

  /* 🔴 확인 창은 일정 창(공용 창 틀)의 «형제»로 둔다. 포털 안의 클릭도 React 트리를 따라
     올라가므로, 창 틀 안에 두면 확인 창 막을 누른 클릭이 일정 창의 막까지 올라가 고쳐 넣던
     일정 창이 통째로 닫힌다. 확인 창이 떠 있는 동안에는 일정 창이 Esc·막 클릭을 받지 않는다
     (busy) — Esc 한 번에 밑의 일정 창이 닫히면 고쳐 넣던 값이 사라진다. */
  return (
    <>
      <ModalShell
        title={L.editScheduleTitle}
        description={displayText('evalCycleName', cycle.name)}
        titleId="evc-schedule-modal-title"
        closeLabel={L.close}
        onClose={onCancel}
        busy={saving || confirming || !!overlapAlert}
        zIndex={1000}
        className="evc-shell is-wide"
        testId="evc-schedule-modal"
        footer={
          <>
            <button
              type="button"
              className="tl-group-modal-btn tl-group-modal-btn-secondary"
              onClick={onCancel}
              disabled={saving}
      >
              {L.cancel}
            </button>
            <button
              type="button"
              className="tl-group-modal-btn tl-group-modal-btn-primary"
              disabled={hasError || saving}
              onClick={requestSave}
              data-testid="evc-sched-save"
            >
              {L.editScheduleSave}
            </button>
          </>
        }
      >
        <div className="evc-sched-modal-body">
        <div className="evc-sched-modal-note">{L.editScheduleNote}</div>
        {/* [PW-529 ③-b·③-c] 마법사 3단계와 «같은 문안» 이되, 링크는 여기에만 산다. */}
        {L.shareGuide && (
          <div className="evc-sched-modal-note" data-testid="evc-sched-modal-share-guide">
            {L.shareGuide}
            {onGoToReportReview && (
              <button
                type="button"
                className="evc-linkish"
                onClick={onGoToReportReview}
                data-testid="evc-sched-modal-share-link"
              >
                {L.shareGuideLink}
              </button>
            )}
          </div>
        )}
        <div className={`evc-sched-modal-list${grid ? ' is-grid' : ''}`}>
          {/* 격자 표 머리 — 줄마다 붙던 «시작 일시 / 종료 일시» 이름을 여기 한 번만 적는다. */}
          {grid && (
            <div className="evc-sched-modal-gridhead" aria-hidden="true">
              <span>{L.s3ColPhase}</span>
              <span>{L.startDateTime ?? L.startDate}</span>
              <span>{L.endDateTime ?? L.endDate}</span>
            </div>
          )}
          {phases.map((id, i) => {
            const bad = invalid.includes(id);
            const past = isPast(id);
            const done = isDone(id);
            const parallel = overlapIds.has(id);
            return (
              <div
                key={id}
                className={`evc-sched-modal-row${bad ? ' is-bad' : ''}${done ? ' is-done' : ''}${parallel ? ' has-overlap' : ''}`}
                data-testid={`evc-sched-row-${id}`}
              >
                <div className="evc-sched-modal-phase">
                  <span className="evc-sched-modal-num">{i + 1}</span>
                  <span className="evc-sched-modal-name">
                    {cyclePhaseName(id, phases, L)}
                  </span>
                  {/* [PW-614] 마법사 3단계와 같은 배지. 알리기만 하고 저장은 막지 않는다. */}
                  {past && !done && (
                    <DpStatusBadge
                      className="evc-mode-badge is-warn"
                      data-testid={`evc-sched-modal-past-${id}`}>
                      {L.schedulePastBadge}
                    </DpStatusBadge>
                  )}
                  {/* [PW-1461 · 정책 §4.5] 다른 단계와 기간이 겹치는 줄 — 보라 배지. */}
                  {parallel && (
                    <DpStatusBadge
                      className="evc-status-badge tone-info"
                      data-testid={`evc-sched-modal-parallel-${id}`}>
                      {L.badgeParallel}
                    </DpStatusBadge>
                  )}
                </div>
                <div className="evc-sched-modal-fields">
                  <label className="evc-sched-modal-field">
                    <span>{L.startDateTime ?? L.startDate}</span>
                    <SchedDateTime
                      value={rows[id]?.start ?? ''}
                      field="start"
                      onChange={(v) => setField(id, 'start', v)}
                      dateLabel={L.startDate}
                      timeLabel={L.startTime}
                      testId={`evc-sched-start-${id}`}
                      disabled={done}
                    />
                    {/* [PW-435 ①] 위자드 3단계와 **같은 표기**. 같은 값을 두 화면이
                        다르게 보이면 그 자체가 혼선이다. */}
                    <span
                      className="evc-sched-stamp"
                      data-testid={`evc-sched-modal-stamp-start-${id}`}
                    >
                      <span className="evc-sched-stamp-tag">{L.scheduleStampStart}</span>
                      {stampScheduleInputLine(rows[id]?.start, L)}
                    </span>
                  </label>
                  <span className="evc-sched-modal-tilde">{rangeMark()}</span>
                  <label className="evc-sched-modal-field">
                    <span>{L.endDateTime ?? L.endDate}</span>
                    <SchedDateTime
                      value={rows[id]?.end ?? ''}
                      field="end"
                      min={endMinOf(id)}
                      onChange={(v) => setField(id, 'end', v)}
                      dateLabel={L.endDate}
                      timeLabel={L.endTime}
                      testId={`evc-sched-end-${id}`}
                      disabled={done && !pastPhaseEndExtendable}
                      invalid={pastEndBad(id)}
                    />
                    <span
                      className="evc-sched-stamp is-end"
                      data-testid={`evc-sched-modal-stamp-end-${id}`}
                    >
                      <span className="evc-sched-stamp-tag">{L.scheduleStampEnd}</span>
                      {stampScheduleInputLine(rows[id]?.end, L)}
                    </span>
                  </label>
                </div>
                {pastEndBad(id) && L.schedulePastEndNotFuture && (
                  <FieldError data-testid={`evc-sched-modal-past-end-${id}`}>
                    {L.schedulePastEndNotFuture}
                  </FieldError>
                )}
                {bad && <div className="evc-sched-modal-err">{L.editScheduleOrderErr}</div>}
                {done && (
                  <div
                    className="evc-sched-modal-locked"
                    data-testid={`evc-sched-modal-done-${id}`}
                  >
                    {pastPhaseEndExtendable
                      ? L.schedulePhaseEndOnly ?? L.schedulePhaseDoneLocked
                      : L.schedulePhaseDoneLocked}
                  </div>
                )}
                {/* [PW-614] 지난 날짜가 그냥 지난 날짜가 아닌 단계 — 시작일이 도래하면 그
                    단계 평가지가 잠긴다(PW-535 잠금의 L1). 평가지가 없는 단계
                    (캘리브레이션·요약 검수·결과 발송)에는 잠길 것이 없어 적지 않는다. */}
                {L.scheduleReminderBeforeStartWarn && strandedReminders(id) > 0 && (
                  <div
                    className="evc-sched-modal-warn"
                    data-testid={`evc-sched-modal-reminder-before-start-${id}`}
                  >
                    {String(L.scheduleReminderBeforeStartWarn).replace(
                      '{{count}}',
                      String(strandedReminders(id)),
                    )}
                  </div>
                )}
                {!done && willLockOnSave(id) && phaseHasTemplate(id) && (
                  <div
                    className="evc-sched-modal-warn"
                    data-testid={`evc-sched-modal-lock-note-${id}`}
                  >
                    {L.schedulePastLockNote}
                  </div>
                )}
              </div>
            );
          })}
        </div>
          {/* PW-614 — 실패 사유는 «누른 자리 옆»(버튼 바로 위)에 남긴다. 토스트는 스쳐 지나간다. */}
          {saveFailed && (
            <span className="evc-sched-modal-err" data-testid="evc-sched-save-failed">
              {saveFailed}
            </span>
          )}
    </div>
      </ModalShell>
    {confirming && (
      <ScheduleChangeConfirm
        rows={changed.map((id) => ({
          id,
          name: cyclePhaseName(id, phases, L),
          before: initialRows[id],
          after: rows[id],
        }))}
        labels={L}
        saving={saving}
        isRunning={isRunning}
        onLoadPending={onLoadPending}
        onConfirm={handleSave}
        onCancel={() => {
          if (!saving) setConfirming(false);
        }}
      />
    )}
    {/* [PW-1461 · 정책 §4.5] 겹침 안내 — 일정 창의 «형제»(위 확인 창과 같은 이유). */}
    <EvalScheduleOverlapAlert
      pairs={overlapAlert}
      labels={L}
      onClose={() => setOverlapAlert(null)}
    />
    </>
  );
}

function StatusBadge({ status, label }) {
  const meta = STATUS_META[status] ?? STATUS_META.draft;
  return <DpStatusBadge className={`evc-status-badge tone-${meta.tone}`}>{label}</DpStatusBadge>;
}

/**
 * 이 사이클이 실제로 거치는 단계. 서버가 `lifecycle` 을 내려주면 그대로 쓰고(리뷰 종류·단계
 * ON/OFF 반영), 없으면 종래 고정 체인으로 폴백한다. draft 는 스테퍼에 표시하지 않는다.
 */
/** 리뷰 작성 구간의 단계 → 이름. 서버가 `reviewPhase`·`nextReviewPhase` 로 준다 (pivit-work PW-2583). */
function reviewPhaseLabel(phase, L) {
  if (phase === 'peer') return L.statusPeerReview;
  if (phase === 'upward') return L.statusUpwardReview;
  if (phase === 'leader') return L.statusLeaderReview;
  return null;
}

/**
 * peer_review 는 '리뷰 작성' 단계로, 동료·상향·하향 리뷰가 한 단계씩 열린다 — 서버가 준 `reviewPhase`
 * (지금 열린 단계)의 이름을 쓴다. 이 값이 없는 데이터(미리보기)만 아래처럼 리뷰 종류로 가른다:
 * 동료 리뷰를 안 쓰는 사이클에서 '동료 리뷰'라고 부르면 사실과 다르므로 '하향 리뷰'로 부른다.
 */
function statusLabel(cycle, status, L) {
  if (status === 'peer_review') {
    const named = reviewPhaseLabel(cycle?.reviewPhase, L);
    if (named) return named;
  }
  if (
    status === 'peer_review' &&
    Array.isArray(cycle?.reviewTypes) &&
    !cycle.reviewTypes.includes('peer')
  ) {
    return L.statusLeaderReview;
  }
  return L[STATUS_META[status]?.key ?? 'statusDraft'];
}

/** 다음에 열릴 단계 이름 — 리뷰 작성 구간 안에서 넘기면 그 단계, 아니면 다음 사이클 상태. */
function nextStageLabel(cycle, L) {
  // [pivit-work PW-2583] 저장 순서의 단계 줄이 있으면 바로 다음 칸의 이름 — 리뷰 칸이면 그 칸의 리뷰 이름이다.
  const line = Array.isArray(cycle?.stageSteps) ? cycle.stageSteps : null;
  const next = line && typeof cycle?.stageIndex === 'number' ? line[cycle.stageIndex + 1] : null;
  if (next) return reviewPhaseLabel(next.reviewPhase, L) ?? statusLabel(cycle, next.status, L);
  return reviewPhaseLabel(cycle?.nextReviewPhase, L) ?? statusLabel(cycle, cycle?.nextStatus, L);
}

function stepsOf(cycle) {
  const server = Array.isArray(cycle?.lifecycle) ? cycle.lifecycle : null;
  const steps = (server ?? LIFECYCLE).filter((s) => s !== 'draft');
  return steps.length > 0 ? steps : LIFECYCLE;
}

/**
 * [pivit-work PW-2583 · 정책 §4.1-B] 카드 단계 칸 — 서버가 준 저장 순서의 단계 줄(`stageSteps`)이 있으면 그 순서로,
 * 리뷰 단계(동료·상향·하향)마다 칸이 하나씩 선다. 셋 다 서버 상태값이 `peer_review` 라 상태값만으로 합치면
 * 붙어 있는 «동료 리뷰 · 하향 리뷰»가 한 칸이 되어 하나가 안 보였다(11-13 dev 확인). 리뷰 이름이 없는 옛 줄만 합친다.
 * 칸마다 `{ status, phases, from, to }` — `from~to` 는 단계 줄의 자리(지금 칸은 `stageIndex` 로 찾는다).
 */
function stepItemsOf(cycle) {
  const line = Array.isArray(cycle?.stageSteps) ? cycle.stageSteps : null;
  if (!line?.length) return stepsOf(cycle).map((s, i) => ({ status: s, phases: [], from: i, to: i, key: s }));
  const items = [];
  line.forEach((st, i) => {
    if (st.status === 'draft') return;
    const last = items[items.length - 1];
    if (last && last.status === st.status && !st.reviewPhase && !last.phases.length) {
      if (st.reviewPhase) last.phases.push(st.reviewPhase);
      last.to = i;
    } else {
      items.push({ status: st.status, phases: st.reviewPhase ? [st.reviewPhase] : [], from: i, to: i, key: `${st.status}-${i}` });
    }
  });
  return items;
}

/** 그 칸을 부를 때의 사이클 — 지금 리뷰가 그 칸에 없으면 그 칸의 첫 리뷰 이름·일정으로 부른다. */
function cycleForItem(cycle, item) {
  if (item.status !== 'peer_review' || !item.phases.length || item.phases.includes(cycle?.reviewPhase)) return cycle;
  return { ...cycle, reviewPhase: item.phases[0] };
}

/**
 * PW-1461 · 정책 §4.1-A — 카드 단계(사이클 상태) → 그 단계의 일정이 담긴 위자드 단계 id.
 * 리뷰 작성(`peer_review`)은 동료·상향·하향이 함께 도는 자리라 켜진 것들의 일정을 합친다.
 */
const STEP_SCHEDULE_PHASES = {
  self_review: ['self'],
  peer_assign: ['peer_confirm'],
  peer_review: ['peer', 'upward', 'leader', 'manager'],
  calibration: ['calibration'],
  report_review: ['report_review'],
  hr_review: ['share'],
};

const REVIEW_PHASE_SCHEDULE = {
  peer: ['peer'],
  upward: ['upward'],
  leader: ['leader', 'manager'],
};

/** 이 단계의 일정 `{ start, end }`(날짜 'YYYY-MM-DD') — 없으면 null. */
function stepScheduleOf(cycle, status) {
  const rs = cycle?.reviewSequence;
  const schedule = rs?.schedule ?? {};
  // 리뷰 작성 칸은 그 칸이 부르는 단계의 일정만 — 이름은 «상향 리뷰»인데 하향 일정까지 합치면 틀린다.
  const phaseIds = status === 'peer_review' ? REVIEW_PHASE_SCHEDULE[cycle?.reviewPhase] : null;
  const base = phaseIds ?? STEP_SCHEDULE_PHASES[status] ?? [];
  // [PW-3794] 하향 칸은 2차 이후(`leader_2`·옛 `manager_2`)까지 — 1차 일정만 합치면 하향 기간이 1차에서 끝난 것처럼 보인다.
  const rounds = base.includes('leader')
    ? Object.keys(schedule).filter((id) => /^(?:leader|manager)_\d+$/.test(id))
    : [];
  const ids = [...base, ...rounds].filter((id) => rs?.enabled?.[id] !== false);
  const day = (v) => (typeof v === 'string' && v.length >= 10 ? v.slice(0, 10) : '');
  let start = '';
  let end = '';
  for (const id of ids) {
    const st = day(schedule[id]?.start);
    const en = day(schedule[id]?.end);
    if (st && (!start || st < start)) start = st;
    if (en && (!end || en > end)) end = en;
  }
  return start || end ? { start, end } : null;
}

/**
 * 단계 말풍선 — 단계 이름 + 진행 수치(소비 측이 `cycle.stageProgress[status] = { done, total }` 를
 * 실었을 때만) + 일정. 목록 카드에 단계별 수치가 없으면 일정만 적는다.
 */
function stepTooltipText(cycle, status, L) {
  const lines = [statusLabel(cycle, status, L)];
  const prog = cycle?.stageProgress?.[status];
  if (prog && typeof prog.done === 'number' && typeof prog.total === 'number') {
    lines.push(`${prog.done}/${prog.total}`);
  }
  const sch = stepScheduleOf(cycle, status);
  lines.push(sch ? dayInText(`${sch.start} ~ ${sch.end}`) : L.stepNoSchedule);
  return lines.join('\n');
}

/**
 * 단계 표시. `onSelectStep` 을 주면(초안이 아닌 카드) 단계마다 버튼이 되어 누르면 그 단계를 넘기고,
 * 마우스를 올리면 진행 수치·일정 말풍선을 띄운다(정책 §4.1-A · §4.3 단계 타임라인 클릭).
 * 안 주면 종래처럼 읽기 전용 그림이다(보조기기에는 숨긴다 — 상태 배지가 같은 말을 한다).
 */
function LifecycleStepper({ cycle, status, steps = LIFECYCLE, items: givenItems, labels: L, onSelectStep }) {
  const items = givenItems ?? steps.map((s, i) => ({ status: s, phases: [], from: i, to: i, key: s }));
  const at = typeof cycle?.stageIndex === 'number' && givenItems ? cycle.stageIndex : null;
  const currentIdx =
    at !== null ? items.findIndex((it) => it.from <= at && at <= it.to) : items.findIndex((it) => it.status === status);
  const clickable = typeof onSelectStep === 'function';
  return (
    <div className="evc-stepper" aria-hidden={clickable ? undefined : 'true'}>
      {items.map((item, i) => {
        const s = item.status;
        const itemCycle = cycleForItem(cycle, item);
        const state = currentIdx < 0 ? 'future' : i < currentIdx ? 'past' : i === currentIdx ? 'current' : 'future';
        const label = statusLabel(itemCycle, s, L);
        if (!clickable) {
          return (
            <div key={item.key} className={`evc-step is-${state}`}>
              <span className="evc-step-dot">{state === 'past' && <CheckGlyph size={10} strokeWidth={2.6} />}</span>
              <span className="evc-step-label">{label}</span>
            </div>
          );
        }
        return (
          <Tooltip key={item.key} content={stepTooltipText(itemCycle, s, L)}>
            <button
              type="button"
              className={`evc-step is-${state} is-clickable`}
              aria-label={label}
              aria-current={state === 'current' ? 'step' : undefined}
              data-testid={`evc-step-${s}`}
              onClick={(e) => {
                e.stopPropagation();
                onSelectStep(s, itemCycle);
              }}
            >
              {/* PW-2683 — 시안 admin_cycles: 끝난 단계는 초록 점 안 체크, 지금 단계는 초록 고리 + 굵은 이름. */}
              <span className="evc-step-dot">{state === 'past' && <CheckGlyph size={10} strokeWidth={2.6} />}</span>
              <span className="evc-step-label">{label}</span>
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}

const STALE_DRAFT_MS = 90 * 24 * 60 * 60 * 1000;
/** 위자드 초안이고, 마지막 저장이 90일 이상 전인가. 저장 시각이 없으면 접지 않는다. */
function isStaleDraft(cycle, now = Date.now()) {
  if (cycle?.status !== 'draft' || !cycle.draftState || !cycle.draftSavedAt) return false;
  const t = new Date(cycle.draftSavedAt).getTime();
  return Number.isFinite(t) && now - t >= STALE_DRAFT_MS;
}

function CycleCard({ cycle, labels: L, displayText = (_kind, text) => text, onManage, onOpen, onAdvance, advancing = false, onViewResults, onHold, onResume, resuming = false, onEditSchedule, onResumeDraft, onDeleteDraft, onOpenStage, readOnly = false, draftManageHidden = false }) {
  // 요금제를 내려 평가가 읽기 전용이면 바꾸는 버튼(재개 · 이어 쓰기 · 초안 삭제 · 오픈 · 일시 중단 · 다음 단계)을 그리지 않는다 — 보기 · 결과 · 관리는 남는다
  // (pivit-work PW-3260 · spec-billing §6.3.8 ①). 접근 권한 «보기» 단계(pivit-work PW-3286)도 같은 readOnly 로 들어오고,
  // 그때는 준비 중 사이클의 [관리](설정 고치기 창)까지 숨긴다(draftManageHidden).
  const isDraft = cycle.status === 'draft';
  /**
   * PW-440 — 「작성하다 만 초안」인가.
   *
   * 🔴 앱에서 `draft` 는 두 가지다 — 6단계를 다 통과해 «생성»까지 누른 «준비 중»
   * 사이클과, 위자드를 채우다 만 초안. **가르는 근거는 `draftState` 의 유무**다.
   * 둘을 같이 다루면 준비 중 사이클에서 「오픈」이 사라지고(§5.1 검증을 거친 사이클을
   * 열 길이 없어진다), 반대로 초안에 「오픈」을 두면 필수값 미완 사이클이 목록에서
   * 곧장 열려 단계별 검증이 통째로 무력해진다.
   */
  const isWizardDraft = isDraft && !!cycle.draftState && !!onResumeDraft;
  /* PW-1989 — 위자드 초안의 대상·리뷰 종류는 사이클 칸이 아니라 마지막 저장본(`draftState`)에 있다.
     사이클 칸은 오픈 전까지 기본값(셀프·하향)이고 참여자도 없어 「대상 0명」이 된다.
     요약 칸이 생기기 전에 저장한 초안은 인원을 모르므로 「대상 N명」을 빼고 그린다. */
  const savedDraft = isWizardDraft ? cycle.draftState : null;
  const cardReviewTypes =
    (Array.isArray(savedDraft?.reviewTypes) ? savedDraft.reviewTypes : null) ?? cycle.reviewTypes;
  const cardMemberCount = savedDraft
    ? (typeof savedDraft.targetCount === 'number' ? savedDraft.targetCount : null)
    : (cycle.participantCount ?? 0);
  const isDone = cycle.status === 'done';
  const isOnHold = cycle.status === 'on_hold';
  // 진행 중(active): draft·done·on_hold·회수·비상정지가 아닌 모든 단계
  const isActive =
    !isDraft && !isDone && !isOnHold &&
    cycle.status !== 'revoked' && cycle.status !== 'emergency_stopped';

  return (
    <section className="evc-card evc-cycle-card" data-testid="evc-cycle-card">
      <div className="evc-card-top">
        <div className="evc-card-head">
          <h3 className="evc-card-name">{displayText('evalCycleName', cycle.name)}</h3>
          {/* PW-440 — 작성 중 초안과 «준비 중»(6단계를 다 통과해 만들어 둔) 사이클은 같은
              `draft` 상태를 쓴다. 배지까지 같은 글자면 목록에서 둘을 가릴 수 없다 —
              카드 전체에서 가장 먼저 읽히는 자리라 여기서 갈라 준다. */}
          <StatusBadge
            status={cycle.status}
            label={isWizardDraft ? L.statusWritingDraft : statusLabel(cycle, cycle.status, L)}
          />
          {cycle.pendingCount > 0 && (
            <span className="evc-pending">{fill(L.pending, { count: cycle.pendingCount })}</span>
          )}
        </div>
        <div className="evc-card-meta">
          <span>{L.period}: {spanText(dayInText(cycle.startDate), dayInText(cycle.endDate))}</span>
          {cardMemberCount !== null && (
            <>
              <span className="evc-dot">·</span>
              <span data-testid="evc-card-members">{fill(L.members, { count: cardMemberCount })}</span>
            </>
          )}
          {/* PW-1116 평가 종류는 칩 줄을 따로 쓰지 않고 기간·대상 줄 끝에 글로 붙인다. */}
          {Array.isArray(cardReviewTypes) && cardReviewTypes.length > 0 && (
            <>
              <span className="evc-dot">·</span>
              <span className="evc-card-types" data-testid="evc-card-types">
                {cardReviewTypes.map((t) => L[REVIEW_TYPE_KEYS[t]] ?? t).join(' · ')}
              </span>
            </>
          )}
        </div>
      </div>

      {!isDraft && (
        <LifecycleStepper
          cycle={cycle}
          status={cycle.status}
          steps={stepsOf(cycle)}
          items={stepItemsOf(cycle)}
          labels={L}
          onSelectStep={onOpenStage ? (s, itemCycle) => onOpenStage(itemCycle ?? cycle, s) : undefined}
        />
      )}

      {/* §5.7.1: 진행 중 → 일시 중단(확인 모달), 일시 중단 → 재개(즉시). 회수·비상정지 대체.
          PW-1116 진행 중의 [일시 중단]은 안내 상자 없이 아래 버튼 줄 끝에 선다. */}
      {isOnHold && (
        <div className="evc-onhold-banner" data-testid="evc-onhold-banner">
          <span className="evc-onhold-icon"><PauseIcon size={14} /></span>
          <span className="evc-onhold-text">{L.onHoldBanner}</span>
          {!readOnly && (
            <Button
              className="evc-btn is-resume"
              onClick={() => onResume(cycle)}
              pending={resuming}
              pendingLabel={L.resuming}
              showPendingLabel={!!L.resuming}
              data-testid="evc-resume"
            >
              <PlayIcon size={14} /> {L.resume}
            </Button>
          )}
        </div>
      )}

      <div className="evc-card-actions">
        {/* PW-440 — 작성 중 초안에 완료율은 뜻이 없다(아직 아무도 평가하지 않는다).
            그 자리에 「어느 단계까지 갔고 언제 저장했나」를 적는다 — 초안이 여럿일 때
            어느 것을 이어야 할지 가리는 근거가 그 둘이다. */}
        {isWizardDraft ? (
          <div className="evc-draft-meta" data-testid="evc-draft-meta">
            {fill(L.draftCardMeta, {
              step: (cycle.draftStep ?? 0) + 1,
              total: WIZARD_STEP_COUNT,
              stamp: stampDateShort(cycle.draftSavedAt),
            })}
            {cycle.draftSavedByName ? ` · ${cycle.draftSavedByName}` : ''}
          </div>
        ) : (
          typeof cycle.completionPct === 'number' && (
            <div className="evc-completion">
              <span className="evc-completion-label">{L.completion}</span>
              <span className="evc-completion-value">{cycle.completionPct}%</span>
              {/* PW-2115 — 진행 현황 탭과 같은 진행바(디자이너 OKR 묶음 카드 진행바). */}
              <EvalProgressBar pct={cycle.completionPct} className="evc-completion-bar" testId="evc-completion-bar" />
            </div>
          )
        )}
        <div className="evc-card-buttons">
          {isWizardDraft && !readOnly && (
            <>
              <button
                type="button"
                className="evc-btn is-primary"
                onClick={() => onResumeDraft(cycle)}
                data-testid="evc-draft-resume"
              >
                {L.draftResume}
              </button>
              <button
                type="button"
                className="evc-btn is-ghost"
                onClick={() => onDeleteDraft(cycle)}
                data-testid="evc-draft-delete"
              >
                {L.draftDelete}
              </button>
            </>
          )}
          {isDraft && !isWizardDraft && !readOnly && (
            <button type="button" className="evc-btn is-primary" onClick={() => onOpen(cycle)} data-testid="evc-open">
              {L.open}
            </button>
          )}
          {/* [PW-2063 · 정책 §A·§5.7.2 R1] 위자드를 다 마친 초안(회수해 돌아온 사이클 포함)도 초안이라
              「초안 삭제」가 있다 — 고치려면 [관리], 다시 열려면 [오픈], 치우려면 이 버튼. */}
          {isDraft && !isWizardDraft && onDeleteDraft && !readOnly && (
            <button
              type="button"
              className="evc-btn is-ghost"
              onClick={() => onDeleteDraft(cycle)}
              data-testid="evc-draft-delete"
            >
              {L.draftDelete}
            </button>
          )}
          {/* PW-2683 — 시안 admin_cycles: 다음 단계로 넘기는 초록 버튼이 줄 맨 오른쪽(가장 마지막에 읽힘), 일시 중단이 맨 왼쪽. */}
          {isActive && !readOnly && (
            /* PW-2115 — 카드마다 주황이 반복되지 않게 다른 버튼과 같은 흰 버튼. 멈춘다는 무게는 누른 뒤 빨간 확인 창이 진다. */
            <button type="button" className="evc-btn is-ghost" onClick={() => onHold(cycle)} data-testid="evc-hold">
              <PauseIcon size={14} /> {L.hold}
            </button>
          )}
          {isDone ? (
            <button type="button" className="evc-btn is-ghost" onClick={() => onViewResults(cycle)} data-testid="evc-results">
              {L.viewResults}
            </button>
          ) : (
            /* PW-440 — 작성 중 초안에서 「관리」는 「이어서 작성」과 이름만 다른 같은
               동작이다. 둘을 나란히 두면 어느 쪽이 이어쓰기인지 가릴 수 없다. */
            /* 접근 권한 «보기»(PW-3286)면 준비 중 사이클의 [관리](설정 고치기 창)는 두지 않는다 — 진행 중 · 중단은 진행 현황으로 가기만 한다.
               요금제 읽기 전용(PW-3260)은 관리가 남는다. */
            !isWizardDraft && !(draftManageHidden && isDraft) && (
              <button type="button" className="evc-btn is-ghost" onClick={() => onManage(cycle)} data-testid="evc-manage">
                {L.manage}
              </button>
            )
          )}
          {(isActive || isOnHold) && cycle.reviewSequence && !readOnly && (
            <button
              type="button"
              className="evc-btn is-ghost"
              onClick={() => onEditSchedule(cycle)}
              data-testid="evc-edit-schedule"
            >
              {L.editSchedule}
            </button>
          )}
          {/* 오픈된 사이클을 다음 단계로 — 이 버튼이 없어 사이클이 첫 단계에 영구 정체했다.
              nextStatus 는 서버가 계산(리뷰 종류·단계 ON/OFF 반영). 마지막 단계면 숨긴다. */}
          {isActive && cycle.nextStatus && !readOnly && (
            // [PW-1007] 잠금은 캔버스가 쥔다(`advancing`) — 어필 확인 창을 거쳐 넘길 때는 이
            // 버튼이 아니라 창의 버튼이 요청을 내므로, 버튼이 스스로 잠그는 길로는 못 막는다.
            <Button
              className="evc-btn is-primary"
              pending={advancing}
              onClick={() => onAdvance(cycle)}
              data-testid="evc-advance"
            >
              {fill(L.advance, { stage: nextStageLabel(cycle, L) })}
            </Button>
          )}
        </div>
      </div>
    </section>
  );
}

/**
 * 이 캔버스의 기본 문구 — 사이클 관리 탭이 위자드를 한 단계만 열어 쓸 때(`singleStep`) 같은 문구를 넘기려고 내보낸다
 * (위자드는 문구를 이 캔버스에서 받는다). 평가 데모(`eval-demo/admin-cycle.jsx`)가 쓴다.
 */
export const EVAL_CYCLE_HR_DEFAULT_LABELS = DEFAULT_LABELS;

export default function EvalCycleHrCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  /** «+ 새 평가 사이클» 마법사 창 제목 오른쪽 «?» (pivit-work PW-2567). 사이클 관리 창에는 넘기지 않는다. 안 주면 지금과 같다. */
  wizardTitleHelp,
  cycles = [],
  candidates = [],
  /** PW-443 — 마법사 4 대상자의 조직 트리 원본 `[{ id, name, parentId }]`. */
  orgUnits = [],
  // 발령 변경 이력 — 마법사 제외 조건('직무 변경'·'직급 변경일') 근거. 그대로 내려보낸다.
  appointmentChanges = [],
  committeeCandidates = [],
  // PW-161 — 위원 후보 조회 상태를 위자드 5단계로 그대로 흘린다.
  committeeCandidatesLoading = false,
  committeeCandidatesError = false,
  onReloadCommitteeCandidates,
  /** PW-1686 — 구성원별 위쪽 조직장. 위자드 위원회 카드의 「상위 조직장 자동 지정」에 넘긴다. */
  committeeLeaderChains = null,
  /** 위원 후보를 50명씩 서버에서 받을 때 — 위자드의 같은 이름 prop 으로 그대로 넘긴다. */
  committeeSource = null,
  /* PW-980 — 대상자 후보·발령 이력 조회 실패. 위자드로 그대로 넘긴다. */
  candidatesError = false,
  /* PW-1459 — 대상자 단계: 로딩·조직 조회 실패, 필터 값 목록의 출처(조직 설정). 위자드에 그대로 넘긴다. */
  candidatesLoading = false,
  orgUnitsLoading = false,
  orgUnitsError = false,
  onReloadOrgUnits,
  /* pivit-work PW-3945 — 대상 법인(법인이 여럿인 회사). 위자드에 그대로 넘긴다. */
  legalEntities = null,
  legalEntitiesLoading = false,
  legalEntitiesError = false,
  onReloadLegalEntities,
  fieldOptions = null,
  fieldOptionsAll = null,
  /** 선택지 이름표 `{ 칸 키: { 저장값: 이름 } }`(조직 설정 정책 §4-4 · E9). 위자드에 그대로 넘긴다. */
  valueLabels = null,
  jobLadderFamilies = null,
  /** PW-1459 §5.9 — 완료·회수 사이클의 설정 읽기. 넘기면 위자드 1단계에 «이전 사이클» 이 선다. */
  onLoadCycleSettings,
  /** PW-1459 §5.10.2 — 위자드의 「직급 설정으로 이동」. */
  onGoToJobLevelSettings,
  onReloadCandidates,
  appointmentChangesError = false,
  onReloadAppointmentChanges,
  /* PW-1049 — 제외 조건 판정은 서버가 한다. 위자드에 그대로 넘긴다(`EvalCycleWizard` 참조). */
  ruleExclusions,
  ruleExclusionsError = false,
  onReloadRuleExclusions,
  /** PW-1945 — 6단계 «팀이 3명 미만인 대상자» 안내 재료. 위자드에 그대로 넘긴다(EvalCycleWizard 참고). */
  smallTeamMemberIds = null,
  smallTeamMemberIdsError = false,
  onReloadSmallTeams,
  onReloadUnjoined,
  unjoinedLoading,
  unjoinedError,
  onExclusionRulesChange,
  loading = false,
  labels: providedLabels,
  /** 요금제를 내려 평가가 읽기 전용 — [새 평가 사이클] · [저장한 설정 불러오기]를 그리지 않는다(pivit-work PW-3260 · spec-billing §6.3.8 ①). */
  createDisabled = false,
  onCreateCycle,
  /**
   * 준비 중 사이클 오픈. `(id) => Promise`. [PW-637] 카드의 「오픈」은 확인 창을 거쳐 이걸
   * 부른다. 실패하면 throw — 던진 값의 `userMessage`(사람이 읽는 사유)를 창에 적는다.
   */
  onOpenCycle,
  /**
   * PW-2077 · 정책 §5.7.0 — 오픈 확인 창의 영향 수치. `({ payload, cycleId } | { cycle }) => Promise<{
   * targetCount, notifyCount, leaderCount|null, firstPhase: { name, start, end }|null, templates: [{ phase, type, name, revision }] }>`.
   * 위자드 6단계는 입력값(`payload`)을, 목록 카드의 「오픈」은 저장된 사이클(`cycle`)을 넘긴다.
   * 실패하면(던지거나 수치가 없으면) 창이 「불러오지 못했습니다」를 적고 오픈을 막는다. 안 넘기면 종전 창.
   */
  onLoadOpenImpact,
  /**
   * pivit-work PW-4419 · HR 정책 §5.1-F — 상향 리뷰 대상이 없는 구성원. 위자드 6단계는 `{ memberIds, excludedMemberIds }`,
   * 오픈 확인 창은 `{ payload } | { cycle }` 를 넘긴다. `Promise<{ id, name }[]>` — 못 세도 오픈을 막지 않는다. 안 넘기면 줄이 없다.
   */
  onLoadUpwardMissing,
  /** 오픈된 사이클을 다음 단계로 전진. (id) => Promise */
  onAdvanceCycle,
  /**
   * PW-1018 — 재검토 대기(open) 어필 수. `(id) => Promise<number>`.
   * 다음 단계가 완료(done)일 때만 부르고, 1건 이상이면 확인 창을 거쳐 넘긴다.
   * 안 넘기면 종전대로 바로 넘긴다. 읽기에 실패하면 넘기지 않고 오류 알림을 띄운다 —
   * 모른 채 완료로 넘기는 것이 이 확인의 반대이기 때문이다.
   */
  countOpenAppeals,
  /**
   * PW-1242 — 단계를 넘기기 전 확인 창에 적을 «아직 마치지 않은 사람» 줄.
   * `(cycle) => Promise<string[] | null>` — 줄마다 사람이 읽는 문장(「셀프 리뷰 5명」).
   * 빈 배열이면 모두 마친 것이고, null 이면 셀 것이 없는 단계라 수 줄을 적지 않는다. 넘기면 «○○ 단계로 진행»은 언제나 확인 창을 거친다.
   * 읽기에 실패해도 창은 띄운다 — 수를 모른다고 적고, 넘길지는 어드민이 정한다(막지 않는다).
   * 안 넘기면 종전대로(완료로 넘길 때 어필 확인만) 동작한다.
   */
  loadAdvancePending,
  /**
   * pivit-work PW-4416 — 넘기면 시작 알림을 받는 사람 한 줄. `(cycle) => Promise<string | null>`(다 만든 문장 · null 이면 줄 없음).
   * 세는 중이거나 실패하면 확인 창의 넘기기가 잠긴다. 완료로 넘길 때는 시작 알림이 없어 부르지 않는다.
   */
  loadAdvanceRecipients,
  /**
   * PW-2077 · 정책 §4.5 — 일정 수정 창에서 진행 중 단계의 종료를 당길 때 적을 단계별 미제출 수.
   * `(cycle) => Promise<{ [단계 id]: { count, unit: 'people'|'cases' } }>` — 진행 현황과 같은 서버 집계.
   * 안 넘기면 미제출 줄 없이 종전 창이다.
   */
  loadSchedulePending,
  /**
   * PW-2077 — 일정 수정 창이 «진행 중 단계»로 볼 단계 id(시작 시각 도래 또는 사이클이 그 단계 이상 진행 —
   * 서버 판정과 같게 소비 측이 준다). 안 넘기면 시작 시각만 본다.
   */
  startedPhaseIdsOf,
  onDeleteCycle,
  onManageCycle,
  onViewResults,
  /**
   * [PW-529 ③-c · 정책 §5.2.1-C] 「일정 수정」 창의 결과 발송 안내에서 «리포트 검수»
   * 화면으로 보낸다. `(cycle) => void`.
   *
   * 링크는 **여기에만** 둔다 — 마법사 3단계에도 같은 안내가 있지만 그쪽은 사이클을
   * 아직 열지 않은 시점이라 갈 대상이 없어 죽은 링크가 된다. 안 넘기면 링크 없이
   * 안내 문장만 보인다(종전 시각과 같다).
   */
  onGoToReportReview,
  /**
   * [PW-1054] 일정 수정 창의 「저장하면 평가지가 잠깁니다」 판정. `(start: string) => boolean`
   * — 그 단계 시작값(`YYYY-MM-DDTHH:mm`)이 평가지를 잠그는 서버 기준으로 이미 지났는가.
   * 안 넘기면 「지난 날짜」 배지와 같은 날짜 판정을 쓴다.
   */
  isScheduleStartReached,
  /**
   * [PW-1461 · 정책 §6.5] 완료된 단계 판정. `(end: string) => boolean` — 그 단계의 저장된
   * 종료값이 서버 기준으로 이미 지났는가. 지났으면 그 줄의 날짜를 잠근다(서버도 거절한다).
   * 안 넘기면 이 브라우저의 시계로 본다.
   */
  isScheduleEndReached,
  /**
   * [PW-4110 · 정책 §4.1-C «PW-4110» · §6.5] 끝난 단계의 종료를 지금 이후로 늘릴 수 있게 한다(시작은 그대로 잠금).
   * 안 넘기면 종전대로 끝난 줄 전체를 잠근다.
   */
  pastPhaseEndExtendable = false,
  onHoldCycle,
  onResumeCycle,
  onPatchSchedule,
  // TC-028 사이클 설정 프리셋(위자드로 전달)
  cyclePresets = [],
  onSaveCyclePreset,
  onLoadCyclePreset,
  /** PW-789 — 프리셋 삭제. (presetId) => Promise, 실패는 던진다. */
  onDeleteCyclePreset,
  /**
   * pivit-work PW-3286 — 읽기만(«접근 권한» 보기). 참이면 [+ 새 평가 사이클] · [저장된 설정 불러오기] · 빈 화면 버튼 ·
   * 카드의 이어서 작성 · 초안 삭제 · 오픈 · 일시 중단 · 재개 · 일정 수정 · 다음 단계로 · 준비 중 [관리]를 그리지 않는다.
   * 결과 보기 · 진행 중 [관리](진행 현황으로 가기) · 단계 눌러 가기는 남는다. 거짓(기본)이면 지금과 같다.
   */
  readOnly = false,
  /**
   * 준비 중(draft) 사이클 설정 수정 (정책 §4.3 관리 모드).
   * (id, payload) => Promise. 넘기면 draft 카드의 '관리'가 편집 위자드를 연다.
   */
  onUpdateCycle,
  /** 관리 모드 프리필용 상세 조회. (id) => Promise<{ cycle, participants }>. */
  onLoadCycleDetail,
  /**
   * PW-122 — 조직 평가 템플릿 라이브러리. 그대로 위자드 2단계로 흘린다.
   * 넘기지 않으면 위자드가 종전대로 세션 로컬로 동작한다(시각 동일).
   */
  libraryTemplates = null,
  /** PW-434 — 라이브러리 조회 상태('loading'|'ready'|'error')와 재시도. 마법사 2단계
      「저장된 템플릿에서 시작」 블록이 「없다」와 「못 불러왔다」를 갈라 그린다. */
  libraryStatus = 'ready',
  onReloadLibraryTemplates,
  /**
   * PW-441 §5.10-D — 마법사 2단계 확정 블록의 「라이브러리 열기 →」. 조직 템플릿 화면을
   * 새 탭으로 여는 일은 라우터를 아는 소비 측이 맡는다. 안 넘기면 링크를 숨긴다.
   */
  onOpenTemplateLibrary,
  /**
   * PW-1461 · 정책 §4.3 「단계 타임라인 클릭」 — 초안이 아닌 카드의 단계를 누르면
   * `(cycleId, status)` 로 부른다. 진행 현황 그 단계 상세로 옮기는 일은 라우터를 아는 소비 측이
   * 맡는다. 안 넘기면 단계 표시는 눌리지 않는 그림이다.
   */
  onOpenCycleStage,
  onSaveTemplate,
  /** [PW-1540] 같은 양식을 쓰는 다른 리뷰 종류에 항목 반영 — 위자드로 그대로 넘긴다. */
  onUpdateTemplateItems,
  onDeleteTemplate,
  templateSaveError = null,
  /**
   * PW-435 ⑥ — 단계별 저장 리마인더 문구와 그 저장·AI 다듬기 콜백. 그대로 위자드
   * 3단계로 흘린다. 저장 단위가 **조직 × 단계**라 화면 컨테이너가 소유하고,
   * 이 캔버스는 전달만 한다(위자드 로컬에 두면 닫을 때 사라진다).
   */
  savedMessages = [],
  /** PW-435 ⑥ — 저장 문구 조회 상태('loading'|'ready'|'error')와 재시도.
      「저장된 게 없다」와 「못 불러왔다」를 갈라 그리기 위한 값이다. */
  savedMessagesStatus = 'ready',
  /** PW-975 — 회사 전체 «미완료 평가 리마인더»가 꺼져 있다. 위자드로 그대로 넘긴다. */
  remindersOffOrgWide = false,
  /** PW-2089 — 회사 리마인더 기본값과 불러오기 실패. 위자드로 그대로 넘긴다. */
  reminderCompanyDefaults,
  reminderCompanyDefaultsFailed = false,
  onReloadSavedMessages,
  onSaveMessage,
  onPolishMessage,
  /** PW-1841 — 1단계 «AI 로 초안 만들기». 셋 다 위자드로 그대로 넘긴다(계약은 EvalCycleWizard). */
  onAiSetupContext,
  onAiSetupDraft,
  onOpenCompanySettings,
  /** PW-626 — 리마인더 「나에게 테스트 발송」. 위자드로 그대로 넘긴다. */
  onTestSendMessage,
  /**
   * PW-529 — 마법사 3단계에서 리마인더 「당사자」를 끌 때 한 번 묻는 확인.
   * `() => Promise<boolean>`. 그대로 위자드로 흘린다(이 캔버스는 전달만 한다).
   */
  onConfirmSelfOff,
  /**
   * PW-530 ④ — 조직의 슬랙 공개 채널 목록과 그 조회 상태.
   *
   * 🔴 이 캔버스는 **전달만 한다.** 여기서 빠뜨리면 위자드는 prop 을 «안 받은» 것으로
   * 보고 데모 채널 넷으로 되돌아간다 — 조회에 실패했는데도 그 조직에 없는
   * `#performance-review` 가 고를 수 있게 보인다. 실제로 그렇게 새어 나갔다.
   */
  slackChannels,
  slackChannelsStatus = 'ready',
  /**
   * PW-440 — 위자드 초안 저장. `({ draftState, draftStep, name }) =>
   * Promise<{ cycleId, savedAt } | null>`.
   *
   * 넘기지 않으면 초안 기능이 통째로 꺼진다(종전 동작). 넘기면 위자드에 자동 저장·
   * `임시저장`·이탈 확인이 붙고, 목록의 작성 중 초안 카드에 「이어서 작성」이 생긴다.
   */
  onSaveDraft,
  /** PW-440 — 저장된 초안 읽기. `(cycleId) => Promise<{ draftState, draftStep, draftSavedAt, draftSavedByName }>`. */
  onLoadDraft,
  /** PW-440 — 초안 삭제. 없으면 `onDeleteCycle` 로 떨어진다. */
  onDeleteDraft,
  /** PW-1228 — 마법사 평가 템플릿 단계의 두 설정을 숨긴다. 그대로 마법사에 넘긴다. */
  hideRoleVersions = false,
  hideRatioScope = false,
  /**
   * PW-1594 하향 평가 차수 — 마법사에 그대로 넘긴다(모양은 `EvalCycleWizard` 참조).
   * 확정·해제는 사이클 id 가 필요해, 위자드가 모르면(첫 초안 저장 전) 이 캔버스가 아는 초안 id 를 채운다.
   */
  leaderRoundsMax = null,
  leaderRoundsMaxStatus = 'ready',
  onReloadLeaderRoundsMax,
  onRecommendLeaderAssignments,
  onConfirmLeaderAssignments,
  onUnconfirmLeaderAssignments,
  /**
   * 위자드를 «화면»으로 여는 소비 측(평가 시안 `cycle-wizard-step1~6.html` — 단계마다 주소가 있다).
   * 넘기면 [+ 새 평가 사이클] · [저장된 템플릿 불러오기] · 빈 화면 버튼 · 초안 [이어서 작성]이 창을 띄우지 않고
   * `({ mode: 'new' | 'loadSaved' | 'resume', cycleId? })` 로 부른다. ⛔ 안 넘기면 종전대로 창을 띄운다.
   */
  onOpenWizard,
  /**
   * 목록 대신 위자드를 «화면»으로 그린다 — `{ step, onStepChange?, onExit?, presetOpen?, initialValues? }`.
   * `step` 은 0부터(0 = 1단계 기본 정보). `presetOpen` 이면 «이전 설정 불러오기» 창이 열린 채로 뜬다.
   * `initialValues` 는 처음 채워 둘 값(초안 모양 · EvalCycleWizard `initialValues`).
   * ⛔ 안 넘기면 종전 그대로 목록이다.
   */
  wizardPage = null,
  /**
   * 목록 모양. `'board'` 면 평가 시안 `cycle-list.html` 처럼 사이클 표(한 사이클 = 한 줄) + 사이클별 단계 패널로 그린다
   * (시안 «restructure» — 카드 대신 표). ⛔ 안 넘기면(`'cards'`) 종전 카드 목록이다.
   */
  listLayout = 'cards',
  /**
   * «오래된 초안»(마지막 저장 90일 이상 전) 판정의 기준 시각(ms 또는 날짜 문자열). ⛔ 안 넘기면 지금.
   * 평가 시안처럼 날짜가 박힌 데모가 오늘 날짜에 따라 접혔다 펴졌다 하지 않게 한다.
   */
  now = null,
  /**
   * 처음 그릴 때 띄워 둘 창 — `{ kind, cycleId, scheduleEdits? }`. 평가 시안 `cycle-list.html?modal=…` 4종:
   * `'delete-draft'` · `'schedule-edit'` · `'schedule-save-confirm'`(`scheduleEdits` 를 고쳐 넣은 뒤 확인 창) · `'advance-confirm'`.
   * 버튼을 누른 것과 같은 길로 연다. ⛔ 안 넘기면 아무 창도 띄우지 않는다.
   */
  initialDialog = null,
  /** 단계별 일정 수정 창 모양 — 'grid' 면 «단계 / 시작 / 종료» 격자 표(평가 시안). 기본 'cards' 는 종전 그대로. */
  scheduleEditLayout = 'cards',
  /** 마법사 평가지 미리보기의 보이는 글자를 바꾸는 함수 — `EvalCycleWizard` 의 `displayText` 로 그대로 넘긴다(pivit-work PW-3926). 안 주면 글자 그대로. */
  displayText,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const pageWizard = !!wizardPage && !readOnly;
  const board = listLayout === 'board';

  const [showCreate, setShowCreate] = useState(false);
  /**
   * PW-440 — 지금 위자드가 다루는 초안. `null` 이면 새로 쓰는 중이다.
   *
   * `cycleId` 를 여기 들고 있어야 두 번째 저장부터 «갱신»이 된다 — 없으면 매 단계마다
   * 새 초안 카드가 하나씩 생긴다.
   */
  const [draftSession, setDraftSession] = useState(null);
  /** 이어쓰기로 열 때 위자드에 넘길 복원값. `null` 이면 새로 쓰는 중이다. */
  const [resumeTarget, setResumeTarget] = useState(null);
  const [confirmModal, setConfirmModal] = useState(null);
  const [scheduleModal, setScheduleModal] = useState(null); // §4.1.2-A: 편집 대상 cycle
  // §4.3 관리 모드 — { cycle, participants }. 상세를 받아야 대상자까지 프리필된다.
  const [manageTarget, setManageTarget] = useState(null);
  /** [PW-441] 미확정으로 오픈이 막힌 사이클 — `{ cycle, types }`. */
  const [openBlock, setOpenBlock] = useState(null);
  /** [PW-637] 오픈 확인 창을 띄운 사이클. */
  const [openConfirm, setOpenConfirm] = useState(null);

  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);
  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3000);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  const run = useCallback(
    async (fn, successMsg, errorMsg) => {
      try {
        await fn();
        if (successMsg) showToast(successMsg);
      } catch (e) {
        // 앱이 이미 알린 실패(이용 정지 등)는 토스트를 겹쳐 띄우지 않는다(PW-2907).
        if (!isNotifiedFailure(e)) showToast(appFailureText(e, errorMsg ?? L.toastError), 'error');
      }
    },
    [showToast, L.toastError],
  );

  const handleCreate = async (payload) => {
    /**
     * PW-440 — 초안을 이어 쓰다 「생성」을 누르면 **그 초안이 사이클이 된다.**
     *
     * 🔴 여기서 새로 만들면 목록에 사이클이 둘 생긴다 — 방금 만든 것과, 이어쓰던
     * 초안 카드. 사용자는 자기가 쓰던 것이 왜 그대로 남아 있는지 알 수 없다.
     * 초안 레코드는 이미 있으므로 «갱신»이 맞다.
     */
    /**
     * PW-531 — 🔴 **저장이 끝난 뒤에 닫는다.**
     *
     * 종전에는 `closeWizard()` 가 저장 «앞»에 있었다. 저장은 한 번에 끝나지 않아서
     * (사이클 저장 → 대상자 반영 → 목록 다시 읽기) 다 끝나기까지 몇 초가 걸리는데,
     * 그 몇 초 동안 화면에는 아무 일도 일어나지 않고 성공 안내만 한참 뒤에 왔다가
     * 3초 만에 사라졌다 — 「생성을 눌렀는데 아무 액션 없이 화면이 닫혔다」(PW-531).
     * 실패는 더 나빴다: 6단계까지 채운 입력이 이미 사라진 뒤에 오류만 떴다.
     * 정책 §5.7 은 「성공하면 목록 · 실패하면 위자드 유지」로 정해 두었다.
     *
     * 실패를 **다시 던진다** — 위자드가 그걸 받아 열린 채로 사유를 적는다.
     */
    const draftCycleId = draftSession?.cycleId;
    try {
      if (draftCycleId && onUpdateCycle) {
        await onUpdateCycle(draftCycleId, payload);
      } else {
        await onCreateCycle?.(payload);
      }
    } catch (err) {
      // 앱이 실은 글(failureText)은 창 안 «누른 자리 옆»에 뜬다 — 토스트로 겹쳐 알리지 않는다(PW-1008).
      if (!isNotifiedFailure(err) && !err?.failureText) showToast(L.toastError, 'error');
      throw err;
    }
    closeWizard();
    showToast(L.toastCreated);
  };

  /**
   * [PW-441 §5.2.4 엣지 4] 오픈이 «미확정» 을 막는 자리다.
   *
   * 종전에는 마법사 3단계에서 `다음` 버튼을 잠가 막았다. 그런데 3단계는 이제 템플릿을
   * 묻지 않고 2단계 확정분을 표시만 한다 — 묻지 않는 자리에서 막으면 무엇을 해야
   * 풀리는지 알 수 없고, 뒤 단계(대상자·위원회)를 확인하지도 못한 채 갇힌다.
   * 그래서 **평가지가 실제로 필요해지는 시점**인 오픈으로 옮겼다. 서버도 같은 자리에서
   * 다시 본다(오픈 전이) — 여기 검사는 «가기 전에 알려 주는» 몫이다.
   */
  const missingTemplateTypesOf = (cycle) => {
    // PW-1053 — 서버가 오픈 때 검사하는 목록(`missingTemplatePhases`)을 주면 그것만 쓴다.
    // 아래 자체 판정은 하향(`manager`↔`leader`)·`order` 우선·빈 리뷰 종류를 서버와 다르게 읽어
    // 헛막히거나, 통과했다가 오픈에서 거절됐다. 서버 단계 id `leader` 는 이 사이클이 `manager`
    // 로 적었으면 그 이름으로 돌려 준다 — 「확정하러 가기」가 그 유형 탭으로 가야 해서다.
    if (Array.isArray(cycle?.missingTemplatePhases)) {
      const types = cycle?.reviewTypes ?? [];
      return cycle.missingTemplatePhases.map((p) =>
        p === 'leader' && !types.includes('leader') && types.includes('manager') ? 'manager' : p,
      );
    }
    const seq = cycle?.reviewSequence ?? null;
    const map = seq?.templateMap ?? {};
    const types = cycle?.reviewTypes?.length ? cycle.reviewTypes : [];
    return types.filter(
      (t) => seq?.enabled?.[t] !== false && !String(map[t] ?? '').trim(),
    );
  };

  const handleOpen = (cycle) => {
    const missing = missingTemplateTypesOf(cycle);
    if (missing.length > 0) {
      setOpenBlock({ cycle, types: missing });
      return;
    }
    // [PW-637] 차단을 통과하면 곧바로 열지 않고 확인 창을 먼저 띄운다 — 오픈은 알림을 보낸다.
    setOpenConfirm(cycle);
  };

  /**
   * PW-1459 §5.1·§5.7 — 위자드 6단계 「평가 오픈하기」. 입력값을 받아 확인 창을 띄우고,
   * 창의 「오픈하기」에서 저장 → 오픈을 잇는다.
   *
   * 저장은 됐는데 오픈이 실패하면 그 사이클은 «준비 중»으로 남는다. 다시 누르면 새로
   * 만들지 않고 그 사이클을 갱신해 오픈한다 — 안 그러면 누를 때마다 사이클이 하나씩 는다.
   */
  const [openAfterSubmit, setOpenAfterSubmit] = useState(null);
  const createdForOpen = useRef(null);
  const handleSubmitOpen = (payload) => setOpenAfterSubmit(payload);
  const handleConfirmCreateOpen = async () => {
    const payload = openAfterSubmit;
    const existingId = draftSession?.cycleId ?? createdForOpen.current;
    let id = existingId;
    if (existingId && onUpdateCycle) {
      await onUpdateCycle(existingId, payload, { thenOpen: true });
    } else {
      id = await onCreateCycle?.(payload, { thenOpen: true });
    }
    createdForOpen.current = id ?? null;
    await onOpenCycle?.(id);
    createdForOpen.current = null;
    setOpenAfterSubmit(null);
    closeWizard();
    showToast(L.toastOpened);
  };

  /** [PW-637] 확인 창의 「오픈하기」. 실패는 다시 던져 창이 열린 채 사유를 적게 한다. */
  const handleConfirmOpen = async (cycle) => {
    await onOpenCycle?.(cycle.id);
    setOpenConfirm(null);
    showToast(L.toastOpened);
  };

  // [PW-967] 진행 중인 카드는 끝날 때까지 버튼을 잠그고, 카드가 본 단계를 함께 넘긴다 —
  // 두 번 누르면 두 번째 요청이 한 단계를 더 넘겼다. 이미 넘어갔으면 서버가 거절한다.
  const [advancingId, setAdvancingId] = useState(null);
  const advanceNow = (cycle) => {
    setAdvancingId(cycle.id);
    void run(() => onAdvanceCycle?.(cycle.id, cycle.status, cycle.reviewPhase), L.toastAdvanced).finally(() =>
      setAdvancingId(null),
    );
  };
  const handleAdvance = async (cycle) => {
    if (advancingId) return;
    const askAppeals = cycle.nextStatus === 'done' && !!countOpenAppeals;
    if (!askAppeals && !loadAdvancePending) {
      advanceNow(cycle);
      return;
    }
    // [PW-1018] 세는 동안에도 버튼을 잠근다 — 두 번 눌러 창이 둘 뜨지 않게.
    setAdvancingId(cycle.id);
    let count = 0;
    if (askAppeals) {
      try {
        count = await countOpenAppeals(cycle.id);
      } catch {
        setAdvancingId(null);
        showToast(L.toastError, 'error');
        return;
      }
    }
    // 세지 못해도 창은 띄운다 — 막지 않는다는 결정이라 읽기 실패로 막을 이유가 없다.
    let pending = null;
    let pendingFailed = false;
    if (loadAdvancePending) {
      try {
        pending = await loadAdvancePending(cycle);
      } catch {
        pendingFailed = true;
      }
    }
    setAdvancingId(null);
    // [pivit-work PW-2583] 줄 가운데 `{ note }` 는 글머리 없이 미제출 줄 아래에 적는 안내다(«…까지는 계속 쓸 수 있습니다»).
    const pendingLines = Array.isArray(pending) ? pending.filter((x) => typeof x === 'string') : null;
    const pendingNotes = Array.isArray(pending)
      ? pending.filter((x) => x && typeof x === 'object' && typeof x.note === 'string').map((x) => x.note)
      : [];
    const stage = nextStageLabel(cycle, L);
    const proceed = () => {
      setConfirmModal(null);
      advanceNow(cycle);
    };
    if (!loadAdvancePending) {
      if (!(count > 0)) {
        advanceNow(cycle);
        return;
      }
      setConfirmModal({
        title: L.confirmCompleteAppealsTitle,
        body: fill(L.confirmCompleteAppealsBody, { count }),
        confirmLabel: fill(L.advance, { stage }),
        onConfirm: proceed,
      });
      return;
    }
    setConfirmModal({
      title: count > 0 ? L.confirmCompleteAppealsTitle : fill(L.confirmAdvanceTitle, { stage }),
      body: (
        <div data-testid="evc-advance-confirm-body">
          <div>{L.confirmAdvanceIrreversible}</div>
          {pendingFailed && <div>{L.confirmAdvancePendingUnknown}</div>}
          {pendingLines && pendingLines.length === 0 && <div>{L.confirmAdvanceAllDone}</div>}
          {pendingLines && pendingLines.length > 0 && (
            <>
              <div>{L.confirmAdvancePendingLead}</div>
              {pendingLines.map((line) => (
                <div key={line} data-testid="evc-advance-pending-line">
                  · {line}
                </div>
              ))}
              {pendingNotes.map((note) => (
                <div key={note} data-testid="evc-advance-pending-note">
                  {note}
                </div>
              ))}
            </>
          )}
          {count > 0 && <div>{fill(L.confirmCompleteAppealsBody, { count })}</div>}
        </div>
      ),
      confirmLabel: fill(L.advance, { stage }),
      onConfirm: proceed,
      advance: true,
      loadRecipients:
        loadAdvanceRecipients && cycle.nextStatus !== 'done' ? () => loadAdvanceRecipients(cycle) : undefined,
    });
  };

  const requestDelete = (cycle) => {
    setConfirmModal({
      title: L.confirmDeleteTitle,
      body: L.confirmDeleteBody,
      confirmLabel: L.delete,
      danger: true,
      onConfirm: () => {
        setConfirmModal(null);
        void run(() => onDeleteCycle?.(cycle.id), L.toastDeleted);
      },
    });
  };

  // §5.7.1: 일시 중단은 확인 모달 후, 재개는 즉시(저위험)
  const requestHold = (cycle) => {
    setConfirmModal({
      title: L.confirmHoldTitle,
      body: fill(L.confirmHoldBody ?? '', { name: displayText?.('evalCycleName', cycle.name) ?? cycle.name ?? '' }),
      confirmLabel: L.hold,
      // PW-2115 — 디자이너 회의 «종료» 확인 창처럼 멈추는 일은 빨간 버튼(MeetingEndConfirmModal).
      danger: true,
      onConfirm: () => {
        setConfirmModal(null);
        void run(() => onHoldCycle?.(cycle.id), L.toastHeld, L.holdError);
      },
    });
  };

  /** [PW-4110] 재개 응답을 기다리는 동안 같은 사이클을 다시 재개하지 않는다 — 두 번째 요청은 서버가 거절한다. */
  const [resumingIds, setResumingIds] = useState(() => new Set());
  const handleResume = async (cycle) => {
    if (resumingIds.has(cycle.id)) return;
    setResumingIds((prev) => new Set(prev).add(cycle.id));
    try {
      await run(() => onResumeCycle?.(cycle.id), L.toastResumed, L.resumeError);
    } finally {
      setResumingIds((prev) => {
        const next = new Set(prev);
        next.delete(cycle.id);
        return next;
      });
    }
  };

  /**
   * §4.1.2-A: 진행 중 단계 일정 저장.
   *
   * PW-614 — 🔴 **저장이 끝난 뒤에 닫는다.** 종전에는 `setScheduleModal(null)` 이 저장
   * «앞»에 있었다. 저장은 한 번에 끝나지 않고(일정 patch → 목록 다시 읽기) 실측 2.85초가
   * 걸리는데, 그 사이 창은 이미 사라져 있고 성공 안내는 한참 뒤 다른 자리에 떴다가 3초
   * 만에 없어진다 — 누른 사람에게 그 시간은 통째로 「아무 일도 안 일어남」이다. 실패는 더
   * 나쁘다: 고쳐 넣던 일시가 오류가 뜨기 전에 이미 사라진다.
   *
   * 사이클 「생성」·「변경사항 저장」이 같은 이유로 이미 고쳐진 자리다(PW-531,
   * `handleCreate`·`handleUpdate`). 이 자리에만 그 손질이 안 들어가 있었다.
   *
   * 실패를 다시 던지는 이유: 모달이 그 프로미스를 붙들어 「저장 중」을 풀고 사유를 적는다.
   */
  const handleSaveSchedule = async (cycleId, schedule) => {
    try {
      await onPatchSchedule?.(cycleId, schedule);
    } catch (err) {
      // 앱이 실은 글(failureText)은 창 안 «누른 자리 옆»에 뜬다 — 토스트로 겹쳐 알리지 않는다(PW-1008).
      if (!isNotifiedFailure(err) && !err?.failureText) showToast(L.toastError, 'error');
      throw err;
    }
    setScheduleModal(null);
    showToast(L.toastScheduleSaved);
  };

  /**
   * §4.3 '관리' — 준비 중 사이클은 설정 편집 위자드로, 오픈된 사이클은 종전대로
   * 진행 현황으로 보낸다. 준비 중은 진행 현황에 볼 것이 없고(§3 오픈 전 접근 불가),
   * 실제로 이 경로 때문에 오픈 전 사이클의 이름·기간을 고칠 방법이 아예 없었다(PW-120).
   */
  const canEditSettings = (cycle) =>
    cycle.status === 'draft' && !!onUpdateCycle && !!onLoadCycleDetail;

  const handleManage = (cycle, landing = null) => {
    if (!canEditSettings(cycle)) {
      onManageCycle?.(cycle.id);
      return;
    }
    void (async () => {
      try {
        const detail = await onLoadCycleDetail(cycle.id);
        setManageTarget({
          cycle: detail?.cycle ?? cycle,
          participants: detail?.participants ?? [],
          // PW-2089 — 리마인더 «이 사이클만» 툴팁의 바꾼 사람 이름(상세가 실어 준다).
          reminderChangers: detail?.reminderChangers ?? null,
          // pivit-work PW-3976 — 이미 있는 위원회는 5단계에서 고르지 않고 읽기 전용 카드 + 캘리브레이션 탭 바로가기로 보인다.
          committeeElsewhere: detail?.committeeElsewhere ?? null,
          landing,
        });
      } catch {
        showToast(L.manageLoadError, 'error');
      }
    })();
  };

  /**
   * PW-531 — 「변경사항 저장」도 «생성»과 같은 버튼·같은 자리다. 여기도 저장이 끝난
   * 뒤에 닫는다(종전에는 `setManageTarget(null)` 이 저장 앞에 있었다).
   */
  const handleUpdate = async (payload) => {
    const id = manageTarget?.cycle?.id;
    try {
      await onUpdateCycle?.(id, payload);
    } catch (err) {
      // 앱이 실은 글(failureText)은 창 안 «누른 자리 옆»에 뜬다 — 토스트로 겹쳐 알리지 않는다(PW-1008).
      if (!isNotifiedFailure(err) && !err?.failureText) showToast(L.toastError, 'error');
      throw err;
    }
    setManageTarget(null);
    showToast(L.toastUpdated);
  };

  /**
   * PW-440 — 위자드가 부르는 초안 저장. 첫 저장에서 받은 사이클 id 를 여기 붙들어
   * 두 번째 저장부터 «갱신»이 되게 한다.
   *
   * 🔴 실패를 **던지지 않는다.** 던지면 위자드가 통째로 닫히면서 작성 중이던 설정이
   * 날아간다 — 이 카드가 없애려는 바로 그 일이다. `null` 로 알리고 위자드가 푸터에
   * 인라인으로 표시한다. 단 앱이 이미 알린 거절(이용 정지 등 · `notified`)만은 던진다 —
   * 위자드 saveDraft 가 잡아 푸터 글 없이 넘긴다(PW-2976).
   */
  /**
   * PW-1459 §5.1-A-6 — 충돌 창의 선택이 잠금을 바꿔 보낸다. `baseSavedAt` 은 상대가 저장한
   * 시각(알고 덮어쓴다), `asNew` 는 이 초안과 떼어 새 초안을 만든다.
   * 소비 측이 던진 값에 `draftConflict` 가 있으면 위자드에 `{ conflict }` 로 돌려준다.
   */
  const handleSaveDraft = async ({ draftState, draftStep, name, baseSavedAt, asNew }) => {
    if (!onSaveDraft) return null;
    try {
      const saved = await onSaveDraft({
        cycleId: asNew ? undefined : draftSession?.cycleId,
        // 낙관적 잠금 키 — 그 사이 다른 HR 이 저장했으면 서버가 거절한다.
        baseSavedAt: asNew ? null : (baseSavedAt ?? draftSession?.savedAt ?? null),
        draftState,
        draftStep,
        name,
      });
      if (!saved) return null;
      setDraftSession({ cycleId: saved.cycleId, savedAt: saved.savedAt });
      return saved;
    } catch (err) {
      if (err?.draftConflict) return { conflict: err.draftConflict };
      // 앱이 이미 알린 거절(이용 정지 등)은 그대로 던진다 — null 로 바꾸면 마법사가 알린 실패인지 몰라
      // 창 아래에 «저장 실패»를 겹쳐 그린다(PW-2976 · 마법사 saveDraft 의 isNotifiedFailure 갈래).
      if (isNotifiedFailure(err)) throw err;
      // 앱이 실은 실패 글이 있으면 넘긴다 — 초안 저장을 거치는 [확정] · 순서 옮기기가 그 글을 보인다(PW-1008).
      return err?.failureText ? { failureText: err.failureText } : null;
    }
  };

  /** PW-1459 충돌 창 「상대 내용 불러오기」 — 같은 초안의 최신 저장본으로 위자드를 새로 연다. */
  const [wizardKey, setWizardKey] = useState(0);
  /** PW-1461 — 「저장된 템플릿 불러오기」로 연 위자드는 불러오기 목록을 연 채로 시작한다. */
  const [openPresetOnStart, setOpenPresetOnStart] = useState(false);
  const handleLoadLatestDraft = async () => {
    const cycleId = draftSession?.cycleId;
    if (!cycleId || !onLoadDraft) return;
    try {
      const draft = await onLoadDraft(cycleId);
      if (!draft?.draftState) {
        showToast(L.draftLoadError, 'error');
        return;
      }
      setDraftSession({ cycleId, savedAt: draft.draftSavedAt ?? null });
      setResumeTarget(draft);
      setOpenPresetOnStart(false);
      setWizardKey((k) => k + 1);
    } catch {
      showToast(L.draftLoadError, 'error');
    }
  };

  /**
   * PW-440 — 「이어서 작성」. **머물던 단계에서** 연다.
   *
   * 🔴 초안을 못 읽으면 **빈 위자드를 열지 않는다.** 빈 화면을 열면 사용자가 그 위에
   * 새로 쓰다가 저장 시점에 원래 초안을 덮는다(§5.1-A-6).
   */
  /** 새 위자드 열기 — 소비 측이 화면으로 연다면(`onOpenWizard`) 그쪽에 맡긴다. */
  const openWizard = (mode) => {
    if (onOpenWizard) {
      onOpenWizard({ mode });
      return;
    }
    if (mode === 'loadSaved') setOpenPresetOnStart(true);
    setShowCreate(true);
  };

  const handleResumeDraft = (cycle) => {
    if (onOpenWizard) {
      onOpenWizard({ mode: 'resume', cycleId: cycle.id });
      return;
    }
    void (async () => {
      try {
        const draft = onLoadDraft
          ? await onLoadDraft(cycle.id)
          : {
              draftState: cycle.draftState,
              draftStep: cycle.draftStep,
              draftSavedAt: cycle.draftSavedAt,
              draftSavedByName: cycle.draftSavedByName,
            };
        if (!draft?.draftState) {
          showToast(L.draftLoadError, 'error');
          return;
        }
        setDraftSession({
          cycleId: cycle.id,
          savedAt: draft.draftSavedAt ?? null,
        });
        // PW-1594 — 하향 평가자 확정은 초안이 아니라 사이클에 있다. 이어쓰기 위자드가 그 상태로 열리게 함께 싣는다.
        setResumeTarget({
          ...draft,
          leaderConfirm: cycle.leaderAssignmentConfirmedAt
            ? {
                confirmedAt: cycle.leaderAssignmentConfirmedAt,
                confirmedBy:
                  cycle.leaderAssignmentConfirmedBy ??
                  (cycle.leaderAssignmentConfirmedByName
                    ? { name: cycle.leaderAssignmentConfirmedByName }
                    : null),
              }
            : null,
        });
        setShowCreate(true);
      } catch {
        showToast(L.draftLoadError, 'error');
      }
    })();
  };

  const requestDeleteDraft = (cycle) => {
    setConfirmModal({
      title: L.confirmDraftDeleteTitle,
      body: L.confirmDraftDeleteBody,
      confirmLabel: L.delete,
      danger: true,
      onConfirm: () => {
        setConfirmModal(null);
        void run(
          () => (onDeleteDraft ?? onDeleteCycle)?.(cycle.id),
          L.toastDeleted,
        );
      },
    });
  };

  /* `initialDialog` — 처음 한 번만, 버튼을 누른 것과 같은 길로 창을 연다(평가 시안 `?modal=`). */
  const initialDialogDone = useRef(false);
  const [scheduleModalInit, setScheduleModalInit] = useState(null);
  const [mountNowMs] = useState(() => Date.now());
  useEffect(() => {
    if (initialDialogDone.current || !initialDialog) return undefined;
    const target = cycles.find((c) => c.id === initialDialog.cycleId);
    if (!target) return undefined;
    // 효과 안에서 바로 상태를 바꾸면 렌더가 이어서 돈다(react-hooks/set-state-in-effect) — 다음 틱에 연다.
    // 표시(ref)는 실제로 연 뒤에 세운다: StrictMode 가 효과를 한 번 걷었다 다시 걸어도 한 번은 열린다.
    const timer = setTimeout(() => {
      initialDialogDone.current = true;
      if (initialDialog.kind === 'delete-draft') requestDeleteDraft(target);
      else if (initialDialog.kind === 'advance-confirm') void handleAdvance(target);
      else if (initialDialog.kind === 'schedule-edit' || initialDialog.kind === 'schedule-save-confirm') {
        setScheduleModalInit(
          initialDialog.kind === 'schedule-save-confirm'
            ? { edits: initialDialog.scheduleEdits ?? null, confirm: true }
            : null,
        );
        setScheduleModal(target);
      }
    }, 0);
    return () => clearTimeout(timer);
    // 처음 한 번만 — 연 뒤에는 ref 가 막아서, 다시 그려 효과가 또 돌아도 창을 또 열지 않는다.
  }, [initialDialog, cycles, requestDeleteDraft, handleAdvance]);

  /* [PW-1591 J-2] 새 사이클 기간 기본값의 근거 — 가장 최근에 오픈한 사이클(초안·회수 제외).
     `openedAt` 이 가장 늦은 것, 없으면 종료일이 가장 늦은 것. 진행 중이어도 그 종료일 다음 날부터다. */
  const previousCycle =
    cycles
      .filter((c) => c.status !== 'draft' && c.status !== 'revoked' && c.endDate)
      .sort(
        (a, b) =>
          String(b.openedAt ?? '').localeCompare(String(a.openedAt ?? '')) ||
          String(b.endDate).localeCompare(String(a.endDate)),
      )
      .map((c) => ({ name: c.name ?? '', startDate: c.startDate ?? null, endDate: c.endDate }))[0] ?? null;

  /* PW-1459 §5.9 — 설정을 불러올 수 있는 이전 사이클: 완료·회수. */
  const pastCycles = cycles
    .filter((c) => c.status === 'done' || c.status === 'revoked')
    .map((c) => ({ id: c.id, name: c.name, endDate: c.endDate ?? null }));

  /* PW-1459 §5.1-A-6 — 오래된 초안(마지막 저장이 90일 이상 전)은 목록 끝에 접는다. */
  const [showStaleDrafts, setShowStaleDrafts] = useState(false);
  /* PW-2115 — 목록 위 탭. 개수는 고른 탭 기준이다. */
  const [listTab, setListTab] = useState('all');
  /* PW-2683 — 사이클이 수십 개로 늘면 목록이 끝없이 길어진다(시안 admin_cycles «많아질 때»).
     이름 찾기 + 20개씩 보이고 [더 보기]로 이어 본다. 숨기는 것은 없다 — 누르면 다음 20개. */
  const [listQuery, setListQuery] = useState('');
  const [listLimit, setListLimit] = useState(CYCLE_LIST_PAGE);
  const query = listQuery.trim().toLowerCase();
  const tabCycles = (listTab === 'all' ? cycles : cycles.filter((c) => cycleListTab(c.status) === listTab))
    .filter((c) => !query || [c.name, displayText?.('evalCycleName', c.name)].some((n) => String(n ?? '').toLowerCase().includes(query)));
  // 렌더마다 시계를 읽지 않는다(react-hooks/purity) — 그린 때의 시각 하나를 쓴다.
  const nowMs = now == null ? mountNowMs : new Date(now).getTime();
  const staleDrafts = tabCycles.filter((c) => isStaleDraft(c, nowMs));
  const allFreshCycles = staleDrafts.length ? tabCycles.filter((c) => !isStaleDraft(c, nowMs)) : tabCycles;
  const freshCycles = allFreshCycles.slice(0, listLimit);
  const freshLeft = allFreshCycles.length - freshCycles.length;

  /** 위자드를 닫는다 — 초안 세션과 복원값을 함께 비운다(다음에 열면 새 초안이다). */
  const closeWizard = () => {
    setShowCreate(false);
    setOpenPresetOnStart(false);
    setResumeTarget(null);
    setDraftSession(null);
    createdForOpen.current = null;
  };

  /**
   * PW-440 — 사용자가 위자드를 닫을 때. 이번 세션에 한 번이라도 저장했으면
   * **저장돼 있다는 사실을 알린다.** 닫히고 나면 화면에는 목록만 남아서, 저장이
   * 됐는지 아닌지가 카드를 유심히 보기 전까지 드러나지 않는다 (§5.1-A-5).
   */
  const cancelWizard = () => {
    const hadDraft = !!draftSession;
    closeWizard();
    if (hadDraft) showToast(L.toastDraftSaved);
  };

  return (
    <div className="evc-root">
      {/* PW-983 — 공용 Toast 로 그린다(<body> 바로 아래). `.evc-root` 가 position: fixed 라 그 안에
          그리면 z-index 가 앱 위쪽 바를 넘지 못해 알림이 바 밑에 깔려 보이지 않았다(PW-978 과 같은 원인). */}
      <Toast
        message={toast?.msg}
        tone={toast?.type === 'success' ? 'success' : 'error'}
        data-testid="evch-toast"
      />

      {/* 위자드를 화면으로 그릴 때(`wizardPage`)는 목록 머리·목록을 그리지 않는다. */}
      {!pageWizard && (<>
      <header className={`evc-header${board ? ' is-board' : ''}`}>
        {/* 표 모양(board)은 제목·개수를 표 패널 머리에 적는다(시안 cycle-list.html «성과 평가 · 평가 사이클 4개»). */}
        {!board && (
        <div>
          <h1 className={`evc-title${titleHelp ? ' tvh-title-row' : ''}`}>{L.title}{titleHelp}</h1>
          <p className="evc-summary" data-testid="evc-summary">{fill(L.summary, { count: tabCycles.length })}</p>
        </div>
        )}
        {(() => {
          const actions = (
            <>
          {/* PW-1461 · 정책 §4.1-A — 새 위자드를 불러오기 목록(§5.9)이 열린 채로 연다.
              불러올 길이 없으면(소비 측이 콜백을 안 넘기면) 숨긴다 — 열어도 빈 창이다. */}
          {!createDisabled && !readOnly && (onLoadCyclePreset || onLoadCycleSettings) && (
            <button
              type="button"
              className="evc-btn is-ghost"
              onClick={() => openWizard('loadSaved')}
              data-testid="evc-load-saved-template"
            >
              {L.loadSavedTemplate}
            </button>
          )}
          {!createDisabled && !readOnly && (
            <button type="button" className="evc-btn is-primary" onClick={() => openWizard('new')} data-testid="evc-new-cycle">
              {/* 표 모양은 시안처럼 «+» 아이콘(icon-plus 20) · 카드 모양은 종전 글자 «+». */}
              {board ? <PlusGlyph size={20} aria-hidden="true" /> : '+ '}
              {/* 표 모양 — 시안 Buttons md 의 «글자 좌우 2» 를 주려고 글자를 감싼다(17753:20965). */}
              {board ? <span className="evc-btn-label">{L.newCycle}</span> : L.newCycle}
            </button>
          )}
            </>
          );
          // 표 모양(board) — 평가 셸 안이면 내비 머리 제목 줄 오른쪽 끝으로 옮겨 그린다(시안 cycle-list.html).
          // 셸 밖이면 EvalShellHeadTools 가 제자리에 그대로 그린다.
          return board ? (
            <EvalShellHeadTools className="evc-header-actions evc-board-actions">{actions}</EvalShellHeadTools>
          ) : (
            <div className="evc-header-actions">{actions}</div>
          );
        })()}
      </header>

      {loading ? (
        <LoadingState className="evc-loading">…</LoadingState>
      ) : board ? (
        <EvalCycleListBoard
          displayText={displayText}
          cycles={cycles.filter((c) => !isStaleDraft(c, nowMs))}
          staleCycles={cycles.filter((c) => isStaleDraft(c, nowMs))}
          staleOpen={showStaleDrafts}
          onToggleStale={() => setShowStaleDrafts((v) => !v)}
          labels={L}
          title={<>{L.title}{titleHelp}</>}
          summary={fill(L.summary, { count: cycles.length })}
          statusLabelOf={(c) => statusLabel(c, c.status, L)}
          draftMetaOf={(c) =>
            [
              fill(L.draftCardMeta, {
                step: (c.draftStep ?? 0) + 1,
                total: WIZARD_STEP_COUNT,
                // 시안 cycle-list.html — «2026-08-23(일) 18:20». 요일 문구가 없으면 종전 짧은 표기.
                stamp: stampScheduleDateTime(localWallClock(c.draftSavedAt), L) || stampDateShort(c.draftSavedAt),
              }),
              c.draftSavedByName,
            ]
              .filter(Boolean)
              .join(' · ')
          }
          isWizardDraftOf={(c) => !!c.draftState && !!onSaveDraft}
          emptyText={[L.emptyTitle, L.emptySub].filter(Boolean).join(' ')}
          emptyActionLabel={!createDisabled && !readOnly ? L.newCycle : null}
          onEmptyAction={() => openWizard('new')}
          readOnly={readOnly || createDisabled}
          advancingId={advancingId}
          onManage={onManageCycle || onUpdateCycle ? handleManage : requestDelete}
          onResumeDraft={onSaveDraft ? handleResumeDraft : undefined}
          onDeleteDraft={requestDeleteDraft}
          onViewResults={onViewResults ? (c) => onViewResults(c.id) : undefined}
          onOpenStage={onOpenCycleStage ? (c, phaseId) => onOpenCycleStage(c.id, c.status, c.reviewPhase, phaseId) : undefined}
          onOpenPending={onOpenCycleStage ? (c) => onOpenCycleStage(c.id, c.status, c.reviewPhase) : undefined}
          onEditSchedule={(c) => setScheduleModal(c)}
          onAdvance={handleAdvance}
          onHold={requestHold}
          onResume={handleResume}
          resumingIds={resumingIds}
        />
      ) : cycles.length === 0 ? (
        // PW-1461 · 정책 §4.2 — 한 줄 문구 + 가운데 「새 평가 사이클」(+ 없이).
        <div className="evc-empty evc-cycles-empty" data-testid="evc-empty">
          <p className="evc-empty-title" data-testid="evc-empty-text">
            {[L.emptyTitle, L.emptySub].filter(Boolean).join(' ')}
          </p>
          {!createDisabled && !readOnly && (
            <button
              type="button"
              className="evc-btn is-primary"
              onClick={() => openWizard('new')}
              data-testid="evc-empty-new-cycle"
            >
              {L.newCycle}
            </button>
          )}
        </div>
      ) : (
        <div className="evc-list">
          <div className="evc-list-filter">
            <SearchInput
              className="dp-search evc-list-search"
              placeholder={L.listSearchPlaceholder}
              value={listQuery}
              onChange={(e) => {
                setListQuery(e.target.value);
                setListLimit(CYCLE_LIST_PAGE);
              }}
              data-testid="evc-list-search"
            />
            <SegmentedControl
              ariaLabel={L.listTabsAria}
              value={listTab}
              onChange={(v) => {
                setListTab(v);
                setListLimit(CYCLE_LIST_PAGE);
              }}
              items={[
                { value: 'all', label: L.listTabAll, testId: 'evc-list-tab-all' },
                { value: 'active', label: L.listTabActive, testId: 'evc-list-tab-active' },
                { value: 'draft', label: L.listTabDraft, testId: 'evc-list-tab-draft' },
                { value: 'done', label: L.listTabDone, testId: 'evc-list-tab-done' },
              ]}
            />
          </div>
          {tabCycles.length === 0 && (
            <FilteredEmpty
              text={query ? L.listSearchEmpty : L.listTabEmpty}
              clearLabel={L.clearFilters}
              onClear={() => {
                setListQuery('');
                setListTab('all');
                setListLimit(CYCLE_LIST_PAGE);
              }}
              testId="evc-list-tab-empty"
            />
          )}
          {freshCycles.map((cycle) => (
            <CycleCard
              displayText={displayText}
              key={cycle.id}
              cycle={cycle}
              labels={L}
              onManage={
                onManageCycle || onUpdateCycle ? handleManage : requestDelete
              }
              onOpen={handleOpen}
              onAdvance={handleAdvance}
              advancing={advancingId === cycle.id}
              onViewResults={onViewResults ? (c) => onViewResults(c.id) : () => {}}
              onHold={requestHold}
              onResume={handleResume}
              resuming={resumingIds.has(cycle.id)}
              onEditSchedule={(c) => setScheduleModal(c)}
              onResumeDraft={onSaveDraft ? handleResumeDraft : undefined}
              onDeleteDraft={requestDeleteDraft}
              onOpenStage={onOpenCycleStage ? (c, st) => onOpenCycleStage(c.id, st, c.reviewPhase) : undefined}
              readOnly={readOnly || createDisabled}
              draftManageHidden={readOnly}
            />
          ))}
          {freshLeft > 0 && (
            <LoadMoreButton
              label={fill(L.listMore, { shown: freshCycles.length, left: freshLeft })}
              onClick={() => setListLimit((n) => n + CYCLE_LIST_PAGE)}
            />
          )}
          {/* PW-1459 §5.1-A-6 — 90일 넘게 손대지 않은 초안은 지우지 않고 접어 둔다.
              지우면 무엇이 있었는지 설명할 수 없고, 펼쳐 두면 진행 중 사이클을 밀어낸다. */}
          {staleDrafts.length > 0 && (
            <button
              type="button"
              className="evc-btn is-ghost evc-stale-drafts-toggle"
              aria-expanded={showStaleDrafts}
              onClick={() => setShowStaleDrafts((v) => !v)}
              data-testid="evc-stale-drafts-toggle"
            >
              {fill(L.staleDraftsToggle, { count: staleDrafts.length })}
              {showStaleDrafts ? <ChevronUpIcon size={14} /> : <ChevronDownIcon size={14} />}
            </button>
          )}
          {showStaleDrafts &&
            staleDrafts.map((cycle) => (
              <CycleCard
                displayText={displayText}
                key={cycle.id}
                cycle={cycle}
                labels={L}
                onManage={onManageCycle || onUpdateCycle ? handleManage : requestDelete}
                onOpen={handleOpen}
                onAdvance={handleAdvance}
                advancing={advancingId === cycle.id}
                onViewResults={onViewResults ? (c) => onViewResults(c.id) : () => {}}
                onHold={requestHold}
                onResume={handleResume}
                resuming={resumingIds.has(cycle.id)}
                onEditSchedule={(c) => setScheduleModal(c)}
                onResumeDraft={onSaveDraft ? handleResumeDraft : undefined}
                onDeleteDraft={requestDeleteDraft}
                onOpenStage={onOpenCycleStage ? (c, st) => onOpenCycleStage(c.id, st, c.reviewPhase) : undefined}
                readOnly={readOnly || createDisabled}
                draftManageHidden={readOnly}
              />
            ))}
        </div>
      )}
      </>)}

      {!readOnly && (showCreate || pageWizard) && (
        <EvalCycleWizard
          titleHelp={wizardTitleHelp}
          displayText={displayText}
          existingCycles={cycles}
          draftCycleId={draftSession?.cycleId ?? null}
          key={wizardKey}
          labels={L}
          candidates={candidates}
          orgUnits={orgUnits}
          appointmentChanges={appointmentChanges}
          committeeCandidates={committeeCandidates}
          committeeCandidatesLoading={committeeCandidatesLoading}
          committeeCandidatesError={committeeCandidatesError}
          onReloadCommitteeCandidates={onReloadCommitteeCandidates}
          committeeLeaderChains={committeeLeaderChains}
          committeeSource={committeeSource}
          candidatesError={candidatesError}
          candidatesLoading={candidatesLoading}
          orgUnitsLoading={orgUnitsLoading}
          orgUnitsError={orgUnitsError}
          onReloadOrgUnits={onReloadOrgUnits}
          legalEntities={legalEntities}
          legalEntitiesLoading={legalEntitiesLoading}
          legalEntitiesError={legalEntitiesError}
          onReloadLegalEntities={onReloadLegalEntities}
          fieldOptions={fieldOptions}
          fieldOptionsAll={fieldOptionsAll}
          valueLabels={valueLabels}
          jobLadderFamilies={jobLadderFamilies}
          onGoToJobLevelSettings={onGoToJobLevelSettings}
          onReloadCandidates={onReloadCandidates}
          appointmentChangesError={appointmentChangesError}
          onReloadAppointmentChanges={onReloadAppointmentChanges}
          ruleExclusions={ruleExclusions}
          ruleExclusionsError={ruleExclusionsError}
          onReloadRuleExclusions={onReloadRuleExclusions}
          smallTeamMemberIds={smallTeamMemberIds}
          smallTeamMemberIdsError={smallTeamMemberIdsError}
          onReloadSmallTeams={onReloadSmallTeams}
          onLoadUpwardMissing={onLoadUpwardMissing}
          onReloadUnjoined={onReloadUnjoined}
          unjoinedLoading={unjoinedLoading}
          unjoinedError={unjoinedError}
          onExclusionRulesChange={onExclusionRulesChange}
          onSubmit={handleCreate}
          onSubmitOpen={onOpenCycle ? handleSubmitOpen : undefined}
          onCancel={pageWizard ? () => wizardPage.onExit?.() : cancelWizard}
          presentation={pageWizard ? 'page' : undefined}
          landing={pageWizard ? { step: wizardPage.step ?? 0 } : undefined}
          initialValues={pageWizard ? wizardPage.initialValues ?? null : undefined}
          onStepChange={pageWizard ? wizardPage.onStepChange : undefined}
          onOpenTemplateLibrary={onOpenTemplateLibrary}
          onSaveDraft={onSaveDraft ? handleSaveDraft : undefined}
          onLoadLatestDraft={onLoadDraft ? handleLoadLatestDraft : undefined}
          draftState={resumeTarget?.draftState ?? null}
          draftStep={resumeTarget?.draftStep ?? 0}
          draftSavedAt={resumeTarget?.draftSavedAt ?? null}
          draftSavedByName={resumeTarget?.draftSavedByName ?? null}
          presets={cyclePresets}
          pastCycles={onLoadCycleSettings ? pastCycles : []}
          previousCycle={previousCycle}
          onLoadPastCycle={onLoadCycleSettings}
          onSavePreset={onSaveCyclePreset}
          onLoadPreset={onLoadCyclePreset}
          onDeletePreset={onDeleteCyclePreset}
          initialPresetDialogOpen={openPresetOnStart || !!(pageWizard && wizardPage.presetOpen)}
          libraryTemplates={libraryTemplates}
          libraryStatus={libraryStatus}
          onReloadLibraryTemplates={onReloadLibraryTemplates}
          onSaveTemplate={onSaveTemplate}
          onUpdateTemplateItems={onUpdateTemplateItems}
          onDeleteTemplate={onDeleteTemplate}
          templateSaveError={templateSaveError}
          savedMessages={savedMessages}
          savedMessagesStatus={savedMessagesStatus}
          remindersOffOrgWide={remindersOffOrgWide}
          reminderCompanyDefaults={reminderCompanyDefaults}
          reminderCompanyDefaultsFailed={reminderCompanyDefaultsFailed}
          reminderChangers={resumeTarget?.reminderChangers ?? undefined}
          onReloadSavedMessages={onReloadSavedMessages}
          onSaveMessage={onSaveMessage}
          onPolishMessage={onPolishMessage}
          onAiSetupContext={onAiSetupContext}
          onAiSetupDraft={onAiSetupDraft}
          onOpenCompanySettings={onOpenCompanySettings}
          onTestSendMessage={onTestSendMessage}
          onConfirmSelfOff={onConfirmSelfOff}
          slackChannels={slackChannels}
          slackChannelsStatus={slackChannelsStatus}
          hideRoleVersions={hideRoleVersions}
          hideRatioScope={hideRatioScope}
          leaderRoundsMax={leaderRoundsMax}
          leaderRoundsMaxStatus={leaderRoundsMaxStatus}
          onReloadLeaderRoundsMax={onReloadLeaderRoundsMax}
          onRecommendLeaderAssignments={onRecommendLeaderAssignments}
          onConfirmLeaderAssignments={
            onConfirmLeaderAssignments
              ? (input) =>
                  onConfirmLeaderAssignments({
                    ...input,
                    cycleId: input?.cycleId ?? draftSession?.cycleId,
                  })
              : undefined
          }
          onUnconfirmLeaderAssignments={
            onUnconfirmLeaderAssignments
              ? (input) =>
                  onUnconfirmLeaderAssignments({
                    cycleId: input?.cycleId ?? draftSession?.cycleId,
                  })
              : undefined
          }
          leaderConfirmInitial={resumeTarget?.leaderConfirm ?? null}
        />
      )}

      {manageTarget && (
        <EvalCycleWizard
          existingCycles={cycles}
          displayText={displayText}
          labels={L}
          candidates={candidates}
          orgUnits={orgUnits}
          appointmentChanges={appointmentChanges}
          committeeCandidates={committeeCandidates}
          committeeCandidatesLoading={committeeCandidatesLoading}
          committeeCandidatesError={committeeCandidatesError}
          onReloadCommitteeCandidates={onReloadCommitteeCandidates}
          committeeLeaderChains={committeeLeaderChains}
          committeeSource={committeeSource}
          candidatesError={candidatesError}
          candidatesLoading={candidatesLoading}
          orgUnitsLoading={orgUnitsLoading}
          orgUnitsError={orgUnitsError}
          onReloadOrgUnits={onReloadOrgUnits}
          legalEntities={legalEntities}
          legalEntitiesLoading={legalEntitiesLoading}
          legalEntitiesError={legalEntitiesError}
          onReloadLegalEntities={onReloadLegalEntities}
          fieldOptions={fieldOptions}
          fieldOptionsAll={fieldOptionsAll}
          valueLabels={valueLabels}
          jobLadderFamilies={jobLadderFamilies}
          onGoToJobLevelSettings={onGoToJobLevelSettings}
          onReloadCandidates={onReloadCandidates}
          appointmentChangesError={appointmentChangesError}
          onReloadAppointmentChanges={onReloadAppointmentChanges}
          ruleExclusions={ruleExclusions}
          ruleExclusionsError={ruleExclusionsError}
          onReloadRuleExclusions={onReloadRuleExclusions}
          smallTeamMemberIds={smallTeamMemberIds}
          smallTeamMemberIdsError={smallTeamMemberIdsError}
          onReloadSmallTeams={onReloadSmallTeams}
          onLoadUpwardMissing={onLoadUpwardMissing}
          onReloadUnjoined={onReloadUnjoined}
          unjoinedLoading={unjoinedLoading}
          unjoinedError={unjoinedError}
          onExclusionRulesChange={onExclusionRulesChange}
          cycle={manageTarget.cycle}
          participants={manageTarget.participants}
          landing={manageTarget.landing ?? null}
          committeeElsewhere={manageTarget.committeeElsewhere ?? null}
          onSubmit={handleUpdate}
          onCancel={() => setManageTarget(null)}
          onOpenTemplateLibrary={onOpenTemplateLibrary}
          libraryTemplates={libraryTemplates}
          libraryStatus={libraryStatus}
          onReloadLibraryTemplates={onReloadLibraryTemplates}
          onSaveTemplate={onSaveTemplate}
          onUpdateTemplateItems={onUpdateTemplateItems}
          onDeleteTemplate={onDeleteTemplate}
          templateSaveError={templateSaveError}
          savedMessages={savedMessages}
          savedMessagesStatus={savedMessagesStatus}
          remindersOffOrgWide={remindersOffOrgWide}
          reminderCompanyDefaults={reminderCompanyDefaults}
          reminderCompanyDefaultsFailed={reminderCompanyDefaultsFailed}
          reminderChangers={manageTarget.reminderChangers ?? undefined}
          onReloadSavedMessages={onReloadSavedMessages}
          onSaveMessage={onSaveMessage}
          onPolishMessage={onPolishMessage}
          onAiSetupContext={onAiSetupContext}
          onAiSetupDraft={onAiSetupDraft}
          onOpenCompanySettings={onOpenCompanySettings}
          onTestSendMessage={onTestSendMessage}
          onConfirmSelfOff={onConfirmSelfOff}
          slackChannels={slackChannels}
          slackChannelsStatus={slackChannelsStatus}
          hideRoleVersions={hideRoleVersions}
          hideRatioScope={hideRatioScope}
          leaderRoundsMax={leaderRoundsMax}
          leaderRoundsMaxStatus={leaderRoundsMaxStatus}
          onReloadLeaderRoundsMax={onReloadLeaderRoundsMax}
          onRecommendLeaderAssignments={onRecommendLeaderAssignments}
          onConfirmLeaderAssignments={
            onConfirmLeaderAssignments
              ? (input) =>
                  onConfirmLeaderAssignments({ ...input, cycleId: manageTarget.cycle?.id })
              : undefined
          }
          onUnconfirmLeaderAssignments={
            onUnconfirmLeaderAssignments
              ? () => onUnconfirmLeaderAssignments({ cycleId: manageTarget.cycle?.id })
              : undefined
          }
        />
      )}

      {/* [PW-441] 미확정 오픈 차단. 「안 됩니다」로 끝내지 않고 **고치러 갈 자리**까지
          같이 준다 — 어느 유형이 비었는지는 여기서만 알 수 있다.

          [PW-513] 포털로 body 에 건다. 이 캔버스의 뿌리 `.evc-root` 는 `position: fixed`
          라 **자기 스태킹 컨텍스트를 만든다** — 그 안에 두면 막의 z-index 를 아무리
          올려도 바깥의 `.sidebar`(100)·`.top-nav`(90)·`.evnav-nav`(80) 뒤로 깔린다.
          뿌리 자신이 `z-index: auto`(=0) 로 겨루기 때문이다. 그러면 창이 떠 있는데
          왼쪽 메뉴와 위쪽 바만 밝게 남아 «저기는 누를 수 있다» 로 읽힌다.
          공용 확인 창(ConfirmModal)이 body 직속 포털로 그려 이 일을 대신한다. */}
      {openBlock && (
        <AppConfirmModal
          testId="evc-open-block"
          cancelTestId="evc-open-block-cancel"
          confirmTestId="evc-open-block-go"
          title={L.open}
          body={
            <span data-testid="evc-open-block-body">
                {fill(L.openBlockTemplate, {
                  type: openBlock.types
                    // [PW-1594] 서버가 하향 차수 단계(`leader_2`)를 돌려주면 `하향 2차` 로 적는다.
                    .map((t) => {
                      // [PW-3794] 옛 하향 id `manager_2` 도 같은 이름으로(PW-3000 — 일부 사이클 순서에 남아 있다).
                      // 차수가 2 이상인 사이클이면 1차도 `하향 1차`(정책 §5.13.2 차수 칩 이름).
                      const round = /^(?:leader|manager)_(\d+)$/.exec(t)?.[1]
                        ?? ((t === 'leader' || t === 'manager') &&
                          [...(openBlock.cycle?.reviewSequence?.order ?? []), ...openBlock.types].some((x) =>
                            /^(?:leader|manager)_\d+$/.test(x),
                          )
                          ? '1'
                          : null);
                      return round
                        ? fill(L.leaderRoundTypeName, { type: L[REVIEW_TYPE_KEYS.leader], round })
                        : (L[REVIEW_TYPE_KEYS[t]] ?? t);
                    })
                    .join(', '),
                })}
            </span>
          }
          confirmLabel={L.openBlockTemplateGo}
          cancelLabel={L.cancel}
          onCancel={() => setOpenBlock(null)}
          onConfirm={() => {
                    const target = openBlock;
                    setOpenBlock(null);
                    // 2단계로, 그리고 «비어 있는 그 유형» 으로 보낸다.
                    handleManage(target.cycle, { step: 1, tplType: target.types[0] });
                  }}
        />
        )}

      {openAfterSubmit && (
        <OpenConfirmModal
          cycle={openAfterSubmit}
          labels={L}
          onLoadImpact={
            onLoadOpenImpact
              ? (payload) =>
                  onLoadOpenImpact({
                    payload,
                    cycleId: draftSession?.cycleId ?? createdForOpen.current ?? null,
                  })
              : undefined
          }
          onLoadUpwardMissing={
            onLoadUpwardMissing ? (payload) => onLoadUpwardMissing({ payload }) : undefined
          }
          onCancel={() => setOpenAfterSubmit(null)}
          onConfirm={handleConfirmCreateOpen}
        />
      )}

      {openConfirm && (
        <OpenConfirmModal
          cycle={openConfirm}
          labels={L}
          onLoadImpact={onLoadOpenImpact ? (c) => onLoadOpenImpact({ cycle: c }) : undefined}
          onLoadUpwardMissing={onLoadUpwardMissing ? (c) => onLoadUpwardMissing({ cycle: c }) : undefined}
          onCancel={() => setOpenConfirm(null)}
          onConfirm={handleConfirmOpen}
        />
      )}

      {confirmModal?.advance && (
        <AdvanceConfirmModal
          title={confirmModal.title}
          body={confirmModal.body}
          confirmLabel={confirmModal.confirmLabel}
          labels={L}
          loadRecipients={confirmModal.loadRecipients}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}

      {confirmModal && !confirmModal.advance && (
        <AppConfirmModal
          title={confirmModal.title}
          body={confirmModal.body}
          confirmLabel={confirmModal.confirmLabel ?? L.confirm}
          cancelLabel={L.cancel}
          danger={confirmModal.danger}
          onConfirm={confirmModal.onConfirm}
          onCancel={() => setConfirmModal(null)}
        />
      )}

      {scheduleModal && (
        <ScheduleEditModal
          cycle={scheduleModal}
          labels={L}
          initialEdits={scheduleModalInit?.edits ?? null}
          initialConfirm={!!scheduleModalInit?.confirm}
          layout={scheduleEditLayout}
          displayText={displayText}
          onCancel={() => {
            setScheduleModalInit(null);
            setScheduleModal(null);
          }}
          onSave={handleSaveSchedule}
          onGoToReportReview={
            onGoToReportReview
              ? () => {
                  setScheduleModal(null);
                  onGoToReportReview(scheduleModal);
                }
              : undefined
          }
          isScheduleStartReached={isScheduleStartReached}
          isScheduleEndReached={isScheduleEndReached}
          pastPhaseEndExtendable={pastPhaseEndExtendable}
          onLoadPending={
            loadSchedulePending ? () => loadSchedulePending(scheduleModal) : undefined
          }
          startedPhaseIds={startedPhaseIdsOf ? startedPhaseIdsOf(scheduleModal) : null}
        />
      )}
    </div>
  );
}
