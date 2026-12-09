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

for (const [theme, tokenFile] of [['밝은 화면', 'tokens.css'], ['어두운 화면', 'tokens-dark.css']]) {
  test(`${theme}: 회색 줄 바탕이 흰 카드(--bg-secondary)·화면 바탕(--bg-primary)과 다르다`, () => {
    const v = vars(read('index.css'), read(tokenFile));
    const bar = resolveVar(skeletonBackground(), v);
    const card = resolveVar('var(--bg-secondary)', v);
    const page = resolveVar('var(--bg-primary)', v);
    assert.notEqual(bar, card, `회색 줄 ${bar} 가 카드 바탕 ${card} 와 같아 안 보인다`);
    assert.notEqual(bar, page, `회색 줄 ${bar} 가 화면 바탕 ${page} 와 같아 안 보인다`);
  });
}
