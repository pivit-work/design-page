/**
 * 초대 CSV 업로드의 순수 규칙 — 열 정의·파싱·칸 검증·발송 본문 (PW-212 → PW-902).
 *
 * 🔴 **두 초대 화면이 이 파일 한 벌을 쓴다** — 어드민 「구성원 초대」 창의 CSV 업로드 탭과
 * 온보딩 「구성원 초대」 단계의 CSV 탭. 기획서가 두 화면을 «같은 칸·같은 검증»으로 정했고
 * (`8. onboarding/screen-onboarding-invite.policy.md` 탭 4 · `J. Admin_관리자/
 * screen-admin-employees-invite.policy.md` §2-4), 따로 두었을 때 한쪽만 넓어졌다(PW-902 발단:
 * 온보딩 4칸 · 어드민 9칸).
 *
 * 컴포넌트에서 분리한 이유는 `inviteRules.js` 와 같다.
 *  1. 파싱·해석 규칙은 렌더 없이 단독으로 검증할 수 있어야 한다 — 500행짜리 파일의
 *     경계(500/501)를 브라우저를 띄워 확인할 수는 없다.
 *  2. 화면 파일이 컴포넌트만 export 해야 fast-refresh 가 온전히 동작한다.
 *
 * 🔴 파싱 단계에서 잡은 문제를 **행에 굳혀 두지 않는다.** 행은 파일 칸의 **글자 그대로**
 * (`row.values`)만 들고, 조직경로 해석·역할 해석·사유 문구는 렌더 때마다 다시 만든다 —
 * 표의 칸에서 고치면 그 즉시 사유가 사라져야 하기 때문이다.
 */

import { emailOk, jobPairIssue, nameHasEmail, normEmail, seenLeaderIdsOf } from './inviteRules.js';
import { resolveKoreanParticles } from '../shared/koreanParticle.js';
import { axisValueLabel } from './jobAxis.js';

/**
 * 금액 칸 — 정수와 세 자리 쉼표만 받는다. 서버 `normalizeSalary`(hr-cell.util)와 같은 판정 (pivit-work PW-1998).
 * 글자를 지우고 남은 숫자로 읽으면 `85000.50` 이 8,500,050 이 된다.
 */
export function isMoneyCellText(text) {
  return /^(\d+|[1-9]\d{0,2}(,\d{3})+)$/.test(String(text ?? '').trim());
}

/**
 * 어드민 창 CSV 1회 상한(§1). 서버 `BulkInviteDto` 의 `@ArrayMaxSize(500)` 과 같은 값이며,
 * 서버는 최종 방어로 그대로 남는다. 온보딩은 200 이다(기획서 탭 4) — `parseInviteCsv` 의
 * `maxRows` 로 넘긴다.
 */
export const INVITE_CSV_MAX_ROWS = 500;

/**
 * 초대 CSV 의 열 — **구성원 서랍·HR 기록 창에 나오는 필드 81열** (PW-2163 · 초대 정책서 탭 4 «2026-10-19 현행»).
 * 이름·순서는 기획서 표(`onboarding-app.jsx` `CSV_COLUMNS`)와 같다. 구성원 설정 › CSV 업로드의 템플릿도 이 목록이다.
 *
 *  · `templateHidden` 양식(템플릿)에서만 뺀 열 — 상급자(이메일)·조직장(예약)·계약 시작일·계약 종료일·초과근무
 *    수당. 화면에 없는 칸이라 양식에서 뺐지만 파일에 오면 종전대로 읽는다(David 2026-10-19 «계속 받아»).
 *  · `legacyHeaders` 옛 66열 양식의 열 이름(«이메일»·«조직경로»·«역할» … · 한국어·영어) — 옛 파일을 그대로 올려도
 *    같은 칸이다. `aliases` 와 달리 «양식 헤더»로 친다: 구성원 설정 › CSV 업로드의 양식 열 맞추기
 *    (`matchInviteTemplateColumns`)는 별칭은 안 보고 이것은 본다.
 *
 * (PW-902 때의 기준 — 아래 문단은 그때의 기록이다.)
 *
 * 기획서는 「구성원 관리에서 관리자가 입력·수정하는 인사 정보 칸 전부 + 직종 + 조직장」을
 * 받으라고 한다(64칸). 그중 **제품에 담을 칸이 아직 없는 25칸**(급여 유형·계좌·보험·교육 …)은
 * 여기 없다 — 받아도 가입 뒤 아무도 볼 수 없는 값이 되기 때문이다(2026-09-22 커트 결정 · PW-920).
 * 그 칸이 파일에 섞여 오면 「건너뛴 열」로 알린다.
 *
 * 열 속성:
 *  · `labelKey` 헤더·표 머리 문구의 라벨 키 — 헤더를 라벨로 받는 이유는 en 로케일에서 한국어
 *    헤더가 새지 않게 하기 위해서다. 파일 헤더는 라벨·`key`·`aliases` 어느 것으로 와도 알아본다
 *  · `option`  회사가 등록한 값만 받는 칸 — `fieldOptions` 의 키
 *  · `kind`    값 검사 종류(`email`·`date`·`fte`·`status`·`role`·`salary`·`leader`·`list`)
 *  · `masked`  🔒 표에서 값을 가린다(연봉 — 기획서 탭 4 T3 규칙)
 *  · `sticky`  표 왼쪽에 고정(이메일·이름 — 가로로 밀어도 누구 줄인지 보이게)
 *  · `width`   표 칸 폭(px)
 *  · `conditional: 'jobCategory'` 직종을 켠 회사만 받는다(PW-644) · `'legalEntity'` 법인이 둘 이상인 회사만(PW-3940)
 */
export const INVITE_CSV_COLUMNS = [
  // 신원
  { key: 'email', labelKey: 'csvColEmail', required: true, kind: 'email', sticky: true, width: 200, aliases: ['이메일*'], legacyHeaders: ['이메일', 'Email'] },
  { key: 'name', labelKey: 'csvColName', required: true, sticky: true, width: 110, aliases: ['이름*'] },
  { key: 'lastName', labelKey: 'csvColLastName', width: 80 },
  { key: 'nickname', labelKey: 'csvColNickname', width: 100 },
  { key: 'employeeCode', labelKey: 'csvColEmployeeCode', width: 100 },
  { key: 'birthDate', labelKey: 'csvColBirthDate', kind: 'date', width: 120 },
  { key: 'gender', labelKey: 'csvColGender', kind: 'gender', width: 80 },
  { key: 'maritalStatus', labelKey: 'csvColMaritalStatus', kind: 'marital', width: 90, legacyHeaders: ['결혼 여부'] },
  { key: 'nationality', labelKey: 'csvColNationality', width: 90 },
  // 81열 양식에서 더한 신원 칸 (PW-2163)
  { key: 'middleName', labelKey: 'csvColMiddleName', width: 90 },
  { key: 'nameEn', labelKey: 'csvColNameEn', width: 140 },
  { key: 'displayName', labelKey: 'csvColDisplayName', width: 120 },
  { key: 'nicknameEn', labelKey: 'csvColNicknameEn', width: 110 },
  { key: 'militaryService', labelKey: 'csvColMilitaryService', kind: 'military', width: 90 },
  { key: 'hasDisability', labelKey: 'csvColHasDisability', kind: 'bool', width: 90 },
  { key: 'disabilityInfo', labelKey: 'csvColDisabilityInfo', width: 120 },
  { key: 'isVeteranFamily', labelKey: 'csvColIsVeteranFamily', kind: 'bool', width: 110 },
  { key: 'tshirtSize', labelKey: 'csvColTshirtSize', width: 100 },
  // 연락
  { key: 'phone', labelKey: 'csvColPhone', width: 130 },
  { key: 'personalEmail', labelKey: 'csvColPersonalEmail', kind: 'email', width: 180 },
  { key: 'addressDetail', labelKey: 'csvColAddressDetail', width: 150 },
  { key: 'addressDistrict', labelKey: 'csvColAddressDistrict', width: 120, legacyHeaders: ['집 주소(동·구)', 'Home address (district)'] },
  { key: 'addressRegion', labelKey: 'csvColAddressRegion', width: 120 },
  { key: 'addressCountry', labelKey: 'csvColAddressCountry', width: 110 },
  { key: 'addressPostalCode', labelKey: 'csvColAddressPostalCode', width: 90 },
  { key: 'emergencyContactName', labelKey: 'csvColEmergencyName', width: 120 },
  { key: 'emergencyContactPhone', labelKey: 'csvColEmergencyPhone', width: 140, aliases: ['비상연락처 전화'] },
  { key: 'emergencyContactRelation', labelKey: 'csvColEmergencyRelation', width: 120 },
  // 직무
  { key: 'jobCategory', labelKey: 'csvColJobCategory', option: 'jobCategory', conditional: 'jobCategory', width: 110 },
  { key: 'jobFamily', labelKey: 'csvColJobFamily', option: 'jobFamily', width: 120 },
  // ⚠ 직렬이다 — 옛 어드민 템플릿의 `jobTitle` 키로 와도 알아본다(M5-b 승격 전 이름).
  { key: 'jobLadder', labelKey: 'csvColJobLadder', option: 'jobTitle', width: 120, aliases: ['jobTitle', 'job_title'] },
  { key: 'jobDuty', labelKey: 'csvColJobDuty', option: 'jobDuty', width: 120 },
  { key: 'jobLevel', labelKey: 'csvColJobLevel', option: 'jobLevel', width: 100, aliases: ['job_level'] },
  { key: 'jobRank', labelKey: 'csvColJobRank', option: 'jobRank', width: 100 },
  { key: 'jobPosition', labelKey: 'csvColJobPosition', option: 'jobPosition', width: 100 },
  // 조직 — «조직»·«조직장 여부»는 다른 인사 서비스(플렉스) 내보내기 열 이름이다(pivit-work PW-3675)
  { key: 'orgPath', labelKey: 'csvColOrgPath', width: 220, aliases: ['team', '팀', '소속팀', '조직'], legacyHeaders: ['조직경로', 'Team path'] },
  // 주 법인(pivit-work PW-3940 · admin-spec §3.2-F) — 법인이 둘 이상인 회사의 구성원 CSV 업로드만 받는다(초대 CSV 는 받지 않는다)
  { key: 'legalEntity', labelKey: 'csvColLegalEntity', conditional: 'legalEntity', width: 140 },
  { key: 'primaryPath', labelKey: 'csvColPrimaryPath', width: 160 },
  { key: 'squad', labelKey: 'csvColSquad', kind: 'list', width: 140 },
  { key: 'hrbpEmail', labelKey: 'csvColHrbp', kind: 'email', width: 190 },
  // 내부 추천인(pivit-work PW-3618 · 초대 정책 탭 4 «⑦ 더한 1열») — 틀린 값은 그 칸만 빼고 행은 보낸다(`inviteCsvNotes`)
  { key: 'referrerEmail', labelKey: 'csvColReferrer', kind: 'email', width: 190 },
  { key: 'managerEmail', labelKey: 'csvColManager', kind: 'email', width: 190, aliases: ['상급자'], templateHidden: true },
  { key: 'leader', labelKey: 'csvColLeader', kind: 'leader', width: 110, aliases: ['조직장', '조직장 여부'], templateHidden: true },
  // 고용
  { key: 'employmentType', labelKey: 'csvColEmploymentType', option: 'employmentType', width: 100 },
  { key: 'employmentStatus', labelKey: 'csvColEmploymentStatus', kind: 'status', width: 100, legacyHeaders: ['고용상태'] },
  { key: 'ftePercent', labelKey: 'csvColFte', kind: 'fte', width: 70 },
  { key: 'hireDate', labelKey: 'csvColHireDate', kind: 'date', width: 120 },
  { key: 'terminationDate', labelKey: 'csvColTerminationDate', kind: 'date', width: 120 },
  // 고용 일자 넷과 재입사 여부 (PW-920 · 코어 §1-3-g 33·36·37·39번).
  { key: 'serviceStartDate', labelKey: 'csvColServiceStartDate', kind: 'date', width: 120 },
  { key: 'firstHireDate', labelKey: 'csvColFirstHireDate', kind: 'date', width: 120 },
  { key: 'employmentTypeStartDate', labelKey: 'csvColEmploymentTypeStartDate', kind: 'date', width: 140 },
  { key: 'lastWorkingDate', labelKey: 'csvColLastWorkingDate', kind: 'date', width: 120 },
  { key: 'isRehire', labelKey: 'csvColIsRehire', kind: 'bool', width: 90 },
  { key: 'probationEndDate', labelKey: 'csvColProbationEndDate', kind: 'date', width: 120 },
  { key: 'leaveStartDate', labelKey: 'csvColLeaveStartDate', kind: 'date', width: 120 },
  { key: 'leaveEndDate', labelKey: 'csvColLeaveEndDate', kind: 'date', width: 120 },
  // 근무지
  { key: 'workCountry', labelKey: 'csvColWorkCountry', option: 'workCountry', width: 110 },
  { key: 'workLocation', labelKey: 'csvColWorkLocation', option: 'workLocation', width: 110, aliases: ['근무지'] },
  { key: 'workBuilding', labelKey: 'csvColWorkBuilding', option: 'workBuilding', width: 130 },
  // 층 · 자리 유형 — 83열 양식의 자리 묶음 «빌딩 · 층 · 책상 · 자리 유형» 순(pivit-work PW-2600 · 서버 `csv-upload-form.ts`).
  { key: 'workFloor', labelKey: 'csvColWorkFloor', kind: 'floor', width: 90, conditional: 'seat' },
  { key: 'workDesk', labelKey: 'csvColWorkDesk', width: 110 },
  { key: 'seatType', labelKey: 'csvColSeatType', kind: 'seatType', width: 100, conditional: 'seat' },
  { key: 'officePhone', labelKey: 'csvColOfficePhone', width: 120 },
  // 권한
  { key: 'role', labelKey: 'csvColRole', kind: 'role', width: 90, legacyHeaders: ['역할', 'Role'] },
  // 근태
  { key: 'workSchedule', labelKey: 'csvColWorkSchedule', option: 'workSchedule', codes: 'workSchedule', width: 110 },
  // 급여·보상 — 🔒
  { key: 'salary', labelKey: 'csvColSalary', kind: 'salary', masked: true, width: 110, aliases: ['연봉'], legacyHeaders: ['연봉 총액', 'Annual salary'] },
  /*
    급여 칸 여덟 (PW-920 · 코어 §1-3-g 분류 3). 전부 가장 민감한 등급이라 계좌·보너스는
    미리보기에서 가린다(`masked`). 급여 유형·지급 주기는 회사가 켠 값만 받는다.
  */
  { key: 'payType', labelKey: 'csvColPayType', option: 'payType', codes: 'payType', width: 100 },
  { key: 'payCycle', labelKey: 'csvColPayCycle', option: 'payCycle', codes: 'payCycle', width: 110 },
  /*
    계약 기간·초과근무 수당 (PW-920 재작업 · 코어 §1-3-g 53·65번). 구성원의 칸이 아니라
    보상 이력의 행이 된다 — 가입 확정 때 서버가 옮긴다. 수당은 가장 민감한 등급이라 가린다.
    화면(서랍·HR 기록)에 없는 칸이라 81열 양식에서 뺐다 — 파일에 오면 계속 받는다(PW-2163).
  */
  { key: 'contractStartDate', labelKey: 'csvColContractStartDate', kind: 'date', width: 120, templateHidden: true },
  { key: 'contractEndDate', labelKey: 'csvColContractEndDate', kind: 'date', width: 120, templateHidden: true },
  { key: 'overtimeAllowance', labelKey: 'csvColOvertimeAllowance', kind: 'salary', masked: true, width: 120, templateHidden: true },
  { key: 'contractOvertime', labelKey: 'csvColContractOvertime', kind: 'hours', width: 110 },
  { key: 'contractHoliday', labelKey: 'csvColContractHoliday', kind: 'hours', width: 110 },
  { key: 'contractNight', labelKey: 'csvColContractNight', kind: 'hours', width: 110 },
  { key: 'targetBonus', labelKey: 'csvColTargetBonus', kind: 'salary', masked: true, width: 110 },
  { key: 'targetBonusStart', labelKey: 'csvColTargetBonusStart', kind: 'date', width: 120, legacyHeaders: ['타겟 보너스 적용 시작', 'Target bonus start date'] },
  { key: 'targetBonusEnd', labelKey: 'csvColTargetBonusEnd', kind: 'date', width: 120, legacyHeaders: ['타겟 보너스 적용 종료', 'Target bonus end date'] },
  { key: 'bankName', labelKey: 'csvColBankName', width: 100 },
  { key: 'bankAccount', labelKey: 'csvColBankAccount', masked: true, width: 140, legacyHeaders: ['은행 계좌번호', 'Bank account number'] },
  // 복리후생 (분류 6) — 전부 가장 민감한 등급이다.
  { key: 'healthInsuranceProvider', labelKey: 'csvColHealthInsuranceProvider', width: 130 },
  { key: 'insurancePlanType', labelKey: 'csvColInsurancePlanType', width: 120 },
  { key: 'pensionContribution', labelKey: 'csvColPensionContribution', kind: 'salary', masked: true, width: 120 },
  { key: 'stockOptions', labelKey: 'csvColStockOptions', masked: true, width: 120 },
  { key: 'otherBenefits', labelKey: 'csvColOtherBenefits', kind: 'list', width: 160 },
  // 전문 분야·스킬 (PW-2163)
  { key: 'expertise', labelKey: 'csvColExpertise', kind: 'list', width: 160 },
  { key: 'skills', labelKey: 'csvColSkills', kind: 'list', width: 160 },
  { key: 'currentWorks', labelKey: 'csvColCurrentWorks', kind: 'list', width: 180 },
  // 기록
  { key: 'education', labelKey: 'csvColEducation', width: 160 },
  { key: 'certifications', labelKey: 'csvColCertifications', kind: 'list', width: 160, aliases: ['자격증'], legacyHeaders: ['자격증 및 면허', 'Certifications & licenses'] },
  { key: 'trainings', labelKey: 'csvColTrainings', kind: 'list', width: 160 },
];

