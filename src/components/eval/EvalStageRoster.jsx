import { Fragment, useState } from 'react';
import AvatarPhoto from './AvatarPhoto.jsx';
import LoadMoreButton from '../shared/LoadMoreButton.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { CheckCircleIcon, MailIcon } from './evalIcons.jsx';
import Select from '../shared/Select.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import Button from '../shared/Button.jsx';

/**
 * EvalStageRoster — 진행 현황 «단계 상세»의 「미완료 N / 완료 N」 두 명단과
 * 「미완료 일괄 리마인더」 버튼. 정책 `screen-eval-cycle-hr.policy.md` §6.8 (PW-854).
 *
 * 순수 표현이다. 🔴 **누가 미완료인지·리마인더가 누구에게 가는지를 여기서 정하지 않는다** —
 * 하향 리뷰는 명단(피평가자)과 받는 사람(리더)이 달라서, 그 판정은 서버가 하고 여기는 받은
 * 명단을 그린다. 줄의 부속 정보(`sub`)도 호출부가 사람이 읽는 말로 만들어 넘긴다.
 *
 * 발송 기록(`EvalReminderDispatchLog`)은 이 아래에 놓는다 — 기획서가 정한 자리다(§6.10.1).
 */
function initial(name) {
  const s = (name || '').trim();
  return s ? s.slice(0, 1) : '?';
}

function Group({ testId, title, tone, list, emptyLabel, renderAction, pageSize, moreLabel }) {
  // 2026-12-09 «직원 1,000명 기준» — 명단이 길면 `pageSize` 줄씩 끊어 그리고 [더 보기]로 잇는다. 머리 숫자는 전체 인원 그대로다.
  const [limit, setLimit] = useState(pageSize > 0 ? pageSize : Infinity);
  const shown = list.length > limit ? list.slice(0, limit) : list;
  return (
    <div className={`evmon-roster-group tone-${tone}`} data-testid={testId}>
      <div className="evmon-roster-head">
        <span className="evmon-roster-title">{title}</span>
        <StatusBadge className={`evc-status-badge ${tone === 'pending' ? 'tone-warn' : 'tone-success'}`} data-testid={`${testId}-count`}>
          {list.length}
        </StatusBadge>
      </div>
      {list.length === 0 ? (
        <p className="evc-empty-sub evmon-roster-empty">{emptyLabel}</p>
      ) : (
        shown.map((row) => (
          <Fragment key={row.id}>
          <div className="evmon-roster-row" data-testid={`${testId}-row`}>
            <span className="evmon-roster-person">
              <span className="evmon-roster-avatar" aria-hidden="true">
                {initial(row.name)}
                <AvatarPhoto photo={row.avatar} name={row.name} />
              </span>
              <span className="evmon-roster-who">
                <span className="evmon-roster-name">{row.name}</span>
                {row.detail?.pendingLabel && (
                  <StatusBadge className="evc-status-badge evp-unsol-pending" data-testid="evmon-roster-volunteers">
                    {row.detail.pendingLabel}
                  </StatusBadge>
                )}
                {row.detail?.changedLabel && (
                  <StatusBadge className="evc-status-badge evp-changed" data-testid="evmon-roster-changed">
                    {row.detail.changedLabel}
                  </StatusBadge>
                )}
              </span>
            </span>
            <span className="evmon-roster-sub">{row.sub}</span>
            <span className="evmon-roster-action">{renderAction(row)}</span>
          </div>
          {row.detail?.notice && (
            <p className="evts-role is-wrap evmon-roster-notice" data-testid="evmon-roster-notice">{row.detail.notice}</p>
          )}
          {row.detail?.open && row.detail.content}
          </Fragment>
        ))
      )}
      {list.length > shown.length && (
        <LoadMoreButton
          label={String(moreLabel ?? '더 보기 · {{rest}}명 남음').replace('{{rest}}', list.length - shown.length)}
          onClick={() => setLimit((n) => n + pageSize * 2)}
          testId={`${testId}-more`}
        />
      )}
    </div>
  );
}

function DetailToggle({ detail }) {
  return (
    <Button
      className="evc-btn is-ghost"
      disabled={!detail.onToggle}
      aria-expanded={!!detail.open}
      onClick={() => detail.onToggle?.()}
      data-testid="evmon-roster-detail-toggle"
    >
      {detail.label}
    </Button>
  );
}

