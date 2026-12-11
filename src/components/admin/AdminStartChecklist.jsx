import Card from './Card.jsx';
import SectionLabel from './SectionLabel.jsx';
import LinkButton from './LinkButton.jsx';
import Button from '../shared/Button.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { CheckGlyph } from '../shared/lineIcons.jsx';
import Skeleton from '../shared/Skeleton.jsx';

/**
 * 어드민 개요 «시작 점검» 카드 (pivit-work PW-3471 · 기획 admin-spec.md §2.7 · 시안 admin-app.jsx StartChecklist).
 *
 * 개요의 다른 카드와 같은 부품만 조합한다 — 카드 틀 `Card` · 제목 `SectionLabel` · 이동 버튼 `LinkButton` ·
 * 알약 `StatusBadge admin-pill`(accent — 경고가 아니라 우리 서비스가 붙인 표시). 점선 원은 팀원 현황 «휴가» 점과 같은 표시.
 * 앰버 · 빨강을 쓰지 않는다 — 남은 단계는 경고가 아니라 할 일이다(§2.7 «모양»).
 *
 * 무엇이 끝났는지는 소비자가 정해 넘긴다(그 화면에 이미 있는 수를 그대로 쓴다). 카드는 받은 대로 그린다.
 *
 * @param {'loading'|'error'|'ready'} state
 * @param {Array<{
 *   key: string, name: string,
 *   status: 'confirm'|'done'|'left'|'failed',   // confirm = 끝남이 없는 «확인» 단계
 *   sub?: string,                                // 회색 보조 줄(남음 · 확인 · 못 불러옴)
 *   action?: string, onAction?: () => void,      // 오른쪽 «… →» 버튼
 *   pending?: boolean,                           // 버튼을 누른 뒤 기다리는 중
 *   leave?: boolean,                             // «휴가» 묶음 — 첫 줄 위에 소제목
 * }>} steps
 * @param {boolean} allDone 세는 단계가 모두 끝남 — 카드가 한 줄로 접힌다
 * @param {{ title: string, pill: string, hide: string, allDone: string, loadFailed: string, retry: string, leaveGroup: string }} labels
 * @param {import('react').ReactNode} [headAction] 머리 오른쪽, 알약과 [숨기기] 사이에 두는 동작 — 다 불러온 때만 그린다
 *   (pivit-work PW-3661 «AI와 함께 설정하기» · spec-onboarding §8.9 «여는 곳»). 한 줄로 접힌 카드에는 그리지 않는다.
 */
export default function AdminStartChecklist({ state, steps = [], allDone = false, labels, headAction, onHide, onRetry }) {
  const hideButton = (
    <Button variant="ghost" size="sm" onClick={onHide} data-testid="admin-start-checklist-hide">
      {labels.hide}
    </Button>
  );

  if (state === 'ready' && allDone) {
    return (
      <Card className="admin-start-check is-done">
        <div className="admin-start-check-done" data-testid="admin-start-checklist">
          <span className="admin-start-check-done-text">
            <span className="admin-start-check-mark is-done" aria-hidden="true"><CheckGlyph size={12} focusable="false" /></span>
            {labels.allDone}
          </span>
          {hideButton}
        </div>
      </Card>
    );
  }

  return (
    <Card className="admin-start-check">
      <div data-testid="admin-start-checklist" aria-busy={state === 'loading' || undefined}>
        <div className="admin-section-header">
          <SectionLabel>{labels.title}</SectionLabel>
          <div className="admin-start-check-head-right">
            {state === 'ready' && (
              <StatusBadge className="admin-pill" tone="accent" data-testid="admin-start-checklist-pill">
                {labels.pill}
              </StatusBadge>
            )}
            {state === 'ready' && headAction}
            {hideButton}
          </div>
        </div>

        {state === 'loading' && (
          <div className="admin-start-check-loading" data-testid="admin-start-checklist-loading">
            <Skeleton width="72%" height={12} radius="var(--radius-xxs)" />
            <Skeleton width="56%" height={12} radius="var(--radius-xxs)" />
            <Skeleton width="64%" height={12} radius="var(--radius-xxs)" />
          </div>
        )}

        {state === 'error' && (
          <div className="admin-start-check-failed" role="status" data-testid="admin-start-checklist-failed">
            <span>{labels.loadFailed}</span>
            <LinkButton onClick={onRetry} data-testid="admin-start-checklist-retry">{labels.retry}</LinkButton>
          </div>
        )}

        {state === 'ready' && (
          <ul className="admin-start-check-list">
            {steps.map((s, i) => {
              const firstLeave = s.leave && !(steps[i - 1] && steps[i - 1].leave);
              return (
                <li key={s.key} className={`admin-start-check-item${firstLeave ? ' is-group-start' : ''}`}>
                  {firstLeave && <div className="admin-start-check-group">{labels.leaveGroup}</div>}
                  <div className="admin-start-check-row" data-testid={`admin-start-checklist-step-${s.key}`} data-status={s.status}>
                    <span className={`admin-start-check-mark is-${s.status}`} aria-hidden="true">
                      {s.status === 'done' ? <CheckGlyph size={12} focusable="false" /> : null}
                    </span>
                    <div className="admin-start-check-text">
                      <div className={`admin-start-check-name${s.status === 'done' ? ' is-done' : ''}`}>{s.name}</div>
                      {s.status !== 'done' && s.sub && <div className="admin-start-check-sub">{s.sub}</div>}
                    </div>
                    {s.status !== 'done' && s.action && (
                      <LinkButton
                        onClick={s.onAction}
                        pending={!!s.pending}
                        data-testid={`admin-start-checklist-go-${s.key}`}
                      >
                        {s.action}
                      </LinkButton>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Card>
  );
}
