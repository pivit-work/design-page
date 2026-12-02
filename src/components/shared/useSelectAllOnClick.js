import { useRef } from 'react';

/**
 * 마우스로 눌러 칸에 들어오면 칸의 글자 전체를 골라 둔다 — 날짜(10글자)·시각(5글자) 칸은 `maxLength` 가 꽉 차 있어,
 * 누른 자리에 커서만 놓이면 이어 친 글자가 들어가지 않았다(pivit-work PW-3226). Tab 으로 들어오면 브라우저가 이미 전체를 고른다.
 * 이미 칸 안에 있을 때 누르는 것은 종전대로 커서를 옮긴다 — 한 글자만 고치려면 한 번 더 누른다.
 *
 * 고르기는 `mouseup` 에서 한다 — `focus` 에서 고르면 이어지는 `mouseup` 이 커서를 누른 자리로 되돌린다.
 *
 * @param {{ onMouseDown?: Function, onMouseUp?: Function }} [handlers]  부르는 쪽이 넘긴 같은 이름 처리기 — 먼저 부른다.
 * @returns {{ onMouseDown: Function, onMouseUp: Function }}  칸에 그대로 붙인다.
 */
export default function useSelectAllOnClick({ onMouseDown, onMouseUp } = {}) {
  const entering = useRef(false);
  return {
    onMouseDown: (e) => {
      onMouseDown?.(e);
      entering.current = e.currentTarget.ownerDocument.activeElement !== e.currentTarget;
    },
    onMouseUp: (e) => {
      onMouseUp?.(e);
      if (!entering.current) return;
      entering.current = false;
      // 끌어서 일부를 골랐으면 그대로 둔다 — 누르기만 해 커서가 놓였을 때만 전체를 고른다.
      const el = e.currentTarget;
      if (el.selectionStart === el.selectionEnd) el.select();
    },
  };
}
