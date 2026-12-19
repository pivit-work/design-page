import { resolveKoreanParticles } from '../shared/koreanParticle.js';
/**
 * 평가 항목 한 개가 «무엇을 가질 수 있는가» — 마법사 2단계와 평가 템플릿 라이브러리가
 * 함께 쓰는 어휘.
 *
 * ## 왜 파일로 갈랐나 (PW-527 ①②③)
 *
 * 이 상수·헬퍼와 그것을 쓰는 두 부품(`EvalTemplateItemSettings` · `EvalSheetBody`)은
 * 원래 `EvalCycleWizard.jsx` 안의 모듈 지역 값이었다. 그래서 **마법사 밖에서는 쓸 수
 * 없었고**, 「평가 템플릿」 화면은 같은 설정을 보여 줄 방법이 없어 배지로만 읽히게 하고
 * 「여기서 바꿀 수 없습니다」를 붙여 두었다. 기획서는 처음부터 반대로 정해 두었다 —
 * `screen-eval-template-library.policy.md` §6.3 「이 화면의 빌더는 위자드 2단계와 같은
 * 컴포넌트다 … 한쪽에만 반영되면 버그로 본다」.
 *
 * 그래서 **복제가 아니라 이동**이다. 마법사는 여기서 import 해 그대로 쓰고, 화면은
 * 한 픽셀도 바뀌지 않는다. 정하는 규칙이 한 곳에 있어야 두 화면이 어긋나지 않는다.
 *
 * 정본: `screen-eval-cycle-hr.policy.md` §5.11-A(척도) · §5.11-B(선택지) ·
 * §5.11-D(가이드 문구) · §5.12(결과 공개 범위)
 */

/**
 * `{{name}}` 자리를 채운다 — 라벨 묶음이 문장을 통째로 주는 구조라 필요하다.
 * 채운 뒤 「{{name}}은(는)」 같은 괄호 꼴 조사를 받침에 맞춘다 (PW-1790).
 */
export const fill = (s, vars) => {
  let out = s == null ? '' : String(s);
  // [PW-3755] 한 문장에 같은 자리가 두 번 나올 수 있다(«{{type}}용 … 이 사이클의 {{type}} 평가지») — 전부 채운다.
  // split·join 으로 바꾼다 — replace 의 문자열 값은 `$&` 같은 치환 기호로 읽힌다.
  for (const k of Object.keys(vars)) out = out.split(`{{${k}}}`).join(String(vars[k] ?? ''));
  return resolveKoreanParticles(out);
};

/**
 * [PW-602 ④] 항목의 «갈래» — 질문인가 설명인가. `response_type` 과 **다른 축**이다.
 *
 * 응답 유형 ENUM 에 다섯 번째 값을 더하지 않은 것이 이 설계의 핵심이다. 값을 더하면
 * 응답 유형으로 분기하는 소비처가 **아무 분기에도 안 걸린 채 조용히** 지나가 답 없는
 * 항목이 「미입력」으로 잡힌다. 축을 가르면 소비처가 맨 위에서 한 번 갈라 처리하고,
 * `note` 를 모르는 소비처는 응답 유형이 비어 있어 **시끄럽게** 깨진다.
 *
 * 정본: `screen-eval-cycle-hr.policy.md` §5.11-F · `arch-eval-cycle-data-model.md` v2.21
 */
export const NOTE_KIND = 'note';
export const QUESTION_KIND = 'question';
/** 설명 항목인가. 갈래가 없는 옛 항목은 질문으로 읽는다(DEFAULT 와 같다). */
export const isNoteItem = (q) => q?.itemKind === NOTE_KIND || q?.kind === NOTE_KIND;
/**
 * 완성도 계수에 들어가는 항목만 (불변식 ②).
 *
 * 🔴 「미입력에서 뺀다」로만 적으면 **진행률과 배지가 남는다** — 계수는 자리마다 따로
 * 세어지기 때문이다. 세는 자리는 전부 이 함수를 거친다.
 */
export const questionItems = (items) => (items || []).filter((q) => !isNoteItem(q));