export default function EvalStageRoster({
  /**
   * pivit-work PW-4482 — 리마인더를 보낼 리더가 없어 인사 담당자가 확정하는 행. 지정 단계가 없는 평가의
   * «동료 리뷰» 상세에서 두 명단 위에 선다. 비면 그리지 않는다. 행의 `detail`
   * (`{ label, open, onToggle, notice?, content?, changedLabel?, pendingLabel? }`)은 pending · done 에도 줄 수 있고,
   * 있으면 리마인더 자리에 그 버튼이 서고 펼치면 `content` 가 행 아래에 놓인다. `onToggle` 이 없으면 눌리지 않는다.
   */
  confirmRows = [],
  confirmTitle = '',
  /** `[{ id, name, avatar, sub, canRemind }]` — `canRemind=false` 면 그 줄은 보낼 곳이 없다(리더 없는 하향 리뷰 줄). */
  pending = [],
  /** `[{ id, name, avatar, sub }]` */
  done = [],
  pendingTitle = '미완료',
  doneTitle = '완료',
  emptyLabel = '해당 대상이 없습니다.',
  doneLabel = '완료',
  remindLabel = '리마인더',
  /** [pivit-work PW-2583] 주면 그 리뷰를 지금 쓸 수 있는 기간이 아니다 — 일괄·줄 리마인더를 끄고 이 말을 툴팁으로 띄운다. */
  remindClosedTip = null,
  /** 「미완료 일괄 리마인더」 버튼 글. 안 주면 버튼을 그리지 않는다. */
  remindAllLabel = '',
  /** 받는 사람이 0명이면 누를 수 없다 — 호출부가 서버가 준 인원으로 판정한다. */
  remindAllDisabled = false,
  busy = false,
  loading = false,
  loadingLabel = '불러오는 중…',
  error = null,
  retryLabel = '다시 시도',
  onRetry,
  onRemindAll,
  onRemindOne,
  /**
   * PW-1227 — 미완료 줄에 「리뷰어 추가」 고르기를 단다(동료 리뷰어 확정 명단에서 인사가 넣는다).
   * 줄마다 `row.addCandidates`(`[{ id, name, department?, retiringLabel? }]`)가 있어야 그려진다 — 고를 사람이
   * 없으면 그 줄엔 안 그린다. 안 주면 지금과 같다.
   */
  addLabel = '',
  onAdd,
  /** 명단마다 한 번에 그리는 줄 수. 0(기본)이면 전부 그린다. 넘는 줄은 [더 보기](`moreLabel`, `{{rest}}` = 남은 인원)로 잇는다. */
  pageSize = 0,
  moreLabel,
}) {
  if (error) {
    return (
      <p className="evc-empty-sub" data-testid="evmon-roster-error">
        {error}
        {onRetry && (
          <button type="button" className="evc-btn is-ghost" onClick={() => onRetry()} data-testid="evmon-roster-retry">
            {retryLabel}
          </button>
        )}
      </p>
    );
  }
  if (loading) {
    return <p className="evc-empty-sub" data-testid="evmon-roster-loading">{loadingLabel}</p>;
  }

  return (
    <div className={`evmon-roster${onAdd || [...confirmRows, ...pending, ...done].some((r) => r.detail) ? ' has-add' : ''}`} data-testid="evmon-roster">
      {remindAllLabel && onRemindAll && (
        <div className="evmon-roster-actions">
          <Tooltip content={remindClosedTip || undefined}>
            <button
              type="button"
              className="evc-btn is-ghost"
              disabled={!!remindClosedTip || remindAllDisabled || busy}
              onClick={() => onRemindAll()}
              data-testid="evmon-roster-remind-all"
            >
              <MailIcon size={14} /> {remindAllLabel}
            </button>
          </Tooltip>
        </div>
      )}
      {confirmRows.length > 0 && (
        <Group
          testId="evmon-roster-confirm"
          title={confirmTitle}
          tone="pending"
          list={confirmRows}
          pageSize={pageSize}
          moreLabel={moreLabel}
          emptyLabel={emptyLabel}
          renderAction={(row) => (
            <>
              {row.done && (
                <span className="evmon-roster-done">
                  <CheckCircleIcon size={14} /> {doneLabel}
                </span>
              )}
              <DetailToggle detail={row.detail} />
            </>
          )}
        />
      )}
      <Group
        testId="evmon-roster-pending"
        title={pendingTitle}
        tone="pending"
        list={pending}
        pageSize={pageSize}
        moreLabel={moreLabel}
        emptyLabel={emptyLabel}
        renderAction={(row) => row.detail ? <DetailToggle detail={row.detail} /> : (
          <>
            {onAdd && row.addCandidates?.length > 0 && (
              <Select
                className="evc-input evp-add-select"
                searchable
                value=""
                disabled={busy}
                aria-label={addLabel}
                onChange={(e) => {
                  if (e.target.value) onAdd(row.id, e.target.value);
                }}
                data-testid="evmon-roster-add"
              >
                <option value="">{addLabel}</option>
                {row.addCandidates.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                    {c.department ? ` · ${c.department}` : ''}
                    {/* PW-2029 — 고르기 칸은 글만 담을 수 있어 «퇴사 예정 D-N»을 뒤에 잇는다. */}
                    {c.retiringLabel ? ` · ${c.retiringLabel}` : ''}
                  </option>
                ))}
              </Select>
            )}
            {onRemindOne && remindClosedTip ? (
              // [pivit-work PW-2583] 그 리뷰를 지금 쓸 수 있는 기간이 아니면 줄 버튼도 끄고 까닭을 말한다(정책 §6.8).
              <Tooltip content={remindClosedTip}>
                <Button className="evc-btn is-ghost" disabled data-testid="evmon-roster-remind-one">
                  {remindLabel}
                </Button>
              </Tooltip>
            ) : onRemindOne && row.canRemind !== false ? (
              <button
                type="button"
                className="evc-btn is-ghost"
                disabled={busy}
                onClick={() => onRemindOne(row.id)}
                data-testid="evmon-roster-remind-one"
              >
                {remindLabel}
              </button>
            ) : null}
          </>
        )}
      />
      <Group
        testId="evmon-roster-done"
        title={doneTitle}
        tone="done"
        list={done}
        pageSize={pageSize}
        moreLabel={moreLabel}
        emptyLabel={emptyLabel}
        renderAction={(row) => (
          <>
            <span className="evmon-roster-done">
              <CheckCircleIcon size={14} /> {doneLabel}
            </span>
            {row.detail && <DetailToggle detail={row.detail} />}
          </>
        )}
      />
    </div>
  );
}
