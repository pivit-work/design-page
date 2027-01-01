import { useEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import DueBadge from '../shared/DueBadge.jsx';
import Icon from '../shared/Icon.jsx';
import { fill, hostOf, heldAtOf, ownerLabelOf } from './sessionHelpers.js';
import {
  doneBannerState,
  dominantSentiment,
  isDonePending,
  SENTIMENT_BADGE_TONE,
} from './doneViewHelpers.js';
import {
  Section,
  EvidenceToggle,
  EditableNotesCard,
  EditBadge,
  EditActions,
  DoneAgendaRow,
  transcriptAnchor,
  useTranscriptJump,
} from './OneOnOneMemberCanvas.jsx';
import { CloseGlyph } from '../shared/lineIcons.jsx';
import Spinner from '../shared/Spinner.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import TextInput from '../shared/TextInput.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import useFlashFocus from '../shared/useFlashFocus.js';

/**
 * 매니저 **DONE 단계** 뷰 (PW-430).
 *
 * 정본: `pivit-specs` `oneonone-spec.md` §4-4 · `screen-oneonone-session.policy.md` §6,
 * 시안 `1on1-manager-view.jsx` 의 `phase === "done"` 블록.
 *
 * ## 왜 별도 컴포넌트인가
 *
 * `StartOneOnOneView` 는 READY/LIVE 만 그린다. 그래서 소비처는 종료 뒤 갈 곳이 없어
 * **1on1 대시보드로 나가 버렸고**, 방금 만들어진 AI 요약을 매니저가 한 번도 못 보고
 * 회차가 끝났다. 정본은 이동을 말하지 않는다 — LIVE → DONE 은 `setPhase("done")`,
 * 즉 **같은 화면의 단계 전환**이다(policy §2.3).
 *
 * 지난 회차 회의록(`OneOnOneMemberMeetingsCanvas` record 뷰)과도 다르다. 그쪽은
 * **열람 전용**이라 액션아이템 체크·사전 메모·다음 예약을 대신하지 못한다. 공통 조각
 * (섹션 껍데기·매니저 피드백·근거 발췌·전문 딥링크)은 그 파일들에서 그대로 가져다 쓰고,
 * 여기서는 **매니저가 지금 입력하는 것들**만 새로 그린다.
 *
 * ## 값이 없는 섹션은 그리지 않는다
 *
 * 빈 카드는 「아직 안 나왔다」와 「나올 것이 없다」를 구분해 주지 못한다(PW-370 의
 * `RecurringPatterns` 가 같은 규칙으로 산다). 예외는 **매니저가 지금 입력할 수 있는**
 * 섹션 — 액션아이템·사전 메모·다음 예약 — 이다. 그쪽은 비어 있어도 입력 자리가 있어야
 * 한다.
 *
 * ## 호스트가 소유하는 것
 *
 * i18n 라벨(`labels`) · 날짜 포맷(사용자 시간대) · 아바타 · 서버 호출 전부.
 * 캔버스는 계산하지도 저장하지도 않는다 — 받은 값을 그리고 콜백을 부른다.
 *
 * ## 피드백 공개는 이 화면이 유일한 자리다 (PW-432)
 *
 * 기획서 §6.4.2 는 이 자리에 「공개」 버튼을 둔다. PW-430 은 되돌리는 경로가 제품에
 * 없어서 배지만 남겼는데(PW-274 가 그 쌍을 만들었다가 자리 판단 때문에 되돌리기까지
 * 함께 걷어냈다), PW-432 가 되돌리기를 되살리면서 컨트롤을 붙였다.
 *
 * 컨트롤은 `share` prop 을 받았을 때만 그린다 — 안 넘기면 지금까지처럼 배지만 나온다.
 * 공개를 다루는 자리를 여기 하나로 둔다. 대시보드 팀원 카드·별도 관리 모달로 갈라지면
 * 어느 쪽이 정답인지 사라진다(PW-274 가 그렇게 되돌려졌다).
 *
 * ## 모양 (Figma 16954:15096 「원온원 매니저」 DONE)
 *
 * 720px 흰 카드 하나에 위에서부터 — 제목 「1on1 • 날짜」와 팀원 줄 · 「AI 미팅 요약」
 * 그라데이션 카드(녹음 재생기 · 요약 · 주요 결정사항 · 재점검 필요 · 반복 패턴 감지) ·
 * 「OKR 자가 평가」 · 「역량 평가 비교」 · 「매니저 피드백 - 공유 관리」 · 「Recognition &
 * 피드백」(액션 아이템 · 다음 원온원 사전 메모) · 푸터 버튼 둘(다음 원온원 예약 · Slack 알림).
 * 섹션 사이는 48px. 시안에 없는 카드(대화 분위기 · 아젠다 · 매니저 메모 · 스크립트
 * 미리보기)는 값이 있을 때만 예전 카드 모양 그대로 그 사이에 선다.
 */

const DEFAULT_ICONS = {
  back: '/icons-solid/arrow-left.svg',
  agenda: '/icons-solid/list.svg',
  clock: '/icons-solid/clock.svg',
  ai: '/icons-solid/ai-chat-01.svg',
  check: '/icons-solid/check-circle.svg',
  alert: '/icons-solid/alert-triangle.svg',
  info: '/icons-solid/info-circle.svg',
  pattern: '/icons-solid/refresh-ccw-01.svg',
  health: '/icons-solid/activity-heart.svg',
  actions: '/icons-solid/check-square.svg',
  feedback: '/icons-solid/message-heart-circle.svg',
  evidence: '/icons-solid/search-md.svg',
  transcript: '/icons-solid/message-text-square-02.svg',
  memo: '/icons-solid/file-06.svg',
  calendar: '/icons-solid/calendar.svg',
  slack: '/icons-solid/message-chat-circle.svg',
  chevron: '/icons-solid/chevron-down.svg',
  arrow: '/icons-solid/arrow-right.svg',
};

const DEFAULT_LABELS = {
  title: '{name}님과의 1on1',
  titleNoName: '1on1',
  /* 시안(17556:24906)의 제목 — 날짜가 있으면 이것, 없으면 `title` 로 떨어진다. */
  headTitle: '1on1  •  {date}',
  statusDone: '완료',
  back: '1on1 대시보드',

  /* ── AI 분석 상태 배너 (policy §6.1) ── */
  bannerTranscribing: 'AI가 녹음을 분석하고 있습니다… (약 1~3분)',
  bannerSummarizing: '미팅 요약을 만들고 있습니다…',
  bannerReady: 'AI 분석 완료: 미팅 요약 및 액션아이템이 생성되었습니다.',
  bannerFailed: '녹음을 처리하지 못했습니다.',
  bannerSummaryFailed: '미팅 요약을 만들지 못했습니다.',
  bannerRetry: '다시 시도',
  bannerRetrying: '다시 시도하는 중…',
  bannerLater: '나중에 처리',
  bannerRetryError: '다시 시도하지 못했습니다.',
  /** 녹음이 없는 회차 — 오지 않을 전사를 기다리게 하지 않는다. */
  /* 녹음은 받아썼는데 유효 발화가 0건인 회차 (PW-627 · policy §6.1 · §11.7.4).
     「분석하지 않았다」로 쓰지 않는다 — 보냈고 분석도 돌았으며 결과가 빈 것이다. */
  bannerSkipped: '이 녹음에서 대화 내용이 확인되지 않았습니다.',
  bannerSkippedSummary: '대화 내용을 직접 입력하면 그 글로 AI 미팅 요약을 만듭니다.',
  /* 🔴 매니저가 대화 내용을 손으로 적어 저장한 뒤에는 **윗줄이 거짓이 된다** (PW-812).
     「직접 입력하면 만듭니다」가 이미 끝난 일이 되고, 요약이 그 글로 만들어졌기
     때문이다. 첫 문장(녹음에 말소리가 없었다)은 그대로 참이라 두고, 요약의 출처를
     말하는 뒷문장만 바꾼다 — 화면이 거짓말하지 않는 것이 이 배너가 생긴 이유다
     (policy §11.7.4 「「안 했다」로 적으면 화면이 거짓말한다」). */
  bannerSkippedManualSummary: '요약은 직접 입력한 대화 내용으로 만들어졌습니다.',
  /* 회색 배너의 매니저 액션 둘 (PW-812 · policy §11.7.4). 「다시 시도」는 여기 없다 —
     같은 파일은 같은 판정을 낸다. 기획 시안 `1on1-app.jsx` 의 `skipped` 블록 문구 그대로. */
  bannerReplay: '녹음 다시 듣기',
  bannerManualEntry: '직접 입력',
  bannerManualView: '적은 내용 보기',

  /* ── 대화 내용 직접 입력 (PW-812 · policy §11.7.4) ──
     기획 시안 `1on1-app.jsx` 의 `full_fail` 수동 입력 블록을 옮긴 것이다. 새 문구를
     지어내지 않았다 — 제목·표시·적는 칸 안내가 모두 그 블록에 있던 것이다. */
  manualEntryTitle: '회의 내용 직접 입력',
  manualEntryBadge: '수동 입력 모드',
  manualEntryPlaceholder:
    '이번 1on1 회의의 주요 내용, 결정사항, 액션아이템을 직접 입력해주세요...',
  manualEntryCancel: '돌아가기',
  manualEntrySave: '완료',
  manualEntrySaving: '저장하는 중…',
  manualEntryError: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',

  /* ── AI 미팅 요약 (§4-4) ── */
  summaryTitle: 'AI 미팅 요약',
  summaryAiTag: 'AI 생성',
  summaryPending: '요약이 만들어지면 여기에 표시됩니다',
  summaryCollapse: '접기',
  summaryExpand: '펼치기',
  decisions: '주요 결정사항',
  followUps: '재점검 필요',
  figures: '말한 숫자',
  patterns: '반복 패턴 감지',
  patternsDesc: '여러 회차에 걸쳐 되풀이되는 것만 모았습니다',

  /* ── OKR 자가 평가 (Figma 16954:15167) ── */
  okrSelfTitle: 'OKR 자가 평가',
  okrActual: '실제',
  okrSelf: '자가 평가',
  okrDiscussed: '미팅 중 논의됨',
  okrGapHigh: '갭 {gap}%p: 자가 평가가 높음',
  okrGapLow: '갭 {gap}%p: 자가 평가가 낮음',

  /* ── 역량 평가 비교 (Figma 16954:15284) ── */
  capTitle: '역량 평가 비교',
  capMemberSelf: '멤버 자가',
  capReadyManager: '준비 때 매니저',
  capDoneFinal: '완료 후 매니저',
  capDelta: '변화',
  capHint: '준비 때 매니저 점수에서 완료 후 바뀐 만큼이 표시됩니다.',
  capHintEditable: '준비 때 매니저 점수에서 완료 후 바뀐 만큼이 표시됩니다. 클릭해서 수정 가능합니다.',
  capAiDraft: 'AI 초안: 반드시 검토 후 확정해주세요. 미확정 내용은 1on1 완료 후 피드백에 반영되지 않습니다.',

  /* ── 대화 분위기 ── */
  sentimentTitle: '대화 분위기',
  sentimentPositive: '긍정',
  sentimentNeutral: '중립',
  sentimentNegative: '부정',
  sentimentTags: '뉘앙스 태그',

  /* ── 대화 원문 화자 고치기 · 요약 다시 만들기 (PW-1486 · 1on1-stt-spec §3) ── */
  speakerToggleHint: '눌러서 매니저/멤버를 바꿉니다',
  speakerToggleAria: '화자 {speaker}: 눌러서 바꾸기',
  speakerToggleConflict: '대화 원문이 그 사이 바뀌었습니다. 새로고침 후 다시 시도해 주세요.',
  speakerToggleFailed: '화자를 바꾸지 못했습니다. 다시 시도해 주세요.',
  staleSummaryNotice: '대화 원문의 화자를 고쳤습니다. AI 요약에는 아직 반영되지 않았습니다.',
  staleSummaryRegenerating: '고친 대화 원문으로 AI 요약을 다시 만들고 있습니다.',
  staleSummaryRegenerate: 'AI 요약 재생성',
  staleSummaryError: '요약을 다시 만들지 못했습니다.',

  /* ── 끝난 뒤 30일 편집 (PW-1046 · 기획 §12 · 커트 2026-09-25) ── */
  agendaTitle: '논의 아젠다',
  agendaEmpty: '아젠다가 없습니다',
  agendaAddPlaceholder: '논의 주제 추가 (Enter)',
  agendaAdd: '추가',
  agendaRemove: '삭제',
  managerNotesTitle: '매니저 메모',
  managerNotesPlaceholder: '미팅 중 적어 둔 메모',
  notesEmpty: '적어 둔 메모가 없습니다',
  edit: '편집',
  editCancel: '취소',
  editSaving: '저장하는 중…',
  save: '저장',
  editSaveError: '저장하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  editUntil: '{date}까지 고칠 수 있습니다',
  feedbackEditedAfterShare: '공개 후 수정됨',

  /* ── 매니저 피드백 ── */
  managerFeedback: '매니저 피드백',
  /* 시안(16954:15207)의 묶음 이름표 — 피드백 세 항목과 공개 버튼이 이 아래에 선다. */
  feedbackSection: '매니저 피드백 - 공유 관리',
  feedbackStrengths: '관찰한 강점',
  feedbackSbi: '개선 피드백(SBI)',
  feedbackSupport: '지원 계획',
  /* SBI 항목 아래 붙는 세 딱지 (16954:15254) */
  sbiSituation: 'Situation',
  sbiBehavior: 'Behavior',
  sbiImpact: 'Impact',
  shareOn: '멤버에게 공개됨',
  shareOff: '비공개',
  /* 회의 후 AI 초안 확정 (PW-1551 · oneonone-spec §8-2) — 공개하면 확정한 항목만 간다. */
  feedbackUnconfirmed: 'AI 미확정',
  feedbackConfirmed: '확정',
  feedbackConfirm: '확정',
  feedbackConfirmBusy: '확정하는 중…',
  feedbackConfirmFailed: '확정하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  shareNeedsConfirm: '확정한 항목이 있어야 공개할 수 있습니다',
  shareUnconfirmedNotice: '확정하지 않은 {count}개 항목은 공개되지 않습니다.',

  /* ── 공개 컨트롤 (PW-432 · policy §6.4.2) ── */
  shareCta: '{name}님에게 피드백 공개',
  shareCtaNoName: '팀원에게 피드백 공개',
  shareConfirmTitle: '피드백을 {name} 님에게 공개하시겠습니까?',
  shareConfirmTitleNoName: '피드백을 팀원에게 공개하시겠습니까?',
  /* 🔴 기획서 원문은 «공개 후에는 취소할 수 없습니다» 지만, 되돌리기가 생긴 뒤로는
     사실이 아니다. 문구를 되돌릴 수 있다는 사실에 맞춘다 (PW-432). */
  shareConfirmNotice:
    '피드백 본문과 근거 발췌를 볼 수 있게 됩니다. 나중에 공개를 취소할 수 있습니다.',
  shareConfirm: '공개',
  /* oneonone-spec §9-B-5 (PW-81) — 기본 꺼짐. 켜면 팀원이 그 회차 대화 원문 전체와 녹음을 본다 (PW-1462). */
  shareTranscript: '대화 원문(STT 스크립트)도 함께 공개',
  shareCancel: '취소',
  shareBusy: '공개하는 중…',
  shareDone: '피드백이 팀원에게 공개되었습니다',
  unshareCta: '공개 취소',
  unshareBusy: '되돌리는 중…',
  shareFailed: '공개하지 못했습니다. 잠시 후 다시 시도해 주세요.',
  unshareFailed: '공개를 되돌리지 못했습니다. 잠시 후 다시 시도해 주세요.',
  evidenceToggle: '근거 발췌 {count}',
  evidenceCaption: '이 피드백의 근거가 된 대화 발췌입니다',
  evidenceMemberHidden: '멤버 비공개',
  evidenceEdited: '본문을 수정했습니다. 발췌는 원본 대화 기준입니다',
  evidenceLoading: '근거 발췌 불러오는 중…',
  evidenceError: '근거를 불러올 수 없습니다.',
  evidenceRetry: '다시 시도',
  evidenceSpeakerManager: '{name} 매니저',
  evidenceSpeakerMe: '멤버',
  evidenceJump: '전문에서 보기',
  evidenceJumpMissing: '해당 구간을 찾을 수 없습니다',

  /* ── Recognition & 피드백 묶음 (Figma 16954:15356) — 액션 아이템 · 다음 원온원 사전 메모 ── */
  recognitionSection: 'Recognition & 피드백',

  /* ── 액션아이템 (policy §6.3) ── */
  actionItems: '액션 아이템',
  actionCount: '{done} / {total} 완료',
  actionEmpty: '아직 액션아이템이 없습니다',
  actionAddPlaceholder: '+ 액션 아이템 추가 (Enter)',
  actionAdd: '추가',
  /* AI 가 뽑은 항목에 붙는 보라 딱지 (16954:16061) */
  actionAi: 'AI',
  actionAdding: '추가하는 중…',
  actionAddError: '액션아이템을 추가하지 못했습니다.',
  actionToggleError: '액션아이템 상태를 저장하지 못했습니다.',
  roleManager: '매니저',
  roleMember: '멤버',

  /* ── STT 스크립트 미리보기 ── */
  transcriptTitle: '스크립트 미리보기',
  transcriptEmpty: '이 회차에는 대화 기록이 없습니다',
  /* 갈린 회차의 기준점 (PW-556 R6). 인자는 «초»다 — 분 환산은 소비처가 한다. */
  transcriptOffsetNotice: (sec) =>
    `이 전문은 미팅 시작 후 ${Math.ceil(sec / 60)}분부터 기록됐습니다.`,

  /* ── 다음 1on1 (policy §6.6) ── */
  nextMemoTitle: '다음 1on1 사전 메모',
  nextMemoPlaceholder: '다음 1on1 때 꼭 확인할 것들을 메모하세요.',
  nextMemoSaving: '저장 중…',
  nextMemoSaved: '저장됨',
  nextMemoError: '사전 메모를 저장하지 못했습니다.',
  bookNext: '다음 1on1 예약하기',
  bookNextDone: '다음 1on1 예약 완료',
  bookNextSeparate: '다음 1on1 따로 잡기',

  /* ── 액션아이템 Slack 알림 (oneonone-spec §4-4 「다음 단계」) ── */
  notifySlack: 'Slack 알림 발송',
  notifySlackBusy: '보내는 중…',
  notifySlackDone: 'Slack 알림 발송 완료',
  // 🔴 «보냈다» 로 초록으로 바꾸지 않는 세 경우. 왜 못 보냈는지를 갈라 말하지 않으면
  // 매니저는 자기가 뭘 해야 하는지 알 수 없다 — 회사가 연동해야 하는 문제인지,
  // 그 팀원의 계정 문제인지, 그냥 다시 눌러 보면 되는 문제인지가 전부 다르다.
  notifySlackNoIntegration: '회사 Slack 이 연결돼 있지 않아 보내지 못했습니다.',
  notifySlackUnmatched: '팀원의 Slack 계정을 찾지 못해 보내지 못했습니다.',
  notifySlackFailed: 'Slack 으로 보내지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
  notifySlackEmpty: '보낼 액션아이템이 없습니다.',
};

const mergeLabels = (base, extra) => ({ ...base, ...(extra || {}) });

/** Slack 발송 실패 사유 → 라벨 키. 모르는 사유는 일반 실패 문구로 떨어진다. */
const SLACK_ERROR_LABEL = {
  no_integration: 'notifySlackNoIntegration',
  unmatched: 'notifySlackUnmatched',
  failed: 'notifySlackFailed',
  empty: 'notifySlackEmpty',
};

/** 값이 하나라도 있는가 — 빈 섹션을 그리지 않기 위한 판정. */
const has = (v) => Array.isArray(v) && v.length > 0;

/**
 * 대화 내용을 손으로 적는 칸 (PW-812 · policy §11.7.4).
 *
 * 기획 시안(`1on1-app.jsx`)의 `full_fail` 수동 입력 블록을 그대로 옮겼다 — 제목 ·
 * 「수동 입력 모드」 표시 · 적는 칸 · 「돌아가기」와 「완료」. **시안에 없는 모양을
 * 새로 만들지 않았다.**
 *
 * 🔴 배너 «옆»이 아니라 배너가 있던 **그 자리**에 그린다. 기획서가 「그 자리에서
 * 바뀐다 · 새 화면으로 보내지 않는다」로 정했고, 둘을 함께 띄우면 「대화 내용이
 * 없습니다」와 적는 칸이 같은 화면에서 서로를 설명하지 않은 채 나란히 선다.
 *
 * 적은 것이 없으면 「완료」를 잠근다. 저장 중에도 잠근다 — 두 번 눌러 같은 글이 두 번
 * 저장되면 요약 생성도 두 번 돈다(AI 비용이 두 번 나간다).
 *
 * `entry.readOnly` 면 적어 둔 글을 보여 주기만 한다 — 칸은 고칠 수 없고 「완료」가 없다.
 * 끝난 지 30일이 지난 회차가 이렇다(PW-2287 · 다른 칸의 [편집]이 사라지는 것과 같은 기간).
 */
function ManualEntryPanel({ L, entry }) {
  const text = entry.value ?? '';
  const empty = !text.trim();
  const saving = !!entry.saving;
  const readOnly = !!entry.readOnly;
  return (
    <div className="ono-done-manual" data-testid="ono-done-manual">
      <div className="ono-done-manual-head">
        <span className="ono-done-manual-title">{L.manualEntryTitle}</span>
        <StatusBadge className="ono-done-manual-badge">{L.manualEntryBadge}</StatusBadge>
      </div>
      <textarea
        className="ono-start-textarea"
        rows={6}
        value={text}
        onChange={(e) => entry.onChange?.(e.target.value)}
        placeholder={L.manualEntryPlaceholder}
        readOnly={readOnly}
        disabled={saving}
        aria-label={L.manualEntryTitle}
        data-testid="ono-done-manual-input"
      />
      {entry.error && (
        <span className="ono-done-banner-error" role="alert" data-testid="ono-done-manual-error">
          {L.manualEntryError}
        </span>
      )}
      <div className="ono-done-manual-actions">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="ono-done-banner-btn"
          onClick={entry.onClose}
          disabled={saving}
          data-testid="ono-done-manual-cancel"
        >
          {L.manualEntryCancel}
        </Button>
        {!readOnly && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            className="ono-done-action-add-btn"
            onClick={entry.onSave}
            disabled={empty || saving}
            data-testid="ono-done-manual-save"
          >
            {saving ? L.manualEntrySaving : L.manualEntrySave}
          </Button>
        )}
      </div>
    </div>
  );
}

