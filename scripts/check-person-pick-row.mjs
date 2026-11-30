#!/usr/bin/env node
/**
 * 사람 고르는 목록의 사람 한 줄(`PersonPickRow`, PW-3375)이 디자이너 1on1 «매니저 지정» 후보 줄을 그대로 쓰는지 본다.
 *
 * 왜: 이 부품은 새 모양이 아니라 디자이너가 그린 `.ons-candidate*`(one_on_one.css, stesslee 247aa088)를 꺼낸
 * 것이라 개발이 만들어도 됐다. 부품이 원본 클래스를 버리고 제 클래스로 값을 옮겨 적기 시작하면 «지어낸 모양»이
 * 되고, 원본 클래스 이름이 바뀌면 부품이 소리 없이 브라우저 기본 모양으로 떨어진다.
 * 여럿 고르기 네모(`.dp-person-row-check`)는 공용 체크박스 네모(form-field.css `.dp-check-input`)와 값이 같아야 한다.
 *
 * 실행: npm run check:person-pick-row (lefthook pre-push · publish CI)
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join, resolve } from 'node:path';
import { declarations } from './check-shared-text.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

/** 부품이 그대로 써야 하는 디자이너 클래스 — 모두 one_on_one.css 에 정의돼 있어야 한다. */
export const DESIGNER_CLASSES = [
  'ons-candidates',
  'ons-candidate',
  'ons-radio',
  'ons-candidate-avatar',
  'ons-candidate-info',
  'ons-candidate-name',
  'ons-candidate-role',
];

const CHECK_PROPS = ['width', 'height', 'border', 'border-radius', 'background', 'box-sizing'];

export function check({ readFile = read } = {}) {
  const problems = [];
  const jsx = readFile('src/components/shared/PersonPickRow.jsx');
  const designerCss = readFile('src/one_on_one.css');
  for (const cls of DESIGNER_CLASSES) {
    if (!new RegExp(`['"\`\\s]${cls}(?=['"\`\\s$])`).test(jsx)) {
      problems.push(`PersonPickRow.jsx 가 디자이너 클래스 .${cls} 를 쓰지 않습니다`);
    }
    if (!declarations(designerCss, `.${cls}`)) {
      problems.push(`디자이너 클래스 .${cls} 를 one_on_one.css 에서 찾지 못했습니다 — 부품이 기본 모양으로 떨어집니다`);
    }
  }
  const own = readFile('src/person-pick-row.css');
  // 원본 줄·글씨 값을 부품 쪽에 옮겨 적지 않는다 — 줄(.dp-person-row) 규칙은 상태 표시(손 모양·고리·흐림)만 둔다.
  // 여백·바탕·테두리·글씨는 원본 .ons-candidate 가 정한다
  const ROW_STATE_PROPS = new Set(['cursor', 'outline', 'outline-offset', 'opacity']);
  const ownCode = own.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of ownCode.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const sel = m[1].trim();
    if (!/\.dp-person-row(?![-\w])/.test(sel)) continue;
    for (const part of m[2].split(';')) {
      const prop = part.split(':')[0].trim();
      if (prop && !ROW_STATE_PROPS.has(prop)) {
        problems.push(`person-pick-row.css 가 줄(${sel})에 ${prop} 를 따로 적었습니다 — 줄 모양은 원본 .ons-candidate 를 쓰세요`);
      }
    }
  }
  const mine = declarations(own, '.dp-person-row-check');
  const base = declarations(readFile('src/form-field.css'), ':where(.dp-check-input)');
  if (!mine) problems.push('.dp-person-row-check 블록이 person-pick-row.css 에 없습니다');
  else if (!base) problems.push(':where(.dp-check-input) 를 form-field.css 에서 찾지 못했습니다');
  else {
    for (const p of CHECK_PROPS) {
      if (mine[p] !== base[p]) {
        problems.push(`.dp-person-row-check 의 ${p} 가 공용 체크박스 네모와 다릅니다: ${mine[p]} ≠ ${base[p]}`);
      }
    }
  }
  const barrel = readFile('src/components/index.js');
  if (!/PersonPickRow, PersonPickRows \} from '\.\/shared\/PersonPickRow\.jsx'/.test(barrel)) {
    problems.push('배럴(src/components/index.js)이 PersonPickRow · PersonPickRows 를 export 하지 않습니다');
  }
  if (!/@import '\.\/person-pick-row\.css';/.test(readFile('src/App.css'))) {
    problems.push('src/App.css 가 person-pick-row.css 를 끌어오지 않습니다 — 여럿 고르기 네모가 안 보입니다');
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const problems = check();
  if (problems.length > 0) {
    console.error(`\n[check:person-pick-row] 실패\n\n${problems.map((p) => `  - ${p}`).join('\n')}\n`);
    process.exit(1);
  }
  console.log('[check:person-pick-row] 통과 — 사람 줄이 디자이너 후보 줄 클래스를 그대로 쓴다');
}
