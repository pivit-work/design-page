import { useAiDraftLifecycle } from '../shared/useAiDraftLifecycle.js';
import { useState, useMemo, useRef, useEffect } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import { isNotifiedFailure } from '../shared/notifiedFailure.js';
import Button from '../shared/Button.jsx';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import Radio from '../shared/Radio.jsx';
import Chip from '../shared/Chip.jsx';
import { FieldVisibility, FieldAuthorNote } from './evalFieldMeta.jsx';
import EvalHintTip from './EvalHintTip.jsx';
import useEvidenceRoom from './useEvidenceRoom.js';
import EvalNoteBlock, { EvalMarkdownLite } from './EvalNoteBlock.jsx';
import { isNoteItem, categoryKind, sectionDisplayName, SELF_DISCLOSURE_AUDIENCE_IDS } from './evalTemplateItemModel.js';

import {
  TrendIcon,
  TargetIcon,
  ChatIcon,
  NoteIcon,
  UsersIcon,
  SparkleIcon,
  PaperclipIcon,
  AlertIcon,
  CheckCircleIcon,
  InfoIcon,
} from './evalIcons.jsx';
import { fieldsShape, reseedKeepingEdits } from './reseedAnswers.js';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import AiMark from '../shared/AiMark.jsx';
import { EyeOffGlyph, LockGlyph } from '../shared/lineIcons.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { LeaderCommentPolishResult, LeaderCommentPolishUsed } from './LeaderCommentPolish.jsx';
import EvalDeliverablesEvidence from './EvalDeliverablesEvidence.jsx';
import { DELIVERABLES_LABELS } from './evalDeliverablesText.js';
import { clockText } from '../shared/displayDay.js';
import { ymText } from '../settings/educationForm.js';

/**
 * EvalCycleMemberCanvas — 멤버 셀프 리뷰 작성 화면.
 *
 * 업적(work_achievement) / 역량(competency, 1-5 점수) / 성장(growth: 강점·보완·성장입증)
 * 섹션을 작성해 임시저장·제출하는 순수 컴포넌트. answers(서버 저장본)로 폼을 시드하고
 * onSave(items)/onSubmit 로 상위에 위임. 제출 완료 상태면 읽기 전용.
 *
 * 🔴 [2026-12-09] 구성을 디자이너 시안(Figma PDS 17978:82968 «셀프 리뷰 작성 모달»)으로 바꿨다 — 셀프·동료·상향 리뷰가 함께 바뀐다.
 *   넘겨받는 값(props)·testid 는 그대로다.
 *   · 본문은 면 하나의 가운데 좁은 한 열(최대 720 · 안쪽 624). 2단(왼쪽 근거 · 오른쪽 입력)을 없애고 읽는 자료 → 쓰는 칸 순서로 잇는다
 *   · 섹션 카드 대신 큰 제목(30)으로 구획을 가른다. 작성 진행은 칩 줄 그대로 두되 열 안 한 줄
 *   · `onClose` 를 주면 화면을 덮는 창(공용 ModalShell · 리포트 보기 창과 같은 크기)으로 뜨고, 제출 줄은 창 아래에 고정된다.
 *     안 주면 예전처럼 본문 자리에 그리고 제출 줄은 아래에 떠 따라온다.
 */

/** [PW-2685] 내 평가 이력 — 접힌 채 보이는 개수(최근 것부터). */
const HISTORY_VISIBLE = 3;

/** spec-eval-cycle §4.3.4 E5 — 자동 임시저장 주기. */
export const AUTOSAVE_INTERVAL_MS = 60000;

const DEFAULT_LABELS = {
  title: '셀프 리뷰',
  notActive: '셀프 리뷰 기간이 아닙니다',
  notActiveSub: '셀프 리뷰 단계가 시작되면 작성할 수 있습니다.',
  submittedBanner: '제출 완료: 마감 전까지 다시 제출할 수 있습니다.',
  // §4.2 활동 요약 박스
  actTitle: '아래 정보는 작성 참고용입니다. 리뷰 기간 활동 요약',
  actSub: '셀프 리뷰 작성 전 아래 내용을 참고하세요. 잘 기억나지 않는 성과를 확인하고 정리해보세요.',
  actOneOnOne: '1on1 미팅',
  actFeedback: '받은 피드백',
  actSnippets: '스니핏 하이라이트',
  // spec-eval-cycle §13.4 — 지난 기간 피드백 기록이 아직 없어 AI 가 이번 기간 것만 본다.
  // 빈 문자열을 넘기면 줄을 그리지 않는다.
  actPeriodNote: '현재 기간 데이터만 사용됩니다',
  // spec-eval-cycle §10 — 이 기간 스니핏·OKR 이 비었을 때(`dataShortage`) 또는 AI 가 일부 항목을 못 채웠을 때.
  dataShortage: '데이터가 부족하여 일부 항목은 직접 작성이 필요합니다',
  // [PW-3224] 항목별 AI 초안이 근거가 없어 빈 글로 돌아왔을 때 그 항목 단추 자리에 남는 한 줄.
  // 맨 위 띠(dataShortage)는 아래 항목을 누르면 화면 밖이라 «눌러도 아무 일 없음»으로 보였다. 앱이 리뷰 종류마다 문장을 넘긴다.
  aiDraftItemEmpty: '데이터가 부족하여 일부 항목은 직접 작성이 필요합니다',
  // §4.2.1 KR «본인 평가» — OKR 화면의 진척은 읽기 전용으로 옆에 보인다 (pivit-work PW-4072)
  actKrProgress: '진척',
  actKrSelf: '본인 평가',
  // [pivit-work PW-4245] 다시 읽는 창(viewOnly)에서 숫자를 안 적은 KR — «본인 평가 미입력»
  actKrSelfMissing: '미입력',
  actKrTitle: 'OKR 달성 현황: KR마다 본인 평가를 입력하세요',
  actKrHint: 'AI 자동 산출은 제공하지 않습니다',
  // sheetLook='pds' 에서 KR 상자 아래 [본인 평가 저장] 줄 왼쪽 안내 — 비면 없다
  actKrNote: '',
  actKrMemoPlaceholder: '달성 근거를 간략히 메모하세요 (선택)',
  actKrSave: '본인 평가 저장',
  actKrSaved: '본인 평가를 저장했습니다. 평가자 화면에 진척과 함께 보입니다.',
  actKrEmpty: '이 기간에 입력할 개인 KR이 없습니다.',
  // PW-1464 · 대상자 화면 정책 §4.2 — 셀프 리뷰 요약 박스는 비어도 칸마다 «없다»를 말한다.
  // PW-2654 — 칸 이름이 무엇이 없는지 말하니 안의 글은 한 낱말.
  actOneOnOneEmpty: '없음',
  actFeedbackEmpty: '없음',
  actSnippetsEmpty: '없음',
  actOkrEmpty: '없음',
  actOkrTitle: 'OKR 달성 현황',
  // 불러오지 못한 칸은 «없다»로 말하지 않는다.
  actLoadFailed: '불러오지 못했습니다',
  // [PW-4001] 근거 칸 «결과물» 블록(셀프 리뷰 · `deliverables` 를 줄 때만) — EvalDeliverablesEvidence.jsx
  ...DELIVERABLES_LABELS,
  // §4.4a — 활동 데이터가 하나도 없으면 박스에 안내하고 AI 초안 단추를 끈다.
  actNoData: '해당 기간 데이터가 없습니다',
  // §4.2.0 — 참고 영역과 작성 영역 사이 구분선.
  writeDivider: '이제부터 성과를 기록합니다. 성과는 업적과 역량으로 구성됩니다.',
  // §4.0 — 역량 섹션 머리의 데이터 출처 표시.
  competencyRefBadge: '어드민 설정 역량 항목 참조 가능 (공통·직무·리더십)',
  // §4.1 — 마감이 지났으면 읽기 전용.
  closedNotice: '마감이 지났습니다. 관리자에게 문의하세요.',
  // [PW-1520] §9 사이클 중도 취소 — 쓰던 글은 화면에 남기고 저장은 안 된다는 것을 함께 말한다.
  cancelledSub: '작성하던 내용은 이 화면에 그대로 남아 있지만 저장되지는 않습니다. 필요하면 복사해 두세요.',
  // §4.2.1 — 본인 평가를 안 넣은 KR 이 있는 채 제출하면 묻고, 확인하면 제출한다.
  krUnfilledConfirm: '본인 평가가 입력되지 않은 KR이 있습니다',
  krUnfilledConfirmBody: '그대로 제출할까요?',
  krUnfilledConfirmSubmit: '제출하기',
  // §4.9 · §6.1 제출 완료 화면.
  doneTitle: '셀프 리뷰 제출 완료!',
  doneBody: '셀프 리뷰가 제출되었습니다.',
  doneBodyNext: '셀프 리뷰가 제출되었습니다. 다음 단계({{next}})가 곧 시작됩니다.',
  doneStepsTitle: '다음 단계',
  doneEdit: '수정',
  doneClosed: '마감이 지났습니다.',
  donePeerReview: '동료 리뷰 작성하기',
  doneMyEval: '내 평가 현황으로',
  // [PW-1520] §6.2 동료 리뷰 완료 — 남은 동료 리뷰.
  doneRemainingTitle: '남은 동료 리뷰 {{count}}건',
  doneAllPeerDone: '모든 동료 리뷰 완료',
  // §4.3 AI 초안 카드.
  // PW-2654 — 기간은 왼쪽 근거 칸이, «생성»은 버튼이 말한다. 설명은 제목 옆 ⓘ.
  aiCardTitle: 'AI 초안',
  aiCardNoPeriod: '기간 미설정',
  aiCardSub: '상단 활동 요약을 분석해 항목별 초안을 만듭니다',
  aiDraftDone: '초안 생성 완료',
  cancel: '취소',
  // TC-140 달성률 미입력 경고(제출은 가능)
  actKrUnfilledWarn: '본인 평가 미입력 KR {{count}}개. 제출 전 입력을 권장합니다(제출은 가능).',
  workTitle: '성과',
  workPlaceholder: '이번 기간의 핵심 성과와 결과를 기록하세요.',
  competencyTitle: '역량',
  competencyPlaceholder: '업무 수행 방식·협업·리더십 등 역량을 기록하세요.',
  scoreLabel: '자기 평가 점수',
  rationalePlaceholder: '점수 근거를 서술하세요.',
  rationaleOptionalPlaceholder: '점수 근거를 서술하세요. (선택)',
  // spec-eval-cycle §4.2.2 B6 — 「점수 이유 필수」 항목의 사유를 비우고 제출하면 그 칸 아래.
  rationaleRequired: '점수 사유를 입력해 주세요.',
  growthTitle: '강점 · 보완 · 성장',
  strengthsLabel: '강점',
  strengthsPlaceholder: '이번 기간 발휘한 강점을 기록하세요.',
  improvementsLabel: '보완점',
  improvementsPlaceholder: '앞으로 보완할 점을 기록하세요.',
  growthDemoLabel: '성장 입증',
  growthDemoPlaceholder: '지난 기간 대비 성장한 부분을 기록하세요.',
  save: '임시저장',
  submit: '제출하기',
  // [PW-2064 · PW-2082] member policy §4.11 ③ 작성 진행 · §4.8b 하단 바
  progressTitle: '작성 진행',
  progressCount: '{{filled}}/{{total}}',
  // 원본 self-review.html · upward-review.html — 제목 오른쪽 «0/8 항목 작성» + 막대(칩 줄 대신)
  headProgress: '{{filled}}/{{total}} 항목 작성',
  progressChipTitle: '{{section}} · {{label}}',
  remaining: '{{count}}개 항목이 남았습니다',
  // [2026-12-09 원본] 제출 단추 아래 안내 한 줄 — 비면 안 그린다(종전).
  submitNote: '',
  // [2026-12-09 원본] 문항별 «AI 초안 준비됨» 줄(item.aiReady)
  aiReadyTitle: 'AI 초안이 준비됐습니다',
  aiReadyView: '초안 보기',
  // [2026-12-09 원본 peer-review.html] 본문 페이지(rail) 모양 — 뒤로 단추 이름 · 오른쪽 «작성 진행» 칸 · 선택 문항 표시 · 문항지 맨 위 안내
  back: '뒤로',
  railOptional: '선택',
  // [PW-3752 · member §4.12] 셀프 항목 공개 대상 안내 — {{targets}} 는 켜진 것만 «인사담당자 · 캘리브레이션 위원회» 순으로 잇는다.
  selfVisibleNotice: '이 항목의 답은 {{targets}}도 볼 수 있습니다.',
  selfVisibleHr: '인사담당자',
  selfVisibleCommittee: '캘리브레이션 위원회',
  pageNotice: '',
  missingCount: '작성하지 않은 항목이 {{count}}개 있습니다',
  allDone: '모든 항목 작성 완료: 제출 가능합니다',
  showMissing: '미작성 항목 보기',
  // [PW-2064] §4.11 ② 2단 근거 패널 제목
  evidenceSelfTitle: '근거 · 내 활동',
  // PW-2654 — 셀프 리뷰 근거 칸은 머리에 기간만 두고, 설명과 «현재 기간 데이터만»은 제목 옆 ⓘ 로.
  evidenceSelfTip: 'AI가 분석한 내 활동 데이터입니다. 셀프 리뷰를 쓰기 전에 참고하세요.',
  actPeriodLine: '',
  // [2026-12-09 원본 self-review.html] 기간 아래 안내(비면 없음) · AI 상자 «활동 분석» 제목 · 구획 제목 아래 작은 줄(구획 제목 → 글)
  actPeriodSub: '',
  aiSummaryTitle: 'AI가 분석한 내 활동 데이터',
  sectionSub: {},
  evidencePeerTitle: '근거 · 리뷰 대상',
  // TC-135 자동저장 상태 표시
  autoSaving: '자동 저장 중…',
  autoSaved: '자동 저장됨 · {{time}}',
  saveError: '저장에 실패했습니다. 작성 내용은 유지되며, 잠시 후 다시 시도됩니다.',
  // PW-2654 — 디자이너 AI 버튼(MemberAiButton)이 «AI» 를 그리고 문구는 동작 낱말만.
  aiPolish: '다듬기',
  aiPolishing: '다듬는 중…',
  aiError: '글을 다듬지 못했습니다. 잠시 후 다시 시도해 주세요',
  // [pivit-work PW-3076 · member §4.3.3 · spec §4.3.6] 다듬기는 바로 넣지 않고 칸마다 노란 카드로 고르게 한다.
  // 카드 모양·문구는 리더 코멘트 다듬기(leader §5.6-A)와 같은 틀이다.
  aiPolishRetry: '다시 시도',
  aiPolishEmptyHint: '다듬을 글을 먼저 써 주세요',
  aiPolishNoChange: '고칠 표현이 없습니다',
  polishCardTitle: '다듬은 문구',
  polishUnconfirmed: '미확인',
  polishStale: '원문이 바뀌었습니다. 다시 다듬어 주세요',
  polishOriginal: '원문',
  polishPolished: '다듬은 문구',
  polishUse: '다듬은 문구 쓰기',
  polishKeep: '원문 그대로 두기',
  polishUsed: '다듬은 문구를 썼습니다 · 이어서 고칠 수 있습니다',
  // §4.3 AI 초안 생성 — 빈 칸이 아니라 근거가 붙은 초안에서 시작한다.
  aiDraft: '전체 생성',
  // spec-eval-cycle §4.3.4 E3 — 전체 생성과 함께 서술형 항목마다 그 항목만 만드는 단추.
  aiDraftItem: '항목별 초안 생성',
  aiDrafting: '초안 만드는 중…',
  // feedback-ai-spec §8.3 실패 문구 그대로.
  aiDraftError: 'AI 초안 생성에 실패했습니다. 직접 작성하거나 다시 시도해 주세요.',
  // §8.3 AI 초안 상태 — 도착하면 노랑(미확인), [확인]을 누르면 초록. 고치면 배지만 «AI 수정됨».
  aiDraftUnconfirmed: 'AI 초안 · 미확인',
  aiDraftEdited: 'AI 수정됨',
  aiDraftConfirmed: 'AI 초안 확인됨',
  aiDraftSources: '초안 출처',
  // PW-1920 「+N」 단추의 읽어 주는 이름과 창 안 묶음 이름.
  aiDraftSourcesMore: '출처 {{count}}개 더 보기',
  aiDraftSourceGroupSnippet: '스니핏',
  aiDraftSourceGroupFeedback: '받은 피드백',
  aiDraftSourceGroupOneOnOne: '1on1',
  aiDraftSourceGroupOkr: 'OKR 달성 기록',
  aiDraftConfirm: '확인',
  aiDraftReviewCheck: 'AI가 작성한 내용을 검토했습니다.',
  aiDraftSource: 'AI 초안',
  // §4.3.1 — 적용 단계를 켠 화면(상향 리뷰 §5U.4)에서 초안 블록의 두 버튼.
  aiDraftUse: '사용',
  aiDraftFold: '접기',
  // §5U.4 실패 박스의 버튼.
  aiDraftRetry: '다시 시도',
  // PW-1614 기획서 절대 규칙 3 — 확인 안 한(노란) 초안 칸이 남으면 제출되지 않는다.
  aiDraftPendingWarn: 'AI 초안을 확인한 뒤 제출해 주세요.',
  // PW-1464 · §4.4.1 문구 — 남은 노란 칸 수를 함께 말한다. 비우면 위 문구를 쓴다.
  aiDraftPendingCount: '',
  // TC-012 지난 사이클 평가 이력
  historyTitle: '내 평가 이력',
  historySub: '지난 사이클에서 받은 최종 등급입니다. 이번 자기평가 작성에 참고하세요.',
  // [PW-2685] 이력이 많으면 최근 3개만 보이고 나머지는 이 단추로 펼친다(펼치면 세 줄 높이에서 스크롤).
  historyMore: '외 {{count}}개',
  historyLess: '접기',
  // [PW-1262 ③] 동료 리뷰 — 피평가자 셀프 리뷰 참조 영역
  selfRefTitle: '피평가자의 셀프 리뷰 참조 (작성 참고용)',
  selfRefNote: '이 내용은 작성 참고용으로만 제공됩니다.',
  selfRefNotSubmitted: '피평가자가 아직 셀프 리뷰를 제출하지 않았습니다.',
  selfRefEmpty: '(작성하지 않음)',
  historyEmpty: '지난 평가 이력이 아직 없습니다.',
};

