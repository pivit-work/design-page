import { CloseGlyph } from '../shared/lineIcons.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import EvalNoteBlock from './EvalNoteBlock.jsx';
import { AlertIcon } from './evalIcons.jsx';
import Button from '../shared/Button.jsx';
import {
  CHECK_MAX_OPTIONS,
  CHECK_MIN_OPTIONS,
  DEFAULT_MIN_RESPONSES,
  DISCLOSURE_AUDIENCES,
  SELF_DISCLOSURE_AUDIENCES,
  GROWTH_TYPE_OPTIONS,
  GUIDE_DISPLAYS,
  identityOptionsFor,
  shownIdentity,
  QUESTION_TYPES,
  SCALE_MAX_MAX,
  SCALE_MAX_MIN,
  SCALE_PRESETS,
  clampScaleMax,
  fill,
  isNoteItem,
  scaleMaxOf,
  supportsGrowthType,
  supportsPeerVisible, isAiDraftOn } from './evalTemplateItemModel.js';

/** 가이드 문구가 이보다 길면 「툴팁을 권합니다」 힌트를 띄운다 — 차단하지 않는다(§5.11-D). */
const GUIDE_LONG_AT = 200;

/**
 * 평가 «항목 하나»의 설정판 — 척도 길이·양끝 의미(§5.11-A) · 체크 선택지·복수 선택(§5.11-B) ·
 * 작성 가이드 문구와 표시 방식(§5.11-D) · 결과 공개 범위 4축(§5.12).
 *
 * ## 두 화면이 나눠 쓴다 (PW-527 ①)
 *
 * 원래 `EvalCycleWizard.jsx` 안에만 있던 `ItemSettingsPanel` 이다. 마법사 2단계와
 * 「평가 템플릿」 화면의 [편집] 창이 **같은 이 부품**을 쓴다 —
 * `screen-eval-template-library.policy.md` §6.3 「이 화면의 빌더는 위자드 2단계와 같은
 * 컴포넌트다 … 한쪽에만 반영되면 버그로 본다」.
 *
 * 🔴 **라이브러리 전용 설정판을 따로 만들지 않는다.** 같은 판이 둘이 되면 다음에 한쪽만
 * 고쳐져 갈라진다. PW-482 가 「그래서 아예 두지 말자」로 잠시 닫아 둔 자리이고, 기획서가
 * 「나눠 쓰라」로 확정했다.
 *
 * 이 부품은 **상태를 갖지 않는다.** 값을 바꾸는 일은 전부 `onPatch*` 로 호출부에 넘긴다 —
 * 마법사는 위자드 초안에, 라이브러리는 편집 초안에 반영한다. 저장 시점도 호출부가 정한다
 * (패널 조작만으로는 서버를 부르지 않는다 — §5.11-C 「API 호출」).
 */
