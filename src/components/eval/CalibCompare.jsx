/**
 * [pivit-work PW-3740 · PW-3753] 캘리브레이션 상대 비교 뷰 — 표에서 2 ~ 3명을 골라 나란히 본다.
 * 정본 spec-calibration.md §4.6 · screen-eval-cycle-summary.policy.md §10.G.4-A.
 *
 * 이 파일은 «고른 상태»와 비교 바 · 비교 창의 틀만 갖는다. 칸 안의 값(등급 칸 · 보상 칸 · 섹션 본문)은
 * 표와 펼친 상세가 쓰는 같은 그리기 함수를 캔버스가 넘긴다 — 표와 비교 화면이 따로 판정하지 않게.
 */
import { useEffect, useMemo, useRef, useState } from 'react';
import ModalShell from '../shared/ModalShell.jsx';
import Button from '../shared/Button.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import Skeleton from '../shared/Skeleton.jsx';
import Chip from '../shared/Chip.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { ChevronDownIcon, ChevronRightIcon, LockIcon } from './evalIcons.jsx';

export const COMPARE_MIN = 2;
export const COMPARE_MAX = 3;
/** 필터로 빠진 안내를 보이는 시간. */
export const NOTICE_MS = 5000;

const fmt = (s, vars) => String(s ?? '').replace(/\{(\w+)\}/g, (_, k) => (vars[k] ?? ''));

/**
 * 표가 바뀐 뒤 고른 사람을 다시 센다.
 * - 표(필터 결과)에 없지만 세션에는 있는 사람 → 필터로 빠짐. 선택에서 빼고 안내 수에 넣는다(§4.6 «필터로 고른 사람이 표에서 빠짐»).
 * - 세션에서도 사라진 사람(퇴직 처리 완료 · 대상 제외) → 조용히 뺀다(§4.6 엣지 «퇴직 처리 완료됨»).
 */
export function pruneCompare(picked, baseIds, shownIds) {
  const base = new Set(baseIds);
  const shown = new Set(shownIds);
  const next = picked.filter((id) => shown.has(id));
  const filteredOut = picked.filter((id) => !shown.has(id) && base.has(id)).length;
  return { next, filteredOut };
}

/**
 * 고른 상태 — 세션마다 따로, 저장하지 않는다(§4.6 «고른 상태가 남는 범위»).
 * 정렬 · 펼침은 `shownIds` 의 순서만 바꾸므로 선택이 남는다.
 */
