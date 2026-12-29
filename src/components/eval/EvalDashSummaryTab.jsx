import { useState } from 'react';
import RosterTable from '../shared/RosterTable.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import { DASH_BIG_ROWS, dashFilter, dashTableScroll } from './evalDashScale.js';
import { FieldInfo } from './evalFieldMeta.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';

/**
 * EvalDashSummaryTab — 성과평가 대시보드 탭 A «전사 요약» 본문(2026-12-09 시안 배치).
 *
 * 원본: design-agent `screens/eval/dashboard-summary.html` · PLAN §3-E `dashboard-summary.html`.
 * 물음 둘을 패널 하나씩으로 — ① 등급이 가이드대로 나왔나: 읽히는 사실 한 줄 → 수치 띠(탁월 비율 · 평균 등급) →
 * 근거 표(등급 · 분포 막대+가이드 눈금 · 인원 · 가이드라인 · 이번 · 이전 · 변화). ② 다 냈나: 수치 띠(제출 완료율 ·
 * 총 평가 대상) → 리더별 표. `EvalCycleSummaryCanvas` 가 머리 판(`headCard`)을 받았을 때 옛 숫자 칸 넷 · 등급 칸
 * 대신 그린다. 계산은 캔버스가 하고 여기는 그리기만 한다.
 *
 * @param {object} props.L               캔버스 문구
 * @param {number} props.basisCount      등급이 정해진 인원
 * @param {string} [props.insight]       분포 아래 한 줄 해석(없으면 줄 없음)
 * @param {object} props.excellent       { pct, count, guide|null }
 * @param {object} props.avg             { label, score, max }
 * @param {Array}  props.grades          [{ gradeKey, label, count, pct, guidelinePct|null, prevPct|null }] — 위가 높은 등급
 * @param {string} [props.prevName]      직전 사이클 이름 — 없으면 «이번 · 이전 · 변화» 열을 그리지 않고 바닥 안내를 단다
 * @param {object} props.submit          { pct, unfinished, doneText, total, cycleName }
 * @param {Function} [props.onRemind]    제출 완료율 칸을 누르면 리마인드 창 — 없으면 누를 수 없다
 * @param {Array}  props.leaders         leaderStats 그대로
 */