// 질문 유형(항목 응답 방식).
export const QUESTION_TYPES = [
  { id: 'textarea', labelKey: 'qTypeTextarea' },
  { id: 'rating', labelKey: 'qTypeRating' },
  { id: 'grade', labelKey: 'qTypeGrade' },
  { id: 'checkbox', labelKey: 'qTypeCheckbox' },
];

// [①] 척도 길이 = 설계자 입력. 시작값 1 고정 · 간격 1 · 끝값만 받는다.
//   시작값·간격까지 열면 같은 「3점 척도」가 회사마다 0~2 / 1~3 으로 갈려 점수를 비교할 수 없다.
export const SCALE_MAX_MIN = 2; // 2점보다 짧은 척도는 척도가 아니다
export const SCALE_MAX_MAX = 10; // 10점을 넘으면 응답자가 눈금을 구분하지 못한다
export const DEFAULT_SCALE_MAX = 5; // 설정 이전 항목이 읽히는 값 — 5점 고정이던 시절과 같다
export const SCALE_PRESETS = [3, 5, 7, 10];
export const clampScaleMax = (v) =>
  Math.min(SCALE_MAX_MAX, Math.max(SCALE_MAX_MIN, Math.round(+v) || SCALE_MAX_MIN));
export const scaleMaxOf = (q) => q?.scaleMax || DEFAULT_SCALE_MAX;

// [PW-2021] 받은 답 읽기 — 체크·선택 답은 서버가 고른 선택지 이름을 `checkedLabels`(배열)로 싣는다.
//   체크가 아닌 답은 null 이다. 근거 칸·내 리포트·결과 요약·캘리브레이션이 같은 규칙으로 읽는다.
export const isCheckedAnswer = (a) => Array.isArray(a?.checkedLabels);
// 점수 꼬리 «3/5» — 체크 답은 점수로 적지 않는다(옛 체크는 1/0 으로 저장돼 «1/5» 로 보이게 된다).
export const answerScoreText = (a) =>
  a?.score != null && !isCheckedAnswer(a) ? `${a.score}/${scaleMaxOf(a)}` : null;
// 체크 답 본문 — 고른 이름을 쉼표로 잇고, 하나도 안 골랐으면 `noneLabel`. 체크가 아니면 null.
export const checkedAnswerText = (a, noneLabel) =>
  isCheckedAnswer(a) ? (a.checkedLabels.length ? a.checkedLabels.join(', ') : noneLabel) : null;
// 한 줄로 모은 답 — «점수 3/5 · 고른 이름 · 서술». 그릴 것이 없으면 빈 문자열.
export const answerLineText = (a, { scoreLabel, noneLabel }) => {
  const score = answerScoreText(a);
  return [score && `${scoreLabel} ${score}`, checkedAnswerText(a, noneLabel), a?.textAnswer]
    .filter(Boolean)
    .join(' · ');
};

// [③] 체크박스 = 제목 + 선택지 목록(구글 폼 구조).
export const DEFAULT_CHECK_OPTIONS = [
  { id: 'o1', label: '' },
  { id: 'o2', label: '' },
];
export const CHECK_MIN_OPTIONS = 1;
export const CHECK_MAX_OPTIONS = 20;
/** 선택지가 없는 **기존 항목은 구 동작(제목 1개 단일 체크)으로 폴백**한다. */
export const filledOptions = (q) => (q?.options || []).filter((o) => o.label.trim());

// [⑥] 가이드 문구 표시 방식 — 「공개 범위」와 다른 축임을 화면에서 갈라 준다.
export const GUIDE_DISPLAYS = [
  { id: 'hidden', labelKey: 'guideDisplayHidden' },
  { id: 'tooltip', labelKey: 'guideDisplayTooltip' },
  { id: 'inline', labelKey: 'guideDisplayInline' },
];

// [PW-882] 리포트 「성장 영역」의 어느 칸에 이 질문의 답을 옮기나. `null` = 해당 없음.
// 셀프 평가지의 서술형 질문에만 고른다 — 리포트가 옮기는 것이 셀프 답의 글이기 때문이다.
export const GROWTH_TYPE_OPTIONS = [
  { id: null, labelKey: 'growthTypeNone' },
  { id: 'strengths', labelKey: 'growthTypeStrengths' },
  { id: 'improvements', labelKey: 'growthTypeImprovements' },
  { id: 'growth_demonstrated', labelKey: 'growthTypeGrowthDemonstrated' },
];

