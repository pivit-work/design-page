import assert from 'node:assert/strict'
import test from 'node:test'
import { glyphHits } from './check-copy-glyphs.mjs'

const lines = (code) => glyphHits(code).map((h) => h.line)

test('글 · JSX 글 · 속성 · 템플릿에 든 부호를 잡는다', () => {
  assert.deepEqual(lines("const L = { a: '끌 수 없음 — 채널만' }"), [1])
  assert.deepEqual(lines('const A = () => <span>—</span>'), [1])
  assert.deepEqual(lines('const A = () => <i title="「이름」" />'), [1])
  assert.deepEqual(lines('const f = (n) => `«${n}»`'), [1, 1])
  assert.deepEqual(lines("const r = '1–10명'"), [1])
})

test('주석 · 정규식 · console 은 잡지 않는다', () => {
  assert.deepEqual(lines("// 값 — 뜻\n/* «이름» */\nconst a = s.split(/ — /)\nconsole.warn('없음 — 무시')"), [])
  assert.deepEqual(lines('const A = () => <div>{/* 값 — 뜻 */}</div>'), [])
})

test('고쳐 쓴 문구는 통과한다', () => {
  assert.deepEqual(lines("const L = ['끌 수 없음: 채널만', '‘이름’', '1~10명', '']"), [])
})
