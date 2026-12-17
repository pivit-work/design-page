import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { edgeScroll } from './squadDropRules.js';

const PICK_PX = 6; // 이만큼 넘게 움직이면 집는다 — 안에서 떼면 지금의 클릭(useSquadDrop 과 같다)
const TOUCH_MS = 400; // 터치는 길게 눌러 집는다(useSquadDrop 과 같다 · 정책서 §5-7-A «집기»)
const REJUDGE_MS = 100; // 같은 곳에 머무는 동안 다시 가르는 간격 — «0.6초 머물면 합치기»가 손을 안 움직여도 바뀐다

/**
 * 기둥 무대 «다듬기» 끌어 놓기의 몸짓 (pivit-work PW-3920 · AX 조직도 기획서 §3 ④ · 정책 §3.3-A · §3.4).
 * 무대는 집기 · 놓을 곳 가리기 · 고스트만 한다. 놓을 수 있나 · 놓으면 무엇이 바뀌나는 앱이 `edit.judge` · `edit.onDrop` 으로 정한다.
 *
 * 집는 것: 사람 기둥(이름표 포함) · 에이전트 낮은 기둥 · 판. 빈 곳에서 시작한 끌기는 무대 옮기기 그대로다.
 * 놓는 곳: 판 몸통 · 판 머리(조직장 · 리드 자리) · 판 아래 가장자리 · 사람 기둥 · 무대 빈 곳 · 무대 아래 줄(edit.strips).
 * 몸짓은 «한눈에» 끌기(useSquadDrop · 정책서 §5-7-A)와 같다 — 마우스는 6px 넘게 끌면, 터치는 0.4초 눌러 집고,
 * 끄는 동안 커서가 무대 가장자리에 가면 무대가 저절로 옮겨 간다(edgeScroll).
 *
 * @param {object} p
 * @param {boolean} p.enabled
 * @param {object} p.edit  { judge(item, target, mods), onDrop(item, target, mods), canPick?(item) }
 * @param {'org'|'squad'} p.view
 * @param {(nodeId: string) => string | null} p.plateIdOf  판 node id → 앱의 조직 · 스쿼드 id(놓을 곳이 아니면 null)
 * @param {(target: Element) => object | null} p.tokenOf  누른 곳의 사람 기둥(model.tokens 의 것)
 * @param {(target: Element) => object | null} p.agentOf  누른 곳의 에이전트 기둥(model.agentTokens 의 것)
 * @param {{ current: HTMLElement | null }} p.scrollRef  무대(빈 곳을 가른다)
 * @param {() => void} p.onPick  집는 순간 — 무대가 카드 · 고름을 닫는다
 * @param {() => void} [p.onMoveStage]  끄는 동안 무대가 저절로 옮겨 가는 순간 — 무대가 «가운데 맞춤»을 거둔다
 */
