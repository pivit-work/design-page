import { useMemo, useState } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Button from '../shared/Button.jsx';
import { FieldError } from '../shared/FormField.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import AiMark from '../shared/AiMark.jsx';
import Avatar from '../shared/Avatar.jsx';
import { ArrowRightIcon, DownloadIcon, InfoIcon } from './evalIcons.jsx';
import { scaleMaxOf, categoryKind, storedCategoryName, answerScoreText, checkedAnswerText, peerAuthorLabel } from './evalTemplateItemModel.js';
import {
  ObjectionHeaderAction,
  ObjectionPanel,
  ObjectionGradeTag,
  ObjectionDecisionNote,
} from './EvalReportObjection.jsx';
import { OBJECTION_DEFAULT_LABELS } from './evalObjectionLabels.js';
import EmptyPaper from '../shared/EmptyPaper.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import { sentenceDay } from '../shared/displayDay.js';

/**
 * EvalCycleReportCanvas — 내 평가 리포트 (멤버, 읽기 전용, 원페이지).
 *
 * v2(G9) 강화: 등급 hero(앵커 툴팁) + **목표(OKR) 리뷰**(최대 차별점) + **자기평가 갭**
 * (셀프 vs 평가 점수 비교) + 리더 코멘트 + 동료 요약(익명) + **성장 영역 & 개선** + 셀프 리뷰.
 * 근거: research-global-report-sample.md / plan §G9.
 *
 * 🔴 [2026-12-09] 구성을 디자이너 시안의 문서 면(Figma PDS 17978:82968 «셀프 리뷰 작성 모달»과 같은 틀)으로 바꿨다 — props·testid 는 그대로다.
 *   · 면 하나의 가운데 좁은 읽기 열(최대 720 · 안쪽 624). 칸마다 카드 대신 큰 제목(30)으로 가르고 구획 사이를 넓게 띄운다
 *   · 등급은 색 면의 큰 카드가 아니라 제목 아래 값 한 줄. [이의 제기] · [PDF 저장]은 제목 줄 오른쪽
 *   · `onClose`(선택)를 주면 화면을 덮는 창(공용 ModalShell · 리뷰 작성 창과 같은 크기)으로 뜬다. 안 주면 본문 자리에 그린다.
 *
 * `sections`(선택) — 리포트 항목 켜짐/꺼짐 맵(`okr`·`peer`·`leader`·`growth`·`grade` …).
 * 꺼진 항목의 칸은 그리지 않는다. 맵이 있으면 발송된 리포트는 빈 상태로 접지 않는다.
 *
 * `leaderComment`(선택) — 매니저가 리포트 검수에서 남긴 최종 코멘트. «리더 코멘트» 카드
 * 맨 위에 그린다. 하향 답이 없어도 이 글이 있으면 카드를 그린다.
 *
 * `onOpenHighlight`(선택) — [PW-1520] 하이라이트 출처 배지를 누르면 `(highlight)` 로 부른다. 없으면 배지만 그린다.
 * `highlights`(선택) — [PW-1846] 「성과 하이라이트」: `{ text, date }[]`(평가 기간 스니핏 「하이라이트」 칸).
 * 끌 수 없는 필수 칸이라 `sections` 를 보지 않고, 0건이면 칸을 그리지 않는다.
 *
 * `nextGoals`(선택) — [PW-1860] 「다음 분기 목표 제안」: `string[]`(검수를 거친 줄). 0건이거나
 * `sections.nextGoals` 가 꺼졌으면 칸을 그리지 않는다. 줄 앞에 → 표시.
 *
 * `onPrint`(선택) — [PW-1846] 머리 오른쪽 [PDF 저장]. 넘기면 버튼을 그린다(소비 측은 `window.print`).
 * 인쇄 때는 버튼·셸 메뉴를 빼고 본문만 찍는다(`eval-cycle.css` 의 `@media print`).
 *
 * `objection`(선택) — [pivit-work PW-2636 · member.policy §7.6-A] 구성원 본인 이의. 넘기면 [PDF 저장] 왼쪽에
 * [이의 제기](또는 상태 딱지)를 그린다. [이의 제기]를 누르면 접수 창이 화면 가운데 모달로 뜨고(2026-12-10), 머리 아래에는
 * 접수 뒤 블록·결정 완료 블록을 그린다(`EvalReportObjection.jsx`).
 * `onObjectionSubmit({ targets, reason, disclosureRound, fileIds })` · `onObjectionUploadFile(file)` ·
 * `onObjectionWiden(round)` · `onObjectionWithdraw()` 는 Promise 를 돌려준다 — 접수가 성공하면 접수 칸을 닫는다.
 * `objectionBusy`·`objectionError` 는 호스트가 정한다. 결정 완료 · 수용이면 리포트 본문에도 남는다 —
 * 등급이 바뀌었으면 등급 카드에 «이의 결정으로 바뀐 등급», 평가 내용 수용이면 «리더 코멘트» 칸 아래 «이의 결정»(둘 다 인쇄에 실린다).
 * `objectionBlocked`(선택) — [pivit-work PW-3395 · member.policy §7.6-A · §8] `{ open, withdraw }` 문구. `open` 이 있으면
 * [이의 제기]를 눌러도 접수 칸을 펼치지 않고 머리 아래에 그 빨간 줄을, `withdraw` 가 있으면 [철회]를 눌러도 확인 창 없이
 * 블록 안에 그 빨간 줄을 띄운다(어드민이 대신 로그인한 채 누른 경우). 버튼은 그대로 보인다.
 */