/** 이 질문에 「성장 영역」 칸을 고를 수 있나 — 셀프(또는 유형 미정) 평가지의 서술형 질문. */
export function supportsGrowthType(q, reviewType) {
  if (isNoteItem(q)) return false;
  if (q.type !== 'textarea') return false;
  return !reviewType || reviewType === 'self';
}

/**
 * [PW-3076] 항목 설정 «AI 초안»이 켜졌나. 서술형만 켤 수 있다. 값이 없는 서술형(옛 임시저장·
 * 프리셋에서 척도를 서술로 바꾼 동료 항목)은 켬 — 서버 저장 규칙(`normalizeAiDraftEnabled`)과 같다.
 * 손으로 더한 항목은 `ai:false` 를 들고 태어난다.
 */
export function isAiDraftOn(q) {
  if (!q || isNoteItem(q) || q.type !== 'textarea') return false;
  return q.ai !== false;
}

/**
 * [PW-1262 ③] 이 질문의 셀프 답을 동료 리뷰 작성자에게 참고로 보일지 고를 수 있나 —
 * 셀프(또는 유형 미정) 평가지의 질문. 설명 항목은 답이 없어 고를 것이 없다.
 */
export function supportsPeerVisible(q, reviewType) {
  if (isNoteItem(q)) return false;
  return !reviewType || reviewType === 'self';
}

// [⑤] 결과 공개 범위 — 「누가 작성하는가」가 아니라 「이 답변을 누가 보는가」.
export const DISCLOSURE_AUDIENCES = [
  { id: 'evaluatee', labelKey: 'audienceEvaluatee' },
  { id: 'manager', labelKey: 'audienceManager' },
  { id: 'upper', labelKey: 'audienceUpper' },
  { id: 'hr', labelKey: 'audienceHr' },
  { id: 'calibration_committee', labelKey: 'audienceCommittee' },
];
/**
 * [PW-3752 · HR §5.12.2 · §5.12.3] 셀프 평가지가 고를 수 있는 공개 대상 — «HR»·«캘리브레이션 위원회» 둘뿐이다.
 * 피평가자는 작성자 본인이고, 조직장이 팀원 셀프를 보는 길은 따로 있다(하향 근거 칸). 기본은 둘 다 꺼짐(`DEFAULT_DISCLOSURE.self` = null).
 */
export const SELF_DISCLOSURE_AUDIENCE_IDS = ['hr', 'calibration_committee'];
export const SELF_DISCLOSURE_AUDIENCES = DISCLOSURE_AUDIENCES.filter((a) => SELF_DISCLOSURE_AUDIENCE_IDS.includes(a.id));
/**
 * [PW-3752] 셀프 항목의 공개 범위 — 공개 대상 둘만 남기고 나머지 축은 고정(실명 · 최소 인원 없음 · AI 요약 대체 꺼짐).
 * 켜진 대상이 없으면 null(서버가 받는 «비공개» 값). 순서는 HR → 캘리브레이션 위원회.
 */
