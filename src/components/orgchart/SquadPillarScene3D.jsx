/**
 * 기둥 무대의 3D 캔버스 — `SquadPillarStage` 의 SVG 밑에 깔린다. 판·받침·기둥의 «몸»은 여기서, 이름표·누름 자리는 SVG 가 그린다.
 * three.js 장면(`squadPillarScene.js`)은 이 부품이 뜰 때 `import()` 로 늦게 부른다. 못 띄우면(WebGPU·WebGL2 모두 실패)
 * 아무것도 그리지 않고 `onReady(false)` 로 남아, 무대는 종전 SVG 그림 그대로다.
 *
 * 카메라는 프레임마다 SVG 의 viewBox · 화면 자리를 읽어 맞춘다 — 끌기·휠·다가가기·재생이 SVG 를 움직이면 그대로 따라간다.
 */
import { useEffect, useRef } from 'react';

/** 장면 색 — 토큰을 읽어 넘긴다(three.js 는 css 변수를 풀지 못한다) */
const PALETTE_VARS = {
  clay: '--bg-tertiary',
  plate: '--bg-tertiary',
  floor: '--utility-gray-100',
  accent: '--utility-brand-400',
  accentSoft: '--utility-brand-100',
  glow: '--utility-brand-400',
  hot: '--colors-ros-400', // 시안 값 #F97090 에 가장 가까운 토큰(#fd6f8e)
  dot: '--utility-gray-400',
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
 * @param {(on: boolean, introMs?: number) => void} onReady  3D 그림이 준비되면 true — 무대가 SVG 의 몸을 숨긴다.
 *   introMs 는 들어오는 움직임(판이 올라오고 기둥이 자람)이 끝나기까지의 시간 — 그동안 무대는 이름표를 감춘다
 */
export default function SquadPillarScene3D({ svgRef, model, side, shapeSide, plates, playing, flightRef, projRef, dimKeys = '', flowKeys = '', tints = '', lift = '', onReady }) {
  const canvasRef = useRef(null);
  const ctrlRef = useRef(null);
  const propsRef = useRef(null);
  const onReadyRef = useRef(onReady);
  useEffect(() => { onReadyRef.current = onReady; });

  // 판 색 — 토큰(var)도 섞여 오므로 브라우저에 풀게 해 rgb 글자로 넘긴다
  const tintMap = () => {
    if (!tints || !canvasRef.current) return null;
    const el = canvasRef.current;
    const out = new Map();
    tints.split('\n').forEach((row) => {
      const [id, color, strong] = row.split('\t');
      el.style.color = color;
      out.set(id, `${getComputedStyle(el).color}|${strong}`);
    });
    el.style.color = '';
    return out;
  };
  const pack = () => ({ model, side, shapeSide, plates, playing, dim: dimKeys ? new Set(dimKeys.split('\n')) : null, flow: flowKeys ? new Set(flowKeys.split('\n')) : null, tint: tintMap() });
  // 지금 값 — 장면이 늦게 뜬 뒤 첫 그림에 쓴다
  useEffect(() => { propsRef.current = pack; });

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
    import('./squadPillarScene.js')
      .then(({ createPillarScene }) => createPillarScene(canvas, {
        palette, getView, getFlight: () => flightRef.current,
        // 움직임을 줄이라고 한 사람에게는 들어오는 움직임을 틀지 않는다
        intro: !window.matchMedia?.('(prefers-reduced-motion: reduce)').matches,
        // 시험 — 다듬기 가중치를 앱 정적 폴더에서 받는다. 쓰기로 정하면 호스트가 주소를 props 로 넘기게 바꾼다
        denoiseWeightsUrl: `${import.meta.env.BASE_URL}oidn/rt_hdr_alb_nrm_small.tza`,
      }))
      .then((ctrl) => {
        if (dead) { ctrl.dispose(); return; }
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
    // 캔버스는 한 번만 띄운다 — 바뀌는 값은 아래 effect 가 넘긴다. svgRef · flightRef 는 ref 라 바뀌지 않는다
  }, [svgRef, flightRef, projRef]);

  useEffect(() => {
    ctrlRef.current?.set(pack());
    // pack 은 아래 값으로만 달라진다
  }, [model, side, shapeSide, plates, playing, dimKeys, flowKeys, tints]);

  const liftRef = useRef(lift);
  const sendLift = () => {
    const [id, dz, keys] = liftRef.current ? liftRef.current.split('\t') : [];
    ctrlRef.current?.lift(id ? { id, dz: Number(dz) || 0, keys: keys ? keys.split(',') : [] } : null);
  };
  useEffect(() => { liftRef.current = lift; sendLift(); }, [lift]);

  return <canvas ref={canvasRef} className="sq-pillar-canvas" aria-hidden data-testid="squad-pillar-canvas" />;
}
