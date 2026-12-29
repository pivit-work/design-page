import { useEffect, useRef } from 'react';
import Button from '../shared/Button.jsx';
import WordTip from '../shared/WordTip.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import { FieldInfo } from './evalFieldMeta.jsx';
import FilteredEmpty from '../shared/FilteredEmpty.jsx';

/**
 * EvalDashRevieweeTab — 성과평가 대시보드 탭 E «피평가자별 통합 요약» 본문(2026-12-09 시안 배치).
 *
 * 원본: design-agent `screens/eval/dashboard-reviewee.html` · PLAN §3-E. 한 패널을 세로선으로 —
 * 왼쪽 320 목록(부서별 묶음 머리 · 한 줄에 이름 · 요약 상태 · 등급 색 글자, 고른 줄은 옅은 면) |
 * 오른쪽 상세(결론 → 근거): 머리(아바타 · 이름 · 부서 · 최종 등급 · 이전/다음 구성원) → «캘리브레이션 결과» 줄 →
 * 위 선 + «통합 요약» 검수 줄(상태 · 조직장만 쓰는 버튼) → 셀프 · 동료 · 매니저 요약 세 줄(왼쪽 168 이름 칸).
 *
 * 순수 컴포넌트 — 목록·상세·고른 사람은 모두 props.
 *
 * @param {object}   props.L
 * @param {Array}    props.groups        [{ dept, members: [{ memberId, name, gradeLabel?, status }] }]
 * @param {string}   [props.selectedId]
 * @param {Function} [props.onSelect]    (memberId) => void — 목록 줄 · 이전/다음
 * @param {object}   [props.detail]      memberDetail (integratedSummary · manager · calibration)
 * @param {boolean}  [props.loading]
 * @param {Function} props.statusLabel   (status) => 글자
 * @param {Function} props.gradeTone     (gradeLabel) => 'success'|'progress'|'danger'|''
 * @param {boolean}  [props.viewerIsHr]  HR 은 조회만 — 버튼은 꺼지고 안내 글
 * @param {Function} [props.onGenerate]  (regenerate) => void
 * @param {Function} [props.onReview]    () => void
 * @param {Function} [props.onOpenCalibSource]   캘리브레이션 결과 «원본 보기»
 * @param {Function} [props.onOpenManagerSource] (memberId) => void — 매니저 요약 «원본 보기»
 * @param {string}   [props.query]       목록 찾기 칸 글자(캔버스가 든다)
 * @param {Function} [props.onQuery]     (text) => void — 주면 목록 머리 아래에 찾기 칸이 선다
 * @param {number}   [props.total]       거르기 전 전체 인원 — 목록 머리에 «1,000명»(찾는 중이면 «8 / 1,000명»)
 */
const STATUS_TONE = { reviewed: 'success', unreviewed: 'warning', draft: 'warning', generating: 'progress' };

