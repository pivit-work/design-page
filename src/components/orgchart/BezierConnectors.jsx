import { useRef, useEffect, useLayoutEffect } from 'react';
import { connectorPath } from './connectorPath.js';

// 대표 직속 곁가지가 부서 카드에 닿는 높이 — 카드 제목 줄의 가운데(padding 20 + 줄 높이 28 / 2).
const STAFF_STUB_Y = 34;

/**
 * highlightIds — 강조할 조직 단위 id 를 회사 루트부터 차례로 (§5.4-B 내 소속 연결선 강조). 안 주면 강조가 없다.
 * 두 id 가 모두 목록에 있는 부모→자식 선과, 그 길을 지나는 사람 카드 줄(마지막 단위에서는 본인 카드
 * `data-self` 까지)을 회색 위에 한 번 더 긋는다. 대표 직속 곁가지 아래면 트렁크는 함께 쓰는 선이라 회색으로 둔다.
 *
 * `.org-node[data-faded="true"]` — 그 노드로 들어오는 선 · 그 노드 안 사람 카드로 내려가는 선 · 그 아래 하위로 가는 선을
 * 보통 선과 같은 색(CSS)에 불투명도 .6 으로 따로 긋는다(스쿼드 구조 그림의 완료·보관 스쿼드 · pivit-work PW-2957). 표시가 없는 화면은 그대로다.
 * 직각 선이 형제의 진한 선과 겹치는 구간은 진한 선이 보인다(기획 v3.69 §5-6-B 가 허용).
 */
const FADED_OPACITY = 0.6;

// 선의 가짓수(보통 · 점선 · 강조 · 흐림)가 같으면 있는 path 의 값만 바꾼다 — 요소를 갈아 끼우면 판 전체의 스타일이 다시 계산된다(PW-3726)
function writePaths(svg, html) {
  const next = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  next.innerHTML = html;
  const olds = [...svg.children];
  const news = [...next.children];
  if (olds.length !== news.length || news.some((n, i) => n.getAttribute('class') !== olds[i].getAttribute('class'))) {
    svg.innerHTML = html;
    return;
  }
  news.forEach((n, i) => {
    const p = olds[i];
    delete p.dataset.w;   // 집는 중 굵기 보정(fixLive)이 적어 둔 바탕 굵기 — 새로 그린 굵기에서 다시 센다
    p.setAttribute('d', n.getAttribute('d'));
    p.style.strokeWidth = n.style.strokeWidth;
  });
}

