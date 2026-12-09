import React from 'react';
import Button from '../shared/Button.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import TextArea from '../shared/TextArea.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { ChevronRightGlyph } from '../shared/lineIcons.jsx';

/** 배지 생김새 — 발령 이력 배지 그대로(screen-org-change-approval.policy.md §9 · pivit-work PW-2597 11-19 리뷰) */
const BADGE_LOOK = { success: 'is-green', warning: 'is-amber', danger: 'is-red', neutral: 'is-gray' };
const badgeClass = (tone) => `admin-snap-type-badge ${BADGE_LOOK[tone] ?? 'is-gray'}`;
import { SkeletonList } from '../shared/Skeleton.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import { IconAlert } from '../admin/employeesIcons.jsx';

/**
 * 조직 변경 승인 — 승인자 화면 (PW-2597 · screen-org-change-approval.policy.md).
 *
 * 그리기만 한다. 글은 전부 앱이 지어(t()) 넘긴다 — 상태 · 버튼 이름 · 처리 결과 줄. 생김새의 원본은
 * `org-change-approval.css` 머리 주석의 대응표(고객지원 머리 · 리마인더 발송 기록 카드 · 발령 이력 사유 상자).
 *
 * props
 * - labels: { title, subtitle, pendingTitle, doneTitle, emptyTitle, emptyDesc, nonePending, loadError, retry, reasonLabel, reasonPlaceholder, notMine }
 * - state: 'loading' | 'error' | 'ready'
 * - notMine: 링크로 연 요청이 내 것이 아님 — 그 자리에 문구만(내용 없음)
 * - pending · done: 카드 목록 (아래 Card)
 * Card: { id, open, title, meta, badge: { text, tone }, count?, badges?, lines: Line[], reason?, result?, error?, warning?,
 *         rejecting, reasonValue, reasonInvalid, actions: [{ key, label, variant, disabled, pending, testId }] }
 * Line: { id, title, notes: string[], people?: string[], moreLabel?, rejectLabel?, rejectChecked?, rejectDisabled?, rejected?, closedText? }
 *   peopleGroups?: [{ note, people: string[] }] — 머리 하나 아래 목록 여럿(글 한 줄 + 목록 · 줄 글 · 목록과 같은 모양 · pivit-work PW-3596)
 *   rejectDisabled — 결정 요청이 도는 동안 거절 체크를 잠근다(버튼과 함께 · pivit-work PW-3596)
 * closedBadge?: { text, tone } — 묶음 안에서 그 줄만 닫혔을 때 줄 머리 오른쪽 배지(«취소됨» — 흐림만으로는 까닭을 못 읽는다 · pivit-work PW-2597)
 * warning: string[] — 승인하지 못한 까닭 · 할 일(첫 줄은 굵게) · 앰버 경고 띠(warningBg). 다시 눌러도 같은 실패라 빨간 «다시 시도» 대신 쓴다
 *          (pivit-work PW-3016 · screen-org-change-approval.policy.md §3 «함께 바뀌는 값을 지금 넣을 수 없음»)
 * badges: [{ text, tone }] — 있으면 badge · count 대신 이 배지들을 나란히(처리함의 일부 승인 · 일부 거절 묶음 «승인 {A}명» · «거절 {R}명»)
 * 핸들러: onToggle(cardId) · onAction(cardId, key) · onReasonChange(cardId, text) · onToggleReject(cardId, lineId) ·
 *        onMore(cardId, lineId) · onRetry()
 */
