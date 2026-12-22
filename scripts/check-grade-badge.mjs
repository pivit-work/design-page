#!/usr/bin/env node
/**
 * 등급 딱지(`GradeBadge`)를 쓰는 곳이 등급표에서의 자리(`level`)를 넘기는지 본다.
 *
 * 왜: 등급 이름은 회사가 정한다. 이름으로 색을 고르면 표에 없는 이름(「탁월」·「미흡」)이 소리 없이 회색이 되어
 * 가장 좋은 등급과 가장 나쁜 등급이 같아 보인다(2026-12-22 구성원 상세 «성과» 평가 이력).
 *
 * 실행: npm run check:grade-badge (lefthook pre-push)
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, relative, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/** 여는 태그 하나를 끝까지 읽는다 — 값 `{…}` 안의 `>` 에서 끊기지 않게 중괄호를 센다. */
function openingTag(src, from) {
  let depth = 0;
  for (let i = from; i < src.length; i++) {
    if (src[i] === '{') depth++;
    else if (src[i] === '}') depth--;
    else if (src[i] === '>' && depth === 0) return src.slice(from, i + 1);
  }
  return src.slice(from);
}

export function findMissingLevel(src) {
  const code = src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, ' '));
  const lines = [];
  for (const m of code.matchAll(/<GradeBadge\b/g)) {
    if (!/\slevel=/.test(openingTag(code, m.index))) lines.push(code.slice(0, m.index).split('\n').length);
  }
  return lines;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const files = readdirSync(join(root, 'src'), { recursive: true })
    .filter((f) => /\.jsx$/.test(f))
    .map((f) => join(root, 'src', f));
  const bad = files.flatMap((f) => findMissingLevel(readFileSync(f, 'utf8')).map((n) => `${relative(root, f)}:${n}`));
  if (bad.length) {
    console.error('✖ 등급 딱지에 등급표에서의 자리(level)를 넘기지 않았습니다 — 회사가 정한 이름은 모두 회색이 됩니다');
    bad.forEach((b) => console.error(`  ${b}`));
    console.error('  서버가 준 gradeLevel 을 level={…} 로 넘기세요. 서버에 없으면 pivit-work eval-cycles/rules/grade-level.ts 로 계산합니다.');
    process.exit(1);
  }
  console.log('✓ 등급 딱지가 모두 등급표에서의 자리를 받습니다');
}
