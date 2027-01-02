import { useState, useMemo, useRef, useEffect } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import { buildOrgTree } from './orgTree.js';
import ModalShell from '../shared/ModalShell.jsx';
import ConfirmModal from '../shared/ConfirmModal.jsx';
import Tabs from '../shared/Tabs.jsx';
import DateInput from '../shared/DateInput.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import Radio from '../shared/Radio.jsx';
import {
  IconAlert, IconChevronDown, IconChevronRight, IconChevronUp, IconDownload, IconPlus, IconTrash, IconUpload, IconUser, IconX,
} from './employeesIcons.jsx';
import {
  INVITE_MAX_ROWS, FAIL_LABEL_KEY, emailOk, jobPairIssue, ladderLocked, laddersForFamily,
  nameHasEmail, emailDomainOf, normEmail, reconcilePrimary, fmt, seenLeaderIdsOf,
} from './inviteRules.js';
import {
  INVITE_CSV_DEFAULT_LABELS, INVITE_CSV_MAX_ROWS,
  buildInviteCsvContext, buildInviteTemplateCsv, employeeCodeKey, employeeCodeOwnerMap, employeeCodeUsedByMap, usedByOtherBefore, inviteCsvColumns, inviteCsvIssues, inviteStagingColumns,
  inviteCsvNotes, inviteCsvPayload, parseInviteCsv, resolveInviteCsvRow,
} from './inviteCsv.js';
import InviteCsvStagingTable from './InviteCsvStagingTable.jsx';
import LoadingState from '../shared/LoadingState.jsx';
import Spinner from '../shared/Spinner.jsx';
import { readCsvFileText } from '../shared/csvFileText.js';
import Select from '../shared/Select.jsx';
import { pickOrder } from '../shared/hierarchyPickOrder.js';
import Button from '../shared/Button.jsx';
import { CheckGlyph } from '../shared/lineIcons.jsx';
import { AdminButton } from './kit/CsvImportParts.jsx';

/**
 * AdminInviteModal — 구성원 초대 발송 모달.
 *
 * 정본: pivit-specs `J. Admin_관리자/screen-admin-employees-invite.policy.md` v1.0
 *      시안 `J. Admin_관리자/admin-employees-view.jsx` 의 InviteModal
 * 근거: 2026-08-10 정기미팅 §8 액션 10 (PW-114)
 *
 * 왜 생겼나: 구성원 관리에는 초대 진입점이 두 곳(탭 A `+ 구성원 초대`, 탭 C
 * `+ 새 초대 발송`) 있었는데 **둘 다 클릭 핸들러가 없는 데모**였다. 실제 발송
 * 경로가 온보딩에만 있어서, 온보딩을 끝낸 워크스페이스는 사람을 더 초대할
 * 수단이 없었다. 두 진입점이 이 모달 하나를 연다.
 *
 * 핵심 규칙
 *  · **직접 입력은 «한 명»이 기본이다**(PW-1310 · 정책서 §1). 사람 1명이면 일괄 지정 바가 없고,
 *    `+ 한 명 더 추가` 로 2명이 되면 바가 열린다. 한 사람 = 카드 한 장 — 주요 정보(소속·직급·
 *    직책·직군›직렬›직무·입사일·고용형태·근무지)는 펼치고 «추가 정보»(직위·직종·닉네임·사번·상급자)만 접는다
 *  · 겸직 다중 소속 + 주 소속(소속 2개 이상이면 주 소속 필수, §2-3·§4-3) — 소속은 검색해서 고른다
 *  · **조직장은 «예약»이다**(2026-09-15 David) — 가입 전에는 team_members 행이 없어
 *    "그 팀 소속자만 조직장"(§1-3-f L3)을 지금 만족할 수 없다. 소속 줄마다 예약하고 가입 때 적용된다
 *  · 직렬은 직군에, 직무는 직렬에 매달린 3단 선택이다(INV-3 · INV-8). 직함은 초대에서 받지 않는다
 *  · **직종은 조직이 켰을 때만 받는다**(`jobCategoryEnabled`) — 2026-09-15 David 확정
 *    (PW-644 · 정책서 §2-2·§2-3·§5 V12). 끈 조직에는 칸 자체가 없다
 *
 * 🔴 **인사 축은 이미 여러 번 뒤집혔다.** 「초대에서 직렬 제외」(2026-08-12)는 직군 칸이
 *    없는 **온보딩 초대 한정** 결정이고, 「초대 모달에 직무 칸이 있다」(2026-08-16)는
 *    라벨만 `직무` 였던 직렬 칸을 본 오독이었다(PW-189). 직무는 2026-09-15 에 받기로 했다.
 *    여기를 고치기 전에 정책서 §2-2 확정 배너를 먼저 읽을 것.
 *  · 좌석은 발송이 아니라 **가입 수락 시점**에 증가한다 → 헤더 문구가 미래형
 *  · 부분 성공은 모달을 **유지**한다(§3) — 닫으면 실패분의 이름·소속 입력이
 *    사라져 처음부터 다시 입력해야 한다
 *
 * 모든 문자열·데이터는 props 로 받는다. UI 상태(행·일괄값·확인 모달)만 내부 소유.
 */

const DEFAULT_LABELS = {
  // CSV 열 이름·칸 사유 — 온보딩과 같은 한 벌(`inviteCsv.js`)을 쓴다(PW-902).
  ...INVITE_CSV_DEFAULT_LABELS,
  title: '구성원 초대',
  close: '닫기',
  seatsUnlimited: '좌석 무제한',
  seatsLeft: '남은 좌석 {n}석',
  // 머리글 좌석 요약 `활성 좌석 N[/상한]` (§2-1) — 무제한 요금제는 `/상한` 을 뺀다.
  seatsActive: '활성 좌석 {n}',
  seatsActiveOf: '활성 좌석 {n}/{limit}',
  seatsActiveUnknown: '',
  seatsUnknown: '좌석 정보를 불러오지 못했어요',
  // 좌석 조회가 아직 안 끝났을 때 — «못 불러왔어요»와 가른다(pivit-work PW-2695)
  seatsLoading: '활성 좌석 확인 중',
  // 좌석은 수락 시점에 증가한다 — 반드시 미래형(§4-4).
  seatsWillGrow: '초대 시 {n}명 증가',
  seatFreeNote: 'PALBIT 지원 계정 {k}명은 좌석에 세지 않습니다',
  seatShort: '남은 좌석 {left}석: {need}명을 초대하려면 플랜을 변경해야 합니다.',
  seatNone: '남은 좌석이 없습니다. 플랜을 변경해야 초대할 수 있습니다.',
  /* pivit-work PW-3506 — 연간 구독 머리(`seatsVacant`): «남은 좌석»·«활성 좌석» 대신 «빈 자리» */
  seatsVacant: '빈 자리 {n}석',
  goBilling: '결제·구독',
  // 협의 단가 계약 좌석 범위 초과 (§4-4-B) — 막지 않는다. 금액이 늘어난다는 안내일 뿐이다.
  contractOverMax: '계약 좌석 범위({max}명) 초과: 초대는 그대로 발송되며, 수락 후 초과분은 ₩{price} 단가로 청구되고 영업팀에 통지됩니다',
  bulkTitle: '일괄 지정',
  bulkHint: '여러 명에게 같은 값을 넣을 때 씁니다. 값을 바꿔도 이미 입력한 사람에게는 반영되지 않습니다.',
  // [PW-1310] 종전 「전체 적용」은 넣어 둔 값을 덮어쓴다는 것을 이름이 말하지 않았다(§4-2).
  bulkApplyEmpty: '빈 칸에만 적용',
  bulkApplyAll: '모두 덮어쓰기',
  bulkAppliedEmpty: '{n}명의 빈 칸에 적용했어요',
  bulkAppliedAll: '{n}명의 값을 모두 덮어썼어요',
  bulkUndo: '실행 취소',
  // 안내 줄(§2-3) — 어드민이 넣는 값과 본인이 채우는 값을 가른다
  guideLine1: '필수는 이메일·이름 둘이고 나머지는 아는 만큼 넣습니다. 여기서 넣는 값은 회사가 정하는 조직 배치 정보입니다.',
  guideLine2: '전화번호·생년월일·집 주소·비상연락처는 가입 후 본인이 ‘내 설정’에서 채웁니다.',
  singleHint: '여러 명이면 같은 값을 한꺼번에 넣는 칸이 열립니다 · 수십 명은 ‘CSV로 일괄 초대’가 빠릅니다',
  personN: '{n}번째 사람',
  extraInfo: '추가 정보',
  extraInfoCount: '추가 정보 · {n}개 입력됨',
  jobPosition: '직책',
  jobDuty: '직무',
  jobRank: '직위',
  hireDate: '입사일',
  nickname: '닉네임',
  employeeCode: '사번',
  manager: '상급자',
  dutyNeedsLadder: '직렬을 먼저 선택하세요',
  role: '권한',
  roleMember: '멤버',
  roleManager: '매니저',
  roleAdmin: '어드민',
  jobLevel: '직급',
  jobFamily: '직군',
  // ⚠ 키는 `jobTitle` 이지만 값은 **직렬**이다(M5-b 승격). 라벨을 `직무` 로 두었던
  // 것이 PW-412 의 문서·구현 혼선을 만든 직접 원인이라 기본값도 정정한다.
  jobTitle: '직렬',
  workLocation: '근무지',
  jobCategory: '직종',
  employmentType: '고용형태',
  unset: '미지정',
  // 빈 칸 글은 짧게, 어느 칸이 비었는지·어디서 추가하는지는 창 위 안내 한 줄에 한 번만 (pivit-work PW-2695 —
  // 칸마다 긴 글이 잘리고 [조직 설정] 이 여섯 번 반복됐다)
  optionsEmptyShort: '옵션 없음',
  optionsEmptyNotice: '{fields} 칸은 옵션이 없습니다. 조직 설정에서 추가',
  // 선택지 조회가 실패했을 때 — 「옵션 없음」과 가른다. 그 칸만 막고 창은 그대로 쓴다(§3)
  optionsLoadFailed: '옵션을 불러오지 못했어요',
  goFieldOptions: '조직 설정',
  retry: '다시 시도',
  // 직렬이 직군 때문에 잠겼을 때 — 「옵션 없음」이라고 하면 원인을 잘못 가리킨다
  ladderNeedsFamily: '직군을 먼저 선택하세요',
  email: '이메일',
  emailPlaceholder: 'name@company.com',
  name: '이름',
  namePlaceholder: '이름 (필수)',
  removeRow: '이 사람 빼기',
  addRow: '한 명 더 추가',
  maxRows: '한 번에 최대 {n}명까지 초대할 수 있어요',
  teams: '소속',
  teamsEmpty: '조직이 없습니다. 팀 관리에서 먼저 만들어주세요',
  // 조직 조회 실패(§8) — 「조직이 없습니다」로 보이면 원인을 잘못 가리킨다. 소속 없는 초대는 그대로 된다
  teamsLoadFailed: '조직을 불러오지 못했어요',
  teamSearch: '조직 이름으로 검색',
  teamSearchExample: '조직 이름으로 검색. 예: {name}',
  teamSearchNone: '검색 결과가 없어요. 초대에서는 조직을 새로 만들지 않습니다',
  teamPicked: '고른 소속',
  teamAdd: '소속 추가 (겸직)',
  teamAddCancel: '추가 그만두기',
  teamRemove: '{path} 빼기',
  primaryTeam: '주 소속',
  primaryMoved: '주 소속이 {path}(으)로 변경되었습니다',
  leaderReserve: '이 조직의 조직장으로 초대',
  leaderReplaceNotice: '지금 조직장은 ‘{name}’님입니다. 가입하면 이 사람이 조직장이 되고, ‘{name}’님은 구성원으로 남습니다.',
  leaderNote: '조직장은 가입이 끝나는 시점에 적용됩니다.',
  squadNote: '스쿼드 배정은 조직도 스쿼드 뷰에서 별도로 합니다 (기능조직과 다른 축).',
  summary: '{n}명에게 초대를 보냅니다',
  /* [PW-1331 · 초대 V5·V6 2026-10-06 기획 확정] 이 창은 다시 보내지 않는다 — 가입 전 구성원은 목록의
     «초대 보내기», 대기 중인 초대는 그 줄의 [재발송]으로 보낸다. */
  noteUnjoinedMember: '가입 전 구성원이에요. 전체 구성원 탭에서 ‘초대 보내기’로 보내세요',
  resendPending: '재발송',
  resendingPending: '보내는 중…',
  resendPendingError: '재발송하지 못했어요. 잠시 후 다시 시도해주세요.',
  cancel: '취소',
  send: '초대 보내기',
  sending: '보내는 중…',
  sendingProgress: '{m}명 중 {n}명 보내는 중',
  partialFail: '{n}건 실패: 사유를 확인하세요',
  sendError: '초대를 보내지 못했어요. 잠시 후 다시 시도해주세요.',
  // 검증 문구 V1~V7
  errInvalidEmail: '유효하지 않은 이메일',
  errPersonalEmail: '회사 이메일로 초대해 주세요. {domain}은(는) 개인 메일입니다.',
  errAlreadyMember: '이미 멤버입니다',
  errTerminatedMember: '퇴사한 구성원에게는 초대를 보낼 수 없어요',
  /* 재입사 모드(PW-1355 · 초대 §9 E8 · 퇴사 처리 §5-G) — 명부의 퇴사자 이메일을 넣은 행 */
  rehireBadge: '재입사',
  rehireNotice: '이전에 퇴사한 구성원이에요. 수락하면 이전 기록에 이어서 재입사로 등록됩니다.',
  rehireRevertNotice: '퇴사를 없던 일로 하려면 구성원 상세 ‘근무·고용’ 탭에서 ‘퇴사 취소’를 쓰세요. 재입사는 새 재직 구간을 엽니다.',
  rehireConfirmedNotice: '퇴직 처리가 완료된 구성원이라 이메일·이름·사번만 미리 채웠어요. 소속·직급·직무 등은 새로 정해 주세요.',
  rehireRoleLocked: '재입사자는 멤버로 시작합니다. 가입 뒤 권한을 바꾸세요',
  errRehireHireDate: '재입사는 새 입사일이 필요해요',
  errPendingInvite: '초대 대기 중',
  errDuplicate: '이 발송에 중복된 이메일이에요',
  errName: '이름을 입력해주세요',
  errNameTooLong: '이름은 {max}자까지 입력할 수 있어요',
  errNameEmail: '이름에 이메일 주소를 넣을 수 없어요. 실명을 입력해주세요',
  errPrimaryTeam: '주 소속을 지정해주세요',
  // V7 — (직군, 직렬) 쌍(INV-3)
  errLadderNeedsFamily: '직군을 먼저 선택해주세요',
  errJobPair: '직군에 없는 직렬입니다',
  // V11 — (직렬, 직무) 쌍(INV-8) · V16 — 사번 (PW-1310)
  errDutyNeedsLadder: '직렬을 먼저 선택해주세요',
  errDutyPair: '직렬에 없는 직무입니다',
  errEmployeeCodeDuplicate: '이 발송에 중복된 사번이에요',
  // 발송 실패 사유(§8)
  failAlreadyMember: '이미 멤버입니다',
  failTerminatedMember: '퇴사한 구성원에게는 초대를 보낼 수 없어요',
  failRehireHireDate: '재입사는 새 입사일이 필요해요',
  failHireAfterTermination: '입사일은 퇴사일보다 늦을 수 없어요',
  failTerminationBeforeHire: '퇴사일은 입사일보다 빠를 수 없어요',
  failLastWorkingBeforeHire: '마지막 출근일은 입사일보다 앞설 수 없습니다',
  failLastWorkingAfterTermination: '마지막 출근일은 퇴사일보다 늦을 수 없습니다',
  failResignationTooOld: '보존 기간(3년)이 이미 끝났거나 내일 끝나는 퇴사일은 넣을 수 없어요',
  failPendingExists: '이미 초대 대기 중입니다',
  failSeatLimit: '좌석이 부족합니다',
  failPrimaryTeam: '주 소속을 지정해주세요',
  failTeamNotFound: '고른 소속을 찾을 수 없습니다',
  failNameRequired: '이름을 입력해주세요',
  failInvalidEmail: '유효하지 않은 이메일',
  failPersonalEmail: '회사 이메일로 초대해 주세요. {domain}은(는) 개인 메일입니다.',
  failDuplicate: '이 발송에 중복된 이메일이에요',
  failSendFailed: '발송에 실패했어요',
  failInvalidJobPair: '직군에 없는 직렬입니다',
  failInvalidField: '회사에 등록되지 않았거나 형식이 맞지 않는 값이 있어요',
  failEmployeeCodeTaken: "사번 '{value}'은(는) 이미 다른 구성원이 쓰고 있어요",
  failEmployeeCodeUsedBefore: "사번 '{value}'은(는) 전에 다른 구성원이 쓰던 사번이라 다시 쓸 수 없어요",
  failUnknown: '발송에 실패했어요',
  // 어드민 확인 모달(§6-1)
  adminConfirmTitle: '어드민 권한으로 초대합니다',
  adminConfirmBody: '{names}은(는) 가입 즉시 다음을 할 수 있습니다.',
  adminConfirmP1: '전 구성원의 인사 정보 열람·수정',
  adminConfirmP2: '연봉·계좌 등 민감 정보 열람',
  adminConfirmP3: '조직 구조·권한·필드 옵션 변경',
  adminConfirmOk: '어드민으로 초대',
  // 직접 입력 탭의 어드민 확인 — 이메일을 다시 볼지, 초대를 함께 보낼지 고른다(§6-1 · pivit-work PW-4293). CSV 탭은 위 문구 그대로
  directAdminConfirmTitle: '구성원이 아닌 이메일입니다',
  directAdminConfirmBody: '{names}은(는) 아직 구성원이 아닙니다.\n이메일을 다시 검토해 주세요. 맞는 이메일이면 구성원 초대를 함께 보냅니다.\n가입 즉시 다음을 할 수 있습니다.',
  directAdminConfirmReview: '이메일 다시 검토',
  directAdminConfirmOk: '구성원 초대 함께 보내기',
  // 닫기 확인(§6-2)
  discardTitle: '작성 중인 초대가 있습니다',
  discardBody: '입력한 {n}명의 정보가 사라집니다.',
  discardBodyCsv: '올린 파일의 {n}행이 사라집니다.',
  discardKeep: '계속 작성',
  discardLeave: '입력 내용 버리기',
  // CSV 업로드 탭(§2-4 / PW-212)
  tabDirect: '직접 입력',
  // 목록의 [CSV 업로드](구성원 정보 일괄 수정)와 이름이 같아 헷갈렸다 — 용도로 가른다(PW-1299).
  tabCsv: 'CSV로 일괄 초대',
  csvIntro: '템플릿을 받아 채운 뒤 올리면, 반영 전에 값을 화면에서 검토·수정할 수 있어요.',
  csvTemplate: '템플릿 다운로드',
  csvDropHere: 'CSV 파일을 드래그하거나 클릭해서 선택',
  csvLimits: 'CSV 파일, 한 번에 최대 {max}행',
  csvReplaceFile: '다른 파일 올리기',
  csvSummary: '총 {total}건 · 정상 {ok} · 오류 {err}',
  csvErrorsOnly: '오류 행만 보기',
  csvPersonalEmailNote: '개인 메일 {n}명은 초대할 수 없습니다. 표에서 회사 이메일로 고쳐 주세요. 고치지 않은 행은 빼고 보냅니다.',
  csvNoErrorRows: '오류 행이 없습니다.',
  csvRowOk: '정상',
  csvRowErrors: '오류 {n}',
  csvIgnoredColumns: '건너뛴 열: {columns}',
  // 온보딩은 정상 줄만 보낸다(기획서 탭 4 「부분 발송을 막지 않는다」) — 빠지는 줄이 있다는 것을 버튼 곁에 적는다.
  csvSummarySkip: '{n}명에게 초대를 보냅니다 · 오류 {m}줄은 보내지 않습니다',
  csvSentKeepErrors: '{n}명에게 초대를 보냈어요. 오류 {m}줄은 고쳐서 다시 보낼 수 있게 남겨 두었어요.',
  // 직종을 끈 조직의 직종 열 — 막지 않고 버린 뒤 알린다(정책 §5 V12)
  csvJobCategoryIgnored: '직종은 이 회사에서 쓰지 않는 항목이라 직종 열의 값을 무시했습니다',
  // 파일 자체를 못 읽는 경우 — 스테이징을 만들지 않는다
  csvErrEmpty: '내용이 없는 파일이에요.',
  csvErrNotCsv: 'CSV 파일만 업로드할 수 있어요.',
  csvErrNotCsvOrXlsx: 'CSV 또는 XLSX 파일만 업로드할 수 있어요.',
  csvErrRead: '파일을 읽지 못했어요. 다시 시도해주세요.',
  // CSV 파싱 중(§3) — 드롭존 위
  csvReadingRows: '{n}행 읽는 중',
  csvErrNoRows: '헤더만 있고 읽을 행이 없어요.',
  csvErrMissingColumns: '필수 열이 없어요: {columns}',
  // 초과분을 잘라내지 않고 업로드 자체를 거부한다(§5 V10)
  csvErrTooManyRows: '{count}행이라 올릴 수 없어요. 한 번에 최대 {max}행까지 가능합니다. 파일을 나눠 올려주세요.',
};

