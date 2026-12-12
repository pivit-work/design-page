/**
 * PW-1594 — 하향 평가 차수(N차)의 순수 판정. 정책 screen-eval-cycle-hr.policy.md §5.13 ·
 * 결정 spec-eval-cycle.md §4.1.1-I(D-1~D-8).
 *
 * 위자드(EvalCycleWizard)의 1·2·3·4·6단계가 같은 규칙을 본다 — 단계 id 를 펼치는 법, 묶음 이동,
 * 등급 체계 일치, 배정 칸 경고. 컴포넌트 안에 두면 단계마다 규칙이 한 벌씩 생겨 한쪽이 뒤처진다.
 *
 * 🔴 단계 id 는 기획서의 `manager` 가 아니라 코드의 `leader` 다. k차 = `leader`(1차) · `leader_2` · … ·
 *    `leader_N`. `reviewSequence` 의 order·enabled·schedule·templateMap·reminders 가 모두 이 id 를 키로 쓴다.
 */

import { fill } from './evalTemplateItemModel.js';

export const LEADER_BASE_ID = 'leader';
const LEADER_ROUND_RE = /^leader_(\d+)$/;

/** k차 단계 id. 1차는 종전 그대로 `leader`. */
export function leaderPhaseId(k) {
  return k <= 1 ? LEADER_BASE_ID : `${LEADER_BASE_ID}_${k}`;
}

/** 단계 id 의 하향 차수. 하향 단계가 아니면 0. */
export function leaderRoundOf(id) {
  if (id === LEADER_BASE_ID) return 1;
  const m = LEADER_ROUND_RE.exec(String(id ?? ''));
  return m ? Number(m[1]) : 0;
}

export const isLeaderPhaseId = (id) => leaderRoundOf(id) > 0;

/** `leader_3` → `leader`. 담당·리마인더 당사자·평가 유형 같은 «종류» 표는 이 값으로 읽는다. */
export function phaseBaseId(id) {
  return isLeaderPhaseId(id) ? LEADER_BASE_ID : id;
}

/** 단계 id → 이름 라벨 키(마법사 PHASES 와 같다). 하향 차수 단계는 `phaseBaseId` 로 `leader` 키를 읽는다. */
export const PHASE_NAME_KEYS = {
  self: 'phaseSelf',
  peer_confirm: 'phasePeerConfirm',
  peer: 'phasePeer',
  upward: 'phaseUpward',
  leader: 'phaseLeader',
  calibration: 'phaseCalibration',
  report_review: 'phaseReportReview',
  share: 'phaseShare',
};

/**
 * [pivit-work PW-3794] 사이클 단계 이름. 하향 차수가 2 이상인 사이클(`ids` 에 `leader_2`… 가 있다)이면
 * `하향 리뷰 · k차`(1차 포함 · 정책 §5.13.3 · 마법사 3단계 `phaseName` 과 같은 글자), 1차만 쓰면 `하향 리뷰` 그대로.
 * 이 표 밖의 id 는 그대로 돌려준다 — 그 전에는 `leader_2` 가 여기로 떨어져 화면에 코드가 찍혔다.
 */
export function cyclePhaseName(id, ids, L) {
  // `manager`·`manager_N` 은 하향의 옛 id — 일부 사이클 순서에 남아 있다(pivit-work PW-3000 · 서버·감사 문구도 하향으로 읽는다).
  const asLeader = (x) => String(x ?? '').replace(/^manager(?=$|_\d+$)/, LEADER_BASE_ID);
  const key = asLeader(id);
  const base = L?.[PHASE_NAME_KEYS[phaseBaseId(key)]];
  if (base == null) return id;
  const round = leaderRoundOf(key);
  const multi = round > 1 || (ids ?? []).some((x) => leaderRoundOf(asLeader(x)) > 1);
  return round > 0 && multi
    ? fill(L.leaderRoundPhaseName ?? '{{name}} · {{round}}차', { name: base, round })
    : base;
}

