import { useAiDraftLifecycle } from '../shared/useAiDraftLifecycle.js';
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useAiClickGate } from './useAiClickGate.js';
import StatusBadge from '../shared/StatusBadge.jsx';
import Icon from '../shared/Icon.jsx';
import AiMark from '../shared/AiMark.jsx';
import { AlertTriangleGlyph, CheckGlyph } from '../shared/lineIcons.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import SearchSelect from '../shared/SearchSelect.jsx';
import Button from '../shared/Button.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { appFailureText, isNotifiedFailure } from '../shared/notifiedFailure.js';
import TextInput from '../shared/TextInput.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import OkrMemberPicker from './OkrMemberPicker.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import OkrParentKrLinks from './OkrParentKrLinks.jsx';
import { parentKrCandidates } from './parentKrCandidates.js';
import { uiText } from '../shared/uiLocale.js';

/**
 * OkrSetupWizardModal — OKR 설정 마법사 (Backward Looking).
 *
 * 시안 pivit-specs okr-setup-wizard.jsx 를 정본에 포팅.
 * 단계: ① 미래 구술 → ② AI Objective 도출·확인 → ③ AI KR 추출·검토 → ④ 정합성 확인(조직 단위) → 저장.
 * (정책서 v2.1 · PW-734 — 구술에서 Objective 를 먼저 확정하고, 그 문장을 재료로 KR 을 뽑는다.)
 *
 * 🔴 단위는 마법사 안에서 고르지 않는다 — **연 화면이 단위다** (정책서
 * screen-okr-setup-wizard §2A · 시안 okr-app.jsx `ScopeContext`/`BlockedBody`).
 *  - scope      — 진입 단위(고정). 구술 예시·저장 level 에 쓴다.
 *  - scopeCard  — 1단계 「단위 고정」 카드 문구 { label, desc, badge } (§2A.3).
 *  - targets    — 같은 계층 안의 대상 조직 [{ id, name }]. 1개면 이름만, 2개 이상이면 셀렉트.
 *  - blocked    — 쓸 수 없는 진입이면 { title, desc } — 본문 대신 사유 카드 + [닫기] (§2A.4).
 *  - showAlignment — 정합성 단계를 그릴지. 개인 단위·구성원은 3단계다(§2 · §7).
 *
 * AI/저장은 소비자 콜백으로 배선한다 — 전부 고른 대상 조직(targetId)을 함께 받는다:
 *  - onDeriveObjective(scope, narrative, targetId) → Promise<{ objective: { title } }>
 *  - onExtractKrs(scope, narrative, objective, targetId) → Promise<{ keyResults: [{title,type,targetValue,unit}] }>
 *  - alignmentPath — 4단계 위쪽 계층 한 줄의 마디(정책서 §3-4 · 예: ['전사', '본부(프로덕트본부)', '팀', '개인']). 없으면 그리지 않는다.
 *      조회가 오면 마지막 마디를 그 결과의 peopleLabel(«개인 (25명)»)로 바꾼다 (pivit-work PW-4429).
 *  - onFetchAlignment(scope, targetId) → Promise<{ members, emptyMessage?, peopleLabel? }>
 *      members[].note — 미정렬 사유 문구(소비자가 번역·조합해 넘긴다. 예: 「상위 OKR 미연결 · 플랫폼팀」)
 *      members[].canBookOneOnOne — false 면 그 사람에게 [1:1 예약] 을 두지 않는다. 조치할 사람이
 *        본인이 아닌 사유(「상위 OKR 미연결」)가 그렇다 (pivit-specs 마법사 정책서 §3-4 · PW-729).
 *      members[].alignedLabel — 「정렬 n / N KR」 보조 표시(소비자가 번역해 넘긴다). 없으면 그 줄을 그리지 않는다
 *        (정책서 §3-4 구성원 정렬도 카드 · 시안 okr-app.jsx `StepAlignment` · PW-1506).
 *      emptyMessage — 판정할 수 없을 때(그 단위에 저장된 KR 이 없음) 사람 목록 대신 보일 문구.
 *  - onSubmit({ level, objective, krs, targetId }) → OKR 생성. krs[].ownerId — 고른 KR 담당자(없으면 '').
 *
 * KR 담당자 (선택 · 정책서 §3-3 KR 행 「지표명/현재/목표/단위/담당자/삭제」 · PW-1506):
 *  - members — [{ id, name, role?, avatar?, color? }]. 일반 작성 창(OkrComposeFullModal)과 같은 목록·같은 고르기 부품.
 *      비어 있으면 담당자 칸을 그리지 않는다 — 고를 사람이 없는 빈 칸을 남기지 않는다.
 *  - selfId — 새 KR(직접 추가·AI 추출)의 담당자 기본값. 일반 작성 창과 같다.
 *
 * 제목·되돌리기 (선택):
 *  - title — 창 제목. 기본 「OKR 설정」. 소비자가 단위를 넣어 준다(`OKR 설정 마법사 · 팀 OKR` · okr-policy §1.4.1).
 *  - initialState — 마지막으로 알린 상태로 다시 연다 { step, narrative, objective, objConfirmed, krs, krsConfirmed, visionImage }.
 *  - onStateChange(state) — 위 모양이 바뀔 때마다 알린다. 4단계 [1:1 예약]으로 화면을 떠났다가
 *      뒤로 돌아왔을 때 진행도를 되살리는 데 쓴다(마법사 정책서 §8 「Step 4 1on1 예약 후 뒤로가기」).
 *
 * 회사 컨텍스트 (선택 · 마법사 정책서 §3-0, 시안 okr-app.jsx `WizardScreen`):
 *  - contextEntry — { title, badge, desc, action }. 단계 칩 위 진입 배너. 소비자가 어드민에게만 넘긴다.
 *  - contextNotice — { text, hint, action? }. 1단계 맨 위 «컨텍스트 미설정» 안내(경고 아님). 소비자가
 *      미설정일 때만 넘기고, 어드민에게만 action(버튼 문구)을 싣는다.
 *  - onOpenContext() — 위 둘의 버튼을 누르면 부른다(컨텍스트 설정 화면으로 보낸다).
 *  - contextAppliedLabel — onExtractKrs 결과에 `contextApplied: true` 가 오면 KR 초안 머리에 붙일 배지 문구.
 *  막지 않는다 — 컨텍스트가 없어도 마법사는 그대로 진행된다.
 *
 * 문구 (선택 · pivit-work 영어 화면):
 *  - labels — 창 안 글자 묶음. 넘긴 키만 덮고 나머지는 아래 DEFAULT_LABELS(종전 한국어) 그대로다.
 *      `{{name}}` 자리는 부품이 채운다(남은 글자 수·합계 등). ✓·✦·+ 글리프는 부품이 붙이고 라벨에는 글자만 들어온다
 *      (소비자 번역 번들의 글리프 금지 검사 때문 · OkrComposeFullModal 과 같은 약속).
 *
 * AI 버튼 자리 안내 (선택 · 마법사 정책서 §5 · okr-policy §5.5A · 체험 AI 소진):
 *  - onAiError(at, error) — AI 콜백이 실패하면 먼저 부른다(at = 'vision' | 'objective' | 'krs').
 *      `true` 를 돌려주면 소비자가 그 실패를 안내로 대신한 것이라 아래 빨간 실패 문구를 띄우지 않는다.
 *  - aiNotice — { at, content } | null. 그 버튼 바로 아래에 content(노드)를 그린다. 한 번에 하나다.
 *  - onAiClick(at) — AI 버튼을 누르면 가장 먼저 부른다(at 은 onAiError 와 같다). `true` 를 돌려주면 소비자가 그 누름을
 *      안내로 대신한 것이라 기다리는 표시·AI 콜백을 모두 건너뛴다(TC-OKR-145 «로딩 스피너 없음» · pivit-work PW-3343).
 *  버튼은 숨기지도 잠그지도 않는다 — 직접 입력·저장은 그대로다.
 *
 * 미래 구술 AI 초안 (선택 · pivit-specs okr-policy §2I.3 · 마법사 정책서 §3-1 · §6-3A — pivit-work PW-3881):
 *  - onDraftNarrative(scope, targetId) → Promise<{ narrative }>. 주면 1단계 구술 칸 위에 [AI로 구술 초안]을 그린다.
 *      결과는 구술 칸에 노란 초안(미확인) + [확인]으로 들어가고, 확인 전에는 [다음]이 막힌다. 고쳐도 확인 전까지 초안이다.
 *      칸에 이미 글이 있으면 바로 덮지 않고 «바꾸기 / 취소»를 먼저 묻는다. AI 안내·실패는 위 onAiClick·onAiError(at = 'narrative').
 * 상위 KR 연결 (선택 · 마법사 정책서 §3-3 «상위 KR 연결 칸» — pivit-work PW-4426):
 *  - parentKrs — { status: 'loading' | 'failed' | 'ready', groups, addLabel, emptyLabel, failedLabel, onRetry } | null.
 *      주면 3단계 KR 줄마다 «상위 KR 연결 (선택)» 칸을 그린다. 전사 마법사는 null. groups 는 고른 대상 조직의 바로 위
 *      단위 KR 이고 모양은 작성 창 미니맵과 같다. 고른 값은 KR 의 parentKrIds 로 onSubmit 에 실린다.
 *      대상 조직이 바뀌거나 이어서 열어 후보에 없는 연결이 생기면 그 연결만 뺀다(§8).
 *  - narrativeAiDisabledReason — 문자열이면 버튼을 끄고 그 글을 툴팁으로(재료가 없을 때).
 */
