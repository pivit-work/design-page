/**
 * 하향 리뷰 근거 칸 맨 위 — 수치 띠(OKR 달성률 · 헬스체크 평균 · 스니핏 작성일) + 핵심결과 막대
 * (2026-12-09 시안 design-agent `downward-review.html` `.stat-strip` · `.meter`).
 *
 * `EvalCycleLeaderCanvas` 의 `layout="form-first"` 근거 칸이 쓴다. 기본 근거 칸은 종전 `EvalLeaderEvidenceSignals`.
 * 값은 `EvalLeaderEvidenceSignals` 와 같은 `signals` 를 그대로 받는다. 블록이 null 이면 그 칸은 «—».
 *
 * Props
 *   signals   { okr: { averagePct, keyResults: [{ id, title, progressPct }] }, healthTrend: { average },
 *               snippetActivity: { writtenDays, periodDays, ratePct } }
 *   labels    아래 DEFAULT_LABELS 덮기
 */
const DEFAULT_LABELS = {
  okr: 'OKR 달성률',
  okrSub: '전체 OKR 평균 달성률',
  health: '헬스체크 평균',
  healthSub: '/ 10점 · 평가 기간 평균',
  snippet: '스니핏 작성일',
  /** `{period}` 기간 일수 · `{rate}` 작성률. */
  snippetSub: '/ {period}일 · {rate}% 작성률',
  days: '일',
  none: '\u00a0',
};

function pctTone(pct) {
  if (pct >= 80) return 'is-good';
  if (pct >= 60) return 'is-mid';
  return 'is-low';
}

export default function EvalLeaderEvidenceStrip({ signals, labels }) {
  if (!signals) return null;
  const L = { ...DEFAULT_LABELS, ...labels };
  const { okr, healthTrend, snippetActivity } = signals;
  const items = [
    {
      key: 'okr',
      label: L.okr,
      value: okr?.averagePct != null ? `${okr.averagePct}%` : L.none,
      sub: L.okrSub,
    },
    {
      key: 'health',
      label: L.health,
      value: healthTrend?.average != null ? String(healthTrend.average) : L.none,
      sub: L.healthSub,
    },
    {
      key: 'snippet',
      label: L.snippet,
      value: snippetActivity?.writtenDays != null ? `${snippetActivity.writtenDays}${L.days}` : L.none,
      sub: snippetActivity
        ? L.snippetSub
            .split('{period}')
            .join(String(snippetActivity.periodDays ?? ''))
            .split('{rate}')
            .join(String(snippetActivity.ratePct ?? ''))
        : '',
    },
  ];
  const krs = okr?.keyResults ?? [];
  return (
    <div className="evlr-ev-top" data-testid="evl-evidence-strip">
      <div className="evlr-stat-strip">
        {items.map((it) => (
          <div className="evlr-stat" key={it.key} data-testid={`evl-stat-${it.key}`}>
            <span className="evlr-stat-label">{it.label}</span>
            <strong className="evlr-stat-value">{it.value}</strong>
            {it.sub ? <span className="evlr-stat-label">{it.sub}</span> : null}
          </div>
        ))}
      </div>
      {krs.length > 0 && (
        <ul className="evlr-meters">
          {krs.map((kr) => {
            const pct = Math.min(Math.max(kr.progressPct ?? 0, 0), 100);
            return (
              <li className="evlr-meter" key={kr.id} data-testid="evl-strip-kr">
                <span className="evlr-meter-head">
                  <span className="evlr-meter-label">{kr.title}</span>
                  <span className="evlr-meter-value">{kr.progressPct}%</span>
                </span>
                <span className="evl-sig-track" aria-hidden>
                  <span className={`evl-sig-fill ${pctTone(pct)}`} style={{ width: `${pct}%` }} />
                </span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
