import ConfirmModal from '../shared/ConfirmModal.jsx';
import EvalPageEmpty from './EvalPageEmpty.jsx';
import Button from '../shared/Button.jsx';
import { ChevronRightIcon, InfoIcon } from './evalIcons.jsx';

/**
 * EvalTeamStatusCanvas — 매니저 「팀 평가 관리 › 평가 현황」.
 *
 * 시안 design-agent `screens/eval/team-status.html` (PLAN.md §3-C · 리더 정책 §2-A · §4.1~§4.3 · §5.13.2).
 * 기획 jsx 의 정사각형 카드 그리드를 시안이 «전폭 패널 하나 + 한 건 한 줄»로 바꿨다 —
 * 차수 묶음 머리(마감 · 미작성 인원) 아래 줄마다 대상자 · 셀프 리뷰 제출 여부 · 이전 등급 · 작성 상태.
 * 내 셀프 리뷰는 팀원 묶음 아래 따로 이름 붙은 묶음 한 줄이다.
 *
 * 값만 받아 그린다. 이동(작성 화면 · 셀프 리뷰 · 토스트)은 호출부가 손잡이로 한다.
 *
 * Props
 *   viewer        { name, title, roleLabel } — 패널 위 보는 사람 줄. 없으면 그리지 않는다
 *   state         'ready' | 'loading' | 'error'
 *   rounds        [{ id, label, due, pendingCount?, waitingCount?, rows }] — 차수 묶음. 차수 1 사이클은 묶음 하나
 *                 rows: [{ id, name, title, selfIncomplete?, prevGrade?, status, statusLabel?, note? }]
 *                 status: 'not_started' | 'in_progress' | 'submitted' | 'writable' | 'waiting' | 'closed'
 *   notOpen       하향 리뷰 기간 전 — 안내 한 줄 + 모든 줄을 누를 수 없게(빈 상태가 아니다 · §2-A)
 *   selfReview    { name, title, status } — 내 셀프 리뷰 줄. 없으면 묶음을 그리지 않는다
 *   empty         { title, body, actionLabel?, onAction? } — 빈 상태 4종(§2-A). 있으면 차수 묶음 대신 그린다
 *   onSelect(row, round)         누를 수 있는 줄
 *   onSelectWaiting(row, round)  앞 차수 대기 줄 — 작성 화면을 열지 않는다(호출부가 토스트, §5.13.2)
 *   onSelfReview()               내 셀프 리뷰 줄
 *   onRetry                      오류 블록의 [다시 시도]
 *   confirmRow                   셀프 리뷰 미제출 확인 창을 띄울 줄(§4.2 — 1차 줄에만). 없으면 창 없음
 *   onConfirmProceed / onConfirmCancel
 *   labels        문구 덮어쓰기
 */

const DEFAULT_LABELS = {
  title: '평가 진행 현황',
  hint: '팀원의 셀프 리뷰를 참고해 평가를 작성하세요',
  due: '마감 {due}',
  pending: '{count}명 미작성',
  waitingCount: '({count}명 앞 차수 대기)',
  notOpen: '하향 리뷰 기간이 아직 시작되지 않았습니다.',
  selfIncomplete: '셀프 미완료',
  prevGrade: '이전 {grade}',
  selfTitle: '내 셀프 리뷰',
  status: {
    not_started: '미시작',
    in_progress: '작성 중',
    submitted: '제출 완료',
    writable: '작성 가능',
    waiting: '앞 차수 제출 대기',
    closed: '기간 종료',
  },
  error: '평가 현황을 불러오지 못했습니다.',
  retry: '다시 시도',
  loading: '불러오는 중…',
  confirmTitle: '아직 셀프 리뷰를 제출하지 않았습니다. 셀프 리뷰 참고 없이 작성하시겠습니까?',
  confirmOk: '확인',
  confirmCancel: '취소',
};

// 상태 → 색 글자(시안 kit `.status--*` — 배지 대신 색 글자만, §13-4)
const STATUS_TONE = {
  not_started: 'neutral',
  in_progress: 'warning',
  submitted: 'success',
  writable: 'progress',
  waiting: 'neutral',
  closed: 'neutral',
};

const fill = (s, vars) => String(s).replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

function Who({ name, title, dimmed }) {
  return (
    <span className={`evts-who${dimmed ? ' is-dimmed' : ''}`}>
      <span className="evts-avatar" aria-hidden="true">
        {String(name || '').slice(0, 1)}
      </span>
      <span className="evts-who-text">
        <span className="evts-name">{name}</span>
        {title ? <span className="evts-role">{title}</span> : null}
      </span>
    </span>
  );
}

function Status({ status, label }) {
  return <span className={`evts-status evts-status--${STATUS_TONE[status] || 'neutral'}`}>{label}</span>;
}