/** 1~n차 단계 id. */
export function leaderPhaseIds(n) {
  const rounds = Math.max(1, Math.trunc(Number(n) || 1));
  return Array.from({ length: rounds }, (_, i) => leaderPhaseId(i + 1));
}

/** 차수 값을 1 이상 정수로 눕힌다(저장값이 비거나 깨졌을 때). */
export function clampLeaderRounds(n) {
  const v = Math.trunc(Number(n));
  return Number.isFinite(v) && v >= 1 ? v : 1;
}

/**
 * 단계 목록의 `leader` 하나를 n개로 펼친다. n=1 이면 그대로 둔다(이름에 차수를 붙이지 않는다 —
 * 1차만 쓰는 사이클의 화면이 바뀌지 않게). 펼친 단계에는 `round` 가 붙는다.
 */
export function expandLeaderPhases(phases, n) {
  const rounds = clampLeaderRounds(n);
  if (rounds <= 1) return phases;
  return phases.flatMap((p) =>
    p.id === LEADER_BASE_ID
      ? Array.from({ length: rounds }, (_, i) => ({
          ...p,
          id: leaderPhaseId(i + 1),
          round: i + 1,
          leaderGroup: true,
        }))
      : [p],
  );
}

/**
 * 순서 배열에서 하향 차수 단계를 «연속 · 오름차순» 한 묶음으로 맞춘다(§5.13.3 · 서버도 오픈 때 본다).
 * 묶음은 순서 안에서 처음 나온 차수 단계 자리에 선다. n 보다 큰 차수는 버리고, 순서에 없는 차수는
 * 묶음 끝에 붙인다. 하향 단계가 하나도 없으면 손대지 않는다.
 */
export function normalizeLeaderOrder(order, n) {
  const rounds = clampLeaderRounds(n);
  const list = (order ?? []).filter((id) => {
    const k = leaderRoundOf(id);
    return k === 0 || k <= rounds;
  });
  const at = list.findIndex(isLeaderPhaseId);
  if (at < 0) return list;
  const rest = list.filter((id) => !isLeaderPhaseId(id));
  const before = list.slice(0, at).filter((id) => !isLeaderPhaseId(id)).length;
  return [...rest.slice(0, before), ...leaderPhaseIds(rounds), ...rest.slice(before)];
}

/**
 * [pivit-work PW-2583 · 정책 §5.2.1 «순서 제약» ①] 끌기 묶음 — 하향 차수 단계는 하향 하나로, 동료 리뷰어 확정은
 * 동료 리뷰와 한 묶음이다(확정 → 동료 리뷰 순서 그대로 함께 옮겨 간다). 그 밖의 단계는 저마다 한 묶음.
 */
export function phaseGroupId(id) {
  if (id === 'peer_confirm') return 'peer';
  return phaseBaseId(id);
}

/** [PW-2583 · §5.2.1 «순서 제약» ②] 캘리브레이션이 마지막 하향 리뷰 앞에 있나 — 하향이 없으면 걸리지 않는다. */
export function calibrationBeforeLeader(order) {
  const cal = order.indexOf('calibration');
  if (cal < 0) return false;
  const lastLeader = order.reduce((at, id, i) => (isLeaderPhaseId(id) ? i : at), -1);
  return lastLeader > cal;
}

/**
 * [PW-2583 · §5.2.1 엣지] 제약 전에 저장된 순서(옛 초안·프리셋)가 제약을 어겼으면 어긴 단계만 제약 자리로 옮겨
 * 읽는다 — 동료 리뷰어 확정 = 동료 리뷰 바로 앞, 캘리브레이션 = 마지막 하향 리뷰 바로 뒤. 나머지는 그대로다.
 */
export function normalizePhaseConstraints(order) {
  let out = [...order];
  if (out.includes('peer_confirm') && out.includes('peer')) {
    out = out.filter((id) => id !== 'peer_confirm');
    out.splice(out.indexOf('peer'), 0, 'peer_confirm');
  }
  if (calibrationBeforeLeader(out)) {
    out = out.filter((id) => id !== 'calibration');
    const lastLeader = out.reduce((at, id, i) => (isLeaderPhaseId(id) ? i : at), -1);
    out.splice(lastLeader + 1, 0, 'calibration');
  }
  return out;
}

