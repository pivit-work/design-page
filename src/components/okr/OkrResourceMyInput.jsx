import { useEffect, useState } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Icon from '../shared/Icon.jsx';
import { RsStatCard, RsAiLabel, RsCommentThread, RsStackBar } from './OkrResourcePieces.jsx';
import rowKey from './rowKey.js';
import { OKR_RESOURCE_DEFAULT_LABELS, statusLabel } from './okrResourceLabels.js';
import { entryProjectId } from './okrResourceEntries.js';
import { isEnterKey } from '../shared/enterKey.js';
import { CheckGlyph } from '../shared/lineIcons.jsx';

/**
 * OkrResourceMyInput — 내 리소스 '내 입력' 뷰.
 * Figma 17478:22296 (2026-12-11 개정 · 내 KR 불러오기 펼침) / 17478:21448 (접힘 — 불러오기 버튼의 개수 배지).
 *
 * 스탯 4 → AI 스니핏 기반 추정 배너 → [왼쪽: 프로젝트 슬라이더 카드들 | 오른쪽: Total 카드(합계 · 진행률 블록 · 3색 17997:46304)] →
 * 투입 항목 추가(스쿼드 칩·내 KR 불러오기·직접 입력) → [저장] → 매니저 코멘트(답글 입력 줄은 늘 열려 있다).
 *
 * 슬라이더 값은 UI 상태(데모) — 저장은 onSave(entries) 로 위임한다.
 * 추정치 마커는 entry.estimate 위치 위에 다크 툴팁으로 뜬다.
 *
 * `data.aiEstimate` 가 없으면 추정 배너를 통째로 내린다. 근거가 될 스니핏이 모자란
 * 달에도 배너를 그리면 항목 0개짜리 목록과 눌러도 아무 일이 없는 [추정치 적용] 이
 * 남아, 고장으로 읽힌다.
 *
 * `readOnly`(끝난 달 · PW-1173)면 값은 보이되 고치는 길을 전부 내린다 — 추정 배너·슬라이더·
 * 숫자 입력·✕·경고·투입 항목 추가·저장. 매니저 코멘트와 답글은 남긴다.
 *
 * 새로 담은 항목은 어디서 왔는지(`source`: 'suggestion' | 'project' | 'kr' | 'custom')와
 * 고른 후보의 `ref`(후보 항목의 `ref` 값 그대로)를 함께 들고 onSave 로 돌아간다. 저장된 항목도
 * `data.entries` 에 `source`·`ref` 를 실어 주면 후보 칩을 그 `ref` 로 가린다. 이름만으로
 * 되짚으면 직접 적은 이름이 같은 이름의 프로젝트로 바뀐다(리소스 정책서 §9).
 *
 * 수동 % 와 추정 % 가 `ESTIMATE_GAP_PP` 이상 벌어지면 추정 라벨에 `M.estimateGap` 을 붙인다
 * (정책서 §5-3.4) — 슬라이더를 움직이는 즉시 붙고 풀린다. `entry.warn` 을 주면 그것이 우선이다.
 *
 * onReply(text) 가 false 를 돌려주거나 실패하면 쓴 글과 입력바를 그대로 둔다(정책서 §9 —
 * 다시 누를 수 있게). 그 밖의 결과(true·undefined)면 스레드에 붙이고 입력바를 닫는다.
 *
 * `onOpenProject(projectId, { unsaved })` 를 주면 프로젝트 투입 행의 이름이 눌린다 — 프로젝트 원장
 * 상세로 가는 길이다(리소스 정책서 §7 「프로젝트 칩 클릭」 · 원장 정책서 §3, PW-1436). KR·직접 입력 행은
 * 원장이 없어 글자 그대로다. 아래 「투입 항목 추가」 칩은 그대로 «행에 더하기» 다. `unsaved` 는 화면에서
 * 고쳐 놓고 아직 저장하지 않은 값이 있는지 — 호스트가 이동 방식(같은 탭/새 탭)을 가르는 데 쓴다.
 * 끝난 달(`readOnly`)에도 눌린다 — 조회 목적이다. 눌리는 줄은 `data.entries`(보고 있는 달의 저장값)에 있는
 * 프로젝트 줄뿐이다 — 저장 전에 새로 담은 줄은 저장이 성공할 때까지 글자로 두고 말풍선에 `M.openAfterSave`
 * (리소스 정책서 v1.33 §6 「프로젝트 칩 클릭」 · PW-2321).
 *
 * `maxTotal` 을 주면 지금 화면의 합계가 그 값을 넘는 동안 [저장] 이 눌리지 않는다(리소스 흐름도
 * 「합계 200% 초과 → 저장 불가」 · PW-1587). 합계가 슬라이더와 함께 움직이므로 판정도 여기서 한다.
 * 생략하면 늘 눌린다. 막힌 동안에는 [저장] 왼쪽에 `M.overLimit(maxTotal)` 이유를 띄운다(PW-1657) —
 * 모양은 디자이너가 그린 Total 아래 경고 줄(`.rsx-total-warn`) 그대로다.
 *
 * 「목록에 없는 프로젝트」 직접 추가는 리소스 정책서 §5-4.2 대로 검사한다(PW-1498) — 빈 이름·20자 초과·
 * 이름 중복이면 입력칸 아래에 이유를 띄우고 쓴 글을 남긴다. Enter 로도 추가된다. 중복은 프로젝트·직접 항목
 * 사이에서만 본다(KR 제목과 같은 이름은 §9 허용). 칩에 안 보이는 프로젝트(스쿼드에 안 붙은 것)까지 세려면
 * 호스트가 `data.projectNames` 로 활성 프로젝트 이름 전부를 넘긴다. 「내 KR 불러오기」를 펼쳤는데 KR 이
 * 없으면 `M.krEmpty(연도, 분기)` 를 보인다(§5-5.3) — 분기는 `data.period`(YYYY-MM)에서 센다.
 */
