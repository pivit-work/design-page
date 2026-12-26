import { useState } from 'react';
import { CloseGlyph } from '../shared/lineIcons.jsx';
import EvalTemplateItemSettings from './EvalTemplateItemSettings.jsx';
import Select from '../shared/Select.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import AiMark from '../shared/AiMark.jsx';
import { GripIcon, ReorderHandle } from '../shared/ReorderHandle.jsx';
import { FieldInfo } from './evalFieldMeta.jsx';
import { useHandleReorder } from './useHandleReorder.js';
import { MAX_GRADE_KEYWORDS, parseGradeKeywords } from './evalGradeKeywords.js';
import { gradeRatioOk } from './evalTemplateGradeRules.js';
import {
  QUESTION_TYPES,
  fill,
  filledOptions,
  isNoteItem,
  scaleMaxOf,
  sectionDisplayName,
  shownIdentity, isAiDraftOn, supportsGrowthType } from './evalTemplateItemModel.js';

export { GripIcon, ReorderHandle };

/**
 * [PW-602 ④] 설명 항목의 행 제목. 제목은 «선택»이라 비어 있을 수 있는데, 그때 행이
 * 통째로 빈칸이면 무엇이 놓였는지 알 수 없다 — 본문 첫 줄을 대신 보여 주고, 본문도
 * 없으면 `(본문 없음)` 이라고 적는다(저장은 막지 않는다 — 작성 중일 수 있다).
 */
const noteRowText = (q, L) =>
  q.text ||
  String(q.description ?? '')
    .split('\n')
    .find((l) => l.trim()) ||
  L.noteEmptyBody;

/**
 * 평가지 빌더의 두 몸통 — **등급 체계 줄**과 **평가 항목 줄**.
 *
 * ## 왜 부품으로 갈랐나 (PW-527 ①②)
 *
 * `screen-eval-template-library.policy.md` §6.3 — 「이 화면의 빌더는 위자드 2단계와 **같은
 * 컴포넌트**다. 따라서 ① 등급 체계(기준 정보) → ② 평가 항목 순서, 항목별 설정 패널
 * (척도 길이·선택지·가이드 문구 표시 방식·결과 공개 범위), 등급 ▲▼ 순서 이동이 여기에도
 * 그대로 적용된다. **한쪽에만 반영되면 버그로 본다**」.
 *
 * 그 「한쪽에만 반영」이 실제로 일어난 상태였다 — 마법사 2단계에는 설정 패널과 ▲▼ 가 있고,
 * 「평가 템플릿」 화면의 [편집] 창에는 이름 칸만 있었다. 그 창에는 「척도·선택지·공개 범위는
 * 여기서 바꿀 수 없습니다」 안내문까지 붙어 있었고, 그 안내문이 곧 §6.3 위반이었다.
 *
 * 두 화면이 필요로 하는 것이 완전히 같지는 않다(마법사에는 드래그 재배열·항목별 미리보기·
 * 피평가자 숨김이 더 있다). 그래서 **다른 부분은 슬롯으로 열어 두고 같은 부분만 부품이 갖는다** —
 * 갈라져도 되는 것과 갈라지면 안 되는 것을 코드가 구분하게 한다.
 */

/* ── 등급 체계 ───────────────────────────────────────────────────────── */

/**
 * 앱이 넣어 둔 기본 글을 화면 언어로 보이는 입력칸(pivit-work PW-3930). `value` 는 저장값, `shown` 은 보이는 글자다.
 * 치는 동안에는 적은 글자 그대로 둔다 — «탁월»까지 친 순간 «Exceeds»로 바뀌면 이어 친 «함»이 뒤에 붙는다.
 */
export function PresetTextInput({ value, shown, onChange, onBlur, as: Input = 'input', ...rest }) {
  const [typing, setTyping] = useState(false);
  return (
    <Input
      {...rest}
      value={typing ? value : shown}
      onChange={(e) => {
        setTyping(true);
        onChange(e);
      }}
      onBlur={(e) => {
        setTyping(false);
        onBlur?.(e);
      }}
    />
  );
}

