import { useEffect, useRef } from 'react';

/**
 * AI 버튼의 `onAiClick`(소비자가 누름을 안내로 대신할지 묻는 자리 · pivit-work PW-3343) 을 감싼다.
 *
 * - 소비자가 한도가 풀렸나 다시 묻는 동안(Promise) **같은 버튼**(같은 인자 — 행 id · 'krs'+Objective 키 등)을 또 누르면
 *   그 누름은 버린다 — 기다리는 표시·겹침 막는 값은 묻기가 끝난 뒤에야 켜지므로, 안 버리면 풀린 직후 AI 가 두 번 불린다.
 *   같은 부품의 **다른** AI 버튼은 막지 않는다 — 소비자는 늦은 답을 오래(수 초) 기다릴 수 있어, 부품 하나로 막으면
 *   마법사 Step 2 를 누른 뒤 Step 3 [AI로 KR 추출] 첫 누름이 사라진다(pivit-work PW-3343 12-12).
 * - 묻는 사이 부품이 내려갔으면(창을 닫음) 그 누름은 멈춘다 — 닫힌 창이 AI 를 부르지 않게.
 * - `onAiClick` 이 없으면 `null` 을 돌려준다. 호출부는 `askAiClick && (await askAiClick(…))` 로 써서
 *   소비자가 없는 화면(데모 등)은 지금처럼 기다림 없이 바로 기다리는 표시를 켠다.
 *
 * 돌려주는 함수의 값이 true 면 «이 누름은 여기서 끝»이다.
 */
export function useAiClickGate(onAiClick) {
  const pending = useRef(new Set());
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  if (!onAiClick) return null;
  return async (...args) => {
    const key = JSON.stringify(args);
    if (pending.current.has(key)) return true;
    pending.current.add(key);
    try {
      const handled = await onAiClick(...args);
      return Boolean(handled) || !mounted.current;
    } finally {
      pending.current.delete(key);
    }
  };
}
