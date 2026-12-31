import { useEffect, useRef, useState } from 'react';
import SectionLabel from './SectionLabel.jsx';
import { RestrictedNote } from './AdminEmployeeRecordModals.jsx';
import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import ModalShell from '../shared/ModalShell.jsx';
import { failureText } from '../shared/notifiedFailure.js';
import FormField from '../shared/FormField.jsx';
import DateInput from '../shared/DateInput.jsx';
import Select from '../shared/Select.jsx';
import { dayInText, rangeMark, spanText } from '../shared/displayDay.js';

const fill = (tpl, map) =>
  Object.entries(map).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(v ?? ''), String(tpl ?? ''));

/** `{시작일} ~ {끝난 날}` — 끝이 없으면 `{시작일} ~` */
export const absenceRange = (p) => (p.end ? spanText(p.start, p.end) : `${p.start} ${rangeMark()}`);

/** 어제(`YYYY-MM-DD`) — 고친 끝난 날의 위 끝. 오늘 이후로 늘리면 진행 중 휴직이 되고, 진행 중 휴직은 위 휴직 칸이 맡는다 */
export const dayBefore = (ymd) =>
  ymd ? new Date(Date.parse(`${ymd}T00:00:00Z`) - 86400000).toISOString().slice(0, 10) : undefined;

/**
 * 고친 값이 저장을 막는 까닭 — 없으면 null. 서버도 같은 판정을 한다(pivit-work PW-3811 · admin-spec §3.2.1 «PW-3811» ①).
 * 빈 날짜 · 끝난 날 < 시작일 · 끝난 날이 오늘 이후 · 다른 휴직 구간과 겹침 · 출처 «휴가 신청» 줄을 휴가 기간 밖으로 늘림.
 */
export function absenceEditError(draft, period, periods, L, today) {
  if (!draft.start || !draft.end) return L.dateRequired;
  if (draft.end < draft.start) return L.endBeforeStart;
  if (today && draft.end >= today) return L.endNotPast;
  // 잠긴 채 이미 시작한 줄은 지금 휴직(재직 상태가 아직 «휴직») — 종료일이 지났어도 끝이 열린 구간으로 본다(서버와 같은 판정)
  const ongoing = (o) => !o.editable && today && o.start <= today;
  if (
    periods.some(
      (o) => o.id !== period.id && o.start <= draft.end && (o.end === null || o.end >= draft.start || ongoing(o)),
    )
  )
    return L.overlap;
  // 지금 구간보다 넓힐 때만 막는다 — 일찍 복직한 휴가는 끝이 마지막 휴가 날(금요일)이라 구간 끝(일요일)보다 앞일 수 있다(서버와 같은 판정)
  const widened = period.leave && (
    (draft.start < period.leave.start && draft.start < period.start)
    || (draft.end > period.leave.end && draft.end > (period.end ?? period.leave.end)));
  if (period.source === 'leave_request' && widened)
    return fill(L.outsideLeave, { start: dayInText(period.leave.start), end: dayInText(period.leave.end) });
  return null;
}

/**
 * [고치기] 창 — 시작일 · 끝난 날 · 휴직 사유. 모양은 같은 페이지 기록 창(`adm-shell` + 칸 `FormField` · `DateInput` · `Select`).
 * [저장]은 변경 사유 창(§3.1-C «사유»와 같은 창)을 이 창 위에 띄운다 — 사유를 넣어 저장하면 둘 다 닫힌다.
 * 휴직 사유 칸은 구성원 창 «휴직 사유»와 같은 규칙(§3.2.1 «필수 여부» · «고른 뒤 안내») — 휴가 애드온을 켠 회사는 비면 저장을 막는다.
 */
