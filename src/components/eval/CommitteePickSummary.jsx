import { useState } from 'react';
import Button from '../shared/Button.jsx';
import ChipFold from '../shared/ChipFold.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { AlertIcon } from './evalIcons.jsx';
import { CloseGlyph } from '../shared/lineIcons.jsx';

/**
 * 캘리브레이션 위원 고르기 «선택 요약» (pivit-work PW-3886).
 *
 * 위원회 만들기 창(summary §10.G.2-C)과 사이클 위자드 5단계(cycle-hr §7.A-2 ②)가 같은 부품을 쓴다 —
 * 두 경로의 위원 고르기 모양을 맞춘다는 기획 규칙.
 * - «선택 N명» + 고른 순서의 이름 칩(이름 · 유형) · 첫 칩에 «위원장» · 칩 × 로 해제
 * - 0명이면 경고 글자 «위원을 1명 이상 선택하세요.»
 * - 검색에 가려진 위원이 있으면 «· 검색 결과 밖 K명 포함»
 * - 칩이 두 줄을 넘으면 접는다(ChipFold · 휴가 «공용 — 칩 목록 접기») — 방금 고른 칩은 접혀도 보인다(규칙 5)
 *
 * @param {Array<{id:string,name:string,kind?:string}>} items 고른 순서 그대로
 * @param {number} hiddenCount 검색 결과 밖에 있는 고른 위원 수
 * @param {(id:string)=>void} onRemove 칩 × 를 누를 때
 * @param {object} labels count(n) · empty · hidden(n) · chair · kindLead · kindMember · remove(name) · more(n) · less
 */
export default function CommitteePickSummary({
  items,
  hiddenCount = 0,
  onRemove,
  labels,
  testId = 'committee-pick-summary',
  chipTestId = `${testId}-chip`,
  removeTestId = `${testId}-remove`,
}) {
  // 규칙 5 «방금 더한 칩» — 고른 명단이 늘면 마지막으로 더한 칩을 접힌 동안에도 보이게 둔다.
  // 명단이 바뀔 때만 렌더 중에 상태를 고친다(React «이전 값으로 상태 조정» 방식).
  const ids = items.map((it) => it.id);
  const sig = ids.join('\u0001');
  const [track, setTrack] = useState({ sig, ids, last: null });
  let lastAdded = track.last;
  if (track.sig !== sig) {
    const added = ids.filter((id) => !track.ids.includes(id));
    lastAdded = added.length > 0 ? added[added.length - 1] : ids.includes(track.last) ? track.last : null;
    setTrack({ sig, ids, last: lastAdded });
  }

  const empty = items.length === 0;
  const kindLabel = (kind) => (kind === 'lead' ? labels.kindLead : kind ? labels.kindMember : null);

  return (
    <div
      className={`evc-wiz-committee-summary evc-committee-pick-summary${empty ? ' is-empty' : ''}`}
      data-testid={testId}
    >
      <span className="evc-wiz-committee-summary-count" data-testid={`${testId}-count`}>
        {labels.count(items.length)}
      </span>
      {hiddenCount > 0 && (
        <span className="evc-wiz-committee-summary-hidden" data-testid={`${testId}-hidden`}>
          {labels.hidden(hiddenCount)}
        </span>
      )}
      {empty ? (
        <span className="evc-committee-pick-empty" data-testid={`${testId}-empty`}>
          <AlertIcon size={13} />
          {labels.empty}
        </span>
      ) : (
        <ChipFold
          className="evc-wiz-committee-chips"
          testId={`${testId}-chips`}
          items={items}
          getKey={(it) => it.id}
          keep={(it) => it.id === lastAdded}
          moreLabel={labels.more}
          lessLabel={labels.less}
          renderItem={(it) => {
            const chair = it.id === items[0].id;
            const kind = kindLabel(it.kind);
            return (
              <StatusBadge
                key={it.id}
                className={`evc-wiz-committee-chip${chair ? ' is-chair' : ''}`}
                data-testid={`${chipTestId}-${it.id}`}
              >
                {it.name}
                {kind ? <span className="evc-committee-pick-kind">{kind}</span> : null}
                {chair ? (
                  <StatusBadge tone="accent" className="evc-wiz-committee-chair" data-testid={`${testId}-chair`}>
                    {labels.chair}
                  </StatusBadge>
                ) : null}
                <Button
                  className="evc-wiz-committee-chip-x"
                  onClick={() => onRemove(it.id)}
                  aria-label={labels.remove(it.name)}
                  data-testid={`${removeTestId}-${it.id}`}
                >
                  <CloseGlyph size={12} style={{ verticalAlign: 'middle' }} />
                </Button>
              </StatusBadge>
            );
          }}
        />
      )}
    </div>
  );
}
