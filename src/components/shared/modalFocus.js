import { useLayoutEffect, useRef } from 'react';

/**
 * 보통 창(모달)의 키보드 초점 — 기획서 arch-design-tokens §6 «보통 창(모달) — 열릴 때 키보드 초점» (pivit-work PW-4024)
 *
 *   열릴 때       창 안 첫 입력칸(글칸 · 고르기 칸). 없으면 창 자체(role="dialog")
 *   떠 있는 동안   Tab · Shift+Tab 은 창 안에서만 돈다
 *   닫힐 때       그 창을 연 단추로 돌아간다
 *
 * 창 안이 이미 초점을 가져갔으면(autoFocus · 화면이 정한 첫 초점) 건드리지 않는다 — 기획서 «정책서가 이긴다».
 * 확인 창(`ConfirmModal`)은 이 표 밖이다 — 스스로 [취소] 에 초점을 두고 Tab 을 가둔다.
 *
 * 창 바탕 `ModalLayer` 와, 앱이 직접 그린 막(pivit-work `ModalScrim`)이 같이 쓴다.
 */

// 입력칸 — 글칸 · 고르기 칸. 체크 · 라디오 · 단추 꼴 input 은 «입력칸»이 아니다.
// 공용 고르기 칸(Select · SearchSelect)은 속이 `role="combobox"` 단추라 그것도 고르기 칸으로 센다(pivit-work PW-4024 2회차 —
// 빠져 있어 첫 칸이 고르기 칸인 창이 그 칸을 건너뛰고 창 자체 · 다음 글칸으로 갔다).
const FIELD = [
  'input:not([type="hidden"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="reset"]):not([type="file"]):not([type="range"]):not([type="color"]):not([type="image"])',
  'textarea',
  'select',
  '[role="combobox"]',
  '[contenteditable=""]',
  '[contenteditable="true"]',
].join(', ');

const TABBABLE = [
  'a[href]',
  'button',
  'input:not([type="hidden"])',
  'select',
  'textarea',
  'summary',
  '[tabindex]',
  '[contenteditable=""]',
  '[contenteditable="true"]',
].join(', ');

const MODAL = '[aria-modal="true"]';

function shown(el, root) {
  for (let n = el; n && n !== root.parentNode; n = n.parentElement) {
    if (n.hidden || n.inert) return false;
    const s = getComputedStyle(n);
    if (s.display === 'none' || s.visibility === 'hidden') return false;
  }
  return true;
}

/** 창 안에서 Tab 으로 닿는 것 — 문서 순서. */
export function tabbables(root) {
  return [...root.querySelectorAll(TABBABLE)].filter((el) => !el.disabled && el.tabIndex >= 0 && shown(el, root));
}

/** 창 안 첫 입력칸 — 흐린 칸 · 읽기 전용 칸은 건너뛴다. */
export function firstField(root) {
  return [...root.querySelectorAll(FIELD)].find((el) => !el.disabled && !el.readOnly && el.tabIndex >= 0 && shown(el, root)) ?? null;
}

/** 창 자체 — 막 안의 role="dialog". 없으면 막의 첫 자식. */
export function dialogBox(root) {
  if (root.matches('[role="dialog"], [role="alertdialog"]')) return root;
  return root.querySelector('[role="dialog"], [role="alertdialog"]') ?? root.firstElementChild ?? root;
}

/** 이 막이 창(aria-modal)을 품었나 — 영상 · 미리보기처럼 창이 아닌 막은 초점을 건드리지 않는다. */
export function holdsModal(root) {
  return root.matches(MODAL) || !!root.querySelector(MODAL);
}

/**
 * 이 막 뒤(body 에서 나중)에 떠 있는 다른 창이 없나 — 창 위에 창을 띄우면 위 창만 Tab 을 가둔다.
 * 닫혀 숨은 막(미리 그려 둔 창)은 세지 않는다.
 */
export function isLastModal(root) {
  const kids = [...document.body.children];
  const i = kids.indexOf(root);
  if (i === -1) return true;
  // 창의 막(.tl-modal-overlay — aria-modal 이 없는 3D 프로필 카드 등도) 이나 aria-modal 창. 펼침 목록 · 말풍선은 세지 않는다
  return !kids
    .slice(i + 1)
    .some((k) => (k.classList.contains('tl-modal-overlay') || holdsModal(k)) && getComputedStyle(k).display !== 'none');
}

