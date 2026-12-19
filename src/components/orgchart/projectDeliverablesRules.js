/** 프로젝트 상세 «결과물» 탭의 화면 규칙 (pivit-work PW-4001 · 정책 §4-4) — 서버도 같은 규칙으로 다시 막는다. */

export const GROUP_NAME_MAX = 40;
export const ITEM_NAME_MAX = 80;

const pad2 = (n) => String(n).padStart(2, '0');
/** 끝낸 시각(ISO) → 브라우저 로컬 날짜 `MM-DD`. */
export function doneDateText(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return `${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

/** 묶음 폼 화면 검증 — 칸별 문구 키(없으면 null). 서버도 같은 규칙으로 다시 막는다. */
export function validateGroupForm(form, groups) {
  const name = form.name.trim();
  const errors = { name: null, expected: null };
  if (name.length < 1 || name.length > GROUP_NAME_MAX) errors.name = 'form.errName';
  else if (groups.some((g) => g.name === name && g.id !== form.id)) errors.name = 'form.errDuplicate';
  const raw = String(form.expected ?? '').trim();
  let expectedCount = null;
  if (raw !== '') {
    const n = /^\d+$/.test(raw) ? Number(raw) : NaN;
    if (Number.isInteger(n) && n >= 1 && n <= 999) expectedCount = n;
    else errors.expected = 'form.errExpected';
  }
  return { name, expectedCount, errors, ok: !errors.name && !errors.expected };
}
