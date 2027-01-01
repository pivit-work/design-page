import { Fragment, useEffect, useRef, useState } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import { isNotifiedFailure } from '../shared/notifiedFailure.js';
import GradeBadge from '../shared/GradeBadge.jsx';
import assetUrl from '../shared/assetUrl.js';
import DateInput from '../shared/DateInput.jsx';
import { todayIsoInZone } from '../shared/calendarDate.js';
import { certExpiresBeforeIssued } from '../shared/certificationPeriod.js';
import TimeInput from '../shared/TimeInput.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import FormField from '../shared/FormField.jsx';
import TextInput from '../shared/TextInput.jsx';
import PasswordInput from '../shared/PasswordInput.jsx';
import TextArea from '../shared/TextArea.jsx';
import Select from '../shared/Select.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import { InfoIcon, LockIcon, AlertTriangleIcon, HistoryIcon, FolderIcon } from './settingsIcons.jsx';
import Switch from '../shared/Switch.jsx';
import { AwardGlyph, BookOpenGlyph, BriefcaseGlyph, DownloadGlyph, LockGlyph, PaperclipGlyph, PencilGlyph, TrashGlyph } from '../shared/lineIcons.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import EducationAddForm, { MonthWheelField } from './EducationAddForm.jsx';
import {
  RecordAddRow, RecordChip, RecordField, RecordForm, RecordFormFoot, RecordGlyph, RecordGrid,
  RecordIconButton, RecordList, RecordRow,
} from './recordParts.jsx';
import PreferenceTab from './PreferenceTab.jsx';
import DisplayTab from './DisplayTab.jsx';
import PersonalTagsField from './PersonalTagsField.jsx';
import TshirtSizeField from './TshirtSizeField.jsx';
import { formatEduPeriod, fromRange, ymText, nowYm, ymNum, isYm } from './educationForm.js';
import Button from '../shared/Button.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import Stack from '../shared/Stack.jsx';
import { spanText } from '../shared/displayDay.js';

/**
 * MySettingsCanvas — 내 설정 화면 정본.
 *
 * pivit-specs `K. 내-설정/my-settings-view.jsx` 시안을 design-page 토큰/프리미티브
 * (admin-card, admin-emp-input, admin-notif-btn, admin-notif-banner)
 * 로 포팅한 것. 스타일은 settings.css(msc-*) + admin.css. 사진 업로드 창은 공용 창 틀
 * (ModalShell · PW-836).
 *
 * 순수/controlled 컴포넌트 — 데이터는 전부 props, 사용자 액션은 on* 콜백으로 방출.
 * 내부 state 는 편집 draft(프로필 폼, 비밀번호 폼)와 모달 open 여부 등 ephemeral UI 뿐.
 *
 * 탭 구성(설정 그룹): profile | visibility | preference | display | notifications | integrations | security.
 * display(화면 모드)는 onThemeModeChange 를 넘길 때만 보인다.
 * 프로필 그룹 확장 탭(내 프로필/가족/조직/성과/보상, PF1~PF4)은 백엔드 준비 후
 * tabs prop 에 추가하는 방식으로 확장한다.
 *
 * 2FA 는 다음 스프린트로 연기되어 이 캔버스에 없다 (2026-07-18 결정).
 */

const DEFAULT_LABELS = {
  navGroups: { profile: '프로필', settings: '설정' },
  tabs: {
    my_profile: '내 프로필',
    profile: '기본 정보',
    profile_basic: '기본 정보',
    profile_family: '가족 정보',
    profile_org: '조직 정보',
    profile_perf: '성과 정보',
    profile_comp: '보상 정보',
    profile_history: '변경 이력',
    visibility: '공개 범위',
    preference: '선호 설정',
    display: '화면',
    notifications: '알림',
    integrations: '개인 연동',
    security: '보안',
  },
  history: {
    banner:
      '연락처·주소·가족·학력 등 개인정보 항목의 변경 이력입니다. 본인과 인사 담당자만 볼 수 있습니다.',
    bannerScope:
      '연봉은 보상 정보 탭에, 근태·휴가·복리후생은 각 화면에 이력이 있어 여기에는 표시하지 않습니다.',
    fieldLabel: '항목',
    periodLabel: '기간',
    allFields: '전체',
    periods: { all: '전체 기간', '3m': '최근 3개월', '1y': '최근 1년' },
    byMe: '본인',
    byHr: 'HR',
    added: '추가',
    removed: '삭제',
    purged: '파기됨',
    withheld: '변경됨',
    none: '',
    emptyValue: '(비어 있음)',
    deletedValue: '(삭제됨)',
    adminManaged: '어드민 관리',
    noReason: '',
    empty: '아직 기록된 변경이 없습니다.',
    emptyFiltered: '조건에 맞는 변경이 없습니다.',
    clearFilter: '필터 해제',
    loadError: '이력을 불러오지 못했습니다.',
    retry: '다시 시도',
    more: '더 보기',
    readOnly:
      '변경 이력은 읽기 전용입니다. 본인도 인사 담당자도 기록을 지우거나 고칠 수 없습니다.',
  },
  myProfile: {
    edit: '편집',
    basicInfo: '기본 정보',
    orgInfo: '조직 정보',
    perfInfo: '성과 정보',
    compInfo: '보상 정보',
    evaluator: '평가자',
    salaryTotal: '연봉 (총액)',
    effectiveDate: '적용 시작일',
    reveal: '보기',
    hide: '가리기',
    noEval: '아직 평가 이력이 없습니다.',
    noComp: '등록된 보상 정보가 없습니다.',
  },
  family: {
    section: '가족 정보',
    intro: '가족 정보는 인사 기록 목적으로 저장되며, 권한자(HR·어드민)만 열람할 수 있습니다. 입력은 선택 사항입니다.',
    maritalStatus: '혼인 여부',
    maritalOptions: { single: '미혼', married: '기혼', other: '기타' },
    emergencyName: '비상연락처 이름',
    emergencyRelation: '관계',
    emergencyPhone: '연락처',
    namePlaceholder: '이름',
    relationPlaceholder: '예: 배우자',
    phonePlaceholder: '010-XXXX-XXXX',
    dependents: '부양가족',
    childrenCount: (n) => `자녀 ${n}명 (자동 집계)`,
    dependentsNote: '부양가족 정보는 연말정산·4대보험 목적으로 저장되며, 본인과 HR(어드민)만 열람할 수 있습니다.',
    dependentsEmpty: '등록된 부양가족이 없습니다.',
    loadError: '가족 정보를 불러오지 못했습니다. 다시 불러온 뒤 고칠 수 있습니다.',
    retry: '다시 시도',
    dobEmpty: '생년월일 미입력',
    isDependent: '부양중',
    notDependent: '비부양',
    addDependent: '부양가족 추가',
    editing: '고치는 중',
    delete: '삭제',
    dependentSwitchNote: '연말정산·4대보험에 쓰입니다. 끄면 ‘비부양’으로 저장됩니다.',
    dependentName: '이름',
    dependentRelation: '관계',
    dependentDob: '생년월일',
    relationOptions: { spouse: '배우자', child: '자녀', parent: '부모', sibling: '형제자매', other: '기타' },
    add: '추가',
    cancel: '취소',
    save: '변경사항 저장',
    saving: '저장 중…',
    saved: '✓ 저장됐습니다',
    saveFailed: '저장 실패. 다시 시도',
    addFailed: '부양가족을 추가하지 못했습니다. 이름은 최대 80자까지 입력할 수 있습니다.',
    dependentIsDependent: '부양 여부',
    edit: '고치기',
    saveEdit: '저장',
    editFailed: '부양가족을 고치지 못했습니다. 이름은 최대 80자까지 입력할 수 있습니다.',
  },
  org: {
    current: '현재 조직',
    currentManager: '현재 매니저',
    level: '레벨',
    jobFamily: '직군',
    jobDuty: '직무',
    dept: '소속',
    joinDate: '입사일',
    currentNote: '조직 정보는 어드민에서만 변경 가능합니다.',
    managerHistory: '매니저 이력',
    managerHistoryEmpty: '아직 매니저 이력이 없습니다.',
    now: '현재',
    appointmentHistory: '발령 이력',
    appointmentEmpty: '아직 발령 이력이 없습니다.',
    education: '학력',
    educationEmpty: '등록된 학력이 없습니다.',
    isFinal: '최종학력',
    addEducation: '학력 추가',
    career: '경력',
    careerEmpty: '등록된 경력이 없습니다.',
    addCareer: '경력 추가',
    certifications: '자격증',
    certEmpty: '등록된 자격증이 없습니다.',
    certNo: '자격번호',
    issued: '발급',
    expiry: '만료',
    addCert: '자격증 추가',
    documents: '인사서류',
    documentFromCompany: '회사',
    docType: '서류 종류',
    documentsNote: '학력·경력·자격증 등 증빙 서류를 올리고, 회사가 넣은 서류(체결된 계약서 등)를 봅니다. PDF·이미지 형식, 파일당 최대 10MB. 본인과 HR(어드민)만 열람할 수 있습니다.',
    attach: '파일 첨부 (PDF · 이미지, 최대 10MB)',
    download: '다운로드',
    add: '추가',
    cancel: '취소',
    delete: '삭제',
    edit: '고치기',
    editing: '고치는 중',
    saveEdit: '저장',
    degreeOptions: { high_school: '고졸', associate: '전문학사', bachelor: '학사', master: '석사', doctorate: '박사', other: '기타' },
    eduStatusOptions: { graduated: '졸업', enrolled: '재학', completed: '수료', dropped: '중퇴', expected: '졸업예정' },
    docTypeOptions: { resume: '이력서', education_cert: '학위증명서', career_cert: '경력증명서', certification: '자격증 사본', contract: '근로계약서', id_copy: '신분증 사본', bankbook: '통장 사본', other: '기타' },
    fields: {
      school: '학교', major: '전공', degree: '학위', from: '시작', to: '종료', status: '재학 상태',
      company: '회사', department: '부서', role: '직무',
      certName: '자격증명', issuer: '발급기관', credentialNo: '자격번호', issuedDate: '발급일', expiryDate: '만료일',
      // 칸 이름표·안내 (PW-2188)
      eduFrom: '입학', eduTo: '졸업', careerFrom: '입사', careerTo: '퇴사',
      careerToNote: '다니는 중이면 비워 두세요', expiryNote: '없으면 비워 두세요', expiryBeforeIssued: '만료일이 발급일보다 빠릅니다.',
      ymPlaceholder: 'YYYY.MM', clear: '비우기', optional: '선택 입력',
      companyPlaceholder: '회사 이름', departmentPlaceholder: '예: 개발팀', rolePlaceholder: '예: 백엔드 개발',
      certNamePlaceholder: '예: 정보처리기사', issuerPlaceholder: '예: 한국산업인력공단',
    },
    // 학력 추가 폼 — 학교·전공 검색 · 연·월 휠 (PW-1302)
    eduForm: {
      schoolSearch: '학교 검색',
      majorSearch: '전공 검색',
      majorOptional: '전공 (선택)',
      searching: '검색 중…',
      noResults: '검색 결과가 없습니다.',
      searchFailed: '검색을 불러오지 못했습니다. 입력한 이름 그대로 등록할 수 있습니다.',
      customRow: '‘{q}’ 직접 입력',
      customSchoolHint: '목록에 없는 학교(해외·폐교 등)는 입력한 이름 그대로 등록합니다',
      customMajorHint: '목록에 없는 전공은 입력한 이름 그대로 등록합니다(이 학력에만 저장)',
      customTag: '직접 입력',
      pickedTitle: '목록에서 고른 값',
      enrolledNoEnd: '재학 중(종료 없음)',
      wheelDialog: '{field} 연·월 선택',
      wheelConfirm: '확인',
      wheelCancel: '취소',
      yearCol: '연도',
      monthCol: '월',
      yearItem: '{y}년',
      monthItem: '{m}월',
      errors: {
        endBeforeStart: '종료가 시작보다 빠릅니다.',
        pastOnly: '졸업·수료·중퇴는 이번 달까지만 고를 수 있습니다.',
        expectedFromNow: '졸업예정은 이번 달부터 고를 수 있습니다.',
      },
      schoolKinds: { high_school: '고등학교', college: '전문대학', university: '대학교', graduate_school: '대학원대학교' },
      regions: {
        seoul: '서울', busan: '부산', daegu: '대구', incheon: '인천', gwangju: '광주', daejeon: '대전', ulsan: '울산',
        sejong: '세종', gyeonggi: '경기', gangwon: '강원', chungbuk: '충북', chungnam: '충남', jeonbuk: '전북',
        jeonnam: '전남', gyeongbuk: '경북', gyeongnam: '경남', jeju: '제주',
      },
      majorFields: {
        humanities: '인문계열', social: '사회계열', education: '교육계열', engineering: '공학계열',
        natural: '자연계열', medicine: '의약계열', arts: '예체능계열',
      },
    },
  },
  performance: {
    banner: '성과 정보는 평가 모듈 데이터를 참조합니다. 입력·수정은 평가 모듈에서 진행됩니다.',
    section: '평가 이력',
    evaluator: '평가자',
    empty: '아직 평가 이력이 없습니다.',
    loadError: '성과 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
  },
  compensation: {
    banner: '보상 정보는 기본적으로 가려져 있습니다. 본인·어드민·권한 매니저만 열람할 수 있습니다. "보기"를 클릭하면 해당 세션에서만 노출됩니다.',
    current: '현재 보상',
    history: '보상 이력',
    salaryTotal: '연봉 (총액)',
    effectiveDate: '적용 시작일',
    currency: '통화',
    reveal: '보기',
    hide: '가리기',
    empty: '등록된 보상 정보가 없습니다.',
    ssot: '보상 데이터는 어드민 직원 관리의 연봉 이력(salary_histories)과 동일 출처(SSOT)이며, 적용일(effective-date) 기준으로 누적됩니다. 입력·수정은 어드민에서 진행됩니다.',
  },
  profile: {
    photoSection: '프로필 사진',
    photoInUse: '사용 중',
    photoHelp: '사진을 클릭하면 프로필 사진으로 설정됩니다.',
    basicInfo: '기본 정보',
    name: '이름',
    // 닉네임(호칭 원값)과 표시 이름(화면에 찍히는 문자열)은 다른 칸이다 — my-settings-spec §4.2 (2026-08-19).
    nickname: '닉네임',
    nicknameHint: '사내에서 부르는 호칭입니다. 괄호나 본명은 붙이지 않습니다.',
    nicknamePlaceholder: '예: 데이빗',
    displayName: '표시 이름',
    displayNameHint: '평가·조직도·슬랙 표시명으로 사용됩니다. 비우면 ‘닉네임(이름)’으로 표시됩니다.',
    displayNamePlaceholder: '예: 데이빗(민현식)',
    title: '직함',
    email: '이메일',
    emailReadonlyHint: '이메일은 로그인 계정입니다. 변경은 관리자에게 문의하세요.',
    adminManagedHint:
      '이름·직함 등 인사 정보는 관리자가 관리합니다. 변경이 필요하면 관리자에게 문의하세요.',
    phone: '전화번호',
    phoneHint: '개인 휴대폰 번호입니다.',
    phoneInvalid: '전화번호 형식이 올바르지 않습니다 (예: 010-1234-5678)',
    fillRequest: '채워 주세요',
    personalEmail: '개인 이메일',
    personalEmailHint: '업무 이메일과 별도로 인사 연락 목적입니다.',
    dateOfBirth: '생년월일',
    gender: '성별',
    genderOptions: { male: '남성', female: '여성', other: '기타', undisclosed: '밝히지 않음' },
    nationality: '국적',
    nationalityPlaceholder: '대한민국',
    addressPostalCode: '우편번호',
    addressPostalCodePlaceholder: '06234',
    addressRegion: '시 · 도',
    addressRegionPlaceholder: '서울특별시',
    addressDistrict: '시군구 · 동',
    addressDistrictPlaceholder: '강남구 역삼동',
    addressDetail: '상세 주소',
    addressDetailPlaceholder: '101동 1203호',
    addressCountry: '국가',
    addressCountryPlaceholder: '대한민국',
    addressHint: '본인·HR만 열람할 수 있습니다.',
    bio: '소개 (Bio)',
    bioHint: '타임라인·공개 카드에 표시됩니다.',
    // W62 — 기획서 my-settings §4.2 「티셔츠 사이즈」 · 「주민등록번호 🔒」
    nameEn: '영문명',
    nicknameEn: '영어 닉네임',
    nicknameEnHint: '닉네임의 영문 대응입니다. 비우면 닉네임을 그대로 사용합니다.',
    nicknameEnPlaceholder: '예: David',
    tshirtSize: '티셔츠 사이즈',
    tshirtSizeHint: '사내 굿즈 발송에 사용됩니다. 목록에 없는 사이즈는 ‘직접 입력’을 고르세요.',
    tshirtSizePlaceholder: '예: XXS, 5XL',
    tshirtSizeNone: '선택 안 함',
    tshirtSizeCustom: '직접 입력',
    tshirtSizeCustomLabel: '티셔츠 사이즈 직접 입력',
    nationalId: '주민등록번호',
    nationalIdHint: '본인·인사담당자만 열람할 수 있습니다. 보기를 누르면 열람 기록이 남습니다.',
    nationalIdEmpty: '미입력',
    nationalIdReveal: '보기',
    nationalIdRevealError: '불러오지 못했습니다. 다시 시도해 주세요.',
    nationalIdChange: '새 번호로 바꾸기',
    nationalIdPlaceholder: '000000-0000000',
    nationalIdFormatError: '주민등록번호는 000000-0000000 모양으로 입력해 주세요.',
    bioPlaceholder: '나를 한 줄로 소개해 보세요',
    // 개인 입력 3종 (기획서 코어 §1-3-g D · 시안 settings-app.jsx)
    expertise: '업무 전문 분야',
    expertiseHint: '경험한 도메인. 예: HR SaaS, 커머스',
    skillSet: '스킬셋',
    skillSetHint: '사용 가능한 언어·기술·도구',
    currentWorks: '수행 중인 주요 업무',
    currentWorksHint: '지금 맡고 있는 과제. 담당자 조회에 쓰입니다',
    tagsPlaceholder: '쉼표로 구분해 입력',
    tagUnapproved: '미승인',
    tagRemove: '지우기',
    location: '위치',
    locationPlaceholder: '서울 마포구',
    workInfo: '근무 정보',
    workStart: '근무 시작 시간',
    workEnd: '근무 종료 시간',
    workHoursHint: '공개 카드와 조직도 툴팁에 표시됩니다.',
    workTimeInvalid: '00:00 ~ 23:59 사이의 시각을 입력해 주세요.',
    workHoursCompany: '회사 기본 근무 시간입니다. 시각을 고르면 내 근무 시간으로 저장됩니다.',
    workHoursCompanyReadOnly: '회사 기본 근무 시간입니다.',
    workHoursLoadFailed: '근무 시간을 불러오지 못했습니다. 화면을 다시 열어 주세요.',
    timezone: '타임존',
    language: '언어',
    joinDate: '입사일',
    joinDateHint: '입사일은 어드민에서만 변경 가능합니다.',
    employmentSection: '고용·근무 위치',
    adminManagedBadge: '어드민 관리',
    employmentNote: '값이 실제와 다르면 인사 담당자에게 알려 주세요. 이 화면에서는 수정할 수 없습니다.',
    /* 내가 쓰는 회사 자산 (pivit-work PW-2600 · my-settings §4.3) */
    myAssetsSection: '내가 쓰는 회사 자산',
    myAssetsNote: '자산에 문제가 있으면 인사 담당자에게 알려 주세요.',
    myAssetsIssuedOn: '지급일 {date}',
    myAssetsLoadError: '회사 자산을 불러오지 못했습니다',
    myAssetsRetry: '다시 시도',
    myAssetsRetrying: '다시 불러오는 중…',
    /* 근태·휴가 (pivit-work PW-3747 · my-settings §4.3 «PW-3747» · TC-SET-173) */
    workLeaveSection: '근태·휴가',
    attTotal: '총 근무 시간(이번 달)',
    attOvertime: '초과 근무 시간(이번 달)',
    attNote: '출퇴근 정정은 내 근태에서 정정 신청으로 합니다.',
    attOpen: '내 근태 열기',
    attLoadError: '이번 달 근무 시간을 불러오지 못했습니다.',
    leaveUsed: '휴가 사용',
    leaveRemaining: '남은 연차',
    leaveAvailable: '사용 가능 휴가',
    leaveNote: '휴가 신청·취소는 내 휴가에서 합니다.',
    leaveOpen: '내 휴가 열기',
    leaveLoadError: '휴가 잔여를 불러오지 못했습니다.',
    workLeaveLoading: '불러오는 중',
    benefitsSection: '복리후생·교육',
    trainingsTitle: '수료한 교육 과정',
    trainingsEmpty: '수료한 교육 과정이 없습니다.',
    benefitsLoadError: '복리후생·교육 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
    benefitsReveal: '보기',
    benefitsHide: '가리기',
    save: '변경사항 저장',
    saving: '저장 중…',
    saved: '✓ 저장됐습니다',
    saveFailed: '저장 실패. 다시 시도',
  },
  upload: {
    title: '사진 업로드',
    dropTitle: '클릭하거나 사진을 끌어놓으세요',
    dropSub: 'JPG · PNG · WEBP · 최대 5MB',
    changeFile: '다른 사진 선택하기',
    cancel: '취소',
    confirm: '프로필에 추가',
    confirmEmpty: '사진을 선택하세요',
  },
  visibility: {
    banner:
      'PALBIT의 공개 범위는 2단계로 구성됩니다. 항목별로 공개 여부를 직접 결정할 수 있으며, 비활성화된 항목은 내 프로필 카드에서 다른 구성원에게 표시되지 않습니다. 단, 조직장·어드민이 업무 권한으로 보는 정보(헬스체크·스니핏·보상 등)는 이 설정과 별개로 권한 규칙을 따릅니다.',
    saveError: '공개 범위 저장에 실패했습니다. 잠시 후 다시 시도해 주세요.',
  },
  // 선호 설정 (pivit-work PW-1366) — 동의 문안은 문안집 §1-9 원문. 호스트가 회사 이름을 넣은 문장으로 덮는다.
  display: {
    title: '화면 모드',
    options: { system: '시스템 설정 따르기', light: '라이트', dark: '다크' },
  },
  preference: {
    banner:
      '여기서 정한 선호의 값은 다른 사람에게 그대로 보이지 않습니다. AI 피드백 초안·AI Chat·1on1 준비가 이 값을 참고하고, 매니저·평가자가 나에 대한 AI 초안을 만들 때에도 참고됩니다(아래 동의 문안).\n알림을 실제로 켜고 끄는 것은 알림 탭입니다.',
    consentTitle: '선호·성향 정보를 입력하시겠어요? (선택)',
    consentPurpose:
      '회사는 회원님이 동의하시는 경우에만 회원님의 선호·성향 정보를 받아, AI 가 피드백 초안·1on1 준비 자료·AI Chat 답변을 회원님께 맞추는 데 씁니다.',
    consentSharedPrefix: '이 정보는 ',
    consentShared: '회원님의 매니저나 평가자가 회원님에 대한 AI 초안을 만들 때에도 참고',
    consentSharedSuffix: '됩니다. PALBIT 은 회사의 위탁을 받아 이 정보를 보관·처리합니다.',
    consentNoPenalty:
      '동의하지 않거나 입력하지 않으셔도 아무 불이익이 없고 모든 기능을 그대로 쓰실 수 있으며, 내 설정에서 언제든 고치거나 지우실 수 있습니다.',
    consentCheckbox: '[선택] 위 내용으로 선호·성향 정보의 수집·이용에 동의합니다.',
    consentView: '보기',
    consentHide: '접기',
    consentDetail: [
      {
        label: '목적',
        text: 'AI 기능 개인화(AI Chat 응답 톤·길이, 수시 피드백·1on1·성과평가 AI 초안의 톤과 관점), 1on1 준비 시 매니저와의 상호 핏 분석, 집중 시간 적용',
      },
      {
        label: '항목',
        text: '피드백 선호 톤·표현 방식, 중점 관심 영역, 커리어 목표, 강점·개선 영역 키워드, 응답 속도 기대치, 회의 선호 시간대, 집중 시간, 성향 프리셋, 성장 포인트, 피드백 수신 선호 스타일',
      },
      {
        label: '보유 기간',
        text: '동의 철회·삭제 또는 회원 탈퇴 시까지. 워크스페이스 계약 종료 시 처리방침 §3 ‘업무·인사 데이터’ 기간에 따름',
      },
      {
        label: '거부권과 불이익',
        text: '동의하지 않으셔도 불이익이 없고 서비스 이용에 제한이 없습니다. 다만 AI 결과물이 개인화되지 않습니다',
      },
    ],
    consentRequired: '입력하신 내용을 저장하려면 동의가 필요합니다',
    agreedOn: (date) => `${date} 동의`,
    legacyDeleteOn: (date) => `동의하지 않으시면 ${date}에 저장된 선호가 지워집니다.`,
    withdraw: '모두 지우고 동의 철회',
    withdrawTitle: '동의를 철회할까요?',
    withdrawBody: '저장된 선호·성향 정보가 모두 지워지고, 이후 AI 결과물이 개인화되지 않습니다. 그 밖의 불이익은 없습니다.',
    withdrawConfirm: '철회',
    cancel: '취소',
    feedbackSection: '피드백 수신 선호',
    tone: '피드백을 어떻게 받고 싶으세요?',
    style: '어떤 방식의 피드백이 도움이 되나요?',
    focusAreas: '중점 관심 영역',
    focusAreasHint: '최대 3개',
    careerGoal: '커리어 목표',
    careerGoalHint: '최대 100자',
    careerGoalPlaceholder: '예: 2년 내 시니어 엔지니어',
    strengths: '강점 키워드',
    improveAreas: '성장시키고 싶은 영역',
    keywordHint: '목록에 없으면 직접 적어 주세요',
    customPlaceholder: '직접 입력 후 Enter',
    removeKeyword: (k) => `${k} 지우기`,
    communicationSection: '커뮤니케이션 선호',
    responseSpeed: '메시지 응답 속도 기대치',
    meetingSlots: '회의 선호 시간대',
    meetingSlotsHint: '복수 선택',
    focusHours: '집중 시간 (Focus Hours)',
    focusHoursHint: '선택',
    focusHoursStart: '집중 시간 시작',
    focusHoursEnd: '집중 시간 종료',
    personalitySection: '나의 성향',
    personalityTraits: '나는 어떤 스타일인가요?',
    personalityTraitsHint: '여러 개 고를 수 있어요',
    growthPoint: '지금 성장시키고 싶은 것',
    growthPointHint: '최대 200자',
    growthPointPlaceholder: '예: 팀원과 더 명확하게 소통하고 싶어요.',
    focusHoursNote:
      '이 시간에는 웹 푸시·이메일·Slack 발송을 멈춥니다. 인앱 알림은 그대로 쌓이고, 시간이 끝나도 밀린 알림을 몰아 보내지 않습니다.\n조직이 필수로 지정한 알림(캐파 설정 요청·업무량 초과 경고)은 이 시간에도 옵니다. 시작이 종료보다 늦으면 자정을 넘는 구간으로 봅니다.',
    options: {
      direct: '직접적으로',
      soft: '부드럽게',
      concise: '간결하게',
      detailed: '상세하게',
      immediate: '즉시',
      same_day: '같은 날',
      within_24h: '24시간 내',
      async: '비동기',
      morning: '오전 (09~12)',
      afternoon: '오후 (13~17)',
      evening: '저녁 (17 이후)',
      executor: '실행형',
      analyst: '분석형',
      empathizer: '공감형',
      strategist: '전략형',
    },
    optionDescs: {
      direct: '명확하고 솔직한 방식',
      soft: '공감과 배려를 담은 방식',
      concise: '핵심 3문장 이내',
      detailed: '맥락·근거·사례 포함',
      immediate: '30분 이내',
      same_day: '당일 회신',
      within_24h: '다음 영업일',
      async: '편할 때',
    },
    valueLabels: {},
    loadError: '선호 설정을 불러오지 못했습니다.',
    retry: '다시 시도',
    save: '변경사항 저장',
    saving: '저장 중…',
    saved: '✓ 저장됐습니다',
  },
  integrations: {
    banner:
      '개인 연동은 나만의 데이터 흐름을 설정합니다. 회사 전체 연동은 어드민 설정에서 관리합니다.',
    connected: '연결됨',
    // 내 계정 연결 카드 (pivit-work PW-1153 · 낱말 PW-2732) — `accountLink` 인 카드만 이 네 문구를 쓴다.
    linked: '연결됨',
    linkAccount: '내 계정 연결',
    linkAnotherAccount: '+ 다른 계정 연결',
    notLinked: '연결되지 않음',
    unlinkAccount: '연결 해제',
    autoLinked: '자동',
    comingSoon: '준비 중',
    managedByOrg: '어드민에서 관리',
    connect: '연결하기',
    disconnect: '연결 해제',
    // 연결은 됐는데 Google 이 인증을 거절한 카드 (pivit-work PW-2211) — 빨간 「오류」 딱지 + [재연결]
    reconnect: '재연결',
    statusError: '오류',
    sync: '지금 동기화',
    syncing: '동기화 중…',
    loading: '불러오는 중…',
    loadError: '연동 정보를 불러오지 못했습니다.',
    // 「회사가 연결한 앱」 칸 (pivit-work PW-927 · PW-1071) — `companyIntegrations` 를 줄 때만 그린다.
    companyTitle: '회사가 연결한 앱',
    companyNotice: '연결과 설정은 어드민이 합니다.',
    companyLoading: '불러오는 중…',
    companyLoadError: '회사 연동 현황을 불러오지 못했습니다.',
  },
  security: {
    loginMethods: '로그인 방법',
    loginMethodPassword: '비밀번호',
    loginMethodPasswordSet: '설정됨',
    loginMethodPasswordUnset: '설정 안 됨',
    loginMethodGoogle: 'Google',
    loginMethodGoogleUnlinked: '연결 안 됨',
    loginMethodConnect: '연결',
    loginMethodDisconnect: '연결 해제',
    loginMethodBusy: '처리 중…',
    changePassword: '비밀번호 변경',
    setPassword: '비밀번호 설정',
    setPasswordHint:
      'Google 로만 로그인 중입니다. 비밀번호를 설정하면 둘 다 쓸 수 있습니다.',
    pwSet: '비밀번호 설정',
    pwSetSaved: '✓ 설정됐습니다',
    // 비밀번호가 없는 계정의 설정을 메일 링크로 할 때(`onRequestPasswordSetupLink`)
    setPasswordViaEmailHint:
      'Google 로만 로그인 중입니다. 계정 메일로 비밀번호 설정 링크를 보내 드립니다. 메일의 링크에서 새 비밀번호를 정하면 둘 다 쓸 수 있습니다.',
    sendSetupLink: '설정 링크 메일 받기',
    sendingSetupLink: '보내는 중…',
    setupLinkSent: '메일로 설정 링크를 보냈습니다. 메일함을 확인해 주세요.',
    currentPassword: '현재 비밀번호',
    currentPwPlaceholder: '현재 비밀번호 입력',
    newPassword: '새 비밀번호',
    newPwHint: '8자 이상, 영문·숫자·특수문자 포함을 권장합니다.',
    newPwPlaceholder: '새 비밀번호 (8자 이상)',
    confirmPassword: '새 비밀번호 확인',
    confirmPwPlaceholder: '새 비밀번호 재입력',
    pwMismatch: '비밀번호가 일치하지 않습니다',
    pwSave: '비밀번호 변경',
    pwSaving: '변경 중…',
    pwSaved: '✓ 변경됐습니다',
    activeSessions: '활성 세션',
    sessionsEmpty: '세션 목록은 준비 중입니다.',
    sessionCurrent: '현재',
    endSession: '종료',
    endAllSessions: '모든 세션 종료',
    endAllSessionsHint: '현재 기기는 로그인 상태로 남습니다.',
    logout: '로그아웃',
    logoutDesc: "이 기기에서 로그아웃합니다. (다른 기기 전부 종료는 위 '모든 세션 종료')",
    dangerZone: '위험 구역',
    deleteAccount: '계정 삭제',
    deleteAccountDesc: '모든 데이터가 영구 삭제됩니다.',
    deleteAccountBtn: '삭제 요청',
    deleteConfirmMessage:
      '정말 계정을 삭제하시겠습니까? 이 작업은 되돌릴 수 없으며 모든 데이터가 영구적으로 삭제됩니다.',
    deleteCancel: '취소',
    deleteConfirmBtn: '영구 삭제',
    deleteProcessing: '삭제 중…',
    deleteError: '계정 삭제에 실패했습니다. 잠시 후 다시 시도해 주세요.',
  },
};

