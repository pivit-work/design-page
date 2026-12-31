import { Fragment, useEffect, useRef, useState } from 'react';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import Button from '../shared/Button.jsx';
import Chip from '../shared/Chip.jsx';
import { CheckGlyph, ChevronDownGlyph, SearchGlyph } from '../shared/lineIcons.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { fmt } from './evalTableFilter.js';

/** PW-1874 — 이 개수를 넘는 값 칸에만 이름 검색을 단다. 이하는 예전 화면 그대로다. */
const CHIP_SEARCH_MIN = 12;
/** PW-2716 — 고른 값이 이보다 많으면 칩 줄을 앞 N개 + «외 N개»로 접는다. */
const PICK_CHIP_MAX = 20;
/**
 * PW-1874 — 값 버튼 묶음(필터 칸·대상자·위원회 부서/직급). 회사마다 값 개수가 달라 200개도 온다.
 * 값이 적으면(12개 이하) 예전 버튼 묶음 그대로다 — 한 번에 누르는 버튼이 더 빠르고, 누를 때마다 자리를 옮기지 않는다.
 * PW-2716 — 값이 많으면 버튼을 다 깔지 않고 «고른 값 칩 + [○○ 고르기 · 60개 중 2개] 칸»으로 바꾼다
 * (60개 버튼이 들쭉날쭉 쌓여 160px 에서 잘리고 칸이 210px 를 차지했다 · 커트 11-11 시안 calib-chip-picker-search-demo (다)).
 * 고르는 규칙은 그대로다 — 같은 isOn·onToggle 을 쓴다.
 */
export default function EvalChipPicker({
  items,
  keyOf = (v) => v,
  textOf = (v) => v,
  isOn,
  renderChip,
  listClassName,
  searchLabel,
  L,
  testId,
  onToggle,
  onClear,
  pickName,
  tone = 'accent',
  countOf,
  people = false,
}) {
  if (items.length > CHIP_SEARCH_MIN && onToggle) {
    return (
      <ChipDropdown
        items={items}
        keyOf={keyOf}
        textOf={textOf}
        isOn={isOn}
        onToggle={onToggle}
        onClear={onClear}
        name={pickName ?? searchLabel}
        tone={tone}
        countOf={countOf}
        people={people}
        L={L}
        testId={testId}
      />
    );
  }
  return (
    <div data-testid={testId}>
      <div className={`${listClassName} evs-cw-chip-picker-list`}>
        {items.map((v) => (
          <Fragment key={keyOf(v)}>{renderChip(v, isOn(v))}</Fragment>
        ))}
      </div>
    </div>
  );
}
/**
 * PW-2716 — 값이 많은 칸. 닫혀 있으면 고른 값 칩(X 로 빼기)과 고르기 칸만 보인다 — 칸 높이가 값 개수와 상관없다.
 * 펼친 목록은 같은 평가 화면의 «선택» 드롭다운(EvalWizardChipPicker · .evc-pick-*) 값 그대로이고, 칸은 공용 고르기 칸
 * (SearchSelect 칸 모양)이다. 목록은 포털로 칸 밑에 띄운다 — 필터 창 본문 스크롤에 잘리지 않는다.
 * 창 밖을 누르거나 Esc 면 목록만 닫힌다(useDismissLayer — 맨 위 층만 닫는다).
 */
