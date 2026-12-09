import { TEAM_STATUS_VIEWS } from './manager-status.jsx';
import { PEER_VIEWS } from './manager-peer.jsx';
import { DOWNWARD_VIEWS } from './manager-downward.jsx';
import { CALIB_VIEWS } from './manager-calib.jsx';
import { REPORT_REVIEW_VIEWS } from './manager-report-review.jsx';

/**
 * 평가 데모 — 묶음 C(매니저 「팀 평가 관리」) 화면 등록부. 형식은 member.jsx 와 같다.
 * 화면이 일곱이고 데모 값이 커서 조각 파일로 나눴다(manager-*.jsx). 원본 design-agent `screens/eval/` ·
 * PLAN.md §3-C.
 *   manager-status.jsx        — team-status (평가 현황)
 *   manager-peer.jsx          — peer-approval · peer-confirm (동료리뷰어 승인 · 확정)
 *   manager-downward.jsx      — downward-review (하향 리뷰 작성)
 *   manager-calib.jsx         — team-committee · team-calib-report (캘리브레이션 위원회 · 리포트)
 *   manager-report-review.jsx — team-report-review (리포트 검수)
 */
export const MANAGER_VIEWS = {
  ...TEAM_STATUS_VIEWS,
  ...PEER_VIEWS,
  ...DOWNWARD_VIEWS,
  ...CALIB_VIEWS,
  ...REPORT_REVIEW_VIEWS,
};