/**
 * 등급 줄 목록 — ⋮⋮ 손잡이 · 순번 · 이름 · 설명 · 기대 키워드(PW-1840) · (상대평가면) 비율 · 삭제.
 *
 * 순서는 평가 항목과 같은 드래그 앤 드롭으로 바꾼다 (policy §5.4.4, PW-433 후속 2026-10-14).
 * 종전에는 ▲▼ 버튼이었다 — 행 안 입력칸 3개에서 글자를 끌면 행이 끌려가기 때문이다. 그래서
 * **끌기는 손잡이에서만** 시작된다. 입력칸에서 글자를 골라도 행은 그대로다.
 * 손잡이에서 ↑/↓ 로도, 터치로도 옮긴다 — 평가 항목 줄과 같은 규칙이다 (PW-1971, `useHandleReorder`).
 * 행을 통째로 옮기므로 비율도 행을 따라간다. 순번은 옮긴 뒤 위에서부터 다시 매겨진다.
 *
 * `onReorder(from, to)` — `from` 행을 빼서 `to` 자리에 넣는다.
 */
// 21번째부터는 저장하지 않는다 — 칸 아래 안내(hr.policy §5.4.5 엣지)
const keywordsOver = (g) => parseGradeKeywords(g.keywords).length > MAX_GRADE_KEYWORDS;

