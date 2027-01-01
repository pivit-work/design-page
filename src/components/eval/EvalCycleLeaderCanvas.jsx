import { useAiDraftLifecycle } from '../shared/useAiDraftLifecycle.js';
import { useState, useMemo, useRef, useEffect, useLayoutEffect } from 'react';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import Spinner from '../shared/Spinner.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Chip from '../shared/Chip.jsx';
import { resolveKoreanParticles } from '../shared/koreanParticle.js';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Radio from '../shared/Radio.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import { FieldVisibility } from './evalFieldMeta.jsx';
import EvalHintTip from './EvalHintTip.jsx';
import Button from '../shared/Button.jsx';
import WordTip from '../shared/WordTip.jsx';
import { isNotifiedFailure } from '../shared/notifiedFailure.js';
import EvalNoteBlock, { EvalMarkdownLite } from './EvalNoteBlock.jsx';
import { isNoteItem, categoryKind, storedCategoryName, sectionDisplayName, answerScoreText, checkedAnswerText } from './evalTemplateItemModel.js';
import { AlertIcon, CheckCircleIcon, LockIcon, SparkleIcon, EyeIcon } from './evalIcons.jsx';
import { fieldsShape, reseedKeepingEdits } from './reseedAnswers.js';
import EvalLeaderEvidenceSignals from './EvalLeaderEvidenceSignals.jsx';
import EvalLeaderOneOnOneNotes from './EvalLeaderOneOnOneNotes.jsx';
import EvalLeaderPriorRounds from './EvalLeaderPriorRounds.jsx';
import EvalLeaderPeerSummary from './EvalLeaderPeerSummary.jsx';
import Stack from '../shared/Stack.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import Avatar from '../shared/Avatar.jsx';
import useLeaderCommentPolish from './useLeaderCommentPolish.js';
import {
  LeaderCommentPolishButton,
  LeaderCommentPolishUsed,
  LeaderCommentPolishResult,
} from './LeaderCommentPolish.jsx';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import { LEADER_COMMENT_POLISH_LABELS } from './leaderCommentPolishLabels.js';
import EvalLeaderObjectionBlock, { LeaderObjectionGradeNote } from './EvalLeaderObjectionBlock.jsx';
import EvalLeaderEvidenceStrip from './EvalLeaderEvidenceStrip.jsx';
import EvalLeaderSelfReviewModal from './EvalLeaderSelfReviewModal.jsx';
import EvalLeaderObjectionConfirmModal from './EvalLeaderObjectionConfirmModal.jsx';
import EvalLeaderPeerOriginalModal from './EvalLeaderPeerOriginalModal.jsx';
import EvalLeaderSubmittedReviewPanel from './EvalLeaderSubmittedReviewPanel.jsx';
import EvalDeliverablesEvidence from './EvalDeliverablesEvidence.jsx';
import useEvidenceRoom from './useEvidenceRoom.js';
import { DELIVERABLES_LABELS } from './evalDeliverablesText.js';
import { CheckGlyph, ChevronDownGlyph } from '../shared/lineIcons.jsx';
import { uiText, isKoreanLocale } from '../shared/uiLocale.js';
import { sentenceDay, clockText, spanText } from '../shared/displayDay.js';
import { ymText } from '../settings/educationForm.js';

/**
 * EvalCycleLeaderCanvas — 매니저 하향 리뷰 (근거↔작성 2단 패널).
 *
 * 좌: 근거 데이터(피평가자 셀프 리뷰). 우: 하향 리뷰 작성(업적/역량+점수/성장) + 최종 등급.
 * selfAnswers/leaderAnswers/gradeKey 로 시드, onSave(items,gradeKey)/onSubmit 위임.
 */

const DEFAULT_LABELS = {
  title: '하향 리뷰',
  notActive: '진행 중인 하향 리뷰가 없습니다',
  notActiveSub: '동료 리뷰 단계가 시작되면 이곳에서 팀원 평가를 작성할 수 있습니다.',
  evidenceTitle: '근거 · 셀프 리뷰',
  evidenceEmpty: '피평가자가 아직 셀프 리뷰를 작성하지 않았습니다.',
  // TC-149 셀프 미제출 안내(작성은 허용 — 게이팅 아님)
  selfNotSubmitted:
    '피평가자가 아직 셀프 리뷰를 제출하지 않았습니다. 셀프 리뷰 참고 없이 작성하실 수 있습니다.',
  submittedBanner: '제출이 완료되었습니다.',
  // PW-1017 제출 후 수정(기획 §5.11) — 확정 전에는 고쳐서 다시 낸다, 확정 뒤에는 잠긴다.
  resubmit: '다시 제출',
  lockedNotice: '',
  // PW-2440 — 이 사이클의 위원이 맡은 피평가자의 하향 리뷰를 읽기 전용으로 열 때(리더 정책 §2 v2.38).
  readOnlyBadge: '조회 전용',
  readOnlyNotSubmitted: '하향 리뷰가 아직 제출되지 않았습니다.',
  workTitle: '성과',
  workPlaceholder: '성과에 대한 평가를 작성하세요.',
  competencyTitle: '역량',
  competencyPlaceholder: '역량에 대한 평가를 작성하세요.',
  scoreLabel: '평가 점수',
  rationalePlaceholder: '점수 근거를 서술하세요.',
  rationaleOptionalPlaceholder: '점수 근거를 서술하세요. (선택)',
  growthTitle: '강점 · 보완 · 성장',
  strengthsLabel: '강점',
  strengthsPlaceholder: '강점을 작성하세요.',
  improvementsLabel: '보완점',
  improvementsPlaceholder: '보완점을 작성하세요.',
  growthDemoLabel: '성장 기대',
  growthDemoPlaceholder: '성장 기대를 작성하세요.',
  gradeTitle: '최종 등급',
  gradeRequired: '제출하려면 최종 등급을 선택하세요.',
  // leader §5.2.1 — 최종 등급은 리더가 정한다는 인라인 안내(AI 등급 제안 없음)
  gradeDecisionNote: '',
  // PW-1842 · PW-2033 — 하향 리뷰 AI 초안(leader.policy §5.2 · §5.2.1 · §5.4)과 AI 등급 «참고» 제안(spec §17.3-A).
  aiCardTitle: 'AI 초안',
  aiCardSub: '근거 데이터로 서술 초안과 점수·등급 참고 제안을 만듭니다. 점수·등급은 직접 고릅니다.',
  // PW-2654 — 디자이너 AI 버튼(MemberAiButton)이 «AI» 를 그리고 문구는 동작 낱말만(«초안»은 상자 제목이 말한다).
  aiDraft: '생성',
  // 2026-12-09 시안 — 머리 오른쪽 실행 버튼(`aiInHeader`). 공용 Button 이라 «AI» 를 글자로 적는다.
  aiHeadRun: 'AI 생성',
  // 2026-12-09 시안 — 머리 ← 버튼의 읽는 이름(`onBack`)
  back: '뒤로가기',
  // 2026-12-09 시안 — 작성 칸·근거 칸 머리(제목 · 회색 설명 · 오른쪽 작은 꼬리표). 비면 머리를 그리지 않는다.
  formPanelTitle: '',
  formPanelSub: '',
  formPanelTag: '',
  evidencePanelTitle: '',
  evidencePanelSub: '',
  evidencePanelTag: '',
  aiDraftAgain: 'AI 초안 다시 생성',
  aiDrafting: '생성 중…',
  aiDraftNoData: '데이터가 부족합니다. 직접 작성해주세요.',
  aiDraftError: 'AI 초안 생성에 실패했습니다. 직접 작성해주세요.',
  aiDraftUnconfirmed: 'AI 초안 · 확인 전',
  aiDraftEdited: 'AI 수정됨 · 확인 전',
  aiDraftConfirmed: 'AI 초안 확인됨',
  aiDraftConfirm: '확인',
  aiDraftPendingSubmit:
    '확인되지 않은 AI 초안 항목이 {count}개 있습니다. 제출 전 확인하거나 직접 작성해주세요.',
  aiSuggestedScore: 'AI 제안 {score}',
  aiGradeTitle: 'AI 제안 등급',
  aiGradeChip: 'AI 제안 {grade}',
  aiGradeNote: '최종 등급은 리더가 근거를 종합하여 직접 결정합니다 · AI 제안 등급은 참고용입니다',
  aiGradeInsufficient: '근거가 부족해 등급을 제안하지 않았습니다',
  aiGradeFailed: '등급 제안을 만들지 못했습니다. 등급은 직접 골라 주세요',
  aiGradeSourceOkr: 'OKR',
  aiGradeSourcePeer: '동료 피드백',
  aiGradeSourceSelf: '셀프 리뷰',
  aiGradeSourceOneOnOne: '1on1',
  aiGradeSourceSnippet: '스니핏',
  aiGradeSourceHistory: '과거 추이',
  // leader §12.1 L2(켠 사이클) — 등급 카드 머리 캡션. 끈 사이클은 calibOffGradeNote
  gradeCaptionCalibOn: '',
  // leader §12.1 L1 — 제출 바 캡션(켠/끈 사이클). 끈 사이클은 굵게·주황
  submitCaptionCalibOn: '',
  submitCaptionCalibOff: '',
  // leader §5.4 — 점수만 고르고 사유를 비운 항목이 있으면 제출 전에 묻는다(막지는 않는다).
  // {first} = 첫 항목 이름, {count} = 나머지 수
  rationaleMissingOne: '',
  rationaleMissingMany: '',
  rationaleMissingContinue: '계속 제출',
  rationaleMissingCancel: '취소',
  // leader §5.5 — 섹션 접기/펼치기 · 역량 섹션 안내
  sectionCollapse: '접기',
  sectionExpand: '펼치기',
  // 2026-12-09 시안(layout="form-first") — 등급 카드 «✓ 선택됨» · 제출 줄 «최종 등급: 충족» · 근거 칸 묶음 이름
  gradeSelectedBadge: '선택됨',
  submitBarGrade: '최종 등급: {grade}',
  selfReviewOpen: '전체 보기',
  oneOnOneNotesTitle: '1on1 기록',
  oneOnOneNotesEmpty: '없음',
  highlightsTitle: '스니핏 하이라이트',
  competencyFrameNote: '',
  // leader §5.5.1 — 강점·보완·성장 고정 정의(템플릿 설명이 없을 때 ⓘ 로)
  strengthsHint: '',
  improvementsHint: '',
  growthDemoHint: '',
  // leader §5.9 — 자동 임시저장 표시. {time} = HH:MM
  autoSaved: '저장됨 {time}',
  autoSaveFailed: '임시저장 실패',
  // leader §5.10·§12.1 L5 — 제출 완료 화면
  doneTitle: '제출이 완료되었습니다.',
  doneCalibOnNote: '',
  backToTeam: '팀원 목록으로',
  goCalibration: '캘리브레이션 확인',
  // leader §5.12 — 작성 중 이탈 확인
  leaveTitle: '작성 중인 내용이 있습니다. 나가시겠습니까?',
  leaveSave: '임시저장 후 나가기',
  leaveDiscard: '저장 없이 나가기',
  leaveStay: '계속 작성',
  /* 창 오른쪽 위 닫기 X 의 이름 — [취소]와 같은 이름이면 화면 읽기 프로그램이 둘을 못 가른다(pivit-work PW-2744) */
  close: '닫기',
  // [PW-2041] 버튼 셋의 차이를 풀어 준다
  leaveWarn: '저장 없이 나가면 이번에 쓴 내용이 사라집니다.',
  leaveHint: '임시저장하면 나중에 이 화면에서 이어서 쓸 수 있습니다.',
  // PW-486 캘리브레이션을 끈 사이클 — 조정 단계가 없다는 사실을 채점 «전에» 알린다.
  // 「뒤에서 조정된다」고 믿고 매긴 등급과 「이게 최종」임을 알고 매긴 등급은 다르다.
  calibOffGradeNote:
    '이 사이클은 캘리브레이션을 사용하지 않습니다. 지금 고른 등급이 그대로 최종 등급이 됩니다.',
  calibOffSubmittedNote: '제출한 등급이 최종 등급으로 확정되었습니다.',
  // PW-1045 위원회가 이 팀원의 등급을 바꿨다 — 등급 칸만 잠그고 까닭을 카드 안에 적는다.
  gradeLockedNote: '',
  // PW-1594 하향 차수(리더 정책 §5.13). `{name}`·`{round}`·`{next}`·`{at}`·`{date}` 자리를 채운다.
  roundTitle: '{name}: 하향 리뷰 · {round}차',
  concurrentTitle: '{name}: 하향 리뷰 · 겸직 조직장',
  gradeRoundNote: '이 등급은 {next}차가 제출되면 참고 등급이 됩니다',
  // PW-2737 leader §5.3 「고른 최종 등급을 비우는 길」 — 고른 등급을 다시 누르면 비워진다는 안내.
  gradeClearHint: '고른 등급을 다시 누르면 선택이 풀립니다',
  // PW-1840 평가 정합성 검토 (leader.policy §5.3 · spec §17.3-B) — 「AI」·✦ 를 붙이지 않는다(AI 가 아니다)
  alignButton: '정합성 검토',
  alignHint: '고른 등급의 기대 키워드가 글에 들어 있는지 봅니다 · 참고용',
  alignNeedGrade: '등급을 먼저 고르면 검토할 수 있습니다',
  // PW-2654 — 잠긴 [정합성 검토] 옆은 짧은 꼬리, 전체 문장(alignNeedGrade)은 버튼에 마우스를 올리면.
  alignNeedGradeShort: '등급을 고르면 열림',
  alignTitle: '평가 정합성 검토 · {grade}',
  alignVerdictMatch: '부합',
  alignVerdictPartial: '부분 부합',
  alignVerdictMismatch: '불일치',
  alignCount: '기대 키워드 {total}개 중 {matched}개',
  // 을(를) — 키워드 받침에 맞춰 고른다(`resolveKoreanParticles`)
  alignSuggestion: '‘{keyword}’을(를) 보여 주는 사례를 덧붙여 보세요',
  alignFootnote: '참고용: 제출을 막지 않습니다',
  alignStale: '글이나 등급이 바뀌었습니다. 다시 검토해 주세요',
  alignNoCriteria: '이 등급에 등록된 기대 키워드가 없어 검토할 수 없습니다. 사이클 관리자가 템플릿 등급에 넣을 수 있습니다',
  alignTooShort: '평가 내용이 너무 짧아 검토할 수 없습니다',
  alignFailed: '검토하지 못했습니다. 다시 눌러 주세요',
  priorTitle: '앞 차수 리뷰',
  priorHead: '{round}차 · {name} · 제출 {at}',
  priorHeadName: '{round}차 · {name}',
  priorHeadAt: '제출 {at}',
  priorUnknownEvaluator: '',
  priorSkipped: '{round}차: 평가자 없이 건너뛰었습니다',
  priorOpenedByHr: 'HR 이 {round}차 제출 없이 이 차수를 열었습니다 ({date})',
  priorPending: '{round}차 리뷰가 아직 제출되지 않았습니다.',
  priorLate: '늦게 제출됨',
  priorEdited: '제출 뒤 수정됨 · {at}',
  priorNoAnswers: '작성된 항목이 없습니다.',
  priorNoneChecked: '고른 항목이 없습니다.',
  priorPrivateNote: '비공개 코멘트와 승진·보상 의견은 위원회·HR 에게만 전달되어 여기에 보이지 않습니다.',
  priorLoadFailed: '앞 차수 리뷰를 불러오지 못했습니다',
  priorRetry: '다시 시도',
  // spec-eval-cycle §4.2.2 B6 — 아래 제출 줄과 사유를 비운 칸 아래에 같은 문구.
  rationaleRequired: '점수 사유를 입력해 주세요.',
  save: '임시저장',
  submit: '제출하기',
  // category labels for evidence
  catWork: '성과',
  catCompetency: '역량',
  catStrengths: '강점',
  catImprovements: '보완점',
  catGrowthDemo: '성장',
  // [PW-1087] 평가지 성장 항목의 이름을 못 찾았을 때
  catGrowth: '성장',
  // [PW-1087] 점수 항목에 팀원이 적은 점수 근거 — 근거 칸에 본문 아래 붙인다
  evidenceRationaleLabel: '점수 근거',
  // F5 evidence + assessment
  peerEvidenceTitle: '동료 피드백 요약', // PW-2580 — 실명 답에 이름이 붙어 «(익명)»을 뗐다(앱 문구와 같게)
  peerEvidenceEmpty: '없음',
  // PW-1613 — 동료 피드백 요약(`peerSummary` 를 넘겼을 때)
  peerReviewerCount: '{count}명 작성',
  peerChunkWork: '업적 관련',
  peerChunkCompetency: '역량 관련',
  peerChunkSources: '원본 {count}개',
  peerChunkEmpty: '이 묶음에 해당하는 동료 답이 없습니다.',
  peerSummaryNone: '동료 피드백 요약이 아직 없습니다. [요약 만들기]를 누르면 AI 가 업적·역량별로 요약합니다.',
  peerSummaryGenerate: '요약 만들기',
  peerSummaryRefresh: '요약 새로고침',
  peerSummaryRetry: '다시 시도',
  peerSummaryFailed: '요약을 만들지 못했습니다. 원본은 아래에서 그대로 볼 수 있습니다.',
  peerSummaryGeneratedAt: '{at} 에 만든 요약',
  peerOriginalOpen: '원본 보기',
  peerOriginalSubmittedAt: '제출 {at}',
  // [PW-2036] 원본 창 머리 — 작은 제목 + 회색 알약, 답 없는 질문 표시
  peerOriginalEyebrow: '동료 피드백 원문',
  peerOriginalBeforeAi: 'AI 로 다듬기 전',
  peerOriginalNoAnswer: '답하지 않음',
  peerOriginalClose: '닫기',
  peerBelowMin: '응답 인원이 공개 기준보다 적은 질문 {count}개는 보이지 않습니다.',
  // PW-1461 leader §5.1.2 · spec §4.4-B — 지난 사이클 최종 등급 추이(최근 4회)
  historyTitle: '과거 평가 추이',
  historyEmpty: '없음',
  // [PW-4001] 근거 칸 맨 아래 «결과물» 칸(`deliverables` 를 줄 때만) — EvalDeliverablesEvidence.jsx
  ...DELIVERABLES_LABELS,
  // PW-1214 근거 넷 (TC-EVAL-020)
  signalsPeriod: '평가 기간',
  signalsLoadFailed: '불러오지 못했습니다.',
  signalsOkrTitle: 'OKR 달성도',
  signalsOkrAverage: 'OKR 화면의 진척으로 계산합니다. 본인 평가는 달성률에 넣지 않습니다.',
  signalsOkrEmpty: '개인 OKR 이 없습니다.',
  signalsKrSelf: '본인 평가',
  signalsKrSelfNone: '본인 평가 미입력',
  // PW-2654 — «OKR 달성도» 옆 ⓘ 에 한 번(핵심결과마다 되풀이하지 않는다).
  signalsKrNote: '달성 근거',
  signalsHealthTitle: '헬스체크 12주 추이',
  signalsHealthAverage: '12주 평균',
  // PW-2654 — 칸 이름이 무엇이 없는지 말하니 빈 칸 글은 한 낱말.
  signalsHealthEmpty: '없음',
  signalsActionsTitle: '1on1 할 일 이행률',
  signalsActionsEmpty: '없음',
  signalsDone: '완료',
  signalsTotal: '전체',
  signalsSnippetTitle: '스니핏 활동량',
  signalsHighlightsTitle: '스니핏 하이라이트',
  signalsHighlightsEmpty: '없음',
  signalsDays: '일',
  signalsRate: '작성률',
  // PW-1461 leader §5.3.1 — 위치 일시 토글. {position} = 템플릿 기본 위치 이름
  gradePosTop: '상단',
  gradePosBottom: '하단',
  gradePosFreeze: '상단고정',
  gradePosAria: '최종 등급 카드 위치',
  gradePosNote: '템플릿 기본 위치: {position} · 일시 변경은 본인 화면에만 적용',
  assessmentTitle: '승진 · 보상 · 비밀 코멘트',
  // PW-2685 — HR·경영진 코멘트와 승진·보상을 묶는 카드 제목. [부가 평가 저장] 버튼 이름에서 땄다.
  assessmentGroupTitle: '부가 평가',
  // TC-054 상위(위원회) 전용 섹션 배지 — 피평가자에게 노출되지 않음을 명시
  // PW-1461 leader §5.7 — 공개 대상 배지(호버 툴팁) · 빨간 안내
  committeeOnlyBadge: '상위 경영진·HR·캘리 위원회 전용',
  committeeOnlyTooltip: '상위 경영진, HR, 캘리브레이션 위원회에게만 공개됩니다.',
  // PW-2654 — «누구에게»는 옆 꼬리표가 말하니 문장은 «피평가자에게는 공개되지 않습니다» 만, 첫 상자에 한 번.
  committeeOnlyHint: '피평가자에게는 공개되지 않습니다.',
  // [PW-2591 · leader.policy §5.6 · §5.6-A · spec R-16] 리더 코멘트
  leaderCommentTitle: '리더 코멘트',
  leaderCommentSub: '리포트 검수에서 조직장이 확정한 글 한 편이 팀원에게 전달됩니다',
  leaderCommentBadge: '팀원에게 전달',
  leaderCommentBadgeTip:
    '리포트 검수에서 조직장이 확정한 글 한 편이 피평가자 본인에게 전달됩니다. 이 코멘트는 그 글의 시작이 될 수 있습니다.',
  leaderCommentPh:
    '팀원에게 직접 전하는 메시지를 충실히 작성해주세요. 한 줄 코멘트는 무관심으로 받아들여질 수 있습니다.',
  leaderCommentCount: '{count}/{max}',
  leaderCommentOver: '최대 {max}자까지 입력 가능합니다.',
  leaderCommentSubmitBlocked: '리더 코멘트를 {max}자 이내로 줄이면 제출할 수 있습니다',
  ...LEADER_COMMENT_POLISH_LABELS,
  confidentialLabel: '캘리브레이션 위원회 전용 코멘트',
  confidentialPh: '캘리브레이션 위원회에 전하고 싶은 의견',
  // PW-1461 leader §5.8 — 승진·보상 세 갈래 + 사유
  promoCompTitle: '승진 · 보상 고려',
  promotionStatusLabel: '승진 고려 여부',
  promotionRecommended: '대상임',
  promotionNotYet: '아직 아님',
  promotionDeferred: '판단 유보',
  promotionReasonLabel: '승진 판단 사유',
  promotionReasonPh:
    "예: '이번 기간 리드 역할 수행 및 OKR 초과 달성으로 승진 대상 추천', '직무 이동 1년 미만으로 아직 대상 아님: 다음 사이클 재검토 예정', '이해관계자 피드백 확인 후 판단 예정'",
  compensationStatusLabel: '보상 조정 필요 수준',
  compensationUrgent: '시급한 조정 필요',
  compensationModerate: '어느 정도 필요',
  compensationMaintain: '현 상태 유지 적합',
  compensationReasonLabel: '보상 조정 사유',
  compensationLocked: '열람 권한이 없습니다',
  compensationReasonPh:
    "예: '현재 시장 대비 급여 낮음, 이탈 리스크 있어 즉각 조정 필요', '성과 우수하나 조정 주기상 다음 분기 검토 적합'",
  promotionReasonMissing:
    '승진 판단 사유를 남겨두면 위원회 검토 시 도움이 됩니다. 계속 제출하시겠습니까?',
  // TC-098 승진 요청서 4항목
  promoReqHistory: '① 평가 이력 요약 (과거 등급·성과)',
  promoReqBackground: '② 검토 배경·필요성',
  promoReqExamples: '③ 상위 레벨 역할 수행 사례',
  promoReqNotes: '④ 추가 사항',
  promoReqSubmit: '승진 요청서 제출',
  promoReqSaved: '제출됨',
  // PW-3239 · leader §5.11-A «덧붙임 둘째» — 다시 연 리뷰에는 [승진 요청서 제출] 대신 이 문구(요청서는 [다시 제출]로만 저장).
  promoReqResubmitNote: '승진 요청서는 다시 제출할 때 함께 제출됩니다.',
  saveAssessment: '부가 평가 저장',
};

