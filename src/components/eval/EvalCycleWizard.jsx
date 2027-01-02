import { useAiDraftLifecycle } from '../shared/useAiDraftLifecycle.js';
import Button from '../shared/Button.jsx';
import WordTip from '../shared/WordTip.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { appFailureText, isNotifiedFailure } from '../shared/notifiedFailure.js';
import { Fragment, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import useSelectAllOnClick from '../shared/useSelectAllOnClick.js';
import ChipFold from '../shared/ChipFold.jsx';
import CommitteePickSummary from './CommitteePickSummary.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Chip from '../shared/Chip.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import PagedListEnd from '../shared/PagedListEnd.jsx';
import Avatar from '../shared/Avatar.jsx';
import SidePanelShell from '../shared/SidePanelShell.jsx';
import AppConfirmModal from '../shared/ConfirmModal.jsx';
import DatePicker from '../shared/DatePicker.jsx';
import { normalize as normalizeDateText, isIsoDate as isCalendarDate } from '../shared/dateText.js';
import TimeInput from '../shared/TimeInput.jsx';
import TextInput from '../shared/TextInput.jsx';
import { FieldError } from '../shared/FormField.jsx';
import TextArea from '../shared/TextArea.jsx';
import Select from '../shared/Select.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import Toast from '../shared/Toast.jsx';
import Stack from '../shared/Stack.jsx';
import EvalHintTip from './EvalHintTip.jsx';
import { EvalUpwardMissingLine } from './EvalUpwardMissing.jsx';
import RosterTable from '../shared/RosterTable.jsx';
import { joinHintSentences } from './joinHintSentences.js';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import {
  ArrowLeftGlyph,
  ArrowRightGlyph,
  ChatGlyph,
  CalendarGlyph,
  CheckGlyph,
  ClockGlyph,
  CloseGlyph,
  EyeGlyph,
  FileTextGlyph,
  FolderGlyph,
  LockKeyholeSquareGlyph,
  MailGlyph,
  MinusGlyph,
  PaperclipGlyph,
  PencilGlyph,
  PlusGlyph,
  ChevronRightGlyph,
  SearchGlyph,
  SettingsGlyph,
  UserGlyph,
  UsersGlyph,
} from '../shared/lineIcons.jsx';
// [PW-435 ①] 위자드 3단계와 사이클 목록 일정 수정 창이 같은 표기를 쓴다.
import { weekdayOfIsoDate, stampScheduleInputLine } from './evalScheduleStamp.js';
import { pickParticle } from '../shared/koreanParticle.js';
// [PW-614] 지난 날짜 판정도 두 화면이 같은 것을 쓴다.
import {
  isPastScheduleEnd,
  isPastScheduleStart,
  isReminderBeforePhaseStart,
  phaseHasTemplate,
} from './evalSchedulePast.js';
// [PW-1461 · 정책 §4.5] 겹침 판정·안내 창도 일정 수정 창과 같은 것을 쓴다.
import { freshOverlapPairs, getOverlapPairs, overlapIdsOf } from './evalScheduleOverlap.js';
import EvalScheduleOverlapAlert from './EvalScheduleOverlapAlert.jsx';
import ScheduleChangeConfirm from './ScheduleChangeConfirm.jsx';
import { AlertIcon, CheckCircleIcon, InfoIcon, ZapIcon } from './evalIcons.jsx';
import { autoCommitteeIdsOf } from './calibrationAutoCommittee.js';
// [PW-527 ①③] 항목 설정판과 평가지 렌더는 「평가 템플릿」 화면과 **나눠 쓰는 부품**이다.
// 여기 안에 두면 마법사 밖에서 쓸 수 없어, 같은 판이 두 화면에 각각 생긴다 (정책 §6.3).
import {
  EvalTemplateGradeFoot,
  EvalTemplateGradeRows,
  PresetTextInput,
  EvalTemplateItemRow,
  GripIcon,
  ReorderHandle,
} from './EvalTemplateBuilder.jsx';
import {
  TEMPLATE_MAX_GRADES,
  TEMPLATE_MIN_GRADES,
  isTemplateGradeInvalid,
  templateGradeIssues,
} from './evalTemplateGradeRules.js';
import { useHandleReorder } from './useHandleReorder.js';
import { gradeKeywordsForSave } from './evalGradeKeywords.js';
import { draftsDiffer, stableStringify } from './evalDraftsDiffer.js';
import EvalSheetBody from './EvalSheetBody.jsx';
import EvalWizardChipPicker from './EvalWizardChipPicker.jsx';
import { CHIP_PICKER_SEARCH_MIN, filterByQuery } from './chipPickerFilter.js';
import {
  CHECK_MAX_OPTIONS,
  CHECK_MIN_OPTIONS,
  DEFAULT_CHECK_OPTIONS,
  DEFAULT_DISCLOSURE,
  selfDisclosureFrom,
  toggleSelfAudience,
  DEFAULT_MIN_RESPONSES,
  NOTE_KIND,
  QUESTION_TYPES,
  GROWTH_TYPE_OPTIONS,
  fill,
  filledOptions,
  isAiDraftOn,
  isNoteItem,
  questionItems,
  scaleMaxOf,
  sectionColor,
  sectionDisplayName,
  SECTION_WORK,
  supportsGrowthType,
} from './evalTemplateItemModel.js';
import Switch from '../shared/Switch.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import { TEMPLATE_PRESETS, presetFor, DEFAULT_GRADES } from './evalTemplatePresets.js';
// [PW-1594] 하향 평가 차수 — 단계 id 펼치기·묶음 이동·등급 체계 일치·배정 칸 경고는 한 모듈이 판정한다.
import {
  alignLeaderCells,
  assignLeaderCell,
  cellKey as leaderCellKey,
  cellsForConfirm,
  concurrentCellsForRequest,
  concurrentCellsOf,
  toggleConcurrentCell,
  clampLeaderRounds,
  computeLeaderWarnings,
  dropAllLeaderKeys,
  dropRoundsAbove,
  expandLeaderPhases,
  isLeaderPhaseId,
  leaderAssignmentCounts,
  leaderGradeMismatch,
  LEADER_LOAD_LIMIT_DEFAULT,
  leaderGroupSig,
  leaderLoadByEvaluator,
  leaderPhaseId,
  leaderRoundOf,
  mergeRecommendedCells,
  moveGroupedPhase,
  phaseGroupId,
  calibrationBeforeLeader,
  normalizePhaseConstraints,
  normalizeLeaderOrder,
  normalizeLeaderRules,
  normalizeLoadLimit,
  overloadedEvaluators,
  phaseBaseId,
  revertLeaderCell,
  skipLeaderCell,
  summarizeLeaderWarnings,
  topRoundHasNoRecommendation,
  withOverloadWarnings,
  leaderLoadLimitOk,
} from './evalLeaderRounds.js';
import { applyLeaderBulk } from './evalLeaderTable.js';
import EvalLeaderAssignmentSection from './EvalLeaderAssignmentSection.jsx';
import { axisValueLabel } from '../admin/jobAxis.js';
import { leavesBeforeDate, withoutLeavingBefore } from './evalRetiring.js';
import RetiringTag from './RetiringTag.jsx';
import { CalibAdjustmentModeField } from './CalibOpinionParts.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import Spinner from '../shared/Spinner.jsx';
import { highestFirst, pickOrder } from '../shared/hierarchyPickOrder.js';
import { EntityBadge, EntitySwatch } from '../orgchart/EntityParts.jsx';
import EvalTargetEntityRow from './EvalTargetEntityRow.jsx';
import {
  ENTITY_AXIS,
  countByEntity,
  entityFocusId,
  populationOf,
  resolveTargetEntities,
} from './evalTargetEntities.js';
import { clockText, dayInText, sentenceDay, spanText } from '../shared/displayDay.js';

// 고정 단계 자물쇠 아이콘 — design-page 정본 lock-keyhole-square.
// 두 곳 이상 쓰는 그림은 design-page `shared/lineIcons.jsx` 한 벌을 부른다(PW-1011).
/* PW-2683 — 제외 조건의 퇴사 고정 행(시안 admin_manage-peer-targets): «이름  [자물쇠] 항상 제외  (해당 N명)».
   글은 한 문구(«이름 · 항상 제외 · 해당 N명») 그대로 두고 « · » 로 갈라 칠만 나눈다. 셋으로 안 갈리면 전처럼 한 줄. */
function ResignedFixedLabel({ text }) {
  const parts = String(text).split(' · ');
  if (parts.length !== 3) {
    return (
      <span>
        <LockIcon size={11} /> {text}
      </span>
    );
  }
  const [name, always, hit] = parts;
  return (
    <span className="evc-excl-fixed">
      <span>{name}</span>
      <span className="evc-excl-fixed-lock">
        <LockIcon size={12} />
        {always}
      </span>
      <StatusBadge tone="neutral" className="admin-emp-role-pill" data-testid="evc-wiz-excl-resigned-count">
        {hit}
      </StatusBadge>
    </span>
  );
}

/**
 * [PW-3755] 정거장 상태 줄을 «줄어드는 앞 · 늘 보이는 뒤»로 나눈다 — 템플릿 이름이 길어도 판 번호(` v{n}`)와
 * 그 뒤(` · 보관됨` 등)는 «…»로 잘리지 않는다(앞만 줄어든다). 판 번호가 없으면 통째로 앞.
 */
function splitStationState(text) {
  const m = /^(.*)( v\d+(?: · .*)?)$/.exec(String(text ?? ''));
  const head = m ? m[1] : String(text ?? '');
  const tail = m ? m[2] : '';
  return (
    <>
      <span className="evc-tpl-station-state-head">{head}</span>
      {tail && <span className="evc-tpl-station-state-tail">{tail.replace(/ /g, '\u00a0')}</span>}
    </>
  );
}

function LockIcon({ size = 13 }) {
  return <LockKeyholeSquareGlyph size={size} />;
}

// 소형 유틸리티 아이콘(인라인 SVG). 이모지 글리프 대신 currentColor·size prop 으로
// 톤을 맞춘다. viewBox 0 0 24 24, stroke 기반(Feather 계열 표준 글리프).
function svgProps(size) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    'aria-hidden': true,
    // 인라인(텍스트 옆) 배치 시 수직 정렬. flex 컨테이너에선 무시된다.
    style: { verticalAlign: 'middle' },
  };
}
// 간소형 프리셋 — 문서(간단 코멘트).
function DocIcon({ size = 16 }) {
  return <FileTextGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 중간형 프리셋(권장) — 별.
function StarIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
    </svg>
  );
}
// 세분화형 프리셋 — 레이어(세부 척도).
function LayersIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <polygon points="12 2 2 7 12 12 22 7 12 2" />
      <polyline points="2 17 12 22 22 17" />
      <polyline points="2 12 12 17 22 12" />
    </svg>
  );
}
// 미리보기 — 눈.
function EyeIcon({ size = 16 }) {
  return <EyeGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 불러온 원본 표시 — 클립.
function PaperclipIcon({ size = 16 }) {
  return <PaperclipGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 전체 목록에서 찾기 — 폴더.
function FolderIcon({ size = 16 }) {
  return <FolderGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 이메일 채널 — 봉투.
function MailIcon({ size = 16 }) {
  return <MailGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 슬랙 채널 — 말풍선.
function ChatIcon({ size = 16 }) {
  return <ChatGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 슬랙 DM — 사람.
function UserIcon({ size = 16 }) {
  return <UserGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 슬랙 채널 모드 — 해시.
function HashIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <line x1="4" y1="9" x2="20" y2="9" />
      <line x1="4" y1="15" x2="20" y2="15" />
      <line x1="10" y1="3" x2="8" y2="21" />
      <line x1="16" y1="3" x2="14" y2="21" />
    </svg>
  );
}
// 점수 이유 필수/선택 — 연필.
function PencilIcon({ size = 16 }) {
  return <PencilGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 리마인더 — 종.
function BellIcon({ size = 16 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.73 21a2 2 0 0 1-3.46 0" />
    </svg>
  );
}
// 리마인더 상세 — 톱니바퀴.
function GearIcon({ size = 16 }) {
  return <SettingsGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
// 참조 대상 — 사람들.
function UsersIcon({ size = 16 }) {
  return <UsersGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}

// PW-443 4 대상자 — 조직 트리 · 5축 필터 · 대상/제외 이동에 쓰는 글리프.
// 돋보기·깔때기·삼각·화살표·닫기를 이모지 글리프로 쓰지 않는다 — OS·폰트마다 모양이
// 갈리고, color 를 상속하지 못해 상태별 색을 줄 수 없다.
function SearchIcon({ size = 14 }) {
  return <SearchGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
function FilterIcon({ size = 14 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M3 5h18l-7 8v6l-4 2v-8Z" />
    </svg>
  );
}
/** 접기·펴기 삼각. `open` 이면 아래, 아니면 오른쪽. */
function CaretIcon({ size = 12, open = false }) {
  return (
    <svg {...svgProps(size)}>
      {open ? <path d="m6 9 6 6 6-6" /> : <path d="m9 6 6 6-6 6" />}
    </svg>
  );
}
function ArrowRightIcon({ size = 13 }) {
  return <ArrowRightGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
function ArrowLeftIcon({ size = 13 }) {
  return <ArrowLeftGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
function CloseIcon({ size = 12 }) {
  return <CloseGlyph size={size} style={{ verticalAlign: 'middle' }} />;
}
function UndoIcon({ size = 13 }) {
  return (
    <svg {...svgProps(size)}>
      <path d="M3 7v6h6" />
      <path d="M3.5 13a9 9 0 1 0 2.6-6.4L3 9.5" />
    </svg>
  );
}

// 단계 일정은 '날짜 + 시·분'(2026-07-02 결정). 저장 포맷은 datetime-local 과 같은
// 'YYYY-MM-DDTHH:mm' 이며, 시각을 지정하지 않으면 시작 09:00 · 종료 18:00 을 쓴다.
// 날짜만 저장된 기존 사이클도 그대로 읽히도록 두 포맷을 모두 받아 준다.
const DEFAULT_TIME = { start: '09:00', end: '18:00' };
const datePart = (v) => (v || '').slice(0, 10);
const timePart = (v, field) =>
  (v || '').length >= 16 ? v.slice(11, 16) : DEFAULT_TIME[field];
const joinDateTime = (date, time) => (date ? `${date}T${time}` : '');


// 'YYYY-MM-DD' 문자열 ↔ Date 변환 (DatePicker 는 Date 를 주고받는다).
const dateToIso = (date) => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};
const isoToDate = (iso) => {
  const [y, m, d] = datePart(iso).split('-').map(Number);
  return y ? new Date(y, m - 1, d) : new Date();
};

/* ─────────────────────────────────────────────────────────────────────────
   PW-528 — 날짜 칸의 값 검증.

   ① 종전에는 「채워졌는가」(`startDate && endDate`)만 봤다. 그래서 시작 8/30 ·
      종료 8/6 처럼 순서가 뒤집힌 값도 그대로 다음 단계로 넘어갔다.
   ③ 그리고 날짜 칸이 <button> 이라 달력으로만 고를 수 있었다. 직접 칠 수 있게 되면
      「2026-0」 처럼 «치는 중» 인 값이 들어오므로, 온전한 날짜인지 따로 봐야 한다.
   ───────────────────────────────────────────────────────────────────────── */

/** 「YYYY-MM-DD」 모양이면서 달력에 실제로 있는 날인가(2026-02-30 을 걸러낸다). */
const isIsoDate = (v) => isCalendarDate(v || ''); // 공용 날짜 칸과 같은 판정(연도 0026 도 거른다 — PW-3226)
/**
 * 종료가 시작보다 앞인가. 둘 다 온전한 값일 때만 판정한다 — 치는 중인 값을 오류로
 * 만들면 「2026-」 까지 쳤을 뿐인데 빨개진다.
 * 자릿수가 고정된 ISO 라 문자열 비교로 충분하다(시각이 붙어 있어도 앞 10자만 본다).
 */
const rangeOutOfOrder = (start, end) => {
  const s = datePart(start);
  const e = datePart(end);
  return isIsoDate(s) && isIsoDate(e) && e < s;
};
/** 단계 일정은 날짜+시각이라 같은 날이면 시각까지 본다. */
const dateTimeOutOfOrder = (start, end) => {
  if (!datePart(start) || !datePart(end)) return false;
  if (!isIsoDate(datePart(start)) || !isIsoDate(datePart(end))) return false;
  return joinDateTime(datePart(end), timePart(end, 'end')) <
    joinDateTime(datePart(start), timePart(start, 'start'));
};

/**
 * DateField — 「달력으로 고르기」와 「직접 치기」를 둘 다 받는 날짜 칸 (PW-528 ③).
 *
 * 종전 <button> 과 **보이는 모양이 같다** — 같은 `evc-input evc-date-btn` 상자이고,
 * 눌렀을 때 달력이 뜨는 것도 그대로다. 달라진 것은 캐럿이 생겨 값을 칠 수 있다는 것뿐.
 * 먼 날짜로 가려고 달을 여러 번 넘길 필요가 없어진다.
 *
 * `onClose` — 달력을 연 채 Tab · Shift+Tab 으로 떠나거나 포커스가 칸·달력 밖으로 가면 부른다. 공용 DateInput 과 같은
 * 규칙(pivit-work PW-3226 — 달력이 남아 다음 칸을 가리거나 Tab 이 달력 버튼으로 갔다). 마우스로 처음 눌러 들어오면
 * 글자 전체를 골라 둔다 — 10글자 꽉 찬 칸에 친 날짜가 덮어쓴다.
 */
function DateField({ id, value, onType, onOpen, onClose, isOpen, invalid, describedBy, testId, ariaLabel, className, disabled, icon, placeholder = 'YYYY-MM-DD', plain = false }) {
  const selectAll = useSelectAllOnClick();
  /* PW-2683 — icon 이면 칸 왼쪽에 달력 선 아이콘(시안 admin_wizard-1·3). 칸 값·모양은 그대로, 감싸는 칸만 더한다. */
  if (icon) {
    return (
      <span className="evc-date-iconwrap">
        <CalendarGlyph size={16} className="evc-field-lead-icon" aria-hidden="true" />
        <DateField
          id={id}
          value={value}
          onType={onType}
          onOpen={onOpen}
          onClose={onClose}
          isOpen={isOpen}
          invalid={invalid}
          describedBy={describedBy}
          testId={testId}
          ariaLabel={ariaLabel}
          className={[className, 'has-lead-icon'].filter(Boolean).join(' ')}
          disabled={disabled}
          placeholder={placeholder}
        />
      </span>
    );
  }
  return (
    <TextInput
      id={id}
      inputMode="numeric"
      autoComplete="off"
      className={[
        /* PW-550 — plain: 위원회 카드처럼 둘레 칸(제목·검색)이 공용 TextInput 모양인 자리에서는 그 칸과 같은 모양으로 둔다. */
        plain ? '' : 'evc-input evc-date-btn',
        className || '',
        isOpen ? 'is-open' : '',
      ].filter(Boolean).join(' ')}
      value={value}
      onChange={(e) => onType(e.target.value)}
      onClick={onOpen}
      {...selectAll}
      onKeyDown={(e) => {
        if (e.key === 'Tab' && isOpen && onClose) flushSync(onClose);
      }}
      onBlur={(e) => {
        const to = e.relatedTarget;
        if (isOpen && onClose && to instanceof Element && !to.closest('.dp-datepicker')) onClose();
      }}
      placeholder={placeholder}
      maxLength={10}
      disabled={disabled}
      aria-label={ariaLabel}
      // 틀림 표시(빨간 테두리·is-invalid)는 공용 칸이 붙인다. 왜 틀렸는지 알리는 문구가 있으면
      // 그 id 를 받아 칸에 잇는다 — 화면 읽기 프로그램이 「이 칸이 틀렸다 — 이유」를 읽는다 (PW-1012).
      invalid={!!invalid}
      aria-describedby={invalid ? describedBy : undefined}
      data-testid={testId}
    />
  );
}

/**
 * EvalCycleWizard — 새 평가 사이클 생성 마법사.
 *
 * 이번 슬라이스: 3 스텝(기본 정보 / 단계별 일정 / 확인·생성). prop 으로 받은 labels(L)와
 * onSubmit/onCancel 로 동작하는 순수 컴포넌트. 생성은 draft 로만 만들고, 오픈은 목록에서
 * 별도 수행(생성/오픈 분리). 템플릿·등급·대상자 스텝은 후속 슬라이스에서 확장.
 */

const REVIEW_TYPE_KEYS = {
  self: 'reviewSelf',
  peer: 'reviewPeer',
  upward: 'reviewUpward',
  leader: 'reviewLeader',
};

const PEER_MODES = [
  { key: 'ai_recommend', label: 'modeAiRecommend', badge: 'recommendedBadge' },
  { key: 'self_select', label: 'modeSelfSelect' },
  { key: 'leader_assign', label: 'modeLeaderAssign' },
  { key: 'hr_assign', label: 'modeHrAssign', badge: 'exceptionBadge' },
];

/**
 * 단계별 일정 모델(정책 §5.2.1). 축이 **둘**이다 — 하나로 합치지 않는다.
 *
 *  - `listedBy` — **등재 조건**. 「이 단계가 목록에 나타나는가」
 *      · `'types'`  1단계에서 고른 평가 종류에 있어야 나타난다
 *      · `'always'` 평가 종류와 무관하게 항상 나타난다(운영 절차라 `types` 에 없다)
 *  - `required` — **필수 여부**. 「토글로 끌 수 있는가」. 지금은 `share` 하나뿐이다
 *
 * 🔴 PW-435 ②③④ — 종전에는 `required: true` 하나가 «나타난다» 와 «끌 수 없다» 를
 * 동시에 뜻했다. 그래서 **1단계에서 셀프 리뷰를 고르지 않아도 셀프 단계가 나타나고
 * 끌 수도 없었다.** 축이 둘인데 값이 하나였던 것이 지적 셋의 공통 뿌리였다.
 *
 * 캘리브레이션의 **기본값은 ON 을 유지**한다 — 요구는 «끌 수 있게» 이지 «기본을 꺼라»
 * 가 아니다. 기본을 OFF 로 두면 쓰는 조직이 매번 켜야 하는 반대 방향의 같은 불편이다.
 * 결과 발송만 필수로 남긴 근거는 «끄면 피평가자가 결과를 영영 못 보고 사이클 종결
 * 판정(§6)이 성립하지 않는다» 이다.
 *
 *  - self·share 는 앵커(양끝 고정, DnD 불가). 중간 단계만 재배열.
 *  - 하향 단계 id 는 'leader'(리뷰종류 id 와 1:1; manager 개명은 별도 마이그레이션).
 */
const ALL_PHASES = [
  { id: 'self', nameKey: 'phaseSelf', targetKey: 'ownerEvaluatee', listedBy: 'types', anchor: true },
  { id: 'peer_confirm', nameKey: 'phasePeerConfirm', targetKey: 'ownerLeader', listedBy: 'types', dependsOn: 'peer' },
  { id: 'peer', nameKey: 'phasePeer', targetKey: 'ownerPeer', listedBy: 'types' },
  { id: 'upward', nameKey: 'phaseUpward', targetKey: 'ownerEvaluatee', listedBy: 'types' },
  { id: 'leader', nameKey: 'phaseLeader', targetKey: 'ownerLeader', listedBy: 'types' },
  // 조정·확정은 캘리브레이션 위원회 몫이고 HR 은 조회 전용(§3 재설계).
  // 평가 종류가 아니라 운영 절차라 항상 등재되지만, 필수는 아니다(PW-435 ④).
  { id: 'calibration', nameKey: 'phaseCalibration', targetKey: 'ownerCommittee', listedBy: 'always' },
  // §4.1.2 6단계 — 피평가자별 통합 요약을 조직장이 1차 검수(HR 은 열람).
  { id: 'report_review', nameKey: 'phaseReportReview', targetKey: 'ownerLeaderHr', listedBy: 'always' },
  { id: 'share', nameKey: 'phaseShare', targetKey: 'ownerHr', listedBy: 'always', required: true, anchor: true },
];
/** 캘리브레이션 단계 id — 이 단계가 꺼지면 위자드 5단계(위원회)를 건너뛴다. */
const CALIBRATION_PHASE_ID = 'calibration';
/** 위자드 5단계(캘리브레이션 위원회)의 0-based 인덱스. */
const COMMITTEE_STEP_INDEX = 4;
/** 위자드 3단계(단계별 일정)의 0-based 인덱스 — 건너뛴 5단계의 안내가 여기로 돌려보낸다. */
const SCHEDULE_STEP_INDEX = 2;
// 단계 → 평가 유형(적용 템플릿 매핑용). 이 유형 템플릿만 해당 단계에 매핑 가능.
const PHASE_TO_REVIEW_TYPE = { self: 'self', peer: 'peer', upward: 'upward', leader: 'leader' };
// §5.2.1 단계별 리마인더 커스텀 — 단계당 복수 리마인더 자유 설정
const REMINDER_CHANNELS = [
  { id: 'email', labelKey: 'reminderChEmail', Icon: MailIcon },
  { id: 'slack', labelKey: 'reminderChSlack', Icon: ChatIcon },
];
/** 리마인더 «D-N일» 범위 — 정책 §5.2.1 «D-오프셋 0~60». 서버(INPUT_LIMITS.evalReminderOffset)와 같은 값(pivit-work PW-2569). */
const REMINDER_OFFSET_MIN = 0;
const REMINDER_OFFSET_MAX = 60;
const REMINDER_ANCHORS = [
  { id: 'before_end', labelKey: 'reminderAnchorEnd' },
  { id: 'before_start', labelKey: 'reminderAnchorStart' },
];
// 단계별 '미제출 당사자' 요약 라벨(받는 사람 요약용)
const PHASE_RESPONDER_SHORT = {
  self: 'reminderRespSelf',
  peer: 'reminderRespPeer',
  upward: 'reminderRespUpward',
  leader: 'reminderRespLeader',
  peer_confirm: 'reminderRespLeader',
  calibration: 'reminderRespCalib',
  report_review: 'reminderRespLeader',
  share: 'reminderRespShare',
};
/**
 * 이 파일 «안» 의 채널 목록은 **디자인 데모용 예시값**이다 [PW-530 ④].
 *
 * 정책 §5.2.1 은 「워크스페이스 **연동 채널 목록**에서 선택 · 연동 API로 로드」로 정해
 * 두었으므로, 제품에서는 소비 측이 `slackChannels` prop 으로 실제 채널을 넘긴다.
 * 넘기지 않으면(= design-page 데모) 아래 넷으로 동작한다.
 */
const SLACK_CHANNELS = ['#performance-review', '#hr-notice', '#team-lead', '#general'];
/** 채널 이름을 항상 `#` 하나로 시작하게 맞춘다 — API 는 `#` 없이 준다. */
const normalizeChannel = (c) => {
  const name = typeof c === 'string' ? c : c?.name ?? '';
  const trimmed = String(name).trim();
  if (!trimmed) return '';
  return trimmed.startsWith('#') ? trimmed : `#${trimmed}`;
};
// ⚙ 상세(sub-slice B): 참조 대상 · 이메일 템플릿 · 슬랙 상세
// 당사자(self) + 리더·HR 참조(에스컬레이션). 단계별 당사자 역할과 겹치면 중복 억제.
//
// [PW-529 · David 확정 2026-08-31] 당사자 «고정» 을 푼다 (정책 §5.2.1-B).
//   구: self 는 fixed:true 라 «끌 수 없었고», 그래서 「당사자 없이 리더·HR 에게만」 가는
//   리마인더를 만들 수 없었다. 이제 기본 켬이되 해제할 수 있다.
//   ⚠️ 수신자만 연 것이 아니다 — 셋이 함께 움직인다:
//     ① 하한: self·leader·hr 이 모두 꺼지면 저장 차단(수신자 0명)
//     ② 문구: self 를 끄면 그 리마인더는 「독촉」이 아니라 「현황 보고」다 → 후보가 갈린다
//     ③ 중복 억제: 「역할 동일」 → 「당사자 켜짐 && 역할 동일」로 «좁아진다»
const REMINDER_TARGETS = [
  { id: 'self', labelKey: 'reminderTgtSelf' },
  { id: 'leader', labelKey: 'reminderTgtLeader' },
  { id: 'hr', labelKey: 'reminderTgtHr' },
];
/**
 * 당사자를 «켰는가» — 구 데이터에는 `self` 키가 아예 없다(개정 전에는 고정이라 필드가
 * 없었다). `!== false` 로 읽어 옛 사이클을 전부 「켬」으로 해석한다.
 */
const isSelfTargetOn = (targets) => targets?.self !== false;
// 단계별 당사자 역할 카테고리 — 참조(리더/HR) 중복 판정용
const PHASE_RESPONDER_ROLE = {
  self: 'member', peer: 'member', upward: 'member',
  leader: 'leader', peer_confirm: 'leader', report_review: 'leader',
  calibration: 'hr', share: 'hr',
};
const SLACK_SEND_MODES = [
  { id: 'dm', labelKey: 'reminderSlackDm', Icon: UserIcon },
  { id: 'channel', labelKey: 'reminderSlackChannel', Icon: HashIcon },
];
/**
 * 리마인더 문구 [PW-435 ⑤] — **채널이 아니라 리마인더가 갖는다.**
 *
 * 🔴 종전 구조는 `reminders[].email.{template,subject,body}` 였다. 문구가 **이메일의
 * 소유물**이라, 슬랙만 켠 리마인더는 문구를 정할 자리도 확인할 자리도 없었다.
 * 제보의 「슬랙의 문구는 어디서 확인해야할지 고민됨」은 화면이 그렇게 보인 게 아니라
 * **실제로 그랬다.** 문구를 `message` 로 올리고 `email`·`slack` 에는 «어디로 보내는가»
 * 만 남긴다.
 *
 * 매체가 달라 문구가 늘 같을 수는 없다(이메일은 제목이 필수, 슬랙 DM 에는 제목 개념이
 * 없다). 그래도 **기본은 공통 1벌**이다 — 채널마다 2벌을 강제하면 한쪽만 고치고 잊는
 * 어긋남이 생긴다. 다른 문구가 필요한 조직에만 `slackSeparate` 로 분기를 연다.
 */
const MESSAGE_TEMPLATES = [
  { id: 'default', labelKey: 'reminderTplDefault' },
  { id: 'urgent', labelKey: 'reminderTplUrgent' },
  { id: 'custom', labelKey: 'reminderTplCustom' },
];
/**
 * 현황 보고형 문구 — **당사자를 끈 리마인더의 후보** [PW-529 · 정책 §5.2.1-B].
 *
 * 사전 정의 2종(`기본 리마인더`·`마감 임박`)은 「아직 제출하지 않으셨습니다」 같은
 * **2인칭 독촉문**이다. 당사자를 껐는데 후보를 그대로 두면 **HR 담당자가 그 문장을
 * 받는다** — 받는 사람을 바꾸면 «무엇을 말하는가»도 바뀐다. 후보 자체를 갈아 끼운다.
 */
const REPORT_TEMPLATES = [
  { id: 'report', labelKey: 'reminderTplReport' },
  { id: 'custom', labelKey: 'reminderTplCustom' },
];
// 사전 정의 템플릿 미리보기(읽기 전용, §14.2 spec 에서 관리) — 변수 토큰 그대로 표시
const MESSAGE_TEMPLATE_PREVIEW = {
  default: {
    subject: '[{cycleName}] {stage} 마감 D-{offset}',
    body: '{name}님, 아직 {stage}가 완료되지 않았습니다. {dueDate}까지 제출해주세요.',
    cta: '{stage} 완료하기: {link}',
  },
  urgent: {
    subject: '[{cycleName}] {stage} 마감 임박: {dueDate}까지',
    body: '{name}님, {dueDate}까지 제출하지 않으면 마감 후 제출이 불가합니다. 지금 완료해주세요.',
    cta: '지금 완료하기: {link}',
  },
  /* [PW-529] 당사자를 끈 리마인더용 — 「제출하세요」가 아니라 「지금 이런 상황입니다」다.
     받는 사람이 미제출자 본인이 아니므로 2인칭 독촉문을 쓸 수 없다. */
  report: {
    subject: '[{cycleName}] {stage} 진행 현황: {dueDate} 마감 D-{offset}',
    body: '{stage} 미제출 {pendingCount}명입니다. ({pendingList})',
    cta: '진행 현황 보기: {link}',
  },
  /* [PW-1997] 결과 발송·캘리브레이션은 제출하는 단계가 아니라 담당이 발송·등급 확정을 마치는
     운영 독촉이다 — 「제출해주세요」·「마감 후 제출이 불가합니다」를 쓰지 않는다. */
  share: {
    subject: '[{cycleName}] {stage} 마감 D-{offset}',
    body: '{name}님, 아직 결과 발송이 완료되지 않았습니다. {dueDate}까지 리포트 검수에서 결과를 발송해 주세요.',
    cta: '결과 발송하러 가기: {link}',
  },
  shareUrgent: {
    subject: '[{cycleName}] {stage} 마감 임박: {dueDate}까지',
    body: '{name}님, 결과 발송 마감이 {dueDate}입니다. 리포트 검수에서 지금 결과를 발송해 주세요.',
    cta: '결과 발송하러 가기: {link}',
  },
  calibration: {
    subject: '[{cycleName}] {stage} 마감 D-{offset}',
    body: '{name}님, 아직 캘리브레이션이 완료되지 않았습니다. {dueDate}까지 등급을 확정해 주세요.',
    cta: '캘리브레이션하러 가기: {link}',
  },
  calibrationUrgent: {
    subject: '[{cycleName}] {stage} 마감 임박: {dueDate}까지',
    body: '{name}님, 캘리브레이션 마감이 {dueDate}입니다. 지금 등급을 확정해 주세요.',
    cta: '캘리브레이션하러 가기: {link}',
  },
};
/** [PW-1997] 자기 문구를 따로 가진 단계 — 기본·마감 임박 두 템플릿만 갈아 끼운다. */
const OWN_MESSAGE_PHASES = ['share', 'calibration'];
const previewTemplateKey = (phaseId, template) => {
  if (OWN_MESSAGE_PHASES.includes(phaseId) && (template === 'default' || template === 'urgent')) {
    return template === 'urgent' ? `${phaseId}Urgent` : phaseId;
  }
  return template;
};
/**
 * 한 벌의 문구가 채널마다 어떻게 그려지는가 — **「슬랙 문구는 어디서 확인하나」에 대한
 * 화면상의 답이 이 줄이다.** 켠 채널만 나열한다.
 */
const CHANNEL_RENDER = [
  { id: 'email', Icon: MailIcon, labelKey: 'reminderChEmail', descKey: 'reminderRenderEmail' },
  { id: 'slack', Icon: ChatIcon, labelKey: 'reminderChSlack', descKey: 'reminderRenderSlack' },
];
/**
 * 치환 변수 정규 세트(SSOT: `spec-eval-cycle.md §14.0`).
 *
 * 🔴 PW-530 ② — 종전에는 토큰 문자열만 담은 배열이었다. 그래서 화면에 **이름밖에**
 * 못 그렸고, 인사담당자는 `{offset}` 이 「3」인지 「3일 전」인지, `{link}` 가 어디로
 * 가는 주소인지 알 수 없었다(어니스트: "저도 offset 과 link 가 어떠한 내용이
 * 들어가는지 모르겠더라구요"). 토큰에 «뜻»과 «예시»를 붙였다.
 *
 * 🔴 **PW-530 2차 — `labelKey` 를 더한다.** 1차는 뜻을 `title`(툴팁)에만 담았다. 궁금해서
 * 마우스를 올리는 사람에게는 답이 됐지만 **훑는 사람에게는 있는 줄도 몰랐고**, 화면에
 * 그려진 글자는 여전히 `{offset}` 하나였다 — 어니스트가 제기한 「인사담당자는 개발자가
 * 아니다」에 반만 답한 셈이다. 이제 칩은 «사람 말 이름 + 작은 토큰»을 함께 그린다.
 * 토큰은 지우지 않는다: 본문에 실제로 들어가는 글자가 그것이고, 오타를 눈으로 대조할
 * 근거도 그것이다. 툴팁은 그대로 두어 긴 설명을 맡는다.
 *
 * 문안은 여기 두지 않고 **소비 측 i18n** 에서 온다(`labelKey`·`descKey`·`sampleKey`) —
 * 이 파일은 한국어 문안의 소유자가 아니다. 키가 없으면 칩은 토큰만 그린다(문안이
 * 빠졌다고 화면이 깨지지는 않는다).
 *
 * `sample` 은 §14.0 표의 「예시 값」이며 **샘플 보기와 「이 문구에 쓴 변수」 줄이 함께
 * 쓰는 치환 값**이다 — 세 자리가 다른 값을 쓰면 같은 화면 안에서 한 변수가 서로 다른
 * 값으로 보인다.
 */
const MESSAGE_VAR_INFO = [
  { token: '{name}', labelKey: 'reminderVarNameLabel', descKey: 'reminderVarNameDesc', sampleKey: 'reminderVarNameSample' },
  { token: '{cycleName}', labelKey: 'reminderVarCycleLabel', descKey: 'reminderVarCycleDesc', sampleKey: 'reminderVarCycleSample' },
  { token: '{stage}', labelKey: 'reminderVarStageLabel', descKey: 'reminderVarStageDesc', sampleKey: 'reminderVarStageSample' },
  { token: '{dueDate}', labelKey: 'reminderVarDueLabel', descKey: 'reminderVarDueDesc', sampleKey: 'reminderVarDueSample' },
  { token: '{offset}', labelKey: 'reminderVarOffsetLabel', descKey: 'reminderVarOffsetDesc', sampleKey: 'reminderVarOffsetSample' },
  { token: '{link}', labelKey: 'reminderVarLinkLabel', descKey: 'reminderVarLinkDesc', sampleKey: 'reminderVarLinkSample' },
];
/**
 * 보고형 전용 치환 변수 [PW-529 · 정책 §5.2.1-B].
 *
 * 당사자를 끈 리마인더는 「아직 안 내셨습니다」가 아니라 「몇 명이 안 냈습니다」를 말한다.
 * 그 문장을 쓰려면 «미제출 인원»과 «미제출 명단»을 넣을 자리가 있어야 하는데, 종전
 * 정규 세트에는 둘 다 없었다 — 받는 사람만 열고 변수는 안 열면 문구를 손으로 쓸 수도
 * 없다. 당사자를 켠 리마인더에는 보이지 않는다(쓸 자리가 없다).
 */
const REPORT_VAR_INFO = [
  { token: '{pendingCount}', labelKey: 'reminderVarPendingCountLabel', descKey: 'reminderVarPendingCountDesc', sampleKey: 'reminderVarPendingCountSample' },
  { token: '{pendingList}', labelKey: 'reminderVarPendingListLabel', descKey: 'reminderVarPendingListDesc', sampleKey: 'reminderVarPendingListSample' },
];
/** 그 리마인더가 실제로 쓸 수 있는 변수 목록 — 당사자를 껐으면 보고형 둘이 더 붙는다. */
const varsFor = (targets) =>
  isSelfTargetOn(targets) ? MESSAGE_VAR_INFO : [...MESSAGE_VAR_INFO, ...REPORT_VAR_INFO];
/** 본문에 쓰인 치환 변수 집합 — AI 가 변수를 지우거나 지어내지 않았는지 본다 [PW-435 ⑥]. */
const collectVars = (text) => new Set(String(text ?? '').match(/\{[a-zA-Z]+\}/g) ?? []);
const sameVars = (a, b) => {
  const x = collectVars(a);
  const y = collectVars(b);
  return x.size === y.size && [...x].every((t) => y.has(t));
};
/**
 * 치환 변수를 §14.0 「예시 값」으로 채운 문장 [PW-530 ③].
 *
 * 어니스트: "메시지 작성 후 실제 발송되는 샘플로 팝업이나 레이어 형태로 보여주어도
 * 좋을 것 같아요." 종전 미리보기는 **고정 템플릿의 원문**만 보여 줬다 — 커스텀으로
 * 직접 쓴 문구는 확인할 자리가 없었고, 어느 경우에도 `{offset}` 이 그대로 남은 모습만
 * 볼 수 있었다. 「받는 사람이 볼 모습」은 사람이 머릿속에서 합성해야 했다.
 *
 * 예시 값이 없는 토큰은 **그대로 둔다** — 지어낸 값으로 채우면 「이렇게 나가는구나」로
 * 읽히기 때문이다. 뜻을 모르는 자리는 모른다고 보이는 편이 낫다.
 */
/**
 * 그 단계 리마인더에서 변수 하나가 보일 예시 값.
 *
 * 🔴 [PW-2108] `{stage}` 는 편집 중인 단계 이름이다. 예시 값(「셀프 리뷰」)으로 채우면 결과 발송
 * 리마인더 미리보기 제목이 「셀프 리뷰 마감 D-3」이 되어, 인사담당자는 결과 발송 담당에게
 * 셀프 리뷰 독촉이 나가는 줄 안다. 실제 발송도 그 단계 이름을 넣는다(백엔드 `REMINDER_PHASE_LABEL`).
 * 샘플과 칩 설명이 같은 값을 쓰도록 둘 다 이것을 읽는다.
 */
const sampleValueOf = (v, L, stageName) =>
  v.token === '{stage}' && stageName ? stageName : L[v.sampleKey];
const FORM_OF_PARTICLE = { 이: '이(가)', 가: '이(가)', 은: '은(는)', 는: '은(는)', 을: '을(를)', 를: '을(를)' };
/** `{stage}` 바로 뒤 조사를 단계 이름 받침에 맞춘다 — 서버 `applyMessageVars` 와 같은 규칙(PW-1961). */
const fillStageParticle = (text, stageName) =>
  text.replace(/\{stage\}(이|가|은|는|을|를)(?![가-힣])/g, (m, particle) => {
    const form = FORM_OF_PARTICLE[particle];
    const picked = pickParticle(stageName, form);
    return stageName + (picked === form ? particle : picked);
  });
const fillSampleVars = (text, L, stageName) =>
  // [PW-529] 보고형 변수도 함께 채운다 — 안 채우면 「샘플 보기」에 {pendingCount} 가 그대로 남는다.
  [...MESSAGE_VAR_INFO, ...REPORT_VAR_INFO].reduce(
    (acc, v) => acc.split(v.token).join(sampleValueOf(v, L, stageName) ?? v.token),
    stageName ? fillStageParticle(String(text ?? ''), stageName) : String(text ?? ''),
  );
/**
 * 당사자를 켜고 끌 때 문구 템플릿을 «후보 안으로» 옮긴다 [PW-529].
 *
 * 사전 정의 문구는 두 벌이 갈려 있다 — 독촉형(`default`·`urgent`)과 보고형(`report`).
 * 후보 목록만 바꾸면 고른 값이 남은 쪽에 없는 채로 남아, 셀렉트는 첫 항목을 보여주는데
 * 실제 저장값·미리보기는 옛 문구다. 「HR 이 「아직 제출하지 않으셨습니다」를 받는다」가
 * 화면만 바뀐 채 그대로 일어난다.
 *
 * `custom` 은 옮기지 않는다 — 직접 쓴 제목·본문이 있고, 그걸 지우는 쪽이 더 큰 손해다.
 */
const migrateTemplate = (msg, selfOff) => {
  if (msg.template === 'custom') return msg;
  if (selfOff) return { ...msg, template: 'report' };
  return { ...msg, template: msg.template === 'report' ? 'default' : msg.template };
};
const EMPTY_MESSAGE = {
  template: 'default',
  subject: '',
  body: '',
  slackSeparate: false,
  slackBody: '',
};
/**
 * 구 형태(`email.{template,subject,body}`)로 저장된 리마인더를 `message` 로 읽어 올린다.
 *
 * 이 함수가 없으면 **이 변경 전에 만든 사이클의 문구가 화면에서 사라진다** — 저장은
 * 그대로 있는데 읽는 자리가 옮겨갔기 때문이다. 서버 마이그레이션과 별개로 화면도 두
 * 형태를 다 읽는다(마이그레이션 전에 열린 탭이 있을 수 있다).
 */
function normalizeReminder(rm) {
  if (!rm || rm.message) return rm;
  const legacy = rm.email ?? {};
  return {
    ...rm,
    message: {
      ...EMPTY_MESSAGE,
      template: legacy.template ?? 'default',
      subject: legacy.subject ?? '',
      body: legacy.body ?? '',
    },
    email: {},
  };
}
/* [PW-2121] 번호는 저장된 줄과 겹치면 안 된다. 종전에는 페이지가 뜰 때마다 1부터 다시
   세어(`rm_1`, `rm_2` …) 새로 연 화면에서 더한 줄이 저장돼 있던 `rm_1` 과 같은 번호를 받았다
   — 새 줄을 고치면 옛 줄도 바뀌고, 저장하면 옛 줄이 사라졌다. 발송 기록도 이 번호로 남는다. */
const nextRmId = () =>
  `rm_${globalThis.crypto?.randomUUID?.() ?? `${Date.now().toString(36)}${Math.random().toString(36).slice(2)}`}`;
const makeReminder = (offset = 1, channels = ['email']) => ({
  id: nextRmId(),
  anchor: 'before_end',
  offset,
  time: '09:00',
  channels,
  targets: { leader: false, hr: false },
  // [PW-2089 §5.2.1-F] 기본 리마인더·새 리마인더는 두 축 모두 회사 기본값을 따른다 — 채널은
  // 화면이 회사 값으로 다시 채운다(`withCompanyDefaults`). 여기 채널은 회사 값을 모를 때의 자리값이다.
  inherit: { channels: true, targets: true },
  // [PW-435 ⑤] 문구는 채널 공통 1벌. 구: email.{template,subject,body}
  message: { ...EMPTY_MESSAGE },
  // 수신은 members.email 자동, CC 는 targets 연동 — 편집 필드가 없다.
  email: {},
  /**
   * 🔴 [PW-530 ④] 채널의 기본값은 «빈 값» 이다. 종전에는 데모 목록의 첫 항목
   * (`#performance-review`)이 새 리마인더마다 미리 채워져 있었다 — 그 조직에 그런
   * 채널이 없어도 그렇다. 「채널 게시」로 바꾸는 순간 **없는 채널이 이미 골라진 상태**가
   * 되고, 그대로 저장하면 리마인더가 있지도 않은 곳으로 발송을 시도한다.
   * 기본이 DM 이라 빈 값이어도 잃는 것이 없다.
   */
  slack: { mode: 'dm', channel: '', mention: true },
});
// 단계 진입 시 기본 2회(종료 D-3·D-1) — "2회 이상" 요건 충족.
// id 는 결정적(phase 배열 내 고유) — state seeding 없이도 매 렌더 동일 id 라
// 채널 토글·삭제가 id 매칭으로 정상 동작(첫 변경 시 state 에 영속).
const defaultReminders = () => [
  { ...makeReminder(3, ['email']), id: 'r_default_d3' },
  { ...makeReminder(1, ['email', 'slack']), id: 'r_default_d1' },
];
/**
 * [PW-2089 · 정책 §5.2.1-F] 리마인더의 채널·받는 사람은 회사 기본값(어드민 › 알림 설정 «미완료 평가
 * 리마인더»)을 따르고, 손댄 축만 «이 사이클만»이다. 회사 값은 `reminderCompanyDefaults` prop 으로
 * 받는다 — 안 넘기거나 불러오는 중이면 이 값(종전 기본 프리셋과 같다)으로 그린다.
 */
const COMPANY_REMIND_DEFAULT = {
  channelsFar: ['email'],
  channelsNear: ['email', 'slack'],
  targets: { self: true, leader: false, hr: false },
};
// 마감 1일 전·당일 = 가까운 쪽 · 2일 이상 전 = 먼 쪽 (서버 `companyChannelsFor` 와 같다).
const companyRemindChannels = (offset, d) =>
  [...(Number(offset) <= 1 ? d.channelsNear : d.channelsFar)];
const sameChannelSet = (a, b) => {
  const set = new Set(a ?? []);
  return set.size === b.length && b.every((c) => set.has(c));
};
/**
 * 축마다 회사 기본값을 따르나. 표시가 없는 옛 리마인더는 **값이 회사 기본값과 같으면 따른다**로
 * 읽는다(F1) — 일부러 고른 값을 회사 값이 덮지 않게.
 */
function reminderFollows(rm, d) {
  const inh = rm?.inherit;
  const t = rm?.targets ?? {};
  return {
    channels:
      typeof inh?.channels === 'boolean'
        ? inh.channels
        : sameChannelSet(rm?.channels, companyRemindChannels(rm?.offset, d)),
    targets:
      typeof inh?.targets === 'boolean'
        ? inh.targets
        : (t.self !== false) === d.targets.self &&
          !!t.leader === d.targets.leader &&
          !!t.hr === d.targets.hr,
  };
}
/** 따르는 축을 회사 값으로 채우고 표시를 분명히 적는다 — 화면에 보이는 값 = 저장·발송되는 값. */
function withCompanyDefaults(rm, d) {
  if (!rm) return rm;
  const f = reminderFollows(rm, d);
  return {
    ...rm,
    channels: f.channels ? companyRemindChannels(rm.offset, d) : rm.channels,
    targets: f.targets ? { ...(rm.targets ?? {}), ...d.targets } : rm.targets,
    inherit: { ...(rm.inherit ?? {}), channels: f.channels, targets: f.targets },
  };
}
/**
 * 축을 이 화면에서 «이 사이클만»으로 바꿨다. 바꾼 사람·시각은 서버가 저장할 때 찍으므로(§5.2.1-F)
 * 저장 전에는 `unsaved` 로만 표시한다 — 옛 줄의 «바꾼 사람 기록 없음»과 갈라 보이게. 서버는 이 칸을 버린다.
 */
function markAxisChanged(inherit, axis) {
  return {
    ...(inherit ?? {}),
    [axis]: false,
    unsaved: { ...(inherit?.unsaved ?? {}), [axis]: true },
  };
}
/**
 * [PW-1591 · 정책 §5.2.1-E J-7] 기본 리마인더를 단계 길이에 맞춘다.
 * 종료일 − 시작일(날짜 기준) ≥ 3일: D-3·D-1 / 1~2일: D-1 / 같은 날: D-0 1회.
 * 7일 단계 기본값(D-3·D-1)을 하루짜리 단계에 깔면 둘 다 단계 시작 전에 잡혀 조용히 안 나간다.
 * 날짜를 못 읽으면 종전 기본값.
 */
function presetRemindersFor(slot) {
  const s = datePart(slot?.start ?? '');
  const e = datePart(slot?.end ?? '');
  if (!isIsoDate(s) || !isIsoDate(e)) return defaultReminders();
  const days = Math.round((isoToDate(e).getTime() - isoToDate(s).getTime()) / DAY_MS);
  if (days >= 3) return defaultReminders();
  if (days >= 1) return [{ ...makeReminder(1, ['email', 'slack']), id: 'r_default_d1' }];
  // 같은 날 — 09:00 과 단계 시작 시각 중 늦은 쪽(시작 전에 잡히지 않게).
  const startTime = String(slot.start).slice(11, 16);
  const time = /^\d{2}:\d{2}$/.test(startTime) && startTime > '09:00' ? startTime : '09:00';
  return [{ ...makeReminder(0, ['email', 'slack']), id: 'r_default_d0', time }];
}
/**
 * 저장된 리마인더 목록이 «그 단계 길이의 기본값 그대로»인가 — 준비 중 사이클·옛 초안은 고치지 않은
 * 단계의 리마인더도 싣고 온다. 내용이 기본값과 같으면 고치지 않은 것으로 보고 길이 맞춤을 계속한다.
 * HR 이 고칠 수 있는 칸만 비교한다(서버를 거치며 키 순서·빈 칸·기본 칸이 달라져 와도 같게 본다).
 * D-0 의 시각은 단계 시작을 따라 바뀌므로 뺀다.
 */
function isPresetReminderList(list, slot) {
  if (!Array.isArray(list)) return false;
  const canon = (arr) =>
    JSON.stringify(
      arr.map(normalizeReminder).map((rm) => [
        rm.anchor ?? 'before_end',
        Number(rm.offset),
        Number(rm.offset) === 0 ? null : rm.time ?? '09:00',
        [...(rm.channels ?? [])].sort(),
        !!rm.targets?.leader,
        !!rm.targets?.hr,
        rm.targets?.self !== false,
        rm.message?.template ?? 'default',
        rm.message?.subject ?? '',
        rm.message?.body ?? '',
        !!rm.message?.slackSeparate,
        rm.slack?.mode ?? 'dm',
        rm.slack?.channel ?? '',
      ]),
    );
  return canon(list) === canon(presetRemindersFor(slot));
}

// ── 평가 템플릿(WizardStep3) 모델 ─────────────────────────────
// 템플릿이 적용될 리뷰 종류 — 리뷰종류 id(self/peer/upward/leader)와 1:1.
const TEMPLATE_TYPES = [
  { id: 'self', nameKey: 'reviewSelf' },
  { id: 'peer', nameKey: 'reviewPeer' },
  { id: 'upward', nameKey: 'reviewUpward' },
  { id: 'leader', nameKey: 'reviewLeader' },
];
// [PW-1841] «AI 로 초안 만들기» 평가 목적 — 커트 2026-10-17(PW-1859) 셋. 라벨 키는 aiSetupPurpose{Id}.
const AI_SETUP_PURPOSES = [
  { id: 'growth', labelKey: 'aiSetupPurposeGrowth' },
  { id: 'compensation', labelKey: 'aiSetupPurposeCompensation' },
  { id: 'promotion', labelKey: 'aiSetupPurposePromotion' },
];
// [PW-1841] 회사 설명 칸 최대 글자 수 — 서버 `INPUT_LIMITS.cycleSetupNote` 와 같다(앱 inputLimits.drift 테스트가 대조).
const AI_SETUP_NOTE_MAX = 2000;
// 버전 프리셋(간소형/중간형/세분화형).
const TEMPLATE_VERSIONS = [
  { id: 'simple', labelKey: 'tplVersionSimple' },
  { id: 'standard', labelKey: 'tplVersionStandard' },
  { id: 'detailed', labelKey: 'tplVersionDetailed' },
];
// 상대비율 적용 범위.
const RATIO_SCOPES = [
  { id: 'dept', labelKey: 'ratioScopeDept' },
  { id: 'div', labelKey: 'ratioScopeDiv' },
  { id: 'company', labelKey: 'ratioScopeCompany' },
];
// 프리셋 카드 메타(아이콘·설명·권장).
const TEMPLATE_PRESET_META = [
  { id: 'simple', labelKey: 'tplVersionSimple', descKey: 'tplPresetSimpleDesc', Icon: DocIcon },
  { id: 'standard', labelKey: 'tplVersionStandard', descKey: 'tplPresetStandardDesc', Icon: StarIcon, recommended: true },
  { id: 'detailed', labelKey: 'tplVersionDetailed', descKey: 'tplPresetDetailedDesc', Icon: LayersIcon },
];
// PW-2094 — 등급 수 한도는 세 화면이 같은 값을 쓴다(evalTemplateGradeRules.js).
const MAX_GRADES = TEMPLATE_MAX_GRADES;
const MIN_GRADES = TEMPLATE_MIN_GRADES;
/* PW-434 ⑤ 상단 「저장된 템플릿에서 시작」 블록에 인라인으로 펴는 카드 수 상한.
   블록은 목록이 아니라 진입점이라 전량 탐색은 「전체 목록에서 찾기」가 맡는다. */
const MAX_START_TEMPLATES = 4;

/**
 * PW-443 — 「리뷰 & 조정」 필터 5축.
 *
 * 구 「대상 범위」 탭 7종(전체/부서/직급/직렬/직군/직책/개별 선택)은 2026-08-24 에
 * 폐기됐다. 부서·개별 선택은 조직 트리가, 나머지 네 축은 이 필터가 흡수한다.
 *
 * 코어 인사 필드 표준(§1-3) 어휘 — 직급 `job_level` · 고용형태 `employment_type` ·
 * 직렬 `job_ladder`(후보 필드 이름은 역사적으로 `jobTitle`) · 직군 `job_family` ·
 * 직책 `job_position`. 순서는 화면 기획 그대로 고정한다.
 */
const REVIEW_AXES = [
  { key: 'jobLevel', labelKey: 'targetAxisJobLevel' },
  { key: 'employmentType', labelKey: 'targetAxisEmploymentType' },
  { key: 'jobTitle', labelKey: 'targetAxisJobLadder' },
  { key: 'jobFamily', labelKey: 'targetAxisJobFamily' },
  { key: 'jobPosition', labelKey: 'targetAxisJobPosition' },
];
const REVIEW_AXIS_KEYS = REVIEW_AXES.map((a) => a.key);
/* PW-1459 E12 — 대상 명단 가상 스크롤. 높이는 CSS(.evc-roster-group-head 35px ·
   .evc-roster-row.is-fixed 52px · .evc-review-pane-body 최대 320px)와 같은 값이다. */
const ROSTER_VIRTUAL_MIN = 100;
const ROSTER_HEAD_H = 35;
const ROSTER_ROW_H = 52;
const ROSTER_VIEW_H = 320;
const ROSTER_OVERSCAN = 400;
/** PW-1459 §5.10 — 항목이 이보다 많으면 응답률 경고(진행은 막지 않는다). */
const TEMPLATE_ITEMS_WARN = 50;
/** 고용유형 — 기획서 고정 ENUM 4종(§5.5.2 · §5.5.10). 회사가 바꿀 수 없고 「임원」 같은 값은 없다. */
const EMPLOYMENT_TYPES = ['정규직', '계약직', '인턴', '자문'];
/** 이 위자드가 아는 제외 조건 칸. 불러온 설정에 이 밖의 조건이 있으면 «지원하지 않는 조건»이다(§5.9). */
const KNOWN_EXCLUSION_KEYS = new Set([
  'onLeave',
  'hireDate',
  'hireDateRef',
  'hireDateDirection',
  'roleChange',
  'promotion',
  'promotionRef',
  'promotionDirection',
  'employmentType',
  'employmentTypeValues',
]);
/** 축별 선택값의 빈 상태. 축이 늘어도 여기 한 곳만 본다. */
const emptyAxisSel = () =>
  REVIEW_AXIS_KEYS.reduce((acc, k) => ({ ...acc, [k]: [] }), {});

/** 위자드 단계 수 — 초안이 담는 단계 번호도 이 범위 안이다 (PW-440). */
const WIZARD_STEP_COUNT = 6;

/**
 * 저장돼 있던 단계를 위자드가 열 수 있는 범위로 눕힌다 (PW-440).
 *
 * 단계 수가 바뀐 뒤에 저장된 초안을 열면(7단계 시절 저장분) 없는 단계가 온다. 그대로
 * 열면 아무것도 안 그려진 빈 화면이 뜨므로, 마지막 단계로 눕혀 이어쓰기를 살린다.
 */
function clampStep(value) {
  const n = Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.min(Math.max(Math.trunc(n), 0), WIZARD_STEP_COUNT - 1);
}

/** PW-1989 — 초안에 함께 싣는 목록 카드용 요약 칸(입력이 아니라 양식 비교에서 뺀다). */
const DRAFT_SUMMARY_KEYS = ['targetCount'];

/**
 * PW-1459 §5.1-A-6 — 저장된 초안과 지금 위자드의 «칸 목록»이 다른가.
 * 저장본에만 있는 칸은 무시되고, 지금만 있는 칸은 기본값으로 채워진다 — 둘 다 「양식이
 * 바뀌었다」이다. 값이 아니라 칸 이름만 본다(값이 다른 것은 사용자가 저장한 내용이다).
 * 제외 조건은 칸 묶음이 한 겹 안에 있어 그 안까지 본다.
 */
function draftShapeChanged(saved, current) {
  if (!saved || typeof saved !== 'object') return false;
  // PW-1989 — 목록 카드용 요약 칸은 입력이 아니다. 그 칸이 생기기 전 초안도 양식은 같다.
  const isSummary = (k) => DRAFT_SUMMARY_KEYS.includes(k);
  const differs = (a, b) => {
    const known = Object.keys(b).filter((k) => b[k] !== undefined && !isSummary(k));
    return (
      Object.keys(a).some((k) => !isSummary(k) && !(k in b)) ||
      known.some((k) => !(k in a))
    );
  };
  if (differs(saved, current)) return true;
  const se = saved.exclusionRules;
  const ce = current.exclusionRules;
  return !!(se && ce && typeof se === 'object' && differs(se, ce));
}

/** `2026-08-23T18:20:00Z` → `18:20`. 시각이 없거나 못 읽으면 빈 문자열. */
function stampTime(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return clockText(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
}

/** [PW-2040] 문장 속 `{{draft}}` 자리에 «초안» 알약을 끼운다. 자리가 없는 문구(옛 소비 측)는 그대로. */
function withDraftPill(text, label) {
  const [before, after] = String(text ?? '').split('{{draft}}');
  if (after === undefined) return before;
  return (
    <>
      {before}
      <StatusBadge className="evc-meta-pill">{label}</StatusBadge>
      {after}
    </>
  );
}

/**
 * PW-1594 §5.13.4 — 하향 평가자 확정 시각 `12월 15일 14:04`(24시간제).
 * 초안 줄의 저장 시각도 같은 모양이다(PW-2646 · 24시간제는 정책 §5.2.2 그대로).
 */
function stampMonthDayTime(iso) {
  return sentenceDay(iso, { time: true });
}

/** PW-1594 — 퇴사 상태. 인사 정보의 `terminated`(구 표기 `resigned` 도 받는다). */
const isResignedStatus = (status) => status === 'terminated' || status === 'resigned';

/** PW-1594 — 사이클·초안이 준 확정 상태를 `{ confirmedAt, confirmedBy }` 한 모양으로. */
function leaderConfirmFrom(src) {
  if (!src) return null;
  const at = src.confirmedAt ?? src.leaderAssignmentConfirmedAt ?? null;
  if (!at) return null;
  // 사이클 응답은 확정한 사람을 id 로만 줄 수 있다(`leaderAssignmentConfirmedById`) — 이름이 있으면 함께 든다.
  const by =
    src.confirmedBy ??
    src.leaderAssignmentConfirmedBy ??
    (src.leaderAssignmentConfirmedByName || src.leaderAssignmentConfirmedById
      ? {
          id: src.leaderAssignmentConfirmedById ?? null,
          name: src.leaderAssignmentConfirmedByName ?? null,
        }
      : null);
  return { confirmedAt: at, confirmedBy: by ?? null };
}

/** 「아직 손대지 않음」 상태에서 쓰는 안정 참조 — 매 렌더 새 배열/Set 을 만들지 않는다. */
const EMPTY_ORG_SEL = new Set();
const EMPTY_IDS = [];

/** 소속이 없는 구성원을 모으는 트리 노드 id. 노드가 없으면 그 사람은 고를 방법이 없다(E7). */
const UNASSIGNED_ORG_ID = '__unassigned__';

/* PW-2683 — 4단계 조직 트리 «부서 찾기». 부서 이름이 맞으면 그 팀 전부, 아니면 이름이 맞는 팀만 남긴다.
   부서 객체는 그대로 넘긴다 — 체크·인원 수는 거른 팀이 아니라 원래 부서 전체 기준이다. */
function filterOrgTree(tree, query) {
  const q = (query ?? '').trim().toLowerCase();
  if (!q) return tree.map((d) => ({ dept: d, teams: d.teams }));
  return tree.flatMap((d) => {
    if (String(d.name ?? '').toLowerCase().includes(q)) return [{ dept: d, teams: d.teams }];
    const teams = d.teams.filter((t) => String(t.name ?? '').toLowerCase().includes(q));
    return teams.length > 0 ? [{ dept: d, teams }] : [];
  });
}

/* PW-2716 — 직급·입사일이 빈 대상자 문장 + 끝의 [N명만 보기]. 이름을 펼치면 안내 줄이 커져 명단을 밀었고
   (52 → 154px), 작은 창은 명단 줄 [제외]를 가렸다. 그래서 이름은 문장에서 빼고, 가운데 명단을 그 N명으로
   거르는 켜고 끄는 단추 하나만 둔다(커트 11-11 시안 eval-wizard-missing-names-demo (다)). 문장 글은 라벨 그대로다. */
function MissingTargetsNote({ count, summary, onlyLabel, on, onToggle }) {
  return (
    <div className="evc-wiz-soft-warn is-flat evc-tgt-missing" data-testid="evc-wiz-missing-summary">
      <span className="evc-tgt-missing-text">
        <AlertIcon size={13} />
        <span>
          {fill(summary, { count })}
          {onlyLabel && (
            <Button
              className={`evc-tgt-missing-only${on ? ' is-on' : ''}`}
              aria-pressed={on}
              onClick={onToggle}
              data-testid="evc-wiz-missing-only"
            >
              {on && <CheckGlyph size={12} aria-hidden="true" />}
              {fill(onlyLabel, { count })}
            </Button>
          )}
        </span>
      </span>
    </div>
  );
}

/* pivit-work PW-4414 — 아직 가입하지 않은 대상자 줄(정책 §5.3.1 PW-1090 «물음 3 덧붙임» ②). 앞 5명 + «외 N명»은 6단계
   «팀이 3명 미만» 줄과 같다. 펼친 줄은 높이를 묶고 안에서 넘긴다 — 명단의 [제외]를 밀어 가리지 않게(PW-2716). */
function UnjoinedTargetsNote({ people, title, sub, moreLabel, lessLabel }) {
  const [open, setOpen] = useState(false);
  const rest = people.length - UNJOINED_NAME_FOLD;
  const names = (open ? people : people.slice(0, UNJOINED_NAME_FOLD)).map((c) => c.name).join(', ');
  return (
    <div className="evc-wiz-soft-warn is-flat evc-tgt-missing" data-testid="evc-wiz-unjoined-summary">
      <span className={`evc-tgt-missing-text${open && rest > 0 ? ' is-names-open' : ''}`}>
        <AlertIcon size={13} />
        <span>
          <strong>{fill(title, { count: people.length })}</strong>
          {`: ${names}`}
          {rest > 0 && (
            <>
              {' '}
              <Button
                className="evc-link-btn evc-wiz-names-more"
                aria-expanded={open}
                onClick={() => setOpen(!open)}
                data-testid="evc-wiz-unjoined-more"
              >
                {open ? lessLabel : fill(moreLabel, { count: rest })}
              </Button>
            </>
          )}
          {`. ${sub}`}
        </span>
      </span>
    </div>
  );
}

/**
 * 조직 트리 — 부서(최상위 단위) → 팀(그 아래 인원을 직접 가진 단위) 2계층.
 *
 * 단위 계층이 3단 이상이어도 화면은 2계층이라, 더 깊은 단위는 '팀' 자리에 부서를 뺀
 * 경로 이름(`인사 · HRD팀`)으로 선다. 부서가 인원을 직접 갖고 있으면 부서 자신도
 * 고를 수 있는 단위가 된다.
 *
 * `orgUnits` 를 안 넘기면 후보의 `department` 문자열로 1계층 트리를 만든다(폴백).
 * 반환: [{ id, name, selfSelectable, teams: [{ id, name }] }]
 */
function buildOrgTree(orgUnits, candidates, entityOfUnit) {
  // 법인이 여럿이면(PW-3945) 부모와 법인이 다른 조직은 그 법인 아래 부서로 따로 선다.
  const entityOf = (id) => entityOfUnit?.(id) ?? null;
  const holders = new Set(
    candidates.map((c) => c.orgUnitId).filter((v) => v != null && v !== ''),
  );
  const units = Array.isArray(orgUnits) ? orgUnits : [];
  const tree = [];
  if (units.length > 0) {
    const byId = new Map(units.map((u) => [u.id, u]));
    const childrenOf = (id) => units.filter((u) => u.parentId === id);
    const top = units.filter((u) => !u.parentId || !byId.has(u.parentId));
    // 최상위가 하나뿐이면 그건 「전사」 노드다(시드가 그렇게 만든다). 그 자리는 트리
    // 맨 위의 「전체」 행이 이미 맡고 있으니, 한 단계 내려가 그 자식들을 부서로 삼는다.
    // 안 그러면 부서 열에 회사 이름 하나만 서고 부문·팀이 통째로 한 줄로 눕는다.
    const collapsed = top.length === 1 && childrenOf(top[0].id).length > 0;
    const roots = collapsed ? childrenOf(top[0].id) : top;
    // [PW-1591 J-4 · 정책 §5.5.11] 접은 회사 노드에 직접 붙은 사람(대표)이 있으면 그 노드를
    // 맨 위 부서 행으로 남긴다. 안 그러면 그 사람은 트리 어디에도 안 걸려 「미지정」으로 떨어진다.
    if (collapsed && holders.has(top[0].id)) {
      tree.push({
        id: top[0].id,
        name: top[0].name,
        selfSelectable: true,
        teams: [],
        companyRoot: true,
      });
    }
    const addRoot = (root) => {
      const teams = [];
      const others = [];
      const walk = (unit, prefix) => {
        childrenOf(unit.id).forEach((kid) => {
          if (entityOf(kid.id) !== entityOf(root.id)) {
            others.push(kid);
            return;
          }
          const label = prefix ? `${prefix} · ${kid.name}` : kid.name;
          if (holders.has(kid.id)) teams.push({ id: kid.id, name: label });
          walk(kid, label);
        });
      };
      walk(root, '');
      tree.push({
        id: root.id,
        name: root.name,
        // 부서가 직접 인원을 갖거나, 하위 팀이 하나도 없으면 부서 행 자체가 고르는 단위다.
        selfSelectable: holders.has(root.id) || teams.length === 0,
        teams,
        ...(entityOfUnit ? { entityId: entityOf(root.id) } : {}),
      });
      others.forEach(addRoot);
    };
    roots.forEach(addRoot);
  } else {
    // 폴백 — 단위 목록이 없으면 소속 이름만으로 1계층을 만든다.
    const seen = [];
    candidates.forEach((c) => {
      const name = c.department;
      if (name && !seen.includes(name)) seen.push(name);
    });
    seen.forEach((name) =>
      tree.push({ id: `dept:${name}`, name, selfSelectable: true, teams: [] }),
    );
  }
  return tree;
}

/** 후보가 트리에서 걸리는 단위 id. 단위 목록이 없으면 소속 이름을 id 로 쓴다(폴백과 짝). */
function orgUnitKeyOf(candidate, hasUnits) {
  if (hasUnits) return candidate.orgUnitId || UNASSIGNED_ORG_ID;
  return candidate.department ? `dept:${candidate.department}` : UNASSIGNED_ORG_ID;
}

/**
 * 3상태 체크박스 — 켬 / 끔 / 부분 선택.
 *
 * 하위 팀 일부만 고른 부서를 켬·끔 둘 중 하나로 그리면 거짓말이 된다. 스크린리더에는
 * `aria-checked="mixed"` 로 나간다.
 */
function TriCheck({ state, label, onToggle, disabled = false }) {
  return (
    <span
      role="checkbox"
      aria-checked={state === 'partial' ? 'mixed' : state === 'on'}
      aria-label={label}
      aria-disabled={disabled ? 'true' : undefined}
      tabIndex={0}
      className={`evc-tri-check is-${state}`}
      onClick={(e) => {
        e.stopPropagation();
        if (!disabled) onToggle();
      }}
      onKeyDown={(e) => {
        if (e.key === ' ' || isEnterKey(e)) {
          e.preventDefault();
          e.stopPropagation();
          if (!disabled) onToggle();
        }
      }}
      data-testid={`evc-tri-${state}`}
    />
  );
}

/**
 * 5축 필터 팝오버 — 좌 축 목록 / 우 값 체크박스.
 *
 * 체크는 팝오버 안의 초안에만 쌓이고 **「적용」을 눌러야** 바깥 명단에 반영된다.
 * 축을 만질 때마다 뒤 명단이 다시 그려지면 그 자체가 「동적 요소」라서 그렇다.
 * 팝오버 밖 클릭은 **적용하지 않고 닫는다** — 되돌아갈 곳이 없으면 「적용」이 뜻을 잃는다.
 */
function ReviewFilterPopover({ labels: L, axes, applied, valuesOf, labelOf, countsOf, onApply, onClose }) {
  const [draft, setDraft] = useState(() => {
    const d = emptyAxisSel();
    axes.forEach(({ key: k }) => {
      d[k] = [...(applied[k] ?? [])];
    });
    return d;
  });
  const [axis, setAxis] = useState(REVIEW_AXIS_KEYS[0]);
  const values = valuesOf(axis, draft);
  const counts = countsOf(axis);
  // Esc 는 밖 클릭과 같다 — 적용하지 않고 닫는다(pivit-work PW-3950). 감지막·팝오버를 누르는 순간엔 닫지 않는다(닫힘은 감지막 클릭).
  useDismissLayer(onClose, null, ['.evc-filter-scrim', '.evc-filter-pop']);

  const toggle = (v) =>
    setDraft((prev) => {
      const cur = prev[axis] ?? [];
      const next = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v];
      const merged = { ...prev, [axis]: next };
      // 직군 → 직렬은 부모–자식이다. 남은 직군 아래에 없는 직렬 선택은 함께 해제한다(E5).
      if (axis === 'jobFamily') {
        const allowed = valuesOf('jobTitle', merged);
        merged.jobTitle = (merged.jobTitle ?? []).filter((x) => allowed.includes(x));
      }
      return merged;
    });

  return (
    <>
      {/* 밖 클릭 감지막 — 팝오버보다 아래에 깔린다. */}
      <div
        className="evc-filter-scrim"
        onClick={(e) => { if (e.detail <= 1) onClose(); }}
        data-testid="evc-wiz-filter-scrim"
      />
      <div className="evc-filter-pop" data-testid="evc-wiz-filter-pop">
        <div className="evc-filter-axes">
          {axes.map((a) => {
            const n = (draft[a.key] ?? []).length;
            return (
              <button
                type="button"
                key={a.key}
                className={`evc-filter-axis${axis === a.key ? ' is-on' : ''}`}
                onClick={() => setAxis(a.key)}
                data-testid={`evc-wiz-filter-axis-${a.key}`}
              >
                <span className="evc-filter-axis-name">{L[a.labelKey]}</span>
                {n > 0 && <span className="evc-filter-axis-n">{n}</span>}
              </button>
            );
          })}
        </div>
        <div className="evc-filter-values">
          <p className="evc-filter-multi">{L.targetFilterMulti}</p>
          <div className="evc-filter-value-list">
            {values.length === 0 && (
              <p className="evc-wiz-hint" data-testid="evc-wiz-filter-empty">
                {axis === 'jobTitle' ? L.targetFilterLadderHint : L.targetFilterNoValues}
              </p>
            )}
            {values.map((v) => (
              <Checkbox
                key={v}
                className="evc-filter-value"
                checked={(draft[axis] ?? []).includes(v)}
                onChange={() => toggle(v)}
                data-testid={`evc-wiz-filter-val-${axis}-${v}`}
              >
                <span className="evc-filter-value-name">{labelOf ? labelOf(axis, v, draft) : v}</span>
                <span className="evc-filter-value-n">{counts[v] ?? 0}</span>
              </Checkbox>
            ))}
          </div>
          <div className="evc-filter-actions">
            <button
              type="button"
              className="evc-filter-clear"
              onClick={() => setDraft(emptyAxisSel())}
              data-testid="evc-wiz-filter-clear"
            >
              {L.targetFilterClearAll}
            </button>
            <button
              type="button"
              className="evc-filter-apply"
              onClick={() => onApply(draft)}
              data-testid="evc-wiz-filter-apply"
            >
              {L.targetFilterApply}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

/**
 * 목록에 등재할 단계 도출 — **`listedBy` 만 본다**(정책 §5.2.1).
 *
 * `required` 를 여기서 보면 안 된다. 「끌 수 없다」가 「항상 나타난다」로 새어 들어가
 * 고르지 않은 평가 종류의 단계가 일정에 뜬다 — PW-435 ②③ 이 그 증상이었다.
 */
function activePhasesFor(reviewTypes, leaderRounds = 1) {
  const listed = ALL_PHASES.filter(
    (p) =>
      p.listedBy === 'always' ||
      reviewTypes.includes(p.id) ||
      (p.dependsOn && reviewTypes.includes(p.dependsOn)),
  );
  /* [PW-1594 · 정책 §5.13.3] 하향 차수 N 이면 `하향 리뷰` 를 `leader` · `leader_2` … N개 단계로 펼친다.
     1차만 쓰면 그대로다 — 1차만 쓰는 사이클의 3단계가 바뀌지 않게. */
  return expandLeaderPhases(listed, reviewTypes.includes('leader') ? leaderRounds : 1);
}

/* 겹치는(병렬 진행) 단계 쌍은 `evalScheduleOverlap.js` 가 판정한다 — 일정 수정 창과 한 벌이다. */

/* ─────────────────────────────────────────────────────────────────────────
   PW-536 — 일정 시작일(D0). 정책 §5.2.1-A (2026-08-18).

   대상 기간(*무엇을 평가하는가*)과 운영 일정(*언제 진행하는가*)은 다른 축이다.
   종전에는 단계 일정을 **대상 기간 시작일**에서 깔았고, 그래서 상반기(1/1~6/30)를
   평가하는 사이클을 만들면 셀프 리뷰가 이미 지나간 1월에 잡혔다. 기준점을 따로 둔다.
   ───────────────────────────────────────────────────────────────────────── */

/** 하루(ms). 날짜 산술의 단위. */
const DAY_MS = 86400000;

/** 'YYYY-MM-DD' 에 n일을 더한다. 로컬 자정 기준이라 시간대에 흔들리지 않는다. */
/**
 * [PW-1591 J-2 · 정책 §5.1-B] 새 사이클의 평가 대상 기간 기본값 — 직전 사이클 종료일 다음 날부터
 * 그 사이클과 같은 길이. 직전 사이클이 없거나 날짜를 못 읽으면 빈칸(짐작해 채우지 않는다).
 * 길이가 1년을 넘어도, 결과가 미래여도 그대로 둔다(엣지 ②③).
 */
function defaultPeriodAfter(prev) {
  const s = datePart(prev?.startDate ?? '');
  const e = datePart(prev?.endDate ?? '');
  if (!isIsoDate(s) || !isIsoDate(e) || e < s) return { start: '', end: '' };
  const len = Math.round((isoToDate(e).getTime() - isoToDate(s).getTime()) / DAY_MS);
  const start = addDaysIso(e, 1);
  return { start, end: addDaysIso(start, len) };
}

/** [PW-2135] 'YYYY-MM-DD' → '12월 15일'. 못 읽으면 빈 문자열. */
function monthDayText(iso) {
  return isIsoDate(datePart(iso)) ? sentenceDay(datePart(iso)) : '';
}

function addDaysIso(iso, n) {
  const base = isoToDate(iso);
  return dateToIso(new Date(base.getTime() + n * DAY_MS));
}

/** 토·일이면 다음 월요일로 민다. 그 밖의 날은 그대로. */
function nextWeekdayIso(iso) {
  const day = isoToDate(iso).getDay(); // 0=일 … 6=토
  if (day === 0) return addDaysIso(iso, 1);
  if (day === 6) return addDaysIso(iso, 2);
  return iso;
}

/**
 * 일정 시작일(D0)의 기본값.
 *   ① 대상 기간 종료일 다음 날 → ② 그 날이 오늘보다 과거면 오늘 → ③ 주말이면 다음 월요일.
 *
 * ②가 없으면 지난 기간(예: 상반기)을 평가하는 사이클에서 리뷰 일정이 **전부 과거**로 깔린다.
 * 날짜는 **로컬 기준**으로 만든다 — `toISOString()`(UTC)은 KST 에서 하루가 밀린다.
 */
function defaultScheduleStart(periodEnd, today = new Date()) {
  const todayIso = dateToIso(today);
  const dayAfter = isIsoDate(datePart(periodEnd))
    ? addDaysIso(datePart(periodEnd), 1)
    : todayIso;
  return nextWeekdayIso(dayAfter < todayIso ? todayIso : dayAfter);
}

/** 활성 단계에 7일 간격 초기 일정(시작·종료 일시) 배치. 기본 시각 09:00~18:00. */
function initSchedule(phases, baseDate) {
  // 🔴 로컬 자정 기준으로 만든다. 종전에는 `new Date(baseDate)`(UTC 자정 해석) 뒤
  //   `toISOString()` 으로 되돌려, KST 에서 6/30 이 6/29 로 하루 밀렸다(정책 §5.2.1-A).
  const base = isIsoDate(datePart(baseDate))
    ? isoToDate(baseDate)
    : new Date(new Date().setHours(0, 0, 0, 0));
  const s = {};
  phases.forEach((p, i) => {
    const st = new Date(base.getTime() + i * 7 * DAY_MS);
    const en = new Date(st.getTime() + 6 * DAY_MS);
    s[p.id] = {
      start: joinDateTime(dateToIso(st), DEFAULT_TIME.start),
      end: joinDateTime(dateToIso(en), DEFAULT_TIME.end),
    };
  });
  return s;
}

/**
 * PW-122 프리셋 일정은 '며칠째'로 저장한다.
 * 프리셋에 담긴 절대 일시(원본 사이클의 날짜)를 그대로 되살리면 새 사이클 기간 밖의
 * 날짜가 들어온다 — 첫 단계 시작일을 기준(0일)으로 한 오프셋 + 시각만 남긴다.
 */
function scheduleToOffsets(schedule) {
  const DAY = 86400000;
  const entries = Object.entries(schedule || {}).filter(
    ([, v]) => v && datePart(v.start),
  );
  if (entries.length === 0) return null;
  const baseMs = Math.min(
    ...entries.map(([, v]) => new Date(`${datePart(v.start)}T00:00`).getTime()),
  );
  const offsetOf = (iso) =>
    Math.round(
      (new Date(`${datePart(iso)}T00:00`).getTime() - baseMs) / DAY,
    );
  const out = {};
  entries.forEach(([id, v]) => {
    out[id] = {
      startDay: offsetOf(v.start),
      startTime: timePart(v.start, 'start'),
      endDay: datePart(v.end) ? offsetOf(v.end) : offsetOf(v.start),
      endTime: timePart(v.end, 'end'),
    };
  });
  return out;
}

/** 오프셋 일정 + 사이클 시작일 → 실제 일시. 시작일이 없으면 되살릴 수 없다. */
function offsetsToSchedule(offsets, baseDate) {
  if (!offsets || !baseDate) return {};
  const DAY = 86400000;
  const base = new Date(`${datePart(baseDate)}T00:00`).getTime();
  const iso = (ms) => dateToIso(new Date(ms));
  const out = {};
  Object.entries(offsets).forEach(([id, o]) => {
    out[id] = {
      start: joinDateTime(iso(base + o.startDay * DAY), o.startTime),
      end: joinDateTime(iso(base + o.endDay * DAY), o.endTime),
    };
  });
  return out;
}

/**
 * 단계 표. `isSkipped(i)` 인 단계는 [PW-435 ④] **지우지 않고** 「미사용」으로 남긴다 —
 * 지우면 뒤 번호가 밀려 무엇이 빠졌는지 알 수 없다. 번호도 그대로 둔다.
 *
 * [PW-531] 칸마다 **눌러서 그 단계로 바로 간다** — 지나온 단계만이 아니라 앞 단계도,
 * 「미사용」 칸도 (policy §5.1 「완료/미완료 무관, 자유 이동」 · §5.2.1 ④). 종전에는 지나온
 * 칸만 눌려서, 「준비 중」 사이클의 대상자만 고치려 해도 1→2→3→4 를 「다음」으로 걸어야
 * 했고, 앞 칸은 눌리는 모양인데 안 눌렸다. 비워 둔 단계를 건너뛰어도 「생성」이 같은
 * 조건을 다시 보므로(`canSubmit`) 게이트는 풀리지 않는다.
 */
function StepBar({
  steps,
  current,
  labels: L,
  onJump,
  isSkipped = () => false,
  isComplete = () => true,
}) {
  return (
    <div className="evc-wiz-steps">
      {steps.map((s, i) => {
        const skipped = isSkipped(i);
        /* [PW-531] 앞 칸이라고 ✓ 를 찍지 않는다. 칸을 눌러 건너뛸 수 있게 되자, 비워 둔
           1단계가 ✓ 로 «완료»처럼 보였다. ✓ 는 그 단계의 필수 입력이 채워졌을 때만이다
           (policy §5.1 표 「필수 입력 완료 조건」). */
        const state = skipped
          ? 'skipped'
          : i < current && isComplete(i)
            ? 'done'
            : i === current
              ? 'current'
              : 'future';
        return (
          <Tooltip key={s.titleKey} content={skipped ? L.stepSkippedHint : undefined}>
            <button
              type="button"
              className={`evc-wiz-step is-${state}`}
              onClick={() => state !== 'current' && onJump(i)}
              aria-current={state === 'current' ? 'step' : undefined}
              data-testid={`evc-wiz-step-${i}`}
            >
              {/* PW-2683 — 단계 칸 위 진행 막대(끝난·지금 단계는 초록). 로그인 온보딩 진행 막대 모양. */}
              <span className="evc-wiz-step-bar" aria-hidden="true" />
              <span className="evc-wiz-step-row">
                <span className="evc-wiz-step-num">
                  {/* PW-2646 — 글자 «–»·«✓» 대신 공용 선 아이콘(시안 RULES 6). */}
                  {skipped ? (
                    <MinusGlyph size={12} />
                  ) : state === 'done' ? (
                    <CheckGlyph size={12} />
                  ) : (
                    i + 1
                  )}
                </span>
                <span className="evc-wiz-step-label">{L[s.titleKey]}</span>
                {skipped && <span className="evc-wiz-step-skip">{L.badgeUnused}</span>}
              </span>
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}

/**
 * 평가 항목 추가 폼 — section·text·type 입력 후 추가.
 *
 * [PW-602 ①] 유형은 **여기서만** 정해진다. 만든 뒤에는 바꾸는 경로가 없으므로
 * (policy §5.11-E 불변식) 그 사실을 이 줄에서 말한다 — 항목을 만들고 나서 알면 늦다.
 *
 * [PW-602 ④] 「설명」은 **다섯 번째 응답 유형이 아니다.** 다른 축(`itemKind`)이고,
 * 같은 셀렉트에 두는 이유는 설계자가 «항목을 추가할 때» 한자리에서 고르기 때문뿐이다.
 */
// PW-2683 — 새 항목 칸의 처음 분류는 한국어 이름만(예전 «성과 (What)»은 칸에서 «성과 (What» 처럼 잘렸다).
const ADD_ROW_INITIAL_SECTION = SECTION_WORK;
/** [PW-1831 J-13] 최종 등급 섹션 이름 — 프리셋(`evalTemplatePresets.js`)의 섹션 문자열과 같다. */
const FINAL_GRADE_SECTION = '최종 등급 결정';
const ADD_ROW_INITIAL_TYPE = 'textarea';
function AddQuestionRow({ onAdd, reviewType, labels: L, displayText = keepPeekText }) {
  const [section, setSection] = useState(ADD_ROW_INITIAL_SECTION);
  const [text, setText] = useState('');
  const [type, setType] = useState(ADD_ROW_INITIAL_TYPE);
  // [PW-3158 · J-11] 추가 줄의 «AI 초안» — 처음 끔. 서술형에만 값이 쓰여(항목 설정 칸도 서술형에만) 다른 유형이면 끈다.
  const [ai, setAi] = useState(false);
  // [PW-3158 · hr §5.11-G 자리 ①] 셀프 서술형의 «리포트 칸» — 처음 «해당 없음». 항목 설정 칸과 같은 판정·같은 부품.
  const [growthType, setGrowthType] = useState(null);
  const isNote = type === NOTE_KIND;
  const showAi = !!L.aiDraftLabel && type === 'textarea';
  const showGrowth = !!L.growthTypeTitle && supportsGrowthType({ type }, reviewType);
  // 설명은 제목이 «선택»이라 비어 있어도 추가된다 — 본문은 설정 패널에서 적는다.
  const canAdd = isNote || !!text.trim();
  const changeType = (next) => {
    setType(next);
    if (next !== 'textarea') {
      setAi(false);
      setGrowthType(null);
    }
  };
  const submit = () => {
    if (!canAdd) return;
    onAdd(section, text, type, { ai: showAi && ai, growthType: showGrowth ? growthType : null });
    // [PW-1831 J-11 · HR §5.10-E] 추가하면 줄이 처음 값으로 돌아간다 — 직전 유형(설명 등)이 남아 다음 항목에 따라오지 않게.
    setSection(ADD_ROW_INITIAL_SECTION);
    setText('');
    setType(ADD_ROW_INITIAL_TYPE);
    setAi(false);
    setGrowthType(null);
  };
  return (
    <div className="evc-tpl-additem">
      <PresetTextInput
        as={TextInput}
        className="evc-input"
        value={section}
        shown={displayText('evalSection', section)}
        onChange={(e) => setSection(e.target.value)}
        placeholder={L.templateSectionPlaceholder}
        data-testid="evc-tpl-add-section"
      />
      <TextInput
        className="evc-input"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={isNote ? L.noteTitlePlaceholder : L.templateItemPlaceholder}
        data-testid="evc-tpl-add-text"
      />
      <Select
        className="evc-input"
        value={type}
        onChange={(e) => changeType(e.target.value)}
        aria-label={L.templateItemTypeLabel}
        data-testid="evc-tpl-add-type"
      >
        {QUESTION_TYPES.map((t) => (
          <option key={t.id} value={t.id}>{L[t.labelKey]}</option>
        ))}
        <option value={NOTE_KIND}>{L.qKindNoteOption}</option>
      </Select>
      <button
        type="button"
        className="evc-btn is-ghost"
        onClick={submit}
        disabled={!canAdd}
        data-testid="evc-tpl-add-item"
      >
        {L.templateAddItem}
      </button>
      {/* [PW-3158] 기획 시안 항목 추가 폼(newQuestion)의 «AI 초안» 줄 — 이름표 → 체크 칸 순서.
          체크 칸 글은 [항목 설정] «AI 초안» 칸과 같은 값을 켜므로 같은 글을 쓴다. */}
      {/* [PW-3158] 기획 시안 항목 추가 폼의 «리포트 칸» 줄(셀프 서술형만) — 시안 순서대로 «AI 초안» 줄 위. */}
      {showGrowth && (
        <div className="evc-tpl-additem-ai" data-testid="evc-tpl-add-growth">
          <span className="evc-tpl-set-title">{L.growthTypeTitle}</span>
          <SegmentedControl
            ariaLabel={L.growthTypeTitle}
            items={GROWTH_TYPE_OPTIONS.map((o) => ({
              value: o.id ?? 'none',
              label: L[o.labelKey],
              testId: `evc-tpl-add-growth-${o.id ?? 'none'}`,
            }))}
            value={growthType ?? 'none'}
            onChange={(v) => setGrowthType(v === 'none' ? null : v)}
          />
          {/* hr §5.11-G 자리 ① 글 그대로 — «리포트 칸» · 고정 문구([항목 설정] 칸 ④ 와 같은 글 · §5.11-C). */}
          <span className="evc-tpl-set-note">{L.growthTypeHelp}</span>
        </div>
      )}
      {showAi && (
        <div className="evc-tpl-additem-ai" data-testid="evc-tpl-add-ai">
          <span className="evc-tpl-set-title">{L.aiDraftTitle}</span>
          <Checkbox
            checked={ai}
            onChange={(e) => setAi(e.target.checked)}
            data-testid="evc-tpl-add-ai-check"
            label={L.aiDraftLabel}
          />
        </div>
      )}
      {/* [PW-602 ①] policy §5.11-E — 유형은 «여기서만» 정해진다. */}
      <span className="evc-tpl-set-note" data-testid="evc-tpl-add-type-fixed-note">
        {L.responseTypeChooseNowNote}
      </span>
    </div>
  );
}

/**
 * PW-433 — 항목 설정 패널 (policy §5.11-C).
 *
 * 항목 행 **바로 아래**에 열리고, 한 번에 하나만 열린다. 구성은
 * ① 유형별 설정(척도 §5.11-A / 선택지 §5.11-B) → ② 작성 가이드 문구(§5.11-D)
 * → ③ 결과 공개 범위(§5.12).
 *
 * 🔴 **저장 버튼이 없다.** 입력은 편집 버퍼에만 반영되고 템플릿 저장·사이클 생성 때 한 번에
 * 영속화된다. 그래서 로딩 상태·스피너도 두지 않는다.
 * 🔴 범위 밖 숫자는 **에러가 아니라 클램프**다 — 입력 중 빨간 테두리가 깜빡이지 않게 한다.
 */

// 템플릿 미리보기 모달 — 구성원이 보게 될 형태로 항목을 렌더(입력 비활성). 단일/전체 모드.
function TemplatePreviewModal({ questions, grades, focus, onClose, labels: L, displayText }) {
  const focusQ =
    focus && focus.questionId
      ? questions.find((q) => q.id === focus.questionId)
      : null;
  const items = focusQ ? [focusQ] : questions;
  return (
    <ModalShell
      title={focusQ ? L.previewItemTitle : L.previewTitle}
      titleId="evc-tpl-preview-title"
      closeLabel={L.close}
      onClose={onClose}
      zIndex={1000}
      className="evc-shell is-wide"
      testId="evc-tpl-preview-modal"
      footer={null}
      >
      <div className="evc-shell-body">
        <div className="evc-preview-body">
          {/* [PW-527 ③] 본문은 「평가 템플릿」 화면의 미리보기와 **같은 부품**이다.
              형태가 갈리면 어드민이 미리보기에서 본 것과 구성원이 받는 평가지가 달라진다. */}
          <EvalSheetBody items={items} grades={grades} labels={L} displayText={displayText} />
        </div>
      </div>
    </ModalShell>
  );
}

/**
 * PW-434 ② 저장 템플릿 간이 미리보기 — 「템플릿 이름으로 어떤 템플릿인지 확인이 불가하여
 * 내용을 확인해서 불러올 가능성이 큼」(티켓 원문). 불러오기 목록의 **행 아래 인라인**으로 편다.
 *
 * 전체 미리보기(`TemplatePreviewModal`)를 여기서 쓰지 않는 이유가 둘이다 —
 *   ① 이 목록 자체가 이미 모달이라 그 위에 모달을 또 띄우면 닫기 동선이 꼬인다,
 *   ② 전체 미리보기는 *구성원이 보게 될 형태*라 입력 컨트롤까지 그려서
 *      「무엇이 들었는지 확인」 목적에는 무겁다.
 * 여기서는 읽기 전용 목록만 보여 준다 (policy §5.10.1 「불러오기 전 미리보기」).
 */
/* 보이는 글자를 바꾸는 함수(`displayText`)가 없으면 글자 그대로(pivit-work PW-3926) */
const keepPeekText = (_kind, text) => text;

function TemplateBriefPreview({ tpl, labels: L, displayText = keepPeekText }) {
  const groups = [];
  (tpl.questions || []).forEach((q) => {
    // PW-2683 — 옛 이름(«성과 (What)»)은 한국어로 묶어 그린다.
    const sec = sectionDisplayName(q.section);
    let g = groups.find((x) => x.sec === sec);
    if (!g) {
      g = { sec, items: [] };
      groups.push(g);
    }
    g.items.push(q);
  });
  return (
    <div className="evc-tpl-peek" data-testid={`evc-tpl-peek-${tpl.id}`}>
      <div>
        <p className="evc-tpl-peek-title">
          {/* [PW-602 ④ 불변식 ②] 설명 항목은 어떤 완성도 계수에도 들어가지 않는다.
              🔴 계수는 «자리마다» 따로 세어진다 — 이 파일에만 네 자리가 있다. */}
          {fill(L.tplPeekItems, { count: questionItems(tpl.questions).length })}
        </p>
        <div className="evc-tpl-peek-secs">
          {groups.map((g) => (
            <div key={g.sec}>
              <div className="evc-tpl-peek-sec">
                <span
                  className="evc-tpl-peek-dot"
                  style={{ background: sectionColor(g.sec) }}
                />
                <span className="evc-tpl-peek-sec-name">{displayText('evalSection', g.sec)}</span>
                {/* [PW-602 ④ 불변식 ②] 「항목 N개」는 «물어보는» 항목의 수다.
                    계수는 자리마다 따로 세어지므로 세는 자리마다 이 함수를 거친다. */}
                <span className="evc-tpl-peek-sec-count">{questionItems(g.items).length}</span>
              </div>
              <div className="evc-tpl-peek-items">
                {g.items.map((q, i) => (
                  <div key={q.id || i} className="evc-tpl-peek-item">
                    {/* 항목 본문이다. 여기가 비면 미리보기가 존재할 이유가 없어진다
                        (policy `screen-eval-template-library.policy.md` 엣지 21). */}
                    <span className="evc-tpl-peek-item-text">
                      {isNoteItem(q)
                        ? q.text ||
                          String(q.description ?? '')
                            .split('\n')
                            .find((l) => l.trim()) ||
                          L.noteEmptyBody
                        : displayText('evalQuestion', q.text)}
                    </span>
                    <span className="evc-tpl-peek-item-type">
                      {isNoteItem(q)
                        ? L.qKindNote
                        : L[QUESTION_TYPES.find((t) => t.id === q.type)?.labelKey] || q.type}
                    </span>
                    {isAiDraftOn(q) && <span className="evc-tpl-peek-item-ai">{L.tplPeekAi}</span>}
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
      <div>
        <p className="evc-tpl-peek-title">
          {fill(L.tplPeekGrades, { count: (tpl.grades || []).length })}
          {tpl.absolute ? ` · ${L.templateAbsolute}` : ''}
        </p>
        <div className="evc-preview-gradechips">
          {(tpl.grades || []).map((g, i) => (
            <StatusBadge key={i} className="evc-tpl-peek-grade" title={g.desc || undefined}>
              {displayText('grade', g.label)}
              {!tpl.absolute && ` ${g.ratio}%`}
            </StatusBadge>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * PW-434 ②④ 전체 목록에서 찾기 — 상단 「저장된 템플릿에서 시작」 블록이 못 담는 전량을 본다.
 *
 * - 기본 노출은 **지금 편집 중인 평가 유형 블록 1개**다. 3단계 「적용 템플릿」 셀렉트는 이미
 *   유형 일치본만 보여 주고 있었으므로 같은 축을 같게 맞춘 것이다 (policy §5.10.1 「유형 범위」).
 *   다른 유형을 참고로 볼 길은 토글로 남긴다 — 끊지 않는다.
 * - ⚠ 유형 필터와 **사이클 필터는 다른 축**이다. 사이클 필터는 여전히 걸지 않는다(PW-122).
 * - PW-435 정합: 「다른 유형도 보기」가 여는 것은 **목록**이지 **권한**이 아니다. 사이클에
 *   포함되지 않은 유형은 **열람만** 되고 불러올 수 없다.
 */
function TemplatePickerModal({
  templates,
  currentType,
  cycleTypes,
  onLoad,
  onClose,
  onOpenTemplateLibrary,
  labels: L,
  /* 펼친 미리보기(`TemplateBriefPreview`)의 보이는 글자 — 없으면 그대로(pivit-work PW-3926) */
  displayText = keepPeekText,
}) {
  const [q, setQ] = useState('');
  const [allTypes, setAllTypes] = useState(false);
  // 한 번에 하나만 연다 — 여러 개를 동시에 펴면 목록이 다시 스크롤 지옥이 된다.
  const [peekId, setPeekId] = useState(null);

  const pool = templates.filter((t) => (t.status || 'active') === 'active');
  const typePool = allTypes
    ? pool
    : pool.filter((t) => (t.reviewType || 'self') === currentType);
  const otherTypeCount = pool.length - pool.filter(
    (t) => (t.reviewType || 'self') === currentType,
  ).length;
  const kw = q.trim().toLowerCase();
  const matched = kw
    ? typePool.filter((t) => t.name.toLowerCase().includes(kw) || displayText('evalTemplate', t.name).toLowerCase().includes(kw))
    : typePool;
  const blocks = allTypes
    ? TEMPLATE_TYPES
    : TEMPLATE_TYPES.filter((rt) => rt.id === currentType);
  const currentTypeName = L[TEMPLATE_TYPES.find((rt) => rt.id === currentType)?.nameKey] || '';

  return (
    <ModalShell
      title={L.tplPickerTitle}
      description={<>{fill(L.tplPickerSub, { type: currentTypeName })}</>}
      titleId="evc-tpl-picker-title"
      closeLabel={L.close}
      onClose={onClose}
      zIndex={1000}
      className="evc-shell is-wide evc-tpl-picker"
      testId="evc-tpl-picker"
      /* library policy §11 — 위자드 안에서는 편집·보관·삭제를 하지 않는다. 그 일은 라이브러리
         화면(새 탭)에서 — 위자드 작업을 잃지 않도록 같은 탭으로 옮기지 않는다. */
      footer={
        onOpenTemplateLibrary ? (
          <button
            type="button"
            className="evc-btn is-ghost"
            onClick={() => onOpenTemplateLibrary()}
            data-testid="evc-tpl-picker-manage-library"
          >
            {L.tplPickerManageLibrary}
          </button>
        ) : null
      }
      >
      <div className="evc-shell-body">
        {pool.length === 0 ? (
          <div className="evc-empty" data-testid="evc-tpl-picker-empty">
            {L.tplPickerEmpty}
          </div>
        ) : (
          <>
            <div className="evc-tpl-picker-search">
              <SearchIcon size={14} />
              <TextInput
                className="evc-input"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder={L.tplPickerSearchPlaceholder}
                data-testid="evc-tpl-picker-search"
              />
            </div>
            <div className="evc-tpl-picker-scope">
              <span className="evc-tpl-picker-scope-note" data-testid="evc-tpl-picker-scope">
                {allTypes
                  ? fill(L.tplPickerScopeAll, { count: pool.length })
                  : fill(L.tplPickerScopeOne, { type: currentTypeName, count: typePool.length })}
              </span>
              <Tooltip content={!allTypes && otherTypeCount === 0 ? L.tplPickerNoOtherTypes : undefined}>
                <button
                  type="button"
                  className="evc-tpl-picker-toggle"
                  onClick={() => setAllTypes((v) => !v)}
                  disabled={!allTypes && otherTypeCount === 0}
                  data-testid="evc-tpl-picker-alltypes"
                >
                  {allTypes
                    ? fill(L.tplPickerOnlyCurrent, { type: currentTypeName })
                    : fill(L.tplPickerShowOther, { count: otherTypeCount })}
                </button>
              </Tooltip>
            </div>

            {kw && matched.length === 0 && (
              <div className="evc-empty" data-testid="evc-tpl-picker-nomatch">
                {fill(L.tplPickerNoMatch, { keyword: q })}
              </div>
            )}

            <div className="evc-tpl-picker-blocks">
              {blocks.map((rt) => {
                const items = matched.filter((t) => (t.reviewType || 'self') === rt.id);
                if (kw && items.length === 0) return null;
                const inCycle = cycleTypes.includes(rt.id);
                return (
                  <div key={rt.id} data-testid={`evc-tpl-picker-block-${rt.id}`}>
                    <div className="evc-tpl-picker-block-head">
                      <span className="evc-tpl-picker-block-name">{L[rt.nameKey]}</span>
                      <span className="evc-tpl-picker-block-count">{items.length}</span>
                      {/* PW-435 ③ 유형 카드와 같은 문구를 쓴다 — 두 자리가 다르게 말하면
                          규칙으로 안 읽힌다. */}
                      {!inCycle && (
                        <span className="evc-tpl-picker-block-lock">
                          <LockIcon size={11} /> {L.tplPickerViewOnly}
                        </span>
                      )}
                    </div>
                    {items.length === 0 ? (
                      <div className="evc-tpl-picker-block-empty">{L.tplPickerBlockEmpty}</div>
                    ) : (
                      <div className="evc-tpl-picker-rows">
                        {items.map((t) => {
                          const open = peekId === t.id;
                          const loadable = cycleTypes.includes(t.reviewType || 'self');
                          return (
                            <div
                              key={t.id}
                              className={`evc-tpl-picker-row${open ? ' is-open' : ''}`}
                            >
                              <div className="evc-tpl-picker-row-main">
                                <div className="evc-tpl-picker-row-info">
                                  <div className="evc-tpl-picker-row-name">
                                    <span className="evc-tpl-lib-name">{displayText('evalTemplate', t.name)}</span>
                                    {t.isDefault && (
                                      <StatusBadge className="evc-mode-badge">{L.tplDefaultBadge}</StatusBadge>
                                    )}
                                    {(t.revision || 1) > 1 && (
                                      <StatusBadge className="evc-tpl-rev-badge">v{t.revision}</StatusBadge>
                                    )}
                                  </div>
                                  <div className="evc-tpl-lib-meta">
                                    {L[TEMPLATE_VERSIONS.find((v) => v.id === t.version)?.labelKey] || t.version}
                                    {' · '}
                                    {/* [PW-602 ④ 불변식 ②] 「항목 N」은 물어보는 항목의 수다. */}
                                    {fill(L.templateMeta, {
                                      items: questionItems(t.questions).length,
                                      grades: (t.grades || []).length,
                                    })}
                                    {' · '}
                                    {t.usageCount > 0
                                      ? fill(L.tplUsageCount, { count: t.usageCount })
                                      : L.tplNeverUsed}
                                    {/* library policy §11 표시 정보 — 작성자·수정일. 날짜는 소비자가
                                        보는 사람 시간대로 만들어 넘긴다. 없으면 칸을 그리지 않는다. */}
                                    {t.createdBy && (
                                      <span data-testid={`evc-tpl-picker-author-${t.id}`}>
                                        {' · '}
                                        {fill(L.tplPickerAuthor, { name: t.createdBy })}
                                      </span>
                                    )}
                                    {t.updatedAtLabel && (
                                      <span data-testid={`evc-tpl-picker-updated-${t.id}`}>
                                        {' · '}
                                        {fill(L.tplPickerUpdated, { date: t.updatedAtLabel })}
                                      </span>
                                    )}
                                  </div>
                                </div>
                                <div className="evc-tpl-picker-row-actions">
                                  {/* PW-435 ③ 막는 자리는 «불러오기»(쓰기)이고 «미리보기»(읽기)는
                                      열어 둔다 — 내용을 보는 것 자체는 해롭지 않고, 「이름만으로
                                      판별이 안 되니 내용을 본다」는 이 카드의 목적은 참고 열람에도
                                      그대로 유효하다. */}
                                  <button
                                    type="button"
                                    className={`evc-btn is-ghost${open ? ' is-on' : ''}`}
                                    onClick={() => setPeekId(open ? null : t.id)}
                                    aria-expanded={open}
                                    data-testid={`evc-tpl-peek-btn-${t.id}`}
                                  >
                                    <EyeIcon size={13} /> {L.templatePreview}
                                  </button>
                                  <Tooltip content={loadable ? undefined : L.tplLoadBlockedNotInCycle}>
                                    <button
                                      type="button"
                                      className="evc-btn is-ghost"
                                      onClick={() => onLoad(t)}
                                      disabled={!loadable}
                                      data-testid={`evc-tpl-picker-load-${t.id}`}
                                    >
                                      {L.templateLoad}
                                    </button>
                                  </Tooltip>
                                </div>
                              </div>
                              {open && <TemplateBriefPreview tpl={t} labels={L} displayText={displayText} />}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </ModalShell>
  );
}

/* ── PW-1460 캘리브레이션 카드 — 위자드 5단계는 카드 «목록»이다 ─────────────────
   정책 §7.A-1: 조직·단계별로 캘리브레이션을 여러 개 병렬로 만든다. 카드마다 제목 →
   ① 대상 → 대상자 명단 → ② 참여 위원. 종전에는 위자드가 위원회 하나를 평평한 상태로
   들고 있어서 둘째 위원회는 사이클을 만든 뒤 워크스페이스에서만 만들 수 있었다. */

/* 🔴 «조직» 은 `department` 가 아니라 `hrDepartment` 다.
   `department` 는 조직도의 소속 «단위 이름» 이고(프로필 표시용), 서버의 캘리브레이션
   대상 판정(`matchesScope`)·캘리브레이션 표의 「조직」 열·부서별 통계는 전부 인사
   정보의 소속 «컬럼 원값» 을 본다. 둘이 다른 조직에서 `department` 로 자르면
   화면은 N명을 보여 주는데 서버는 아무도 못 잡는다(실측으로 확인했다). */
const committeeDeptOf = (m) => m.hrDepartment;
/* PW-3109 — 명단 줄에 적는 소속. 칩과 견주는 값(`committeeDeptOf`)과 다를 수 있다: 조직 없이 조직장에게 직접 보고하는
   사람은 그 조직장의 조직 칩으로 들지만 줄에는 명부처럼 «{조직장} 직속»으로 적는다(그 조직 소속이 아니다).
   앱이 `hrDepartmentLabel` 을 안 넘기면 칩 값 그대로. */
const committeeDeptLabelOf = (m) => m.hrDepartmentLabel ?? committeeDeptOf(m);

let committeeCardSeq = 0;
/** 카드 한 장. `key` 는 화면용이라 초안·요청에 싣지 않는다. */
function newCommitteeCard(seed = {}) {
  committeeCardSeq += 1;
  return {
    key: `evc-calib-${committeeCardSeq}`,
    /* PW-550 — 이미 저장된 세션이면 그 id. 새로 더한 카드는 null(저장 때 세션을 새로 만든다). */
    sessionId: seed.sessionId ?? null,
    /* PW-550 — 개최일(날짜 · 선택). 치는 중인 값도 그대로 담는다 — 온전한 날짜가 아니면 카드가 «덜 채움». */
    scheduledAt: seed.scheduledAt ?? '',
    /* PW-3691 · spec-calibration §7.6 — 조정 방식(기본 «위원장 단독»). */
    adjustmentMode: seed.adjustmentMode === 'committee_opinion' ? 'committee_opinion' : 'chair_only',
    name: seed.name ?? '',
    depts: [...(seed.depts ?? [])],
    levels: [...(seed.levels ?? [])],
    jobLevels: [...(seed.jobLevels ?? [])],
    added: [...(seed.added ?? [])],
    excluded: [...(seed.excluded ?? [])],
    members: [...(seed.members ?? [])],
    /* PW-550 — 앱이 넘긴 서버 대상 명단(캘리브레이션이 시작돼 고칠 수 없는 카드만). 있으면 조건으로 다시 세지 않고 이 명단을 그린다 —
       판정 기준이 다른 옛 위원회가 한 사이클에 섞여도 카드마다 서버 대상과 같다. 고칠 수 있는 카드는 null. */
    fixedMemberIds: Array.isArray(seed.fixedMemberIds) ? [...seed.fixedMemberIds] : null,
  };
}

/**
 * 처음 그릴 카드들. 초안(`committees`) → 옛 초안(위원회 하나짜리 평평한 값) → 관리 모드
 * 프리필 → 빈 카드 한 장 순으로 본다. 옛 초안을 버리면 이어쓰기에서 고른 위원이 사라진다.
 */
function initialCommitteeCards(D, CI) {
  if (Array.isArray(D?.committees) && D.committees.length > 0) {
    return D.committees.map((c) => newCommitteeCard(c));
  }
  if (D && (D.committee?.length || D.committeeName)) {
    return [
      newCommitteeCard({
        name: D.committeeName,
        depts: D.committeeDepts,
        levels: D.committeeLevels,
        added: D.committeeAdded,
        excluded: D.committeeExcluded,
        members: D.committee,
      }),
    ];
  }
  if (CI) {
    /* PW-550 — 사이클에 위원회가 여럿이면 배열로 온다. 하나짜리(옛 모양)도 그대로 받는다. */
    return (Array.isArray(CI) ? CI : [CI]).map((one) =>
      newCommitteeCard({
        sessionId: one.id,
        scheduledAt: one.scheduledAt,
        adjustmentMode: one.adjustmentMode,
        name: one.name,
        depts: one.depts,
        levels: one.levels,
        jobLevels: one.jobLevels,
        added: one.added,
        excluded: one.excluded,
        members: one.committee,
        fixedMemberIds: one.fixedMemberIds,
      }),
    );
  }
  return [newCommitteeCard()];
}

/* 서버 `matchesScope` 와 같은 규칙 — **고르지 않은 축으로는 자르지 않는다**(빈 축 = 전체).
   화면이 서버와 다른 규칙을 쓰면 「명단엔 12명인데 실제 대상은 40명」이 된다. */
/* PW-1687 — 고르는 «직급»은 직급(jobLevel, Junior~C-Level)이다. `levels` 는 그 전에 만든 위원회가
   직책(jobPosition) 값으로 저장해 둔 조건이라 직책으로 계속 비교한다 — 대상자가 바뀌지 않게. */
function matchesCommitteeCardScope(card, m) {
  return (
    (card.depts.length === 0 || card.depts.includes(committeeDeptOf(m))) &&
    (card.levels.length === 0 || card.levels.includes(m.jobPosition)) &&
    (card.jobLevels.length === 0 || card.jobLevels.includes(m.jobLevel))
  );
}

/* 유효 대상 = (조건 매칭 ∪ 추가) − 제외. 위원 겸 대상자도 대상자다(PW-3362 · spec-calibration §3.3 —
   위원장 표에서만 [이해상충 제외]로 숨고, 막는 것은 본인 등급 조정뿐). 서버 resolveCalibrationTargets 와 같은 명단. */
/* PW-550 — 잠긴 카드(서버 명단 `fixedMemberIds`)는 후보 전체(`rosterPool`)에서 찾는다. 대상자 후보(targetMembers)는
   퇴사자를 «퇴사» 규칙 제외로 미리 빼서, 캘리브레이션 뒤 퇴사한 대상자가 탭 카드에서만 빠졌다(서버·캘리브레이션 화면 8명 · 탭 7명). */
function committeeRosterOf(card, targetMembers, rosterPool = targetMembers) {
  if (card.fixedMemberIds) {
    const fixed = new Set(card.fixedMemberIds);
    const seen = new Set();
    return rosterPool.filter((m) => fixed.has(m.id) && !seen.has(m.id) && seen.add(m.id));
  }
  const added = new Set(card.added);
  const excluded = new Set(card.excluded);
  return targetMembers.filter(
    (m) => !excluded.has(m.id) && (matchesCommitteeCardScope(card, m) || added.has(m.id)),
  );
}

/** 정책 §7.A-1 — 제목 · 대상 1명 이상 · 위원 1명 이상. 대상은 «유효 대상자 수»로 본다
    (서버도 대상 0명이면 400 으로 끊는다). */
function isCommitteeCardComplete(card, roster) {
  return (
    card.name.trim().length > 0 &&
    card.members.length > 0 &&
    roster.length > 0 &&
    (!card.scheduledAt || isIsoDate(card.scheduledAt))
  );
}

/** 위원 후보 묶음 — 조직장 / 구성원. 후보는 재직자 전원이고(spec-calibration §3.3 ②),
    종류는 서버가 준 `kind` 하나로 가른다. 결과가 없는 묶음은 그리지 않는다(§7.A-2). */
const COMMITTEE_GROUPS = [
  { key: 'lead', test: (c) => c.kind === 'lead', labelKey: 'wizardCommitteeLead' },
  { key: 'member', test: (c) => c.kind !== 'lead', labelKey: 'wizardCommitteeSenior' },
];

/** 위원 후보 목록을 한 번에 그리는 줄 수 — 넘으면 [더 보기]. */
const COMMITTEE_LIST_PAGE = 60;
/** «어느 캘리브레이션에도 없는 대상» 안내에 이름을 적는 묶음 수 — 넘으면 «외 N개 묶음». */
const UNCOVERED_LABEL_FOLD = 6;
/** 화면 모양 5단계 — 위원회가 이 수를 넘으면 카드를 세로로 다 쌓지 않고, 왼쪽 목록에서 고른 한 장만 편다(14장이면 11,000px 였다). */
const COMMITTEE_SOLO_OVER = 5;
/** PW-2683 — 6단계 «팀이 3명 미만인 대상자 N명» 뒤 이름은 앞 5명까지, 나머지는 «외 N명»(시안 admin_wizard-6). */
const SMALL_TEAM_NAME_FOLD = 5;
const UNJOINED_NAME_FOLD = SMALL_TEAM_NAME_FOLD;

function CommitteeCard({
  index,
  card,
  onUpdate,
  onRemove,
  /** 화면 모양(cycle-wizard-step5.html) — 대상(왼쪽) · 참여 위원(오른쪽) 두 칸. 기본 false 면 종전 한 열. */
  page = false,
  labels: L,
  targetMembers,
  /** PW-550 — 잠긴 카드가 서버 명단을 찾는 후보 전체(퇴사자 포함). 없으면 targetMembers. */
  rosterPool,
  deptOptions: committeeDeptOptions,
  levelOptions: committeeLevelOptions,
  committeeCandidates: allCommitteeCandidates,
  /** PW-2029 — 캘리브레이션 단계 끝(지금 화면의 일정). 그 전에 떠나는 사람은 위원 후보·자동 지정에서 빠진다. */
  calibrationEnd = '',
  committeeCandidatesLoading,
  committeeCandidatesError,
  onReloadCommitteeCandidates,
  committeeLeaderChains,
  /** 위원 후보를 서버에서 찾고 나눠 받을 때(CommitteeCardSlot) — committeeCandidates 는 지금까지 받은 사람이다. */
  server = null,
  dupIds,
  complete,
  /** PW-550 — 캘리브레이션이 시작돼 카드 전체가 읽기 전용이다(개최일 칸은 비면 공란 · PW-3479). */
  locked = false,
  /** PW-550 — 개최일 달력 글자(월·요일 이름). 위자드 본체가 만든 값을 그대로 쓴다. */
  pickerLabels,
  /** 저장값 → 보이는 이름(`(칸 키, 값) → 이름`). 고르기·비교는 저장값, 그릴 때와 검색만 이름(조직 설정 정책 §4-4 · E9). */
  optionName = (_key, v) => v,
}) {
  // PW-2029 — 고를 수 있는 후보는 마감 전에 떠나는 사람을 뺀 명단이다. 이미 고른 위원의 이름은 전체 명단에서
  // 찾는다 — 고른 뒤에 일정·퇴사일이 바뀌어 후보에서 빠져도 칩에 식별 문자열이 보이지 않게.
  const committeeCandidates = withoutLeavingBefore(allCommitteeCandidates, calibrationEnd);
  const committeeTotal = server ? server.total : committeeCandidates.length;
  const idBase = `evc-wiz-${card.key}`;
  /* 카드 필드 하나를 바꾼다. 값 또는 «이전 값 → 새 값» 함수를 받는다 — 종전 setState 와
     같은 모양이라 아래 화면 코드가 그대로 쓴다. */
  const setField = (field) => (next) =>
    onUpdate((c) => ({
      ...c,
      [field]: typeof next === 'function' ? next(c[field]) : next,
    }));
  const committee = card.members;
  const setCommittee = setField('members');
  const committeeName = card.name;
  const setCommitteeName = setField('name');
  const setCommitteeDate = setField('scheduledAt');
  const [datePicker, setDatePicker] = useState(null);
  const dateInvalid = !!card.scheduledAt && !isIsoDate(card.scheduledAt);
  const committeeDepts = card.depts;
  const setCommitteeDepts = setField('depts');
  const committeeLevels = card.jobLevels;
  const setCommitteeLevels = setField('jobLevels');
  const setCommitteeLegacyLevels = setField('levels');
  const setCommitteeAdded = setField('added');
  const setCommitteeExcluded = setField('excluded');
  /* 검색어는 «보기 조건»이라 카드 안에 둔다 — 초안에도 요청에도 싣지 않는다. */
  const [committeeSearch, setCommitteeSearch] = useState('');
  const [committeeListPage, setCommitteeListPage] = useState({ q: '', limit: COMMITTEE_LIST_PAGE });
  const [committeeRosterSearch, setCommitteeRosterSearch] = useState('');
  const [committeeAddSearch, setCommitteeAddSearch] = useState('');

  const committeeSelectedIds = new Set(committee);
  const committeeAddedSet = new Set(card.added);
  /* PW-3362 · §3.3 «이해상충 표시» — 위원이자 대상자인 사람은 명단에 남고 경고 딱지를 단다(같은 줄 «추가»·«중복» 딱지와 같은 모양, 뜻은 경고). */
  const committeeMemberSet = new Set(card.members);
  const matchesCommitteeScope = (m) => matchesCommitteeCardScope(card, m);
  const committeeRoster = committeeRosterOf(card, targetMembers, rosterPool ?? targetMembers);
  const committeeRosterIds = new Set(committeeRoster.map((m) => m.id));
  /* 제외 목록에는 «조건에 걸렸는데 사람이 뺀» 사람만 둔다. 개별 추가를 취소한 것은
     제외가 아니라 추가 철회라, 되돌리기 목록에 두면 뭘 되돌리는지 알 수 없다. */
  const committeeExcludedMembers = targetMembers.filter(
    (m) => card.excluded.includes(m.id) && matchesCommitteeScope(m),
  );
  const committeeRosterQuery = committeeRosterSearch.trim().toLowerCase();
  /* 명단 검색은 **표시만** 바꾼다 — 제외·추가 상태도 인원 수도 검색어와 무관하다. */
  const visibleCommitteeRoster = committeeRosterQuery
    ? committeeRoster.filter((m) =>
        [m.name, committeeDeptLabelOf(m), m.jobLevel, m.jobPosition, optionName('jobLevel', m.jobLevel), optionName('jobPosition', m.jobPosition)].some((v) =>
          String(v ?? '')
            .toLowerCase()
            .includes(committeeRosterQuery),
        ),
      )
    : committeeRoster;
  const committeeAddQuery = committeeAddSearch.trim().toLowerCase();
  /* 개별 추가 후보 — 이미 명단에 있는 사람은 뺀다(위원도 대상자로 더할 수 있다 · PW-3362). 드롭다운이라 6명까지만. */
  const committeeAddResults = committeeAddQuery
    ? targetMembers
        .filter(
          (m) =>
            !committeeRosterIds.has(m.id) &&
            [m.name, committeeDeptLabelOf(m), m.jobLevel, m.jobPosition, optionName('jobLevel', m.jobLevel), optionName('jobPosition', m.jobPosition)].some((v) =>
              String(v ?? '')
                .toLowerCase()
                .includes(committeeAddQuery),
            ),
        )
        .slice(0, 6)
    : [];
  const toggleCommitteeDept = (d) =>
    setCommitteeDepts((prev) =>
      prev.includes(d) ? prev.filter((x) => x !== d) : [...prev, d],
    );
  const toggleCommitteeLevel = (lv) =>
    setCommitteeLevels((prev) =>
      prev.includes(lv) ? prev.filter((x) => x !== lv) : [...prev, lv],
    );
  /* 옛 위원회의 직책 조건은 켜진 칩으로만 보이고, 누르면 걷힌다 — 새로 고를 수는 없다. */
  const removeCommitteeLegacyLevel = (lv) =>
    setCommitteeLegacyLevels((prev) => prev.filter((x) => x !== lv));
  const excludeFromRoster = (m) => {
    /* 개별 추가분은 추가를 취소하면 사라진다. 조건에도 걸리는 사람이면 제외까지 함께 —
       추가만 지우면 조건 매칭으로 곧바로 되살아나서, 눌러도 아무 일이 없어 보인다. */
    onUpdate((c) => ({
      ...c,
      added: c.added.filter((x) => x !== m.id),
      excluded:
        matchesCommitteeCardScope(c, m) && !c.excluded.includes(m.id)
          ? [...c.excluded, m.id]
          : c.excluded,
    }));
  };
  const restoreToRoster = (id) =>
    setCommitteeExcluded((prev) => prev.filter((x) => x !== id));
  const addToRoster = (m) => {
    onUpdate((c) => ({
      ...c,
      added: c.added.includes(m.id) ? c.added : [...c.added, m.id],
      excluded: c.excluded.filter((x) => x !== m.id),
    }));
    setCommitteeAddSearch('');
  };

  // PW-161 위원 후보 필터 — 이름·부서·직책 부분 일치(대소문자 무시, 앞뒤 공백 trim).
  // 단계 진입 시 1회 조회한 명단에 대한 클라이언트 필터라 타건마다 API 를 부르지 않는다.
  // 서버가 찾을 때는 지금 보이는 목록의 검색어(server.query)로 센다 — 받는 동안 수와 줄이 어긋나지 않게.
  const committeeQuery = (server ? server.query : committeeSearch).trim().toLowerCase();
  const changeCommitteeSearch = (q) => {
    setCommitteeSearch(q);
    server?.onQueryChange(q);
  };
  const matchingCommitteeCandidates = committeeQuery
    ? committeeCandidates.filter((c) =>
        [c.name, c.dept, c.jobPosition, optionName('jobPosition', c.jobPosition)].some((v) =>
          String(v ?? '')
            .toLowerCase()
            .includes(committeeQuery),
        ),
      )
    : committeeCandidates;
  const visibleCommitteeCandidates = server ? server.listed : matchingCommitteeCandidates;
  const committeeMatched = server ? server.matched : visibleCommitteeCandidates.length;
  /* 2026-12-09 «직원 1,000명 기준» — 후보를 한꺼번에 다 그리면 카드 한 장에 줄이 천 개, 위원회가 열네 개면 만 사천 줄이다.
     처음엔 COMMITTEE_LIST_PAGE 명까지만 그리고 [더 보기]로 잇는다. 검색어가 바뀌면 처음부터 다시 센다. */
  const committeeListLimit = committeeListPage.q === committeeQuery ? committeeListPage.limit : COMMITTEE_LIST_PAGE;
  // 묶음 순서대로 앞에서부터 «남은 칸»만큼만 그린다 — 앞 묶음이 쓴 줄 수(used)를 넘겨 가며 센다.
  const visibleCommitteeGroups = COMMITTEE_GROUPS.reduce(
    (acc, g) => {
      const all = visibleCommitteeCandidates.filter(g.test);
      const items = server ? all : all.slice(0, Math.max(0, committeeListLimit - acc.used));
      const leads = server?.leads ?? 0;
      const total = server ? (g.key === 'lead' ? leads : committeeMatched - leads) : all.length;
      return { used: acc.used + items.length, groups: [...acc.groups, { ...g, items, total }] };
    },
    { used: 0, groups: [] },
  ).groups.filter((g) => g.total > 0);
  const committeeListRest = committeeMatched - (server ? server.listed.length : committeeListLimit);
  // 선택은 검색 결과가 아니라 카드 상태(members)가 소유한다. 검색 결과 밖으로 밀려난
  // 선택 위원은 카드로는 안 보이지만 요약 바에서 확인·해제할 수 있어야 한다.
  const visibleCommitteeIds = new Set(matchingCommitteeCandidates.map((c) => c.id));
  // 검색어가 있을 때만 센다 — 마감 전 퇴사로 후보에서 빠진 위원은 검색 때문에 안 보이는 것이 아니다(PW-3886).
  const hiddenSelectedCount = committeeQuery
    ? committee.filter((id) => !visibleCommitteeIds.has(id)).length
    : 0;
  const committeeById = new Map(allCommitteeCandidates.map((c) => [c.id, c]));
  const toggleCommittee = (id) =>
    setCommittee((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );

  /* PW-1686 — 위원회 만들기 창(PW-1610)과 같은 「상위 조직장 자동 지정」. 대상은 이 카드의 유효
     대상자(위원은 이미 빠져 있다), 계산은 두 화면이 같은 함수를 쓴다. */
  const canAutoAssign = (server ? server.leaderIds : committeeLeaderChains) != null && committeeTotal > 0;
  /* 위쪽 조직장 전부(이미 고른 사람 포함) — 0명이면 «없다», 남은 게 0명이면 «다 넣었다»를 가른다. */
  const autoCommitteeAll = !canAutoAssign
    ? []
    : server
      ? server.leaderIds
      : autoCommitteeIdsOf(
          committeeRoster.map((m) => ({ id: m.id, leadersAbove: committeeLeaderChains[m.id] })),
          committeeCandidates.map((c) => c.id),
          new Set(),
        );
  const autoCommitteeIds = autoCommitteeAll.filter((id) => !committeeSelectedIds.has(id));

  // 종전(한 열)에는 감싸는 요소를 두지 않아 카드 안 간격이 그대로다.
  const MembersCol = page ? 'div' : Fragment;
  return (
    <section
      id={page ? card.key : undefined}
      className={`evc-wiz-calibcard${complete ? '' : ' is-incomplete'}${page ? ' is-page' : ''}`}
      data-testid="evc-wiz-calibcard"
    >
      <div className="evc-wiz-calibcard-head">
        <span className="evc-wiz-calibcard-num">{index + 1}</span>
        <span className="evc-wiz-calibcard-title">
          {committeeName.trim() ||
            fill(L.wizardCalibCardUntitled ?? '캘리브레이션 {{n}}', { n: index + 1 })}
        </span>
        {index === 0 && !page && <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />}
        {/* PW-2683 — 빨간 테두리만으로는 어느 카드가 막는지 글로 읽히지 않는다. 머리 오른쪽 주황 딱지. */}
        {!complete && (
          <StatusBadge
            tone="warning"
            className="evc-wiz-calibcard-state"
            data-testid="evc-wiz-calibcard-incomplete"
          >
            {L.wizardCalibCardIncomplete ?? '미완성'}
          </StatusBadge>
        )}
        {onRemove && (
          <button
            type="button"
            className="evc-wiz-calibcard-remove"
            onClick={onRemove}
            aria-label={fill(L.wizardCalibCardRemove ?? '캘리브레이션 {{n}} 삭제', {
              n: index + 1,
            })}
            data-testid="evc-wiz-calibcard-remove"
          >
            <CloseIcon size={16} />
          </button>
        )}
      </div>
      <div className="evc-wiz-calibcard-field">
        <label
          className="evc-wiz-calibscope-label"
          htmlFor={`${idBase}-name`}
        >
          {L.wizardCommitteeNameLabel ?? '위원회 제목'}
        </label>
        <TextInput
          id={`${idBase}-name`}
          className={`evc-wiz-calibscope-name${committeeName.trim() ? '' : ' is-blank'}`}
          value={committeeName}
          onChange={(e) => setCommitteeName(e.target.value)}
          placeholder={
            L.wizardCommitteeNamePlaceholder ??
            '예: Engineering 팀장급 캘리브레이션'
          }
          data-testid="evc-wiz-committee-name"
        />
      </div>
      {/* PW-550 · 정책 §4.6.2 «개최일» — 날짜 · 선택. 캘리브레이션 화면 생성 창과 같은 칸이다. 비면 읽기 전용에서 «—». */}
      <div className="evc-wiz-calibcard-field">
        <label className="evc-wiz-calibscope-label" htmlFor={`${idBase}-date`}>
          {L.wizardCommitteeDateLabel ?? '개최일 (선택)'}
        </label>
        <DateField
          className="evc-wiz-calibscope-name"
          plain
          value={card.scheduledAt}
          onType={setCommitteeDate}
          onOpen={(e) =>
            setDatePicker({ rect: e.currentTarget.getBoundingClientRect(), el: e.currentTarget })
          }
          onClose={() => setDatePicker(null)}
          isOpen={!!datePicker}
          invalid={dateInvalid}
          ariaLabel={L.wizardCommitteeDateLabel ?? '개최일 (선택)'}
          testId="evc-wiz-committee-date"
          disabled={locked}
          placeholder={locked ? '' : 'YYYY-MM-DD'}
        />
        {dateInvalid && (
          <FieldError>{L.wizardCommitteeDateInvalid ?? '날짜를 YYYY-MM-DD 로 적어 주세요.'}</FieldError>
        )}
        {datePicker && !locked && (
          <DatePicker
            todaySelects
            anchorRect={datePicker.rect}
            anchorEl={datePicker.el}
            labels={pickerLabels}
            selectedDate={isIsoDate(card.scheduledAt) ? isoToDate(card.scheduledAt) : new Date()}
            onSelect={(d) => {
              setCommitteeDate(dateToIso(d));
              setDatePicker(null);
            }}
            onClose={() => setDatePicker(null)}
          />
        )}
      </div>

      {/* PW-444 ① 대상 — **먼저** 정한다. 누구를 조정할지가 정해져야
          그 등급을 누가 조정할지(② 위원)를 고를 수 있다(정책 §7.A-1 대상 우선). */}
      <div className="evc-wiz-calibscope" data-testid="evc-wiz-calibscope">
        <div className="evc-wiz-calibscope-head">
          <span className="evc-wiz-calibscope-num">1</span>
          <span className="evc-wiz-calibscope-title">
            {L.wizardCommitteeTargetTitle ?? '대상 · 조직 / 직급'}
          </span>
        </div>


        {/* PW-2646 (RULES 9) — 조직은 회사마다 늘어난다. 이름표 오른쪽 «N곳 선택 · 모두 해제».
            PW-2683 — 펼친 목록 상자 대신 4단계 배정 규칙과 같은 «선택» 드롭다운(시안 admin_wizard-5):
            고른 것만 칩(6개 넘으면 «외 N개»), 고르기는 버튼 밑 검색·스크롤 목록. 직급은 검색 칸이 값이 많을 때만. */}
        {committeeDeptOptions.length > 0 && (
          <EvalWizardChipPicker
            mode="dropdown"
            buttonLabel={
              committeeDepts.length > 0
                ? (L.leaderRuleUnitChange ?? '조직 변경')
                : (L.leaderRuleUnitPick ?? '조직 선택')
            }
            moreLabel={L.leaderRuleValueMore}
            removeLabel={(name) => fill(L.leaderRuleUnitRemove ?? '{{name}} 빼기', { name })}
            label={L.wizardCommitteeDeptLabel ?? '조직 (복수 선택 · 비우면 전 조직)'}
            countLabel={L.wizardDeptSelected ?? '{{count}}곳 선택'}
            onClear={() => setCommitteeDepts([])}
            searchPlaceholder={L.wizardDeptSearch ?? '조직 이름 검색'}
            options={committeeDeptOptions}
            selected={committeeDepts}
            onToggle={toggleCommitteeDept}
            testIdPrefix="evc-wiz-committee-dept"
            labels={L}
          />
        )}

        {(committeeLevelOptions.length > 0 || card.levels.length > 0) && (
          <EvalWizardChipPicker
            mode="dropdown"
            buttonLabel={fill(
              committeeLevels.length + card.levels.length > 0
                ? (L.leaderRuleValueChange ?? '{{axis}} 변경')
                : (L.leaderRuleValuePick ?? '{{axis}} 선택'),
              { axis: L.leaderRuleAxisLevel ?? '직급' },
            )}
            moreLabel={L.leaderRuleValueMore}
            removeLabel={(name) => fill(L.leaderRuleUnitRemove ?? '{{name}} 빼기', { name })}
            label={L.wizardCommitteeLevelLabel ?? '직급 (복수 선택 · 비우면 전 직급)'}
            onClear={() => {
              setCommitteeLevels([]);
              setCommitteeLegacyLevels([]);
            }}
            search="many"
            options={committeeLevelOptions}
            optionLabel={(v) => optionName('jobLevel', v)}
            selected={committeeLevels}
            onToggle={toggleCommitteeLevel}
            testIdPrefix="evc-wiz-committee-level"
            labels={L}
            extraSelected={card.levels}
            extraOptionLabel={(v) => optionName('jobPosition', v)}
            onRemoveExtra={removeCommitteeLegacyLevel}
            extraTestIdPrefix="evc-wiz-committee-legacy-level"
          />
        )}

        {/* 실시간 대상자 명단 — 고르는 즉시 바뀐다. 카운트만 두면
            「이 15명이 누구인지」를 확인할 방법이 없다(정책 §7.A-1). */}
        <div className="evc-wiz-calibscope-roster">
          <div
            className="evc-wiz-calibscope-roster-head"
            data-testid="evc-wiz-committee-roster-count"
          >
            <span className="evc-wiz-calibscope-roster-count">
              {fill(
                L.wizardCommitteeRosterCount ?? '대상자 {{count}}명',
                { count: committeeRoster.length },
              )}
            </span>
            {committeeRosterQuery && (
              <span className="evc-wiz-calibscope-roster-sub">
                {fill(
                  L.wizardCommitteeRosterFiltered ?? '· 검색 {{count}}명',
                  { count: visibleCommitteeRoster.length },
                )}
              </span>
            )}
            {/* PW-2646 — 늘 보이던 명단 안내는 ⓘ 로 · PW-3362 위원 겸 대상자는 명단에 남는다 */}
            <EvalHintTip
              text={L.wizardCommitteeRosterHint ?? '위원도 대상 조건에 들면 대상자로 남고 ‘이해상충’ 표시가 붙습니다. 본인 등급은 본인이 조정할 수 없습니다.'}
              testId="evc-wiz-committee-roster-tip"
            />
          </div>

          {/* PW-2683 — 추가·찾기 칸은 명단 상자 안 머리 아래 한 묶음(시안 admin_wizard-5). */}
          <div className="evc-wiz-calibscope-tools">
          {/* 개별 추가 — 조직·직급으로는 안 걸리는 사람을 이름으로 더한다 */}
          <div className="evc-wiz-calibscope-add">
            <PlusGlyph size={14} aria-hidden="true" />
            <TextInput
              className="evc-wiz-calibscope-add-input"
              value={committeeAddSearch}
              onChange={(e) => setCommitteeAddSearch(e.target.value)}
              placeholder={
                L.wizardCommitteeAddSearch ?? '개별 대상자 추가'
              }
              aria-label={
                L.wizardCommitteeAddSearch ?? '개별 대상자 추가'
              }
              data-testid="evc-wiz-committee-add-search"
            />
            {committeeAddResults.length > 0 && (
              <div
                className="evc-wiz-calibscope-add-results"
                data-testid="evc-wiz-committee-add-results"
              >
                {committeeAddResults.map((m) => (
                  <button
                    type="button"
                    key={m.id}
                    className="evc-wiz-calibscope-add-row"
                    onClick={() => addToRoster(m)}
                    data-testid={`evc-wiz-committee-add-${m.id}`}
                  >
                    <span className="evc-wiz-calibscope-row-name">
                      {m.name}
                    </span>
                    <span className="evc-wiz-calibscope-row-meta">
                      {[committeeDeptLabelOf(m), optionName('jobLevel', m.jobLevel)]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                    <span className="evc-wiz-calibscope-add-cta">
                      {L.wizardCommitteeAddCta ?? '추가'}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* 명단 검색 — 명단이 길 때만. 뺄 사람을 눈으로 찾을 수 없다 */}
          {committeeRoster.length > 5 && (
            <div className="evc-wiz-calibscope-find">
              <SearchIcon size={13} />
              <TextInput
                className="evc-wiz-calibscope-find-input"
                value={committeeRosterSearch}
                onChange={(e) => setCommitteeRosterSearch(e.target.value)}
                placeholder={
                  L.wizardCommitteeRosterSearch ??
                  '이름 · 조직 · 직급'
                }
                aria-label={
                  L.wizardCommitteeRosterSearch ??
                  '이름 · 조직 · 직급'
                }
                data-testid="evc-wiz-committee-roster-search"
              />
              {committeeRosterQuery && (
                <button
                  type="button"
                  className="evc-wiz-calibscope-find-x"
                  onClick={() => setCommitteeRosterSearch('')}
                  aria-label={L.wizardCommitteeSearchReset ?? '검색 초기화'}
                  data-testid="evc-wiz-committee-roster-search-reset"
                >
                  <CloseIcon size={12} />
                </button>
              )}
            </div>
          )}
          </div>

          {committeeRoster.length === 0 ? (
            <p
              className="evc-wiz-calibscope-empty"
              data-testid="evc-wiz-committee-roster-empty"
            >
              {L.wizardCommitteeRosterEmpty ??
                '대상자가 없습니다. 조직·직급 선택을 넓히거나 개별로 추가하세요.'}
            </p>
          ) : visibleCommitteeRoster.length === 0 ? (
            <p
              className="evc-wiz-calibscope-empty"
              data-testid="evc-wiz-committee-roster-search-empty"
            >
              {fill(
                L.wizardCommitteeRosterSearchEmpty ??
                  '"{{query}}" 검색 결과가 없습니다.',
                {
                  query: committeeRosterSearch.trim(),
                  count: committeeRoster.length,
                },
              )}
            </p>
          ) : (
            <ul className="evc-wiz-calibscope-list">
              {visibleCommitteeRoster.map((m, i) => (
                <li
                  key={m.id}
                  className="evc-wiz-calibscope-row"
                  data-testid="evc-wiz-committee-roster-row"
                >
                  <span className="evc-wiz-calibscope-row-num">
                    {i + 1}
                  </span>
                  <span className="evc-wiz-calibscope-row-name">
                    {m.name}
                  </span>
                  <span className="evc-wiz-calibscope-row-meta">
                    {[committeeDeptLabelOf(m), optionName('jobLevel', m.jobLevel)]
                      .filter(Boolean)
                      .join(' · ')}
                  </span>
                  {committeeAddedSet.has(m.id) && (
                    <StatusBadge className="evc-wiz-calibscope-row-tag">
                      {L.wizardCommitteeAddedTag ?? '추가'}
                    </StatusBadge>
                  )}
                  {committeeMemberSet.has(m.id) && (
                    <StatusBadge
                      className="evc-wiz-calibscope-row-tag is-conflict"
                      data-testid="evc-wiz-committee-roster-conflict"
                    >
                      {L.wizardCommitteeConflictTag ?? '이해상충'}
                    </StatusBadge>
                  )}
                  {dupIds.has(m.id) && (
                    <StatusBadge
                      className="evc-wiz-calibscope-row-tag is-dup"
                      data-testid="evc-wiz-committee-roster-dup"
                    >
                      {L.wizardCalibDupBadge ?? '중복'}
                    </StatusBadge>
                  )}
                  <button
                    type="button"
                    className="evc-wiz-calibscope-row-x"
                    onClick={() => excludeFromRoster(m)}
                    aria-label={`${m.name} ${L.wizardCommitteeExclude ?? '대상자 제외'}`}
                    data-testid={`evc-wiz-committee-roster-remove-${m.id}`}
                  >
                    <CloseIcon size={12} />
                  </button>
                </li>
              ))}
            </ul>
          )}

          {/* 제외한 사람은 계속 보여 준다 — 조용히 사라지면 실수로 뺀 사람을
              다시 찾을 방법이 없다(정책 §7.A-1 누락 인원 트래킹). */}
          {committeeExcludedMembers.length > 0 && (
            <div
              className="evc-wiz-calibscope-excluded"
              data-testid="evc-wiz-committee-excluded"
            >
              <div className="evc-wiz-calibscope-excluded-head">
                {fill(
                  L.wizardCommitteeExcludedCount ??
                    '제외한 대상자 {{count}}명',
                  { count: committeeExcludedMembers.length },
                )}
              </div>
              {/* 많이 빼면 두 줄까지만 보이고 「더 보기 +N」으로 연다(PW-2570) — 「참여 위원」이 아래로 밀렸다.
                  «외 N명»으로 끝내지 않는다 — 열어서 되돌릴 수 있어야 한다. */}
              <ChipFold
                className="evc-wiz-calibscope-excluded-chips"
                testId="evc-wiz-committee-excluded-chips"
                items={committeeExcludedMembers}
                getKey={(m) => m.id}
                moreLabel={(n) => fill(L.wizardCommitteeExcludedMore ?? '더 보기 +{{count}}', { count: n })}
                lessLabel={L.wizardCommitteeExcludedLess ?? '접기'}
                renderItem={(m) => (
                  <StatusBadge
                    key={m.id}
                    className="evc-wiz-calibscope-excluded-chip">
                    {m.name}
                    <button
                      type="button"
                      className="evc-wiz-calibscope-restore"
                      onClick={() => restoreToRoster(m.id)}
                      aria-label={`${m.name} ${L.wizardCommitteeRestore ?? '되돌리기'}`}
                      data-testid={`evc-wiz-committee-restore-${m.id}`}
                    >
                      <UndoIcon size={12} />
                    </button>
                  </StatusBadge>
                )}
              />
            </div>
          )}
        </div>
      </div>

      {/* ② 참여 위원 — 대상이 정해진 뒤에 고른다. 화면 모양에서는 오른쪽 칸 하나로 묶는다. */}
      <MembersCol {...(page ? { className: 'evc-wiz-calibcard-members' } : {})}>
      <div className="evc-wiz-calibscope-head is-committee">
        <span className="evc-wiz-calibscope-num">2</span>
        <span className="evc-wiz-calibscope-title">
          {L.wizardCommitteeMembersTitle ?? '참여 위원'}
        </span>
        <EvalHintTip text={L.wizardCommitteeChairHint} testId="evc-wiz-committee-chair-tip" />
      </div>

      {canAutoAssign && (
        <div className="evs-cw-auto-assign" data-testid="evc-wiz-committee-auto-assign-row">
          <button
            type="button"
            className="evc-btn is-ghost evs-cw-auto-assign-btn"
            disabled={autoCommitteeIds.length === 0 || server?.leadersLoading}
            onClick={() =>
              setCommittee((prev) => [...prev, ...autoCommitteeIds.filter((id) => !prev.includes(id))])
            }
            data-testid="evc-wiz-committee-auto-assign"
          >
            <ZapIcon size={12} /> {fill(L.wizardCommitteeAutoAssign, { count: autoCommitteeIds.length })}
          </button>
          {/* PW-2646 — 옆 문장이 0명이어도 «넣었습니다»로 읽혔다. 무엇을 하는 단추인지만 ⓘ 로 */}
          <EvalHintTip
            text={
              autoCommitteeIds.length === 0
                ? (L.wizardCommitteeAutoAssignNone ?? L.wizardCommitteeAutoAssignHint)
                : L.wizardCommitteeAutoAssignHint
            }
            testId="evc-wiz-committee-auto-assign-hint"
          />
        </div>
      )}

      {/* 위원 검색 — 입력 즉시 필터. 후보 명단이 아직 없거나 조회가 깨졌으면 비활성 */}
      <TextInput
        className="evc-wiz-committee-search"
        value={committeeSearch}
        onChange={(e) => changeCommitteeSearch(e.target.value)}
        disabled={committeeCandidatesLoading || committeeCandidatesError}
        placeholder={
          committeeCandidatesLoading
            ? (L.wizardCommitteeLoading ?? '위원 후보 명단을 불러오는 중…')
            : (L.wizardCommitteeSearch ?? '이름 · 부서 · 직책 검색')
        }
        aria-label={L.wizardCommitteeSearch ?? '이름 · 부서 · 직책 검색'}
        data-testid="evc-wiz-committee-search"
      />

      {/* 선택 요약 — 검색·조회 상태와 무관하게 항상 노출한다. 검색으로 가려진 위원도 여기서 확인·해제한다.
          PW-3886 — 위원회 만들기 창과 같은 부품(«선택 N명» · 첫 칩 «위원장» · 두 줄 «더 보기 +N»). */}
      <CommitteePickSummary
        testId="evc-wiz-committee-summary"
        chipTestId="evc-wiz-committee-chip"
        removeTestId="evc-wiz-committee-chip-remove"
        items={committee.map((id) => {
          const c = committeeById.get(id);
          return { id, name: c?.name ?? (server?.namesLoading ? '…' : id), kind: c?.kind };
        })}
        hiddenCount={hiddenSelectedCount}
        onRemove={toggleCommittee}
        labels={{
          count: (n) => fill(L.wizardCommitteeSummary ?? '선택 {{count}}명', { count: n }),
          empty: L.wizardCommitteeSelectOne ?? '위원을 1명 이상 선택하세요',
          hidden: (n) =>
            fill(L.wizardCommitteeHiddenSelected ?? '· 검색 결과 밖 {{count}}명 포함(선택 유지)', { count: n }),
          chair: L.wizardCommitteeChair,
          kindLead: L.wizardCommitteeLead ?? '조직장',
          kindMember: L.wizardCommitteeSenior ?? '구성원',
          remove: (name) => `${name} ${L.wizardCommitteeRemove ?? '위원 제거'}`,
          more: (n) => fill(L.wizardCommitteeChipsMore ?? '더 보기 +{{count}}', { count: n }),
          less: L.namesLess ?? '접기',
        }}
      />

      {committeeCandidatesLoading ? (
        /* 로딩 — 카드와 같은 높이 자리를 잡아 레이아웃이 튀지 않게 한다.
           여기서 '후보 없음' 을 띄우면 조직에 후보가 없다는 오해를 만든다. */
        <div
          className="evc-wiz-committee-list"
          data-testid="evc-wiz-committee-loading"
          aria-busy="true"
        >
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} height={57} />
          ))}
        </div>
      ) : committeeCandidatesError ? (
        /* 조회 실패 — 선택은 유지한 채 재시도만 유도한다.
           위원 0명이면 「다음」은 committeeValid 로 계속 차단된다. */
        <div
          className="evc-wiz-committee-error"
          data-testid="evc-wiz-committee-error"
        >
          <span>
            {fill(
              L.wizardCommitteeLoadError ??
                '위원 후보 명단을 불러오지 못했습니다.',
              { count: committee.length },
            )}
          </span>
          {onReloadCommitteeCandidates && (
            <button
              type="button"
              className="evc-wiz-committee-retry"
              onClick={onReloadCommitteeCandidates}
              data-testid="evc-wiz-committee-retry"
            >
              {L.wizardCommitteeRetry ?? '다시 시도'}
            </button>
          )}
        </div>
      ) : committeeTotal === 0 ? (
        <p className="evc-wiz-hint">{L.wizardCommitteeEmpty}</p>
      ) : visibleCommitteeCandidates.length === 0 ? (
        /* 검색 결과 0건 — 선택이 유지된다는 사실을 같이 알린다.
           검색으로 위원이 빠졌다고 오해하지 않게. */
        <div
          className="evc-wiz-committee-empty"
          data-testid="evc-wiz-committee-search-empty"
        >
          <span className="evc-wiz-committee-empty-title">
            {fill(
              L.wizardCommitteeSearchEmpty ?? '"{{query}}" 검색 결과가 없습니다.',
              { query: (server ? server.query : committeeSearch).trim() },
            )}
          </span>
          <span className="evc-wiz-committee-empty-sub">
            {fill(
              L.wizardCommitteeSearchEmptyHint ??
                '이름 · 부서 · 직책으로 다시 찾아보세요.',
              { count: committee.length },
            )}
          </span>
          <button
            type="button"
            className="evc-wiz-committee-retry"
            onClick={() => changeCommitteeSearch('')}
            data-testid="evc-wiz-committee-search-reset"
          >
            {L.wizardCommitteeSearchReset ?? '검색 초기화'}
          </button>
        </div>
      ) : (
        <>
          {/* 정책 §7.A-2 — 「위원 후보 N명」, 검색 중이면 「M / N명」(M = 걸린 수). */}
          <div className="evc-wiz-committee-pool" data-testid="evc-wiz-committee-pool">
            {committeeQuery
              ? fill(L.wizardCommitteePoolFiltered ?? '위원 후보 {{shown}} / {{total}}명', {
                  shown: committeeMatched,
                  total: committeeTotal,
                })
              : fill(L.wizardCommitteePool ?? '위원 후보 {{total}}명', {
                  total: committeeTotal,
                })}
          </div>
          {visibleCommitteeGroups.map((g, gi) => (
            <div
              key={g.key}
              data-testid={`evc-wiz-committee-group-${g.key}`}
            >
              {/* 묶음 이름(labels.wizardCommitteeLead/Senior)을 줄 때만 머리를 세운다 — 이름 없이 수(«8»)만 한 줄로 떠 있었다 */}
              {L[g.labelKey] && (
              <div className="evc-wiz-committee-group-head">
                {L[g.labelKey]}
                <span className="evc-wiz-committee-group-count">{g.total}</span>
              </div>
              )}
              <div className="evc-wiz-committee-list">
                {g.items.map((c) => {
                  const idx = committee.indexOf(c.id);
                  const on = idx >= 0;
                  return (
                    <button
                      type="button"
                      key={c.id}
                      className={`evc-wiz-committee-item${on ? ' is-on' : ''}`}
                      onClick={() => toggleCommittee(c.id)}
                      data-testid="evc-wiz-committee-item"
                    >
                      {/* PW-2683 — 동그라미는 디자이너 라디오 점(timeline.css .tl-event-radio-dot) 색 */}
                      <span
                        className={`evc-member-check evc-wiz-committee-radio${on ? ' is-on' : ''}`}
                        data-testid={`evc-wiz-committee-check-${c.id}`}
                      />
                      <span className="evc-wiz-committee-text">
                        <span className="evc-wiz-committee-name">
                          <span className="evc-wiz-committee-name-text" title={c.name}>{c.name}</span>
                          <RetiringTag
                            label={c.retiringLabel}
                            testId={`evc-wiz-committee-retiring-${c.id}`}
                          />
                          {on && idx === 0 && (
                            <StatusBadge tone="accent" className="evc-wiz-committee-chair">
                              {L.wizardCommitteeChair}
                            </StatusBadge>
                          )}
                        </span>
                        <span className="evc-wiz-committee-meta">
                          {/* 종류는 묶음 머리가 말한다. 직책도 검색 대상이라 카드에 보여야
                              '왜 이 사람이 나왔나'가 설명된다 */}
                          {[c.dept, optionName('jobPosition', c.jobPosition)].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                    </button>
                  );
                })}
                {/* 남은 후보 — 목록 칸 안 맨 아래에서 잇는다(마지막 묶음에만). */}
                {gi === visibleCommitteeGroups.length - 1 && committeeListRest > 0 && !server?.loadError && (
                  <LoadMoreButton
                    className="evc-wiz-committee-more"
                    label={fill(L.wizardCommitteeMore ?? '더 보기 · {{rest}}명 남음', { rest: committeeListRest })}
                    loading={server?.loading}
                    onClick={() =>
                      server
                        ? server.onLoadMore()
                        : setCommitteeListPage({ q: committeeQuery, limit: committeeListLimit + COMMITTEE_LIST_PAGE * 2 })
                    }
                    testId="evc-wiz-committee-more"
                  />
                )}
              </div>
            </div>
          ))}
        </>
      )}
      {server?.loadError && !committeeCandidatesError && <PagedListEnd search={server} />}
      {/* PW-3691 · spec-calibration §7.6 · hr 정책 §7.A-1 «조정 방식» — ② 참여 위원 아래 라디오 둘. 시작 뒤(잠김)는 글로만. */}
      <div className="evc-wiz-calib-mode">
        <CalibAdjustmentModeField
          L={L}
          name={`calib-adjustment-mode-${card.key}`}
          testId="evc-wiz-committee-mode"
          value={card.adjustmentMode}
          readOnly={locked}
          onChange={setField('adjustmentMode')}
        />
      </div>
      </MembersCol>
    </section>
  );
}

/**
 * 위원 후보를 서버에서 받는 호스트용 카드 자리. `source` 는 카드 하나의 후보 상태를 만드는 컴포넌트다 —
 * `{ calibrationEnd, targetIds, memberIds, children(server) }` 를 받아 children 에 아래를 넘긴다.
 * { query, onQueryChange, listed, total, matched, leads, leaderIds, leadersLoading, namesLoading, ready, failed, onReload, ...PagedListEnd 의 search }
 * `source` 가 없으면 받은 명단을 화면에서 거르는 종전 카드 그대로다.
 */
function CommitteeCardSlot({ source: Source, memberIds, ...card }) {
  if (!Source) return <CommitteeCard {...card} />;
  const roster = committeeRosterOf(card.card, card.targetMembers, card.rosterPool ?? card.targetMembers);
  return (
    <Source calibrationEnd={card.calibrationEnd} targetIds={roster.map((m) => m.id)} memberIds={memberIds}>
      {(server) => (
        <CommitteeCard
          {...card}
          server={server}
          committeeCandidatesLoading={!server.ready && !server.failed}
          committeeCandidatesError={server.failed}
          onReloadCommitteeCandidates={server.onReload}
        />
      )}
    </Source>
  );
}

/** [PW-3755] 옆 평가지 칸을 두는 창 폭(기획 판단 1200px). */
const TPL_SIDE_SHEET_QUERY = '(min-width: 1200px)';
/** [PW-3755] 2단계 문구의 {종류} — 단계 이름 라벨 키. */
const TPL_PHASE_NAME_KEY = { self: 'phaseSelf', peer: 'phasePeer', upward: 'phaseUpward', leader: 'phaseLeader' };

export default function EvalCycleWizard({
  /** 창 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567) — 틀(`ModalShell`)의 `titleAside` 로 넘긴다. 안 주면 지금과 같다. */
  titleHelp,
  labels: L,
  candidates = [],
  /**
   * PW-443 — 조직 단위 목록 `[{ id, name, parentId }]`. 4 대상자 단계의 조직 트리가
   * 이걸로 선다. 안 넘기면 후보의 `department` 문자열로 1계층 트리를 만든다(폴백) —
   * 그 경우 부서 안에서 팀을 갈라 고를 수 없다.
   */
  orgUnits = [],
  // 발령 변경 이력 [{userId, field, date, before, after}] — '직무 변경'·'직급 변경일'
  // 제외 규칙의 근거. 비면 두 규칙은 아무도 잡지 않는다(조용히 0명).
  appointmentChanges = [],
  committeeCandidates = [],
  /**
   * PW-161 — 위원 후보 명단의 조회 상태. 세 상태(로딩 / 실패 / 후보 0명)가 갈리지 않으면
   * 조회가 실패해도 화면은 "후보가 없습니다" 로만 보여서, HR 이 조직에 후보가 없다고
   * 오해한다. 소비자가 안 넘기면 종전대로 동작한다(전부 optional).
   */
  committeeCandidatesLoading = false,
  committeeCandidatesError = false,
  /** 조회 실패 시 '다시 시도'. 안 넘기면 재시도 버튼을 숨긴다. */
  onReloadCommitteeCandidates,
  /**
   * PW-1686 — 구성원별 위쪽 조직장(가까운 순) `{ [userId]: string[] }`. 위가 없는 사람은 빠져 있다.
   * 위원회 카드의 「상위 조직장 자동 지정」이 쓴다. `null`(아직 없음·못 받음)이면 버튼을 숨긴다 —
   * 위원회 만들기 창도 이 정보가 없으면 버튼을 그리지 않는다.
   */
  committeeLeaderChains = null,
  /** 위원 후보를 50명씩 서버에서 받을 때 — CommitteeCardSlot 의 `source`. 주면 `committeeCandidates` 는 지금까지 받은 사람이다(이름 찾기). */
  committeeSource = null,
  /**
   * PW-980 — 대상자 후보(`candidates`) 조회 실패. 안 넘기면 실패가 「후보 0명」과 똑같이
   * 보여서, 관리자가 대상자 단계가 빈 것을 「대상이 없다」로 읽는다. 대상이 0명이면
   * 「다음」·저장은 원래대로 막힌다.
   */
  candidatesError = false,
  /**
   * PW-1945 — 지금 팀(주 소속 조직 단위의 재직자 · 본인 포함)이 3명 미만인 구성원 id. 서버가 센다
   * (spec-eval-cycle §4.1.1-K K-3). 6단계가 고른 대상자와 겹쳐 「N명은 동료 리뷰를 받지 않습니다」를
   * 띄운다(HR 정책 §5.1-C). `null`·안 넘김이면 아직 없다 — 줄을 그리지 않는다(불러오는 중).
   */
  smallTeamMemberIds = null,
  /** PW-1945 — 위 명단을 못 받았다. 「0명」으로 대신하지 않고 「확인하지 못했습니다 · 다시 시도」를 남긴다. */
  smallTeamMemberIdsError = false,
  /**
   * PW-1945 — 명단을 다시 센다. 6단계에 들어설 때마다 부르고(오픈 전 미리 보기라 열 때마다 다시 센다 ·
   * HR 정책 §5.1-C 엣지 ②), 실패 줄의 「다시 시도」도 이것이다.
   */
  onReloadSmallTeams,
  /** pivit-work PW-4419 — 상향 리뷰 대상이 없는 구성원. `({ memberIds, excludedMemberIds }) => Promise<{ id, name }[]>`. 안 넘기면 줄이 없다. */
  onLoadUpwardMissing,
  /** pivit-work PW-4414 — 가입 여부를 다시 읽는다. 4단계에 들어설 때마다(그 사이 가입한 사람의 표시가 사라지게)와 실패 줄의 [다시 시도]. */
  onReloadUnjoined,
  /** pivit-work PW-4414 — 처음 답을 기다리는 중 / 못 읽었다. 명단 자리에만 쓴다 — 초안 저장 · 닫기 · [다음]은 기다리지 않는다. */
  unjoinedLoading = false,
  unjoinedError = false,
  /**
   * PW-1459 §5.5.2 — 필터 값 목록은 조직 설정(필드 옵션)에서 읽는다. 축 키별 값 배열.
   * `fieldOptions` 는 지금 고를 수 있는 값(설정 순서), `fieldOptionsAll` 은 비활성까지 포함한 전부.
   * 안 넘기면 종전대로 후보가 가진 값에서 뽑는다.
   */
  /** PW-1459 §5.5.5 — 대상자 단계 로딩·조직 조회 실패. */
  candidatesLoading = false,
  orgUnitsLoading = false,
  orgUnitsError = false,
  onReloadOrgUnits,
  /**
   * pivit-work PW-3945 — 법인이 여럿인 회사의 법인 목록 `{ list: [{ id, name, shortName, color }], unitEntity }`.
   * 법인이 하나면 `null`. 후보의 `legalEntity` 는 그 사람의 주 법인이다.
   */
  legalEntities = null,
  legalEntitiesLoading = false,
  legalEntitiesError = false,
  onReloadLegalEntities,
  /**
   * PW-1459 §5.9 — 「이전 설정에서 시작하기」의 완료·회수 사이클 `[{ id, name, endDate }]` 과
   * 그 설정 읽기(프리셋과 같은 칸 + `sourceCycleName`). 실패는 던진다(창 안에 적는다).
   */
  pastCycles = [],
  /**
   * PW-1845 · 정책 §12 — 이 조직의 사이클 `[{ id, name }]`. 1단계 이름이 이 중 하나(자기 자신 제외)와
   * 같으면 이름 칸 아래에 「동일한 이름…」을 적고 「다음」을 막는다. 서버도 만들기·오픈에서 막는다.
   */
  existingCycles = [],
  /** [PW-1591 J-2] 이 워크스페이스에서 가장 최근에 오픈한 사이클 `{ name, startDate, endDate }` — 기간 기본값의 근거. `name` 은 기본값을 비운 이유 줄(PW-2135)에 쓴다. */
  previousCycle = null,
  onLoadPastCycle,
  /** PW-1459 §5.10.2 — 직급이 하나도 없을 때 「어드민 직급 설정」으로 가는 길. */
  onGoToJobLevelSettings,
  fieldOptions = null,
  fieldOptionsAll = null,
  /**
   * 선택지 이름표 `{ 칸 키: { 저장값: 이름 } }`(예 `{ jobLevel: { 책임: 'Staff' } }`). 회사가 [직급]·[직책] 탭에서
   * 이름만 바꾸면 사람의 저장값은 그대로다(조직 설정 정책 §4-4 · E9). 고르기·저장·정렬·비교는 저장값으로 하고
   * 보이는 글자와 검색에만 이름을 쓴다. 없으면 저장값을 그대로 보인다.
   */
  valueLabels = null,
  /** PW-1459 — 직렬 → 속한 직군 목록(직군 › 직렬 병기와 직군별 좁히기). */
  jobLadderFamilies = null,
  /** 대상자 후보 '다시 시도'. 안 넘기면 재시도 버튼을 숨긴다. */
  onReloadCandidates,
  /**
   * PW-980 — 발령 이력(`appointmentChanges`) 조회 실패. 비어 있으면 「직무 변경」·
   * 「직급 변경일」 제외 규칙이 아무도 빼지 않는데, 실패와 「이력 없음」이 같아 보이면
   * 뺐어야 할 사람이 대상자에 남는다는 것을 알 길이 없다.
   */
  appointmentChangesError = false,
  /** 발령 이력 '다시 시도'. 안 넘기면 재시도 버튼을 숨긴다. */
  onReloadAppointmentChanges,
  /**
   * PW-1049 — 서버가 판정한 제외 조건 결과 `[{ memberId, exclusionType, referenceDate?,
   * referenceDateDirection?, exclFieldLabel?, exclFieldValue? }]`. **넘기면 이 화면은 조건을
   * 판정하지 않고 이 값을 그대로 쓴다** — 누구를 뺄지는 서버 한 곳이 정한다. 소비자는
   * `onExclusionRulesChange` 로 조건·기간이 바뀔 때마다 다시 물어 새 값을 넘긴다.
   * 안 넘기면(undefined) 종전대로 화면이 `candidates`·`appointmentChanges` 로 판정한다.
   */
  ruleExclusions,
  /** PW-1049 — 제외 조건 판정을 서버에서 받지 못했다. 못 받은 것을 「해당 없음」으로 보이지 않는다. */
  ruleExclusionsError = false,
  /** 제외 조건 판정 '다시 시도'. 안 넘기면 재시도 버튼을 숨긴다. */
  onReloadRuleExclusions,
  /**
   * PW-1049 — 제외 조건 한 벌이나 평가 기간이 바뀔 때 `({ rules, startDate, endDate })` 로
   * 알린다. 처음 열릴 때도 한 번 부른다. 참조가 안정된 함수를 넘긴다(바뀌면 다시 부른다).
   */
  onExclusionRulesChange,
  onCancel,
  onSubmit,
  /**
   * PW-1459 §5.1 — 새로 만드는 위자드의 6단계는 「평가 오픈하기」다. 이 콜백이 있으면
   * 6단계 버튼이 입력값을 넘기고, 소비 측이 오픈 확인 창을 거쳐 만들기·오픈을 잇는다.
   * 없으면(관리 모드·옛 소비 측) 종전대로 `onSubmit` 으로 저장만 한다.
   */
  onSubmitOpen,
  /** PW-1459 §5.1-A-6 — 충돌 창 「상대 내용 불러오기」. 같은 초안의 최신 저장본으로 다시 연다. */
  onLoadLatestDraft,
  // TC-028 사이클 설정 프리셋(불러오기/저장)
  presets = [],
  onSavePreset,
  onLoadPreset,
  /**
   * PW-789 — 저장한 프리셋을 지운다. (presetId) => Promise. 실패는 «던진다» —
   * 받은 자리에서 「지우지 못했습니다」를 적고 목록에서 빼지 않는다. 성공하면
   * 목록(`presets`)을 새로 내려주는 것은 소비처 몫이다. 안 넘기면 삭제 버튼이 없다.
   */
  onDeletePreset,
  /**
   * PW-1461 · 정책 §4.1-A — 목록 머리 「저장된 템플릿 불러오기」로 열었을 때 불러오기 목록을
   * 연 채로 시작한다. 관리 모드이거나 불러올 길(`onLoadPreset`·`onLoadPastCycle`)이 없으면 무시한다.
   */
  initialPresetDialogOpen = false,
  /**
   * 관리(수정) 모드 — 기존 사이클을 넘기면 그 값으로 프리필하고 마지막 버튼이
   * '변경사항 저장'이 된다 (정책 §4.3 "관리 → 해당 사이클 위자드 진입(관리 모드)").
   * 넘기지 않으면 종전대로 신규 생성 모드.
   */
  cycle = null,
  /**
   * PW-1989 — 「이어서 작성」으로 연 초안의 사이클 id. 초안은 목록에 같은 이름으로 들어 있어,
   * 이 값이 없으면 1단계 같은 이름 판정이 초안 자신을 «이미 있는 사이클»로 잡는다.
   */
  draftCycleId = null,
  /** 관리 모드 대상자 프리필용 현재 참여자 [{ memberId }]. */
  participants = [],
  /**
   * PW-700 — 관리 모드에서 이 사이클에 **실제로 남아 있는 제외 기록**
   * (`[{ memberId, exclusionType, referenceDate?, referenceDateDirection?, exclFieldValue? }]`).
   *
   * 넘기면, 제외 조건을 사이클에 저장된 값에서 **건드리지 않은 동안** 규칙 제외를 지금
   * 인사 정보로 다시 판정하지 않고 이 기록대로 보인다. 오픈 뒤 인사 정보가 바뀐 사람
   * (예: 오픈 뒤 휴직)을 아무것도 안 바꾼 저장이 조용히 빼거나 넣지 않게 하려는 것이다.
   * 조건을 바꾸면 그때부터 지금 인사 정보로 다시 판정한다. 수동 제외(`manual`)는 보지 않는다.
   * 안 넘기면(`null`) 종전대로 늘 다시 판정한다.
   */
  recordedExclusions = null,
  /**
   * PW-122 — **조직 평가 템플릿 라이브러리**. 배열을 넘기면 2단계의 저장된 템플릿 목록이
   * 이 값(서버 자산)이 되고, 「템플릿 저장」이 `onSaveTemplate` 으로 즉시 서버에 등재된다.
   *
   * 넘기지 않으면(`null`) 종전대로 **마법사 세션 로컬**로 동작한다 — 마법사를 닫으면
   * 사라지고 다른 사이클에서 불러올 수 없다. 그게 정확히 PW-122 의 증상이었다.
   * 시각은 어느 쪽이든 같다.
   */
  libraryTemplates = null,
  /**
   * PW-1654 — 이 사이클의 `templateMap` 이 가리키는 템플릿 이름표 `[{ id, name, revision, status }]`.
   * 오픈한 사이클은 사이클 전용 사본을, 초안은 보관된 원본을 가리킬 수 있어 라이브러리 목록에 없다.
   * 라이브러리에서 못 찾은 id 의 **이름 표기**에만 쓴다 — 선택지·항목 불러오기에는 안 쓴다(항목이 없다).
   */
  cycleTemplates = null,
  /** 저장 요청. 저장된 템플릿을 돌려주면 성공, falsy 면 실패로 보고 입력을 유지한다. */
  onSaveTemplate,
  /**
   * [PW-1540] 라이브러리 템플릿 `(id, 템플릿)` 의 항목을 바꿔 저장한다 — 같은 양식을 쓰는 다른 리뷰 종류에 함께 반영할 때.
   * 저장된 템플릿을 돌려주면 성공, falsy 면 그 종류는 그대로 둔다. 라이브러리 모드에서 안 넘기면 묻지 않는다.
   * 앱이 이미 알린 거절(이용 정지 등 · `notified: true`)은 던진다 — 그 종류는 «못 바꾼 항목»에 세지 않는다(pivit-work PW-2907).
   */
  onUpdateTemplateItems,
  /**
   * PW-434 — 라이브러리 «조회 상태». `libraryTemplates` 만으로는 「저장된 게 없다」와
   * 「못 불러왔다」가 화면에서 똑같아진다. 둘은 다른 사실이고, 전자로 보이면 설계자가
   * **이미 있는 템플릿을 처음부터 다시 만든다** (policy §5.10.1 「상단 시작 블록 로딩·조회 실패」).
   * 안 넘기면 종전대로 'ready' 다.
   */
  libraryStatus = 'ready',
  /** 조회 실패 시 「다시 시도」. 안 넘기면 재시도 버튼을 숨긴다. */
  onReloadLibraryTemplates,
  /**
   * PW-441 §5.10-D — 「라이브러리 열기 →」. 2단계 확정 블록 머리에서 조직 템플릿 화면
   * (`/eval/admin/templates`)을 새 탭으로 연다. design-page 는 라우터를 모르므로 이동은
   * 소비 측이 맡는다. 안 넘기면 링크를 숨긴다 — 사이클 밖에도 만드는 자리가 있다는
   * 사실을 «보여 주는» 것이 이 링크의 목적이라, 갈 수 없으면 없는 편이 낫다.
   */
  onOpenTemplateLibrary,
  /**
   * PW-441 — 「확정하러 가기」로 열 때의 도착 지점 `{ step, tplType }`.
   * 오픈이 미확정으로 막히면 그 유형을 고치러 보내야 하는데, 단계만 옮기고 유형을
   * 안 맞추면 도착해서 또 찾아야 한다 (policy §5.2.4 엣지 4).
   * 초안 이어쓰기(`draftStep`)가 있으면 그쪽이 우선이다 — 사용자가 쓰던 자리가 먼저다.
   */
  landing = null,
  /**
   * @deprecated PW-434 — 마법사는 더 이상 템플릿을 지우지 않는다. 조직 자산을 사이클 작업
   * 도중에 지우는 사고를 막기 위해 삭제·보관은 「평가 템플릿」 화면에서만 한다
   * (policy §5.10.1 「위자드에서는 삭제하지 않는다」, 2026-08-16). 기존 소비자가 그대로
   * 넘겨도 깨지지 않게 prop 만 남긴다.
   */
  onDeleteTemplate,
  /** 저장 실패 사유(이름 중복 등). 부모가 서버 문구를 그대로 넘긴다. */
  templateSaveError = null,
  /**
   * PW-440 — 초안 저장. `({ draftState, draftStep, name }) => Promise<{ savedAt } | null>`.
   *
   * 넘기지 않으면 종전대로 동작한다 — 저장도 이탈 확인도 없다. 넘기면 `다음 →`·
   * `← 이전` 마다 자동 저장이 붙고 푸터에 `임시저장` 버튼이 생긴다.
   *
   * 관리(수정) 모드에서는 **무시한다.** 그 화면의 변경은 즉시 반영이라 초안 개념이
   * 성립하지 않고, 버튼을 남기면 오픈된 사이클을 초안으로 되돌리는 것처럼 읽힌다.
   */
  onSaveDraft,
  /** PW-440 — 이어쓰기로 열 때 복원할 초안. `collectDraft()` 가 만든 그 모양 그대로. */
  draftState = null,
  /** PW-440 — 저장돼 있던 단계(0-based). 1단계로 되돌리면 「처음부터 다시」가 재현된다. */
  draftStep = 0,
  /** PW-440 — 마지막 저장 시각(ISO). 배너·푸터 표기와 낙관적 잠금 키에 쓴다. */
  draftSavedAt: draftSavedAtProp = null,
  /** PW-440 — 마지막으로 저장한 사람 이름. 표시용. */
  draftSavedByName = null,
  /**
   * PW-435 ⑥ — **단계별 저장 문구**(조직 자산). `[{ id, phaseId, name, subject, body,
   * usageCount, savedAt }]`.
   *
   * 소유는 **화면 컨테이너**다. 위자드 로컬 `useState` 로 두면 사이클이 닫힐 때 사라져
   * 「회사가 원하는 형태로 저장된 걸 계속 쓴다」는 요구를 만족시키지 못한다
   * (PW-122 에서 `savedTemplates` 를 그렇게 뒀던 전례를 되풀이하지 않는다).
   * 안 넘기면 저장 문구 목록이 비어 있는 상태로 동작한다.
   */
  savedMessages = [],
  /**
   * PW-435 ⑥ — 저장 문구 «조회 상태»(`'loading' | 'ready' | 'error'`).
   *
   * 🔴 `savedMessages` 만으로는 **「저장된 게 없다」와 「못 불러왔다」가 화면에서
   * 똑같아진다.** 둘은 다른 사실이고, 전자로 보이면 설계자가 **이미 저장해 둔 문구를
   * 처음부터 다시 쓴다** — PW-122·PW-434 가 템플릿 라이브러리에서 겪은 그 자리다
   * (policy §5.10.1). 안 넘기면 종전대로 'ready' 다.
   */
  savedMessagesStatus = 'ready',
  /**
   * PW-975 — 관리자 알림 설정에서 «미완료 평가 리마인더»가 꺼져 회사 전체 리마인더가 멈춰
   * 있다. 켜면 단계별 리마인더 칸 위에 `L.reminderOrgOff` 안내를 띄운다. 사이클의 리마인더
   * 설정은 그대로 두고 보여 주기만 한다 — 관리자가 다시 켜면 이 설정대로 나간다.
   */
  remindersOffOrgWide = false,
  /**
   * PW-2089 · 정책 §5.2.1-F — 회사 리마인더 기본값 `{ channelsFar[], channelsNear[], targets{self,leader,hr} }`.
   * 안 넘기면(불러오는 중 포함) 종전 기본 프리셋 값이다. 따르는 축은 이 값으로 그리고 저장한다.
   */
  reminderCompanyDefaults,
  /** PW-2089 — 회사 기본값을 불러오지 못했다. 딱지 옆에 `L.reminderInheritLoadFailed` 를 띄운다(저장은 막지 않는다). */
  reminderCompanyDefaultsFailed = false,
  /** PW-2089 — 리마인더를 «이 사이클만»으로 바꾼 사람 id → 이름. 없는 id 는 `L.reminderInheritNoChanger`. */
  reminderChangers,
  /**
   * PW-2079 · 정책 §5.2.1-G — 오픈한 사이클의 리마인더 줄마다 붙는 발송 상태 칩.
   * `(phaseId, reminder, scheduleSlot) => { label, tone, title? } | null`.
   * `tone` 은 `.evc-status-badge` 의 `tone-*` 하나(neutral·info·success·warn·error). `null` 이면
   * 칩 자리를 비운다(불러오는 중 · 초안). 판정·문구는 부르는 쪽이 한다 — 이 부품은 그리기만 한다.
   */
  reminderStatusOf,
  /**
   * PW-2079 — 줄의 `L.reminderDispatchLink` 를 누르면 `(phaseId)` 로 부른다(진행 현황의 그 단계
   * 발송 기록을 펼친 채로 연다). 안 넘기면 링크를 숨긴다 — 위자드(초안)에는 없다.
   */
  onOpenReminderDispatches,
  /** 조회 실패 시 「다시 시도」. 안 넘기면 재시도 버튼을 숨긴다. */
  onReloadSavedMessages,
  /**
   * PW-435 ⑥ — 저장 요청. `({ phaseId, name, subject, body }) => Promise<saved | null>`.
   * 안 넘기면 [이 문구 저장] 버튼을 숨긴다.
   */
  onSaveMessage,
  /**
   * PW-435 ⑥ — AI 문구 다듬기. `({ phaseId, subject, body }) => Promise<{subject, body}|{notice}|null>`.
   * PW-1848 — `{ notice: ReactNode }` 를 돌려주면 실패가 아니라 그 안내를 버튼 아래에 띄운다
   * (체험 AI 소진 때 앱이 결제 안내를 넣는다 · hr.policy §9.4).
   *
   * design-page 는 네트워크를 모른다 — 호출은 소비 측이 넘긴다. 안 넘기면 버튼을 숨긴다.
   * 🔴 **실패가 위자드를 넘어뜨리면 안 된다** — 작성 중이던 문구가 통째로 날아간다.
   * 실패는 인라인 안내로만 알린다.
   */
  onPolishMessage,
  /**
   * PW-1841 — 1단계 «AI 로 초안 만들기». design-page 는 네트워크를 모른다 — 셋 다 소비 측이 넘긴다.
   * `onAiSetupDraft` 를 안 넘기면 버튼을 숨긴다(관리 모드에서도 숨긴다 — 불러오기와 같다).
   *
   * - `onAiSetupContext()` → `Promise<{ industryLabel: string | null, headcount: number }>` — 묻는 창 위
   *   «업종 ○○ · 구성원 N명». 못 읽으면 reject(창 안에 안내, 만들기는 막지 않는다).
   * - `onAiSetupDraft({ purpose, companyNote, leaderRoundsMax })` →
   *   `Promise<{ reviewTypes, leaderRounds, templates: [{ reviewType, name, items, grades }] } | { notice } | null>`.
   *   `null` = 실패(창 안 문구), `{ notice }` = 체험 AI 소진 안내(그대로 띄운다).
   * - `onOpenCompanySettings()` — 업종을 바꾸러 회사 설정으로. 안 넘기면(어드민이 아님) 안내 문구만 보인다.
   */
  onAiSetupContext,
  onAiSetupDraft,
  onOpenCompanySettings,
  /**
   * PW-626 — 「나에게 테스트 발송」. 지금 작성 중인 문구를 **누른 사람 자신에게만** 한 통.
   * `({ phaseId, phaseName, cycleName, schedule, reminder }) => Promise<{ lines } | null>`
   *
   * `lines` 는 채널마다 한 줄 — `{ channel: 'email' | 'slack', ok: boolean, text }`.
   * 「왜 못 보냈는지」의 문장은 소비 측이 짓는다(서버의 이유 코드를 사람 말로 바꾸는 일은
   * 번역과 한 몸이다). design-page 는 그 줄을 그 자리에 그대로 그린다.
   *
   * 🔴 **실패는 `null` 로 돌려준다** — 던져서 전역 오류 화면으로 튕기면 작성 중이던 문구가
   * 통째로 날아간다. 안 넘기면 버튼을 숨긴다. 앱이 이미 알린 거절(이용 정지 등)만 던진다 — 결과 줄을 그리지 않는다(pivit-work PW-2907).
   */
  onTestSendMessage,
  /**
   * PW-529 — 리마인더 「당사자」를 «끌» 때 한 번 묻는 확인. `() => Promise<boolean>`.
   *
   * 🔴 **브라우저 기본 확인 창을 쓰지 않는 이유가 있다.** 사용자가 「이 사이트가 추가
   * 대화상자를 표시하지 못하게 함」을 한 번 체크하면, 그 뒤로 기본 확인 창은 아무것도
   * 띄우지 않고 즉시 거짓을 반환한다 — 칩이 그냥 «안 눌리는» 것으로 보이고 에러도
   * 로그도 남지 않는다. 그래서 확인 수단은 소비 측이 넘긴다(pivit-work 은 공용 확인
   * 모달을 쓴다). 안 넘기면 design-page 단독 데모에서만 기본 확인 창으로 떨어진다.
   */
  onConfirmSelfOff,
  /**
   * PW-530 ④ — 조직의 슬랙 공개 채널 목록. `['#a', ...]` 또는 `[{ name: 'a' }, ...]`.
   *
   * design-page 는 네트워크를 모른다 — 소비 측이 `GET /integrations/slack/channels` 로
   * 읽어 넘긴다. 안 넘기면 데모 목록(`SLACK_CHANNELS`)으로 동작한다.
   */
  slackChannels,
  /** 채널 목록 «조회 상태»(`'loading' | 'ready' | 'error'`). 안 넘기면 'ready'. */
  slackChannelsStatus = 'ready',
  /**
   * PW-534 ㉮ — **한 단계만 인라인으로 그린다** (정책 §4.6).
   *
   * 사이클 관리 화면의 탭 ③④⑤(단계별 일정 · 대상자 · 캘리브레이션 위원회)는 위자드
   * 2~4단계와 «같은 입력»이다. 그 입력을 두 벌로 만들면 규칙이 두 곳에 생겨 반드시
   * 한쪽이 뒤처진다 — 그래서 같은 컴포넌트를 단계 하나만 열어 쓴다.
   *
   * 숫자를 넘기면 그 단계 하나만 그린다. 이때:
   *   · 모달 오버레이·포털을 쓰지 않는다 — 이미 열려 있는 화면 «안»의 한 칸이다
   *   · 단계 표(StepBar)·이전/다음·초안 저장이 사라진다 — 갈 곳이 한 곳뿐이다
   *   · 푸터에 저장 버튼 하나만 남는다
   *
   * ⛔ 넘기지 않으면(`null`) 종전 그대로다. 기존 경로의 시각은 바뀌지 않는다.
   */
  singleStep = null,
  /**
   * 평가 시안(design-agent `screens/eval/cycle-wizard-step{1..6}.html` · PLAN §3-D «위자드 공통 틀»)은 위자드를
   * 창이 아니라 «화면»으로 그린다 — 앱 틀 안에 «← 제목» 줄 · 단계 표 · 본문 · 아래 버튼 줄.
   * `'page'` 면 창 틀(ModalShell) 없이 그 모양으로 그린다. ⛔ 안 넘기면(`'modal'`) 종전 그대로다.
   */
  presentation = 'modal',
  /**
   * 처음 채워 둘 값 — 초안(`draftState`)과 같은 모양이지만 «이어쓰기»가 아니다(배너·제목 꼬리 없음).
   * 이어쓰기 값이 있으면 그것이 먼저다. 관리 모드에서는 읽지 않는다. ⛔ 안 넘기면 종전 그대로(빈 값·기본값)다.
   */
  initialValues = null,
  /**
   * 단계가 바뀔 때 `(stepIndex) => void`. 화면으로 띄울 때 주소(단계별 화면 id)를 함께 옮기려는 소비 측이 쓴다.
   * 안 넘기면 종전 그대로다.
   */
  onStepChange,
  /** 인라인일 때 저장 버튼에 쓸 문구 키(없으면 `saveChanges`). */
  singleStepSaveLabel = null,
  /**
   * PW-3484 — 관리 모드(`cycle` 을 받은 위자드)에서 «연 순간 이후 고친 값이 있나»가 바뀔 때마다 부른다.
   * 사이클 관리 탭은 이 값으로 위쪽 탭·왼쪽 메뉴 이동 전에 묻는다. 닫힐 때 `false` 를 한 번 보낸다.
   * 넘기지 않으면 종전 그대로다 — 시각은 바뀌지 않는다.
   */
  onDirtyChange,
  /**
   * PW-3484 — 이 값이 바뀌면 «고친 값» 기준을 지금 값으로 다시 잡는다. 저장이 끝난 것은 소비 측만 안다
   * (사유 창을 닫으면 `onSubmit` 이 저장 없이 끝난다) — 저장에 성공할 때마다 소비 측이 올린다.
   */
  dirtyBaselineKey = 0,
  /**
   * PW-800 — 단계별 일정의 켜기·끄기 단추를 **전부** 잠근다(정책 §4.5 「범위 제외」).
   * 오픈된 사이클의 관리 탭이 쓴다 — 오픈 뒤에는 단계 구성을 바꾸지 않는다. 날짜·리마인더는
   * 그대로 고칠 수 있다. 모양은 필수 단계의 잠금(`is-locked`)을 그대로 쓴다.
   *
   * ⛔ 넘기지 않으면(`false`) 종전 그대로다.
   */
  phaseTogglesLocked = false,
  /** 잠근 단추 위에 띄울 이유(필수 단계는 제 이유가 먼저다). */
  phaseTogglesLockedHint = null,
  /**
   * PW-1461 — 단계별 일정의 리뷰 순서(카드 끌기)를 잠근다(정책 §5.2.2 「사이클 오픈 후 순서 변경
   * 시도 → 변경 불가」). 끌어 보면 순서는 그대로이고 `phaseOrderLockedHint` 를 그 자리에 띄운다.
   * ⛔ 넘기지 않으면(`false`) 종전 그대로다.
   */
  phaseOrderLocked = false,
  phaseOrderLockedHint = null,
  /**
   * pivit-work PW-3583 — 단계별 일정의 리마인더를 보기만 한다(회사 대표 «보기»). 참이면 리마인더 [+ 추가] ·
   * [수정] · 삭제(×) · 기본값으로 되돌리기 버튼을 그리지 않는다(«리마인더 없음» 줄은 글만 남는다).
   * ⛔ 넘기지 않으면(`false`) 종전 그대로다.
   */
  remindersReadOnly = false,
  /**
   * PW-1461 — 「저장하면 평가지가 잠깁니다」 판정(일정 수정 창과 같은 소품). `(start) => boolean`.
   * 오픈한 사이클의 단계별 일정 탭에서, 연 순간엔 시작 전이던 단계가 고친 날짜로 시작되게 되면
   * 그 줄에 경고를 띄운다(정책 §5.10.3). 안 넘기면 날짜로 본다.
   */
  isScheduleStartReached,
  /**
   * PW-1988 — 「이 단계는 끝났다」 판정(일정 수정 창과 같은 소품). `(end) => boolean`.
   * 오픈한 사이클의 단계별 일정 탭에서, 연 순간의 종료 시각이 지난 단계는 날짜·시각 칸을 잠그고
   * `L.schedulePhaseDoneLocked` 를 띄운다 — 서버가 그 저장을 거절하기 때문이다. 안 넘기면 날짜로 본다.
   */
  isScheduleEndReached,
  /**
   * [PW-4110 · 정책 §4.1-C «PW-4110» · §4.5] 끝난 단계의 종료를 지금 이후로 늘릴 수 있게 한다(시작은 그대로 잠금).
   * 안 넘기면 종전대로 끝난 단계 칸을 모두 잠근다.
   */
  pastPhaseEndExtendable = false,
  pastEndRejected = null,
  /**
   * PW-2078 — 오픈한 사이클에서 «이미 시작했거나 끝난» 단계 id 목록(정책 §5.2.1-A «고정 단계»).
   * 판정은 소비 측이 서버와 같은 기준(시작 시각 도래 · 사이클이 그 단계 이상 진행)으로 해서 넘긴다.
   * 이 단계들은 일정 시작일 변경 · 「전체 다시 배치」 · 일괄 배치 어디에서도 날짜가 바뀌지 않고,
   * 자리도 차지하지 않는다 — 나머지 단계는 마지막 고정 단계 종료 다음 날부터 이어 놓는다.
   * 마감은 손으로 고칠 수 있다. 안 넘기면 끝난 단계(PW-1988)만 고정이다.
   */
  fixedPhaseIds = null,
  /**
   * PW-2077 · 정책 §4.5 — 단계별 일정 탭 저장 확인 창에서 진행 중 단계의 종료를 당길 때 적을 단계별
   * 미제출 수. `() => Promise<{ [단계 id]: { count, unit: 'people'|'cases' } }>`(진행 현황과 같은 집계).
   */
  onLoadSchedulePending,
  /**
   * PW-822 — 관리 모드에서 위원회 단계를 «이미 있는 위원회»로 채운다.
   * `{ committee: [userId…](첫 사람 = 위원장), name, depts, levels, jobLevels, added, excluded }`.
   * `levels` 는 옛 위원회의 직책 조건, `jobLevels` 는 직급 조건이다(PW-1687).
   *
   * 초안 복원(`draftState`)과 같은 자리 — 상태 초기값에서만 읽는다. 이펙트로 뒤늦게
   * 덮으면 사용자가 이미 고친 값을 되돌린다. 값이 늦게 오면 소비 측이 `key` 로 새로 띄운다.
   *
   * 넘기면 「지금 캘리브레이션 위원회 구성」 체크가 켜진 채 잠긴다 — 이미 있는 위원회를
   * 이 체크로 없앨 수는 없다(없애는 저장 경로가 없다). ⛔ 안 넘기면 종전 그대로다.
   */
  committeeInitial = null,
  /**
   * PW-822 — 위원회 단계를 **읽기 전용**으로 그린다(정책 §4.6.2 ⑤ — 캘리브레이션이
   * 시작되면 위원회 구성을 고치지 않는다). 값은 그대로 보이고 입력·저장만 막힌다.
   * ⛔ 넘기지 않으면(`false`) 종전 그대로다.
   */
  committeeLocked = false,
  /**
   * PW-2323 — 4 대상자에서 대상자를 «늘리는» 조작을 막는다(정책 §5.3.6 «되돌리기» 행 — 캘리브레이션이
   * 시작되면 되돌리기는 «추가»라 못 한다. 서버도 거절한다). 제외를 되돌리는 버튼 셋(←·모두 되돌리기·
   * 일괄 제외 뒤 되돌리기)과 조직 체크는 «저장된 대상자(participants) 밖의 사람»이 늘어날 때만 막는다 —
   * 이 화면에서 방금 뺀 것은 저장 전에 되돌린다. 제외 조건은 통째로 잠근다: 조건을 바꾸면 저장된 제외
   * 기록 대신 지금 판정으로 다시 거르므로 켜는 쪽도 사람을 늘릴 수 있다.
   * 줄이는 쪽(한 명·그룹·모두 제외, 체크된 조직 풀기)은 그대로 된다. 이유는 앱의 잠금 안내 자리에 적힌다.
   * ⛔ 안 넘기면 종전 그대로다.
   */
  targetAddLocked = false,
  /** 잠근 위원회 단계 머리에 띄울 이유. */
  committeeLockedHint = null,
  /**
   * PW-822 — 위원회 단계를 «여기서는 못 고친다» 안내로 바꿔 그린다.
   * `{ title, body, actionLabel, onAction }`. 한 사이클에 위원회가 둘 이상이면 이 단계의
   * 입력(위원회 하나짜리)으로는 담을 수 없어, 고칠 수 있는 화면으로 보낸다. 모양은
   * 캘리브레이션을 끈 사이클의 안내(`evc-wiz-skipped`)를 그대로 쓰고 저장이 잠긴다.
   * ⛔ 안 넘기면 종전 그대로다.
   */
  committeeElsewhere = null,
  /**
   * PW-1228 — 평가 템플릿 단계의 두 설정을 숨긴다. 둘 다 저장만 되고 평가에 반영되지
   * 않아(직급별 버전 · 상대 비율 적용 범위), 기획이 동작을 정할 때까지(PW-1368) 고르는
   * 자리를 내리는 스위치다. 숨겨도 이미 저장된 값은 그대로 보낸다 — 지우지 않는다.
   * ⛔ 안 넘기면 종전 그대로다.
   */
  hideRoleVersions = false,
  hideRatioScope = false,
  /**
   * PW-1594 §5.13.1 — 1단계 `하향 차수` 의 최댓값 M(재직 구성원 보고선 체인 길이의 최댓값 · D-1).
   * 소비 측이 `GET /eval-cycles/leader-rounds/max` 로 읽어 넘긴다. 상태는 `'loading' | 'ready' | 'error'`.
   * 로딩·실패 동안 선택지는 `1차` 하나이고 진행은 막지 않는다. ⛔ 안 넘기면(`null`) 1차만 고를 수 있다.
   */
  leaderRoundsMax = null,
  leaderRoundsMaxStatus = 'ready',
  /** 최댓값 조회 실패 시 「다시 시도」. 안 넘기면 버튼을 숨긴다. */
  onReloadLeaderRoundsMax,
  /**
   * PW-1594 §5.13.4 — 하향 평가자 추천. `({ evaluateeIds, rounds, cells }) => Promise<{ cells }>`.
   * 4단계 진입·대상 명단 변경·차수 변경 때 부른다. 실패는 «던진다»(표 위에 다시 시도를 띄운다).
   * HR 이 고친 칸(`origin: 'adjusted'`)은 서버도 위자드도 덮지 않는다. 안 넘기면 섹션의 칸이 비어 보인다.
   */
  onRecommendLeaderAssignments,
  /**
   * PW-1594 §5.13.4 — 하향 평가자 확정. `({ cycleId?, cells, baseSavedAt }) => Promise<{ confirmedAt,
   * confirmedBy, cells }>`. 실패는 던진다 — `err.status === 409` 면 다른 담당자가 먼저 고친 것이다.
   * `cycleId` 는 위자드가 아는 사이클(관리 모드의 사이클 · 방금 저장한 초안)이고, 모르면 비어 있다.
   * 안 넘기면 섹션의 `확정` 이 눌리지 않는다.
   */
  onConfirmLeaderAssignments,
  /** PW-1594 — 확정 해제(확정 상태에서 칸·명단·차수가 처음 바뀔 때 한 번). `({ cycleId? }) => Promise`. */
  onUnconfirmLeaderAssignments,
  /**
   * PW-1594 — 이어쓰기로 열 때의 확정 상태 `{ confirmedAt, confirmedBy }`(서버 사이클 값). 초안에 담긴
   * 확정 상태가 있으면 그쪽이 먼저다. 관리 모드는 `cycle.leaderAssignmentConfirmedAt` 를 읽는다.
   */
  leaderConfirmInitial = null,
  /**
   * PW-2831 · 정책 §5.13.6 «위치» — 오픈 뒤(관리 모드의 연 사이클) 4단계 ④ 자리에 놓을 하향 평가자 표.
   * 진행 현황과 같은 표를 앱이 만들어 넘긴다(`EvalLeaderAssignmentLiveSection` 을 감싼 앱 블록). 하향 리뷰가
   * 있는 연 사이클에서만 «리뷰 & 조정» 아래에 그린다. 안 넘기면 지금처럼 아무것도 그리지 않는다.
   */
  openedLeaderAssignments,
  /**
   * 평가지 미리보기(`EvalSheetBody`)의 보이는 글자를 바꾸는 함수 `(kind, text) => text` — 영어 화면에서
   * PALBIT 기본 구역 · 문항 · 등급 · 템플릿 이름을 영어로(pivit-work PW-3926). 편집 칸 값 · 저장 값에는 쓰지 않는다. 안 주면 글자 그대로.
   */
  displayText = keepPeekText,
}) {
  /** 저장값 → 보이는 이름. 그리는 자리·검색에서만 쓴다(`valueLabels` 참조). */
  const optionName = (key, v) => axisValueLabel(valueLabels, key, v);
  const isManage = !!cycle;
  /** 이미 연 사이클을 사이클 관리 탭에서 고치는 중인가(초안 이어쓰기는 아니다). */
  const openedManage = isManage && !!cycle?.status && cycle.status !== 'draft';
  /** 인라인 단일 단계인가. 숫자 0 도 유효한 단계라 `!= null` 로 판정한다. */
  const isSingleStep = singleStep != null;
  /**
   * 평가 시안 «화면» 본문 모양(cycle-wizard-step{1..6}.html) — `presentation="page"` 일 때만.
   * 한 단계만 연 관리 탭(`singleStep`)도 `'page'` 를 넘기면 같은 본문 모양을 따른다(cycle-manage-sheet·schedule·targets·committee).
   * ⛔ `'modal'`(기본)이면 종전 창 본문 그대로다.
   */
  const isPage = presentation === 'page';
  /* 3단계 화면 모양 — 원본 cycle-wizard-step3.html 은 단계 표 한 장에서 줄을 고르면 그 단계 상세가 아래에 뜬다. 고른 단계 id. */
  const [schedSel, setSchedSel] = useState(null);
  /* 5단계 화면 모양 — 원본 cycle-wizard-step5.html 은 왼쪽 위원회 목록에서 고른 한 개만 오른쪽에 편다. 고른 카드 key. */
  const [committeeSel, setCommitteeSel] = useState(null);
  const initialSeq = cycle?.reviewSequence ?? null;
  /**
   * PW-440 — 초안 기능이 켜졌는가. 관리 모드에서는 항상 꺼진다(§5.1-A-1).
   *
   * `D` 는 «이어쓰기로 열렸을 때 복원할 값»이다. 상태 초기화에서만 읽고 그 뒤로는 보지
   * 않는다 — 이펙트로 뒤늦게 덮어쓰면 사용자가 이미 고친 값을 되돌리게 된다.
   */
  const draftEnabled = !!onSaveDraft && !isManage;
  const resumeState = draftEnabled && draftState ? draftState : null;
  const isDraftResume = !!resumeState;
  /* `initialValues` — 이어쓰기가 아닌 «처음 채워 둘 값»(초안과 같은 모양). 이어쓰기 줄·이어서 작성 제목은 뜨지 않는다.
     평가 시안 위자드 화면이 원본 예시 값(사이클 이름 · 기간 · 리뷰 종류 …)을 채워 보이려고 쓴다. */
  const D = resumeState ?? (!isManage && initialValues ? initialValues : null);
  /** PW-822 — 관리 모드의 위원회 프리필. 초안이 있으면 초안이 먼저다(관리 모드엔 초안이 없다). */
  const CI = !D && isManage && committeeInitial ? committeeInitial : null;

  const [stepState, setStep] = useState(() =>
    isDraftResume ? clampStep(draftStep) : clampStep(landing?.step ?? 0),
  );
  /**
   * 🔴 단일 단계에서 `step` 은 **상태가 아니라 prop 이다.**
   *
   * 상태로 두고 초기값으로만 받으면, 소비 측이 같은 자리에서 `singleStep` 만 바꿔도
   * (사이클 관리에서 탭을 옮길 때가 정확히 그렇다) React 가 같은 컴포넌트를 재사용해
   * **탭은 바뀌었는데 본문은 이전 단계 그대로**가 된다. 브라우저에서 실제로 그랬다 —
   * 위원회 탭에 대상자 내용이 떴다.
   */
  const step = isSingleStep ? clampStep(singleStep) : stepState;
  /* PW-1460 — 캘리브레이션 카드 목록. 카드마다 members[0] = 위원장. */
  const [committees, setCommittees] = useState(() => initialCommitteeCards(D, CI));
  const [committeeDupOpen, setCommitteeDupOpen] = useState(false);
  const [name, setName] = useState(() => D?.name ?? cycle?.name ?? '');
  // 1단계 기간 경고 문구의 id — 두 날짜 칸이 이 문구를 «왜 틀렸나»로 가리킨다 (PW-1012).
  const dateErrorId = `evc-wiz-date-error-${useId().replace(/:/g, '')}`;
  // 1단계 «평가 대상 기간» 이름표와 칸을 잇는다 (PW-3897)
  const periodFieldId = useId();
  const tplSaveHintId = `${dateErrorId}-tpl`;
  // [PW-1591 J-2] 초안·관리 진입이 아닌 «새» 사이클일 때만 직전 사이클에 이어 붙인다.
  // [PW-2135 J-2a · 정책 §5.1-B] 그렇게 계산한 시작일이 오늘보다 뒤면(직전 사이클의 대상 기간이
  //   아직 안 끝났다) 채우지 않는다 — 빈칸 + 이유 한 줄(`heldBack`).
  const [periodDefault] = useState(() => {
    if (D || cycle) return { start: '', end: '' };
    const p = defaultPeriodAfter(previousCycle);
    if (!p.start || p.start <= dateToIso(new Date())) return p;
    return {
      start: '',
      end: '',
      heldBack: { name: previousCycle?.name ?? '', end: datePart(previousCycle?.endDate ?? '') },
    };
  });
  const [startDate, setStartDate] = useState(() =>
    datePart(D?.startDate ?? cycle?.startDate ?? periodDefault.start),
  );
  const [endDate, setEndDate] = useState(() =>
    datePart(D?.endDate ?? cycle?.endDate ?? periodDefault.end),
  );
  /**
   * [PW-2135 J-2b · 정책 §5.1-B] 미래 기간 안내 — ① 시작일 > 오늘 ② (시작일이 비었거나 오늘 이전) 종료일 > 오늘.
   * 오늘은 브라우저 날짜다. 이미 연 사이클은 기간을 못 바꾸니 띄우지 않는다.
   */
  const periodFutureNote = (() => {
    if (openedManage) return null;
    const today = dateToIso(new Date());
    if (isIsoDate(startDate) && startDate > today) return L.periodFutureStart ?? null;
    if (isIsoDate(endDate) && endDate > today) return L.periodFutureEnd ?? null;
    return null;
  })();
  // 날짜 picker 팝오버 상태: { field:'start'|'end', rect, el }
  const [picker, setPicker] = useState(null);
  const openPicker = (field) => (e) =>
    setPicker({ field, rect: e.currentTarget.getBoundingClientRect(), el: e.currentTarget });
  // 단계별 일정 date picker 팝오버: { phaseId, field:'start'|'end', rect, el }
  const [schedPicker, setSchedPicker] = useState(null);
  /* PW-3226 — 달력 안 버튼(‹ › 를 누른 뒤)에서 Tab 으로 달력을 빠져나가면 닫는다 — 공용 DateInput 과 같은 규칙.
     갈 곳이 없는 떠남(null)은 바깥 누르기가 맡는다. 칸 자신으로 돌아가는 것(Shift+Tab)은 남긴다. */
  /* PW-3226 — 달력이 열린 채 날짜를 다 치면 그 달을 보인다(공용 DateInput 과 같음 · 정책서 §3 «그 값의 달»). */
  const monthKey = (iso) => (isIsoDate(iso) ? iso.slice(0, 7) : '');
  const closeOnFocusOut = (close, anchorEl) => (e) => {
    const to = e.relatedTarget;
    if (!(to instanceof Element) || e.currentTarget.contains(to) || to === anchorEl) return;
    close();
  };
  const openSchedPicker = (phaseId, field) => (e) =>
    setSchedPicker({ phaseId, field, rect: e.currentTarget.getBoundingClientRect(), el: e.currentTarget });

  /* PW-528 ③ — 직접 치는 중인 글자.
     확정값(startDate/endDate)에는 «온전한 날짜»만 담는다. 아래 단계 일정 배치·프리셋
     되살리기·생성 payload 가 전부 그 값을 그대로 쓰기 때문에, 「2026-0」 같은 중간
     상태를 흘리면 일정이 엉뚱한 날에 깔린다. 그래서 치는 글자는 여기 따로 담고,
     온전해지는 순간에만 확정값으로 올린다. null 이면 확정값을 그대로 보여 준다. */
  const [dateDraft, setDateDraft] = useState({ start: null, end: null });
  const dateShown = (field) =>
    dateDraft[field] ?? (field === 'start' ? startDate : endDate);
  const setCommitted = (field, iso) =>
    (field === 'start' ? setStartDate : setEndDate)(iso);
  /* PW-3226 — 줄표 없이 친 8자리(20260210)·「.」「/」로 친 날짜도 공용 날짜 칸(DateInput)처럼 받아 준다. */
  const typeDate = (field) => (rawTyped) => {
    const raw = normalizeDateText(rawTyped);
    setDateDraft((prev) => ({ ...prev, [field]: raw }));
    if (raw === '' || isIsoDate(raw)) setCommitted(field, raw);
  };
  /** 달력으로 고르면 치던 글자는 버린다 — 화면에 둘이 어긋나 보이면 안 된다. */
  const pickDateValue = (field, iso) => {
    setDateDraft((prev) => ({ ...prev, [field]: null }));
    setCommitted(field, iso);
  };
  /* 「형식이 틀렸다」와 「순서가 뒤집혔다」를 나눠 표시한다 — 고쳐야 할 곳이 다르다.
     비어 있는 것은 오류가 아니다(아직 안 채운 것이라 처음부터 빨갛게 두면 소음이다). */
  const dateFormatBad = (field) => {
    const shown = dateShown(field);
    return !!shown && !isIsoDate(shown);
  };
  const dateOrderBad = rangeOutOfOrder(startDate, endDate);
  const dateFieldInvalid = (field) =>
    dateFormatBad(field) || (field === 'end' && dateOrderBad);
  const datesUsable =
    !dateFormatBad('start') && !dateFormatBad('end') && !dateOrderBad;

  /* PW-528 ④ — 꼭 채워야 하는 칸에는 이름 옆에 「(필수)」를 붙인다.
     design-page 가 이미 쓰는 표기다(AdminInviteModal 「이름 (필수)」·
     SquadFormCard 「시작일 (필수)」·EvalCycleSummaryCanvas 「재검토 결정 사유 (필수)」).
     문구를 못 받으면 아무것도 안 붙인다 — 없던 글자가 영어로 새어 나오면 안 된다. */
  const req = (label) => (L.requiredSuffix ? `${label} ${L.requiredSuffix}` : label);

  /* PW-528 ③ — 달력 문구를 화면 언어로 넘긴다. 안 넘기면 DatePicker 가 지금까지의
     영어 표기를 그대로 쓴다(다른 화면의 달력은 건드리지 않는다).

     테스트·기존 호출부는 라벨을 Proxy 로 넘겨 «어떤 키를 물어도 문자열»을 돌려주기도
     한다. 그래서 있는지가 아니라 «배열 12개·7개인지»로 판정한다 — 문자열을 그대로
     넘기면 달력이 렌더 중에 터진다. */
  const pickerLabels =
    Array.isArray(L.calendarMonths) &&
    L.calendarMonths.length === 12 &&
    Array.isArray(L.calendarWeekdays) &&
    L.calendarWeekdays.length === 7
      ? {
          months: L.calendarMonths,
          weekdays: L.calendarWeekdays,
          today: typeof L.calendarToday === 'string' ? L.calendarToday : undefined,
          monthLabel: (y, m) =>
            fill(L.calendarMonthLabel ?? '{{month}} {{year}}', {
              year: y,
              month: L.calendarMonths[m],
            }),
        }
      : undefined;
  const [reviewTypes, setReviewTypes] = useState(() => {
    if (D?.reviewTypes) return [...D.reviewTypes];
    return cycle?.reviewTypes?.length ? [...cycle.reviewTypes] : ['self', 'leader'];
  });
  /**
   * PW-1594 §5.13.1 — 하향 차수 N(기본 1차 · D-1). 저장은 `reviewSequence.leaderRounds`, 초안 동안
   * `draftState.leaderRounds`. 하향을 고르지 않은 동안에도 값은 1로 둔다(끄면 1로 되돌린다 · §5.13.1).
   */
  const [leaderRounds, setLeaderRounds] = useState(() =>
    clampLeaderRounds(D?.leaderRounds ?? initialSeq?.leaderRounds ?? 1),
  );
  // TC-046/047 하향 최종 등급 카드 위치(상단/하단/상단고정)
  const [gradeCardPosition, setGradeCardPosition] = useState(
    () => D?.gradeCardPosition ?? initialSeq?.gradeCardPosition ?? 'bottom',
  );
  // v2: 동료 리뷰어 지정 방식 다중선택(시안 peerAssign[]) + 결과 본인 공개 기본값
  const [peerAssignModes, setPeerAssignModes] = useState(() => {
    if (D?.peerAssignModes) return [...D.peerAssignModes];
    if (cycle?.peerAssignModes?.length) return [...cycle.peerAssignModes];
    if (cycle?.peerAssignMode) return [cycle.peerAssignMode];
    return ['ai_recommend'];
  });
  /**
   * PW-1946 · HR 정책 §5.1-D — 협업 기록이 적어 AI 추천이 빈 사람에게 줄 것. `manual`(기본) | `org_chart`.
   * AI 추천을 체크했을 때만 뜻이 있다 — 풀면 기본으로 돌아간다(L-5).
   */
  const [peerFallback, setPeerFallback] = useState(
    () => D?.peerFallback ?? cycle?.peerFallback ?? 'manual',
  );
  // 단계별 일정(review_sequence) 상태
  const [schedule, setSchedule] = useState(() => ({
    ...(D?.schedule ?? initialSeq?.schedule ?? {}),
  })); // { phaseId: { start, end } } 사용자 오버라이드
  // PW-122 프리셋에서 불러온 일정의 '며칠째' 오프셋. 일정 시작일이 정해지면
  // 거기에 맞춰 다시 깔린다(원본 사이클의 절대 날짜를 그대로 쓰지 않는다).
  const [presetOffsets, setPresetOffsets] = useState(() => D?.presetOffsets ?? null);
  /* PW-536 — 일정 시작일(D0). 정책 §5.2.1-A.
     HR 이 직접 지정하기 전에는 «대상 기간 종료일» 을 따라가므로, 직접 지정한 값과
     「지정했는가」를 따로 담는다. 실제로 쓰는 값은 아래 `scheduleStart` 파생값이다. */
  const [scheduleStartRaw, setScheduleStartRaw] = useState(() =>
    datePart(D?.scheduleStart ?? ''),
  );
  const [scheduleStartTouched, setScheduleStartTouched] = useState(
    () => !!D?.scheduleStartTouched,
  );
  const [d0Draft, setD0Draft] = useState(null); // 「치는 중」인 글자(확정값과 분리)
  const [d0Picker, setD0Picker] = useState(null); // 일정 시작일 달력
  const [pendingRebase, setPendingRebase] = useState(null); // 재배치 확인 대기
  /* [PW-1591 J-6 · 정책 §5.2.1-E] 일정 일괄 배치 — 일수(1~60, 기본 7) · 이어서/같은 기간. */
  const [bulkDays, setBulkDays] = useState('7');
  /** [PW-2137] [모든 단계에 적용]을 눌렀는데 켜진 단계가 전부 이미 시작해 바꿀 날짜가 없었다. */
  const [bulkNothingToMove, setBulkNothingToMove] = useState(false);
  const [bulkMode, setBulkMode] = useState('chain'); // 'chain' 순서대로 이어서 | 'same' 모두 같은 기간
  const [pendingBulk, setPendingBulk] = useState(null); // 직접 고친 단계 이름들 — 확인 대기
  /* 직접 고친 단계 — 어떤 재배치에서도 덮어쓰지 않는다(§5.2.1-A 「수동 수정 우선」).
     관리 모드로 열면 이미 정해진 일정이 들어오는데, 그건 사람이 정한 값이라 보호한다. */
  const [scheduleDirty, setScheduleDirty] = useState(() => {
    if (D?.scheduleDirty) return [...D.scheduleDirty];
    return Object.keys(initialSeq?.schedule ?? {});
  });
  /* PW-2115 — 관리 모드로 열 때 «이미 정해져 들어온» 단계. 일정 시작일을 바꿀 때는 보호하지만(위),
     «모든 단계에 적용»은 이 화면에서 손으로 고친 단계만 남긴다 — 들어온 일정까지 남기면 오픈한
     사이클에서 일괄 배치가 아무것도 바꾸지 못한다. 손으로 고치면 이 목록에서 빠진다. */
  const [seededSchedule, setSeededSchedule] = useState(() =>
    D?.scheduleDirty ? [] : Object.keys(initialSeq?.schedule ?? {}),
  );
  /* { phaseId: [reminderObj] } — HR 이 «고친» 단계만 담는다. 없는 단계는 단계 길이 기본값을
     그 자리에서 계산한다(PW-1591 J-7). 초안은 고친 단계 목록(`remindersCustomized`)을 함께
     저장하므로 그것만 되살리고, 그 목록이 없는 값(준비 중 사이클 · 옛 초안)은 기본값과 내용이
     같은 단계를 «안 고침»으로 돌린다. */
  const [reminders, setReminders] = useState(() => {
    if (D?.reminders) {
      // 초안의 reminders 는 원래 고친 단계만 담았다(옛 초안도). 목록이 있으면 그것을 따른다.
      const keep = Array.isArray(D.remindersCustomized) ? D.remindersCustomized : null;
      return Object.fromEntries(
        Object.entries(D.reminders).filter(([id]) => !keep || keep.includes(id)),
      );
    }
    const saved = initialSeq?.reminders ?? {};
    // [PW-1959] 오픈된 사이클의 저장값은 발송기가 실제로 보내는 목록이다 — 기본값과 같아도 버리지
    // 않는다. 버리면 화면이 「리마인더 0회」로 보이고, 그 단계에 하나를 더해 저장하면 저장돼 있던
    // 기본 리마인더가 지워진다(저장은 단계를 통째로 바꾼다).
    if (openedManage) return { ...saved };
    const slots = initialSeq?.schedule ?? {};
    return Object.fromEntries(
      Object.entries(saved).filter(([id]) => !isPresetReminderList(saved[id], slots[id])),
    );
  });
  /**
   * 리마인더 하나를 가리키는 화면 상태 키 — «단계 id + 리마인더 id» [PW-889].
   *
   * 🔴 리마인더 id 는 **단계 안에서만** 고유하다. 기본 리마인더(`defaultReminders`)는
   * 모든 단계에서 같은 id(`r_default_d3`·`r_default_d1`)를 쓴다. 그래서 펼침·샘플 접기·
   * AI 초안을 리마인더 id 만으로 담으면, 한 단계에서 ⚙ 상세를 열 때 다른 단계의 같은
   * 번째 리마인더까지 함께 열렸다. 테스트 발송(`testKey`)은 처음부터 이 모양이었다.
   */
  const rmKey = (pid, rid) => `${pid}::${rid}`;
  // [PW-1066] 오른쪽 패널로 연 리마인더 — { pid, rid, from }. `from` 은 연 때의 채널(PW-2141 «채널 안내 줄»).
  const [rmEdit, setRmEdit] = useState(null);
  const [disabledPhases, setDisabledPhases] = useState(() => {
    if (D?.disabledPhases) return new Set(D.disabledPhases);
    const off = new Set(
      Object.entries(initialSeq?.enabled ?? {})
        .filter(([, on]) => on === false)
        .map(([id]) => id),
    );
    /* [PW-2076 §5.1-D W2-a] 캘리브레이션은 하향 리뷰가 있을 때만 기본으로 켠다 — 조정할 등급은
       하향 리뷰에서 나온다. 저장된 값이 있으면 그 값을 따른다. */
    if (initialSeq?.enabled?.[CALIBRATION_PHASE_ID] === undefined && !reviewTypes.includes('leader')) {
      off.add(CALIBRATION_PHASE_ID);
    }
    return off;
  });
  /** [PW-2076 W2-a] HR 이 3단계 캘리브레이션 토글을 직접 만졌는가 — 만졌으면 평가 종류를 바꿔도 덮지 않는다. */
  const [calibTouched, setCalibTouched] = useState(() => !!D?.calibTouched);
  const [phaseOrder, setPhaseOrder] = useState(() => [
    ...(D?.phaseOrder ?? initialSeq?.order ?? []),
  ]); // 중간 단계 재배열 순서(id)
  /**
   * PW-443 대상자 정의 — 조직 트리에서 고른 단위 id 집합.
   *
   * 구 「대상 범위」 모드 1개(`include_mode`)를 대신하는 유일한 출처다. 저장은
   * `targetScope = { orgIds, manualExclude, manualInclude }` 한 곳이고, 필터·검색·
   * 접힘 상태는 담지 않는다(보기 조건이지 대상자 정의가 아니다).
   */
  const [orgSelEdit, setOrgSelEdit] = useState(() => {
    if (D?.orgIds) return new Set(D.orgIds);
    return cycle?.targetScope?.orgIds ? new Set(cycle.targetScope.orgIds) : null;
  });
  /* PW-3945 — 대상 법인. «전체 법인»으로 돌려도 고른 칩은 남겨 둔다(다시 «법인 고르기»를 누르면 돌아온다). */
  const [entityIds, setEntityIds] = useState(
    () => (D ? D.legalEntityIds : cycle?.targetScope?.legalEntityIds) ?? [],
  );
  const [entityMode, setEntityMode] = useState(() =>
    (D ? D.legalEntityMode === 'pick' : entityIds.length > 0) ? 'pick' : 'all',
  );
  const entityRadioName = useId();
  const [orgSelTouched, setOrgSelTouched] = useState(false); // [PW-1591 J-4] 이 화면에서 조직 선택을 고쳤나
  const [treeCollapsed, setTreeCollapsed] = useState(() => new Set());
  // PW-2683 — 4단계 조직 트리 «부서 찾기» 검색어.
  const [orgTreeQuery, setOrgTreeQuery] = useState('');
  const [groupCollapsed, setGroupCollapsed] = useState(() => new Set());
  // 필터·검색은 **표시만** 거른다. 카운터 세 값과 저장되는 대상자는 흔들리지 않는다.
  const [reviewFilters, setReviewFilters] = useState(emptyAxisSel);
  const [filterOpen, setFilterOpen] = useState(false);
  const [reviewQuery, setReviewQuery] = useState('');
  /** PW-2716 — 안내 줄 [N명만 보기]. 켜면 가운데 명단이 직급·입사일이 빈 사람만 남는다(표시만 거른다). */
  const [missingOnly, setMissingOnly] = useState(false);
  /** 직전 수동 조정 스냅샷 — 「모두 제외」·그룹 제외를 1회 되돌린다. */
  const [undoSnapshot, setUndoSnapshot] = useState(null);
  // §4.1.1 제외 조건 필터(자동 탐지). 데이터 근거가 있는 두 축만 노출한다.
  /**
   * PW-700 — 제외 조건의 초기값. 이어쓰기면 초안, **관리(오픈된 사이클)면 사이클에 저장된
   * 조건**이다. 종전에는 초안만 읽어, 오픈된 사이클의 대상자 탭이 늘 조건이 꺼진 채 열렸고
   * 조건으로 빠진 사람이 대상으로 보였다(그대로 저장하면 다시 대상에 들어갔다).
   */
  const R = D?.exclusionRules ?? (isManage ? cycle?.targetScope?.exclusionRules : null) ?? null;
  const [excludeOnLeave, setExcludeOnLeave] = useState(() => !!R?.onLeave);
  const [excludeHireDate, setExcludeHireDate] = useState(
    () => !!R?.hireDate,
  );
  const [hireDateRef, setHireDateRef] = useState(
    () => R?.hireDateRef ?? '',
  );
  const [hireDateDirection, setHireDateDirection] = useState(
    () => R?.hireDateDirection ?? 'after',
  );
  const [hirePicker, setHirePicker] = useState(null);
  // 발령 이력 기반 2종 — 평가 기간 중 직무 변경 / 직급(승진) 변경일 기준
  const [excludeRoleChange, setExcludeRoleChange] = useState(
    () => !!R?.roleChange,
  );
  const [excludePromotion, setExcludePromotion] = useState(
    () => !!R?.promotion,
  );
  const [promotionRef, setPromotionRef] = useState(
    () => R?.promotionRef ?? '',
  );
  const [promotionDirection, setPromotionDirection] = useState(
    () => R?.promotionDirection ?? 'after',
  );
  const [promotionPicker, setPromotionPicker] = useState(null);
  /* §5.3.1 15번 (v2.46 · PW-443 3차) — 고용유형 조건. **날짜가 아닌 첫 조건**이라
     날짜 자리에 값 체크가 들어간다. 그래서 블록 이름에서 «날짜 기준» 을 뗐다.
     조건(규칙)과 필터+일괄(수동)의 역할 구분은 정책 §5.5.6 E21 — 여기서 뺀 사람은
     조건을 지우면 함께 풀리고, 사유가 조건 이름(`고용유형 · 인턴`)으로 남는다. */
  const [excludeEmploymentType, setExcludeEmploymentType] = useState(
    () => !!R?.employmentType,
  );
  const [employmentTypeValues, setEmploymentTypeValues] = useState(
    () => R?.employmentTypeValues ?? [],
  );
  /* 규칙 11 (v2.45 · 어니스트 2026-08-30 ②) — 조직 «초점». 트리 행의 손잡이가 둘이다:
     체크박스 = 대상 조직 선별(저장된다), 조직 **이름** 클릭 = 그 조직만 보기(표시만).
     찾기와 고르기를 한 손잡이에 두면 «제외할 사람을 찾는» 동작이 대상을 건드린다. */
  const [orgFocus, setOrgFocus] = useState(null);
  // §4.1.2 0단계 '리뷰 & 조정' — 자동 산출 명단을 사람이 최종 가감한다.
  /* 셋 다 `null` = 「아직 사람이 손대지 않았다」. 저장된 `targetScope` 가 없는 구 사이클은
     참여자로부터 환산한 값이 그 자리를 대신한다(아래 legacyScope). */
  const [manualExcludedEdit, setManualExcludedEdit] = useState(
    () => D?.manualExclude ?? cycle?.targetScope?.manualExclude ?? null,
  ); // 대상 → 제외
  const [keptEdit, setKeptEdit] = useState(
    () => D?.manualInclude ?? cycle?.targetScope?.manualInclude ?? null,
  ); // 자동 제외를 되돌려 대상으로 유지
  // 평가 템플릿(step 1) — 워크스페이스 라이브러리 + 빌더 상태
  // 세션 로컬 라이브러리(레거시 경로). `libraryTemplates` 를 넘기면 쓰이지 않는다.
  const [localTemplates, setLocalTemplates] = useState(() => [
    ...(D?.localTemplates ?? []),
  ]);
  /**
   * PW-122 — 저장된 템플릿의 **출처**. 라이브러리 모드면 조직 자산(서버), 아니면 세션 로컬.
   * 아래 모든 읽기(목록·단계 매핑 후보·검증)는 이 하나만 본다.
   */
  const libraryMode = Array.isArray(libraryTemplates);
  const savedTemplates = libraryMode ? libraryTemplates : localTemplates;
  /**
   * 빌더가 편집 중인 평가 유형.
   *
   * [PW-435 ③] 초기값을 `'self'` 로 굳히면 **셀프를 고르지 않은 사이클이 셀프 편집
   * 화면으로 열린다** — 카드를 막아도 이미 그 유형에 들어와 있는 셈이라 무의미하다.
   * 사이클에 포함된 유형 중 첫 번째로 연다.
   */
  const [tplType, setTplType] = useState(() => {
    const initialTypes = D?.reviewTypes ?? cycle?.reviewTypes ?? ['self', 'leader'];
    const saved = D?.tplType;
    if (saved && initialTypes.includes(saved)) return saved;
    // [PW-1594] 도착 지점이 하향 차수 칩(`leader_2` …)이면 편집 유형은 하향이다.
    const landed = landing?.tplType ? phaseBaseId(landing.tplType) : null;
    if (landed && initialTypes.includes(landed)) return landed;
    return (
      TEMPLATE_TYPES.map((t) => t.id).find((id) => initialTypes.includes(id)) ??
      'self'
    );
  });
  const [tplName, setTplName] = useState(() => D?.tplName ?? '');
  // PW-119: 저장 직후엔 이름이 비므로 "이름을 입력하세요" 안내가 성공 직후 뜬다.
  // 방금 저장했다는 사실을 들고 있다가 안내 대신 확인 문구를 보여준다(프리셋 저장과 같은 방식).
  const [tplSaved, setTplSaved] = useState(false);
  /** [PW-3755] 저장 응답을 기다리는 중 — 두 번 눌러 같은 템플릿이 둘 생기지 않게 버튼을 잠근다. */
  const [tplSaving, setTplSaving] = useState(false);
  /**
   * PW-1964 — [저장] 을 누를 때의 입력. 서버가 거절한 사유(templateSaveError)는 «그 입력»에 대한
   * 답이라, 이름·항목·등급을 고치면 해소됐을 수 있는 옛 사유를 남기지 않는다. 다시 저장하면 다시 판정한다.
   */
  const [tplSaveAttempt, setTplSaveAttempt] = useState(null);
  /* PW-528 ④ 저장 차단 안내 → 템플릿 이름 칸으로 데려가기. */
  const tplNameRef = useRef(null);
  const focusTplName = () => {
    const el = tplNameRef.current;
    if (!el) return;
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    el.focus();
  };
  const [tplVersion, setTplVersion] = useState(() => D?.tplVersion ?? 'standard');
  const [tplQuestions, setTplQuestions] = useState(
    () => D?.tplQuestions ?? presetFor('standard', 'self'),
  );
  const [tplGrades, setTplGrades] = useState(() => D?.tplGrades ?? DEFAULT_GRADES);
  const [tplAbsolute, setTplAbsolute] = useState(() => !!D?.tplAbsolute); // 절대평가(상대비율 없음)
  const [tplRatioScope, setTplRatioScope] = useState(() => D?.tplRatioScope ?? 'div');
  // 관리 모드에서는 이미 저장된 템플릿 매핑(서버 template id)을 그대로 이어받는다.
  // 여기서 비우면 저장 시 매핑이 통째로 날아가 단계에 템플릿이 없는 사이클이 된다.
  const [phaseTemplateMap, setPhaseTemplateMap] = useState(() => ({
    ...(D?.templateMap ?? initialSeq?.templateMap ?? {}),
  })); // { phaseId: templateId }
  /* ── PW-1594 §5.13.2 하향 차수별 템플릿 ─────────────────────────────────────────
     편집 버퍼를 차수마다 따로 둔다(칩 전환 = 버퍼 교체). 1차는 종전 하향 편집과 같다 — 다른 유형과
     나눠 쓰는 «공유 버퍼» 가 곧 1차다. 2차 이후를 편집하는 동안에만 공유 버퍼에 그 차수가 올라가고,
     1차 내용은 `tplRoundBuffers[1]` 에 내려가 있다. 지금 편집하지 않는 2차 이후도 여기 있다.
     확정 키는 `templateMap.leader`(1차) · `leader_2` … 이고, 템플릿 자체(review_type)는 차수를 모른다. */
  const [tplRound, setTplRound] = useState(() => {
    const landed = leaderRoundOf(landing?.tplType);
    const r = Number(D?.tplRound ?? (landed > 1 ? landed : 1));
    return Number.isInteger(r) && r >= 1 && r <= leaderRounds ? r : 1;
  });
  const [tplRoundBuffers, setTplRoundBuffers] = useState(() => ({ ...(D?.tplRoundBuffers ?? {}) }));
  /* [PW-1831 J-10 · HR §5.10-E] 지금 편집하지 않는 평가 유형의 편집 버퍼(유형 id 키 — 하향은 1차 칸).
     유형을 옮겨도 미저장 편집이 그 유형에 남고, 확정한 유형은 확정 템플릿 내용으로 열린다.
     `confirmedId` 는 내려 둘 때의 확정이다 — 그 뒤 확정이 바뀌었으면 내려 둔 것이 아니라 새 확정본을 연다. */
  const [tplTypeBuffers, setTplTypeBuffers] = useState(() => ({ ...(D?.tplTypeBuffers ?? {}) }));
  /** [PW-1831 J-8] 등급 체계를 퍼뜨린 칸 이름들 — 「✓ …에 적용했습니다」. 다른 유형으로 옮기면 지운다. */
  const [gradesSharedTo, setGradesSharedTo] = useState(null);
  /** [PW-1831 J-8] 등급 체계 퍼뜨리기 확인 대기. */
  const [pendingGradeShare, setPendingGradeShare] = useState(false);
  /** [PW-1540] 같은 양식을 쓰는 다른 칸에 항목 반영 확인 대기 — `{ source, questions, rows, selected, busy }`. */
  const [pendingItemShare, setPendingItemShare] = useState(null);
  /** [PW-1540] 항목 반영 결과 — `{ ok: [칸 이름], failed: [칸 이름] }`. 다른 유형으로 옮기거나 다시 저장하면 지운다. */
  const [itemShareResult, setItemShareResult] = useState(null);
  /** [PW-1831 J-9] 공개 범위 퍼뜨리기 확인 대기 — `{ q, count }`. */
  const [pendingDisclosureShare, setPendingDisclosureShare] = useState(null);
  /** 시작 방식(불러오기·복사·새로 만들기)을 고른 차수. 1차는 처음부터 시작돼 있다. */
  const [tplRoundStarted, setTplRoundStarted] = useState(() => [...(D?.tplRoundStarted ?? [1])]);
  /* PW-433 — 항목 설정 패널. **한 번에 하나만** 연다. 행에는 이미 드래그 핸들·섹션 배지·
     질문·유형 배지·AI 배지·이유 토글·버튼 3개가 있어 설정을 더 붙이면 행이 읽히지 않는다
     (policy §5.11-C). */
  const [tplEditingId, setTplEditingId] = useState(null);
  // 평가 항목 순서 — ⋮⋮ 손잡이로만 끈다(마우스·↑/↓·터치). 등급 줄과 같은 조작이다 (PW-1971 · §4.2.2-A).
  const {
    bindList: bindTplList,
    rowProps: tplRowProps,
    rowClass: tplRowClass,
    handleProps: tplHandleProps,
  } = useHandleReorder({
    count: tplQuestions.length,
    onReorder: (from, to) =>
      setTplQuestions((qs) => {
        const next = [...qs];
        const [moved] = next.splice(from, 1);
        next.splice(to, 0, moved);
        return next;
      }),
  });
  const [tplPreview, setTplPreview] = useState(null); // null | 'all' | {questionId}
  /**
   * [PW-3755 ① 좁은 화면 — 기획 판단] 창 폭 1200px 이상이면 2단계 오른쪽에 평가지 칸을 늘 둔다.
   * 좁으면 한 칸으로 그리고 고정 바의 `평가지 보기` 가 전체 미리보기 창을 연다.
   */
  const [tplWideView, setTplWideView] = useState(
    () => typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia(TPL_SIDE_SHEET_QUERY).matches,
  );
  useEffect(() => {
    if (typeof window === 'undefined' || !window.matchMedia) return undefined;
    const mq = window.matchMedia(TPL_SIDE_SHEET_QUERY);
    const on = () => setTplWideView(mq.matches);
    on();
    mq.addEventListener?.('change', on);
    return () => mq.removeEventListener?.('change', on);
  }, []);
  /** 옆 평가지 칸은 고정 바 아래에 붙어 따라온다 — 고정 바 높이(두 줄 · 줄바꿈)를 재서 sticky top 으로 쓴다. */
  const tplCtxbarRef = useRef(null);
  const [tplCtxbarH, setTplCtxbarH] = useState(0);
  /** 고정 바 아래로 옆 칸이 설 수 있는 높이(px). */
  const [tplViewH, setTplViewH] = useState(0);
  /** 옆 평가지 칸을 그리나 — 넓은 창이면 창(모달)이든 화면이든. 창은 2단계에서 그 폭만큼 넓어진다(.has-tpl-sheet). */
  const tplSideSheet = tplWideView;
  useLayoutEffect(() => {
    const el = tplCtxbarRef.current;
    if (!el) return undefined;
    // sticky 기준 = 바의 top(창 안에서는 음수 — 바가 본문 여백 위로 붙는다) + 바 높이.
    // 칸 높이는 «스크롤 칸 높이 − 바 − 위아래 여백»을 넘지 않게 — 넘으면 맨 끝까지 내렸을 때 칸 위가 바 밑으로 들어간다.
    const scroller = el.closest('.evc-wiz-body');
    const measure = () => {
      // 높이는 offsetHeight — 창이 뜨는 애니메이션(크기 변형) 중에 재도 실제 높이가 나온다(PW-3755 12-17 리뷰: 처음 열면 4px 튐).
      setTplCtxbarH(el.offsetHeight + (parseFloat(window.getComputedStyle(el).top) || 0));
      // 칸이 설 수 있는 높이 = 스크롤 칸 아래 끝 − 바 아래 끝 − 스크롤 칸 아래 여백(맨 끝에서 칸 자리가 그만큼 일찍 끝난다).
      const box = scroller ? scroller.getBoundingClientRect() : { bottom: window.innerHeight };
      const padBottom = scroller ? parseFloat(window.getComputedStyle(scroller).paddingBottom) || 0 : 0;
      setTplViewH(box.bottom - el.getBoundingClientRect().bottom - padBottom);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    if (scroller) ro.observe(scroller);
    window.addEventListener('resize', measure);
    // 창이 뜨는 애니메이션이 끝나면 다시 잰다 — 크기 변형은 ResizeObserver 를 부르지 않아 칸 높이(아래 끝 위치)가 애니메이션 도중 값으로 남는다.
    document.addEventListener('animationend', measure, true);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
      document.removeEventListener('animationend', measure, true);
    };
  }, [step]);
  /**
   * [PW-3755 12-17 «빠진 것 1»] 옆 칸이 걸칠 격자 줄 수 = 왼쪽에 실제로 선 칸 수. sticky 는 칸이 걸친 줄 안에서만 따라오므로
   * 왼쪽 줄 전부에 걸쳐야 한다. 넉넉히 «span 40» 으로 두면 빈 줄 사이에도 줄 간격(26px)이 붙어 맨 끝까지 내렸을 때
   * 왼쪽 아래가 약 800px 빈다(hr.policy §5.10 PW-3755 상자 «배치» — 오른쪽 칸은 칸 안에서 따로 스크롤, 페이지를 늘리지 않는다).
   * 왼쪽 칸은 조건마다 생기고 사라지므로 그릴 때마다 센다(달라졌을 때만 다시 그림).
   */
  const [tplLeftRows, setTplLeftRows] = useState(0);
  // 의존 목록을 일부러 두지 않는다(그릴 때마다 센다) — 달라졌을 때만 상태를 바꾸므로 다시 그리기가 이어지지 않는다.
  useLayoutEffect(() => {
    const bar = tplCtxbarRef.current;
    const panel = bar?.parentElement;
    if (!panel) return;
    let n = 0;
    for (const child of panel.children) {
      if (child === bar || child.classList.contains('evc-tpl-sheet')) continue;
      if (window.getComputedStyle(child).display === 'none') continue;
      n += 1;
    }
    if (n !== tplLeftRows) setTplLeftRows(n);
  });
  /**
   * PW-434 ⑤ 「전체 목록에서 찾기」 모달 · ② 상단 카드에서 «불러오기 전» 여는 전체 미리보기.
   * `tplPeek` 는 «남의 템플릿» 을 읽기 전용으로 보는 것이라 편집 버퍼(`tplPreview`)와
   * 상태를 나눈다 — 한 상태로 겸하면 미리보기가 편집 중인 항목을 덮어쓴 것처럼 보인다.
   */
  const [tplPickerOpen, setTplPickerOpen] = useState(false);
  const [tplPeek, setTplPeek] = useState(null); // 상단 카드 미리보기 대상 템플릿
  /**
   * PW-434 ③ 어느 라이브러리 원본에서 왔는지. 고정 컨텍스트 바가 이걸 읽는다
   * (policy §5.10-C). `snapshot` 은 불러온 직후의 항목 스냅샷 — 이후 항목이 바뀌면
   * `(수정됨)` 을 병기한다. 불러오기는 서버 복제가 아니라 편집 버퍼 프리필이므로
   * 여기서 원본을 다시 건드리지 않는다 (policy §5.10.1).
   */
  const [tplLoadedFrom, setTplLoadedFrom] = useState(null);
  /**
   * [pivit-work PW-3076 · spec §4.2.2-I S-6 · hr §5.1-D W1 덧붙임] 지금 편집 중인 평가지를 1단계 [초안 만들기]가 채웠나.
   * 채웠으면 버전 라벨은 프리셋과 비교하지 않고 «AI 초안» — HR 이 고쳐도 그대로다. 프리셋을 다시 고르거나
   * 저장본을 불러오면 꺼진다. 차수·유형 버퍼에 함께 실려 다닌다.
   */
  const [tplAiDrafted, setTplAiDrafted] = useState(false);
  // 직급별 템플릿 버전 (시안 eval_role_template_map). 직급은 멤버 position 에서 도출.
  // PW-1875 직급별 템플릿 행 검색 — 보이는 행만 거른다. 고른 버전(roleVersions)은 건드리지 않는다.
  const [roleQuery, setRoleQuery] = useState('');
  const [roleMode, setRoleMode] = useState(
    () => D?.roleMode ?? initialSeq?.roleMode ?? 'uniform',
  ); // 'uniform' | 'by_role'
  const [roleVersions, setRoleVersions] = useState(() => ({
    ...(D?.roleVersions ?? initialSeq?.roleVersions ?? {}),
  })); // { 직급: version }

  const steps = [
    { titleKey: 'wizardStep1' }, // 기본 정보
    { titleKey: 'wizardStepTemplate' }, // 평가 템플릿
    { titleKey: 'wizardStep2' }, // 단계별 일정
    { titleKey: 'wizardStepTargets' }, // 대상자
    { titleKey: 'wizardStepCommittee' }, // R1b 경로 B — 캘리브레이션 위원회(선택)
    { titleKey: 'wizardStep3' }, // 확인 및 생성
  ];

  const hasPeer = reviewTypes.includes('peer');
  const upwardReviewOn = reviewTypes.includes('upward') && !disabledPhases.has('upward');
  // PW-1946 L-5 — 동료 리뷰가 있고 AI 추천을 체크했을 때만 칸이 보이고 값이 실린다. 아니면 늘 직접 지명.
  const showPeerFallback = hasPeer && peerAssignModes.includes('ai_recommend');
  const peerFallbackValue = showPeerFallback ? peerFallback : 'manual';
  // AI 추천이나 동료 리뷰를 풀면 칸이 사라지고 값은 기본으로 돌아간다 — 다시 체크하면 직접 지명부터(HR §5.1-D 엣지 ②).
  // 칸이 사라지는 그 렌더에서 맞춘다(effect 로 미루면 한 번 옛 값으로 그려진다).
  const [peerFallbackShown, setPeerFallbackShown] = useState(showPeerFallback);
  if (peerFallbackShown !== showPeerFallback) {
    setPeerFallbackShown(showPeerFallback);
    if (!showPeerFallback) setPeerFallback('manual');
  }
  /** PW-1594 — 이 사이클에 하향 리뷰가 있는가와, 실제로 쓰는 차수(하향이 없으면 1). */
  const hasLeader = reviewTypes.includes('leader');
  const roundsInUse = hasLeader ? leaderRounds : 1;
  const activePhases = activePhasesFor(reviewTypes, leaderRounds);
  /**
   * 단계 이름. 하향 차수 단계(N ≥ 2)는 `하향 리뷰 · k차` 로 적는다(§5.13.3). 1차만 쓰면 종전 이름 그대로다.
   * 3단계 카드·리마인더 패널·6단계 요약·테스트 발송이 모두 이 하나를 읽는다.
   */
  const phaseName = (p) =>
    p?.round
      ? fill(L.leaderRoundPhaseName ?? '{{name}} · {{round}}', { name: L[p.nameKey], round: p.round })
      : L[p?.nameKey];
  /** 단계 담당 — 차수 단계는 `k차 평가자`. */
  const phaseOwner = (p) =>
    p?.round
      ? fill(L.leaderRoundOwner ?? '{{round}}', { round: p.round })
      : L[p?.targetKey];
  /* PW-536 — 단계 일정의 기준점은 «대상 기간 시작일» 이 아니라 일정 시작일(D0)이다.
     직접 지정하기 전에는 대상 기간 종료일을 따라 다시 계산된다(§5.2.1-A 「자동 추적」). */
  const scheduleStart =
    scheduleStartTouched && isIsoDate(scheduleStartRaw)
      ? scheduleStartRaw
      : defaultScheduleStart(endDate);
  /**
   * [PW-1988] 오픈한 사이클에서 «연 순간» 이미 끝난 단계 — 서버가 날짜 변경을 거절한다
   * (「완료된 단계의 날짜는 변경할 수 없습니다.」). 일정 수정 창(`isDone`)과 같은 판정이다.
   * 고친 값이 아니라 저장돼 있던 종료 시각으로 잰다 — 고친 값으로 재면 어제로 바꾼 순간 잠겨 되돌릴 수 없다.
   * 끝난 단계는 「일정 시작일」·「전체 다시 배치」로도 움직이지 않는다 — 잠긴 칸의 날짜가 말없이 바뀌면 안 된다.
   */
  const isDonePhase = (id) => {
    if (!openedManage) return false;
    const end = initialSeq?.schedule?.[id]?.end;
    if (!end) return false;
    return typeof isScheduleEndReached === 'function'
      ? isScheduleEndReached(end)
      : isPastScheduleEnd(end);
  };
  /**
   * [PW-4110 · 정책 §4.1-C «PW-4110» · §4.5] 끝난 단계는 시작을 고칠 수 없고 종료만 지금 이후로 늘린다.
   * 지금 값 = 저장된 시작 + (손으로 고쳤으면) 고친 종료.
   */
  const doneValueOf = (id) => {
    const initial = initialSeq.schedule[id];
    return pastPhaseEndExtendable && scheduleDirty.includes(id) && schedule[id]
      ? { ...initial, end: schedule[id].end }
      : initial;
  };
  // [PW-4110] 저장 사이 시간이 지나 서버가 «지금 이후로만»으로 거절한 단계 — 그 종료 칸 아래에 적는다.
  const [serverPastEndId, setServerPastEndId] = useState(null);
  const [seenPastEndRejected, setSeenPastEndRejected] = useState(null);
  if (seenPastEndRejected !== pastEndRejected) {
    setSeenPastEndRejected(pastEndRejected);
    setServerPastEndId(pastEndRejected?.phaseId ?? null);
  }
  const schedPastEndBad = (id) => {
    if (serverPastEndId && serverPastEndId === id) return true;
    if (!pastPhaseEndExtendable || !isDonePhase(id) || !scheduleDirty.includes(id)) return false;
    const end = doneValueOf(id)?.end ?? '';
    if (end === (initialSeq.schedule[id]?.end ?? '')) return false;
    if (!end) return true;
    return typeof isScheduleEndReached === 'function'
      ? isScheduleEndReached(end)
      : isPastScheduleEnd(end);
  };
  /**
   * [PW-2078 · 정책 §5.2.1-A «고정 단계»] 오픈한 사이클에서 이미 시작했거나 끝난 단계. 어떤
   * 다시 배치에서도 시작·종료가 그대로다 — 시작된 단계의 시작일이 미래로 밀리면 작성 창이 말없이
   * 닫힌다. 끝난 단계는 칸까지 잠기고(PW-1988), 시작만 된 단계는 마감을 손으로 고칠 수 있다.
   */
  const isFixedPhase = (id) =>
    openedManage &&
    (isDonePhase(id) || (Array.isArray(fixedPhaseIds) && fixedPhaseIds.includes(id)));
  /** 고정 단계의 지금 값 — 손으로 고친 마감이 있으면 그 값, 없으면 저장값. */
  const fixedValueOf = (id) =>
    (isDonePhase(id) && doneValueOf(id)) || schedule[id] || initialSeq?.schedule?.[id];
  /*
   * [PW-2078] 고정 단계는 자리를 차지하지 않는다. 나머지 단계는 «일정 시작일»과 «고정 단계 중 가장
   * 늦은 종료의 다음 날» 중 늦은 날(고정 단계 쪽이 이기면 주말은 다음 월요일)부터 이어 놓는다.
   * 종전에는 기본 배치가 «켜진 단계 순번 × 7일»이라 끝난 단계 몫의 한 주가 빈 채 남았다.
   */
  const movablePhases = activePhases.filter((p) => !isFixedPhase(p.id));
  const layoutStart = (() => {
    let last = '';
    activePhases.forEach((p) => {
      if (!isFixedPhase(p.id)) return;
      const end = datePart(fixedValueOf(p.id)?.end);
      if (isIsoDate(end) && end > last) last = end;
    });
    if (!last) return scheduleStart;
    const next = addDaysIso(last, 1);
    return next > scheduleStart ? nextWeekdayIso(next) : scheduleStart;
  })();
  const defaultSchedule = initSchedule(movablePhases, layoutStart);
  // PW-122 우선순위: 사용자가 직접 고친 값 > 프리셋 오프셋(D0 기준) > 7일 간격 기본값.
  const presetSchedule = offsetsToSchedule(presetOffsets, layoutStart);
  const scheduleOf = (id) =>
    (isDonePhase(id) && doneValueOf(id)) ||
    schedule[id] ||
    (isFixedPhase(id) && initialSeq?.schedule?.[id]) ||
    presetSchedule[id] || defaultSchedule[id] || { start: '', end: '' };
  /*
   * 저장된 값이 구 형태(email.{subject,body})여도 화면은 message 로 읽는다 [PW-435 ⑤].
   *
   * 🔴 기본 리마인더 둘은 사이클을 «만들 때» 채우는 값이다(정책 §5.2.1 「단계 진입 시」).
   * 오픈된 사이클에서 리마인더를 저장한 적 없는 단계는 발송기가 보내지 않으므로 화면도
   * 「설정된 리마인더가 없습니다」로 보인다(PW-981). 기본값으로 채워 보이면 HR 은 그 단계에
   * 리마인더가 나갈 줄 안다. 저장도 그런 단계는 싣지 않는다(PW-971 · submit).
   */
  const companyRemind = reminderCompanyDefaults ?? COMPANY_REMIND_DEFAULT;
  const remindersOf = (id) =>
    (reminders[id] ?? (openedManage ? [] : presetRemindersFor(scheduleOf(id)))).map((rm) =>
      withCompanyDefaults(normalizeReminder(rm), companyRemind),
    );
  const middleIds = activePhases.filter((p) => !p.anchor).map((p) => p.id);
  /* [PW-1594 · 정책 §5.13.3] 하향 차수 단계는 순서 안에서 «연속 · 오름차순» 한 묶음이다 — 저장된 순서가
     어떻게 왔든(차수를 늘린 직후 · 옛 초안) 여기서 묶음으로 맞춘다. 서버도 오픈 때 같은 것을 본다. */
  // [pivit-work PW-2583 · §5.2.1 «순서 제약»] 제약을 어긴 옛 순서는 어긴 단계만 제약 자리로 옮겨 읽는다.
  const orderedMiddle = normalizePhaseConstraints(
    normalizeLeaderOrder(
      [
        ...phaseOrder.filter((id) => middleIds.includes(id)),
        ...middleIds.filter((id) => !phaseOrder.includes(id)),
      ],
      roundsInUse,
    ),
  );
  const displayPhases = [
    activePhases.find((p) => p.id === 'self'),
    ...orderedMiddle.map((id) => activePhases.find((p) => p.id === id)),
    activePhases.find((p) => p.id === 'share'),
  ].filter(Boolean);
  /** [PW-2135 J-2c] 켜진 단계 중 가장 이른 시작일로 대상 기간과 견준다. 오픈한 사이클에는 띄우지 않는다. */
  const firstPhaseEarlyNote = (() => {
    if (openedManage || !isIsoDate(endDate)) return null;
    const first = displayPhases
      .filter((p) => !disabledPhases.has(p.id))
      .map((p) => datePart(scheduleOf(p.id).start ?? ''))
      .filter(isIsoDate)
      .sort()[0];
    if (!first || first > endDate) return null;
    if (isIsoDate(startDate) && first < startDate) return L.scheduleBeforePeriodStart ?? null;
    return L.scheduleBeforePeriodEnd ? fill(L.scheduleBeforePeriodEnd, { date: monthDayText(endDate) }) : null;
  })();
  const enabledRows = displayPhases
    .filter((p) => !disabledPhases.has(p.id))
    .map((p) => ({ id: p.id, name: phaseName(p), ...scheduleOf(p.id) }));
  const overlapPairs = getOverlapPairs(enabledRows);
  const overlapIds = overlapIdsOf(overlapPairs);
  /* [PW-1461 · 정책 §4.5] 편집으로 «전에 없던» 겹침이 생긴 순간의 안내. 막지 않는다. */
  const [overlapAlert, setOverlapAlert] = useState(null);

  /* 단계 일정을 손으로 고치면 그 단계는 「직접 수정」이 된다 — 이후 어떤 재배치에서도
     덮어쓰지 않는다(§5.2.1-A 「수동 수정 우선」). */
  const markScheduleDirty = (id) => {
    setScheduleDirty((prev) => (prev.includes(id) ? prev : [...prev, id]));
    setSeededSchedule((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : prev));
  };
  const updateSchedule = (id, field, value) => {
    if (serverPastEndId === id) setServerPastEndId(null);
    markScheduleDirty(id);
    const nextSlot = { ...scheduleOf(id), [field]: value };
    setSchedule((s) => ({ ...s, [id]: nextSlot }));
    const fresh = freshOverlapPairs(
      enabledRows,
      enabledRows.map((r) => (r.id === id ? { ...r, ...nextSlot } : r)),
    );
    if (fresh.length > 0) setOverlapAlert(fresh);
  };
  // 날짜·시각을 각각 편집해도 저장은 'YYYY-MM-DDTHH:mm' 한 값으로 유지한다.
  const updateSchedDate = (id, field, isoDate) =>
    updateSchedule(
      id,
      field,
      joinDateTime(isoDate, timePart(scheduleOf(id)[field], field)),
    );
  const updateSchedTime = (id, field, hhmm) => {
    const date = datePart(scheduleOf(id)[field]);
    if (!date) return;
    updateSchedule(id, field, joinDateTime(date, hhmm || DEFAULT_TIME[field]));
  };

  /* PW-528 ③ — 단계 날짜도 직접 칠 수 있다. 1단계와 같은 이유로 «치는 중»인 글자는
     확정값과 따로 담는다: 단계 일정은 시각이 붙은 'YYYY-MM-DDTHH:mm' 로 저장되고
     오버랩 판정·리마인더·24시간제 표기가 전부 그 값을 읽기 때문이다. */
  const [schedDraft, setSchedDraft] = useState({});
  const draftKey = (id, field) => `${id}:${field}`;
  const schedShown = (id, field) =>
    schedDraft[draftKey(id, field)] ?? datePart(scheduleOf(id)[field]);
  const typeSchedDate = (id, field) => (rawTyped) => {
    const raw = normalizeDateText(rawTyped);
    setSchedDraft((prev) => ({ ...prev, [draftKey(id, field)]: raw }));
    if (raw === '' || isIsoDate(raw)) updateSchedDate(id, field, raw);
  };
  const pickSchedDate = (id, field, iso) => {
    setSchedDraft((prev) => {
      const next = { ...prev };
      delete next[draftKey(id, field)];
      return next;
    });
    updateSchedDate(id, field, iso);
  };
  const schedFormatBad = (id, field) => {
    const shown = schedShown(id, field);
    return !!shown && !isIsoDate(shown);
  };
  /** 이 단계의 종료가 시작보다 앞인가(단계 «안»의 순서만 본다 — 겹침은 정상이다). */
  const schedOrderBad = (id) => {
    const sc = scheduleOf(id);
    return dateTimeOutOfOrder(sc.start, sc.end);
  };
  const schedFieldInvalid = (id, field) =>
    schedFormatBad(id, field) ||
    (field === 'end' && (schedOrderBad(id) || schedPastEndBad(id)));
  /* 켜져 있는 단계만 본다 — 끈 단계는 일정 입력 자체를 감추므로(§5.2.1 OFF 표현)
     거기 남아 있는 옛 값 때문에 진행이 막히면 영문을 알 수 없다. */
  /* PW-1459 §5.1 — 켠 단계는 시작·종료 일시가 «모두» 있어야 3단계를 넘어간다.
     형식·순서만 보던 때에는 날짜 칸을 비워도 「다음」이 눌렸다. */
  const schedEmpty = (id) => {
    const sc = scheduleOf(id);
    return !sc.start || !sc.end;
  };
  const scheduleMissing = enabledRows.some((r) => schedEmpty(r.id));
  /* PW-3226 — «일정 시작일» 칸에 달력에 없는 날·글자를 쳐 둔 채로는 다음으로 못 간다(단계별 일정 칸과 같게). */
  const d0Bad = !!d0Draft && !isIsoDate(d0Draft);
  const scheduleValid =
    !d0Bad &&
    !scheduleMissing &&
    enabledRows.every(
      (r) =>
        !schedFormatBad(r.id, 'start') &&
        !schedFormatBad(r.id, 'end') &&
        !schedOrderBad(r.id) &&
        !schedPastEndBad(r.id),
    );

  /* ── PW-536 일정 시작일(D0) ─────────────────────────────────────────────
     화면에 보이는 단계 중 「직접 수정」인 것만 센다. 꺼졌다 켜졌다 하며 목록에서
     빠진 옛 단계까지 세면 「현재 N개」가 화면과 안 맞는다. */
  const dirtyShown = displayPhases
    // [PW-2078] 고정 단계는 어차피 다시 배치되지 않으니 «직접 수정해 보호 중»으로 세지 않는다.
    .filter((p) => scheduleDirty.includes(p.id) && !isFixedPhase(p.id))
    .map((p) => p.id);
  const d0Shown = d0Draft ?? scheduleStart;
  /**
   * 일정 시작일을 확정한다.
   *
   * 이 컴포넌트의 일정은 «직접 고친 값(schedule) > 프리셋 > D0 기준 기본 배치» 순으로
   * 읽히므로, D0 만 바꾸면 직접 고치지 않은 단계는 저절로 다시 깔린다. 그래서
   * 「예」에는 따로 할 일이 없고, **「아니오」(전부 유지)일 때만** 지금 보이는 날짜를
   * 굳혀 둔다 — 굳히지 않으면 새 기준점으로 밀려 버린다.
   */
  const commitScheduleStart = (iso) => {
    if (!isIsoDate(iso) || iso === scheduleStart) {
      // 비우거나 반쪽인 값은 무시하고 직전 값을 유지한다(§5.2.1-A 엣지 「D0를 비움」).
      setScheduleStartTouched(true);
      setScheduleStartRaw(isIsoDate(iso) ? iso : scheduleStart);
      return;
    }
    setScheduleStartTouched(true);
    setScheduleStartRaw(iso);
    if (dirtyShown.length === 0) return; // 보호할 것이 없으면 묻지 않고 다시 깐다
    /* 보호된 단계가 있으면 한 번 묻는다. 「그대로 두기」를 고를 수 있어야 하므로
       지금 보이는 날짜를 함께 들고 간다 — 기준점이 바뀐 뒤에는 다시 못 만든다. */
    setPendingRebase({
      count: dirtyShown.length,
      frozen: Object.fromEntries(
        displayPhases.map((ph) => [ph.id, scheduleOf(ph.id)]),
      ),
      ids: displayPhases.map((ph) => ph.id),
    });
  };
  /** 「그대로 두기」 — 지금 날짜를 굳힌다. 굳히지 않으면 새 기준점으로 밀린다. */
  const keepScheduleAsIs = () => {
    if (!pendingRebase) return;
    setSchedule(pendingRebase.frozen);
    setScheduleDirty(pendingRebase.ids);
    setPendingRebase(null);
  };
  const typeD0 = (rawTyped) => {
    const raw = normalizeDateText(rawTyped);
    setD0Draft(raw);
    if (isIsoDate(raw)) commitScheduleStart(raw);
  };
  const pickD0 = (iso) => {
    setD0Draft(null);
    commitScheduleStart(iso);
  };
  /** PW-2115 — 이 화면에서 손으로 고친 단계(켜진 것만) — «모든 단계에 적용»이 그대로 두는 단계. */
  const handEditedShown = dirtyShown.filter(
    (id) => !seededSchedule.includes(id) && !disabledPhases.has(id),
  );
  /**
   * [PW-1591 J-6] 켜진 단계 전부를 일정 시작일 기준으로 다시 깐다. 결과는 «D0 기준 며칠째»
   * 오프셋(PW-122 프리셋과 같은 값)으로 담는다 — 그래야 배치 뒤 D0 를 바꿔도 모양을 유지한 채 따라간다.
   * PW-2115 — 손으로 고친 단계는 그대로 둔다(«직접 고친 단계는 재배치에서 보호된다»). 그 단계도 순번은
   * 차지한다 — 뒤 단계가 그 자리를 당겨 쓰면 고친 단계와 겹친다. 들어온 일정(seeded)은 새 배치로 바뀐다.
   */
  /* [pivit-work PW-2569] «모든 단계 [N]일씩» — 비우거나 0 이면 1 로 본다(정책 §5.2.1-E). 그 밖에 1~60 정수가
     아니면(61 · -3 · 2.5) 말없이 60·1·2 로 바꾸지 않고 칸 아래 안내 + [적용]을 막는다. */
  const bulkDaysBad = (() => {
    if (bulkDays === '' || Number(bulkDays) === 0) return false;
    const n = Number(bulkDays);
    return !(Number.isInteger(n) && n >= 1 && n <= 60);
  })();
  const applyBulkLayout = () => {
    if (bulkDaysBad) return;
    const n = Math.max(1, Math.min(60, Math.trunc(Number(bulkDays)) || 1));
    const keep = new Set(handEditedShown);
    const offsets = {};
    displayPhases
      // [PW-2078] 고정 단계는 순번에서 빼고 날짜도 바꾸지 않는다(k 는 «고정 단계를 뺀 켜진 단계»의 순번).
      .filter((p) => !disabledPhases.has(p.id) && !isFixedPhase(p.id))
      .forEach((p, k) => {
        const startDay = bulkMode === 'same' ? 0 : k * n;
        offsets[p.id] = {
          startDay,
          startTime: DEFAULT_TIME.start,
          endDay: startDay + n - 1,
          endTime: DEFAULT_TIME.end,
        };
      });
    setPresetOffsets(offsets);
    const kept = (id) => keep.has(id) || isFixedPhase(id);
    setScheduleDirty((prev) => prev.filter((id) => keep.has(id)));
    setSeededSchedule([]);
    setSchedule((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => kept(id))));
    setSchedDraft((prev) =>
      Object.fromEntries(Object.entries(prev).filter(([key]) => keep.has(key.split(':')[0]))),
    );
    setPendingBulk(null);
  };
  /**
   * 손으로 고친 단계가 있으면 그 이름을 확인 창에 보이고, 없으면 바로 배치한다.
   * [PW-2137] 켜진 단계가 전부 이미 시작했거나 끝났으면 바꿀 날짜가 없다 — 눌러도 화면이 그대로라
   * 버튼이 고장 난 것처럼 보였다. 배치하지 않고 그 이유를 버튼 아래 한 줄로 알린다.
   */
  const requestBulkLayout = () => {
    const movable = displayPhases.filter((p) => !disabledPhases.has(p.id) && !isFixedPhase(p.id));
    setBulkNothingToMove(movable.length === 0);
    if (movable.length === 0) return;
    if (handEditedShown.length > 0) {
      setPendingBulk(
        handEditedShown.map((id) => phaseName(displayPhases.find((p) => p.id === id))),
      );
    } else applyBulkLayout();
  };
  /* 지난 날짜 판정은 **날짜 기준**이다. 시각까지 비교하면 오늘 09:00 시작 단계가
     오전에 이미 경고로 뜬다(§5.2.1-A 「과거 날짜」). 차단하지는 않는다.

     [PW-614] 판정을 여기 인라인으로 두었더니, 같은 값을 고치는 «일정 수정 창»에는
     그 판정이 아예 없는 채로 남았다(정책 §5.2.1-B 「같은 값을 두 화면이 다르게 보이면
     그 자체가 버그」). 공용 모듈로 옮겨 두 화면이 같은 함수를 쓴다. */
  const isPastPhase = (id) => isPastScheduleStart(scheduleOf(id).start);
  /**
   * [PW-1461 · 정책 §5.10.3] 오픈한 사이클에서 «연 순간엔 시작 전이던» 평가지 단계가 고친
   * 날짜로 시작되게 되면, 저장하는 순간 그 단계 평가지가 잠긴다 — 일정 수정 창과 같은 경고다.
   * 이미 시작된 단계는 이미 잠겨 있어 새로 알릴 것이 없다.
   */
  const startReached = (start) =>
    typeof isScheduleStartReached === 'function'
      ? isScheduleStartReached(start)
      : isPastScheduleStart(start);
  const willLockOnSave = (id) =>
    openedManage &&
    phaseHasTemplate(id) &&
    !startReached(initialSeq?.schedule?.[id]?.start) &&
    startReached(scheduleOf(id).start);
  /**
   * [PW-529 · 정책 §5.2.1-B 하한] 받는 사람이 0명인 리마인더가 하나라도 있으면 막는다.
   *
   * 당사자 고정이 풀린 뒤로는 self·leader·hr 을 «전부» 끌 수 있게 됐다. 그대로 저장하면
   * 예약해 둔 리마인더가 아무에게도 안 가는데, 화면에는 멀쩡히 한 줄로 남아 있어
   * 「보내기로 해 뒀다」로 읽힌다. 켠 단계만 본다 — 끈 단계는 리마인더 칸 자체가 안 보인다.
   */
  const reminderRecipientCount = (pid, rm) => {
    const selfOn = isSelfTargetOn(rm.targets);
    const responderRole = PHASE_RESPONDER_ROLE[phaseBaseId(pid)] ?? 'member';
    const cc = ['leader', 'hr'].filter(
      (id) => rm.targets?.[id] && !(selfOn && responderRole === id),
    ).length;
    return (selfOn ? 1 : 0) + cc;
  };
  /* [pivit-work PW-2569 · 정책 §5.2.1 «D-오프셋 0~60»] 칸은 적은 값을 그대로 둔다 — 0~60 밖·빈 칸을 말없이
     고치지 않고 패널에 안내를 띄우며 [다음]·저장을 막는다. 값이 없는 옛 리마인더(서버가 0 으로 본다)는 막지 않는다. */
  const reminderOffsetOk = (rm) =>
    rm.offset === undefined ||
    (Number.isInteger(rm.offset) && rm.offset >= REMINDER_OFFSET_MIN && rm.offset <= REMINDER_OFFSET_MAX);
  const remindersOffsetBad = enabledRows.some((r) => remindersOf(r.id).some((rm) => !reminderOffsetOk(rm)));
  const remindersValid = enabledRows.every((r) =>
    remindersOf(r.id).every((rm) => reminderRecipientCount(r.id, rm) > 0 && reminderOffsetOk(rm)),
  );

  // §5.2.1 리마인더 편집
  /* [PW-1066] 새로 더한 리마인더는 곧바로 패널을 연다 — 목록에는 입력칸이 없어서, 안 열면
     기본값(D-1 · 09:00 · 이메일)으로 조용히 한 줄이 늘 뿐 무엇이 잡혔는지 확인할 자리가 없다. */
  const addReminder = (pid) => {
    // [PW-2089] 새 줄도 회사 기본값 — 종전 «이메일만 켜진 새 줄»을 바꾼다(D-1 이면 이메일+Slack).
    const rm = withCompanyDefaults(makeReminder(1, ['email']), companyRemind);
    setReminders((r) => ({ ...r, [pid]: [...remindersOf(pid), rm] }));
    setRmEdit({ pid, rid: rm.id, from: rm.channels });
  };
  const removeReminder = (pid, rid) =>
    setReminders((r) => ({ ...r, [pid]: remindersOf(pid).filter((x) => x.id !== rid) }));
  const updateReminder = (pid, rid, field, value) =>
    setReminders((r) => ({
      ...r,
      [pid]: remindersOf(pid).map((x) => (x.id === rid ? { ...x, [field]: value } : x)),
    }));
  const patchReminder = (pid, rid, fn) =>
    setReminders((r) => ({
      ...r,
      [pid]: remindersOf(pid).map((x) => {
        if (x.id !== rid) return x;
        const p = fn(x);
        // [PW-2089 §5.2.1-F] 받는 사람을 고치면 그 축만 «이 사이클만»
        return p.targets
          ? { ...x, ...p, inherit: markAxisChanged(x.inherit, 'targets') }
          : { ...x, ...p };
      }),
    }));
  /** [PW-2089 §5.2.1-F] 축 하나를 회사 기본값으로 되돌린다. 확인 창 없음(되돌릴 수 있다). */
  const resetReminderAxis = (pid, rid, axis) =>
    setReminders((r) => ({
      ...r,
      [pid]: remindersOf(pid).map((x) => {
        if (x.id !== rid) return x;
        const inherit = {
          ...(x.inherit ?? {}),
          [axis]: true,
          unsaved: { ...(x.inherit?.unsaved ?? {}), [axis]: false },
        };
        if (axis === 'channels') {
          return { ...x, channels: companyRemindChannels(x.offset, companyRemind), inherit };
        }
        // F4 — 당사자가 다시 켜지면(꺼지면) 문구 후보도 독촉형(현황 보고)으로 함께 옮긴다.
        const selfWas = x.targets?.self !== false;
        const selfNext = companyRemind.targets.self;
        return {
          ...x,
          targets: { ...(x.targets ?? {}), ...companyRemind.targets },
          inherit,
          ...(selfWas !== selfNext ? { message: migrateTemplate(messageOf(x), !selfNext) } : null),
        };
      }),
    }));
  const toggleChannel = (pid, rid, ch) =>
    setReminders((r) => ({
      ...r,
      [pid]: remindersOf(pid).map((x) => {
        if (x.id !== rid) return x;
        const has = x.channels.includes(ch);
        if (has && x.channels.length === 1) return x; // 최소 1채널 유지
        return {
          ...x,
          channels: has ? x.channels.filter((c) => c !== ch) : [...x.channels, ch],
          // [PW-2089 §5.2.1-F] 채널 칩을 누르면 채널 축만 «이 사이클만»
          inherit: markAxisChanged(x.inherit, 'channels'),
        };
      }),
    }));

  /**
   * [PW-1013] 리마인더 칸의 «물어보고 진행» — 브라우저 기본 확인 창(`window.confirm`) 대신 공용
   * 확인 창을 띄운다. 기본 창은 앱 모양과 다르고, 창 위 창 순서·Esc 규칙 밖에 있다.
   * `Promise<boolean>` 이라 호출부는 예전 `window.confirm` 자리에 `await` 만 붙인다.
   */
  const [pendingAsk, setPendingAsk] = useState(null); // { title, testId, resolve }
  const askConfirm = (title, testId) =>
    new Promise((resolve) => setPendingAsk({ title, testId, resolve }));
  const answerAsk = (ok) => {
    pendingAsk?.resolve(ok);
    setPendingAsk(null);
  };
  // Esc 는 공용 확인 창이 onCancel(= answerAsk(false))로 받는다 (pivit-work PW-2705).

  /**
   * [PW-529] 당사자 해제 확인 — 소비 측이 넘긴 확인 모달을 쓰고, 없으면 공용 확인 창.
   * `Promise<boolean>` 으로 통일해 호출부가 한 모양으로 `await` 한다.
   */
  const confirmSelfOff = async () =>
    onConfirmSelfOff
      ? Boolean(await onConfirmSelfOff())
      : askConfirm(L.reminderSelfOffConfirm, 'evc-wiz-reminder-selfoff');

  // ── 리마인더 문구 [PW-435 ⑤⑥] ────────────────────────────────────────────
  /** 구 형태(`email.{subject,body}`)로 저장된 것도 여기서 `message` 로 읽는다. */
  const messageOf = (rm) => normalizeReminder(rm)?.message ?? EMPTY_MESSAGE;
  /* [PW-626] 「나에게 테스트 발송」 결과 — «단계 + 리마인더 id» 별. 문구를 고치면 지운다(아래 patchMessage).
     🔴 리마인더 id 만으로 가르면 안 된다 — 기본 리마인더는 단계마다 같은 id 로 깔려서, 셀프 리뷰에서
     보낸 결과가 다른 단계의 첫 리마인더에도 똑같이 뜬다(2026-09-22 브라우저에서 실제로 봤다). */
  const testKey = rmKey;
  const [testBusy, setTestBusy] = useState(() => new Set());
  const [testResult, setTestResult] = useState({});
  const clearTestResult = (key) =>
    setTestResult((prev) => {
      if (!(key in prev)) return prev;
      const n = { ...prev };
      delete n[key];
      return n;
    });
  const patchMessage = (pid, rid, patch) => {
    patchReminder(pid, rid, (r) => ({ message: { ...messageOf(r), ...patch }, email: {} }));
    // [PW-626] 방금 받은 테스트와 고친 문구가 달라진다 — 「보냈습니다」를 남기지 않는다.
    clearTestResult(testKey(pid, rid));
  };
  /**
   * 템플릿 전환. **커스텀으로 바꾸는 순간** 그 단계의 가장 최근 저장 문구를 채운다
   * ([PW-435 ⑥] "커스텀 선택시 이전에 저장된 문구가 계속 보이면 좋을 듯함").
   * 🔴 이미 쓰던 내용이 있으면 덮지 않는다 — 작성 중이던 글을 지우는 쪽이 더 큰 손해다.
   */
  const setMessageTemplate = (pid, rm, template) => {
    const cur = messageOf(rm);
    if (template !== 'custom' || cur.subject || cur.body) {
      patchMessage(pid, rm.id, { template });
      return;
    }
    // 못 불러온 상태에서는 프리필하지 않는다 — 「없어서 비었다」로 단정하는 셈이다.
    const last = savedMessagesStatus === 'ready' ? savedForPhase(pid)[0] : null;
    patchMessage(pid, rm.id, {
      template,
      subject: last?.subject ?? '',
      body: last?.body ?? '',
    });
  };
  /** 이 «단계» 의 저장 문구만, 최근 저장순. 다른 단계 문구는 섞지 않는다.
      [PW-1594] 하향 차수 단계(`leader_2` …)는 하향 문구를 같이 쓴다 — 저장도 `leader` 로 한다. */
  const savedForPhase = (pid) =>
    (savedMessages ?? [])
      .filter((m) => phaseBaseId(m.phaseId) === phaseBaseId(pid))
      .slice()
      .sort((a, b) => String(b.savedAt ?? '').localeCompare(String(a.savedAt ?? '')));
  const loadSavedMessage = async (pid, rm, savedId) => {
    if (!savedId) return;
    const m = savedForPhase(pid).find((x) => x.id === savedId);
    if (!m) return;
    const cur = messageOf(rm);
    // 작성 중이던 글이 있으면 확인하고 바꾼다.
    if ((cur.subject || cur.body)
      && !(await askConfirm(L.reminderSavedOverwrite, 'evc-wiz-reminder-saved-overwrite'))) return;
    patchMessage(pid, rm.id, { subject: m.subject ?? '', body: m.body ?? '' });
  };
  const saveCurrentMessage = async (ph, rm) => {
    if (!onSaveMessage) return;
    const cur = messageOf(rm);
    const name = window.prompt(L.reminderSavePrompt, fill(L.reminderSaveNameDefault, { phase: phaseName(ph) }));
    if (!name || !name.trim()) return;
    const dup = savedForPhase(ph.id).find((m) => m.name === name.trim());
    if (dup && !(await askConfirm(L.reminderSaveDuplicate, 'evc-wiz-reminder-save-duplicate'))) return;
    try {
      await onSaveMessage({
        id: dup?.id ?? null,
        phaseId: phaseBaseId(ph.id),
        name: name.trim(),
        subject: cur.subject ?? '',
        body: cur.body ?? '',
      });
    } catch {
      // 저장 실패가 작성 중 문구를 날리면 안 된다. 화면은 그대로 둔다.
    }
  };

  /**
   * AI 문구 다듬기 [PW-435 ⑥ · PW-530 ①]. **누를 때만** 돈다(자동 실행 없음).
   * 결과는 본문에 바로 쓰지 않고 「미확인」 초안으로 보관한다 — [적용]을 눌러야
   * 본문이 바뀐다.
   *
   * 🔴 PW-530 ① — 키가 «리마인더 id» 였다. 그러면 한 리마인더 안에 편집할 칸이 둘일 때
   * (공통 문구 + 슬랙 전용 문구) **뒤에 다듬은 것이 앞의 초안을 덮어쓴다.** 이메일
   * 초안을 아직 [적용]하지 않은 채 슬랙을 다듬으면 앞의 결과가 소리 없이 사라지는
   * 것이다. 키를 «리마인더 id + 칸» 으로 넓혀 둘이 공존하게 한다.
   */
  const [aiDraft, setAiDraft] = useState({});
  const reminderLifecycle = useAiDraftLifecycle('eval_reminder_polish', Object.entries(aiDraft).map(([key, draft]) => ({
    key, original: JSON.stringify({ subject: draft.subject, body: draft.body }),
    text: JSON.stringify({ subject: draft.subject, body: draft.body }), confirmed: false, revision: draft,
  })));
  const [aiBusy, setAiBusy] = useState(() => new Set());
  const [aiError, setAiError] = useState(() => new Set());
  const [aiNotice, setAiNotice] = useState({});
  const markSet = (setter, key, on) =>
    setter((prev) => {
      const n = new Set(prev);
      if (on) n.add(key);
      else n.delete(key);
      return n;
    });
  const clearAiDraft = (key) =>
    setAiDraft((prev) => {
      const n = { ...prev };
      delete n[key];
      return n;
    });
  /**
   * 한 리마인더 안의 «편집 칸» 정의 [PW-530 ①].
   *
   * 이메일 칸과 슬랙 전용 칸은 도구가 같아야 한다 — 어니스트: "슬랙은 다른 문구
   * 보내기로 할 때 별도 변수 삽입과 AI 문구 다듬기 기능이 없는데, 동일한 기능을
   * 제공하는 거라면 넣어 두면 좋을 것 같아요." 다른 것은 **제목의 유무** 하나뿐이라
   * 그것만 데이터로 가른다(슬랙 메시지에는 제목 개념이 없다).
   */
  const MSG_SLOTS = {
    email: { field: 'body', hasSubject: true },
    slack: { field: 'slackBody', hasSubject: false },
  };
  const slotKey = (pid, rid, slot) => `${rmKey(pid, rid)}::${slot}`;
  const runAiPolish = async (ph, rm, slot = 'email') => {
    if (!onPolishMessage) return;
    const conf = MSG_SLOTS[slot];
    const cur = messageOf(rm);
    const key = slotKey(ph.id, rm.id, slot);
    const curSubject = conf.hasSubject ? cur.subject ?? '' : '';
    const curBody = cur[conf.field] ?? '';
    const selfTargeted = isSelfTargetOn(rm.targets);
    markSet(setAiBusy, key, true);
    markSet(setAiError, key, false);
    setAiNotice((prev) => (prev[key] ? { ...prev, [key]: null } : prev));
    try {
      const out = await onPolishMessage({
        phaseId: phaseBaseId(ph.id),
        phaseName: phaseName(ph),
        // 슬랙에는 제목이 없다 — 빈 제목을 «보내» 두면 AI 가 제목을 지어내 돌려주고,
        // 그 제목은 붙일 자리가 없어 조용히 버려진다. 아예 보내지 않는다.
        channel: slot,
        subject: curSubject,
        body: curBody,
        // PW-3075 ② — 당사자를 끈 리마인더는 리더·HR 이 받는 현황 보고다(§5.2.1-B). 알리지 않으면
        // AI 가 «미제출 N명» 글을 당사자 독촉으로 바꾼다.
        selfTargeted,
      });
      if (!out) {
        markSet(setAiError, key, true);
        return;
      }
      if (out.notice) {
        setAiNotice((prev) => ({ ...prev, [key]: out.notice }));
        return;
      }
      // 치환 변수가 원본과 달라졌으면 경고를 붙인다 — AI 가 {link} 를 지우면
      // 받는 사람이 갈 곳을 잃고, 없던 변수를 지어내면 치환되지 않은 채 나간다.
      const varsOk = sameVars(
        `${curSubject} ${curBody}`,
        `${conf.hasSubject ? out.subject ?? '' : ''} ${out.body ?? ''}`,
      );
      // PW-3075 — 누른 때의 «당사자» 켬/끔을 함께 적는다. 그 뒤 당사자를 바꾸면 그 초안은 다른 받는 사람에게 쓴 글이다.
      setAiDraft((prev) => ({ ...prev, [key]: { ...out, slot, varsOk, selfTargeted } }));
    } catch (e) {
      // 🔴 AI 실패가 리마인더 저장·사이클 진행을 막지 않는다(§9 절대규칙).
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(e)) markSet(setAiError, key, true);
    } finally {
      markSet(setAiBusy, key, false);
    }
  };
  const applyAiDraft = (pid, rid, slot = 'email') => {
    const conf = MSG_SLOTS[slot];
    const key = slotKey(pid, rid, slot);
    const d = aiDraft[key];
    if (!d) return;
    const patch = { [conf.field]: d.body ?? '' };
    if (conf.hasSubject) patch.subject = d.subject ?? '';
    reminderLifecycle.adopt(key, JSON.stringify({ subject: d.subject, body: d.body }));
    patchMessage(pid, rid, patch);
    clearAiDraft(key);
  };

  /**
   * 「나에게 테스트 발송」 [PW-626] — 리마인더별 진행·결과.
   *
   * 결과는 **그 리마인더 자리에** 남긴다. 문구를 고치면 방금 받은 것과 지금 문구가 달라지므로
   * 결과를 지운다(`patchMessage` 가 부른다) — 남겨 두면 「보냈습니다」가 고친 뒤의 문구를
   * 가리키는 것처럼 읽힌다.
   */
  const runTestSend = async (ph, rm) => {
    if (!onTestSendMessage) return;
    const key = testKey(ph.id, rm.id);
    markSet(setTestBusy, key, true);
    clearTestResult(key);
    let out = null;
    let quiet = false;
    let failText = L.reminderTestFailed;
    try {
      out = await onTestSendMessage({
        phaseId: phaseBaseId(ph.id),
        phaseName: phaseName(ph),
        cycleName: name.trim(),
        schedule: scheduleOf(ph.id),
        reminder: normalizeReminder(rm),
      });
    } catch (e) {
      // 🔴 보조 기능 실패가 위자드를 넘어뜨리지 않는다 — 그 자리에서만 말한다.
      // 앱이 이미 알린 실패(이용 정지 등)는 «보내지 못했다» 줄을 겹쳐 쓰지 않는다(pivit-work PW-2907).
      quiet = isNotifiedFailure(e);
      failText = appFailureText(e, L.reminderTestFailed);
      out = null;
    } finally {
      markSet(setTestBusy, key, false);
    }
    if (quiet) return;
    setTestResult((prev) => ({
      ...prev,
      [key]: out && Array.isArray(out.lines) ? { lines: out.lines } : { failed: failText },
    }));
  };

  /**
   * 고를 수 있는 슬랙 채널 [PW-530 ④].
   *
   * 🔴 **못 읽었을 때 데모 목록으로 떨어지지 않는다.** 그러면 그 조직에 없는
   * `#performance-review` 를 고르게 되고, 리마인더는 «있지도 않은 채널» 로 발송을
   * 시도한다. 조회 실패·미연결은 «목록 없음 + 직접 입력» 이 정직한 상태다.
   * prop 자체를 안 넘긴 경우(= design-page 데모)에만 예시 목록을 쓴다.
   */
  const channelOptions = useMemo(() => {
    if (slackChannels == null) return SLACK_CHANNELS;
    const seen = new Set();
    const out = [];
    for (const c of slackChannels) {
      const name = normalizeChannel(c);
      if (!name || seen.has(name)) continue;
      seen.add(name);
      out.push(name);
    }
    return out;
  }, [slackChannels]);

  /**
   * 「받는 사람이 볼 모습」에서 리마인더마다 보고 있는 채널 [PW-1125].
   *
   * 종전(PW-530 2차)에는 켠 채널마다 상자를 쌓고 [샘플 닫기]로 접게 했다. 한 상자 + 탭으로
   * 바꾸면서 접을 까닭이 없어져 그 길은 뺐다 — 탭 하나가 상자 하나 몫의 자리만 쓴다.
   * 고른 적 없으면 켠 채널 중 첫째(이메일 먼저). 고른 채널을 끄면 남은 채널로 그린다.
   */
  const [sampleTab, setSampleTab] = useState(() => ({}));
  const activeSampleCh = (pid, rm) => {
    const on = CHANNEL_RENDER.map((c) => c.id).filter((id) => rm.channels.includes(id));
    const picked = sampleTab[rmKey(pid, rm.id)];
    return on.includes(picked) ? picked : on[0] ?? null;
  };

  /**
   * 문구 편집 도구 한 벌 — 변수 칩 · AI 다듬기 · 미확인 초안 카드 [PW-530 ①].
   *
   * 이메일 본문과 슬랙 전용 본문이 **같은 부품**을 쓴다. 종전에는 이 마크업이
   * `template === 'custom'` 분기 안에 한 벌만 인라인으로 있어서, 슬랙 전용 칸에는
   * 도구가 하나도 없었다. 갈리는 것은 «제목이 있는가» 뿐이므로 `MSG_SLOTS` 가 그것만
   * 데이터로 갖고 마크업은 하나로 둔다 — 두 벌로 두면 한쪽만 고치는 어긋남이 생긴다.
   *
   * `extraActions` 는 그 칸에만 있는 버튼(이메일 칸의 [이 문구 저장])이다. 저장 문구는
   * 제목+본문 한 벌이라 슬랙 전용 본문에는 담을 자리가 없다.
   */
  const renderMessageTools = (ph, rm, i, slot, extraActions = null) => {
    const conf = MSG_SLOTS[slot];
    const key = slotKey(ph.id, rm.id, slot);
    const sfx = slot === 'email' ? '' : `-${slot}`;
    const msg = messageOf(rm);
    const value = msg[conf.field] ?? '';
    // PW-3075 — 다듬은 뒤 «당사자»를 바꿨으면 그 초안은 보이지 않는다(독촉 글이 현황 보고에 [적용]되지 않게). 되돌리면 다시 보인다.
    const rawDraft = aiDraft[key];
    const draft =
      rawDraft && rawDraft.selfTargeted !== undefined && rawDraft.selfTargeted !== isSelfTargetOn(rm.targets)
        ? null
        : rawDraft;
    const busy = aiBusy.has(key);
    const canPolish = conf.hasSubject ? !!value || !!msg.subject : !!value;
    const slotVars = varsFor(rm.targets);
    return (
      <>
        <div className="evc-rm-vars">
          <span className="evc-rm-vars-label">{L.reminderVarInsert}</span>
          {slotVars.map((v) => {
            /* [PW-530 ②] 뜻·예시가 i18n 에 없으면 이름만 그린다 — 설명이 빠졌다고
               칩이 사라지거나 `undefined` 가 보이면 안 된다. */
            const label = L[v.labelKey];
            const desc = L[v.descKey];
            const sample = sampleValueOf(v, L, phaseName(ph));
            const hint = desc
              ? sample
                ? `${v.token}: ${desc} · ${L.reminderVarEg} ${sample}`
                : `${v.token}: ${desc}`
              : v.token;
            return (
              <Tooltip key={v.token} content={hint}>
                <button
                  type="button"
                  /* [PW-530 2차] 사람 말 이름이 있으면 «이름 + 작은 토큰» 병기.
                     이름이 없으면 종전처럼 토큰만 — 문안이 빠져도 칩은 살아 있다. */
                  className={`evc-rm-var${label ? ' is-labeled' : ''}`}
                  aria-label={label ? `${label}, ${hint}` : hint}
                  onClick={() =>
                    patchMessage(ph.id, rm.id, {
                      [conf.field]: (messageOf(rm)[conf.field] ?? '') + v.token,
                    })}
                  data-testid={`evc-rm-var${sfx}-${ph.id}-${i}-${v.token.slice(1, -1)}`}
                >
                  {label ? (
                    <>
                      {label}
                      <span className="evc-rm-var-tok">{v.token}</span>
                    </>
                  ) : (
                    v.token
                  )}
                </button>
              </Tooltip>
            );
          })}
        </div>
        {/* [PW-1125] 「이 문구에 쓴 변수」 줄은 뺐다 — 바로 아래 「받는 사람이 볼 모습」이
            쓴 변수를 같은 예시 값으로 채워 늘 보여 준다. 두 자리가 같은 일을 했다. */}
        {/* [PW-435 ⑥] AI 다듬기·저장. AI 는 **누를 때만** 돈다(자동 실행 없음).
            [PW-1125] 입력칸 바로 아래 오른쪽 한 줄. */}
        <div className="evc-rm-msg-actions is-end">
          {onPolishMessage && (
            <Tooltip content={canPolish ? L.reminderAiHint : L.reminderAiEmptyHint}>
              <button
                type="button"
                className="evc-rm-ai"
                disabled={!canPolish || busy}
                aria-busy={busy || undefined}
                onClick={() => void runAiPolish(ph, rm, slot)}
                data-testid={`evc-rm-ai${sfx}-${ph.id}-${i}`}
              >
                {busy ? <span className="dp-busy-inline"><Spinner size={12} />{L.reminderAiBusy}</span> : L.reminderAiPolish}
              </button>
            </Tooltip>
          )}
          {extraActions}
        </div>
        {aiError.has(key) && (
          <p className="evc-rm-ai-error" data-testid={`evc-rm-ai-error${sfx}-${ph.id}-${i}`}>
            {L.reminderAiFailed}
          </p>
        )}
        {aiNotice[key] && (
          <div data-testid={`evc-rm-ai-notice${sfx}-${ph.id}-${i}`}>{aiNotice[key]}</div>
        )}
        {/* AI 초안 = 미확인(노랑). [적용] 전에는 본문을 건드리지 않는다. */}
        {draft && (
          <div className="evc-rm-ai-draft" data-testid={`evc-rm-ai-draft${sfx}-${ph.id}-${i}`}>
            <div className="evc-rm-ai-draft-head">
              {L.reminderAiDraftTitle}
              <StatusBadge className="evc-mode-badge is-warn">{L.reminderAiUnconfirmed}</StatusBadge>
            </div>
            {!draft.varsOk && (
              <p className="evc-rm-ai-warn" data-testid={`evc-rm-ai-varwarn${sfx}-${ph.id}-${i}`}>
                {L.reminderAiVarWarn}
              </p>
            )}
            <div className="evc-rm-preview-body">
              {/* 슬랙 초안에는 제목 줄을 그리지 않는다 — 슬랙에 제목이 없어서
                  보낸 적도 받은 적도 없는 값이다. */}
              {/* PW-3075 — 원문 제목이 비었으면 다듬기도 제목을 만들지 않는다. 빈 «제목» 머리만 남으면 본문이 제목처럼 읽힌다.
                  원문에 제목이 있었는데 비어 돌아온 것은 [적용] 하면 지워지는 값이라 그대로 보인다. */}
              {conf.hasSubject && (draft.subject || msg.subject) && (
                <div><strong>{L.reminderEmailSubject}</strong> {draft.subject}</div>
              )}
              <div className="evc-rm-ai-draft-body">{draft.body}</div>
            </div>
            <div className="evc-rm-ai-actions">
              <button
                type="button"
                className="evc-btn is-primary is-sm"
                onClick={() => applyAiDraft(ph.id, rm.id, slot)}
                data-testid={`evc-rm-ai-apply${sfx}-${ph.id}-${i}`}
              >
                {L.reminderAiApply}
              </button>
              <button
                type="button"
                className="evc-btn is-ghost is-sm"
                onClick={() => clearAiDraft(key)}
                data-testid={`evc-rm-ai-discard${sfx}-${ph.id}-${i}`}
              >
                {L.reminderAiDiscard}
              </button>
            </div>
          </div>
        )}
      </>
    );
  };

  /**
   * 「받는 사람이 볼 모습」 샘플 — **한 채널** 의 상자 하나 [PW-530 ③ · PW-1125].
   *
   * 채널마다 **그 채널의 렌더링 규칙대로** 그린다(정책 §5.2.1 「채널별 렌더링 안내」):
   * 이메일은 제목 → 본문 → 버튼, 슬랙은 굵은 첫 줄 → 메시지 → 링크.
   *
   * 🔴 [PW-1125] 종전에는 켠 채널마다 상자를 하나씩 쌓아, 기본 템플릿의 읽기 전용 미리보기까지
   * 같은 글이 세 번 나왔다. 상자는 하나이고 어느 채널을 그릴지는 위 탭이 정한다(`ch`).
   *
   * 슬랙 전용 문구가 켜져 있으면 슬랙 쪽은 그 문구로 그린다 — 안 그러면 「따로 쓴 글」과
   * 「샘플」이 어긋나 샘플을 믿을 수 없게 된다.
   */
  const renderMessageSample = (ph, rm, i, ch) => {
    const msg = messageOf(rm);
    const tpl =
      MESSAGE_TEMPLATE_PREVIEW[previewTemplateKey(ph.id, msg.template ?? 'default')] ??
      MESSAGE_TEMPLATE_PREVIEW.default;
    const isCustom = msg.template === 'custom';
    const base = {
      subject: isCustom ? msg.subject ?? '' : tpl.subject,
      body: isCustom ? msg.body ?? '' : tpl.body,
      cta: isCustom ? '' : tpl.cta,
    };
    const f = (t) => fillSampleVars(t, L, phaseName(ph));
    if (ch === 'email') {
      return (
        <div className="evc-rm-preview-body" data-testid={`evc-rm-sample-email-${ph.id}-${i}`}>
          <div><strong>{L.reminderEmailSubject}</strong> {f(base.subject) || L.reminderSampleEmpty}</div>
          <div><strong>{L.reminderEmailBody}</strong> {f(base.body) || L.reminderSampleEmpty}</div>
          {base.cta && <div className="evc-rm-preview-cta">[{L.reminderEmailCta}] {f(base.cta)}</div>}
        </div>
      );
    }
    /*
     * 🔴 슬랙 본문의 세 갈래 [PW-530 2차].
     *  (a) 전용 문구를 안 켰다      → 공통 본문이 나간다
     *  (b) 켰고 내용이 있다          → 그 문구가 나간다
     *  (c) 켰는데 비어 있다          → 공통 본문이 나간다 **(기획서 §5.2.1 엣지: 폴백)**
     * (c) 를 (a) 와 같은 화면으로 그리면 「슬랙 자리에 이메일 미리보기가 나왔다」로
     * 읽힌다(어니스트 2026-09-07). 폴백을 없애는 것이 아니라 **폴백을 말하게** 한다.
     */
    const slackFellBack = !!msg.slackSeparate && !(msg.slackBody ?? '').trim();
    const slackBody =
      msg.slackSeparate && (msg.slackBody ?? '').trim() ? msg.slackBody : base.body;
    return (
      <div className="evc-rm-preview-body" data-testid={`evc-rm-sample-slack-${ph.id}-${i}`}>
        {/* 전용 문구를 쓸 때만 이름표를 단다 — 공통 문구일 때는 탭이 이미 「슬랙」이라고 말한다. */}
        {msg.slackSeparate && (
          <span className="evc-rm-preview-ch" data-testid={`evc-rm-sample-ch-slack-${ph.id}-${i}`}>
            {L[slackFellBack ? 'reminderSampleChSlackOwnEmpty' : 'reminderSampleChSlackOwn']}
          </span>
        )}
        {/* 🔴 슬랙은 제목을 «굵은 첫 줄» 로, CTA 를 «링크» 로 그린다(기획서 §5.2.1).
            개인 DM 과 채널 게시가 같은 모양이라 이 한 벌이 두 경우 모두에 대해 참이다.
            전용 문구를 쓰든 아니든 실제 슬랙은 둘 다 붙인다. */}
        {f(base.subject) && (
          <div><strong>{f(base.subject)}</strong></div>
        )}
        <div>{f(slackBody) || L.reminderSampleEmpty}</div>
        {base.cta && (
          /* 이메일은 «버튼», 슬랙은 «링크» 다(§5.2.1). */
          <div className="evc-rm-preview-cta">[{L.reminderSlackCta}] {f(base.cta)}</div>
        )}
        {slackFellBack && (
          <div
            className="evc-rm-preview-note"
            data-testid={`evc-rm-sample-slack-fallback-${ph.id}-${i}`}
          >
            {L.reminderSampleSlackFallback}
          </div>
        )}
      </div>
    );
  };

  /**
   * 「받는 사람이 볼 모습」 칸 전체 [PW-1125] — 머리줄(제목 + [이메일 | 슬랙] 탭) →
   * (슬랙 탭이면) 슬랙 전용 문구 → 상자 하나 → 지금 보는 채널의 렌더링 안내 한 줄.
   *
   * 탭은 두 채널을 다 켰을 때만 선다. 보던 채널을 끄면 남은 채널로 넘어간다 — 고른 값을
   * 따로 고치지 않고 **그릴 때** 켠 채널 안으로 접는다(`activeSampleCh`).
   */
  const renderSampleSection = (ph, rm, i) => {
    const msg = messageOf(rm);
    const ch = activeSampleCh(ph.id, rm);
    const both = rm.channels.includes('email') && rm.channels.includes('slack');
    const render = CHANNEL_RENDER.find((c) => c.id === ch);
    return (
      <div className="evc-rm-sample" data-testid={`evc-rm-sample-${ph.id}-${i}`}>
        <div className="evc-rm-sample-head">
          <span className="evc-rm-preview-tag">
            {/* 덧붙임 말이 비면 « · » 도 그리지 않는다 — 머리가 «미리보기 · » 로 끝나지 않게 */}
            {L.reminderSampleTitle}
            {L.reminderSampleNoteShort ? ` · ${L.reminderSampleNoteShort}` : null}
            {/* 켠 채널마다 어떻게 그려지는지(기획서 §5.2.1, 필수) — 늘 보이던 아래 줄을 이 ⓘ 로 옮겼다
                (PW-2646). 탭이 있으면 지금 보는 탭의 채널, 한 채널이면 그 채널 한 줄. */}
            {render && (
              <EvalHintTip
                text={`${L[render.labelKey]}: ${L[render.descKey]}`}
                testId={`evc-rm-render-${render.id}-${ph.id}-${i}`}
              />
            )}
          </span>
          {both && (
            <SegmentedControl
              ariaLabel={L.reminderSampleTitle}
              value={ch}
              onChange={(next) => setSampleTab((prev) => ({ ...prev, [rmKey(ph.id, rm.id)]: next }))}
              items={CHANNEL_RENDER.map((c) => ({
                value: c.id,
                label: L[c.labelKey],
                testId: `evc-rm-sample-tab-${c.id}-${ph.id}-${i}`,
              }))}
            />
          )}
        </div>
        {/* 슬랙 문구를 따로 쓸 때 — 두 채널을 다 켰을 때만 의미가 있고, [슬랙] 탭 안에 둔다
            [PW-1125]. 이메일 탭에서 이 체크를 보면 이메일 문구를 바꾸는 것처럼 읽힌다. */}
        {both && ch === 'slack' && (
          <div className="evc-rm-slack-sep">
            <Checkbox
              className="evl-promo-row"
              checked={!!msg.slackSeparate}
              onChange={(e) =>
                patchMessage(ph.id, rm.id, { slackSeparate: e.target.checked })}
              data-testid={`evc-rm-slack-sep-${ph.id}-${i}`}
            >
              <span>
                {L.reminderSlackSeparate}
                <span className="evc-rm-dsec-note">{L.reminderSlackSeparateNote}</span>
              </span>
            </Checkbox>
            {msg.slackSeparate && (
              <>
                <TextArea
                  className="evc-rm-field evc-rm-cbody"
                  rows={3}
                  placeholder={L.reminderSlackBodyPh}
                  value={msg.slackBody}
                  onChange={(e) =>
                    patchMessage(ph.id, rm.id, { slackBody: e.target.value })}
                  data-testid={`evc-rm-slack-body-${ph.id}-${i}`}
                />
                {/* [PW-530 ①] 이메일 본문과 **같은 도구**. */}
                {renderMessageTools(ph, rm, i, 'slack')}
              </>
            )}
          </div>
        )}
        {ch && renderMessageSample(ph, rm, i, ch)}
      </div>
    );
  };

  /**
   * 이메일 블록의 참조(CC) 요약 — 켠 참조 대상만, 당사자와 겹치는 역할은 뺀다.
   *
   * ⚠️ [PW-529] 「겹친다」의 판정이 **당사자를 켰을 때만** 성립한다. 당사자를 껐으면
   * 그 역할은 아무 데도 없으므로 참조로 세워야 한다 — 안 그러면 아무도 안 받는다.
   */
  const ccSummary = (pid, rm) => {
    const selfOn = isSelfTargetOn(rm.targets);
    const names = REMINDER_TARGETS.filter(
      (t) =>
        t.id !== 'self' &&
        rm.targets?.[t.id] &&
        !(selfOn && PHASE_RESPONDER_ROLE[phaseBaseId(pid)] === t.id),
    ).map((t) => L[t.labelKey]);
    return names.length ? names.join(' · ') : L.reminderEmailCcNone;
  };

  /**
   * [PW-1066] 리마인더 하나를 두고 목록 줄과 오른쪽 패널이 함께 쓰는 판정.
   * 목록 줄에도 경고를 띄우므로(패널을 안 열면 모르는 채로 넘어간다) 두 자리가 한 계산을 쓴다.
   */
  const reminderFacts = (ph, rm) => {
    // 구 형태(email.{subject,body})로 저장된 것도 여기서 message 로 읽는다.
    const msg = messageOf(rm);
    /* [PW-529 · 정책 §5.2.1-B] 당사자를 껐는가에 따라 셋이 함께 갈린다 —
       중복 억제 · 문구 후보 · 슬랙 @멘션. 한 자리에서 계산해 내려보낸다. */
    const selfOn = isSelfTargetOn(rm.targets);
    const responderRole = PHASE_RESPONDER_ROLE[phaseBaseId(ph.id)] ?? 'member';
    // ⚠️ 「이미 당사자에 포함」이라는 억제는 **당사자를 켰을 때만** 성립한다.
    //    구 규칙(역할만 비교)을 그대로 두면 하향 리뷰에서 당사자(리더)를 껐을 때
    //    +리더 도 비활성이라 **아무도 받지 않는** 리마인더가 만들어진다.
    const dupTarget = (id) => selfOn && responderRole === id;
    const ccCount = ['leader', 'hr'].filter(
      (id) => rm.targets?.[id] && !dupTarget(id),
    ).length;
    const recipientCount = (selfOn ? 1 : 0) + ccCount;
    const noRecipient = recipientCount === 0;
    /* [PW-585 · 정책 §6.10.3] 단계가 열리기 «전»으로 잡힌 예약은
       영영 안 나간다. 저장은 막지 않고(§5.2.1) 그 줄에서 알린다 —
       알리지 않으면 「예약해 뒀는데 왜 안 왔지」로만 드러난다. */
    const beforeStart = isReminderBeforePhaseStart(rm, scheduleOf(ph.id));
    return { msg, selfOn, dupTarget, noRecipient, beforeStart };
  };
  /** 「종료 전 D-3 · 09:00」 — 목록 줄과 패널 머리가 같은 글을 쓴다. */
  const reminderWhenText = (rm) => {
    const anchor = REMINDER_ANCHORS.find((a) => a.id === rm.anchor) ?? REMINDER_ANCHORS[0];
    return `${L[anchor.labelKey]} D-${rm.offset ?? ''} · ${rm.time}`;
  };
  /** 목록 줄 끝의 문구 종류 — 기본 문구 / 직접 쓴 문구 / 그 밖의 준비된 문구는 제 이름. */
  const reminderMessageKindText = (msg) => {
    if (msg.template === 'custom') return L.reminderSumMsgCustom;
    if (msg.template === 'default') return L.reminderSumMsgDefault;
    const tpl = [...MESSAGE_TEMPLATES, ...REPORT_TEMPLATES].find((t) => t.id === msg.template);
    return tpl ? L[tpl.labelKey] : L.reminderSumMsgDefault;
  };

  /**
   * [PW-2646] 단계 카드 «리마인더 N회» 옆 한 줄 — 줄마다 되풀이되던 «받는 사람 · 회사 기본값» ·
   * «채널 · 회사 기본값» · «· 기본 문구» 를 모든 줄이 같을 때만 머리에 한 번 적는다.
   * 딱지는 «모두 아니면 없음»이다(기획 답 2026-11-09 · 정책 §5.2.1-F «배지를 한 번만»): 그 단계의 모든 줄이
   * 두 축 다 회사 기본값일 때만 머리에 두 딱지를 한 번 두고, 한 줄이라도 한 축이 «이 사이클만»이면 머리 딱지 없이
   * 줄마다 두 딱지(+ [기본값으로])를 그린다 — 예외 줄이 있는데 머리가 «회사 기본값»이라 말하면 안 된다.
   * 문구 종류는 줄마다 같을 때만 머리에, 다르면 줄에 남긴다.
   */
  const reminderHeadSummary = (ph) => {
    const list = remindersOf(ph.id);
    if (list.length === 0) return null;
    const allDefault = list.every((rm) => rm.inherit?.targets !== false && rm.inherit?.channels !== false);
    const kinds = new Set(list.map((rm) => reminderMessageKindText(messageOf(rm))));
    const msgKind = kinds.size === 1 ? [...kinds][0] : null;
    return { allDefault, msgKind };
  };

  /** 채널 «회사 기본값» 딱지 말풍선 — 기본값 설명 + 채널 규칙 문장(편집 창 «언제 · 어느 채널로» ⓘ 와 같은 말). */
  const channelRuleNames = (ids) =>
    REMINDER_CHANNELS.filter((ch) => (ids ?? []).includes(ch.id)).map((ch) => L[ch.labelKey]).join(' + ');
  const channelDefaultHint = () =>
    L.reminderChannelInheritNote && !reminderCompanyDefaultsFailed
      ? `${L.reminderInheritDefaultHint} ${fill(L.reminderChannelInheritNote, {
          far: channelRuleNames(companyRemind.channelsFar),
          near: channelRuleNames(companyRemind.channelsNear),
        })}`
      : L.reminderInheritDefaultHint;

  /**
   * [PW-1066] 리마인더 편집 패널 — 목록의 [편집] 이 오른쪽에서 연다.
   *
   * 종전에는 [상세] 가 목록 안에서 그 자리에 펼쳐져 아래 단계들을 한참 밀어냈고(화면 길이
   * 2,635px → 3,359px), 상자가 다섯 겹이었다. 담는 «자리» 만 옮긴다 — 안의 내용과 순서
   * (수신 대상 → 메시지 → 이메일 발송 설정 → 슬랙 발송 설정)는 기획서 그대로다.
   *
   * - 마법사 창(겹침 1000) 위에 떠야 하므로 1001. 패널 안에서 여는 확인 창(10050)은 그보다 위다.
   * - 고친 값은 누르는 즉시 마법사 상태에 들어간다 — [완료]·막 누르기·Esc 는 닫기만 한다.
   * - Esc 는 틀이 «맨 위 층일 때만» 받는다 — 밑의 마법사 창 닫기(이탈 확인)가 함께 뜨지 않는다.
   */
  const renderReminderPanel = () => {
    if (!rmEdit) return null;
    const ph = displayPhases.find((p) => p.id === rmEdit.pid);
    const list = ph && !disabledPhases.has(ph.id) ? remindersOf(ph.id) : [];
    const i = list.findIndex((x) => x.id === rmEdit.rid);
    if (!ph || i < 0) return null;
    const rm = list[i];
    const { msg, selfOn, dupTarget, noRecipient, beforeStart } = reminderFacts(ph, rm);
    const close = () => setRmEdit(null);
    /* [PW-2141 · 정책 §5.2.1-F «채널 안내 줄»] 채널이 회사 기본값을 따를 때만. 일수 때문에 채널이
       바뀌었으면 무엇이 바뀌었는지(주황 줄), 아니면 따르는 규칙 — PW-2646 부터 늘 보이던 회색 줄이
       아니라 «언제 · 어느 채널로» 옆 ⓘ 안. 회사 기본값을 못 불러왔으면 규칙의 채널 이름을 몰라 ⓘ 도 없다. */
    const channelNames = (ids) =>
      REMINDER_CHANNELS.filter((ch) => ids.includes(ch.id)).map((ch) => L[ch.labelKey]).join(' + ');
    const inheritFrom = rmEdit.from ?? rm.channels;
    const inheritChanged =
      rm.inherit?.channels && !sameChannelSet(inheritFrom, rm.channels) && L.reminderChannelInheritChanged
        ? fill(L.reminderChannelInheritChanged, { from: channelNames(inheritFrom), to: channelNames(rm.channels) })
        : null;
    const inheritNote =
      rm.inherit?.channels && !inheritChanged && L.reminderChannelInheritNote && !reminderCompanyDefaultsFailed
        ? fill(L.reminderChannelInheritNote, {
            far: channelNames(companyRemind.channelsFar),
            near: channelNames(companyRemind.channelsNear),
          })
        : null;
    // 날짜 칸이 범위 밖이면 빨간 상자는 범위 오류 하나만 — 그동안 «실제로 보내지지 않습니다»는 뜻이 없다(PW-2646).
    const offsetOk = reminderOffsetOk(rm);
    return (
      <SidePanelShell
        centered
        onClose={close}
        closeOnEscape
        zIndex={1001}
        className="evc-rm-panel"
        testId={`evc-rm-panel-${ph.id}-${i}`}
        ariaLabelledBy="evc-rm-panel-title"
      >
        <div className="evc-rm-panel-head">
          <div>
            <div className="evc-rm-panel-eyebrow" data-testid="evc-rm-panel-eyebrow">
              {fill(L.reminderPanelEyebrow, { stage: phaseName(ph), n: i + 1 })}
            </div>
            <h2 id="evc-rm-panel-title" className="evc-rm-panel-title" data-testid="evc-rm-panel-title">
              {reminderWhenText(rm)}
            </h2>
          </div>
          <button
            type="button"
            className="evc-rm-panel-x"
            onClick={close}
            aria-label={L.reminderPanelClose}
            data-testid="evc-rm-panel-close"
          >
            <CloseIcon size={14} />
          </button>
        </div>
        <div className="evc-rm-panel-body">
          {/* 0. 언제 · 어느 채널로 — 종전 목록 줄에 있던 입력칸. 안내·경고 줄이 조건부로 끼어서
              줄 사이는 Stack 이 띄운다(주황 안내 줄이 입력줄에 붙었다 · 2026-10-23). */}
          <Stack gap="sm" className="evc-rm-dsec" testId={`evc-rm-dsec-when-${ph.id}-${i}`}>
            <div className="evc-rm-dsec-title">
              {L.reminderPanelWhen}
              <EvalHintTip text={inheritNote} testId={`evc-rm-ch-inherit-note-${ph.id}-${i}`} />
            </div>
            <div className="evc-rm-when-fields">
            <Select
              className="evc-rm-field"
              value={rm.anchor}
              onChange={(e) => updateReminder(ph.id, rm.id, 'anchor', e.target.value)}
            >
              {REMINDER_ANCHORS.map((a) => (
                <option key={a.id} value={a.id}>{L[a.labelKey]}</option>
              ))}
            </Select>
            <span className="evc-rm-inline">
              <span className="evc-rm-dtext">D-</span>
              <TextInput
                type="number"
                min={REMINDER_OFFSET_MIN}
                max={REMINDER_OFFSET_MAX}
                className="evc-rm-field evc-rm-offset"
                value={rm.offset ?? ''}
                invalid={!reminderOffsetOk(rm)}
                aria-describedby={reminderOffsetOk(rm) ? undefined : `evc-rm-offset-error-${ph.id}-${i}`}
                onChange={(e) =>
                  updateReminder(
                    ph.id, rm.id, 'offset',
                    e.target.value === '' ? null : Number(e.target.value),
                  )}
                data-testid={`evc-rm-offset-${ph.id}-${i}`}
              />
              <span className="evc-rm-unit">{L.reminderDay}</span>
            </span>
            <span className="evc-rm-inline">
              <span className="evc-rm-unit">{L.reminderTime}</span>
              <TimeInput
                className="evc-rm-field"
                value={rm.time}
                onChange={(v) => updateReminder(ph.id, rm.id, 'time', v)}
              />
            </span>
            <span className="evc-rm-channels">
              {REMINDER_CHANNELS.map((ch) => {
                const on = rm.channels.includes(ch.id);
                // PW-1887 — 여럿 고르는 칸이라 공용 체크박스. 마지막 하나는 toggleChannel 이 끄지 않는다.
                return (
                  <Checkbox
                    key={ch.id}
                    checked={on}
                    onChange={() => toggleChannel(ph.id, rm.id, ch.id)}
                    data-testid={`evc-rm-ch-${ph.id}-${i}-${ch.id}`}
                  >
                    <ch.Icon size={14} /> {L[ch.labelKey]}
                  </Checkbox>
                );
              })}
            </span>
            </div>
            {!offsetOk && (
              <div
                className="evc-rm-tgt-error"
                role="alert"
                id={`evc-rm-offset-error-${ph.id}-${i}`}
                data-testid={`evc-rm-offset-error-${ph.id}-${i}`}
              >
                {rm.offset === null || rm.offset === ''
                  ? L.reminderOffsetRequired
                  : fill(L.reminderOffsetRange, { min: REMINDER_OFFSET_MIN, max: REMINDER_OFFSET_MAX })}
              </div>
            )}
            {/* 일수 때문에 채널이 실제로 바뀐 순간만 늘 보이는 주황 줄 — 따르는 규칙은 제목 옆 ⓘ. */}
            {inheritChanged && (
              <p className="evx-notice is-warn" role="status" data-testid={`evc-rm-ch-inherit-changed-${ph.id}-${i}`}>
                {inheritChanged}
              </p>
            )}
            {offsetOk && beforeStart && L.reminderBeforeStartWarn && (
              <div className="evc-rm-tgt-error" data-testid={`evc-rm-panel-before-start-${ph.id}-${i}`}>
                {L.reminderBeforeStartWarn}
              </div>
            )}
          </Stack>
        {/* 1. 수신 대상 */}
        <div className="evc-rm-dsec">
          <div className="evc-rm-dsec-title">
            <UsersIcon size={13} /> {L.reminderTargetsTitle}
            <EvalHintTip text={L.reminderTargetsHint} testId={`evc-rm-tgt-hint-${ph.id}-${i}`} />
          </div>
          <div className="evc-rm-tgts">
            {REMINDER_TARGETS.map((t) => {
              const isSelf = t.id === 'self';
              const dup = !isSelf && dupTarget(t.id);
              const on = isSelf ? selfOn : Boolean(rm.targets?.[t.id]) && !dup;
              // [PW-529] 당사자도 이제 끌 수 있다 — 막는 것은 중복뿐이다.
              const disabled = dup;
              return (
                /* PW-1887 — 여럿 고르는 칸이라 공용 체크박스. 당사자와 같은 참조는 꺼진 채 취소선(is-dup). */
                <Tooltip key={t.id} content={dup ? L.reminderTgtDupHint : undefined}>
                  <Checkbox
                    disabled={disabled}
                    checked={on}
                    className={`dp-check evc-rm-check${dup ? ' is-dup' : ''}`}
                    inputClassName="dp-check-input"
                    onChange={async () => {
                      if (disabled) return;
                      /* [PW-529] 당사자를 «끄는» 것은 리마인더의 성격을
                         바꾼다(독촉 → 현황 보고). 한 번 확인한다.
                         켜는 쪽은 되돌리는 것이라 묻지 않는다. */
                      if (isSelf && selfOn && !(await confirmSelfOff())) return;
                      patchReminder(ph.id, rm.id, (r) => ({
                        targets: {
                          ...r.targets,
                          [t.id]: isSelf ? !selfOn : !r.targets?.[t.id],
                        },
                        /* 🔴 후보 집합만 갈아 끼우면 «고른 값» 은 그대로 남는다.
                           그러면 셀렉트는 「현황 보고」로 보이는데 실제로 나가는 것은
                           2인칭 독촉문이다 — 이 절이 막으려던 바로 그 사고가
                           화면만 바뀐 채 그대로 일어난다. 값도 함께 옮긴다.
                           커스텀은 건드리지 않는다(직접 쓴 글을 지우지 않는다). */
                        ...(isSelf
                          ? // `selfOn` 은 «누르기 전» 값이다 — 켜져 있었으면 지금 끄는 것이다.
                            { message: migrateTemplate(messageOf(r), selfOn) }
                          : null),
                      }));
                    }}
                    data-testid={`evc-rm-tgt-${ph.id}-${i}-${t.id}`}
                  >
                    {isSelf
                      ? (L[PHASE_RESPONDER_SHORT[phaseBaseId(ph.id)]] ?? L.reminderRespSelf)
                      : L[t.labelKey]}
                    {dup ? ` · ${L.reminderTgtDup}` : ''}
                  </Checkbox>
                </Tooltip>
              );
            })}
          </div>
          {/* [PW-529] 하한 — 아무도 받지 않는 리마인더는 저장할 수 없다 (정책 §5.2.1-B) */}
          {noRecipient && (
            <div
              className="evc-rm-tgt-error"
              data-testid={`evc-rm-no-recipient-${ph.id}-${i}`}
            >
              {L.reminderNoRecipientErr}
            </div>
          )}
          {/* [PW-529] 당사자가 빠지면 「독촉」이 아니라 「현황 보고」다 */}
          {!selfOn && !noRecipient && (
            <div
              className="evc-rm-tgt-note"
              data-testid={`evc-rm-report-mode-${ph.id}-${i}`}
            >
              {L.reminderReportModeNote}
            </div>
          )}
        </div>
        {/* ── 2. 메시지 (채널 공통) — 이메일·슬랙보다 «위» [PW-435 ⑤]
            🔴 [PW-1125] 같은 글이 세 번(읽기 전용 미리보기 · 이메일 샘플 · 슬랙 샘플) 나오던 것을
            「받는 사람이 볼 모습」 한 상자 + [이메일 | 슬랙] 탭으로 합쳤다. 제목 줄 오른쪽에
            [나에게 테스트 발송], 템플릿 옆에 저장된 문구 불러오기. */}
        <div className="evc-rm-dsec is-box is-message">
          <div className="evc-rm-msg-head">
            <div className="evc-rm-dsec-title">
              <PencilIcon size={13} /> {L.reminderMessageTitle}
              <EvalHintTip text={L.reminderMessageNote} testId={`evc-rm-msg-hint-${ph.id}-${i}`} />
            </div>
            {/* [PW-626] 샘플은 «우리 화면이 그린 그림» 이다 — 실제 메일 앱·슬랙이
                어떻게 보여 주는지는 받아 봐야 안다. 누른 사람에게만 한 통. */}
            {onTestSendMessage && (
              <Tooltip content={L.reminderTestSendHint}>
                <button
                  type="button"
                  className="evc-rm-test-link"
                  disabled={rm.channels.length === 0 || testBusy.has(testKey(ph.id, rm.id))}
                  onClick={() => void runTestSend(ph, rm)}
                  data-testid={`evc-rm-test-send-${ph.id}-${i}`}
                >
                  {testBusy.has(testKey(ph.id, rm.id)) ? L.reminderTestSending : L.reminderTestSend}
                </button>
              </Tooltip>
            )}
          </div>
          {testResult[testKey(ph.id, rm.id)] && (
            <div
              className="evc-rm-test-result"
              role="status"
              data-testid={`evc-rm-test-result-${ph.id}-${i}`}
            >
              {testResult[testKey(ph.id, rm.id)].failed ? (
                <p className="evc-rm-ai-error">{testResult[testKey(ph.id, rm.id)].failed}</p>
              ) : (
                testResult[testKey(ph.id, rm.id)].lines.map((ln) => (
                  <p
                    key={ln.channel}
                    className={ln.ok ? 'evc-rm-test-line is-ok' : 'evc-rm-ai-error'}
                    data-testid={`evc-rm-test-line-${ln.channel}-${ph.id}-${i}`}
                  >
                    {ln.text}
                  </p>
                ))
              )}
            </div>
          )}
          <div className="evc-rm-tpl-row">
            <Select
              className="evc-rm-field"
              aria-label={L.reminderMessageTpl}
              value={msg.template}
              onChange={(e) => setMessageTemplate(ph.id, rm, e.target.value)}
              data-testid={`evc-rm-msg-tpl-${ph.id}-${i}`}
            >
              {/* [PW-529] 후보 집합이 「당사자를 켰는가」로 갈린다 —
                  당사자를 끄면 2인칭 독촉문 2종이 빠지고 보고형이 선다. */}
              {(selfOn ? MESSAGE_TEMPLATES : REPORT_TEMPLATES).map((t) => (
                <option key={t.id} value={t.id}>{L[t.labelKey]}</option>
              ))}
            </Select>
            {/* [PW-435 ⑥] 이 «단계» 에 저장해 둔 문구 — 커스텀을 고르면 템플릿 옆에 선다.
                다른 단계의 문구는 섞지 않는다: 셀프 리뷰 독촉 문구가
                결과 발송 단계에 뜨면 도움이 되지 않는다. */}
            {msg.template === 'custom' && (
              <div className="evc-rm-saved" data-testid={`evc-rm-saved-${ph.id}-${i}`}>
                {savedMessagesStatus === 'loading' ? (
                  <span className="evc-rm-saved-empty">{L.reminderSavedLoading}</span>
                ) : savedMessagesStatus === 'error' ? (
                  /* 🔴 「없다」로 보이면 이미 저장해 둔 문구를 처음부터 다시 쓴다. */
                  <span
                    className="evc-rm-saved-error"
                    data-testid={`evc-rm-saved-error-${ph.id}-${i}`}
                  >
                    {L.reminderSavedLoadError}
                    {onReloadSavedMessages && (
                      <button
                        type="button"
                        className="evc-rm-saved-retry"
                        onClick={onReloadSavedMessages}
                        data-testid={`evc-rm-saved-retry-${ph.id}-${i}`}
                      >
                        {L.reminderSavedRetry}
                      </button>
                    )}
                  </span>
                ) : savedForPhase(ph.id).length === 0 ? (
                  /* 없을 때도 자리는 같은 모양으로 — 뜻은 말풍선으로 푼다. */
                  <Tooltip content={L.reminderSavedEmpty}>
                    <Select
                      className="evc-rm-field"
                      value=""
                      disabled
                      onChange={() => {}}
                      data-testid={`evc-rm-saved-none-${ph.id}-${i}`}
                    >
                      <option value="">{L.reminderSavedNone}</option>
                    </Select>
                  </Tooltip>
                ) : (
                  <Select
                    className="evc-rm-field"
                    value=""
                    onChange={(e) => loadSavedMessage(ph.id, rm, e.target.value)}
                    data-testid={`evc-rm-saved-pick-${ph.id}-${i}`}
                  >
                    <option value="">
                      {fill(L.reminderSavedPick, { count: savedForPhase(ph.id).length })}
                    </option>
                    {savedForPhase(ph.id).map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name} · {fill(L.reminderSavedUsage, { count: m.usageCount ?? 0 })}
                      </option>
                    ))}
                  </Select>
                )}
              </div>
            )}
          </div>
          {msg.template === 'custom' && (
            <div className="evc-rm-custom">
              <TextInput
                type="text"
                className="evc-rm-field evc-rm-cinput"
                placeholder={L.reminderEmailSubjectPh}
                value={msg.subject}
                onChange={(e) =>
                  patchMessage(ph.id, rm.id, { subject: e.target.value })}
                data-testid={`evc-rm-msg-subject-${ph.id}-${i}`}
              />
              <TextArea
                className="evc-rm-field evc-rm-cbody"
                rows={4}
                placeholder={L.reminderEmailBodyPh}
                value={msg.body}
                onChange={(e) =>
                  patchMessage(ph.id, rm.id, { body: e.target.value })}
                data-testid={`evc-rm-msg-body-${ph.id}-${i}`}
              />
              {renderMessageTools(
                ph,
                rm,
                i,
                'email',
                onSaveMessage ? (
                  <Tooltip content={msg.body ? L.reminderSaveHint : L.reminderSaveEmptyHint}>
                    <button
                      type="button"
                      className="evc-rm-save-msg"
                      disabled={!msg.body}
                      onClick={() => void saveCurrentMessage(ph, rm)}
                      data-testid={`evc-rm-save-msg-${ph.id}-${i}`}
                    >
                      {L.reminderSaveMessage}
                    </button>
                  </Tooltip>
                ) : null,
              )}
            </div>
          )}
          {/* 기본 템플릿이면 이 상자가 곧 미리보기다 — 따로 두던 읽기 전용 미리보기는 뺐다. */}
          {rm.channels.length > 0 && renderSampleSection(ph, rm, i)}
        </div>
        {/* ── 3. 보내는 곳 — 이메일·슬랙을 한 상자에 한 줄씩 [PW-1125].
            문구는 위 2번이 갖는다. 종전 「문구: 위에서 설정합니다」 줄은 뺐다. */}
        {rm.channels.length > 0 && (
          <div className="evc-rm-dsec is-box" data-testid={`evc-rm-sendto-${ph.id}-${i}`}>
            <div className="evc-rm-dsec-title">
              {L.reminderSendToTitle}
              <EvalHintTip text={L.reminderSendToHint} testId={`evc-rm-sendto-hint-${ph.id}-${i}`} />
            </div>
            {rm.channels.includes('email') && (
              <div className="evc-rm-send-row" data-testid={`evc-rm-email-lines-${ph.id}-${i}`}>
                <span className="evc-rm-send-ch"><MailIcon size={13} /> {L.reminderChEmail}</span>
                <span>
                  {L.reminderSendEmailValue} · {L.reminderSendCcLabel} {ccSummary(ph.id, rm)}
                </span>
              </div>
            )}
            {rm.channels.includes('slack') && (
              <div className="evc-rm-send-row" data-testid={`evc-rm-slack-lines-${ph.id}-${i}`}>
                <span className="evc-rm-send-ch"><ChatIcon size={13} /> {L.reminderChSlack}</span>
                <div className="evc-rm-send-slack">
                {/* PW-1887 — DM·채널 중 하나만 고르는 칸이라 공용 세그먼트 버튼. */}
                <SegmentedControl
                  ariaLabel={L.reminderChSlack}
                  value={rm.slack?.mode ?? 'dm'}
                  onChange={(mode) =>
                    patchReminder(ph.id, rm.id, (r) => ({
                      slack: { ...r.slack, mode },
                    }))}
                  items={SLACK_SEND_MODES.map((m) => ({
                    value: m.id,
                    label: (
                      <>
                        <m.Icon size={14} /> {L[m.labelKey]}
                      </>
                    ),
                    testId: `evc-rm-slack-mode-${ph.id}-${i}-${m.id}`,
                  }))}
                />
                {(rm.slack?.mode ?? 'dm') === 'channel' && (() => {
                  /* [PW-530 ④] 어니스트: "공개 채널이 300개가 넘어가다 보니
                     드롭다운 선택은 한계가 있을 것 같아요." 목록에서 고르는
                     방식을 «쳐서 좁히는» 방식으로 바꾼다. 브라우저 기본
                     `datalist` 를 쓴다 — 새 시각 부품을 만들지 않으면서
                     타이핑 필터를 얻는다. */
                  const value = rm.slack?.channel ?? '';
                  const listId = `evc-rm-slack-ch-list-${ph.id}-${i}`;
                  const known = channelOptions.some((c) => c === value);
                  return (
                  <div className="evc-rm-slack-ch">
                    <TextInput
                      type="text"
                      className="evc-rm-field"
                      list={listId}
                      placeholder={L.reminderSlackChannelPh}
                      value={value}
                      onChange={(e) =>
                        patchReminder(ph.id, rm.id, (r) => ({
                          slack: { ...r.slack, channel: normalizeChannel(e.target.value) },
                        }))}
                      data-testid={`evc-rm-slack-channel-${ph.id}-${i}`}
                    />
                    <datalist id={listId} data-testid={`evc-rm-slack-channel-list-${ph.id}-${i}`}>
                      {channelOptions.map((c) => (
                        <option key={c} value={c} />
                      ))}
                    </datalist>
                    {/* [PW-529 ②] @멘션이 부르는 것은 «받는 사람 명단» 이지
                        「단계 대상자 전원」이 아니다. 그래서 당사자를 끄면
                        부를 대상이 없다 — 켜 둘 수 없게 막는다.
                        참조(리더·HR)를 대신 부를지는 아직 정해지지 않았다. */}
                    <Tooltip content={selfOn ? undefined : L.reminderSlackMentionNoSelf}>
                      {/* PW-1887 — 켜고 끄는 칸이라 공용 체크박스. */}
                      <Checkbox
                        disabled={!selfOn}
                        checked={Boolean(selfOn && rm.slack?.mention)}
                        className={`dp-check evc-rm-check${selfOn ? '' : ' is-dup'}`}
                        inputClassName="dp-check-input"
                        onChange={() =>
                          selfOn &&
                          patchReminder(ph.id, rm.id, (r) => ({
                            slack: { ...r.slack, mention: !r.slack?.mention },
                          }))}
                        data-testid={`evc-rm-slack-mention-${ph.id}-${i}`}
                      >
                        {L.reminderSlackMention}
                        {selfOn ? '' : ` · ${L.reminderSlackMentionNoSelfTag}`}
                      </Checkbox>
                    </Tooltip>
                    {/* 🔴 목록을 못 읽어도 위자드는 멈추지 않는다 — 사이클 생성이
                        슬랙 연동 상태에 인질로 잡히면 안 된다. 직접 입력으로
                        떨어뜨리고 «왜 목록이 없는지» 를 그 자리에 적는다. */}
                    <span
                      className="evc-rm-dsec-note"
                      data-testid={`evc-rm-slack-channel-note-${ph.id}-${i}`}
                    >
                      {slackChannelsStatus === 'loading'
                        ? L.reminderSlackChannelLoading
                        : slackChannelsStatus === 'error'
                        ? L.reminderSlackChannelLoadError
                        : channelOptions.length === 0
                        ? L.reminderSlackChannelNone
                        : value && !known
                        ? L.reminderSlackChannelUnknown
                        : fill(L.reminderSlackChannelCount, { count: channelOptions.length })}
                    </span>
                  </div>
                  );
                })()}
                </div>
              </div>
            )}
          </div>
        )}
        </div>
        <div className="evc-rm-panel-foot">
          <button
            type="button"
            className="evc-btn is-primary"
            onClick={close}
            data-testid="evc-rm-panel-done"
          >
            {L.reminderPanelDone}
          </button>
        </div>
      </SidePanelShell>
    );
  };
  const togglePhaseEnabled = (id) => {
    /* [PW-1594 · 정책 §5.13.3] 차수 단계는 따로 끄지 않는다 — 차수를 줄이려면 1단계 `하향 차수` 를
       줄인다(한 값이 두 곳에서 바뀌지 않게). 화면의 단추도 잠겨 있지만 함수에서도 막는다. */
    if (isLeaderPhaseId(id) && roundsInUse > 1) return;
    if (id === CALIBRATION_PHASE_ID) setCalibTouched(true);
    setDisabledPhases((prev) => {
      const n = new Set(prev);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  };
  /**
   * [PW-1461 · 정책 §5.2.2] 순서 안내 — `'locked'`(오픈 뒤라 못 옮긴다) · `'saveFailed'`(옮긴
   * 순서를 저장하지 못해 되돌렸다) · null.
   */
  const [orderNotice, setOrderNotice] = useState(null);
  const [orderFailText, setOrderFailText] = useState('');
  /** `dragId` 단계를 `targetId` 자리로 옮긴다. 옮긴 순서를, 못 옮기면 null 을 돌려준다. */
  const movePhase = (dragId, targetId) => {
    if (phaseOrderLocked) return null;
    if (!dragId || dragId === targetId) return null;
    const prev = [...orderedMiddle];
    /* [PW-1594 · 정책 §5.13.3] 하향 차수 단계는 한 묶음으로 움직인다 — 어느 차수를 끌어도 묶음 전체가
       옮겨 가고 묶음 안 순서는 그대로다. 같은 묶음 안에서 끌면 아무 일도 없다. 묶음이 아닌 단계끼리는
       종전과 같다(대상 자리로 옮긴다). */
    const arr = moveGroupedPhase(orderedMiddle, dragId, targetId);
    if (!arr) return null;
    /* [pivit-work PW-2583 · §5.2.1 «순서 제약» ②] 캘리브레이션은 하향 리뷰 등급을 조정하는 단계라 마지막 하향
       리뷰 뒤에만 놓인다 — 그 앞으로 가는 드롭은 반영하지 않고 목록 위에 까닭을 띄운다(다음 드롭이 성립하면 사라진다). */
    if (calibrationBeforeLeader(arr)) {
      setOrderNotice('calibrationAfterLeader');
      return null;
    }
    setPhaseOrder(arr);
    setOrderNotice(null);
    /* [PW-1461 · 정책 §5.2.2 · §12] 초안이면 옮긴 순서를 바로 저장한다. 실패하면 옮기기 전
       순서로 되돌리고 그 자리에 알린다 — 화면에 남은 순서가 저장된 순서인 줄 알게 두지 않는다. */
    if (draftEnabled) {
      // 그 사이 또 옮겼으면 그 순서를 덮지 않는다 — 실패한 «그 순서»일 때만 되돌린다.
      const revert = () => setPhaseOrder((cur) => (cur.join('|') === arr.join('|') ? prev : cur));
      let failureText = '';
      const onFailed = (text) => { failureText = text; };
      void saveDraft({ phaseOrder: arr }, undefined, { throwNotified: true, onFailed }).then(
        (saved) => {
          if (saved) return;
          revert();
          setOrderFailText(appFailureText({ failureText }, L.phaseOrderSaveFailed));
          setOrderNotice('saveFailed');
        },
        // 앱이 이미 알린 거절(이용 정지 등)은 순서만 되돌리고 문구는 겹쳐 띄우지 않는다(PW-2976).
        () => revert(),
      );
    }
    return arr;
  };
  /* [PW-2097] 단계 카드 순서도 평가 항목·등급 줄과 같은 ⋮⋮ 손잡이로 바꾼다 — 마우스·↑/↓·터치, 끌기는
     손잡이에서만 시작한다(카드 안 날짜 칸에서 글자를 골라도 카드가 끌리지 않게). 순번은 가운데 단계
     (`orderedMiddle`) 안의 것이라 고정 카드(셀프 리뷰·결과 발송)는 넘지 않는다. */
  const {
    bindList: bindPhaseList,
    rowProps: phaseRowProps,
    rowClass: phaseRowClass,
    handleProps: phaseHandleProps,
  } = useHandleReorder({
    count: orderedMiddle.length,
    onReorder: (from, to) => movePhase(orderedMiddle[from], orderedMiddle[to]),
    // ↑/↓ 한 칸은 이웃 «묶음» 하나를 넘는다 — 하향 차수 단계끼리는 한 묶음이라 그 안에서는 안 움직인다.
    onStep: (i, dir) => {
      const id = orderedMiddle[i];
      let j = i + dir;
      while (orderedMiddle[j] && phaseGroupId(orderedMiddle[j]) === phaseGroupId(id)) j += dir;
      if (!orderedMiddle[j]) return null;
      const arr = movePhase(id, orderedMiddle[j]);
      return arr ? arr.indexOf(id) : null;
    },
  });

  /**
   * 1단계 평가 종류 켜고 끄기.
   *
   * 🔴 [PW-435 ③] 지금 «편집 중인» 유형을 끄면 2단계가 «사이클에 없는 유형» 을 열어
   * 둔 채로 남는다. 그 카드는 잠겨 있으니 빠져나올 수도 없고, 그대로 저장하면 결국
   * 하향만 켠 사이클에 셀프용 템플릿이 저장된다 — 카드를 막은 이유가 그것이었다.
   * 그래서 종류를 끄는 자리에서 편집 대상을 남은 유형으로 옮긴다.
   *
   * 이 파일은 `useEffect` 를 쓰지 않는다(PW-440 — 이펙트로 뒤늦게 덮어쓰면 사용자가
   * 이미 고친 값을 되돌린다). 상태가 바뀌는 **그 자리**에서 정리한다.
   */
  const applyTypeToggle = (t) => {
    const turningOff = reviewTypes.includes(t);
    setReviewTypes((prev) => {
      const next = prev.includes(t)
        ? prev.filter((x) => x !== t)
        : [...prev, t];
      if (!next.includes(tplType)) {
        const fallback = TEMPLATE_TYPES.map((x) => x.id).find((id) =>
          next.includes(id),
        );
        // 남은 유형이 없으면(0종) 그대로 둔다 — 1단계 [다음]이 이미 막는다.
        if (fallback) {
          if (!tplIsCustomized) setTplQuestions(presetFor(tplVersion, fallback));
          setTplType(fallback);
        }
      }
      return next;
    });
    /**
     * [PW-441 §5.2.4 엣지 1] 유형을 끄면 그 유형의 «적용 템플릿 확정» 도 함께 버린다.
     * 조용히 살려 두면 되살렸을 때 **해제했는데 살아 있는** 상태가 된다 — 사용자가
     * 확정한 적 없다고 여기는 평가지가 그대로 오픈된다.
     */
    /* PW-1459 §5.2 — 동료 리뷰를 끄면 지정 방식 선택도 지운다. 남겨 두면 다시 켰을 때
       사용자가 고른 적 없다고 여기는 방식이 그대로 살아 돌아온다. */
    if (turningOff && t === 'peer') setPeerAssignModes([]);
    /* [PW-2076 §5.1-D W2-a] HR 이 캘리브레이션을 직접 만지지 않았으면 하향 리뷰를 따라 켜고 끈다. */
    if (t === 'leader' && !calibTouched) {
      setDisabledPhases((prev) => {
        const n = new Set(prev);
        if (turningOff) n.add(CALIBRATION_PHASE_ID);
        else n.delete(CALIBRATION_PHASE_ID);
        return n;
      });
    }
    if (turningOff && t in tplTypeBuffers) {
      setTplTypeBuffers((m) => {
        const next = { ...m };
        delete next[t];
        return next;
      });
    }
    if (turningOff) {
      setPhaseTemplateMap((m) => {
        // [PW-1594 · L13] 하향을 끄면 차수별 확정(`leader_2` …)도 함께 버린다.
        if (t === 'leader') return dropAllLeaderKeys(m);
        if (!(t in m)) return m;
        const next = { ...m };
        delete next[t];
        return next;
      });
    }
    /* [PW-1594 · §5.13.1 · L13] 하향을 끄면 차수는 1로 돌아가고, 차수별 버퍼·배정 칸·확정도 버린다.
       다시 켜면 1차부터 새로 시작한다 — 끈 사이에 살아 있던 지정이 조용히 되살아나지 않게. */
    if (turningOff && t === 'leader') {
      setLeaderRounds(1);
      setTplRound(1);
      setTplRoundBuffers({});
      setTplRoundStarted([1]);
      setConfirmSnapshot((m) => dropRoundsAbove(m, 1));
      setLeaderCells([]);
      setLeaderConcurrent([]);
      dropLeaderConfirm('rounds');
    }
    setPendingTypeOff(null);
  };
  /**
   * 1단계 평가 종류 끄기는 «확정된 유형» 일 때만 먼저 묻는다. 확정이 함께 풀리는 것은
   * 화면 어디에도 안 보이는 결과라, 끄고 나서 알게 하면 늦다 (policy §5.2.4 엣지 1).
   */
  const toggleType = (t) => {
    if (reviewTypes.includes(t) && typeHasConfirm(t)) {
      setPendingTypeOff(t);
      return;
    }
    applyTypeToggle(t);
  };

  /* ── PW-1594 §5.13.1 하향 차수 ──────────────────────────────────────────────────
     최댓값 M 은 소비 측이 읽어 넘긴다. 못 읽었거나 읽는 중이면 고를 수 있는 것은 지금 값까지다
     (새로 만들면 `1차` 하나 — 이어쓰기로 이미 고른 차수는 지우지 않는다). */
  const leaderMaxReady = leaderRoundsMaxStatus === 'ready' && Number(leaderRoundsMax) >= 1;
  const leaderMax = leaderMaxReady ? Math.trunc(Number(leaderRoundsMax)) : 1;
  const leaderRoundChoices = Math.max(leaderMax, leaderRounds);
  /** 차수 줄이기 확인 대기 — 줄일 값. */
  const [pendingRoundsDown, setPendingRoundsDown] = useState(null);
  /**
   * 차수를 바꾼다. 줄이면 사라지는 차수의 템플릿 확정·일정·리마인더·배정 칸을 **버린다**(§5.13.1 ·
   * §5.2.4 엣지 1 과 같은 규칙 — 남겨 두면 다시 늘렸을 때 고른 적 없다고 여기는 값이 살아난다).
   * 늘리면 새 차수는 미확정·기본 일정·추천값으로 생긴다. 어느 쪽이든 하향 평가자 확정은 풀린다.
   */
  const applyLeaderRounds = (n) => {
    const next = clampLeaderRounds(n);
    setPendingRoundsDown(null);
    if (next === leaderRounds) return;
    const keepRound = (id) => leaderRoundOf(id) <= next;
    if (next < leaderRounds) {
      setPhaseTemplateMap((m) => dropRoundsAbove(m, next));
      setConfirmSnapshot((m) => dropRoundsAbove(m, next));
      setSchedule((m) => dropRoundsAbove(m, next));
      setReminders((m) => dropRoundsAbove(m, next));
      setScheduleDirty((prev) => prev.filter(keepRound));
      setPhaseOrder((prev) => prev.filter(keepRound));
      setDisabledPhases((prev) => new Set([...prev].filter(keepRound)));
      setTplRoundStarted((prev) => prev.filter((k) => k <= next));
      setLeaderCells((prev) => prev.filter((c) => c.round <= next));
      const kept = Object.fromEntries(
        Object.entries(tplRoundBuffers).filter(([k]) => Number(k) <= next),
      );
      // 편집 중이던 차수가 사라지면 1차로 돌아간다 — 1차 내용을 공유 버퍼에 되올린다.
      if (tplType === 'leader' && tplRound > next) {
        applyTplBuffer(kept[1] ?? confirmedRoundBuffer(1) ?? presetBufferFor('leader'));
        delete kept[1];
        setTplRound(1);
      }
      setTplRoundBuffers(kept);
    } else {
      // 차수 단계는 따로 끄지 않는다(§5.13.3) — 1차를 꺼 둔 채 늘렸으면 다시 켠다.
      setDisabledPhases((prev) => new Set([...prev].filter((id) => !isLeaderPhaseId(id))));
    }
    setLeaderRounds(next);
    dropLeaderConfirm('rounds');
  };
  /** 줄일 때만 먼저 묻는다 — 지워지는 것이 화면 어디에도 안 보이는 결과라서다. */
  const requestLeaderRounds = (n) => {
    if (n < leaderRounds) setPendingRoundsDown(n);
    else applyLeaderRounds(n);
  };

  // ── 평가 템플릿 빌더 헬퍼 ──
  // [PW-2094] 등급 판정은 「평가 템플릿」 화면 [편집] 창·사이클 관리 탭과 같은 한 벌이다.
  const tplGradeIssues = templateGradeIssues(tplGrades, { absolute: tplAbsolute, displayText });
  const tplGradesValid = tplGradeIssues.valid;
  // PW-119: 저장 버튼을 비활성으로만 두면 왜 안 눌리는지 알 길이 없다.
  // 막고 있는 첫 번째 사유를 골라 버튼 옆에 그대로 띄운다(위에서부터 우선).
  const tplSaveBlockKey = !tplName.trim() ? 'templateBlockName' : tplGradeIssues.blockKey;
  /* PW-1459 §5.10.2 — 직급 목록은 회사가 어드민에서 설정한 직급(job_level, 설정 순서)이다.
     조직 설정을 못 받았을 때만 종전대로 대상 멤버의 직책 값에서 뽑는다. */
  const roleFromSettings = Array.isArray(fieldOptions?.jobLevel);
  const roleLevels = roleFromSettings
    ? fieldOptions.jobLevel
    : [...new Set(candidates.map((c) => c.jobPosition).filter(Boolean))];
  const roleName = (role) => optionName(roleFromSettings ? 'jobLevel' : 'jobPosition', role);
  const roleVersionOf = (role) => roleVersions[role] || 'standard';
  const setRoleVersion = (role, v) =>
    setRoleVersions((prev) => ({ ...prev, [role]: v }));
  const applyTplPreset = (id) => {
    setTplVersion(id);
    setTplQuestions(presetFor(id, tplType));
    setTplAiDrafted(false);
  };
  /* PW-1459 §5.10 — 손본 항목이 있으면 다른 버전으로 바꾸기 전에 묻는다. 말없이 바꾸면 고친 것이 사라진다. */
  const [pendingTplVersion, setPendingTplVersion] = useState(null);
  const selectTplPreset = (id) => {
    // [pivit-work PW-3076] AI 초안이 채운 평가지는 어느 프리셋을 눌러도 먼저 묻는다 — 같은 버전을 눌러도 초안이 지워진다.
    if (tplAiDrafted || (id !== tplVersion && tplIsCustomized)) {
      setPendingTplVersion(id);
      return;
    }
    applyTplPreset(id);
  };
  // [PW-2136] jsonb로 저장한 초안은 객체 키 순서가 달라질 수 있다.
  // 항목/선택지 배열의 순서는 유지하고, 객체 속성의 순서만 제외해 값으로 비교한다.
  const questionValues = (questions) => JSON.stringify(questions, (_key, value) =>
    value && typeof value === 'object' && !Array.isArray(value)
      ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a.localeCompare(b)))
      : value,
  );
  const tplIsCustomized =
    questionValues(tplQuestions) !== questionValues(presetFor(tplVersion, tplType));
  /**
   * PW-434 ⑤ 상단 「저장된 템플릿에서 시작」 블록의 후보 — **지금 편집 중인 유형**만.
   * `기본 지정` 을 앞세우고 그다음 사용 횟수 내림차순이며, 최대 4장만 편다.
   * 이 블록은 목록이 아니라 **진입점**이다 — 전량은 「전체 목록에서 찾기」가 맡는다
   * (policy §5.10.1 「상단 시작 블록 구성」).
   */
  const startTemplates = savedTemplates
    .filter(
      (t) => (t.status || 'active') === 'active' && (t.reviewType || 'self') === tplType,
    )
    .slice()
    .sort(
      (a, b) =>
        (b.isDefault ? 1 : 0) - (a.isDefault ? 1 : 0) ||
        (b.usageCount || 0) - (a.usageCount || 0),
    )
    .slice(0, MAX_START_TEMPLATES);

  /* ── PW-441 §5.10-D 「이 사이클에 적용할 템플릿」 유형별 확정 ────────────────────
     구조가 이렇다 — 단계 id 와 평가 유형 id 가 같고(`PHASE_TO_REVIEW_TYPE` 는 항등),
     유형당 리뷰 단계는 정확히 1개다. 그래서 «확정» 은 `phaseTemplateMap[유형]` 한 칸이며,
     3단계가 물어보던 것과 **같은 값**이다. 묻는 자리만 2단계로 옮긴다 (policy §5.2.4). */

  /** 「수정 중」 비교에 쓰는 항목 목록. [PW-1050] 피평가자 공개 여부가 항목의 결과 공개 범위
      하나로 모여 셀프 전용 정규화(구 `hideFromEvaluatee` 끄기)가 필요 없어졌다. */
  const normalizeQuestions = (qs) => qs || [];
  /** [PW-1831 J-8] 「수정 중」 지문 — 항목과 등급 체계. 등급만 바꿔도(다른 유형에서 퍼뜨려도) 확정본과 달라진다. */
  // [PW-3755] 칸 순서와 상관없이 — 초안에 남긴 지문을 서버가 칸 순서를 바꿔 돌려준 버퍼와 견줘도 같아야 한다.
  const bufferFingerprint = (questions, grades) =>
    stableStringify({ q: normalizeQuestions(questions), g: grades ?? DEFAULT_GRADES });
  /**
   * [PW-3755] 지문이 확정 때와 같은가 — 항목과 등급 체계만 견준다. «직급별 구분»과 직급마다 고른 버전은 템플릿이 아니라
   * 사이클 설정이라 바꿔도 «수정 중»이 아니다(hr.policy §5.10-D 상태 3종 · §5.10.2 PW-1368 ① 상자 ③ «이미 확정된 행은 그대로 둔다»).
   * 12-14 ~ 12-18 판은 초안 지문 끝에 직급 부분(`|role:…`)을 붙여 남겼다 — 그 초안을 열 때는 떼고 견준다.
   */
  const LEGACY_ROLE_PART = /\|role:(?:uniform|\{[^}]*\})$/;
  const sameConfirmed = (snapshot, questions, grades) =>
    snapshot.replace(LEGACY_ROLE_PART, '') === bufferFingerprint(questions, grades);
  /** [PW-2076 §5.1-D W1] 불러온 저장본의 지문 — 항목과 등급 체계 둘 다. */
  const loadedSnapshotOf = (tpl) => bufferFingerprint(tpl.questions ?? [], tpl.grades);
  // 불러온 뒤 고쳤는가 — 📎 칩의 «저장본 그대로 / 저장본에서 수정함» 판정 (policy §5.1-D W1).
  // 예전 버퍼는 항목만 담은 배열(`[` 로 시작)을 들고 있어 그때는 항목만 견준다.
  const tplLoadedEdited =
    !!tplLoadedFrom &&
    (tplLoadedFrom.snapshot.startsWith('[')
      ? JSON.stringify(tplQuestions) !== tplLoadedFrom.snapshot
      : bufferFingerprint(tplQuestions, tplGrades) !== tplLoadedFrom.snapshot &&
        // [PW-3755] 지문을 칸 순서와 무관하게 바꾸기 전에 남긴 초안의 지문 — 옛 방식으로도 견줘 «수정함»으로 잘못 읽지 않는다.
        JSON.stringify({ q: normalizeQuestions(tplQuestions), g: tplGrades ?? DEFAULT_GRADES }) !== tplLoadedFrom.snapshot);
  /** 확정 칸 키의 «지금 편집하지 않는» 버퍼. 편집 중인 칸이면 null(화면 값이 곧 버퍼다). */
  const parkedBufferOf = (key) => {
    const base = phaseBaseId(key);
    const k = base === 'leader' ? leaderRoundOf(key) : 1;
    if (base === tplType && (base !== 'leader' || k === tplRound)) return null;
    if (base === 'leader' && k > 1) return tplRoundBuffers[k] ?? null;
    if (base === 'leader' && tplType === 'leader') return tplRoundBuffers[1] ?? null;
    const b = tplTypeBuffers[base];
    // 내려 둔 뒤 확정이 바뀌었으면 그 버퍼는 다시 열리지 않는다 — 견줄 대상이 아니다.
    return b && (b.confirmedId || '') === (phaseTemplateMap[base] || '') ? b : null;
  };
  const templateById = new Map(savedTemplates.map((t) => [t.id, t]));
  /** 이름 표기용 조회 — 라이브러리에 없으면 사이클이 가리키는 템플릿 이름표에서 (PW-1654). */
  const cycleTemplateById = new Map((cycleTemplates || []).map((t) => [t.id, t]));
  const namedTemplateOf = (id) => (id ? templateById.get(id) || cycleTemplateById.get(id) || null : null);
  /**
   * 확정한 «그 순간의 편집 버퍼» 지문. `확정 · 수정 중` 은 이것과 현재 버퍼를 견준다.
   *
   * 🔴 확정된 템플릿의 `questions` 와 직접 견주면 안 된다 — 서버는 저장하면서 항목에 id 를
   * 붙이고 기본값을 채워 돌려주므로, **방금 저장했는데도 「수정 중」으로 보인다**
   * (브라우저 검증에서 실제로 그랬다). 견줄 대상은 서버 응답이 아니라 우리가 보낸 버퍼다.
   */
  // [PW-3755] 초안에 함께 남긴다 — 남기지 않으면 «이어서 작성»으로 연 뒤 확정 종류를 고쳐도 «확정 · 수정 중»이 안 된다(TC-EVAL-496).
  const [confirmSnapshot, setConfirmSnapshot] = useState(() => ({ ...(D?.confirmSnapshot ?? {}) }));
  /**
   * 확정이 가리키는 템플릿을 «없다» 고 단정해도 되는 때인가.
   * 조회 중·조회 실패에는 판단하지 않는다 — 못 불러온 것을 삭제됐다고 말하면
   * 사용자가 멀쩡한 확정을 다시 한다 (policy §5.10-D 엣지 1-A·2).
   */
  const libraryResolved = libraryStatus === 'ready';
  /** 오픈된 사이클을 관리로 열면 확정은 이미 스냅샷으로 옮겨 갔다 — 읽기 전용 (엣지 7). */
  const confirmReadOnly = isManage && !!cycle?.status && cycle.status !== 'draft';
  /** [PW-1594] 하향 k차의 짧은 이름(`하향 2차`) — 6단계 조합 요약·편집 바가 쓴다. */
  const leaderRoundShort = (k) =>
    fill(L.leaderRoundTypeName ?? '{{type}} {{round}}', { type: L.reviewLeader, round: k });
  /**
   * 확정 칸 — 유형 하나에 하나. [PW-1594 · §5.13.2] 하향은 차수가 2 이상이면 차수 수만큼 칸이 생긴다
   * (`하향 리뷰 · 1차` …). 칸의 키(`type`)가 곧 `templateMap` 의 키다(`leader` · `leader_2` …).
   */
  const confirmSlots = TEMPLATE_TYPES.filter((rt) => reviewTypes.includes(rt.id)).flatMap((rt) =>
    rt.id === 'leader' && roundsInUse > 1
      ? Array.from({ length: roundsInUse }, (_, i) => ({ key: leaderPhaseId(i + 1), rt, round: i + 1 }))
      : [{ key: rt.id, rt, round: 0 }],
  );
  /** 1단계에서 고른 유형만, 1단계 칩과 같은 순서로. 고르지 않은 유형은 행 자체가 없다. */
  const confirmRows = confirmSlots.map(({ key, rt, round }) => {
    const id = phaseTemplateMap[key] || '';
    const tpl = namedTemplateOf(id);
    // 확정이 가리키던 템플릿이 라이브러리에서 사라졌으면 «미확정» 으로 되돌린다 (엣지 3).
    // 오픈한 사이클은 확정이 사이클 전용 스냅샷을 가리켜 라이브러리에 없는 게 정상이다(PW-1461 — 「사라졌다」로 잘못 읽었다).
    const confirmed = !!id && (confirmReadOnly || !!tpl || !libraryResolved);
    const editing = rt.id === tplType && (!round || round === tplRound);
    // 지문이 없으면(초안 이어쓰기·관리 모드 프리필) 판단하지 않는다 — 모르는 것을
    // 「수정 중」으로 말하면 확정이 안 된 것처럼 읽힌다.
    const snapshot = confirmSnapshot[key];
    // [PW-1831] 편집하지 않는 칸도 내려 둔 버퍼로 본다 — 다른 유형에서 등급 체계를 퍼뜨린 확정본이 「수정 중」이 된다.
    const parked = editing ? null : parkedBufferOf(key);
    const dirty =
      confirmed &&
      snapshot !== undefined &&
      // 아직 열지 않은 종류(버퍼 없음)는 확정본 그대로다.
      (editing
        ? !sameConfirmed(snapshot, tplQuestions, tplGrades)
        : !!parked && !sameConfirmed(snapshot, parked.questions, parked.grades));
    return {
      type: key,
      baseType: rt.id,
      round,
      nameKey: rt.nameKey,
      /** 확정 현황 행의 이름 — 차수 칸은 `하향 리뷰 · k차`. */
      label: round
        ? fill(L.leaderRoundPhaseName ?? '{{name}} · {{round}}', { name: L.phaseLeader, round })
        : L[rt.nameKey],
      /** 6단계 조합 요약의 이름 — 차수 칸은 `하향 k차`. */
      shortLabel: round ? leaderRoundShort(round) : L[rt.nameKey],
      id,
      tpl: tpl || null,
      confirmed,
      dirty,
      archived: (tpl?.status || 'active') === 'archived',
      /* PW-1459 §5.1-A-6 — 확정이 가리키던 템플릿이 라이브러리에서 지워졌다(조회가 끝난 뒤에만 판정). */
      vanished: libraryMode && !confirmReadOnly && !!id && !tpl && libraryResolved,
      editing,
      options: savedTemplates.filter(
        (t) => (t.status || 'active') === 'active' && (t.reviewType || 'self') === rt.id,
      ),
    };
  });
  const confirmRowOf = (type) => confirmRows.find((r) => r.type === type) || null;
  /** [PW-1594] 이 평가 종류에 확정된 칸이 하나라도 있나(하향은 차수 칸 중 하나라도). */
  const typeHasConfirm = (type) => confirmRows.some((r) => r.baseType === type && r.confirmed);
  /** 아직 확정되지 않은 유형 — 6단계 경고와 오픈 차단이 같은 값을 본다. */
  const unconfirmedTypes = confirmRows.filter((r) => !r.confirmed).map((r) => r.type);
  const templateNameOf = (row) =>
    row?.tpl ? `${displayText('evalTemplate', row.tpl.name)} v${row.tpl.revision || 1}` : '';

  /**
   * [PW-3755 ② · 정책 §5.10 머리 PW-3755 상자] 2단계 위 노선도 — 1단계에서 고른 리뷰 종류마다 정거장 하나(1단계 순서).
   * 상태는 확정 칸(`confirmRows`)을 종류마다 모은 값이다: 하향 차수 중 하나라도 미확정이면 미확정,
   * 미확정이 없고 수정 중이 있으면 확정 · 수정 중, 모두 확정이면 확정(기획 판단). 차수별 상태는 차수 칩이 말한다.
   * 종전 «이 사이클에 적용할 템플릿» 세로 목록이 하던 일을 옮겨 받았다 — 같은 정보를 두 곳에 두지 않는다(§5.10-C 주의).
   */
  /**
   * [PW-3755] 2단계에서 종류를 부르는 이름 — 기획 문구가 «셀프 리뷰 · 편집 중» · «셀프 리뷰 템플릿 저장» ·
   * «이 사이클의 동료 리뷰 평가지»처럼 단계 이름(`phase*`)을 쓴다. 1단계 칩 이름(`review*` — «셀프»)이 아니다.
   */
  const tplTypeName = (type) =>
    L[TPL_PHASE_NAME_KEY[type]] || L[TEMPLATE_TYPES.find((rt) => rt.id === type)?.nameKey] || type;
  const tplStations = TEMPLATE_TYPES.filter((rt) => reviewTypes.includes(rt.id)).map((rt) => {
    const rows = confirmRows.filter((r) => r.baseType === rt.id);
    const state = rows.some((r) => !r.confirmed) ? 'none' : rows.some((r) => r.dirty) ? 'dirty' : 'done';
    const single = rows.length === 1 ? rows[0] : null;
    return {
      type: rt.id,
      label: tplTypeName(rt.id),
      state,
      name: state === 'done' && single ? templateNameOf(single) || L.tplConfirmUnknown : '',
      archived: rows.some((r) => r.confirmed && r.archived),
      editing: rt.id === tplType,
    };
  });
  /** 지금 편집 중인 종류의 이름 — 하향을 차수로 나눴으면 차수까지(`하향 2차`). 저장 버튼 · 옆 평가지 배지가 같이 쓴다. */
  const tplCurTypeName =
    tplType === 'leader' && roundsInUse > 1 ? leaderRoundShort(tplRound) : tplTypeName(tplType);

  /** 확정 갈아 끼우기 확인 — `{ type, from, to, run }`. */
  const [pendingConfirmSwap, setPendingConfirmSwap] = useState(null);
  /** 불러오기 교체 확인 — `{ run }`. 확정 갈아 끼우기가 아닌 모든 불러오기가 거친다. */
  const [pendingTplLoad, setPendingTplLoad] = useState(null);
  /** 확정된 평가 유형을 1단계에서 끄려는 시도 — 유형 id. */
  const [pendingTypeOff, setPendingTypeOff] = useState(null);

  /**
   * 유형 확정 = `phaseTemplateMap[유형]` 에 템플릿 id 를 적는 일.
   *
   * 확정 시점은 셋뿐이고 전부 명시적 행위다 — 저장 성공 · 불러오기 완료 · 행 셀렉트
   * 직접 선택 (policy §5.10-D). 이미 다른 템플릿으로 확정돼 있으면 **조용히 갈아 끼우지
   * 않는다** — 확정은 사이클의 내용을 정하는 행위라 편집 버퍼 교체보다 무겁다.
   *
   * `apply` 는 확정과 «함께» 일어나야 하는 나머지 작업(불러오기의 버퍼 프리필)이다.
   * 확인 다이얼로그에서 취소하면 확정도 `apply` 도 일어나지 않는다.
   */
  const confirmTemplateFor = (type, tpl, apply, bufferQuestions, bufferGrades) => {
    if (!tpl?.id) return;
    const prevId = phaseTemplateMap[type];
    const snapshot = bufferFingerprint(bufferQuestions ?? tpl.questions, bufferGrades ?? tpl.grades);
    const run = () => {
      apply?.();
      setPhaseTemplateMap((m) => ({ ...m, [type]: tpl.id }));
      setConfirmSnapshot((m) => ({ ...m, [type]: snapshot }));
      setPendingConfirmSwap(null);
    };
    if (prevId && prevId !== tpl.id) {
      const prev = namedTemplateOf(prevId);
      setPendingConfirmSwap({
        type,
        from: prev?.name ? displayText('evalTemplate', prev.name) : L.tplConfirmUnknown,
        to: displayText('evalTemplate', tpl.name),
        run,
      });
      return;
    }
    run();
  };
  /**
   * 편집 중인 평가 유형 전환. 유형을 바꾸면(특히 동료로) 손대지 않은 프리셋은
   * 그 유형에 맞게 다시 깐다.
   *
   * 🔴 [PW-435 ③] 가드를 화면(버튼 `disabled`)에만 두지 않고 **여기에도** 둔다.
   * `setTplType` 을 부르는 진입점은 이 함수와 `loadTemplate` 둘이고, 화면에만 두면
   * 다음 진입점이 생길 때 또 뚫린다 — PW-434 의 「다른 유형도 보기」가 정확히 그랬다.
   */

  /* ── PW-1594 §5.13.2 차수별 편집 버퍼 ────────────────────────────────────────── */
  /** 지금 공유 버퍼(화면의 편집 중 값) 한 벌. */
  const captureTplBuffer = () => ({
    name: tplName,
    version: tplVersion,
    questions: tplQuestions,
    grades: tplGrades,
    absolute: tplAbsolute,
    ratioScope: tplRatioScope,
    loadedFrom: tplLoadedFrom,
    aiDrafted: tplAiDrafted,
  });
  const applyTplBuffer = (b) => {
    setTplName(b.name ?? '');
    setTplVersion(b.version ?? 'standard');
    setTplQuestions(b.questions ?? []);
    setTplGrades(b.grades ?? DEFAULT_GRADES);
    setTplAbsolute(!!b.absolute);
    setTplRatioScope(b.ratioScope || 'div');
    setTplLoadedFrom(b.loadedFrom ?? null);
    setTplAiDrafted(!!b.aiDrafted);
    setTplEditingId(null);
  };
  /** 템플릿 → 버퍼(불러오기와 같은 프리필). */
  const tplBufferFrom = (tpl) => ({
    name: tpl.name,
    version: tpl.version,
    questions: tpl.questions ?? [],
    grades: tpl.grades ?? DEFAULT_GRADES,
    absolute: !!tpl.absolute,
    ratioScope: tpl.ratioScope || 'div',
    loadedFrom: {
      name: tpl.name,
      revision: tpl.revision || 1,
      snapshot: loadedSnapshotOf(tpl),
    },
  });
  /** 확정 칸(`self` · `leader` · `leader_2` …)이 확정한 템플릿으로 만든 버퍼. 확정이 없거나 라이브러리에 없으면 null. */
  const confirmedBufferOf = (key) => {
    const tpl = templateById.get(phaseTemplateMap[key]);
    return tpl ? tplBufferFrom(tpl) : null;
  };
  /** k차가 확정한 템플릿으로 만든 버퍼. 확정이 없거나 라이브러리에 없으면 null. */
  const confirmedRoundBuffer = (k) => confirmedBufferOf(leaderPhaseId(k));
  /** 내려 둔 유형 버퍼 — 내려 둔 뒤 그 유형의 확정이 바뀌었으면 쓰지 않는다(새 확정본을 연다). */
  const parkedTypeBuffer = (bufs, type) => {
    const b = bufs[type];
    return b && (b.confirmedId || '') === (phaseTemplateMap[type] || '') ? b : null;
  };
  /**
   * [PW-2136 · HR §5.10-E J-10] 편집본 → 확정본 → 해당 유형 기본 구성 순으로 연다.
   * 처음 여는 유형에 다른 유형의 항목·등급·저장본 출처를 복사하지 않는다.
   * fromConfirmed 면 서버 확정본 기준으로 「수정 중」 지문을 새로 찍는다.
   */
  const typeFirstSlot = (bufs, type) => {
    const parked = parkedTypeBuffer(bufs, type);
    if (parked) return { buffer: parked, fromConfirmed: false };
    const confirmed = confirmedBufferOf(type);
    if (confirmed) return { buffer: confirmed, fromConfirmed: true };
    return { buffer: presetBufferFor(type), fromConfirmed: false };
  };
  const stampConfirmed = (stamps) => {
    if (Object.keys(stamps).length > 0)
      setConfirmSnapshot((m) => ({ ...m, ...stamps }));
  };
  /** 빈 차수 — 시작 방식을 고르기 전에는 항목이 없다(§5.13.2 「빈 차수에서 시작하기」). */
  const emptyRoundBuffer = () => ({
    name: '',
    version: tplVersion,
    questions: [],
    grades: DEFAULT_GRADES,
    absolute: false,
    ratioScope: 'div',
    loadedFrom: null,
  });
  const presetBufferFor = (type, version = tplVersion) => ({
    ...emptyRoundBuffer(),
    version,
    questions: presetFor(version, type),
  });
  /** k차를 시작했나 — 1차 · 시작 방식을 고른 차수 · 확정이 있는 차수. */
  const roundStarted = (k) =>
    k <= 1 || tplRoundStarted.includes(k) || !!phaseTemplateMap[leaderPhaseId(k)];
  const markRoundStarted = (k) =>
    setTplRoundStarted((prev) => (prev.includes(k) ? prev : [...prev, k]));
  /** 지금 편집 중인 확정 키 — 하향이면 차수 키(`leader` · `leader_2` …), 아니면 유형 id. */
  const tplKey = tplType === 'leader' ? leaderPhaseId(tplRound) : tplType;

  /**
   * 편집 칸(유형 · 하향 차수)을 옮긴다. `setTplType` 을 부르는 길은 이 함수와 `loadTemplate` 둘이다.
   *
   * 공유 편집 칸 = 현재 유형의 1차 칸. 다른 유형으로 옮기면 그 유형의 내용을 올린다.
   * 2차 이후로 들어가면 공유 버퍼 내용을 `tplRoundBuffers[1]` 로 내려 두고 그 차수 버퍼를 올린다.
   * 2차 이후에서 나오면 그 차수를 내려 두고 1차 내용을 되올린다. 한 번의 계산으로 끝낸다 — 상태를
   * 두 번 나눠 바꾸면 두 번째 계산이 첫 번째 결과를 못 본다.
   *
   * 🔴 [PW-435 ③] 가드를 화면이 아니라 여기에 둔다 — 고르지 않은 유형으로는 못 간다.
   */
  const openTplSlot = (type, round = 1) => {
    if (!reviewTypes.includes(type)) return;
    const k = type === 'leader' ? Math.min(Math.max(1, round), roundsInUse) : 1;
    const curRound = tplType === 'leader' ? tplRound : 1;
    if (type === tplType && k === curRound) return;
    const cur = captureTplBuffer();
    const buffers = { ...tplRoundBuffers };
    const typeBufs = { ...tplTypeBuffers };
    const stamps = {};
    // ① 지금 칸을 내려놓고, 지금 유형의 공유 칸 내용(base)을 구한다.
    let base = cur;
    if (tplType === 'leader' && curRound > 1) {
      buffers[curRound] = cur;
      base = buffers[1] ?? confirmedRoundBuffer(1) ?? presetBufferFor('leader');
      delete buffers[1];
    }
    // ② 가려는 유형의 공유 칸 내용. 같은 유형(하향 차수만 옮김)이면 base 그대로.
    //    [PW-1831 J-10] 다른 유형이면 지금 유형을 내려 두고, 가려는 유형은 내려 둔 것 → 확정본 → 종전 동작 차례로.
    let first = base;
    if (type !== tplType) {
      typeBufs[tplType] = { ...base, confirmedId: phaseTemplateMap[tplType] || null };
      const slot = typeFirstSlot(typeBufs, type);
      first = slot.buffer;
      if (slot.fromConfirmed) stamps[type] = bufferFingerprint(first.questions, first.grades);
      delete typeBufs[type];
    }
    // ③ 가려는 칸을 올린다.
    if (type === 'leader' && k > 1) {
      buffers[1] = first;
      let roundBuf = buffers[k];
      if (!roundBuf) {
        roundBuf = confirmedRoundBuffer(k);
        if (roundBuf) stamps[leaderPhaseId(k)] = bufferFingerprint(roundBuf.questions, roundBuf.grades);
      }
      applyTplBuffer(roundBuf ?? emptyRoundBuffer());
      delete buffers[k];
    } else if (first !== cur) {
      applyTplBuffer(first);
    }
    stampConfirmed(stamps);
    setTplRoundBuffers(buffers);
    setTplTypeBuffers(typeBufs);
    setTplType(type);
    setTplRound(k);
    setGradesSharedTo(null);
    setItemShareResult(null);
    // [PW-3755] «라이브러리에 저장했습니다»는 방금 저장한 그 종류의 일이다 — 다른 정거장으로 옮기면 지운다.
    setTplSaved(false);
  };
  /** 확정 칸 키(`self` · `leader_2` …)로 그 칸을 연다 — 3·6단계에서 2단계로 보낼 때. */
  const openTplKey = (key) => {
    const base = phaseBaseId(key);
    openTplSlot(base, base === 'leader' ? leaderRoundOf(key) : 1);
  };
  /** k차 버퍼 한 벌(편집 중이면 화면 값). 없으면 확정 템플릿 · 그것도 없으면 null. */
  const roundBufferOf = (k) =>
    tplType === 'leader' && k === tplRound
      ? captureTplBuffer()
      : tplRoundBuffers[k] ?? confirmedRoundBuffer(k);
  /** 빈 차수 시작 — `{k-1}차 템플릿 복사`(앞 차수 버퍼를 1회 복사 · 이름과 출처는 비운다). */
  const copyPrevRound = () => {
    const prev = roundBufferOf(tplRound - 1);
    if (!prev) return;
    applyTplBuffer({ ...prev, name: '', loadedFrom: null });
    markRoundStarted(tplRound);
  };
  const startRoundFresh = () => {
    applyTplBuffer(presetBufferFor('leader'));
    markRoundStarted(tplRound);
  };
  const startRoundFromLibrary = () => {
    markRoundStarted(tplRound);
    setTplPickerOpen(true);
  };

  /* ⛔ 등급 체계 일치(§5.13.2 · D-5). 확정된 하향 차수끼리 등급 키와 순서가 같아야 한다.
     빨간 줄·오픈 차단은 확정된 템플릿 자체로 본다 — 서버가 오픈 때 보는 것도 그것이다. 편집 중 값의
     불일치는 맞추기 버튼을 보일지만 가른다. */
  const confirmedLeaderRounds = Array.from({ length: roundsInUse }, (_, i) => i + 1).filter(
    (k) => hasLeader && roundsInUse > 1 && !!phaseTemplateMap[leaderPhaseId(k)],
  );
  const liveGradeMismatch = leaderGradeMismatch(
    confirmedLeaderRounds.map((k) => ({ round: k, grades: roundBufferOf(k)?.grades })),
  );
  const confirmedGradeMismatch = leaderGradeMismatch(
    confirmedLeaderRounds.map((k) => ({
      round: k,
      grades: templateById.get(phaseTemplateMap[leaderPhaseId(k)])?.grades,
    })),
  );
  /** 등급 체계가 1차와 다른 첫 차수 — 6단계 오픈 차단이 그 칩으로 보낸다. */
  const firstMismatchRound = (() => {
    if (!confirmedGradeMismatch.mismatch) return null;
    const sig = (k) =>
      JSON.stringify(
        (templateById.get(phaseTemplateMap[leaderPhaseId(k)])?.grades ?? []).map((g) =>
          String(g.label ?? '').trim(),
        ),
      );
    const first = confirmedLeaderRounds[0];
    return confirmedLeaderRounds.find((k) => sig(k) !== sig(first)) ?? first;
  })();
  /** `1차 등급 체계로 맞추기` — 지금 차수 버퍼의 등급만 1차 것으로 바꾼다(항목은 그대로). */
  const round1Grades = roundBufferOf(1)?.grades ?? null;
  const alignGradesToRound1 = () => {
    if (!round1Grades) return;
    setTplGrades(round1Grades.map((g) => ({ ...g })));
  };
  /**
   * [PW-1831 J-8 · HR §5.10-E] 「이 등급 체계를 다른 리뷰 종류에도 적용」의 대상 — 1단계에서 고른 다른 리뷰 종류의
   * 확정 칸(하향은 차수 칸 전부). 같은 하향의 다른 차수는 `1차 등급 체계로 맞추기` 가 따로 맡는다.
   */
  const gradeShareRows = confirmRows.filter((r) => r.baseType !== tplType);
  const gradeShareNames = gradeShareRows.map((r) => r.label).join(' · ');
  /**
   * 그 칸들의 편집 버퍼에서 등급 체계(등급 목록 · 절대/상대 · 상대 비율 적용 범위)만 지금 것으로 바꾼다. 항목은 그대로다.
   * 라이브러리 원본은 저장할 때까지 그대로이고, 확정된 칸은 확정본과 달라져 「확정 · 수정 중」이 된다.
   * 버퍼가 없는 칸은 그 칸을 열면 올라올 내용(내려 둔 것 → 확정본 → 종전 동작)에 등급만 바꿔 내려 둔다.
   */
  const shareGradesToOtherTypes = () => {
    setPendingGradeShare(false);
    if (gradeShareRows.length === 0) return;
    const withGrades = (b) => ({
      ...b,
      grades: tplGrades.map((g) => ({ ...g })),
      absolute: tplAbsolute,
      ratioScope: tplRatioScope,
    });
    const typeBufs = { ...tplTypeBuffers };
    const buffers = { ...tplRoundBuffers };
    const stamps = {};
    for (const type of [...new Set(gradeShareRows.map((r) => r.baseType))]) {
      const slot = typeFirstSlot(typeBufs, type);
      if (slot.fromConfirmed) {
        stamps[type] = bufferFingerprint(slot.buffer.questions, slot.buffer.grades);
      }
      typeBufs[type] = { ...withGrades(slot.buffer), confirmedId: phaseTemplateMap[type] || null };
    }
    // 하향 2차 이후 — 지금 하향을 편집하지 않으므로 전부 차수 버퍼에 있다.
    for (const r of gradeShareRows.filter((x) => x.baseType === 'leader' && x.round > 1)) {
      let b = buffers[r.round];
      if (!b) {
        b = confirmedRoundBuffer(r.round);
        if (b) stamps[r.type] = bufferFingerprint(b.questions, b.grades);
      }
      buffers[r.round] = withGrades(b ?? emptyRoundBuffer());
    }
    stampConfirmed(stamps);
    setTplTypeBuffers(typeBufs);
    setTplRoundBuffers(buffers);
    setGradesSharedTo(gradeShareNames);
  };
  const toggleRationale = (id) =>
    setTplQuestions((qs) =>
      qs.map((q) => (q.id === id ? { ...q, requiresRationale: !q.requiresRationale } : q)),
    );
  const removeQuestion = (id) =>
    setTplQuestions((qs) => qs.filter((q) => q.id !== id));
  const addQuestion = (section, text, type, extra = {}) => {
    const { ai = false, growthType = null } = extra;
    // [PW-602 ④] 설명 항목은 제목이 «선택»이다 — 본문(설정 패널)이 실체다.
    const isNote = type === NOTE_KIND;
    if (!isNote && !text.trim()) return;
    const id = `c${Date.now()}_${text.length}`;
    if (isNote) {
      setTplQuestions((qs) => [
        ...qs,
        { id, section, text: text.trim(), itemKind: NOTE_KIND, type: null, ai: false },
      ]);
      // 본문 없이는 아무것도 아닌 항목이라 설정 패널을 바로 연다.
      setTplEditingId(id);
      return;
    }
    setTplQuestions((qs) => [
      ...qs,
      {
        id,
        section,
        text: text.trim(),
        type,
        // [PW-3076 · J-11] 손으로 더한 항목은 «AI 초안» 끔으로 태어난다 — 초안이 만든 서술형만 켬.
        // [PW-3158] 추가 줄에서 체크하고 더한 서술형만 켬(줄이 서술형에만 체크 칸을 두고 넘긴다).
        ai: type === 'textarea' && !!ai,
        // [PW-3158 · hr §5.11-G 자리 ①] 추가 줄에서 고른 리포트 칸(셀프 서술형만 — 줄이 그때만 넘긴다).
        ...(type === 'textarea' && growthType ? { growthType } : null),
        /*
         * PW-433 ③ — 새 체크박스는 **빈 선택지 목록을 실제로 들고** 태어난다.
         * 🔴 `options` 를 비워 두면(undefined) 저장 페이로드에도 안 실려, 서버가
         * 「선택지를 정한 적 없는 구 항목」으로 보고 통과시킨다 — 화면엔 빈 선택지 칸이
         * 두 개 떠 있는데 저장은 조용히 성공하고, 만들어진 항목은 제목 1개짜리 구 체크박스가
         * 된다. 티켓이 신고한 바로 그 증상이다. 목록을 들려 보내야 §5.11-B 저장 차단이 걸린다.
         */
        ...(type === 'checkbox' ? { options: DEFAULT_CHECK_OPTIONS } : null),
      },
    ]);
    // PW-433 §5.11-B — 척도·체크박스는 추가 설정 없이는 미완성인 유형이라 패널을 바로 연다.
    if (type === 'rating' || type === 'checkbox') setTplEditingId(id);
  };

  /* ── PW-433 항목 단위 설정 ──────────────────────────────────────────────
     🔴 이 핸들러들은 **API 를 호출하지 않는다.** 편집 버퍼만 고치고, 영속화는
     `템플릿 저장` 또는 사이클 생성 한 번뿐이다 — 항목마다 저장 요청을 보내면
     위자드 이탈 시 반쯤 저장된 템플릿이 남는다 (policy §5.11-C 「API 호출」). */
  const patchQuestion = (id, patch) =>
    setTplQuestions((qs) => qs.map((q) => (q.id === id ? { ...q, ...patch } : q)));

  const checkOptionsOf = (q) =>
    q.options && q.options.length ? q.options : DEFAULT_CHECK_OPTIONS;
  const patchCheckOption = (q, oid, label) =>
    patchQuestion(q.id, {
      options: checkOptionsOf(q).map((o) => (o.id === oid ? { ...o, label } : o)),
    });
  const addCheckOption = (q) => {
    const cur = checkOptionsOf(q);
    if (cur.length >= CHECK_MAX_OPTIONS) return;
    patchQuestion(q.id, { options: [...cur, { id: `o${Date.now()}`, label: '' }] });
  };
  const removeCheckOption = (q, oid) => {
    const cur = checkOptionsOf(q);
    if (cur.length <= CHECK_MIN_OPTIONS) return;
    patchQuestion(q.id, { options: cur.filter((o) => o.id !== oid) });
  };

  // 셀프 템플릿은 작성자=피평가자라 「피평가자 공개」가 성립하지 않는다 — 4축 대신 공개 대상 둘(HR·위원회)만 고른다(PW-3752).
  const disclosureSupported = tplType !== 'self';
  // [PW-3752] 셀프 기본값(null = 둘 다 꺼짐)을 하향 기본값으로 메우지 않는다 — 메우면 셀프 답이 «피평가자·HR·위원회 공개»로 읽혔다.
  const disclosureOf = (q) =>
    tplType === 'self'
      ? selfDisclosureFrom(q.disclosure?.audience) ?? { audience: [] }
      : q.disclosure || DEFAULT_DISCLOSURE[tplType] || DEFAULT_DISCLOSURE.leader;
  const patchDisclosure = (q, patch) =>
    patchQuestion(q.id, { disclosure: { ...disclosureOf(q), ...patch } });
  const toggleAudience = (q, aid) => {
    if (tplType === 'self') {
      patchQuestion(q.id, { disclosure: toggleSelfAudience(q.disclosure, aid) });
      return;
    }
    const cur = disclosureOf(q).audience || [];
    patchDisclosure(q, {
      audience: cur.includes(aid) ? cur.filter((x) => x !== aid) : [...cur, aid],
    });
  };
  /** [PW-1831 J-9] 이 평가지에서 `q` 말고 공개 범위를 가진 질문 항목 수 — 설명 블록은 답이 없어 빼고 센다. */
  const otherQuestionCount = (q) =>
    tplQuestions.filter((x) => x.id !== q.id && !isNoteItem(x)).length;
  /** [PW-1831 J-9 · HR §5.10-E] 이 항목의 공개 범위를 이 평가지의 질문 항목 전부에 복사한다(설명 블록 제외). */
  const shareDisclosureToAll = (id) => {
    setPendingDisclosureShare(null);
    const src = tplQuestions.find((x) => x.id === id);
    if (!src) return;
    const d = disclosureOf(src);
    // [PW-3752 · HR J-9] 셀프 평가지는 공개 대상 둘의 켬·끔만 옮긴다(다 꺼졌으면 null).
    const next = () =>
      tplType === 'self'
        ? selfDisclosureFrom(d.audience)
        : { ...d, audience: [...(d.audience || [])] };
    setTplQuestions((qs) =>
      qs.map((x) => (isNoteItem(x) ? x : { ...x, disclosure: next() })),
    );
  };
  /** [PW-1831 J-13] 「최종 등급 결정」 섹션의 등급 항목 수. 섹션 밖의 등급 항목(OKR 달성도 등)은 세지 않는다. */
  const finalGradeItemCount = tplQuestions.filter(
    (q) => q.section === FINAL_GRADE_SECTION && q.type === 'grade',
  ).length;

  const updateGrade = (i, field, value) =>
    setTplGrades((gs) => gs.map((g, idx) => (idx === i ? { ...g, [field]: value } : g)));
  /**
   * PW-433 ④ 등급 서열 이동. **배열 순서가 곧 서열**이라 행을 통째로 맞바꾼다 —
   * 등급명·설명·비율이 함께 움직인다 (policy §5.4.4).
   */
  const reorderGrade = (from, to) =>
    setTplGrades((gs) => {
      const next = [...gs];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
  const addGrade = () =>
    setTplGrades((gs) => (gs.length >= MAX_GRADES ? gs : [...gs, { label: '', desc: '', ratio: 0 }]));
  const removeGrade = (i) =>
    setTplGrades((gs) => (gs.length <= MIN_GRADES ? gs : gs.filter((_, idx) => idx !== i)));
  /* ── [PW-1540 · spec-eval-cycle E2] 같은 양식을 쓰는 다른 리뷰 종류에 항목 수정 반영 ──────────────
     템플릿은 리뷰 종류마다 따로 저장돼 id 로는 종류끼리 겹치지 않는다. 그래서 «같은 양식» 은 항목 구성으로 본다.
     항목 id(템플릿마다 다르다)와 결과 공개 범위·동료 공개·성장 영역(종류마다 따로 정한다 — 서버는 셀프가 아닌
     템플릿의 성장 영역을 비워 저장한다)은 견주지 않는다. */
  const itemSignatureOf = (q) =>
    JSON.stringify([
      q.itemKind === NOTE_KIND ? NOTE_KIND : 'question',
      q.section ?? null,
      String(q.text ?? '').trim(),
      q.type ?? null,
      q.description || null,
      !!q.requiresRationale,
      q.scaleMax ?? null,
      q.scaleAnchorMin || null,
      q.scaleAnchorMax || null,
      (q.options ?? []).map((o) => String(o.label ?? '').trim()),
      !!q.allowMultiple,
      q.descriptionDisplay || 'tooltip',
    ]);
  const templateItemsSignature = (qs) => JSON.stringify((qs ?? []).map(itemSignatureOf));
  /** 키 순서와 무관한 JSON — 값이 없는 칸(`undefined`·`null`)은 빠진 칸과 같게 본다. */
  const stableJson = (v) =>
    JSON.stringify(v, (_k, x) =>
      x && typeof x === 'object' && !Array.isArray(x)
        ? Object.fromEntries(
            Object.keys(x)
              .filter((k) => x[k] != null)
              .sort()
              .map((k) => [k, x[k]]),
          )
        : x,
    );
  /**
   * 칸 `key` 를 `questions` 로 다시 확정할 때 함께 바꿀 수 있는 칸 — 그 칸이 «바꾸기 전» 확정해 둔 템플릿과
   * 항목이 같은 템플릿으로 확정된 다른 칸. 항목이 그대로면(등급만 고쳤으면) 없다.
   * 저장하지 않은 편집이 있는 칸(`확정 · 수정 중`)은 그 편집을 덮지 않게 뺀다. 임시저장을 다시 열면 「수정 중」
   * 지문이 없어 `dirty` 로는 못 가르므로, 내려 둔 버퍼가 확정본과 다른지도 직접 본다.
   */
  const itemShareCandidatesFor = (key, questions) => {
    if (libraryMode && (!onUpdateTemplateItems || !libraryResolved)) return [];
    const base = templateById.get(phaseTemplateMap[key]);
    if (!base) return [];
    const baseSig = templateItemsSignature(base.questions);
    if (templateItemsSignature(questions) === baseSig) return [];
    const parkedEdited = (r, tpl) => {
      const parked = parkedBufferOf(r.type);
      if (!parked) return false;
      // 공개 범위만 고친 편집도 지키려고 항목 전체로 견준다. 초안은 jsonb 로 저장돼 다시 열면 객체 키 순서가
      // 바뀌므로 키 순서와 무관하게 견준다(`JSON.stringify` 로 견주면 손대지 않은 칸도 «고쳤다»가 된다).
      return (
        stableJson(parked.questions ?? []) !== stableJson(tpl.questions ?? []) ||
        stableJson(parked.grades ?? DEFAULT_GRADES) !== stableJson(tpl.grades ?? DEFAULT_GRADES)
      );
    };
    return confirmRows.filter((r) => {
      const tpl = r.type !== key && r.confirmed && !r.dirty ? templateById.get(r.id) : null;
      return !!tpl && templateItemsSignature(tpl.questions) === baseSig && !parkedEdited(r, tpl);
    });
  };
  /**
   * 새 항목에 그 칸의 옛 항목 중 같은 항목이 있으면 그 칸이 정해 둔 공개 범위·동료 공개·성장 영역을 남긴다.
   * 짝이 없는 항목(새로 넣었거나 이름을 고친 항목)은, 리뷰 종류가 다르면 보낸 쪽 값을 옮기지 않고 비워
   * 받는 종류의 기본값을 따르게 한다 — 하향의 공개 설정이 상향의 익명 설정을 덮지 않게.
   */
  const keepItemSettings = (questions, prevQuestions, sameType) =>
    questions.map((q) => {
      const prev = (prevQuestions ?? []).find((p) => itemSignatureOf(p) === itemSignatureOf(q));
      if (prev) {
        return {
          ...q,
          disclosure: prev.disclosure ?? null,
          peerVisible: !!prev.peerVisible,
          growthType: prev.growthType ?? null,
        };
      }
      return sameType ? q : { ...q, disclosure: null, peerVisible: false, growthType: null };
    });
  /** 반영한 칸의 내려 둔 버퍼를 비운다 — 다시 열면 새 확정본이 열린다(`parkedBufferOf` 와 같은 자리). */
  const dropParkedBuffers = (keys) => {
    const typeBufs = { ...tplTypeBuffers };
    const buffers = { ...tplRoundBuffers };
    for (const key of keys) {
      const base = phaseBaseId(key);
      const k = base === 'leader' ? leaderRoundOf(key) : 1;
      if (base === 'leader' && (k > 1 || tplType === 'leader')) delete buffers[k];
      else delete typeBufs[base];
    }
    setTplTypeBuffers(typeBufs);
    setTplRoundBuffers(buffers);
  };
  const applyItemShare = async () => {
    const p = pendingItemShare;
    if (!p || p.busy) return;
    const targets = p.rows.filter((r) => p.selected.includes(r.type));
    if (targets.length === 0) return;
    setPendingItemShare({ ...p, busy: true });
    const ok = [];
    const failed = [];
    for (const r of targets) {
      const cur = templateById.get(r.id);
      const next = cur && {
        ...cur,
        questions: keepItemSettings(p.questions, cur.questions, r.baseType === p.sourceType),
      };
      let saved = null;
      let quiet = false;
      if (next && libraryMode) {
        saved = await Promise.resolve(onUpdateTemplateItems(cur.id, next)).catch((e) => {
          // 앱이 이미 알린 실패(이용 정지 등)는 «못 바꾼 항목» 글에 세지 않는다(PW-2907).
          quiet = isNotifiedFailure(e);
          return null;
        });
      } else if (next) {
        setLocalTemplates((prev) => prev.map((x) => (x.id === cur.id ? next : x)));
        saved = next;
      }
      if (saved) {
        confirmTemplateFor(r.type, saved, undefined, next.questions, next.grades);
        ok.push(r);
      } else if (!quiet) {
        failed.push(r);
      }
    }
    dropParkedBuffers(ok.map((r) => r.type));
    setPendingItemShare(null);
    if (ok.length === 0 && failed.length === 0) return;
    setItemShareResult({ ok: ok.map((r) => r.label), failed: failed.map((r) => r.label) });
  };
  const saveTemplate = () => {
    const name = tplName.trim();
    if (!name || !tplGradesValid) return;
    setItemShareResult(null);
    // [PW-1540] 저장 «전» 확정을 기준으로 고른다 — 저장하면 그 칸의 확정이 새 템플릿으로 바뀐다.
    const shareRows = itemShareCandidatesFor(tplKey, tplQuestions);
    const sourceLabel = confirmRowOf(tplKey)?.label ?? '';
    const offerItemShare = (saved) => () => {
      const rows = shareRows.filter((r) => r.id !== saved.id);
      if (rows.length > 0) {
        setPendingItemShare({
          source: sourceLabel,
          sourceType: tplType,
          questions: tplQuestions,
          rows,
          selected: rows.map((r) => r.type),
          busy: false,
        });
      }
    };
    const tpl = {
      id: `tpl${savedTemplates.length}_${name.length}`,
      name,
      reviewType: tplType,
      version: tplVersion,
      // [PW-1050] 피평가자 공개 여부는 항목의 결과 공개 범위(`disclosure`)에 있다. 셀프는
      // 공개 대상 둘(HR·위원회)만 들고 다 꺼지면 null 이다(PW-3752).
      questions: tplQuestions,
      grades: tplGrades,
      absolute: tplAbsolute,
      ratioScope: tplRatioScope,
    };
    if (libraryMode) {
      setTplSaveAttempt({ name: tplName, questions: tplQuestions, grades: tplGrades });
      // 🔴 마법사를 끝내거나 사이클을 오픈해야 등재되는 지연 저장은 금지다 —
      // 사용자가 "저장했는데 없다" 고 느끼는 지점이 정확히 여기다(정책 §3).
      if (tplSaving) return;
      setTplSaving(true);
      const done = Promise.resolve(onSaveTemplate?.(tpl));
      done.then(
        () => setTplSaving(false),
        () => setTplSaving(false),
      );
      done.then((saved) => {
        if (!saved) return; // 실패 사유는 templateSaveError 로 온다. 입력은 남긴다.
        setTplName('');
        setTplSaved(true);
        // PW-441 §5.10-D — 저장 «성공» 이 곧 이 사이클의 그 유형 확정이다.
        // 서버가 돌려준 id 로 확정해야 한다(로컬 임시 id 로 적으면 가리킬 대상이 없다).
        // [PW-1594] 하향이면 지금 편집 중인 «차수» 칸을 확정한다.
        // [PW-1540] 확정을 바꾸는 확인 창(A → B)에서 취소하면 함께 반영도 묻지 않는다.
        confirmTemplateFor(tplKey, saved, offerItemShare(saved), tpl.questions, tpl.grades);
        if (tplType === 'leader') markRoundStarted(tplRound);
      });
      return;
    }
    setLocalTemplates((prev) => [tpl, ...prev]);
    setTplName('');
    setTplSaved(true);
    confirmTemplateFor(tplKey, tpl, offerItemShare(tpl));
    if (tplType === 'leader') markRoundStarted(tplRound);
  };
  /**
   * 라이브러리에서 불러오기 — 서버 복제가 아니라 **편집 버퍼 프리필**이다. 이후 항목을 고쳐도
   * 라이브러리 원본은 바뀌지 않는다 (policy §5.10.1 「불러오기 = 프리필」).
   *
   * 🔴 PW-435 ③ × PW-434 ④ 접점 — 불러오기는 **두 번째 `setTplType` 경로**다. 1단계에서 고르지
   * 않은 평가 종류는 유형 카드 클릭으로는 못 가게 막혀 있는데(`selectTplType` 호출 자체가
   * 비활성), 불러오기에는 같은 가드가 없어서 「하향만 켠 사이클에서 셀프용 템플릿을 만드는」
   * 상황이 그대로 재현됐다. 각각은 맞고 **합치면 뚫린 자리**다.
   *
   * ⚠ 가드를 «화면» 이 아니라 «함수» 에 둔다. 이 함수를 부르는 진입점이 둘이기 때문이다 —
   * ① 상단 「저장된 템플릿에서 시작」 카드 ② 「전체 목록에서 찾기」 모달의 행. ①은 현재 유형만
   * 노출해 지금은 안전하지만, 화면에만 두면 **다음 진입점이 생길 때 또 뚫린다.**
   */
  const loadTemplate = (tpl) => {
    const type = tpl.reviewType || 'self';
    if (!reviewTypes.includes(type)) return;
    // 모달은 먼저 닫는다 — 확정 갈아 끼우기 확인이 그 위에 겹쳐 뜨면 안 된다.
    setTplPickerOpen(false);
    setTplPeek(null);
    // PW-441 §5.10-D — 불러오기 «완료» 가 곧 확정이다. 이미 다른 것으로 확정돼 있으면
    // 버퍼 프리필까지 통째로 확인 뒤로 미룬다(취소하면 화면이 그대로 남는다).
    /* [PW-1594] 하향 템플릿은 지금 편집 중인 차수 칸으로 들어간다(다른 유형을 편집 중이었으면 1차).
       `tplType` 이 하향이 아니면 차수는 늘 1이다(`openTplSlot`). */
    const key = type === 'leader' && tplType === 'leader' ? tplKey : type;
    const apply = () => {
      // [PW-1831 J-10] 다른 유형의 템플릿을 불러와 유형이 바뀌면 지금 유형의 편집을 그 유형에 내려 둔다.
      if (type !== tplType && !(tplType === 'leader' && tplRound > 1)) {
        setTplTypeBuffers((m) => {
          const next = { ...m, [tplType]: { ...captureTplBuffer(), confirmedId: phaseTemplateMap[tplType] || null } };
          delete next[type];
          return next;
        });
      }
      setTplType(type);
      if (type === 'leader') markRoundStarted(leaderRoundOf(key));
      setTplName(tpl.name);
      setTplVersion(tpl.version);
      setTplQuestions(tpl.questions);
      setTplGrades(tpl.grades);
      setTplAbsolute(!!tpl.absolute);
      setTplRatioScope(tpl.ratioScope || 'div');
      setTplAiDrafted(false);
      // PW-434 ③ 고정 바가 읽는 출처. 스냅샷을 함께 들고 있어야 «그 뒤에 고쳤는지» 를 말할 수 있다.
      setTplLoadedFrom({
        name: tpl.name,
        revision: tpl.revision || 1,
        snapshot: loadedSnapshotOf(tpl),
      });
    };
    // 다른 템플릿으로 이미 확정돼 있으면 더 무거운 «A → B» 확인 하나만 띄운다 — 두 번 묻지 않는다.
    const prevId = phaseTemplateMap[key];
    if (prevId && prevId !== tpl.id) {
      confirmTemplateFor(key, tpl, apply);
      return;
    }
    // 그 밖의 모든 불러오기(확정 없음·같은 템플릿 다시)도 편집 중인 항목·등급을 덮어쓰므로
    // 먼저 묻는다 (library policy §11 「불러오기 확인」 · cycle-hr §5.10.1). 취소하면 아무것도 안 바뀐다.
    setPendingTplLoad({ run: () => confirmTemplateFor(key, tpl, apply) });
  };

  const togglePeerMode = (key) =>
    setPeerAssignModes((prev) =>
      prev.includes(key)
        ? prev.filter((x) => x !== key)
        : [...prev, key],
    );

  const toggleIn = (setter) => (value) =>
    setter((prev) =>
      prev.includes(value) ? prev.filter((x) => x !== value) : [...prev, value],
    );
  // 「리뷰 & 조정」 이동. 대상 → 제외는 manual, 제외 → 대상은 자동 판정 무시(keep).
  /* 규칙 5 · E17 (v2.45 · 어니스트 2026-08-30 ③) — **되돌리기는 반대편 목록에 «넣는»
     것이 아니라 자기 목록에서 «빼는» 것이다.**

     종전 구현은 어느 쪽을 되돌리든 `keptIds` 에 넣어, 실수로 뺐다가 되돌린 사람에게도
     「수동 포함」 배지가 붙었다. 그 배지는 «규칙을 사람이 뒤집었다»는 뜻이라, 뒤집은
     것이 없는 사람에게 붙으면 다음 사람이 그를 «규칙 예외»로 읽는다.

     불변식: `manualInclude ⊆ 규칙 제외자` · `manualExclude ∩ 규칙 제외자 = ∅`. */
  const excludeOne = (id) => {
    markManualAdjust();
    // 「수동 포함」 상태의 규칙 제외자를 다시 빼면 **규칙 사유로 돌아간다**(수동 제외 아님).
    if (keptIds.includes(id)) {
      setKeptIds((prev) => prev.filter((x) => x !== id));
      return;
    }
    setManualExcludedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };
  const includeOne = (id) => {
    markManualAdjust();
    // 수동 제외를 되돌리면 **배지 없이 원상**이다.
    // [PW-2076 W3-a] 규칙 제외자는 수동 제외 명단에 남아 있어도 규칙 제외로 보이므로 「수동 포함」으로 되돌린다.
    if (manualExcludedIds.includes(id) && !ruleExcludedIdSet.has(id)) {
      setManualExcludedIds((prev) => prev.filter((x) => x !== id));
      return;
    }
    setManualExcludedIds((prev) => prev.filter((x) => x !== id));
    setKeptIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  /* ── PW-443 대상자 모집단 = 조직 트리에서 고른 단위의 인원 ────────────────────
     구 「대상 범위」 모드 분기(전체/부서/축/개별)는 사라졌다. 모집단을 정하는 손잡이는
     조직 트리 하나이고, 축(직급·고용형태·직렬·직군·직책)은 **표시만** 거르는 필터다. */
  const hasOrgUnits = Array.isArray(orgUnits) && orgUnits.length > 0;
  /* PW-3945 — 대상 법인이 모집단을 먼저 좁힌다. 조직 선택·수동 제외/포함 기록은 손대지 않고 계산에서만 뺀다. */
  const targetEntity = resolveTargetEntities({
    legalEntities,
    loading: legalEntitiesLoading,
    error: legalEntitiesError,
    candidates,
    mode: entityMode,
    ids: entityIds,
  });
  const population = populationOf(
    candidates,
    targetEntity.targetIds,
    openedManage ? new Set(participants.map((p) => p.memberId)) : null,
  );
  const entityNameOf = (id) => targetEntity.list.find((e) => e.id === id)?.name ?? '';
  const unitEntity = targetEntity.on && targetEntity.known ? legalEntities?.unitEntity : null;
  const builtOrgTree = buildOrgTree(orgUnits, candidates, unitEntity ? (id) => unitEntity[id] : undefined);
  // 법인 순서(본사 먼저)로 세운다 — 트리와 가운데 명단의 묶음 순서가 같다.
  // 회사에 바로 붙은 사람(대표)의 줄은 본사 법인 아래에 선다 — 소속 조직이 없는 사람은 본사 법인으로 센다(OE4).
  const entityTree = unitEntity
    ? builtOrgTree.map((d) => (d.entityId ? d : { ...d, entityId: legalEntities.hqId }))
    : null;
  const orgTree = entityTree
    ? targetEntity.list.flatMap((e) => entityTree.filter((d) => d.entityId === e.id))
    : builtOrgTree;
  const targetsLoading = candidatesLoading || orgUnitsLoading;
  const unitKeyOf = (c) => orgUnitKeyOf(c, hasOrgUnits);
  /** 트리가 아는 단위 id 전체 — 여기 없는 소속은 「미지정」으로 모은다. */
  const knownUnitIds = new Set(
    orgTree.flatMap((d) => [
      ...(d.selfSelectable ? [d.id] : []),
      ...d.teams.map((t) => t.id),
    ]),
  );
  const bucketOf = (c) => {
    const key = unitKeyOf(c);
    return knownUnitIds.has(key) ? key : UNASSIGNED_ORG_ID;
  };
  const hasUnassigned = candidates.some((c) => bucketOf(c) === UNASSIGNED_ORG_ID);
  /** 부서 행이 한 번에 켜고 끄는 단위들. */
  const unitsOfDeptRaw = (d) => [
    ...(d.selfSelectable ? [d.id] : []),
    ...d.teams.map((t) => t.id),
  ];
  /** 트리가 아는 단위 전부 — 「전체」 체크와 초기 전체 선택(규칙 10)이 이걸 쓴다. */
  const allUnitIdsRaw = [
    ...orgTree.flatMap(unitsOfDeptRaw),
    ...(hasUnassigned ? [UNASSIGNED_ORG_ID] : []),
  ];

  /**
   * 구 사이클 환산 — 「대상 범위」 모드로 저장돼 `targetScope` 가 없는 사이클을 관리로 열 때.
   *
   * 참여자들이 실제로 걸려 있는 조직을 켜고, 그 조직에 있으면서 참여자가 아닌 사람을
   * 수동 제외로 채운다. 결과 명단은 저장돼 있던 참여자와 **정확히 같다** — 어느 모드로
   * 만들어졌든 마찬가지다. 참여자가 없어 환산할 근거가 없으면 **아무것도 켜지 않는다**:
   * 대상자를 조용히 0명으로 만드는 것보다 「조직을 선택하세요」가 낫다.
   *
   * 상태가 아니라 파생값이다 — 후보 명단이 늦게 도착해도 도착하는 렌더에서 바로 맞는
   * 값이 나오고, 이펙트로 상태를 뒤늦게 덮어쓰는 경로가 없다.
   */
  const legacyScope = (() => {
    /* PW-700 — 옛 사이클에 제외 조건만 저장되면 `targetScope` 는 있지만 조직 키가 없다.
       판정은 «조직 선택이 저장돼 있나» 로 한다. */
    if (!isManage || cycle?.targetScope?.orgIds || participants.length === 0) return null;
    const memberIds = participants.map((p) => p.memberId);
    const units = new Set(
      candidates.filter((c) => memberIds.includes(c.id)).map(bucketOf),
    );
    if (units.size === 0) return null;
    return {
      orgIds: units,
      manualExclude: candidates
        .filter((c) => units.has(bucketOf(c)) && !memberIds.includes(c.id))
        .map((c) => c.id),
    };
  })();
  /* 규칙 10 · E14 (v2.45 · 어니스트 2026-08-30 ①) — **새 사이클은 전 조직 체크로 연다.**
     제외 조건 외 인원은 기본 평가 대상이므로, 아무도 안 골라진 채 열리면 HR 이
     「누구를 평가하나」가 아니라 「어디서부터 시작하나」를 먼저 묻게 된다.

     🔴 관리 모드에는 걸지 않는다 — 환산할 근거가 없는 구 사이클(E13)은 «조직 미선택»
     으로 열려야 한다. 거기에 전체 선택을 씌우면 저장돼 있던 대상자가 조용히 «전원» 이 된다.
     🔴 상태가 아니라 파생값이다 — 후보·조직 목록이 늦게 도착해도 도착하는 렌더에서
     바로 맞는 값이 나온다. 그리고 HR 이 전부 해제하면 `orgSelEdit` 이 빈 Set(널이 아님)
     이라 여기로 안 떨어진다 — 「전부 해제」가 다음 렌더에 도로 켜지지 않는다. */
  const initialAllScope =
    !isManage && allUnitIdsRaw.length > 0 ? new Set(allUnitIdsRaw) : null;
  const orgSelSaved =
    orgSelEdit ?? legacyScope?.orgIds ?? initialAllScope ?? EMPTY_ORG_SEL;
  /* [PW-1591 J-4] 회사 노드가 트리에 생기기 전에 저장된 선택은 대표를 「미지정」으로 골랐다.
     그 값을 그대로 읽으면 대표가 조용히 대상에서 빠지므로, HR 이 이 화면에서 아직 손대지
     않았다면 「미지정」을 고른 선택에 회사 노드를 함께 켠다. */
  const companyRootId = orgTree.find((d) => d.companyRoot)?.id;
  const orgSel =
    !orgSelTouched &&
    companyRootId &&
    orgSelSaved.has(UNASSIGNED_ORG_ID) &&
    !orgSelSaved.has(companyRootId)
      ? new Set([...orgSelSaved, companyRootId])
      : orgSelSaved;
  /** 대상 조직이 아직 임시값인가 — 손대지 않았고(파생값) 후보·조직 트리가 오는 중이다. 이때의 `orgIds` 는 저장하지 않는다(`deferredStepSave`). */
  const orgScopeProvisional = !isManage && orgSelEdit === null && targetsLoading;
  const manualExcludedIds =
    manualExcludedEdit ?? legacyScope?.manualExclude ?? EMPTY_IDS;
  const keptIds = keptEdit ?? EMPTY_IDS;
  /* 「손대지 않음(null)」을 현재 값으로 확정하고 나서 갱신한다. 이벤트 핸들러는 이
     렌더의 값을 보고 부르므로 함수형 갱신자도 여기서 안전하게 풀린다. */
  const setOrgSel = (next) => {
    setOrgSelTouched(true);
    setOrgSelEdit(typeof next === 'function' ? next(orgSel) : next);
  };
  const setManualExcludedIds = (next) =>
    setManualExcludedEdit(typeof next === 'function' ? next(manualExcludedIds) : next);
  const setKeptIds = (next) =>
    setKeptEdit(typeof next === 'function' ? next(keptIds) : next);
  const unitsOfDept = unitsOfDeptRaw;
  const scopedCandidates = population.filter((c) => orgSel.has(bucketOf(c)));
  const unitCounts = population.reduce((acc, c) => {
    const id = bucketOf(c);
    return acc.set(id, (acc.get(id) ?? 0) + 1);
  }, new Map());
  const countOfUnit = (unitId) => unitCounts.get(unitId) ?? 0;
  /** PW-3945 — 대상 법인 밖 조직은 고를 수 없다. 파견자가 있는 조직만 그 사람 몫으로 열린다(O-5). */
  const hqEntityId = targetEntity.list[0]?.id;
  const unitLocked = (unitId) =>
    !!unitEntity &&
    !!targetEntity.targetIds &&
    countOfUnit(unitId) === 0 &&
    !targetEntity.targetIds.has(unitEntity[unitId] ?? hqEntityId);
  const openUnitsOf = (ids) => ids.filter((id) => !unitLocked(id));
  /** 화면이 «고른 조직»으로 그릴 것 — 잠긴 조직은 고른 기록이 남아 있어도 빼고 그린다. */
  const orgSelShown = targetEntity.targetIds ? new Set(openUnitsOf([...orgSel])) : orgSel;
  /** 골랐는데 사람이 없는 것과 아직 안 고른 것을 가른다 — 경고는 앞의 것만(OE5). */
  const entityEmpty = !!targetEntity.targetIds && targetEntity.picked.length > 0 && population.length === 0;
  const entityUnpicked = !!targetEntity.targetIds && targetEntity.picked.length === 0;
  const targetZeroWarn = (n) => n === 0 && (scopedCandidates.length > 0 || entityEmpty);

  // 발령 이력 근거 — "이 사람의 이 필드가 언제 바뀌었나". 현재 값(candidates)만으로는
  // 알 수 없어 소비 측이 appointmentChanges 로 넣어 준다. 비어 있으면 규칙이 아무도 못 잡는다.
  const changedInPeriod = (userId, field) =>
    appointmentChanges.some(
      (a) =>
        a.userId === userId &&
        a.field === field &&
        (!startDate || a.date >= startDate) &&
        (!endDate || a.date <= endDate),
    );
  const changedRelativeTo = (userId, field, ref, direction) =>
    appointmentChanges.some(
      (a) =>
        a.userId === userId &&
        a.field === field &&
        (direction === 'after' ? a.date > ref : a.date < ref),
    );

  // §4.1.1 제외 조건 필터 — 개별 선택 모드는 관리자가 직접 고른 명단이므로 적용하지 않는다.
  // 구 '개별 선택' 모드가 사라져 제외 조건을 끄는 분기도 함께 없어졌다 —
  // 모집단은 언제나 조직 트리가 정하고, 조건은 그 위에서 항상 돈다.
  /* PW-1049 — 소비자가 서버 판정을 넘기면 그것을 쓴다(아래 화면 판정은 넘기지 않을 때만).
     모집단(고른 조직)으로 자르는 것은 판정이 아니라 선택이라 여기서 한다. */
  const scopedCandidateIds = new Set(scopedCandidates.map((c) => c.id));
  const liveAutoExclusions = Array.isArray(ruleExclusions)
    ? ruleExclusions.filter((e) => scopedCandidateIds.has(e.memberId))
    : scopedCandidates.flatMap((c) => {
        if (excludeOnLeave && c.employmentStatus === 'on_leave') {
          return [{ memberId: c.id, exclusionType: 'leave' }];
        }
        if (excludeHireDate && hireDateRef && c.hireDate) {
          const after = hireDateDirection === 'after';
          const hit = after ? c.hireDate > hireDateRef : c.hireDate < hireDateRef;
          if (hit) {
            return [
              {
                memberId: c.id,
                exclusionType: 'hire_date',
                referenceDate: hireDateRef,
                referenceDateDirection: hireDateDirection,
              },
            ];
          }
        }
        // 평가 기간 중 직무가 바뀐 사람(발령 이력 근거). 기간은 1단계에서 고른 평가 기간.
        if (excludeRoleChange && changedInPeriod(c.id, 'jobTitle')) {
          return [{ memberId: c.id, exclusionType: 'role_change' }];
        }
        /* §5.3.1 15번 — 고용유형 조건. 값 여럿을 고르면 그중 하나라도 해당하면 제외다.
           사유에 값을 함께 실어야 제외 패널이 `고용유형 · 인턴` 으로 적을 수 있다. */
        if (
          excludeEmploymentType &&
          employmentTypeValues.length > 0 &&
          c.employmentType &&
          employmentTypeValues.includes(c.employmentType)
        ) {
          return [
            {
              memberId: c.id,
              exclusionType: 'employment_type',
              exclFieldLabel: 'employment_type',
              exclFieldValue: c.employmentType,
            },
          ];
        }
        // 직급(jobLevel) 변경일 기준 — 기준일 이전/이후에 승진한 사람.
        if (excludePromotion && promotionRef) {
          const hit = changedRelativeTo(c.id, 'jobLevel', promotionRef, promotionDirection);
          if (hit) {
            return [
              {
                memberId: c.id,
                exclusionType: 'promotion_change',
                referenceDate: promotionRef,
                referenceDateDirection: promotionDirection,
              },
            ];
          }
        }
        return [];
      });
  /* PW-700 — 지금 화면의 제외 조건 한 벌. 저장(targetScope · 초안 · 프리셋)과 «건드렸나» 판정이 같이 쓴다. */
  const exclusionRulesNow = {
    onLeave: excludeOnLeave,
    hireDate: excludeHireDate,
    hireDateRef,
    hireDateDirection,
    roleChange: excludeRoleChange,
    promotion: excludePromotion,
    promotionRef,
    promotionDirection,
    employmentType: excludeEmploymentType,
    employmentTypeValues,
  };
  /* 처음 열린 순간의 조건. 되돌려 원래 값과 같아지면 다시 기록대로 보인다. */
  const [openedRulesKey] = useState(() => JSON.stringify(exclusionRulesNow));
  /* PW-1049 — 조건·기간이 바뀌면 소비자에게 알린다(서버에 다시 묻게). 상태를 덮어쓰는 이펙트가
     아니라 바깥에 알리기만 한다 — 이 파일이 이펙트를 피하는 이유(PW-440)에 걸리지 않는다. */
  const exclusionQueryKey = JSON.stringify({
    rules: exclusionRulesNow,
    startDate: startDate || null,
    endDate: endDate || null,
  });
  useEffect(() => {
    onExclusionRulesChange?.(JSON.parse(exclusionQueryKey));
  }, [exclusionQueryKey, onExclusionRulesChange]);
  /* PW-1459 E4 — 제외 조건이 바뀌어 다시 판정해도 수동 제외·수동 포함은 그대로다. 마지막 수동
     조정 뒤로 조건이 바뀌었으면 그 사실을 「수동 조정 N건은 유지했습니다」로 말한다. */
  const rulesKeyNow = JSON.stringify(exclusionRulesNow);
  const [rulesAtManual, setRulesAtManual] = useState(openedRulesKey);
  const markManualAdjust = () => setRulesAtManual(rulesKeyNow);
  const manualAdjustCount = manualExcludedIds.length + keptIds.length;
  const showManualKept = manualAdjustCount > 0 && rulesKeyNow !== rulesAtManual;
  const rulesPinned =
    isManage &&
    Array.isArray(recordedExclusions) &&
    JSON.stringify(exclusionRulesNow) === openedRulesKey;
  const scopedIdSet = new Set(scopedCandidates.map((c) => c.id));
  const autoExclusions = rulesPinned
    ? recordedExclusions.filter(
        (e) => e.exclusionType !== 'manual' && scopedIdSet.has(e.memberId),
      )
    : liveAutoExclusions;
  /* [PW-2076 §5.1-D W3-a] 규칙 제외가 수동 제외를 이긴다 — `manual_exclude ∩ 규칙 제외자 = ∅`.
     판정 응답 전에 [모두 제외]를 눌러 퇴사자가 수동 제외 명단에 들어가도, 판정이 오면 사유는
     `퇴사 처리됨` 이다(«수동 제외»로 덮지 않는다 · §5.5.3 규칙 5). */
  const ruleExcludedIdSet = new Set(autoExclusions.map((e) => e.memberId));
  /* [PW-2076 W3-b] 제외 조건 맨 위 고정 행의 «해당 n명» — 서버가 조건과 상관없이 늘 빼는 퇴사자(PW-1963). */
  const resignedRuleCount = autoExclusions.filter((e) => e.exclusionType === 'resigned').length;
  // 0단계 '리뷰 & 조정' 에서 손으로 뺀 사람(개별 지정 제외).
  const manualExclusions = manualExcludedIds
    .filter((id) => !ruleExcludedIdSet.has(id) && scopedCandidates.some((c) => c.id === id))
    .map((id) => ({ memberId: id, exclusionType: 'manual' }));
  const exclusions = [
    ...manualExclusions,
    ...autoExclusions.filter((e) => !keptIds.includes(e.memberId)),
  ];
  const excludedIds = new Set(exclusions.map((e) => e.memberId));
  const targetMembers = scopedCandidates.filter((c) => !excludedIds.has(c.id));
  const excludedMembers = scopedCandidates.filter((c) => excludedIds.has(c.id));
  const targetIds = targetMembers.map((c) => c.id);
  const targetCount = targetIds.length;
  // PW-1945 — 4단계에서 뺀 사람은 «대상»이 아니라 세지 않는다(HR 정책 §5.1-C 엣지 ①).
  const smallTeamIdSet = new Set(smallTeamMemberIds ?? []);
  const smallTeamTargets = targetMembers.filter((c) => smallTeamIdSet.has(c.id));
  /* [PW-1591 J-3 · 정책 §5.5.11] 직급·입사일이 빈 사람 — 직급별 템플릿·입사일 제외 조건이 이 값을
     읽어서, 비면 조용히 빗나간다. 요약은 필터·검색과 무관하게 «대상 전체»로 센다. 막지 않는다. */
  const missingOf = (c) => ({ jobLevel: !c.jobLevel, hireDate: !c.hireDate });
  const missingTargets = targetMembers.filter((c) => !c.jobLevel || !c.hireDate);
  /* pivit-work PW-4414 — 미가입 대상자. J-3 처럼 대상 전체로 센다. 저절로 빼지도, 막지도 않는다. */
  const unjoinedTargets = targetMembers.filter((c) => c.unjoined);
  const unjoinedMark = (c) =>
    c.unjoined &&
    L.targetUnjoined && (
      <Tooltip content={L.targetUnjoinedTip}>
        <span className="evc-roster-missing" data-testid={`evc-wiz-unjoined-${c.id}`}>
          {' '}
          {L.targetUnjoined}
        </span>
      </Tooltip>
    );
  const exclusionOf = (id) => exclusions.find((e) => e.memberId === id);
  const exclusionReasonOf = (id) => exclusionOf(id)?.exclusionType ?? 'manual';
  /* 제외 사유 라벨 — 제외 명단의 사유 칸과 «수동 포함» 배지의 말풍선이 같은 말을 쓴다. */
  const exclusionLabelOf = (e) =>
    e.exclusionType === 'manual'
      ? L.targetManualExclude
      : e.exclusionType === 'employment_type'
        ? fill(L.targetReasonEmploymentType, { value: optionName('employmentType', e.exclFieldValue ?? '') })
        : (L[`exclusionType_${e.exclusionType}`] ?? e.exclusionType);
  /* [PW-1872] 되돌린 사람의 원래 제외 사유 — 배지에 마우스를 올리면 보인다. 규칙이 바뀌어 더는
     걸리지 않으면 사유가 없으므로 말풍선도 달지 않는다. */
  const keptReasonOf = (id) => {
    const e = autoExclusions.find((x) => x.memberId === id);
    return e ? exclusionLabelOf(e) : null;
  };

  /* ── PW-1594 §5.13.4 4단계 ④ 하향 평가자 ──────────────────────────────────────
     칸 값은 초안(`leaderAssignments`)에 담기고 복원된다. 확정은 초안이 아니라 서버의 배정 표에
     바로 쓴다(design.md 「확정은 초안이 아니라 배정 표에 쓴다」) — 위자드는 그 결과(시각·누가)만 든다.
     오픈 뒤(관리 모드의 연 사이클)에는 이 섹션을 그리지 않는다 — 그때 표는 진행 현황(§5.13.6)이다. */
  const leaderSectionOn = hasLeader && !openedManage;
  const [leaderCellsState, setLeaderCells] = useState(() =>
    Array.isArray(D?.leaderAssignments) ? D.leaderAssignments : [],
  );
  /** 칸 = 대상 명단 × 1~N차. 명단에서 빠진 사람·없어진 차수의 칸은 여기서 떨어진다. */
  const leaderCells = leaderSectionOn
    ? alignLeaderCells(leaderCellsState, targetIds, roundsInUse)
    : [];
  /* [pivit-work PW-2784] 겸직한 대상자의 «겸직 조직장» 칸 — 차수 칸과 따로 든다(초안 `leaderConcurrentAssignments`). */
  const [leaderConcurrentState, setLeaderConcurrent] = useState(() =>
    Array.isArray(D?.leaderConcurrentAssignments) ? D.leaderConcurrentAssignments : [],
  );
  const leaderConcurrent = leaderSectionOn
    ? leaderConcurrentState.filter((c) => targetIds.includes(c.evaluateeId))
    : [];
  const [leaderConfirm, setLeaderConfirm] = useState(() =>
    leaderConfirmFrom(D?.leaderConfirm) ??
    leaderConfirmFrom(leaderConfirmInitial) ??
    (isManage ? leaderConfirmFrom(cycle) : null),
  );
  /** 확정 당시의 명단·차수 지문 — 지금과 다르면 확정 표가 지금 명단을 덮지 못한다(서버 오픈 게이트와 같다). */
  const leaderShapeKey = `${roundsInUse}|${targetIds.join(',')}`;
  const [leaderConfirmShape, setLeaderConfirmShape] = useState(() =>
    D?.leaderConfirmShape ?? null,
  );
  /** 확정이 풀린 사유 `{ kind, count? }` — 요약 바의 「다시 확정 필요」 옆 한 줄. */
  const [leaderUnconfirmed, setLeaderUnconfirmed] = useState(null);
  /* PW-2065 · §5.13.11 — 배정 규칙 · 부담 기준 · 조직별 확정. 셋 다 초안에 담긴다. 조직별 확정은
     `{ [묶음 id]: { at, sig } }` 이고, 지금 그 조직 칸의 지문이 `sig` 와 같을 때만 «확정»이다 — 칸·규칙·
     명단·차수 어느 손잡이로 바뀌든 바뀐 칸의 조직만 풀린다(파생). 전체 확정(서버)은 종전 그대로다. */
  const [leaderRules, setLeaderRulesState] = useState(() => normalizeLeaderRules(D?.leaderRules));
  /* [pivit-work PW-2569] 초안에 담긴 값은 그대로 다시 연다 — 음수·빈 칸을 기본값으로 말없이 바꾸지 않고 칸 아래 안내로 알린다.
     값이 없으면(옛 초안) 기본값. */
  const [leaderLoadLimit, setLeaderLoadLimitState] = useState(() =>
    typeof D?.leaderLoadLimit === 'number' || D?.leaderLoadLimit === null
      ? D.leaderLoadLimit
      : normalizeLoadLimit(D?.leaderLoadLimit),
  );
  const [leaderGroupConfirms, setLeaderGroupConfirms] = useState(() =>
    D?.leaderGroupConfirms && typeof D.leaderGroupConfirms === 'object' ? D.leaderGroupConfirms : {},
  );
  /** 조직 확정이 풀렸을 때 사유로 쓸 마지막 변경 종류(`cellChanged`·`rules`·…). */
  const [leaderChangeKind, setLeaderChangeKind] = useState(null);
  /** 추천 응답이 온(또는 실패한) 요청 키. 로딩 여부는 «지금 키»와 견줘 파생한다. */
  const [leaderRecommendDone, setLeaderRecommendDone] = useState({ key: null, failed: false });
  const [leaderReloadTick, setLeaderReloadTick] = useState(0);
  const [leaderConfirming, setLeaderConfirming] = useState(false);
  /** 섹션 토스트 — `'confirmFailed' | 'conflict'`. */
  const [leaderToast, setLeaderToast] = useState(null);
  const [leaderFailText, setLeaderFailText] = useState('');
  /** 위자드가 아는 사이클 id — 관리 모드의 사이클 · 방금 저장한 초안. 확정·해제 요청에 싣는다. */
  const knownCycleIdRef = useRef(cycle?.id ?? draftCycleId ?? null);
  /** PW-1845 — 1단계 같은 이름 판정이 «자기 자신»을 빼려고 렌더에서 읽는 값(ref 는 렌더에서 못 읽는다). */
  const [selfCycleId, setSelfCycleId] = useState(cycle?.id ?? draftCycleId ?? null);
  /* 비동기 응답이 «그때의 값»이 아니라 지금 값을 보게 하는 자리. 렌더 중에는 읽지도 쓰지도 않는다. */
  const leaderLatest = useRef({});
  useLayoutEffect(() => {
    leaderLatest.current = {
      cells: leaderCellsState,
      concurrent: leaderConcurrentState,
      confirm: leaderConfirm,
      confirmShape: leaderConfirmShape,
      recommend: onRecommendLeaderAssignments,
      unconfirm: onUnconfirmLeaderAssignments,
      rules: leaderRules,
      doneKey: leaderRecommendDone.key,
      // `confirmAllGroups` 는 조직 묶음을 센 뒤 아래 효과가 채운다.
      confirmAllGroups: leaderLatest.current.confirmAllGroups,
    };
  });

  /** 서버에 확정 해제를 알린다. 실패해도 화면은 미확정이다 — 오픈은 화면에서 막히고 서버도 표를 다시 본다. */
  const sendUnconfirm = () => {
    void Promise.resolve(
      leaderLatest.current.unconfirm?.({ cycleId: knownCycleIdRef.current ?? undefined }),
    ).catch(() => {});
  };
  /**
   * 확정을 푼다(§5.13.4 「확정 해제」). 확정 상태에서 칸·명단·차수가 처음 바뀔 때 한 번만 서버에 알린다.
   */
  const dropLeaderConfirm = (kind, count) => {
    if (!leaderConfirm) return;
    setLeaderConfirm(null);
    setLeaderConfirmShape(null);
    setLeaderUnconfirmed({ kind, count });
    sendUnconfirm();
  };
  /* 대상 명단·차수가 확정 당시와 달라졌다 — 이 단계의 여러 손잡이(조직 트리·필터 일괄·제외 조건·
     되돌리기)가 명단을 바꾸므로 한 곳에서 «파생»으로 본다. 서버에서 받은 확정(지문 없음)은 추천을
     처음 받을 때의 명단을 기준으로 삼는다(아래 추천 응답). */
  const leaderStale =
    leaderSectionOn &&
    !!leaderConfirm &&
    leaderConfirmShape !== null &&
    leaderConfirmShape !== leaderShapeKey;
  const leaderStaleKind =
    leaderStale && Number(leaderConfirmShape.split('|')[0]) !== roundsInUse ? 'rounds' : 'roster';
  /* 어긋난 순간 서버에도 한 번 알린다(바깥 시스템에 알리기만 — 상태는 위에서 파생한다). */
  useEffect(() => {
    if (leaderStale) sendUnconfirm();
    // sendUnconfirm 은 ref 만 읽는다 — 어긋남이 생기는 순간 한 번이면 된다.
  }, [leaderStale]);

  /* PW-1945 — 6단계에 들어설 때마다 «팀이 3명 미만인 대상자»를 다시 센다(HR 정책 §5.1-C 엣지 ②).
     동료 리뷰가 없거나 연 사이클이면 묻지 않는다 — 그 줄을 그리지 않는다. */
  const smallTeamsOn = step === 5 && hasPeer && !openedManage;
  /* PW-2683 — «팀이 3명 미만인 대상자» 이름 줄을 다 펼쳤는가(앞 5명 + «외 N명»). 보기 상태라 초안에 싣지 않는다. */
  const [smallTeamNamesOpen, setSmallTeamNamesOpen] = useState(false);
  // 소비자는 콜백을 고정해 넘긴다(조직이 바뀔 때만 새로 만든다) — 들어설 때 한 번 묻는다.
  useEffect(() => {
    if (smallTeamsOn && typeof onReloadSmallTeams === 'function') onReloadSmallTeams();
  }, [smallTeamsOn, onReloadSmallTeams]);
  const targetsShown = step === 3;
  useEffect(() => {
    if (targetsShown) onReloadUnjoined?.();
  }, [targetsShown, onReloadUnjoined]);

  /* 추천 — 4단계에 들어올 때 · 명단이 바뀔 때 · 차수가 바뀔 때 · 「다시 시도」. 손대지 않은 칸만
     새 추천으로 바뀐다(조정됨·건너뜀은 서버도 위자드도 덮지 않는다). 명단을 연달아 고치는 동안
     요청이 쏟아지지 않게 잠깐 모았다 보낸다. 늦게 온 응답은 버린다(정리 함수가 막는다). */
  const recommendOn =
    leaderSectionOn && step === 3 && typeof onRecommendLeaderAssignments === 'function';
  /* PW-2065 — 규칙이 바뀌면 다시 받는다(규칙 적용은 서버 한 곳이다). */
  const leaderRulesKey = JSON.stringify(leaderRules);
  const recommendKey = recommendOn
    ? `${leaderShapeKey}#${leaderReloadTick}#${leaderRulesKey}`
    : null;
  useEffect(() => {
    if (!recommendKey) return undefined;
    const [shape] = recommendKey.split('#');
    const [roundsStr, idsStr] = shape.split('|');
    const evaluateeIds = idsStr ? idsStr.split(',') : [];
    if (evaluateeIds.length === 0) return undefined;
    const rounds = Number(roundsStr);
    let live = true;
    const timer = setTimeout(() => {
      const latest = leaderLatest.current;
      const adjusted = alignLeaderCells(latest.cells, evaluateeIds, rounds).filter(
        (c) => c.origin === 'adjusted',
      );
      const rulesChanged =
        !!latest.doneKey && latest.doneKey.split('#')[2] !== recommendKey.split('#')[2];
      Promise.resolve(
        latest.recommend?.({
          evaluateeIds,
          rounds,
          // [pivit-work PW-2784] 뺀 «겸직 조직장» 칸도 싣는다 — 서버가 다시 추천해도 빠진 채로 둔다.
          cells: [
            ...cellsForConfirm(adjusted),
            ...concurrentCellsForRequest((latest.concurrent ?? []).filter((c) => c.skipped)),
          ],
          rules: latest.rules,
        }),
      )
        .then((res) => {
          if (!live) return;
          const now = leaderLatest.current;
          const prev = alignLeaderCells(now.cells, evaluateeIds, rounds);
          const { cells, changed } = mergeRecommendedCells(prev, res?.cells ?? []);
          const aligned = alignLeaderCells(cells, evaluateeIds, rounds);
          setLeaderCells(aligned);
          setLeaderConcurrent(concurrentCellsOf(res?.cells));
          setLeaderRecommendDone({ key: recommendKey, failed: false });
          if (now.confirm && now.confirmShape === null) {
            setLeaderConfirmShape(shape);
            /* 조직별 확정이 생기기 전에(또는 다른 화면에서) 전체 확정한 사이클 — 모든 조직을 확정으로 연다. */
            now.confirmAllGroups?.(aligned);
          }
          if (changed > 0) setLeaderChangeKind(rulesChanged ? 'rules' : 'recompute');
          /* 다시 계산으로 손대지 않은 칸이 바뀌었다 — 확정 상태였으면 풀고 그 수를 알린다(§5.13.4 · L8). */
          if (changed > 0 && now.confirm) {
            setLeaderConfirm(null);
            setLeaderConfirmShape(null);
            setLeaderUnconfirmed(
              rulesChanged ? { kind: 'rules' } : { kind: 'recompute', count: changed },
            );
            void Promise.resolve(
              now.unconfirm?.({ cycleId: knownCycleIdRef.current ?? undefined }),
            ).catch(() => {});
          }
        })
        .catch(() => {
          if (live) setLeaderRecommendDone({ key: recommendKey, failed: true });
        });
    }, 250);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [recommendKey]);
  const leaderRecommendStatus = !recommendKey
    ? 'ready'
    : targetIds.length === 0
      ? 'ready'
      : leaderRecommendDone.key !== recommendKey
        ? 'loading'
        : leaderRecommendDone.failed
          ? 'error'
          : 'ready';

  /** 퇴사 판정은 직원 목록의 상태로(서버 경고와 같은 규칙). */
  const candidateById = new Map(candidates.map((c) => [c.id, c]));
  const isResignedId = (id) => isResignedStatus(candidateById.get(id)?.employmentStatus);
  /**
   * PW-2029 — k차 하향 단계 끝(지금 화면의 일정)과, 그 전에 떠나는 평가자. 일정은 아직 저장 전일 수 있어
   * 서버 추천 경고가 아니라 화면에서 센다(확정은 서버가 저장된 일정으로 다시 막는다).
   */
  const leaderRoundEnd = (round) => scheduleOf(leaderPhaseId(round))?.end ?? '';
  const isLeavingId = (id, round) =>
    leavesBeforeDate(candidateById.get(id)?.lastServingDay, leaderRoundEnd(round));
  /**
   * 칸마다 경고. 서버가 준 경고를 쓰되, HR 이 손댄 칸이 있는 대상자는 화면에서 같은 규칙으로 다시
   * 센다(중복은 한 대상자의 칸끼리 보는 규칙이라 그 사람 칸 전부를 다시 본다).
   */
  const leaderWarnings = (() => {
    const local = computeLeaderWarnings(leaderCells, isResignedId, isLeavingId);
    const touched = new Set(
      leaderCells.filter((c) => !Array.isArray(c.warnings)).map((c) => c.evaluateeId),
    );
    const out = new Map();
    leaderCells.forEach((c) => {
      const key = leaderCellKey(c.evaluateeId, c.round);
      // `leaving` 은 언제나 화면 값으로 — 서버 추천은 일정을 모른다(PW-2029).
      const leaving = (local.get(key) ?? []).includes('leaving') ? ['leaving'] : [];
      out.set(
        key,
        touched.has(c.evaluateeId)
          ? local.get(key) ?? []
          : [...c.warnings.filter((w) => w !== 'leaving'), ...leaving],
      );
    });
    return out;
  })();
  /* PW-2065 · §5.13.11 ③ — 평가자 부담. 칸을 바꾸면 곧바로 다시 센다(서버를 기다리지 않는다). */
  const leaderLoadBy = leaderLoadByEvaluator(leaderCells);
  const leaderWarningsAll = withOverloadWarnings(
    leaderWarnings,
    leaderCells,
    overloadedEvaluators(leaderLoadBy, leaderLoadLimit),
  );
  const leaderWarnSummary = summarizeLeaderWarnings(leaderWarningsAll);

  /* PW-2065 · §5.13.11 ④ — 확정 단위 = 최상위 조직(대상 고르기 트리의 부서 줄과 같다). 회사 노드에
     직접 붙은 사람(대표)은 «대표 직속», 트리 밖 소속은 «미지정» 묶음이다. */
  const leaderDeptOfBucket = new Map();
  orgTree.forEach((d) => unitsOfDept(d).forEach((u) => leaderDeptOfBucket.set(u, d)));
  const leaderGroupIdOf = (m) => leaderDeptOfBucket.get(bucketOf(m))?.id ?? UNASSIGNED_ORG_ID;
  const leaderGroupIds = new Set(targetMembers.map(leaderGroupIdOf));
  const leaderGroups = [
    ...orgTree
      .filter((d) => leaderGroupIds.has(d.id))
      .map((d) => ({ id: d.id, name: d.companyRoot ? L.leaderAsgGroupRootDirect : d.name })),
    ...(leaderGroupIds.has(UNASSIGNED_ORG_ID)
      ? [{ id: UNASSIGNED_ORG_ID, name: L.targetOrgUnassigned }]
      : []),
  ];
  const leaderGroupMembers = (gid) =>
    targetMembers.filter((m) => leaderGroupIdOf(m) === gid).map((m) => m.id);
  const leaderGroupSigOf = (gid, cells = leaderCells) =>
    leaderGroupSig(cells, leaderGroupMembers(gid), roundsInUse);
  const leaderGroupStates = Object.fromEntries(
    leaderGroups.map((g) => {
      const saved = leaderGroupConfirms[g.id];
      const sig = leaderGroupSigOf(g.id);
      return [g.id, { confirmed: !!saved && saved.sig === sig, stale: !!saved && saved.sig !== sig, at: saved?.at }];
    }),
  );
  const leaderAllGroupsConfirmed = leaderGroups.every((g) => leaderGroupStates[g.id].confirmed);
  /** 전체 확정(서버)한 사이클을 열 때 — 모든 조직을 그 칸으로 확정해 둔다. */
  const confirmAllGroupsFrom = (cells) =>
    setLeaderGroupConfirms(
      Object.fromEntries(
        leaderGroups.map((g) => [
          g.id,
          { at: leaderConfirm?.confirmedAt ?? new Date().toISOString(), sig: leaderGroupSigOf(g.id, cells) },
        ]),
      ),
    );

  useLayoutEffect(() => {
    leaderLatest.current.confirmAllGroups = confirmAllGroupsFrom;
  });

  /** 확정이 지금 명단·차수를 그대로 덮나. 오픈 차단과 6단계 요약이 이 값을 본다. */
  const leaderConfirmed =
    !!leaderConfirm && !leaderUnconfirmed && !leaderStale && leaderAllGroupsConfirmed;
  const leaderCounts = leaderAssignmentCounts(leaderCells);

  /** 칸 하나를 바꾼다 — 확정 상태였으면 푼다(§5.13.4 「버튼 — 트리거 → 결과」). */
  const editLeaderCell = (evaluateeId, round, fn, kind) => {
    // [pivit-work PW-2976] 확정 응답을 기다리는 동안 바꾼 칸은 응답이 돌려준 칸에 덮여 말없이 사라진다 — 받지 않는다.
    if (leaderConfirming) return;
    const base = alignLeaderCells(leaderCellsState, targetIds, roundsInUse);
    setLeaderCells(
      base.map((c) => (c.evaluateeId === evaluateeId && c.round === round ? fn(c) : c)),
    );
    setLeaderChangeKind(kind);
    dropLeaderConfirm(kind);
  };
  /* PW-2065 — 규칙·부담 기준을 바꾼다. 칸은 다음 추천이 다시 채운다(값이 바뀐 칸의 조직만 풀린다).
     서버의 전체 확정은 그때의 규칙·기준을 함께 남겼으므로 풀고, 마지막 확정을 다시 받는다. */
  const setLeaderRules = (next) => {
    // [pivit-work PW-2976] 확정 응답을 기다리는 동안 규칙·기준을 바꾸면 서버는 옛 값으로 확정하고 화면은 «확정»이 된다 — 받지 않는다.
    if (leaderConfirming) return;
    setLeaderRulesState(normalizeLeaderRules(next));
    dropLeaderConfirm('rules');
  };
  /* [pivit-work PW-2569] 칸에 적은 값을 그대로 둔다 — 음수·빈 칸을 말없이 0(기본값)으로 바꾸지 않고 칸 아래 안내로
     알리며 [다음]·[확정]·[평가 오픈하기]를 막는다. 0 은 «끔»이라 받는다(정책 §5.13 R5). 상한은 서버만의 기술 한도. */
  const setLeaderLoadLimit = (n) => {
    if (leaderConfirming) return;
    setLeaderLoadLimitState(n);
    dropLeaderConfirm('loadLimit');
  };
  /** [pivit-work PW-2784] «겸직 조직장» 칸 빼기·다시 넣기 — 칸을 바꾼 것과 같이 확정을 푼다. */
  const toggleLeaderConcurrent = (evaluateeId, unitId, remove) => {
    if (leaderConfirming) return;
    setLeaderConcurrent(toggleConcurrentCell(leaderConcurrentState, evaluateeId, unitId, remove));
    setLeaderChangeKind(remove ? 'skipped' : 'cellChanged');
    dropLeaderConfirm(remove ? 'skipped' : 'cellChanged');
  };
  const assignLeader = (evaluateeId, round, personId) =>
    editLeaderCell(evaluateeId, round, (c) => assignLeaderCell(c, personId), 'cellChanged');
  const skipLeader = (evaluateeId, round) =>
    editLeaderCell(evaluateeId, round, skipLeaderCell, 'skipped');
  const revertLeader = (evaluateeId, round) =>
    editLeaderCell(evaluateeId, round, revertLeaderCell, 'reverted');
  /** PW-2066 · §5.13.10 — 고른 칸 전부에 한 동작. 바뀐 칸의 조직만 풀린다(조직 지문이 그 칸으로 갈린다). */
  const bulkLeader = (refs, action, personId) => {
    if (leaderConfirming) return { applied: 0, skippedSelf: 0 };
    const base = alignLeaderCells(leaderCellsState, targetIds, roundsInUse);
    const res = applyLeaderBulk(base, refs, action, personId);
    if (res.changedIds.size > 0) {
      const kind = action === 'skip' ? 'skipped' : action === 'revert' ? 'reverted' : 'cellChanged';
      setLeaderCells(res.cells);
      setLeaderChangeKind(kind);
      dropLeaderConfirm(kind);
    }
    return { applied: res.applied, skippedSelf: res.skippedSelf };
  };

  /**
   * `확정` — 차단 경고(본인·퇴사자)가 없을 때만. 초안이면 먼저 저장해 잠금 키(`baseSavedAt`)를 맞춘다.
   * 평가자 없음 칸은 건너뜀으로 저장한다. 실패는 토스트로 알리고 미확정을 유지한다. 409 면 다른
   * 담당자가 먼저 고친 것이라 알리고 추천을 다시 받는다(§5.1-A 낙관적 잠금과 같은 처리).
   */
  const confirmLeader = async () => {
    if (leaderConfirming || !onConfirmLeaderAssignments) return;
    if (!leaderLoadLimitOk(leaderLoadLimit)) return;
    if (leaderWarnSummary.blocking > 0) return;
    setLeaderConfirming(true);
    setLeaderToast(null);
    try {
      let baseSavedAt = draftSavedAt ?? undefined;
      if (draftEnabled) {
        let failureText = '';
        const onFailed = (text) => { failureText = text; };
        const saved = await saveDraft(undefined, undefined, { throwNotified: true, onFailed });
        if (!saved) throw Object.assign(new Error('draft save failed'), { failureText });
        if (saved.cycleId) knownCycleIdRef.current = saved.cycleId;
        baseSavedAt = saved.savedAt ?? baseSavedAt;
      }
      const res = await onConfirmLeaderAssignments({
        cycleId: knownCycleIdRef.current ?? undefined,
        cells: [...cellsForConfirm(leaderCells), ...concurrentCellsForRequest(leaderConcurrent)],
        baseSavedAt,
        rules: leaderRules,
        loadLimit: leaderLoadLimit,
      });
      if (Array.isArray(res?.cells) && res.cells.length > 0) {
        setLeaderCells(
          alignLeaderCells(
            mergeRecommendedCells(leaderCells, res.cells).cells,
            targetIds,
            roundsInUse,
          ),
        );
        setLeaderConcurrent(concurrentCellsOf(res.cells));
      }
      setLeaderConfirm(leaderConfirmFrom(res) ?? { confirmedAt: new Date().toISOString(), confirmedBy: null });
      setLeaderConfirmShape(leaderShapeKey);
      setLeaderUnconfirmed(null);
    } catch (err) {
      if (err?.status === 409 || err?.response?.status === 409) {
        setLeaderToast('conflict');
        setLeaderReloadTick((n) => n + 1);
      } else if (isNotifiedFailure(err)) {
        // 앱이 이미 알린 실패(이용 정지 등)는 토스트를 겹쳐 띄우지 않는다(PW-2907). 부른 쪽이 누르기 전
        // 화면으로 되돌리도록 알린다(PW-2976).
        return 'notified';
      } else {
        setLeaderFailText(appFailureText(err, L.leaderAsgConfirmFailed));
        setLeaderToast('confirmFailed');
      }
    } finally {
      setLeaderConfirming(false);
    }
    return undefined;
  };
  /** 확정 해제 사유 한 줄. */
  const leaderUnconfirmKind = leaderStale
    ? { kind: leaderStaleKind }
    : leaderUnconfirmed ?? (leaderChangeKind ? { kind: leaderChangeKind } : null);
  const leaderReasonText = !leaderUnconfirmKind
    ? L.leaderAsgReason_cellChanged
    : leaderUnconfirmKind.kind === 'recompute'
      ? fill(L.leaderAsgReasonRecompute, { count: leaderUnconfirmKind.count ?? 0 })
      : L[`leaderAsgReason_${leaderUnconfirmKind.kind}`] ?? L.leaderAsgReason_cellChanged;
  /* PW-2065 — 풀린 조직 이름을 앞에 붙인다(§5.13.11 ④ 「다시 확정 필요 — {조직} — {사유}」). 조직은 그대로인데
     전체 확정만 풀렸으면(규칙·기준 변경) 사유만. */
  const leaderStaleGroupNames = leaderGroups
    .filter((g) => leaderGroupStates[g.id].stale)
    .map((g) => g.name);
  const leaderReconfirmReason =
    // [pivit-work PW-2976] 확정 응답을 기다리는 동안은 조직 확정 표시가 먼저 바뀌어 «전체 확정만 남음»처럼 보인다 —
    // 풀린 것도 없고 그 버튼은 잠겨 있으니 «다시 확정 필요»를 띄우지 않는다(§5.13.11 ④ «풀린 사유가 있으면»).
    leaderConfirming
      ? null
      : leaderStaleGroupNames.length > 0
      ? `${leaderStaleGroupNames.join('·')}: ${leaderReasonText}`
      : leaderAllGroupsConfirmed && !leaderConfirmed && (leaderConfirm || leaderUnconfirmed || leaderStale)
        ? leaderReasonText
        : leaderGroups.length > 0 && leaderAllGroupsConfirmed && !leaderConfirmed
          ? // 사유를 모른 채 전체 확정만 남았다(초안을 다시 열었을 때 등) — 할 일을 말한다.
            L.leaderAsgReason_pendingFinal
          : null;
  /** 모든 조직이 확정됐는데 전체 확정(서버)만 남았다 — 「남은 조직 모두 확정」이 그것을 보낸다. */
  const leaderPendingFinal =
    leaderGroups.length > 0 && leaderAllGroupsConfirmed && !leaderConfirmed;

  /**
   * PW-2065 — 조직 확정. 고른 조직을 지금 칸 지문으로 확정하고, 그 결과 모든 조직이 확정되면 종전
   * 「확정」(전체 칸 · 서버)을 보낸다. 서버가 거절하면 조직 확정은 남기고 요약 바에서 다시 보낼 수 있다.
   * [pivit-work PW-2976] 전체 확정을 보내는 경우엔 조직 확정 표시를 서버 응답 뒤에 그린다(§5.13.11 «저장 뒤 조직별 확정
   * 상태를 다시 그린다») — 먼저 그리면 기다리는 동안 «N / N»·막대 가득·«✓ 확정»이 거짓으로 보인다. 앱이 이미 알린 거절
   * (이용 정지)이면 그리지 않는다 — «버튼 하나만 막힐 때 — 화면을 바꾸지 않고 토스트»(tier-gating §6.10). 기다리는 동안은
   * 칸·규칙·기준이 잠겨 지문이 바뀌지 않는다.
   */
  const confirmLeaderGroups = (gids) => {
    // [pivit-work PW-2569] 부담 경고 기준 칸이 틀린 동안은 조직 확정도 하지 않는다 — 전체 확정이 말없이 멈췄다.
    if (!leaderLoadLimitOk(leaderLoadLimit)) return;
    if (leaderConfirming) return;
    const at = new Date().toISOString();
    const next = { ...leaderGroupConfirms };
    gids.forEach((gid) => {
      next[gid] = { at, sig: leaderGroupSigOf(gid) };
    });
    const draw = () => {
      setLeaderGroupConfirms(next);
      setLeaderChangeKind(null);
    };
    const all = leaderGroups.every((g) => next[g.id]?.sig === leaderGroupSigOf(g.id));
    if (!all || leaderConfirmed) {
      draw();
      return;
    }
    // 일반 서버 실패는 종전대로 조직 확정을 남겨 요약 바에서 다시 보내게 한다(PW-2065).
    void confirmLeader().then((outcome) => {
      if (outcome !== 'notified') draw();
    });
  };
  const confirmRemainingLeaderGroups = () => {
    const gids = leaderGroups
      .filter((g) => !leaderGroupStates[g.id].confirmed)
      .filter((g) => {
        const keys = new Set(
          leaderGroupMembers(g.id).flatMap((id) =>
            Array.from({ length: roundsInUse }, (_, i) => leaderCellKey(id, i + 1)),
          ),
        );
        return summarizeLeaderWarnings(leaderWarningsAll, keys).blocking === 0;
      })
      .map((g) => g.id);
    if (gids.length > 0) confirmLeaderGroups(gids);
    else if (leaderPendingFinal) void confirmLeader();
  };
  /** 칸 팝오버의 직원 검색 후보 — 위자드가 이미 받는 구성원 목록. */
  const leaderPeople = candidates.map((c) => ({
    id: c.id,
    name: c.name,
    org: c.department ?? '',
    resigned: isResignedStatus(c.employmentStatus),
    // PW-2029 — 칸의 차수 마감 전에 떠나면 고르기에서 빠지고, 남으면 «퇴사 예정 D-N».
    lastServingDay: c.lastServingDay ?? null,
    retiringLabel: c.retiringLabel ?? null,
  }));
  const leaderPersonOf = (id) => {
    const c = candidateById.get(id);
    return c
      ? { name: c.name, org: c.department ?? '', resigned: isResignedStatus(c.employmentStatus) }
      : null;
  };
  /* PW-2065 · §5.13.11 ① — 규칙 조건 값. 조직 = 부서(최상위)와 그 아래 팀(회사 노드 자체는 모든 사람의
     조상이라 «모든 대상자»와 같아 뺀다). 직급·직책 = 조직 설정 필드 옵션, 못 받았으면 구성원의 값. */
  const leaderRuleUnitRows = orgTree
    .filter((d) => !d.companyRoot && !String(d.id).startsWith('dept:'))
    .flatMap((d) => [
      { id: d.id, label: d.name, deptId: null },
      ...d.teams.map((t) => ({ id: t.id, label: `${d.name} · ${t.name}`, deptId: d.id })),
    ]);
  /* 규칙의 조직은 트리 창(OrgTreePicker)에서 고른다 — 이름은 그 조직 자기 이름, 부모는 «목록에 있는
     가장 가까운 윗조직»(사람이 없는 중간 조직은 목록에 없어서 건너뛴다). */
  const leaderRuleUnitIds = new Set(leaderRuleUnitRows.map((r) => r.id));
  const leaderRuleUnitSrc = new Map((Array.isArray(orgUnits) ? orgUnits : []).map((u) => [u.id, u]));
  const leaderRuleParentOf = (row) => {
    if (row.deptId == null) return null;
    const seen = new Set();
    let pid = leaderRuleUnitSrc.get(row.id)?.parentId;
    while (pid != null && !seen.has(pid)) {
      if (leaderRuleUnitIds.has(pid)) return pid;
      seen.add(pid);
      pid = leaderRuleUnitSrc.get(pid)?.parentId;
    }
    return row.deptId;
  };
  const leaderRuleOptions = {
    units: leaderRuleUnitRows.map((r) => ({
      id: r.id,
      label: r.label,
      name: leaderRuleUnitSrc.get(r.id)?.name ?? r.label,
      parentId: leaderRuleParentOf(r),
    })),
    levels:
      fieldOptions?.jobLevel ?? [...new Set(candidates.map((c) => c.jobLevel).filter(Boolean))],
    positions:
      fieldOptions?.jobPosition ??
      [...new Set(candidates.map((c) => c.jobPosition).filter(Boolean))],
    people: leaderPeople.filter((p) => !p.resigned),
  };
  const leaderUnitById = new Map((Array.isArray(orgUnits) ? orgUnits : []).map((u) => [u.id, u]));
  const leaderUnitLabelOf = (id) => leaderUnitById.get(id)?.name ?? null;
  /* PW-2065 · §5.13.11 ② — 조직장이 비어 있는 조직(대상자가 속한 곳만 · R8). 조직장 정보를 싣지 않는
     소비 측(옛 응답·미리보기)에서는 «모두 공석»으로 잘못 읽지 않게 아예 띄우지 않는다. */
  const leaderHeadKnown = [...leaderUnitById.values()].some((u) => 'headUserId' in u);
  const leaderUnitPath = (u) => {
    const names = [];
    const seen = new Set();
    let cur = u;
    while (cur && !seen.has(cur.id)) {
      seen.add(cur.id);
      names.unshift(cur.name);
      cur = cur.parentId ? leaderUnitById.get(cur.parentId) : null;
    }
    // 회사 노드는 경로에서 뺀다 — 모든 경로의 머리라 읽는 데 보태는 것이 없다.
    return (names.length > 1 && companyRootId ? names.slice(1) : names).join(' › ');
  };
  const leaderVacantUnits = !leaderHeadKnown
    ? []
    : [...leaderUnitById.values()]
        .filter((u) => !u.headUserId)
        .map((u) => {
          const members = targetMembers.filter((m) => m.orgUnitId === u.id);
          if (members.length === 0) return null;
          const first = leaderCells.find((c) => c.evaluateeId === members[0].id && c.round === 1);
          return {
            id: u.id,
            path: leaderUnitPath(u),
            count: members.length,
            climbedName:
              leaderPersonOf(first?.recommendedEvaluatorId)?.name ?? L.leaderAsgNone,
          };
        })
        .filter(Boolean);
  /* 규칙 5 — 「수동 포함」 배지를 붙일 수 있는 사람. 규칙이 뺀 사람만이다. */
  const ruleExcludedIds = new Set(autoExclusions.map((e) => e.memberId));
  /* 고용유형 조건의 값 목록 — 시스템 고정 4종이다(§5.5.2 · PW-1459). 「해당 N명」은 조건이
     실제로 도는 모집단(고른 조직)에서 센다. */
  const employmentTypeOptions = EMPLOYMENT_TYPES;
  const employmentTypeHitCount = scopedCandidates.filter(
    (c) => c.employmentType && employmentTypeValues.includes(c.employmentType),
  ).length;
  /* E20 — 값을 전부 체크하면 대상이 0명이 된다. 막지는 않는다(고치는 중일 수 있다). */
  const employmentTypeAllChecked =
    employmentTypeOptions.length > 0 &&
    employmentTypeOptions.every((v) => employmentTypeValues.includes(v));

  /* ── PW-444 위원회 ① 대상 — 「그 사이클의 대상자 풀」을 조직·직급으로 자른다 ──
     축의 값 목록도 조직도 전체가 아니라 **대상자 풀에서** 뽑는다. 전체에서 뽑으면
     이 사이클에 아무도 없는 조직이 칩으로 떠서, 골라도 명단이 0명인 자리가 생긴다.
     서버 조회를 새로 만들지 않는다 — 위자드에는 아직 사이클이 없어 세션 명단을 받을
     길이 없고, 필요한 값(조직·직급)은 후보 명단에 이미 들어 있다. */
  const committeeDeptOptions = [
    ...new Set(targetMembers.map(committeeDeptOf).filter(Boolean)),
  ];
  /* PW-1687 — 직급(jobLevel) 칩. 순서는 회사가 설정한 직급 순서로 높은 직급이 위(pivit-work PW-3560 · field-options §4-4 ⑨),
     설정에 없는 값은 뒤에 가나다순. */
  const committeeLevelOrder = fieldOptionsAll?.jobLevel ?? fieldOptions?.jobLevel ?? [];
  const committeeLevelOptions = highestFirst(
    [...new Set(targetMembers.map((c) => c.jobLevel).filter(Boolean))],
    committeeLevelOrder,
  );
  /* PW-1460 — 카드마다 명단을 한 번 구해 완성·중복·빠진 대상 판정이 같은 명단을 본다. */
  const committeeRosters = committees.map((c) => committeeRosterOf(c, targetMembers, candidates));
  /* 화면 모양 · 위원회가 많을 때(직원 1,000명 기준 14개) — 왼쪽 목록에서 고른 한 장만 편다. 고른 카드가 지워졌으면 첫 장. */
  const committeeSolo = isPage && committees.length > COMMITTEE_SOLO_OVER;
  const committeeShownKey = committees.some((c) => c.key === committeeSel)
    ? committeeSel
    : committees[0]?.key ?? null;
  const incompleteCommitteeCount = committees.filter(
    (c, i) => !isCommitteeCardComplete(c, committeeRosters[i]),
  ).length;
  /* 대상 중복 — 두 카드 이상의 명단에 든 사람. 막지 않는다(팀장급/디렉터급 이중 조정 같은
     의도된 중복이 있다 · 정책 §7.A-1). */
  /* 위원을 아직 안 고른 카드는 세지 않는다 — 막 더한 빈 카드는 축이 비어 «전원»을 잡아서,
     「+ 캘리브레이션 추가」를 누르자마자 모든 사람이 중복으로 떴다. */
  const committeeCardsOf = new Map();
  committeeRosters.forEach((roster, i) =>
    committees[i].members.length === 0 ? undefined : roster.forEach((m) =>
      committeeCardsOf.set(m.id, [...(committeeCardsOf.get(m.id) ?? []), i]),
    ),
  );
  const committeeTitleAt = (i) =>
    committees[i].name.trim() ||
    fill(L.wizardCalibCardUntitled ?? '캘리브레이션 {{n}}', { n: i + 1 });
  const committeeDupRows = targetMembers
    .filter((m) => (committeeCardsOf.get(m.id)?.length ?? 0) > 1)
    .map((m) => ({ member: m, titles: committeeCardsOf.get(m.id).map(committeeTitleAt) }));
  const committeeDupIds = new Set(committeeDupRows.map((r) => r.member.id));
  /* 어느 카드 명단에도 없는 대상자 — 조직·직급 묶음으로 알린다. 위원 겸 대상자도 제 카드 명단에 든다(PW-3362). */
  const uncoveredCommitteeLabels = [
    ...new Set(
      targetMembers
        .filter((m) => !committeeCardsOf.has(m.id))
        .map((m) => [committeeDeptOf(m), optionName('jobLevel', m.jobLevel)].filter(Boolean).join('·'))
        .filter(Boolean),
    ),
  ];
  const updateCommitteeCard = (key, fn) =>
    setCommittees((prev) => prev.map((c) => (c.key === key ? fn(c) : c)));
  const addCommitteeCard = () => {
    const card = newCommitteeCard();
    setCommittees((prev) => [...prev, card]);
    // 한 장만 펴는 모양(큰 조직)에서는 새 카드가 바로 보이게 고른다. 다 쌓는 모양에서는 고른 줄 표시만 바뀐다.
    setCommitteeSel(card.key);
  };
  /* PW-550 — 사이클 관리 탭에서 지운 «이미 저장된» 카드의 세션 id. 저장 요청에 실어 서버가 그 세션만 지우게 한다 —
     «서버에 있는데 카드에 없는 것»으로 지우면, 탭을 연 뒤 캘리브레이션 화면에서 더해진 위원회까지 지운다. */
  const [removedCommitteeIds, setRemovedCommitteeIds] = useState([]);
  const removeCommitteeCard = (key) => {
    if (committees.length <= 1) return;
    const gone = committees.find((c) => c.key === key);
    if (gone?.sessionId) setRemovedCommitteeIds((prev) => [...prev, gone.sessionId]);
    setCommittees((prev) => prev.filter((c) => c.key !== key));
  };
  /* 중복이 «새로 생길 때마다» 창을 띄운다(정책 §7.A-1). 이어쓰기로 이미 있던 중복은 띄우지
     않는다 — 사람이 만든 순간이 아니라서 무엇 때문에 떴는지 알 수 없다. 위쪽 경고로 남는다. */
  const committeeDupKey = [...committeeDupIds].sort().join(',');
  const seenCommitteeDupRef = useRef(null);
  useEffect(() => {
    // 키(문자열)에서 다시 꺼낸다 — Set 은 그릴 때마다 새로 만들어져 의존값으로 못 쓴다
    const ids = committeeDupKey ? committeeDupKey.split(',') : [];
    const seen = seenCommitteeDupRef.current;
    seenCommitteeDupRef.current = new Set(ids);
    if (seen && ids.some((id) => !seen.has(id))) {
      setCommitteeDupOpen(true);
    }
  }, [committeeDupKey]);

  /* ── 필터·검색 — 표시만 거른다(카운터 3값과 저장분은 흔들리지 않는다) ────────── */
  /** 축의 값 목록. 직렬은 고른 직군 아래로 좁는다(직군 → 직렬은 부모–자식). */
  /** PW-1459 — 직렬이 속한 직군. 조직 설정의 관계가 있으면 그것, 없으면 후보에서 본다. */
  const familiesOfLadder = (ladder) =>
    jobLadderFamilies?.[ladder] ??
    [
      ...new Set(
        candidates
          .filter((c) => c.jobTitle === ladder && c.jobFamily)
          .map((c) => c.jobFamily),
      ),
    ];
  const reviewAxes =
    targetEntity.on && (targetEntity.isAll || targetEntity.picked.length > 1)
      ? [...REVIEW_AXES, ENTITY_AXIS]
      : REVIEW_AXES;
  const reviewAxisKeys = reviewAxes.map((a) => a.key);
  const axisValueOf = (c, axisKey) => (axisKey === ENTITY_AXIS.key ? c.legalEntity?.id : c[axisKey]);
  const axisValueName = (axisKey, v) => (axisKey === ENTITY_AXIS.key ? entityNameOf(v) : optionName(axisKey, v));
  const axisValuesFor = (axisKey, sel) => {
    if (axisKey === ENTITY_AXIS.key) {
      return targetEntity.list.map((e) => e.id).filter((id) => targetEntity.targetIds?.has(id) ?? true);
    }
    // PW-1459 §5.5.2 — 고용유형은 고정 4종, 나머지는 조직 설정의 «지금 고를 수 있는» 값(설정 순서).
    // 직급 · 직책은 [조직 설정] 탭과 같게 높은 자리가 위(pivit-work PW-3560 · §5.5.2 «우 — 값 목록»).
    if (axisKey === 'employmentType') return EMPLOYMENT_TYPES;
    const options = Array.isArray(fieldOptions?.[axisKey]) ? pickOrder(axisKey, fieldOptions[axisKey]) : undefined;
    if (Array.isArray(options)) {
      const fams = sel.jobFamily ?? [];
      if (axisKey === 'jobTitle' && fams.length > 0) {
        return options.filter((l) => familiesOfLadder(l).some((f) => fams.includes(f)));
      }
      return options;
    }
    const pool =
      axisKey === 'jobTitle' && (sel.jobFamily ?? []).length > 0
        ? scopedCandidates.filter((c) => sel.jobFamily.includes(c.jobFamily))
        : scopedCandidates;
    return [...new Set(pool.map((c) => c[axisKey]).filter(Boolean))];
  };
  /** PW-1459 §5.5.2 — 직군을 안 골랐으면 직렬 값에 `직군 › 직렬` 을 병기한다. */
  const axisLabelFor = (axisKey, value, sel) => {
    const name = axisValueName(axisKey, value);
    if (axisKey !== 'jobTitle' || (sel.jobFamily ?? []).length > 0) return name;
    const fams = familiesOfLadder(value).map((f) => optionName('jobFamily', f));
    return fams.length > 0 ? `${fams.join(' · ')} › ${name}` : name;
  };
  /** PW-1459 E6 — 조직 설정에서 비활성한 값. 명단 행에는 남기고 값 뒤에 `(비활성)`. */
  const isInactiveValue = (axisKey, value) =>
    !!value &&
    Array.isArray(fieldOptions?.[axisKey]) &&
    Array.isArray(fieldOptionsAll?.[axisKey]) &&
    fieldOptionsAll[axisKey].includes(value) &&
    !fieldOptions[axisKey].includes(value);
  const metaOf = (c) =>
    [c.jobLevel, c.employmentType]
      .filter(Boolean)
      .map((v, i) => {
        if (v === c.employmentType && i === (c.jobLevel ? 1 : 0)) return optionName('employmentType', v);
        const name = optionName('jobLevel', v);
        return isInactiveValue('jobLevel', v) ? `${name} ${L.targetInactiveSuffix}` : name;
      })
      .join(' · ');
  /** PW-1459 규칙 9 — 그룹 안 정렬: 직급 옵션 순서(설정의 위쪽 먼저) → 이름. 직급이 없거나 목록 밖이면 뒤로. */
  const levelOrder = fieldOptionsAll?.jobLevel ?? fieldOptions?.jobLevel ?? [];
  const levelRank = (c) => {
    const i = levelOrder.indexOf(c.jobLevel);
    return i < 0 ? Number.MAX_SAFE_INTEGER : i;
  };
  const byLevelThenName = (a, b) =>
    levelRank(a) - levelRank(b) || String(a.name ?? '').localeCompare(String(b.name ?? ''), 'ko');
  /** 값별 인원수 — 「지금 조직 선택 안에서」 센다. */
  const axisCountsFor = (axisKey) =>
    scopedCandidates.reduce((acc, c) => {
      const v = axisValueOf(c, axisKey);
      if (!v) return acc;
      return { ...acc, [v]: (acc[v] ?? 0) + 1 };
    }, {});
  const axisHit = (c) =>
    reviewAxisKeys.every((k) => {
      const sel = reviewFilters[k] ?? [];
      return sel.length === 0 || sel.includes(axisValueOf(c, k));
    });
  const nameHit = (c) => {
    const q = reviewQuery.trim().toLowerCase();
    // 검색은 이름만 본다 — 부서·직책까지 걸면 조직 트리·축 필터와 뜻이 겹친다(E8).
    return !q || (c.name ?? '').toLowerCase().includes(q);
  };
  /* 규칙 11 — 초점은 «필터와 같은 층» 이다. 표시만 거르고 카운터·저장은 안 건드린다.
     부서에 초점을 두면 그 아래 팀까지 함께 보인다(트리에서 부서를 고른 것과 같은 범위). */
  const focusUnitIds = (() => {
    if (!orgFocus) return null;
    const entity = targetEntity.list.find((e) => entityFocusId(e.id) === orgFocus);
    if (entity) {
      return new Set(orgTree.filter((d) => d.entityId === entity.id).flatMap((d) => unitsOfDept(d)));
    }
    const dept = orgTree.find((d) => d.id === orgFocus);
    return new Set(dept ? unitsOfDept(dept) : [orgFocus]);
  })();
  const focusHit = (c) => !focusUnitIds || focusUnitIds.has(bucketOf(c));
  /** 초점 조직의 이름 — 칩과 E16 안내에 쓴다. */
  const focusName = (() => {
    if (!orgFocus) return '';
    if (orgFocus === UNASSIGNED_ORG_ID) return L.targetOrgUnassigned;
    const entity = targetEntity.list.find((e) => entityFocusId(e.id) === orgFocus);
    if (entity) return entity.name;
    const dept = orgTree.find((d) => d.id === orgFocus);
    if (dept) return dept.name;
    for (const d of orgTree) {
      const team = d.teams.find((t) => t.id === orgFocus);
      if (team) return team.name;
    }
    return '';
  })();
  /* E16 — 체크 안 한 조직에 초점을 두면 「대상 조직이 아닙니다」다. 「필터 결과 0명」과
     문구를 가른다 — 원인이 다르고, 처방도 다르다(초기화 vs 대상에 포함). */
  const focusOffTarget =
    !!orgFocus && !!focusUnitIds && ![...focusUnitIds].some((id) => orgSelShown.has(id));
  const focusOpenUnits = focusUnitIds ? openUnitsOf([...focusUnitIds]) : [];
  /* PW-2716 — [N명만 보기]는 가운데 명단에만 건다. 빈 사람이 다 빠지면(안내 줄이 사라지면) 저절로 풀린 셈이다 —
     켜진 채 남으면 끌 단추 없이 명단이 비어 버린다. 제외 칸은 거르지 않는다(시안 (다) — 뺀 사람이 그대로 보인다). */
  const missingOnlyOn = missingOnly && missingTargets.length > 0;
  const missingHit = (c) => !missingOnlyOn || !c.jobLevel || !c.hireDate;
  const visibleTargets = targetMembers.filter(
    (c) => axisHit(c) && nameHit(c) && focusHit(c) && missingHit(c),
  );
  /* 규칙 12 (v2.46) — **같은 필터가 제외 패널에도 걸린다.** 규칙으로 뺀 사람(예: 고용유형
     조건의 인턴)은 중앙 명단에 아예 없어서, 패널에 필터가 안 걸리면 「인턴만 골라
     되돌리기」를 할 자리가 없다(E18). 헤더의 `제외 N명` 은 카운터 값 그대로다. */
  const visibleExcluded = excludedMembers.filter(
    (c) => axisHit(c) && nameHit(c) && focusHit(c),
  );
  // PW-2134 — 일괄 되돌리기로 퇴사자를 조용히 포함하지 않는다. 개별 ← 는 기존 정책을 유지한다.
  // 서버 사유와 현재 인사 상태를 함께 본다(옛 초안·판정 응답 전 수동 제외도 포함).
  /* PW-2323 — 잠겨도 «저장된 대상자»로 돌아가는 것은 추가가 아니다(서버는 저장된 명단과 비교한다).
     이 화면에서 방금 뺀 사람·조직은 저장 전에 되돌릴 수 있게, 저장된 명단 밖의 사람이 늘어날 때만 막는다. */
  const savedTargetIdSet = new Set(participants.map((p) => p.memberId));
  const restoreBlocked = (id) => targetAddLocked && !savedTargetIdSet.has(id);
  const recordedExcludedIdSet = new Set((recordedExclusions ?? []).map((e) => e.memberId));
  /** 이 조직들을 체크하면 저장된 명단에도, 제외 기록(조건·수동)에도 없는 사람이 대상에 들어오나. */
  const orgCheckBlocked = (unitIds) => {
    if (!targetAddLocked) return false;
    const adding = new Set(unitIds.filter((id) => !orgSel.has(id)));
    return population.some(
      (c) =>
        adding.has(bucketOf(c)) &&
        !savedTargetIdSet.has(c.id) &&
        !recordedExcludedIdSet.has(c.id) &&
        !manualExcludedIds.includes(c.id),
    );
  };
  const bulkRestorableExcluded = visibleExcluded.filter(
    (c) =>
      !isResignedStatus(c.employmentStatus) &&
      exclusionReasonOf(c.id) !== 'resigned' &&
      !restoreBlocked(c.id),
  );
  const hiddenExcludedCount = excludedMembers.length - visibleExcluded.length;
  const activeFilterCount = reviewAxisKeys.reduce(
    (n, k) => n + (reviewFilters[k] ?? []).length,
    0,
  );
  /* 「지금 무언가로 좁혀져 있나」 — 일괄 버튼의 라벨(규칙 4)과 `초기화` 노출을 가른다.
     초점은 축이 아니라서 필터 버튼의 개수 배지에는 세지 않는다. */
  const anyReviewFilter =
    activeFilterCount > 0 || reviewQuery.trim().length > 0 || !!orgFocus || missingOnlyOn;
  const clearReviewFilters = () => {
    setReviewFilters(emptyAxisSel());
    setReviewQuery('');
    setOrgFocus(null);
    setMissingOnly(false);
  };
  /** 트리 행 이름 클릭 — 같은 이름을 다시 누르면 풀린다. */
  const toggleOrgFocus = (unitId) =>
    setOrgFocus((prev) => (prev === unitId ? null : unitId));
  /** 활성 필터 칩 — 축마다 하나. 값이 여럿이면 `직급 · 책임 외 1` 로 접는다. */
  const filterChips = reviewAxes.filter(
    (a) => (reviewFilters[a.key] ?? []).length > 0,
  ).map((a) => {
    const vs = reviewFilters[a.key];
    return {
      key: a.key,
      text:
        vs.length > 1
          ? fill(L.targetFilterChipMore, {
              axis: L[a.labelKey],
              value: axisValueName(a.key, vs[0]),
              rest: vs.length - 1,
            })
          : fill(L.targetFilterChip, { axis: L[a.labelKey], value: axisValueName(a.key, vs[0]) }),
    };
  });

  /* ── 조직 트리 조작 ──────────────────────────────────────────────────────── */
  const deptCount = (d) =>
    unitsOfDept(d).reduce((n, id) => n + countOfUnit(id), 0);
  const unitsState = (ids) => {
    const open = openUnitsOf(ids);
    const on = open.filter((id) => orgSel.has(id)).length;
    if (on === 0) return 'off';
    return on === open.length ? 'on' : 'partial';
  };
  const deptState = (d) => unitsState(unitsOfDept(d));
  const unitsLocked = (ids) => ids.length > 0 && openUnitsOf(ids).length === 0;
  const allUnitIds = openUnitsOf(allUnitIdsRaw);
  const rootState =
    orgSelShown.size === 0
      ? 'off'
      : allUnitIds.every((id) => orgSel.has(id))
        ? 'on'
        : 'partial';
  /* PW-3945 — 트리 맨 위 법인 줄. 법인 하나의 부서들을 묶는다. 대상 밖 법인은 파견자가 있어도 0명이다. */
  const entityNodes = unitEntity
    ? targetEntity.list.map((entity) => {
        const depts = orgTree.filter((d) => d.entityId === entity.id);
        const off = !!targetEntity.targetIds && !targetEntity.targetIds.has(entity.id);
        return {
          entity,
          units: depts.flatMap((d) => unitsOfDept(d)),
          off,
          count: off ? 0 : depts.reduce((n, d) => n + deptCount(d), 0),
        };
      })
    : null;
  const pickEntityMode = (mode) => {
    if (targetEntity.gone) setEntityIds([]);
    setEntityMode(mode);
    setOrgFocus(null);
    // 고르기로 바꾸면 켜 둔 칩이 돌아온다 — 그 칩 밖 법인 필터가 남으면 끌 자리 없이 명단이 빈다(칩을 바꿀 때와 같다).
    const back = mode === 'pick' && !targetEntity.gone ? new Set(entityIds) : null;
    if (back) {
      setReviewFilters((prev) => ({
        ...prev,
        [ENTITY_AXIS.key]: (prev[ENTITY_AXIS.key] ?? []).filter((x) => back.size > 1 && back.has(x)),
      }));
    }
  };
  const toggleEntity = (id) => {
    const on = new Set(targetEntity.picked);
    if (!on.delete(id)) on.add(id);
    const next = targetEntity.list.map((e) => e.id).filter((x) => on.has(x));
    setEntityIds(next);
    setOrgFocus(null);
    // 축에서 사라질 법인을 고른 채 두면 끌 자리 없이 명단이 빈다.
    setReviewFilters((prev) => ({
      ...prev,
      [ENTITY_AXIS.key]: (prev[ENTITY_AXIS.key] ?? []).filter((x) => next.length > 1 && on.has(x)),
    }));
  };
  const toggleUnits = (ids, turnOn) => {
    /* E15 — 초점을 둔 조직을 대상에서 빼면 초점도 함께 푼다. 남겨 두면 «대상도 아닌
       조직만 보는» 빈 화면이 된다. 반대로 «미체크 조직 이름을 누른» 경우(E16)는
       초점이 그대로 걸린 채 안내가 뜬다 — 조작이 다르므로 여기서만 푼다. */
    if (!turnOn && orgFocus && focusUnitIds) {
      const removing = new Set(ids);
      if ([...focusUnitIds].every((id) => removing.has(id))) setOrgFocus(null);
    }
    setOrgSel((prev) => {
      const next = new Set(prev);
      openUnitsOf(ids).forEach((id) => (turnOn ? next.add(id) : next.delete(id)));
      return next;
    });
  };

  /* ── 중앙 명단 그룹 — 부서 · 팀 단위. 조직 설정 순서 그대로 세운다(정렬 컨트롤 없음). */
  const reviewGroups = [];
  orgTree.forEach((d) => {
    unitsOfDept(d).forEach((unitId) => {
      if (!orgSel.has(unitId)) return;
      const members = visibleTargets
        .filter((c) => bucketOf(c) === unitId)
        .sort(byLevelThenName);
      if (members.length === 0) return;
      const team = d.teams.find((t) => t.id === unitId);
      reviewGroups.push({
        id: unitId,
        label: team ? `${d.name} · ${team.name}` : d.name,
        members,
        total: targetMembers.filter((c) => bucketOf(c) === unitId).length,
      });
    });
  });
  if (orgSel.has(UNASSIGNED_ORG_ID)) {
    const members = visibleTargets
      .filter((c) => bucketOf(c) === UNASSIGNED_ORG_ID)
      .sort(byLevelThenName);
    if (members.length > 0) {
      reviewGroups.push({
        id: UNASSIGNED_ORG_ID,
        label: L.targetOrgUnassigned,
        members,
        total: targetMembers.filter((c) => bucketOf(c) === UNASSIGNED_ORG_ID).length,
      });
    }
  }

  /* PW-1459 E12 — 명단이 100명을 넘으면 가상 스크롤. 스크롤 위치·창 높이는 스크롤 이벤트에서만 잰다. */
  const rosterMemberTotal = reviewGroups.reduce((n, g) => n + g.members.length, 0);
  const rosterVirtual = rosterMemberTotal > ROSTER_VIRTUAL_MIN;
  const [rosterScroll, setRosterScroll] = useState({ top: 0, height: ROSTER_VIEW_H });
  const rosterGroupTop = new Map();
  reviewGroups.reduce((acc, g) => {
    rosterGroupTop.set(g.id, acc);
    const rows = groupCollapsed.has(g.id) ? 0 : g.members.length;
    return acc + ROSTER_HEAD_H + rows * ROSTER_ROW_H;
  }, 0);
  const onRosterScroll = rosterVirtual
    ? (e) =>
        setRosterScroll({
          top: e.currentTarget.scrollTop,
          height: e.currentTarget.clientHeight || ROSTER_VIEW_H,
        })
    : undefined;
  const renderRosterRow = (c) => (
    <div key={c.id} className={`evc-roster-row${rosterVirtual ? ' is-fixed' : ''}`}>
      <div className="evc-roster-who">
        <span className="evc-roster-name">{c.name}</span>
        <span className="evc-roster-meta">
          <span className="evc-roster-meta-text">{metaOf(c)}</span>
          {missingOf(c).jobLevel && (
            <span className="evc-roster-missing" data-testid={`evc-wiz-missing-level-${c.id}`}>
              {' '}
              {L.targetMissingJobLevel}
            </span>
          )}
          {missingOf(c).hireDate && (
            <span className="evc-roster-missing" data-testid={`evc-wiz-missing-hire-${c.id}`}>
              {' '}
              {L.targetMissingHireDate}
            </span>
          )}
          {unjoinedMark(c)}
          {targetEntity.on && c.legalEntity && (
            <EntityBadge entity={c.legalEntity} className="evc-roster-entity" />
          )}
        </span>
      </div>
      {keptIds.includes(c.id) && (
        <Tooltip content={keptReasonOf(c.id)}>
          <StatusBadge
            className="evc-roster-badge"
            data-testid={`evc-wiz-kept-${c.id}`}>
            {L.targetManualInclude}
          </StatusBadge>
        </Tooltip>
      )}
      <Tooltip content={L.targetReviewExcludeOne}>
        <button
          type="button"
          className="evc-roster-move is-out"
          onClick={() => excludeOne(c.id)}
          aria-label={L.targetReviewExcludeOne}
          data-testid={`evc-wiz-exclude-${c.id}`}
        >
          {L.targetMoveOut}
        </button>
      </Tooltip>
    </div>
  );

  const shownOrgTree = filterOrgTree(orgTree, orgTreeQuery);
  const renderOrgDept = ({ dept: d, teams: shownTeams }) => {
    const state = deptState(d);
    const open = !!orgTreeQuery.trim() || !treeCollapsed.has(d.id);
    return (
      <div key={d.id}>
        <div className={`evc-org-row is-dept${state === 'on' ? ' is-on' : ''}${unitsLocked(unitsOfDept(d)) ? ' is-off' : ''}`}>
          {d.teams.length > 0 ? (
            <Button
              className="evc-org-caret"
              onClick={() =>
                setTreeCollapsed((prev) => {
                  const next = new Set(prev);
                  if (next.has(d.id)) next.delete(d.id);
                  else next.add(d.id);
                  return next;
                })
              }
              aria-label={fill(L.targetToggleNode, {
                name: d.name,
              })}
              aria-expanded={open}
              data-testid={`evc-wiz-org-caret-${d.id}`}
            >
              <CaretIcon size={12} open={open} />
            </Button>
          ) : (
            <span className="evc-org-caret" />
          )}
          <TriCheck
            state={state}
            label={d.name}
            disabled={unitsLocked(unitsOfDept(d)) || orgCheckBlocked(unitsOfDept(d))}
            onToggle={() =>
              toggleUnits(unitsOfDept(d), state !== 'on')
            }
          />
          {/* 규칙 11 — 이름은 «그 조직만 보기». 체크는 안 건드린다. */}
          <Tooltip content={fill(L.targetOrgFocusHint, { name: d.name })}>
            <Button
              className={`evc-org-name evc-org-name-btn${
                orgFocus === d.id ? ' is-focused' : ''
              }`}
              aria-pressed={orgFocus === d.id}
              onClick={() => toggleOrgFocus(d.id)}
              data-testid={`evc-wiz-org-focus-${d.id}`}
            >
              {d.name}
            </Button>
          </Tooltip>
          <span className="evc-org-n">{deptCount(d)}</span>
        </div>
        {open &&
          shownTeams.map((t) => (
            <div key={t.id} className={`evc-org-row is-team${unitLocked(t.id) ? ' is-off' : ''}`}>
              <span className="evc-org-caret" />
              <TriCheck
                state={orgSelShown.has(t.id) ? 'on' : 'off'}
                label={t.name}
                disabled={unitLocked(t.id) || orgCheckBlocked([t.id])}
                onToggle={() =>
                  toggleUnits([t.id], !orgSel.has(t.id))
                }
              />
              <Tooltip content={fill(L.targetOrgFocusHint, { name: t.name })}>
                <Button
                  className={`evc-org-name evc-org-name-btn${
                    orgFocus === t.id ? ' is-focused' : ''
                  }`}
                  aria-pressed={orgFocus === t.id}
                  onClick={() => toggleOrgFocus(t.id)}
                  data-testid={`evc-wiz-org-focus-${t.id}`}
                >
                  {t.name}
                </Button>
              </Tooltip>
              <span className="evc-org-n">{countOfUnit(t.id)}</span>
            </div>
          ))}
      </div>
    );
};
  const renderEntityNode = ({ entity, units, off, count }) => {
    const shown = shownOrgTree.filter(({ dept }) => dept.entityId === entity.id);
    const searching = !!orgTreeQuery.trim();
    if (searching && shown.length === 0) return null;
    const nodeId = entityFocusId(entity.id);
    const open = searching || !treeCollapsed.has(nodeId);
    const state = off ? 'off' : unitsState(units);
    return (
      <div key={nodeId} className="evc-org-entity" data-testid={`evc-wiz-org-entity-${entity.id}`}>
        <div className={`evc-org-row is-entity${off ? ' is-off' : ''}`}>
          {units.length > 0 ? (
            <Button
              className="evc-org-caret"
              onClick={() =>
                setTreeCollapsed((prev) => {
                  const next = new Set(prev);
                  if (!next.delete(nodeId)) next.add(nodeId);
                  return next;
                })
              }
              aria-label={fill(L.targetToggleNode, { name: entity.name })}
              aria-expanded={open}
              data-testid={`evc-wiz-org-caret-${nodeId}`}
            >
              <CaretIcon size={12} open={open} />
            </Button>
          ) : (
            <span className="evc-org-caret" />
          )}
          <TriCheck
            state={state}
            label={entity.name}
            disabled={off || units.length === 0 || orgCheckBlocked(openUnitsOf(units))}
            onToggle={() => toggleUnits(units, state !== 'on')}
          />
          <EntitySwatch color={entity.color} />
          <Tooltip content={fill(L.targetOrgFocusHint, { name: entity.name })}>
            <Button
              className={`evc-org-name evc-org-name-btn${orgFocus === nodeId ? ' is-focused' : ''}`}
              aria-pressed={orgFocus === nodeId}
              onClick={() => toggleOrgFocus(nodeId)}
              data-testid={`evc-wiz-org-focus-${nodeId}`}
            >
              {entity.name}
            </Button>
          </Tooltip>
          <span className="evc-org-n">{count}</span>
        </div>
        {open && shown.map(renderOrgDept)}
      </div>
    );
  };

  /** 여럿을 한 번에 옮긴다 — 되돌리기 1회를 위해 직전 상태를 스냅샷으로 남긴다. */
  const moveMany = (list, toExcluded) => {
    if (list.length === 0) return 0;
    markManualAdjust();
    /* [PW-2077 · 정책 §5.5.6 E2] 몇 명을 어느 쪽으로 옮겼는지도 함께 남긴다 — 되돌리기 줄에 적는다. */
    setUndoSnapshot({
      manual: [...manualExcludedIds],
      kept: [...keptIds],
      count: list.length,
      toExcluded,
      ids: list.map((c) => c.id),
    });
    const ids = list.map((c) => c.id);
    if (toExcluded) {
      /* 「수동 포함」이던 사람은 규칙 제외로 되돌아갈 뿐 수동 제외가 되지 않는다(규칙 5). */
      const kept = new Set(keptIds);
      setKeptIds((prev) => prev.filter((x) => !ids.includes(x)));
      const toManual = ids.filter((id) => !kept.has(id));
      setManualExcludedIds((prev) => [
        ...prev,
        ...toManual.filter((id) => !prev.includes(id)),
      ]);
    } else {
      /* 수동 제외를 되돌리면 배지 없이 원상, 규칙 제외를 되돌려야 「수동 포함」이다. */
      // [PW-2076 W3-a] 규칙 제외자는 수동 제외 명단에 있어도 규칙 제외로 보이므로 되돌리면 「수동 포함」이다.
      const manual = new Set(manualExcludedIds.filter((id) => !ruleExcludedIdSet.has(id)));
      setManualExcludedIds((prev) => prev.filter((x) => !ids.includes(x)));
      const toKept = ids.filter((id) => !manual.has(id));
      setKeptIds((prev) => [
        ...prev,
        ...toKept.filter((id) => !prev.includes(id)),
      ]);
      return ids.length;
    }
    return ids.length;
  };
  const undoMove = () => {
    if (!undoSnapshot) return;
    setManualExcludedIds(undoSnapshot.manual);
    setKeptIds(undoSnapshot.kept);
    setUndoSnapshot(null);
    setWizToast(null);
  };

  /* 일괄 되돌리기 안내는 규칙 제외자뿐 아니라 실제로 복원한 전원을 센다(PW-2134).
     되돌리기는 1회(위 스냅샷). */
  const [wizToast, setWizToast] = useState(null);
  const wizToastTimer = useRef(null);
  useEffect(() => () => clearTimeout(wizToastTimer.current), []);
  const showWizToast = (toast) => {
    setWizToast(toast);
    clearTimeout(wizToastTimer.current);
    wizToastTimer.current = setTimeout(() => setWizToast(null), 6000);
  };
  const includeVisibleExcluded = () => {
    const restored = moveMany(bulkRestorableExcluded, false);
    if (restored > 0) showWizToast({ kind: 'included', count: restored });
  };


  const nameTaken =
    !!name.trim() &&
    existingCycles.some(
      (c) =>
        c?.id !== selfCycleId &&
        String(c?.name ?? '').trim() === name.trim(),
    );
  const step1Valid =
    name.trim() &&
    !nameTaken &&
    startDate &&
    endDate &&
    /* PW-528 ① 「채워졌는가」만으로는 부족하다 — 거꾸로 된 기간(종료 < 시작)과
       치다 만 값(「2026-0」)이 그대로 통과해 저장됐다. */
    datesUsable &&
    reviewTypes.length > 0 &&
    (!hasPeer || peerAssignModes.length > 0);
  const targetsValid = targetCount > 0;
  /* PW-3945 — 저장할 대상 법인. 법인이 하나로 줄었거나 목록을 못 받았으면 고른 값을 그대로 남긴다. */
  const savedEntityIds = (() => {
    if (entityMode !== 'pick' || targetEntity.gone) return null;
    const ids = targetEntity.on ? targetEntity.picked : entityIds;
    return ids.length > 0 ? ids : null;
  })();
  /** 대상 법인 밖 사람의 수동 제외·포함 기록은 지우지 않는다 — 고른 조직 밖 기록만 종전대로 뺀다. */
  const populationIds = new Set(population.map((c) => c.id));
  const inSavedScope = (id) =>
    candidates.some((c) => c.id === id && (orgSel.has(bucketOf(c)) || !populationIds.has(id)));
  /**
   * [PW-435 ④] 캘리브레이션 단계를 끄면 위원회 단계 자체를 건너뛰므로 **진행 차단을
   * 해제**한다. 안 그러면 «하지 않는 단계» 때문에 사이클을 만들 수 없다.
   *
   * 「다음」 판정은 **선택 위원 수**로만 한다 — 검색 결과 수와 무관하다(PW-161).
   */
  const calibrationOn = !disabledPhases.has(CALIBRATION_PHASE_ID);
  /* PW-444 — 위원회를 켰으면 **제목 · 대상 1명 이상 · 위원 1명 이상**이 다 있어야 한다
     (정책 §7.A-1 검증). 대상은 「조직을 몇 개 골랐나」가 아니라 «유효 대상자 수»로 본다 —
     서버도 대상 0명이면 400 으로 끊으므로, 여기서 같은 것을 보지 않으면 마지막 생성에서만
     터진다. 조직·직급을 하나도 안 고르면 대상은 사이클 대상자 전원이라 0명이 아니다. */
  /* 사이클 관리의 단일 탭(대상자·일정…)에서는 위원회를 보지 않는다 — 그 탭은 위원회를
     싣지도 않고 프리필도 받지 않아 빈 카드 한 장으로 열리므로, 보면 저장이 영영 막힌다.
     다른 화면에서 고치라고 넘긴 위원회(committeeElsewhere)도 이 자리에서 판정하지 않는다. */
  /* 관리 모드인데 지금 위원회를 넘겨받지 않았으면(준비 중 사이클의 「관리」) 이 단계는
     «없으면 새로 만든다» 자리다 — 저장은 위원회가 이미 있으면 아무것도 만들지 않는다.
     손대지 않은 빈 카드 한 장 때문에 다른 단계를 고친 저장까지 막지 않는다. 손대면 본다. */
  const committeeUntouched =
    committees.length === 1 &&
    !committees[0].name.trim() &&
    committees[0].members.length === 0 &&
    committees[0].depts.length === 0 &&
    committees[0].levels.length === 0 &&
    committees[0].jobLevels.length === 0 &&
    committees[0].added.length === 0 &&
    committees[0].excluded.length === 0;
  const committeeInScope =
    (!isSingleStep || clampStep(singleStep) === COMMITTEE_STEP_INDEX) &&
    !committeeElsewhere &&
    !(isManage && !CI && committeeUntouched);
  const committeeValid =
    !calibrationOn ||
    !committeeInScope ||
    (committees.length > 0 && incompleteCommitteeCount === 0);

  /**
   * PW-440 ② — 초안에 담을 것을 한 곳에서 모은다.
   *
   * 🔴 **담는 것과 안 담는 것의 경계가 이 함수다.**
   * 담는다: 1~5단계의 «설정» 과 머문 단계.
   * 안 담는다: 필터·검색·트리 접힘 같은 **보기 조건**(§5.5.3 규칙 1 — 「지금 무엇을
   * 보고 있나」이지 대상자 정의가 아니다), 아직 [적용]하지 않은 AI 초안(절대규칙 3),
   * 열려 있는 팝오버·모달의 미확정 입력(모달은 [확인]으로 본문에 반영된 뒤에야 대상).
   *
   * 라이브러리 템플릿은 **참조 id 로만** 담는다(`templateMap`). 본문을 스냅샷하면
   * PW-122 가 세운 2계층(라이브러리 원본 ↔ 오픈 시 사이클 스냅샷)이 3계층이 된다.
   * 세션 로컬 템플릿(라이브러리를 안 쓰는 소비자)만 본문째 담는다 — 그건 위자드가
   * 소유한 값이라 여기 없으면 어디에도 남지 않는다.
   *
   * `Set` 은 배열로 눕힌다 — JSON 으로 오가는 값이라 `Set` 은 `{}` 가 된다.
   */
  const collectDraft = () => ({
    step,
    // 1단계
    name,
    startDate,
    endDate,
    reviewTypes,
    peerAssignModes,
    peerFallback: peerFallbackValue,
    // 2단계 — 템플릿 빌더 + 유형별 적용 템플릿
    tplType,
    tplName,
    tplVersion,
    tplQuestions,
    tplGrades,
    tplAbsolute,
    tplRatioScope,
    templateMap: phaseTemplateMap,
    roleMode,
    roleVersions,
    localTemplates: libraryMode ? [] : localTemplates,
    // 3단계 — 일정·순서·ON/OFF·리마인더
    schedule,
    /* [PW-536] 기준점과 「직접 고친 단계」를 함께 담는다. 없으면 이어쓰기 직후의
       재배치가 사용자가 고쳐 둔 날짜를 덮는다(정책 §5.1-A 저장 범위 3단계). */
    scheduleStart,
    scheduleStartTouched,
    scheduleDirty,
    presetOffsets,
    reminders,
    // [PW-1591 J-7] 리마인더를 직접 고친 단계 — 이어쓰기 뒤 길이 기본값이 이 단계들을 덮지 않게.
    remindersCustomized: Object.keys(reminders),
    disabledPhases: [...disabledPhases],
    calibTouched,
    phaseOrder,
    gradeCardPosition,
    // 4단계 — 제외 조건 + 조직 선택 + 수동 가감
    exclusionRules: {
      onLeave: excludeOnLeave,
      hireDate: excludeHireDate,
      hireDateRef,
      hireDateDirection,
      roleChange: excludeRoleChange,
      promotion: excludePromotion,
      promotionRef,
      promotionDirection,
      employmentType: excludeEmploymentType,
      employmentTypeValues,
    },
    orgIds: [...orgSel],
    // PW-3945 — 대상 법인. 손대지 않았으면 싣지 않는다(아래 PW-1594 와 같은 까닭).
    // 고른 법인이 모두 지워졌으면(OE2) 전체 법인으로 싣는다 — 어느 저장으로 나가든 다시 열 때 안내가 또 뜨지 않는다.
    legalEntityMode: entityMode === 'pick' && !targetEntity.gone ? 'pick' : undefined,
    legalEntityIds: entityIds.length > 0 && !targetEntity.gone ? entityIds : undefined,
    manualExclude: manualExcludedIds,
    manualInclude: keptIds,
    // 5단계 — 캘리브레이션 카드(PW-1460). 화면용 key 는 싣지 않는다.
    /* PW-550 — sessionId·scheduledAt 은 값이 있을 때만 싣는다. 항상 실으면 이전 초안이 «새 양식»으로 읽혀 전부 옮겨졌다고 뜬다(§5.1-A-6). */
    committees: committees.map(({ key, sessionId: _sessionId, scheduledAt, adjustmentMode, ...rest }) => ({
      ...rest,
      ...(scheduledAt ? { scheduledAt } : {}),
      /* PW-3691 — 기본값(«위원장 단독»)은 싣지 않는다 — 위 PW-550 줄과 같은 까닭. */
      ...(adjustmentMode === 'committee_opinion' ? { adjustmentMode } : {}),
    })),
    /* [PW-1594] 하향 차수 · 차수별 편집 버퍼 · 하향 평가자 칸. 기본값(1차만 · 손대지 않음)이면 싣지 않는다 —
       칸 이름이 늘면 그 전에 저장한 초안이 전부 「최신 양식으로 옮겨졌습니다」로 열린다(§5.1-A-6).
       칸의 화면용 경고는 싣지 않는다 — 열 때 다시 센다. 확정은 서버 배정 표가 정본이고 여기는 그 표시다. */
    leaderRounds: leaderRounds > 1 ? leaderRounds : undefined,
    tplRound: tplRound > 1 ? tplRound : undefined,
    tplRoundBuffers: Object.keys(tplRoundBuffers).length > 0 ? tplRoundBuffers : undefined,
    tplTypeBuffers: Object.keys(tplTypeBuffers).length > 0 ? tplTypeBuffers : undefined,
    confirmSnapshot: Object.keys(confirmSnapshot).length > 0 ? confirmSnapshot : undefined,
    tplRoundStarted: tplRoundStarted.some((k) => k > 1) ? tplRoundStarted : undefined,
    leaderAssignments:
      leaderCells.length > 0 ? leaderCells.map(({ warnings: _w, ...rest }) => rest) : undefined,
    leaderConcurrentAssignments:
      leaderConcurrent.length > 0 ? leaderConcurrent.map(({ warnings: _w, ...rest }) => rest) : undefined,
    leaderConfirm: leaderConfirmed ? leaderConfirm : undefined,
    // [PW-2065] 배정 규칙 · 부담 기준 · 조직별 확정 — 기본값이면 싣지 않는다(위 주석과 같은 이유).
    leaderRules: leaderRules.length > 0 ? leaderRules : undefined,
    leaderLoadLimit: leaderLoadLimit !== LEADER_LOAD_LIMIT_DEFAULT ? leaderLoadLimit : undefined,
    leaderGroupConfirms:
      Object.keys(leaderGroupConfirms).length > 0 ? leaderGroupConfirms : undefined,
    leaderConfirmShape: leaderConfirmed ? (leaderConfirmShape ?? undefined) : undefined,
    /* [PW-1989] 목록 초안 카드의 「대상 N명」. 입력이 아니라 요약이라 이어쓰기에서는 읽지 않는다.
       대상자 후보를 아직 못 받았으면 0 이 아니라 비워 둔다 — 카드가 「대상 0명」을 띄우지 않게. */
    targetCount: candidatesLoading || candidatesError ? undefined : targetCount,
  });

  /**
   * PW-1459 §5.1-A-6 — 이어 쓴 초안이 지금 위자드와 다른 양식으로 저장됐나. 저장된 칸 중
   * 지금은 없는 칸(무시됨)이나, 지금 있는데 저장본에 없는 칸(기본값으로 채움)이 있으면
   * 「일부 설정이 최신 양식으로 옮겨졌습니다」를 띄운다. 연 순간 한 번만 잰다.
   */
  const [draftMigrated] = useState(() =>
    isDraftResume ? draftShapeChanged(D, collectDraft()) : false,
  );

  /* 저장 상태. `savedDraft` 는 마지막으로 서버에 보낸(이어쓰기면 서버가 돌려준) 초안이다 —
     「저장 이후 바뀐 것이 있나」를 값으로 판정한다(플래그로 두면 되돌린 편집까지
     «변경»으로 세어, 아무것도 안 바뀌었는데 이탈할 때마다 묻게 된다).
     [PW-3175] 견줄 때는 `draftsDiffer` 로 — 칸 순서 · 지금 보고 있는 템플릿 유형 · 「대상 N명」 요약은 변경이 아니다. */
  const [draftSavedAt, setDraftSavedAt] = useState(
    () => (isDraftResume ? draftSavedAtProp : null),
  );
  const [savedDraft, setSavedDraft] = useState(() =>
    isDraftResume && draftState ? draftState : null,
  );
  /* [PW-3175] 응답을 기다리는 저장 — 그 사이 닫으면 같은 내용을 다시 묻지 않고 응답을 기다린다. */
  const [pendingSave, setPendingSave] = useState(null);
  /* [PW-3175] 응답을 기다리는 중에 닫기를 눌렀다 — 응답이 오면 그때 화면으로 다시 판정한다. */
  const [closeAfterSave, setCloseAfterSave] = useState(false);
  /* [pivit-work 11-27 배포 검사] 단계 이동 자동 저장을 대상자 후보·조직 트리가 도착한 뒤로 미룬 것 — 미룬 저장의 덮어쓸 값(`{ step }`).
     새 사이클의 대상 조직(`orgIds`)은 손대기 전까지 «트리가 아는 단위 전부»라는 파생값이다. 조직 트리가 오기 전에는 후보의
     소속 이름(`dept:…`)으로 만든 임시 트리라, 그때 저장하면 ① 트리가 도착해 단위 id 로 바뀌는 순간 아무것도 안 고친 초안이
     «저장 안 된 변경»이 되어 닫을 때 «임시저장할까요?»를 묻고(§5.1-A-5), ② 저장본에는 지금 트리에 없는 이름이 남아 이어 열면
     대상 조직이 하나도 안 켜진다. 그래서 손대지 않은 대상 조직이 임시값인 동안의 단계 이동 저장은 도착한 렌더에서 보낸다. */
  const [deferredStepSave, setDeferredStepSave] = useState(null);
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftError, setDraftError] = useState(false);
  /* PW-1459 §5.1-A-6 — 연달아 실패한 횟수. 3회부터는 푸터 한 줄로는 놓치므로 위쪽에
     지속 배너를 둔다. 한 번이라도 성공하면 0 으로 돌린다. */
  const [draftFailStreak, setDraftFailStreak] = useState(0);
  /* PW-1459 §5.1-A-6 — 다른 사람이 같은 초안을 먼저 저장했다. `{ savedByName, savedAt }` */
  const [draftConflict, setDraftConflict] = useState(null);
  const [conflictBusy, setConflictBusy] = useState(false);
  /* 이탈 확인 다이얼로그. null 이면 안 떠 있다. */
  const [leaveAsk, setLeaveAsk] = useState(false);
  /* pivit-work PW-3976 — 이탈 창의 [나가기]가 창 닫기(onCancel) 대신 할 일. 목록 위 관리 창 5단계의
     [캘리브레이션 탭에서 편집]이 고친 것을 두고 화면을 옮길 때 쓴다. */
  const [leaveThen, setLeaveThen] = useState(null);

  /** [PW-3175 · J-10] 템플릿 칸을 처음 열 때 채워지는 내용 — 이와 같으면 «고친 것» 이 아니다. */
  /* 프리셋은 그 초안 쪽의 버전으로 만든다 — 지금 칸의 버전으로 만들면, 다른 유형에서 버전을 바꿔도
     저장본 쪽 기본이 함께 바뀌어 «변경 없음»이 된다. */
  const defaultSlotOf = (key, version) =>
    confirmedBufferOf(key) ??
    (leaderRoundOf(key) > 1
      ? { ...emptyRoundBuffer(), version }
      : presetBufferFor(phaseBaseId(key), version));
  const differs = (a, b) => draftsDiffer(a, b, defaultSlotOf);
  const currentDraft = draftEnabled ? collectDraft() : null;
  /* 저장 이후 바뀐 것이 있나. 한 번도 저장 안 했으면 「입력이 있으면 변경」으로 본다. */
  const draftDirty = draftEnabled && differs(currentDraft, savedDraft);

  /**
   * PW-1388 — 관리 모드엔 초안이 없어 위 판정이 늘 거짓이라, 템플릿을 불러온 뒤 Esc 로
   * 닫으면 말없이 버려졌다. 연 순간의 값을 찍어 두고 지금 값과 견준다.
   * `step` 은 설정이 아니라 뺀다. 조직·제외 명단은 소품(참여자·후보)이 늦게 와서 기본값이
   * 바뀌므로 사용자가 손댄 값(`*Edit`)만 본다 — 안 그러면 열자마자 «변경»이 된다.
   */
  const collectManageSnapshot = () => {
    /* [PW-1594] 하향 평가자 칸·확정은 서버 추천이 늦게 와서 채워지고, 확정은 서버에 바로 쓰인다 —
       «사용자가 고친 설정»이 아니라 보지 않는다(보면 대상자 탭을 열자마자 «변경»이 된다). */
    const {
      step: _step,
      localTemplates: _local,
      orgIds: _org,
      manualExclude: _manual,
      leaderAssignments: _la,
      leaderConcurrentAssignments: _lca,
      leaderConfirm: _lc,
      leaderConfirmShape: _ls,
      ...rest
    } = collectDraft();
    return {
      ...rest,
      orgSelEdit: orgSelEdit ? [...orgSelEdit] : null,
      manualExcludedEdit,
    };
  };
  const [manageBaseline, setManageBaseline] = useState(() =>
    isManage ? collectManageSnapshot() : null,
  );
  /* PW-3484 — [변경사항 저장]을 누른 순간의 값. 응답을 기다리는 동안 더 고친 것은 저장되지 않았으니 기준에 넣지 않는다. */
  const [pressedSnapshot, setPressedSnapshot] = useState(null);
  const [baselineKeySeen, setBaselineKeySeen] = useState(dirtyBaselineKey);
  if (baselineKeySeen !== dirtyBaselineKey) {
    setBaselineKeySeen(dirtyBaselineKey);
    if (isManage) setManageBaseline(pressedSnapshot ?? collectManageSnapshot());
    setPressedSnapshot(null);
  }
  /* [PW-3175] 초안과 같은 열쇠로 견준다 — [이 유형 편집]으로 유형만 옮긴 것은 변경이 아니다. */
  const manageDirty =
    manageBaseline !== null && differs(collectManageSnapshot(), manageBaseline);
  const onDirtyChangeRef = useRef(onDirtyChange);
  useEffect(() => {
    onDirtyChangeRef.current = onDirtyChange;
  });
  useEffect(() => {
    if (manageBaseline !== null) onDirtyChangeRef.current?.(manageDirty);
  }, [manageBaseline, manageDirty]);
  useEffect(() => () => onDirtyChangeRef.current?.(false), []);

  /**
   * PW-440 ① — 초안 저장. 저장 계기는 셋이다: 단계 이동(자동) · `임시저장`(수동) ·
   * 이탈 시도.
   *
   * 🔴 **이동을 막지 않는다.** 저장을 기다렸다 렌더하면 매 단계마다 화면이 멈춘 것처럼
   * 보인다. 실패해도 이미 일어난 이동은 되돌리지 않고 푸터에만 알린다(§5.1-A-1).
   */
  /**
   * `lock` — PW-1459 충돌 창의 두 선택이 쓴다. `{ baseSavedAt }` 은 상대가 저장한 시각을
   * 잠금 키로 보내 «알고 덮어쓴다», `{ asNew: true }` 는 이 초안과 떼어 새 초안으로 만든다.
   */
  /**
   * `opts.throwNotified` — 앱이 이미 알린 거절(이용 정지 등)을 null 대신 그대로 던진다. 결과가 null 이면 자기 실패 글을
   * 띄우는 호출부(하향 확정 · 단계 순서 옮기기)가 «알린 실패»를 가려 글을 겹쳐 띄우지 않게 한다(PW-2976).
   */
  const saveDraft = async (overrides, lock, opts) => {
    if (!draftEnabled) return null;
    // 미뤄 둔 단계 이동 저장(`deferredStepSave`)은 이 저장이 대신한다 — 지금 화면을 그대로 싣는다.
    setDeferredStepSave(null);
    const payload = { ...collectDraft(), ...(overrides ?? {}) };
    // 까닭 글은 초안 저장을 거치는 [확정] · 순서 옮기기에 `opts.onFailed` 로 넘긴다(PW-1008).
    const failed = (text) => {
      opts?.onFailed?.(text ?? '');
      setDraftError(true);
      setDraftFailStreak((n) => n + 1);
      return null;
    };
    setDraftSaving(true);
    setDraftError(false);
    const run = (async () => {
      try {
        const result = await onSaveDraft({
          draftState: payload,
          draftStep: clampStep(payload.step),
          name: payload.name,
          ...(lock ?? {}),
        });
        if (result?.conflict) {
          setDraftConflict(result.conflict);
          return failed();
        }
        if (!result || result.failureText) return failed(result?.failureText);
        // PW-1845 — 방금 만든 초안이 목록에 같은 이름으로 다시 들어와도 «자기 자신»으로 알아본다.
        if (result.cycleId) setSelfCycleId(result.cycleId);
        setDraftSavedAt(result.savedAt ?? null);
        setSavedDraft(payload);
        setDraftFailStreak(0);
        setDraftConflict(null);
        return result;
      } catch (e) {
        // 저장 실패가 위자드를 닫으면 작성 중이던 설정이 통째로 날아간다 — 이 카드가
        // 없애려는 바로 그 일이다. 사유만 푸터에 남기고 화면은 유지한다.
        // 앱이 이미 알린 실패(이용 정지 등)는 푸터 글을 겹쳐 쓰지 않는다(PW-2907).
        if (isNotifiedFailure(e)) {
          if (opts?.throwNotified) throw e;
          return null;
        }
        return failed(appFailureText(e, ''));
      } finally {
        setDraftSaving(false);
      }
    })();
    const pending = { payload, promise: run };
    setPendingSave(pending);
    run
      .finally(() => setPendingSave((cur) => (cur === pending ? null : cur)))
      .catch(() => {});
    return run;
  };

  /** PW-1459 충돌 창의 세 선택. 실패하면 창을 연 채 둔다(푸터에 실패가 남는다). */
  const resolveConflict = async (choice) => {
    const conflict = draftConflict;
    if (!conflict || conflictBusy) return;
    setConflictBusy(true);
    try {
      if (choice === 'load') {
        // 상대 내용으로 위자드를 다시 연다 — 소비 측이 그 초안을 읽어 새로 띄운다.
        await onLoadLatestDraft?.();
        return;
      }
      await saveDraft(
        undefined,
        choice === 'overwrite' ? { baseSavedAt: conflict.savedAt } : { asNew: true },
      );
    } finally {
      setConflictBusy(false);
    }
  };

  /* PW-1459 §5.1-A-5 — 탭 닫기·새로고침은 브라우저가 묻게 한다. 문구는 브라우저가 정한다.
     저장 이후 바뀐 것이 있거나 마지막 저장이 실패했을 때만 건다. */
  /* 연 순간의 값 — 아무것도 안 고쳤으면 「바뀜」이 아니다. 한 번도 저장 안 한 새 위자드는
     `draftDirty` 가 늘 참이라 그것만 보면 열자마자 브라우저가 묻는다. */
  const [openDraft] = useState(currentDraft);
  const unloadArmed =
    draftEnabled && (draftError || (draftDirty && differs(currentDraft, openDraft)));
  useEffect(() => {
    if (!unloadArmed || typeof window === 'undefined') return undefined;
    const onBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [unloadArmed]);

  // 단계 이동 — 위원 검색어는 초기화하고 선택은 유지한다. 돌아왔을 때 예전 검색어가
  // 남아 있으면 후보가 몇 명뿐인 것처럼 보인다.
  /**
   * [PW-435 ④] 이 사이클에서 쓰지 않는 단계인가. 지금은 캘리브레이션 OFF 시 5단계 하나다.
   *
   * 이 판정이 성립하려면 단계 ON/OFF 집합을 **위자드가 소유**해야 한다. 3단계 로컬에
   * 두면 위자드가 「캘리브레이션이 꺼졌다」를 알 방법이 없어 건너뛸 수 없다.
   */
  const isSkipped = (i) => i === COMMITTEE_STEP_INDEX && !calibrationOn;
  /** `from` 에서 `dir`(+1/-1) 방향으로 건너뛴 단계를 지나 처음 만나는 단계. */
  const seekStep = (from, dir) => {
    let i = clampStep(from);
    while (i > 0 && i < steps.length - 1 && isSkipped(i)) i += dir;
    return clampStep(i);
  };

  /**
   * `exact` — 단계 표에서 칸을 직접 누른 경우. 「미사용」 칸도 건너뛰지 않고 그 자리로
   * 간다 — 들어가면 왜 쓰지 않는지 안내가 있다(policy §5.2.1 ④). `다음`·`이전` 은
   * 건너뛴다.
   */
  const goStep = (next, { exact = false } = {}) => {
    // [pivit-work PW-2976] 하향 평가자 확정(임시 저장 → 서버 확정)을 기다리는 동안은 단계를 옮기지 않는다 —
    // 옮기면 임시 저장이 한 번 더 가고, 확정 결과가 떠난 단계에 늦게 붙는다.
    if (leaderConfirming) return;
    /* 위원회 검색어는 카드 안 상태라 단계를 떠나면 카드와 함께 비워지고, 선택·대상은
       위자드 상태에 남는다(§7.A-2). 돌아왔을 때 예전 검색어가 남아 있으면 후보가·대상자가
       몇 명뿐인 것처럼 보인다. */
    const target = exact ? clampStep(next) : seekStep(next, next > step ? 1 : -1);
    // [PW-1841] AI 가 채운 단계에서 앞으로 넘어가면 «확인 전» 을 지운다.
    if (target > step) setAiUnconfirmedSteps((prev) => prev.filter((s) => s !== step));
    setStep(target);
    onStepChange?.(target);
    // PW-3945 OE2 — 고른 법인이 모두 지워져 «전체 법인»으로 바뀐 안내는 한 번만. 안내가 보이는 4단계를 떠날 때 바뀐 값으로 굳힌다(그 전에 굳히면 안내를 못 본다).
    const entityGone = targetEntity.gone && step === 3 && target !== step;
    const entityReset = entityGone ? { legalEntityMode: undefined, legalEntityIds: undefined } : {};
    if (entityGone) {
      setEntityMode('all');
      setEntityIds([]);
    }
    // 이동한 «최종» 단계를 담는다 — `step` 은 이 렌더의 값이라 아직 예전 단계다.
    if (!draftEnabled) return;
    if (orgScopeProvisional) setDeferredStepSave({ step: target, ...entityReset });
    else void saveDraft({ step: target, ...entityReset });
  };
  /* 미룬 단계 이동 저장 — 대상 조직이 제값이 된 렌더에서 그때의 화면(`collectDraft()`)으로 보낸다. 그 사이 고친 것도 함께 실린다.
     미룬 표시는 `saveDraft` 가 지운다 — 어느 저장이든 그때 화면을 싣으니 미룬 저장을 대신한다. */
  const deferredStepSaveReady = !!deferredStepSave && !orgScopeProvisional;
  useEffect(() => {
    if (deferredStepSaveReady) void saveDraft(deferredStepSave);
  });

  /**
   * [PW-441] 3단계·6단계에서 2단계로 되돌려 보낼 때. **단계만 옮기고 유형을 안 맞추면
   * 도착해서 또 찾아야 한다** — 편집 대상 유형까지 함께 맞춘다 (policy §5.2.4).
   */
  /* PW-2683 — 단계를 옮기면 본문을 맨 위로 올린다. 제목·단계 줄은 서 있고 본문(.evc-wiz-body)만
     스크롤하므로, 그대로 두면 2단계 끝에서 [다음]을 눌렀을 때 3단계가 중간부터 보였다(11-11 dev).
     그리기 직후(useLayoutEffect)에 올려 중간 화면이 깜빡이지 않게 한다. 6단계 → 4단계 하향 평가자
     섹션 이동은 이 뒤(setTimeout)에 그 섹션까지 내리므로 그대로 동작한다. */
  const wizBodyRef = useRef(null);
  useLayoutEffect(() => {
    if (wizBodyRef.current) wizBodyRef.current.scrollTop = 0;
  }, [step]);

  /** [PW-1594] 6단계 → 4단계 ④ 하향 평가자 섹션. 단계를 옮긴 뒤 그 섹션까지 내려 준다. */
  const leaderSectionRef = useRef(null);
  const goToLeaderSection = () => {
    goStep(3, { exact: true });
    setTimeout(() => {
      leaderSectionRef.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }, 0);
  };
  const goToTemplateStep = (type) => {
    // [PW-1594] 하향 차수 칸 키(`leader_2`)면 그 차수 칩까지 맞춘다.
    if (type) openTplKey(type);
    goStep(1);
  };

  /**
   * PW-440 ③ — 이탈 시도. 구 동작은 바깥 클릭·`✕` 에서 **경고 한 줄 없이** 닫혔다
   * (제보 본문 마지막 문장이 이것이다). 이제 세 갈래로 묻는다.
   *
   * 저장 이후 바뀐 것이 없으면 묻지 않는다 — 저장된 것을 두고 「사라집니다」라고
   * 묻는 것은 거짓이다(§5.1-A-5).
   */
  const requestClose = () => {
    /* [PW-3175] [임시저장] 응답을 기다리는 중이고 그 뒤로 고친 것이 없으면, 묻지 않고 응답을 기다린다 —
       저장되면 그대로 닫고(«초안이 저장되어 있습니다»), 실패하면 그때 묻는다(§5.1-A-5 마지막 행). */
    if (draftEnabled && !manageDirty && pendingSave && !differs(currentDraft, pendingSave.payload)) {
      setCloseAfterSave(true);
      return;
    }
    /* 단계 이동 저장을 조직 트리 도착 뒤로 미뤄 둔 사이 — 위와 같이 묻지 않고 그 저장을 기다린다(저장은 그때 화면으로 간다). */
    if (draftEnabled && !manageDirty && deferredStepSave) {
      setCloseAfterSave(true);
      return;
    }
    if ((draftEnabled && draftDirty) || manageDirty) {
      setLeaveAsk(true);
      return;
    }
    onCancel?.();
  };

  /* 응답이 온 뒤의 판정 — 그 사이 더 고쳤거나 저장이 실패했으면 묻고, 아니면 닫는다(그때의 onCancel 로 —
     첫 저장이면 앱이 그제야 초안을 알아 «초안이 저장되어 있습니다»를 띄운다). 충돌이면 충돌 창이 먼저다. */
  const closeSettled = closeAfterSave && !pendingSave && !deferredStepSave && !draftConflict;
  const askAfterSave = closeSettled && (draftError || draftDirty);
  useEffect(() => {
    if (closeSettled && !askAfterSave) onCancel?.();
  }, [closeSettled, askAfterSave, onCancel]);
  /** 이탈 창을 내린다 — 응답 뒤 띄운 창이면 그 표시도 함께 내린다. */
  const dismissLeaveAsk = () => {
    setLeaveAsk(false);
    setCloseAfterSave(false);
    setLeaveThen(null);
  };

  /* pivit-work PW-3976 — 목록 위 관리 창(한 단계 탭이 아닌 창)에서 고친 것이 있으면 «사라집니다»를 먼저 묻는다.
     한 단계 탭(isSingleStep)은 앱의 화면 이탈 확인이 묻는다. */
  const leaveForCommitteeElsewhere = () => {
    const go = committeeElsewhere?.onAction;
    if (!go) return;
    if (isManage && !isSingleStep && manageDirty) {
      setLeaveThen(() => go);
      setLeaveAsk(true);
      return;
    }
    go();
  };

  const leaveWithSave = async () => {
    // 응답 뒤 띄운 창이면 저장하는 동안에도 창을 그대로 둔다(이 버튼이 닫기를 맡는다).
    setLeaveAsk(true);
    setCloseAfterSave(false);
    const result = await saveDraft();
    // 🔴 실패하면 다이얼로그도 위자드도 닫지 않는다. 닫으면 입력이 사라지는데,
    // 사용자는 「임시저장하고 나가기」를 눌렀으니 저장된 줄 안다 — 가장 나쁜 실패다.
    if (!result) return;
    dismissLeaveAsk();
    onCancel?.();
  };


  /**
   * PW-123 평가 템플릿 게이트 — **자리를 옮겼다 (PW-441).**
   *
   * 종전에는 2단계(라이브러리에 유형별 템플릿이 있는가)와 3단계(단계마다 템플릿이
   * 지정됐는가)에서 `다음` 을 비활성화했다. 그런데 3단계는 이제 템플릿을 묻지 않고
   * 2단계 확정분을 표시만 한다(policy §5.2.4). 묻지 않는 자리에서 막으면 사용자는
   * 무엇을 해야 잠금이 풀리는지 알 수 없다.
   *
   * 그래서 마법사 안에서는 **막지 않는다.** 위자드는 순서대로 끝까지 훑어보는 흐름이라
   * 중간에서 막으면 뒤 단계(대상자·위원회)를 확인하지 못한 채 갇힌다. 대신 6단계에
   * 미확정 경고를 남기고, **차단은 오픈 버튼**으로 옮긴다 — 오픈이 평가지를 스냅샷으로
   * 얼리는 시점이라 확정본이 실제로 필요해지는 자리다 (policy §5.2.4 엣지 4).
   *
   * PW-123 이 막으려던 「문항 0개짜리 평가지」는 그대로 막힌다. 초안(`draft`) 사이클은
   * 리뷰 화면을 열지 않고, 서버도 같은 자리(오픈 전이)에서 다시 본다.
   */
  const unconfirmedTypeNames = unconfirmedTypes
    // [PW-1594] 하향 차수 칸(`leader_2`)은 `하향 2차` 로 적는다 — 키가 화면에 새지 않게.
    .map((t) => confirmRowOf(t)?.shortLabel || L[REVIEW_TYPE_KEYS[t]] || t)
    .join(', ');

  // [pivit-work PW-2569] 하향 평가자 «부하 상한» 칸 — 하향 배정을 쓰는 사이클에서만 본다.
  const leaderLoadValid = !leaderSectionOn || leaderLoadLimitOk(leaderLoadLimit);
  const canAdvance =
    (step === 0 && step1Valid) ||
    step === 1 ||
    /* PW-528 ① 3단계는 템플릿 때문에 막지 않는다(위 주석)는 결정은 그대로 두되,
       «거꾸로 된 일정»은 막는다 — 그건 미완성이 아니라 틀린 값이라서 뒤 단계에서
       고칠 수 있는 것이 아니다. 겹침은 여전히 통과시킨다(병렬 진행이 정상). */
    (step === 2 && scheduleValid && remindersValid) ||
    (step === 3 && targetsValid && leaderLoadValid) ||
    /* [PW-2076 §5.1-D W2-c] 미완성 위원회는 [다음]을 막지 않는다 — [평가 오픈하기]에서 막는다(`canSubmit`).
       미완성 하나로 6단계 확인까지 못 가면 끄는 길을 찾는 것이 HR 몫이 된다. */
    step === 4;

  // 단계 표를 눌러 자유 이동할 수 있으므로(§5.1), 마지막 '생성' 버튼도 같은 조건을 다시 본다.
  // 안 그러면 앞 단계를 건너뛰고 곧장 생성해서 게이트가 통째로 무력해진다.
  const opensOnSubmit =
    !isManage && !isSingleStep && typeof onSubmitOpen === 'function';
  /* 6단계가 곧 오픈이면 미확정 템플릿은 여기서 막힌다 — 서버 오픈 전이가 같은 것을 거절한다
     (§5.2.4 엣지 4 「미확정은 오픈에서만 막는다」의 그 «오픈»이다). */
  const openBlockedByTemplates = opensOnSubmit && unconfirmedTypes.length > 0;
  /* [PW-1594 · §5.13.5] 오픈 차단 2종 — ① 하향 평가자 미확정(지금 명단·차수를 덮는 확정이 아니면) ②
     하향 차수끼리 등급 체계가 다름. 둘 다 «오픈»에서만 막는다 — 저장만 하는 관리 모드는 막지 않는다. */
  /* 확정할 길(`onConfirmLeaderAssignments`)을 받지 않은 소비 측(디자인 미리보기 · 옛 화면)에서는 막지
     않는다 — 풀 수 없는 차단은 오픈 버튼을 영영 잠근다. 서버 오픈 게이트가 같은 것을 다시 본다. */
  const openBlockedByLeader =
    opensOnSubmit &&
    leaderSectionOn &&
    typeof onConfirmLeaderAssignments === 'function' &&
    !leaderConfirmed;
  const openBlockedByGrades = opensOnSubmit && confirmedGradeMismatch.mismatch;
  const canSubmit =
    leaderLoadValid &&
    step1Valid &&
    scheduleValid &&
    remindersValid &&
    targetsValid &&
    committeeValid &&
    !openBlockedByTemplates &&
    !openBlockedByLeader &&
    !openBlockedByGrades;
  /**
   * [PW-531] 단계 표의 ✓ 판정 — `다음` 을 막는 조건과 같은 것을 단계별로 본다.
   * 2단계(템플릿)는 경고만 하고 진행을 막지 않으므로(§5.1 표) 늘 완료로 친다.
   * 5단계(위원회)는 [다음]을 막지 않지만 오픈을 막으므로(PW-2076 W2-c) 미완성이면 ✓ 를 주지 않는다.
   */
  const isStepComplete = (i) =>
    i === 0
      ? step1Valid
      : i === 2
        ? scheduleValid && remindersValid
        : i === 3
          ? targetsValid
          : i === 4
            ? committeeValid
            : true;
  const submitBlockHint = nameTaken
    ? L.cycleNameTaken
    : !step1Valid
    ? L.submitBlockBasics
    : scheduleMissing
      ? L.blockScheduleEmpty
      : !scheduleValid
      ? L.submitBlockSchedule ?? L.dateOrderError
      : !remindersValid
        ? remindersOffsetBad
          ? L.reminderOffsetBlock
          : L.reminderNoRecipientErr
        : !targetsValid
        ? L.submitBlockTargets
        : !leaderLoadValid
        ? L.leaderLoadBlock
        : !committeeValid
          ? incompleteCommitteeCount > 0 && L.submitBlockCommitteeCount
            ? fill(L.submitBlockCommitteeCount, { count: incompleteCommitteeCount })
            : L.submitBlockCommittee
          : openBlockedByTemplates
            ? L.submitBlockTemplates
            : openBlockedByLeader
              ? L.leaderOpenBlockUnconfirmed
              : openBlockedByGrades
                ? L.leaderOpenBlockGrades
                : null;

  /**
   * PW-531 — 「생성」의 결과를 기다린다.
   *
   * 🔴 종전에는 `onSubmit(payload)` 를 던져 두고 소비 측이 «먼저 창을 닫은 뒤» 저장을
   * 시작했다. 저장은 한 번에 끝나지 않는다(사이클 → 대상자 → 목록 다시 읽기) — 그
   * 몇 초 동안 사용자가 보는 것은 «창이 닫혔다» 뿐이고, 성공 안내는 한참 뒤에 왔다가
   * 3초 만에 사라졌다. 그래서 「눌렀는데 아무 일도 안 일어났다」로 읽힌다(PW-531 제보).
   * 실패하면 더 나쁘다 — 6단계까지 채운 입력이 이미 사라진 뒤였다. 정책 §5.7 은
   * 「실패 시 위자드 유지」로 정해 두었다.
   */
  const [submitting, setSubmitting] = useState(false);
  const [submitFailed, setSubmitFailed] = useState('');

  const submit = async () => {
    if (submitting) return;
    const payload = {
      name: name.trim(),
      startDate,
      endDate,
      reviewTypes,
      peerAssignMode: hasPeer ? peerAssignModes[0] : undefined,
      peerAssignModes: hasPeer ? peerAssignModes : undefined,
      peerFallback: peerFallbackValue,
      // v2 SSOT: 단계별 일정/순서/사용여부/리마인더를 review_sequence 로 전달.
      reviewSequence: {
        order: displayPhases.map((p) => p.id),
        enabled: Object.fromEntries(
          displayPhases.map((p) => [p.id, !disabledPhases.has(p.id)]),
        ),
        schedule: Object.fromEntries(
          displayPhases.map((p) => [p.id, scheduleOf(p.id)]),
        ),
        /*
         * 🔴 오픈된 사이클에서는 저장된 적도 손댄 적도 없는 단계의 리마인더를 싣지 않는다
         * (PW-971). 화면은 그런 단계를 기본 리마인더 둘로 채워 보여 주는데, 그대로 보내면
         * 날짜 하나만 고친 저장이 옛 사이클에 리마인더를 새로 만들어 실제 발송이 시작된다.
         * 새로 만드는 사이클·초안은 기본 리마인더를 그대로 저장한다.
         */
        reminders: Object.fromEntries(
          displayPhases
            .filter((p) => !disabledPhases.has(p.id))
            .filter((p) => !openedManage || reminders[p.id] !== undefined)
            .map((p) => [p.id, remindersOf(p.id)]),
        ),
        // PW-1459 §5.1-A-6 — 지워진 템플릿을 가리키는 매핑은 비워서 보낸다.
        // [PW-1594] 하향 차수 키는 `leader` · `leader_2` … 이고, 지금 차수를 넘는 키는 싣지 않는다.
        templateMap: Object.fromEntries(
          Object.entries(phaseTemplateMap).filter(
            ([type]) =>
              !confirmRowOf(type)?.vanished &&
              (!isLeaderPhaseId(type) || (hasLeader && leaderRoundOf(type) <= roundsInUse)),
          ),
        ),
        /* [PW-1594 · §5.13.1] 하향 차수. order·enabled·schedule·reminders·templateMap 의 차수 키와 함께
           간다 — 차수 단계는 order 안에서 연속·오름차순이다(normalizeLeaderOrder). */
        leaderRounds: roundsInUse,
        gradeCardPosition,
        roleMode,
        roleVersions: roleMode === 'by_role' ? roleVersions : {},
      },
      // v2 슬라이스2: 단계에 매핑된 템플릿 정의를 백엔드로 전달(clientId 로 참조).
      //
      // PW-122 라이브러리 모드에서는 **보내지 않는다.** 템플릿은 이미 조직 자산으로
      // 저장돼 있고 `templateMap` 이 그 실제 id 를 가리킨다. 여기서 또 보내면 같은
      // 평가지가 사이클마다 복제돼 라이브러리가 무의미해진다.
      evalTemplates: libraryMode
        ? []
        : savedTemplates
        .filter((t) => Object.values(phaseTemplateMap).includes(t.id))
        .map((t) => ({
          clientId: t.id,
          name: t.name,
          reviewType: t.reviewType,
          version: t.version,
          absolute: t.absolute,
          ratioScope: t.ratioScope,
          questions: t.questions.map((q) => ({
            section: q.section,
            text: q.text,
            type: q.type,
            // [PW-602 ④] 갈래를 빠뜨리면 설명 항목이 «서술형 문항»으로 저장돼
            // 답을 요구하는 빈 칸이 된다.
            itemKind: isNoteItem(q) ? NOTE_KIND : 'question',
            requiresRationale: !!q.requiresRationale,
            // TC-051/052 항목 설명
            description: q.description?.trim() || null,
            // [PW-1050] 피평가자 공개 여부는 결과 공개 범위 한 곳이다 — 항목 줄의 버튼도
            // 이 값을 고친다. 종전에는 버튼 값을 «작성 화면 안내» 칸(visibleToRoles)에 따로
            // 실어, 버튼과 공개 범위가 서로 다른 말을 했다.
            disclosure: q.disclosure ?? null,
            // [PW-3076] 항목 설정 «AI 초안» — 서버가 서술형만 받아 둔다.
            ai: isAiDraftOn(q),
          })),
          grades: t.grades.map((g) => ({
            label: g.label,
            desc: g.desc,
            ratio: g.ratio,
            // PW-1840 칸의 글(`keywords`)을 배열로. 보관함에서 불러온 등급은 호출부가 글로 바꿔 넘긴다.
            expectedKeywords: gradeKeywordsForSave(g.keywords),
          })),
        })),
      // 구 flat due 컬럼은 review_sequence 로 대체 — back-compat 위해 null 전달.
      peerAssignDue: null,
      selfReviewDue: null,
      peerReviewDue: null,
      calibrationDue: null,
      // PW-443 — 대상자 정의의 단일 출처. 구 `includeMode`(모드 1개 모델)는 폐기했다.
      // 필터·검색은 담지 않는다 — 보기 조건이지 대상자 정의가 아니다.
      targetScope: {
        orgIds: [...orgSel],
        // PW-3945 — 없으면 «전체 법인».
        ...(savedEntityIds ? { legalEntityIds: savedEntityIds } : {}),
        /* PW-700 — 오픈 뒤 대상자 탭이 «오픈 때 쓴 조건»을 그대로 보이려면 조건이 사이클에
           남아 있어야 한다. 초안에만 두면 오픈과 함께 사라진다. */
        exclusionRules: exclusionRulesNow,
        // [PW-2076 W3-a] 규칙으로 빠진 사람은 수동 제외 명단에서 빼고 저장한다.
        manualExclude: manualExcludedIds.filter(
          (id) => !ruleExcludedIdSet.has(id) && inSavedScope(id),
        ),
        manualInclude: keptIds.filter(inSavedScope),
      },
      memberIds: targetIds,
      // §4.1.1 제외 조건 필터 결과 — 소비 측이 생성 후 eval_cycle_exclusions 로 영속한다.
      exclusions,
      /* PW-1460 — 카드마다 캘리브레이션 세션 하나. 소비 측이 생성 후 세션을 카드 수만큼 만든다.
         캘리브레이션을 끈 사이클은 싣지 않는다 — 하향 리뷰 등급이 곧 최종 등급이다(§5.2.1).
         고르지 않은 축은 아예 싣지 않는다 — 빈 배열을 보내면 「그 축으로 아무도 안 걸린다」
         로 읽힐 여지가 생긴다(서버는 빈 축 = 전체로 본다). */
      committees: calibrationOn
        ? committees
            .filter((c) => c.members.length > 0)
            .map((c) => ({
              ...(c.sessionId ? { id: c.sessionId } : {}),
              name: c.name.trim(),
              /* PW-550 — 개최일. 비우면 null(날짜 미정) — 서버가 «그대로»와 «비움»을 가른다. */
              scheduledAt: isIsoDate(c.scheduledAt) ? c.scheduledAt : null,
              adjustmentMode: c.adjustmentMode ?? 'chair_only',
              scope: {
                ...(c.depts.length > 0 ? { departments: c.depts } : {}),
                ...(c.levels.length > 0 ? { levels: c.levels } : {}),
                ...(c.jobLevels.length > 0 ? { jobLevels: c.jobLevels } : {}),
              },
              addedMemberIds: c.added,
              excludedMemberIds: c.excluded,
              committee: c.members.map((userId, i) => ({
                userId,
                role: i === 0 ? 'chair' : 'member',
              })),
            }))
        : [],
      /* PW-550 — 이 저장에서 지운 이미 저장된 위원회(카드)의 세션 id. */
      removedCommitteeIds: calibrationOn ? removedCommitteeIds : [],
    };
    setSubmitFailed('');
    if (opensOnSubmit) {
      // 저장·오픈은 확인 창이 맡는다 — 창의 「오픈하기」를 눌러야 무엇이든 만들어진다.
      onSubmitOpen(payload);
      return;
    }
    if (isScheduleTab) {
      const rows = changedScheduleRows();
      if (rows.length > 0) {
        setScheduleConfirm({ payload, rows });
        return;
      }
    }
    await send(payload);
  };

  const send = async (payload) => {
    if (isManage) setPressedSnapshot(collectManageSnapshot());
    setSubmitting(true);
    try {
      await onSubmit(payload);
      if (isScheduleTab) showWizToast({ kind: 'scheduleSaved' });
    } catch (e) {
      // 소비 측이 실패를 던지면 창을 닫지 않는다 — 입력이 그대로 남아 다시 누를 수 있다.
      // 앱이 이미 알린 실패(이용 정지 등)는 창 안 글을 겹쳐 쓰지 않는다(PW-2907).
      setSubmitFailed(appFailureText(e, L.submitFailed));
    } finally {
      setSubmitting(false);
    }
  };

  /*
   * PW-1962 — 관리 › 단계별 일정 탭의 [변경사항 저장]도 사이클 목록의 일정 수정 창과 같은 확인을 거친다
   * (PW-602 커트 결정 2026-09-18). 일정은 담당자 알림과 평가지 잠금으로 곧장 이어져, 뜻하지 않은 칸까지
   * 바뀐 채 저장되면 알림이 이미 나간 뒤다. 날짜가 하나도 안 바뀌었으면(리마인더만 고쳤으면) 묻지 않는다.
   * 견주는 기준은 저장돼 있던 값이다 — 날짜만 저장된 옛 값은 칸과 같은 기본 시각을 붙여 견준다.
   */
  const isScheduleTab = isSingleStep && step === SCHEDULE_STEP_INDEX;
  const [scheduleConfirm, setScheduleConfirm] = useState(null);
  const normSlot = (slot) => ({
    start: joinDateTime(datePart(slot?.start), timePart(slot?.start, 'start')),
    end: joinDateTime(datePart(slot?.end), timePart(slot?.end, 'end')),
  });
  const changedScheduleRows = () =>
    displayPhases
      .filter((p) => !disabledPhases.has(p.id))
      .map((p) => ({
        id: p.id,
        name: phaseName(p),
        before: normSlot(initialSeq?.schedule?.[p.id]),
        after: normSlot(scheduleOf(p.id)),
      }))
      .filter((r) => r.before.start !== r.after.start || r.before.end !== r.after.end);
  const confirmScheduleSave = async () => {
    if (!scheduleConfirm || submitting) return;
    await send(scheduleConfirm.payload);
    // 실패해도 창은 걷는다 — 사유는 저장 버튼 옆에 남고, 입력은 그대로라 다시 누를 수 있다.
    setScheduleConfirm(null);
  };

  // TC-028 현재 위자드 설정을 프리셋으로 저장.
  const [presetName, setPresetName] = useState('');
  const [selectedPresetId, setSelectedPresetId] = useState('');
  /**
   * PW-531 — 저장이 «실제로» 끝난 뒤에만 저장됐다고 말하고, 무엇을 저장했는지 이름을
   * 함께 보여 준다.
   *
   * 🔴 종전에는 응답을 기다리지 않고 곧바로 「✓ 저장됨」을 띄우고 이름 칸을 비웠다.
   * 그래서 (가) 저장이 실패해도 성공한 것처럼 보였고 (나) 이름이 사라져 무엇을
   * 저장했는지 확인할 방법이 없었다(PW-531 제보).
   */
  const [presetSavedName, setPresetSavedName] = useState('');
  const [presetSaving, setPresetSaving] = useState(false);
  const [presetSaveFailed, setPresetSaveFailed] = useState('');
  const handleSavePreset = async () => {
    const trimmed = presetName.trim();
    if (!onSavePreset || !trimmed || presetSaving) return;
    setPresetSaveFailed('');
    setPresetSaving(true);
    try {
      await onSavePreset({
        name: trimmed,
        reviewSequence: {
          order: displayPhases.map((p) => p.id),
          enabled: Object.fromEntries(
            displayPhases.map((p) => [p.id, !disabledPhases.has(p.id)]),
          ),
          schedule: Object.fromEntries(
            displayPhases.map((p) => [p.id, scheduleOf(p.id)]),
          ),
          templateMap: phaseTemplateMap,
          gradeCardPosition,
          roleMode,
          roleVersions: roleMode === 'by_role' ? roleVersions : {},
          // [PW-1594] 하향 차수도 사이클 설정이다 — 프리셋으로 다시 열면 같은 차수로 연다.
          leaderRounds: roundsInUse,
        },
        // PW-122: 템플릿 본문까지 담아야 '템플릿을 그대로 가져옵니다' 가 사실이 된다.
        // 여기 없으면 단계별 템플릿 매핑(templateMap)만 남아 가리킬 대상이 사라진다.
        templateConfig: { templates: savedTemplates },
        // A4: '대상자 조건' 까지 포함해야 프리셋이 사이클 설정 전체를 복제한다.
        targetConfig: {
          reviewTypes,
          peerAssignModes,
          peerFallback: peerFallbackValue,
          // 대상자 «조건» 은 이제 조직 선택이다. 프리셋은 사이클 설정의 복제라 함께 담는다.
          orgIds: [...orgSel],
          ...(savedEntityIds ? { legalEntityIds: savedEntityIds } : {}),
          exclusionRules: {
            onLeave: excludeOnLeave,
            hireDate: excludeHireDate,
            hireDateRef,
            hireDateDirection,
            roleChange: excludeRoleChange,
            promotion: excludePromotion,
            promotionRef,
            promotionDirection,
            employmentType: excludeEmploymentType,
            employmentTypeValues,
          },
        },
      });
      setPresetSavedName(trimmed);
      setPresetName('');
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      setPresetSaveFailed(appFailureText(e, L.presetSaveFailed));
    } finally {
      setPresetSaving(false);
    }
  };

  // TC-028 프리셋 불러오기 → 기본 설정 프리필(리뷰종류·배정방식·공개·등급위치·일정).
  const applyPreset = (preset) => {
    const cfg = preset?.targetConfig || {};
    if (Array.isArray(cfg.reviewTypes)) setReviewTypes(cfg.reviewTypes);
    if (Array.isArray(cfg.peerAssignModes))
      setPeerAssignModes(cfg.peerAssignModes);
    setPeerFallback(cfg.peerFallback === 'org_chart' ? 'org_chart' : 'manual');
    // A4: 대상자 조건(범위 축·제외 규칙)도 함께 복원한다.
    if (Array.isArray(cfg.orgIds)) setOrgSel(new Set(cfg.orgIds));
    const presetEntityIds = Array.isArray(cfg.legalEntityIds) ? cfg.legalEntityIds : [];
    setEntityIds(presetEntityIds);
    setEntityMode(presetEntityIds.length > 0 ? 'pick' : 'all');
    const ex = cfg.exclusionRules || {};
    // PW-1459 §5.9 — 이 위자드가 모르는 조건은 버리지 않고 «지원하지 않는 조건»으로 보여 준다.
    setUnsupportedRules(
      Object.keys(ex).filter((k) => !KNOWN_EXCLUSION_KEYS.has(k) && !!ex[k]),
    );
    setExcludeOnLeave(!!ex.onLeave);
    setExcludeHireDate(!!ex.hireDate);
    setHireDateRef(ex.hireDateRef || '');
    setHireDateDirection(ex.hireDateDirection || 'after');
    setExcludeRoleChange(!!ex.roleChange);
    setExcludePromotion(!!ex.promotion);
    setPromotionRef(ex.promotionRef || '');
    setPromotionDirection(ex.promotionDirection || 'after');
    setExcludeEmploymentType(!!ex.employmentType);
    setEmploymentTypeValues(
      Array.isArray(ex.employmentTypeValues) ? ex.employmentTypeValues : [],
    );
    const rs = preset?.reviewSequence;
    if (rs?.gradeCardPosition) setGradeCardPosition(rs.gradeCardPosition);
    /* [PW-1594] 하향 차수 — 프리셋·이전 사이클의 차수로 연다. 차수별 편집 버퍼·배정 칸은 지금 위자드의
       것이 아니라 비운다(배정은 이 사이클 대상자로 다시 추천받는다). */
    if (rs && 'leaderRounds' in rs) {
      setLeaderRounds(clampLeaderRounds(rs.leaderRounds));
      if (tplType === 'leader' && tplRound > 1) {
        applyTplBuffer(tplRoundBuffers[1] ?? presetBufferFor('leader'));
      }
      setTplRound(1);
      setTplRoundBuffers({});
      setTplRoundStarted([1]);
      setLeaderCells([]);
      setLeaderConcurrent([]);
    }
    /* [PW-2065 · spec R-8] 이전 사이클의 배정 규칙·부담 기준도 가져온다. 조직별 확정은 이 사이클 것이 아니다. */
    if (Array.isArray(preset?.leaderRules)) setLeaderRulesState(normalizeLeaderRules(preset.leaderRules));
    if (preset && 'leaderLoadLimit' in preset) {
      setLeaderLoadLimitState(normalizeLoadLimit(preset.leaderLoadLimit));
    }
    // PW-122 일정은 '며칠째'로 바꿔 들고, 사이클 시작일에 맞춰 다시 깐다.
    // 원본 사이클의 절대 날짜를 그대로 넣으면 새 사이클 기간 밖 날짜가 박힌다.
    if (rs?.schedule) {
      setPresetOffsets(scheduleToOffsets(rs.schedule));
      setSchedule({});
    }
    // 단계 순서·on/off 도 복원(저장은 하고 있었는데 복원을 빠뜨렸다).
    if (Array.isArray(rs?.order)) {
      setPhaseOrder(rs.order.filter((id) => id !== 'self' && id !== 'share'));
    }
    if (rs?.enabled && typeof rs.enabled === 'object') {
      setDisabledPhases(
        new Set(Object.keys(rs.enabled).filter((id) => rs.enabled[id] === false)),
      );
    }
    // PW-122 템플릿 라이브러리 + 단계별 매핑 + 직급별 버전까지 복원한다.
    // 템플릿을 먼저 되살려야 매핑(templateMap)이 가리킬 대상이 생긴다.
    const tpl = preset?.templateConfig || {};
    // 라이브러리 모드에서는 템플릿의 정본이 서버 목록이라 프리셋 사본으로 덮지 않는다.
    // (프리셋의 templateMap 은 그대로 라이브러리 id 를 가리킨다.)
    if (!libraryMode && Array.isArray(tpl.templates))
      setLocalTemplates(tpl.templates);
    if (rs?.templateMap && typeof rs.templateMap === 'object') {
      setPhaseTemplateMap({ ...rs.templateMap });
    }
    if (rs?.roleMode) setRoleMode(rs.roleMode);
    if (rs?.roleVersions && typeof rs.roleVersions === 'object') {
      setRoleVersions({ ...rs.roleVersions });
    }
  };

  // A4 불러오기 다이얼로그 — 목록에서 고르고 '이 설정으로 시작'.
  // 이미 입력한 값이 있으면 덮어쓰기 전에 확인을 받는다.
  const [presetDialogOpen, setPresetDialogOpen] = useState(
    () => initialPresetDialogOpen && !isManage && !!(onLoadPreset || onLoadPastCycle),
  );
  const [unsupportedRules, setUnsupportedRules] = useState([]);
  const [pendingPresetId, setPendingPresetId] = useState(null);
  const wizardDirty =
    !!name.trim() ||
    !!startDate ||
    !!endDate ||
    /* 🔴 PW-443 2차 ① — 「고른 조직이 있나」로는 더 이상 못 잰다. 새 사이클이 전 조직
       체크로 열리므로(규칙 10) `orgSel.size > 0` 은 손대지 않아도 늘 참이고, 그러면
       **빈 마법사에서 「이전 설정에서 시작」을 눌러도 「작성 중인 내용이 덮어씌워집니다」**
       를 묻는다. 사람이 손댔는지는 편집 상태가 안다 — `null` = 손대지 않음. */
    orgSelEdit !== null ||
    entityMode === 'pick';

  const loadPresetById = async (presetId) => {
    if (!presetId || !onLoadPreset) return;
    setSelectedPresetId(presetId);
    const preset = await onLoadPreset(presetId);
    applyPreset(preset);
    setPresetDialogOpen(false);
    setPendingPresetId(null);
  };

  // PW-789 삭제 — 지운 프리셋은 되돌릴 수 없어 한 번 묻는다. 실패하면 그 행 아래에
  // 적고 행은 그대로 둔다(지운 것처럼 보이지 않게).
  const [pendingDeletePreset, setPendingDeletePreset] = useState(null);
  const [presetDeleting, setPresetDeleting] = useState(false);
  const [presetDeleteFailedId, setPresetDeleteFailedId] = useState(null);
  const [presetDeleteFailText, setPresetDeleteFailText] = useState('');
  const confirmDeletePreset = async () => {
    const target = pendingDeletePreset;
    if (!target || !onDeletePreset || presetDeleting) return;
    setPresetDeleteFailedId(null);
    setPresetDeleting(true);
    try {
      await onDeletePreset(target.id);
      if (selectedPresetId === target.id) setSelectedPresetId('');
      /* 마지막 하나를 지워도 창을 닫지 않는다(PW-1459 §5.9) — 창이 「이전 사이클이 없습니다…」
         안내로 바뀐다. 예전에는 빈 창을 숨긴 채 열려 있어 다음 저장 때 저절로 떴다. */
    } catch (e) {
      if (!isNotifiedFailure(e)) {
        setPresetDeleteFailText(appFailureText(e, L.presetDeleteFailed));
        setPresetDeleteFailedId(target.id);
      }
    } finally {
      setPresetDeleting(false);
      setPendingDeletePreset(null);
    }
  };

  const startFromPreset = (presetId) => {
    if (wizardDirty) {
      setPendingPresetId(presetId);
      return;
    }
    void loadPresetById(presetId);
  };

  /* PW-1459 §5.9 — 이전 사이클에서 시작. 덮어쓰기 확인은 프리셋과 같은 창을 쓴다(키에 `cycle:` 를 붙여 가른다). */
  const [pastCycleLoadFailed, setPastCycleLoadFailed] = useState(null);
  const loadPastCycleById = async (cycleId) => {
    if (!cycleId || !onLoadPastCycle) return;
    setPastCycleLoadFailed(null);
    try {
      const settings = await onLoadPastCycle(cycleId);
      applyPreset(settings);
      // 이름은 「{원래 이름} (복사)」로 — 같은 이름 사이클이 둘이면 목록에서 가를 수 없다.
      if (settings?.sourceCycleName) {
        setName(fill(L.copiedCycleName, { name: displayText('evalCycleName', settings.sourceCycleName) }));
      }
      setPresetDialogOpen(false);
      setPendingPresetId(null);
    } catch {
      setPendingPresetId(null);
      setPastCycleLoadFailed(cycleId);
    }
  };
  const startFromPastCycle = (cycleId) => {
    if (wizardDirty) {
      setPendingPresetId(`cycle:${cycleId}`);
      return;
    }
    void loadPastCycleById(cycleId);
  };
  /* ── PW-1841 «AI 로 초안 만들기» ─────────────────────────────────────────────────
     목적·회사 설명을 받아 1단계 리뷰 종류·하향 차수와 2단계 리뷰 종류별 항목·등급을 채운다. 3단계 일정과
     4단계 대상자는 건드리지 않는다(커트 2026-10-17, PW-1859). 채운 단계는 «확인 전» — 그 단계에서
     앞으로 넘어가면 지운다(`goStep`). 넘길 때 초안이 저장되므로 «확인 전» 은 초안에 싣지 않는다. */
  const [aiSetupOpen, setAiSetupOpen] = useState(false);
  const [aiSetupPurpose, setAiSetupPurpose] = useState('growth');
  const [aiSetupNote, setAiSetupNote] = useState('');
  const [aiSetupBusy, setAiSetupBusy] = useState(false);
  const [aiSetupError, setAiSetupError] = useState(false);
  const [aiSetupNotice, setAiSetupNotice] = useState(null);
  const [aiSetupCtx, setAiSetupCtx] = useState({ status: 'idle' });
  const [aiSetupConfirmOpen, setAiSetupConfirmOpen] = useState(false);
  /** 이 마법사에 초안을 한 번이라도 넣었나 — 넣은 뒤에는 이름이 비어 있어도 다시 만들 때 묻는다. */
  const [aiSetupApplied, setAiSetupApplied] = useState(false);
  const [aiUnconfirmedSteps, setAiUnconfirmedSteps] = useState([]);
  const [setupGeneration, setSetupGeneration] = useState(null);
  useAiDraftLifecycle('eval_cycle_setup', setupGeneration ? [0, 1].map((key) => ({
    key: String(key), original: null,
    // Moving the editor swaps the shared buffer; compare every logical slot instead.
    text: JSON.stringify(key === 0 ? { reviewTypes, leaderRounds } : reviewTypes.flatMap((type) =>
      Array.from({ length: type === 'leader' ? roundsInUse : 1 }, (_, index) => {
        const round = index + 1;
        const slotKey = type === 'leader' ? leaderPhaseId(round) : type;
        const buffer = type === tplType && (type !== 'leader' || round === tplRound)
          ? captureTplBuffer()
          : parkedBufferOf(slotKey) ?? (type === 'leader' ? confirmedRoundBuffer(round) : null) ?? presetBufferFor(type);
        return { type, round, questions: normalizeQuestions(buffer.questions), grades: buffer.grades ?? DEFAULT_GRADES };
      }))),
    revision: setupGeneration, confirmed: !aiUnconfirmedSteps.includes(key),
  })) : []);
  const aiSetupCtxSeq = useRef(0);

  const openAiSetup = () => {
    setAiSetupError(false);
    setAiSetupNotice(null);
    setAiSetupOpen(true);
    if (!onAiSetupContext) return;
    const seq = ++aiSetupCtxSeq.current;
    setAiSetupCtx({ status: 'loading' });
    Promise.resolve()
      .then(() => onAiSetupContext())
      .then(
        (c) => {
          if (seq !== aiSetupCtxSeq.current) return;
          setAiSetupCtx({
            status: 'ready',
            industryLabel: c?.industryLabel ?? null,
            headcount: Number(c?.headcount) || 0,
          });
        },
        () => {
          if (seq === aiSetupCtxSeq.current) setAiSetupCtx({ status: 'error' });
        },
      );
  };

  /** 초안 → 마법사. 확정 매핑은 비운다 — AI 항목은 새 내용이라 예전 확정과 이어지지 않는다. */
  const applyAiSetupDraft = (draft) => {
    const types = TEMPLATE_TYPES.map((t) => t.id).filter((id) => draft?.reviewTypes?.includes(id));
    if (types.length === 0) return false;
    const bufferOf = (type) => {
      const tpl = (draft.templates || []).find((x) => x.reviewType === type);
      return {
        ...emptyRoundBuffer(),
        name: tpl?.name ?? '',
        questions: tpl?.items ?? [],
        grades: tpl?.grades?.length ? tpl.grades : DEFAULT_GRADES,
        aiDrafted: true,
      };
    };
    const rounds = types.includes('leader') ? clampLeaderRounds(draft.leaderRounds) : 1;
    // 줄어드는 차수의 일정·리마인더·배정을 버리는 규칙은 차수 바꾸기와 같다.
    applyLeaderRounds(rounds);
    setReviewTypes(types);
    if (!types.includes('peer')) setPeerAssignModes([]);
    setPhaseTemplateMap({});
    setConfirmSnapshot({});
    setGradesSharedTo(null);
    const parked = {};
    for (const t of types.slice(1)) parked[t] = { ...bufferOf(t), confirmedId: '' };
    setTplTypeBuffers(parked);
    // 하향 2차 이후는 1차와 같은 내용으로 연다 — 오픈은 차수끼리 등급 체계가 같아야 한다(§5.13.5).
    const leaderBuf = bufferOf('leader');
    const roundBufs = {};
    const started = [1];
    for (let k = 2; k <= rounds; k += 1) {
      roundBufs[k] = { ...leaderBuf };
      started.push(k);
    }
    setTplRoundBuffers(roundBufs);
    setTplRoundStarted(started);
    setTplRound(1);
    setTplType(types[0]);
    applyTplBuffer(bufferOf(types[0]));
    return true;
  };

  const runAiSetup = async () => {
    if (!onAiSetupDraft || aiSetupBusy) return;
    setAiSetupConfirmOpen(false);
    setAiSetupError(false);
    setAiSetupNotice(null);
    setAiSetupBusy(true);
    try {
      const res = await onAiSetupDraft({
        purpose: aiSetupPurpose,
        companyNote: aiSetupNote,
        leaderRoundsMax: leaderMax,
      });
      if (res?.notice) {
        setAiSetupNotice(res.notice);
      } else if (res && applyAiSetupDraft(res)) {
        setSetupGeneration({});
        setAiSetupApplied(true);
        setAiUnconfirmedSteps([0, 1]);
        setAiSetupOpen(false);
      } else {
        setAiSetupError(true);
      }
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(e)) setAiSetupError(true);
    } finally {
      setAiSetupBusy(false);
    }
  };
  /**
   * 이미 넣은 값이 있으면 묻는 창을 열기 전에 덮어쓰기부터 묻는다(이전 설정 불러오기와 같은 판정 + 넣은 초안).
   * [pivit-work PW-3076 · hr §5.9-A «누르면»·«덮어쓰기 확인»] 순서는 확인 창 → [덮어쓰고 만들기] → 묻는 창.
   */
  const requestAiSetup = () => {
    if (wizardDirty || aiSetupApplied) {
      setAiSetupConfirmOpen(true);
      return;
    }
    openAiSetup();
  };
  const aiUnconfirmedBadge = (s, testId) =>
    aiUnconfirmedSteps.includes(s) ? (
      <StatusBadge className="evc-mode-badge is-warn" data-testid={testId}>
        {L.aiSetupUnconfirmed}
      </StatusBadge>
    ) : null;

  const loadPendingSource = (key) =>
    String(key).startsWith('cycle:')
      ? loadPastCycleById(String(key).slice('cycle:'.length))
      : loadPresetById(key);

  /**
   * 위자드 본체. 창으로 뜰 때와 «화면 안 한 칸» 으로 뜰 때가 이 노드를 함께 쓴다
   * (PW-534 ㉮) — 입력을 두 벌로 만들면 규칙이 두 곳에 생긴다.
   */
  // 제목 — 여러 단계로 띄울 때만 쓴다. 단일 단계에는 제목 줄이 없다: 화면 머리가 이미
  // 「{사이클명} · 사이클 관리」를 말하고 있고, 그 아래 또 제목을 두면 층이 하나 더 있는 것으로 읽힌다.
  const wizardTitle = isManage
              ? fill(L.manageTitle, { name: displayText('evalCycleName', cycle.name) ?? '' })
              : isDraftResume
                ? fill(L.draftResumeTitle, { name: displayText('evalCycleName', name) || L.draftUntitled })
      : L.createTitle;
  /* PW-2683 — 이어서 작성 제목(«{name} · 이어서 작성»)은 이름 뒤 «이어서 작성» 을 초록 딱지로 뗀다.
     문구는 그대로 쓰고, 틀이 «{{name}} · 꼬리» 모양이 아니면 종전처럼 한 줄 글로 둔다. */
  const wizardTitleTag = (() => {
    if (isManage || !isDraftResume) return null;
    const [pre, post] = String(L.draftResumeTitle ?? '').split('{{name}}');
    if (post === undefined || pre.trim()) return null;
    const tag = post.replace(/^\s*·\s*/, '').trim();
    if (!tag) return null;
    return { name: displayText('evalCycleName', name) || L.draftUntitled, tag };
  })();

  /**
   * 1단계 «평가 종류 선택» — 화면 모양(`isPage`). 원본 cycle-wizard-step1.html `.s1-types`:
   * 한 종류 = 체크 한 줄(이름 + 설명), 그 종류가 여는 설정(동료 지정 방식 · 하향 차수)은 그 줄 아래 묶음 상자.
   * 값·판정은 창 모양과 같은 상태를 쓴다 — 모양만 다르다.
   */
  const S1_TYPE_PHASE = { self: 'phaseSelf', peer: 'phasePeer', upward: 'phaseUpward', leader: 'phaseLeader' };
  const S1_TYPE_DESC = {
    self: L.reviewTypeDescSelf,
    peer: L.reviewTypeDescPeer,
    upward: L.reviewTypeDescUpward,
    leader: L.reviewTypeDescLeader,
  };
  const S1_MODE_DESC = {
    ai_recommend: L.modeAiRecommendDesc,
    self_select: L.modeSelfSelectDesc,
    leader_assign: L.modeLeaderAssignDesc,
    hr_assign: L.modeHrAssignDesc,
  };
  /* 6단계 화면 모양 «확인 목록» 줄들 — 원본 cycle-wizard-step6.html. 줄 값에 이동 함수를 싣거나 렌더 안 즉시 실행
     함수로 그리면 ref 를 읽는 이동 함수가 렌더 중에 불리는 것으로 잡혀(react-hooks/refs) 값만 두고 버튼에서 고른다. */
  // 3단계 표에서 고른 단계 — 아직 안 골랐거나 고른 단계가 목록에서 빠지면 첫 사용 단계.
  const s3SelId =
    (schedSel && displayPhases.some((p) => p.id === schedSel) && schedSel) ||
    displayPhases.find((p) => !disabledPhases.has(p.id))?.id ||
    displayPhases[0]?.id;
  const s6MissingTpl = confirmRows.filter((row) => !row.confirmed);
  const s6Checks = [
    {
      key: 'tpl',
      title: L.s6CheckTemplates,
      bad: s6MissingTpl.length > 0,
      note: s6MissingTpl.length > 0 ? `${s6MissingTpl.map((row) => row.shortLabel).join('·')} ${L.tplConfirmSummaryMissing}` : null,
      goLabel: L.tplConfirmSummaryGo,
    },
    leaderSectionOn && {
      key: 'leader',
      title: L.s6CheckLeader,
      bad: !leaderConfirmed,
      note: !leaderConfirmed ? L.leaderOpenBlockUnconfirmed : null,
      goLabel: L.leaderAsgGoConfirm,
    },
    calibrationOn && { key: 'committee', title: L.wizardStepCommittee, bad: false },
  ].filter(Boolean);
  const s6Blocked = s6Checks.some((c) => c.bad) || openBlockedByGrades;

  const s1TypesPage = isPage && step === 0 && (
    <>
      <div className="evc-s1-head">
        <h3 className="evc-wiz-card-title">
          {L.basicCardReview}
          {aiUnconfirmedBadge(0, 'evc-wiz-ai-unconfirmed-0')}
        </h3>
        <span className="evc-s1-meta">{L.reviewTypesMeta}</span>
      </div>
      <p className="evc-s1-line">
        {L.reviewTypesScopeNote}
      </p>
      {reviewTypes.length === 0 && (
        <p className="evc-wiz-warn" data-testid="evc-wiz-alltype-off">{L.allTypesOffWarn}</p>
      )}
      <ul className="evc-s1-types">
        {['self', 'peer', 'upward', 'leader'].map((t) => {
          const on = reviewTypes.includes(t);
          return (
            <li key={t} className="evc-s1-type">
              <Checkbox
                className="dp-check evc-s1-type-head"
                inputClassName="dp-check-input"
                checked={on}
                onChange={() => toggleType(t)}
                data-testid={`evc-wiz-type-${t}`}
                label={
                  <>
                    <span className="evc-s1-type-name">{L[S1_TYPE_PHASE[t]] ?? L[REVIEW_TYPE_KEYS[t]]}</span>
                    <span className="evc-s1-type-desc">{S1_TYPE_DESC[t]}</span>
                  </>
                }
              />
              {t === 'peer' && on && (
                <div className="evc-s1-sub">
                  <p className="evc-s1-sub-title">
                    <strong>{L.peerAssignModeLabel}</strong>
                    <span className="evc-s1-line">{L.peerAssignModeMeta}</span>
                  </p>
                  <div className="evc-s1-set">
                    {PEER_MODES.map((m) => (
                      <Checkbox
                        key={m.key}
                        className="dp-check evc-s1-set-row"
                        inputClassName="dp-check-input"
                        checked={peerAssignModes.includes(m.key)}
                        onChange={() => togglePeerMode(m.key)}
                        data-testid={`evc-wiz-mode-${m.key}`}
                        label={
                          <span className="evc-s1-two">
                            <span className="evc-s1-two-name">
                              {L[m.label]}
                              {m.badge && <span className="evc-s1-badge">{L[m.badge]}</span>}
                            </span>
                            <span className="evc-s1-two-desc">{S1_MODE_DESC[m.key]}</span>
                          </span>
                        }
                      />
                    ))}
                  </div>
                  {showPeerFallback && (
                    <>
                      <div className="evc-s1-field-row" data-testid="evc-wiz-peer-fallback">
                        <span className="evc-s1-field-label">{L.peerFallbackLabel}</span>
                        <SegmentedControl
                          ariaLabel={L.peerFallbackLabel}
                          value={peerFallback}
                          onChange={setPeerFallback}
                          items={[
                            { value: 'manual', label: L.peerFallbackManual, testId: 'evc-wiz-peer-fallback-manual' },
                            { value: 'org_chart', label: L.peerFallbackOrgChart, testId: 'evc-wiz-peer-fallback-org_chart' },
                          ]}
                        />
                      </div>
                      <p className="evc-s1-line">
                        {peerFallback === 'org_chart' ? L.peerFallbackOrgChartHint : L.peerFallbackManualHint}
                      </p>
                      {/* 원본 «AI 추천만 고르면 빈 사람은 오픈 뒤 리더가 직접» 경고 상자 — 다른 지정 방식을 함께 고르면 사라진다. */}
                      {peerFallback !== 'org_chart' && peerAssignModes.length === 1 && (
                        <div className="evc-s1-notice" role="status">
                          <AlertIcon size={20} />
                          <p>
                            {L.peerAiOnlyWarn}
                          </p>
                        </div>
                      )}
                    </>
                  )}
                  {!openedManage && L.peerSmallTeamNote && (
                    <p className="evc-s1-line" data-testid="evc-wiz-peer-small-team">{L.peerSmallTeamNote}</p>
                  )}
                  {L.peerVisibilityMovedNote && (
                    <div className="evc-s1-moved">
                      <p className="evc-s1-moved-title">{L.peerVisibilityMovedTitle}</p>
                      <p className="evc-s1-line">{L.peerVisibilityMovedNote}</p>
                    </div>
                  )}
                </div>
              )}
              {t === 'leader' && on && (
                <div className="evc-s1-sub" data-testid="evc-wiz-leader-rounds">
                  <div className="evc-s1-field-row">
                    <span className="evc-s1-field-label">
                      {L.leaderRoundsLabel}
                      {leaderRoundsMaxStatus === 'ready' && (
                        <EvalHintTip
                          text={`${leaderMax > 1 ? fill(L.leaderRoundsHintMax, { max: leaderMax }) : L.leaderRoundsHintSingle} ${L.leaderRoundsHintSequential}`}
                          testId="evc-wiz-leader-rounds-hint"
                        />
                      )}
                    </span>
                    {leaderRoundsMaxStatus === 'loading' ? (
                      <span className="evc-s1-line" data-testid="evc-wiz-leader-rounds-loading">{L.leaderRoundsLoading}</span>
                    ) : (
                      <SegmentedControl
                        ariaLabel={L.leaderRoundsLabel}
                        value={leaderRounds}
                        onChange={requestLeaderRounds}
                        items={Array.from({ length: leaderRoundChoices }, (_, i) => ({
                          value: i + 1,
                          label: i === 0 ? L.leaderRoundsOne : fill(L.leaderRoundsUpTo, { n: i + 1 }),
                          testId: `evc-wiz-leader-rounds-${i + 1}`,
                        }))}
                      />
                    )}
                  </div>
                  {leaderRoundsMaxStatus === 'ready' && leaderMax <= 1 && (
                    <p className="evc-s1-line" data-testid="evc-wiz-leader-rounds-single">{L.leaderRoundsHintSingle}</p>
                  )}
                  {leaderRoundsMaxStatus === 'error' && (
                    <p className="evc-wiz-warn" role="alert" data-testid="evc-wiz-leader-rounds-error">
                      {L.leaderRoundsLoadError}
                      {onReloadLeaderRoundsMax && (
                        <>
                          {' '}
                          <button type="button" className="evc-link-btn" onClick={() => onReloadLeaderRoundsMax()} data-testid="evc-wiz-leader-rounds-retry">
                            {L.leaderRoundsRetry}
                          </button>
                        </>
                      )}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </>
  );

  const wizardContent = (
    <>
        {/* PW-440 — 이어쓰기로 열렸다는 사실과 «언제·누가» 저장했는지를 먼저 알린다.
            이게 없으면 값이 채워진 채 열린 화면이 「내가 만들다 만 것」인지
            「누가 만들어 둔 것」인지 구분되지 않는다. */}
        {!isSingleStep && isDraftResume && (
          <div className="evc-wiz-draft-banner" data-testid="evc-wiz-draft-banner">
            <InfoIcon size={14} />
            <span>
              {fill(L.draftResumeBanner, {
                // PW-2646 — 여섯 단계 모두에 늘 보이는 줄이라 짧게: «초안 · 11월 8일 22:56 저장 · 박우진».
                stamp: stampMonthDayTime(draftSavedAtProp),
              })}
              {draftSavedByName
                ? ` · ${fill(L.draftSavedBy, { name: draftSavedByName })}`
                : ''}
            </span>
          </div>
        )}

        {!isSingleStep && isDraftResume && draftMigrated && (
          <div className="evc-wiz-draft-banner" data-testid="evc-wiz-draft-migrated">
            <InfoIcon size={14} />
            <span>{L.draftMigratedBanner}</span>
          </div>
        )}
        {/* PW-1459 §5.1-A-6 — 연달아 실패하면 푸터 한 줄로는 놓친다. 성공할 때까지 남는다. */}
        {!isSingleStep && draftEnabled && draftFailStreak >= 3 && (
          <div
            className="evc-wiz-draft-banner is-error"
            role="alert"
            data-testid="evc-wiz-draft-failing"
          >
            <AlertIcon size={14} />
            <span>{L.draftFailingBanner}</span>
          </div>
        )}

        {/* 갈 곳이 한 곳뿐이면 단계 표는 «누를 수 없는 표» 가 된다. */}
        {!isSingleStep && (
          <StepBar
            steps={steps}
            current={step}
            labels={L}
            onJump={(i) => goStep(i, { exact: true })}
            isSkipped={isSkipped}
            isComplete={isStepComplete}
          />
        )}

        <div className="evc-wiz-body" ref={wizBodyRef} data-testid="evc-wiz-body">
          {step === 0 && (
            <div className="evc-wiz-panel is-form">
              {/* TC-028 저장된 설정 프리셋 불러오기 — 관리 모드에서는 숨긴다
                  (이미 값이 들어 있는 사이클을 프리셋으로 덮어쓰는 건 수정이 아니다). */}
              {/* PW-1459 §5.9 — 이전 사이클·저장한 설정이 하나도 없어도 자리는 둔다. 열면
                  「이전 사이클이 없습니다. 새로 작성하세요.」가 뜬다. */}
              {!isPage && !isManage && (onLoadPreset || onLoadPastCycle || onAiSetupDraft) && (
                /* PW-2104 — 회색 상자와 «이전 사이클 0개 · 저장된 설정 0개» 문장을 걷고 오른쪽 위 버튼만 둔다.
                   불러올 것이 없어도 버튼은 남긴다(정책 §5.9 — 열면 «이전 사이클이 없습니다»). */
                <div className="evc-wiz-preset-load evc-wiz-start-actions" data-testid="evc-wiz-preset-load">
                  <div className="evc-preset-cta">
                    <div className="evc-preset-item-actions">
                      {/* PW-2646 — 회색 버튼은 디자이너 것이 아니었다. 디자이너 1on1 «AI 생성» 버튼을 그대로 쓴다
                          (버튼이 «AI» 를 그리므로 문구는 동작 낱말만). */}
                      {onAiSetupDraft && (
                        <MemberAiButton
                          label={aiSetupApplied ? L.aiSetupRegenerate : L.aiSetupOpen}
                          onClick={requestAiSetup}
                          testId="evc-wiz-ai-setup-open"
                        />
                      )}
                      {(onLoadPreset || onLoadPastCycle) && (
                        <button
                          type="button"
                          className="evc-btn is-ghost"
                          onClick={() => setPresetDialogOpen(true)}
                          data-testid="evc-wiz-preset-open"
                        >
                          {L.presetLoadOpen}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}
              {/* PW-2683 — 칸을 «이름과 대상 기간»·«리뷰 구성» 흰 카드 둘로 묶는다(시안 admin_wizard-1). */}
              <section className="evc-wiz-card" data-testid="evc-wiz-card-period">
              {L.basicCardPeriod && <h3 className="evc-wiz-card-title">{L.basicCardPeriod}</h3>}
              <div className="evc-wiz-field">
              <label className="evc-field-label" htmlFor="evc-wiz-name">
                {req(L.cycleName)}
              </label>
              <TextInput
                id="evc-wiz-name"
                className="evc-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={L.cycleNamePlaceholder}
                autoFocus
                invalid={nameTaken}
                aria-describedby={nameTaken ? 'evc-wiz-name-taken' : undefined}
                data-testid="evc-wiz-name"
              />
              {/* PW-1845 · 정책 §12 — 같은 이름이면 그 자리에서 말하고 「다음」을 막는다(날짜 오류와 같은 줄 모양). */}
              {nameTaken && (
                <p id="evc-wiz-name-taken" className="evc-wiz-warn" role="alert" data-testid="evc-wiz-name-taken">
                  {L.cycleNameTaken}
                </p>
              )}
              </div>
              {/* [PW-2135 J-2a] 기본값을 비워 둔 이유. 두 칸 중 하나라도 채우면(직접·불러오기) 할 말이 없어진다. */}
              {periodDefault.heldBack && !startDate && !endDate && L.periodDefaultHeldBack && (
                <p className="evc-field-note" data-testid="evc-wiz-period-held-back">
                  {fill(L.periodDefaultHeldBack, {
                    name: displayText('evalCycleName', periodDefault.heldBack.name),
                    date: monthDayText(periodDefault.heldBack.end),
                  })}
                </p>
              )}
              {/* [PW-536] 1단계의 두 칸은 «무엇을 평가하는가» 다. 단계 일정 칸과 라벨을
                  나눠 둔다 — 같은 `startDate` 를 쓰면 3단계 일정 칸의 이름표까지
                  「평가 대상 기간」이 된다. */}
              <div className="evc-field-grid">
                <div>
                  <label className="evc-field-label" htmlFor={`${periodFieldId}-start`}>
                    {req(L.periodStartDate ?? L.startDate)}
                    {/* [PW-1591 J-1 · 정책 §5.1-B] 이 기간이 무엇을 자르는지 — 늘 보이던 회색 줄을 ⓘ 로 옮겼다 (PW-2646).
                        화면 모양은 원본처럼 기간 칸 아래 회색 줄로 적는다. */}
                    {!isPage && <EvalHintTip text={L.periodUsageNote} testId="evc-wiz-period-usage" />}
                  </label>
                  <DateField
                    id={`${periodFieldId}-start`}
                    value={dateShown('start')}
                    onType={typeDate('start')}
                    onOpen={openPicker('start')}
                    onClose={() => setPicker(null)}
                    isOpen={picker?.field === 'start'}
                    invalid={dateFieldInvalid('start')}
                    describedBy={dateErrorId}
                    ariaLabel={L.periodStartDate ?? L.startDate}
                    testId="evc-wiz-start"
                    icon
                  />
                </div>
                <div>
                  <label className="evc-field-label" htmlFor={`${periodFieldId}-end`}>
                    {req(L.periodEndDate ?? L.endDate)}
                  </label>
                  <DateField
                    id={`${periodFieldId}-end`}
                    value={dateShown('end')}
                    onType={typeDate('end')}
                    onOpen={openPicker('end')}
                    onClose={() => setPicker(null)}
                    isOpen={picker?.field === 'end'}
                    invalid={dateFieldInvalid('end')}
                    describedBy={dateErrorId}
                    ariaLabel={L.periodEndDate ?? L.endDate}
                    testId="evc-wiz-end"
                    icon
                  />
                  {/* [PW-536 · 정책 §5.2.1-A] 이 기간은 «무엇을 평가하는가» 다.
                      «언제 진행하는가» 는 3단계 「일정 시작일」이 정한다 — 두 축이
                      다르다는 것을 값을 넣는 그 자리에서 알린다. */}
                  {!isPage && L.periodScheduleHint && (
                    <p className="evc-field-note" data-testid="evc-wiz-period-hint">
                      {L.periodScheduleHint}
                    </p>
                  )}
                </div>
              </div>
              {/* 화면 모양 — 원본 `.s1-line` 두 줄(기간 칸 아래 전폭). */}
              {isPage && (
                <div className="evc-s1-lines">
                  {L.periodScheduleHint && (
                    <p className="evc-s1-line" data-testid="evc-wiz-period-hint">{L.periodScheduleHint}</p>
                  )}
                  {L.periodUsageNote && (
                    <p className="evc-s1-line" data-testid="evc-wiz-period-usage">{L.periodUsageNote}</p>
                  )}
                </div>
              )}
              {/* [PW-2135 J-2b · 정책 §5.1-B] 미래 기간은 막지 않고 알린다 — 값에 따라 한 줄만. */}
              {periodFutureNote && (
                <p className="evx-notice is-warn" role="status" data-testid="evc-wiz-period-future">
                  {periodFutureNote}
                </p>
              )}
              {/* PW-528 ① — 왜 다음으로 못 가는지를 그 자리에서 말한다. 종전에는
                  「다음」이 그냥 살아 있어서 거꾸로 된 기간이 그대로 저장됐다. */}
              {(dateFormatBad('start') || dateFormatBad('end') || dateOrderBad) && (
                <p id={dateErrorId} className="evc-wiz-warn" role="alert" data-testid="evc-wiz-date-error">
                  {dateOrderBad ? L.dateOrderError : L.dateFormatError}
                </p>
              )}
              {picker && (
                <DatePicker
                  /* PW-788 「오늘」은 달만 넘기지 않고 오늘을 고른다 — 타임라인 일정 달력과
                     같은 동작. 고를 수 없는 날(시작일보다 앞선 종료일)이면 달만 넘긴다. */
                  todaySelects
                  anchorRect={picker.rect}
                  anchorEl={picker.el}
                  key={monthKey(picker.field === 'start' ? startDate : endDate)}
                  selectedDate={isoToDate(picker.field === 'start' ? startDate : endDate)}
                  labels={pickerLabels}
                  /* PW-528 ② 종료일은 시작일 이전으로 못 간다. 시작일에는 하한이 없다 —
                     지난 기간을 평가하는 사이클을 막으면 안 된다. */
                  minDate={
                    picker.field === 'end' && isIsoDate(startDate)
                      ? isoToDate(startDate)
                      : undefined
                  }
                  /* 값이 비어 있으면 오늘이 아니라 «시작일이 있는 달»에서 연다. */
                  initialMonth={
                    picker.field === 'end' && !endDate && isIsoDate(startDate)
                      ? isoToDate(startDate)
                      : undefined
                  }
                  onSelect={(d) => {
                    pickDateValue(picker.field, dateToIso(d));
                    setPicker(null);
                  }}
                  onClose={() => setPicker(null)}
                  onBlur={closeOnFocusOut(() => setPicker(null), picker?.el)}
                />
              )}

              {/* 화면 모양 — 원본 `.group` 두 줄: «이전 설정에서 시작하기 · 불러오기» / «AI 로 평가 초안 만들기 · 초안 만들기». */}
              {isPage && !isManage && (onLoadPreset || onLoadPastCycle || onAiSetupDraft) && (
                <div className="evc-s1-group" data-testid="evc-wiz-preset-load">
                  {(onLoadPreset || onLoadPastCycle) && (
                    <button
                      type="button"
                      className="evc-s1-group-row is-link"
                      onClick={() => setPresetDialogOpen(true)}
                      data-testid="evc-wiz-preset-open"
                    >
                      <span className="evc-s1-two">
                        <span className="evc-s1-two-name">{L.presetLoadOpen}</span>
                        <span className="evc-s1-two-desc">
                          {L.presetLoadDesc}
                        </span>
                      </span>
                      <span className="evc-s1-go">{L.presetLoadGo}</span>
                    </button>
                  )}
                  {onAiSetupDraft && (
                    <div className="evc-s1-group-row">
                      <span className="evc-s1-two">
                        <span className="evc-s1-two-name">{L.aiSetupRowTitle}</span>
                        <span className="evc-s1-two-desc">
                          {L.aiSetupRowDesc}
                        </span>
                      </span>
                      <button type="button" className="evc-btn is-ghost is-sm evcb-btn" onClick={requestAiSetup} data-testid="evc-wiz-ai-setup-open">
                        {aiSetupApplied ? L.aiSetupRowRedo : L.aiSetupRowGo}
                      </button>
                    </div>
                  )}
                </div>
              )}

              </section>

              <section className={`evc-wiz-card${isPage ? ' is-s1-types' : ''}`} data-testid="evc-wiz-card-review">
              {isPage ? s1TypesPage : (<>
              {L.basicCardReview && <h3 className="evc-wiz-card-title">{L.basicCardReview}</h3>}
              <div className="evc-wiz-field is-types">
              <span className="evc-field-label">
                {L.reviewTypes}
                {aiUnconfirmedBadge(0, 'evc-wiz-ai-unconfirmed-0')}
              </span>
              {/* PW-1887 — 여럿 고르는 칸이라 공용 체크박스. 하나만 고르는 칸(하향 차수)은 세그먼트 버튼이다. */}
              {/* PW-2683 — 네모는 그대로 체크박스(여럿 고름)이고, 겉모양만 고르면 연초록이 되는 8px 칩이다. */}
              <div className="evc-check-row evc-wiz-type-picks">
                {['self', 'peer', 'upward', 'leader'].map((t) => (
                  <Checkbox
                    key={t}
                    className={`evc-wiz-type-pick${reviewTypes.includes(t) ? ' is-on' : ''}`}
                    inputClassName="evc-wiz-type-pick-input"
                    checked={reviewTypes.includes(t)}
                    onChange={() => toggleType(t)}
                    data-testid={`evc-wiz-type-${t}`}
                    label={
                      <>
                        <span className="evc-wiz-type-pick-check" aria-hidden="true">
                          <CheckGlyph size={14} />
                        </span>
                        {L[REVIEW_TYPE_KEYS[t]]}
                      </>
                    }
                  />
                ))}
              </div>
              {reviewTypes.length === 0 && (
                <p
                  className="evc-wiz-warn"
                  data-testid="evc-wiz-alltype-off"
                >
                  {L.allTypesOffWarn}
                </p>
              )}

              </div>

              {/* [PW-1594 · 정책 §5.13.1] 하향 차수 — 하향 리뷰를 골랐을 때만. 평가 종류 바로 아래,
                  동료 리뷰어 지정 방식보다 위. 기본 1차(D-1). 최댓값 M 을 계산하는 동안·못 읽었을 때도
                  다음 단계로 가는 것은 막지 않는다. */}
              {hasLeader && (
                <div className="evc-wiz-rounds" data-testid="evc-wiz-leader-rounds">
                  <span className="evc-field-label">
                    {L.leaderRoundsLabel}
                    {/* 최대 차수 · 2차 평가자가 쓰는 때 — 늘 보이던 회색 두 문장을 ⓘ 로 옮겼다 (PW-2646). */}
                    {/* 1차 하나뿐인 회사는 버튼이 하나인 이유를 화면이 말하지 못해 버튼 옆에 늘 보인다(아래) — 기획 답 11-09 §5.13.1. */}
                    {leaderRoundsMaxStatus === 'ready' && leaderMax > 1 && (
                      <EvalHintTip
                        text={`${fill(L.leaderRoundsHintMax, { max: leaderMax })} ${L.leaderRoundsHintSequential}`}
                        testId="evc-wiz-leader-rounds-hint"
                      />
                    )}
                  </span>
                  {leaderRoundsMaxStatus === 'loading' ? (
                    <span className="evc-field-note" data-testid="evc-wiz-leader-rounds-loading">
                      {L.leaderRoundsLoading}
                    </span>
                  ) : (
                    <div className="evc-wiz-rounds-row">
                    <SegmentedControl
                      ariaLabel={L.leaderRoundsLabel}
                      value={leaderRounds}
                      onChange={requestLeaderRounds}
                      items={Array.from({ length: leaderRoundChoices }, (_, i) => ({
                        value: i + 1,
                        label: i === 0 ? L.leaderRoundsOne : fill(L.leaderRoundsUpTo, { n: i + 1 }),
                        testId: `evc-wiz-leader-rounds-${i + 1}`,
                      }))}
                    />
                    {leaderRoundsMaxStatus === 'ready' && leaderMax <= 1 && (
                      <span className="evc-field-note" data-testid="evc-wiz-leader-rounds-single">
                        {L.leaderRoundsHintSingle}
                      </span>
                    )}
                    </div>
                  )}
                  {leaderRoundsMaxStatus === 'error' ? (
                    <p className="evc-wiz-warn" role="alert" data-testid="evc-wiz-leader-rounds-error">
                      {L.leaderRoundsLoadError}
                      {onReloadLeaderRoundsMax && (
                        <>
                          {' '}
                          <button
                            type="button"
                            className="evc-link-btn"
                            onClick={() => onReloadLeaderRoundsMax()}
                            data-testid="evc-wiz-leader-rounds-retry"
                          >
                            {L.leaderRoundsRetry}
                          </button>
                        </>
                      )}
                    </p>
                  ) : null}
                </div>
              )}

              {hasPeer && (
                <>
                  <div className="evc-wiz-field">
                  <span className="evc-field-label">
                    {L.peerAssignModeLabel}
                    {/* PW-433 C안 — 결과 공개 스위치가 2단계 항목으로 옮겨 갔다는 안내. 늘 보이던 회색 줄을 ⓘ 로 (PW-2646). */}
                    <EvalHintTip text={L.peerVisibilityMovedNote} testId="evc-wiz-peer-visibility-moved" />
                  </span>
                  <div className="evc-mode-list">
                    {PEER_MODES.map((m) => (
                      <button
                        type="button"
                        key={m.key}
                        className={`evc-mode-item${peerAssignModes.includes(m.key) ? ' is-on' : ''}`}
                        onClick={() => togglePeerMode(m.key)}
                        data-testid={`evc-wiz-mode-${m.key}`}
                      >
                        <span
                          className={`evc-member-check${peerAssignModes.includes(m.key) ? ' is-on' : ''}`}
                          data-testid={`evc-wiz-mode-check-${m.key}`}
                        />
                        <span className="evc-mode-name">{L[m.label]}</span>
                        {m.badge && (
                          <StatusBadge className={`evc-mode-badge${m.badge === 'exceptionBadge' ? ' is-warn' : ''}`}>
                            {L[m.badge]}
                          </StatusBadge>
                        )}
                      </button>
                    ))}
                  </div>
                  </div>
                  {/* [PW-1946 · HR 정책 §5.1-D] 협업 기록이 적을 때 — AI 추천을 체크했을 때만, 지정 방식 바로 아래.
                      바로 위 «하향 차수»와 같은 모양(이름 줄 + SegmentedControl + 설명 줄). 막지 않는다. */}
                  {showPeerFallback && (
                    <div className="evc-wiz-rounds" data-testid="evc-wiz-peer-fallback">
                      <span className="evc-field-label">
                        {L.peerFallbackLabel}
                        {/* PW-2646 — 고른 방식의 설명과 [PW-1591 J-5] «AI 추천 하나뿐» 안내가 거의 같은 말이라
                            ⓘ 하나로 합쳤다. AI 추천 하나뿐이고 직접 지명이면 J-5 문장이 설명까지 품는다.
                            [PW-1946 L-6] 조직도 기반 추천이면 그 사람에게도 후보가 채워지므로 J-5 는 뺀다. */}
                        <EvalHintTip
                          text={
                            peerFallback === 'org_chart'
                              ? L.peerFallbackOrgChartHint
                              : peerAssignModes.length === 1 &&
                                  peerAssignModes[0] === 'ai_recommend' &&
                                  L.peerAiOnlyNote
                                ? fill(L.peerAiOnlyNote, {
                                    self: L.modeSelfSelect,
                                    leader: L.modeLeaderAssign,
                                  })
                                : L.peerFallbackManualHint
                          }
                          testId="evc-wiz-peer-fallback-hint"
                        />
                      </span>
                      <SegmentedControl
                        ariaLabel={L.peerFallbackLabel}
                        value={peerFallback}
                        onChange={setPeerFallback}
                        items={[
                          { value: 'manual', label: L.peerFallbackManual, testId: 'evc-wiz-peer-fallback-manual' },
                          { value: 'org_chart', label: L.peerFallbackOrgChart, testId: 'evc-wiz-peer-fallback-org_chart' },
                        ]}
                      />
                    </div>
                  )}
                  {/* [PW-1945 · HR 정책 §5.1-C K-2 ①] 팀이 3명 미만인 대상자는 동료 리뷰를 받지 않는다 —
                      대상자를 아직 모르므로 인원 없이 일반 안내만. 막지 않는다. 연 사이클에는 두지 않는다(판정이 끝났다).
                      기획서가 정한 글이라 ⓘ 로 숨기지 않고 회색 한 줄로 남긴다 (PW-2646 — 주황 상자는 주의할 일이 아니라서 뺌). */}
                  {!openedManage && L.peerSmallTeamNote && (
                    <p className="evc-field-note" data-testid="evc-wiz-peer-small-team">
                      {L.peerSmallTeamNote}
                    </p>
                  )}
                </>
              )}
              </>)}
              </section>
            </div>
          )}

          {step === 1 && (
            <div className={`evc-wiz-panel is-tpl-form${tplSideSheet ? ' has-tpl-sheet' : ''}`}>
              {/* PW-434 ③ 편집 컨텍스트 고정 바 — 「스크롤을 내리면 위의 선택된 부분이 안보이다 보니 어떤 항목인지
                  헷갈릴 수 있음」(티켓 원문). 끌 수 없다: 끌 수 있으면 꺼 둔 사람에게 원래 문제가 그대로 돌아온다(§5.10-C).
                  [PW-3755 ② · ✅ David 결정 2026-12-10 «2 A»] 첫 줄 = 노선도(1단계에서 고른 리뷰 종류의 정거장 · 누르면 그 종류로),
                  둘째 줄 = 종전 정보(버전 · 직급별 구분 · 항목 수 · 등급 단계 수 · 불러온 원본). 종전 «지금 편집 중» + 유형 배지는
                  «편집 중» 정거장이 맡고, 종전 «이 사이클에 적용할 템플릿» 세로 목록(PW-441 §5.10-D)은 걷었다 — 확정 상태를 두 곳에
                  두면 한쪽만 갱신된다. 그 목록의 머리 안내 · `라이브러리 열기` 는 저장 버튼 옆으로, 행 셀렉트(직접 선택)는
                  `저장된 템플릿에서 시작` 의 `불러오기` 가 대신한다. 정거장 모양은 위자드 단계 표시(.evc-wiz-step-*)를, 상태 글은
                  걷은 목록의 상태 딱지(.evc-tpl-confirm-state 3종)를 그대로 따른다. */}
              <div className="evc-tpl-ctxbar is-route" data-testid="evc-tpl-ctxbar" ref={tplCtxbarRef}>
                <div className="evc-tpl-route-row">
                  <ol className="evc-tpl-route" aria-label={L.tplRouteLabel} data-testid="evc-tpl-route">
                    {tplStations.map((st, i) => (
                      <li
                        key={st.type}
                        className={`evc-tpl-station is-${st.state}${st.editing ? ' is-current' : ''}`}
                        data-testid={`evc-tpl-station-${st.type}`}
                        data-state={st.state}
                      >
                        {i > 0 && (
                          <span
                            className={`evc-tpl-station-line${tplStations[i - 1].state === 'done' ? ' is-done' : ''}`}
                            aria-hidden="true"
                          />
                        )}
                        {/* 누르면 그 종류로 옮겨 간다 — 편집 버퍼가 종류마다 따로라 저장하지 않은 편집은 그대로 남고
                            경고 창을 띄우지 않는다(§5.10-D 엣지 3). 처음 여는 종류는 기본 구성에서 시작한다. */}
                        <Button
                          className="evc-tpl-station-btn"
                          onClick={() => {
                            if (!st.editing) openTplSlot(st.type);
                          }}
                          // 저장 응답을 기다리는 동안은 옮기지 않는다 — 응답이 옮겨 간 종류의 이름 칸·«저장했습니다»에 내려앉는다.
                          disabled={tplSaving && !st.editing}
                          aria-current={st.editing ? 'step' : undefined}
                          data-testid={`evc-tpl-station-btn-${st.type}`}
                        >
                          <span className="evc-tpl-station-num" aria-hidden="true">
                            {st.state === 'done' ? <CheckGlyph size={12} /> : st.state === 'dirty' ? '!' : i + 1}
                          </span>
                          <span className="evc-tpl-station-text">
                            <span className="evc-tpl-station-name">
                              {st.editing ? fill(L.tplStationEditing, { type: st.label }) : st.label}
                            </span>
                            <span
                              className={`evc-tpl-confirm-state evc-tpl-station-state is-${st.state} is-split`}
                              data-testid={`evc-tpl-station-state-${st.type}`}
                            >
                              {splitStationState(
                                (st.state === 'none'
                                  ? L.tplConfirmStateNone
                                  : st.state === 'dirty'
                                    ? L.tplConfirmStateDirty
                                    : st.name
                                      ? fill(L.tplStationDone, { name: st.name })
                                      : L.tplConfirmStateDone) +
                                  (st.archived ? ` · ${L.tplConfirmArchived}` : ''),
                              )}
                            </span>
                          </span>
                        </Button>
                      </li>
                    ))}
                  </ol>
                  {aiUnconfirmedBadge(1, 'evc-wiz-ai-unconfirmed-1')}
                  {/* [PW-3755 ①] 넓은 화면은 오른쪽 평가지 칸이 늘 보여 여기 버튼이 없다. 좁은 화면만 전체 미리보기 창. */}
                  {!tplSideSheet && (
                    <Button
                      className="evc-btn is-ghost evc-tpl-ctxbar-preview"
                      onClick={() => setTplPreview('all')}
                      data-testid="evc-tpl-ctxbar-preview"
                    >
                      <EyeIcon size={13} /> {L.tplSheetOpen}
                    </Button>
                  )}
                </div>
                <div className="evc-tpl-ctxbar-info">
                  <span className="evc-tpl-ctxbar-version" data-testid="evc-tpl-ctxbar-version">
                    {/* [pivit-work PW-3076 S-6] AI 초안이 채운 평가지는 프리셋과 견주지 않는다 — 고쳐도 «AI 초안». */}
                    {tplAiDrafted
                      ? L.tplVersionAiDraft
                      : L[TEMPLATE_VERSIONS.find((v) => v.id === tplVersion)?.labelKey] || tplVersion}
                    {/* [PW-2076 W1] 불러왔으면 비교 기준은 저장본이라 여기엔 붙이지 않는다 — 📎 칩이 말한다. */}
                    {!tplLoadedFrom && !tplAiDrafted && tplIsCustomized ? ` · ${L.tplCustomized}` : ''}
                    {roleMode === 'by_role' && !hideRoleVersions ? ` · ${L.roleModeByRole}` : ''}
                  </span>
                  <span className="evc-tpl-ctxbar-meta">
                    {/* [PW-602 ④ 불변식 ②] 설명은 세지 않는다. */}
                    {fill(L.templateMeta, {
                      items: questionItems(tplQuestions).length,
                      grades: tplGrades.length,
                    })}
                  </span>
                  {/* 어느 라이브러리 원본에서 왔는지도 여기서 항상 보인다. 종전에는 이 정보가
                      아예 없었고, 시안에서는 항목 목록 «아래» 라 정작 항목을 고치는 동안에는
                      화면 밖이었다 (policy §5.10.1 「불러오기 = 프리필」). */}
                  {tplLoadedFrom && (
                    <span className="evc-tpl-ctxbar-from" data-testid="evc-tpl-ctxbar-from">
                      <PaperclipIcon size={12} /> {displayText('evalTemplate', tplLoadedFrom.name)} v{tplLoadedFrom.revision}
                      {tplLoadedEdited ? (
                        <>
                          {' · '}
                          <strong className="evc-tpl-ctxbar-edited">{L.tplLoadedEdited}</strong>
                        </>
                      ) : (
                        ` · ${L.tplLoadedSame}`
                      )}
                    </span>
                  )}
                </div>
              </div>

              {/* [PW-3755 ① · ✅ David 결정 2026-12-10 «1 B»] 오른쪽 상시 평가지 — 구성원이 받는 평가지와 같은 렌더(EvalSheetBody ·
                  전체 미리보기 창과 같은 부품)를 편집 버퍼 그대로 그린다. 왼쪽을 고치면 누르지 않아도 바로 바뀐다.
                  입력은 활성이고 저장 경로는 없다(라이브러리 정책 §6.2 «위자드 미리보기와의 경계»). key = 종류 · 차수라 종류를
                  바꾸면 넣어 본 값이 비워진다(기획 판단). 모양은 리뷰 작성 화면 오른쪽 근거 칸(.evlr-evidence)을 따른다. */}
              {tplSideSheet && (
                <aside
                  className="evc-tpl-sheet"
                  aria-label={L.tplSheetTitle}
                  data-testid="evc-tpl-sheet"
                  style={{
                    ...(tplLeftRows ? { gridRow: `2 / span ${tplLeftRows}` } : null),
                    ...(tplCtxbarH
                      ? {
                          // 따라붙는 거리 = 격자 줄 간격(맨 위 제자리 거리와 같게 — 내릴 때 6px 튀지 않는다 · PW-3755 12-17)
                          top: `calc(${Math.round(tplCtxbarH)}px + var(--spacing-2xl) + var(--spacing-xxs))`,
                          maxHeight: `calc(${Math.floor(tplViewH)}px - var(--spacing-2xl) - var(--spacing-xxs) - var(--spacing-xl))`,
                        }
                      : null),
                  }}
                >
                  <div className="evc-tpl-sheet-head">
                    <span className="evc-tpl-sheet-title">{L.tplSheetTitle}</span>
                    <span className="evc-tpl-ctxbar-type" data-testid="evc-tpl-sheet-type">
                      {fill(L.tplForType, { type: tplCurTypeName })}
                    </span>
                    <span className="evc-tpl-sheet-count" data-testid="evc-tpl-sheet-count">
                      {fill(L.tplSheetCount, { count: questionItems(tplQuestions).length })}
                    </span>
                    <Button
                      className="evc-btn is-ghost evc-tpl-ctxbar-preview"
                      onClick={() => setTplPreview('all')}
                      data-testid="evc-tpl-sheet-zoom"
                    >
                      {L.tplSheetZoom}
                    </Button>
                  </div>
                  <p className="evc-tpl-sheet-note">{L.tplSheetNote}</p>
                  <div className="evc-tpl-sheet-body" data-testid="evc-tpl-sheet-body">
                    {tplQuestions.length === 0 ? (
                      <p className="evtl-pv-empty" data-testid="evc-tpl-sheet-empty">
                        {L.tplSheetEmpty}
                      </p>
                    ) : (
                      <EvalSheetBody
                        key={`${tplType}:${tplType === 'leader' ? tplRound : 1}`}
                        items={tplQuestions}
                        grades={tplGrades}
                        labels={L}
                        interactive
                        displayText={displayText}
                      />
                    )}
                  </div>
                </aside>
              )}

              {/* PW-2683 — 평가 유형 · 저장된 템플릿 · 이름 · 버전 · 직급을 흰 카드 하나로(시안 admin_wizard-2). */}
              <section className="evc-wiz-card" data-testid="evc-tpl-card-type">
              {/* [PW-3755 · David 12-15 «개발 쪽 남은 것 ①» · 정책 §5.10 머리 PW-3755 상자 «배치»] 왼쪽 첫 칸 «이 템플릿의 평가 유형».
                  12-09 에 «이 사이클에 적용할 템플릿» 목록과 같은 일이라 뺐으나, 그 목록을 걷고 기획 «배치» 줄이 이 카드를 왼쪽에 두므로
                  12-09 전 디자이너 모양(세그먼트) 그대로 되살린다. 누르면 노선도 정거장과 같은 동작(openTplSlot · 같은 «지금 편집 중인 종류»).
                  1단계에서 고르지 않은 종류는 자물쇠 + `이 사이클 미사용` · 선택 불가(§5.10 «평가 유형 선택» · PW-435 ③). */}
              <div className="evc-wiz-card-head">
                {/* ⓘ 는 같은 카드의 «저장된 템플릿에서 시작» · «등급 체계»처럼 이름표 안에 둔다(글 끝 바로 옆). */}
                <span className="evc-field-label">
                  {L.templateTypeLabel}
                  <EvalHintTip text={L.templateHint} testId="evc-tpl-type-hint" />
                </span>
                <SegmentedControl
                  className="evc-tpl-choice"
                  ariaLabel={L.templateTypeLabel}
                  value={tplType}
                  onChange={(id) => {
                    // 정거장과 같은 까닭 — 저장 응답을 기다리는 동안은 옮기지 않는다.
                    if (tplSaving || id === tplType) return;
                    openTplSlot(id);
                  }}
                  items={TEMPLATE_TYPES.map((rt) => {
                    const inCycle = reviewTypes.includes(rt.id);
                    return {
                      value: rt.id,
                      disabled: !inCycle || (tplSaving && rt.id !== tplType),
                      title: inCycle ? undefined : L.tplTypeNotInCycleHint,
                      testId: `evc-tpl-type-${rt.id}`,
                      label: inCycle ? (
                        tplTypeName(rt.id)
                      ) : (
                        <>
                          <LockIcon size={11} />
                          {tplTypeName(rt.id)}
                          <span className="evc-type-chip-lock">{L.tplTypeNotInCycle}</span>
                        </>
                      ),
                    };
                  })}
                />
              </div>

              {/* [PW-1594 · 정책 §5.13.2] 하향 차수 칩 — 하향을 편집 중이고 차수가 2 이상일 때만. 칩 = 지금
                  편집 중인 차수, 점 = 상태 3종(미확정 회색 · 확정 초록 · 확정·수정 중 노랑 — §5.10-D 와 같은 뜻).
                  비어 있는 2차 이후는 시작 방식 셋 중 하나를 고르면 버튼 줄이 사라진다. 등급 체계가 차수끼리
                  다르면 칩 줄 아래 빨간 줄 — 진행은 막지 않고 오픈에서 막는다(§5.13.5 ②). */}
              {tplType === 'leader' && roundsInUse > 1 && (
                <div className="evc-tpl-rounds" data-testid="evc-tpl-rounds">
                  {/* [PW-3755 ②] 차수 칩 줄 — 12-09 에 왼쪽 «하향 리뷰 · k차» 줄과 같은 일이라 뺐으나 그 목록을 걷었으므로 되살린다.
                      하향 정거장은 하나이고 차수별 상태는 이 칩이 말한다(정책 §5.10 머리 PW-3755 상자 ② · §5.13.2). */}
                  <div className="evc-tpl-rounds-row" data-testid="evc-tpl-rounds-row">
                    <span className="evc-tpl-rounds-label">{L.leaderRoundsLabel}</span>
                    {Array.from({ length: roundsInUse }, (_, i) => i + 1).map((k) => {
                      const row = confirmRowOf(leaderPhaseId(k));
                      const dot = row?.confirmed ? (row.dirty ? 'dirty' : 'done') : 'none';
                      return (
                        <Chip
                          key={k}
                          selected={k === tplRound}
                          onClick={() => {
                            // 저장 응답을 기다리는 동안은 다른 차수로 옮기지 않는다(정거장과 같은 까닭).
                            if (!tplSaving || k === tplRound) openTplSlot('leader', k);
                          }}
                          aria-disabled={tplSaving && k !== tplRound ? true : undefined}
                          icon={<span className={`evc-tpl-round-dot is-${dot}`} aria-hidden />}
                          data-testid={`evc-tpl-round-${k}`}
                          data-state={dot}
                        >
                          {leaderRoundShort(k)}
                        </Chip>
                      );
                    })}
                  </div>
                  {tplRound > 1 && !roundStarted(tplRound) && (
                    <div className="evc-tpl-round-start" data-testid="evc-tpl-round-start">
                      <span className="evc-tpl-round-start-title">
                        {fill(L.leaderTplStartTitle, { round: tplRound })}
                      </span>
                      <div className="evc-tpl-round-start-actions">
                        <button
                          type="button"
                          className="evc-btn is-ghost"
                          onClick={startRoundFromLibrary}
                          data-testid="evc-tpl-round-start-load"
                        >
                          {L.leaderTplStartLoad}
                        </button>
                        <Tooltip
                          content={
                            roundBufferOf(tplRound - 1)
                              ? undefined
                              : fill(L.leaderTplStartCopyBlocked, { round: tplRound - 1 })
                          }
                        >
                          <button
                            type="button"
                            className="evc-btn is-ghost"
                            disabled={!roundBufferOf(tplRound - 1)}
                            onClick={copyPrevRound}
                            data-testid="evc-tpl-round-start-copy"
                          >
                            {fill(L.leaderTplStartCopy, { round: tplRound - 1 })}
                          </button>
                        </Tooltip>
                        <button
                          type="button"
                          className="evc-btn is-ghost"
                          onClick={startRoundFresh}
                          data-testid="evc-tpl-round-start-new"
                        >
                          {L.leaderTplStartNew}
                        </button>
                      </div>
                    </div>
                  )}
                  {/* 빨간 줄은 «확정된» 템플릿끼리로 판정한다(§5.13.2) — 맞추기를 눌러도 저장(확정)하기 전에는
                      오픈이 막히므로 줄도 남는다. 맞추기 버튼은 편집 중 값이 아직 다를 때만(PW-1594 브라우저 확인). */}
                  {(confirmedGradeMismatch.mismatch || liveGradeMismatch.mismatch) && (
                    <div className="evc-wiz-warn evc-tpl-round-mismatch" role="alert" data-testid="evc-tpl-round-mismatch">
                      <span>
                        {fill(L.leaderGradeMismatch, {
                          detail: (confirmedGradeMismatch.mismatch ? confirmedGradeMismatch : liveGradeMismatch).rounds
                            .map((r) => fill(L.leaderGradeMismatchItem, { round: r.round, count: r.count }))
                            .join(' · '),
                        })}
                      </span>
                      {tplRound !== 1 && round1Grades && roundStarted(tplRound) && liveGradeMismatch.mismatch && (
                        <button
                          type="button"
                          className="evc-btn is-ghost"
                          onClick={alignGradesToRound1}
                          data-testid="evc-tpl-round-align"
                        >
                          {L.leaderGradeAlign}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* PW-434 ⑤ 저장된 템플릿에서 시작 — 평가 유형 «바로 다음», 등급·항목보다 위.
                  「다 작성한 후에 이전 템플릿을 불러올 수 있다고 인지하기 보다는 셋팅전에 과거
                  이력을 먼저 점검하고 불러 올 수 있다면 더 용이」(티켓 원문).
                  🔴 이건 새 요구가 아니라 **결정 복원**이다 — spec-eval-cycle.md §4.2.2-C 의
                  2026-06-27 A4 결정(「템플릿 빌더 상단에도」)이 2026-07-03 에 미리보기·저장·
                  불러오기 셋을 같은 성격으로 보고 하단 액션바로 함께 내리면서 뒤집혔다.
                  다시 아래로 내리지 말 것. 저장(💾)은 «마무리» 행위라 하단에 그대로 둔다.
                  정책: screen-eval-cycle-hr.policy.md §5.10.1 「노출 위치」 */}
              <div className="evc-tpl-start-head">
                <span className="evc-field-label">
                  {L.tplStartTitle}
                  <span className="evc-tpl-start-optional">{L.tplStartOptional}</span>
                  {/* PW-2646 — 늘 보이던 회색 줄을 ⓘ 로 옮겼다. */}
                  <EvalHintTip
                    text={fill(L.tplStartHint, { type: tplCurTypeName })}
                    testId="evc-tpl-start-hint"
                  />
                </span>
                <button
                  type="button"
                  className="evc-btn is-ghost evc-tpl-start-browse"
                  onClick={() => setTplPickerOpen(true)}
                  data-testid="evc-tpl-start-browse"
                >
                  <FolderIcon size={13} /> {L.tplBrowseAll}
                </button>
              </div>
              {libraryStatus === 'loading' ? (
                /* 카드 자리에 스켈레톤 2칸 — 레이아웃이 튀지 않게. */
                <div className="evc-tpl-start-cards" data-testid="evc-tpl-start-loading">
                  <Skeleton height={92} />
                  <Skeleton height={92} />
                </div>
              ) : libraryStatus === 'error' ? (
                /* 🔴 빈 상태 문구로 대체하지 않는다 — 「저장된 게 없다」와 「못 불러왔다」는
                   다른 사실이고, 전자로 보이면 이미 있는 템플릿을 처음부터 다시 만든다.
                   실패해도 아래 등급·항목 구성은 정상 진행한다(이 블록은 선택 경로다). */
                <div className="evc-tpl-start-error" role="alert" data-testid="evc-tpl-start-error">
                  <span>{L.tplStartLoadFailed}</span>
                  {onReloadLibraryTemplates && (
                    <button
                      type="button"
                      className="evc-btn is-ghost"
                      onClick={() => onReloadLibraryTemplates()}
                      data-testid="evc-tpl-start-retry"
                    >
                      {L.tplStartRetry}
                    </button>
                  )}
                </div>
              ) : startTemplates.length === 0 ? (
                /* 저장된 것이 없어도 블록을 숨기지 않는다 — 숨기면 「저장하면 다음에 쓸 수
                   있다」는 사실 자체가 전달되지 않는다 (policy §5.10.1 「빈 상태」). */
                <p className="evc-tpl-start-empty" data-testid="evc-tpl-start-empty">
                  {fill(L.tplStartEmpty, { type: tplCurTypeName })}
                </p>
              ) : (
                <div className="evc-tpl-start-cards" data-testid="evc-tpl-start-cards">
                  {startTemplates.map((t) => (
                    <div key={t.id} className="evc-tpl-start-card">
                      <div className="evc-tpl-start-card-name">
                        <span className="evc-tpl-lib-name" title={displayText('evalTemplate', t.name)}>{displayText('evalTemplate', t.name)}</span>
                        {t.isDefault && (
                          <StatusBadge className="evc-mode-badge">{L.tplDefaultBadge}</StatusBadge>
                        )}
                        {(t.revision || 1) > 1 && (
                          <StatusBadge className="evc-tpl-rev-badge">v{t.revision}</StatusBadge>
                        )}
                      </div>
                      <div className="evc-tpl-lib-meta">
                        {L[TEMPLATE_VERSIONS.find((v) => v.id === t.version)?.labelKey] || t.version}
                        {' · '}
                        {/* [PW-602 ④ 불변식 ②] 「항목 N」은 물어보는 항목의 수다. */}
                        {fill(L.templateMeta, {
                          items: questionItems(t.questions).length,
                          grades: (t.grades || []).length,
                        })}
                        {' · '}
                        {t.usageCount > 0
                          ? fill(L.tplUsageCount, { count: t.usageCount })
                          : L.tplNeverUsed}
                      </div>
                      <div className="evc-tpl-start-card-actions">
                        {/* 모달 밖이므로 여기서는 전체 미리보기 모달을 그대로 쓴다. 불러오기 전이라
                            현재 편집 버퍼는 건드리지 않는다 (policy §5.10.1). */}
                        <button
                          type="button"
                          className="evc-btn is-ghost"
                          onClick={() => setTplPeek(t)}
                          data-testid={`evc-tpl-start-peek-${t.id}`}
                        >
                          <EyeIcon size={13} /> {L.templatePreview}
                        </button>
                        <button
                          type="button"
                          className="evc-btn is-ghost"
                          onClick={() => loadTemplate(t)}
                          data-testid={`evc-tpl-load-${t.id}`}
                        >
                          {L.templateLoad}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <span className="evc-field-label">{req(L.templateNameLabel)}</span>
              <TextInput
                ref={tplNameRef}
                /* PW-528 ④ — 저장이 막혀 있는 동안 «어느 칸» 때문인지 그 칸에 표시한다.
                   종전에는 저장 버튼 옆에만 「템플릿 이름을 입력해야…」가 떴는데, 정작
                   그 칸은 화면 한참 위라 어디를 채우라는 것인지 찾아야 했다. */
                className="evc-input"
                // 틀림 표시는 공용 칸이 붙이고(is-invalid), 이유는 저장 줄의 안내 문구를 가리킨다 (PW-1012).
                invalid={tplSaveBlockKey === 'templateBlockName'}
                aria-describedby={tplSaveBlockKey === 'templateBlockName' ? tplSaveHintId : undefined}
                value={tplName}
                onChange={(e) => {
                  setTplName(e.target.value);
                  setTplSaved(false);
                }}
                placeholder={L.templateNamePlaceholder}
                data-testid="evc-tpl-name"
              />

              <span className="evc-field-label">{L.templateVersionLabel}</span>
              <div className="evc-tpl-presets">
                {TEMPLATE_PRESET_META.map((p) => (
                  <button
                    type="button"
                    key={p.id}
                    className={`evc-tpl-preset${tplVersion === p.id && !tplAiDrafted ? ' is-on' : ''}`}
                    onClick={() => selectTplPreset(p.id)}
                    data-testid={`evc-tpl-version-${p.id}`}
                  >
                    <span className="evc-tpl-preset-icon"><p.Icon size={20} /></span>
                    <span className="evc-tpl-preset-head">
                      <span className="evc-tpl-preset-label">
                        {L[p.labelKey]}
                        {!tplLoadedFrom && !tplAiDrafted && tplVersion === p.id && tplIsCustomized ? ` · ${L.tplCustomized}` : ''}
                      </span>
                      {p.recommended && <StatusBadge className="evc-mode-badge">{L.recommendedBadge}</StatusBadge>}
                    </span>
                    <span className="evc-tpl-preset-desc">{L[p.descKey]}</span>
                  </button>
                ))}
              </div>

              {/* PW-1459 §5.10.2 — 회사 직급이 하나도 없으면 블록을 숨기지 않고 어디서 정하는지 알린다. */}
              {roleFromSettings && roleLevels.length === 0 && !hideRoleVersions && (
                <div data-testid="evc-tpl-role-empty">
                  <span className="evc-field-label">{L.roleVersionTitle}</span>
                  <p className="evc-wiz-hint">
                    {L.roleLevelsEmpty}{' '}
                    {onGoToJobLevelSettings && (
                      <button
                        type="button"
                        className="evc-link-btn"
                        onClick={onGoToJobLevelSettings}
                        data-testid="evc-tpl-role-settings-link"
                      >
                        {L.roleLevelsSettingsLink}
                      </button>
                    )}
                  </p>
                </div>
              )}
              {roleLevels.length > 0 && !hideRoleVersions && (
                <>
                  <div className="evc-tpl-role-head">
                    {/* PW-2646 — 직급을 어디서 불러왔는지 · 전체 동일이면 무엇을 적용하는지, 늘 보이던 두 줄을 제목 옆 ⓘ 로.
                        «회사 설정» 표는 제목 바로 옆에 붙인다(줄 가운데 뜨지 않게 — CSS PW-2646 hr-wiz-template). */}
                    <span className="evc-field-label">
                      {L.roleVersionTitle}
                      <EvalHintTip
                        text={joinHintSentences([
                          roleFromSettings ? fill(L.roleLevelsSourceHint, { count: roleLevels.length }) : '',
                          roleMode === 'uniform'
                            ? fill(L.roleUniformNote, {
                                version: L[TEMPLATE_VERSIONS.find((v) => v.id === tplVersion)?.labelKey],
                              })
                            : '',
                        ])}
                        testId="evc-tpl-role-source-hint"
                      />
                    </span>
                    {roleFromSettings && (
                      <StatusBadge className="evc-mode-badge" data-testid="evc-tpl-role-source">
                        {L.roleLevelsSourceBadge}
                      </StatusBadge>
                    )}
                    <SegmentedControl
                      className="evc-tpl-rolemode"
                      ariaLabel={L.roleVersionTitle}
                      value={roleMode}
                      onChange={setRoleMode}
                      items={[
                        { value: 'uniform', label: L.roleModeUniform, testId: 'evc-tpl-rolemode-uniform' },
                        { value: 'by_role', label: L.roleModeByRole, testId: 'evc-tpl-rolemode-byrole' },
                      ]}
                    />
                  </div>
                  {roleMode === 'uniform' ? null : (
                    <>
                    {roleLevels.length > CHIP_PICKER_SEARCH_MIN && (
                      <TextInput
                        className="evc-wiz-committee-search"
                        value={roleQuery}
                        onChange={(e) => setRoleQuery(e.target.value)}
                        placeholder={L.roleSearch}
                        aria-label={L.roleSearch}
                        data-testid="evc-tpl-role-search"
                      />
                    )}
                    <div className="evc-tpl-roles" data-testid="evc-tpl-roles">
                      {(roleLevels.length > CHIP_PICKER_SEARCH_MIN
                        ? roleLevels.filter((role) => filterByQuery([role, roleName(role)], roleQuery).length > 0)
                        : roleLevels
                      ).map((role) => (
                        <div key={role} className="evc-tpl-role-row">
                          {/* PW-1459 §12 — 회사 직급명은 길이를 통제할 수 없다. 말줄임 + title 툴팁. */}
                          <span className="evc-tpl-role-name" title={roleName(role)}>
                            {roleName(role)}
                          </span>
                          <div className="evc-tpl-role-versions">
                            <SegmentedControl
                              ariaLabel={roleName(role)}
                              value={roleVersionOf(role)}
                              onChange={(next) => setRoleVersion(role, next)}
                              items={TEMPLATE_VERSIONS.map((v) => ({
                                value: v.id,
                                label: L[v.labelKey],
                                testId: `evc-tpl-role-${role}-${v.id}`,
                              }))}
                            />
                          </div>
                        </div>
                      ))}
                      {roleQuery.trim() &&
                        roleLevels.length > CHIP_PICKER_SEARCH_MIN &&
                        filterByQuery(roleLevels, roleQuery).length === 0 && (
                          <span className="evc-wiz-hint" data-testid="evc-tpl-role-search-empty">
                            {fill(L.wizardValueSearchEmpty, { query: roleQuery.trim() })}
                          </span>
                        )}
                    </div>
                    </>
                  )}
                </>
              )}

              </section>

              <section className="evc-wiz-card" data-testid="evc-tpl-card-grades">
              {/* PW-433 ② 기준 정보(등급 체계)가 평가 항목보다 **위**에 온다.
                  등급은 아래 '등급 라벨' 항목의 **선택지 재료**다 — 재료를 나중에 정하면
                  항목을 만드는 시점에 선택지가 비어 있다. 2026-06-28 A7 에서 이미 지적됐으나
                  그때는 안내 문구만 붙이고 배치는 그대로 뒀다 (policy §5.4-0-A). */}
              {/* A7(2026-06-28) 관계 안내 — PW-433 ② 로 배치가 뒤집혔으므로 방향도 반대로 고친다.
                  「위 평가 항목」이 아니라 「아래 평가 항목」이다. PW-2646 — 늘 보이던 줄을 제목 옆 ⓘ 로. */}
              <div className="evc-wiz-card-head">
              <span className="evc-field-label">
                {L.templateGradesLabel}
                {/* PW-2655 — 기대 키워드 쓰는 법도 이 제목 옆이다(hr.policy §5.4.5 «자리» ③). ⓘ 를 둘 세우지 않고 한 말풍선에 잇는다. */}
                <EvalHintTip
                  text={[L.gradesFeedItemsNote, L.gradeKeywordsHelp].filter(Boolean).join(' ')}
                  testId="evc-tpl-grade-note"
                />
              </span>
              <Checkbox
                className="evl-promo-row"
                checked={tplAbsolute}
                onChange={(e) => setTplAbsolute(e.target.checked)}
                data-testid="evc-tpl-absolute"
              >
                <span>{L.templateAbsolute}</span>
              </Checkbox>
              </div>
              {!tplAbsolute && !hideRatioScope && (
                <Select
                  className="evc-input"
                  value={tplRatioScope}
                  onChange={(e) => setTplRatioScope(e.target.value)}
                  data-testid="evc-tpl-ratioscope"
                >
                  {RATIO_SCOPES.map((r) => (
                    <option key={r.id} value={r.id}>{L[r.labelKey]}</option>
                  ))}
                </Select>
              )}
              {/* [PW-527 ②] 등급 줄은 「평가 템플릿」 화면의 [편집] 창과 **같은 부품**이다 —
                  드래그 순서 이동이 한쪽에만 있으면 버그로 본다 (정책 §6.3). */}
              <EvalTemplateGradeRows
                grades={tplGrades}
                labels={L}
                absolute={tplAbsolute}
                minGrades={MIN_GRADES}
                invalidAt={(g) =>
                  // PW-119: 빈 등급명도 저장을 막으므로 중복명과 똑같이 표시한다.
                  isTemplateGradeInvalid(g, tplGradeIssues)
                }
                onReorder={reorderGrade}
                onUpdate={updateGrade}
                onRemove={removeGrade}
                displayText={displayText}
              />
              <EvalTemplateGradeFoot
                issues={tplGradeIssues}
                labels={L}
                absolute={tplAbsolute}
                onAdd={addGrade}
              />
              {/* [PW-1831 J-8 · HR §5.10-E] 등급 체계를 리뷰 종류마다 다시 넣지 않게 — 고른 다른 리뷰 종류가 없으면 버튼도 없다. */}
              {gradeShareRows.length > 0 && !confirmReadOnly && (
                <div className="evc-tpl-grade-foot">
                  <button
                    type="button"
                    className="evc-btn is-ghost"
                    onClick={() => setPendingGradeShare(true)}
                    disabled={!tplGradesValid}
                    data-testid="evc-tpl-share-grades"
                  >
                    {L.tplShareGrades}
                  </button>
                  {gradesSharedTo && (
                    <span
                      className="evc-tpl-save-hint is-ok"
                      role="status"
                      data-testid="evc-tpl-share-grades-done"
                    >
                      <CheckCircleIcon size={13} />{' '}
                      {fill(L.tplShareGradesDone ?? '', { types: gradesSharedTo })}
                    </span>
                  )}
                </div>
              )}

              {/* §4.2.2-B 최종 등급 카드 위치는 하향 리뷰 템플릿 설정 영역 소속.
                  기본 정보 스텝에 있던 것을 등급 체계 바로 아래로 옮겼다. */}
              {tplType === 'leader' && (
                <div>
                  <span className="evc-field-label">{L.gradePosLabel}</span>
                  <SegmentedControl
                    className="evc-tpl-choice"
                    ariaLabel={L.gradePosLabel}
                    value={gradeCardPosition}
                    onChange={setGradeCardPosition}
                    items={['top', 'bottom', 'freeze'].map((pos) => ({
                      value: pos,
                      label: L[`gradePos_${pos}`],
                      testId: `evc-wiz-gradepos-${pos}`,
                    }))}
                  />
                </div>
              )}

              </section>

              <section className="evc-wiz-card" data-testid="evc-tpl-card-items">
              <div className="evc-tpl-items-head">
                <span className="evc-field-label">
                  {L.templateItemsLabel} ({tplQuestions.length})
                </span>
                {/* [PW-3755 ③] 항목 머리의 «미리보기» 는 뺐다 — 넓은 화면은 오른쪽 평가지 칸, 좁은 화면은 고정 바 «평가지 보기». */}
              </div>
              {/* PW-1459 §5.10 — 막지 않고 경고만 한다. */}
              {tplQuestions.length > TEMPLATE_ITEMS_WARN && (
                <p className="evc-wiz-warn" data-testid="evc-tpl-too-many">
                  {L.templateTooManyItems}
                </p>
              )}
              <div className="evc-tpl-items" ref={bindTplList}>
                {tplQuestions.map((q, idx) => (
                  /* [PW-527 ①] 항목 줄과 그 아래 설정 패널은 「평가 템플릿」 화면의
                     [편집] 창과 **같은 부품**이다. 마법사에만 있는 것(드래그 재배열 ·
                     항목별 미리보기 · 피평가자 숨김)은 슬롯으로 넣는다 (정책 §6.3). */
                  <EvalTemplateItemRow
                    key={q.id}
                    q={q}
                    labels={L}
                    displayText={displayText}
                    reviewType={tplType}
                    open={tplEditingId === q.id}
                    onToggleSettings={() =>
                      setTplEditingId(tplEditingId === q.id ? null : q.id)
                    }
                    onRemove={() => removeQuestion(q.id)}
                    disclosureSupported={disclosureSupported}
                    disclosure={disclosureOf(q)}
                    options={checkOptionsOf(q)}
                    onPatch={patchQuestion}
                    onPatchOption={patchCheckOption}
                    onAddOption={addCheckOption}
                    onRemoveOption={removeCheckOption}
                    onPatchDisclosure={patchDisclosure}
                    onToggleAudience={toggleAudience}
                    onApplyDisclosureToAll={
                      otherQuestionCount(q) > 0
                        ? () => setPendingDisclosureShare({ id: q.id, count: otherQuestionCount(q) })
                        : undefined
                    }
                    settingsIcon={<PencilIcon size={15} />}
                    // [PW-2094] 추가한 질문의 문구를 이 줄에서 고친다 — 「평가 템플릿」 화면
                    // [편집] 창·사이클 관리 탭과 같은 입력칸이다(policy §4.6.2 ②). 설명 항목은
                    // 제목이 비면 본문 첫 줄·「(본문 없음)」을 보여 주는 종전 줄 그대로 둔다.
                    textInput={
                      isNoteItem(q)
                        ? null
                        : {
                            value: q.text ?? '',
                            ariaLabel: fill(L.templateItemTextAria ?? '평가 항목 {{n}}', { n: idx + 1 }),
                            placeholder: L.templateItemPlaceholder,
                            invalid: !String(q.text ?? '').trim(),
                            testId: `evc-tpl-item-text-${q.id}`,
                            onChange: (e) => patchQuestion(q.id, { text: e.target.value }),
                          }
                    }
                    className={tplRowClass(idx)}
                    containerProps={tplRowProps(idx)}
                    leading={
                      <ReorderHandle
                        handleProps={tplHandleProps(idx)}
                        label={L.phaseDragHint}
                        testId={`evc-tpl-item-handle-${idx}`}
                      />
                    }
                    trailing={
                      <>
                        {/* PW-2683 «AI 초안» 딱지는 행 부품(EvalTemplateItemRow)이 그린다 — 평가 템플릿 화면과 한 곳(PW-3076). */}
                        {q.type === 'rating' && (
                          <button
                            type="button"
                            className={`evc-tpl-rationale${q.requiresRationale ? ' is-on' : ''}`}
                            onClick={() => toggleRationale(q.id)}
                            data-testid={`evc-tpl-rationale-${q.id}`}
                          >
                            <PencilIcon size={13} /> {q.requiresRationale ? L.rationaleRequired : L.rationaleOptional}
                          </button>
                        )}
                        {/* TC-053 피평가자 공개/비공개. [PW-1050] 이 버튼은 결과 공개 범위의
                            「피평가자 본인」 체크와 **같은 값**이다 — 누르면 그 체크가 바뀌고, 체크를
                            바꾸면 버튼 글자가 따라간다(2026-09-26 결정). 따로 두면 둘이 서로 다른
                            말을 한다(동료 기본값은 공개 범위에 피평가자가 없는데 버튼은 「공개」였다).
                            PW-117 셀프는 평가자=피평가자라 '피평가자 공개' 가 성립하지 않는다. */}
                        {tplType !== 'self' && (() => {
                          const hidden = !(disclosureOf(q).audience || []).includes('evaluatee');
                          return (
                          <Tooltip content={L.hideFromEvaluateeHint}>
                            <button
                              type="button"
                              className={`evc-tpl-rationale${hidden ? ' is-on' : ''}`}
                              onClick={() => toggleAudience(q, 'evaluatee')}
                              data-testid={`evc-tpl-hide-${q.id}`}
                              aria-pressed={hidden}
                            >
                              {hidden ? (
                                <><LockIcon size={13} /> {L.hideFromEvaluateeOn}</>
                              ) : (
                                <><EyeIcon size={13} /> {L.hideFromEvaluateeOff}</>
                              )}
                            </button>
                          </Tooltip>
                          );
                        })()}
                      </>
                    }
                    actions={
                      <button
                        type="button"
                        className="evc-tpl-x"
                        onClick={() => setTplPreview({ questionId: q.id })}
                        aria-label={L.templatePreview}
                        data-testid={`evc-tpl-item-preview-${q.id}`}
                      >
                        <EyeIcon size={15} />
                      </button>
                    }
                  />
                ))}
              </div>
              {/* [PW-1831 J-13 · HR §5.10-E] 한 사람의 최종 등급은 하나다 — 경고만 하고 막지 않는다. */}
              {finalGradeItemCount > 1 && (
                <p className="evx-notice is-warn" role="status" data-testid="evc-tpl-final-grade-dup">
                  {fill(L.tplFinalGradeDupWarn ?? '', { count: finalGradeItemCount })}
                </p>
              )}
              <AddQuestionRow onAdd={addQuestion} reviewType={tplType} labels={L} displayText={displayText} />

              <div className="evc-tpl-lib">
                {/* PW-434 ⑤ 하단에는 «저장» 만 남는다 — 저장은 «다 만든 뒤» 의 행위다. 불러오기 목록은 최상단으로 올라갔다.
                    [PW-3755 ③ · «3 A»] 동선은 그대로, 버튼 이름에 종류를 넣고 옆에 «저장하면 이 사이클의 그 종류 평가지로
                    정해진다» 안내 + `라이브러리 열기` 를 둔다 — 걷은 확정 목록의 머리 한 줄을 옮겨 온 것이다. */}
                <button
                  type="button"
                  className="evc-btn is-primary"
                  onClick={saveTemplate}
                  disabled={!tplName.trim() || !tplGradesValid || tplSaving}
                  aria-busy={tplSaving || undefined}
                  data-testid="evc-tpl-save"
                >
                  {fill(L.tplSaveForType, { type: tplCurTypeName })}
                </button>
                {!templateSaveError && !tplSaved && (
                  <span className="evc-tpl-save-note" data-testid="evc-tpl-save-note">
                    {fill(L.tplSaveNote, { type: tplCurTypeName })}
                    {onOpenTemplateLibrary && (
                      <>
                        {' '}
                        <Button
                          className="evc-tpl-save-hint is-link is-ok"
                          onClick={() => onOpenTemplateLibrary()}
                          data-testid="evc-tpl-save-open-library"
                        >
                          {L.tplConfirmOpenLibrary}
                        </Button>
                      </>
                    )}
                  </span>
                )}
                {templateSaveError &&
                tplSaveAttempt?.name === tplName &&
                tplSaveAttempt?.questions === tplQuestions &&
                tplSaveAttempt?.grades === tplGrades ? (
                  /* PW-122 — 서버가 거절한 사유(이름 중복 등)를 여기서 말한다. 전역
                     에러 페이지로 튕기면 작성 중이던 사이클 설정이 통째로 날아간다. */
                  <span
                    /* 기본 .evc-tpl-save-hint 가 이미 오류색이라 별도 클래스가 필요 없다. */
                    className="evc-tpl-save-hint"
                    role="alert"
                    data-testid="evc-tpl-save-error"
                  >
                    {templateSaveError}
                  </span>
                ) : tplSaved ? (
                  <span
                    className="evc-tpl-save-hint is-ok"
                    data-testid="evc-tpl-saved"
                  >
                    <CheckCircleIcon size={13} />{' '}
                    {/* library policy §3·§7 — 라이브러리 모드면 «어디에» 저장됐는지와 그 자리로
                        가는 길을 함께 준다. 세션 로컬 저장(라이브러리 없음)은 종전 문구. */}
                    {libraryMode ? L.templateSavedToLibrary : L.templateSaved}
                    {libraryMode && onOpenTemplateLibrary && (
                      <>
                        {' '}
                        <button
                          type="button"
                          className="evc-tpl-save-hint is-link is-ok"
                          onClick={() => onOpenTemplateLibrary()}
                          data-testid="evc-tpl-saved-open-library"
                        >
                          {L.templateViewInLibrary}
                        </button>
                      </>
                    )}
                  </span>
                ) : (
                  tplSaveBlockKey && (
                    /* 안내를 누르면 채워야 할 칸으로 데려간다(PW-528 ④). 읽고 나서
                       스스로 찾아 올라가야 하는 안내는 안내가 아니다. */
                    <button
                      type="button"
                      id={tplSaveHintId}
                      className="evc-tpl-save-hint is-link"
                      onClick={focusTplName}
                      data-testid="evc-tpl-save-hint"
                    >
                      {L[tplSaveBlockKey]}
                    </button>
                  )
                )}
                {/* [PW-1540] 같은 양식을 쓰는 다른 리뷰 종류에 반영한 결과 — 저장 줄과 같은 모양. */}
                {itemShareResult?.ok.length > 0 && (
                  <span
                    className="evc-tpl-save-hint is-ok"
                    role="status"
                    data-testid="evc-tpl-share-items-done"
                  >
                    <CheckCircleIcon size={13} />{' '}
                    {fill(L.tplShareItemsDone ?? '', { types: itemShareResult.ok.join(' · ') })}
                  </span>
                )}
                {itemShareResult?.failed.length > 0 && (
                  <span className="evc-tpl-save-hint" role="alert" data-testid="evc-tpl-share-items-failed">
                    {fill(L.tplShareItemsFailed ?? '', { types: itemShareResult.failed.join(' · ') })}
                  </span>
                )}
              </div>
              </section>
              {/* PW-434 ⑤ 하단 액션바에는 «미리보기 · 템플릿 저장» 만 남는다. 불러오기 목록은
                  2단계 최상단 「저장된 템플릿에서 시작」 블록으로 올라갔다 — 불러오기는 «시작»
                  행위이고 저장은 «마무리» 행위인데, 둘을 같은 자리에 묶어 두면 다 만든 뒤에야
                  불러오기의 존재를 알게 된다. 삭제(✕)도 함께 사라진다: 조직 자산을 사이클 작업
                  도중에 지우는 사고를 막기 위해 삭제·보관은 「평가 템플릿」 화면에서만 한다
                  (policy §5.10.1, 2026-08-16). */}
              {tplPreview && (
                <TemplatePreviewModal
                  questions={tplQuestions}
                  grades={tplGrades}
                  focus={tplPreview === 'all' ? null : tplPreview}
                  onClose={() => setTplPreview(null)}
                  labels={L}
                  displayText={displayText}
                />
              )}
              {/* PW-434 ② 상단 카드에서 여는 «남의 템플릿» 미리보기. 읽기만 한다 — 불러오기
                  전이므로 편집 중인 항목·등급은 그대로다. */}
              {tplPeek && (
                <TemplatePreviewModal
                  questions={tplPeek.questions || []}
                  grades={tplPeek.grades || []}
                  focus={null}
                  onClose={() => setTplPeek(null)}
                  labels={L}
                  displayText={displayText}
                />
              )}
              {tplPickerOpen && (
                <TemplatePickerModal
                  templates={savedTemplates}
                  currentType={tplType}
                  cycleTypes={reviewTypes}
                  onLoad={loadTemplate}
                  onClose={() => setTplPickerOpen(false)}
                  onOpenTemplateLibrary={onOpenTemplateLibrary}
                  labels={L}
                  displayText={displayText}
                />
              )}
            </div>
          )}

          {step === 2 && (
            <div className="evc-wiz-panel is-form evc-sched-panel" ref={bindPhaseList}>
              {/* PW-2115 — 오픈한 사이클은 단계를 켜고 끌 수 없으니 «종류에 따라 단계가 구성된다» 안내가 할 일이 없다. */}
              {/* PW-2646 — 늘 보이던 회색 줄을 «모든 단계 한꺼번에 배치» 옆 ⓘ 로 옮겼다. */}
              {/* PW-536 — 일정 시작일(D0). 모든 단계 일정의 기준점(정책 §5.2.1-A).
                  대상 기간(무엇을 평가하는가)과 운영 일정(언제 진행하는가)은 다른 축이라
                  기준점을 여기 따로 둔다.
                  PW-2115 — 연두 상자 대신 이름 붙은 흰 줄(디자이너 스니핏 기간 필터 줄 모양). 이름이 없으면
                  탭만 바꾸고 적용된 줄로 착각한다 — 탭을 바꾸는 것만으로는 아무것도 바뀌지 않는다. */}
              <div className="evc-sched-anchor" data-testid="evc-sched-anchor">
                <span className="evc-sched-anchor-title">
                  {L.scheduleBulkLabel}
                  {!phaseTogglesLocked && <EvalHintTip text={L.scheduleHint} testId="evc-sched-hint" />}
                </span>
                <div className="evc-sched-bulk" data-testid="evc-sched-bulk">
                  <div className="evc-sched-bulk-field">
                    <span className="evc-sched-anchor-label">
                      {L.scheduleAnchorLabel}
                      {/* PW-2646 — 칸 밑 «대상 기간 끝난 다음 날 (자동)» 줄을 이름표 옆 ⓘ 로. */}
                      <EvalHintTip
                        text={scheduleStartTouched ? L.scheduleAnchorManual : L.scheduleAnchorAuto}
                        testId="evc-sched-anchor-badge"
                      />
                    </span>
                    <DateField
                      value={d0Shown}
                      onType={typeD0}
                      onOpen={(e) => {
                        const el = e.currentTarget;
                        setD0Picker({ rect: el.getBoundingClientRect(), el });
                      }}
                      onClose={() => setD0Picker(null)}
                      isOpen={!!d0Picker}
                      invalid={!!d0Shown && !isIsoDate(d0Shown)}
                      ariaLabel={L.scheduleAnchorLabel}
                      className="evc-sched-anchor-input"
                      testId="evc-sched-anchor-date"
                      icon
                    />
                    {d0Bad && (
                      <p className="evc-wiz-warn" role="alert" data-testid="evc-sched-anchor-error">
                        {L.dateFormatError}
                      </p>
                    )}
                  </div>
                  <div className="evc-sched-bulk-field">
                    <span className="evc-sched-anchor-label">{L.scheduleBulkEach}</span>
                    <span className="evc-rm-inline">
                      <TextInput
                        type="number"
                        min={1}
                        max={60}
                        className="evc-rm-field evc-rm-offset"
                        value={bulkDays}
                        invalid={bulkDaysBad}
                        aria-describedby={bulkDaysBad ? 'evc-sched-bulk-days-error' : undefined}
                        onChange={(e) => setBulkDays(e.target.value)}
                        aria-label={L.scheduleBulkDaysAria}
                        data-testid="evc-sched-bulk-days"
                      />
                      <span className="evc-rm-unit">{L.scheduleBulkDayUnit}</span>
                    </span>
                    {bulkDaysBad && (
                      <FieldError id="evc-sched-bulk-days-error" data-testid="evc-sched-bulk-days-error">
                        {fill(L.scheduleBulkDaysRange, { min: 1, max: 60 })}
                      </FieldError>
                    )}
                  </div>
                  <div className="evc-sched-bulk-field">
                    <span className="evc-sched-anchor-label">{L.scheduleBulkModeLabel}</span>
                    {/* PW-1887 — 하나만 고르는 칸이라 공용 세그먼트 버튼. */}
                    <SegmentedControl
                      ariaLabel={L.scheduleBulkModeLabel}
                      value={bulkMode}
                      onChange={setBulkMode}
                      items={[
                        { value: 'chain', label: L.scheduleBulkChain, testId: 'evc-sched-bulk-mode-chain' },
                        { value: 'same', label: L.scheduleBulkSame, testId: 'evc-sched-bulk-mode-same' },
                      ]}
                    />
                  </div>
                  <button
                    type="button"
                    className="evc-btn is-ghost evc-sched-bulk-apply"
                    onClick={requestBulkLayout}
                    disabled={bulkDaysBad}
                    data-testid="evc-sched-bulk-apply"
                  >
                    {L.scheduleBulkApply}
                  </button>
                </div>
              </div>
              {/* [PW-2135 J-2c · 정책 §5.1-B] 첫 단계가 대상 기간이 끝나기 전에 시작한다. 막지 않는다.
                  위자드에만 — 오픈한 사이클은 대상 기간을 바꿀 수 없다. */}
              {firstPhaseEarlyNote && (
                <p className="evx-notice is-warn" role="status" data-testid="evc-sched-before-period-end">
                  {firstPhaseEarlyNote}
                </p>
              )}
              {d0Picker && (
                <DatePicker
                  todaySelects
                  anchorRect={d0Picker.rect}
                  anchorEl={d0Picker.el}
                  key={monthKey(scheduleStart)}
                  selectedDate={isoToDate(scheduleStart)}
                  labels={pickerLabels}
                  onSelect={(d) => {
                    pickD0(dateToIso(d));
                    setD0Picker(null);
                  }}
                  onClose={() => setD0Picker(null)}
                  onBlur={closeOnFocusOut(() => setD0Picker(null), d0Picker?.el)}
                />
              )}
              {overlapPairs.length > 0 && (
                <div className="evc-sched-overlap-note" data-testid="evc-sched-overlap">
                  {L.scheduleOverlapNote}
                </div>
              )}
              {bulkNothingToMove && (
                <p className="evx-notice" role="status" data-testid="evc-sched-bulk-nothing">
                  {L.scheduleBulkNothingToMove}
                </p>
              )}
              {/* [PW-1461 · 정책 §5.2.2] 순서를 옮기려 했는데 잠겼거나, 옮긴 순서를 저장하지 못했다. */}
              {orderNotice && (
                <p
                  className="evx-notice is-warn"
                  role="status"
                  data-testid="evc-sched-order-notice"
                  data-kind={orderNotice}
                >
                  {orderNotice === 'locked'
                    ? (phaseOrderLockedHint ?? L.phaseOrderLocked)
                    : orderNotice === 'calibrationAfterLeader'
                      ? L.phaseOrderCalibrationAfterLeader
                      : orderFailText}
                </p>
              )}
              {/* 화면 모양 — 원본 cycle-wizard-step3.html «단계 / 시작 / 종료 / 리마인더 / 받는 사람 / 사용» 한 표.
                  줄을 고르면 그 단계 카드(종전 편집 칸 전부)를 표 아래 상세로 편다 — 편집 동작은 카드 그대로 쓴다. */}
              {isPage && (
                /* 공용 RosterTable 조각으로 그린다(check:roster-tables · PW-839). 모양은 `.rt-table.evc-s3-table` 이 덮는다. */
                <RosterTable scroll="none" className="evc-s3-roster" tableClassName="evc-s3-table" testId="evc-wiz-s3-table">
                  <RosterTable.Head>
                    <RosterTable.HeadCell>{L.s3ColPhase}</RosterTable.HeadCell>
                    <RosterTable.HeadCell>{L.s3ColStart}</RosterTable.HeadCell>
                    <RosterTable.HeadCell>{L.s3ColEnd}</RosterTable.HeadCell>
                    <RosterTable.HeadCell>{L.s3ColReminder}</RosterTable.HeadCell>
                    <RosterTable.HeadCell>{L.s3ColRecipients}</RosterTable.HeadCell>
                    <RosterTable.HeadCell>{L.s3ColUse}</RosterTable.HeadCell>
                  </RosterTable.Head>
                  <RosterTable.Body>
                    {displayPhases.map((ph, i) => {
                      const on = !disabledPhases.has(ph.id);
                      const sc = scheduleOf(ph.id);
                      const sel = s3SelId === ph.id;
                      return (
                        <RosterTable.Row key={ph.id} className={`${sel ? 'is-sel' : ''}${on ? '' : ' is-off'}`} aria-selected={sel}>
                          <RosterTable.Cell>
                            <button
                              type="button"
                              className="evc-s3-pick"
                              onClick={() => setSchedSel(ph.id)}
                              data-testid={`evc-wiz-s3-pick-${ph.id}`}
                            >
                              <span className="evc-s3-num">{i + 1}</span>
                              {phaseName(ph)}
                            </button>
                          </RosterTable.Cell>
                          <RosterTable.Cell>{schedShown(ph.id, 'start') || ''} <span className="evc-s3-time">{clockText((sc.start ?? '').slice(11, 16))}</span></RosterTable.Cell>
                          <RosterTable.Cell>{schedShown(ph.id, 'end') || ''} <span className="evc-s3-time">{clockText((sc.end ?? '').slice(11, 16))}</span></RosterTable.Cell>
                          <RosterTable.Cell>{fill(L.reminderCount, { count: remindersOf(ph.id).length })}</RosterTable.Cell>
                          <RosterTable.Cell>{phaseOwner(ph)}</RosterTable.Cell>
                          <RosterTable.Cell className={on ? 'evc-s3-on' : 'evc-s3-off'}>{on ? L.s3UseOn : L.s3UseOff}</RosterTable.Cell>
                        </RosterTable.Row>
                      );
                    })}
                  </RosterTable.Body>
                </RosterTable>
              )}
              {(() => {
                let n = 0;
                return displayPhases.map((ph) => {
                  const enabled = !disabledPhases.has(ph.id);
                  if (enabled) n += 1;
                  // 화면 모양 — 표에서 고른 단계 하나만 상세 카드로 편다(위 표 주석).
                  if (isPage && ph.id !== s3SelId) return null;
                  const mi = orderedMiddle.indexOf(ph.id);
                  const movable = mi >= 0 && !phaseOrderLocked;
                  const rtype = PHASE_TO_REVIEW_TYPE[phaseBaseId(ph.id)];
                  const sc = scheduleOf(ph.id);
                  return (
                    <div
                      key={ph.id}
                      {...(movable ? phaseRowProps(mi) : {})}
                      className={`evc-sched-card${ph.required ? ' is-required' : ''}${enabled ? '' : ' is-off'}${movable && phaseRowClass(mi) ? ` ${phaseRowClass(mi)}` : ''}${enabled && overlapIds.has(ph.id) ? ' has-overlap' : ''}`}
                      data-testid={`evc-sched-card-${ph.id}`}
                    >
                      <div className="evc-sched-head">
                        <Tooltip
                          content={
                            ph.anchor
                              ? L.phaseFixedHint
                              : phaseOrderLocked
                                ? (phaseOrderLockedHint ?? L.phaseDragHint)
                                : L.phaseDragHint
                          }>
                          {movable ? (
                            <span
                              className="evc-sched-handle"
                              aria-label={L.phaseDragHint}
                              data-testid={`evc-sched-handle-${ph.id}`}
                              {...phaseHandleProps(mi)}>
                              <GripIcon />
                            </span>
                          ) : (
                            /* 자물쇠는 끌기 커서·Tab 을 받지 않는다. [PW-1461] 오픈 뒤 가운데 단계의 자물쇠를
                               누르면 옮기려 한 것이다 — 그 자리에 이유를 띄운다. */
                            <span
                              className="evc-sched-handle is-locked"
                              data-testid={`evc-sched-handle-${ph.id}`}
                              onPointerDown={ph.anchor ? undefined : () => setOrderNotice('locked')}>
                              <LockIcon />
                            </span>
                          )}
                        </Tooltip>
                        <span className="evc-sched-num">{enabled ? n : <MinusGlyph size={12} />}</span>
                        <span className="evc-sched-name">{phaseName(ph)}</span>
                        <span className="evc-sched-owner">
                          {L.ownerLabel}: {phaseOwner(ph)}
                        </span>
                        {ph.required && <StatusBadge className="evc-mode-badge">{L.badgeRequired}</StatusBadge>}
                        {/* [PW-435 ④] 캘리브레이션처럼 «항상 등재되지만 필수가 아닌» 단계는
                            두 성질을 동시에 드러내야 오해가 없다 — 「선택」 배지를 단다. */}
                        {!ph.required && ph.listedBy === 'always' && (
                          <StatusBadge className="evc-mode-badge is-muted" data-testid={`evc-sched-optional-${ph.id}`}>
                            {L.badgeOptional}
                          </StatusBadge>
                        )}
                        {ph.anchor && <StatusBadge className="evc-mode-badge is-muted">{L.badgeFixed}</StatusBadge>}
                        {!enabled && <StatusBadge className="evc-mode-badge is-muted">{L.badgeUnused}</StatusBadge>}
                        {/* [PW-1461 · 정책 §4.5] 「동시 진행」은 파랑(진행) — 지난 날짜(경고)와 섞이지 않게. 보라는 AI 표시에만 쓴다 (PW-1933). */}
                        {enabled && overlapIds.has(ph.id) && (
                          <StatusBadge
                            className="evc-status-badge tone-info"
                            data-testid={`evc-sched-parallel-${ph.id}`}>
                            {L.badgeParallel}
                          </StatusBadge>
                        )}
                        {/* [PW-536 · 정책 §5.2.1-A] 직접 고친 단계는 재배치에서 빠진다는 것을 그 자리에서 알린다.
                            PW-2115 — 관리 모드로 들어온 일정은 «모든 단계에 적용»으로 바뀌므로 표시하지 않는다. */}
                        {enabled && scheduleDirty.includes(ph.id) && !seededSchedule.includes(ph.id) && (
                          <StatusBadge
                            className="evc-mode-badge is-muted"
                            data-testid={`evc-sched-dirty-${ph.id}`}>
                            {L.scheduleAnchorPhaseDirty}
                          </StatusBadge>
                        )}
                        {/* 지난 날짜는 알리되 막지 않는다 — 소급 사이클을 막으면 안 된다. */}
                        {enabled && isPastPhase(ph.id) && (
                          <StatusBadge
                            className="evc-mode-badge is-warn"
                            data-testid={`evc-sched-past-${ph.id}`}>
                            {L.schedulePastBadge}
                          </StatusBadge>
                        )}
                        {/* [PW-1594 · §5.13.3] 차수 단계는 따로 끄지 않는다 — 1단계 `하향 차수` 로 줄인다. */}
                        <Tooltip content={ph.required ? L.phaseRequiredHint : ph.round ? L.leaderRoundToggleHint : phaseTogglesLocked ? (phaseTogglesLockedHint ?? undefined) : undefined} className="evc-sched-switch-tip">
                          <Switch
                            className="evc-sched-switch"
                            checked={enabled}
                            onChange={() => togglePhaseEnabled(ph.id)}
                            disabled={ph.required || !!ph.round || phaseTogglesLocked}
                            label={phaseName(ph)}
                            /* 잠금 사유는 「필수 단계라서」가 아니라 «왜 필수인지» 로 적는다 (정책 §5.2.1). */
                            data-testid={`evc-sched-toggle-${ph.id}`}
                          />
                        </Tooltip>
                      </div>
                      {/* [PW-529 ③-b · 정책 §5.2.1-C] 「결과 발송」이 무엇을 하는 자리인지 적는다.
                          이름만 보면 여기서 리포트가 나가는 줄 알게 되는데, 실제로는 «언제 보낼지»를
                          잡아 두는 일정이고 그 단계의 리마인더는 발송 담당(HR)에게 간다.
                          ⛔ 여기에는 링크를 두지 않는다 — 위자드는 사이클을 아직 열지 않은 시점이라
                             갈 대상이 없어 죽은 링크가 된다. 링크는 진행 중 사이클의 일정 수정 창에만 둔다. */}
                      {enabled && ph.id === 'share' && L.phaseShareGuide && (
                        <p className="evc-sched-guide" data-testid="evc-sched-guide-share">
                          {L.phaseShareGuide}
                        </p>
                      )}
                      {enabled && (
                        <div className="evc-sched-fields">
                          {['start', 'end'].map((field) => (
                            <Fragment key={field}>
                            {/* PW-2683 — 시작 → 종료를 한 줄에(시안 admin_wizard-3). 화살표는 꾸밈이라 읽지 않는다. */}
                            {field === 'end' && (
                              <span className="evc-sched-arrow" aria-hidden="true">
                                <ArrowRightIcon size={14} />
                              </span>
                            )}
                            <div className="evc-sched-field">
                              <span className="evc-field-label">
                                {field === 'start' ? L.startDateTime ?? L.startDate : L.endDateTime ?? L.endDate}
                              </span>
                              <div className="evc-sched-dt">
                                {/* PW-2646 — 칸 밑에 값을 한 번 더 적던 «…(목) 09:00 시작» 줄을 걷고, 요일만 칸 안
                                    날짜 뒤에 붙인다. 시각은 24시간 칸(TimeInput · PW-793)이 이미 그대로 보여 준다.
                                    요일은 칸 위에 겹친 글(눌러도 칸이 받는다) — 칸 값은 «YYYY-MM-DD» 그대로다. */}
                                <span className="evc-sched-date-wrap has-lead-icon">
                                  <CalendarGlyph size={16} className="evc-field-lead-icon" aria-hidden="true" />
                                  <DateField
                                    className="has-lead-icon"
                                    value={schedShown(ph.id, field)}
                                    onType={typeSchedDate(ph.id, field)}
                                    onOpen={openSchedPicker(ph.id, field)}
                                    onClose={() => setSchedPicker(null)}
                                    isOpen={schedPicker?.phaseId === ph.id && schedPicker?.field === field}
                                    invalid={schedFieldInvalid(ph.id, field)}
                                    disabled={isDonePhase(ph.id) && (field === 'start' || !pastPhaseEndExtendable)}
                                    ariaLabel={field === 'start' ? L.startDate : L.endDate}
                                    testId={`evc-sched-${field}-${ph.id}`}
                                  />
                                  {weekdayOfIsoDate(schedShown(ph.id, field), L) && (
                                    <span
                                      className="evc-sched-date-weekday"
                                      aria-hidden="true"
                                      data-testid={`evc-sched-weekday-${field}-${ph.id}`}
                                    >
                                      <span className="evc-sched-date-ghost">{schedShown(ph.id, field)}</span>
                                      ({weekdayOfIsoDate(schedShown(ph.id, field), L)})
                                    </span>
                                  )}
                                </span>
                                {/* PW-2683 — 시각 칸 왼쪽 시계 선 아이콘(시안 admin_wizard-3). */}
                                <span className="evc-time-iconwrap">
                                  <ClockGlyph size={16} className="evc-field-lead-icon" aria-hidden="true" />
                                  <TimeInput
                                    className="evc-input evc-time-input has-lead-icon"
                                    value={timePart(sc[field], field)}
                                    onChange={(v) => updateSchedTime(ph.id, field, v)}
                                    disabled={
                                      !datePart(sc[field]) ||
                                      (isDonePhase(ph.id) && (field === 'start' || !pastPhaseEndExtendable))
                                    }
                                    aria-label={field === 'start' ? L.startTime : L.endTime}
                                    data-testid={`evc-sched-${field}-time-${ph.id}`}
                                  />
                                </span>
                              </div>
                              {/* [PW-1005] 입력 아래 한 줄 표기 — 일정 수정 창과 같은 줄·같은 글
                                  (이름표 «마감» + «2026-05-10(일) 18:00 (한국 시각)» — 줄이 «(한국 시각)»으로 끝난다). PW-2646 이 걷었던 줄을
                                  기획 판단(2026-11-27 · HR 정책 §5.2.2 «확정 표기(필수)»)대로 되살렸다 — 서버가
                                  이 시각을 한국 시각으로 읽는다는 것을 넣는 자리에서 알린다. 값이 없으면 이름표만. */}
                              <span
                                className={`evc-sched-stamp${field === 'end' ? ' is-end' : ''}`}
                                data-testid={`evc-sched-stamp-${field}-${ph.id}`}
                              >
                                <span className="evc-sched-stamp-tag">
                                  {field === 'start' ? L.scheduleStampStart : L.scheduleStampEnd}
                                </span>
                                {stampScheduleInputLine(
                                  datePart(sc[field]) ? joinDateTime(datePart(sc[field]), timePart(sc[field], field)) : '',
                                  L,
                                )}
                              </span>
                              {field === 'end' && schedPastEndBad(ph.id) && L.schedulePastEndNotFuture && (
                                <FieldError data-testid={`evc-sched-past-end-${ph.id}`}>
                                  {L.schedulePastEndNotFuture}
                                </FieldError>
                              )}
                            </div>
                            </Fragment>
                          ))}
                        </div>
                      )}
                      {/* [PW-1988] 끝난 단계는 칸을 잠그고 왜 잠겼는지 적는다 — 일정 수정 창과 같은 모양·문구. */}
                      {enabled && isDonePhase(ph.id) && L.schedulePhaseDoneLocked && (
                        <div
                          className="evc-sched-modal-locked"
                          data-testid={`evc-sched-done-${ph.id}`}
                        >
                          {pastPhaseEndExtendable
                            ? L.schedulePhaseEndOnly ?? L.schedulePhaseDoneLocked
                            : L.schedulePhaseDoneLocked}
                        </div>
                      )}
                      {/* [PW-2078 · §5.2.1-A] 시작만 된 단계 — 다시 배치에서 빠진다는 것을 그 행에 적는다.
                          끝난 단계 안내와 같은 모양(잠금 안내 상자)이다. 끝난 단계는 위 안내가 대신한다. */}
                      {enabled && isFixedPhase(ph.id) && !isDonePhase(ph.id) && L.schedulePhaseFixedLocked && (
                        <div
                          className="evc-sched-modal-locked"
                          data-testid={`evc-sched-fixed-${ph.id}`}
                        >
                          {L.schedulePhaseFixedLocked}
                        </div>
                      )}
                      {/* [PW-1461 · 정책 §5.10.3] 고친 날짜로 이 단계가 시작되면 저장하는 순간 평가지가
                          잠긴다 — 일정 수정 창과 같은 문구. 막지는 않는다. */}
                      {enabled && willLockOnSave(ph.id) && (
                        <p
                          className="evx-notice is-warn"
                          data-testid={`evc-sched-lock-note-${ph.id}`}
                        >
                          {L.schedulePastLockNote}
                        </p>
                      )}
                      {enabled && (
                        <div className="evc-rm-block" data-testid={`evc-rm-block-${ph.id}`}>
                          {remindersOffOrgWide && (
                            <p className="evx-notice is-warn" data-testid={`evc-rm-orgoff-${ph.id}`}>
                              {L.reminderOrgOff}
                            </p>
                          )}
                          {/* PW-2115 — 없을 때는 «리마인더 없음 · + 추가» 한 줄. 있으면 머리·목록·추가 버튼 그대로. */}
                          <div className="evc-rm-head">
                            <span className="evc-field-label"><BellIcon size={13} /> {L.reminderLabel}</span>
                            {remindersOf(ph.id).length === 0 ? (
                              <span className="evc-rm-none" data-testid={`evc-rm-none-${ph.id}`}>
                                {L.reminderNone}
                                {!remindersReadOnly && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <button
                                      type="button"
                                      className="evc-rm-add-inline"
                                      onClick={() => addReminder(ph.id)}
                                      data-testid={`evc-rm-add-${ph.id}`}
                                    >
                                      + {L.reminderAddShort}
                                    </button>
                                  </>
                                )}
                              </span>
                            ) : (
                              <span className="evc-rm-count">
                                {fill(L.reminderCount, { count: remindersOf(ph.id).length })}
                              </span>
                            )}
                            {(() => {
                              const sum = reminderHeadSummary(ph);
                              if (!sum || (!sum.allDefault && !sum.msgKind)) return null;
                              return (
                                <span className="evc-rm-head-sum" data-testid={`evc-rm-head-sum-${ph.id}`}>
                                  {sum.allDefault &&
                                    ['targets', 'channels'].map((axis) => (
                                      <StatusBadge
                                        key={axis}
                                        className="evc-status-badge tone-neutral"
                                        title={axis === 'channels' ? channelDefaultHint() : L.reminderInheritDefaultHint}
                                        data-testid={`evc-rm-head-inherit-${axis}-${ph.id}`}
                                      >
                                        {axis === 'channels' ? L.reminderInheritChannels : L.reminderInheritTargets} ·{' '}
                                        {L.reminderInheritDefault}
                                      </StatusBadge>
                                    ))}
                                  {sum.msgKind && <span data-testid={`evc-rm-head-msg-${ph.id}`}>{sum.msgKind}</span>}
                                </span>
                              );
                            })()}
                            {/* [PW-2089 §5.2.1-F 로딩·에러] 회사 기본값을 못 불러와도 저장은 막지 않는다. */}
                            {reminderCompanyDefaultsFailed && remindersOf(ph.id).length > 0 && (
                              <span className="evc-rm-sum-msg" data-testid={`evc-rm-inherit-failed-${ph.id}`}>
                                {L.reminderInheritLoadFailed}
                              </span>
                            )}
                          </div>
                          {remindersOf(ph.id).length === 0 ? null : (
                            <div className="evc-rm-list">
                              {remindersOf(ph.id).map((rm, i) => {
                                const { msg, selfOn, noRecipient, beforeStart } = reminderFacts(ph, rm);
                                const editing = rmEdit?.pid === ph.id && rmEdit?.rid === rm.id;
                                const headSum = reminderHeadSummary(ph);
                                return (
                                <div
                                  key={rm.id}
                                  className={`evc-rm-row${editing ? ' is-editing' : ''}`}
                                  data-testid={`evc-rm-${ph.id}-${i}`}
                                >
                                  {/* [PW-1066] 목록에는 한 줄 요약만 둔다 — 고치는 칸은 전부 [편집] 이 여는 오른쪽 패널에 있다.
                                      기준·D-일·시각·채널·받는 사람·문구 종류가 이 한 줄에 다 읽혀야 패널을 안 열고도 훑는다. */}
                                  <div className="evc-rm-main">
                                    <span className="evc-rm-num">{i + 1}</span>
                                    <span className="evc-rm-when" data-testid={`evc-rm-when-${ph.id}-${i}`}>
                                      {reminderWhenText(rm)}
                                    </span>
                                    {selfOn ? (
                                      <StatusBadge className="evc-rm-sum-chip is-primary">
                                        {L[PHASE_RESPONDER_SHORT[phaseBaseId(ph.id)]] ?? L.reminderRespSelf}
                                      </StatusBadge>
                                    ) : (
                                      <StatusBadge
                                        className="evc-rm-sum-chip"
                                        data-testid={`evc-rm-sum-noself-${ph.id}-${i}`}>
                                        {noRecipient ? L.reminderRecipientNone : ccSummary(ph.id, rm)}
                                      </StatusBadge>
                                    )}
                                    {rm.channels.map((cid) => {
                                      const ch = REMINDER_CHANNELS.find((c) => c.id === cid);
                                      return (
                                        <span key={cid} className="evc-rm-sum-ch">
                                          <ch.Icon size={13} /> {L[ch.labelKey]}
                                        </span>
                                      );
                                    })}
                                    {/* [PW-2089 · 정책 §5.2.1-F] 받는 사람·채널 축마다 회사 기본값 / 이 사이클만.
                                        딱지 = 같은 줄 발송 상태 칩과 같은 `.evc-status-badge`(neutral / info) ·
                                        «기본값으로» = 같은 줄 [편집] 과 같은 글자 버튼. */}
                                    {(headSum?.allDefault ? [] : ['targets', 'channels']).map((axis) => {
                                      const inh = rm.inherit ?? {};
                                      const follows = inh[axis] !== false;
                                      const byId = inh.changedBy?.[axis];
                                      const byName = byId ? reminderChangers?.[byId] : null;
                                      const title = follows
                                        ? axis === 'channels'
                                          ? channelDefaultHint()
                                          : L.reminderInheritDefaultHint
                                        : inh.unsaved?.[axis]
                                          ? L.reminderInheritCustomHint
                                          : byName
                                            ? fill(L.reminderInheritCustomByHint, {
                                                name: byName,
                                                at: sentenceDay(inh.changedAt?.[axis], { time: true }),
                                              })
                                            : L.reminderInheritCustomNoChangerHint;
                                      const axisLabel =
                                        axis === 'channels' ? L.reminderInheritChannels : L.reminderInheritTargets;
                                      return (
                                        <span key={axis} className="evc-rm-inherit">
                                          <StatusBadge
                                            className={`evc-status-badge tone-${follows ? 'neutral' : 'info'}`}
                                            title={title}
                                            data-testid={`evc-rm-inherit-${axis}-${ph.id}-${i}`}
                                          >
                                            {axisLabel} · {follows ? L.reminderInheritDefault : L.reminderInheritCustom}
                                          </StatusBadge>
                                          {!follows && !remindersReadOnly && (
                                            <Button
                                              type="button"
                                              variant="secondary"
                                              size="sm"
                                              className="evc-rm-edit-btn"
                                              onClick={() => resetReminderAxis(ph.id, rm.id, axis)}
                                              data-testid={`evc-rm-inherit-reset-${axis}-${ph.id}-${i}`}
                                            >
                                              {L.reminderInheritReset}
                                            </Button>
                                          )}
                                        </span>
                                      );
                                    })}
                                    {!headSum?.msgKind && (
                                      <span className="evc-rm-sum-msg" data-testid={`evc-rm-sum-msg-${ph.id}-${i}`}>
                                        · {reminderMessageKindText(msg)}
                                      </span>
                                    )}
                                    {(() => {
                                      // [PW-2079 §5.2.1-G] 나갔는지·왜 안 나갔는지 — 진행 현황 발송 기록과 같은 딱지.
                                      const st = reminderStatusOf?.(ph.id, rm, scheduleOf(ph.id));
                                      if (!st) return null;
                                      return (
                                        <StatusBadge
                                          className={`evc-status-badge tone-${st.tone || 'neutral'}`}
                                          title={st.title || undefined}
                                          data-testid={`evc-rm-status-${ph.id}-${i}`}
                                        >
                                          {st.label}
                                        </StatusBadge>
                                      );
                                    })()}
                                    <span className="evc-rm-actions">
                                      {onOpenReminderDispatches && L.reminderDispatchLink && (
                                        <Button
                                          type="button"
                                          variant="secondary"
                                          size="sm"
                                          className="evc-rm-edit-btn"
                                          onClick={() => onOpenReminderDispatches(ph.id)}
                                          data-testid={`evc-rm-dispatch-link-${ph.id}-${i}`}
                                        >
                                          {L.reminderDispatchLink}
                                        </Button>
                                      )}
                                      {!remindersReadOnly && (
                                        <>
                                          <Button
                                            type="button"
                                            variant="secondary"
                                            size="sm"
                                            className="evc-rm-edit-btn"
                                            aria-haspopup="dialog"
                                            onClick={() => setRmEdit({ pid: ph.id, rid: rm.id, from: rm.channels })}
                                            data-testid={`evc-rm-edit-${ph.id}-${i}`}
                                          >
                                            {L.reminderEdit}
                                          </Button>
                                          <button
                                            type="button"
                                            className="evc-rm-del"
                                            onClick={() => removeReminder(ph.id, rm.id)}
                                            title={L.reminderDelete}
                                            aria-label={L.reminderDelete}
                                            data-testid={`evc-rm-del-${ph.id}-${i}`}
                                          >
                                            {/* PW-2646 — 글자 «×» 대신 공용 선 아이콘(RULES 6). */}
                                            <CloseIcon size={12} />
                                          </button>
                                        </>
                                      )}
                                    </span>
                                  </div>
                                  {/* [pivit-work PW-2569] 날짜(D-) 오류도 패널을 닫으면 안 보인다 — 목록 줄에도 띄운다. */}
                                  {!reminderOffsetOk(rm) && (
                                    <div
                                      className="evc-rm-tgt-error"
                                      role="alert"
                                      data-testid={`evc-rm-row-offset-error-${ph.id}-${i}`}
                                    >
                                      {rm.offset === null || rm.offset === ''
                                        ? L.reminderOffsetRequired
                                        : fill(L.reminderOffsetRange, { min: REMINDER_OFFSET_MIN, max: REMINDER_OFFSET_MAX })}
                                    </div>
                                  )}
                                  {/* [PW-1066] 패널을 열지 않으면 모르는 채로 넘어가는 것 — 목록 줄에도 띄운다. */}
                                  {noRecipient && (
                                    <div
                                      className="evc-rm-tgt-error"
                                      data-testid={`evc-rm-row-no-recipient-${ph.id}-${i}`}
                                    >
                                      {L.reminderNoRecipientErr}
                                    </div>
                                  )}
                                  {beforeStart && L.reminderBeforeStartWarn && (
                                    <div
                                      className="evc-rm-tgt-error"
                                      data-testid={`evc-rm-before-start-${ph.id}-${i}`}
                                    >
                                      {L.reminderBeforeStartWarn}
                                    </div>
                                  )}
                                </div>
                                );
                              })}
                            </div>
                          )}
                          {remindersOf(ph.id).length > 0 && !remindersReadOnly && (
                            <button
                              type="button"
                              className="evc-rm-add"
                              onClick={() => addReminder(ph.id)}
                              data-testid={`evc-rm-add-${ph.id}`}
                            >
                              + {L.reminderAdd}
                            </button>
                          )}
                        </div>
                      )}
                      {/* [PW-441 §5.2.4] 여기서 **고르게 하지 않는다.** 고를 재료(항목·등급)는
                          2단계에만 있어서, 3단계에서 고르게 하면 또 왕복한다. 2단계에서 확정한
                          것을 읽기 전용으로 적기만 하고, 바꾸려면 2단계로 보낸다. */}
                      {enabled && rtype && (() => {
                        // [PW-1594] 확정 칸의 키는 단계 id 와 같다 — 하향 차수 단계는 그 차수 칸을 읽는다.
                        const row = confirmRowOf(ph.id);
                        return (
                          <div className={`evc-sched-tpl${row?.confirmed ? '' : ' is-unset'}`}>
                            {/* PW-2683 — 미확정이면 이름표까지 주황 띠 안으로(시안 admin_wizard-3 «템플릿 미확정» 띠 + 버튼). */}
                            {row?.confirmed && (
                              <span className="evc-field-label">
                                {L.appliedTemplate}{' '}
                                <StatusBadge className="evc-mode-badge">{L[REVIEW_TYPE_KEYS[rtype]]}</StatusBadge>
                              </span>
                            )}
                            {row?.confirmed ? (
                              <div
                                className="evc-sched-tpl-fixed"
                                data-testid={`evc-sched-tpl-${ph.id}`}
                              >
                                {/* 표기 «전체» 를 링크로 만들지 않는다 — 읽기 전용이라는 신호와
                                    어긋난다. 이동은 오른쪽 버튼으로만 (엣지 6). */}
                                <span className="evc-sched-tpl-name">
                                  {templateNameOf(row) || L.tplConfirmUnknown}
                                </span>
                                {row.archived && (
                                  <StatusBadge
                                    className="evc-mode-badge is-warn"
                                    data-testid={`evc-sched-tpl-archived-${ph.id}`}>
                                    {L.tplConfirmArchived}
                                  </StatusBadge>
                                )}
                                <button
                                  type="button"
                                  className="evc-btn is-ghost evc-sched-tpl-goto"
                                  onClick={() => goToTemplateStep(ph.id)}
                                  data-testid={`evc-sched-tpl-change-${ph.id}`}
                                >
                                  {L.tplConfirmGoChange}
                                </button>
                              </div>
                            ) : (
                              <div
                                className="evc-sched-tpl-unset"
                                data-testid={`evc-sched-tpl-unset-${ph.id}`}
                              >
                                {row?.vanished && (
                                  <span
                                    className="evc-sched-tpl-vanished"
                                    data-testid={`evc-sched-tpl-vanished-${ph.id}`}
                                  >
                                    <AlertIcon size={12} /> {L.tplVanished}
                                  </span>
                                )}
                                <span className="evc-sched-tpl-unset-text">
                                  {!row?.vanished && <AlertIcon size={13} />}
                                  <span className="evc-sched-tpl-unset-key">{L.appliedTemplate}</span>
                                  <StatusBadge className="evc-mode-badge">{L[REVIEW_TYPE_KEYS[rtype]]}</StatusBadge>
                                  <span>
                                    {fill(L.tplConfirmMissing, {
                                      type: row?.round ? row.shortLabel : L[REVIEW_TYPE_KEYS[rtype]],
                                    })}
                                  </span>
                                </span>
                                <button
                                  type="button"
                                  className="evc-btn is-ghost evc-sched-tpl-goto"
                                  onClick={() => goToTemplateStep(ph.id)}
                                  data-testid={`evc-sched-tpl-goto-${ph.id}`}
                                >
                                  {L.tplConfirmGoSet}
                                </button>
                              </div>
                            )}
                          </div>
                        );
                      })()}
                    </div>
                  );
                });
              })()}
              {schedPicker && (() => {
                /* PW-528 ② — 단계 «안»의 종료일도 그 단계 시작일을 하한으로 삼는다
                   (정책 §4.5 「종료일 min = 해당 단계 시작일」과 같은 규칙).
                   단계 «간» 겹침은 여전히 자유다 — 병렬 진행이 정상이라서다(§5.2.2). */
                const phaseStart = datePart(scheduleOf(schedPicker.phaseId).start);
                const bound =
                  schedPicker.field === 'end' && isIsoDate(phaseStart) ? phaseStart : null;
                const own = datePart(scheduleOf(schedPicker.phaseId)[schedPicker.field]);
                return (
                  <DatePicker
                    todaySelects
                    anchorRect={schedPicker.rect}
                    anchorEl={schedPicker.el}
                    key={monthKey(scheduleOf(schedPicker.phaseId)[schedPicker.field])}
                    selectedDate={isoToDate(scheduleOf(schedPicker.phaseId)[schedPicker.field])}
                    labels={pickerLabels}
                    minDate={bound ? isoToDate(bound) : undefined}
                    initialMonth={bound && !own ? isoToDate(bound) : undefined}
                    onSelect={(d) => {
                      pickSchedDate(schedPicker.phaseId, schedPicker.field, dateToIso(d));
                      setSchedPicker(null);
                    }}
                    onClose={() => setSchedPicker(null)}
                    onBlur={closeOnFocusOut(() => setSchedPicker(null), schedPicker?.el)}
                  />
                );
              })()}
            </div>
          )}

          {step === 3 && (
            <div className={`evc-wiz-panel is-form evc-tgt-panel${isSingleStep ? ' is-manage' : ''}`}>
              {/* PW-980 — 후보 명단을 못 받으면 「대상이 없다」로 읽히지 않게 말하고 다시 받게
                  한다. PW-1459 §5.5.5 부터 그 자리는 가운데 명단이다(아래). */}
              {/* PW-443 — 상단 「대상 범위」 탭 7종과 딸린 축 값 칩·개별 선택 명단을
                  제거했다. 모집단을 정하는 손잡이는 아래 「리뷰 & 조정」의 조직 트리
                  하나이고, 직급·직렬·직군·직책은 그 위의 필터가 흡수한다. 탭은 고를
                  때마다 아래 UI 를 통째로 갈아 끼우는, 이 화면에서 가장 동적인 부품이었다. */}
              {/* 제외 조건 필터 — 조직 트리가 정한 모집단 위에서 언제나 돈다. */}
                {targetEntity.on && (
                  <EvalTargetEntityRow
                    labels={L}
                    name={entityRadioName}
                    list={targetEntity.list}
                    counts={countByEntity(candidates.filter((c) => !isResignedStatus(c.employmentStatus)))}
                    isAll={targetEntity.isAll}
                    pickedIds={targetEntity.picked}
                    gone={targetEntity.gone && !openedManage}
                    locked={openedManage}
                    loading={legalEntitiesLoading}
                    error={legalEntitiesError}
                    onReload={onReloadLegalEntities}
                    onModeChange={pickEntityMode}
                    onToggle={toggleEntity}
                  />
                )}
                <div className="evc-excl-block" data-testid="evc-wiz-exclusions">
                  <span className="evc-field-label">{L.exclusionLabel}</span>
                  <p className="evc-wiz-hint">{L.exclusionHint}</p>
                  {ruleExclusionsError && (
                    /* PW-1049 — 누가 빠지는지는 서버가 판정한다. 못 받았으면 「해당 없음」처럼 보이지 않게 말한다. */
                    <div
                      className="evc-wiz-committee-error"
                      role="status"
                      data-testid="evc-wiz-excl-judge-error"
                    >
                      <span>
                        {L.exclusionJudgeLoadError ??
                          '누가 제외 조건에 걸리는지 불러오지 못해, 이 조건으로 빠져야 할 사람이 지금 빠지지 않고 있습니다.'}
                      </span>
                      {onReloadRuleExclusions && (
                        <button
                          type="button"
                          className="evc-wiz-committee-retry"
                          onClick={onReloadRuleExclusions}
                          data-testid="evc-wiz-excl-judge-retry"
                        >
                          {L.wizardCommitteeRetry ?? '다시 시도'}
                        </button>
                      )}
                    </div>
                  )}
                  {/* [PW-2076 §5.1-D W3-b] 퇴사자는 조건과 상관없이 늘 빠진다 — 숨겨 두면 «수동 제외»처럼
                      보였다. 끌 수 없는 고정 행으로 드러낸다. 넣어야 하면 제외 명단에서 ← 로 되돌린다. */}
                  <Checkbox
                    className="evl-promo-row"
                    inputClassName="dp-check-input"
                    checked
                    readOnly
                    disabled
                    title={
                      L.exclusionResignedFixedHint ??
                      '퇴사 처리된 사람은 평가를 쓸 수도 받을 수도 없어 늘 뺍니다. 꼭 넣어야 하면 오른쪽 제외 명단에서 ← 로 되돌리십시오.'
                    }
                    data-testid="evc-wiz-excl-resigned"
                  >
                    <ResignedFixedLabel
                      text={fill(
                        L.exclusionResignedFixed ?? '퇴사 처리된 구성원 · 항상 제외 · 해당 {{count}}명',
                        { count: resignedRuleCount },
                      )}
                    />
                  </Checkbox>
                  <Checkbox
                    className="evl-promo-row"
                    inputClassName="dp-check-input"
                    checked={excludeOnLeave}
                    disabled={targetAddLocked}
                    onChange={(e) => setExcludeOnLeave(e.target.checked)}
                    data-testid="evc-wiz-excl-leave"
                  >
                    <span>
                      <CheckGlyph size={14} className="evc-excl-chip-check" />
                      {L.exclusionOnLeave}
                    </span>
                  </Checkbox>
                  <Checkbox
                    className="evl-promo-row"
                    inputClassName="dp-check-input"
                    checked={excludeHireDate}
                    disabled={targetAddLocked}
                    onChange={(e) => setExcludeHireDate(e.target.checked)}
                    data-testid="evc-wiz-excl-hiredate"
                  >
                    <span>
                      <CheckGlyph size={14} className="evc-excl-chip-check" />
                      {L.exclusionHireDate}
                    </span>
                  </Checkbox>
                  {excludeHireDate && (
                    <div className="evc-excl-date">
                      <button
                        type="button"
                        className="evc-input evc-date-btn"
                        style={{ textAlign: 'left', cursor: targetAddLocked ? 'default' : 'pointer' }}
                        disabled={targetAddLocked}
                        onClick={(e) =>
                          setHirePicker({
                            rect: e.currentTarget.getBoundingClientRect(),
                            el: e.currentTarget,
                          })
                        }
                        data-testid="evc-wiz-excl-hiredate-ref"
                      >
                        {hireDateRef || (
                          <span style={{ opacity: 0.45 }}>YYYY-MM-DD</span>
                        )}
                      </button>
                      {/* PW-1887 — 하나만 고르는 칸이라 공용 세그먼트 버튼. */}
                      <SegmentedControl
                        ariaLabel={L.exclusionAfter}
                        value={hireDateDirection}
                        onChange={setHireDateDirection}
                        items={[
                          { value: 'after', label: L.exclusionAfter, testId: 'evc-wiz-excl-dir-after', disabled: targetAddLocked && hireDateDirection !== 'after' },
                          { value: 'before', label: L.exclusionBefore, testId: 'evc-wiz-excl-dir-before', disabled: targetAddLocked && hireDateDirection !== 'before' },
                        ]}
                      />
                    </div>
                  )}
                  {/* 발령 이력 기반 — 현재 값이 아니라 '언제 바뀌었나'를 본다. */}
                  <Checkbox
                    className="evl-promo-row"
                    inputClassName="dp-check-input"
                    checked={excludeRoleChange}
                    disabled={targetAddLocked}
                    onChange={(e) => setExcludeRoleChange(e.target.checked)}
                    data-testid="evc-wiz-excl-rolechange"
                  >
                    <span>
                      <CheckGlyph size={14} className="evc-excl-chip-check" />
                      {L.exclusionRoleChange}
                    </span>
                  </Checkbox>
                  <Checkbox
                    className="evl-promo-row"
                    inputClassName="dp-check-input"
                    checked={excludePromotion}
                    disabled={targetAddLocked}
                    onChange={(e) => setExcludePromotion(e.target.checked)}
                    data-testid="evc-wiz-excl-promotion"
                  >
                    <span>
                      <CheckGlyph size={14} className="evc-excl-chip-check" />
                      {L.exclusionPromotion}
                    </span>
                  </Checkbox>
                  {excludePromotion && (
                    <div className="evc-excl-date">
                      <button
                        type="button"
                        className="evc-input evc-date-btn"
                        style={{ textAlign: 'left', cursor: targetAddLocked ? 'default' : 'pointer' }}
                        disabled={targetAddLocked}
                        onClick={(e) =>
                          setPromotionPicker({
                            rect: e.currentTarget.getBoundingClientRect(),
                            el: e.currentTarget,
                          })
                        }
                        data-testid="evc-wiz-excl-promotion-ref"
                      >
                        {promotionRef || (
                          <span style={{ opacity: 0.45 }}>YYYY-MM-DD</span>
                        )}
                      </button>
                      {/* PW-1887 — 하나만 고르는 칸이라 공용 세그먼트 버튼. */}
                      <SegmentedControl
                        ariaLabel={L.exclusionPromotedAfter}
                        value={promotionDirection}
                        onChange={setPromotionDirection}
                        items={[
                          { value: 'after', label: L.exclusionPromotedAfter, testId: 'evc-wiz-excl-promo-dir-after', disabled: targetAddLocked && promotionDirection !== 'after' },
                          { value: 'before', label: L.exclusionPromotedBefore, testId: 'evc-wiz-excl-promo-dir-before', disabled: targetAddLocked && promotionDirection !== 'before' },
                        ]}
                      />
                    </div>
                  )}
                  {(excludeRoleChange || excludePromotion) &&
                    (appointmentChangesError ? (
                      /* PW-980 — 못 불러온 것을 「이력 없음」으로 말하지 않는다. */
                      <div
                        className="evc-wiz-committee-error"
                        role="status"
                        data-testid="evc-wiz-excl-history-error"
                      >
                        <span>
                          {L.exclusionHistoryLoadError ??
                            '발령 이력을 불러오지 못해 이 규칙이 아무도 빼지 못하고 있습니다.'}
                        </span>
                        {onReloadAppointmentChanges && (
                          <button
                            type="button"
                            className="evc-wiz-committee-retry"
                            onClick={onReloadAppointmentChanges}
                            data-testid="evc-wiz-excl-history-retry"
                          >
                            {L.wizardCommitteeRetry ?? '다시 시도'}
                          </button>
                        )}
                      </div>
                    ) : (
                      appointmentChanges.length === 0 && (
                        <p
                          className="evc-wiz-warn"
                          data-testid="evc-wiz-excl-no-history"
                        >
                          {L.exclusionNoHistory}
                        </p>
                      )
                    ))}
                  {/* §5.3.1 15번 (v2.46) — 고용유형. **날짜가 아닌 첫 조건**이라 날짜
                      자리에 값 체크가 선다. 조건(규칙)과 필터+일괄(수동)의 갈림은 E21 —
                      「인턴은 평가하지 않는다」 같은 정책은 여기, 이번 사이클만의 예외는
                      아래 명단에서 필터로 좁혀 「보이는 N명 제외」로. */}
                  <Checkbox
                    className="evl-promo-row"
                    inputClassName="dp-check-input" title={L.exclusionEmploymentTypeHint}
                    checked={excludeEmploymentType}
                    disabled={targetAddLocked}
                    onChange={(e) => setExcludeEmploymentType(e.target.checked)}
                    data-testid="evc-wiz-excl-employment"
                  >
                    <span>
                      <CheckGlyph size={14} className="evc-excl-chip-check" />
                      {L.exclusionEmploymentType}
                    </span>
                  </Checkbox>
                  {excludeEmploymentType && (
                    <div className="evc-excl-date" data-testid="evc-wiz-excl-employment-values">
                      {/* PW-1887 — 여럿 고르는 칸이라 공용 체크박스. */}
                      <div className="evc-check-row evc-excl-values">
                        {employmentTypeOptions.length === 0 ? (
                          <span className="evc-wiz-hint">
                            {L.targetFilterNoValues}
                          </span>
                        ) : (
                          employmentTypeOptions.map((v) => (
                            <Checkbox
                              key={v}
                              checked={employmentTypeValues.includes(v)}
                              disabled={targetAddLocked}
                              label={optionName('employmentType', v)}
                              onChange={() =>
                                setEmploymentTypeValues((prev) =>
                                  prev.includes(v)
                                    ? prev.filter((x) => x !== v)
                                    : [...prev, v],
                                )
                              }
                              data-testid={`evc-wiz-excl-employment-${v}`}
                            />
                          ))
                        )}
                      </div>
                      {/* PW-1459 §5.3.1 — 무엇을 하는 조건인지 값 바로 뒤에 말한다. */}
                      <span className="evc-excl-suffix" data-testid="evc-wiz-excl-employment-suffix">
                        {L.exclusionEmploymentTypeSuffix}
                      </span>
                      <span
                        className="evc-wiz-hint"
                        data-testid="evc-wiz-excl-employment-count"
                      >
                        {fill(L.exclusionEmploymentTypeHit, {
                          count: employmentTypeHitCount,
                        })}
                      </span>
                    </div>
                  )}
                  {/* E20 — 값을 전부 고르면 아무도 안 남는다. 막지는 않는다. */}
                  {excludeEmploymentType && employmentTypeAllChecked && (
                    <p
                      className="evc-wiz-warn"
                      data-testid="evc-wiz-excl-employment-all"
                    >
                      {L.exclusionEmploymentTypeAll}
                    </p>
                  )}
                  {/* PW-1459 §5.9 — 불러온 설정에 있던, 이 회사에서 쓸 수 없는 조건. 적용하지 않는다. */}
                  {unsupportedRules.map((k) => (
                    <Tooltip key={k} content={L.exclusionUnsupported}>
                      <Checkbox
                        className="evl-promo-row"
                        inputClassName="dp-check-input"
                        checked={false}
                        disabled
                        onChange={() => {}}
                        data-testid={`evc-wiz-excl-unsupported-${k}`}
                      >
                        <span>{L.exclusionUnsupportedLabel}</span>
                      </Checkbox>
                    </Tooltip>
                  ))}
                  {/* PW-1459 E4 — 조건이 바뀌어도 사람이 직접 옮긴 것은 그대로다. */}
                  {showManualKept && (
                    <p className="evc-wiz-hint" data-testid="evc-wiz-manual-kept">
                      <InfoIcon size={12} />{' '}
                      {fill(L.targetManualKeptNotice, { count: manualAdjustCount })}
                    </p>
                  )}
                </div>

              {/* ── 「리뷰 & 조정」 [PW-443] ─────────────────────────────────────────
                  제외 조건이 만든 결과를 같은 화면에서 사람 단위로 확정한다.
                  좌 조직 트리(모집단) / 중앙 부서·팀 그룹 명단 / 우 제외 패널 3분할. */}
              <div className="evc-review-block" data-testid="evc-wiz-review-adjust">
                <div className="evc-review-head">
                  <span className="evc-field-label">{L.targetReviewLabel}</span>
                  {/* ① 3값 카운터 — 필터·검색에 흔들리지 않는다. N − K = M 이 항상 성립한다.
                      「조직을 좁혀서 준 것」과 「사람을 빼서 준 것」은 다른 조작이라
                      한 값으로 합치면 어느 쪽이 줄였는지 알 수 없다. */}
                  {/* 경고 틴트는 「조직은 골랐는데 대상이 0명」일 때만 켠다 — 조직 미선택은
                      아직 아무것도 정하지 않은 상태이지 잘못된 상태가 아니다. */}
                  <span
                    className={`evc-review-counter${
                      targetZeroWarn(targetCount) ? ' is-warn' : ''
                    }`}
                    data-testid="evc-wiz-target-summary"
                  >
                    {fill(L.targetCounter, {
                      scoped: scopedCandidates.length,
                      target: targetCount,
                      excluded: excludedMembers.length,
                    })}
                  </span>
                </div>
                {/* 화면 모양 — 원본 cycle-wizard-step4.html 요약 수치 줄(선택 조직 · 대상 · 제외 · 하향 평가자). 같은 세 값을 칸으로 나눠 적는다. */}
                {isPage && (
                  <div className="evc-s4-figures" data-testid="evc-wiz-s4-figures">
                    <div className="evc-s4-figure">
                      <span>{L.s4FigureScoped}</span>
                      <b>{fill(L.targetSummaryValue, { count: scopedCandidates.length })}</b>
                    </div>
                    <div className="evc-s4-figure">
                      <span>{L.s4FigureTarget}</span>
                      <b>{fill(L.targetSummaryValue, { count: targetCount })}</b>
                    </div>
                    <div className="evc-s4-figure">
                      <span>{L.s4FigureExcluded}</span>
                      <b>{fill(L.targetSummaryValue, { count: excludedMembers.length })}</b>
                    </div>
                    {leaderSectionOn && (
                      <div className="evc-s4-figure">
                        <span>{L.leaderAsgTitle}</span>
                        <b>{leaderConfirmed ? L.s4FigureLeaderDone : L.leaderAsgSummaryUnconfirmed}</b>
                      </div>
                    )}
                  </div>
                )}
                {targetZeroWarn(targetCount) && (
                  <p className="evc-wiz-warn" data-testid="evc-wiz-target-zero">
                    {L.targetMinOne}
                  </p>
                )}

                {/* ② 검색줄 — 이름 검색 · 필터 버튼 · 활성 칩 · 초기화 */}
                <div className="evc-review-searchbar">
                  <div className="evc-review-search">
                    <span className="evc-review-search-icon">
                      <SearchIcon size={14} />
                    </span>
                    <TextInput
                      className="evc-input"
                      value={reviewQuery}
                      onChange={(e) => setReviewQuery(e.target.value)}
                      placeholder={L.targetSearchName}
                      aria-label={L.targetSearchName}
                      data-testid="evc-wiz-review-search"
                    />
                    {reviewQuery && (
                      <button
                        type="button"
                        className="evc-review-search-clear"
                        onClick={() => setReviewQuery('')}
                        aria-label={L.targetFilterReset}
                        data-testid="evc-wiz-review-search-clear"
                      >
                        <CloseIcon size={12} />
                      </button>
                    )}
                  </div>
                  <div className="evc-filter-anchor">
                    <button
                      type="button"
                      className={`evc-filter-btn${activeFilterCount > 0 ? ' is-on' : ''}`}
                      onClick={() => setFilterOpen((o) => !o)}
                      aria-expanded={filterOpen}
                      data-testid="evc-wiz-filter-btn"
                    >
                      <FilterIcon size={13} />
                      <span>{L.targetFilter}</span>
                      {activeFilterCount > 0 && (
                        <span
                          className="evc-filter-btn-n"
                          data-testid="evc-wiz-filter-count"
                        >
                          {activeFilterCount}
                        </span>
                      )}
                      <CaretIcon size={11} open={filterOpen} />
                    </button>
                    {filterOpen && (
                      <ReviewFilterPopover
                        labels={L}
                        axes={reviewAxes}
                        applied={reviewFilters}
                        valuesOf={axisValuesFor}
                        labelOf={axisLabelFor}
                        countsOf={axisCountsFor}
                        onApply={(draft) => {
                          setReviewFilters(draft);
                          setFilterOpen(false);
                        }}
                        onClose={() => setFilterOpen(false)}
                      />
                    )}
                  </div>
                  {/* 규칙 11 — 조직 초점도 필터와 같은 층이라 같은 자리에 칩으로 선다. */}
                  {orgFocus && (
                    <Chip
                      data-testid="evc-wiz-focus-chip"
                      onRemove={() => setOrgFocus(null)}
                      removeLabel={fill(L.targetFilterChipRemove, {
                        axis: L.targetOrgFocusAxis,
                      })}
                      removeProps={{ 'data-testid': 'evc-wiz-focus-chip-x' }}
                    >
                      {fill(L.targetFilterChip, {
                        axis: L.targetOrgFocusAxis,
                        value: focusName,
                      })}
                    </Chip>
                  )}
                  {filterChips.map((chip) => (
                    <Chip
                      key={chip.key}
                      data-testid={`evc-wiz-filter-chip-${chip.key}`}
                      onRemove={() =>
                        setReviewFilters((prev) => ({ ...prev, [chip.key]: [] }))
                      }
                      removeLabel={fill(L.targetFilterChipRemove, {
                        axis: chip.text,
                      })}
                      removeProps={{ 'data-testid': `evc-wiz-filter-chip-x-${chip.key}` }}
                    >
                      {chip.text}
                    </Chip>
                  ))}
                  {anyReviewFilter && (
                    <button
                      type="button"
                      className="evc-filter-reset"
                      onClick={clearReviewFilters}
                      data-testid="evc-wiz-filter-reset"
                    >
                      {L.targetFilterReset}
                    </button>
                  )}
                </div>

                {/* ③④⑤ 3분할 */}
                <div className="evc-review-split">
                  {/* ③ 조직 트리 — 부서 → 팀 2계층. 부분 선택 상태를 그린다. */}
                  <div className="evc-review-pane evc-org-tree" data-testid="evc-wiz-org-tree">
                    <div className="evc-review-pane-head">
                      <span className="evc-review-pane-title">{L.targetOrgTitle}</span>
                      <button
                        type="button"
                        className="evc-review-pane-action"
                        onClick={() =>
                          setTreeCollapsed(new Set(orgTree.map((d) => d.id)))
                        }
                        data-testid="evc-wiz-org-collapse-all"
                      >
                        {L.targetOrgCollapseAll}
                      </button>
                    </div>
                    {/* PW-2683 — 조직이 수백 개면 트리를 내려 찾기 어렵다. 이름으로 거르고, 거르는 동안은 맞는 부서를 펼친다
                        (시안 admin_manage-peer-targets 〔많아질 때〕 «부서 찾기»). 체크는 거른 것과 상관없이 원래 부서 단위다. */}
                    {!targetsLoading && !orgUnitsError && orgTree.length > 0 && (
                      <label className="evc-review-pane-search">
                        <SearchIcon size={14} />
                        <input
                          value={orgTreeQuery}
                          onChange={(e) => setOrgTreeQuery(e.target.value)}
                          placeholder={L.targetOrgSearch ?? '부서 찾기'}
                          aria-label={L.targetOrgSearch ?? '부서 찾기'}
                          data-testid="evc-wiz-org-search"
                        />
                      </label>
                    )}
                    <div className="evc-review-pane-body">
                      {/* PW-1459 §5.5.5 — 오기 전엔 자리 표시, 못 받으면 그 자리에서 다시 시도.
                          조직만 실패하면 명단은 그대로 둔다(부분 실패를 전체 실패로 만들지 않는다). */}
                      {targetsLoading ? (
                        <div data-testid="evc-wiz-org-skeleton">
                          {Array.from({ length: 6 }, (_, i) => (
                            <Skeleton key={i} height={44} radius="var(--radius-md)" />
                          ))}
                        </div>
                      ) : orgUnitsError ? (
                        <div className="evc-review-empty" data-testid="evc-wiz-org-error">
                          <p>{L.targetOrgLoadError}</p>
                          {onReloadOrgUnits && (
                            <button
                              type="button"
                              className="evc-filter-reset"
                              onClick={onReloadOrgUnits}
                              data-testid="evc-wiz-org-retry"
                            >
                              {L.wizardCommitteeRetry ?? '다시 시도'}
                            </button>
                          )}
                        </div>
                      ) : (
                      <>
                      <div className="evc-org-row is-root">
                        <span className="evc-org-caret" />
                        <TriCheck
                          state={rootState}
                          label={L.targetOrgAll}
                          disabled={allUnitIds.length === 0 || orgCheckBlocked(allUnitIds)}
                          onToggle={() => toggleUnits(allUnitIds, rootState !== 'on')}
                        />
                        <button
                          type="button"
                          className="evc-org-name evc-org-name-btn"
                          onClick={() => setOrgFocus(null)}
                          data-testid="evc-wiz-org-focus-all"
                        >
                          {L.targetOrgAll}
                        </button>
                        <span className="evc-org-n">{population.length}</span>
                      </div>
                      {entityNodes
                        ? entityNodes.map(renderEntityNode)
                        : shownOrgTree.map(renderOrgDept)}
                      {/* 소속이 없는 사람도 고를 수 있어야 한다 — 노드가 없으면
                          그 사람은 어떤 조직에도 안 걸려 대상이 될 방법 자체가 없다. */}
                      {orgTreeQuery.trim() && shownOrgTree.length === 0 && (
                        <p className="evc-review-empty" data-testid="evc-wiz-org-search-empty">
                          {fill(L.wizardValueSearchEmpty ?? '', { query: orgTreeQuery.trim() })}
                        </p>
                      )}
                      {hasUnassigned && !orgTreeQuery.trim() && (
                        <div className={`evc-org-row is-dept${unitLocked(UNASSIGNED_ORG_ID) ? ' is-off' : ''}`} data-testid="evc-wiz-org-unassigned">
                          <span className="evc-org-caret" />
                          <TriCheck
                            state={orgSelShown.has(UNASSIGNED_ORG_ID) ? 'on' : 'off'}
                            label={L.targetOrgUnassigned}
                            disabled={unitLocked(UNASSIGNED_ORG_ID) || orgCheckBlocked([UNASSIGNED_ORG_ID])}
                            onToggle={() =>
                              toggleUnits(
                                [UNASSIGNED_ORG_ID],
                                !orgSel.has(UNASSIGNED_ORG_ID),
                              )
                            }
                          />
                          <Tooltip content={fill(L.targetOrgFocusHint, {
                              name: L.targetOrgUnassigned,
                            })}>
                            <button
                              type="button"
                              className={`evc-org-name evc-org-name-btn${
                                orgFocus === UNASSIGNED_ORG_ID ? ' is-focused' : ''
                              }`}
                              aria-pressed={orgFocus === UNASSIGNED_ORG_ID}
                              onClick={() => toggleOrgFocus(UNASSIGNED_ORG_ID)}
                              data-testid={`evc-wiz-org-focus-${UNASSIGNED_ORG_ID}`}
                            >
                              {L.targetOrgUnassigned}
                            </button>
                          </Tooltip>
                          <span className="evc-org-n">{countOfUnit(UNASSIGNED_ORG_ID)}</span>
                        </div>
                      )}
                      </>
                      )}
                    </div>
                    <div className="evc-review-pane-foot" data-testid="evc-wiz-org-summary">
                      {fill(L.targetOrgSelected, {
                        orgs: orgSelShown.size,
                        count: scopedCandidates.length,
                      })}
                    </div>
                  </div>

                  {/* ④ 대상 명단 — 부서·팀 그룹. 일괄은 «지금 보이는 것» 에만 걸린다. */}
                  <div className="evc-review-pane evc-review-roster">
                    <div className="evc-review-pane-head">
                      <span className="evc-review-pane-title">
                        {fill(L.targetReviewIncluded, { count: targetCount })}
                        {/* PW-2716 — 빈 사람만 볼 때는 몇 명이 보이는지 머리에 적는다(시안 «118명 · 40명 표시 중»). */}
                        {missingOnlyOn &&
                          L.targetReviewShowing &&
                          ` · ${fill(L.targetReviewShowing, { count: visibleTargets.length })}`}
                      </span>
                      {/* 규칙 4 (v2.46) — 일괄은 원래 «보이는 것»에만 걸렸는데 버튼이 그
                          사실을 말하지 않았다. 좁혀져 있으면 몇 명에게 걸리는지를 라벨에
                          박는다 — 그래야 「필터로 좁힌 뒤 한 번에 빼기」가 눈에 보인다. */}
                      {visibleTargets.length > 0 && !unjoinedLoading && (
                        <button
                          type="button"
                          className="evc-review-pane-action"
                          onClick={() => moveMany(visibleTargets, true)}
                          data-testid="evc-wiz-exclude-all"
                        >
                          {/* PW-2716 (커트 11-11) — 빈 사람만 볼 때는 «N명 모두 제외». 보이는 사람만 빠진다. */}
                          {missingOnlyOn && L.targetExcludeShownAll
                            ? fill(L.targetExcludeShownAll, { count: visibleTargets.length })
                            : anyReviewFilter
                              ? fill(L.targetExcludeVisible, {
                                  count: visibleTargets.length,
                                })
                              : L.targetExcludeAll}
                        </button>
                      )}
                    </div>
                    {missingTargets.length > 0 && L.targetMissingSummary && (
                      <MissingTargetsNote
                        count={missingTargets.length}
                        summary={L.targetMissingSummary}
                        onlyLabel={L.targetMissingOnly}
                        on={missingOnlyOn}
                        onToggle={() => setMissingOnly(!missingOnlyOn)}
                      />
                    )}
                    {unjoinedError && !candidatesError && (
                      <div
                        className="evc-wiz-soft-warn is-flat evc-tgt-missing"
                        role="status"
                        data-testid="evc-wiz-unjoined-error"
                      >
                        <span className="evc-tgt-missing-text">
                          <AlertIcon size={13} />
                          <span>
                            {L.targetUnjoinedLoadError}{' '}
                            <Button
                              className="evc-link-btn evc-wiz-names-more"
                              onClick={onReloadUnjoined}
                              data-testid="evc-wiz-unjoined-retry"
                            >
                              {L.summarySmallTeamRetry}
                            </Button>
                          </span>
                        </span>
                      </div>
                    )}
                    {unjoinedTargets.length > 0 && L.targetUnjoinedTitle && (
                      <UnjoinedTargetsNote
                        people={unjoinedTargets}
                        title={L.targetUnjoinedTitle}
                        sub={L.targetUnjoinedSub}
                        moreLabel={L.namesMore ?? '외 {{count}}명'}
                        lessLabel={L.namesLess ?? '접기'}
                      />
                    )}
                    <div
                      className="evc-review-pane-body"
                      onScroll={onRosterScroll}
                      data-testid="evc-wiz-roster-body"
                    >
                      {targetsLoading || (unjoinedLoading && !candidatesError) ? (
                        <div data-testid="evc-wiz-roster-skeleton">
                          {[0, 1].map((g) => (
                            <div key={g}>
                              {Array.from({ length: 6 }, (_, i) => (
                                <Skeleton key={i} height={44} radius="var(--radius-md)" />
                              ))}
                            </div>
                          ))}
                        </div>
                      ) : candidatesError ? (
                        /* PW-1459 §5.5.5 — 명단을 못 받았다는 말은 명단 자리에서 한다. */
                        <div
                          className="evc-review-empty"
                          role="status"
                          data-testid="evc-wiz-candidates-error"
                        >
                          <p>{L.targetCandidatesLoadError}</p>
                          {onReloadCandidates && (
                            <button
                              type="button"
                              className="evc-filter-reset"
                              onClick={onReloadCandidates}
                              data-testid="evc-wiz-candidates-retry"
                            >
                              {L.wizardCommitteeRetry ?? '다시 시도'}
                            </button>
                          )}
                        </div>
                      ) : entityUnpicked ? (
                        <p className="evc-review-empty" data-testid="evc-wiz-pick-entity">
                          {L.targetEntityPickOne}
                        </p>
                      ) : entityEmpty ? (
                        <p className="evc-review-empty" data-testid="evc-wiz-entity-no-member">
                          {L.targetEntityNoMember}
                        </p>
                      ) : focusOffTarget ? (
                        /* E16 — 「필터 결과 0명」과 문구를 가른다. 원인이 다르고
                           처방도 다르다(초기화가 아니라 「대상에 포함」이다). */
                        <div
                          className="evc-review-empty"
                          data-testid="evc-wiz-focus-off-target"
                        >
                          <p>{fill(L.targetFocusOffTarget, { name: focusName })}</p>
                          {/* PW-3945 — 대상 법인 밖 조직은 넣을 수 없어 단추를 두지 않는다. */}
                          {focusOpenUnits.length > 0 && (
                            <Button
                              className="evc-filter-reset"
                              onClick={() => toggleUnits(focusOpenUnits, true)}
                              data-testid="evc-wiz-focus-include"
                            >
                              {L.targetFocusInclude}
                            </Button>
                          )}
                        </div>
                      ) : orgUnitsError && scopedCandidates.length === 0 ? (
                        /* PW-1459 — 조직을 못 불러와 고른 조직을 맞출 수 없다. 「조직을 선택하세요」는
                           고를 트리가 없는 자리에서 할 수 없는 일을 시킨다. */
                        <div className="evc-review-empty" data-testid="evc-wiz-roster-org-error">
                          <p>{L.targetOrgLoadError}</p>
                          {onReloadOrgUnits && (
                            <button
                              type="button"
                              className="evc-filter-reset"
                              onClick={onReloadOrgUnits}
                            >
                              {L.wizardCommitteeRetry ?? '다시 시도'}
                            </button>
                          )}
                        </div>
                      ) : scopedCandidates.length === 0 ? (
                        <p className="evc-review-empty" data-testid="evc-wiz-pick-org">
                          {L.targetPickOrg}
                        </p>
                      ) : visibleTargets.length === 0 ? (
                        /* 「대상이 없다」고 말하지 않는다 — 조직 선택은 그대로이고
                           지금 안 보일 뿐이다. */
                        <div className="evc-review-empty" data-testid="evc-wiz-filter-noresult">
                          <p>{L.targetFilterNoResult}</p>
                          <button
                            type="button"
                            className="evc-filter-reset"
                            onClick={clearReviewFilters}
                          >
                            {L.targetFilterReset}
                          </button>
                        </div>
                      ) : (
                        reviewGroups.map((g) => {
                          const open = !groupCollapsed.has(g.id);
                          const head = (
                              <div className="evc-roster-group-head">
                                <button
                                  type="button"
                                  className="evc-org-caret"
                                  onClick={() =>
                                    setGroupCollapsed((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(g.id)) next.delete(g.id);
                                      else next.add(g.id);
                                      return next;
                                    })
                                  }
                                  aria-label={fill(L.targetToggleNode, {
                                    name: g.label,
                                  })}
                                  aria-expanded={open}
                                  data-testid={`evc-wiz-group-caret-${g.id}`}
                                >
                                  <CaretIcon size={12} open={open} />
                                </button>
                                <span className="evc-roster-group-name">{g.label}</span>
                                <span className="evc-org-n">
                                  {/* PW-2716 — 빈 사람만 볼 때는 «보이는 수 / 그 부서 대상 수»(시안 «8명 / 48명»). */}
                                  {missingOnlyOn && L.targetGroupCountOf
                                    ? fill(L.targetGroupCountOf, { shown: g.members.length, count: g.total })
                                    : fill(L.targetGroupCount, { count: g.members.length })}
                                </span>
                                <button
                                  type="button"
                                  className="evc-roster-move is-out"
                                  onClick={() => moveMany(g.members, true)}
                                  aria-label={L.targetReviewExcludeOne}
                                  data-testid={`evc-wiz-group-exclude-${g.id}`}
                                >
                                  {L.targetMoveOut}
                                </button>
                              </div>
                          );
                          if (!rosterVirtual) {
                            return (
                              <div key={g.id}>
                                {head}
                                {open && g.members.map(renderRosterRow)}
                              </div>
                            );
                          }
                          /* PW-1459 E12 — 100명이 넘으면 보이는 창(앞뒤 여유 포함)에 걸친 그룹·행만
                             그린다. 나머지 자리는 같은 높이의 빈 칸이 지켜 스크롤 길이가 그대로다. */
                          const top = rosterGroupTop.get(g.id) ?? 0;
                          const rows = open ? g.members.length : 0;
                          const height = ROSTER_HEAD_H + rows * ROSTER_ROW_H;
                          const winTop = rosterScroll.top - ROSTER_OVERSCAN;
                          const winBottom = rosterScroll.top + rosterScroll.height + ROSTER_OVERSCAN;
                          if (top + height < winTop || top > winBottom) {
                            return (
                              <div
                                key={g.id}
                                style={{ height }}
                                data-testid={`evc-wiz-group-placeholder-${g.id}`}
                              />
                            );
                          }
                          const first = Math.max(
                            0,
                            Math.floor((winTop - top - ROSTER_HEAD_H) / ROSTER_ROW_H),
                          );
                          const last = Math.min(
                            rows,
                            Math.ceil((winBottom - top - ROSTER_HEAD_H) / ROSTER_ROW_H),
                          );
                          return (
                            <div key={g.id}>
                              {head}
                              {open && (
                                <>
                                  <div style={{ height: first * ROSTER_ROW_H }} />
                                  {g.members.slice(first, Math.max(first, last)).map(renderRosterRow)}
                                  <div style={{ height: (rows - Math.max(first, last)) * ROSTER_ROW_H }} />
                                </>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                    {/* PW-2323 — 캘리브레이션 뒤에는 저장된 명단 밖으로 늘어나는 되돌리기를 그리지 않는다(정책 §5.3.6). */}
                    {undoSnapshot &&
                      !(targetAddLocked && (!undoSnapshot.toExcluded || undoSnapshot.ids.some(restoreBlocked))) && (
                      <div className="evc-review-pane-foot is-right">
                        {/* [PW-2077 · 정책 §5.5.6 E2] 확인 창 대신 «몇 명을 옮겼는지»를 되돌리기 옆에 적는다
                            — 오픈 전이라 아무도 알림을 받지 않았고 한 번에 되돌릴 수 있다. */}
                        {undoSnapshot.count > 0 && (
                          <span className="evc-review-undo-note" data-testid="evc-wiz-undo-note">
                            {fill(
                              (undoSnapshot.toExcluded ? L.targetUndoExcluded : L.targetUndoIncluded) ?? '',
                              { count: undoSnapshot.count },
                            )}
                          </span>
                        )}
                        <button
                          type="button"
                          className="evc-review-undo"
                          onClick={undoMove}
                          data-testid="evc-wiz-undo"
                        >
                          <UndoIcon size={13} />
                          {L.targetUndo}
                        </button>
                      </div>
                    )}
                  </div>

                  {/* ⑤ 제외 패널 — 접히지 않는다. 「무엇을 뺐나」는 항상 보여야 한다. */}
                  <div className="evc-review-pane evc-review-excluded">
                    <div className="evc-review-pane-head">
                      {/* 규칙 12 — 헤더의 수는 «카운터 값» 이다. 필터가 걸려도 안 변한다.
                          제외가 없어지는 것이 아니라 지금 안 보일 뿐이다. */}
                      <span className="evc-review-pane-title">
                        {fill(L.targetReviewExcluded, { count: excludedMembers.length })}
                      </span>
                      {/* 규칙 12 (v2.46) — 되돌리는 쪽에도 일괄을 준다. 규칙으로 뺀 사람은
                          중앙 명단에 없어서, 이 버튼이 없으면 「인턴만 골라 되돌리기」를
                          할 자리가 없다(E18). */}
                      {visibleExcluded.length > 0 && !(targetAddLocked && bulkRestorableExcluded.length === 0) && (
                        <button
                          type="button"
                          className="evc-review-pane-action"
                          onClick={includeVisibleExcluded}
                          disabled={bulkRestorableExcluded.length === 0}
                          data-testid="evc-wiz-include-all"
                        >
                          {anyReviewFilter
                            ? fill(L.targetIncludeVisible, {
                                count: bulkRestorableExcluded.length,
                              })
                            : L.targetIncludeAll}
                        </button>
                      )}
                    </div>
                    <div className="evc-review-pane-body">
                      {excludedMembers.length === 0 ? (
                        <p className="evc-review-empty">{L.targetReviewNoExcluded}</p>
                      ) : visibleExcluded.length === 0 ? (
                        <p
                          className="evc-review-empty"
                          data-testid="evc-wiz-excluded-noresult"
                        >
                          {L.targetExcludedNoResult}
                        </p>
                      ) : (
                        visibleExcluded.map((c) => (
                          <div key={c.id} className="evc-excluded-row">
                            {!restoreBlocked(c.id) && (
                              <button
                                type="button"
                                className="evc-roster-move is-in"
                                onClick={() => includeOne(c.id)}
                                aria-label={L.targetReviewIncludeOne}
                                title={L.targetReviewIncludeOne}
                                data-testid={`evc-wiz-include-${c.id}`}
                              >
                                <ArrowLeftIcon size={13} />
                              </button>
                            )}
                            <span className="evc-excluded-who">
                              <span className="evc-roster-name">{c.name}</span>
                              {missingOf(c).jobLevel && (
                                <span className="evc-roster-missing">{' '}{L.targetMissingJobLevel}</span>
                              )}
                              {missingOf(c).hireDate && (
                                <span className="evc-roster-missing">{' '}{L.targetMissingHireDate}</span>
                              )}
                              {unjoinedMark(c)}
                              {targetEntity.on && c.legalEntity && (
                                <EntityBadge entity={c.legalEntity} className="evc-roster-entity" />
                              )}
                            </span>
                            {/* 사유는 되돌려도 지우지 않는다 — 사라지면 다음 사람이
                                「왜 이 사람만 포함인가」를 되짚을 수 없다.
                                규칙이 뺀 것과 사람이 뺀 것을 여기서 가른다. */}
                            <span
                              className={`evc-excluded-reason${
                                exclusionReasonOf(c.id) === 'manual' ? ' is-manual' : ''
                              }`}
                              data-testid={`evc-wiz-reason-${c.id}`}
                            >
                              {exclusionLabelOf(
                                exclusionOf(c.id) ?? { exclusionType: 'manual' },
                              )}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                    {hiddenExcludedCount > 0 && (
                      <div
                        className="evc-review-pane-foot"
                        data-testid="evc-wiz-excluded-hidden"
                      >
                        {fill(L.targetExcludedHidden, { count: hiddenExcludedCount })}
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* [PW-1594 · 정책 §5.13.4] ④ 하향 평가자 — 리뷰 & 조정 «아래». 하향 리뷰가 있으면 1차만
                  써도 그린다(평가자 없는 대상자를 오픈 전에 보이는 것은 1차 사이클에도 필요하다). 오픈 뒤
                  관리 화면에서는 그리지 않는다 — 그때 표는 진행 현황(§5.13.6)이 맡는다. */}
              {leaderSectionOn && (
                <div ref={leaderSectionRef}>
                  <EvalLeaderAssignmentSection
                    labels={L}
                    valueLabels={valueLabels}
                    rounds={roundsInUse}
                    rows={targetMembers.map((m) => ({
                      id: m.id,
                      name: m.name,
                      // PW-2066 · §5.13.10 — 보조 줄 `{팀} · {직책} · {직급}`(빈 값은 뺀다).
                      sub: [m.department, optionName('jobPosition', m.jobPosition), optionName('jobLevel', m.jobLevel)]
                        .filter(Boolean)
                        .join(' · '),
                      groupId: leaderGroupIdOf(m),
                      level: m.jobLevel || '',
                      subOrg: m.department || '',
                    }))}
                    cells={leaderCells}
                    concurrentCells={leaderConcurrent}
                    onConcurrentToggle={toggleLeaderConcurrent}
                    warningsByCell={leaderWarningsAll}
                    groups={onConfirmLeaderAssignments ? leaderGroups : []}
                    groupStates={leaderGroupStates}
                    onConfirmGroup={(gid) => confirmLeaderGroups([gid])}
                    onConfirmRemaining={confirmRemainingLeaderGroups}
                    pendingFinal={leaderPendingFinal}
                    rules={leaderRules}
                    onRulesChange={setLeaderRules}
                    loadLimit={leaderLoadLimit}
                    onLoadLimitChange={setLeaderLoadLimit}
                    ruleOptions={leaderRuleOptions}
                    unitLabelOf={leaderUnitLabelOf}
                    vacantUnits={leaderVacantUnits}
                    loadBy={leaderLoadBy}
                    people={leaderPeople}
                    roundDeadline={leaderRoundEnd}
                    personOf={leaderPersonOf}
                    status={leaderRecommendStatus}
                    onRetry={() => setLeaderReloadTick((n) => n + 1)}
                    confirm={leaderConfirmed ? leaderConfirm : null}
                    reconfirmReason={leaderReconfirmReason}
                    confirming={leaderConfirming}
                    onConfirm={onConfirmLeaderAssignments ? confirmLeader : undefined}
                    onAssign={assignLeader}
                    onSkip={skipLeader}
                    onRevert={revertLeader}
                    onBulk={bulkLeader}
                    topRoundEmpty={
                      !leaderConfirmed && topRoundHasNoRecommendation(leaderCells, roundsInUse)
                    }
                    formatStamp={stampMonthDayTime}
                  />
                </div>
              )}

              {/* [PW-2831 · 정책 §5.13.6 «위치»] 오픈 뒤 ④ 하향 평가자 — 진행 현황과 같은 표를 같은 자리(리뷰 & 조정 아래)에. */}
              {hasLeader && openedManage && openedLeaderAssignments && (
                <div className="evc-tgt-live-la" data-testid="evc-wiz-opened-leader">
                  {openedLeaderAssignments}
                </div>
              )}

              {hirePicker && (
                <DatePicker
                  todaySelects
                  anchorRect={hirePicker.rect}
                  anchorEl={hirePicker.el}
                  labels={pickerLabels}
                  selectedDate={isoToDate(hireDateRef)}
                  onSelect={(d) => {
                    setHireDateRef(dateToIso(d));
                    setHirePicker(null);
                  }}
                  onClose={() => setHirePicker(null)}
                />
              )}

              {promotionPicker && (
                <DatePicker
                  todaySelects
                  anchorRect={promotionPicker.rect}
                  anchorEl={promotionPicker.el}
                  labels={pickerLabels}
                  selectedDate={isoToDate(promotionRef)}
                  onSelect={(d) => {
                    setPromotionRef(dateToIso(d));
                    setPromotionPicker(null);
                  }}
                  onClose={() => setPromotionPicker(null)}
                />
              )}
            </div>
          )}

          {/* [PW-435 ④] 캘리브레이션을 끈 상태에서 이 단계에 직접 들어온 경우.
              위원회 설정은 **지우지 않는다** — 다시 켜면 그대로 살아난다. */}
          {step === 4 && !calibrationOn && (
            <div className="evc-wiz-panel">
              <div className="evc-wiz-skipped" data-testid="evc-wiz-committee-skipped">
                <p className="evc-wiz-skipped-title">{L.committeeSkippedTitle}</p>
                <p className="evc-wiz-skipped-body">{L.committeeSkippedBody}</p>
                <button
                  type="button"
                  className="evc-btn is-ghost"
                  onClick={() => goStep(SCHEDULE_STEP_INDEX)}
                  data-testid="evc-wiz-committee-skipped-back"
                >
                  {L.committeeSkippedBack}
                </button>
              </div>
            </div>
          )}
          {step === 4 && calibrationOn && committeeElsewhere && (
            <div className="evc-wiz-panel">
              <div
                className="evc-wiz-skipped"
                data-testid="evc-wiz-committee-elsewhere"
              >
                {committeeElsewhere.title && <p className="evc-wiz-skipped-title">{committeeElsewhere.title}</p>}
                {committeeElsewhere.body && <p className="evc-wiz-skipped-body">{committeeElsewhere.body}</p>}
                {committeeElsewhere.onAction && (
                  <button
                    type="button"
                    className="evc-btn is-ghost"
                    onClick={leaveForCommitteeElsewhere}
                    data-testid="evc-wiz-committee-elsewhere-action"
                  >
                    {committeeElsewhere.actionLabel}
                  </button>
                )}
              </div>
              {/* pivit-work PW-3743 후속 — 이 탭은 그 사이클 위원회를 읽기 전용 카드로만 보인다(입력 칸 · 추가 · 지우기 없음).
                  카드는 위자드 검토 단계의 요약 상자(.evc-wiz-review .evc-summary-card · 이름표 + 글) 모양을 쓴다. */}
              {committeeElsewhere.note && (
                <p className="evc-wiz-hint is-locked" data-testid="evc-wiz-committee-locked">{committeeElsewhere.note}</p>
              )}
              {Array.isArray(committeeElsewhere.cards) && committeeElsewhere.cards.length > 0 && (
                <div className="evc-wiz-review evc-wiz-elsewhere-cards" data-testid="evc-wiz-committee-readonly">
                  {committeeElsewhere.cards.map((c) => (
                    <section key={c.id} className="evc-summary-card" data-testid="evc-wiz-committee-readonly-card">
                      <h4 className="evc-wiz-elsewhere-title">{c.title}</h4>
                      {c.rows.map((r) => (
                        <div key={r.label} className="evc-summary-row">
                          <span>{r.label}</span>
                          <b>{r.value}</b>
                        </div>
                      ))}
                    </section>
                  ))}
                </div>
              )}
            </div>
          )}
          {step === 4 && calibrationOn && !committeeElsewhere && (
            <div className={`evc-wiz-panel evc-wiz-calibstep${isSingleStep ? ' is-manage' : ''}${isPage ? ' is-s5' : ''}`}>
              {/* 화면 모양 — 원본 cycle-wizard-step5.html 왼쪽 «캘리브레이션 (위원회)» 목록. 줄을 누르면 오른쪽 그 카드로 간다. */}
              {isPage && (
                <aside className="evc-s5-list" data-testid="evc-wiz-s5-list">
                  <div className="evc-s5-list-head">
                    <b>
                      {L.s5ListTitle}
                      <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />
                    </b>
                    {!committeeLocked && (
                      <button type="button" className="evc-btn is-ghost is-sm evcb-btn" onClick={addCommitteeCard}>
                        {L.wizardCalibAdd}
                      </button>
                    )}
                  </div>
                  <div className="evc-s5-items">
                  {committees.map((card, i) => {
                    const chair = committeeCandidates.find((m) => m.id === card.members[0]);
                    const done = isCommitteeCardComplete(card, committeeRosters[i]);
                    return (
                      <button
                        key={card.key}
                        type="button"
                        className={`evc-s5-item${(committeeSolo ? committeeShownKey : committeeSel) === card.key ? ' is-sel' : ''}`}
                        aria-current={committeeSolo && committeeShownKey === card.key ? 'true' : undefined}
                        onClick={() => {
                          setCommitteeSel(card.key);
                          document.getElementById(card.key)?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
                        }}
                        data-testid={`evc-wiz-s5-item-${i}`}
                      >
                        <span className="evc-s5-item-name">
                          {card.name.trim() || fill(L.wizardCalibCardUntitled, { n: i + 1 })}
                          {/* 한 장만 펴면 덜 채운 카드가 화면 밖에 있다 — 목록 줄에도 같은 딱지를 단다. */}
                          {committeeSolo && !done && (
                            <StatusBadge tone="warning">
                              {L.wizardCalibCardIncomplete ?? '미완성'}
                            </StatusBadge>
                          )}
                        </span>
                        <span className="evc-s5-item-meta">
                          {fill(L.s5ListMeta, { targets: committeeRosters[i]?.length ?? 0, members: card.members.length })}
                        </span>
                        {chair && <span className="evc-s5-item-chair">{fill(L.s5ListChair, { name: chair.name })}</span>}
                      </button>
                    );
                  })}
                  </div>
                </aside>
              )}
              {/* PW-822 — 잠겨도 «내용은 보인다». 입력은 fieldset 하나로 한꺼번에 막는다 —
                  단추마다 disabled 를 달면 새 단추가 생길 때 하나를 빠뜨린다. */}
              {committeeLocked && committeeLockedHint && (
                <p
                  className="evc-wiz-hint is-locked"
                  data-testid="evc-wiz-committee-locked"
                >
                  {committeeLockedHint}
                </p>
              )}
              <fieldset
                className="evc-wiz-committee-fieldset"
                disabled={committeeLocked}
                data-testid="evc-wiz-committee-fieldset"
              >
              {/* PW-1460 — 「위원회 구성」 체크는 없다. 위원회를 건너뛰는 길은 3단계에서
                  캘리브레이션 단계를 끄는 것 하나다(정책 §5.2.1). 체크로 끄면 캘리브레이션을
                  켠 사이클이 위원 없이 열렸다. */}
              {committeeDupRows.length > 0 && (
                <div className="evc-wiz-calib-alert is-dup" data-testid="evc-wiz-calib-dup">
                  <span>
                    <AlertIcon size={14} />{' '}
                    <b>
                      {fill(L.wizardCalibDupBanner ?? '대상자 중복 {{count}}명', {
                        count: committeeDupRows.length,
                      })}
                    </b>{' '}
                    {L.wizardCalibDupBannerHint ??
                      '1차 원칙상 캘리브레이션 간 대상자는 중복되지 않아야 합니다(중복 허용, 확인 필요).'}
                  </span>
                  <button
                    type="button"
                    className="evc-btn is-ghost"
                    onClick={() => setCommitteeDupOpen(true)}
                    data-testid="evc-wiz-calib-dup-open"
                  >
                    {L.wizardCalibDupView ?? '중복 인원 보기'}
                  </button>
                </div>
              )}
              {!committeeInScope ? null : incompleteCommitteeCount > 0 ? (
                <div className="evc-wiz-calib-alert is-error" data-testid="evc-wiz-calib-incomplete">
                  <AlertIcon size={16} />
                  <span className="evc-wiz-calib-alert-text">
                    {/* PW-2683 — 시안 admin_wizard-5: 앞 마디(«미완성 캘리브레이션 N개»)만 굵게, 끄는 길은 아랫줄 작은 글씨. 글은 그대로. */}
                    {(() => {
                      const text = fill(
                        L.wizardCalibIncomplete ??
                          '미완성 캘리브레이션 {{count}}개. 각 캘리브레이션에 제목 · 대상(1개 이상) · 참여 위원(1명 이상)을 모두 지정하세요.',
                        { count: incompleteCommitteeCount },
                      );
                      // PW-3479 — 첫 «. » 앞까지(마침표 포함)를 굵게. 없으면 통째로 보통 글씨.
                      const dot = text.indexOf('. ');
                      const cut = dot > 0 ? dot + 1 : -1;
                      return cut > 0 ? (
                        <>
                          <b>{text.slice(0, cut)}</b>
                          {text.slice(cut)}
                        </>
                      ) : (
                        text
                      );
                    })()}{' '}
                    {/* [PW-2076 §5.1-D W2-c] [다음]은 열려 있으니 끄는 길을 여기서 알린다. */}
                    <span className="evc-wiz-calib-alert-sub">
                      {L.wizardCalibTurnOffHint ??
                        '캘리브레이션을 쓰지 않으시면 3단계(단계별 일정)에서 끌 수 있습니다.'}
                      {/* PW-2646 — 맨 위 안내는 완료 줄 ⓘ 로 옮겼다. 아직 미완성일 때도 같은 ⓘ 가 있어야 읽힌다. */}
                      <EvalHintTip text={L.wizardCalibDoneHint} testId="evc-wiz-calib-incomplete-tip" />
                    </span>
                  </span>
                  <button
                    type="button"
                    className="evc-btn is-ghost"
                    onClick={() => goStep(2, { exact: true })}
                    data-testid="evc-wiz-calib-go-schedule"
                  >
                    {L.wizardCalibGoSchedule ?? '3단계로 이동'}
                  </button>
                </div>
              ) : (
                <div className="evc-wiz-calib-alert is-done" data-testid="evc-wiz-calib-done">
                  <span>
                    <CheckCircleIcon size={14} />{' '}
                    {fill(L.wizardCalibDone ?? '캘리브레이션 {{count}}개 설정 완료', {
                      count: committees.length,
                    })}
                    {/* PW-2646 — 맨 위 안내와 권한 설명(정책 §7.A)은 완료 줄 ⓘ 로 */}
                    <EvalHintTip text={L.wizardCalibDoneHint} testId="evc-wiz-calib-done-tip" />
                  </span>
                  {/* 정책 §7.A-1 — 어느 캘리브레이션에도 안 든 대상은 막지 않고 알리기만 한다. */}
                  {uncoveredCommitteeLabels.length > 0 && (
                    <span className="evc-wiz-calib-uncovered" data-testid="evc-wiz-calib-uncovered">
                      {fill(
                        L.wizardCalibUncovered ??
                          '아직 어느 캘리브레이션에도 없는 대상: {{labels}}',
                        { labels: uncoveredCommitteeLabels.slice(0, UNCOVERED_LABEL_FOLD).join(', ') },
                      )}
                      {/* 2026-12-09 — 팀이 100개를 넘는 회사에서는 묶음이 수백 개라 안내가 화면 한 장을 덮었다. 앞의 몇 개만 적고 나머지는 수로. */}
                      {uncoveredCommitteeLabels.length > UNCOVERED_LABEL_FOLD &&
                        fill(L.wizardCalibUncoveredMore ?? ' 외 {{count}}개 묶음', {
                          count: uncoveredCommitteeLabels.length - UNCOVERED_LABEL_FOLD,
                        })}
                    </span>
                  )}
                </div>
              )}
              {committees.map((card, i) => (committeeSolo && card.key !== committeeShownKey ? null : (
                <CommitteeCardSlot
                  key={card.key}
                  source={committeeSource}
                  memberIds={committees.flatMap((c) => c.members)}
                  index={i}
                  card={card}
                  page={isPage}
                  onUpdate={(fn) => updateCommitteeCard(card.key, fn)}
                  /* 마지막 한 장은 지울 수 없다(정책 §7.A-1 최소 1개). 잠긴 단계도 못 지운다. */
                  onRemove={
                    committees.length > 1 && !committeeLocked
                      ? () => removeCommitteeCard(card.key)
                      : null
                  }
                  labels={L}
                  targetMembers={targetMembers}
                  rosterPool={candidates}
                  deptOptions={committeeDeptOptions}
                  levelOptions={committeeLevelOptions}
                  committeeCandidates={committeeCandidates}
                  locked={committeeLocked}
                  pickerLabels={pickerLabels}
                  calibrationEnd={scheduleOf('calibration')?.end ?? ''}
                  committeeCandidatesLoading={committeeCandidatesLoading}
                  committeeCandidatesError={committeeCandidatesError}
                  onReloadCommitteeCandidates={onReloadCommitteeCandidates}
                  committeeLeaderChains={committeeLeaderChains}
                  dupIds={committeeDupIds}
                  optionName={optionName}
                  complete={isCommitteeCardComplete(card, committeeRosters[i])}
                />
              )))}
              {!committeeLocked && (
                /* 2026-12-09 «점선 테두리 상자 버튼 금지» — 표준 Button 으로. */
                <Button
                  variant="secondary"
                  size="sm"
                  className="evc-wiz-calib-add"
                  onClick={addCommitteeCard}
                  data-testid="evc-wiz-calib-add"
                >
                  {L.wizardCalibAdd ?? '+ 캘리브레이션 추가'}
                </Button>
              )}
              </fieldset>
            </div>
          )}

          {step === 5 && (
            <div className={`evc-wiz-panel evc-wiz-review${isPage ? ' is-s6' : ''}`}>
              {/* 화면 모양 — 원본 cycle-wizard-step6.html 왼쪽 «확인 목록» 판: 막히는 일 한 줄씩(빨간 ! + 고치러 가는 버튼),
                  다 된 일은 초록 ✓, 아래 «오픈 전 확인사항». 막힌 사유는 이 판이 말하므로 위쪽 빨간 띠는 그리지 않는다. */}
              {isPage && (
                  <section className="evc-s6-checks" data-testid="evc-wiz-s6-checks">
                    <div className="evc-s6-head">
                      <p className="evc-s6-title">
                        {s6Blocked
                          ? L.s6TitleBlocked
                          : L.s6TitleReady}
                      </p>
                      <p className="evc-s1-line">{L.s6TitleSub}</p>
                    </div>
                    {s6Checks.map((c) => (
                      <div key={c.key} className={`evc-s6-row${c.bad ? ' is-bad' : ''}`} data-testid={`evc-wiz-s6-check-${c.key}`}>
                        {c.bad ? <AlertIcon size={20} /> : <CheckCircleIcon size={20} />}
                        <span className="evc-s1-two">
                          <span className="evc-s1-two-name">{c.title}</span>
                          {c.note && <span className="evc-s6-note">{c.note}</span>}
                        </span>
                        {c.bad && c.goLabel && (
                          <button
                            type="button"
                            className="evc-btn is-ghost is-sm evcb-btn"
                            onClick={c.key === 'leader' ? goToLeaderSection : () => goToTemplateStep(s6MissingTpl[0]?.type)}
                          >
                            {c.goLabel}
                          </button>
                        )}
                      </div>
                    ))}
                    {openBlockedByGrades && (
                      <div className="evc-s6-row is-bad" data-testid="evc-wiz-open-block-grades">
                        <AlertIcon size={20} />
                        <span className="evc-s1-two"><span className="evc-s6-note">{L.leaderOpenBlockGrades}</span></span>
                        <button
                          type="button"
                          className="evc-btn is-ghost is-sm evcb-btn"
                          onClick={() => goToTemplateStep(leaderPhaseId(firstMismatchRound ?? 1))}
                        >
                          {fill(L.leaderOpenBlockGoGrades, { round: firstMismatchRound ?? 1 })}
                        </button>
                      </div>
                    )}
                    <div className="evc-s6-points">
                      <p className="evc-s1-line">{L.s6PointsTitle}</p>
                      <ul>
                        {(L.s6Points ?? []).map((p) => (
                          <li key={p}>{p}</li>
                        ))}
                      </ul>
                    </div>
                  </section>
              )}
              {/* [PW-1594 · 정책 §5.13.5] 오픈 차단 사유 2종 — 미확정 템플릿 차단과 같은 자리에서 막고, 고치러
                  갈 곳(4단계 ④ 섹션 · 2단계의 그 차수 칩)까지 함께 준다.
                  PW-2683 — 시안 admin_wizard-6: «오픈할 수 없음»은 요약보다 먼저 읽혀야 해서 맨 위 빨간 띠. */}
              {!isPage && openBlockedByLeader && (
                <div className="evc-wiz-warn evc-wiz-open-block" role="alert" data-testid="evc-wiz-open-block-leader">
                  <AlertIcon size={16} />
                  <b className="evc-wiz-open-block-text">{L.leaderOpenBlockUnconfirmed}</b>{' '}
                  <Button
                    variant="secondary"
                    size="sm"
                    className="evc-wiz-open-block-go"
                    onClick={goToLeaderSection}
                    data-testid="evc-wiz-open-block-leader-go"
                  >
                    {L.leaderAsgGoConfirm}
                  </Button>
                </div>
              )}
              {!isPage && openBlockedByGrades && (
                <div className="evc-wiz-warn evc-wiz-open-block" role="alert" data-testid="evc-wiz-open-block-grades">
                  <AlertIcon size={16} />
                  <b className="evc-wiz-open-block-text">{L.leaderOpenBlockGrades}</b>{' '}
                  <Button
                    variant="secondary"
                    size="sm"
                    className="evc-wiz-open-block-go"
                    onClick={() => goToTemplateStep(leaderPhaseId(firstMismatchRound ?? 1))}
                    data-testid="evc-wiz-open-block-grades-go"
                  >
                    {fill(L.leaderOpenBlockGoGrades, { round: firstMismatchRound ?? 1 })}
                  </Button>
                </div>
              )}
              <div className="evc-summary-card">
                <div className="evc-summary-row"><span>{L.cycleName}</span><b>{displayText('evalCycleName', name)}</b></div>
                <div className="evc-summary-row"><span>{L.period}</span><b>{spanText(startDate, endDate)}</b></div>
                <div className="evc-summary-row">
                  <span>{L.reviewTypes}</span>
                  <b>{reviewTypes.map((t) => L[REVIEW_TYPE_KEYS[t]]).join(' · ')}</b>
                </div>
                {hasPeer && (
                  <div className="evc-summary-row">
                    <span>{L.peerAssignModeLabel}</span>
                    <b>
                      {peerAssignModes
                        .map((k) => L[PEER_MODES.find((m) => m.key === k)?.label])
                        .join(' · ')}
                    </b>
                  </div>
                )}
                {/* PW-1946 — 협업 기록이 적을 때 (AI 추천을 쓸 때만) */}
                {showPeerFallback && (
                  <div className="evc-summary-row" data-testid="evc-summary-peer-fallback">
                    <span>{L.peerFallbackLabel}</span>
                    <b>{peerFallback === 'org_chart' ? L.peerFallbackOrgChart : L.peerFallbackManualShort}</b>
                  </div>
                )}
                {targetEntity.on && (
                  <div className="evc-summary-row" data-testid="evc-summary-entity">
                    <span>{L.targetEntityLabel}</span>
                    <b>
                      {targetEntity.isAll
                        ? L.targetEntitySummaryAll
                        : targetEntity.picked.map(entityNameOf).filter(Boolean).join(' · ')}
                    </b>
                  </div>
                )}
                <div className="evc-summary-row">
                  <span>{L.targetSummaryLabel}</span>
                  <b>{fill(L.targetSummaryValue, { count: targetCount })}</b>
                </div>
                <div className="evc-summary-row">
                  <span>{L.wizardStepCommittee}</span>
                  <b>
                    {/* 위원을 고른 카드만 센다 — 손대지 않은 빈 카드는 아무것도 만들지 않는다. */}
                    {/* pivit-work PW-3976 — 다른 화면에서 고르는 위원회(committeeElsewhere)는 앱이 준 요약을 쓴다.
                        이 창의 고르기 칸은 비어 있어 세면 이미 있는 위원회를 «구성 안 함»으로 보인다. */}
                    {calibrationOn && committeeElsewhere?.summary
                      ? committeeElsewhere.summary
                      : calibrationOn && committees.some((c) => c.members.length > 0)
                      ? fill(L.wizardCalibCardsSummary ?? '캘리브레이션 {{count}}개', {
                          count: committees.filter((c) => c.members.length > 0).length,
                        })
                      : L.wizardCommitteeNone}
                  </b>
                </div>
                {/* [PW-441 §5.2.4] 단계별 조합 요약은 유지하되, 미확정 안내가 가리키는
                    단계를 «2단계» 로 고친다 — 안내가 가리키는 단계가 실제와 다르면 그
                    안내는 사용자를 없는 곳으로 보낸다 (엣지 7). */}
                <div className="evc-summary-row" data-testid="evc-wiz-summary-templates">
                  {/* library policy §7 · cycle-hr §5.10.1 — 오픈할 때 라이브러리 원본을 사이클 사본으로
                      굳힌다. 기획서가 조합 요약에 적으라고 한 글이라 요약 밖으로 빼지 않고 «적용 템플릿» 옆 ⓘ 로 둔다
                      (PW-2646). 이미 연 사이클은 굳은 뒤라 이 안내가 거짓이 된다. */}
                  <span className="evc-summary-key">
                    {L.appliedTemplate}
                    {!openedManage && (
                      <EvalHintTip text={L.tplSummaryLockOnOpen} testId="evc-wiz-summary-tpl-lock-note" />
                    )}
                  </span>
                  <b className="evc-summary-tpl">
                    {/* PW-2646 — 미확정 유형이 «○○ 미확정 — 2단계에서 템플릿을 확정하세요» 로 네 번 되풀이됐다.
                        미확정 유형은 한 줄로 묶고, 가는 길은 글이 아니라 [2단계에서 확정하기] 버튼으로 준다. */}
                    {confirmRows.some((row) => !row.confirmed) && (
                      <span
                        className="evc-summary-tpl-item is-warn has-badge"
                        data-testid="evc-wiz-summary-tpl-missing"
                      >
                        {/* PW-2683 — 시안 admin_wizard-6: 미확정은 주황 딱지, 가는 길은 딱지 옆 초록 글씨 버튼. */}
                        <StatusBadge as="strong" tone="warning" className="evc-status-badge">
                          <AlertIcon size={12} />
                          {'\u00a0'}
                          {confirmRows
                            .filter((row) => !row.confirmed)
                            .map((row) => row.shortLabel)
                            .join('·')}{' '}
                          {L.tplConfirmSummaryMissing}
                        </StatusBadge>{' '}
                        <Button
                          className="evc-link-btn evc-summary-go"
                          onClick={() => goToTemplateStep(confirmRows.find((row) => !row.confirmed)?.type)}
                          data-testid="evc-wiz-summary-tpl-go"
                        >
                          {L.tplConfirmSummaryGo}
                        </Button>
                      </span>
                    )}
                    {confirmRows.filter((row) => row.confirmed).map((row) => (
                      <span
                        key={row.type}
                        className="evc-summary-tpl-item"
                        data-testid={`evc-wiz-summary-tpl-${row.type}`}
                      >
                        {row.shortLabel}{' '}
                        {templateNameOf(row) || L.tplConfirmUnknown}
                        {/* PW-1964 — 이름만으로는 무엇이 들어갔는지 모른다. 카드의 「항목 N」과 같은 수를 센다. */}
                        {Array.isArray(row.tpl?.questions) && (
                          <span data-testid={`evc-wiz-summary-tpl-items-${row.type}`}>
                            {' '}
                            {fill(L.tplSummaryItems ?? '(항목 {{items}})', {
                              items: questionItems(row.tpl.questions).length,
                            })}
                          </span>
                        )}
                      </span>
                    ))}
                  </b>
                </div>
                {/* [PW-1594 · 정책 §5.13.5] 하향 평가자 — 확정됐으면 배정·건너뜀 칸 수, 아니면 4단계로 보낸다. */}
                {leaderSectionOn && (
                  <div className="evc-summary-row" data-testid="evc-wiz-summary-leader">
                    <span>{L.leaderAsgTitle}</span>
                    {leaderConfirmed ? (
                      <b data-testid="evc-wiz-summary-leader-confirmed">
                        {fill(L.leaderAsgSummaryConfirmed, {
                          assigned: leaderCounts.assigned,
                          skipped: leaderCounts.skipped,
                        })}
                      </b>
                    ) : (
                      <b className="evc-summary-tpl-item is-warn has-badge" data-testid="evc-wiz-summary-leader-unconfirmed">
                        <StatusBadge as="strong" tone="warning" className="evc-status-badge">
                          <AlertIcon size={12} />
                          {'\u00a0'}
                          {L.leaderAsgSummaryUnconfirmed}
                        </StatusBadge>{' '}
                        <Button
                          className="evc-link-btn evc-summary-go"
                          onClick={goToLeaderSection}
                          data-testid="evc-wiz-summary-leader-go"
                        >
                          {L.leaderAsgGoConfirm}
                        </Button>
                      </b>
                    )}
                  </div>
                )}
                <div className="evc-summary-row">
                  <span>{L.scheduleSummaryLabel}</span>
                  {/* PW-2683 — 시안 admin_wizard-6: 순서가 보이게 단계를 회색 칩으로 놓고 › 로 잇는다. */}
                  <b className="evc-summary-phases" data-testid="evc-wiz-summary-phases">
                    {displayPhases
                      .filter((p) => !disabledPhases.has(p.id))
                      .map((p, i) => (
                        <span key={p.id} className="evc-summary-phase-item">
                          {i > 0 && (
                            <ChevronRightGlyph size={12} aria-hidden="true" />
                          )}
                          <span className="evc-summary-phase">{phaseName(p)}</span>
                        </span>
                      ))}
                  </b>
                </div>
              </div>
              {/* [PW-1945 · HR 정책 §5.1-C K-2 ②] 팀이 3명 미만인 대상자 — 안내이지 차단이 아니다(오픈 버튼은
                  이 사유로 막히지 않는다). 0명이면 줄이 없고, 못 셌으면 「0명」 대신 못 셌다고 말한다. */}
              {hasPeer && !openedManage && smallTeamMemberIdsError ? (
                <div className="evc-wiz-soft-warn" role="status" data-testid="evc-wiz-summary-small-team-error">
                  {L.summarySmallTeamLoadError}{' '}
                  {onReloadSmallTeams && (
                    <button
                      type="button"
                      className="evc-link-btn"
                      onClick={onReloadSmallTeams}
                      data-testid="evc-wiz-summary-small-team-retry"
                    >
                      {L.summarySmallTeamRetry}
                    </button>
                  )}
                </div>
              ) : hasPeer && !openedManage && smallTeamTargets.length > 0 ? (
                <div className="evc-wiz-soft-warn evc-wiz-small-team" data-testid="evc-wiz-summary-small-team">
                  <AlertIcon size={16} />
                  <span className="evc-wiz-small-team-text">
                    <strong>{fill(L.summarySmallTeamTitle, { count: smallTeamTargets.length })}</strong>
                    {/* PW-2646 — 굵은 첫 문장과 이름은 그대로, 뒷문장(오픈은 막지 않는다)만 ⓘ 로. */}
                    <EvalHintTip text={L.summarySmallTeamSub} testId="evc-wiz-summary-small-team-sub" />
                    {' '}
                    {/* PW-2683 — 수십 명이면 이름이 띠를 몇 줄씩 채웠다. 앞 5명 + «외 N명», 누르면 전부. */}
                    <span data-testid="evc-wiz-summary-small-team-names">
                      {(smallTeamNamesOpen
                        ? smallTeamTargets
                        : smallTeamTargets.slice(0, SMALL_TEAM_NAME_FOLD)
                      )
                        .map((c) => c.name)
                        .join(', ')}
                    </span>
                    {smallTeamTargets.length > SMALL_TEAM_NAME_FOLD && (
                      <>
                        {' '}
                        <Button
                          className="evc-link-btn evc-wiz-names-more"
                          aria-expanded={smallTeamNamesOpen}
                          onClick={() => setSmallTeamNamesOpen((v) => !v)}
                          data-testid="evc-wiz-summary-small-team-more"
                        >
                          {smallTeamNamesOpen
                            ? (L.namesLess ?? '접기')
                            : fill(L.namesMore ?? '외 {{count}}명', {
                                count: smallTeamTargets.length - SMALL_TEAM_NAME_FOLD,
                              })}
                        </Button>
                      </>
                    )}
                  </span>
                </div>
              ) : null}
              {onLoadUpwardMissing && upwardReviewOn && !openedManage && (
                <EvalUpwardMissingLine
                  labels={L}
                  load={onLoadUpwardMissing}
                  memberIds={targetIds}
                  excludedMemberIds={[...excludedIds]}
                  onGoToTargets={() => goStep(3, { exact: true })}
                />
              )}
              {/* PW-1459 — 6단계가 곧 오픈이면 「준비 중으로 저장 · 목록에서 오픈」 안내는 거짓이다. */}
              {!opensOnSubmit && (
                <p className="evc-wiz-hint">
                  {isManage ? L.manageSaveHint : L.createDraftHint}
                </p>
              )}
              {/* TC-028 이 설정을 프리셋으로 저장 */}
              {onSavePreset && (
                <div className="evc-wiz-preset-save" data-testid="evc-wiz-preset-save">
                  {/* PW-531 — 무엇이 함께 저장되고 다음에 어디서 꺼내 쓰는지를 «저장하는
                      그 자리» 에 적는다. 정책 v2.26 §5.9.5 가 저장 범위 표기를 요구한다.
                      이것이 없으면 저장은 됐는데 어디로 갔는지 알 수 없다(PW-531 제보).
                      PW-2646 — 같은 자리(제목 옆 ⓘ)에 둔다. 제목이 «프리셋으로 저장»이라 버튼은 «저장»만. */}
                  <span className="evc-field-label">
                    {L.presetSaveLabel}
                    <EvalHintTip text={L.presetSaveHint} testId="evc-wiz-preset-save-hint" />
                  </span>
                  <div className="evc-wiz-preset-save-row">
                    <TextInput
                      className="evc-input"
                      value={presetName}
                      placeholder={L.presetSavePlaceholder}
                      onChange={(e) => {
                        setPresetName(e.target.value);
                        setPresetSavedName('');
                        setPresetSaveFailed('');
                      }}
                      data-testid="evc-wiz-preset-name"
                    />
                    <button
                      type="button"
                      className="evc-btn is-ghost"
                      disabled={!presetName.trim() || presetSaving}
                      onClick={handleSavePreset}
                      data-testid="evc-wiz-preset-save-btn"
                    >
                      {presetSaving ? L.presetSaving : L.presetSaveButton}
                    </button>
                  </div>
                  {presetSavedName && (
                    <span className="evc-wiz-preset-saved" data-testid="evc-wiz-preset-saved">
                      <CheckCircleIcon size={12} /> {fill(L.presetSavedNamed, { name: presetSavedName })}
                    </span>
                  )}
                  {presetSaveFailed && (
                    <span
                      className="evc-wiz-preset-saved is-error"
                      data-testid="evc-wiz-preset-save-failed"
                    >
                      {presetSaveFailed}
                    </span>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
    </>
  );

  /* 임시저장 상태 글 + 버튼 — 창 모양은 아래 버튼 줄, 화면 모양(`isPage`)은 «← 제목» 줄 오른쪽에 둔다. */
  const draftTools = (
    <>
            {/* PW-440 — 「어디까지 저장됐나」를 그 자리에서 읽을 수 있어야 한다.
                저장이 보이지 않으면 사용자는 저장됐다고 믿지 않는다. */}
            {!isSingleStep && draftEnabled && (
              <span
                className={`evc-wiz-draft-state${draftError ? ' is-error' : ''}`}
                data-testid="evc-wiz-draft-state"
              >
                {draftError ? (
                  <>
                    {/* PW-1459 §5.1-A-1 — 실패는 그 자리에서 다시 시도한다. */}
                    <AlertIcon size={13} /> {L.draftSaveFailedShort}
                    {' · '}
                    <button
                      type="button"
                      className="evc-link-btn"
                      disabled={draftSaving || leaderConfirming}
                      onClick={() => void saveDraft()}
                      data-testid="evc-wiz-draft-retry"
                    >
                      {L.draftRetry}
                    </button>
                  </>
                ) : draftSaving ? (
                  L.draftSaving
                ) : !draftSavedAt ? (
                  ''
                ) : draftDirty ? (
                  fill(L.draftUnsaved, { time: stampTime(draftSavedAt) })
                ) : (
                  <>
                    {/* 아이콘은 이모지가 아니라 인라인 SVG 다 — 번역 문자열에 ✓ 를 넣으면
                        OS·폰트마다 모양이 갈리고 색을 상속하지 못한다. */}
                    <CheckCircleIcon size={13} />{' '}
                    {fill(L.draftSaved, { time: stampTime(draftSavedAt) })}
                  </>
                )}
              </span>
            )}
            {/* 수동 저장은 «한 단계 안에 오래 머무는 경우»를 위한 보조 수단이다.
                필수값이 비어도 항상 활성 — 초안은 부분 저장이 정상이다. */}
            {!isSingleStep && draftEnabled && (
              <button
                type="button"
                className="evc-btn is-ghost"
                onClick={() => void saveDraft()}
                // [pivit-work PW-2976] 확정 응답을 기다리는 동안 임시 저장을 또 보내면 확정의 잠금 키가 어긋나 거짓 충돌이 뜬다.
                disabled={draftSaving || leaderConfirming}
                data-testid="evc-wiz-draft-save"
              >
                {L.draftSaveNow}
              </button>
            )}
    </>
  );

  // 단일 단계에는 「이전」도 「취소」도 없다 — 나가는 길은 탭 줄이다.
  // 2026-12-09 «이전 · 다음을 한 묶음으로 오른쪽에 · 다음 옆 화살표 삭제» — 1단계의 [취소](나가기)만 왼쪽에 두고,
  // 2단계부터의 [이전]은 오른쪽 [다음] 바로 왼쪽에 붙인다. 버튼 안 화살표는 아이콘까지 뺀다.
  const prevButton = !isSingleStep && (
    <button
      type="button"
      className="evc-btn is-ghost"
      disabled={step > 0 && leaderConfirming}
      onClick={step === 0 ? requestClose : () => goStep(step - 1)}
      data-testid="evc-wiz-prev"
    >
      {step === 0 ? L.cancel : L.prev}
    </button>
  );

  const wizardFooter = (
        <div className="evc-wiz-footer">
          {step === 0 && prevButton}

          {/* PW-119 와 같은 방식 — 버튼을 비활성으로만 두면 왜 안 눌리는지 알 길이 없다. */}
          {/* [PW-435 ②] 평가 종류 0종. 단계가 평가 종류를 따르게 된 이상 0종 사이클에는
              결과 발송만 남는다 — 평가할 것이 없는데 결과만 보내는 사이클이다.
              **필수를 푸는 쪽이 이 검증을 함께 세운다**(종전엔 셀프가 필수라 0종이 성립할 수 없었다). */}
          {step === 0 && reviewTypes.length === 0 && (
            <span className="evc-wiz-block" data-testid="evc-wiz-block-types">
              {L.blockReviewTypes}
            </span>
          )}
          {!isSingleStep && step === 2 && scheduleMissing && (
            <span className="evc-wiz-block" data-testid="evc-wiz-block-schedule-empty">
              {L.blockScheduleEmpty}
            </span>
          )}
          {(isSingleStep || step === steps.length - 1) && submitBlockHint && (
            <span className="evc-wiz-block" data-testid="evc-wiz-block-submit">
              {submitBlockHint}
            </span>
          )}
          <div className="evc-wiz-footer-right">
            {/* PW-531 — 「생성」이 실패하면 «누른 자리 옆»에서 말한다. 토스트만으로는
                모달 위를 잠깐 스쳐 지나가 놓치고, 그때 위자드는 이미 닫힌 뒤였다. */}
            {submitFailed && (
              <span
                className="evc-wiz-draft-state is-error"
                data-testid="evc-wiz-submit-failed"
              >
                {submitFailed}
              </span>
            )}
            {/* 화면 모양은 임시저장 자리가 «← 제목» 줄 오른쪽이다(시안 «저장됨 19:53 · 임시저장»). */}
            {!isPage && draftTools}
            {step > 0 && prevButton}
            {!isSingleStep && step < steps.length - 1 ? (
              <button
                type="button"
                className="evc-btn is-primary"
                disabled={!canAdvance || leaderConfirming}
                onClick={() => goStep(step + 1)}
                data-testid="evc-wiz-next"
              >
                {L.next}
              </button>
            ) : (
              <button
                type="button"
                className="evc-btn is-primary"
                disabled={
                  !canSubmit ||
                  submitting ||
                  (step === 4 && (committeeLocked || !!committeeElsewhere))
                }
                onClick={submit}
                /* PW-3671 — 저장 응답을 기다리는 동안 버튼을 흐리지 않는다(.evc-btn:disabled:not([aria-busy])). */
                aria-busy={submitting || undefined}
                data-testid="evc-wiz-submit"
              >
                {submitting
                  ? L.submitting
                  : isSingleStep
                    ? (singleStepSaveLabel ?? L.saveChanges)
                    : isManage
                      ? L.saveChanges
                      : opensOnSubmit
                        ? L.openCycleSubmit
                        : L.create}
              </button>
            )}
          </div>
        </div>
  );

  /**
   * 위자드 «위에» 뜨는 창들. 인라인일 때는 화면 안 한 칸 옆에 두면 안 된다 —
   * 본문 칸(`.content-area`)이 `position: fixed` 라 자기 스태킹 컨텍스트를 만들어,
   * 그 안에서 그린 막은 왼쪽 메뉴·위쪽 바를 덮지 못한다(PW-513). 공용 창 틀·확인 창이
   * 스스로 body 직속 포털로 그리므로(PW-832) 여기서 따로 꺼내지 않는다.
   */
  const wizardOverlays = (
    <>
      {/* PW-440 이탈 확인 — 구 동작은 바깥 클릭·✕ 에서 경고 없이 닫히고 입력이 사라졌다.
          🔴 **3지선다**다. 2지선다("사라집니다 · 나가시겠습니까?")는 사용자에게 유실
          외의 선택지를 주지 않는다 — 저장이라는 길이 있는데 없는 것처럼 물었다. */}
      {/* PW-1962 — 저장이 끝났다고 말한다. 목록의 일정 수정 창과 같은 문구·같은 부품. */}
      {wizToast?.kind === 'scheduleSaved' && (
        <Toast message={L.toastScheduleSaved} data-testid="evc-wiz-schedule-saved-toast" />
      )}
      {scheduleConfirm && (
        <ScheduleChangeConfirm
          rows={scheduleConfirm.rows}
          labels={L}
          saving={submitting}
          isRunning={(id) =>
            openedManage &&
            !isDonePhase(id) &&
            (isFixedPhase(id) || startReached(initialSeq?.schedule?.[id]?.start))
          }
          onLoadPending={onLoadSchedulePending}
          onConfirm={confirmScheduleSave}
          onCancel={() => {
            if (!submitting) setScheduleConfirm(null);
          }}
        />
      )}
      {wizToast?.kind === 'included' && (
        <Toast
          tone="info"
          message={
            <>
              {fill(L.targetIncludedToast, { count: wizToast.count })}{' '}
              {undoSnapshot && (
                <button
                  type="button"
                  className="evc-review-undo"
                  onClick={undoMove}
                  data-testid="evc-wiz-toast-undo"
                >
                  <UndoIcon size={12} />
                  {L.targetUndo}
                </button>
              )}
            </>
          }
          data-testid="evc-wiz-include-toast"
        />
      )}

      {/* PW-1459 §5.1-A-6 — 다른 사람이 먼저 저장한 초안. 나중 저장이 앞 저장을 조용히
          지우지 않게, 무엇을 할지 사용자가 고른다. */}
      {draftConflict && (
        <ModalShell
          title={L.draftConflictTitle}
          titleId="evc-wiz-conflict-title"
          closeLabel={L.close}
          onClose={() => setDraftConflict(null)}
          busy={conflictBusy}
          zIndex={1000}
          className="evc-shell is-wide"
          overlayTestId="evc-wiz-conflict"
          footer={
            <>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-secondary"
                disabled={conflictBusy || !onLoadLatestDraft}
                onClick={() => void resolveConflict('load')}
                data-testid="evc-wiz-conflict-load"
              >
                {L.draftConflictLoad}
              </button>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-secondary"
                disabled={conflictBusy}
                onClick={() => void resolveConflict('new')}
                data-testid="evc-wiz-conflict-new"
              >
                {L.draftConflictSaveNew}
              </button>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-primary"
                disabled={conflictBusy}
                onClick={() => void resolveConflict('overwrite')}
                data-testid="evc-wiz-conflict-overwrite"
              >
                {L.draftConflictOverwrite}
              </button>
            </>
          }
        >
          {/* [PW-2040] 누가·언제는 매니저 지정 창의 사람 카드(.ons-candidate) 모양으로, «내 화면보다 최신»은
              1on1 시작 화면 «주의» 딱지(.ono-start-flag-warning) 그대로 */}
          <div className="evc-modal-notes">
            <div className="evc-pick-card" data-testid="evc-wiz-conflict-who">
              {draftConflict.savedByName && <Avatar name={draftConflict.savedByName} size={40} />}
              <div className="evc-pick-card-main">
                <span className="evc-pick-card-name">
                  {draftConflict.savedByName || L.draftConflictSomeone}
                </span>
                {stampTime(draftConflict.savedAt) && (
                  <span className="evc-pick-card-sub">
                    {fill(L.draftConflictSavedAt, { time: stampTime(draftConflict.savedAt) })}
                  </span>
                )}
              </div>
              <StatusBadge className="evc-warn-flag">
                <AlertIcon size={14} />
                {L.draftConflictNewer}
              </StatusBadge>
            </div>
            <p className="evc-modal-note" data-testid="evc-wiz-conflict-desc">
              {draftConflict.savedByName
                ? fill(L.draftConflictDesc, { name: draftConflict.savedByName })
                : L.draftConflictDescSomeone}
            </p>
          </div>
        </ModalShell>
      )}

      {(leaveAsk || askAfterSave) && (
        <ModalShell
          title={
            isManage
              ? L.manageLeaveTitle
              : draftError
                ? L.draftLeaveFailedTitle
                : L.draftLeaveTitle
          }
          titleId="evc-wiz-leave-title"
          closeLabel={L.close}
          onClose={dismissLeaveAsk}
          busy={draftSaving}
          zIndex={1000}
          className="evc-shell is-wide"
          overlayTestId="evc-wiz-leave-ask"
          footer={
            <>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-secondary"
          onClick={dismissLeaveAsk}
                data-testid="evc-wiz-leave-cancel"
        >
                {L.cancel}
              </button>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-secondary"
                onClick={() => {
                  const then = leaveThen;
                  dismissLeaveAsk();
                  (then ?? onCancel)?.();
                }}
                data-testid="evc-wiz-leave-discard"
              >
                {L.draftLeaveDiscard}
              </button>
              {/* PW-1388 — 관리 모드엔 초안이 없다. 저장은 창 안의 «변경사항 저장»이 한다. */}
              {!isManage && (
                <button
                  type="button"
                  className="tl-group-modal-btn tl-group-modal-btn-primary"
                  disabled={draftSaving || leaderConfirming}
                  onClick={() => void leaveWithSave()}
                  data-testid="evc-wiz-leave-save"
                >
                  {draftError ? L.draftRetry : L.draftLeaveSave}
                </button>
              )}
            </>
          }
        >
          {/* [PW-2040] «사라집니다»는 노란 주의 상자(PW-2041 리더 나가기 창과 같은 모양), 임시저장 설명 두 줄은
              회색 카드 한 장(.omn-member 모양) — 굵은 첫 줄 + 설명 */}
          <div className="evc-shell-body evc-modal-notes">
              {!(draftError && !isManage) && (
                <div className="evc-warn-box" data-testid="evc-wiz-leave-warn">
                  <AlertIcon size={18} />
                  {isManage ? L.manageLeaveBody : L.draftLeaveBody}
                </div>
              )}
              {!isManage && !draftError && (
                <div className="evc-pick-card" data-testid="evc-wiz-leave-hints">
                  <div className="evc-pick-card-main">
                    <span className="evc-pick-card-name">
                      {withDraftPill(L.draftLeaveHint1, L.draftLeaveDraftLabel)}
                    </span>
                    <span className="evc-pick-card-sub">{L.draftLeaveHint2}</span>
                  </div>
                </div>
              )}
              {draftError && !isManage && (
                <p className="evc-wiz-block" data-testid="evc-wiz-leave-error">
                  {L.draftLeaveFailedBody}
                </p>
              )}
            </div>
        </ModalShell>
      )}

      {/* [PW-1841] «AI 로 초안 만들기» 묻는 창 — 디자이너 원본이 없어 «이전 설정 불러오기» 창 모양을 따른다
          (design-review · 대응표는 openspec pw-1841 design.md). */}
      {aiSetupOpen && (
        <ModalShell
          title={L.aiSetupTitle}
          description={L.aiSetupSub}
          titleId="evc-wiz-ai-setup-title"
          closeLabel={L.close}
          onClose={() => !aiSetupBusy && setAiSetupOpen(false)}
          busy={aiSetupBusy}
          zIndex={1000}
          className="evc-shell"
          overlayTestId="evc-wiz-ai-setup"
          footer={
            <>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-secondary"
                disabled={aiSetupBusy}
                onClick={() => setAiSetupOpen(false)}
                data-testid="evc-wiz-ai-setup-cancel"
              >
                {L.cancel}
              </button>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-primary"
                disabled={aiSetupBusy}
                aria-busy={aiSetupBusy || undefined}
                onClick={() => void runAiSetup()}
                data-testid="evc-wiz-ai-setup-run"
              >
                {aiSetupBusy ? <span className="dp-busy-inline"><Spinner size={14} />{L.aiSetupRunning}</span> : L.aiSetupRun}
              </button>
            </>
          }
        >
          <div className="evc-shell-body">
            <div className="evc-period-usage" data-testid="evc-wiz-ai-setup-context">
              <span className="evc-sched-anchor-note">
                {aiSetupCtx.status === 'loading'
                  ? L.aiSetupContextLoading
                  : aiSetupCtx.status === 'error'
                    ? L.aiSetupContextError
                    : aiSetupCtx.status === 'ready'
                      ? fill(L.aiSetupContext, {
                          industry: aiSetupCtx.industryLabel || L.aiSetupIndustryUnset,
                          count: aiSetupCtx.headcount,
                        })
                      : null}
              </span>
            </div>
            {/* 업종을 바꾸는 길은 문장과 한 상자에 붙이지 않고 아래 줄에 둔다(붙이면 문장 끝과 버튼이 맞닿는다). */}
            {onOpenCompanySettings ? (
              <div>
                <button
                  type="button"
                  className="evc-btn is-ghost is-sm"
                  onClick={() => onOpenCompanySettings()}
                  data-testid="evc-wiz-ai-setup-settings"
                >
                  {L.aiSetupOpenSettings}
                </button>
              </div>
            ) : (
              <p className="evc-field-note" data-testid="evc-wiz-ai-setup-settings-hint">
                {L.aiSetupSettingsHint}
              </p>
            )}
            <span className="evc-field-label">{L.aiSetupPurposeLabel}</span>
            <SegmentedControl
              ariaLabel={L.aiSetupPurposeLabel}
              value={aiSetupPurpose}
              onChange={setAiSetupPurpose}
              items={AI_SETUP_PURPOSES.map((p) => ({
                value: p.id,
                label: L[p.labelKey],
                testId: `evc-wiz-ai-setup-purpose-${p.id}`,
              }))}
            />
            <label className="evc-field-label" htmlFor="evc-wiz-ai-setup-note">
              {L.aiSetupNoteLabel}
            </label>
            <TextArea
              id="evc-wiz-ai-setup-note"
              className="evc-input"
              rows={4}
              maxLength={AI_SETUP_NOTE_MAX}
              placeholder={L.aiSetupNotePh}
              value={aiSetupNote}
              onChange={(e) => setAiSetupNote(e.target.value)}
              data-testid="evc-wiz-ai-setup-note"
            />
            <p className="evc-field-note">{L.aiSetupScopeNote}</p>
            {aiSetupError && (
              <p className="evc-wiz-warn" role="alert" data-testid="evc-wiz-ai-setup-error">
                {L.aiSetupError}
              </p>
            )}
            {aiSetupNotice && <div data-testid="evc-wiz-ai-setup-notice">{aiSetupNotice}</div>}
          </div>
        </ModalShell>
      )}
      {aiSetupConfirmOpen && (
        <AppConfirmModal
          title={L.aiSetupOverwriteTitle}
          body={L.aiSetupOverwriteBody}
          cancelLabel={L.cancel}
          confirmLabel={L.aiSetupOverwriteConfirm}
          danger
          onCancel={() => setAiSetupConfirmOpen(false)}
          onConfirm={() => {
            setAiSetupConfirmOpen(false);
            openAiSetup();
          }}
          cancelTestId="evc-wiz-ai-setup-overwrite-cancel"
          confirmTestId="evc-wiz-ai-setup-overwrite-confirm"
        />
      )}

      {/* A4 불러오기 다이얼로그 — 사이클명·저장일·사용 횟수 + '이 설정으로 시작'. */}
      {/* 마지막 하나까지 지우면 빈 창이 남는다 — 불러오기 줄도 사라지므로 창을 닫는다. */}
      {presetDialogOpen && (
        <ModalShell
          title={L.presetDialogTitle}
          description={L.presetDialogSub}
          titleId="evc-wiz-preset-title"
          closeLabel={L.close}
          onClose={() => setPresetDialogOpen(false)}
          zIndex={1000}
          className="evc-shell"
          footer={null}
        >
          <div className="evc-shell-body">
            {pastCycles.length === 0 && presets.length === 0 && (
              <div className="evc-review-empty" data-testid="evc-wiz-preset-empty">
                <p>{L.presetEmpty}</p>
                <button
                  type="button"
                  className="evc-btn is-ghost"
                  onClick={() => setPresetDialogOpen(false)}
                  data-testid="evc-wiz-preset-empty-close"
                >
                  {/* X 가 «닫기»라 이 버튼은 [취소] — 같은 이름이 둘이면 화면 읽기 프로그램이 못 가른다(pivit-work PW-2744) */}
                  {L.cancel}
                </button>
              </div>
            )}
            {/* PW-1459 §5.9 — 완료·회수된 이전 사이클. 일정은 가져오지 않는다. */}
            {pastCycles.length > 0 && onLoadPastCycle && (
              <>
                <div className="evc-preset-section-title">
                  {L.pastCycleSection}
                  <StatusBadge className="evc-label-chip">{pastCycles.length}</StatusBadge>
                </div>
                <div className="evc-preset-list" data-testid="evc-wiz-pastcycle-list">
                  {pastCycles.map((c) => (
                    <div key={c.id} className="evc-preset-item">
                      <div className="evc-preset-item-main">
                        <span className="evc-preset-item-name">{displayText('evalCycleName', c.name)}</span>
                        {c.endDate && (
                          <div className="evc-preset-item-pills">
                            <StatusBadge className="evc-meta-pill">
                              {fill(L.pastCycleMeta, { date: String(c.endDate).slice(0, 10) })}
                            </StatusBadge>
                          </div>
                        )}
                      </div>
                      <div className="evc-preset-item-actions">
                        <button
                          type="button"
                          className="evc-btn is-primary"
                          onClick={() => startFromPastCycle(c.id)}
                          data-testid={`evc-wiz-pastcycle-start-${c.id}`}
                        >
                          {L.presetStart}
                        </button>
                      </div>
                      {pastCycleLoadFailed === c.id && (
                        <span
                          className="evc-wiz-preset-saved is-error evc-preset-item-error"
                          role="alert"
                          data-testid={`evc-wiz-pastcycle-failed-${c.id}`}
                        >
                          {L.pastCycleLoadError}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
            {presets.length > 0 && pastCycles.length > 0 && (
              <div className="evc-preset-section-title">
                {L.presetSection}
                <StatusBadge className="evc-label-chip">{presets.length}</StatusBadge>
              </div>
            )}
            <div className="evc-preset-list" data-testid="evc-wiz-preset-list">
              {presets.map((p) => (
                <div key={p.id} className="evc-preset-item">
                  <div className="evc-preset-item-main">
                    <span className="evc-preset-item-name">{p.name}</span>
                    <div className="evc-preset-item-pills">
                      <StatusBadge className="evc-meta-pill">
                        {fill(L.presetSavedOn, { date: (p.createdAt ?? '').slice(0, 10) })}
                      </StatusBadge>
                      <StatusBadge className="evc-meta-pill">
                        {fill(L.presetUses, { uses: p.usageCount ?? 0 })}
                      </StatusBadge>
                    </div>
                  </div>
                  <div className="evc-preset-item-actions">
                    {onDeletePreset && (
                      <button
                        type="button"
                        className="evc-btn is-danger-ghost is-sm"
                        onClick={() => {
                          setPresetDeleteFailedId(null);
                          setPendingDeletePreset({ id: p.id, name: p.name });
                        }}
                        data-testid={`evc-wiz-preset-delete-${p.id}`}
                      >
                        {L.presetDelete}
                      </button>
                    )}
                    <button
                      type="button"
                      className="evc-btn is-primary"
                      onClick={() => startFromPreset(p.id)}
                      data-testid={`evc-wiz-preset-start-${p.id}`}
                    >
                      {L.presetStart}
                    </button>
                  </div>
                  {presetDeleteFailedId === p.id && (
                    <span
                      className="evc-wiz-preset-saved is-error evc-preset-item-error"
                      role="alert"
                      data-testid={`evc-wiz-preset-delete-failed-${p.id}`}
                    >
                      {presetDeleteFailText}
                    </span>
                  )}
                </div>
              ))}
            </div>
          </div>
        </ModalShell>
      )}

      {/* PW-789 프리셋 삭제 확인 — 불러오기 창 위에 뜬다. */}
      {pendingDeletePreset && (
        <AppConfirmModal
          title={L.presetDeleteTitle}
          body={
            <span data-testid="evc-wiz-preset-delete-body">
              {fill(L.presetDeleteBody ?? '', { name: pendingDeletePreset.name })}
            </span>
          }
          cancelLabel={L.cancel}
          confirmLabel={presetDeleting ? L.presetDeleting : L.presetDelete}
          danger
          busy={presetDeleting}
          onCancel={() => !presetDeleting && setPendingDeletePreset(null)}
          onConfirm={() => void confirmDeletePreset()}
          cancelTestId="evc-wiz-preset-delete-cancel"
          confirmTestId="evc-wiz-preset-delete-confirm"
        />
      )}

      {/* [PW-441 §5.10-D] 확정 갈아 끼우기 — 조용히 바꾸지 않는다. 확정은 사이클의
          내용을 정하는 행위라 편집 버퍼 교체보다 무겁다. */}
      {pendingConfirmSwap && (
        <AppConfirmModal
          title={L.tplConfirmSwapTitle}
          body={
            <span data-testid="evc-tpl-confirm-swap-body">
              {fill(L.tplConfirmSwapBody, {
                // PW-1594 — 하향 차수 칸(`leader_2` …)은 확정 현황 행과 같은 이름(`하향 리뷰 · 2차`).
                type: (() => {
                  const row = confirmRows.find((r) => r.type === pendingConfirmSwap.type);
                  return row?.round > 1 ? row.label : L[REVIEW_TYPE_KEYS[pendingConfirmSwap.type]];
                })(),
                from: pendingConfirmSwap.from,
                to: pendingConfirmSwap.to,
              })}
            </span>
          }
          cancelLabel={L.cancel}
          confirmLabel={L.confirm}
          onCancel={() => setPendingConfirmSwap(null)}
          onConfirm={() => pendingConfirmSwap.run()}
          cancelTestId="evc-tpl-confirm-swap-cancel"
          confirmTestId="evc-tpl-confirm-swap-ok"
        />
      )}

      {/* 불러오기 = 편집 버퍼 교체. 확정 갈아 끼우기(위)가 아닌 경우에도 덮어쓰기 전에 묻는다. */}
      {pendingTplLoad && (
        <AppConfirmModal
          title={L.templateLoad}
          body={
            <span data-testid="evc-tpl-load-confirm-body">{L.tplLoadReplaceBody}</span>
          }
          cancelLabel={L.cancel}
          confirmLabel={L.templateLoad}
          onCancel={() => setPendingTplLoad(null)}
          onConfirm={() => {
            const { run } = pendingTplLoad;
            setPendingTplLoad(null);
            run();
          }}
          cancelTestId="evc-tpl-load-confirm-cancel"
          confirmTestId="evc-tpl-load-confirm-ok"
        />
      )}

      {/* [PW-1831 J-8] 다른 유형의 등급 체계를 덮어쓴다 — 먼저 묻는다. */}
      {pendingGradeShare && (
        <AppConfirmModal
          title={L.tplShareGrades}
          body={
            <span data-testid="evc-tpl-share-grades-body">
              {fill(L.tplShareGradesBody ?? '', { types: gradeShareNames })}
            </span>
          }
          cancelLabel={L.cancel}
          confirmLabel={L.tplShareApply}
          onCancel={() => setPendingGradeShare(false)}
          onConfirm={shareGradesToOtherTypes}
          cancelTestId="evc-tpl-share-grades-cancel"
          confirmTestId="evc-tpl-share-grades-ok"
        />
      )}

      {/* [PW-1540] 같은 양식을 쓰는 다른 리뷰 종류에도 항목 수정을 반영할지 — 고른 칸만 바꾼다. 취소하면 편집한 칸만 확정된 채다. */}
      {pendingItemShare && (
        <AppConfirmModal
          title={L.tplShareItemsTitle}
          body={
            <div data-testid="evc-tpl-share-items-body">
              {fill(L.tplShareItemsBody ?? '', { type: pendingItemShare.source })}
              <div className="evc-check-row evc-tpl-share-items-list">
                {pendingItemShare.rows.map((r) => (
                  <Checkbox
                    key={r.type}
                    checked={pendingItemShare.selected.includes(r.type)}
                    disabled={pendingItemShare.busy}
                    onChange={(e) =>
                      setPendingItemShare((p) => ({
                        ...p,
                        selected: e.target.checked
                          ? [...p.selected, r.type]
                          : p.selected.filter((x) => x !== r.type),
                      }))
                    }
                    data-testid={`evc-tpl-share-items-row-${r.type}`}
                  >
                    {`${r.label} · ${templateNameOf(r)}`}
                  </Checkbox>
                ))}
              </div>
            </div>
          }
          cancelLabel={L.tplShareItemsSkip}
          confirmLabel={pendingItemShare.busy ? L.tplShareItemsBusy : L.tplShareItemsApply}
          busy={pendingItemShare.busy}
          confirmDisabled={pendingItemShare.selected.length === 0}
          onCancel={() => {
            if (!pendingItemShare.busy) setPendingItemShare(null);
          }}
          onConfirm={applyItemShare}
          testId="evc-tpl-share-items"
          cancelTestId="evc-tpl-share-items-cancel"
          confirmTestId="evc-tpl-share-items-ok"
        />
      )}

      {/* [PW-1831 J-9] 다른 질문 항목의 공개 범위를 덮어쓴다 — 먼저 묻는다. */}
      {pendingDisclosureShare && (
        <AppConfirmModal
          title={L.tplShareDisclosure}
          body={
            <span data-testid="evc-tpl-share-disclosure-body">
              {fill(L.tplShareDisclosureBody ?? '', { count: pendingDisclosureShare.count })}
            </span>
          }
          cancelLabel={L.cancel}
          confirmLabel={L.tplShareApply}
          onCancel={() => setPendingDisclosureShare(null)}
          onConfirm={() => shareDisclosureToAll(pendingDisclosureShare.id)}
          cancelTestId="evc-tpl-share-disclosure-cancel"
          confirmTestId="evc-tpl-share-disclosure-ok"
        />
      )}

      {/* [PW-536 · 정책 §5.2.1-A] 기준점을 바꾸면 손대지 않은 단계가 다시 깔린다 —
          직접 고쳐 둔 것이 있을 때만 묻는다. 「그대로 두기」는 지금 날짜를 굳힌다. */}
      {/* PW-2115 — «모든 단계에 적용» 전에 손으로 고친 단계가 그대로 남는다는 것을 그 단계 이름으로 알린다.
          날짜만 다시 놓는 일이라 확인 버튼은 초록(회의 «종료» 확인 창 틀). */}
      {pendingBulk != null && (
        <AppConfirmModal
          title={L.scheduleBulkConfirmTitle}
          body={
            <span data-testid="evc-sched-bulk-confirm-body">
              {fill((bulkMode === 'same' ? L.scheduleBulkConfirmBodySame : L.scheduleBulkConfirmBody) ?? '', {
                date: dayInText(scheduleStart),
                days: Math.max(1, Math.min(60, Math.trunc(Number(bulkDays)) || 1)),
                names: pendingBulk.map((n) => `‘${n}’`).join(', '),
              })}
            </span>
          }
          cancelLabel={L.cancel}
          confirmLabel={L.scheduleBulkConfirmOk}
          onCancel={() => setPendingBulk(null)}
          onConfirm={applyBulkLayout}
          cancelTestId="evc-sched-bulk-cancel"
          confirmTestId="evc-sched-bulk-ok"
        />
      )}
      {pendingRebase && (
        <AppConfirmModal
          title={L.scheduleAnchorRebaseTitle}
          body={
            <span data-testid="evc-sched-rebase-body">
              {fill(L.scheduleAnchorRebaseBody ?? '', {
                count: pendingRebase.count,
              })}
            </span>
          }
          cancelLabel={L.scheduleAnchorRebaseKeep}
          confirmLabel={L.scheduleAnchorRebaseOk}
          onCancel={keepScheduleAsIs}
          onConfirm={() => setPendingRebase(null)}
          cancelTestId="evc-sched-rebase-keep"
          confirmTestId="evc-sched-rebase-ok"
        />
      )}

      {/* [PW-441 §5.2.4 엣지 1] 확정된 평가 종류를 끄면 확정도 함께 풀린다 —
          화면 어디에도 안 보이는 결과라 끄기 «전에» 말한다. */}
      {pendingTypeOff && (
        <AppConfirmModal
          title={fill(L.tplTypeOffTitle, { type: L[REVIEW_TYPE_KEYS[pendingTypeOff]] })}
          body={
            <span data-testid="evc-wiz-type-off-body">
              {fill(L.tplTypeOffBody, { type: L[REVIEW_TYPE_KEYS[pendingTypeOff]] })}
            </span>
          }
          cancelLabel={L.cancel}
          confirmLabel={L.confirm}
          onCancel={() => setPendingTypeOff(null)}
          onConfirm={() => applyTypeToggle(pendingTypeOff)}
          cancelTestId="evc-wiz-type-off-cancel"
          confirmTestId="evc-wiz-type-off-ok"
        />
      )}

      {/* [PW-1594 · §5.13.1] 하향 차수 줄이기 — 사라지는 차수의 템플릿 확정·일정·평가자 지정을 버린다. */}
      {pendingRoundsDown != null && (
        <AppConfirmModal
          title={L.leaderRoundsDownTitle}
          body={
            <span data-testid="evc-wiz-rounds-down-body">
              {fill(L.leaderRoundsDownBody, { round: pendingRoundsDown + 1 })}
            </span>
          }
          cancelLabel={L.cancel}
          confirmLabel={L.confirm}
          onCancel={() => setPendingRoundsDown(null)}
          onConfirm={() => applyLeaderRounds(pendingRoundsDown)}
          cancelTestId="evc-wiz-rounds-down-cancel"
          confirmTestId="evc-wiz-rounds-down-ok"
        />
      )}

      {/* [PW-1594 · §5.13.4] 하향 평가자 확정 실패 · 다른 담당자가 먼저 고침. 상태는 미확정 그대로. */}
      {leaderToast && (
        <Toast
          tone="error"
          message={leaderToast === 'conflict' ? L.leaderAsgConflict : leaderFailText}
          onClose={() => setLeaderToast(null)}
          closeLabel={L.leaderAsgToastClose}
          data-testid={`evc-la-toast-${leaderToast}`}
        />
      )}

      {renderReminderPanel()}

      {/* [PW-1013] 리마인더 칸의 확인(당사자 해제 · 저장 문구로 바꾸기 · 같은 이름 덮어쓰기) —
          예전엔 브라우저 기본 확인 창이었다. 막을 누르거나 취소하면 아무것도 바꾸지 않는다. */}
      {pendingAsk && (
        <AppConfirmModal
          title={pendingAsk.title}
          cancelLabel={L.cancel}
          confirmLabel={L.confirm}
          onCancel={() => answerAsk(false)}
          onConfirm={() => answerAsk(true)}
          testId={pendingAsk.testId}
          cancelTestId={`${pendingAsk.testId}-cancel`}
          confirmTestId={`${pendingAsk.testId}-ok`}
        />
      )}

      {/* 덮어쓰기 확인 — 이미 입력한 값이 있을 때만 뜬다. */}
      {pendingTplVersion && (
        <AppConfirmModal
          title={L.tplVersionResetTitle}
          body={L.tplVersionResetBody}
          cancelLabel={L.cancel}
          confirmLabel={L.confirm}
          onCancel={() => setPendingTplVersion(null)}
          onConfirm={() => {
            applyTplPreset(pendingTplVersion);
            setPendingTplVersion(null);
          }}
          cancelTestId="evc-tpl-version-reset-cancel"
          confirmTestId="evc-tpl-version-reset-confirm"
        />
      )}

      {pendingPresetId && (
        <AppConfirmModal
          title={L.presetOverwriteTitle}
          body={L.presetOverwriteBody}
          cancelLabel={L.cancel}
          confirmLabel={L.confirm}
          onCancel={() => setPendingPresetId(null)}
          onConfirm={() => void loadPendingSource(pendingPresetId)}
          cancelTestId="evc-wiz-preset-overwrite-cancel"
          confirmTestId="evc-wiz-preset-overwrite-confirm"
        />
      )}

      {/* PW-1460 — 대상 중복 확인 창. 막지 않는 안내라 «확인» 하나뿐이다(정책 §7.A-1). */}
      {committeeDupOpen && committeeDupRows.length > 0 && (
        <AppConfirmModal
          title={L.wizardCalibDupTitle ?? '대상자가 중복되었습니다'}
          body={
            <div>
              <p>
                {fill(
                  L.wizardCalibDupSub ?? '{{count}}명이 2개 이상의 캘리브레이션에 포함됩니다',
                  { count: committeeDupRows.length },
                )}
              </p>
              <ul className="evc-wiz-calib-dup-list">
                {committeeDupRows.map(({ member: m, titles }) => (
                  <li key={m.id} data-testid="evc-wiz-calib-dup-row">
                    <b>{m.name}</b>{' '}
                    <span className="evc-wiz-calib-dup-meta">
                      {[committeeDeptLabelOf(m), optionName('jobLevel', m.jobLevel)].filter(Boolean).join(' · ')}
                    </span>{' '}
                    <span className="evc-wiz-calib-dup-titles">{titles.join(' · ')}</span>
                  </li>
                ))}
              </ul>
              <p className="evc-wiz-calib-dup-note">
                {L.wizardCalibDupNote ??
                  '1차 원칙상 캘리브레이션 간 대상자는 중복되지 않아야 합니다. 중복은 허용되나(예: 팀장급/디렉터급 이중 조정), 의도치 않은 중복인지 확인하세요.'}
              </p>
            </div>
          }
          hideCancel
          confirmLabel={L.wizardCalibDupConfirm ?? L.confirm ?? '확인'}
          onCancel={() => setCommitteeDupOpen(false)}
          onConfirm={() => setCommitteeDupOpen(false)}
          testId="evc-wiz-calib-dup-modal"
          confirmTestId="evc-wiz-calib-dup-confirm"
        />
      )}

      {/* PW-1461 · 정책 §4.5 — 새로 생긴 단계 겹침 안내. 막지 않는다(일정 수정 창과 같은 창). */}
      <EvalScheduleOverlapAlert
        pairs={overlapAlert}
        labels={L}
        onClose={() => setOverlapAlert(null)}
      />
    </>
  );

  // 화면 안 한 칸으로 뜰 때 — 오버레이도 포털도 쓰지 않는다. 위에 뜨는 창들만 꺼낸다.
  if (isSingleStep) {
    return (
      <>
        <div className={`evc-wiz is-inline${isPage ? ' is-page' : ''}`}>
          {wizardContent}
          {wizardFooter}
        </div>
        {wizardOverlays}
      </>
    );
  }

  // 화면으로 띄울 때(평가 시안 cycle-wizard-step*.html) — 창 틀 없이 «← 제목» 줄을 위에 둔다.
  // 뒤로 화살표는 창의 닫기(✕)와 같은 길(requestClose — 이탈 확인)이다.
  if (presentation === 'page') {
    return (
      <>
        <div className="evc-wiz is-page" data-testid="evc-wiz">
          <div className="evc-wiz-page-head">
            {/* 2026-12-09 사용자 결정 — 제목 왼쪽 ← 뒤로 아이콘 버튼은 모든 화면에서 두지 않는다(위 탭·세그먼트로 오간다) */}
            <h1 className="evc-wiz-page-title" id="evc-wiz-title">
              {wizardTitleTag ? (
                <>
                  <span data-testid="evc-wiz-title">{wizardTitleTag.name}</span>
                  <StatusBadge className="evc-mode-badge" data-testid="evc-wiz-title-tag">
                    {wizardTitleTag.tag}
                  </StatusBadge>
                </>
              ) : (
                <span data-testid="evc-wiz-title">{wizardTitle}</span>
              )}
            </h1>
            {titleHelp}
            <div className="evc-wiz-page-tools">{draftTools}</div>
          </div>
          {wizardContent}
          {wizardFooter}
        </div>
        {wizardOverlays}
      </>
    );
  }

  // 여러 단계로 띄울 때는 공용 창 틀(ModalShell · PW-832)이 막·제목·닫기·Esc 를 맡는다.
  // 위자드의 발(이전·임시저장·다음/생성)은 모양이 달라 틀의 기본 버튼 대신 통째로 넘긴다.
  // 위에 뜨는 창들은 틀의 «형제»로 둔다 — 안에 두면 그 창의 클릭이 위자드 막까지 올라간다.
  return (
    <>
      <ModalShell
        title={
          wizardTitleTag ? (
            <>
              <span data-testid="evc-wiz-title">{wizardTitleTag.name}</span>
              <StatusBadge className="evc-mode-badge" data-testid="evc-wiz-title-tag">
                {wizardTitleTag.tag}
              </StatusBadge>
            </>
          ) : (
            <span data-testid="evc-wiz-title">{wizardTitle}</span>
          )
        }
        titleAside={titleHelp}
        titleId="evc-wiz-title"
        closeLabel={L.close}
        onClose={requestClose}
        zIndex={1000}
        className={`evc-shell is-xwide has-own-footer evc-wiz-shell${step === 1 && tplSideSheet ? ' has-tpl-sheet' : ''}`}
        /* PW-2683 — 제목·안내 줄·단계 표는 위에 두고 본문(.evc-wiz-body)만 스크롤한다. */
        contentClassName="evc-wiz-shell-content"
        bodyClassName="evc-wiz-shell-frame"
        testId="evc-wiz"
        footer={wizardFooter}
      >
        {wizardContent}
      </ModalShell>
      {wizardOverlays}
    </>
  );
}