/**
 * 이 회사가 받는 열 — 직종을 끈 회사는 직종 열이 없다(PW-644).
 * 층 · 자리 유형은 앱이 회사 자산을 켠 곳에서만 받는다(`seatFieldsEnabled` · pivit-work PW-2834). 기본은 받는다.
 */
export function inviteCsvColumns({ jobCategoryEnabled = false, seatFieldsEnabled = true, legalEntitiesEnabled = false } = {}) {
  return INVITE_CSV_COLUMNS.filter(
    (c) =>
      (c.conditional !== 'jobCategory' || jobCategoryEnabled) &&
      (c.conditional !== 'seat' || seatFieldsEnabled) &&
      (c.conditional !== 'legalEntity' || legalEntitiesEnabled),
  );
}

/**
 * 양식(템플릿)의 열 — 받는 열에서 `templateHidden` 다섯을 뺀 81열(직종을 끈 회사 80열 · PW-2163).
 * 템플릿 파일과 «업로드 양식 그대로»의 열이 이것이다.
 */
export function inviteTemplateColumns(opts = {}) {
  return inviteCsvColumns(opts).filter((c) => !c.templateHidden);
}

/**
 * 미리보기 표의 열 — 양식 열에, 양식에서 뺀 열은 파일에 값이 있을 때만 더한다(순서는 받는 열 순서).
 * 옛 66열 파일의 상급자·조직장 값이 표에서 사라지지 않게 하면서, 양식대로 만든 파일에는 빈 열을 늘어놓지 않는다.
 */
export function inviteStagingColumns(rows = [], opts = {}) {
  return inviteCsvColumns(opts).filter(
    (c) => !c.templateHidden || rows.some((r) => normalize(r.values?.[c.key])),
  );
}

/** 조직경로 구분자 — 계층은 `>`, 겸직 배열은 `|` (`org-snapshot-spec.md §3-A`). */
export const ORG_PATH_DEPTH_SEP = '>';
export const ORG_PATH_LIST_SEP = '|';

/** Excel 이 BOM 없는 UTF-8 CSV 의 한글을 깨뜨려 읽는다. */
export const CSV_BOM = '﻿';

/** 층 글자 수 상한 — 서버 `INPUT_LIMITS.memberWorkFloor` 와 같다(pivit-work PW-2600). */
export const WORK_FLOOR_MAX_LENGTH = 20;

/**
 * 자리 유형 — 저장 코드 4종 ↔ 화면 이름(서버 `hr-cell.util.ts` `SEAT_TYPE_LABELS` 와 같다 · pivit-work PW-2600).
 * 회사가 늘리지 않는다.
 */
export const SEAT_TYPE_CELL_LABELS = { desk: '책상', room: '개인실', hot_desk: '자유석', remote: '원격' };
export const SEAT_TYPE_CELL_LABELS_EN = { desk: 'Desk', room: 'Private office', hot_desk: 'Hot desk', remote: 'Remote' };

export const EMPLOYMENT_TYPE_EN = { 정규직: 'Full-time', 계약직: 'Contract', 인턴: 'Intern', 자문: 'Advisor' };

export const employmentTypeOfEnglish = (value) =>
  Object.keys(EMPLOYMENT_TYPE_EN).find((k) => fold(EMPLOYMENT_TYPE_EN[k]) === fold(value)) ?? null;

/** 칸 글자 → 선택지 이름. 회사 목록 글자가 먼저이고, 없으면 이름표 · 처음 넣어 준 이름의 영어(`optionNamesEn`)에서 찾는다(pivit-work PW-4581). */
const optionCellValue = (col, value, ctx) => {
  if (col.option === 'employmentType') return employmentTypeOfEnglish(value) ?? value;
  const list = ctx?.fieldOptions?.[col.option];
  if (optionKnown(value, list)) return value;
  const named = (table) => Object.entries(table?.[col.key] ?? {}).find(([, n]) => fold(n) === fold(value))?.[0];
  const en = named(ctx?.optionNamesEn);
  return named(ctx?.valueLabels) ?? (en && optionKnown(en, list) ? en : value);
};

/** 자리 유형 칸 글자 → 코드. 화면 이름·코드 둘 다 받는다(대소문자·공백 무시 · 서버와 같다). 못 읽으면 `null`. */
export function parseSeatTypeCell(value) {
  const t = fold(value);
  if (!t) return null;
  for (const [code, label] of Object.entries(SEAT_TYPE_CELL_LABELS)) {
    if (t === fold(code) || t === fold(label) || t === fold(SEAT_TYPE_CELL_LABELS_EN[code])) return code;
  }
  return null;
}

/** 책상을 받지 않는 자리 유형(자유석 · 원격). */
export const seatTypeRefusesDesk = (code) => code === 'hot_desk' || code === 'remote';

/**
 * 역할 코드값 ↔ 라벨 키 — 초대에 실을 수 있는 권한은 **둘뿐이다** (PW-847).
 *
 * 🔴 `manager` 를 되살리지 말 것. 매니저는 저장하는 등급이 아니라 «그 사람이 어떤
 * 조직의 장인가» 라는 관계라, 초대에 실어 보낼 것이 없다.
 */
export const ROLE_LABEL_KEY = {
  member: 'roleMember',
  admin: 'roleAdmin',
};

/**
 * 예전엔 권한이었지만 이제 아닌 값 — 파일에 적혀 오면 **알 수 없는 값이 아니라 «없어진
 * 값»으로** 따로 알린다. 「알 수 없는 역할」이라고만 하면 올린 사람은 오타를 찾는다.
 */
export const RETIRED_ROLE_LABEL_KEY = {
  manager: 'roleManager',
};

/**
 * 고용상태 코드값 ↔ 라벨 키. 파일에는 라벨(`재직`)로도 코드(`active`)로도 온다 — 서버는 코드만
 * 받는다. 라벨은 구성원 관리 화면의 재직상태와 같은 말이다.
 */
export const EMPLOYMENT_STATUS_LABEL_KEY = {
  active: 'csvStatusActive',
  probation: 'csvStatusProbation',
  on_leave: 'csvStatusOnLeave',
  terminated: 'csvStatusTerminated',
  pending: 'csvStatusPending',
  other: 'csvStatusOther',
};

/**
 * 고용상태 칸이 받는 글자 → 코드. 서버 `hr-cell.util.ts` 의 `EMPLOYMENT_STATUS_BY_TEXT` 와 같은 표다 —
 * 구성원 설정 › CSV 업로드가 이 표로 읽어, 따로 두었던 초대만 «leave»·«resigned»·다른 언어 라벨을 막았다
 * (PW-2103). 영어 라벨(「On Leave」)은 소문자·`_` 로 접어 이 표에서 찾는다.
 */
const EMPLOYMENT_STATUS_BY_TEXT = {
  재직: 'active',
  수습: 'probation',
  휴직: 'on_leave',
  퇴사: 'terminated',
  active: 'active',
  probation: 'probation',
  leave: 'on_leave',
  on_leave: 'on_leave',
  resigned: 'terminated',
  terminated: 'terminated',
};

/**
 * 이 파일이 쓰는 문구의 한국어 기본값. 화면은 `t()` 로 만든 라벨을 넘겨 덮는다.
 * 기본값을 여기 두는 이유: 두 화면이 같은 규칙을 쓰는데 라벨 한 벌이 빠지면 헤더를 못 알아본다.
 */
