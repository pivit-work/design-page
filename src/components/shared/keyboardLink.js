import { isEnterKey } from './enterKey.js';

export const hideRingWhilePointed = {
  onMouseDown: (e) => {
    e.currentTarget.dataset.pointed = '';
  },
  onBlur: (e) => {
    const windowLeft = document.activeElement === e.currentTarget;
    if (!windowLeft) delete e.currentTarget.dataset.pointed;
  },
};

export default function keyboardLink(onOpen) {
  if (!onOpen) return {};
  return {
    role: 'link',
    tabIndex: 0,
    ...hideRingWhilePointed,
    onClick: onOpen,
    onKeyDown: (e) => {
      if (!isEnterKey(e) || e.target !== e.currentTarget) return;
      e.preventDefault();
      if (!e.repeat) onOpen(e);
    },
  };
}