export function EvalTemplateGradeRows({
  grades,
  labels: L,
  absolute = true,
  invalidAt = () => false,
  minGrades = 2,
  onReorder,
  onUpdate,
  onRemove,
  testPrefix = 'evc-tpl-grade',
  /** 입력칸에 보이는 글자를 바꾸는 함수 `(kind, text) => text` — 기본 등급 이름 · 설명용(pivit-work PW-3930). 저장값(`grades`)은 그대로이고, 고친 글자만 `onUpdate` 로 나간다 */
  displayText = keepRowText,
}) {
  // 고리 이름은 꺼내 쓴다 — 묶음째 들고 있으면 렌더 검사가 `ref` 에 건 값과 한 덩어리로 본다.
  const { bindList, rowProps, rowClass, handleProps } = useHandleReorder({
    count: grades.length,
    onReorder,
  });
  // PW-2655 — 칸 안 안내(«기대 키워드 — 쉼표로 구분 · …»)는 좁은 칸에서 잘렸다. 칸 안은 그 등급의 짧은 예시,
  // 등급 줄 위에 «이름 · 설명 · 기대 키워드» 머리 한 번(hr.policy §5.4.5 «자리» 덧붙임 · David 11-09).
  // 쓰는 법(L.gradeKeywordsHelp)은 이 부품이 아니라 부르는 쪽의 «등급 체계» 제목 옆 ⓘ 에 둔다(같은 덧붙임 ③).
  // 예시는 기본 등급 이름일 때만 그 등급 것, 이름을 바꾼 등급은 공통 예시.
  const keywordsPlaceholderOf = (g) => {
    const name = String(displayText('grade', g.label ?? '')).trim();
    const hit = ['Top', 'Mid', 'Low'].find((k) => name && L[`gradeKeywordsEx${k}Grade`] === name);
    return (hit && L[`gradeKeywordsEx${hit}`]) || L.gradeKeywordsPlaceholder;
  };
  return (
    <div className="evc-tpl-grades" ref={bindList}>
      {L.gradeHeadName ? (
        <div className="evc-tpl-grade evc-tpl-grade-head" data-testid={`${testPrefix}-head`}>
          <span />
          <span />
          <span>{L.gradeHeadName}</span>
          <span>{L.gradeHeadDesc}</span>
          <span>{L.gradeHeadKeywords}</span>
          {/* 줄마다 있는 × 칸(auto)이 머리에 없으면 나머지 칸이 그만큼 넓어져 아래 입력 칸과 어긋난다 — 같은 폭으로 비워 둔다. */}
          <span className="evc-tpl-x evc-tpl-grade-head-x" aria-hidden="true"><CloseGlyph size={14} style={{ verticalAlign: 'middle' }} /></span>
        </div>
      ) : null}
      {grades.map((g, i) => (
        <div
          key={i}
          {...rowProps(i)}
          className={`evc-tpl-grade ${rowClass(i)}`.trim()}
          data-testid={`${testPrefix}-row-${i}`}
        >
          <ReorderHandle
            handleProps={handleProps(i)}
            label={L.gradeDragHint}
            className="evc-tpl-grade-handle"
            testId={`${testPrefix}-handle-${i}`}
          />
          <span className="evc-tpl-grade-no" data-testid={`${testPrefix}-no-${i}`}>
            {i + 1}
          </span>
          <PresetTextInput
            className={`evc-input${invalidAt(g, i) ? ' is-invalid' : ''}`}
            value={g.label}
            shown={displayText('grade', g.label ?? '')}
            aria-label={L.gradeRowLabel ? fill(L.gradeRowLabel, { n: i + 1 }) : undefined}
            placeholder={L.gradeLabelPlaceholder}
            onChange={(e) => onUpdate(i, 'label', e.target.value)}
            data-testid={`${testPrefix}-label-${i}`}
          />
          <PresetTextInput
            className="evc-input"
            value={g.desc ?? ''}
            shown={displayText('gradeDescription', g.desc ?? '')}
            placeholder={L.gradeDescPlaceholder}
            onChange={(e) => onUpdate(i, 'desc', e.target.value)}
            data-testid={`${testPrefix}-desc-${i}`}
          />
          {/* PW-1840 · hr.policy §5.4.5 — 등급 설명과 같은 입력칸. 하향 리뷰 「정합성 검토」의 기준이다.
              글(`g.keywords`)로 받아 그대로 두고, 나누는 것은 저장하는 쪽(`gradeKeywordsForSave`)이다. */}
          <input
            className={`evc-input${keywordsOver(g) ? ' is-invalid' : ''}`}
            value={g.keywords ?? ''}
            placeholder={keywordsPlaceholderOf(g)}
            aria-label={L.gradeHeadKeywords || L.gradeKeywordsPlaceholder}
            onChange={(e) => onUpdate(i, 'keywords', e.target.value)}
            data-testid={`${testPrefix}-keywords-${i}`}
          />
          {!absolute && (
            <input
              type="number"
              className={`evc-input evc-tpl-grade-ratio${gradeRatioOk(g.ratio) ? '' : ' is-invalid'}`}
              value={g.ratio ?? ''}
              aria-invalid={gradeRatioOk(g.ratio) ? undefined : true}
              /* 적은 값을 그대로 둔다 — 비운 칸을 말없이 0 으로 바꾸지 않고 목록 아래 안내로 알린다(pivit-work PW-2569) */
              onChange={(e) => onUpdate(i, 'ratio', e.target.value === '' ? null : Number(e.target.value))}
              data-testid={`${testPrefix}-ratio-${i}`}
            />
          )}
          <button
            type="button"
            className="evc-tpl-x"
            onClick={() => onRemove(i)}
            disabled={grades.length <= minGrades}
            aria-label={L.delete}
            data-testid={`${testPrefix}-del-${i}`}
          >
            <CloseGlyph size={14} style={{ verticalAlign: 'middle' }} />
          </button>
          {/* × 뒤에 둔다 — 키워드 칸 아래(다음 줄 5열)로 내려가고 × 는 제 줄에 남는다 */}
          {keywordsOver(g) && (
            <span className="evc-tpl-ratiosum is-invalid evc-tpl-grade-kw-over" data-testid={`${testPrefix}-keywords-over-${i}`}>
              {L.gradeKeywordsMax}
            </span>
          )}
        </div>
      ))}
    </div>
  );
}

