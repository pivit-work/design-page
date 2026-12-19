/** 평가 근거 칸 «결과물» 블록의 문구 (pivit-work PW-4001) — `EvalDeliverablesEvidence.jsx` 와 두 캔버스의 DEFAULT_LABELS 가 쓴다. */

/** 두 캔버스의 DEFAULT_LABELS 에 펼쳐 넣는 기본 문구(앱이 labels 로 덮는다). */
export const DELIVERABLES_LABELS = {
  actDeliverablesTitle: '결과물',
  actDeliverablesEmpty: '없음',
  actDeliverablesLoadFailed: '결과물을 불러오지 못했습니다',
  actDeliverablesRetry: '다시 시도',
  actDeliverablesLoading: '결과물을 불러오는 중',
  // 자리 표시는 {{n}}·{{m}}. 함수를 넘기면 숫자를 받아 문장을 돌려준다.
  deliverablesDone: '끝낸 {{n}}건',
  deliverablesExpected: '예상 {{m}}건',
  deliverablesExpectedUnset: '예상 미정',
  deliverablesAi: 'AI 도움',
};

/** 문구 채우기 — 함수면 값을 넘겨 부르고, 글이면 `{{k}}`·`{k}` 를 바꾼다. */
export function sayLabel(label, vars = {}) {
  if (typeof label === 'function') return String(label(...Object.values(vars)) ?? '');
  let out = label == null ? '' : String(label);
  for (const [k, v] of Object.entries(vars)) {
    out = out.split(`{{${k}}}`).join(String(v)).split(`{${k}}`).join(String(v));
  }
  return out;
}

/** «끝낸 {n}건 / 예상 {m}건|예상 미정» — 정책 R-3 · O-1 문형. */
export function deliverableCountText(L, doneCount, expectedCount) {
  const done = sayLabel(L.deliverablesDone, { n: doneCount ?? 0 });
  const expected = expectedCount == null
    ? sayLabel(L.deliverablesExpectedUnset)
    : sayLabel(L.deliverablesExpected, { m: expectedCount });
  return `${done} / ${expected}`;
}
