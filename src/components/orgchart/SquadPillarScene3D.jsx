/**
 * 기둥 무대의 3D 캔버스 — `SquadPillarStage` 의 SVG 밑에 깔린다. 판·받침·기둥의 «몸»은 여기서, 이름표·누름 자리는 SVG 가 그린다.
 * three.js 장면(`squadPillarScene.js`)은 이 부품이 뜰 때 `import()` 로 늦게 부른다. 못 띄우면(WebGPU·WebGL2 모두 실패)
 * 아무것도 그리지 않고 `onReady(false)` 로 남아, 무대는 종전 SVG 그림 그대로다.
 *
 * 카메라는 프레임마다 SVG 의 viewBox · 화면 자리를 읽어 맞춘다 — 끌기·휠·다가가기·재생이 SVG 를 움직이면 그대로 따라간다.
 */
import { useEffect, useRef, useState } from 'react';

/** 장면 색 — 토큰을 읽어 넘긴다(three.js 는 css 변수를 풀지 못한다) */
const PALETTE_VARS = {
  clay: '--bg-tertiary',
  plate: '--bg-tertiary',
  floor: '--sq-pillar-floor', // org_squad.css — 라이트 #f3f4f6 · 다크 #25272c
  accent: '--utility-brand-400',
  accentSoft: '--utility-brand-100',
  glow: '--utility-brand-400',
  hot: '--sq-pillar-hot', // org_squad.css — 라이트 colors-ros-400(시안 #F97090 에 가장 가까운 #fd6f8e) · 다크는 더 짙은 로즈
  dot: '--utility-gray-400',
  fade: '--sq-pillar-fade', // org_squad.css — 경고 기둥 윗색을 풀 상대: 라이트 흰색 · 다크 판 색
  shade: '--sq-pillar-shade', // org_squad.css — 다크에서만: 판 · 기둥 그림자 색(검정). 비면 라이트 종전 색
  pulseTo: '--sq-pillar-pulse-to', // org_squad.css — 고른 판 빛 물결 색을 풀 상대: 라이트 흰색 · 다크 바닥 색
  pulseMix: '--sq-pillar-pulse-mix', // 위 색 쪽으로 푸는 정도(0~1) — 라이트 0.15 · 다크 0.45
  pulseAlpha: '--sq-pillar-pulse-alpha', // 물결 짙기(0~1) — 라이트 0.9 · 다크 0.45
};

/**
 * @param {{ current: SVGSVGElement | null }} svgRef  무대 SVG — 카메라가 이 그림의 viewBox 와 화면 자리를 따른다
 * @param {object} model  `pillarModel()` 결과
 * @param {'squad'|'org'} side  기둥이 서 있는 쪽
 * @param {'squad'|'org'} shapeSide  기둥 모양(리드·조직장 원기둥)을 정하는 쪽
 * @param {'squad'|'org'} plates  판을 보이는 쪽
 * @param {boolean} playing  재생 중(기둥이 날아가는 동안)
 * @param {{ current: Map<string, [number, number, number]> }} flightRef  재생 중 기둥 자리(바닥 좌표) — 무대의 재생 루프가 쓴다
 * @param {{ current: { yaw: number, pitch: number } }} projRef  지금 카메라 각도(`pillarProjector` 결과) — 프레임마다 읽는다
 * @param {string} dimKeys  흐리게 할 기둥 key 를 줄바꿈으로 이은 글자(없으면 '')
 * @param {string} flowKeys  그라데이션이 위아래로 흐를 기둥 key 를 줄바꿈으로 이은 글자(고른 사람의 기둥 · 없으면 '')
 * @param {string} tints  판 색 — «판 id ⇥ css 색 ⇥ 1(고름)|0(평소)» 을 줄바꿈으로 이은 글자(없으면 ''). 색은 스쿼드 색(데이터)이나 토큰이다
 * @param {string} lift  떠오를 판 — «판 id ⇥ 뜨는 높이(바닥 단위) ⇥ 그 위 기둥 key 들(쉼표)» (없으면 '')
 * @param {string} fades  끌어 놓기 동안 흐리게 할 것 — «n(판)|t(기둥) ⇥ id ⇥ 짙기(0~1)» 을 줄바꿈으로 이은 글자(없으면 '')
 * @param {string} grow  방금 배정돼 아래에서 자랄 기둥 — «기둥 key ⇥ 몇 번째» (없으면 '')
 * @param {(on: boolean, introMs?: number) => void} onReady  3D 그림이 준비되면 true — 무대가 SVG 의 몸을 숨긴다.
 *   introMs 는 들어오는 움직임(판이 올라오고 기둥이 자람)이 끝나기까지의 시간 — 그동안 무대는 이름표를 감춘다
 */
