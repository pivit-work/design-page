import { createContext, useContext, useState, useRef, useCallback, useEffect, useMemo } from 'react';
import EvalPageEmpty from './EvalPageEmpty.jsx';
import Toast from '../shared/Toast.jsx';
import { appFailureText, isNotifiedFailure } from '../shared/notifiedFailure.js';
import Button from '../shared/Button.jsx';
import TextArea from '../shared/TextArea.jsx';
import Select from '../shared/Select.jsx';
import FeedbackThreadPanel from './FeedbackThreadPanel.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import AiMark from '../shared/AiMark.jsx';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import { ArrowRightIcon, ClockIcon, ChevronDownIcon, ChevronUpIcon } from './evalIcons';
import Avatar from '../shared/Avatar.jsx';
import Chip from '../shared/Chip.jsx';
import FeedbackOkrLists from './FeedbackOkrLists.jsx';
import EvalShellHeadTools from './EvalShellHeadTools.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import { FeedbackTextLimitContext, useFeedbackTextLimit, useFeedbackTextTooLong } from './feedbackTextLimit.js';
import FeedbackLengthNote from './FeedbackLengthNote.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';

/**
 * EvalFeedbackCanvas — 내 피드백 (멤버 뷰, v2 재설계).
 *
 * 탭식(받은/보낸/요청)을 폐기하고 **KR/이니셔티브 블록카드 + 스레드 모달** 모델로
 * 재구성한다(spec-feedback FB3). 각 블록은 해당 KR/이니셔티브에 연결된 피드백·요청을
 * 묶어 최신 미리보기 + 턴 인디케이터를 보이고, 클릭하면 시간순 스레드 모달이 열린다.
 * 기간(PeriodSelector)으로 과거 기록을 조회하며 과거 기간은 읽기 전용이다.
 *
 * 시안: pivit-specs G. 성과평과 & feedback/feedback-member-view.jsx (인라인 스타일 정본).
 */

// ── 색 토큰 (시안 member view C) ──
// 디자인시스템 토큰화(전면). teal(멤버 강조)→system accent(brand), 나머지 semantic 은 hue 토큰.
const C = {
  bg: 'var(--bg-primary)',
  surface: 'var(--bg-quaternary)',
  border: 'var(--border-secondary)',
  borderL: 'var(--border-tertiary)',
  text: 'var(--text-primary)',
  sub: 'var(--text-secondary)',
  muted: 'var(--text-tertiary)',
  teal: 'var(--utility-brand-600)',
  tealBg: 'var(--utility-brand-50)',
  tealBd: 'var(--utility-brand-200)',
  blue: 'var(--utility-blue-600)',
  blueBg: 'var(--utility-blue-50)',
  blueBd: 'var(--utility-blue-200)',
  green: 'var(--utility-success-600)',
  greenBg: 'var(--utility-success-50)',
  greenBd: 'var(--utility-success-200)',
  rose: 'var(--utility-error-600)',
  roseBg: 'var(--utility-error-50)',
  roseBd: 'var(--utility-error-200)',
  purple: 'var(--utility-purple-500)',
  purpleBg: 'var(--utility-purple-50)',
  purpleBd: 'var(--utility-purple-200)',
  // PW-1930 — 지난 기간 띠·읽기 전용 줄은 경고가 아니라 안내라 연회색(bg-secondary).
  pastBg: 'var(--bg-secondary)',
  amber: 'var(--utility-warning-700)',
};

// 글을 쓰는 칸 아래 «대표 열람 안내 줄»(pivit-work PW-3583 · screen-feedback-member §1) — 입력 칸 아래 보조 글씨 한 줄.
// 앱이 `ceoNoticeFor(받는 사람 id)` 로 글을 준다(대표 미지정 · 받는 사람이 대표 본인이면 null). 안 주면 줄이 없다.
const CeoNoticeContext = createContext(null);
function CeoNoticeLine({ to, testId }) {
  const noticeFor = useContext(CeoNoticeContext);
  const text = noticeFor ? noticeFor(to ?? null) : null;
  if (!text) return null;
  return <p data-testid={testId} style={{ margin: 'var(--spacing-xs) 0 0', fontSize: 12, color: C.sub, lineHeight: 1.6 }}>{text}</p>;
}
const FONT = 'var(--font-family-body)';

const DEFAULT_LABELS = {
  // PW-1799 — 입력칸이 본문 최대 길이에 닿았을 때. {max} 는 숫자로 바뀐다.
  textLimitNote: '최대 {max}자까지 쓸 수 있습니다.',
  title: '내 피드백',
  periodLabel: '기간',
  // 지난 기간 옵션 뒤에 붙는 표시. 이모지 글리프를 쓰지 않는다 — 앱 저장소 규칙 (PW-1261).
  pastPeriodMark: ' (과거 기간)',
  pastBanner: '과거 기록을 조회 중입니다. 피드백 요청은 현재 기간에서만 가능합니다.',
  // [2026-12-09 시안] 목록 아래 작은 글 한 줄 — «**…**» 는 굵게 그린다(평문 라벨도 그대로 보인다).
  infoBanner:
    '이 화면은 **OKR을 달성해 가는 과정**에서 수시로 주고받는 피드백입니다. **목표 수립·조정**에 대한 의견은 **OKR 화면**에서 남겨 주세요.',
  // 지난 기간을 고르면 기간 칸 옆에 붙는 주황 글자 (시안 feedback-me.html?state=past)
  pastTag: '과거 기록',
  unreadSuffix: '읽지 않은 피드백',
  sectionKr: 'KEY RESULTS',
  sectionInit: 'INITIATIVES',
  sectionEtc: '기타',
  emptyBlock: '아직 피드백이 없어요. 요청해 보세요',
  emptyBlockInit: '아직 피드백이 없어요',
  countSuffix: '건',
  myTurn: '내 차례',
  waiting: '대기',
  openThread: '스레드 열기',
  truncatedHint: '… 전문 보기',
  // 미리보기 본문이 비었을 때 (screen-feedback-member §1.7.1)
  emptyText: '(내용 없음)',
  // 「기타」 칸 — 내 KR·이니셔티브 목록 밖에 연결된 피드백 (§10-3)
  etcHint: '내 OKR 목록 밖의 KR에 연결되었거나 연결 대상이 없는 피드백이에요',
  // 말풍선 위 연결 대상 배지 — 제목을 모를 때 (§4.1)
  linkedKrFallback: 'KR',
  linkedInitFallback: '이니셔티브',
  threadEmpty: '이 항목에 연결된 피드백이 없어요',
  close: '닫기',
  // 내가 보낸 요청 줄의 보낸 사람 자리 — 앱이 화면 언어로 넘긴다 (pivit-work PW-2415)
  me: '나',
  newBadge: '새 피드백',
  replyToggle: '답변 달기',
  replyPlaceholder: '답변을 작성하거나, 내용 없이 전송하면 확인 처리됩니다',
  replySend: '전송',
  replyCancel: '취소',
  replyConfirmed: '✓ 확인했습니다',
  // 답장이 Slack DM 의 [답장]으로 들어왔을 때 말풍선 아래 한 줄 (PW-1908)
  replyViaSlack: 'Slack 에서 보냄',
  requestTag: '요청',
  requestTagFull: '피드백 요청',
  requestPending: '대기중',
  requestAnswered: '응답됨',
  requestEdit: '수정',
  requestDelete: '취소',
  requestEditSave: '저장',
  requestEditCancel: '취소',
  requestEditError: '수정에 실패했습니다. 잠시 후 다시 시도해 주세요.',
  requestDeleteError: '취소에 실패했습니다. 잠시 후 다시 시도해 주세요.',
  // 고치거나 지우려는 사이 상대가 답했다 (screen-feedback-member §5 · pivit-work PW-2482)
  requestAlreadyAnswered: '상대가 이미 답해 요청을 고치거나 지울 수 없습니다.',
  // 그 사이 다른 탭에서 같은 항목에 요청했다 — KR·이니셔티브 하나에 요청은 한 번 (§3.3 · pivit-work PW-2784)
  requestAlreadySent: '이 항목에는 이미 피드백을 요청했어요.',
  // 요청한 사람이 받는 조직장의 범위를 벗어나 닫힌 요청 — 버블 아래 보조 글씨 줄 (§5 «매니저가 바뀌어 닫힘»)
  requestClosedNote: '매니저가 바뀌어 닫힌 요청입니다. 새 매니저에게 다시 요청할 수 있습니다.',
  // 고치거나 지우려는 사이 매니저가 바뀌어 닫혔다 — 앱이 `reason: 'closed'` 로 거절한다 (§5 · PW-2784)
  requestClosedError: '매니저가 바뀌어 닫힌 요청은 수정·취소할 수 없습니다.',
  // KR·이니셔티브 블록 자리의 불러오기 실패 (§8) — «피드백 없음»과 다른 상태다
  blocksLoadFailed: 'OKR 정보를 불러오지 못했습니다',
  initiativesLoadFailed: '이니셔티브 정보를 불러오지 못했습니다',
  blocksRetry: '다시 시도',
  requestCompose: '피드백 요청',
  requestTextPlaceholder: '어떤 부분에 대한 피드백이 필요한지 작성해 주세요 (선택 사항)',
  requestCancel: '취소',
  // 매니저도 동료도 없을 때 — 버튼은 두고 누르면 안내한다 (§10-9)
  requestNoTarget: '요청할 대상이 없습니다',
  // 매니저가 없으면 동료 칩만 보이고 이 안내가 붙는다 (§6.2 · §10-8)
  requestNoManager: '지정된 매니저가 없어 동료에게만 요청할 수 있어요',
  // 받는 사람 후보를 못 불러왔다 — 고를 수 없고 보낼 수 없다 (§8)
  recipientsLoadFailed: '요청할 사람 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
  requestSendPrefix: '',
  // 버튼 글자에 화살표를 붙이지 않는다 — 글자 기호도 아이콘도(2026-12-09 사용자 결정).
  requestSendSuffix: '에게 요청 전송',
  pastReadonly: '과거 기록에는 요청할 수 없습니다',
  // 대화 요약 (feedback-ai-spec §11 · screen-feedback-member §1.7.2) — 매니저 KR 창과 같은 모양.
  summarize: '대화 요약',
  summarizing: '요약 중…',
  summarizeTooFew: '아직 대화가 충분하지 않습니다',
  summaryBadge: 'AI 요약',
  summaryFailed: '대화 요약에 실패했습니다. 직접 스크롤하여 확인해 주세요.',
  summaryStale: '요약 이후 새 대화가 있습니다',
  kindManager: '매니저',
  kindPeer: '동료',
  toastSent: '전송했습니다',
  toastRequestEdited: '요청을 수정했어요.',
  toastRequestDeleted: '요청을 취소했어요. 이미 보낸 알림은 회수되지 않습니다.',
  toastError: '오류가 발생했습니다',
  incomingTitle: '받은 피드백 요청',
  incomingWrite: '피드백 작성',
  incomingPlaceholder: '관찰한 상황 · 행동 · 영향 순으로 적으면 전달이 분명해집니다',
  incomingSend: '전송',
  incomingCancel: '취소',
  incomingPastReadonly: '과거 기록에는 피드백을 작성할 수 없습니다',
  incomingInactive: '(비활성 사용자)',
  // 「내 OKR」 패널 (§2) — {objectives}·{krs}·{covered}·{total} 을 채운다.
  okrPanelTitle: '내 OKR',
  okrPanelCounts: 'OBJECTIVE {objectives}개 · KR {krs}개',
  okrPanelCoverage: '{covered}/{total} KR 커버',
  okrObjectiveSuffix: ' OBJECTIVE',
  okrPanelInitiatives: 'INITIATIVES',
  // PW-2684 — 많아지면 접는다. {count} 는 접어 둔 건수.
  incomingMore: '나머지 {count}건 더 보기',
  earlierFeedback: '이전 피드백 {count}건 보기',
  // 펼친 뒤 같은 자리 버튼 — 누르면 다시 앞 3건·최근 2건으로 (시안 manager_feedback·member_feedback).
  foldLess: '접기',
};

