#!/usr/bin/env node
/**
 * 게시 전에 코드 검사(eslint)를 저장소 전체에 돌리고, 검사가 실제로 무는지도 확인한다 (PW-906).
 *
 * 왜 필요한가: 2026-09-22 리포트 검수 화면이 「StatusBadge」로 들여온 배지를 두 자리에서
 * 「DpStatusBadge」로 써서, 그리는 순간 오류가 나 화면이 비는 판(0.1.630)이 게시됐다.
 * 두 카드(PW-711·PW-840)가 같은 파일을 따로 고친 판이 합쳐지며 생긴 것이라 각자의 커밋 전
 * 검사는 둘 다 통과했고, 게시 CI 는 코드 검사를 아예 돌리지 않았다. 게다가 그때 설정에는
 * JSX 안의 이름을 보는 규칙(react/jsx-no-undef)이 없었다.
 *
 * 하는 일:
 *   1. 저장소 전체 검사 — 오류가 하나라도 있으면 실패 (경고는 통과)
 *   2. 표본 검사 — eslint-rules/fixtures/jsx-no-undef.pw906.jsx (9/22 에 깨졌던 모양) 를
 *      넣어 react/jsx-no-undef 가 DpStatusBadge 를 잡는지 본다. 규칙이 빠지거나 꺼지면 실패
 *   3. 표본 검사 — eslint-rules/fixtures/no-native-select.pw1954.jsx 의 <select> 를 잡는지 본다 (PW-1954)
 *   4. 표본 검사 — eslint-rules/fixtures/no-raw-enter-key.pw2157.jsx 의 맨 Enter 비교를 잡는지 본다 (PW-2157)
 *   5. 표본 검사 — eslint-rules/fixtures/label-has-control.pw3897.jsx 의 칸과 안 이어진 이름표를 잡는지 본다 (PW-3897)
 *   6. 표본 검사 — eslint-rules/fixtures/form-field-one-control.pw3897.jsx 의 칸 둘 든 FormField 를 잡는지 본다 (PW-3897)
 *   7. 표본 검사 — eslint-rules/fixtures/no-old-service-name.pw3953.jsx 의 옛 서비스 이름 셋만 잡는지 본다 (PW-3953)
 *
 * 실행: npm run check:lint  (lefthook pre-push · publish CI 에서 자동 실행)
 */
import { ESLint } from 'eslint';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const FIXTURE = 'eslint-rules/fixtures/jsx-no-undef.pw906.jsx';

let failed = false;

const eslint = new ESLint({ cwd: root });
const results = await eslint.lintFiles(['.']);
const errorCount = results.reduce((n, r) => n + r.errorCount, 0);
if (errorCount > 0) {
  const formatter = await eslint.loadFormatter('stylish');
  console.error(formatter.format(results.filter((r) => r.errorCount > 0)));
  console.error(`✗ 코드 검사 오류 ${errorCount}건 — 고친 뒤 게시한다.`);
  failed = true;
} else {
  console.log(`✓ 코드 검사: 파일 ${results.length}개, 오류 0건`);
}

// 표본은 평소 검사에서 빠져 있으므로(eslint.config.js ignores) 무시 설정을 끄고 읽는다.
const probe = new ESLint({ cwd: root, ignore: false });
const [fixture] = await probe.lintFiles([FIXTURE]);
const hits = fixture.messages.filter((m) => m.ruleId === 'react/jsx-no-undef');
const others = fixture.messages.filter((m) => m.ruleId !== 'react/jsx-no-undef');
if (hits.length === 1 && hits[0].severity === 2 && /DpStatusBadge/.test(hits[0].message) && others.length === 0) {
  console.log('✓ 표본 검사: 들여오지 않은 <DpStatusBadge /> 를 오류로 잡는다');
} else {
  console.error(`✗ 표본 검사: ${FIXTURE} 에서 react/jsx-no-undef 오류 1건(DpStatusBadge)을 기대했는데 받은 것:`);
  for (const m of fixture.messages) console.error(`  ${m.line}:${m.column} ${m.ruleId ?? '(parse)'} ${m.message}`);
  console.error('  → eslint.config.js 에서 react/jsx-no-undef 가 빠졌거나 error 가 아니다.');
  failed = true;
}

// 표본 2 — 브라우저 기본 드롭다운 금지(PW-1954). 규칙이 빠지거나 src 밖으로 좁혀지면 실패.
// 표본은 src 밖이라 src 검사 설정을 그대로 읽게 src 경로인 척 lintText 로 넣는다.
const SELECT_FIXTURE = 'eslint-rules/fixtures/no-native-select.pw1954.jsx';
const [selectProbe] = await eslint.lintText(readFileSync(resolve(root, SELECT_FIXTURE), 'utf8'), {
  filePath: resolve(root, 'src/components/__probe__/NoNativeSelect.jsx'),
});
const selectHits = selectProbe.messages.filter((m) => m.ruleId === 'no-restricted-syntax' && m.severity === 2);
if (selectHits.length === 1 && /select/.test(selectHits[0].message)) {
  console.log('✓ 표본 검사: 브라우저 기본 <select> 를 오류로 잡는다');
} else {
  console.error(`✗ 표본 검사: ${SELECT_FIXTURE} 에서 no-restricted-syntax 오류 1건(<select>)을 기대했는데 받은 것:`);
  for (const m of selectProbe.messages) console.error(`  ${m.line}:${m.column} ${m.ruleId ?? '(parse)'} ${m.message}`);
  console.error('  → eslint.config.js 에서 <select> 금지 규칙이 빠졌거나 error 가 아니다.');
  failed = true;
}