/**
 * 끌어 놓기. 하향 차수 단계는 한 묶음으로 움직인다 — 어느 차수를 끌어도 묶음 전체가 옮겨 가고,
 * 묶음 안 순서는 바꾸지 않는다(순차 작성 · D-3). 묶음이 아닌 단계를 묶음에 놓으면 묶음 앞(위로)이나
 * 뒤(아래로)로 간다 — 묶음 사이에 끼지 않는다. 옮길 수 없으면 `null`.
 */
export function moveGroupedPhase(order, dragId, targetId) {
  const grp = (id) => phaseGroupId(id);
  if (!dragId || !targetId || grp(dragId) === grp(targetId)) return null;
  const from = order.findIndex((id) => grp(id) === grp(dragId));
  const toOrig = order.findIndex((id) => grp(id) === grp(targetId));
  if (from < 0 || toOrig < 0) return null;
  const moving = order.filter((id) => grp(id) === grp(dragId));
  const rest = order.filter((id) => grp(id) !== grp(dragId));
  const to =
    from < toOrig
      ? rest.map(grp).lastIndexOf(grp(targetId)) + 1
      : rest.findIndex((id) => grp(id) === grp(targetId));
  return [...rest.slice(0, to), ...moving, ...rest.slice(to)];
}

/**
 * 키가 단계 id 인 객체(templateMap·schedule·reminders·enabled)에서 n차를 넘는 차수 키를 지운다.
 * 바뀐 것이 없으면 같은 객체를 돌려준다(상태를 괜히 새로 만들지 않게).
 */
export function dropRoundsAbove(obj, n) {
  if (!obj || typeof obj !== 'object') return obj;
  const keys = Object.keys(obj).filter((k) => leaderRoundOf(k) > n);
  if (keys.length === 0) return obj;
  const next = { ...obj };
  keys.forEach((k) => delete next[k]);
  return next;
}

/** 하향 단계 키를 전부 지운다(1단계에서 하향을 끌 때 · L13). */
export function dropAllLeaderKeys(obj) {
  return dropRoundsAbove(obj, 0);
}

/* ── 등급 체계 일치 (§5.13.2 · D-5) ──────────────────────────────────────────── */

/** 등급 체계 지문 — 등급 키(이름)와 순서. 비율·설명은 보지 않는다. */
export function gradeSignature(grades) {
  return (grades ?? []).map((g) => String(g?.label ?? '').trim()).join('\u0001');
}

/**
 * 차수별 등급 체계가 서로 같은가. `entries` = `[{ round, grades }]` — 확정된 차수만 넘긴다.
 * 둘 이상이 있고 지문이 하나가 아니면 `mismatch`. `rounds` 는 안내 문구(`1차: 4단계 · 2차: 5단계`)용.
 */
export function leaderGradeMismatch(entries) {
  const list = (entries ?? []).filter((e) => Array.isArray(e?.grades));
  const sigs = new Set(list.map((e) => gradeSignature(e.grades)));
  return {
    mismatch: list.length > 1 && sigs.size > 1,
    rounds: list
      .slice()
      .sort((a, b) => a.round - b.round)
      .map((e) => ({ round: e.round, count: e.grades.length })),
  };
}

/* ── 하향 평가자 배정 칸 (§5.13.4) ─────────────────────────────────────────── */

/**
 * 칸 = `{ evaluateeId, round, evaluatorId, recommendedEvaluatorId, origin, skipped, warnings? }`.
 *   origin  'recommended' | 'adjusted' — HR 이 손댄 칸(사람 지정·건너뛰기)은 adjusted
 *   skipped HR 이 명시적으로 건너뛴 칸. 평가자 없음(빈 칸)은 skipped 가 아니다
 */
export const cellKey = (evaluateeId, round) => `${evaluateeId}:${round}`;

