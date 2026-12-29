import { isEnterKey } from './enterKey.js';

export default function keyboardLink(onOpen) {
  if (!onOpen) return {};
  return {
    role: 'link',
    tabIndex: 0,
    onClick: onOpen,
    onKeyDown: (e) => {
      if (!isEnterKey(e) || e.target !== e.currentTarget) return;
      e.preventDefault();
      if (!e.repeat) onOpen(e);
    },
  };
}