export default function EvalDashSummaryTab({ L, basisCount, insight, excellent, avg, grades, prevName, submit, onRemind, leaders }) {
  const tone = (i, n) => (i === 0 ? 'is-top' : i === n - 1 ? 'is-bottom' : 'is-mid');
  const withPrev = !!prevName;
  // 리더가 많으면(본부장 · 팀장 백여 명) 이름 · 소속으로 찾고, 표는 칸 안에서 스크롤한다.
  const [leaderQuery, setLeaderQuery] = useState('');
  const shownLeaders = dashFilter(leaders, leaderQuery, (s) => `${s.noLeader ? L.leaderNone : s.name ?? ''} ${s.dept ?? ''}`);
  return (
    <>
      <section className="evx-panel" data-testid="evs-dist-card">
        <div className="evx-panel-head">
          <h2 className="evx-panel-title">{L.distributionTitle}</h2>
          <span className="evx-panel-meta" data-testid="evs-dist-basis">
            {L.cwDistBasis.split('{m}')[0]}
            <strong className="evd-strong">{basisCount}{L.unit}</strong>
            {L.cwDistBasis.split('{m}')[1]?.replace(/^명/, '')}
          </span>
        </div>
        {insight && (
          <p className="evd-insight" data-testid="evs-dist-note">
            {insight}
          </p>
        )}
        <div className="evd-strip">
          <div className="evd-strip-item" data-testid="evs-kpi-excellent">
            <span className="evd-strip-label">{L.kpiExcellent}</span>
            <span className="evd-strip-value">
              {excellent.pct}%
              <small>
                {excellent.count}{L.unit}
                {excellent.guide != null && <> / {L.guideWord} {excellent.guide}%</>}
              </small>
            </span>
          </div>
          <div className="evd-strip-item" data-testid="evs-kpi-avg">
            <span className="evd-strip-label">{L.kpiAvgGrade}</span>
            <span className="evd-strip-value">
              {avg.label ?? ''}
              {avg.max > 0 && (
                <small>
                  {L.scoreWord} {avg.score.toFixed(2)} / {avg.max.toFixed(2)}
                </small>
              )}
            </span>
          </div>
        </div>
        {grades.length === 0 ? (
          <p className="evd-foot">{L.empty}</p>
        ) : (
          <RosterTable nowrap scroll="none" tableClassName="evx-table evd-table" testId="evs-dist-cells">
            <RosterTable.Head groups={withPrev ? [{ label: null, span: 4 }, { label: `${L.dashPrevCompare} (${prevName})`, span: 3 }] : undefined}>
              <RosterTable.HeadCell width={96}>{L.dashColGrade}</RosterTable.HeadCell>
              <RosterTable.HeadCell>{L.dashColDist}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={96} align="right">{L.dashColCount}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={148} align="right">{L.guidelineLabel}</RosterTable.HeadCell>
              {withPrev && (
                <>
                  <RosterTable.HeadCell width={88} align="right">{L.dashColNow}</RosterTable.HeadCell>
                  <RosterTable.HeadCell width={88} align="right">{L.dashColPrev}</RosterTable.HeadCell>
                  <RosterTable.HeadCell width={124}>{L.dashColDelta}</RosterTable.HeadCell>
                </>
              )}
            </RosterTable.Head>
            <RosterTable.Body>
              {grades.map((g, i) => {
                const delta = g.prevPct != null ? g.pct - g.prevPct : null;
                return (
                  <RosterTable.Row key={g.gradeKey} data-testid="evs-dist-row">
                    <RosterTable.Cell className="evd-em">{g.label}</RosterTable.Cell>
                    <RosterTable.Cell>
                      <span className="evd-bar-wrap">
                        <span className={`evd-bar ${tone(i, grades.length)}`}>
                          <span className="evd-bar-fill" style={{ width: `${Math.min(100, g.pct)}%` }} />
                        </span>
                        {g.guidelinePct != null && <span className="evd-guide" style={{ left: `${g.guidelinePct}%` }} aria-hidden="true" />}
                      </span>
                    </RosterTable.Cell>
                    <RosterTable.Cell align="right">{g.count}{L.unit}</RosterTable.Cell>
                    <RosterTable.Cell align="right">{g.guidelinePct != null ? `${L.guidelineLabel} ${g.guidelinePct}%` : ''}</RosterTable.Cell>
                    {withPrev && (
                      <>
                        <RosterTable.Cell align="right" className="evd-em">{g.pct}%</RosterTable.Cell>
                        <RosterTable.Cell align="right">{g.prevPct != null ? `${g.prevPct}%` : ''}</RosterTable.Cell>
                        <RosterTable.Cell data-testid="evs-dist-prev">
                          {delta > 0 && <span className="evd-up">▲ +{delta}%p</span>}
                          {delta < 0 && <span className="evd-down">▼ −{Math.abs(delta)}%p</span>}
                        </RosterTable.Cell>
                      </>
                    )}
                  </RosterTable.Row>
                );
              })}
            </RosterTable.Body>
          </RosterTable>
        )}
        {!withPrev && grades.length > 0 && (
          <p className="evd-foot" data-testid="evs-dist-prev-empty">
            {L.dashPrevMissing}
          </p>
        )}
      </section>

      <section className="evx-panel" data-testid="evs-leaders">
        <div className="evx-panel-head">
          <h2 className="evx-panel-title">{L.leaderTitle}</h2>
          {leaders.length > DASH_BIG_ROWS && (
            <span className="evx-panel-tools evd-search">
              <SearchInput
                value={leaderQuery}
                onChange={(e) => setLeaderQuery(e.target.value)}
                placeholder={L.leaderSearch}
                data-testid="evs-leader-search"
              />
            </span>
          )}
        </div>
        <div className="evd-strip">
          <div
            className={`evd-strip-item${onRemind ? ' is-clickable' : ''}`}
            data-testid="evs-kpi-submit"
            role={onRemind ? 'button' : undefined}
            tabIndex={onRemind ? 0 : undefined}
            onClick={onRemind || undefined}
          >
            <span className="evd-strip-label">
              {L.kpiSubmitRate}{' '}
              <span data-testid="evs-kpi-submit-info" onClick={(e) => e.stopPropagation()}>
                <FieldInfo description={L.kpiSubmitRateInfo} />
              </span>
            </span>
            <span className="evd-strip-value">
              {submit.pct}%<small data-testid="evs-kpi-submit-hint">{submit.doneText}</small>
            </span>
          </div>
          <div className="evd-strip-item" data-testid="evs-kpi-total">
            <span className="evd-strip-label">{L.kpiTotal}</span>
            <span className="evd-strip-value">
              {submit.total}{L.unit}
              {submit.cycleName && <small>{submit.cycleName}</small>}
            </span>
          </div>
        </div>
        {leaders.length === 0 ? (
          <p className="evd-foot">{L.leaderEmpty}</p>
        ) : (
          <RosterTable fixed nowrap {...dashTableScroll(leaders.length)} tableClassName="evx-table evd-table" testId="evs-leader-table">
            <RosterTable.Head>
              <RosterTable.HeadCell width={200}>{L.leaderColLeader}</RosterTable.HeadCell>
              <RosterTable.HeadCell>{L.leaderColDept}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={96} align="right">{L.leaderColDone}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={96} align="right">{L.leaderColIncomplete}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={96}>{L.leaderColDelayed}</RosterTable.HeadCell>
              <RosterTable.HeadCell>{L.leaderColProgress}</RosterTable.HeadCell>
            </RosterTable.Head>
            <RosterTable.Body>
              {shownLeaders.length === 0 && (
                <RosterTable.Row>
                  <RosterTable.Cell colSpan={6} className="evd-search-empty"><FilteredEmpty text={L.leaderSearchEmpty} by="search" onClear={() => setLeaderQuery('')} testId="evs-leader-search-empty" /></RosterTable.Cell>
                </RosterTable.Row>
              )}
              {shownLeaders.map((s) => {
                const incomplete = s.total - s.done;
                const pct = s.total > 0 ? Math.round((100 * s.done) / s.total) : 0;
                return (
                  <RosterTable.Row key={s.noLeader ? '__no-leader' : s.leaderId} data-testid="evs-leader-row">
                    <RosterTable.Cell>
                      {s.noLeader ? (
                        <span className="evd-who is-muted" data-testid="evs-leader-none">{L.leaderNone}</span>
                      ) : (
                        <span className="evd-who">
                          <span className="evd-ava" aria-hidden="true">{(s.name || '?').slice(0, 1)}</span>
                          <span className="evd-who-name">{s.name || s.leaderId}</span>
                        </span>
                      )}
                    </RosterTable.Cell>
                    <RosterTable.Cell>{s.noLeader ? '' : s.dept}</RosterTable.Cell>
                    <RosterTable.Cell align="right">{s.done}{L.unit}</RosterTable.Cell>
                    <RosterTable.Cell align="right" className={incomplete > 0 ? undefined : 'evd-zero'}>{incomplete}{L.unit}</RosterTable.Cell>
                    <RosterTable.Cell>
                      {s.delayed > 0 && (
                        <span className="evd-warn" data-testid="evs-leader-delay">
                          {L.leaderDelayCount.split('{n}').join(String(s.delayed))}
                        </span>
                      )}
                    </RosterTable.Cell>
                    <RosterTable.Cell>
                      <span className="evd-meter">
                        <span className="evd-bar is-brand">
                          <span className="evd-bar-fill" style={{ width: `${pct}%` }} />
                        </span>
                        <span className="evd-meter-value">{pct}%</span>
                      </span>
                    </RosterTable.Cell>
                  </RosterTable.Row>
                );
              })}
            </RosterTable.Body>
          </RosterTable>
        )}
      </section>
    </>
  );
}