/**
 * 등급 줄 아래 한 줄 — «+ 등급 추가» · 비율 합계 · 막는 이유.
 *
 * ## 왜 부품으로 옮겼나 (PW-2094)
 *
 * 마법사 2단계의 이 줄(`.evc-tpl-grade-foot`)을 값 그대로 꺼냈다. 다른 두 곳은 «+ 등급 추가»
 * 버튼만 각자 그려서, 이름이 비거나 겹쳐도 목록 아래에 아무 말이 없었고 등급 수 상한도
 * 없었다. 판정은 `templateGradeIssues` 한 벌을 받는다(§5.4.2 — 10개면 추가를 막고
 * «등급은 최대 10개까지», 어긴 칸은 빨갛게 하고 목록 아래에 모아 알린다).
 */
export function EvalTemplateGradeFoot({
  issues,
  labels: L,
  absolute = true,
  onAdd,
  disabled = false,
  icon = null,
  testPrefix = 'evc-tpl',
}) {
  return (
    <div className="evc-tpl-grade-foot">
      <button
        type="button"
        className="evc-btn is-ghost"
        onClick={onAdd}
        disabled={disabled || issues.atMax}
        data-testid={`${testPrefix}-add-grade`}
      >
        {icon}
        {icon ? ' ' : null}
        {L.templateAddGrade}
      </button>
      {issues.atMax && (
        <span className="evc-tpl-ratiosum" data-testid={`${testPrefix}-max-grades`}>
          {L.templateMaxGrades}
        </span>
      )}
      {!absolute && (
        <span
          className={`evc-tpl-ratiosum${issues.ratioInvalid ? ' is-invalid' : ''}`}
          data-testid={`${testPrefix}-ratio-sum`}
        >
          {fill(L.templateRatioSum, { sum: issues.ratioSum })}
        </span>
      )}
      {!absolute && issues.ratioRowBad && (
        <span className="evc-tpl-ratiosum is-invalid" role="alert" data-testid={`${testPrefix}-ratio-row-warn`}>
          {L.templateRatioRowRange}
        </span>
      )}
      {issues.hasEmpty && (
        <span className="evc-tpl-ratiosum is-invalid" data-testid={`${testPrefix}-empty-warn`}>
          {L.templateBlockGradeLabel}
        </span>
      )}
      {issues.dupLabels.size > 0 && (
        <span className="evc-tpl-ratiosum is-invalid" data-testid={`${testPrefix}-dup-warn`}>
          {L.templateDupWarn}
        </span>
      )}
    </div>
  );
}

/**
 * 항목 목록 아래의 «추가» 줄 — 질문 추가 · 설명 추가.
 *
 * ## 왜 부품으로 옮겼나 (PW-602 ④)
 *
 * 「평가 템플릿」 화면의 [편집] 창에는 유형 셀렉트가 없어 항목이 늘 서술형으로 태어난다.
 * 설명 항목은 응답 유형이 아니라 **다른 축**(`itemKind`)이라 셀렉트에 값을 하나 더하는
 * 것으로 표현되지 않고, 별도의 «만드는 자리»가 필요하다.
 *
 * 그 자리를 호출부에서 각자 그리면 두 화면의 추가 줄이 갈라진다 — 마법사와 [편집] 창이
 * 같은 빌더여야 한다는 것이 §6.3 이고, 그것이 이 파일이 존재하는 이유다.
 *
 * ## 🔴 버튼은 `.evc-btn` 이다 — `.evc-tpl-additem` 이 아니다 (PW-602 되돌림)
 *
 * 처음 만들 때 두 버튼에 `.evc-tpl-additem` 을 붙이고 「기존 모양 그대로라 새로 만든
 * 모양이 없다」고 적었는데, **그 클래스는 버튼의 모양이 아니라 «줄» 의 모양**이다
 * (`display: grid` + `grid-template-columns: 100px 1fr 96px auto` — 마법사의 항목 추가
 * 폼에서 입력칸 셋과 버튼을 한 줄에 세우는 틀). 버튼에 붙이면 버튼이 폭을 꽉 채운
 * 격자가 되고, 아이콘이 첫 칸에 글자가 둘째 칸에 떨어지며, 테두리·배경·여백은
 * 하나도 안 들어와 브라우저 기본 버튼으로 보인다.
 *
 * 이 파일 안에서 «버튼» 의 모양은 언제나 `.evc-btn` 이다. 줄을 세우는 것은 감싸는
 * `.evc-tpl-addrow` 가 한다 — 모양(버튼)과 배치(줄)를 다른 요소가 맡는다.
 */
