/**
 * «페이지 스크롤만 막은 휠» 표지 — 바깥(조직도 · 스쿼드 탭의 머리 줄 접기)이 페이지가 굴러가지 않게 preventDefault 만 한 휠을 적어 둔다.
 * 판 안 확대(usePanZoom · «한눈에» 무대 · «그림» 판)는 «막힌 휠 = 창을 접고 편 휠»로 읽어 확대하지 않는데, 이 표지가 붙은 휠은
 * 창을 움직이지 않았으므로 그대로 확대한다(pivit-work PW-3454 기획서 리뷰 · 기획 §5.1 «대상» — 창을 접고 편 휠과 0.28초 동안만 확대하지 않는다).
 */
const pageOnly = new WeakSet();

export function markPageOnlyWheel(e) {
  if (e && typeof e === 'object') pageOnly.add(e);
}

/** 창이 먼저 받아 «창을 움직이느라» 막은 휠인가 — 페이지 스크롤만 막은 휠은 아니다. */
export function isWheelTakenByChrome(e) {
  return !!e && e.defaultPrevented && !pageOnly.has(e);
}
