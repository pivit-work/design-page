import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { distToSegment, dropProjects, edgeScroll, judgeProjectDrop, judgeSquadDrop } from './squadDropRules.js';
import { flattenNodes } from './squadPillarLayout.js';

const PICK_PX = 6; // 이만큼 넘게 움직이면 집는다 — 안에서 떼면 지금의 클릭
const HIT_PX = 12; // 집는 자리 사방 24px 의 반
const DWELL_MS = 500; // 판 위에 머물면 놓기 목록
const TOUCH_MS = 400; // 터치는 길게 눌러 집는다
const BACK_MS = 200; // 취소하면 이름표가 원래 기둥으로 돌아가는 시간
const LIST_SLACK = 20; // 판에서 목록으로 건너가는 틈 — 이 안에서는 목록을 접지 않는다

/**
 * «한눈에» 무대 끌어 놓기의 몸짓 (정책서 §5-7-A · pivit-work PW-3890).
 * 무대(SquadPillarStage)가 누른 순간 `press` 를 부르고, 집은 뒤는 window 에서 끝까지 따라간다 — 무대 밖에 놓아도 끝을 안다.
 * 커서를 따라가는 이름표 자리는 `labelRef` 에 직접 쓰고, 판이 바뀔 때만 다시 그린다.
 */
