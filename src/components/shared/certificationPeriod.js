/**
 * 자격증 만료일이 발급일보다 앞인가 — 내 설정 › 자격증 추가와 어드민 HR 기록 자격증 창이 함께 쓴다
 * (pivit-work PW-3365 · 서버 `assertCertificationPeriod` 와 같은 판정).
 * 날짜 칸은 `YYYY-MM-DD` 를 보내지만 옛 줄은 `2020.03` 처럼 일이 없을 수 있어 그때는 연·월로 견준다.
 * 한쪽이 비었거나 못 읽는 값이면 막지 않는다.
 */
const certDateOf = (value) => {
  const m = /^(\d{4})[-./\s]?(\d{1,2})(?:[-./\s]?(\d{1,2}))?\.?$/.exec(String(value ?? '').trim());
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  const day = m[3] ? Number(m[3]) : null;
  if (day !== null && (day < 1 || day > 31)) return null;
  return { month: Number(m[1]) * 12 + month - 1, day };
};

export function certExpiresBeforeIssued({ issuedDate, expiryDate } = {}) {
  const issued = certDateOf(issuedDate);
  const expiry = certDateOf(expiryDate);
  if (!issued || !expiry) return false;
  if (expiry.month !== issued.month) return expiry.month < issued.month;
  if (issued.day === null || expiry.day === null) return false;
  return expiry.day < issued.day;
}