const DEFAULT_SCOPE_CARD = {
  individual: { label: '개인 OKR', desc: '내 OKR을 직접 설계', badge: '단위 고정' },
  team: { label: '팀 OKR', desc: '팀 단위 OKR: 팀장 권한', badge: '단위 고정' },
  company: { label: '전사 OKR', desc: '회사 전체 OKR: 어드민', badge: '단위 고정' },
};

/** 창 안 글자 기본값 — 시안 그대로의 한국어. 소비자가 `labels` 로 덮는다. */
const DEFAULT_LABELS = {
  // 단계 칩
  stepNarrative: '미래 구술',
  stepNarrativeDesc: '12/31 모습',
  stepObjective: 'Objective',
  stepObjectiveDesc: '한 문장 도출',
  stepKrs: 'KR 추출',
  stepKrsDesc: '측정 결과',
  stepAlignment: '정합성 확인',
  stepAlignmentDesc: '조직장',
  // 1단계 구술 칸 예시 — 진입 단위마다 다르다
  narrativePlaceholderIndividual: '12월 31일, 나는 PALBIT 프론트엔드의 메인 컨트리뷰터로 자리잡았고,\n주요 화면 12개의 성능 점수를 90점 이상으로 끌어올렸다.',
  narrativePlaceholderTeam: '12월 31일, 우리 팀은 고객 …개사·매출 …억을 달성했고, NRR …%를 유지한다.',
  narrativePlaceholderCompany: '12월 31일, 우리 회사는 ARR …억·고객 …개사를 확보하고 시리즈 A 를 마무리했다.',
  // 실패
  krsFailed: 'AI 생성 실패. 다시 시도해주세요.',
  objectiveStale: 'Objective 를 고치거나 확인해 AI 초안을 넣지 않았습니다. 다시 눌러 주세요.',
  krsStale: 'KR 을 고치거나 확인해 AI 추출 결과를 넣지 않았습니다. 다시 눌러 주세요.',
  objectiveFailed: 'AI 생성 실패. 다시 시도해주세요.',
  krsEmptyResult: '예시를 더 구체적으로 작성해보세요',
  saveFailed: '저장에 실패했습니다. 잠시 후 다시 시도해주세요.',
  visionFailed: '비전 이미지 생성에 실패했습니다. 잠시 후 다시 시도해주세요.',
  // 발 줄 — `{{remaining}}` 남은 글자 수, `{{check}}` 확인 표시(✓), `{{step}}`·`{{total}}` 단계
  hintNarrativeMore: '미래 모습을 {{remaining}}자 더 입력하세요 (최소 30자)',
  hintNarrativeConfirm: 'AI 구술 초안을 확인({{check}})해야 다음으로 진행됩니다',
  // [AI로 구술 초안] (pivit-specs okr-policy §2I.3 · 마법사 정책서 §6-3A — pivit-work PW-3881)
  narrativeAi: 'AI로 구술 초안',
  narrativeReplaceAsk: '지금 쓴 구술을 AI 초안으로 바꿉니다',
  narrativeReplace: '바꾸기',
  narrativeReplaceCancel: '취소',
  narrativeFailed: 'AI 생성 실패. 다시 시도해주세요.',
  hintObjectiveGenerate: 'AI로 Objective 초안을 생성하세요',
  hintObjectiveConfirm: 'Objective 초안을 확인({{check}})해야 다음으로 진행됩니다',
  hintKrsGenerate: 'AI로 KR 초안을 생성하세요',
  hintKrsConfirm: 'KR 초안을 확인({{check}})해야 다음으로 진행됩니다',
  stepCounter: 'STEP {{step}} / {{total}}',
  prev: '이전',
  next: '다음',
  submit: 'OKR 확정 저장',
  saving: '저장 중…',
  generating: '생성 중…',
  // 1단계
  step1Eyebrow: 'STEP1 - Backward Looking',
  step1Question: '12월 31일, 어떤 모습이 되어 있을까요?',
  step1Desc: '숫자·고객·팀·매출 무엇이든 좋아요. 12월의 자신을 인터뷰한다고 생각하고 과거형으로 적어주세요. 이 문장이 KR 초안과 Objective 요약의 재료가 됩니다.',
  narrativeAria: '미래 구술',
  // `{{count}}` 지금 글자 수, `{{max}}` 한도
  narrativeTip: '팁: 과거형으로 작성할수록 KR 추출이 더 정확해집니다. ({{count}} / {{max}}자)',
  visionTitle: '비전 이미지 (선택)',
  visionDesc: '구술 내용을 시각화한 비전 이미지를 생성합니다.',
  visionGenerate: 'AI 비전 이미지 생성',
  visionAlt: 'AI 비전 이미지',
  // 2단계
  step2Eyebrow: 'STEP2 - Objective',
  step2Question: '구술을 한 문장 Objective로 정리합니다',
  objectiveGenerate: 'AI로 Objective 작성',
  objectiveRegenerate: '다시 작성',
  draftConfirmed: '확인됨',
  draftAi: 'AI 초안 (미확인)',
  // `{{count}}` KR 개수
  draftAiCount: 'AI 초안 (미확인) · {{count}}개',
  confirm: '확인',
  confirmAll: '전체 확인',
  objectiveAria: 'Objective',
  objectivePlaceholder: 'Objective 를 직접 입력하거나 위 버튼으로 AI 생성하세요.',
  narrativeSourceTitle: '근거가 된 미래 구술',
  // 처음부터 직접 쓴 Objective 면 구술에서 뽑았다고 말하지 않는다 (정책서 §3-2 · pivit-work PW-4420)
  narrativeSourceTitleManual: '1단계에서 쓴 미래 구술',
  narrativeEmpty: '(구술 미입력)',
  // 3단계
  step3Eyebrow: 'STEP3 - Key Results',
  step3Question: 'Objective를 무엇으로 측정할지 정합니다',
  krsGenerate: 'AI로 KR 추출',
  krsRegenerate: 'AI로 다시 추출',
  objectiveLabel: 'Objective',
  objectiveUnset: '(Objective 미확정)',
  krAdd: 'KR 직접 추가',
  krTitlePlaceholder: '지표명',
  krTitleAria: 'KR 지표명',
  krRemove: 'KR 삭제',
  current: '현재',
  currentAria: '현재값',
  // «완료 여부» KR 의 «현재» 고르기 (okr-policy §4.2 · pivit-work PW-3791)
  binaryNotDone: '미완',
  binaryDone: '완료',
  target: '목표',
  targetAria: '목표값',
  unit: '단위',
  krOwner: 'KR 담당자',
  ownerPlaceholder: '담당자',
  ownerSearchPlaceholder: '이름 검색...',
  // 담당자 검색칸 접근성 이름. 비우면 고르기 부품 기본(「KR 담당자 검색」)
  ownerSearchAriaLabel: '',
  ownerNoResult: '검색 결과 없음',
  ownerNone: '선택 안 함',
  parentKr: '상위 KR 연결 (선택)',
  parentKrLoading: '불러오는 중…',
  parentKrRemove: '연결 해제',
  parentKrUnknown: '연결된 상위 KR',
  // 4단계
  step4Eyebrow: 'STEP4 - Alignment',
  step4Question: '팀원들의 OKR 정렬도를 확인합니다',
  step4Desc: '미정렬 팀원에게는 1on1을 예약할 수 있습니다. (정렬 = 팀 OKR 을 상위로 연결한 개인 OKR)',
  alignmentLoading: '정합성 조회 중…',
  alignmentFailed: '정합성 현황을 불러오지 못했습니다.',
  retry: '다시 시도',
  alignmentEmpty: '팀원이 없습니다.',
  alignedOk: '정합성 정상',
  aligned: '정렬됨',
  unaligned: '미정렬',
  bookOneOnOne: '1on1 예약',
};
/** `{{name}}` 자리를 값으로 바꾼다 — 소비자가 i18n 문구를 보간 없이 그대로 넘길 수 있게. */
const fill = (text, vars) =>
  Object.entries(vars).reduce((out, [k, v]) => out.split(`{{${k}}}`).join(String(v)), String(text));
