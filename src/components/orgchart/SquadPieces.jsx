/**
 * 스쿼드 뷰 구성 조각 — 캐파 게이지 · 팀원 리소스 구성 · 배정 편집 팝오버 · 상태 이력 팝오버.
 * 시안 `org-chart-v2.jsx` 의 CapacityBar / SquadComposition / AssignPopover /
 * SquadHistoryPopover 를 그대로 옮기되, 이름이 아니라 **userId** 를 키로 쓴다
 * (실서비스에는 동명이인이 있다).
 *
 * 치수·색은 `org_squad.css` 가 쥔다. 여기 인라인으로 남는 값은 **데이터에서 오는 것**
 * (스쿼드·구성원 색, 계산된 세그먼트 폭, 팝오버 좌표)과 z 층뿐이다.
 * 구성비 스택 바의 트랙은 프로젝트 카드의 진행 바(`pj-progress-bar`)를 그대로 쓴다.
 */

import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useDismissLayer, useViewportTick } from './hooks.js';
import { ORG_CHROME_FRAME_EVENT } from './orgChrome.js';
import Tooltip from '../shared/Tooltip.jsx';
import {
  CAPACITY,
  HIST_LIST_MAX_H,
  POP_MIN_H,
  POP_ANCHOR_GAP,
  POP_BELOW_GAP,
  POP_W,
  SQUAD_BASE,
  SQUAD_MENU_Z,
  SQUAD_ANCHOR_ASSIGN,
  assignPopoverVertical,
  assignPopoverVerticalIn,
  capacityState,
  clampPct,
  sliderStep,
  GAUGE_SCALE,
  OVER_HATCH,
  gaugeSegWidth,
  gaugeSegs,
  squadComposition,
} from './squad-constants.js';
import { PieChartIcon, UserIcon, WarningIcon } from './squadIcons.jsx';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import { useOrgLabels, squadStatusText } from './orgchart-labels.jsx';
import { useOrgEntity } from './orgEntityContext.js';
import { EntityBadge } from './EntityParts.jsx';

const pc = (v) => (v / GAUGE_SCALE) * 100;

/**
 * 캐파 게이지 — 트랙 전체 = 125 고정 · 100 = 트랙 80% 자리 (pivit-work PW-3067 · §5-3.2-A).
 * 100 을 넘으면 그 자리에 빨간 눈금을 긋고, 넘은 몫은 스쿼드 색 없이 빨간 빗금으로 칠해
 * "캐파 밖" 임을 색만으로 말하지 않는다. 125 를 넘는 몫은 트랙 끝에서 멈추고 숫자가 실제 값을 말한다.
 * 100 ~ 125 여유 칸의 흰 바탕은 `.sq-gauge-track` 이 쥔다.
 */
export function CapacityBar({ segments, total, width = 132, height = 8 }) {
  const L = useOrgLabels();
  const segs = gaugeSegs(segments.map((s) => ({ ...s, v: s.pct })), CAPACITY).filter((s) => s.w > 0);
  return (
    <div className="sq-gauge" style={{ width }} data-testid="squad-capacity-bar">
      <div className="sq-gauge-track" style={{ height }}>
        {segs.map((s, i) => (
          <Tooltip key={s.id} content={`${s.name} ${s.pct}%`}>
            <div className="sq-gauge-seg" style={{ width: gaugeSegWidth(s.w, i < segs.length - 1) }}>
              <div className="sq-gauge-fill" style={{ width: `${(s.fill / s.w) * 100}%`, background: s.color }} />
              {s.over > 0 && (
                <div className="sq-gauge-over" style={{ width: `${(s.over / s.w) * 100}%`, background: OVER_HATCH }} />
              )}
            </div>
          </Tooltip>
        ))}
      </div>
      {total > CAPACITY && (
        <Tooltip content={L('squad.gauge.capacity100')}>
          <div className="sq-gauge-mark" style={{ left: `${pc(CAPACITY)}%` }} />
        </Tooltip>
      )}
    </div>
  );
}

/**
 * 배분 바 — 트랙 전체 = 125 고정 · 100 = 트랙 80% 자리 (§5-3.4 · pivit-work PW-3067 §5-3.2-A).
 *
 * 캐파 게이지(`CapacityBar`)와 **같은 규칙**으로 초과분에 빗금을 치고 100 지점에 눈금을
 * 긋는다. 다른 점은 분모다 — 여기는 **이 스쿼드의 볼륨 100**, 저기는 **그 사람의 캐파
 * 100**. 미배분(합계 < 100)은 잔여 구간을 회색으로 남겨 "아직 안 나눈 몫"을 숨기지 않는다.
 */
export function ShareBar({ rows, allotted, colorOf, height = 12 }) {
  const L = useOrgLabels();
  const segs = gaugeSegs((rows || []).filter((r) => r.share > 0).map((r) => ({ ...r, v: r.share })), SQUAD_BASE)
    .filter((r) => r.w > 0);

  return (
    <div className="sq-share" data-testid="squad-share-bar">
      <div className="sq-share-track pj-progress-bar" style={{ height }}>
        {segs.map((r, i) => {
          const c = colorOf(r.userId);
          return (
            <Tooltip
              key={r.userId}
              // 합친 조각의 회색 바탕은 흰 글자가 안 읽힌다 — 기본 말풍선 색으로 둔다
              color={r.merged ? undefined : c}
              size="lg"
              // 캐파 미설정은 범례와 같이 «미설정» — 0% 로 쓰면 «캐파를 안 쓴다»로 읽힌다.
              // 여러 사람을 합친 조각은 한 사람의 값이 아니라 캐파를 붙이지 않는다(§5-3.4)
              content={r.merged
                ? L('squad.tip.segmentMerged', { name: r.label, share: r.share })
                : L('squad.tip.segment', {
                  name: r.label,
                  share: r.share,
                  capacity: r.capacityUnset ? L('squad.tip.capacityUnsetShort') : `${r.pct}%`,
                })}
            >
            <div
              className="sq-share-seg"
              // 미배분 잔여 칸이 뒤에 오면 마지막 조각 뒤에도 간격이 있다
              style={{ width: gaugeSegWidth(r.w, i < segs.length - 1 || allotted < SQUAD_BASE) }}
            >
              <div
                className="sq-share-fill"
                style={{ width: `${(r.fill / r.w) * 100}%`, background: c }}
              />
              {r.over > 0 && (
                <div className="sq-share-over" style={{ width: `${(r.over / r.w) * 100}%`, background: OVER_HATCH }} />
              )}
            </div>
            </Tooltip>
          );
        })}
        {allotted < SQUAD_BASE && (
          <Tooltip content={L('squad.allot.under', { diff: SQUAD_BASE - allotted })}>
            <div
              className="sq-share-rest"
              data-testid="squad-share-unallotted"
              style={{ width: `${pc(SQUAD_BASE - allotted)}%` }}
            />
          </Tooltip>
        )}
      </div>
      {allotted > SQUAD_BASE && (
        <Tooltip content={L('squad.gauge.squad100')}>
          <div className="sq-share-mark" style={{ left: `${pc(SQUAD_BASE)}%` }} />
        </Tooltip>
      )}
    </div>
  );
}