export function EvalTemplateAddRow({
  labels: L,
  onAddItem,
  onAddNote,
  icon = null,
  testPrefix = 'evc-tpl',
  /**
   * [PW-2094] 새 항목의 응답 유형 고르기 — `[{ value, label }]`. 주면 «항목 추가» 앞에 마법사
   * 추가 폼과 같은 유형 셀렉트와 «유형은 여기서만 정한다» 안내(§5.11-E)가 선다.
   * 안 주면 종전대로 버튼만 그린다.
   */
  typeOptions = null,
  typeValue,
  onTypeChange,
}) {
  return (
    <div className="evc-tpl-addrow">
      {typeOptions && (
        <Select
          className="evc-input evc-tpl-addrow-type"
          value={typeValue}
          onChange={(e) => onTypeChange?.(e.target.value)}
          aria-label={L.typeLabel}
          data-testid={`${testPrefix}-add-type`}
        >
          {typeOptions.map((o) => (
            <option key={o.value} value={o.value}>{o.label}</option>
          ))}
        </Select>
      )}
      {/* PW-2655 — «만든 뒤에는 유형을 바꿀 수 없습니다 — 지금 정해 주세요.»는 유형 고르기 칸 옆 ⓘ(hr.policy §5.11-E 덧붙임). */}
      {typeOptions && L.typeFixedNote && (
        <span data-testid={`${testPrefix}-add-type-fixed-note`}>
          <FieldInfo description={L.typeFixedNote} />
        </span>
      )}
      <button
        type="button"
        className="evc-btn is-ghost"
        onClick={onAddItem}
        data-testid={`${testPrefix}-add-item`}
      >
        {icon}
        {L.addItem}
      </button>
      {onAddNote && (
        <button
          type="button"
          className="evc-btn is-ghost"
          onClick={onAddNote}
          data-testid={`${testPrefix}-add-note`}
        >
          {icon}
          {L.addNote}
        </button>
      )}
    </div>
  );
}

/* ── 평가 항목 ───────────────────────────────────────────────────────── */

/**
 * 항목 한 줄 + 그 아래 설정 패널.
 *
 * 행에 요약 배지를 두는 이유: 패널을 열지 않아도 무엇이 설정됐는지 읽혀야 한다
 * (policy §5.11-C 「행 요약 배지」). 안 보이는 값을 지우던 것이 PW-482 의 뿌리였다.
 *
 * `leading`·`trailing` 은 화면마다 다른 것을 넣는 자리다 — 마법사는 드래그 손잡이와
 * 항목별 미리보기·피평가자 숨김을, 라이브러리는 이름 입력을 넣는다.
 */
const keepRowText = (_kind, text) => text;