export default function useSquadDrop({
  enabled, dim, scrollRef, svgRef, model, squads, proj, vb, canAssignSquad, onPick, onHold, onMoveStage,
}) {
  // { pid, key, phase: 'drag' | 'ask' | 'back' }
  const [carry, setCarry] = useState(null);
  const [overId, setOverId] = useState(null); // 커서 아래 판 id
  const [list, setList] = useState(null); // { nodeId, x, y }
  const [row, setRow] = useState(null); // 목록에서 커서 아래 줄 — 'squad' 또는 프로젝트 id
  const [ask, setAsk] = useState(null); // { squad, project, x, y } — 놓은 순간의 것. 다시 불러온 목록에서 빠져도 창과 사유가 남는다
  const labelRef = useRef(null);
  const listRef = useRef(null);
  const g = useRef({ press: null, on: false, x: 0, y: 0, over: null, dwell: 0, raf: 0, back: 0, dropped: false, off: null, list: null, row: null });

  const nodes = useMemo(() => new Map(flattenNodes(model.sTree).map((n) => [n.id, n])), [model.sTree]);
  const squadById = useMemo(() => new Map(squads.map((s) => [s.id, s])), [squads]);
  const squadOf = (nodeId) => { const n = nodes.get(nodeId); return n?.squad ? squadById.get(n.squad.id) || n.squad : null; };

  const tokenOf = (target) => {
    const el = target?.closest?.('[data-pillar-key], [data-pillar-tag]');
    const key = el && (el.getAttribute('data-pillar-key') || el.getAttribute('data-pillar-tag'));
    return key ? model.tokens.find((t) => t.key === key) || null : null;
  };
  /** 누른 자리의 사람 — 그림을 맞히지 못해도 화면에서 12px 안이면 집는다(멀리 줄인 2D) */
  const tokenNear = (x, y, target) => {
    // 글자뿐인 이름표는 옆 사람 윗면을 덮는다 — 그 밑에 기둥이 있으면 기둥 주인을 집는다(§5-7-A «누른 윗면의 그 사람»)
    const under = target?.closest?.('.sq-pillar-tag.is-name')
      && (document.elementsFromPoint?.(x, y) ?? []).find((e) => e.closest?.('[data-pillar-key]'));
    const hit = tokenOf(under || target);
    if (hit || !svgRef.current?.contains(target)) return hit;
    const r = svgRef.current.getBoundingClientRect();
    if (!r.width) return null; // 아직 안 그려졌다
    const s = r.width / vb.w;
    const px = ([sx, sy]) => [r.left + (sx - vb.x) * s, r.top + (sy - vb.y) * s];
    let best = null; let min = HIT_PX;
    model.tokens.forEach((t) => {
      const d = distToSegment(x, y, px(proj.iso(t.S.x, t.S.y, t.S.z)), px(proj.iso(t.S.x, t.S.y, t.S.z + t.h)));
      if (d <= min) { min = d; best = t; }
    });
    return best;
  };
  const nodeAt = (target) => {
    if (!svgRef.current?.contains(target)) return null;
    const tk = tokenOf(target);
    return tk ? tk.squadPlateId : target.closest('[data-pillar-node]')?.getAttribute('data-pillar-node') || null;
  };

  const showList = (v) => { g.current.list = v; setList(v); };
  const showRow = (v) => { if (g.current.row !== v) { g.current.row = v; setRow(v); } };
  const placeLabel = () => {
    const el = labelRef.current;
    if (!el) return;
    const w = el.offsetWidth;
    // 목록 · 확인 창이 떠 있으면 그 바깥쪽에 — 줄과 제목을 덮지 않게
    const box = (listRef.current || document.querySelector('.sq-drop-pop'))?.getBoundingClientRect();
    const left = !box ? g.current.x + 14 : box.left - w - 8 >= 8 ? box.left - w - 8 : box.right + 8;
    el.style.left = `${Math.min(left, window.innerWidth - w - 8)}px`;
    el.style.top = `${Math.min(g.current.y + 14, window.innerHeight - el.offsetHeight - 8)}px`;
  };
  // 이름표가 처음 그려질 때 · 사유가 붙어 커질 때 · 목록이나 확인 창이 떴을 때
  useLayoutEffect(() => { if (carry && carry.phase !== 'back') placeLabel(); });

  const settle = () => {
    const s = g.current;
    window.clearTimeout(s.dwell); cancelAnimationFrame(s.raf);
    s.off?.(); s.off = null; s.press = null; s.on = false; s.over = null;
    setOverId(null); showList(null); showRow(null);
  };
  const back = () => {
    const s = g.current;
    setAsk(null);
    const el = labelRef.current;
    const key = s.key;
    const home = key && [...(svgRef.current?.querySelectorAll('[data-pillar-key]') ?? [])].find((e) => e.getAttribute('data-pillar-key') === key);
    if (!el || !home || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) { setCarry(null); return; }
    const r = home.getBoundingClientRect();
    el.style.transition = `left ${BACK_MS}ms ease-out, top ${BACK_MS}ms ease-out, opacity ${BACK_MS}ms ease-in`;
    el.style.left = `${r.left}px`; el.style.top = `${r.top}px`; el.style.opacity = '0';
    setCarry((c) => (c ? { ...c, phase: 'back' } : c));
    s.back = window.setTimeout(() => setCarry(null), BACK_MS);
  };
  const cancel = () => { settle(); back(); };

  const track = (target) => {
    const s = g.current;
    placeLabel();
    const inList = !!listRef.current?.contains(target);
    showRow(inList ? target.closest('[data-drop-row]')?.getAttribute('data-drop-row') || null : null);
    const id = inList ? s.list?.nodeId ?? null : nodeAt(target);
    if (s.list && !inList && id !== s.list.nodeId) {
      const r = listRef.current?.getBoundingClientRect();
      const near = r && s.x > r.left - LIST_SLACK && s.x < r.right + LIST_SLACK && s.y > r.top - LIST_SLACK && s.y < r.bottom + LIST_SLACK;
      if (!near) showList(null);
    }
    if (id === s.over) return;
    s.over = id;
    setOverId(id);
    window.clearTimeout(s.dwell);
    if (!id || s.list?.nodeId === id || dropProjects(squadOf(id)).length === 0) return;
    s.dwell = window.setTimeout(() => { if (s.on && s.over === id) showList({ nodeId: id, x: s.x, y: s.y }); }, DWELL_MS);
  };
  const under = () => document.elementFromPoint?.(g.current.x, g.current.y) ?? null;
  const roll = () => {
    const s = g.current; const el = scrollRef.current;
    if (!s.on) return;
    // 놓기 목록이 길면 위아래 끝에서 목록이 움직인다 — 손가락으로 집은 채로는 스크롤할 길이 없다
    if (listRef.current?.contains(under())) {
      const dy = edgeScroll(s.x, s.y, listRef.current.getBoundingClientRect(), 28, 6)[1];
      const was = listRef.current.scrollTop;
      if (dy) listRef.current.scrollTop += dy;
      if (listRef.current.scrollTop !== was) live.current.track(under());
    } else if (el) {
      const [dx, dy] = edgeScroll(s.x, s.y, el.getBoundingClientRect());
      if (dx || dy) {
        const was = [el.scrollLeft, el.scrollTop];
        onMoveStage();
        el.scrollLeft += dx; el.scrollTop += dy;
        if (el.scrollLeft !== was[0] || el.scrollTop !== was[1]) live.current.track(under());
      }
    }
    s.raf = requestAnimationFrame(() => live.current.roll());
  };
  const pick = () => {
    const s = g.current;
    window.clearTimeout(s.back);
    s.on = true; s.key = s.press.tk.key;
    // 앞 끌기의 이름표가 돌아가는 중이면 그 움직임을 걷는다
    if (labelRef.current) { labelRef.current.style.transition = ''; labelRef.current.style.opacity = ''; }
    onPick(s.x, s.y);
    setAsk(null);
    setCarry({ pid: s.press.tk.x.id, key: s.press.tk.key, phase: 'drag' });
    s.raf = requestAnimationFrame(() => live.current.roll());
  };
  const move = (x, y, target) => {
    const s = g.current;
    s.x = x; s.y = y;
    if (!s.on) {
      if (!s.press || Math.hypot(x - s.press.x, y - s.press.y) <= PICK_PX) return;
      live.current.pick();
    }
    live.current.track(target);
  };
  const drop = (target) => {
    const s = g.current;
    if (!s.on) { settle(); return; }
    live.current.track(target);
    // 끌기 끝에 브라우저가 이어 보내는 클릭은 누른 것이 아니다
    s.dropped = true; window.setTimeout(() => { s.dropped = false; }, 0);
    const rowId = s.row; const inList = !!listRef.current?.contains(target);
    const squad = squadOf(inList ? s.list?.nodeId : s.over);
    const at = { x: s.x, y: s.y };
    let next = null;
    if (squad && inList && rowId && rowId !== 'squad') {
      const project = squad.projects?.find((p) => p.id === rowId);
      if (project && judgeProjectDrop({ project, squad, userId: s.press.tk.x.id, squads, canAssignSquad }).ok) next = { squad, project, ...at };
    } else if (squad && (!inList || rowId === 'squad') && judgeSquadDrop(squad, s.press.tk.x.id, canAssignSquad).ok) {
      next = { squad, project: null, ...at };
    }
    if (!next) { cancel(); return; }
    settle();
    setAsk(next);
    setCarry((c) => (c ? { ...c, phase: 'ask' } : c));
  };
  // window 에 건 손잡이가 늘 최신 값(모델 · 권한)을 읽게 한다
  const live = useRef({});
  useLayoutEffect(() => { live.current = { move, drop, cancel, pick, track, roll }; });

  const press = (e) => {
    if (!enabled || g.current.saving) return false; // 저장을 기다리는 창을 다른 끌기가 밀어내지 않는다
    const tk = tokenNear(e.clientX, e.clientY, e.target);
    if (!tk) return false;
    const s = g.current;
    s.off?.();
    onHold();
    s.press = { tk, x: e.clientX, y: e.clientY }; s.x = e.clientX; s.y = e.clientY;
    const onMove = (ev) => {
      // 창 밖에서 손을 떼 놓친 경우 — 단추가 안 눌린 채 돌아왔다
      if (ev.buttons === 0) { if (s.on) live.current.cancel(); else settle(); return; }
      live.current.move(ev.clientX, ev.clientY, ev.target);
    };
    const onUp = (ev) => { if (ev.button === 0) live.current.drop(ev.target); };
    const onKey = (ev) => {
      if (ev.key !== 'Escape' || !s.on) return;
      ev.preventDefault(); ev.stopPropagation();
      // 아직 눌린 채다 — 손을 떼며 오는 클릭도 누른 것이 아니다
      s.dropped = true;
      window.addEventListener('mouseup', () => window.setTimeout(() => { s.dropped = false; }, 0), { once: true });
      live.current.cancel();
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('keydown', onKey, true);
    s.off = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('keydown', onKey, true);
    };
    return true;
  };

  // 터치 — 0.4초 눌러 집고, 그 전에 움직이면 브라우저가 무대를 옮긴다. 두 손가락은 확대라 집지 않는다
  const pressRef = useRef(null);
  useLayoutEffect(() => { pressRef.current = { tokenNear, settle }; });
  useEffect(() => {
    const el = scrollRef.current;
    if (!enabled || !el) return undefined;
    const s = g.current;
    let timer = 0; let mine = false;
    const stop = () => { window.clearTimeout(timer); timer = 0; };
    const abort = () => { stop(); if (mine && s.on) live.current.cancel(); else if (mine) pressRef.current.settle(); mine = false; };
    const start = (e) => {
      if (e.touches.length !== 1) { abort(); return; }
      if (s.saving) return;
      const t = e.touches[0];
      const tk = pressRef.current.tokenNear(t.clientX, t.clientY, e.target);
      if (!tk) return;
      mine = true;
      s.press = { tk, x: t.clientX, y: t.clientY }; s.x = t.clientX; s.y = t.clientY;
      timer = window.setTimeout(() => { timer = 0; live.current.pick(); }, TOUCH_MS);
    };
    const moveT = (e) => {
      if (!mine) return;
      const t = e.touches[0];
      if (!s.on) {
        if (Math.hypot(t.clientX - s.press.x, t.clientY - s.press.y) > PICK_PX) abort();
        return;
      }
      e.preventDefault();
      s.x = t.clientX; s.y = t.clientY;
      live.current.track(document.elementFromPoint?.(t.clientX, t.clientY) ?? null);
    };
    const end = (e) => {
      stop();
      if (!mine) return;
      mine = false;
      if (!s.on) { pressRef.current.settle(); return; }
      e.preventDefault();
      live.current.drop(document.elementFromPoint?.(s.x, s.y) ?? null);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', moveT, { passive: false });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', abort);
    return () => {
      abort();
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', moveT);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', abort);
    };
  }, [enabled, scrollRef]);

  // 보는 방식(2D · 3D)을 바꾸거나 끌 수 없게 되면 창을 닫고 저장하지 않는다
  const setSaving = useCallback((on) => { g.current.saving = on; }, []);
  const dismiss = useCallback(() => { setAsk(null); setCarry(null); }, []);
  const shown = useRef(dim);
  useEffect(() => {
    if (shown.current === dim && enabled) return;
    shown.current = dim;
    pressRef.current.settle();
    dismiss();
  }, [dim, enabled, dismiss]);
  useEffect(() => {
    const s = g.current;
    return () => { window.clearTimeout(s.dwell); window.clearTimeout(s.back); cancelAnimationFrame(s.raf); s.on = false; s.off?.(); };
  }, []);

  return {
    carry, overId, list, row, ask, labelRef, listRef, squadOf, squadById, press, back, dismiss,
    setSaving,
    /** 방금 놓은 끌기에 이어 온 클릭인가 */
    justDropped: () => g.current.dropped,
    active: () => g.current.on,
  };
}