/**
 * 차단 경고 — 확정을 막는다. `leaving` = 그 차수 마감 전에 퇴사한다(PW-2029).
 * `overload`(평가자 부담 · PW-2065)는 중복처럼 알리기만 한다.
 */
export const BLOCKING_WARNINGS = ['self', 'resigned', 'leaving'];
export const WARNING_KINDS = ['no_evaluator', 'self', 'duplicate', 'resigned', 'leaving', 'overload'];

/** PW-2065 — 평가자 부담 경고 기본 기준(spec §4.1.1-M R-6 · 기획 판단 15). 0 = 끔. */
export const LEADER_LOAD_LIMIT_DEFAULT = 15;

/**
 * 칸마다 경고를 다시 계산한다(HR 이 칸을 바꾼 직후 — 서버가 준 경고는 그 전 값이다).
 * 규칙은 서버와 같다: 평가자 없음(빈 칸·건너뜀 아님) · 본인 · 퇴사자 · 중복(같은 대상자의
 * 앞 차수에 이미 있는 사람 — 뒤 차수 칸에 붙인다).
 *
 * PW-2029 — 재직 중이지만 그 차수 마감 전에 떠나는 평가자는 `leaving`(퇴사자면 `resigned` 만).
 *
 * @param {Array} cells
 * @param {(id: string) => boolean} isResigned
 * @param {(id: string, round: number) => boolean} [isLeaving]
 * @returns {Map<string, string[]>} cellKey → 경고 목록
 */
export function computeLeaderWarnings(cells, isResigned = () => false, isLeaving = () => false) {
  const out = new Map();
  const byEvaluatee = new Map();
  (cells ?? []).forEach((c) => {
    const list = byEvaluatee.get(c.evaluateeId) ?? [];
    list.push(c);
    byEvaluatee.set(c.evaluateeId, list);
  });
  byEvaluatee.forEach((list) => {
    const seen = new Set();
    list
      .slice()
      .sort((a, b) => a.round - b.round)
      .forEach((c) => {
        const w = [];
        const ev = c.skipped ? null : c.evaluatorId ?? null;
        if (!ev && !c.skipped) w.push('no_evaluator');
        if (ev && ev === c.evaluateeId) w.push('self');
        if (ev && isResigned(ev)) w.push('resigned');
        else if (ev && isLeaving(ev, c.round)) w.push('leaving');
        if (ev) {
          if (seen.has(ev)) w.push('duplicate');
          seen.add(ev);
        }
        out.set(cellKey(c.evaluateeId, c.round), w);
      });
  });
  return out;
}

/** 경고 종류별 건수와 합계 · 차단 건수. */
export function summarizeLeaderWarnings(warningsByCell, visibleKeys = null) {
  const counts = { no_evaluator: 0, self: 0, duplicate: 0, resigned: 0, leaving: 0, overload: 0 };
  warningsByCell.forEach((list, key) => {
    if (visibleKeys && !visibleKeys.has(key)) return;
    list.forEach((k) => {
      if (k in counts) counts[k] += 1;
    });
  });
  const total =
    counts.no_evaluator +
    counts.self +
    counts.duplicate +
    counts.resigned +
    counts.leaving +
    counts.overload;
  return { ...counts, total, blocking: counts.self + counts.resigned + counts.leaving };
}

/** 빈 칸(추천도 사람도 없음). 추천을 아직 못 받았거나 체인이 짧을 때. */
export function emptyLeaderCell(evaluateeId, round) {
  return {
    evaluateeId,
    round,
    evaluatorId: null,
    recommendedEvaluatorId: null,
    origin: 'recommended',
    skipped: false,
  };
}

/**
 * 칸 목록을 «대상 명단 × 1~n차» 로 맞춘다. 명단 순서·차수 오름차순으로 정렬하고, 명단에 없는
 * 사람·n 을 넘는 차수의 칸은 버리고, 없는 칸은 빈 칸으로 채운다(§5.13.4 명단 변경 · 차수 변경).
 */
