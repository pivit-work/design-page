import Icon from '../shared/Icon.jsx';

/**
 * 개인 리포트 본문의 틀 — 제목 · 기간 줄 · 요약 · 절 (pivit-work PW-4286 · 개인 리포트 정책서 §3).
 *
 * 디자이너 원본이 없어 주간 리포트(`TimelineWeeklyView`)의 머리 · 요약 · 절 모양을 그대로 쓰고,
 * 요약의 이름표 줄만 같은 화면의 옅은 상자(`.tl-weekly-box`) 값으로 더했다 (design-review).
 *
 *   meta     [{ key, icon?, text }] — icon 은 `/icons/` 파일 이름
 *   alerts   제목 아래 알림 줄(가져오지 못한 소스)
 *   children 요약 아래 절들
 */
export function MyReportBody({ title, meta = [], alerts = [], summary, editing = false, children, testId, baseUrl }) {
  return (
    <div className="tl-weekly">
      <article className="tl-weekly-card">
        <div className={`tl-weekly-card-inner${editing ? ' is-editing' : ''}`} data-testid={testId}>
          <div className="tl-weekly-intro">
            <header className="tl-weekly-report-head">
              <h2 className="tl-weekly-report-title">{title}</h2>
              <div className="tl-weekly-report-meta">
                {meta.map((m, i) => (
                  <span key={m.key} className="my-report-meta">
                    {i > 0 && <span className="tl-weekly-meta-sep">·</span>}
                    <span className="tl-weekly-meta-item">
                      {m.icon && <Icon src={`/icons/${m.icon}.svg`} size={14} color="var(--text-tertiary)" baseUrl={baseUrl} />}
                      {m.text}
                    </span>
                  </span>
                ))}
              </div>
            </header>
            {summary}
            {alerts.map((a) => (
              <p key={a} className="mgr-report-help" role="alert">{a}</p>
            ))}
          </div>
          {children}
        </div>
      </article>
    </div>
  );
}

/** 핵심 한 문장(글 또는 고치는 칸)과 이름표 줄. lines [{ key, label, value }] — value 는 글이나 칸 */
export function MyReportSummary({ headline, lines, editing = false }) {
  return (
    <div className={`my-report-summary${editing ? ' is-editing' : ''}`}>
      {typeof headline === 'string' ? <p className="tl-weekly-summary">{headline}</p> : headline}
      {lines.length > 0 && (
        <dl className="my-report-lines">
          {lines.map((l) => (
            <div key={l.key} data-testid={`my-report-line-${l.key}`}>
              <dt>{l.label}</dt>
              <dd>{l.value}</dd>
            </div>
          ))}
        </dl>
      )}
    </div>
  );
}