export default function EvalTemplateItemSettings({
  q,
  labels: L,
  reviewType,
  disclosureSupported,
  disclosure,
  options,
  onPatch,
  onPatchOption,
  onAddOption,
  onRemoveOption,
  onPatchDisclosure,
  onToggleAudience,
  /**
   * [PW-1831 J-9 · HR §5.10-E] 이 항목의 공개 범위를 평가지의 다른 질문 항목에도 복사한다(확인은 호출부가 받는다).
   * 안 주면 버튼이 없다 — 다른 질문 항목이 없을 때·라이브러리 창. [PW-3752] 셀프 평가지에도 있다(공개 대상 둘의 켬·끔만 복사).
   */
  onApplyDisclosureToAll,
  onClose,
  /**
   * [PW-602 ①] 이 단계가 잠겨 있는가(제출이 1건이라도 있는가 — policy §5.10.3 L1·L2).
   *
   * 잠긴 화면에는 유형 안내를 **띄우지 않는다.** 그 자리에는 이미 잠금 사유 문구가 있고,
   * 두 안내가 겹치면 「삭제하면 되나」로 읽히는데 잠긴 단계에서는 **삭제도 막혀 있다** —
   * 할 수 없는 일을 시키는 안내가 된다.
   */
  phaseLocked = false,
}) {
  const scaleMax = scaleMaxOf(q);
  const guideDisplay = q.descriptionDisplay || 'tooltip';
  const isNote = isNoteItem(q);

  // [PW-602 ④] 설명 항목 — 유형별 설정·가이드 표시 방식·결과 공개 범위를 **띄우지 않는다.**
  // 답이 없으므로 그 축들이 성립하지 않는다(데이터 모델 CHECK 가 같은 것을 NULL 로 강제한다).
  // 여기에 「비활성으로 그리기」를 고르지 않은 이유: 비활성 컨트롤은 「지금은 못 쓴다」로
  // 읽히는데, 이 축들은 «나중에도» 성립하지 않는다.
  if (isNote) {
    return (
      <div className="evc-tpl-settings" data-testid={`evc-tpl-settings-${q.id}`}>
        <div className="evc-tpl-set-block is-last">
          <div className="evc-tpl-set-title">
            {L.noteBodyTitle} <span className="evc-tpl-set-note">{L.noteBodyHint}</span>
          </div>
          <textarea
            className="evc-input evc-tpl-set-textarea"
            rows={5}
            value={q.description ?? ''}
            placeholder={L.noteBodyPlaceholder}
            onChange={(e) => onPatch(q.id, { description: e.target.value })}
            data-testid={`evc-tpl-note-body-${q.id}`}
          />
          <p className="evc-tpl-set-help">{L.noteFormatHelp}</p>
          {String(q.description ?? '').trim() && (
            <div className="evc-tpl-note-preview">
              <p className="evc-tpl-set-note">{L.notePreviewLabel}</p>
              <EvalNoteBlock item={q} testId={`evc-tpl-note-preview-${q.id}`} />
            </div>
          )}
        </div>
        <div className="evc-tpl-set-foot">
          <button
            type="button"
            className="evc-btn is-ghost"
            onClick={onClose}
            data-testid={`evc-tpl-settings-close-${q.id}`}
          >
            {L.itemSettingsClose}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="evc-tpl-settings" data-testid={`evc-tpl-settings-${q.id}`}>
      {/* ⓪ 유형 안내 — [PW-602 ①] policy §5.11-E.
          «컨트롤이 아니다» — 배지와 문구뿐이고 누를 수 있는 것을 두지 않는다.
          유형은 항목을 만들 때만 정해지며, 바꾸려면 지우고 새로 만든다. */}
      {!phaseLocked && (
        <div className="evc-tpl-kind-note" data-testid={`evc-tpl-kind-note-${q.id}`}>
          <span className="evc-tpl-item-type">
            {L[QUESTION_TYPES.find((t) => t.id === q.type)?.labelKey] || q.type}
          </span>
          <span className="evc-tpl-set-note">{L.responseTypeFixedNote}</span>
        </div>
      )}
      {q.type === 'rating' && (
        <div className="evc-tpl-set-block">
          <div className="evc-tpl-set-title">{L.scaleSettingsTitle}</div>
          <div className="evc-tpl-set-row">
            <span className="evc-tpl-set-note">{L.scaleFrom}</span>
            <input
              type="number"
              className="evc-input evc-tpl-set-num"
              value={scaleMax}
              min={SCALE_MAX_MIN}
              max={SCALE_MAX_MAX}
              onChange={(e) => onPatch(q.id, { scaleMax: clampScaleMax(e.target.value) })}
              data-testid={`evc-tpl-scalemax-${q.id}`}
            />
            <span className="evc-tpl-set-note">{L.scaleStepFixed}</span>
            {SCALE_PRESETS.map((n) => (
              <button
                type="button"
                key={n}
                className={`evc-type-chip${scaleMax === n ? ' is-on' : ''}`}
                onClick={() => onPatch(q.id, { scaleMax: n })}
                data-testid={`evc-tpl-scale-preset-${q.id}-${n}`}
              >
                {fill(L.scalePresetChip, { n })}
              </button>
            ))}
            {/* [PW-602 ②] 칩은 «바로가기»이지 선택지가 아니다 — policy §5.11-A.
                어드민이 숫자 입력을 «보고도» 「3·5·7·10만 적용될 것 같다」고 읽었다.
                칩 넷이 나란히 강조돼 있으면 그 넷이 목록으로 읽히므로 상시 문구로 갈라 준다.
                (칩에 없는 값이면 위 map 의 `scaleMax === n` 이 전부 거짓이라 넷 다 꺼진
                 채로 그려진다 — 고장이 아니라 정상 상태다.) */}
            <span className="evc-tpl-set-note" data-testid={`evc-tpl-scale-anyvalue-${q.id}`}>
              {fill(L.scaleAnyValueNote, { min: SCALE_MAX_MIN, max: SCALE_MAX_MAX })}
            </span>
          </div>
          {/* 숫자만으로는 '5점이 좋은 쪽인지'조차 알 수 없다 — 역방향 척도를 쓰는 조직이 있다. */}
          <div className="evc-tpl-set-row">
            <span className="evc-tpl-set-note">{L.scaleAnchorMinLabel}</span>
            <input
              className="evc-input"
              value={q.scaleAnchorMin || ''}
              placeholder={L.scaleAnchorMinPlaceholder}
              onChange={(e) => onPatch(q.id, { scaleAnchorMin: e.target.value })}
              data-testid={`evc-tpl-anchor-min-${q.id}`}
            />
            <span className="evc-tpl-set-note">
              {fill(L.scaleAnchorMaxLabel, { max: scaleMax })}
            </span>
            <input
              className="evc-input"
              value={q.scaleAnchorMax || ''}
              placeholder={L.scaleAnchorMaxPlaceholder}
              onChange={(e) => onPatch(q.id, { scaleAnchorMax: e.target.value })}
              data-testid={`evc-tpl-anchor-max-${q.id}`}
            />
          </div>
          <p className="evc-tpl-set-help">{L.scaleFrozenAfterOpen}</p>
        </div>
      )}

      {q.type === 'checkbox' && (
        <div className="evc-tpl-set-block">
          <div className="evc-tpl-set-title">{L.optionsTitle}</div>
          <p className="evc-tpl-set-help">{L.optionsTitleHelp}</p>
          <div className="evc-tpl-options">
            {options.map((o, oi) => (
              <div key={o.id} className="evc-tpl-option">
                <span className="evc-tpl-option-mark">{q.allowMultiple ? '☐' : '○'}</span>
                <input
                  className="evc-input"
                  value={o.label}
                  placeholder={fill(L.optionPlaceholder, { n: oi + 1 })}
                  onChange={(e) => onPatchOption(q, o.id, e.target.value)}
                  data-testid={`evc-tpl-option-${q.id}-${oi}`}
                />
                <button
                  type="button"
                  className="evc-tpl-x"
                  onClick={() => onRemoveOption(q, o.id)}
                  disabled={options.length <= CHECK_MIN_OPTIONS}
                  aria-label={L.delete}
                  data-testid={`evc-tpl-option-del-${q.id}-${oi}`}
                >
                  <CloseGlyph size={14} style={{ verticalAlign: 'middle' }} />
                </button>
              </div>
            ))}
          </div>
          <div className="evc-tpl-set-row">
            <button
              type="button"
              className="evc-btn is-ghost"
              onClick={() => onAddOption(q)}
              disabled={options.length >= CHECK_MAX_OPTIONS}
              data-testid={`evc-tpl-option-add-${q.id}`}
            >
              {L.optionAdd}
            </button>
            <Checkbox
              checked={!!q.allowMultiple}
              onChange={(e) => onPatch(q.id, { allowMultiple: e.target.checked })}
              data-testid={`evc-tpl-allowmultiple-${q.id}`}
              label={L.optionsAllowMultiple}
            />
          </div>
        </div>
      )}

      {/* [PW-882] 리포트 「성장 영역」 칸 — 셀프 평가지의 서술형 질문에만 띄운다.
          리포트가 옮기는 것이 셀프 답의 글이라, 다른 질문에서는 고를 것이 성립하지 않는다.
          고른 칸이 없으면(해당 없음) 그 답은 성장 영역에 나오지 않는다. */}
      {supportsGrowthType(q, reviewType) && (
        <div className="evc-tpl-set-block" data-testid={`evc-tpl-growth-${q.id}`}>
          <div className="evc-tpl-set-title">{L.growthTypeTitle}</div>
          {/* [PW-1886] 하나만 고르는 칸은 공용 세그먼트 버튼 — 「해당 없음」(null)은 'none' 으로 실어 보낸다. */}
          <SegmentedControl
            ariaLabel={L.growthTypeTitle}
            items={GROWTH_TYPE_OPTIONS.map((o) => ({
              value: o.id ?? 'none',
              label: L[o.labelKey],
              testId: `evc-tpl-growth-${q.id}-${o.id ?? 'none'}`,
            }))}
            value={q.growthType ?? 'none'}
            onChange={(v) => onPatch(q.id, { growthType: v === 'none' ? null : v })}
          />
          <p className="evc-tpl-set-help">{L.growthTypeHelp}</p>
        </div>
      )}

      {/* [PW-3076] 항목 설정 «AI 초안» — 서술형 질문에만. 켜면 평가자 작성 화면에 이 항목의
          [AI 초안 생성]이 있고, 초안은 평가자가 누를 때만 만든다(spec §4.2.2-I «David 직접 답» · J-11).
          마법사 말로 `q.ai` — 항목 행의 «AI 초안» 배지와 같은 값이다. 라벨이 없는 호출부에는 띄우지 않는다. */}
      {L.aiDraftLabel && q.type === 'textarea' && (
        <div className="evc-tpl-set-block" data-testid={`evc-tpl-ai-draft-block-${q.id}`}>
          <div className="evc-tpl-set-title">{L.aiDraftTitle}</div>
          <Checkbox
            checked={isAiDraftOn(q)}
            onChange={(e) => onPatch(q.id, { ai: e.target.checked })}
            data-testid={`evc-tpl-ai-draft-${q.id}`}
            label={L.aiDraftLabel}
          />
          <p className="evc-tpl-set-help">{L.aiDraftHelp}</p>
        </div>
      )}

      {/* ② 가이드 문구 — 「노출 여부」는 이 축이고 「누가 보는가」는 아래 축이다. */}
      <div className="evc-tpl-set-block">
        <div className="evc-tpl-set-title">{L.guideTitle}</div>
        {/* [PW-602 ③] 여러 줄 입력 — policy §5.11-D.
            저장은 처음부터 제약이 없었다(`description` 은 TEXT). 막고 있던 것은
            한 줄 `<input>` 하나뿐이라 **데이터 모델 변경이 0건**이다. */}
        <textarea
          className="evc-input evc-tpl-set-textarea"
          rows={3}
          value={q.description ?? ''}
          placeholder={L.itemDescPlaceholder}
          onChange={(e) => onPatch(q.id, { description: e.target.value })}
          data-testid={`evc-tpl-desc-${q.id}`}
        />
        {/* 상한을 새로 두지 않는다 — 길면 상시 표시가 평가지를 밀어내므로 «표시 방식»으로
            다룬다. 차단이 아니라 권유다(§5.11-D 「길이」). */}
        {(q.description ?? '').length > GUIDE_LONG_AT && (
          <p className="evc-tpl-set-help" data-testid={`evc-tpl-guide-long-${q.id}`}>
            {L.guideLongHint}
          </p>
        )}
      </div>
      <div className="evc-tpl-set-block">
        <div className="evc-tpl-set-title">{L.guideDisplayLabel}</div>
        <SegmentedControl
          ariaLabel={L.guideDisplayLabel}
          items={GUIDE_DISPLAYS.map((o) => ({
            value: o.id,
            label: L[o.labelKey],
            testId: `evc-tpl-guide-${q.id}-${o.id}`,
          }))}
          value={guideDisplay}
          onChange={(v) => onPatch(q.id, { descriptionDisplay: v })}
        />
        {/* 이 오독이 티켓에 실제로 적혀 있었다 — 고정 노출한다 (policy §5.11-D). */}
        <p className="evc-tpl-set-help" data-testid={`evc-tpl-guide-axis-note-${q.id}`}>
          {L.guideAxisNote}
        </p>
      </div>

      {/* ③ 결과 공개 범위 — D7 배지가 「보여 주기만」 하던 그 목록을 여기서 정한다. */}
      <div className="evc-tpl-set-block is-last">
        <div className="evc-tpl-set-title">
          {L.disclosureTitle} <span className="evc-tpl-set-note">{L.disclosureTitleHint}</span>
        </div>
        {!disclosureSupported ? (
          <>
            <p className="evc-tpl-set-help" data-testid={`evc-tpl-disclosure-self-${q.id}`}>
              {L.disclosureSelfNote}
            </p>
            {/* [PW-3752 · HR §5.12.2] 셀프 평가지는 공개 대상 축만 연다 — «HR»·«캘리브레이션 위원회» 둘, 기본 꺼짐.
                작성자 표기·최소 응답 인원·AI 요약 대체는 두지 않는다(작성자가 피평가자 1명). 값은 호출부가
                `onToggleAudience` 로 바꾼다 — 끈 대상만 남으면 공개 범위가 비워진다(null). */}
            {onToggleAudience && (
              <div className="evc-tpl-set-checks" role="group" aria-label={L.disclosureTitle}>
                {SELF_DISCLOSURE_AUDIENCES.map((a) => (
                  <Checkbox
                    key={a.id}
                    checked={(disclosure?.audience || []).includes(a.id)}
                    onChange={() => onToggleAudience(q, a.id)}
                    data-testid={`evc-tpl-audience-${q.id}-${a.id}`}
                    label={L[a.labelKey]}
                  />
                ))}
              </div>
            )}
            {onApplyDisclosureToAll && !phaseLocked && (
              <div>
                {/* 하향 · 동료 쪽 같은 단추(아래 «evc-btn is-ghost»)와 같은 모양 — 공용 Button 에 그 모양을 넘긴다. */}
                <Button
                  className="evc-btn is-ghost"
                  onClick={onApplyDisclosureToAll}
                  data-testid={`evc-tpl-share-disclosure-${q.id}`}
                >
                  {L.tplShareDisclosure}
                </Button>
              </div>
            )}
            {/* [PW-1262 ③] 셀프 답은 피평가자 공개가 성립하지 않지만, 동료 리뷰 작성자에게
                «참고로» 보일지는 질문마다 고른다. 처음엔 꺼져 있다(2026-10-06 커트 결정). */}
            {supportsPeerVisible(q, reviewType) && (
              <>
                <Checkbox
                  checked={!!q.peerVisible}
                  onChange={(e) => onPatch(q.id, { peerVisible: e.target.checked })}
                  data-testid={`evc-tpl-peer-visible-${q.id}`}
                  label={L.peerVisibleLabel}
                />
                <p className="evc-tpl-set-help">{L.peerVisibleHelp}</p>
              </>
            )}
          </>
        ) : (
          <>
            {/* [PW-1886] 여럿 고르는 칸은 공용 체크박스 — 하나만 고르는 세그먼트와 겉모양으로 갈린다. */}
            <div className="evc-tpl-set-checks">
              {DISCLOSURE_AUDIENCES.map((a) => {
                const on = (disclosure.audience || []).includes(a.id);
                // 상향 리뷰의 '직속 조직장' = 평가 대상 본인. 켤 수는 있으나 무엇을 켜는지 알린다.
                const isTargetSelf = reviewType === 'upward' && a.id === 'manager';
                /* PW-1459 §5.12.3 — 차상위 조직장도 켜면 경고 톤이다(허용은 그대로).
                   차상위용 툴팁 문구는 기획 확인 대기(PW-1541)라 아직 붙이지 않는다. */
                const warnOn = on && reviewType === 'upward' && (a.id === 'manager' || a.id === 'upper');
                return (
                  <Checkbox
                    key={a.id}
                    title={isTargetSelf ? L.audienceManagerIsTargetHint : undefined}
                    checked={on}
                    onChange={() => onToggleAudience(q, a.id)}
                    data-testid={`evc-tpl-audience-${q.id}-${a.id}`}
                  >
                    {warnOn ? (
                      <span className="evc-tpl-audience-warn">
                        {L[a.labelKey]} <AlertIcon size={12} />
                      </span>
                    ) : (
                      L[a.labelKey]
                    )}
                  </Checkbox>
                );
              })}
            </div>
            {reviewType === 'upward' && (disclosure.audience || []).includes('manager') && (
              <p
                className="evc-tpl-set-help is-warn"
                data-testid={`evc-tpl-upward-warn-${q.id}`}
              >
                {L.audienceManagerIsTargetHint}
              </p>
            )}
          </>
        )}
      </div>
      {/* 작성자 표기·최소 인원·AI 요약은 공개 범위의 나머지 축이다 — 칸마다 이름표를 단다(PW-1886). */}
      {disclosureSupported && (
        <>
          {/* 「보이는가」와 「누가 썼는지 보이는가」는 다른 축이다. */}
          <div className="evc-tpl-set-block">
            <div className="evc-tpl-set-title">{L.identityLabel}</div>
            <SegmentedControl
              ariaLabel={L.identityLabel}
              items={identityOptionsFor(reviewType).map((o) => ({
                value: o.id,
                label: L[o.labelKey],
                title: L[o.descKey],
                testId: `evc-tpl-identity-${q.id}-${o.id}`,
              }))}
              value={shownIdentity(disclosure.identity, reviewType)}
              onChange={(v) => onPatchDisclosure(q, { identity: v })}
            />
          </div>
          <div className="evc-tpl-set-block">
            {/* 인원이 적으면 익명이 익명이 아니게 된다. */}
            <div className="evc-tpl-set-row">
              <Checkbox
                checked={disclosure.minResponses != null}
                onChange={(e) =>
                  onPatchDisclosure(q, {
                    minResponses: e.target.checked ? DEFAULT_MIN_RESPONSES : null,
                  })
                }
                data-testid={`evc-tpl-minresponses-on-${q.id}`}
                label={L.minResponsesLabel}
              />
              {disclosure.minResponses != null && (
                <input
                  type="number"
                  className="evc-input evc-tpl-set-num"
                  value={disclosure.minResponses}
                  min={2}
                  max={20}
                  onChange={(e) =>
                    onPatchDisclosure(q, {
                      minResponses: Math.min(20, Math.max(2, Math.round(+e.target.value) || 2)),
                    })
                  }
                  data-testid={`evc-tpl-minresponses-${q.id}`}
                />
              )}
            </div>
            <Checkbox
              checked={!!disclosure.aiSummaryOnly}
              onChange={(e) => onPatchDisclosure(q, { aiSummaryOnly: e.target.checked })}
              data-testid={`evc-tpl-aisummary-${q.id}`}
              label={L.aiSummaryOnlyLabel}
            />
            {onApplyDisclosureToAll && !phaseLocked && (
              <div>
                <button
                  type="button"
                  className="evc-btn is-ghost"
                  onClick={onApplyDisclosureToAll}
                  data-testid={`evc-tpl-share-disclosure-${q.id}`}
                >
                  {L.tplShareDisclosure}
                </button>
              </div>
            )}
          </div>
        </>
      )}

      <div className="evc-tpl-set-foot">
        <button
          type="button"
          className="evc-btn is-ghost"
          onClick={onClose}
          data-testid={`evc-tpl-settings-close-${q.id}`}
        >
          {L.itemSettingsClose}
        </button>
      </div>
    </div>
  );
}