export function alignLeaderCells(cells, evaluateeIds, n) {
  const rounds = clampLeaderRounds(n);
  const byKey = new Map((cells ?? []).map((c) => [cellKey(c.evaluateeId, c.round), c]));
  const out = [];
  (evaluateeIds ?? []).forEach((id) => {
    for (let k = 1; k <= rounds; k += 1) {
      out.push(byKey.get(cellKey(id, k)) ?? emptyLeaderCell(id, k));
    }
  });
  return out;
}

/**
 * 서버 추천을 지금 칸에 얹는다. HR 이 손댄 칸(adjusted — 사람 지정·건너뛰기)은 덮지 않는다.
 * `changed` = 손대지 않은 칸 중 평가자가 바뀐 칸 수(§5.13.4 「조직 변경으로 추천이 바뀐 칸 {x}개」).
 * 처음 받는 추천(이전 칸이 없던 자리)은 바뀐 것으로 세지 않는다.
 */
export function mergeRecommendedCells(prevCells, serverCells) {
  const prev = new Map((prevCells ?? []).map((c) => [cellKey(c.evaluateeId, c.round), c]));
  let changed = 0;
  const cells = (serverCells ?? []).map((s) => {
    const key = cellKey(s.evaluateeId, s.round);
    const old = prev.get(key);
    if (old && old.origin === 'adjusted') {
      return {
        ...old,
        recommendedEvaluatorId: s.recommendedEvaluatorId ?? null,
        ruleCell: s.ruleCell ?? null,
        computed: true,
      };
    }
    const next = {
      evaluateeId: s.evaluateeId,
      round: s.round,
      evaluatorId: s.skipped ? null : s.evaluatorId ?? null,
      recommendedEvaluatorId: s.recommendedEvaluatorId ?? null,
      origin: s.origin === 'adjusted' || s.origin === 'rule' ? s.origin : 'recommended',
      skipped: !!s.skipped,
      // PW-2065 — 규칙이 정한 칸의 규칙 번호 · 규칙이 본인을 지정해 추천을 쓴 칸.
      ruleIndex: s.origin === 'rule' ? s.ruleIndex ?? null : null,
      ruleSelf: !!s.ruleSelf,
      warnings: Array.isArray(s.warnings) ? s.warnings : undefined,
      // 추천을 한 번이라도 받은 칸 — 다음 추천에서 «바뀌었다»를 셀 수 있는 칸이다.
      computed: true,
    };
    if (old?.computed && (old.evaluatorId ?? null) !== next.evaluatorId) {
      changed += 1;
    }
    return next;
  });
  return { cells, changed };
}

/**
 * 칸에 사람을 지정한다 → 조정됨. 추천받은 바로 그 사람을 고르면 추천으로 돌아간다 — 「조정됨」은
 * 추천과 다르다는 표시라, 같은 사람인데 조정됨으로 남으면 HR 이 무엇을 바꿨는지 읽을 수 없다.
 */
export function assignLeaderCell(cell, evaluatorId) {
  /* 규칙·추천이 정한 바로 그 사람을 다시 고르면 손대지 않은 칸 그대로다(그 칸에 규칙이 걸려 있으면
     추천과 같은 사람이어도 «조정됨»이다 — 규칙이 그 사람을 정하지 않았기 때문이다). */
  if (cell.origin !== 'adjusted' && !cell.skipped && evaluatorId === cell.evaluatorId) return cell;
  const ruled = cell.ruleCell ?? (cell.origin === 'rule' ? cell : null);
  if (cell.ruleCell && !cell.ruleCell.skipped && evaluatorId === cell.ruleCell.evaluatorId) {
    return revertLeaderCell(cell);
  }
  const origin =
    !ruled && cell.recommendedEvaluatorId && evaluatorId === cell.recommendedEvaluatorId
      ? 'recommended'
      : 'adjusted';
  return { ...cell, ...ruleCellOf(cell), evaluatorId, skipped: false, origin, ruleIndex: null, ruleSelf: false, warnings: undefined };
}

/** 이 차수 건너뛰기 → 조정됨 · 건너뜀. */
export function skipLeaderCell(cell) {
  return {
    ...cell,
    ...ruleCellOf(cell),
    evaluatorId: null,
    skipped: true,
    origin: 'adjusted',
    ruleIndex: null,
    ruleSelf: false,
    warnings: undefined,
  };
}