function Row({ row, round, L, notOpen, onSelect, onSelectWaiting }) {
  const waiting = row.status === 'waiting';
  const off = notOpen || row.status === 'closed' || waiting;
  const label = row.statusLabel || L.status[row.status] || '';
  const cells = (
    <>
      <Who name={row.name} title={row.title} dimmed={off} />
      {row.note ? (
        <span className="evts-note">{row.note}</span>
      ) : (
        <>
          <span>{row.selfIncomplete ? <Status status="in_progress" label={L.selfIncomplete} /> : null}</span>
          <span className={`evts-prev${off && !waiting ? ' is-dimmed' : ''}`}>
            {row.prevGrade ? fill(L.prevGrade, { grade: row.prevGrade }) : null}
          </span>
        </>
      )}
      <span className="evts-state">
        <Status status={row.status} label={label} />
      </span>
      {off ? <span /> : <ChevronRightIcon size={16} />}
    </>
  );
  // 앞 차수 대기 줄은 눌러도 작성 화면을 열지 않고 호출부가 토스트를 띄운다(§5.13.2). 미오픈·기간 종료는 누를 수 없다.
  if (waiting && !notOpen && onSelectWaiting) {
    return (
      <button type="button" className="evts-row-btn is-off" onClick={() => onSelectWaiting(row, round)}>
        <span className="evts-row-grid">{cells}</span>
      </button>
    );
  }
  if (off || !onSelect) {
    return <div className={`evts-row${off ? ' is-off' : ''}`}>{cells}</div>;
  }
  return (
    <button type="button" className="evts-row-btn" onClick={() => onSelect(row, round)}>
      <span className="evts-row-grid">{cells}</span>
    </button>
  );
}

export default function EvalTeamStatusCanvas({
  viewer = null,
  state = 'ready',
  rounds = [],
  notOpen = false,
  selfReview = null,
  empty = null,
  onSelect,
  onSelectWaiting,
  onSelfReview,
  onRetry,
  confirmRow = null,
  onConfirmProceed,
  onConfirmCancel,
  labels,
}) {
  const L = { ...DEFAULT_LABELS, ...(labels || {}), status: { ...DEFAULT_LABELS.status, ...(labels?.status || {}) } };

  return (
    <div className="evc-root evts-root" data-testid="evts-root">
      {viewer ? (
        <div className="evts-persona">
          <Who name={viewer.name} title={viewer.title} />
          {viewer.roleLabel ? <span className="evts-role">{viewer.roleLabel}</span> : null}
        </div>
      ) : null}

      <section className="evts-panel">
        <div className="evts-panel-head">
          <h2 className="evts-panel-title">{L.title}</h2>
          {state === 'ready' && !notOpen && !empty && L.hint ? <span className="evts-panel-meta">{L.hint}</span> : null}
        </div>

        {state === 'loading' ? (
          <div className="evts-fill" role="status">
            {L.loading}
          </div>
        ) : state === 'error' ? (
          // 「없다」와 「못 불러왔다」를 같은 모양으로 보이지 않는다(§2-A)
          <div className="evts-fill is-error" role="alert">
            <p className="evts-fill-title">{L.error}</p>
            {onRetry ? (
              <Button variant="secondary" size="sm" className="evts-fill-btn" onClick={onRetry}>
                {L.retry}
              </Button>
            ) : null}
          </div>
        ) : empty ? (
          <div className="evts-fill-empty">
            <EvalPageEmpty
              data-testid="evts-empty"
              title={empty.title}
              description={empty.body}
              actions={empty.actionLabel && empty.onAction ? (
                <Button variant="secondary" size="sm" className="evts-fill-btn" onClick={empty.onAction}>
                  {empty.actionLabel}
                </Button>
              ) : null}
            />
          </div>
        ) : (
          <>
            {notOpen ? (
              <div className="evts-notice" role="status">
                <span className="evts-notice-icon" aria-hidden="true">
                  <InfoIcon size={20} />
                </span>
                <p>{L.notOpen}</p>
              </div>
            ) : null}
            {rounds.map((round) => (
              <div className="evts-rows" key={round.id}>
                <h3 className="evts-subhead">
                  <strong>{round.label}</strong> {fill(L.due, { due: round.due })}
                  {round.pendingCount != null ? (
                    <>
                      {' · '}
                      <span className="evts-subhead-count">{fill(L.pending, { count: round.pendingCount })}</span>
                    </>
                  ) : null}
                  {round.waitingCount ? ` ${fill(L.waitingCount, { count: round.waitingCount })}` : null}
                </h3>
                {round.rows.map((row) => (
                  <Row
                    key={row.id}
                    row={row}
                    round={round}
                    L={L}
                    notOpen={notOpen}
                    onSelect={onSelect}
                    onSelectWaiting={onSelectWaiting}
                  />
                ))}
              </div>
            ))}
          </>
        )}

        {/* 내 셀프 리뷰 — 팀원 묶음과 다른 일이라 아래의 따로 이름 붙은 묶음(시안 team-status.html) */}
        {selfReview && state === 'ready' ? (
          <div className="evts-rows evts-self">
            <h2 className="evts-subhead">
              <strong>{L.selfTitle}</strong>
            </h2>
            <Row
              row={{ id: 'self', ...selfReview }}
              round={null}
              L={L}
              notOpen={false}
              onSelect={onSelfReview ? () => onSelfReview() : undefined}
            />
          </div>
        ) : null}
      </section>

      {confirmRow ? (
        <ConfirmModal
          title={L.confirmTitle}
          confirmLabel={L.confirmOk}
          cancelLabel={L.confirmCancel}
          onConfirm={() => onConfirmProceed?.(confirmRow)}
          onCancel={() => onConfirmCancel?.()}
          testId="evts-self-missing"
        />
      ) : null}
    </div>
  );
}