/** `배분 완료` / `초과 n%p` / `미배분 n%p` — 카드·팝오버가 같은 문구를 쓴다. */
function allotmentNote(L, allotted) {
  const diff = allotted - SQUAD_BASE;
  if (diff === 0) return L('squad.allot.done');
  return diff > 0 ? L('squad.allot.over', { diff }) : L('squad.allot.under', { diff: -diff });
}

/**
 * 팀원 리소스 구성 — **스쿼드 100 기준 비중** (§5-3.4).
 *
 * 🔴 소스는 `sharePct` **원값**이다. 캐파값에서 계산하지 않는다(§5-3.1).
 * 캐파 축(합계·인분)은 분모가 달라 **별도 줄**로 내린다 — 두 줄을 붙여 놓은 것이
 * 종전 오독의 출발점이었다. 인분(FTE) 환산이 가능한 쪽은 캐파뿐이다.
 */
export function SquadComposition({ squad, members, personOf }) {
  const L = useOrgLabels();
  // 법인(pivit-work PW-3939 · 정책 §4 · §5) — 법인이 하나인 회사는 null 이라 지금 모양 그대로
  const entityCtx = useOrgEntity();
  const { allotted, capSum, fte, rows } = squadComposition(members);
  if (!members || members.length === 0) return null;

  const colorOf = (userId) => personOf(userId)?.color || squad.color;
  const nameOf = (userId) => personOf(userId)?.name || L('squad.unknownMember');
  const over = allotted > SQUAD_BASE;

  return (
    <div className="sq-comp" data-testid="squad-composition">
      {/* 머리 줄(Figma 17757:32450) — 왼쪽 「진행률 92%」(스쿼드 100 기준 비중의 합 · 100 을 넘으면
          「초과 n%」 빨강) · 오른쪽 캐파 축(「캐파 합 300% • 약 3.0인분」). 분모가 다른 두 값이라
          한 숫자로 합치지 않는다(§5-3.4). */}
      <div className="sq-comp-head">
        <span className="sq-comp-title">{L('squad.comp.title')}</span>
        <b className={`sq-comp-value${over ? ' is-over' : ''}`} data-testid="squad-allotment">
          {over ? L('squad.allot.over', { diff: allotted - SQUAD_BASE }) : `${allotted}%`}
        </b>
        <Tooltip content={L('squad.comp.caplineTip')}>
          <span className="sq-comp-capline" data-testid="squad-capsum">
            {L('squad.comp.caplineValue', { sum: capSum, fte: fte.toFixed(1) })}
          </span>
        </Tooltip>
      </div>

      {allotted === 0 ? (
        // 캐파는 잡혀 있는데 배분만 안 된 상태가 실제로 존재한다(§10-A9).
        <div className="sq-comp-none">{L('squad.comp.none')}</div>
      ) : (
        <>
          <ShareBar
            rows={rows.map((r) => ({ ...r, label: nameOf(r.userId) }))}
            allotted={allotted}
            colorOf={colorOf}
            height={24}
          />

          {/* 범례(17757:32426) — 색 네모 · 이름 · 비중 · 「캐파 n」. 리드는 카드 기간 줄이 말한다. */}
          <div className="sq-comp-legend">
            {rows.map((r) => (
              <Tooltip
                key={r.userId}
                content={[
                  L('squad.tip.memberSummary', {
                    name: nameOf(r.userId),
                    share: r.share,
                    capacity: r.capacityUnset ? L('squad.tip.capacityUnsetShort') : `${r.pct}%`,
                  }),
                  r.capacityIdle ? L('squad.capacityIdleHint') : '',
                ].filter(Boolean).join('\n')}
              >
              <span
                className={`sq-comp-item${entityCtx?.dimOf(r.userId) ? ' oe-dim' : ''}`}
                data-testid={`squad-comp-item-${r.userId}`}
              >
                <span className="sq-comp-swatch" style={{ background: colorOf(r.userId) }} />
                <span className="sq-comp-name">{nameOf(r.userId)}</span>
                {entityCtx && <EntityBadge entity={entityCtx.badgeOf(r.userId)} />}
                <span className="sq-comp-share">{r.share}%</span>
                <span className="sq-comp-raw">{r.capacityUnset ? '' : L('squad.comp.capacityRaw', { value: r.pct })}</span>
                {/* 배분은 받았는데 그 시간이 아무의 캐파에도 안 잡힌 자리(§10-A15) — 안내 표식.
                    이유 문구는 감싼 범례 항목의 말풍선에 들어 있다 */}
                {r.capacityIdle && (
                  <span
                    className="sq-idle-dot"
                    data-testid={`squad-comp-cap-idle-${r.userId}`}
                    aria-hidden
                  />
                )}
              </span>
              </Tooltip>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

/**
 * 배정 편집 팝오버 — **슬라이더 2개**(① 스쿼드 내 비중 · ② 개인 캐파 사용) · 리드 지정 ·
 * 배정 해제 (§5-3.3 · §5-3.7).
 *
 * 🔴 **두 슬라이더는 완전히 독립이다.** 한쪽을 움직여도 다른 쪽 값과 미리보기는 갱신되지
 * 않는다 — 스쿼드 볼륨(절대 공수) 원장이 없어 둘 사이의 변환식이 성립하지 않기 때문이다.
 * 한쪽이 다른 쪽을 따라 움직이면 그 순간 폐기한 파생 산식이 되살아난 것이고, 그것이
 * 버그다(§10-A17). 두 슬라이더 사이의 구분 캡션도 **생략할 수 없다** — 이 화면에서 오독이
 * 가장 잦은 지점이라 상시 노출한다.
 *
 * 권한도 축마다 다르다 — ① 비중·③ 배정은 **그 스쿼드의 ⭐리드**가 주인이고 조직 범위와
 * 합집합으로 판정하며(`canEditShare`·`canManageMember`), ② 캐파는 **본인만** 정하고
 * (`canEditCapacity`, 대행 없음), ④ 리드 지정은 **조직만** 한다(`canAssignLead`).
 * 잠긴 값을 **감추지 않고 읽기 전용으로** 보여주는 이유는 양쪽 모두 같다: 내 캐파를 정하려면 내 비중을 알아야 하고, 배분을 정하려면 상대의
 * 캐파를 알아야 한다. 잠근 자리에는 **사유 한 줄**을 반드시 붙인다 — 비활성 슬라이더만
 * 있고 이유가 없으면 사용자는 버그로 읽는다(§5-3.9 2·3).
 *
 * 두 축의 슬라이더·숫자 입력은 **여기서 그리지 않는다** — `form-controls.css` 의 공용
 * 부품(`.rsx-slider` · `.rsx-entry-input`)을 그대로 쓴다. 종전에는 네이티브 range 에
 * `accentColor` 만 얹어 OS·브라우저 기본 위젯이 그대로 노출됐고, 같은 «퍼센트 배분»
 * 도메인인데 OKR › 내 리소스 탭과 다른 앱처럼 보였다(PW-402). 트랙 채움색만
 * `--rsx-slider-fill` 로 스쿼드 신원색을 주입한다.
 *
 * `othersPct`   = 이 사람이 **다른 활성 스쿼드**에 이미 쓰고 있는 캐파
 * `othersShare` = **이 스쿼드의 다른 팀원들**이 이미 가져간 비중
 */
/**
 * 배정 편집 창의 자리 — 렌더와 프레임 따라가기(useFollowAnchorFrame)가 같은 계산을 쓴다.
 *
 * 앵커(셀·칩)가 열 때 자리에서 얼마나 움직였는지를 재서 팝오버도 같은 만큼 옮긴다.
 * 따라가지 않으면 배경 스크롤이 팝오버를 엉뚱한 행 위에 남긴다 — 배경을 잠그던
 * 종전 방식(§5-3.8)이 막으려던 것이 바로 이것이다(PW-109).
 *
 * 기준 좌표(`anchorRect`)는 **열 때 부모가 재서 넘긴다.** `pos`(클릭 지점)를 기준으로 삼는 것은
 * §5-3.8 그대로다 — 따라가는 것은 그 기준점 자체다.
 *
 * 🔴 앵커는 **DOM 노드가 아니라 셀렉터로** 들고 있다가 매번 다시 찾는다. 노드를
 * 그대로 붙들면 슬라이더를 한 번 움직여 저장하는 순간(부모가 목록을 다시 그린다)
 * 그 노드가 문서에서 떨어져 나가고, 떨어진 노드의 `getBoundingClientRect()` 는
 * 전부 0 이라 **「앵커가 화면 밖」으로 오판해 팝오버가 저 혼자 닫힌다.**
 */
function measureAssignPopover({ pos, anchorSelector, anchorRect, topBoundarySelector, boundsSelector, minH, holdWhole = false, baseTop = null, leftSpot = false }) {
  const anchorEl = anchorSelector ? document.querySelector(anchorSelector) : null;
  const rect = anchorEl ? anchorEl.getBoundingClientRect() : null;
  // 폭·높이가 0 이면 아직 그려지지 않았거나 숨겨진 것이다 — 그 값으로 배치를 옮기지 않는다.
  const live = rect && (rect.width > 0 || rect.height > 0) ? rect : null;
  const followed = live && anchorRect
    ? { x: pos.x + (live.left - anchorRect.left), y: pos.y + (live.top - anchorRect.top) }
    : pos;
  // 누른 자리로 연 창(«카드» 표 칸 · 사람 칩 · 리소스 «내 스쿼드 캐파» 행 — pos.atClick)은 창 위 끝을 누른 자리에 붙이고, 위로 뒤집을 때는
  // 창 아래 끝을 누른 자리에 붙인다(§5-3.8 규칙 1 · 2 · A26 — David QA 결정 2026-12-17 «정본 유지» · pivit-work PW-3454).
  // 누른 자리가 없는 창(«한눈에» 기둥 · «내 캐파» 띠 · 주소 · 키보드로 연 창)은 종전대로 칸 아래 끝 + 8 · 칸 위 끝 − 10
  const atClick = !!pos.atClick;
  const origin = live && !atClick ? { x: followed.x, y: Math.max(followed.y, live.bottom + POP_BELOW_GAP) } : followed;

  // 위쪽 경계 — sticky 머리 줄(제목·탭)의 아랫변. 머리 줄도 셀렉터로 매번 다시 찾는다(앵커와 같은 이유).
  const boundaryEl = topBoundarySelector ? document.querySelector(topBoundarySelector) : null;
  const topLimit = boundaryEl ? Math.max(0, boundaryEl.getBoundingClientRect().bottom) : 0;
  // 창이 벗어나지 않을 판 — 높이 0(아직 안 그려짐·숨김)이면 없는 것으로 친다
  const boundsEl = boundsSelector ? document.querySelector(boundsSelector) : null;
  const boundsRect = boundsEl ? boundsEl.getBoundingClientRect() : null;
  const bounds = boundsRect && boundsRect.height > 0 ? boundsRect : null;

  // 앵커가 보이는 영역(머리 줄 아래 ~ 뷰포트 끝)을 완전히 벗어나면 닫는다 — 보이지 않는 셀의
  // 값을 고치고 있는 상태를 만들지 않는다. 값은 조작 즉시 저장되므로 닫혀도 잃는 것이 없다.
  // 판이 있으면 판 밖으로(판은 넘친 그림을 잘라 숨긴다) 나간 기둥도 사라진 것이다
  const anchorGone = !!live && (
    live.bottom <= Math.max(topLimit, bounds ? bounds.top : 0)
    || live.top >= (bounds ? Math.min(window.innerHeight, bounds.bottom) : window.innerHeight)
  );

  const x = Math.max(8, Math.min(origin.x, window.innerWidth - POP_W - 16));
  // 세로 배치는 **가용 공간을 재서** 고른다 — 높이를 상수로 가정하면 뷰포트 하단에서
  // ②·액션이 화면 밖으로 밀려나고 스크롤도 걸리지 않는다(§5-3.8 · PW-109).
  // 따라가는 중에도 매번 다시 계산해야 한다 — 안 그러면 따라가다 화면 밖으로 나간다.
  // 위로 뒤집을 때 붙일 선은 판이 있든 없든 칸 위 끝이다 — 카드 보기가 기준점(칸 아래 끝 + 8)을 넘겨 머리 줄이 펴져 칸이
  // 내려가면 창이 칸을 덮었다(pivit-work PW-3454 dev 확인 12-08)
  const flipTop = live && !atClick ? live.top : origin.y;
  const flipGap = atClick ? 0 : POP_ANCHOR_GAP;
  let vert = bounds
    ? assignPopoverVerticalIn(origin.y, window.innerHeight, topLimit, bounds, flipTop, minH, flipGap)
    : assignPopoverVertical(origin.y, window.innerHeight, topLimit, window.innerHeight, flipTop, minH, flipGap);
  // 창 전체 높이로 연 창(띠 · 주소)이 칸이 연 자리를 떠난 뒤에도 창 전체로 재면, 아래 · 위 어디에도 다 안 들어갈 때 화면에 맞추느라
  // 칸을 덮었다 — 휠로 머리 줄이 펴져 칸이 160 내려가도 창은 화면 위에 남았다(pivit-work PW-3526 dev 확인 12-08).
  // 칸이 움직인 뒤(한 번 움직였으면 돌아와도)에는 창 전체 자리가 칸을 덮을 때만 칸을 눌러 연 창과 같은 240 으로 다시 재 칸을 따라간다
  // (정책서 §5-3.8 v3.78 «앵커를 따라 같은 만큼 움직이고 다시 잰다»). 연 자리에서는 종전대로(규칙 3 · 12-05 기획 확인) · 지키는 동안(holdWhole)은
  // 늦은 자료로 잠깐 밀려도 그대로 · «한눈에» 판 안은 판 안에서 밀어 맞추는 종전 규칙 그대로(리뷰 1회차)
  const moved = !!live && baseTop != null && Math.abs(live.top - baseTop) > 1;
  if (!bounds && !holdWhole && minH > POP_MIN_H && live && (moved || leftSpot)) {
    const h = Math.min(minH, vert.maxHeight);
    const top = vert.top != null ? vert.top : window.innerHeight - vert.bottom - h;
    if (top < live.bottom && top + h > live.top) {
      vert = assignPopoverVertical(origin.y, window.innerHeight, topLimit, window.innerHeight, flipTop, POP_MIN_H, flipGap);
    }
  }
  return { anchorGone, x, vert, moved };
}

/**
 * 창 자리를 프레임 안에서 바로 쓴다 — 매 프레임(rAF)과, 머리 줄 쪽 부품이 판 · 페이지를 옮긴 직후(ORG_CHROME_FRAME_EVENT · 동기).
 * 렌더가 쓰는 style 과 같은 열쇠(left · top · bottom · maxHeight)만 만진다. 렌더가 나중에 와도 같은 계산이라 값이 어긋나지 않는다.
 * 같은 측정으로 «칸이 보이는 곳을 벗어남»(anchorGone)도 그 프레임에 판정해 onGone 을 부르고, 닫기로 했으면(onGone → true) 그 프레임부터 숨긴다 — 렌더를 기다리면 칸이 머리 줄 밑으로
 * 들어간 뒤 몇 프레임 창이 남았다(리뷰 2회차 5). 프레임 루프는 이것 하나다(종전 useFrameTick 다시 그리기 루프를 합침).
 */
function useFollowAnchorFrame(boxRef, measure, onGone, onMoved = null) {
  const measureRef = useRef(measure);
  const goneRef = useRef(onGone);
  const movedRef = useRef(onMoved);
  useLayoutEffect(() => { measureRef.current = measure; goneRef.current = onGone; movedRef.current = onMoved; });
  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    const px = (v) => (v == null ? '' : `${v}px`);
    const apply = () => {
      const box = boxRef.current;
      if (!box) return;
      const { x, vert, anchorGone, moved } = measureRef.current();
      if (moved) movedRef.current?.();
      // 닫기로 했으면 React 가 창을 걷기 전(일감이 밀리면 몇 프레임)까지도 그 프레임부터 보이지 않게 한다
      if (anchorGone && goneRef.current?.()) { box.style.visibility = 'hidden'; return; }
      const next = { left: px(x), top: px(vert.top), bottom: px(vert.bottom), maxHeight: px(vert.maxHeight) };
      Object.keys(next).forEach((k) => { if (box.style[k] !== next[k]) box.style[k] = next[k]; });
    };
    let id = 0;
    const loop = () => { apply(); id = requestAnimationFrame(loop); };
    if (typeof requestAnimationFrame === 'function') id = requestAnimationFrame(loop);
    window.addEventListener(ORG_CHROME_FRAME_EVENT, apply);
    return () => {
      if (id && typeof cancelAnimationFrame === 'function') cancelAnimationFrame(id);
      window.removeEventListener(ORG_CHROME_FRAME_EVENT, apply);
    };
  }, [boxRef]);
}

export function SquadAssignPopover({
  pos, anchorSelector = null, anchorRect = null,
  squad, assignment, personName, avatar = null, othersPct = 0, othersShare = 0, counted = true,
  canEditShare = true, canEditCapacity = true, isSelf = false,
  /**
   * ③ 배정·해제 — ①과 같은 축이지만 **④(리드 지정)와는 다른 축**이라 따로 받는다.
   * 기본값을 `canEditShare` 로 흘려보내지 않고 명시 prop 으로 둔 이유: 리드는 ③을 갖고
   * ④는 못 갖는데, 한 값으로 묶어 두면 리드에게 「리드 지정」 버튼이 함께 열린다(§5-3.9).
   */
  canManageMember = true,
  /** ④ ⭐리드 지정·해제 — 조직 범위만(`hr_admin`·`manager`). **리드 제외**. */
  canAssignLead = true,
  /** 지금 이 팝오버를 **리드 자격으로** 열었는가 — ① 캡션을 그 자격에 맞춰 말한다. */
  viaLead = false,
  canRequestCapacity = false, capacityRequested = false, onRequestCapacity,
  /**
   * 이 스쿼드 자격으로 잡힌 프로젝트 계획% 합계 — 서버가 **본인 행에만** 숫자로 준다(남의 행은 `null` · §5-3.3 · PW-2325).
   * 0 이면 줄을 그리지 않고, 캐파를 그보다 작게 맞추면 경고만 한다(저장은 막지 않는다 · A32).
   */
  planSumPct = null,
  /** ① 이 잠겼을 때 그 아래에 한 줄로 더 말할 안내(번역된 글) — «내 스쿼드 캐파»의 리드 행(PW-2623). 없으면 그리지 않는다. */
  shareLockedNote = null,
  /**
   * 부제에서 «리드 지정 (스쿼드당 1명)»을 뺀다 — 리드 지정이 없는 창(«내 스쿼드 캐파» 본인 모드 · 리소스 정책서 §5-10
   * «리드 지정 · 배정 해제 · 캐파 설정 요청은 없다» · PW-2623)이 없는 기능을 알리지 않게. 기본은 종전 부제 그대로.
   */
  hideLeadHint = false,
  /** 위쪽 경계가 되는 요소의 셀렉터 — sticky 머리 줄. 그 아랫변 위로는 팝오버가 올라가지 않는다. */
  topBoundarySelector = null,
  /**
   * 창이 벗어나지 않을 판(셀렉터) — 그 판의 위·아래 끝 안에만 창을 둔다. «한눈에» 무대에서 연 창은 흰 판
   * (`.sq-pillar-wrap`)을 준다: 판 아래 범례 줄을 덮지 않게(PW-3003). 없으면 종전대로 뷰포트 기준.
   */
  boundsSelector = null,
  /**
   * 창 전체가 창 안 스크롤 없이 보이게 놓는다 — 「내 캐파」 배너 버튼(카드 보기 · «한눈에» — «한눈에»는 흰 판 안에서) · ?squad=&member= 로 연 창(카드 본문 «처음 캐파를 정할 때 창 전체가 한 화면에» ·
   * pivit-work PW-3526). 배치 규칙(§5-3.8)의 «최소 높이»를 240 대신 창 내용 전체 높이로 잰다 — 아래·위 어느 쪽에도 다 안 들어가면
   * 규칙 3(뷰포트에 맞춤). 칸을 직접 눌러 연 창은 종전대로(규칙 1 · 아래에 붙고 본문만 스크롤).
   */
  fitWhole = false,
  /**
   * 칸이 화면을 벗어나도 닫지 않는다 — 프로그램이 칸을 올려 놓고 연 창이 늦게 오는 자료에 칸이 잠깐 밀릴 때(부모가 칸을 되돌리는 동안).
   * 사람이 화면을 만지면 부모가 끈다(pivit-work PW-3526 dev 확인 27).
   */
  holdOpen = false,
  /** 칸 지키기를 끝낸 순간의 칸 위 끝(뷰포트) — 그 뒤 «칸이 움직였나»를 이 자리로 잰다. 없으면 연 때 자리 */
  heldTop = null,
  onSetShare, onSetPct, onToggleLead, onRemove, onClose,
}) {
  const L = useOrgLabels();
  // 본인 모드이고 리드 지정을 못 하는 창(조직도 «내 캐파» 배너·내 블록에서 연 팀원 창 포함) — 진입점과 무관하게 같은 글·같은 색(PW-2623).
  const selfOnly = hideLeadHint || (isSelf && !canAssignLead);
  const boxRef = useRef(null);
  // 바깥 클릭·Escape — 백드롭을 깔지 않는다. 깔면 뒤 화면 스크롤이 통째로 죽는다(PW-109).
  useDismissLayer(onClose, boxRef, SQUAD_ANCHOR_ASSIGN);
  // 배경이 스크롤되면 다시 그린다 — 아래에서 앵커를 실측해 따라간다.
  useViewportTick();
  // 스크롤 없이 자리가 바뀌어도(머리 줄 접힘 등) 칸을 따라가는 것은 아래 useFollowAnchorFrame 이 맡는다(PW-3526 · PW-3454)

  const isLead = assignment.role === 'lead';

  // ② 숫자 칸을 모두 지운 상태 (pivit-work PW-2777 · 정책 v3.54 §5-3.7 «빈 칸은 0 이 아니다»).
  // 빈 칸은 값이 아니라 저장하지 않는다 — 전에는 `clampPct('')` 가 0 이 되어 그대로 0% 로 저장됐다.
  // 칸을 떠나면 이 표시를 지워 칸이 마지막 저장 값(미설정이면 미설정)으로 돌아간다. 창을 닫아도 저장된 것이 없다.
  const [capacityDraftEmpty, setCapacityDraftEmpty] = useState(false);

  // 창 내용 전체 높이 — 머리 · 아래 줄 + 본문이 스크롤 없이 다 들어간 높이. 연 직후 한 번만 재고 묶는다(칠하기 전이라 깜빡이지 않는다).
  // 묶는 이유: 미설정 안내 · 계획 초과 경고 같은 줄이 슬라이더를 끄는 동안 생기고 사라져, 그때마다 다시 재면 창이 규칙 1 · 3 사이를 오가며 뛴다(리뷰 1회차)
  const [wholeH, setWholeH] = useState(0);
  useLayoutEffect(() => {
    if (!fitWhole || wholeH) return;
    const box = boxRef.current;
    const body = box?.querySelector('.sq-pop-body');
    if (!box || !body) return;
    const h = Math.ceil(box.offsetHeight - body.clientHeight + body.scrollHeight);
    if (h > 0) setWholeH(h);
  }, [fitWhole, wholeH]);
  const minH = fitWhole && wholeH > POP_MIN_H ? wholeH : POP_MIN_H;

  // «칸이 움직였나»의 기준 — 칸을 지키다 끝냈으면 그 순간 칸 자리(heldTop), 아니면 연 때 자리. 창 안을 누르는 것만으로 창이 뛰지 않게(리뷰 1회차)
  const baseTop = heldTop ?? (anchorRect ? anchorRect.top : null);
  // 한 번 움직였는지 — 프레임에서 켠다(렌더 중에 ref 를 읽지 않게 상태로 든다)
  const [leftSpot, setLeftSpot] = useState(false);
  const measure = () => measureAssignPopover({
    pos, anchorSelector, anchorRect, topBoundarySelector, boundsSelector, minH, holdWhole: holdOpen, baseTop, leftSpot,
  });
  const { anchorGone, x, vert } = measure();
  // 프레임마다(그리고 머리 줄 쪽 부품이 판을 옮긴 직후) 칸을 다시 재 창 자리를 «그 프레임 안에서» 바로 옮긴다 — 위 렌더 값과 같은 계산.
  // React 다시 그리기만 기다리면 휠 직후 브라우저가 그리기를 먼저 하느라 일감을 0.06~0.1초 미뤄, 머리 줄이 펴져 칸이 내려가는 동안
  // 창이 제자리에 멈춰 칸을 덮었다(pivit-work PW-3454 · 1440×900 «카드» 칸 450 → 610, 창 차 최대 −83px)
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });
  // 한 번만 닫는다 — 프레임 판정과 렌더 판정(holdOpen 이 꺼질 때 등)이 겹쳐도
  const closedRef = useRef(false);
  useFollowAnchorFrame(boxRef, measure, () => {
    if (holdOpen) return false;
    if (!closedRef.current) {
      closedRef.current = true;
      closeRef.current();
    }
    return true;
  }, () => { if (!holdOpen && fitWhole) setLeftSpot(true); });
  useEffect(() => {
    if (!anchorGone || holdOpen || closedRef.current) return;
    closedRef.current = true;
    closeRef.current();
  }, [anchorGone, holdOpen]);

  const sharePct = assignment.sharePct || 0;
  // ① 배분 합계는 **스쿼드 상태와 무관**하다 — 그 스쿼드 안의 사실이기 때문(§5-3.3).
  const allotted = othersShare + sharePct;
  const shareOver = allotted > SQUAD_BASE;

  const capacityUnset = assignment.capacitySetBy == null;
  // [캐파 설정 요청 보내기] — 미설정일 때만 보인다(§7-15). 요청한 뒤엔 «요청됨»으로 잠긴다.
  const showCapacityRequest = canRequestCapacity && capacityUnset;
  const canPressCapacityRequest = showCapacityRequest && !capacityRequested;
  // ② 캐파 합계는 완료·보관 스쿼드를 뺀다 — 분모가 "지금 이 사람의 시간" 이라서다.
  const total = othersPct + (counted ? assignment.allocationPct : 0);
  const cst = capacityState(total);
  const diff = total - CAPACITY;

  return (
    <>
      <div
        ref={boxRef}
        data-testid="squad-assign-popover"
        className="sq-pop"
        style={{ position: 'fixed', left: x, ...vert, width: POP_W, zIndex: SQUAD_MENU_Z }}
      >
        {/* 헤더(시안 17765:39343) — 사진 32 + 「이름 × 스쿼드」. 함께 흘려보내지 않는다. 스크롤 중
            대상을 잃으면 잘못된 사람의 값을 바꾼다(§5-3.8) */}
        <div className="sq-pop-head">
          <div className="sq-pop-title-row">
            {avatar}
            <p className="sq-pop-title">
              {personName} <span className="sq-pop-x">×</span> {squad.name}
            </p>
          </div>
          <p className="sq-pop-desc">
            {L(selfOnly ? 'squad.pop.descNoLead' : 'squad.pop.desc')}
          </p>
        </div>

        {/* 본문 — 넘치는 만큼 여기만 스크롤한다. `min-height: 0` 이 없으면 flex 자식이
            줄지 않아 스크롤이 걸리지 않는다(§5-3.8) */}
        <div className="sq-pop-body" data-testid="squad-assign-popover-body">
          {/* ① 스쿼드 내 비중 — 분모는 이 스쿼드의 볼륨 100. 머리는 아이콘 + 굵은 제목, 그 아래
              12px 캡션에 기준과 주인을 적는다(시안 17765:39351). */}
          <section className="sq-pop-section">
          <p className="sq-pop-axis">
            <PieChartIcon size={20} /> {L('squad.pop.shareAxis')}
          </p>
          <p className="sq-pop-axis-caption">
            <span className="sq-pop-axis-basis">{L('squad.pop.shareBasis')}</span>
            {/* 이 값의 주인은 **그 스쿼드의 리드**다(§5-3.9 ①) — 자격에 따라 말이 달라진다.
                잠긴 쪽에 「조직이 정하는 값」 이라고 쓰면 실제 주인을 가리키지 못한다. */}
            {canEditShare
              ? (viaLead
                ? <span className="sq-pop-axis-owner is-self">{L('squad.pop.shareOwnerLead')}</span>
                : <span className="sq-pop-axis-owner">{L('squad.pop.shareOwnerProxy')}</span>)
              : <span className={`sq-pop-axis-owner${selfOnly ? ' is-note' : ''}`}>{L('squad.pop.shareOwnerOther')}</span>}
          </p>
          {!canEditShare && shareLockedNote && <p className="sq-pop-axis-caption is-note" data-testid="sq-pop-share-locked-note">{shareLockedNote}</p>}
          <div className={`sq-pop-row${canEditShare ? '' : ' is-readonly'}`}>
            <div className="rsx-slider" style={{ '--rsx-slider-fill': squad.color }}>
              <div className="rsx-slider-track"><i style={{ width: `${sharePct}%` }} /></div>
              <input
                type="range" min={0} max={100} step={sliderStep(sharePct)} value={sharePct} disabled={!canEditShare}
                aria-label={L('squad.pop.shareInput')}
                onChange={(e) => onSetShare?.(clampPct(e.target.value))}
              />
              <span className="rsx-slider-ball" style={{ left: `${sharePct}%` }} />
            </div>
            <div className="rsx-entry-input">
              <input
                type="number" min={0} max={100} value={sharePct} disabled={!canEditShare}
                aria-label={L('squad.pop.shareInputDirect')}
                onChange={(e) => onSetShare?.(clampPct(e.target.value))}
              />
              <span>%</span>
            </div>
          </div>

          {/* 배분 미리보기 — 다른 팀원(회색) + 나(스쿼드색). 분모는 이 스쿼드 100 */}
          <div className={`sq-pop-preview${shareOver ? ' is-over' : ''}`} data-testid="squad-pop-share-preview">
            <div className="sq-pop-preview-head">
              <span className="sq-pop-preview-label">{L('squad.pop.sharePreview')}</span>
              {/* 초과 표식 — 빨강만으로 초과를 말하지 않는다(§5-3.2) */}
              {shareOver && <span className="sq-cap-warn"><WarningIcon size={14} /></span>}
              <span className={`sq-cap-total${shareOver ? ' is-over' : ''}`}>{allotted}</span>
              <span className="sq-cap-max">/ 100</span>
              <span className={`sq-pop-preview-state${shareOver ? ' is-over' : ''}`}>
                {allotmentNote(L, allotted)}
              </span>
            </div>
            <ShareBar
              rows={[
                { userId: 'others', label: L('squad.pop.otherMembers'), share: othersShare, pct: 0, merged: true },
                { userId: assignment.userId, label: personName, share: sharePct, pct: assignment.allocationPct, capacityUnset },
              ]}
              allotted={allotted}
              colorOf={(id) => (id === 'others' ? 'var(--text-quaternary)' : squad.color)}
              height={8}
            />
          </div>
          </section>

          {/* ② 개인 캐파 사용 — 분모는 이 사람의 캐파 100. 두 축은 **연동되지 않는다**(§5-3.3) —
              시안(17765:39341)은 가름선 대신 아이콘 머리 둘과 24 간격으로 두 축을 가른다. */}
          <section className="sq-pop-section">
          <p className="sq-pop-axis">
            <UserIcon size={20} /> {L('squad.pop.capacityAxis')}
          </p>
          <p className="sq-pop-axis-caption">
            <span className="sq-pop-axis-basis">{L('squad.pop.capacityBasis')}</span>
            {isSelf
              ? <span className="sq-pop-axis-owner is-self">{L('squad.pop.capacityOwnerSelf')}</span>
              : <span className="sq-pop-axis-owner">{L('squad.pop.capacityOwnerOther')}</span>}
          </p>
          {capacityUnset && (
            <p className="sq-pop-note">
              {L('squad.pop.capacityUnsetNote')}
            </p>
          )}
          {/* 잠긴 이유를 문장으로 말한다 — 자격이 무엇이든 결론은 하나로 끝난다(§5-3.9 6).
              «요청 보내기를 누르세요»는 그 버튼을 누를 수 있을 때만 — 이미 정한 값(0% 포함)엔 버튼이 없다(PW-2777). */}
          {!canEditCapacity && (
            <p className="sq-pop-note" data-testid="squad-pop-capacity-locked">
              {L(canPressCapacityRequest ? 'squad.pop.capacityLocked' : 'squad.pop.capacityLockedNoRequest')}
            </p>
          )}
          <div className={`sq-pop-row${canEditCapacity ? '' : ' is-readonly'}`}>
            <div className="rsx-slider" style={{ '--rsx-slider-fill': squad.color }}>
              <div className="rsx-slider-track">
                <i style={{ width: `${assignment.allocationPct}%` }} />
              </div>
              <input
                type="range" min={0} max={100} step={sliderStep(assignment.allocationPct)} value={assignment.allocationPct}
                disabled={!canEditCapacity}
                aria-label={L('squad.pop.capacityInput')}
                onChange={(e) => onSetPct?.(clampPct(e.target.value))}
              />
              <span className="rsx-slider-ball" style={{ left: `${assignment.allocationPct}%` }} />
            </div>
            <div className="rsx-entry-input">
              <input
                type="number" min={0} max={100}
                value={capacityDraftEmpty ? '' : assignment.allocationPct}
                disabled={!canEditCapacity}
                aria-label={L('squad.pop.capacityInputDirect')}
                aria-invalid={capacityDraftEmpty || undefined}
                onChange={(e) => {
                  // 빈 칸은 저장하지 않는다 — 0 은 본인이 0 을 넣었을 때만(§5-3.7)
                  if (e.target.value.trim() === '') { setCapacityDraftEmpty(true); return; }
                  setCapacityDraftEmpty(false);
                  onSetPct?.(clampPct(e.target.value));
                }}
                onInput={(e) => {
                  // 미설정 배정은 칸에 0 이 미리 차 있다. 그 0 위에 0 을 다시 치면 값이 같아 onChange 가
                  // 불리지 않아 미설정으로 남았다 — 본인이 숫자를 쳤으면 같은 값이어도 저장한다(§5-3.7 · PW-2777).
                  const v = e.currentTarget.value;
                  if (!capacityUnset || v.trim() === '') return;
                  const pct = clampPct(v);
                  if (pct === assignment.allocationPct) onSetPct?.(pct);
                }}
                onBlur={() => setCapacityDraftEmpty(false)}
              />
              <span>%</span>
            </div>
          </div>
          {capacityDraftEmpty && (
            <p className="dp-field-error sq-pop-cap-empty" role="alert" data-testid="squad-pop-capacity-empty">
              {L('squad.pop.capacityEmpty')}
            </p>
          )}

          {/* 캐파 영향 미리보기 — 이 값이 그 사람의 100 중 어디에 놓이는지 즉시 보여준다 */}
          <div
            className="sq-pop-preview"
            data-testid="squad-pop-capacity-preview"
          >
            <div className="sq-pop-preview-head">
              <span className="sq-pop-preview-label">{L('squad.pop.capacityPreview')}</span>
              {cst.key === 'over' && <span className="sq-cap-warn"><WarningIcon size={14} /></span>}
              <span className="sq-cap-total" style={{ color: cst.color }}>{total}</span>
              <span className="sq-cap-max">/ 100</span>
              <span className="sq-pop-preview-state" style={{ color: cst.color }}>
                {total === 0
                  ? L('squad.pop.stateUnassigned')
                  : diff > 0 ? L('squad.pop.stateOver', { diff }) : L('squad.pop.stateSlack', { diff: -diff })}
              </span>
            </div>
            {/* 폭은 상자에 맡긴다 — 숫자로 박으면 팝오버 폭(POP_W)이 바뀔 때마다 어긋난다.
                실제로 272 시절엔 이 막대가 상자보다 10px 넓어 본문에 가로 스크롤이
                생겼다(PW-402 가 별건으로 남겨 둔 것). */}
            <CapacityBar
              segments={[
                { id: 'others', name: L('squad.pop.otherSquads'), color: 'var(--text-quaternary)', pct: othersPct },
                { id: squad.id, name: squad.name, color: squad.color, pct: counted && !capacityUnset ? assignment.allocationPct : 0 },
              ].filter((s) => s.pct > 0)}
              total={total} width="100%" height={8}
            />
            {!counted && (
              <div className="sq-pop-note">
                {L('squad.pop.notCounted', { status: squadStatusText(L, squad.status) })}
              </div>
            )}
            {/* §5-3.6 — 안내는 이 한 조합에만. 「비중 50 · 캐파 10」 은 정상이라 경고하지 않는다 */}
            {sharePct > 0 && assignment.allocationPct === 0 && !capacityUnset && (
              <div className="sq-pop-note">
                {L('squad.pop.idleNote')}
              </div>
            )}
          </div>

          {/* 프로젝트 계획 합계 — 본인 배정에만(§5-3.3). 남의 계획%는 원장 소관이라 남의 행엔 줄도 경고도 없다 */}
          {isSelf && planSumPct > 0 && (
            <p className="sq-pop-note" data-testid="squad-pop-plan-sum">
              {L('squad.pop.planSum', { n: planSumPct })}
            </p>
          )}
          {isSelf && planSumPct > 0 && assignment.allocationPct < planSumPct && (
            <div
              className="sq-banner sq-banner-warn sq-pop-plan-warn"
              role="status"
              data-testid="squad-pop-plan-warn"
            >
              <div className="sq-banner-title">
                <WarningIcon size={14} /> {L('squad.pop.planSumWarn', { n: planSumPct })}
              </div>
            </div>
          )}

          {/* 🔴 값을 대신 넣는 버튼은 두지 않는다 — 남는 조치는 이 요청 하나다(§5-3.9 4).
              미설정이 아닌 배정에는 요청할 이유가 없어 버튼도 뜨지 않는다. */}
          {showCapacityRequest && (
            <button
              type="button"
              className="sq-btn sq-btn-sm sq-btn-outline sq-pop-cap-request"
              data-testid="squad-pop-capacity-request"
              disabled={capacityRequested}
              onClick={onRequestCapacity}
            >
              {capacityRequested
                ? L('squad.pop.requested')
                : L('squad.pop.request')}
            </button>
          )}
          </section>
        </div>

        {/* 액션 — 하단 고정. 본문과 함께 흘려보내면 팝오버가 길어졌을 때 화면 밖으로
            밀려나고, 액션이 안 보이는 상태는 편집을 끝낼 수 없는 상태와 같다(§5-3.8).
            **두 버튼의 권한 축이 다르다**(§5-3.9): 배정 해제는 스쿼드 구성이라 ③
            (리드 포함), 리드 지정은 위임을 옮기는 행위라 ④(조직만, 리드 제외)를 따른다. */}
        {(canManageMember || canAssignLead) && (
          <div className="sq-pop-foot" data-testid="squad-assign-popover-actions">
            <div className="sq-pop-actions">
              {canAssignLead && (
                <button
                  type="button" onClick={onToggleLead}
                  className={`sq-btn sq-btn-sm sq-btn-lead${isLead ? ' is-on' : ''}`}
                >
                  {L(isLead ? 'squad.pop.unsetLead' : 'squad.pop.setLead')}
                </button>
              )}
              {canManageMember && (
                <button
                  type="button" onClick={onRemove}
                  className="sq-btn sq-btn-sm sq-btn-unassign"
                >
                  {L('squad.pop.unassign')}
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </>
  );
}

/**
 * 상태 전이 이력 팝오버 — append-only 감사 로그(§5-2-A).
 * 생성 행(`fromStatus: null`)이 항상 있으므로 0건일 수 없다.
 *
 * 행이 지워지지 않고 **쌓이기만 하므로** 오래된 스쿼드는 반드시 넘친다 — 목록에
 * `maxHeight` + 스크롤을 건다(§5-3.8, 배정 편집 팝오버와 같은 규칙).
 */
export function SquadHistoryPopover({
  anchorSelector = null, squad, rows, loading, error, onRetry, onClose,
}) {
  const L = useOrgLabels();
  const boxRef = useRef(null);
  // 백드롭 없이 바깥 클릭·Escape 로 닫는다 — 이력을 보는 동안에도 뒤 화면은 움직인다(PW-109).
  // 이력은 `⋯ > 이력` 메뉴 항목에서 열리고 그 항목은 곧바로 사라지므로 제외할 트리거가 없다.
  useDismissLayer(onClose, boxRef);

  // 배치는 `AnchoredLayer` 가 카드 우상단 액션 줄을 실측해서 준다 (PW-313).
  // 종전에는 `.sq-hist { position: absolute; top: calc(100% + 6px) }` 뿐이라 카드의
  // `overflow: hidden` 에 잘리고, 창이 낮으면 300px 짜리 팝오버가 화면 아래로 넘어갔다.
  return (
    <>
      <AnchoredLayer
        anchorSelector={anchorSelector}
        align="right"
        panelRef={boxRef}
        data-testid="squad-history-popover"
        className="sq-hist"
        style={{ zIndex: SQUAD_MENU_Z }}
      >
        <p className="sq-hist-title">{L('squad.hist.title')}</p>
        {loading && <div className="sq-hist-msg">{L('squad.hist.loading')}</div>}
        {!loading && error && (
          <div>
            <div className="sq-hist-msg is-error">{L('squad.hist.failed')}</div>
            <button type="button" onClick={onRetry} className="sq-btn sq-btn-sm sq-btn-outline" style={{ marginTop: 8 }}>
              {L('squad.retry')}
            </button>
          </div>
        )}
        {!loading && !error && (
          <div
            className="sq-hist-list"
            data-testid="squad-history-list"
            style={{ maxHeight: HIST_LIST_MAX_H }}
          >
            {(rows || []).map((h, i) => (
              <div key={`${h.changedAt}-${i}`} className="sq-hist-row">
                <span
                  className="sq-hist-dot"
                  style={i === 0 ? { background: squad.color } : undefined}
                />
                <div style={{ minWidth: 0 }}>
                  <div className="sq-hist-transition">
                    {h.fromStatus ? squadStatusText(L, h.fromStatus) : L('squad.hist.created')} → {squadStatusText(L, h.toStatus)}
                  </div>
                  <div className="sq-hist-meta">
                    {h.changedBy?.name || L('squad.hist.unknownUser')} · {String(h.changedAt || '').slice(2, 16).replace(/-/g, '.').replace('T', ' ')}
                  </div>
                </div>
              </div>
            ))}
            {(!rows || rows.length === 0) && (
              <div className="sq-hist-msg">{L('squad.hist.empty')}</div>
            )}
          </div>
        )}
      </AnchoredLayer>
    </>
  );
}
