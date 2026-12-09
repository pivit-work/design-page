/**
 * EvalDashDistBar — 등급을 나눠 칠한 막대 하나 + 옆 범례(«탁월 23% · 충족 68% · 미흡 9%»).
 *
 * 원본: design-agent `screens/eval/dashboard-leader.html` · `dashboard-exec.html` 의 `.dash-dist`
 * (키트 .dist-bar + .swatch--dist-*). 위 등급은 초록 · 가운데 파랑 · 맨 아래 빨강.
 *
 * @param {Array} props.grades [{ gradeKey, label, pct }] — 위가 높은 등급
 */
export default function EvalDashDistBar({ grades }) {
  const tone = (i) => (i === 0 ? 'is-top' : i === grades.length - 1 ? 'is-bottom' : 'is-mid');
  return (
    <span className="evd-dist">
      <span className="evd-dist-bar" role="img" aria-label={grades.map((g) => `${g.label} ${g.pct}%`).join(', ')}>
        {grades.map((g, i) =>
          g.pct > 0 ? <span key={g.gradeKey} className={`evd-dist-seg ${tone(i)}`} style={{ width: `${g.pct}%` }} /> : null,
        )}
      </span>
      <span className="evd-keys">
        {grades.map((g, i) => (
          <span className="evd-key" key={g.gradeKey}>
            <span className={`evd-swatch ${tone(i)}`} aria-hidden="true" />
            {g.label} {g.pct}%
          </span>
        ))}
      </span>
    </span>
  );
}
