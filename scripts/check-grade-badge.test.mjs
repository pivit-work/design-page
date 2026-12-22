import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findMissingLevel } from './check-grade-badge.mjs';

test('level 없이 쓴 줄을 잡는다', () => {
  assert.deepEqual(findMissingLevel('a\n<GradeBadge grade={e.grade} />'), [2]);
});
test('level 을 넘기면 통과 — 여러 줄 · 값 안의 > 도', () => {
  assert.deepEqual(findMissingLevel('<GradeBadge\n grade={a > b ? x : y}\n level={e.gradeLevel}\n/>'), []);
});
test('뒤에 오는 다른 부품의 level 을 제 것으로 보지 않는다', () => {
  assert.deepEqual(findMissingLevel('<GradeBadge grade={x} /><Other level={1} />'), [1]);
});
test('주석 속 예시는 세지 않는다', () => {
  assert.deepEqual(findMissingLevel('/* <GradeBadge grade="S" /> */'), []);
});