export default function EvalDashRevieweeTab({
  L,
  groups,
  selectedId,
  onSelect,
  detail,
  loading,
  statusLabel,
  gradeTone,
  viewerIsHr,
  onGenerate,
  onReview,
  onOpenCalibSource,
  onOpenManagerSource,
  query,
  onQuery,
  total,
}) {
  const flat = groups.flatMap((g) => g.members);
  // 고른 사람이 목록 칸 밖(아래쪽 부서)에 있으면 칸 안에서만 그 줄로 내린다 — 페이지는 움직이지 않는다.
  const scrollRef = useRef(null);
  useEffect(() => {
    const box = scrollRef.current;
    const row = box?.querySelector('[aria-current="true"]');
    if (!box || !row) return;
    const top = row.offsetTop - box.offsetTop;
    if (top < box.scrollTop || top + row.offsetHeight > box.scrollTop + box.clientHeight) {
      box.scrollTop = Math.max(0, top - box.clientHeight / 3);
    }
  }, [selectedId]);
  const at = flat.findIndex((m) => m.memberId === selectedId);
  const prev = at > 0 ? flat[at - 1] : null;
  const next = at >= 0 && at < flat.length - 1 ? flat[at + 1] : null;
  const summary = detail?.integratedSummary;
  const sStatus = summary?.status ?? 'none';
  const calib = detail?.calibration;
  const calibNote = calib?.history?.[calib.history.length - 1]?.note;
  const sources = [
    { key: 'self', title: L.reSelfTitle, text: summary?.selfSummary },
    { key: 'peer', title: L.rePeerTitle, text: summary?.peerSummary },
    { key: 'manager', title: L.reManagerTitle, text: summary?.managerSummary },
  ];

  return (
    <section className="evx-panel evd-split" data-testid="evs-reviewee">
      <aside className="evd-split-list" data-testid="evs-re-list">
        <div className="evx-panel-head">
          <h2 className="evx-panel-title">{L.reListTitle}</h2>
          {total > 0 && <span className="evx-panel-meta" data-testid="evs-re-count">{query ? `${flat.length} / ${total}` : total}{L.unit}</span>}
          <span data-testid="evs-re-access-info">
            <FieldInfo description={L.reAccessNote} />
          </span>
        </div>
        {/* 큰 조직(직원 1,000명) — 이름 · 부서로 찾고, 목록은 칸 안에서 스크롤한다. `onQuery` 를 안 주면 찾기 칸이 없다. */}
        {onQuery && (
          <div className="evd-split-search">
            <SearchInput value={query ?? ''} onChange={(e) => onQuery(e.target.value)} placeholder={L.reSearch} data-testid="evs-re-search" />
          </div>
        )}
        <div className="evd-split-scroll" ref={scrollRef} data-testid="evs-re-scroll">
        {flat.length === 0 && (query
          ? <FilteredEmpty text={L.reSearchEmpty} by="search" onClear={() => onQuery('')} testId="evs-re-search-empty" />
          : <p className="evd-foot">{L.reEmptyList}</p>)}
        {groups.map((g) => (
          <div key={g.dept}>
            <p className="evd-subhead">{g.dept}</p>
            {g.members.map((m) => (
              <Button
                key={m.memberId}
                className={`evd-row${m.memberId === selectedId ? ' is-selected' : ''}`}
                aria-current={m.memberId === selectedId ? 'true' : undefined}
                onClick={() => onSelect?.(m.memberId)}
                data-testid={`evs-re-item-${m.memberId}`}
              >
                <span className="evd-ava" aria-hidden="true">{(m.name || '?').slice(0, 1)}</span>
                <span className="evd-row-title">{m.name || m.memberId}</span>
                <span className="evd-row-end">
                  <span className="evd-row-meta" data-status={m.status}>{statusLabel(m.status)}</span>
                  {m.gradeLabel && <span className={`evd-tone is-${gradeTone(m.gradeLabel)} is-strong`}>{m.gradeLabel}</span>}
                </span>
              </Button>
            ))}
          </div>
        ))}
        </div>
      </aside>

      <div data-testid="evs-re-detail">
        {loading ? (
          <p className="evd-foot">{L.reLoading}</p>
        ) : !selectedId ? (
          <p className="evd-foot" data-testid="evs-re-prompt">{L.reSelectPrompt}</p>
        ) : !detail ? (
          <p className="evd-foot">{L.reNoData}</p>
        ) : (
          <>
            <div className="evx-panel-head">
              <span className="evd-ava is-sm" aria-hidden="true">{(detail.name || '?').slice(0, 1)}</span>
              <h2 className="evx-panel-title evd-person-name">{detail.name || detail.memberId}</h2>
              <span className="evx-panel-meta">{detail.dept}</span>
              {detail.gradeLabel && (
                <span className={`evd-tone is-${gradeTone(detail.gradeLabel)} is-strong`}>
                  {L.reFinalGrade}: {detail.gradeLabel}
                </span>
              )}
              <span className="evx-panel-tools">
                <Button variant="ghost" size="sm" disabled={!prev} onClick={() => prev && onSelect?.(prev.memberId)} data-testid="evs-re-prev">
                  {L.dashRePrev}
                </Button>
                <Button variant="ghost" size="sm" disabled={!next} onClick={() => next && onSelect?.(next.memberId)} data-testid="evs-re-next">
                  {L.dashReNext}
                </Button>
              </span>
            </div>

            <div className="evd-block" data-testid="evs-re-calib">
              <div className="evd-block-head">
                <span className={`evd-block-title${calib?.finalGradeLabel ? '' : ' is-disabled'}`}>{L.reCalibTitle}</span>
                <WordTip text={L.calibrationHelp} label={L.calibrationHelpLabel} testId="word-help-calibration" />
                {calib?.finalGradeLabel && (
                  <span className={`evd-tone is-xs${calib.adjusted ? ' is-warning' : ''}`}>
                    {calib.adjusted ? L.reCalibAdjusted : L.reCalibOriginal}
                  </span>
                )}
                {calib?.finalGradeLabel && onOpenCalibSource && (
                  <Button className="evd-link" onClick={() => onOpenCalibSource(detail.memberId)} data-testid="evs-re-calib-source">
                    {L.reOpenSource}
                  </Button>
                )}
              </div>
              <p className={`evd-prose${calib?.finalGradeLabel ? '' : ' is-disabled'}`}>
                {calib?.finalGradeLabel ? calibNote ?? '' : L.reCalibEmpty}
              </p>
            </div>

            <div className="evd-line-top">
              <div className="evd-block-head evd-check" data-testid="evs-re-check">
                <span className="evd-block-title">{L.dashReSummary}</span>
                <span className={`evd-tone is-xs is-strong${STATUS_TONE[sStatus] ? ` is-${STATUS_TONE[sStatus]}` : ''}`}>{statusLabel(sStatus)}</span>
                <span className="evd-check-actions">
                  {viewerIsHr && <span className="evd-hint">{L.reGenerateLeaderOnly}</span>}
                  <Button
                    variant="ghost"
                    size="sm"
                    disabled={viewerIsHr || !onGenerate || sStatus === 'generating'}
                    onClick={() => onGenerate?.(sStatus !== 'none')}
                    data-testid="evs-re-generate"
                  >
                    {sStatus === 'none' ? L.reGenerateAction : L.reRegenerate}
                  </Button>
                  {sStatus !== 'none' && (
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={viewerIsHr || !onReview || sStatus === 'reviewed'}
                      onClick={() => onReview?.()}
                      data-testid="evs-re-review"
                    >
                      {L.reReviewComplete}
                    </Button>
                  )}
                </span>
              </div>
              {sStatus !== 'none' &&
                sources.map((s) => (
                  <div className="evd-source evd-line-top" key={s.key} data-testid={`evs-re-ai-${s.key}`}>
                    <div className="evd-source-label">
                      <span className="evd-em-text">{s.title}</span>
                      {s.key === 'manager' && detail.manager?.gradeLabel && (
                        <span className="evd-tone is-xs is-strong is-success">
                          {L.reManagerGrade}: {detail.manager.gradeLabel}
                        </span>
                      )}
                      {s.key === 'manager' && onOpenManagerSource && (
                        <Button className="evd-link" onClick={() => onOpenManagerSource(detail.memberId)} data-testid="evs-re-manager-source">
                          {L.reOpenSource}
                        </Button>
                      )}
                    </div>
                    <p className="evd-prose">{s.text || ''}</p>
                  </div>
                ))}
            </div>
          </>
        )}
      </div>
    </section>
  );
}