/** 수동 % 와 추정 % 의 차이가 이만큼(%p) 이상이면 «차이 큼» — 리소스 정책서 §5-3.4. */
export const ESTIMATE_GAP_PP = 15;
/** 직접 추가하는 프로젝트 이름 길이 상한 — 리소스 정책서 §5-4.2. 입력칸의 maxLength 와 같은 값이다. */
export const CUSTOM_NAME_MAX = 20;

/** 'YYYY-MM' → 그 달이 속한 달력 분기. 못 읽으면 null. */
const quarterOf = (period) => {
  const [year, month] = String(period ?? '').split('-').map(Number);
  if (!year || !month) return null;
  return { year, quarter: Math.ceil(month / 3) };
};


// 저장한 뒤 서버가 돌려준 행은 id 가 다르고(추정 제안으로 담은 행은 출처도 'project' 로 바뀐다) —
// 무엇에 몇 % 인지로만 비교한다.
// KR 줄과 직접 줄은 이름이 같을 수 있어(정책서 §9 «KR 제목과 동일한 이름의 커스텀 — 허용») 종류를 함께 본다(PW-3830).
const entryKey = (e) => `${entryProjectId(e) ? `p:${entryProjectId(e)}` : `${e.source === 'kr' ? 'k' : 'n'}:${e.name}`}=${e.value}`;
const sameEntries = (a, b) => {
  if (a.length !== b.length) return false;
  const rest = b.map(entryKey);
  return a.every((e) => {
    const i = rest.indexOf(entryKey(e));
    if (i < 0) return false;
    rest.splice(i, 1);
    return true;
  });
};