// 빨간 띠와, [나중에 처리]로 띠를 닫은 뒤의 요약 자리가 함께 쓴다 (pivit-work PW-4231).
function RetryButton({ binding, L, className, testid, onClick = binding.onRetry }) {
  return (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      className={className}
      onClick={onClick}
      // 읽기 전용 회차(§21.7)는 호스트가 `disabled` 로 흐리게 잠근다 (PW-3780).
      disabled={binding.retrying || binding.disabled}
      data-testid={testid}
    >
      {binding.retrying ? <span className="dp-busy-inline"><Spinner size={12} />{L.bannerRetrying}</span> : L.bannerRetry}
    </Button>
  );
}

function AnalysisBanner({ state, L, icons, baseUrl, retry, summaryRetry, replay, manualEntry, onLater }) {
  if (state === 'ready') {
    return (
      <div className="ono-done-banner is-ok" data-testid="ono-done-banner" data-state={state}>
        <Icon src={icons.check} size={16} color="currentColor" baseUrl={baseUrl} />
        <span>{L.bannerReady}</span>
      </div>
    );
  }
  // `failed-summarized` — 메모로 만든 요약은 왔지만 대화는 받아쓰지 못했다 (PW-2630). 같은 띠다.
  // AI 횟수 소진으로 요약을 건너뛴 회차 — 실패가 아니라 결제 안내 몫이다. 띠는 그리지 않고,
  // 호스트가 준 안내가 요약 카드의 요약 자리에 들어간다 (policy §7.6 · tier-gating §6.6 «오류가 아니다» · PW-3780).
  if (state === 'summary-skipped') return null;
  if (state === 'failed' || state === 'failed-summarized' || state === 'summary-failed') {
    const summaryStalled = state === 'summary-failed';
    const binding = summaryStalled ? summaryRetry : retry;
    return (
      <div className="ono-done-banner is-bad" role="alert" data-testid="ono-done-banner" data-state={state}>
        <Icon src={icons.alert} size={16} color="currentColor" baseUrl={baseUrl} />
        <span>{summaryStalled ? L.bannerSummaryFailed : L.bannerFailed}</span>
        {binding?.onRetry && (
          <span className="ono-done-banner-actions">
            <RetryButton binding={binding} L={L} className="ono-done-banner-btn" testid="ono-done-banner-retry" />
            {state === 'failed' && onLater && (
              <Button type="button" variant="secondary" size="sm" className="ono-done-banner-btn" onClick={onLater} data-testid="ono-done-banner-later">
                {L.bannerLater}
              </Button>
            )}
          </span>
        )}
        {binding?.error && <span className="ono-done-banner-error">{L.bannerRetryError}</span>}
      </div>
    );
  }
  // 유효 발화 0건 (PW-627 · policy §11.7.4) — 실패가 아니므로 수식어 없는 기본(회색)
  // 모양이다. 초록(완료)·빨강(실패)·파랑(진행) 어느 것과도 갈리고, 재시도는 두지
  // 않는다 — 같은 파일은 같은 결과를 낸다.
  if (state === 'skipped' || state === 'skipped-summarizing') {
    // 적는 칸이 열려 있으면 배너 자리를 그것이 차지한다 (PW-812 · policy §11.7.4).
    if (manualEntry?.open) return <ManualEntryPanel L={L} entry={manualEntry} />;
    // 🔴 적은 글을 저장한 뒤 **새 요약을 기다리는 동안**도 「만드는 중」이다 (PW-812).
    // 회차에는 옛 요약이 아직 남아 있어 상태 판정만으로는 `skipped` 와 구별되지
    // 않는다 — 그대로 두면 저장한 매니저에게 아무 일도 안 일어난 화면이 된다.
    // 문구는 이미 있는 것을 쓴다(`skipped-summarizing` 과 같은 말) — 새로 짓지 않는다.
    // 호스트가 «지금 만들고 있지 않다»(`summary.idle`)고 하면 요약이 없어도 돌리지 않는다 (PW-4011).
    const summarizing =
      (state === 'skipped-summarizing' && !summaryRetry?.idle) || !!manualEntry?.regenerating;
    return (
      <div
        className="ono-done-banner"
        data-testid="ono-done-banner"
        // 🔴 **말하는 것과 같은 값을 적는다.** 저장 뒤 새 요약을 기다리는 동안은
        // 회차 상태가 아직 `skipped` 인데 배너는 「만드는 중」을 말한다 — 그때
        // `data-state` 를 `skipped` 로 두면 화면과 표시가 서로 다른 말을 한다.
        data-state={summarizing ? 'skipped-summarizing' : 'skipped'}
      >
        {summarizing ? (
          <Spinner size={20} />
        ) : (
          <Icon src={icons.info} size={16} color="currentColor" baseUrl={baseUrl} />
        )}
        <span>
          {`${L.bannerSkipped} ${
            summarizing
              ? L.bannerSummarizing
              : manualEntry?.hasText
                ? L.bannerSkippedManualSummary
                : L.bannerSkippedSummary
          }`}
        </span>
        {/* 매니저 액션 둘 (PW-812 · policy §11.7.4). **콜백을 안 넘기면 안 그린다** —
            팀원 화면과, 녹음이 없어 재생기가 없는 회차에서 «눌러도 아무 일이 없는»
            버튼이 생기지 않게 한다. `retry` 와 같은 규칙이다. */}
        {(replay?.onReplay || manualEntry?.onOpen) && (
          <span className="ono-done-banner-actions">
            {replay?.onReplay && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="ono-done-banner-btn"
                onClick={replay.onReplay}
                data-testid="ono-done-banner-replay"
              >
                {L.bannerReplay}
              </Button>
            )}
            {manualEntry?.onOpen && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                className="ono-done-banner-btn"
                onClick={manualEntry.onOpen}
                data-testid="ono-done-banner-manual"
              >
                {manualEntry.readOnly ? L.bannerManualView : L.bannerManualEntry}
              </Button>
            )}
          </span>
        )}
      </div>
    );
  }
  const text =
    state === 'transcribing'
      ? L.bannerTranscribing
      : L.bannerSummarizing;
  return (
    <div className="ono-done-banner is-busy" data-testid="ono-done-banner" data-state={state}>
      <Spinner size={20} />
      <span>{text}</span>
    </div>
  );
}