function AbsenceEditModal({
  period, periods, labels, reasonLabels, reasonKeys, reasonNone, reasonRequired, reasonRequiredText, reasonHint, today, onNext, onClose,
}) {
  const L = labels;
  const [draft, setDraft] = useState({ start: period.start, end: period.end || '', reason: period.reason || '' });
  const error = absenceEditError(draft, period, periods, L, today);
  const reasonMissing = Boolean(reasonRequired) && !draft.reason;
  const blocked = Boolean(error) || reasonMissing;
  const maxEnd = dayBefore(today);
  return (
    <ModalShell
      title={L.editTitle}
      titleId="member-absence-edit-title"
      closeLabel={L.close}
      onClose={onClose}
      zIndex={1000}
      className="adm-shell"
      testId="member-absence-edit-modal"
      footer={
        <>
          <Button variant="secondary" onClick={onClose} data-testid="member-absence-edit-cancel">{L.cancel}</Button>
          <Button variant="primary" disabled={blocked}
            onClick={() => !blocked && onNext({ start: draft.start, end: draft.end, reason: draft.reason || null })}
            data-testid="member-absence-edit-save">{L.save}</Button>
        </>
      }
    >
      <Stack gap="lg">
        <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={L.start} required>
          <DateInput className="admin-emp-input" aria-label={L.start} value={draft.start} max={maxEnd}
            onChange={(v) => setDraft((d) => ({ ...d, start: v }))} data-testid="member-absence-edit-start" />
        </FormField>
        <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={L.end} required
          error={error || undefined} errorTestId="member-absence-edit-error">
          <DateInput className="admin-emp-input" aria-label={L.end} value={draft.end} max={maxEnd}
            onChange={(v) => setDraft((d) => ({ ...d, end: v }))} data-testid="member-absence-edit-end" />
        </FormField>
        <FormField className="admin-emp-field" labelClassName="admin-emp-field-label" label={L.reason} required={Boolean(reasonRequired)}
          error={reasonMissing ? reasonRequiredText : undefined} errorTestId="member-absence-edit-reason-error"
          hint={reasonHint?.(draft.reason)}>
          <Select className="admin-emp-input" aria-label={L.reason} value={draft.reason}
            onChange={(e) => setDraft((d) => ({ ...d, reason: e.target.value }))} data-testid="member-absence-edit-reason">
            <option value="">{reasonNone ?? ''}</option>
            {reasonKeys.map((k) => (
              <option key={k} value={k}>{reasonLabels?.[k] ?? ''}</option>
            ))}
          </Select>
        </FormField>
      </Stack>
    </ModalShell>
  );
}

/**
 * 구성원 상세 «근무·고용» 탭 재직 상태 아래 «휴직 이력» 묶음 (pivit-work PW-3811 · admin-spec §3.2.1 «PW-3811» ① ·
 * screen-admin-employees-detail.policy.md v1.13 «휴직 이력» 행). 휴가 애드온이 켜진 회사에서만 호스트가 넘긴다.
 *
 * 줄 = `{시작일} ~ {끝난 날}` · 휴직 사유 · 출처 배지(어드민 입력 / 휴가 신청) · [고치기] · [지우기]. 진행 중 · 예정 줄은 버튼 대신
 * 회색 «위 휴직 칸에서 고칩니다». 빈 목록 «휴직 이력이 없습니다». 고치기 · 지우기는 둘 다 변경 사유 창(`renderReason` — 구성원 창이
 * 쓰는 바로 그 창)을 거쳐 앱이 저장하고 새 목록을 돌려준다. 지우기의 확인 문장은 그 창 안(바뀌는 값과 사유 칸 사이)에 둔다.
 *
 * 모양 — 줄은 같은 페이지 «HR 기록» «성과» 평가 이력 줄(읽기 전용 회색 칸 `.admin-emp-manager-readonly` + 두 줄 글
 * `.admin-emp-ceo-text.admin-emp-perf-text` + 오른쪽 `.admin-emp-perf-side`), 배지는 같은 페이지 `StatusBadge`(`admin-pill` · neutral),
 * 버튼은 공용 `Button` sm(지우기 `danger-ghost`). 불러오는 중 · 실패 + [다시 시도] · 빈 안내는 «지급된 자산» 묶음과 같다.
 *
 * @param {{ onLoad: (memberId: string) => Promise<Array>,
 *   onSave: (memberId: string, period: object, next: object, reason: string) => Promise<Array>,
 *   onRemove: (memberId: string, period: object, reason: string) => Promise<Array>, labels: object }} props.absences
 * @param {(prompt: object) => import('react').ReactNode} props.renderReason 변경 사유 창을 그린다(구성원 창의 창 그대로)
 * @param {boolean} [props.reasonRequired] 휴가 애드온이 켜진 회사 — [고치기]의 휴직 사유가 필수(비면 `reasonRequiredText` · 저장 막음)
 * @param {(reason: string) => string|undefined} [props.reasonHint] 휴직 사유 칸 아래 한 줄(고른 사유의 출근율 안내)
 * @param {string|null} [props.reloadKey] 패널 [저장]으로 재직 상태 · 휴직 칸이 바뀌면 달라지는 값 — 바뀌면 다시 읽는다(처음 null → 값은 빼고)
 * @param {string|null} [props.archivedNote] 퇴직 처리가 끝난 사람 — 따로 보관한 사유(`reasonSeparated`) 자리의 한 줄이고 [고치기] · [지우기]를 감춘다(pivit-work PW-4188 · 퇴사 정책 v1.74 §3-C)
 */
