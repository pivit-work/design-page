import RosterTable from '../shared/RosterTable.jsx';
import Button from '../shared/Button.jsx';

/**
 * EvalDashCalibTab — 성과평가 대시보드 탭 D «캘리브레이션 결과» 본문(2026-12-09 시안 배치).
 *
 * 원본: design-agent `screens/eval/dashboard-calib-result.html` · PLAN §3-E.
 * ① «조정 전후 등급 분포 비교» 패널 — 머리(가이드라인 범례) → «조정 결과 설명» 글 → 등급 한 줄에 조정 전 막대 ·
 *    조정 후 막대(가이드 눈금 · 초과 딱지) · 변화(▲/▼ 인원 · %p).
 * ② «등급 조정 상세 (개별)» 패널 — 머리 메타(조정 N명 · 상향/하향) → 3칸 수치 띠 → 바닥 안내 → 구분선 →
 *    «캘리브레이션 워크스페이스 열기 →» 한 줄.
 * 캘리브레이션을 끈 사이클의 안내는 캔버스의 옛 칸을 그대로 쓴다.
 *
 * @param {object}   props.L
 * @param {object}   props.result     calibResult { adjustedCount, upwardCount, downwardCount, total, before[], after[], summary? }
 * @param {object}   [props.guides]   { [gradeKey]: 가이드라인 % } — 조정 후 막대의 눈금
 * @param {Function} [props.onOpenWorkspace] 없으면 마지막 한 줄이 없다
 */
const pct = (part, whole) => (whole > 0 ? Math.round((100 * part) / whole) : 0);
const fill = (s, v) => Object.entries(v).reduce((acc, [k, x]) => acc.split(`{${k}}`).join(String(x)), s);

export default function EvalDashCalibTab({ L, result, guides = {}, onOpenWorkspace }) {
  const n = result.before.length;
  const tone = (i) => (i === 0 ? 'is-top' : i === n - 1 ? 'is-bottom' : 'is-mid');
  const none = result.adjustedCount === 0;
  return (
    <>
      <section className="evx-panel" data-testid="evs-cd-main">
        <div className="evx-panel-head">
          <h2 className="evx-panel-title">{L.cdDistTitle}</h2>
          <span className="evx-panel-tools evd-keys" data-testid="evs-cd-legend">
            <span className="evd-key">
              <span className="evd-swatch is-guide" aria-hidden="true" />
              {L.guidelineLabel}
            </span>
          </span>
        </div>
        {!none && result.summary && (
          <>
            <p className="evd-label">{L.dashCalibNarr}</p>
            <p className="evd-insight" data-testid="evs-cd-summary">
              {result.summary}
            </p>
          </>
        )}
        <RosterTable fixed nowrap scroll="none" tableClassName="evx-table evd-table" testId="evs-cd-dist">
          <RosterTable.Head>
            <RosterTable.HeadCell width={96}>{L.dashColGrade}</RosterTable.HeadCell>
            <RosterTable.HeadCell>{L.cdBefore}</RosterTable.HeadCell>
            <RosterTable.HeadCell>{L.cdAfter}</RosterTable.HeadCell>
            <RosterTable.HeadCell width={176}>{L.dashColDelta}</RosterTable.HeadCell>
          </RosterTable.Head>
          <RosterTable.Body>
            {result.before.map((b, i) => {
              const a = result.after[i] ?? { count: 0, pct: 0 };
              const dc = a.count - b.count;
              const dp = a.pct - b.pct;
              const guide = guides[b.gradeKey];
              return (
                <RosterTable.Row key={b.gradeKey} data-testid="evs-cd-row">
                  <RosterTable.Cell className="evd-em">{b.label}</RosterTable.Cell>
                  <RosterTable.Cell>
                    <span className="evd-calib-cell">
                      <span className="evd-bar-wrap">
                        <span className={`evd-bar is-light ${tone(i)}`}>
                          <span className="evd-bar-fill" style={{ width: `${Math.min(100, b.pct)}%` }} />
                        </span>
                      </span>
                      <span className="evd-calib-value">{b.count}{L.unit} ({b.pct}%)</span>
                    </span>
                  </RosterTable.Cell>
                  <RosterTable.Cell>
                    <span className="evd-calib-cell">
                      <span className="evd-bar-wrap">
                        <span className={`evd-bar ${tone(i)}`}>
                          <span className="evd-bar-fill" style={{ width: `${Math.min(100, a.pct)}%` }} />
                        </span>
                        {guide != null && <span className="evd-guide" style={{ left: `${guide}%` }} aria-hidden="true" />}
                      </span>
                      <span className="evd-calib-value">
                        {a.count}{L.unit} ({a.pct}%)
                        {i === 0 && guide != null && a.pct > guide && (
                          <span className="evd-warn is-xs" data-testid="evs-cd-guide-over">{L.cdGuideExceed}</span>
                        )}
                      </span>
                    </span>
                  </RosterTable.Cell>
                  <RosterTable.Cell data-testid="evs-cd-change">
                    {dc > 0 && <span className="evd-up">▲ +{dc}{L.unit} (+{dp}%p)</span>}
                    {dc < 0 && <span className="evd-down">▼ −{Math.abs(dc)}{L.unit} (−{Math.abs(dp)}%p)</span>}
                  </RosterTable.Cell>
                </RosterTable.Row>
              );
            })}
          </RosterTable.Body>
        </RosterTable>
      </section>

      <section className="evx-panel" data-testid="evs-cd-detail">
        <div className="evx-panel-head">
          <h2 className="evx-panel-title">{L.cdDetailTitle}</h2>
          <span className="evx-panel-meta">
            {none
              ? L.cdEmpty
              : `${fill(L.cdSummaryLine, { n: result.adjustedCount })}${fill(L.cdSummaryDelta, { u: result.upwardCount, d: result.downwardCount })}`}
          </span>
        </div>
        <div className="evd-strip" data-testid="evs-cd-cards">
          <div className="evd-strip-item">
            <span className="evd-strip-label">{L.cdAdjusted}</span>
            <span className="evd-strip-value">
              {result.adjustedCount}{L.unit}
              <small>{fill(L.cdOfTotal, { total: result.total, pct: pct(result.adjustedCount, result.total) })}</small>
            </span>
          </div>
          <div className="evd-strip-item">
            <span className="evd-strip-label">{L.cdUpward}</span>
            <span className="evd-strip-value">
              {result.upwardCount}{L.unit}
              <small>{L.cdUpwardSub}</small>
            </span>
          </div>
          <div className="evd-strip-item">
            <span className="evd-strip-label">{L.cdDownward}</span>
            <span className="evd-strip-value">
              {result.downwardCount}{L.unit}
              <small>{L.cdDownwardSub}</small>
            </span>
          </div>
        </div>
        {!none && (
          <>
            <p className="evd-foot">{L.dashCalibDelegate}</p>
            {onOpenWorkspace && (
              <>
                <hr className="evd-divider" />
                <Button className="evd-row-link" onClick={() => onOpenWorkspace()} data-testid="evs-cd-workspace">
                  {L.cdOpenWorkspace}
                </Button>
              </>
            )}
          </>
        )}
      </section>
    </>
  );
}