const DEFAULT_GRADES = [
  { key: 'exceeds', label: '탁월' },
  { key: 'meets', label: '충족' },
  { key: 'below', label: '미흡' },
];

// 템플릿 미지정 사이클용 기본 폼(back-compat).
const DEFAULT_FIELDS = [
  { key: 'work', category: 'work_achievement', growthType: null, score: false, labelKey: 'workTitle', phKey: 'workPlaceholder', single: true },
  { key: 'comp', category: 'competency', growthType: null, score: true, labelKey: 'competencyTitle', phKey: 'competencyPlaceholder', single: true },
  { key: 'str', category: 'growth', growthType: 'strengths', score: false, labelKey: 'strengthsLabel', phKey: 'strengthsPlaceholder', single: false },
  { key: 'imp', category: 'growth', growthType: 'improvements', score: false, labelKey: 'improvementsLabel', phKey: 'improvementsPlaceholder', single: false },
  { key: 'gro', category: 'growth', growthType: 'growth_demonstrated', score: false, labelKey: 'growthDemoLabel', phKey: 'growthDemoPlaceholder', single: false },
];

// 점수 없이 사유만 쓴 항목도 보낸다 — 기획 leader §5.4 「점수 미선택 제출 허용」. 빼면 사유가 사라진다.
function itemsOf(fields, state) {
  return fields
    .filter(
      (f) =>
        state[f.key].textAnswer.trim() ||
        state[f.key].score != null ||
        (state[f.key].rationale || '').trim() ||
        selectedOptions(state[f.key]).length > 0,
    )
    .map((f) => ({
      templateItemId: f.templateItemId,
      itemCategory: f.category,
      growthType: f.growthType,
      textAnswer: state[f.key].textAnswer,
      score: state[f.key].score,
      rationale: state[f.key].rationale || null,
      checkedOptions: state[f.key].checkedOptions,
      // PW-2033 — AI 초안 상태(원문·확인·점수 제안)는 초안을 쓴 칸에만 싣는다. 안 실은 칸은 서버가 저장값을 잇는다.
      ...(state[f.key].aiDraft != null
        ? { aiDraft: state[f.key].aiDraft, isConfirmed: !!state[f.key].isConfirmed }
        : {}),
      // undefined = AI 가 손대지 않은 칸(안 보낸다), null = 다시 만든 초안에 점수 제안이 없다(지운다).
      ...(state[f.key].aiSuggestedScore !== undefined
        ? { aiSuggestedScore: state[f.key].aiSuggestedScore }
        : {}),
    }));
}

/** PW-2033 — AI 초안이 들어가는 칸: 척도는 점수 사유, 서술은 글. 체크 항목은 초안 대상이 아니다. */
const aiTextKey = (f) => (f.type === 'rating' ? 'rationale' : f.type === 'textarea' ? 'textAnswer' : null);

const AI_GRADE_SOURCE_LABEL_KEY = {
  okr: 'aiGradeSourceOkr',
  peer_feedback: 'aiGradeSourcePeer',
  self_review: 'aiGradeSourceSelf',
  one_on_one: 'aiGradeSourceOneOnOne',
  snippet: 'aiGradeSourceSnippet',
  grade_history: 'aiGradeSourceHistory',
};

/** 자동 임시저장이 «바뀐 게 있나»를 가르는 값 — 보낼 항목과 등급. */
const snapshotOf = (items, grade) => JSON.stringify([items, grade ?? null]);

const fillLabel = (tpl, vars) =>
  String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : ''));

const hhmm = (d) => clockText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);

// 역량 구분 — 저장값(`competency`)이거나, 평가지 만들기에서 구분을 글자(「역량 (How)」)로 저장한 경우.
const isCompetencyCategory = (c) => c === 'competency' || /역량|competenc/i.test(String(c ?? ''));

// leader §5.5.1 — 성장 칸 종류별 고정 정의 라벨 키
const GROWTH_HINT_KEY = {
  strengths: 'strengthsHint',
  improvements: 'improvementsHint',
  growth_demonstrated: 'growthDemoHint',
};

// 하향(leader) 응답 폼 필드 도출 — 셀프와 동일 규칙. '최종 등급 결정' 섹션은
// 별도 등급/평가 UI 가 처리하므로 제외. 유형별 렌더는 responseType 로 결정.
// [PW-1072] 항목 제목(섹션 머리)은 `it.section` 이 있으면 그것을 쓴다. `category` 는 저장값
// (`work_achievement` 등)이라 답을 저장할 때 그대로 되돌려 보내야 하고, 화면에 옮긴 말은
// 앱이 `section` 으로 따로 싣는다. 없으면 종전대로 `category` 를 그린다.
function buildFields(template, L) {
  if (template && Array.isArray(template.items) && template.items.length) {
    return template.items
      .filter((it) => it.category !== '최종 등급 결정')
      .map((it) => {
        // [PW-602 ④] 설명 항목은 답을 받지 않는다 — 폼 필드가 아니라 «글»이다.
        // 아래에서 걸러 내므로 진행률·필수 검증이 자동으로 세지 않는다(불변식 ②).
        if (isNoteItem(it)) {
          return {
            key: it.id,
            templateItemId: it.id,
            category: it.category,
            type: 'note',
            section: sectionDisplayName(it.section || it.category) || '평가 항목',
            text: it.label ?? null,
            description: it.description ?? null,
          };
        }
        const type =
          it.responseType === 'scale'
            ? 'rating'
            : it.responseType === 'checkbox'
              ? 'checkbox'
              : 'textarea';
        return {
          key: it.id,
          templateItemId: it.id,
          category: it.category,
          growthType: null,
          // 저장값(growthType)은 종전대로 비우고, 고정 정의 툴팁(§5.5.1)을 고를 때만 쓴다.
          growthKind: it.growthType ?? null,
          // [PW-3076] HR 항목 설정 «AI 초안» — 끈 서술형은 [AI 초안 생성]이 채우지 않는다. 옛 응답(값 없음)은 켬.
          aiDraftEnabled: it.aiDraftEnabled !== false,
          type,
          label: it.label,
          // 평가지가 따로 안내 글(placeholder)을 주면 그것, 아니면 종전처럼 항목 이름.
          placeholder: it.placeholder ?? it.label,
          section: sectionDisplayName(it.section || it.category) || '평가 항목',
          requiresRationale: !!it.requiresRationale,
          score: type === 'rating',
          description: it.description ?? null,
          // [PW-602 ③] 표시 방식(표시 안 함 / 툴팁 / 항목 아래 상시)을 실제로 따른다.
          // 개정 전에는 이 값이 화면에 닿지 않아 늘 툴팁이었다(§5.11-D).
          descriptionDisplay: it.descriptionDisplay || 'tooltip',
          visibleToRoles: it.visibleToRoles ?? null,
          // PW-433 ①③ — 척도 길이·앵커·선택지는 항목이 들고 온다.
          scaleMax: it.scaleMax ?? null,
          scaleAnchorMin: it.scaleAnchorMin ?? null,
          scaleAnchorMax: it.scaleAnchorMax ?? null,
          options: it.options ?? null,
          allowMultiple: !!it.allowMultiple,
        };
      });
  }
  const sectionKeyByCat = {
    work_achievement: 'workTitle',
    competency: 'competencyTitle',
    growth: 'growthTitle',
  };
  return DEFAULT_FIELDS.map((f) => ({
    key: f.key,
    templateItemId: null,
    category: f.category,
    growthType: f.growthType,
    growthKind: f.growthType,
    type: f.score ? 'rating' : 'textarea',
    label: L[f.labelKey],
    placeholder: L[f.phKey],
    section: L[sectionKeyByCat[f.category] || 'workTitle'],
    requiresRationale: false,
    score: f.score,
    scaleMax: null,
    scaleAnchorMin: null,
    scaleAnchorMax: null,
    options: null,
    allowMultiple: false,
  }));
}

