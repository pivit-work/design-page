/**
 * 평가 데모의 역할별 내비 — design-agent `screens/eval/eval-nav.js` 의 NAV 를 그대로 옮겼다.
 * 근거: pivit-specs `eval-app.jsx` 의 EVAL_VIEWS · design-agent `screens/eval/_plan/PLAN.md` §3-0 N1.
 *
 * 화면 id 는 원본 HTML 파일 이름(`my-home`, `team-status` …)이라 원본과 하나씩 맞대 볼 수 있다.
 * item: { label, view, tabs?: [{ label, view }], also?: [탭은 없지만 이 칸에 불을 켜는 화면] }
 * 배열 안의 배열 하나가 섹션(세그먼트 사이 구분선).
 */

const t = (label, view) => ({ label, view });

export const ME_TABS = [
  t('홈', 'my-home'),
  t('셀프 리뷰', 'self-review'),
  t('동료 리뷰어 지정', 'peer-nominate'),
  t('동료 리뷰', 'peer-review'),
  t('상향 리뷰', 'upward-review'),
  t('내 리포트', 'my-report'),
];
const TEAM_TABS = [
  t('평가 현황', 'team-status'),
  t('동료리뷰어 승인', 'peer-approval'),
  t('캘리브레이션 위원회', 'team-committee'),
  t('캘리브레이션 리포트', 'team-calib-report'),
  t('리포트 검수', 'team-report-review'),
];
const MANAGE_TABS = [
  t('진행 현황', 'cycle-manage-monitor'),
  t('평가지', 'cycle-manage-sheet'),
  t('단계별 일정', 'cycle-manage-schedule'),
  t('대상자', 'cycle-manage-targets'),
  t('캘리브레이션 위원회', 'cycle-manage-committee'),
  t('리포트', 'cycle-manage-report'),
];
const DASH_TABS = [
  t('전사 요약', 'dashboard-summary'),
  t('부서별 분석', 'dashboard-dept'),
  t('리더별 평가 패턴', 'dashboard-leader'),
  t('캘리브레이션 결과', 'dashboard-calib-result'),
  t('피평가자 통합 요약', 'dashboard-reviewee'),
  t('경영진 대시보드', 'dashboard-exec'),
];
const WIZARD = [1, 2, 3, 4, 5, 6].map((n) => `cycle-wizard-step${n}`);

const MY_HOME = { label: '내 평가 홈', view: 'my-home', tabs: ME_TABS, also: ['excluded'] };

export const EVAL_NAV = {
  member: {
    who: { name: '최현우', dept: 'Engineering', title: 'Backend Engineer' },
    regular: [[MY_HOME]],
    feedback: [[{ label: '내 피드백', view: 'feedback-me' }]],
  },
  manager: {
    who: { name: '민현식', dept: 'Engineering', title: 'Engineering Manager' },
    regular: [
      [MY_HOME],
      [{ label: '팀 평가 관리', view: 'team-status', tabs: TEAM_TABS, also: ['downward-review', 'peer-confirm', 'calibration-workspace'] }],
    ],
    feedback: [
      [{ label: '내 피드백', view: 'feedback-me' }],
      [
        {
          label: '팀 피드백',
          view: 'feedback-team',
          tabs: [t('팀 피드백', 'feedback-team'), t('받은 요청', 'feedback-team-inbox')],
          also: ['feedback-team-thread'],
        },
      ],
    ],
  },
  admin: {
    who: { name: '김지원', dept: 'HR', title: 'HR Manager' },
    regular: [
      [MY_HOME],
      [
        { label: '사이클 목록', view: 'cycle-list', also: WIZARD },
        { label: '사이클 관리', view: 'cycle-manage-monitor', tabs: MANAGE_TABS },
        { label: '리포트 검수', view: 'report-review' },
        { label: '외부 데이터', view: 'external-data' },
        { label: '템플릿 보관함', view: 'template-library' },
        { label: '성과평가 대시보드', view: 'dashboard-summary', tabs: DASH_TABS },
      ],
      [{ label: '캘리브레이션 워크스페이스', view: 'calibration-workspace' }],
    ],
    feedback: [[{ label: '내 피드백', view: 'feedback-me' }], [{ label: '피드백 관리', view: 'feedback-admin' }]],
  },
};

/** 역할마다 도메인의 첫 화면 — 어드민은 내 평가 홈이 줄 맨 앞이지만 첫 화면은 사이클 목록이다. */
export const EVAL_ENTRY = {
  member: { regular: 'my-home', feedback: 'feedback-me' },
  manager: { regular: 'my-home', feedback: 'feedback-me' },
  admin: { regular: 'cycle-list', feedback: 'feedback-admin' },
};

export const EVAL_ROLE_LABEL = { member: '구성원', manager: '매니저', admin: '어드민' };

// 설명(desc)은 넘기지 않는다 — design-agent 시안은 제목 옆에 도메인 설명을 쓰지 않는다
export const EVAL_DOMAINS = [
  { id: 'regular', label: '정기 평가' },
  { id: 'feedback', label: '수시 피드백' },
];

export function covers(item, view) {
  return item.view === view || (item.tabs || []).some((x) => x.view === view) || (item.also || []).includes(view);
}

/** 이 역할에서 화면이 어느 도메인·칸에 속하는지. 없으면 null */
export function locate(role, view) {
  const nav = EVAL_NAV[role];
  for (const domain of ['regular', 'feedback']) {
    for (const sec of nav[domain]) {
      for (const item of sec) if (covers(item, view)) return { domain, item };
    }
  }
  return null;
}

/** 「내 평가」 화면(구성원 여섯 탭 + 평가 제외 안내) — 사람 줄에 직함과 「구성원 (피평가자)」 딱지가 붙는다 */
export function isMine(view) {
  return ME_TABS.some((x) => x.view === view) || view === 'excluded';
}
