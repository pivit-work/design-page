import { useState } from 'react';
import Button from '../shared/Button.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';

/** 묶음마다 처음 보이는 줄 수 — 넘으면 «{나머지}건 더 보기» (pivit-work PW-1149 · manager-view §5-B «줄 수»). */
export const WORK_FLOW_ROWS = 5;

/**
 * 매니저 화면 «오늘 현황» 맨 아래 «작업 흐름» (pivit-work PW-1149 · manager-view §5-B).
 * 디자이너 원본이 없어 같은 화면의 디자이너 부품으로 짰다(design-review) — 섹션 제목 `manager-section-*`,
 * 줄 `mgr-krd-*`(KR 드릴다운 Jira 탭 줄), 출처 · «담당 팀원만» 딱지 `mgr-krd-tag`, 소제목 `profile-section-title`,
 * 이름 글자 버튼 `manager-team-empty-action`, [더 보기] `LoadMoreButton`, 실패 `profile-failure`, 상시 문구 `mgr-ts-note`.
 * 줄에 원온원 · 메시지 같은 버튼은 두지 않는다 — 살피는 표시다.
 *
 * props
 * - `state`: 'loading' | 'failed' | 'ready'
 * - `scopeOnly`: 제목 옆 «담당 팀원만»
 * - `staleIssues` / `reviewRequests`: null 이면 그 묶음이 없다. { linked: boolean, items: [...] }
 *   - staleIssues.items: { key, issueKey, summary, url, daysLabel, name, onOpenMember }
 *   - reviewRequests.items: { key, name, countLabel, onOpenMember }
 * - `onRetry`, `labels` { title, scopeOnly, staleTitle, staleHeading(n), reviewTitle, reviewHeading(n), sourceJira,
 *   sourceGithub, staleEmpty, reviewEmpty, noLinked, moreIssues(n), moreMembers(n), collapse, failed, retry, loading, notice }
 */
export default function WorkFlowSection({ state, scopeOnly, staleIssues, reviewRequests, onRetry, labels }) {
  return (
    <section className="manager-section" data-testid="mgr-work-flow">
      <div className="manager-section-heading">
        <div className="manager-section-title-row">
          <span className="manager-section-title">{labels.title}</span>
          {scopeOnly && (
            <StatusBadge className="mgr-krd-tag" style={{ alignSelf: 'center' }} data-testid="mgr-work-flow-scope-only">
              {labels.scopeOnly}
            </StatusBadge>
          )}
        </div>
      </div>

      {state === 'loading' ? (
        <SkeletonList count={3} aria-label={labels.loading} data-testid="mgr-work-flow-loading" />
      ) : state === 'failed' ? (
        <div className="profile-failure" role="alert" data-testid="mgr-work-flow-failed">
          {/* 꼭 읽을 실패 결론이라 흐린 회색(--text-tertiary) 대신 보조 글자색(pivit-work 화면 규칙 «흐린 회색 금지») */}
          <p className="profile-failure-text" style={{ color: 'var(--text-secondary)' }}>{labels.failed}</p>
          <Button variant="ghost" size="sm" onClick={onRetry} data-testid="mgr-work-flow-retry">
            {labels.retry}
          </Button>
        </div>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-3xl)' }}>
          {staleIssues && (
            <WorkFlowGroup
              testId="mgr-work-flow-stale"
              group={staleIssues}
              title={labels.staleTitle}
              heading={labels.staleHeading}
              source={labels.sourceJira}
              empty={labels.staleEmpty}
              noLinked={labels.noLinked}
              more={labels.moreIssues}
              collapse={labels.collapse}
              row={(i) => (
                <>
                  {i.url ? (
                    <a
                      className="mgr-krd-key"
                      href={i.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{ textDecoration: 'none' }}
                    >
                      {i.issueKey}
                    </a>
                  ) : (
                    <span className="mgr-krd-key">{i.issueKey}</span>
                  )}
                  <span className="mgr-krd-row-title" title={i.summary}>{i.summary}</span>
                  <span className="mgr-krd-due">{i.daysLabel}</span>
                  <Button className="manager-team-empty-action" onClick={i.onOpenMember}>
                    {i.name}
                  </Button>
                </>
              )}
            />
          )}
          {reviewRequests && (
            <WorkFlowGroup
              testId="mgr-work-flow-review"
              group={reviewRequests}
              title={labels.reviewTitle}
              heading={labels.reviewHeading}
              source={labels.sourceGithub}
              empty={labels.reviewEmpty}
              noLinked={labels.noLinked}
              more={labels.moreMembers}
              collapse={labels.collapse}
              row={(i) => (
                <>
                  <span className="mgr-krd-row-title">
                    <Button className="manager-team-empty-action" onClick={i.onOpenMember}>
                      {i.name}
                    </Button>
                  </span>
                  {/* 이 줄에서 이름 다음 유일한 내용이라 흐린 회색 대신 보조 글자색(pivit-work 화면 규칙 «흐린 회색 금지») */}
                  <span className="mgr-krd-due" style={{ color: 'var(--text-secondary)' }}>{i.countLabel}</span>
                </>
              )}
            />
          )}
        </div>
      )}

      {/* 섹션이 보이면 목록이 비어 있어도 늘 보인다 — 닫는 버튼 없음. 꼭 읽을 글이라 흐린 회색을 쓰지 않는다. */}
      <p className="mgr-ts-note" style={{ marginTop: 'var(--spacing-xl)' }} data-testid="mgr-work-flow-notice">
        {labels.notice}
      </p>
    </section>
  );
}

function WorkFlowGroup({ testId, group, title, heading, source, empty, noLinked, more, collapse, row }) {
  const [open, setOpen] = useState(false);
  const items = group.items;
  const visible = open ? items : items.slice(0, WORK_FLOW_ROWS);
  const rest = items.length - WORK_FLOW_ROWS;
  const blank = !group.linked || items.length === 0;
  return (
    <div data-testid={testId} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--spacing-md)' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--spacing-md)' }}>
        {/* 빈 묶음은 소제목에 «0건»·«0명»을 붙이지 않는다(§5-B 빈 상태 · TC-MGR-J04 1). */}
        <span className="profile-section-title">{blank ? title : heading(items.length)}</span>
        <StatusBadge className="mgr-krd-tag">{source}</StatusBadge>
      </div>
      {blank ? (
        // 같은 화면 액션 큐 · 팀원 현황 빈 안내와 같은 모양(manager-section-empty) — 묶음이 둘이라 위아래 여백만 줄인다.
        <p
          className="manager-section-empty"
          style={{ paddingTop: 'var(--spacing-xl)', paddingBottom: 'var(--spacing-xl)' }}
          data-testid={`${testId}-empty`}
        >
          {group.linked ? empty : noLinked}
        </p>
      ) : (
        <div className="mgr-krd-list">
          {visible.map((item) => (
            <div key={item.key} className="mgr-krd-row" data-testid={`${testId}-row`}>
              {row(item)}
            </div>
          ))}
          {rest > 0 && (
            <LoadMoreButton
              label={open ? collapse : more(rest)}
              onClick={() => setOpen((v) => !v)}
              testId={`${testId}-more`}
            />
          )}
        </div>
      )}
    </div>
  );
}