const DEFAULT_LABELS = {
  title: '내 평가 리포트',
  emptyTitle: '리포트가 아직 준비되지 않았습니다',
  emptySub: '평가가 마무리되면 결과를 확인할 수 있습니다.',
  gradeLabel: '최종 평가 등급',
  gradeAnchorHint: '등급 기준 보기',
  okrTitle: '목표(OKR) 리뷰',
  okrEmpty: '이 기간에 등록된 개인 OKR이 없습니다.',
  okrProgress: '달성률',
  okrSelfAchieve: '본인 평가',
  okrSelfAchieveMissing: '미입력',
  // [PW-2021] 체크 문항에서 하나도 고르지 않은 답
  noneChecked: '고른 항목이 없습니다.',
  gapTitle: '자기평가 갭',
  gapSub: '내 셀프 평가와 최종 평가 점수를 비교합니다.',
  gapSelf: '나(셀프)',
  gapReviewed: '평가 결과',
  gapDiff: '갭',
  insightTitle: 'AI 종합 인사이트',
  insightHint: '여러 평가 소스를 교차 분석한 요약입니다.',
  // [PW-2685] AI 종합 인사이트 제목 옆 AI 딱지(1on1 «AI 추천» 딱지 .ons-ai-tag 모양)
  aiTag: 'AI',
  sourceSelf: '셀프',
  sourceLeader: '리더',
  sourcePeer: '동료',
  sourceOkr: 'OKR',
  leaderTitle: '리더 코멘트',
  leaderCommentLabel: '최종 코멘트',
  // PW-1594 — 하향 리뷰가 여러 차수일 때 묶음 머리. `{round}` 자리에 차수.
  leaderRoundTitle: '하향 리뷰 · {round}차',
  // pivit-work PW-2784 — «겸직 조직장» 칸(차수 0)의 하향 리뷰 묶음.
  leaderConcurrentTitle: '하향 리뷰 · 겸직 조직장',
  leaderConcurrentUnitTitle: '하향 리뷰 · 겸직 조직장 · {unit}',
  // PW-2580 — 실명 항목 답에는 작성자 이름이 붙으므로 «(익명)»을 떼었다(member §7.5 · spec §4.5.1).
  peerTitle: '동료 피드백 요약',
  // PW-2580 3회차 — 관계만·익명 동료 답 앞 작성자 표시(실명은 이름)
  peerAuthorRoleOnly: '동료',
  peerAuthorAnon: '동료 (익명)',
  /** PW-1458 — 응답 인원이 공개 기준 미만이라 뺀 동료 항목이 있을 때 (정책 §12). */
  peerBelowMin: '응답 인원이 공개 기준 미만입니다',
  // PW-2686 — «AI 요약으로만 공개» 항목 블록(member §7.5-A). 딱지 문구는 hr §9.2-A «데이터 소스 배지» 그대로(✨ 대신 AI 표시).
  peerAiSummaryTag: 'AI 요약 · 응답 {count}건',
  peerAiSummaryFailed: '요약을 생성하지 못해 이 항목은 공개되지 않았습니다',
  growthTitle: '성장 영역 & 개선',
  nextGoalsTitle: '다음 분기 목표 제안',
  highlightsTitle: '성과 하이라이트',
  /** `{date}` 자리에 「M/D」. */
  highlightSource: '스니핏 {date}',
  printButton: 'PDF 저장',
  ...OBJECTION_DEFAULT_LABELS,
  selfTitle: '나의 셀프 리뷰',
  catWork: '성과',
  catCompetency: '역량',
  catStrengths: '강점',
  catImprovements: '보완점',
  catGrowthDemo: '성장',
  // [PW-1748] 칸(강점·보완점·성장한 점)이 없는 성장 답의 이름 — 리더 리뷰 근거 패널과 같은 말.
  catGrowth: '성장',
};

const CAT_KEY = { work_achievement: 'catWork', competency: 'catCompetency' };
const GROWTH_KEY = {
  strengths: 'catStrengths',
  improvements: 'catImprovements',
  growth_demonstrated: 'catGrowthDemo',
};

function isObj(v) {
  return v && typeof v === 'object' && !Array.isArray(v);
}
function mergeLabels(base, provided) {
  if (!provided) return base;
  const out = { ...base };
  for (const k of Object.keys(provided)) {
    if (isObj(provided[k])) out[k] = mergeLabels(base[k] || {}, provided[k]);
    else if (provided[k] !== undefined) out[k] = provided[k];
  }
  return out;
}

// [PW-1748] 구분은 `categoryKind` 로 가른다 — 사이클 만들기 평가지는 「성장 (Growth)」 같은 문장을 저장한다.
function catLabel(a, L) {
  const kind = categoryKind(a.itemCategory);
  if (kind === 'growth') {
    const key = GROWTH_KEY[a.growthType];
    // 칸이 없는 성장 답(하향 리뷰 성장 답·「성장 가능성」 점수)은 구분 이름 «성장».
    return key ? L[key] : L.catGrowth;
  }
  // [PW-1995] 업적·역량은 평가지에 저장된 분류 이름(「성과 (What)」 등) 그대로 — 고정 이름은 내부 값에만.
  return storedCategoryName(a.itemCategory) ?? L[CAT_KEY[kind]] ?? a.itemCategory ?? '';
}

