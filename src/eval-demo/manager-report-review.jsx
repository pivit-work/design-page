import { EvalTeamReportReviewCanvas } from '../components';

/**
 * 평가 데모 — 묶음 C 「팀 평가 관리 › 리포트 검수」(team-report-review). manager.jsx 가 합친다.
 * 원본 design-agent `screens/eval/team-report-review.html` · PLAN.md §3-C. 이름·등급·문구는 원본 그대로.
 * 상태: pending(기본 · 최현우) | grade-adjusted(박민준) | approved | returned | sent | calib-off | bulk-partial | bulk-none | bulk-failed
 * 창: approve(리포트 승인 — 최종 코멘트)
 */

const M1 = {
  memberId: 'm1',
  name: '박민준',
  role: 'Backend Engineer',
  gradeLabel: '미흡',
  gradeTone: 'danger',
  gradeAdjusted: true,
  aiGenerated: true,
  leaderComment: '이번 기간 수고 많았습니다. 다음 분기 목표를 함께 구체화해 더 좋은 결과를 만들어봅시다.',
  sections: [
    { label: '종합 평가 요약', text: '이번 반기 API 성능 개선 프로젝트를 단독 주도해 응답시간을 크게 단축하고, 결제 모듈의 동시성 이슈를 사전에 해소했습니다. OKR 달성률 82%로 목표를 안정적으로 달성했습니다.' },
    { label: '역량 평가', text: '코드 리뷰 단계에서 엣지케이스·동시성 문제를 선제적으로 식별하는 실행력이 강점입니다. 협업 시 소통은 원활하나 API 스펙 문서화 속도를 높일 여지가 있습니다.' },
    { label: '성장 방향', text: '시니어(리드) 전환을 위한 설계 리드십 확대가 다음 과제입니다. 안정적인 딜리버리를 바탕으로 리드 역할 확대를 검토할 시점입니다.' },
  ],
};
const M2 = {
  memberId: 'm2',
  name: '최현우',
  role: 'Backend Engineer',
  gradeLabel: '탁월',
  gradeTone: 'success',
  aiGenerated: true,
  leaderComment: '이번 반기 기대 이상의 성과를 달성했습니다. 다음 분기에는 리드 역할로 전환하여 팀 성장에도 기여해주길 기대합니다.',
  sections: [
    { label: '종합 평가 요약', text: 'pgvector 최적화로 검색 응답시간을 3.2배 개선하고, Whisper 파이프라인 배치 처리량을 2배 향상시켜 KR1·KR2를 초과 달성했습니다. API 문서 자동화로 팀 온보딩 효율도 크게 높였습니다.' },
    { label: '역량 평가', text: '높은 자기주도성과 기술적 실행력으로 복잡한 최적화 과제를 체계적으로 해결했습니다. 협업 시 명확한 소통과 문서화로 팀 생산성에 기여했습니다.' },
    { label: '성장 방향', text: '리드 역할로의 전환 준비가 되어 있습니다. 다음 분기에는 주니어 멘토링과 팀 기술 방향 설정에 기여하는 역할을 부여할 예정입니다.' },
  ],
};
const M3 = { memberId: 'm3', name: '정다은', role: 'Data Analyst', gradeLabel: '탁월', gradeTone: 'success', sections: [] };
const M4 = { memberId: 'm4', name: '이준혁', role: 'Frontend Engineer', gradeLabel: '충족', gradeTone: 'neutral', sections: [] };

/** 상태마다 최현우(m2)·이준혁(m4) 줄의 상태 · 켜 둔 체크 · 표 위 결과 한 줄 · 재작업 안내 유무(noRework) — 원본 data-only 그대로. */
const VARIANTS = {
  default: { m2: 'pending' },
  'grade-adjusted': { m2: 'pending', selected: 'm1' },
  approved: { m2: 'approved' },
  returned: { m2: 'returned' },
  sent: { m2: 'sent' },
  'calib-off': { m2: 'pending', noRework: true },
  'bulk-partial': {
    m2: 'approved',
    m4: 'approved',
    checked: ['m1', 'm3'],
    bulk: { tone: 'success', text: '2명을 승인했습니다. 2명은 하나씩 승인해 주세요 — 박민준, 정다은' },
    noRework: true,
  },
  'bulk-none': {
    m2: 'pending',
    checked: ['m1', 'm3'],
    bulk: { tone: 'neutral', text: '승인한 사람이 없습니다. 2명은 하나씩 승인해 주세요 — 박민준, 정다은' },
    noRework: true,
  },
  'bulk-failed': {
    m2: 'approved',
    checked: ['m4'],
    bulk: { tone: 'error', text: '1명을 승인했습니다. 1명은 승인하지 못했습니다 — 다시 시도해 주세요' },
    noRework: true,
  },
};

const noop = () => Promise.resolve();

export const REPORT_REVIEW_VIEWS = {
  'team-report-review': {
    knobs: [
      {
        key: 'teamReportReview',
        label: '리포트 검수',
        options: [
          { value: 'default', label: '검수 대기 (최현우)' },
          { value: 'grade-adjusted', label: '등급 조정됨 (박민준)' },
          { value: 'approved', label: '승인 완료' },
          { value: 'returned', label: '리더 반려' },
          { value: 'sent', label: '발송 완료' },
          { value: 'calib-off', label: '캘리브레이션 끈 사이클' },
          { value: 'bulk-partial', label: '일괄 승인 — 일부' },
          { value: 'bulk-none', label: '일괄 승인 — 0명' },
          { value: 'bulk-failed', label: '일괄 승인 — 실패' },
        ],
      },
      {
        key: 'modal_teamReportReview',
        label: '리포트 검수 창',
        options: [
          { value: 'default', label: '닫힘' },
          { value: 'approve', label: '리포트 승인' },
        ],
      },
    ],
    render: ({ k }) => {
      const state = k.teamReportReview || 'default';
      const v = VARIANTS[state] ?? VARIANTS.default;
      const rows = [
        { ...M1, status: 'pending' },
        { ...M2, status: v.m2 },
        { ...M3, status: 'pending' },
        { ...M4, status: v.m4 ?? 'pending' },
      ];
      const selected = v.selected ?? 'm2';
      return (
        // 상태·창이 바뀌면 처음 값(고른 사람·체크·창)을 다시 받도록 새로 세운다
        <EvalTeamReportReviewCanvas
          key={`${state}:${k.modal_teamReportReview}`}
          viewer={{ name: '민현식', title: 'Engineering Manager', roleLabel: '평가자 (리더)' }}
          rows={rows}
          initialSelectedId={selected}
          initialCheckedIds={v.checked ?? []}
          initialApproveId={k.modal_teamReportReview === 'approve' ? selected : null}
          calibrationConfirmed={!v.noRework}
          bulkResult={v.bulk ?? null}
          onApproveSelected={noop}
          onApprove={noop}
          onRequestEdit={noop}
          onPolishComment={() =>
            Promise.resolve({ changed: true, text: '다듬은 데모 문구입니다.', sources: ['OKR', '셀프 리뷰'] })
          }
        />
      );
    },
  },
};
