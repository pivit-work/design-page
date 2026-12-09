/**
 * 공용 회색 줄(.dp-skeleton, src/loading.css)이 흰 카드 위에서도, 회색 화면 바탕 위에서도 보이는가 (pivit-work PW-3471).
 *
 * 왜 필요한가: 회색 줄 바탕은 var(--bg-secondary) 였는데 2026-12-07 토큰 자동 동기화(sync-tokens)가 그 토큰을
 * #f9fafb → #ffffff 로 바꿔, 흰 카드(--bg-secondary) 위 회색 줄 88곳이 모두 흰색이 됐다(어드민 개요 «시작 점검»
 * 불러오는 동안 빈 카드). 토큰 값은 디자인 시스템에서 오므로 다시 바뀔 수 있다 — 바뀌어 같아지면 발행 전에 멈춘다.
 *
 * 실행: npm run check:skeleton-visible  (publish CI)
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(resolve(root, 'src', f), 'utf8');

// 변수 정의를 모은다 — 뒤에 나온 정의가 이긴다(테마 파일을 index.css 뒤에 얹는다)
function vars(...files) {
  const out = {};
  for (const css of files) for (const m of css.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}
function resolveVar(expr, v, depth = 0) {
  assert.ok(depth < 10, `변수 고리가 끝나지 않는다: ${expr}`);
  const m = expr.match(/^var\(\s*(--[\w-]+)\s*(?:,\s*(.+))?\)$/);
  if (!m) return expr.toLowerCase();
  if (v[m[1]] !== undefined) return resolveVar(v[m[1]], v, depth + 1);
  assert.ok(m[2], `정의 없는 변수: ${m[1]}`);
  return resolveVar(m[2].trim(), v, depth + 1);
}
function skeletonBackground() {
  const rule = read('loading.css').match(/\.dp-skeleton\s*\{([^}]*)\}/);
  assert.ok(rule, '.dp-skeleton 규칙이 없다');
  const bg = rule[1].match(/background(?:-color)?\s*:\s*([^;]+);/);
  assert.ok(bg, '.dp-skeleton 에 바탕색이 없다');
  return bg[1].trim();
}

// 색 글자가 다른지만 보면 #fff 와 #ffffff, 명암비 1.0x 처럼 눈에 안 보이는 차이도 통과한다 — 밝기 대비로 잰다.
function hexToRgb(hex) {
  const m = hex.trim().match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  assert.ok(m, `#hex 색이 아니다: ${hex}`);
  const h = m[1].length === 3 ? [...m[1]].map((c) => c + c).join('') : m[1];
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
}
function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map((c) => {
    const x = c / 255;
    return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
// 디자이너 회색 줄(--bg-active #e6e8ea)은 흰 카드 위 1.23 · 회색 화면 바탕 위 1.11.
// #f9fafb(흰 카드 위 1.045)는 깜박임까지 겹쳐 «안 보인다»는 QA 를 받았다(PW-3471) — 밝은 화면은 1.08 아래면 멈춘다.
// 어두운 화면은 디자이너 값 그대로가 --bg-secondary(#343537) 위 1.043 이라(12-07 전엔 1.0) 하한을 1.04 로 둔다.
const MIN_CONTRAST = { 'tokens.css': 1.08, 'tokens-dark.css': 1.04 };
// 회색 줄이 놓이는 바탕: 흰 카드 둘(일반 --bg-secondary · 어드민 카드 .admin-card = --bg-quaternary) · 회색 화면 바탕
const BACKGROUNDS = ['--bg-secondary', '--bg-quaternary', '--bg-primary'];

test('명암비 셈이 맞다 — 같은 색 1 · 흰색과 검정 21 · 짧은 #fff 도 같은 색', () => {
  assert.equal(contrast('#ffffff', '#fff'), 1);
  assert.equal(Math.round(contrast('#000000', '#ffffff')), 21);
});

for (const [theme, tokenFile] of [['밝은 화면', 'tokens.css'], ['어두운 화면', 'tokens-dark.css']]) {
  for (const bgVar of BACKGROUNDS) {
    test(`${theme}: 회색 줄 바탕이 ${bgVar} 위에서 보인다(명암비 ${MIN_CONTRAST[tokenFile]} 이상)`, () => {
      const v = vars(read('index.css'), read(tokenFile));
      const bar = resolveVar(skeletonBackground(), v);
      const bg = resolveVar(`var(${bgVar})`, v);
      const c = contrast(bar, bg);
      assert.ok(c >= MIN_CONTRAST[tokenFile], `회색 줄 ${bar} 가 바탕 ${bgVar}(${bg}) 위에서 명암비 ${c.toFixed(3)} 라 안 보인다`);
    });
  }
}