/**
 * 셀프 답 목록에 다시 그릴 답인가 (PW-1748).
 *
 * 성장 영역에 이미 나간 답(칸이 있는 답)과, 성장 영역을 끈 리포트의 성장 구분 답은 뺀다.
 * 칸이 없는 성장 답(「성장 가능성」 점수 같은 것)은 성장 영역이 켜져 있으면 평가지를 어디서
 * 만들었든 셀프 목록에 남긴다 — 안 그러면 리포트 어디에도 안 나온다 (PW-1766, 커트 결정 2026-10-13).
 */
function shownInSelfList(a, growthOn) {
  if (growthOn && a.growthType) return false;
  if (categoryKind(a.itemCategory) !== 'growth') return true;
  return growthOn;
}

function krColor(p) {
  if (p >= 80) return 'var(--utility-success-500)';
  if (p >= 50) return 'var(--utility-warning-500)';
  return 'var(--utility-error-500)';
}

/**
 * PW-1594 — 하향 리뷰 답을 차수(`leaderRound`)로 묶는다. 차수가 둘 이상일 때만 묶음을 돌려주고,
 * 하나뿐이거나 값이 없는 옛 응답이면 `null`(종전처럼 한 목록).
 */
function groupLeaderRounds(answers) {
  const byRound = new Map();
  for (const a of answers ?? []) {
    const r = Number.isInteger(a?.leaderRound) ? a.leaderRound : 1;
    // pivit-work PW-2784 — «겸직 조직장» 답(0)은 겸직 조직장마다(`leaderSlot`) 따로 묶는다.
    const key = r === 0 ? `0:${a?.leaderSlot ?? 1}` : String(r);
    if (!byRound.has(key)) byRound.set(key, { round: r, slot: a?.leaderSlot ?? 1, unitName: a?.leaderSlotUnitName || null, answers: [] });
    byRound.get(key).answers.push(a);
  }
  const groups = [...byRound.values()];
  // 겸직 조직장 답이 있으면 차수가 하나뿐이어도 묶는다 — 1차 답과 섞이면 누가 쓴 글인지 모른다.
  if (groups.length < 2 && !groups.some((g) => g.round === 0)) return null;
  // «겸직 조직장» 묶음은 차수가 아니라 차수 묶음들 뒤에 둔다.
  const order = (g) => (g.round === 0 ? 10000 + g.slot : g.round);
  return groups.sort((x, y) => order(x) - order(y));
}

function leaderGroupTitle({ round, unitName }, L) {
  if (round !== 0) return String(L.leaderRoundTitle || '').replace('{round}', String(round));
  return unitName
    ? String(L.leaderConcurrentUnitTitle || '').replace('{unit}', unitName)
    : L.leaderConcurrentTitle;
}

function AnswerList({ answers, L, after = null }) {
  return (
    <div className="evr-answers evr-my-qa">
      {answers.map((a) => (
        <div className="evr-answer" key={a.id}>
          <span className="evc-field-label">
            {/* 분류 이름이 빈 답(평가지 항목에 분류가 없는 동료 답)에서 줄이 «·»로 시작하지 않게 빈 칸은 뺀다 */}
            {[catLabel(a, L), answerScoreText(a)].filter(Boolean).join(' · ')}
            {/* PW-2580 — 동료 답은 그 항목의 작성자 표기대로: 실명 이름 · 관계만 «동료» · 익명 «동료 (익명)» */}
            {peerAuthorLabel(a, L) ? (
              <span data-testid="evr-answer-author">
                {catLabel(a, L) || answerScoreText(a) ? ` · ${peerAuthorLabel(a, L)}` : peerAuthorLabel(a, L)}
              </span>
            ) : null}
          </span>
          {/* [PW-2021] 체크·선택 답은 고른 이름을 쉼표로 — 본문이 빈 줄로 보이던 자리 */}
          {checkedAnswerText(a, L.noneChecked) ? (
            <p className="evr-answer-text" data-testid="evr-answer-checked">{checkedAnswerText(a, L.noneChecked)}</p>
          ) : null}
          {a.textAnswer ? <p className="evr-answer-text">{a.textAnswer}</p> : null}
        </div>
      ))}
      {after}
    </div>
  );
}

/**
 * PW-2686 — «AI 요약으로만 공개» 동료 항목은 원문 대신 인사담당자가 확인한 요약 한 편(member §7.5-A).
 * 원문 답 목록 아래에 같은 줄 모양으로 잇는다. 머리: 항목 이름 · AI 딱지(«AI 요약 · 응답 N건») · 실명이면 작성자 이름.
 * 만들지 못한 항목은 딱지 없이 «요약을 생성하지 못해 이 항목은 공개되지 않았습니다». 확인된 것만 오므로 노랑·초록 바탕은 없다.
 */