export function EvalTemplateItemRow({
  q,
  labels: L,
  reviewType,
  open = false,
  onToggleSettings,
  onRemove,
  disclosureSupported,
  disclosure,
  options,
  onPatch,
  onPatchOption,
  onAddOption,
  onRemoveOption,
  onPatchDisclosure,
  onToggleAudience,
  /** [PW-1831 J-9] 주면 공개 범위 블록 아래 「이 공개 범위를 모든 질문 항목에 적용」이 생긴다(마법사 2단계). */
  onApplyDisclosureToAll,
  containerProps = {},
  className = '',
  leading = null,
  trailing = null,
  /**
   * 설정 버튼 «뒤», 삭제 버튼 «앞»에 들어가는 버튼들. 마법사의 항목별 미리보기(👁)가
   * 원래 그 자리라, 슬롯을 나누지 않으면 버튼 차례가 바뀐다.
   */
  actions = null,
  showSection = true,
  showText = true,
  /** [PW-602 ①] 잠긴 단계에서는 설정 패널의 유형 안내를 띄우지 않는다 (policy §5.11-E). */
  phaseLocked = false,
  /**
   * 작성자 표기가 실명이 아닐 때 `공개 익명`·`공개 관계만` 배지를 함께 그린다 (PW-482).
   * 마법사 행에는 그 자리에 별도 토글(피평가자 숨김)이 이미 있어 기본값은 끔이다.
   */
  showDisclosureBadge = false,
  /**
   * 항목 이름을 «이 줄에서» 고치는 화면을 위한 입력칸. 마법사는 이름을 여기서 고치지
   * 않으므로(항목 추가 줄에서 짓는다) 넘기지 않는다 — 넘긴 화면만 입력칸을 갖는다.
   */
  textInput = null,
  settingsIcon,
  testId,
  /** 보이는 글자를 바꾸는 함수 `(kind, text) => text` — 구역 딱지 · 항목 이름 글자만(pivit-work PW-3926). 입력칸 값은 그대로, 안 주면 글자 그대로 */
  displayText = keepRowText,
}) {
  return (
    <div
      {...containerProps}
      className={`evc-tpl-item${className ? ` ${className}` : ''}`}
      data-testid={testId ?? `evc-tpl-item-${q.id}`}
    >
      {leading}
      {showSection && q.section && (
        // [PW-1886] 구분별 색은 기획 시안의 것이라 디자이너 근거가 없다 — 매니저 KR 상세 회색 태그로 그린다.
        <span className="evc-tpl-item-section">{displayText('evalSection', sectionDisplayName(q.section))}</span>
      )}
      {textInput && (
        <PresetTextInput
          className={`evc-input evc-tpl-item-input${textInput.invalid ? ' is-invalid' : ''}`}
          value={textInput.value}
          shown={displayText('evalQuestion', textInput.value ?? '')}
          aria-label={textInput.ariaLabel}
          placeholder={textInput.placeholder}
          onChange={textInput.onChange}
          data-testid={textInput.testId}
        />
      )}
      {showText && !textInput && (
        <span className={`evc-tpl-item-text${isNoteItem(q) && !q.text ? ' is-muted' : ''}`}>
          {isNoteItem(q) ? noteRowText(q, L) : displayText('evalQuestion', q.text)}
        </span>
      )}
      {/* [PW-602 ④] 설명은 응답 «유형»이 없다 — 다른 축(itemKind)이라 배지도 따로 찍는다. */}
      <span className="evc-tpl-item-type">
        {isNoteItem(q)
          ? L.qKindNote
          : L[QUESTION_TYPES.find((t) => t.id === q.type)?.labelKey] || q.type}
      </span>
      {q.type === 'rating' && !isNoteItem(q) && (
        <StatusBadge className="evc-tpl-item-badge" data-testid={`evc-tpl-badge-scale-${q.id}`}>
          {fill(L.scaleRangeBadge, { max: scaleMaxOf(q) })}
        </StatusBadge>
      )}
      {q.type === 'checkbox' && !isNoteItem(q) && (
        <StatusBadge className="evc-tpl-item-badge" data-testid={`evc-tpl-badge-options-${q.id}`}>
          {fill(L.optionsCountBadge, { count: filledOptions(q).length })}
          {q.allowMultiple ? ` · ${L.optionsMultiBadge}` : ''}
        </StatusBadge>
      )}
      {/* [PW-1262 ③] 셀프 답을 동료 리뷰에 참고로 보이는 질문. 켠 것만 알린다(처음엔 꺼짐). */}
      {q.peerVisible && !isNoteItem(q) && (
        <StatusBadge className="evc-tpl-item-badge" data-testid={`evc-tpl-badge-peer-visible-${q.id}`}>
          {L.peerVisibleBadge}
        </StatusBadge>
      )}
      {/* PW-482 — 작성자 표기가 실명이 아닐 때만 알린다. 실명은 기본값이라 배지가
          정보를 더하지 않는다. */}
      {showDisclosureBadge &&
        q.disclosure?.identity &&
        q.disclosure.identity !== 'named' && (
          <StatusBadge
            className="evc-tpl-item-badge"
            data-testid={`evc-tpl-badge-disclosure-${q.id}`}>
            {/* [PW-2426] 상향 항목의 옛 «관계만»은 «익명»으로 보인다(HR 정책 §5.12.3). */}
            {fill(L.disclosureBadge, {
              identity:
                L[`identity_${shownIdentity(q.disclosure.identity, reviewType)}`] ??
                shownIdentity(q.disclosure.identity, reviewType),
            })}
          </StatusBadge>
        )}
      {q.description && !isNoteItem(q) && (q.descriptionDisplay || 'tooltip') !== 'hidden' && (
        <StatusBadge className="evc-tpl-item-badge" data-testid={`evc-tpl-badge-guide-${q.id}`}>
          {L.guideBadge}
        </StatusBadge>
      )}
      {/* [PW-3158 · hr §5.11-G «행 요약 배지»] 리포트 칸을 고른 셀프 서술형 — «리포트 · 강점» 등. 라벨이 없는 호출부엔 띄우지 않는다. */}
      {q.growthType && supportsGrowthType(q, reviewType) && L[`growthBadge_${q.growthType}`] && (
        <StatusBadge className="evc-tpl-item-badge" data-testid={`evc-tpl-badge-growth-${q.id}`}>
          {L[`growthBadge_${q.growthType}`]}
        </StatusBadge>
      )}
      {/* [PW-3076 · hr §5.11-C] 항목 설정 «AI 초안»이 켜진 서술형 — 패널을 열지 않아도 읽히게.
          마법사·평가 템플릿 같은 행. 디자이너 AI 딱지(.ons-ai-tag)의 작은 판 .okr-ai-tag(PW-2683). */}
      {L.templateAiBadge && isAiDraftOn(q) && (
        <StatusBadge className="okr-ai-tag" data-testid={`evc-tpl-badge-ai-${q.id}`}>
          <AiMark />
          <span>{L.templateAiBadge}</span>
        </StatusBadge>
      )}
      {trailing}
      {/* PW-433 — 개정 전에는 동작 없는 버튼이었다(policy §5.11-C).
          PW-527 ① — 「평가 템플릿」 화면의 [편집] 창에는 이 버튼 자체가 없었다. */}
      <button
        type="button"
        className={`evc-tpl-x${open ? ' is-on' : ''}`}
        onClick={onToggleSettings}
        aria-label={L.itemSettings}
        title={L.itemSettings}
        aria-expanded={open}
        data-testid={`evc-tpl-item-settings-${q.id}`}
      >
        {settingsIcon ?? '✎'}
      </button>
      {actions}
      {onRemove && (
        <button
          type="button"
          className="evc-tpl-x"
          onClick={onRemove}
          aria-label={L.delete}
          data-testid={`evc-tpl-item-del-${q.id}`}
        >
          <CloseGlyph size={14} style={{ verticalAlign: 'middle' }} />
        </button>
      )}
      {open && (
        <EvalTemplateItemSettings
          q={q}
          labels={L}
          reviewType={reviewType}
          disclosureSupported={disclosureSupported}
          disclosure={disclosure}
          options={options}
          onPatch={onPatch}
          onPatchOption={onPatchOption}
          onAddOption={onAddOption}
          onRemoveOption={onRemoveOption}
          onPatchDisclosure={onPatchDisclosure}
          onToggleAudience={onToggleAudience}
          onApplyDisclosureToAll={onApplyDisclosureToAll}
          onClose={onToggleSettings}
          phaseLocked={phaseLocked}
        />
      )}
    </div>
  );
}
