import { useEffect, useImperativeHandle, useMemo, useRef, useState } from 'react';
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
 * OkrStrategyCanvas — 위쪽 탭 «전략 캔버스»(view 'canvas')와 «전사 OKR»(view 'company' — Company OKR/히스토리 하위 탭)의 본문.
 * 두 일은 서로를 거치지 않는다(pivit-specs okr-policy §2I.1 · pivit-work PW-4258).
 *
 * rows: [{ id, label, sub, content: string | string[] }] — 데모 데이터는
 * wrapper(OkrPage)가 소유. content 가 배열이면 번호 목록(BIG BETS).
 * 전략 캔버스는 [편집]으로 초록 테두리 입력 모드 전환, [저장]으로 반영.
 * Company OKR 서브탭은 공용 OkrBoard, 히스토리는 개인 OKR 과 동일 구조.
 *
 * onSave(rows, changedIds): [저장] 시 서버 반영. 주지 않으면 로컬 표시만 바뀐다(데모).
 *   changedIds 는 이 화면에서 바꾼 행 id — 소비자는 그 칸만 보낸다. rows 를 다 보내면 그 사이 다른 사람이 저장한 칸이 옛 글로 돌아간다(PW-4275).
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
 * 작성 상태 (선택 · pivit-specs okr-policy §2I.2 · §2I.5 F1 — pivit-work PW-3881 · PW-4258):
 *  - setup — true 가 되면 편집 상태로 연다([편집]으로 쓰던 중이면 쓰던 글을 둔다). 위에 제목 · 안내 · 채운 칸 수.
 *      AI 가 채운 칸은 노란 초안(미확인) + [확인] — 고쳐도 확인 전까지 노랑, 확인하면 초록. 직접 쓴 칸은 확인된 것.
 *      [저장]은 미확인 초안이 없을 때만 눌린다(빈 칸은 막지 않는다). [저장] · [취소] 는 작성 상태를 끝내며 onSetupExit() 를 부른다.
 *      저장이 실패하면 작성 상태 · 적은 글을 그대로 둔다.
 *  - setupSourceCount — 안내 문장의 «지식 소스 N건»(ready 건수). 0 이면 «지식 소스가 없어 …». 아직 모르면 null — 그 문장을 뺀다.
 *  - onSetupExit() — 위.
 * 떠날 때 (선택 · §2I.5 F1 — PW-4258): 화면을 옮기는 것은 소비자라, 묻는 창만 여기서 그린다.
 *  - onDirtyChange(dirty) — 저장하지 않은 글이 생기거나 없어질 때. 편집 중에 AI 가 도는 동안도 true(받을 글을 잃는다).
 *  - leaveRef — ref. `leaveRef.current.ask()` 가 [저장] [버리기] [머무르기] 를 묻고 떠나도 되면 true 로 끝나는 Promise 를 준다.
 * 다른 사람이 저장한 글 (선택 · PW-4275):
 *  - onReload() — 저장된 최신 행을 다시 받아 돌려주는 Promise. 편집을 열 때와 읽기 모드 AI 를 부르기 전에 부른다. 소비자는 받은 행을 rows 로도 내려준다.
 *      편집 중에 rows 가 바뀌면 손대지 않은 칸만 새 글로 바뀐다.
 *  - 읽기 모드에서 글이 있는 행의 [AI]는 바로 저장되므로, 행 안에서 [바꾸기] [취소]를 먼저 묻는다(okr-policy §2I.3 «이미 쓴 구술이 있을 때»와 같은 줄).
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
export default function OkrStrategyCanvas({ rows: initialRows, companyBoard, history, icons, baseUrl = '', onKrUpdate, onSubmitFeedback, onViewAllFeedback, onWriteFeedback, onSave, onAiAutocomplete, canEdit = true, view = 'company', onRefreshInsights, onInsightAction, onCloseInsights, showInsights = true, onToggleInitiative, canEditInitiative = false , focusKrId = null, focusObjectiveId = null, historyEmptyLabel, toolbarAside = null, labels, checkPrerequisites = true, onAiError, aiNotice = null, onAiClick, setup = false, setupSourceCount = null, onSetupExit, onDirtyChange, leaveRef, onReload }) {
  // 화면 문구 — 소비자가 번역을 넘긴다(PW-2415). 안 넘기면 종전 한국어.
  const L = useMemo(() => makeOkrLabels(labels), [labels]);
  const isCanvas = view === 'canvas';
  const [subTab, setSubTab] = useState('company');
  // [PW-3739] 목표 · KR 을 가리켜 들어오면(알림 · 평가 «함께한 업무» 줄 `?objective=`) 그 목표가 있는 «전사 OKR» 판을 연다 —
  // 가리킨 값이 바뀔 때마다 한 번, 그 뒤로는 사용자가 고른 판을 따른다.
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
  // AI 응답이 올 «때»의 초안 — 어느 칸을 AI 가 바꿨는지 가른다(작성 상태의 노란 초안 · PW-3881).
  const draftRef = useRef(draft);
  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);
  const [saving, setSaving] = useState(false);
  const savingRef = useRef(false);
  // AI 응답이 올 «때»의 작성 상태 — 기다리는 동안 [전략 캔버스 작성]을 눌러도 받은 칸을 노랗게 둔다 (PW-4258).
  const setupRef = useRef(setup);
  useEffect(() => {
    setupRef.current = setup;
  }, [setup]);
  // 작성 상태의 칸별 AI 초안 — { [rowId]: 'draft' | 'confirmed' }. 없는 칸은 직접 쓴(확인된) 칸이다.
  const [aiDrafts, setAiDrafts] = useState({});
  // 저장하지 않고 떠나려 할 때 묻는 창 (§2I.5 F1).
  const [leaving, setLeaving] = useState(false);
  const leaveAnswer = useRef(null);
  // { rowId: string | null, message } — rowId 가 있으면 그 행 안에, 없으면 도구 줄 아래에 뜬다. ×로 닫는다(okr-policy §5).
  const [error, setError] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  // 지금 기다리는 AI 요청 번호 — 떠나는 창에서 [버리기]를 누르면 올려, 늦게 온 답이 읽기 모드로 저장되지 않게 한다 (PW-4258).
  const aiRun = useRef(0);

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

  /** 바꾼 행 id — 저장된 글과 다른 칸만. */
  const changedIds = (list, values) => {
    const saved = toDraft(list);
    return list.filter((row, i) => (values[i] ?? '') !== (saved[i] ?? '')).map((row) => row.id);
  };
  // 편집 중에 저장된 글이 새로 오면(다른 사람이 저장함) 손대지 않은 칸만 새 글로 바꾼다 (PW-4275).
  const [seenRows, setSeenRows] = useState(rows);
  if (rows !== seenRows) {
    setSeenRows(rows);
    if (editing && draft) {
      const touched = new Set(changedIds(seenRows, draft));
      const latest = toDraft(rows);
      setDraft(rows.map((row, i) => (touched.has(row.id) ? draft[i] : latest[i])));
    }
  }
  const reloadCb = useRef(onReload);
  useEffect(() => {
    reloadCb.current = onReload;
  });
  // 편집을 열면 최신 글을 다시 받는다. 못 받아도 바꾼 칸만 저장하므로 남의 글을 덮지 않는다 (PW-4275).
  useEffect(() => {
    if (editing) reloadCb.current?.().catch(() => {});
  }, [editing]);
  // 읽기 모드 [AI]가 덮어도 되는지 묻는 행 — { rowId, text }. text 는 물을 때 보이던 글 (PW-4275).
  const [askReplace, setAskReplace] = useState(null);
  if (askReplace && (editing || !canEdit)) setAskReplace(null);

  const startEdit = () => {
    setDraft(toDraft(rows));
    setError(null);
    setEditing(true);
  };
  // 작성 상태로 들어오면(꺼졌다 켜질 때마다 한 번) 편집 상태로 연다 — AI 는 돌리지 않는다(§2I.2 «AI 는 누를 때만»).
  // [편집]으로 쓰던 중이었으면 쓰던 글을 두고 안내만 붙인다(§2I.2 «캔버스의 [편집]»).
  const [seenSetup, setSeenSetup] = useState(false);
  if (setup !== seenSetup) {
    setSeenSetup(setup);
    if (setup) {
      if (!editing) setDraft(toDraft(rows));
      setError(null);
      setEditing(true);
      setAiDrafts({});
    }
  }
  const inSetup = setup && editing;
  const endSetup = () => {
    setAiDrafts({});
    if (setupRef.current) onSetupExit?.();
  };
  const cancelEdit = () => {
    aiRun.current += 1;
    setAiLoading(false);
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
    aiRun.current += 1;
    setSaving(true);
    setError(null);
    try {
      await onSave(next, changedIds(rows, draft));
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
  // 작성 상태에서 채운 칸 수와 확인하지 않은 AI 초안 — 초안이 남으면 [저장]을 잠근다. 빈 칸은 막지 않는다(§2I.2 [저장]).
  const setupFilled = inSetup ? rows.filter((row, i) => (draft?.[i] ?? '').trim()).length : 0;
  const setupPending = inSetup ? rows.filter((row) => aiDrafts[row.id] === 'draft').length : 0;
  const pendingReason = setupPending > 0 ? L('strategy.savePending', { count: setupPending }) : null;
  const saveLocked = saving || !canEdit || aiLoading !== false || setupPending > 0;
  // [저장] — 저장하고 작성 상태를 끝낸다. 여기서 끝이고 다른 창을 열지 않는다(§2I.2).
  const saveAndEnd = async () => {
    if (saveLocked || !(await save())) return false;
    endSetup();
    return true;
  };
  // 떠날 때 묻기 — 저장하지 않은 글이 있으면(편집 중 AI 가 도는 동안도) 먼저 묻는다(§2I.5 F1).
  // 읽기 상태의 AI 도 저장까지 이 화면이 하므로 도는 동안은 묻는다 — 떠난 뒤 실패하면 알릴 곳이 없다.
  const dirty = aiLoading !== false
    || (editing && draft != null && toDraft(rows).some((v, i) => (v ?? '') !== (draft[i] ?? '')));
  const dirtyCb = useRef(onDirtyChange);
  useEffect(() => {
    dirtyCb.current = onDirtyChange;
  });
  useEffect(() => {
    dirtyCb.current?.(dirty);
  }, [dirty]);
  const answerLeave = (leave) => {
    setLeaving(false);
    leaveAnswer.current?.(leave);
    leaveAnswer.current = null;
  };
  useEffect(() => () => {
    leaveAnswer.current?.(false);
    leaveAnswer.current = null;
    dirtyCb.current?.(false);
  }, []);
  useImperativeHandle(leaveRef, () => ({
    ask: () => {
      if (!dirty) return Promise.resolve(true);
      leaveAnswer.current?.(false);
      setLeaving(true);
      return new Promise((resolve) => {
        leaveAnswer.current = resolve;
      });
    },
  }), [dirty]);
  // 창이 떠 있는 사이 저장이 끝나 잃을 글이 없어졌으면 묻던 것을 거두고 보낸다.
  if (leaving && !dirty && !saving) setLeaving(false);
  useEffect(() => {
    if (leaving) return;
    leaveAnswer.current?.(true);
    leaveAnswer.current = null;
  }, [leaving]);
  const leaveLockReason = !canEdit
    ? L('strategy.leaveNoAccess')
    : pendingReason ?? (aiLoading !== false ? L('strategy.leaveAiRunning') : null);
  const leaveDiscard = () => {
    cancelEdit();
    answerLeave(true);
  };
  const leaveSave = async () => {
    answerLeave(await saveAndEnd());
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
  // agreedText — [바꾸기]를 누른 사람이 보고 있던 글. 그 글이 그대로일 때만 묻지 않고 덮는다.
  // heldText — AI 가 도는 사이 다른 사람이 그 칸을 저장해 다시 물을 때, 이미 받은 AI 글. [바꾸기]면 AI 를 또 부르지 않고 이 글을 쓴다.
  const runAi = async (rowId, { agreedText = '', heldText = null } = {}) => {
    if (!onAiAutocomplete) return;
    setAskReplace(null);
    const textToAsk = (list) => {
      if (!rowId || editingRef.current) return null;
      const text = toDraft(list)[list.findIndex((row) => row.id === rowId)] ?? '';
      return text.trim() && text !== agreedText ? text : null;
    };
    // 소비자가 누름을 안내로 대신하면(한도 소진을 이미 앎) 판정·기다리는 표시·AI 호출 없이 끝낸다 — 빨간 줄도 걷는다(PW-3343).
    const asked = aiRun.current;
    if (heldText == null && askAiClick && (await askAiClick(rowId ?? null))) {
      setError(null);
      return;
    }
    if (aiRun.current !== asked) return;
    // checkPrerequisites 가 false 면 소비자(서버)가 판정한다 — «먼저 입력»은 여기서 건너뛴다(PW-3343).
    if (heldText == null && checkPrerequisites && rowId) {
      const missing = missingPrerequisites(rowId);
      if (missing.length > 0) {
        setError({ rowId, message: L('strategy.missingFirst', { fields: missing.join(', ') }) });
        return;
      }
    } else if (heldText == null && checkPrerequisites) {
      // 전체 자동완성은 Mission·Vision 중 하나는 있어야 한다 — 캔버스 위 빨간 줄로(기획 okr-app.jsx aiGenerateAll · TC-OKR-003A 2 · PW-3055).
      const current = editing ? draft : toDraft(rows);
      const has = (id) => (current[rows.findIndex((row) => row.id === id)] ?? '').trim();
      if (!has('mission') && !has('vision')) {
        setError({ rowId: null, message: L('strategy.missionVisionFirst') });
        return;
      }
    }
    aiRun.current += 1;
    const run = aiRun.current;
    const knownText = textToAsk(rows);
    if (knownText) {
      setError(null);
      setAskReplace({ rowId, text: knownText, heldText });
      return;
    }
    setAiLoading(rowId ?? true);
    setError(null);
    try {
      // 읽기 모드의 AI 는 바로 저장한다 — 열어 둔 사이 다른 사람이 채운 칸을 빈 칸으로 보고 덮지 않게 최신 글로 다시 가른다 (PW-4275).
      const current = (!editing && (await onReload?.())) || rows;
      if (aiRun.current !== run) return;
      const freshText = textToAsk(current);
      if (freshText) {
        setAskReplace({ rowId, text: freshText, heldText });
        return;
      }
      // 편집 중이면 입력 중인 글(저장 전)을 같이 넘긴다 — 선행 칸 판정과 생성이 같은 글을 본다.
      const byId = heldText != null
        ? { [rowId]: heldText }
        : await onAiAutocomplete(rowId, editing ? fromDraft(rows, draft) : undefined);
      if (aiRun.current !== run) return;
      const base = editing ? draft : toDraft(current);
      const fill = (now) =>
        rows.map((row, i) => {
          if ((now[i] ?? '') !== (base[i] ?? '')) return now[i];
          if (rowId && row.id !== rowId) return base[i];
          return byId?.[row.id] ?? base[i];
        });
      // 응답이 온 때 편집 중이면 AI 가 도는 동안 칸에 쓴 글은 덮지 않는다 — 보낸 글(base)과 달라진 칸은 지금 글을 둔다.
      // 갱신 함수 밖에서 읽는다 — 안에서 읽으면 다른 상태 변경이 먼저 반영된 렌더에서 돈다 (PW-3055).
      const landInDraft = (asDrafts) => {
        const now = draftRef.current ?? base;
        const next = fill(now);
        setDraft(next);
        // 작성 상태에서 AI 가 바꾼 칸은 노란 초안(미확인)이다 — 확인한 칸도 다시 미확인으로(§2I.2 · 절대 규칙 3).
        if (asDrafts && setupRef.current) {
          const changed = rows.filter((row, i) => (next[i] ?? '') !== (now[i] ?? '')).map((row) => row.id);
          if (changed.length > 0) {
            setAiDrafts((prev) => {
              const marks = { ...prev };
              changed.forEach((id) => { marks[id] = 'draft'; });
              return marks;
            });
          }
        }
      };
      if (editingRef.current) {
        landInDraft(true);
        return;
      }
      // 읽기 모드에서 눌렀으면 바로 반영한다(기획 okr-app.jsx aiGenerateField·aiGenerateAll «onChange» · TC-OKR-003A 4 · PW-3055).
      // 지난 편집([취소]한 글)이 draft 에 남아 있어도 보지 않는다. 저장이 실패하면 받은 글을 편집 모드에 둬 잃지 않는다.
      let next = fill(base);
      if (!onSave) {
        setDemoRows(fromDraft(current, next));
        return;
      }
      // AI 가 도는 사이 다른 사람이 쓴 칸은 덮지 않는다 — 전체 자동완성은 «빈 칸만»이라 그 글을 두고, 행별 [AI]는 다시 묻는다.
      // 최신 글을 못 받으면 저장하지 않고 AI 실패로 끝낸다 — 모르는 채 저장하면 남의 글을 덮는다 (PW-4275).
      const latest = (await onReload?.()) || current;
      if (aiRun.current !== run) return;
      if (editingRef.current) {
        landInDraft(true);
        return;
      }
      const saved = toDraft(latest);
      const target = latest.findIndex((row) => row.id === rowId);
      if (rowId && saved[target].trim() && saved[target] !== base[target]) {
        setAskReplace({ rowId, text: saved[target], heldText: byId?.[rowId] });
        return;
      }
      next = next.map((text, i) => (i === target || saved[i] === base[i] ? text : saved[i]));
      setSaving(true);
      try {
        await onSave(fromDraft(latest, next), changedIds(latest, next));
        // 저장되는 사이 편집을 열었으면 옛 글로 열려 있다 — 방금 저장된 글로 맞춘다(그대로 저장하면 AI 글이 지워진다).
        if (editingRef.current) landInDraft(false);
      } catch (err) {
        if (editingRef.current) {
          landInDraft(true);
        } else {
          setDraft(next);
          setEditing(true);
        }
        if (!isNotifiedFailure(err) && err?.response?.status !== 403) {
          setError({ rowId: null, message: appFailureText(err, L('strategy.saveFailed')) });
        }
      } finally {
        setSaving(false);
      }
    } catch (err) {
      if (aiRun.current !== run) return;
      // 받아 둔 AI 글을 쓰려다 최신 글을 못 받았다 — 글을 버리지 않고 묻는 줄을 되살린다 (PW-4275).
      if (heldText != null) setAskReplace({ rowId, text: agreedText, heldText });
      // 실패는 이 화면에만 보인다 — 떠나려고 묻던 중이면 머물러 보게 한다.
      answerLeave(false);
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
      if (aiRun.current === run) setAiLoading(false);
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
    { id: 'company', label: L('strategy.tabCompany') },
    { id: 'history', label: L('strategy.tabHistory') },
  ];

  return (
    <OkrLabelsContext.Provider value={L}>
    <div className="okr-personal-area">
      {/* 화면 안 탭 — 공용 Tabs (PW-836). */}
      {!isCanvas && (
        <div className="tl-tabs-row okr-s-tabs-row">
          <Tabs
            items={SUB_TABS.map((tab) => ({ value: tab.id, label: tab.label }))}
            value={subTab}
            onChange={setSubTab}
          />
        </div>
      )}

      {isCanvas && inSetup && (
        // 제목 + 안내 + 채운 칸 수 — 디자이너 연회색 안내 상자(.okr-wz-vision-card, 마법사 «막지 않는 안내»와 같은 상자) (§2I.2 «도착 모습»)
        <div className="okr-wz-vision-card okr-s-setup" role="note" data-testid="okr-s-setup">
          <p className="okr-s-setup-step">{L('strategy.setupTitle')}</p>
          <p className="okr-s-setup-guide">
            {setupSourceCount == null
              ? null
              : `${setupSourceCount > 0
                ? L('strategy.setupGuideSources', { count: setupSourceCount })
                : L('strategy.setupGuideNoSources')} `}
            {L('strategy.setupGuideDrafts')}
          </p>
          <p className={`okr-s-setup-progress${setupPending > 0 ? ' is-pending' : ''}`} data-testid="okr-s-setup-progress">
            {setupPending > 0
              ? L('strategy.setupProgressPending', { filled: setupFilled, count: setupPending })
              : L('strategy.setupProgress', { filled: setupFilled })}
          </p>
        </div>
      )}

      {!isCanvas && toolbarAside && (
        <div className="okr-s-toolbar">
          <span />
          <div className="okr-s-toolbar-right">{toolbarAside}</div>
        </div>
      )}

      {isCanvas ? (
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
                  {/* 확인하지 않은 AI 초안이 남으면 잠그고 까닭을 말풍선으로 — 빈 칸은 막지 않는다(§2I.2 [저장]). */}
                  <Tooltip content={pendingReason}>
                    <button className="okr-s-save-btn" data-testid="okr-s-save" onClick={saveAndEnd} disabled={saveLocked} aria-busy={saving || undefined}>
                      {saving ? L('strategy.saving') : L('strategy.save')}
                    </button>
                  </Tooltip>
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
                  {askReplace?.rowId === row.id && (
                    // 마법사 구술 칸의 바꾸기 줄(okr-wz-narrative-replace)과 같은 상자 · 글씨 · 버튼 짝 (PW-4275)
                    <div className="okr-wz-vision-card okr-wz-ctx-notice okr-s-replace" role="group" data-testid={`okr-s-replace-${row.id}`}>
                      <p className="okr-wz-narrative-replace-text">{L('strategy.replaceAsk', { row: row.label })}</p>
                      <div className="okr-wz-narrative-replace-actions">
                        <Button type="button" className="okr-btn is-brand is-sm" onClick={() => runAi(row.id, { agreedText: askReplace.text, heldText: askReplace.heldText })}>{L('strategy.replace')}</Button>
                        <Button type="button" className="okr-btn is-outline is-sm" onClick={() => setAskReplace(null)}>{L('strategy.cancel')}</Button>
                      </div>
                    </div>
                  )}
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
      {leaving && (
        <ConfirmModal
          testId="okr-s-leave-confirm"
          title={L('strategy.leaveTitle')}
          body={leaveLockReason}
          confirmDisabled={saveLocked}
          cancelLabel={L('strategy.leaveStay')}
          extraLabel={L('strategy.leaveDiscard')}
          confirmLabel={L('strategy.leaveSave')}
          busy={saving}
          onCancel={() => { if (!saving) answerLeave(false); }}
          onExtra={leaveDiscard}
          onConfirm={leaveSave}
        />
      )}
    </div>
    </OkrLabelsContext.Provider>
  );
}
