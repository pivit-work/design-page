import { useEffect, useMemo, useRef, useState } from 'react';
import { useAiClickGate } from './useAiClickGate.js';
import Icon from '../shared/Icon.jsx';
import { CloseGlyph } from '../shared/lineIcons.jsx';
import Tabs from '../shared/Tabs.jsx';
import Button from '../shared/Button.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import Spinner from '../shared/Spinner.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import { appFailureText, isNotifiedFailure } from '../shared/notifiedFailure.js';
import OkrBoard from './OkrBoard.jsx';
import OkrHistoryList from './OkrHistoryList.jsx';
import rowKey from './rowKey.js';
import { AI_PREREQUISITES } from './okrStrategyAiPrerequisites.js';
import stripListMarker from '../shared/stripListMarker.js';
import { OkrLabelsContext, makeOkrLabels } from './okr-labels.jsx';

/**
 * OkrStrategyCanvas — 전사 OKR 탭 (전략 캔버스/Company OKR/히스토리).
 *
 * rows: [{ id, label, sub, content: string | string[] }] — 데모 데이터는
 * wrapper(OkrPage)가 소유. content 가 배열이면 번호 목록(BIG BETS).
 * 전략 캔버스는 [편집]으로 초록 테두리 입력 모드 전환, [저장]으로 반영.
 * Company OKR 서브탭은 공용 OkrBoard, 히스토리는 개인 OKR 과 동일 구조.
 *
 * onSave(rows): [저장] 시 서버 반영. 주지 않으면 로컬 표시만 바뀐다(데모).
 *   반환 Promise 가 reject 하면 편집 모드를 유지하고 인라인 에러를 띄운다 —
 *   작성 중 내용을 삼키지 않는다.
 * onAiAutocomplete(rowId?, draftRows?): '전략 전체 AI 자동완성'. 행 id → 텍스트 맵을 반환하면
 *   편집 중이면 초안 칸을 채우고, 읽기 모드면 onSave 로 바로 반영한다(기획 okr-app.jsx · PW-3055).
 *   던진 오류에 `inlineMessage` 가 있으면 그 글을 캔버스 위 빨간 줄로 쓴다.
 *   행별 [AI] 는 AI_PREREQUISITES 의 선행 칸이 비어 있으면 부르지 않고 그 행 안에
 *   「Mission을 먼저 입력해주세요.」를 띄운다(편집 중이면 입력 중인 글로 판정 · PW-1505).
 *   던진 오류에 `inlineRowId` 도 있으면 그 글을 캔버스 위가 아니라 그 행 안에 쓴다.
 * AI 한도 안내 (선택 · screen-tier-gating §6.6·§6.8 · okr-policy §5.5A — pivit-work PW-3343):
 *  - checkPrerequisites — 기본 true. false 면 위 두 «먼저 입력» 판정을 여기서 하지 않고 늘 onAiAutocomplete 를 부른다.
 *      AI 한도를 다 쓴 회사에는 «먼저 입력»보다 한도 안내가 먼저라(§5.5A 엣지), 한도를 아는 소비자(서버)가 판정하고
 *      모자라면 `inlineMessage`(·`inlineRowId`)를 실어 던진다.
 *  - onAiError(rowId, error) — AI 가 실패하면 먼저 부른다(rowId = 행별 [AI] 의 행 · 전체면 null).
 *      `true` 를 돌려주면 소비자가 그 실패를 안내로 대신한 것이라 빨간 실패 줄을 띄우지 않는다.
 *  - aiNotice — 노드 | null. 캔버스 오류 줄 자리(도구 줄 아래)에 그린다. 행별 [AI] 의 안내도 이 한 자리다(§5.5A «시각»).
 *  - onAiClick(rowId) — AI 버튼을 누르면 가장 먼저 부른다(rowId = 행별 [AI] 의 행 · 전체면 null). boolean 또는 Promise<boolean>
 *      (한도가 풀렸나 한 번 더 묻는 동안 기다리는 표시를 켜지 않는다). `true` 를 돌려주면 소비자가 그 누름을 안내로 대신한 것이라 «먼저 입력» 판정·기다리는 표시·onAiAutocomplete 를
 *      모두 건너뛴다. 한도를 이미 다 쓴 것을 아는 소비자가 AI 를 부르지 않고(로딩 없이) 바로 안내를 띄우는 자리다
 *      (TC-OKR-145 «로딩 스피너 없음» · pivit-work PW-3343).
 *  버튼은 숨기지도 잠그지도 않는다 — 직접 입력·저장은 그대로다. OkrComposeFullModal·OkrSetupWizardModal 과 같은 약속이다.
 * 설정 상태 (선택 · pivit-specs okr-policy §2I.2 · §2I.5 F1 — pivit-work PW-3881):
 *  - setup — true 가 되면 «전략 캔버스» 판을 고르고 편집 상태로 연다. 위에 단계 줄과 안내.
 *      AI 가 채운 칸은 노란 초안(미확인) + [확인] — 고쳐도 확인 전까지 노랑, 확인하면 초록. 직접 쓴 칸은 확인된 것.
 *      [저장하고 OKR 설정 →] 은 빈 칸 0 · 미확인 초안 0 일 때만 눌리고, 저장이 끝나면 onSetupContinue() 를 부른다.
 *      [저장] · [취소] 와 다른 판으로 옮기기는 설정 상태를 끝내며 onSetupExit() 를 부른다. 저장하지 않은 글이 있으면
 *      판을 옮기기 전에 [저장] [버리기] [머무르기] 를 묻는다. 저장이 실패하면 설정 상태·적은 글을 그대로 둔다.
 *  - setupSourceCount — 안내 문장의 «지식 소스 N건»(ready 건수). 0 이면 «지식 소스가 없어 …».
 *  - onSetupContinue() · onSetupExit() — 위.
 * historyEmptyLabel: 히스토리 0건 문구. 앱이 ko/en 을 넘긴다.
 * toolbarAside: 서브탭 아래 도구 줄 오른쪽 끝에 놓는 것 — 전사 OKR 을 쓸 수 있는지(「작성 가능」·「읽기 전용」).
 *   기획 시안 전사 화면의 «권한 배지 줄» 자리다. 권한은 서브탭과 상관없이 전사 탭 전체라, 도구 줄이 없는
 *   Company OKR·히스토리 서브탭에도 같은 줄을 세워 그 오른쪽 끝에 둔다. 안 주면 종전 그대로다.
 * canEdit: 전략 캔버스를 편집할 수 있는 사용자인가. false 면 [편집] 버튼을
 *   **그리지 않는다**(시안 okr-company.jsx `canEdit && !editing`). 기본 true 라
 *   데모는 지금처럼 편집을 시연한다.
 *
 *   왜 `onSave` 유무로 갈음하지 않는가: onSave 가 없으면 이 컴포넌트는 로컬만
 *   바꾸는 데모 모드로 동작한다. 그런데 소비자가 "권한 없음" 을 onSave 미전달로
 *   표현하면, 권한 없는 사용자가 회사 미션을 고치고 [저장] 을 눌러 **에러 없이
 *   화면이 바뀌는** 가짜 성공을 본다(PW-106 에서 실제로 그랬다). 새로고침하면
 *   되돌아간다. 데모 모드와 권한은 별개 축이라 prop 을 나눈다.
 */
