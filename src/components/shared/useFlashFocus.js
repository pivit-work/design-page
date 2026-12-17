import { useEffect, useRef, useState } from 'react';
import scrollToFocus from './scrollToFocus.js';

/** 건너온 줄을 짚는 강조가 머무는 시간 — 1on1 근거 발췌 «전문에서 보기» 강조와 같다. */
export const FLASH_MS = 1500;

/**
 * 다른 화면에서 «이 줄» 을 짚어 들어왔을 때 그 줄을 화면 가운데로 내리고 1.5초 강조한다
 * (pivit-work PW-1356 — 액션 아이템 화면에서 할 일 제목을 눌러 회의록·1on1 로 온 경우).
 *
 * - 줄은 `data-focus-key` 로 찾는다. 짚을 줄이 없으면(그 사이 지워짐) 내려가지도 강조하지도 않고
 *   바로 `onDone` 을 부른다.
 * - 한 번만 한다 — 끝나면 `onDone` 을 불러 호스트가 짚을 줄을 지우게 한다. 호스트가 같은 값을 계속
 *   넘겨도 다시 하지 않는다.
 * - 내려가기는 `scrollToFocus` 그대로라 사용자가 스크롤하면 멈춘다.
 * - `ready` 가 거짓이면(줄을 아직 불러오는 중) 기다린다.
 *
 * 돌려주는 값: `[containerRef, hitKey]` — 줄들을 품은 요소에 `ref` 로 달고, `hitKey` 와 같은 줄에 `is-hit` 를 붙인다.
 */
export default function useFlashFocus(focusKey, onDone, { ready = true } = {}) {
  const containerRef = useRef(null);
  const [hitKey, setHitKey] = useState(null);
  const doneRef = useRef(onDone);
  useEffect(() => {
    doneRef.current = onDone;
  }, [onDone]);
  const handledRef = useRef(null);

  useEffect(() => {
    if (focusKey == null || focusKey === '') {
      handledRef.current = null;
      return undefined;
    }
    const key = String(focusKey);
    if (!ready || handledRef.current === key) return undefined;
    handledRef.current = key;
    const rows = containerRef.current?.querySelectorAll('[data-focus-key]') ?? [];
    const el = Array.from(rows).find((r) => r.getAttribute('data-focus-key') === key);
    if (!el) {
      doneRef.current?.();
      return undefined;
    }
    setHitKey(key);
    const stopScroll = scrollToFocus(el);
    let finished = false;
    const id = setTimeout(() => {
      finished = true;
      setHitKey(null);
      doneRef.current?.();
    }, FLASH_MS);
    return () => {
      clearTimeout(id);
      // 끝나기 전에 걷히면(StrictMode 의 두 번 돌기 · 다른 줄로 바뀜) 다음에 다시 할 수 있게 둔다.
      if (!finished) {
        stopScroll();
        handledRef.current = null;
        setHitKey(null);
      }
    };
  }, [focusKey, ready]);

  return [containerRef, hitKey];
}