// 템플릿 미지정 사이클용 기본 폼(back-compat).
const DEFAULT_FIELDS = [
  { key: 'work', category: 'work_achievement', growthType: null, score: false, sectionKey: 'workTitle', labelKey: 'workTitle', phKey: 'workPlaceholder' },
  { key: 'comp', category: 'competency', growthType: null, score: true, sectionKey: 'competencyTitle', labelKey: 'competencyTitle', phKey: 'competencyPlaceholder' },
  { key: 'str', category: 'growth', growthType: 'strengths', score: false, sectionKey: 'growthTitle', labelKey: 'strengthsLabel', phKey: 'strengthsPlaceholder' },
  { key: 'imp', category: 'growth', growthType: 'improvements', score: false, sectionKey: 'growthTitle', labelKey: 'improvementsLabel', phKey: 'improvementsPlaceholder' },
  { key: 'gro', category: 'growth', growthType: 'growth_demonstrated', score: false, sectionKey: 'growthTitle', labelKey: 'growthDemoLabel', phKey: 'growthDemoPlaceholder' },
];

// 셀프 응답 폼 필드 도출 — 템플릿(eval_templates) 있으면 항목에서 동적 생성,
// 없으면 기본 폼. 시안 buildSelfTemplate: '최종 등급 결정' 제외, grade→textarea(피평가자).
// [PW-1072] 항목 제목(섹션 머리)은 `it.section` 이 있으면 그것을 쓴다. `category` 는 저장값
// (`work_achievement` 등)이라 답을 저장할 때 그대로 되돌려 보내야 하고, 화면에 옮긴 말은
// 앱이 `section` 으로 따로 싣는다. 없으면 종전대로 `category` 를 그린다.
// [pivit-work PW-2750] noScore — 동료 리뷰처럼 점수를 받지 않는 화면. 평가지가 있으면 서버가 이미 점수 항목을
// 글 칸으로 바꿔 보내지만(F1), 평가지 없는 기본 폼은 역량 점수 칸을 그려 서버가 버리는 값을 다시 고르게 했다.
function buildFields(template, L, noScore = false) {
  if (template && Array.isArray(template.items) && template.items.length) {
    return template.items
      .filter((it) => it.category !== '최종 등급 결정')
      .map((it) => {
        // [PW-602 ④] 설명 항목은 답을 받지 않는다 — 폼 필드가 아니라 «글»이다.
        // 아래 `questionFields` 가 이것들을 걸러 내므로, 진행률·미입력·필수 검증은
        // 계수 자리를 하나하나 고치지 않아도 자동으로 설명을 세지 않는다(불변식 ②).
        if (isNoteItem(it)) {
          return {
            key: it.id,
            templateItemId: it.id,
            category: it.category,
            type: 'note',
            section: (it.keepSectionName && it.section) || sectionDisplayName(it.section || it.category) || '평가 항목',
            text: it.label ?? null,
            description: it.description ?? null,
          };
        }
        // eval_template_items.responseType: text/scale/grade/checkbox → 폼 입력 유형.
        // 시안: 피평가자는 grade 부여 대신 코멘트 → textarea.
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
          // [PW-882] HR 이 고른 리포트 「성장 영역」 칸. 저장할 때 서버가 항목 설정으로 다시 찍는다.
          growthType: it.growthType ?? null,
          // [PW-3076] HR 항목 설정 «AI 초안» — 끈 항목에는 [항목별 초안 생성]이 없고 [AI 전체 생성]도 건너뛴다.
          // 값이 없는 옛 응답은 켬(지금까지 빈 서술형마다 뜨던 그대로).
          aiDraftEnabled: it.aiDraftEnabled !== false,
          type,
          label: it.label,
          // 평가지가 예시 글을 주면 그것을(원본 upward-review.html «예: 분기 목표가 바뀌었을 때…»), 없으면 문항 글
          placeholder: it.placeholder ?? it.label,
          // 필수 문항 표시(문항 글 끝 브랜드 «*») — 앱이 주면 그린다
          required: !!it.required,
          section: (it.keepSectionName && it.section) || sectionDisplayName(it.section || it.category) || '평가 항목',
          requiresRationale: !!it.requiresRationale,
          score: type === 'rating',
          description: it.description ?? null,
          // [PW-602 ③] 가이드 문구를 «어떻게» 보여줄지는 설계자가 정한다(§5.11-D).
          // 개정 전 이 화면은 이 값을 통째로 무시하고 늘 툴팁으로만 그렸다 — 「표시 안 함」도
          // 「항목 아래 상시 표시」도 화면에 닿지 않았고, 서식이 그려질 자리가 아예 없었다.
          descriptionDisplay: it.descriptionDisplay || 'tooltip',
          visibleToRoles: it.visibleToRoles ?? null,
          // [PW-2426] 공개 범위 안내 아래 «어떤 이름으로 보이나» 한 줄. 앱이 옮긴 글을 들고 온다(없으면 안 그린다).
          authorNote: it.authorNote ?? null,
          // [PW-2426] 앱이 항목 설정으로 조립한 공개 범위 안내({ text, toEvaluatee }). 없으면 visibleToRoles 로 고른다.
          visibilityNote: it.visibilityNote ?? null,
          // [PW-3752] 셀프 항목의 공개 대상(HR · 캘리브레이션 위원회) — 셀프 작성 화면 항목 아래 안내 한 줄.
          selfVisibleTo: Array.isArray(it.selfVisibleTo) ? it.selfVisibleTo : null,
          // [2026-12-09 원본 peer-review.html] 문항 아래 피평가자 셀프 참조 `{ title, label, text }`(없으면 안 그린다)
          selfReference: it.selfReference ?? null,
          // [2026-12-09 원본 peer-review.html · upward-review.html] 서버가 초안을 미리 만들어 둔 문항 — `{ sources: string[] }`.
          // 있으면 [AI 항목별 초안 생성] 단추 대신 «AI 초안이 준비됐습니다 · 근거 · [초안 보기]» 줄을 그린다.
          aiReady: it.aiReady ?? null,
          // [2026-12-09 원본 self-review.html] 척도 문항의 근거 칸 — false 면(근거 필수가 아닐 때) 칸을 뺀다. 기본은 종전대로 있다.
          rationale: it.rationale,
          // [2026-12-09 원본 peer-review.html] 받는 사람이 다른 선택 문항(비공개 코멘트) — 문항지에서 떼어 따로 잠긴 칸으로(rail 페이지 모양)
          detached: !!it.detached,
          // PW-433 ①③ — 척도 길이·양끝 의미·선택지는 **항목이 들고 온다**. 화면이
          // 5점을 고정하면 설계자가 정한 7점 척도가 작성 화면에서 5점으로 보인다.
          scaleMax: it.scaleMax ?? null,
          scaleAnchorMin: it.scaleAnchorMin ?? null,
          scaleAnchorMax: it.scaleAnchorMax ?? null,
          options: it.options ?? null,
          allowMultiple: !!it.allowMultiple,
        };
      });
  }
  return DEFAULT_FIELDS.map((f) => ({
    key: f.key,
    templateItemId: null,
    category: f.category,
    growthType: f.growthType,
    type: f.score && !noScore ? 'rating' : 'textarea',
    label: L[f.labelKey],
    placeholder: L[f.phKey],
    section: L[f.sectionKey],
    requiresRationale: false,
    score: f.score && !noScore,
    description: null,
    descriptionDisplay: 'tooltip',
    visibleToRoles: null,
    scaleMax: null,
    scaleAnchorMin: null,
    scaleAnchorMax: null,
    options: null,
    allowMultiple: false,
  }));
}

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}
/**
 * [PW-1262 ③] 피평가자 셀프 리뷰 참조 — 읽기 전용(policy §5.5).
 * 인라인에서 답 전문을 보여 주므로 «전체 보기» 창은 두지 않는다.
 * [PW-2064] 2단 근거 패널에 놓이므로 접기를 없앴다(policy §4.11 ① 「접기 없다」).
 */
function SelfReferencePanel({ reference, L }) {
  const items = Array.isArray(reference.items) ? reference.items : [];
  return (
    <section className="evm-selfref" data-testid="evm-selfref">
      <div className="evm-selfref-head">
        <div className="evm-history-title">
          <NoteIcon size={15} />
          <span>{L.selfRefTitle}</span>
        </div>
      </div>
      {!reference.submitted ? (
        <div className="evm-history-sub" data-testid="evm-selfref-not-submitted">
          {L.selfRefNotSubmitted}
        </div>
      ) : (
          <>
            <div className="evm-selfref-rows">
              {items.map((it) => {
                const hasScore = typeof it.score === 'number';
                const hasChoices = Array.isArray(it.choices) && it.choices.length > 0;
                const hasText = typeof it.text === 'string' && it.text.trim() !== '';
                return (
                  <div className="evm-selfref-row" key={it.id} data-testid={`evm-selfref-${it.id}`}>
                    <div className="evm-selfref-label">
                      <span>{it.label}</span>
                      {hasScore && (
                        <StatusBadge>
                          {it.scaleMax ? `${it.score} / ${it.scaleMax}` : String(it.score)}
                        </StatusBadge>
                      )}
                    </div>
                    {hasChoices && <div className="evm-selfref-text">{it.choices.join(', ')}</div>}
                    {hasText && <div className="evm-selfref-text">{it.text}</div>}
                    {!hasScore && !hasChoices && !hasText && (
                      <div className="evm-selfref-text is-empty">{L.selfRefEmpty}</div>
                    )}
                  </div>
                );
              })}
            </div>
            <div className="evm-history-sub evm-selfref-note">{L.selfRefNote}</div>
          </>
      )}
    </section>
  );
}

/**
 * [PW-2064] 작성 진행(member policy §4.11 ③) — 입력 영역 맨 위에 붙어 있는 «n/m» 과 항목 칩.
 * 셈은 하단 바와 같다(PW-2067 — 체크도 센다). 칩을 누르면 그 칸으로 옮기고 포커스를 준다(§4.8b).
 * 제출을 막은 뒤에는 막은 칸의 칩이 빨강이다 — 비운 체크는 제출을 막지 않아 노랑으로 남는다.
 */
function ReviewProgress({ fields, isUnanswered, isIncomplete, tried, onJump, L }) {
  const total = fields.length;
  const filled = fields.filter((f) => !isUnanswered(f)).length;
  const done = filled === total;
  // 상자 바로 앞의 덮개 — 상자보다 24px 위에 멈춰, 상자가 위에 붙었을 때만 그 위 빈 줄을 바탕색으로 덮는다.
  // 멈추기 전에는 상자 뒤에 숨어 위 본문(«마감이 지났습니다» 띠 등)을 덮지 않는다(PW-2685).
  return (
    <>
    <div className="evc-sticky-cover evm-review-progress-cover" aria-hidden data-testid="evm-review-progress-cover" />
    <section className="evm-review-progress" data-testid="evm-review-progress">
      <div className="evm-review-progress-head">
        <span className="evm-review-progress-title">{L.progressTitle}</span>
        <span
          className={`evm-review-progress-count${done ? ' is-done' : ''}`}
          data-testid="evm-review-progress-count"
        >
          {fill(L.progressCount, { filled, total })}
        </span>
        {/* 막대 모양은 리포트 KR 달성 막대(.evr-okr-kr-bar)를 빌려 폭만 늘린다. */}
        <span className="evr-okr-kr-bar evm-review-progress-bar" aria-hidden>
          <span
            className={`evr-okr-kr-fill${done ? ' is-done' : ''}`}
            style={{ width: `${total ? Math.round((filled / total) * 100) : 100}%` }}
          />
        </span>
      </div>
      <div className="evm-review-progress-chips">
        {fields.map((f) => {
          const open = isUnanswered(f);
          const state = !open ? 'done' : tried && isIncomplete(f) ? 'invalid' : 'open';
          return (
            <Chip
              key={f.key}
              tone={state === 'done' ? 'success' : state === 'invalid' ? 'danger' : 'warning'}
              icon={state === 'done' ? <CheckCircleIcon size={12} /> : null}
              className="evm-review-progress-chip"
              title={fill(L.progressChipTitle, { section: f.section, label: f.label })}
              onClick={() => onJump(f)}
              data-testid={`evm-progress-chip-${f.key}`}
              data-state={state}
            >
              {f.label}
            </Chip>
          );
        })}
      </div>
    </section>
    </>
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
/** [PW-3752 · member §4.12] 셀프 항목 공개 대상 안내 글 — 켜진 것이 없으면 ''(줄 없음). */
function selfVisibleText(selfVisibleTo, L) {
  const names = { hr: L.selfVisibleHr, calibration_committee: L.selfVisibleCommittee };
  const on = SELF_DISCLOSURE_AUDIENCE_IDS.filter((id) => (selfVisibleTo || []).includes(id)).map((id) => names[id]);
  return on.length ? fill(L.selfVisibleNotice, { targets: on.join(' · ') }) : '';
}

const fill = (s, vars) => {
  let out = s == null ? '' : String(s);
  for (const k of Object.keys(vars)) out = out.replace(`{{${k}}}`, vars[k]);
  return out;
};

/* ── PW-433 항목 단위 설정을 읽는 쪽 ─────────────────────────────────────
   설계자가 정한 값이 없으면 예전과 같이 5점·제목 1개 체크로 읽는다. */
const DEFAULT_SCALE_MAX = 5;
const scaleMaxOf = (f) => f?.scaleMax || DEFAULT_SCALE_MAX;
/** 라벨이 빈 선택지는 렌더하지 않는다 (policy §5.11-B). */
/** PW-2654 — ⓘ 말풍선 글을 문장 여럿으로 잇는다. 빈 문장은 건너뛰고, 다 비면 ⓘ 를 그리지 않는다. */
const joinTip = (...parts) => parts.filter((t) => t && String(t).trim()).join(' ') || null;
const filledOptions = (f) => (f?.options || []).filter((o) => o.label?.trim());
const selectedOptions = (v) => v?.checkedOptions?.selected ?? [];
/** 복수 허용이 꺼져 있으면 라디오처럼 하나만 남긴다. */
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
      };
    }
  }
  return state;
}

// 저장할 답 — 무언가 쓴 칸만. 임시저장·자동 저장·제출이 모두 이 모양을 쓴다(PW-1614).
function answerItems(fields, state, trackAiDraft) {
  return fields
    .filter(
      (f) =>
        state[f.key].textAnswer.trim() ||
        state[f.key].score != null ||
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
      ...(trackAiDraft
        ? {
            aiDraft: state[f.key].aiDraft ?? null,
            isConfirmed: !!state[f.key].isConfirmed,
          }
        : {}),
    }));
}

// §4.2.1 KR 입력 폼 시드 — krProgress 항목별 {percent, note}.
function seedKrState(krList) {
  const state = {};
  for (const kr of krList) {
    state[kr.id] = {
      percent: kr.percent == null ? '' : String(kr.percent),
      note: kr.note ?? '',
    };
  }
  return state;
}

/**
 * (pivit-work PW-4205) KR 값이 새로 왔을 때 — 그 사이 화면에서 고친 칸은 두고 나머지만 받은 값으로 바꾼다.
 * 저장을 기다리는 동안 고친 숫자가 저장 응답에 덮여 사라지지 않게.
 */
function reseedKrKeepingEdits(current, before, after) {
  const next = {};
  for (const id of Object.keys(after)) {
    const cur = current[id];
    const old = before[id];
    next[id] = cur && old
      ? {
          percent: cur.percent !== old.percent ? cur.percent : after[id].percent,
          note: cur.note !== old.note ? cur.note : after[id].note,
        }
      : after[id];
  }
  return next;
}

const isBlankPct = (raw) => raw == null || String(raw).trim() === '';

const clampPct = (raw) => {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, n));
};