/**
 * 코드값으로 저장하는 칸 → 코드별 라벨 키 (PW-920 재작업).
 *
 * 급여 유형·지급 주기·근무 일정은 서버가 코드(`annual`·`monthly`·`fixed`)로 받지만, 어드민은
 * 화면에서 본 말(「연봉」「월 1회」「고정 근무」)로 적는다. 둘 다 받고 **코드로 바꿔 보낸다.**
 * 코드만 받던 때는 화면에 보이는 말로 적으면 「회사에 등록된 값이 아니에요」가 됐다.
 */
export const INVITE_CSV_CODE_LABEL_KEYS = {
  payType: { hourly: 'csvPayTypeHourly', monthly: 'csvPayTypeMonthly', annual: 'csvPayTypeAnnual' },
  payCycle: { monthly: 'csvPayCycleMonthly', biweekly: 'csvPayCycleBiweekly', weekly: 'csvPayCycleWeekly' },
  workSchedule: {
    fixed: 'csvWorkFixed',
    staggered: 'csvWorkStaggered',
    selective: 'csvWorkSelective',
    shift: 'csvWorkShift',
    flexible: 'csvWorkFlexible',
  },
};

/**
 * 근무 일정·지급 주기의 영어 화면 라벨 — 서버 `hr-cell.util.ts` 의 같은 이름 표와 같다. 영어 화면에서
 * 내려받은 명단을 올리면 이 글자가 온다(PW-2012). 화면 언어와 상관없이 받는다(PW-2103).
 */
const WORK_SCHEDULE_EN_LABELS = {
  fixed: 'Fixed hours',
  staggered: 'Staggered hours',
  selective: 'Selective hours',
  shift: 'Shift work',
  flexible: 'Flexible hours',
};
const PAY_CYCLE_EN_LABELS = {
  monthly: 'Monthly',
  biweekly: 'Every two weeks',
  weekly: 'Weekly',
};
const CODE_EN_LABELS = { workSchedule: WORK_SCHEDULE_EN_LABELS, payCycle: PAY_CYCLE_EN_LABELS };

export const INVITE_CSV_DEFAULT_LABELS = {
  csvColEmail: '업무 이메일',
  csvColName: '이름',
  csvColNickname: '닉네임',
  csvColEmployeeCode: '사번',
  csvColBirthDate: '생년월일',
  csvColGender: '성별',
  csvColMaritalStatus: '혼인 여부',
  csvColNationality: '국적',
  csvColPhone: '전화번호',
  csvColPersonalEmail: '개인 이메일',
  csvColAddressDetail: '집 주소(상세)',
  csvColAddressDistrict: '집 주소(시군구·동)',
  csvColAddressRegion: '집 주소(시·도)',
  csvColAddressCountry: '집 주소(국가)',
  csvColEmergencyName: '비상연락처 이름',
  csvColEmergencyPhone: '비상연락처 전화번호',
  csvColEmergencyRelation: '비상연락처 관계',
  csvColJobCategory: '직종',
  csvColJobFamily: '직군',
  csvColJobLadder: '직렬',
  csvColJobDuty: '직무',
  csvColJobLevel: '직급',
  csvColJobRank: '직위',
  csvColJobPosition: '직책',
  csvColOrgPath: '소속',
  csvColPrimaryPath: '주소속',
  csvColLegalEntity: '주 법인',
  csvColSquad: '스쿼드',
  csvColManager: '상급자(이메일)',
  csvColLeader: '조직장(예약)',
  csvColEmploymentType: '고용형태',
  csvColEmploymentStatus: '재직 상태',
  csvColFte: 'FTE',
  csvColHireDate: '입사일',
  csvColTerminationDate: '퇴사일',
  csvColWorkCountry: '근무지(국가)',
  csvColWorkLocation: '근무지(도시)',
  csvColRole: '권한',
  csvColLastName: '성',
  csvColAddressPostalCode: '집 주소(우편번호)',
  csvColServiceStartDate: '기산일',
  csvColFirstHireDate: '최초 입사일',
  csvColEmploymentTypeStartDate: '현 고용형태 시작일',
  csvColLastWorkingDate: '마지막 출근일',
  csvColIsRehire: '재입사 여부',
  csvColWorkSchedule: '근무 일정',
  csvColPayType: '급여 유형',
  csvColPayCycle: '급여 지급 주기',
  csvColContractOvertime: '포괄 계약 시간(초과)',
  csvColContractHoliday: '포괄 계약 시간(휴일)',
  csvColContractNight: '포괄 계약 시간(야간)',
  csvColTargetBonus: '타겟 보너스',
  csvColTargetBonusStart: '타겟 보너스 시작',
  csvColTargetBonusEnd: '타겟 보너스 종료',
  csvColBankName: '은행명',
  csvColBankAccount: '계좌번호',
  csvColHealthInsuranceProvider: '건강 보험 제공사',
  csvColInsurancePlanType: '보험 플랜 유형',
  csvColPensionContribution: '퇴직연금 기여금',
  csvColStockOptions: '주식 옵션',
  csvColOtherBenefits: '기타 복리후생',
  csvColTrainings: '수료한 교육 과정',
  // 81열 양식에서 더한 칸 (PW-2163)
  csvColMiddleName: '중간 이름',
  csvColNameEn: '영문명',
  csvColDisplayName: '표시 이름',
  csvColNicknameEn: '영어 닉네임',
  csvColMilitaryService: '병역',
  csvColHasDisability: '장애 여부',
  csvColDisabilityInfo: '장애 정보',
  csvColIsVeteranFamily: '보훈 대상 여부',
  csvColTshirtSize: '티셔츠 사이즈',
  csvColHrbp: '담당 HRBP(이메일)',
  csvColReferrer: '내부 추천인(이메일)',
  csvColProbationEndDate: '수습 종료일',
  csvColLeaveStartDate: '휴직 시작일',
  csvColLeaveEndDate: '휴직 종료일',
  csvColWorkBuilding: '근무 위치(빌딩)',
  csvColWorkFloor: '층',
  csvColWorkDesk: '근무 위치(책상)',
  csvColSeatType: '자리 유형',
  csvColOfficePhone: '사무실 전화',
  csvColExpertise: '업무 전문 분야',
  csvColSkills: '스킬셋',
  csvColCurrentWorks: '수행 중인 주요 업무',
  csvColEducation: '학력',
  csvErrHrbpUnknown: '담당 HRBP ‘{value}’ 은(는) 이 회사의 재직 구성원이 아닙니다',
  // 내부 추천인 — 그 칸만 오류 · 행은 보낸다(pivit-work PW-3618 · 초대 정책 탭 4 «⑦» 사유 칩 문구 그대로)
  csvNoteReferrerUnknown: '내부 추천인: 구성원이 아닌 이메일',
  csvNoteReferrerResigned: '내부 추천인: 퇴사한 구성원',
  csvNoteReferrerSelf: '내부 추천인: 자기 자신',
  csvErrMilitary: '병역은 군필·미필·면제·복무중·해당없음 중 하나로 적어 주세요',
  // 층 · 자리 유형 (pivit-work PW-2600 · 서버 `hr-cell.util.ts` 와 같은 문구)
  csvErrSeatType: '자리 유형은 책상·개인실·자유석·원격 중 하나로 적어 주세요',
  csvErrWorkFloorTooLong: '층은 {max}자까지 적어 주세요',
  // 학력 — 학교명 한도(120자)를 넘으면 그 칸만 넣지 않고 초대는 보낸다(admin-spec §3.1-B ⑬ · pivit-work PW-2714)
  csvNoteEducationTooLong: '학력은 {max}자까지 적어 주세요',
  csvErrSeatDeskNotAccepted: '자유석 · 원격이면 책상 칸을 비워 주세요',
  csvColContractStartDate: '계약 시작일',
  csvColContractEndDate: '계약 종료일',
  csvColOvertimeAllowance: '초과근무 수당',
  csvPayTypeHourly: '시급',
  csvPayTypeMonthly: '월급',
  csvPayTypeAnnual: '연봉',
  csvPayCycleMonthly: '월 1회',
  csvPayCycleBiweekly: '격주',
  csvPayCycleWeekly: '주 1회',
  csvWorkFixed: '고정 근무',
  csvWorkStaggered: '시차 근무',
  csvWorkSelective: '선택적 근무',
  csvWorkShift: '교대 근무',
  csvWorkFlexible: '유연 근무',
  csvColSalary: '연봉',
  csvColCertifications: '자격증',
  csvColStatus: '상태',
  roleMember: '멤버',
  roleAdmin: '어드민',
  roleManager: '매니저',
  csvStatusActive: '재직',
  csvStatusProbation: '수습',
  csvStatusOnLeave: '휴직',
  csvStatusTerminated: '퇴사',
  csvStatusPending: '대기',
  csvStatusOther: '기타',
  csvSampleName: '홍길동',
  csvSampleGender: '남성',
  csvSampleMaritalStatus: '기혼',
  csvSampleSeatType: '책상',
  csvSampleEmploymentType: '정규직',
  csvChoiceLang: 'ko',
  csvErrEmpty: '내용이 없는 파일이에요.',
  csvErrNoRows: '헤더만 있고 읽을 행이 없어요.',
  csvErrMissingColumns: '필수 열이 없어요: {columns}',
  csvErrTooManyRows: '{count}행이라 올릴 수 없어요. 한 번에 최대 {max}행까지 가능합니다. 파일을 나눠 올려주세요.',
  errInvalidEmail: '유효하지 않은 이메일',
  errPersonalEmail: '회사 이메일로 초대해 주세요. {domain}은(는) 개인 메일입니다.',
  errAlreadyMember: '이미 멤버입니다',
  errTerminatedMember: '퇴사한 구성원에게는 초대를 보낼 수 없어요',
  errPendingInvite: '초대 대기 중',
  // [PW-1331 · V5] 가입 전 구성원은 «이미 멤버»로 막고, 다시 보내는 곳을 알려 준다
  csvNoteUnjoinedMember: '가입 전 구성원이에요. 전체 구성원 탭에서 ‘초대 보내기’로 보내세요',
  /* 재입사(PW-1355 · 초대 V17) — 명부의 퇴사자 이메일 행. 칩 말풍선이 권한 칸을 무시한다고 알린다. */
  rehireBadge: '재입사',
  csvNoteRehire: '이전에 퇴사한 구성원이에요. 재입사 초대로 보냅니다. 권한 칸은 무시하고 멤버로 보냅니다',
  errRehireHireDate: '재입사는 새 입사일이 필요해요',
  errDuplicate: '이 발송에 중복된 이메일이에요',
  errName: '이름을 입력해주세요',
  errNameTooLong: '이름은 {max}자까지 입력할 수 있어요',
  errNameEmail: '이름에 이메일 주소를 넣을 수 없어요. 실명을 입력해주세요',
  errPrimaryTeam: '주 소속을 지정해주세요',
  csvErrUnknownRole: "'{value}'은(는) 알 수 없는 역할이에요",
  csvErrRoleManagerRetired: "'{value}'은(는) 이제 권한 값이 아니에요. 조직장으로 지정되면 자동으로 매니저가 됩니다. 멤버나 어드민으로 고쳐 주세요",
  csvErrUnknownOption: "{column} '{value}'은(는) 회사에 등록된 값이 아니에요",
  // 고용형태는 회사가 등록하는 값이 아니라 시스템 고정값이다(PW-1299 · V15) — 「등록된 값이 아니에요」로는
  // 고칠 곳이 없어, 받는 값을 그대로 알려 준다.
  csvErrEmploymentType: '고용형태는 {choices} 중 하나로 적어 주세요',
  // 성별도 고정값이다(PW-1332 · 초대 정책서 §2-4) — 받는 라벨을 그대로 알려 준다.
  csvErrGender: '성별은 남성·여성·기타·밝히지 않음 중 하나로 적어 주세요',
  // 결혼 여부도 고정값이다 — 미리보기가 «정상»인데 [발송]에서 서버가 막지 않게 같은 표로 거른다 (PW-1935).
  csvErrMarital: '혼인 여부는 미혼·기혼·기타 중 하나로 적어 주세요',
  csvErrOrgPathNotFound: "조직경로 '{path}'을(를) 찾을 수 없습니다",
  csvErrOrgNameAmbiguous: '같은 이름의 조직이 여럿이에요. 전체 경로로 적어 주세요',
  csvErrLadderNeedsFamily: '직군을 함께 지정해주세요',
  csvErrJobPair: '직군에 없는 직렬입니다',
  csvErrDutyNeedsLadder: '직렬을 함께 지정해주세요',
  csvErrDutyPair: '직렬에 없는 직무입니다',
  csvErrDate: "{column}은(는) YYYY-MM-DD 로 적어 주세요 ('{value}')",
  csvErrEmailFormat: "{column} '{value}'은(는) 이메일 형식이 아니에요",
  // 고용상태도 고정값이다 — 구성원 설정 › CSV 업로드와 같은 문구로 받는 값을 알려 준다(PW-2103).
  csvErrStatus: '고용상태는 재직·수습·휴직·퇴사 중 하나로 적어 주세요',
  csvErrStatusNotInvitable: "초대에는 고용상태 '{value}'을(를) 쓸 수 없어요",
  csvErrFte: 'FTE 는 1~100 사이 정수로 적어 주세요',
  csvErrBool: '{column} 칸은 예/아니오로 적어 주세요. ‘{value}’은(는) 읽을 수 없습니다',
  csvErrHours: '{column} 칸은 시간(숫자)으로 적어 주세요. ‘{value}’은(는) 읽을 수 없습니다',
  csvErrSalary: '금액은 소수점·단위 없는 정수로 적어 주세요',
  csvErrMoney: '{column} 칸은 소수점·단위 없는 정수로 적어 주세요',
  csvErrUnknownChoice: "{column} '{value}'은(는) 쓸 수 없는 값이에요. {choices} 중에서 적어 주세요",
  csvErrContractNeedsStart: '계약 종료일을 적었으면 계약 시작일도 적어 주세요',
  csvErrContractOrder: '계약 종료일이 시작일보다 앞설 수 없어요',
  csvErrLeaveOrder: '휴직 종료일은 시작일보다 앞설 수 없습니다',
  csvErrManagerUnknown: "상급자 '{value}'은(는) 회사에도 이 파일에도 없는 사람이에요",
  csvErrManagerSelf: '자기 자신을 상급자로 둘 수 없어요',
  csvErrLeaderFormat: '조직장은 조직경로와 같은 개수의 Y/N 을 | 로 이어 적어 주세요',
  csvErrLeaderNoOrg: '조직장은 소속을 지정한 행에만 쓸 수 있어요',
  csvErrLeaderCount: '조직경로와 조직장 열의 개수가 달라요',
  csvErrTooLong: '{column} 칸은 {max}자까지 적을 수 있어요',
  csvErrTooManyItems: '{column} 칸은 {max}개까지 적을 수 있어요',
  csvErrItemTooLong: '{column} 칸의 값 하나는 {max}자까지 적을 수 있어요',
  csvErrSquadUnknown: "스쿼드 '{value}'을(를) 찾을 수 없어요",
  csvErrEmployeeCodeTaken: "사번 '{value}'은(는) 이미 다른 구성원이 쓰고 있어요",
  csvErrEmployeeCodeUsedBefore: "사번 '{value}'은(는) 전에 다른 구성원이 쓰던 사번이라 다시 쓸 수 없어요",
  csvNoteManagerIgnored: '조직장이 상급자가 됩니다. 적은 상급자는 쓰지 않습니다',
  csvNoteLeaderReplace: '교체 예정 · ‘{name}’님',
};