const NARRATIVE_PLACEHOLDER_KEY = {
  individual: 'narrativePlaceholderIndividual',
  team: 'narrativePlaceholderTeam',
  company: 'narrativePlaceholderCompany',
};

const NARRATIVE_MAX = 2000;

// 순서는 정책서 v2.1 §1 — 미래 구술 → Objective → KR 추출 (PW-734). 글자는 labels 의 `step*` 키.
const BASE_STEPS = [
  { key: 'narrative', label: 'stepNarrative', desc: 'stepNarrativeDesc' },
  { key: 'objective', label: 'stepObjective', desc: 'stepObjectiveDesc' },
  { key: 'krs', label: 'stepKrs', desc: 'stepKrsDesc' },
];
const ALIGNMENT_STEP = { key: 'alignment', label: 'stepAlignment', desc: 'stepAlignmentDesc' };

/** 실패 글은 본문 맨 끝이라 긴 단계에서는 화면 밖에 뜬다 — 뜨는 순간 보이는 데까지 내린다(pivit-work PW-4426). */
const scrollToError = (el) => { el?.scrollIntoView?.({ block: 'nearest' }); };

let seq = 0;
const nextId = () => { seq += 1; return `wz-${seq}`; };

/** 기다리는 동안 내용을 쓴 KR 인가 — 빈 줄을 더한 것은 세지 않는다(pivit-work PW-4443). */
const typedKr = (now, before) =>
  before
    ? ['title', 'target', 'current', 'unit', 'ownerId'].some((f) => String(now[f] ?? '') !== String(before[f] ?? ''))
    : !!(now.title.trim() || Number(now.target) || Number(now.current) || String(now.unit ?? '').trim());

/** 기다리는 동안 확인했거나, 확인한 채 다음 단계로 간 글인가 — 확인한 글을 뒤늦은 AI 글이 바꾸지 않는다. */
const keptSince = (now, atClick, key) => now[key] && (!atClick[key] || now.step > atClick.step);

/** 기다린 뒤에 «지금» 값을 읽는다 — 그 사이 다시 그려져도 같은 함수로 마지막 값을 준다. */
function useLatestGetter(value) {
  const ref = useRef(value);
  useLayoutEffect(() => {
    ref.current = value;
  });
  return useCallback(() => ref.current, []);
}