function ChipDropdown({ items, keyOf, textOf, isOn, onToggle, onClear, name, tone, countOf, people, L, testId }) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const wrapRef = useRef(null);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const searchRef = useRef(null);
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  useDismissLayer(close, menuRef, wrapRef, open);
  useEffect(() => {
    if (open) searchRef.current?.focus();
  }, [open]);

  const picked = items.filter((v) => isOn(v));
  const total = items.length;
  const q = query.trim().toLowerCase();
  const hit = (v) => !q || String(textOf(v) ?? '').toLowerCase().includes(q);
  const shownPicked = picked.filter(hit);
  const shownRest = items.filter((v) => !isOn(v) && hit(v));
  const chips = picked.slice(0, PICK_CHIP_MAX);
  const hidden = picked.length - chips.length;
  const nums = { total, count: picked.length };
  const countText = fmt(people ? L.cwPickCountPeople : L.cwPickCount, nums);

  const row = (v) => {
    const on = isOn(v);
    const n = countOf ? countOf(v) : null;
    return (
      <Button
        key={keyOf(v)}
        role="option"
        aria-selected={on}
        className={`evc-pick-item${on ? ' is-on' : ''}`}
        onClick={() => onToggle(v)}
        data-testid="evs-cw-pick-item"
      >
        <span className="evc-pick-box" aria-hidden="true">
          {on && <CheckGlyph size={11} />}
        </span>
        <span className="evc-pick-name" title={textOf(v)}>
          {textOf(v)}
        </span>
        {n != null && <span className="evs-cw-pick-n">{fmt(L.cwPickRowCount, { count: n })}</span>}
      </Button>
    );
  };

  return (
    <div className="evs-cw-pick" ref={wrapRef} data-testid={testId}>
      {picked.length > 0 && (
        <div className="evs-cw-pick-chips" data-testid="evs-cw-pick-chips">
          {chips.map((v) => (
            <Chip
              key={keyOf(v)}
              selected={tone !== 'red'}
              tone={tone === 'red' ? 'danger' : undefined}
              className="evs-cw-pick-chip"
              onRemove={() => onToggle(v)}
              removeLabel={fmt(L.cwPickRemove, { name: textOf(v) })}
              removeProps={{ 'data-testid': 'evs-cw-pick-chip-remove' }}
              data-testid="evs-cw-pick-chip"
            >
              <span title={textOf(v)}>{textOf(v)}</span>
            </Chip>
          ))}
          {hidden > 0 && (
            <Button
              className="evc-pick-more"
              aria-haspopup="listbox"
              onClick={() => setOpen(true)}
              data-testid="evs-cw-pick-more"
            >
              {fmt(people ? L.cwPickMorePeople : L.cwPickMore, { count: hidden })}
            </Button>
          )}
        </div>
      )}
      {/* 목록은 이 칸 폭에 맞춰 칸 밑에 뜬다 — 공용 Button 은 ref 를 넘기지 않아 감싼 칸을 잰다. */}
      <div ref={btnRef}>
      <Button
        className={`dp-input dp-select dp-search-select-trigger evs-cw-pick-trigger${open ? ' is-open' : ''}`}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        data-testid="evs-cw-pick-trigger"
      >
        <span className="dp-search-select-value is-placeholder">{fmt(L.cwPickButton, { label: name })}</span>
        <span className="evs-cw-pick-count">{countText}</span>
        <span className="dp-search-select-chevron" aria-hidden="true">
          <ChevronDownGlyph size={16} />
        </span>
      </Button>
      </div>
      {open && (
        <AnchoredLayer
          anchorRef={btnRef}
          panelRef={menuRef}
          matchAnchorWidth
          maxHeight={360}
          className="evc-pick-menu evs-cw-pick-menu"
          data-testid="evs-cw-pick-menu"
        >
          <label className="evc-pick-search">
            <SearchGlyph size={16} aria-hidden="true" />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={fmt(L.cwPickSearch, { label: name })}
              aria-label={fmt(L.cwPickSearch, { label: name })}
              data-testid="evs-cw-chip-search"
            />
          </label>
          <div className="evc-pick-list evs-cw-pick-list" role="listbox" aria-multiselectable="true" aria-label={name}>
            {shownPicked.length > 0 && (
              <>
                <div className="dp-search-select-group" role="presentation">
                  {fmt(L.cwPickGroupSelected, { count: picked.length })}
                </div>
                {shownPicked.map(row)}
              </>
            )}
            {shownRest.length > 0 && (
              <>
                <div className="dp-search-select-group" role="presentation">
                  {fmt(L.cwPickGroupAll, { count: total })}
                </div>
                {shownRest.map(row)}
              </>
            )}
            {q && shownPicked.length + shownRest.length === 0 && (
              <span className="evc-pick-empty" data-testid="evs-cw-chip-search-empty">
                {L.cwChipSearchEmpty}
              </span>
            )}
          </div>
          <div className="evc-pick-foot">
            <span data-testid="evs-cw-pick-foot-count">
              {fmt(people ? L.cwPickFootPeople : L.cwPickFoot, nums)}
            </span>
            {picked.length > 0 && onClear && (
              <Button className="evc-pick-more" onClick={onClear} data-testid="evs-cw-pick-clear">
                {L.cwPickClear}
              </Button>
            )}
          </div>
        </AnchoredLayer>
      )}
    </div>
  );
}