export default function BezierConnectors({ containerRef, scale, lineStyle = 'ortho', highlightIds }) {
  const svgRef = useRef(null);
  const rafRef = useRef(null);
  // 그리는 배율은 화면에 걸린 배율로 — 배율이 바뀐 화면이 그려진 뒤(effect 정리 전) 옛 반복이 한 번 더 돌면
  // 옛 배율로 선을 그어 150ms 동안 굵기·자리가 카드와 어긋났다(PW-3726 리뷰 2회차). 그리기 직전(layout effect)에 적는다.
  const scaleRef = useRef(scale);
  const paintRef = useRef(null);
  const paintedRef = useRef(null);   // 지금 svg 에 넣어 둔 선(html)
  useLayoutEffect(() => {
    if (scaleRef.current === scale) return;
    scaleRef.current = scale;
    // 배율이 바뀐 카드가 화면에 나가기 전에 선도 같은 배율로 긋는다 — 아래 150ms 뒤의 다시 재기를 기다리면 그동안 선이 카드에서 떨어져 보인다(PW-3726).
    // 이때 집는 중 덧건 배율이 아직 남아 있을 수 있다(React 가 이동을 새로 쓰면 사라지고, 아니면 부모 usePanZoom 이 뒤에 걷는다) — 남은 만큼 더 나눈다
    const pan = containerRef.current?.closest('[data-live-zoom]');
    const live = Number(/scale\(([^)]+)\)/.exec(pan?.style.transform ?? '')?.[1]) || 1;
    paintRef.current?.((scale || 1) * live);
  }, [scale, containerRef]);
  // 배열은 렌더마다 새로 올 수 있다 — 문자열로 묶어 effect 를 다시 걸지 않는다.
  const highlightKey = highlightIds && highlightIds.length > 0 ? highlightIds.join('\n') : '';

  useEffect(() => {
    if (!containerRef.current) return;

    // 집는 중(usePanZoom · PW-3726) — 이동 상자에 배율이 덧걸려 화면 좌표가 상태 배율과 어긋난다.
    // 선은 카드와 같은 상자 안에 있어 함께 커지고 줄어드니 다시 재지 않고, 멎어 상태로 넘긴 뒤 잰다.
    // 굵기만은 덧건 배율에 맞춰 멈춘 화면과 같은 규칙(축소해도 화면 2px · 아래 keep)으로 고쳐 둔다 — 집는 동안에도 2px 아래로 안 간다.
    // 굵기는 그 선을 그린 배율(svg data-s)에서 지금 보이는 배율(상태 배율 × 덧건 배율)로 옮겨 셈한다 — 넘긴 직후 다시 그리기 전에 또 집어도 맞다
    const fixLive = () => {
      const svg = svgRef.current;
      const container = containerRef.current;
      const live = container?.closest('[data-live-zoom]');
      if (!svg || !live) return false;
      const now = scaleRef.current || 1;
      const drawnAt = Number(svg.dataset.s) || now;
      const k = Number(live.getAttribute('data-live-zoom')) || 1;
      const f = Math.min(1, drawnAt) / Math.min(1, now * k);
      svg.querySelectorAll('path').forEach((p) => {
        if (p.dataset.w == null) p.dataset.w = p.style.strokeWidth || '';
        if (p.dataset.w) p.style.strokeWidth = `${parseFloat(p.dataset.w) * f}px`;
      });
      return true;
    };

    // s — 화면 좌표를 판 안 좌표로 되돌릴 배율. 굵기는 늘 판에 걸린 배율(scaleRef)로 셈한다
    const paint = (s) => {
      const svg = svgRef.current;
      const container = containerRef.current;
      if (!svg || !container) return;
      const drawnAt = scaleRef.current || 1;
      const containerRect = container.getBoundingClientRect();
      let pathData = '';
      // 직속 칸으로 가는 보고선 — 소속선과 가르려고 점선으로 따로 긋는다.
      let dashedPathData = '';
      const hi = highlightKey ? new Set(highlightKey.split('\n')) : null;
      let hiPathData = '';
      let hiDashedPathData = '';
      let fadedPathData = '';
      const isFaded = el => !!el && el.dataset.faded === 'true';
      const isOn = el => !!(hi && el && hi.has(el.dataset.nodeId));
      // 강조 길이 이 노드에서 트렁크를 타고 아래 하위 줄로 이어지나. 대표 직속 곁가지(staff-branch)로 가는 길은 세지 않는다 —
      // 그 길이면 카드 아래 인원 줄 · 직속 칸 점선 · 트렁크는 회색이고 곁가지만 강조한다(§5.4-B · TC-ORG-124 5 · pivit-work PW-3285).
      const childOnPath = el => isOn(el) && [...el.querySelectorAll(':scope > .children-row > .child-branch > .org-node')].some(isOn);

      const orgNodes = container.querySelectorAll('.org-node');
      orgNodes.forEach(parentNode => {
        const childrenRow = parentNode.querySelector(':scope > .children-row');
        const staffBlock = parentNode.querySelector(':scope > .staff-branches');
        const directSlot = parentNode.querySelector(':scope > .direct-slot');
        if (!childrenRow && !staffBlock && !directSlot) return;

        const membersList = parentNode.querySelector(':scope > .members-list');
        const deptCard = parentNode.querySelector(':scope > .dept-card');
        let parentBottom = deptCard;
        if (membersList) {
          const attachedMembers = membersList.querySelectorAll(':scope > .member-node:not([data-detached="true"]), :scope > .is-ceo-group');
          parentBottom = attachedMembers.length > 0 ? attachedMembers[attachedMembers.length - 1] : deptCard;
          // 공동대표 줄 — 아래로 가는 선은 대표 한 명이 아니라 줄 전체 가운데에서 떠난다(보고선은 카드 한 장에서 · §3-0).
          if (membersList.classList.contains('is-ceo-row')) parentBottom = membersList;
        }
        if (!parentBottom) return;

        const parentRect = parentBottom.getBoundingClientRect();
        const px = (parentRect.left + parentRect.width / 2 - containerRect.left) / s;
        let py = (parentRect.bottom - containerRect.top) / s;

        // 직속 칸은 카드(와 소속 인원) 바로 아래다. 하위 조직으로 가는 선은 칸 아래에서 이어진다.
        const parentOn = isOn(parentNode);
        if (directSlot) {
          const r = directSlot.getBoundingClientRect();
          const seg = `M ${px} ${py} V ${(r.top - containerRect.top) / s} `;
          dashedPathData += seg;
          if (childOnPath(parentNode)) hiDashedPathData += seg;
          py = (r.bottom - containerRect.top) / s;
        }
        if (!childrenRow && !staffBlock) return;

        // 대표 직속 곁가지(§5.6) — 세로선에서 조직마다 오른쪽으로 가지 하나. 연결선 모양과
        // 무관하게 직선이다. 최상위 조직 줄로 가는 선은 이 블록 아래에서 이어진다.
        if (staffBlock) {
          let trunkEnd = py;
          staffBlock.querySelectorAll(':scope > .staff-branch').forEach(branch => {
            const card = branch.querySelector(':scope > .org-node > .dept-card');
            if (!card) return;
            const r = card.getBoundingClientRect();
            const by = (r.top - containerRect.top) / s + Math.min(STAFF_STUB_Y, r.height / s / 2);
            const cardLeft = (r.left - containerRect.left) / s;
            const stub = `M ${px} ${by} H ${cardLeft} `;
            pathData += stub;
            if (parentOn && isOn(branch.querySelector(':scope > .org-node'))) hiPathData += stub;
            trunkEnd = by;
          });
          if (childrenRow) trunkEnd = (staffBlock.getBoundingClientRect().bottom - containerRect.top) / s;
          pathData += `M ${px} ${py} V ${trunkEnd} `;
          // 아래 하위 줄로 가는 길이면 트렁크도 그 길이다. 곁가지로 가는 길이면 회색 그대로(§5.4-B).
          if (parentOn && childrenRow && [...childrenRow.querySelectorAll(':scope > .child-branch > .org-node')].some(isOn)) {
            hiPathData += `M ${px} ${py} V ${trunkEnd} `;
          }
          py = trunkEnd;
        }
        if (!childrenRow) return;

        const branches = childrenRow.querySelectorAll(':scope > .child-branch');
        branches.forEach(branch => {
          const childDept = branch.querySelector(':scope > .org-node > .dept-card');
          if (!childDept) return;
          const childRect = childDept.getBoundingClientRect();
          const cx = (childRect.left + childRect.width / 2 - containerRect.left) / s;
          const cy = (childRect.top - containerRect.top) / s;
          const seg = connectorPath(px, py, cx, cy, lineStyle);
          if (isFaded(parentNode) || isFaded(branch.querySelector(':scope > .org-node'))) fadedPathData += seg;
          else pathData += seg;
          if (parentOn && isOn(branch.querySelector(':scope > .org-node'))) hiPathData += seg;
        });
      });

      orgNodes.forEach(node => {
        const deptCard = node.querySelector(':scope > .dept-card');
        const membersList = node.querySelector(':scope > .members-list');
        if (!deptCard || !membersList) return;

        const deptRect = deptCard.getBoundingClientRect();
        const dx = (deptRect.left + deptRect.width / 2 - containerRect.left) / s;
        const dy = (deptRect.bottom - containerRect.top) / s;

        // 대표와 구성원이 섞인 카드면 맨 앞 대표 묶음(`.is-ceo-group`)이 사람 카드 한 장처럼 줄에 선다.
        const members = membersList.querySelectorAll(':scope > .member-node, :scope > .is-ceo-group');
        // 길 위의 단위면: 본인 카드가 있으면 거기까지, 없으면 하위로 가는 선이 마지막 카드에서 떠나므로 줄 전부.
        const hasSelf = !!membersList.querySelector(':scope > .member-node[data-self="true"], :scope > .is-ceo-group > .member-node[data-self="true"]');
        let memberHi = isOn(node) && (hasSelf || childOnPath(node));
        let lastX = dx;
        let lastY = dy;
        // 공동대표 카드 한 장 — 회사 카드에서 그 카드 가운데로 선 하나만 긋고, 안의 대표끼리는 잇지 않는다(서로의 상급자가 아니다 · §3-0).
        const ceoRow = membersList.classList.contains('is-ceo-row');
        if (ceoRow) {
          const rowRect = membersList.getBoundingClientRect();
          const seg = connectorPath(dx, dy, (rowRect.left + rowRect.width / 2 - containerRect.left) / s, (rowRect.top - containerRect.top) / s, lineStyle);
          if (isFaded(node)) fadedPathData += seg;
          else pathData += seg;
          if (memberHi) hiPathData += seg;
          return;
        }
        // 회사 단위 없는 옛 조직처럼 대표와 구성원이 한 카드에 세로로 서면, 대표 다음 대표로는 선을 긋지 않는다(같은 까닭).
        let prevCeo = false;
        members.forEach((memberEl) => {
          const isDetached = memberEl.dataset.detached === 'true';
          if (isDetached) return;

          const mRect = memberEl.getBoundingClientRect();
          const targetX = (mRect.left + mRect.width / 2 - containerRect.left) / s;
          const targetY = (mRect.top - containerRect.top) / s;

          const isGroup = memberEl.classList.contains('is-ceo-group');
          const isCeoCard = isGroup || !!memberEl.querySelector('.role-badge-ceo');
          const seg = prevCeo && isCeoCard ? '' : connectorPath(lastX, lastY, targetX, targetY, lineStyle);
          prevCeo = isCeoCard;
          if (isFaded(node)) fadedPathData += seg;
          else pathData += seg;
          if (memberHi) hiPathData += seg;
          if (memberEl.dataset.self === 'true' || (isGroup && memberEl.querySelector('.member-node[data-self="true"]'))) memberHi = false;

          lastX = targetX;
          lastY = (mRect.bottom - containerRect.top) / s;
        });
      });

      // 굵기 — 회색 2px · 강조 3px, 줄여도 화면에서 그 굵기 아래로 안 내려가고 키우면 함께 굵어진다
      // (pivit-specs org-chart-public-card-spec.md §5.1 · §5.4-B · 2026-11-26 · pivit-work PW-3285). 직속 점선은 1px 그대로.
      const keep = 1 / Math.min(1, drawnAt);
      const solid = `style="stroke-width:${2 * keep}px"`;
      // 색은 CSS(.connector-svg path · --border-primary)가 칠한다 — 값을 박지 않는다(check:direct-paint)
      let html = `<path d="${pathData}" fill="none" ${solid} stroke-linejoin="round"/>`
        + (dashedPathData ? `<path class="connector-direct" d="${dashedPathData}" fill="none" stroke="#d2d6db" stroke-width="1" stroke-dasharray="4 3"/>` : '')
        // 강조선은 회색선 위에 — 나중에 넣는 것이 위에 그려진다.
        + (hiPathData ? `<path class="connector-highlight" d="${hiPathData}" fill="none" style="stroke-width:${3 * keep}px" stroke-linejoin="round"/>` : '')
        + (hiDashedPathData ? `<path class="connector-highlight connector-direct" d="${hiDashedPathData}" fill="none" stroke-dasharray="4 3"/>` : '');
      // 흐린 선은 맨 앞(보통 선 아래) — 형제와 같이 쓰는 구간은 진한 선이 위에 온다. 색은 적지 않고 보통 선과 같은
      // CSS(.connector-svg path · 테마별 --border-primary)를 받는다(색을 박으면 다크 테마에서 흐린 선이 더 밝아진다).
      if (fadedPathData) {
        html = `<path class="connector-faded" d="${fadedPathData}" fill="none" ${solid} stroke-linejoin="round" opacity="${FADED_OPACITY}"/>${html}`;
      }
      // 그대로면 다시 쓰지 않는다 — 선을 갈아 끼울 때마다 판 전체(큰 조직 8,000개)의 스타일이 다시 계산돼 가만히 있어도 프레임마다 19ms 를 썼다(PW-3726)
      if (svg.dataset.s === String(drawnAt) && paintedRef.current === html) return;
      svg.dataset.s = String(drawnAt);
      paintedRef.current = html;
      writePaths(svg, html);
    };
    paintRef.current = paint;

    const draw = () => {
      if (!svgRef.current || !containerRef.current) return;
      if (!fixLive()) paint(scaleRef.current || 1);
      rafRef.current = requestAnimationFrame(draw);
    };

    // 배율이 바뀐 뒤 150ms 기다려 다시 재는 동안에도 집는 중 굵기 보정은 매 프레임 돈다(끊어 집기 — 넘긴 직후 다시 집음 · PW-3726)
    const waitLive = () => { fixLive(); rafRef.current = requestAnimationFrame(waitLive); };
    rafRef.current = requestAnimationFrame(waitLive);
    const timer = setTimeout(() => { cancelAnimationFrame(rafRef.current); rafRef.current = requestAnimationFrame(draw); }, 150);
    return () => { clearTimeout(timer); cancelAnimationFrame(rafRef.current); };
  }, [containerRef, scale, lineStyle, highlightKey]);

  return (
    <svg ref={svgRef} className="connector-svg" data-line-style={lineStyle} style={{ width: '100%', height: '100%', position: 'absolute', top: 0, left: 0, pointerEvents: 'none', overflow: 'visible' }} />
  );
}
