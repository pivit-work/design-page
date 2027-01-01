import Button from '../shared/Button.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import Switch from '../shared/Switch.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { LinkButton, WorkCheck, WorkDue, WorkHeading, WorkLine, WorkText } from '../mywork/MyWorkParts.jsx';
import { taskDragProps, useTaskDrop } from './calendarTaskDrag.js';

/**
 * 캘린더 탭에 얹는 «내 할 일» (pivit-work PW-4449 · 기획서 screen-timeline-feed §13.12).
 * 자리 색은 «내 일» 화면과 같은 `.mw-place-*`(styles/my-work.css)라 그 시트를 함께 불러야 한다. 글자 · 자료 · 저장은 앱이 준다.
 *
 * 할 일 하나: { id, title, place: okr|ops|ask|team|me|inbox, hint, late, dueText?, lockedText? }
 */
export function CalendarTaskSwitch({ label, on, onChange, note }) {
  return (
    <div className="tl-task-switch" data-testid="tl-task-switch">
      <Switch checked={on} onChange={onChange} label={label} />
      <span className="tl-task-switch-label" aria-hidden="true">{label}</span>
      {note && <span className="tl-task-switch-note" role="status">{note}</span>}
    </div>
  );
}

/** 날짜 칸 · 그날 목록의 할 일 — 앞의 빈 네모는 할 일이라는 표시라 눌러도 끝나지 않고, 줄을 누른 것과 같다. */
export function CalendarTaskPill({ task, onOpen, draggable = true, style, ...rest }) {
  const open = (e) => {
    e.stopPropagation();
    onOpen?.(task.id);
  };
  return (
    <Tooltip content={task.hint} wrap={false}>
      <div
        {...rest}
        {...(draggable ? taskDragProps(task) : {})}
        role="button"
        tabIndex={0}
        className={`tl-cal-event tl-cal-task mw-place-${task.place}${task.late ? ' is-late' : ''}`}
        style={style}
        data-testid="tl-cal-task"
        onClick={open}
        onKeyDown={(e) => {
          if (!isEnterKey(e) && e.key !== ' ') return;
          e.preventDefault();
          open(e);
        }}
      >
        <span className="tl-cal-task-box" aria-hidden="true" />
        <span className="tl-cal-event-title">{task.title}</span>
      </div>
    </Tooltip>
  );
}

function RailList({ title, tasks, guide, empty, onOpen, onDone, doneLabel, testId }) {
  return (
    <section className="tl-task-rail-section" data-testid={testId}>
      <WorkHeading>{title} <b>{tasks.length}</b></WorkHeading>
      <WorkText>{tasks.length > 0 ? guide : empty}</WorkText>
      {tasks.map((task) => (
        <WorkLine
          key={task.id}
          {...taskDragProps(task)}
          title={task.title}
          late={task.late}
          check={<WorkCheck lockedText={task.lockedText} label={doneLabel(task.title)} onToggle={() => onDone(task.id)} />}
          onOpen={() => onOpen(task.id)}
        >
          {task.dueText && <WorkDue tone="late">{task.dueText}</WorkDue>}
        </WorkLine>
      ))}
    </section>
  );
}

const RailFailure = ({ failure }) => (
  <div className="tl-task-rail-failure" role="status">
    <WorkText>{failure.text}</WorkText>
    <Button variant="secondary" size="sm" onClick={failure.onRetry}>{failure.retryLabel}</Button>
  </div>
);

/** 오른쪽 칸 — 링크 · 밀린 일 · 기한 없는 일 · 색 보기. 여기에 놓으면 마감을 지운다(onDropTask(id, null)). */
export function CalendarTaskRail({ rail, onOpen, onDropTask }) {
  const { over, dropProps } = useTaskDrop(() => 'rail', onDropTask && ((id) => onDropTask(id, null)));
  const common = { onOpen, onDone: rail.onDone, doneLabel: rail.doneLabel };
  return (
    <aside className={`tl-task-rail${over ? ' is-over' : ''}`} aria-label={rail.label} data-testid="tl-task-rail" {...dropProps}>
      <div><LinkButton onClick={rail.link.onClick}>{rail.link.label}</LinkButton></div>
      {rail.notice && <RailFailure failure={rail.notice} />}
      {rail.failure ? (
        <RailFailure failure={rail.failure} />
      ) : rail.loading ? (
        <div className="tl-task-rail-section" aria-busy="true" data-testid="tl-task-rail-loading">
          {[20, 32, 32, 20, 32, 32].map((h, i) => <Skeleton key={i} height={h} />)}
        </div>
      ) : (
        <>
          <RailList {...common} {...rail.late} testId="tl-task-rail-late" />
          <RailList {...common} {...rail.undated} testId="tl-task-rail-undated" />
          <section className="tl-task-rail-section">
            <WorkHeading>{rail.legend.title}</WorkHeading>
            <ul className="tl-task-legend">
              {rail.legend.items.map((it) => (
                <li key={it.place} className={`mw-place-${it.place}`}><span className="tl-cal-task-box" aria-hidden="true" />{it.label}</li>
              ))}
            </ul>
          </section>
        </>
      )}
    </aside>
  );
}