/**
 * PW-2065 — 고치기 전에 규칙이 정한 칸이었으면 그 결과를 `ruleCell` 로 기억한다. «규칙으로 되돌리기»가
 * 다음 추천을 기다리지 않고 바로 돌아가게 한다(서버도 고친 칸마다 같은 값을 준다).
 */
function ruleCellOf(cell) {
  if (cell.origin === 'rule') {
    return {
      ruleCell: { evaluatorId: cell.evaluatorId ?? null, skipped: !!cell.skipped, ruleIndex: cell.ruleIndex ?? 0 },
    };
  }
  return cell.origin === 'adjusted' ? {} : { ruleCell: null };
}

/**
 * 되돌리기 — 그 칸에 규칙이 맞으면 규칙 결과로(`규칙으로 되돌리기`), 아니면 추천으로. 추천이 없으면 평가자 없음.
 */
export function revertLeaderCell(cell) {
  const r = cell.ruleCell;
  if (r) {
    return {
      ...cell,
      evaluatorId: r.skipped ? null : r.evaluatorId ?? null,
      skipped: !!r.skipped,
      origin: 'rule',
      ruleIndex: r.ruleIndex ?? 0,
      ruleCell: null,
      warnings: undefined,
    };
  }
  return {
    ...cell,
    evaluatorId: cell.recommendedEvaluatorId ?? null,
    skipped: false,
    origin: 'recommended',
    ruleIndex: null,
    ruleCell: null,
    warnings: undefined,
  };
}

/* ── PW-2065 배정 규칙 · 부담 · 조직별 확정 (HR §5.13.11) ───────────────────── */

/** 빈 규칙 초안. */
export function emptyLeaderRule(round = 1) {
  return { units: [], levels: [], positions: [], round, action: 'skip', evaluatorId: null };
}

/** 저장된 규칙 목록을 고르게 눕힌다(초안·불러오기에서 온 값이 깨져 있어도 화면이 죽지 않게). */
export function normalizeLeaderRules(rules) {
  return (Array.isArray(rules) ? rules : [])
    .filter((r) => r && typeof r === 'object')
    .map((r) => ({
      units: Array.isArray(r.units) ? r.units.map(String) : [],
      levels: Array.isArray(r.levels) ? r.levels.map(String) : [],
      positions: Array.isArray(r.positions) ? r.positions.map(String) : [],
      round: clampLeaderRounds(r.round),
      action: r.action === 'assign' ? 'assign' : 'skip',
      evaluatorId: r.action === 'assign' && r.evaluatorId ? String(r.evaluatorId) : null,
    }));
}

/** 부담 기준 — 0 이상 정수. 비었거나 깨졌으면 기본 15. */
/** [pivit-work PW-2569] 부하 상한 칸 값이 받을 수 있는 값인가 — 0 이상 정수(0 = 끔). 빈 칸·음수·소수는 아니다. */
export const leaderLoadLimitOk = (v) => typeof v === 'number' && Number.isInteger(v) && v >= 0;

export function normalizeLoadLimit(v) {
  const n = Math.trunc(Number(v));
  return v === null || v === undefined || v === '' || !Number.isFinite(n) || n < 0
    ? LEADER_LOAD_LIMIT_DEFAULT
    : n;
}

/** 평가자별 맡은 칸 수(모든 차수 합 · 건너뜀·평가자 없음 제외). */
export function leaderLoadByEvaluator(cells) {
  const out = new Map();
  (cells ?? []).forEach((c) => {
    if (c.skipped || !c.evaluatorId) return;
    out.set(c.evaluatorId, (out.get(c.evaluatorId) ?? 0) + 1);
  });
  return out;
}

/** 기준을 넘는 평가자 id. 기준 0 = 끔. */
export function overloadedEvaluators(loadBy, limit) {
  if (!(limit > 0)) return new Set();
  return new Set([...loadBy].filter(([, n]) => n > limit).map(([id]) => id));
}

