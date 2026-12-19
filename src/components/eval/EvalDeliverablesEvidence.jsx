/**
 * 평가 근거 칸 «결과물» 블록 — 셀프 리뷰(EvalCycleMemberCanvas)와 하향 리뷰(EvalCycleLeaderCanvas)가 함께 쓴다
 * (pivit-work PW-4001 · spec-eval-cycle §4.4-F R-1~R-11 · O-1~O-12).
 *
 * 디자이너 원본 없음 — 같은 근거 칸의 디자이너 모양을 따른 개발 추가 영역(design-review).
 *  - 셀프 시안 모양(`variant="member-pds"` · 앱 셀프 리뷰 팝업): 이웃 근거 묶음(1:1 미팅 · 받은 피드백 · 스니핏)과 같은
 *    `.evm-activity-group` > 제목 `.evm-activity-group-title`(상자 밖 위) + 상자 `.evm-activity-block`.
 *  - 셀프 옛 모양(`variant="member"`): «OKR 달성 현황» 상자와 같은 `.evm-activity-block` · `-block-title`(상자 안).
 *    두 모양 모두 빈 줄 `.evm-activity-item.is-empty` · 줄 `.evm-activity-item` (같은 LOOK).
 *  - 하향(`variant="leader"`): 바로 위 «과거 평가 추이» 칸과 같은 `.evlr-ev-blk` · 제목 `.evc-card-name` ·
 *    빈 글 `.evc-empty-sub`. 묶음은 근거 칸 항목 줄 `.evl-evi-item`.
 *  - 하향 form-first(`variant="leader-sec"`): 같은 근거 칸의 `.evlr-ev-sec` · `-sec-title` · `.evlr-ev-muted`.
 *  - 참여자 이름 · «AI 도움»은 프로젝트 상세 «조회 전용» 딱지와 같은 중성 `StatusBadge`(`pd-badge`) — 좋다·나쁘다 색 없음.
 *
 * 일부러 그리지 않는 것(R-6): 진행 막대 · 달성률 % · 초과·미달 색. 입력·버튼 없음(실패 뒤 [다시 시도]만).
 *
 * @param {{ status: 'loading'|'error'|'ready', groups?: Array<{ id, name, projectName, expectedCount: number|null,
 *   doneCount: number, items: Array<{ id, name, doneAt, aiAssisted, participants: Array<{ userId, name }> }> }>,
 *   onRetry?: () => void }} deliverables  없으면(undefined·null) 아무것도 그리지 않는다.
 * @param {'member'|'member-pds'|'leader'|'leader-sec'} variant 어느 캔버스의 이웃 블록 모양을 쓰나
 * @param {object} L 캔버스 문구 — `DELIVERABLES_LABELS` 키
 */
import Button from '../shared/Button.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { FileTextGlyph } from '../shared/lineIcons.jsx';
import { deliverableCountText } from './evalDeliverablesText.js';

const LOOK = {
  member: {
    groupClass: 'evm-activity-item evx-dlv-group',
    headClass: 'evx-dlv-head',
    rowClass: 'evx-dlv-row',
    emptyClass: 'evm-activity-item is-empty',
  },
  leader: {
    groupClass: 'evl-evi-item evx-dlv-group',
    headClass: 'evx-dlv-head evc-field-label',
    rowClass: 'evl-evi-text evx-dlv-row',
    emptyClass: 'evc-empty-sub',
  },
  'leader-sec': {
    groupClass: 'evx-dlv-group',
    headClass: 'evx-dlv-head evlr-ev-text',
    rowClass: 'evlr-ev-text evx-dlv-row',
    emptyClass: 'evlr-ev-muted',
  },
};
// [PW-4001 12-20 되돌림] 시안 모양 셀프 블록은 줄 모양이 옛 모양과 같고 바깥 감싸기만 다르다
LOOK['member-pds'] = LOOK.member;

