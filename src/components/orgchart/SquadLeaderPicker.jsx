import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import Button from '../shared/Button.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { ChevronDownIcon, LeadTag, SearchIcon } from './squadIcons.jsx';
import { isEnterKey } from '../shared/enterKey.js';
import { useDismissLayer } from './hooks.js';
import { useOrgLabels } from './orgchart-labels.jsx';
import { useOrgEntity } from './orgEntityContext.js';
import { EntityBadge } from './EntityParts.jsx';
import { SQUAD_MENU_Z } from './squad-constants.js';

/** 후보가 이 수를 넘으면 목록 맨 위에 이름 검색 칸을 둔다(기획 스쿼드 정책 §5-6-A «카드 보기에서 장 고르기»). */
const SEARCH_OVER = 8;
const ENABLED_ROW = '.sq-leader-item:not(:disabled)';

/**
 * 장 칩 — 스쿼드 리드(`LEAD`) · 묶음 헤드(`{층}장`)를 보이고, 권한이 있으면 눌러서 고르고 바꾸고 해제한다
 * (pivit-work PW-3887 · 기획 스쿼드 정책 v3.87 §4 «스쿼드 카드 리드 칩» · §5-6-A «카드 보기에서 장 고르기»).
 *
 * 권한 판정과 후보 추리기는 여는 쪽(SquadCanvas)이 한다. 칩 모양은 묶음 구역 머리의 헤드 칩(`.sq-cards-group-chip` · PW-3863),
 * 목록은 같은 카드 «팀원 추가» 목록(`.sq-add-*` · Figma 17765:40487)의 클래스를 쓴다.
 *
 * @param {{id: string, name: string}|null} person 지금 장. 없으면 점선 «미지정»(고를 수 있으면 «+ 지정»)
 * @param {() => Array<{person: object, sub?: string}>} candidates 후보 — 목록을 연 동안에만 부른다
 * @param {(userId: string|null) => unknown} onPick 저장. `{ ok: false, message? }` 나 false 로 끝나면 실패 —
 *   `message` 가 있으면 목록 안에 보이고(닫혀 있었으면 다시 연다), 없으면 호스트가 이미 알린 것이다.
 * @param {string[]} notes 바꾸기 확인의 안내 — 한 항목이 한 줄
 * @param {(message: string) => void} [onDetachedError] 기다리는 동안 칩이 사라졌거나(다른 보기로 옮김) 글자로 바뀌어
 *   목록 안에 쓸 수 없는 실패 — 호스트가 알림으로 보인다.
 */
