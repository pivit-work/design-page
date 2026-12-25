/**
 * 기둥 무대의 3D 그림 (three.js · WebGPU). `SquadPillarStage` 의 SVG 가 이름표·누름 자리를 그대로 맡고, 이 장면은 그 밑에서
 * 판·받침·기둥의 «몸»만 그린다 — 자리 계산(`squadPillarLayout.js`)은 한 벌이고, 카메라가 SVG 의 등각 투영과 똑같다.
 *
 * 투영: 바닥 좌표 (x, y, z↑) → three (X = x, Y = z, Z = y). 카메라는 (1,1,1) 방향의 직교 카메라라
 * 화면 = ((X − Z)·cos30°, (X + Z)·sin30° − Y) / √1.5 — `pillarIso` 를 √1.5 로 나눈 것과 같다.
 *
 * 그리는 방법 두 가지:
 *  - WebGPU 가 되면 `three-gpu-pathtracer` 로 빛을 따라가며(간접광 · 부드러운 그림자 · 유리 굴절) 멈춘 화면을 다듬는다.
 *  - 안 되면(WebGL2 대체) 그림자 지도를 쓰는 보통 그림 한 장이다. 재생(기둥이 날아가는 동안)도 이쪽으로 그린다.
 *
 * 이 파일은 `import()` 로 늦게 불린다 — three.js 는 이 보기에 들어올 때만 내려받는다.
 */
import * as THREE from 'three/webgpu';
import { attribute, float, materialOpacity, max, min, mix, modelPosition, positionWorld, smoothstep, uniform, userData, uv, vec2, vec3 } from 'three/tsl';

import { WebGPUPathTracer, OIDNDenoiser } from 'three-gpu-pathtracer/webgpu';
import { initUNetFromURL } from 'oidn-webgpu';
import { PILLAR, PILLAR_OVER, PILLAR_PITCH_MAX, flattenNodes } from './squadPillarLayout.js';

const ISO = Math.sqrt(1.5);
const CAM_DIST = 20000;
const FLOOR_SIZE = 24000;
const DOT_PERIOD = PILLAR.cell;
/** 멈춘 화면을 이만큼 모으면 그만 그린다 */
/**
 * 패스 트레이싱(멈추면 빛을 모아 다듬는 그림)을 쓸지 — 끈다. 매 프레임 같은 실시간 그림만 그려, 움직일 때와 멈췄을 때가 같고 가볍다.
 * 켜면 WebGPU 에서 멈춘 뒤 몇 초에 걸쳐 다듬은 그림으로 바뀐다(유리 굴절 · 번지는 빛).
 */
const PATH_TRACE = false;
/** 그리는 차례(투명 차례 안에서) — 판에 비친 그림 다음에 기둥 */
const REFLECT_ORDER = 1;
/** 스쿼드판 밝기 — 판 색 토큰에 곱한다(1 = 토큰 그대로) */
const PLATE_DIM = 0.97;
/** 캔버스(바닥) 밝기 — 바닥 색 토큰에 곱한다(1 = 토큰 그대로) */
const FLOOR_DIM = 0.975;
const TOKEN_ORDER = 2;
const MAX_SAMPLES = 96;
/** 빛 모으기에 프레임마다 쓰는 GPU 시간(ms) — 화면(60fps = 16ms)의 절반 아래로 묶어 브라우저가 버벅이지 않게 한다 */
const TRACE_FRAME_MS = 6;
/** 움직임이 멎고 이만큼 지나야 빛을 모으기 시작한다 · 이만큼 모이면 보통 그림 대신 내보인다(그 전의 거친 그림은 안 보인다) */
const SETTLE_MS = 140;
const REVEAL_SAMPLES = 8;

// ── 모서리가 둥근 기둥꼴 ── 윤곽(바닥에서 본 닫힌 선)을 위로 세우고 윗모서리를 둥글린다. 법선을 식으로 넣어 면이 매끈하다.
function circleOutline(r, n = 48) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    out.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, nx: Math.cos(a), nz: Math.sin(a) });
  }
  return out;
}
function roundRectOutline(w, d, r, n = 8) {
  const rr = Math.min(r, w / 2 - 0.01, d / 2 - 0.01);
  const out = [];
  const corner = (cx, cz, a0) => {
    for (let i = 0; i <= n; i++) {
      const a = a0 + (i / n) * (Math.PI / 2);
      out.push({ x: cx + Math.cos(a) * rr, z: cz + Math.sin(a) * rr, nx: Math.cos(a), nz: Math.sin(a) });
    }
  };
  corner(w / 2 - rr, d / 2 - rr, 0);
  corner(-w / 2 + rr, d / 2 - rr, Math.PI / 2);
  corner(-w / 2 + rr, -d / 2 + rr, Math.PI);
  corner(w / 2 - rr, -d / 2 + rr, Math.PI * 1.5);
  return out;
}
function prismGeometry(outline, h, bevel, seg = 6, grad = false, tint = null) {
  // tint: 꼭지점 색 — 옆면은 위 테두리(edge)에서 발치(foot)로 물들고, 윗면은 자리마다 `at(x, z)` 가 정한다
  const colr = [];
  const pushC = (c) => colr.push(c.r, c.g, c.b);
  const sideC = new THREE.Color();
  // grad: uv 의 v 를 높이(0 = 바닥 · 1 = 꼭대기)로 — 아래에서 위로 물드는 그라데이션 재질이 이 값을 읽는다
  const gv = (y) => 0.02 + 0.96 * (y / h);
  const b = Math.max(0.05, Math.min(bevel, h * 0.48));
  const n = outline.length;
  const pos = []; const nor = []; const uv = []; const idx = [];
  const rings = [{ inset: 0, y: 0, phi: 0 }];
  for (let k = 0; k <= seg; k++) {
    const phi = (k / seg) * (Math.PI / 2);
    rings.push({ inset: b * (1 - Math.cos(phi)), y: h - b + b * Math.sin(phi), phi });
  }
  rings.forEach(({ inset, y, phi }) => {
    const c = Math.cos(phi); const s = Math.sin(phi);
    outline.forEach((p) => {
      pos.push(p.x - p.nx * inset, y, p.z - p.nz * inset);
      nor.push(p.nx * c, s, p.nz * c);
      if (grad) uv.push(0.5, gv(y)); else uv.push(p.x / DOT_PERIOD, p.z / DOT_PERIOD);
      if (tint) pushC(sideC.copy(tint.foot).lerp(tint.edge, Math.min(1, y / h) ** 1.4));
    });
  });
  for (let j = 0; j < rings.length - 1; j++) {
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      const A = j * n + i; const B = j * n + i2; const C = (j + 1) * n + i2; const D = (j + 1) * n + i;
      idx.push(A, C, B, A, D, C);
    }
  }
  const cap = (y, ny, inset) => {
    const base = pos.length / 3;
    pos.push(0, y, 0); nor.push(0, ny, 0); if (grad) uv.push(0.5, gv(y)); else uv.push(0, 0);
    if (tint) pushC(ny > 0 ? tint.at(0, 0) : tint.foot);
    outline.forEach((p) => {
      pos.push(p.x - p.nx * inset, y, p.z - p.nz * inset);
      nor.push(0, ny, 0);
      if (grad) uv.push(0.5, gv(y)); else uv.push(p.x / DOT_PERIOD, p.z / DOT_PERIOD);
      if (tint) pushC(ny > 0 ? tint.at(p.x, p.z) : tint.foot);
    });
    for (let i = 0; i < n; i++) {
      const i2 = (i + 1) % n;
      if (ny > 0) idx.push(base, base + 1 + i2, base + 1 + i);
      else idx.push(base, base + 1 + i, base + 1 + i2);
    }
  };
  cap(h, 1, b);
  cap(0, -1, 0);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  if (tint) g.setAttribute('color', new THREE.Float32BufferAttribute(colr, 3));
  g.setIndex(idx);
  return g;
}

/** 아래(v=0)는 강조색, 위(v=1)는 몸 색 — 기둥을 아래에서 위로 물들인다 */
/** 그라데이션의 한 자리 색(k: 0 = 아래 · 1 = 위) — `gradientTexture` 와 같은 식 */
function gradientAt(bottom, top, k) {
  const b = bottom.clone().convertLinearToSRGB(); const t = top.clone().convertLinearToSRGB();
  const e = Math.min(1, k * 1.25); const m = e * e * (3 - 2 * e);
  return new THREE.Color(b.r + (t.r - b.r) * m, b.g + (t.g - b.g) * m, b.b + (t.b - b.b) * m).convertSRGBToLinear();
}

