import { revealIfHidden } from '../shared/scrollToFocus.js';
import { Fragment, useState, useMemo, useRef, useCallback, useEffect, useId } from 'react';
import Checkbox from '../shared/Checkbox.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Button from '../shared/Button.jsx';
import AiMark from '../shared/AiMark.jsx';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import Toast from '../shared/Toast.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import { appFailureText, failureText, isNotifiedFailure } from '../shared/notifiedFailure.js';
import EvalSendChannelModal from './EvalSendChannelModal.jsx';
import EvalReportReviewSplit from './EvalReportReviewSplit.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import TextArea from '../shared/TextArea.jsx';
import Spinner from '../shared/Spinner.jsx';
import Tabs from '../shared/Tabs.jsx';
import Select from '../shared/Select.jsx';
import Stack from '../shared/Stack.jsx';
import { NoteText } from '../shared/SharedText.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { AlertIcon, ArrowRightIcon, InfoIcon, LockIcon, MoreIcon, svgProps } from './evalIcons.jsx';
import useLeaderCommentPolish from './useLeaderCommentPolish.js';
import {
  LeaderCommentPolishButton,
  LeaderCommentPolishUsed,
  LeaderCommentPolishResult,
} from './LeaderCommentPolish.jsx';
import { LEADER_COMMENT_POLISH_LABELS } from './leaderCommentPolishLabels.js';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';

/**
 * EvalReportReviewCanvas — 리포트 검수/발송 파이프라인 (G6).
 *
 * 피평가자별 등급·검수 상태를 표로 보여준다. 리더(조직장)는 직속 팀원 리포트를 1차 검수
 * 승인(+최종 코멘트), HR 은 승인된 리포트를 선택해 일괄 발송한다. 발송된 리포트만 피평가자가
 * 열람할 수 있다. spec-eval-cycle §6~7.
 */

const DEFAULT_LABELS = {
  title: '리포트 검수 · 발송',
  subtitle: '피평가자별 리포트를 검수하고 발송합니다.',
  countPending: '검수 대기',
  countApproved: '승인됨',
  countSent: '발송됨',
  colName: '피평가자',
  selectAll: '전체 선택',
  colGrade: '등급',
  colLeader: '담당 리더',
  colStatus: '상태',
  statusPending: '리더 작성 중',
  statusApproved: '승인 완료',
  // PW-1839 — 4단계 (정책 §8.6 · PW-1854 커트 결정 2026-10-17)
  statusExecPending: '본부장 승인 대기',
  statusHrReview: 'HR 검수 대기',
  tabAll: '전체',
  tabLeader: '리더 작성 중',
  tabExec: '본부장 승인 대기',
  tabHr: 'HR 검수 대기',
  tabApproved: '승인 완료',
  tabSent: '발송 완료',
  // pivit-work PW-2636 — 단계 줄 맨 끝 구성원 이의 탭(인사 담당자만).
  tabObjections: '구성원 이의',
  tabEmpty: '이 단계의 리포트가 없습니다.',
  // PW-2684 — 표 위 검색칸(피평가자·담당 리더 이름) · 맞는 사람이 없을 때
  searchPh: '피평가자 · 담당 리더 검색',
  searchEmpty: '검색 결과가 없습니다.',
  approveSelected: '선택 항목 일괄 승인',
  toastApprovedCount: '{count}명을 승인했습니다',
  toastApproveFailed: '{count}명은 승인하지 못했습니다',
  promote: 'HR 검수로 승격',
  toastPromoted: 'HR 검수로 넘겼습니다',
  execReject: '팀장에게 반려',
  execRejectModalTitle: '팀장에게 반려',
  execRejectModalDesc: '{name}님 리포트를 팀장에게 반려하여 다시 승인을 요청합니다',
  execRejectReasonPh: '팀장에게 전달할 반려 사유를 입력하세요',
  toastExecRejected: '팀장에게 반려했습니다',
  statusSent: '발송됨',
  approve: '승인',
  approved: '승인 완료',
  finalCommentPh: '최종 코멘트 (선택)',
  moreActions: '더 보기',
  refineMenu: '동료 리뷰 검수하기',
  approveModalTitle: '리포트 승인',
  approveModalDesc: '{name}님 리포트를 승인합니다',
  approveCommentLabel: '최종 코멘트 (선택)',
  // PW-2591 4회차 — 이름표는 18px 굵게, «(선택)»은 14px 옅은 글로 나눠 그린다(11-10 시안 ①).
  approveCommentName: '최종 코멘트',
  approveCommentOptional: '(선택)',
  approveCommentPh: '리포트에 함께 실릴 한마디를 적어 주세요',
  approveCancel: '취소',
  approveClose: '닫기',
  approveError: '승인하지 못했습니다. 다시 시도해 주세요.',
  // [PW-2591 · leader.policy §8.4·§8.5 · spec R-11·R-14·R-15] 승인 창 최종 코멘트
  approveCommentStartOther: '{round}차 평가자 {name}의 코멘트로 시작합니다. 고쳐서 보낼 수 있습니다',
  approveCommentCount: '{count}/{max}',
  approveCommentOver: '최대 {max}자까지 입력 가능합니다.',
  approveGradeAdjustedWarn:
    '캘리브레이션에서 등급이 조정되었습니다. 리더 코멘트가 최종 등급과 맞는지 확인한 뒤 승인하세요.',
  bulkApprovedSkipped: '{ok}명을 승인했습니다. {count}명은 하나씩 승인해 주세요: {names}',
  bulkNoneApprovedSkipped: '승인한 사람이 없습니다. {count}명은 하나씩 승인해 주세요: {names}',
  bulkApproveFailed: '{ok}명을 승인했습니다. {count}명은 승인하지 못했습니다. 다시 시도해 주세요',
  ...LEADER_COMMENT_POLISH_LABELS,
  sendSelected: '선택 발송',
  sendAllApproved: '승인분 일괄 발송',
  noRows: '검수할 리포트가 없습니다.',
  toastApproved: '검수 승인했습니다',
  toastSent: '리포트를 발송했습니다',
  toastError: '오류가 발생했습니다',
  selectHint: '발송할 승인분을 선택하세요.',
  // PW-863 — 한 사람만의 리포트 구성 예외 (정책 §8.3)
  sectionsOpen: '리포트 구성',
  sectionsClose: '접기',
  sectionsHint: '이 사람의 리포트에만 걸립니다. 사이클 전체 구성은 ‘리포트’ 탭에서 바꿉니다.',
  sectionsRequired: '필수',
  sectionsLocked: '이미 발송해 바꿀 수 없습니다.',
  sectionsReadOnly: '리포트 구성은 인사담당자만 바꿀 수 있습니다.',
  overrideBadge: '구성 예외',
  overrideTooltip: '사이클 기본 구성과 다른 항목 {count}개',
  sectionsError: '리포트 구성을 저장하지 못했습니다.',
  // TC-093: 검수 대기 리포트가 남아 있을 때 발송 시 강조
  incompleteSendWarn:
    '아직 승인 완료되지 않은 리포트가 {count}건 있습니다. 발송은 승인 완료된 리포트에만 적용됩니다.',
  // PW-711 — 동료 피드백 AI 톤 정제 + 인사담당자 검수 (정책 §8.5·§8.5-B)
  colRefine: '동료 피드백 다듬기',
  refinePending: '대기 중',
  // PW-3836 — 배지 글자는 정책 §8.5 «배지 상태» 행 그대로
  refineDone: '정제 완료',
  refineNeedsReview: 'HR 검수 필요',
  refineFailed: '정제 실패',
  /** 🔴 발송 버튼을 «감추지 않고» 그 자리에 띄우는 문구다(§8.5-B). */
  refineBlocked: '동료 리뷰 {count}건의 검수가 남았습니다',
  refineOpen: '검수하기',
  refineClose: '접기',
  refineHint:
    'AI 가 고친 글은 인사담당자가 확인해야 피평가자에게 나갑니다. 다듬기 전 원문은 그대로 남습니다.',
  refineOriginal: '원문 (다듬기 전)',
  refineRefined: '다듬은 글',
  refineNone: '검수할 동료 리뷰가 없습니다.',
  refineApprove: '승인',
  refineKeepOriginal: '원문 유지',
  refineEdit: '직접 수정',
  refineEditSave: '이 글로 확정',
  refineEditCancel: '취소',
  refineEditPh: '피평가자에게 나갈 글을 직접 쓰세요.',
  refineRetry: '재시도',
  refineSentLocked: '이미 발송된 리포트입니다.',
  // PW-3836 — 정제 실패도 §8.5 «재시도 실패 시 "원문 그대로 발송" 또는 "발송 보류"» 두 선택이라 안내도 그 둘을 가리킨다.
  refineFailedNote: '다듬지 못했습니다. 다시 시도하거나, 원문 그대로 보내거나 발송을 보류하세요.',
  refinePendingNote: '다듬는 중입니다. 잠시 뒤 다시 열어 보세요.',
  // PW-1853 — 체험 AI 횟수를 다 써서 정제를 건너뛴 «대기 중» (정책 §9.4 ②). 정제 실패와 같은 두 선택.
  refineTrialSkippedNote:
    '체험 AI 사용 횟수를 모두 써서 다듬지 않았습니다. 원문 그대로 보내거나 발송을 보류하세요.',
  refineSendOriginal: '원문 그대로 발송',
  refineHold: '발송 보류',
  refineHeldNote: '발송을 보류했습니다. 검수를 끝낼 때까지 이 구성원의 리포트는 나가지 않습니다.',
  refineDecided: '검수 완료',
  refineError: '검수 결과를 저장하지 못했습니다.',
  // PW-3836 — 원문을 그대로 싣는 세 버튼이 함께 거치는 확인 창 (정책 §8.5 «PW-3836» 상자 · §8.5-B · §9.4 ②)
  refineKeepConfirmTitle: '원문 그대로 리포트에 실을까요?',
  refineKeepConfirmBody:
    '이 리뷰는 AI가 다듬지 않은 글 그대로 {name} 님 리포트에 실립니다. 표현을 확인한 사람으로 내 이름과 시각이 남습니다.',
  refineKeepConfirmCancel: '취소',
  refineKeepConfirmOk: '원문으로 싣기',
  refineLoadError: '검수 목록을 불러오지 못했습니다.',
  /** 일괄 발송에서 막힌 사람이 빠졌을 때. §8.6 의 「미승인 N건은 제외됩니다」와 같은 꼴. */
  refineExcluded: '검수 미완 {count}명은 제외됩니다',
  // PW-2686 — «AI 요약으로만 공개» 동료 항목 요약 (hr 정책 §9.2-A-1). 인사담당자만 만들고 확인한다.
  /** PW-2686 — «AI 요약으로만 공개» 항목 답. 검수 잔여로 세지 않는다(hr §8.5 엣지). */
  refineSummaryOnlyNote: '원문 비공개: 요약으로만 실림',
  aisMenu: 'AI 요약으로만 공개',
  aisTitle: 'AI 요약으로만 공개',
  aisMake: '요약 만들기',
  aisNothingToMake: '만들 요약이 없습니다',
  aisRemake: '다시 만들기',
  aisConfirm: '확인',
  aisTag: 'AI 요약 · 응답 {count}건',
  aisDraftBadge: '미확인',
  aisConfirmedBadge: '확인',
  aisNone: '아직 요약을 만들지 않았습니다',
  aisGenerating: '요약을 만드는 중입니다',
  aisChanged: '동료 답이 바뀌어 요약을 다시 만들어야 합니다',
  aisFailed: '요약을 만들지 못했습니다',
  aisFailedNote: '이대로 보내면 피평가자에게 "요약을 생성하지 못해 이 항목은 공개되지 않았습니다"가 보입니다',
  aisConfirmError: '확인하지 못했습니다. 다시 시도해 주세요.',
  aisMakeError: '요약을 만들지 못했습니다. 다시 시도해 주세요.',
  aisLoadError: 'AI 요약을 불러오지 못했습니다.',
  /** 🔴 발송 버튼을 감추지 않고 그 자리에 띄운다(§9.2-A-1 «발송» · §8.5-B 와 같은 꼴). 누르면 그 칸이 열린다. */
  aisBlocked: 'AI 요약 {count}건의 확인이 남았습니다',
  aisExcluded: 'AI 요약 확인 미완 {count}명은 제외됩니다',
  toastSkippedAiSummary: 'AI 요약 확인 미완 {count}명',
  /** pivit-work PW-4125 · hr §8.4 — 하향 차수를 모두 건너뛴 사람의 최종 등급을 인사담당자가 고른다. */
  noGradeBadge: '등급 없음',
  gradePick: '등급 선택',
  gradePickName: '{name} 최종 등급',
  gradeEntered: '{name} 님이 {date}에 입력',
  gradeRequired: '최종 등급을 선택해야 승인하고 보낼 수 있습니다',
  gradeSelf: '본인의 등급은 다른 어드민이 넣어야 합니다.',
  downwardRequired: '하향 리뷰가 제출되어야 승인하고 보낼 수 있습니다',
  remakeRequired: '리포트를 다시 만든 뒤에 승인하고 보낼 수 있습니다.',
  noGradeExcluded: '등급 없음 {count}명은 제외됩니다',
  noReportExcluded: '리포트 없음 {count}명은 제외됩니다',
  toastSkippedNoGrade: '등급 없음 {count}명 제외',
  toastSkippedRemake: '리포트를 다시 만들어야 하는 {count}명 제외',
  toastGradeSaved: '최종 등급을 저장했습니다',
  openDownwardNote: '아직 내지 않은 하향 리뷰 {count}건은 보낸 뒤 쓸 수 없습니다.',
  // PW-978 — 대상자 탭에서 「제외됨」인 사람 (정책 §5.3.6 「발송하지 않는다 · `제외됨` 으로 표시」)
  statusExcluded: '제외됨',
  excludedNote: '대상자에서 제외된 {count}명은 발송하지 않습니다',
  /** 발송 뒤 알림 — 실제로 나간 수와, 제외되어 빠진 수. */
  toastSentCount: '{count}명에게 리포트를 발송했습니다',
  toastSkippedExcluded: '제외되어 보내지 않음 {count}명',
  /** PW-1228 — 발송 직전 채널 선택 창 (정책 §8.4). `sendChannels` 를 줄 때만 뜬다. */
  channelModalTitle: '평가 결과 발송',
  channelModalDesc: '{count}명에게 보낼 채널을 고르세요. 리포트 탭의 ‘발송 채널 기본값’이 미리 체크돼 있습니다.',
  channelModalSubmit: '발송',
  channelModalCancel: '취소',
  channelModalClose: '닫기',
  channelLocked: '항상 보냄',
  // PW-1458 — 인사담당자의 「리더에게 반려」 (정책 §8.2·§8.4)
  countRejected: '리더 반려',
  statusRejected: '리더 반려',
  rejectedNote: '리더에게 반려됨: 재검수 대기',
  rejectedReason: '반려 사유: {reason}',
  reject: '리더에게 반려',
  rejectModalTitle: '리더에게 반려',
  rejectModalDesc: '{name}님 리포트를 리더에게 반려하여 재검수를 요청합니다',
  rejectReasonLabel: '반려 사유',
  rejectReasonPh: '리더에게 전달할 반려 사유를 입력하세요\n예: 역량 평가 점수가 실제 성과와 다릅니다',
  rejectSubmit: '리더에게 반려',
  rejectCancel: '취소',
  rejectClose: '닫기',
  rejectError: '반려하지 못했습니다. 다시 시도해 주세요.',
  toastRejected: '리더에게 반려했습니다',
  // PW-1463 — 캘리브레이션에서 등급이 바뀐 사람 · HR 이 끈 항목 (리더 정책 §8.3·§8.5)
  gradeAdjusted: '등급 조정됨: 코멘트 검토 필요',
  sectionOffNote: '(이 섹션은 최종 리포트에 포함되지 않습니다)',
  // PW-1458 — 캘리브레이션 확정 직후 만드는 AI 해설 (정책 §8.1·§9.3)
  aiBadge: 'AI 생성',
  // PW-1860 — 다음 분기 목표 제안 (커트 결정 2026-10-17)
  nextGoalsOpen: '다음 분기 목표 제안 ({count})',
  nextGoalsClose: '접기',
  nextGoalsHint:
    'AI 가 셀프 리뷰·리더 리뷰·OKR 을 읽고 쓴 초안입니다. 한 줄에 제안 하나씩 고치면 승인할 때 함께 저장되어 리포트에 실립니다.',
  nextGoalsHintHr: '발송 전까지 고쳐 저장할 수 있습니다. 한 줄에 제안 하나씩 적습니다.',
  nextGoalsPh: '한 줄에 제안 하나씩 적어 주세요',
  nextGoalsEmpty: '아직 제안이 없습니다.',
  nextGoalsSave: '저장',
  nextGoalsLocked: '이미 발송해 바꿀 수 없습니다.',
  nextGoalsReadOnly: '승인한 제안은 인사담당자만 고칠 수 있습니다.',
  nextGoalsOff: '리포트 구성에서 꺼져 있어 이 사람의 리포트에는 실리지 않습니다.',
  nextGoalsTooMany: '제안은 {max}줄, 한 줄 {len}자까지 적을 수 있습니다.',
  nextGoalsError: '제안을 저장하지 못했습니다.',
  aiGenerating: '리포트 생성 중',
  aiFailed: '생성 실패',
  aiRegenerate: '재생성',
  aiWaitingPeer: '동료 리뷰 검수가 끝나면 만들어집니다',
  // pivit-work PW-4033 · TC-EVAL-566 — 줄 메뉴 «종합 요약 보기» → 줄 아래 «종합 요약»(AI 인사이트) 칸(hr §9.3-A)
  insightMenu: '종합 요약 보기',
  insightTitle: '종합 요약',
  insightNone: '아직 만들지 않았습니다',
  insightLoadError: '종합 요약을 불러오지 못했습니다.',
  aiPeerChanged: '요약을 만든 뒤 동료 글이 바뀌었습니다',
  // PW-3228 — 앞 요약이 있는 사람의 다시 만들기 실패(요약 정책 §8.5 «생성 실패» — 앞 요약과 그 상태는 그대로).
  aiRegenFailed: '요약을 다시 만들지 못했습니다',
  aiRegenerateError: '리포트를 다시 만들지 못했습니다. 잠시 후 다시 시도해 주세요.',
  // PW-1458 — 발송에서 빠진 것과 실패한 것 (정책 §8.6 예외 처리)
  toastSkippedNotApproved: '미승인 {count}건은 제외됩니다',
  sendFailedNote: '발송하지 못한 {count}명: {names}',
  resend: '재발송',
  // PW-1458 — 동료 피드백 다듬기 예외 (정책 §8.5 엣지)
  refineUnchanged: '톤 정제 완료 (수정 없음)',
  refineHiddenNote: '미공개 설정: 발송 시 미포함',
  // 2026-12-09 시안 «목록 | 고른 한 사람» 배치(layout="split" · report-review.html)
  splitTabReports: '리포트',
  splitListTitle: '리포트 목록',
  splitBulkApprove: '일괄 승인',
  splitBulkSend: '일괄 발송',
  splitStageLabel: '리포트 단계',
  splitCheckAll: '전체 선택',
  splitCheckOne: '선택',
  splitColMember: '구성원',
  splitColStatus: '리포트 상태',
  splitColTone: '톤 정제 상태',
  splitStatusHr: '검수 대기',
  splitRefineUnchanged: '수정 없음',
  splitRefineReview: 'HR 검수 필요',
  splitRefineFailed: '정제 실패',
  splitPickPrompt: '왼쪽 목록에서 구성원을 고르세요.',
  splitReportTitle: '{name} 님의 피드백 리포트',
  splitFinalGrade: '최종 등급',
  splitGateApprove: '리포트 승인',
  splitGatePeer: '동료 리뷰 검수',
  splitGateAi: 'AI 요약 확인',
  splitAiLeft: 'AI 요약 {count}건의 확인이 남았습니다',
  splitAiDone: 'AI 요약 확인 완료',
  splitSend: '발송하기',
  splitDocSummary: '종합 평가 요약',
  splitDocHighlights: '성과 하이라이트',
  splitDocStrengths: '강점',
  splitDocGrowth: '성장 영역',
  splitDocPeer: '동료 피드백 요약',
  splitDocAiOnly: 'AI 요약으로만 공개',
  splitAiMake: '요약 만들기',
  splitAiConfirm: '확인',
  splitAiRemake: '다시 만들기',
  splitAiEmpty: '아직 요약을 만들지 않았습니다',
  splitAiFailed: '요약을 만들지 못했습니다',
  splitAiFailedNote: '이대로 보내면 피평가자에게 "요약을 생성하지 못해 이 항목은 공개되지 않았습니다"가 보입니다',
};

