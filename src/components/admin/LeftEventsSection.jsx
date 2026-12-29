import { useState } from 'react';
import SectionLabel from './SectionLabel.jsx';
import Button from '../shared/Button.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';

const FIRST = 5;

/**
 * 구성원 상세 «남은 일정» — 퇴사자가 만들었고 아직 시작하지 않았으며 아무도 이어받지 않은 일정
 * (pivit-work PW-4119 · 퇴사 처리 정책 v1.71 §5-M). «퇴사 사유» 칸 아래.
 *
 * 줄 = «날짜 시각 (`반복` 딱지) · 제목» + 아래 «회의실 · 재직 참석자 N명» + [일정 열기]. 참석자가 아닌 어드민의
 * «바쁨» 일정(`hidden`)은 `바쁨`과 시간만 보이고 [삭제] 하나다. 5건까지 보이고 [더 보기]가 나머지를 다 펼친다. 0건이면 칸이 없다.
 *
 * 모양은 바로 위 «휴직 이력»(`MemberAbsenceHistorySection`)의 줄 · 불러오는 중 · 실패 + [다시 시도] 그대로다.
 * 글자는 호스트가 다 만들어 넘긴다. `onDelete` 를 안 넘기면 보기만 하는 사람(대표)이라 «바쁨» 줄에 버튼이 없다.
 *
 * @param {{ status: 'loading'|'error'|'ready', events?: Array<{ id: string, when: string, title: string,
 *   detail?: string, recurring?: boolean, hidden?: boolean }> }} [props.state]
 */
export default function LeftEventsSection({ state, onRetry, onOpen, onDelete, labels }) {
  const L = labels || {};
  const [expanded, setExpanded] = useState(false);
  const events = state?.events ?? [];
  if (!state || (state.status === 'ready' && events.length === 0)) return null;

  let body;
  if (state.status === 'error') {
    body = (
      <Stack gap="sm" testId="left-events-error">
        <span className="admin-emp-status-date-note is-error" role="alert">{L.loadError}</span>
        <div>
          <Button variant="ghost" size="sm" onClick={onRetry} data-testid="left-events-retry">{L.retry}</Button>
        </div>
      </Stack>
    );
  } else if (state.status === 'loading') {
    body = <div className="admin-emp-status-date-note" data-testid="left-events-loading">{L.loading}</div>;
  } else {
    body = (
      <Stack gap="sm" testId="left-events-list">
        {(expanded ? events : events.slice(0, FIRST)).map((e) => (
          <div key={e.id} className="admin-emp-manager-readonly admin-emp-absence-row" data-testid={`left-event-${e.id}`}>
            <span className="admin-emp-ceo-text admin-emp-perf-text">
              <span className="admin-emp-manager-name">
                {e.when}
                {e.recurring && (
                  <>
                    {' '}
                    <StatusBadge className="admin-pill" tone="neutral">{L.recurring}</StatusBadge>
                  </>
                )}
                {` · ${e.title}`}
              </span>
              {e.detail && <span className="admin-emp-manager-note">{e.detail}</span>}
            </span>
            {(!e.hidden || onDelete) && (
              <span className="admin-emp-section-head-actions admin-emp-perf-side">
                {e.hidden ? (
                  <Button variant="danger-ghost" size="sm" onClick={() => onDelete(e.id)} data-testid={`left-event-${e.id}-delete`}>
                    {L.remove}
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" onClick={() => onOpen(e.id)} data-testid={`left-event-${e.id}-open`}>
                    {L.open}
                  </Button>
                )}
              </span>
            )}
          </div>
        ))}
        {!expanded && events.length > FIRST && (
          <LoadMoreButton label={L.more} onClick={() => setExpanded(true)} testId="left-events-more" />
        )}
      </Stack>
    );
  }
  return (
    <div data-testid="left-events">
      <SectionLabel>
        <span className="admin-emp-archived-head">
          {L.section}
          {L.badge && <StatusBadge tone="neutral" className="admin-pill">{L.badge}</StatusBadge>}
        </span>
      </SectionLabel>
      {body}
    </div>
  );
}