export default function OkrStrategyCanvas({ rows: initialRows, companyBoard, history, icons, baseUrl = '', onKrUpdate, onSubmitFeedback, onViewAllFeedback, onWriteFeedback, onSave, onAiAutocomplete, canEdit = true, onRefreshInsights, onInsightAction, onCloseInsights, showInsights = true, onToggleInitiative, canEditInitiative = false , focusKrId = null, focusObjectiveId = null, historyEmptyLabel, toolbarAside = null, labels, checkPrerequisites = true, onAiError, aiNotice = null, onAiClick, setup = false, setupSourceCount = 0, onSetupContinue, onSetupExit }) {
  // 화면 문구 — 소비자가 번역을 넘긴다(PW-2415). 안 넘기면 종전 한국어.
  const L = useMemo(() => makeOkrLabels(labels), [labels]);
  const [subTab, setSubTab] = useState(focusKrId || focusObjectiveId ? 'company' : 'canvas');
  // [PW-3739] 목표 · KR 을 가리켜 들어오면(알림 · 평가 «함께한 업무» 줄 `?objective=`) 그 목표가 있는 «전사 OKR» 판을 연다 —
  // «전략 캔버스»로 열면 가리킨 목표가 화면에 없다. 가리킨 값이 바뀔 때마다 한 번, 그 뒤로는 사용자가 고른 판을 따른다.
  const focusKey = focusKrId || focusObjectiveId || null;
  const [seenFocusKey, setSeenFocusKey] = useState(focusKey);
  if (focusKey !== seenFocusKey) {
    setSeenFocusKey(focusKey);
    if (focusKey) setSubTab('company');
  }
  const [editing, setEditing] = useState(false);
  // AI 응답이 올 «때»의 편집 여부 — 누른 뒤 [편집]을 눌러 쓴 글도 덮지 않으려고 (PW-3055).
  const editingRef = useRef(editing);
  useEffect(() => {
    editingRef.current = editing;
  }, [editing]);
  const [draft, setDraft] = useState(null);
  // AI 응답이 올 «때»의 초안 — 어느 칸을 AI 가 바꿨는지 가른다(설정 상태의 노란 초안 · PW-3881).
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  // 설정 상태의 칸별 AI 초안 — { [rowId]: 'draft' | 'confirmed' }. 없는 칸은 직접 쓴(확인된) 칸이다.
  const [aiDrafts, setAiDrafts] = useState({});
  // 설정 상태에서 판을 옮기려 할 때 묻는 창 — 옮겨 갈 판 id (§2I.5 F1).
  const [leaveTo, setLeaveTo] = useState(null);
  // { rowId: string | null, message } — rowId 가 있으면 그 행 안에, 없으면 도구 줄 아래에 뜬다. ×로 닫는다(okr-policy §5).
  const [error, setError] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);

  // onSave 가 있으면 rows 의 정본은 소비자(서버) 다 — 저장 후 소비자가 새 rows 를
  // 내려주므로 로컬 사본을 두지 않는다. onSave 가 없는 데모에서만 로컬로 반영한다.
  // (props→state 동기화 useEffect 를 두면 cascading render 가 된다.)
  const [demoRows, setDemoRows] = useState(null);
  const rows = demoRows ?? initialRows;

  const toDraft = (list) =>
    list.map((row) => (Array.isArray(row.content) ? row.content.join('\n') : row.content));
  const fromDraft = (list, values) =>
    list.map((row, i) => ({
      ...row,
      content: Array.isArray(row.content) ? (values[i] ?? '').split('\n').filter(Boolean) : (values[i] ?? ''),
    }));

  const startEdit = () => {
    setDraft(toDraft(rows));
    setError(null);
    setEditing(true);
  };
  // 설정 상태로 들어오면(꺼졌다 켜질 때마다 한 번) 전략 캔버스 판을 고르고 편집 상태로 연다 — AI 는 돌리지 않는다(§2I.2 «AI 는 누를 때만»).
  const [seenSetup, setSeenSetup] = useState(false);
  if (setup !== seenSetup) {
    setSeenSetup(setup);
    if (setup) {
      setSubTab('canvas');
      setDraft(toDraft(rows));
      setError(null);
      setEditing(true);
      setAiDrafts({});
    }
  }
  const inSetup = setup && editing;
  const endSetup = () => {
    setAiDrafts({});
    if (setup) onSetupExit?.();
  };
  const cancelEdit = () => {
    setEditing(false);
    setError(null);
    endSetup();
  };
  /** 저장. 성공하면 true — 실패하면 편집 상태와 적은 글을 그대로 둔다. */
  const save = async () => {
    // 편집 중에 권한이 거둬졌으면(canEdit 이 꺼짐) 저장하지 않는다 — 소비자가 onSave 를 거둬도
    // 아래 미리보기 저장으로 흘러 화면에만 반영된 척하면 안 된다 (pivit-work PW-1508).
    if (!canEdit || savingRef.current) return false;
    const next = fromDraft(rows, draft);
    if (!onSave) {
      setDemoRows(next);
      setEditing(false);
      return true;
    }
    savingRef.current = true;
    setSaving(true);
    setError(null);
    try {
      await onSave(next);
      setEditing(false);
      return true;
    } catch (err) {
      // 편집 모드를 유지해 입력한 내용을 보존한다. 권한 거절(403)은 소비자가 토스트로 알리고
      // canEdit 을 내린다 — «잠시 후 다시 시도» 를 겹치지 않는다 (pivit-work PW-1508).
      // 앱이 이미 알린 실패(이용 정지 등 · `notified`)도 겹치지 않는다(PW-2907).
      if (!isNotifiedFailure(err) && err?.response?.status !== 403) {
        setError({ rowId: null, message: appFailureText(err, L('strategy.saveFailed')) });
      }
      return false;
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  // [저장] — 설정 상태면 저장 뒤 설정을 끝낸다(마법사는 열지 않는다 · §2I.2).
  const saveAndMaybeEndSetup = async () => {
    if (await save()) endSetup();
  };
  // 설정 상태의 남은 일 — 빈 칸과 확인하지 않은 AI 초안(§2I.2 [저장하고 OKR 설정 →]).
  const setupEmpty = inSetup ? rows.filter((row, i) => !(draft?.[i] ?? '').trim()).length : 0;
  const setupPending = inSetup ? rows.filter((row) => aiDrafts[row.id] === 'draft').length : 0;
  const setupReady = inSetup && setupEmpty === 0 && setupPending === 0;
  const continueSetup = async () => {
    if (!setupReady || aiLoading !== false) return;
    if (await save()) {
      setAiDrafts({});
      onSetupContinue?.();
    }
  };
  // 판 옮기기 — 설정 상태에서 저장하지 않은 글이 있으면 먼저 묻는다(§2I.5 F1). 옮기면 설정 상태가 끝난다.
  const dirty = editing && draft != null && toDraft(rows).some((v, i) => (v ?? '') !== (draft[i] ?? ''));
  const changeSubTab = (next) => {
    if (next === subTab) return;
    if (inSetup && next !== 'canvas') {
      if (dirty) {
        setLeaveTo(next);
        return;
      }
      setEditing(false);
      endSetup();
    }
    setSubTab(next);
  };
  const leaveDiscard = () => {
    const to = leaveTo;
    setLeaveTo(null);
    cancelEdit();
    setSubTab(to);
  };
  const leaveSave = async () => {
    const to = leaveTo;
    if (await save()) {
      setLeaveTo(null);
      endSetup();
      setSubTab(to);
    } else {
      setLeaveTo(null);
    }
  };

  /**
   * AI 자동완성. rowId 를 주면 그 행만, 없으면 전체를 채운다.
   * 행 옆 'AI' 칩은 `cursor: pointer` 로 클릭 가능하게 그려져 있었는데 핸들러가
   * 없어 아무 반응도 없었다(PW-14) — 같은 자동완성을 행 단위로 잇는다.
   */
  const missingPrerequisites = (rowId) => {
    const current = editing ? draft : toDraft(rows);
    const filled = new Set(rows.filter((row, i) => (current[i] ?? '').trim()).map((row) => row.id));
    return (AI_PREREQUISITES[rowId] ?? [])
      .filter((id) => !filled.has(id))
      .map((id) => rows.find((row) => row.id === id)?.label ?? id);
  };

  const askAiClick = useAiClickGate(onAiClick);
  const runAi = async (rowId) => {
    if (!onAiAutocomplete) return;
    // 소비자가 누름을 안내로 대신하면(한도 소진을 이미 앎) 판정·기다리는 표시·AI 호출 없이 끝낸다 — 빨간 줄도 걷는다(PW-3343).
    if (askAiClick && (await askAiClick(rowId ?? null))) {
      setError(null);
      return;
    }
    // checkPrerequisites 가 false 면 소비자(서버)가 판정한다 — «먼저 입력»은 여기서 건너뛴다(PW-3343).
    if (checkPrerequisites && rowId) {
      const missing = missingPrerequisites(rowId);
      if (missing.length > 0) {
        setError({ rowId, message: L('strategy.missingFirst', { fields: missing.join(', ') }) });
        return;
      }
    } else if (checkPrerequisites) {
      // 전체 자동완성은 Mission·Vision 중 하나는 있어야 한다 — 캔버스 위 빨간 줄로(기획 okr-app.jsx aiGenerateAll · TC-OKR-003A 2 · PW-3055).
      const current = editing ? draft : toDraft(rows);
      const has = (id) => (current[rows.findIndex((row) => row.id === id)] ?? '').trim();
      if (!has('mission') && !has('vision')) {
        setError({ rowId: null, message: L('strategy.missionVisionFirst') });
        return;
      }
    }
    setAiLoading(rowId ?? true);
    setError(null);
    try {
      // 편집 중이면 입력 중인 글(저장 전)을 같이 넘긴다 — 선행 칸 판정과 생성이 같은 글을 본다.
      const byId = await onAiAutocomplete(rowId, editing ? fromDraft(rows, draft) : undefined);
      const base = editing ? draft : toDraft(rows);
      const fill = (now) =>
        rows.map((row, i) => {
          if ((now[i] ?? '') !== (base[i] ?? '')) return now[i];
          if (rowId && row.id !== rowId) return base[i];
          return byId?.[row.id] ?? base[i];
        });
      // 응답이 온 때 편집 중이면 AI 가 도는 동안 칸에 쓴 글은 덮지 않는다 — 보낸 글(base)과 달라진 칸은 지금 글을 둔다.
      // 갱신 함수 밖에서 읽는다 — 안에서 읽으면 다른 상태 변경이 먼저 반영된 렌더에서 돈다 (PW-3055).
      if (editingRef.current) {
        const now = draftRef.current ?? base;
        const next = fill(now);
        setDraft(next);
        // 설정 상태에서 AI 가 바꾼 칸은 노란 초안(미확인)이다 — 확인한 칸도 다시 미확인으로(§2I.2 · 절대 규칙 3).
        if (setup) {
          const changed = rows.filter((row, i) => (next[i] ?? '') !== (now[i] ?? '')).map((row) => row.id);
          if (changed.length > 0) {
            setAiDrafts((prev) => {
              const marks = { ...prev };
              changed.forEach((id) => { marks[id] = 'draft'; });
              return marks;
            });
          }
        }
        return;
      }
      // 읽기 모드에서 눌렀으면 바로 반영한다(기획 okr-app.jsx aiGenerateField·aiGenerateAll «onChange» · TC-OKR-003A 4 · PW-3055).
      // 지난 편집([취소]한 글)이 draft 에 남아 있어도 보지 않는다. 저장이 실패하면 받은 글을 편집 모드에 둬 잃지 않는다.
      const next = fill(base);
      if (!onSave) {
        setDemoRows(fromDraft(rows, next));
        return;
      }
      setSaving(true);
      try {
        await onSave(fromDraft(rows, next));
      } catch (err) {
        setDraft(next);
        setEditing(true);
        if (!isNotifiedFailure(err) && err?.response?.status !== 403) {
          setError({ rowId: null, message: appFailureText(err, L('strategy.saveFailed')) });
        }
      } finally {
        setSaving(false);
      }
    } catch (err) {
      // 앱이 이미 알린 실패(이용 정지 등 · `notified`)도 겹치지 않는다(PW-2907).
      // 앱이 사유 글(`inlineMessage`)을 실어 던지면 그 글을 캔버스 위 빨간 줄로 쓴다 (PW-3055).
      // AI 한도 소진처럼 소비자가 그 자리 안내로 대신하면 빨간 실패 줄을 겹치지 않는다(PW-3343).
      // 사유 글에 행(`inlineRowId`)이 실려 오면 그 행 안에 쓴다 — 행별 [AI] 의 «먼저 입력»(PW-3343).
      if (!isNotifiedFailure(err) && err?.response?.status !== 403 && !onAiError?.(rowId ?? null, err)) {
        setError({
          rowId: err?.inlineMessage ? (err?.inlineRowId ?? null) : null,
          message: err?.inlineMessage ?? L('strategy.aiFailed'),
        });
      }
    } finally {
      setAiLoading(false);
    }
  };

  const errorBanner = (
    <div className="okr-s-error" role="alert">
      <span>{error?.message}</span>
      {/* 공용 Button 에 종전 모양(okr-s-error-close)을 그대로 넘긴다 — 닫기 이름을 번역하면서 옮겼다(PW-2415). */}
      <Button className="okr-s-error-close" aria-label={L('strategy.close')} onClick={() => setError(null)}>
        <CloseGlyph size={13} aria-hidden="true" />
      </Button>
    </div>
  );

  const SUB_TABS = [
    { id: 'canvas', label: L('strategy.tabCanvas') },
    { id: 'company', label: L('strategy.tabCompany') },
    { id: 'history', label: L('strategy.tabHistory') },
  ];

  return (
    <OkrLabelsContext.Provider value={L}>
    <div className="okr-personal-area">
      {/* 화면 안 탭 — 공용 Tabs (PW-836). */}
      <div className="tl-tabs-row okr-s-tabs-row">
        <Tabs
          items={SUB_TABS.map((tab) => ({ value: tab.id, label: tab.label }))}
          value={subTab}
          onChange={changeSubTab}
        />
      </div>

      {setup && subTab === 'canvas' && editing && (
        // 단계 줄 + 안내 — 디자이너 연회색 안내 상자(.okr-wz-vision-card, 마법사 «막지 않는 안내»와 같은 상자) (§2I.2 «도착 모습»)
        <div className="okr-wz-vision-card okr-s-setup" role="note" data-testid="okr-s-setup">
          <p className="okr-s-setup-step">{L('strategy.setupStep')}</p>
          <p className="okr-s-setup-guide">
            {setupSourceCount > 0
              ? L('strategy.setupGuideSources', { count: setupSourceCount })
              : L('strategy.setupGuideNoSources')}
          </p>
        </div>
      )}

      {subTab !== 'canvas' && toolbarAside && (
        <div className="okr-s-toolbar">
          <span />
          <div className="okr-s-toolbar-right">{toolbarAside}</div>
        </div>
      )}

      {subTab === 'canvas' ? (
        <>
          <div className="okr-s-toolbar">
            {/* 읽기·편집 두 모드 모두 그린다 — 디자이너 원본(b5d68b6c)·기획 okr-app.jsx·TC-OKR-003A 5.
                편집 중이면 runAi 가 입력 중(저장 전) 글을 재료로 넘긴다 (PW-3055). */}
            {!canEdit ? <span /> : (
              <button
                className="okr-s-ai-btn"
                onClick={() => runAi()}
                disabled={!onAiAutocomplete || aiLoading !== false}
                aria-busy={aiLoading === true || undefined}
              >
                {/* 기다리는 표시 — 정본표 «AI 기다리는 표시»(Spinner · .dp-busy-inline) · 기획 «<Spinner/>생성 중...» (PW-3055) */}
                {aiLoading === true ? (
                  <span className="dp-busy-inline">
                    <Spinner size={14} />
                    {L('strategy.aiAllRunning')}
                  </span>
                ) : L('strategy.aiAll')}
              </button>
            )}
            <div className="okr-s-toolbar-right">
              {editing ? (
                <>
                  {/* AI 가 도는 동안 [취소]·[저장]을 막는다 — 누르면 응답이 와서 편집 모드가 다시 열린다 (PW-3055). */}
                  <button className="okr-s-edit-btn" onClick={cancelEdit} disabled={saving || aiLoading !== false}>{L('strategy.cancel')}</button>
                  {/* 설정 상태면 [저장]은 보조 버튼이고 주 버튼은 [저장하고 OKR 설정 →] 하나다(§2I.2). */}
                  <button className={inSetup ? 'okr-s-edit-btn' : 'okr-s-save-btn'} onClick={saveAndMaybeEndSetup} disabled={saving || !canEdit || aiLoading !== false}>
                    {saving && !inSetup ? L('strategy.saving') : L('strategy.save')}
                  </button>
                  {inSetup && (
                    <Tooltip content={setupReady ? undefined : L('strategy.setupBlocked', { empty: setupEmpty, pending: setupPending })}>
                      <button
                        className="okr-s-save-btn"
                        data-testid="okr-s-setup-continue"
                        onClick={continueSetup}
                        disabled={!setupReady || saving || !canEdit || aiLoading !== false}
                        aria-busy={saving || undefined}
                      >
                        {saving ? L('strategy.saving') : L('strategy.setupContinue')}
                      </button>
                    </Tooltip>
                  )}
                </>
              ) : canEdit ? (
                <button className="okr-s-edit-btn" onClick={startEdit}>{L('strategy.edit')}</button>
              ) : null}
              {toolbarAside}
            </div>
          </div>
          {aiNotice && <div data-testid="okr-s-ai-notice">{aiNotice}</div>}
          {error && !error.rowId && errorBanner}

          <div className="okr-s-card">
            {rows.map((row, i) => (
              <div className="okr-s-row" key={row.id}>
                <div className="okr-s-label">
                  <p className="okr-s-title">{row.label}</p>
                  <p className="okr-s-sub">{row.sub}</p>
                </div>
                <div className="okr-s-content">
                  {editing ? (
                    <>
                    <textarea
                      readOnly={!canEdit}
                      className={`okr-s-input${inSetup && aiDrafts[row.id] === 'draft' ? ' is-ai-unconfirmed' : inSetup && aiDrafts[row.id] === 'confirmed' ? ' is-ai-confirmed' : ''}`}
                      rows={Array.isArray(row.content) ? row.content.length + 1 : 2}
                      value={draft[i]}
                      aria-label={row.label}
                      onChange={(e) => setDraft(draft.map((d, di) => (di === i ? e.target.value : d)))}
                    />
                    {/* AI 초안 줄 — 평가 AI 초안 칸과 같은 줄(.evm-ai-draft-bar · 노랑/초록 글자) (§2I.2 · 절대 규칙 3) */}
                    {inSetup && aiDrafts[row.id] && (
                      <div className={`evm-ai-draft-bar okr-s-draft-bar ${aiDrafts[row.id] === 'draft' ? 'is-unconfirmed' : 'is-confirmed'}`} data-testid={`okr-s-draft-${row.id}`}>
                        <span className="evm-ai-draft-badge">
                          {aiDrafts[row.id] === 'draft' ? L('strategy.draftAi') : `✓ ${L('strategy.draftConfirmed')}`}
                        </span>
                        {aiDrafts[row.id] === 'draft' && (
                          // [확인] — 마법사 Objective 초안의 [확인]과 같은 공용 Button(okr-btn is-brand is-sm)
                          <Button
                            type="button"
                            className="evm-ai-draft-confirm"
                            aria-label={`${row.label} ${L('strategy.draftConfirm')}`}
                            onClick={() => setAiDrafts((prev) => ({ ...prev, [row.id]: 'confirmed' }))}
                          >
                            {L('strategy.draftConfirm')}
                          </Button>
                        )}
                      </div>
                    )}
                    </>
                  ) : Array.isArray(row.content) ? (
                    <ol className="okr-s-list">
                      {row.content.map(stripListMarker).filter((line) => line.trim()).map((line, li) => <li key={rowKey(line, li)}>{line}</li>)}
                    </ol>
                  ) : (
                    <p className="okr-s-text">{row.content}</p>
                  )}
                  {error?.rowId === row.id && errorBanner}
                </div>
                {canEdit && (
                  <button
                    type="button"
                    className="okr-s-ai-chip"
                    title={L('strategy.rowAi', { row: row.label })}
                    aria-label={L('strategy.rowAi', { row: row.label })}
                    data-testid={`okr-s-ai-${row.id}`}
                    onClick={() => runAi(row.id)}
                    disabled={!onAiAutocomplete || aiLoading !== false}
                  >
                    <Icon src={icons.aiChat} size={12} color="var(--utility-purple-500)" baseUrl={baseUrl} />
                    <span>{aiLoading === row.id ? L('strategy.rowAiRunning') : L('strategy.rowAiShort')}</span>
                  </button>
                )}
              </div>
            ))}
          </div>
        </>
      ) : subTab === 'company' && companyBoard ? (
        <OkrBoard board={companyBoard} icons={icons} baseUrl={baseUrl} onKrUpdate={onKrUpdate} onSubmitFeedback={onSubmitFeedback} onViewAllFeedback={onViewAllFeedback} onWriteFeedback={onWriteFeedback} onRefreshInsights={onRefreshInsights} onInsightAction={onInsightAction} onCloseInsights={onCloseInsights} showInsights={showInsights} onToggleInitiative={onToggleInitiative} canEditInitiative={canEditInitiative} focusKrId={focusKrId} focusObjectiveId={focusObjectiveId} />
      ) : subTab === 'history' ? (
        <OkrHistoryList history={history} icons={icons} baseUrl={baseUrl} emptyLabel={historyEmptyLabel} />
      ) : (
        <div className="okr-s-placeholder">{L('strategy.placeholder')}</div>
      )}
      {leaveTo && (
        <ConfirmModal
          testId="okr-s-leave-confirm"
          title={L('strategy.leaveTitle')}
          body={null}
          cancelLabel={L('strategy.leaveStay')}
          extraLabel={L('strategy.leaveDiscard')}
          confirmLabel={L('strategy.leaveSave')}
          busy={saving}
          onCancel={() => { if (!saving) setLeaveTo(null); }}
          onExtra={leaveDiscard}
          onConfirm={leaveSave}
        />
      )}
    </div>
    </OkrLabelsContext.Provider>
  );
}