/** PW-1458 — 반려 사유 최대 글자 수. 서버(`REJECTION_REASON_MAX`)와 같은 값이다. */
const REJECT_REASON_MAX = 500;
// 승인 처리기가 «앱이 이미 알린 실패(이용 정지 등)»를 돌려줄 때 — 창은 열어 두고 창 안 글은 쓰지 않는다(PW-2907).
const APPROVE_NOTIFIED = 'notified';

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

/**
 * PW-1839 — 색은 «누가 손을 써야 하나»로 가른다. PW-2684 — 기다리는 셋(리더·본부장·HR)은 «하는 중»이라
 * 파랑(딱지 뜻 표 progress), HR 이 승인한 것과 보낸 것은 초록, 리더에게 돌려보낸 것은 노랑.
 */
const STATUS_META = {
  // 색은 화면 CSS 가 아니라 공용 딱지 뜻(tone)으로 — 딱지는 status-badge.css·StatusBadge 한 곳에서 칠한다(PW-840).
  pending: { key: 'statusPending', cls: '', tone: 'progress' },
  exec_pending: { key: 'statusExecPending', cls: '', tone: 'progress' },
  leader_approved: { key: 'statusHrReview', cls: '', tone: 'progress' },
  hr_approved: { key: 'statusApproved', cls: 'is-approved' },
  sent: { key: 'statusSent', cls: 'is-sent' },
  leader_rejected: { key: 'statusRejected', cls: 'is-rejected' },
};

/**
 * PW-1839 — 단계 걸러보기 탭(정책 §8.6 「리더 작성 중 / 본부장 승인 대기 / HR 검수 대기 / 승인 완료 /
 * 발송 완료」) 앞에 «전체»를 둔다 — 없으면 모든 줄을 한눈에 보던 길이 사라진다. 단계 탭의 수와 줄은
 * 제외된 사람을 넣지 않는다(서버 셈과 같다 · PW-978). 제외된 사람은 «전체»에만 보인다.
 */
/**
 * PW-1839 · PW-2684 — 줄 네모 판정. 줄(`ReviewRow`)과 머리줄 «전체 선택»이 같은 판정을 쓴다 —
 * 따로 세우면 머리 네모가 줄에 없는 네모까지 켠다.
 * 네모는 «보낼 수 있는 줄»(인사담당자 · 승인 완료)과 «내가 승인할 줄» 둘 다에 단다.
 * 동료 리뷰 검수·AI 요약 확인이 남아 막히는 것은 «보내기»다 — 승인할 줄은 막지 않는다.
 */
/**
 * PW-3054 — 보내기를 막는 줄. 동료 리뷰 검수 · AI 요약 확인이 남았거나, «종합 요약»을 만드는 중이거나 아직 미뤄 둔 상태다(hr §9.3-A).
 * 미뤄 둔 채 검수 잔여가 0이면(끝남 알림을 놓침) 요약 없이 나가지 않게 막고, 줄에 [재생성]을 준다.
 * 줄 네모 · 고른 것 보내기 · 전체 발송이 같은 판정을 쓴다(서버 `sendReports` 도 같은 셋으로 거른다).
 */
function isSendBlocked(row) {
  return (
    isApproveBlocked(row) ||
    (row.unresolvedPeerRefinements ?? 0) > 0 ||
    (row.pendingAiSummaries ?? 0) > 0 ||
    row.aiInsightState === 'generating' ||
    row.aiInsightState === 'waiting_peer_review'
  );
}

/** pivit-work PW-4125 — 최종 등급이 없다(인사담당자가 고르기 전 · 늦게 지정한 하향 리뷰를 기다림). */
function lacksGrade(row) {
  return row.gradeState === 'missing' || row.gradeState === 'leader_pending';
}
/**
 * pivit-work PW-4264 — 첫 리포트가 없어 인사담당자의 승인 · 발송을 막는다(hr §8.4 «PW-4264» 상자).
 * 조직장 · 본부장 단계의 승인은 막지 않는다. 이유는 같은 줄의 «생성 실패» · AI 횟수 안내 · [재생성]이 보여 준다.
 */
function lacksReport(row) {
  if (row.reportMissing !== true || row.excluded === true) return false;
  const hrFirst = row.hrReviewsFirst === true && (row.status === 'pending' || row.status === 'leader_rejected');
  return hrFirst || row.status === 'leader_approved' || row.status === 'hr_approved';
}
/** 승인 · 발송을 함께 막는 줄 — 등급 없음 · 등급이나 하향 리뷰가 바뀐 뒤 리포트를 다시 만들기 전 · 첫 리포트 없음. 서버도 같은 셋으로 거절한다. */
function isApproveBlocked(row) {
  return lacksGrade(row) || row.remakeRequired === true || lacksReport(row);
}

function rowCheckState(row, canSend, myUserId) {
  const excluded = row.excluded === true;
  const canApprove =
    typeof row.canApprove === 'boolean'
      ? row.canApprove
      : row.leaderId === myUserId &&
        (row.status === 'pending' || row.status === 'leader_rejected') &&
        !excluded;
  const blocked = isSendBlocked(row);
  const sendable = canSend && row.status === 'hr_approved' && !excluded;
  return {
    selectable: sendable || canApprove,
    locked: canApprove ? isApproveBlocked(row) : sendable && blocked,
  };
}

/** pivit-work PW-4125 — 1차로 검수할 조직장이 없어 HR 이 바로 승인하는 줄은 «HR 검수 대기»다. 탭과 상태 딱지가 같은 판정을 쓴다. */
const stageStatusOf = (row) => (row.hrReviewsFirst === true && row.status === 'pending' ? 'leader_approved' : row.status);

const STAGE_TABS = [
  { key: 'all', label: 'tabAll', statuses: null },
  { key: 'leader', label: 'tabLeader', statuses: ['pending', 'leader_rejected'], count: (c) => (c.pending ?? 0) + (c.leaderRejected ?? 0) },
  { key: 'exec', label: 'tabExec', statuses: ['exec_pending'], count: (c) => c.execPending ?? 0 },
  { key: 'hr', label: 'tabHr', statuses: ['leader_approved'], count: (c) => c.leaderApproved ?? 0 },
  { key: 'approved', label: 'tabApproved', statuses: ['hr_approved'], count: (c) => c.hrApproved ?? 0 },
  { key: 'sent', label: 'tabSent', statuses: ['sent'], count: (c) => c.sent ?? 0 },
];

/** 리더 단계의 [승인]만 최종 코멘트를 받는다 — 본부장·HR 승인은 리더 코멘트를 건드리지 않는다. */
const isLeaderStep = (status) => status === 'pending' || status === 'leader_rejected';
/** PW-978 — 검수 상태와 다른 축이다. 제외된 사람은 상태가 무엇이든 이 딱지 하나만 보인다. */
const EXCLUDED_META = { key: 'statusExcluded', cls: 'is-excluded' };

/** PW-711 — 정책 §8.5 의 배지 넷. 색은 「사람이 손을 써야 하나」로 가른다. */
const REFINE_META = {
  pending: { key: 'refinePending', cls: 'is-pending' },
  refined: { key: 'refineDone', cls: 'is-done' },
  needs_hr_review: { key: 'refineNeedsReview', cls: 'is-review' },
  failed: { key: 'refineFailed', cls: 'is-failed' },
};

/**
 * PW-2686 — «AI 요약으로만 공개» 동료 항목 요약 칸 (hr 정책 §9.2-A-1).
 *
 * 피평가자에게는 그 항목 원문 대신 여기서 확인한 요약만 간다. 블록은 항목마다 하나 —
 * 만들기 전 · 만드는 중 · 미확인(노랑) · 확인(초록) · 만들지 못함(빨강) · 답이 바뀜. 직접 고치기는 없다.
 * 생김새는 톤 정제 칸(`RefinementPanel`)과 같은 판·카드이고, 요약 글은 원온원 AI 읽기 상자다.
 * [요약 만들기]는 디자이너 1on1 AI 버튼(`MemberAiButton`)을 «AI» 글자 없이 쓴다 — 버튼 글은 기획서 그대로.
 */
// `readOnly` — 만들기 · 다시 만들기 · 확인 버튼 없이 읽기만(회사 대표 «보기» · pivit-work PW-3583). 기본 false.
// `Translate` — pivit-work PW-4033 · eval §5.3.2: 블록마다 [번역]을 붙이는 호스트 컴포넌트
// `({ memberId, block, children }) => children(tr)`, `tr` = `{ action, notice, text(key, original), showing }`.
// `action` 은 블록 머리 오른쪽 끝, `notice` 는 요약 글 바로 위. 번역문이 보이는 동안(`showing`) [확인]은 그리지 않는다
// — 확인은 원문에서만(노랑·초록 바탕과 발송 막힘은 원문 상태 그대로). 주지 않으면 종전 그대로.
function PassTranslate({ children }) {
  return children(null);
}
function AiSummaryPanel({ memberId, L, load, onGenerate, onConfirm, readOnly = false, Translate = PassTranslate }) {
  const [review, setReview] = useState(null);
  const [error, setError] = useState(null);
  const [notice, setNotice] = useState(null);
  /** 지금 만드는 블록 — 서버 답이 올 때까지 «만드는 중»으로 그린다. */
  const [making, setMaking] = useState(() => new Set());
  const [confirming, setConfirming] = useState(null);

  useEffect(() => {
    let alive = true;
    Promise.resolve(load(memberId))
      .then((r) => {
        if (alive) setReview(r);
      })
      .catch(() => {
        if (alive) setError(L.aisLoadError);
      });
    return () => {
      alive = false;
    };
  }, [memberId, load, L.aisLoadError]);

  const errorLine = (text) => (
    <p className="evl-lcp-line is-error evrr-refine-error" role="alert">
      <AlertIcon size={16} />
      <span className="evl-lcp-line-text">{text}</span>
    </p>
  );
  if (error && !review) {
    return (
      <div className="evrr-refine" data-testid={`evrr-ais-${memberId}`}>
        {errorLine(error)}
      </div>
    );
  }
  if (!review) return null;
  const locked = review.reportSent === true;
  const stateOf = (b) => (making.has(b.templateItemId) ? 'generating' : b.state);
  const toMake = review.blocks
    .filter((b) => b.state === 'none' || b.state === 'changed')
    .map((b) => b.templateItemId);
  const busy = making.size > 0 || confirming != null;

  const generate = async (itemIds) => {
    const ids = itemIds ?? toMake;
    setMaking(new Set(ids));
    setError(null);
    setNotice(null);
    try {
      const next = await onGenerate(memberId, itemIds);
      // 체험·유료 AI 한도 — AI 를 부르지 않았다. 블록은 그대로 두고 결제 안내만 띄운다(§9.4).
      if (next?.notice) setNotice(next.notice);
      else if (next) {
        setReview(next);
        // 미확인·확인 블록을 다시 만들다 실패하면 직전 글이 그대로 와서 블록만으로는 실패가 안 보인다(§9.2-A-1).
        const failed = new Set(next.failedItemIds ?? []);
        if (next.blocks.some((b) => failed.has(b.templateItemId) && b.state !== 'failed')) {
          setError(L.aisMakeError);
        }
      }
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안에 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(e)) setError(L.aisMakeError);
    } finally {
      setMaking(new Set());
    }
  };
  const confirm = async (itemId) => {
    setConfirming(itemId);
    setError(null);
    try {
      const next = await onConfirm(memberId, itemId);
      if (next) setReview(next);
    } catch (e) {
      setError(appFailureText(e, L.aisConfirmError) || null);
    } finally {
      setConfirming(null);
    }
  };

  return (
    <div className="evrr-refine" data-testid={`evrr-ais-${memberId}`}>
      <div className="evrr-ais-head">
        <span className="evrr-refine-who">{L.aisTitle}</span>
        {!readOnly && (
        <span title={toMake.length === 0 || locked ? L.aisNothingToMake : undefined}>
          <MemberAiButton
            label={L.aisMake}
            aiWord={false}
            disabled={toMake.length === 0 || locked || busy}
            pending={making.size > 0 && toMake.every((id) => making.has(id)) && toMake.length > 0}
            onClick={() => generate(undefined)}
            testId={`evrr-ais-make-${memberId}`}
          />
        </span>
        )}
      </div>
      {locked && (
        <p className="evrr-refine-note" data-testid={`evrr-ais-sent-${memberId}`}>
          {L.refineSentLocked}
        </p>
      )}
      {error && errorLine(error)}
      {notice && <div data-testid={`evrr-ais-notice-${memberId}`}>{notice}</div>}
      {review.blocks.map((b) => {
        const st = stateOf(b);
        const shown = st === 'draft' || st === 'confirmed';
        const rowBusy = locked || busy;
        return (
          <Translate key={b.templateItemId} memberId={memberId} block={shown ? b : { ...b, summary: null }}>
            {(tr) => (
          <section
            className="evrr-refine-item"
            data-testid={`evrr-ais-block-${b.templateItemId}`}
            data-state={st}
          >
            <header className="evrr-refine-head">
              <span className="evrr-refine-who">{b.itemLabel}</span>
              {shown && (
                <StatusBadge className="ons-ai-tag evr-my-ai-tag" data-testid={`evrr-ais-tag-${b.templateItemId}`}>
                  <AiMark size={12} />
                  <span>{L.aisTag.replace('{count}', String(b.responseCount))}</span>
                </StatusBadge>
              )}
              {shown && b.authorNames.length > 0 && (
                <span className="evrr-refine-q" data-testid={`evrr-ais-authors-${b.templateItemId}`}>
                  {b.authorNames.join(' · ')}
                </span>
              )}
              {st === 'draft' && (
                <StatusBadge tone="warning" data-testid={`evrr-ais-draft-${b.templateItemId}`}>
                  {L.aisDraftBadge}
                </StatusBadge>
              )}
              {st === 'confirmed' && (
                <StatusBadge tone="success" data-testid={`evrr-ais-confirmed-${b.templateItemId}`}>
                  {L.aisConfirmedBadge}
                </StatusBadge>
              )}
              {/* [번역]은 머리 줄 오른쪽 끝 — 같은 화면 «종합 요약» 칸과 같은 자리 (pivit-work PW-4033 · 틀 §2 · eval §5.3.2) */}
              {shown && tr?.action && <span style={{ marginLeft: 'auto' }}>{tr.action}</span>}
            </header>

            {shown && tr?.notice}
            {shown && (
              <p
                className={`ono-my-readbox evrr-refine-text ${st === 'draft' ? 'is-ai-draft' : 'is-ai-confirmed'}`}
                data-testid={`evrr-ais-text-${b.templateItemId}`}
              >
                {tr?.text ? tr.text('summary', b.summary) : b.summary}
              </p>
            )}
            {st === 'none' && (
              <p className="evl-lcp-line is-muted">
                <InfoIcon size={16} />
                <span className="evl-lcp-line-text">{L.aisNone}</span>
              </p>
            )}
            {st === 'generating' && (
              <p className="evl-lcp-line is-muted" aria-busy="true" data-testid={`evrr-ais-generating-${b.templateItemId}`}>
                <Spinner size={16} />
                <span className="evl-lcp-line-text">{L.aisGenerating}</span>
              </p>
            )}
            {st === 'changed' && (
              <p className="evl-lcp-line is-warn" data-testid={`evrr-ais-changed-${b.templateItemId}`}>
                <AlertIcon size={16} />
                <span className="evl-lcp-line-text">{L.aisChanged}</span>
              </p>
            )}
            {st === 'failed' && (
              <>
                <p className="evl-lcp-line is-error" data-testid={`evrr-ais-failed-${b.templateItemId}`}>
                  <AlertIcon size={16} />
                  <span className="evl-lcp-line-text">{L.aisFailed}</span>
                </p>
                <p className="evrr-refine-note">{L.aisFailedNote}</p>
              </>
            )}

            {!readOnly && (st === 'draft' || st === 'confirmed' || st === 'failed' || st === 'changed') && (
              <div className="evl-lcp-foot">
                <div className="evl-lcp-actions">
                  <Button
                    variant="secondary"
                    size="sm"
                    disabled={rowBusy}
                    onClick={() => generate([b.templateItemId])}
                    data-testid={`evrr-ais-remake-${b.templateItemId}`}
                  >
                    {L.aisRemake}
                  </Button>
                  {st === 'draft' && !tr?.showing && (
                    <Button
                      variant="primary"
                      size="sm"
                      disabled={rowBusy}
                      pending={confirming === b.templateItemId}
                      onClick={() => confirm(b.templateItemId)}
                      data-testid={`evrr-ais-confirm-${b.templateItemId}`}
                    >
                      {L.aisConfirm}
                    </Button>
                  )}
                </div>
              </div>
            )}
          </section>
            )}
          </Translate>
        );
      })}
    </div>
  );
}

