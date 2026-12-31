import { highestFirst } from '../shared/hierarchyPickOrder.js';

export function fmt(str, vars) {
  return String(str).replace(/\{(\w+)\}/g, (m, k) => (vars[k] != null ? String(vars[k]) : m));
}

// §6.3 R4 대상자 선별 필터 — 클라이언트 rows 필터.
export const EMPTY_CALIB_FILTER = {
  includeConds: {},
  includeOp: 'AND',
  excludeConds: {},
  excludeIds: [], // R4b 개인(멤버) 제외
  // §4.2 6·7번 — 입사일·최종 승급일 범위. { hireDate: { from, to }, promotedAt: { from, to } }, 값은 'YYYY-MM-DD' 또는 ''.
  ranges: {},
};
/** §4.2 범위 필터가 붙는 날짜 열. 둘 다 표의 「입사일/승급일」 한 칸(joined)이 보여 준다. */
export const CALIB_RANGE_FIELDS = ['hireDate', 'promotedAt'];
export function activeRangeKeys(ranges) {
  return CALIB_RANGE_FIELDS.filter((k) => ranges?.[k]?.from || ranges?.[k]?.to);
}
/** 날짜가 없는 사람(승급 이력 없음 등)은 범위를 건 순간 걸리지 않는다 — 「범위 안」이라고 말할 근거가 없다. */
function rangeHit(row, key, range) {
  const v = row[key];
  if (!v) return false;
  const d = String(v).slice(0, 10);
  if (range.from && d < range.from) return false;
  if (range.to && d > range.to) return false;
  return true;
}
// 행에서 필터 필드값 추출.
// pivit-work PW-3753(spec-calibration §6.3 PW-3753 표) — 등급으로 거르는 축은 둘이다.
// «현재 등급»(키 grade)은 1차 매니저 등급(하향 차수가 둘 이상이면 하향 등급 — 서버가 currentGrade 에 싣는다)이라
// 위원회가 조정해도 결과가 바뀌지 않는다. 키를 그대로 두어 저장된 프리셋도 고치지 않고 1차 등급으로 거른다.
// «위원회 조정 등급»(키 calibrated)은 조정한 사람(adjusted — 조정 등급이 있고 1차와 다름)만 걸린다.
// 두 축의 값은 그 사이클 등급 체계 전부다 — 아무도 조정하지 않았어도 칩이 선다.
// grade: { label: 열 머리글과 같은 이름, values: 등급 체계 라벨(위가 먼저) }
function calibFieldDefs(rows, L, grade = {}) {
  const gradeValues = grade.values ?? [];
  return [
    { key: 'team', label: L.cwColTeam, get: (r) => r.team },
    {
      key: 'grade',
      label: grade.label ?? L.cwColCurrent,
      get: (r) => r.currentGradeLabel ?? null,
      values: gradeValues,
    },
    {
      key: 'calibrated',
      label: L.cwFilterCalibrated,
      get: (r) => (r.adjusted ? r.calibratedGradeLabel ?? null : null),
      values: gradeValues,
    },
    {
      key: 'promo',
      label: L.cwColPromo,
      get: (r) =>
        r.promotionStatus === 'recommended' ? L.cwPromoRecommended : L.noneLabel,
    },
    { key: 'job', label: L.cwColJob, get: (r) => r.job || L.noneLabel },
    // §6.3 — 고용형태와 재직상태는 별개 축이다. 고용형태는 회사가 정한 라벨 그대로,
    // 재직상태는 코드값이라 라벨로 바꾼다(라벨이 없는 코드는 칩을 만들지 않는다 — 코드값을 화면에 내지 않는다).
    { key: 'empType', label: L.cwFilterEmploymentType, get: (r) => r.employmentType || null },
    {
      key: 'empStatus',
      label: L.cwFilterEmploymentStatus,
      get: (r) => (r.employmentStatus ? L.cwEmploymentStatusLabels?.[r.employmentStatus] ?? null : null),
    },
    // PW-1847 §6.2·§6.3 — 직급(Intern~C-Level)·직위(사원~부장)·직책·스쿼드·이전 등급. 값이 하나도 없는
    // 축(스쿼드를 안 쓰는 회사 등)은 칸을 세우지 않는다(optional). 스쿼드는 한 사람이 여럿일 수 있다.
    { key: 'jobLevel', label: L.cwFilterJobLevel, get: (r) => r.jobLevel || null, optional: true },
    { key: 'jobRank', label: L.cwFilterJobRank, get: (r) => r.jobRank || null, optional: true },
    { key: 'position', label: L.cwFilterJobPosition, get: (r) => r.level || null, optional: true },
    // PW-1851 §6.3 «역할» — 조직도에서 조직장이면 리더, 아니면 개인기여자(직책과 별개 축). 값을 안 싣는 앱
    // (isOrgUnitHead 없음)이면 칸을 세우지 않는다.
    {
      key: 'role',
      label: L.cwFilterRole,
      get: (r) =>
        typeof r.isOrgUnitHead === 'boolean'
          ? r.isOrgUnitHead ? L.cwRoleLeader : L.cwRoleIndividual
          : null,
      optional: true,
    },
    { key: 'squad', label: L.cwFilterSquad, get: (r) => r.squads ?? [], optional: true },
    { key: 'prevGrade', label: L.cwFilterPrevGrade, get: (r) => r.previousGradeLabel || null, optional: true },
    // PW-1374 §7.1 — 회사의 조직 층(예: 부문·본부·팀)마다 한 칸. 이름은 회사가 정한 층 이름 그대로다.
    // 사람의 조직 경로에 위 층이 들어 있으므로, 위 층을 고르면 그 아래 사람이 모두 걸린다.
    ...(L.cwFilterOrgLevels ? orgLevelFields(rows) : []),
  ];
}
export function calibFilterFields(rows, L, positionOrder, grade) {
  return calibFieldDefs(rows, L, grade)
    .map((f) => {
      const values = [...new Set([...(f.values ?? []), ...rows.flatMap((r) => f.get(r)).filter(Boolean)])];
      return { ...f, values: hierarchyValueOrder(f.key, values, rows, positionOrder) };
    })
    .filter((f) => f.label && (!f.optional || f.values.length > 0));
}
/**
 * 직급 · 직책 칩은 높은 자리부터(pivit-work PW-3560 · field-options §4-4 ⑨). 직급은 행이 실은 회사 직급 순번
 * (`jobLevelOrder`, 클수록 높음)으로, 직책은 앱이 준 직책 순번 목록(`positionOrder`, 오름차순)으로 가른다.
 * 순번을 모르는 값은 뒤에 처음 나온 순서대로. 다른 축은 그대로.
 */
