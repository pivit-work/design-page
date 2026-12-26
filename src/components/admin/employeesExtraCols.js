/**
 * 전체 구성원 표에 더 켤 수 있는 직원 필드 열 (pivit-work PW-4306 · admin-spec §3.1-I).
 *
 * 어떤 열을 볼 수 있는지와 열 이름은 앱(서버)이 정해 넘긴다 — 여기는 묶음 차례와 열 폭, 복사 때 비우는 칸만 안다.
 * 새 열은 «보기만» 한다: 정렬 · 깔때기 · 표에서 고치기 · 한 번에 넣기가 없다.
 */

/** 묶음 차례 — `basic` 은 표에 처음부터 있던 열이다. */
export const COLUMN_GROUPS = ['basic', 'hr', 'work', 'pay', 'record'];

const EXTRA_WIDTH = 120;
const EXTRA_WIDTHS = {
  nationalId: 150, personalEmail: 190, addr1: 140, addr2: 150, ecName: 130, ecPhone: 150, bio: 240,
  expertise: 190, skillSet: 200, currentWorks: 240, userId: 130, managerId: 130, employmentTypeStartDate: 150,
  leaveHistory: 240, compPeriod: 190, contractHours: 190, targetBonusPeriod: 150, bankAccount: 130,
  insuranceProvider: 150, otherBenefits: 180, careerSummary: 240, trainingsSummary: 230,
};

export const extraColWidth = (id) => EXTRA_WIDTHS[id] ?? EXTRA_WIDTH;

/** 묶음 차례로 세운 새 열. 같은 묶음 안은 받은 순서 그대로다. */
export function orderExtraCols(columns) {
  return COLUMN_GROUPS.flatMap((g) => (columns || []).filter((c) => c.group === g));
}