/**
 * 「화자를 고친 내용이 요약에 아직 없다」 띠 + [AI 요약 재생성] (기획 1on1-stt-spec §3.2
 * 「수동 수정 후 "AI 요약 재생성" 버튼 노출」 · PW-1486).
 *
 * 분석 배너와 같은 띠 모양(기본 회색)이다 — 요약의 상태를 알리고 그 자리에서 다시 만드는,
 * 같은 뜻의 자리라서다. `stale` 이 아니면 그리지 않는다. 실패해도 띠와 버튼은 남는다 —
 * 다시 눌러야 한다는 사실이 남아야 한다.
 *
 * `staleSummary`: `{ stale, regenerating, error, onRegenerate() }`
 */
function StaleSummaryBanner({ staleSummary, L, icons, baseUrl }) {
  if (!staleSummary?.stale) return null;
  return (
    <div className="ono-done-banner" data-testid="ono-done-stale-summary">
      {staleSummary.regenerating ? (
        <Spinner size={20} />
      ) : (
        <Icon src={icons.info} size={16} color="currentColor" baseUrl={baseUrl} />
      )}
      <span>{staleSummary.regenerating ? L.staleSummaryRegenerating : L.staleSummaryNotice}</span>
      {staleSummary.onRegenerate && (
        <Button
          type="button"
          variant="secondary"
          size="sm"
          className="ono-done-banner-btn"
          onClick={staleSummary.onRegenerate}
          disabled={staleSummary.regenerating || staleSummary.disabled}
          data-testid="ono-done-stale-summary-regenerate"
        >
          {L.staleSummaryRegenerate}
        </Button>
      )}
      {staleSummary.error && (
        <span className="ono-done-banner-error ono-done-stale-error" role="alert">{L.staleSummaryError}</span>
      )}
    </div>
  );
}

/**
 * 요약 · 결정사항 · 재점검 · 반복 패턴. 아직 요약이 없으면 자리표시만 남긴다.
 *
 * `recordingPlayer` 를 받으면 **카드 안 첫 행**에 그린다 (PW-584) — 원음은 요약의
 * **근거**라 요약보다 앞에 온다(policy §19.2 · `arch-design-tokens.md` §9-P-4 ⓑ).
 * 🔴 재생기가 있으면 요약이 아직 없어도 카드를 그린다. 그러지 않으면 「요약은 못
 * 만들었는데 녹음은 있는」 회차에서 원음을 들을 자리가 통째로 사라진다.
 */
/**
 * 결정사항 한 건 — 예전엔 문자열이었고(PW-430), 시안(16954:15149)은 제목 · 「합의」 딱지 ·
 * 본문 셋을 그린다. 둘 다 받는다: 문자열이면 본문만, 객체면 `{ title, badge, text }`.
 */
const decisionOf = (d) => (typeof d === 'string' ? { text: d } : d ?? {});

/** 시안의 소제목(18px 굵게) + 흰 블록 목록 — 결정사항·재점검·반복 패턴이 같은 모양이다. */
function SummaryBlock({ label, items, testid, render }) {
  return (
    <div className="ono-done-block" data-testid={testid}>
      <span className="ono-done-block-label">{label}</span>
      {items.map((item, i) => (
        <div className="ono-done-item" key={`${testid}-${i}`}>
          {render(item)}
        </div>
      ))}
    </div>
  );
}

/**
 * «말한 숫자» — AI 미팅 요약 본문 바로 아래 «{값} — {뜻}» 줄 (pivit-work PW-3738 · policy §6.2-C).
 * 요약 카드 안 «한 건마다 흰 블록»(`.ono-done-item`) 하나에 머리(`.ono-done-item-title`)와 점 목록 —
 * 점 목록은 같은 요약을 보이는 대시보드 창의 `.ood-ai-list` 를 그대로 쓴다. 숫자가 없으면 아무것도 그리지 않는다.
 * 숫자의 축은 서버가 응답에서 빼므로 여기 오지 않는다.
 */
export function SummaryFigures({ figures, label, testid = 'ono-done-figures' }) {
  if (!figures?.length) return null;
  return (
    <div className="ono-done-item" data-testid={testid}>
      <span className="ono-done-item-title">{label}</span>
      <ul className="ood-ai-list">
        {figures.map((f, i) => (
          <li key={`${f.value}-${i}`}>{f.value}: {f.meaning}</li>
        ))}
      </ul>
    </div>
  );
}

function SummaryCard({ session, L, icons, baseUrl, pending, recordingPlayer, skipped, skippedNotice, skippedHint, headerAction, notice, belowNotice, manualEntry, retry }) {
  // 「접기」 (16954:15137) — 접힌 동안도 카드 머리는 남아 다시 펼 수 있다.
  const [open, setOpen] = useState(true);
  const summary = session.aiSummary ?? '';
  const decisions = session.keyDecisions ?? [];
  const followUps = session.nextTopics ?? [];
  const patterns = session.recurringPatterns ?? [];
  if (
    !summary &&
    !has(decisions) &&
    !has(followUps) &&
    !has(patterns) &&
    !pending &&
    !recordingPlayer &&
    !skipped
  ) {
    return null;
  }
  // [직접 입력] (pivit-work PW-4231 · policy §6.2-D R3 · R4) — 요약이 없으면 «없습니다» 글 바로 아래, 있으면 요약 맨 아래.
  // 누르면 그 자리가 적는 칸으로 바뀐다. `skipped` 회차는 회색 띠의 버튼이 그것이라 여기로 넘어오지 않는다.
  const manualButton = manualEntry?.onOpen && !manualEntry.open && (
    <Button
      type="button"
      variant="secondary"
      size="sm"
      onClick={manualEntry.onOpen}
      data-testid="ono-done-summary-manual"
    >
      {L.bannerManualEntry}
    </Button>
  );
  const actions = (retry || manualButton) && (
    <Stack direction="row" gap="md">
      {retry && <RetryButton binding={retry} L={L} testid="ono-done-summary-retranscribe" />}
      {manualButton}
    </Stack>
  );
  const manualPanel = manualEntry?.open && <ManualEntryPanel L={L} entry={manualEntry} />;
  const fold = (
    <button
      type="button"
      className="ono-done-ai-fold"
      onClick={() => setOpen((v) => !v)}
      aria-expanded={open}
      data-testid="ono-done-summary-fold"
    >
      {open ? L.summaryCollapse : L.summaryExpand}
    </button>
  );
  return (
    <section className="ono-done-ai" data-testid="ono-done-summary-card">
      <div className="ono-done-ai-head">
        <span className="ono-done-ai-label">
          <Icon src={icons.ai} size={14} color="currentColor" baseUrl={baseUrl} />
          {L.summaryTitle}
          {/* AI 가 만든 요약임을 밝힌다 (spec §4-4) — 같은 화면 할 일의 「AI」 딱지와 같은 모양. */}
          <StatusBadge tone="ai" className="ono-done-badge" data-testid="ono-done-summary-ai-tag">{L.summaryAiTag}</StatusBadge>
        </span>
        {headerAction ? (
          <Stack direction="row" gap="md">
            {headerAction}
            {fold}
          </Stack>
        ) : (
          fold
        )}
      </div>

      {open && (
        <>
          {recordingPlayer}
          {summary && notice}
          {!summary && manualPanel ? (
            manualPanel
          ) : !summary && skipped ? (
            // 요약 자리에 호스트의 결제 안내(+ [다시 시도])를 그대로 둔다 (PW-3780).
            <div className="ono-done-item" data-testid="ono-done-summary-skipped">
              <Stack gap="lg">
                {/* «요약이 없다»는 안내는 요약이 아직일 때와 같은 글씨로 — 호스트가 `summary.hint` 로 켠다 (PW-4011). */}
                {skippedHint && (
                  <span className="ono-mem-hint" data-testid="ono-done-summary-none">{L.summaryPending}</span>
                )}
                {skippedNotice}
                {actions}
              </Stack>
            </div>
          ) : (
            <div className="ono-done-item ono-done-summary" data-testid="ono-done-summary">
              {summary ? (
                summary
              ) : (
                <Stack gap="lg">
                  <span className="ono-mem-hint">{L.summaryPending}</span>
                  {actions}
                </Stack>
              )}
            </div>
          )}
          {summary && <SummaryFigures figures={session.summaryFigures} label={L.figures} />}

          {has(decisions) && (
            <SummaryBlock
              label={L.decisions}
              items={decisions}
              testid="ono-done-decisions"
              render={(d) => {
                const { title, badge, text } = decisionOf(d);
                return (
                  <>
                    {(title || badge) && (
                      <div className="ono-done-item-head">
                        {title && <span className="ono-done-item-title">{title}</span>}
                        {badge && <StatusBadge tone="accent" className="ono-done-badge">{badge}</StatusBadge>}
                      </div>
                    )}
                    {text && <span className="ono-done-item-text">{text}</span>}
                  </>
                );
              }}
            />
          )}

          {has(followUps) && (
            <SummaryBlock
              label={L.followUps}
              items={followUps}
              testid="ono-done-followups"
              render={(text) => <span className="ono-done-item-text">{text}</span>}
            />
          )}

          {/* 반복 패턴은 매니저만 보는 산출물이다 (PW-370). 이 화면이 곧 매니저 전용이라
              여기 두는 것으로 수신자 구분이 성립하고, 서버도 멤버 응답에서 지운다. */}
          {has(patterns) && (
            <SummaryBlock
              label={L.patterns}
              items={patterns}
              testid="ono-done-patterns"
              render={(text) => <span className="ono-done-item-text">{text}</span>}
            />
          )}

          {summary && belowNotice}
          {summary && (manualPanel || (manualButton && <Stack direction="row">{manualButton}</Stack>))}
        </>
      )}
    </section>
  );
}

/** 섹션 제목 줄 (18px 굵게) + 오른쪽 보조 — 시안의 카드 없는 섹션들이 같은 머리를 쓴다. */
function DoneSection({ title, side, children, testid, className = '' }) {
  return (
    <section className={`ono-done-section ${className}`.trim()} data-testid={testid}>
      <div className="ono-done-section-head">
        <h3 className="ono-done-section-title">{title}</h3>
        {side}
      </div>
      {children}
    </section>
  );
}

const pct = (v) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

/**
 * OKR 자가 평가 (Figma 16954:15167) — KR 마다 「실제」·「자가 평가」 막대 한 쌍.
 *
 * 값은 팀원이 READY 때 적은 자가 평가와 서버가 아는 실제 진행률이다 — 여기서는 받은
 * 두 수를 그리고 차이만 센다. 차이가 0 이면 갭 줄을 안 그린다(「갭 0%p」는 말이 아니다).
 * `okrSelf` 가 비면 섹션을 그리지 않는다.
 */
