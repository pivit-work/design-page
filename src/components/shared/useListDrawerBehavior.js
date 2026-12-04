import { useEffect, useEffectEvent } from 'react';

/**
 * 표 줄 상세 서랍이 «막 없이»(modeless) 열릴 때의 동작 — admin-spec §7.1.
 *  - 다른 줄을 누르면 서랍 내용이 그 줄로 바뀐다(막이 줄을 덮지 않는다) · 필터·정렬·쪽을 바꿔도 닫히지 않는다(E-3).
 *  - 표·서랍 밖의 «빈 곳»을 누르면 닫힌다(바깥 누르기). 버튼·링크·입력·줄·머리 칸·떠 있는 창을 누를 때는 닫지 않는다.
 *  - 열리면 초점이 서랍(닫기 ✕)으로 간다.
 */
const KEEP_OPEN = 'button,a[href],input,select,textarea,label,summary,[role=\"button\"],[role=\"link\"],[role=\"checkbox\"],[role=\"switch\"],[role=\"menuitem\"],[role=\"menuitemcheckbox\"],[role=\"menuitemradio\"],[role=\"radio\"],[role=\"tab\"],[role=\"option\"],[role=\"combobox\"],[role=\"textbox\"],[role=\"searchbox\"],[role=\"slider\"],[role=\"spinbutton\"],[role=\"menu\"],[role=\"listbox\"],[role=\"dialog\"],[role=\"alertdialog\"],[role=\"tooltip\"],[data-row-key],tr,th,[data-row-skip],[aria-modal="true"]';

export function useListDrawerBehavior(panelRef, onClose) {
  // 서랍 내용이 바뀌어 onClose 가 새로 만들어져도 이벤트 묶음을 다시 달지 않는다.
  const close = useEffectEvent(onClose);
  useEffect(() => {
    // 처음 열릴 때 한 번만 초점을 준다 — 서랍 내용이 바뀌어도 초점을 다시 뺏지 않는다.
    panelRef.current?.querySelector('[data-close-x]')?.focus();
    const onDown = (e) => {
      const target = e.target;
      if (!(target instanceof Element)) return;
      if (panelRef.current?.contains(target)) return;
      if (target.closest(KEEP_OPEN)) return;
      close();
    };
    document.addEventListener('mousedown', onDown);
    return () => document.removeEventListener('mousedown', onDown);
  }, [panelRef]);
}
