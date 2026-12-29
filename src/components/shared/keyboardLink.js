import { isEnterKey } from './enterKey.js';

const MODIFIER_KEYS = ['Shift', 'Control', 'Alt', 'Meta'];
let lastInputWasPointer = false;

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => { lastInputWasPointer = true; }, true);
  document.addEventListener('keydown', (e) => {
    if (!MODIFIER_KEYS.includes(e.key)) lastInputWasPointer = false;
  }, true);
}

export const hideRingWhilePointed = {
  onMouseDown: (e) => {
    e.currentTarget.dataset.pointed = '';
  },
  onFocus: (e) => {
    if (lastInputWasPointer) e.currentTarget.dataset.pointed = '';
    else delete e.currentTarget.dataset.pointed;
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
