import { useEffect, useState } from 'react';

/**
 * 긴 카드 목록을 나눠 그린다 — 처음 `first` 개를 곧바로, 나머지는 `step` 개씩 이어서.
 * 다 그려진 뒤의 모습은 한꺼번에 그린 것과 같다(순서·개수 그대로). 겉모양은 바꾸지 않는다.
 *
 * 왜 (2026-09-23 성능 점검): 구성원 3,000명 조직을 어드민으로 열면 매니저 「오늘 현황」·
 * 1on1 대시보드·자원 현황이 카드 수천 장을 한 번에 그려, 브라우저가 0.3초씩 여러 번 굳었다
 * (대부분 화면 밖 카드의 배치 계산). 먼저 한 화면 분량을 보여 주고 나머지는 잘게 나눠
 * 그리면 그동안에도 클릭·스크롤이 먹는다.
 *
 * 목록(배열)이 바뀌면(거르기·탭 전환) 처음부터 다시 나눠 그린다. 다만 이미 그린 앞부분이 그대로이고 뒤에만 붙었으면
 * (목록을 나눠 받아 이어 붙일 때 — pivit-work PW-3218) 그린 수를 지킨다 — 처음부터 다시 그리면 아래 카드가 잠깐 사라져
 * 내려 보던 자리가 위로 튄다. 같은 항목인지는 `id`(없으면 항목 그 자체)로 가른다.
 * 카드가 `first` 개 이하인 화면(대부분의 팀)은 예전과 똑같이 한 번에 그린다.
 */
const keyOf = (x) => (x !== null && typeof x === 'object' && 'id' in x ? x.id : x);

/** `prev` 의 앞 `n` 개가 `next` 의 앞 `n` 개와 같은 항목인가. */
function sameHead(prev, next, n) {
  if (next.length < n) return false;
  for (let i = 0; i < n; i += 1) if (keyOf(prev[i]) !== keyOf(next[i])) return false;
  return true;
}

export default function useProgressiveList(items, { first = 60, step = 120 } = {}) {
  const [state, setState] = useState({ items, shown: first });
  const drawn = Math.min(state.shown, state.items.length);
  const shown =
    state.items === items
      ? state.shown
      : drawn > first && sameHead(state.items, items, drawn)
        ? drawn
        : first;
  const total = items.length;
  // 다 그려 더 나눌 것이 없어도 지금 목록을 기억한다 — 옛 목록과 견주면 거르기를 풀었을 때 앞부분이 같다고 보고
  // 수천 장을 한 번에 그린다. 그리는 중에 맞춰 두어(React «이전 값에 맞춰 상태 고치기») 화면을 두 번 내지 않는다.
  // 같은 항목을 담은 새 배열(부르는 쪽 기본값 `= []` 처럼 그릴 때마다 새로 생기는 것)이면 상태를 바꾸지 않는다 —
  // 그리는 중에 상태를 바꾸면 다시 그리고, 다시 그릴 때 또 새 배열이 와 끝없이 돈다(pivit-work 평가 진행 현황 확인 창 · 12-18).
  if (shown >= total && state.items !== items && !(state.items.length === total && sameHead(state.items, items, total))) {
    setState({ items, shown });
  }
  useEffect(() => {
    if (shown >= total) return undefined;
    const id = setTimeout(() => setState({ items, shown: shown + step }), 0);
    return () => clearTimeout(id);
  }, [items, shown, total, step]);
  return shown >= total ? items : items.slice(0, shown);
}