// pivit-work PW-4033 — 블록마다 [번역]을 붙이는 호스트 컴포넌트가 없을 때: 슬롯 없이 그대로 그린다.
function PassTranslate({ children }) {
  return children(null);
}
function PeerAiSummaryRows({ items, L, Translate = PassTranslate }) {
  return items.map((s, i) => (
    <Translate key={`${s.itemLabel}-${i}`} item={s} index={i}>
      {(tr) => (
    <div className="evr-answer" data-testid="evr-peer-ai-summary">
      <span className="evc-field-label evr-peer-ai-head">
        <span>{s.itemLabel}</span>
        {s.summary != null && (
          <StatusBadge className="ons-ai-tag evr-my-ai-tag" data-testid="evr-peer-ai-tag">
            <AiMark size={12} />
            <span>{L.peerAiSummaryTag.replace('{count}', String(s.responseCount))}</span>
          </StatusBadge>
        )}
        {s.summary != null && (s.authorNames ?? []).length > 0 && (
          <span data-testid="evr-peer-ai-authors">{s.authorNames.join(' · ')}</span>
        )}
        {/* [번역]은 머리 줄 오른쪽 끝 (pivit-work PW-4033 · 틀 §2 · eval §5.3.2 «머리 제목 줄 오른쪽») */}
        {s.summary != null && tr?.action && <span style={{ marginLeft: 'auto' }}>{tr.action}</span>}
      </span>
      {s.summary != null && tr?.notice}
      {s.summary != null ? (
        <p className="evr-answer-text">{tr?.text ? tr.text('summary', s.summary) : s.summary}</p>
      ) : (
        <p className="evr-answer-text is-muted" data-testid="evr-peer-ai-failed">
          {L.peerAiSummaryFailed}
        </p>
      )}
    </div>
      )}
    </Translate>
  ));
}

// ── 자기평가 갭: 셀프 vs 평가 점수 카테고리 비교 ──
// 평균·갭은 앱이 계산해 넘긴다(`selfGap` 줄: category·selfAvg·reviewedAvg·diff·scaleMax).
// 척도 끝값(scaleMax)이 없으면 5점으로 적는다.
function SelfGap({ rows, L }) {
  const shown = rows.filter((row) => CAT_KEY[row.category]);
  if (shown.length === 0) return null;
  return (
    <section className="evc-card" data-testid="evr-gap">
      <h3 className="evc-card-name">{L.gapTitle}</h3>
      <p className="evc-empty-sub">{L.gapSub}</p>
      <div className="evr-gap-grid">
        <div className="evr-gap-head">
          <span />
          <span>{L.gapSelf}</span>
          <span>{L.gapReviewed}</span>
          <span>{L.gapDiff}</span>
        </div>
        {shown.map((row) => {
          const s = row.selfAvg;
          const r = row.reviewedAvg;
          const diff = row.diff;
          const max = scaleMaxOf(row);
          return (
            <div className="evr-gap-row" key={row.category}>
              <span className="evc-field-label">{L[CAT_KEY[row.category]]}</span>
              <span>{s != null ? `${s}/${max}` : ''}</span>
              <span>{r != null ? `${r}/${max}` : ''}</span>
              <span
                style={{
                  fontWeight: 700,
                  color:
                    diff == null
                      ? 'var(--text-tertiary)'
                      : diff > 0
                        ? 'var(--utility-warning-600)'
                        : diff < 0
                          ? 'var(--utility-success-600)'
                          : 'var(--text-secondary)',
                }}
              >
                {diff == null ? '' : diff > 0 ? `+${diff}` : diff}
              </span>
            </div>
          );
        })}
      </div>
    </section>
  );
}