export default function OrgChangeApprovalCanvas({
  labels = {},
  state = 'ready',
  notMine = false,
  pending = [],
  done = [],
  onToggle,
  onAction,
  onReasonChange,
  onToggleReject,
  onMore,
  onRetry,
}) {
  const header = (
    <div className="oca-header">
      <div className="oca-header-text">
        <h1 className="oca-title">{labels.title}</h1>
        <p className="oca-sub">{labels.subtitle}</p>
      </div>
    </div>
  );

  if (state === 'loading') {
    return (
      <main className="tl-page" data-testid="oca-page">
        {header}
        <div className="oca-body" data-testid="oca-loading">
          <SkeletonList count={2} height={88} gap={8} />
        </div>
      </main>
    );
  }
  if (state === 'error') {
    return (
      <main className="tl-page" data-testid="oca-page">
        {header}
        <div className="oca-body">
          <EmptyState
            title={labels.loadError}
            actions={
              <Button variant="secondary" onClick={() => onRetry?.()} data-testid="oca-retry">
                {labels.retry}
              </Button>
            }
          />
        </div>
      </main>
    );
  }
  const nothing = pending.length === 0 && done.length === 0;
  return (
    <main className="tl-page" data-testid="oca-page">
      {header}
      <div className="oca-body">
        {notMine && (
          <section className="oca-section" data-testid="oca-not-mine">
            <p className="oca-section-empty">{labels.notMine}</p>
          </section>
        )}
        {nothing && !notMine ? (
          <EmptyState title={labels.emptyTitle} description={labels.emptyDesc} data-testid="oca-empty" />
        ) : (
          <>
            <section className="oca-section" data-testid="oca-pending">
              <h2 className="oca-section-title">{labels.pendingTitle}</h2>
              {pending.length === 0 ? (
                <p className="oca-section-empty" data-testid="oca-none-pending">{labels.nonePending}</p>
              ) : (
                pending.map((card) => (
                  <RequestCard key={card.id} card={card} labels={labels}
                    onToggle={onToggle} onAction={onAction} onReasonChange={onReasonChange}
                    onToggleReject={onToggleReject} onMore={onMore} />
                ))
              )}
            </section>
            {done.length > 0 && (
              <section className="oca-section" data-testid="oca-done">
                <h2 className="oca-section-title">{labels.doneTitle}</h2>
                {done.map((card) => (
                  <RequestCard key={card.id} card={card} labels={labels}
                    onToggle={onToggle} onAction={onAction} onReasonChange={onReasonChange}
                    onToggleReject={onToggleReject} onMore={onMore} />
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}

function RequestCard({ card, labels, onToggle, onAction, onReasonChange, onToggleReject, onMore }) {
  const actions = card.actions ?? [];
  return (
    <div className="oca-card" data-testid={`oca-card-${card.id}`}>
      <Button className="oca-card-head" aria-expanded={!!card.open}
        onClick={() => onToggle?.(card.id)} data-testid={`oca-card-toggle-${card.id}`}>
        <span className="oca-card-title">{card.title}</span>
        {card.meta && <span className="oca-card-meta">{card.meta}</span>}
        {card.badges?.length ? (
          card.badges.map((b) => (
            <StatusBadge key={b.text} tone={b.tone} className={badgeClass(b.tone)}>{b.text}</StatusBadge>
          ))
        ) : (
          <>
            {card.badge && (
              <StatusBadge tone={card.badge.tone} className={badgeClass(card.badge.tone)}>{card.badge.text}</StatusBadge>
            )}
            {card.count && <span className="oca-card-meta">{card.count}</span>}
          </>
        )}
        <span className={`oca-card-chevron${card.open ? ' is-open' : ''}`} aria-hidden="true"><ChevronRightGlyph size={16} /></span>
      </Button>
      {card.open && (
        <div className="oca-card-body">
          {card.lines.map((line) => (
            <div key={line.id}
              className={`oca-line${line.rejected ? ' is-rejected' : ''}${line.closedText ? ' is-closed' : ''}`}
              data-testid={`oca-line-${line.id}`}>
              <div className="oca-line-head">
                <div className="oca-line-main">
                  <div className="oca-line-title">{line.title}</div>
                  {(line.peopleGroups ?? []).map((g, gi) => (
                    <div key={g.note} className="oca-line-group" data-testid={`oca-group-${line.id}-${gi}`}>
                      <div className="oca-line-note">{g.note}</div>
                      {g.people?.length > 0 && (
                        <ul className="oca-people">
                          {g.people.map((p) => <li key={p}>{p}</li>)}
                        </ul>
                      )}
                    </div>
                  ))}
                  {(line.notes ?? []).map((n) => (
                    <div key={n} className="oca-line-note">{n}</div>
                  ))}
                  {line.people?.length > 0 && (
                    <ul className="oca-people">
                      {line.people.map((p) => <li key={p}>{p}</li>)}
                    </ul>
                  )}
                  {line.moreLabel && (
                    <Button variant="ghost" size="sm" onClick={() => onMore?.(card.id, line.id)}
                      data-testid={`oca-more-${line.id}`}>{line.moreLabel}</Button>
                  )}
                  {line.closedText && <div className="oca-line-note">{line.closedText}</div>}
                </div>
                {line.closedBadge && (
                  <StatusBadge tone={line.closedBadge.tone} className={badgeClass(line.closedBadge.tone)}
                    data-testid={`oca-line-closed-${line.id}`}>
                    {line.closedBadge.text}
                  </StatusBadge>
                )}
                {line.rejectLabel && (
                  <Checkbox label={line.rejectLabel} checked={!!line.rejectChecked}
                    disabled={!!line.rejectDisabled}
                    onChange={() => onToggleReject?.(card.id, line.id)}
                    data-testid={`oca-reject-${line.id}`} />
                )}
              </div>
            </div>
          ))}
          {card.reason && (
            <>
              <div className="oca-reason-label">{labels.reasonLabel}</div>
              <div className="oca-reason">{card.reason}</div>
            </>
          )}
          {card.rejecting && (
            <TextArea value={card.reasonValue ?? ''} placeholder={labels.reasonPlaceholder}
              invalid={!!card.reasonInvalid} rows={3}
              onChange={(e) => onReasonChange?.(card.id, e.target.value)}
              data-testid={`oca-reject-reason-${card.id}`} />
          )}
          {card.result ? (
            <p className="oca-result" data-testid={`oca-result-${card.id}`}>{card.result}</p>
          ) : actions.length > 0 ? (
            <div className="oca-actions">
              {actions.map((a) => (
                <Button key={a.key} variant={a.variant} disabled={a.disabled} pending={a.pending}
                  pendingLabel={a.pendingLabel} onClick={() => onAction?.(card.id, a.key)} data-testid={a.testId}>
                  {a.label}
                </Button>
              ))}
            </div>
          ) : null}
          {card.error && <p className="oca-error" data-testid={`oca-error-${card.id}`}>{card.error}</p>}
          {card.warning?.length > 0 && (
            <div className="admin-kit-notice is-warn has-title oca-warning" data-testid={`oca-warning-${card.id}`}>
              <span className="admin-kit-notice-icon"><IconAlert size={14} /></span>
              <div className="admin-kit-notice-text">
                <p className="admin-kit-notice-title">{card.warning[0]}</p>
                {card.warning.slice(1).map((w, i) => <p key={i} className="admin-kit-notice-desc">{w}</p>)}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