function OkrSelfCard({ rows, L, icons, baseUrl }) {
  if (!has(rows)) return null;
  const bar = (label, value) => (
    <div className="ono-done-okr-col">
      <span className="ono-done-okr-col-label">{label}</span>
      <div className="ono-done-okr-bar-row">
        <div className="ono-done-okr-bar">
          <i style={{ width: `${pct(value)}%` }} />
        </div>
        <span className="ono-done-okr-pct">{pct(value)}%</span>
      </div>
    </div>
  );
  return (
    <DoneSection title={L.okrSelfTitle} testid="ono-done-okr-self">
      <div className="ono-done-okr-list">
        {rows.map((r, i) => {
          const gap = pct(r.self) - pct(r.actual);
          return (
            <div className="ono-done-okr" key={r.id ?? i} data-testid="ono-done-okr-row">
              <div className="ono-done-okr-head">
                <span className="ono-done-okr-title">{r.kr ?? r.title}</span>
                {r.discussed && <StatusBadge tone="neutral" className="ono-done-badge">{L.okrDiscussed}</StatusBadge>}
              </div>
              <div className="ono-done-okr-bars">
                {bar(L.okrActual, r.actual)}
                {bar(L.okrSelf, r.self)}
              </div>
              {gap !== 0 && (
                <span className="ono-done-okr-gap" data-testid="ono-done-okr-gap">
                  <Icon src={icons.alert} size={12} color="currentColor" baseUrl={baseUrl} />
                  {fill(gap > 0 ? L.okrGapHigh : L.okrGapLow, { gap: Math.abs(gap) })}
                </span>
              )}
              {r.note && <span className="ono-done-okr-note">{r.note}</span>}
            </div>
          );
        })}
      </div>
    </DoneSection>
  );
}

export const CAP_COLS = [
  { key: 'memberSelf', labelKey: 'capMemberSelf', cls: 'is-member' },
  { key: 'readyManager', labelKey: 'capReadyManager', cls: 'is-ready' },
  { key: 'doneFinal', labelKey: 'capDoneFinal', cls: 'is-done' },
];
const CAP_MAX = 5;

/**
 * 역량 평가 비교 (Figma 16954:15284) — 역량마다 멤버 자가 · READY 매니저 · DONE 최종 세
 * 5칸 막대와 「변화」(완료 후 매니저 − 준비 때 매니저 · PW-2937).
 *
 * `onChange(key, value)` 를 넘기면 DONE 칸이 눌려 1~5 를 고친다 — 안 넘기면 읽기 전용이고
 * 안내 문구도 「클릭해서 수정」을 말하지 않는다. 항목에 `draft` 가 하나라도 있으면 아래에
 * 빨간 「AI 초안」 한 줄이 선다 — 확정 전 값이 최종인 줄 알고 넘어가지 않게.
 */
/**
 * 역량 평가 비교. 매니저 완료 화면이 기본 열 셋(자가진단 · READY 매니저 · 최종)으로 쓰고,
 * 팀원 화면(`OneOnOneMemberCanvas` 결과 · 회의록 상세)이 열을 줄여 쓴다 (PW-2189 · policy §6.5.2) —
 * 공개 전에는 자가평가 한 열만, 공개 뒤에는 자가평가 · 매니저 최종 · 차이.
 * 「변화」는 `doneFinal − r[deltaFrom]`. 팀원 화면 «차이»는 기본값(멤버 자가)을, 매니저 완료 화면은
 * `readyManager`(준비 때 매니저)를 쓴다 (PW-2937 · policy §3.4 «변화 열은 무엇과 무엇의 차이인가»).
 * `hint` 를 `null` 로 주면 하단 안내를 그리지 않는다. `bare` 면 제목 머리 없이 표만 그린다 — 팀원 화면은
 * 옆 카드들과 같은 카드 틀(`OneOnOneMemberCanvas` 의 `Section`)에 넣는다.
 */
export function CapabilityCard({ rows, onChange, L, icons, baseUrl, cols = CAP_COLS, showDelta = true, deltaFrom = 'memberSelf', hint, bare = false }) {
  if (!has(rows)) return null;
  const editable = typeof onChange === 'function';
  const hasDraft = rows.some((r) => r.draft);
  const segs = (value, cls, key, clickable) =>
    Array.from({ length: CAP_MAX }, (_, i) => {
      const filled = i < (Number(value) || 0);
      const className = `ono-done-cap-seg${filled ? ` ${cls}` : ''}`;
      return clickable ? (
        <button
          type="button"
          key={i}
          className={className}
          aria-label={`${i + 1}`}
          onClick={() => onChange(key, i + 1)}
          data-testid="ono-done-cap-seg"
        />
      ) : (
        <i key={i} className={className} />
      );
    });
  const content = (
    <>
      <div
        className={`ono-done-cap-table${cols.length === CAP_COLS.length ? '' : ` is-cols-${cols.length}`}${showDelta ? '' : ' is-no-delta'}`}
        role="table"
      >
        <span aria-hidden="true" />
        {cols.map((c) => (
          <span className="ono-done-cap-col-head" key={c.key}>{L[c.labelKey]}</span>
        ))}
        {showDelta && <span className="ono-done-cap-delta-head">{L.capDelta}</span>}
        {rows.map((r, i) => {
          const delta = r.doneFinal == null || r[deltaFrom] == null
            ? 0
            : Number(r.doneFinal) - Number(r[deltaFrom]);
          return (
            <div className="ono-done-cap-row" key={r.key ?? i} data-testid="ono-done-cap-row">
              <span className="ono-done-cap-label">{r.label}</span>
              {cols.map((c) => (
                <span className="ono-done-cap-cell" key={c.key}>
                  <span className={`ono-done-cap-bar${editable && c.key === 'doneFinal' ? ' is-editable' : ''}`}>
                    {segs(r[c.key], c.cls, r.key, editable && c.key === 'doneFinal')}
                  </span>
                  <span className={`ono-done-cap-num ${c.cls}`}>{r[c.key] ?? '\u00a0'}</span>
                </span>
              ))}
              {showDelta && (
                <span
                  className={`ono-done-cap-delta${delta > 0 ? ' is-up' : delta < 0 ? ' is-down' : ''}`}
                  data-testid="ono-done-cap-delta"
                >
                  {delta === 0 ? '' : delta > 0 ? `+${delta}` : `${delta}`}
                </span>
              )}
            </div>
          );
        })}
      </div>
      {(() => {
        const text = hint === undefined ? (editable ? L.capHintEditable : L.capHint) : hint;
        return text ? <p className="ono-done-cap-hint">{text}</p> : null;
      })()}
      {hasDraft && (
        <p className="ono-done-cap-draft" data-testid="ono-done-cap-draft">
          <Icon src={icons.alert} size={12} color="currentColor" baseUrl={baseUrl} />
          {L.capAiDraft}
        </p>
      )}
    </>
  );
  if (bare) return <div className="ono-done-section" data-testid="ono-done-capabilities">{content}</div>;
  return (
    <DoneSection title={L.capTitle} testid="ono-done-capabilities">
      {content}
    </DoneSection>
  );
}

/**
 * 대화 분위기 — 점수 원 + 긍정/중립/부정 막대.
 *
 * 점수는 **긍정 비율**이다. 시안의 「label · detail」 문장은 서버가 만들지 않으므로
 * 그리지 않는다 — 없는 값을 문구로 지어내면 매니저가 그 화면을 못 믿게 된다.
 *
 * 머리의 딱지는 대표 감정(가장 큰 비율 · PW-1486)이다. 그 아래 뉘앙스 태그와 AI 인사이트는
 * `session.sentimentNuance` 가 있을 때만 그린다 — 매니저 전용 값이라 서버가 팀원 응답에서
 * 지우고, 이 칸이 생기기 전 회차에는 없다.
 */
function SentimentCard({ session, L, icons, baseUrl }) {
  const tone = session.sentiment ?? session.emotionTone ?? null;
  if (!tone) return null;
  const total = (tone.positive ?? 0) + (tone.neutral ?? 0) + (tone.negative ?? 0);
  if (total <= 0) return null;
  const pct = (v) => Math.round(((v ?? 0) / total) * 100);
  const score = pct(tone.positive);
  const tint = score >= 60 ? 'is-ok' : score >= 35 ? 'is-warn' : 'is-bad';
  const rows = [
    { key: 'positive', label: L.sentimentPositive, value: pct(tone.positive), cls: 'is-ok' },
    { key: 'neutral', label: L.sentimentNeutral, value: pct(tone.neutral), cls: 'is-mute' },
    { key: 'negative', label: L.sentimentNegative, value: pct(tone.negative), cls: 'is-bad' },
  ];
  const dominant = dominantSentiment(tone);
  const dominantRow = rows.find((r) => r.key === dominant);
  const tags = session.sentimentNuance?.tags ?? [];
  const insight = session.sentimentNuance?.comment ?? '';
  return (
    <Section
      // 딱지는 제목 «옆»에 둔다 — `badge` 자리는 접기 화살표와 양끝 정렬이라 머리 한가운데 뜬다.
      title={
        <>
          {L.sentimentTitle}
          {dominantRow && (
            <StatusBadge
              tone={SENTIMENT_BADGE_TONE[dominant]}
              className="ono-done-badge is-pill"
              data-testid="ono-done-sentiment-dominant"
              data-dominant={dominant}
            >
              {dominantRow.label}
            </StatusBadge>
          )}
        </>
      }
      icon={icons.health}
      icons={icons}
      baseUrl={baseUrl}
    >
      <div className="ono-done-sentiment" data-testid="ono-done-sentiment">
        <span className={`ono-done-score ${tint}`}>{score}</span>
        <div className="ono-done-sentiment-bars">
          <div className="ono-done-sentiment-bar">
            {rows.map((r) => (
              <span key={r.key} className={`ono-done-sentiment-seg ${r.cls}`} style={{ width: `${r.value}%` }} />
            ))}
          </div>
          <div className="ono-done-sentiment-legend">
            {rows.map((r) => (
              <span key={r.key} className={r.cls}>
                {r.label} {r.value}%
              </span>
            ))}
          </div>
        </div>
      </div>
      {tags.length > 0 && (
        <div className="ono-done-item-head" data-testid="ono-done-sentiment-tags" role="group" aria-label={L.sentimentTags}>
          {tags.map((tag) => (
            <StatusBadge key={tag} tone="neutral" className="ono-done-badge">
              {tag}
            </StatusBadge>
          ))}
        </div>
      )}
      {insight && (
        <div className="ono-done-item ono-done-summary" data-testid="ono-done-sentiment-insight">
          {insight}
        </div>
      )}
    </Section>
  );
}

/**
 * 액션아이템 — 체크 토글 + 수동 추가 (policy §6.3).
 * `actions.disabled` — 읽기 전용 회차(§21.7): 체크 · 입력칸 · [추가]가 흐리고 마우스로도 키보드로도 눌리지 않는다 (pivit-work PW-4187).
 */
function ActionItemsCard({ session, L, icons, baseUrl, actions, focusActionId = null, onActionFocusDone }) {
  const [draft, setDraft] = useState('');
  const items = session.actionItems ?? [];
  // 액션 아이템 화면에서 이 할 일 제목을 눌러 왔으면 그 줄로 내려가 1.5초 강조한다 (pivit-work PW-1356).
  const [focusRef, focusHitKey] = useFlashFocus(focusActionId, onActionFocusDone);
  const doneCount = items.filter((a) => a.done).length;
  const locked = !!actions?.disabled;

  const submit = async () => {
    const text = draft.trim();
    // 공백만 있는 입력은 호출조차 하지 않는다 — 빈 항목이 쌓이면 완료 카운터가
    // 영영 100% 에 닿지 않아 그 회차가 끝나지 않은 것으로 보인다.
    if (!text || locked || actions?.adding) return;
    const adding = actions?.onAdd?.(text);
    // 소비처가 약속을 돌려주면 저장된 뒤에만 비운다 — 실패(false · 거부)하면 친 글을 남긴다 (pivit-work PW-4490).
    if (typeof adding?.then === 'function') {
      const added = await adding.then((ok) => ok !== false, () => false);
      if (!added) return;
    }
    setDraft((now) => (now.trim() === text ? '' : now));
  };

  return (
    <DoneSection
      title={L.actionItems}
      testid="ono-done-actions-section"
      side={
        <span className="ono-done-count" data-testid="ono-done-action-count">
          {fill(L.actionCount, { done: doneCount, total: items.length })}
        </span>
      }
    >
      {items.length === 0 ? (
        <p className="ono-mem-hint ono-mem-center">{L.actionEmpty}</p>
      ) : (
        <div className="ono-done-actions" ref={focusRef}>
          {items.map((item) => (
            // 네모는 같은 화면 「대화 원문도 함께 공개」와 같은 공용 체크박스(PW-1901). 줄 모양은
            // 이 카드 것이라 className 으로 넘기고, 줄 어디를 눌러도 켜지게 글씨·딱지를 이름표 안에 둔다.
            // 딱지 셋(16954:15913): 담당(매니저 초록 · 멤버 파랑) · 기한(회색) · AI 가 뽑은 항목(보라).
            <div data-testid="ono-done-action" key={item.id} data-focus-key={item.id}>
              <Checkbox
                className={`ono-done-action${item.done ? ' is-done' : ''}${locked ? ' is-locked' : ''}${focusHitKey === String(item.id) ? ' is-hit' : ''}`}
                inputClassName="dp-check-input"
                checked={!!item.done}
                disabled={locked}
                onChange={() => actions?.onToggle?.(item.id)}
              >
                <span className="ono-done-action-text">{item.text}</span>
                <StatusBadge tone={item.owner === 'member' ? 'info' : 'success'} className="ono-done-badge">
                  {ownerLabelOf(item, L)}
                </StatusBadge>
                {/* 마감 — 액션 아이템 화면과 같은 배지(PW-2471 · oneonone-spec §7). 글자·뜻은 호스트의
                    `actions.deadlineOf` 가 정한다. 호스트가 안 넘기면 예전처럼 날짜 글자만. */}
                {actions?.deadlineOf ? (
                  <DueBadge {...actions.deadlineOf(item)} data-testid="ono-done-action-due" />
                ) : (
                  item.dueDate && <StatusBadge tone="neutral" className="ono-done-badge">{item.dueDate}</StatusBadge>
                )}
                {(item.ai || item.source === 'ai') && (
                  <StatusBadge tone="ai" className="ono-done-badge">{L.actionAi}</StatusBadge>
                )}
              </Checkbox>
            </div>
          ))}
        </div>
      )}

      {/* 입력칸·「추가」는 디자이너가 그린 진행 화면 「안건 추가」 줄 모양 그대로(PW-1901) */}
      <div className="ono-start-agenda-add ono-done-action-add">
        <TextInput
          value={draft}
          placeholder={L.actionAddPlaceholder}
          disabled={locked}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (isEnterKey(e)) {
              e.preventDefault();
              submit();
            }
          }}
          data-testid="ono-done-action-input"
        />
        <button
          type="button"
          className="ono-start-agenda-add-btn"
          onClick={submit}
          disabled={locked || actions?.adding}
          data-testid="ono-done-action-add"
        >
          {actions?.adding ? L.actionAdding : L.actionAdd}
        </button>
      </div>
      {actions?.addError && (
        <p className="ono-done-inline-error" role="alert" data-testid="ono-done-action-error">
          {L.actionAddError}
        </p>
      )}
      {actions?.toggleError && (
        <p className="ono-done-inline-error" role="alert" data-testid="ono-done-toggle-error">
          {L.actionToggleError}
        </p>
      )}
    </DoneSection>
  );
}