/** 요소가 든 body 직속 층. 화면 바탕(#root)이나 body 자신이면 null. */
function layerOf(el) {
  if (!el || el === document.body || !el.isConnected) return null;
  let top = el;
  while (top.parentElement && top.parentElement !== document.body) top = top.parentElement;
  if (top.parentElement !== document.body || top.id === 'root') return null;
  return top;
}

/** 층이 이 막보다 뒤(나중)에 body 에 붙었나 — 창 안에서 연 펼침 목록 · 메뉴 · 창 위에 띄운 영상 작은 창. */
function laterThan(layer, root) {
  return !!layer && layer !== root && !!(root.compareDocumentPosition(layer) & Node.DOCUMENT_POSITION_FOLLOWING);
}

/** ref 다음(뒤로 가면 앞)의 창 안 칸 — 창 끝이면 반대 끝으로 돈다. */
function neighbor(items, ref, back) {
  const i = items.indexOf(ref);
  if (i !== -1) return items[(i + (back ? -1 : 1) + items.length) % items.length];
  if (back) {
    for (let k = items.length - 1; k >= 0; k -= 1) {
      if (ref.compareDocumentPosition(items[k]) & Node.DOCUMENT_POSITION_PRECEDING) return items[k];
    }
    return items[items.length - 1];
  }
  return items.find((el) => ref.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) ?? items[0];
}

/**
 * 창 자체가 초점을 받을 수 있게 한다. 원래 초점을 받지 않던 틀(ModalShell 의 form · 회의 창 등)이면 창 전체에 브라우저 초점
 * 테두리가 그려지지 않게 그 틀에만 outline 을 끈다 — 창 안 단추 · 칸의 테두리는 그대로(적대적 리뷰 12-20).
 */
function makeFocusable(box) {
  if (box.hasAttribute('tabindex')) return;
  box.setAttribute('tabindex', '-1');
  box.style.outline = 'none';
}

/**
 * 열릴 때 초점 — 창 안에 이미 있으면 그대로.
 * 창이 `data-initial-focus="self"` 를 달면 입력칸이 있어도 창 자체에 둔다 — 화면이 첫 초점을 따로 정한 곳
 * (기획서 §6 «정책서가 이긴다»). 지금 pivit-work 에 쓰는 화면은 없다 — 예로 들던 직군 명단 창은 12-20 검색칸으로 바뀌었다(PW-4024).
 */
export function focusInitial(root) {
  if (root.contains(document.activeElement)) return;
  const self = root.matches('[data-initial-focus="self"]') ? root : root.querySelector('[data-initial-focus="self"]');
  const field = self ? null : firstField(root);
  if (field) {
    field.focus({ preventScroll: true });
    return;
  }
  const box = self ?? dialogBox(root);
  makeFocusable(box);
  box.focus({ preventScroll: true });
}

/**
 * Tab · Shift+Tab 을 창 안에서 돌린다. 창 안 칸이 Tab 을 스스로 쓰면(preventDefault) 건드리지 않는다.
 *
 * 창 밖 초점은 셋으로 가른다(적대적 리뷰 12-20).
 *   - 화면 바탕(#root) · 갈 곳 없음(body) → 창 안 처음 · 마지막으로 데려온다
 *   - 창 «뒤»에 붙은 층(창 안에서 연 펼침 목록 · 메뉴 · 창 위 영상 작은 창) → 그 층 안에서는 브라우저에 맡기고,
 *     층의 끝에서 누르면(또는 누르는 순간 층이 닫혀 초점을 잃으면) 그 층을 연 창 안 칸의 다음 · 앞 칸으로 잇는다
 *   - 창 «앞»에 붙은 비모달 층(먼저 열어 둔 «AI와 함께 설정하기» 패널) → 건드리지 않는다
 *
 * st: { start — 키를 누른 순간의 초점(잡기 단계에서 기록), lastInside — 창 안에서 마지막으로 초점을 가졌던 칸 }
 */