// ── 목표(OKR) 리뷰 섹션 (최대 차별점) ──
function OkrReview({ okrReview, L }) {
  return (
    <section className="evc-card" data-testid="evr-okr">
      <h3 className="evc-card-name">{L.okrTitle}</h3>
      {!okrReview || okrReview.length === 0 ? (
        <p className="evc-empty-sub">{L.okrEmpty}</p>
      ) : (
        <div className="evr-okr-list">
          {okrReview.map((o) => (
            <div className="evr-okr-obj" key={o.id}>
              <div className="evr-okr-obj-head">
                <span className="evr-okr-obj-title">{o.title}</span>
                <span className="evr-okr-obj-prog" style={{ color: krColor(o.progress ?? 0) }}>
                  {L.okrProgress} {o.progress ?? 0}%
                </span>
              </div>
              {(o.keyResults ?? []).map((kr) => (
                <div className="evr-okr-kr" key={kr.id}>
                  <span className="evr-okr-kr-title">{kr.title}</span>
                  <span className="evr-okr-kr-bar">
                    <span
                      className="evr-okr-kr-fill"
                      style={{ width: `${kr.progress ?? 0}%`, background: krColor(kr.progress ?? 0) }}
                    />
                  </span>
                  <span className="evr-okr-kr-pct">
                    {kr.progress ?? 0}%
                    {kr.selfAchievePct !== undefined &&
                      ` · ${L.okrSelfAchieve} ${kr.selfAchievePct != null ? `${kr.selfAchievePct}%` : L.okrSelfAchieveMissing}`}
                  </span>
                  {/* [pivit-work PW-4245 · member §7.3] 셀프 리뷰에서 적은 메모 — 그 KR 줄 바로 아래. 숫자를 안 적어도 보인다 */}
                  {kr.selfNote?.trim() && (
                    <p className="evr-okr-kr-memo" data-testid={`evr-okr-kr-memo-${kr.id}`}>{kr.selfNote}</p>
                  )}
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}

// ── AI 종합 인사이트 (G9: 최소 2소스 근거 배지) ──
const SOURCE_KEY = {
  self: 'sourceSelf',
  leader: 'sourceLeader',
  peer: 'sourcePeer',
  okr: 'sourceOkr',
};
// `insight.translate` — `{ action, notice }` (pivit-work PW-4033 · eval §5.3.2). `action` 은 머리 줄 오른쪽 끝,
// `notice` 는 본문 바로 위. 번역문은 호스트가 `insight.insight` 를 바꿔 넘긴다. 주지 않으면 종전 그대로.
function AiInsight({ insight, L }) {
  // 2소스 규칙: 근거 소스 2개 미만이면 노출하지 않음(백엔드도 null 반환).
  if (!insight || !insight.insight || (insight.sources ?? []).length < 2) {
    return null;
  }
  return (
    <section className="evc-card evr-insight" data-testid="evr-insight">
      <div className="evr-insight-head">
        <h3 className="evc-card-name">{L.insightTitle}</h3>
        {/* [PW-2685] AI 가 쓴 글임을 제목 옆 AI 딱지로 — 1on1 «AI 추천» 딱지(.ons-ai-tag) 그대로 */}
        <StatusBadge className="ons-ai-tag evr-my-ai-tag" data-testid="evr-insight-ai-tag">
          <AiMark size={12} />
          <span>{L.aiTag}</span>
        </StatusBadge>
        <div className="evr-insight-sources">
          {insight.sources.map((s) => (
            // [PW-2685] 근거 소스는 회색 딱지(시안 .bd.neutral)
            <StatusBadge className="evc-status-badge tone-neutral" key={s}>
              {L[SOURCE_KEY[s]] ?? s}
            </StatusBadge>
          ))}
        </div>
        {insight.translate?.action}
      </div>
      {insight.translate?.notice}
      {/* [PW-2685] 본문은 1on1 AI 요약 읽기 상자(.ono-my-readbox.is-ai)의 연보라 바탕 */}
      <p className="evr-insight-text evr-my-ai-box">{insight.insight}</p>
      <p className="evc-empty-sub evr-insight-hint">{L.insightHint}</p>
    </section>
  );
}

// ── [PW-1846] 성과 하이라이트 — 스니핏 「하이라이트」 칸, 줄마다 출처 날짜 ──
function shortDate(iso) {
  return sentenceDay(iso);
}
// [PW-1520] 기획 §7.4 — 근거 배지를 누르면 그날 스니핏(원본)으로 간다. `onOpenHighlight` 가 없으면 배지만.
function Highlights({ highlights, onOpenHighlight, L }) {
  if (!highlights || highlights.length === 0) return null;
  return (
    <section className="evc-card" data-testid="evr-highlights">
      <h3 className="evc-card-name">{L.highlightsTitle}</h3>
      <ol className="evr-highlights">
        {highlights.map((h, i) => (
          <li className="evr-highlight" key={`${h.date}-${i}`}>
            <span className="evr-highlight-num" aria-hidden>
              {i + 1}
            </span>
            <div className="evr-answer">
              <p className="evr-answer-text">{h.text}</p>
              {onOpenHighlight ? (
                <span>
                  <button
                    type="button"
                    className="evc-link-btn"
                    onClick={() => onOpenHighlight(h)}
                    data-testid="evr-highlight-source"
                  >
                    <StatusBadge className="evc-status-badge tone-success">
                      {String(L.highlightSource || '').replace('{date}', shortDate(h.date))}
                    </StatusBadge>
                  </button>
                </span>
              ) : (
                <span>
                  <StatusBadge className="evc-status-badge tone-success">
                    {String(L.highlightSource || '').replace('{date}', shortDate(h.date))}
                  </StatusBadge>
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

// [PW-1860] 다음 분기 목표 제안 — 성과 하이라이트 칸과 같은 줄 모양, 번호 대신 → 표시.
function NextGoals({ goals, L }) {
  if (!goals || goals.length === 0) return null;
  return (
    <section className="evc-card" data-testid="evr-next-goals">
      <h3 className="evc-card-name">{L.nextGoalsTitle}</h3>
      <ul className="evr-highlights">
        {goals.map((g, i) => (
          <li className="evr-highlight" key={`${i}-${g}`}>
            <span className="evr-highlight-num" aria-hidden>
              <ArrowRightIcon size={12} />
            </span>
            <div className="evr-answer">
              <p className="evr-answer-text">{g}</p>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── 성장 영역 & 개선 ──
function GrowthAreas({ selfAnswers, L }) {
  const byType = useMemo(() => {
    const g = { strengths: [], improvements: [], growth_demonstrated: [] };
    for (const a of selfAnswers) {
      // [PW-882] 칸은 답의 `growthType` 하나로 가른다. 평가지 질문은 HR 이 「항목 추가」에서
      // 고른 칸이 답에 찍혀 오고, 그 질문이 「성장」 구분에 있지 않을 수도 있다.
      // 건너뛴 선택 질문(빈 답)은 번호 붙은 빈 줄이 되므로 뺀다 (PW-2190)
      if (a.growthType && g[a.growthType] && String(a.textAnswer ?? '').trim()) {
        g[a.growthType].push(a);
      }
    }
    return g;
  }, [selfAnswers]);
  const order = ['strengths', 'improvements', 'growth_demonstrated'];
  const has = order.some((k) => byType[k].length > 0);
  if (!has) return null;
  return (
    <section className="evc-card" data-testid="evr-growth">
      <h3 className="evc-card-name">{L.growthTitle}</h3>
      <div className="evr-growth-grid">
        {order.map((k) =>
          byType[k].length === 0 ? null : (
            <div className="evr-growth-block" key={k}>
              <span className="evc-field-label">{L[GROWTH_KEY[k]]}</span>
              {/* PW-2190 — 답 여러 개가 문단으로만 이어져 한 글처럼 보였다. 같은 리포트의
                  「성과 하이라이트」 번호 목록 모양으로 한 답마다 한 줄을 세운다. */}
              <ol className="evr-highlights">
                {byType[k].map((a, i) => (
                  <li className="evr-highlight" key={a.id}>
                    <span className="evr-highlight-num" aria-hidden>
                      {i + 1}
                    </span>
                    <div className="evr-answer">
                      <p className="evr-answer-text">{a.textAnswer}</p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>
          ),
        )}
      </div>
    </section>
  );
}

export default function EvalCycleReportCanvas({
  /** 제목 바로 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567). 안 주면 지금과 같다. */
  titleHelp,
  cycle,
  published = true,
  gradeKey,
  gradeLabel,
  gradeDescription,
  /** 등급 아래 발행 줄(원본 my-report.html «2026년 상반기 · 리더 확정 · 2026.05.12 발행»). 없으면 줄을 그리지 않는다. */
  gradeMeta = null,
  /**
   * 등급 글자 색 — 워크스페이스 등급 커스텀 색(CSS 값, 예 `var(--…)`). PLAN §3-B 영역 5 «기본 탁월 초록/충족 파랑/미흡 빨강».
   * 안 주면 PW-2105 대로 검정(등급을 좋고 나쁨의 색으로 칠하지 않는다).
   */
  gradeColor = null,
  okrReview = [],
  selfAnswers = [],
  leaderAnswers = [],
  leaderComment = null,
  /**
   * [2026-12-09 원본 my-report.html] 리더 코멘트 작성자 줄 — `{ name, title?, role? }`(예 «민현식» · «Engineering Manager» · «하향 리뷰 작성자»).
   * 주면 «최종 코멘트» 이름표 대신 아바타 + 이름 줄을 그리고 코멘트를 큰따옴표로 감싼다. 안 주면 지금과 같다.
   */
  leaderCommentAuthor = null,
  /**
   * [2026-12-09 원본 my-report.html · PLAN §3-B 영역 6-2] 동료 피드백 «요약 상자» — `{ text, sub? }`. 칸 제목 아래 작은 줄(`sub`,
   * 예 «익명 종합 · 작성자 비공개»)과 본문 글을 항목 블록 위에 그린다. 안 주면 지금과 같다.
   */
  peerSummary = null,
  peerAnswers = [],
  /**
   * PW-1458 — 응답 인원이 공개 기준 미만이라 서버가 뺀 동료 항목이 있다. 참이면 동료 칸에
   * 「응답 인원이 공개 기준 미만입니다」를 띄운다 — 답이 하나도 안 남아도 칸을 그린다.
   */
  peerBelowDisclosureMin = false,
  /**
   * PW-2686 — «AI 요약으로만 공개» 동료 항목 블록(평가지 차례) — `{ itemLabel, summary, responseCount, authorNames }`.
   * `summary` 가 null 이면 «만들지 못함» 안내. 원문 답 목록 아래에 잇는다(member §7.5-A).
   */
  peerAiSummaries = [],
  /**
   * pivit-work PW-4033 — «AI 요약으로만 공개» 블록마다 [번역]을 붙이는 컴포넌트 `({ item, index, children }) => children(tr)`.
   * `tr` = `{ action, notice, text(key, original) }` — `action` 은 블록 머리 오른쪽 끝, `notice` 는 본문 바로 위, 글은 `text('summary', …)`.
   * 주지 않으면 종전 그대로.
   */
  peerAiSummaryTranslate,
  selfGap = [],
  insight = null,
  highlights = [],
  onOpenHighlight,
  nextGoals = [],
  onPrint,
  sections,
  objection = null,
  onObjectionSubmit,
  onObjectionUploadFile,
  onObjectionWiden,
  onObjectionWithdraw,
  objectionBusy = false,
  objectionError = null,
  /** 이의 사유 글자 한도(앱이 넘긴다). */
  objectionReasonMaxLength,
  objectionBlocked,
  /** 종이 그림(빈 화면) 경로의 base — 앱은 '/' 아래에서 돈다. */
  baseUrl = '',
  labels: providedLabels,
  // [2026-12-09 시안] 주면 화면을 덮는 창으로 뜬다 — 닫기 X · Esc · 막 누르기가 부른다(읽는 화면이라 막을 눌러도 닫힌다).
  onClose = null,
  closeLabel,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const [showAnchor, setShowAnchor] = useState(false);
  const [objectionFormOpen, setObjectionFormOpen] = useState(false);
  const [objectionBlockedLine, setObjectionBlockedLine] = useState(null);
  // [PW-2636 · §7.6-A] 평가 내용 수용 결정이 있으면 «리더 코멘트» 칸을 그 블록 자리로 연다.
  const objectionItem = objection?.state === 'decided' ? objection.item : null;
  const objectionContentAccepted =
    objectionItem?.decision?.result === 'accepted' && (objectionItem.targets ?? []).includes('content');

  // 리포트 항목 켜짐/꺼짐(서버가 사람마다 내려준다). 맵에 없는 항목은 켜진 것으로 본다.
  const on = (key) => sections?.[key] !== false;
  const leaderRoundGroups = groupLeaderRounds(leaderAnswers);
  // 맵이 있으면 «끈 것» 과 «아직 없는 것» 을 가를 수 있다 — 발송된 리포트는 접지 않는다.
  // 맵이 없는 옛 응답만 「등급도 리더 코멘트도 없으면 아직」 으로 추측한다.
  const notReady = sections
    ? !published
    : !published || (!gradeKey && leaderAnswers.length === 0 && !leaderComment);

  if (notReady) {
    // [PW-2685] 빈 화면은 디자이너가 1on1 «팀원 0명»에 그린 종이 그림 안내(.ono-team-empty 규격) 모양.
    return (
      <div className="evc-root evr-my">
        <EmptyState
          className="evr-my-empty"
          data-testid="evr-empty"
          icon={<EmptyPaper className="evr-my-empty-paper" baseUrl={baseUrl} />}
          title={L.emptyTitle}
          description={L.emptySub}
        />
      </div>
    );
  }

  const sheetBody = (
    <div className="evr-sheet-col">
      <header className="evc-header">
        <div>
          <h1 className={`evc-title${titleHelp ? ' tvh-title-row' : ''}`}>{L.title}{titleHelp}</h1>
          {cycle?.name && <p className="evc-summary">{cycle.name}</p>}
        </div>
        {(onPrint || (objection && objection.state !== 'none')) && (
          <div className="evc-header-actions" data-print-hide>
            <ObjectionHeaderAction
              objection={objection}
              formOpen={objectionFormOpen}
              onToggleForm={() =>
                objectionBlocked?.open ? setObjectionBlockedLine(objectionBlocked.open) : setObjectionFormOpen((v) => !v)
              }
              L={L}
            />
            {onPrint && (
              <Button variant="secondary" onClick={() => { onPrint(); }} data-testid="evr-print">
                <DownloadIcon size={16} />
                {L.printButton}
              </Button>
            )}
          </div>
        )}
      </header>

      <div className="evc-list">
        {objectionBlockedLine ? <FieldError data-testid="evr-objection-blocked">{objectionBlockedLine}</FieldError> : null}
        <ObjectionPanel
          objection={objection}
          formOpen={objectionFormOpen}
          onCloseForm={() => setObjectionFormOpen(false)}
          onSubmit={async (input) => {
            const ok = await onObjectionSubmit?.(input);
            if (ok !== false) setObjectionFormOpen(false);
            return ok;
          }}
          onUploadFile={onObjectionUploadFile}
          onWiden={onObjectionWiden}
          onWithdraw={onObjectionWithdraw}
          busy={objectionBusy}
          error={objectionError}
          reasonMaxLength={objectionReasonMaxLength}
          withdrawBlocked={objectionBlocked?.withdraw ?? null}
          L={L}
        />
        {on('grade') && gradeKey && (
          <section className="evr-grade-hero" data-testid="evr-grade">
            <span className="evr-grade-label">{L.gradeLabel}</span>
            <span className="evr-grade-value" style={gradeColor ? { color: gradeColor } : undefined}>
              {gradeLabel ?? gradeKey}
            </span>
            {gradeMeta && (
              <span className="evr-grade-meta" data-testid="evr-grade-meta">
                {gradeMeta}
              </span>
            )}
            {/* [PW-2636 · §7.6-A «리포트 본문에 붙는 것»] 최종 등급 수용으로 바뀐 등급 — 리포트를 다시 보내지는 않는다 */}
            <ObjectionGradeTag objection={objection} L={L} />
            {gradeDescription && (
              <span className="evr-grade-anchor">
                <button
                  type="button"
                  className="evr-grade-anchor-btn"
                  onClick={() => setShowAnchor((v) => !v)}
                  aria-expanded={showAnchor}
                  data-testid="evr-grade-anchor"
                >
                  <InfoIcon size={14} /> {L.gradeAnchorHint}
                </button>
                {showAnchor && (
                  <span className="evr-grade-anchor-pop" role="tooltip">
                    {gradeDescription}
                  </span>
                )}
              </span>
            )}
          </section>
        )}

        <AiInsight insight={insight} L={L} />

        {on('okr') && <OkrReview okrReview={okrReview} L={L} />}

        <SelfGap rows={selfGap} L={L} />

        {on('peer') && (peerAnswers.length > 0 || peerAiSummaries.length > 0 || peerBelowDisclosureMin || peerSummary?.text) && (
          <section className="evc-card">
            <h3 className="evc-card-name">{L.peerTitle}</h3>
            {peerSummary?.sub && (
              <p className="evr-peer-summary-sub" data-testid="evr-peer-summary-sub">
                {peerSummary.sub}
              </p>
            )}
            {peerSummary?.text && (
              <p className="evr-answer-text evr-peer-summary" data-testid="evr-peer-summary">
                {peerSummary.text}
              </p>
            )}
            {peerBelowDisclosureMin && (
              <p className="evc-empty-sub" data-testid="evr-peer-below-min">
                {L.peerBelowMin}
              </p>
            )}
            {(peerAnswers.length > 0 || peerAiSummaries.length > 0) && (
              <AnswerList
                answers={peerAnswers}
                L={L}
                after={peerAiSummaries.length > 0 ? <PeerAiSummaryRows items={peerAiSummaries} L={L} Translate={peerAiSummaryTranslate} /> : null}
              />
            )}
          </section>
        )}

        <Highlights highlights={highlights} onOpenHighlight={onOpenHighlight} L={L} />

        {on('growth') && <GrowthAreas selfAnswers={selfAnswers} L={L} />}

        {on('nextGoals') && <NextGoals goals={nextGoals} L={L} />}

        {/* [PW-1520] 기획 §7.3 — 리더 코멘트는 기획서 일곱 칸의 맨 끝(7)이다. */}
        {on('leader') && (leaderComment || leaderAnswers.length > 0 || objectionContentAccepted) && (
          <section className="evc-card">
            <h3 className="evc-card-name">{L.leaderTitle}</h3>
            {leaderComment && (
              <div className="evr-answers">
                <div className="evr-answer" data-testid="evr-leader-comment">
                  {leaderCommentAuthor ? (
                    <span className="evr-leader-author" data-testid="evr-leader-author">
                      <Avatar
                        name={leaderCommentAuthor.name}
                        text={[...String(leaderCommentAuthor.name ?? '')][0]}
                        size={32}
                        style={{ fontSize: 'var(--font-size-text-sm)' }}
                        className="evmh-avatar"
                      />
                      <span className="evr-leader-author-text">
                        <span className="evr-leader-author-name">
                          {[leaderCommentAuthor.name, leaderCommentAuthor.title].filter(Boolean).join(' · ')}
                        </span>
                        {leaderCommentAuthor.role && (
                          <span className="evr-leader-author-role">{leaderCommentAuthor.role}</span>
                        )}
                      </span>
                    </span>
                  ) : (
                    <span className="evc-field-label">{L.leaderCommentLabel}</span>
                  )}
                  <p className="evr-answer-text">{leaderCommentAuthor ? `“${leaderComment}”` : leaderComment}</p>
                </div>
              </div>
            )}
            {leaderAnswers.length > 0 &&
              (leaderRoundGroups ? (
                // PW-1594 — 하향 리뷰가 여러 차수면 차수마다 묶는다. 하나면 종전 그대로.
                // PW-2190 — 차수 제목이 그 아래 질문 이름과 같은 12px 회색이라 묶음이 안 보였다.
                // 제목을 카드 제목(evc-card-name) 굵기로 한 단계 올리고 차수 사이에 선을 긋는다.
                leaderRoundGroups.map((g) => (
                  <div
                    className="evr-leader-round"
                    key={g.round === 0 ? `0-${g.slot}` : g.round}
                    data-testid={g.round === 0 ? `evr-leader-round-0-${g.slot}` : `evr-leader-round-${g.round}`}
                  >
                    <h4 className="evr-leader-round-title">{leaderGroupTitle(g, L)}</h4>
                    <AnswerList answers={g.answers} L={L} />
                  </div>
                ))
              ) : (
                <AnswerList answers={leaderAnswers} L={L} />
              ))}
            {/* [PW-2636 · §7.6-A] 평가 내용 수용 — 원 서술은 고치지 않고 그 아래에 «이의 결정» 블록 */}
            <ObjectionDecisionNote objection={objection} L={L} />
          </section>
        )}

        {/* 성장 영역에 다 나가 다시 그릴 답이 없으면 제목만 남은 빈 칸을 그리지 않는다 */}
        {selfAnswers.some((a) => shownInSelfList(a, on('growth'))) && (
          <section className="evc-card">
            <h3 className="evc-card-name">{L.selfTitle}</h3>
            {/* [PW-882] 성장 영역에 나간 답은 여기서 다시 그리지 않는다. */}
            <AnswerList
              answers={selfAnswers.filter((a) => shownInSelfList(a, on('growth')))}
              L={L}
            />
          </section>
        )}
      </div>
    </div>
  );

  if (onClose) {
    return (
      <ModalShell
        ariaLabel={L.title}
        closeLabel={closeLabel}
        onClose={onClose}
        footer={null}
        className="evm-sheet-shell evr-sheet-shell"
        bodyClassName="evr-print-root evr-my evm-sheet-scroll"
        testId="evr-sheet-modal"
      >
        <div className="evr-sheet">{sheetBody}</div>
      </ModalShell>
    );
  }
  return (
    <div className="evc-root evr-print-root evr-my evr-sheet-root">
      <div className="evr-sheet">{sheetBody}</div>
    </div>
  );
}