/**
 * 저장된 소리가 미팅 시작보다 늦게 시작된 회차의 기준점 한 줄 (PW-556 · policy §5.4.4 R6).
 *
 * 새로고침·탭 재진입으로 녹음이 한 번 끊긴 회차는 **복귀 이후만** 파일로 남는다. 그런데
 * 화면의 경과는 서버 t0 에서 이어 세므로(§5.0 T5) 두 축이 갈린 채로 남고, 근거 발췌의
 * 「전문에서 보기」를 읽는 사람은 그 사실을 알 길이 없다. 감추지 않고 적는다.
 *
 * **갈리지 않은 회차에는 그리지 않는다.** 「0분부터」를 적으면 그것이 「갈렸다」는
 * 뜻이 되어 읽는 사람을 속인다.
 *
 * 분 환산은 소비처가 한다 — 올림/반올림은 로케일이 아니라 문구의 뜻에 걸린 판단이라
 * 라벨 함수와 같은 곳에 있어야 한다.
 */
function TranscriptOffsetNotice({ session, L }) {
  const offset = session?.audioStartOffsetSec;
  if (!offset || offset <= 0) return null;
  if (typeof L?.transcriptOffsetNotice !== 'function') return null;
  return (
    <p
      className="ono-mem-transcript-offset"
      role="status"
      data-testid="ono-transcript-offset"
    >
      {L.transcriptOffsetNotice(offset)}
    </p>
  );
}

/**
 * 스크립트 미리보기 — 접기/펼치기. 대화 원문이 없으면 섹션 자체를 그리지 않는다.
 *
 * `speakerEdit` 를 받으면 화자 이름이 버튼이 된다 — 누르면 매니저 ↔ 멤버로 바꾼다
 * (기획 1on1-stt-spec §3.1 · PW-1486). **안 넘기면 지금처럼 글자만 그린다** — 고칠 수 없는
 * 사람에게 «눌러도 아무 일이 없는» 이름이 생기지 않게. 저장·권한 판정은 소비처와 서버 몫이다.
 *
 * `speakerEdit`: `{ pendingIndex, busy, error: 'conflict'|'failed'|null, onToggle(index) }` —
 * `busy` 는 요약을 다시 만드는 중이다. 그동안 고치면 그 고침이 요약에 안 들어간 채 띠가 사라진다.
 */
function TranscriptPreview({ session, L, icons, baseUrl, jumpBinding, speakerEdit }) {
  const lines = session.sttTranscript ?? [];
  if (lines.length === 0) return null;
  return (
    <Section
      title={L.transcriptTitle}
      icon={icons.transcript}
      icons={icons}
      baseUrl={baseUrl}
      defaultOpen={false}
      open={jumpBinding?.open}
      onOpenChange={jumpBinding?.onOpenChange}
    >
      <TranscriptOffsetNotice session={session} L={L} />
      <div
        className="ono-mem-transcript is-preview"
        ref={jumpBinding?.containerRef}
        data-testid="ono-done-transcript"
      >
        {lines.map((line, i) => {
          const anchor = transcriptAnchor(line);
          return (
            <div
              key={`${anchor}-${i}`}
              data-anchor={anchor}
              data-testid="ono-transcript-line"
              className={`ono-mem-transcript-line${jumpBinding?.hit === anchor ? ' is-hit' : ''}`}
            >
              <span className="ono-mem-transcript-meta">
                {speakerEdit?.onToggle ? (
                  <button
                    type="button"
                    className="ono-mem-evidence-speaker ono-done-speaker-toggle"
                    onClick={() => speakerEdit.onToggle(i)}
                    disabled={speakerEdit.pendingIndex != null || !!speakerEdit.busy || !!speakerEdit.disabled}
                    title={L.speakerToggleHint}
                    aria-label={fill(L.speakerToggleAria, {
                      speaker: line.speaker === 'host' ? L.roleManager : L.roleMember,
                    })}
                    data-testid="ono-transcript-speaker-toggle"
                  >
                    {line.speaker === 'host' ? L.roleManager : L.roleMember}
                  </button>
                ) : (
                  <span className="ono-mem-evidence-speaker">
                    {line.speaker === 'host' ? L.roleManager : L.roleMember}
                  </span>
                )}
                {line.timestamp && <span>· {line.timestamp}</span>}
              </span>
              <p className="ono-mem-transcript-text">{line.text}</p>
            </div>
          );
        })}
      </div>
      {speakerEdit?.error && (
        <p className="ono-done-inline-error" role="alert" data-testid="ono-transcript-speaker-error">
          {speakerEdit.error === 'conflict' ? L.speakerToggleConflict : L.speakerToggleFailed}
        </p>
      )}
    </Section>
  );
}

/**
 * 다음 1on1 사전 메모 — 입력이 멈추면 호스트가 저장한다.
 *
 * 디바운스는 여기서 돌리지 않는다. 저장 주기·실패 처리는 호스트(자동 저장 훅)의
 * 몫이고, 캔버스가 따로 타이머를 들면 두 곳이 서로 다른 시점에 저장한다.
 */
function NextMemoCard({ value, L, icons, baseUrl, memo }) {
  const [draft, setDraft] = useState(value ?? '');
  // 서버 값이 늦게 도착하는 경우(폴링으로 회차를 다시 읽음)에만 따라간다 — 매니저가
  // 타이핑 중인 내용을 서버 응답으로 덮으면 글자가 사라진다.
  const touched = useRef(false);
  useEffect(() => {
    if (!touched.current) setDraft(value ?? '');
  }, [value]);
  return (
    <DoneSection
      title={L.nextMemoTitle}
      testid="ono-done-memo-section"
      side={
        memo?.saving ? (
          <span className="ono-done-count">{L.nextMemoSaving}</span>
        ) : memo?.saved ? (
          <span className="ono-done-count" data-testid="ono-done-memo-saved">{L.nextMemoSaved}</span>
        ) : null
      }
    >
      <textarea
        className="ono-done-memo"
        rows={5}
        readOnly={!!memo?.readOnly}
        value={draft}
        placeholder={memo?.readOnly ? '' : L.nextMemoPlaceholder}
        data-testid="ono-done-memo"
        onChange={(e) => {
          touched.current = true;
          setDraft(e.target.value);
          memo?.onChange?.(e.target.value);
        }}
      />
      {memo?.error && (
        <p className="ono-done-inline-error" role="alert" data-testid="ono-done-memo-error">
          {L.nextMemoError}
        </p>
      )}
    </DoneSection>
  );
}

/**
 * 「논의 아젠다」 카드 — 끝난 뒤 30일 동안 고친다 (PW-1046 · 기획 §12).
 *
 * 평소엔 읽기 전용 목록이다(진행 중에 다룬 항목은 체크 표시). `edit.onSave` 가 오면
 * [편집]이 붙고, 누르면 항목 글을 고치고 · 더하고 · 뺄 수 있다. 모양은 진행 화면의
 * 아젠다 목록(`.ono-start-agenda-*`)을 그대로 쓴다 — 새 모양을 만들지 않았다.
 *
 * 팀원이 적은 주제(`by: 'member'`)는 늘 읽기만 한다 — 편집을 열어도 글로 남고 `onSave` 에 싣지
 * 않는다 (PW-4376 · policy §6.2-E). 비었으면 고칠 수 없어도 «아젠다가 없습니다» 한 줄을 둔다.
 * 저장은 [저장]을 눌러야 나간다. 빈 글 항목은 저장 전에 뺀다.
 */
function DoneAgendaCard({ items, L, icons, baseUrl, edit }) {
  const all = Array.isArray(items) ? items : [];
  const memberRows = all.filter((a) => a.by === 'member');
  const list = all.filter((a) => a.by !== 'member');
  const canEdit = typeof edit?.onSave === 'function';
  const saving = !!edit?.saving;
  const [editOpen, setEditing] = useState(false);
  const [draft, setDraft] = useState(list);
  // [편집]을 연 순간의 줄 — 호스트가 그 사이 다른 창에서 바뀐 줄과 합칠 때 기준으로 쓴다.
  const [opened, setOpened] = useState(list);
  const [input, setInput] = useState('');
  const editing = editOpen && canEdit;

  const open = () => {
    setDraft(list.map((a) => ({ ...a })));
    setOpened(list);
    setInput('');
    setEditing(true);
  };
  const add = () => {
    const text = input.trim();
    if (!text) return;
    setDraft((d) => [
      ...d,
      { id: `new-${Date.now()}-${d.length}`, text, checked: false, addedDuring: false },
    ]);
    setInput('');
  };
  const save = async () => {
    const pending = input.trim()
      ? [...draft, { id: `new-${Date.now()}-${draft.length}`, text: input.trim(), checked: false, addedDuring: false }]
      : draft;
    const next = pending
      .map((a) => ({ ...a, text: a.text.trim() }))
      .filter((a) => a.text.length > 0);
    try {
      await edit.onSave(next, opened);
      setEditing(false);
    } catch {
      /* 실패 문구는 edit.error 가 그린다 — 고치던 목록은 그대로 둔다. */
    }
  };

  return (
    <Section
      title={L.agendaTitle}
      icon={icons.agenda}
      icons={icons}
      baseUrl={baseUrl}
      collapsible={false}
      badge={
        canEdit && !editing ? (
          <EditBadge L={L} until={edit.until} onEdit={open} testid="ono-done-agenda-edit" />
        ) : undefined
      }
    >
      <div data-testid="ono-done-agenda">
        {editing ? (
          <div className="ono-start-agenda-list">
            {memberRows.map((a) => (
              <DoneAgendaRow key={a.id} row={a} L={L} icons={icons} baseUrl={baseUrl} />
            ))}
            {draft.map((a) => (
              <div className="ono-start-agenda-add" key={a.id}>
                <input
                  type="text"
                  value={a.text}
                  disabled={saving}
                  aria-label={L.agendaTitle}
                  data-testid="ono-done-agenda-input"
                  onChange={(e) =>
                    setDraft((d) => d.map((x) => (x.id === a.id ? { ...x, text: e.target.value } : x)))
                  }
                />
                <button
                  type="button"
                  className="ono-start-agenda-x"
                  aria-label={L.agendaRemove}
                  disabled={saving}
                  data-testid="ono-done-agenda-remove"
                  onClick={() => setDraft((d) => d.filter((x) => x.id !== a.id))}
                >
                  <CloseGlyph size={16} strokeWidth={2.25} />
                </button>
              </div>
            ))}
            <div className="ono-start-agenda-add">
              <input
                type="text"
                value={input}
                placeholder={L.agendaAddPlaceholder}
                disabled={saving}
                data-testid="ono-done-agenda-new"
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (isEnterKey(e)) {
                    e.preventDefault();
                    add();
                  }
                }}
              />
              <button type="button" className="ono-start-agenda-add-btn" onClick={add} disabled={saving}>
                {L.agendaAdd}
              </button>
            </div>
            {edit?.error && (
              <p className="ono-done-inline-error" role="alert" data-testid="ono-done-agenda-error">
                {L.editSaveError}
              </p>
            )}
            <EditActions
              L={L}
              saving={saving}
              testid="ono-done-agenda"
              onCancel={() => setEditing(false)}
              onSave={save}
            />
          </div>
        ) : all.length === 0 ? (
          <p className="ono-mem-hint">{L.agendaEmpty}</p>
        ) : (
          <div className="ono-start-agenda-list">
            {all.map((a) => (
              <DoneAgendaRow key={a.id} row={a} L={L} icons={icons} baseUrl={baseUrl} />
            ))}
          </div>
        )}
      </div>
    </Section>
  );
}

