import { MEMBER_VIEWS } from './member.jsx';
import { MANAGER_VIEWS } from './manager.jsx';
import { ADMIN_CYCLE_VIEWS } from './admin-cycle.jsx';
import { ADMIN_OPS_VIEWS } from './admin-ops.jsx';
import { FEEDBACK_VIEWS } from './feedback.jsx';

/**
 * 평가 데모 화면 등록부 — 화면 id(원본 파일 이름) → { knobs?, render(ctx) }.
 * 묶음마다 파일을 나눠 서로 겹치지 않게 고친다:
 *   member.jsx   — 묶음 A·B (내 평가 홈 · 셀프 · 동료 · 상향 · 내 리포트 · 평가 제외 안내)
 *   manager.jsx  — 묶음 C (팀 평가 관리)
 *   admin-cycle.jsx — 묶음 D (사이클 목록 · 새 사이클 위자드 · 사이클 관리)
 *   admin-ops.jsx   — 묶음 E (리포트 검수 · 외부 데이터 · 템플릿 · 대시보드 · 캘리브레이션 워크스페이스)
 *   feedback.jsx — 묶음 F (수시 피드백)
 * 등록부에 없는 화면은 EvalPage 가 «아직 옮기지 않은 화면» 칸을 그린다.
 */
export const EVAL_VIEWS = { ...MEMBER_VIEWS, ...MANAGER_VIEWS, ...ADMIN_CYCLE_VIEWS, ...ADMIN_OPS_VIEWS, ...FEEDBACK_VIEWS };
