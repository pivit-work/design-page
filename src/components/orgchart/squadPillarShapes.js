/** 기둥 무대의 그림 조각 — 스쿼드 «한눈에»(SquadPillarStage)와 법인 지도(EntityStage)가 함께 쓴다 */
import { pillarIso } from './squadPillarLayout.js';

/** 둥근 판 윗면 */
export function roundPath(x, y, w, d, r, z, iso = pillarIso) {
  const P = [];
  const arc = (cx, cy, a0) => {
    for (let i = 0; i <= 5; i++) {
      const a = a0 + (i / 5) * (Math.PI / 2);
      P.push(iso(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z));
    }
  };
  arc(x + r, y + r, Math.PI); arc(x + w - r, y + r, -Math.PI / 2); arc(x + w - r, y + d - r, 0); arc(x + r, y + d - r, Math.PI / 2);
  return `M${P.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L')}Z`;
}

/**
 * 이름표 글자의 실제 너비(무대 단위) — 글자 수로 어림하면 숫자·영문이 섞인 이름에서 알약 좌우 여백이 달라진다.
 * 캔버스로 재고, 못 재면(캔버스 없음) 종전 어림값을 쓴다
 */
const textWCache = new Map();
let textWCtx;
export function textW(text, size = 11.5, weight = 600) {
  const key = `${weight}|${size}|${text}`;
  const hit = textWCache.get(key);
  if (hit != null) return hit;
  if (textWCtx === undefined) {
    textWCtx = typeof document === 'undefined' ? null : document.createElement('canvas').getContext('2d');
    // 글꼴이 늦게 실리면 잰 값이 달라진다 — 다 실린 뒤 다시 잰다
    document.fonts?.ready?.then(() => textWCache.clear());
  }
  if (!textWCtx) return [...text].length * size;
  textWCtx.font = `${weight} ${size}px ${getComputedStyle(document.body).fontFamily}`;
  const w = textWCtx.measureText(text).width;
  textWCache.set(key, w);
  return w;
}
