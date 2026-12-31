#!/usr/bin/env node
// 배포되는 부품이 화면 글에 — · – · «» · 「」 를 쓰지 못하게 막는다. 새 부품도 저절로 들어온다.
//
// 왜: 이 부호가 든 문구는 «AI 가 쓴 것 같다»고 하여 쓰지 않기로 했다(David 2026-11-30, PW-3476).
// 앱(pivit-work)은 자기 문구만 검사해서, 번역을 안 넘긴 자리에 나오는 부품의 기본 문구에는 남아 있었다.
//
// 문장 속 대시 → 마침표 · 콜론 / «» 「」 → ‘’ / 숫자 범위 – → ~ / 빈 값 «—» → 빈 칸.
// 주석과 정규식은 보지 않는다. 화면에 나오지 않는 글은 KEPT 에 이유와 함께 적는다.
import { readFileSync, readdirSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import * as espree from 'espree'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const GLYPH = /[—–«»「」]/

// { file, text: 그 글(한 글자면 글 전체가 그 글자일 때만), why }
export const KEPT = [
  { file: 'src/components/broadcast/waveTransition.js', text: 'uniform float', why: '그림을 그리는 셰이더 코드 안의 주석' },
  { file: 'src/components/shared/koreanParticle.js', text: '»', why: '받은 글 끝의 닫는 부호를 떼고 조사를 고르는 표' },
  { file: 'src/components/shared/koreanParticle.js', text: '」', why: '받은 글 끝의 닫는 부호를 떼고 조사를 고르는 표' },
  { file: 'src/components/eval/EvalCycleSummaryCanvas.jsx', text: '—', why: '예전에 저장된 프리셋 조건 «—» 를 «없음» 으로 읽는 비교' },
  { file: 'src/components/shared/displayDay.js', text: '–', why: '영어 화면의 기간 부호 «Dec 15 – Dec 19» (기획 다국어 §4-1 · pivit-work PW-3928). 다른 부품은 rangeMark · spanText 를 쓴다' },
]

/** 글 · JSX 글 · 템플릿 조각 가운데 부호가 든 것. 주석과 정규식은 AST 에 글로 안 잡힌다. */
export function glyphHits(code) {
  const ast = espree.parse(code, { ecmaVersion: 'latest', sourceType: 'module', ecmaFeatures: { jsx: true }, loc: true, range: true })
  const hits = []
  const visit = (node) => {
    if (!node || typeof node !== 'object') return
    if (Array.isArray(node)) return node.forEach(visit)
    if (typeof node.type !== 'string') return
    if (node.type === 'CallExpression' && node.callee.type === 'MemberExpression' && node.callee.object.name === 'console') return
    const text =
      node.type === 'Literal' && typeof node.value === 'string' ? node.value
        : node.type === 'JSXText' ? node.value
          : node.type === 'TemplateElement' ? node.value.cooked
            : null
    if (text !== null && GLYPH.test(text)) {
      const before = text.slice(0, text.search(GLYPH)).split('\n').length - 1
      hits.push({ line: node.loc.start.line + before, text: text.trim().replace(/\s+/g, ' ') })
    }
    for (const [key, value] of Object.entries(node)) if (key !== 'loc' && key !== 'range') visit(value)
  }
  visit(ast.body)
  return hits
}

function* files(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name)
    if (e.isDirectory()) yield* files(p)
    // 데모 전용 자료 — 디자인 저장소의 데모 화면만 읽는다
    else if (/demo-data\.js$/.test(e.name)) continue
    else if (/\.jsx?$/.test(e.name) && !/\.test\.jsx?$/.test(e.name)) yield p
  }
}

export function scanAll() {
  // package.json exports 로 나가는 코드 — src/components 전체와 src/menu.js
  const list = [...files(join(ROOT, 'src/components')), join(ROOT, 'src/menu.js')]
  return { count: list.length, hits: list.flatMap((p) => glyphHits(readFileSync(p, 'utf8')).map((h) => ({ file: relative(ROOT, p), ...h }))) }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { count, hits } = scanAll()
  const same = (k, h) => k.file === h.file && (k.text.length === 1 ? h.text === k.text : h.text.includes(k.text))
  const kept = (h) => KEPT.some((k) => same(k, h))
  const bad = hits.filter((h) => !kept(h))
  const stale = KEPT.filter((k) => !hits.some((h) => same(k, h)))
  for (const h of bad) console.error(`✗ ${h.file}:${h.line}  ${h.text}`)
  for (const k of stale) console.error(`✗ 예외가 낡았다 — 지운다: ${k.file} «${k.text}»`)
  if (count < 500) console.error(`✗ 파일을 ${count}개만 읽었다 — 검사가 비었다`)
  if (bad.length || stale.length || count < 500) {
    console.error(`\n화면 글에 — · – · «» · 「」 를 쓰지 않는다 (${bad.length}곳). 마침표 · 콜론 · ‘’ · ~ 로 쓰고 빈 값은 비운다.`)
    process.exit(1)
  }
  console.log(`✓ 화면 글 부호 — 파일 ${count}개, 위반 0 (예외 ${KEPT.length})`)
}
