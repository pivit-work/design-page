import { Fragment, useState } from 'react';
import RosterTable from '../shared/RosterTable.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import WordTip from '../shared/WordTip.jsx';
import { DASH_BIG_ROWS, dashFilter, dashFoldNames, dashTableScroll } from './evalDashScale.js';
import EvalDashDistBar from './EvalDashDistBar.jsx';
import dashAdjusted from './dashAdjusted.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';

/**
 * EvalDashLeaderTab — 성과평가 대시보드 탭 C «리더별 평가 패턴» 본문(2026-12-09 시안 배치).
 *
 * 원본: design-agent `screens/eval/dashboard-leader.html` · PLAN §3-E. 패널 하나 «리더별 등급 분포 비교» 에
 * 경향별 묶음 머리 줄(관대화 → 엄격화 → 균형: 색 글자 · 인원 · 이름) + 리더 한 줄(리더 · 부서 · 나눠 칠한 막대와 범례 ·
 * 경향 · 조정된 인원). «경향 · 조정된 인원» 두 열 위에 «캘리브레이션 전후 등급 변화» 묶음 이름.
 * 조정이 한 건도 없거나 캘리브레이션을 끈 사이클은 앞 세 열만 두고 바닥 안내를 단다.
 *
 * @param {object}  props.L
 * @param {Array}   props.patterns  leaderPatterns [{ leaderId, name, dept, tendency, gradeDistribution, calibUp?, calibDown? }]
 * @param {boolean} [props.calibrationEnabled]
 */
const ORDER = ['lenient', 'strict', 'balanced'];
/** 묶음 머리 줄에 이름을 적는 리더 수 — 넘으면 «외 N명»(리더가 백 명을 넘는 회사에서 이름 줄이 표 밖으로 나갔다). */
const GROUP_NAME_FOLD = 6;

export default function EvalDashLeaderTab({ L, patterns, calibrationEnabled = true }) {
  const meta = {
    lenient: { label: L.lpTagLenient, tone: 'is-warning' },
    strict: { label: L.lpTagStrict, tone: 'is-progress' },
    balanced: { label: L.lpTagBalanced, tone: '' },
  };
  const anyAdjusted = patterns.some((p) => (p.calibUp ?? 0) + (p.calibDown ?? 0) > 0);
  const withCalib = calibrationEnabled && anyAdjusted;
  const cols = withCalib ? 5 : 3;
  const [query, setQuery] = useState('');
  const shown = dashFilter(patterns, query, (p) => `${p.name ?? ''} ${p.dept ?? ''}`);
  const groups = [
    ...ORDER.map((key) => ({ key, ...meta[key], leaders: shown.filter((p) => p.tendency === key) })),
    { key: 'none', label: null, leaders: shown.filter((p) => !meta[p.tendency]) },
  ].filter((g) => g.leaders.length > 0);

  return (
    <section className="evx-panel" data-testid="evs-lp-card">
      <div className="evx-panel-head">
        <h2 className="evx-panel-title">{L.lpDistTitle}</h2>
        {patterns.length > DASH_BIG_ROWS && (
          <span className="evx-panel-tools evd-search">
            <SearchInput value={query} onChange={(e) => setQuery(e.target.value)} placeholder={L.leaderSearch} data-testid="evs-lp-search" />
          </span>
        )}
      </div>
      <RosterTable nowrap {...dashTableScroll(patterns.length)} tableClassName="evx-table evd-table" testId="evs-lp-table">
        <RosterTable.Head groups={withCalib ? [{ label: null, span: 3 }, { label: <>{L.lpCalibTitle}<WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" /></>, span: 2 }] : undefined}>
          <RosterTable.HeadCell width={200}>{L.lpColLeader}</RosterTable.HeadCell>
          <RosterTable.HeadCell width={160}>{L.lpColDept}</RosterTable.HeadCell>
          <RosterTable.HeadCell>{(patterns[0]?.gradeDistribution ?? []).map((g) => g.label).join(' · ')}</RosterTable.HeadCell>
          {withCalib && (
            <>
              <RosterTable.HeadCell width={140}>{L.lpColTendency}</RosterTable.HeadCell>
              <RosterTable.HeadCell width={140}>{L.lpColAdjusted}</RosterTable.HeadCell>
            </>
          )}
        </RosterTable.Head>
        <RosterTable.Body>
          {groups.length === 0 && (
            <RosterTable.Row>
              <RosterTable.Cell colSpan={cols} className="evd-search-empty"><FilteredEmpty text={L.leaderSearchEmpty} by="search" onClear={() => setQuery('')} testId="evs-lp-search-empty" /></RosterTable.Cell>
            </RosterTable.Row>
          )}
          {groups.map((g) => (
            <Fragment key={g.key}>
              {g.label && (
                <RosterTable.GroupRow colSpan={cols} data-testid={`evs-lp-bucket-${g.key}`}>
                  <span className="evd-group">
                    <span className={`evd-tone ${g.tone}`}>{g.label}</span>
                    <strong>{g.leaders.length}{L.unit}</strong>
                    <span className="evd-group-names">{dashFoldNames(g.leaders.map((p) => p.name), GROUP_NAME_FOLD, L.dashNamesMore)}</span>
                  </span>
                </RosterTable.GroupRow>
              )}
              {g.leaders.map((p) => (
                <RosterTable.Row key={p.leaderId} data-testid="evs-lp-row">
                  <RosterTable.Cell>
                    <span className="evd-who">
                      <span className="evd-ava" aria-hidden="true">{(p.name || '?').slice(0, 1)}</span>
                      <span className="evd-who-name">{p.name || p.leaderId}</span>
                    </span>
                  </RosterTable.Cell>
                  <RosterTable.Cell>{p.dept}</RosterTable.Cell>
                  <RosterTable.Cell>
                    <EvalDashDistBar grades={p.gradeDistribution} />
                  </RosterTable.Cell>
                  {withCalib && (
                    <>
                      <RosterTable.Cell>{meta[p.tendency]?.label ?? ''}</RosterTable.Cell>
                      <RosterTable.Cell data-testid="evs-lp-calib-adjusted">{dashAdjusted(p, L.unit)}</RosterTable.Cell>
                    </>
                  )}
                </RosterTable.Row>
              ))}
            </Fragment>
          ))}
        </RosterTable.Body>
      </RosterTable>
      {!calibrationEnabled ? (
        <p className="evd-foot" data-testid="evs-lp-calib-off">
          <strong>{L.lpCalibTitle}</strong> · {L.dashLpCalibOff}
        </p>
      ) : (
        !anyAdjusted && (
          <p className="evd-foot" data-testid="evs-lp-calib-empty">
            {L.lpCalibEmpty}
          </p>
        )
      )}
    </section>
  );
}
