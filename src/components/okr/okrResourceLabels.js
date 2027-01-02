/**
 * 내 리소스(리소스 투입) 화면의 문구 — 기본값은 지금 화면의 한국어 그대로다.
 *
 * 호스트가 `labels` 로 일부만 넘기면 나머지는 기본값으로 채운다(영어 화면 · PW-1171).
 * 값에 숫자·이름이 끼는 문구는 함수다 — 어순이 언어마다 달라 호스트가 통째로 만든다.
 *
 * 🔴 `status` 는 **표시 문구만** 바꾼다. 배지 색은 여전히 데이터의 한국어 상태값
 * (`여유`·`적정`·`쏠림`·`과부하`·`미입력`)으로 고른다 — 번역한 문자열로 색을 고르면 폴백으로 떨어진다.
 * 그 달 투입을 안 넣은 사람은 호스트가 `status: null` 로 준다 — 여기서 «미입력»으로 그린다(PW-4027).
 */
export const NOT_ENTERED = '미입력';

export const OKR_RESOURCE_DEFAULT_LABELS = {
  viewsAria: '리소스 투입 뷰',
  views: { my: '내 입력', team: '팀 현황', org: '조직 현황' },
  inputHint: '입력 가능',
  readOnlyHint: '조회 전용',
  status: { 여유: '여유', 적정: '적정', 쏠림: '쏠림', 과부하: '과부하', 미입력: '미입력' },
  managerComments: '매니저 코멘트',
  people: (n) => `${n}명`,
  my: {
    total: '투입 합계',
    items: '투입 항목',
    kr: '내 KR',
    status: '상태',
    aiEstimate: '스니핏 기반 추정',
    applyEstimates: '추정치 적용',
    estimateNote: '추정은 참고치입니다. 적용 후 슬라이더로 보정하고 저장해야 반영됩니다.',
    sliderAria: (name) => `${name} 투입 비율`,
    marker: '추정치',
    inputAria: (name) => `${name} 투입 비율 입력`,
    estimate: (pct) => `추정 ${pct}%`,
    estimateGap: '스니핏 기록과 차이 큼',
    removeAria: (name) => `${name} 삭제`,
    addTitle: '투입 항목 추가',
    confirmed: '확정',
    suggestTitle: '스니핏에 기록됐지만 목록에 없는 프로젝트',
    suggestChip: (name, pct) => `+ ${name} 추정 ${pct}%`,
    squadProjects: '스쿼드 프로젝트',
    personalOkr: '개인 OKR',
    // 저장 전 직접 추가 줄의 꼬리표 — 저장 뒤 호스트가 주는 직접 줄 꼬리표와 같은 글(PW-3830)
    customTag: '직접 입력',
    loadKrs: '내 KR 불러오기',
    // 목록을 펼친 뒤의 버튼 글 — 체크 아이콘과 함께 선다(Figma 17478:22466)
    loadedKrs: '내 KR 불러옴',
    add: '추가',
    // 패널에 아직 안 담은 KR 이 2개 이상일 때만 보이는 버튼 — 정책서 §6 «KR 전체 추가» (PW-3848)
    addAllKrs: '전체 추가',
    // 그 분기 KR 을 다 담아 패널이 빈 때 — TC-RES-KR-001 3단계 (PW-3848)
    krAllAdded: '모두 추가했습니다.',
    krNote: 'KR 정보는 개인 OKR에서 수동으로 불러온 항목입니다 (자동 동기화 없음). 스니핏 추정에는 포함되지 않습니다.',
    customTitle: '목록에 없는 프로젝트',
    customPlaceholder: '프로젝트 직접 입력 (20자 이내)',
    customAria: '프로젝트 직접 입력',
    customAdd: '직접 추가',
    customNote: '직접 추가한 프로젝트는 내 입력에만 표시되는 개인 항목이며, 스니핏 기반 추정에는 포함되지 않습니다.',
    // 직접 추가 검사 문구 — 리소스 정책서 §5-4.2 그대로 (PW-1498)
    customEmpty: '프로젝트명을 입력해 주세요.',
    customTooLong: '프로젝트명은 20자 이하로 입력해 주세요.',
    customDuplicate: '이미 같은 이름의 프로젝트가 있습니다.',
    // 「내 KR 불러오기」를 펼쳤는데 그 분기 KR 이 없을 때 — 정책서 §5-5.3 (PW-1498)
    krEmpty: (year, quarter) => `${year}년 Q${quarter}에 내 개인 OKR KR이 없습니다. 개인 OKR을 먼저 작성해 주세요.`,
    save: '저장',
    // 저장 응답을 기다리는 동안 [저장] 글 — 리소스 정책서 §7-2 «눌린 상태로 비활성» (PW-3830)
    saving: '저장하는 중…',
    overLimit: (max) => `허용 한도 초과: 한 달 합계는 ${max}%까지 저장할 수 있습니다.`,
    // 합계 100% 초과 경고 — 저장된 값이 아니라 입력 중인 합계로 그린다(리소스 정책서 §3 「100% 초과 경고 배너」 · PW-2214)
    overTotal: (total) => `합계 ${total}%로 100%를 넘었습니다`,
    // Total 카드 안 진행률 블록(Figma 17997:46304) — 조직도 스쿼드 카드의 팀원 리소스 구성 머리 줄과 같은 말.
    // gaugeOver · gaugeCapline 을 빈 값('' · false)으로 주면 그 글자를 그리지 않는다.
    gaugeTitle: '진행률',
    gaugeOver: (diff) => `초과 ${diff}%`,
    gaugeCapline: (sum, fte) => `캐파 합 ${sum}% • 약 ${fte}인분`,
    openProject: '프로젝트 상세 보기',
    // 저장 전에 새로 담은 프로젝트 줄 이름의 말풍선 — 리소스 정책서 v1.33 §6 「프로젝트 칩 클릭」 그대로 (PW-2321)
    openAfterSave: '저장한 뒤에 원장을 열 수 있습니다',
    readOnlyNotice: (month) => `${month}은 끝난 달입니다. 입력한 값은 볼 수만 있고 고칠 수 없습니다. 매니저 코멘트와 답글은 남길 수 있습니다.`,
    readOnlyEmpty: '이 달에 입력한 기록이 없습니다.',
    // 이번 달 0건 — 추가 카드는 그대로 두고 안내만 더한다(okr-policy E 표 · 시안 okr-app.jsx · PW-1502).
    emptyNotice: '아직 투입 항목이 없습니다. 아래에서 스쿼드 프로젝트를 추가하거나 내 KR을 불러오세요.',
    replyPlaceholder: '답글을 달아주세요.',
    replyAria: '답글 입력',
    replySubmit: '답글달기',
    reply: '답글 달기',
    me: '나',
  },
  team: {
    openProject: '프로젝트 상세 보기',
    // 원장을 열 수 없는 칩의 말풍선 — 원장 정책서 v1.8 §3 「팀 현황」 그대로 (PW-2321)
    cannotOpenProject: '원장은 내 스쿼드나 내 조직이 리드인 스쿼드의 프로젝트만 열 수 있습니다',
    total: '팀원 총원',
    relaxed: '여유',
    focused: '몰입',
    overloaded: '과부하',
    items: (n) => `항목 ${n}`,
    comments: (n) => `코멘트 ${n}`,
    toggleAria: (name, open) => `${name} 코멘트 ${open ? '접기' : '펼치기'}`,
    commentAria: (name) => `${name} 코멘트 입력`,
    commentSubmit: '코멘트 남기기',
    me: '나',
  },
  org: {
    total: '조직 인원',
    avg: '평균 투입',
    overloaded: '과부하 인원',
    missing: '미입력',
    teamTag: '팀',
    lead: (name) => `리드 ${name}`,
    size: (n) => `인원 ${n}`,
    entered: (n) => `입력 ${n}`,
    avgMeta: (pct) => `평균 투입 ${pct}%`,
    openTeamAria: (name) => `${name} 조직 현황 보기`,
    directs: '직속 구성원',
    members: '구성원',
    empty: '하위 조직과 직속 구성원이 없습니다.',
    modalHeadcount: (n) => `조직 인원 ${n}명`,
  },
};

const isObj = (v) => v != null && typeof v === 'object' && !Array.isArray(v);

/** 넘겨받은 문구를 기본값 위에 한 단계씩 겹친다. 빈 값은 기본값을 지우지 않는다. */
export function mergeOkrResourceLabels(provided, base = OKR_RESOURCE_DEFAULT_LABELS) {
  if (!isObj(provided)) return base;
  const out = { ...base };
  for (const [k, v] of Object.entries(provided)) {
    if (v == null) continue;
    out[k] = isObj(v) && isObj(base[k]) ? mergeOkrResourceLabels(v, base[k]) : v;
  }
  return out;
}

/** 상태값 → 보이는 글자. 모르는 값은 그대로 둔다. */
export function statusLabel(status, labels = OKR_RESOURCE_DEFAULT_LABELS) {
  const key = status ?? NOT_ENTERED;
  return labels.status?.[key] ?? key;
}
