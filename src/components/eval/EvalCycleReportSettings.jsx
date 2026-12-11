import { Fragment } from 'react';
import { AlertIcon, InfoIcon } from './evalIcons.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import Switch from '../shared/Switch.jsx';
import Stack from '../shared/Stack.jsx';
import FormField from '../shared/FormField.jsx';
import TextInput from '../shared/TextInput.jsx';
import Radio from '../shared/Radio.jsx';
import Button from '../shared/Button.jsx';
import { NoteText } from '../shared/SharedText.jsx';
import EvalHintTip from './EvalHintTip.jsx';
import { joinHintSentences } from './joinHintSentences.js';

/**
 * EvalCycleReportSettings — 사이클 관리 › 리포트 탭 (PW-534 ㉰㉱ · 정책 §8.3 · §4.6.5).
 *
 * 시안: `pivit-specs/G. 성과평과 & feedback/eval-app.jsx` 의 `CycleReportSettings`.
 *
 * ## 층이 갈린 자리다
 *
 * 종전에는 섹션 ON/OFF 가 리포트 «검수» 화면의 컨트롤이었다. 검수는 **개인 단위**
 * 화면이라, 한 사람을 검수하다 섹션을 끄면 **전원 리포트가 바뀌었다.** David 확정
 * (2026-09-08)으로 사이클 전체 기본 구성은 이 탭, 한 사람만의 예외는 검수 화면으로
 * 갈랐다.
 *
 * ## 필수 섹션은 여기서도 못 끈다
 *
 * `requiredSections` 는 체크가 잠긴 채로 보인다 — 숨기면 「그 섹션이 리포트에 없다」로
 * 읽힌다.
 *
 * ## 시점 안내는 «새로 정한 것이 아니다»
 *
 * 정본 §8.6 의 워크플로우를 읽기 전용으로 옮긴 것이다. 규칙은 있었는데 HR 이 그것을
 * 볼 자리가 없었다.
 */

const DEFAULT_LABELS = {
  sectionsTitle: '리포트 구성',
  sectionsHint: '이 사이클의 모든 리포트에 들어갈 섹션입니다.',
  required: '필수',
  requiredHint: '필수 섹션 — 끌 수 없습니다',
  // pivit-work PW-2636 · hr.policy §8.7 — 구성원 본인 이의 기간·기한(사이클마다).
  objectionTitle: '구성원 이의',
  objectionHint:
    '구성원이 내 평가 리포트에서 이의를 낼 수 있는 기간과 답변 기한입니다. 이미 받은 이의의 기한과 결정 입력자는 바뀌지 않습니다.',
  objectionWindowLabel: '접수 기간',
  objectionWindowNote: '리포트 첫 발송부터 · 7~30일',
  objectionReplyLabel: '답변 기한',
  objectionReplyNote: '접수부터 · 1~10일',
  objectionDayUnit: '일',
  objectionWindowRange: '접수 기간은 7~30일로 정해 주십시오.',
  objectionReplyRange: '답변 기한은 1~10일로 정해 주십시오.',
  // PW-2636 · hr.policy §8.7-A — 위원회 경로 결정 입력(위원장 기본 / 인사 담당자) · 끌 수 없는 알림 안내.
  objectionDeciderLabel: '위원회 경로 결정 입력',
  objectionDeciderChair: '위원장',
  objectionDeciderHr: '인사 담당자',
  objectionDeciderHint:
    '캘리브레이션 위원회가 판단한 이의의 결정을 누가 입력할지 정합니다. 인사 담당자가 캘리브레이션에 참석해 최종 등급을 입력하는 회사는 «인사 담당자»를 고르십시오.',
  objectionDeciderNoCalibration:
    '이 사이클은 캘리브레이션이 꺼져 있어 모든 이의를 최종 차수 평가자가 판단합니다',
  objectionGradeChangeNotice: '공개 뒤 등급이 바뀌면 인사 담당자에게 늘 알림이 갑니다(끌 수 없음)',
  // PW-3742 · hr §8.7-A «회사 설정이 꺼져 있을 때»
  objectionOffNotice:
    '이 회사는 구성원 이의를 받지 않습니다. 어드민 ‘평가 사이클’에서 ‘구성원 이의 받기’를 켜면 아래 값이 쓰입니다.',
  objectionOffOpen: '어드민 평가 사이클 열기',
  objectionOffAskAdmin: '회사 관리자에게 요청하십시오',
  channelsTitle: '발송 채널 기본값',
  channelsHint:
    '발송은 「리포트 검수」에서 하고, 여기서 정한 값이 그 화면의 기본 선택이 됩니다.',
  channelLocked: '항상 보냄',
  timelineTitle: '리포트가 보이는 시점',
  timelineHint: '정해진 순서입니다 — 여기서 바꾸지 않습니다.',
  timelineNow: '지금 여기',
  timelineBefore: '아직 리포트 단계 전입니다 — 캘리브레이션이 확정되면 시작됩니다.',
  timelineFootnote:
    '위 «본부장 승인 단계»를 켜 두면 조직장 승인 뒤 본부장이 한 번 더 승인합니다.',
  // PW-1839 — 회사 단위 «본부장 승인 단계» (PW-1854 커트 결정 ② 2026-10-17)
  execApprovalTitle: '본부장 승인 단계',
  execApprovalLabel: '사용',
  execApprovalHint:
    '켜면 조직장이 승인한 리포트를 바로 위 조직장(본부장)이 한 번 더 승인합니다. 이미 승인된 리포트는 그대로 둡니다.',
  execApprovalScope: '회사의 모든 평가 사이클에 적용됩니다.',
  execApprovalSaveError: '본부장 승인 단계를 바꾸지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
  execApprovalLoadError: '본부장 승인 단계 설정을 불러오지 못했습니다.',
  generatedWarn:
    '이미 생성된 리포트 {{count}}건에는 적용되지 않습니다 — 구성 변경은 다음 생성부터 반영됩니다. 한 사람만 다르게 하려면 「리포트 검수」에서 그 구성원의 예외로 두십시오.',
  openReportReview: '대상자별 리포트 보기',
  save: '변경사항 저장',
  saving: '저장 중…',
  saved: '저장했습니다',
  saveError: '저장하지 못했습니다. 잠시 뒤 다시 시도해 주세요.',
  readOnlyNote: '이 사이클에서는 리포트 구성을 바꿀 수 없습니다.',
  sectionLabels: {},
  channelLabels: {},
  timelineRows: {},
};

