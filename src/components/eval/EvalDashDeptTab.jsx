import RosterTable from '../shared/RosterTable.jsx';

/**
 * EvalDashDeptTab — 성과평가 대시보드 탭 B «부서별 분석» 본문(2026-12-09 시안 배치).
 *
 * 원본: design-agent `screens/eval/dashboard-dept.html` · PLAN §3-E. 패널 하나에 — 머리(제목 · 낮음~높음 범례) →
 * 이상치 경고 한 줄(색 글자) → 부서 한 행에 «인원 · 등급 칸(히트) · 달성률 랭킹 막대 · 탁월 비율 vs 가이드» 를 합친 표 →
 * 바닥 «평균 달성률 = …». `EvalCycleSummaryCanvas` 가 머리 판(`headCard`)을 받았을 때 옛 세 카드 대신 그린다.
 *
 * 순수 컴포넌트 — 값은 모두 props.
 *
 * @param {object}  props.L                캔버스 문구
 * @param {Array}   props.depts            deptStats 그대로 [{ dept, total, gradeCounts:[{gradeKey,label,count,pct}], avgAchieve|null, deltaVsGuide }]
 * @param {Array}   [props.outliers]       deptOutliers [{ dept, grade, actual, guide, delta }]
 * @param {object}  props.rankOf           { [dept]: 1부터 순위 } — 달성률이 비공개(null)면 없음
 * @param {boolean} [props.calibrationEnabled] 끈 사이클은 경고 머리 «리더 등급 재검토 권장»
 */
// 원본 히트 칸 다섯 단계(.heat--blue-1~5): 6%→1 · 10~17%→2 · 20~23%→3 · 65~78%→5
const heatLevel = (pct) => (pct < 10 ? 1 : pct < 20 ? 2 : pct < 40 ? 3 : pct < 60 ? 4 : 5);
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

export default function EvalDashDeptTab({ L, depts, outliers = [], rankOf, calibrationEnabled = true }) {
  const grades = depts[0]?.gradeCounts ?? [];
  const outlierDepts = new Set(outliers.map((o) => o.dept));
  return (
    <section className="evx-panel" data-testid="evs-dept-detail">
      <div className="evx-panel-head">
        <h2 className="evx-panel-title">{L.deptDetailTitle}</h2>
        <span className="evx-panel-tools evd-legend" aria-hidden="true">
          <span>{L.deptLegendLow}</span>
          <span className="evd-heatmap">
            {[1, 2, 3, 4, 5].map((h) => (
              <span className={`evd-heat is-h${h}`} key={h} />
            ))}
          </span>
          <span>{L.deptLegendHigh}</span>
        </span>
      </div>
      {outliers.length > 0 && (
        <p className="evd-insight" data-testid="evs-dept-outlier">
          <span className="evd-warn">{calibrationEnabled ? L.dashDeptOutlierLead : L.dashDeptOutlierLeadOff}</span>
          {outliers.map((o, i) => (
            <span key={i} data-testid="evs-dept-outlier-row">
              {' · '}
              {o.dept} · {o.grade} {L.dashRatioWord} {o.actual}% ({L.guideWord} {o.guide}% {L.dashVsWord} <strong>+{o.delta}%p</strong>)
            </span>
          ))}
        </p>
      )}
      <RosterTable nowrap scroll="none" tableClassName="evx-table evd-table" testId="evs-dept-table">
        <RosterTable.Head
          groups={[
            { label: null, span: 2 },
            { label: L.deptHeatTitle, span: grades.length },
            { label: null, span: 2 },
          ]}
        >
          <RosterTable.HeadCell width={200}>{L.deptColDept}</RosterTable.HeadCell>
          <RosterTable.HeadCell width={84} align="right">{L.deptColCount}</RosterTable.HeadCell>
          {grades.map((g) => (
            <RosterTable.HeadCell key={g.gradeKey} width="13%" align="center">
              {g.label}
            </RosterTable.HeadCell>
          ))}
          <RosterTable.HeadCell>{L.deptRankTitle}</RosterTable.HeadCell>
          <RosterTable.HeadCell width={176} align="right">{L.deptColVsGuide}</RosterTable.HeadCell>
        </RosterTable.Head>
        <RosterTable.Body>
          {depts.map((d) => {
            const rank = rankOf[d.dept];
            return (
              <RosterTable.Row key={d.dept} data-testid="evs-dept-drow">
                <RosterTable.Cell className="evd-em" title={d.dept}>{d.dept}</RosterTable.Cell>
                <RosterTable.Cell align="right">{d.total}{L.unit}</RosterTable.Cell>
                {d.gradeCounts.map((g) => (
                  <RosterTable.Cell key={g.gradeKey} className="evd-heat-cell">
                    <span className={`evd-heat is-h${g.count > 0 ? heatLevel(g.pct) : 0}`} data-heat={heatLevel(g.pct)}>
                      {g.count}{L.unit} · {g.pct}%
                    </span>
                  </RosterTable.Cell>
                ))}
                <RosterTable.Cell>
                  {d.avgAchieve == null ? (
                    <span className="evd-muted">{L.cwOkrHidden}</span>
                  ) : (
                    <span className="evd-rank">
                      <span className="evd-rank-no">{rank}</span>
                      <span className="evd-meter">
                        <span className={`evd-bar ${rank === 1 ? 'is-brand' : 'is-top'}`}>
                          <span className="evd-bar-fill" style={{ width: `${d.avgAchieve}%` }} />
                        </span>
                        <span className="evd-meter-value is-strong">{d.avgAchieve}%</span>
                      </span>
                    </span>
                  )}
                </RosterTable.Cell>
                <RosterTable.Cell align="right" data-testid="evs-dept-vsguide">
                  {outlierDepts.has(d.dept) ? (
                    <span className="evd-warn">{signed(d.deltaVsGuide)}%p</span>
                  ) : (
                    `${signed(d.deltaVsGuide)}%p`
                  )}
                </RosterTable.Cell>
              </RosterTable.Row>
            );
          })}
        </RosterTable.Body>
      </RosterTable>
      <p className="evd-foot">{L.deptRankCaption}</p>
    </section>
  );
}