export function hierarchyValueOrder(key, values, rows, positionOrder) {
  if (key === 'position') return positionOrder?.length ? highestFirst(values, positionOrder) : values;
  if (key !== 'jobLevel') return values;
  const rank = new Map();
  for (const r of rows) {
    if (r.jobLevel && typeof r.jobLevelOrder === 'number' && !rank.has(r.jobLevel)) rank.set(r.jobLevel, r.jobLevelOrder);
  }
  const known = values.filter((v) => rank.has(v)).sort((a, b) => rank.get(b) - rank.get(a));
  return [...known, ...values.filter((v) => !rank.has(v))];
}
/** 행의 조직 경로(위 층 → 아래 층)에 나온 층을 처음 나온 깊이 순으로 한 칸씩. */
function orgLevelFields(rows) {
  const levels = new Map();
  for (const r of rows) {
    (r.orgPath ?? []).forEach((p, depth) => {
      if (p.levelId && p.levelName && !levels.has(p.levelId)) {
        levels.set(p.levelId, { name: p.levelName, depth });
      }
    });
  }
  return [...levels]
    .sort((a, b) => a[1].depth - b[1].depth)
    .map(([levelId, { name }]) => ({
      key: `org:${levelId}`,
      label: name,
      get: (r) => (r.orgPath ?? []).find((p) => p.levelId === levelId)?.unitName ?? null,
      optional: true,
    }));
}
/** 고른 값에 이 행이 걸리나 — 값이 여럿인 축(스쿼드)은 하나라도 걸리면 걸린다. */
function fieldHit(f, row, picked) {
  const v = f.get(row);
  return Array.isArray(v) ? v.some((x) => picked.includes(x)) : picked.includes(v);
}
function condsMatch(row, conds, fields, op, ranges) {
  const active = fields.filter((f) => conds[f.key]?.length);
  const rangeKeys = activeRangeKeys(ranges);
  if (active.length === 0 && rangeKeys.length === 0) return true;
  const hits = [
    ...active.map((f) => fieldHit(f, row, conds[f.key])),
    ...rangeKeys.map((k) => rangeHit(row, k, ranges[k])),
  ];
  return op === 'OR' ? hits.some(Boolean) : hits.every(Boolean);
}
function condsAny(row, conds, fields) {
  return fields.some(
    (f) => conds[f.key]?.length && fieldHit(f, row, conds[f.key]),
  );
}
export function rowPassesCalibFilter(row, fs, fields) {
  if (!fs) return true;
  if (fs.excludeIds?.includes(row.memberId)) return false;
  if (condsAny(row, fs.excludeConds, fields)) return false;
  return condsMatch(row, fs.includeConds, fields, fs.includeOp, fs.ranges);
}
/** 제외(개인·제외 조건)에 걸려 빠진 사람인가 — 미리보기의 「제외 K」를 센다. */
export function rowExcludedByCalibFilter(row, fs, fields) {
  return !!fs.excludeIds?.includes(row.memberId) || condsAny(row, fs.excludeConds, fields);
}
/** 저장된 프리셋 조건 → 필터 상태. 옛 프리셋에는 ranges 가 없다. */
// PW-3479 — 예전 프리셋은 «승진 추천 아님»·«직무 없음»을 «—» 로 저장했다. 지금 칩 값(«없음» 라벨)으로 읽는다.
const legacyDashConds = (conds, noneLabel) =>
  Object.fromEntries(
    Object.entries(conds || {}).map(([k, vs]) => [
      k,
      (k === 'promo' || k === 'job') && Array.isArray(vs) ? vs.map((v) => (v === '—' ? noneLabel : v)) : vs,
    ]),
  );