const fill = (tpl, vars) =>
  String(tpl).replace(/\{\{(\w+)\}\}/g, (_, k) => String(vars?.[k] ?? ''));

/**
 * ㉱ 공개·발송 시점 — 정본 §8.6 의 네 단계. **순서가 곧 규정이라 여기서 바꾸지 않는다.**
 * 지금 어느 행인지는 호출부가 `currentPhaseKey` 로 준다 — 사이클 상태 → 단계 판정은
 * 화면마다 두면 반드시 한쪽이 뒤처지는 자리다.
 */
const REPORT_TIMELINE_KEYS = ['generate', 'leader', 'hr', 'member'];

const DEFAULT_TIMELINE = {
  generate: {
    when: '캘리브레이션 확정 직후',
    who: '시스템',
    what: '리포트가 자동 생성됩니다',
  },
  leader: {
    when: '생성된 그때부터',
    who: '조직장',
    what: '자기 조직 구성원의 리포트를 검수하고 리더 코멘트를 고칩니다',
  },
  hr: {
    when: '조직장 승인 후',
    who: 'HR',
    what: '최종 검수하고 발송합니다 — 「리포트 검수」 화면이 그 자리입니다',
  },
  member: {
    when: 'HR 이 발송한 뒤',
    who: '당사자',
    what: '그때부터 본인 리포트가 보입니다. 그 전에는 「아직 발송되지 않았습니다」',
  },
};