export function trapTab(e, root, st = {}) {
  if (e.key !== 'Tab' || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
  const back = e.shiftKey;
  const at = document.activeElement;
  const items = tabbables(root);
  const box = dialogBox(root);
  const go = (el) => {
    e.preventDefault();
    el.focus({ preventScroll: true });
  };
  if (items.length === 0) {
    go(box);
    return;
  }
  const first = items[0];
  const last = items[items.length - 1];
  if (root.contains(at)) {
    if (back && (at === first || !items.includes(at))) go(last);
    else if (!back && at === last) go(first);
    return;
  }
  const startLayer = st.startLayer ?? null;
  // 돌아갈 자리 = 그 층이 생길 때 초점이 있던 창 안 칸(층을 연 칸). 모르면 창 안 마지막 초점 칸
  const opener = st.openers?.get(layerOf(at) ?? startLayer);
  const pick = opener && root.contains(opener) ? opener : st.lastInside;
  const anchor = pick && root.contains(pick) ? pick : null;
  const lost = !at || at === document.body || !at.isConnected;
  if (lost) {
    // 누르는 순간 펼침 목록이 닫혀 초점을 잃었다 — 그 목록을 연 칸 다음으로
    if (laterThan(startLayer, root) && anchor) go(back ? anchor : neighbor(items, anchor, false));
    else go(back ? last : first);
    return;
  }
  const layer = layerOf(at);
  if (!layer) {
    go(back ? last : first); // 창 뒤 화면 바탕
    return;
  }
  if (!laterThan(layer, root)) return; // 창보다 먼저 떠 있던 비모달 층
  const own = tabbables(layer);
  const edge = own.length === 0 || (back ? at === own[0] : at === own[own.length - 1]);
  if (!edge) return; // 층 안에서 다음 칸으로 — 브라우저에 맡긴다
  if (anchor) go(back ? anchor : neighbor(items, anchor, false));
  else go(back ? last : first);
}

// 최근 초점 자리 — 창 안 autoFocus 는 창 바탕의 효과보다 먼저 초점을 옮겨 버려, 효과에서 «연 단추»를 바로 못 읽는다.
// 그래서 문서의 초점 이동을 몇 개 기억해 두고, 창 밖의 가장 최근 것을 연 단추로 본다.
const recent = [];
if (typeof document !== 'undefined') {
  document.addEventListener(
    'focusin',
    (e) => {
      recent.push(e.target);
      if (recent.length > 8) recent.shift();
    },
    true,
  );
}

/**
 * 닫힐 때 돌아갈 자리를 고른다. 연 단추가 그대로면 그 단추.
 * 사라졌으면(빈 목록 단추가 목록용 단추로 다시 그려짐 · 메뉴 항목으로 연 창) — 같은 data-testid → 글이 같은 단추 하나 →
 * 열 때 그 앞에 초점이 있던 자리(메뉴를 연 ⋮ 단추 등) 순.
 */
export function pickReturn(back, memo, root) {
  const ok = (el) => el && el.isConnected && el !== document.body && !root?.contains(el) && !el.disabled;
  if (ok(back)) return back;
  // 이름표 · 글이 같은 단추가 여럿이면(표의 줄마다 [수정]) 어느 줄인지 모른다 — 하나뿐일 때만 고른다
  if (memo.testId) {
    const same = [...document.querySelectorAll(`[data-testid="${CSS.escape(memo.testId)}"]`)].filter(ok);
    if (same.length === 1) return same[0];
  }
  if (memo.text) {
    const twins = [...document.querySelectorAll('button, a[href]')].filter((el) => ok(el) && el.textContent.trim() === memo.text);
    if (twins.length === 1) return twins[0];
  }
  for (let i = memo.chain.length - 1; i >= 0; i -= 1) if (ok(memo.chain[i])) return memo.chain[i];
  return null;
}

/**
 * 돌아갈 자리로 초점을 옮긴다. 연 단추가 사라졌고 같은 이름표·글의 단추도 아직 없으면(저장 뒤 목록을 서버에서 다시 불러와
 * 단추를 새로 그리는 화면) 잠깐(3초) 기다렸다가 그 단추가 생기면 옮긴다. 그 사이 다른 곳에 초점이 가면 그만둔다.
 * 끝내 없으면 열 때 그 앞에 초점이 있던 자리로.
 */
export function returnFocus(back, memo, root) {
  const idle = () => {
    const at = document.activeElement;
    return !at || at === document.body || !at.isConnected;
  };
  const twin = () => pickReturn(null, { ...memo, chain: [] }, root);
  const fallback = () => pickReturn(null, { testId: null, text: '', chain: memo.chain }, root)?.focus({ preventScroll: true });
  const now = pickReturn(back, { ...memo, chain: [] }, root);
  now?.focus({ preventScroll: true });
  if ((!memo.testId && !memo.text) || typeof MutationObserver === 'undefined') {
    if (!now) fallback();
    return;
  }
  // 돌려준 단추가 곧바로 지워지고 새로 그려지는 화면(빈 목록 단추 → 목록 머리 단추, 저장 뒤 31ms)도 있다 —
  // 3초 동안 초점이 갈 곳을 잃으면 같은 이름표·글의 새 단추로 따라간다. 그 사이 다른 곳에 초점이 가면 그만둔다.
  let timer = 0;
  const watch = new MutationObserver(() => {
    if (!idle()) {
      if (document.activeElement !== now) stop();
      return;
    }
    const found = twin();
    if (found) found.focus({ preventScroll: true });
  });
  function stop() {
    watch.disconnect();
    clearTimeout(timer);
  }
  // 다시 그려진 단추가 잠겼다 풀리는 화면도 있다 — 잠김이 풀리는 것도 본다
  watch.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] });
  timer = setTimeout(() => {
    stop();
    if (idle()) fallback();
  }, 3000);
}