export default function useStageEdit({ enabled, edit, view, plateIdOf, tokenOf, agentOf, scrollRef, onPick, onMoveStage }) {
  // { item, alt } — 집은 것
  const [carry, setCarry] = useState(null);
  // { target, verdict: { ok, text, merge } } — 커서 아래 놓을 곳과 앱의 판정
  const [over, setOver] = useState(null);
  const labelRef = useRef(null);
  const g = useRef({ press: null, on: false, x: 0, y: 0, alt: false, el: null, key: '', since: 0, timer: 0, raf: 0, off: null, dropped: false });

  /** 누른 곳에서 집을 것 — 사람 기둥 · 에이전트 기둥 · 판 */
  const itemAt = (el) => {
    const tk = tokenOf(el);
    if (tk) {
      const from = view === 'org' ? plateIdOf(tk.orgPlateId) : tk.a?.squadId ?? null;
      return { kind: 'person', id: tk.x.id, from };
    }
    const ag = agentOf(el);
    if (ag) return { kind: 'agent', id: ag.agent.id, from: plateIdOf(ag.orgPlateId) };
    const nd = el?.closest?.('[data-pillar-node]')?.getAttribute('data-pillar-node');
    const id = nd ? plateIdOf(nd) : null;
    return id ? { kind: 'plate', id } : null;
  };

  /** 커서 아래 놓을 곳 후보 — 앞에서부터 앱이 판정을 준 첫 것을 쓴다 */
  const candidates = (el) => {
    if (!el) return [];
    const strip = el.closest?.('[data-drop-strip]')?.getAttribute('data-drop-strip');
    if (strip) return [{ kind: 'strip', id: strip }];
    const zone = el.closest?.('[data-drop-zone]')?.getAttribute('data-drop-zone');
    if (zone) {
      const [part, ...rest] = zone.split(':');
      return [{ kind: 'plate', id: rest.join(':'), part }];
    }
    const tk = tokenOf(el);
    if (tk) {
      const nodeId = view === 'org' ? tk.orgPlateId : tk.squadPlateId;
      const plate = plateIdOf(nodeId);
      // 조직장 · 리드 기둥이 선 곳이 판 머리 자리다 — 에이전트는 그 사람에게(책임자), 사람은 그 자리에(조직장 · 리드)
      const seat = (view === 'org' ? tk.head : tk.lead) && plate ? [{ kind: 'plate', id: plate, part: 'head' }] : [];
      return [{ kind: 'person', id: tk.x.id, plate }, ...seat, ...(plate ? [{ kind: 'plate', id: plate, part: 'body' }] : [])];
    }
    const ag = agentOf(el);
    if (ag) {
      const plate = plateIdOf(ag.orgPlateId);
      return plate ? [{ kind: 'plate', id: plate, part: 'body' }] : [];
    }
    const nd = el.closest?.('[data-pillar-node]')?.getAttribute('data-pillar-node');
    if (nd) {
      const plate = plateIdOf(nd);
      return plate ? [{ kind: 'plate', id: plate, part: 'body' }] : [];
    }
    return scrollRef.current?.contains(el) ? [{ kind: 'empty' }] : [];
  };
  const keyOf = (t) => (t ? `${t.kind}|${t.id ?? ''}|${t.part ?? ''}` : '');

  const placeLabel = () => {
    const el = labelRef.current;
    if (!el) return;
    const s = g.current;
    el.style.left = `${Math.min(s.x + 14, window.innerWidth - el.offsetWidth - 8)}px`;
    el.style.top = `${Math.min(s.y + 14, window.innerHeight - el.offsetHeight - 8)}px`;
  };
  useLayoutEffect(() => { if (carry) placeLabel(); });

  /** 지금 자리 · ⌥ 로 다시 가른다 */
  const judgeNow = () => {
    const s = g.current;
    if (!s.on) return;
    const item = s.press.item;
    const mods = (key) => ({ alt: s.alt, heldMs: key === s.key ? Date.now() - s.since : 0 });
    let hit = null;
    for (const t of candidates(s.el)) {
      const key = keyOf(t);
      const verdict = edit.judge(item, t, mods(key));
      if (verdict) { hit = { target: t, verdict, key }; break; }
    }
    const key = hit?.key ?? '';
    if (key !== s.key) {
      s.key = key; s.since = Date.now();
    }
    setOver((cur) => {
      const next = hit ? { target: hit.target, verdict: hit.verdict } : null;
      if (!cur && !next) return cur;
      if (cur && next && keyOf(cur.target) === keyOf(next.target) && cur.verdict.ok === next.verdict.ok
        && cur.verdict.text === next.verdict.text && !!cur.verdict.merge === !!next.verdict.merge) return cur;
      return next;
    });
    setCarry((c) => (c && c.alt !== s.alt ? { ...c, alt: s.alt } : c));
  };

  const settle = () => {
    const s = g.current;
    window.clearInterval(s.timer); cancelAnimationFrame(s.raf);
    s.off?.(); s.off = null; s.press = null; s.on = false; s.el = null; s.key = '';
    setOver(null); setCarry(null);
  };
  const pick = () => {
    const s = g.current;
    s.on = true;
    onPick?.(s.x, s.y);
    setCarry({ item: s.press.item, alt: s.alt });
    s.timer = window.setInterval(() => live.current.judgeNow(), REJUDGE_MS);
    s.raf = requestAnimationFrame(() => live.current.roll());
  };
  const under = () => document.elementFromPoint?.(g.current.x, g.current.y) ?? null;
  /** 끄는 동안 커서가 무대 가장자리에 있으면 무대를 옮긴다 — 옮겨지면 그 아래 놓을 곳을 다시 가른다(useSquadDrop 과 같은 값) */
  const roll = () => {
    const s = g.current; const el = scrollRef.current;
    if (!s.on) return;
    if (el) {
      const [dx, dy] = edgeScroll(s.x, s.y, el.getBoundingClientRect());
      if (dx || dy) {
        const was = [el.scrollLeft, el.scrollTop];
        onMoveStage?.();
        el.scrollLeft += dx; el.scrollTop += dy;
        if (el.scrollLeft !== was[0] || el.scrollTop !== was[1]) {
          s.el = under() ?? s.el;
          live.current.judgeNow();
        }
      }
    }
    s.raf = requestAnimationFrame(() => live.current.roll());
  };
  const move = (ev) => {
    const s = g.current;
    s.x = ev.clientX; s.y = ev.clientY; s.alt = !!ev.altKey; s.el = ev.target;
    if (!s.press) return;
    if (!s.on) {
      if (Math.hypot(ev.clientX - s.press.x, ev.clientY - s.press.y) <= PICK_PX) return;
      live.current.pick();
    }
    placeLabel();
    live.current.judgeNow();
  };
  /** 놓기 — ev 는 마우스(clientX · clientY · altKey · target) 또는 터치가 만든 같은 꼴 */
  const drop = (ev) => {
    const s = g.current;
    if (!s.on) { settle(); return; }
    s.x = ev.clientX; s.y = ev.clientY; s.alt = !!ev.altKey; s.el = ev.target;
    // 끌기 끝에 브라우저가 이어 보내는 클릭은 누른 것이 아니다
    s.dropped = true; window.setTimeout(() => { s.dropped = false; }, 0);
    const item = s.press.item;
    let done = null;
    for (const t of candidates(s.el)) {
      const mods = { alt: s.alt, heldMs: keyOf(t) === s.key ? Date.now() - s.since : 0 };
      if (edit.judge(item, t, mods)) { done = { t, mods }; break; }
    }
    settle();
    if (done) edit.onDrop(item, done.t, done.mods);
  };
  const live = useRef({});
  useLayoutEffect(() => { live.current = { move, drop, pick, judgeNow, settle, roll, itemAt, edit }; });

  const press = (e) => {
    if (!enabled || !edit) return false;
    const item = itemAt(e.target);
    if (!item || (edit.canPick && !edit.canPick(item))) return false;
    const s = g.current;
    s.off?.();
    s.press = { item, x: e.clientX, y: e.clientY }; s.x = e.clientX; s.y = e.clientY; s.alt = !!e.altKey;
    const onMove = (ev) => {
      // 창 밖에서 손을 떼 놓친 경우 — 단추가 안 눌린 채 돌아왔다
      if (ev.buttons === 0) { live.current.settle(); return; }
      live.current.move(ev);
    };
    const onUp = (ev) => { if (ev.button === 0) live.current.drop(ev); };
    const onKey = (ev) => {
      if (!s.on) return;
      if (ev.key === 'Escape') {
        ev.preventDefault(); ev.stopPropagation();
        s.dropped = true;
        window.addEventListener('mouseup', () => window.setTimeout(() => { s.dropped = false; }, 0), { once: true });
        live.current.settle();
        return;
      }
      // ⌥ 를 누르고 떼면 바로 바뀐다(기획서 §3 ④)
      if (ev.key === 'Alt') { s.alt = ev.type === 'keydown'; live.current.judgeNow(); }
    };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    s.off = () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('keyup', onKey, true);
    };
    return true;
  };

  // 앱은 그릴 때마다 새 edit 를 준다 — 손잡이는 live 로 최신 것을 읽고, 붙이고 떼기는 edit 가 있고 없음이 바뀔 때만
  const hasEdit = !!edit;
  // 터치 — 0.4초 눌러 집고, 그 전에 움직이면 브라우저가 무대를 옮긴다. 두 손가락은 확대라 집지 않는다(useSquadDrop 과 같다)
  useEffect(() => {
    const el = scrollRef.current;
    if (!enabled || !hasEdit || !el) return undefined;
    const s = g.current;
    let hold = 0; let mine = false;
    const stop = () => { window.clearTimeout(hold); hold = 0; };
    const abort = () => { stop(); if (mine) live.current.settle(); mine = false; };
    const start = (e) => {
      if (e.touches.length !== 1) { abort(); return; }
      const t = e.touches[0];
      const item = live.current.itemAt(e.target);
      const ed = live.current.edit;
      if (!item || !ed || (ed.canPick && !ed.canPick(item))) return;
      s.off?.(); s.off = null;
      mine = true;
      s.press = { item, x: t.clientX, y: t.clientY }; s.x = t.clientX; s.y = t.clientY; s.alt = false; s.el = e.target;
      hold = window.setTimeout(() => { hold = 0; live.current.pick(); }, TOUCH_MS);
    };
    const moveT = (e) => {
      if (!mine) return;
      const t = e.touches[0];
      if (!s.on) {
        if (Math.hypot(t.clientX - s.press.x, t.clientY - s.press.y) > PICK_PX) abort();
        return;
      }
      e.preventDefault();
      live.current.move({ clientX: t.clientX, clientY: t.clientY, altKey: false, target: document.elementFromPoint?.(t.clientX, t.clientY) ?? null });
    };
    const end = (e) => {
      stop();
      if (!mine) return;
      mine = false;
      if (!s.on) { live.current.settle(); return; }
      e.preventDefault();
      live.current.drop({ clientX: s.x, clientY: s.y, altKey: false, target: document.elementFromPoint?.(s.x, s.y) ?? null });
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
  }, [enabled, hasEdit, scrollRef]);

  // 끌 수 없게 되면(보기 전환 · 재생) 거둔다
  useEffect(() => { if (!enabled) live.current.settle(); }, [enabled]);
  useEffect(() => () => { const s = g.current; window.clearInterval(s.timer); cancelAnimationFrame(s.raf); s.off?.(); }, []);

  return {
    carry, over, labelRef, press,
    /** 방금 놓은 끌기에 이어 온 클릭인가 */
    justDropped: () => g.current.dropped,
    active: () => g.current.on,
  };
}