export function useCalibCompare({ sessionId, baseIds, shownIds, editable, onLoad }) {
  const fresh = { session: sessionId, picked: [], open: false, openedEditable: false };
  const [state, setState] = useState(fresh);
  const [hint, setHint] = useState(false);
  const [notice, setNotice] = useState(0);
  // 표가 바뀌면(필터 · 프리셋 · 퇴직) 고른 사람을 다시 센다 — 효과가 아니라 그린 값에서 바로(React «앞 값 기억» 방식).
  const tableKey = `${sessionId}#${shownIds.join('|')}#${baseIds.join('|')}`;
  const [seenKey, setSeenKey] = useState(tableKey);
  let cur = state.session === sessionId ? state : fresh;
  if (seenKey !== tableKey) {
    setSeenKey(tableKey);
    if (state.session !== sessionId) {
      setState(fresh);
      setHint(false);
      setNotice(0);
    } else if (cur.picked.length > 0) {
      const { next, filteredOut } = pruneCompare(cur.picked, baseIds, shownIds);
      if (next.length !== cur.picked.length) {
        cur = { ...cur, picked: next, open: cur.open && next.length >= COMPARE_MIN };
        setState(cur);
        if (filteredOut > 0) setNotice(filteredOut);
      }
    }
  }

  // «필터에서 빠진 N명» 안내는 한 번만 — 잠시 보인 뒤 거둔다(§4.6 «안내 한 번»).
  useEffect(() => {
    if (!notice) return undefined;
    const t = setTimeout(() => setNotice(0), NOTICE_MS);
    return () => clearTimeout(t);
  }, [notice]);

  const setPicked = (fn) =>
    setState((s) => {
      const base = s.session === sessionId ? s : { session: sessionId, picked: [], open: false, openedEditable: false };
      const picked = fn(base.picked);
      return { ...base, picked, open: base.open && picked.length >= COMPARE_MIN };
    });
  const full = cur.picked.length >= COMPARE_MAX;
  return {
    picked: cur.picked,
    open: cur.open && cur.picked.length >= COMPARE_MIN,
    /** 창을 연 뒤 등급 칸이 «조회»로 바뀌었는가 — 위원장 이양 안내에 쓴다(§4.6 엣지). */
    lostEditable: cur.open && cur.openedEditable && !editable,
    full,
    hint,
    notice,
    isPicked: (id) => cur.picked.includes(id),
    toggle(id) {
      setNotice(0);
      if (cur.picked.includes(id)) {
        setHint(false);
        setPicked((p) => p.filter((x) => x !== id));
        return;
      }
      if (full) {
        setHint(true);
        return;
      }
      setHint(false);
      setPicked((p) => (p.includes(id) || p.length >= COMPARE_MAX ? p : [...p, id]));
    },
    showFullHint() {
      setHint(true);
    },
    remove(id) {
      setHint(false);
      setNotice(0);
      setPicked((p) => p.filter((x) => x !== id));
    },
    clear() {
      setHint(false);
      setNotice(0);
      setPicked(() => []);
    },
    replace(oldId, newId) {
      setPicked((p) => (p.includes(newId) ? p : p.map((x) => (x === oldId ? newId : x))));
      onLoad?.([newId]);
    },
    add(id) {
      setPicked((p) => (p.includes(id) || p.length >= COMPARE_MAX ? p : [...p, id]));
      onLoad?.([id]);
    },
    openCompare() {
      setHint(false);
      setNotice(0);
      setState((s) => ({ ...s, session: sessionId, open: true, openedEditable: !!editable }));
      // 비교 창의 상세 섹션은 펼친 상세와 같은 자료 — 아직 안 받은 사람만 부른다.
      onLoad?.(cur.picked);
    },
    close() {
      setState((s) => ({ ...s, open: false }));
    },
  };
}

/** 표 맨 왼쪽 칸. 3명이 골라져 있으면 나머지는 비활성 — 누르거나 올리면 안내(§4.6 «4번째를 고르려 함»). */
export function CalibCompareCheck({ L, row, cmp }) {
  const on = cmp.isPicked(row.memberId);
  const blocked = cmp.full && !on;
  return (
    <span
      className="evs-cw-cmp-check"
      title={blocked ? L.cwCmpFullHint : undefined}
      onMouseEnter={blocked ? () => cmp.showFullHint() : undefined}
    >
      <Checkbox
        checked={on}
        aria-disabled={blocked || undefined}
        aria-label={fmt(L.cwCmpPick, { name: row.name })}
        data-testid="evs-cw-cmp-check"
        onChange={() => cmp.toggle(row.memberId)}
      />
    </span>
  );
}

/** 화면 아래에 붙는 비교 바 — 2 ~ 3명일 때만. 1명이면 서지 않고, 필터로 빠졌다는 안내만 한 번 남는다. */
export function CalibCompareBar({ L, people, cmp }) {
  const n = people.length;
  if (n < COMPARE_MIN && !cmp.notice) return null;
  return (
    <div className="evs-cw-cmp-bar" role="region" aria-label={L.cwCmpBarLabel} data-testid="evs-cw-cmp-bar">
      {n >= COMPARE_MIN && (
        <>
          <span className="evs-cw-cmp-bar-count" data-testid="evs-cw-cmp-count">
            {fmt(L.cwCmpCount, { n })}
          </span>
          {n >= COMPARE_MAX && (
            <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-cmp-max">
              {L.cwCmpMax}
            </StatusBadge>
          )}
          {people.map((p) => (
            <Chip
              key={p.memberId}
              person={{ name: p.name }}
              onRemove={() => cmp.remove(p.memberId)}
              removeLabel={fmt(L.cwCmpRemoveChip, { name: p.name })}
              data-testid="evs-cw-cmp-chip"
            >
              {p.name}
            </Chip>
          ))}
        </>
      )}
      {cmp.hint && (
        <span className="evs-cw-cmp-bar-note" role="status" data-testid="evs-cw-cmp-hint">
          {L.cwCmpFullHint}
        </span>
      )}
      {cmp.notice > 0 && (
        <span className="evs-cw-cmp-bar-note" role="status" data-testid="evs-cw-cmp-notice">
          {fmt(L.cwCmpFilteredOut, { n: cmp.notice })}
        </span>
      )}
      <span className="evs-cw-cmp-bar-sp" />
      {n >= COMPARE_MIN && (
        <>
          <Button variant="secondary" size="sm" onClick={() => cmp.clear()} data-testid="evs-cw-cmp-clear">
            {L.cwCmpClear}
          </Button>
          <Button variant="primary" size="sm" onClick={() => cmp.openCompare()} data-testid="evs-cw-cmp-open">
            {fmt(L.cwCmpOpen, { n })}
          </Button>
        </>
      )}
    </div>
  );
}

