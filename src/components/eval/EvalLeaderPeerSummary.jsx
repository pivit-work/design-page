import { useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import Button from '../shared/Button.jsx';
import MemberAiButton from '../oneonone/MemberAiButton.jsx';
import Avatar from '../shared/Avatar.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Stack from '../shared/Stack.jsx';
import { answerScoreText, checkedAnswerText } from './evalTemplateItemModel.js';

/**
 * EvalLeaderPeerSummary — 하향 리뷰 근거 칸의 «동료 피드백 요약» (PW-1613 · 리더 정책 §5.1.1).
 *
 * 위: 업적·역량 묶음별 AI 요약과 묶음마다 원본 수. **버튼을 눌러야 만든다**(기획 절대 규칙 5 —
 * 화면을 열었다고 AI 를 부르지 않는다). 아래: 동료마다 «원본 보기» 버튼, 누르면 그 동료가 낸 원문 창.
 *
 * 작성자 이름은 서버가 정한다 — 질문의 «작성자 표기»가 실명인 동료만 `named` 로 이름·직무가 오고,
 * 나머지는 `label`(«동료 1»·«동료 (익명) 1» 같은)만 온다. 화면이 이름을 감추는 것이 아니라 애초에 안 온다.
 *
 * PW-2580 — 버튼은 «사람»이 아니라 «그 답을 쓴 항목의 작성자 표기»로 묶인다. 한 동료가 실명·익명 항목에
 * 함께 답했으면 버튼이 둘이고 둘을 잇는 표시가 없다(리더 정책 §5.1.1). 실명 버튼은 사람 원 + 이름 + 직무.
 * «원본 보기»는 원문을 공개하는 항목의 답이 있을 때만 붙는다 — «AI 요약으로만 공개» 답뿐인 실명 작성자는
 * 누를 것 없이 이름만 보인다. 제목 옆 «N명 작성»은 버튼 수가 아니라 답을 낸 사람 수(`writerCount`).
 *
 * 요약 상태(`summary.status`):
 *   'none'    아직 안 만들었다 — 안내 + [요약 만들기]
 *   'loading' 만드는 중
 *   'ready'   `chunks: [{ chunk: 'work_achievement'|'competency', text, sourceCount }]`, `generatedAt`
 *   'failed'  못 만들었다(또는 저장된 요약을 못 읽었다) — `summary.message`(없으면 기본 문구) + [다시 시도].
 *             원본 보기는 그대로 된다. [다시 시도]가 무엇을 다시 하는지는 호출부가 정한다.
 *             `summary.previous`({ chunks })가 있으면 전에 만든 요약을 그 위에 그대로 둔다(새로고침 실패)
 *   'blocked' AI 를 쓸 수 없다(체험 횟수 소진 등) — `summary.message` 를 보이고, `summary.notice`(노드)가
 *             있으면 그 아래에 그린다(결제 안내)
 *
 * @param {{ reviewers: object[], writerCount?: number, hiddenBelowMin?: number, canSummarize?: boolean, summary?: object }|null} peer
 *   reviewers: [{ key, label, named, role, submittedAt, answers: [{ id, itemCategory, growthType, itemLabel, score, textAnswer }] }]
 *   writerCount: 답을 낸 사람 수. 없으면 `reviewers` 수
 *   hiddenBelowMin: 응답 인원이 공개 기준 미만이라 뺀 질문 수
 *   canSummarize: 요약에 넣을 답이 있는가(«AI 요약으로만 공개» 질문만 있는 경우 원본 버튼 없이도 참)
 *   translate: `{ action, notice }` — 요약의 [번역] (pivit-work PW-4033 · spec-eval-cycle §5.3.2). `action` 은 제목 줄
 *     아래 · 요약 바로 위(근거 칸이 좁아 제목 옆에 두면 제목이 꺾인다), `notice` 는 그 아래. 번역문은 호출부가 `summary.chunks[].text` 를 바꿔 넘긴다. 주지 않으면 종전 그대로
 * @param {() => void} [onGenerate]
 * @param {(answer) => string} labelOf 답 → 항목 이름(캔버스의 근거 라벨)
 * @param {object} L 문구(`{count}`·`{at}` 자리를 채운다)
 */

const fill = (tpl, vars) =>
  String(tpl || '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] != null ? String(vars[k]) : ''));

const pad = (n) => String(n).padStart(2, '0');
const mmddhhmm = (iso) => {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

const CHUNK_LABEL_KEY = {
  work_achievement: 'peerChunkWork',
  competency: 'peerChunkCompetency',
};

function Chunks({ chunks, L }) {
  return (chunks || []).map((c) => (
    <div className="evl-evi-item" key={c.chunk} data-testid={`evl-peer-chunk-${c.chunk}`}>
      <span className="evc-field-label">
        {L[CHUNK_LABEL_KEY[c.chunk]] ?? c.chunk}
        {` · ${fill(L.peerChunkSources, { count: c.sourceCount ?? 0 })}`}
      </span>
      <p className="evl-evi-text">{c.text || L.peerChunkEmpty}</p>
    </div>
  ));
}

function SummaryBody({ summary, onGenerate, L }) {
  const status = summary?.status ?? 'none';
  if (status === 'loading') return <Skeleton height={92} data-testid="evl-peer-summary-loading" />;
  if (status === 'blocked') {
    // `summary.notice` — 호출부가 넣는 결제 안내 같은 것. 이 칸 안에 그려야 화면을 덮는 평가 본문
    // 밑에 깔리지 않는다(페이지 머리에 따로 띄우면 왼쪽 메뉴·본문 뒤로 숨는다).
    return (
      <div data-testid="evl-peer-summary-blocked">
        <p className="evc-empty-sub">{summary.message}</p>
        {summary.notice ?? null}
      </div>
    );
  }
  // PW-2685 — 시안 manager_leader-review: AI 로 만드는 요약이라 디자이너 1on1 «AI 생성» 버튼(MemberAiButton) 그대로.
  const generate = onGenerate && (
    <div className="evlr-peer-generate">
      <MemberAiButton
        label={status === 'ready' ? L.peerSummaryRefresh : status === 'failed' ? L.peerSummaryRetry : L.peerSummaryGenerate}
        onClick={onGenerate}
        testId="evl-peer-summary-generate"
      />
    </div>
  );
  if (status === 'ready') {
    return (
      <div data-testid="evl-peer-summary-ready">
        <Chunks chunks={summary.chunks} L={L} />
        <p className="evc-empty-sub" data-testid="evl-peer-summary-at">
          {fill(L.peerSummaryGeneratedAt, { at: mmddhhmm(summary.generatedAt) })}
        </p>
        {generate}
      </div>
    );
  }
  return (
    <div data-testid={status === 'failed' ? 'evl-peer-summary-failed' : 'evl-peer-summary-none'}>
      {/* 새로고침이 실패해도 전에 만든 요약은 그대로 둔다 */}
      {status === 'failed' && summary?.previous ? <Chunks chunks={summary.previous.chunks} L={L} /> : null}
      <p className="evc-empty-sub">
        {status === 'failed' ? summary?.message || L.peerSummaryFailed : L.peerSummaryNone}
      </p>
      {generate}
    </div>
  );
}

/**
 * onOpenOriginal(reviewer) — 선택. 주면 «원본 보기»가 이 부품의 원문 창 대신 호출부를 부른다
 * (2026-12-09 시안 하향 리뷰는 원문 창 `EvalLeaderPeerOriginalModal` 을 캔버스가 띄운다). 안 주면 종전 그대로.
 */
export default function EvalLeaderPeerSummary({ peer, onGenerate, labelOf, L, onOpenOriginal }) {
  const [open, setOpen] = useState(null);
  if (!peer) return null;
  const reviewers = peer.reviewers || [];
  const withOriginal = reviewers.filter((r) => (r.answers || []).length > 0);
  // 실명 작성자는 원문이 없어도(«AI 요약으로만 공개» 답뿐) 이름을 보인다. 익명·관계만은 누를 것이 없으면 뺀다.
  const shown = reviewers.filter((r) => r.named || (r.answers || []).length > 0);
  const writerCount = peer.writerCount ?? reviewers.length;
  const hidden = peer.hiddenBelowMin ?? 0;
  const canSummarize = peer.canSummarize ?? withOriginal.length > 0;

  const title = (
    <h3 className="evc-card-name">
      {L.peerEvidenceTitle}
      {writerCount > 0 ? (
        <span className="evl-sig-sub" data-testid="evl-peer-count">
          {' '}
          {fill(L.peerReviewerCount, { count: writerCount })}
        </span>
      ) : null}
    </h3>
  );
  // pivit-work PW-4033 — `peer.translate.action`([번역])은 제목 줄 오른쪽 끝(spec-eval-cycle §5.3.2 «각 AI 글 블록의 머리
  // 제목 줄 오른쪽»). 근거 칸이 좁아(244~284) 제목과 한 줄에 못 서면 머리 안에서 다음 줄 오른쪽 끝으로 내려간다(wrap) —
  // 제목을 3~4줄로 꺾거나 [원문 보기]가 칸 밖으로 밀리지 않게. 없으면 제목만(종전 그대로).
  const translateAction = canSummarize ? peer.translate?.action : null;
  return (
    <section data-testid="evl-peer">
      {translateAction ? (
        <Stack direction="row" gap="md" wrap data-testid="evl-peer-head">
          {title}
          <div className="evx-panel-tools" data-testid="evl-peer-translate">
            {translateAction}
          </div>
        </Stack>
      ) : (
        title
      )}
      {canSummarize ? peer.translate?.notice : null}

      {!canSummarize ? (
        // 기준 미달로 다 가려졌으면 «없습니다»가 아니다 — 아래 미달 안내만 둔다.
        hidden > 0 ? null : (
          <p className="evc-empty-sub" data-testid="evl-peer-empty">
            {L.peerEvidenceEmpty}
          </p>
        )
      ) : (
        <SummaryBody summary={peer.summary} onGenerate={onGenerate} L={L} />
      )}

      {shown.length > 0 && (
        /* PW-2685 — 동료가 30명이어도 근거 칸이 길게 밀리지 않게 이 목록만 안에서 스크롤한다(시안 .peer-src). */
        <ul className="evl-sig-krs evlr-peer-list" data-testid="evl-peer-reviewers">
          {shown.map((r) => {
            const who = (
              <>
                {/* 원본 downward-review.html `.avatar--initial` — 회색 원에 성 한 글자(내 평가 홈 evmh-avatar 와 같은 방식) */}
                {r.named ? (
                  <Avatar
                    name={r.label}
                    text={[...r.label][0]}
                    size={24}
                    style={{ fontSize: 'var(--font-size-text-xs)' }}
                    className="evlr-initial-avatar"
                  />
                ) : null}
                {r.label}
                {r.named && r.role ? ` · ${r.role}` : ''}
              </>
            );
            return (
              <li key={r.key}>
                {(r.answers || []).length > 0 ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => (onOpenOriginal ? onOpenOriginal(r) : setOpen(r))}
                    data-testid="evl-peer-reviewer"
                    data-identity={r.identity}
                  >
                    {who}
                    {` · ${L.peerOriginalOpen}`}
                  </Button>
                ) : (
                  // 원문이 없는 실명 작성자 — 누를 것이 없으니 버튼이 아니라 이름 줄(차수 코멘트 작성자 줄과 같은 모양).
                  <span className="evs-round-comment-author" data-testid="evl-peer-reviewer-name-only">
                    <Avatar
                      name={r.label}
                      text={[...r.label][0]}
                      size={24}
                      style={{ fontSize: 'var(--font-size-text-xs)' }}
                      className="evlr-initial-avatar"
                    />
                    <span className="evs-round-comment-name">
                      {r.label}
                      {r.role ? ` · ${r.role}` : ''}
                    </span>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {hidden > 0 && (
        <p className="evc-empty-sub" data-testid="evl-peer-below-min">
          {fill(L.peerBelowMin, { count: hidden })}
        </p>
      )}

      {/* [PW-2036] 원본 창 — 머리는 사람 프로필 창(조직도·매니저)의 노란→흰 빛, 글씨 크기는 OKR «KR 피드백» 창,
          질문 이름은 매니저 팀 요약의 «구성원» 초록 딱지. 보라(AI 표시)는 쓰지 않는다 — 이 창은 AI 로 다듬기 «전» 원문이다.
          머리를 본문 안에 직접 그려야 빛이 닫기 X 뒤까지 깔리므로 틀의 제목 줄은 비운다. */}
      {open && (
        <ModalShell
          ariaLabel={open.label}
          closeLabel={L.peerOriginalClose}
          onClose={() => setOpen(null)}
          onSubmit={(e) => e?.preventDefault?.()}
          footer={null}
          className="evc-shell evl-peer-original-shell"
          testId="evl-peer-original"
          overlayTestId="evl-peer-original-overlay"
          closeTestId="evl-peer-original-close"
        >
          <div className="evl-peer-original-head" data-testid="evl-peer-original-head">
            <div className="evl-peer-original-eyebrow">
              {L.peerOriginalEyebrow}
              <StatusBadge className="evc-meta-pill" data-testid="evl-peer-original-before-ai">
                {L.peerOriginalBeforeAi}
              </StatusBadge>
            </div>
            <h2 id="evl-peer-original-title" className="tl-group-modal-title">{open.label}</h2>
            <div className="evl-peer-original-sub">
              {/* PW-2580 — 익명·관계만 버튼은 서버가 제출 시각을 안 싣는다. 값 없는 «제출»만 남기지 않는다. */}
              {[
                open.named && open.role,
                open.submittedAt && fill(L.peerOriginalSubmittedAt, { at: mmddhhmm(open.submittedAt) }),
              ]
                .filter(Boolean)
                .join(' · ')}
            </div>
          </div>
          <div className="evl-peer-original-answers">
            {(open.answers || []).map((a) => {
              const checked = checkedAnswerText(a, L.priorNoneChecked);
              const score = answerScoreText(a);
              // 분류 이름이 없는 질문은 딱지를 그리지 않는다 — 빈 초록 알약만 남는다
              const question = [labelOf(a), score].filter(Boolean).join(' · ');
              return (
                <div className="evl-peer-original-answer" key={a.id} data-testid="evl-peer-original-answer">
                  {question ? (
                    <StatusBadge className="evc-label-chip" data-testid="evl-peer-original-question">
                      {question}
                    </StatusBadge>
                  ) : null}
                  {/* [PW-2021] 체크·선택 답은 고른 이름 — 점수는 만점과 함께 */}
                  {checked ? (
                    <p className="evl-peer-original-text" data-testid="evl-peer-original-checked">{checked}</p>
                  ) : null}
                  {a.textAnswer ? <p className="evl-peer-original-text">{a.textAnswer}</p> : null}
                  {/* 점수도 고른 것도 글도 없으면 질문 이름만 덩그러니 남는다 — 안 답했다고 적는다 */}
                  {!checked && !a.textAnswer && !score ? (
                    <p className="evl-peer-original-empty" data-testid="evl-peer-original-no-answer">
                      {L.peerOriginalNoAnswer}
                    </p>
                  ) : null}
                </div>
              );
            })}
          </div>
        </ModalShell>
      )}
    </section>
  );
}
