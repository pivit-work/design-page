import { useId, useRef, useState } from 'react';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import Button from '../shared/Button.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { ChevronDownIcon, LeadTag, SearchIcon } from './squadIcons.jsx';
import { useDismissLayer } from './hooks.js';
import { useOrgLabels } from './orgchart-labels.jsx';
import { SQUAD_MENU_Z } from './squad-constants.js';

/** 후보가 이 수를 넘으면 목록 맨 위에 이름 검색 칸을 둔다(기획 스쿼드 정책 §5-6-A «카드 보기에서 장 고르기»). */
const SEARCH_OVER = 8;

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
 */
export default function SquadLeaderPicker({ person, tag, canPick = false, candidates, onPick, note, emptyText, renderAvatar, testId }) {
  const L = useOrgLabels();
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
  if (!canPick) return <StatusBadge className={chipClass} data-testid={testId}>{body}</StatusBadge>;

  const save = async (userId) => {
    if (savingRef.current) return;
    savingRef.current = true;
    setSavingKey(userId ?? 'clear');
    setError('');
    try {
      const res = await onPick(userId);
      if (res === false || res?.ok === false) {
        if (res?.message) { setError(res.message); setOpen(true); }
      } else close();
    } finally {
      savingRef.current = false;
      setSavingKey(null);
    }
  };
  const pick = (userId) => { setError(''); if (person) setAskId(userId); else save(userId); };

  const all = open ? candidates() : [];
  const q = query.trim().toLowerCase();
  const shown = q ? all.filter((c) => `${c.person.name} ${c.person.nameEn || ''} ${c.sub || ''}`.toLowerCase().includes(q)) : all;
  // 묻는 사이 다른 사람이 먼저 바꿔 «지금 장 = 고른 사람»이 됐으면 물을 것이 없다
  const ask = person && askId && askId !== person.id ? all.find((c) => c.person.id === askId)?.person : null;

  return (
    <>
      <Button
        className={`${chipClass} is-pickable`} data-testid={testId}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? listId : undefined}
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
          id={listId} role="dialog" aria-label={tag} data-testid={`${testId}-panel`}
        >
          {ask ? (
            <div className="sq-leader-ask">
              <p className="sq-leader-ask-line">{L('squad.leader.replace', { tag, from: person.name, to: ask.name })}</p>
              <p className="sq-leader-note">{note}</p>
              {error && <p className="sq-field-error" role="alert">{error}</p>}
              <div className="sq-leader-actions">
                <Button variant="secondary" size="sm" disabled={saving} onClick={() => { setAskId(null); setError(''); }}>{L('squad.leader.cancel')}</Button>
                <Button variant="primary" size="sm" pending={saving} showPendingLabel pendingLabel={L('squad.groups.saving')} onClick={() => { save(ask.id); }}>{L('squad.leader.confirm')}</Button>
              </div>
            </div>
          ) : (
            <>
              {all.length > SEARCH_OVER && (
                <label className="sq-add-search sq-leader-search">
                  <SearchIcon size={16} />
                  <input
                    autoFocus value={query} onChange={(e) => setQuery(e.target.value)}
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