/** «사람 바꾸기» · «+ 사람 더하기» 목록 — 후보는 지금 표에 보이는 사람, 비교 중인 사람은 흐리게 · 못 고름. */
function ComparePicker({ L, candidates, pickedIds, onPick, onClose, renderRank }) {
  const [q, setQ] = useState('');
  const ref = useRef(null);
  // 목록을 연 단추는 바깥이 아니다 — 다시 누르면 단추가 닫는다(누르는 순간 닫혔다 다시 열리지 않게).
  useDismissLayer(onClose, ref, '[data-cmp-picker-trigger]');
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase();
    return t ? candidates.filter((r) => String(r.name ?? '').toLowerCase().includes(t)) : candidates;
  }, [candidates, q]);
  return (
    <div ref={ref} className="evs-cw-cmp-picker tl-filter-menu" aria-label={L.cwCmpPickerLabel} data-testid="evs-cw-cmp-picker">
      <SearchInput
        size="sm"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={L.cwCmpPickerSearch}
        aria-label={L.cwCmpPickerSearch}
        autoFocus
      />
      <div className="evs-cw-cmp-picker-list" role="listbox">
        {shown.length === 0 ? (
          <div className="evs-cw-cmp-picker-empty">{L.cwCmpPickerEmpty}</div>
        ) : (
          shown.map((r) => {
            const taken = pickedIds.includes(r.memberId);
            return (
              <button
                key={r.memberId}
                type="button"
                role="option"
                aria-selected={false}
                aria-disabled={taken || undefined}
                className={`tl-filter-menu-item${taken ? ' is-disabled' : ''}`}
                data-testid="evs-cw-cmp-candidate"
                onClick={() => {
                  if (taken) return;
                  onPick(r.memberId);
                }}
              >
                <span className="evs-cw-cmp-picker-name">
                  {r.name}
                  {taken && (
                    <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-cmp-taken">
                      {L.cwCmpInCompare}
                    </StatusBadge>
                  )}
                </span>
                <span className="evs-cw-cmp-picker-sub">
                  {[r.team, r.currentGradeLabel].filter(Boolean).join(' · ')}
                  {(r.team || r.currentGradeLabel) && (r.jobRank || r.jobLevel || r.level) ? ' · ' : null}
                  <span data-testid="evs-cw-cmp-picker-rank">{renderRank(r)}</span>
                </span>
              </button>
            );
          })
        )}
      </div>
    </div>
  );
}

/**
 * 비교 창 — 워크스페이스 위 화면 크기 창(§4.6 «여는 자리»). 위 = 표와 같은 분포 바, 아래 = 사람마다 한 열.
 *
 * @param summary   `[{ key, label, render(row) }]` — 늘 보이는 요약 줄. 값은 표 칸과 같은 함수.
 * @param sections  `[{ key, label, render(row, detail), present(row, detail) }]` — 상세 섹션 줄(처음엔 접힘).
 *                  누구에게도 `present` 가 없으면 줄째 없다. 있는 사람만 그리고 나머지 칸은 공란.
 * @param details   `{ [memberId]: detail }` · failedIds — 상세를 못 받은 사람.
 */