/** 매니저 피드백 세 항목 — 화면 라벨 키. */
const FEEDBACK_KEYS = ['strengths', 'sbi', 'support'];
const FEEDBACK_TITLE_KEY = {
  strengths: 'feedbackStrengths',
  sbi: 'feedbackSbi',
  support: 'feedbackSupport',
};

/**
 * 매니저 피드백 세 항목 — 시안(16954:15206)의 카드 없는 모양.
 *
 * 예전엔 팀원 캔버스의 `ManagerFeedback`(회색 상자 카드)을 그대로 썼다. 시안은 제목(18px) ·
 * 「확정」 brand 딱지 · (SBI 는 Situation/Behavior/Impact 회색 딱지) · 본문을 상자 없이
 * 쌓는다. 근거 발췌(`EvidenceToggle`) · 확정 흐름(PW-1551) · `data-testid` 는 그쪽과 같다 —
 * 소비처가 보는 것은 그대로고 모양만 다르다.
 */
function DoneFeedbackList({ session, evidence, loading, error, onRetry, managerName, L, icons, baseUrl, jump, confirm }) {
  const items = session.managerFeedback ?? [];
  const evidenceOf = (key) => (evidence?.items ?? []).find((e) => e.key === key);
  return (
    <div className="ono-done-fb-list" data-testid="ono-done-feedback-list">
      {items.map((item) => {
        const confirmed = !!confirm?.confirmed?.[item.key];
        return (
          <div
            className={`ono-done-fb${confirm ? (confirmed ? ' is-ai-confirmed' : ' is-ai-unconfirmed') : ''}`}
            key={item.key}
            data-testid={confirm ? `ono-feedback-item-${item.key}` : undefined}
            data-confirmed={confirm ? String(confirmed) : undefined}
          >
            <div className="ono-done-fb-head">
              <span className="ono-done-fb-title">{L[FEEDBACK_TITLE_KEY[item.key]] ?? item.key}</span>
              {confirm && confirmed && (
                <StatusBadge tone="accent" className="ono-done-badge" data-testid={`ono-feedback-confirmed-${item.key}`}>
                  {L.feedbackConfirmed}
                </StatusBadge>
              )}
              {/* «AI 미확정»은 AI 가 쓴 글에만 — 손으로 쓰거나 고친 글은 노란 바탕과 [확정]만 (pivit-work PW-2517 · policy §6.4.1).
                  `confirm.aiAuthored` 를 안 넘기거나 그 칸 값이 없으면 AI 글로 친다(예전 동작). */}
              {confirm && !confirmed && confirm.aiAuthored?.[item.key] !== false && (
                <StatusBadge tone="warning" className="ono-done-badge" data-testid={`ono-feedback-unconfirmed-${item.key}`}>
                  {L.feedbackUnconfirmed}
                </StatusBadge>
              )}
            </div>
            {item.key === 'sbi' && (
              <div className="ono-done-fb-tags">
                {[L.sbiSituation, L.sbiBehavior, L.sbiImpact].map((t) => (
                  <StatusBadge tone="neutral" className="ono-done-badge" key={t}>{t}</StatusBadge>
                ))}
              </div>
            )}
            <p className="ono-done-fb-text">{item.text}</p>

            {loading && <p className="ono-mem-evidence-status">{L.evidenceLoading}</p>}
            {!loading && error && (
              <p className="ono-mem-evidence-status">
                {L.evidenceError}{' '}
                <button type="button" className="ono-mem-evidence-retry" onClick={onRetry}>
                  {L.evidenceRetry}
                </button>
              </p>
            )}
            {!loading && !error && (
              <EvidenceToggle
                items={evidenceOf(item.key)?.evidence}
                managerName={managerName}
                edited={evidenceOf(item.key)?.edited}
                L={L}
                icons={icons}
                baseUrl={baseUrl}
                jump={jump}
              />
            )}
            {confirm && !confirmed && (
              <div className="ono-feedback-confirm-row">
                <button
                  type="button"
                  className="ono-feedback-confirm"
                  onClick={() => confirm.onConfirm?.(item.key)}
                  disabled={!!confirm.disabled || !!confirm.busyKey}
                  data-testid={`ono-feedback-confirm-${item.key}`}
                >
                  {confirm.busyKey === item.key ? L.feedbackConfirmBusy : L.feedbackConfirm}
                </button>
              </div>
            )}
          </div>
        );
      })}
      {confirm?.error && (
        <p className="ono-done-inline-error" role="alert" data-testid="ono-feedback-confirm-error">
          {L.feedbackConfirmFailed}
        </p>
      )}
    </div>
  );
}

/**
 * 매니저 피드백 고치기 (PW-1046 · 커트 2026-09-25 (다)).
 *
 * 세 항목을 한꺼번에 고쳐 [저장]한다. 공개 뒤에 고치면 서버가 「공개 후 수정됨」을
 * 남기고 카드 제목 옆에 붙는다 — 그 판정은 서버가 한다(여기서 계산하지 않는다).
 */
function FeedbackEditor({ session, L, icons, baseUrl, edit, onDone }) {
  const initial = Object.fromEntries(
    FEEDBACK_KEYS.map((k) => [k, (session.managerFeedback ?? []).find((f) => f.key === k)?.text ?? '']),
  );
  const [draft, setDraft] = useState(initial);
  const saving = !!edit?.saving;
  const save = async () => {
    try {
      await edit.onSave(draft);
      onDone();
    } catch {
      /* 실패 문구는 edit.error 가 그린다 — 고치던 글은 그대로 둔다. */
    }
  };
  return (
    <Section title={L.managerFeedback} icon={icons.feedback} icons={icons} baseUrl={baseUrl} collapsible={false}>
      <div className="ono-mem-feedback" data-testid="ono-done-feedback-editor">
        {FEEDBACK_KEYS.map((k) => (
          <div className="ono-mem-feedback-box" key={k}>
            <div className="ono-mem-note-label">{L[FEEDBACK_TITLE_KEY[k]]}</div>
            <textarea
              className="ono-start-textarea"
              rows={3}
              value={draft[k]}
              disabled={saving}
              aria-label={L[FEEDBACK_TITLE_KEY[k]]}
              data-testid={`ono-done-feedback-input-${k}`}
              onChange={(e) => setDraft((d) => ({ ...d, [k]: e.target.value }))}
            />
          </div>
        ))}
      </div>
      {edit?.error && (
        <p className="ono-done-inline-error" role="alert" data-testid="ono-done-feedback-error">
          {L.editSaveError}
        </p>
      )}
      <EditActions L={L} saving={saving} testid="ono-done-feedback" onCancel={onDone} onSave={save} />
    </Section>
  );
}

/**
 * 피드백 공개 컨트롤 (PW-432 · policy §6.4.2).
 *
 * 정본 시안 `1on1-manager-view.jsx` 의 `shareState` 블록이 **비공개 → 확인 → 공개됨**
 * 셋을 그리고, 거기에 **공개 취소**를 더한다. 되돌릴 수 없는 공개는 두지 않는다는 것이
 * 이 티켓의 전제라, 공개와 되돌리기는 늘 같은 자리에 함께 있다.
 *
 * ## 확인 단계는 화면이 소유한다
 *
 * "정말 공개할까요" 는 서버에 물을 것이 없다 — 호스트가 상태를 들고 있으면 소비처마다
 * 확인 단계를 다시 구현하게 되고, 그러다 한 곳에서 빠지면 그 화면만 확인 없이 공개된다.
 *
 * ## 낙관적으로 바꾸지 않는다
 *
 * 공개 여부는 `session.isShared` 하나로 그린다. 호출이 실패했는데 화면만 「공개됨」으로
 * 가면 매니저는 공개된 줄 안다 — 그 오해의 대가가 큰 종류의 글이다. 실패는 그 자리에
 * 문구로 알리고(전역 오류 화면으로 튕기지 않는다) 직전 모습을 유지한다.
 */
/*
 * `confirmedCount`·`unconfirmedCount` (PW-1551) — 소비처가 `feedbackConfirm` 을 넘겼을 때만 숫자다.
 * 확정 0개면 공개 버튼을 끄고 이유를 옆에 적는다. 미확정이 남아 있으면 확인 창에 «N개는 공개되지
 * 않습니다»를 덧붙인다. `null` 이면 예전처럼 막지 않는다.
 */
function ShareControl({ shared, memberName, L, share, confirmedCount = null, unconfirmedCount = 0 }) {
  // 확인 단계를 통과했는지. 공개에 **성공**하면 아래 `shared` 분기가 이 값과 무관하게
  // 그려지므로 여기서 되돌릴 필요가 없고, **실패**하면 켜진 채 남아야 한다 — 확인
  // 박스를 닫아 버리면 매니저가 처음부터 다시 눌러야 한다.
  const [confirming, setConfirming] = useState(false);
  // PW-1462 — 「대화 원문도 함께 공개」. 기본 꺼짐(oneonone-spec §9-B-5). 확인 박스를 닫으면 다시 꺼진다 —
  // 지난번에 켜 둔 값이 남아 있으면 매니저가 모르는 채 원문까지 공개한다.
  const [withTranscript, setWithTranscript] = useState(false);

  const locked = !!share?.disabled;
  const busy = !!share?.busy;

  if (shared) {
    return (
      <div className="ono-done-share-control" data-testid="ono-done-share-control" data-state="shared">
        <div className="ono-done-share-done">
          <span className="ono-done-share-done-text">{L.shareDone}</span>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            className="ono-done-share-undo"
            onClick={() => {
              // 되돌리면 다시 비공개 분기로 내려간다. 확인 단계를 여기서 같이 접지
              // 않으면, 앞서 공개할 때 켜 둔 값이 남아 있어 CTA 대신 확인 박스가
              // 열린 채로 돌아온다.
              setConfirming(false);
              setWithTranscript(false);
              share?.onUnshare?.();
            }}
            disabled={locked || busy}
            data-testid="ono-done-unshare"
          >
            {busy ? L.unshareBusy : L.unshareCta}
          </Button>
        </div>
        {share?.error && (
          <p className="ono-done-inline-error" role="alert" data-testid="ono-done-share-error">
            {typeof share.error === 'string' ? share.error : L.unshareFailed}
          </p>
        )}
      </div>
    );
  }

  if (confirming) {
    return (
      <div className="ono-done-share-control" data-testid="ono-done-share-control" data-state="confirming">
        <div className="ono-done-share-confirm" data-testid="ono-done-share-confirm">
          <div className="ono-done-share-confirm-text">
            <p className="ono-done-share-confirm-title">
              {memberName
                ? fill(L.shareConfirmTitle, { name: memberName })
                : L.shareConfirmTitleNoName}
            </p>
            <p className="ono-done-share-confirm-notice">{L.shareConfirmNotice}</p>
            {unconfirmedCount > 0 && (
              <p className="ono-done-share-confirm-notice" data-testid="ono-done-share-unconfirmed-notice">
                {fill(L.shareUnconfirmedNotice, { count: unconfirmedCount })}
              </p>
            )}
          </div>
          {share?.transcriptOption && (
            <Checkbox
              checked={withTranscript}
              onChange={(e) => setWithTranscript(e.target.checked)}
              disabled={busy}
              label={L.shareTranscript}
              data-testid="ono-done-share-transcript"
            />
          )}
          <div className="ono-done-share-confirm-actions">
            <button
              type="button"
              className="ono-done-share-go"
              onClick={() =>
                share?.onShare?.({ shareTranscript: !!share?.transcriptOption && withTranscript })
              }
              disabled={locked || busy}
              data-testid="ono-done-share-confirm-go"
            >
              {busy ? L.shareBusy : L.shareConfirm}
            </button>
            <button
              type="button"
              className="ono-done-share-abort"
              onClick={() => {
                setConfirming(false);
                setWithTranscript(false);
              }}
              disabled={busy}
              data-testid="ono-done-share-confirm-cancel"
            >
              {L.shareCancel}
            </button>
          </div>
        </div>
        {share?.error && (
          <p className="ono-done-inline-error" role="alert" data-testid="ono-done-share-error">
            {typeof share.error === 'string' ? share.error : L.shareFailed}
          </p>
        )}
      </div>
    );
  }

  return (
    <div className="ono-done-share-control" data-testid="ono-done-share-control" data-state="before">
      <button
        type="button"
        className="ono-done-share-cta"
        onClick={() => setConfirming(true)}
        disabled={locked || busy || confirmedCount === 0}
        data-testid="ono-done-share"
      >
        {memberName ? fill(L.shareCta, { name: memberName }) : L.shareCtaNoName}
      </button>
      {confirmedCount === 0 && !locked && (
        <p className="ono-done-share-hint" data-testid="ono-done-share-needs-confirm">
          {L.shareNeedsConfirm}
        </p>
      )}
      {/* 이 분기에는 실패 문구가 없다 — 공개가 실패하면 확인 박스가 열린 채로 남고,
          되돌리기가 실패하면 공개됨 분기에 머문다. 여기까지 내려왔다는 것은 실패한
          일이 없다는 뜻이다. 지난 실패 문구를 여기서 다시 띄우면, 방금 성공적으로
          되돌린 매니저에게 「되돌리지 못했습니다」가 보인다. */}
    </div>
  );
}