const normalize = (v) => String(v ?? '').trim();

/** 공백·대소문자 차이로 열·옵션을 못 찾는 일이 없게 한다. */
const fold = (v) => normalize(v).toLowerCase().replace(/\s+/g, '');

/** 헤더 비교용 — 필수 표시(`*`)와 밑줄도 뺀다(`이메일*` · `job_level` 도 알아본다). */
const foldHeader = (v) => fold(v).replace(/[*_]/g, '');

/**
 * 조직경로 비교용 정규화 — 구분자 주변 공백과 대소문자를 없앤다.
 *
 * 화면 표기는 `›`(U+203A)이고 파일 표기는 `>` 라 서로 다르다(`orgTree.js`
 * `ORG_PATH_SEP` 주석). 화면에서 본 경로를 그대로 붙여 넣는 실수가 잦아 **둘 다 받는다**.
 */
const foldPath = (v) =>
  String(v ?? '')
    .replace(/›/g, ORG_PATH_DEPTH_SEP)
    .split(ORG_PATH_DEPTH_SEP)
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean)
    .join('>');

/** `{n}` 자리 치환 — `inviteRules.fmt` 와 같은 규칙. */
// 채운 뒤 「'{value}'은(는)」 같은 괄호 꼴 조사를 받침에 맞춘다 (PW-2259).
function fmtCsv(template, vars) {
  return resolveKoreanParticles(
    String(template ?? '').replace(/\{(\w+)\}/g, (m, k) =>
      vars[k] === undefined || vars[k] === null ? m : String(vars[k]),
    ),
  );
}

const withDefaults = (labels) => ({ ...INVITE_CSV_DEFAULT_LABELS, ...(labels || {}) });

/** `|` 로 이은 여러 값 → 배열(빈 칸은 뺀다). */
const splitList = (v) => normalize(v).split(ORG_PATH_LIST_SEP).map(normalize).filter(Boolean);

/**
 * CSV 텍스트 → 2차원 배열.
 *
 * 따옴표 안의 콤마·줄바꿈·이스케이프된 따옴표(`""`)를 처리한다. 라이브러리를 들이지
 * 않는 이유는 이 파일이 다루는 문법이 RFC 4180 그대로이고, design-page 에 파서
 * 의존성을 추가하는 판단이 따로 필요하기 때문이다.
 */
export function parseCsv(text) {
  // 줄바꿈을 LF 하나로 맞춘다 — CRLF(윈도 엑셀)와 CR 만 쓰는 파일(맥 엑셀 «CSV» 저장)이 있다.
  // CR 을 버리기만 하면 CR 파일은 통째로 한 줄이 돼 «필수 열이 없어요»로 거부됐다. 따옴표 칸 안의 CRLF 도 LF 가 된다.
  const src = String(text ?? '').replace(/^﻿/, '').replace(/\r\n?/g, '\n');
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  let i = 0;

  const endField = () => { row.push(field); field = ''; };
  const endRow = () => { endField(); rows.push(row); row = []; };

  while (i < src.length) {
    const c = src[i];
    if (quoted) {
      if (c === '"') {
        if (src[i + 1] === '"') { field += '"'; i += 2; continue; }
        quoted = false; i += 1; continue;
      }
      field += c; i += 1; continue;
    }
    if (c === '"') { quoted = true; i += 1; continue; }
    if (c === ',') { endField(); i += 1; continue; }
    if (c === '\n') { endRow(); i += 1; continue; }
    field += c; i += 1;
  }
  // 마지막 줄에 개행이 없어도 한 행이다. 빈 문자열 입력은 행 0개.
  if (field !== '' || row.length > 0) endRow();

  // 완전히 빈 행(엑셀이 파일 끝에 남기는 것)은 버린다.
  return rows.filter((r) => r.some((cell) => normalize(cell) !== ''));
}

/**
 * 템플릿 예시 줄 — 파일만 보고 무엇을 넣어야 하는지 알 수 있어야 한다(기획서 탭 4 ·
 * PW-721 발단이 「설명이 하나도 없다」였다). 🔒 연봉 칸은 비운다 — 예시 값이 실제 급여처럼
 * 읽히지 않게.
 *
 * 🔴 회사 목록에서 고르는 칸은 **새 회사의 기본 목록 안의 값**만 쓴다 (PW-1270). 새 회사가
 * 양식을 고치지 않고 올리면 예시 줄부터 「등록되지 않은 값」으로 막혔다. 기본 목록이 없는
 * 칸(직렬·직무)과 회사에 그 사람·조직이 있어야 하는 칸(상급자·조직경로)은 비운다. 조직장 칸도
 * 비운다 — 조직경로와 같은 개수로 적어야 해서, 조직경로가 비면 혼자 막힌다.
 *
 * 국가 칸(국적·집 주소 국가·근무지 국가)은 언어와 관계없이 한글 이름으로 적는다 (PW-2031 · 기획서
 * §3.1-B). 저장된 값이 한글 이름이라, 코드(KR)로 두면 그대로 올린 파일이 같은 나라를 «바뀜»으로 잡았다.
 */
const TEMPLATE_SAMPLE = {
  email: 'hong@example.com',
  nickname: '길동',
  employeeCode: 'EMP001',
  birthDate: '1990-01-15',
  gender: '남성',
  maritalStatus: '기혼',
  nationality: '대한민국',
  phone: '010-1234-5678',
  personalEmail: 'hong@gmail.com',
  addressDetail: '101동 1001호',
  addressDistrict: '역삼동',
  addressRegion: '서울특별시',
  addressCountry: '대한민국',
  emergencyContactName: '홍부모',
  emergencyContactPhone: '010-9876-5432',
  emergencyContactRelation: '부모',
  jobFamily: '개발',
  jobLevel: 'Senior',
  jobRank: '대리',
  jobPosition: '팀원',
  employmentType: '정규직',
  ftePercent: '100',
  hireDate: '2026-10-01',
  workCountry: '대한민국',
  workLocation: '서울',
  workFloor: '3층',
  seatType: '책상',
  certifications: '정보처리기사',
};

/**
 * 코드값 칸의 예시 — **라벨로** 적어 둔다 (PW-920 재작업). 템플릿을 연 사람이 「연봉」「월 1회」
 * 처럼 화면에서 본 말로 적으면 된다는 것을 예시 행에서 바로 본다.
 */
const TEMPLATE_SAMPLE_CODE = { payType: 'annual', payCycle: 'monthly', workSchedule: 'fixed' };

const TEMPLATE_SAMPLE_LABEL_KEYS = {
  gender: 'csvSampleGender',
  maritalStatus: 'csvSampleMaritalStatus',
  seatType: 'csvSampleSeatType',
  employmentType: 'csvSampleEmploymentType',
};

/**
 * 템플릿 CSV 텍스트 — BOM + 헤더 + 예시 1행. 직종을 켠 회사면 직종 열이 든다.
 * `opts.valueLabels`(`{ 칸 키: { 저장값: 이름 } }`)를 넘기면 예시 줄의 선택지 값을 회사가 바꾼 이름으로 적는다 —
 * [직책] 탭에서 «팀원»의 이름을 «CEO»로 바꾼 회사에서 예시 «팀원»은 «CEO»로 저장된다(조직 설정 정책 §4-4 · E9).
 * 예시로 고른 값(저장값)은 그대로다.
 */
export function buildInviteTemplateCsv(labels = {}, opts = {}) {
  const l = withDefaults(labels);
  const columns = inviteTemplateColumns(opts);
  const header = columns.map((c) => l[c.labelKey] || c.key);
  const sample = columns.map((c) => {
    if (c.masked) return '';
    if (c.key === 'name') return l.csvSampleName;
    if (c.key === 'role') return l.roleMember;
    if (c.key === 'employmentStatus') return l.csvStatusActive;
    if (c.codes) return codeLabel(c.codes, TEMPLATE_SAMPLE_CODE[c.key], l);
    if (TEMPLATE_SAMPLE_LABEL_KEYS[c.key]) return l[TEMPLATE_SAMPLE_LABEL_KEYS[c.key]];
    return axisValueLabel(opts.valueLabels, c.key, TEMPLATE_SAMPLE[c.key]) ?? '';
  });
  const esc = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return `${CSV_BOM + [header, sample].map((r) => r.map(esc).join(',')).join('\r\n')}\r\n`;
}

/**
 * 조직 트리 → 경로 조회 맵.
 *
 * 전체 경로(`개발본부 > 프론트엔드팀`)와 **말단 이름만**(`프론트엔드팀`) 둘 다 받는다.
 * 이름 단독은 그 이름이 조직 안에서 유일할 때만 허용한다 — 동명이팀이 있으면 어느
 * 쪽인지 알 수 없으므로 전체 경로를 요구해야 한다.
 */
export function buildOrgPathIndex(orgTree = []) {
  const byPath = new Map();
  const nameCount = new Map();
  for (const e of orgTree) {
    byPath.set(foldPath((e.pathNames || [e.name]).join(ORG_PATH_DEPTH_SEP)), e.id);
    const n = foldPath(e.name);
    nameCount.set(n, (nameCount.get(n) || 0) + 1);
  }
  const byName = new Map();
  for (const e of orgTree) {
    const n = foldPath(e.name);
    if (nameCount.get(n) === 1 && !byPath.has(n)) byName.set(n, e.id);
  }
  return { byPath, byName, nameCount };
}

export const lookupOrgPath = (index, raw) => {
  const k = foldPath(raw);
  if (!k) return null;
  return index.byPath.get(k) ?? index.byName.get(k) ?? null;
};

/** 역할 라벨/코드 → 코드값. 빈 값은 `member`, 모르는 값은 `null`(호출부가 오류로 세운다). */
export function resolveRole(raw, labels = {}) {
  const l = withDefaults(labels);
  const v = normalize(raw);
  if (!v) return 'member';
  const folded = fold(v);
  for (const code of Object.keys(ROLE_LABEL_KEY)) {
    if (folded === code) return code;
    if ([l, INVITE_CSV_DEFAULT_LABELS].some((x) => fold(x[ROLE_LABEL_KEY[code]]) === folded)) return code;
  }
  return null;
}