export function CalibCompareModal({
  L,
  people,
  candidates,
  cmp,
  distBar,
  summary,
  sections,
  details,
  failedIds = [],
  onRetry,
  closed = false,
  readOnly = false,
  chairLost = false,
  renderRank = () => null,
}) {
  const [openSecs, setOpenSecs] = useState([]);
  const [picker, setPicker] = useState(null);
  const ids = people.map((p) => p.memberId);
  const cols = people.length < COMPARE_MAX ? COMPARE_MAX : people.length;
  const grid = { gridTemplateColumns: `var(--evs-cw-cmp-lab-w) repeat(${cols}, minmax(0, 1fr))` };
  const pad = people.length < COMPARE_MAX ? [<div key="pad" className="evs-cw-cmp-cell is-pad" />] : null;
  const loading = (id) => !details?.[id] && !failedIds.includes(id);
  // 받는 중이거나 못 받은 열이 있으면 줄을 남긴다 — 그 열의 회색 줄 · «다시 시도»가 설 자리(§4.6 «불러오는 중» · «불러오지 못함»).
  const shownSections = sections.filter((s) =>
    people.some((p) => !details?.[p.memberId] || s.present(p, details[p.memberId])),
  );
  const allOpen = shownSections.length > 0 && shownSections.every((s) => openSecs.includes(s.key));
  const toggleSec = (k) => setOpenSecs((o) => (o.includes(k) ? o.filter((x) => x !== k) : [...o, k]));

  return (
    <ModalShell
      title={fmt(L.cwCmpTitle, { n: people.length })}
      closeLabel={L.cwClose}
      onClose={() => (picker != null ? setPicker(null) : cmp.close())}
      footer={null}
      zIndex={1000}
      className="evc-shell is-pds evs-cw-cmp-modal"
      bodyClassName="evs-cw-cmp-body"
      testId="evs-cw-cmp-modal"
      closeTestId="evs-cw-cmp-close"
    >
      <div className="evs-cw-cmp-head">
        {closed && (
          <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-cmp-closed">
            <LockIcon size={12} /> {L.cwCmpClosed}
          </StatusBadge>
        )}
        {readOnly && !closed && !chairLost && (
          <StatusBadge className="evs-cw-badge tone-muted" data-testid="evs-cw-cmp-readonly">
            {L.cwModeReadOnly}
          </StatusBadge>
        )}
        {chairLost && (
          <span className="evs-cw-cmp-lost" role="status" data-testid="evs-cw-cmp-chair-lost">
            {L.cwCmpChairLost}
          </span>
        )}
        <span className="evs-cw-cmp-bar-sp" />
        {shownSections.length > 0 && (
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setOpenSecs(allOpen ? [] : shownSections.map((s) => s.key))}
            data-testid={allOpen ? 'evs-cw-cmp-collapse-all' : 'evs-cw-cmp-expand-all'}
          >
            {allOpen ? L.cwCmpCollapseAll : L.cwCmpExpandAll}
          </Button>
        )}
      </div>
      {distBar}
      <div className="evs-cw-cmp-grid" style={grid} data-testid="evs-cw-cmp-grid">
        <div className="evs-cw-cmp-cell is-lab is-colhead" />
        {people.map((p, i) => (
          <div key={p.memberId} className="evs-cw-cmp-cell is-colhead" data-testid="evs-cw-cmp-col" aria-busy={loading(p.memberId) || undefined}>
            {loading(p.memberId) ? (
              <div data-testid="evs-cw-cmp-head-skeleton">
                <Skeleton height={12} className="evs-cw-cmp-wait" />
                <Skeleton height={12} className="evs-cw-cmp-wait" />
              </div>
            ) : (
              <>
                <div className="evs-cw-cmp-name">{p.name}</div>
                <div className="evs-cw-cmp-sub">{[p.job, p.team].filter(Boolean).join(' · ')}</div>
                {/* 표 «직급·레벨» 칸과 같은 그리기(직위 · 직급 · 레벨). */}
                <div className="evs-cw-cmp-sub" data-testid="evs-cw-cmp-rank">{renderRank(p)}</div>
              </>
            )}
            <div className="evs-cw-cmp-acts">
              <Button
                variant="secondary"
                size="sm"
                disabled={loading(p.memberId)}
                onClick={() => setPicker(picker === i ? null : i)}
                data-cmp-picker-trigger=""
                data-testid="evs-cw-cmp-swap"
              >
                {L.cwCmpSwap}
              </Button>
              {people.length > COMPARE_MIN && (
                <Button variant="secondary" size="sm" onClick={() => cmp.remove(p.memberId)} data-testid="evs-cw-cmp-remove">
                  {L.cwCmpRemove}
                </Button>
              )}
            </div>
            {picker === i && (
              <ComparePicker
                L={L}
                candidates={candidates}
                pickedIds={ids}
                renderRank={renderRank}
                onClose={() => setPicker(null)}
                onPick={(id) => {
                  cmp.replace(p.memberId, id);
                  setPicker(null);
                }}
              />
            )}
          </div>
        ))}
        {people.length < COMPARE_MAX && (
          <div className="evs-cw-cmp-cell is-colhead is-add">
            <Button
              className="evs-cw-cmp-add"
              onClick={() => setPicker(picker === 'add' ? null : 'add')}
              data-cmp-picker-trigger=""
              data-testid="evs-cw-cmp-add"
            >
              {L.cwCmpAdd}
            </Button>
            {picker === 'add' && (
              <ComparePicker
                L={L}
                candidates={candidates}
                pickedIds={ids}
                renderRank={renderRank}
                onClose={() => setPicker(null)}
                onPick={(id) => {
                  cmp.add(id);
                  setPicker(null);
                }}
              />
            )}
          </div>
        )}

        {summary.map((line) => [
          <div key={`${line.key}-lab`} className="evs-cw-cmp-cell is-lab">{line.label}</div>,
          ...people.map((p) => (
            <div key={`${line.key}-${p.memberId}`} className="evs-cw-cmp-cell" data-testid={`evs-cw-cmp-${line.key}`}>
              {/* §4.6 «불러오는 중» — 그 열은 요약 자리도 회색 줄, 등급 선택은 받은 뒤에 선다. */}
              {loading(p.memberId) ? <Skeleton height={12} className="evs-cw-cmp-wait" data-testid="evs-cw-cmp-summary-skeleton" /> : line.render(p)}
            </div>
          )),
          pad && <div key={`${line.key}-pad`} className="evs-cw-cmp-cell is-pad" />,
        ])}

        {shownSections.map((s) => {
          const open = openSecs.includes(s.key);
          return [
            <Button
              key={`${s.key}-head`}
              className="evs-cw-cmp-sec"
              aria-expanded={open}
              onClick={() => toggleSec(s.key)}
              data-testid={`evs-cw-cmp-sec-${s.key}`}
            >
              {open ? <ChevronDownIcon size={12} /> : <ChevronRightIcon size={12} />}
              {s.label}
            </Button>,
            ...(open
              ? [
                  <div key={`${s.key}-lab`} className="evs-cw-cmp-cell is-lab" />,
                  ...people.map((p) => {
                    const id = p.memberId;
                    const detail = details?.[id] ?? null;
                    let body;
                    if (failedIds.includes(id) && !detail) {
                      body = (
                        <div className="evs-cw-cmp-failed" role="alert" data-testid="evs-cw-cmp-failed">
                          {L.cwCmpLoadFailed}{' '}
                          <Button variant="secondary" size="sm" onClick={() => onRetry?.(id)} data-testid="evs-cw-cmp-retry">
                            {L.cwCmpRetry}
                          </Button>
                        </div>
                      );
                    } else if (!detail) {
                      body = (
                        <div aria-busy="true" data-testid="evs-cw-cmp-skeleton">
                          <Skeleton height={12} className="evs-cw-cmp-wait" />
                          <Skeleton height={12} className="evs-cw-cmp-wait" />
                        </div>
                      );
                    } else {
                      body = s.present(p, detail) ? s.render(p, detail) : null;
                    }
                    return (
                      <div key={`${s.key}-${id}`} className="evs-cw-cmp-cell" data-testid={`evs-cw-cmp-body-${s.key}`}>
                        {body}
                      </div>
                    );
                  }),
                  pad && <div key={`${s.key}-pad`} className="evs-cw-cmp-cell is-pad" />,
                ]
              : []),
          ];
        })}
      </div>
    </ModalShell>
  );
}
