import { isEnterKey } from '../shared/enterKey.js';
import StatusBadge from '../shared/StatusBadge.jsx';

/**
 * [pivit-work PW-4245] «지난 사이클» 묶음과 박스 — 리더의 팀 평가 화면(leader.policy §4.4)과
 * 구성원의 셀프 리뷰 탭(member.policy §3.1.1-A)이 같은 모양을 쓴다.
 */
export function EvalPastCycleList({ title = null, standalone = false, children, 'data-testid': testId }) {
  const list = (
    <div className="evs-cbx-list" data-testid={testId}>
      {title && <h2 className="evs-section-label evs-cbx-list-title">{title}</h2>}
      {children}
    </div>
  );
  // standalone — 위에 목록 화면이 없을 때(안내만 있을 때) 화면 여백을 스스로 갖는다
  return standalone ? <div className="evc-root">{list}</div> : list;
}

/** 박스 하나 — 머리(이름 · 단계 배지 · 평가 기간)를 누르면 펼치고 다시 누르면 접는다. */
export default function EvalPastCycleBox({
  id,
  name,
  stage,
  done = false,
  period = null,
  expanded = false,
  onToggle,
  testId = 'eval-past-cycle',
  children,
}) {
  return (
    <section
      className={`evc-card evc-cycle-card evs-cbx${done ? ' is-done' : ''}${expanded ? ' is-expanded' : ' is-folded'}`}
      data-testid={`${testId}-${id}`}
      data-expanded={expanded ? 'true' : 'false'}
    >
      <div
        className="evc-card-top"
        role="button"
        tabIndex={0}
        aria-expanded={expanded}
        onClick={onToggle}
        onKeyDown={(e) => {
          if (isEnterKey(e) || e.key === ' ') {
            e.preventDefault();
            onToggle?.();
          }
        }}
        data-testid={`${testId}-head-${id}`}
      >
        <div className="evc-card-head">
          <h3 className="evc-card-name evs-cbx-name">{name}</h3>
          <StatusBadge
            className={`evc-status-badge tone-${done ? 'neutral' : 'info'}`}
            data-testid={`${testId}-stage-${id}`}
          >
            {stage}
          </StatusBadge>
        </div>
        {period && <div className="evc-card-meta">{period}</div>}
      </div>
      {expanded && (
        <div className="evs-cbx-body" data-testid={`${testId}-body-${id}`}>
          {children}
        </div>
      )}
    </section>
  );
}
