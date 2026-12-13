/** 창 안 문구 — 앱은 `detail.labels` 로 번역을 넘긴다. 없으면 이 한국어를 쓴다. */
export const KR_UPDATE_DEFAULT_LABELS = {
  comment: '근거 코멘트 (선택)',
  commentPlaceholder: '이번 업데이트의 근거를 간단히 적어주세요 (선택)',
  commentCount: (n, max) => `${n}/${max}`,
  notifyManager: (name) => `저장 시 @${name}에게 알림이 발송됩니다`,
  historyToggle: (n) => `이력 보기 (${n})`,
  historyLoading: '이력을 불러오는 중…',
  historyFailed: '이력을 불러오지 못했어요',
  // 창 머리·발 줄·AI 초안 줄 (PW-2415 — 종전엔 창 안에 박혀 있어 영어 화면에도 한국어로 남았다)
  subtitle: (krLabel) => `${krLabel}: 달성률 업데이트`,
  close: '취소',
  cancel: '취소',
  submit: '확정',
  aiDraft: 'AI 초안',
  aiCaption: '집계결과',
  apply: '적용',
  // «완료 여부» KR 고르기 (okr-policy §4.2 · pivit-work PW-3791)
  binaryNotDone: '미완',
  binaryDone: '완료',
  binaryAria: '완료 여부',
  // 팀원 기여도 배분 칸 (PW-2529 · okr-policy §4.4.4)
  contribTitle: '팀원 기여도 배분 (선택 · 합계 100%)',
  contribUnassigned: '미배분',
  contribEmpty: '아직 기여도가 배분되지 않았습니다. 아래에서 기여 팀원을 추가하세요.',
  contribAdd: '+ 기여 팀원 추가…',
  contribEven: '균등 배분',
  contribSumWarn: (n) => `기여도 합계가 100%가 되어야 저장됩니다 (현재 ${n}%).`,
  contribPctLabel: (name) => `${name} 기여도 (%)`,
  contribRemove: (name) => `${name} 빼기`,
};