/** 경고 표에 «부담»을 더한다 — 그 사람이 배정된 칸마다. 원본 표는 바꾸지 않는다. */
export function withOverloadWarnings(warningsByCell, cells, overloaded) {
  if (!overloaded || overloaded.size === 0) return warningsByCell;
  const out = new Map(warningsByCell);
  (cells ?? []).forEach((c) => {
    if (c.skipped || !c.evaluatorId || !overloaded.has(c.evaluatorId)) return;
    const key = cellKey(c.evaluateeId, c.round);
    const list = out.get(key) ?? [];
    if (!list.includes('overload')) out.set(key, [...list, 'overload']);
  });
  return out;
}

/**
 * 조직 하나의 확정 지문 — 그 조직 대상자 × 차수 칸의 평가자/건너뜀과 차수. 확정 때 이 값을 함께 남기고,
 * 지금 지문과 다르면 그 조직은 «다시 확정 필요»다. 칸·규칙·명단·차수 어느 손잡이로 바뀌든 바뀐 칸이
 * 속한 조직만 풀린다(HR §5.13.11 ④ 「확정 해제」 — 차수 변경은 모든 조직의 지문을 바꾼다).
 */
export function leaderGroupSig(cells, evaluateeIds, rounds) {
  const ids = new Set(evaluateeIds ?? []);
  const parts = (cells ?? [])
    .filter((c) => ids.has(c.evaluateeId))
    .map((c) => {
      const empty = !c.skipped && !c.evaluatorId;
      return `${c.evaluateeId}:${c.round}=${c.skipped || empty ? '-' : c.evaluatorId}`;
    })
    .sort();
  return `${clampLeaderRounds(rounds)}|${parts.join(',')}`;
}

/**
 * 확정에 실을 칸. 평가자 없음 칸은 건너뜀으로 저장한다(D-6 · §5.13.4 「확정」).
 * 화면용 `warnings` 는 싣지 않는다.
 */
export function cellsForConfirm(cells) {
  return (cells ?? []).map((c) => {
    const empty = !c.skipped && !c.evaluatorId;
    return {
      evaluateeId: c.evaluateeId,
      round: c.round,
      evaluatorId: c.skipped || empty ? null : c.evaluatorId,
      recommendedEvaluatorId: c.recommendedEvaluatorId ?? null,
      origin: c.origin === 'adjusted' ? 'adjusted' : 'recommended',
      skipped: !!c.skipped || empty,
    };
  });
}

/** 6단계 요약 — 배정 칸 수 · 건너뜀(평가자 없음 포함) 칸 수. */
export function leaderAssignmentCounts(cells) {
  let assigned = 0;
  let skipped = 0;
  (cells ?? []).forEach((c) => {
    if (!c.skipped && c.evaluatorId) assigned += 1;
    else skipped += 1;
  });
  return { assigned, skipped };
}

/**
 * L2 — 최고 차수 열에 추천 평가자가 있는 대상자가 하나도 없다(1단계에서 차수를 너무 높게 골랐다).
 * 대상이 없거나 n=1 이면 판정하지 않는다. HR 이 그 열의 칸을 모두 건너뛰거나 직접 지정했으면
 * 안내가 권하는 일을 이미 한 것이라 띄우지 않는다(PW-1964).
 */
export function topRoundHasNoRecommendation(cells, n) {
  const rounds = clampLeaderRounds(n);
  if (rounds <= 1) return false;
  const top = (cells ?? []).filter((c) => c.round === rounds);
  return (
    top.length > 0 &&
    top.every((c) => !c.recommendedEvaluatorId) &&
    top.some((c) => !c.skipped && !c.evaluatorId)
  );
}

/** 대표 행 — 모든 차수 칸에 추천이 없다(체인이 비었다 · L1). */
export function rowHasNoChain(rowCells) {
  return rowCells.length > 0 && rowCells.every((c) => !c.recommendedEvaluatorId);
}