export function presetToCalibFilter(p, noneLabel) {
  return {
    includeConds: legacyDashConds(p.filterConditions?.includeConds ?? {}, noneLabel),
    includeOp: p.filterConditions?.includeOp ?? 'AND',
    excludeConds: legacyDashConds(p.filterConditions?.excludeConds ?? {}, noneLabel),
    excludeIds: p.filterConditions?.excludeIds ?? [],
    ranges: p.filterConditions?.ranges ?? {},
  };
}
export function isCalibFilterActive(fs) {
  return (
    Object.keys(fs.includeConds || {}).length > 0 ||
    Object.keys(fs.excludeConds || {}).length > 0 ||
    (fs.excludeIds || []).length > 0 ||
    activeRangeKeys(fs.ranges).length > 0
  );
}

/** 프리셋이 부서 말고 사람 정보(등급 · 직급 · 입사일 …)로도 거르나 — 그 값을 못 받은 사람에게는 알약을 세우지 않는다. */
export function presetNeedsPersonValues(preset) {
  const { includeConds, excludeConds, ranges } = presetToCalibFilter(preset);
  const keys = [includeConds, excludeConds].flatMap((c) => Object.keys(c).filter((k) => c[k]?.length));
  return keys.some((k) => k !== 'team') || activeRangeKeys(ranges).length > 0;
}

/**
 * 승진 요청 줄에 캘리브레이션 프리셋을 건다. 요청에 나온 값에 없는 조건도 버리지 않는다 — 버리면
 * 아무도 맞지 않는 프리셋이 전원을 보여 준다.
 */
export function requestsPassingPreset(requests, preset, L) {
  const filter = presetToCalibFilter(preset, L.noneLabel);
  const people = requests.map((r) => ({ team: r.dept, ...r.filterValues, memberId: r.memberId }));
  const defs = calibFieldDefs(people, L);
  const known = new Set(defs.map((f) => f.key));
  const missing = [...new Set([filter.includeConds, filter.excludeConds].flatMap((c) => Object.keys(c)))]
    .filter((key) => !known.has(key))
    .map((key) => ({ key, get: () => null }));
  const fields = [...defs, ...missing];
  return requests.filter((_, i) => rowPassesCalibFilter(people[i], filter, fields));
}

/** 표에서 고를 수 있는 값이 목록으로 정해진 칸(상태 · 부서)의 필터 칸 하나. */
export function valueField(key, label, rows, get, order) {
  const values = order ?? [...new Set(rows.map(get).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ko'));
  return { key, label, get, values };
}

/** 프리셋에는 부서 조건만 담는다 — 요청 상태는 캘리브레이션 표에 없는 칸이다. 담을 것이 없으면 null. */
export function teamConditionsOf(filter) {
  const only = (conds) => (conds?.team?.length ? { team: conds.team } : {});
  const includeConds = only(filter.includeConds);
  const excludeConds = only(filter.excludeConds);
  if (!includeConds.team && !excludeConds.team) return null;
  return { ...EMPTY_CALIB_FILTER, includeConds, includeOp: filter.includeOp, excludeConds };
}

/** summary policy §9.F.2 부서별 분석 표 — 머리글 정렬 값. 값이 없는 칸은 늘 맨 뒤. */
export function sortDeptStats(rows, sort) {
  if (!sort.key) return rows;
  const val = (d) => {
    if (sort.key === 'dept') return d.dept;
    if (sort.key === 'total') return d.total;
    if (sort.key === 'comp') return d.competencyAvg;
    if (sort.key === 'work') return d.workAchievementAvg;
    if (sort.key === 'achieve') return d.avgAchieve;
    return d.gradeCounts.find((g) => `grade:${g.gradeKey}` === sort.key)?.count ?? null;
  };
  const dir = sort.dir === 'desc' ? -1 : 1;
  return [...rows].sort((a, b) => {
    const va = val(a);
    const vb = val(b);
    if (va == null || vb == null) return va == null ? (vb == null ? 0 : 1) : -1;
    if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
    return String(va).localeCompare(String(vb), 'ko') * dir;
  });
}