/** KR 칸 → 보낼 값. 비워 둔 KR 은 0 이 아니라 null(미입력)로 보낸다 — Number('') 가 0 이라 clamp 를 거치면 0 이 된다 (PW-1245) */
function krInputsOf(krList, krState) {
  return krList.map((kr) => ({
    krId: kr.id,
    achievePct: isBlankPct(krState[kr.id]?.percent) ? null : clampPct(krState[kr.id]?.percent),
    note: (krState[kr.id]?.note ?? '').trim(),
  }));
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

export default function EvalCycleMemberCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  cycle,
  status,
  answers,
  template = null,
  active = true,
  activitySummary = null,
  krProgress = null,
  // TC-012 지난 사이클 본인 최종 등급 이력(최신순). [{cycleId,cycleName,endDate,gradeKey,gradeLabel,gradeScore}]
  evaluationHistory = null,
  labels: providedLabels,
  onSave,
  onSubmit,
  // [pivit-work PW-2750] 보낼 답이 받은 답과 다르면 true, 같아지면 false 로 부른다(안 주면 지금과 같다).
  onDirtyChange,
  // [pivit-work PW-2750] 점수를 받지 않는 화면(동료 리뷰). 평가지 없는 기본 폼의 역량 점수 칸을 글 칸으로 그린다.
  noScore = false,
  onAiPolish,
  onAiDraft,
  aiDraftFeature = 'eval_self_draft',
  onKrProgressSave,
  // TC-053 동료 리뷰 등 타인 평가 시 항목별 공개 대상 안내 노출(셀프는 미노출)
  showVisibility = false,
  // [PW-586] 머리 아래·폼 위에 끼우는 블록. 상향 리뷰는 평가 대상 카드와 접을 수 없는 익명
  // 안내를 여기 둔다 — 폼을 새로 그리지 않고 셀프·동료와 같은 폼을 쓰기 위한 자리다.
  headerSlot = null,
  // [PW-2426] 입력 영역 맨 위(작성 진행 위)에 끼우는 블록. 2단이면 오른쪽 칸 맨 위다 — 정책 §4.11 ②
  // «익명 안내(§5.2) · 작성 진행 · 항목». 머리 아래 자리(headerSlot)는 두 칸 위 전체 폭이라 그 순서가 안 된다.
  formTopSlot = null,
  // [PW-1262 ③] 동료 리뷰에서 피평가자 셀프 리뷰를 참고로 보이는 영역. null 이면 영역이 없다
  // (관리자가 «동료에게 보이기»를 켠 질문이 없을 때). 모양:
  // { submitted, items: [{ id, label, score, scaleMax, text, choices }] }
  // 셀프를 아직 안 냈으면 submitted=false 이고 안내 한 줄만 보인다(policy §6 예외 표).
  selfReference = null,
  // [PW-3739] 동료 리뷰 근거 칸 맨 아래(셀프 리뷰 참조 다음)에 붙이는 블록 — 앱이 «함께한 업무»를 넘긴다.
  // 있으면 셀프 공개가 꺼져 있어도 2단이고 제목은 «근거 · 리뷰 대상»(member policy §4.11 ② PW-3739 덧붙임).
  evidenceExtra = null,
  // [PW-3739] 근거 칸 맨 위 블록 — 동료 리뷰의 «리뷰 대상 카드». 이것만으로는 근거 칸을 세우지 않는다.
  evidenceTop = null,
  // [PW-586] AI 초안을 만들 수 없는 이유. 있으면 버튼을 끄고 이유를 버튼 옆에 적는다
  // (근거가 0건인데 눌러 보게 한 뒤 실패로 알리지 않는다).
  aiDraftDisabledReason = null,
  // feedback-ai-spec §8.3 — AI 초안 칸을 노랑(미확인)/초록(확인)으로 그리고 [확인]을 둔다.
  // 확인 상태를 저장하는 화면(셀프 리뷰)만 켠다 — 저장하지 않는 화면에서 켜면 다시 열 때 사라진다.
  trackAiDraft = false,
  // PW-2131 동료·상향은 항목별 검토 체크를 해제할 수도 있다. 셀프는 기존 확인 버튼 유지.
  aiDraftReviewCheckbox = false,
  // [PW-1460] 이 기간 스니핏이나 OKR 이 비었는가 — 셀프 리뷰 화면이 판정해 넘긴다(spec §10).
  dataShortage = false,
  // [PW-1464] 셀프 리뷰 화면만 켠다 — 대상자 화면 정책 §4 의 셀프 전용 표시(요약 빈 문구·구분선·
  // 역량 머리 표시·AI 초안 카드·칸 입력 상태 색·점수 다시 눌러 해제·저장 표시·제출 완료 화면).
  // 같은 캔버스를 쓰는 동료·상향 리뷰는 그대로다.
  selfReview = false,
  // [PW-1464] 셀프 마감이 지났다(서버가 저장을 거절하는 판정과 같다) — 읽기 전용 + 안내.
  closed = false,
  // [PW-1520] §9 «평가 사이클 중도 취소» — 화면이 저장·제출 거절로 알아낸 안내 문장. 있으면 읽기 전용 +
  // 위에 띠(쓴 글은 지우지 않는다 — 복사할 수 있게 남긴다).
  cancelledNotice = null,
  // [PW-1464] 셀프 리뷰 요약에서 불러오지 못한 칸 — { oneOnOne, feedback, snippets, okr } 참/거짓.
  activityFailed = null,
  // [PW-1464] 활동 데이터가 하나도 없다(전부 불러왔고 전부 비었다) — 박스 안내 + AI 초안 단추 끔.
  noActivityData = false,
  // [PW-1464] AI 초안 카드 제목의 분석 기간(「2026.01 – 2026.06」). 없으면 「기간 미설정」.
  aiPeriod = null,
  // [PW-1464] 제출 완료 화면의 「다음 단계」 — [{ key, label, done }]. null 이면 완료 화면 대신 띠.
  doneSteps = null,
  // [PW-1464] 동료 리뷰를 지금 쓸 수 있으면 넘긴다 — 완료 화면의 「동료 리뷰 작성하기 →」.
  onGoPeerReview = null,
  // [PW-1464] 완료 화면의 「내 평가 현황으로」(§6.1) — 갈 곳이 있을 때만 넘긴다.
  onGoMyEval = null,
  // (pivit-work PW-4205) 완료 화면의 「수정」(§4.10) — 마감 전에만 넘긴다.
  onEdit = null,
  // [PW-1520] §6.2 동료 리뷰 완료 화면의 남은 동료 리뷰 — [{ id, name }]. null 이면 칸이 없다(셀프·상향).
  // 빈 배열이면 「모든 동료 리뷰 완료」.
  doneRemaining = null,
  // [PW-1520] 남은 동료를 누르면 `(id)` 로 부른다 — 그 사람 리뷰 작성 화면으로.
  onOpenRemaining = null,
  // [PW-1465] 상향 리뷰 §5U.4 — 초안을 칸에 바로 넣지 않고 칸 아래 노란 블록에 둔다.
  // [사용]을 눌러야 칸에 들어가고, [접기]는 버린다. 적용 전에는 본문을 바꾸지 않는다.
  draftNeedsApply = false,
  // [PW-1844] 동료 리뷰 member policy §5.7 — 초안은 항목별 [초안 보기]로만 받는다. false 면 아래 줄의
  // 「전체 AI 초안」 단추를 그리지 않는다(상향 리뷰는 그대로 둔다).
  aiDraftAllButton = true,
  // [PW-1844] 초안을 줄 수 없는 이유(동료와 협업 이력 부족). 있으면 항목별 단추 자리에 이 문장을 둔다.
  aiDraftUnavailable = null,
  // [PW-1465] [임시저장] 단추로 저장하다 실패했을 때. 자동 저장 실패는 폼 아래 띠만 띄운다.
  onSaveError,
  // [PW-1966] [임시저장] 단추로 저장이 끝났을 때. 화면이 토스트로 알린다(자동 저장은 부르지 않는다).
  onSaveSuccess,
  // [2026-12-09 시안] 주면 화면을 덮는 창으로 뜬다 — 닫기 X · Esc 가 이 함수를 부른다. 막(창 바깥)을 눌러서는 닫히지 않는다(쓰던 글을 잃지 않게).
  onClose = null,
  // 창으로 뜰 때 닫기 X 의 이름(화면 읽기 프로그램)
  closeLabel,
  // «작성 진행» 칩 줄(PW-2064) — 기본(true)은 종전대로 입력 영역 위 칩 줄. false 면 원본 시안(design-agent)대로
  // 제목 오른쪽 «n/m 항목 작성» 한 줄 + 막대만 그린다(데모가 끈다).
  progressChips = true,
  /**
   * [2026-12-09 원본 design-agent peer-review.html] 넘기면(창이 아닐 때) 2열 본문 페이지로 그린다 — 위 머리 판(← · 제목 · 사이클 ·
   * `headNote` · `headerSlot`), 왼쪽 문항지, 오른쪽 칸(이 노드 + «작성 진행» 목차 · 남은 수 · [임시저장][제출하기]).
   * 큰 창(`onClose`)에서는 창 왼쪽 칸에 이 노드를 두고 문항지는 창 가운데 — 제목 줄 대신 `headerSlot` + 진행 막대가 머리다
   * (2026-12-09 시안 PDS 17987:86879, 제목 · 기간은 이 노드가 보여 준다).
   * 안 넘기면 종전 모양.
   * 🔴 [2026-12-09 사용자 결정] `onClose` 와 함께 주면(큰 창) 문항지 «왼쪽»에 이 노드를 세운다 — 동료 리뷰 작성 창의
   * 동료 목록 카드(`EvalPeerQueueCard`). 창 안에서 문항지와 함께 스크롤되지 않고 위에 붙어 있다.
   */
  rail = null,
  /**
   * (pivit-work PW-3749 · member §3.1.1-A · leader §5.0-A «팝업 생김») 큰 창(`onClose`) 머리 한 줄(닫기 X 와 같은 줄) 왼쪽의
   * `{ name, kind }` — 대상 이름 · 리뷰 종류(«동료 리뷰» 등). `ModalShell` `topTitle` 로 넘긴다. 안 주면 종전 모양.
   */
  sheetTitle = null,
  /**
   * [pivit-work PW-4245 · member §3.1.1-A «PW-4245» 상자] 닫힌 셀프 리뷰를 «작성할 때와 같은 2단»으로 다시 읽는 창.
   * 낸 답 · 근거 칸 · 작성 진행은 보이고 입력은 잠긴다. 저장 · 제출 · AI 초안 · 본인 평가 저장 버튼, 완료 화면,
   * 마감 안내, 지난 등급 이력은 그리지 않는다. 창 머리에는 저장 상태 대신 사이클 이름이 선다.
   * KR 의 본인 평가는 입력칸이 아니라 글자이고 메모는 그 줄 바로 아래다(§4.2.1).
   */
  viewOnly = false,
  // [pivit-work PW-4245] 기간이 아닐 때 안내 아래에 서는 것(«지난 사이클»). 화면 틀(.evc-root)은 고정 자리라 밖에 따로 세우면 안내를 덮는다
  children = null,
  /** rail 모양 머리 왼쪽 ← 단추. */
  onBack,
  /**
   * [2026-12-09 원본 self-review.html] 셀프 리뷰 AI 상자 안 «AI가 분석한 내 활동 데이터» — `{ basis?, cards: [{ title, items: string[] }] }`.
   * 넘기면 상자 제목이 labels.aiSummaryTitle 이 되고 아래에 카드가 붙는다. 안 넘기면 종전.
   */
  aiSummary = null,
  /**
   * [2026-12-09 원본 self-review.html] KR 달성률 상자 자리 — 'evidence'(기본 · 근거 칸 안) | 'first-item'(첫 구획 첫 문항 아래).
   */
  krPlacement = 'evidence',
  /**
   * [2026-12-17 사용자 결정 «동료 리뷰의 좌측 UI 스타일대로»] 셀프 리뷰 큰 창에서 근거 칸(내 활동)이 서는 자리 —
   * 'pane'(기본 · 종전: 문항지 안 왼쪽 340 2단) | 'side'(동료 리뷰 «동료 목록»과 같은 창 왼쪽 칸 — 폭 240 · 위 120 고정 ·
   * 바탕 판 없음, 문항지는 720 가운데). 'side' 는 셀프 리뷰를 큰 창(onClose)으로 띄우고 `rail` 이 없을 때만 듣는다.
   */
  evidencePlacement = 'pane',
  /**
   * [원본 self-review.html] 아래 단추 줄 모양 — 'default'(종전: 왼쪽 AI 다듬기 · 임시저장 · 제출) |
   * 'plain'(«임시저장 · 다듬기 · 제출하기» 세 칸 — 다듬기는 다듬을 글이 없으면 잠긴 보조 단추).
   */
  submitRow = 'default',
  /** [원본 peer-review.html] false 면 진행 수(n/m)에서 선택(required=false) 문항을 뺀다. 기본 true(종전). */
  countOptional = true,
  /** rail 모양 머리 오른쪽 작은 안내(눈 감은 그림 + 글, 예 «이 리뷰는 익명으로 종합 요약됩니다.»). */
  headNote = null,
  /**
   * [2026-12-09 디자이너 시안 Figma PDS 17978:82968 «셀프 리뷰 작성 모달»] 'pds' 면 창을 시안 모양으로 그린다 —
   * 근거 칸 제목이 상자 밖(아이콘 없음) · AI 상자 머리 그라데이션 글 + [전체 AI 초안 생성] 그라데이션 버튼 ·
   * 문항 아래 [초안 보기] 그라데이션 버튼 다음 줄에 «AI 초안이 준비됐습니다 + 근거 딱지» · KR 상자 머리 한 줄과
   * 아래 «안내 + [본인 평가 저장]» 한 줄 · 아래 줄은 [임시 저장][제출하기] 두 칸만 · 닫기는 면 없는 X.
   * 기본 'default' 는 종전 모양이다.
   */
  sheetLook = 'default',
  /**
   * [PW-4001 · spec-eval-cycle §4.4-F] 셀프 리뷰 근거 칸 «결과물» 블록 — `{ status: 'loading'|'error'|'ready', groups, onRetry }`.
   * OKR 달성 현황 바로 아래. 안 주면(undefined) 그리지 않는다(동료·상향 화면은 안 넘긴다). 근거 칸 제목은 바꾸지 않는다.
   */
  deliverables = undefined,
}) {
  const pds = sheetLook === 'pds';
  const pageMode = rail != null && !onClose;
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  // 평가지에 놓인 순서 그대로의 «항목» 전부 — 질문과 설명이 섞여 있다.
  const entries = useMemo(() => buildFields(template, L, noScore), [template, L, noScore]);
  /**
   * [PW-602 ④ 불변식 ②] 답을 받는 항목만. 아래의 상태 시드·진행률·미입력·필수 검증은
   * 전부 이것을 본다 — 계수 자리를 하나씩 고치는 대신 **들어오는 자리에서 한 번** 가른다.
   * 「미입력에서 뺀다」로만 적으면 진행률과 배지가 남는다(policy §5.11-F).
   */
  const fields = useMemo(() => entries.filter((f) => f.type !== 'note'), [entries]);
  const [state, setState] = useState(() => seedState(answers, fields));
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState(false);
  /** [PW-3076] 고르기 전 다듬은 문구 — `{칸키:부분 → {key, part, original, text}}`. 저장하지 않는다(P-7). */
  const [polishCards, setPolishCards] = useState({});
  /** [PW-3076] [다듬은 문구 쓰기]로 넣은 글 — 칸이 이 글 그대로인 동안 «✓ 다듬은 문구를 썼습니다» 를 단다. */
  const [polishUsed, setPolishUsed] = useState({});
  const [polishNoChange, setPolishNoChange] = useState(false);
  /* [PW-1460] AI 초안 진행·실패는 «어디서 눌렀나»를 담는다 — 'all'(전체) 또는 항목 key.
     항목별 단추의 실패는 그 항목 아래에서 말한다. */
  const [draftBusy, setDraftBusy] = useState(null);
  const [draftError, setDraftError] = useState(null);
  /** AI 가 근거가 없어 빈 초안을 돌려준 항목이 있었나 — 데이터 부족 안내를 띄운다. */
  const [draftShort, setDraftShort] = useState(false);
  // [PW-3224] 항목별 단추로 만든 초안이 빈 글로 돌아온 항목. { [fieldKey]: true } — 그 칸에 안내를 남기고 단추를 감춘다.
  const [draftEmpty, setDraftEmpty] = useState({});
  // [PW-1465] draftNeedsApply 일 때 아직 [사용] 하지 않은 초안. { [fieldKey]: text }
  const [pendingDraft, setPendingDraft] = useState({});
  const [draftRevisions, setDraftRevisions] = useState({});
  // [PW-1844] 초안이 쓴 근거 — { [fieldKey]: [{ key, label, href }] }. 앱이 초안과 함께 넘긴 것만 담고
  // 저장하지 않는다(다시 열면 칸에는 사용자 글만 남는다).
  const [draftSources, setDraftSources] = useState({});
  const dropPendingDraft = (key) =>
    setPendingDraft((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  const submitted = status === 'submitted';
  // [PW-1464] 제출했거나 마감이 지났으면 고칠 수 없다(§4.1). 둘 다 입력을 잠그고 제출 바를 감춘다.
  const readOnly = submitted || closed || viewOnly || Boolean(cancelledNotice);
  // 제출하면 작성용 칸(근거 · 작성 진행)을 접고 완료 화면만 둔다 — 다시 읽는 창(viewOnly)은 둘 다 보인다
  const showsWriting = !submitted || viewOnly;
  // [PW-1520] 제출하면 스크롤이 폼 맨 아래에 남아 위에 그린 완료 화면이 안 보였다 — 완료 화면이 «새로»
  // 뜰 때만 그 자리로 올린다(처음부터 제출된 리뷰를 열 때는 이미 맨 위다).
  const doneRef = useRef(null);
  // (pivit-work PW-3954) 달성률 확인 창에서 낸 제출을 기다리는 약속 — 그동안 [제출]이 새 제출을 내지 않게
  const confirmSubmitRef = useRef(null);
  // (pivit-work PW-4245) 그 제출이 끝날 때까지 작성 화면의 [제출하기]도 잠그고 도는 표시를 띄운다
  const [confirmSending, setConfirmSending] = useState(false);
  // (pivit-work PW-4205) 떠 있는 [본인 평가 저장] — 제출이 이것을 앞지르면 늦게 닿은 옛 값이 제출한 값을 덮는다
  const krSaveRef = useRef(null);
  const showsDone = submitted && !viewOnly && Boolean(doneSteps);
  const prevShowsDone = useRef(showsDone);
  useEffect(() => {
    if (showsDone && !prevShowsDone.current) {
      doneRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }
    prevShowsDone.current = showsDone;
  }, [showsDone]);
  // (pivit-work PW-4205) 쓰는 도중 닫히면 띠가 창 맨 위에 생겨 아래에서 [제출하기]를 누른 사람에게 안 보인다 — 그 자리로 올린다
  const closedRef = useRef(null);
  const prevClosed = useRef(closed);
  useEffect(() => {
    if (closed && !prevClosed.current) {
      closedRef.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' });
    }
    prevClosed.current = closed;
  }, [closed]);
  /** 전체 AI 초안을 한 번 만들었다 — 카드 단추가 「초안 생성 완료」가 된다(§4.3). */
  const [draftDoneAll, setDraftDoneAll] = useState(false);

  // §4.2.1 KR 달성률 입력 — krProgress(부모 로드본)로 시드, 편집 중엔 유지.
  const krList = useMemo(
    () => (Array.isArray(krProgress) ? krProgress : krProgress ? [krProgress] : []),
    [krProgress],
  );
  const [krState, setKrState] = useState(() => seedKrState(krList));
  const [krSeededFor, setKrSeededFor] = useState(krList);
  if (krSeededFor !== krList) {
    setKrSeededFor(krList);
    setKrState((cur) => reseedKrKeepingEdits(cur, seedKrState(krSeededFor), seedKrState(krList)));
  }
  const [krBusy, setKrBusy] = useState(false);
  const [krSaved, setKrSaved] = useState(false);
  // TC-140: 달성률 미입력 KR 개수(제출은 허용, 경고만 노출).
  const krUnfilledCount = krList.filter((kr) => {
    const p = krState[kr.id]?.percent;
    return p == null || String(p).trim() === '';
  }).length;
  // TC-063/134: 제출 시 미입력 항목 자동 스크롤·빨강 강조용 훅(early-return 앞에 선언).
  const fieldRefs = useRef({});
  const [triedSubmit, setTriedSubmit] = useState(false);
  // [PW-2685] 내 평가 이력 «외 N개» 펼침.
  const [historyOpen, setHistoryOpen] = useState(false);
  /** [PW-2082] 「미작성 항목 보기」가 마지막으로 옮겨 간 칸 key. */
  const navCursor = useRef(null);
  /** [PW-1464] 달성률 미입력 KR 확인 창이 떠 있다. */
  const [krAsk, setKrAsk] = useState(false);
  // TC-135 · spec-eval-cycle §4.3.4 E5 — 바뀐 것이 있으면 «60초마다» 자동 임시저장(early-return 앞 선언).
  // 종전에는 편집이 멈춘 뒤 30초를 기다렸다 — 쉬지 않고 쓰면 끝까지 한 번도 저장되지 않았다.
  const dirtyRef = useRef(false);
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  const [autoSavedAt, setAutoSavedAt] = useState(null);
  const [autoSaving, setAutoSaving] = useState(false);
  const [saveError, setSaveError] = useState(false); // TC-136 저장 실패 배너
  useEffect(() => {
    // 제출 완료·저장 콜백 없음이면 자동저장 안 함. 편집이 없던 주기는 요청을 보내지 않는다.
    if (readOnly || !onSave) return undefined;
    const timer = setInterval(() => {
      if (!dirtyRef.current) return;
      // [PW-1614] 임시저장·제출과 같은 모양으로 보낸다 — 여기서 AI 초안 상태를 빼먹으면
      // 자동 저장만 된 칸은 새로고침 뒤 노란 표시가 사라지고 확인 없이 제출됐다.
      const items = answerItems(fields, stateRef.current, trackAiDraft);
      // 보내는 순간 깨끗하게 둔다 — 저장 중에 고친 것은 다음 주기에 다시 보낸다.
      dirtyRef.current = false;
      setAutoSaving(true);
      Promise.resolve(onSave(items))
        .then(() => {
          setAutoSavedAt(new Date());
          setSaveError(false);
        })
        .catch((e) => {
          // TC-136 자동저장 실패 → 배너로 알리고 다음 주기에 다시 보낸다
          dirtyRef.current = true;
          // 앱이 이미 알린 실패(이용 정지 등)는 띠를 겹쳐 띄우지 않는다(PW-2907).
          if (!isNotifiedFailure(e)) setSaveError(true);
        })
        .finally(() => setAutoSaving(false));
    }, AUTOSAVE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, [readOnly, onSave, fields, trackAiDraft]);

  // [PW-1464] §4.7 「저장됨 HH:MM」은 3초 뒤, §4.2.1 「입력 완료 — …」는 2.5초 뒤 사라진다.
  // [pivit-work PW-3749] §4.7 은 셀프 · 동료 · 상향 공통 — 큰 창(§3.1.1-A 저장 상태)도 같은 글을 쓰니 3초 뒤 사라지는 것도 같이.
  useEffect(() => {
    if (!autoSavedAt) return undefined;
    const timer = setTimeout(() => setAutoSavedAt(null), 3000);
    return () => clearTimeout(timer);
  }, [autoSavedAt]);
  useEffect(() => {
    if (!selfReview || !krSaved) return undefined;
    const timer = setTimeout(() => setKrSaved(false), 2500);
    return () => clearTimeout(timer);
  }, [selfReview, krSaved]);

  // 템플릿/답변이 나중에 도착하면(async 로드) 재시드. fields 는 useMemo,
  // answers 는 부모 ref 라 편집 중엔 안 바뀌고 로드·저장 시점에만 재시드된다.
  // effect-setState 대신 during-render 리셋(React 공식 "adjust state during render")로
  // fields/answers 참조 변경 시에만 재시드 — 편집 중에는 유지.
  const [seededFor, setSeededFor] = useState({ fields, answers });
  if (seededFor.fields !== fields || seededFor.answers !== answers) {
    setSeededFor({ fields, answers });
    // 칸 구성이 같고 답만 새로 왔으면(저장 응답) 그 사이 고친 칸은 둔다 (PW-966).
    // 구성은 참조가 아니라 모양으로 가른다 — 저장 응답마다 평가지·라벨이 새 객체로 온다.
    if (fieldsShape(seededFor.fields) !== fieldsShape(fields)) setState(seedState(answers, fields));
    else
      setState((cur) =>
        reseedKeepingEdits(cur, seedState(seededFor.answers, fields), seedState(answers, fields)),
      );
  }

  // [pivit-work PW-2750] «고친 채 나가기» 물음 — 보낼 답이 받은 답과 다를 때만 true. 고쳤다가 원래 글로
  // 되돌리면 false 로 돌아간다(«고친 것이 없으면 창 없이 나간다»). 한 번 건드렸는지로 세면 되돌려도 물었다.
  const seededItemsKey = useMemo(
    () => JSON.stringify(answerItems(fields, seedState(seededFor.answers, fields), trackAiDraft)),
    [fields, seededFor.answers, trackAiDraft],
  );
  const answersChanged = JSON.stringify(answerItems(fields, state, trackAiDraft)) !== seededItemsKey;
  // (pivit-work PW-4205) 저장하지 않은 «본인 평가»도 고친 것이다
  const krChanged =
    JSON.stringify(krInputsOf(krList, krState)) !== JSON.stringify(krInputsOf(krList, seedKrState(krList)));
  const unsaved = answersChanged || krChanged;
  useEffect(() => {
    onDirtyChange?.(unsaved);
  }, [onDirtyChange, unsaved]);

  const aiLifecycle = useAiDraftLifecycle(aiDraftFeature, fields.map((f) => ({
    key: f.key, revision: draftRevisions[f.key],
    original: pendingDraft[f.key] ?? state[f.key]?.aiDraft,
    text: pendingDraft[f.key] ?? state[f.key]?.textAnswer,
    confirmed: !pendingDraft[f.key] && !!state[f.key]?.isConfirmed,
  })), { active: active && !readOnly });

  const evidenceRef = useEvidenceRoom();

  if (!active) {
    return (
      <div className="evc-root">
        {/* [pivit-work PW-4245] 아직 안 열린 평가의 이름 — 안내만으로는 어느 평가인지 모른다 */}
        {cycle?.name && <p className="evc-summary" data-testid="evm-not-active-cycle">{cycle.name}</p>}
        <div className="evc-empty" data-testid="evm-not-active">
          <p className="evc-empty-title">{L.notActive}</p>
          <p className="evc-empty-sub">{L.notActiveSub}</p>
        </div>
        {children}
      </div>
    );
  }

  /**
   * feedback-ai-spec §8.3 AI 초안 칸의 상태. 초안을 쓰지 않은 칸·비운 칸은 null.
   * 고쳐도 확인 여부는 그대로이고 배지만 «AI 수정됨»으로 바뀐다.
   */
  const aiStateOf = (f) => {
    if (!trackAiDraft) return null;
    const st = state[f.key];
    if (!st || st.aiDraft == null || !st.textAnswer.trim()) return null;
    if (aiDraftReviewCheckbox) return {
      tone: st.isConfirmed ? 'confirmed' : 'unconfirmed',
      label: st.textAnswer === st.aiDraft ? L.aiDraftSource : L.aiDraftEdited,
    };
    if (st.isConfirmed) return { tone: 'confirmed', label: L.aiDraftConfirmed };
    return {
      tone: 'unconfirmed',
      label: st.textAnswer === st.aiDraft ? L.aiDraftUnconfirmed : L.aiDraftEdited,
    };
  };

  const setField = (key, patch) => {
    dirtyRef.current = true; // TC-135 사용자 편집 표시 → 자동저장 트리거
    setPolishNoChange(false); // [PW-3076] «고칠 표현이 없습니다» 는 다음 입력 때 사라진다
    setState((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  };

  const setKrField = (id, patch) =>
    setKrState((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));

  const handleKrSave = async () => {
    if (!onKrProgressSave) return;
    setKrBusy(true);
    try {
      krSaveRef.current = Promise.resolve(onKrProgressSave(krInputsOf(krList, krState)));
      await krSaveRef.current;
      setKrSaved(true);
    } catch {
      // (pivit-work PW-3954) 실패 알림은 앱이 이미 띄웠다 — 여기서 받아 두지 않으면 브라우저에 처리 안 된 오류가 남는다.
      // «저장됨» 표시는 켜지 않는다(성공했을 때만).
    } finally {
      krSaveRef.current = null;
      setKrBusy(false);
    }
  };

  const toItems = () => answerItems(fields, state, trackAiDraft);

  /**
   * [PW-3076 · spec §4.3.6 P-1] 다듬을 글 — 서술형 답과 척도 항목의 사유 글. 점수·체크박스는 대상이 아니다.
   */
  const polishTargets = () =>
    fields.flatMap((f) => {
      if (f.type === 'checkbox') return [];
      const part = f.type === 'rating' ? 'rationale' : 'textAnswer';
      const text = state[f.key]?.[part] ?? '';
      return text.trim() ? [{ f, part, text }] : [];
    });
  const polishKeyOf = (key, part) => `${key}:${part}`;
  const dropPolishCard = (ck) =>
    setPolishCards((prev) => {
      const next = { ...prev };
      delete next[ck];
      return next;
    });

  /**
   * [PW-3076 · P-2 · P-6] 글이 있는 칸을 한꺼번에 다듬고, 바뀐 칸마다 노란 카드를 띄운다 — 칸은 바꾸지 않는다.
   * 다시 누르면 떠 있던 카드를 닫고 지금 글로 다시 다듬는다.
   */
  const handleAiPolish = async () => {
    if (!onAiPolish || aiBusy) return;
    const targets = polishTargets();
    if (targets.length === 0) return;
    setAiError(false);
    setPolishNoChange(false);
    const prevCards = polishCards;
    const prevNoChange = polishNoChange;
    setPolishCards({});
    setAiBusy(true);
    try {
      const polished = await onAiPolish(
        targets.map((t, index) => ({
          index,
          itemCategory: t.f.category,
          growthType: t.f.growthType,
          textAnswer: t.text,
        })),
      );
      const cards = {};
      for (const p of polished ?? []) {
        const t = targets[p.index];
        const text = p.textAnswer ?? '';
        if (!t || !text.trim() || text.trim() === t.text.trim()) continue;
        cards[polishKeyOf(t.f.key, t.part)] = { key: t.f.key, part: t.part, original: t.text, text };
      }
      setPolishCards(cards);
      setPolishNoChange(Object.keys(cards).length === 0);
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 · 글이 너무 김 등)는 글을 겹쳐 쓰지 않고, 떠 있던 카드도 그대로 둔다
      // — «아무것도 바꾸지 않는다»(spec §4.3.6 P-9).
      if (isNotifiedFailure(e)) {
        setPolishCards(prevCards);
        setPolishNoChange(prevNoChange);
      } else setAiError(true);
    } finally {
      setAiBusy(false);
    }
  };

  /**
   * [PW-3076 · P-6 · member §4.4.1 덧붙임] [다듬은 문구 쓰기] — 칸을 바꾸고 확인(초록)으로 둔다.
   * 확인 전 AI 초안 글(노랑) 칸이면 글을 읽고 고른 것이라 확인으로 친다.
   */
  const applyPolished = (c) => {
    const st = state[c.key];
    const patch = { [c.part]: c.text };
    if (c.part === 'textAnswer' && st?.aiDraft != null && !st.isConfirmed) patch.isConfirmed = true;
    setField(c.key, patch);
    setPolishUsed((prev) => ({ ...prev, [polishKeyOf(c.key, c.part)]: c.text }));
  };
  const isPolishUsed = (f, part) => {
    const used = polishUsed[polishKeyOf(f.key, part)];
    return used != null && state[f.key]?.[part] === used;
  };
  const polishLabels = { ...L, polishFailed: L.aiError, polishRetry: L.aiPolishRetry };
  /** 칸 바로 아래 — «✓ 다듬은 문구를 썼습니다» 와 노란 카드. */
  const renderPolish = (f, part) => {
    const ck = polishKeyOf(f.key, part);
    const card = polishCards[ck];
    const testId = `evm-${part === 'rationale' ? 'rationale' : 'text'}-${f.key}`;
    return (
      <>
        {isPolishUsed(f, part) && <LeaderCommentPolishUsed L={polishLabels} testId={testId} />}
        {card && !readOnly && (
          <LeaderCommentPolishResult
            polish={{
              state: { status: 'done', changed: true, original: card.original, text: card.text },
              setState: () => dropPolishCard(ck),
              run: handleAiPolish,
              stale: (state[f.key]?.[part] ?? '') !== card.original,
            }}
            onUse={() => applyPolished(card)}
            L={polishLabels}
            testId={testId}
          />
        )}
      </>
    );
  };

  // §4.3 AI 초안 생성 — 다듬기와 달리 **빈 칸**을 근거로 채운다.
  // 이미 쓴 내용은 절대 덮어쓰지 않는다(초안 때문에 작성분이 날아가면 안 된다).
  // 채울 칸이 없으면 버튼 자체가 비활성 — '다듬기'로 넘어가면 되는 상태다.
  const emptyTextFields = fields.filter(
    (f) =>
      f.type !== 'rating' &&
      f.aiDraftEnabled !== false &&
      !state[f.key].textAnswer.trim() &&
      !pendingDraft[f.key],
  );
  /** `only` 를 주면 그 항목 하나만 만든다(항목별 단추). 안 주면 빈 서술형 전부. */
  const handleAiDraft = async (only = null) => {
    const targets = only ? [only] : emptyTextFields;
    if (!onAiDraft || targets.length === 0 || draftBusy) return;
    const where = only ? only.key : 'all';
    const items = targets.map((f) => ({
      index: fields.indexOf(f),
      itemCategory: f.category,
      growthType: f.growthType,
      label: f.label ?? null,
      templateItemId: f.templateItemId ?? null,
    }));
    // feedback-ai-spec §8.1-A — 설명 항목 본문과 질문 가이드는 초안 «대상»이 아니라 «맥락»이다.
    // 대상 목록(items)과 섞지 않고 이름 붙은 자리로 따로 넘긴다.
    const templateContext = {
      notes: entries
        .filter((e) => e.type === 'note' && (e.description || e.text))
        .map((e) => ({
          itemId: e.templateItemId,
          title: e.text ?? null,
          body: e.description || e.text,
        })),
      itemGuides: targets
        .filter((f) => f.templateItemId && f.description)
        .map((f) => ({ itemId: f.templateItemId, guide: f.description })),
    };
    setDraftError(null);
    setDraftBusy(where);
    try {
      const drafted = await onAiDraft(items, templateContext);
      // 만드는 동안 직접 쓴 칸은 덮지 않는다. 미리 보고 [사용]하는 화면은 칸을 바꾸지 않으므로 그대로 받는다.
      const landed = draftNeedsApply
        ? drafted
        : drafted.filter((d) => fields[d.index] && !stateRef.current[fields[d.index].key].textAnswer.trim());
      setDraftRevisions((prev) => {
        const next = { ...prev };
        for (const d of landed) if (fields[d.index] && d.textAnswer?.trim()) next[fields[d.index].key] = (next[fields[d.index].key] ?? 0) + 1;
        return next;
      });
      // [PW-3224] 항목별 단추는 그 칸에서 알린다 — 누른 자리가 아래쪽이면 맨 위 띠는 화면 밖이다.
      if (only) {
        const empty = !drafted.find((d) => d.index === fields.indexOf(only))?.textAnswer?.trim();
        setDraftEmpty((prev) => ({ ...prev, [only.key]: empty }));
      }
      // 근거가 없어 빈 초안으로 돌아온 항목이 있으면 직접 쓰라고 알린다(spec §10). [PW-3224] 항목별 단추는 위 칸 안내가
      // 말하므로 맨 위 띠를 켜지도 끄지도 않는다 — 같은 말 두 번(구성원 정책 PW-2654)·동료 화면에 셀프 문장이 뜨던 것.
      if (!only) setDraftShort(
        items.some(
          (it) => !drafted.find((d) => d.index === it.index)?.textAnswer?.trim(),
        ),
      );
      if (!only) setDraftDoneAll(true);
      setDraftSources((prev) => {
        const next = { ...prev };
        for (const d of landed) {
          const f = fields[d.index];
          if (f && d.textAnswer?.trim()) next[f.key] = Array.isArray(d.sources) ? d.sources : [];
        }
        return next;
      });
      if (draftNeedsApply) {
        setPendingDraft((prev) => {
          const next = { ...prev };
          for (const d of drafted) {
            const f = fields[d.index];
            if (f && d.textAnswer?.trim()) next[f.key] = d.textAnswer;
          }
          return next;
        });
        return;
      }
      setState((prev) => {
        const next = { ...prev };
        for (const d of landed) {
          const f = fields[d.index];
          // 빈 초안은 덮어쓰지 않는다(근거가 없어 못 쓴 항목).
          if (f && d.textAnswer?.trim()) {
            // §8.3 — 도착한 초안은 미확인(노랑). 원문을 남겨 «AI 수정됨»을 가를 수 있게 한다.
            next[f.key] = {
              ...next[f.key],
              textAnswer: d.textAnswer,
              aiDraft: d.textAnswer,
              isConfirmed: false,
            };
          }
        }
        return next;
      });
    } catch (e) {
      if (!isNotifiedFailure(e)) setDraftError(where);
    } finally {
      setDraftBusy(null);
    }
  };

  // TC-063/134: 제출 시 미입력 항목 자동 스크롤·빨강 강조(훅은 위에서 선언).
  // 척도는 점수(사유 필수면 사유까지), 서술은 글. 체크 항목은 비어도 제출된다(서버 판정과 같다).
  const isIncomplete = (f) => {
    if (f.type === 'rating')
      return (
        state[f.key].score == null ||
        (f.requiresRationale && !state[f.key].rationale.trim())
      );
    if (f.type === 'checkbox') return false;
    return !state[f.key].textAnswer.trim();
  };
  // [PW-2067] 작성 진행 «n/m»·남은 칸은 체크 항목도 센다 — 하나 이상 골라야 «작성»(커트 2026-10-20).
  // 단 비운 체크는 제출을 막지 않는다(위 isIncomplete) — 동료 «함께 일하고 싶다»처럼 안 고른 것이
  // «아니오»인 항목이 있어서다(커트 2026-10-20, PW-2067 결정 가). 선택지 없는 옛 항목은 점수 칸 1/0 이다.
  const isUnanswered = (f) => {
    if (f.type !== 'checkbox') return isIncomplete(f);
    return filledOptions(f).length > 0
      ? selectedOptions(state[f.key]).length === 0
      : state[f.key].score !== 1;
  };
  const missingFields = fields.filter(isUnanswered);
  const filled = fields.length - missingFields.length;
  // 머리·오른쪽 칸의 «n/m» — countOptional=false 면 선택 문항을 셈에서 뺀다(원본 peer-review 0/7)
  const countedFields = countOptional ? fields : fields.filter((f) => f.required);
  const countedFilled = countedFields.filter((f) => !isUnanswered(f)).length;
  const hasBlocking = fields.some(isIncomplete);
  const isAiPending = (f) => aiStateOf(f)?.tone === 'unconfirmed';
  const hasAiPending = fields.some(isAiPending);
  // [PW-2082] §4.8b 「미작성 항목 보기」가 도는 칸 — 빈 칸, 없으면 확인하지 않은 AI 초안 칸.
  const navFields = missingFields.length ? missingFields : fields.filter(isAiPending);
  // [PW-1464] §4.4a — 활동 데이터가 하나도 없으면 전체·항목별 AI 초안 단추를 끈다.
  const aiOff = aiDraftDisabledReason || (selfReview && noActivityData ? L.actNoData : null);
  // [PW-1464] §4.8a 서술 칸 입력 상태 — 아무것도 안 쓴 처음(회색) / 다른 칸을 쓴 뒤 남은 칸(주황) / 쓴 칸(흰색).
  // [PW-1889] 칸 바탕이 회색이 되어 쓴 칸의 흰색은 is-filled 로 칠한다.
  const anyAnswered = fields.some(
    (f) => state[f.key].textAnswer.trim() || state[f.key].score != null,
  );
  const inputStateClass = (f) => {
    if (!selfReview || readOnly) return '';
    if (state[f.key].textAnswer.trim()) return ' is-filled';
    return anyAnswered ? ' is-pending' : ' is-blank';
  };
  /**
   * [PW-2082] §4.8b — 그 칸을 화면 가운데로 옮기고 포커스를 준다. 서술은 입력칸, 점수를 안 고른
   * 척도는 첫 점수 버튼, 사유만 빈 척도는 사유 칸, 체크는 첫 선택지.
   */
  const jumpToField = (f) => {
    const el = fieldRefs.current[f.key];
    if (!el) return;
    navCursor.current = f.key;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    let target = null;
    if (f.type === 'rating') {
      target = state[f.key].score == null
        ? el.querySelector('.evm-score-btns button:not(:disabled)')
        : el.querySelector('textarea:not(:disabled)');
    } else if (f.type === 'checkbox') {
      target = el.querySelector('input:not(:disabled)');
    } else {
      target = el.querySelector('textarea:not(:disabled)');
    }
    (target || el.querySelector('button, textarea, input'))?.focus({ preventScroll: true });
  };
  // 누를 때마다 지난번 칸의 «다음» 칸으로, 끝에서는 처음으로.
  const jumpToNextMissing = () => {
    if (!navFields.length) return;
    const at = navFields.findIndex((f) => f.key === navCursor.current);
    jumpToField(navFields[(at + 1) % navFields.length]);
  };
  const handleSubmitClick = () => {
    // (pivit-work PW-3954) 달성률 확인 창에서 낸 제출을 기다리는 중이면 그 약속을 돌려준다 — [제출](Button)이 끝날 때까지 잠겨 두 번 나가지 않는다.
    if (confirmSubmitRef.current) return confirmSubmitRef.current;
    // 빈 칸이 먼저다 — 다 채운 뒤에야 노란 칸(PW-1614)으로 안내한다.
    const inc = fields.find(isIncomplete) || fields.find(isAiPending);
    if (inc) {
      setTriedSubmit(true);
      jumpToField(inc);
      return;
    }
    // [PW-1464] §4.2.1 — 달성률을 안 넣은 KR 이 있으면 묻고, 확인하면 그대로 제출한다(막지 않는다).
    if (selfReview && krUnfilledCount > 0) {
      setKrAsk(true);
      return undefined;
    }
    return submitNow();
  };
  // [PW-967·PW-1007] 제출 약속을 돌려주면 [제출](공용 `Button`)이 끝날 때까지 스스로 잠근다 —
  // 결과를 안 기다려 두 번 누르면 두 번 나갔다. 실패하면 풀려 다시 누를 수 있다(알림은 화면이 띄운다).
  // [PW-2082] §4.8b — 서버가 빈 칸으로 거절하면(화면 판정과 어긋남) 제출 시도 뒤 모양(빨강)을 그린다.
  // (pivit-work PW-4205) KR 이 있으면 화면의 «본인 평가»와 메모를 둘째 인자로 함께 넘긴다 — [제출하기]·확인 창 두 길 모두.
  const submitNow = () => {
    if (!onSubmit) return undefined;
    const sent = krList.length > 0 ? [toItems(), krInputsOf(krList, krState)] : [toItems()];
    const send = () => onSubmit(...sent);
    const saving = krSaveRef.current;
    return Promise.resolve(saving ? saving.then(send, send) : send()).catch((err) => {
      // 앱이 이미 알린 실패(이용 정지 등)는 빈 칸 탓이 아니다 — 빨강을 칠하지 않는다(PW-2907).
      if (!isNotifiedFailure(err)) setTriedSubmit(true);
      throw err;
    });
  };

  // [PW-1464] §4.2 셀프 리뷰 활동 요약(1:1 · 받은 피드백 · 스니핏 · OKR 과 KR 달성률 입력).
  // [PW-2064] 2단이면 왼쪽 근거 패널에, 아니면 종전처럼 폼 위에 놓인다.
  // [pivit-work PW-4245] 마감이 지난 셀프 리뷰도 KR 줄은 글자로만 보인다(구성원 정책 §4.2.1 · W5)
  const krTextOnly = viewOnly || (selfReview && closed && !submitted);
  const krShown = (kr) => (viewOnly ? kr : krState[kr.id]) ?? {};
  const hasPct = (v) => v != null && v !== '';
  const krBlock =
    krList.length > 0 ? (
      <div className="evm-activity-block evm-kr" data-testid="evm-kr">
        <div className="evm-kr-head">
          <div className="evm-activity-block-title">
            {!pds && <TargetIcon size={14} />}
            <span>{krTextOnly ? L.actOkrTitle : L.actKrTitle}</span>
          </div>
          {/* 시안 17978:82968 은 머리 오른쪽 안내가 없고, 안내는 아래 [본인 평가 저장] 줄 왼쪽에 선다(labels.actKrNote) */}
          {!pds && !krTextOnly && <div className="evm-kr-hint">{L.actKrHint}</div>}
        </div>
        <div className="evm-kr-rows">
          {krList.map((kr, idx) => (
            <div className="evm-kr-row" key={kr.id} data-testid={`evm-kr-row-${kr.id}`}>
              <span className="evm-kr-idx">KR{idx + 1}</span>
              <span className="evm-kr-title">{kr.title}</span>
              {kr.progress != null && (
                <span className="evm-kr-pct-sign evm-kr-progress" data-testid={`evm-kr-progress-${kr.id}`}>
                  {L.actKrProgress} {kr.progress}%
                </span>
              )}
{krTextOnly ? (
                <>
                  <span className="evm-kr-pct evm-kr-pct-text" data-testid={`evm-kr-pct-${kr.id}`}>
                    {L.actKrSelf} {hasPct(krShown(kr).percent) ? `${krShown(kr).percent}%` : L.actKrSelfMissing}
                  </span>
                  {krShown(kr).note?.trim() && (
                    <p className="evm-kr-memo-text" data-testid={`evm-kr-memo-${kr.id}`}>{krShown(kr).note}</p>
                  )}
                </>
              ) : (
                <>
                <label className="evm-kr-pct">
                  <span className="evm-kr-pct-sign">{L.actKrSelf}</span>
                  <input
                    type="number"
                    aria-label={`KR${idx + 1} ${L.actKrSelf} (%)`}
                    min={0}
                    max={100}
                    className="evm-kr-input"
                    value={krState[kr.id]?.percent ?? ''}
                    disabled={readOnly}
                    onChange={(e) => {
                      setKrSaved(false);
                      setKrField(kr.id, { percent: e.target.value });
                    }}
                    onBlur={(e) => {
                      const v = e.target.value === '' ? '' : String(clampPct(e.target.value));
                      setKrField(kr.id, { percent: v });
                    }}
                    data-testid={`evm-kr-pct-${kr.id}`}
                  />
                  <span className="evm-kr-pct-sign">%</span>
                </label>
                <input
                  type="text"
                  className="evm-kr-memo"
                  maxLength={200}
                  placeholder={L.actKrMemoPlaceholder}
                  value={krState[kr.id]?.note ?? ''}
                  disabled={readOnly}
                  onChange={(e) => {
                    setKrSaved(false);
                    setKrField(kr.id, { note: e.target.value });
                  }}
                  data-testid={`evm-kr-memo-${kr.id}`}
                />
                </>
              )}
            </div>
          ))}
        </div>
        {!selfReview && krUnfilledCount > 0 && (
          <div
            className="evm-kr-warn"
            data-testid="evm-kr-unfilled-warn"
          >
            <AlertIcon size={14} />
            <span>{fill(L.actKrUnfilledWarn, { count: krUnfilledCount })}</span>
          </div>
        )}
        {!krTextOnly && (
        <div className="evm-kr-actions">
          {pds && L.actKrNote && <span className="evm-kr-note">{L.actKrNote}</span>}
          {krSaved && (
            <span className="evm-kr-saved" data-testid="evm-kr-saved">
              <CheckCircleIcon size={13} />
              <span>{L.actKrSaved}</span>
            </span>
          )}
          <button
            type="button"
            /* PW-1004 — 「임시저장」과 같은 흰 보조 버튼. 꽉 찬 색은 「제출하기」 하나만 쓴다. */
            className="evc-btn is-ghost evm-kr-save"
            disabled={krBusy || readOnly}
            onClick={handleKrSave}
            data-testid="evm-kr-save"
          >
            {L.actKrSave}
          </button>
        </div>
        )}
      </div>
    ) : null;
  const activityNode =
    showsWriting &&
    (selfReview ? activitySummary != null : activitySummary || krList.length > 0)
      ? (() => {
        const failed = activityFailed || {};
        const allBlocks = activitySummary
          ? [
              { key: 'oneOnOne', icon: <UsersIcon size={14} />, label: L.actOneOnOne, items: activitySummary.oneOnOne, emptyText: L.actOneOnOneEmpty, notes: activitySummary.oneOnOneNotes || [] },
              { key: 'feedback', icon: <ChatIcon size={14} />, label: L.actFeedback, items: activitySummary.receivedFeedback, emptyText: L.actFeedbackEmpty },
              { key: 'snippets', icon: <NoteIcon size={14} />, label: L.actSnippets, items: activitySummary.snippets, emptyText: L.actSnippetsEmpty },
            ]
          : [];
        // [PW-1464] 셀프 리뷰는 칸을 늘 그리고 비면 «없다»를, 못 불러왔으면 그 사실을 말한다(§4.2).
        const blocks = selfReview
          ? allBlocks.map((b) => ({
              ...b,
              items: Array.isArray(b.items) ? b.items : [],
              emptyText: failed[b.key] ? L.actLoadFailed : b.emptyText,
            }))
          : allBlocks.filter((b) => Array.isArray(b.items) && b.items.length > 0);
        const deliverablesBlock = selfReview ? (
          <EvalDeliverablesEvidence deliverables={deliverables} variant={pds ? 'member-pds' : 'member'} L={L} />
        ) : null;
        if (blocks.length === 0 && krList.length === 0) return null;
        return (
            <section className="evm-activity" data-testid="evm-activity">
              {selfReview && L.actPeriodLine ? (
                /* PW-2654 — 셀프 리뷰는 머리에 기간만. 설명은 «근거 · 내 활동» 옆 ⓘ 에 있다. */
                <div className="evm-activity-head">
                  <div className="evm-activity-period" data-testid="evm-activity-period">{L.actPeriodLine}</div>
                  {/* [2026-12-09 원본 self-review.html] 기간 아래 안내 한 줄 — 라벨이 비면(기본) 없다 */}
                  {L.actPeriodSub && <div className="evm-activity-sub evm-activity-period-sub">{L.actPeriodSub}</div>}
                </div>
              ) : (
                <div className="evm-activity-head">
                  <div className="evm-activity-title">{L.actTitle}</div>
                  <div className="evm-activity-sub">{L.actSub}</div>
                </div>
              )}
              <div className="evm-activity-grid">
                {blocks.map((b) =>
                  pds ? (
                    /* 시안 17978:82968 — 제목(Text sm/Bold)이 상자 밖 위, 상자 안은 글머리표 목록 */
                    <div className="evm-activity-group" key={b.key} data-testid={`evm-activity-${b.key}`}>
                      <div className="evm-activity-group-title">{b.label}</div>
                      <div className="evm-activity-block">
                        {b.items.length > 0 ? (
                          <ul className="evm-activity-list">
                            {b.items.map((item, i) => (
                              <li key={i}>{item}</li>
                            ))}
                          </ul>
                        ) : b.notes?.length > 0 ? null : (
                          <div className="evm-activity-item is-empty" data-testid={`evm-activity-${b.key}-empty`}>
                            {b.emptyText}
                          </div>
                        )}
                        {/* 요약이 없거나 아직 볼 수 없는 회차 — «없음»과 갈라 옅은 글씨로 (pivit-work PW-4231) */}
                        {b.notes?.map((note) => (
                          <p className="evlr-ev-muted" key={note} data-testid={`evm-activity-${b.key}-note`}>{note}</p>
                        ))}
                      </div>
                    </div>
                  ) : (
                  <div className="evm-activity-block" key={b.key} data-testid={`evm-activity-${b.key}`}>
                    <div className="evm-activity-block-title">{b.icon}<span>{b.label}</span></div>
                    {b.items.map((item, i) => (
                      <div className="evm-activity-item" key={i}>· {item}</div>
                    ))}
                    {b.notes?.map((note) => (
                      <p className="evlr-ev-muted" key={note} data-testid={`evm-activity-${b.key}-note`}>{note}</p>
                    ))}
                    {b.items.length === 0 && !b.notes?.length && (
                      <div className="evm-activity-item is-empty" data-testid={`evm-activity-${b.key}-empty`}>
                        {b.emptyText}
                      </div>
                    )}
                  </div>
                  ),
                )}
                {selfReview && krList.length === 0 && (
                  <div className="evm-activity-block" data-testid="evm-activity-okr">
                    <div className="evm-activity-block-title"><TargetIcon size={14} /><span>{L.actOkrTitle}</span></div>
                    <div className="evm-activity-item is-empty" data-testid="evm-activity-okr-empty">
                      {failed.okr ? L.actLoadFailed : L.actOkrEmpty}
                    </div>
                  </div>
                )}
                {/* KR 달성률 상자 — krPlacement="first-item" 이면 근거 칸이 아니라 첫 구획 첫 문항 아래에 그린다 */}
                {krPlacement !== 'first-item' && krBlock}
                {/* [PW-4001] 결과물 — OKR 달성 현황 바로 아래. 이웃 블록처럼 활동 요약이 있을 때 · 제출 전에만 */}
                {deliverablesBlock}
              </div>
              {/* PW-2654 — 셀프 리뷰는 맨 위 «데이터가 부족하여…» 줄 하나가 말하고, 기간 안내는 제목 옆 ⓘ 로 갔다. */}
              {!selfReview && L.actPeriodNote && (
                <div className="evm-activity-note" data-testid="evm-activity-period-note">
                  {L.actPeriodNote}
                </div>
              )}
            </section>
        );
      })()
      : null;
  // [PW-2064] member policy §4.11 ② — 셀프는 2단, 동료는 셀프 참조(셀프 공개)가 있을 때만 2단, 상향은 1단.
  // [PW-3739] 동료는 «함께한 업무»(evidenceExtra)가 있으면 셀프 공개와 관계없이 2단.
  // [PW-3739] 근거 칸 맨 위 «리뷰 대상 카드»(evidenceTop) → 셀프 리뷰 참조 → 함께한 업무 (§4.11 ② · §5.5-A «자리»).
  const evidenceNode =
    selfReference || activityNode || evidenceExtra ? (
      <>
        {evidenceTop}
        {selfReference && <SelfReferencePanel reference={selfReference} L={L} />}
        {activityNode}
        {evidenceExtra}
      </>
    ) : null;
  const twoPane = !!evidenceNode && (selfReview || !!selfReference || !!evidenceExtra);
  const evidenceTitle = selfReference || evidenceExtra ? L.evidencePeerTitle : L.evidenceSelfTitle;
  // 근거 칸을 창 왼쪽 칸으로 뺀 모양(evidencePlacement="side") — 문항지는 1단 720 그대로
  const sideEvidence = evidencePlacement === 'side' && selfReview && twoPane && rail == null && !!onClose;
  const paneLayout = twoPane && !sideEvidence;
  const evidenceHeading = evidenceTitle ? (
    <h3 className="evm-evidence-title">
      {evidenceTitle}
      {!selfReference && selfReview && (
        <EvalHintTip text={joinTip(L.evidenceSelfTip, L.actPeriodNote)} testId="evx-field-info" />
      )}
    </h3>
  ) : null;

  // 섹션(section) 별 그룹핑 — 등장 순서 유지.
  const sections = [];
  // 설명 항목은 «놓인 자리»가 기능의 핵심이라 그룹핑에는 함께 넣는다(맨 앞·사이·맨 뒤).
  entries.forEach((f) => {
    let g = sections.find((s) => s.title === f.section);
    if (!g) {
      g = { title: f.section, fields: [] };
      sections.push(g);
    }
    g.fields.push(f);
  });

  // [PW-2064] 입력 영역 — 작성 진행 · 구분선 · AI 초안 · 항목 · 하단 제출 바. 2단이면 오른쪽 칸이다.
  const formBody = (
    <>
      {/* [2026-12-09 원본 peer-review.html] 문항지 맨 위 참고 안내 한 줄(면 없이) — 라벨이 비면(기본) 없다 */}
      {pageMode && L.pageNotice && (
        <p className="evm-page-notice" data-testid="evm-page-notice">
          <InfoIcon size={18} />
          <span>{L.pageNotice}</span>
        </p>
      )}
      {formTopSlot}
      {progressChips && showsWriting && fields.length > 0 && (
        <ReviewProgress
          fields={fields}
          isUnanswered={isUnanswered}
          isIncomplete={isIncomplete}
          tried={triedSubmit}
          onJump={jumpToField}
          L={L}
        />
      )}

        {/* [PW-1464] §4.2.0 참고 영역과 작성 영역의 경계 */}
        {selfReview && !submitted && !viewOnly && L.writeDivider && (
          <div className="evc-list">
            <div className="evm-write-divider" data-testid="evm-write-divider">
              <span>{L.writeDivider}</span>
            </div>
          </div>
        )}

        {/* [PW-1464] §4.3 AI 초안 카드 — 전체 생성 단추가 하단 바에서 여기로 온다. */}
        {selfReview && onAiDraft && !readOnly && (
          <div className="evc-list">
            <section className="evc-card evm-ai-card" data-testid="evm-ai-card">
              <div>
                {/* PW-2654 — 설명과 지금 못 만드는 이유는 제목 옆 ⓘ. 오른쪽에 이유 문장을 따로 두지 않는다. */}
                <div className="evm-ai-card-title" data-testid="evm-ai-card-title">
                  {pds ? <AiMark size={14} /> : <SparkleIcon size={15} />}
                  <span>{aiSummary ? L.aiSummaryTitle : fill(L.aiCardTitle, { period: aiPeriod || L.aiCardNoPeriod })}</span>
                  {/* 시안 17978:82968 은 제목 옆 ⓘ 가 없다 — 못 만드는 이유는 버튼 툴팁이 말한다 */}
                  {!pds && <EvalHintTip text={joinTip(L.aiCardSub, aiOff)} testId="evx-field-info" />}
                </div>
              </div>
              <div className="evc-card-buttons" data-testid="evm-ai-draft">
                {pds ? (
                  /* 시안 17978:82968 — 보라→분홍 그라데이션 면 · 흰 아이콘 20 · Text sm/Semibold */
                  <Tooltip content={aiOff ? joinTip(L.aiCardSub, aiOff) : null}>
                    <button
                      type="button"
                      className="evm-ai-cta"
                      disabled={!!draftBusy || emptyTextFields.length === 0 || !!aiOff}
                      onClick={() => handleAiDraft()}
                    >
                      <AiMark size={20} color="var(--colors-text-textPrimaryOnBrand)" />
                      <span>{draftBusy === 'all' ? L.aiDrafting : draftDoneAll ? L.aiDraftDone : L.aiDraft}</span>
                    </button>
                  </Tooltip>
                ) : (
                /* PW-2654 — 디자이너 1on1 «AI 생성» 버튼(MemberAiButton) 그대로. */
                <MemberAiButton
                  label={draftBusy === 'all' ? L.aiDrafting : draftDoneAll ? L.aiDraftDone : L.aiDraft}
                  pending={draftBusy === 'all'}
                  disabled={!!draftBusy || emptyTextFields.length === 0 || !!aiOff}
                  onClick={() => handleAiDraft()}
                />
                )}
              </div>
              {/* [2026-12-09 원본 self-review.html] AI 가 분석한 활동 카드 넷(OKR · 스니핏 · 피드백 · 1on1) — aiSummary 를 넘길 때만 */}
              {aiSummary && (
                <div className="evm-ai-summary" data-testid="evm-ai-summary">
                  {aiSummary.basis && <p className="evm-ai-summary-basis">{aiSummary.basis}</p>}
                  <div className="evm-ai-summary-grid">
                    {(aiSummary.cards || []).map((c) => (
                      <div className="evm-ai-summary-card" key={c.title}>
                        <p className="evm-ai-summary-title">{c.title}</p>
                        <ul>
                          {(c.items || []).map((it) => (
                            <li key={it}>{it}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </section>
          </div>
        )}

        <div className="evc-list">
          {sections.map((sec) => (
            <section
              className={`evc-card evm-section-card${pageMode && sec.fields.every((f) => f.detached) ? ' is-detached' : ''}`}
              key={sec.title}
              data-testid={`evm-section-${sec.title}`}
            >
              {!(pageMode && sec.fields.every((f) => f.detached)) && (
                <h3 className="evc-card-name evm-section-title">{sec.title}</h3>
              )}
              {L.sectionSub?.[sec.title] && (
                <p className="evm-section-sub" data-testid={`evm-section-sub-${sec.title}`}>
                  {L.sectionSub[sec.title]}
                </p>
              )}
              {/* [PW-1464] §4.0 역량 섹션 머리 — 관리자가 정한 역량 항목을 참고할 수 있다는 표시 */}
              {selfReview && L.competencyRefBadge && sec.fields.some((f) => categoryKind(f.category) === 'competency') && (
                <p className="evm-competency-ref" data-testid="evm-competency-ref">
                  <NoteIcon size={13} />
                  <span>{L.competencyRefBadge}</span>
                </p>
              )}
              {sec.fields.map((f) =>
                /* [PW-602 ④] 설명 항목 — 입력 위젯도 번호도 없이 «글»로만 그린다. */
                f.type === 'note' ? (
                  <EvalNoteBlock key={f.key} item={f} testId={`evm-note-${f.key}`} />
                ) : (
                <div
                  className="evm-field"
                  key={f.key}
                  ref={(el) => {
                    fieldRefs.current[f.key] = el;
                  }}
                >
                  {/* 원본 upward-review.html · self-review.html — 구획에 문항이 하나여도 문항 글이 구획 제목과 다르면 질문을 적는다 */}
                  {(sec.fields.length > 1 || f.description || (f.templateItemId && f.label !== sec.title)) && (
                    <span className="evc-field-label">
                      {pageMode && f.detached && <LockGlyph size={16} className="evm-detached-lock" aria-hidden />}
                      {f.label}
                      {pageMode && f.detached && !f.required && <span className="evm-rail-opt">{L.railOptional}</span>}
                      {f.required && (
                        <span className="evm-required" aria-hidden>
                          {' *'}
                        </span>
                      )}
                      {/* [PW-602 ③] 표시 방식 셋을 실제로 따른다 — 「표시 안 함」이면 아무것도,
                          「툴팁」이면 ⓘ 말풍선, 「항목 아래 상시」면 아래 블록으로. */}
                      {(f.descriptionDisplay || 'tooltip') === 'tooltip' && (
                        <EvalHintTip text={f.description} testId="evx-field-info" />
                      )}
                    </span>
                  )}
                  {/* 공개 범위 안내는 문항 바로 아래 — 쓰기 전에 읽는다(원본 peer-review.html · upward-review.html `.field__hint`) */}
                  {showVisibility && (
                    <FieldVisibility
                      visibleToRoles={f.visibleToRoles}
                      labels={L}
                      note={f.visibilityNote}
                    />
                  )}
                  {/* [PW-3752 · member §4.12] 셀프 항목 — 켜진 공개 대상만 «이 항목의 답은 …도 볼 수 있습니다.»
                      둘 다 꺼졌으면 줄을 두지 않는다(«아무에게도 공개되지 않습니다»라고 쓰지 않는다). */}
                  {selfReview && !showVisibility && selfVisibleText(f.selfVisibleTo, L) && (
                    <FieldVisibility
                      labels={L}
                      note={{ text: selfVisibleText(f.selfVisibleTo, L), toEvaluatee: true }}
                    />
                  )}
                  {f.description && (f.descriptionDisplay || 'tooltip') === 'inline' && (
                    <EvalMarkdownLite
                      text={f.description}
                      className="evc-md evm-field-guide"
                      testId={`evm-guide-${f.key}`}
                    />
                  )}
                  {f.type === 'rating' ? (
                    <>
                      <div className="evm-score-row">
                        {L.scoreLabel && <span className="evc-field-label">{L.scoreLabel}</span>}
                        <div
                          className={`evm-score-btns${triedSubmit && state[f.key].score == null ? ' is-invalid' : ''}`}
                        >
                          {f.scaleAnchorMin && (
                            <span className="evm-score-anchor">{f.scaleAnchorMin}</span>
                          )}
                          {Array.from({ length: scaleMaxOf(f) }, (_, i) => i + 1).map((n) => (
                            <button
                              type="button"
                              key={n}
                              className={`mgr-ts-score evm-score-btn${state[f.key].score === n ? ' is-on' : ''}`}
                              disabled={readOnly}
                              onClick={() =>
                                // [PW-1464] §4.5 셀프 리뷰는 같은 점수를 다시 누르면 선택을 푼다.
                                setField(f.key, {
                                  score: selfReview && state[f.key].score === n ? null : n,
                                })
                              }
                              data-testid={`evm-score-${f.key}-${n}`}
                            >
                              {n}
                            </button>
                          ))}
                          {f.scaleAnchorMax && (
                            <span className="evm-score-anchor">{f.scaleAnchorMax}</span>
                          )}
                          <span className="evm-score-of">/ {scaleMaxOf(f)}</span>
                        </div>
                      </div>
                      {/* PW-118 사유 서술칸은 척도 항목의 일부다(spec-eval-cycle §4.2.2 B6/D4 —
                          "점수 셀렉터 + 바로 아래 사유 서술 입력칸"). requiresRationale 은
                          칸의 유무가 아니라 제출 게이팅·미입력 강조만 정한다.
                          [2026-12-09 원본 self-review.html] 항목이 `rationale: false` 를 들고 오고 근거가 필수도 아니면 칸을 뺀다(데모). */}
                      {(f.rationale !== false || f.requiresRationale) && (
                      <textarea
                        className={`evm-textarea${triedSubmit && f.requiresRationale && !state[f.key].rationale.trim() ? ' is-invalid' : ''}${isPolishUsed(f, 'rationale') ? ' is-ai-confirmed' : ''}`}
                        rows={2}
                        value={state[f.key].rationale}
                        placeholder={
                          f.requiresRationale
                            ? L.rationalePlaceholder
                            : L.rationaleOptionalPlaceholder
                        }
                        disabled={readOnly}
                        onChange={(e) => setField(f.key, { rationale: e.target.value })}
                        data-testid={`evm-rationale-${f.key}`}
                      />
                      )}
                      {renderPolish(f, 'rationale')}
                      {triedSubmit && f.requiresRationale && !state[f.key].rationale.trim() && (
                        <p className="evm-field-error" data-testid={`evm-rationale-error-${f.key}`}>
                          {L.rationaleRequired}
                        </p>
                      )}
                    </>
                  ) : f.type === 'checkbox' ? (
                    /* PW-433 ③ 제목 + 선택지 2층. 선택지를 정한 적 없는 구 항목은
                       제목 1개짜리 단일 체크로 폴백한다(마이그레이션이 값을 지어내지 않는다). */
                    filledOptions(f).length > 0 ? (
                      <div className="evm-options" data-testid={`evm-options-${f.key}`}>
                        {filledOptions(f).map((o) => (
                          <OptionChoice
                            key={o.id}
                            multiple={!!f.allowMultiple}
                            label={o.label}
                            name={`evm-opt-${f.key}`}
                            checked={selectedOptions(state[f.key]).includes(o.id)}
                            disabled={readOnly}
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
                            data-testid={`evm-option-${f.key}-${o.id}`}
                          />
                        ))}
                      </div>
                    ) : (
                      <Checkbox
                        className="evl-promo-row"
                        inputClassName="dp-check-input"
                        checked={state[f.key].score === 1}
                        disabled={readOnly}
                        onChange={(e) => setField(f.key, { score: e.target.checked ? 1 : 0 })}
                        data-testid={`evm-check-${f.key}`}
                        label={<span>{f.label}</span>}
                      />
                    )
                  ) : (
                    <>
                      <textarea
                        className={`evm-textarea${triedSubmit && (isIncomplete(f) || isAiPending(f)) ? ' is-invalid' : ''}${aiStateOf(f) ? ` is-ai-${aiStateOf(f).tone}` : isPolishUsed(f, 'textAnswer') ? ' is-ai-confirmed' : ''}${inputStateClass(f)}`}
                        rows={4}
                        value={state[f.key].textAnswer}
                        placeholder={f.placeholder}
                        disabled={readOnly}
                        onChange={(e) => setField(f.key, { textAnswer: e.target.value })}
                        data-testid={`evm-text-${f.key}`}
                      />
                      {/* [2026-12-09 원본 peer-review.html] 문항 아래 피평가자 셀프 참조 — 작성 참고용 */}
                      {f.selfReference && (
                        <aside className="evm-item-ref" data-testid={`evm-item-ref-${f.key}`}>
                          {f.selfReference.title && <p className="evm-item-ref-src">{f.selfReference.title}</p>}
                          {f.selfReference.label && <p className="evm-item-ref-label">{f.selfReference.label}</p>}
                          <p className="evm-item-ref-text">{f.selfReference.text}</p>
                        </aside>
                      )}
                      {/* [2026-12-09 원본] 서버가 초안을 미리 만들어 둔 문항 — 단추 대신 «준비됨 · 근거 · [초안 보기]» 줄 */}
                      {onAiDraft && !readOnly && f.aiReady && !aiDraftUnavailable && !state[f.key].textAnswer.trim() && !pendingDraft[f.key] && (
                        pds ? (
                          /* 시안 17978:82968 — 입력칸 바로 아래 [초안 보기] 그라데이션 작은 버튼, 그 아래 «준비됨 + 근거 딱지» 줄 */
                          <>
                            <button
                              type="button"
                              className="evm-ai-cta is-sm"
                              disabled={!!draftBusy || !!aiOff}
                              onClick={() => handleAiDraft(f)}
                              data-testid={`evm-ai-ready-view-${f.key}`}
                            >
                              <AiMark size={14} color="var(--colors-text-textPrimaryOnBrand)" />
                              <span>{draftBusy === f.key ? L.aiDrafting : L.aiReadyView}</span>
                            </button>
                            <span className="evm-ai-ready is-pds" data-testid={`evm-ai-ready-${f.key}`}>
                              <AiMark size={14} />
                              <span className="evm-ai-ready-title">{L.aiReadyTitle}</span>
                              {(f.aiReady.sources || []).map((src) => (
                                <StatusBadge tone="ai" className="ai-badge is-outline" key={src}>
                                  {src}
                                </StatusBadge>
                              ))}
                            </span>
                          </>
                        ) : (
                        <span className="evm-ai-ready" data-testid={`evm-ai-ready-${f.key}`}>
                          <span className="evm-ai-ready-title">{L.aiReadyTitle}</span>
                          {/* aiReady.badges — 근거를 공용 AI 딱지로(원본 self/upward). 기본은 글자만(원본 peer) */}
                          {(f.aiReady.sources || []).map((src) =>
                            f.aiReady.badges ? (
                              <StatusBadge tone="ai" className="ai-badge" key={src}>
                                {src}
                              </StatusBadge>
                            ) : (
                              <span className="evm-ai-ready-src" key={src}>
                                {src}
                              </span>
                            ),
                          )}
                          <Button
                            variant="secondary"
                            size="sm"
                            className="evm-ai-ready-view"
                            pending={draftBusy === f.key}
                            disabled={!!draftBusy || !!aiOff}
                            onClick={() => handleAiDraft(f)}
                            data-testid={`evm-ai-ready-view-${f.key}`}
                          >
                            {L.aiReadyView}
                          </Button>
                        </span>
                        )
                      )}
                      {/* [PW-1460] 항목별 AI 초안 — 빈 칸에만. 이미 쓴 칸은 덮어쓰지 않는다. */}
                      {onAiDraft && !readOnly && f.aiDraftEnabled !== false && aiDraftUnavailable && !state[f.key].textAnswer.trim() && (
                        <p className="evm-ai-draft-unavailable" data-testid={`evm-ai-draft-unavailable-${f.key}`}>
                          {aiDraftUnavailable}
                        </p>
                      )}
                      {onAiDraft && !readOnly && f.aiDraftEnabled !== false && !aiDraftUnavailable && draftEmpty[f.key] && !state[f.key].textAnswer.trim() && !pendingDraft[f.key] && (
                        <p className="evm-ai-draft-unavailable" data-testid={`evm-ai-draft-empty-${f.key}`}>
                          {L.aiDraftItemEmpty}
                        </p>
                      )}
                      {onAiDraft && !readOnly && f.aiDraftEnabled !== false && !f.aiReady && !aiDraftUnavailable && !draftEmpty[f.key] && !state[f.key].textAnswer.trim() && !pendingDraft[f.key] && (
                        <span className="evm-ai-item-draft" data-testid={`evm-ai-draft-item-${f.key}`}>
                          <MemberAiButton
                            label={draftBusy === f.key ? L.aiDrafting : L.aiDraftItem}
                            pending={draftBusy === f.key}
                            disabled={!!draftBusy || !!aiOff}
                            onClick={() => handleAiDraft(f)}
                          />
                        </span>
                      )}
                      {draftError === f.key && (
                        <p className="evm-field-error" data-testid={`evm-ai-draft-error-${f.key}`}>
                          {L.aiDraftError}
                          <button
                            type="button"
                            className="evm-ai-draft-retry"
                            disabled={!!draftBusy}
                            onClick={() => handleAiDraft(f)}
                            data-testid={`evm-ai-draft-retry-${f.key}`}
                          >
                            {L.aiDraftRetry}
                          </button>
                        </p>
                      )}
                      {pendingDraft[f.key] && !readOnly && (
                        <div className="evm-ai-draft-pending" data-testid={`evm-ai-pending-${f.key}`}>
                          <span className="evm-ai-draft-badge">{L.aiDraftUnconfirmed}</span>
                          <p className="evm-ai-draft-pending-text">{pendingDraft[f.key]}</p>
                          <AiDraftSources sources={draftSources[f.key]} L={L} testId={`evm-ai-sources-${f.key}`} />
                          <div className="evm-ai-draft-bar is-unconfirmed">
                            <button
                              type="button"
                              className="evm-ai-draft-confirm"
                              onClick={() => {
                                aiLifecycle.adopt(f.key, pendingDraft[f.key]);
                                // [PW-2131] 쓴 초안도 AI 원문을 남겨야 «검토 체크» 전 제출이 막힌다.
                                setField(f.key, {
                                  textAnswer: pendingDraft[f.key],
                                  aiDraft: pendingDraft[f.key],
                                  isConfirmed: false,
                                });
                                dropPendingDraft(f.key);
                              }}
                              data-testid={`evm-ai-use-${f.key}`}
                            >
                              {L.aiDraftUse}
                            </button>
                            <button
                              type="button"
                              className="evm-ai-draft-confirm"
                              onClick={() => dropPendingDraft(f.key)}
                              data-testid={`evm-ai-fold-${f.key}`}
                            >
                              {L.aiDraftFold}
                            </button>
                          </div>
                        </div>
                      )}
                      {aiStateOf(f) && (
                        <div
                          className={`evm-ai-draft-bar is-${aiStateOf(f).tone}${aiDraftReviewCheckbox ? ' evm-ai-review-bar' : ''}`}
                          data-testid={`evm-ai-state-${f.key}`}
                          data-state={aiStateOf(f).tone}
                        >
                          <span className="evm-ai-draft-badge">{aiStateOf(f).label}</span>
                          {aiDraftReviewCheckbox ? (
                            <Checkbox
                              className="dp-check evm-ai-review-check"
                              inputClassName="dp-check-input"
                              label={L.aiDraftReviewCheck}
                              checked={!!state[f.key]?.isConfirmed}
                              disabled={readOnly}
                              onChange={(event) => setField(f.key, { isConfirmed: event.target.checked })}
                              data-testid={`evm-ai-confirm-${f.key}`}
                            />
                          ) : aiStateOf(f).tone === 'unconfirmed' && !readOnly && (
                            <button
                              type="button"
                              className="evm-ai-draft-confirm"
                              onClick={() => setField(f.key, { isConfirmed: true })}
                              data-testid={`evm-ai-confirm-${f.key}`}
                            >
                              {L.aiDraftConfirm}
                            </button>
                          )}
                          <AiDraftSources sources={draftSources[f.key]} L={L} testId={`evm-ai-sources-${f.key}`} />
                        </div>
                      )}
                      {renderPolish(f, 'textAnswer')}
                    </>
                  )}
                  {showVisibility && <FieldAuthorNote text={f.authorNote} />}
                  {/* [2026-12-09 원본 self-review.html] KR 달성률 상자가 What 구획 첫 문항 아래에 온다 */}
                  {krPlacement === 'first-item' && showsWriting && f.key === sections[0]?.fields[0]?.key && krBlock}
                </div>
                ),
              )}
            </section>
          ))}
        </div>

        {!submitted && aiError && (
          <div className="evc-list" data-testid="evm-ai-error">
            {/* [PW-3076 · P-9] 칸은 그대로 · [다시 시도] — 리더 코멘트 다듬기 실패 줄과 같은 틀. */}
            <LeaderCommentPolishResult
              polish={{ state: { status: 'error' }, run: handleAiPolish }}
              L={polishLabels}
              testId="evm-ai"
            />
          </div>
        )}

        {!submitted && draftError === 'all' && (
          <div className="evc-list">
            <p className="evx-notice is-error" data-testid="evm-ai-draft-error">
              {L.aiDraftError}
              <button
                type="button"
                className="evm-ai-draft-retry"
                disabled={!!draftBusy}
                onClick={() => handleAiDraft()}
                data-testid="evm-ai-draft-retry"
              >
                {L.aiDraftRetry}
              </button>
            </p>
          </div>
        )}

        {/* [PW-2209] 잠긴 뒤(마감·단계 넘김 안내 창, 취소 띠)에는 «잠시 후 다시 시도됩니다» 줄을 남기지 않는다 — 셀프 리뷰 줄과 같은 조건. */}
        {!readOnly && !selfReview && saveError && (
          <div className="evm-save-error" role="alert" data-testid="evm-save-error">
            {L.saveError}
          </div>
        )}
    </>
  );
  // [임시저장] — 제출 줄과 rail «작성 진행» 칸이 같이 쓴다.
  const saveNow = () =>
    Promise.resolve(onSave(toItems()))
      .then(() => {
        dirtyRef.current = false;
        setAutoSavedAt(new Date());
        setSaveError(false);
        // [PW-1966] 직접 누른 저장만 알린다 — 자동 저장(30초)마다 알리면 시끄럽다.
        onSaveSuccess?.();
      })
      .catch((e) => {
        // 앱이 이미 알린 실패(이용 정지 등)는 띠·저장 실패 알림을 겹쳐 띄우지 않는다(PW-2907).
        if (isNotifiedFailure(e)) return;
        setSaveError(true);
        onSaveError?.();
      });
  // [2026-12-09] 제출 줄 — 창이면 창 아래 고정 줄(ModalShell footer), 아니면 본문 아래에 떠 따라온다.
  // [pivit-work PW-3749] member §4.7 · §3.1.1-A «저장됨 HH:MM» — 24시간 두 자리(하향 큰 창 hhmm 과 같은 모양).
  // 브라우저 언어 시각(「오후 03:12」·「03:12 PM」)을 쓰지 않는다 (PW-793). 3초 뒤 사라지는 것은 위 타이머(§4.7).
  const autoSaveText = autoSaving
    ? L.autoSaving
    : autoSavedAt
      ? fill(L.autoSaved, {
          time: clockText(`${String(autoSavedAt.getHours()).padStart(2, '0')}:${String(autoSavedAt.getMinutes()).padStart(2, '0')}`),
        })
      : null;
  const submitBar = !readOnly ? (
          <div className={pds ? 'evm-submit-bar is-pds' : 'evm-submit-bar'}>
            {/* [PW-2082] §4.8b — 남은 칸 수(amber) · 제출을 막았으면 빨강 · 다 썼으면 초록.
                시안 17978:82968(pds)은 아래 줄에 버튼 둘만 둔다 — 남은 수는 머리 «n/m 항목 작성» 이 말하고,
                제출을 막았을 때의 경고만 남긴다. */}
            {(!pds || (triedSubmit && (hasBlocking || hasAiPending))) && (
            <span className="evm-progress">
              {triedSubmit && hasBlocking ? (
                <span className="evm-incomplete-warn" data-testid="evm-incomplete-warn">
                  {fill(L.missingCount, { count: missingFields.length })}
                </span>
              ) : triedSubmit && hasAiPending ? (
                <span className="evm-incomplete-warn" data-testid="evm-ai-pending-warn">
                  {L.aiDraftPendingCount
                    ? fill(L.aiDraftPendingCount, { count: fields.filter(isAiPending).length })
                    : L.aiDraftPendingWarn}
                </span>
              ) : missingFields.length ? (
                <span className="evm-remaining" data-testid="evm-remaining">
                  {fill(L.remaining, { count: missingFields.length })}
                </span>
              ) : (
                <span className="evm-all-done" data-testid="evm-all-done">
                  <CheckCircleIcon size={14} />
                  {L.allDone}
                </span>
              )}
              {navFields.length > 0 && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={jumpToNextMissing}
                  data-testid="evm-show-missing"
                >
                  {L.showMissing}
                </Button>
              )}
              {/* [2026-12-09 원본 self-review.html · upward-review.html] 상태 줄 아래 작은 안내 — 라벨이 비면(기본) 없다 */}
              {L.submitNote && !pds && (
                <span className="evm-submit-note" data-testid="evm-submit-note">
                  {L.submitNote}
                </span>
              )}
            </span>
            )}
            {/* 큰 창(onClose)이면 «저장됨»은 창 머리 줄(닫기 X 왼쪽)에 선다 — 아래 ModalShell topStatus */}
            {!onClose && autoSaveText && (
              <span className="evm-autosave" data-testid="evm-autosave">{autoSaveText}</span>
            )}
            <div className="evc-card-buttons">
              {onAiDraft && !selfReview && aiDraftDisabledReason && (
                <span className="evm-autosave" data-testid="evm-ai-draft-reason">
                  {aiDraftDisabledReason}
                </span>
              )}
              {onAiDraft && !selfReview && aiDraftAllButton && (
                <span data-testid="evm-ai-draft">
                  {/* PW-2654 — 셀프 리뷰 AI 상자와 같은 디자이너 AI 버튼(상향 리뷰 하단 줄). */}
                  <MemberAiButton
                    label={draftBusy === 'all' ? L.aiDrafting : L.aiDraft}
                    pending={draftBusy === 'all'}
                    disabled={!!draftBusy || emptyTextFields.length === 0 || !!aiDraftDisabledReason}
                    onClick={() => handleAiDraft()}
                  />
                </span>
              )}
              {onAiPolish && polishNoChange && (
                <span className="evm-autosave" data-testid="evm-ai-polish-nochange">
                  {L.aiPolishNoChange}
                </span>
              )}
              {onAiPolish && submitRow !== 'plain' && (
                <span data-testid="evm-ai-polish">
                  {/* [PW-3076 · member §4.3.3] 다듬을 글이 없으면 꺼지고 툴팁이 이유를 말한다. */}
                  <Tooltip content={polishTargets().length === 0 ? L.aiPolishEmptyHint : null}>
                    <MemberAiButton
                      label={aiBusy ? L.aiPolishing : L.aiPolish}
                      pending={aiBusy}
                      disabled={aiBusy || polishTargets().length === 0}
                      onClick={handleAiPolish}
                    />
                  </Tooltip>
                </span>
              )}
              {/* [pivit-work PW-2750] 저장 콜백이 없으면 [임시저장]을 그리지 않는다 — 제출한 동료 리뷰를 고칠
                  때는 임시저장이 없다(구성원 정책 §5.8-A). 지금 소비자는 모두 넘기므로 모양은 그대로다. */}
              {onSave && (
              <button
                type="button"
                className="evc-btn is-ghost"
                onClick={saveNow}
                data-testid="evm-save"
              >
                {L.save}
              </button>
              )}
              {/* submitRow="plain" — 원본 세 칸 줄의 가운데 «다듬기»(다듬을 글이 없으면 잠김) */}
              {onAiPolish && submitRow === 'plain' && !pds && (
                <Tooltip content={polishTargets().length === 0 ? L.aiPolishEmptyHint : null}>
                  <button
                    type="button"
                    className="evc-btn is-ghost"
                    disabled={aiBusy || polishTargets().length === 0}
                    onClick={handleAiPolish}
                    data-testid="evm-ai-polish"
                  >
                    {aiBusy ? L.aiPolishing : L.aiPolish}
                  </button>
                </Tooltip>
              )}
              <Button
                className="evc-btn is-primary"
                pending={confirmSending}
                onClick={handleSubmitClick}
                data-testid="evm-submit"
              >
                {L.submit}
              </Button>
            </div>
          </div>
  ) : null;

  // 원본 self-review.html `.sheet__progress` — 제목 오른쪽 «n/m 항목 작성» + 막대 (셈은 아래 제출 줄과 같다)
  const headProgress = !progressChips && showsWriting && countedFields.length > 0 ? (
    <div className="evm-head-progress" data-testid="evm-head-progress">
      <span>{fill(L.headProgress, { filled: countedFilled, total: countedFields.length })}</span>
      <span className="evm-head-progress-bar" aria-hidden>
        <span style={{ width: `${Math.round((countedFilled / countedFields.length) * 100)}%` }} />
      </span>
    </div>
  ) : null;
  // [2026-12-09 시안 PDS 17987:86879] 큰 창 + 왼쪽 칸(rail) — 제목 · 기간은 왼쪽 칸이 맡고, 문항지 머리는
  // «누구에 대해 쓰는지»(headerSlot) 줄 + 오른쪽 진행 막대만.
  const modalRail = rail != null && !!onClose;
  const sheetBody = (
    <div className={paneLayout ? 'evm-sheet-col is-2pane' : 'evm-sheet-col'}>
      {/* rail 모양(pageMode)은 머리 판을 바깥에 따로 그린다 */}
      {modalRail ? (
        <header className="evc-header evm-target-head" data-testid="evm-target-head">
          <div className="evm-target-head-who">{headerSlot}</div>
          {headProgress}
        </header>
      ) : !pageMode && (
      <header className="evc-header">
        <div>
          <h1 className={`evc-title${titleHelp ? ' tvh-title-row' : ''}`}>{L.title}{titleHelp}</h1>
          {cycle?.name && <p className="evc-summary">{cycle.name}</p>}
        </div>
        {headProgress}
      </header>
      )}

      {!pageMode && !modalRail && headerSlot}

      {/* [PW-1464] §4.7 셀프 리뷰의 임시저장 실패는 위쪽 빨간 띠로 알린다. */}
      {selfReview && !readOnly && saveError && (
        <div className="evc-list">
          <div className="evm-save-error" role="alert" data-testid="evm-save-error">
            {L.saveError}
          </div>
        </div>
      )}

      {/* TC-012 지난 사이클 본인 최종 등급 이력 — 읽기전용 참고(제출 후에도 노출). 이력 있을 때만 */}
      {!viewOnly && Array.isArray(evaluationHistory) && evaluationHistory.length > 0 && (
       <div className="evc-list">
        <section className="evm-history evm-history-card" data-testid="evm-history">
          <div className="evm-history-head">
            <div className="evm-history-title">
              <TrendIcon size={18} />
              <span>{L.historyTitle}</span>
            </div>
            <div className="evm-history-sub">{L.historySub}</div>
          </div>
          {/* [PW-2685] 최근 3개 + «외 N개». 펼치면 전부 보이고 세 줄 높이에서 스크롤, «접기»로 다시 접는다. */}
          <div
            className={`evm-history-rows${historyOpen ? ' is-open' : ''}`}
            data-testid="evm-history-rows"
          >
            {(historyOpen ? evaluationHistory : evaluationHistory.slice(0, HISTORY_VISIBLE)).map((h) => (
              <div
                className="evm-history-row"
                key={h.cycleId}
                data-testid={`evm-history-${h.cycleId}`}
              >
                <span className="evm-history-cycle">{h.cycleName}</span>
                {/* 등급은 좋고 나쁨의 색이 아니다(PW-2105) — 시안의 초록 «충족» 대신 회색 딱지. */}
                <StatusBadge className="evc-status-badge tone-neutral">{h.gradeLabel}</StatusBadge>
                {h.endDate && (
                  <span className="evm-history-date">
                    {ymText(String(h.endDate).slice(0, 7))}
                  </span>
                )}
              </div>
            ))}
            {evaluationHistory.length > HISTORY_VISIBLE && (
              <Button
                className="evm-history-more"
                aria-expanded={historyOpen}
                onClick={() => setHistoryOpen((v) => !v)}
                data-testid="evm-history-more"
              >
                {historyOpen
                  ? L.historyLess
                  : fill(L.historyMore, { count: evaluationHistory.length - HISTORY_VISIBLE })}
              </Button>
            )}
          </div>
        </section>
       </div>
      )}

      {/* §4.2 활동 요약 박스 — 작성 참고용(리뷰 기간 활동 집계). 데이터 있는 블록만 노출 */}
      {/* §4.2.1 KR 달성률 수기입력 — 참고 영역과 같은 박스에 full-width 로 노출 */}
      {/* 1단(상향 리뷰 등)은 근거를 문항 위에 둔다. 2단이면 아래 문항 옆 왼쪽 칸(PW-3739). */}
      {evidenceNode && !twoPane && (
        <div className="evc-list evm-evidence" data-testid="evm-evidence">
          {evidenceNode}
        </div>
      )}

      {/* [PW-1460] spec §10 — 이 기간 스니핏·OKR 이 비었거나 AI 가 일부 항목을 못 채웠다. */}
      {!submitted && !viewOnly && (dataShortage || draftShort) && (
        <div className="evc-list">
          <p className="evx-notice is-warn evm-band" data-testid="evm-data-shortage">
            <AlertIcon size={18} />
            <span>{L.dataShortage}</span>
          </p>
        </div>
      )}

      {submitted && !viewOnly && !doneSteps && (
        <div className="evc-list">
          <p className="evx-notice is-success" data-testid="evm-submitted">
            <CheckCircleIcon size={16} />
            <span>{L.submittedBanner}</span>
          </p>
        </div>
      )}

      {/* [PW-1464] §4.9 · §6.1 셀프 리뷰 제출 완료 화면 — 제출한 답은 아래에 읽기 전용으로 남는다.
          [PW-1520] §6 — 동료·상향 리뷰도 같은 완료 화면(제목·본문은 화면마다 labels 로). */}
      {showsDone && (() => {
        const next = doneSteps.find((st) => !st.done);
        return (
          <div className="evc-list">
            <section className="evc-card evm-done" data-testid="evm-done" ref={doneRef}>
              <div className="evm-done-icon"><CheckCircleIcon size={32} /></div>
              <h2 className="evm-done-title">{L.doneTitle}</h2>
              {/* [PW-2426] 본문이 비면(동료 리뷰가 남은 건수를 모를 때) 빈 줄을 그리지 않는다. */}
              {(next ? L.doneBodyNext : L.doneBody) && (
                <p className="evm-done-body">
                  {next ? fill(L.doneBodyNext, { next: next.label }) : L.doneBody}
                </p>
              )}
              {selfReview && closed && (
                <p className="evm-done-body" data-testid="evm-done-closed">{L.doneClosed}</p>
              )}
              {doneSteps.length > 0 && (
                <div className="evm-done-steps" data-testid="evm-done-steps">
                  <div className="evm-done-steps-title">{L.doneStepsTitle}</div>
                  {doneSteps.map((st, i) => (
                    <div
                      className={`evm-done-step${st.done ? ' is-done' : ''}`}
                      key={st.key}
                      data-testid={`evm-done-step-${st.key}`}
                      data-done={st.done ? 'true' : 'false'}
                    >
                      <span className="evm-done-step-mark">
                        {st.done ? <CheckCircleIcon size={14} /> : i + 1}
                      </span>
                      <span>{st.label}</span>
                    </div>
                  ))}
                </div>
              )}
              {doneRemaining && (
                <div className="evm-done-steps" data-testid="evm-done-remaining">
                  {doneRemaining.length > 0 ? (
                    <>
                      <div className="evm-done-steps-title">
                        {fill(L.doneRemainingTitle, { count: doneRemaining.length })}
                      </div>
                      {doneRemaining.map((r) => (
                        <div className="evm-done-step" key={r.id}>
                          <Button
                            className="evc-link-btn"
                            onClick={() => onOpenRemaining?.(r.id)}
                            data-testid={`evm-done-remaining-${r.id}`}
                          >
                            {r.name}
                          </Button>
                        </div>
                      ))}
                    </>
                  ) : (
                    <div className="evm-done-step is-done" data-testid="evm-done-all-peer">
                      <span className="evm-done-step-mark"><CheckCircleIcon size={14} /></span>
                      <span>{L.doneAllPeerDone}</span>
                    </div>
                  )}
                </div>
              )}
              {(onGoPeerReview || onGoMyEval || onEdit) && (
                <div className="evm-done-actions">
                  {onGoPeerReview && (
                    <Button className="evc-btn is-primary" onClick={onGoPeerReview} data-testid="evm-done-peer">
                      {L.donePeerReview}
                    </Button>
                  )}
                  {onGoMyEval && (
                    <Button className="evc-btn" onClick={onGoMyEval} data-testid="evm-done-my-eval">
                      {L.doneMyEval}
                    </Button>
                  )}
                  {onEdit && (
                    <Button className="evc-btn" onClick={onEdit} data-testid="evm-done-edit">
                      {L.doneEdit}
                    </Button>
                  )}
                </div>
              )}
            </section>
          </div>
        );
      })()}

      {cancelledNotice && (
        <div className="evc-list">
          <p className="evx-notice is-warn" data-testid="evm-cancelled" role="alert">
            <span>
              {cancelledNotice} {L.cancelledSub}
            </span>
          </p>
        </div>
      )}

      {closed && !submitted && !viewOnly && !cancelledNotice && (
        <div className="evc-list">
          <p className="evx-notice is-error evm-band" data-testid="evm-closed" ref={closedRef}>
            <InfoIcon size={18} />
            <span>{L.closedNotice}</span>
          </p>
        </div>
      )}

      {/* [PW-3739] member policy §4.11 ① · ② — 2단이면 왼쪽 근거 340 · 간격 20 · 오른쪽 문항(셀프 · 동료, 큰 창 안에서도 · §3.1.1-A).
          틀은 하향 리뷰의 .evl-2pane · .evl-evidence 그대로(§4.11 ① «하향 리뷰 실측»). 상향 리뷰 · 근거 없음은 1단 그대로. */}
      {paneLayout ? (
        <div className="evl-2pane evm-2pane" data-testid="evm-2pane">
          <aside ref={evidenceRef} className="evl-evidence evm-evidence" data-testid="evm-evidence">
            {evidenceHeading}
            {evidenceNode}
          </aside>
          <div className="evl-form">{formBody}</div>
        </div>
      ) : (
        formBody
      )}
    </div>
  );
  const krConfirm = krAsk && (
        <ConfirmModal
          title={L.krUnfilledConfirm}
          body={L.krUnfilledConfirmBody}
          confirmLabel={L.krUnfilledConfirmSubmit}
          cancelLabel={L.cancel}
          onCancel={() => setKrAsk(false)}
          onConfirm={() => {
            setKrAsk(false);
            // (pivit-work PW-3954) 제출이 거절되면 알림은 앱이, 빨강은 submitNow 가 이미 그렸다 — 버튼(Button)이 받아 주는
            // [제출]과 달리 이 확인 창은 약속을 받는 곳이 없어, 여기서 받지 않으면 처리 안 된 오류로 남았다.
            setConfirmSending(true);
            const pending = Promise.resolve(submitNow())
              .catch(() => {})
              .finally(() => {
                confirmSubmitRef.current = null;
                setConfirmSending(false);
              });
            confirmSubmitRef.current = pending;
          }}
          testId="evm-kr-unfilled-confirm"
        />
  );

  // [2026-12-09 원본 design-agent peer-review.html] 2열 본문 페이지 — 머리 판 · 왼쪽 문항지 · 오른쪽 칸(rail + 작성 진행)
  if (pageMode) {
    const filled = fields.filter((f) => !isUnanswered(f)).length;
    return (
      <div className="evc-root evm-root evm-page" data-testid="evm-page">
        <header className="evm-page-head">
          <div className="evm-page-head-row">
            <div className="evm-page-what">
              {/* 2026-12-09 사용자 결정 — 제목 왼쪽 ← 뒤로 아이콘 버튼은 모든 화면에서 두지 않는다(위 탭·세그먼트로 오간다) */}
              <div className="evm-page-titles">
                <h1 className="evm-page-title">{L.title}{titleHelp}</h1>
                {cycle?.name && <p className="evm-page-meta">{cycle.name}</p>}
              </div>
            </div>
            {headNote && (
              <p className="evm-page-anon" data-testid="evm-head-note">
                <EyeOffGlyph size={16} />
                <span>{headNote}</span>
              </p>
            )}
          </div>
          {headerSlot}
        </header>
        <div className="evm-page-body">
          <div className="evm-page-main">{sheetBody}</div>
          <aside className="evm-page-rail">
            {rail}
            {fields.length > 0 && (
              <section className="evm-rail-panel" data-testid="evm-rail-progress">
                <div className="evm-rail-head">
                  <h3 className="evm-rail-title">{L.progressTitle}</h3>
                  <span className="evm-rail-count">{fill(L.progressCount, { filled: countedFilled, total: countedFields.length })}</span>
                </div>
                <span className="evm-head-progress-bar" aria-hidden>
                  <span style={{ width: `${Math.round((countedFilled / Math.max(countedFields.length, 1)) * 100)}%` }} />
                </span>
                <ol className="evm-rail-toc">
                  {fields.map((f) => (
                    <li key={f.key}>
                      <button
                        type="button"
                        className={`evm-rail-toc-item${isUnanswered(f) ? '' : ' is-done'}`}
                        onClick={() => jumpToField(f)}
                        data-testid={`evm-rail-toc-${f.key}`}
                      >
                        <span className="evm-rail-toc-text">{f.label}</span>
                        {!f.required && <span className="evm-rail-opt">{L.railOptional}</span>}
                      </button>
                    </li>
                  ))}
                </ol>
                {!readOnly && (
                  <div className="evm-rail-submit">
                    <div className="evm-rail-status">
                      <span className={missingFields.length ? 'evm-rail-remaining' : 'evm-all-done'}>
                        {missingFields.length ? fill(L.remaining, { count: missingFields.length }) : L.allDone}
                      </span>
                      {navFields.length > 0 && (
                        <button type="button" className="evm-rail-missing" onClick={jumpToNextMissing}>
                          {L.showMissing}
                        </button>
                      )}
                    </div>
                    <div className="evm-rail-actions">
                      {onSave && (
                        <Button variant="secondary" onClick={saveNow} data-testid="evm-save">
                          {L.save}
                        </Button>
                      )}
                      <Button variant="primary" pending={confirmSending} onClick={handleSubmitClick} data-testid="evm-submit">
                        {L.submit}
                      </Button>
                    </div>
                    {L.submitNote && <p className="evm-rail-note">{L.submitNote}</p>}
                  </div>
                )}
              </section>
            )}
          </aside>
        </div>
        {krConfirm}
      </div>
    );
  }

  if (onClose) {
    return (
      <ModalShell
        ariaLabel={L.title}
        closeLabel={closeLabel}
        onClose={onClose}
        onOverlayClick={null}
        footer={submitBar}
        // [pivit-work PW-3749 · member §3.1.1-A «팝업 생김»] 머리 한 줄(닫기 X 와 같은 줄)에 저장 상태
        // 모양은 디자이너 «저장됨» 줄(평가 사이클 만들기 큰 창 .evc-wiz-draft-state — 13px · 체크 원 13)을 따른다
        topStatus={viewOnly ? cycle?.name : !readOnly && autoSaveText ? (
          <span data-testid="evm-autosave">{!autoSaving && <CheckCircleIcon size={13} />}{autoSaveText}</span>
        ) : null}
        topTitle={sheetTitle}
        className={pds ? 'evm-sheet-shell is-pds' : 'evm-sheet-shell'}
        bodyClassName="evm-root evm-sheet-scroll"
        testId="evm-sheet-modal"
      >
        {rail || sideEvidence ? (
          <div className={paneLayout ? 'evm-sheet-split is-2pane' : 'evm-sheet-split'} data-testid="evm-sheet-split">
            <aside className="evm-sheet-side">
              {sideEvidence ? (
                <div className="evm-side-evidence" data-testid="evm-evidence">
                  {evidenceHeading}
                  {evidenceNode}
                </div>
              ) : rail}
            </aside>
            <div className="evm-sheet">{sheetBody}</div>
          </div>
        ) : (
          <div className="evm-sheet">{sheetBody}</div>
        )}
        {krConfirm}
      </ModalShell>
    );
  }
  return (
    <div className="evc-root evm-root evm-sheet-root">
      <div className="evm-sheet">{sheetBody}</div>
      {submitBar}
      {krConfirm}
    </div>
  );
}

/** [PW-1920] 「+N」 없이 보이는 배지 수. */
const AI_SOURCES_VISIBLE = 3;
/** 창 안 묶음 순서와 이름표 키. `kind` 가 없는 옛 출처는 태그 글자(S·F·O·K)로 가른다. */
const AI_SOURCE_GROUPS = [
  { kind: 'snippet', prefix: 'S', labelKey: 'aiDraftSourceGroupSnippet' },
  { kind: 'feedback', prefix: 'F', labelKey: 'aiDraftSourceGroupFeedback' },
  { kind: 'oneOnOne', prefix: 'O', labelKey: 'aiDraftSourceGroupOneOnOne' },
  { kind: 'okr', prefix: 'K', labelKey: 'aiDraftSourceGroupOkr' },
];
const aiSourceKind = (src) =>
  src.kind ?? AI_SOURCE_GROUPS.find((g) => src.key?.startsWith(g.prefix))?.kind;

/**
 * [PW-1844] AI 초안 출처 배지 — spec-eval-cycle §4.3.2·§4.3.4, member policy §4.3.1 「📎 소스명」.
 * 누르면 원본(스니핏·원온원·피드백·OKR)을 새 탭으로 연다 — 쓰던 초안을 잃지 않게(§4.3.1 「모달 또는 새 탭」).
 * 출처가 없으면 아무것도 그리지 않는다.
 *
 * [PW-1920] 많으면 앞 3개(서버가 돌려준 순서)만 보이고 나머지는 「+N」으로 접는다. 「+N」은 출처 전부를
 * 종류별로 묶은 작은 창을 띄운다(커트가 고른 시안 — 창에는 앞 3개도 함께 든다). 창은 포털로 떠서 아래 항목을
 * 밀지 않고, 아래가 좁으면 위로 뒤집힌다(AnchoredLayer). 바깥 누르기·Esc 로 닫힌다.
 */
function AiDraftSources({ sources, L, testId }) {
  const [open, setOpen] = useState(false);
  const moreRef = useRef(null);
  const panelRef = useRef(null);
  useDismissLayer(() => setOpen(false), panelRef, moreRef, open);
  if (!sources || sources.length === 0) return null;
  const hidden = sources.length - AI_SOURCES_VISIBLE;
  const groups = AI_SOURCE_GROUPS.map((g) => ({
    ...g,
    items: sources.filter((src) => aiSourceKind(src) === g.kind),
  })).filter((g) => g.items.length > 0);
  return (
    <span className="evm-ai-sources" role="list" aria-label={L.aiDraftSources} data-testid={testId}>
      {sources.slice(0, AI_SOURCES_VISIBLE).map((src) => (
        <a
          key={src.key}
          role="listitem"
          className="evm-ai-source"
          href={src.href}
          target="_blank"
          rel="noopener noreferrer"
          title={src.title || src.label}
          data-testid="evm-ai-source"
        >
          <PaperclipIcon size={11} />
          {src.label}
        </a>
      ))}
      {hidden > 0 && (
        <button
          ref={moreRef}
          type="button"
          role="listitem"
          className="evm-ai-source"
          aria-haspopup="true"
          aria-expanded={open}
          aria-label={fill(L.aiDraftSourcesMore, { count: hidden })}
          onClick={() => setOpen((v) => !v)}
          data-testid="evm-ai-sources-more"
        >
          +{hidden}
        </button>
      )}
      {open && hidden > 0 && (
        <AnchoredLayer
          anchorRef={moreRef}
          panelRef={panelRef}
          width={340}
          maxHeight={320}
          className="evm-ai-sources-pop"
          role="group"
          aria-label={L.aiDraftSources}
          data-testid="evm-ai-sources-pop"
        >
          {groups.map((g) => (
            <div key={g.kind} data-testid={`evm-ai-sources-group-${g.kind}`}>
              <div className="evm-ai-sources-pop-head">
                {L[g.labelKey]} {g.items.length}
              </div>
              {g.items.map((src) => (
                <a
                  key={src.key}
                  className="evm-ai-sources-pop-item"
                  href={src.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={src.title || src.label}
                  data-testid="evm-ai-sources-pop-item"
                >
                  {src.preview ? (
                    <>
                      {src.meta && <span className="evm-ai-sources-pop-meta">{src.meta}</span>}
                      <span className="evm-ai-sources-pop-preview">{src.preview}</span>
                    </>
                  ) : (
                    <span className="evm-ai-sources-pop-preview">{src.label}</span>
                  )}
                </a>
              ))}
            </div>
          ))}
        </AnchoredLayer>
      )}
    </span>
  );
}
