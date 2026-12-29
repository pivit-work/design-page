import { isEnterKey } from './enterKey.js';

const MODIFIER_KEYS = ['Shift', 'Control', 'Alt', 'Meta'];
let lastInputWasPointer = false;

if (typeof document !== 'undefined') {
  document.addEventListener('pointerdown', () => { lastInputWasPointer = true; }, true);
  document.addEventListener('keydown', (e) => {
    if (!MODIFIER_KEYS.includes(e.key)) lastInputWasPointer = false;
  }, true);
}

function scrollRingIntoMenu(item) {
  const list = item.closest('.menu-list, .sidebar-inner');
  if (!list) return;
  const room = parseFloat(getComputedStyle(item).scrollMarginTop) || 0;
  const itemBox = item.getBoundingClientRect();
  const listBox = list.getBoundingClientRect();
  const above = listBox.top - (itemBox.top - room);
  const below = itemBox.bottom + room - listBox.bottom;
  if (above > 0) list.scrollTop -= above;
  else if (below > 0) list.scrollTop += below;
}

export const hideRingWhilePointed = {
  onMouseDown: (e) => {
    e.currentTarget.dataset.pointed = '';
  },
  onFocus: (e) => {
    if (lastInputWasPointer) {
      e.currentTarget.dataset.pointed = '';
      return;
    }
    delete e.currentTarget.dataset.pointed;
    scrollRingIntoMenu(e.currentTarget);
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