function merge(base, provided) {
  if (!provided) return base;
  const out = { ...base };
  for (const k of Object.keys(provided)) {
    if (provided[k] && typeof provided[k] === 'object' && !Array.isArray(provided[k])) {
      out[k] = merge(base[k] || {}, provided[k]);
    } else if (provided[k] !== undefined) {
      out[k] = provided[k];
    }
  }
  return out;
}

function Card({ children, className = '', testId }) {
  return (
    <div className={`admin-card msc-card ${className}`.trim()} data-testid={testId}>
      {children}
    </div>
  );
}

/**
 * 이 화면의 칸 틀 — 공용 이름표·오류 문구 틀(FormField)에 이 화면의 모양 클래스를 얹은 것 (PW-1012).
 * 안내는 이 화면 모양대로 칸 **위**에, 오류 문구는 칸 **아래**에 뜬다. 이름표를 누르면 칸으로 가고,
 * 오류가 있으면 칸에 「틀림」과 그 이유가 이어진다.
 */
function Field({ label, hint, error, errorTestId, fillRequest, fillTestId, children }) {
  return (
    <FormField
      className="msc-field"
      labelClassName="msc-field-label"
      hintClassName="msc-field-hint"
      hintAbove
      label={label}
      hint={hint}
      error={error}
      errorTestId={errorTestId}
      labelExtra={fillRequest ? <FillRequestBadge testId={fillTestId}>{fillRequest}</FillRequestBadge> : undefined}
    >
      {children}
    </FormField>
  );
}

/**
 * 「채워 주세요」 딱지 (PW-903) — 본인이 채워야 하는 칸이 아직 비어 있을 때 이름표 오른쪽에 붙는다.
 * 어느 칸이 «본인이 채우는 값»인지는 화면이 정하지 않는다 — `fillRequestFields` 로 받는다
 * (기획서 코어 §1-3-g «L. 처음 넣는 주체»). 뜻은 「사람이 한 번 봐야 함」이라 주의 색이다.
 */
function FillRequestBadge({ testId, children }) {
  return (
    <StatusBadge tone="warning" className="msc-fill-badge" data-testid={testId}>
      {children}
    </StatusBadge>
  );
}

/** 저장된 값이 비었나 — 공백만 있는 값도 빈 것으로 본다. */
const isBlank = (v) => v == null || String(v).trim() === '';

function Banner({ children, testId }) {
  return (
    <div className="admin-notif-banner" data-testid={testId}>
      <span className="admin-notif-banner-icon" aria-hidden="true">
        <InfoIcon size={16} />
      </span>
      <p className="admin-notif-banner-text">{children}</p>
    </div>
  );
}

function AvatarBox({ photoUrl, initial, color, className, testId }) {
  const fallbackStyle = photoUrl
    ? undefined
    : { background: `${color || '#2dbd82'}20`, color: color || '#2dbd82' };
  return (
    <div className={className} style={fallbackStyle} data-testid={testId}>
      {photoUrl ? <img src={photoUrl} alt="" /> : initial}
    </div>
  );
}

/* ── 보상 마스킹 ─────────────────────────────────────── */
/* 원화는 «원», 그 밖의 통화는 통화 코드를 붙인다 — 금액을 넣을 때 어드민이 고른 통화다(PW-1477). */
const withCurrency = (text, currency, won) => (!currency || currency === 'KRW' ? won(text) : `${text} ${currency}`);
const SALARY_MASK = '●●●,●●●,●●●';
function formatAmount(amount, currency, won) {
  if (amount == null || amount === '') return '';
  const n = typeof amount === 'string' ? Number(amount) : amount;
  if (Number.isNaN(n)) return '';
  return withCurrency(n.toLocaleString('ko-KR'), currency, won);
}
function MaskedAmount({ amount, currency, revealed, won = (text) => `${text} 원`, testId }) {
  return (
    <span
      className={`msc-amount${revealed ? '' : ' is-masked'}`}
      data-testid={testId}
    >
      {revealed ? formatAmount(amount, currency, won) : withCurrency(SALARY_MASK, currency, won)}
    </span>
  );
}

