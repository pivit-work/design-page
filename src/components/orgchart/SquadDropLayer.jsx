/**
 * «한눈에» 끌어 놓기 위에 뜨는 것 셋 — 커서를 따라가는 이름표 · 놓기 목록 · 확인 창 (정책서 §5-7-A · pivit-work PW-3890).
 * 디자이너 원본이 없다 — 정책서가 가리킨 대로 배정 편집 창(.sq-pop)과 같은 탭 메뉴(.sq-menu) 부품을 그대로 쓴다.
 */
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import Stack from '../shared/Stack.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { ArrowRightGlyph } from '../shared/lineIcons.jsx';
import CustomSelect from '../timeline/CustomSelect.jsx';
import { useOrgLabels } from './orgchart-labels.jsx';
import { dropProjects, judgeProjectDrop, judgeSquadDrop } from './squadDropRules.js';

/** 화면 안에 다 들어오게 커서 옆에 놓는다 — 오른쪽이 모자라면 왼쪽으로 */
function useBesidePoint(ref, x, y) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const place = () => {
      const w = el.offsetWidth; const h = el.offsetHeight;
      const left = x + 16 + w > window.innerWidth - 8 ? x - 16 - w : x + 16;
      el.style.left = `${Math.max(8, left)}px`;
      el.style.top = `${Math.max(8, Math.min(y - 12, window.innerHeight - h - 8))}px`;
    };
    place();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(place); // 사유 줄이 붙어 커져도 화면 안에
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref, x, y]);
}

const kindOf = (squad) => (squad.kind === 'tf' ? 'tf' : 'squad');

function DropList({ listRef, at, squad, pid, squads, canAssignSquad, row }) {
  const L = useOrgLabels();
  useBesidePoint(listRef, at.x, at.y);
  const squadOk = judgeSquadDrop(squad, pid, canAssignSquad).ok;
  const cls = (id, ok) => `sq-menu-item sq-drop-row${ok ? '' : ' is-disabled'}${row === id ? ' is-over' : ''}`;
  return (
    <div ref={listRef} className="sq-menu sq-drop-list" data-testid="squad-drop-list">
      <div className={cls('squad', squadOk)} data-drop-row="squad" aria-disabled={!squadOk || undefined}>
        <span className="sq-drop-row-name">{L('squad.drop.toSquad', { squad: squad.name })}</span>
      </div>
      {dropProjects(squad).map((p) => {
        const j = judgeProjectDrop({ project: p, squad, userId: pid, squads, canAssignSquad });
        return (
          <div key={p.id} className={cls(p.id, j.ok)} data-drop-row={p.id} aria-disabled={!j.ok || undefined}>
            {p.isPrimary && <StatusBadge tone="accent" className="sq-proj-primary">{L('squad.project.primaryMark')}</StatusBadge>}
            <span className="sq-drop-row-name">{p.name}</span>
            {!j.ok && <span className="sq-menu-hint">{L(`squad.drop.row.${j.reason}`)}</span>}
          </div>
        );
      })}
    </div>
  );
}