export function selfDisclosureFrom(audience) {
  const picked = SELF_DISCLOSURE_AUDIENCE_IDS.filter((id) => (audience || []).includes(id));
  if (picked.length === 0) return null;
  return { audience: picked, identity: 'named', minResponses: null, aiSummaryOnly: false };
}
/** [PW-3752] 셀프 항목 공개 대상 하나를 켜고 끈 결과(위 규칙대로 null 이 될 수 있다). */
export function toggleSelfAudience(disclosure, id) {
  const cur = disclosure?.audience || [];
  return selfDisclosureFrom(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
}
export const IDENTITY_OPTIONS = [
  { id: 'named', labelKey: 'identityNamed', descKey: 'identityNamedDesc' },
  { id: 'role_only', labelKey: 'identityRoleOnly', descKey: 'identityRoleOnlyDesc' },
  { id: 'anonymous', labelKey: 'identityAnonymous', descKey: 'identityAnonymousDesc' },
];
/**
 * [PW-2426] 이 리뷰 유형에서 고를 수 있는 작성자 표기. 상향에는 «관계만»이 없다 — 쓰는 사람이 모두 그 리더의
 * 팀원이라 «팀원» 하나만 보여 «익명»과 같다(HR 정책 §5.12.3). 동료·하향은 셋 그대로.
 */
export function identityOptionsFor(reviewType) {
  return reviewType === 'upward' ? IDENTITY_OPTIONS.filter((o) => o.id !== 'role_only') : IDENTITY_OPTIONS;
}
/** [PW-2426] 화면에 켜 보일 작성자 표기 — 상향 항목의 옛 «관계만» 값은 «익명»이 켜진 것으로 보인다. */
export function shownIdentity(identity, reviewType) {
  const v = identity || 'anonymous';
  return reviewType === 'upward' && v === 'role_only' ? 'anonymous' : v;
}
export const DEFAULT_MIN_RESPONSES = 3;
/**
 * 리뷰 유형별 기본값 (policy §5.12.3).
 * - 셀프는 null = 공개 대상 둘(HR·캘리브레이션 위원회) 다 꺼짐. [PW-3752] 예전엔 «블록 미표시»였다 —
 *   이제 블록에 공개 대상 칩 둘만 선다. null 을 다른 유형(하향) 기본값으로 메우지 않는다.
 * - 동료에 「피평가자」가 없는 이유: 공개는 조직이 준비됐을 때 **켜는 것**이지 기본값이 아니다
 * - 상향에 「차상위 조직장」이 없는 이유: 「아무에게도 공개 안 함」이 기본인 회사가 있다
 *   (David 확정 2026-08-23 — 초안 ON 에서 뒤집힘)
 */
export const DEFAULT_DISCLOSURE = {
  self: null,
  peer: {
    audience: ['manager', 'hr', 'calibration_committee'],
    identity: 'anonymous',
    minResponses: DEFAULT_MIN_RESPONSES,
    aiSummaryOnly: false,
  },
  upward: {
    audience: ['hr'],
    identity: 'anonymous',
    minResponses: DEFAULT_MIN_RESPONSES,
    aiSummaryOnly: false,
  },
  leader: {
    audience: ['evaluatee', 'hr', 'calibration_committee'],
    identity: 'named',
    minResponses: null,
    aiSummaryOnly: false,
  },
};

/**
 * PW-2683 — 기본 평가지의 분류 이름. 예전에는 «성과 (What)»처럼 영어를 붙여 저장했는데, 앱에서 영어를
 * 걷어낸 뒤(11-07)에도 그대로 나오고 2단계 새 항목 칸에서는 «성과 (What» 처럼 잘렸다(11-11 dev).
 * 새로 만드는 평가지는 한국어 이름만 저장하고, 이미 옛 이름으로 저장된 평가지는 화면에 그릴 때 옮긴다.
 * 업적·역량·성장 가르기 표는 옛 이름·새 이름을 둘 다 갖는다(서버 `rules/eval-item-category.ts` 와 같다).
 */
export const SECTION_WORK = '성과';
export const SECTION_COMPETENCY = '역량';
export const SECTION_GROWTH = '성장';
const LEGACY_SECTION_NAME = {
  '성과 (What)': SECTION_WORK,
  '역량 (How)': SECTION_COMPETENCY,
  '성장 (Growth)': SECTION_GROWTH,
};
/** 저장된 분류 이름을 화면에 그릴 이름으로 — 옛 영어 섞인 기본 이름만 한국어로 옮기고 나머지는 그대로. */
export function sectionDisplayName(section) {
  if (section == null) return section;
  const raw = String(section).trim();
  return LEGACY_SECTION_NAME[raw] ?? section;
}

// 섹션별 색(시안 SECTION_COLORS): 성과=blue, 역량=purple, 성장=green, 최종등급=amber.
export const SECTION_COLORS = {
  [SECTION_WORK]: 'var(--utility-blue-600)',
  [SECTION_COMPETENCY]: 'var(--utility-purple-600)',
  [SECTION_GROWTH]: 'var(--utility-success-600)',
  '최종 등급 결정': 'var(--utility-warning-600)',
};
/**
 * 저장된 구분 값별 색 — 제품은 구분을 `work_achievement` 등 내부 값으로 저장하고 화면에는
 * 「업적」처럼 옮긴 말만 그린다. 옮긴 말은 언어마다 달라 위 표(시안 문구)로는 못 찾으므로
 * 저장 값으로 먼저 찾는다(PW-1030). 성과=blue·역량=purple·성장=green 은 시안의 짝을 따른다.
 */
export const CATEGORY_COLORS = {
  work_achievement: 'var(--utility-blue-600)',
  competency: 'var(--utility-purple-600)',
  growth: 'var(--utility-success-600)',
};
/** 구분 칩 색. `category`(저장 값)가 표에 있으면 그것, 없으면 보이는 문구(시안 문구)로 찾는다. */
export const sectionColor = (s, category) =>
  CATEGORY_COLORS[category] || SECTION_COLORS[sectionDisplayName(s)] || 'var(--text-tertiary)';

/**
 * 저장된 구분이 업적·역량·성장 중 어느 쪽인가 — 모르면 null (PW-1464).
 *
 * 구분 값은 두 모양으로 저장된다. 어드민 템플릿 편집은 `competency` 같은 내부 값을, 사이클
 * 만들기 마법사의 기본 평가지(`evalTemplatePresets.js`)는 「역량 (How)」 같은 문장을 그대로
 * 저장한다. 내부 값만 보고 가르면 마법사로 만든 평가지에서는 역량 항목을 못 알아본다 — 셀프
 * 리뷰 역량 섹션 머리 표시가 늘 빠졌다. 서버의 같은 판정은 `backend/src/eval-cycles/rules/
 * eval-item-category.ts` 이고, 문장 표는 위 `SECTION_COLORS` 의 열쇠와 같다.
 */
const SECTION_KIND = {
  [SECTION_WORK]: 'work_achievement',
  [SECTION_COMPETENCY]: 'competency',
  [SECTION_GROWTH]: 'growth',
};
export function categoryKind(category) {
  const raw = String(category ?? '').trim();
  if (!raw) return null;
  const lower = raw.toLowerCase();
  if (lower === 'work_achievement' || lower === 'competency' || lower === 'growth') return lower;
  return SECTION_KIND[sectionDisplayName(raw)] ?? null;
}

/**
 * [PW-1995] 답에 저장된 분류를 그대로 보여 줄 이름 — 사람이 지은 이름(「성과」 등)이면 그 이름(옛 «성과 (What)»은 «성과»로),
 * 내부 값(`work_achievement` 같은 영문 소문자·`snake_case`)이거나 비었으면 `null`.
 * 근거 칸·리포트가 «업적»·«역량» 같은 고정 이름은 `null` 일 때만 붙인다.
 */
const CODE_SHAPED = /^[a-z][a-z0-9]*(_[a-z0-9]+)*$/;
export function storedCategoryName(category) {
  const raw = String(category ?? '').trim();
  return raw && !CODE_SHAPED.test(raw) ? sectionDisplayName(raw) : null;
}

/** 섹션별로 항목을 묶는다 — 미리보기·평가지 렌더가 같은 순서로 그리게 한다. */
export function groupBySection(items) {
  const groups = [];
  (items || []).forEach((q) => {
    // PW-2683 — 옛 이름(«성과 (What)»)과 새 이름(«성과»)이 섞여도 한 묶음으로, 이름은 한국어로.
    const sec = sectionDisplayName(q.section);
    let g = groups.find((s) => s.sec === sec);
    if (!g) {
      g = { sec, items: [] };
      groups.push(g);
    }
    g.items.push(q);
  });
  return groups;
}

/**
 * PW-2580 — 동료 답 앞에 붙는 작성자 표시. 그 답을 쓴 항목의 작성자 표기를 따른다(David 2026-11-04):
 * 실명 = 서버가 실은 이름(`authorName`) · 관계만 = «동료» · 익명 = «동료 (익명)». 공개 대상 모두에게 같다.
 * 표기를 싣지 않은 답(동료 답이 아니거나 옛 서버)은 null — 아무것도 붙이지 않는다.
 */
export const peerAuthorLabel = (a, L) => {
  if (a?.authorName) return a.authorName;
  if (a?.authorIdentity === 'role_only') return L.peerAuthorRoleOnly ?? '동료';
  if (a?.authorIdentity === 'anonymous') return L.peerAuthorAnon ?? '동료 (익명)';
  return null;
};
