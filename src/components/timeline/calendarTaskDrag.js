import { useState } from 'react';

const TASK_TYPE = 'application/x-calendar-task';

/** 할 일 줄 · 칸이 끌리게 한다. 끄는 것은 할 일의 id 하나뿐이다. */
export const taskDragProps = (task) => ({
  draggable: true,
  onDragStart: (e) => {
    e.dataTransfer.setData(TASK_TYPE, task.id);
    e.dataTransfer.effectAllowed = 'move';
  },
});

const isTask = (e) => Array.from(e.dataTransfer?.types ?? []).includes(TASK_TYPE);

/**
 * 할 일을 놓는 자리. `zoneOf(e)` 가 준 이름(날짜 · 'rail')을 놓은 곳으로 알린다. 글자나 파일을 끄는 것은 받지 않는다.
 * @returns {{ over: string | null, dropProps: object }} `over` 는 지금 그 위에 있는 자리
 */
export function useTaskDrop(zoneOf, onDrop) {
  const [over, setOver] = useState(null);
  if (!onDrop) return { over: null, dropProps: {} };
  return {
    over,
    dropProps: {
      onDragOver: (e) => {
        if (!isTask(e)) return;
        const zone = zoneOf(e);
        if (zone) e.preventDefault();
        setOver(zone);
      },
      onDragLeave: (e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOver(null);
      },
      onDrop: (e) => {
        if (!isTask(e)) return;
        e.preventDefault();
        e.stopPropagation();
        setOver(null);
        const zone = zoneOf(e);
        if (zone) onDrop(e.dataTransfer.getData(TASK_TYPE), zone);
      },
    },
  };
}

export const dayZoneOf = (e) => e.target.closest?.('[data-task-day]')?.dataset.taskDay ?? null;
