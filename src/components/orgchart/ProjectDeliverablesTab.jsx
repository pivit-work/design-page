/**
 * 프로젝트 상세 넷째 탭 «결과물» (pivit-work PW-4001 · screen-project-detail.policy §4-4 · 시안 project-detail.jsx
 * `DeliverablesTab`). `ProjectDetailCanvas` 가 `deliverables` 를 받았을 때만 부른다.
 *
 * 디자이너 원본 없음 — 같은 화면 디자이너 모양을 따른 개발 추가 영역(design-review). 대응표는
 * pivit-work `docs/ticket-notes/pw-4001.md`:
 *  - 묶음 카드 = 개요 탭 «기본 정보» 카드 `.pd-card` · `.pd-card-head` · `.pd-card-title`, 카드 머리 단추 `.sq-btn.sq-btn-sm.sq-btn-outline`
 *  - ⋯ 메뉴 = 머리 ⋯ 메뉴 `.pd-more` · `.sq-menu.pd-menu` · `.pd-menu-item(.is-disabled/.is-danger)` · `.pd-menu-hint`
 *  - 폼 = 개요 탭 수정 폼 `.pd-form` · `.sq-form-field` · `.sq-field-label` · `.pd-input`, 칸 아래 문구 `.sq-field-error`
 *  - 건 줄 = 연결 스쿼드 줄 `.pd-squad-row` · `.pd-squad-name` · `.pd-squad-actions`, 보조 글은 이력 줄 `.pd-hist-meta`
 *  - 캡션 `.pd-dlv-caption`(꼭 읽을 안내라 흐린 회색이 아닌 본문 보조색) · 저장 실패 `.sq-banner.sq-banner-error` · 빈·실패 `EmptyState` · 꼬리표 중성 `StatusBadge`
 *
 * 일부러 그리지 않는 것(§4-4 «탭 열람»): 진행 막대 · 달성률 % · 초과·미달 색 · 사람별 건수 집계.
 * 권한 없는 컨트롤은 그리지 않는다(§2) — 끝냄 체크박스는 담당자 본인(`canCheck`)에게만.
 *
 * 데이터는 고치지 않는다 — 모든 변경은 `deliverables.on*` 콜백(Promise). resolve = 성공(호스트가 `data` 를 새로 넣는다),
 * reject(new Error(문구)) = 실패 → 폼은 입력을 두고 폼 안에 문구, 체크(끝냄·AI 도움)·지우기는 원래대로 두고 탭 위 띠에 문구.
 * 기다리는 동안 그 컨트롤은 다시 못 누른다(disabled · aria-busy).
 * «끝냄 2026-12-15» 는 호스트가 `deliverables.formatDoneDate(iso)` 를 주면 그것으로(사용자 시간대) — 안 주면 브라우저 지역 날짜.
 */

import { useCallback, useRef, useState } from 'react';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import Button from '../shared/Button.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import Chip from '../shared/Chip.jsx';
import EmptyState from '../shared/EmptyState.jsx';
import SearchSelect from '../shared/SearchSelect.jsx';
import { SkeletonList } from '../shared/Skeleton.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import { PlusGlyph } from '../shared/lineIcons.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { failureText } from '../shared/notifiedFailure.js';
import { CloseIcon, MoreIcon } from './squadIcons.jsx';
import { SQUAD_MENU_Z } from './squad-constants.js';
import { ITEM_NAME_MAX, doneDateText, validateGroupForm } from './projectDeliverablesRules.js';

const K = 'projectDetail.deliverables';
function without(map, key) {
  const next = { ...map };
  delete next[key];
  return next;
}

/** 묶음의 저장된 값 — 폼 칸 모양 그대로. */
const groupValues = (g) => ({ name: g.name, expected: g.expectedCount != null ? String(g.expectedCount) : '' });
/** 결과물의 저장된 담당 · 참여. 지금 담당이 배정 해제·퇴사면 후보(배정 구성원)에 없다 — 리드가 새 담당을 고른다(§4-4). */
const peopleValues = (it) => ({
  ownerId: it.owner.unassigned ? '' : it.owner.userId,
  participantIds: (it.participants || []).map((p) => p.userId),
});
const sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

