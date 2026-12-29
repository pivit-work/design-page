import Button from './Button.jsx';
import EmptyState from './EmptyState.jsx';

/**
 * 검색 · 필터에 맞는 것이 없을 때 — 글 한 줄과 조건을 지우는 단추 하나(공통 문구 정책서 §4 · pivit-work PW-4387).
 * 걸린 조건이 없으면 쓰지 않는다. `onClear` 는 그 목록에 걸린 조건을 모두 푼다.
 *
 * @param {import('react').ReactNode} text 조건에 맞는 것이 없다는 한 줄
 * @param {Function} onClear
 * @param {'filter'|'search'} [by='filter'] 걸 수 있는 조건이 검색칸뿐이면 `search` — 단추가 «검색 지우기»다
 * @param {string} [clearLabel] 단추 글을 앱이 줄 때. 없으면 `by` 에 맞는 기본 글
 * @param {string} [testId] 단추에는 `-clear` 가 붙는다
 */
export default function FilteredEmpty({ text, onClear, by = 'filter', clearLabel, testId, ...rest }) {
  return (
    <EmptyState
      description={text}
      data-testid={testId}
      actions={
        <Button variant="secondary" size="sm" onClick={() => onClear()} data-testid={testId ? `${testId}-clear` : undefined}>
          {clearLabel || (by === 'search' ? '검색 지우기' : '필터 초기화')}
        </Button>
      }
      {...rest}
    />
  );
}
