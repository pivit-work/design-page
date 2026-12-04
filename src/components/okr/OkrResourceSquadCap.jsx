/**
 * 「내 스쿼드 캐파」 카드 — OKR › 내 리소스 › 내 입력, 스탯 카드 행 바로 아래 (PW-2623 · 리소스 정책서 §5-10).
 *
 * 그리기만 한다. 불러오기·저장·배정 편집 창(`SquadAssignPopover`)은 호스트가 맡는다 — 서버를 부르는 카드라서.
 * 모양은 기획 시안 `manager-app.jsx` MySquadCapacityCard 의 «무엇을 보여 주나»를 따르고, 칸·글자는 같은 화면의
 * 스탯 카드(`.rsx-stat`)와 맞춘다.
 *
 * props
 * - `state`    `'ready'`(기본) | `'loading'` | `'error'`
 * - `labels`   { title, caption, summary, over, slack, unset, rowUnset, lead, loading, loadFailed, retry }  (이미 번역된 글자)
 * - `rows`     [{ id, name, color, isLead, unset, pctText }]  — 이름 순으로 받는다
 * - `diff`     캐파 합계 − 100 (양수면 «초과» 빨강)
 * - `unsetCount` 미설정 곳 수
 * - `activeId` 창이 열려 있는 행 id
 * - `onRowClick(id, event)` · `onRowPointerDown()` · `onRetry()`
 */
import Button from '../shared/Button.jsx';
import { LeadStarIcon } from '../orgchart/squadIcons.jsx';

export default function OkrResourceSquadCap({
  state = 'ready', labels, rows = [], diff = 0, unsetCount = 0, activeId = null,
  onRowClick, onRowPointerDown, onRetry,
}) {
  if (state === 'loading') {
    return (
      <div className="rsx-squadcap" data-testid="my-squad-capacity-loading">
        <span className="rsx-squadcap-note">{labels.loading}</span>
      </div>
    );
  }
  if (state === 'error') {
    return (
      <div className="rsx-squadcap" data-testid="my-squad-capacity-error" role="alert">
        <span className="rsx-squadcap-note is-bad">{labels.loadFailed}</span>
        <Button variant="primary" size="sm" className="rsx-squadcap-retry" onClick={onRetry}>{labels.retry}</Button>
      </div>
    );
  }
  const over = diff > 0;
  return (
    <div className="rsx-squadcap" data-testid="my-squad-capacity">
      <div className="rsx-squadcap-head">
        <span className="rsx-squadcap-title">{labels.title}</span>
        <span className={`rsx-squadcap-summary${over ? ' is-over' : ''}`} data-testid="my-squad-capacity-summary">
          {labels.summary}{' · '}{over ? labels.over : labels.slack}
          {unsetCount > 0 && <span className="rsx-squadcap-unset">{' · '}{labels.unset}</span>}
        </span>
      </div>
      <div className="rsx-squadcap-caption">{labels.caption}</div>
      <div className="rsx-squadcap-rows">
        {rows.map((r) => (
          <Button
            key={r.id}
            data-my-squad-cap-row={r.id}
            data-testid={`my-squad-capacity-row-${r.id}`}
            className={`rsx-squadcap-row${r.unset ? ' is-unset' : ''}${activeId === r.id ? ' is-open' : ''}`}
            onPointerDown={onRowPointerDown}
            onClick={(e) => onRowClick?.(r.id, e)}
          >
            <span className="rsx-squadcap-dot" style={{ background: r.color }} />
            <span className="rsx-squadcap-name">
              {r.name}
              {r.isLead && <span className="rsx-squadcap-lead" role="img" aria-label={labels.lead}><LeadStarIcon size={12} /></span>}
            </span>
            <span className="rsx-squadcap-pct">{r.pctText}</span>
          </Button>
        ))}
      </div>
    </div>
  );
}
