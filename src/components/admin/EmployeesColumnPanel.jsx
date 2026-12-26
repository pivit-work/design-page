import { useRef, useState } from 'react';
import Button from '../shared/Button.jsx';
import Checkbox from '../shared/Checkbox.jsx';
import Chip from '../shared/Chip.jsx';
import SearchInput from '../shared/SearchInput.jsx';
import Tooltip from '../shared/Tooltip.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { AdminButton } from './kit/CsvImportParts.jsx';
import { IconSettings } from './employeesIcons.jsx';
import { COLUMN_GROUPS } from './employeesExtraCols.js';

const fill = (text, values) =>
  Object.entries(values).reduce((s, [k, v]) => s.split(`{${k}}`).join(String(v)), String(text));

/**
 * «컬럼» 판 — 묶음 다섯 · 열 이름 찾기 · 묶음마다 모두 켜기 / 끄기 (pivit-work PW-4306 · admin-spec §3.1-I «컬럼 판»).
 *
 * @param {Array<{ id, label, group, on: boolean, locked: boolean, filterable?: boolean }>} cols 이 사람이 볼 수 있는 열 전부(표 순서)
 * @param {(ids: string[], on: boolean) => void} onSet 열을 켜고 끈다
 * @param {() => void} onReset [기본으로]
 */
export function ColumnPanel({ cols, onSet, onReset, labels, filterMark }) {
  const L = labels.listCols;
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState(COLUMN_GROUPS[0]);
  const ref = useRef(null);
  useDismissLayer(() => setOpen(false), ref, null, open);

  const groups = COLUMN_GROUPS
    .map((g) => ({ g, list: cols.filter((c) => c.group === g) }))
    .filter((x) => x.list.length > 0);
  const current = groups.some((x) => x.g === picked) ? picked : COLUMN_GROUPS[0];
  const word = query.trim().toLowerCase();
  const shown = (word ? groups : groups.filter((x) => x.g === current))
    .map((x) => ({ ...x, list: x.list.filter((c) => !word || c.label.toLowerCase().includes(word)) }))
    .filter((x) => x.list.length > 0);

  return (
    <div ref={ref} className={`admin-emp-select is-right${open ? ' is-open' : ''}`}>
      <AdminButton
        tone="ghost"
        size="sm"
        aria-haspopup="true"
        aria-expanded={open}
        data-testid="employees-list-colmenu-trigger"
        onClick={() => setOpen((o) => !o)}
      >
        <IconSettings size={14} />{L.trigger}
      </AdminButton>
      {open && (
        <div className="admin-emp-select-menu is-cols" role="group" aria-label={L.title} data-testid="employees-list-colmenu">
          <div className="admin-emp-colpanel-top">
            <SearchInput
              size="sm"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={L.search}
              data-testid="employees-list-col-search"
            />
            <span className="admin-emp-count" data-testid="employees-list-col-count">
              {fill(L.count, { on: cols.filter((c) => c.on).length, total: cols.length })}
            </span>
            <AdminButton tone="ghost" size="sm" data-testid="employees-list-col-reset" onClick={onReset}>
              {L.reset}
            </AdminButton>
          </div>
          <div className="admin-emp-colpanel-body">
            <div className="admin-emp-colpanel-groups">
              {groups.map(({ g, list }) => {
                const selected = !word && g === current;
                return (
                  <button
                    key={g}
                    type="button"
                    className={`admin-emp-select-item${selected ? ' is-selected' : ''}`}
                    aria-pressed={selected}
                    data-testid={`employees-list-colgroup-${g}`}
                    onClick={() => { setPicked(g); setQuery(''); }}
                  >
                    <span className="admin-emp-select-item-label">{L.groups[g]}</span>
                    <span className="admin-emp-count">{list.filter((c) => c.on).length}/{list.length}</span>
                  </button>
                );
              })}
            </div>
            <div className="admin-emp-colpanel-list">
              {shown.length === 0 && (
                <div className="admin-emp-colpanel-note" data-testid="employees-list-col-none">{L.searchNone}</div>
              )}
              {shown.map(({ g, list }) => {
                const free = list.filter((c) => !c.locked);
                const full = free.length > 0 && free.every((c) => c.on);
                return (
                  <div key={g} data-testid={`employees-list-colsection-${g}`}>
                    <div className="admin-emp-colpanel-head">
                      <span className="admin-emp-select-title">{L.groups[g]}</span>
                      {free.length > 0 && (
                        <Button
                          className="admin-emp-filter-reset"
                          data-testid={`employees-list-colgroup-${g}-all`}
                          onClick={() => onSet(free.map((c) => c.id), !full)}
                        >
                          {full ? L.allOff : L.allOn}
                        </Button>
                      )}
                    </div>
                    {g === 'pay' && !word && <div className="admin-emp-colpanel-note">{L.payNote}</div>}
                    <div className="admin-emp-colpanel-grid">
                      {list.map((c) => {
                        const box = (
                          <Checkbox
                            className={`admin-emp-select-check${c.locked ? ' is-locked' : ''}`}
                            inputClassName="dp-check-input"
                            checked={c.on}
                            disabled={c.locked}
                            data-testid={`employees-list-col-${c.id}`}
                            onChange={() => onSet([c.id], !c.on)}
                            label={(
                              <span className="admin-emp-col-item">
                                <span>{c.label}</span>
                                {/* 거르기가 있는 열 — 켜면 그 머리에서 거른다 (PW-3188 · §3.1-G-2 «숨긴 열의 거르기») */}
                                {!c.locked && c.filterable && L.filterTip && (
                                  <Tooltip content={L.filterTip}>
                                    <span className="admin-emp-col-funnel" data-testid={`employees-list-col-${c.id}-funnel`}>{filterMark}</span>
                                  </Tooltip>
                                )}
                              </span>
                            )}
                          />
                        );
                        return c.locked
                          ? <Tooltip key={c.id} content={L.lockedTip}><div>{box}</div></Tooltip>
                          : <div key={c.id}>{box}</div>;
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * 바로 가기 — 두 묶음 이상 켜졌을 때 표 위 한 줄 (admin-spec §3.1-I «바로 가기»). 누르면 그 묶음의 첫 열로 표를 옮긴다.
 *
 * @param {Array<{ g: string, list: object[] }>} groups 켠 열이 있는 묶음(차례대로)
 */
export function ColumnJump({ groups, current, onJump, labels }) {
  const L = labels.listCols;
  if (groups.length < 2) return null;
  return (
    <div className="admin-emp-coljump" role="group" aria-label={L.jumpAria} data-testid="employees-list-coljump">
      <span className="admin-emp-count">{L.jump}</span>
      {groups.map(({ g, list }) => (
        <Chip key={g} selected={g === current} onClick={() => onJump(g)} data-testid={`employees-list-coljump-${g}`}>
          {L.groups[g]} {list.length}
        </Chip>
      ))}
    </div>
  );
}