export default function OkrSetupWizardModal({
  icons,
  baseUrl = '',
  onClose,
  readOnly = false,
  readOnlyLabel = '',
  scope = 'individual',
  scopeCard,
  targets = [],
  targetId,
  onTargetChange,
  targetLabel = '대상 조직',
  blocked = null,
  closeLabel = uiText('닫기', 'Close'),
  showAlignment = scope !== 'individual',
  onExtractKrs,
  onDeriveObjective,
  onSubmit,
  alignmentPath,
  onFetchAlignment,
  onBookOneOnOne,
  // 비전 이미지 생성 (선택): (scope, narrative) → Promise<{ imageUrl }>.
  // 안 넘기면 «비전 이미지» 상자를 통째로 그리지 않는다 — 눌러도 아무 일 없는 버튼을 남기지 않는다 (PW-1552).
  onGenerateVision,
  title = 'OKR 설정',
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2430). 안 주면 지금과 같다. */
  titleHelp,
  initialState,
  onStateChange,
  contextEntry = null,
  contextNotice = null,
  onOpenContext,
  contextAppliedLabel = '',
  onAiError,
  aiNotice = null,
  onAiClick,
  onDraftNarrative,
  narrativeAiDisabledReason = null,
  // 제목 칸 길이 한도 — 서버 INPUT_LIMITS 와 같은 값을 앱이 넘긴다(저장 컬럼 255 · PW-1505). 안 주면 안 막는다(데모).
  objectiveTitleMaxLength,
  krTitleMaxLength,
  members = [],
  // KR 담당자 고르기를 서버에서 찾고 나눠 받을 때 (pivit-work PW-1137) — OkrMemberPicker 에 그대로 넘긴다
  // ({ onQueryChange, results, loading, loadError, onRetry, hasMore, onLoadMore, loadingLabel, loadErrorLabel, retryLabel }).
  // 안 주면 지금과 같다(members 를 이 창이 거른다).
  memberSearch,
  parentKrs = null,
  // 후보를 불러오는 중이거나 불러오지 못했을 때 이미 건 상위 KR 의 이름 — 모양은 작성 창 parentKrNames 와 같다.
  parentKrNames,
  selfId = '',
  // 3단계 KR 0건 안내 — 앱이 화면 언어로 넘긴다(pivit-work PW-1510).
  krsEmptyHint = '위 버튼을 눌러 AI 추천 KR을 받아보세요. Objective가 구체적일수록 더 정확한 KR이 추출됩니다.',
  // 2단계 「근거가 된 미래 구술」 제목 아래 설명 — 앱이 화면 언어로 넘긴다(PW-2219).
  narrativeSourceDesc = '이 문장에서 Objective 를 뽑았습니다.',
  // 창 안 나머지 글자 — 위 DEFAULT_LABELS 를 키별로 덮는다(pivit-work 영어 화면).
  labels,
}) {
  const L = { ...DEFAULT_LABELS, ...labels };
  const init = initialState ?? {};
  const [step, setStep] = useState(init.step ?? 1);
  const card = scopeCard ?? DEFAULT_SCOPE_CARD[scope] ?? DEFAULT_SCOPE_CARD.team;
  const [narrative, setNarrative] = useState(init.narrative ?? '');
  // 구술 칸이 AI 초안인가 — null(직접 씀) | 'draft'(미확인 · 노랑) | 'confirmed'(초록) (§2I.3)
  const [narrativeAi, setNarrativeAi] = useState(init.narrativeAi ?? null);
  const [narrativeLoading, setNarrativeLoading] = useState(false);
  const [askReplace, setAskReplace] = useState(false);
  const [krs, setKrs] = useState(() => {
    const restored = init.krs ?? [];
    // 되살린 KR 의 id 와 새로 더할 KR 의 id 가 겹치지 않게 번호를 그 뒤로 민다.
    for (const k of restored) {
      const n = Number(String(k.id).replace(/^wz-/, ''));
      if (Number.isFinite(n) && n > seq) seq = n;
    }
    return restored;
  });
  const [krsConfirmed, setKrsConfirmed] = useState(init.krsConfirmed ?? false);
  // 마지막 KR 추출에 확인한 회사 컨텍스트가 실렸나 — 배지 근거(정책서 §3-3 표).
  const [krsContextApplied, setKrsContextApplied] = useState(init.krsContextApplied ?? false);
  const [krsLoading, setKrsLoading] = useState(false);
  const [objective, setObjective] = useState(init.objective ?? '');
  const [objConfirmed, setObjConfirmed] = useState(init.objConfirmed ?? false);
  // AI 를 기다리는 동안 직접 고친 Objective·KR 은 덮지 않는다 — 도착한 때의 값과 누른 때의 값을 대 본다(pivit-work PW-4443).
  // 사람이 상위 KR 연결을 더하거나 뗀 횟수 — 지워진 연결이 저절로 빠진 것과 가른다(pivit-work PW-4426).
  const [linkEdits, setLinkEdits] = useState(0);
  const typedNow = useLatestGetter({ step, objective, krs, objConfirmed, krsConfirmed, linkEdits });
  const [aiObjective, setAiObjective] = useState(init.aiObjective ?? null);
  const [aiKrs, setAiKrs] = useState(init.aiKrs ?? null);
  const [aiObjectiveRevision, setAiObjectiveRevision] = useState(init.aiObjectiveRevision ?? 0);
  const [aiKrsRevision, setAiKrsRevision] = useState(init.aiKrsRevision ?? 0);
  const [parentKrsDropped, setParentKrsDropped] = useState(init.parentKrsDropped ?? false);
  const [targetMoved, setTargetMoved] = useState(false);
  // AI 글이 Objective 칸에 들어온 적이 있나 — 한 번 들어오면 지우고 새로 써도 AI 초안이다. 없으면 처음부터 직접 쓴 글이라
  // AI 표시도 [확인]도 없다(정책서 §3-2 · pivit-work PW-4420).
  const objectiveFromAi = aiObjectiveRevision > 0;
  const objectiveByHand = !objectiveFromAi && !!objective.trim();
  useAiDraftLifecycle('okr_wizard_objective', aiObjective ? [{ key: 'objective', revision: aiObjectiveRevision, original: aiObjective, text: objective, confirmed: objConfirmed }] : []);
  useAiDraftLifecycle('okr_wizard_krs', aiKrs ? [{ key: 'krs', revision: aiKrsRevision, original: aiKrs, text: krs.length ? JSON.stringify(krs.map(({ title, type, target, unit }) => ({ title, type, target, unit }))) : '', confirmed: krsConfirmed }] : []);
  const [objLoading, setObjLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  // retry — 실패 글 옆 [다시 시도]가 다시 부를 AI 단계('objective' | 'krs'). 그 단계를 떠났으면 버튼을 안 그린다(정책서 §3-2 · §3-3).
  const [failure, setFailure] = useState({ text: null, retry: null });
  const error = failure.text;
  const setError = (text, retry = null) => setFailure({ text, retry });
  const [alignment, setAlignment] = useState(null);
  // 정합성 조회 실패 — 4단계 안에서 말하고 [다시 시도]로 다시 묻는다(pivit-work PW-1792).
  // 앞 단계 초안은 그대로다.
  const [alignmentFailed, setAlignmentFailed] = useState(false);
  const [alignmentNonce, setAlignmentNonce] = useState(0);
  const [visionImage, setVisionImage] = useState(init.visionImage ?? null);
  const [visionLoading, setVisionLoading] = useState(false);

  // 정합성 확인은 조직 단위 전용 — 개인 단위·구성원은 스텝 칩 자체를 그리지 않는다(§2).
  const steps = useMemo(
    () => (showAlignment ? [...BASE_STEPS, ALIGNMENT_STEP] : BASE_STEPS),
    [showAlignment],
  );
  const stepKey = steps[step - 1]?.key;

  // 알림 함수가 바뀌었다고 다시 알리지 않는다 — 상태가 바뀔 때만 알린다.
  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => { onStateChangeRef.current = onStateChange; }, [onStateChange]);
  useEffect(() => {
    onStateChangeRef.current?.({ step, narrative, narrativeAi, objective, objConfirmed, krs, krsConfirmed, krsContextApplied, visionImage, aiObjective, aiKrs, aiObjectiveRevision, aiKrsRevision, parentKrsDropped });
  }, [step, narrative, narrativeAi, objective, objConfirmed, krs, krsConfirmed, krsContextApplied, visionImage, aiObjective, aiKrs, aiObjectiveRevision, aiKrsRevision, parentKrsDropped]);

  // 후보에 없는 상위 KR 연결은 뺀다 — 대상 조직을 바꿨거나(§8) 이어서 여는 사이 그 KR 이 지워졌다(pivit-work PW-4426).
  // 그리는 중에 맞춘다: 빼고 나면 남는 것이 없어 한 번에 멈추고, 빠질 연결이 한 번도 화면에 안 나온다.
  // 대상을 바꿔 빠진 것이 아니면 지워진 것이다 — 저장할 때 앱이 알리도록 기억한다(§8 «연결한 상위 KR 이 지워짐»).
  // 대상을 바꾼 뒤 후보를 불러오지 못하면 새 조직의 KR 인지 가릴 수 없어 모두 뺀다.
  const pickableKrs = parentKrs?.status === 'ready' ? new Set(parentKrCandidates(parentKrs.groups).map((c) => c.krId))
    : parentKrs?.status === 'failed' && targetMoved ? new Set()
      : null;
  if (pickableKrs) {
    if (krs.some((k) => k.parentKrIds?.some((id) => !pickableKrs.has(id)))) {
      setKrs(krs.map((k) => (k.parentKrIds ? { ...k, parentKrIds: k.parentKrIds.filter((id) => pickableKrs.has(id)) } : k)));
      if (!targetMoved) setParentKrsDropped(true);
    }
    if (targetMoved && parentKrs.status === 'ready') setTargetMoved(false);
  }

  // 정합성 단계 진입 시 팀 정렬도 조회 (동기 setState 회피 — 콜백에서만 갱신).
  useEffect(() => {
    if (stepKey !== 'alignment' || !onFetchAlignment || blocked) return;
    let alive = true;
    onFetchAlignment(scope, targetId)
      .then((res) => { if (alive) { setAlignment(res); setAlignmentFailed(false); } })
      .catch(() => { if (alive) setAlignmentFailed(true); });
    return () => { alive = false; };
  }, [stepKey, scope, targetId, onFetchAlignment, blocked, alignmentNonce]);

  const retryAlignment = () => {
    setAlignmentFailed(false);
    setAlignmentNonce((n) => n + 1);
  };

  // 대상 조직을 바꾸면 그 조직 기준으로 다시 확인해야 한다 — 초안은 남기되 미확인으로
  // 되돌리고, 앞 조직의 정렬도는 버린다(정책서 §8 「대상 조직 변경 후」).
  const changeTarget = (id) => {
    setKrsConfirmed(false);
    setObjConfirmed(false);
    setAlignment(null);
    setTargetMoved(true);
    onTargetChange?.(id);
  };
  // 콜백이 없으면(데모) '조회 중' 에 갇히지 않게 빈 목록을 파생값으로 쓴다 —
  // effect 안 동기 setState 는 캐스케이드 렌더라 lint 가 막는다.
  const alignmentView = alignment ?? (!onFetchAlignment ? { members: [] } : null);

  // 앞 단계의 안내를 다음 단계로 들고 가지 않는다.
  const goStep = (n) => { setError(null); setStep(n); };

  const askAiClick = useAiClickGate(onAiClick);
  const genKrs = async () => {
    if (askAiClick && (await askAiClick('krs'))) { setError(null); return; }
    setKrsLoading(true); setError(null);
    const atClick = typedNow();
    try {
      // KR 은 확정 Objective 를 재는 것이다 — 구술과 함께 싣는다(§6 · PW-734).
      const res = await onExtractKrs?.(scope, narrative, objective.trim(), targetId);
      const now = typedNow();
      if (keptSince(now, atClick, 'krsConfirmed') || now.linkEdits !== atClick.linkEdits || now.krs.some((k) => typedKr(k, atClick.krs.find((o) => o.id === k.id)))) {
        if (now.step === atClick.step) setError(L.krsStale);
        return;
      }
      const list = (res?.keyResults ?? []).map((k) => ({
        id: nextId(), title: k.title, type: k.type ?? 'number',
        target: k.targetValue ?? 0, current: 0, unit: k.unit ?? '', ownerId: selfId,
      }));
      setAiKrsRevision((n) => n + 1);
      setParentKrsDropped(false);
      setAiKrs(list.length ? JSON.stringify(list.map(({ title, type, target, unit }) => ({ title, type, target, unit }))) : null);
      setKrs(list); setKrsConfirmed(false);
      setKrsContextApplied(res?.contextApplied === true);
    } catch (err) {
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(err) && !onAiError?.('krs', err)) setError(L.krsFailed, 'krs');
    } finally { setKrsLoading(false); }
  };

  // Objective 가 바뀌면 미확인으로 되돌린다. 이미 뽑은 KR 은 남기되 옛 Objective 를
  // 기준으로 확인한 것이므로 함께 미확인으로 되돌린다(정책서 §8 · PW-734).
  const changeObjective = (text) => {
    setObjective(text);
    setObjConfirmed(false);
    setKrsConfirmed(false);
  };

  const genObjective = async () => {
    if (askAiClick && (await askAiClick('objective'))) { setError(null); return; }
    setObjLoading(true); setError(null);
    const atClick = typedNow();
    try {
      // 이 시점엔 KR 이 없다 — 재료는 구술뿐이다(§6 · PW-734).
      const res = await onDeriveObjective?.(scope, narrative, targetId);
      const now = typedNow();
      // 직접 쓴 글은 확인 없이 다음 단계로 간다 — 그 사이 단계를 넘어갔으면 이미 정한 글이다(pivit-work PW-4420).
      if (now.objective.trim() && (now.step > atClick.step || keptSince(now, atClick, 'objConfirmed') || now.objective !== atClick.objective)) {
        if (now.step === atClick.step) setError(L.objectiveStale);
        return;
      }
      const title = res?.objective?.title ?? '';
      // 빈 글이 오면 실패로 본다 — 직접 쓴 글을 빈칸으로 지우지 않는다(1단계 구술 초안과 같다).
      if (!title.trim()) throw new Error('empty objective');
      setAiObjectiveRevision((n) => n + 1);
      setAiObjective(title);
      changeObjective(title);
    } catch (err) {
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(err) && !onAiError?.('objective', err)) setError(L.objectiveFailed, 'objective');
    } finally { setObjLoading(false); }
  };

  const patchKr = (id, patch) => { setKrs((p) => p.map((k) => (k.id === id ? { ...k, ...patch } : k))); setKrsConfirmed(false); };
  // 연결은 AI 글이 아니라 사람이 고른 값이라 KR 의 확인 상태를 건드리지 않는다(§3-3 «확인 상태»).
  const linkKr = (id, change) => {
    setLinkEdits((n) => n + 1);
    setKrs((p) => p.map((k) => (k.id === id ? { ...k, parentKrIds: change(k.parentKrIds ?? []) } : k)));
  };
  const removeKr = (id) => { setKrs((p) => p.filter((k) => k.id !== id)); setKrsConfirmed(false); };
  const addKr = () => { setKrs((p) => [...p, { id: nextId(), title: '', type: 'number', target: 0, current: 0, unit: '', ownerId: selfId }]); setKrsConfirmed(false); };

  const stepDone = (key) =>
    key === 'narrative' ? narrative.trim().length >= 30 && narrativeAi !== 'draft'
      : key === 'krs' ? krs.length > 0 && krs.every((k) => k.title.trim()) && krsConfirmed
        : key === 'objective' ? !!objective.trim() && (!objectiveFromAi || objConfirmed)
          : true;
  const canNext = stepDone(stepKey);
  // 위쪽 단계 이름으로는 앞 단계가 모두 채워진 데까지만 간다. 건너뛰면 제목 없는 Objective 가
  // KR 없이 저장됐다(PW-2026). 되돌아가는 것은 언제나 된다.
  const canJumpTo = (n) => n <= step || steps.slice(0, n - 1).every((s) => stepDone(s.key));

  const nextHint =
    canNext ? ''
      : stepKey === 'narrative'
        ? (narrative.trim().length >= 30 ? fill(L.hintNarrativeConfirm, { check: '✓' }) : fill(L.hintNarrativeMore, { remaining: Math.max(0, 30 - narrative.trim().length) }))
        : stepKey === 'objective' ? (!objective.trim() ? L.hintObjectiveGenerate : fill(L.hintObjectiveConfirm, { check: '✓' }))
          : (krs.length === 0 ? L.hintKrsGenerate : fill(L.hintKrsConfirm, { check: '✓' }));

  const isLast = step === steps.length;
  const parentKrOptions = parentKrs?.status === 'ready' ? parentKrCandidates(parentKrs.groups).length : 0;

  const handleNext = async () => {
    if (!canNext) return;
    // 읽기 전용이어도 단계 이동은 막지 않는다 — 앞 단계에 쓴 구술·Objective 를 다시 보고 복사할 수 있어야 한다
    // (okr-policy §2D.3 «입력값은 읽기 전용으로 남긴다» · pivit-work PW-1508). 막는 것은 마지막 저장뿐.
    if (!isLast) { goStep(step + 1); return; }
    if (readOnly) return;
    setSaving(true); setError(null);
    try {
      await onSubmit?.({
        level: scope,
        targetId,
        objective: objective.trim(),
        krs: krs.map((k) => ({
          title: k.title.trim(), type: k.type,
          target: Number(k.target) || 0,
          // «완료 여부»는 0·1 만 저장된다 — 서버가 다른 값을 거절한다(pivit-work PW-3791).
          current: k.type === 'boolean' ? (Number(k.current) >= 1 ? 1 : 0) : Number(k.current) || 0,
          unit: k.unit,
          ownerId: k.ownerId ?? '',
          // 새 조직의 후보를 아직 못 받았으면 이전 조직의 KR 이 섞일 수 있어 싣지 않는다.
          ...(parentKrs ? { parentKrIds: (!targetMoved && k.parentKrIds) || [] } : {}),
        })),
        ...(parentKrsDropped ? { parentKrsDropped } : {}),
      });
      onClose();
    } catch (error) {
      // 권한 거절(403)은 소비자가 토스트로 알리고 창을 readOnly 로 내린다 — 실패 문구를 겹치지 않는다(pivit-work PW-1508).
      // 앱이 이미 알린 실패(이용 정지 등 · `notified`)도 겹치지 않는다(PW-2907).
      if (!isNotifiedFailure(error) && error?.response?.status !== 403) setError(appFailureText(error, L.saveFailed));
      setSaving(false);
    }
  };

  // 상태 글자 딱지 (PW-2219) — AI 초안 = 보라 AI 글자(.okr-ai-banner-label, OkrDetailModal 과 같은 그림),
  // 확인됨 = 초록 상태 글자(.okr-status-text.is-success).
  const draftLabel = (state, text) =>
    state === 'confirmed' ? (
      <span className="okr-status-text is-success">{text}</span>
    ) : (
      <span className="okr-ai-banner-label">
        {icons?.aiChat && <Icon src={icons.aiChat} size={14} color="var(--utility-purple-500)" baseUrl={baseUrl} />}
        <span>{text}</span>
      </span>
    );

  const aiBtn = (label, onClick, loading) => (
    <button type="button" className="okr-wz-ai-btn" onClick={onClick} disabled={readOnly || loading}>
      {loading ? L.generating : `✦ ${label}`}
    </button>
  );
  // 체험 AI 소진 등 소비자가 넘긴 안내 — 누른 버튼 바로 아래 한 자리에만 그린다.
  const aiNoticeAt = (at) =>
    aiNotice && aiNotice.at === at ? (
      <div className="okr-wz-ai-notice" data-testid={`okr-wz-ai-notice-${at}`}>{aiNotice.content}</div>
    ) : null;

  // [AI로 구술 초안] — 누를 때만 부른다(절대 규칙 5). 쓴 글이 있으면 먼저 «바꾸기 / 취소»를 묻는다(§2I.3).
  const runNarrativeAi = async () => {
    setAskReplace(false);
    if (!onDraftNarrative || narrativeLoading) return;
    if (askAiClick && (await askAiClick('narrative'))) { setError(null); return; }
    setNarrativeLoading(true); setError(null);
    try {
      const res = await onDraftNarrative(scope, targetId);
      const text = (res?.narrative ?? '').slice(0, NARRATIVE_MAX);
      // 빈 글이 오면 실패로 본다 — 버튼만 조용히 돌아오지 않게(okr-policy §2I.3 «실패 → 토스트»).
      if (!text.trim()) throw new Error('empty narrative');
      setNarrative(text);
      setNarrativeAi('draft');
    } catch (err) {
      // 칸은 그대로 둔다 — 직접 써서 진행할 수 있다. 앱이 토스트로 알리면 창 안 글을 겹치지 않는다.
      if (!isNotifiedFailure(err) && !onAiError?.('narrative', err)) setError(L.narrativeFailed);
    } finally { setNarrativeLoading(false); }
  };
  const askNarrativeAi = () => {
    if (narrativeLoading || narrativeAiDisabledReason) return;
    if (narrative.trim()) { setAskReplace(true); return; }
    runNarrativeAi();
  };
  const narrativeDraftClass =
    narrativeAi === 'draft' ? ' is-ai-unconfirmed' : narrativeAi === 'confirmed' ? ' is-ai-confirmed' : '';

  const genVision = async () => {
    if (!onGenerateVision || visionLoading) return;
    if (askAiClick && (await askAiClick('vision'))) { setError(null); return; }
    setVisionLoading(true); setError(null);
    try {
      const res = await onGenerateVision(scope, narrative);
      setVisionImage(res?.imageUrl ?? null);
    } catch (err) {
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(err) && !onAiError?.('vision', err)) setError(L.visionFailed);
    } finally { setVisionLoading(false); }
  };

  const footer = blocked ? (
    <>
      <span className="okr-wz-footer-hint" />
      <button type="button" className="okr-btn is-outline" onClick={onClose}>{closeLabel}</button>
    </>
  ) : (
    <>
      <span className="okr-wz-footer-hint">
        {/* 권한이 거둬져 읽기 전용으로 내려왔으면 그 이유를 작성 창과 같은 자리·글자(.okr-status-text)로 (pivit-work PW-1508). */}
        {readOnly
          ? <span className="okr-status-text is-error" role="alert">{readOnlyLabel}</span>
          : nextHint || fill(L.stepCounter, { step, total: steps.length })}
      </span>
      {step > 1 && (
        <button type="button" className="okr-btn is-outline is-sm" onClick={() => goStep(step - 1)}>{L.prev}</button>
      )}
      <button type="button" className="okr-btn is-brand" disabled={(readOnly && isLast) || !canNext || saving} onClick={handleNext}>
        {saving ? L.saving : isLast ? L.submit : L.next}
      </button>
    </>
  );

  return (
    // 껍데기는 공용 창 틀(ModalShell · PW-836) — 막·Esc·닫기 X 는 틀이, 단계 이동 줄은 발(footer)로 넘긴다.
    <ModalShell
      title={title}
      titleAside={titleHelp}
      titleId="okr-wz-title"
      closeLabel={closeLabel}
      onClose={onClose}
      zIndex={1000}
      className="okr-shell okr-wz-modal"
      bodyClassName="okr-shell-body"
      footer={footer}
    >
      {blocked ? (
        // 디자이너 빈 상태(.okr-s-placeholder) + 마법사 질문·설명 글자 (PW-2219).
        <div className="okr-s-placeholder" role="alert" data-testid="okr-wz-blocked">
          <div className="okr-wz-section">
            <p className="okr-wz-question">{blocked.title}</p>
            {blocked.desc && <p className="okr-wz-desc">{blocked.desc}</p>}
          </div>
        </div>
      ) : (<>
      {contextEntry && (
        // 디자이너 컨텍스트 띠(.okr-ctx-banner, OkrContextBanner) 그대로 — 창 안에 두는 자리만 okr.css 가 푼다.
        // 「관리자 전용」 배지는 설명 앞 글자로 싣는다(PW-2219).
        <div className="okr-ctx-banner" data-testid="okr-wz-ctx-entry">
          <div className="okr-ctx-banner-inner">
            <div className="okr-ctx-banner-texts">
              <p className="okr-ctx-banner-title">{contextEntry.title}</p>
              {(contextEntry.badge || contextEntry.desc) && (
                <p className="okr-ctx-banner-desc">
                  {[contextEntry.badge, contextEntry.desc].filter(Boolean).join(' · ')}
                </p>
              )}
            </div>
            {contextEntry.action && (
              <div className="okr-ctx-banner-actions">
                <button type="button" className="okr-ctx-banner-btn" onClick={() => onOpenContext?.()}>
                  {contextEntry.action}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
      <div className="okr-wz-steps">
        {steps.map((s, i) => (
          <div
            className={`okr-wz-step${i + 1 === step ? ' is-active' : ''}`}
            key={s.key}
            onClick={() => { if (canJumpTo(i + 1)) goStep(i + 1); }}
            aria-disabled={canJumpTo(i + 1) ? undefined : true}
          >
            <p className="okr-wz-step-label">{L[s.label]}</p>
            <p className="okr-wz-step-desc">{L[s.desc]}</p>
          </div>
        ))}
      </div>

      {step === 1 && (
        <>
          {contextNotice && (
            // 막지 않는 안내 = 디자이너 연회색 카드(.okr-wz-vision-card) + 안내 글자, 버튼은 회색(.okr-ghost-btn) —
            // 초록 주 버튼은 이 단계의 [다음] 하나다 (PW-2219).
            <div className="okr-wz-vision-card okr-wz-ctx-notice" role="note" data-testid="okr-wz-ctx-notice">
              <p className="okr-ctx-intro-desc">
                {contextNotice.text}
                {contextNotice.hint && <> <span className="okr-ctx-optional">{contextNotice.hint}</span></>}
              </p>
              {contextNotice.action && (
                <button type="button" className="okr-ghost-btn" onClick={() => onOpenContext?.()}>
                  {contextNotice.action}
                </button>
              )}
            </div>
          )}
          <div className="okr-wz-stepblock">
            <div className="okr-wz-section">
              <p className="okr-wz-step-eyebrow">{L.step1Eyebrow}</p>
              <p className="okr-wz-question">{L.step1Question}</p>
              <p className="okr-wz-desc">{L.step1Desc}</p>
            </div>
            {/* 단위 고정 카드 — 구 3택 자리. 클릭 대상이 아니다(§2A.3). */}
            {/* 디자이너 범위 카드(.okr-wz-scope.is-active) — 「단위 고정」은 회색 글자(.okr-ctx-optional) (PW-2219). */}
            <div className="okr-wz-scope is-active okr-wz-scope-fixed" data-testid="okr-wz-scope-fixed">
              <div className="okr-wz-scope-fixed-text">
                <p className="okr-wz-scope-label">
                  {card.label}
                  {card.badge && <> <span className="okr-ctx-optional">{card.badge}</span></>}
                </p>
                <p className="okr-wz-scope-desc">{card.desc}</p>
              </div>
              {targets.length > 1 ? (
                // 브라우저 기본 목록은 맥 회색 목록으로 뜨고 화면 녹화에 안 잡힌다 — 디자이너 펼친 목록으로 (PW-1955).
                <SearchSelect disabled={readOnly}
                  className="okr-wz-target-select"
                  value={targetId ?? ''}
                  aria-label={targetLabel}
                  options={targets.map((o) => ({ value: String(o.id), label: o.name }))}
                  onChange={changeTarget}
                />
              ) : targets.length === 1 ? (
                <span className="okr-wz-step-eyebrow okr-wz-target-name">{targets[0].name}</span>
              ) : null}
            </div>
            {onDraftNarrative && (
              // [AI로 구술 초안] — 구술 칸 위(§2I.3). 상태 딱지·[확인]은 2단계 Objective 초안과 같은 부품이다.
              <div className="okr-wz-vision-head okr-wz-narrative-ai" data-testid="okr-wz-narrative-ai">
                {narrativeAi ? draftLabel(
                  narrativeAi === 'confirmed' ? 'confirmed' : 'ai',
                  narrativeAi === 'confirmed' ? `✓ ${L.draftConfirmed}` : L.draftAi,
                ) : <span />}
                <div className="okr-wz-narrative-ai-actions">
                  {narrativeAi === 'draft' && (
                    <Button disabled={readOnly} type="button" className="okr-btn is-brand is-sm" onClick={() => setNarrativeAi('confirmed')}>{L.confirm}</Button>
                  )}
                  <Tooltip content={narrativeAiDisabledReason || undefined}>
                    <button
                      type="button"
                      className="okr-wz-ai-btn"
                      onClick={askNarrativeAi}
                      disabled={readOnly || narrativeLoading || !!narrativeAiDisabledReason}
                      aria-busy={narrativeLoading || undefined}
                    >
                      {narrativeLoading ? L.generating : `✦ ${L.narrativeAi}`}
                    </button>
                  </Tooltip>
                </div>
              </div>
            )}
            {aiNoticeAt('narrative')}
            {askReplace && (
              // 쓴 구술을 바로 덮지 않는다 — 버튼 아래 묻는 줄(§2I.3). 상자는 «막지 않는 안내»와 같은 연회색 카드.
              <div className="okr-wz-vision-card okr-wz-ctx-notice" role="group" data-testid="okr-wz-narrative-replace">
                <p className="okr-wz-narrative-replace-text">{L.narrativeReplaceAsk}</p>
                <div className="okr-wz-narrative-replace-actions">
                  <Button type="button" className="okr-btn is-brand is-sm" onClick={runNarrativeAi}>{L.narrativeReplace}</Button>
                  <Button type="button" className="okr-btn is-outline is-sm" onClick={() => setAskReplace(false)}>{L.narrativeReplaceCancel}</Button>
                </div>
              </div>
            )}
            <textarea readOnly={readOnly || narrativeLoading}
              className={`okr-textarea okr-wz-textarea${narrativeDraftClass}`}
              value={narrative}
              maxLength={NARRATIVE_MAX}
              onChange={(e) => { setNarrative(e.target.value); if (narrativeAi) setNarrativeAi('draft'); }}
              placeholder={L[NARRATIVE_PLACEHOLDER_KEY[scope] ?? NARRATIVE_PLACEHOLDER_KEY.team]}
              aria-label={L.narrativeAria}
            />
            <p className="okr-wz-tip">
              {fill(L.narrativeTip, { count: narrative.length, max: NARRATIVE_MAX })}
            </p>
          </div>

          {onGenerateVision && (
          <div className="okr-wz-vision">
            <div className="okr-wz-vision-head">
              <div className="okr-wz-section">
                <p className="okr-wz-vision-title">{L.visionTitle}</p>
                <p className="okr-wz-desc">{L.visionDesc}</p>
              </div>
              <button type="button" className="okr-wz-ai-btn" onClick={genVision} disabled={readOnly || visionLoading}>
                {visionLoading ? L.generating : L.visionGenerate}
              </button>
            </div>
            {aiNoticeAt('vision')}
            <div className="okr-wz-vision-card">
              {visionImage ? (
                <img className="okr-wz-vision-img" src={visionImage} alt={L.visionAlt} />
              ) : (
                <div className="okr-wz-vision-box" />
              )}
            </div>
          </div>
          )}
        </>
      )}

      {stepKey === 'objective' && (
        <>
        <div className="okr-wz-vision">
          <div className="okr-wz-vision-head">
            <div className="okr-wz-section">
              <p className="okr-wz-step-eyebrow">{L.step2Eyebrow}</p>
              <p className="okr-wz-question">{L.step2Question}</p>
            </div>
            {aiBtn(objectiveFromAi ? L.objectiveRegenerate : L.objectiveGenerate, genObjective, objLoading)}
          </div>
          {aiNoticeAt('objective')}
          {/* 초안 상자 = 디자이너 작성 창 Objective 카드(.okr-cf-objective) + 머리(.okr-wz-vision-head) + 글자 딱지 (PW-2219). */}
          <div className="okr-cf-objective" data-testid="okr-wz-objective-draft">
            {objectiveFromAi && (
              <div className="okr-wz-vision-head">
                {draftLabel(
                  objConfirmed ? 'confirmed' : 'ai',
                  objConfirmed ? `✓ ${L.draftConfirmed}` : L.draftAi,
                )}
                {!objConfirmed && objective.trim() && (
                  <Button disabled={readOnly} type="button" className="okr-btn is-brand is-sm" onClick={() => setObjConfirmed(true)}>{L.confirm}</Button>
                )}
              </div>
            )}
            <textarea
              readOnly={readOnly}
              className={`okr-textarea is-compact${!objectiveFromAi ? '' : objConfirmed ? ' is-ai-confirmed' : ' is-ai-unconfirmed'}`}
              value={objective}
              rows={2}
              maxLength={objectiveTitleMaxLength}
              aria-label={L.objectiveAria}
              placeholder={L.objectivePlaceholder}
              onChange={(e) => changeObjective(e.target.value)}
            />
          </div>
        </div>
        {/* 미래 구술 원문 — AI 가 뽑은 글이면 근거로, 직접 쓴 글이면 참고로 보인다(§3-2 · PW-734 · PW-4420).
            디자이너 «제목 + 연회색 카드» 블록(.okr-wz-vision) (PW-2219). */}
        <div className="okr-wz-vision" data-testid="okr-wz-narrative-source">
          <div className="okr-wz-vision-head">
            <div className="okr-wz-section">
              <p className="okr-wz-vision-title">{objectiveByHand ? L.narrativeSourceTitleManual : L.narrativeSourceTitle}</p>
              {narrativeSourceDesc && objectiveFromAi && <p className="okr-wz-desc">{narrativeSourceDesc}</p>}
            </div>
          </div>
          <div className="okr-wz-vision-card">
            <p className="okr-wz-scope-desc okr-wz-source-body">{narrative.trim() || L.narrativeEmpty}</p>
          </div>
        </div>
        </>
      )}

      {stepKey === 'krs' && (
        <div className="okr-wz-vision">
          <div className="okr-wz-vision-head">
            <div className="okr-wz-section">
              <p className="okr-wz-step-eyebrow">{L.step3Eyebrow}</p>
              <p className="okr-wz-question">{L.step3Question}</p>
            </div>
            {aiBtn(krs.length ? L.krsRegenerate : L.krsGenerate, genKrs, krsLoading)}
          </div>
          {aiNoticeAt('krs')}
          {/* 확정 Objective — KR 이 무엇을 재는지 늘 보이게 둔다(§3-3 · PW-734). 디자이너 Objective 카드 그대로. */}
          <div className="okr-cf-objective" data-testid="okr-wz-objective-banner">
            <span className="okr-wz-desc">{L.objectiveLabel}</span>
            <span className="okr-cf-obj-label okr-wz-reference-title">{objective.trim() || L.objectiveUnset}</span>
          </div>
          {krs.length === 0 && !krsLoading && (
            <div className="okr-cf-objective" data-testid="okr-wz-krs-empty">
              {/* 정책서 §3-3 「KR 0건 & 미생성」 — 추천을 받았는데 0건이면 안내를 내린다(pivit-work PW-1510).
                  aiKrsRevision 은 추출이 성공할 때만 오르고 되살리기에도 실린다. 디자이너 빈 상태(.okr-s-placeholder). */}
              {aiKrsRevision === 0 && (
                <div className="okr-s-placeholder">
                  <p className="okr-wz-desc">{krsEmptyHint}</p>
                </div>
              )}
              {/* AI 가 KR 을 하나도 못 뽑음(§8 «빈 배열») — 뽑아 준 KR 을 사람이 다 지운 것과는 다르다. */}
              {aiKrsRevision > 0 && !aiKrs && (
                <div className="okr-s-placeholder">
                  <p className="okr-wz-desc">{L.krsEmptyResult}</p>
                </div>
              )}
              <Button disabled={readOnly} type="button" className="okr-cf-kr-add-btn" onClick={addKr}>+ {L.krAdd}</Button>
            </div>
          )}
          {krs.length > 0 && (
            // KR 초안 = 디자이너 작성 창 KR 묶음: 묶음 .okr-cf-objective, KR 하나 .okr-cf-kr-card(머리 「KR1」 + 지표명 + ×,
            // 아래 줄 현재·목표·단위·담당자), 추가 .okr-cf-kr-add-btn (PW-2219).
            <div className="okr-cf-objective" data-testid="okr-wz-krs-draft">
              <div className="okr-wz-vision-head">
                <span className="okr-wz-draft-badges">
                  {draftLabel(
                    krsConfirmed ? 'confirmed' : 'ai',
                    krsConfirmed ? `✓ ${L.draftConfirmed}` : fill(L.draftAiCount, { count: krs.length }),
                  )}
                  {krsContextApplied && contextAppliedLabel && (
                    <StatusBadge className="okr-ai-tag" data-testid="okr-wz-ctx-applied"><AiMark />{contextAppliedLabel}</StatusBadge>
                  )}
                </span>
                {!krsConfirmed && (
                  <Button disabled={readOnly} type="button" className="okr-btn is-brand is-sm" onClick={() => setKrsConfirmed(true)}>{L.confirmAll}</Button>
                )}
              </div>
              {krs.map((k, i) => (
                <div className="okr-cf-kr-card" key={k.id} data-testid="okr-wz-kr-card">
                  <div className="okr-cf-kr-card-head">
                    <span className="okr-kr-id">KR{i + 1}</span>
                    <TextInput readOnly={readOnly} className="okr-cf-input" value={k.title} placeholder={L.krTitlePlaceholder} aria-label={L.krTitleAria} maxLength={krTitleMaxLength}
                      onChange={(e) => patchKr(k.id, { title: e.target.value })} />
                    <Button disabled={readOnly} type="button" className="okr-cf-x" onClick={() => removeKr(k.id)} aria-label={L.krRemove}>
                      <Icon src={icons.xClose} size={14} color="var(--text-tertiary)" baseUrl={baseUrl} />
                    </Button>
                  </div>
                  <div className="okr-cf-kr-meta">
                    <span className="okr-cf-unit">{L.current}</span>
                    {/* «완료 여부»는 숫자 대신 [미완]/[✓ 완료] 고르기(okr-policy §4.2 · pivit-work PW-3791) —
                        숫자 칸이면 «이탈률 3% 이하 달성»에 이탈률 5 가 들어가 완료로 저장됐다. */}
                    {k.type === 'boolean' ? (
                      <SegmentedControl
                        ariaLabel={L.currentAria}
                        value={Number(k.current) >= 1 ? '1' : '0'}
                        onChange={(v) => patchKr(k.id, { current: Number(v) })}
                        items={[
                          { value: '0', label: L.binaryNotDone, disabled: readOnly, testId: 'okr-wz-kr-binary-0' },
                          { value: '1', label: <><CheckGlyph size={12} aria-hidden="true" /> {L.binaryDone}</>, disabled: readOnly, testId: 'okr-wz-kr-binary-1' },
                        ]}
                      />
                    ) : (
                      <TextInput readOnly={readOnly} className="okr-cf-input is-sm" type="number" value={k.current} placeholder={L.current} aria-label={L.currentAria}
                        onChange={(e) => patchKr(k.id, { current: e.target.value })} />
                    )}
                    {/* «완료 여부»는 목표 1 고정이라 칸을 감춘다(okr-spec §3.1B). */}
                    {k.type !== 'boolean' && (
                      <>
                        <span className="okr-cf-unit">{L.target}</span>
                        <TextInput readOnly={readOnly} className="okr-cf-input is-sm" type="number" value={k.target} placeholder={L.target} aria-label={L.targetAria}
                          onChange={(e) => patchKr(k.id, { target: e.target.value })} />
                      </>
                    )}
                    <TextInput readOnly={readOnly} className="okr-cf-input is-sm" value={k.unit} placeholder={L.unit} aria-label={L.unit}
                      onChange={(e) => patchKr(k.id, { unit: e.target.value })} />
                    {members.length > 0 && (
                      <OkrMemberPicker {...memberSearch} disabled={readOnly} ariaLabel={L.krOwner} placeholder={L.ownerPlaceholder}
                        searchPlaceholder={L.ownerSearchPlaceholder} noResultLabel={L.ownerNoResult} noneLabel={L.ownerNone}
                        searchAriaLabel={L.ownerSearchAriaLabel || undefined}
                        members={members} value={k.ownerId ?? ''}
                        onChange={(id) => patchKr(k.id, { ownerId: id })} />
                    )}
                  </div>
                  {parentKrs && (
                    // 모양은 작성 창 KR 카드의 상위 KR 칸(.okr-cf-kr-meta > .okr-cf-kr-parents)과 같은 부품이다(PW-4426).
                    <div className="okr-cf-kr-meta" role="group" aria-label={L.parentKr} data-testid="okr-wz-kr-parents">
                      <span className="okr-cf-unit">{L.parentKr}</span>
                      {(parentKrs.status === 'loading' || parentKrOptions > 0 || (k.parentKrIds ?? []).length > 0) && (
                        <div className="okr-cf-kr-parents">
                          <OkrParentKrLinks
                            ids={k.parentKrIds ?? []}
                            groups={parentKrs.groups}
                            known={parentKrNames}
                            icon={icons?.xClose}
                            baseUrl={baseUrl}
                            readOnly={readOnly}
                            addLabel={parentKrs.status === 'loading' ? L.parentKrLoading : parentKrs.addLabel}
                            addDisabled={parentKrs.status === 'loading'}
                            removeLabel={L.parentKrRemove}
                            unknownLabel={L.parentKrUnknown}
                            onAdd={(id) => linkKr(k.id, (ids) => (ids.includes(id) ? ids : [...ids, id]))}
                            onRemove={(id) => linkKr(k.id, (ids) => ids.filter((x) => x !== id))}
                          />
                        </div>
                      )}
                      {parentKrs.status === 'ready' && parentKrOptions === 0 && (
                        <span className="okr-cf-unit">{parentKrs.emptyLabel}</span>
                      )}
                      {parentKrs.status === 'failed' && (
                        <>
                          <span className="okr-status-text is-error" role="alert">{parentKrs.failedLabel}</span>
                          <Button type="button" className="okr-btn is-outline is-sm" onClick={parentKrs.onRetry}>{L.retry}</Button>
                        </>
                      )}
                    </div>
                  )}
                </div>
              ))}
              <Button disabled={readOnly} type="button" className="okr-cf-kr-add-btn" onClick={addKr}>+ {L.krAdd}</Button>
            </div>
          )}
        </div>
      )}

      {stepKey === 'alignment' && (
        <div className="okr-wz-vision">
          <div className="okr-wz-section">
            <p className="okr-wz-step-eyebrow">{L.step4Eyebrow}</p>
            <p className="okr-wz-question">{L.step4Question}</p>
            <p className="okr-wz-desc">{L.step4Desc}</p>
          </div>
          {alignmentPath?.length > 0 && (
            <div className="okr-cf-objective" data-testid="okr-wz-align-path">
              <span className="okr-cf-obj-label okr-wz-reference-title">
                {[...alignmentPath.slice(0, -1), alignmentView?.peopleLabel ?? alignmentPath.at(-1)].join(' → ')}
              </span>
            </div>
          )}
          {!alignmentView && !error && !alignmentFailed && (
            <SkeletonList count={3} height={64} role="status" aria-label={L.alignmentLoading} data-testid="okr-wz-align-loading" />
          )}
          {!alignmentView && alignmentFailed && (
            <div className="okr-wz-align">
              <p className="okr-wz-error" role="alert">{L.alignmentFailed}</p>
              <button disabled={readOnly} type="button" className="okr-btn is-outline is-sm" onClick={retryAlignment}>{L.retry}</button>
            </div>
          )}
          {alignmentView && (alignmentView.emptyMessage || alignmentView.members.length === 0) && (
            <div className="okr-s-placeholder" data-testid="okr-wz-align-empty">
              <p className="okr-wz-desc">{alignmentView.emptyMessage || L.alignmentEmpty}</p>
            </div>
          )}
          {alignmentView && !alignmentView.emptyMessage && alignmentView.members.length > 0 && (
            // 사람 줄 = 디자이너 «연결된 OKR» 카드(.okr-p-linked-card) + 사람 칩(.okr-member-chip) + 직책(.okr-p-role)
            // + 설명(.okr-p-linked-sub) + 상태 글자색(.okr-status-text). 미정렬 노란 바탕·경고 그림은 지금 모양 유지 (PW-2219).
            <div className="okr-p-linked-cards">
              {alignmentView.members.map((m) => (
                <div className={`okr-p-linked-card okr-wz-align-row${m.aligned ? '' : ' is-warn'}`} key={m.userId}>
                  <div className="okr-p-linked-head okr-wz-align-head">
                    <span className="okr-member-chip">
                      {/* 사진이 없으면 그림 칸을 빼고 이름만 — 깨진 그림을 두지 않는다. */}
                      {m.avatar && (
                        <span className="okr-member-avatar"><img src={m.avatar} alt="" /></span>
                      )}
                      <span className="okr-member-name">{m.name}</span>
                    </span>
                    {m.role && <span className="okr-p-role">{m.role}</span>}
                    <span className="okr-p-linked-sub">{m.alignedLabel && `${m.alignedLabel} · `}{m.aligned ? L.alignedOk : m.note}</span>
                    <span className={`okr-status-text okr-wz-align-status ${m.aligned ? 'is-success' : 'is-warning'}`}>
                      {!m.aligned && <AlertTriangleGlyph size={14} />}{m.aligned ? L.aligned : L.unaligned}
                    </span>
                    {!m.aligned && m.canBookOneOnOne !== false && onBookOneOnOne && (
                      <button type="button" className="okr-btn is-brand is-sm" onClick={() => onBookOneOnOne(m.userId)}>{L.bookOneOnOne}</button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {error && (
        <div ref={scrollToError} className="okr-wz-align">
          <p className="okr-wz-error" role="alert">{error}</p>
          {failure.retry === stepKey && (
            <Button disabled={readOnly || objLoading || krsLoading} type="button" className="okr-btn is-outline is-sm" onClick={failure.retry === 'krs' ? genKrs : genObjective}>{L.retry}</Button>
          )}
        </div>
      )}
      </>)}
    </ModalShell>
  );
}