export default function SquadLeaderPicker({ person, tag, canPick = false, candidates, onPick, notes = [], emptyText, renderAvatar, onDetachedError, testId }) {
  const L = useOrgLabels();
  const entityCtx = useOrgEntity(); // 후보 줄 이름 뒤 법인 딱지(pivit-work PW-3939 · 정책 §4)
  const listId = useId();
  const panelRef = useRef(null);
  const savingRef = useRef(false);
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [askId, setAskId] = useState(null);
  // 저장 중인 자리 — 고른 사람 id · 해제는 'clear' · 없으면 null. 누른 자리가 «저장 중…»이 된다(§7-17 «늦을 때»)
  const [savingKey, setSavingKey] = useState(null);
  const saving = savingKey != null;
  const [error, setError] = useState('');

  // 저장 응답이 왔을 때 목록을 다시 열 수 있나 — 그 사이 화면에서 사라졌거나 권한이 없어졌으면 거짓
  const canShowRef = useRef(canPick);
  useLayoutEffect(() => {
    canShowRef.current = canPick;
    return () => { canShowRef.current = false; };
  }, [canPick]);

  const close = () => { setOpen(false); setQuery(''); setAskId(null); setError(''); };
  // 편집을 끄거나 권한이 없어지면 목록도 닫는다 — 다시 켰을 때 저절로 열려 있지 않게
  if (!canPick && open) close();
  const anchor = `[data-testid="${testId}"]`;
  useDismissLayer(close, panelRef, anchor, open && canPick);

  const body = person ? (
    <>
      {renderAvatar(person, 24)}
      <span className="sq-cards-group-chip-name">{person.name}</span>
      <LeadTag label={tag} />
    </>
  ) : (
    <>
      <LeadTag label={tag} />
      <span className="sq-cards-group-chip-unset">{L(canPick ? 'squad.leader.assign' : 'squad.cards.headUnset')}</span>
    </>
  );
  const chipClass = `sq-cards-group-chip${person ? '' : ' is-unset'}`;

  const save = async (userId) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSavingKey(userId ?? 'clear');
    setError('');
    try {
      const res = await onPick(userId);
      if (res === false || res?.ok === false) {
        if (res?.message && !canShowRef.current) onDetachedError?.(res.message);
        else if (res?.message) { setError(res.message); setOpen(true); }
      } else close();
    } finally {
      savingRef.current = false;
      setSavingKey(null);
    }
  };
  const pick = (userId) => { setError(''); if (person) setAskId(userId); else save(userId); };

  const all = open && canPick ? candidates() : [];
  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((c) => `${c.person.name} ${c.person.nameEn || ''} ${c.sub || ''}`.toLowerCase().includes(q)) : all;
  // 묻는 사이 다른 사람이 먼저 바꿔 «지금 장 = 고른 사람»이 됐으면 물을 것이 없다
  const ask = person && askId && askId !== person.id ? all.find((c) => c.person.id === askId)?.person : null;

  const asking = !!ask;

  // 목록은 body 끝에 그려져 Tab 으로는 화면을 다 지나야 닿는다 — 열거나 확인으로 바뀌면 초점을 그 안으로 옮긴다.
  // 저장을 기다리는 동안은 단추가 다 잠겨 목록 상자가 초점을 맡고, 거절되면 다시 안으로 넣는다. 그 사이 사용자가 다른 칸으로 갔으면 뺏지 않는다.
  useEffect(() => {
    const panel = panelRef.current;
    if (!open || !panel) return;
    const now = document.activeElement;
    if (now && now !== document.body && !panel.contains(now) && !now.matches(anchor)) return;
    const target = saving ? panel
      : asking ? panel.querySelector('[data-leader-confirm]')
        : panel.querySelector('input') || panel.querySelector(ENABLED_ROW) || panel;
    target.focus({ preventScroll: true });
  }, [open, asking, saving, anchor]);
  // 닫히면 칩으로 돌려놓는다. 바깥을 눌러 다른 칸으로 초점이 간 때는 뺏지 않는다.
  const wasOpenRef = useRef(false);
  useEffect(() => {
    if (wasOpenRef.current && !open && (!document.activeElement || document.activeElement === document.body)) {
      document.querySelector(anchor)?.focus({ preventScroll: true });
    }
    wasOpenRef.current = open;
  }, [open, anchor]);

  /** ↑↓ 로 줄 사이를 옮긴다. 검색 칸에서 ↓ 는 첫 줄, 첫 줄에서 ↑ 는 검색 칸이다. Home · End 는 검색 칸에서 글자 사이를 옮기는 키라 줄에서만 받는다. */
  const onPanelKey = (e) => {
    // 칩에서 누른 Enter 를 떼지 않으면 되풀이 입력이 방금 초점이 온 첫 후보 · [바꾸기] 를 눌러 버린다
    if (e.repeat && (isEnterKey(e) || e.key === ' ') && e.target.tagName === 'BUTTON') { e.preventDefault(); return; }
    if (asking || e.nativeEvent.isComposing || !['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) return;
    const input = panelRef.current?.querySelector('input');
    const inInput = !!input && document.activeElement === input;
    if (inInput && e.key !== 'ArrowDown') return;
    e.preventDefault();
    const stops = [...(panelRef.current?.querySelectorAll(`${ENABLED_ROW}, .sq-leader-clear:not(:disabled)`) || [])];
    const at = stops.indexOf(document.activeElement);
    if (e.key === 'ArrowUp' && at <= 0 && input) { input.focus(); return; }
    const to = { Home: 0, End: stops.length - 1, ArrowDown: Math.min(at + 1, stops.length - 1), ArrowUp: Math.max(at - 1, 0) }[e.key];
    stops[to]?.focus();
  };

  if (!canPick) return <StatusBadge className={chipClass} data-testid={testId}>{body}</StatusBadge>;

  return (
    <>
      <Button
        className={`${chipClass} is-pickable`} data-testid={testId}
        aria-haspopup="listbox" aria-expanded={open} aria-controls={open ? listId : undefined}
        aria-label={L(person ? 'squad.leader.changeAria' : 'squad.leader.assignAria', { tag, name: person?.name })}
        onClick={() => { if (open) close(); else setOpen(true); }}
      >
        {body}
        <ChevronDownIcon size={12} />
      </Button>
      {open && (
        <AnchoredLayer
          anchorSelector={anchor} align="left" panelRef={panelRef} width={280}
          className="sq-menu sq-leader-panel" style={{ zIndex: SQUAD_MENU_Z }}
          id={listId} role="group" aria-label={tag} data-testid={`${testId}-panel`}
          tabIndex={-1} onKeyDown={onPanelKey}
        >
          {ask ? (
            <div className="sq-leader-ask">
              <p className="sq-leader-ask-line">{L('squad.leader.replace', { tag, from: person.name, to: ask.name })}</p>
              {notes.map((n) => <p key={n} className="sq-leader-note">{n}</p>)}
              {error && <p className="sq-field-error" role="alert">{error}</p>}
              <div className="sq-leader-actions">
                <Button variant="secondary" size="sm" disabled={saving} onClick={() => { setAskId(null); setError(''); }}>{L('squad.leader.cancel')}</Button>
                <Button variant="primary" size="sm" data-leader-confirm="" pending={saving} showPendingLabel pendingLabel={L('squad.groups.saving')} onClick={() => { save(ask.id); }}>{L('squad.leader.confirm')}</Button>
              </div>
            </div>
          ) : (
            <>
              {all.length > SEARCH_OVER && (
                <label className="sq-add-search sq-leader-search">
                  <SearchIcon size={16} />
                  <input
                    value={query} onChange={(e) => setQuery(e.target.value)}
                    placeholder={L('squad.leader.search')} aria-label={L('squad.leader.search')}
                  />
                </label>
              )}
              {error && <p className="sq-field-error sq-leader-error" role="alert">{error}</p>}
              <div className="sq-leader-list" role="listbox" aria-label={tag} aria-busy={saving || undefined}>
                {shown.map((c) => {
                  const current = c.person.id === person?.id;
                  return (
                    <Button
                      key={c.person.id} role="option" aria-selected={current} disabled={current || saving}
                      className={`sq-leader-item${current ? ' is-current' : ''}`} data-user-id={c.person.id}
                      onClick={() => pick(c.person.id)}
                    >
                      {renderAvatar(c.person, 24)}
                      <span className="sq-leader-item-name">{c.person.name}</span>
                      {entityCtx && <EntityBadge entity={entityCtx.badgeOf(c.person.id)} />}
                      {(c.sub || savingKey === c.person.id) && (
                        <span className="sq-leader-item-sub">{savingKey === c.person.id ? L('squad.groups.saving') : c.sub}</span>
                      )}
                      {current && <LeadTag label={tag} />}
                    </Button>
                  );
                })}
                {shown.length === 0 && <p className="sq-lead-none">{q ? L('squad.form.leadNoResults') : emptyText}</p>}
              </div>
              {person && (
                <Button className="sq-leader-clear" disabled={saving} data-testid={`${testId}-clear`} onClick={() => { save(null); }}>
                  {savingKey === 'clear' ? L('squad.groups.saving') : L('squad.leader.clear', { tag })}
                </Button>
              )}
            </>
          )}
        </AnchoredLayer>
      )}
    </>
  );
}
