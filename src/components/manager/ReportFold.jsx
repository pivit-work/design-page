import Button from '../shared/Button.jsx';
import { ChevronDownGlyph, ChevronUpGlyph } from '../shared/lineIcons.jsx';
import { GoalBar, toneClass } from './ReportBlocks.jsx';

/**
 * 조직장 리포트의 접는 줄 (pivit-work PW-4288 · 매니저 정책서 §7A-13 ① · ③).
 *
 * 디자이너 원본이 없어 바탕 · 안쪽 여백 · 모서리는 주간 리포트의 옅은 상자(`.tl-weekly-box`), 글씨는 리포트 줄(`.mgr-report-row`),
 * 막대는 목표 막대(`.mgr-report-goal-bar`) 값을 그대로 쓴다 (design-review).
 *
 *   name     줄 이름(요약 줄) 또는 조직 · 팀원 이름 · meta 이름 아래 한 줄
 *   answer   접혀 있어도 보이는 한 줄 답 · weak 그 뒤의 옅은 글(«외 2건» · «8일째») · notes 답 아래 줄(«덧붙인 말 있음»)
 *   goal     { valueText, note?: { text, tone? }, bar? } — 오른쪽 달성률. 주면 조직 · 팀원 줄 모양(이름 칸이 넓다)
 *   wide     goal 이 없어도 조직 · 팀원 줄 모양
 *   children 펼친 자리 · onToggle 이 없으면 펼칠 것이 없는 줄이다(볼 수 없는 조직)
 */
export function ReportFold({ name, meta, answer, weak, notes = [], goal, wide = false, open, onToggle, testId, children }) {
  const Chevron = open ? ChevronUpGlyph : ChevronDownGlyph;
  const className = `mgr-report-fold-btn${goal || wide ? ' is-wide' : ''}${goal ? ' has-goal' : ''}`;
  const line = (
    <>
        <span className="mgr-report-fold-name">
          <b>{name}</b>
          {meta && <span>{meta}</span>}
        </span>
        <span className="mgr-report-fold-answer">
          <span>
            {answer}
            {weak && <span className="mgr-report-fold-weak"> {weak}</span>}
          </span>
          {notes.map((n) => (
            <span key={n} className="mgr-report-fold-weak">{n}</span>
          ))}
        </span>
        {goal && (
          <span className="mgr-report-fold-goal">
            <span>
              <b>{goal.valueText}</b>
              {goal.note && <span className={`mgr-report-delta${toneClass(goal.note.tone)}`}>{goal.note.text}</span>}
            </span>
            {goal.bar && <GoalBar {...goal.bar} />}
          </span>
        )}
    </>
  );
  return (
    <div className="mgr-report-fold" data-testid={testId}>
      {onToggle ? (
        <Button className={className} aria-expanded={open} onClick={onToggle}>
          {line}
          <Chevron size={16} color="var(--text-tertiary)" />
        </Button>
      ) : (
        <div className={`dp-btn ${className} is-still`}>
          <span className="dp-btn__label">{line}</span>
        </div>
      )}
      {open && onToggle && <div className="mgr-report-fold-body">{children}</div>}
    </div>
  );
}

/** 접는 줄 묶음. title 은 «실별로 보기» 같은 절 제목, action 은 제목 줄 오른쪽 */
export function ReportFolds({ title, action, testId, children }) {
  return (
    <section className="mgr-report-folds" data-testid={testId}>
      {(title || action) && (
        <div className="mgr-report-folds-head">
          {title && <h3 className="tl-weekly-section-title">{title}</h3>}
          {action}
        </div>
      )}
      {children}
    </section>
  );
}
