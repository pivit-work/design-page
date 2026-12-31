import { useRef, useState } from 'react';
import RosterTable from '../shared/RosterTable.jsx';
import Button from '../shared/Button.jsx';
import WordTip from '../shared/WordTip.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import SegmentedControl from '../shared/SegmentedControl.jsx';
import { DASH_BIG_ROWS, dashFilter, dashTableScroll } from './evalDashScale.js';
import EvalDashDistBar from './EvalDashDistBar.jsx';
import dashAdjusted from './dashAdjusted.jsx';
import { ChevronDownGlyph, DownloadGlyph, FunnelGlyph, InfoGlyph } from '../shared/lineIcons.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';

/**
 * EvalDashExecTab — 성과평가 대시보드 탭 F «경영진 대시보드» 본문(2026-12-09 시안 배치).
 *
 * 원본: design-agent `screens/eval/dashboard-exec.html` · PLAN §3-E. 안쪽 탭(J1~J4)을 한 장 보고서로 펴고
 * 맨 위에 «바로 가기» 줄(J1~J4 버튼 · 접근 안내 한 줄)을 둔다. 섹션은 위에서부터 —
 *   J3 9블록(왼쪽, 선으로 가른 격자 · 이름을 누르면 오른쪽 승진 요청이 그 사람만) + 승진 요청 목록(오른쪽),
 *   J1 전사 서머리(전사 등급 분포 · 역량/업적 · AI 조직 진단 세 칸) + 부서별 상세 표(머리를 눌러 정렬),
 *   J2 리더별 표(경향 · 조정 인원 · 나눠 칠한 막대).
 * J4(필터/CSV)는 따로 칸을 두지 않고 부서별 상세 표의 도구 줄이다(원본 `#exec-dept`).
 *
 * 순수 컴포넌트 — 값은 props. 고른 이름 · 정렬 · 고른 프리셋만 화면 안 상태.
 *
 * @param {object}   props.L
 * @param {Array}    props.grades        [{ gradeKey, label, count, pct, guidelinePct|null }] — 전사 등급 분포
 * @param {number}   [props.companyExcellentPct] J2 관대화 경고 줄의 «전사 평균»
 * @param {object}   [props.summary]     execSummary { hasCompetencyItems, competencyAvg, competencyScaleMax, workAchievementAvg, workAchievementScaleMax }
 * @param {ReactNode} [props.competencyGapList] «역량 탁월 · 미흡» 버튼과 명단(pivit-work PW-1749) — 막대 아래
 * @param {Array}    props.depts         deptStats
 * @param {Array}    props.patterns      leaderPatterns
 * @param {boolean}  [props.calibrationEnabled]
 * @param {ReactNode} [props.nineBoxPending]  이름을 아직 못 받았을 때 9블록 자리에 대신 그릴 것(받는 중 · 실패)
 * @param {object}   [props.nineBox]     { assessedCount, viewableCount?, cells: { recommended|not_yet|deferred: { urgent|moderate|maintain: [{ memberId, name }] } } }
 * @param {Array}    props.requests      promotionRequests
 * @param {object}   props.statusMeta    { [status]: { label, tone } } — 승진 요청 상태
 * @param {Array}    props.presets       filterPresets [{ id, name, isShared }]
 * @param {Function} [props.onNineBoxNameClick] (memberId) => void
 * @param {Function} [props.onExportCsv] 없으면 CSV 버튼이 없다(HR Admin 만, 요약 정책 §9.F.5)
 * @param {Function} [props.onOpenFilter]
 * @param {object}   [props.aiDiagnosis] { text } — 없으면 «아직 없습니다» 빈 자리
 * @param {Function} [props.onGenerateAiDiagnosis]
 * @param {Array}    [props.deptLevels]  [{ value, label }] — 부서별 상세 표의 조직 깊이 고르기(«본부 · 팀»). 둘 이상일 때만 선다
 * @param {string}   [props.deptLevel]
 * @param {Function} [props.onDeptLevelChange] (value) => void
 */