function gradientTexture(bottom, top) {
  const h = 64;
  const data = new Uint8Array(4 * h);
  const b = bottom.clone().convertLinearToSRGB(); const t = top.clone().convertLinearToSRGB();
  for (let y = 0; y < h; y++) {
    const k = y / (h - 1);
    const e = Math.min(1, k * 1.25); const m = e * e * (3 - 2 * e);
    data[y * 4] = Math.round(255 * (b.r + (t.r - b.r) * m));
    data[y * 4 + 1] = Math.round(255 * (b.g + (t.g - b.g) * m));
    data[y * 4 + 2] = Math.round(255 * (b.b + (t.b - b.b) * m));
    data[y * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, 1, h, THREE.RGBAFormat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.magFilter = THREE.LinearFilter; tex.minFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// ── 빛 ── 위가 밝고 아래가 조금 어두운 하늘 한 장. 큰 네모 조명이 왼쪽 위에서 비춰 그림자가 오른쪽 아래로 부드럽게 떨어진다.
/**
 * 둘레 빛 — 아래는 어둡고 위는 밝은 하늘. `boxes` 는 스튜디오 조명판(밝은 네모)이다: 매끈한 겉면에 이 판이 비쳐
 * 모서리와 기둥 옆구리에 밝은 반사가 맺힌다. `[u, t, 반너비, 반높이, 세기]` — u 는 방위(0~1), t 는 높이(0 아래 · 1 위)
 */
function skyTexture(top, bottom, boxes = []) {
  const w = boxes.length ? 256 : 32; const h = w / 2;
  const data = new Float32Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    // 줄 0 = 아래(천저) · 마지막 줄 = 위(천정)
    const t = y / (h - 1);
    const k = Math.min(1, Math.max(0, (t - 0.35) / 0.4));
    const e = k * k * (3 - 2 * k);
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      data[i] = bottom.r + (top.r - bottom.r) * e;
      data[i + 1] = bottom.g + (top.g - bottom.g) * e;
      data[i + 2] = bottom.b + (top.b - bottom.b) * e;
      data[i + 3] = 1;
      const u = x / w;
      for (const [bu, bt, hu, ht, gain] of boxes) {
        let du = Math.abs(u - bu); du = Math.min(du, 1 - du);
        // 가장자리가 부드러운 네모
        const fx = 1 - Math.min(1, Math.max(0, (du - hu * 0.6) / (hu * 0.4)));
        const fy = 1 - Math.min(1, Math.max(0, (Math.abs(t - bt) - ht * 0.6) / (ht * 0.4)));
        const g = gain * fx * fx * fy * fy;
        data[i] += g; data[i + 1] += g; data[i + 2] += g;
      }
    }
  }
  const tex = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.FloatType);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.LinearSRGBColorSpace;
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapS = THREE.RepeatWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** 판에 비친 기둥의 짙기 — 판에 닿은 쪽(v=0)이 가장 짙고 판 속으로 들어갈수록(v=1) 사라진다. 흰 바탕에 알파만 담는다 */
function reflectionTexture() {
  const h = 64;
  const data = new Uint8Array(h * 4);
  for (let y = 0; y < h; y++) {
    const v = y / (h - 1);
    data[y * 4] = 255; data[y * 4 + 1] = 255; data[y * 4 + 2] = 255; data[y * 4 + 3] = Math.round(255 * (1 - v) ** 1.5);
  }
  const tex = new THREE.DataTexture(data, 1, h, THREE.RGBAFormat);
  tex.minFilter = THREE.LinearFilter; tex.magFilter = THREE.LinearFilter;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.needsUpdate = true;
  return tex;
}

/** 바닥 점 무늬 — 칸(30)마다 점 하나 */
function dotTexture(dot) {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, size, size);
  g.fillStyle = `#${dot.getHexString()}`;
  g.beginPath(); g.arc(size / 2, size / 2, size * 0.028, 0, Math.PI * 2); g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping; tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {object} opts
 * @param {{ clay: string, floor: string, plate: string, dot: string, accent: string, accentSoft: string, glow: string, hot: string, fade?: string, shade?: string, pulseTo?: string, pulseMix?: string, pulseAlpha?: string }} opts.palette  토큰에서 읽은 색(css 색 글자) — fade 는 경고 기둥 윗색을 풀 상대(없으면 흰색)
 * @param {() => ({ l: number, t: number, r: number, b: number, w: number, h: number } | null)} opts.getView
 *   지금 캔버스에 보여야 할 등각 화면 좌표의 네모(l·t·r·b)와 캔버스 css 크기(w·h). 프레임마다 묻는다
 * @param {boolean} [opts.intro]  처음 뜰 때 들어오는 움직임(판이 올라오고 기둥이 자람)을 틀지 — 기본 true
 * @param {boolean} [opts.motion]  고른 판 빛 물결 · 기둥 그라데이션 흐름을 틀지 — 기본 intro 와 같다(움직임 줄이기면 false)
 * @param {() => (Map<string, [number, number, number]> | null)} opts.getFlight  재생 중 기둥 자리(바닥 좌표) — 없으면 null
 */
export async function createPillarScene(canvas, { palette, cssColor = (v) => v, getView, getFlight, denoiseWeightsUrl = null, intro = true, motion = intro }) {
  const renderer = new THREE.WebGPURenderer({ canvas, antialias: true, trackTimestamp: true });
  await renderer.init();
  const traced = PATH_TRACE && renderer.backend?.isWebGPUBackend === true;
  // 밝은 흰 장면이라 톤을 누르지 않는다 — 눌러 담으면 윗면·옆면·그림자가 한 덩어리로 뭉개진다
  renderer.toneMapping = THREE.LinearToneMapping;
  renderer.toneMappingExposure = 1.3;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.VSMShadowMap;

  const col = (v) => new THREE.Color(v);
  const scene = new THREE.Scene();
  const floorCol = () => col(palette.floor).convertLinearToSRGB().multiplyScalar(FLOOR_DIM).convertSRGBToLinear();
  const isDarkFloor = col(palette.floor).getHSL({ h: 0, s: 0, l: 0 }).l < 0.35;
  scene.background = floorCol();
  const sky = skyTexture(new THREE.Color(0.54, 0.58, 0.6), new THREE.Color(0.27, 0.3, 0.32), traced ? [] : [
    [0.2, 0.8, 0.11, 0.09, 3],   // 윗면에 번지는 큰 판 — 카메라 맞은편 위
    [0.62, 0.62, 0.035, 0.2, 7], // 기둥 옆구리에 세로로 맺히는 띠
    [0.9, 0.6, 0.05, 0.12, 3],
  ]);
  scene.environment = sky;
  // 실시간 그림 — 둘레 빛을 낮추고 해를 세워 그림자가 또렷이 진다
  if (!traced) scene.environmentIntensity = 0.46;

  const camera = new THREE.OrthographicCamera(-100, 100, 100, -100, 10, CAM_DIST * 2);
  camera.position.set(1, 1, 1).normalize().multiplyScalar(CAM_DIST);
  camera.lookAt(0, 0, 0);
  camera.updateMatrixWorld();

  // 재질 — 모두 흰 점토 한 가지 계열. 캐파 미설정 기둥만 젖빛 유리다
  // 실시간 그림 — 매끈한 겉칠을 씌워 조명판이 비치게 한다
  const coat = traced ? {} : { clearcoat: 0.7, clearcoatRoughness: 0.18 };
  // 기둥 재질 — 실시간 그림에서는 «투명» 차례로 보내 비친 그림 다음에 그린다(불투명도 1 · 깊이는 그대로 쓴다)
  const late = traced ? {} : { transparent: true, opacity: 1, depthWrite: true };
  // 기둥 몸 — 아래는 진한 색, 위로 갈수록 옅은 색. 실시간 그림에서는 같은 그라데이션으로 살짝 스스로 빛나 그늘 쪽에서도 색이 죽지 않는다
  // 윗색을 풀어 희미하게 할 상대 색 — 라이트는 흰색, 다크는 판 색(토큰 · palette.fade). 다크에서도 흰색으로 풀면 경고 기둥 꼭대기가 하얗게 떴다
  const fadeTo = palette.fade ? col(palette.fade) : new THREE.Color(1, 1, 1);
  const bodyMaterial = (low, high, fade = 0) => {
    // fade: 윗색을 fadeTo 쪽으로 풀어 희미하게 한다
    const map = gradientTexture(col(low), col(high).lerp(fadeTo, fade));
    return new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.42, metalness: 0, map, ...coat, ...late,
      ...(traced ? {} : { emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.16 }),
    });
  };
  const mat = {
    // 어두운 바닥(다크)은 빛 반사(스펙큘러)를 끈다 — 반사는 바닥 색과 상관없이 더해져 #282a2f 바닥이 #3e4044 로 떴다.
    // 밝은 바닥(라이트)은 종전 그대로
    floor: new THREE.MeshPhysicalMaterial({ color: floorCol(), roughness: 0.55, metalness: 0, map: dotTexture(col(palette.dot)), ...(isDarkFloor ? { specularIntensity: 0 } : {}) }),
    // 스쿼드·팀 판 — 평소에는 흰 점토. 고른 판만 색 유리(tintMaterial)로 바뀐다
    // 스쿼드판 — 토큰 색에서 화면 밝기로 3% 낮춘다(실시간 그림에서만)
    clay: new THREE.MeshPhysicalMaterial({ color: traced ? col(palette.plate) : col(palette.plate).convertLinearToSRGB().multiplyScalar(PLATE_DIM).convertSRGBToLinear(), roughness: 0.42, metalness: 0, ...coat }),
    // 기둥 몸 — 아래는 브랜드 색, 위로 갈수록 흰색
    body: bodyMaterial(palette.accent, traced ? palette.clay : palette.accentSoft),
    // 자기 시간을 넘긴 사람의 기둥 — 발치는 같은 브랜드 색, 위로 갈수록 희미한 분홍으로 물든다(실시간 그림에서만 쓴다)
    bodyHot: bodyMaterial(palette.accent, palette.hot, 0.7), // 시안: 분홍 30%
    // 고른 사람의 기둥 — 같은 그라데이션이 아래에서 위로 천천히 흐른다(무늬를 거울처럼 이어 붙여 끊기지 않게 민다 · stepFlow)
    bodyFlow: bodyMaterial(palette.accent, traced ? palette.clay : palette.accentSoft),
    bodyHotFlow: bodyMaterial(palette.accent, palette.hot, 0.7),
    // 기둥 받침(코스터) · 스쿼드 없는 사람의 타일 — 판과 같은 점토지만 기둥과 같은 차례에 그린다
    tokenClay: new THREE.MeshPhysicalMaterial({ color: col(palette.clay), roughness: 0.42, metalness: 0, ...coat, ...late }),
    step: new THREE.MeshPhysicalMaterial({ color: col(palette.floor), roughness: 0.6, metalness: 0 }),
    // 젖빛 유리 — 캐파를 정하지 않은 기둥 · «스쿼드 없음» 판. 빛이 속으로 번지고 모서리에 밝은 반사가 맺힌다
    // 거의 비치지 않게 둔다 — 뒤에 선 기둥의 «비친 그림»(깊이 검사 없이 그린다)이 유리 몸을 뚫고 보이면 이상한 조각이 된다
    // 실시간 그림에서는 빛을 꺾지 않는다 — 반쯤 비치는 몸에 매끈한 겉면만 씌운다(굴절은 패스 트레이싱일 때만)
    glass: traced
      ? new THREE.MeshPhysicalMaterial({ color: col(palette.clay), roughness: 0.5, metalness: 0, transmission: 1, ior: 1.22, thickness: 10 })
      : new THREE.MeshPhysicalMaterial({ color: col(palette.clay), roughness: 0.2, metalness: 0, transparent: true, opacity: 0.86, clearcoat: 1, clearcoatRoughness: 0.1 }),
    dim: new THREE.MeshPhysicalMaterial({ color: col(palette.clay), roughness: 0.5, metalness: 0, transparent: true, opacity: 0.16 }),
  };

  // 판에 비친 기둥(실시간 그림에서만 — 패스 트레이싱은 진짜로 비친다). 기둥 밑동을 판 아래로 뒤집어 한 번 더 그린다:
  // 판에 가려지지 않게 깊이 검사 없이, 판 다음 · 기둥보다 먼저 그린다(REFLECT_ORDER < TOKEN_ORDER). 판 속으로 갈수록 사라진다
  // 빛을 받지 않는 밝은 색으로 그린다 — 판(조금 어두운 흰색)보다 밝아야 «비친 빛»으로 읽힌다
  // 비스듬히 내려다볼 때의 모습을 흉내 낸 그림(기둥 그림자 · 판 옆면이 비친 그림 · 기둥이 판에 비친 그림)의 짙기 — 1 = 그대로, 0 = 없음.
  // 실제 빛 계산이 아니라 «그 각에서 보일 자리»에 그려 둔 것이라, 바로 위에서 보면(평면 2D) 윗면 옆의 엉뚱한 조각으로 남는다.
  // 기울기 버튼 끝(PILLAR_PITCH_MAX)까지는 그대로, 거기서 바로 위까지 가는 동안 거둔다(frame 이 각도를 바꿀 때 맞춘다).
  // 해가 정하는 판·받침 그림자와 리드 발치 빛은 보는 각과 무관하므로 그대로 둔다
  const sideFade = uniform(1);
  // 판 윗면 밖으로는 비치지 않는다 — 비친 그림의 각 점을 보는 방향(viewDir)으로 판 윗면(높이 clipY)까지 거슬러 올라가
  // 그 자리가 기둥이 선 판의 윗면(clip = [판 가운데 x·z(기둥 기준), 반폭·반깊이]) 안일 때만 그린다.
  // 기둥이 날아가는 동안(재생)에는 판 자리가 맞지 않으므로 끈다(plateClipOn)
  const viewDir = uniform(new THREE.Vector3(-1, -1, -1).normalize());
  const plateClipOn = uniform(1);
  const PLATE_R = 8; // 판 꼭지 반지름 — plateMeshes 와 같다
  const plateClip = (lift) => {
    const rel = positionWorld.sub(modelPosition); // 이 메시의 원점(기둥 발치 바로 아래)에서 본 자리
    const cl = userData('clip', 'vec4');
    // lift: 비친 그림처럼 판 아래에 그린 것은 판 윗면까지 거슬러 올린다. 판 위에 눕힌 것(발치 빛)은 그대로 잰다
    const lam = lift ? rel.y.sub(userData('clipY', 'float')).div(viewDir.y) : float(0);
    const at = vec2(rel.x.sub(lam.mul(viewDir.x)), rel.z.sub(lam.mul(viewDir.z)));
    const q = at.sub(cl.xy).abs().sub(cl.zw.sub(float(PLATE_R)));
    const sd = max(q, vec2(0, 0)).length().add(min(max(q.x, q.y), float(0))).sub(float(PLATE_R));
    return mix(float(1), smoothstep(float(-1), float(0.5), sd).oneMinus(), plateClipOn);
  };
  const reflectMats = [];
  const reflectOf = (c, opacity = 0.95) => {
    const m = new THREE.MeshBasicNodeMaterial({
      color: col(c).lerp(new THREE.Color(1, 1, 1), 0.12), map: reflectionTexture(),
      transparent: true, opacity, depthTest: false, depthWrite: false,
    });
    m.opacityNode = materialOpacity.mul(plateClip(true));
    m.userData.baseOpacity = opacity;
    reflectMats.push(m);
    return m;
  };
  const reflectMat = reflectOf(palette.accent);
  // 그라데이션이 흐르는 기둥이 비친 것 — 색은 프레임마다 그때 기둥 발치 색을 따른다(stepFlow)
  const reflectFlow = reflectOf(palette.accent);
  const reflectHotFlow = reflectOf(palette.accent);
  // «캐파 미설정» 유리 기둥이 비친 것 — 판 색이라 거의 보이지 않지만, 뒤에 선 기둥의 반사가 이 기둥 발치로 삐져나오는 것을 덮는다
  const reflectGlass = reflectOf(palette.plate, 0.665);

  // 기둥 그림자(실시간 그림) — 그림자 지도 대신 판 위에 눕힌 그림으로 그린다: 발치는 짙고 멀수록 옅게 퍼지며, 발치에 기둥 색이 되비친다.
  // 판·받침이 바닥에 드리우는 그림자는 그림자 지도가 그대로 맡는다
  // 색·짙기는 셰이더가 uv 로 계산한다 — 발치(v=0)에서 가장 짙고, 멀어질수록 옅어지며 가장자리가 넓게 풀린다
  const shadowOf = (accent) => {
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    const v = uv().y; // 0 = 발치, 1 = 끝
    const d = uv().x.sub(0.5).abs().mul(2);
    const soft = v.mul(0.5).add(0.1);
    const lateral = smoothstep(soft.mul(-1).add(0.6), soft.mul(0.7).add(0.6), d).oneMinus();
    const tintC = col(accent);
    const sc = palette.shade ? col(palette.shade) : new THREE.Color(0.1, 0.13, 0.17); // 다크는 검정 토큰 — 푸른 회색은 어두운 판보다 밝았다
    m.colorNode = mix(vec3(sc.r, sc.g, sc.b), vec3(tintC.r, tintC.g, tintC.b), v.oneMinus().pow(3).mul(0.3));
    m.opacityNode = v.oneMinus().pow(1.5).mul(lateral).mul(0.8).mul(sideFade);
    return m;
  };
  const shadowMat = shadowOf(palette.accent);
  // 제 색이 있는 기둥(법인 지도의 최상위 조직 · pivit-work PW-3957) — 몸 · 비친 그림 · 그림자를 그 색으로. 색마다 한 번 만든다
  const ownMats = new Map();
  const ownOf = (css) => {
    if (!ownMats.has(css)) {
      const c = cssColor(css);
      ownMats.set(css, { body: bodyMaterial(c, c, 0.6), reflect: reflectOf(c), shadow: shadowOf(c) });
    }
    return ownMats.get(css);
  };
  const isOwnUnder = (m) => [...ownMats.values()].some((o) => o.reflect === m || o.shadow === m);
  // 해 방향(0.82, -0.3)에서 본 네모 기둥 — 옆쪽 모서리가 한가운데보다 0.595 : 1.283 만큼 그림자 쪽에 있다
  const SUN_DIR = new THREE.Vector2(0.82, -0.3).normalize();
  const BOX_SHADOW_SHEAR = (SUN_DIR.x - Math.abs(SUN_DIR.y)) / (SUN_DIR.x + Math.abs(SUN_DIR.y));
  // shear — 네모 기둥은 해 방향에 비스듬히 서 있어 발치 가장자리가 한쪽 모서리 앞으로 나왔다(회색 쐐기).
  // 발치를 기둥 대각선(해 쪽 모서리 ↔ 그림자 쪽 모서리)에 맞춰 기울이면 발치가 늘 기둥 밑에 숨는다
  const shadowGeo = (wd, len, shear = 0) => geo(`shd:${wd.toFixed(0)}:${len.toFixed(0)}:${shear.toFixed(3)}`, () => {
    const g = new THREE.PlaneGeometry(wd, len, 12, 16);
    g.rotateX(-Math.PI / 2);
    g.rotateY(Math.PI);      // v=0(발치)이 원점 쪽, 끝이 +z
    g.translate(0, 0, len / 2); // 발치(기둥 한가운데)에서 시작한다 — 앞으로 당기면 네모 기둥 모서리 밖으로 회색 쐐기가 삐져나왔다
    if (shear) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, p.getZ(i) - shear * p.getX(i));
    }
    g.rotateY(Math.atan2(0.82, -0.3)); // 해 반대쪽(+x · -z)으로 눕힌다 — 해 방향은 rebuild 의 dir 과 같다
    return g;
  });

  const floorGeo = new THREE.PlaneGeometry(FLOOR_SIZE, FLOOR_SIZE);
  floorGeo.rotateX(-Math.PI / 2);
  {
    const uv = floorGeo.attributes.uv; const p = floorGeo.attributes.position;
    // 점이 칸 가운데가 아니라 칸 모서리(판 둘레 여백 쪽)에 오게 반 칸 민다
    for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / DOT_PERIOD + 0.5, p.getZ(i) / DOT_PERIOD + 0.5);
  }
  const floor = new THREE.Mesh(floorGeo, mat.floor);
  floor.receiveShadow = true;
  scene.add(floor);

  const key = new THREE.RectAreaLight(0xffffff, 1, 1, 1);
  scene.add(key);
  // 보통 그림(패스 트레이싱이 아닐 때)에만 쓰는 조명 — 그릴 때만 장면에 넣는다
  const sun = new THREE.DirectionalLight(0xffffff, 0.8);
  // 실시간 그림에서는 그림자 지도를 쓰지 않는다 — 판·기둥 그림자는 모두 눕힌 그림(dropMat · shadowMat)이 그린다.
  // 지도 그림자는 얇은 판에서 짧고 딱딱한 띠로만 남아 부드럽게 퍼지는 그림자와 겹쳐 지저분했다
  sun.castShadow = traced;
  sun.shadow.mapSize.set(4096, 4096);
  sun.shadow.radius = 12;
  sun.shadow.blurSamples = 16;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.6;
  // 세기는 패스 트레이싱 그림과 비슷한 밝기가 되게 잰 값이다 — 바꾸면 처음 뜰 때와 다듬어진 뒤 밝기가 어긋난다
  const fill = new THREE.HemisphereLight(0xffffff, 0xffffff, 0.3);

  // 카메라 쪽 옆면을 밝히는 약한 보조광 — 패스 트레이싱에서는 바닥에서 튄 빛이 옆면을 밝힌다
  const bounce = new THREE.DirectionalLight(0xffffff, 0.5);
  bounce.position.set(1, 0.12, 0.75);

  const content = new THREE.Group();
  scene.add(content);

  const geoCache = new Map();
  const geo = (k, make) => {
    if (!geoCache.has(k)) geoCache.set(k, make());
    return geoCache.get(k);
  };
  const mesh = (g, m, x, y, z) => {
    const o = new THREE.Mesh(g, m);
    o.position.set(x, y, z);
    // 흐리게 한 기둥은 그림자를 드리우지 않는다 — 몸은 비치는데 그림자만 짙게 남는다
    // VSM 은 그림자를 «받는» 물체도 그림자 지도에 그린다 — 흐린 기둥은 둘 다 꺼야 그림자가 남지 않는다
    o.castShadow = m !== mat.dim; o.receiveShadow = m !== mat.dim;
    return o;
  };

  let tracer = null;
  if (traced) {
    tracer = new WebGPUPathTracer(renderer);
    tracer.maxBounces = 6;
    tracer.maxSamples = MAX_SAMPLES;
    tracer.filterGlossyFactor = 0.5;
    tracer.renderDelay = 60;
    tracer.fadeDuration = 220;
    tracer.minSamples = 2;
    tracer.targetFrameTime = TRACE_FRAME_MS;
    tracer.frameBudget = 120000;
    tracer.dynamicLowRes = false;
    tracer.renderToCanvas = false;
    // 다 모은 그림을 한 번 다듬는다(Open Image Denoise) — 유리처럼 빛이 꺾이는 재질에 남는 얼룩을 지운다.
    // 가중치 파일이 없거나 못 받으면 다듬지 않은 그림 그대로 남는다
    if (denoiseWeightsUrl) {
      const denoiser = new OIDNDenoiser({ initUNetFromURL, auxWeightsUrl: denoiseWeightsUrl });
      denoiser.addEventListener('error', (e) => console.warn('[squad-pillar-3d] denoise unavailable', e.error));
      tracer.setDenoiser(denoiser);
    }
    tracer.addEventListener('progress', (e) => {
      if (e.stage !== 'rendering' || !e.samples) return;
      canvas.dataset.samples = e.samples.avg.toFixed(1);
      // 멈춘 직후 잠깐은 그 전 그림의 숫자가 늦게 올 수 있어 버린다
      if (performance.now() - movedAt > SETTLE_MS + 120) samples = e.samples.avg;
    });
  }

  // 판·받침이 아랫면에 드리우는 그림자(실시간 그림) — 판 모양을 해 반대쪽으로 여러 번 밀어 겹친다:
  // 판에 붙은 쪽은 짙고 또렷하며, 멀어질수록 옅어지고 가장자리가 넓게 풀린다. 그림자 지도만으로는 얇은 판의 그림자가 거의 남지 않는다
  // 화면 오른쪽으로만 뻗는다 — 왼쪽·앞쪽으로는 번지지 않는다
  const SHADE_DIR = new THREE.Vector2(0.8, -0.5).normalize();
  // 그림자 색 — 다크는 토큰(palette.shade · 검정), 라이트는 종전 푸른 회색. 어두운 바닥에선 같은 짙기로는 묻혀 조금 더 짙게
  const shade = palette.shade ? col(palette.shade) : null;
  const SHADE_GAIN = shade ? 1.6 : 1;
  const dropMats = new Map();
  // 사업장 받침은 더 엷게, 화면 오른쪽으로 더 길게 뻗는다
  const STEP_DIR = new THREE.Vector2(0.72, -0.69).normalize();
  // 판이 아랫면에 비친 그림 — 같은 방법으로 판 모양을 «보는 쪽»(화면 아래)으로 짧게 밀어 흰빛으로 겹친다.
  // 등각으로 내려다보면 판 옆면의 거울상이 바로 그 자리(옆면 아래 띠)에 맺힌다
  const STEP_R = 12; // 받침 꼭지 반지름
  const STEP_SHADOW = true; // 받침(사업장 판) 그림자 — false 면 끈다
  const MIRROR_DIR = new THREE.Vector2(1, 1).normalize();
  const dropMat = (w, d, r, len, kind) => {
    const key = `${w}:${d}:${r}:${len}:${kind}`;
    const step = kind === 'step'; const mirror = kind === 'mirror';
    const dir = mirror ? MIRROR_DIR : step ? STEP_DIR : SHADE_DIR;
    if (dropMats.has(key)) return dropMats.get(key);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    // 자리는 uv 로 잰다 — 판 가운데가 원점, 도형(dropGeo)의 크기와 맞춘다
    const pad = len * 1.6 + 8;
    const p = vec2(uv().x.sub(0.5).mul(w + pad * 2), uv().y.oneMinus().sub(0.5).mul(d + pad * 2));
    const N = mirror ? 16 : 12;
    let sum = float(0); let total = 0; let img = float(0);
    for (let k = 0; k < N; k++) {
      const s = (k / (N - 1)) * len;
      const q = p.sub(vec2(dir.x * s, dir.y * s)).abs().sub(vec2(w / 2 - r, d / 2 - r));
      const sd = max(q, vec2(0, 0)).length().add(min(max(q.x, q.y), float(0))).sub(float(r));
      const blur = mirror ? 0.5 + (len / (N - 1)) * 0.5 : 3 + s * 0.55;
      const wt = (1 - k / N) ** 1.5;
      sum = sum.add(smoothstep(float(-blur), float(blur), sd).oneMinus().mul(float(wt)));
      // 거울상 — 겹쳐 더하지 않고 «가장 가까운 깊이»만 남긴다: 판 밑동에서 또렷하고 내려갈수록 옅어지는 옆면이 된다
      if (mirror) img = max(img, smoothstep(float(-blur), float(blur), sd).oneMinus().mul(float((1 - k / (N - 1)) ** 1.3)));
      total += wt;
    }
    const pc = col(palette.plate);
    // 옆면은 윗면보다 한 톤 어둡다 — 비친 것도 그 색이다.
    // 다크(shade 있음)에서는 그림자 · 비친 그림 모두 그림자 색(검정)으로 — 판 색 · 푸른 회색은 어두운 바닥보다 밝아 회색 안개처럼 번졌다
    m.colorNode = shade ? vec3(shade.r, shade.g, shade.b) : mirror ? vec3(pc.r * 0.93, pc.g * 0.94, pc.b * 0.96) : vec3(0.12, 0.15, 0.22);
    // 비친 그림은 메시마다 옅기(userData.fade)를 따로 받는다 — 판이 뜨고 내려앉을 때 스르르 사라지고 나타난다
    m.opacityNode = mirror ? img.mul(0.24).mul(userData('fade', 'float')).mul(sideFade) : sum.div(total).mul((step ? 0.225 : 0.36) * SHADE_GAIN);
    if (!step) {
      // 받침 위 판의 그림자·비침은 받침 윗면 안에서만 — 밖으로 나가면 허공에 뜬다. 받침 자리는 도형이 꼭지 값(clipRect)으로 준다
      const cr = attribute('clipRect', 'vec4');
      const cq = p.sub(cr.xy).abs().sub(cr.zw.sub(float(STEP_R)));
      const csd = max(cq, vec2(0, 0)).length().add(min(max(cq.x, cq.y), float(0))).sub(float(STEP_R));
      m.opacityNode = m.opacityNode.mul(smoothstep(float(-1.5), float(0.5), csd).oneMinus());
    }
    dropMats.set(key, m);
    return m;
  };
  // clip = [받침 가운데 x·y(판 가운데 기준), 받침 반폭·반깊이] — 받침이 없으면 아주 크게
  const NO_CLIP = [0, 0, 1e6, 1e6];
  const NO_PLATE_CLIP = new THREE.Vector4(0, 0, 1e6, 1e6);
  const dropGeo = (w, d, len, clip = NO_CLIP) => geo(`drop:${w}:${d}:${len}:${clip.join(',')}`, () => {
    const pad = len * 1.6 + 8;
    const g = new THREE.PlaneGeometry(w + pad * 2, d + pad * 2);
    g.rotateX(-Math.PI / 2);
    g.setAttribute('clipRect', new THREE.Float32BufferAttribute([...clip, ...clip, ...clip, ...clip], 4));
    return g;
  });

  // 리드 기둥 발치의 빛 — 받침 밑에서 브랜드 색이 판 위로 둥글게 번진다(실시간 그림에서만)
  const glowMat = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
  {
    const r = uv().sub(0.5).length().mul(2); // 0 = 가운데, 1 = 가장자리
    const gc = col(palette.glow);
    glowMat.colorNode = vec3(gc.r, gc.g, gc.b);
    glowMat.opacityNode = smoothstep(0.25, 1, r).oneMinus().pow(1.6).mul(0.28).mul(plateClip(false));
  }
  const glowGeo = (rad) => geo(`glow:${rad.toFixed(0)}`, () => {
    const g = new THREE.PlaneGeometry(rad * 2, rad * 2);
    g.rotateX(-Math.PI / 2);
    return g;
  });

  // 고른 판의 빛 물결 — 판을 고른 동안 판 발치에서 그 판 색의 빛이 띠가 되어 바깥으로 번지며 스러지기를 되풀이한다(물결 사이 PULSE_GAP_MS 쉼).
  // 판 모양(둥근 네모)에서 잰 거리로 그린다: 번져 가는 띠 + 띠 안쪽에 남는 옅은 빛. 판 밑은 판이 가린다
  const PULSE_MS = 1100; const PULSE_GAP_MS = 1000; const PULSE_SPREAD = 54; const PULSE_R = 8;
  // 물결 색 · 짙기 — 다크에서는 어두운 바닥 위에 밝은 빛이 너무 튀어 바닥 색 쪽으로 풀고 옅게 한다(토큰 · org_squad.css)
  const num = (v, d) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };
  const pulseTo = palette.pulseTo ? col(palette.pulseTo) : new THREE.Color(1, 1, 1);
  const pulseMix = num(palette.pulseMix, 0.15);
  const pulseAlpha = num(palette.pulseAlpha, 0.9);
  const pulseMats = new Map();
  const pulseMat = (w, d) => {
    const key = `${w}:${d}`;
    if (pulseMats.has(key)) return pulseMats.get(key);
    const m = new THREE.MeshBasicNodeMaterial({ transparent: true, depthWrite: false });
    const pad = PULSE_SPREAD * 1.5 + 8;
    const p = vec2(uv().x.sub(0.5).mul(w + pad * 2), uv().y.oneMinus().sub(0.5).mul(d + pad * 2));
    const q = p.abs().sub(vec2(w / 2 - PULSE_R, d / 2 - PULSE_R));
    const sd = max(q, vec2(0, 0)).length().add(min(max(q.x, q.y), float(0))).sub(float(PULSE_R));
    const t = userData('t', 'float'); // 0 → 1
    const front = t.oneMinus().pow(2.4).oneMinus().mul(PULSE_SPREAD); // 빨리 떠나 천천히 멈춘다
    const width = front.mul(0.45).add(7); // 띠는 번질수록 넓게 풀린다
    const band = smoothstep(float(0), width, sd.sub(front).abs()).oneMinus();
    // 띠 안쪽(판과 띠 사이)도 띠와 같은 색·같은 짙기로 채운다 — 가운데가 뚫려 보이지 않고 한 덩어리의 빛이 번진다
    const fill = smoothstep(front.sub(1), front, sd).oneMinus();
    m.colorNode = userData('tint', 'color');
    // 받침(사업장 판) 위의 판은 물결이 받침 윗면 안에서만 보인다 — 밖으로 나가면 허공에 뜬다(그림자와 같은 clipRect)
    const cr = attribute('clipRect', 'vec4');
    const cq = p.sub(cr.xy).abs().sub(cr.zw.sub(float(STEP_R)));
    const csd = max(cq, vec2(0, 0)).length().add(min(max(cq.x, cq.y), float(0))).sub(float(STEP_R));
    m.opacityNode = max(band, fill).mul(0.72).mul(smoothstep(float(-3), float(1), sd)).mul(t.oneMinus().pow(1.4)).mul(pulseAlpha)
      .mul(smoothstep(float(-1.5), float(0.5), csd).oneMinus());
    pulseMats.set(key, m);
    return m;
  };
  const pulseGeo = (w, d, clip) => geo(`pulse:${w}:${d}:${clip.join(',')}`, () => {
    const pad = PULSE_SPREAD * 1.5 + 8;
    const g = new THREE.PlaneGeometry(w + pad * 2, d + pad * 2);
    g.rotateX(-Math.PI / 2);
    g.setAttribute('clipRect', new THREE.Float32BufferAttribute([...clip, ...clip, ...clip, ...clip], 4));
    return g;
  });
  const fx = new THREE.Group(); // 장면을 다시 지어도(rebuild) 남는다
  scene.add(fx);
  const pulses = new Map(); // 판 id → { o, t0, key, live }
  // 고른 판(tint 의 «|1»)에 맞춘다 — 새로 고른 판은 물결을 시작하고, 고름이 풀린 판은 거둔다. 판 자리는 매번 다시 읽는다
  function syncPulses() {
    const want = new Map();
    if (!traced && motion && state.model) state.tint?.forEach((v, id) => { if (v.endsWith('|1')) want.set(id, v); }); // 움직임을 줄이라고 한 사람에게는 틀지 않는다
    pulses.forEach((pl, id) => { if (want.get(id) !== pl.key) { discard(pl.o); fx.remove(pl.o); pulses.delete(id); dirty = true; } });
    if (!want.size) return;
    const tree = state.plates === 'squad' ? state.model.sTree : state.model.oTree;
    const nodes = flattenNodes(tree);
    const parentOf = new Map();
    const walk = (x) => (x.children || []).forEach((c) => { parentOf.set(c, x); walk(c); });
    walk(tree);
    want.forEach((key, id) => {
      const n = nodes.find((x) => x.id === id);
      const had = pulses.get(id);
      if (!n || n.kind !== 'plate') { if (had) { discard(had.o); fx.remove(had.o); pulses.delete(id); } return; }
      let pl = had;
      if (!pl) {
        const par = parentOf.get(n);
        const clip = par && par.kind !== 'root' ? [par.ax + par.w / 2 - (n.ax + n.w / 2), par.ay + par.d / 2 - (n.ay + n.d / 2), par.w / 2, par.d / 2] : NO_CLIP;
        const o = new THREE.Mesh(pulseGeo(n.w, n.d, clip), pulseMat(n.w, n.d));
        o.userData.t = 0;
        o.userData.tint = col(key.split('|')[0]).lerp(pulseTo, pulseMix);
        o.renderOrder = -0.25; // 그림자·비친 그림 위, 기둥 아래
        fx.add(o);
        pl = { o, t0: performance.now(), key, live: true };
        pulses.set(id, pl);
      }
      pl.o.position.set(n.ax + n.w / 2, n.z + 0.12, n.ay + n.d / 2);
    });
  }
  function stepPulse(now) {
    pulses.forEach((pl) => {
      const u = ((now - pl.t0) % (PULSE_MS + PULSE_GAP_MS)) / PULSE_MS;
      const live = u < 1;
      // 쉬는 동안에는 다시 그리지 않는다 — 막 끝난 프레임만 한 번 지운다
      if (live || pl.live) { pl.o.userData.t = live ? u : 1; dirty = true; }
      pl.live = live;
    });
  }

  const state = { model: null, side: 'squad', shapeSide: 'squad', plates: 'squad', playing: false, dim: null, tint: null, flow: null, fade: null, grow: '' };
  // 받침(묶음 층 · 본부) — 그 묶음 색을 옅게 탄 몸. 위에 선 판(흰색)과 층이 갈린다
  const stepMats = new Map();
  const stepMat = (c) => {
    if (!stepMats.has(c)) stepMats.set(c, new THREE.MeshPhysicalMaterial({ color: col(palette.clay).lerp(col(c), 0.3), roughness: 0.5, metalness: 0 }));
    return stepMats.get(c);
  };
  // 색 판(젖빛 유리 느낌) — 색은 도형의 꼭지점 색이 정한다: 윗면은 한쪽 모서리에 색이 고였다가 맞은편으로 희게 풀리고,
  // 윗 테두리는 밝게 빛나며 옆면은 발치로 갈수록 색이 짙어진다(유리 단면에 색이 모이는 모양). 고른 판은 같은 그림이 진해질 뿐이다
  const tintMaterial = new THREE.MeshPhysicalMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.32, metalness: 0, ...coat });
  const white = new THREE.Color(1, 1, 1);
  const tintOf = (key, w, d) => {
    const [c, flag] = key.split('|');
    const strong = flag === '1';
    const base = col(c);
    const paper = col(palette.plate);
    const k = strong ? 0.8 : 0.34;
    return {
      at: (x, z) => {
        const t = Math.min(1, Math.max(0, 0.5 - (x / w) * 0.5 + (z / d) * 0.5)); // 화면 앞·왼쪽 모서리에 색이 고인다
        return paper.clone().lerp(base, k * (0.12 + 0.88 * t));
      },
      // 테두리 · 옆면은 fadeTo(라이트 흰색 · 다크 판 색)에서 색으로 — 다크에서도 흰색에서 풀면 고른 판 옆면이 윗면보다 밝게 떴다
      edge: fadeTo.clone().lerp(base, strong ? 0.2 : 0.06),
      foot: fadeTo.clone().lerp(base, strong ? 0.6 : 0.26),
    };
  };
  // 끌어 놓기 동안의 흐림 — 몸 재질을 같은 모양의 비치는 재질로 바꾼다. 그림자 · 비친 그림은 걷는다(몸은 비치는데 그림자만 짙게 남는다)
  const fadedMats = new Map();
  const fadedOf = (m, k) => {
    const id = `${m.uuid}:${k}`;
    if (!fadedMats.has(id)) {
      const c = m.clone();
      c.transparent = true; c.opacity = m.opacity * k;
      fadedMats.set(id, c);
    }
    return fadedMats.get(id);
  };
  const fadeMeshes = (list, k) => list.filter((o) => !o.material.isMeshBasicNodeMaterial && !o.material.opacityNode).map((o) => {
    o.material = fadedOf(o.material, k);
    o.castShadow = false; o.receiveShadow = false;
    return o;
  });
  const tokenMesh = new Map(); // key → [meshes]
  let disposed = false;
  let movedAt = 0; let samples = 0; let revealed = false; let camDirty = false;
  // 지금 캔버스에 떠 있는 «다듬은 그림»이 담은 화면 네모. 끌기·확대 중에는 다시 그리지 않고 이 그림을 css 로 옮기고 늘린다 —
  // 직교 등각이라 옮김·확대가 그림을 밀고 늘리는 것과 같아, 멈춘 뒤 새로 다듬은 그림으로 바꿔도 밝기·그림자가 튀지 않는다
  let shown = null;
  const place = (v) => {
    if (!shown) { if (canvas.style.transform) canvas.style.transform = ''; return; }
    const k = (shown.r - shown.l) / (v.r - v.l);
    const tx = ((shown.l - v.l) / (v.r - v.l)) * v.w; const ty = ((shown.t - v.t) / (v.b - v.t)) * v.h;
    const same = Math.abs(k - 1) < 1e-4 && Math.abs(tx) < 0.05 && Math.abs(ty) < 0.05;
    canvas.style.transform = same ? '' : `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px) scale(${k.toFixed(5)})`;
  };
  let dirty = true; // 보통 그림을 다시 그려야 한다
  let version = 0; let builtVersion = -1; let building = false; let ready = false;
  const last = { l: NaN, t: NaN, r: NaN, b: NaN, w: 0, h: 0 };

  function plateMeshes(n, parent) {
    const out = [];
    const isStep = n.kind !== 'plate';
    // 바닥에서 본 꼭지는 둥글게, 윗모서리는 좁게 깎는다 — 판이 또렷하게 선다
    const r = isStep ? STEP_R : 8;
    const clip = !isStep && parent && parent.kind !== 'root'
      ? [parent.ax + parent.w / 2 - (n.ax + n.w / 2), parent.ay + parent.d / 2 - (n.ay + n.d / 2), parent.w / 2, parent.d / 2]
      : undefined;
    const bevel = 0.8;
    const tc = state.tint?.get(n.id);
    const g = tc
      ? geo(`tint:${n.w}:${n.d}:${n.t}:${r}:${tc}`, () => prismGeometry(roundRectOutline(n.w, n.d, r, 10), n.t, bevel, 6, false, tintOf(tc, n.w, n.d)))
      : geo(`plate:${n.w}:${n.d}:${n.t}:${r}`, () => prismGeometry(roundRectOutline(n.w, n.d, r, 10), n.t, bevel));
    // «스쿼드 없음» 판은 젖빛 유리 — 점선 테두리는 SVG 가 윗면에 얹는다
    out.push(mesh(g, tc ? tintMaterial : isStep ? (n.color ? stepMat(n.color) : mat.step) : n.dashed ? mat.glass : mat.clay, n.ax + n.w / 2, n.z, n.ay + n.d / 2));
    if (!traced && !n.dashed && (!isStep || STEP_SHADOW)) {
      const len = isStep ? 63 : 180;
      const sh = new THREE.Mesh(dropGeo(n.w, n.d, len, clip), dropMat(n.w, n.d, r, len, isStep ? 'step' : 'plate'));
      sh.position.set(n.ax + n.w / 2, n.z + 0.08, n.ay + n.d / 2);
      sh.renderOrder = -1; // 기둥 그림자·빛보다 먼저
      out.push(sh);
      if (!isStep) {
        const ml = Math.round(n.t * 2.6);
        const mr = new THREE.Mesh(dropGeo(n.w, n.d, ml, clip), dropMat(n.w, n.d, r, ml, 'mirror'));
        mr.userData.fade = 1;
        mr.position.set(n.ax + n.w / 2, n.z + 0.1, n.ay + n.d / 2);
        mr.renderOrder = -0.5; // 그림자 위
        out.push(mr);
      }
    }
    return out;
  }

  // 흐르는 그라데이션 — 무늬를 아래에서 위로 쉬지 않고 민다. 거울처럼 이어 붙인 무늬(진한 색 → 옅은 색 → 진한 색) 한 바퀴에 FLOW_MS
  const FLOW_MS = 5200;
  [mat.bodyFlow, mat.bodyHotFlow].forEach((m) => { m.map.wrapT = THREE.MirroredRepeatWrapping; m.map.needsUpdate = true; });
  let flowing = false; // 지금 장면에 흐르는 기둥이 있는가
  const WHITE = new THREE.Color(1, 1, 1);
  // [비친 그림 재질, 발치 색, 꼭대기 색] — 기둥 재질(bodyFlow · bodyHotFlow)과 같은 두 끝
  const flowEnds = [
    [reflectFlow, col(palette.accent), col(palette.accentSoft)],
    [reflectHotFlow, col(palette.accent), col(palette.hot).lerp(fadeTo, 0.7)],
  ];
  function stepFlow(now) {
    if (!flowing || traced || !motion) return; // 움직임을 줄이라고 한 사람에게는 멈춘 그라데이션 그대로
    const off = -((now % FLOW_MS) / FLOW_MS) * 2; // 무늬 자리를 줄이면 그림은 위로 간다 · 2 = 거울 무늬 한 바퀴
    mat.bodyFlow.map.offset.y = off; mat.bodyHotFlow.map.offset.y = off;
    // 발치(v = 0)에 지금 와 있는 무늬 자리 — 거울처럼 이어 붙인 무늬라 1 을 넘으면 되돌아온다. 판에 비친 색도 그 색을 따른다
    const u = ((off % 2) + 2) % 2; const k = u <= 1 ? u : 2 - u;
    flowEnds.forEach(([m, lo, hi]) => m.color.copy(gradientAt(lo, hi, k)).lerp(WHITE, 0.12));
    dirty = true;
  }

  function tokenMeshes(tk, side, dim, flow = false, clip = NO_PLATE_CLIP) {
    const out = [];
    const { a, h } = tk;
    const isCyl = side === 'squad' ? tk.lead : tk.head;
    const base = dim ? mat.dim : mat.tokenClay;
    const H = Math.max(0.8, h);
    if (!a && side === 'org' && tk.head) {
      out.push(mesh(geo('coaster', () => prismGeometry(circleOutline(PILLAR.rad + 5.5), 1.4, 0.4, 3)), base, 0, 0, 0));
      out.push(mesh(geo('cyl:3', () => prismGeometry(circleOutline(PILLAR.rad), 3, 0.7, 4)), base, 0, 1.4, 0));
      return out;
    }
    if (!a) {
      out.push(mesh(geo('tile', () => prismGeometry(roundRectOutline(14, 14, 1.6, 4), PILLAR.noneH, 0.5, 3)), base, 0, 0, 0));
      return out;
    }
    const hot = !traced && tk.x?.total > PILLAR_OVER;
    const own = tk.color ? ownOf(tk.color) : null;
    const half = tk.half ?? PILLAR.half;
    const body = dim ? mat.dim : own ? own.body : a.unset ? mat.glass : flow ? (hot ? mat.bodyHotFlow : mat.bodyFlow) : hot ? mat.bodyHot : mat.body;
    let y0 = 0;
    if (isCyl && (side === 'squad' || tk.bottom)) {
      out.push(mesh(geo('coaster', () => prismGeometry(circleOutline(PILLAR.rad + 5.5), 1.4, 0.4, 3)), base, 0, 0, 0));
      y0 = 1.4;
    }
    const hh = Math.max(0.8, H - y0);
    const hk = hh.toFixed(1);
    if (isCyl) {
      out.push(mesh(geo(`cyl:${hk}`, () => prismGeometry(circleOutline(PILLAR.rad), hh, 0.8, 4, true)), body, 0, y0, 0));
    } else {
      const s = half * 2;
      out.push(mesh(geo(`box:${half}:${hk}`, () => prismGeometry(roundRectOutline(s, s, 1.4, 4), hh, 0.7, 4, true)), body, 0, y0, 0));
    }
    if (!traced && body !== mat.dim) {
      // 비치는 깊이 — 코스터(리드) 둘레를 넘겨야 보인다. 판 가장자리를 넘기 전에 사라질 만큼만
      const R = Math.min(hh, isCyl ? 32 : 20);
      const rg = isCyl
        ? geo(`rcyl:${R.toFixed(1)}`, () => prismGeometry(circleOutline(PILLAR.rad), R, 0.05, 1, true))
        : geo(`rbox:${half}:${R.toFixed(1)}`, () => prismGeometry(roundRectOutline(half * 2, half * 2, 1.4, 4), R, 0.05, 1, true));
      // 색 기둥의 발치는 모두 브랜드 색이다 — 그라데이션이 흐르는 기둥만 그때그때 발치 색을 따른다
      const r = new THREE.Mesh(rg, own ? own.reflect : body === mat.glass ? reflectGlass : body === mat.bodyFlow ? reflectFlow : body === mat.bodyHotFlow ? reflectHotFlow : reflectMat);
      r.scale.y = -1; // 판 윗면(y=0)을 거울 삼아 뒤집는다
      r.position.set(0, -y0, 0);
      r.renderOrder = REFLECT_ORDER;
      r.userData.clip = clip;
      r.userData.clipY = y0; // 판 윗면 — 이 메시 원점(발치를 y0 만큼 내린 자리)에서 y0 위
      out.push(r);
    }
    if (!traced && !dim && a) {
      const wd = (isCyl ? PILLAR.rad * 2 : half * 2.8) * 1.5;
      const sh = new THREE.Mesh(shadowGeo(wd, Math.min(84, 34 + H * 1.1), isCyl ? 0 : BOX_SHADOW_SHEAR), own ? own.shadow : shadowMat);
      sh.position.set(0, 0.1, 0);
      out.push(sh);
      if (isCyl && side === 'squad') {
        const gl = new THREE.Mesh(glowGeo(PILLAR.rad * 3.4), glowMat);
        gl.position.set(0, 0.14, 0);
        gl.renderOrder = 0.5; // 그림자 위 · 비친 그림과 기둥 아래
        gl.userData.clip = clip;
        out.push(gl);
      }
      // 기둥은 그림자 지도에서 뺀다 — VSM 은 그림자를 받는 물체도 지도에 그린다
      out.forEach((o) => { o.castShadow = false; o.receiveShadow = false; });
    }
    // 기둥은 비친 그림 위에 그린다 — 같은 «투명» 차례에 넣어야 순서를 정할 수 있다(재질은 불투명 그대로다)
    if (!traced) out.forEach((o) => { if (o.material !== reflectMat && o.material !== reflectGlass && o.material !== shadowMat && o.material !== glowMat && !isOwnUnder(o.material)) o.renderOrder = TOKEN_ORDER; });
    return out;
  }

  // 들어오는 움직임(처음 한 번) — 화면 왼쪽 묶음부터 바닥 밑에서 제자리로 올라오고, 올라온 묶음의 기둥이 0 에서 제 높이로 자란다.
  // 바닥이 불투명해 밑에 있는 동안은 가려진다. 도중에 다시 지어도(rebuild) 시각으로 이어 간다
  const INTRO = { wait: 250, spread: 900, rise: 620, grow: 520, drop: 46 };
  const introMs = traced || !intro ? 0 : INTRO.wait + INTRO.spread + INTRO.rise * 0.7 + INTRO.grow + 160;
  let introAt = 0; // 시작 시각 — 첫 그림을 지을 때 정한다
  const introItems = [];
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  function stepIntro(now) {
    if (!introItems.length) return;
    const t = now - introAt;
    if (t >= introMs) {
      introItems.forEach((it) => { it.o.position.y = it.y; if (it.grow) { it.o.scale.y = 1; it.o.visible = true; } });
      introItems.length = 0;
    } else {
      introItems.forEach((it) => {
        const u = clamp01((t - it.d) / INTRO.rise);
        it.o.position.y = it.y - (1 - u) ** 3 * INTRO.drop;
        if (it.grow) {
          const g = clamp01((t - it.d - INTRO.rise * 0.7) / INTRO.grow);
          // 자라기 전에는 숨긴다 — 비친 그림은 깊이 검사 없이 그려 바닥 밑에서도 비친다
          it.o.visible = g > 0;
          it.o.scale.y = Math.max(0.001, 1 - (1 - g) ** 3);
        }
      });
    }
    dirty = true;
  }

  // 떠오르기 — 마우스를 올려 둔 판과 그 위 기둥이 위로 뜬다. 그림자·비친 그림은 바닥에 남아 떠 보인다
  const LIFT_MS = 320;
  const LIFT_SHADE = 1.6; // 뜬 높이 1 에 그림자가 바닥에서 밀리는 거리
  const plateBody = new Map(); // 판 id → { o: 몸 메시, y: 제자리 높이 }
  const lifting = new Map(); // 판 id → { keys, dz, from, to, t0, v }
  let liftStale = false; // 다시 지으면 자리가 제자리로 돌아간다 — 한 번 더 얹는다
  function setLift(next) {
    const now = performance.now();
    lifting.forEach((l, id) => { if ((!next || next.id !== id) && l.to !== 0) { l.from = l.v; l.to = 0; l.t0 = now; } });
    if (next) {
      const l = lifting.get(next.id) || { v: 0 };
      Object.assign(l, { from: l.v, to: 1, t0: now, dz: next.dz, keys: next.keys });
      lifting.set(next.id, l);
    }
  }
  function stepLift(now) {
    if (!lifting.size) return;
    lifting.forEach((l, id) => {
      const u = clamp01((now - l.t0) / LIFT_MS);
      l.v = l.from + (l.to - l.from) * (1 - (1 - u) ** 3);
      const dy = l.v * l.dz;
      const b = plateBody.get(id);
      if (b) {
        b.o.position.y = b.y + dy;
        if (b.mirror) b.mirror.userData.fade = 1 - l.v;
        if (b.shade) { b.shade.o.position.x = b.shade.x + SHADE_DIR.x * dy * LIFT_SHADE; b.shade.o.position.z = b.shade.z + SHADE_DIR.y * dy * LIFT_SHADE; }
      }
      l.keys.forEach((k) => { const g = tokenMesh.get(k); if (g) g.position.y = (g.userData.baseY ?? 0) + dy; });
      if (u < 1 || liftStale) dirty = true;
      if (u >= 1 && l.to === 0) lifting.delete(id);
    });
    liftStale = false;
  }

  const GROW_MS = 300;
  const growing = { key: '', at: 0, o: null };
  function stepGrow(now) {
    if (!growing.o) return;
    const u = clamp01((now - growing.at) / GROW_MS);
    growing.o.scale.y = Math.max(0.001, 1 - (1 - u) ** 3);
    dirty = true;
    if (u >= 1) { growing.o = null; growing.key = ''; }
  }

  // 버린 메시 — three.js 렌더러는 그린 메시마다 그리기 자료를 쥐고, 여러 메시가 나눠 쓰는 재질 · 도형에 «치워라» 신호를 걸어 둔다.
  // 장면에서 빼기만 하면 그 신호가 메시를 계속 붙들어 다시 지을 때마다 수십 MB 가 쌓였다(pivit-work PW-4212). 메시에 dispose 를 알려 풀어 준다.
  // 새 그림을 한 번 그린 뒤에 푼다 — 먼저 풀면 쓰는 메시가 0이 된 셰이더까지 지워져 다시 지을 때마다 새로 엮는다
  let trash = [];
  const discard = (root) => root.traverse((o) => { if (o.isMesh) trash.push(o); });
  function emptyTrash() {
    if (!trash.length) return;
    const list = trash; trash = [];
    list.forEach((o) => o.dispatchEvent({ type: 'dispose' }));
  }

  function rebuild() {
    discard(content);
    content.clear();
    tokenMesh.clear();
    plateBody.clear();
    liftStale = true;
    introItems.length = 0;
    growing.o = null;
    const { model, side, shapeSide, plates, dim, flow } = state;
    flowing = false;
    if (!model) return;
    const tree = plates === 'squad' ? model.sTree : model.oTree;
    const parentOf = new Map();
    const walk = (n) => (n.children || []).forEach((c) => { parentOf.set(c, n); walk(c); });
    walk(tree);
    // 맨 위 묶음마다 «화면 왼쪽에서 몇 번째인가»로 늦춤을 정한다 — 화면 가로는 바닥의 (x − y) 다
    if (introMs && !introAt) introAt = performance.now() + INTRO.wait;
    const introOn = introMs > 0 && performance.now() - introAt < introMs;
    const tops = tree.kind === 'root' ? (tree.children || []) : [tree];
    const sxOf = (n) => n.ax + n.w / 2 - (n.ay + n.d / 2);
    const sxs = tops.map(sxOf);
    const sx0 = Math.min(...sxs); const sxSpan = Math.max(1, Math.max(...sxs) - sx0);
    const delayOf = new Map(tops.map((n) => [n, ((sxOf(n) - sx0) / sxSpan) * INTRO.spread]));
    const topOf = (n) => { let c = n; while (parentOf.get(c) && parentOf.get(c).kind !== 'root') c = parentOf.get(c); return c; };
    const { fade } = state;
    const platesOf = (n) => { const ms = plateMeshes(n, parentOf.get(n)); const k = fade?.get(`n:${n.id}`); return k ? fadeMeshes(ms, k) : ms; };
    flattenNodes(tree).forEach((n) => platesOf(n).forEach((o, i) => {
      content.add(o);
      if (i === 0) plateBody.set(n.id, { o, y: o.position.y }); // 첫 메시가 판의 몸 — 그림자는 바닥에 남는다
      else if (i === 1) plateBody.get(n.id).shade = { o, x: o.position.x, z: o.position.z }; // 바닥 그림자 — 판이 뜬 만큼 해 반대쪽으로 밀린다
      else if (i === 2) plateBody.get(n.id).mirror = o; // 판 발치에 비친 그림 — 뜨면 발치가 떨어지므로 숨긴다
      if (introOn) introItems.push({ o, y: o.position.y, d: delayOf.get(topOf(n)) ?? 0, grow: false });
    }));
    // 기둥이 선 판 — 그 자리를 덮는 판 가운데 가장 높은 것. 판 윗면 네모를 기둥 기준 자리로 넘긴다(비친 그림 · 발치 빛 자르기)
    const platesAll = flattenNodes(tree).filter((n) => n.kind !== 'root' && n.w && n.d);
    const plateClipOf = (p) => {
      let best = null;
      platesAll.forEach((n) => {
        if (p.x < n.ax || p.x > n.ax + n.w || p.y < n.ay || p.y > n.ay + n.d) return;
        if (!best || n.z > best.z) best = n;
      });
      if (!best) return NO_PLATE_CLIP;
      const inset = 0.8; // 윗모서리 깎은 폭(bevel) — 평평한 윗면만
      return new THREE.Vector4(best.ax + best.w / 2 - p.x, best.ay + best.d / 2 - p.y, best.w / 2 - inset, best.d / 2 - inset);
    };
    model.tokens.forEach((tk) => {
      const p = side === 'squad' ? tk.S : tk.O;
      const g = new THREE.Group();
      g.position.set(p.x, p.z, p.y);
      g.userData.baseY = p.z;
      const fl = !!flow && flow.has(tk.key) && !(dim && dim.has(tk.key));
      if (fl && tk.a && !tk.a.unset) flowing = true;
      const meshes = tokenMeshes(tk, shapeSide, dim ? dim.has(tk.key) : false, fl, plateClipOf(p));
      const k = fade?.get(`t:${tk.key}`);
      (k ? fadeMeshes(meshes, k) : meshes).forEach((o) => g.add(o));
      content.add(g);
      tokenMesh.set(tk.key, g);
      // 방금 배정된 기둥 — 처음 선 순간부터 GROW_MS 동안 자란다. 그 사이 다시 지어도 시각으로 이어 간다
      if (motion && !introOn && growing.key === tk.key) {
        if (!growing.at) growing.at = performance.now();
        growing.o = g;
      }
      if (introOn) {
        const top = tops.find((n) => p.x >= n.ax && p.x <= n.ax + n.w && p.y >= n.ay && p.y <= n.ay + n.d);
        const d = top ? delayOf.get(top) : clamp01((p.x - p.y - sx0) / sxSpan) * INTRO.spread;
        introItems.push({ o: g, y: p.z, d, grow: true });
      }
    });
    // 조명·그림자 범위를 그림 크기에 맞춘다
    const box = new THREE.Box3().setFromObject(content);
    if (box.isEmpty()) box.set(new THREE.Vector3(-100, 0, -100), new THREE.Vector3(100, 10, 100));
    const c = box.getCenter(new THREE.Vector3()); const sz = box.getSize(new THREE.Vector3());
    const span = Math.max(400, sz.x, sz.z);
    const dir = new THREE.Vector3(-0.82, 1, 0.3).normalize();
    // 멀리 · 크게 — 같은 부드러움으로 바닥 전체가 고르게 밝다
    key.position.copy(c).addScaledVector(dir, span * 14);
    // 조명이 클수록 그림자 가장자리가 넓게 퍼진다 — 세기는 넓이에 반비례로 낮춰 밝기를 지킨다
    key.width = span * 6; key.height = span * 6;
    key.intensity = 38 * (1.5 / 6) ** 2;
    key.lookAt(c);
    sunDir.copy(dir); sunSpan = span; sunCenter.copy(c);
    fitShadow();
    content.updateMatrixWorld(true);
    dirty = true;
    version++;
    canvas.dataset.builds = String(version); // 장면을 지은 횟수 — 시험·확인용 표시
    ready = false;
  }

  async function buildTracer() {
    if (!tracer || building || disposed) return;
    building = true;
    try {
      while (builtVersion !== version && !disposed) {
        const v = version;
        await tracer.setScene(scene, camera);
        builtVersion = v;
      }
      ready = !disposed;
    } catch (err) {
      // 패스 트레이싱을 못 쓰면 보통 그림으로 남는다
      console.warn('[squad-pillar-3d] path tracer unavailable', err);
      tracer = null;
    } finally {
      building = false;
    }
  }

  // 그림자 지도를 «지금 보이는 곳»에만 쓴다 — 장면 전체에 펴면 판이 많을 때 그림자가 뭉개져 사라진다
  const sunDir = new THREE.Vector3(-0.82, 1, 0.3).normalize();
  const sunCenter = new THREE.Vector3();
  let sunSpan = 400;
  const tmpA = new THREE.Vector3(); const tmpB = new THREE.Vector3();
  function fitShadow() {
    const cw = camera.right - camera.left; const ch = camera.top - camera.bottom;
    let e = sunSpan; const at = tmpA.copy(sunCenter);
    if (cw > 0 && ch > 0) {
      // 화면 가운데가 닿는 바닥 자리
      tmpA.set((camera.left + camera.right) / 2, (camera.top + camera.bottom) / 2, 0).applyMatrix4(camera.matrixWorld);
      camera.getWorldDirection(tmpB);
      if (tmpB.y < -1e-3) tmpA.addScaledVector(tmpB, -tmpA.y / tmpB.y);
      // 기울여 볼수록 바닥이 화면 세로로 길게 잡힌다
      e = Math.min(sunSpan, Math.max(cw, ch / Math.max(0.25, -tmpB.y)) * 0.62 + 160);
      // 텍셀 격자에 맞춰 옮긴다 — 끌 때 그림자 가장자리가 일렁이지 않게
      const q = (e * 2) / sun.shadow.mapSize.x * 8;
      at.set(Math.round(tmpA.x / q) * q, 0, Math.round(tmpA.z / q) * q);
    }
    sun.position.copy(at).addScaledVector(sunDir, sunSpan * 2 + 600);
    sun.target.position.copy(at);
    sun.target.updateMatrixWorld();
    const sc = sun.shadow.camera;
    sc.left = -e; sc.right = e; sc.top = e; sc.bottom = -e; sc.near = 1; sc.far = sunSpan * 5 + 1500;
    sc.updateProjectionMatrix();
  }

  function raster() {
    key.visible = false;
    scene.add(sun, sun.target, fill, bounce);
    renderer.render(scene, camera);
    emptyTrash();
    scene.remove(sun, sun.target, fill, bounce);
    key.visible = true;
  }

  function frame() {
    if (disposed) return;
    raf = requestAnimationFrame(frame);
    const v = getView();
    if (!v || v.w < 2 || v.h < 2) return;
    let moved = false;
    if (v.w !== last.w || v.h !== last.h) {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      renderer.setPixelRatio(dpr);
      // 빛은 css 픽셀의 1.5배까지만 모은다(레티나에서 픽셀 수 절반 남짓) — 가장자리는 또렷하고 전부 모으는 것보다 가볍다
      if (tracer) tracer.renderScale = Math.min(1, 1.5 / dpr);
      renderer.setSize(v.w, v.h, false);
      last.w = v.w; last.h = v.h; moved = true;
      shown = null; // 크기를 바꾸면 캔버스가 비워진다
    }
    if (v.yaw !== last.yaw || v.pitch !== last.pitch) {
      // 카메라 각도 — 바닥 원점을 바라보며 그 둘레를 돈다. SVG 쪽 투영(`pillarProjector`)과 같은 식이다
      const c = Math.cos(v.yaw); const s = Math.sin(v.yaw); const ce = Math.cos(v.pitch);
      camera.position.set(((c + s) / Math.SQRT2) * ce, Math.sin(v.pitch), ((c - s) / Math.SQRT2) * ce).multiplyScalar(CAM_DIST);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      last.yaw = v.yaw; last.pitch = v.pitch; moved = true;
      // 비스듬한 각을 흉내 낸 그림자·비친 그림 — 기울기 버튼 끝까지는 그대로, 거기서 바로 위까지 가는 동안 거둔다(sideFade 주석)
      const fade = Math.min(1, Math.max(0, (Math.PI / 2 - 0.01 - v.pitch) / (Math.PI / 2 - 0.01 - PILLAR_PITCH_MAX)));
      sideFade.value = fade;
      camera.getWorldDirection(viewDir.value);
      reflectMats.forEach((m) => { m.opacity = m.userData.baseOpacity * fade; m.visible = fade > 0; });
      shown = null; // 각도가 바뀌면 떠 있는 그림을 밀어 맞출 수 없다
    }
    if (v.l !== last.l || v.t !== last.t || v.r !== last.r || v.b !== last.b) {
      camera.left = v.l / ISO; camera.right = v.r / ISO; camera.top = -v.t / ISO; camera.bottom = -v.b / ISO;
      camera.updateProjectionMatrix();
      last.l = v.l; last.t = v.t; last.r = v.r; last.b = v.b; moved = true;
    }
    if (moved) fitShadow();
    stepIntro(performance.now());
    stepGrow(performance.now());
    stepFlow(performance.now());
    stepPulse(performance.now());
    const flight = state.playing ? getFlight() : null;
    plateClipOn.value = flight ? 0 : 1;
    if (!flight) stepLift(performance.now());
    if (flight) {
      flight.forEach((p, k) => { tokenMesh.get(k)?.position.set(p[0], p[2], p[1]); });
      dirty = true;
    }
    // 커널을 엮는 동안(compiling)에도 renderSample 을 불러야 엮기가 끝난다 — 그동안 화면은 마지막 보통 그림이 남는다
    const tracing = tracer && ready && !state.playing;
    // 지금 어느 쪽으로 그리는지 — 시험·확인용 표시
    const phase = tracing && revealed ? (tracer.complete ? 'traced' : 'tracing') : shown ? 'held' : 'raster';
    if (canvas.dataset.phase !== phase) canvas.dataset.phase = phase;
    const now = performance.now();
    if (dirty || !tracing) shown = null;
    // 떠 있는 그림이 지금 화면을 다 덮지 못하면(끌어서 밖이 드러남 · 축소) 밀고 늘리지 않는다 — 빈 자리가 생긴다.
    // 그때는 보통 그림으로 전부 그린다. 너무 크게 늘려 흐려질 때(2배 넘게 확대)도 같다.
    if (shown && moved) {
      const e = (v.r - v.l) * 0.002;
      const covers = shown.l <= v.l + e && shown.t <= v.t + e && shown.r >= v.r - e && shown.b >= v.b - e;
      if (!covers || (shown.r - shown.l) / (v.r - v.l) > 2) shown = null;
    }
    if (moved || dirty) { movedAt = now; samples = 0; revealed = false; if (tracer) tracer.renderToCanvas = false; }
    if (tracing) {
      // 카메라는 움직임이 멎은 뒤 한 번만 넘긴다 — 끄는 내내 넘기면 그때마다 모은 그림을 비운다
      if (moved) camDirty = true;
      const settled = now - movedAt > SETTLE_MS;
      if (settled && camDirty) { tracer.updateCamera(); camDirty = false; }
      if (!revealed) {
        // 움직이는 동안과 멎은 직후 — 떠 있는 다듬은 그림을 밀고 늘려 보여 주고(없으면 보통 그림), 뒤에서 빛을 모은다
        if (shown) place(v);
        else if (moved || dirty) { place(v); raster(); }
        dirty = false;
        if (settled) tracer.renderSample();
        if (samples >= REVEAL_SAMPLES) {
          revealed = true; tracer.renderToCanvas = true; tracer.renderSample();
          shown = { l: v.l, t: v.t, r: v.r, b: v.b };
          place(v);
        }
      } else if (!tracer.complete) tracer.renderSample();
    } else {
      if (tracer && !state.playing && builtVersion !== version) buildTracer();
      if (moved || dirty) { place(v); raster(); dirty = false; }
    }
  }
  let raf = requestAnimationFrame(frame);

  return {
    /** 'trace' = 패스 트레이싱 · 'raster' = 보통 그림 */
    mode: traced ? 'trace' : 'raster',
    /** 들어오는 움직임이 끝나기까지 걸리는 시간(ms) — 0 이면 없다 */
    introMs,
    /**
     * @param {object} next  { model, side, shapeSide, plates, playing, dim } 가운데 바뀐 것만
     *  - side: 기둥이 서는 쪽 · shapeSide: 기둥 모양(리드/조직장 원기둥)을 정하는 쪽 · plates: 판을 보이는 쪽
     *  - flow: 그라데이션이 흐를 기둥 key 의 Set (고른 사람의 기둥 · 없으면 null)
     *  - dim: 흐리게 할 기둥 key 의 Set (없으면 null) · tint: 색을 입힐 판 Map(판 id → css 색, 없으면 null)
     */
    set(next) {
      const was = state.playing;
      Object.assign(state, next);
      rebuild();
      syncPulses();
      if (was && !state.playing) dirty = true;
    },
    /** 떠오를 판 — { id: 판 id, keys: 그 위 기둥 key 들, dz: 뜨는 높이(바닥 단위) } · 없으면 null(내려앉는다) */
    lift(next) { setLift(next); },
    /** 다음 모델에 새로 설 기둥 — «key ⇥ 몇 번째». 그 기둥이 서는 순간 아래에서 자란다 */
    grow(next) { growing.key = next ? next.split('\t')[0] : ''; growing.at = 0; growing.o = null; },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      tracer?.dispose();
      geoCache.forEach((g) => g.dispose());
      floorGeo.dispose();
      Object.values(mat).forEach((m) => { m.map?.dispose(); m.dispose(); });
      tintMaterial.dispose();
      ownMats.forEach((o) => { o.body.map?.dispose(); [o.body, o.reflect, o.shadow].forEach((m) => m.dispose()); });
      stepMats.forEach((m) => m.dispose());
      fadedMats.forEach((m) => m.dispose());
      pulseMats.forEach((m) => m.dispose());
      sky.dispose();
      renderer.dispose();
    },
  };
}