export default function OkrResourceMyInput({
  data, icons, baseUrl = '', onSave, onApplyEstimates, onReply, labels: L = OKR_RESOURCE_DEFAULT_LABELS,
  readOnly = false, monthLabel = '', onOpenProject, maxTotal,
  // 호스트가 저장 응답을 기다리는 중 — [저장] 이 «저장하는 중…»으로 잠긴다. 흐리게 하지 않는다(상한 초과 꺼짐과 구별 · PW-3830).
  saving = false,
  // 스탯 카드 행 바로 아래에 끼울 호스트 자리 — 「내 스쿼드 캐파」 카드(PW-2623 · 리소스 정책 §5-10). 서버를 부르는 카드라 호스트가 그린다.
  afterStats = null,
  // 다른 서브탭을 보는 동안 감춘다 — 떼면 저장하지 않은 비율·줄과 쓰던 답글이 사라진다(PW-4624).
  concealed = false,
  // 감춰 둔 동안에도 저장하지 않은 값 · 쓰던 답글이 있는지 캔버스가 읽는 ref — 프로젝트 링크가 이동 방식을 가른다(PW-4624).
  unsavedRef,
}) {
  const M = L.my;
  const [entries, setEntries] = useState(data.entries);
  // 원장 링크는 «보고 있는 달의 마지막 저장값에 있는 프로젝트 줄»만 — `data.entries` 가 그 저장값이다.
  // 새로 담은 줄은 저장이 성공해 호스트가 저장값을 다시 줄 때까지 글자로 둔다(리소스 정책서 v1.33 §6 · PW-2321).
  // 줄마다 열람 자격을 다시 계산하지 않는다 — 저장한 줄은 원장 열람 조건 «내가 투입을 적은 프로젝트»에 든다.
  const savedProjectIds = new Set(data.entries.map(entryProjectId).filter(Boolean));
  const [krOpen, setKrOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [customError, setCustomError] = useState(null);
  // 답글 입력 줄은 늘 열려 있다(Figma 17486:22282) — 등록하면 답글(들여쓰기)로 스레드에 달린다.
  const [replyText, setReplyText] = useState('');
  const unsaved = !sameEntries(entries, data.entries) || replyText.trim() !== '';
  useEffect(() => {
    if (!unsavedRef) return undefined;
    unsavedRef.current = unsaved;
    return () => { unsavedRef.current = false; };
  }, [unsavedRef, unsaved]);
  const [extraComments, setExtraComments] = useState([]);
  // 서버 목록이 늘면(저장 뒤 재조회) 방금 단 답글이 그 안에 들어 있다 — 화면에만 들던 것을 비운다.
  // 안 비우면 같은 답글이 두 번 보인다. 개수로 보는 것은 앱이 같은 목록을 새 배열로 다시 만들 때
  // 방금 단 답글을 지우지 않으려고다(PW-1499).
  const [extraBase, setExtraBase] = useState(data.comments.length);
  if (extraBase !== data.comments.length) {
    setExtraBase(data.comments.length);
    setExtraComments([]);
  }
  const [replying, setReplying] = useState(false);

  // 코멘트는 새 원 코멘트가 위다(정책서 §6 「리스트 prepend」). 방금 단 답글은 맨 위 스레드 끝에
  // 넣는다 — 화면이 답글을 다는 대상이 가장 최근 원 코멘트이고, 답글은 스레드 안에서 시간순이다(PW-1499).
  const firstRoot = data.comments.findIndex((c) => !c.reply);
  const nextRoot = firstRoot < 0 ? -1 : data.comments.findIndex((c, i) => i > firstRoot && !c.reply);
  const threadEnd = nextRoot < 0 ? data.comments.length : nextRoot;
  const comments = [...data.comments.slice(0, threadEnd), ...extraComments, ...data.comments.slice(threadEnd)];
  const submitReply = async () => {
    const text = replyText.trim();
    if (!text || replying) return;
    setReplying(true);
    let ok;
    try {
      ok = await onReply?.(text);
    } catch {
      ok = false;
    } finally {
      setReplying(false);
    }
    if (ok === false) return;
    setExtraComments((p) => [...p, {
      author: data.commentAuthor?.name ?? M.me,
      avatar: data.commentAuthor?.avatar,
      date: data.commentDate ?? '',
      reply: true,
      text,
    }]);
    setReplyText('');
  };

  const patch = (id, value) => {
    const v = Math.max(0, Math.min(100, Number(value) || 0));
    setEntries((p) => p.map((e) => (e.id === id ? { ...e, value: v } : e)));
  };
  const remove = (id) => setEntries((p) => p.filter((e) => e.id !== id));
  // 새로 담는 항목은 0% 로 시작하고, 추정 제안 칩만 그 추정 % 로 시작한다 — 리소스 정책서 §5-4.2·§5-5.2·§6
  // «pct=0 append» · «추정 %로 추가» (PW-3830 — 전에는 추정이 없으면 10% 로 시작해 합계가 말없이 늘었다).
  //
  // 🔴 추정치 **마커**는 추정값이 실제로 있을 때만 단다. 없는데 10% 자리에 세우면
  // 근거 없는 위치에 "추정 10%" 가 서서, 사람이 그 눈금에 맞춰 값을 정하게 된다.
  // (KR·직접 입력 항목은 스니핏 태그 대상이 아니라 추정 자체가 없다.)
  const addEntry = (name, extra = {}) => {
    // 직접 항목은 «이미 담김»을 이름으로 보지 않는다 — 중복은 customNameError 가 KR 행을 빼고 이미 봤다.
    // 이름으로 보면 담긴 KR 행과 같은 이름이 안내 없이 무시된다(정책서 엣지 «KR 제목과 동일한 이름의 커스텀 항목 — 허용» · PW-3830).
    if (!name || (extra.source !== 'custom' && taken(name, extra.ref))) return;
    const estimate = extra.estimate ?? null;
    setEntries((p) => [...p, {
      id: `rs-${extra.source ?? 'x'}-${extra.ref ?? name}`,
      name,
      tag: extra.tag ?? null,
      // 추정 마커는 칩마다 달되, 시작 값으로 쓰는 것은 추정 제안 칩뿐이다(§6 «추정 %로 추가»).
      value: extra.value ?? (extra.source === 'suggestion' ? estimate : null) ?? 0,
      estimate,
      source: extra.source ?? null,
      ref: extra.ref ?? null,
    }]);
  };
  const gapNote = (entry) => {
    if (entry.warn) return entry.warn;
    if (entry.estimate == null || !M.estimateGap) return null;
    return Math.abs(entry.value - entry.estimate) >= ESTIMATE_GAP_PP ? M.estimateGap : null;
  };
  const total = entries.reduce((a, e) => a + e.value, 0);
  // 게이지 조각 색은 호스트가 정한다(팀 현황 같은 사람 막대와 같은 항목 색) — 안 주면 항목마다 회색 조각.
  const gaugeSegments = data.gaugeSegments ?? ((list) => list.filter((e) => e.value > 0).map((e) => ({
    pct: e.value,
    color: 'var(--utility-gray-400)',
    label: `${e.name} ${e.value}%`,
  })));
  const overLimit = maxTotal != null && total > maxTotal;
  // 100% 초과 경고는 입력 중인 합계로 정한다 — 저장한 값으로 정하면 160% 로 바꿔도 저장 전엔 안 뜬다(PW-2214).
  // 문구를 안 준 앱은 예전처럼 data.redFlag 를 쓴다.
  const overTotal = M.overTotal ? (total > 100 ? M.overTotal(total) : null) : data.redFlag;
  const totalTone = total > 100 ? 'bad' : total >= 70 ? 'good' : total > 0 ? 'calm' : 'none';
  // 이미 투입 목록에 있는 항목의 추가 버튼은 숨긴다 — 눌러도 무시되는 버튼을
  // 남겨두면 고장으로 읽힌다. 항목을 삭제(X)하면 버튼이 다시 나타난다.
  // 'PIVIT v2.0'(KR 연결명) vs 'PIVIT V2.0'(항목명)처럼 표기만 다른 같은
  // 프로젝트가 있어 대소문자·공백을 정규화해 비교한다.
  const norm = (s) => String(s).toLowerCase().replace(/\s+/g, ' ').trim();
  const has = (name) => entries.some((e) => norm(e.name) === norm(name));
  // 후보(프로젝트·KR)가 이미 담겼나는 **어느 후보인가**(`ref`)로 본다 — 이름으로 보면 같은 이름의
  // 직접 항목이 그 프로젝트 칩을 가려, 정책서 §9 «둘 다 존재»가 깨진다. `ref` 가 없는 옛 데이터만 이름으로.
  const taken = (name, ref) => (ref ? entries.some((e) => e.ref === ref) : has(name));
  // 직접 추가 검사(정책서 §5-4.2). 활성 프로젝트는 호스트가 넘긴 이름 전부 + 아직 안 담은 후보(칩·추정 제안)로,
  // 담긴 항목은 KR 행을 뺀 나머지로 센다 — KR 제목과 같은 이름은 허용(§9).
  const customNameError = (name) => {
    if (!name) return M.customEmpty;
    if (name.length > CUSTOM_NAME_MAX) return M.customTooLong;
    const known = [
      ...(data.projectNames ?? []),
      ...data.suggestions.map((s) => s.name),
      ...data.squads.flatMap((squad) => squad.items.map((item) => item.name)),
      ...entries.filter((e) => e.source !== 'kr').map((e) => e.name),
    ];
    return known.some((n) => norm(n) === norm(name)) ? M.customDuplicate : null;
  };
  const addCustom = () => {
    const name = customName.trim();
    const error = customNameError(name);
    setCustomError(error);
    if (error) return;
    addEntry(name, { source: 'custom', tag: M.customTag ?? null });
    setCustomName('');
  };
  const krQuarter = quarterOf(data.period);
  // 패널에는 아직 안 담은 KR 만 — 정책서 §5-5.3 «이미 투입 행으로 추가된 KR은 패널에서 제외» ·
  // [내 KR 불러오기] 배지도 이 수(§3 «미추가 KR 수 뱃지»). 줄을 ✕ 로 지우면 다시 나온다(PW-3848).
  const krsLeft = data.krs.filter((kr) => !taken(kr.title, kr.ref));
  const addKr = (kr) => addEntry(kr.title, { estimate: kr.pct, tag: M.personalOkr, source: 'kr', ref: kr.ref });
  // 정책서 §6 «KR 전체 추가 — 미추가 KR 전부 pct=0 append». addEntry 는 앞 것을 이어 붙이는 꼴이라 한 번에 불러도 다 담긴다.
  const addAllKrs = () => krsLeft.forEach(addKr);

  return (
    <div className="rsx-my" style={concealed ? { display: 'none' } : undefined}>
      {readOnly && <p className="rsx-add-note" role="note">{M.readOnlyNotice(monthLabel)}</p>}
      <div className="rsx-stats">
        <RsStatCard label={M.total} value={`${data.stats.total}%`} tone="brand" bar={data.stats.total} barScaled />
        <RsStatCard label={M.items} value={data.stats.items} />
        <RsStatCard label={M.kr} value={<>{data.stats.kr[0]} <small>/ {data.stats.kr[1]}</small></>} />
        <RsStatCard label={M.status} value={statusLabel(data.stats.status, L)} tone={data.stats.status === '과부하' ? 'bad' : ''} />
      </div>
      {afterStats}

      {!readOnly && data.aiEstimate && (
        <div className="rsx-ai-banner">
          <div className="rsx-ai-banner-bar">
            <div className="rsx-ai-banner-info">
              <RsAiLabel>{M.aiEstimate}</RsAiLabel>
              <span>{data.aiEstimate.period}</span>
              <span>{data.aiEstimate.tagged}</span>
            </div>
            <button
              type="button"
              className="rsx-purple-btn"
              onClick={() => {
                // 기본 동작(데모): 추정치를 각 항목 값으로 반영. 호스트 콜백이 있으면 위임.
                if (onApplyEstimates) { onApplyEstimates(data.aiEstimate.items); return; }
                setEntries((p) => p.map((e) => {
                  const est = data.aiEstimate.items.find((it) => it.name === e.name);
                  return est ? { ...e, value: est.pct } : e;
                }));
              }}
            >
              {M.applyEstimates}
            </button>
          </div>
          <ul className="rsx-ai-banner-list">
            {data.aiEstimate.items.map((item, i) => (
              <li key={rowKey(item, i)}>{item.name} {item.pct}%</li>
            ))}
          </ul>
          <p className="rsx-ai-banner-note">{M.estimateNote}</p>
        </div>
      )}

      {/* 왼쪽 = 투입 항목 카드, 오른쪽 = Total 카드 — Figma 17996:46157. */}
      <div className="rsx-entries-row">
      <div className="rsx-entries">
      {entries.map((entry) => (
        <div className="rsx-entry" key={entry.id}>
          <div className="rsx-entry-main">
            <div className="rsx-entry-head">
              <div className="rsx-entry-title">
                {onOpenProject && savedProjectIds.has(entryProjectId(entry)) ? (
                  <button
                    type="button"
                    className="rsx-entry-name is-link"
                    data-testid={`rsx-entry-open-${entryProjectId(entry)}`}
                    title={M.openProject}
                    onClick={() => onOpenProject(entryProjectId(entry), {
                      unsaved,
                    })}
                  >{entry.name}</button>
                ) : onOpenProject && entryProjectId(entry) ? (
                  <span
                    className="rsx-entry-name"
                    data-testid={`rsx-entry-unsaved-${entryProjectId(entry)}`}
                    title={M.openAfterSave}
                  >{entry.name}</span>
                ) : (
                  <span className="rsx-entry-name">{entry.name}</span>
                )}
                {entry.tag && <StatusBadge className="rsx-tag">{entry.tag}</StatusBadge>}
              </div>
              <span className="rsx-entry-pct">{entry.value}%</span>
            </div>
            {!readOnly && (
              <div className="rsx-entry-slider">
                <div className="rsx-slider">
                  <div className="rsx-slider-track">
                    <i style={{ width: `${entry.value}%` }} />
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="100"
                    value={entry.value}
                    aria-label={M.sliderAria(entry.name)}
                    onChange={(e) => patch(entry.id, e.target.value)}
                  />
                  <span className="rsx-slider-ball" style={{ left: `${entry.value}%` }} />
                  {entry.estimate != null && (
                    <span className="rsx-slider-marker" style={{ left: `${entry.estimate}%` }}>
                      <b>{M.marker}</b>
                      <i />
                    </span>
                  )}
                </div>
                <div className="rsx-entry-input">
                  <input
                    type="number"
                    value={entry.value}
                    aria-label={M.inputAria(entry.name)}
                    onChange={(e) => patch(entry.id, e.target.value)}
                  />
                  <span>%</span>
                </div>
              </div>
            )}
            {!readOnly && entry.estimate != null && (() => {
              const warn = gapNote(entry);
              return (
                <p className={`rsx-entry-note${warn ? ' is-warn' : ''}`}>
                  {M.estimate(entry.estimate)}{warn ? `  •  ${warn}` : ''}
                </p>
              );
            })()}
          </div>
          {!readOnly && (
            <button type="button" className="rsx-close-btn" onClick={() => remove(entry.id)} aria-label={M.removeAria(entry.name)}>
              <Icon src={icons.xClose} size={20} color="var(--text-secondary)" baseUrl={baseUrl} />
            </button>
          )}
        </div>
      ))}

      {entries.length === 0 && <p className="rsx-add-note">{readOnly ? M.readOnlyEmpty : M.emptyNotice}</p>}

      </div>

      {/* Total 카드 — 합계 숫자 · 경고 · 진행률 블록(Figma 17997:46304).
          카드 색은 입력 중인 합계로 고른다: 100 초과 = 빨강 · 70 이상 = 초록 · 0 초과 = 파랑 · 0 = 흰 카드
          (조직도 캐파 상태 `capacityState` 와 같은 경계).
          진행률 블록 = 합산 누적 게이지(pivit-work PW-3068 · 기획 screen-resource-allocation.policy.md §3-1 · §5-9) —
          합계 0 이어도 · 끝난 달에도 늘 그린다. 입력 중인 값으로 그려 Total 숫자와 같다. 막대는 팀 현황 팀원 행과 같은
          `RsStackBar`(125 눈금 · 100 넘은 몫 빗금), 빨간 눈금은 합계 자리(100 에서 멈춘다).
          항목이 쌓인 것이 끝까지 보이게 — 합계가 125 를 넘으면 눈금을 합계까지 늘리고(`fit`), 100 을 넘은 몫도 그 항목 색
          위에 빗금을 얹는다(`overTint`).
          위 묶음(Total · 숫자 · 경고)과 진행률 블록 사이는 32(Figma 17998:46635). */}
      <div className={`rsx-total is-${totalTone}`}>
        <div className="rsx-total-top">
          <p className="rsx-total-label">Total</p>
          <p className="rsx-total-value">{total}%</p>
          {!readOnly && overTotal && (
            <div className="rsx-total-warn">
              <Icon src={icons.alertTriangle} size={12} color="currentColor" baseUrl={baseUrl} />
              <span>{overTotal}</span>
            </div>
          )}
        </div>
        <div className="rsx-gauge" data-testid="rsx-my-gauge">
          <div className="rsx-gauge-head">
            <span className="rsx-gauge-title">{M.gaugeTitle}</span>
            <b className={`rsx-gauge-value${total > 100 ? ' is-over' : ''}`}>
              {total > 100 && M.gaugeOver ? M.gaugeOver(total - 100) : `${total}%`}
            </b>
            {M.gaugeCapline && <span className="rsx-gauge-capline">{M.gaugeCapline(total, (total / 100).toFixed(1))}</span>}
          </div>
          <RsStackBar segments={gaugeSegments(entries)} total={total} gap="2px" mark="always" fit overTint />
        </div>
      </div>
      </div>

      {!readOnly && (
        <div className="rsx-add">
          <div className="rsx-add-top">
          <div className="rsx-add-head">
            <span className="rsx-add-title">{M.addTitle}</span>
            <StatusBadge className="rsx-badge is-brand">{M.confirmed}</StatusBadge>
          </div>
          <div className="rsx-add-suggest">
            <RsAiLabel>{M.suggestTitle}</RsAiLabel>
            {data.suggestions.filter((s) => !taken(s.name, s.ref)).map((s, i) => (
              <button
                type="button"
                className="rsx-suggest-chip"
                key={rowKey(s, i)}
                onClick={() => addEntry(s.name, { estimate: s.pct, source: 'suggestion', ref: s.ref })}
              >
                {M.suggestChip(s.name, s.pct)}
              </button>
            ))}
          </div>
          </div>
          <div className="rsx-add-group">
            <p className="rsx-add-heading">{M.squadProjects}</p>
            <div className="rsx-squads">
              {data.squads
                .map((squad) => ({ ...squad, items: squad.items.filter((item) => !taken(item.name, item.ref)) }))
                .filter((squad) => squad.items.length > 0)
                .map((squad, si) => (
                  <div className="rsx-squad" key={rowKey(squad, si)}>
                    <p className="rsx-squad-name">{squad.name}</p>
                    <div className="rsx-squad-items">
                      {squad.items.map((item, ii) => (
                        <button
                          type="button"
                          className="rsx-chip-btn"
                          key={rowKey(item, ii)}
                          onClick={() => addEntry(item.name, { estimate: item.pct, tag: squad.name, source: 'project', ref: item.ref })}
                        >
                          <Icon src={icons.plus} size={14} color="var(--text-primary)" baseUrl={baseUrl} />
                          <span>{item.name}</span>
                        </button>
                      ))}
                    </div>
                  </div>
                ))}
            </div>
          </div>
          <div className="rsx-add-group">
            {/* 제목 왼쪽 · [내 KR 불러오기] 오른쪽(Figma 17996:26427). 접혀 있으면 «내 KR 불러오기» + KR 개수 배지,
                펼치면 체크 + «내 KR 불러옴». 다시 누르면 접힌다. */}
            <div className="rsx-add-group-head">
              <p className="rsx-add-heading">{M.personalOkr}</p>
              <button type="button" className="rsx-kr-btn" aria-expanded={krOpen} onClick={() => setKrOpen((v) => !v)}>
                {krOpen && <CheckGlyph size={14} />}
                <span>{krOpen ? (M.loadedKrs || M.loadKrs) : M.loadKrs}</span>
                {!krOpen && <b>{krsLeft.length}</b>}
              </button>
            </div>
            {krOpen && (
              <div className="rsx-kr-list">
                {data.krs.length === 0 && (
                  <p className="rsx-add-note">{M.krEmpty(krQuarter?.year ?? '', krQuarter?.quarter ?? '')}</p>
                )}
                {data.krs.length > 0 && krsLeft.length === 0 && M.krAllAdded && (
                  <p className="rsx-add-note">{M.krAllAdded}</p>
                )}
                {/* [전체 추가] — 남은 KR 이 2개 이상일 때만(정책서 §6). 디자이너 원본에 없는 개발 추가 버튼이라
                    같은 창 KR 줄의 [추가](.rsx-gray-btn)와 같은 모양으로, 그 버튼들과 같은 오른쪽 끝에 맞춰 세운다(PW-3848). */}
                {krsLeft.length >= 2 && M.addAllKrs && (
                  <div className="rsx-kr-row" style={{ justifyContent: 'flex-end' }}>
                    <button type="button" className="rsx-gray-btn" onClick={addAllKrs}>
                      {M.addAllKrs}
                    </button>
                  </div>
                )}
                {krsLeft.map((kr) => (
                  <div className="rsx-kr-row" key={kr.id}>
                    <span className="rsx-kr-id">{kr.id}</span>
                    <div className="rsx-kr-main">
                      <p className="rsx-kr-title">{kr.title}</p>
                      <p className="rsx-kr-sub">{kr.sub}</p>
                    </div>
                    {/* KR 은 연결 프로젝트가 이미 있어도 KR 자체를 별도 항목으로 추가한다
                        (시안 17478:22428 — PIVIT V2.0 항목이 있는 상태에서도 [추가] 노출).
                        이미 담은 KR 은 줄째 패널에서 빠진다(정책서 §5-5.3 «중복 차단» · PW-3848). */}
                    <button type="button" className="rsx-gray-btn" onClick={() => addKr(kr)}>
                      {M.add}
                    </button>
                  </div>
                ))}
                <p className="rsx-kr-note">{M.krNote}</p>
              </div>
            )}
          </div>
          <div className="rsx-add-group">
            <p className="rsx-add-eyebrow">{M.customTitle}</p>
            <div className="rsx-add-custom">
              <input
                value={customName}
                maxLength={CUSTOM_NAME_MAX}
                placeholder={M.customPlaceholder}
                aria-label={M.customAria}
                aria-invalid={customError ? true : undefined}
                onChange={(e) => { setCustomName(e.target.value); setCustomError(null); }}
                onKeyDown={(e) => { if (isEnterKey(e)) { e.preventDefault(); addCustom(); } }}
              />
              <button type="button" className="rsx-gray-btn is-md" onClick={addCustom}>
                {M.customAdd}
              </button>
            </div>
            {customError && (
              <div className="rsx-total-warn" role="alert">
                <Icon src={icons.alertTriangle} size={12} color="var(--text-error-primary)" baseUrl={baseUrl} />
                <span>{customError}</span>
              </div>
            )}
            <p className="rsx-add-note">{M.customNote}</p>
          </div>
        </div>
      )}

      {!readOnly && (
        <div className="rsx-save-row">
          {overLimit && (
            <div className="rsx-total-warn" role="status">
              <Icon src={icons.alertTriangle} size={12} color="var(--text-error-primary)" baseUrl={baseUrl} />
              <span>{M.overLimit(maxTotal)}</span>
            </div>
          )}
          <button
            type="button"
            className="rsx-save-btn"
            disabled={overLimit || saving}
            aria-busy={saving || undefined}
            onClick={() => onSave?.(entries)}
          >
            {saving ? M.saving : M.save}
          </button>
        </div>
      )}

      <div className="rsx-comments-section">
        <p className="rsx-section-title">{L.managerComments}</p>
        <div className="rsx-comments-body">
          <RsCommentThread comments={comments} />
          <div className="rsx-comment-input-row">
            <input
              placeholder={M.replyPlaceholder}
              aria-label={M.replyAria}
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => {
                if (isEnterKey(e)) submitReply();
                if (e.key === 'Escape') setReplyText('');
              }}
            />
            <button type="button" className="rsx-gray-btn is-md" disabled={replying} onClick={submitReply}>{M.replySubmit}</button>
          </div>
        </div>
      </div>
    </div>
  );
}
