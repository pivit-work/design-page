/**
 * 동료 리뷰어 확정(EvalCyclePeerConfirmCanvas)과 그 패널 줄 부품(EvalPeerConfirmPanelGroup)이 함께 쓰는 판정·글 채우기.
 * 2026-12-09 — 패널 줄 부품을 파일당 하나로 떼면서 캔버스 파일 안에 있던 것을 옮겼다(값·뜻은 그대로).
 */

/** 배정 방식 → 라벨 키 */
export const MODE_KEY = {
  ai_recommend: 'modeAiRecommend',
  self_select: 'modeSelfSelect',
  leader_assign: 'modeLeaderAssign',
  hr_assign: 'modeHrAssign',
  unsolicited: 'modeUnsolicited',
  org_chart: 'modeOrgChart',
};

/**
 * 리더가 뺀 후보 — 확정·발송 대상이 아니다. `leader_rejected` 만 복원할 수 있다(§6.3.0).
 * PW-1845 — 퇴사로 빠진 리뷰어도 뺀 후보다(대체는 인사담당자가 진행 현황에서 넣는다).
 */
export const REMOVED = new Set(['leader_rejected', 'declined', 'reviewer_resigned', 'resigned_replaced']);
/** 확정·발송에 들어가는 후보 — 뺀 후보와 아직 채택하지 않은 자발적 신청을 뺀 나머지(§6.4). */
export const isKept = (n) => !REMOVED.has(n.status) && n.status !== 'pending_leader_review';

/** §6.3.2 — 이름 표기 원값(이름·닉네임·영문 닉네임·영문 이름) 중 하나라도 키워드를 품나. */
export const matchesName = (c, q) => {
  const needle = q.trim().toLowerCase();
  return (c.searchTerms ?? [c.name]).some((v) => v && String(v).toLowerCase().includes(needle));
};
export const SEARCH_MIN = 2;
export const SEARCH_MAX = 10;

/** 라벨의 `{{이름}}` 자리를 채운다. */
export const fill = (s, vars) => {
  let out = s == null ? '' : String(s);
  for (const k of Object.keys(vars)) out = out.replace(`{{${k}}}`, vars[k]);
  return out;
};

/** pivit-work PW-4482 — 채택된 자발적 리뷰어는 요청이 나간 뒤에는 뺄 수 없다(서버 `removeNominee`). */
export const canRemove = (n) =>
  isKept(n) && !(n.status === 'leader_approved' && n.requestState && n.requestState !== 'pending');