/** 받은 요청은 앞 몇 건만 펼쳐 둔다 — 나머지는 «나머지 N건 더 보기» (PW-2684). */
const INCOMING_VISIBLE = 3;

function fill(template, vars) {
  return String(template).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));
}

/** «**굵게**» 표시를 <strong> 으로 — 라벨 한 줄 안의 강조(시안 .fbme-intro strong). */
function boldParts(text) {
  return String(text ?? '')
    .split(/\*\*(.+?)\*\*/g)
    .map((part, i) => (i % 2 ? <strong key={i}>{part}</strong> : part));
}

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

function fmtDate(v) {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getMonth() + 1}.${d.getDate()}`;
}



// ── 블록 줄(KR/이니셔티브 공통) ──
/** 사람 원 안 글자 — 시안 kit `.avatar--initial` 은 회색 원에 이름 한 글자(성 다음 글자)다. */
function initialOf(name) {
  const chars = [...(name || '')];
  return chars.length >= 2 ? chars[1] : chars[0];
}

/**
 * 미리보기가 2줄 clamp 로 잘렸는지 (PW-103 · `screen-feedback-member.policy.md` §1.7.1).
 * 잘린 걸 말없이 두면 사용자가 그 두 줄을 전문(요약본)으로 오인한다. 경계 근처에서
 * "잘리지 않았는데 표시"가 나오는 쪽이 반대보다 안전하므로 보수적으로 잡는다.
 * 🔴 이 값은 **줄 폭에 매여 있다** — 두 열 목록의 폭을 바꾸면 같이 바꾼다.
 * [2026-12-09 시안] 두 열 목록의 한 열(본문 약 440px · 14px)에서 두 줄을 넘는 길이. 원본 feedback-me.html 의
 * KR2(57자)는 두 줄 안, KR4(87자)는 «전문 보기».
 */
const LIST_CLAMP_CHARS = 64;
const isListTruncated = (text) => typeof text === 'string' && text.length > LIST_CLAMP_CHARS;

/** 진행률 글자 색 — 80 이상 초록 · 50 이상 주황 · 그 아래 빨강 (원본 .status--success · --warning · --danger) */
function pctTone(p) {
  if (p >= 80) return 'is-success';
  if (p >= 50) return 'is-warning';
  return 'is-danger';
}
function fmtFullDate(v) {
  if (!v) return '';
  const d = new Date(v);
  if (Number.isNaN(d.getTime())) return '';
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/**
 * KR·이니셔티브 한 줄 — [2026-12-09 시안 feedback-me.html] 카드·막대·딱지 대신 글 목록의 한 항목.
 * 제목 한 줄 · 최근 글 두 줄 · 메타 한 줄(쓴 사람 · 날짜 · 잘렸으면 «… 전문 보기» · 오른쪽 «스레드 열기»),
 * 오른쪽 두 줄 값(진행률 · 건수 · 차례). 줄 전체가 스레드 창을 여는 버튼이다(testid 자리 그대로).
 */
function BlockCard({ block, L, onOpen, cardRef, meName }) {
  const isKr = block.type === 'kr';
  const isEtc = block.type === 'etc';
  const items = block.items;
  const sorted = [...items].sort((a, b) => new Date(a.sentAt) - new Date(b.sentAt));
  const latest = sorted[sorted.length - 1];
  const last = items[items.length - 1];
  // 턴: 마지막이 받은 피드백이고 미응답이면 내 차례. 마지막이 내 요청이면 대기.
  const isMyTurn = last && last.itemType === 'feedback' && !last.myReply;
  // 매니저가 바뀌어 닫힌 요청은 기다리는 요청이 아니다 (arch-feedback-data-model «요청 닫힘 시각» · PW-2784).
  // 답이 온 요청(resolvedAt)도 기다리지 않는다 — 원본 CI/CD 줄은 «1건» 만.
  const isWaiting = last && last.itemType === 'request' && !last.closedAt && !last.resolvedAt;
  const progress = block.progress ?? 0;
  const who = latest ? (latest.itemType === 'feedback' ? latest.person?.name || '' : meName || L.me) : '';

  return (
    <button
      type="button"
      ref={cardRef}
      onClick={() => onOpen(block)}
      data-testid={`fbm-block-${block.key}`}
      className={`evfb-article${!isKr && !isEtc ? ' is-init' : ''}`}
    >
      <span className="evfb-article-main">
        <span className="evfb-article-title">
          {isKr ? (
            <>
              <span className="evfb-article-badge">{block.badge}</span> {block.title}
            </>
          ) : isEtc ? (
            L.sectionEtc
          ) : (
            `# ${block.title}`
          )}
        </span>
        <span className={`evfb-article-body${latest ? '' : ' is-empty'}`}>
          {latest ? latest.text || L.emptyText : isKr ? L.emptyBlock : L.emptyBlockInit}
        </span>
        <span className="evfb-article-meta">
          {latest && <span>{who}</span>}
          {latest && <span>{fmtFullDate(latest.sentAt)}</span>}
          {latest?.itemType === 'request' && <span>{L.requestTag}</span>}
          {/* 잘림을 드러낸다 — 줄 전체가 이미 스레드를 여는 버튼이라 따로 누르는 곳은 없다 (§1.7.1) */}
          {latest && isListTruncated(latest.text) && (
            <span data-testid={`fbm-truncated-${latest.id}`}>{L.truncatedHint}</span>
          )}
          <span className="evfb-article-open">{L.openThread}</span>
        </span>
      </span>
      <span className="evfb-value">
        {isKr && <span className={`evfb-value-main evfb-status ${pctTone(progress)}`}>{progress}%</span>}
        {items.length > 0 && (
          <span className="evfb-value-sub">
            {items.length}{L.countSuffix}
            {isMyTurn && <> · <span className="evfb-status is-warning" style={{ fontWeight: 400 }}>{L.myTurn}</span></>}
            {!isMyTurn && isWaiting && <> · {L.waiting}</>}
          </span>
        )}
      </span>
    </button>
  );
}
// ── 스레드 모달 ──
function ThreadModal({ block, L, isPastPeriod, recipients, recipientsFailed, linkedLabelOf, onReply, onRequest, onEditRequest, onDeleteRequest, onSummarize, onClose }) {
  const isKr = block.type === 'kr';
  const isEtc = block.type === 'etc';
  const items = [...block.items].sort(
    (a, b) => new Date(a.sentAt) - new Date(b.sentAt),
  );
  const hasItems = items.length > 0;
  // KR·이니셔티브 하나에 요청은 한 번 · 받는 사람 한 명이다(§3.3 · §6.2 PW-2784 ③). 보낸 요청이 있으면 답이
  // 왔든 안 왔든 [+ 피드백 요청]을 감춘다. 매니저가 바뀌어 닫힌 요청만 남았으면 다시 보인다(§3.3 예외 행).
  // 받은 피드백만 있는 것은 막지 않는다(PW-153 — 받은 피드백이 하나 와도 요청을 못 하던 버그).
  const hasLiveRequest = items.some(
    (it) => it.itemType === 'request' && !it.closedAt,
  );
  // 대화 요약 — 저장하지 않는 일회성 뷰(ai-spec §11.4). 요약을 만들 때의 대화 수를 기억해
  // 그 뒤 늘면 요약은 그대로 두고 안내만 붙인다. 활성 조건: 피드백+요청+답변 ≥ 5 (§11.2).
  const [summary, setSummary] = useState(null);
  const [summaryState, setSummaryState] = useState('idle'); // idle | loading | error | notice
  // onSummarize 가 `{ notice }`(AI 한도 안내 등)를 주면 실패 문구 대신 이 창 안에 그린다 — 창 밖(페이지 머리)에
  // 그리면 이 창의 막에 덮여 안 보인다(PW-2481).
  const [summaryNotice, setSummaryNotice] = useState(null);
  const [summaryCount, setSummaryCount] = useState(0);
  const threadCount = items.reduce((n, it) => n + 1 + (it.myReply ? 1 : 0), 0);
  const canSummarize = threadCount >= 5;
  const summarize = async () => {
    if (!onSummarize || !canSummarize || summaryState === 'loading') return;
    setSummaryState('loading');
    try {
      const res = await onSummarize(block);
      if (res?.notice) {
        setSummaryNotice(res.notice);
        setSummaryState('notice');
      } else if (res) {
        setSummary(res);
        setSummaryCount(threadCount);
        setSummaryState('idle');
      } else {
        // 앱이 요약 대신 다른 안내(체험 AI 소진 등)를 띄웠다 — 실패 문구를 겹쳐 띄우지 않는다.
        setSummaryState('idle');
      }
    } catch {
      setSummaryState('error');
    }
  };

  return (
    <FeedbackThreadPanel
      title={isKr ? `${block.badge} · ${block.title}` : isEtc ? L.sectionEtc : `# ${block.title}`}
      description={isKr ? `${block.progress ?? 0}%` : isEtc ? L.etcHint : undefined}
      titleId="fbm-thread-title"
      closeLabel={L.close}
      onClose={onClose}
      zIndex={1000}
      testId="fbm-thread-modal"
      closeTestId="fbm-thread-close"
      footer={
        // 「기타」는 한 대상의 스레드가 아니라 요청을 걸 곳이 없다. undefined 면 창 틀이 기본 취소·확인
        // 버튼을 그려 글자 없는 네모 둘이 남는다(팀 피드백 쪽은 pivit-work PW-1651 에서 같은 일).
        isEtc || (!isPastPeriod && hasLiveRequest) ? null : isPastPeriod ? (
          <div style={{ padding: 16, background: C.pastBg, color: C.sub, fontSize: 'var(--font-size-text-xs)', textAlign: 'center' }}>
            {L.pastReadonly}
          </div>
        ) : (
          <RequestCompose
            block={block}
            L={L}
            recipients={recipients}
            recipientsFailed={recipientsFailed}
            onRequest={onRequest}
          />
        )
      }
    >
      <div className="evc-shell-thread-list">
        {/* 「기타」는 한 대상의 스레드가 아니라 요약할 대화 흐름이 없다. */}
        {onSummarize && !isEtc && (
          <Tooltip content={canSummarize ? '' : L.summarizeTooFew} className="fbm-summarize-tip">
            {/* [PW-2698 ⑨] 디자이너 AI 버튼(원온원 «AI 생성» · 매니저 쪽 PW-2696 과 같다). 글은 기획 그대로라 «AI» 를 덧붙이지 않는다. */}
            <MemberAiButton
              label={summaryState === 'loading' ? L.summarizing : L.summarize}
              disabled={!canSummarize}
              pending={summaryState === 'loading'}
              onClick={summarize}
              aiWord={false}
              testId="fbm-summarize"
            />
          </Tooltip>
        )}
        {summary && (
          <div className="fbm-summary" data-testid="fbm-summary">
            <StatusBadge className="ons-ai-tag evr-my-ai-tag" data-testid="fbm-summary-ai-tag">
              <AiMark size={12} />
              <span>{L.summaryBadge}</span>
            </StatusBadge>
            <p className="ono-my-readbox is-ai fbm-summary-text">{summary.summaryText}</p>
            {threadCount > summaryCount && (
              <p className="fbm-summary-stale" data-testid="fbm-summary-stale">{L.summaryStale}</p>
            )}
          </div>
        )}
        {summaryState === 'notice' && <div data-testid="fbm-summary-notice">{summaryNotice}</div>}
        {summaryState === 'error' && (
          <div data-testid="fbm-summary-error" style={{ background: C.roseBg, color: C.rose, borderRadius: 10, padding: 10, fontSize: 'var(--font-size-text-xs)' }}>
            {L.summaryFailed}
          </div>
        )}
        {!hasItems ? (
          <p style={{ textAlign: 'center', color: C.sub, fontSize: 13, padding: 24 }}>
            {L.threadEmpty}
          </p>
        ) : (
          items.map((it) =>
            it.itemType === 'feedback' ? (
              <FeedbackBubble key={it.id} item={it} L={L} linkedLabel={linkedLabelOf?.(it)} isPastPeriod={isPastPeriod} onReply={onReply} />
            ) : (
              <RequestBubble
                key={it.id}
                item={it}
                L={L}
                onEdit={isPastPeriod ? undefined : onEditRequest}
                onDelete={isPastPeriod ? undefined : onDeleteRequest}
              />
            ),
          )
        )}
      </div>
    </FeedbackThreadPanel>
  );
}