function Body({ deliverables, look, L }) {
  const status = deliverables.status || 'ready';
  if (status === 'loading') {
    return (
      <Stack gap="sm" role="status" aria-label={L.actDeliverablesLoading} data-testid="eval-deliverables-loading">
        <Skeleton height={16} />
        <Skeleton height={16} width="70%" />
      </Stack>
    );
  }
  if (status === 'error') {
    return (
      <Stack gap="sm" role="alert" data-testid="eval-deliverables-error">
        <div className={look.emptyClass}>{L.actDeliverablesLoadFailed}</div>
        {deliverables.onRetry && (
          <div>
            <Button variant="secondary" size="sm" onClick={deliverables.onRetry} data-testid="eval-deliverables-retry">
              {L.actDeliverablesRetry}
            </Button>
          </div>
        )}
      </Stack>
    );
  }
  const groups = Array.isArray(deliverables.groups) ? deliverables.groups : [];
  if (groups.length === 0) {
    return <div className={look.emptyClass} data-testid="eval-deliverables-empty">{L.actDeliverablesEmpty}</div>;
  }
  // 정렬은 서버 순서 그대로(끝낸 건 많은 순 · 같으면 묶음 이름) — 화면이 다시 가르지 않는다.
  return groups.map((g) => (
    <div key={g.id} className={look.groupClass} data-testid="eval-deliverables-group">
      <div className={look.headClass}>
        <span className="evx-dlv-name">{g.name}</span>
        {g.projectName && <span className="evx-dlv-project">{g.projectName}</span>}
        <span className="evx-dlv-count" data-testid="eval-deliverables-count">
          {deliverableCountText(L, g.doneCount, g.expectedCount)}
        </span>
      </div>
      {(g.items || []).map((it) => (
        <div key={it.id} className={look.rowClass} data-testid="eval-deliverables-item">
          <span className="evx-dlv-item-name">{it.name}</span>
          {(it.participants || []).map((p) => (
            <StatusBadge key={p.userId} tone="neutral" className="pd-badge" data-testid="eval-deliverables-participant">
              {p.name}
            </StatusBadge>
          ))}
          {it.aiAssisted && (
            <StatusBadge tone="neutral" className="pd-badge" data-testid="eval-deliverables-ai">
              {L.deliverablesAi}
            </StatusBadge>
          )}
        </div>
      ))}
    </div>
  ));
}

export default function EvalDeliverablesEvidence({ deliverables, variant = 'member', L }) {
  if (deliverables == null) return null;
  const look = LOOK[variant] || LOOK.member;
  const body = <Body deliverables={deliverables} look={look} L={L} />;
  if (variant === 'leader') {
    return (
      <div className="evlr-ev-blk" data-testid="eval-deliverables">
        <h3 className="evc-card-name">{L.actDeliverablesTitle}</h3>
        {body}
      </div>
    );
  }
  if (variant === 'leader-sec') {
    return (
      <section className="evlr-ev-sec" data-testid="eval-deliverables">
        <div className="evlr-ev-sec-head">
          <h4 className="evlr-ev-sec-title">{L.actDeliverablesTitle}</h4>
        </div>
        {body}
      </section>
    );
  }
  if (variant === 'member-pds') {
    // EvalCycleMemberCanvas 의 pds 근거 묶음과 같은 짜임 — .evm-activity-group > 제목 + 테두리 상자
    return (
      <div className="evm-activity-group evx-dlv" data-testid="eval-deliverables">
        <div className="evm-activity-group-title">{L.actDeliverablesTitle}</div>
        <div className="evm-activity-block">{body}</div>
      </div>
    );
  }
  return (
    <div className="evm-activity-block evx-dlv" data-testid="eval-deliverables">
      <div className="evm-activity-block-title"><FileTextGlyph size={14} /><span>{L.actDeliverablesTitle}</span></div>
      {body}
    </div>
  );
}