/**
 * 초대에 실을 수 있는 권한 — **둘뿐이다** (PW-847).
 *
 * 🔴 `'manager'` 를 되살리지 말 것. 매니저는 저장하는 등급이 아니라 «그 사람이 어떤
 * 조직의 장인가» 라는 관계라, 초대에 실어 보낼 것이 없다.
 */
const ROLE_IDS = ['member', 'admin'];

/**
 * 일괄 지정 바가 받는 칸(§2-2). 소속은 넣지 않는다 — 바에 넣으면 소속별 조직장 예약까지
 * 여러 사람에게 함께 실려 «한 팀에 조직장 예약 여러 명»을 화면이 쉽게 만든다.
 */
const BULK_KEYS = ['role', 'jobLevel', 'jobFamily', 'jobTitle', 'jobDuty', 'jobCategory', 'workLocation', 'employmentType'];
/** 직군·직렬·직무는 한 묶음이다 — 따로 채우면 다른 직군의 직렬이 들어간다(INV-3 · E22). */
const AXIS_KEYS = ['jobFamily', 'jobTitle', 'jobDuty'];

let rowSeq = 0;
function blankRow(bulk) {
  rowSeq += 1;
  const row = {
    key: `r${rowSeq}`,
    email: '',
    name: '',
    jobPosition: '',
    hireDate: '',
    jobRank: '',
    nickname: '',
    employeeCode: '',
    managerEmail: '',
    teamIds: [],
    primaryTeamId: '',
    /** 조직장 «예약» — teamIds 의 부분집합. 가입 때 적용된다(§2-3 · 2026-09-15 David) */
    leaderTeamIds: [],
    extraOpen: false,
    failReason: null,
  };
  for (const k of BULK_KEYS) row[k] = bulk[k];
  return row;
}

/** 사람 카드에 어드민이 적은 값이 하나라도 있나 — 일괄 지정 바 기본값(역할 등)은 세지 않는다. */
const ROW_TEXT_KEYS = ['email', 'name', 'jobPosition', 'hireDate', 'jobRank', 'nickname', 'employeeCode', 'managerEmail'];
function isFilledRow(r) {
  return ROW_TEXT_KEYS.some((k) => String(r[k] ?? '').trim() !== '') || r.teamIds.length > 0;
}

/**
 * pivit-work PW-3661 «AI와 함께 설정하기» — 바깥이 넣은 사람(`{ key, name, email, teamId }`)을 직접 입력 사람 카드로 더한다.
 * 빈 카드는 대신하고, 상한(maxRows)을 넘는 사람은 넣지 않는다.
 * 같은 이메일 카드가 이미 있으면 한 사람으로 본다(PW-3956 E4) — 그 카드가 아직 미확인이고 이름이 다르면 나중 이름을 넣고
 * 앞 이름은 이름 칸 아래 `다른 값`(`aiAlt`)으로 남긴다. 소속이 다르면 같은 식으로 소속 칸 아래(`aiTeamAlt`)에 남긴다. 확인했거나 손으로 적은 카드는 그대로 둔다.
 * 권한은 처음 값 그대로(EMPTY_BULK). 더한 카드는 `ai: 'pending'`(미확인)이다 — 확인하기 전에는 보내지 않는다.
 */
function mergeAiRows(rows, aiRows, maxRows) {
  const next = rows.filter(isFilledRow);
  let changed = 0;
  for (const a of aiRows) {
    const email = normEmail(a.email ?? '');
    const name = String(a.name ?? '').trim();
    const at = email ? next.findIndex((r) => normEmail(r.email) === email) : -1;
    if (at >= 0) {
      const r = next[at];
      if (r.ai !== 'pending') continue;
      const old = r.name.trim();
      const oldTeam = r.primaryTeamId || r.teamIds[0] || null;
      const team = a.teamId && a.teamId !== oldTeam
        ? { teamIds: [a.teamId], primaryTeamId: reconcilePrimary([a.teamId], ''), aiTeamAlt: oldTeam ? { teamId: oldTeam, source: r.aiTeamSource ?? r.aiSource ?? '' } : (a.teamAlt ?? null) }
        : null;
      if (!team && (!name || name === old)) continue;
      next[at] = {
        ...r,
        ...team,
        aiSource: a.source ?? '',
        aiTeamSource: a.teamSource ?? a.source ?? '',
        ...(name && name !== old
          ? { name, aiAlt: old ? { name: old, source: r.aiSource ?? '' } : (a.alt ?? null) }
          : null),
      };
      changed += 1;
      continue;
    }
    if (next.length >= maxRows) continue;
    const teamIds = a.teamId ? [a.teamId] : [];
    next.push({
      ...blankRow(EMPTY_BULK),
      name,
      email: String(a.email ?? ''),
      teamIds,
      primaryTeamId: reconcilePrimary(teamIds, ''),
      ai: 'pending',
      aiSource: a.source ?? '',
      aiTeamSource: a.teamSource ?? a.source ?? '',
      aiAlt: a.alt ?? null,
      aiTeamAlt: a.teamAlt ?? null,
    });
    changed += 1;
  }
  return changed > 0 ? next : rows;
}

/** AI 가 채운 사람 카드 표시 — «AI 추천» 배지(늘) + 미확인일 때만 ✓ (pivit-work 앱 AiFillMark 와 같은 꼴) */
function AiRowMark({ state, label, source, disabled, onConfirm }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-xs)' }} data-testid="admin-invite-ai-mark" data-state={state}>
      <StatusBadge tone="ai" className="admin-pill">{label.badge}</StatusBadge>
      {state === 'pending' && source && (
        <span style={{ fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)', overflowWrap: 'anywhere', minWidth: 0 }} data-testid="admin-invite-ai-source">
          {source}
        </span>
      )}
      {state === 'pending' && (
        <AdminButton
          tone="primary"
          size="sm"
          disabled={disabled}
          onClick={onConfirm}
          aria-label={label.confirm}
          title={label.confirm}
          icon={<CheckGlyph size={12} />}
          data-testid="admin-invite-ai-confirm"
        />
      )}
    </span>
  );
}

const EMPTY_BULK = {
  role: 'member',
  jobLevel: '',
  jobFamily: '',
  jobTitle: '',
  jobDuty: '',
  jobCategory: '',
  workLocation: '',
  employmentType: '',
};

/**
 * 직군·직렬·직무 한 칸을 바꾼 뒤 아래 칸 정리 — 사람 카드와 일괄 지정 바가 같이 쓴다.
 *
 * **직군을 바꾸면 그 직군에 없는 직렬을 버린다(E19)**, 직렬이 바뀌면 그 직렬에 없는 직무를 버린다(INV-8).
 * 새 상위에서도 유효한 값이면 남긴다 — CSV 스테이징에서 «직군을 고쳐 쌍을 맞추는» 것이 정상 경로라,
 * 무조건 지우면 어드민이 파일에 적어 넣은 직렬이 말없이 사라진다.
 */
/**
 * 재입사 모드 행 — 비어 있는 칸만 이전 값으로 채운다(초대 §9 E8 ② · PW-1355). 이미 고친 칸은 덮지 않는다.
 * 권한은 «멤버»로 두고, 새 입사일은 비워 둔다(필수 — 어드민이 넣는다).
 */
/* 퇴사가 확정된 뒤에도 채우는 «고정값» — 그 사람을 가리키는 값이라 재입사해도 회사가 새로 정하지 않는다.
   소속·직급·직책·직군·직렬·직무·근무지·고용형태는 새 근로계약에서 다시 정하는 값이라, 퇴사가 확정되면
   (정정 기간 14일이 지나면) 분리 보관분을 다시 쓰지 않도록 비운다(PW-1423 · 퇴사 처리 §5-G-1 · L-68). */
const REHIRE_FIXED_FIELDS = ['name', 'employeeCode'];
const REHIRE_RENEWED_FIELDS = ['jobLevel', 'jobPosition', 'jobFamily', 'jobTitle', 'jobDuty', 'workLocation', 'employmentType'];

function withRehirePrefill(row, seed) {
  const next = { ...row, role: 'member' };
  const fields = seed.revertOpen ? [...REHIRE_FIXED_FIELDS, ...REHIRE_RENEWED_FIELDS] : REHIRE_FIXED_FIELDS;
  for (const k of fields) {
    if (!String(next[k] ?? '').trim() && seed[k]) next[k] = seed[k];
  }
  if (!next.email) next.email = seed.email;
  if (seed.revertOpen && next.teamIds.length === 0 && Array.isArray(seed.teamIds) && seed.teamIds.length > 0) {
    next.teamIds = [...seed.teamIds];
    next.primaryTeamId = seed.primaryTeamId || (seed.teamIds.length >= 2 ? seed.teamIds[0] : '');
  }
  return next;
}

function cleanAxis(next, p, laddersByFamily, dutiesByLadder) {
  const n = { ...next };
  if (p.jobFamily !== undefined && p.jobTitle === undefined) {
    if (jobPairIssue(laddersByFamily, n.jobFamily, n.jobTitle)) n.jobTitle = '';
  }
  if ((p.jobFamily !== undefined || p.jobTitle !== undefined) && p.jobDuty === undefined && n.jobDuty) {
    if (jobPairIssue(dutiesByLadder, n.jobTitle, n.jobDuty)) n.jobDuty = '';
  }
  return n;
}

/** 「추가 정보」에 접힌 칸 — 접혀 있어도 몇 개 넣었는지 버튼에 적는다(§2-3 · E6 개정). */
const EXTRA_KEYS = ['jobRank', 'jobCategory', 'nickname', 'employeeCode', 'managerEmail'];

/**
 * 옵션 목록 → Select 항목. 값이 비어 있어도 '미지정' 은 항상 남긴다.
 *
 * `placeholder` 는 **비활성 사유를 그 칸에서 말하기 위한 것**이다. 직렬은 직군을
 * 고르기 전까지 잠기는데(INV-3 · PW-412), 그때 목록이 비었다고 `옵션 없음 — 조직
 * 설정에서 추가` 를 띄우면 원인을 엉뚱한 곳으로 가리킨다 — 조직 설정에는 직렬이
 * 멀쩡히 있고, 어드민이 할 일은 직군을 먼저 고르는 것이다.
 */
function OptionSelect({
  id, label, value, onChange, options, labels, disabled, placeholder,
  loadFailed = false, onRetry,
}) {
  const list = Array.isArray(options) ? options.filter(Boolean) : [];
  /* 비어 있는 것과 못 불러온 것을 가른다(§3) — 둘 다 「옵션 없음」이면 어드민이 조직 설정에 가서
     멀쩡히 있는 값을 찾게 된다. `placeholder` 가 있는 칸(잠긴 직렬·고정 4종 고용형태)은 사유를
     이미 그 칸이 말하므로 둘 다 아니다. */
  // 고정 4종 고용형태도 앱이 같은 조회로 받는다 — 못 받았으면 «미지정»만 남기지 않고 실패를 말한다
  const failed = (!placeholder || placeholder === labels.unset) && list.length === 0 && loadFailed;
  const empty = !placeholder && list.length === 0 && !loadFailed;
  const blankText = failed ? labels.optionsLoadFailed : placeholder || (empty ? labels.optionsEmptyShort : labels.unset);
  return (
    <label className="admin-inv-field">
      <span className="admin-inv-label" id={`${id}-label`}>{label}</span>
      {/* title — 칸이 좁으면 «옵션 없음 — 조직 설정에서 추가» 같은 사유 글이 잘린다(PW-1883 14px 글씨).
          잘려도 마우스를 올리면 끝까지 읽힌다. */}
      <Select
        id={id}
        className="admin-inv-select"
        value={value}
        searchable
        title={value ? value : blankText}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
      >
        <option value="">{blankText}</option>
        {list.map((o) => (
          <option key={o} value={o}>{o}</option>
        ))}
      </Select>
      {failed && onRetry && (
        <button type="button" className="admin-emp-btn is-ghost is-sm" data-testid={`${id}-retry`} onClick={onRetry}>
          {labels.retry}
        </button>
      )}
    </label>
  );
}

/**
 * 검색어와 맞는 첫 부분만 굵게 — 어느 글자가 맞았는지 바로 보이게(PW-3865).
 * 고를 수 있는 줄에만 쓴다 — 고른 소속 줄은 디자이너 .is-selected 처럼 한 색(초록)이어야 한다.
 * `query` 는 이미 소문자·앞뒤 공백을 뗀 값이다. 대소문자만 다른 원문 글자는 그대로 보인다.
 */
function markQuery(name, query) {
  const lower = name.toLowerCase();
  // 소문자로 바꾸면 길이가 달라지는 글자(İ 등)가 있으면 자리가 어긋나니 굵게 하지 않는다.
  if (!query || lower.length !== name.length) return name;
  const at = lower.indexOf(query);
  if (at < 0) return name;
  return (
    <>
      {name.slice(0, at)}
      <strong className="admin-inv-team-hit">{name.slice(at, at + query.length)}</strong>
      {name.slice(at + query.length)}
    </>
  );
}

