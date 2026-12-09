import SegmentedControl from '../shared/SegmentedControl.jsx';
import Select from '../shared/Select.jsx';

/**
 * EvalDashHeadCard — 성과평가 대시보드 여섯 탭이 똑같이 갖는 머리 판(조회 기간 · 사이클 메타 · 보관 안내).
 *
 * 원본: design-agent `screens/eval/dashboard-*.html` 의 `dash:head` 블록 — 패널 머리(기간 이름 · 완료 상태 글자 ·
 * 사이클 이름 · 조회 기간 세그먼트 + 기간 고르기) → 사실 한 줄(평가 기간 · 결과 발송 · 대상 · 제출 완료) →
 * 아래 흐린 보관 안내. PLAN §3-E `dashboard-summary.html` «머리». `EvalCycleSummaryCanvas` 가 `headCard` 를 받으면
 * 제목 머리 대신 이것을 그린다.
 *
 * 순수 컴포넌트 — 값은 모두 props.
 *
 * @param {object}   props.head        { periodLabel, statusLabel, statusTone?: 'success'|'progress', dates, sentAt? }
 * @param {string}   [props.cycleName]
 * @param {number}   props.total       대상 인원
 * @param {number}   props.done        제출 완료 인원
 * @param {number}   [props.archivedCount] 따로 보관 중인 퇴직자 수 — 0 이면 «제외» 표기와 보관 안내가 없다
 * @param {React.ReactNode} [props.archivedTitle] · [props.archivedBody] 보관 안내 두 마디(굵은 앞 · 흐린 뒤)
 * @param {Array}    [props.periods]   [{ cycleId, type: 'quarter'|'half'|'annual', name }]
 * @param {string}   [props.selectedCycleId]
 * @param {Function} [props.onPeriodChange] (cycleId) => void
 * @param {object}   props.L           문구 — periodLabel · periodQuarter · periodHalf · periodAnnual · hcDates · hcSent · hcTarget · hcArchived · hcDone · unit
 */
const TYPE_LABEL_KEY = { quarter: 'periodQuarter', half: 'periodHalf', annual: 'periodAnnual' };

export default function EvalDashHeadCard({
  head,
  cycleName,
  total,
  done,
  archivedCount = 0,
  archivedTitle,
  archivedBody,
  periods = [],
  selectedCycleId,
  onPeriodChange,
  L,
}) {
  const current = periods.find((p) => p.cycleId === selectedCycleId);
  const currentType = current?.type ?? periods[0]?.type;
  const types = ['quarter', 'half', 'annual'].filter((t) => periods.some((p) => p.type === t));
  const ofType = periods.filter((p) => p.type === currentType);
  return (
    <header className="evs-hc" data-testid="evs-head-card">
      <div className="evs-hc-head">
        <h2 className="evs-hc-title">{head.periodLabel}</h2>
        {head.statusLabel && (
          <span className={`evs-hc-status is-${head.statusTone ?? 'success'}`} data-testid="evs-head-status">
            {head.statusLabel}
          </span>
        )}
        {cycleName && <span className="evs-hc-name">{cycleName}</span>}
        {periods.length > 0 && (
          <div className="evs-hc-period" data-testid="evc-period">
            <span className="evs-hc-period-label">{L.periodLabel}</span>
            <SegmentedControl
              ariaLabel={L.periodLabel}
              items={types.map((t) => ({ value: t, label: L[TYPE_LABEL_KEY[t]], testId: `evc-period-type-${t}` }))}
              value={currentType}
              onChange={(t) => {
                const latest = periods.find((p) => p.type === t);
                if (latest && latest.cycleId !== selectedCycleId) onPeriodChange?.(latest.cycleId);
              }}
            />
            <Select
              className="dp-input dp-select evs-hc-select"
              value={selectedCycleId ?? ''}
              onChange={(e) => onPeriodChange?.(e.target.value)}
              options={ofType.map((p) => ({ value: p.cycleId, label: p.name }))}
              data-testid="evc-period-select"
            />
          </div>
        )}
      </div>
      <p className="evs-hc-facts" data-testid="evs-head-facts">
        <span>
          {L.hcDates} <strong>{head.dates}</strong>
        </span>
        {head.sentAt && (
          <span>
            {L.hcSent} <strong>{head.sentAt}</strong>
          </span>
        )}
        <span>
          {L.hcTarget}{' '}
          <strong>
            {total}
            {L.unit}
          </strong>
          {archivedCount > 0 && <> · {L.hcArchived.split('{n}').join(String(archivedCount))}</>}
        </span>
        <span>
          {L.hcDone}{' '}
          <strong>
            {done}
            {L.unit}
          </strong>
        </span>
      </p>
      {archivedCount > 0 && (
        <p className="evs-hc-archived" role="status" data-testid="evs-archived-notice">
          <strong>{archivedTitle}</strong> · {archivedBody}
        </p>
      )}
    </header>
  );
}
