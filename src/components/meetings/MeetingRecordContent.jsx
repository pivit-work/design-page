import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Icon from '../shared/Icon.jsx';
import assetUrl from '../shared/assetUrl.js';
import Button from '../shared/Button.jsx';
import Tabs from '../shared/Tabs.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { CheckGlyph, CloseGlyph } from '../shared/lineIcons.jsx';
import DatePickerPopover from '../timeline/DatePickerPopover.jsx';
import ActionPersonPopover from './ActionPersonPopover.jsx';
import MeetingDiscussionFigures from './MeetingDiscussionFigures.jsx';
import useFlashFocus from '../shared/useFlashFocus.js';
import { recordDay } from '../shared/displayDay.js';

/**
 * MeetingRecordContent — 회의 종료 후 "생성된 회의록" 본문.
 * MeetingInProgressModal 이 phase='record' 일 때 frame 내부에 렌더.
 *
 * Figma node-id=16708-33213.
 *
 * 모든 데이터/라벨은 caller 가 주입한다. 패키지 내부에는 fallback 이 없다.
 */

// 액션 아이템 기한. 연도를 잃으면 안 된다 — 12월 회의에서
// 다음 해 1월을 고르면 호출부가 연도를 짐작해 붙이다 이미 지난 1월로 저장했다 (PW-1060).
// 그래서 항목은 연도까지 든 `dueDate`('YYYY-MM-DD')를 함께 들고, 달력도 그 연도로 연다.
// `dueDate` 가 없는 옛 항목은 예전처럼 'MM/DD' 를 올해로 읽는다.
function parseISODate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s ?? '');
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
}
function parseMMDD(s) {
  const now = new Date();
  const [m, d] = (s ?? '').split('/').map(Number);
  return new Date(now.getFullYear(), (m || 1) - 1, d || 1);
}
function formatMMDD(date) {
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${m}/${d}`;
}
function formatISODate(date) {
  return `${date.getFullYear()}-${formatMMDD(date).replace('/', '-')}`;
}
const dueText = (date) => recordDay(date, { en: () => formatMMDD(date) });
function dueDateOf(item) {
  return parseISODate(item?.dueDate) ?? (item?.date ? parseMMDD(item.date) : new Date());
}

/**
 * 섹션이 비었을 때 제목 아래 한 줄 (pivit-work PW-1511 · 회의록 검토 정책서 §4.3·§8).
 * 이 창의 읽기 전용 회색 칸(`.mtg-record-readonly`)에 빈 입력칸 안내 글씨 색(`.tl-snippet-textarea::placeholder`)을 쓴다.
 * 문구를 안 주면 종전처럼 아무것도 그리지 않는다.
 */

function EmptyBox({ children }) {
  return (
    <div className="tl-snippet-textarea mtg-record-readonly mtg-record-empty" data-testid="mtg-record-empty">
      {children}
    </div>
  );
}

/**
 * 요약 칸 (pivit-work PW-2435 · 회의록 검토 정책서 §3.4·§4.2·§5.3·§6).
 * 디자이너가 그린 읽기 전용 회색 칸(`.tl-snippet-textarea.mtg-record-readonly`)을 회의 담당자에게는 같은 모양의
 * 입력칸으로 바꾼다 — 누르면 디자이너 입력칸의 초점 테두리가 생기고, 글 길이만큼 높이가 늘어 회색 칸과 같은 높이다.
 * 칸을 벗어나면 바뀐 글만 `onSave(value)` 로 넘긴다. 그 프로미스를 붙들어 머리 줄 오른쪽에 「저장 중...」,
 * 끝나면 「저장됨 ✓」(체크는 아이콘)를 2초 보인다. 실패하면 상태만 지우고 친 글은 그대로 둔다 — 실패 안내는 caller 가 띄운다.
 * `summaryMaxLength` 에 닿으면 더 넣지 않고 칸 아래에 안내한다. 이미 한도보다 긴 글(AI 가 만든 요약)은 지우는 것만 받는다.
 * 다 지우고 벗어나면 저장하지 않고 labels.summaryEmpty 를 보인다.
 * 바깥 `summary` 가 바뀌면(다시 만들기) 칸을 벗어나 있을 때 새 값으로 바꾼다.
 */
const SAVED_VISIBLE_MS = 2000;

function useSummaryDraft({ summary, onSave, summaryMaxLength }) {
  const [draft, setDraft] = useState(summary);
  const [prevSummary, setPrevSummary] = useState(summary);
  const [focused, setFocused] = useState(false);
  const [status, setStatus] = useState('idle'); // 'idle' | 'saving' | 'saved'
  const [empty, setEmpty] = useState(false);
  const seqRef = useRef(0);
  const timerRef = useRef(null);
  // 마지막으로 보낸 글 — 칸을 벗어나 보낸 것을 창이 닫힐 때 또 보내지 않는다.
  const sentRef = useRef(summary);
  const latestRef = useRef(null);
  useEffect(() => {
    latestRef.current = { draft, summary, onSave };
  });
  // Esc 처럼 칸을 벗어나지 않고 창이 닫히면 blur 가 오지 않는다 — 닫힐 때 고친 글을 보낸다.
  useEffect(
    () => () => {
      clearTimeout(timerRef.current);
      if (!latestRef.current) return;
      const { draft: last, summary: saved, onSave: save } = latestRef.current;
      // 읽기 칸이거나 요약이 없으면(draft 가 글이 아님) 보낼 것이 없다.
      if (typeof last !== 'string' || last.trim() === '') return;
      if (last !== saved && last !== sentRef.current) Promise.resolve(save?.(last)).catch(() => {});
    },
    [],
  );

  // 바깥 값이 바뀌었다 — 고치는 중이 아니면 따라간다 (render 중 갱신 — effect 안 setState 를 피한다).
  // «고치는 중» = 칸에 초점이 있고 글을 바꿨을 때. 창이 열리며 칸에 초점만 간 것(pivit-work PW-4024)이면 새 요약을 따른다.
  if (summary !== prevSummary) {
    setPrevSummary(summary);
    if (!focused || draft === prevSummary) setDraft(summary);
  }

  // 한도는 입력칸 maxLength 가 막는다 — 한글 조합 중에도 깨지지 않고, 붙여 넣은 긴 글은 잘라 넣고,
  // 이미 더 긴 글(AI 요약)은 지우는 것만 받는다. 안내는 한도에 닿았을 때 보인다.
  const atLimit = !!summaryMaxLength && draft.length >= summaryMaxLength;

  const onChange = (e) => {
    setEmpty(false);
    setDraft(e.target.value);
  };

  const onBlur = () => {
    setFocused(false);
    // 요약은 비울 수 없다 — 빈 요약은 «회의록이 없다»로 읽혀 AI 가 고친 회의록을 다시 만든다(서버도 거절한다).
    if (draft.trim() === '') {
      setEmpty(true);
      return;
    }
    if (draft === summary || draft === sentRef.current) return;
    sentRef.current = draft;
    const seq = ++seqRef.current;
    clearTimeout(timerRef.current);
    setStatus('saving');
    Promise.resolve(onSave?.(draft)).then(
      () => {
        if (seq !== seqRef.current) return;
        setStatus('saved');
        timerRef.current = setTimeout(() => setStatus('idle'), SAVED_VISIBLE_MS);
      },
      () => {
        // 실패한 글은 다시 벗어날 때 또 보낸다.
        if (sentRef.current === draft) sentRef.current = summary;
        if (seq === seqRef.current) setStatus('idle');
      },
    );
  };

  return { draft, status, atLimit, empty, onChange, onBlur, onFocus: () => setFocused(true) };
}

function SummaryStatus({ status, labels }) {
  if (status === 'idle') return null;
  return (
    <span className="mtg-record-save-status" role="status" data-testid="meeting-summary-status">
      {status === 'saving' ? (
        labels.summarySaving
      ) : (
        <>
          {labels.summarySaved}
          {/* 「저장됨 ✓」의 체크 — 글자 기호 대신 선 아이콘 (번역 문구에 기호를 넣지 않는다) */}
          <CheckGlyph size={12} aria-hidden />
        </>
      )}
    </span>
  );
}

/**
 * AI 회의록 확인 상태 (pivit-work PW-2498 · 회의록 검토 정책서 §3.3-A · §5.6).
 * 요약 머리 줄 오른쪽에 「미확인 AI 초안」 + [확인](onConfirm 을 준 사람 — 회의록 담당자만) 또는 「확인됨」.
 * 글 모양은 AI 초안 상태 문구(평가 `.evf-ai-state`)와 같은 값, [확인]은 1on1 [확정](`.ono-start-confirm-btn`) 값이다.
 * onConfirm 이 프로미스를 돌려주면 끝날 때까지 [확인]이 잠긴다(공용 Button).
 */
function AiDraftState({ state, labels, onConfirm }) {
  if (state !== 'unconfirmed' && state !== 'confirmed') return null;
  return (
    <span className="mtg-record-ai-state-group" data-testid="mtg-record-ai-state">
      <span className={`mtg-record-ai-state is-${state}`}>
        {state === 'unconfirmed' ? labels.aiUnconfirmed : labels.aiConfirmed}
      </span>
      {state === 'unconfirmed' && onConfirm && (
        <Button className="mtg-record-ai-confirm" onClick={onConfirm} data-testid="mtg-record-ai-confirm">
          {labels.aiConfirm}
        </Button>
      )}
    </span>
  );
}

function SummaryInput({ field, labels, maxLength, stateClass = '' }) {
  const ref = useRef(null);
  // 글 길이만큼 높이를 늘린다 — 읽기 전용 회색 칸처럼 내용만큼 보이고 칸 안에 스크롤이 생기지 않는다.
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = 'auto';
    // 칸은 테두리까지 높이에 넣는 상자다 — scrollHeight 에 위아래 테두리를 더해야 칸 안에 스크롤이 안 남는다.
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [field.draft]);
  return (
    <>
      <textarea
        ref={ref}
        className={`tl-snippet-textarea mtg-record-summary-input${stateClass}`}
        aria-label={labels.summary}
        data-testid="meeting-summary-input"
        rows={1}
        maxLength={maxLength}
        value={field.draft}
        onChange={field.onChange}
        onFocus={field.onFocus}
        onBlur={field.onBlur}
      />
      {field.empty && labels.summaryEmpty && (
        <p className="mtg-record-summary-note is-error" role="alert" data-testid="meeting-summary-empty">
          {labels.summaryEmpty}
        </p>
      )}
      {field.atLimit && labels.summaryTooLong && (
        <p className="mtg-record-summary-note is-error" role="alert" data-testid="meeting-summary-too-long">
          {labels.summaryTooLong}
        </p>
      )}
    </>
  );
}

export default function MeetingRecordContent({
  meeting,
  baseUrl = '',
  // 외부 주입 데이터 (모두 caller 필수)
  title,
  summary,
  dateTimeLabel,
  attendeeLabel,
  discussions,
  decisions,
  actionItems,
  memberPool,
  labels,
  onActionItemsChange,
  // caller 가 메타 섹션 바로 아래(요약 위)에 끼워넣을 수 있는 임의 노드.
  // 녹음 플레이어, 외부 위젯 등. 패키지는 도메인을 알지 않는다.
  headerExtra,
  // 회의록 재료 자리 (PW-3566) — 안내 아래 한 칸에 쌓인다(시안 650 폭 한 칸이라 오른쪽 재료 칸은 두지 않는다).
  // 접어 둘지는 그 안의 `RecordMaterialsFold` 가 정한다.
  materialsExtra,
  // 요약 자리를 「요약 | 발언 기록」 탭으로 나눈다 (PW-1704). { label, content } — label 은 탭 이름
  // (개수까지 caller 가 넣는다), content 는 탭 안에 그릴 노드(`MeetingTranscript` 또는 안내).
  // 두 탭이 같은 높이 칸을 번갈아 써서, 발언이 길어도 창 길이·아래 버튼 자리가 그대로다.
  // 주지 않으면 지금처럼 요약 섹션만 그린다.
  transcriptTab,
  // 요약 바로 아래 작은 글씨 한 줄 (PW-1705) — 예: 「참고한 자료: 받아쓰기 · 10월 안건」. 문구는 caller 가
  // 만든다. 탭이 있으면 요약 탭에서만 보인다. 주지 않으면 그리지 않는다.
  summaryNote,
  // 읽기 전용 — 회의 담당자가 아닌 참석자 (기획 screen-minutes-review §4.4).
  // 할 일 입력·담당자·기한을 잠그고 추가·삭제 버튼을 숨긴다. 모양은 그대로다.
  readOnly = false,
  // 잠긴 칸에 마우스를 올렸을 때 보이는 안내 (caller 주입, 예: "회의 담당자만 수정할 수 있습니다.")
  readOnlyHint,
  // 새 액션 아이템의 기본 기한 'YYYY-MM-DD'. 주지 않으면 브라우저 기준 오늘이다 —
  // 사용자 시간대의 오늘을 쓰려면 caller 가 넘긴다.
  defaultDueDate,
  // 할 일 한 줄 최대 글자 수 · 최대 개수 (기획 screen-minutes-review §7 「100자」·§8 「30개」).
  // 다 찬 뒤 [추가]를 누르면 줄을 더하지 않고 onActionItemLimit 을 부른다 — 안내는 caller 가 띄운다.
  actionItemMaxLength,
  actionItemMaxCount,
  onActionItemLimit,
  // 회의록을 아직 만들지 않은 회의 (PW-1832) — 요약·주요 논의·결정 사항·액션 아이템 섹션을 그리지 않는다.
  // 만들지 않은 것을 빈 섹션으로 보이지 않는다. 머리·메타·headerExtra 는 그대로다. 기본은 지금처럼 다 그린다.
  minutesHidden = false,
  // 짚을 액션 아이템 줄의 순번 (pivit-work PW-1356) — 액션 아이템 화면에서 할 일 제목을 눌러 이 창이 열렸을 때.
  // 그 줄을 창 가운데로 내리고 1.5초 파랑으로 강조한 뒤 onActionFocusDone 을 부른다(한 번만). 없으면 아무것도 안 한다.
  focusActionIndex = null,
  onActionFocusDone,
  // 회의 담당자가 요약을 고친다 (PW-2435 · review §3.4) — true 면 요약 칸이 입력칸이다. 칸을 벗어나면 바뀐 글로
  // onSummarySave(value) 를 부르고, 그 프로미스로 「저장 중...」·「저장됨 ✓」(labels.summarySaving·summarySaved)를 그린다.
  // 실패 안내는 caller 가 띄운다. summaryMaxLength 에 닿으면 막고 labels.summaryTooLong 을, 비우면 labels.summaryEmpty 를 보인다.
  summaryEditable = false,
  onSummarySave,
  summaryMaxLength,
  // 맨 위 안내 줄 자리 (pivit-work PW-3696 · 기획 screen-minutes-review §4.8 «상단 배너 자리에 … 이 안내를 두고,
  // 그 아래 [다시 시도]») — 보라 안내 줄 노드를 받아 그 자리에 그릴 것을 돌려준다. 줄을 다른 안내로 바꾸거나
  // 줄 아래 버튼을 붙일 때 쓴다. 돌려준 것은 제목과 같은 묶음(gap 8)에 선다. 주지 않으면 보라 줄 그대로다.
  renderBanner,
  // AI 회의록 확인 상태 (pivit-work PW-2498 · review §3.3-A) — 'unconfirmed'(노랑) | 'confirmed'(초록).
  // 주면 요약 · 주요 논의 · 결정 사항 · 액션 아이템 네 칸 바탕을 그 상태로 칠하고, 요약 머리 줄 오른쪽에
  // labels.aiUnconfirmed(+ [labels.aiConfirm]) 또는 labels.aiConfirmed 를 그린다. 주지 않으면 종전 회색 그대로다.
  aiDraftState,
  // [확인]을 누름 — 회의록 담당자에게만 준다. 주지 않으면 표시 글만 보인다(읽기 전용 참석자).
  onAiConfirm,
  // 요약 머리 줄 오른쪽 끝에 덧붙일 노드 (pivit-work PW-4033 · review §3.3-B «[번역] 단추 하나 — 미확인 AI 초안 · [확인] 줄의
  // 오른쪽 끝»). 확인 상태 · 저장 상태 묶음의 맨 뒤에 선다. 주지 않으면 종전 그대로다.
  summaryHeaderAction,
  // 요약 머리 줄 바로 아래 · 요약 본문 위에 세울 노드 (pivit-work PW-4033 · review §3.3-B «한도 안내 · 실패 · 원문 바뀜 줄은
  // [번역] 단추 바로 아래»). 발언 기록 탭이 있으면 요약 탭 안 맨 위에 선다. 주지 않으면 종전 그대로다.
  summaryHeaderNotice,
  // 액션 아이템을 글로만 그린다 (pivit-work PW-4033 · review §3.3-B «번역문이 보이는 동안 … 할 일 · 담당자 · 마감 편집 ·
  // [+ 액션 아이템 추가] · 행 삭제(×)도 그리지 않고 글로만 보인다»). true 면 할 일 · 담당자 · 마감이 입력칸 · 단추가 아니라
  // 같은 자리 · 같은 글씨의 글이고, 추가 · 삭제 단추도 없다. readOnly(잠긴 칸)와 달리 누를 것이 하나도 없다. 기본은 종전 그대로.
  actionItemsAsText = false,
}) {
  const aiState = aiDraftState === 'unconfirmed' || aiDraftState === 'confirmed' ? aiDraftState : null;
  const stateClass = aiState ? ` mtg-record-ai-${aiState}` : '';
  const summaryField = useSummaryDraft({ summary, onSave: onSummarySave, summaryMaxLength });
  const summaryBody = summaryEditable ? (
    <SummaryInput field={summaryField} labels={labels} maxLength={summaryMaxLength} stateClass={stateClass} />
  ) : (
    <Tooltip content={readOnly ? readOnlyHint : undefined}>
      <div className={`tl-snippet-textarea mtg-record-readonly${stateClass}`}>{summary}</div>
    </Tooltip>
  );
  const aiStateNode = aiState ? <AiDraftState state={aiState} labels={labels} onConfirm={onAiConfirm} /> : null;
  const editStatus = summaryEditable ? <SummaryStatus status={summaryField.status} labels={labels} /> : null;
  // 요약 머리 줄 오른쪽 — 확인 상태가 있으면 그 묶음에 저장 상태를 함께 세운다.
  const summaryStatus = aiStateNode || summaryHeaderAction ? (
    <span className="mtg-record-ai-state-group">
      {aiStateNode}
      {editStatus}
      {summaryHeaderAction}
    </span>
  ) : editStatus;
  // controlled/uncontrolled 패턴: prop 이 주어지면 prop 이 원천, 아니면 내부 state.
  const [internalActions, setInternalActions] = useState([]);
  const actions = actionItems ?? internalActions;
  const [actionFocusRef, actionHitKey] = useFlashFocus(focusActionIndex, onActionFocusDone);
  // { idx, field: 'person' | 'date', rect, el } | null
  const [openPicker, setOpenPicker] = useState(null);
  // 갓 추가된 항목의 인덱스 — title input 의 ref callback 이 마운트 시 한 번
  // focus 한 뒤 null 로 비우는 imperative 핸들. (state 로 두면 effect 안에서
  // setState → cascading re-render lint 룰에 걸린다.)
  const justAddedIdxRef = useRef(null);

  const updateActions = (next) => {
    if (actionItems === undefined) setInternalActions(next);
    onActionItemsChange?.(next);
  };
  const updateAction = (idx, patch) => {
    updateActions(actions.map((a, i) => (i === idx ? { ...a, ...patch } : a)));
  };

  // 여러 항목 동시 펼침 허용 — Set 기반.
  const [tab, setTab] = useState('summary');

  const [expanded, setExpanded] = useState(() => new Set([0]));
  const toggleExpanded = (i) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });
  };

  // 재료(materialsExtra)는 늘 한 칸 — 머리 → 안내 → 재료 → 요약… 순서로 쌓는다 (Figma 16708:33213 650 폭 한 칸).
  // materialsExtra 를 안 주면 종전 그대로다.
  const aiBanner = (
    <div className="mtg-record-ai-banner">
      {/* Figma 16711:37043 — #AD00FE→#3EBAF9 그라디언트 아이콘. Icon(mask)은 한 색만 칠해 그라디언트가 사라져 파일 그대로 그린다 */}
      <img className="mtg-record-ai-banner-icon" src={assetUrl(baseUrl, 'ai-chat-01.svg')} width={14} height={14} alt="" aria-hidden="true" />
      <span className="mtg-record-ai-banner-text">{labels.aiBanner}</span>
    </div>
  );
  const readBody = (
    <>
      <div className="mtg-record-header-block">
        <h2 id="mtg-progress-title" className="mtg-progress-title">{labels.title}</h2>
        {renderBanner ? renderBanner(aiBanner) : aiBanner}
      </div>

      {/* 메타 3컬럼: 회의 / 일시 / 참석 */}
      <div className="mtg-record-meta">
        <div className="mtg-record-meta-col mtg-record-meta-col-grow">
          <span className="mtg-record-meta-label">{labels.metaMeeting}</span>
          <span className="mtg-record-meta-value">{title}</span>
        </div>
        <div className="mtg-record-meta-col">
          <span className="mtg-record-meta-label">{labels.metaDateTime}</span>
          <span className="mtg-record-meta-value">{dateTimeLabel}</span>
        </div>
        <div className="mtg-record-meta-col">
          <span className="mtg-record-meta-label">{labels.metaAttendees}</span>
          <span className="mtg-record-meta-value">{attendeeLabel}</span>
        </div>
      </div>

      {headerExtra}

      {materialsExtra}

      {!minutesHidden && (
      <>
      {/* 요약 — 발언 기록이 있으면 「요약 | 발언 기록」 탭 (PW-1704). 처음은 요약 탭이다. */}
      {transcriptTab ? (
        <section className="mtg-progress-section mtg-record-section">
          <div className="tl-tabs-row mtg-record-tabs-row">
            <Tabs
              items={[
                { value: 'summary', label: labels.summary },
                { value: 'transcript', label: transcriptTab.label },
              ]}
              value={tab}
              onChange={setTab}
            />
            {tab === 'summary' && summaryStatus}
          </div>
          <div className="mtg-record-tab-pane" role="tabpanel" data-testid={`meeting-record-tab-${tab}`}>
            {tab === 'summary' ? (
              <>
                {summaryHeaderNotice}
                {summaryBody}
                {summaryNote && <p className="mtg-record-summary-note">{summaryNote}</p>}
              </>
            ) : (
              transcriptTab.content
            )}
          </div>
        </section>
      ) : (
        <section className="mtg-progress-section mtg-record-section">
          {summaryStatus ? (
            <div className="mtg-record-section-head">
              <span className="mtg-progress-section-label">{labels.summary}</span>
              {summaryStatus}
            </div>
          ) : (
            <span className="mtg-progress-section-label">{labels.summary}</span>
          )}
          {summaryHeaderNotice}
          {summaryBody}
          {summaryNote && <p className="mtg-record-summary-note">{summaryNote}</p>}
        </section>
      )}

      {/* 주요논의 — accordion */}
      <section className="mtg-progress-section mtg-record-section">
        <span className="mtg-progress-section-label">{labels.discussions}</span>
        {discussions.length === 0 && labels.discussionsEmpty ? (
          <EmptyBox>{labels.discussionsEmpty}</EmptyBox>
        ) : (
        <ul className={`mtg-record-discussion-list${stateClass}`}>
          {discussions.map((d, i) => {
            const open = expanded.has(i);
            return (
              <li key={d.title + i} className={`mtg-record-discussion-item ${open ? 'is-open' : ''}`}>
                <button
                  type="button"
                  className="mtg-record-discussion-head"
                  onClick={() => toggleExpanded(i)}
                  aria-expanded={open}
                >
                  <span className="mtg-record-discussion-title">
                    {i + 1}. {d.title}
                  </span>
                  <Icon
                    src="/icons/chevron-down.svg"
                    size={20}
                    color="var(--text-tertiary)"
                    baseUrl={baseUrl}
                    className={open ? 'mtg-record-chevron is-open' : 'mtg-record-chevron'}
                  />
                </button>
                {open && (d.body || d.figures?.length > 0) && (
                  <div className="mtg-record-discussion-body">
                    {d.body}
                    <MeetingDiscussionFigures figures={d.figures} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        )}
      </section>

      {/* 결정 사항 */}
      <section className="mtg-progress-section mtg-record-section">
        <span className="mtg-progress-section-label">{labels.decisions}</span>
        {decisions.length === 0 && labels.decisionsEmpty ? (
          <EmptyBox>{labels.decisionsEmpty}</EmptyBox>
        ) : (
        <div className={`tl-snippet-textarea mtg-record-readonly${stateClass}`}>
          <ul className="mtg-record-bullet-list">
            {decisions.map((d, i) => (<li key={`${d}-${i}`}>{d}</li>))}
          </ul>
        </div>
        )}
      </section>

      {/* 액션 아이템 */}
      <section className="mtg-progress-section mtg-record-section">
        <span className="mtg-progress-section-label">{labels.actionItems}</span>
        {actions.length === 0 && labels.actionItemsEmpty && (
          <EmptyBox>{labels.actionItemsEmpty}</EmptyBox>
        )}
        {/* 퇴사 등 상태 표시가 있는 목록만 담당자 칸을 함께 넓힌다(pivit-work PW-2501) — 줄마다 넓히면 아바타 세로줄이 어긋난다. */}
        <ul ref={actionFocusRef} className={`mtg-record-action-list${actions.some((a) => a.person && a.personMark) ? ' has-person-mark' : ''}${actions.length > 0 ? stateClass : ''}`}>
          {actions.map((a, idx) => (
            <li key={idx} data-focus-key={idx} className={`mtg-record-action-item${actionHitKey === String(idx) ? ' is-hit' : ''}`}>
              {actionItemsAsText ? (
              <>
              <span className="mtg-record-action-title mtg-record-action-title--text">{a.title}</span>
              <span className={`mtg-record-action-person${a.person ? '' : ' is-empty'}`}>
                {a.person && (
                  <>
                    <span className="mtg-record-action-avatar">{a.person.charAt(0)}</span>
                    <span
                      className="mtg-record-action-name"
                      title={a.personMark ? `${a.person} ${a.personMark}` : undefined}
                    >
                      {a.person}
                    </span>
                    {a.personMark && (
                      <span className="mtg-record-action-name mtg-record-action-name--mark">{a.personMark}</span>
                    )}
                  </>
                )}
              </span>
              <span className="mtg-record-action-date">{a.date}</span>
              </>
              ) : (
              <>
              <Tooltip content={readOnly ? readOnlyHint : undefined} className="mtg-record-action-title-tip">
              <input
                type="text"
                className="mtg-record-action-title"
                value={a.title}
                maxLength={actionItemMaxLength}
                placeholder={labels.actionItemTitlePlaceholder ?? labels.newActionItemTitle ?? ''}
                onChange={(e) => updateAction(idx, { title: e.target.value })}
                readOnly={readOnly}
                disabled={readOnly}
                ref={(el) => {
                  if (el && justAddedIdxRef.current === idx) {
                    justAddedIdxRef.current = null;
                    el.focus();
                  }
                }}
              />
              </Tooltip>
              <Tooltip content={readOnly ? readOnlyHint : undefined}>
              <button
                type="button"
                className={`mtg-record-action-person${a.person ? '' : ' is-empty'}`}
                disabled={readOnly}
                onClick={(e) => setOpenPicker({
                  idx,
                  field: 'person',
                  rect: e.currentTarget.getBoundingClientRect(),
                })}
              >
                {a.person ? (
                  <>
                    <span className="mtg-record-action-avatar">{a.person.charAt(0)}</span>
                    {/* 담당자 상태 표시(«(퇴사)» · pivit-work PW-2501)는 이름과 따로 둔다 — 칸 폭(110)이 좁아 한 글자로
                        두면 말줄임에 표시가 먼저 잘린다. 이름이 먼저 줄고 표시는 남는다. 다 보는 글은 title 로. */}
                    <span
                      className="mtg-record-action-name"
                      title={a.personMark ? `${a.person} ${a.personMark}` : undefined}
                    >
                      {a.person}
                    </span>
                    {a.personMark && (
                      <span className="mtg-record-action-name mtg-record-action-name--mark">{a.personMark}</span>
                    )}
                  </>
                ) : (
                  <span className="mtg-record-action-name mtg-record-action-name--placeholder">
                    {labels.actionItemPersonPlaceholder ?? '담당자'}
                  </span>
                )}
              </button>
              </Tooltip>
              <Tooltip content={readOnly ? readOnlyHint : undefined}>
              <button
                type="button"
                className="mtg-record-action-date"
                disabled={readOnly}
                onClick={(e) => setOpenPicker({
                  idx,
                  field: 'date',
                  rect: e.currentTarget.getBoundingClientRect(),
                })}
              >
                {a.date}
              </button>
              </Tooltip>
              {!readOnly && <button
                type="button"
                className="mtg-record-action-remove"
                aria-label={labels.removeLabel}
                onClick={() => updateActions(actions.filter((_, i) => i !== idx))}
              >
                <CloseGlyph size={14} strokeWidth={2.571} color="var(--text-tertiary)" />
              </button>}
              </>
              )}
            </li>
          ))}
          {!readOnly && !actionItemsAsText && <li>
            <button
              type="button"
              className="mtg-record-action-add"
              onClick={() => {
                if (actionItemMaxCount != null && actions.length >= actionItemMaxCount) {
                  onActionItemLimit?.();
                  return;
                }
                // 신규 항목은 빈 title + 담당자 미설정 으로 시작 — 하드코딩
                // placeholder 가 그대로 저장돼 모든 신규가 "새 액션 아이템" 으로
                // 보이는 회귀를 방지. ref 콜백이 마운트 시 한 번 focus 한다.
                const newIdx = actions.length;
                justAddedIdxRef.current = newIdx;
                const due = parseISODate(defaultDueDate) ?? new Date();
                updateActions([
                  ...actions,
                  {
                    title: '',
                    person: '',
                    date: dueText(due),
                    dueDate: formatISODate(due),
                  },
                ]);
              }}
            >
              <Icon src="/icons/plus.svg" size={20} color="var(--text-secondary)" baseUrl={baseUrl} />
              <span>{labels.addActionItem}</span>
            </button>
          </li>}
        </ul>
      </section>
      </>
      )}
    </>
  );

  return (
    <>
      {/* 부모 구조는 한 칸·두 칸이 같다 — 창 폭을 바꿔도 읽는 칸(요약 초안·할 일 줄)이 다시 마운트되지 않는다.
          한 칸에서는 두 틀이 CSS(display: contents)로 투명하다. */}
      <div className="mtg-record-split">
        <div className="mtg-record-read" data-testid="meeting-record-read">{readBody}</div>
      </div>

      {openPicker?.field === 'person' && (
        <ActionPersonPopover
          anchorRect={openPicker.rect}
          members={memberPool}
          selected={actions[openPicker.idx]?.person}
          onSelect={(name) => {
            // 다른 사람으로 바꾸면 앞 사람의 상태 표시는 지운다 (PW-2501).
            updateAction(openPicker.idx, { person: name, personMark: undefined });
            setOpenPicker(null);
          }}
          onClose={() => setOpenPicker(null)}
        />
      )}

      {openPicker?.field === 'date' && (
        <DatePickerPopover
          anchorRect={openPicker.rect}
          anchorEl={null}
          selectedDate={dueDateOf(actions[openPicker.idx])}
          onSelect={(d) => {
            updateAction(openPicker.idx, { date: dueText(d), dueDate: formatISODate(d) });
            setOpenPicker(null);
          }}
          onClose={() => setOpenPicker(null)}
        />
      )}
    </>
  );
}