export default function MemberAbsenceHistorySection({
  memberId, absences, reasonLabels, reasonKeys = [], reasonNone, reasonRequired = false, reasonRequiredText, reasonHint,
  today, canEdit = true, leaveFieldsShown = true, renderReason, reloadKey = null, archivedNote = null, restrictedNote = null,
}) {
  const L = absences?.labels || {};
  const [state, setState] = useState({ status: 'loading', periods: [] });
  const [editing, setEditing] = useState(null);
  const [prompt, setPrompt] = useState(null);
  // 열람이 막힌 사람에게는 묻지도 않는다 — 서버가 거절해 «불러오지 못했습니다»로 보인다 (pivit-work PW-4308)
  const load = restrictedNote ? undefined : absences?.onLoad;
  useEffect(() => {
    if (state.status !== 'loading' || !load || !memberId) return undefined;
    let alive = true;
    Promise.resolve(load(memberId))
      .then((periods) => { if (alive) setState({ status: 'ready', periods: periods || [] }); })
      .catch(() => { if (alive) setState({ status: 'error', periods: [] }); });
    return () => { alive = false; };
  }, [state.status, load, memberId]);
  const reload = () => setState((s) => ({ status: 'loading', periods: s.periods }));
  const periods = state.periods;
  const lastKey = useRef(reloadKey);
  useEffect(() => {
    const prev = lastKey.current;
    lastKey.current = reloadKey;
    if (prev !== null && reloadKey !== null && prev !== reloadKey) reload();
  }, [reloadKey]);
  // 서버가 아직 맞추지 않은 줄(`pending:` — 방금 «재직» · 휴직을 저장함)은 잠깐 뒤 다시 읽어 [고치기] · [지우기]를 연다
  const isPending = (p) => String(p.id).startsWith('pending:');
  const pendingTries = useRef(0);
  const hasPending = state.status === 'ready' && periods.some(isPending);
  useEffect(() => {
    if (!hasPending) { pendingTries.current = 0; return undefined; }
    if (pendingTries.current >= 20) return undefined;
    pendingTries.current += 1;
    const t = setTimeout(reload, 3000);
    return () => clearTimeout(t);
  }, [hasPending, periods]);

  /** 변경 사유 창 — 보내는 동안 잠그고(`pending`), 실패하면 창을 연 채 안내(`error`) · 줄이 바뀐 실패면 목록도 다시 읽는다 */
  const ask = ({ period, after, reasonAfter, extra, send }) => {
    const before = absenceRange(period);
    const reasonChanged = reasonAfter !== undefined && (reasonAfter || null) !== (period.reason || null);
    const reasonText = (key) => (key ? reasonLabels?.[key] ?? '' : null);
    const base = {
      seq: Date.now(),
      // 변경 이력에 남는 줄과 같다
      changes: [
        { field: 'absencePeriod', label: L.historyField, before, after },
        ...(reasonChanged
          ? [{ field: 'leaveOfAbsenceReason', label: L.reason, before: reasonText(period.reason), after: reasonText(reasonAfter) }]
          : []),
      ],
      extra,
      onCancel: () => setPrompt(null),
    };
    const submit = async (reason) => {
      setPrompt((p) => p && { ...p, pending: true, error: null });
      try {
        const list = await send(reason);
        setState({ status: 'ready', periods: list || [] });
        setPrompt(null);
        setEditing(null);
      } catch (e) {
        if (e?.stale) reload();
        setPrompt((p) => p && { ...p, pending: false, error: failureText(e, L.saveError) || null });
      }
    };
    setPrompt({ ...base, onSubmit: submit });
  };
  const startRemove = (p) =>
    ask({
      period: p,
      after: L.removed,
      extra: (
        <div className="admin-emp-manager-note admin-emp-absence-confirm" data-testid="member-absence-remove-confirm">
          {fill(L.removeConfirm, { range: dayInText(absenceRange(p)) })}
          {p.source === 'leave_request' && p.leave
            ? fill(L.removeLeaveSuffix, { type: p.leave.typeName || '', start: dayInText(p.leave.start), end: dayInText(p.leave.end) })
            : ''}
        </div>
      ),
      send: (reason) => absences.onRemove(memberId, p, reason),
    });

  let body;
  if (restrictedNote) {
    body = <RestrictedNote text={restrictedNote} testId="member-absence-history-restricted" />;
  } else if (state.status === 'error') {
    body = (
      <Stack gap="sm" testId="member-absence-history-error">
        <span className="admin-emp-status-date-note is-error" role="alert">{L.loadError}</span>
        <div>
          <Button variant="ghost" size="sm" onClick={reload} data-testid="member-absence-history-retry">{L.retry}</Button>
        </div>
      </Stack>
    );
  } else if (state.status === 'loading' && periods.length === 0) {
    body = <div className="admin-emp-status-date-note" data-testid="member-absence-history-loading">{L.loading}</div>;
  } else if (periods.length === 0) {
    body = <div className="admin-emp-detail-empty" data-testid="member-absence-history-empty">{L.empty}</div>;
  } else {
    body = (
      <Stack gap="sm" testId="member-absence-history-list">
        {periods.map((p) => {
          const reason = p.reason ? reasonLabels?.[p.reason] ?? '' : p.reasonSeparated && archivedNote ? archivedNote : '';
          return (
            <div key={p.id} className="admin-emp-manager-readonly admin-emp-absence-row" data-testid={`member-absence-row-${p.id}`}>
              <span className="admin-emp-ceo-text admin-emp-perf-text">
                <span className="admin-emp-manager-name" data-testid={`member-absence-row-${p.id}-range`}>{absenceRange(p)}</span>
                <span className="admin-emp-manager-note">
                  {reason && <>{reason}{' · '}</>}
                  <StatusBadge className="admin-pill" tone="neutral" data-testid={`member-absence-row-${p.id}-source`}>
                    {p.source === 'leave_request' ? L.sourceLeave : L.sourceAdmin}
                  </StatusBadge>
                </span>
              </span>
              {archivedNote ? null : p.editable ? (
                canEdit && (
                  <span className="admin-emp-section-head-actions admin-emp-perf-side">
                    <Button variant="secondary" size="sm" onClick={() => setEditing(p)} data-testid={`member-absence-row-${p.id}-edit`}>
                      {L.edit}
                    </Button>
                    <Button variant="danger-ghost" size="sm" onClick={() => startRemove(p)} data-testid={`member-absence-row-${p.id}-remove`}>
                      {L.remove}
                    </Button>
                  </span>
                )
              ) : isPending(p) || !leaveFieldsShown ? null : (
                <span className="admin-emp-manager-note admin-emp-perf-side" data-testid={`member-absence-row-${p.id}-ongoing`}>{L.ongoing}</span>
              )}
            </div>
          );
        })}
      </Stack>
    );
  }
  return (
    <div data-testid="member-absence-history">
      <SectionLabel>{L.section}</SectionLabel>
      {body}
      {editing && (
        <AbsenceEditModal
          period={editing}
          periods={periods}
          labels={L}
          reasonLabels={reasonLabels}
          reasonKeys={reasonKeys}
          reasonNone={reasonNone}
          reasonRequired={reasonRequired}
          reasonRequiredText={reasonRequiredText}
          reasonHint={reasonHint}
          today={today}
          onClose={() => setEditing(null)}
          onNext={(next) =>
            ask({
              period: editing,
              after: absenceRange(next),
              reasonAfter: next.reason,
              send: (reason) => absences.onSave(memberId, editing, next, reason),
            })
          }
        />
      )}
      {prompt && renderReason?.(prompt)}
    </div>
  );
}