/** 폼을 연 사이 저장된 값이 바뀌면 손대지 않은 것만 새 값으로 — 남이 더한 참여자·바꾼 이름을 되돌리지 않는다(PW-3905). */
function rebaseGroup(form, g) {
  const next = groupValues(g);
  if (next.name === form.base.name && next.expected === form.base.expected) return form;
  return {
    ...form,
    name: form.name === form.base.name ? next.name : form.name,
    expected: form.expected === form.base.expected ? next.expected : form.expected,
    base: next,
  };
}
function rebasePeople(form, it) {
  const next = peopleValues(it);
  const was = form.base;
  if (next.ownerId === was.ownerId && sameIds(next.participantIds, was.participantIds)) return form;
  const ownerId = form.ownerId === was.ownerId ? next.ownerId : form.ownerId;
  const kept = next.participantIds.filter((id) => form.participantIds.includes(id) || !was.participantIds.includes(id));
  const added = form.participantIds.filter((id) => !was.participantIds.includes(id) && !kept.includes(id));
  const participantIds = [...kept, ...added];
  if (ownerId && !participantIds.includes(ownerId)) participantIds.unshift(ownerId);
  return { ...form, ownerId, participantIds, base: next };
}

/** `hidden` 이면 body 에 뜬 메뉴 · 목록을 닫는다. `projectDone` 은 원장 상태가 완료 — 결과물을 다시 받기 전에도 적던 폼을 버린다. */
export default function ProjectDeliverablesTab({ L, deliverables, hidden = false, projectDone = false }) {
  const t = useCallback((key, vars) => L(`${K}.${key}`, vars), [L]);
  const d = deliverables || {};
  const data = d.data || null;
  const [banner, setBanner] = useState('');
  const [groupForm, setGroupForm] = useState(null); // { id|null, name, expected, errors, error, busy }
  const [itemForm, setItemForm] = useState(null); // { groupId, name, ownerId, nameError, error, busy }
  const [people, setPeople] = useState(null); // { itemId, ownerId, participantIds, error, busy }
  const [menuFor, setMenuFor] = useState(null); // groupId
  const [aiDraft, setAiDraft] = useState({}); // 끝내기 전 고른 «AI 도움» (기본 꺼짐 · §4.4-F R-5)
  const [pending, setPending] = useState({}); // itemId → { done, ai } 누른 뒤 응답 기다리는 동안 보이는 값
  const [deleting, setDeleting] = useState({}); // id → true
  if (hidden && menuFor != null) setMenuFor(null);
  const listKey = hidden ? 'hidden' : 'shown'; // 탭을 떠나면 펼친 후보 목록이 닫힌다 — 고른 값은 폼이 쥔다
  const menuRef = useRef(null);
  const closeMenu = useCallback(() => setMenuFor(null), []);
  const anchorOf = (groupId) => `[data-pd-dlv-more="${groupId}"]`;
  useDismissLayer(closeMenu, menuRef, menuFor ? anchorOf(menuFor) : null, menuFor != null);

  const failed = (err) => failureText(err, t('saveFailed'));

  if (d.status === 'loading' || (d.status !== 'error' && !data)) {
    return (
      <div role="status" aria-busy="true" aria-label={t('loading')} data-testid="project-detail-deliverables-loading">
        <SkeletonList count={2} height={120} gap={14} />
      </div>
    );
  }
  if (d.status === 'error') {
    return (
      <div role="alert" data-testid="project-detail-deliverables-error">
        <EmptyState
          description={t('loadFailed')}
          actions={d.onRetry ? (
            <Button className="sq-btn sq-btn-sm sq-btn-outline" data-testid="project-detail-deliverables-retry" onClick={d.onRetry}>
              {t('retry')}
            </Button>
          ) : null}
        />
      </div>
    );
  }

  const groups = data.groups || [];
  const members = data.members || [];
  // 그리는 중에 맞춘다(effect 로 미루면 옛 값이 한 번 그려진다). 저장을 기다리는 폼은 건드리지 않는다.
  // 완료되면 적던 폼은 저장할 길이 없다 — 재개했을 때 옛 글이 되살아나지 않게 버린다.
  if ((data.closed || projectDone) && (groupForm || itemForm || people)) {
    setGroupForm(null);
    setItemForm(null);
    setPeople(null);
  }
  const formGroup = groupForm?.id && !groupForm.busy ? groups.find((g) => g.id === groupForm.id) : null;
  if (formGroup && rebaseGroup(groupForm, formGroup) !== groupForm) setGroupForm(rebaseGroup(groupForm, formGroup));
  const formItem = people && !people.busy ? groups.flatMap((g) => g.items || []).find((it) => it.id === people.itemId) : null;
  if (formItem && rebasePeople(people, formItem) !== people) setPeople(rebasePeople(people, formItem));
  const meUserId = d.meUserId ?? null;
  const memberName = (id) => members.find((m) => m.userId === id)?.name;

  // ── 묶음 폼 ──
  const openGroupForm = (g) => {
    setMenuFor(null);
    setGroupForm({
      id: g ? g.id : null,
      ...(g ? groupValues(g) : { name: '', expected: '' }),
      base: g ? groupValues(g) : null,
      errors: { name: null, expected: null },
      error: '',
      busy: false,
    });
  };
  // 화면 검증에서 막히면 약속을 돌려주지 않는다 — 공용 Button 이 잠기지 않아 고친 뒤 바로 다시 누를 수 있다.
  const saveGroup = () => {
    if (!groupForm || groupForm.busy) return undefined;
    const v = validateGroupForm(groupForm, groups);
    if (!v.ok) { setGroupForm((f) => ({ ...f, errors: v.errors, error: '' })); return undefined; }
    setBanner('');
    setGroupForm((f) => ({ ...f, errors: v.errors, error: '', busy: true }));
    const { id, base } = groupForm;
    // 고친 칸만 보낸다 — 확인 창이 떠 있는 동안 남이 바꾼 다른 칸을 되돌리지 않는다.
    const body = id ? {
      ...(v.name !== base.name ? { name: v.name } : {}),
      ...(groupForm.expected !== base.expected ? { expectedCount: v.expectedCount } : {}),
    } : { name: v.name, expectedCount: v.expectedCount };
    return (async () => {
      try {
        const saved = id ? await d.onUpdateGroup(id, body) : await d.onOpenGroup(body);
        // 호스트가 저장하지 않았다고 알리면(false — 확인 창 [취소] 등) 폼과 입력을 그대로 둔다
        if (saved === false) {
          setGroupForm((f) => (f ? { ...f, busy: false } : f));
          return;
        }
        setGroupForm(null);
      } catch (err) {
        setGroupForm((f) => (f ? { ...f, busy: false, error: failed(err) } : f));
      }
    })();
  };
  const groupFormNode = groupForm && (
    <div className="pd-form" data-testid="project-detail-deliverables-group-form">
      <div className="sq-field-row">
        <div className="sq-form-field">
          <div className="sq-field-label">{t('form.name')}</div>
          <input
            autoFocus
            className="pd-input"
            value={groupForm.name}
            readOnly={groupForm.busy}
            aria-label={t('form.name')}
            aria-invalid={groupForm.errors.name ? true : undefined}
            placeholder={t('form.namePlaceholder')}
            data-testid="project-detail-deliverables-group-name"
            onChange={(e) => setGroupForm((f) => ({ ...f, name: e.target.value, errors: { ...f.errors, name: null }, error: '' }))}
          />
          {groupForm.errors.name && (
            <div className="sq-field-error" data-testid="project-detail-deliverables-group-name-error">{t(groupForm.errors.name)}</div>
          )}
        </div>
        <div className="sq-form-field">
          <div className="sq-field-label">{t('form.expected')}</div>
          <input
            className="pd-input pd-mono"
            value={groupForm.expected}
            readOnly={groupForm.busy}
            inputMode="numeric"
            aria-label={t('form.expected')}
            aria-invalid={groupForm.errors.expected ? true : undefined}
            placeholder={t('form.expectedPlaceholder')}
            data-testid="project-detail-deliverables-group-expected"
            onChange={(e) => setGroupForm((f) => ({ ...f, expected: e.target.value, errors: { ...f.errors, expected: null }, error: '' }))}
          />
          {groupForm.errors.expected && (
            <div className="sq-field-error" data-testid="project-detail-deliverables-group-expected-error">{t(groupForm.errors.expected)}</div>
          )}
        </div>
      </div>
      {groupForm.error && (
        <div className="sq-proj-error" role="alert" data-testid="project-detail-deliverables-group-form-error">{groupForm.error}</div>
      )}
      <div className="pd-form-actions">
        <Button className="sq-btn sq-btn-sm sq-btn-outline" disabled={groupForm.busy} onClick={() => setGroupForm(null)}>
          {t('form.cancel')}
        </Button>
        <Button
          className="sq-btn sq-btn-sm sq-btn-primary"
          pending={groupForm.busy}
          data-testid="project-detail-deliverables-group-save"
          onClick={saveGroup}
        >{t('form.save')}</Button>
      </div>
    </div>
  );
  const openGroupButton = (
    <Button className="sq-btn sq-btn-sm sq-btn-outline" data-testid="project-detail-deliverables-open-group" onClick={() => openGroupForm(null)}>
      <PlusGlyph size={12} /> {t('openGroup')}
    </Button>
  );
  const newGroupCard = data.canOpenGroup && groupForm && !groupForm.id ? <section className="pd-card">{groupFormNode}</section> : null;

  // ── 묶음 지우기 · 건 지우기 ──
  const runDelete = async (id, fn) => {
    if (deleting[id]) return;
    setBanner('');
    setDeleting((m) => ({ ...m, [id]: true }));
    try {
      await fn();
    } catch (err) {
      setBanner(failed(err));
    } finally {
      setDeleting((m) => without(m, id));
    }
  };

  // ── 끝냄 · AI 도움 ──
  const toggleDone = async (it) => {
    if (pending[it.id]) return;
    const done = !it.doneAt;
    const ai = done ? !!aiDraft[it.id] : undefined;
    setBanner('');
    setPending((m) => ({ ...m, [it.id]: { done, ai: done ? ai : it.aiAssisted } }));
    try {
      await d.onToggleDone(it.id, done, ai);
      if (done) setAiDraft((m) => without(m, it.id));
    } catch (err) {
      setBanner(failed(err));
    } finally {
      setPending((m) => without(m, it.id));
    }
  };
  const toggleAi = async (it) => {
    if (pending[it.id]) return;
    if (!it.doneAt) {
      // 끝내기 전에는 화면 안 초안 — 끝냄 요청에 같이 보낸다(TC-PRJ-043)
      setAiDraft((m) => ({ ...m, [it.id]: !m[it.id] }));
      return;
    }
    const next = !it.aiAssisted;
    setBanner('');
    setPending((m) => ({ ...m, [it.id]: { done: true, ai: next } }));
    try {
      await d.onToggleAi(it.id, next);
    } catch (err) {
      setBanner(failed(err));
    } finally {
      setPending((m) => without(m, it.id));
    }
  };

  // ── 담당 · 참여 ──
  const openPeople = (it) => {
    setPeople({
      itemId: it.id,
      ...peopleValues(it),
      base: peopleValues(it),
      error: '',
      busy: false,
    });
  };
  const savePeople = async () => {
    if (!people || people.busy || !people.ownerId) return;
    setBanner('');
    setPeople((p) => ({ ...p, busy: true, error: '' }));
    try {
      await d.onUpdatePeople(people.itemId, { ownerId: people.ownerId, participantIds: people.participantIds });
      setPeople(null);
    } catch (err) {
      setPeople((p) => (p ? { ...p, busy: false, error: failed(err) } : p));
    }
  };
  const peopleNode = (it) => {
    const nameOf = (id) => memberName(id)
      ?? (it.owner.userId === id ? it.owner.name : (it.participants || []).find((p) => p.userId === id)?.name)
      ?? '';
    // 후보 = 이 프로젝트의 배정 구성원뿐(§4-4 · TC-PRJ-035)
    const ownerOptions = members.map((m) => ({ value: m.userId, label: m.name }));
    const addable = members.filter((m) => !people.participantIds.includes(m.userId));
    return (
      <div className="pd-form pd-dlv-sub" data-testid={`project-detail-deliverables-people-${it.id}`}>
        <div className="sq-form-field">
          <div className="sq-field-label">{t('people.owner')}</div>
          <SearchSelect
            key={listKey}
            value={people.ownerId}
            disabled={people.busy}
            options={ownerOptions}
            aria-label={t('people.owner')}
            data-testid="project-detail-deliverables-people-owner"
            onChange={(v) => setPeople((p) => ({
              ...p,
              ownerId: v,
              participantIds: p.participantIds.includes(v) ? p.participantIds : [v, ...p.participantIds],
              error: '',
            }))}
          />
        </div>
        <div className="sq-form-field">
          <div className="sq-field-label">{t('people.participants')}</div>
          <Stack direction="row" wrap gap="sm">
            {people.participantIds.map((pid) => (
              <Chip
                key={pid}
                data-testid={`project-detail-deliverables-chip-${pid}`}
                // 담당자는 늘 참여자 — 담당 칩에는 빼기 단추가 없다
                onRemove={people.busy || pid === people.ownerId ? undefined : () => setPeople((p) => ({
                  ...p, participantIds: p.participantIds.filter((x) => x !== pid), error: '',
                }))}
                removeLabel={t('people.remove', { name: nameOf(pid) })}
                removeProps={{ 'data-testid': `project-detail-deliverables-chip-remove-${pid}` }}
              >{nameOf(pid)}</Chip>
            ))}
          </Stack>
          {addable.length > 0 && (
            <SearchSelect
              key={listKey}
              value=""
              disabled={people.busy}
              placeholder={t('people.add')}
              options={addable.map((m) => ({ value: m.userId, label: m.name }))}
              aria-label={t('people.add')}
              data-testid="project-detail-deliverables-people-add"
              onChange={(v) => v && setPeople((p) => ({ ...p, participantIds: [...p.participantIds, v], error: '' }))}
            />
          )}
        </div>
        {people.error && (
          <div className="sq-proj-error" role="alert" data-testid="project-detail-deliverables-people-error">{people.error}</div>
        )}
        <div className="pd-form-actions">
          <Button className="sq-btn sq-btn-sm sq-btn-outline" disabled={people.busy} onClick={() => setPeople(null)}>
            {t('form.cancel')}
          </Button>
          <Button
            className="sq-btn sq-btn-sm sq-btn-primary"
            pending={people.busy}
            disabled={!people.ownerId}
            data-testid="project-detail-deliverables-people-save"
            onClick={savePeople}
          >{t('form.save')}</Button>
        </div>
      </div>
    );
  };

  // ── 건 추가 ──
  const openItemForm = (g) => {
    const ownerId = members.some((m) => m.userId === meUserId) ? meUserId : (members[0]?.userId ?? '');
    setItemForm({ groupId: g.id, name: '', ownerId, nameError: false, error: '', busy: false });
  };
  const saveItem = () => {
    if (!itemForm || itemForm.busy) return undefined;
    const name = itemForm.name.trim();
    if (name.length < 1 || name.length > ITEM_NAME_MAX) {
      setItemForm((f) => ({ ...f, nameError: true, error: '' }));
      return undefined;
    }
    setBanner('');
    setItemForm((f) => ({ ...f, nameError: false, error: '', busy: true }));
    return (async () => {
      try {
        await d.onAddItem(itemForm.groupId, { name, ownerId: itemForm.ownerId });
        setItemForm(null);
      } catch (err) {
        setItemForm((f) => (f ? { ...f, busy: false, error: failed(err) } : f));
      }
    })();
  };
  const itemFormNode = itemForm && (
    <div className="pd-form pd-dlv-sub" data-testid="project-detail-deliverables-item-form">
      <div className="sq-field-row">
        <div className="sq-form-field">
          <div className="sq-field-label">{t('itemForm.name')}</div>
          <input
            autoFocus
            className="pd-input"
            value={itemForm.name}
            readOnly={itemForm.busy}
            aria-label={t('itemForm.name')}
            aria-invalid={itemForm.nameError ? true : undefined}
            placeholder={t('itemForm.namePlaceholder')}
            data-testid="project-detail-deliverables-item-name"
            onChange={(e) => setItemForm((f) => ({ ...f, name: e.target.value, nameError: false, error: '' }))}
          />
          {itemForm.nameError && (
            <div className="sq-field-error" data-testid="project-detail-deliverables-item-name-error">{t('itemForm.errName')}</div>
          )}
        </div>
        <div className="sq-form-field">
          <div className="sq-field-label">{t('itemForm.owner')}</div>
          <SearchSelect
            key={listKey}
            value={itemForm.ownerId}
            disabled={itemForm.busy}
            options={members.map((m) => ({ value: m.userId, label: m.name }))}
            aria-label={t('itemForm.owner')}
            data-testid="project-detail-deliverables-item-owner"
            onChange={(v) => setItemForm((f) => ({ ...f, ownerId: v }))}
          />
        </div>
      </div>
      {itemForm.error && (
        <div className="sq-proj-error" role="alert" data-testid="project-detail-deliverables-item-form-error">{itemForm.error}</div>
      )}
      <div className="pd-form-actions">
        <Button className="sq-btn sq-btn-sm sq-btn-outline" disabled={itemForm.busy} onClick={() => setItemForm(null)}>
          {t('form.cancel')}
        </Button>
        <Button
          className="sq-btn sq-btn-sm sq-btn-primary"
          pending={itemForm.busy}
          data-testid="project-detail-deliverables-item-save"
          onClick={saveItem}
        >{t('itemForm.add')}</Button>
      </div>
    </div>
  );

  // ── 건 줄 ──
  const itemRow = (it) => {
    const wait = pending[it.id];
    const shownDone = wait ? wait.done : !!it.doneAt;
    const shownAi = wait ? !!wait.ai : it.doneAt ? !!it.aiAssisted : !!aiDraft[it.id];
    const busy = !!wait;
    const participantNames = (it.participants || []).map((p) => p.name).join(', ');
    return (
      <div key={it.id}>
        <div className="pd-squad-row pd-dlv-row" data-testid={`project-detail-deliverables-item-${it.id}`}>
          {it.canCheck && (
            <Checkbox
              checked={shownDone}
              disabled={busy}
              aria-busy={busy || undefined}
              aria-label={t('item.doneAria', { name: it.name })}
              data-testid={`project-detail-deliverables-done-${it.id}`}
              onChange={() => toggleDone(it)}
            />
          )}
          <span className="pd-squad-name">{it.name}</span>
          <span className="pd-dlv-meta">
            {t('item.owner', { name: it.owner.name })}
            {it.owner.unassigned && <span className="pd-hist-resigned"> {t('unassigned')}</span>}
            {participantNames ? ` · ${t('item.participants', { names: participantNames })}` : ''}
          </span>
          {it.canCheck ? (
            <Checkbox
              checked={shownAi}
              disabled={busy}
              aria-busy={busy || undefined}
              label={t('item.ai')}
              data-testid={`project-detail-deliverables-ai-${it.id}`}
              onChange={() => toggleAi(it)}
            />
          ) : (it.doneAt && it.aiAssisted && (
            <StatusBadge tone="neutral" className="pd-badge" data-testid={`project-detail-deliverables-ai-tag-${it.id}`}>
              {t('item.ai')}
            </StatusBadge>
          ))}
          <span className="pd-squad-actions">
            {it.doneAt && (
              <span className="pd-hist-meta pd-mono" data-testid={`project-detail-deliverables-done-at-${it.id}`}>
                {t('item.doneOn', { date: (d.formatDoneDate || doneDateText)(it.doneAt) })}
              </span>
            )}
            {it.canEditPeople && (
              <Button
                className="sq-btn sq-btn-sm sq-btn-outline"
                data-testid={`project-detail-deliverables-people-open-${it.id}`}
                onClick={() => (people?.itemId === it.id ? setPeople(null) : openPeople(it))}
              >{t('item.people')}</Button>
            )}
            {it.canDelete && (
              <Button
                className="sq-btn sq-btn-sm sq-btn-outline"
                pending={!!deleting[it.id]}
                aria-label={t('item.deleteAria', { name: it.name })}
                title={t('item.delete')}
                data-testid={`project-detail-deliverables-delete-${it.id}`}
                onClick={() => runDelete(it.id, () => d.onDeleteItem(it.id))}
              ><CloseIcon size={11} /></Button>
            )}
          </span>
        </div>
        {people?.itemId === it.id && it.canEditPeople && peopleNode(it)}
      </div>
    );
  };

  // ── 묶음 카드 ──
  const groupCard = (g) => {
    const items = g.items || [];
    const editing = g.canEdit && groupForm && groupForm.id === g.id;
    return (
      <section key={g.id} className="pd-card" data-testid={`project-detail-deliverables-group-${g.id}`}>
        <div className="pd-card-head pd-dlv-head">
          <span className="pd-card-title">{g.name}</span>
          <span className="pd-hist-meta pd-dlv-headmeta" data-testid={`project-detail-deliverables-lead-${g.id}`}>
            {t('lead', { name: g.lead?.name ?? '' })}
            {g.lead?.unassigned && <span className="pd-hist-resigned"> {t('unassigned')}</span>}
          </span>
          <span className="pd-card-action pd-hist-meta pd-dlv-headmeta pd-mono" data-testid={`project-detail-deliverables-count-${g.id}`}>
            {t('done', { n: g.doneCount ?? 0 })}
            {' / '}
            {g.expectedCount == null ? t('expectedUnset') : t('expected', { m: g.expectedCount })}
          </span>
          {g.canEdit && (
            <Button
              className="pd-more"
              data-pd-dlv-more={g.id}
              data-testid={`project-detail-deliverables-more-${g.id}`}
              aria-label={t('menuLabel', { name: g.name })}
              aria-expanded={menuFor === g.id}
              onClick={() => setMenuFor((v) => (v === g.id ? null : g.id))}
            ><MoreIcon size={16} /></Button>
          )}
          {g.canEdit && menuFor === g.id && (
            <AnchoredLayer
              anchorSelector={anchorOf(g.id)}
              align="right"
              panelRef={menuRef}
              className="sq-menu pd-menu"
              style={{ zIndex: SQUAD_MENU_Z }}
              data-testid="project-detail-deliverables-menu"
            >
              <button
                type="button"
                className="pd-menu-item"
                data-testid="project-detail-deliverables-menu-edit"
                onClick={() => openGroupForm(g)}
              >{t('menuEdit')}</button>
              <button
                type="button"
                className={`pd-menu-item is-danger${g.canDelete ? '' : ' is-disabled'}`}
                data-testid="project-detail-deliverables-menu-delete"
                disabled={!g.canDelete || !!deleting[g.id]}
                aria-busy={deleting[g.id] || undefined}
                onClick={() => { setMenuFor(null); runDelete(g.id, () => d.onDeleteGroup(g.id)); }}
              >
                {t('menuDelete')}
                {!g.canDelete && (
                  <span className="pd-menu-hint" data-testid="project-detail-deliverables-delete-reason">{t('deleteBlocked')}</span>
                )}
              </button>
            </AnchoredLayer>
          )}
        </div>
        {editing && <div className="pd-dlv-sub">{groupFormNode}</div>}
        {items.map(itemRow)}
        {g.canAddItem && (itemForm?.groupId === g.id ? (
          itemFormNode
        ) : (
          <div className="pd-squad-row">
            <Button
              className="sq-btn sq-btn-sm sq-btn-outline"
              data-testid={`project-detail-deliverables-add-item-${g.id}`}
              onClick={() => openItemForm(g)}
            ><PlusGlyph size={12} /> {t('addItem')}</Button>
          </div>
        ))}
      </section>
    );
  };

  let body;
  if (groups.length === 0) {
    if (newGroupCard) body = newGroupCard;
    else if (!data.assignedCount) {
      body = <EmptyState description={t('emptyNoMembers')} data-testid="project-detail-deliverables-empty-no-members" />;
    } else {
      body = (
        <EmptyState
          description={t('empty')}
          actions={data.canOpenGroup ? openGroupButton : null}
          data-testid="project-detail-deliverables-empty"
        />
      );
    }
  } else {
    body = (
      <>
        {data.canOpenGroup && (newGroupCard || <div className="pd-dlv-open">{openGroupButton}</div>)}
        {groups.map(groupCard)}
      </>
    );
  }

  return (
    <div data-testid="project-detail-deliverables">
      {banner && (
        <div className="sq-banner sq-banner-error" role="alert" data-testid="project-detail-deliverables-banner">
          <div className="sq-banner-title">{banner}</div>
        </div>
      )}
      <p className="pd-dlv-caption" data-testid="project-detail-deliverables-caption">
        {t(data.closed ? 'closedCaption' : 'caption')}
      </p>
      {body}
    </div>
  );
}
