import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { check } from './check-person-pick-row.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const real = (rel) => readFileSync(join(root, rel), 'utf8');
const withPatch = (file, fn) => (rel) => (rel === file ? fn(real(rel)) : real(rel));

test('지금 저장소는 통과한다', () => {
  assert.deepEqual(check({ readFile: real }), []);
});

test('부품이 디자이너 클래스를 버리면 잡는다', () => {
  const p = check({
    readFile: withPatch('src/components/shared/PersonPickRow.jsx', (s) => s.replaceAll("'ons-candidate'", "'my-row'")),
  });
  assert.ok(p.some((x) => x.includes('.ons-candidate 를 쓰지 않습니다')), p.join('\n'));
});

test('디자이너 클래스 이름이 바뀌면 잡는다', () => {
  const p = check({ readFile: withPatch('src/one_on_one.css', (s) => s.replaceAll('.ons-candidate-name', '.ons-cand-name')) });
  assert.ok(p.some((x) => x.includes('.ons-candidate-name 를 one_on_one.css')), p.join('\n'));
});

test('여럿 고르기 네모 값이 공용 체크박스와 갈라지면 잡는다', () => {
  const p = check({ readFile: withPatch('src/person-pick-row.css', (s) => s.replace('border-radius: 4px;', 'border-radius: 2px;')) });
  assert.ok(p.some((x) => x.includes('border-radius')), p.join('\n'));
});

test('줄 모양을 부품 쪽에 옮겨 적으면 잡는다', () => {
  const p = check({ readFile: withPatch('src/person-pick-row.css', (s) => `${s}\n.dp-person-row { padding: 8px; }\n`) });
  assert.ok(p.some((x) => x.includes('padding 를 따로')), p.join('\n'));
});

test('태그를 붙인 줄 선택자로 옮겨 적어도 잡는다', () => {
  const p = check({ readFile: withPatch('src/person-pick-row.css', (s) => `${s}\ndiv.dp-person-row { background: var(--bg-primary); }\n`) });
  assert.ok(p.some((x) => x.includes('background 를 따로')), p.join('\n'));
});