function FeedbackBubble({ item, L, linkedLabel: targetLabel, isPastPeriod, onReply }) {
  const [replying, setReplying] = useState(false);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const submitted = !!item.myReply;
  const maxLen = useFeedbackTextLimit();
  const tooLong = useFeedbackTextTooLong(draft);

  const send = async () => {
    setBusy(true);
    try {
      await onReply(item.id, draft.trim());
      setReplying(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <div style={{ display: 'flex', gap: 8 }}>
        <Avatar name={item.person?.name} photo={item.person?.avatar} size={30} />
        <div style={{ minWidth: 0, flex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--font-size-text-xs)', marginBottom: 3 }}>
            <span style={{ fontWeight: 700, color: C.text }}>{item.person?.name}</span>
            {!item.isRead && <Chip tone="accent">{L.newBadge}</Chip>}
            <span style={{ color: C.sub }}>{fmtDate(item.sentAt)}</span>
            {targetLabel && (
              <Chip tone="info" data-testid={`fbm-linked-${item.id}`}>{targetLabel}</Chip>
            )}
          </div>
          {/* [2026-12-09 시안] 글은 말풍선 없이 줄로 — 상자 테두리·바탕을 뺐다 (feedback-me.html?modal=thread) */}
          <div style={{ fontSize: 'var(--font-size-text-sm)', lineHeight: 'var(--line-height-text-sm)', color: C.sub, whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
            {item.text}
          </div>
        </div>
      </div>

      {/* 내 답변(1개) */}
      {submitted ? (
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', marginTop: 6 }}>
          <div style={{ background: C.tealBg, border: `1px solid ${C.tealBd}`, borderRadius: '10px 0 10px 10px', padding: '8px 10px', fontSize: 13, color: C.text, maxWidth: '80%' }}>
            {item.myReply.text || L.replyConfirmed}
          </div>
          {/* 출처 표시는 말풍선 위 이름·날짜 줄과 같은 작은 회색 글씨 (PW-1908) */}
          {item.myReply.source === 'slack' && (
            <span data-testid={`fbm-reply-via-slack-${item.id}`} style={{ fontSize: 'var(--font-size-text-xs)', color: C.sub, marginTop: 3 }}>
              {L.replyViaSlack}
            </span>
          )}
        </div>
      ) : (
        !isPastPeriod && (
          <div style={{ marginTop: 6, marginLeft: 38 }}>
            {!replying ? (
              <button
                type="button"
                onClick={() => setReplying(true)}
                data-testid={`fbm-reply-toggle-${item.id}`}
                style={{ border: 'none', background: 'none', color: C.teal, fontSize: 'var(--font-size-text-xs)', fontWeight: 600, cursor: 'pointer', padding: 0 }}
              >
                {L.replyToggle}
              </button>
            ) : (
              <div>
                <TextArea
                  rows={2}
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  placeholder={L.replyPlaceholder}
                  maxLength={maxLen}
                  data-testid={`fbm-reply-text-${item.id}`}
                  className="evf-textarea"
                />
                <CeoNoticeLine to={item.person?.id} testId={`fbm-reply-ceo-notice-${item.id}`} />
                <FeedbackLengthNote text={draft} label={L.textLimitNote} color={C.rose} testId={`fbm-reply-limit-${item.id}`} />
                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 6, marginTop: 4 }}>
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() => { setReplying(false); setDraft(''); }}
                    data-testid={`fbm-reply-cancel-${item.id}`}
                    className="evf-btn evf-btn-secondary"
                  >
                    {L.replyCancel}
                  </Button>
                  <Button
                    type="button"
                    disabled={busy || tooLong}
                    onClick={send}
                    data-testid={`fbm-reply-send-${item.id}`}
                    className="evf-btn evf-btn-primary"
                  >
                    {L.replySend}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )
      )}
    </div>
  );
}

/**
 * 보낸 피드백 요청 버블 — 정책 §5(screen-feedback-member.policy.md).
 * 시안 feedback-member-view.jsx RequestBubble 의 수정/삭제 동선을 그대로 옮긴다.
 *
 * 수정·취소는 **아직 응답되지 않은 요청**(resolvedAt 없음)에만 붙는다. 답이 온 뒤
 * 본문을 바꾸면 답한 사람이 읽은 문장과 달라지고, 취소는 대화를 지우는 셈이 된다.
 * 핸들러를 안 넘긴 화면에서는 버튼을 아예 그리지 않는다 — 눌리는데 저장은 안 되는
 * '가짜 저장'을 만들지 않기 위해서다.
 */
/**
 * 블록 목록을 못 불러왔을 때 그 자리에 두는 줄 (§8 · arch-feedback-data-model §4-1-4).
 * 0건(«피드백 없음»)과 다른 상태라 따로 그린다. 다시 시도는 누를 때만 한다.
 * 모양은 정기 평가 앞 차수 리뷰의 실패 줄(EvalLeaderPriorRounds)과 같다.
 */
function BlocksLoadFailed({ message, L, onRetry }) {
  return (
    // [2026-12-09 시안 feedback-me.html?state=okr-error] 안내 한 줄 + 오른쪽 [다시 시도] — 시트 안 한 줄로 선다.
    <div className="evfb-failed-line" data-testid="fbm-blocks-failed" role="alert">
      <span>{message}</span>
      {onRetry && (
        <Button variant="ghost" size="sm" onClick={onRetry} data-testid="fbm-blocks-retry">
          {L.blocksRetry}
        </Button>
      )}
    </div>
  );
}

function RequestBubble({ item, L, onEdit, onDelete }) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(item.text || '');
  const [busy, setBusy] = useState(false);
  const maxLen = useFeedbackTextLimit();
  const editTooLong = useFeedbackTextTooLong(editText);

  const resolved = !!item.resolvedAt;
  // 매니저가 바뀌어 닫힌 요청 — 버블은 남고 안내 줄이 붙는다. 받을 사람이 없어 고치거나 지울 수 없다 (§5 · PW-2784).
  const closed = !!item.closedAt;
  const canEdit = !!onEdit && !resolved && !closed;
  const canDelete = !!onDelete && !resolved && !closed;

  const cancelEdit = () => {
    setEditing(false);
    setEditText(item.text || '');
  };

  // 실패 안내는 캔버스 토스트가 한다(§5). 여기서는 화면 상태만 맞춘다.
  const save = async () => {
    setBusy(true);
    try {
      await onEdit(item.id, editText.trim());
      setEditing(false);
    } catch (e) {
      if (e?.reason === 'alreadyAnswered' || e?.reason === 'closed') {
        // 상대가 이미 답했다 — 고친 글을 버리고 원문으로 되돌린다(받은 답은 앱이 다시 불러온다).
        setEditing(false);
        setEditText(item.text || '');
      }
      // 그 밖의 실패는 입력을 유지한다 — 작성 중 본문을 삼키지 않는다.
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await onDelete(item.id);
    } catch {
      // 버블을 그대로 둔다 — 지워진 것처럼 보이지 않게.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }} data-testid="fbm-request-bubble">
      <div style={{ maxWidth: '80%' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 12, color: C.sub, justifyContent: 'flex-end', marginBottom: 3 }}>
          <span>
            <span className="ev-flow-arrow" aria-hidden="true"><ArrowRightIcon size={12} /></span> {item.person?.name}
            {/* 받는 사람이 그 뒤 퇴사했다 (§10-7) */}
            {item.person?.inactive ? ` ${L.incomingInactive}` : ''}
            {' '}({item.recipientKind === 'peer' ? L.kindPeer : L.kindManager})
          </span>
          <span>{fmtDate(item.sentAt)}</span>
          {/* 닫힌 요청은 «대기중»이 아니다 — 상태는 아래 안내 줄이 말한다. */}
          {!closed && (
            <Chip tone={resolved ? 'success' : 'warning'}>
              {resolved ? L.requestAnswered : L.requestPending}
            </Chip>
          )}
        </div>

        {editing ? (
          <div style={{ background: C.surface, border: `1px solid ${C.blueBd}`, borderRadius: '10px 0 10px 10px', padding: 12 }}>
            <TextArea
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              maxLength={maxLen}
              data-testid="fbm-request-edit-input"
              className="evf-textarea" style={{ marginBottom: 10 }}
            />
            <CeoNoticeLine to={item.person?.id} testId="fbm-request-edit-ceo-notice" />
            <FeedbackLengthNote text={editText} label={L.textLimitNote} color={C.rose} testId="fbm-request-edit-limit" />
            <div style={{ display: 'flex', gap: 8, justifyContent: 'flex-end' }}>
              <Button
                type="button"
                onClick={cancelEdit}
                className="evf-btn evf-btn-secondary"
              >
                {L.requestEditCancel}
              </Button>
              <Button
                type="button"
                onClick={save}
                disabled={busy || editTooLong}
                data-testid="fbm-request-edit-save"
                className="evf-btn evf-btn-primary"
              >
                {L.requestEditSave}
              </Button>
            </div>
          </div>
        ) : item.text ? (
          // 본문이 있을 때만 본문과 「피드백 요청」 칩을 그린다 — 없으면 본문 칸째 숨긴다 (§5).
          <div data-testid="fbm-request-body" style={{ background: C.blueBg, border: `1px solid ${C.blueBd}`, borderRadius: '10px 0 10px 10px', padding: 10, fontSize: 13, color: C.text }}>
            {item.text}
            <div style={{ marginTop: 6 }}>
              <Chip tone="accent">{L.requestTagFull}</Chip>
            </div>
          </div>
        ) : null}
      </div>

      {closed && (
        <p className="evc-empty-sub" data-testid="fbm-request-closed-note" style={{ margin: 0 }}>
          {L.requestClosedNote}
        </p>
      )}

      {!editing && (canEdit || canDelete) && (
        <div style={{ display: 'flex', gap: 10 }}>
          {canEdit && (
            <button
              type="button"
              onClick={() => setEditing(true)}
              data-testid="fbm-request-edit"
              style={{ background: 'none', border: 'none', cursor: 'pointer', fontSize: 12, color: C.sub, padding: 0 }}
            >
              {L.requestEdit}
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              onClick={remove}
              disabled={busy}
              data-testid="fbm-request-delete"
              style={{ background: 'none', border: 'none', cursor: busy ? 'default' : 'pointer', fontSize: 12, color: C.rose, padding: 0, opacity: busy ? 0.6 : 1 }}
            >
              {L.requestDelete}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * 피드백 요청 작성 — 정책 §6(screen-feedback-member.policy.md).
 *
 * KR·이니셔티브 하나에 요청은 한 번이라(§3.3 · PW-2784) 보낸 요청이 있으면 창이 이 칸을 그리지 않는다.
 * 매니저가 둘(주 소속 쪽 · 겸직 쪽 조직장)이면 칩 둘 중 하나를 고르고, 기본은 그 KR 이 속한 조직 쪽 매니저다
 * (§6.2 PW-2784 «David 지시 11-16» — 같은 조직 매니저가 없으면 주 소속 쪽).
 */
function defaultRecipient(recipients, block) {
  const managers = recipients.filter((r) => r.kind === 'manager');
  return (
    (block.orgUnitId && managers.find((r) => r.orgUnitId === block.orgUnitId)) ||
    (block.okrOwnerId &&
      managers.find((r) => r.orgUnitId && (r.unitPrimaryMemberIds || []).includes(block.okrOwnerId))) ||
    managers.find((r) => !r.orgUnitId) ||
    managers[0] ||
    recipients[0] ||
    null
  );
}

function RequestCompose({ block, L, recipients, recipientsFailed = false, onRequest }) {
  const firstSelectable = defaultRecipient(recipients, block);

  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState(null);
  const [busy, setBusy] = useState(false);
  const maxLen = useFeedbackTextLimit();
  const tooLong = useFeedbackTextTooLong(text);

  const recipient = picked || firstSelectable;
  const noManager =
    recipients.length > 0 && !recipients.some((r) => r.kind === 'manager');

  // 취소 — 폼을 닫고 본문을 비우고 받는 사람을 기본(그 KR 조직 쪽 매니저)으로 되돌린다 (§6.4).
  const cancel = () => {
    setOpen(false);
    setText('');
    setPicked(null);
  };

  const send = async () => {
    if (!recipient) return;
    setBusy(true);
    try {
      await onRequest({
        linkedTargetType: block.type,
        linkedTargetId: block.id,
        recipientId: recipient.id,
        recipientKind: recipient.kind,
        text: text.trim(),
      });
      setOpen(false);
      setText('');
      setPicked(null);
    } finally {
      setBusy(false);
    }
  };

  const cancelButton = (
    <Button
      type="button"
      onClick={cancel}
      data-testid="fbm-request-cancel"
      className="evf-btn evf-btn-secondary"
    >
      {L.requestCancel}
    </Button>
  );

  // 대상이 없거나(§10-9) 후보를 못 불러왔으면(§8) 고를 칩도 보낼 곳도 없다 — 안내와 취소만.
  if (open && (recipientsFailed || recipients.length === 0)) {
    return (
      <div className="evfb-req-compose">
        <p data-testid="fbm-request-unavailable" style={{ margin: 0, fontSize: 12, color: recipientsFailed ? C.rose : C.sub, lineHeight: 1.6 }}>
          {recipientsFailed ? L.recipientsLoadFailed : L.requestNoTarget}
        </p>
        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
          {cancelButton}
          <Button type="button" disabled data-testid="fbm-request-send" className="evf-btn evf-btn-primary">
            {L.kindManager + L.requestSendSuffix}
          </Button>
        </div>
      </div>
    );
  }

  if (!open) {
    return (
      // 2026-12-09 사용자 지적 — 점선 테두리 상자 버튼은 쓰지 않는 모양이라 표준 버튼 한 개로 바꿨다
      <div className="evfb-req-open-row">
        <Button type="button" onClick={() => setOpen(true)} data-testid="fbm-request-open" className="evf-btn evf-btn-primary">
          {L.requestCompose}
        </Button>
      </div>
    );
  }

  return (
    <div className="evfb-req-compose">
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', maxHeight: 96, overflowY: 'auto' }}>
        {recipients.map((r) => {
          const on = recipient?.id === r.id;
          const col = r.kind === 'peer' ? C.teal : C.blue;
          const bg = r.kind === 'peer' ? C.tealBg : C.blueBg;
          const kindLabel = r.kind === 'peer' ? L.kindPeer : L.kindManager;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => setPicked(r)}
              data-testid={`fbm-recipient-${r.id}`}
              aria-pressed={on}
              style={{
                border: `1px solid ${on ? col : C.border}`,
                background: on ? bg : 'var(--text-white)',
                color: on ? col : C.sub,
                borderRadius: 16,
                padding: '4px 12px',
                fontSize: 'var(--font-size-text-xs)',
                fontWeight: 600,
                cursor: 'pointer',
              }}
            >
              {r.name} ({kindLabel})
            </button>
          );
        })}
      </div>
      {noManager && (
        <p data-testid="fbm-request-no-manager" style={{ margin: 0, fontSize: 12, color: C.sub, lineHeight: 1.6 }}>
          {L.requestNoManager}
        </p>
      )}
      <TextArea
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={L.requestTextPlaceholder}
        maxLength={maxLen}
        data-testid="fbm-request-text"
        className="evf-textarea"
      />
      <CeoNoticeLine to={recipient?.id} testId="fbm-request-ceo-notice" />
      <FeedbackLengthNote text={text} label={L.textLimitNote} color={C.rose} testId="fbm-request-limit" />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        {cancelButton}
        <Button
          type="button"
          disabled={!recipient || busy || tooLong}
          onClick={send}
          data-testid="fbm-request-send"
          className="evf-btn evf-btn-primary"
        >
          {(recipient?.kind === 'peer' ? L.kindPeer : L.kindManager) + L.requestSendSuffix}
        </Button>
      </div>
    </div>
  );
}

/**
 * 동료로서 받은 피드백 요청 — 정책 §2.6(screen-feedback-member.policy.md, PW-1218).
 * [2026-12-09 시안 feedback-me.html] 요약 띠 바로 아래 첫 패널. 머리 「받은 피드백 요청 N건」, 요청마다
 * 사람(이름 · 직무 · 날짜) + 연결 대상 꼬리표 + 요청 글, 오른쪽에 [피드백 작성] — 주 버튼은 맨 위 한 줄만,
 * 나머지는 3차 버튼(§13-27). 쓰기 칸은 요청 글 아래에 인라인으로 편다.
 *
 * 요청한 사람의 KR 은 **제목만** 보인다(그 사람의 스레드·진행률은 열지 않는다). 0건이면 칸 자체를 그리지
 * 않는다. 보내기에 실패하면 입력한 글을 그대로 둔다(알림은 캔버스가 띄운다).
 */
function IncomingRequestSection({ requests, L, isPastPeriod, onSend }) {
  const [openId, setOpenId] = useState(null);
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const maxLen = useFeedbackTextLimit();
  const tooLong = useFeedbackTextTooLong(text);
  if (!requests.length) return null;
  // PW-2684 — 앞 3건만 펼치고 나머지는 «나머지 N건 더 보기». 쓰던 칸이 접힌 줄에 있으면 접지 않는다.
  const openIdx = requests.findIndex((r) => r.id === openId);
  const visibleCount = showAll || openIdx >= INCOMING_VISIBLE ? requests.length : INCOMING_VISIBLE;
  const visible = requests.slice(0, visibleCount);
  const restCount = requests.length - visible.length;
  // 쓰던 칸이 앞 3건 밖에 있으면 접을 수 없으니 «접기»도 두지 않는다.
  const canFold = showAll && requests.length > INCOMING_VISIBLE && openIdx < INCOMING_VISIBLE;

  const submit = async (req) => {
    const body = text.trim();
    if (!body || busy) return;
    setBusy(true);
    try {
      await onSend(req, body);
      setOpenId(null);
      setText('');
    } catch {
      // 실패 알림은 캔버스가 띄운다. 쓴 글은 남긴다.
    } finally {
      setBusy(false);
    }
  };

  return (
    <section data-testid="fbm-incoming" className="evfb-panel">
      <div className="evfb-panel-head">
        <h2 className="evfb-panel-title">{L.incomingTitle}</h2>
        <span className="evfb-status is-brand" style={{ fontSize: 'var(--font-size-text-sm)' }}>
          {requests.length}{L.countSuffix}
        </span>
      </div>
      {visible.map((req, i) => (
        <article key={req.id} data-testid={`fbm-incoming-${req.id}`} className="evfb-req">
          <div className="evfb-req-main">
            <div className="evfb-req-who">
              <span className="evfb-person">
                <Avatar name={req.person?.name} text={initialOf(req.person?.name)} photo={req.person?.avatar} size={24} className="evfb-avatar" style={{ fontSize: 'var(--font-size-text-xs)' }} />
                <span className="evfb-person-text">
                  <span className="evfb-person-name">
                    {req.person?.name}{req.person?.inactive ? ` ${L.incomingInactive}` : ''}
                  </span>
                  <span className="evfb-person-role">
                    {req.person?.role ? `${req.person.role} · ` : ''}{fmtFullDate(req.sentAt)}
                  </span>
                </span>
              </span>
              {/* 연결 대상 꼬리표 — 딱지 모양은 공용 Chip(status-badge.css) 한 곳에서 (check:status-badges · PW-840) */}
              {req.linkedTargetTitle && <Chip tone="neutral" title={req.linkedTargetTitle}>{req.linkedTargetTitle}</Chip>}
            </div>
            {req.text && <p className="evfb-req-text">{req.text}</p>}
            {isPastPeriod && <p className="evfb-req-past">{L.incomingPastReadonly}</p>}
            {!isPastPeriod && openId === req.id && (
              <div className="evfb-req-form">
                <TextArea
                  rows={4}
                  value={text}
                  onChange={(e) => setText(e.target.value)}
                  placeholder={L.incomingPlaceholder}
                  maxLength={maxLen}
                  data-testid={`fbm-incoming-text-${req.id}`}
                  className="evf-textarea evf-incoming-textarea"
                />
                <CeoNoticeLine to={req.person?.id} testId={`fbm-incoming-ceo-notice-${req.id}`} />
                <FeedbackLengthNote text={text} label={L.textLimitNote} color={C.rose} testId={`fbm-incoming-limit-${req.id}`} />
                <div className="evfb-req-actions">
                  <Button
                    variant="primary"
                    type="button"
                    disabled={!text.trim() || busy || tooLong}
                    onClick={() => submit(req)}
                    data-testid={`fbm-incoming-send-${req.id}`}
                  >
                    {L.incomingSend}
                  </Button>
                  <Button
                    variant="ghost"
                    type="button"
                    onClick={() => { setOpenId(null); setText(''); }}
                    data-testid={`fbm-incoming-cancel-${req.id}`}
                  >
                    {L.incomingCancel}
                  </Button>
                </div>
              </div>
            )}
          </div>
          {!isPastPeriod && openId !== req.id && (
            <Button
              variant={i === 0 ? 'primary' : 'ghost'}
              type="button"
              onClick={() => { setOpenId(req.id); setText(''); }}
              data-testid={`fbm-incoming-write-${req.id}`}
            >
              {L.incomingWrite}
            </Button>
          )}
        </article>
      ))}
      {restCount > 0 && (
        <LoadMoreButton
          className="evf-incoming-more"
          label={fill(L.incomingMore, { count: restCount })}
          onClick={() => setShowAll(true)}
        />
      )}
      {canFold && (
        <LoadMoreButton
          className="evf-incoming-more"
          label={L.foldLess}
          onClick={() => setShowAll(false)}
        />
      )}
    </section>
  );
}
function PeriodSelector({ periodKey, options, isPastPeriod, onChange, L }) {
  if (!options || options.length === 0) return null;
  // 공용 고르기 칸 + 이름표 (PW-1890). 지난 기간이면 이름표만 회색이고, 칸 안 글에 「(과거 기간)」이 붙는다.
  return (
    <span className="evf-period">
      <span className={`evf-period-label${isPastPeriod ? ' is-past' : ''}`}>{L.periodLabel}</span>
      <Select
        value={periodKey}
        onChange={(e) => onChange(e.target.value)}
        aria-label={L.periodLabel}
        data-testid="fbm-period"
      >
        {options.map((o) => (
          <option key={o.key} value={o.key}>
            {o.label}
            {o.isCurrent ? '' : L.pastPeriodMark}
          </option>
        ))}
      </Select>
    </span>
  );
}

/**
 * 말풍선 위 연결 대상 배지 문구(§4.1 「KR1 · 서비스 가동률 99.5% 달성」).
 * 내 목록의 KR·이니셔티브면 카드와 같은 이름, 목록 밖이면 서버가 준 KR 제목, 그것도 없으면 종류만.
 */
function linkedLabel(item, krBlocks, initBlocks, L) {
  if (!item.linkedTargetType || !item.linkedTargetId) return null;
  const key = `${item.linkedTargetType}:${item.linkedTargetId}`;
  const kr = krBlocks.find((b) => b.key === key);
  if (kr) return `${kr.badge} · ${kr.title}`;
  const init = initBlocks.find((b) => b.key === key);
  if (init) return `# ${init.title}`;
  const kind = item.linkedTargetType === 'kr' ? L.linkedKrFallback : L.linkedInitFallback;
  return item.linkedTargetTitle ? `${kind} · ${item.linkedTargetTitle}` : kind;
}

// ── 그룹핑: items → KR/Init/기타 블록 ──
function groupBlocks(items, krs, initiatives) {
  const byKey = new Map();
  for (const it of items) {
    const key =
      it.linkedTargetType && it.linkedTargetId
        ? `${it.linkedTargetType}:${it.linkedTargetId}`
        : 'etc';
    if (!byKey.has(key)) byKey.set(key, []);
    byKey.get(key).push(it);
  }
  const krBlocks = krs.map((kr, i) => ({
    type: 'kr',
    id: kr.id,
    key: `kr:${kr.id}`,
    badge: kr.badge || `KR${i + 1}`,
    title: kr.title,
    progress: kr.progress ?? 0,
    // 그 KR 이 속한 조직 — 매니저가 둘인 사람의 요청 창 기본 매니저를 고른다 (§6.2 · PW-2784)
    orgUnitId: kr.orgUnitId ?? null,
    // 단위가 안 적힌 옛 팀 OKR 이면 그 소유자 — 소유자의 주 소속 조직의 KR 이다 (PW-598)
    okrOwnerId: kr.okrOwnerId ?? null,
    items: byKey.get(`kr:${kr.id}`) || [],
  }));
  const initBlocks = initiatives.map((it) => ({
    type: 'init',
    id: it.id,
    key: `init:${it.id}`,
    title: it.title,
    orgUnitId: it.orgUnitId ?? null,
    okrOwnerId: it.okrOwnerId ?? null,
    items: byKey.get(`init:${it.id}`) || [],
  }));
  // 「기타」 — 연결 대상이 없거나, 연결된 KR·이니셔티브가 내 목록에 없는 것 전부(§10-3).
  // 목록에 없는 대상의 피드백을 버리면 받은 피드백이 화면 어디에도 안 보인다.
  const shown = new Set([...krBlocks, ...initBlocks].map((b) => b.key));
  const etcItems = [];
  for (const [key, list] of byKey) {
    if (!shown.has(key)) etcItems.push(...list);
  }
  const etc = etcItems.length
    ? { type: 'etc', id: 'etc', key: 'etc', title: '', items: etcItems }
    : null;
  return { krBlocks, initBlocks, etc };
}

export default function EvalFeedbackCanvas({
  periodKey = '',
  periodOptions = [],
  isPastPeriod = false,
  onChangePeriod,
  krs = [],
  initiatives = [],
  items = [],
  recipients = [],
  // 받는 사람 후보를 못 불러왔다 — 요청 폼이 고를 수 없게 열린다 (§8).
  recipientsFailed = false,
  // 「내 OKR」 패널의 Objective 그룹 — [{ id, unitLabel, title, progress, krIds }] (§2).
  // 비어 있으면 패널을 그리지 않는다.
  okrGroups = [],
  // 「내 OKR」 띠 칸을 펼친 채로 연다(데모 · 시안 okr-open). 안 주면 접혀 있다 — 그 뒤엔 사용자가 연다.
  okrPanelOpen = false,
  meName = '',
  meAvatar = null,
  meRole = '',
  labels: providedLabels,
  onReply,
  onRequest,
  onEditRequest,
  onDeleteRequest,
  // 스레드 대화 요약(FB3). `onSummarize(block)` 이 { summaryText } 를 돌려주면 요약을 띄우고,
  // null 이면 앱이 다른 안내를 띄운 것으로 보고 조용히 둔다. 없으면 버튼을 그리지 않는다.
  onSummarize,
  openTarget = null,
  onOpenTargetHandled,
  // 동료로서 받은 요청(PW-1218). `onSendIncoming(request, text)` 가 Promise 를 돌려준다.
  incomingRequests = [],
  onSendIncoming,
  // 첫 로딩 중이면 본문 자리에 스켈레톤만 그린다(screen-feedback-member §7 「전체 로딩」).
  loading = false,
  // 블록 목록의 출처(내 OKR 정보)를 못 읽었다 (§8 · pivit-work PW-2482) — 'okr' 이면 KR·이니셔티브 블록
  // 자리 전체, 'initiatives' 면 이니셔티브 자리에 «다시 시도» 줄을 그린다. «피드백 없음»으로 그리지 않는다.
  blocksFailed = null,
  onRetryBlocks,
  // 피드백 본문 최대 길이(PW-1799) — 입력칸 넷이 같이 쓴다. 안 넘기면 제한 없음.
  textMaxLength,
  // [pivit-work PW-3583] 쓰는 칸 아래 «회사 대표는 이 피드백의 내용을 볼 수 있습니다.» — `(받는 사람 id) => 글 | null`. 안 주면 줄이 없다.
  ceoNoticeFor = null,
}) {
  const L = useMemo(() => mergeLabels(DEFAULT_LABELS, providedLabels), [providedLabels]);
  const [openBlock, setOpenBlock] = useState(null);
  // 딥링크로 열린 모달을 사용자가 닫았는가 — 닫은 뒤 목록이 갱신돼도 되살아나지 않게.
  const [linkDismissed, setLinkDismissed] = useState(false);
  const [toast, setToast] = useState(null);
  const timer = useRef(null);
  const showToast = useCallback((msg, type = 'success') => {
    setToast({ msg, type });
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToast(null), 3000);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  const { krBlocks, initBlocks, etc } = useMemo(
    () => groupBlocks(items, krs, initiatives),
    [items, krs, initiatives],
  );
  const unread = items.filter(
    (i) => i.itemType === 'feedback' && !i.isRead,
  ).length;

  // 딥링크 진입(OKR 「전체 보기」 → `/feedback?kr=…`). `openTarget` 이 가리키는
  // 블록을 열고, 결과를 소비 측에 알린다(URL 파라미터 정리·«찾을 수 없음» 안내는
  // 소비 측 소관 — 이 캔버스는 라우터를 모른다).
  //
  // ⚠️ 비교는 **문자열 일치**다. id 는 불투명 문자열이라(데모 `kr1`, 실제 UUID)
  // 숫자로 캐스팅하면 UUID 환경에서 전량 불일치한다.
  // 딥링크로 열 블록은 **파생값**이다 — state 로 복사하지 않는다. 복사하면 열기가
  // 이펙트 안의 setState 가 되어 렌더가 한 번 더 돌고, 목록이 갱신될 때마다 사용자가
  // 닫은 모달이 되살아난다.
  //
  // ⚠️ 비교는 **문자열 일치**다. id 는 불투명 문자열이라(데모 `kr1`, 실제 UUID)
  // 숫자로 캐스팅하면 UUID 환경에서 전량 불일치한다.
  const linkedBlock = useMemo(() => {
    if (linkDismissed || !openTarget?.type || !openTarget?.id) return null;
    const key = `${openTarget.type}:${openTarget.id}`;
    const own = [...krBlocks, ...initBlocks].find((b) => b.key === key);
    if (own) return own;
    // 내 목록 밖의 KR(예: 팀 KR)에 연결된 피드백은 「기타」 칸에 모인다 — 알림은 그 KR 로
    // 링크하므로, 「기타」 안에 그 KR 의 피드백이 있으면 「기타」를 연다.
    const inEtc = etc?.items.some(
      (i) => `${i.linkedTargetType}:${i.linkedTargetId}` === key,
    );
    return inEtc ? etc : null;
  }, [openTarget, krBlocks, initBlocks, etc, linkDismissed]);

  // 도착 결과를 소비 측에 **한 번만** 알린다 — URL 파라미터 정리와 «찾을 수 없음»
  // 안내는 소비 측 소관이다(이 캔버스는 라우터를 모른다).
  //
  // 🔴 소비 측은 목록·KR 로딩이 끝난 뒤에 `openTarget` 을 넘겨야 한다. 로딩 중에
  // 넘기면 아직 블록이 없어 «찾을 수 없음» 으로 잘못 판정된다.
  const notified = useRef(null);
  useEffect(() => {
    if (!openTarget?.type || !openTarget?.id) return;
    const key = `${openTarget.type}:${openTarget.id}`;
    if (notified.current === key) return;
    notified.current = key;
    onOpenTargetHandled?.(Boolean(linkedBlock));
  }, [openTarget, linkedBlock, onOpenTargetHandled]);

  // 딥링크로 연 블록의 카드로 목록도 스크롤한다(§1.8.2 ④) — 모달을 닫으면 그 카드 앞이다.
  const cardRefs = useRef(new Map());
  const scrolledKey = useRef(null);
  useEffect(() => {
    if (!linkedBlock || scrolledKey.current === linkedBlock.key) return;
    scrolledKey.current = linkedBlock.key;
    cardRefs.current.get(linkedBlock.key)?.scrollIntoView?.({ block: 'center' });
  }, [linkedBlock]);
  const refFor = (key) => (el) => {
    if (el) cardRefs.current.set(key, el);
    else cardRefs.current.delete(key);
  };
  // 「기타」 카드는 map 밖에서 그려진다 — 렌더 중에 refFor 를 부르지 않도록 고정 콜백을 둔다.
  const etcCardRef = useCallback((el) => {
    if (el) cardRefs.current.set('etc', el);
    else cardRefs.current.delete('etc');
  }, []);
  const linkedLabelOf = useCallback(
    (item) => linkedLabel(item, krBlocks, initBlocks, L),
    [krBlocks, initBlocks, L],
  );

  // 모달이 열려 있으면 최신 items 로 블록을 다시 찾아 반영(답변/요청 후 재조회 대비).
  const liveBlock = useMemo(() => {
    const active = openBlock || linkedBlock;
    if (!active) return null;
    const all = [...krBlocks, ...initBlocks, ...(etc ? [etc] : [])];
    return all.find((b) => b.key === active.key) || active;
  }, [openBlock, linkedBlock, krBlocks, initBlocks, etc]);

  const handleReply = async (itemId, text) => {
    try {
      await onReply?.(itemId, text);
      showToast(L.toastSent);
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 토스트를 겹쳐 띄우지 않는다(PW-2907).
      if (!isNotifiedFailure(e)) showToast(appFailureText(e, L.toastError), 'error');
      throw e;
    }
  };
  const handleRequest = async (payload) => {
    try {
      await onRequest?.(payload);
      showToast(L.toastSent);
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 토스트를 겹쳐 띄우지 않는다(PW-2907).
      // 앱이 `reason: 'alreadySent'` 로 거절하면 «이미 요청함» 안내 — 앱이 대화를 다시 불러와 칸이 사라진다(PW-2784).
      if (!isNotifiedFailure(e)) showToast(e?.reason === 'alreadySent' ? L.requestAlreadySent : appFailureText(e, L.toastError), 'error');
      throw e;
    }
  };
  const handleSendIncoming = async (req, text) => {
    try {
      await onSendIncoming?.(req, text);
      showToast(L.toastSent);
    } catch (e) {
      if (!isNotifiedFailure(e)) showToast(appFailureText(e, L.toastError), 'error');
      throw e;
    }
  };
  // 수정·취소는 핸들러가 넘어온 화면에서만 노출한다(undefined 면 버블이 버튼을 숨김).
  // 실패는 토스트로 알리고 다시 던진다 — 버블이 수정 칸·버블을 그대로 둘지 정한다(§5).
  // 앱이 `reason: 'alreadyAnswered'` 로 거절하면 «상대가 이미 답함» 안내를 띄운다.
  // 앱이 이미 알린 실패(이용 정지 등)는 띄우지 않는다(PW-2907).
  // 고치거나 지우려는 사이 매니저가 바뀌어 닫히면 `reason: 'closed'` — 닫힌 요청 안내(PW-2784).
  const failToast = (e, fallback) => {
    if (isNotifiedFailure(e)) return;
    showToast(
      e?.reason === 'alreadyAnswered'
        ? L.requestAlreadyAnswered
        : e?.reason === 'closed'
          ? L.requestClosedError
          : appFailureText(e, fallback),
      'error',
    );
  };
  const handleEditRequest = onEditRequest
    ? async (itemId, text) => {
        try {
          await onEditRequest(itemId, text);
        } catch (e) {
          failToast(e, L.requestEditError);
          throw e;
        }
        showToast(L.toastRequestEdited);
      }
    : undefined;
  const handleDeleteRequest = onDeleteRequest
    ? async (itemId) => {
        try {
          await onDeleteRequest(itemId);
        } catch (e) {
          failToast(e, L.requestDeleteError);
          throw e;
        }
        showToast(L.toastRequestDeleted);
      }
    : undefined;

  // 「내 OKR」 띠 칸 — 처음엔 접혀 있다. 데모·딥링크가 펼친 채로 열 수 있게 `okrPanelOpen` 을 받는다.
  const [okrOpen, setOkrOpen] = useState(!!okrPanelOpen);
  const showOkr = okrGroups.length > 0 && krBlocks.length > 0;
  const covered = krBlocks.filter((b) => b.items.length > 0).length;
  const showLists = !blocksFailed && (krBlocks.length > 0 || initBlocks.length > 0);

  return (
    <CeoNoticeContext.Provider value={ceoNoticeFor}>
    <FeedbackTextLimitContext.Provider value={textMaxLength}>
    <div className="evc-root evfb-root" style={{ fontFamily: FONT }} data-testid="fbm-root">
      {/* PW-983 — 공용 Toast 로 그린다(<body> 바로 아래). `.evc-root` 가 position: fixed 라 그 안에
          그리면 z-index 가 앱 위쪽 바를 넘지 못해 알림이 바 밑에 깔려 보이지 않았다(PW-978 과 같은 원인). */}
      <Toast
        message={toast?.msg}
        tone={toast?.type === 'success' ? 'success' : 'error'}
        data-testid="fbm-toast"
      />

      {/* [2026-12-09 시안 feedback-me.html] 제목·내 이름 줄은 셸 머리(「수시 피드백」 · 이름 · 조직)가 맡는다.
          기간 고르기는 셸 머리 오른쪽 끝(.evfb-headtools — 셸 안에서는 그 자리로 뜬다). 지난 기간이면 옆에 «과거 기록». */}
      <EvalShellHeadTools>
        <PeriodSelector
          periodKey={periodKey}
          options={periodOptions}
          isPastPeriod={isPastPeriod}
          onChange={(k) => { setOpenBlock(null); onChangePeriod?.(k); }}
          L={L}
        />
        {isPastPeriod && periodOptions.length > 0 && (
          <span className="evfb-status is-warning" style={{ fontSize: 'var(--font-size-text-sm)' }}>{L.pastTag}</span>
        )}
      </EvalShellHeadTools>

      {/* 띠·받은 요청·목록·안내를 흰 판 하나에 선으로 가른다 (원본 .workspace--rows) */}
      <div className="evfb-sheet">
        {isPastPeriod && (
          <div data-testid="fbm-past-banner" className="evfb-notice is-warning">
            <ClockIcon size={20} /> <span>{L.pastBanner}</span>
          </div>
        )}

        {loading ? (
          <div className="evfb-skel">
            <SkeletonList count={3} height={92} data-testid="fbm-loading" />
          </div>
        ) : (
        <>
        {/* 요약 띠 — 읽지 않은 피드백 · 내 OKR(누르면 아래에 세 열 목록) (원본 .stat-strip) */}
        {(unread > 0 || showOkr) && (
          <div className="evfb-strip">
            {unread > 0 && (
              <div className="evfb-strip-item" data-testid="fbm-unread">
                <span className="evfb-strip-label">{L.unreadSuffix}</span>
                <strong className="evfb-strip-value">{unread}</strong>
              </div>
            )}
            {/* OKR 을 못 불러왔으면 요약·펼침도 감춘다 — 셀 것이 없다 (시안 feedback-me.html?state=okr-error) */}
            {showOkr && blocksFailed !== 'okr' && (
              <div className="evfb-strip-item" data-testid="fbm-okr-panel">
                <button
                  type="button"
                  className="evfb-strip-toggle"
                  onClick={() => setOkrOpen((v) => !v)}
                  aria-expanded={okrOpen}
                  data-testid="fbm-okr-panel-toggle"
                >
                  <span className="evfb-strip-label">{L.okrPanelTitle}</span>
                  <span className="evfb-strip-value">
                    {fill(L.okrPanelCounts, { objectives: okrGroups.length, krs: krBlocks.length })}
                    {' · '}
                    <span data-testid="fbm-okr-coverage">{fill(L.okrPanelCoverage, { covered, total: krBlocks.length })}</span>
                  </span>
                  {okrOpen ? <ChevronUpIcon size={16} /> : <ChevronDownIcon size={16} />}
                </button>
              </div>
            )}
          </div>
        )}
        {showOkr && okrOpen && (
          <FeedbackOkrLists groups={okrGroups} krBlocks={krBlocks} initBlocks={initBlocks} L={L} testIdPrefix="fbm" />
        )}

        {onSendIncoming && (
          <IncomingRequestSection
            requests={incomingRequests}
            L={L}
            isPastPeriod={isPastPeriod}
            onSend={handleSendIncoming}
          />
        )}

        {blocksFailed === 'okr' ? (
          <BlocksLoadFailed message={L.blocksLoadFailed} L={L} onRetry={onRetryBlocks} />
        ) : (showLists || blocksFailed === 'initiatives') ? (
          // 스레드 목록 두 열 — KEY RESULTS | INITIATIVES (원본 .lists · .article). 카드·막대·딱지 없이.
          <div className="evfb-lists">
            {krBlocks.length > 0 && (
              <div data-testid="fbm-kr-list">
                <h2 className="evfb-lists-title">{L.sectionKr}</h2>
                <div className="evfb-rows">
                  {krBlocks.map((b) => (
                    <BlockCard key={b.key} block={b} L={L} meName={meName} onOpen={setOpenBlock} cardRef={refFor(b.key)} />
                  ))}
                </div>
              </div>
            )}
            {blocksFailed === 'initiatives' ? (
              <div>
                <h2 className="evfb-lists-title">{L.sectionInit}</h2>
                <BlocksLoadFailed message={L.initiativesLoadFailed} L={L} onRetry={onRetryBlocks} />
              </div>
            ) : initBlocks.length > 0 && (
              <div data-testid="fbm-init-list">
                <h2 className="evfb-lists-title">{L.sectionInit}</h2>
                <div className="evfb-rows">
                  {initBlocks.map((b) => (
                    <BlockCard key={b.key} block={b} L={L} meName={meName} onOpen={setOpenBlock} cardRef={refFor(b.key)} />
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : !etc && (
          // PW-2684 — 빈 상태는 회색 네모 그림 + 진한 제목(내 평가 홈 빈 상태와 같은 모양).
          // Figma PDS 17982:83125 «평가 - 없음» — 옅은 판 · 종이 그림 · 옅은 한 줄(2026-12-09)
          <EvalPageEmpty fill data-testid="fbm-empty" title={L.emptyBlockInit} />
        )}
        {/* «기타»는 OKR 정보와 무관하게 받은 대화에서 그린다(§10-3) — OKR 을 못 읽어도 받은 피드백을 열 곳이 남는다. */}
        {etc && (
          <div className="evfb-lists">
            <div>
              <h2 className="evfb-lists-title">{L.sectionEtc}</h2>
              <div className="evfb-rows">
                <BlockCard block={etc} L={L} meName={meName} onOpen={setOpenBlock} cardRef={etcCardRef} />
              </div>
            </div>
          </div>
        )}
        </>
        )}

        {/* 진입점 안내 — 목록 아래 작은 글 한 줄(§13-7). «**…**» 는 굵게. */}
        <p className="evfb-intro" data-testid="fbm-info-banner">{boldParts(L.infoBanner)}</p>
      </div>

      {liveBlock && (
        <ThreadModal
          block={liveBlock}
          L={L}
          isPastPeriod={isPastPeriod}
          recipients={recipients}
          recipientsFailed={recipientsFailed}
          linkedLabelOf={linkedLabelOf}
          onReply={handleReply}
          onRequest={handleRequest}
          onEditRequest={handleEditRequest}
          onDeleteRequest={handleDeleteRequest}
          onSummarize={onSummarize}
          onClose={() => { setOpenBlock(null); setLinkDismissed(true); }}
        />
      )}
    </div>
    </FeedbackTextLimitContext.Provider>
    </CeoNoticeContext.Provider>
  );
}