/**
 * PW-863 — 그 사람 줄을 펼쳐 «이 사람 리포트에만» 들어갈 항목을 켜고 끈다 (정책 §8.3).
 *
 * 사이클 전체 구성은 「리포트」 탭에 있다. 한 컨트롤로 두면 한 사람을 검수하다 전원
 * 리포트가 바뀌므로 자리를 가른 것이고, 여기서는 **그 사람만** 바뀐다.
 */
/**
 * pivit-work PW-4033 · TC-EVAL-566 — 줄 아래 «종합 요약»(AI 인사이트) 칸. 읽기만 한다(만들기 · 다시 만들기는 줄의 [재생성]).
 * `load(memberId)` → `{ state, insight, contentLocale }` — `state` 는 줄의 `aiInsightState` 와 같은 값이다.
 * 상태 글은 hr §9.3-A 그대로: 만드는 중 · «동료 리뷰 검수가 끝나면 만들어집니다» · 만들지 못함.
 * `Translate` — 호스트가 [번역]을 붙인다 `({ memberId, insight, children }) => children(tr)`
 * (`AiSummaryPanel` 과 같은 `tr` 모양). `action` 은 블록 머리 오른쪽 끝, `notice` 는 글 바로 위. 글이 없으면 `insight` 를 null 로 넘긴다.
 */
/*
 * `trialNotice` · `regenerate` (pivit-work PW-4033 · hr §9.3-A «AI 사용 한도를 다 씀» → §9.4 ①) — 체험 AI 횟수를 다 써서 만들지 못한
 * 칸에는 «생성 실패» 대신 줄과 같은 결제 안내(`trialAiNotice`)와 줄과 같은 [재생성](`evrr-regen-link`)을 그대로 세운다.
 * `regenerate` 는 `{ busy, run }` — 줄의 [재생성]과 같은 동작 · 같은 잠금이다. 둘 다 없으면 종전 «생성 실패» 줄이다.
 */
function InsightPanel({ memberId, L, load, Translate = PassTranslate, trialNotice = null, regenerate = null }) {
  const [view, setView] = useState(null);
  const [error, setError] = useState(null);
  useEffect(() => {
    let alive = true;
    Promise.resolve(load(memberId))
      .then((v) => {
        if (alive) setView(v);
      })
      .catch(() => {
        if (alive) setError(L.insightLoadError);
      });
    return () => {
      alive = false;
    };
  }, [memberId, load, L.insightLoadError]);

  if (error && !view) {
    return (
      <div className="evrr-refine" data-testid={`evrr-insight-${memberId}`}>
        <p className="evl-lcp-line is-error evrr-refine-error" role="alert">
          <AlertIcon size={16} />
          <span className="evl-lcp-line-text">{error}</span>
        </p>
      </div>
    );
  }
  if (!view) return null;
  const st = view.state ?? 'none';
  const text = typeof view.insight === 'string' && view.insight.trim() !== '' ? view.insight : null;
  return (
    <div className="evrr-refine" data-testid={`evrr-insight-${memberId}`}>
      <Translate memberId={memberId} insight={text ? view : { ...view, insight: null }}>
        {(tr) => (
          <section className="evrr-refine-item" data-state={st}>
            <header className="evrr-refine-head">
              <span className="evrr-refine-who">{L.insightTitle}</span>
              {text && (
                <StatusBadge className="ons-ai-tag evr-my-ai-tag">
                  <AiMark size={12} />
                  <span>{L.aiBadge}</span>
                </StatusBadge>
              )}
              {text && tr?.action && (
                <span style={{ marginLeft: 'auto' }} data-testid={`evrr-insight-translate-${memberId}`}>
                  {tr.action}
                </span>
              )}
            </header>
            {text && tr?.notice}
            {text && (
              <p className="ono-my-readbox evrr-refine-text is-ai-confirmed" data-testid={`evrr-insight-text-${memberId}`}>
                {tr?.text ? tr.text('summary', text) : text}
              </p>
            )}
            {st === 'generating' && (
              <p className="evl-lcp-line is-muted" aria-busy="true" data-testid={`evrr-insight-generating-${memberId}`}>
                <Spinner size={16} />
                <span className="evl-lcp-line-text">{L.aiGenerating}</span>
              </p>
            )}
            {st === 'waiting_peer_review' && (
              <p className="evl-lcp-line is-muted" data-testid={`evrr-insight-waiting-${memberId}`}>
                <InfoIcon size={16} />
                <span className="evl-lcp-line-text">{L.aiWaitingPeer}</span>
              </p>
            )}
            {(st === 'failed' || (st === 'trial_exhausted' && !trialNotice && !regenerate)) && !text && (
              <p className="evl-lcp-line is-error" data-testid={`evrr-insight-failed-${memberId}`}>
                <AlertIcon size={16} />
                <span className="evl-lcp-line-text">{L.aiFailed}</span>
              </p>
            )}
            {st === 'trial_exhausted' && !text && (trialNotice || regenerate) && (
              <>
                {trialNotice && <div data-testid={`evrr-insight-trial-${memberId}`}>{trialNotice}</div>}
                {regenerate && (
                  <span className="evrr-ai-state">
                    <button
                      type="button"
                      className="evc-link-btn evrr-regen-link"
                      disabled={regenerate.busy}
                      onClick={regenerate.run}
                      data-testid={`evrr-insight-regenerate-${memberId}`}
                    >
                      {L.aiRegenerate}
                    </button>
                  </span>
                )}
              </>
            )}
            {st === 'none' && !text && (
              <p className="evl-lcp-line is-muted" data-testid={`evrr-insight-none-${memberId}`}>
                <InfoIcon size={16} />
                <span className="evl-lcp-line-text">{L.insightNone}</span>
              </p>
            )}
          </section>
        )}
      </Translate>
    </div>
  );
}