const EVIDENCE_CAT_KEY = {
  work_achievement: 'catWork',
  competency: 'catCompetency',
};
const EVIDENCE_GROWTH_KEY = {
  strengths: 'catStrengths',
  improvements: 'catImprovements',
  growth_demonstrated: 'catGrowthDemo',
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

/* ── PW-433 항목 단위 설정을 읽는 쪽. 설정이 없으면 예전과 같이 5점·제목 1개 체크. */
const DEFAULT_SCALE_MAX = 5;
const scaleMaxOf = (f) => f?.scaleMax || DEFAULT_SCALE_MAX;
const filledOptions = (f) => (f?.options || []).filter((o) => o.label?.trim());
const selectedOptions = (v) => v?.checkedOptions?.selected ?? [];
const toggleOption = (cur, oid, allowMultiple) => {
  if (!allowMultiple) return cur.includes(oid) ? [] : [oid];
  return cur.includes(oid) ? cur.filter((x) => x !== oid) : [...cur, oid];
};

function seedState(answers, fields) {
  const state = {};
  for (const f of fields)
    state[f.key] = {
      textAnswer: '',
      score: null,
      rationale: '',
      checkedOptions: null,
      aiDraft: null,
      isConfirmed: false,
      aiSuggestedScore: undefined,
    };
  for (const a of answers ?? []) {
    const f = fields.find((x) =>
      x.templateItemId
        ? x.templateItemId === a.templateItemId
        : x.category === a.itemCategory && (x.growthType ?? null) === (a.growthType ?? null),
    );
    if (f) {
      state[f.key] = {
        textAnswer: a.textAnswer ?? '',
        score: a.score ?? null,
        rationale: a.rationale ?? '',
        checkedOptions: a.checkedOptions ?? null,
        aiDraft: a.aiDraft ?? null,
        isConfirmed: !!a.isConfirmed,
        aiSuggestedScore: a.aiSuggestedScore ?? undefined,
      };
    }
  }
  return state;
}

// [PW-1087] 평가지로 쓴 성장 답은 앱이 답에 실어 준 평가지 항목 이름(`itemLabel`)을 쓴다.
// 평가지 없는 기본 폼 답은 칸 이름(강점·보완·성장)을, 그것도 없으면 구분 이름(「성장」)으로
// 채운다. 업적·역량은 종전 그대로다.
// [PW-1748] 구분은 `categoryKind` 로 가른다 — 사이클 만들기 평가지는 「성장 (Growth)」 같은 문장을 저장한다.
function evidenceLabel(a, L) {
  const kind = categoryKind(a.itemCategory);
  if (kind === 'growth') {
    // [PW-882] 평가지 답에도 칸(`growthType`)이 찍히게 됐다 — 이름은 여전히 질문 이름이 먼저다.
    return a.itemLabel || L[EVIDENCE_GROWTH_KEY[a.growthType]] || L.catGrowth;
  }
  // [PW-1995] 업적·역량은 평가지에 저장된 분류 이름(「성과 (What)」 등)을 그대로 쓴다 — 고정 이름
  // (업적·역량)은 내부 값(`work_achievement`·`competency`)으로 저장된 답에만 붙인다.
  return storedCategoryName(a.itemCategory) ?? L[EVIDENCE_CAT_KEY[kind]] ?? a.itemCategory ?? '';
}

// 기본값을 렌더마다 새 배열로 만들면 «답이 새로 왔다»로 읽혀 다시 시드하는 렌더가 끝없이 돈다.
const NO_ANSWERS = [];

/** PW-1461 §5.8 세 갈래 — 저장값과 라벨 키. 화면은 라벨로만 그린다. */
const PROMOTION_CHOICES = [
  ['recommended', 'promotionRecommended'],
  ['not_yet', 'promotionNotYet'],
  ['deferred', 'promotionDeferred'],
];
const COMPENSATION_CHOICES = [
  ['urgent', 'compensationUrgent'],
  ['moderate', 'compensationModerate'],
  ['maintain', 'compensationMaintain'],
];
const GRADE_POSITIONS = ['top', 'bottom', 'freeze'];
const GRADE_POS_LABEL_KEY = { top: 'gradePosTop', bottom: 'gradePosBottom', freeze: 'gradePosFreeze' };

/**
 * 사이클 기간 한 줄 — `2025.01–06`(같은 해) · `2024.07–2025.06`. 숫자만 써서 로케일에 매이지 않는다.
 * 날짜가 없으면 사이클 이름으로 대신한다.
 */
function cyclePeriodLabel(p) {
  const ym = (d) => (typeof d === 'string' && /^\d{4}-\d{2}/.test(d) ? [d.slice(0, 4), d.slice(5, 7)] : null);
  const a = ym(p?.startDate);
  const b = ym(p?.endDate);
  if (!a && !b) return p?.cycleName ?? '';
  if (!isKoreanLocale()) {
    const [from, to] = [a, b].map((x) => (x ? ymText(x.join('-')) : ''));
    if (!from || !to || from === to) return from || to;
    return spanText(from, to);
  }
  if (!a || !b) return (a ?? b).join('.');
  if (a[0] === b[0]) return a[1] === b[1] ? `${a[0]}.${a[1]}` : `${a[0]}.${a[1]}~${b[1]}`;
  return `${a[0]}.${a[1]}~${b[0]}.${b[1]}`;
}

/**
 * PW-1461 leader §5.1.2 — 과거 평가 추이. 점 하나 = 지난 사이클 하나(오래된 것부터, 호출부가 최근 4회).
 * 높이는 그 사이클 등급 수로 맞춘다(사이클마다 등급 수가 달라도 「맨 위·맨 아래」가 같은 높이).
 * 점 아래 칸에 등급 이름과 사이클 기간을 적는다 — 열 가운데가 점의 x 와 같다.
 */
function PastGradeTrend({ points, L }) {
  const n = points.length;
  // PW-2685 — 지난 평가가 많으면(서버는 지금 4회까지) 칸마다 56px 를 지켜 가로로 넓히고, 근거 칸 안에서만
  // 옆으로 스크롤한다. 좁은 칸에 다 밀어 넣으면 등급·기간 글자가 한 자씩 세로로 꺾였다.
  const COL_MIN = 56;
  const W = Math.max(240, n * COL_MIN);
  const wide = W > 240;
  const H = 72;
  const PAD = 10;
  const x = (i) => ((i + 0.5) / n) * W;
  const ratio = (p) =>
    p.gradeScore != null && p.gradeCount ? (p.gradeCount > 1 ? (p.gradeScore - 1) / (p.gradeCount - 1) : 1) : null;
  const y = (r) => H - PAD - r * (H - PAD * 2);
  const pts = points.map((p, i) => {
    const r = ratio(p);
    return r == null ? null : [x(i), y(r)];
  });
  const drawn = pts.filter(Boolean);
  const d = drawn.map(([px, py], i) => `${i === 0 ? 'M' : 'L'} ${px.toFixed(1)} ${py.toFixed(1)}`).join(' ');
  return (
    <div className="evl-trend" data-testid="evl-trend">
      <div className="evlr-trend-track" style={wide ? { minWidth: `${W}px` } : undefined} data-testid="evl-trend-track">
      <svg
        className="evl-trend-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label={L.historyTitle}
      >
        <line x1={0} x2={W} y1={y(1)} y2={y(1)} stroke="currentColor" strokeOpacity={0.15} strokeDasharray="3 3" />
        <line x1={0} x2={W} y1={y(0)} y2={y(0)} stroke="currentColor" strokeOpacity={0.15} strokeDasharray="3 3" />
        {drawn.length > 1 && (
          <path d={d} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
        )}
        {pts.map((pt, i) =>
          pt ? <circle key={points[i].cycleId ?? i} cx={pt[0]} cy={pt[1]} r={4} fill="currentColor" data-testid="evl-trend-dot" /> : null,
        )}
      </svg>
      <ol className="evl-trend-labels" style={{ gridTemplateColumns: `repeat(${n}, 1fr)` }}>
        {points.map((p, i) => (
          <li key={p.cycleId ?? i} data-testid="evl-trend-point">
            <span className="evl-trend-grade">{p.gradeLabel}</span>
            <span className="evl-trend-period" title={p.cycleName}>{cyclePeriodLabel(p)}</span>
          </li>
        ))}
      </ol>
      </div>
    </div>
  );
}

/** 정합성 검토에 보내는 글 — 평가지 답(서술·사유) 전부를 줄바꿈으로 잇는다 (PW-1840 · leader.policy §5.3) */
function alignTextOf(fields, state) {
  return fields
    .flatMap((f) => [state[f.key]?.textAnswer, state[f.key]?.rationale])
    .map((v) => (v || '').trim())
    .filter(Boolean)
    .join('\n');
}

/**
 * 고르는 칸 하나 — 여럿 고르기면 공용 `Checkbox`, 하나 고르기면 공용 `Radio` (PW-1936).
 * 예전엔 브라우저 기본 `<input>` 이라 파란 네모·동그라미로 보였다. 줄 모양(`evl-promo-row`)은 그대로.
 */
function OptionChoice({ multiple, label, ...rest }) {
  return multiple ? (
    <Checkbox className="evl-promo-row" inputClassName="dp-check-input" label={<span>{label}</span>} {...rest} />
  ) : (
    <Radio className="evl-promo-row" label={label} {...rest} />
  );
}

export default function EvalCycleLeaderCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  evaluateeName,
  cycle,
  selfAnswers = [],
  leaderAnswers = NO_ANSWERS,
  peerAnswers = [],
  /**
   * PW-1613 — 동료 피드백 요약(업적·역량 AI 요약 + 동료별 원본 보기). 모양은 `EvalLeaderPeerSummary`.
   * 넘기면 위 `peerAnswers` 원문 나열 대신 이것을 그린다. 넘기지 않으면 종전 렌더 그대로.
   */
  peerSummary = null,
  /** PW-1613 — [요약 만들기]·[요약 새로고침]·[다시 시도]. 없으면 버튼을 그리지 않는다. */
  onPeerSummaryGenerate,
  /**
   * PW-1461 — 과거 평가 추이(오래된 것부터). 점: { cycleId, cycleName, startDate, endDate, gradeLabel,
   * gradeScore, gradeCount }. 비면 `labels.historyEmpty`.
   */
  pastGrades = [],
  assessment = null,
  gradeKey: initialGrade = null,
  gradeOptions = DEFAULT_GRADES,
  template = null,
  active = true,
  submitted = false,
  /**
   * PW-1017 — 작성 칸을 잠그는가. 넘기지 않으면 종전처럼 `submitted` 를 따른다(제출하면 잠김).
   * 넘기면 이 값이 정한다: 제출했어도 `false` 면 고쳐서 [다시 제출]할 수 있고, `true` 면
   * 부가 평가·승진 요청서까지 잠기고 `labels.lockedNotice` 를 띄운다.
   */
  locked,
  /**
   * PW-2440 — 부가 평가(위원회 전용 코멘트·승진·보상·승진 요청서)만 잠그는가. 그 칸을 볼 수 없는 사람
   * (평가자가 아닌 윗선 조직장 등)에게 호출부가 `true` 를 넘긴다: 본문·등급은 `locked` 대로 쓰고, 두 카드는
   * 받은 값(가려져 비어 있을 수 있다)을 보이되 고칠 수 없고 저장·제출에도 싣지 않는다. 기본 `false`.
   */
  assessmentLocked: assessmentLockedProp = false,
  // PW-2440 — 보상 고려 블록 모양(캘리브레이션 기획서 §4.5-A-2 4번). 'locked' 는 자물쇠 줄, 'hidden' 은 블록 없음.
  compensationMask,
  /**
   * PW-1045 — 등급 칸만 잠그는가. 캘리브레이션 위원회가 이 팀원의 등급을 한 번이라도 바꿨으면
   * 호출부가 `true` 를 넘긴다: 본문은 `locked` 대로 고쳐 다시 낼 수 있지만 등급 버튼은 눌리지
   * 않고, `labels.gradeLockedNote` 가 있으면 등급 카드 안에 띄운다. 기본 `false` — 종전과 같다.
   */
  gradeLocked = false,
  /**
   * PW-486 — 이 사이클이 캘리브레이션(등급 조정) 단계를 쓰는가.
   * 판정 축은 `eval_cycles.review_sequence.enabled.calibration` 이고, **값이 없으면 켠 것**
   * 이다(호출부가 그렇게 넘긴다). 기본 `true` 라 켠 사이클의 렌더는 종전과 동일하다.
   */
  calibrationEnabled = true,
  // TC-149 피평가자 셀프 미제출 시 안내(게이팅 아님 — 작성은 허용).
  selfSubmitted = true,
  /**
   * PW-1214 — 근거 넷(OKR 달성도·헬스 12주 추이·원온원 할 일 이행률·스니핏 활동량).
   * 넘기지 않으면 그 칸을 그리지 않는다(종전 렌더 그대로). 블록이 null 이면 «불러오지 못했습니다».
   */
  evidenceSignals = null,
  /**
   * PW-1594 — 하향 차수(리더 정책 §5.13). `round` 는 이 화면의 차수, `rounds` 는 사이클의 차수 N.
   * `rounds` 가 2 이상이면 머리를 `labels.roundTitle`(`{name}`·`{round}`)로 쓴다. 기본 1/1 — 종전 그대로.
   */
  round = 1,
  rounds = 1,
  /**
   * pivit-work PW-2784 — «겸직 조직장» 칸(차수가 아니라 1차와 함께 열리는 따로 선 칸). 머리를
   * `labels.concurrentTitle`(`{name}`)로 쓰고, 승진·보상 어세스먼트(부가 평가 카드)를 그리지 않는다 — 9블록은
   * 주 소속 쪽 하향 등급에서만 나온다.
   */
  concurrentSlot = false,
  /** 위 차수가 배정됐으면 등급 카드 아래 `labels.gradeRoundNote`(`{next}`). */
  higherRoundAssigned = false,
  /**
   * 쓰는 사람에게 보이는 안내 한 줄 — «회사 대표는 이 평가의 내용을 볼 수 있습니다.»(pivit-work PW-3583). 안내 줄 맨 위
   * (이의 블록 아래)에 셀프 · 동료 작성 화면과 같은 회색 줄(`evx-notice`)로. 읽기 전용 화면엔 두지 않는다. 기본 없음.
   */
  writerNotice = null,
  /**
   * 앞 차수 리뷰 — `{ status: 'loading' | 'failed' | 'ready', rounds }`. `round` 가 2 이상이고 값이
   * 있을 때만 근거 칸 맨 위(셀프 리뷰보다 위)에 그린다. 실패해도 작성은 막지 않는다.
   */
  priorRounds = null,
  onRetryPriorRounds,
  /** 등급 저장값 → 이름(앞 차수 카드의 등급 딱지). 없으면 `gradeOptions` 의 이름. */
  gradeLabels = null,
  labels: providedLabels,
  /** onSave(items, gradeKey, { auto }) — Promise 를 돌려주면 자동 임시저장 성공/실패를 표시한다(§5.9). */
  onSave,
  /**
   * onSubmit(items, gradeKey, { assessment }) — PW-1461 부가 평가(위원회 코멘트·승진·보상 세 갈래·사유)가
   * 잠기지 않았으면 그 현재 값을 함께 넘긴다. 호출부는 제출 전에 그것도 저장한다.
   */
  onSubmit,
  onSaveAssessment,
  /** 제출이 막혔을 때(`'grade'` = 등급 미선택) — 호출부가 토스트를 띄운다(§5.3). */
  onBlocked,
  /** 자동 임시저장 간격(ms). 0 이면 끈다. 기획 §5.9 는 30초. */
  autoSaveMs = 30000,
  /**
   * 작성 중인(저장 안 된) 내용이 있나가 바뀔 때 — 호출부가 이탈 확인을 건다(§5.12).
   * 낸 뒤 다시 연 리뷰(`submitted` · 잠기지 않음)에서 고친 것이 있을 때도 알린다 — 그 화면엔 임시저장이 없어
   * 호출부가 «고친 채 나갈 때» 창으로 묻는다(§5.11-A · PW-3024). `submitted` 로 두 경우를 가른다.
   */
  onDirtyChange,
  /** 이탈 확인 창을 띄우나 + 세 갈래 답(§5.12). 창은 캔버스가 그리고, 이동은 호출부가 한다. */
  leavePrompt = false,
  onLeaveSave,
  onLeaveDiscard,
  onLeaveStay,
  /** 제출 직후 완료 화면(§5.10·§12.1 L5). 버튼 손잡이를 안 주면 그 버튼을 안 그린다. */
  showCompletion = false,
  onBackToList,
  onGoCalibration,
  // TC-098 승진 요청서(4항목)
  promotionRequest = null,
  onSubmitPromotion,
  /** pivit-work PW-1749 · leader §5.13.4 — 위 차수가 이미 제출했을 때의 안내. 있으면 요청서 네 칸만 잠근다(리뷰의 나머지 칸·제출은 그대로). */
  promotionRequestLockedNote = null,
  /**
   * PW-1840 「정합성 검토」 — onAlignmentCheck(gradeKey, text) → Promise<{ verdict, matched, missing, total }>.
   * `verdict` 는 match · partial · mismatch · no_criteria · too_short. 넘기지 않으면 버튼 줄을 그리지 않는다.
   * 누를 때만 부른다 — 등급을 고르거나 글을 고칠 때 저절로 돌지 않는다(spec §17.3-B A2·A9).
   */
  onAlignmentCheck,
  /**
   * PW-1842 · PW-2033 「AI 초안 생성」 — onAiDraft(items, templateContext) → Promise<{ items: [{ index, textAnswer }],
   * scores: [{ index, score }], gradeSuggestion }>. `index` 는 답을 받는 항목 순서. 넘기지 않으면 AI 초안 카드를 그리지 않는다.
   * 누를 때만 부른다(절대규칙 5). 초안은 빈 칸·손대지 않은 노란 칸에만 넣고, 점수·등급은 칸을 채우지 않는다(spec §17.1).
   */
  onAiDraft,
  /** 근거 데이터가 하나라도 있나 — 없으면 단추를 끄고 `labels.aiDraftNoData`. */
  aiDraftAvailable = true,
  /** 단추를 끄는 다른 이유(체험 AI 소진 등) — 단추 옆에 그대로 보인다. */
  aiDraftDisabledReason = null,
  /**
   * 마지막 AI 등급 제안 — { status: 'ok' | 'insufficient' | 'failed', gradeLabel, rationale, sources }.
   * null 이면 초안을 만들기 전이라 사유 카드를 그리지 않는다. 등급 버튼을 채우지 않는다(R3).
   */
  aiGradeSuggestion = null,
  /**
   * `{ action, notice, text }` — 사유 카드의 [번역] (pivit-work PW-4033 · spec-eval-cycle §5.3.2). `action` 은 카드 머리 줄
   * 오른쪽 끝, `notice` 는 사유 글 바로 위. 사유는 이 캔버스가 들고 있어(초안을 만들면 바뀐다) `text('rationale', 원문)`
   * 으로 보이는 글을 고른다. 등급 · 칩은 바꾸지 않는다. 주지 않으면 종전 그대로다.
   */
  aiGradeTranslate = null,
  /**
   * PW-2440 — 위원이 맡은 피평가자의 제출된 하향 리뷰를 읽기만 하는 화면(리더 정책 §2 v2.38). 머리 제목 옆에
   * «🔒 조회 전용», 왼쪽 근거 패널은 그리지 않고(앞 차수 카드는 오른쪽 칸 맨 위로), 제출 전이면 본문 자리에
   * `labels.readOnlyNotSubmitted`. 칸 잠금·버튼 감춤은 `locked` 가 한다 — 호출부가 함께 켠다.
   */
  readOnlyView = false,
  /**
   * PW-2591 — 리더 코멘트(leader.policy §5.6). 넘기면(빈 문자열 포함) 등급 카드 아래에 칸을 그린다 — 안 주면(undefined) 종전 그대로.
   * 쓰는 평가자에게는 작성 중인 글, 읽기만 하는 사람에게는 제출한 글을 호출부가 넘긴다. 임시저장·제출에 함께 실린다
   * (`onSave`·`onSubmit` 셋째 인자의 `leaderComment`). 500자를 넘어도 저장되고 [제출하기]만 꺼진다(spec R-16).
   */
  leaderComment,
  /** PW-2591 — 이 사람이 리더 코멘트를 쓰는 평가자인가. 아니면 칸은 읽기만, 다듬기 버튼 없음(§5.6-A 역할). */
  leaderCommentWritable = true,
  /** PW-2591 — 리포트에 실리는 한 편의 한도(앱 `inputLimits` 와 같은 값). */
  leaderCommentMax = 500,
  /**
   * PW-2591 — [✨ 개선 방향으로 다듬기] — onPolishLeaderComment(comment) → Promise<{ changed, text, sources, noEvidence } | { notice } | null>.
   * 넘기지 않으면 버튼을 그리지 않는다. 누를 때만 부른다(절대규칙 5).
   */
  onPolishLeaderComment,
  /**
   * pivit-work PW-2636 · leader.policy §7.0-A — «구성원 이의» 블록(머리 바로 아래 · 2단 패널 위). 모양은
   * `EvalLeaderObjectionBlock` 의 `objection` — { state: 'loading'|'failed'|'ready', view, labels, fmtDate,
   * onRetry, onOpinion, onDecide, onDownload, gradeChangedFrom }. null 이면 아무것도 그리지 않는다.
   * `gradeChangedFrom` 이 있으면 등급 칸 옆에 «이의 결정으로 바뀐 등급 · 처음 {전}».
   */
  objection = null,
  /**
   * 2026-12-09 시안(design-agent `screens/eval/downward-review.html` · PLAN §3-C) 배치 — 넘기지 않으면 종전 그대로.
   * 'form-first': 작성 칸이 왼쪽(넓게)·근거 칸이 오른쪽(좁게), 성과·역량·성장 카드를 패널 하나로 잇고 1px 선으로 가른다,
   * 최종 등급(하단 위치)은 부가 평가 아래 맨 끝. 'evidence-first'(기본)는 근거가 왼쪽.
   */
  layout = 'evidence-first',
  /**
   * 큰 가운데 창으로 띄우기(2026-12-09 사용자 결정 — 동료 리뷰 작성 큰 창과 같은 모양). 주면 화면 전체를 `ModalShell` 에
   * 담고 오른쪽 위 X 가 이 함수를 부른다. 안 주면 종전 페이지 그대로.
   */
  onClose,
  /** 창 X 의 접근성 이름. */
  closeLabel = uiText('닫기', 'Close'),
  /**
   * 큰 창 왼쪽 칸(폭 240 고정 · 위 120 자리에 고정) — 예 `<EvalPeerQueueCard>` 로 «하향 리뷰 작성 · 팀원 목록».
   * `onClose` 와 함께만 쓴다. 창이 좁아 왼쪽 칸이 본문에 닿으면 전체 폭을 고정하고 창 안에서 가로로 스크롤한다.
   */
  rail = null,
  /**
   * (pivit-work PW-3749 · member §3.1.1-A · leader §5.0-A «팝업 생김») 큰 창(`onClose`) 머리 한 줄(닫기 X 와 같은 줄) 왼쪽의
   * `{ name, kind }` — 대상 이름 · 리뷰 종류(«동료 리뷰» 등). `ModalShell` `topTitle` 로 넘긴다. 안 주면 종전 모양.
   */
  sheetTitle = null,
  /** 머리 ← 버튼(시안 «← 박민준 · 하향 리뷰»). 주면 버튼과 사람 원을 그린다. */
  onBack,
  /** AI 초안 실행을 작성 칸 맨 위 상자 대신 머리 오른쪽 «AI 초안 ⓘ [AI 생성]» 으로(시안). 기본 false. */
  aiInHeader = false,
  /** 항목마다 «이 항목은 … 공개됩니다» 줄을 그리나. 시안은 그리지 않는다. 기본 true — 종전 그대로. */
  fieldVisibility = true,
  /*
   * 아래는 `layout="form-first"` 에서만 쓴다(2026-12-09 시안 downward-review.html). 넘기지 않으면 아무것도 안 바뀐다.
   *   selfReviewSummary  근거 칸 «팀원 셀프 리뷰» 세 줄 요약 글. 주면 항목별 답 대신 이 글을 세 줄까지.
   *   onOpenSelfReview   «팀원 셀프 리뷰 [전체 보기]» — 주면 버튼을 그린다(셀프 리뷰 전이면 잠김).
   *   selfReviewModal    { name, sub, rows, labels, onClose } — 셀프 리뷰 전체 보기 창(`EvalLeaderSelfReviewModal`).
   *   oneOnOneNotes      근거 칸 «원온원 기록» 글(«API 성능 개선 프로젝트 회고 (3/15). …»). 안 주면 그 묶음이 없다.
   *                      회차마다 나눠 줄 때는 `{ items: string[], notes: string[] }` — notes 는 옅은 글씨 줄(«AI 미팅 요약 없음 (2/17)»),
   *                      둘 다 비면 `labels.oneOnOneNotesEmpty` («없음») (pivit-work PW-4231).
   *   objectionConfirm   이의 결정 보내기 확인 창(`EvalLeaderObjectionConfirmModal` props). null 이면 없다.
   *   submitWarning      'ai-unconfirmed' | 'rationale-missing' | 'promo-reason-missing' — 처음 그릴 때 그 제출 전 경고 창을 연다(검토용).
   *   alignPreview       { verdict, matched, missing, total } — 처음 그릴 때 정합성 검토 결과를 이 값으로 보인다(검토용).
   */
  selfReviewSummary,
  onOpenSelfReview,
  selfReviewModal = null,
  oneOnOneNotes,
  objectionConfirm = null,
  submitWarning,
  alignPreview,
  /*
   *   onOpenPeerOriginal  근거 칸 동료 «원본 보기» — 주면 동료 요약 부품의 원문 창 대신 이것을 부른다(reviewer 를 넘긴다).
   *   peerOriginalModal   { name, role, rows, secret, labels, onClose } — 동료 리뷰 원문 창(`EvalLeaderPeerOriginalModal`).
   *   submittedReview     `EvalLeaderSubmittedReviewPanel` props — 주고 `objection` 이 있으면 이의 블록이 왼쪽 열,
   *                       이 «제출한 리뷰»가 오른쪽 읽기 전용 참조 칸이 된다(시안 objection-* 배치).
   *   showGradeMissing    처음부터 등급 칸에 «등급을 고르세요» 빨간 테두리(검토용 · 시안 grade-required).
   */
  onOpenPeerOriginal,
  peerOriginalModal = null,
  submittedReview = null,
  showGradeMissing = false,
  /**
   * [PW-4001 · spec-eval-cycle §4.4-F] 근거 칸 맨 아래(과거 평가 추이 다음) «결과물» 칸 —
   * `{ status: 'loading'|'error'|'ready', groups, onRetry }`. 안 주면(undefined) 그리지 않는다(HR·위원 화면은 안 넘긴다).
   */
  deliverables = undefined,
}) {
  const formFirst = layout === 'form-first';
  const evidenceRef = useEvidenceRoom();
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const formLocked = locked ?? submitted;
  const assessmentLocked = assessmentLockedProp || (locked ?? false) || concurrentSlot;
  const promoReqLocked = assessmentLocked || !!promotionRequestLockedNote;
  // 평가지에 놓인 순서 그대로의 항목 전부 — 질문과 설명이 섞여 있다.
  const entries = useMemo(() => buildFields(template, L), [template, L]);
  /** [PW-602 ④ 불변식 ②] 답을 받는 항목만. 진행률·필수 검증은 전부 이것을 본다. */
  const fields = useMemo(() => entries.filter((f) => f.type !== 'note'), [entries]);
  // PW-1594 — 앞 차수 답의 항목 이름·척도. 이 차수 평가지에서 같은 항목을 찾고, 없으면(차수마다
  // 평가지가 다를 수 있다) 근거 칸이 쓰는 구분 이름으로 떨어진다 — 저장값을 그대로 보이지 않는다.
  // 서버가 그 차수 평가지의 항목 이름·척도를 실어 준다(`itemLabel`·`scaleMax`) — 차수마다 평가지 사본이
  // 달라 이 화면 평가지의 항목 id 로는 대개 못 찾는다(PW-1594 브라우저 확인: 역량 질문 둘이 같은 이름으로 보였다).
  const priorLabelOf = (a) => {
    if (a.itemLabel) return a.itemLabel;
    const f = a.templateItemId ? fields.find((x) => x.templateItemId === a.templateItemId) : null;
    return f?.label || f?.section || evidenceLabel(a, L);
  };
  const priorScaleMaxOf = (a) =>
    a.scaleMax ||
    scaleMaxOf(a.templateItemId ? fields.find((x) => x.templateItemId === a.templateItemId) : null);
  const priorGradeLabelOf = (key) =>
    gradeLabels?.[key] ?? gradeOptions.find((g) => g.key === key)?.label ?? key;
  const [state, setState] = useState(() => seedState(leaderAnswers, fields));
  // 지금 화면의 답 — AI 초안은 몇 초 뒤에 오므로, 누른 때가 아니라 도착한 때의 칸을 본다(pivit-work PW-4443).
  const stateRef = useRef(state);
  useLayoutEffect(() => {
    stateRef.current = state;
  }, [state]);
  const [pickedGrade, setGrade] = useState(initialGrade);
  // PW-1842 — AI 등급 제안. 호출부가 다시 읽어 준 값(화면을 다시 열었을 때)과 방금 만든 값 중 나중 것.
  const [aiHint, setAiHint] = useState(aiGradeSuggestion);
  const [aiHintFor, setAiHintFor] = useState(aiGradeSuggestion);
  if (aiHintFor !== aiGradeSuggestion) {
    setAiHintFor(aiGradeSuggestion);
    if (aiGradeSuggestion) setAiHint(aiGradeSuggestion);
  }
  const [aiBusy, setAiBusy] = useState(false);
  const [draftRevisions, setDraftRevisions] = useState({});
  const [aiFailed, setAiFailed] = useState(false);
  const [aiDrafted, setAiDrafted] = useState(false);
  // §5.2.1 — 확인 안 한 초안이 남은 채 제출하려 할 때의 경고(막지 않는다)
  // 검토용 submitWarning='ai-unconfirmed' 이면 처음부터 연다. 개수는 아래에서 세므로 -1(«세서 채움»)로 둔다
  const [aiPendingAsk, setAiPendingAsk] = useState(() => (submitWarning === 'ai-unconfirmed' ? -1 : 0));
  // PW-1045 — 등급 칸이 잠겼으면 고르던 등급 대신 호출부가 준 등급(위원회 값)을 쓴다. 화면을 연 사이
  // 위원회가 등급을 바꿔 잠긴 경우(저장이 거절된 뒤 다시 읽은 값)에도 팀장이 누른 등급이 남아
  // 그 값이 저장된 줄 알게 두지 않는다.
  const grade = gradeLocked ? initialGrade : pickedGrade;
  const [confidentialComment, setConfidentialComment] = useState(assessment?.confidentialComment ?? '');
  // PW-2591 — 리더 코멘트. 서버 값이 새로 오면(저장 응답) 그 사이 고치지 않았을 때만 따라간다.
  const leaderCommentOn = leaderComment !== undefined;
  const [lc, setLc] = useState(leaderComment ?? '');
  const [lcSeed, setLcSeed] = useState(leaderComment ?? '');
  const [lcBaseline, setLcBaseline] = useState(leaderComment ?? '');
  if ((leaderComment ?? '') !== lcSeed) {
    setLcSeed(leaderComment ?? '');
    setLcBaseline(leaderComment ?? '');
    if (lc === lcSeed) setLc(leaderComment ?? '');
  }
  const [lcPolishUsed, setLcPolishUsed] = useState(false);
  const lcOver = leaderCommentOn && lc.length > leaderCommentMax;
  // 다듬기 버튼이 보이는 때 — 앞 회차와 같다(위원·HR 읽기 전용·평가자가 아닌 조직장은 없음).
  const lcPolishOn = !!onPolishLeaderComment && leaderCommentWritable && !readOnlyView;
  const lcPolish = useLeaderCommentPolish({
    comment: lc,
    disabled: formLocked,
    onPolish: (text) => onPolishLeaderComment?.(text),
  });
  // PW-1461 §5.8 승진 고려 세 갈래. 옛 저장(체크만)은 «대상임»으로 읽고, 승진 요청서가 이미 있으면 «대상임».
  const [promotionStatus, setPromotionStatus] = useState(
    () =>
      assessment?.promotionStatus ??
      ((assessment?.promotionReady ?? false) || !!promotionRequest ? 'recommended' : null),
  );
  const [promotionReason, setPromotionReason] = useState(assessment?.promotionReason ?? '');
  // 보상 조정 세 갈래 — 옛 «보상 메모»가 있으면 사유 칸에 이어 보인다.
  const [compensationStatus, setCompensationStatus] = useState(assessment?.compensationStatus ?? null);
  const [compensationReason, setCompensationReason] = useState(
    assessment?.compensationReason ?? assessment?.compensationNote ?? '',
  );
  // §5.3.1 위치 일시 토글 — 저장하지 않는다(새로고침하면 템플릿 위치).
  const [gradePosPicked, setGradePosPicked] = useState(null);
  // §5.8 승진을 골랐는데 사유가 비었을 때의 제출 확인
  const [promoReasonAsk, setPromoReasonAsk] = useState(() => submitWarning === 'promo-reason-missing');
  // TC-098 승진 요청서 4항목
  const [promoForm, setPromoForm] = useState({
    evalHistorySummary: promotionRequest?.evalHistorySummary ?? '',
    reviewBackground: promotionRequest?.reviewBackground ?? '',
    levelRoleExamples: promotionRequest?.levelRoleExamples ?? '',
    additionalNotes: promotionRequest?.additionalNotes ?? '',
  });
  // PW-3239 · pivit-work PW-4596 — 서버에 있는 네 칸(열 때 · 마지막으로 저장하거나 낸 글). 이것과 달라졌을 때만
  // [임시저장] · [제출하기] · [다시 제출]에 싣는다 — 손대지 않은 칸이 그 사이 바뀐 글을 옛 글로 덮지 않게(§5.11-A).
  const [promoSeed, setPromoSeed] = useState(promoForm);
  // pivit-work PW-4596 — 저장된 요청서가 있으면 다시 열 때 «대상임»으로 보인다. 그래서 그 뒤 고른 승진 고려도
  // [임시저장]에 싣는다 — 안 실으면 «저장됨»이 뜨고도 다시 열 때 «대상임»으로 돌아온다.
  const [promoKept, setPromoKept] = useState(!!promotionRequest);
  const [promoBusy, setPromoBusy] = useState(false);
  // PW-3024 — [제출하기]·[다시 제출] 응답을 기다리는 중(아래 submitNow).
  const submittingRef = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const [promoSaved, setPromoSaved] = useState(false);

  // 답변/템플릿 async 로드 시 재시드 — effect-setState 대신 during-render 리셋
  // (React 공식 "adjust state during render"), fields/leaderAnswers 참조 변경 시에만.
  const [seededFor, setSeededFor] = useState({ fields, leaderAnswers });
  // §5.9 — «바뀐 게 있나»의 기준(서버가 준 답 + 등급). 다시 받은 답이 기준이 되고, 그 사이 고친 칸은
  // 아래 reseedKeepingEdits 가 남기므로 여전히 바뀐 것으로 남는다.
  const [baseline, setBaseline] = useState(() =>
    snapshotOf(itemsOf(fields, seedState(leaderAnswers, fields)), initialGrade),
  );
  if (seededFor.fields !== fields || seededFor.leaderAnswers !== leaderAnswers) {
    setSeededFor({ fields, leaderAnswers });
    setBaseline(snapshotOf(itemsOf(fields, seedState(leaderAnswers, fields)), initialGrade));
    // 칸 구성이 같고 답만 새로 왔으면(저장 응답) 그 사이 고친 칸은 둔다 (PW-966).
    // 구성은 참조가 아니라 모양으로 가른다 — 저장 응답마다 평가지·라벨이 새 객체로 온다.
    if (fieldsShape(seededFor.fields) !== fieldsShape(fields)) setState(seedState(leaderAnswers, fields));
    else
      setState((cur) =>
        reseedKeepingEdits(cur, seedState(seededFor.leaderAnswers, fields), seedState(leaderAnswers, fields)),
      );
  }
  // TC-036: 미입력 자동 스크롤용 훅(early-return 앞에 선언).
  const fieldRefs = useRef({});
  const gradeRef = useRef(null);
  const [triedSubmit, setTriedSubmit] = useState(!!showGradeMissing);
  // §5.5 섹션 접기 — 기본은 모두 펼침
  const [collapsed, setCollapsed] = useState({});
  // §5.4 사유 빈 항목 경고 창
  const [rationaleAsk, setRationaleAsk] = useState(() =>
    submitWarning === 'rationale-missing' ? fields.filter((f) => f.type === 'rating') : null,
  );
  // §5.9 자동 임시저장 표시 — { kind: 'saved', at } | { kind: 'failed' } | null
  const [saveStatus, setSaveStatus] = useState(null);
  // PW-1840 정합성 검토 — { status: 'loading' } | { status: 'done', result, grade, text } | { status: 'failed' } | null.
  // 저장하지 않는다 — 화면을 다시 열면 사라진다(A11).
  // 검토용 alignPreview — 처음 그릴 때 그 결과를 이미 받은 것처럼 보인다
  const [align, setAlign] = useState(() =>
    alignPreview && grade ? { status: 'done', result: alignPreview, grade, text: alignTextOf(fields, state) } : null,
  );

  const snapshot = snapshotOf(itemsOf(fields, state), grade);
  const editable = active && !formLocked && !submitted && !showCompletion;
  const promoReqOn = promotionStatus === 'recommended' && !!onSubmitPromotion;
  const promoToSend =
    promoReqOn && !promoReqLocked && JSON.stringify(promoForm) !== JSON.stringify(promoSeed) ? promoForm : null;
  // 서버에 있는 부가 평가 — [승진 고려, 나머지]. 처음 쓰는 리뷰에서 저장 안 한 부가 평가가 있으면 나갈 때 묻는다(§5.12).
  const assessRest = JSON.stringify([
    confidentialComment || null,
    (promotionStatus && promotionReason) || null,
    compensationStatus,
    (compensationStatus && compensationReason) || null,
  ]);
  const [savedAssess, setSavedAssess] = useState({ status: promotionStatus, rest: assessRest });
  const statusToSend =
    promoKept && !promoToSend && !assessmentLocked && promotionStatus !== savedAssess.status ? promotionStatus : null;
  const assessUnsaved =
    !!onSaveAssessment &&
    !assessmentLocked &&
    (assessRest !== savedAssess.rest ||
      (promotionStatus !== savedAssess.status && !promoToSend && !statusToSend));
  const changed = snapshot !== baseline || (leaderCommentOn && lc !== lcBaseline) || (!submitted && (!!promoToSend || !!statusToSend));
  // 자동 임시저장(§5.9)이 보는 값 — 처음 쓰는 리뷰에만. 다시 연 리뷰엔 임시저장이 없다(§5.11-A · PW-3024).
  const dirty = editable && changed;
  // 호출부에 알리는 값 — 다시 연 리뷰에서 고친 것도 센다(나갈 때 묻게). 다시 연 리뷰는 [다시 제출]이
  // 부가 평가도 함께 저장하므로 부가 평가만 고친 것도 센다([부가 평가 저장]을 누르면 그 값이 기준이 된다).
  const reopenedEditing = active && !formLocked && submitted && !showCompletion;
  // PW-3239 — 다시 연 리뷰의 승진 요청서 네 칸도 [다시 제출]로만 저장되므로 «고친 것»으로 센다(«대상임»일 때만 보이는 칸).
  const assessSnap = assessmentLocked
    ? ''
    : JSON.stringify([
        confidentialComment,
        promotionStatus,
        promotionStatus ? promotionReason : null,
        compensationStatus,
        compensationStatus ? compensationReason : null,
        promoReqOn ? promoForm : null,
      ]);
  const [assessBaseline, setAssessBaseline] = useState(assessSnap);
  const unsaved =
    (editable && (changed || assessUnsaved)) || (reopenedEditing && (changed || assessSnap !== assessBaseline));

  // 렌더 밖(타이머·버튼)에서 읽을 최신 값 — 렌더 중에는 ref 를 건드리지 않는다.
  const latest = useRef(null);
  useEffect(() => {
    latest.current = { fields, state, grade, onSave, snapshot, dirty, lc, promoToSend, statusToSend };
  });
  // 같은 값을 다시 알려도 호출부(상태 setter)에는 아무 일이 없다.
  useEffect(() => {
    onDirtyChange?.(unsaved);
  }, [unsaved, onDirtyChange]);

  // 저장 한 번 — 수동·자동 공통. Promise 를 돌려주는 호출부만 성공/실패를 표시할 수 있다.
  const savingRef = useRef(false);
  const runSave = async (auto) => {
    const cur = latest.current;
    if (!cur?.onSave || savingRef.current) return false;
    savingRef.current = true;
    const sent = cur.snapshot;
    const sentLc = cur.lc;
    const sentPromo = cur.promoToSend;
    const sentStatus = cur.statusToSend;
    try {
      // PW-2591 — 리더 코멘트도 함께 보낸다. 500자를 넘어도 그대로 저장한다(spec R-16).
      await cur.onSave(
        itemsOf(cur.fields, cur.state),
        cur.grade,
        {
          auto,
          ...(leaderCommentOn ? { leaderComment: sentLc } : {}),
          ...(sentPromo ? { promotionRequest: sentPromo } : {}),
          ...(sentStatus ? { promotionStatus: sentStatus } : {}),
        },
      );
      if (sentPromo) {
        setPromoSeed(sentPromo);
        setPromoKept(true);
      }
      if (sentPromo || sentStatus) setSavedAssess((prev) => ({ ...prev, status: sentStatus ?? 'recommended' }));
      setBaseline(sent);
      setLcBaseline(sentLc);
      setSaveStatus({ kind: 'saved', at: new Date() });
      return true;
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 «저장 실패» 글을 겹쳐 쓰지 않는다(PW-2907).
      setSaveStatus(isNotifiedFailure(e) ? null : { kind: 'failed' });
      return false;
    } finally {
      savingRef.current = false;
    }
  };

  // §5.9 30초마다 — 바뀐 게 있을 때만 보낸다.
  const autoSaveRef = useRef(runSave);
  useEffect(() => {
    autoSaveRef.current = runSave;
  });
  useEffect(() => {
    if (!editable || !autoSaveMs) return undefined;
    const id = setInterval(() => {
      if (latest.current?.dirty) void autoSaveRef.current(true);
    }, autoSaveMs);
    return () => clearInterval(id);
  }, [editable, autoSaveMs]);

  // 「저장됨 HH:MM」은 3초 뒤 사라진다. 실패 배너는 다음 저장이 될 때까지 남는다.
  useEffect(() => {
    if (saveStatus?.kind !== 'saved') return undefined;
    const id = setTimeout(() => setSaveStatus(null), 3000);
    return () => clearTimeout(id);
  }, [saveStatus]);

  // 진행 중인 하향 리뷰 단계가 아니면(사이클 미해결) 빈 상태만 — 작동하지 않는 입력폼을
  // 노출하지 않는다(셀프 리뷰 캔버스와 동일한 가드).
  useAiDraftLifecycle('eval_leader_draft', fields.map((f) => ({
    key: f.key, revision: draftRevisions[f.key], original: state[f.key]?.aiDraft,
    text: state[f.key]?.[aiTextKey(f)], confirmed: !!state[f.key]?.isConfirmed,
  })), { active: editable });

  // 큰 창(onClose) — 화면을 동료 리뷰 작성 창과 같은 틀에 담는다: [왼쪽 칸(rail) | 본문]. 안 주면 그대로.
  const asSheet = (page, footer = null, aside = null) => (onClose ? (
    <ModalShell
      ariaLabel={L.title || evaluateeName || closeLabel}
      closeLabel={closeLabel}
      onClose={onClose}
      onOverlayClick={null}
      className="evm-sheet-shell is-pds evlr-sheet-shell"
      bodyClassName="evm-root evm-sheet-scroll"
      footer={footer}
      // [pivit-work PW-3749 · member §3.1.1-A «팝업 생김» · §4.7] 머리 한 줄(닫기 X 와 같은 줄)에 «저장됨 HH:MM» — 3초 뒤 사라짐은 위 타이머
      topStatus={saveStatus?.kind === 'saved'
        ? <span data-testid="evl-autosaved"><CheckCircleIcon size={13} />{fillLabel(L.autoSaved, { time: hhmm(saveStatus.at) })}</span>
        : null}
      topTitle={sheetTitle}
      testId="evl-sheet-modal"
    >
      <div className="evlr-sheet-split" data-testid="evl-sheet-split">
        {rail && <aside className="evm-sheet-side">{rail}</aside>}
        <div className="evlr-sheet-main">{page}</div>
        {/* 오른쪽 열 — 근거 칸. 왼쪽 목록과 같이 위 120 자리에 서고, 넘치면 칸 안에서만 스크롤.
            왼쪽 목록(rail)이 없는 창은 근거 칸이 왼쪽 열에 선다 — pivit-work PW-3749 · 리더 정책 §5.0-A «2단 유지»(근거 왼쪽 · 작성 오른쪽) */}
        {aside && <div className={`evlr-sheet-ev${rail ? '' : ' is-left'}`} data-testid="evl-sheet-ev">{aside}</div>}
      </div>
    </ModalShell>
  ) : page);

  if (!active) {
    return asSheet(
      <div className="evc-root evlr-root">
        <div className="evc-empty" data-testid="evl-not-active">
          <p className="evc-empty-title">{L.notActive}</p>
          <p className="evc-empty-sub">{L.notActiveSub}</p>
        </div>
      </div>
    );
  }

  const setField = (key, patch) =>
    setState((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  const toItems = () => itemsOf(fields, state);

  /**
   * PW-2033 — 「AI 초안 생성」(leader.policy §5.2). 초안은 빈 칸과 «손대지 않은 노란 칸»에만 넣는다 —
   * 팀장이 쓴 글·확인한 초안은 덮지 않는다. 점수 제안은 칩(`aiSuggestedScore`)만 바꾸고 점수 칸은 그대로,
   * 등급 제안은 사유 카드만 바꾸고 고른 등급은 그대로다(§5.4 일괄 적용 금지 · spec §17.3-A R3·R7).
   */
  // [PW-3076] HR 이 «AI 초안»을 끈 서술형은 뺀다. 척도 사유는 항목 설정과 무관하게 종전대로(점수 제안과 한 묶음).
  const aiTargets = fields.filter(
    (f) => aiTextKey(f) && !(f.type === 'textarea' && f.aiDraftEnabled === false),
  );
  const aiFillable = (f) => {
    const st = stateRef.current[f.key];
    const text = (st[aiTextKey(f)] || '').trim();
    return !text || (st.aiDraft != null && !st.isConfirmed && st[aiTextKey(f)] === st.aiDraft);
  };
  const handleAiDraft = async () => {
    if (!onAiDraft || aiBusy || aiTargets.length === 0) return;
    const items = aiTargets.map((f) => ({
      index: fields.indexOf(f),
      itemCategory: f.category ?? null,
      growthType: f.growthType ?? null,
      label: f.label ?? null,
      templateItemId: f.templateItemId ?? null,
    }));
    const templateContext = {
      notes: entries
        .filter((e) => e.type === 'note' && (e.description || e.text))
        .map((e) => ({ itemId: e.templateItemId, title: e.text ?? null, body: e.description || e.text })),
      itemGuides: aiTargets
        .filter((f) => f.templateItemId && f.description)
        .map((f) => ({ itemId: f.templateItemId, guide: f.description })),
    };
    setAiFailed(false);
    setAiBusy(true);
    try {
      const out = await onAiDraft(items, templateContext);
      const landed = (out?.items ?? []).filter((d) => fields[d.index] && d.textAnswer?.trim() && aiFillable(fields[d.index]));
      setDraftRevisions((prev) => {
        const next = { ...prev };
        for (const d of landed) next[fields[d.index].key] = (next[fields[d.index].key] ?? 0) + 1;
        return next;
      });
      setState((prev) => {
        const next = { ...prev };
        for (const d of landed) {
          const f = fields[d.index];
          const key = aiTextKey(f);
          if (!key) continue;
          next[f.key] = { ...next[f.key], [key]: d.textAnswer, aiDraft: d.textAnswer, isConfirmed: false };
        }
        for (const f of aiTargets.filter((x) => x.type === 'rating')) {
          const sc = (out?.scores ?? []).find((x) => x.index === fields.indexOf(f));
          next[f.key] = { ...next[f.key], aiSuggestedScore: sc ? sc.score : null };
        }
        return next;
      });
      setAiHint(out?.gradeSuggestion ?? { status: 'failed' });
      setAiDrafted(true);
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(e)) setAiFailed(true);
    } finally {
      setAiBusy(false);
    }
  };
  /** §5.2.1 노랑(미확인)·초록(확인). 초안을 안 쓴 칸·비운 칸은 null. */
  const aiStateOf = (f) => {
    const key = aiTextKey(f);
    const st = state[f.key];
    if (!key || st.aiDraft == null || !(st[key] || '').trim()) return null;
    if (st.isConfirmed) return { tone: 'confirmed', label: L.aiDraftConfirmed };
    return { tone: 'unconfirmed', label: st[key] === st.aiDraft ? L.aiDraftUnconfirmed : L.aiDraftEdited };
  };
  const aiPendingCount = fields.filter((f) => aiStateOf(f)?.tone === 'unconfirmed').length;
  const aiStateBar = (f) =>
    aiStateOf(f) && (
      <div
        className={`evm-ai-draft-bar is-${aiStateOf(f).tone}`}
        data-testid={`evl-ai-state-${f.key}`}
        data-state={aiStateOf(f).tone}
      >
        <span className="evm-ai-draft-badge">{aiStateOf(f).label}</span>
        {aiStateOf(f).tone === 'unconfirmed' && !formLocked && (
          <button
            type="button"
            className="evm-ai-draft-confirm"
            onClick={() => setField(f.key, { isConfirmed: true })}
            data-testid={`evl-ai-confirm-${f.key}`}
          >
            {L.aiDraftConfirm}
          </button>
        )}
      </div>
    );
  const aiTone = (f) => (aiStateOf(f) ? ` is-ai-${aiStateOf(f).tone}` : '');

  const sections = [];
  // 설명 항목은 «놓인 자리»가 기능의 핵심이라 그룹핑에는 함께 넣는다.
  entries.forEach((f) => {
    let g = sections.find((s) => s.title === f.section);
    if (!g) {
      g = { title: f.section, fields: [] };
      sections.push(g);
    }
    g.fields.push(f);
  });
  // requiresRationale 척도 항목은 사유가 채워져야 제출 가능(시안 D4).
  const ratingOk = fields
    .filter((f) => f.type === 'rating')
    .every((f) => !f.requiresRationale || (state[f.key].rationale || '').trim());

  // TC-036: 사유 미입력 상태 제출 시 자동 스크롤·빨강 강조(훅은 위에서 선언).
  const isIncomplete = (f) =>
    f.type === 'rating' &&
    f.requiresRationale &&
    !(state[f.key].rationale || '').trim();
  const handleSubmitClick = () => {
    const inc = fields.find(isIncomplete);
    if (inc) {
      setTriedSubmit(true);
      fieldRefs.current[inc.key]?.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
      return;
    }
    if (!grade) {
      setTriedSubmit(true);
      onBlocked?.('grade');
      gradeRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    // PW-2033 §5.2.1 — 확인 안 한 AI 초안이 남으면 알리고, 그래도 내면 그 칸은 비운 채 제출된다(서버가 비운다).
    if (aiPendingCount > 0) {
      setAiPendingAsk(aiPendingCount);
      return;
    }
    askRationaleThenSubmit();
  };
  const askRationaleThenSubmit = () => {
    // §5.4 — 점수를 골랐는데 사유가 빈 항목(사유 필수가 아닌 것)은 묻고 낸다. 필수 항목은 위에서 막았다.
    const missing = fields.filter(
      (f) =>
        f.type === 'rating' &&
        !f.requiresRationale &&
        state[f.key].score != null &&
        !(state[f.key].rationale || '').trim(),
    );
    if (missing.length > 0 && L.rationaleMissingOne) {
      setRationaleAsk(missing);
      return;
    }
    askPromoReasonThenSubmit();
  };
  // PW-1461 §5.8 — 부가 평가 현재 값. 잠겼으면 보내지 않는다.
  const assessmentPayload = () => ({
    confidentialComment,
    promotionStatus,
    promotionReason: promotionStatus ? promotionReason : null,
    compensationStatus,
    compensationReason: compensationStatus ? compensationReason : null,
  });
  const saveAssessmentNow = async () => {
    const sent = { status: promotionStatus, rest: assessRest };
    const sentSnap = assessSnap;
    try {
      if ((await onSaveAssessment?.(assessmentPayload())) === false) return false;
      setAssessBaseline(sentSnap);
      setSavedAssess(sent);
      return true;
    } catch (e) {
      if (e?.keepInBand) setSaveStatus({ kind: 'failed' });
      return false;
    }
  };
  // PW-3024 — 응답을 기다리는 동안 [제출하기]·[다시 제출]을 잠근다(늦은 응답에 두 번 눌러 두 번 나가던 것).
  // 호출부가 Promise 를 돌려줄 때만 기다린다.
  const submitNow = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    try {
      await onSubmit?.(toItems(), grade, {
        ...(assessmentLocked ? {} : { assessment: assessmentPayload() }),
        ...(leaderCommentOn && leaderCommentWritable ? { leaderComment: lc } : {}),
        // leader §5.11-A «덧붙임 둘째» · pivit-work PW-4596 — 요청서 네 칸은 처음 낼 때도 다시 낼 때도 리뷰와 함께
        // 싣는다(한 트랜잭션). 서버도 이미 낸 요청서와 한 번 더 맞대 본다.
        ...(promoToSend ? { promotionRequest: promoToSend } : {}),
      });
    } catch (e) {
      // 실패 알림은 호출부 몫이다 — 버튼만 다시 연다. 화면에 남아야 하는 까닭(취소된 평가)만 저장 실패 띠로 보인다.
      if (e?.keepInBand) setSaveStatus({ kind: 'failed' });
    } finally {
      submittingRef.current = false;
      setSubmitting(false);
    }
  };
  // §5.8 — 승진을 골랐는데 사유가 비면 권장 경고(막지 않는다). 둘 다 안 골라도 제출된다.
  const askPromoReasonThenSubmit = () => {
    if (!assessmentLocked && promotionStatus && !promotionReason.trim() && L.promotionReasonMissing) {
      setPromoReasonAsk(true);
      return;
    }
    void submitNow();
  };
  const rationaleAskText = rationaleAsk
    ? fillLabel(rationaleAsk.length > 1 ? L.rationaleMissingMany : L.rationaleMissingOne, {
        first: rationaleAsk[0].label,
        count: rationaleAsk.length - 1,
      })
    : '';

  // TC-046/047 최종 등급 카드 위치(HR 옵션): top·bottom·freeze(상단고정=슬림 sticky 헤더).
  // PW-1461 §5.3.1 — 템플릿 값이 기본, 리더가 이 화면에서만 잠깐 바꾼다(저장 안 함).
  const templatePos = GRADE_POSITIONS.includes(cycle?.reviewSequence?.gradeCardPosition)
    ? cycle.reviewSequence.gradeCardPosition
    : 'bottom';
  const gradePos = gradePosPicked ?? templatePos;
  const isFreeze = gradePos === 'freeze';
  const gradeAtTop = gradePos === 'top' || isFreeze;
  const gradePosSwitch = (
    <SegmentedControl
      ariaLabel={L.gradePosAria}
      value={gradePos}
      onChange={setGradePosPicked}
      items={GRADE_POSITIONS.map((p) => ({
        value: p,
        label: L[GRADE_POS_LABEL_KEY[p]],
        testId: `evl-grade-pos-${p}`,
      }))}
    />
  );
  // PW-2654 — 위치 설명은 상단·하단 스위치 옆 ⓘ, 캘리브레이션 안내는 «최종 등급» 옆 ⓘ(커트 11-09 시안).
  // «최종 등급은 리더가 … 직접 결정합니다»는 늘 보인다 — AI 기본법 사람 감독 장치(David 11-09 · leader.policy §5.2.1 ④).
  const gradePosNote = (
    <span className="evl-grade-pos-tip" data-testid="evl-grade-pos-note">
      <EvalHintTip text={fillLabel(L.gradePosNote, { position: L[GRADE_POS_LABEL_KEY[templatePos]] })} testId="evx-field-info" />
    </span>
  );
  const gradeTitleTip = calibrationEnabled && L.gradeCaptionCalibOn ? (
    <span data-testid="evl-grade-caption">
      <EvalHintTip text={L.gradeCaptionCalibOn} testId="evx-field-info" />
    </span>
  ) : null;
  const gradeCaptions = [
    // PW-1842 — AI 사유 카드가 있으면 그 맨 아래 안내(「… · AI 제안 등급은 참고용입니다」)가 이 문장을 대신한다.
    !aiHint && L.gradeDecisionNote && (
      <p className="evl-grade-caption" data-testid="evl-grade-decision-note" key="decision">{L.gradeDecisionNote}</p>
    ),
  ];
  /*
   * PW-1842 — AI 제안 등급 사유 카드(leader.policy §5.2.1 「AI 등급 제안 규칙」 · spec §17.3-A R2~R7·R10).
   * 칩·카드는 읽기 전용 — 눌러도 등급이 들어가지 않는다. 노랑/초록을 걸지 않는다(제출 출력이 아니다).
   */
  const aiGradeChip = aiHint?.status === 'ok' && (
    <StatusBadge className="evc-mode-badge evc-tpl-ai" data-testid="evl-ai-grade-chip">
      {fillLabel(L.aiGradeChip, {
        grade: aiHint.gradeLabel ?? priorGradeLabelOf(aiHint.gradeKey),
      })}
    </StatusBadge>
  );
  const aiGradeMsg =
    aiHint && aiHint.status !== 'ok'
      ? aiHint.status === 'insufficient'
        ? L.aiGradeInsufficient
        : L.aiGradeFailed
      : null;
  const aiGradeCard = aiHint && (
    <div className="evl-ai-sugg" data-testid="evl-ai-grade-card" data-status={aiHint.status}>
      <div className="evl-ai-sugg-head">
        <span className="evl-ai-sugg-title">
          <SparkleIcon size={14} />
          {L.aiGradeTitle}
        </span>
        {aiGradeChip}
        {aiGradeMsg && (
          <span className="evl-grade-caption" data-testid="evl-ai-grade-msg">{aiGradeMsg}</span>
        )}
        {aiGradeTranslate?.action && !aiGradeMsg && aiHint.rationale ? (
          // 머리 줄 오른쪽 끝 — 패널 머리의 도구 묶음(evx-panel-tools: 가로 · 가운데 · gap md · margin-left auto)
          <span className="evx-panel-tools">{aiGradeTranslate.action}</span>
        ) : null}
      </div>
      {!aiGradeMsg && aiHint.rationale && aiGradeTranslate?.notice}
      {!aiGradeMsg && aiHint.rationale && (
        <p className="evl-ai-sugg-reason" data-testid="evl-ai-grade-reason">
          {aiGradeTranslate?.text ? aiGradeTranslate.text('rationale', aiHint.rationale) : aiHint.rationale}
        </p>
      )}
      {!aiGradeMsg && (aiHint.sources ?? []).length > 0 && (
        <span className="evm-ai-sources" data-testid="evl-ai-grade-sources">
          {aiHint.sources.map((src) => (
            <span className="evm-ai-source" key={src} data-testid="evl-ai-grade-source">
              {L[AI_GRADE_SOURCE_LABEL_KEY[src]] ?? ''}
            </span>
          ))}
        </span>
      )}
      <p className="evl-grade-caption" data-testid="evl-ai-grade-note">{L.aiGradeNote}</p>
    </div>
  );
  // 상단고정 — 사유 카드를 접고 띠 위에 칩 한 줄만(§5.2.1 「상단고정(Freeze)」).
  const aiGradeFreezeLine = aiHint && (
    <div className="evl-ai-sugg-line" data-testid="evl-ai-grade-line">
      {aiGradeChip || (
        <span className="evl-grade-caption" data-testid="evl-ai-grade-msg">{aiGradeMsg}</span>
      )}
    </div>
  );
  const gradeWarnings = [
    /* [PW-1968] 위 차수가 남은 차수는 화면이 이 문구를 비워 보낸다 — 여기서 정한 등급이 최종이 아니다. */
    !calibrationEnabled && L.calibOffGradeNote && (
      <p className="evl-calib-off-note" data-testid="evl-calib-off-note" key="calib-off">
        <AlertIcon size={14} /> {L.calibOffGradeNote}
      </p>
    ),
    gradeLocked && !formLocked && L.gradeLockedNote && (
      <p className="evl-calib-off-note" data-testid="evl-grade-locked-note" key="locked">
        <AlertIcon size={14} /> {L.gradeLockedNote}
      </p>
    ),
    <LeaderObjectionGradeNote objection={objection} key="objection" />,
  ];
  /*
   * PW-2737 leader §5.3 「고른 최종 등급을 비우는 길」 — 고른 등급을 다시 누르면 «고르지 않음»(null)으로 돌아간다.
   * 비우는 버튼은 따로 두지 않는다. 다시 누르는 동작은 화면만 봐서는 모르므로 고른 뒤에만 알린다 —
   * 하단·상단 카드는 버튼 줄 아래 한 줄, 상단고정 띠는 줄을 더하지 않고 고른 칩의 title.
   */
  const gradeEditable = !formLocked && !gradeLocked;
  const gradeButtons = (
    <div className="evl-grade-row">
      {gradeOptions.map((g) => (
        <button
          type="button"
          key={g.key}
          className={`evl-grade-btn${grade === g.key ? ' is-on' : ''}`}
          disabled={!gradeEditable}
          aria-pressed={grade === g.key}
          title={isFreeze && gradeEditable && grade === g.key ? L.gradeClearHint || undefined : undefined}
          onClick={() => setGrade(grade === g.key ? null : g.key)}
          data-testid={`evl-grade-${g.key}`}
        >
          {/* 등급 설명(`g.description`)을 주면 이름 아래 회색 한 줄(2026-12-09 시안 radio-card). 안 주면 종전 그대로. */}
          {formFirst && !isFreeze ? (
            /* 2026-12-09 시안 radio-card — 왼쪽 둥근 점 · 이름 옆 «✓ 선택됨» 딱지 · 아래 설명 한 줄 */
            <>
              <span className="evlr-grade-dot" aria-hidden />
              <span className="evlr-grade-text">
                <span className="evl-grade-name">
                  {g.label}
                  {grade === g.key && (
                    <StatusBadge tone="success" className="evlr-grade-picked" data-testid="evl-grade-picked">
                      <CheckGlyph size={12} /> {L.gradeSelectedBadge}
                    </StatusBadge>
                  )}
                </span>
                {g.description ? <span className="evl-grade-desc">{g.description}</span> : null}
              </span>
            </>
          ) : g.description ? (
            <>
              <span className="evl-grade-name">{g.label}</span>
              <span className="evl-grade-desc">{g.description}</span>
            </>
          ) : (
            g.label
          )}
        </button>
      ))}
    </div>
  );
  const gradeClearHint = !isFreeze && gradeEditable && grade && L.gradeClearHint && (
    <p className="evl-grade-round-note" data-testid="evl-grade-clear-hint">
      {L.gradeClearHint}
    </p>
  );
  /* PW-1594 §5.13.4 — 하향 등급은 «제출된 가장 높은 차수»의 값이다(위 차수가 배정된 경우에만). */
  const gradeRoundNote = higherRoundAssigned && L.gradeRoundNote && (
    <p className="evl-grade-round-note" data-testid="evl-grade-round-note">
      {fillLabel(L.gradeRoundNote, { next: round + 1 })}
    </p>
  );
  const gradeCardClass = `evc-card${isFreeze ? ' evl-grade-freeze' : ''}${triedSubmit && !grade ? ' evl-grade-missing' : ''}`;
  // PW-1845 §5.3.1 — 상단고정은 «제목·등급 버튼·위치 전환만 있는 한 줄 띠»다. 안내 문장·경고까지 따라붙으면
  // 띠가 화면의 40% 를 덮어 바로 아래 의견 칸이 가려졌다. 안내·경고는 띠 바로 아래(스크롤하면 사라지는 자리)로
  // 내리고, 안내 문장은 제목 옆 (i) 말풍선으로도 본다. 상단·하단일 때는 한 카드 그대로다.
  // PW-2654 — 결정 안내는 띠 아래 늘 보이고 위치 설명은 스위치 옆 ⓘ 라, 제목 옆 ⓘ 는 캘리브레이션 안내만.
  /*
   * PW-1840 — 평가 정합성 검토 (leader.policy §5.3 「평가 정합성 검토 규칙」 · spec §17.3-B).
   * 검사할 글은 평가지 답(서술·사유) 전부다. 위원회 전용 코멘트·승진/보상 사유는 이 칸들이 아니라
   * 따로 든 상태라 들어가지 않는다(A4). 판정은 서버가 한다 — 화면은 글과 등급만 보낸다.
   */
  const alignText = alignTextOf(fields, state);
  const runAlignCheck = async () => {
    if (!grade || !onAlignmentCheck || align?.status === 'loading') return;
    const sent = { grade, text: alignText };
    setAlign({ status: 'loading' });
    try {
      const result = await onAlignmentCheck(sent.grade, sent.text);
      setAlign({ status: 'done', result, ...sent });
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      setAlign(isNotifiedFailure(e) ? null : { status: 'failed' });
    }
  };
  const alignStale = align?.status === 'done' && (align.grade !== grade || align.text !== alignText);
  const ALIGN_VERDICT = {
    match: ['success', L.alignVerdictMatch],
    partial: ['warning', L.alignVerdictPartial],
    mismatch: ['danger', L.alignVerdictMismatch],
  };
  const alignResult = align?.status === 'done' ? align.result : null;
  const alignVerdict = alignResult && ALIGN_VERDICT[alignResult.verdict];
  const alignGradeLabel = align?.status === 'done' ? priorGradeLabelOf(align.grade) : '';
  const alignBlock = onAlignmentCheck && (
    <div className="evl-align" data-testid="evl-align">
      <div className="evl-align-row">
        <button
          type="button"
          className="evc-btn is-ghost"
          onClick={() => void runAlignCheck()}
          disabled={!grade || align?.status === 'loading'}
          title={grade ? undefined : L.alignNeedGrade}
          data-testid="evl-align-run"
        >
          {L.alignButton}
        </button>
        <p className="evl-grade-caption evl-align-hint" data-testid="evl-align-hint">
          {grade ? L.alignHint : L.alignNeedGradeShort || L.alignNeedGrade}
        </p>
      </div>
      {align?.status === 'failed' && (
        <p className="evl-calib-off-note" role="alert" data-testid="evl-align-failed">
          <AlertIcon size={14} /> {L.alignFailed}
        </p>
      )}
      {alignResult && (
        <section className="evc-card" data-testid="evl-align-result">
          {alignStale && (
            <p className="evl-calib-off-note" data-testid="evl-align-stale">
              <AlertIcon size={14} /> {L.alignStale}
            </p>
          )}
          <div className={`evl-align-body${alignStale ? ' is-stale' : ''}`}>
            {alignResult.verdict === 'no_criteria' && (
              <p className="evl-grade-caption" data-testid="evl-align-no-criteria">{L.alignNoCriteria}</p>
            )}
            {alignResult.verdict === 'too_short' && (
              <p className="evl-grade-caption" data-testid="evl-align-too-short">{L.alignTooShort}</p>
            )}
            {alignVerdict && (
              <>
                <div className="evl-align-head">
                  <h3 className="evc-card-name">{fillLabel(L.alignTitle, { grade: alignGradeLabel })}</h3>
                  <StatusBadge tone={alignVerdict[0]} className="evc-status-badge" data-testid="evl-align-verdict">
                    {alignVerdict[1]}
                  </StatusBadge>
                  <span className="evl-grade-caption evl-align-count" data-testid="evl-align-count">
                    {fillLabel(L.alignCount, { total: alignResult.total, matched: alignResult.matched.length })}
                  </span>
                </div>
                <div className="evl-align-chips" data-testid="evl-align-keywords">
                  {alignResult.matched.map((k) => (
                    <Chip key={`m-${k}`} tone="success" data-testid="evl-align-matched">{k}</Chip>
                  ))}
                  {alignResult.missing.map((k) => (
                    <Chip key={`x-${k}`} data-testid="evl-align-missing">{k}</Chip>
                  ))}
                </div>
                {alignResult.missing.slice(0, 3).map((k) => (
                  <p className="evl-align-suggestion" key={`s-${k}`} data-testid="evl-align-suggestion">
                    {resolveKoreanParticles(fillLabel(L.alignSuggestion, { keyword: k }))}
                  </p>
                ))}
              </>
            )}
            <p className="evl-grade-round-note" data-testid="evl-align-footnote">{L.alignFootnote}</p>
          </div>
        </section>
      )}
    </div>
  );
  const gradeCard = isFreeze ? (
    <>
      {/* 상단고정 띠 앞 덮개 — 띠가 위에 붙었을 때만 그 위 빈 줄을 덮는다(PW-2685, .evc-sticky-cover). */}
      <div className="evc-sticky-cover evl-grade-freeze-cover" aria-hidden data-testid="evl-grade-freeze-cover" />
      <section
        className={gradeCardClass}
        ref={gradeRef}
        data-testid="evl-grade-card"
        data-position={gradePos}
      >
        {aiGradeFreezeLine}
        <div className="evl-grade-strip" data-testid="evl-grade-strip">
          <h3 className="evc-card-name">
            {L.gradeTitle}
            {gradeTitleTip}
          </h3>
          {gradeButtons}
          <div className="evl-grade-strip-pos">{gradePosSwitch}{gradePosNote}</div>
        </div>
      </section>
      <div className="evl-grade-freeze-notes" data-testid="evl-grade-freeze-notes">
        {gradeCaptions}
        {gradeWarnings}
        {gradeRoundNote}
      </div>
    </>
  ) : (
    <section
      className={gradeCardClass}
      ref={gradeRef}
      data-testid="evl-grade-card"
      data-position={gradePos}
    >
      <div className="evl-grade-pos">
        {gradePosSwitch}
        {gradePosNote}
      </div>
      <h3 className="evc-card-name">
        {L.gradeTitle}
        {gradeTitleTip}
      </h3>
      {aiGradeCard}
      {gradeCaptions}
      {gradeWarnings}
      {gradeButtons}
      {gradeClearHint}
      {gradeRoundNote}
    </section>
  );

  // leader §5.7 공개 대상 배지 — 자물쇠 + 짧은 이름, 마우스를 올리면 공개 대상 말풍선.
  // PW-2685 — 시안 manager_leader-review: 빨간 위험 딱지가 아니라 자물쇠 붙은 중립 딱지(«누구에게 보이나»를 알리는 표시).
  const committeeBadge = (testId) => (
    <StatusBadge
      tone="neutral"
      className="evc-status-badge"
      title={L.committeeOnlyTooltip}
      tabIndex={0}
      data-testid={testId}
    >
      <LockIcon size={12} /> {L.committeeOnlyBadge}
    </StatusBadge>
  );

  // PW-1594 §5.13.3 — 차수가 둘 이상인 사이클은 `{이름} · 하향 리뷰 · {k}차`(PW-3479 전에는 «—»). 이름이 비면 맨 앞 구분점(«·»«:»«—»)을 지운다.
  const titleText =
    concurrentSlot && L.concurrentTitle
      ? fillLabel(L.concurrentTitle, { name: evaluateeName || '' }).replace(/^\s*[—·:]\s*/, '')
      : rounds >= 2 && L.roundTitle
      ? fillLabel(L.roundTitle, { name: evaluateeName || '', round }).replace(/^\s*[—·:]\s*/, '')
      : `${L.title}${evaluateeName ? `: ${evaluateeName}` : ''}`;
  // 2026-12-09 시안(design-agent downward-review.html) — 머리 오른쪽의 «AI 초안 ⓘ [AI 생성]». `aiInHeader` 일 때만.
  const aiHeadRun = aiInHeader && onAiDraft && !formLocked && (
    <div className="evlr-head-ai" data-testid="evl-ai-card">
      {(aiDraftDisabledReason || !aiDraftAvailable) && (
        <span className="evm-autosave" data-testid="evl-ai-draft-reason">
          {aiDraftDisabledReason || L.aiDraftNoData}
        </span>
      )}
      <span className="evlr-head-ai-label">{L.aiCardTitle}</span>
      <EvalHintTip text={L.aiCardSub} testId="evx-field-info" />
      <span data-testid="evl-ai-draft">
        <Button
          variant="secondary"
          pending={aiBusy}
          disabled={aiBusy || !aiDraftAvailable || !!aiDraftDisabledReason || aiTargets.length === 0}
          onClick={() => void handleAiDraft()}
        >
          {aiBusy ? L.aiDrafting : aiDrafted ? L.aiDraftAgain : L.aiHeadRun || L.aiDraft}
        </Button>
      </span>
    </div>
  );
  const header = (
    <header className={`evc-header${onBack || aiHeadRun || onClose ? ' evlr-head' : ''}${onClose ? ' is-sheet' : ''}`}>
      {/* 2026-12-09 시안 — ← 뒤로 + 사람 원. `onBack` 을 주지 않으면 종전 머리 그대로. */}
      {/* 2026-12-09 사용자 결정 — 제목 왼쪽 ← 뒤로 아이콘 버튼은 모든 화면에서 두지 않는다(위 탭·세그먼트로 오간다) */}
      {(onBack || onClose) && evaluateeName && (
        <Avatar name={evaluateeName} text={evaluateeName.slice(0, 1)} size={onClose ? 48 : 32} color="var(--text-secondary)" className="evlr-head-avatar" />
      )}
      <div className="evlr-head-titles">
        <h1 className={`evc-title${titleHelp ? ' tvh-title-row' : ''}`} data-testid="evl-title">
          {/* 큰 창은 왼쪽 칸이 «하향 리뷰 작성» 을 말하므로 머리는 이름만(동료 리뷰 창과 같은 머리).
              왼쪽 칸이 없는 창(pivit-work PW-3749 — 하향은 사람을 바꾸는 목록을 두지 않는다)은 «· 하향 리뷰 · 2차» 를 그대로 둔다 */}
          {onClose && rail && evaluateeName ? evaluateeName : titleText}
          {titleHelp}
          {/* PW-2440 — 1on1 «열람모드»(.ood-mode)·캘리브레이션 «조회 전용»(.evs-cw-mode)과 같은 딱지. */}
          {readOnlyView && (
            <>
              {' '}
              <span className="evs-cw-mode" data-testid="evl-readonly-badge">
                <LockIcon size={12} /> {L.readOnlyBadge}
              </span>
            </>
          )}
        </h1>
        {cycle?.name && <p className="evc-summary">{cycle.name}</p>}
      </div>
      {aiHeadRun}
    </header>
  );

  // §5.10·§12.1 L5 — 제출 완료 화면. 끈 사이클은 「팀원 목록으로」 하나만.
  if (showCompletion) {
    return asSheet(
      <div className="evc-root evlr-root">
        {header}
        <section className="evc-card evl-done" data-testid="evl-done">
          <h3 className="evc-card-name">{L.doneTitle}</h3>
          {(calibrationEnabled ? L.doneCalibOnNote : L.calibOffSubmittedNote) && (
            <p className="evc-empty-sub" data-testid="evl-done-note">
              {calibrationEnabled ? L.doneCalibOnNote : L.calibOffSubmittedNote}
            </p>
          )}
          <div className="evc-card-buttons">
            {onBackToList && (
              <button type="button" className="evc-btn is-ghost" onClick={onBackToList} data-testid="evl-done-back">
                {L.backToTeam}
              </button>
            )}
            {calibrationEnabled && onGoCalibration && (
              <button type="button" className="evc-btn is-primary" onClick={onGoCalibration} data-testid="evl-done-calib">
                {L.goCalibration}
              </button>
            )}
          </div>
        </section>
      </div>
    );
  }

  // PW-2440 — 위원에게 제출 전 하향 리뷰는 보이지 않는다(임시저장본 포함 · 리더 정책 §2 ①).
  // PW-3615 — 리포트 검수 이후 하향 리뷰를 안 낸 카드도 이 모습으로 연다(리더 정책 §4.4). 이의를 볼 수 있는 사람에게는
  // 머리 바로 아래 «구성원 이의» 블록을 그대로 둔다(§7.0-A «자리») — 리뷰를 안 낸 채 판단자가 된 조직장의 길이다.
  if (readOnlyView && !submitted) {
    return asSheet(
      <div className="evc-root evlr-root">
        {header}
        <Stack gap="lg" testId="evl-readonly-pending-stack">
          <EvalLeaderObjectionBlock objection={objection} />
          <section className="evc-card" data-testid="evl-readonly-pending">
            <p className="evc-empty-sub">{L.readOnlyNotSubmitted}</p>
          </section>
        </Stack>
        {objectionConfirm && <EvalLeaderObjectionConfirmModal {...objectionConfirm} />}
      </div>
    );
  }

  const priorRoundCards =
    round >= 2 && priorRounds ? (
      <EvalLeaderPriorRounds
        state={priorRounds}
        onRetry={onRetryPriorRounds}
        labelOf={priorLabelOf}
        scaleMaxOf={priorScaleMaxOf}
        gradeLabelOf={priorGradeLabelOf}
        L={L}
      />
    ) : null;

  // 2026-12-09 시안 objection-* — 이의가 있으면 이의가 왼쪽 열의 일이 되고, 제출한 리뷰는 오른쪽 읽기 전용 참조가 된다.
  // form-first 이고 호출부가 `submittedReview` 를 줬을 때만. 안 주면 종전 배치(이의 블록이 2단 위).
  if (formFirst && objection && submittedReview) {
    return asSheet(
      <div className="evc-root evlr-root evlr-form-first">
        {header}
        <div className="evl-2pane" data-layout="objection">
          <aside ref={evidenceRef} className="evl-evidence evlr-evidence" data-testid="evl-submitted-review-pane">
            <EvalLeaderSubmittedReviewPanel {...submittedReview} />
          </aside>
          <div className="evl-form evlr-obj-col" data-testid="evl-objection-col">
            <EvalLeaderObjectionBlock objection={objection} />
          </div>
        </div>
        {objectionConfirm && <EvalLeaderObjectionConfirmModal {...objectionConfirm} />}
      </div>
    );
  }

  // 근거 칸 — PW-2440 위원의 읽기 전용 화면에는 그리지 않는다(리더 정책 §2 ③).
  const evidencePane = readOnlyView ? null : (
  /* PW-2685 — 시안 manager_leader-review: 근거 칸은 흰 카드 하나(스크롤 따라옴), 안은 선으로 나눈 세 묶음
     (셀프 리뷰·근거 지표 / 동료 피드백 / 과거 평가 추이). 가운데 묶음은 근거 칸 «안»에서만 스크롤한다. */
  <aside ref={evidenceRef} className="evl-evidence evlr-evidence" data-testid="evl-evidence">
    {L.evidencePanelTitle && (
      <div className="evlr-panel-head" data-testid="evl-evidence-head">
        <h3 className="evlr-panel-title">{L.evidencePanelTitle}</h3>
        {L.evidencePanelSub && <span className="evlr-panel-sub">{L.evidencePanelSub}</span>}
        {L.evidencePanelTag && <span className="evlr-panel-tag">{L.evidencePanelTag}</span>}
      </div>
    )}
    {formFirst ? (
      /* 2026-12-09 시안 근거 칸 순서 — 수치 띠 → KR 막대 → 셀프 리뷰 요약[전체 보기] → 동료 피드백 요약 →
         원온원 기록 → 스니핏 하이라이트 → 과거 평가 추이. 묶음 사이는 1px 선. */
      <div className="evlr-ev-list">
        {priorRoundCards && <div className="evlr-ev-sec">{priorRoundCards}</div>}
        {evidenceSignals && (
          <div className="evlr-ev-sec">
            <EvalLeaderEvidenceStrip signals={evidenceSignals} labels={L.evidenceStripLabels} />
          </div>
        )}
        <section className="evlr-ev-sec" data-testid="evl-ev-self">
          <div className="evlr-ev-sec-head">
            <h4 className="evlr-ev-sec-title">{L.evidenceTitle}</h4>
            {onOpenSelfReview && (
              <Button
                variant="secondary"
                size="sm"
                disabled={!selfSubmitted}
                onClick={onOpenSelfReview}
                data-testid="evl-self-review-open"
              >
                {L.selfReviewOpen}
              </Button>
            )}
          </div>
          {!selfSubmitted ? (
            <p className="evlr-ev-muted" data-testid="evl-self-pending">{L.selfNotSubmitted}</p>
          ) : selfReviewSummary ? (
            <p className="evlr-ev-text evlr-clamp" data-testid="evl-self-summary">{selfReviewSummary}</p>
          ) : selfAnswers.length === 0 ? (
            <p className="evlr-ev-muted">{L.evidenceEmpty}</p>
          ) : (
            selfAnswers.map((a) => (
              <div className="evl-evi-item" key={a.id} data-testid="evl-self-item">
                <span className="evc-field-label">{evidenceLabel(a, L)}</span>
                {a.textAnswer ? <p className="evl-evi-text">{a.textAnswer}</p> : null}
              </div>
            ))
          )}
        </section>
        {peerSummary && (
          <section className="evlr-ev-sec">
            <EvalLeaderPeerSummary
              peer={peerSummary}
              onGenerate={onPeerSummaryGenerate}
              labelOf={(a) => evidenceLabel(a, L)}
              L={L}
              onOpenOriginal={onOpenPeerOriginal}
            />
          </section>
        )}
        {oneOnOneNotes && (
          <section className="evlr-ev-sec" data-testid="evl-ev-oneonone">
            <div className="evlr-ev-sec-head">
              <h4 className="evlr-ev-sec-title">{L.oneOnOneNotesTitle}</h4>
            </div>
            <EvalLeaderOneOnOneNotes notes={oneOnOneNotes} emptyText={L.oneOnOneNotesEmpty} />
          </section>
        )}
        {evidenceSignals?.snippetHighlights?.length > 0 && (
          <section className="evlr-ev-sec" data-testid="evl-ev-highlights">
            <div className="evlr-ev-sec-head">
              <h4 className="evlr-ev-sec-title">{L.highlightsTitle}</h4>
            </div>
            <ul className="evlr-ev-list-items">
              {evidenceSignals.snippetHighlights.map((h) => (
                <li key={h.snippetId}>
                  {h.text} ({sentenceDay(h.date)})
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className="evlr-ev-sec" data-testid="evl-ev-history">
          <div className="evlr-ev-sec-head">
            <h4 className="evlr-ev-sec-title">{L.historyTitle}</h4>
          </div>
          {pastGrades.length === 0 ? (
            <p className="evlr-ev-muted" data-testid="evl-history-empty">{L.historyEmpty}</p>
          ) : (
            <PastGradeTrend points={pastGrades} L={L} />
          )}
        </section>
        <EvalDeliverablesEvidence deliverables={deliverables} variant="leader-sec" L={L} />
      </div>
    ) : (
    <>
    <div className="evlr-ev-blk">
    {/* PW-1594 §5.13.3 — 2차 이후면 근거 칸 맨 위(셀프 리뷰보다 위)에 앞 차수 리뷰 */}
    {priorRoundCards}
    <h3 className="evc-card-name">
      {L.evidenceTitle}
      {/* PW-2654 — 아직 안 냈을 때 «제출하면 여기에 보입니다»는 미제출 문장과 겹쳐 제목 옆 ⓘ 로. */}
      {!selfSubmitted && selfAnswers.length === 0 && <EvalHintTip text={L.evidenceEmpty} testId="evx-field-info" />}
    </h3>
    {!selfSubmitted && (
      <p className="evl-self-pending" data-testid="evl-self-pending">
        {L.selfNotSubmitted}
      </p>
    )}
    {selfAnswers.length === 0 ? (
      selfSubmitted && <p className="evc-empty-sub">{L.evidenceEmpty}</p>
    ) : (
      selfAnswers.map((a) => (
        <div className="evl-evi-item" key={a.id} data-testid="evl-self-item">
          <span className="evc-field-label">
            {evidenceLabel(a, L)}
            {answerScoreText(a) ? ` · ${answerScoreText(a)}` : ''}
          </span>
          {/* [PW-2021] 체크·선택 답은 고른 이름을 쉼표로 — 앞 차수 리뷰(PW-1967)와 같은 줄 */}
          {checkedAnswerText(a, L.priorNoneChecked) ? (
            <p className="evl-evi-text" data-testid="evl-self-checked">{checkedAnswerText(a, L.priorNoneChecked)}</p>
          ) : null}
          {a.textAnswer ? <p className="evl-evi-text">{a.textAnswer}</p> : null}
          {a.rationale ? (
            <p className="evl-evi-text" data-testid="evl-self-rationale">
              {L.evidenceRationaleLabel} · {a.rationale}
            </p>
          ) : null}
        </div>
      ))
    )}

    <EvalLeaderEvidenceSignals signals={evidenceSignals} oneOnOneNotes={oneOnOneNotes} L={L} />
    </div>

    <div className="evlr-ev-blk">
    {peerSummary ? (
      <EvalLeaderPeerSummary
        peer={peerSummary}
        onGenerate={onPeerSummaryGenerate}
        labelOf={(a) => evidenceLabel(a, L)}
        L={L}
      />
    ) : (
      <>
        <h3 className="evc-card-name">{L.peerEvidenceTitle}</h3>
        {peerAnswers.length === 0 ? (
          <p className="evc-empty-sub" data-testid="evl-peer-empty">{L.peerEvidenceEmpty}</p>
        ) : (
          peerAnswers.map((a) => (
            <div className="evl-evi-item" key={a.id} data-testid="evl-peer-item">
              <span className="evc-field-label">
                {evidenceLabel(a, L)}
                {answerScoreText(a) ? ` · ${answerScoreText(a)}` : ''}
              </span>
              {checkedAnswerText(a, L.priorNoneChecked) ? (
                <p className="evl-evi-text" data-testid="evl-peer-checked">{checkedAnswerText(a, L.priorNoneChecked)}</p>
              ) : null}
              {a.textAnswer ? <p className="evl-evi-text">{a.textAnswer}</p> : null}
            </div>
          ))
        )}
      </>
    )}

    </div>

    <div className="evlr-ev-blk">
    <h3 className="evc-card-name">{L.historyTitle}</h3>
    {pastGrades.length === 0 ? (
      <p className="evc-empty-sub" data-testid="evl-history-empty">{L.historyEmpty}</p>
    ) : (
      <PastGradeTrend points={pastGrades} L={L} />
    )}
    </div>
    <EvalDeliverablesEvidence deliverables={deliverables} variant="leader" L={L} />
    </>
    )}
  </aside>
  );

  // 제출 줄 — 페이지면 작성 칸 아래에 떠 따라오고, 큰 창(onClose)이면 창 아래 고정 줄에 든다.
  const submitBar = formLocked ? null : (
    <div className="evm-submit-bar">
      <span
        className={`evm-progress${triedSubmit && (!grade || !ratingOk) ? ' evm-incomplete-warn' : ''}${
          formFirst && grade && !(triedSubmit && !ratingOk) ? ' evlr-bar-grade' : ''
        }`}
        data-testid={formFirst && grade ? 'evl-bar-grade' : undefined}
      >
        {triedSubmit && !ratingOk
          ? L.rationaleRequired
          : grade
            ? formFirst
              ? fillLabel(L.submitBarGrade, { grade: priorGradeLabelOf(grade) })
              : ''
            : L.gradeRequired}
      </span>
      {lcOver && (
        <span className="evl-lc-submit-block" data-testid="evl-leader-comment-submit-block">
          {fillLabel(L.leaderCommentSubmitBlocked, { max: leaderCommentMax })}
        </span>
      )}
      {/* PW-2654 — 켠 사이클의 «제출 후 캘리브레이션 단계에서 조정 가능»은 앞 문장 옆 ⓘ.
          끈 사이클의 «제출한 등급이 그대로 최종» 경고는 그대로 보인다(되돌릴 수 없는 결과라). */}
      {calibrationEnabled && L.submitCaptionCalibOn && (
        <span className="evl-submit-tip" data-testid="evl-submit-caption">
          <EvalHintTip text={L.submitCaptionCalibOn} testId="evx-field-info" />
        </span>
      )}
      {!calibrationEnabled && L.submitCaptionCalibOff && (
        <span className="evl-submit-caption is-calib-off" data-testid="evl-submit-caption">
          <AlertIcon size={12} /> {L.submitCaptionCalibOff}
        </span>
      )}
      <div className="evc-card-buttons">
        {/* 낸 뒤 고칠 때는 [다시 제출] 하나 — 제출 검사(등급·사유)를 거치지 않은 저장이 남지 않게 */}
        {!submitted && (
          <button
            type="button"
            className="evc-btn is-ghost"
            onClick={() => {
              void runSave(false);
              // form-first 는 [부가 평가 저장]이 없어 [임시저장]이 부가 평가도 함께 저장한다.
              if (formFirst && !assessmentLocked && onSaveAssessment) {
                void saveAssessmentNow();
              }
            }}
            data-testid="evl-save"
          >
            {L.save}
          </button>
        )}
        <button
          type="button"
          className={`evc-btn is-primary${submitting ? ' dp-busy-center' : ''}`}
          onClick={handleSubmitClick}
          disabled={lcOver || submitting}
          aria-busy={submitting || undefined}
          data-testid="evl-submit"
        >
          {/* PW-3024 — 기다리는 동안 글자는 자리만 남기고 가운데서 돈다(공용 Button pending 과 같은 모양 ·
              글자 옆에 붙는 dp-busy-inline 은 AI 버튼 몫) */}
          {submitting ? (
            <>
              <span className="dp-busy-center__label">{submitted ? L.resubmit : L.submit}</span>
              <Spinner className="dp-busy-center__spinner" />
            </>
          ) : submitted ? L.resubmit : L.submit}
        </button>
      </div>
    </div>
  );

  return asSheet(
    <div className={`evc-root evlr-root${formFirst ? ' evlr-form-first' : ''}`}>
      {header}
      {/* 안내 줄 사이·아래는 Stack 이 띄운다(12px). 줄마다 손으로 적던 여백을 걷었다. 자동저장 표시와 본문
          사이만 8px 이라 안쪽 Stack 으로 묶는다 — 저장됨·실패는 함께 뜨지 않는다.
          PW-2636 — «구성원 이의» 블록도 이 줄 맨 위에 둔다(머리 바로 아래 · 2단 패널 위). 밖에 두면 아래 안내 줄과 0px 로 붙었다. */}
      <Stack gap="lg" testId="evl-notices">
      <EvalLeaderObjectionBlock objection={objection} />
      {writerNotice && !readOnlyView && (
        <p className="evx-notice" data-testid="evl-ceo-writer-notice">{writerNotice}</p>
      )}
      {/* PW-2440 — 위원의 읽기 전용 화면은 «잠긴 이유»가 없다(처음부터 쓰는 화면이 아니다) — 딱지가 말한다. */}
      {formLocked && locked && !readOnlyView && L.lockedNotice && (
        /* PW-2685 — 시안 manager_leader-review: «더 이상 수정할 수 없습니다»는 자물쇠 붙은 회색 안내 줄. */
        <p className="evx-notice evlr-lock-note" data-testid="evl-locked">
          <LockIcon size={14} />
          <span>{L.lockedNotice}</span>
        </p>
      )}
      {submitted && !readOnlyView && (
        <p className="evx-notice is-success" data-testid="evl-submitted">
          {L.submittedBanner}
          {!calibrationEnabled && L.calibOffSubmittedNote && (
            <span data-testid="evl-submitted-calib-off"> {L.calibOffSubmittedNote}</span>
          )}
        </p>
      )}
      {/* [PW-2209] 잠긴 뒤(마감·단계 넘김으로 거절돼 호출부가 locked 를 켰다)에는 «임시저장 실패»를 남기지 않는다 —
          호출부가 안내 창과 잠금 안내로 이미 알렸고, 더 저장할 수도 없다. */}
      {saveStatus?.kind === 'failed' && !locked && (
        <p className="evx-notice is-error" role="alert" data-testid="evl-autosave-failed">
          {L.autoSaveFailed}
        </p>
      )}

      <Stack gap="md">
      {/* 큰 창(onClose)이면 «저장됨»은 창 머리 줄(닫기 X 왼쪽)에 선다 — asSheet 의 ModalShell topStatus (pivit-work PW-3749) */}
      {!onClose && saveStatus?.kind === 'saved' && (
        <p className="evl-autosaved" role="status" data-testid="evl-autosaved">
          {fillLabel(L.autoSaved, { time: hhmm(saveStatus.at) })}
        </p>
      )}

      <div className="evl-2pane">
        {/* 좌: 근거(form-first 는 오른쪽에 선다). 큰 창(onClose)이면 창의 오른쪽 열로 간다 — 작성 칸은 창 정중앙(2026-12-09 사용자 결정) */}
        {!onClose && evidencePane}

        {/* 우: 작성 */}
        <div className="evl-form">
          {L.formPanelTitle && (
            <div className="evlr-panel-head" data-testid="evl-form-head">
              <h3 className="evlr-panel-title">{L.formPanelTitle}</h3>
              {L.formPanelSub && <span className="evlr-panel-sub">{L.formPanelSub}</span>}
              {L.formPanelTag && <span className="evlr-panel-tag">{L.formPanelTag}</span>}
            </div>
          )}
          {/* PW-2440 — 근거 패널이 없으면 앞 차수 카드를 오른쪽 칸 맨 위에(«제출된 차수를 모두»). */}
          {readOnlyView && priorRoundCards}
          {/* PW-2033 §5.2 — AI 초안 단추(수동만). 셀프 리뷰 AI 초안 카드와 같은 모양. */}
          {onAiDraft && !formLocked && !aiInHeader && (
            <section className="evc-card evm-ai-card" data-testid="evl-ai-card">
              <div>
                {/* PW-2654 — 회색 설명은 제목 옆 ⓘ 로(커트 11-09 시안). */}
                <div className="evm-ai-card-title">
                  <SparkleIcon size={15} />
                  <span>{L.aiCardTitle}</span>
                  <EvalHintTip text={L.aiCardSub} testId="evx-field-info" />
                </div>
              </div>
              <div className="evc-card-buttons">
                {(aiDraftDisabledReason || !aiDraftAvailable) && (
                  <span className="evm-autosave" data-testid="evl-ai-draft-reason">
                    {aiDraftDisabledReason || L.aiDraftNoData}
                  </span>
                )}
                <span data-testid="evl-ai-draft">
                  {/* PW-2654 — 디자이너 1on1 «AI 생성» 버튼(MemberAiButton) 그대로. */}
                  <MemberAiButton
                    label={aiBusy ? L.aiDrafting : aiDrafted ? L.aiDraftAgain : L.aiDraft}
                    pending={aiBusy}
                    disabled={aiBusy || !aiDraftAvailable || !!aiDraftDisabledReason || aiTargets.length === 0}
                    onClick={() => void handleAiDraft()}
                  />
                </span>
              </div>
              {/* 체험 AI 소진처럼 단추를 끈 이유가 왔으면 그 안내가 실패 문구를 대신한다(겹쳐 띄우지 않는다). */}
              {aiFailed && !aiDraftDisabledReason && (
                <p className="evm-field-error" role="alert" data-testid="evl-ai-draft-error">
                  {L.aiDraftError}
                </p>
              )}
            </section>
          )}
          {gradeAtTop && gradeCard}
          {gradeAtTop && alignBlock}
          {sections.map((sec) => {
            const isCollapsed = !!collapsed[sec.title];
            const isCompetency = sec.fields.some((x) => isCompetencyCategory(x.category));
            return (
            /* PW-2685 — 시안: 성과·역량·성장은 접는 흰 카드. 머리 줄 아래 선은 카드 끝에서 끝까지, [접기]는 공용 보조 버튼. */
            <section className={`evc-card evlr-sec${isCollapsed ? ' is-folded' : ''}`} key={sec.title} data-testid="evl-section">
              <div className="evl-sec-head">
                <h3 className="evc-card-name evm-section-title">{sec.title}</h3>
                {formFirst ? (
                  /* 2026-12-09 시안 — 접기는 글자 버튼이 아니라 머리 줄 끝 꺾쇠(접히면 -90°) */
                  <button
                    type="button"
                    className={`evlr-fold-chev${isCollapsed ? ' is-folded' : ''}`}
                    aria-expanded={!isCollapsed}
                    aria-label={isCollapsed ? L.sectionExpand : L.sectionCollapse}
                    title={isCollapsed ? L.sectionExpand : L.sectionCollapse}
                    onClick={() => setCollapsed((c) => ({ ...c, [sec.title]: !c[sec.title] }))}
                    data-testid="evl-section-toggle"
                  >
                    <ChevronDownGlyph size={20} />
                  </button>
                ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  aria-expanded={!isCollapsed}
                  onClick={() => setCollapsed((c) => ({ ...c, [sec.title]: !c[sec.title] }))}
                  data-testid="evl-section-toggle"
                >
                  {isCollapsed ? L.sectionExpand : L.sectionCollapse}
                </Button>
                )}
              </div>
              {!isCollapsed && isCompetency && L.competencyFrameNote && (
                <p className="evl-sec-note" data-testid="evl-competency-note">{L.competencyFrameNote}</p>
              )}
              {!isCollapsed && sec.fields.map((f) =>
                /* [PW-602 ④] 설명 항목 — 입력 위젯도 번호도 없이 «글»로만 그린다. */
                f.type === 'note' ? (
                  <EvalNoteBlock key={f.key} item={f} testId={`evl-note-${f.key}`} />
                ) : (
                <div
                  className={`evm-field${
                    /* 2026-12-09 시안 — 강점 · 향후 보완할 점은 두 열(cols--2) */
                    formFirst && (f.growthKind === 'strengths' || f.growthKind === 'improvements') ? ' evlr-half' : ''
                  }`}
                  key={f.key}
                  ref={(el) => {
                    fieldRefs.current[f.key] = el;
                  }}
                >
                  {/* §5.5 카테고리 → 질문 제목 → 응답칸. 선택지 없는 체크박스는 제목을 체크 옆에 그린다. */}
                  {f.label && !(f.type === 'checkbox' && filledOptions(f).length === 0) && (
                    <span className="evc-field-label" data-testid={`evl-label-${f.key}`}>
                      {f.label}
                      {(f.descriptionDisplay || 'tooltip') === 'tooltip' && (
                        <EvalHintTip
                          text={
                            f.description || (GROWTH_HINT_KEY[f.growthKind] ? L[GROWTH_HINT_KEY[f.growthKind]] : null)
                          }
                          testId="evx-field-info"
                        />
                      )}
                      {/* form-first — AI 제안 점수 칩은 점수 줄 밖(이름 옆)에 둬 1~5 버튼 폭(시안 약 46×40)을 지킨다 */}
                      {formFirst && f.type === 'rating' && state[f.key].aiSuggestedScore != null && (
                        <StatusBadge className="evc-mode-badge evc-tpl-ai" data-testid={`evl-ai-score-${f.key}`}>
                          {fillLabel(L.aiSuggestedScore, { score: state[f.key].aiSuggestedScore })}
                        </StatusBadge>
                      )}
                    </span>
                  )}
                  {f.description && (f.descriptionDisplay || 'tooltip') === 'inline' && (
                    <EvalMarkdownLite
                      text={f.description}
                      className="evc-md evm-field-guide"
                      testId={`evl-guide-${f.key}`}
                    />
                  )}
                  {f.type === 'rating' ? (
                    <>
                      <div className="evm-score-row">
                        <span className="evc-field-label">{L.scoreLabel}</span>
                        <div className="evm-score-btns">
                          {f.scaleAnchorMin && (
                            <span className="evm-score-anchor">{f.scaleAnchorMin}</span>
                          )}
                          {Array.from({ length: scaleMaxOf(f) }, (_, i) => i + 1).map((n) => (
                            <button
                              type="button"
                              key={n}
                              className={`mgr-ts-score evm-score-btn${state[f.key].score === n ? ' is-on' : ''}`}
                              disabled={formLocked}
                              onClick={() => setField(f.key, { score: n })}
                              data-testid={`evl-score-${f.key}-${n}`}
                            >
                              {n}
                            </button>
                          ))}
                          {f.scaleAnchorMax && (
                            <span className="evm-score-anchor">{f.scaleAnchorMax}</span>
                          )}
                          <span className="evm-score-of">/ {scaleMaxOf(f)}</span>
                          {/* §5.4 AI 제안 참고 칩 — 읽기 전용. 눌러도 점수가 들어가지 않는다. */}
                          {!formFirst && state[f.key].aiSuggestedScore != null && (
                            <StatusBadge className="evc-mode-badge evc-tpl-ai" data-testid={`evl-ai-score-${f.key}`}>
                              {fillLabel(L.aiSuggestedScore, { score: state[f.key].aiSuggestedScore })}
                            </StatusBadge>
                          )}
                        </div>
                      </div>
                      {/* PW-118 사유 서술칸은 척도 항목의 일부다(spec-eval-cycle §4.2.2 B6/D4).
                          requiresRationale 은 칸의 유무가 아니라 제출 게이팅만 정한다. */}
                      <textarea
                        className={`evm-textarea${triedSubmit && isIncomplete(f) ? ' is-invalid' : ''}${aiTone(f)}`}
                        rows={2}
                        value={state[f.key].rationale}
                        placeholder={fillLabel(
                          f.requiresRationale ? L.rationalePlaceholder : L.rationaleOptionalPlaceholder,
                          { label: f.label },
                        )}
                        disabled={formLocked}
                        onChange={(e) => setField(f.key, { rationale: e.target.value })}
                        data-testid={`evl-rationale-${f.key}`}
                      />
                      {aiStateBar(f)}
                      {triedSubmit && isIncomplete(f) && (
                        <p className="evm-field-error" data-testid={`evl-rationale-error-${f.key}`}>
                          {L.rationaleRequired}
                        </p>
                      )}
                    </>
                  ) : f.type === 'checkbox' ? (
                    /* PW-433 ③ 제목 + 선택지 2층. 선택지가 없는 구 항목은 구 동작으로 폴백. */
                    filledOptions(f).length > 0 ? (
                      <div className="evm-options" data-testid={`evl-options-${f.key}`}>
                        {filledOptions(f).map((o) => (
                          <OptionChoice
                            key={o.id}
                            multiple={!!f.allowMultiple}
                            label={o.label}
                            name={`evl-opt-${f.key}`}
                            checked={selectedOptions(state[f.key]).includes(o.id)}
                            disabled={formLocked}
                            onChange={() =>
                              setField(f.key, {
                                checkedOptions: {
                                  selected: toggleOption(
                                    selectedOptions(state[f.key]),
                                    o.id,
                                    !!f.allowMultiple,
                                  ),
                                },
                              })
                            }
                            data-testid={`evl-option-${f.key}-${o.id}`}
                          />
                        ))}
                      </div>
                    ) : (
                      <Checkbox
                        className="evl-promo-row"
                        inputClassName="dp-check-input"
                        checked={state[f.key].score === 1}
                        disabled={formLocked}
                        onChange={(e) => setField(f.key, { score: e.target.checked ? 1 : 0 })}
                        data-testid={`evl-check-${f.key}`}
                        label={<span>{f.label}</span>}
                      />
                    )
                  ) : (
                    <>
                      <textarea
                        className={`evm-textarea${aiTone(f)}`}
                        rows={3}
                        value={state[f.key].textAnswer}
                        placeholder={f.placeholder}
                        disabled={formLocked}
                        onChange={(e) => setField(f.key, { textAnswer: e.target.value })}
                        data-testid={`evl-text-${f.key}`}
                      />
                      {aiStateBar(f)}
                    </>
                  )}
                  {fieldVisibility && (
                    <FieldVisibility
                      visibleToRoles={f.visibleToRoles}
                      labels={L}
                    />
                  )}
                </div>
                ),
              )}
            </section>
            );
          })}

          {/* 최종 등급 — 하단 배치(기본)일 때만 여기 렌더 */}
          {!gradeAtTop && !formFirst && gradeCard}
          {!gradeAtTop && !formFirst && alignBlock}

          {/* [PW-2591] 리더 코멘트 — leader §5.6 · §5.6-A. 등급 카드 아래 · 비공개 영역 위(기획 시안 ManagerReview 자리). */}
          {leaderCommentOn && (
            <section className="evc-card" data-testid="evl-leader-comment-card">
              {/* PW-2591 4회차 — 다듬기 버튼은 제목 줄 오른쪽, 안내·글자 수는 칸 바로 아래 한 줄(11-10 시안 ③ —
                  원온원 «내 작성» 칸 머리 .ono-my-field-head · 아래 줄 .ono-my-field-aux). */}
              <div className="ono-my-field-head evl-lc-head">
                <div className="ono-my-field-label-row">
                  <h3 className="evc-card-name">
                    {L.leaderCommentTitle}
                    <Tooltip content={L.leaderCommentBadgeTip}>
                      <StatusBadge tone="info" className="evl-public-badge" tabIndex={0} data-testid="evl-leader-comment-badge">
                        <EyeIcon size={12} /> {L.leaderCommentBadge}
                      </StatusBadge>
                    </Tooltip>
                  </h3>
                  {lcPolishUsed && <LeaderCommentPolishUsed L={L} testId="evl-leader-comment" />}
                </div>
                {lcPolishOn && !formFirst && <LeaderCommentPolishButton polish={lcPolish} L={L} testId="evl-leader-comment" />}
              </div>
              <p className="evl-sec-note">{L.leaderCommentSub}</p>
              <textarea
                className={`evm-textarea${lcPolishUsed ? ' is-ai-confirmed' : ''}${lcOver ? ' is-invalid' : ''}`}
                rows={4}
                value={lc}
                placeholder={L.leaderCommentPh}
                disabled={formLocked || !leaderCommentWritable}
                onChange={(e) => {
                  setLc(e.target.value);
                  setLcPolishUsed(false);
                }}
                aria-label={L.leaderCommentTitle}
                data-testid="evl-leader-comment"
              />
              {(lcPolishOn || (leaderCommentWritable && !formLocked)) && (
                <div className="evl-lc-aux">
                  {lcPolishOn && !formFirst ? <span className="ono-my-field-aux evl-lc-hint">{L.polishHint}</span> : <span />}
                  {leaderCommentWritable && !formLocked && (
                    <span
                      className={`ono-my-field-aux evl-lc-count${lcOver ? ' is-over' : ''}`}
                      data-testid="evl-leader-comment-count"
                    >
                      {fillLabel(L.leaderCommentCount, { count: lc.length, max: leaderCommentMax })}
                    </span>
                  )}
                </div>
              )}
              {/* 2026-12-09 시안 — 다듬기 버튼은 입력칸 아래 줄, 그 옆에 안내 한 줄 */}
              {lcPolishOn && formFirst && (
                <div className="evlr-lc-polish-row">
                  <LeaderCommentPolishButton polish={lcPolish} L={L} testId="evl-leader-comment" />
                  <span className="ono-my-field-aux evl-lc-hint">{L.polishHint}</span>
                </div>
              )}
              {lcOver && leaderCommentWritable && !formLocked && (
                <p className="evl-lc-over" role="alert" data-testid="evl-leader-comment-over">
                  {fillLabel(L.leaderCommentOver, { max: leaderCommentMax })}
                </p>
              )}
              {lcPolishOn && (
                <LeaderCommentPolishResult
                  polish={lcPolish}
                  onUse={(text) => {
                    setLc(text);
                    setLcPolishUsed(true);
                  }}
                  L={L}
                  testId="evl-leader-comment"
                />
              )}
            </section>
          )}

          {/* F5 위원회 전용 코멘트 + 승진·보상 — leader §5.7·§5.8 비공개 영역.
              PW-2685 — 시안 manager_leader-review: 두 상자를 «부가 평가» 제목 흰 카드 하나로 묶고, 비공개는
              자물쇠 딱지·안내 줄이 말한다. [부가 평가 저장]은 카드 맨 아래 오른쪽. */}
          {!concurrentSlot && (
          <section className="evc-card evlr-assess" data-testid="evl-assessment">
            <h3 className="evc-card-name evlr-assess-title">{L.assessmentGroupTitle}</h3>
            <div className="evlr-assess-q" data-testid="evl-confidential-card">
              <h4 className="evc-card-name">
                {L.confidentialLabel}
                <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />
                {committeeBadge('evl-committee-badge')}
              </h4>
              <p className="evl-committee-hint" data-testid="evl-committee-hint">{L.committeeOnlyHint}</p>
              <textarea
                className="evm-textarea"
                rows={2}
                value={confidentialComment}
                placeholder={L.confidentialPh}
                disabled={assessmentLocked}
                onChange={(e) => setConfidentialComment(e.target.value)}
                aria-label={L.confidentialLabel}
                data-testid="evl-confidential"
              />
            </div>

            <div className="evlr-assess-q" data-testid="evl-promo-comp-card">
              <h4 className="evc-card-name">
                {L.promoCompTitle}
                {committeeBadge('evl-committee-badge-promo')}
              </h4>
              {/* PW-2654 — 같은 빨간 문장은 첫 상자에만. 이 상자는 꼬리표가 «누구에게»를 말한다. */}

              <div className="evm-field">
                <span className="evc-field-label">{L.promotionStatusLabel}</span>
                {/* PW-2685 — 시안(manager_leader-review)의 판 모양 버튼 3개. 공용 SegmentedControl, 아직 안 골랐으면 선택된 칸 없음. */}
                <div className="evl-choice-row">
                  <SegmentedControl
                    ariaLabel={L.promotionStatusLabel}
                    value={promotionStatus}
                    onChange={setPromotionStatus}
                    items={PROMOTION_CHOICES.map(([value, key]) => ({
                      value,
                      label: L[key],
                      disabled: assessmentLocked,
                      testId: `evl-promotion-${value}`,
                    }))}
                  />
                </div>
                {promotionStatus && (
                  <textarea
                    className="evm-textarea"
                    rows={2}
                    value={promotionReason}
                    placeholder={L.promotionReasonPh}
                    disabled={assessmentLocked}
                    onChange={(e) => setPromotionReason(e.target.value)}
                    aria-label={L.promotionReasonLabel}
                    data-testid="evl-promotion-reason"
                  />
                )}
              </div>

              {/* TC-098 승진 요청서 — 데이터 모델 promotion_requests «승진 대상 매니저가 제출하는 요청서»라 «대상임»일 때만 */}
              {promotionStatus === 'recommended' && onSubmitPromotion && (
                <div className="evl-promo-req" data-testid="evl-promo-req">
                  {[
                    ['evalHistorySummary', L.promoReqHistory],
                    ['reviewBackground', L.promoReqBackground],
                    ['levelRoleExamples', L.promoReqExamples],
                    ['additionalNotes', L.promoReqNotes],
                  ].map(([field, label]) => (
                    <div className="evm-field" key={field}>
                      <span className="evc-field-label">{label}</span>
                      <textarea
                        className="evm-textarea"
                        rows={2}
                        value={promoForm[field]}
                        disabled={promoReqLocked}
                        onChange={(e) => {
                          const v = e.target.value;
                          setPromoForm((f) => ({ ...f, [field]: v }));
                          setPromoSaved(false);
                        }}
                        data-testid={`evl-promo-${field}`}
                      />
                    </div>
                  ))}
                  <div className="evc-card-buttons">
                    {/* PW-3239 · leader §5.11-A «덧붙임 둘째» — 다시 연 리뷰에는 버튼 대신 회색 보조 문구. 잠긴 화면엔 둘 다 없다. */}
                    {!readOnlyView && promotionRequestLockedNote && (
                      <span className="evl-promo-resubmit-note" role="status" data-testid="evl-promo-locked-note">
                        {promotionRequestLockedNote}
                      </span>
                    )}
                    {!readOnlyView && reopenedEditing && !promoReqLocked && (
                      <span className="evl-promo-resubmit-note" data-testid="evl-promo-resubmit-note">
                        {L.promoReqResubmitNote}
                      </span>
                    )}
                    {!submitted && promoSaved && (
                      <span
                        className="evm-kr-saved"
                        data-testid="evl-promo-saved"
                      >
                        ✓ {L.promoReqSaved}
                      </span>
                    )}
                    {/* PW-2440 — 읽기 전용 화면에는 쓰는 버튼을 세우지 않는다(리더 정책 §2 ②) — 요청서 글은 보인다. */}
                    {!readOnlyView && !submitted && !promotionRequestLockedNote && (
                    <button
                      type="button"
                      className="evc-btn is-ghost"
                      disabled={promoBusy || assessmentLocked}
                      onClick={() => {
                        const sent = promoForm;
                        setPromoBusy(true);
                        Promise.resolve(onSubmitPromotion(sent))
                          .then(() => {
                            setPromoSeed(sent);
                            setPromoKept(true);
                            setSavedAssess((prev) => ({ ...prev, status: 'recommended' }));
                            setPromoSaved(true);
                          })
                          .catch((e) => {
                            if (e?.keepInBand) setSaveStatus({ kind: 'failed' });
                          })
                          .finally(() => setPromoBusy(false));
                      }}
                      data-testid="evl-promo-submit"
                    >
                      {L.promoReqSubmit}
                    </button>
                    )}
                  </div>
                </div>
              )}

              {compensationMask === 'locked' ? (
                <div className="evm-field" data-testid="evl-compensation-locked">
                  <span className="evc-field-label">{L.compensationStatusLabel}</span>
                  {/* 캘리브레이션 정보 상자의 보상 잠금과 같은 줄 — 비우면 «값이 없다»로 읽힌다 */}
                  <div className="evs-cw-detail-body evs-cw-comp-locked-box">
                    <LockIcon size={12} /> {L.compensationLocked}
                  </div>
                </div>
              ) : compensationMask === 'hidden' ? null : (
                <div className="evm-field">
                  <span className="evc-field-label">{L.compensationStatusLabel}</span>
                  <div className="evl-choice-row">
                    <SegmentedControl
                      ariaLabel={L.compensationStatusLabel}
                      value={compensationStatus}
                      onChange={setCompensationStatus}
                      items={COMPENSATION_CHOICES.map(([value, key]) => ({
                        value,
                        label: L[key],
                        disabled: assessmentLocked,
                        testId: `evl-compensation-${value}`,
                      }))}
                    />
                  </div>
                  {compensationStatus && (
                    <textarea
                      className="evm-textarea"
                      rows={2}
                      value={compensationReason}
                      placeholder={L.compensationReasonPh}
                      disabled={assessmentLocked}
                      onChange={(e) => setCompensationReason(e.target.value)}
                      aria-label={L.compensationReasonLabel}
                      data-testid="evl-compensation-reason"
                    />
                  )}
                </div>
              )}

            </div>

            {/* PW-3024 · leader §5.11-A 덧붙임 — 낸 리뷰에는 따로 저장하는 버튼을 두지 않는다. 위원회 전용 코멘트·
                승진·보상 고려도 [다시 제출]로만 저장된다(고친 것은 «고친 채 나갈 때»가 센다). */}
            {/* 2026-12-09 시안에는 따로 저장하는 버튼이 없다 — 제출 줄 [임시저장]이 함께 저장한다(form-first 는 숨김). */}
            {!readOnlyView && !submitted && !formFirst && (
            <div className="evc-card-buttons evlr-assess-foot">
              <Button
                variant="secondary"
                disabled={assessmentLocked}
                onClick={() => {
                  void saveAssessmentNow();
                }}
                data-testid="evl-save-assessment"
              >
                {L.saveAssessment}
              </Button>
            </div>
            )}
          </section>
          )}

          {/* 2026-12-09 시안 — 작성 순서(서술 → 리더 코멘트 → 비공개 → 최종 등급) 끝에 등급을 둔다. */}
          {!gradeAtTop && formFirst && gradeCard}
          {!gradeAtTop && formFirst && alignBlock}

          {/* 큰 창이면 제출 줄은 창 아래 고정 줄(ModalShell footer)로 간다 — 동료 리뷰 창과 같은 자리 */}
          {!formLocked && !onClose && submitBar}
        </div>
      </div>
      </Stack>
      </Stack>

      {rationaleAsk && (
        <ConfirmModal
          title={rationaleAskText}
          confirmLabel={L.rationaleMissingContinue}
          cancelLabel={L.rationaleMissingCancel}
          onCancel={() => setRationaleAsk(null)}
          onConfirm={() => {
            setRationaleAsk(null);
            askPromoReasonThenSubmit();
          }}
          testId="evl-rationale-confirm"
        />
      )}

      {aiPendingAsk !== 0 && (
        <ConfirmModal
          title={fillLabel(L.aiDraftPendingSubmit, { count: aiPendingAsk < 0 ? Math.max(aiPendingCount, 1) : aiPendingAsk })}
          confirmLabel={L.rationaleMissingContinue}
          cancelLabel={L.rationaleMissingCancel}
          onCancel={() => setAiPendingAsk(0)}
          onConfirm={() => {
            setAiPendingAsk(0);
            askRationaleThenSubmit();
          }}
          testId="evl-ai-pending-confirm"
        />
      )}

      {promoReasonAsk && (
        <ConfirmModal
          title={L.promotionReasonMissing}
          confirmLabel={L.rationaleMissingContinue}
          cancelLabel={L.rationaleMissingCancel}
          onCancel={() => setPromoReasonAsk(false)}
          onConfirm={() => {
            setPromoReasonAsk(false);
            void submitNow();
          }}
          testId="evl-promo-reason-confirm"
        />
      )}

      {/* §5.12 이탈 확인 — 세 갈래라 공용 창 껍데기에 버튼 셋을 끼운다. 막·Esc·닫기 X 는 «남는다». */}
      {leavePrompt && (
        <ModalShell
          title={L.leaveTitle}
          titleId="evl-leave-title"
          closeLabel={L.close}
          onClose={() => onLeaveStay?.()}
          onSubmit={(e) => e?.preventDefault?.()}
          className="evc-shell"
          testId="evl-leave-confirm"
          overlayTestId="evl-leave-overlay"
          footer={
            <>
              <button type="button" className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={() => onLeaveStay?.()} data-testid="evl-leave-stay">
                {L.leaveStay}
              </button>
              <button type="button" className="tl-group-modal-btn tl-group-modal-btn-secondary" onClick={() => onLeaveDiscard?.()} data-testid="evl-leave-discard">
                {L.leaveDiscard}
              </button>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-primary"
                onClick={async () => {
                  // 저장이 실패하면 나가지 않는다 — 「임시저장 실패」가 뜬 채 화면에 남는다.
                  const withAssessment = assessUnsaved;
                  if (!(await runSave(false))) return;
                  if (withAssessment && !(await saveAssessmentNow())) return;
                  onLeaveSave?.();
                }}
                data-testid="evl-leave-save"
              >
                {L.leaveSave}
              </button>
            </>
          }
        >
          {/* [PW-2041] 높이를 내용만큼(evc-shell)으로 풀고, 버튼 셋의 차이를 두 줄로 — 노란 주의 상자는
              1on1 시작 화면 «주의» 딱지 색(.ono-start-flag-warning) 그대로 */}
          <div className="evc-modal-notes">
            <div className="evc-warn-box" data-testid="evl-leave-warn">
              <AlertIcon size={18} />
              {L.leaveWarn}
            </div>
            <p className="evc-modal-note" data-testid="evl-leave-hint">{L.leaveHint}</p>
          </div>
        </ModalShell>
      )}

      {/* 2026-12-09 시안 창 — 셀프 리뷰 전체 보기 · 이의 결정 보내기 확인. 호출부가 열고 닫는다. */}
      {selfReviewModal && <EvalLeaderSelfReviewModal {...selfReviewModal} />}
      {peerOriginalModal && <EvalLeaderPeerOriginalModal {...peerOriginalModal} />}
      {objectionConfirm && <EvalLeaderObjectionConfirmModal {...objectionConfirm} />}
    </div>,
    onClose ? submitBar : null,
    onClose ? evidencePane : null,
  );
}
