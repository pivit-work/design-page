import { test } from 'node:test';
import assert from 'node:assert/strict';
import { pickVersionsToDelete } from './prune-old-versions.mjs';

const NOW = new Date('2026-12-09T00:00:00Z');
const daysAgo = (d) => new Date(NOW.getTime() - d * 86400000).toISOString();
const v = (name, d) => ({ id: name, name, created_at: daysAgo(d) });

test('60일 넘은 판만 지우고 60일 안쪽은 남긴다', () => {
  const versions = [v('new', 1), v('edge', 59), v('old', 61), v('older', 200)];
  const names = pickVersionsToDelete(versions, NOW, 60, 0).map((x) => x.name);
  assert.deepEqual(names.sort(), ['old', 'older']);
});

test('오래 판이 안 나와도 최근 판 몇 개는 날짜와 상관없이 남긴다', () => {
  const versions = [v('a', 100), v('b', 120), v('c', 150)];
  const names = pickVersionsToDelete(versions, NOW, 60, 2).map((x) => x.name);
  assert.deepEqual(names, ['c']);
});

test('응답 순서가 섞여 있어도 가장 새 판을 남긴다', () => {
  const versions = [v('c', 150), v('a', 100), v('b', 120)];
  const names = pickVersionsToDelete(versions, NOW, 60, 1).map((x) => x.name);
  assert.deepEqual(names.sort(), ['b', 'c']);
});