function SectionPanel({ row, L, sectionOrder, requiredSections, canEdit, onToggleSection }) {
  const [busyKey, setBusyKey] = useState(null);
  const [error, setError] = useState('');
  const uid = useId();
  const locked = row.status === 'sent';

  const toggle = async (key) => {
    if (!canEdit || locked || busyKey) return;
    setBusyKey(key);
    setError('');
    try {
      await onToggleSection(row.memberId, key, !(row.sections?.[key] !== false));
    } catch (e) {
      // 전역 오류 화면으로 튕기지 않는다 — 펼쳐 둔 목록이 통째로 사라진다.
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      setError(appFailureText(e, L.sectionsError));
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="evrr-sections" data-testid={`evrr-sections-${row.memberId}`}>
      <p className="evrr-sections-hint">{L.sectionsHint}</p>
      <div className="evrr-sections-list">
        {sectionOrder.map((key) => {
          const required = requiredSections.includes(key);
          const on = required || row.sections?.[key] !== false;
          return (
            // 줄(`evrr-section` · 테스트가 잡는 자리)은 그대로 두고 네모만 공용 `Checkbox` 로 —
            // 브라우저 기본 파란 네모 대신 제품색 (PW-1936). 이름 글씨는 `htmlFor` 로 이어 눌러도 켜진다.
            <div
              key={key}
              className={`evrr-section${on ? '' : ' is-off'}${required ? ' is-required' : ''}`}
              data-testid={`evrr-section-${row.memberId}-${key}`}
            >
              <Checkbox
                id={`${uid}-${key}`}
                checked={on}
                disabled={required || !canEdit || locked || busyKey === key}
                onChange={() => toggle(key)}
              />
              <label className="evrr-section-label" htmlFor={`${uid}-${key}`}>
                {L.sectionLabels?.[key] ?? key}
              </label>
              {required && <span className="evrr-section-req">{L.sectionsRequired}</span>}
              {/* PW-1463 — 꺼 둔 항목은 «빠진다»를 글로도 적는다(리더 정책 §8.3). 취소선만으로는
                  읽기 전용인 리더가 «내가 못 누르는 것»과 «리포트에서 빠지는 것»을 가르지 못한다. */}
              {!on && (
                <span
                  className="evrr-section-off-note"
                  data-testid={`evrr-section-off-${row.memberId}-${key}`}>
                  {L.sectionOffNote}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {locked ? (
        <p className="evrr-sections-note" data-testid={`evrr-sections-locked-${row.memberId}`}>
          {L.sectionsLocked}
        </p>
      ) : !canEdit ? (
        <p className="evrr-sections-note">{L.sectionsReadOnly}</p>
      ) : null}
      {error && (
        <p className="evrr-sections-error" role="alert" data-testid={`evrr-sections-error-${row.memberId}`}>
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * PW-711 — 동료 리뷰 원문·다듬은 글 비교 검수 (정책 §8.5 「HR 검수 필요 조건」).
 *
 * 창(모달)이 아니라 줄 아래로 펼치는 칸이다. 형제인 「리포트 구성」 칸과 같은 모양이고,
 * 무엇보다 창을 띄우면 뒤쪽 막이 왼쪽 메뉴를 덮는지까지 매번 재야 한다 — 이 화면에는
 * 창이 필요한 이유가 없다(리뷰를 읽고 셋 중 하나를 고르는 일이다).
 */
// `readOnly` — 고치기 · 원문 유지 · 승인 · 다시 시도 · 보류 버튼 없이 읽기만(회사 대표 «보기» · pivit-work PW-3583). 기본 false.
// `memberName` — 원문 싣기 확인 창 본문의 «{name} 님 리포트» (PW-3836).
function RefinementPanel({ memberId, memberName, L, load, onDecide, onRetry, readOnly = false }) {
  const [review, setReview] = useState(null);
  const [error, setError] = useState(null);
  /** PW-3836 — 누른 리뷰의 저장 실패 `{ answerId, text }`. 그 리뷰 카드 안에 그린다. */
  const [failure, setFailure] = useState(null);
  /** PW-3836 — 원문 싣기 확인 창을 연 리뷰 id. [원문으로 싣기] 전에는 아무것도 저장하지 않는다. */
  const [keepAsk, setKeepAsk] = useState(null);
  const [notice, setNotice] = useState(null);
  const [busyId, setBusyId] = useState(null);
  const [editing, setEditing] = useState(null);
  const [draft, setDraft] = useState('');
  /** PW-1853 — 「발송 보류」를 고른 리뷰. 서버에 남기는 값이 아니다 — 보류는 «검수 미완 그대로 둔다»이다(§8.5-B). */
  const [held, setHeld] = useState(() => new Set());

  // 칸을 펼칠 때 한 번 읽어 온다. `setError(null)` 을 여기서 부르지 않는 것은
  // 렌더가 연쇄로 도는 것을 막기 위해서다 — 이 칸은 펼칠 때 새로 생기므로 초기값이 곧 비움이다.
  useEffect(() => {
    let alive = true;
    Promise.resolve(load(memberId))
      .then((r) => {
        if (alive) setReview(r);
      })
      .catch(() => {
        if (alive) setError(L.refineLoadError);
      });
    return () => {
      alive = false;
    };
  }, [memberId, load, L.refineLoadError]);

  const run = async (answerId, fn) => {
    setBusyId(answerId);
    setError(null);
    setFailure(null);
    setNotice(null);
    try {
      const next = await fn();
      // PW-1848 — `{ notice }` 는 실패가 아니라 AI 를 부르지 않은 까닭(체험 AI 소진 결제 안내)이다.
      // 목록은 그대로 두고 그 안내만 띄운다.
      // PW-3836 — 안내는 누른 리뷰 안(버튼 가까이)에 그린다(TC-EVAL-200 «각 버튼 가까이»). 칸 맨 위는 화면 밖일 수 있다.
      if (next?.notice) {
        setNotice({ answerId, node: next.notice });
        return;
      }
      if (next) setReview(next);
      setEditing(null);
    } catch (e) {
      // PW-3836 — 서버가 거절 이유를 줬으면(`userMessage`) 그 글을, 없으면(고장·연결 끊김) 늘 쓰던 글을 그 리뷰 안에.
      // 앱이 이미 알린 실패(이용 정지 등)는 겹쳐 적지 않는다.
      if (!isNotifiedFailure(e)) {
        const reason = typeof e?.userMessage === 'string' ? e.userMessage.trim() : '';
        setFailure({ answerId, text: reason || appFailureText(e, L.refineError) });
      }
      // 거절은 대개 «화면이 낡았다»는 뜻이다(다른 창에서 이미 끝냄 · 이미 발송) — 칸을 서버 값으로 다시 그린다.
      // 다시 읽기마저 못 하면 지금 칸을 그대로 둔다. 쓰던 «직접 수정» 글은 건드리지 않는다.
      try {
        const fresh = await load(memberId);
        if (fresh) setReview(fresh);
      } catch {
        /* 칸 그대로 */
      }
    } finally {
      setBusyId(null);
    }
  };

  const confirmKeep = async () => {
    const answerId = keepAsk;
    if (!answerId) return;
    await run(answerId, () => onDecide(answerId, 'keep_original'));
    setKeepAsk(null);
  };

  // [PW-2698 ⑥⑦] 생김새는 리포트 승인 창(PW-2591)과 같은 원온원 칸 모양 — 흰 판 · 흰 카드 · 원문 회색 읽기 상자 /
  // 다듬은 글 연보라 AI 읽기 상자 + AI 딱지 · 버튼은 오른쪽 끝 «보조 → 주» · 안내·실패는 아이콘 + 12px 줄.
  const errorLine = (text) => (
    <p className="evl-lcp-line is-error evrr-refine-error" role="alert">
      <AlertIcon size={16} />
      <span className="evl-lcp-line-text">{text}</span>
    </p>
  );
  if (error && !review) {
    return (
      <div className="evrr-refine" data-testid={`evrr-refine-${memberId}`}>
        {errorLine(error)}
      </div>
    );
  }
  if (!review) return null;
  // PW-1115 — 그 사람에게 리포트를 보낸 뒤에는 검수를 바꾸지 않는다. 바꾸면 이미 받은
  // 리포트와 저장된 글이 달라진다. 서버도 같은 때 거절한다.
  const locked = review.reportSent === true;

  return (
    <div className="evrr-refine" data-testid={`evrr-refine-${memberId}`}>
      <p className="evl-lcp-line is-muted">
        <InfoIcon size={16} />
        <span className="evl-lcp-line-text">{L.refineHint}</span>
      </p>
      {locked && (
        <p className="evrr-refine-note" data-testid={`evrr-refine-sent-${memberId}`}>
          {L.refineSentLocked}
        </p>
      )}
      {error && errorLine(error)}
      {review.items.length === 0 ? (
        <p className="evrr-refine-note" data-testid={`evrr-refine-empty-${memberId}`}>
          {L.refineNone}
        </p>
      ) : (
        review.items.map((item) => {
          const meta = REFINE_META[item.status] ?? REFINE_META.pending;
          const busy = locked || busyId === item.answerId;
          const isEditing = editing === item.answerId;
          const hasRefined = item.refinedText != null && item.refinedText !== '';
          return (
            <section
              className="evrr-refine-item"
              key={item.answerId}
              data-testid={`evrr-refine-item-${item.answerId}`}
            >
              <header className="evrr-refine-head">
                <span className="evrr-refine-who">{item.reviewerLabel}</span>
                {item.itemLabel && (
                  <span className="evrr-refine-q">{item.itemLabel}</span>
                )}
                <StatusBadge className={`evrr-badge ${meta.cls}`} title={L[meta.key]}>{L[meta.key]}</StatusBadge>
              </header>

              <div className="evrr-refine-compare">
                <div className="evrr-refine-col">
                  <span className="evrr-refine-col-label">{L.refineOriginal}</span>
                  <p className="ono-my-readbox evrr-refine-text is-original">{item.ceoHiddenOriginal ? <span data-testid="evrr-ceo-lock" style={{ marginRight: 'var(--spacing-xs)' }}><LockIcon size={12} /></span> : null}{item.originalText}</p>
                </div>
                <div className="evrr-refine-col">
                  <span className="evrr-refine-col-label">
                    <StatusBadge className="ons-ai-tag evr-my-ai-tag" data-testid={`evrr-refine-ai-tag-${item.answerId}`}>
                      <AiMark size={12} />
                      <span>{L.refineRefined}</span>
                    </StatusBadge>
                  </span>
                  <p
                    className={`ono-my-readbox evrr-refine-text ${hasRefined ? 'is-ai' : 'is-empty'}`}
                    data-testid={`evrr-refine-refined-${item.answerId}`}
                  >
                    {hasRefined ? item.refinedText : ''}
                  </p>
                </div>
              </div>

              {item.summaryOnly && (
                <p
                  className="evrr-refine-note"
                  data-testid={`evrr-refine-summary-only-${item.answerId}`}
                >
                  {L.refineSummaryOnlyNote}
                </p>
              )}
              {item.hiddenFromEvaluatee && (
                <p
                  className="evrr-refine-note"
                  data-testid={`evrr-refine-hidden-${item.answerId}`}
                >
                  {L.refineHiddenNote}
                </p>
              )}
              {item.status === 'pending' && !item.trialSkipped && (
                <p className="evrr-refine-note">{L.refinePendingNote}</p>
              )}
              {item.status === 'pending' && item.trialSkipped && (
                <p
                  className="evrr-refine-note"
                  data-testid={`evrr-refine-trial-skipped-${item.answerId}`}
                >
                  {held.has(item.answerId) ? L.refineHeldNote : L.refineTrialSkippedNote}
                </p>
              )}

              {notice?.answerId === item.answerId && (
                <div data-testid={`evrr-refine-notice-${memberId}`}>{notice.node}</div>
              )}
              {failure?.answerId === item.answerId && (
                <div data-testid={`evrr-refine-item-error-${item.answerId}`}>
                  {errorLine(failure.text)}
                </div>
              )}

              {isEditing ? (
                <div className="evrr-refine-edit">
                  <TextArea
                    className="ono-my-textarea evrr-refine-editor"
                    value={draft}
                    placeholder={L.refineEditPh}
                    onChange={(e) => setDraft(e.target.value)}
                    data-testid={`evrr-refine-editor-${item.answerId}`}
                  />
                  <div className="evl-lcp-foot">
                    <div className="evl-lcp-actions">
                      <Button variant="secondary" size="sm" onClick={() => setEditing(null)}>
                        {L.refineEditCancel}
                      </Button>
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busy || !draft.trim()}
                        onClick={() =>
                          run(item.answerId, () =>
                            onDecide(item.answerId, 'edit', draft.trim()),
                          )
                        }
                        data-testid={`evrr-refine-edit-save-${item.answerId}`}
                      >
                        {L.refineEditSave}
                      </Button>
                    </div>
                  </div>
                </div>
              ) : item.status === 'refined' ? (
                <span className="evrr-muted" data-testid={`evrr-refine-done-${item.answerId}`}>
                  {L.refineDecided}
                </span>
              ) : readOnly ? null : item.status === 'pending' && !item.trialSkipped ? (
                // PW-3836 — 다듬는 중인 리뷰는 서버가 승인·원문 유지·직접 수정을 모두 «검수할 리뷰가 아닙니다»로 거절한다.
                // 늘 실패하는 버튼(그중 원문 유지는 확인 창까지)을 두지 않는다 — 위 «다듬는 중» 안내만.
                null
              ) : item.status === 'pending' && item.trialSkipped ? (
                <div className="evl-lcp-foot">
                  <div className="evl-lcp-actions">
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => run(item.answerId, () => onRetry(item.answerId))}
                      data-testid={`evrr-refine-retry-${item.answerId}`}
                    >
                      {L.refineRetry}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => setKeepAsk(item.answerId)}
                      data-testid={`evrr-refine-keep-${item.answerId}`}
                    >
                      {L.refineSendOriginal}
                    </Button>
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy || held.has(item.answerId)}
                      onClick={() => setHeld((prev) => new Set(prev).add(item.answerId))}
                      data-testid={`evrr-refine-hold-${item.answerId}`}
                    >
                      {L.refineHold}
                    </Button>
                  </div>
                </div>
              ) : (
                <div className="evl-lcp-foot">
                  {item.status === 'failed' && held.has(item.answerId) && (
                    // 보류는 오류가 아니다 — 체험 AI 건너뜀 줄의 보류 안내와 같은 회색 메모
                    <span className="evrr-refine-note" data-testid={`evrr-refine-held-${item.answerId}`}>
                      {L.refineHeldNote}
                    </span>
                  )}
                  {item.status === 'failed' && !held.has(item.answerId) && (
                    <span
                      className="evl-lcp-line is-error evrr-refine-failed"
                      data-testid={`evrr-refine-failed-${item.answerId}`}
                    >
                      <AlertIcon size={16} />
                      <span className="evl-lcp-line-text">{L.refineFailedNote}</span>
                    </span>
                  )}
                  <div className="evl-lcp-actions">
                    {/* PW-3836 — 정제 실패의 선택은 §8.5 «재시도 · 원문 그대로 발송 · 발송 보류» 셋이다. 서버도 정제 실패의
                        직접 수정을 거절한다(eval-peer-tone-refinement.ts assertDecidable) — 늘 실패하는 버튼을 두지 않는다. */}
                    {item.status !== 'failed' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => {
                          setDraft(item.refinedText ?? item.originalText);
                          setEditing(item.answerId);
                        }}
                        data-testid={`evrr-refine-edit-${item.answerId}`}
                      >
                        {L.refineEdit}
                      </Button>
                    )}
                    <Button
                      variant="secondary"
                      size="sm"
                      disabled={busy}
                      onClick={() => setKeepAsk(item.answerId)}
                      data-testid={`evrr-refine-keep-${item.answerId}`}
                    >
                      {item.status === 'failed' ? L.refineSendOriginal : L.refineKeepOriginal}
                    </Button>
                    {/* PW-3836 — 정제 실패의 두 선택(§8.5 · TC-EVAL-548 5단계). 보류는 서버에 남기지 않는다(§8.5-B). */}
                    {item.status === 'failed' && (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy || held.has(item.answerId)}
                        onClick={() => setHeld((prev) => new Set(prev).add(item.answerId))}
                        data-testid={`evrr-refine-hold-${item.answerId}`}
                      >
                        {L.refineHold}
                      </Button>
                    )}
                    {item.status === 'failed' ? (
                      <Button
                        variant="secondary"
                        size="sm"
                        disabled={busy}
                        onClick={() => run(item.answerId, () => onRetry(item.answerId))}
                        data-testid={`evrr-refine-retry-${item.answerId}`}
                      >
                        {L.refineRetry}
                      </Button>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        disabled={busy}
                        onClick={() =>
                          run(item.answerId, () => onDecide(item.answerId, 'approve'))
                        }
                        data-testid={`evrr-refine-approve-${item.answerId}`}
                      >
                        {L.refineApprove}
                      </Button>
                    )}
                  </div>
                </div>
              )}
            </section>
          );
        })
      )}
      {keepAsk && (
        <ConfirmModal
          title={L.refineKeepConfirmTitle}
          body={L.refineKeepConfirmBody.replace('{name}', memberName || memberId)}
          cancelLabel={L.refineKeepConfirmCancel}
          confirmLabel={L.refineKeepConfirmOk}
          busy={busyId === keepAsk}
          busySpinner
          onConfirm={confirmKeep}
          onCancel={() => {
            if (busyId !== keepAsk) setKeepAsk(null);
          }}
          testId="evrr-keep-confirm"
          cancelTestId="evrr-keep-confirm-cancel"
          confirmTestId="evrr-keep-confirm-ok"
        />
      )}
    </div>
  );
}

/** PW-1860 — 서버와 같은 한도(`NEXT_GOALS_MAX` · `NEXT_GOAL_MAX_LENGTH`). 넘기면 누르기 전에 알린다. */
const NEXT_GOALS_MAX = 5;
const NEXT_GOAL_MAX_LENGTH = 300;

function parseGoals(text) {
  return String(text || '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
}

/**
 * PW-1860 — 그 사람 줄을 펼쳐 «다음 분기 목표 제안»을 보고 고친다 (커트 결정 2026-10-17).
 *
 * - 승인할 차례인 조직장: 고친 값이 [승인] 때 함께 저장된다(이 칸에는 저장 버튼이 없다).
 * - 인사담당자(`onSave` 를 받았을 때): 보내기 전까지 고쳐 [저장]한다.
 * - 그 밖: 읽기 전용 줄 목록.
 */
/** 팀장이 승인한 뒤 발송 전 — 본부장 승인 대기(PW-1839)·HR 검수 대기·승인 완료. 이때 제안은 인사담당자만 고친다. */
const GOALS_LOCKED_FOR_LEADER = new Set(['leader_approved', 'exec_pending', 'hr_approved']);

function NextGoalsPanel({ row, L, text, onText, mode, onSave }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const lines = parseGoals(text);
  const invalid =
    lines.length > NEXT_GOALS_MAX || lines.some((l) => l.length > NEXT_GOAL_MAX_LENGTH);
  const off = row.sections?.nextGoals === false;

  const save = async () => {
    if (busy || invalid) return;
    setBusy(true);
    setError('');
    try {
      await onSave(lines);
    } catch (e) {
      // 전역 오류 화면으로 튕기지 않는다 — 고치던 글이 사라진다.
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      setError(appFailureText(e, L.nextGoalsError));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="evrr-sections" data-testid={`evrr-goals-${row.memberId}`}>
      {mode !== 'read' && (
        <p className="evrr-sections-hint">{mode === 'hr' ? L.nextGoalsHintHr : L.nextGoalsHint}</p>
      )}
      {mode === 'read' ? (
        (row.nextGoals ?? []).length === 0 ? (
          <p className="evrr-sections-note">{L.nextGoalsEmpty}</p>
        ) : (
          <ul className="evrr-goals-list">
            {row.nextGoals.map((g, i) => (
              <li className="evrr-section" key={`${i}-${g}`}>
                <ArrowRightIcon size={14} />
                <span className="evrr-section-label">{g}</span>
              </li>
            ))}
          </ul>
        )
      ) : (
        <TextArea
          rows={4}
          value={text}
          placeholder={L.nextGoalsPh}
          onChange={(e) => onText(e.target.value)}
          data-testid={`evrr-goals-input-${row.memberId}`}
        />
      )}
      {invalid && (
        <p className="evrr-sections-error" role="alert" data-testid={`evrr-goals-invalid-${row.memberId}`}>
          {L.nextGoalsTooMany
            .replace('{max}', String(NEXT_GOALS_MAX))
            .replace('{len}', String(NEXT_GOAL_MAX_LENGTH))}
        </p>
      )}
      {mode === 'hr' && (
        <div>
          <button
            type="button"
            className="evc-btn is-primary"
            disabled={busy || invalid}
            onClick={save}
            data-testid={`evrr-goals-save-${row.memberId}`}
          >
            {L.nextGoalsSave}
          </button>
        </div>
      )}
      {off && (
        <p className="evrr-sections-note" data-testid={`evrr-goals-off-${row.memberId}`}>
          {L.nextGoalsOff}
        </p>
      )}
      {mode === 'read' && row.status === 'sent' ? (
        <p className="evrr-sections-note">{L.nextGoalsLocked}</p>
      ) : mode === 'read' && GOALS_LOCKED_FOR_LEADER.has(row.status) ? (
        <p className="evrr-sections-note">{L.nextGoalsReadOnly}</p>
      ) : null}
      {error && (
        <p className="evrr-sections-error" role="alert" data-testid={`evrr-goals-error-${row.memberId}`}>
          {error}
        </p>
      )}
    </div>
  );
}

/**
 * PW-1922 — 줄의 [⋯] 메뉴. 표(`.evrr-table`)가 `overflow: hidden` 이라 칸 안에 그리면 마지막 줄에서
 * 잘린다 — 공용 껍데기 `AnchoredLayer`(포털 · 창 좌표 · 아래가 좁으면 위로)에 태운다. 면·항목 모양은
 * 구성원 목록 «⋯» 메뉴(`.admin-emp-row-menu`)와 같은 값이다.
 */
function RowMenu({ anchorSelector, items, onClose }) {
  const ref = useRef(null);
  useDismissLayer(onClose, ref, anchorSelector);
  const firstDanger = items.findIndex((it) => it.danger);
  return (
    <AnchoredLayer
      anchorSelector={anchorSelector}
      align="right"
      panelRef={ref}
      className="evrr-row-menu"
      role="menu"
      style={{ zIndex: ROW_MENU_Z }}
    >
      {items.map((it, i) => (
        <Fragment key={it.key}>
          {i === firstDanger && i > 0 && <div className="evrr-row-menu-divider" />}
          <button
            type="button"
            role="menuitem"
            className={`evrr-row-menu-item${it.danger ? ' is-danger' : ''}`}
            disabled={it.disabled}
            onClick={() => {
              it.onClick();
              onClose();
            }}
            data-testid={it.testId}
          >
            {it.label}
          </button>
        </Fragment>
      ))}
    </AnchoredLayer>
  );
}

/** PW-2684 — 안내 띠(빨강) 앞 동그라미 느낌표. 색은 띠 글자색을 따른다. */
function AlertGlyph() {
  return (
    <svg {...svgProps(16)}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v5M12 16h.01" />
    </svg>
  );
}

/** PW-2684 — [선택 발송] 앞 종이비행기. */
function SendGlyph() {
  return (
    <svg {...svgProps(16)}>
      <path d="M21 3L10 14" />
      <path d="M21 3l-7 18-4-7-7-4z" />
    </svg>
  );
}

/** 표 위에 뜨는 줄 메뉴의 겹침 순서 — 구성원 목록 «⋯» 메뉴와 같은 값. */
const ROW_MENU_Z = 1000;

/**
 * [PW-2591] 리포트 승인 창 «최종 코멘트» 칸 묶음.
 *
 * 모양은 11-10 커트가 고른 시안(pivit-work PW-2591 11-10 22:02 댓글 ①~⑩) — 디자이너 원온원
 * «내 작성» 칸(one_on_one.css `.ono-my-field-head`·`-field-label-row`·`-field-aux`·`-textarea`, stesslee 1d9b5e5b)을
 * 그대로 쓰고, 이름표는 타임라인 창 이름표(`.tl-group-modal-label` 18/28) 값이다. 글과 나오는 조건은 앞 회차 그대로다.
 * 다듬기 카드 상태는 이 묶음이 들고 있어 창을 닫으면 함께 사라진다(R-6).
 */
function ApproveCommentField({ row, comment, setComment, polished, setPolished, commentMax, onPolishComment, L }) {
  const testId = `evrr-comment-${row.memberId}`;
  const polish = useLeaderCommentPolish({
    comment,
    onPolish: (text) => onPolishComment(row.memberId, text),
  });
  const over = comment.length > commentMax;
  return (
    <div className="evrr-approve-field">
      <div className="ono-my-field-head">
        <div className="ono-my-field-label-row">
          <label className="evrr-approve-label" htmlFor={testId}>
            {L.approveCommentName}
            <span className="evrr-approve-optional">{L.approveCommentOptional}</span>
          </label>
          {polished && <LeaderCommentPolishUsed L={L} testId={testId} />}
        </div>
        {onPolishComment && <LeaderCommentPolishButton polish={polish} L={L} testId={testId} />}
      </div>
      {/* [PW-2591 · R-11] 남의 글로 시작하면 누구 글인지 알린다 — 남의 글이 내 글로 보이지 않게. */}
      {row.commentStart?.source === 'round' && (
        <span className="evl-lc-start-note" data-testid={`evrr-comment-start-${row.memberId}`}>
          {L.approveCommentStartOther
            .replace('{round}', String(row.commentStart.round ?? ''))
            .replace('{name}', row.commentStart.evaluatorName || '')}
        </span>
      )}
      <TextArea
        id={testId}
        rows={5}
        value={comment}
        placeholder={L.approveCommentPh}
        // 원온원 «내 작성» 칸 모양 + 다듬은 문구를 쓴 칸은 초록(확인 — 하향 리뷰 .evm-textarea.is-ai-confirmed 와 같은 뜻)
        className={`ono-my-textarea evrr-approve-textarea${polished ? ' is-ai-confirmed' : ''}`}
        onChange={(e) => {
          setComment(e.target.value);
          setPolished(false);
        }}
        data-testid={testId}
      />
      {/* 칸 바로 아래 한 줄 — 왼쪽 버튼 안내 · 오른쪽 글자 수(시안 ④) */}
      <div className="evl-lc-aux">
        {onPolishComment ? <span className="ono-my-field-aux evl-lc-hint">{L.polishHint}</span> : <span />}
        <span
          className={`ono-my-field-aux evl-lc-count${over ? ' is-over' : ''}`}
          data-testid={`evrr-comment-count-${row.memberId}`}
        >
          {L.approveCommentCount.replace('{count}', String(comment.length)).replace('{max}', String(commentMax))}
        </span>
      </div>
      {over && (
        <p className="evl-lc-over" role="alert" data-testid={`evrr-comment-over-${row.memberId}`}>
          {L.approveCommentOver.replace('{max}', String(commentMax))}
        </p>
      )}
      {onPolishComment && (
        <LeaderCommentPolishResult
          polish={polish}
          onUse={(text) => {
            setComment(text);
            setPolished(true);
          }}
          stacked
          L={L}
          testId={testId}
        />
      )}
      {/* [PW-2591 · R-14] 등급이 조정된 사람 + 칸에 글 — 막지 않는다. 낱말·AI 판정 없음.
          시안처럼 칸 묶음 맨 아래(다듬기 카드 아래) — 버튼 위에 두면 다듬기 버튼 툴팁에 가렸다(11-09 dev).
          모양은 안내 줄(원온원 .ono-filter-notice — 주의 아이콘 16 + 12px, 바탕 없음) · 색은 주의(시안 ⑤). */}
      {row.gradeAdjusted === true && comment.trim() && (
        <p className="evl-lcp-line is-warn" data-testid={`evrr-grade-warn-${row.memberId}`}>
          <AlertIcon size={16} />
          <span className="evl-lcp-line-text">{L.approveGradeAdjustedWarn}</span>
        </p>
      )}
    </div>
  );
}

function ReviewRow({
  row,
  L,
  gradeLabels,
  myUserId,
  canSend,
  checked,
  onToggle,
  onApprove,
  sectionOrder,
  requiredSections,
  canEditSections,
  onToggleSection,
  refinement,
  aiSummaries,
  insights = null,
  canReject,
  onAskReject,
  onRegenerate,
  trialAiNotice,
  onPromote,
  onSaveNextGoals,
  onPolishComment,
  onApproveErrorClose = null,
  commentMax = 500,
  gradeOptions = [],
  onEnterGrade = null,
  fmtDate = (iso) => String(iso ?? '').slice(0, 10),
}) {
  const [gradeBusy, setGradeBusy] = useState(false);
  const [comment, setComment] = useState('');
  // [PW-2591] 「✓ 다듬은 문구를 썼습니다」 — 칸을 다시 고치면 지운다. 창을 닫으면 칸과 함께 사라진다.
  const [commentPolished, setCommentPolished] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  // 손대기 전(`null`)에는 서버 값을 그대로 보인다 — AI 초안이 막 나왔거나 저장한 값이 따라온다.
  const [goalsDraft, setGoalsDraft] = useState(null);
  const goalsText = goalsDraft ?? (row.nextGoals ?? []).join('\n');
  const [regenBusy, setRegenBusy] = useState(false);
  const [regenNotice, setRegenNotice] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [refineOpen, setRefineOpen] = useState(false);
  const [aisOpen, setAisOpen] = useState(false);
  const [insightOpen, setInsightOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [approveAsk, setApproveAsk] = useState(false);
  // 승인 창 안 실패 글 — 서버가 준 이유(없으면 고정 문구). 빈 글이면 그리지 않는다 (pivit-work PW-3024).
  const [approveError, setApproveError] = useState('');
  const isMyReport = row.leaderId === myUserId;
  const excluded = row.excluded === true;
  // PW-1053 — 누를 수 있나는 서버가 줄마다 준 값(`canApprove`)을 쓴다. 담당 리더 id 로 따로
  // 판정하면 본부장에게 산하 팀원 줄은 보이는데 [승인]이 없었다. 값이 없으면 종전 판정.
  const canApprove =
    typeof row.canApprove === 'boolean'
      ? row.canApprove
      : isMyReport &&
        (row.status === 'pending' || row.status === 'leader_rejected') &&
        !excluded;
  const rejected = row.status === 'leader_rejected' && !excluded;
  const gradeAdjustedOpen =
    row.gradeAdjusted === true &&
    !excluded &&
    (row.status === 'pending' || row.status === 'leader_rejected');
  const aiState = row.aiInsightState ?? 'none';
  // PW-1853 — 체험 AI 횟수를 다 써서 리포트 해설이나 톤 정제를 건너뛴 줄. 누르지 않아도 결제 안내를 띄운다(정책 §9.4 ①②).
  const trialRowNotice =
    !excluded &&
    trialAiNotice &&
    (aiState === 'trial_exhausted' || row.peerRefinementTrialSkipped === true)
      ? trialAiNotice
      : null;
  // 펼친 «종합 요약 보기» 칸이 같은 결제 안내를 그 칸 안에 세운다(hr §9.3-A → §9.4 ①) — 줄 아래 같은 안내를 겹쳐 두지 않는다.
  const insightCarriesTrial = insightOpen && !!insights && aiState === 'trial_exhausted' && row.peerRefinementTrialSkipped !== true;
  const meta = excluded
    ? EXCLUDED_META
    : (STATUS_META[stageStatusOf(row)] ?? STATUS_META.pending);
  const overrideCount = row.overrideCount ?? 0;
  const hasSections = sectionOrder.length > 0;
  // PW-711 — 검수 잔여는 **서버가 센 값**을 그대로 쓴다. 화면이 다시 세면 발송을 막는
  // 서버 판정과 갈려서 「눌리는데 안 나간다」가 된다(정책 §8.5-B).
  const unresolved = row.unresolvedPeerRefinements ?? 0;
  const refineMeta = row.peerRefinementStatus
    ? (REFINE_META[row.peerRefinementStatus] ?? null)
    : null;
  // PW-1458 — AI 가 아무것도 고치지 않았으면 「완료」가 아니라 「수정 없음」으로 가른다(§8.5 엣지).
  const refineText =
    row.peerRefinementStatus === 'refined' && row.peerRefinementUnchanged === true
      ? L.refineUnchanged
      : refineMeta
        ? L[refineMeta.key]
        : null;

  const regenerate = async () => {
    setRegenBusy(true);
    setRegenNotice(null);
    try {
      // PW-1848 — `{ notice }` 를 돌려받으면 AI 를 부르지 않은 까닭(체험 AI 소진)을 줄 아래에 띄운다.
      const out = await onRegenerate(row.memberId);
      // PW-3054 — 안내가 함수면 [닫기]를 이어 준다(`(close) => 안내`). 닫을 길이 없으면 줄 아래에 계속 남았다.
      if (out?.notice) {
        setRegenNotice(
          typeof out.notice === 'function' ? out.notice(() => setRegenNotice(null)) : out.notice,
        );
      }
    } finally {
      setRegenBusy(false);
    }
  };
  // PW-2686 — «AI 요약으로만 공개» 블록 확인이 남아도 «보내기»가 막힌다. 수는 서버가 센 값 그대로(§9.2-A-1).
  const aiPending = row.pendingAiSummaries ?? 0;
  const aiTargets = row.aiSummaryTargets ?? 0;
  const blocked = unresolved > 0 || aiPending > 0;

  const noGrade = !excluded && lacksGrade(row);
  const approveBlocked = !excluded && row.status !== 'sent' && isApproveBlocked(row);
  // 등급을 고를 수 있나는 서버가 줄마다 준 값(`canEnterGrade`)만 본다 — 본인 줄 · 발송한 줄에는 선택 칸이 없다.
  const gradePick = row.canEnterGrade === true && !!onEnterGrade;
  const blockedNote = !approveBlocked
    ? null
    : row.gradeState === 'leader_pending'
      ? L.downwardRequired
      : row.gradeState === 'missing'
        ? canSend && row.memberId === myUserId
          ? L.gradeSelf
          : L.gradeRequired
        : aiState === 'generating' || row.remakeRequired !== true
          ? null
          : L.remakeRequired;
  const enterGrade = async (gradeKey) => {
    if (!gradeKey || gradeKey === row.gradeKey) return;
    setGradeBusy(true);
    try {
      await onEnterGrade(row.memberId, gradeKey);
    } finally {
      setGradeBusy(false);
    }
  };

  const goalLines = parseGoals(goalsText);
  const goalsInvalid =
    goalLines.length > NEXT_GOALS_MAX ||
    goalLines.some((l) => l.length > NEXT_GOAL_MAX_LENGTH);
  const goalsMode = excluded
    ? null
    : canApprove
      ? 'approve'
      : onSaveNextGoals && row.status !== 'sent'
        ? 'hr'
        : 'read';
  const saveGoals = async (lines) => {
    await onSaveNextGoals(row.memberId, lines);
    setGoalsDraft(null);
  };

  const leaderStep = isLeaderStep(row.status);
  const approve = async () => {
    setBusy(true);
    setApproveError('');
    try {
      // PW-1839 — 화면이 본 상태를 함께 넘긴다. 그 사이 다른 사람이 처리했으면 서버가 거절한다.
      // PW-1860 — 화면에 보인(고친) 제안을 함께 보낸다. 승인한 순간의 값으로 굳는다.
      const ok = await onApprove(
        row.memberId,
        leaderStep ? comment.trim() || null : undefined,
        row.status,
        goalLines,
        { inline: approveAsk },
      );
      if (ok && typeof ok === 'object') setApproveError(ok.failed);
      else if (ok !== APPROVE_NOTIFIED) setApproveAsk(false);
    } finally {
      setBusy(false);
    }
  };
  const promote = async () => {
    setBusy(true);
    try {
      await onPromote(row.memberId, row.status);
    } finally {
      setBusy(false);
    }
  };
  const { selectable, locked: lockedForSend } = rowCheckState(row, canSend, myUserId);

  // PW-1922 — 줄 오른쪽에는 [승인]과 [⋯]만 둔다. 나머지 동작은 이 메뉴에 모으고, 돌려보내는 동작은
  // 예외라 맨 아래 빨간 글씨로 둔다. 항목마다 보이는 조건은 종전 버튼 그대로다.
  const menuItems = [
    refinement && refineMeta && {
      key: 'refine',
      label: L.refineMenu,
      onClick: () => setRefineOpen((v) => !v),
      testId: `evrr-refine-toggle-${row.memberId}`,
    },
    insights && !excluded && {
      key: 'insight',
      label: L.insightMenu,
      onClick: () => setInsightOpen((v) => !v),
      testId: `evrr-insight-toggle-${row.memberId}`,
    },
    aiSummaries && aiTargets > 0 && !excluded && {
      key: 'ais',
      label: L.aisMenu,
      onClick: () => setAisOpen((v) => !v),
      testId: `evrr-ais-toggle-${row.memberId}`,
    },
    goalsMode && {
      key: 'goals',
      label: L.nextGoalsOpen.replace('{count}', String((row.nextGoals ?? []).length)),
      onClick: () => setGoalsOpen((v) => !v),
      testId: `evrr-goals-toggle-${row.memberId}`,
    },
    hasSections && {
      key: 'sections',
      label: L.sectionsOpen,
      onClick: () => setOpen((v) => !v),
      testId: `evrr-sections-toggle-${row.memberId}`,
    },
    // PW-1839 — 인사담당자가 본부장 승인 대기를 건너뛴다(정책 §8.6 「본부장 승인 우회」).
    canSend && onPromote && row.status === 'exec_pending' && !excluded && {
      key: 'promote',
      label: L.promote,
      disabled: busy,
      onClick: promote,
      testId: `evrr-promote-${row.memberId}`,
    },
    // PW-1839 — 본부장 자기 차례인 줄의 [팀장에게 반려] (서버가 줄마다 준 값).
    row.canExecReject === true && onAskReject && {
      key: 'exec-reject',
      label: L.execReject,
      danger: true,
      onClick: () => onAskReject(row, 'exec'),
      testId: `evrr-exec-reject-${row.memberId}`,
    },
    // PW-1458 — 서버가 줄마다 준 «돌려보낼 수 있나»와 보는 사람(인사담당자)을 함께 본다.
    canReject && onAskReject && row.rejectable === true && {
      key: 'reject',
      label: L.reject,
      danger: true,
      onClick: () => onAskReject(row, 'hr'),
      testId: `evrr-reject-${row.memberId}`,
    },
  ].filter(Boolean);

  return (
    <>
    <div className="evrr-row" data-testid={`evrr-row-${row.memberId}`}>
      <div className="evrr-cell">
        {selectable && (
          <Checkbox
            checked={checked && !lockedForSend}
            disabled={lockedForSend}
            onChange={() => onToggle(row.memberId)}
            data-testid={`evrr-check-${row.memberId}`}
            aria-label={row.name}
          />
        )}
      </div>
      <div className="evrr-cell evrr-name">
        <span className="evrr-name-main">
          {row.name || row.memberId}
          {overrideCount > 0 && (
            <StatusBadge
              className="evrr-badge is-override"
              title={L.overrideTooltip.replace('{count}', String(overrideCount))}
              data-testid={`evrr-override-${row.memberId}`}>
              {L.overrideBadge}
            </StatusBadge>
          )}
          {row.aiGenerated === true && (
            <StatusBadge
              className="evrr-badge is-ai"
              data-testid={`evrr-ai-badge-${row.memberId}`}>
              {L.aiBadge}
            </StatusBadge>
          )}
          {noGrade && (
            <StatusBadge className="evrr-badge" tone="warning" data-testid={`evrr-no-grade-${row.memberId}`}>
              {L.noGradeBadge}
            </StatusBadge>
          )}
        </span>
        {/* PW-1463 — 위원회가 등급을 바꾼 사람(서버 판정). 승인하기 전까지만 — 승인했으면 이미
            코멘트를 본 것이다(리더 정책 §8.5 엣지). */}
        {gradeAdjustedOpen && (
          <span className="evrr-adjusted" data-testid={`evrr-adjusted-${row.memberId}`}>
            <span className="evrr-adjusted-dot" aria-hidden />
            {L.gradeAdjusted}
          </span>
        )}
        {row.department && <span className="evrr-name-sub">{row.department}</span>}
        {overrideCount > 0 && (
          <span className="evrr-name-sub" data-testid={`evrr-override-note-${row.memberId}`}>
            {L.overrideTooltip.replace('{count}', String(overrideCount))}
          </span>
        )}
      </div>
      <div className="evrr-cell evrr-grade">
        <Stack gap="xs">
        {gradePick ? (
          <Select
            size="sm"
            value={row.gradeKey ?? ''}
            placeholder={L.gradePick}
            options={gradeOptions.map((g) => ({ value: g.gradeKey, label: g.label }))}
            disabled={gradeBusy}
            aria-label={L.gradePickName.replace('{name}', row.name || row.memberId)}
            onChange={(e) => enterGrade(e.target.value)}
            data-testid={`evrr-grade-pick-${row.memberId}`}
          />
        ) : row.gradeKey ? (
          (gradeLabels?.[row.gradeKey] ?? row.gradeKey)
        ) : (
          ''
        )}
        {row.gradeEnteredByName && row.gradeEnteredAt && (
          <NoteText tone="read" data-testid={`evrr-grade-entered-${row.memberId}`}>
            {L.gradeEntered
              .replace('{name}', row.gradeEnteredByName)
              .replace('{date}', fmtDate(row.gradeEnteredAt).replace(/ /g, '\u00a0'))}
          </NoteText>
        )}
        </Stack>
      </div>
      <div className="evrr-cell evrr-leader">{row.leaderName ?? ''}</div>
      <div className="evrr-cell evrr-refine-cell">
        {refineMeta ? (
          <>
            <StatusBadge
              className={`evrr-badge ${refineMeta.cls}`}
              data-testid={`evrr-refine-badge-${row.memberId}`}>
              {refineText}
            </StatusBadge>
            {unresolved > 0 && refinement && (
              <button
                type="button"
                className="evrr-refine-link"
                onClick={() => setRefineOpen((v) => !v)}
                data-testid={`evrr-refine-blocked-${row.memberId}`}
              >
                {L.refineBlocked.replace('{count}', String(unresolved))}
              </button>
            )}
          </>
        ) : aiPending === 0 || !aiSummaries ? (
          <span className="evrr-muted"></span>
        ) : null}
        {aiPending > 0 && aiSummaries && !excluded && (
          <button
            type="button"
            className="evrr-refine-link"
            onClick={() => setAisOpen(true)}
            data-testid={`evrr-ais-blocked-${row.memberId}`}
          >
            {L.aisBlocked.replace('{count}', String(aiPending))}
          </button>
        )}
      </div>
      <div className="evrr-cell evrr-status-cell">
        <StatusBadge className={`evrr-badge ${meta.cls}`.trim()} tone={meta.tone}>{L[meta.key]}</StatusBadge>
        {rejected && (
          <span className="evrr-name-sub" data-testid={`evrr-rejected-${row.memberId}`}>
            {L.rejectedNote}
          </span>
        )}
        {rejected && row.rejectionReason && (
          <span className="evrr-name-sub" data-testid={`evrr-rejected-reason-${row.memberId}`}>
            {L.rejectedReason.replace('{reason}', row.rejectionReason)}
          </span>
        )}
        {blockedNote && (
          <span className="evrr-ai-state" data-testid={`evrr-grade-blocked-${row.memberId}`}>
            {blockedNote}
          </span>
        )}
        {/* 다시 만들어야 하는데 실패 · 소진 줄이 아니면(끝남 알림을 놓침) 그대로 두지 않게 [재생성]을 준다. */}
        {!excluded && row.remakeRequired === true && (aiState === 'none' || (aiState === 'ready' && row.aiInsightPeerChanged !== true)) && canReject && onRegenerate && (
          <button
            type="button"
            className="evc-link-btn evrr-regen-link"
            disabled={regenBusy}
            onClick={regenerate}
            data-testid={`evrr-ai-regenerate-${row.memberId}`}
          >
            {L.aiRegenerate}
          </button>
        )}
        {!excluded && aiState === 'generating' && (
          <span className="evrr-ai-state" data-testid={`evrr-ai-generating-${row.memberId}`}>
            <Spinner size={14} />
            {L.aiGenerating}
          </span>
        )}
        {/* PW-3054 — 동료 리뷰 검수가 남아 «종합 요약»을 미뤘다(hr §9.3-A «기다리는 동안»). 검수가 끝나면 저절로 만든다.
            검수 잔여가 0인데 아직 미뤄 둔 채면(끝남 알림을 놓침) 그대로 두지 않게 [재생성]을 준다. */}
        {!excluded && aiState === 'waiting_peer_review' && (
          <span className="evrr-ai-state" data-testid={`evrr-ai-waiting-${row.memberId}`}>
            {L.aiWaitingPeer}
            {(row.unresolvedPeerRefinements ?? 0) === 0 && canReject && onRegenerate && (
              <button
                type="button"
                className="evc-link-btn evrr-regen-link"
                disabled={regenBusy}
                onClick={regenerate}
                data-testid={`evrr-ai-regenerate-${row.memberId}`}
              >
                {L.aiRegenerate}
              </button>
            )}
          </span>
        )}
        {/* PW-3054 — 요약을 만든 뒤 동료가 답을 고쳐 냈다. 자동으로 다시 만들지 않고 인사담당자가 [재생성]을 고른다. */}
        {!excluded && aiState === 'ready' && row.aiInsightPeerChanged === true && (
          <span className="evrr-ai-state" data-testid={`evrr-ai-peer-changed-${row.memberId}`}>
            {L.aiPeerChanged}
            {canReject && onRegenerate && (
              <button
                type="button"
                className="evc-link-btn evrr-regen-link"
                disabled={regenBusy}
                onClick={regenerate}
                data-testid={`evrr-ai-regenerate-${row.memberId}`}
              >
                {L.aiRegenerate}
              </button>
            )}
          </span>
        )}
        {!excluded && (aiState === 'failed' || aiState === 'trial_exhausted') && (
          <span className="evrr-ai-state" data-testid={`evrr-ai-${aiState === 'failed' ? 'failed' : 'trial'}-${row.memberId}`}>
            {/* PW-3228 — 앞서 만든 요약이 있으면(이름 옆 «AI 생성») 그 요약과 딱지는 그대로 두고 실패는 안내 한 줄로만 —
                빨간 «생성 실패» 딱지를 같이 달면 한 줄에 «만들었다»와 «실패했다»가 함께 읽힌다(hr §9.2-A-1 · 요약 §8.5). */}
            {aiState === 'failed' && row.aiGenerated === true && (
              <span className="evrr-ai-regen-failed" data-testid={`evrr-ai-regen-failed-${row.memberId}`}>
                {L.aiRegenFailed}
              </span>
            )}
            {aiState === 'failed' && row.aiGenerated !== true && (
              <StatusBadge className="evrr-badge is-failed">{L.aiFailed}</StatusBadge>
            )}
            {canReject && onRegenerate && (
              <button
                type="button"
                className="evc-link-btn evrr-regen-link"
                disabled={regenBusy}
                onClick={regenerate}
                data-testid={`evrr-ai-regenerate-${row.memberId}`}
              >
                {L.aiRegenerate}
              </button>
            )}
          </span>
        )}
      </div>
      <div className="evrr-cell evrr-actions">
        {canApprove ? (
          <button
            type="button"
            className="evc-btn is-primary is-sm evrr-approve"
            disabled={busy || goalsInvalid || approveBlocked}
            // PW-1922 — 최종 코멘트는 리더 단계에서만 받는다. 그 단계면 작은 창에서 적고(선택) 승인하고,
            // 본부장·인사담당자 단계는 받을 것이 없어 바로 승인한다.
            onClick={
              leaderStep
                ? () => {
                    // [PW-2591 · R-11] 창을 열 때마다 시작값으로 — 닫으면 고친 글과 다듬기 카드가 사라진다(§8.4).
                    setComment(row.commentStart?.text ?? '');
                    setCommentPolished(false);
                    // PW-3024 — 앞서 창 없이(다른 단계) 실패한 글이 새 창에 남지 않게.
                    setApproveError('');
                    setApproveAsk(true);
                  }
                : approve
            }
            data-testid={`evrr-approve-${row.memberId}`}
          >
            {L.approve}
          </button>
        ) : excluded ? null : row.status === 'sent' ? (
          <span className="evrr-muted">{L.statusSent}</span>
        ) : row.status === 'hr_approved' ? (
          <span className="evrr-muted">{L.approved}</span>
        ) : null}
        {menuItems.length > 0 && (
          <button
            type="button"
            className="evc-btn evrr-more"
            aria-label={L.moreActions}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((v) => !v)}
            data-testid={`evrr-more-${row.memberId}`}
          >
            <MoreIcon size={14} />
          </button>
        )}
      </div>
    </div>
    {menuOpen && menuItems.length > 0 && (
      <RowMenu
        anchorSelector={`[data-testid="evrr-more-${row.memberId}"]`}
        items={menuItems}
        onClose={() => setMenuOpen(false)}
      />
    )}
    {approveAsk && (
      <ModalShell
        title={L.approveModalTitle}
        description={L.approveModalDesc.replace('{name}', row.name || row.memberId)}
        titleId={`evrr-approve-modal-title-${row.memberId}`}
        submitLabel={L.approve}
        cancelLabel={L.approveCancel}
        closeLabel={L.approveClose}
        canSubmit={!busy && !goalsInvalid && comment.length <= commentMax}
        busy={busy}
        // PW-3024 — 응답을 기다리는 동안 [승인] 안에 도는 표시(같은 카드 하향 리뷰 [다시 제출]과 같은 dp-busy-inline).
        submitSpinner
        onOverlayClick={null}
        onClose={() => {
          setApproveAsk(false);
          setApproveError('');
          // PW-3024 — 거절을 본 창을 닫으면 앱이 목록을 다시 읽는다(다른 사람이 먼저 처리했으면 지금 상태로).
          if (approveError) onApproveErrorClose?.(row.memberId);
        }}
        onSubmit={approve}
        testId={`evrr-approve-modal-${row.memberId}`}
        // 다듬기 카드(두 칸)가 들어오면 고정 높이(428)를 넘는다 — 평가 창의 내용 높이 틀로, 화면 높이에서 멈추고 본문만 스크롤 (pivit-work PW-2591 11-09 dev)
        className="evc-shell"
      >
        <ApproveCommentField
          row={row}
          comment={comment}
          setComment={setComment}
          polished={commentPolished}
          setPolished={setCommentPolished}
          commentMax={commentMax}
          onPolishComment={onPolishComment}
          L={L}
        />
        {approveError && (
          // PW-3024 — 같은 창의 [다듬기]·반려 실패 글과 같은 모양(경고 아이콘 16 + 12 Medium · 오류 색).
          <p ref={revealIfHidden} className="evl-lcp-line is-error evrr-refine-error" role="alert" data-testid={`evrr-approve-error-${row.memberId}`}>
            <AlertIcon size={16} />
            <span className="evl-lcp-line-text">{approveError}</span>
          </p>
        )}
      </ModalShell>
    )}
    {trialRowNotice && !insightCarriesTrial && (
      <div data-testid={`evrr-trial-notice-${row.memberId}`}>{trialRowNotice}</div>
    )}
    {/* PW-3054 — «동료 글이 바뀜»·«검수 대기» 줄의 [재생성]도 같은 안내를 받는다(서버는 줄 상태를 바꾸기 전에 409 로 거절한다). */}
    {regenNotice && !trialRowNotice && (aiState === 'failed' || aiState === 'trial_exhausted' || (aiState === 'ready' && row.aiInsightPeerChanged === true) || aiState === 'waiting_peer_review') && (
      <div data-testid={`evrr-ai-regenerate-notice-${row.memberId}`}>{regenNotice}</div>
    )}
    {goalsOpen && goalsMode && (
      <NextGoalsPanel
        row={row}
        L={L}
        text={goalsText}
        onText={setGoalsDraft}
        mode={goalsMode}
        onSave={saveGoals}
      />
    )}
    {open && hasSections && (
      <SectionPanel
        row={row}
        L={L}
        sectionOrder={sectionOrder}
        requiredSections={requiredSections}
        canEdit={canEditSections}
        onToggleSection={onToggleSection}
      />
    )}
    {insightOpen && insights && (
      <InsightPanel
        key={row.aiInsightState ?? 'none'}
        memberId={row.memberId}
        L={L}
        load={insights.load}
        Translate={insights.Translate}
        trialNotice={!excluded && aiState === 'trial_exhausted' ? trialAiNotice ?? null : null}
        regenerate={!excluded && canReject && onRegenerate ? { busy: regenBusy, run: regenerate } : null}
      />
    )}
    {aisOpen && aiSummaries && (
      <AiSummaryPanel
        memberId={row.memberId}
        L={L}
        load={aiSummaries.load}
        onGenerate={aiSummaries.generate}
        onConfirm={aiSummaries.confirm}
        readOnly={aiSummaries.readOnly === true}
        Translate={aiSummaries.Translate}
      />
    )}
    {refineOpen && refinement && (
      <RefinementPanel
        memberId={row.memberId}
        memberName={row.name}
        L={L}
        load={refinement.load}
        onDecide={refinement.decide}
        onRetry={refinement.retry}
        readOnly={refinement.readOnly === true}
      />
    )}
    </>
  );
}

export default function EvalReportReviewCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  queue = null,
  cycleName,
  myUserId,
  gradeLabels = {},
  labels: providedLabels,
  /**
   * PW-863 — 한 사람만의 리포트 구성 예외를 저장한다(정책 §8.3).
   * `(memberId, sectionKey, nextOn)` 을 받아 저장하고, 실패하면 throw 한다 —
   * 그 줄 안에서 알리기 위해서다(전역 오류 화면으로 튕기면 펼쳐 둔 목록이 사라진다).
   * 안 주면 켜고 끄기가 그려지지 않으므로 기존 시각은 그대로다.
   */
  onToggleSection = null,
  /**
   * PW-1860 — 인사담당자가 «다음 분기 목표 제안»을 보내기 전에 고쳐 저장한다.
   * `(memberId, lines)` 를 받아 저장하고 실패하면 throw 한다(칸 안에서 알린다). 인사담당자 화면
   * (`queue.canEditSections`)에서만 쓴다. 안 주면 승인할 차례가 아닌 줄은 읽기 전용이다.
   */
  onSaveNextGoals = null,
  /**
   * PW-2591 — 승인 창 «최종 코멘트»의 [✨ 개선 방향으로 다듬기]. `(memberId, comment)` →
   * `{ changed, text, sources, noEvidence } | { notice } | null`. 실패는 throw. 안 주면 버튼을 그리지 않는다.
   */
  onPolishComment = null,
  /** PW-2591 — 최종 코멘트 한도(앱 `inputLimits` 와 같은 값). 넘으면 [승인]이 꺼진다(§8.4). */
  commentMax = 500,
  /** 끌 «수 없는» 항목. 사이클 기본 구성과 같은 둘이다. */
  requiredSections = ['summary', 'highlights'],
  /**
   * `toolbar` — 헤더 아래에 놓을 호출부 노드(선택). 사이클 안 형제 화면으로 오가는 탭
   * 줄이 이 자리에 선다. 이 캔버스의 `.evc-root` 는 `position: fixed` 라 호출부가
   * 바깥에 놓으면 본문 칸을 벗어나므로 안쪽에 자리를 낸다. 안 주면 아무것도 그리지
   * 않으므로 기존 시각은 그대로다. (PW-606)
   */
  toolbar = null,
  /**
   * pivit-work PW-2636 · hr.policy §8.7 — 단계 줄 맨 끝 «구성원 이의 N» 탭. 인사 담당자 화면에서만 넘긴다
   * (`{ count }` · N = 미답변 수, 0 이면 숫자 없이). 이 탭을 고르면 본문이 `objectionPanel` 로 바뀐다.
   * 안 주면 탭이 없다 — 리더 화면에는 이 탭이 없다(불이익 금지).
   */
  objectionTab = null,
  objectionPanel = null,
  /** 처음 고를 탭(주소 `?tab=objections` 로 들어온 알림 링크) · 탭이 바뀔 때 알림. */
  initialStage = 'all',
  onStageChange = null,
  /**
   * PW-711 — 동료 피드백 다듬기 검수 배선 (정책 §8.5). 셋을 한 묶음으로 받는다:
   * `load(memberId)` 는 그 사람의 리뷰 목록을, `decide`·`retry` 는 **바뀐 목록을 다시**
   * 돌려줘야 한다(캔버스가 그것으로 다시 그린다). 실패하면 throw 해야 칸 안에서 알린다.
   * 안 주면 검수 칸을 그리지 않으므로 기존 시각은 그대로다.
   * `readOnly: true` 를 함께 주면 칸은 열되 결정 · 다시 시도 버튼을 그리지 않는다(회사 대표 «보기» · pivit-work PW-3583).
   */
  refinement = null,
  /**
   * PW-2686 — «AI 요약으로만 공개» 항목 요약 `{ load(memberId), generate(memberId, itemIds?), confirm(memberId, itemId) }`.
   * 인사담당자만 넘긴다(hr §9.2-A-1 — 조직장 리포트 검수에는 이 칸이 없다). 안 넘기면 칸·메뉴·막힘 링크를 그리지 않는다.
   * `generate` 가 `{ notice }` 를 돌려주면 AI 를 부르지 않은 까닭(체험·유료 AI 소진) 안내를 칸 안에 띄운다.
   * `readOnly: true` 면 만들기 · 다시 만들기 · 확인 버튼 없이 읽기만 한다(회사 대표 «보기» · pivit-work PW-3583).
   * `Translate` 를 함께 주면 블록마다 [번역]을 붙인다(pivit-work PW-4033 — `AiSummaryPanel` 주석). 주지 않으면 종전 그대로.
   */
  aiSummaries = null,
  /**
   * pivit-work PW-4033 · TC-EVAL-566 — `{ load(memberId), Translate? }`. 주면 줄 메뉴에 «종합 요약 보기»가 서고, 누르면 줄 아래에
   * «종합 요약»(AI 인사이트) 글 · 상태 칸을 편다(읽기만). 안 주면 종전 그대로.
   */
  insights = null,
  /**
   * PW-1228 — 발송 채널 선택 (정책 §8.3·§8.4). `{ options: [{ id, label, locked? }], defaults }`.
   * 주면 [발송]을 누를 때 채널 창을 먼저 띄우고 `onSend(ids, channels)` 로 넘긴다.
   * 안 주면 창 없이 `onSend(ids)` 로 바로 보낸다(기존 동작).
   */
  sendChannels = null,
  /**
   * PW-1458 — 인사담당자의 「리더에게 반려」 (정책 §8.4). `(memberId, reason)` 을 받아 저장하고
   * 실패하면 throw 한다 — 창 안에 문구를 띄우고 쓰던 사유를 지키기 위해서다. 버튼은
   * `queue.canReject` 와 줄의 `rejectable` 이 둘 다 참일 때만 그린다. 안 주면 그리지 않는다.
   */
  onReject = null,
  /**
   * PW-1458 — AI 해설 [재생성] (정책 §8.1). `(memberId)` — 끝나면 호출부가 큐를 다시 읽는다.
   * 실패하면 throw 한다. 버튼은 `queue.canReject`(인사담당자) 일 때만 그린다.
   * `{ notice }` 를 돌려주면 그 줄 아래에 띄운다. `notice` 가 `(close) => 안내` 함수면 안내의 [닫기]에 `close` 를 잇는다(PW-3054).
   * 응답이 올 때까지 그 줄은 «리포트 생성 중»으로 보이고 발송에서 빠진다.
   */
  onRegenerate = null,
  /**
   * pivit-work PW-4125 · hr §8.4 — 하향 차수를 모두 건너뛴 사람의 최종 등급 넣기 `(memberId, gradeKey)`. 실패하면 throw.
   * 선택 칸은 줄의 `canEnterGrade` 가 참일 때만 그린다. `gradeOptions` 는 그 사이클의 등급 체계 `[{ gradeKey, label }]`.
   */
  onEnterGrade = null,
  gradeOptions = [],
  /** `(iso) => 글` — 등급을 넣은 날짜. */
  fmtDate,
  /**
   * PW-1853 — 체험 AI 횟수를 다 써서 리포트 해설(`aiInsightState: 'trial_exhausted'`)이나 톤 정제
   * (`peerRefinementTrialSkipped`)를 건너뛴 줄 아래에 «누르지 않아도» 띄울 결제 안내 노드(정책 §9.4 ①②).
   * 호출부가 지금도 소진인지 보고 넘긴다 — 결제한 뒤에는 안 준다. 안 주면 그리지 않는다.
   */
  trialAiNotice = null,
  /**
   * PW-1839 — 인사담당자의 «HR 검수로 승격»(정책 §8.6). `(memberId, seenStatus)` — 실패하면 throw.
   * 안 주면 버튼을 그리지 않는다.
   */
  onPromote = null,
  /**
   * `(memberId, finalComment, seenStatus)`. PW-1839 — 리더 단계가 아니면 `finalComment` 는 `undefined`,
   * `seenStatus` 는 화면이 본 그 줄의 상태다(다른 사람이 먼저 처리했으면 서버가 거절한다).
   */
  onApprove,
  /**
   * `(memberId)` — 승인 창이 거절을 보인 채 닫혔을 때, 또는 창 없는 바로 승인이 거절됐을 때. PW-3024 — 앱이 목록을 다시 읽어 지금 상태를 보인다.
   */
  onApproveErrorClose = null,
  onSend,
  /**
   * 2026-12-09 시안(design-agent report-review.html) — `'split'` 이면 «리포트 / 구성원 이의» 탭 아래 한 패널을
   * 목록 | 고른 한 사람(점검 세 줄 · 발송하기 · 본문 미리보기)으로 가른다. 안 주면(`'table'`) 지금 펼치는 표 그대로다.
   */
  layout = 'table',
  /** split 배치의 본문 미리보기 `{ [memberId]: { summary, highlights, strengths, growth, peerSummary, peerKicker, aiOnly } }`. */
  previews = null,
  /** split 배치에서 처음 고를 사람. 안 주면 첫 줄. */
  initialSelectedId = null,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  /**
   * PW-3054 — [재생성]을 누른 뒤 응답이 올 때까지(1인당 30초 이내) 그 줄을 «리포트 생성 중»으로 본다(hr §9.3-A «만드는 동안»).
   * 서버는 만드는 동안 그 사람을 발송에서 빼는데, 목록은 응답 뒤에야 다시 읽는다 — 그사이 «생성 실패»가 남고 발송 네모가 풀려 있었다.
   * 줄 딱지 · 발송 네모 · 고른 것 보내기 · 전체 발송이 모두 `aiInsightState` 하나를 보므로 여기서 덮는다.
   */
  const [regenerating, setRegenerating] = useState(() => new Set());
  const q = useMemo(() => {
    const base = queue ?? { rows: [], counts: { pending: 0, leaderApproved: 0, sent: 0 }, canSend: false, canApproveAsLeader: false };
    // PW-4264 — 리포트가 없어 막는 것은 인사담당자뿐이다. 조직장 · 본부장에게는 막힘을 싣지 않는다.
    const rows = base.canSend
      ? base.rows
      : base.rows.map((r) => (r.reportMissing === true ? { ...r, reportMissing: false } : r));
    if (regenerating.size === 0) return { ...base, rows };
    return {
      ...base,
      rows: rows.map((r) =>
        regenerating.has(r.memberId) ? { ...r, aiInsightState: 'generating', aiInsightPeerChanged: false } : r,
      ),
    };
  }, [queue, regenerating]);
  /** PW-1839 — 단계 걸러보기. 처음에는 «전체». */
  const [stage, setStage] = useState(initialStage === 'objections' && !objectionTab ? 'all' : initialStage);
  const objectionsShown = stage === 'objections' && !!objectionTab;
  const stageTab = STAGE_TABS.find((tab) => tab.key === stage) ?? STAGE_TABS[0];
  const shownRows = stageTab.statuses
    ? q.rows.filter((r) => r.excluded !== true && stageTab.statuses.includes(stageStatusOf(r)))
    : q.rows;
  /**
   * PW-2684 — 표 위 검색칸. 피평가자·담당 리더 이름으로 거른다(대소문자·앞뒤 빈칸 무시). 단계 탭과 함께 걸린다.
   * 거른 줄만 그리고, 고른 것(체크)은 그대로 둔다 — 검색을 지우면 다시 보인다.
   */
  const [search, setSearch] = useState('');
  const needle = search.trim().toLowerCase();
  const visibleRows = needle
    ? shownRows.filter((r) =>
        [r.name, r.leaderName, r.department].some((v) => typeof v === 'string' && v.toLowerCase().includes(needle)),
      )
    : shownRows;
  /**
   * 켜고 끌 수 있는 항목 = 필수 둘 + 그 사이클이 쓰는 리뷰의 항목. 순서·목록은 서버가
   * 준 것을 그대로 쓴다 — 화면이 따로 세우면 「리포트」 탭과 갈린다.
   */
  const sectionOrder = onToggleSection
    ? [...requiredSections, ...(q.optionalSections ?? [])]
    : [];
  const [selected, setSelected] = useState(() => new Set());
  /** split 배치 — 오른쪽에 보이는 한 사람(네모 고르기와 따로). */
  const [pickedId, setPickedId] = useState(initialSelectedId);
  /** PW-1228 — 채널 창에 올린 발송 대상(id 목록). null 이면 창이 닫혀 있다. */
  const [channelAsk, setChannelAsk] = useState(null);
  const [channelSending, setChannelSending] = useState(false);
  const unapprovedRef = useRef(0);
  /** PW-1458 — 반려 창에 올린 줄. null 이면 닫혀 있다. PW-1839 — `rejectKind` 는 'hr' | 'exec'. */
  const [rejectAsk, setRejectAsk] = useState(null);
  const [rejectKind, setRejectKind] = useState('hr');
  const [bulkBusy, setBulkBusy] = useState(false);
  const [rejectReason, setRejectReason] = useState('');
  const [rejectBusy, setRejectBusy] = useState(false);
  const [rejectError, setRejectError] = useState(null);
  /** PW-1458 — 마지막 발송에서 실패한 사람 id. 비어 있으면 안내를 그리지 않는다(§8.6). */
  const [failedIds, setFailedIds] = useState([]);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3000);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  /**
   * PW-2684 — 머리줄 «전체 선택»은 지금 보이는 줄(단계 탭·검색에 걸린 줄) 중 네모가 켜질 수 있는 줄만
   * 켜고 끈다. 안 보이는 줄까지 켜면 몇 명을 골랐는지 화면이 말해 주지 않은 채 숫자만 뛴다
   * (직원 목록 «이 쪽 전체 선택»과 같다).
   */
  const pickableIds = visibleRows
    .filter((r) => {
      const st = rowCheckState(r, q.canSend, myUserId);
      return st.selectable && !st.locked;
    })
    .map((r) => r.memberId);
  const pickedCount = pickableIds.filter((id) => selected.has(id)).length;
  const allPicked = pickableIds.length > 0 && pickedCount === pickableIds.length;
  const somePicked = pickedCount > 0 && !allPicked;
  const selectAllRef = useRef(null);
  useEffect(() => {
    if (selectAllRef.current) selectAllRef.current.indeterminate = somePicked;
  });
  const toggleAll = () =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (allPicked) pickableIds.forEach((id) => next.delete(id));
      else pickableIds.forEach((id) => next.add(id));
      return next;
    });

  const toggle = (memberId) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(memberId)) next.delete(memberId);
      else next.add(memberId);
      return next;
    });

  // PW-711 — 일괄 발송은 막힌 사람을 **빼고** 보내고 몇 명이 빠졌는지 알린다(§8.5-B).
  // 서버도 같은 판정으로 한 번 더 거른다 — 여기는 «보여 주기» 쪽이다.
  // PW-978 — 제외된 사람은 승인돼 있어도 보낼 대상이 아니다. 「검수 미완 N명」과 섞지 않고
  // 따로 알린다(서버도 같은 판정으로 한 번 더 거른다).
  const excludedIds = new Set(q.rows.filter((r) => r.excluded === true).map((r) => r.memberId));
  // PW-1839 — 보낼 수 있는 것은 HR 이 승인한(승인 완료) 줄뿐이다.
  const approvedRows = q.rows.filter(
    (r) => r.status === 'hr_approved' && !excludedIds.has(r.memberId),
  );
  const refinedRows = approvedRows.filter((r) => (r.unresolvedPeerRefinements ?? 0) === 0);
  const excludedCount = approvedRows.length - refinedRows.length;
  // PW-2686 — «AI 요약으로만 공개» 블록 확인이 남은 사람은 따로 센다(서버 `aiSummaryBlocked` 와 같은 순서 · §9.2-A-1).
  const aiCheckedRows = refinedRows.filter((r) => (r.pendingAiSummaries ?? 0) === 0);
  const aiExcludedCount = refinedRows.length - aiCheckedRows.length;
  // PW-3054 — «종합 요약»을 만드는 중인 사람은 끝날 때까지 빠진다(hr §9.3-A · 1인당 30초 이내).
  const approvedIds = aiCheckedRows
    .filter((r) => !isApproveBlocked(r) && r.aiInsightState !== 'generating' && r.aiInsightState !== 'waiting_peer_review')
    .map((r) => r.memberId);
  // pivit-work PW-4125 — 등급이 없는 사람은 일괄 승인 · 전체 발송에서 빠진다(hr §8.4 `등급 없음 N명은 제외됩니다`).
  const noGradeCount = q.rows.filter((r) => r.excluded !== true && r.status !== 'sent' && lacksGrade(r)).length;
  // PW-1839 — HR 승인 전인 줄 전부(리더 작성 중·본부장 승인 대기·HR 검수 대기). 발송에서 빠진다.
  const c = q.counts ?? {};
  const notYetApproved =
    (c.pending ?? 0) +
    (c.leaderRejected ?? 0) +
    (c.execPending ?? 0) +
    (c.leaderApproved ?? 0) +
    // PW-4264 — 승인됐어도 첫 리포트를 만들지 못한 사람은 미승인과 함께 센다(hr §8.6 엣지 · 서버 `notApproved` 와 같다).
    approvedRows.filter((r) => lacksReport(r) && r.aiInsightState !== 'generating').length;

  const handleApprove = async (memberId, comment, seenStatus, nextGoals, { inline = false } = {}) => {
    try {
      await onApprove?.(memberId, comment, seenStatus, nextGoals);
      showToast(L.toastApproved);
      return true;
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등) — 창은 열어 두되 창 안 글·토스트를 겹쳐 띄우지 않는다(PW-2907).
      if (isNotifiedFailure(e)) return APPROVE_NOTIFIED;
      // PW-1922 — 승인 창에서 실패하면 창이 닫히지 않고 창 안에 알린다. 토스트는 창 뒤 막에 깔려 흐리게 보였다.
      // PW-3024 — 창 없는 바로 승인(본부장·인사담당자 단계)도 서버 이유를 알리고 목록을 다시 읽게 한다.
      if (!inline) {
        showToast(failureText(e, L.toastError) || L.toastError, 'error');
        onApproveErrorClose?.(memberId);
      }
      // PW-3024 — 서버가 준 이유를 창 안에 쓴다(«다른 사람이 먼저 처리한 리포트입니다» 등). 앱이 `message` 에 담아 던진다.
      return { failed: failureText(e, L.approveError) || L.approveError };
    }
  };

  // PW-1839 — 고른 줄 중 «내가 승인할 줄»과 «보낼 줄»을 따로 센다(한 사람이 둘 다일 수는 없다).
  const approvableIds = new Set(
    q.rows.filter((r) => r.canApprove === true && !isApproveBlocked(r)).map((r) => r.memberId),
  );
  const approveBlockedIds = new Set(q.rows.filter((r) => r.canApprove === true && isApproveBlocked(r)).map((r) => r.memberId));
  // PW-4264 — 일괄 승인에서 빠지는 «리포트 없음» 수.
  const noReportCount = q.rows.filter((r) => r.canApprove === true && lacksReport(r)).length;
  const selectedApprovable = [...selected].filter((id) => approvableIds.has(id));
  // PW-3054 — 고른 뒤 막힌 사람(종합 요약을 만드는 중 · [재생성] 응답 대기 · 검수 잔여)은 [선택 발송] 수에서 뺀다.
  // 세어 두면 버튼은 눌리는데 보내기 직전 거름(`send`)에서 다 빠져 아무 일도 안 일어났다(hr §9.3-A «만드는 동안 발송 비활성»).
  const sendBlockedIds = new Set(q.rows.filter(isSendBlocked).map((r) => r.memberId));
  const selectedSendable = [...selected].filter((id) => !approvableIds.has(id) && !sendBlockedIds.has(id));
  const showToolbar = q.canSend || approvableIds.size > 0 || approveBlockedIds.size > 0;

  /**
   * 선택 항목 일괄 승인(정책 §8.6) — 한 명씩 보내고, 실패한 수를 알린다(나머지는 승인된다).
   *
   * [PW-2591 · spec R-15] 리더 단계 줄은 창을 열고 칸을 건드리지 않은 채 [승인]한 것과 같다 — 서버가 준 시작값
   * (`commentStart`)이 최종 코멘트가 된다. 창을 열었다면 무언가를 보여 줬을 사람은 승인하지 않고 체크를 남긴다:
   * 등급 조정 경고가 뜰 사람(등급 조정 + 시작값에 글) · 남의 글로 시작하는 사람 · 시작값이 한도를 넘는 사람.
   * 본부장·HR 단계 줄은 칸이 없어 종전 그대로.
   */
  const leaderHeldBack = (row) => {
    if (!row || !isLeaderStep(row.status) || !row.commentStart) return false;
    const start = row.commentStart;
    return (
      (row.gradeAdjusted === true && !!start.text.trim()) ||
      start.source === 'round' ||
      start.text.length > commentMax
    );
  };
  const approveSelected = async () => {
    setBulkBusy(true);
    let ok = 0;
    const failedIds = [];
    const heldIds = [];
    const quietIds = [];
    for (const id of selectedApprovable) {
      const row = q.rows.find((r) => r.memberId === id);
      if (leaderHeldBack(row)) {
        heldIds.push(id);
        continue;
      }
      const comment =
        row && isLeaderStep(row.status) && row.commentStart ? row.commentStart.text.trim() || null : undefined;
      try {
        await onApprove?.(id, comment, row?.status);
        ok += 1;
      } catch (e) {
        // 앱이 이미 알린 실패(이용 정지 등)는 체크만 남기고 «N건 승인하지 못했습니다»에 세지 않는다(PW-2907).
        if (isNotifiedFailure(e)) quietIds.push(id);
        else failedIds.push(id);
      }
    }
    setBulkBusy(false);
    // 남긴 사람·실패한 사람의 체크는 남긴다 — 다시 누르거나 하나씩 열 수 있게.
    setSelected(new Set([...heldIds, ...failedIds, ...quietIds]));
    const nameOf = (id) => q.rows.find((r) => r.memberId === id)?.name || id;
    const parts = [];
    if (heldIds.length > 0) {
      parts.push(
        (ok > 0 ? L.bulkApprovedSkipped : L.bulkNoneApprovedSkipped)
          .replace('{ok}', String(ok))
          .replace('{count}', String(heldIds.length))
          .replace('{names}', heldIds.map(nameOf).join(', ')),
      );
    }
    if (failedIds.length > 0) {
      parts.push(
        L.bulkApproveFailed.replace('{ok}', String(ok)).replace('{count}', String(failedIds.length)),
      );
    }
    if (parts.length === 0 && ok > 0) parts.push(L.toastApprovedCount.replace('{count}', String(ok)));
    // 전부 앱이 이미 알린 실패면 더할 글이 없다(PW-2907).
    if (parts.length === 0) return;
    if (noReportCount > 0) parts.push(L.noReportExcluded.replace('{count}', String(noReportCount)));
    showToast(parts.join(' · '), failedIds.length > 0 ? 'error' : heldIds.length > 0 ? 'warning' : 'success');
  };

  const handleEnterGrade = async (memberId, gradeKey) => {
    try {
      await onEnterGrade?.(memberId, gradeKey);
      showToast(L.toastGradeSaved);
    } catch (e) {
      if (!isNotifiedFailure(e)) showToast(appFailureText(e, L.toastError), 'error');
    }
  };

  const handlePromote = async (memberId, seenStatus) => {
    try {
      await onPromote?.(memberId, seenStatus);
      showToast(L.toastPromoted);
    } catch (e) {
      if (!isNotifiedFailure(e)) showToast(appFailureText(e, L.toastError), 'error');
    }
  };

  const canReject = q.canReject === true;

  const askReject = (row, kind = 'hr') => {
    setRejectReason('');
    setRejectError(null);
    setRejectKind(kind);
    setRejectAsk(row);
  };

  const submitReject = async () => {
    const reason = rejectReason.trim();
    if (!reason || !rejectAsk) return;
    setRejectBusy(true);
    setRejectError(null);
    try {
      await onReject?.(rejectAsk.memberId, reason);
      setRejectAsk(null);
      showToast(rejectKind === 'exec' ? L.toastExecRejected : L.toastRejected);
    } catch (e) {
      // 창을 닫지 않는다 — 쓰던 사유가 남아야 다시 누를 수 있다.
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 글을 겹쳐 쓰지 않는다(PW-2907).
      setRejectError(appFailureText(e, L.rejectError) || null);
    } finally {
      setRejectBusy(false);
    }
  };

  const handleRegenerate = async (memberId) => {
    setRegenerating((prev) => new Set(prev).add(memberId));
    try {
      return await onRegenerate?.(memberId);
    } catch (e) {
      if (!isNotifiedFailure(e)) showToast(L.aiRegenerateError, 'error');
      return null;
    } finally {
      setRegenerating((prev) => {
        const next = new Set(prev);
        next.delete(memberId);
        return next;
      });
    }
  };

  /** `unapproved` — [전체 발송]에서 화면이 미리 뺀 미승인 수. 보낸 뒤 알림에 함께 센다(hr §8.6). */
  const send = (rawIds, unapproved = 0) => {
    unapprovedRef.current = unapproved;
    // 고른 뒤에 막힌 사람이 생길 수 있다(동료가 리뷰를 고쳐 다시 내면 그 순간 막힌다).
    // 보내기 직전에 한 번 더 거른다 — 서버도 같은 판정으로 막지만 여기서 거르면
    // 「보냈다」 토스트가 실제로 나간 사람 수와 맞는다.
    const blockedIds = new Set(q.rows.filter(isSendBlocked).map((r) => r.memberId));
    const ids = rawIds.filter((id) => !blockedIds.has(id) && !excludedIds.has(id));
    if (!ids.length) return;
    if (sendChannels) {
      setChannelAsk(ids);
      return;
    }
    dispatchSend(ids);
  };

  const dispatchSend = async (ids, channels) => {
    try {
      // PW-978 — 호출부가 서버 결과(`{ sent, excluded }`)를 돌려주면 실제 수를 적는다. 고른 뒤
      // 그 사이 제외된 사람은 서버가 빼므로, 화면이 고른 수가 아니라 서버가 센 수를 쓴다.
      // 돌려주지 않는 호출부는 예전 문구 그대로다.
      const result = await (channels ? onSend?.(ids, channels) : onSend?.(ids));
      setSelected(new Set());
      if (result && typeof result.sent === 'number') {
        const parts = [L.toastSentCount.replace('{count}', String(result.sent))];
        if (result.excluded > 0) {
          parts.push(L.toastSkippedExcluded.replace('{count}', String(result.excluded)));
        }
        // PW-1458 — 그 사이 반려되는 등 승인이 풀린 사람은 서버가 뺀다(§8.6 「미승인 N건은 제외됩니다」).
        const notApproved = (result.notApproved ?? 0) + unapprovedRef.current;
        if (notApproved > 0) {
          parts.push(L.toastSkippedNotApproved.replace('{count}', String(notApproved)));
        }
        if (result.aiSummaryBlocked > 0) {
          parts.push(L.toastSkippedAiSummary.replace('{count}', String(result.aiSummaryBlocked)));
        }
        if (result.noGrade > 0) {
          parts.push(L.toastSkippedNoGrade.replace('{count}', String(result.noGrade)));
        }
        if (result.remakeRequired > 0) {
          parts.push(L.toastSkippedRemake.replace('{count}', String(result.remakeRequired)));
        }
        showToast(parts.join(' · '));
        setFailedIds(Array.isArray(result.failedMemberIds) ? result.failedMemberIds : []);
      } else {
        showToast(L.toastSent);
      }
    } catch (e) {
      if (!isNotifiedFailure(e)) showToast(appFailureText(e, L.toastError), 'error');
    }
  };

  // hr §4.1-C «쓰는 중에 보내기» — 보내면 그 사람의 하향 칸이 닫힌다. 막지 않고 발송 확인 창에 알린다.
  const openDownward = channelAsk
    ? q.rows.filter((r) => channelAsk.includes(r.memberId)).reduce((n, r) => n + (r.pendingDownward ?? 0), 0)
    : 0;

  const submitChannels = async (channels) => {
    setChannelSending(true);
    try {
      await dispatchSend(channelAsk, channels);
    } finally {
      setChannelSending(false);
      setChannelAsk(null);
    }
  };

  return (
    <div className="evc-root">
      {channelAsk && sendChannels && (
        <EvalSendChannelModal
          title={L.channelModalTitle}
          description={L.channelModalDesc}
          count={channelAsk.length}
          options={sendChannels.options ?? []}
          defaults={sendChannels.defaults ?? []}
          lockedNote={L.channelLocked}
          warning={
            openDownward > 0 ? L.openDownwardNote.replace('{count}', String(openDownward)) : null
          }
          submitLabel={L.channelModalSubmit}
          cancelLabel={L.channelModalCancel}
          closeLabel={L.channelModalClose}
          busy={channelSending}
          onSubmit={submitChannels}
          onClose={() => setChannelAsk(null)}
        />
      )}
      {rejectAsk && (
        <ModalShell
          title={rejectKind === 'exec' ? L.execRejectModalTitle : L.rejectModalTitle}
          description={(rejectKind === 'exec' ? L.execRejectModalDesc : L.rejectModalDesc).replace(
            '{name}',
            rejectAsk.name || rejectAsk.memberId,
          )}
          titleId="evrr-reject-modal-title"
          // [PW-2698] 높이만 칸에 맞춰 늘린다(.tl-group-modal 고정 428 이면 원온원 칸 146 이 버튼 줄과 겹친다). [취소]/[확인] 폭은 틀 그대로
          className="evc-fit-shell"
          submitLabel={rejectKind === 'exec' ? L.execReject : L.rejectSubmit}
          cancelLabel={L.rejectCancel}
          closeLabel={L.rejectClose}
          canSubmit={rejectReason.trim().length > 0 && !rejectBusy}
          busy={rejectBusy}
          onOverlayClick={null}
          onClose={() => setRejectAsk(null)}
          onSubmit={submitReject}
        >
          {/* [PW-2698 ⑤] 승인 창 «최종 코멘트»(PW-2591)와 같은 칸 묶음 — 18px 이름표 · 원온원 «내 작성» 칸 · 칸 아래 오른쪽 글자 수 */}
          <div className="evrr-approve-field" data-testid="evrr-reject-field">
            <div className="ono-my-field-head">
              <div className="ono-my-field-label-row">
                <label className="evrr-approve-label" htmlFor="evrr-reject-reason">
                  {L.rejectReasonLabel}
                </label>
              </div>
            </div>
            <TextArea
              id="evrr-reject-reason"
              rows={5}
              value={rejectReason}
              placeholder={rejectKind === 'exec' ? L.execRejectReasonPh : L.rejectReasonPh}
              maxLength={REJECT_REASON_MAX}
              className="ono-my-textarea"
              onChange={(e) => setRejectReason(e.target.value.slice(0, REJECT_REASON_MAX))}
              data-testid="evrr-reject-reason"
            />
            <div className="evl-lc-aux">
              <span />
              <span className="ono-my-field-aux" data-testid="evrr-reject-count">
                {rejectReason.length} / {REJECT_REASON_MAX}
              </span>
            </div>
            {rejectError && (
              <p className="evl-lcp-line is-error" role="alert" data-testid="evrr-reject-error">
                <AlertIcon size={16} />
                <span className="evl-lcp-line-text">{rejectError}</span>
              </p>
            )}
          </div>
        </ModalShell>
      )}
      {/* PW-978 — 공용 Toast 로 그린다(<body> 바로 아래). 전에는 `.evc-root` 안에 그려서, 뿌리가
          position: fixed 인 탓에 z-index 가 앱 위쪽 바를 넘지 못해 알림이 한 번도 보이지 않았다. */}
      <Toast
        message={toast?.msg}
        // PW-2591 — 일괄 승인에서 하나씩 승인할 사람을 남긴 안내는 주의(주황)다. 오류(빨강)로 바꾸지 않는다.
        tone={toast?.type === 'success' || toast?.type === 'warning' ? toast.type : 'error'}
        data-testid="evrr-toast"
      />
      {layout === 'split' ? (
        /* 2026-12-09 시안 — 제목은 셸이 쓰고, 탭은 «리포트 / 구성원 이의» 둘. 단계는 목록 안 칩이 맡는다. */
        <>
          {toolbar && <div className="evc-toolbar">{toolbar}</div>}
          <div className="tl-tabs-row evc-tabs-row">
            <Tabs
              items={[
                { value: 'reports', label: L.splitTabReports, testId: 'evrr-tab-reports' },
                ...(objectionTab
                  ? [
                      {
                        value: 'objections',
                        label:
                          objectionTab.count > 0 ? (
                            <>
                              {L.tabObjections} <span className="evrr-tab-count">{objectionTab.count}</span>
                            </>
                          ) : (
                            L.tabObjections
                          ),
                        testId: 'evrr-tab-objections',
                      },
                    ]
                  : []),
              ]}
              value={objectionsShown ? 'objections' : 'reports'}
              onChange={(next) => {
                const s = next === 'objections' ? 'objections' : 'all';
                setStage(s);
                setSelected(new Set());
                onStageChange?.(s);
              }}
            />
          </div>
          {objectionsShown ? (
            <div className="evc-list" data-testid="evrr-objections-body">{objectionPanel}</div>
          ) : (
            <div className="evc-list">
              <EvalReportReviewSplit
                L={L}
                // 직원 1,000명 기준 — 칩에 단계별 건수를 적는다(줄이 적은 화면은 예전처럼 이름만)
                stages={STAGE_TABS.map((t) => ({
                  key: t.key,
                  label: L[t.label],
                  count: q.rows.length > 12 ? (t.count ? t.count(q.counts ?? {}) : q.rows.length) : null,
                }))}
                query={search}
                onQuery={setSearch}
                total={q.rows.length}
                stage={stageTab.key}
                onStage={(k) => {
                  setStage(k);
                  setSelected(new Set());
                  onStageChange?.(k);
                }}
                rows={visibleRows}
                selectedId={visibleRows.some((r) => r.memberId === pickedId) ? pickedId : visibleRows[0]?.memberId}
                onPick={setPickedId}
                checked={selected}
                canCheck={(r) => {
                  const st = rowCheckState(r, q.canSend, myUserId);
                  return st.selectable && !st.locked;
                }}
                onCheck={toggle}
                allChecked={allPicked}
                onCheckAll={toggleAll}
                approveCount={selectedApprovable.length}
                sendCount={selectedSendable.length}
                onBulkApprove={approveSelected}
                onBulkSend={() => send(selectedSendable)}
                cycleName={cycleName}
                gradeLabels={gradeLabels}
                preview={previews?.[visibleRows.some((r) => r.memberId === pickedId) ? pickedId : visibleRows[0]?.memberId] ?? null}
                onApprove={onApprove ? (r) => handleApprove(r.memberId, undefined, r.status) : null}
                onReject={canReject && onReject ? (r) => askReject(r) : null}
                onSendOne={(r) => send([r.memberId])}
                onAiConfirm={aiSummaries?.readOnly ? null : (aiSummaries?.confirm ?? null)}
                onAiGenerate={aiSummaries?.readOnly ? null : (aiSummaries?.generate ?? null)}
              />
            </div>
          )}
        </>
      ) : (
      <>
      <header className="evc-header">
        <div>
          <h1 className={`evc-title${titleHelp ? ' tvh-title-row' : ''}`}>{L.title}{titleHelp}</h1>
          <p className="evc-summary">{cycleName || L.subtitle}</p>
        </div>
      </header>

      {toolbar && <div className="evc-toolbar">{toolbar}</div>}

      {/* PW-1839 — 단계 걸러보기(정책 §8.6). 종합 리포트의 하위 탭 줄과 같은 공용 탭이다. */}
      <div className="tl-tabs-row evc-tabs-row">
        <Tabs
          items={[
            ...STAGE_TABS.map((tab) => ({
              value: tab.key,
              // PW-2684 — 수는 이름 옆 흐린 글씨로 따로(고른 탭은 초록). 글자는 «이름 수» 그대로다.
              label: (
                <>
                  {L[tab.label]}{' '}
                  <span className="evrr-tab-count">{tab.count ? tab.count(q.counts ?? {}) : q.rows.length}</span>
                </>
              ),
              testId: `evrr-tab-${tab.key}`,
            })),
            ...(objectionTab
              ? [
                  {
                    value: 'objections',
                    label:
                      objectionTab.count > 0 ? (
                        <>
                          {L.tabObjections}{' '}
                          <span className="evrr-tab-count">{objectionTab.count}</span>
                        </>
                      ) : (
                        L.tabObjections
                      ),
                    testId: 'evrr-tab-objections',
                  },
                ]
              : []),
          ]}
          value={objectionsShown ? 'objections' : stageTab.key}
          onChange={(next) => {
            setStage(next);
            setSelected(new Set());
            onStageChange?.(next);
          }}
        />
      </div>

      {objectionsShown ? (
        <div className="evc-list" data-testid="evrr-objections-body">{objectionPanel}</div>
      ) : (
      <div className="evc-list">
        {q.canSend && failedIds.length > 0 && (
          <div className="evrr-alert evrr-send-failed" role="alert" data-testid="evrr-send-failed">
            <AlertGlyph />
            <span className="evrr-alert-text">
              {L.sendFailedNote
                .replace('{count}', String(failedIds.length))
                .replace(
                  '{names}',
                  failedIds
                    .map((id) => q.rows.find((r) => r.memberId === id)?.name || id)
                    .join(', '),
                )}
            </span>
            <button
              type="button"
              className="evc-btn"
              onClick={() => send(failedIds)}
              data-testid="evrr-resend"
            >
              {L.resend}
            </button>
          </div>
        )}

        {q.canSend && notYetApproved > 0 && (
          <p className="evrr-alert" data-testid="evrr-incomplete-warn">
            <AlertGlyph />
            <span className="evrr-alert-text">{L.incompleteSendWarn.replace('{count}', String(notYetApproved))}</span>
          </p>
        )}

        {q.canSend && excludedCount > 0 && (
          <p className="evrr-alert" data-testid="evrr-refine-excluded">
            <AlertGlyph />
            <span className="evrr-alert-text">{L.refineExcluded.replace('{count}', String(excludedCount))}</span>
          </p>
        )}

        {q.canSend && aiExcludedCount > 0 && (
          <p className="evrr-alert" data-testid="evrr-ais-excluded">
            <AlertGlyph />
            <span className="evrr-alert-text">{L.aisExcluded.replace('{count}', String(aiExcludedCount))}</span>
          </p>
        )}

        {q.canSend && noGradeCount > 0 && (
          <p className="evrr-alert" data-testid="evrr-no-grade-excluded">
            <AlertGlyph />
            <span className="evrr-alert-text">{L.noGradeExcluded.replace('{count}', String(noGradeCount))}</span>
          </p>
        )}

        {q.canSend && excludedIds.size > 0 && (
          <p className="evc-empty-sub" data-testid="evrr-excluded-note">
            {L.excludedNote.replace('{count}', String(excludedIds.size))}
          </p>
        )}

        {(showToolbar || q.rows.length > 0) && (
          <div className="evrr-toolbar">
            {q.rows.length > 0 && (
              <SearchInput
                className="dp-search evrr-search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={L.searchPh}
                data-testid="evrr-search"
              />
            )}
            {showToolbar && (
            <>
            <span className="evc-empty-sub">{q.canSend ? L.selectHint : ''}</span>
            <span className="evrr-toolbar-actions">
              {(approvableIds.size > 0 || approveBlockedIds.size > 0) && (
                <button
                  type="button"
                  className="evc-btn evrr-btn-sec"
                  disabled={selectedApprovable.length === 0 || bulkBusy}
                  onClick={approveSelected}
                  data-testid="evrr-approve-selected"
                >
                  {L.approveSelected} ({selectedApprovable.length})
                </button>
              )}
              {q.canSend && (
              <>
              <button
                type="button"
                className="evc-btn evrr-btn-sec"
                disabled={approvedIds.length === 0}
                onClick={() => send(approvedIds, notYetApproved)}
                data-testid="evrr-send-all"
              >
                {L.sendAllApproved}
              </button>
              <button
                type="button"
                className="evc-btn is-primary"
                disabled={selectedSendable.length === 0}
                onClick={() => send(selectedSendable)}
                data-testid="evrr-send-selected"
              >
                <SendGlyph />
                {L.sendSelected} ({selectedSendable.length})
              </button>
              </>
              )}
            </span>
            </>
            )}
          </div>
        )}

        <section className="evc-card evrr-table">
          <div className="evrr-row evrr-head">
            <span className="evrr-cell">
              {pickableIds.length > 0 && (
                <Checkbox
                  ref={selectAllRef}
                  checked={allPicked}
                  onChange={toggleAll}
                  data-testid="evrr-check-all"
                  aria-label={L.selectAll}
                />
              )}
            </span>
            <span className="evrr-cell evrr-name">{L.colName}</span>
            <span className="evrr-cell evrr-grade">{L.colGrade}</span>
            <span className="evrr-cell evrr-leader">{L.colLeader}</span>
            <span className="evrr-cell evrr-refine-cell">{L.colRefine}</span>
            <span className="evrr-cell">{L.colStatus}</span>
            <span className="evrr-cell" />
          </div>
          {q.rows.length === 0 ? (
            <p className="evc-empty-sub" data-testid="evrr-empty">{L.noRows}</p>
          ) : shownRows.length === 0 ? (
            <FilteredEmpty
              text={L.tabEmpty}
              clearLabel={L.clearFilters}
              onClear={() => {
                setSearch('');
                setStage('all');
                setSelected(new Set());
                onStageChange?.('all');
              }}
              testId="evrr-tab-empty"
            />
          ) : visibleRows.length === 0 ? (
            <FilteredEmpty
              text={L.searchEmpty}
              clearLabel={L.clearFilters}
              onClear={() => {
                setSearch('');
                setStage('all');
                setSelected(new Set());
                onStageChange?.('all');
              }}
              testId="evrr-search-empty"
            />
          ) : (
            visibleRows.map((row) => (
              <ReviewRow
                key={row.memberId}
                row={row}
                L={L}
                gradeLabels={gradeLabels}
                myUserId={myUserId}
                canSend={q.canSend}
                checked={selected.has(row.memberId)}
                onToggle={toggle}
                onApprove={handleApprove}
                sectionOrder={sectionOrder}
                requiredSections={requiredSections}
                canEditSections={q.canEditSections === true}
                onToggleSection={onToggleSection}
                refinement={refinement}
                aiSummaries={aiSummaries}
                insights={insights}
                canReject={canReject}
                onAskReject={onReject ? askReject : null}
                onRegenerate={onRegenerate ? handleRegenerate : null}
                trialAiNotice={trialAiNotice}
                onPromote={onPromote ? handlePromote : null}
                onSaveNextGoals={q.canEditSections === true ? onSaveNextGoals : null}
                onPolishComment={onPolishComment}
                onApproveErrorClose={onApproveErrorClose}
                commentMax={commentMax}
                gradeOptions={gradeOptions}
                onEnterGrade={onEnterGrade ? handleEnterGrade : null}
                fmtDate={fmtDate}
              />
            ))
          )}
        </section>
      </div>
      )}
      </>
      )}
    </div>
  );
}