export default function SquadPillarScene3D({ svgRef, model, side, shapeSide, plates, playing, flightRef, projRef, dimKeys = '', flowKeys = '', tints = '', lift = '', fades = '', grow = '', onReady }) {
  const canvasRef = useRef(null);
  const ctrlRef = useRef(null);
  const propsRef = useRef(null);
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current = onReady; });

  // 판 색 — 토큰(var)도 섞여 오므로 브라우저에 풀게 해 rgb 글자로 넘긴다
  const cssColor = (color) => {
    const el = canvasRef.current;
    if (!el) return color;
    el.style.color = color;
    const rgb = getComputedStyle(el).color;
    el.style.color = '';
    return rgb;
  };
  const tintMap = () => {
    if (!tints || !canvasRef.current) return null;
    const out = new Map();
    tints.split('\n').forEach((row) => {
      const [id, color, strong] = row.split('\t');
      out.set(id, `${cssColor(color)}|${strong}`);
    });
    return out;
  };
  const pack = () => ({ model, side, shapeSide, plates, playing, dim: dimKeys ? new Set(dimKeys.split('\n')) : null, flow: flowKeys ? new Set(flowKeys.split('\n')) : null, tint: tintMap(), fade: fades ? new Map(fades.split('\n').map((v) => { const [kind, id, o] = v.split('\t'); return [`${kind}:${id}`, Number(o)]; })) : null, grow });
  // 지금 값 — 장면이 늦게 뜬 뒤 첫 그림에 쓴다
  useEffect(() => { propsRef.current = pack; });

  // 화면 모드(<html data-theme>)가 바뀌면 장면을 다시 띄운다 — three.js 는 토큰 색을 띄울 때 한 번만 읽는다
  const [theme, setTheme] = useState(() => (typeof document === 'undefined' ? '' : document.documentElement.getAttribute('data-theme') || ''));
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined;
    const html = document.documentElement;
    const mo = new MutationObserver(() => setTheme(html.getAttribute('data-theme') || ''));
    mo.observe(html, { attributes: true, attributeFilter: ['data-theme'] });
    return () => mo.disconnect();
  }, []);
  const firstScene = useRef(true);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;
    let dead = false;
    const getView = () => {
      const svg = svgRef.current;
      if (!svg) return null;
      const vb = svg.viewBox.baseVal;
      const sr = svg.getBoundingClientRect();
      // 캔버스는 끌기·확대 중 css 로 밀리고 늘어난다 — 자리는 움직이지 않는 부모(판)에서 잰다
      const cr = canvas.parentElement.getBoundingClientRect();
      if (!vb || vb.width <= 0 || sr.width <= 0 || sr.height <= 0) return null;
      // preserveAspectRatio 기본값(xMidYMid meet) 그대로 — 작은 쪽 배율로 가운데에 놓인다
      const s = Math.min(sr.width / vb.width, sr.height / vb.height);
      const ox = sr.left + (sr.width - vb.width * s) / 2;
      const oy = sr.top + (sr.height - vb.height * s) / 2;
      const l = vb.x + (cr.left - ox) / s;
      const t = vb.y + (cr.top - oy) / s;
      return {
        l, t, r: l + cr.width / s, b: t + cr.height / s, w: Math.round(cr.width), h: Math.round(cr.height),
        yaw: projRef.current.yaw, pitch: projRef.current.pitch,
      };
    };
    const css = getComputedStyle(canvas);
    const palette = Object.fromEntries(Object.entries(PALETTE_VARS).map(([k, v]) => [k, css.getPropertyValue(v).trim()]));
    const motion = !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    import('./squadPillarScene.js')
      .then(({ createPillarScene }) => createPillarScene(canvas, {
        palette, cssColor, getView, getFlight: () => flightRef.current,
        // 움직임을 줄이라고 한 사람에게는 들어오는 움직임을 틀지 않는다
        // 화면 모드를 바꿔 다시 띄울 때는 들어오는 움직임을 다시 틀지 않는다
        intro: firstScene.current && motion,
        // 고른 판 빛 물결 · 기둥 그라데이션 흐름은 다시 띄워도 그대로 튼다(intro 와 따로)
        motion,
        // 시험 — 다듬기 가중치를 앱 정적 폴더에서 받는다. 쓰기로 정하면 호스트가 주소를 props 로 넘기게 바꾼다
        denoiseWeightsUrl: `${import.meta.env.BASE_URL}oidn/rt_hdr_alb_nrm_small.tza`,
      }))
      .then((ctrl) => {
        if (dead) { ctrl.dispose(); return; }
        firstScene.current = false;
        ctrlRef.current = ctrl;
        canvas.dataset.mode = ctrl.mode;
        ctrl.set(propsRef.current());
        onReadyRef.current?.(true, ctrl.introMs);
      })
      .catch((err) => {
        // 3D 를 못 띄우면 종전 SVG 그림으로 남는다
        console.warn('[squad-pillar-3d] unavailable — falling back to the flat stage', err);
        if (!dead) onReadyRef.current?.(false, 0); // 0 = 못 띄웠다(움직임 없음) — 부품이 내려갈 때의 false 와 구분한다
      });
    return () => {
      dead = true;
      ctrlRef.current?.dispose();
      ctrlRef.current = null;
      onReadyRef.current?.(false);
    };
    // 캔버스는 한 번만 띄운다(화면 모드가 바뀔 때만 다시) — 바뀌는 값은 아래 effect 가 넘긴다. svgRef · flightRef 는 ref 라 바뀌지 않는다
  }, [svgRef, flightRef, projRef, theme]);

  useEffect(() => {
    ctrlRef.current?.set(pack());
    // pack 은 아래 값으로만 달라진다
  }, [model, side, shapeSide, plates, playing, dimKeys, flowKeys, tints, fades]);
  // 자랄 기둥은 새 모델이 온 때(위 effect) 자란다 — 여기서는 이름만 먼저 넘긴다
  useEffect(() => { ctrlRef.current?.grow(grow); }, [grow]);

  const liftRef = useRef(lift);
  const sendLift = () => {
    const [id, dz, keys] = liftRef.current ? liftRef.current.split('\t') : [];
    ctrlRef.current?.lift(id ? { id, dz: Number(dz) || 0, keys: keys ? keys.split(',') : [] } : null);
  };
  useEffect(() => { liftRef.current = lift; sendLift(); }, [lift]);

  return <canvas ref={canvasRef} className="sq-pillar-canvas" aria-hidden data-testid="squad-pillar-canvas" />;
}