/** 열 때 연 단추의 표시(이름표 · 글 · 그 앞 초점 자리)를 기억한다. */
export function rememberOpener(back, root) {
  return {
    testId: back?.getAttribute?.('data-testid') ?? null,
    text: back && /^(BUTTON|A)$/.test(back.tagName) ? back.textContent.trim() : '',
    chain: recent.filter((el) => el !== back && el !== document.body && !root?.contains(el)),
  };
}

function openerOutside(root) {
  const at = document.activeElement;
  if (at && at !== document.body && !root.contains(at)) return at;
  for (let i = recent.length - 1; i >= 0; i -= 1) {
    const el = recent[i];
    if (el && el.isConnected && el !== document.body && !root.contains(el)) return el;
  }
  return null;
}

/**
 * 막(ref) 하나에 세 규칙을 건다. 열리는 순간 창 밖에 있던 초점이 «연 단추»다.
 *
 *   isTop      Tab 을 가둘 차례인가(창 위 메뉴 · 확인 창이 떠 있으면 false). 이 막 뒤에 다른 창이 떠 있어도 가두지 않는다
 *   modalOnly  true 면 창(aria-modal)을 품은 막에서만 건다 — 앱의 범용 막(ModalScrim)
 */
export function useModalFocus(ref, open, { isTop, modalOnly = false, busy = false } = {}) {
  // 효과가 지금 걸려 있나 — 개발 모드(StrictMode)는 효과를 걸었다 풀었다 다시 건다. 푼 쪽이 미뤄 둔 «연 단추로 돌려주기»가
  // 다시 건 창의 첫 초점을 빼앗지 않게, 돌려주기 직전에 이 값을 본다.
  const live = useRef(0);
  const busyFocus = useRef(null);
  const isTopRef = useRef(isTop);
  useLayoutEffect(() => {
    isTopRef.current = isTop;
  });

  useLayoutEffect(() => {
    if (!open) return undefined;
    const root = ref.current;
    if (!root || (modalOnly && !holdsModal(root))) return undefined;
    const back = openerOutside(root);
    // 연 단추가 다시 그려져 바뀌는 화면(목록이 0 → 1 이 되며 단추 자리가 바뀜)을 위해 이름표를 같이 기억한다
    const memo = rememberOpener(back, root);
    live.current += 1;
    focusInitial(root);
    // 목록을 불러온 뒤에야 입력칸을 그리는 창(팀 공통 태그 창 등) — 열 때 칸이 없어 창 자체에 둔 초점을, 칸이 나타나면 그리로 옮긴다.
    // 사용자가 먼저 무엇이든 누르거나 초점이 창 자체를 떠나면 그만둔다. 창이 첫 초점을 따로 정했으면(data-initial-focus="self") 하지 않는다.
    let watch = null;
    const stopWatch = () => {
      watch?.disconnect();
      watch = null;
      root.removeEventListener('keydown', stopWatch, true);
      root.removeEventListener('pointerdown', stopWatch, true);
    };
    const box = dialogBox(root);
    if (document.activeElement === box && !root.querySelector('[data-initial-focus="self"]') && typeof MutationObserver !== 'undefined') {
      watch = new MutationObserver(() => {
        if (document.activeElement !== box) {
          stopWatch();
          return;
        }
        const field = firstField(root);
        if (field) {
          field.focus({ preventScroll: true });
          stopWatch();
        }
      });
      watch.observe(root, { childList: true, subtree: true });
      root.addEventListener('keydown', stopWatch, true);
      root.addEventListener('pointerdown', stopWatch, true);
    }
    const st = { start: null, startLayer: null, lastInside: null, openers: new WeakMap() };
    // 창 뒤에 새 층이 붙는 순간 초점이 있던 창 안 칸을 그 층의 «연 칸»으로 적는다
    const layers = new MutationObserver((list) => {
      const at = document.activeElement;
      if (!root.contains(at)) return;
      for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1 && !st.openers.has(n)) st.openers.set(n, at);
    });
    layers.observe(document.body, { childList: true });
    // 키를 누른 «순간»의 초점 — 펼침 목록은 Tab 을 받자마자 닫혀 초점이 body 로 떨어지므로, 잡기 단계에서 먼저 적는다
    const onKeyCapture = (e) => {
      if (e.key !== 'Tab') return;
      st.start = document.activeElement;
      st.startLayer = layerOf(st.start);
    };
    const onFocusIn = (e) => {
      if (root.contains(e.target)) st.lastInside = e.target;
    };
    const onKey = (e) => {
      if (e.key !== 'Tab') return;
      const top = isTopRef.current ? isTopRef.current() : true;
      if (!top || !isLastModal(root)) return;
      trapTab(e, root, st);
    };
    if (root.contains(document.activeElement)) st.lastInside = document.activeElement;
    document.addEventListener('keydown', onKeyCapture, true);
    document.addEventListener('keydown', onKey);
    document.addEventListener('focusin', onFocusIn, true);
    return () => {
      layers.disconnect();
      document.removeEventListener('keydown', onKeyCapture, true);
      document.removeEventListener('focusin', onFocusIn, true);
      document.removeEventListener('keydown', onKey);
      stopWatch();
      live.current -= 1;
      if (!back && memo.chain.length === 0) return;
      // 커밋이 끝난 뒤에 돌려준다 — React 19 는 커밋 직후 그 전에 초점이 있던 칸(미리 그려 둔 창 안 칸)으로 초점을 되돌린다.
      queueMicrotask(() => {
        if (live.current > 0) return; // 곧바로 다시 걸렸다(StrictMode) — 창은 아직 떠 있다
        const at = document.activeElement;
        // 초점이 창 안(또는 갈 곳 없음)일 때만 — 화면이 닫으며 다른 곳에 준 초점은 그대로.
        const lost = !at || at === document.body || root.contains(at) || !at.isConnected;
        if (!lost) return;
        returnFocus(back, memo, root);
      });
    };
  }, [open, modalOnly, ref]);

  // 요청이 도는 동안(busy) 누른 단추가 잠기면 브라우저가 초점을 창 밖(body)으로 떨군다. 끝나고 창이 남았으면 창 안으로 돌려놓는다
  // — 누른 단추가 다시 풀렸으면 그 단추, 아니면 첫 입력칸, 없으면 창 자체.
  useLayoutEffect(() => {
    const root = ref.current;
    if (!open || !root) return;
    if (busy) {
      const at = document.activeElement;
      // 잠기는 순간 이미 body 로 떨어졌을 수 있다 — 그때는 창 자체를 표시로 둔다(끝나면 첫 입력칸 · 창 자체로)
      busyFocus.current = at && root.contains(at) ? at : root;
      // 기다리는 동안에도 창 밖으로 빠지지 않게 — 잠긴 단추에서 브라우저가 초점을 떨구면(한두 프레임 뒤) 창 자체로 받는다
      let frame = 0;
      const hold = () => {
        const now = document.activeElement;
        if (root.isConnected && (!now || now === document.body || now === root)) {
          const box = dialogBox(root);
          makeFocusable(box);
          box.focus({ preventScroll: true });
        }
        frame = requestAnimationFrame(hold);
      };
      frame = requestAnimationFrame(hold);
      return () => cancelAnimationFrame(frame);
    }
    const was = busyFocus.current;
    busyFocus.current = null;
    if (!was) return;
    queueMicrotask(() => {
      const at = document.activeElement;
      // 막(root) 자체는 초점 자리가 아니다 — 떨어진 것으로 본다
      if (!root.isConnected || (at && at !== document.body && at !== root && at.isConnected)) return;
      if (was !== root && was.isConnected && !was.disabled && root.contains(was)) {
        was.focus({ preventScroll: true });
        return;
      }
      const target = firstField(root) ?? dialogBox(root);
      if (target === dialogBox(root)) makeFocusable(target);
      target.focus({ preventScroll: true });
    });
  }, [busy, open, ref]);
}