const Y_KEYS = ['recommended', 'deferred', 'not_yet'];
const X_KEYS = ['urgent', 'moderate', 'maintain'];
/* 큰 조직(2026-12-09 «직원 1,000명 기준») — 9블록 한 칸에 이름을 적는 수 · 관대화 경고 줄에 적는 리더 수. 넘으면 «+N명» · «외 N명». */
const NB_NAME_FOLD = 6;
const LENIENT_FOLD = 3;
// 캔버스 prStatusMeta 의 tone(amber · accent · green · red)을 원본 .status 색 글자로
const TONE_CLASS = { amber: 'is-warning', warning: 'is-warning', red: 'is-danger', danger: 'is-danger', green: 'is-success', success: 'is-success', accent: 'is-progress', progress: 'is-progress' };

export default function EvalDashExecTab({
  L,
  grades,
  companyExcellentPct,
  summary,
  competencyGapList = null,
  depts,
  patterns,
  calibrationEnabled = true,
  nineBox,
  nineBoxPending = null,
  requests,
  statusMeta,
  presets,
  onNineBoxNameClick,
  onExportCsv,
  onOpenFilter,
  aiDiagnosis,
  onGenerateAiDiagnosis,
  deptLevels,
  deptLevel,
  onDeptLevelChange,
}) {
  // 바로가기 — 구역마다 ref 하나(한 객체에 모으면 린트가 «그리는 중 ref 읽기»로 본다)
  const j1Ref = useRef(null);
  const j2Ref = useRef(null);
  const j3Ref = useRef(null);
  const j4Ref = useRef(null);
  const [picked, setPicked] = useState(null);
  const [preset, setPreset] = useState(null);
  const [sort, setSort] = useState({ key: null, dir: 'desc' });
  // 9블록에서 이름을 다 편 칸(«y:x») · 부서 표 · 리더 표 찾기 칸
  const [openCells, setOpenCells] = useState(() => new Set());
  const [deptQuery, setDeptQuery] = useState('');
  const [leaderQuery, setLeaderQuery] = useState('');
  const go = (k) => ({ j1: j1Ref, j2: j2Ref, j3: j3Ref, j4: j4Ref })[k].current?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  const pick = (id) => {
    setPicked(id);
    onNineBoxNameClick?.(id);
  };
  const tone = (i) => (i === 0 ? 'is-top' : i === grades.length - 1 ? 'is-bottom' : 'is-mid');
  const yLabel = { recommended: L.dashNbRecommended, not_yet: L.dashNbNotYet, deferred: L.dashNbDeferred };
  const xLabel = { urgent: L.nbXUrgent, moderate: L.nbXModerate, maintain: L.nbXMaintain };
  const shownRequests = picked ? requests.filter((r) => r.memberId === picked) : requests;
  const scale = (max) => max ?? 5;
  const comp = summary?.hasCompetencyItems === false ? null : summary?.competencyAvg;
  const work = summary?.workAchievementAvg;
  const gap = comp != null && work != null ? Math.round((work - comp) * 10) / 10 : null;

  const sortVal = (d, key) =>
    key === 'dept'
      ? d.dept
      : key === 'total'
        ? d.total
        : key === 'comp'
          ? d.competencyAvg ?? -1
          : key === 'work'
            ? d.workAchievementAvg ?? -1
            : key === 'achieve'
              ? d.avgAchieve ?? -1
              : d.gradeCounts.find((g) => `grade:${g.gradeKey}` === key)?.count ?? 0;
  const sortedDepts = sort.key
    ? [...depts].sort((a, b) => {
        const va = sortVal(a, sort.key);
        const vb = sortVal(b, sort.key);
        const c = typeof va === 'string' ? va.localeCompare(vb, 'ko') : va - vb;
        return sort.dir === 'asc' ? c : -c;
      })
    : depts;
  const shownDepts = dashFilter(sortedDepts, deptQuery, (d) => `${d.dept ?? ''} ${d.group ?? ''}`);
  const shownPatterns = dashFilter(patterns, leaderQuery, (p) => `${p.name ?? ''} ${p.dept ?? ''}`);
  const sortHead = (key, label, extra = {}) => (
    <RosterTable.HeadCell key={key} {...extra} aria-sort={sort.key === key ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <Button
        className={`evd-sort${sort.key === key ? ' is-on' : ''}`}
        onClick={() => setSort((s) => ({ key, dir: s.key === key && s.dir === 'desc' ? 'asc' : 'desc' }))}
        aria-label={`${label} ${L.dashSortWord}`}
      >
        {label}
        <span className="evd-sort-caret" aria-hidden="true"><ChevronDownGlyph size={12} /></span>
      </Button>
    </RosterTable.HeadCell>
  );

  const lenient = patterns.filter((p) => p.tendency === 'lenient');
  const tendency = {
    lenient: { label: L.lpTagLenient, tone: 'is-warning' },
    strict: { label: L.lpTagStrict, tone: 'is-progress' },
    balanced: { label: L.lpTagBalanced, tone: '' },
  };

  return (
    <div className="evd-exec" data-testid="evs-exec">
      <nav className="evd-jump" aria-label={L.dashJumpLabel}>
        <span className="evd-jump-links">
          {['j1', 'j2', 'j3', 'j4'].map((k) => (
            <Button key={k} variant="ghost" size="sm" onClick={() => go(k)} data-testid={`evs-exec-tab-${k}`}>
              {L[`dashJump${k.toUpperCase()}`]}
            </Button>
          ))}
        </span>
        <p className="evd-jump-access">{L.execBanner}</p>
      </nav>

      {/* J3 — 9블록 + 승진 요청 */}
      <section className="evd-sec" ref={j3Ref} data-testid="evs-exec-j3">
        <h2 className="evd-sec-title">{L.dashExecJ3}</h2>
        <div className="evx-panel evd-split is-3-2">
          <div>
            <div className="evx-panel-head">
              <h3 className="evx-panel-title">{L.nbTitle}</h3>
            </div>
            {nineBox?.viewableCount === 0 ? (
              <p className="evd-foot" data-testid="evs-nb-no-viewable">{L.nbNoViewable}</p>
            ) : !nineBox || nineBox.assessedCount === 0 ? (
              <p className="evd-foot" data-testid="evs-nb-empty">{L.nbEmpty}</p>
            ) : nineBoxPending ?? (
              <div className="evd-nine" data-testid="evs-ninebox">
                <span />
                {X_KEYS.map((x) => (
                  <span className="evd-nine-axis" key={x}>{xLabel[x]}</span>
                ))}
                {Y_KEYS.map((y) => (
                  <div className="evd-nine-row" key={y}>
                    <span className="evd-nine-axis is-row">{yLabel[y]}</span>
                    {X_KEYS.map((x) => {
                      const ms = nineBox.cells?.[y]?.[x] ?? [];
                      return (
                        <div className="evd-nine-cell" key={x} data-testid={`evs-nb-cell-${y}-${x}`}>
                          {ms.length === 0 ? (
                            <span className="evd-muted">{'\u00a0'}</span>
                          ) : (
                            <>
                              <span className="evd-nine-count">{ms.length}{L.unit}</span>
                              <span className="evd-nine-names">
                                {(openCells.has(`${y}:${x}`) ? ms : ms.slice(0, NB_NAME_FOLD)).map((m) => (
                                  <Button key={m.memberId} className="evd-name-link" onClick={() => pick(m.memberId)}>
                                    {m.name || m.memberId}
                                  </Button>
                                ))}
                                {ms.length > NB_NAME_FOLD && (
                                  <Button
                                    className="evd-link evd-nine-more"
                                    aria-expanded={openCells.has(`${y}:${x}`)}
                                    onClick={() =>
                                      setOpenCells((prev) => {
                                        const next = new Set(prev);
                                        if (!next.delete(`${y}:${x}`)) next.add(`${y}:${x}`);
                                        return next;
                                      })
                                    }
                                    data-testid={`evs-nb-more-${y}-${x}`}
                                  >
                                    {openCells.has(`${y}:${x}`) ? L.dashFoldLess : String(L.dashNbMore).split('{n}').join(String(ms.length - NB_NAME_FOLD))}
                                  </Button>
                                )}
                              </span>
                            </>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            )}
            <div className="evd-foot evd-notes">
              <p>{L.nbConfidential}</p>
              <p>{L.dashNbCaption}</p>
            </div>
          </div>
          <div data-testid="evs-exec-pr">
            <div className="evx-panel-head">
              <h3 className="evx-panel-title">{L.prTitle}</h3>
              {picked && (
                <span className="evx-panel-tools">
                  <Button className="evd-link" onClick={() => setPicked(null)}>{L.prShowAll}</Button>
                </span>
              )}
            </div>
            <div className="evd-tools">
              {presets.map((p) => (
                <Button
                  key={p.id}
                  className="evd-chip"
                  aria-pressed={preset === p.id}
                  onClick={() => setPreset((v) => (v === p.id ? null : p.id))}
                  data-testid="evs-j4-pill"
                >
                  {p.isShared ? L.j4Shared : L.j4Personal} · {p.name}
                </Button>
              ))}
              {onOpenFilter && (
                <Button variant="ghost" size="sm" onClick={() => onOpenFilter()} data-testid="evs-j3-filter">
                  <FunnelGlyph size={14} />
                  {L.dashFilter}
                </Button>
              )}
              <Button variant="ghost" size="sm" className="evtl-plain" onClick={() => setPreset(null)}>{L.j4Reset}</Button>
              {onExportCsv && (
                <Button variant="ghost" size="sm" onClick={() => onExportCsv()}>
                  <DownloadGlyph size={14} />
                  {L.j4Csv}
                </Button>
              )}
            </div>
            <div className="evd-req-scroll">
            {shownRequests.length === 0 ? (
              <p className="evd-foot">{L.prEmpty}</p>
            ) : (
              shownRequests.map((r) => (
                <article key={`${r.memberId}-${r.requesterId}`} data-testid="evs-pr-item">
                  <div className="evd-req-head evd-line-top">
                    <span className="evd-em-text">{r.memberName}</span>
                    <span className="evd-req-meta">
                      {r.dept} · {L.prRequester}: {r.requesterName}
                    </span>
                    {statusMeta[r.status] && (
                      <span className={`evd-tone is-strong ${TONE_CLASS[statusMeta[r.status].tone] ?? ''}`}>{statusMeta[r.status].label}</span>
                    )}
                  </div>
                  <dl className="evd-req-facts">
                    {[
                      [L.prF1, r.evalHistorySummary],
                      [L.prF2, r.reviewBackground],
                      [L.prF3, r.levelRoleExamples],
                      [L.prF4, r.additionalNotes],
                      [L.prCommitteeNote, r.committeeNote],
                    ]
                      .filter(([, v]) => v)
                      .map(([k, v]) => (
                        <div key={k}>
                          <dt>{k}</dt>
                          <dd>{v}</dd>
                        </div>
                      ))}
                  </dl>
                </article>
              ))
            )}
            </div>
          </div>
        </div>
      </section>

      {/* J1 — 전사 서머리 */}
      <section className="evd-sec" ref={j1Ref} data-testid="evs-exec-j1">
        <h2 className="evd-sec-title">
          {L.dashExecJ1}
          <small>{L.dashExecJ1Sub}</small>
        </h2>
        <div className="evx-panel evd-split is-3">
          <div>
            <div className="evx-panel-head">
              <h3 className="evx-panel-title">{L.j1DistTitle}</h3>
              {grades.some((g) => g.guidelinePct != null) && (
                <span className="evx-panel-tools evd-keys">
                  <span className="evd-key">
                    <span className="evd-swatch is-guide" aria-hidden="true" />
                    {L.guidelineLabel}
                  </span>
                </span>
              )}
            </div>
            <div className="evd-meters" data-testid="evs-j1-dist-cells">
              {grades.map((g, i) => (
                <div className="evd-meter-block" key={g.gradeKey}>
                  <span className="evd-kv">
                    <span className="evd-kv-key">
                      {g.label}
                      {g.guidelinePct != null && <small>{L.guidelineLabel} {g.guidelinePct}%</small>}
                    </span>
                    <span className="evd-kv-value">{g.count}{L.unit} ({g.pct}%)</span>
                  </span>
                  <span className="evd-bar-wrap">
                    <span className={`evd-bar ${tone(i)}`}>
                      <span className="evd-bar-fill" style={{ width: `${Math.min(100, g.pct)}%` }} />
                    </span>
                    {g.guidelinePct != null && <span className="evd-guide" style={{ left: `${g.guidelinePct}%` }} aria-hidden="true" />}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div data-testid="evs-j1-ratio">
            <div className="evx-panel-head">
              <h3 className="evx-panel-title">{L.j1RatioTitle}</h3>
            </div>
            <div className="evd-meters">
              {summary?.hasCompetencyItems === false && <p className="evd-prose" data-testid="evs-j1-no-competency">{L.j1NoCompetency}</p>}
              {[
                comp == null ? null : { key: 'comp', label: L.dashCompLabel, val: comp, max: scale(summary?.competencyScaleMax), cls: 'is-mid' },
                { key: 'work', label: L.dashWorkLabel, val: work, max: scale(summary?.workAchievementScaleMax), cls: 'is-brand' },
              ]
                .filter(Boolean)
                .map((r) => (
                  <div className="evd-meter-block" key={r.key}>
                    <span className="evd-kv">
                      <span className="evd-kv-key">{r.label}</span>
                      <span className="evd-kv-value">{r.val != null ? `${r.val.toFixed(1)} / ${r.max}` : ''}</span>
                    </span>
                    <span className={`evd-bar ${r.cls}`}>
                      <span className="evd-bar-fill" style={{ width: `${r.val != null ? (r.val / r.max) * 100 : 0}%` }} />
                    </span>
                  </div>
                ))}
              {gap != null && gap !== 0 && (
                <p className="evd-prose">
                  {gap > 0 ? L.dashGapLow : L.dashGapHigh} <strong>{Math.abs(gap).toFixed(1)}{L.dashPointWord}</strong>. {L.dashGapTail}
                </p>
              )}
              {competencyGapList}
            </div>
          </div>
          <div data-testid="evs-j1-ai">
            <div className="evx-panel-head">
              <h3 className="evx-panel-title">{L.dashAiTitle}</h3>
              {onGenerateAiDiagnosis && (
                <span className="evx-panel-tools">
                  <Button variant="ghost" size="sm" onClick={() => onGenerateAiDiagnosis()} data-testid="evs-j1-ai-create">
                    {L.dashAiCreate}
                  </Button>
                </span>
              )}
            </div>
            <div className="evd-meters">
              {aiDiagnosis?.text ? <p className="evd-prose">{aiDiagnosis.text}</p> : <p className="evd-fill">
                  <InfoGlyph size={16} />
                  {L.dashAiNone}
                </p>}
            </div>
          </div>
        </div>

        <div className="evx-panel" ref={j4Ref} data-testid="evs-j1-dept">
          <div className="evx-panel-head">
            <h3 className="evx-panel-title">{L.dashDeptSortTitle}</h3>
            {Array.isArray(deptLevels) && deptLevels.length > 1 && (
              <SegmentedControl ariaLabel={L.deptColDept} items={deptLevels} value={deptLevel} onChange={(v) => onDeptLevelChange?.(v)} />
            )}
            {depts.length > DASH_BIG_ROWS && (
              <span className="evd-search">
                <SearchInput value={deptQuery} onChange={(e) => setDeptQuery(e.target.value)} placeholder={L.deptSearch} data-testid="evs-j1-dept-search" />
              </span>
            )}
            <span className="evx-panel-tools">
              {onOpenFilter && (
                <Button variant="ghost" size="sm" onClick={() => onOpenFilter()} data-testid="evs-j4-filter">
                  <FunnelGlyph size={14} />
                  {L.dashFilter}
                </Button>
              )}
              <Button variant="ghost" size="sm" className="evtl-plain" onClick={() => setSort({ key: null, dir: 'desc' })} data-testid="evs-j4-reset">
                {L.j4Reset}
              </Button>
              {onExportCsv && (
                <Button variant="ghost" size="sm" onClick={() => onExportCsv()} data-testid="evs-j4-csv">
                  <DownloadGlyph size={14} />
                  {L.j4Csv}
                </Button>
              )}
            </span>
          </div>
          {depts.length === 0 ? (
            <p className="evd-foot">{L.deptDataEmpty}</p>
          ) : (
            <RosterTable fixed nowrap {...dashTableScroll(depts.length)} tableClassName="evx-table evd-table" testId="evs-j1-dept-table">
              <RosterTable.Head>
                {sortHead('dept', L.deptColDept, { width: '22%' })}
                {sortHead('total', L.deptColCount, { align: 'right' })}
                {(depts[0]?.gradeCounts ?? []).map((g) => sortHead(`grade:${g.gradeKey}`, g.label, { align: 'right' }))}
                {sortHead('comp', L.j1ColComp, { align: 'right' })}
                {sortHead('work', L.j1ColWork, { align: 'right' })}
                {sortHead('achieve', L.j1ColAchieve, { align: 'right' })}
              </RosterTable.Head>
              <RosterTable.Body>
                {shownDepts.length === 0 && (
                  <RosterTable.Row>
                    <RosterTable.Cell colSpan={5 + (depts[0]?.gradeCounts ?? []).length} className="evd-search-empty"><FilteredEmpty text={L.leaderSearchEmpty} by="search" onClear={() => setDeptQuery('')} testId="evs-j1-dept-search-empty" /></RosterTable.Cell>
                  </RosterTable.Row>
                )}
                {shownDepts.map((d) => (
                  <RosterTable.Row key={d.dept} data-testid="evs-j1-dept-row">
                    <RosterTable.Cell className="evd-em" title={d.group ? `${d.group} · ${d.dept}` : d.dept}>
                      {d.dept}
                      {d.group && <span className="evd-dept-group">{d.group}</span>}
                    </RosterTable.Cell>
                    <RosterTable.Cell align="right">{d.total}{L.unit}</RosterTable.Cell>
                    {d.gradeCounts.map((g) => (
                      <RosterTable.Cell align="right" key={g.gradeKey}>{g.count}{L.unit}</RosterTable.Cell>
                    ))}
                    <RosterTable.Cell align="right">{d.competencyAvg != null ? d.competencyAvg.toFixed(1) : ''}</RosterTable.Cell>
                    <RosterTable.Cell align="right">{d.workAchievementAvg != null ? d.workAchievementAvg.toFixed(1) : ''}</RosterTable.Cell>
                    <RosterTable.Cell align="right">{d.avgAchieve != null ? `${d.avgAchieve}%` : L.cwOkrHidden}</RosterTable.Cell>
                  </RosterTable.Row>
                ))}
              </RosterTable.Body>
            </RosterTable>
          )}
        </div>
      </section>

      {/* J2 — 리더 평가 패턴 */}
      <section className="evd-sec" ref={j2Ref} data-testid="evs-exec-j2">
        <h2 className="evd-sec-title">{L.dashExecJ2}</h2>
        <div className="evx-panel">
          <div className="evx-panel-head">
            <h3 className="evx-panel-title">
              {calibrationEnabled ? L.dashExecJ2Card : L.lpDistTitle}
              {calibrationEnabled && <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />}
            </h3>
            {patterns.length > DASH_BIG_ROWS && (
              <span className="evx-panel-tools evd-search">
                <SearchInput value={leaderQuery} onChange={(e) => setLeaderQuery(e.target.value)} placeholder={L.leaderSearch} data-testid="evs-exec-j2-search" />
              </span>
            )}
          </div>
          {lenient.length > 0 && companyExcellentPct != null && (
            <p className="evd-alert" data-testid="evs-exec-j2-lenient">
              {L.dashLenientLead}:{' '}
              {lenient
                .slice(0, LENIENT_FOLD)
                .map((p) => {
                  const top = p.gradeDistribution[0]?.pct ?? 0;
                  const d = top - companyExcellentPct;
                  return `${p.name}(${p.dept}): ${p.gradeDistribution[0]?.label ?? ''} ${L.dashRatioWord} ${top}% (${L.dashCompanyAvg} ${companyExcellentPct}% ${L.dashVsWord} ${d >= 0 ? '+' : '−'}${Math.abs(d)}%p)`;
                })
                .join(' · ')}
              {lenient.length > LENIENT_FOLD && ` ${String(L.dashNamesMore).split('{n}').join(String(lenient.length - LENIENT_FOLD))}`}
            </p>
          )}
          {patterns.length === 0 ? (
            <p className="evd-foot">{L.lpEmpty}</p>
          ) : (
            <RosterTable fixed nowrap {...dashTableScroll(patterns.length)} tableClassName="evx-table evd-table" testId="evs-exec-j2-table">
              <RosterTable.Head>
                <RosterTable.HeadCell width={200}>{L.lpColLeader}</RosterTable.HeadCell>
                <RosterTable.HeadCell width={160}>{L.lpColDept}</RosterTable.HeadCell>
                <RosterTable.HeadCell width={124}>{L.dashColTendency}</RosterTable.HeadCell>
                {calibrationEnabled && <RosterTable.HeadCell width={104}>{L.dashColAdjusted}</RosterTable.HeadCell>}
                <RosterTable.HeadCell>{(patterns[0]?.gradeDistribution ?? []).map((g) => g.label).join(' · ')}</RosterTable.HeadCell>
              </RosterTable.Head>
              <RosterTable.Body>
                {shownPatterns.length === 0 && (
                  <RosterTable.Row>
                    <RosterTable.Cell colSpan={calibrationEnabled ? 5 : 4} className="evd-search-empty"><FilteredEmpty text={L.leaderSearchEmpty} by="search" onClear={() => setLeaderQuery('')} testId="evs-exec-j2-search-empty" /></RosterTable.Cell>
                  </RosterTable.Row>
                )}
                {shownPatterns.map((p) => (
                  <RosterTable.Row key={p.leaderId} data-testid="evs-exec-j2-row">
                    <RosterTable.Cell>
                      <span className="evd-who">
                        <span className="evd-ava" aria-hidden="true">{(p.name || '?').slice(0, 1)}</span>
                        <span className="evd-who-name">{p.name || p.leaderId}</span>
                      </span>
                    </RosterTable.Cell>
                    <RosterTable.Cell>{p.dept}</RosterTable.Cell>
                    <RosterTable.Cell>
                      {tendency[p.tendency] && <span className={`evd-tone is-strong ${tendency[p.tendency].tone}`}>{tendency[p.tendency].label}</span>}
                    </RosterTable.Cell>
                    {calibrationEnabled && <RosterTable.Cell data-testid="evs-exec-j2-calib">{dashAdjusted(p, L.unit)}</RosterTable.Cell>}
                    <RosterTable.Cell>
                      <EvalDashDistBar grades={p.gradeDistribution} />
                    </RosterTable.Cell>
                  </RosterTable.Row>
                ))}
              </RosterTable.Body>
            </RosterTable>
          )}
        </div>
      </section>
    </div>
  );
}
