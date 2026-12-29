import { useState } from 'react';
import RosterTable from '../shared/RosterTable.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import { DASH_BIG_ROWS, dashFilter, dashTableScroll } from './evalDashScale.js';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';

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
 * @param {Array}   [props.levels]         [{ value, label }] — 조직 깊이 고르기(«본부 12 · 팀 112»). 둘 이상일 때만 머리에 선다
 * @param {string}  [props.level]          지금 고른 깊이
 * @param {Function} [props.onLevelChange] (value) => void — 호출부가 그 깊이의 `depts` · `outliers` 를 다시 넘긴다
 *
 * 큰 조직(2026-12-09 «팀 100개 이상 기준») — 줄이 많으면 부서 이름(· 상위 조직 `d.group`)으로 찾는 칸이 서고 표는 칸 안에서
 * 스크롤한다. 이상치 경고는 편차가 큰 OUTLIER_FOLD 곳만 적고 나머지는 «외 N곳».
 */
const OUTLIER_FOLD = 3;
// 원본 히트 칸 다섯 단계(.heat--blue-1~5): 6%→1 · 10~17%→2 · 20~23%→3 · 65~78%→5
const heatLevel = (pct) => (pct < 10 ? 1 : pct < 20 ? 2 : pct < 40 ? 3 : pct < 60 ? 4 : 5);
const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${Math.abs(n)}` : '0');

export default function EvalDashDeptTab({ L, depts, outliers = [], rankOf, calibrationEnabled = true, levels, level, onLevelChange }) {
  const grades = depts[0]?.gradeCounts ?? [];
  const outlierDepts = new Set(outliers.map((o) => o.dept));
  const [query, setQuery] = useState('');
  const shownDepts = dashFilter(depts, query, (d) => `${d.dept ?? ''} ${d.group ?? ''}`);
  const cols = 4 + grades.length;
  return (
    <section className="evx-panel" data-testid="evs-dept-detail">
      <div className="evx-panel-head">
        <h2 className="evx-panel-title">{L.deptDetailTitle}</h2>
        {Array.isArray(levels) && levels.length > 1 && (
          <SegmentedControl ariaLabel={L.deptColDept} items={levels} value={level} onChange={(v) => onLevelChange?.(v)} />
        )}
        {depts.length > DASH_BIG_ROWS && (
          <span className="evd-search">
            <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={L.deptSearch} data-testid="evs-dept-search" />
          </span>
        )}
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
          {outliers.slice(0, OUTLIER_FOLD).map((o, i) => (
            <span key={i} data-testid="evs-dept-outlier-row">
              {' · '}
              {o.dept} · {o.grade} {L.dashRatioWord} {o.actual}% ({L.guideWord} {o.guide}% {L.dashVsWord} <strong>+{o.delta}%p</strong>)
            </span>
          ))}
          {outliers.length > OUTLIER_FOLD && (
            <span data-testid="evs-dept-outlier-more"> {String(L.dashDeptOutlierMore).split('{n}').join(String(outliers.length - OUTLIER_FOLD))}</span>
          )}
        </p>
      )}
      <RosterTable nowrap {...dashTableScroll(depts.length)} tableClassName="evx-table evd-table" testId="evs-dept-table">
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
          {shownDepts.length === 0 && (
            <RosterTable.Row>
              <RosterTable.Cell colSpan={cols} className="evd-search-empty"><FilteredEmpty text={L.leaderSearchEmpty} by="search" onClear={() => setQuery('')} testId="evs-dept-search-empty" /></RosterTable.Cell>
            </RosterTable.Row>
          )}
          {shownDepts.map((d) => {
            const rank = rankOf[d.dept];
            return (
              <RosterTable.Row key={d.dept} data-testid="evs-dept-drow">
                <RosterTable.Cell className="evd-em" title={d.group ? `${d.group} · ${d.dept}` : d.dept}>
                  {d.dept}
                  {d.group && <span className="evd-dept-group">{d.group}</span>}
                </RosterTable.Cell>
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