export default function DoneOneOnOneView({
  session,
  /** 머리 제목 «1on1 • 날짜» 바로 뒤 «?» 도움말(앱이 그려 넘긴다 · pivit-work PW-2430). 없으면 제목만. */
  titleHelp = null,
  /** 화면 단위 매니저 — 회차에 이름이 없을 때의 폴백 (PW-211). */
  manager,
  memberName = '',
  avatar = null,
  labels,
  icons,
  baseUrl = '',
  formatDate,
  formatDuration,
  /** `{ evidence, loading, error, onRetry }` — `GET :id/feedback` 결과 */
  feedbackEvidence,
  /** `{ retrying, error, onRetry }` — 전사 재시도 (PW-329) */
  transcription,
  /**
   * `{ stalled, retrying, error, onRetry }` — 요약 생성이 끝내 오지 않았을 때.
   *
   * 회차만 봐서는 「아직 오는 중」과 「영영 안 온다」를 구분할 수 없다 — 둘 다 요약이
   * 없는 모습이 같기 때문이다. 그 판정은 폴링을 도는 소비처만 할 수 있어서 prop 으로
   * 받는다. `stalled` 면 배너가 「만들지 못했습니다 + 다시 시도」로 바뀐다.
   * `disabled` 면 [다시 시도]를 흐리게 잠근다(읽기 전용 회차 · `transcription` 도 같다).
   * `skippedNotice`(노드)를 주면 AI 횟수 소진으로 건너뛴 것이다 — 띠를 그리지 않고 요약 카드의
   * 요약 자리에 그 노드(결제 안내 + [다시 시도])를 둔다. 요약이 오면 무시한다 (PW-3780).
   * `hint` 면 `skippedNotice` 앞에 `L.summaryPending` 을 «요약이 아직» 글과 같은 글씨로 둔다(PW-4011 — 호스트는 «요약 없음» 문구를 준다).
   * `none` 이면 만들 재료가 없는 회차 — 안내(버튼 · 결제 안내) 없이 `hint` 글만 요약 자리에 둔다(PW-4231).
   * `belowNotice` 는 요약이 있을 때 요약 맨 아래, [직접 입력] 위에 그린다(고쳐 적은 글이 아직 요약에 안 들어간 회차).
   * `idle` 이면 요약을 지금 만들고 있지 않다 — «대화 내용이 확인되지 않음» 띠가 «만들고 있습니다» 돌림표를
   * 그리지 않고, `skippedNotice` 가 있어도 받아쓰기 실패 · 대화 확인 안 됨 띠는 남긴다(PW-4011 · 1on1 policy
   * §10.7.6-A PW-4011 덧붙임). 문구는 호스트가 `labels` 로 준다.
   */
  summary,
  /**
   * `{ action, notice }` — AI 미팅 요약 카드의 [번역] (pivit-work PW-4033 · 1on1 session §7.7.2). `action` 은 카드 머리
   * 오른쪽([접기] 앞)에, `notice`(원문 바뀜 · 실패 · 한도 줄)는 요약 본문 바로 위에 선다. 번역문은 앱이 `session` 의
   * 글을 바꿔 넘긴다. 주지 않으면 종전 그대로다.
   */
  summaryTranslate,
  /**
   * `{ pendingIndex, error, onToggle(index) }` — 대화 원문 화자 고치기 (PW-1486). 안 넘기면
   * 화자 이름이 글자로만 남는다.
   */
  speakerEdit,
  /**
   * `{ stale, regenerating, error, onRegenerate() }` — 화자를 고친 뒤 요약 다시 만들기
   * (PW-1486 · 기획 1on1-stt-spec §3.2). `stale` 이면 요약 카드 위에 띠가 선다.
   */
  staleSummary,
  /** `{ adding, addError, toggleError, onAdd(text), onToggle(id) }` — `onAdd` 가 약속을 돌려주면 저장된 뒤에만 입력칸을 비운다(`false`·거부면 남긴다) */
  actions,
  /** `{ saving, saved, error, onChange(text) }` */
  memo,
  /** `{ done, onBook(), nextLine? }` — 다음 1on1 예약. `nextLine` 이 있으면(반복으로 다음 회차가 잡혀 있음) 버튼이 «따로 잡기»가 되고 아래 한 줄 */
  booking,
  /**
   * `{ busy, done, error, onSend() }` — 액션아이템 Slack 알림 (oneonone-spec §4-4).
   *
   * **안 넘기면 버튼을 그리지 않는다** — 보낼 경로가 없는 소비처에서 눌러도 아무 일이
   * 없는 버튼이 생기지 않도록. `error` 는 문구가 아니라 **사유**다
   * (`no_integration` | `unmatched` | `failed` | `empty`) — 문구는 `labels` 로 온다.
   */
  slack,
  /**
   * `{ busy, error, onShare({ shareTranscript }), onUnshare(), transcriptOption }` — 피드백 공개/되돌리기 (PW-432).
   *
   * `transcriptOption` 이 참이면 확인 박스에 「대화 원문(STT 스크립트)도 함께 공개」 체크박스가 선다
   * (oneonone-spec §9-B-5 · PW-1462). 대화 기록이 없는 회차는 공개할 원문이 없어 소비처가 끈다.
   *
   * **안 넘기면 지금까지처럼 공개 여부 배지만 그린다** — 컨트롤 없이 이 캔버스를 쓰던
   * 소비처가 그대로 살아 있어야 해서다. 공개 여부 자체는 `session.isShared` 로 읽는다.
   */
  share,
  /**
   * 그 회차의 **녹음 재생기** 노드 (PW-584). AI 미팅 요약 카드 «안» 첫 행에 그린다.
   *
   * 이 화면은 회차가 하나뿐이라 함수가 아니라 노드로 받는다(멤버 캔버스는 회차가
   * 여럿이라 함수다). 🔴 안 넘기면 **자리 자체가 생기지 않는다** — 「들을 수
   * 없습니다」류의 안내를 두면 녹음이 있다는 사실이 새기 때문이다(§9-B INV-P5).
   * 매니저는 규정상 언제나 들을 수 있지만, 그 판정을 여기서 하지는 않는다.
   */
  recordingPlayer,
  /**
   * 회색 배너의 **「녹음 다시 듣기」** (PW-812 · policy §11.7.4). `{ onReplay }`.
   *
   * 🔴 **재생기를 여기서 그리지 않는다.** 듣는 자리는 「AI 미팅 요약」 카드 안 첫
   * 행(`recordingPlayer`) 하나뿐이고, 이 버튼은 **그것을 그 자리에서 열 뿐**이다.
   * 배너에 재생기를 따로 두면 같은 화면에 듣는 자리가 둘이 된다(커트 2026-09-20).
   *
   * **안 넘기면 버튼을 안 그린다.** 녹음이 없어 재생기가 안 그려지는 회차에서 이
   * 버튼만 남으면, 눌러도 열릴 것이 없는 버튼이 된다 — 그 판정은 호출부가 한다.
   */
  replay,
  /**
   * 회색 배너의 **「직접 입력」**과 그 뒤의 적는 칸 (PW-812 · policy §11.7.4).
   *
   * `{ open, value, saving, error, regenerating, hasText, onOpen, onClose, onChange, onSave }`.
   *
   * `hasText` 는 **이미 저장된 글이 있는가**다(지금 칸에 친 글이 아니다) — 배너가
   * 요약의 출처를 뭐라고 말할지가 그것으로 갈린다.
   * `onOpen` 이 없으면 버튼을 안 그린다 — 팀원 화면에는 액션이 없다(EC-S6).
   * `open` 이면 배너 **대신** 적는 칸을 그린다. 글과 저장 상태는 호출부가 들고 있다 —
   * 저장 결과에 따라 화면이 달라지는데 그 판정은 캔버스가 할 수 있는 것이 아니다.
   */
  manualEntry,
  /**
   * 회차가 **왜** 끝났는지를 말하는 한 줄 (PW-628). 문구는 소비처가 준다.
   *
   * 녹음 시간 상한(4시간)에 닿아 스스로 끝난 회차는 그 순간 매니저가 자리에 없어서,
   * 끝날 때 뜬 안내를 아무도 못 본다. 나중에 이 화면을 열었을 때 「자동으로
   * 끝났습니다」를 말할 자리가 이것이다.
   *
   * 모양은 새로 그리지 않고 **회색 안내 배너**(`ono-done-banner` 기본형 — 「대화 내용이
   * 확인되지 않았습니다」와 같은 모양)를 그대로 쓴다. 실패도 진행도 아닌 사실 통지라서다.
   * **안 넘기면 자리가 생기지 않는다** — 사람이 누른 종료에는 말할 것이 없다.
   */
  endNotice,
  /**
   * 끝난 뒤 30일 편집 (PW-1046 · 기획 §12 · 커트 2026-09-25).
   *
   * 셋 다 `{ until, saving, error, onSave }` 모양이다. `until` 은 «언제까지» 를 사람이
   * 읽는 날짜로 — 형식은 소비처가 정한다(시간대). `onSave` 는 Promise 를 돌려주고,
   * 거절하면 편집이 열린 채 남는다.
   *
   * **안 넘기면 [편집]이 없다** — 30일이 지났는지는 소비처가 판정해 거둔다. 아젠다·
   * 메모 카드는 그래도 읽기 전용으로 남는다(메모는 비었으면 안 그린다).
   *
   * - `agendaEdit.onSave(items, opened)` — 아젠다 전체(글 · 체크 · id 를 그대로 둔 배열)와 [편집]을 연 순간의 줄
   * - `managerNotesEdit.onSave(text)` — 매니저 메모
   * - `feedbackEdit.onSave({ strengths, sbi, support })` — 매니저 피드백 본문 세 항목
   */
  // 팀원이 적은 주제까지 합친 줄 (PW-4376). 안 넘기면 `session.agendaItems` 만 그린다.
  agendaRows,
  agendaEdit,
  managerNotesEdit,
  // 매니저 메모에서 앱이 붙인 제목 `[{ title, list? }]` (PW-4348). 안 넘기면 글을 그대로 그린다.
  managerNotesHeadings,
  feedbackEdit,
  /**
   * 회의 후 피드백 확정 (PW-1551 · oneonone-spec §8-2) — `{ confirmed: { strengths, sbi, support },
   * onConfirm(key), busyKey, error }`. 넘기면 항목마다 노랑(미확정)/초록(확정)이 그려지고, 확정 0개면
   * 공개 버튼이 꺼진다. 안 넘기면 예전 모습 그대로다.
   * `aiAuthored: { strengths, sbi, support }`(PW-2517) — 값이 false 인 칸은 미확정이어도 «AI 미확정» 딱지를 달지 않는다.
   */
  feedbackConfirm,
  /**
   * 제목 아래 팀원 줄의 딱지와 보조 글 (Figma 17556:24907). 시안은 이름 옆에 「P미팅」,
   * 아래에 «2026.04.08 · 수시 · 2026.03.06 – 2026.04.08» 를 둔다. 둘 다 호스트가 만든
   * 글이다 — 어떤 미팅 종류인지 · 어느 기간인지는 캔버스가 알 수 없다. 안 넘기면 안 그린다.
   */
  memberBadge = '',
  memberMeta = '',
  /**
   * OKR 자가 평가 (Figma 16954:15167) — `[{ id, kr, actual, self, discussed, note }]`.
   * `actual`·`self` 는 0~100. `discussed` 면 「미팅 중 논의됨」 딱지, `note` 는 아래 회색 한 줄.
   * 비면 섹션을 안 그린다.
   */
  okrSelf,
  /**
   * 역량 평가 비교 (Figma 16954:15284) — `[{ key, label, memberSelf, readyManager, doneFinal, draft }]`,
   * 값은 1~5. `draft` 가 하나라도 참이면 「AI 초안 — 반드시 검토 후 확정」 한 줄이 선다.
   * 비면 섹션을 안 그린다.
   */
  capabilities,
  /** `(key, value) => void` — 넘기면 DONE 칸을 눌러 1~5 를 고칠 수 있다. 안 넘기면 읽기 전용. */
  onCapabilityChange,
  onBack,
  /** 짚을 할 일 id (pivit-work PW-1356) — 액션 아이템 화면에서 이 할 일 제목을 눌러 왔을 때.
   *  액션아이템 칸의 그 줄로 내려가 1.5초 강조한 뒤 onActionFocusDone 을 부른다(한 번만). */
  focusActionId = null,
  onActionFocusDone,
}) {
  const L = mergeLabels(DEFAULT_LABELS, labels);
  // 피드백 편집 중인가. 훅이라 이른 반환보다 위에 둔다.
  const [feedbackEditOpen, setFeedbackEditing] = useState(false);
  // [나중에 처리] — 빨간 띠만 닫고 두 버튼을 요약 자리로 옮긴다. 다시 받아쓰기를 누르면 띠가 돌아온다 (policy §6.2-D R3 · pivit-work PW-4231).
  const [laterFor, setLaterFor] = useState(null);
  const feedbackEditable = typeof feedbackEdit?.onSave === 'function';
  // 기간이 닫히면(소비처가 feedbackEdit 을 거둠) 열려 있던 편집도 접힌다.
  const feedbackEditing = feedbackEditOpen && feedbackEditable;
  const I = { ...DEFAULT_ICONS, ...(icons || {}) };
  // 근거 발췌 → 전문 딥링크 (PW-327). 매니저는 자기 회차의 전문을 늘 보므로
  // `alwaysEnabled` 다 — `sttShared` 로 잠그면 자기가 공개하지 않은 회차에서
  // 자기 화면의 딥링크가 사라진다.
  //
  // 🔴 훅은 이른 반환(`!session`)보다 **위**에 있어야 한다. 아래로 내리면 회차가
  // 늦게 도착하는 렌더에서 훅 호출 수가 갈려 React 가 상태를 뒤섞는다.
  const transcript = useTranscriptJump(session, {
    alwaysEnabled: true,
    collapsed: true,
  });
  if (!session) return null;

  const host = hostOf(session, manager);
  // 요약이 이미 있으면 `stalled` 여도 확정 상태다 — 재시도로 받아 온 뒤 배너가
  // 계속 실패를 말하면 이미 나온 산출물이 가려진다.
  const rawBannerState = doneBannerState(session);
  // 한도로 건너뛴 요약(`summary.skippedNotice`)은 요약이 오기 전까지 띠 대신 요약 자리가 말한다 (PW-3780).
  const summarySkipped = (!!summary?.skippedNotice || !!summary?.none) && isDonePending(rawBannerState);
  // 만들고 있지 않은 회차(`summary.idle`)라도 받아쓰기 실패 · 대화 확인 안 됨 띠는 남긴다 — 그 띠가 [다시 시도](다시 받아쓰기) ·
  // [직접 입력]을 든다. 요약 자리 안내는 그대로 요약 카드에 둔다 (PW-4011).
  const bannerKept =
    summarySkipped && !!summary?.idle && (rawBannerState === 'failed' || rawBannerState === 'skipped-summarizing');
  const bannerState = bannerKept
    ? rawBannerState
    : summarySkipped
    ? 'summary-skipped'
    : // 「직접 입력」 저장 뒤 다시 만드는 요약이 끝내 안 오면(회차 상태는 `skipped` 그대로) 같은 실패 띠와
      // [다시 시도]로 바꾼다 — 안 그러면 «만들고 있습니다…»가 영원히 남는다 (PW-3738 로컬 확인 113).
      // AI 횟수 소진(체험 차단)은 호스트가 `regenerating` 을 끄고 넘긴다 — 여기서는 멈춤 + 다시 만드는 중만 본다.
      summary?.stalled && (isDonePending(rawBannerState) || !!manualEntry?.regenerating)
      ? 'summary-failed'
      : // 직접 입력한 글로 다시 만드는 동안은 «완료 · 처리 실패»가 아니라 «만들고 있습니다» (PW-4231). 회색 띠는 스스로 그렇게 말한다.
      manualEntry?.regenerating && !rawBannerState.startsWith('skipped')
      ? 'summarizing'
      : rawBannerState;
  const retryInSummary = bannerState === 'failed' && laterFor === session.id && !!transcription?.onRetry;
  const manualInBanner = bannerState === 'skipped' || bannerState === 'skipped-summarizing';

  const date = formatDate ? formatDate(heldAtOf(session)) : null;
  const duration =
    session.durationSec > 0 && formatDuration ? formatDuration(session.durationSec) : null;
  // 팀원 줄 아래 보조 글 — 호스트가 준 것이 먼저고, 없으면 예전처럼 길이만.
  const meta = memberMeta || duration;

  return (
    <div className="ono-done-view">
      <div className="ono-done-body">
        {/* 머리 (Figma 17556:24905) — 「1on1 • 날짜」 와 팀원 줄(아바타 48 · 이름 · 딱지 · 보조 글) */}
        <header className="ono-done-head" data-testid="ono-done-head">
          {onBack && (
            <button type="button" className="ono-mem-back" onClick={onBack}>
              <Icon src={I.back} size={14} color="currentColor" baseUrl={baseUrl} />
              {L.back}
            </button>
          )}
          <h1 className={`ono-done-head-title${titleHelp ? ' tvh-title-row' : ''}`}>
            {date
              ? fill(L.headTitle, { date })
              : memberName
                ? fill(L.title, { name: memberName })
                : L.titleNoName}
            {titleHelp}
          </h1>
          {(memberName || avatar) && (
            <div className="ono-done-head-member">
              {avatar}
              <div className="ono-done-head-info">
                <div className="ono-done-head-name-row">
                  <span className="ono-done-head-name">{memberName}</span>
                  {memberBadge && <StatusBadge tone="neutral" className="ono-done-badge is-pill">{memberBadge}</StatusBadge>}
                </div>
                {meta && <span className="ono-done-head-meta">{meta}</span>}
              </div>
            </div>
          )}
        </header>

      {endNotice && (
        <div className="ono-done-banner" data-testid="ono-done-end-notice">
          <Icon src={I.info} size={16} color="currentColor" baseUrl={baseUrl} />
          <span>{endNotice}</span>
        </div>
      )}

      {!retryInSummary && <AnalysisBanner
        state={bannerState}
        L={L}
        icons={I}
        baseUrl={baseUrl}
        retry={transcription}
        summaryRetry={summary}
        replay={replay}
        manualEntry={manualEntry}
        onLater={transcription?.disabled ? undefined : () => setLaterFor(session.id)}
      />}

      <StaleSummaryBanner staleSummary={staleSummary} L={L} icons={I} baseUrl={baseUrl} />

      <SummaryCard
        session={session}
        L={L}
        icons={I}
        baseUrl={baseUrl}
        pending={!summarySkipped && isDonePending(bannerState)}
        recordingPlayer={recordingPlayer}
        skipped={summarySkipped}
        skippedNotice={summarySkipped ? summary.skippedNotice : null}
        skippedHint={summarySkipped && !!summary?.hint}
        headerAction={summaryTranslate?.action}
        notice={summaryTranslate?.notice}
        belowNotice={summary?.belowNotice}
        manualEntry={manualInBanner || manualEntry?.readOnly ? null : manualEntry}
        retry={retryInSummary ? { ...transcription, onRetry: () => { setLaterFor(null); transcription.onRetry(); } } : null}
      />

      <OkrSelfCard rows={okrSelf} L={L} icons={I} baseUrl={baseUrl} />

      <CapabilityCard
        rows={capabilities}
        deltaFrom="readyManager"
        onChange={onCapabilityChange}
        L={L}
        icons={I}
        baseUrl={baseUrl}
      />

      <SentimentCard session={session} L={L} icons={I} baseUrl={baseUrl} />

      {/* 아젠다·매니저 메모 — 끝난 뒤 30일 동안 고친다 (PW-1046). 예전엔 [미팅 완료]
          순간 이 두 칸이 사라져, 서버는 30일까지 받는데 고칠 자리가 없었다. */}
      <DoneAgendaCard
        items={agendaRows ?? session.agendaItems}
        L={L}
        icons={I}
        baseUrl={baseUrl}
        edit={agendaEdit}
      />

      {(managerNotesEdit?.onSave || session.managerNotes?.trim()) && (
        <EditableNotesCard
          title={L.managerNotesTitle}
          value={session.managerNotes ?? ''}
          placeholder={L.managerNotesPlaceholder}
          emptyText={L.notesEmpty}
          icon={I.memo}
          L={L}
          icons={I}
          baseUrl={baseUrl}
          edit={managerNotesEdit}
          headings={managerNotesHeadings}
          testid="ono-done-manager-notes"
        />
      )}

      {/* 피드백이 없는 회차에는 공개할 것도 없다 — 카드 자체를 그리지 않는다. */}
      {has(session.managerFeedback) && (
        <div className="ono-done-group" data-testid="ono-done-feedback">
          {/* 묶음 이름표 줄 (16954:15207) — 오른쪽에 공개 여부 · 「공개 후 수정됨」 · [편집] */}
          <div className="ono-done-eyebrow-row">
            <span className="ono-done-eyebrow">{L.feedbackSection}</span>
            <span className="ono-done-eyebrow-side ono-done-share-row">
              {session.feedbackEditedAfterShareAt && (
                <StatusBadge tone="neutral" className="ono-done-badge" data-testid="ono-feedback-edited-after-share">
                  {L.feedbackEditedAfterShare}
                </StatusBadge>
              )}
              <StatusBadge
                className={`ono-done-share-badge${session.isShared ? ' is-on' : ''}`}
                data-testid="ono-done-share-badge">
                {session.isShared ? L.shareOn : L.shareOff}
              </StatusBadge>
              {feedbackEditable && !feedbackEditing && (
                <EditBadge
                  L={L}
                  until={feedbackEdit.until}
                  onEdit={() => setFeedbackEditing(true)}
                  testid="ono-done-feedback-edit"
                />
              )}
            </span>
          </div>
          {feedbackEditing ? (
            <FeedbackEditor
              session={session}
              L={L}
              icons={I}
              baseUrl={baseUrl}
              edit={feedbackEdit}
              onDone={() => setFeedbackEditing(false)}
            />
          ) : (
            <DoneFeedbackList
              session={session}
              managerName={host.name}
              L={L}
              icons={I}
              baseUrl={baseUrl}
              jump={transcript.jump}
              {...(feedbackEvidence || {})}
              confirm={feedbackConfirm}
            />
          )}
          {share && (
            <ShareControl
              shared={!!session.isShared}
              memberName={memberName}
              L={L}
              share={share}
              confirmedCount={
                feedbackConfirm
                  ? session.managerFeedback.filter((f) => feedbackConfirm.confirmed?.[f.key]).length
                  : null
              }
              unconfirmedCount={
                feedbackConfirm
                  ? session.managerFeedback.filter((f) => !feedbackConfirm.confirmed?.[f.key]).length
                  : 0
              }
            />
          )}
        </div>
      )}

      {/* Recognition & 피드백 묶음 (16954:15356) — 액션 아이템 · 다음 원온원 사전 메모 */}
      <div className="ono-done-group" data-testid="ono-done-recognition">
        <div className="ono-done-eyebrow-row">
          <span className="ono-done-eyebrow">{L.recognitionSection}</span>
        </div>
        <div className="ono-done-group-body">
          <ActionItemsCard
            session={session}
            L={L}
            icons={I}
            baseUrl={baseUrl}
            actions={actions}
            focusActionId={focusActionId}
            onActionFocusDone={onActionFocusDone}
          />

          <NextMemoCard
            value={session.nextPreMemo ?? ''}
            L={L}
            icons={I}
            baseUrl={baseUrl}
            memo={memo}
          />
        </div>
      </div>

      <TranscriptPreview
        session={session}
        L={L}
        icons={I}
        baseUrl={baseUrl}
        jumpBinding={{
          open: transcript.open,
          onOpenChange: transcript.setOpen,
          containerRef: transcript.containerRef,
          hit: transcript.hit,
        }}
        speakerEdit={speakerEdit}
      />
      </div>

      {/* 푸터 (Figma 17590:23928) — brand 「다음 원온원 예약하기」 · 테두리 「Slack 알림 발송」
          `booking={null}` 이면 예약 버튼을 그리지 않는다 — 지금은 담당이 아닌 팀원과의 지난 회차라 새로 잡을 수 없을 때(pivit-work PW-3103).
          비활성으로 두지 않고 안내 글도 붙이지 않는다(매니저 화면 1on1 버튼과 같은 모양). 둘 다 없으면 빈 띠가 남지 않게 푸터째 뺀다. */}
      {(booking !== null || slack) && (
      <div className="ono-done-footer">
        {booking !== null && (<>
        <button
          type="button"
          className={`ono-done-book${booking?.done ? ' is-done' : ''}`}
          data-testid="ono-done-book"
          onClick={() => {
            if (booking?.done) return;
            booking?.onBook?.();
          }}
        >
          {/* 기획 «📅 다음 1on1 …»의 달력 표시 — 이모지 대신 같은 화면 아이콘 묶음의 달력(pivit-work PW-2638). */}
          <Icon src={booking?.done ? I.check : I.calendar} size={16} color="currentColor" baseUrl={baseUrl} />
          {booking?.done ? L.bookNextDone : booking?.nextLine ? L.bookNextSeparate : L.bookNext}
          {/* 요금제 자물쇠 배지(pivit-work PW-3260 · 무료 1on1 을 다 씀 · 1on1 policy §21.4) — 누르면 무엇을 할지는 `onBook` 이 정한다. 안 넘기면 지금과 같다. */}
          {booking?.badge && !booking?.done && (
            <span data-testid="ono-done-book-badge" style={{ display: 'inline-flex', marginLeft: 'var(--spacing-xs)' }}>{booking.badge}</span>
          )}
        </button>
        {/* 반복으로 다음 회차가 이미 잡혀 있으면 버튼 아래 회색 한 줄 (pivit-work PW-2638 · oneonone-spec §13-3 «DONE 다음 단계»). */}
        {booking?.nextLine && !booking?.done && (
          <p className="tl-event-helper" data-testid="ono-done-book-next-line">{booking.nextLine}</p>
        )}
        </>)}

        {slack && (
          <>
            <button
              type="button"
              className={`ono-done-notify${slack.done ? ' is-done' : ''}`}
              data-testid="ono-done-notify-slack"
              disabled={!!slack.disabled || !!slack.busy}
              onClick={() => {
                if (slack.disabled || slack.done || slack.busy) return;
                slack.onSend?.();
              }}
            >
              {slack.done && <Icon src={I.check} size={16} color="currentColor" baseUrl={baseUrl} />}
              {slack.done
                ? L.notifySlackDone
                : slack.busy
                  ? L.notifySlackBusy
                  : L.notifySlack}
            </button>
            {slack.error && (
              <p
                className="ono-done-inline-error"
                role="alert"
                data-testid="ono-done-notify-slack-error"
              >
                {SLACK_ERROR_LABEL[slack.error]
                  ? L[SLACK_ERROR_LABEL[slack.error]]
                  : L.notifySlackFailed}
              </p>
            )}
          </>
        )}
      </div>
      )}
    </div>
  );
}
