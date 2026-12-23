/** 수 옆 낱말 — 언어에 따라 수로 꼴이 바뀌면(1 seat · 2 seats) 앱이 함수로 넘긴다. 글자면 그대로 (pivit-work PW-3926). */
export function countWord(label, count) {
  return typeof label === 'function' ? label(count) : label;
}

/** 문장 안의 굵은 조각 — 언어마다 자리가 달라(앞 · 가운데) 찾아서 나눈다. 문장에 없으면 문장만 그린다 (pivit-work PW-3926). */
export function StrongIn({ text, strong }) {
  const at = strong ? text.indexOf(strong) : -1;
  if (at < 0) return text;
  return <>{text.slice(0, at)}<b>{strong}</b>{text.slice(at + strong.length)}</>;
}
