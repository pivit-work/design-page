import { useMemo, useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import PagedListEnd from '../shared/PagedListEnd.jsx';
import useProgressiveList from '../shared/useProgressiveList.js';

/**
 * 피드백 관리(HR) 목록 전체 보기 창 — 2026-12-09 사용자 지적 «피드백 필요 인원이 100명이 넘고 팀이 50개가 넘을 때
 * 대비가 안 돼 있다». 화면 패널에는 급한 몇 줄만 두고, 전체는 이 가운데 창에서 찾고(검색) 줄 세운다(정렬).
 *
 * 줄 모양은 부르는 쪽이 그린다 — 패널과 같은 줄을 그대로 쓰도록 `head`(머리 줄)와 `renderRow`(한 줄)를 받는다.
 * 줄이 많아도 처음에 한꺼번에 그리지 않고 스크롤하는 동안 이어 그린다(`useProgressiveList`).
 *
 * Props
 *   title         창 제목
 *   countText     (shown, total) => 제목 아래 한 줄 «전체 120명 · 검색 결과 8명»
 *   items         전체 목록
 *   searchText    (item) => 검색에 쓰는 글자(이름 · 소속 · 매니저 …)
 *   searchPlaceholder
 *   sortOptions   [{ value, label, compare? }] — compare 가 없으면 받은 순서 그대로
 *   defaultSort   처음 고른 정렬
 *   sortAriaLabel 정렬 칸 이름
 *   head          머리 줄(ReactNode) — 함수면 (지금 검색으로 보이는 줄들) => 머리 줄 (pivit-work PW-3757 «전체 선택»)
 *   renderRow     (item, index) => 한 줄
 *   emptyText     검색 결과가 없을 때
 *   notice        검색 줄 위 안내(ReactNode) — 보낸 뒤 결과 요약 등 (PW-3757). 없으면 없다
 *   footer        창 아래 고정 줄(ReactNode) — 고른 멤버 보내기 등 (PW-3757). 없으면 지금처럼 줄이 없다
 *   server        목록을 서버에서 찾고 줄 세우고 나눠 받을 때 — { onQueryChange(글), onSortChange(값), total, matched, ...PagedListEnd 의 search }.
 *                 items 는 지금까지 받은 줄(서버 순서)이고, 이 창은 거르거나 줄 세우지 않는다
 *   closeLabel    닫기 X 이름
 *   onClose
 *   testId
 */
export default function EvalFeedbackHrListModal({
  title,
  countText,
  items,
  searchText,
  searchPlaceholder,
  sortOptions,
  defaultSort,
  sortAriaLabel,
  head,
  renderRow,
  emptyText,
  closeLabel,
  onClose,
  testId,
  notice = null,
  footer = null,
  server = null,
}) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(defaultSort ?? sortOptions?.[0]?.value);
  const shown = useMemo(() => {
    if (server) return items;
    const q = query.trim().toLowerCase();
    const hit = q ? items.filter((it) => String(searchText(it) ?? '').toLowerCase().includes(q)) : items;
    const cmp = sortOptions?.find((o) => o.value === sort)?.compare;
    return cmp ? [...hit].sort(cmp) : hit;
  }, [server, items, query, sort, searchText, sortOptions]);
  const drawn = useProgressiveList(shown, { first: 60, step: 120 });

  return (
    <ModalShell
      title={title}
      description={server ? countText(server.matched, server.total) : countText(shown.length, items.length)}
      titleId={`${testId}-title`}
      closeLabel={closeLabel}
      onClose={onClose}
      footer={footer}
      // 줄의 [매니저 알림]·[독려 알림]이 여는 알림 창(z 1000)이 이 창 위에 떠야 한다 — 기본 막(아주 큰 값)보다 낮춘다.
      zIndex={999}
      className="evc-shell evfb-list-modal"
      bodyClassName="evfb-list-modal-body"
      testId={testId}
    >
      {notice}
      <div className="evfb-list-modal-tools">
        <div className="evfb-list-modal-search">
          <SearchInput
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              server?.onQueryChange(e.target.value);
            }}
            placeholder={searchPlaceholder}
            data-testid={`${testId}-search`}
          />
        </div>
        {sortOptions && sortOptions.length > 1 && (
          <SegmentedControl
            items={sortOptions.map((o) => ({ value: o.value, label: o.label, testId: `${testId}-sort-${o.value}` }))}
            value={sort}
            onChange={(value) => {
              setSort(value);
              server?.onSortChange(value);
            }}
            ariaLabel={sortAriaLabel}
          />
        )}
      </div>
      <div className="evfb-list-modal-scroll" data-testid={`${testId}-list`}>
        {shown.length === 0 ? (
          server?.loading || server?.loadError ? null : <p className="evfb-list-modal-empty" data-testid={`${testId}-empty`}>{emptyText}</p>
        ) : (
          <div className="evfb-rows">
            {typeof head === 'function' ? head(shown) : head}
            {drawn.map((it, i) => renderRow(it, i))}
          </div>
        )}
        {server && drawn.length === shown.length && <PagedListEnd search={server} />}
      </div>
    </ModalShell>
  );
}