/** 없어진 권한 값(`매니저`·`manager`)인지 — 맞으면 그 코드값, 아니면 `null`. */
export function retiredRole(raw, labels = {}) {
  const l = withDefaults(labels);
  const folded = fold(raw);
  if (!folded) return null;
  for (const code of Object.keys(RETIRED_ROLE_LABEL_KEY)) {
    if (folded === code) return code;
    if ([l, INVITE_CSV_DEFAULT_LABELS].some((x) => fold(x[RETIRED_ROLE_LABEL_KEY[code]]) === folded)) return code;
  }
  return null;
}

/** 고용상태 라벨/코드 → 코드값. 빈 값은 `''`, 모르는 값은 `null`. */
export function resolveEmploymentStatus(raw, labels = {}) {
  const l = withDefaults(labels);
  const v = fold(raw);
  if (!v) return '';
  const t = normalize(raw);
  const known = EMPLOYMENT_STATUS_BY_TEXT[t] ?? EMPLOYMENT_STATUS_BY_TEXT[t.toLowerCase().replace(/[\s-]+/g, '_')];
  if (known) return known;
  for (const [code, key] of Object.entries(EMPLOYMENT_STATUS_LABEL_KEY)) {
    if (v === fold(code) || v === fold(l[key])) return code;
  }
  return null;
}

/** 코드 → 화면 라벨. 라벨이 없으면 코드 그대로. */
const codeLabel = (group, code, l) =>
  (code && (l[INVITE_CSV_CODE_LABEL_KEYS[group]?.[code]] || INVITE_CSV_DEFAULT_LABELS[INVITE_CSV_CODE_LABEL_KEYS[group]?.[code]])) || code || '';

/**
 * 코드값 칸의 적힌 값 → 코드 (PW-920 재작업). 코드(`annual`)·화면 라벨(`연봉`)·한국어 기본
 * 라벨 셋 다 받는다 — 영어 화면을 쓰는 어드민이 한국어 파일을 올리는 일도 있다.
 * 모르는 값이면 `null`.
 */
export function resolveCodeCell(group, raw, labels = {}) {
  const l = withDefaults(labels);
  const v = fold(raw);
  if (!v) return null;
  for (const [code, key] of Object.entries(INVITE_CSV_CODE_LABEL_KEYS[group] || {})) {
    if (v === fold(code) || v === fold(l[key]) || v === fold(INVITE_CSV_DEFAULT_LABELS[key])) return code;
    if (v === fold(CODE_EN_LABELS[group]?.[code])) return code;
  }
  return null;
}

/** 옵션 목록에 있는 값인지 — 빈 값은 항상 통과(전부 선택 필드다). */
export const optionKnown = (value, list) =>
  !normalize(value) || (Array.isArray(list) && list.some((o) => fold(o) === fold(value)));

/** 등록된 표기로 바꾼다 — 대소문자·공백만 다르게 적힌 값을 회사의 표기로 보낸다. */
const canonicalOption = (value, list) =>
  (Array.isArray(list) && list.find((o) => fold(o) === fold(value))) || normalize(value);

/**
 * 초대 CSV 병역 칸이 받는 글자 — 화면 선택지 5종만(초대 정책 탭 4 «고정 값 칸» · pivit-work PW-3876). «만기전역»·«비대상»·
 * 코드 같은 별칭은 받지 않는다. 서버 `parseInviteMilitaryCell` 과 같은 표다.
 */
export const INVITE_MILITARY_CHOICES = ['군필', '미필', '면제', '복무중', '해당없음'];
export const INVITE_MILITARY_CHOICES_EN = ['Completed', 'Not completed', 'Exempted', 'Serving', 'Not applicable'];
export const isInviteMilitaryChoice = (s) => {
  const v = String(s ?? '').trim().replace(/\s+/g, ' ');
  return INVITE_MILITARY_CHOICES.includes(v.replace(/\s+/g, '')) || INVITE_MILITARY_CHOICES_EN.includes(v);
};

/** 병역 칸 글자 → 코드 — 서버 `military-service.ts` 의 표 + 코드 (PW-2163). */
const MILITARY_BY_TEXT = Object.fromEntries(
  [
    ['군필', 'completed'], ['필', 'completed'], ['만기전역', 'completed'], ['미필', 'unfulfilled'], ['면제', 'exempted'],
    ['복무중', 'serving'], ['복무', 'serving'], ['해당없음', 'not_applicable'], ['비대상', 'not_applicable'],
    ['completed', 'completed'], ['unfulfilled', 'unfulfilled'], ['exempted', 'exempted'], ['serving', 'serving'],
    ['not_applicable', 'not_applicable'],
    // 영어 화면의 선택지 말(Not completed·Not applicable) — 띄어쓰기를 지운 소문자로 찾는다
    ['notcompleted', 'unfulfilled'], ['notapplicable', 'not_applicable'],
  ],
);

/**
 * 예/아니오 칸을 읽는다 (PW-920). 모르는 값은 `null` — **거짓으로 읽지 않는다.**
 * 「예」라고 쓰려다 오타가 난 행을 조용히 「아니오」로 저장하면 아무도 못 알아챈다.
 */
export function parseBoolCell(value) {
  const v = String(value ?? '').trim().toLowerCase();
  if (!v) return null;
  if (['y', 'yes', 'true', '1', '예', 'o'].includes(v)) return true;
  if (['n', 'no', 'false', '0', '아니오', '아니요', 'x'].includes(v)) return false;
  return null;
}

/**
 * 초대 CSV 의 예/아니오 칸(장애 여부·보훈 대상 여부·재입사 여부)을 읽는다 — `예`·`아니오`(영어 화면 `Yes`·`No`, 대소문자 그대로)만 받는다.
 * 초대 정책 탭 4 «고정 값 칸»이 «예·아니오, 그 밖의 값이면 오류 행»으로 정했다(pivit-work PW-3876). `Y`·`1` 같은
 * 별칭은 받지 않는다(별칭은 조직장 칸에만 있다). 서버 `parseYesNoCell` 과 같은 표다.
 */
export function parseYesNoCell(value) {
  const v = String(value ?? '').trim();
  if (v === '예' || v === 'Yes') return true;
  if (v === '아니오' || v === 'No') return false;
  return null;
}

/**
 * 성별 칸이 받는 글자 (PW-1332 · PW-1983 · 초대 정책서 §2-4) — 라벨 넷·코드·줄임 남/여/M/F·남자/여자·
 * 영어 화면 라벨·옛 라벨 「비공개」(이미 내려받은 파일).
 * 서버 `parseGenderCell` 과 같은 표다. 그 밖의 글자는 `null` — 저장 때 서버도 같은 칸을 막는다.
 */
const GENDER_BY_TEXT = {
  남: 'male', 남성: 'male', 남자: 'male', m: 'male', male: 'male',
  여: 'female', 여성: 'female', 여자: 'female', f: 'female', female: 'female',
  기타: 'other', other: 'other',
  비공개: 'undisclosed', '밝히지 않음': 'undisclosed', undisclosed: 'undisclosed',
  'prefer not to say': 'undisclosed',
};

export function parseGenderCell(value) {
  return GENDER_BY_TEXT[String(value ?? '').trim().toLowerCase()] ?? null;
}

/**
 * 결혼 여부 칸이 받는 글자 (PW-1935) — 서버 `parseMaritalCell`(`hr-cell.util.ts`)과 같은 표다.
 * 그 밖의 글자는 `null` — [발송] 때 서버가 «등록되지 않은 값입니다»로 막는 칸이다.
 */
const MARITAL_BY_TEXT = {
  미혼: 'single', single: 'single',
  기혼: 'married', married: 'married',
  기타: 'other', other: 'other',
};

export function parseMaritalCell(value) {
  return MARITAL_BY_TEXT[String(value ?? '').trim().toLowerCase()] ?? null;
}

/** `YYYY-MM-DD` 이고 실제로 있는 날짜인가 — 서버 `isIsoDate` 와 같은 규칙. */
export function isIsoDate(value) {
  const v = normalize(value);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
}

/**
 * 연도가 앞에 오는 날짜(`2026/1/5` · `2026.1.5` · `2026-1-5`) → `YYYY-MM-DD` — 서버 `normalizeYearFirstDate` 와 같은
 * 규칙. 엑셀이 날짜를 이 꼴로 저장한다(PW-2015). 없는 날짜·다른 꼴(`1/5/2026`)은 다듬은 글자 그대로라 `isIsoDate` 가 거른다.
 */