function DropConfirm({ ask, pid, name, squad, project, squads, canAssignSquad, onAssign, onNotice, onOpenProject, onCancel: close, onDone, onStale, setSaving }) {
  const L = useOrgLabels();
  const boxRef = useRef(null);
  useBesidePoint(boxRef, ask.x, ask.y);
  // 놓은 순간의 판정으로 저장까지 간다 — 스쿼드만 저장된 뒤 다시 불러온 값으로 «함께 배정» 줄이 사라지지 않게
  const [judge] = useState(() => (project ? judgeProjectDrop({ project, squad, userId: pid, squads, canAssignSquad }) : null));
  const options = judge?.options ?? [];
  const [via, setVia] = useState(options.length === 1 || options.includes(squad.id) ? (options.includes(squad.id) ? squad.id : options[0]) : '');
  const [busy, setBusy] = useState(false);
  const [fail, setFail] = useState(null); // { message, retry, stop }
  const squadSaved = useRef(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; setSaving(false); }; }, [setSaving]);
  const onCancel = () => { close(); if (fail?.denied) onStale?.(); };
  useDismissLayer(() => { if (!busy) onCancel(); }, boxRef, '.dp-search-select-list');
  const squadNameOf = (id) => squads.find((s) => s.id === id)?.name || project?.linkedSquads?.find((l) => l.squadId === id)?.name || '';

  const save = async () => {
    setBusy(true); setSaving(true); setFail(null);
    const res = await onAssign({
      userId: pid, name, squadId: squad.id, projectId: project?.id ?? null, viaSquadId: project ? via : null,
      withSquad: !project || (judge.withSquad && !squadSaved.current),
    });
    setSaving(false);
    if (res.squadSaved) squadSaved.current = true;
    if (res.status === 'ok' || res.status === 'gone') { if (alive.current) onDone(); return; }
    const partial = squadSaved.current && !!project;
    const next = {
      message: partial ? L('squad.drop.partial', { squad: squad.name, project: project.name })
        : res.status === 'forbidden' ? L(`squad.drop.forbidden.${kindOf(squads.find((s) => s.id === via) ?? squad)}`)
          : res.message || L('squad.drop.failed'),
      // 다시 눌러도 안 되는 거절(계획 초과가 남은 원장 등)은 까닭까지 — 부분 저장 문구만으로는 할 일을 모른다
      detail: partial ? res.message : null,
      partial,
      denied: res.status !== 'failed', // 화면이 낡아 생긴 거절 — 닫을 때 다시 읽는다
      retry: partial || res.status === 'failed',
      stop: !partial && res.status !== 'failed',
    };
    // 저장을 기다리는 사이 보기를 바꿔 창이 사라졌다 — 실패를 삼키지 않는다
    if (!alive.current) { onNotice(next.message); return; }
    setBusy(false); setFail(next);
  };

  const title = L('squad.drop.title', { name, target: project ? project.name : squad.name });
  return (
    <div ref={boxRef} className="sq-pop sq-drop-pop" role="group" aria-label={title} data-testid="squad-drop-confirm">
      <div className="sq-pop-head">
        <p className="sq-pop-title">{title}</p>
      </div>
      <div className="sq-pop-body">
        <Stack gap="xl">
          {fail && <p className="sq-drop-error" role="alert">{fail.message}{fail.detail && <><br />{fail.detail}</>}</p>}
          <p className="sq-pop-desc">
            {!project ? L('squad.drop.bodySquad', { name })
              : options.length > 1 ? L('squad.drop.bodyProjectPick') : L('squad.drop.bodyProject', { squad: squadNameOf(via) })}
          </p>
          {options.length > 1 && (
            <CustomSelect value={via} onChange={setVia} disabled={busy} ariaLabel={L('squad.drop.via')}
              options={options.map((id) => ({ value: id, label: squadNameOf(id) }))} />
          )}
          {judge?.withSquad && !fail?.partial && <p className="sq-pop-desc">{L('squad.drop.withSquad', { squad: squad.name })}</p>}
          <div className="sq-drop-actions">
            <Button variant="secondary" size="md" disabled={busy} onClick={onCancel}>{L('squad.drop.cancel')}</Button>
            <Button variant="primary" size="md" pending={busy} disabled={!!fail?.stop || (!!project && !via)} onClick={save} data-testid="squad-drop-assign">
              {L(fail?.retry ? 'squad.drop.retry' : 'squad.drop.assign')}
            </Button>
          </div>
          {project && onOpenProject && project.canOpen !== false && (
            <Button className="sq-drop-link" disabled={busy} onClick={() => onOpenProject(project.id)} data-testid="squad-drop-ledger">
              {L('squad.drop.ledger')} <ArrowRightGlyph size={14} />
            </Button>
          )}
        </Stack>
      </div>
    </div>
  );
}

export default function SquadDropLayer({ drop, squads, personById, nameOf, unitOf, assign, onGrow }) {
  const L = useOrgLabels();
  const { carry, overId, list, row, ask, labelRef, listRef, squadOf, squadById } = drop;
  if (!carry) return null;
  const x = personById.get(carry.pid);
  const name = nameOf(x);
  const overSquad = carry.phase === 'drag' && !row && overId ? squadOf(overId) : null;
  const why = overSquad ? judgeSquadDrop(overSquad, carry.pid, assign.canAssignSquad).reason : null;
  const listSquad = list ? squadOf(list.nodeId) : null;
  const askSquad = ask ? squadById.get(ask.squad.id) ?? ask.squad : null;
  return (
    <>
      <div ref={labelRef} className="sq-drop-person" data-testid="squad-drop-tag" aria-hidden>
        <b>{name}</b>
        <span>{[x?.person?.businessTitle, unitOf(x)].filter(Boolean).join(' · ')}</span>
        {why && <span data-testid="squad-drop-why">{why === 'already' ? L('squad.drop.already', { name, squad: overSquad.name }) : L(`squad.drop.forbidden.${kindOf(overSquad)}`)}</span>}
      </div>
      {listSquad && <DropList listRef={listRef} at={list} squad={listSquad} pid={carry.pid} squads={squads} canAssignSquad={assign.canAssignSquad} row={row} />}
      {askSquad && (
        <DropConfirm
          key={`${carry.pid}:${ask.squad.id}:${ask.project?.id}`}
          ask={ask} pid={carry.pid} name={name} squad={askSquad} project={ask.project} squads={squads}
          canAssignSquad={assign.canAssignSquad}
          onAssign={(v) => { if (v.withSquad) onGrow(`${v.userId}::${v.squadId}`); return assign.onAssign(v); }}
          onNotice={assign.onNotice} onOpenProject={assign.onOpenProject}
          onCancel={drop.back} onDone={drop.dismiss} onStale={assign.onStale} setSaving={drop.setSaving}
        />
      )}
    </>
  );
}