/**
 * 규칙 한 줄 글 — `{조건} → {동작}`. 빈 축은 빼고, 다 비면 «모든 대상자». 없어진 조직은 «없는 조직».
 * 위자드(툴팁)와 오픈 뒤 진행 현황(읽기 전용 목록)이 같은 문장을 쓴다.
 * @param {Record<string,string>} L 문구
 * @param {(id: string) => string|null} unitNameOf
 * @param {(id: string|null) => string|null} personNameOf
 */
export function leaderRuleText(L, r, unitNameOf, personNameOf) {
  const conds = [
    r.units.length > 0
      ? `${L.leaderRuleAxisUnit} ${r.units.map((u) => unitNameOf(u) ?? L.leaderRuleUnitMissing).join('·')}`
      : null,
    r.levels.length > 0 ? `${L.leaderRuleAxisLevel} ${r.levels.join('·')}` : null,
    r.positions.length > 0 ? `${L.leaderRuleAxisPosition} ${r.positions.join('·')}` : null,
  ].filter(Boolean);
  const action =
    r.action === 'skip'
      ? fill(L.leaderRuleActSkip, { round: r.round })
      : fill(L.leaderRuleActAssign, {
          round: r.round,
          name: personNameOf(r.evaluatorId ?? null) ?? L.leaderAsgNone,
        });
  return `${conds.join(` ${L.leaderRuleAnd} `) || L.leaderRuleAll}: ${action}`;
}

/* ── pivit-work PW-2784 — 겸직한 대상자의 «겸직 조직장» 칸 ──────────────────────────────────────────
   서버 칸 중 `round === 0` 이 그 칸이다(겸직 단위마다). 차수가 아니라 차수 칸들과 따로 선 칸이라 위자드는 차수 칸
   (`cells`)과 따로 든다 — 경고·부담·묶음 지문·일괄 조정은 차수 칸만 본다. 평가자는 서버가 겸직 쪽 조직장으로
   다시 정하고, HR 은 빼거나 다시 넣기만 한다(뺀 칸 = `origin: 'adjusted'` · `skipped`). */
export const CONCURRENT_ROUND = 0;

/** 서버 칸에서 «겸직 조직장» 칸만 — 위자드가 들 모양으로. */
export function concurrentCellsOf(serverCells) {
  return (serverCells ?? [])
    .filter((c) => c && c.round === CONCURRENT_ROUND && c.concurrentUnitId)
    .map((c) => ({
      evaluateeId: c.evaluateeId,
      round: CONCURRENT_ROUND,
      concurrentUnitId: c.concurrentUnitId,
      concurrentUnitName: c.concurrentUnitName ?? null,
      evaluatorId: c.skipped ? null : c.evaluatorId ?? null,
      recommendedEvaluatorId: c.recommendedEvaluatorId ?? null,
      origin: c.origin === 'adjusted' ? 'adjusted' : 'recommended',
      skipped: !!c.skipped,
    }));
}

/** 추천·확정 요청에 실을 «겸직 조직장» 칸 — 서버는 «뺐나»만 읽는다. */
export function concurrentCellsForRequest(cells) {
  return (cells ?? []).map((c) => ({
    evaluateeId: c.evaluateeId,
    round: CONCURRENT_ROUND,
    concurrentUnitId: c.concurrentUnitId,
    evaluatorId: c.skipped ? null : c.evaluatorId ?? null,
    origin: c.skipped ? 'adjusted' : 'recommended',
    skipped: !!c.skipped,
  }));
}

/** 칸 하나를 뺀다(`remove`)·다시 넣는다. 다시 넣으면 추천(겸직 쪽 조직장)으로 돌아간다. */
export function toggleConcurrentCell(cells, evaluateeId, unitId, remove) {
  return (cells ?? []).map((c) =>
    c.evaluateeId === evaluateeId && c.concurrentUnitId === unitId
      ? remove
        ? { ...c, evaluatorId: null, skipped: true, origin: 'adjusted' }
        : { ...c, evaluatorId: c.recommendedEvaluatorId ?? null, skipped: false, origin: 'recommended' }
      : c,
  );
}