function ReadonlyPairs({ pairs }) {
  return (
    <div className="msc-pairs">
      {pairs.map((p) => (
        <div key={p.label}>
          <div className="msc-pair-label">{p.label}</div>
          {/* p.badge 는 값 옆에 붙는 짧은 상태 라벨(예: 이 값이 남에게 공개되는지).
              값 자체는 그대로 두고 상태만 알린다 — 값을 감추면 본인도 확인할 수 없다. */}
          <div className="msc-pair-value">
            {p.value || ''}
            {p.badge && (
              <StatusBadge className={`msc-pair-badge is-${p.badgeTone || 'muted'}`} data-testid={p.badgeTestId}>
                {p.badge}
              </StatusBadge>
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/* ═══ 기본 정보 › 고용·근무 위치 (읽기 전용 · PW-1477 · my-settings §4.3) ═══
   어드민이 넣은 값을 본인이 보고 틀렸으면 알아채는 자리다 — 비어도 감추지 않는다. */
function EmploymentCard({ employment, labels }) {
  const L = labels.profile;
  return (
    <Card testId="profile-employment-card">
      <div className="msc-vis-header">
        <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>{L.employmentSection}</div>
        <StatusBadge className="msc-hist-badge" data-testid="profile-employment-admin-badge">{L.adminManagedBadge}</StatusBadge>
      </div>
      <ReadonlyPairs pairs={employment.pairs || []} />
      <p className="msc-field-note">{L.employmentNote}</p>
    </Card>
  );
}

/* ═══ 기본 정보 › 내가 쓰는 회사 자산 (읽기 전용 · pivit-work PW-2600 · my-settings §4.3 · 정책 §2 · §3 · §4) ═══
   지금 «사용 중»으로 나에게 지급된 자산만(책상에 둔 것 제외 — 소비자가 거른다). 0건 · 불러오는 중이면 카드를 그리지 않는다 —
   0건이면 숨는 카드라 떴다 사라지면 «자산이 없어졌다»로 읽힌다(정책 §3). 실패면 머리 + 실패 줄 + [다시 시도].
   줄은 누를 수 없다. 모양은 바로 위 «고용·근무 위치» 카드 머리(배지)와 «복리후생·교육»의 «수료한 교육 과정» 목록을 그대로 쓴다. */
function MyAssetsCard({ myAssets, labels }) {
  const L = labels.profile;
  const items = myAssets.items || [];
  if (myAssets.status === 'loading') return null;
  if (myAssets.status !== 'error' && items.length === 0) return null;
  return (
    <Card testId="profile-my-assets-card">
      <div className="msc-vis-header">
        <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>{L.myAssetsSection}</div>
        <StatusBadge className="msc-hist-badge" data-testid="profile-my-assets-admin-badge">{L.adminManagedBadge}</StatusBadge>
      </div>
      {myAssets.status === 'error' ? (
        <Stack gap="md" className="msc-empty-state" testId="profile-my-assets-error">
          <div>{L.myAssetsLoadError}</div>
          {myAssets.onRetry && (
            <div>
              <Button variant="secondary" size="sm" className="admin-notif-btn" disabled={Boolean(myAssets.retrying)}
                onClick={myAssets.onRetry} data-testid="profile-my-assets-retry">
                {myAssets.retrying ? L.myAssetsRetrying : L.myAssetsRetry}
              </Button>
            </div>
          )}
        </Stack>
      ) : (
        <>
          <div className="msc-list" data-testid="profile-my-assets">
            {items.map((a) => (
              <div key={a.id} className="msc-list-row" data-testid={`profile-my-asset-${a.id}`}>
                <div style={{ flex: 1 }}>
                  <div className="msc-notif-label">{a.name}</div>
                  <div className="msc-notif-sub">
                    {[a.assetNo, a.kindName, a.issuedOn ? String(L.myAssetsIssuedOn).split('{date}').join(a.issuedOn) : null]
                      .filter(Boolean).join(' · ')}
                  </div>
                </div>
              </div>
            ))}
          </div>
          <p className="msc-field-note">{L.myAssetsNote}</p>
        </>
      )}
    </Card>
  );
}

/* ═══ 기본 정보 › 근태·휴가 (읽기 전용 · pivit-work PW-3747 · my-settings §4.3 «PW-2817» · «PW-3747» · TC-SET-173) ═══
   휴가 애드온 · 출퇴근 상품 가운데 켜진 쪽만 호스트가 넘긴다(둘 다 없으면 카드가 없다). 근태 두 칸이 앞, 휴가 세 칸이 뒤 ·
   안내 줄은 출퇴근 줄이 위. 두 쪽은 따로 불러오고 서로 막지 않는다 — 늦으면 그 칸 자리에 회색 블록, 못 읽으면 칸 «—» + 카드 아래 한 줄.
   글자(«N시간 N분» · «없음» · «N일 N시간»)는 호스트가 만든다. 모양은 바로 위 «고용·근무 위치»의 읽기 칸 · 안내 줄,
   안내 줄 끝 글자 버튼은 이 화면의 `.msc-link-btn`, 추정 배지는 내 근태 «이번 달 요약»과 같은 주의 색 배지. */
function WorkLeaveCard({ workLeave, labels }) {
  const L = labels.profile;
  const att = workLeave.attendance || null;
  const leave = workLeave.leave || null;
  if (!att && !leave) return null;
  const dash = '\u00a0'; // 값을 못 받은 칸 — 비우되 줄 높이는 지킨다
  const attReady = att?.status === 'ready';
  const leaveReady = leave?.status === 'ready';
  const pairs = [];
  if (att && att.status !== 'loading') {
    pairs.push({ key: 'att-total', label: L.attTotal, value: attReady ? att.total : dash,
      badge: attReady && att.estimatedBadge ? att.estimatedBadge : null });
    pairs.push({ key: 'att-overtime', label: L.attOvertime, value: attReady ? att.overtime : dash });
  }
  if (leave && leave.status !== 'loading') {
    pairs.push({ key: 'leave-used', label: L.leaveUsed, value: leaveReady ? leave.used : dash });
    pairs.push({ key: 'leave-remaining', label: L.leaveRemaining, value: leaveReady ? leave.remaining : dash });
    pairs.push({ key: 'leave-available', label: L.leaveAvailable, value: leaveReady ? leave.available : dash });
  }
  return (
    <Card testId="profile-work-leave-card">
      <div className="msc-vis-header">
        <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>{L.workLeaveSection}</div>
      </div>
      {att?.status === 'loading' && (
        <SkeletonList count={1} height={48} aria-label={L.workLeaveLoading} data-testid="profile-work-leave-att-loading" />
      )}
      {leave?.status === 'loading' && (
        <SkeletonList count={2} height={48} aria-label={L.workLeaveLoading} data-testid="profile-work-leave-leave-loading" />
      )}
      {pairs.length > 0 && (
        <div className="msc-pairs" data-testid="profile-work-leave-pairs">
          {pairs.map((p) => (
            <div key={p.key} data-testid={`profile-work-leave-${p.key}`}>
              <div className="msc-pair-label">{p.label}</div>
              <div className="msc-pair-value">{p.value}</div>
              {p.badge && (
                <StatusBadge tone="warning" data-testid={`profile-work-leave-${p.key}-badge`}>{p.badge}</StatusBadge>
              )}
            </div>
          ))}
        </div>
      )}
      {att?.status === 'error' && (
        <p className="msc-field-note" role="alert" data-testid="profile-work-leave-att-error">{L.attLoadError}</p>
      )}
      {leave?.status === 'error' && (
        <p className="msc-field-note" role="alert" data-testid="profile-work-leave-leave-error">{L.leaveLoadError}</p>
      )}
      {att && (
        <p className="msc-field-note" data-testid="profile-work-leave-att-note">
          {L.attNote}{' '}
          {workLeave.onOpenAttendance && (
            <Button className="msc-link-btn" onClick={workLeave.onOpenAttendance} data-testid="profile-work-leave-att-open">
              {L.attOpen}
            </Button>
          )}
        </p>
      )}
      {leave && (
        <p className="msc-field-note" data-testid="profile-work-leave-leave-note">
          {L.leaveNote}{' '}
          {workLeave.onOpenLeave && (
            <Button className="msc-link-btn" onClick={workLeave.onOpenLeave} data-testid="profile-work-leave-leave-open">
              {L.leaveOpen}
            </Button>
          )}
        </p>
      )}
    </Card>
  );
}

/* ═══ 기본 정보 › 복리후생·교육 (읽기 전용 · PW-1477 · my-settings §4.3) ═══
   `masked` 줄(주식 옵션)은 보상 탭처럼 «보기»를 눌러야 보인다. */
const BENEFIT_MASK = '●●●●●●';
function BenefitsCard({ benefits, labels }) {
  const L = labels.profile;
  const [revealed, setRevealed] = useState(false);
  const pairs = benefits.pairs || [];
  const trainings = benefits.trainings || [];
  const hasMasked = pairs.some((p) => p.masked);
  const shown = pairs.map((p) => (p.masked && !revealed ? { ...p, value: BENEFIT_MASK } : p));
  return (
    <Card testId="profile-benefits-card">
      <div className="msc-vis-header">
        <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>{L.benefitsSection}</div>
        {hasMasked && !benefits.loading && !benefits.error && (
          <Button variant={revealed ? 'primary' : 'secondary'} size="sm" className="admin-notif-btn"
            onClick={() => setRevealed((v) => !v)} data-testid="profile-benefits-reveal">
            {revealed ? L.benefitsHide : L.benefitsReveal}
          </Button>
        )}
      </div>
      {benefits.loading ? (
        <SkeletonList data-testid="profile-benefits-loading" />
      ) : benefits.error ? (
        <div className="msc-empty-state" data-testid="profile-benefits-error">{L.benefitsLoadError}</div>
      ) : (
        <>
          <ReadonlyPairs pairs={shown} />
          <div className="msc-pair-label" style={{ marginTop: 14 }}>{L.trainingsTitle}</div>
          {trainings.length === 0 ? (
            <div className="msc-empty-state" data-testid="profile-trainings-empty">{L.trainingsEmpty}</div>
          ) : (
            <div className="msc-list">
              {trainings.map((tr) => (
                <div key={tr.id} className="msc-list-row" data-testid={`profile-training-${tr.id}`}>
                  <div style={{ flex: 1 }}>
                    <div className="msc-notif-label">{tr.name}</div>
                    {tr.sub && <div className="msc-notif-sub">{tr.sub}</div>}
                  </div>
                </div>
              ))}
            </div>
          )}
        </>
      )}
    </Card>
  );
}

function saveLabelOf(state, L) {
  return state === 'saving' ? L.saving : state === 'saved' ? L.saved : state === 'error' ? L.saveFailed : L.save;
}

/* ═══ 내 프로필 (표출·읽기 전용) ═══ */
function MyProfileTab({ me, activePhoto, myProfile, labels, onEdit, titleHelp }) {
  const [revealComp, setRevealComp] = useState(false);
  const L = labels.myProfile;
  const mp = myProfile || {};
  return (
    <div className="msc-myprofile">
      <Card testId="myprofile-hero-card">
        <div className="msc-hero">
          <AvatarBox
            photoUrl={activePhoto ? activePhoto.url : me.avatarUrl}
            initial={me.initial}
            color={me.color}
            className="msc-hero-avatar"
            testId="myprofile-hero-avatar"
          />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className={`msc-hero-name${titleHelp ? ' tvh-title-row' : ''}`}>{me.name}{titleHelp}</div>
            {mp.displayName && <div className="msc-hero-sub">{mp.displayName}</div>}
            <div className="msc-hero-meta">
              {[me.title, mp.dept].filter(Boolean).join(' · ')}
            </div>
          </div>
          {onEdit && (
            <Button variant="secondary" size="sm" className="admin-notif-btn" onClick={onEdit} data-testid="myprofile-edit-btn">
              {L.edit}
            </Button>
          )}
        </div>
        {mp.bio && <p className="msc-hero-bio">{mp.bio}</p>}
      </Card>

      {mp.basicPairs && mp.basicPairs.length > 0 && (
        <Card testId="myprofile-basic-card">
          <div className="admin-section-label">{L.basicInfo}</div>
          <ReadonlyPairs pairs={mp.basicPairs} />
        </Card>
      )}

      {mp.orgPairs && mp.orgPairs.length > 0 && (
        <Card testId="myprofile-org-card">
          <div className="admin-section-label">{L.orgInfo}</div>
          <ReadonlyPairs pairs={mp.orgPairs} />
        </Card>
      )}

      <Card testId="myprofile-perf-card">
        <div className="admin-section-label">{L.perfInfo}</div>
        {mp.latestEval ? (
          <div className="msc-eval-row">
            <GradeBadge grade={mp.latestEval.grade} level={mp.latestEval.gradeLevel} />
            <div>
              <div className="msc-notif-label">{mp.latestEval.period}</div>
              {mp.latestEval.evaluator ? (
                <div className="msc-notif-sub">
                  {L.evaluator}: {mp.latestEval.evaluator}
                </div>
              ) : null}
            </div>
          </div>
        ) : (
          <div className="msc-empty-state">{L.noEval}</div>
        )}
      </Card>

      <Card testId="myprofile-comp-card">
        <div className="msc-vis-header">
          <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>{L.compInfo}</div>
          {mp.compCurrent && (
            <Button
              variant={revealComp ? 'primary' : 'secondary'}
              size="sm"
              className="admin-notif-btn"
              onClick={() => setRevealComp((v) => !v)}
              data-testid="myprofile-comp-reveal"
            >
              {revealComp ? L.hide : L.reveal}
            </Button>
          )}
        </div>
        {mp.compCurrent ? (
          <div className="msc-comp-grid">
            <div>
              <div className="msc-pair-label">{L.salaryTotal}</div>
              <MaskedAmount amount={mp.compCurrent.amount} currency={mp.compCurrent.currency} revealed={revealComp} won={L.won} testId="myprofile-comp-amount" />
            </div>
            <div>
              <div className="msc-pair-label">{L.effectiveDate}</div>
              <div className="msc-pair-value">{mp.compCurrent.effectiveDate || ''}</div>
            </div>
          </div>
        ) : (
          <div className="msc-empty-state">{L.noComp}</div>
        )}
      </Card>
    </div>
  );
}

/* ═══ 가족 정보 ═══ */
function FamilyTab({ family, today, labels, saveState, onSave, onAddDependent, onUpdateDependent, onDeleteDependent, loadError = false, onRetry, fillRequestFields = [] }) {
  const L = labels.family;
  // 딱지는 **저장된** 값을 본다 — 입력 중인 값이 아니다. 저장해야 사라진다.
  // 못 불러온 동안(family 가 없음)은 비었는지 알 수 없으니 붙이지 않는다.
  const fillFor = (key) => {
    if (!family || !fillRequestFields.includes(`emergencyContact.${key}`)) return undefined;
    return isBlank((family.emergencyContact || {})[key]) ? labels.profile.fillRequest : undefined;
  };
  const fam = family || { emergencyContact: {}, dependents: [] };
  const [marital, setMarital] = useState(fam.maritalStatus || '');
  const [ec, setEc] = useState(fam.emergencyContact || {});
  // 칸은 «저장된 혼인 여부·비상연락처»가 바뀔 때만 다시 채운다 — 부양가족 줄만 바뀐 새 family 로는 덮지 않는다.
  // 부양가족은 [변경사항 저장] 때 함께 저장하므로(pivit-work PW-3110 · my-settings §4-B 저장 정책) 앱이 줄을
  // 고칠 때마다 family 를 새로 넘기는데, 예전처럼 family 가 바뀌면 다시 채우면 입력 중인 칸이 지워졌다.
  const seedKey = family ? JSON.stringify([
    fam.maritalStatus || '',
    (fam.emergencyContact || {}).name || '',
    (fam.emergencyContact || {}).relation || '',
    (fam.emergencyContact || {}).phone || '',
  ]) : null;
  const [seed, setSeed] = useState(seedKey);
  if (seedKey !== seed) {
    setSeed(seedKey);
    setMarital(fam.maritalStatus || '');
    setEc(fam.emergencyContact || {});
  }
  const [adding, setAdding] = useState(false);
  // 고치는 중인 부양가족 id (PW-1477). 추가와 같은 폼을 그 사람 값으로 채워 연다.
  const [editingId, setEditingId] = useState(null);
  const emptyDep = { name: '', relation: 'spouse', dateOfBirth: '', isDependent: true };
  const [dep, setDep] = useState(emptyDep);

  const dependents = fam.dependents || [];
  const childrenCount = dependents.filter((d) => d.relation === 'child').length;

  // PW-966 — 추가가 끝난 «뒤에» 폼을 닫는다. 예전에는 누르자마자 닫아서, 서버가
  // 거절하면 아무것도 안 들어갔는데 안내도 없이 입력만 사라졌다.
  const [depSaving, setDepSaving] = useState(false);
  const [depError, setDepError] = useState('');
  const closeForm = () => {
    setAdding(false);
    setEditingId(null);
    setDep(emptyDep);
    setDepError('');
  };
  const startEdit = (d) => {
    setAdding(false);
    setEditingId(d.id);
    setDep({ name: d.name || '', relation: d.relation || 'spouse', dateOfBirth: d.dateOfBirth || '', isDependent: d.isDependent !== false });
    setDepError('');
  };
  const submitDependent = async () => {
    const save = editingId ? onUpdateDependent && ((v) => onUpdateDependent(editingId, v)) : onAddDependent;
    if (!dep.name.trim() || !save || depSaving) return;
    setDepSaving(true);
    setDepError('');
    try {
      await save(dep);
    } catch (e) {
      // 서버 문구는 영문 검증 문구일 수 있어 그대로 옮기지 않는다 — 화면 문구로 알린다.
      setDepSaving(false);
      // 앱이 이미 알린 실패(이용 정지 등)는 글을 겹쳐 쓰지 않는다(PW-2907).
      if (!isNotifiedFailure(e)) setDepError(editingId ? L.editFailed : L.addFailed);
      return;
    }
    setDepSaving(false);
    closeForm();
  };

  // 추가와 고치기가 같은 칸을 쓴다 — 이름·관계·생년월일 한 줄 + 부양 여부 스위치 + 실패 안내·취소·저장 (PW-2188).
  const dependentForm = (testId) => (
    <RecordForm testId={testId}>
      <RecordGrid cols={3}>
        <RecordField label={L.dependentName}>
          {/* 기획서 arch-core-data-model §2-B-4 «최대 80자» — 어드민 HR 기록 성명 칸·서버와 같다(PW-3266).
              옛 81자 넘는 이름은 그대로 보이고 지울 수만 있다(브라우저 maxLength 동작). */}
          <TextInput className="admin-emp-input" placeholder={L.dependentName} value={dep.name} maxLength={80}
            onChange={(e) => setDep((p) => ({ ...p, name: e.target.value }))} aria-label={L.dependentName} />
        </RecordField>
        <RecordField label={L.dependentRelation}>
          <Select className="admin-emp-input" value={dep.relation}
            onChange={(e) => setDep((p) => ({ ...p, relation: e.target.value }))} aria-label={L.dependentRelation}>
            {Object.entries(L.relationOptions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </Select>
        </RecordField>
        <RecordField label={L.dependentDob}>
          <DateInput className="admin-emp-input" value={dep.dateOfBirth}
            onChange={(v) => setDep((p) => ({ ...p, dateOfBirth: v }))} aria-label={L.dependentDob}
            startView="year" max={today} today={today} />
        </RecordField>
      </RecordGrid>
      <div className="msc-rec-switch-row">
        <div className="msc-rec-switch-copy">
          <div className="msc-rec-switch-label">
            {L.dependentIsDependent} · <b className={dep.isDependent ? 'is-on' : undefined}>{dep.isDependent ? L.isDependent : L.notDependent}</b>
          </div>
          <div className="msc-rec-switch-sub">{L.dependentSwitchNote}</div>
        </div>
        <Switch
          checked={dep.isDependent}
          onChange={(next) => setDep((p) => ({ ...p, isDependent: next }))}
          label={L.dependentIsDependent}
          data-testid="dependent-is-dependent"
        />
      </div>
      <RecordFormFoot
        error={depError}
        errorTestId={editingId ? 'dependent-edit-error' : 'dependent-add-error'}
        cancelLabel={L.cancel}
        onCancel={closeForm}
        submitLabel={editingId ? L.saveEdit : L.add}
        onSubmit={submitDependent}
        submitDisabled={depSaving}
        submitTestId={editingId ? 'dependent-edit-submit' : 'dependent-add-submit'}
      />
    </RecordForm>
  );

  // 못 불러온 채로 빈 칸을 그리면 한 칸만 고쳐 저장해도 나머지가 빈 값으로 덮인다 —
  // 불러오기에 실패했으면 입력 칸 대신 실패를 말하고 다시 불러올 길만 둔다.
  if (loadError && !family) {
    return (
      <Card testId="family-info-card">
        <div className="admin-section-label">{L.section}</div>
        <div className="msc-empty-state" data-testid="family-load-error">
          <div>{L.loadError}</div>
          {onRetry && (
            <Button variant="secondary" size="sm" className="admin-notif-btn" style={{ marginTop: 10 }}
              onClick={onRetry} data-testid="family-retry">{L.retry}</Button>
          )}
        </div>
      </Card>
    );
  }

  return (
    <>
      <Card testId="family-info-card">
        <div className="admin-section-label">{L.section}</div>
        <p className="msc-tab-intro">{L.intro}</p>
        <Field label={L.maritalStatus}>
          <Select
            className="admin-emp-input"
            value={marital}
            onChange={(e) => setMarital(e.target.value)}
            aria-label={L.maritalStatus}
            data-testid="family-marital"
          >
            <option value=""></option>
            {Object.entries(L.maritalOptions).map(([k, v]) => (
              <option key={k} value={k}>{v}</option>
            ))}
          </Select>
        </Field>
        <div className="msc-grid-3col">
          <Field label={L.emergencyName} fillRequest={fillFor('name')} fillTestId="fill-request-emergencyContact.name">
            <TextInput className="admin-emp-input" value={ec.name || ''} placeholder={L.namePlaceholder}
              onChange={(e) => setEc((p) => ({ ...p, name: e.target.value }))} aria-label={L.emergencyName} />
          </Field>
          <Field label={L.emergencyRelation} fillRequest={fillFor('relation')} fillTestId="fill-request-emergencyContact.relation">
            <TextInput className="admin-emp-input" value={ec.relation || ''} placeholder={L.relationPlaceholder}
              onChange={(e) => setEc((p) => ({ ...p, relation: e.target.value }))} aria-label={L.emergencyRelation} />
          </Field>
          <Field label={L.emergencyPhone} fillRequest={fillFor('phone')} fillTestId="fill-request-emergencyContact.phone">
            <TextInput className="admin-emp-input" value={ec.phone || ''} placeholder={L.phonePlaceholder}
              onChange={(e) => setEc((p) => ({ ...p, phone: e.target.value }))} aria-label={L.emergencyPhone} />
          </Field>
        </div>
      </Card>

      <Card testId="family-dependents-card">
        <div className="msc-vis-header">
          <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>{L.dependents}</div>
          <span className="msc-nav-title">{L.childrenCount(childrenCount)}</span>
        </div>
        <p className="msc-tab-intro">{L.dependentsNote}</p>
        {dependents.length === 0 && !adding ? (
          <div className="msc-rec-empty" data-testid="dependents-empty">{L.dependentsEmpty}</div>
        ) : dependents.length > 0 && (
          <RecordList>
            {dependents.map((d) => {
              // PW-2188 — 고치는 줄은 그 자리에서 칸으로 펼친다. 예전에는 줄을 그대로 두고 목록 아래에
              // 폼을 또 열어 같은 이름이 두 번 보였다.
              const editing = editingId === d.id;
              return (
                <RecordRow
                  key={d.id}
                  testId={`dependent-${d.id}`}
                  editing={editing}
                  name={d.name}
                  chips={[L.relationOptions[d.relation] || d.relation]}
                  tag={editing ? <RecordChip brand>{L.editing}</RecordChip> : null}
                  sub={editing ? null : (d.dateOfBirth || L.dobEmpty)}
                  badge={editing ? null : (
                    <StatusBadge look="text" className={`msc-vis-badge is-${d.isDependent ? 'green' : 'muted'}`}>
                      {d.isDependent ? L.isDependent : L.notDependent}
                    </StatusBadge>
                  )}
                  actions={editing ? null : (
                    <>
                      {onUpdateDependent && (
                        <RecordIconButton label={`${L.edit} ${d.name}`} testId={`dependent-edit-${d.id}`}
                          disabled={depSaving} onClick={() => startEdit(d)}>
                          <PencilGlyph size={16} />
                        </RecordIconButton>
                      )}
                      {onDeleteDependent && (
                        <RecordIconButton danger label={`${L.delete} ${d.name}`} testId={`dependent-del-${d.id}`}
                          onClick={() => onDeleteDependent(d.id)}>
                          <TrashGlyph size={16} />
                        </RecordIconButton>
                      )}
                    </>
                  )}
                >
                  {editing && dependentForm('dependent-edit-form')}
                </RecordRow>
              );
            })}
          </RecordList>
        )}
        {adding ? dependentForm('dependent-add-form') : (
          onAddDependent && !editingId && (
            <RecordAddRow onClick={() => setAdding(true)} testId="dependent-add-btn">{L.addDependent}</RecordAddRow>
          )
        )}
      </Card>

      <button
        type="button"
        className={`msc-save-btn${saveState === 'saved' ? ' is-saved' : saveState === 'error' ? ' is-error' : ''}`}
        disabled={saveState === 'saving'}
        onClick={() => onSave && onSave({ maritalStatus: marital, emergencyContact: ec })}
        data-testid="family-save-btn"
      >
        {saveLabelOf(saveState, L)}
      </button>
    </>
  );
}

/* ═══ 조직 정보 ═══ */
/** 경력 기간 표시 — `2014.03~2019.12`, 퇴사가 비면 `~현재`. 글자로 넣던 시절 값은 그대로 */
function careerPeriod(c, nowLabel) {
  if (!c.from && !c.to) return '';
  return spanText(ymText(c.from), c.to ? ymText(c.to) : nowLabel, { korean: '~' });
}

/** 퇴사 칸 범위 — 입사가 있으면 입사부터 이번 달까지 */
function careerToRange(from, now) {
  const min = isYm(from) ? from : '1950-01';
  return { min, max: now, initial: now };
}

/** 퇴사가 입사보다 빠른가 — 학력의 «종료가 시작보다 빠름»(eduEndError)과 같은 연·월 비교 */
function careerEndBeforeStart({ from, to }) {
  return isYm(from) && isYm(to) && ymNum(to) < ymNum(from);
}

function OrgTab({ org, labels, onAdd, onUpdate, onDelete, onUpload, onDownload, onDeleteDocument, onSearchSchools, onSearchMajors }) {
  const L = labels.org;
  const o = org || {};
  const cur = o.current || {};
  const [adding, setAdding] = useState(null); // 'education' | 'career' | 'certifications'
  const [d, setD] = useState({});
  const [docType, setDocType] = useState('resume');
  // 고치는 중인 자격증 id (pivit-work PW-3497 · 정책서 «목록 항목 편집»). 추가와 같은 다섯 칸을 그 줄 값으로 채워
  // 그 줄 자리에서 펼친다 — 가족 정보 탭 부양가족 고치기(PW-1477·2188)와 같은 꼴.
  const [editingCertId, setEditingCertId] = useState(null);
  // 고치기 전 날짜 — 날짜를 바꿨을 때만 순서를 본다. PW-3365 전에 거꾸로 저장된 줄의 이름만 고치는 저장은 서버도 받는다(updateCertification).
  const [certOrigDates, setCertOrigDates] = useState(null);

  const startAdd = (kind, init) => { setEditingCertId(null); setAdding(kind); setD(init); };
  // 저장이 끝나야 폼을 닫는다(PW-1302). 실패하면 폼을 그대로 두어 입력을 잃지 않는다 —
  // 알림은 호출부가 띄운다. onAdd 가 Promise 를 안 돌려주면 바로 닫는다.
  // 저장 중에는 다시 보내지 않는다 — 빨리 두 번 누르면 같은 줄이 둘 생겼다(PW-2188 리뷰).
  const [recordSaving, setRecordSaving] = useState(false);
  const submitRecord = (kind, payload) => {
    if (recordSaving) return Promise.resolve();
    setRecordSaving(true);
    return Promise.resolve(onAdd ? onAdd(kind, payload) : undefined).then(
      () => { setAdding(null); setD({}); },
      () => {},
    ).finally(() => setRecordSaving(false));
  };
  const submitAdd = () => submitRecord(adding, d);
  const startEditCert = (c) => {
    setAdding(null);
    setEditingCertId(c.id);
    setCertOrigDates({ issuedDate: c.issuedDate || '', expiryDate: c.expiryDate || '' });
    // 빈 칸도 '' 로 둔다 — 저장 때 다섯 칸을 모두 보내 지운 칸이 서버에서도 지워지게(PATCH 는 보낸 칸만 바꾼다)
    setD({ name: c.name || '', issuer: c.issuer || '', credentialNo: c.credentialNo || '', issuedDate: c.issuedDate || '', expiryDate: c.expiryDate || '' });
  };
  const closeCertEdit = () => { setEditingCertId(null); setD({}); };
  // 저장이 끝나야 닫는다 — 실패하면 칸을 그대로 두어 입력을 잃지 않는다(추가와 같다 · 알림은 호출부가 띄운다)
  const submitCertEdit = () => {
    if (recordSaving || !onUpdate || !editingCertId) return Promise.resolve();
    setRecordSaving(true);
    const payload = {
      name: (d.name || '').trim(),
      issuer: d.issuer || '',
      credentialNo: d.credentialNo || '',
      issuedDate: d.issuedDate || '',
      expiryDate: d.expiryDate || '',
    };
    return Promise.resolve(onUpdate('certifications', editingCertId, payload)).then(
      () => closeCertEdit(),
      () => {},
    ).finally(() => setRecordSaving(false));
  };
  // 경력 입사·퇴사는 학력과 같은 연·월 고르기다(PW-2188). 범위는 1950.01 ~ 이번 달.
  const careerNow = nowYm();
  // 서버가 꼭 받는 칸(경력: 회사·입사 / 자격증: 이름)이 비면 「추가」를 막는다 — 보내고 나서 «추가하지 못했습니다»만 뜨지 않게.
  const careerReady = Boolean((d.company || '').trim()) && isYm(d.from) && !careerEndBeforeStart(d);
  // 만료일이 발급일보다 앞이면 «만료일» 칸 아래 안내 + 「추가」를 막는다 — 경력 «퇴사가 입사보다 빠름»과 같은 꼴(pivit-work PW-3365)
  const certDatesChanged = !certOrigDates || (d.issuedDate || '') !== certOrigDates.issuedDate || (d.expiryDate || '') !== certOrigDates.expiryDate;
  const certReversed = (adding === 'certifications' || (editingCertId != null && certDatesChanged)) && certExpiresBeforeIssued(d);
  const certReady = Boolean((d.name || '').trim()) && !certReversed;

  // 자격증 추가와 고치기가 같은 다섯 칸을 쓴다(PW-3497). 고치기는 [저장], 추가는 [추가].
  const certForm = (testId, editing) => (
    <RecordForm testId={testId}>
      <RecordGrid cols={3}>
        <RecordField label={L.fields.certName}>
          <TextInput className="admin-emp-input" placeholder={L.fields.certNamePlaceholder ?? L.fields.certName} value={d.name || ''} onChange={(e) => setD((p) => ({ ...p, name: e.target.value }))} aria-label={L.fields.certName} />
        </RecordField>
        <RecordField label={L.fields.issuer}>
          <TextInput className="admin-emp-input" placeholder={L.fields.issuerPlaceholder ?? L.fields.issuer} value={d.issuer || ''} onChange={(e) => setD((p) => ({ ...p, issuer: e.target.value }))} aria-label={L.fields.issuer} />
        </RecordField>
        <RecordField label={L.fields.credentialNo}>
          <TextInput className="admin-emp-input" placeholder={L.fields.optional ?? L.fields.credentialNo} value={d.credentialNo || ''} onChange={(e) => setD((p) => ({ ...p, credentialNo: e.target.value }))} aria-label={L.fields.credentialNo} />
        </RecordField>
      </RecordGrid>
      <RecordGrid cols={2}>
        <RecordField label={L.fields.issuedDate}>
          <DateInput className="admin-emp-input" value={d.issuedDate || ''} onChange={(v) => setD((p) => ({ ...p, issuedDate: v }))} aria-label={L.fields.issuedDate} />
        </RecordField>
        <RecordField
          label={L.fields.expiryDate}
          note={L.fields.expiryNote}
          error={certReversed ? L.fields.expiryBeforeIssued : null}
          errorTestId={editing ? 'cert-edit-expiry-error' : 'cert-expiry-error'}
        >
          <DateInput className="admin-emp-input" value={d.expiryDate || ''} onChange={(v) => setD((p) => ({ ...p, expiryDate: v }))} aria-label={L.fields.expiryDate} />
        </RecordField>
      </RecordGrid>
      <RecordFormFoot
        cancelLabel={L.cancel}
        onCancel={editing ? closeCertEdit : () => setAdding(null)}
        submitLabel={editing ? L.saveEdit : L.add}
        onSubmit={editing ? submitCertEdit : submitAdd}
        submitDisabled={!certReady || recordSaving}
        submitTestId={editing ? 'cert-edit-submit' : 'cert-add-submit'}
      />
    </RecordForm>
  );

  const currentPairs = [
    { label: L.currentManager, value: cur.manager ? `${cur.manager.name}${cur.manager.title ? ` (${cur.manager.title})` : ''}` : '' },
    { label: L.level, value: cur.level },
    { label: L.jobFamily, value: cur.jobFamily },
    { label: L.jobDuty, value: cur.jobDuty },
    { label: L.dept, value: cur.dept },
    { label: L.joinDate, value: cur.joinDate },
  ];

  return (
    <>
      <Card testId="org-current-card">
        <div className="admin-section-label">{L.current}</div>
        <ReadonlyPairs pairs={currentPairs} />
        <p className="msc-field-note">{L.currentNote}</p>
      </Card>

      <Card testId="org-manager-history-card">
        <div className="admin-section-label">{L.managerHistory}</div>
        {(o.managerHistory || []).length === 0 ? (
          <div className="msc-empty-state">{L.managerHistoryEmpty}</div>
        ) : (
          <div className="msc-list">
            {/* 디자이너 이력 목록(매니저 대시보드 팀원 창 1on1 탭 .manager-modal-oneonone-*) 모양 — 날짜가 위,
                사람이 아래, 줄 사이 선. 점·초록 상자는 개발이 지은 것이라 뺐다(2026-10-27 커트). */}
            {cur.manager && (
              <div className="msc-list-row is-stacked is-current">
                <div className="msc-list-date">{spanText(cur.manager.since, L.now)}</div>
                <div className="msc-list-title">{[cur.manager.name, cur.manager.title].filter(Boolean).join(' · ')}</div>
              </div>
            )}
            {(o.managerHistory || []).map((m, i) => (
              <div key={i} className="msc-list-row is-stacked">
                <div className="msc-list-date">{spanText(m.from, m.to || L.now)}</div>
                <div className="msc-list-title">{[m.name, m.title].filter(Boolean).join(' · ')}</div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card testId="org-appointment-card">
        <div className="admin-section-label">{L.appointmentHistory}</div>
        {(o.appointmentHistory || []).length === 0 ? (
          <div className="msc-empty-state">{L.appointmentEmpty}</div>
        ) : (
          <div className="msc-list">
            {(o.appointmentHistory || []).map((a, i) => (
              <div key={i} className="msc-list-row is-stacked">
                <div className="msc-list-date">{a.date}</div>
                <div className="msc-list-title">{[a.type, a.dept, a.title].filter(Boolean).join(' · ')}</div>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card testId="org-education-card">
        <div className="admin-section-label">{L.education}</div>
        {(o.education || []).length === 0 && adding !== 'education' ? (
          <div className="msc-rec-empty">{L.educationEmpty}</div>
        ) : (o.education || []).length > 0 && (
          <RecordList>
            {(o.education || []).map((e) => (
              <RecordRow
                key={e.id}
                testId={`education-${e.id}`}
                lead={<RecordGlyph><BookOpenGlyph size={18} /></RecordGlyph>}
                name={e.school}
                tag={e.isFinal ? <RecordChip brand>{L.isFinal}</RecordChip> : null}
                sub={[e.major, L.degreeOptions[e.degree] || e.degree, formatEduPeriod(e.from, e.to), L.eduStatusOptions[e.status] || e.status].filter(Boolean).join(' · ')}
                actions={onDelete && (
                  <RecordIconButton danger label={`${L.delete} ${e.school}`} testId={`education-del-${e.id}`} onClick={() => onDelete('education', e.id)}>
                    <TrashGlyph size={16} />
                  </RecordIconButton>
                )}
              />
            ))}
          </RecordList>
        )}
        {adding === 'education' ? (
          <EducationAddForm
            L={L}
            onCancel={() => setAdding(null)}
            onSubmit={(payload) => submitRecord('education', payload)}
            onSearchSchools={onSearchSchools}
            onSearchMajors={onSearchMajors}
          />
        ) : (
          onAdd && <RecordAddRow onClick={() => startAdd('education', { degree: 'bachelor', status: 'graduated' })} testId="education-add-btn">{L.addEducation}</RecordAddRow>
        )}
      </Card>

      <Card testId="org-career-card">
        <div className="admin-section-label">{L.career}</div>
        {(o.career || []).length === 0 && adding !== 'career' ? (
          <div className="msc-rec-empty">{L.careerEmpty}</div>
        ) : (o.career || []).length > 0 && (
          <RecordList>
            {(o.career || []).map((c) => (
              <RecordRow
                key={c.id}
                testId={`career-${c.id}`}
                lead={<RecordGlyph><BriefcaseGlyph size={18} /></RecordGlyph>}
                name={c.company}
                sub={[c.department, c.role, careerPeriod(c, L.now)].filter(Boolean).join(' · ')}
                actions={onDelete && (
                  <RecordIconButton danger label={`${L.delete} ${c.company}`} testId={`career-del-${c.id}`} onClick={() => onDelete('career', c.id)}>
                    <TrashGlyph size={16} />
                  </RecordIconButton>
                )}
              />
            ))}
          </RecordList>
        )}
        {adding === 'career' ? (
          <RecordForm testId="career-add-form">
            <RecordGrid cols={3}>
              <RecordField label={L.fields.company}>
                <TextInput className="admin-emp-input" placeholder={L.fields.companyPlaceholder ?? L.fields.company} value={d.company || ''} onChange={(e) => setD((p) => ({ ...p, company: e.target.value }))} aria-label={L.fields.company} />
              </RecordField>
              <RecordField label={L.fields.department}>
                <TextInput className="admin-emp-input" placeholder={L.fields.departmentPlaceholder ?? L.fields.department} value={d.department || ''} onChange={(e) => setD((p) => ({ ...p, department: e.target.value }))} aria-label={L.fields.department} />
              </RecordField>
              <RecordField label={L.fields.role}>
                <TextInput className="admin-emp-input" placeholder={L.fields.rolePlaceholder ?? L.fields.role} value={d.role || ''} onChange={(e) => setD((p) => ({ ...p, role: e.target.value }))} aria-label={L.fields.role} />
              </RecordField>
            </RecordGrid>
            <RecordGrid cols={2}>
              <RecordField group label={L.fields.careerFrom}>
                <MonthWheelField
                  value={d.from || ''}
                  onChange={(v) => setD((p) => ({ ...p, from: v }))}
                  placeholder={L.fields.ymPlaceholder}
                  ariaLabel={L.fields.careerFrom}
                  range={fromRange(careerNow)}
                  F={L.eduForm}
                  testId="career-from"
                />
              </RecordField>
              <RecordField group label={L.fields.careerTo} note={L.fields.careerToNote}>
                <MonthWheelField
                  value={d.to || ''}
                  onChange={(v) => setD((p) => {
                    // 「비우기」는 퇴사를 빈 글자가 아니라 «없음»으로 둔다 — 빈 글자로 저장되면 매니저·어드민 화면에서 「현재」가 빠진다
                    const { to: _drop, ...rest } = p;
                    return v ? { ...p, to: v } : rest;
                  })}
                  placeholder={L.fields.ymPlaceholder}
                  ariaLabel={L.fields.careerTo}
                  clearLabel={L.fields.clear}
                  range={careerToRange(d.from, careerNow)}
                  error={careerEndBeforeStart(d) ? L.eduForm.errors.endBeforeStart : null}
                  F={L.eduForm}
                  testId="career-to"
                />
              </RecordField>
            </RecordGrid>
            <RecordFormFoot
              cancelLabel={L.cancel}
              onCancel={() => setAdding(null)}
              submitLabel={L.add}
              onSubmit={submitAdd}
              submitDisabled={!careerReady || recordSaving}
              submitTestId="career-add-submit"
            />
          </RecordForm>
        ) : (
          onAdd && <RecordAddRow onClick={() => startAdd('career', {})} testId="career-add-btn">{L.addCareer}</RecordAddRow>
        )}
      </Card>

      <Card testId="org-cert-card">
        <div className="admin-section-label">{L.certifications}</div>
        {(o.certifications || []).length === 0 && adding !== 'certifications' ? (
          <div className="msc-rec-empty" data-testid="cert-empty">{L.certEmpty}</div>
        ) : (o.certifications || []).length > 0 && (
          <RecordList>
            {(o.certifications || []).map((c) => {
              // 고치는 줄은 그 자리에서 칸으로 펼친다 — 부양가족 고치기와 같다(PW-2188)
              const editing = editingCertId === c.id;
              return (
                <RecordRow
                  key={c.id}
                  testId={`cert-${c.id}`}
                  editing={editing}
                  lead={<RecordGlyph><AwardGlyph size={18} /></RecordGlyph>}
                  name={c.name}
                  tag={editing ? <RecordChip brand>{L.editing}</RecordChip> : null}
                  sub={editing ? null : [c.issuer, c.credentialNo && `${L.certNo} ${c.credentialNo}`, c.issuedDate && `${L.issued} ${c.issuedDate}`, c.expiryDate && `${L.expiry} ${c.expiryDate}`].filter(Boolean).join(' · ')}
                  actions={editing ? null : (
                    <>
                      {onUpdate && (
                        <RecordIconButton label={`${L.edit} ${c.name}`} testId={`cert-edit-${c.id}`}
                          disabled={recordSaving} onClick={() => startEditCert(c)}>
                          <PencilGlyph size={16} />
                        </RecordIconButton>
                      )}
                      {onDelete && (
                        <RecordIconButton danger label={`${L.delete} ${c.name}`} testId={`cert-del-${c.id}`} onClick={() => onDelete('certifications', c.id)}>
                          <TrashGlyph size={16} />
                        </RecordIconButton>
                      )}
                    </>
                  )}
                >
                  {editing && certForm('cert-edit-form', true)}
                </RecordRow>
              );
            })}
          </RecordList>
        )}
        {adding === 'certifications' ? certForm('cert-add-form', false) : (
          onAdd && !editingCertId && <RecordAddRow onClick={() => startAdd('certifications', {})} testId="cert-add-btn">{L.addCert}</RecordAddRow>
        )}
      </Card>

      <Card testId="org-documents-card">
        <div className="admin-section-label">{L.documents}</div>
        <p className="msc-tab-intro">{L.documentsNote}</p>
        {(o.documents || []).length > 0 && (
          <RecordList>
            {(o.documents || []).map((doc) => (
              <RecordRow
                key={doc.id}
                testId={`document-${doc.id}`}
                lead={<RecordGlyph><PaperclipGlyph size={18} /></RecordGlyph>}
                name={doc.fileName}
                chips={[L.docTypeOptions[doc.docType] || doc.docType]}
                sub={doc.uploadedAt}
                badge={doc.fromCompany ? (
                  <StatusBadge className="msc-vis-badge is-muted" data-testid={`document-company-${doc.id}`}>{L.documentFromCompany}</StatusBadge>
                ) : null}
                actions={(onDownload || onDeleteDocument) && (
                  <>
                    {onDownload && (
                      <RecordIconButton label={`${L.download} ${doc.fileName}`} testId={`document-download-${doc.id}`} onClick={() => onDownload(doc.id)}>
                        <DownloadGlyph size={16} />
                      </RecordIconButton>
                    )}
                    {onDeleteDocument && !doc.fromCompany && (
                      <RecordIconButton danger label={`${L.delete} ${doc.fileName}`} testId={`document-del-${doc.id}`} onClick={() => onDeleteDocument(doc.id)}>
                        <TrashGlyph size={16} />
                      </RecordIconButton>
                    )}
                  </>
                )}
              />
            ))}
          </RecordList>
        )}
        <div className="msc-rec-upload">
          <RecordField label={L.docType}>
            <Select className="admin-emp-input" value={docType} onChange={(e) => setDocType(e.target.value)} aria-label={L.docType} data-testid="document-type-select">
              {Object.entries(L.docTypeOptions).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </Select>
          </RecordField>
          {/* 파일 고르기 창을 여는 것은 숨긴 input — 버튼 모양은 그 이름표다 */}
          <label className="dp-btn dp-btn--ghost dp-btn--sm msc-rec-add">
            <PaperclipGlyph size={16} />
            {L.attach}
            <input type="file" accept=".pdf,image/*" style={{ display: 'none' }} data-testid="document-file-input"
              onChange={(e) => { if (e.target.files[0] && onUpload) onUpload(docType, e.target.files[0]); e.target.value = ''; }} />
          </label>
        </div>
      </Card>
    </>
  );
}

/* ═══ 성과 정보 (읽기 전용) ═══ */
function PerformanceTab({ performance, loading, error, labels }) {
  const L = labels.performance;
  const history = (performance && performance.evalHistory) || [];
  return (
    <>
      <Banner testId="performance-banner">{L.banner}</Banner>
      <Card testId="performance-card">
        <div className="admin-section-label">{L.section}</div>
        {loading ? (
          <SkeletonList data-testid="performance-loading" />
        ) : error ? (
          <div className="msc-empty-state" data-testid="performance-error">{L.loadError}</div>
        ) : history.length === 0 ? (
          <div className="msc-empty-state" data-testid="performance-empty">{L.empty}</div>
        ) : (
          <div className="msc-list">
            {history.map((e, i) => (
              <div key={i} className="msc-list-row msc-eval-row" data-testid={`eval-${i}`}>
                <GradeBadge grade={e.grade} level={e.gradeLevel} />
                <div>
                  <div className="msc-notif-label">{e.period}</div>
                  <div className="msc-notif-sub">{[e.evaluator ? `${L.evaluator}: ${e.evaluator}` : '', e.date || ''].filter(Boolean).join(' · ')}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </>
  );
}

/* ═══ 보상 정보 (마스킹) ═══ */
function CompensationTab({ compensation, isAdmin, labels }) {
  const L = labels.compensation;
  const [revealCurrent, setRevealCurrent] = useState(false);
  const [revealHistory, setRevealHistory] = useState(false);
  const comp = compensation || {};
  const showCurrent = isAdmin || revealCurrent;
  const showHistory = isAdmin || revealHistory;
  const hasAny = comp.current || (comp.history && comp.history.length > 0);
  return (
    <>
      <div className="admin-notif-banner" data-testid="compensation-banner">
        <span className="admin-notif-banner-icon" aria-hidden="true"><LockIcon size={16} /></span>
        <p className="admin-notif-banner-text">{L.banner}</p>
      </div>
      {comp.error ? (
        /* 못 읽었을 때 — «등록된 보상 정보가 없습니다»로 읽히지 않게 따로 알린다(복리후생 카드와 같은 모양 · pivit-work PW-2624). */
        <Card testId="compensation-error-card">
          <div className="msc-empty-state" data-testid="compensation-error">{L.loadError || '보상 정보를 불러오지 못했습니다.'}</div>
        </Card>
      ) : !hasAny ? (
        <Card testId="compensation-empty-card">
          <div className="msc-empty-state" data-testid="compensation-empty">{L.empty}</div>
        </Card>
      ) : (
        <>
          {comp.current && (
            <Card testId="compensation-current-card">
              <div className="msc-vis-header">
                <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>{L.current}</div>
                {!isAdmin && (
                  <Button variant={revealCurrent ? 'primary' : 'secondary'} size="sm" className="admin-notif-btn"
                    onClick={() => setRevealCurrent((v) => !v)} data-testid="compensation-current-reveal">
                    {revealCurrent ? L.hide : L.reveal}
                  </Button>
                )}
              </div>
              <div className="msc-comp-grid">
                <div>
                  <div className="msc-pair-label">{L.salaryTotal}</div>
                  <MaskedAmount amount={comp.current.amount} currency={comp.current.currency} revealed={showCurrent} won={L.won} testId="compensation-current-amount" />
                </div>
                <div>
                  <div className="msc-pair-label">{L.effectiveDate}</div>
                  <div className="msc-pair-value">{comp.current.effectiveDate || ''}</div>
                </div>
                {/* «통화» 칸은 없앴다 — 보상은 원화 하나라 금액의 «원»으로 충분하다(pivit-work PW-2624 · 커트 11-10). */}
              </div>
            </Card>
          )}
          {comp.history && comp.history.length > 0 && (
            <Card testId="compensation-history-card">
              <div className="msc-vis-header">
                <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>{L.history}</div>
                {!isAdmin && (
                  <Button variant={revealHistory ? 'primary' : 'secondary'} size="sm" className="admin-notif-btn"
                    onClick={() => setRevealHistory((v) => !v)} data-testid="compensation-history-reveal">
                    {revealHistory ? L.hide : L.reveal}
                  </Button>
                )}
              </div>
              <div className="msc-list">
                {comp.history.map((h, i) => (
                  <div key={i} className="msc-list-row" data-testid={`comp-history-${i}`}>
                    <span className="msc-mono" style={{ minWidth: 88 }}>{h.effectiveDate}</span>
                    <MaskedAmount amount={h.amount} currency={h.currency} revealed={showHistory} won={L.won} />
                    {h.reason && <StatusBadge className="msc-reason-chip">{h.reason}</StatusBadge>}
                  </div>
                ))}
              </div>
              <p className="msc-field-note" style={{ marginTop: 10 }}>{L.ssot}</p>
            </Card>
          )}
        </>
      )}
    </>
  );
}

/**
 * 변경 이력 탭 — 비발령성 개인정보의 변경 기록 (PW-460 §2-D).
 *
 * `pivit-specs` `K. 내-설정/my-settings-view.jsx` 의 `HistoryTab` 시안을 이 캔버스의
 * 기존 부품으로 옮긴 것이다. **새 시각 언어를 만들지 않는다** — 배너는
 * `admin-notif-banner`, 필터는 `admin-notif-btn`, 행은 `msc-list-row`(발령 이력 행과
 * 같은 부품), 배지는 `msc-hist-badge` 다.
 *
 * ⛔ **읽기 전용이다.** 값을 되돌리거나 행을 지우는 UI 를 두지 않는다. 지울 수 있으면
 * 감사 추적이 아니다. 되돌리려면 원래 탭에서 다시 고치고, 그 되돌림도 한 줄 더 쌓인다.
 *
 * 값 자리의 세 상태를 회색으로 뭉개지 않는다 — 셋이 같아 보이면 보는 사람이 다음에
 * 무엇을 할 수 있는지 판단할 수 없다.
 *   normal   지금 보인다
 *   withheld 애초에 값을 안 적었다 (「변경됨」)
 *   purged   익명화로 파기됐다 (「파기됨」) — 되돌릴 값 자체가 없다
 */
function HistoryTab({
  history,
  loading,
  error,
  labels,
  field,
  period,
  onFieldChange,
  onPeriodChange,
  onRetry,
  onLoadMore,
  more,
}) {
  const L = labels.history;
  const items = (history && history.items) || [];
  const fields = (history && history.fields) || [];
  const hasMore = Boolean(history && history.nextCursor);
  const isFiltered = field !== 'all' || period !== 'all';


  return (
    <>
      <div className="admin-notif-banner" data-testid="history-banner">
        <span className="admin-notif-banner-icon" aria-hidden="true"><HistoryIcon size={16} /></span>
        <p className="admin-notif-banner-text">
          {L.banner}
          <br />
          {/* 「없는 것」을 누락으로 읽지 않도록 범위를 먼저 밝힌다. */}
          {L.bannerScope}
        </p>
      </div>

      <Card testId="history-card">
        {/* 거르기는 한 줄 — 항목은 하나만 고르니 목록으로 접고, 기간은 모양이 다른 토글로 둬서
            별개의 거르기로 읽히게 한다 (PW-1430). 좁으면 둘째 줄로 내려간다. */}
        <div className="msc-hist-filters" data-testid="history-filters">
          <label className="msc-hist-field">
            <span className="msc-hist-field-label">{L.fieldLabel}</span>
            <Select className="admin-emp-input" value={field}
              onChange={(e) => onFieldChange && onFieldChange(e.target.value)}
              aria-label={L.fieldLabel} data-testid="history-field-select">
              <option value="all" data-testid="history-field-all">{L.allFields}</option>
              {/* 받은 목록 그대로 세운다 — 내 설정은 원 편집 자리 묶음(정책서 §2)을 넘긴다. */}
              {fields.map((f) => (
                <option key={f.key} value={f.key} data-testid={`history-field-${f.key}`}>{f.label}</option>
              ))}
            </Select>
          </label>
          <SegmentedControl
            items={['all', '3m', '1y'].map((p) => ({ value: p, label: L.periods[p], testId: `history-period-${p}` }))}
            value={period}
            onChange={(p) => onPeriodChange && onPeriodChange(p)}
            ariaLabel={L.periodLabel}
          />
        </div>

        {loading ? (
          <SkeletonList data-testid="history-loading" />
        ) : error ? (
          <div className="msc-empty-state" data-testid="history-error">
            <div>{L.loadError}</div>
            <Button variant="secondary" size="sm" className="admin-notif-btn" style={{ marginTop: 10 }}
              onClick={onRetry} data-testid="history-retry">{L.retry}</Button>
          </div>
        ) : items.length === 0 ? (
          <div className="msc-empty-state" data-testid="history-empty">
            {/* 0건과 «필터 결과» 0건은 문구를 가른다 — 같으면 이력이 아예 없는 것으로 읽힌다. */}
            <div>{isFiltered ? L.emptyFiltered : L.empty}</div>
            {isFiltered && (
              <Button variant="secondary" size="sm" className="admin-notif-btn" style={{ marginTop: 10 }}
                onClick={() => { onFieldChange && onFieldChange('all'); onPeriodChange && onPeriodChange('all'); }}
                data-testid="history-clear-filter">{L.clearFilter}</Button>
            )}
          </div>
        ) : (
          <div className="msc-list">
            {items.map((h) => (
              <div key={h.id} className="msc-list-row" data-testid={`history-row-${h.id}`}>
                <span className="msc-mono msc-hist-date">{h.changedAt}</span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="msc-hist-head">
                    <span className="msc-notif-label" style={{ display: 'inline' }}>
                      {h.itemLabel ? `${h.label} · ${h.itemLabel}` : h.label}
                    </span>
                    <StatusBadge look={h.actor && h.actor.isSelf ? 'text' : 'badge'} className={`msc-hist-badge ${h.actor && h.actor.isSelf ? '' : 'is-hr'}`}
                      data-testid={`history-actor-${h.id}`}>
                      {h.actor && h.actor.isSelf ? L.byMe : L.byHr}
                    </StatusBadge>
                    {h.changeKind === 'add' && <StatusBadge className="msc-hist-badge">{L.added}</StatusBadge>}
                    {h.changeKind === 'remove' && <StatusBadge className="msc-hist-badge">{L.removed}</StatusBadge>}
                    {/* 이 화면에서 고칠 자리가 없는 필드(급여 계좌·병역·사번 등) — 정책서 §2 */}
                    {h.adminManaged && (
                      <StatusBadge className="msc-hist-badge" data-testid={`history-admin-managed-${h.id}`}>
                        {L.adminManaged}
                      </StatusBadge>
                    )}
                  </div>
                  <div className="msc-notif-sub msc-hist-values" data-testid={`history-values-${h.id}`}>
                    {h.state === 'purged' ? L.purged
                      : h.state === 'withheld' ? L.withheld
                        // 다건 줄 삭제는 `값 → (삭제됨)` — my-settings §4-F.3-A (pivit-work PW-3110). 라벨이 없는 옛 앱은 «—»
                        : `${h.before || L.none} → ${h.after || (h.changeKind === 'update' ? L.emptyValue
                          : h.changeKind === 'remove' ? (L.deletedValue || L.none) : L.none)}`}
                  </div>
                </div>
                {/* 사유는 본인 편집에서 선택 입력이라 비어 있을 수 있다 — 그때는 자리를 그리지 않는다.
                    남(HR)이 바꾼 행의 빈 사유는 옛 이관 데이터뿐이고, 정책서 §7 이 「—」로 보이게 정했다
                    (사유가 없는 것과 행이 없는 것은 다르다). */}
                {h.reason ? <span className="msc-hist-reason">{h.reason}</span>
                  : h.actor && !h.actor.isSelf
                    ? <span className="msc-hist-reason" data-testid={`history-no-reason-${h.id}`}>{L.noReason}</span>
                    : null}
              </div>
            ))}
          </div>
        )}

        {/* 목록 끝 [더 보기]는 다른 목록과 같은 LoadMoreButton (pivit-work PW-2946).
            불러오는 중·실패 뒤 «다시 시도» 문구는 호스트가 more 로 넘긴다 — 안 넘기면 «더 보기»만. */}
        {!loading && !error && (more || hasMore) && (
          <LoadMoreButton
            label={more ? more.label : L.more}
            loadingLabel={more && more.loadingLabel}
            loading={!!(more && more.loading)}
            onClick={onLoadMore}
            className="msc-hist-more"
            testId="history-more"
          />
        )}

        <div className="msc-hist-note">{L.readOnly}</div>
      </Card>
    </>
  );
}

/* ══════════════════════════════════════════════════════ */

export default function MySettingsCanvas({
  /** «내 프로필» 탭 첫 카드의 이름 줄 오른쪽 «?» 튜토리얼 도움말 버튼 (pivit-work PW-2567) — 이 탭에는 페이지 제목이 없다. 안 주면 지금과 같다. */
  profileHelp,
  activeTab = 'my_profile',
  onTabChange,
  tabs = [
    { id: 'my_profile', group: 'profile' },
    { id: 'profile_basic', group: 'profile' },
    { id: 'profile_family', group: 'profile' },
    { id: 'profile_org', group: 'profile' },
    { id: 'profile_perf', group: 'profile' },
    { id: 'profile_comp', group: 'profile' },
    { id: 'visibility', group: 'settings' },
    { id: 'preference', group: 'settings' },
    { id: 'display', group: 'settings' },
    { id: 'notifications', group: 'settings' },
    { id: 'integrations', group: 'settings' },
    { id: 'security', group: 'settings' },
  ],
  me = {},
  isAdmin = false,
  /* 내 프로필 (표출·읽기 전용) */
  myProfile = null,
  onEditProfile,
  /* 가족 정보 */
  family = null,
  familySaveState = 'idle',
  familyLoadError = false,
  onFamilyRetry,
  onSaveFamily,
  onAddDependent,
  /** (id, { name, relation, dateOfBirth, isDependent }) => Promise — 실패하면 폼을 열어 둔다 (PW-1477) */
  onUpdateDependent,
  onDeleteDependent,
  /* 조직 정보 */
  org = null,
  onAddOrgRecord,
  onUpdateOrgRecord,
  onDeleteOrgRecord,
  /** 학력 추가 폼의 사전 검색 (PW-1302) — (q: string) => Promise<[{ id, name, kind, region }]> */
  onSearchSchools,
  /** (q: string) => Promise<[{ id, name, field }]> */
  onSearchMajors,
  onUploadDocument,
  onDownloadDocument,
  onDeleteDocument,
  /* 성과 정보 */
  performance = null,
  performanceLoading = false,
  performanceError = false,
  /* 기본 정보 탭 읽기 전용 블록 (PW-1477) — { pairs } / { pairs, trainings, loading, error } */
  employment = null,
  /* 내가 쓰는 회사 자산 (pivit-work PW-2600) — { status: 'loading'|'error'|'ready', items: [{ id, assetNo, kindName, name, issuedOn }],
     onRetry, retrying }. 미주입이면 카드가 없다 */
  myAssets = null,
  /* 기본 정보 «근태·휴가» 카드 (pivit-work PW-3747 · TC-SET-173) — `{ attendance?: { status, total, overtime, estimatedBadge } | null,
     leave?: { status, used, remaining, available } | null, onOpenAttendance?, onOpenLeave? }`. 켜진 쪽만 넘긴다 · null 이면 카드가 없다. */
  workLeave = null,
  benefits = null,
  /* 변경 이력 (PW-460) */
  history = null,
  historyLoading = false,
  historyError = false,
  historyField = 'all',
  historyPeriod = 'all',
  onHistoryFieldChange,
  onHistoryPeriodChange,
  onHistoryRetry,
  onHistoryLoadMore,
  historyMore,
  /* 보상 정보 */
  compensation = null,
  /* 프로필 */
  profile = {},
  /**
   * 본인이 고칠 수 없는 프로필 필드 id 목록 — 어드민(인사)이 관리하는 값.
   * 예: ['name', 'displayName', 'title', 'phone', 'gender', 'nationality', 'location'].
   * 비우면 전부 편집 가능(기존 동작).
   */
  readOnlyProfileFields = [],
  /**
   * 본인이 채워야 하는데 아직 비어 있으면 「채워 주세요」 딱지를 붙일 칸 (PW-903).
   * 기본 정보 칸은 draft 키 그대로(`'phone'`, `'dateOfBirth'`, `'addressDetail'` …),
   * 가족 정보의 비상연락처는 `'emergencyContact.name'`·`'.phone'`·`'.relation'`.
   * 딱지는 **저장된 값**(`profile`·`family`)이 비었을 때만 붙고, 본인이 못 고치는 칸
   * (`readOnlyProfileFields`)에는 붙지 않는다 — 고칠 수 없는 칸에 재촉하지 않는다.
   * 비우면 아무 칸에도 붙지 않는다(기존 동작).
   */
  fillRequestFields = [],
  timezoneOptions = [],
  /**
   * 언어 칸 선택지 `{ value, label, disabled? }[]` — 값은 `profile.locale`.
   * `disabled` 인 선택지는 목록에 보이되 고를 수 없다(아직 열지 않은 언어).
   * 비우면 칸을 그리지 않는다(예전 동작).
   */
  languageOptions = [],
  /**
   * 언어 칸을 [변경사항 저장] 과 따로 «고르자마자» 저장할 때 (pivit-work PW-3927 · screen-i18n-my-language.policy §3).
   * 주면 칸 값은 draft 가 아니라 `languageValue` 이고, 고르면 `onLanguageChange(value)` 를 부른다 — 다른 칸의 draft 는 그대로다.
   * `languageSaving` 이면 칸을 막고 칸 아래에 `labels.profile.languageSaving`(«저장 중…»),
   * 아니고 `languageNoteShown` 이면 `labels.profile.languageNote` 한 줄. 안 주면 예전처럼 draft 의 `locale`.
   * `languageLoading` 이면 고르기 칸 자리에 같은 높이의 자리 막대만 — 열린 언어인지 모르는 동안 «준비 중»으로 보이지 않게(§4).
   * `timezoneLoading` 은 옆 타임존 칸의 같은 막대 — 저장된 시간대를 모르는 동안(못 받았을 때 포함) 기본값을 그 사람 값처럼 보이지 않게.
   */
  languageValue,
  onLanguageChange,
  languageSaving = false,
  languageNoteShown = false,
  languageLoading = false,
  timezoneLoading = false,
  /**
   * 근무 시간 두 칸 (pivit-work PW-4347) — `'own'` 본인 값(profile 의 workStart · workEnd) · `'company'` 본인 값이 없어
   * `companyWorkHours`({ start, end })를 보인다 · `'loading'` 자리 막대 · `'failed'` 두 칸을 비우고 못 누르게.
   * 본인이 시각을 고르면 draft 에 시작과 종료가 함께 담긴다. 고르기 전에는 draft 의 두 값이 빈 글자다.
   * `workHoursReadOnly` 는 값만 보이는 계정(출퇴근 전용)용.
   */
  workHoursState = 'own',
  companyWorkHours = null,
  workHoursReadOnly = false,
  /** 전화번호 모양 검사 `(글자) => boolean` — 본인이 고친 번호가 틀리면 저장하지 않고 칸 아래에 이유를 띄운다. */
  isPhoneValid,
  photos = [],
  activePhotoId = null,
  maxPhotos = 5,
  minPhotos = 0,
  photoBusy = false,
  /**
   * PW-980 — 올려 둔 사진 목록을 못 불러왔다. 안 넘기면 실패가 빈 갤러리로 보여서
   * 사진이 지워진 것처럼 읽힌다. 켜면 썸네일 자리에 실패와 '다시 시도'를 그린다.
   */
  photosError = false,
  onReloadPhotos,
  onSelectPhoto,
  onAddPhoto,
  onDeletePhoto,
  profileSaveState = 'idle',
  onSaveProfile,
  /**
   * 주민등록번호 (W62 · my-settings §4.2). `nationalIdPresent` 는 저장돼 있나(값은 오지 않는다),
   * `onRevealNationalId()` 는 [보기] — `Promise<{ nationalId: string | null }>`. 저장할 새 번호는
   * draft 의 `nationalId` 로 [변경사항 저장]에 실린다(비어 있으면 앱이 보내지 않는다).
   */
  nationalIdPresent = false,
  onRevealNationalId,
  /**
   * 회사가 주민등록번호 받기를 켰나 (PW-1923 · admin-spec §3.9-F-3). `false` 면 주민등록번호 칸을
   * 아예 그리지 않는다 — 비활성으로도 두지 않는다(보이면 근거 없는 수집이 생긴다).
   */
  nationalIdEnabled = true,
  /* 공개 범위 */
  visibilityGroups = [],
  visibilityError = null,
  onToggleVisibility,
  /**
   * 선호 설정 (pivit-work PW-1366) — 계약은 `PreferenceTab.jsx` 머리 주석.
   * `preference` 가 null 이면 불러오는 중(`preferenceLoading`)이거나 실패(`preferenceLoadError`)다.
   */
  preference = null,
  preferenceLoading = false,
  preferenceLoadError = false,
  onPreferenceRetry,
  preferenceSaveState = 'idle',
  preferenceConsentError = null,
  /** 선호 동의 카드 바로 아래에 둘 카드 — 1on1 녹음 동의(pivit-work PW-4300). */
  preferenceAfterConsent = null,
  onSavePreference,
  onWithdrawPreference,
  preferenceWithdrawing = false,
  /* 화면 (화면 모드) — onThemeModeChange 를 넘길 때만 «화면» 탭이 보인다 */
  themeMode = 'light',
  onThemeModeChange,
  /* 알림 */
  notifGroups = [],
  onToggleNotif,
  /**
   * 알림 묶음 카드들 아래에 붙는 앱 카드 (pivit-work PW-2496 «광고성 정보 수신» — 내 설정 spec §6.3 «채널 카드 다음 · 탭 맨 아래»).
   * 동의를 읽고 쓰는 일은 앱이 하므로 카드째 받는다. 없으면 아무것도 그리지 않는다.
   */
  notifFooter,
  // 개인 연동 탭 맨 끝에 호스트가 끼우는 카드(pivit-work PW-3498 «AI 가 쓴 글 반영 방식»). notifFooter 와 같은 자리 꼴.
  integrationsFooter,
  // 기본 정보 카드 «위치» 아래에 호스트가 끼우는 «진행 중 프로젝트» 칸(pivit-work PW-1074 · 내 설정 spec §4.2-A).
  // 줄 노출·직접 추가는 누르는 즉시 앱이 저장하므로 칸째 받는다 — 「변경사항 저장」과 무관.
  profileProjects,
  /* 개인 연동 */
  integrations = [],
  integrationsLoading = false,
  integrationsError = false,
  onConnectIntegration,
  onDisconnectIntegration,
  /**
   * 내 계정 연결 카드(`accountLink: true` · pivit-work PW-1153). 「내 계정 연결」은 `onLinkAccount(intg.id)`,
   * 연결된 계정 줄의 「연결 해제」는 `onUnlinkAccount(intg.id, account.id)`.
   * 카드 모양: `linkedAccounts: [{ id, label, sub?, auto?, busy? }]` · `unavailableReason`(있으면 버튼을 잠그고 그 문장을 보인다).
   */
  onLinkAccount,
  onUnlinkAccount,
  onSyncIntegration,
  onToggleIntegrationSetting,
  /**
   * 「회사가 연결한 앱」 — 개인 연동 탭 맨 위에 회사가 연결한 협업툴을 **보기만** 하는 칸
   * (pivit-work PW-927 · 커트 결정 PW-1071 2026-09-25). 버튼을 두지 않는다 — 연결·설정은
   * 어드민 화면에서만 한다. 행: `{ id, name, logo?, statusLabel, statusTone?, metaLines? }`
   * (`statusTone`: 'success' 초록 · 그 밖 회색 — 개인 연동 카드의 「연결됨」·「준비 중」 딱지와
   * 같은 모양. 오류는 딱지 색이 아니라 `metaLines` 안내 문장으로 알린다). **안 주면(undefined) 칸을 그리지 않는다.**
   */
  companyIntegrations,
  companyIntegrationsLoading = false,
  companyIntegrationsError = false,
  /* 보안 */
  /**
   * 로그인 방법 — 한 계정이 비밀번호와 Google 을 함께 가질 수 있다.
   * `null` 이면 아직 불러오는 중이라 카드 자체를 그리지 않는다.
   */
  loginMethods = null,
  loginMethodsState = { busy: false, error: null, notice: null },
  onConnectGoogleLogin,
  onDisconnectGoogleLogin,
  passwordState = { saving: false, saved: false, error: null },
  onChangePassword,
  /**
   * 새 비밀번호 판정 — `(pw) => 안 맞는 이유 문구 | null`. 비밀번호 정책은 앱·서버가 정하고
   * 이 화면은 결과만 쓴다 (pivit-work PW-1065). 주면 이유를 새 비밀번호 칸 아래에 띄우고
   * 통과할 때만 [저장]을 켠다. 생략하면 종전대로 8자 이상만 본다.
   */
  validateNewPassword,
  /**
   * 비밀번호가 **없는** 계정(Google 전용)의 「비밀번호 설정」을 메일 링크로 한다 (pivit-work 보안 점검
   * 2026-09-23 M3). 주면 새 비밀번호 칸 대신 계정 메일로 설정 링크를 보내는 버튼 하나를 그린다 —
   * 로그인된 화면에서 곧바로 비밀번호를 만들지 못하게. 안 주면 예전처럼 칸을 그린다.
   */
  onRequestPasswordSetupLink,
  passwordSetupLinkState = { sending: false, sent: false, error: null },
  sessions = [],
  onEndSession,
  // 기기 위치 자료의 출처 링크 `{ label, href }` — 자료의 사용 조건이 「결과를 보여 주는 페이지에
  // 링크」다(pivit-work PW-680, DB-IP 무료판). 안 주면 그리지 않는다.
  sessionsLocationCredit,
  // 「모든 세션 종료」 — 지금 기기만 남기고 다른 기기를 전부 끊는다(pivit-work PW-681 · 기획 PW-739).
  // 확인 창 없이 바로 실행한다. 안 주면 버튼을 그리지 않는다.
  onEndAllSessions,
  endAllSessionsBusy = false,
  onLogout,
  logoutError = null,
  /**
   * 보안 탭 «2단계 인증» 카드 몸통(pivit-work PW-682 · my-settings-spec §8.2 ③ — 비밀번호 변경 카드 다음).
   * 앱이 등록 단계·재인증 창을 그린다 — 이 캔버스는 자리와 카드 틀만 준다. 안 주면 카드를 그리지 않는다.
   */
  securityTwoFactorSlot = null,
  /** (dirty: boolean) => void — 기본 정보 탭에 저장하지 않은 고친 값이 생기거나 없어질 때. */
  onProfileDirtyChange,
  labels: providedLabels,
  baseUrl = '/',
  /**
   * 「오늘」 `YYYY-MM-DD` — 보는 사람의 내 설정 타임존으로 앱이 센다(PW-781). 생년월일 달력의
   * 상한이자 연도 보기의 시작 쪽이다(PW-1301). 안 주면 브라우저 시간대의 오늘.
   */
  today,
}) {
  const labels = merge(DEFAULT_LABELS, providedLabels);
  const todayIso = today || todayIsoInZone();

  /* ── 프로필 draft — profile prop 이 바뀌면 렌더 중 재시드 ── */
  const [draft, setDraft] = useState(profile);
  const [seededFrom, setSeededFrom] = useState(profile);
  /* 없는 시각을 넣은 근무 시간 칸 (PW-1244) — 칸 아래 이유를 띄우고 저장을 막는다. */
  const [invalidTimes, setInvalidTimes] = useState({});
  const [phoneError, setPhoneError] = useState(false);
  const phoneRef = useRef(null);
  const [timezoneWasLoading, setTimezoneWasLoading] = useState(timezoneLoading);
  if (timezoneWasLoading !== timezoneLoading) setTimezoneWasLoading(timezoneLoading);
  if (profile !== seededFrom) {
    /* 막대로 기다리던 시간대만 온 것이면 다른 칸에 적던 값은 두고 시간대만 채운다. */
    const onlyTimezoneArrived =
      timezoneWasLoading && !!profile && !!seededFrom &&
      Object.keys(profile).every(
        (k) => k === 'timezone' || JSON.stringify(profile[k]) === JSON.stringify(seededFrom[k]),
      );
    setSeededFrom(profile);
    setDraft(onlyTimezoneArrived ? (prev) => ({ ...prev, timezone: profile.timezone }) : profile);
    if (!onlyTimezoneArrived) setPhoneError(false);
  }
  const setField = (key) => (value) => setDraft((prev) => ({ ...prev, [key]: value }));
  /* 저장하지 않은 고친 값이 있는지 앱에 알린다 — 앱이 다른 화면으로 가기 전에 묻는다. */
  const profileDirty = draft !== profile && Object.keys(draft).some((k) => (draft[k] ?? '') !== (profile?.[k] ?? ''));
  useEffect(() => {
    onProfileDirtyChange?.(profileDirty);
  }, [onProfileDirtyChange, profileDirty]);
  /* 주민등록번호 [보기] — 본인 화면에서도 기본은 가린다(어깨너머 노출 차단 · my-settings §4.2).
     받은 값은 이 화면이 떠 있는 동안만 보인다. 저장이 끝나 «들어 있나»가 바뀌면 다시 가린다. */
  const [nationalIdShown, setNationalIdShown] = useState(null);
  const [nationalIdRevealState, setNationalIdRevealState] = useState('idle');
  const [nationalIdSeen, setNationalIdSeen] = useState(profile);
  if (profile !== nationalIdSeen) {
    setNationalIdSeen(profile);
    setNationalIdShown(null);
    setNationalIdRevealState('idle');
  }
  /* 새 번호는 서버와 같은 모양만 받는다(앞 6자리-뒤 7자리, 붙여 써도 된다). 틀리면 칸 아래에
     이유를 띄우고 저장을 막는다 — 서버 거절은 «저장 실패» 한 줄이라 무엇이 틀렸는지 모른다. */
  const nationalIdTyped = String(draft.nationalId ?? '').replace(/\s+/g, '');
  const nationalIdInvalid = nationalIdTyped !== '' && !/^\d{6}-?\d{7}$/.test(nationalIdTyped);
  const revealNationalId = () => {
    if (!onRevealNationalId) return;
    setNationalIdRevealState('loading');
    Promise.resolve(onRevealNationalId())
      .then((r) => {
        setNationalIdShown(r?.nationalId ?? null);
        setNationalIdRevealState('idle');
      })
      .catch(() => setNationalIdRevealState('error'));
  };
  const setTimeValidity = (key) => (valid) =>
    setInvalidTimes((prev) => (prev[key] === !valid ? prev : { ...prev, [key]: !valid }));
  const hasInvalidTime = Object.values(invalidTimes).some(Boolean);
  const hoursPicked = !!(draft.workStart && draft.workEnd);
  const hoursBlocked = !hoursPicked && workHoursState === 'failed';
  const hoursLoading = !hoursPicked && workHoursState === 'loading';
  const hoursLocked = hoursBlocked || workHoursReadOnly;
  const shownHours = {
    workStart: draft.workStart || (workHoursState === 'company' && companyWorkHours?.start) || '',
    workEnd: draft.workEnd || (workHoursState === 'company' && companyWorkHours?.end) || '',
  };
  const pickHours = (key) => (value) => setDraft((prev) => ({ ...prev, ...shownHours, [key]: value }));
  const hoursNote = hoursPicked
    ? null
    : workHoursState === 'failed'
      ? labels.profile.workHoursLoadFailed
      : workHoursState === 'company'
        ? workHoursReadOnly
          ? labels.profile.workHoursCompanyReadOnly
          : labels.profile.workHoursCompany
        : null;
  const saveProfile = () => {
    // 없는 시각·틀린 주민번호가 칸에 남아 있으면 보내지 않는다 — 이유는 이미 그 칸 아래에 떠 있다.
    if (hasInvalidTime || nationalIdInvalid) return;
    const phone = (draft.phone || '').trim();
    if (phone && phone !== (profile.phone || '').trim() && isPhoneValid && !isPhoneValid(phone)) {
      setPhoneError(true);
      phoneRef.current?.focus();
      return;
    }
    onSaveProfile?.(draft);
  };

  const timezoneField = timezoneLoading ? (
    <Field label={labels.profile.timezone}>
      <SkeletonList count={1} height={42} aria-label={labels.profile.timezone} data-testid="profile-timezone-loading" />
    </Field>
  ) : (
    <Field label={labels.profile.timezone}>
      <Select
        className="admin-emp-input"
        value={draft.timezone || ''}
        onChange={(e) => setField('timezone')(e.target.value)}
        aria-label={labels.profile.timezone}
        data-testid="profile-timezone-select"
      >
        {timezoneOptions.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </Select>
    </Field>
  );
  const languageInstant = typeof onLanguageChange === 'function';
  const languageNote = languageInstant
    ? languageSaving
      ? labels.profile.languageSaving
      : languageNoteShown
        ? labels.profile.languageNote
        : null
    : null;
  const languageField = languageLoading ? (
    <Field label={labels.profile.language}>
      <SkeletonList count={1} height={42} aria-label={labels.profile.language} data-testid="profile-language-loading" />
    </Field>
  ) : (
    <Field label={labels.profile.language}>
      <Select
        /* 저장 중엔 같은 카드 «입사일» 칸과 같은 «지금 못 고치는 칸» 모양으로 흐린다(정책 §2 «고르기 칸이 흐려지고»). */
        className={`admin-emp-input${languageInstant && languageSaving ? ' is-readonly' : ''}`}
        value={(languageInstant ? languageValue : draft.locale) || ''}
        onChange={(e) =>
          languageInstant ? onLanguageChange(e.target.value) : setField('locale')(e.target.value)
        }
        disabled={languageInstant && languageSaving}
        aria-label={labels.profile.language}
        aria-busy={languageInstant && languageSaving ? true : undefined}
        data-testid="profile-language-select"
      >
        {languageOptions.map((opt) => (
          <option key={opt.value} value={opt.value} disabled={!!opt.disabled}>
            {opt.label}
          </option>
        ))}
      </Select>
      {languageNote ? (
        <p className="msc-field-note" aria-live="polite" data-testid="profile-language-note">
          {languageNote}
        </p>
      ) : null}
    </Field>
  );

  /* ── 어드민이 관리하는 필드는 본인이 못 고친다 (PW-25) ──
     입력을 잠그기만 하면 draft 에는 원래 값이 그대로 남아 저장 페이로드에 실린다.
     서버가 화이트리스트로 지우긴 하지만, 화면과 요청이 어긋나지 않도록 여기서도
     같은 목록을 쓴다. */
  const readOnlyFieldSet = new Set(readOnlyProfileFields);
  const isReadOnly = (key) => readOnlyFieldSet.has(key);
  const inputClass = (key) => `admin-emp-input${isReadOnly(key) ? ' is-readonly' : ''}`;
  const fillFor = (key) =>
    fillRequestFields.includes(key) && !isReadOnly(key) && isBlank(profile[key])
      ? labels.profile.fillRequest
      : undefined;

  /* ── 업로드 모달 ── */
  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadDrag, setUploadDrag] = useState(false);
  const [pendingFile, setPendingFile] = useState(null);
  const [uploadPreview, setUploadPreview] = useState(null);
  const previewUrlRef = useRef(null);

  function handleFile(file) {
    if (!file || !file.type || !file.type.startsWith('image/')) return;
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    const url = URL.createObjectURL(file);
    previewUrlRef.current = url;
    setPendingFile(file);
    setUploadPreview(url);
  }

  function closeUpload() {
    if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current);
    previewUrlRef.current = null;
    setUploadOpen(false);
    setPendingFile(null);
    setUploadPreview(null);
  }

  function confirmUpload() {
    if (!pendingFile) return;
    onAddPhoto && onAddPhoto(pendingFile);
    closeUpload();
  }

  /* ── 비밀번호 폼 ── */
  const [currentPw, setCurrentPw] = useState('');
  const [newPw, setNewPw] = useState('');
  const [confirmPw, setConfirmPw] = useState('');
  const [sentPw, setSentPw] = useState(null);
  const pwSavedPrev = useRef(passwordState.saved);
  useEffect(() => {
    if (passwordState.saved && !pwSavedPrev.current) {
      setCurrentPw('');
      setNewPw('');
      setConfirmPw('');
    }
    pwSavedPrev.current = passwordState.saved;
  }, [passwordState.saved]);
  /**
   * 비밀번호가 **없는** 계정(Google 전용)은 최초 설정이라 '현재 비밀번호' 가 없다.
   * `loginMethods` 를 아직 못 받았으면 종전대로 현재 비밀번호를 요구한다 —
   * 모르는 상태에서 칸을 지우면 비밀번호가 있는 사람이 검증 없이 제출하게 된다.
   */
  const needsCurrentPw = !loginMethods || loginMethods.password;
  const newPwError = newPw && validateNewPassword ? validateNewPassword(newPw) : null;
  const newPwOk = validateNewPassword ? Boolean(newPw) && !newPwError : newPw.length >= 8;
  const pwReady =
    (needsCurrentPw ? Boolean(currentPw) : true) && newPwOk && newPw === confirmPw;

  const activePhoto = photos.find((p) => p.id === activePhotoId) || photos[0] || null;
  /**
   * 썸네일 그리드는 **대표 사진을 뺀 나머지**만 그린다.
   *
   * 대표는 왼쪽 '사용 중' 프리뷰에 이미 크게 떠 있는데 그리드에도 같은 사진을 한 번 더
   * 그리면, 3장 보관 시 화면에는 이미지가 4개로 보인다("사용 중인 사진 포함 3장이라
   * 추가 이미지는 2장으로 줄여주세요" — PW-17). 보관 상한(maxPhotos)은 대표를 포함한
   * 전체 장수 그대로다 — 줄이는 건 표시이지 저장 수가 아니다.
   *
   * 단, 사진이 1장뿐이면 그 1장이 곧 대표라 그리드가 비어 삭제 버튼이 사라진다.
   * 마지막 한 장을 지울 수단이 없어지므로 그때는 예외로 그리드에 남긴다.
   */
  const tilePhotos =
    photos.length > 1 && activePhoto
      ? photos.filter((p) => p.id !== activePhoto.id)
      : photos;
  // «화면» 탭은 고를 곳(onThemeModeChange)이 있을 때만 — 없으면 눌러도 아무 일 없는 탭이 된다
  const shownTabs = tabs.filter((t) => t.id !== 'display' || onThemeModeChange);
  const groups = [...new Set(shownTabs.map((t) => t.group))];

  const saveLabel =
    profileSaveState === 'saving'
      ? labels.profile.saving
      : profileSaveState === 'saved'
        ? labels.profile.saved
        : profileSaveState === 'error'
          ? labels.profile.saveFailed
          : labels.profile.save;

  return (
    <div className="msc-canvas" data-testid="my-settings-canvas">
      <div className="msc-layout">
        {/* ── 좌측 내비게이션 ── */}
        <nav className="msc-nav" data-testid="settings-nav">
          <div className="msc-nav-profile">
            <AvatarBox
              photoUrl={activePhoto ? activePhoto.url : me.avatarUrl}
              initial={me.initial}
              color={me.color}
              className="msc-nav-avatar"
              testId="settings-nav-avatar"
            />
            <div className="msc-nav-name">{me.name}</div>
            <div className="msc-nav-title">{me.title}</div>
          </div>

          {groups.map((group, gi) => (
            <div key={group} style={{ display: 'contents' }}>
              {gi > 0 && <hr className="msc-nav-divider" />}
              <div className="msc-nav-group-label">{labels.navGroups[group] || group}</div>
              {shownTabs
                .filter((t) => t.group === group)
                .map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    className={`msc-nav-btn${activeTab === t.id ? ' is-active' : ''}`}
                    onClick={() => onTabChange && onTabChange(t.id)}
                    data-testid={`settings-tab-${t.id}`}
                  >
                    {t.label || labels.tabs[t.id] || t.id}
                  </button>
                ))}
            </div>
          ))}
        </nav>

        {/* ── 콘텐츠 ── */}
        <div className="msc-content">
          {/* ═══ 내 프로필 (표출·읽기 전용) ═══ */}
          {activeTab === 'my_profile' && (
            <MyProfileTab
              me={me}
              activePhoto={activePhoto}
              myProfile={myProfile}
              labels={labels}
              onEdit={onEditProfile}
              titleHelp={profileHelp}
            />
          )}

          {/* ═══ 가족 정보 ═══ */}
          {activeTab === 'profile_family' && (
            <FamilyTab
              family={family}
              today={todayIso}
              labels={labels}
              saveState={familySaveState}
              loadError={familyLoadError}
              onRetry={onFamilyRetry}
              onSave={onSaveFamily}
              onAddDependent={onAddDependent}
              onUpdateDependent={onUpdateDependent}
              onDeleteDependent={onDeleteDependent}
              fillRequestFields={fillRequestFields}
            />
          )}

          {/* ═══ 조직 정보 ═══ */}
          {activeTab === 'profile_org' && (
            <OrgTab
              org={org}
              labels={labels}
              onAdd={onAddOrgRecord}
              onUpdate={onUpdateOrgRecord}
              onDelete={onDeleteOrgRecord}
              onSearchSchools={onSearchSchools}
              onSearchMajors={onSearchMajors}
              onUpload={onUploadDocument}
              onDownload={onDownloadDocument}
              onDeleteDocument={onDeleteDocument}
            />
          )}

          {/* ═══ 성과 정보 ═══ */}
          {activeTab === 'profile_perf' && (
            <PerformanceTab
              performance={performance}
              loading={performanceLoading}
              error={performanceError}
              labels={labels}
            />
          )}

          {/* ═══ 보상 정보 ═══ */}
          {activeTab === 'profile_comp' && (
            <CompensationTab compensation={compensation} isAdmin={isAdmin} labels={labels} />
          )}

          {/* ═══ 변경 이력 (PW-460) ═══ */}
          {activeTab === 'profile_history' && (
            <HistoryTab
              history={history}
              loading={historyLoading}
              error={historyError}
              labels={labels}
              field={historyField}
              period={historyPeriod}
              onFieldChange={onHistoryFieldChange}
              onPeriodChange={onHistoryPeriodChange}
              onRetry={onHistoryRetry}
              onLoadMore={onHistoryLoadMore}
              more={historyMore}
            />
          )}

          {/* ═══ 기본 정보 ═══ */}
          {(activeTab === 'profile' || activeTab === 'profile_basic') && (
            <>
              <Card testId="profile-photo-card">
                <div className="admin-section-label">{labels.profile.photoSection}</div>
                <div className="msc-photo-section">
                  <div style={{ flexShrink: 0 }}>
                    <AvatarBox
                      photoUrl={activePhoto ? activePhoto.url : null}
                      initial={me.initial}
                      color={me.color}
                      className="msc-photo-preview"
                      testId="profile-photo-preview"
                    />
                    {activePhoto && <div className="msc-photo-caption">{labels.profile.photoInUse}</div>}
                  </div>
                  <div style={{ flex: 1 }}>
                    {photosError ? (
                      <div className="msc-empty-state" data-testid="photo-load-error">
                        <div>
                          {labels.profile.photoLoadError ??
                            '올려 둔 사진을 불러오지 못했습니다. 사진이 지워진 것이 아닙니다.'}
                        </div>
                        {onReloadPhotos && (
                          <Button variant="secondary" size="sm" className="admin-notif-btn" style={{ marginTop: 10 }}
                            onClick={onReloadPhotos} data-testid="photo-retry">
                            {labels.profile.photoRetry ?? '다시 시도'}
                          </Button>
                        )}
                      </div>
                    ) : (
                    <div className="msc-photo-tiles">
                      {tilePhotos.map((photo) => (
                        <div
                          key={photo.id}
                          className={`msc-photo-tile${
                            activePhoto && activePhoto.id === photo.id ? ' is-active' : ''
                          }`}
                          onClick={() => onSelectPhoto && onSelectPhoto(photo.id)}
                        >
                          <div className="msc-photo-tile-img">
                            <img src={photo.url} alt="" />
                          </div>
                          {activePhoto && activePhoto.id === photo.id && (
                            <div className="msc-photo-tile-check">✓</div>
                          )}
                          {photos.length > minPhotos && onDeletePhoto && (
                            <button
                              type="button"
                              className="msc-photo-tile-del"
                              aria-label={labels.profile.photoDelete ?? `${labels.profile.photoSection} 삭제`}
                              data-testid={`photo-delete-${photo.id}`}
                              disabled={photoBusy}
                              onClick={(e) => {
                                e.stopPropagation();
                                onDeletePhoto(photo.id);
                              }}
                            >
                              ×
                            </button>
                          )}
                        </div>
                      ))}
                      {photos.length < maxPhotos && onAddPhoto && (
                        <button
                          type="button"
                          className="msc-photo-add"
                          aria-label={labels.upload.title}
                          data-testid="photo-add-btn"
                          disabled={photoBusy}
                          onClick={() => setUploadOpen(true)}
                        >
                          +
                        </button>
                      )}
                    </div>
                    )}
                    <p className="msc-photo-help">{labels.profile.photoHelp}</p>
                  </div>
                </div>
              </Card>

              <Card testId="profile-basic-card">
                <div className="admin-section-label">{labels.profile.basicInfo}</div>
                {readOnlyFieldSet.size > 0 && (
                  <Banner testId="profile-admin-managed-banner">
                    {labels.profile.adminManagedHint}
                  </Banner>
                )}
                <div className="msc-grid-2col">
                  <Field label={labels.profile.name}>
                    <TextInput
                      className={inputClass('name')}
                      value={draft.name || ''}
                      onChange={(e) => setField('name')(e.target.value)}
                      readOnly={isReadOnly('name')}
                      aria-label={labels.profile.name}
                    />
                  </Field>
                  <Field label={labels.profile.nameEn}>
                    <TextInput
                      className="admin-emp-input is-readonly"
                      value={profile.nameEn || ''}
                      readOnly
                      aria-label={labels.profile.nameEn}
                    />
                  </Field>
                  <Field label={labels.profile.nickname} hint={labels.profile.nicknameHint}>
                    <TextInput
                      className={inputClass('nickname')}
                      value={draft.nickname || ''}
                      maxLength={50}
                      onChange={(e) => setField('nickname')(e.target.value)}
                      readOnly={isReadOnly('nickname')}
                      placeholder={isReadOnly('nickname') ? '' : labels.profile.nicknamePlaceholder}
                      aria-label={labels.profile.nickname}
                    />
                  </Field>
                  <Field label={labels.profile.displayName} hint={labels.profile.displayNameHint}>
                    <TextInput
                      className={inputClass('displayName')}
                      value={draft.displayName || ''}
                      maxLength={100}
                      onChange={(e) => setField('displayName')(e.target.value)}
                      readOnly={isReadOnly('displayName')}
                      placeholder={isReadOnly('displayName') ? '' : labels.profile.displayNamePlaceholder}
                      aria-label={labels.profile.displayName}
                    />
                  </Field>
                  {/* 영어 닉네임 — 닉네임의 영문 대응, 본인만 넣는다(my-settings §4.2 · 어드민은 확인만). */}
                  <Field label={labels.profile.nicknameEn} hint={labels.profile.nicknameEnHint}>
                    <TextInput
                      className="admin-emp-input"
                      value={draft.nicknameEn || ''}
                      maxLength={50}
                      onChange={(e) => setField('nicknameEn')(e.target.value)}
                      placeholder={labels.profile.nicknameEnPlaceholder}
                      aria-label={labels.profile.nicknameEn}
                    />
                  </Field>
                  <Field label={labels.profile.title}>
                    <TextInput
                      className={inputClass('title')}
                      value={draft.title || ''}
                      onChange={(e) => setField('title')(e.target.value)}
                      readOnly={isReadOnly('title')}
                      aria-label={labels.profile.title}
                    />
                  </Field>
                  <Field label={labels.profile.email}>
                    <TextInput
                      className="admin-emp-input is-readonly"
                      type="email"
                      value={profile.email || ''}
                      readOnly
                      aria-label={labels.profile.email}
                    />
                    <p className="msc-field-note">{labels.profile.emailReadonlyHint}</p>
                  </Field>
                  <Field
                    label={labels.profile.phone}
                    hint={labels.profile.phoneHint}
                    error={phoneError ? labels.profile.phoneInvalid : undefined}
                    errorTestId="profile-phone-error"
                    fillRequest={fillFor('phone')}
                    fillTestId="fill-request-phone"
                  >
                    <TextInput
                      ref={phoneRef}
                      className={inputClass('phone')}
                      value={draft.phone || ''}
                      maxLength={30}
                      onChange={(e) => {
                        setPhoneError(false);
                        setField('phone')(e.target.value);
                      }}
                      readOnly={isReadOnly('phone')}
                      aria-label={labels.profile.phone}
                    />
                  </Field>
                  <Field label={labels.profile.personalEmail} hint={labels.profile.personalEmailHint}>
                    <TextInput
                      className="admin-emp-input"
                      type="email"
                      value={draft.personalEmail || ''}
                      onChange={(e) => setField('personalEmail')(e.target.value)}
                      aria-label={labels.profile.personalEmail}
                    />
                  </Field>
                  <Field label={labels.profile.dateOfBirth} fillRequest={fillFor('dateOfBirth')} fillTestId="fill-request-dateOfBirth">
                    <DateInput
                      className="admin-emp-input"
                      value={draft.dateOfBirth || ''}
                      onChange={(v) => setField('dateOfBirth')(v)}
                      aria-label={labels.profile.dateOfBirth}
                      startView="year"
                      max={todayIso}
                      today={todayIso}
                    />
                  </Field>
                  <Field label={labels.profile.gender}>
                    {/* select 는 readOnly 가 없다 — 잠글 때는 disabled 로 값만 보인다. */}
                    <Select
                      className={inputClass('gender')}
                      value={draft.gender || ''}
                      onChange={(e) => setField('gender')(e.target.value)}
                      disabled={isReadOnly('gender')}
                      aria-label={labels.profile.gender}
                    >
                      <option value=""></option>
                      {Object.entries(labels.profile.genderOptions).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </Select>
                  </Field>
                  <Field label={labels.profile.nationality}>
                    <TextInput
                      className={inputClass('nationality')}
                      value={draft.nationality || ''}
                      onChange={(e) => setField('nationality')(e.target.value)}
                      readOnly={isReadOnly('nationality')}
                      placeholder={isReadOnly('nationality') ? '' : labels.profile.nationalityPlaceholder}
                      aria-label={labels.profile.nationality}
                    />
                  </Field>
                </div>
                {/*
                  집 주소는 다섯 칸이다 (PW-920 · 코어 §1-3-g 11~15번).
                  한 칸에 몰아 담으면 우편번호·시도를 따로 쓰는 곳(구성원 명부·초대 CSV)이
                  그 문자열을 다시 갈라내야 하고, 갈라내는 규칙은 표기마다 달라 틀린다.
                */}
                <div className="msc-grid-2col">
                  <Field label={labels.profile.addressPostalCode} fillRequest={fillFor('addressPostalCode')} fillTestId="fill-request-addressPostalCode">
                    <TextInput
                      className="admin-emp-input"
                      value={draft.addressPostalCode || ''}
                      onChange={(e) => setField('addressPostalCode')(e.target.value)}
                      placeholder={labels.profile.addressPostalCodePlaceholder}
                      aria-label={labels.profile.addressPostalCode}
                    />
                  </Field>
                  <Field label={labels.profile.addressRegion} fillRequest={fillFor('addressRegion')} fillTestId="fill-request-addressRegion">
                    <TextInput
                      className="admin-emp-input"
                      value={draft.addressRegion || ''}
                      onChange={(e) => setField('addressRegion')(e.target.value)}
                      placeholder={labels.profile.addressRegionPlaceholder}
                      aria-label={labels.profile.addressRegion}
                    />
                  </Field>
                  <Field label={labels.profile.addressDistrict} fillRequest={fillFor('addressDistrict')} fillTestId="fill-request-addressDistrict">
                    <TextInput
                      className="admin-emp-input"
                      value={draft.addressDistrict || ''}
                      onChange={(e) => setField('addressDistrict')(e.target.value)}
                      placeholder={labels.profile.addressDistrictPlaceholder}
                      aria-label={labels.profile.addressDistrict}
                    />
                  </Field>
                  <Field
                    label={labels.profile.addressDetail}
                    hint={labels.profile.addressHint}
                    fillRequest={fillFor('addressDetail')}
                    fillTestId="fill-request-addressDetail"
                  >
                    <TextInput
                      className="admin-emp-input"
                      value={draft.addressDetail || ''}
                      onChange={(e) => setField('addressDetail')(e.target.value)}
                      placeholder={labels.profile.addressDetailPlaceholder}
                      aria-label={labels.profile.addressDetail}
                    />
                  </Field>
                  <Field label={labels.profile.addressCountry} fillRequest={fillFor('addressCountry')} fillTestId="fill-request-addressCountry">
                    <TextInput
                      className="admin-emp-input"
                      value={draft.addressCountry || ''}
                      onChange={(e) => setField('addressCountry')(e.target.value)}
                      placeholder={labels.profile.addressCountryPlaceholder}
                      aria-label={labels.profile.addressCountry}
                    />
                  </Field>
                  {/* 티셔츠 사이즈 — 굿즈 발송용이라 본인만 쓴다(W62 · my-settings §4.2). */}
                  <Field label={labels.profile.tshirtSize} hint={labels.profile.tshirtSizeHint}>
                    {/* XS ~ 4XL 드롭다운 + «직접 입력» (PW-3728) */}
                    <TshirtSizeField value={draft.tshirtSize || ''} onChange={setField('tshirtSize')} labels={labels.profile} resetKey={seededFrom} />
                  </Field>
                  {/* 주민등록번호 — 입력은 본인만(어드민은 열람만). 저장된 값은 가린 채 두고,
                      바꿀 때는 새 번호를 아래 칸에 넣어 [변경사항 저장]한다.
                      회사가 받기를 끈 경우(nationalIdEnabled=false)에는 칸 자체를 그리지 않는다. */}
                  {nationalIdEnabled && (
                  <Field
                    label={labels.profile.nationalId}
                    hint={labels.profile.nationalIdHint}
                    error={nationalIdInvalid ? labels.profile.nationalIdFormatError : undefined}
                    errorTestId="national-id-format-error"
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }} data-testid="national-id-current">
                      <span className="msc-field-note" style={{ margin: 0, fontVariantNumeric: 'tabular-nums' }}>
                        {nationalIdPresent ? (nationalIdShown ?? '******-*******') : labels.profile.nationalIdEmpty}
                      </span>
                      {nationalIdPresent && nationalIdShown == null && onRevealNationalId && (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="admin-notif-btn"
                          onClick={revealNationalId}
                          disabled={nationalIdRevealState === 'loading'}
                          data-testid="national-id-reveal"
                        >
                          {labels.profile.nationalIdReveal}
                        </Button>
                      )}
                    </div>
                    {nationalIdRevealState === 'error' && (
                      <div className="msc-input-error" role="alert" data-testid="national-id-reveal-error">
                        {labels.profile.nationalIdRevealError}
                      </div>
                    )}
                    <TextInput
                      className="admin-emp-input"
                      value={draft.nationalId || ''}
                      maxLength={14}
                      inputMode="numeric"
                      autoComplete="off"
                      onChange={(e) => setField('nationalId')(e.target.value)}
                      placeholder={labels.profile.nationalIdPlaceholder}
                      aria-label={labels.profile.nationalIdChange}
                    />
                  </Field>
                  )}
                </div>
                <Field label={labels.profile.bio} hint={labels.profile.bioHint}>
                  <TextArea
                    className="admin-emp-input"
                    rows={3}
                    maxLength={200}
                    value={draft.bio || ''}
                    onChange={(e) => setField('bio')(e.target.value)}
                    placeholder={labels.profile.bioPlaceholder}
                    aria-label={labels.profile.bio}
                    style={{ resize: 'none', lineHeight: 1.7 }}
                  />
                  <div className="msc-char-count">{(draft.bio || '').length} / 200</div>
                </Field>
                {/* 개인 입력 3종 — 세 목록을 하나로 합치지 않는다(조회 축이 다르다). 조직장 승인은 2차라
                    지금은 저장 즉시 보이고 「미승인」 딱지만 붙는다. 저장은 다른 칸과 함께 [변경사항 저장]. */}
                {[
                  ['expertise', 'expertiseHint', 'msc-tags-expertise'],
                  ['skillSet', 'skillSetHint', 'msc-tags-skillset'],
                  ['currentWorks', 'currentWorksHint', 'msc-tags-current-works'],
                ].map(([key, hintKey, testId]) => (
                  <Field key={key} label={labels.profile[key]} hint={labels.profile[hintKey]}>
                    <PersonalTagsField
                      value={draft[key] || []}
                      onChange={setField(key)}
                      label={labels.profile[key]}
                      placeholder={labels.profile.tagsPlaceholder}
                      unapprovedLabel={labels.profile.tagUnapproved}
                      removeLabel={labels.profile.tagRemove}
                      testId={testId}
                    />
                  </Field>
                ))}
                <Field label={labels.profile.location}>
                  <TextInput
                    className={inputClass('location')}
                    value={draft.location || ''}
                    onChange={(e) => setField('location')(e.target.value)}
                    readOnly={isReadOnly('location')}
                    placeholder={isReadOnly('location') ? '' : labels.profile.locationPlaceholder}
                    aria-label={labels.profile.location}
                  />
                </Field>
                {profileProjects}
              </Card>

              <Card testId="profile-work-card">
                <div className="admin-section-label">{labels.profile.workInfo}</div>
                <div className="msc-work-hours">
                  <div className="msc-grid-2col">
                    <Field
                      label={labels.profile.workStart}
                      hint={labels.profile.workHoursHint}
                      error={invalidTimes.workStart ? labels.profile.workTimeInvalid : null}
                      errorTestId="profile-workStart-error"
                    >
                      {hoursLoading ? (
                        <SkeletonList count={1} height={42} aria-label={labels.profile.workStart} data-testid="profile-workStart-loading" />
                      ) : (
                        <TimeInput
                          className={`admin-emp-input${hoursLocked ? ' is-readonly' : ''}`}
                          value={shownHours.workStart}
                          onChange={pickHours('workStart')}
                          onValidityChange={setTimeValidity('workStart')}
                          notifySame
                          onBlank={hoursPicked ? 'invalid' : 'restore'}
                          disabled={hoursLocked}
                          placeholder={hoursBlocked ? '' : undefined}
                          aria-label={labels.profile.workStart}
                        />
                      )}
                    </Field>
                    <Field
                      label={labels.profile.workEnd}
                      hint={labels.profile.workHoursHint}
                      error={invalidTimes.workEnd ? labels.profile.workTimeInvalid : null}
                      errorTestId="profile-workEnd-error"
                    >
                      {hoursLoading ? (
                        <SkeletonList count={1} height={42} aria-label={labels.profile.workEnd} data-testid="profile-workEnd-loading" />
                      ) : (
                        <TimeInput
                          className={`admin-emp-input${hoursLocked ? ' is-readonly' : ''}`}
                          value={shownHours.workEnd}
                          onChange={pickHours('workEnd')}
                          onValidityChange={setTimeValidity('workEnd')}
                          notifySame
                          onBlank={hoursPicked ? 'invalid' : 'restore'}
                          disabled={hoursLocked}
                          placeholder={hoursBlocked ? '' : undefined}
                          aria-label={labels.profile.workEnd}
                        />
                      )}
                    </Field>
                  </div>
                  {hoursNote && (
                    <p className="msc-field-note" data-testid="profile-work-hours-note">{hoursNote}</p>
                  )}
                </div>
                {/* 언어 칸이 있으면 타임존과 한 줄로 나란히, 없으면 타임존만 예전 그대로. */}
                {languageOptions.length > 0 ? (
                  <div className="msc-grid-2col">
                    {timezoneField}
                    {languageField}
                  </div>
                ) : (
                  timezoneField
                )}
                <Field label={labels.profile.joinDate}>
                  <TextInput
                    className="admin-emp-input is-readonly"
                    value={(profile.joinDate || '').slice(0, 10)}
                    readOnly
                    aria-label={labels.profile.joinDate}
                  />
                  <p className="msc-field-note">{labels.profile.joinDateHint}</p>
                </Field>
              </Card>

              {employment && <EmploymentCard employment={employment} labels={labels} />}
              {myAssets && <MyAssetsCard myAssets={myAssets} labels={labels} />}
              {workLeave && <WorkLeaveCard workLeave={workLeave} labels={labels} />}
              {benefits && <BenefitsCard benefits={benefits} labels={labels} />}

              <button
                type="button"
                className={`msc-save-btn${
                  profileSaveState === 'saved' ? ' is-saved' : profileSaveState === 'error' ? ' is-error' : ''
                }`}
                disabled={profileSaveState === 'saving' || hasInvalidTime || nationalIdInvalid}
                onClick={saveProfile}
                data-testid="profile-save-btn"
              >
                {saveLabel}
              </button>
            </>
          )}

          {/* ═══ 공개 범위 ═══ */}
          {activeTab === 'visibility' && (
            <>
              <VisibilitySettingsContent
                labels={labels}
                visibilityGroups={visibilityGroups}
                visibilityError={visibilityError}
                onToggleVisibility={onToggleVisibility}
              />
            </>
          )}

          {/* ═══ 화면 (화면 모드) ═══ */}
          {activeTab === 'display' && onThemeModeChange && (
            <DisplayTab mode={themeMode} onChange={onThemeModeChange} labels={labels} baseUrl={baseUrl} />
          )}

          {/* ═══ 선호 설정 ═══ */}
          {activeTab === 'preference' && (
            <PreferenceTab
              preference={preference}
              loading={preferenceLoading}
              loadError={preferenceLoadError}
              onRetry={onPreferenceRetry}
              saveState={preferenceSaveState}
              consentError={preferenceConsentError}
              afterConsent={preferenceAfterConsent}
              onSave={onSavePreference}
              onWithdraw={onWithdrawPreference}
              withdrawing={preferenceWithdrawing}
              labels={labels}
            />
          )}

          {/* ═══ 알림 ═══ */}
          {activeTab === 'notifications' && (
            <>
              {notifGroups.map((group) => (
                <Card key={group.key} testId={`notif-group-${group.key}`}>
                  <div className="admin-section-label">{group.title}</div>
                  <div className="msc-notif-items msc-notification-list">
                    {group.items.map((item) => (
                      <Fragment key={item.key}>
                      {/* 묶음 안 작은 제목 · 줄 아래 하나 고르는 단추 · 줄 아래 안내 — «내 일» 묶음 (pivit-work PW-4449) */}
                      {item.heading && <div className="msc-row-title msc-notif-heading">{item.heading}</div>}
                      <div className="msc-row msc-notification-row" data-testid={`notification-item-${item.key}`}>
                        <div className="msc-notification-copy">
                          <div className="msc-notif-label">{item.label}</div>
                          {item.sub && <div className="msc-notif-sub">{item.sub}</div>}
                          {/* 회사가 필수로 올린 알림 (pivit-work PW-3181) — 스위치를 잠그고 설명 아래 한 줄로 까닭을 알린다.
                              모양은 «개인 연동» 세부 줄의 잠긴 스위치 + 설명 아래 줄과 같다. */}
                          {item.locked && item.lockedNote && (
                            <div className="msc-notif-sub" data-testid={`notification-locked-${item.key}`}>
                              {item.lockedNote}
                            </div>
                          )}
                          {/* 한 스위치가 덮는 알림 가운데 일부만 회사가 필수로 올렸을 때 (pivit-work PW-3258 · my-settings-spec §6.1-O) —
                              스위치는 열어 두고, 끄더라도 계속 오는 알림을 하나씩 같은 설명 줄로 알린다. */}
                          {!item.locked && Array.isArray(item.policyNotes) && item.policyNotes.map((note, i) => (
                            <div key={i} className="msc-notif-sub" data-testid={`notification-policy-note-${item.key}`}>
                              {note}
                            </div>
                          ))}
                        </div>
                        <Switch
                          checked={Boolean(item.on)}
                          disabled={Boolean(item.locked)}
                          onChange={(next) => onToggleNotif && onToggleNotif(item.key, next)}
                          label={item.label}
                        />
                      </div>
                      {item.choice && (
                        <div data-testid={`notification-choice-${item.key}`}>
                          <SegmentedControl
                            items={item.choice.options}
                            value={item.choice.value}
                            onChange={item.choice.onChange}
                            ariaLabel={item.choice.ariaLabel}
                          />
                        </div>
                      )}
                      {item.noteAfter && (
                        <div className="msc-notif-sub" data-testid={`notification-note-${item.key}`}>{item.noteAfter}</div>
                      )}
                      </Fragment>
                    ))}
                    {/* 묶음 아래 안내 한 줄 — 끌 수 없는 알림이 이 묶음에 행이 없는 까닭 (pivit-work PW-2072).
                        글씨는 행 설명(msc-notif-sub)과 같고, 행 사이 간격을 받아 마지막 행 설명과 붙어 보이지 않는다. */}
                    {group.note && (
                      <div className="msc-notif-sub" data-testid={`notif-group-note-${group.key}`}>
                        {group.note}
                      </div>
                    )}
                  </div>
                </Card>
              ))}
              {notifFooter}
            </>
          )}

          {/* ═══ 개인 연동 ═══ */}
          {activeTab === 'integrations' && (
            <>
              {companyIntegrations !== undefined && (
                <Card testId="company-integrations">
                  <div className="admin-section-label">{labels.integrations.companyTitle}</div>
                  {companyIntegrationsError ? (
                    <div className="msc-empty-state" data-testid="company-integrations-error">
                      {labels.integrations.companyLoadError}
                    </div>
                  ) : companyIntegrationsLoading ? (
                    <div className="msc-empty-state" data-testid="company-integrations-loading">
                      {labels.integrations.companyLoading}
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginBottom: 12 }}>
                    {companyIntegrations.map((intg) => (
                      <div key={intg.id} className="msc-intg-row" data-testid={`company-integration-${intg.id}`}>
                        <span className="msc-intg-icon">
                          {intg.logo ? <img src={assetUrl(baseUrl, intg.logo)} alt="" /> : null}
                        </span>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                            <span className="msc-intg-name">{intg.name}</span>
                            <StatusBadge
                              look="text"
                              className={`msc-intg-badge${intg.statusTone === 'success' ? '' : ' is-muted'}`}
                              data-testid={`company-integration-status-${intg.id}`}
                            >
                              {intg.statusLabel}
                            </StatusBadge>
                          </div>
                          {(intg.metaLines || []).map((line, i) => (
                            <span key={i} className="msc-intg-meta">
                              {line}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                    </div>
                  )}
                  <p className="msc-intg-desc" data-testid="company-integrations-notice">
                    {labels.integrations.companyNotice}
                  </p>
                  {/* 연동 기록이 조직장 리포트에도 담기는 회사만 앱이 넘긴다 (pivit-work PW-4273) */}
                  {labels.integrations.companyReportNotice && (
                    <p className="msc-intg-desc" data-testid="company-integrations-report-notice">
                      {labels.integrations.companyReportNotice}
                    </p>
                  )}
                </Card>
              )}
              <Banner testId="integrations-banner">{labels.integrations.banner}</Banner>
              {integrationsError ? (
                <div className="msc-empty-state" data-testid="integrations-error">
                  {labels.integrations.loadError}
                </div>
              ) : integrationsLoading ? (
                <div className="msc-empty-state" data-testid="integrations-loading">
                  {labels.integrations.loading}
                </div>
              ) : (
                integrations.map((intg) => (
                  <Card key={intg.id} testId={`integration-${intg.id}`}>
                    <div className="msc-intg-row">
                      <span className="msc-intg-icon">
                        {intg.logo ? <img src={assetUrl(baseUrl, intg.logo)} alt="" /> : null}
                      </span>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 3 }}>
                          <span className="msc-intg-name">{intg.name}</span>
                          {/* 계정 0개는 회색 「연결되지 않음」 — 경고색 없이(screen-my-settings.policy §3 · pivit-work PW-2795).
                              회사 연결 여부를 모르는 조회 전·실패와 회사 미연결 카드는 넘기는 쪽이 notLinked 를 끈다 */}
                          {intg.accountLink
                            ? (intg.linkedAccounts || []).length > 0 ? (
                                <StatusBadge look="text" className="msc-intg-badge">{labels.integrations.linked}</StatusBadge>
                              ) : intg.notLinked && (
                                <StatusBadge look="text" className="msc-intg-badge is-muted" data-testid={`integration-not-linked-${intg.id}`}>
                                  {labels.integrations.notLinked}
                                </StatusBadge>
                              )
                            : intg.connected && intg.reconnectRequired ? (
                                <StatusBadge look="text" tone="danger" className="msc-intg-badge is-danger" data-testid={`integration-status-error-${intg.id}`}>
                                  {labels.integrations.statusError}
                                </StatusBadge>
                              ) : intg.connected && (
                                <StatusBadge look="text" className="msc-intg-badge">{labels.integrations.connected}</StatusBadge>
                              )}
                          {intg.comingSoon && (
                            <StatusBadge look="text" className="msc-intg-badge is-muted">{labels.integrations.comingSoon}</StatusBadge>
                          )}
                          {intg.managedByOrg && (
                            <StatusBadge look="text" className="msc-intg-badge is-muted">{labels.integrations.managedByOrg}</StatusBadge>
                          )}
                        </div>
                        <p className="msc-intg-desc">{intg.desc}</p>
                        {(intg.metaLines || []).map((line, i) => (
                          <span key={i} className="msc-intg-meta">
                            {line}
                          </span>
                        ))}
                        {intg.unavailableReason && (
                          <span className="msc-intg-meta" data-testid={`integration-unavailable-${intg.id}`}>
                            {intg.unavailableReason}
                          </span>
                        )}
                        {/* 회사가 개인 연동을 허용하지 않았거나 허용을 껐을 때(내 설정 정책 §4 · screen-integrations §2-9 · W73) */}
                        {intg.lockedNote && (
                          <span className="msc-intg-meta msc-intg-locked" data-testid={`integration-locked-${intg.id}`}>
                            <LockGlyph size={12} />
                            {intg.lockedNote}
                          </span>
                        )}
                      </div>
                      <div className="msc-intg-actions">
                        {/* 재인증이 필요하면 [지금 동기화]는 실패할 호출이라 숨기고 [재연결]을 둔다 — 연결하기와 같은 흐름(OAuth 다시) */}
                        {intg.connected && intg.reconnectRequired && !intg.accountLink && !intg.comingSoon && !intg.managedByOrg && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="admin-notif-btn"
                            disabled={Boolean(intg.busy)}
                            onClick={() => onConnectIntegration && onConnectIntegration(intg.id)}
                            data-testid={`integration-reconnect-${intg.id}`}
                          >
                            {labels.integrations.reconnect}
                          </Button>
                        )}
                        {intg.connected && !intg.reconnectRequired && intg.syncable && onSyncIntegration && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="admin-notif-btn"
                            disabled={intg.busy || intg.syncing}
                            onClick={() => onSyncIntegration(intg.id)}
                            data-testid={`integration-sync-${intg.id}`}
                          >
                            {intg.syncing ? labels.integrations.syncing : labels.integrations.sync}
                          </Button>
                        )}
                        {/* 계정을 하나 이상 이으면 오른쪽 위를 비우고 계정 줄 아래 «+ 다른 계정 연결»로 옮긴다 — 연결된 카드가
                            연결 안 된 것처럼 읽히지 않게(내 설정 기획서 §7.1-A «새 계정을 연결하는 버튼» · pivit-work PW-2795) */}
                        {intg.accountLink && !intg.comingSoon && (intg.linkedAccounts || []).length === 0 && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="admin-notif-btn"
                            disabled={Boolean(intg.busy || intg.unavailableReason)}
                            onClick={() => onLinkAccount && onLinkAccount(intg.id)}
                            data-testid={`integration-link-${intg.id}`}
                          >
                            {labels.integrations.linkAccount}
                          </Button>
                        )}
                        {!intg.accountLink && !intg.comingSoon && !intg.managedByOrg && (
                          <Button
                            variant={intg.connected ? 'danger-ghost' : 'secondary'}
                            size="sm"
                            className="admin-notif-btn"
                            // 허용 안 됨이면 새 연결만 잠근다 — 이미 연결된 카드의 «연결 해제»는 그대로
                            disabled={Boolean(intg.busy || intg.syncing || (!intg.connected && intg.connectLocked))}
                            onClick={() =>
                              intg.connected
                                ? onDisconnectIntegration && onDisconnectIntegration(intg.id)
                                : onConnectIntegration && onConnectIntegration(intg.id)
                            }
                            data-testid={`integration-${intg.connected ? 'disconnect' : 'connect'}-${intg.id}`}
                          >
                            {intg.connected ? labels.integrations.disconnect : labels.integrations.connect}
                          </Button>
                        )}
                      </div>
                    </div>

                    {intg.warning && (
                      <div className="admin-notif-banner is-warn" style={{ marginTop: 12 }} data-testid={`integration-warning-${intg.id}`}>
                        <span className="admin-notif-banner-icon" aria-hidden="true">
                          <AlertTriangleIcon size={16} />
                        </span>
                        <p className="admin-notif-banner-text">{intg.warning}</p>
                      </div>
                    )}
                    {intg.error && (
                      <div className="msc-input-error" style={{ marginTop: 10 }} data-testid={`integration-error-${intg.id}`}>
                        {intg.error}
                      </div>
                    )}

                    {intg.accountLink && (intg.linkedAccounts || []).length > 0 && (
                      <div className="msc-intg-sub" data-testid={`integration-accounts-${intg.id}`}>
                        {intg.linkedAccounts.map((acc) => (
                          <div key={acc.id} className="msc-intg-account" data-testid={`linked-account-${acc.id}`}>
                            <div className="msc-intg-account-text">
                              <span className="msc-intg-account-label">{acc.label}</span>
                              {acc.sub && <span className="msc-intg-account-sub">{acc.sub}</span>}
                            </div>
                            {acc.auto && (
                              <StatusBadge look="text" className="msc-intg-badge is-muted">{labels.integrations.autoLinked}</StatusBadge>
                            )}
                            <Button
                              variant="danger-ghost"
                              size="sm"
                              className="admin-notif-btn"
                              disabled={Boolean(acc.busy)}
                              onClick={() => onUnlinkAccount && onUnlinkAccount(intg.id, acc.id)}
                              data-testid={`linked-account-unlink-${acc.id}`}
                            >
                              {labels.integrations.unlinkAccount}
                            </Button>
                          </div>
                        ))}
                        {!intg.comingSoon && (
                          <Button
                            className="msc-intg-add-account"
                            // 회사가 해제한 카드면 보이되 잠근다 — «새로 연결만 누를 수 없다»(§7.1-A)
                            disabled={Boolean(intg.busy || intg.unavailableReason)}
                            onClick={() => onLinkAccount && onLinkAccount(intg.id)}
                            data-testid={`integration-link-more-${intg.id}`}
                          >
                            {labels.integrations.linkAnotherAccount}
                          </Button>
                        )}
                      </div>
                    )}

                    {/* 세부 설정은 연결 여부와 상관없이 넘어온 줄을 그린다 — 회사가 연결한 Slack 의 «Slack DM 알림»은
                        내 계정을 못 찾아도 미리 정할 수 있어야 한다(my-settings-spec §7.2-A · PW-2055).
                        숨길지는 넘기는 쪽이 정한다. `disabled` 줄은 값만 보이고 누를 수 없다(회사 미연결). */}
                    {/* 묶음이 둘 이상이면 `subSettingGroups`(제목 · 줄)로 같은 모양을 이어 그린다 — Google Calendar 카드
                        «내가 잡는 회의» 아래 «팀원에게 보이기» (pivit-work PW-3695 · my-settings-spec §7.2-B). */}
                    {[
                      { title: intg.subSettingsTitle, items: intg.subSettings },
                      ...(intg.subSettingGroups ?? []),
                    ].filter((g) => g.items && g.items.length > 0).map((group, gi) => (
                      <div key={gi} className="msc-intg-sub">
                        {group.title && <div className="msc-intg-sub-title">{group.title}</div>}
                        {group.items.map((s) => (
                          <div key={s.key} className="msc-row">
                            {/* 설명 줄(`desc` — 문자열 또는 줄 배열) · 안내 줄(`note` — 꺼짐 안내 등, 넘기는 쪽이 언제 보일지 정한다)은
                                같은 탭의 «제목 + 아래 줄» 행(보안 탭 로그아웃 · 로그인 방법)과 같은 `.msc-row-sub` (pivit-work PW-2595 ·
                                my-settings-spec §7.2-B «내 구글 캘린더에 넣기»). 둘 다 없으면 종전과 같은 한 줄이다. */}
                            {s.desc || s.note ? (
                              <div>
                                {s.label && <span className="msc-intg-sub-label">{s.label}</span>}
                                {(Array.isArray(s.desc) ? s.desc : s.desc ? [s.desc] : []).map((line, i) => (
                                  <div key={i} className="msc-row-sub" data-testid={`integration-sub-desc-${s.key}`}>{line}</div>
                                ))}
                                {s.note && (
                                  <div className="msc-row-sub" data-testid={`integration-sub-note-${s.key}`}>{s.note}</div>
                                )}
                              </div>
                            ) : (
                              <span className="msc-intg-sub-label">{s.label}</span>
                            )}
                            {/* 켜고 끄는 줄이 아니면 `action` — 글자 버튼 하나(`{ label, pending, pendingLabel, onClick }`) 또는 `null`(글만).
                                버튼은 바로 위 계정 줄의 «연결 해제»와 같은 부품이다 (pivit-work PW-4168 · my-settings-spec §7.2-A-3) */}
                            {s.action === undefined ? (
                              <Switch
                                checked={Boolean(s.on)}
                                disabled={Boolean(s.disabled)}
                                onChange={(next) =>
                                  onToggleIntegrationSetting && onToggleIntegrationSetting(intg.id, s.key, next)
                                }
                                label={s.label}
                              />
                            ) : s.action && (
                              <Button
                                variant="danger-ghost"
                                size="sm"
                                className="admin-notif-btn"
                                pending={Boolean(s.action.pending)}
                                pendingLabel={s.action.pendingLabel}
                                showPendingLabel={Boolean(s.action.pendingLabel)}
                                onClick={s.action.onClick}
                                data-testid={`integration-sub-action-${s.key}`}
                              >
                                {s.action.label}
                              </Button>
                            )}
                          </div>
                        ))}
                      </div>
                    ))}
                  </Card>
                ))
              )}
              {integrationsFooter}
            </>
          )}

          {/* ═══ 보안 ═══ */}
          {activeTab === 'security' && (
            <>
              {/* 로그인 방법 — 비밀번호와 Google 을 한 계정에 함께 둘 수 있다.
                  카드는 보안 탭이 이미 쓰는 조각만 재사용한다(새 시각 언어 없음). */}
              {loginMethods && (
                <Card testId="security-login-methods-card">
                  <div className="admin-section-label">{labels.security.loginMethods}</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                    <div className="msc-row">
                      <div>
                        <div className="msc-row-title">{labels.security.loginMethodPassword}</div>
                        <div className="msc-row-sub" data-testid="login-method-password-state">
                          {loginMethods.password
                            ? labels.security.loginMethodPasswordSet
                            : labels.security.loginMethodPasswordUnset}
                        </div>
                      </div>
                    </div>
                    <div className="msc-row">
                      <div>
                        <div className="msc-row-title">{labels.security.loginMethodGoogle}</div>
                        <div className="msc-row-sub" data-testid="login-method-google-state">
                          {loginMethods.google && loginMethods.google.linked
                            ? loginMethods.google.email
                            : labels.security.loginMethodGoogleUnlinked}
                        </div>
                      </div>
                      {loginMethods.google && loginMethods.google.linked ? (
                        <button
                          type="button"
                          className="admin-notif-btn is-danger-soft is-sm"
                          disabled={loginMethodsState.busy}
                          onClick={() => onDisconnectGoogleLogin && onDisconnectGoogleLogin()}
                          data-testid="login-method-google-disconnect"
                        >
                          {loginMethodsState.busy
                            ? labels.security.loginMethodBusy
                            : labels.security.loginMethodDisconnect}
                        </button>
                      ) : (
                        <Button
                          variant="secondary"
                          size="sm"
                          className="admin-notif-btn"
                          disabled={loginMethodsState.busy}
                          onClick={() => onConnectGoogleLogin && onConnectGoogleLogin()}
                          data-testid="login-method-google-connect"
                        >
                          {loginMethodsState.busy
                            ? labels.security.loginMethodBusy
                            : labels.security.loginMethodConnect}
                        </Button>
                      )}
                    </div>
                  </div>
                  {loginMethodsState.notice && (
                    <p className="msc-row-sub" data-testid="login-method-notice" style={{ marginTop: 10 }}>
                      {loginMethodsState.notice}
                    </p>
                  )}
                  {/* 실패는 여기서 끝낸다 — 전역 에러 페이지로 튕기면 화면이 통째로 날아간다. */}
                  {loginMethodsState.error && (
                    <p className="msc-input-error" data-testid="login-method-error" style={{ marginTop: 10 }}>
                      {loginMethodsState.error}
                    </p>
                  )}
                </Card>
              )}

              {!needsCurrentPw && onRequestPasswordSetupLink ? (
              <Card testId="security-password-card">
                <div className="admin-section-label">{labels.security.setPassword}</div>
                <p className="msc-row-sub" data-testid="pw-set-hint" style={{ marginBottom: 10 }}>
                  {labels.security.setPasswordViaEmailHint}
                </p>
                {passwordSetupLinkState.sent && (
                  <p className="msc-row-sub" role="status" data-testid="pw-setup-link-sent">
                    {labels.security.setupLinkSent}
                  </p>
                )}
                {passwordSetupLinkState.error && (
                  <p className="msc-input-error" data-testid="pw-setup-link-error">
                    {passwordSetupLinkState.error}
                  </p>
                )}
                <button
                  type="button"
                  className="msc-save-btn"
                  style={{ marginTop: 12, padding: '10px 0', fontSize: 13 }}
                  disabled={passwordSetupLinkState.sending}
                  onClick={() => onRequestPasswordSetupLink()}
                  data-testid="pw-setup-link-btn"
                >
                  {passwordSetupLinkState.sending
                    ? labels.security.sendingSetupLink
                    : labels.security.sendSetupLink}
                </button>
              </Card>
              ) : (
              <Card testId="security-password-card">
                <div className="admin-section-label">
                  {needsCurrentPw ? labels.security.changePassword : labels.security.setPassword}
                </div>
                {!needsCurrentPw && (
                  <p className="msc-row-sub" data-testid="pw-set-hint" style={{ marginBottom: 10 }}>
                    {labels.security.setPasswordHint}
                  </p>
                )}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {needsCurrentPw && (
                    <Field label={labels.security.currentPassword}>
                      <PasswordInput
                        className="admin-emp-input"
                        value={currentPw}
                        onChange={(e) => setCurrentPw(e.target.value)}
                        placeholder={labels.security.currentPwPlaceholder}
                        aria-label={labels.security.currentPassword}
                      />
                    </Field>
                  )}
                  <Field
                    label={labels.security.newPassword}
                    hint={labels.security.newPwHint}
                    error={newPwError || (newPw === sentPw ? passwordState.newPasswordError : null)}
                    errorTestId="pw-policy"
                  >
                    <PasswordInput
                      className="admin-emp-input"
                      value={newPw}
                      onChange={(e) => setNewPw(e.target.value)}
                      placeholder={labels.security.newPwPlaceholder}
                      aria-label={labels.security.newPassword}
                    />
                  </Field>
                  <Field
                    label={labels.security.confirmPassword}
                    error={confirmPw && newPw !== confirmPw ? labels.security.pwMismatch : null}
                    errorTestId="pw-mismatch"
                  >
                    <PasswordInput
                      className="admin-emp-input"
                      value={confirmPw}
                      onChange={(e) => setConfirmPw(e.target.value)}
                      placeholder={labels.security.confirmPwPlaceholder}
                      aria-label={labels.security.confirmPassword}
                    />
                  </Field>
                </div>
                {passwordState.error && (
                  <p className="msc-input-error" data-testid="pw-error">
                    {passwordState.error}
                  </p>
                )}
                {/* 잠김 — 해제 경로 [비밀번호 재설정 메일 받기] (my-settings-spec §8-A «표시» · pivit-work PW-682). 앱이 버튼을 준다. */}
                {passwordState.lockAction && (
                  <div style={{ marginTop: 'var(--spacing-md)' }} data-testid="pw-lock-action">
                    {passwordState.lockAction}
                  </div>
                )}
                <button
                  type="button"
                  className={`msc-save-btn${passwordState.saved ? ' is-saved' : ''}`}
                  style={{ marginTop: 12, padding: '10px 0', fontSize: 13 }}
                  disabled={!pwReady || passwordState.saving || !!passwordState.lockAction}
                  onClick={() => {
                    setSentPw(newPw);
                    onChangePassword?.({
                      // 최초 설정에는 보낼 현재 비밀번호가 없다 — 빈 문자열을 보내면
                      // 서버가 "현재 비밀번호가 올바르지 않습니다" 로 거절한다.
                      currentPassword: needsCurrentPw ? currentPw : undefined,
                      newPassword: newPw,
                    });
                  }}
                  data-testid="pw-save-btn"
                >
                  {passwordState.saving
                    ? labels.security.pwSaving
                    : passwordState.saved
                      ? needsCurrentPw
                        ? labels.security.pwSaved
                        : labels.security.pwSetSaved
                      : needsCurrentPw
                        ? labels.security.pwSave
                        : labels.security.pwSet}
                </button>
              </Card>
              )}

              {securityTwoFactorSlot && (
                <Card testId="security-two-factor-card">{securityTwoFactorSlot}</Card>
              )}

              <Card testId="security-sessions-card">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: onEndAllSessions ? 4 : 8 }}>
                  <div className="admin-section-label" style={{ flex: 1, marginBottom: 0 }}>
                    {labels.security.activeSessions}
                  </div>
                  {onEndAllSessions && (
                    <button
                      type="button"
                      className="admin-notif-btn is-danger-soft is-sm"
                      onClick={() => onEndAllSessions()}
                      disabled={endAllSessionsBusy}
                      data-testid="end-all-sessions-btn"
                    >
                      {labels.security.endAllSessions}
                    </button>
                  )}
                </div>
                {/* 확인 창이 없으므로 누르기 전에 범위를 알리는 자리가 이 한 줄뿐이다(spec §8.3). */}
                {onEndAllSessions && (
                  <p className="msc-row-sub" data-testid="end-all-sessions-hint" style={{ margin: '0 0 12px' }}>
                    {labels.security.endAllSessionsHint}
                    {/* 휴대폰 근태 앱 줄이 있을 때만 한 줄 더 — 안 넘기면 그대로(pivit-work PW-3814 · my-settings-spec §8-C). */}
                    {labels.security.endAllSessionsHintApp && (
                      <>
                        <br />
                        {labels.security.endAllSessionsHintApp}
                      </>
                    )}
                  </p>
                )}
                {sessions.length === 0 ? (
                  <div className="msc-empty-state" data-testid="sessions-empty">
                    {labels.security.sessionsEmpty}
                  </div>
                ) : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
                    {sessions.map((s) => (
                      <div key={s.id} className={`msc-session-row${s.current ? ' is-current' : ''}`}>
                        <div style={{ flex: 1 }}>
                          <div className="msc-notif-label">
                            {s.device}
                            {s.current && (
                              <StatusBadge className="msc-vis-badge is-brand" style={{ marginLeft: 7 }}>
                                {labels.security.sessionCurrent}
                              </StatusBadge>
                            )}
                          </div>
                          <div className="msc-notif-sub">{s.meta}</div>
                        </div>
                        {!s.current && onEndSession && (
                          <Button
                            variant="secondary"
                            size="sm"
                            className="admin-notif-btn"
                            onClick={() => onEndSession(s.id)}
                          >
                            {labels.security.endSession}
                          </Button>
                        )}
                      </div>
                    ))}
                    {/* 위치 안내 한 줄 + 자료 출처 (PW-680). 도시는 접속 주소로 추정해 회사망·VPN 에서
                        틀릴 수 있다 — 모르는 접속으로 오해하지 않게 카드 안에 적는다. */}
                    {(labels.security.sessionsLocationNote || sessionsLocationCredit) && (
                      <p className="msc-row-sub" data-testid="sessions-location-note" style={{ margin: '2px 0 0' }}>
                        {labels.security.sessionsLocationNote}
                        {labels.security.sessionsLocationNote && sessionsLocationCredit && ' · '}
                        {sessionsLocationCredit && (
                          <a
                            href={sessionsLocationCredit.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            style={{ color: 'inherit', textDecoration: 'underline' }}
                            data-testid="sessions-location-credit"
                          >
                            {sessionsLocationCredit.label}
                          </a>
                        )}
                      </p>
                    )}
                  </div>
                )}
              </Card>

              {/* 로그아웃 — 현재 세션만 종료(§8.4). '모든 세션 종료'(이 기기를 뺀 다른 기기 전부)와 구분해 빨강 강조. */}
              <Card testId="security-logout-card">
                <div className="msc-row">
                  <div>
                    <div className="msc-row-title">{labels.security.logout}</div>
                    <div className="msc-row-sub">{labels.security.logoutDesc}</div>
                  </div>
                  <button
                    type="button"
                    className="admin-notif-btn is-danger-soft is-sm"
                    onClick={() => onLogout && onLogout()}
                    data-testid="logout-btn"
                  >
                    {labels.security.logout}
                  </button>
                </div>
                {logoutError && (
                  <p className="msc-input-error" data-testid="logout-error" style={{ marginTop: 10 }}>
                    {logoutError}
                  </p>
                )}
              </Card>
            </>
          )}
        </div>
      </div>

      {/* ── 사진 업로드 모달 — 공용 창 틀(ModalShell)이 body 로 포털해 사이드바·헤더 위에 띄운다 ── */}
      {uploadOpen && typeof document !== 'undefined' && (
        <ModalShell
          title={labels.upload.title}
          titleId="msc-upload-title"
          closeLabel="close"
          onClose={closeUpload}
          className="msc-upload-shell"
          overlayTestId="photo-upload-modal"
          footer={
            <>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-secondary"
                onClick={closeUpload}
              >
                {labels.upload.cancel}
              </button>
              <button
                type="button"
                className="tl-group-modal-btn tl-group-modal-btn-primary"
                disabled={!pendingFile}
                onClick={confirmUpload}
                data-testid="photo-upload-confirm"
              >
                {pendingFile ? labels.upload.confirm : labels.upload.confirmEmpty}
              </button>
            </>
          }
        >
          <label
            className={`msc-upload-drop${uploadDrag ? ' is-drag' : ''}${uploadPreview ? ' has-preview' : ''}`}
            onDragOver={(e) => {
              e.preventDefault();
              setUploadDrag(true);
            }}
            onDragLeave={() => setUploadDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setUploadDrag(false);
              handleFile(e.dataTransfer.files[0]);
            }}
          >
            {uploadPreview ? (
              <>
                <img src={uploadPreview} alt="" className="msc-upload-preview" />
                <span className="msc-upload-again">{labels.upload.changeFile}</span>
              </>
            ) : (
              <>
                <FolderIcon size={36} />
                <span className="msc-upload-title">{labels.upload.dropTitle}</span>
                <span className="msc-upload-sub">{labels.upload.dropSub}</span>
              </>
            )}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              data-testid="photo-file-input"
              onChange={(e) => handleFile(e.target.files[0])}
            />
          </label>
        </ModalShell>
      )}
    </div>
  );
}

/** 공개 범위 탭과 본인 공개 카드 창이 같은 부품을 쓴다(PW-1474). */
export function VisibilitySettingsContent({ labels, visibilityGroups = [], visibilityError, onToggleVisibility }) {
  return <>
              <Banner testId="visibility-banner">{labels.visibility.banner}</Banner>
              {visibilityError && (
                <div className="msc-input-error" data-testid="visibility-error">
                  {visibilityError}
                </div>
              )}
              {visibilityGroups.map((group) => (
                <Card key={group.key} className={`is-${group.tone || 'brand'}`} testId={`visibility-group-${group.key}`}>
                  <div className="msc-vis-header">
                    {group.icon && <span className="msc-vis-icon">{group.icon}</span>}
                    <div style={{ flex: 1 }}>
                      <div className="msc-vis-group-title">{group.title}</div>
                      <div className="msc-vis-group-desc">{group.desc}</div>
                    </div>
                  </div>
                  <div className="msc-vis-items msc-vis-selection">
                    {group.items.map((item) => (
                      <div key={item.key} className="msc-row msc-vis-selection-row" data-testid={`visibility-item-${item.key}`}>
                        {/* item.sub 가 있으면 라벨 아래 보조 문구를 둔다. 값이 없어 켤 수 없는
                            항목(item.disabled)을 목록에서 지우지 않고 이유를 남기기 위한 슬롯. */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <span className="msc-row-label">{item.label}</span>
                          {item.sub && <div className="msc-notif-sub">{item.sub}</div>}
                        </div>
                        {group.locked ? (
                          <StatusBadge look="text" className={`msc-vis-badge is-${group.tone || 'brand'}`}>{group.badgeLabel}</StatusBadge>
                        ) : (
                          <Switch
                            checked={Boolean(item.on)}
                            onChange={(next) => onToggleVisibility && onToggleVisibility(item.key, next)}
                            label={item.label}
                            disabled={Boolean(item.disabled)}
                          />
                        )}
                      </div>
                    ))}
                  </div>
                </Card>
              ))}
  </>;
}