/**
 * 소속 칸 — 검색해서 고른다 (§2-3 「소속 칸」 · PW-1310).
 *
 * 검색어가 있을 때만 결과를 연다 — 종전처럼 빈 검색어로 전체 트리를 늘어놓으면 조직이 많을 때
 * 길고 상·하위가 헷갈렸다(알파 테스트 제보). 결과에는 맞는 조직과 그 **조상 경로**를 남기고
 * 조상은 고를 수 없게 흐리게 둔다(P5 — 종전은 조상을 지워 어느 «개발팀»인지 몰랐다).
 * depth 당 들여쓰기(P1) · 상위 조직도 고를 수 있다(P3) · 이미 고른 조직은 다시 못 고른다.
 * 결과 0건이어도 조직을 만들자고 하지 않는다 — 초대 경로에서 만들면 오타가 유령 조직이 된다(V8 · E24).
 */
function TeamSearchField({
  rowKey, tree, row, labels, disabled, onPick, onRemove, onPrimary, onLeader, loadFailed = false, onRetry,
  teamHeads = {},
}) {
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const q = query.trim().toLowerCase();
  const picked = row.teamIds;
  const searching = picked.length === 0 || adding;

  const results = useMemo(() => {
    if (!q) return [];
    const hits = new Set(tree.filter((e) => e.name.toLowerCase().includes(q)).map((e) => e.id));
    const keep = new Set(hits);
    for (const e of tree) if (hits.has(e.id)) for (const a of e.ancestorIds) keep.add(a);
    return tree.filter((e) => keep.has(e.id)).map((e) => ({ ...e, isHit: hits.has(e.id) }));
  }, [tree, q]);

  if (tree.length === 0 && loadFailed) {
    return (
      <p className="admin-inv-hint" role="alert" data-testid={`inv-${rowKey}-teams-failed`}>
        {labels.teamsLoadFailed}{' '}
        {onRetry && (
          <button type="button" className="admin-emp-btn is-ghost is-sm" onClick={onRetry}>{labels.retry}</button>
        )}
      </p>
    );
  }
  if (tree.length === 0) {
    return <p className="admin-inv-hint">{labels.teamsEmpty}</p>;
  }

  const byId = new Map(tree.map((e) => [e.id, e]));
  const example = tree.find((e) => e.depth > 0)?.name ?? tree[0].name;
  const pick = (id) => {
    onPick(id);
    setQuery('');
    setAdding(false);
  };

  return (
    <div className="admin-inv-teams">
      {picked.length > 0 && (
        <ul className="admin-inv-picked" aria-label={labels.teamPicked}>
          {picked.map((id) => {
            const e = byId.get(id);
            const names = e ? e.pathNames : [id];
            const path = names.join(' › ');
            const leader = row.leaderTeamIds.includes(id);
            return (
              <li key={id} className="admin-inv-picked-row">
                <span className="admin-inv-picked-path" title={path}>
                  {names.slice(0, -1).map((n, i) => (
                    <span key={`${n}-${i}`} className="admin-inv-picked-anc">{n} › </span>
                  ))}
                  {/* 조직장 예약이면 사람 표시(P9) */}
                  {leader && <IconUser size={12} />}
                  <span className="admin-inv-picked-name">{names[names.length - 1]}</span>
                </span>
                {picked.length >= 2 && (
                  <Radio
                    className="admin-inv-picked-opt"
                    name={`inv-${rowKey}-primary`}
                    checked={row.primaryTeamId === id}
                    disabled={disabled}
                    onChange={() => onPrimary(id)}
                    label={labels.primaryTeam}
                  />
                )}
                <Checkbox
                  className="admin-inv-picked-opt"
                  inputClassName="dp-check-input"
                  checked={leader}
                  disabled={disabled}
                  onChange={() => onLeader(id)}
                  label={labels.leaderReserve}
                />
                <button
                  type="button"
                  className="admin-emp-btn is-ghost is-sm"
                  aria-label={fmt(labels.teamRemove, { path })}
                  title={fmt(labels.teamRemove, { path })}
                  disabled={disabled}
                  onClick={() => onRemove(id)}
                >
                  <IconX size={12} />
                </button>
                {/* [PW-2348 · 초대 §2-3] 지금 조직장이 있는 조직에 조직장으로 초대하면 교체 안내 — 보내기는 막지 않는다 */}
                {leader && teamHeads[id]?.name && (
                  <p
                    className="admin-inv-hint"
                    style={{ flexBasis: '100%' }}
                    role="status"
                    data-testid={`inv-${rowKey}-leader-replace`}
                  >
                    {fmt(labels.leaderReplaceNotice, { name: teamHeads[id].name })}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {searching ? (
        <div className="admin-inv-team-searchbox">
          <input
            type="text"
            className="admin-inv-team-search"
            value={query}
            disabled={disabled}
            placeholder={fmt(labels.teamSearchExample, { name: example })}
            aria-label={labels.teamSearch}
            onChange={(e) => setQuery(e.target.value)}
          />
          {q && (
            <div className="admin-inv-team-list" role="listbox" aria-label={labels.teams}>
              {results.map((e) => {
                const already = picked.includes(e.id);
                const selectable = e.isHit && !already;
                return (
                  <button
                    key={e.id}
                    type="button"
                    role="option"
                    aria-selected={already}
                    aria-disabled={!selectable}
                    disabled={!selectable || disabled}
                    className={`admin-inv-team-row${e.isHit ? '' : ' is-ancestor'}${already ? ' is-on' : ''}`}
                    // 들여쓰기는 depth 별 시각 표현이다(P1 · depth 당 12px). 첫 칸 12 는 원온원 «원온원 추가» 고르기 목록 줄 여백(PW-3865).
                    style={{ paddingLeft: `calc(var(--spacing-lg) + ${e.depth} * var(--spacing-lg))` }}
                    title={e.pathLabel}
                    // 맞는 글자를 굵게 감싸도 줄 이름은 조직 이름 그대로 읽히게(굵은 조각 사이에 띄어쓰기가 끼지 않게).
                    // 고른 소속 줄은 «고른 소속» 꼬리표까지 이름에 담는다(aria-label 이 줄 안 글을 덮으므로).
                    aria-label={already ? `${e.name} ${labels.teamPicked}` : e.name}
                    onClick={() => pick(e.id)}
                  >
                    <span className="admin-inv-team-name">{selectable ? markQuery(e.name, q) : e.name}</span>
                    {already && <span className="admin-inv-hint admin-inv-team-tag">{labels.teamPicked}</span>}
                  </button>
                );
              })}
              {results.length === 0 && <p className="admin-inv-hint admin-inv-team-none">{labels.teamSearchNone}</p>}
            </div>
          )}
          {adding && picked.length > 0 && (
            <button
              type="button"
              className="admin-emp-btn is-ghost is-sm"
              onClick={() => { setAdding(false); setQuery(''); }}
            >
              {labels.teamAddCancel}
            </button>
          )}
        </div>
      ) : (
        <button
          type="button"
          className="admin-emp-btn is-ghost is-sm admin-inv-team-add"
          disabled={disabled}
          onClick={() => setAdding(true)}
        >
          <IconPlus size={14} />{labels.teamAdd}
        </button>
      )}
    </div>
  );
}

const DEFAULT_MODES = ['direct', 'csv'];

/*
 * 전건 실패 처리 (§8) — `onSend` 가 던진 값의 `code` 를 본다(앱이 서버 사유 코드를 싣는다).
 *  · `FORBIDDEN`(403) — 권한이 사라졌다. 창을 닫는다(어디로 보낼지는 앱이 정한다)
 *  · `SEAT_LIMIT_EXCEEDED`(402) — 행을 그대로 두고 좌석 부족 빨간 배너
 *  · `notified: true` — 앱이 이미 사유를 알렸다(이용 정지·요금제 잠금 토스트). 행을 그대로 두고 배너를 띄우지 않는다 —
 *    「잠시 후 다시 시도」는 결제 전에는 풀리지 않는 거절에 맞지 않고, 같은 사유를 두 번 말하게 된다
 *  · 그 밖(네트워크 끊김·시간 초과 포함) — 행을 그대로 두고 「보내지 못했어요」
 */
function sendFailureClosesModal(e) {
  return Boolean(e) && typeof e === 'object' && e.code === 'FORBIDDEN';
}
function sendFailureNotified(e) {
  return Boolean(e) && typeof e === 'object' && e.notified === true;
}
/* 실패가 전부 좌석 부족이면 좌석 배너로 말한다(§8 `SEAT_LIMIT_EXCEEDED` — 행 유지 + 빨간 배너).
   「N건 실패 — 사유를 확인하세요」로는 무엇을 해야 하는지(플랜 변경)가 안 보인다. */
function allSeatFailures(failed) {
  return failed.length > 0 && failed.every((f) => f.reason === 'SEAT_LIMIT_EXCEEDED');
}
function isSeatFailure(e) {
  return Boolean(e) && typeof e === 'object' && e.code === 'SEAT_LIMIT_EXCEEDED' && !sendFailureNotified(e);
}
function partialFailBanner(failed, labels) {
  return allSeatFailures(failed)
    ? labels.seatNone
    : fmt(labels.partialFail, { n: failed.length });
}
function sendFailureBanner(e, labels) {
  if (sendFailureNotified(e)) return '';
  const code = e && typeof e === 'object' ? e.code : undefined;
  return code === 'SEAT_LIMIT_EXCEEDED' ? labels.seatNone : labels.sendError;
}

/** AI 사람 카드 → 바깥(`ai.onLeft` · `ai.onHeld`)에 돌려줄 사람 */
const aiPersonOf = (r) => ({
  name: r.name, email: r.email, teamId: r.primaryTeamId || r.teamIds[0] || null, source: r.aiSource ?? '', alt: r.aiAlt ?? null, teamSource: r.aiTeamSource ?? r.aiSource ?? '', teamAlt: r.aiTeamAlt ?? null,
});

export default function AdminInviteModal({
  open = false,
  onClose,
  onSend,
  /** pivit-work PW-3286 «접근 권한» — 거짓이면 권한 고르기에 «어드민»이 없다(어드민이 아닌 사람이 역할로 초대할 때). 기본은 참(지금 그대로). */
  canInviteAdmin = true,
  orgUnits = [],
  /** 이미 워크스페이스 멤버인 이메일 (V5) */
  existingEmails = [],
  /**
   * CSV 상급자(이메일) 칸이 「회사 구성원인가」를 볼 명부. 안 주면 `existingEmails` 를
   * 쓴다(종전 동작). 「이미 구성원」과 기준이 다를 수 있어 따로 받는다(PW-1056).
   */
  supervisorEmails,
  /**
   * 직접 입력 «상급자» 칸의 후보 — `{ email, name }`(퇴사자 제외 · PW-1310). 안 주면 칸이 없다.
   * 값은 CSV 상급자 열과 같은 이메일로 싣는다.
   */
  supervisorCandidates = null,
  /** 대기 중 초대가 있는 이메일 (V6) — «초대 대기 중»으로 막고, `onResendPending` 이 있으면 그 줄에 [재발송]을 둔다 */
  pendingEmails = [],
  /**
   * V6 [재발송] — `(email) => Promise`. 그 이메일의 대기 초대를 새 링크로 다시 보낸다. 성공하면 그 줄을 걷는다.
   * 거절되거나 `false` 로 끝나면 줄을 남기고 오류를 보인다.
   * 안 주면 버튼이 없다(PW-1331).
   */
  onResendPending,
  /**
   * 명부에 있지만 **아직 가입하지 않은** 사람의 이메일 (V5) — «이미 멤버입니다»로 막고, 목록의 «초대 보내기»를
   * 가리키는 안내를 붙인다(PW-1331 · 2026-10-06 기획 확정). 다시 보내는 입구는 목록 하나다.
   */
  resendEmails = [],
  /** 명부의 퇴사자 이메일 — 초대를 보내지 않는다 (PW-1331). 재입사 대상(`rehireMembers`)이면 그쪽이 먼저다. */
  terminatedEmails = [],
  /** 내부 추천인으로 받지 않는 회사 사람(재직상태 «기타») — 칸만 «구성원이 아닌 이메일» (pivit-work PW-3618) */
  referrerBlockedEmails = [],
  /**
   * 재입사 대상 퇴사자 (PW-1355 · 초대 §9 E8) — `{ email, name, employeeCode, teamIds, primaryTeamId, jobLevel,
   * jobPosition, jobFamily, jobTitle(직렬), jobDuty, workLocation, employmentType, revertOpen }`.
   * 이 이메일을 넣은 행은 «재입사 모드»다: 배지·안내, 새 입사일 필수, 권한 «멤버» 고정, 비어 있는 칸은 이전 값으로 채운다.
   * `revertOpen` 이 아니면(퇴직 처리 완료 뒤) 이름·사번·이메일만 채운다(PW-1423 · 퇴사 처리 §5-G-1).
   */
  rehireMembers = [],
  /** 이 이메일의 재입사 대상으로 미리 채운 한 명으로 연다 — 목록 행 «재입사 초대» (PW-1355). */
  rehireOf = null,
  /**
   * { limit, remaining, active } — null 이면 조회 실패(발송은 허용, 서버 402 가 최종 방어).
   * `active`(활성 좌석)가 있으면 머리글이 `활성 좌석 N/상한`, 없으면(옛 호스트) `남은 좌석 N석`.
   */
  seats = null,
  /**
   * 좌석 조회가 아직 끝나지 않았나 — true 이고 `seats === null` 이면 머리글을 «활성 좌석 확인 중»으로 쓴다.
   * 주지 않으면 `seats === null` 은 종전대로 «못 불러왔어요»다(pivit-work PW-2695 — 조회 전에 창을 열면
   * 실패로 보였다).
   */
  seatsLoading = false,
  /**
   * true 면 좌석 상한이 있을 때만 머리글 좌석 요약을 그린다 — 상한이 없거나(`seats.limit === null`)
   * 못 불러왔으면(`seats === null`) 요약 줄을 빼고 그리지 않는다. 회원가입 «구성원 초대» CSV 창이 켠다
   * (pivit-work PW-2500 · 온보딩 정책 §9-2 «조건» 행). 어드민 창은 기본값 그대로 늘 그린다.
   */
  seatSummaryLimitedOnly = false,
  /**
   * 보내는 동안의 진행 수 `{ current, total }` — 보내는 중(`sending`)일 때 푸터 왼쪽 요약 줄을
   * `labels.sendingProgress`(«{m}명 중 {n}명 보내는 중»)로 바꾼다. 한 명씩 차례로 보내는 회원가입
   * «구성원 초대» CSV 창이 넘긴다(pivit-work PW-754 · 온보딩 정책 §5-1 «보내는 동안의 표시»).
   * 어드민 창은 한 번의 요청으로 보내 넘기지 않는다 — null 이면 종전 요약 줄 그대로다.
   */
  sendProgress = null,
  /**
   * 협의 단가 계약 — `{ maxSeats, overageSeatPrice, seatPrice, activeSeats }`. 정가 플랜은 null.
   * «활성 좌석 + 좌석을 차지할 행»이 `maxSeats` 를 넘으면 warning 배너만 띄운다(§4-4-B).
   * 🔴 발송은 막지 않는다 — 좌석 상한(Free)과 달리 이건 금액이 늘어난다는 안내다.
   */
  contract = null,
  /**
   * 머리글 좌석 요약 뒤에 붙는 청구 안내 — `{ text, emphasis }` (초대 정책 §4-4-A · W60).
   * 첫 주기 즉시 청구는 `emphasis: true`(강조색), 다음 청구일 반영은 `false`. 문구·금액은 앱이
   * 서버 미리보기로 만든다(화면은 금액을 계산하지 않는다). null 이면 안 붙인다(무료·유효 행 0).
   */
  billingNotice = null,
  /** 좌석을 차지할 유효 행 수가 바뀔 때 `(n) => void` — 앱이 이 수로 청구 미리보기를 다시 부른다. */
  onSeatNeedChange,
  /** 받는 사람 가운데 좌석에 세지 않는 사람 수가 바뀔 때 (pivit-work PW-4219). */
  onSeatFreeChange,
  /**
   * { jobLevel: [], jobFamily: [], jobTitle: [], workLocation: [], employmentType: [] } — `jobTitle` 은 **직렬**.
   * `employmentType` 은 회사가 등록하는 값이 아니라 시스템 고정 4종이다(PW-1299) — 비어 있어도
   * «옵션 없음 — 설정에서 추가»로 보내지 않는다(추가할 화면이 없다).
   */
  fieldOptions = {},
  /**
   * 선택지 이름표 `{ 칸 키: { 저장값: 이름 } }`(조직 설정 정책 §4-4 · E9). CSV 양식 예시 줄과 CSV 읽기가 쓴다 —
   * 예시 줄은 지금 이름(«CEO» · 영어 화면 «Assistant manager»)으로 적고, 올린 파일의 그 이름은 저장값으로 읽는다(spec-i18n §4-2).
   */
  valueLabels = null,
  /** PALBIT 이 처음 넣어 준 선택지 이름의 영어 `{ 칸 키: { 한국어: 영어 } }` — 화면 언어와 상관없이 올린 파일의 영어 이름을 그 선택지로 읽는다(pivit-work PW-4581). */
  csvOptionNamesEn = null,
  /**
   * 직군 값 → 그 직군의 직렬 값 목록 (§1-3-d 매핑, INV-3).
   *
   * 직렬 Select 를 이 표로 좁히고, 직군을 고르기 전에는 잠근다. **비어 있으면
   * 좁히지 않는다** — 매핑 조회 실패로 선택지를 0으로 만들면 값을 아예 넣지 못하는데
   * 화면은 그 이유를 말해주지 못한다. 그 경우 서버(422 INVALID_JOB_PAIR)가 판정한다.
   */
  laddersByFamily = {},
  /** 직렬 값 → 그 직렬의 직무 값 목록 (INV-8). CSV 의 `(직렬, 직무)` 짝을 본다(PW-902). */
  dutiesByLadder = {},
  /**
   * 선택지 조회가 실패했나 (§3) — `true` 면 비어 있는 칸이 「옵션 없음」 대신 `옵션을 불러오지 못했어요`
   * + [다시 시도](`onRetryFieldOptions`)를 보인다. 창은 막지 않는다(이메일·이름만으로도 초대가 된다).
   */
  fieldOptionsFailed = false,
  onRetryFieldOptions,
  /** 조직 조회가 실패했나 (§8) — 소속 칸이 `조직을 불러오지 못했어요` + [다시 시도](`onRetryOrgUnits`). */
  orgUnitsFailed = false,
  onRetryOrgUnits,
  /** 「옵션 없음」 칸의 [조직 설정 →] (§2-2 · E20). 안 주면 버튼 없이 글만 남는다. */
  onOpenFieldOptions,
  /** 이 회사 스쿼드 이름 — CSV 스쿼드 칸 확인. 못 받았으면 `null`(서버가 판정한다). */
  squadNames = null,
  /** 조직장이 있는 조직 id — CSV 상급자 칸이 쓰이지 않는 줄을 안내한다(PW-902). */
  headTeamIds = [],
  /**
   * 조직 id → 지금 조직장 `{ id, name }` (PW-2348). 조직장 체크 아래 교체 안내와, 보낼 때 본 조직장
   * (`seenLeaderIds`)으로 쓴다. 안 주면 안내 없이 «비어 있었다»(`null`)로 보낸다.
   */
  teamHeads = {},
  /**
   * 이 조직이 직종을 쓰는가 (PW-644 · 선택 적용). `true` 일 때만 직종 칸·CSV 열이 생긴다.
   * 켰는지 못 읽었으면 호출부가 `false` 를 넘긴다 — 칸이 없을 뿐 초대는 그대로 된다
   * (정책 §7: 스위치 하나 때문에 초대를 막지 않는다). 선택지는 `fieldOptions.jobCategory`.
   */
  jobCategoryEnabled = false,
  /** 층 · 자리 유형 열 — 앱이 회사 자산을 끈 곳(pivit-work prod)은 `false` 로 넘겨 양식 · 표 · 검사에서 뺀다(PW-2834). */
  seatFieldsEnabled = true,
  /** 직접 입력에서 어드민으로 보낼 때 «이메일 다시 검토 / 구성원 초대 함께 보내기»를 고르게 한다(§6-1 · PW-4293).
   *  보내지 않고 명단에 담기만 하는 곳(회사 세팅)은 `false` — 종전 «어드민 권한으로 초대합니다» 창. */
  adminEmailReview = true,
  onGoBilling,
  /**
   * pivit-work PW-3506 (초대 정책 §4-4-C «연간 구독 — 보낼 때 막힘») — 주면 좌석 막힘 줄을 앱이 그린다.
   * `({ left, need }) => ReactNode | null` · 보내려는 수(need)가 빈 자리(left)보다 많을 때와, 보내는 순간 서버가 좌석으로
   * 거절했을 때(left 0) 부른다. 이때 창의 «남은 좌석 없음»·«모자람» 배너는 그리지 않는다(결제 권한자 [좌석 n개 추가] ·
   * 그 밖 «결제 권한자에게 요청»처럼 역할에 따라 갈리는 줄은 앱만 안다). 안 주면 종전 그대로.
   */
  renderSeatBlock,
  /** pivit-work PW-3506 — 참이면 머리의 좌석 표기가 `labels.seatsVacant`(«빈 자리 {n}석», n = 남은 좌석)다. 연간 구독. */
  seatsVacant = false,
  maxRows = INVITE_MAX_ROWS,
  /*
    ── 앱이 정하는 규칙 (PW-1057) ──
    초대는 서버가 최종 판정한다. 화면이 서버와 다른 기준으로 줄을 통과시키면 일괄 발송에서
    그 한 줄 때문에 나머지까지 못 나갔다. 규칙은 앱이 서버와 맞춰 넘기고 이 창은 쓰기만 한다.
    안 넘기면 예전 판정 그대로다.
  */
  /** 초대 이메일 칸 판정 — 기본은 모양만 보는 `emailOk`. */
  emailValid = emailOk,
  /**
   * 새로 초대하지 못하는 개인 메일이면 그 도메인, 아니면 `null` (V18 · pivit-work PW-4323). 직접 입력과 CSV 의 업무 이메일만 본다 —
   * 이미 멤버 · 초대 대기 중이면 그 안내가 먼저고, 재입사 초대는 막지 않는다. 안 넘기면 보지 않는다.
   */
  personalEmailDomainOf = null,
  /**
   * CSV 에 개인 메일 행이 남아도 그 행을 빼고 나머지를 보낸다 — 온보딩 초대 정책 탭 4. 켜면 표 위에 «개인 메일 N명은 …» 줄도 뜬다.
   * 기본(어드민 창)은 개인 메일 행을 고칠 때까지 막는다 — 어드민 초대 정책 V18 · TC-ADM-1027 (pivit-work PW-4323).
   * 그 밖의 오류 행은 어느 창이든 빼고 보낸다(PW-902).
   */
  csvSkipPersonalEmail = false,
  /** 이름 글자 수 상한 — `null` 이면 보지 않는다. */
  nameMaxLength = null,
  /** CSV 칸(열 key) → `{ maxLength?, maxItems?, itemMaxLength? }`. */
  csvFieldLimits = {},
  /** CSV 조직경로 글자 → 조직 id(못 찾으면 `null`). 없으면 이 창의 경로 해석을 쓴다. */
  resolveOrgPath = null,
  /** CSV 고용상태 중 초대에 쓸 수 없는 코드(예: `['terminated']`) — 그 줄을 오류로 세운다(PW-1042). */
  csvBlockedEmploymentStatuses = [],
  /**
   * 사번 겹침 확인 — 회사 사람들의 `{ code, email }`. 못 받았으면 `null`(서버가 판정한다).
   * CSV 탭과 직접 입력 탭(V16 · PW-1310)이 같은 명부를 쓴다.
   */
  csvEmployeeCodeOwners = null,
  /**
   * 넣은 사번이 바뀔 때 `(pairs: { code, email }[]) => void` — 지금 탭(직접 입력·CSV)에서 사번을 넣은 줄의 사번과 이메일.
   * 회사 사번 명부를 받을 수 없는 사람(초대만 맡음)에게 앱이 그 사번만 서버에 묻고, 막힐 사번을
   * `csvEmployeeCodeOwners` 로 돌려준다(pivit-work PW-3701 · 초대 정책서 V16). 같은 짝이면 다시 부르지 않는다.
   */
  onEmployeeCodesChange,
  /**
   * `.xlsx` 파일 → CSV 글자. 넘기면 CSV 탭이 `.xlsx` 도 받는다(엑셀 읽기는 앱이 맡는다).
   * 안 넘기면 `.csv` 만 받는다.
   */
  readSpreadsheet = null,
  /**
   * 남은 좌석을 쓰지 않는 이메일 — 예: 이 회사를 떠났던 사람을 다시 부르는 초대.
   * 이 이메일의 줄은 좌석 부족 판정에서 세지 않는다(서버와 같은 셈).
   */
  seatExemptEmails = [],
  /** 좌석으로 세지 않는 이메일인가 (pivit-work PW-4219 · 초대 정책 §4-4-D). 안 넘기면 모두 좌석으로 센다. */
  isSeatFreeEmail = null,
  /*
    ── 다른 화면이 이 창을 빌려 쓸 때 (PW-1233 · 온보딩 「구성원 초대」의 CSV) ──
    안 넘기면 어드민 창 그대로다.
  */
  /** 보여 줄 탭 — `['csv']` 처럼 하나만 주면 탭 줄을 그리지 않고 그 탭으로 연다. */
  modes = DEFAULT_MODES,
  /** 창을 열 때 바로 읽을 CSV 파일 — 다른 화면에서 이미 고른 파일을 이어받는다. */
  initialCsvFile = null,
  /** CSV 한 번에 받는 줄 수 상한. */
  csvMaxRows = INVITE_CSV_MAX_ROWS,
  /**
   * `(csvRows, fieldOptions) => { fieldOptions, notices? }` — CSV 판정·칸 선택지에 쓸 값을
   * 호출부가 고친다(예: 온보딩은 목록에 없는 직급·직책을 「새로 추가될 값」으로 받는다, PW-1235).
   * `notices` 는 표 위에 안내로 보인다. 안 넘기면 `fieldOptions` 그대로.
   */
  prepareCsvOptions = null,
  /**
   * pivit-work PW-3661 «AI와 함께 설정하기» 4 단계 — 바깥이 채워 넣는 사람.
   * `{ rows: [{ key, name, email, teamId }], onTaken(keys), labels: { badge, confirm, pending, skipped, confirmAll } }`.
   * 창이 열려 있으면 처음 보는 `key` 의 사람을 직접 입력 카드로 더하고 `onTaken` 으로 알린다(바깥은 그 줄을 걷는다).
   * 더한 카드는 노랑 + «AI 추천» + ✓ — ✓ 하거나 값을 고치면 초록(확인). 🔴 보내기는 확인한 카드만 보낸다 —
   * `showSource` 를 주면 «AI 추천» 옆에 그 사람의 `source`(어디서 왔는지)를 작은 글로 보인다(PW-3956).
   * 미확인 카드는 창에 노란 채 남고 `labels.skipped`(«확인하지 않은 {n}칸은 …»)를 보인다. 안 주면 종전 그대로.
   */
  ai = null,
  labels: providedLabels,
}) {
  const roleIds = canInviteAdmin ? ROLE_IDS : ROLE_IDS.filter((id) => id !== 'admin');
  const labels = useMemo(
    () => ({ ...DEFAULT_LABELS, ...(providedLabels || {}) }),
    [providedLabels],
  );
  const tree = useMemo(() => buildOrgTree(orgUnits), [orgUnits]);
  const rehireByEmail = useMemo(
    () => new Map(rehireMembers.filter((m) => m?.email).map((m) => [normEmail(m.email), m])),
    [rehireMembers],
  );

  const [bulk, setBulk] = useState(EMPTY_BULK);
  /* 목록 행 «재입사 초대»로 열면 그 퇴사자로 미리 채운 한 명으로 시작한다(PW-1355). 창은 열 때 새로 붙으므로
     처음 상태에서 채운다 — 아래 «다시 열기» 정리는 이미 붙어 있던 창에만 돈다. */
  const rehireSeedOf = () => (rehireOf ? rehireByEmail.get(normEmail(rehireOf)) : null);
  const [rows, setRows] = useState(() => {
    const seed = rehireSeedOf();
    return [seed ? withRehirePrefill(blankRow(EMPTY_BULK), seed) : blankRow(EMPTY_BULK)];
  });
  /* 모드 2종(§1). CSV 행은 **직접 입력 행과 따로** 들고 있다 — 탭을 옮겼다고 반대
     탭의 입력이 사라지면, 500행을 올려 두고 직접 입력을 확인하러 간 순간 파일을
     다시 올려야 한다. 발송은 보고 있는 탭의 행만 보낸다. */
  const firstMode = modes[0] ?? 'direct';
  const [mode, setMode] = useState(initialCsvFile ? 'csv' : firstMode);
  const [csvRows, setCsvRows] = useState([]);
  const [csvError, setCsvError] = useState('');
  // CSV 를 읽는 중이면 그 줄 수(모르면 0) — 드롭존 위에 `N행 읽는 중`(§3). null 이면 안 읽는 중
  const [csvReading, setCsvReading] = useState(null);
  const [csvNotices, setCsvNotices] = useState([]);
  const [dragOver, setDragOver] = useState(false);
  const [confirmAdmin, setConfirmAdmin] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  // 닫기 확인이 뜨면 초점은 [계속 작성]에 둔다(§6-2) — 버리기가 빨간 버튼이라도
  // 습관처럼 Enter 를 누르면 입력이 남아야 한다 (PW-1311).
  const discardKeepRef = useRef(null);
  useEffect(() => {
    if (confirmDiscard) discardKeepRef.current?.focus();
  }, [confirmDiscard]);
  // [이메일 다시 검토]로 확인 창을 닫으면 첫 어드민의 이메일 칸으로 돌아가 글자를 골라 둔다(§6-1 · PW-4293)
  const reviewEmailId = useRef(null);
  useEffect(() => {
    if (confirmAdmin || !reviewEmailId.current) return;
    const input = document.getElementById(reviewEmailId.current);
    reviewEmailId.current = null;
    input?.focus();
    input?.select();
  }, [confirmAdmin]);
  const [banner, setBanner] = useState('');
  /* PW-3506 — 보내는 순간 서버가 좌석으로 거절함(`renderSeatBlock` 이 있을 때만). 앱이 좌석을 다시 읽어 오면(seats 바뀜) 푼다. */
  const seatKey = seats ? `${seats.limit}/${seats.remaining}` : '';
  const [seatRejectedAt, setSeatRejectedAt] = useState(null);
  const seatRejected = seatRejectedAt !== null && seatRejectedAt === seatKey;
  const setSeatRejected = () => setSeatRejectedAt(seatKey);
  const [sending, setSending] = useState(false);
  const [undoRows, setUndoRows] = useState(null);
  const [applyToast, setApplyToast] = useState('');
  const undoTimer = useRef(null);
  /* PW-3661 — 더한 AI 사람의 key · 방금 보내기에서 빠진 미확인 카드 수 */
  const [aiSeen, setAiSeen] = useState(() => new Set());
  const [aiSkipped, setAiSkipped] = useState(0);

  /* 모달을 다시 열면 깨끗한 상태로 시작한다 — 지난 발송의 실패 행이 남아 있으면
     어드민이 "또 보내야 하는 사람" 으로 오해한다.

     "이전 props 와 비교해 렌더 중 상태 조정" 패턴(OrgTreePicker 선례)을 쓴다.
     effect 안 setState 는 캐스케이드 렌더가 되고, 한 프레임 동안 **지난 입력이
     그대로 보이는** 화면이 실제로 그려진다. */
  const [wasOpen, setWasOpen] = useState(open);
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setBulk(EMPTY_BULK);
      const rehireSeed = rehireSeedOf();
      setRows([rehireSeed ? withRehirePrefill(blankRow(EMPTY_BULK), rehireSeed) : blankRow(EMPTY_BULK)]);
      setMode(initialCsvFile ? 'csv' : firstMode);
      setCsvRows([]);
      setCsvError('');
      setCsvNotices([]);
      setBanner('');
      setConfirmAdmin(false);
      setConfirmDiscard(false);
      setUndoRows(null);
      setApplyToast('');
      setAiSkipped(0);
    }
  }

  /* PW-3661 — 바깥(AI)이 넣은 사람을 직접 입력 카드로 더한다. 열려 있을 때만 — 위 «다시 열기» 정리 뒤에 더해진다.
     본 key 는 기억해 두어 바깥이 걷기 전 다시 그려져도 두 번 더하지 않는다. */
  const aiFresh = open && ai?.rows ? [...(ai.kept ?? []), ...ai.rows].filter((a) => !aiSeen.has(a.key)) : [];
  if (aiFresh.length > 0) {
    setAiSeen(new Set([...aiSeen, ...aiFresh.map((a) => a.key)]));
    setRows((rs) => mergeAiRows(rs, aiFresh, maxRows));
    if (modes.includes('direct')) setMode('direct');
  }
  const aiOnTaken = ai?.onTaken;
  useEffect(() => {
    if (aiSeen.size > 0) aiOnTaken?.([...aiSeen]);
  }, [aiSeen, aiOnTaken]);
  /* 창을 연 채 화면이 사라질 수 있다(브라우저 뒤로 가기) — 지금 확인 안 한 사람을 늘 바깥에 알려 둔다 (PW-3956) */
  const aiOnHeld = ai?.onHeld;
  useEffect(() => {
    aiOnHeld?.(rows.filter((r) => r.ai === 'pending').map(aiPersonOf));
  }, [rows, aiOnHeld]);
  const aiConfirm = (key) => setRows((rs) => rs.map((r) => (r.key === key && r.ai === 'pending' ? { ...r, ai: 'done' } : r)));
  /* PW-3956 E4 — `다른 값`을 누르면 이름을 맞바꾼다. 어느 쪽이 맞는지는 아직 ✓ 로 확인한다(노랑 그대로) */
  const aiSwapName = (key) => setRows((rs) => rs.map((r) => (r.key === key && r.aiAlt
    ? { ...r, name: r.aiAlt.name, aiSource: r.aiAlt.source, aiAlt: { name: r.name, source: r.aiSource ?? '' } }
    : r)));
  const aiSwapTeam = (key) => setRows((rs) => rs.map((r) => (r.key === key && r.aiTeamAlt
    ? { ...r, teamIds: [r.aiTeamAlt.teamId], primaryTeamId: reconcilePrimary([r.aiTeamAlt.teamId], ''), aiTeamSource: r.aiTeamAlt.source, aiTeamAlt: { teamId: r.primaryTeamId || r.teamIds[0], source: r.aiTeamSource ?? r.aiSource ?? '' } }
    : r)));
  const teamNameOf = (id) => orgUnits.find((u) => u.id === id)?.name;
  const aiConfirmAll = () => setRows((rs) => rs.map((r) => (r.ai === 'pending' ? { ...r, ai: 'done' } : r)));

  useEffect(() => () => { if (undoTimer.current) clearTimeout(undoTimer.current); }, []);

  const existing = useMemo(() => new Set(existingEmails.map(normEmail)), [existingEmails]);
  const pending = useMemo(() => new Set(pendingEmails.map(normEmail)), [pendingEmails]);
  const resend = useMemo(() => new Set(resendEmails.map(normEmail)), [resendEmails]);
  const terminated = useMemo(() => new Set(terminatedEmails.map(normEmail)), [terminatedEmails]);
  const rehireOfEmail = (email) => rehireByEmail.get(normEmail(email)) ?? null;

  /* 활성 탭의 행 — 검증·발송·부분 성공 처리는 전부 이 목록에 적용된다.
     두 탭이 같은 코드를 지나야 CSV 가 이름 칸 이메일 차단(PW-207) 같은 규칙의
     우회 경로가 되지 않는다. */
  const isCsv = mode === 'csv';
  const activeRows = isCsv ? csvRows : rows;
  const setActiveRows = isCsv ? setCsvRows : setRows;

  /**
   * 행 한 칸 수정.
   *
   * **직군을 바꾸면 그 행의 직렬을 정리한다(E19).** 구 직군의 직렬이 남으면
   * `(직군, 직렬)` 쌍(INV-3)을 깬 값이 그대로 발송된다. 새 직군에서도 유효한
   * 직렬이면 남긴다 — CSV 스테이징에서 «직군을 고쳐 쌍을 맞추는» 것이 정상 경로라,
   * 무조건 지우면 어드민이 파일에 적어 넣은 직렬이 말없이 사라진다.
   */
  /* V6 [재발송] — 그 줄의 대기 초대를 새 링크로 다시 보내고, 끝난 줄은 걷는다(보낼 것이 남지 않게). */
  const [resendingKey, setResendingKey] = useState(null);
  const [resendErrorKey, setResendErrorKey] = useState(null);
  const resendPendingRow = async (row) => {
    setResendingKey(row.key);
    setResendErrorKey(null);
    try {
      // 호스트가 실패를 알림으로 삼키고 `false` 를 돌려줘도 실패다 — 그 줄을 걷으면 안 보낸 사람이 사라진다.
      if ((await onResendPending(normEmail(row.email))) === false) throw new Error('resend failed');
      setRows((rs) => {
        const rest = rs.filter((x) => x.key !== row.key);
        return rest.length > 0 ? rest : [blankRow(EMPTY_BULK)];
      });
    } catch (e) {
      // 앱이 이미 알린 실패(이용 정지 등)는 줄 옆 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!sendFailureNotified(e)) setResendErrorKey(row.key);
    } finally {
      setResendingKey(null);
    }
  };

  const patch = (key, p) =>
    setActiveRows((rs) => rs.map((r) => {
      if (r.key !== key) return r;
      const next = cleanAxis({ ...r, ...p, failReason: null }, p, laddersByFamily, dutiesByLadder);
      // PW-3661 — AI 가 채운 카드의 값을 손으로 고치면 확인한 것이다(펼치기는 값이 아니다)
      if (r.ai === 'pending' && Object.keys(p).some((k) => k !== 'extraOpen' && k !== 'primaryNote')) next.ai = 'done';
      // 퇴사자 이메일을 넣으면 그 자리에서 재입사 모드 — 비어 있는 칸만 이전 값으로 채운다(E8 ②)
      const seed = !isCsv && 'email' in p ? rehireOfEmail(p.email) : null;
      return seed ? withRehirePrefill(next, seed) : next;
    }));

  /* 소속 고르기·빼기 — 주 소속 자동 처리(§4-3). 2번째를 고르면 첫 소속이 주 소속,
     주 소속을 빼면 남은 첫 소속으로 옮기고 그 사실을 한 줄로 알린다. 뺀 조직의 조직장 예약도 함께 뺀다. */
  const addTeam = (row, teamId) => {
    const teamIds = [...row.teamIds, teamId];
    patch(row.key, { teamIds, primaryTeamId: reconcilePrimary(teamIds, row.primaryTeamId), primaryNote: '' });
  };
  const removeTeam = (row, teamId) => {
    const teamIds = row.teamIds.filter((t) => t !== teamId);
    const primaryTeamId = reconcilePrimary(teamIds, row.primaryTeamId);
    const moved = row.primaryTeamId === teamId && teamIds.length >= 2;
    patch(row.key, {
      teamIds,
      primaryTeamId,
      leaderTeamIds: row.leaderTeamIds.filter((t) => t !== teamId),
      primaryNote: moved
        ? fmt(labels.primaryMoved, { path: tree.find((e) => e.id === primaryTeamId)?.pathLabel ?? '' })
        : '',
    });
  };
  const toggleLeader = (row, teamId) => patch(row.key, {
    leaderTeamIds: row.leaderTeamIds.includes(teamId)
      ? row.leaderTeamIds.filter((t) => t !== teamId)
      : [...row.leaderTeamIds, teamId],
  });

  const codeOwner = useMemo(() => employeeCodeOwnerMap(csvEmployeeCodeOwners), [csvEmployeeCodeOwners]);
  const codeUsedBy = useMemo(() => employeeCodeUsedByMap(csvEmployeeCodeOwners), [csvEmployeeCodeOwners]);
  const headTeams = useMemo(() => new Set(headTeamIds.map(String)), [headTeamIds]);
  const reservedLeaders = new Set(rows.flatMap((r) => r.leaderTeamIds));

  /* 행별 검증 V1~V6. 서버가 최종 판정이지만, 화면이 먼저 막아야 50명을 넣고
     발송을 눌러서야 사유를 알게 되는 일이 없다.
     행이 50개뿐이라 memo 없이 매 렌더 계산한다 — 의존성을 손으로 나열하는 쪽이
     빠뜨리기 쉽고(검증이 옛 값으로 굳는다) 이득도 없다. */
  const errorsByKey = {};
  for (const r of rows) {
    const e = [];
    const key = normEmail(r.email);
    if (!(emailValid || emailOk)(r.email)) e.push(labels.errInvalidEmail);
    // [PW-1331 · V5·V6] 가입한 사람·가입 전 구성원은 «이미 멤버», 퇴사자는 막고, 대기 중 초대는 «초대 대기 중».
    else if (existing.has(key) || resend.has(key)) e.push(labels.errAlreadyMember);
    else if (terminated.has(key) && !rehireOfEmail(key)) e.push(labels.errTerminatedMember);
    else if (pending.has(key)) e.push(labels.errPendingInvite);
    else if (!rehireOfEmail(key) && personalEmailDomainOf?.(r.email)) {
      e.push(fmt(labels.errPersonalEmail, { domain: personalEmailDomainOf(r.email) }));
    }
    // V3 — 겹친 이메일은 **뒤** 행에만 붙인다. 앞 행은 그대로 나가고, 어느 행을 남길지는 어드민이 고른다
    else if (rows.findIndex((x) => normEmail(x.email) === key) !== rows.indexOf(r)) {
      e.push(labels.errDuplicate);
    }
    // V7 은 길이 검사와 배타다 — 한 칸에 두 줄이 서면 무엇부터 고쳐야 할지 흐려진다.
    const name = String(r.name || '').trim();
    if (name.length < 2) e.push(labels.errName);
    else if (nameMaxLength && name.length > nameMaxLength) {
      e.push(fmt(labels.errNameTooLong, { max: nameMaxLength }));
    } else if (nameHasEmail(r.name)) e.push(labels.errNameEmail);
    if (rehireOfEmail(key) && !r.hireDate) e.push(labels.errRehireHireDate);
    if (r.teamIds.length >= 2 && !r.primaryTeamId) e.push(labels.errPrimaryTeam);
    const pair = jobPairIssue(laddersByFamily, r.jobFamily, r.jobTitle);
    if (pair === 'family') e.push(labels.errLadderNeedsFamily);
    else if (pair === 'pair') e.push(labels.errJobPair);
    const dutyPair = jobPairIssue(dutiesByLadder, r.jobTitle, r.jobDuty);
    if (dutyPair === 'family') e.push(labels.errDutyNeedsLadder);
    else if (dutyPair === 'pair') e.push(labels.errDutyPair);
    // V16 — 같은 사람(같은 이메일)이 이미 그 사번을 가졌으면 겹친 것이 아니다(CSV 탭과 같은 판정)
    const code = employeeCodeKey(r.employeeCode);
    if (code) {
      const owner = codeOwner?.get(code);
      if (owner !== undefined && owner !== key) {
        e.push(fmt(labels.csvErrEmployeeCodeTaken, { value: r.employeeCode.trim() }));
      } else if (usedByOtherBefore(codeUsedBy, code, key)) {
        // 전에 다른 구성원이 쓰던 사번 — 다시 쓸 수 없다(pivit-work PW-3701 · 초대 정책서 V16)
        e.push(fmt(labels.csvErrEmployeeCodeUsedBefore, { value: r.employeeCode.trim() }));
      } else if (rows.filter((x) => employeeCodeKey(x.employeeCode) === code).length > 1) {
        e.push(labels.errEmployeeCodeDuplicate);
      }
    }
    errorsByKey[r.key] = e;
  }

  /* CSV 탭 — 칸마다 사유를 만든다. 두 초대 화면이 같은 판정(`inviteCsvIssues`)을 쓴다(PW-902).
     파싱 때 굳혀 두지 않고 매 렌더 다시 만든다 — 표에서 고친 칸의 사유가 바로 사라져야 한다. */
  // 미리보기 열 — 양식 열 + 양식에서 뺀 열(상급자·조직장 …)은 파일에 값이 있을 때만 (PW-2163).
  const csvColumns = inviteStagingColumns(csvRows, { jobCategoryEnabled, seatFieldsEnabled });
  const csvPrepared = prepareCsvOptions ? prepareCsvOptions(csvRows, fieldOptions) : null;
  const csvFieldOptions = csvPrepared?.fieldOptions ?? fieldOptions;
  const csvPreparedNotices = csvPrepared?.notices ?? [];
  const csvCtx = buildInviteCsvContext(csvRows, {
    orgTree: tree, fieldOptions: csvFieldOptions, laddersByFamily, dutiesByLadder, jobCategoryEnabled, seatFieldsEnabled,
    squadNames, memberEmails: existingEmails, supervisorEmails, pendingEmails, resendEmails, terminatedEmails, referrerBlockedEmails, rehireEmails: rehireMembers.map((m) => m.email), headTeamIds, teamHeads, labels,
    emailValid, personalEmailDomainOf, nameMaxLength, fieldLimits: csvFieldLimits, resolveOrgPath,
    blockedEmploymentStatuses: csvBlockedEmploymentStatuses, employeeCodeOwners: csvEmployeeCodeOwners, valueLabels, optionNamesEn: csvOptionNamesEn,
  });
  const csvIssuesByKey = {};
  const csvNotesByKey = {};
  for (const r of csvRows) {
    csvIssuesByKey[r.key] = inviteCsvIssues(r, csvCtx);
    csvNotesByKey[r.key] = inviteCsvNotes(r, csvCtx);
  }
  const csvValidRows = csvRows.filter((r) => csvIssuesByKey[r.key].length === 0 && !r.failReason);
  const csvErrorCount = csvRows.length - csvValidRows.length;
  const csvPersonalRows = csvRows.filter((r) => csvIssuesByKey[r.key].some((i) => i.personalEmail)).length;
  const csvPersonalBlocks = !csvSkipPersonalEmail && csvPersonalRows > 0;
  const csvPersonalCount = csvSkipPersonalEmail
    ? csvPersonalRows
    : 0;

  /* PW-3661 — 직접 입력은 확인하지 않은 AI 카드를 보내지 않는다(검사·좌석 셈에서도 뺀다) */
  const aiPendingCount = rows.filter((r) => r.ai === 'pending').length;
  const directRows = aiPendingCount > 0 ? rows.filter((r) => r.ai !== 'pending') : rows;
  const validRows = isCsv ? csvValidRows : directRows.filter((r) => errorsByKey[r.key].length === 0);
  const validCount = validRows.length;
  const seatsLeft = seats && seats.limit !== null ? seats.remaining : null;
  const seatExempt = new Set(seatExemptEmails.map(normEmail));
  const rowEmail = (r) => (isCsv ? r.values.email : r.email);
  const seatFreeCount = isSeatFreeEmail ? validRows.filter((r) => isSeatFreeEmail(rowEmail(r))).length : 0;
  const onlySeatFree = seatFreeCount > 0 && seatFreeCount === validCount;
  const seatNeed = validRows
    .filter((r) => !seatExempt.has(normEmail(rowEmail(r))) && !isSeatFreeEmail?.(rowEmail(r)))
    .length;
  const seatShort = seatsLeft !== null && seatNeed > seatsLeft;
  // 남은 좌석 0 은 넣은 사람이 없어도 바로 빨간 배너다(§2-1) — 모자람(amber)과 따로 본다.
  const seatNone = seatsLeft === 0 && !onlySeatFree;
  const contractOverMax = Boolean(
    contract && contract.maxSeats != null && seatNeed > 0
      && contract.activeSeats + seatNeed > contract.maxSeats,
  );
  useEffect(() => {
    if (open) onSeatNeedChange?.(seatNeed);
  }, [open, seatNeed, onSeatNeedChange]);
  useEffect(() => {
    if (open) onSeatFreeChange?.(seatFreeCount);
  }, [open, seatFreeCount, onSeatFreeChange]);
  // 사번 미리 검사 짝 — 글자로 묶어 같은 짝이면 다시 부르지 않는다(pivit-work PW-3701)
  const employeeCodePairs = JSON.stringify(
    (isCsv
      ? csvRows.map((r) => ({ code: String(r.values?.employeeCode ?? '').trim(), email: String(r.values?.email ?? '').trim() }))
      : rows.map((r) => ({ code: String(r.employeeCode ?? '').trim(), email: String(r.email ?? '').trim() })))
      .filter((p) => p.code),
  );
  useEffect(() => {
    if (open) onEmployeeCodesChange?.(JSON.parse(employeeCodePairs));
  }, [open, employeeCodePairs, onEmployeeCodesChange]);
  const adminRows = isCsv
    ? csvValidRows
      .filter((r) => resolveInviteCsvRow(r, csvCtx).role === 'admin')
      .map((r) => ({ name: r.values.name, email: r.values.email }))
    // 재입사자는 «모두 덮어쓰기»로 어드민이 들어가도 멤버로 보낸다(E8 ③) — 어드민으로 세지 않는다
    : validRows.filter((r) => r.role === 'admin' && !rehireOfEmail(r.email));
  const adminNames = adminRows.map((r) => `${r.name}(${r.email})`).join(', ');
  const asksEmailReview = !isCsv && adminEmailReview;
  const cancelAdminConfirm = () => {
    if (asksEmailReview && adminRows.length > 0) reviewEmailId.current = `inv-${adminRows[0].key}-email`;
    setConfirmAdmin(false);
  };

  /* 발송 버튼 활성 조건 E1~E7.
     · 직접 입력 — 오류 행이 하나라도 있으면 막는다. 오류 행을 조용히 빼고 보내면 어드민은 그
       사람들도 초대된 줄 안다.
     · CSV — 정상 줄만 보내고, 빠지는 줄은 버튼 곁 요약(`csvSummarySkip`)이 적으며 보낸 뒤 표에 남는다 (PW-902).
       개인 메일 행만은 고칠 때까지 막는다 — 온보딩(`csvSkipPersonalEmail`)은 이것도 빼고 보낸다 (PW-4323). */
  const seatBlockNode = renderSeatBlock && (seatShort || seatRejected)
    ? renderSeatBlock({ left: seatShort ? seatsLeft : 0, need: seatNeed })
    : null;
  const canSend = !sending && !seatShort && !(renderSeatBlock && seatRejected) && (isCsv
    ? validCount > 0 && !csvPersonalBlocks
    : directRows.length > 0 && validCount === directRows.length);

  /* 닫으면 사라지는 사람 수(§6-2 · PW-2678) — **두 탭을 합쳐** 센다. 탭을 옮겨도 반대 탭의
     입력은 남아 있다가 닫을 때 함께 사라지므로, 보고 있는 탭만 세면 직접 입력 3명을 둔 채 빈 CSV
     탭에서 닫을 때 «0명»이 떠 어드민이 버려도 되는 줄 안다. 직접 입력은 값이 든 사람 카드만
     (빈 줄은 사라질 것이 없다), CSV 는 오류 행까지 올린 행 전부. 아무도 없으면 확인 없이 닫는다. */
  // PW-3956 — 바깥이 미확인 사람을 맡아 두면(`ai.onLeft`) 닫아도 사라지지 않는다: 닫을 때 묻는 수에서 뺀다
  const aiLeft = ai?.onLeft ? rows.filter((r) => r.ai === 'pending') : [];
  const close = () => {
    // 0명이어도 알린다 — 하나씩 뺀 사람이 바깥에서 되살아나지 않게
    if (ai?.onLeft) {
      ai.onLeft(aiLeft.map(aiPersonOf));
    }
    onClose?.();
  };
  const filledDirectCount = rows.filter(isFilledRow).length - aiLeft.length;
  const isDirty = filledDirectCount + csvRows.length > 0;
  const discardBody = filledDirectCount === 0
    ? fmt(labels.discardBodyCsv, { n: csvRows.length })
    : fmt(labels.discardBody, { n: filledDirectCount + csvRows.length });

  const requestClose = () => {
    if (sending) return; // 발송 중에는 닫기를 막는다(§3)
    if (isDirty) setConfirmDiscard(true);
    else close();
  };

  /**
   * 일괄 적용(§4-2 · PW-1310) — 둘로 나눴다.
   *  · `empty` — 사람마다 **비어 있는 칸만** 채운다. 직군·직렬·직무는 한 묶음이라 직군이 빈 사람에게만
   *    셋을 함께 넣는다(E22). 권한은 늘 값이 있어 바뀌지 않는다.
   *  · `all` — 종전 「전체 적용」 그대로 덮어쓴다. 소속은 바에 없으니 건드리지 않는다.
   * 둘 다 5초 실행 취소를 준다 — 사람마다 다르게 넣어 둔 값을 되돌릴 길이 있어야 한다.
   */
  const applyBulk = (how) => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    setUndoRows(rows);
    let changed = 0;
    const next = rows.map((r) => {
      const n = { ...r };
      if (how === 'all') {
        for (const k of BULK_KEYS) n[k] = bulk[k];
      } else {
        for (const k of BULK_KEYS) {
          if (k === 'role' || AXIS_KEYS.includes(k)) continue;
          if (!n[k] && bulk[k]) n[k] = bulk[k];
        }
        if (!n.jobFamily && bulk.jobFamily) for (const k of AXIS_KEYS) n[k] = bulk[k];
      }
      if (BULK_KEYS.some((k) => n[k] !== r[k])) changed += 1;
      return n;
    });
    setRows(next);
    setApplyToast(fmt(how === 'all' ? labels.bulkAppliedAll : labels.bulkAppliedEmpty, {
      n: how === 'all' ? rows.length : changed,
    }));
    undoTimer.current = setTimeout(() => {
      setUndoRows(null);
      setApplyToast('');
    }, 5000);
  };

  const undoBulk = () => {
    if (undoTimer.current) clearTimeout(undoTimer.current);
    if (undoRows) setRows(undoRows);
    setUndoRows(null);
    setApplyToast('');
  };

  /* ── CSV 업로드(§2-4) ────────────────────────────────────────────────── */

  const downloadTemplate = () => {
    const blob = new Blob([buildInviteTemplateCsv(labels, { jobCategoryEnabled, seatFieldsEnabled, valueLabels })], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pivit_invite_template.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const readCsvFile = async (file) => {
    setCsvError('');
    setCsvNotices([]);
    if (!file) return;
    // 확장자·MIME 둘 다 본다 — 브라우저·OS 조합에 따라 CSV 의 MIME 이
    // `application/vnd.ms-excel` 로 오거나 아예 비어 있다.
    const name = String(file.name || '').toLowerCase();
    const isXlsx = Boolean(readSpreadsheet) && name.endsWith('.xlsx');
    if (!isXlsx && !name.endsWith('.csv') && !String(file.type || '').includes('csv')) {
      setCsvError(readSpreadsheet ? labels.csvErrNotCsvOrXlsx : labels.csvErrNotCsv);
      return;
    }
    let text;
    setCsvReading(0);
    try {
      // 한국어 엑셀이 저장한 EUC-KR 파일도 열 이름이 깨지지 않게 읽는다 (PW-968).
      text = isXlsx ? await readSpreadsheet(file) : await readCsvFileText(file);
    } catch {
      setCsvReading(null);
      setCsvError(labels.csvErrRead);
      return;
    }
    /* 줄 수를 먼저 보이고 한 박자 쉰 뒤 읽는다 — 수천 줄이면 읽는 동안 화면이 멈춘 것처럼 보인다.
       머리줄은 세지 않는다. */
    setCsvReading(Math.max(0, String(text).split(/\r\n|\n|\r/).filter((l) => l.trim() !== '').length - 1));
    await new Promise((resolve) => { setTimeout(resolve, 0); });
    const res = parseInviteCsv(text, { labels, jobCategoryEnabled, seatFieldsEnabled, maxRows: csvMaxRows });
    setCsvReading(null);
    if (!res.ok) {
      // 상한 초과·필수 열 누락은 **스테이징을 만들지 않는다.** 앞 500행만 남기는
      // 조용한 절단은 정책 §5 V10 이 금지한다.
      setCsvError(res.error);
      setCsvRows([]);
      return;
    }
    const notices = [];
    if (res.jobCategoryIgnored) notices.push(labels.csvJobCategoryIgnored);
    if (res.ignoredColumns.length > 0) {
      notices.push(fmt(labels.csvIgnoredColumns, { columns: res.ignoredColumns.join(', ') }));
    }
    setCsvNotices(notices);
    setCsvRows(res.rows);
    setBanner('');
  };

  /* 이어받은 파일은 창이 열릴 때 한 번 읽는다(PW-1233). `readCsvFile` 은 매 렌더 새로 만들어지므로
     ref 로 들고, 열림·파일이 바뀔 때만 읽는다. */
  const readCsvFileRef = useRef(readCsvFile);
  useEffect(() => {
    readCsvFileRef.current = readCsvFile;
  });
  useEffect(() => {
    if (open && initialCsvFile) void readCsvFileRef.current(initialCsvFile);
  }, [open, initialCsvFile]);

  /** 표의 칸 하나를 고친다 — 그 줄만 새 객체가 되어 그 줄만 다시 그린다. */
  const patchCsvCell = (rowKey, colKey, value) =>
    setCsvRows((rs) => rs.map((r) => (r.key === rowKey
      ? { ...r, values: { ...r.values, [colKey]: value }, failReason: null, failField: null }
      : r)));

  const resetCsv = () => {
    setCsvRows([]);
    setCsvError('');
    setCsvNotices([]);
    setBanner('');
  };

  /** 서버 실패 사유의 칸(요청 키) → 표의 칸. */
  const CSV_FAIL_FIELD = { squadNames: 'squad', leaderTeamIds: 'leader', teamId: 'primaryPath', teamIds: 'orgPath' };

  const doSendCsv = async () => {
    setSending(true);
    setBanner('');
    const sendRows = csvValidRows;
    try {
      const res = await onSend?.(sendRows.map((r) => inviteCsvPayload(r, csvCtx)));
      const failed = res?.failed ?? [];
      const failedByKey = new Map();
      for (const f of failed) {
        const row = sendRows[f.index] ?? sendRows.find((r) => normEmail(r.values.email) === normEmail(f.email));
        if (row) failedByKey.set(row.key, f);
      }
      const sentKeys = new Set(sendRows.filter((r) => !failedByKey.has(r.key)).map((r) => r.key));
      const remaining = csvRows
        .filter((r) => !sentKeys.has(r.key))
        .map((r) => {
          const f = failedByKey.get(r.key);
          if (!f) return r;
          const key = FAIL_LABEL_KEY[f.reason];
          return {
            ...r,
            // 사번 사유는 어느 사번인지 함께(admin-spec §3.2.2 employeeNumber ③ · pivit-work PW-3701)
            failReason: fmt((key && labels[key]) || labels.failUnknown, { value: String(r.values?.employeeCode ?? '').trim(), domain: emailDomainOf(r.values?.email) }),
            failField: CSV_FAIL_FIELD[f.detail] ?? f.detail ?? null,
          };
        });
      if (remaining.length === 0) {
        onClose?.();
        return;
      }
      setCsvRows(remaining);
      if (renderSeatBlock && allSeatFailures(failed)) { setSeatRejected(); setBanner(''); return; }
      setBanner(failed.length > 0
        ? partialFailBanner(failed, labels)
        : fmt(labels.csvSentKeepErrors, { n: sentKeys.size, m: remaining.length }));
    } catch (e) {
      // 전건 실패 — 표를 그대로 두고 창 안에 사유를 남긴다(§3).
      if (sendFailureClosesModal(e)) { onClose?.(); return; }
      if (renderSeatBlock && isSeatFailure(e)) { setSeatRejected(); setBanner(''); return; }
      setBanner(sendFailureBanner(e, labels));
    } finally {
      setSending(false);
    }
  };

  const doSend = async () => {
    if (isCsv) {
      await doSendCsv();
      return;
    }
    setSending(true);
    setBanner('');
    // PW-3661 — 미확인 AI 카드는 싣지 않고 창에 남긴다
    const sendRows = directRows;
    const held = aiPendingCount;
    setAiSkipped(held);
    try {
      const payload = sendRows.map((r) => ({
        email: r.email.trim(),
        name: r.name.trim(),
        // 재입사자는 멤버로 시작한다(E8 ③) — 서버도 멤버로 바꾸지만 보내는 값부터 맞춘다
        role: rehireOfEmail(r.email) ? 'member' : r.role,
        jobLevel: r.jobLevel || undefined,
        jobFamily: r.jobFamily || undefined,
        // 계약 키는 `jobLadder` 다(arch-admin-data-model 초대 발송 API · PW-412).
        // 행 모델의 `jobTitle` 은 컬럼 이름이 남은 것일 뿐 값은 직렬이다.
        jobLadder: r.jobTitle || undefined,
        // 끈 조직은 **키째** 싣지 않는다 — 서버도 버리지만(V12) 보내지 않는 쪽이 계약이 분명하다.
        ...(jobCategoryEnabled && r.jobCategory ? { jobCategory: r.jobCategory } : {}),
        workLocation: r.workLocation || undefined,
        employmentType: r.employmentType || undefined,
        teamIds: r.teamIds.length ? r.teamIds : undefined,
        teamId: r.primaryTeamId || undefined,
        // [PW-1310] 직접 입력이 새로 받는 칸 — 서버는 CSV 초대 때부터 같은 키로 받는다(PW-902).
        jobDuty: r.jobDuty || undefined,
        jobPosition: r.jobPosition || undefined,
        jobRank: r.jobRank || undefined,
        hireDate: r.hireDate || undefined,
        nickname: r.nickname.trim() || undefined,
        employeeCode: r.employeeCode.trim() || undefined,
        managerEmail: r.managerEmail || undefined,
        // 조직장 예약은 고른 소속 안에서만 — 가입 때 그 조직 소속이 생긴 뒤 적용된다(L3)
        leaderTeamIds: r.leaderTeamIds.length ? r.leaderTeamIds : undefined,
        // [PW-2348] 보낼 때 본 조직장 — 소속과 같은 자리에. 가입 때 그 사람이 그대로면 교체, 아니면 조직장만 건너뛴다
        seenLeaderIds: r.leaderTeamIds.length ? seenLeaderIdsOf(r.teamIds, r.leaderTeamIds, teamHeads) : undefined,
      }));
      const res = await onSend?.(payload);
      const failed = res?.failed ?? [];
      if (failed.length === 0) {
        if (held > 0) setRows((rs) => rs.filter((r) => r.ai === 'pending'));
        else onClose?.();
        return;
      }
      /* 부분 성공 — 모달을 유지하고 **실패 행만** 남긴다(§3).
         닫아 버리면 그 행들의 이름·소속·직군 입력이 통째로 사라져
         처음부터 다시 입력해야 한다. */
      if (renderSeatBlock && allSeatFailures(failed)) { setSeatRejected(); setBanner(''); }
      else setBanner(partialFailBanner(failed, labels));
      setActiveRows((rs) => [
        ...failed
          .map((f) => {
            // 실패 번호는 보낸 목록의 자리다 — 미확인 AI 카드를 빼고 보냈으므로 보낸 목록에서 찾는다(PW-3661)
            const row = sendRows[f.index] ?? sendRows.find((r) => normEmail(r.email) === normEmail(f.email));
            if (!row) return null;
            const key = FAIL_LABEL_KEY[f.reason];
            return {
              ...row,
              failReason: fmt((key && labels[key]) || labels.failUnknown, { value: String(row.employeeCode ?? '').trim(), domain: emailDomainOf(row.email) }),
            };
          })
          .filter(Boolean),
        ...rs.filter((r) => r.ai === 'pending'),
      ]);
    } catch (e) {
      // 전건 실패 — 입력을 보존한 채 모달에 사유를 남긴다(§3).
      if (sendFailureClosesModal(e)) { onClose?.(); return; }
      if (renderSeatBlock && isSeatFailure(e)) { setSeatRejected(); setBanner(''); return; }
      setBanner(sendFailureBanner(e, labels));
    } finally {
      setSending(false);
    }
  };

  if (!open) return null;

  const showSeatSummary = !seatSummaryLimitedOnly || (seats !== null && seats.limit !== null);
  const seatSummary =
    seats === null
      ? seatsLoading
        ? labels.seatsLoading
        /* pivit-work PW-3476 — 빈 숫자 자리(옛 «활성 좌석 —»)는 대시 없이 빼고 못 읽은 안내부터 */
        : [labels.seatsActiveUnknown, labels.seatsUnknown].filter(Boolean).join(' · ')
      : typeof seats.active === 'number'
        ? seats.limit === null
          ? fmt(labels.seatsActive, { n: seats.active })
          : fmt(labels.seatsActiveOf, { n: seats.active, limit: seats.limit })
        : seats.limit === null
          ? labels.seatsUnlimited
          : fmt(labels.seatsLeft, { n: seats.remaining });
  /* PW-3506 — 연간 구독은 머리가 «빈 자리 {n}석»(활성 좌석 수를 넘겨받아도) — 초대 정책 §4-4-C «연간 구독 — 보낼 때 막힘» */
  const seatHeader = seatsVacant && seats !== null && seats.limit !== null
    ? fmt(labels.seatsVacant, { n: Math.max(0, seats.remaining) })
    : seatSummary;

  /* 선택 칸 공통 — 못 불러왔으면 [다시 시도] (§3). 비었으면 칸은 «옵션 없음»만 쓰고 [조직 설정 →] 은
     아래 `emptyFieldNames` 안내 줄에 한 번만 둔다(§2-2 · pivit-work PW-2695). */
  const optionState = {
    loadFailed: fieldOptionsFailed,
    onRetry: onRetryFieldOptions,
  };

  /* 옵션이 0개인 칸 이름 — 칸마다 [조직 설정 →] 을 붙이지 않고 창 위 안내 한 줄에 모은다(§2-2 · E20 ·
     pivit-work PW-2695). 직렬·직무는 위 칸이 고른 값에 따라 비므로 사람 카드·일괄 지정 바마다 본다 —
     잠긴 칸(위 칸을 아직 안 고름)은 «먼저 선택하세요»를 말하므로 세지 않는다. 못 불러왔으면 [다시 시도] 가
     말하므로 빈 칸으로 세지 않는다. */
  const emptyFieldKeys = (() => {
    if (isCsv || fieldOptionsFailed) return [];
    const blank = (list) => !Array.isArray(list) || list.filter(Boolean).length === 0;
    const people = rows.length >= 2 ? [...rows, bulk] : rows;
    const keys = [];
    const add = (k, isEmpty) => { if (isEmpty) keys.push(k); };
    add('jobLevel', blank(fieldOptions.jobLevel));
    add('jobPosition', blank(fieldOptions.jobPosition));
    add('jobFamily', blank(fieldOptions.jobFamily));
    add('jobTitle', people.some((v) => !ladderLocked(laddersByFamily, v.jobFamily)
      && blank(laddersForFamily(laddersByFamily, v.jobFamily, fieldOptions.jobTitle))));
    add('jobDuty', people.some((v) => !ladderLocked(dutiesByLadder, v.jobTitle)
      && blank(laddersForFamily(dutiesByLadder, v.jobTitle, fieldOptions.jobDuty))));
    add('workLocation', blank(fieldOptions.workLocation));
    add('jobRank', blank(fieldOptions.jobRank));
    if (jobCategoryEnabled) add('jobCategory', blank(fieldOptions.jobCategory));
    return keys;
  })();
  const emptyFieldNames = emptyFieldKeys.map((k) => labels[k]);

  /* 직군 › 직렬 › 직무 3단 — 직렬은 직군에, 직무는 직렬에 매달린다(INV-3 · INV-8).
     위 칸을 고르기 전에는 아래 칸을 잠그고 그 칸에서 이유를 말한다. */
  const axisFields = (idPrefix, v, disabled, onPatch) => (
    <>
      <OptionSelect
        id={`${idPrefix}-jobFamily`} label={labels.jobFamily} labels={labels}
        value={v.jobFamily} options={fieldOptions.jobFamily} disabled={disabled}
        onChange={(x) => onPatch({ jobFamily: x })}
        {...optionState}
      />
      <OptionSelect
        {...optionState}
        id={`${idPrefix}-jobTitle`} label={labels.jobTitle} labels={labels}
        value={v.jobTitle}
        options={laddersForFamily(laddersByFamily, v.jobFamily, fieldOptions.jobTitle)}
        disabled={disabled || ladderLocked(laddersByFamily, v.jobFamily)}
        placeholder={ladderLocked(laddersByFamily, v.jobFamily) ? labels.ladderNeedsFamily : undefined}
        onChange={(x) => onPatch({ jobTitle: x })}
      />
      <OptionSelect
        {...optionState}
        id={`${idPrefix}-jobDuty`} label={labels.jobDuty} labels={labels}
        value={v.jobDuty}
        options={laddersForFamily(dutiesByLadder, v.jobTitle, fieldOptions.jobDuty)}
        disabled={disabled || ladderLocked(dutiesByLadder, v.jobTitle)}
        placeholder={ladderLocked(dutiesByLadder, v.jobTitle) ? labels.dutyNeedsLadder : undefined}
        onChange={(x) => onPatch({ jobDuty: x })}
      />
    </>
  );

  const bulkFields = (
    <>
      <label className="admin-inv-field">
        <span className="admin-inv-label">{labels.role}</span>
        <Select
          className="admin-inv-select"
          value={bulk.role}
          onChange={(e) => setBulk({ ...bulk, role: e.target.value })}
        >
          {roleIds.map((id) => (
            <option key={id} value={id}>
              {labels[`role${id[0].toUpperCase()}${id.slice(1)}`]}
            </option>
          ))}
        </Select>
      </label>
      <OptionSelect
        {...optionState}
        id="inv-bulk-jobLevel" label={labels.jobLevel} labels={labels}
        value={bulk.jobLevel} options={pickOrder('jobLevel', fieldOptions.jobLevel)}
        onChange={(v) => setBulk({ ...bulk, jobLevel: v })}
      />
      {axisFields('inv-bulk', bulk, false, (p) => setBulk((b) => cleanAxis({ ...b, ...p }, p, laddersByFamily, dutiesByLadder)))}
      {jobCategoryEnabled && (
        <OptionSelect
          {...optionState}
          id="inv-bulk-jobCategory" label={labels.jobCategory} labels={labels}
          value={bulk.jobCategory} options={fieldOptions.jobCategory}
          onChange={(v) => setBulk((b) => ({ ...b, jobCategory: v }))}
        />
      )}
      <OptionSelect
        {...optionState}
        id="inv-bulk-workLocation" label={labels.workLocation} labels={labels}
        value={bulk.workLocation} options={fieldOptions.workLocation}
        onChange={(v) => setBulk({ ...bulk, workLocation: v })}
      />
      <OptionSelect
        id="inv-bulk-employmentType" label={labels.employmentType} labels={labels}
        value={bulk.employmentType} options={fieldOptions.employmentType}
        placeholder={labels.unset}
        onChange={(v) => setBulk({ ...bulk, employmentType: v })}
      />
      <button
        type="button"
        className="admin-emp-btn is-soft is-sm"
        onClick={() => applyBulk('empty')}
      >
        {labels.bulkApplyEmpty}
      </button>
      <button
        type="button"
        className="admin-emp-btn is-ghost is-sm"
        onClick={() => applyBulk('all')}
      >
        {labels.bulkApplyAll}
      </button>
    </>
  );

  const summaryText = validCount > 0
    ? (isCsv && csvErrorCount > 0 && !csvPersonalBlocks
      ? fmt(labels.csvSummarySkip, { n: validCount, m: csvErrorCount })
      : fmt(labels.summary, { n: validCount }))
    : '';
  const showProgress = sending && sendProgress;
  const footer = (
    <div className="adm-shell-foot">
      {showProgress ? (
        /* 보내는 동안 진행 수로 바꿔 그리되 자리 폭은 그대로 둔다 — 줄 글자 길이가 바뀌면 오른쪽 버튼 폭이 따라 움직인다(PW-754).
           보내기 전 글과 가장 긴 진행 글(M명 중 M명)을 같은 칸에 숨겨 겹쳐 두어 그중 넓은 폭을 지킨다. */
        <span className="admin-inv-summary" style={{ display: 'inline-grid' }}>
          <span style={{ gridArea: '1 / 1' }}>
            {fmt(labels.sendingProgress, { m: sendProgress.total, n: sendProgress.current })}
          </span>
          <span aria-hidden="true" style={{ gridArea: '1 / 1', visibility: 'hidden' }}>{summaryText}</span>
          <span aria-hidden="true" style={{ gridArea: '1 / 1', visibility: 'hidden' }}>
            {fmt(labels.sendingProgress, { m: sendProgress.total, n: sendProgress.total })}
          </span>
        </span>
      ) : (
        <span className="admin-inv-summary">{summaryText}</span>
      )}
      <div className="adm-shell-foot-actions">
        <button
          type="button"
          className="tl-group-modal-btn tl-group-modal-btn-secondary"
          disabled={sending}
          onClick={requestClose}
        >
          {labels.cancel}
        </button>
        <button
          type="button"
          className="tl-group-modal-btn tl-group-modal-btn-primary"
          disabled={!canSend}
          // 보내는 동안은 흐리게 하지 않는다 — 도는 표시가 보여야 한다(modal-shell.css `:disabled:not([aria-busy])` · ModalShell 과 같은 규칙).
          aria-busy={sending || undefined}
          onClick={() => (adminRows.length > 0 ? setConfirmAdmin(true) : doSend())}
        >
          {/* 보내는 동안 스피너 + «보내는 중…» — 어드민 초대 정책 §3 «발송 중 | 푸터 버튼 스피너» (pivit-work PW-754 · TC-ONB-111 3) */}
          {sending ? <span className="dp-busy-inline"><Spinner size={14} />{labels.sending}</span> : labels.send}
        </button>
      </div>
    </div>
  );

  /* 껍데기는 공용 창 틀(ModalShell · PW-836). 헤더 — 좌석 요약. 좌석은 '수락 시점' 에
     증가하므로 미래형 문구(§4-4). 막·닫기 X·Esc 는 모두 requestClose 로 간다 — 입력이
     있으면 버릴지 먼저 묻는다. 발송 중(busy)에는 닫지 않는다(§3).
     🔴 확인 창 둘은 창 틀의 «형제»로 둔다 — 틀 안에 두면 확인 창 막 클릭이 React 트리를
     따라 틀까지 올라간다. */
  return (
    <>
    <ModalShell
      title={labels.title}
      description={
        !showSeatSummary && !billingNotice?.text && seatFreeCount === 0 ? undefined : (
        <>
          {showSeatSummary && (onlySeatFree ? seatHeader : `${seatHeader} · ${fmt(labels.seatsWillGrow, { n: seatNeed })}`)}
          {billingNotice?.text && !onlySeatFree && (
            <>
              {showSeatSummary && ' · '}
              <span
                className={billingNotice.emphasis ? 'admin-inv-billing is-emphasis' : 'admin-inv-billing'}
                data-testid="admin-invite-billing-notice"
              >
                {billingNotice.text}
              </span>
            </>
          )}
          {seatFreeCount > 0 && (
            <span data-testid="admin-invite-seat-free" style={{ display: 'block' }}>
              {fmt(labels.seatFreeNote, { k: seatFreeCount })}
            </span>
          )}
        </>
        )
      }
      titleId="admin-invite-title"
      closeLabel={labels.close}
      onClose={requestClose}
      busy={sending}
      zIndex={1000}
      className={`adm-shell has-own-footer admin-inv-modal${isCsv && csvRows.length > 0 ? ' is-csv-wide' : ''}`}
      testId="admin-invite-modal"
      footer={footer}
    >
        {/* 모드 탭(§2-1). 탭 전환은 반대 탭의 입력을 지우지 않는다 — 각자 행 목록을
            따로 들고 있고, 발송은 보고 있는 탭의 행만 보낸다. 발송 중에는 바꾸지 않는다. */}
        {modes.length > 1 && (
        <div className="tl-tabs-row adm-tabs-row">
          <Tabs
            items={[
              { value: 'direct', label: labels.tabDirect, disabled: sending },
              { value: 'csv', label: labels.tabCsv, disabled: sending },
            ].filter((it) => modes.includes(it.value))}
            value={mode}
            onChange={(id) => {
              setMode(id);
              setBanner('');
            }}
          />
        </div>
        )}

        {((!renderSeatBlock && (seatShort || seatNone)) || seatBlockNode || contractOverMax || banner || emptyFieldNames.length > 0) && (
          <div className="admin-inv-banners">
            {seatBlockNode}
            {!renderSeatBlock && seatNone && (
              <div className="admin-inv-banner is-error" role="alert" data-testid="admin-invite-seat-none">
                <IconAlert size={16} />
                <span>{labels.seatNone}</span>
                {onGoBilling && (
                  <button type="button" className="admin-emp-btn is-ghost is-sm" onClick={onGoBilling}>
                    {labels.goBilling}
                  </button>
                )}
              </div>
            )}
            {!renderSeatBlock && seatShort && !seatNone && (
              <div className="admin-inv-banner is-warn" role="status">
                <IconAlert size={16} />
                <span>{fmt(labels.seatShort, { left: seatsLeft, need: seatNeed })}</span>
                {onGoBilling && (
                  <button type="button" className="admin-emp-btn is-ghost is-sm" onClick={onGoBilling}>
                    {labels.goBilling}
                  </button>
                )}
              </div>
            )}
            {contractOverMax && (
              <div className="admin-inv-banner is-warn" role="status" data-testid="admin-invite-contract-over">
                <IconAlert size={16} />
                <span>
                  {fmt(labels.contractOverMax, {
                    max: contract.maxSeats,
                    price: Number(contract.overageSeatPrice ?? contract.seatPrice ?? 0).toLocaleString('ko-KR'),
                  })}
                </span>
              </div>
            )}
            {banner && (
              <div className="admin-inv-banner is-error" role="alert">
                <IconAlert size={16} />
                <span>{banner}</span>
              </div>
            )}
            {emptyFieldNames.length > 0 && (
              <div className="admin-inv-banner is-neutral" role="status" data-testid="admin-invite-options-empty">
                <span>{fmt(labels.optionsEmptyNotice, { fields: emptyFieldNames.join('·') })}</span>
                {onOpenFieldOptions && (
                  <Button variant="ghost" size="sm" data-testid="admin-invite-go-settings" onClick={() => onOpenFieldOptions(emptyFieldKeys)}>
                    {labels.goFieldOptions}
                    <IconChevronRight size={14} />
                  </Button>
                )}
              </div>
            )}
          </div>
        )}

        {/* 일괄 지정 바 — **사람이 2명 이상일 때만**(§1·§2-2 · PW-1310). 한 명 초대에는 쓸 일이
            없는 칸이 화면 맨 위를 차지했다(알파 테스트 제보). 1명으로 줄면 사라지되 넣어 둔 값은
            남는다(E21). 값 변경은 기존 사람에게 전파하지 않는다(§4-2) — 전파는 두 버튼으로만.
            CSV 탭에는 없다 — 값은 파일이 들고 오고, 잘못된 값은 그 행에서 고친다. */}
        {!isCsv && rows.length >= 2 && (
        <div className="admin-inv-bulk is-direct" data-testid="admin-invite-bulk">
          <div className="admin-inv-bulk-head">
            <span className="admin-inv-bulk-title">{labels.bulkTitle}</span>
            <span className="admin-inv-hint">{labels.bulkHint}</span>
          </div>
          <div className="admin-inv-bulk-fields">{bulkFields}</div>
          {applyToast && (
            <div className="admin-inv-undo" role="status">
              <span>{applyToast}</span>
              <button type="button" className="admin-emp-btn is-ghost is-sm" onClick={undoBulk}>
                {labels.bulkUndo}
              </button>
            </div>
          )}
        </div>
        )}

        {/* is-direct — 직접 입력 탭의 칸 모양(PW-1883)을 이 탭에만 건다. CSV 탭·온보딩 가져오기도
            같은 칸 클래스를 쓰므로 클래스 자체를 바꾸지 않는다. */}
        <div className={`admin-inv-body${isCsv ? '' : ' is-direct'}`}>
          {/* PW-3661 — «AI가 채운 {n}칸을 확인해 주세요» + [모두 확인] · 보낸 뒤 «확인하지 않은 {n}칸은 …» */}
          {!isCsv && ai?.labels && (aiPendingCount > 0 || aiSkipped > 0) && (
            <div className="admin-inv-banner is-warn" role="status" data-testid="admin-invite-ai-bar">
              <span>
                {[
                  aiSkipped > 0 ? fmt(ai.labels.skipped, { n: aiSkipped }) : '',
                  aiPendingCount > 0 ? fmt(ai.labels.pending, { n: aiPendingCount }) : '',
                ].filter(Boolean).join(' · ')}
              </span>
              {aiPendingCount > 0 && (
                <Button className="admin-kit-link" disabled={sending} onClick={aiConfirmAll} data-testid="admin-invite-ai-confirm-all">
                  {ai.labels.confirmAll}
                </Button>
              )}
            </div>
          )}
          {/* 안내 줄(§2-3) — 어드민이 넣는 값과 가입 후 본인이 채우는 값을 가른다 */}
          {!isCsv && (
            <p className="admin-inv-guide">
              {labels.guideLine1}
              <br />
              {labels.guideLine2}
            </p>
          )}
          {isCsv && (
            <div className="admin-inv-csv">
              <div className="admin-inv-csv-head">
                <p className="admin-inv-hint">{labels.csvIntro}</p>
                <button
                  type="button"
                  className="admin-emp-btn is-ghost is-sm"
                  onClick={downloadTemplate}
                >
                  <IconDownload size={14} />{labels.csvTemplate}
                </button>
              </div>

              {csvRows.length === 0 ? (
                <>
                  {csvReading !== null && (
                    <LoadingState size="inline" data-testid="admin-invite-csv-reading">
                      <Spinner size={14} />{' '}
                      {csvReading > 0 ? fmt(labels.csvReadingRows, { n: csvReading.toLocaleString('ko-KR') }) : null}
                    </LoadingState>
                  )}
                  {/* 드롭존 — label 로 감싸 클릭·드래그 둘 다 같은 input 을 쓴다 */}
                  <label
                    className={`admin-inv-drop${dragOver ? ' is-over' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setDragOver(false);
                      readCsvFile(e.dataTransfer?.files?.[0]);
                    }}
                  >
                    <input
                      type="file"
                      accept={readSpreadsheet ? '.csv,text/csv,.xlsx' : '.csv,text/csv'}
                      className="admin-inv-drop-input"
                      aria-label={labels.csvDropHere}
                      onChange={(e) => { readCsvFile(e.target.files?.[0]); e.target.value = ''; }}
                    />
                    <IconUpload size={22} />
                    <span className="admin-inv-drop-title">{labels.csvDropHere}</span>
                    <span className="admin-inv-hint">
                      {fmt(labels.csvLimits, { max: csvMaxRows })}
                    </span>
                  </label>
                  {csvError && (
                    <p className="admin-inv-row-error" role="alert">{csvError}</p>
                  )}
                </>
              ) : (
                <>
                  <div className="admin-inv-csv-head">
                    <button
                      type="button"
                      className="admin-emp-btn is-ghost is-sm"
                      disabled={sending}
                      onClick={resetCsv}
                    >
                      {labels.csvReplaceFile}
                    </button>
                  </div>

                  {/* 무시한 열은 조용히 버리지 않는다 — 어드민이 그 값이 반영된 줄
                      알고 가입 후에 다시 확인하지 않는다(§2-4). */}
                  {csvNotices.map((n) => (
                    <div key={n} className="admin-inv-banner is-warn" role="status">
                      <IconAlert size={16} />
                      <span>{n}</span>
                    </div>
                  ))}
                  {csvPreparedNotices.map((n) => (
                    <div key={n} className="admin-inv-banner is-neutral" role="status" data-testid="admin-invite-csv-prepared-notice">
                      <span>{n}</span>
                    </div>
                  ))}

                  {/* 미리보기 표 — 온보딩과 같은 부품이다(PW-902). 모든 칸을 그 자리에서 고친다. */}
                  <InviteCsvStagingTable
                    rows={csvRows}
                    columns={csvColumns}
                    issuesByKey={csvIssuesByKey}
                    notesByKey={csvNotesByKey}
                    fieldOptions={csvFieldOptions}
                    labels={labels}
                    disabled={sending}
                    summaryNote={csvPrepared?.summaryNote ?? ''}
                    errorNote={csvPersonalCount > 0 ? fmt(labels.csvPersonalEmailNote, { n: csvPersonalCount }) : ''}
                    onChangeCell={patchCsvCell}
                  />
                </>
              )}
            </div>
          )}

          {!isCsv && rows.map((r, idx) => {
            /* 아직 아무것도 입력하지 않은 사람에는 오류를 띄우지 않는다.
               창을 열자마자 빈 카드가 빨갛게 "유효하지 않은 이메일 · 이름을
               입력해주세요" 를 외치면, 사용자가 뭘 잘못한 줄 알고 멈칫한다.
               발송 버튼은 어차피 비활성이라 잘못 나갈 위험은 없다. */
            const touched =
              r.email.trim() !== '' || r.name.trim() !== '' || r.teamIds.length > 0;
            const errs = touched ? errorsByKey[r.key] : [];
            const bad = errs.length > 0 || Boolean(r.failReason);
            const rehire = rehireOfEmail(r.email);
            const extraCount = EXTRA_KEYS
              .filter((k) => (k !== 'jobCategory' || jobCategoryEnabled) && String(r[k] ?? '').trim()).length;
            // 주 소속 조직에 조직장이 있으면(이번 발송의 예약 포함) 상급자는 조직장이 된다 — CSV 탭과 같은 규칙(PW-902)
            const managerIgnored = Boolean(r.managerEmail) && Boolean(r.primaryTeamId)
              && (headTeams.has(r.primaryTeamId) || reservedLeaders.has(r.primaryTeamId));
            const sel = (k, label, opts, extra = {}) => (
              <OptionSelect
                {...optionState}
                id={`inv-${r.key}-${k}`} label={label} labels={labels}
                value={r[k]} options={opts} disabled={sending}
                onChange={(v) => patch(r.key, { [k]: v })}
                {...extra}
              />
            );
            const text = (k, label) => (
              <label className="admin-inv-field">
                <span className="admin-inv-label">{label}</span>
                <input
                  type="text"
                  id={`inv-${r.key}-${k}`}
                  className="admin-inv-input"
                  value={r[k]}
                  disabled={sending}
                  onChange={(e) => patch(r.key, { [k]: e.target.value })}
                />
              </label>
            );
            return (
              <div
                key={r.key}
                className={`admin-inv-row admin-inv-card${bad ? ' is-error' : ''}`}
                data-testid="admin-invite-person"
                data-ai={r.ai || undefined}
                // PW-3661 — AI 가 채운 카드: 노랑(미확인) · 초록(확인). 앱 AI 칸과 같은 토큰
                style={r.ai ? { background: r.ai === 'pending' ? 'var(--bg-warning-primary)' : 'var(--bg-success-primary)' } : undefined}
              >
                {(rows.length > 1 || (r.ai && ai?.labels)) && (
                  <div className="admin-inv-card-head">
                    <span className="admin-inv-bulk-title">{rows.length > 1 ? fmt(labels.personN, { n: idx + 1 }) : null}</span>
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--spacing-sm)' }}>
                    {r.ai && ai?.labels && (
                      <AiRowMark
                        state={r.ai}
                        label={{ badge: ai.labels.badge, confirm: fmt(ai.labels.confirm, { field: r.name || r.email }) }}
                        source={ai.showSource ? r.aiSource : null}
                        disabled={sending}
                        onConfirm={() => aiConfirm(r.key)}
                      />
                    )}
                    {rows.length > 1 && (
                    <button
                      type="button"
                      className="admin-emp-btn is-ghost is-sm admin-emp-danger"
                      aria-label={labels.removeRow}
                      title={labels.removeRow}
                      disabled={sending}
                      onClick={() => setRows((rs) => rs.filter((x) => x.key !== r.key))}
                    >
                      <IconTrash size={14} />
                    </button>
                    )}
                    </span>
                  </div>
                )}
                <div className="admin-inv-row-main"
                  // «다른 값» 줄이 이름 칸 아래에 서면 아래 맞춤이 이름 칸만 위로 민다
                  style={r.ai === 'pending' && r.aiAlt ? { alignItems: 'flex-start' } : undefined}
                >
                  <label className="admin-inv-field admin-inv-field-email">
                    <span className="admin-inv-label">{labels.email}</span>
                    <input
                      id={`inv-${r.key}-email`}
                      type="email"
                      className="admin-inv-input"
                      value={r.email}
                      placeholder={labels.emailPlaceholder}
                      disabled={sending}
                      onChange={(e) => patch(r.key, { email: e.target.value })}
                    />
                  </label>
                  <div className="admin-inv-field admin-inv-field-name">
                    <label className="admin-inv-label" htmlFor={`admin-inv-name-${r.key}`}>{labels.name}</label>
                    <input
                      id={`admin-inv-name-${r.key}`}
                      type="text"
                      className="admin-inv-input"
                      value={r.name}
                      placeholder={labels.namePlaceholder}
                      disabled={sending}
                      onChange={(e) => patch(r.key, { name: e.target.value })}
                    />
                    {r.ai === 'pending' && r.aiAlt && ai?.labels?.alt && (
                      <span className="admin-inv-hint">
                        <Button
                          className="admin-kit-link is-shrink"
                          disabled={sending}
                          onClick={() => aiSwapName(r.key)}
                          data-testid="admin-invite-ai-alt"
                        >
                          <span style={{ display: 'block', textAlign: 'left', textDecoration: 'underline', overflowWrap: 'anywhere' }}>
                            {fmt(ai.labels.alt, { name: r.aiAlt.name, source: r.aiAlt.source })}
                          </span>
                        </Button>
                      </span>
                    )}
                  </div>
                  <label className="admin-inv-field" title={rehire ? labels.rehireRoleLocked : undefined}>
                    <span className="admin-inv-label">{labels.role}</span>
                    <Select
                      className="admin-inv-select"
                      value={rehire ? 'member' : r.role}
                      disabled={sending || Boolean(rehire)}
                      data-testid="admin-invite-role"
                      onChange={(e) => patch(r.key, { role: e.target.value })}
                    >
                      {roleIds.map((id) => (
                        <option key={id} value={id}>
                          {labels[`role${id[0].toUpperCase()}${id.slice(1)}`]}
                        </option>
                      ))}
                    </Select>
                  </label>
                </div>

                {/* 재입사 모드(초대 §9 E8 · PW-1355) — 배지·안내, «퇴사 취소»와의 차이 한 줄(늘), 완료 뒤면 고정값만 채웠다는 줄 (pivit-work PW-2576 · 퇴사 정책 §5-L ⑥) */}
                {rehire && (
                  <div className="admin-inv-hint" role="status" data-testid="admin-invite-rehire">
                    <StatusBadge tone="neutral" className="admin-emp-role-pill">{labels.rehireBadge}</StatusBadge>{' '}
                    {labels.rehireNotice}
                    <div>{labels.rehireRevertNotice}</div>
                    {!rehire.revertOpen && <div data-testid="admin-invite-rehire-confirmed">{labels.rehireConfirmedNotice}</div>}
                  </div>
                )}

                {/* 소속 — 조직 배치에 가장 중요한 값이라 접지 않는다(§2-3) */}
                <div className="admin-inv-teams-block">
                  <span className="admin-inv-label">{labels.teams}</span>
                  {/* 소속이 이름과 다른 재료에서 왔으면 그 출처를 따로 보인다 — 출처 글은 노랑일 때만(PW-3956 · 정책 §7) */}
                  {ai?.showSource && r.ai === 'pending' && r.teamIds.length > 0 && r.aiTeamSource && r.aiTeamSource !== r.aiSource && (
                    <span style={{ fontSize: 'var(--font-size-text-xs)', color: 'var(--text-secondary)', overflowWrap: 'anywhere', minWidth: 0 }} data-testid="admin-invite-ai-team-source">
                      {r.aiTeamSource}
                    </span>
                  )}
                  <TeamSearchField
                    loadFailed={orgUnitsFailed}
                    onRetry={onRetryOrgUnits}
                    rowKey={r.key}
                    tree={tree}
                    row={r}
                    labels={labels}
                    disabled={sending}
                    onPick={(id) => addTeam(r, id)}
                    onRemove={(id) => removeTeam(r, id)}
                    onPrimary={(id) => patch(r.key, { primaryTeamId: id, primaryNote: '' })}
                    onLeader={(id) => toggleLeader(r, id)}
                    teamHeads={teamHeads}
                  />
                  {r.ai === 'pending' && r.aiTeamAlt && teamNameOf(r.aiTeamAlt.teamId) && ai?.labels?.alt && (
                    <span className="admin-inv-hint">
                      <Button
                        className="admin-kit-link is-shrink"
                        disabled={sending}
                        onClick={() => aiSwapTeam(r.key)}
                        data-testid="admin-invite-ai-team-alt"
                      >
                        <span style={{ display: 'block', textAlign: 'left', textDecoration: 'underline', overflowWrap: 'anywhere' }}>
                          {fmt(ai.labels.alt, { name: teamNameOf(r.aiTeamAlt.teamId), source: r.aiTeamAlt.source })}
                        </span>
                      </Button>
                    </span>
                  )}
                  {r.primaryNote && <p className="admin-inv-hint" role="status">{r.primaryNote}</p>}
                </div>

                {/* 주요 정보 — 접지 않는다(§2-3). 종전에는 전부 [상세] 안에 있었다. */}
                <div className="admin-inv-row-fields">
                  {/* 직급 · 직책은 높은 자리가 위(pivit-work PW-3560 · field-options §4-4 ⑨) */}
                  {sel('jobLevel', labels.jobLevel, pickOrder('jobLevel', fieldOptions.jobLevel))}
                  {sel('jobPosition', labels.jobPosition, pickOrder('jobPosition', fieldOptions.jobPosition))}
                  {axisFields(`inv-${r.key}`, r, sending, (p) => patch(r.key, p))}
                  <label className="admin-inv-field">
                    <span className="admin-inv-label">{labels.hireDate}</span>
                    <DateInput
                      id={`inv-${r.key}-hireDate`}
                      className="admin-inv-input"
                      value={r.hireDate}
                      disabled={sending}
                      aria-label={labels.hireDate}
                      onChange={(v) => patch(r.key, { hireDate: v })}
                    />
                  </label>
                  {sel('employmentType', labels.employmentType, fieldOptions.employmentType, { placeholder: labels.unset })}
                  {sel('workLocation', labels.workLocation, fieldOptions.workLocation)}
                </div>

                {/* 추가 정보 — 덜 쓰는 칸만 접는다. 접혀 있어도 몇 개 넣었는지 버튼이 말한다(E6 개정) */}
                <button
                  type="button"
                  className="admin-emp-btn is-ghost is-sm admin-inv-extra-toggle"
                  aria-expanded={r.extraOpen}
                  onClick={() => patch(r.key, { extraOpen: !r.extraOpen })}
                >
                  {r.extraOpen ? <IconChevronUp size={14} /> : <IconChevronDown size={14} />}
                  {extraCount > 0 ? fmt(labels.extraInfoCount, { n: extraCount }) : labels.extraInfo}
                </button>
                {r.extraOpen && (
                  <div className="admin-inv-row-fields admin-inv-extra">
                    {sel('jobRank', labels.jobRank, fieldOptions.jobRank)}
                    {jobCategoryEnabled && sel('jobCategory', labels.jobCategory, fieldOptions.jobCategory)}
                    {text('nickname', labels.nickname)}
                    {text('employeeCode', labels.employeeCode)}
                    {supervisorCandidates && (
                      <div className="admin-inv-field">
                        <label className="admin-inv-label" htmlFor={`inv-${r.key}-managerEmail`}>{labels.manager}</label>
                        <Select
                          id={`inv-${r.key}-managerEmail`}
                        searchable
                          className="admin-inv-select"
                          value={r.managerEmail}
                          disabled={sending}
                          onChange={(e) => patch(r.key, { managerEmail: e.target.value })}
                        >
                          <option value="">{labels.unset}</option>
                          {supervisorCandidates.map((c) => (
                            <option key={c.email} value={c.email}>
                              {c.name ? `${c.name} (${c.email})` : c.email}
                            </option>
                          ))}
                        </Select>
                        {managerIgnored && <span className="admin-inv-hint">{labels.csvNoteManagerIgnored}</span>}
                      </div>
                    )}
                  </div>
                )}

                {/* V5·V6 — «이미 멤버»는 amber, «초대 대기 중»은 red 배지(§2-3 중복 경고 배지).
                    다른 사유와 한 줄의 빨간 글로 섞으면 «고칠 것»과 «뺄 사람»이 구분되지 않는다. */}
                {errs.includes(labels.errAlreadyMember) && (
                  <StatusBadge tone="warning" data-testid="admin-invite-badge-member">{labels.errAlreadyMember}</StatusBadge>
                )}
                {errs.includes(labels.errPendingInvite) && (
                  <StatusBadge tone="danger" data-testid="admin-invite-badge-pending">{labels.errPendingInvite}</StatusBadge>
                )}
                {errs.some((x) => x !== labels.errAlreadyMember && x !== labels.errPendingInvite) && (
                  <p className="admin-inv-row-error">
                    {errs.filter((x) => x !== labels.errAlreadyMember && x !== labels.errPendingInvite).join(' · ')}
                  </p>
                )}
                {resend.has(normEmail(r.email)) && !existing.has(normEmail(r.email)) && (
                  <p className="admin-inv-note" data-testid="admin-invite-unjoined-note">{labels.noteUnjoinedMember}</p>
                )}
                {onResendPending && errs.includes(labels.errPendingInvite) && (
                  <div className="admin-inv-addrow">
                    <button
                      type="button"
                      className="admin-emp-btn is-ghost is-sm"
                      data-testid="admin-invite-resend-pending"
                      disabled={sending || resendingKey === r.key}
                      onClick={() => resendPendingRow(r)}
                    >
                      {resendingKey === r.key ? labels.resendingPending : labels.resendPending}
                    </button>
                    {resendErrorKey === r.key && (
                      <span className="admin-inv-row-error" role="alert">{labels.resendPendingError}</span>
                    )}
                  </div>
                )}
                {r.failReason && (
                  <p className="admin-inv-row-error">{r.failReason}</p>
                )}
              </div>
            );
          })}

          {!isCsv && (
            <div className="admin-inv-addrow">
              <button
                type="button"
                className="admin-emp-btn is-ghost is-sm"
                disabled={rows.length >= maxRows || sending}
                onClick={() => setRows((rs) => [...rs, blankRow(bulk)])}
              >
                <IconPlus size={14} />{labels.addRow}
              </button>
              {rows.length >= maxRows && (
                <span className="admin-inv-hint">{fmt(labels.maxRows, { n: maxRows })}</span>
              )}
              {rows.length === 1 && <span className="admin-inv-hint">{labels.singleHint}</span>}
            </div>
          )}

          {/* 조직장은 소속 줄에서 «예약»하고 가입 때 적용된다(§2-3). 스쿼드는 직접 입력에서 받지 않는다. */}
          {!isCsv && (
          <p className="admin-inv-note">
            {labels.leaderNote}
            <br />
            {labels.squadNote}
          </p>
          )}
        </div>

    </ModalShell>

      {/* 어드민 역할 초대 확인(§6-1) — 건수만 쓰지 않고 **이름을 나열**한다.
          건수만 보여주면 누구인지 확인하지 않고 넘긴다.
          직접 입력은 손으로 친 이메일이 틀렸을 수 있어 «다시 검토 / 함께 보내기»를 고르게 한다(PW-4293). CSV 탭은 종전 창 그대로. */}
      {confirmAdmin && (
        <ConfirmModal
          testId="admin-invite-admin-confirm"
          title={asksEmailReview ? labels.directAdminConfirmTitle : labels.adminConfirmTitle}
          wide={asksEmailReview}
          body={
            <>
              {/* 새 창의 글은 공용 확인 창 본문 값 그대로(14/20 · 보조 글자색). CSV 탭 · 회사 세팅의 종전 창은 모양도 그대로 둔다 */}
              {asksEmailReview
                ? fmt(labels.directAdminConfirmBody, { names: adminNames })
                : <p className="admin-inv-confirm-body">{fmt(labels.adminConfirmBody, { names: adminNames })}</p>}
              <ul className="admin-inv-confirm-list">
                <li>{labels.adminConfirmP1}</li>
                <li>{labels.adminConfirmP2}</li>
                <li>{labels.adminConfirmP3}</li>
              </ul>
            </>
          }
          cancelLabel={asksEmailReview ? labels.directAdminConfirmReview : labels.cancel}
          confirmLabel={asksEmailReview ? labels.directAdminConfirmOk : labels.adminConfirmOk}
          onCancel={cancelAdminConfirm}
          onConfirm={() => { setConfirmAdmin(false); doSend(); }}
        />
      )}

      {/* 입력 중 닫기 확인(§6-2) — 50명 입력은 복원되지 않으므로(E11)
          이 확인이 실수 유실을 막는 유일한 장치다. */}
      {confirmDiscard && (
        <ConfirmModal
          testId="admin-invite-discard-confirm"
          title={labels.discardTitle}
          body={discardBody}
          cancelLabel={labels.discardKeep}
          confirmLabel={labels.discardLeave}
          danger
          cancelRef={discardKeepRef}
          onCancel={() => setConfirmDiscard(false)}
          onConfirm={() => { setConfirmDiscard(false); close(); }}
        />
      )}
    </>
  );
}
