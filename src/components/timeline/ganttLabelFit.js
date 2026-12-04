// 간트 막대 한 줄(제목 알약 · 참석자 수 · 회의록 딱지 · «액션 N개»)을 자기 막대 폭 안에 넣는 계산 (pivit-work PW-3564 · 정책서 §5-E A).
// 넘칠 때 줄이는 순서: ① «액션 N개» ② 참석자 수 ③ 제목 뒤를 «…» ④ 제목이 «…»만 남으면 회의록 딱지.
// 순수 계산이다 — 글자 폭은 호출하는 쪽이 재서 넘긴다.
// «액션 N개» 딱지는 PW-1562(정책서 §5-D)가 막대에 더한다 — 지금 막대에는 없어 actionW 는 0 으로 온다. 더해지면 이 순서대로 가장 먼저 빠진다.
//
// 넘기는 것(px):
//   avail     막대 안에서 이 줄이 쓸 수 있는 폭
//   pillW     제목 알약의 자연 폭(줄이기 전)
//   ellipsisW «…» 만 든 알약의 폭
//   countW    참석자 수 칸의 자연 폭(알약과의 간격 포함) — 없으면 0
//   badgeW    회의록 딱지의 자연 폭(앞 간격 포함) — 없으면 0
//   actionW   «액션 N개» 딱지의 자연 폭(앞 간격 포함) — 없으면 0
// 돌려주는 것: { showAction, showCount, showBadge, pillW, truncated, groupW }
export function fitGanttLabel({ avail, pillW, ellipsisW, countW = 0, badgeW = 0, actionW = 0 }) {
  const minPill = Math.min(ellipsisW, pillW);
  const out = (o) => ({ showAction: false, showCount: false, showBadge: false, truncated: false, ellipsisOnly: false, ...o });
  // 다 들어간다
  if (pillW + countW + badgeW + actionW <= avail) {
    return out({
      showAction: actionW > 0,
      showCount: countW > 0,
      showBadge: badgeW > 0,
      pillW,
      groupW: pillW + countW + badgeW + actionW,
    });
  }
  // ① «액션 N개» 를 숨긴다
  if (pillW + countW + badgeW <= avail) {
    return out({ showCount: countW > 0, showBadge: badgeW > 0, pillW, groupW: pillW + countW + badgeW });
  }
  // ② 참석자 수를 숨긴다 (딱지는 남긴다)
  if (pillW + badgeW <= avail) {
    return out({ showBadge: badgeW > 0, pillW, groupW: pillW + badgeW });
  }
  // ③ 제목 뒤를 «…» 로 줄인다 — 딱지는 남긴다
  if (avail - badgeW >= minPill) {
    return out({ showBadge: badgeW > 0, pillW: avail - badgeW, truncated: true, groupW: avail });
  }
  // ④ 제목이 «…» 만 남을 만큼 좁다 — 딱지도 숨긴다. 알약은 남는다(누르면 열리고 올리면 호버 카드).
  const w = Math.max(Math.min(avail, pillW), 0);
  // 알약이 «…» 자리(ellipsisW)보다 좁으면 글자 한 자가 «십…» 처럼 남지 않게 «…» 만 둔다(정책서 §5-E A ④).
  return out({ pillW: w, truncated: w < pillW, ellipsisOnly: w < pillW && w <= ellipsisW, groupW: w });
}