export function normalizeYearFirstDate(value) {
  const v = normalize(value);
  const m = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})$/.exec(v);
  if (!m) return v;
  const iso = `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
  return isIsoDate(iso) ? iso : v;
}

/** «겸임 조직» 열로 알아보는 헤더(접은 글자). */
const INVITE_CSV_CONCURRENT_HEADERS = ['겸임조직', '겸임 조직', '겸직', '겸직조직', '겸직 조직'].map((h) => foldHeader(h));

/**
 * «겸임 조직» 칸을 조직경로 뒤에 겸직으로 붙인다(pivit-work PW-3683). 첫 조직이 주 소속이고,
 * 조직장 Y/N 이 조직 하나에만 적혀 있으면 덧붙인 겸직 자리는 «N»으로 채워 개수를 맞춘다.
 */
function withConcurrentOrgs(values, raw) {
  const extra = String(raw ?? '').split(/[|,]/).map(normalize).filter(Boolean);
  if (extra.length === 0) return {};
  const base = splitList(values.orgPath);
  const out = { orgPath: [...base, ...extra].join(` ${ORG_PATH_LIST_SEP} `) };
  if (base.length > 0 && !values.primaryPath) out.primaryPath = base[0];
  const flags = splitList(values.leader);
  if (flags.length === base.length && flags.length > 0) {
    out.leader = [...flags, ...extra.map(() => 'N')].join(` ${ORG_PATH_LIST_SEP} `);
  }
  return out;
}

/** 조직장 칸 한 원소 → true/false. 알 수 없으면 null. */
const leaderFlag = (v) => {
  const f = fold(v);
  if (['y', 'yes', 'o', '예', 'true'].includes(f)) return true;
  if (['n', 'no', 'x', '아니오', 'false'].includes(f)) return false;
  return null;
};

let csvRowSeq = 0;

/** 빈 CSV 행 — 모든 칸이 빈 글자다. */
export function blankInviteCsvRow(values = {}) {
  csvRowSeq += 1;
  const base = {};
  for (const c of INVITE_CSV_COLUMNS) base[c.key] = '';
  return { key: `csv${csvRowSeq}`, values: { ...base, ...values }, failReason: null, failField: null };
}

/**
 * 직원 관리 옛 양식의 조직 단계 칸 — 위에서부터 본부·부서·파트 (PW-1274 · PW-1298 커트 답 2026-10-05).
 * 이 칸들이 오면 `>` 로 이어 조직경로로 읽는다. 직원 관리 CSV 가져오기(admin-spec.md 「헤더 별칭」)와
 * 같은 읽기다. 조직경로 칸에 값이 있으면 그 줄은 조직경로를 따른다.
 */
/**
 * 사번 비교 키 — 공백·대소문자를 접는다. CSV 탭과 직접 입력 탭(V16 · PW-1310)이 같은 키로 겹침을 본다.
 */
export const employeeCodeKey = (v) => fold(v);

/** `{ code, email }[]` → 사번 키 → 그 사번을 가진 사람의 이메일. 못 받았으면 `null`(서버가 판정한다). */
export function employeeCodeOwnerMap(owners) {
  if (!owners) return null;
  return new Map(owners
    .filter((o) => normalize(o?.code) && !o.usedBefore)
    .map((o) => [employeeCodeKey(o.code), normEmail(o.email)]));
}

/**
 * `{ code, email, usedBefore: true }[]` → 사번 키 → 전에 그 사번을 쓰다 놓은 사람들의 이메일(pivit-work PW-3701).
 * 전에 다른 구성원이 쓰던 사번은 다시 쓸 수 없다 — 같은 사람(같은 이메일)이 자기 예전 사번을 넣는 것만 받는다.
 * 이메일을 모르는 사람(회사에서 지워짐)은 `email: null` 로 오고, 늘 다른 사람으로 본다.
 */
export function employeeCodeUsedByMap(owners) {
  if (!owners) return null;
  const map = new Map();
  for (const o of owners) {
    if (!o?.usedBefore || !normalize(o.code)) continue;
    const key = employeeCodeKey(o.code);
    if (!map.has(key)) map.set(key, []);
    map.get(key).push(o.email ? normEmail(o.email) : null);
  }
  return map;
}

/** 이 이메일이 넣으면 «전에 다른 구성원이 쓰던 사번»인가 */
export const usedByOtherBefore = (usedBy, key, email) =>
  !!usedBy?.get(key)?.some((e) => e === null || e !== email);

export const INVITE_CSV_ORG_LEVEL_HEADERS = ['본부', '부서', '파트'];

/**
 * CSV 텍스트 → 스테이징 행.
 *
 * @returns {{ ok: boolean, error?: string, rows?: Array, ignoredColumns?: string[],
 *   jobCategoryIgnored?: boolean }}
 *
 * `ok:false` 면 **행을 하나도 만들지 않는다.** 특히 상한 초과는 앞 N행을 남기지 않는다 —
 * 조용한 절단은 정책 §5 V10 이 명시적으로 금지한다.
 *
 * 행은 파일 칸의 **글자 그대로**만 든다. 옵션 대조·조직경로 해석은 `inviteCsvIssues()` 가
 * 렌더 때 한다 — 표에서 고치면 사유가 바로 사라져야 하기 때문이다.
 */
export function parseInviteCsv(
  text, { labels = {}, jobCategoryEnabled = false, seatFieldsEnabled = true, maxRows = INVITE_CSV_MAX_ROWS } = {},
) {
  const l = withDefaults(labels);
  const table = parseCsv(text);
  if (table.length === 0) return { ok: false, error: l.csvErrEmpty };

  const columns = inviteCsvColumns({ jobCategoryEnabled, seatFieldsEnabled });
  const dateKeys = new Set(columns.filter((c) => c.kind === 'date').map((c) => c.key));
  const namesOf = (c) => [
    l[c.labelKey], INVITE_CSV_DEFAULT_LABELS[c.labelKey], c.key, ...(c.aliases || []), ...(c.legacyHeaders || []),
  ].map(foldHeader).filter(Boolean);
  const categoryColumn = INVITE_CSV_COLUMNS.find((c) => c.key === 'jobCategory');

  const byKey = new Map();
  const ignoredColumns = [];
  const levelIdx = [];
  // 다른 인사 시스템 양식의 «겸임 조직» 열(pivit-work PW-3683) — 조직경로 뒤에 겸직으로 잇는다.
  let concurrentIdx;
  let jobCategoryIgnored = false;
  table[0].map(normalize).forEach((cell, idx) => {
    const folded = foldHeader(cell);
    if (!folded) return;
    const col = columns.find((c) => namesOf(c).includes(folded));
    if (col && !byKey.has(col.key)) { byKey.set(col.key, idx); return; }
    if (concurrentIdx === undefined && INVITE_CSV_CONCURRENT_HEADERS.includes(folded)) { concurrentIdx = idx; return; }
    const level = INVITE_CSV_ORG_LEVEL_HEADERS.indexOf(folded);
    if (level >= 0 && levelIdx[level] === undefined) { levelIdx[level] = idx; return; }
    // 직종을 끈 조직의 직종 열 — 「모르는 열」이 아니라 «이 회사가 안 쓰는 항목»이라고
    // 따로 알린다(V12). 모르는 열로 뭉뚱그리면 어드민은 오타를 찾는다.
    if (!jobCategoryEnabled && namesOf(categoryColumn).includes(folded)) {
      jobCategoryIgnored = true;
      return;
    }
    // 모르는 열은 무시하되 **무시했다는 사실을 남긴다.** 조용히 버리면 올린 사람은 그 값이
    // 반영된 줄 알고 가입 후에 다시 확인하지 않는다. 담을 곳이 없는 25칸(PW-920)도 여기로 온다.
    ignoredColumns.push(cell);
  });

  const missing = columns.filter((c) => c.required && !byKey.has(c.key)).map((c) => l[c.labelKey]);
  if (missing.length > 0) {
    return { ok: false, error: fmtCsv(l.csvErrMissingColumns, { columns: missing.join(', ') }) };
  }

  const body = table.slice(1);
  if (body.length === 0) return { ok: false, error: l.csvErrNoRows };
  if (body.length > maxRows) {
    return { ok: false, error: fmtCsv(l.csvErrTooManyRows, { count: body.length, max: maxRows }) };
  }

  const rows = body.map((cells) => {
    const values = {};
    for (const [key, idx] of byKey) {
      values[key] = dateKeys.has(key) ? normalizeYearFirstDate(cells[idx]) : normalize(cells[idx]);
    }
    // 조직경로 칸이 비었을 때만 본부·부서·파트를 이어 읽는다 — 양식의 정식 칸은 조직경로다.
    // 빈 단계는 건너뛴다(「본부 / (빈칸) / 파트」 → `본부 > 파트`). 회사에 없는 경로는
    // 조직경로를 직접 적은 것과 같이 「찾을 수 없습니다」로 선다.
    if (!values.orgPath && levelIdx.length > 0) {
      const path = levelIdx.map((idx) => (idx === undefined ? '' : normalize(cells[idx])))
        .filter(Boolean).join(' > ');
      if (path) values.orgPath = path;
    }
    if (concurrentIdx !== undefined) Object.assign(values, withConcurrentOrgs(values, cells[concurrentIdx]));
    // 조직 칸이 빈 줄(대표 등)의 조직장 «N» 하나는 «조직장 아님»이라 비운다 — 남기면 «조직경로와 같은 개수» 오류로 줄이 막힌다.
    if (!values.orgPath && values.leader && splitList(values.leader).every((f) => leaderFlag(f) === false)) values.leader = '';
    return blankInviteCsvRow(values);
  });

  return { ok: true, rows, ignoredColumns, jobCategoryIgnored, leaderColumnIgnored: false };
}

/**
 * 표 전체를 한 번 훑어 두는 것 — 행마다 다시 세지 않는다.
 *
 * @param {Array} rows 지금 표의 행
 * @param {object} opts
 * @param {Array}  [opts.orgTree]          `buildOrgTree(orgUnits)`
 * @param {Record<string,string[]>} [opts.fieldOptions] 옵션 키 → 등록된 값
 * @param {Record<string,string[]>} [opts.laddersByFamily] 직군 → 직렬(INV-3)
 * @param {Record<string,string[]>} [opts.dutiesByLadder] 직렬 → 직무(INV-8)
 * @param {boolean} [opts.jobCategoryEnabled]
 * @param {string[]} [opts.squadNames]     이 회사 스쿼드 이름. 받지 못했으면 `null` — 스쿼드를 보지 않는다
 * @param {string[]} [opts.memberEmails]   이 회사 구성원 이메일(이미 멤버·상급자 확인)
 * @param {string[]} [opts.supervisorEmails] 상급자 칸만 볼 구성원 이메일. 안 주면 `memberEmails` —
 *   「이미 멤버」와 기준이 다를 수 있어 따로 받는다(PW-1056)
 * @param {string[]} [opts.pendingEmails]  대기 중 초대 이메일
 * @param {string[]} [opts.resendEmails]  명부에 있지만 아직 가입하지 않은 사람 — «이미 멤버»로 막고 목록 «초대 보내기»를 안내 (PW-1331 · V5)
 * @param {string[]} [opts.terminatedEmails]  명부의 퇴사자 — 막는다 (PW-1331)
 * @param {string[]} [opts.referrerBlockedEmails]  내부 추천인으로 받지 않는 회사 사람 — 재직상태 «기타» (pivit-work PW-3618)
 * @param {string[]} [opts.headTeamIds]    조직장이 있는 조직 id(상급자 안내)
 * @param {Record<string, {id: string, name: string}>} [opts.teamHeads] 조직 id → 지금 조직장(«교체 예정» 안내 · PW-2348)
 * @param {object} [opts.labels]
 *
 * 아래 넷은 **앱이 정하는 규칙**이다 (PW-1057). 초대는 서버가 최종 판정하는데, 화면이 서버와
 * 다른 기준으로 줄을 통과시키면 그 줄이 발송에서야 걸린다. 규칙은 앱·서버 한 곳에서 정하고
 * 이 파일은 넘겨받은 것을 쓰기만 한다. 안 넘기면 예전 판정 그대로다(다른 소비자·시안).
 * @param {(email: string) => boolean} [opts.emailValid] 초대 이메일 칸 판정
 * @param {((email: string) => string|null)|null} [opts.personalEmailDomainOf] 업무 이메일이 막을 개인 메일이면 그 도메인(V18 · pivit-work PW-4323).
 *   개인 이메일 · 매니저 칸은 보지 않는다 — 그래서 `emailValid` 에 섞지 않는다
 * @param {number|null} [opts.nameMaxLength] 이름 글자 수 상한
 * @param {Record<string, {maxLength?: number, maxItems?: number, itemMaxLength?: number}>} [opts.fieldLimits]
 *   칸(열 key) → 글자 수·여러 값 칸의 개수·값 하나의 글자 수 상한
 * @param {(raw: string) => (string|null)} [opts.resolveOrgPath] 조직경로 글자 → 조직 id(못 찾으면 null)
 * @param {string[]} [opts.blockedEmploymentStatuses] 초대에 쓸 수 없는 고용상태 코드(예: `terminated`) —
 *   알아보는 값이어도 그 줄을 세운다. 안 넘기면 보지 않는다(PW-1042)
 */
export function buildInviteCsvContext(rows, {
  orgTree = [], fieldOptions = {}, laddersByFamily = {}, dutiesByLadder = {},
  jobCategoryEnabled = false, seatFieldsEnabled = true, squadNames = null, memberEmails = [], supervisorEmails = null,
  pendingEmails = [], resendEmails = [], terminatedEmails = [], referrerBlockedEmails = [], rehireEmails = [], headTeamIds = [], teamHeads = {}, labels = {},
  emailValid = emailOk, personalEmailDomainOf = null, nameMaxLength = null, fieldLimits = {}, resolveOrgPath = null,
  blockedEmploymentStatuses = [], employeeCodeOwners = null, valueLabels = null, optionNamesEn = null,
} = {}) {
  const l = withDefaults(labels);
  const index = buildOrgPathIndex(orgTree);
  const fileEmailCount = new Map();
  for (const r of rows) {
    const e = normEmail(r.values.email);
    if (e) fileEmailCount.set(e, (fileEmailCount.get(e) || 0) + 1);
  }
  const ctx = {
    labels: l,
    index,
    fieldOptions, valueLabels, optionNamesEn,
    laddersByFamily,
    dutiesByLadder,
    jobCategoryEnabled,
    seatFieldsEnabled,
    squadNames: squadNames ? new Set(squadNames.map(fold)) : null,
    memberEmails: new Set(memberEmails.map(normEmail)),
    supervisorEmails: new Set((supervisorEmails ?? memberEmails).map(normEmail)),
    pendingEmails: new Set(pendingEmails.map(normEmail)),
    resendEmails: new Set(resendEmails.map(normEmail)),
    terminatedEmails: new Set(terminatedEmails.map(normEmail)),
    referrerBlockedEmails: new Set(referrerBlockedEmails.map(normEmail)),
    rehireEmails: new Set(rehireEmails.map(normEmail)),
    fileEmailCount,
    headTeamIds: new Set(headTeamIds),
    // 조직 id → 지금 조직장 `{ id, name }` — «교체 예정» 안내와 보낼 때 본 조직장(PW-2348)
    teamHeads: new Map(Object.entries(teamHeads || {})),
    reservedLeaderTeamIds: new Set(),
    emailValid: emailValid || emailOk,
    personalEmailDomainOf,
    nameMaxLength,
    fieldLimits: fieldLimits || {},
    blockedEmploymentStatuses: new Set(blockedEmploymentStatuses || []),
    // 사번 → 그 사번을 가진 사람의 이메일. 못 받았으면 `null`(서버가 판정한다).
    employeeCodeOwner: employeeCodeOwnerMap(employeeCodeOwners),
    employeeCodeUsedBy: employeeCodeUsedByMap(employeeCodeOwners),
    lookupPath: resolveOrgPath || ((raw) => lookupOrgPath(index, raw)),
    // `>` 없이 적은 이름을 가진 조직이 둘 이상인가 — 못 찾은 칸의 사유를 «여럿이에요»로 가른다(초대 정책서 V8 · pivit-work PW-3675).
    ambiguousOrgName: (raw) => !/[>›]/.test(raw || '') && (index.nameCount.get(foldPath(raw)) || 0) >= 2,
  };
  // 파일 안에서 조직장을 예약한 조직도 「조직장이 있는 조직」으로 본다 — 그 사람이 가입하면
  // 장이 된다(상급자 안내가 가입 뒤의 모습과 맞아야 한다).
  for (const r of rows) {
    for (const id of resolveInviteCsvRow(r, ctx).leaderTeamIds) ctx.reservedLeaderTeamIds.add(id);
  }
  return ctx;
}

/**
 * 행 하나의 해석 — 조직경로·주소속·조직장·역할·고용상태.
 * 렌더마다 부른다(행은 글자 그대로만 들고 있다).
 */
export function resolveInviteCsvRow(row, ctx) {
  const v = row.values;
  const parts = splitList(v.orgPath);
  const lookup = ctx.lookupPath || ((raw) => lookupOrgPath(ctx.index, raw));
  const slots = parts.map((raw) => ({ raw, id: lookup(raw) }));
  const teamIds = [...new Set(slots.filter((s) => s.id).map((s) => s.id))];
  const unresolvedPaths = slots.filter((s) => !s.id).map((s) => s.raw);

  let primaryTeamId = '';
  if (teamIds.length === 1 && unresolvedPaths.length === 0) {
    primaryTeamId = teamIds[0];
  } else if (teamIds.length > 1) {
    const wanted = normalize(v.primaryPath) ? lookup(v.primaryPath) : null;
    if (wanted && teamIds.includes(wanted)) primaryTeamId = wanted;
  }

  const flags = splitList(v.leader).map(leaderFlag);
  /* 조직장 열이 틀린 까닭을 가른다(정책서 V13 · pivit-work PW-3705) — 소속이 빈 줄 / 개수가 다름 / Y·N 이 아닌 값.
     한 문구로 내면 소속을 빠뜨린 어드민이 Y/N 개수만 고치다 원인을 못 찾았다. */
  const leaderIssue = flags.length === 0 ? null
    : slots.length === 0 ? 'noOrg'
      : flags.length !== slots.length ? 'count'
        : flags.some((f) => f === null) ? 'format' : null;
  const leaderOk = leaderIssue === null;
  const leaderTeamIds = leaderOk
    ? [...new Set(slots.filter((s, i) => s.id && flags[i]).map((s) => s.id))]
    : [];

  return {
    teamIds,
    unresolvedPaths,
    primaryTeamId,
    leaderOk,
    leaderIssue,
    leaderTeamIds,
    // 재입사자는 권한 칸을 무시하고 멤버로 보낸다(V17 · PW-1355)
    role: ctx.rehireEmails?.has(normEmail(v.email)) ? 'member' : resolveRole(v.role, ctx.labels),
    employmentStatus: resolveEmploymentStatus(v.employmentStatus, ctx.labels),
  };
}

/**
 * 행 하나의 문제 — `[{ key, message }]`. `key` 는 고칠 칸(표가 그 칸을 빨갛게 칠한다).
 *
 * 두 초대 화면이 같은 판정을 쓴다 — 이메일·이름·중복·이미 멤버·대기 중(직접 입력 탭과 같은
 * V1~V6)부터 등록 옵션·짝·날짜·조직경로·상급자까지. 서버도 같은 판정으로 행을 돌려보낸다.
 */
export function inviteCsvIssues(row, ctx) {
  const l = ctx.labels;
  const v = row.values;
  const r = resolveInviteCsvRow(row, ctx);
  const issues = [];
  const add = (key, message) => issues.push({ key, message });
  const labelOf = (key) => l[INVITE_CSV_COLUMNS.find((c) => c.key === key)?.labelKey] || key;

  const email = normEmail(v.email);
  if (!(ctx.emailValid || emailOk)(v.email)) add('email', l.errInvalidEmail);
  // [PW-1331 · V5·V6] 가입한 사람·가입 전 구성원은 «이미 멤버», 퇴사자는 막고, 대기 중 초대는 «초대 대기 중».
  else if (ctx.memberEmails.has(email) || ctx.resendEmails.has(email)) add('email', l.errAlreadyMember);
  else if (ctx.terminatedEmails.has(email) && !ctx.rehireEmails?.has(email)) add('email', l.errTerminatedMember);
  else if (ctx.pendingEmails.has(email)) add('email', l.errPendingInvite);
  else if (!ctx.rehireEmails?.has(email) && ctx.personalEmailDomainOf?.(v.email)) {
    issues.push({ key: 'email', message: fmtCsv(l.errPersonalEmail, { domain: ctx.personalEmailDomainOf(v.email) }), personalEmail: true });
  }
  else if ((ctx.fileEmailCount.get(email) || 0) > 1) add('email', l.errDuplicate);

  // 재입사 초대는 새 입사일이 있어야 한다(V17) — 처음 보는 이메일은 비어도 된다
  if (ctx.rehireEmails?.has(email) && !normalize(v.hireDate)) add('hireDate', l.errRehireHireDate);

  // 길이 검사와 이메일 검사는 배타다 — 한 칸에 두 줄이 서면 무엇부터 고쳐야 할지 흐려진다.
  if (normalize(v.name).length < 2) add('name', l.errName);
  else if (ctx.nameMaxLength && normalize(v.name).length > ctx.nameMaxLength) {
    add('name', fmtCsv(l.errNameTooLong, { max: ctx.nameMaxLength }));
  } else if (nameHasEmail(v.name)) add('name', l.errNameEmail);

  if (!r.role) {
    add('role', retiredRole(v.role, l)
      ? fmtCsv(l.csvErrRoleManagerRetired, { value: v.role })
      : fmtCsv(l.csvErrUnknownRole, { value: v.role }));
  }

  for (const col of inviteCsvColumns({ jobCategoryEnabled: ctx.jobCategoryEnabled, seatFieldsEnabled: ctx.seatFieldsEnabled })) {
    // 글자 수·개수 상한(PW-1057) — 앱이 넘긴 칸만 본다. 여러 값 칸은 `|` 로 나눈 값마다 본다.
    const limit = ctx.fieldLimits?.[col.key];
    // 층은 글자 수 문구가 따로다(아래) — 같은 칸에 두 줄을 세우지 않는다.
    if (limit && col.kind !== 'floor' && normalize(v[col.key])) {
      if (col.kind === 'list') {
        const items = splitList(v[col.key]);
        if (limit.maxItems && items.length > limit.maxItems) {
          add(col.key, fmtCsv(l.csvErrTooManyItems, { column: labelOf(col.key), max: limit.maxItems }));
        }
        if (limit.itemMaxLength && items.some((it) => it.length > limit.itemMaxLength)) {
          add(col.key, fmtCsv(l.csvErrItemTooLong, { column: labelOf(col.key), max: limit.itemMaxLength }));
        }
      } else if (limit.maxLength && normalize(v[col.key]).length > limit.maxLength) {
        add(col.key, fmtCsv(l.csvErrTooLong, { column: labelOf(col.key), max: limit.maxLength }));
      }
    }
    if (col.codes) {
      // 코드값 칸 — 라벨로 적어도 코드로 알아보고, 회사가 켠 값인지 본다. 틀리면 쓸 수 있는
      // 값을 «화면에 보이는 말로» 알려 준다(코드를 보여 주면 또 코드로 적는다).
      const raw = normalize(v[col.key]);
      const list = ctx.fieldOptions[col.option];
      const code = resolveCodeCell(col.codes, raw, l);
      if (raw && !(code && optionKnown(code, list))) {
        const allowed = (Array.isArray(list) ? list : Object.keys(INVITE_CSV_CODE_LABEL_KEYS[col.codes]))
          .map((c) => codeLabel(col.codes, c, l));
        add(col.key, fmtCsv(l.csvErrUnknownChoice, { column: labelOf(col.key), value: raw, choices: allowed.join(', ') }));
      }
      continue;
    }
    if (col.option && !optionKnown(optionCellValue(col, v[col.key], ctx), ctx.fieldOptions[col.option])) {
      const list = ctx.fieldOptions[col.option];
      if (col.option === 'employmentType' && Array.isArray(list) && list.length > 0) {
        const en = l.csvChoiceLang === 'en';
        const names = [...new Set(list.map((c) => (en ? (EMPLOYMENT_TYPE_EN[c] ?? c) : c)))];
        add(col.key, fmtCsv(l.csvErrEmploymentType, { choices: names.join(en ? ', ' : '·') }));
        continue;
      }
      add(col.key, fmtCsv(l.csvErrUnknownOption, { column: labelOf(col.key), value: v[col.key] }));
    }
    if (col.kind === 'date' && normalize(v[col.key]) && !isIsoDate(v[col.key])) {
      // 틀려도 적은 값을 지우지 않는다(기획서 탭 4) — 칸에는 원문이 그대로 남는다.
      add(col.key, fmtCsv(l.csvErrDate, { column: labelOf(col.key), value: v[col.key] }));
    }
    if (col.kind === 'gender' && normalize(v[col.key]) && parseGenderCell(v[col.key]) === null) {
      add(col.key, l.csvErrGender);
    }
    if (col.kind === 'marital' && normalize(v[col.key]) && parseMaritalCell(v[col.key]) === null) {
      add(col.key, l.csvErrMarital);
    }
    // 병역 — 고정 값 5종(PW-2163 · pivit-work PW-3876). 받는 글자는 서버 `parseInviteMilitaryCell` 과 같다.
    if (col.kind === 'military' && normalize(v[col.key]) && !isInviteMilitaryChoice(normalize(v[col.key]))) {
      add(col.key, l.csvErrMilitary);
    }
    // 층 — 자유 입력 20자(서버 `WORK_FLOOR_MAX_LENGTH`). 앱이 상한을 넘기면 그 값을 쓴다.
    if (col.kind === 'floor' && normalize(v[col.key]).length > (limit?.maxLength || WORK_FLOOR_MAX_LENGTH)) {
      add(col.key, fmtCsv(l.csvErrWorkFloorTooLong, { max: limit?.maxLength || WORK_FLOOR_MAX_LENGTH }));
    }
    // 자리 유형 — 4종 고정(책상·개인실·자유석·원격). 받는 글자는 서버 `parseSeatTypeCell` 과 같다(화면 이름·코드).
    if (col.kind === 'seatType' && normalize(v[col.key]) && !parseSeatTypeCell(v[col.key])) {
      add(col.key, l.csvErrSeatType);
    }
    if (col.kind === 'bool' && normalize(v[col.key]) && parseYesNoCell(v[col.key]) === null) {
      add(col.key, fmtCsv(l.csvErrBool, { column: labelOf(col.key), value: v[col.key] }));
    }
    // 금액 칸(타겟 보너스·퇴직연금·초과근무 수당) — 정수·쉼표만. 연봉은 아래에서 따로 본다.
    if (col.kind === 'salary' && col.key !== 'salary' && normalize(v[col.key]) && !isMoneyCellText(v[col.key])) {
      add(col.key, fmtCsv(l.csvErrMoney, { column: labelOf(col.key) }));
    }
    // 포괄 계약 시간 — 0 이상의 정수(시간).
    if (col.kind === 'hours' && normalize(v[col.key]) && !/^\d+$/.test(normalize(v[col.key]))) {
      add(col.key, fmtCsv(l.csvErrHours, { column: labelOf(col.key), value: v[col.key] }));
    }
  }

  // ⑨ 자유석 · 원격이면 책상 칸을 받지 않는다 — 책상 칸에 붙는다(admin-spec §3.1-B · spec-company-assets §1-1).
  if (ctx.seatFieldsEnabled !== false && seatTypeRefusesDesk(parseSeatTypeCell(v.seatType)) && normalize(v.workDesk)) {
    add('workDesk', l.csvErrSeatDeskNotAccepted);
  }

  /* (직군, 직렬) 쌍 — INV-3. (직렬, 직무) 쌍 — INV-8. 값 하나만 조용히 버리지 않는다 —
     올린 사람이 지정한 값이 말없이 사라지는 것이 행 하나를 고치게 하는 것보다 나쁘다. */
  const axis = (key) => optionCellValue(INVITE_CSV_COLUMNS.find((c) => c.key === key), v[key], ctx);
  const ladderPair = jobPairIssue(ctx.laddersByFamily, axis('jobFamily'), axis('jobLadder'));
  if (ladderPair === 'family') add('jobFamily', l.csvErrLadderNeedsFamily);
  else if (ladderPair === 'pair') add('jobLadder', l.csvErrJobPair);
  const dutyPair = jobPairIssue(ctx.dutiesByLadder, axis('jobLadder'), axis('jobDuty'));
  if (dutyPair === 'family') add('jobLadder', l.csvErrDutyNeedsLadder);
  else if (dutyPair === 'pair') add('jobDuty', l.csvErrDutyPair);

  for (const p of r.unresolvedPaths) {
    add('orgPath', ctx.ambiguousOrgName?.(p) ? l.csvErrOrgNameAmbiguous : fmtCsv(l.csvErrOrgPathNotFound, { path: p }));
  }
  if (r.teamIds.length >= 2 && !r.primaryTeamId) add('primaryPath', l.errPrimaryTeam);
  if (r.leaderIssue === 'noOrg') add('leader', l.csvErrLeaderNoOrg);
  else if (r.leaderIssue === 'count') add('leader', l.csvErrLeaderCount);
  else if (r.leaderIssue) add('leader', l.csvErrLeaderFormat);

  // 개인·매니저·HRBP 메일도 초대 메일 칸과 같은 판정(앱이 넘긴 emailValid)으로 본다 (앱 PW-2413). emailOk 는 모양만 봐서
  // 한글이 섞인 개인 메일을 받았고, 서버도 그 칸은 글자만 봐 메일이 안 가는 주소가 저장됐다.
  const mailOk = ctx.emailValid || emailOk;
  if (normalize(v.personalEmail) && !mailOk(v.personalEmail)) {
    add('personalEmail', fmtCsv(l.csvErrEmailFormat, { column: labelOf('personalEmail'), value: v.personalEmail }));
  }
  const manager = normEmail(v.managerEmail);
  if (manager) {
    if (!mailOk(manager)) {
      add('managerEmail', fmtCsv(l.csvErrEmailFormat, { column: labelOf('managerEmail'), value: v.managerEmail }));
    } else if (manager === email) {
      add('managerEmail', l.csvErrManagerSelf);
    } else if (
      !ctx.supervisorEmails.has(manager)
      && !ctx.fileEmailCount.has(manager)
      // 먼저 초대해 둔(아직 가입 전인) 사람도 된다 — 그 사람이 가입하는 순간 서버가 잇는다.
      && !ctx.pendingEmails.has(manager)
    ) {
      add('managerEmail', fmtCsv(l.csvErrManagerUnknown, { value: v.managerEmail }));
    }
  }

  // 담당 HRBP — 이 회사의 재직 구성원이거나 같은 파일의 다른 줄 사람(초대 정책 탭 4 «정책» · pivit-work PW-3876 —
  // 그 사람도 함께 초대되고, 가입하는 순간 서버가 잇는다). 그 줄 자신은 «다른 줄»이 아니라 짚는다.
  const hrbp = normEmail(v.hrbpEmail);
  if (hrbp) {
    if (!mailOk(hrbp)) {
      add('hrbpEmail', fmtCsv(l.csvErrEmailFormat, { column: labelOf('hrbpEmail'), value: v.hrbpEmail }));
    } else if (!ctx.supervisorEmails.has(hrbp) && !(hrbp !== email && ctx.fileEmailCount.has(hrbp))) {
      add('hrbpEmail', fmtCsv(l.csvErrHrbpUnknown, { value: v.hrbpEmail }));
    }
  }

  if (r.employmentStatus === null) add('employmentStatus', fmtCsv(l.csvErrStatus, { value: v.employmentStatus }));
  else if (r.employmentStatus && ctx.blockedEmploymentStatuses?.has(r.employmentStatus)) {
    add('employmentStatus', fmtCsv(l.csvErrStatusNotInvitable, { value: normalize(v.employmentStatus) }));
  }
  const fte = normalize(v.ftePercent);
  // 발령·구성원 편집·CSV 업로드와 같은 1~100 — 0 을 받으면 가입 뒤 FTE 0 으로 저장됐다(PW-2103).
  if (fte && !(/^\d+$/.test(fte) && Number(fte) >= 1 && Number(fte) <= 100)) add('ftePercent', fmtCsv(l.csvErrFte, { value: fte }));
  if (normalize(v.salary) && !isMoneyCellText(v.salary)) add('salary', l.csvErrSalary);

  // 계약 기간 — 시작일이 있어야 보상 이력의 행이 선다(서버와 같은 규칙).
  const cStart = normalize(v.contractStartDate);
  const cEnd = normalize(v.contractEndDate);
  if (cEnd && !cStart) add('contractStartDate', l.csvErrContractNeedsStart);
  else if (cStart && cEnd && isIsoDate(cStart) && isIsoDate(cEnd) && cEnd < cStart) {
    add('contractEndDate', l.csvErrContractOrder);
  }

  // 휴직 기간 — 서버와 같은 규칙 · «상태 일괄 변경 → 휴직» 창과 같은 문장 (pivit-work PW-4252).
  // «휴직»인데 시작일이 비면 서버가 가입하는 날로 채운다 — 빨라야 오늘(한국 날짜)이다.
  const lStart = normalize(v.leaveStartDate)
    || (r.employmentStatus === 'on_leave' ? new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10) : '');
  const lEnd = normalize(v.leaveEndDate);
  if (lStart && lEnd && isIsoDate(lStart) && isIsoDate(lEnd) && lEnd < lStart) add('leaveEndDate', l.csvErrLeaveOrder);

  if (ctx.squadNames) {
    for (const s of splitList(v.squad)) {
      if (!ctx.squadNames.has(fold(s))) add('squad', fmtCsv(l.csvErrSquadUnknown, { value: s }));
    }
  }

  // 사번은 회사 안에서 한 사람만 쓴다 — 같은 사람(같은 이메일)이 이미 그 사번을 가졌으면 겹친 게 아니다(서버와 같다).
  const code = normalize(v.employeeCode);
  if (code && ctx.employeeCodeOwner) {
    const owner = ctx.employeeCodeOwner.get(employeeCodeKey(code));
    if (owner !== undefined && owner !== email) add('employeeCode', fmtCsv(l.csvErrEmployeeCodeTaken, { value: code }));
    else if (usedByOtherBefore(ctx.employeeCodeUsedBy, employeeCodeKey(code), email)) {
      add('employeeCode', fmtCsv(l.csvErrEmployeeCodeUsedBefore, { value: code }));
    }
  }
  return issues;
}

/** 학력 칸 한도 — 서버 `EDUCATION_LINE_MAX_LENGTH`(학력 목록 학교명 칸 한도)와 같다 (pivit-work PW-2714). */
const EDUCATION_MAX_LENGTH = 120;

/**
 * 행 하나의 안내 — 오류는 아니지만 보낸 사람이 알아야 하는 것.
 *
 * 상급자는 주 소속 조직에 조직장이 없을 때만 쓰인다(2026-09-22 커트 결정). 조직장이 있으면
 * 적은 상급자가 쓰이지 않는다는 것을 그 줄에서 말한다 — 말하지 않으면 올린 사람은 파일대로
 * 들어간 줄 안다.
 */
function referrerCellNote(row, ctx) {
  const l = ctx.labels;
  const referrer = normEmail(row.values.referrerEmail);
  if (!referrer) return null;
  if (referrer === normEmail(row.values.email)) return l.csvNoteReferrerSelf;
  // 같은 파일 사람(재입사 줄 포함)은 받는다 — 그 사람이 가입한 뒤 서버가 잇는다
  if (ctx.fileEmailCount.has(referrer)) return null;
  // 퇴사자를 «회사 사람» 확인보다 먼저 — 온보딩 탭이 넘기는 회사 사람 목록에는 퇴사자도 들어 있다
  if (ctx.terminatedEmails.has(referrer)) return l.csvNoteReferrerResigned;
  // 재직상태 «기타»는 후보가 아니다(pivit-work PW-3618 · §3.2.2 «재직 · 수습 · 휴직») — 회사 사람 목록에 들어 있어도 거른다
  if (ctx.referrerBlockedEmails?.has(referrer)) return l.csvNoteReferrerUnknown;
  if (ctx.supervisorEmails.has(referrer)) return null;
  return l.csvNoteReferrerUnknown;
}

export function inviteCsvNotes(row, ctx) {
  const notes = [];
  const email = normEmail(row.values.email);
  if (ctx.rehireEmails?.has(email)) {
    notes.push({ key: 'email', message: ctx.labels.csvNoteRehire, chip: ctx.labels.rehireBadge });
  } else if (ctx.resendEmails.has(email) && !ctx.memberEmails.has(email)) {
    // [PW-1331 · V5] «이미 멤버»로 막은 가입 전 구성원 — 다시 보내는 입구(목록 «초대 보내기»)를 알려 준다.
    notes.push({ key: 'email', message: ctx.labels.csvNoteUnjoinedMember });
  }
  // [PW-2348 · 초대 V13] 조직장 열을 켠 조직에 지금 조직장이 있으면 오류가 아니라 «교체 예정» 안내
  const { primaryTeamId, leaderTeamIds } = resolveInviteCsvRow(row, ctx);
  for (const teamId of leaderTeamIds) {
    const head = ctx.teamHeads?.get(teamId);
    if (head?.name) notes.push({ key: 'leader', message: fmtCsv(ctx.labels.csvNoteLeaderReplace, { name: head.name }) });
  }
  // [PW-2714 · admin-spec §3.1-B ⑬] 학력이 학교명 한도를 넘으면 그 칸만 빼고 보낸다 — 오류가 아니라 안내
  // 앱이 넘기는 칸 한도(요청 검사 200자)를 넘는 글자는 위 `inviteCsvIssues` 가 오류로 막는다 — 그 아래 120자 초과만 안내.
  const education = normalize(row.values.education);
  const requestMax = ctx.fieldLimits?.education?.maxLength;
  if (education.length > EDUCATION_MAX_LENGTH && !(requestMax && education.length > requestMax)) {
    notes.push({ key: 'education', message: fmtCsv(ctx.labels.csvNoteEducationTooLong, { max: EDUCATION_MAX_LENGTH }) });
  }
  // [pivit-work PW-3618 · 탭 4 «⑦»] 내부 추천인 — 이 회사 구성원(재직·수습·휴직) 또는 같은 파일의 사람이어야 한다.
  //   없는 이메일 · 퇴사자 · 그 행 자신이면 «그 칸만 오류»이고 행은 보낸다 — 칸을 빨갛게(`invalid`) 칠하고 값은 보내지 않는다.
  const referrerNote = referrerCellNote(row, ctx);
  if (referrerNote) notes.push({ key: 'referrerEmail', message: referrerNote, invalid: true });
  if (!normEmail(row.values.managerEmail)) return notes;
  if (primaryTeamId && (ctx.headTeamIds.has(primaryTeamId) || ctx.reservedLeaderTeamIds.has(primaryTeamId))) {
    notes.push({ key: 'managerEmail', message: ctx.labels.csvNoteManagerIgnored });
  }
  return notes;
}

/**
 * 옛 모양 — 사유 문구만. 어드민 창·온보딩 모두 `inviteCsvIssues` 로 옮겼다.
 */
export function csvRowIssues(row, ctx) {
  return inviteCsvIssues(row, ctx).map((i) => i.message);
}

/**
 * 행 하나 → 발송 요청 본문의 한 항목. 빈 칸은 싣지 않는다(서버가 기존 값을 지우지 않게).
 *
 * 두 초대 화면이 같은 본문을 보낸다 — 어드민은 일괄 발송, 온보딩은 한 사람씩 보내지만 항목
 * 모양은 같다(`CreateInviteDto`).
 */
export function inviteCsvPayload(row, ctx) {
  const v = row.values;
  const r = resolveInviteCsvRow(row, ctx);
  const out = { email: normalize(v.email), name: normalize(v.name), role: r.role || 'member' };
  const put = (key, value) => { if (value !== undefined && value !== null && value !== '') out[key] = value; };

  for (const col of inviteCsvColumns({ jobCategoryEnabled: ctx.jobCategoryEnabled, seatFieldsEnabled: ctx.seatFieldsEnabled })) {
    const raw = normalize(v[col.key]);
    if (!raw) continue;
    if (col.codes) { put(col.key, resolveCodeCell(col.codes, raw, ctx.labels)); continue; }
    if (col.option) { put(col.key, canonicalOption(optionCellValue(col, raw, ctx), ctx.fieldOptions[col.option])); continue; }
    /*
      여러 값 칸은 `|` 로 나눠 **목록으로** 보낸다 — 서버가 목록으로 받는다(PW-920 재작업).
      자격증만 나누고 기타 복리후생·수료한 교육 과정은 글자 한 덩이로 보내던 때는
      그 칸을 채운 행의 초대가 통째로 실패했다. 칸 이름이 아니라 `kind` 로 가른다 —
      여러 값 칸이 늘어도 여기를 또 고치지 않게.
    */
    if (col.kind === 'list') {
      put(col.key === 'squad' ? 'squadNames' : col.key, splitList(raw));
      continue;
    }
    switch (col.key) {
      case 'email': case 'name': case 'role': case 'orgPath': case 'primaryPath': case 'leader':
        break;
      case 'managerEmail': put('managerEmail', normEmail(raw)); break;
      case 'hrbpEmail': put('hrbpEmail', normEmail(raw)); break;
      // 틀린 추천인은 그 칸만 빼고 보낸다(PW-3618) — 맞는 값만 싣는다
      case 'referrerEmail': if (!referrerCellNote(row, ctx)) put('referrerEmail', normEmail(raw)); break;
      case 'employmentStatus': put('employmentStatus', r.employmentStatus); break;
      default: put(col.key, raw);
    }
  }
  if (r.teamIds.length) out.teamIds = r.teamIds;
  put('teamId', r.primaryTeamId);
  if (r.leaderTeamIds.length) {
    out.leaderTeamIds = r.leaderTeamIds;
    out.seenLeaderIds = seenLeaderIdsOf(r.teamIds, r.leaderTeamIds, ctx.teamHeads);
  }
  return out;
}