// 표본 3 — 맨 Enter 비교 금지(PW-2157). 한글 조합을 확정하는 Enter 를 받지 않게 isEnterKey 로만 묻는다.
const ENTER_FIXTURE = 'eslint-rules/fixtures/no-raw-enter-key.pw2157.jsx';
const [enterProbe] = await eslint.lintText(readFileSync(resolve(root, ENTER_FIXTURE), 'utf8'), {
  filePath: resolve(root, 'src/components/__probe__/NoRawEnterKey.jsx'),
});
const enterHits = enterProbe.messages.filter((m) => m.ruleId === 'pivit-key/no-raw-enter-key' && m.severity === 2);
if (enterHits.length === 1) {
  console.log('✓ 표본 검사: 맨 Enter 비교(e.key === \'Enter\')를 오류로 잡는다');
} else {
  console.error(`✗ 표본 검사: ${ENTER_FIXTURE} 에서 pivit-key/no-raw-enter-key 오류 1건을 기대했는데 받은 것:`);
  for (const m of enterProbe.messages) console.error(`  ${m.line}:${m.column} ${m.ruleId ?? '(parse)'} ${m.message}`);
  console.error('  → eslint.config.js 에서 no-raw-enter-key 가 빠졌거나 error 가 아니다.');
  failed = true;
}

// 표본 4 — 이름표(<label>)는 htmlFor 로 칸을 가리키거나 칸을 감싼다 (pivit-work PW-3897).
const LABEL_FIXTURE = 'eslint-rules/fixtures/label-has-control.pw3897.jsx';
const [labelProbe] = await eslint.lintText(readFileSync(resolve(root, LABEL_FIXTURE), 'utf8'), {
  filePath: resolve(root, 'src/components/__probe__/LabelHasControl.jsx'),
});
const labelHits = labelProbe.messages.filter((m) => m.ruleId === 'pivit-a11y/label-has-control' && m.severity === 2);
if (labelHits.length === 1) {
  console.log('✓ 표본 검사: 칸과 안 이어진 이름표(<label>)를 오류로 잡는다');
} else {
  console.error(`✗ 표본 검사: ${LABEL_FIXTURE} 에서 pivit-a11y/label-has-control 오류 1건을 기대했는데 받은 것:`);
  for (const m of labelProbe.messages) console.error(`  ${m.line}:${m.column} ${m.ruleId ?? '(parse)'} ${m.message}`);
  console.error('  → eslint.config.js 에서 label-has-control 이 빠졌거나 error 가 아니다.');
  failed = true;
}

// 표본 5 — 공용 FormField 의 이름표는 칸 하나에만 (pivit-work PW-3897).
const FF_FIXTURE = 'eslint-rules/fixtures/form-field-one-control.pw3897.jsx';
const [ffProbe] = await eslint.lintText(readFileSync(resolve(root, FF_FIXTURE), 'utf8'), {
  filePath: resolve(root, 'src/components/__probe__/FormFieldOneControl.jsx'),
});
const ffHits = ffProbe.messages.filter((m) => m.ruleId === 'pivit-a11y/form-field-one-control' && m.severity === 2);
if (ffHits.length === 1) {
  console.log('✓ 표본 검사: 칸 둘을 넣은 FormField(같은 id 두 번)를 오류로 잡는다');
} else {
  console.error(`✗ 표본 검사: ${FF_FIXTURE} 에서 pivit-a11y/form-field-one-control 오류 1건을 기대했는데 받은 것:`);
  for (const m of ffProbe.messages) console.error(`  ${m.line}:${m.column} ${m.ruleId ?? '(parse)'} ${m.message}`);
  console.error('  → eslint.config.js 에서 form-field-one-control 이 빠졌거나 error 가 아니다.');
  failed = true;
}

// 표본 6 — 부품 기본 글자의 옛 서비스 이름 금지(PW-3953). 회사 이름·주소·파일 이름까지 잡으면 실패.
const NAME_FIXTURE = 'eslint-rules/fixtures/no-old-service-name.pw3953.jsx';
const [nameProbe] = await eslint.lintText(readFileSync(resolve(root, NAME_FIXTURE), 'utf8'), {
  filePath: resolve(root, 'src/components/__probe__/NoOldServiceName.jsx'),
});
const nameHits = nameProbe.messages.filter((m) => m.ruleId === 'pivit-name/no-old-service-name' && m.severity === 2);
if (nameHits.length === 3) {
  console.log('✓ 표본 검사: 옛 서비스 이름 셋을 오류로 잡고 회사 이름은 통과시킨다');
} else {
  console.error(`✗ 표본 검사: ${NAME_FIXTURE} 에서 pivit-name/no-old-service-name 오류 3건을 기대했는데 받은 것:`);
  for (const m of nameProbe.messages) console.error(`  ${m.line}:${m.column} ${m.ruleId ?? '(parse)'} ${m.message}`);
  console.error('  → eslint.config.js 에서 규칙이 빠졌거나, COMPANY 예외가 너무 넓거나 좁다.');
  failed = true;
}

process.exit(failed ? 1 : 0);