export default function EvalCycleReportSettings({
  /** 섹션 전량의 켜짐/꺼짐. 필수 섹션도 들어 있다(항상 켜짐). */
  sections = {},
  /** 끌 수 없는 섹션 키. */
  requiredSections = [],
  /** 화면에 그릴 섹션 순서 — 서버가 아는 키 순서를 그대로 받는다. */
  sectionOrder = [],
  channels = [],
  channelOptions = [],
  /**
   * PW-1228 — 끌 수 «없는» 채널. 필수 섹션처럼 체크된 채 잠기고 `channelLocked` 를 붙인다.
   * Pivit 알림이 그렇다 — 알림은 보내면 앱 알림함에 늘 들어가서, 꺼도 실제로 안 꺼진다.
   */
  lockedChannels = [],
  /** 이미 생성된 리포트 건수. 0 이면 소급 안내를 띄우지 않는다. */
  generatedCount = 0,
  /** 지금 사이클이 서 있는 시점 행. 판정할 수 없으면 `null`. */
  currentPhaseKey = null,
  readOnly = false,
  dirty = false,
  saving = false,
  savedAt = null,
  error = false,
  onToggleSection,
  onToggleChannel,
  onSave,
  onOpenReportReview,
  /**
   * PW-1839 — 회사의 «본부장 승인 단계» 스위치 `{ enabled, busy?, error?, loadFailed?, onChange(next) }`.
   * 섹션 저장과 따로, 누르는 즉시 저장한다 — 사이클이 아니라 회사 값이라 «변경사항 저장»에 묶지 않는다.
   * 안 주면 이 카드를 그리지 않는다.
   */
  execApproval = null,
  /**
   * PW-2636 — 구성원 이의 접수 기간·답변 기한 `{ windowDays, replyDays }`(숫자 · 빈칸이면 null).
   * 섹션·채널과 함께 «변경사항 저장»으로 저장한다. 안 주면 이 카드를 그리지 않는다.
   * 범위 밖이면 칸 아래에 알리고, 호스트가 저장을 막는다(`objectionDaysValid`).
   */
  objectionDays = null,
  onChangeObjectionDays,
  /**
   * PW-2636 · hr §8.7-A — 위원회 경로 결정 입력 `'chair'|'hr'`. 안 주면(옛 서버) 라디오를 그리지 않는다.
   * `calibrationEnabled` 가 false 면 라디오를 끄고 «캘리브레이션이 꺼져 있어…» 안내를 붙인다.
   */
  objectionDecider = null,
  onChangeObjectionDecider,
  calibrationEnabled = true,
  /**
   * PW-3742 · hr §8.7-A — 회사가 구성원 이의를 받지 않으면 `{ onOpenAdmin? }`. 세 칸을 끄고(값은 보인다)
   * 카드 머리 아래 안내 한 줄 + `onOpenAdmin` 이 있으면 «어드민 평가 사이클 열기» 링크, 없으면 «회사 관리자에게 요청하십시오».
   * 안 주면(`null`) 종전대로 쓸 수 있다.
   */
  objectionOff = null,
  labels: providedLabels,
  /**
   * 평가 시안 `cycle-manage-report.html` — `'split'` 이면 두 열: 왼쪽 설정 판(구성 · 채널 · 이의 …),
   * 오른쪽 «리포트가 보이는 시점» 판. ⛔ 안 넘기면(`'stack'`) 종전처럼 카드를 위아래로 쌓는다.
   */
  layout = 'stack',
}) {
  const split = layout === 'split';
  const Wrap = split ? 'div' : Fragment;
  const wrapProps = split ? { className: 'evrs-split', 'data-testid': 'evrs-split' } : {};
  const L = { ...DEFAULT_LABELS, ...(providedLabels || {}) };
  const requiredSet = new Set(requiredSections);
  const timeline = { ...DEFAULT_TIMELINE, ...(L.timelineRows || {}) };
  const beforeReportPhase = !currentPhaseKey;
  const allChannelsLocked =
    channelOptions.length > 0 && channelOptions.every((k) => lockedChannels.includes(k));

  return (
    <Wrap {...wrapProps}>
      {generatedCount > 0 && (
        /* M4 — 이미 생성된 리포트에 소급하지 않는다 (정책 §4.6.7 · §8.3). */
        <p className="evx-notice evc-manage-lock" data-testid="evrs-generated">
          <AlertIcon size={14} />
          <span>{fill(L.generatedWarn, { count: generatedCount })}</span>
        </p>
      )}

      {readOnly && (
        <p className="evx-notice" data-testid="evrs-readonly">
          {L.readOnlyNote}
        </p>
      )}

      <section className="evc-card">
        {/* PW-2646 — 늘 보이던 설명은 제목 옆 ⓘ 로 */}
        <h3 className="evc-card-name evrs-card-name">
          {L.sectionsTitle}
          <EvalHintTip text={L.sectionsHint} testId="evrs-sections-tip" />
        </h3>
        {/* PW-1892 — 알약 안 브라우저 기본 체크박스 대신 공용 체크박스(새 평가 사이클 마법사와 같은 모양).
            줄 단위 data-testid 는 속성 없는 span 에 남긴다. */}
        <div className="evc-check-row evrs-chips" data-testid="evrs-sections">
          {sectionOrder.map((key) => {
            const on = sections[key] !== false;
            const isRequired = requiredSet.has(key);
            const locked = isRequired || readOnly;
            return (
              <Tooltip key={key} content={isRequired ? L.requiredHint : undefined}>
              <span data-testid={`evrs-section-${key}`}>
                <Checkbox
                  checked={on}
                  disabled={locked}
                  onChange={() => onToggleSection?.(key)}
                  label={
                    <>
                      {L.sectionLabels?.[key] ?? key}
                      {isRequired && <span className="evrs-chip-req">{L.required}</span>}
                    </>
                  }
                />
              </span>
              </Tooltip>
            );
          })}
        </div>
      </section>

      <section className="evc-card">
        {/* PW-2646 — 채널이 모두 잠겼으면 «회사 알림 설정»을 체크 상자마다 되풀이하지 않고 제목 옆에 한 번. */}
        <h3 className="evc-card-name evrs-card-name">
          {L.channelsTitle}
          {allChannelsLocked && (
            <span className="evrs-chip-req" data-testid="evrs-channels-locked">
              {L.channelLocked}
            </span>
          )}
          <EvalHintTip text={L.channelsHint} testId="evrs-channels-tip" />
        </h3>
        <div className="evc-check-row evrs-chips" data-testid="evrs-channels">
          {channelOptions.map((key) => {
            const locked = lockedChannels.includes(key);
            const on = locked || channels.includes(key);
            return (
              <span key={key} data-testid={`evrs-channel-${key}`}>
                <Checkbox
                  checked={on}
                  disabled={readOnly || locked}
                  onChange={() => onToggleChannel?.(key)}
                  label={
                    <>
                      {L.channelLabels?.[key] ?? key}
                      {locked && !allChannelsLocked && (
                        <span className="evrs-chip-req">{L.channelLocked}</span>
                      )}
                    </>
                  }
                />
              </span>
            );
          })}
        </div>
      </section>

      {objectionDays && (
        <section className="evc-card" data-testid="evrs-objection">
          <h3 className="evc-card-name evrs-card-name">
            {L.objectionTitle}
            <EvalHintTip text={L.objectionHint} testId="evrs-objection-tip" />
          </h3>
          <Stack gap="lg">
            {objectionOff ? (
              <NoteText tone="read" data-testid="evrs-objection-off">
                {L.objectionOffNotice}{' '}
                {objectionOff.onOpenAdmin ? (
                  <Button
                    className="evc-link-btn"
                    onClick={() => objectionOff.onOpenAdmin()}
                    data-testid="evrs-objection-off-open"
                  >
                    {L.objectionOffOpen}
                  </Button>
                ) : (
                  <span data-testid="evrs-objection-off-ask">{L.objectionOffAskAdmin}</span>
                )}
              </NoteText>
            ) : null}
            {[
              { key: 'windowDays', label: L.objectionWindowLabel, note: L.objectionWindowNote, min: 7, max: 30, error: L.objectionWindowRange },
              { key: 'replyDays', label: L.objectionReplyLabel, note: L.objectionReplyNote, min: 1, max: 10, error: L.objectionReplyRange },
            ].map((f) => {
              const v = objectionDays[f.key];
              const ok = Number.isInteger(v) && v >= f.min && v <= f.max;
              return (
                <FormField
                  key={f.key}
                  label={f.label}
                  hint={f.note}
                  error={ok ? undefined : f.error}
                  errorTestId={`evrs-objection-${f.key}-error`}
                >
                  <span className="evc-rm-inline">
                    <TextInput
                      type="number"
                      min={f.min}
                      max={f.max}
                      className="evc-rm-field evc-rm-offset"
                      value={v ?? ''}
                      disabled={readOnly || !!objectionOff}
                      onChange={(e) =>
                        onChangeObjectionDays?.(f.key, e.target.value === '' ? null : Number(e.target.value))
                      }
                      data-testid={`evrs-objection-${f.key}`}
                    />
                    <span className="evc-rm-unit">{L.objectionDayUnit}</span>
                  </span>
                </FormField>
              );
            })}
            {objectionDecider ? (
              <FormField
                label={L.objectionDeciderLabel}
                group
                hint={L.objectionDeciderHint}
              >
                <Stack gap="md">
                  {calibrationEnabled ? null : (
                    <NoteText tone="read" data-testid="evrs-objection-decider-off">{L.objectionDeciderNoCalibration}</NoteText>
                  )}
                  {[
                    { value: 'chair', label: L.objectionDeciderChair },
                    { value: 'hr', label: L.objectionDeciderHr },
                  ].map((o) => (
                    <Radio
                      key={o.value}
                      name="evrs-objection-decider"
                      value={o.value}
                      checked={objectionDecider === o.value}
                      disabled={readOnly || !calibrationEnabled || !!objectionOff}
                      onChange={() => onChangeObjectionDecider?.(o.value)}
                      label={o.label}
                      data-testid={`evrs-objection-decider-${o.value}`}
                    />
                  ))}
                </Stack>
              </FormField>
            ) : null}
            <NoteText tone="read" data-testid="evrs-objection-grade-notice">{L.objectionGradeChangeNotice}</NoteText>
          </Stack>
        </section>
      )}

      {execApproval && (
        <section className="evc-card" data-testid="evrs-exec-approval">
          <h3 className="evc-card-name evrs-card-name">
            {L.execApprovalTitle}
            <EvalHintTip text={L.execApprovalHint} testId="evrs-exec-approval-tip" />
          </h3>
          {/* 글씨를 눌러도 켜지게 체크박스 줄과 같은 `<label>` 로 묶는다. */}
          <div className="evc-check-row">
            <label className="dp-check">
              <Switch
                checked={execApproval.enabled === true}
                disabled={execApproval.busy === true || execApproval.loadFailed === true}
                onChange={(next) => execApproval.onChange?.(next)}
                data-testid="evrs-exec-approval-switch"
                aria-label={`${L.execApprovalTitle} ${L.execApprovalLabel}`}
              />
              {L.execApprovalLabel}
            </label>
          </div>
          <p className="evc-wiz-hint evc-manage-lock">
            <InfoIcon size={14} />
            <span>{L.execApprovalScope}</span>
          </p>
          {(execApproval.error || execApproval.loadFailed) && (
            <span className="evrs-save-error" role="alert" data-testid="evrs-exec-approval-error">
              {execApproval.loadFailed ? L.execApprovalLoadError : L.execApprovalSaveError}
            </span>
          )}
        </section>
      )}

      {/* ㉱ 읽기 전용 — 정본 §8.6 을 화면으로 옮긴 것이지 새 규칙이 아니다. */}
      <section className={`evc-card${split ? ' evrs-timeline-card' : ''}`}>
        {/* PW-2646 — «정해진 순서» 설명과 본부장 승인 각주는 제목 옆 ⓘ 하나로. 표는 그대로. */}
        <h3 className="evc-card-name evrs-card-name">
          {L.timelineTitle}
          <EvalHintTip
            text={joinHintSentences([L.timelineHint, L.timelineFootnote])}
            testId="evrs-timeline-tip"
          />
        </h3>
        <ol className="evrs-timeline" data-testid="evrs-timeline">
          {REPORT_TIMELINE_KEYS.map((key) => {
            const row = timeline[key] ?? {};
            const now = currentPhaseKey === key;
            return (
              <li
                key={key}
                className={`evrs-timeline-row ${now ? 'is-now' : ''}`}
                data-testid={`evrs-timeline-${key}`}
                data-now={now ? 'true' : 'false'}
              >
                <span className="evrs-timeline-when">{row.when}</span>
                <span className="evrs-timeline-who">{row.who}</span>
                <span className="evrs-timeline-what">{row.what}</span>
                {now && <span className="evrs-timeline-now">{L.timelineNow}</span>}
              </li>
            );
          })}
        </ol>
        {/* 강조할 행이 없다는 사실을 적는다 — 안 적으면 「지금 여기」가 없는 것이
            결함으로 읽힌다 (정책 §4.6.5). */}
        {beforeReportPhase && (
          <p className="evc-wiz-hint" data-testid="evrs-timeline-before">
            {L.timelineBefore}
          </p>
        )}
        {onOpenReportReview && (
          <button
            type="button"
            className="evc-btn is-ghost"
            onClick={() => onOpenReportReview()}
            data-testid="evrs-open-review"
          >
            {L.openReportReview}
          </button>
        )}
      </section>

      {!readOnly && (
        <div className="evrs-footer">
          {error && (
            <span className="evrs-save-error" data-testid="evrs-error">
              {L.saveError}
            </span>
          )}
          {!error && savedAt && !dirty && (
            <span className="evc-wiz-hint" data-testid="evrs-saved">
              {L.saved}
            </span>
          )}
          <button
            type="button"
            className="evc-btn is-primary"
            disabled={saving || !dirty}
            onClick={() => onSave?.()}
            data-testid="evrs-save"
          >
            {saving ? L.saving : L.save}
          </button>
        </div>
      )}
    </Wrap>
  );
}
