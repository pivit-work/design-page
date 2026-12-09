// 60일 지난 옛 판을 GitHub Packages 에서 지운다. publish 워크플로가 새 판을 낸 뒤 부른다.
//
// 왜: 판이 하루 6~8개씩 쌓여 조직 무료 저장 한도(0.5GB)를 넘겼다(2026-12-09, 1,189판을 손으로 지움).
// 왜 «최근 N판»이 아니라 60일인가: pivit-work 운영 콘솔(ops-frontend)은 판을 가끔만 올린다
// (10/28 → 12/5 38일 그대로). 판 수로 자르면 운영 콘솔 lockfile 이 가리키는 판이 지워져
// 그쪽 배포의 설치 단계가 깨진다. 날짜로 자르고, 최근 판은 날짜와 상관없이 남긴다.
//
// 사용: GH_TOKEN=… node scripts/prune-old-versions.mjs [--dry-run]

import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

export const KEEP_DAYS = 60;
export const KEEP_LATEST = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

/** 지울 판만 고른다. versions 는 GitHub API 응답({id, name, created_at}) 그대로. */
export function pickVersionsToDelete(versions, now = new Date(), keepDays = KEEP_DAYS, keepLatest = KEEP_LATEST) {
  const cutoff = now.getTime() - keepDays * DAY_MS;
  const newestFirst = [...versions].sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
  return newestFirst.slice(keepLatest).filter((v) => Date.parse(v.created_at) < cutoff);
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8' });
}

function main() {
  const dryRun = process.argv.includes('--dry-run');
  const base = 'orgs/pivit-work/packages/npm/design-page/versions';
  const pages = JSON.parse(gh(['api', '--paginate', '--slurp', `${base}?per_page=100`]));
  const versions = pages.flat();
  const doomed = pickVersionsToDelete(versions);
  console.log(`판 ${versions.length}개 중 ${doomed.length}개 삭제${dryRun ? ' (시험 — 지우지 않음)' : ''}`);
  for (const v of doomed) {
    console.log(`  ${v.name} ${v.created_at}`);
    if (!dryRun) gh(['api', '-X', 'DELETE', `${base}/${v.id}`]);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
