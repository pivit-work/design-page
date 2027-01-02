import { Fragment, useRef, useState } from 'react';
import AnchoredLayer from '../shared/AnchoredLayer.jsx';
import Icon from '../shared/Icon.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { ChevronDownGlyph } from '../shared/lineIcons.jsx';
import { isKoreanLocale } from '../shared/uiLocale.js';
import { isEnterKey } from '../shared/enterKey.js';
import rowKey from './rowKey.js';
import { parentKrCandidates } from './parentKrCandidates.js';

/**
 * 상위 KR 연결 칸 (PW-1383 · PW-2219).
 * 닫힌 모양은 디자이너 원본 창(07-13)의 「팀 KR 연결 ⌄」 회색 pill(`.okr-cf-select`), 펼치면 연도/분기
 * 드롭다운(`.okr-select-menu` · `-item` · `-inner`)이고, 묶음 머리는 미니맵 머리띠(`.okr-cf-group-head`),
 * 검색칸은 같은 창 입력 칸(`.okr-cf-input`)이다. 작성 창 본문이 스크롤 칸이라 펼침은 AnchoredLayer 로 띄운다.
 *
 * groups: [{ title, items: [{ value, label }] }] — 이미 건 KR 은 호출부가 빼고 준다.
 */
/** 검색칸·「결과 없음」 글 — 종전 SearchSelect 기본 문구와 같다(화면 언어 ko/en). */
const PARENT_MENU_WORDS = {
  ko: { search: '검색', noResult: '일치하는 항목이 없습니다' },
  en: { search: 'Search', noResult: 'No matches' },
};
function ParentKrAdd({ label, groups, onPick, compact = false, disabled = false }) {
  const words = PARENT_MENU_WORDS[isKoreanLocale() ? 'ko' : 'en'];
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const close = () => { setOpen(false); setQ(''); };
  useDismissLayer(close, panelRef, triggerRef, open);

  const ql = q.trim().toLowerCase();
  const shown = groups
    .map((g) => ({ ...g, items: ql ? g.items.filter((it) => it.label.toLowerCase().includes(ql)) : g.items }))
    .filter((g) => g.items.length > 0);
  const pick = (value) => {
    onPick(value);
    close();
    triggerRef.current?.focus();
  };
  // ↓·↑ 로 후보 사이를 옮긴다(종전 SearchSelect 와 같은 손놀림). 검색칸에서 ↓ 는 첫 후보로, 첫 후보에서 ↑ 는 검색칸으로.
  const moveFocus = (from, step) => {
    const opts = Array.from(panelRef.current?.querySelectorAll('[role="option"]') ?? []);
    const at = opts.indexOf(from);
    const next = at + step;
    if (next < 0) panelRef.current?.querySelector('input')?.focus();
    else opts[Math.min(next, opts.length - 1)]?.focus();
  };

  return (
    <>
      <button
        type="button"
        ref={triggerRef}
        disabled={disabled}
        className={`okr-cf-select okr-cf-select-btn${compact ? ' is-compact' : ''}`}
        aria-label={label}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => (open ? close() : setOpen(true))}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault();
            setOpen(true);
          }
        }}
      >
        <span className="okr-cf-select-label">{label}</span>
        <ChevronDownGlyph className="okr-cf-select-caret" size={14} />
      </button>
      {open && (
        <AnchoredLayer
          anchorRef={triggerRef}
          panelRef={panelRef}
          // .okr-select-menu 의 min-width: 100% 는 화면 고정(fixed) 자리에서 화면 폭이 된다 — 폭과 같게 묶는다.
          width={320}
          minWidth={320}
          maxHeight={256}
          className="okr-select-menu okr-cf-parent-menu"
          // 작성 창(1000) 위에 — 담당자 드롭다운 패널(.okr-cf-pick-panel)과 같은 층.
          style={{ zIndex: 1100 }}
        >
          <div className="okr-select-item">
            <input
              autoFocus
              className="okr-cf-input"
              placeholder={words.search}
              aria-label={words.search}
              value={q}
              onChange={(e) => setQ(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  moveFocus(null, 1);
                  return;
                }
                // 거른 결과의 맨 위를 Enter 로 바로 건다(종전 SearchSelect 와 같은 손놀림).
                if (isEnterKey(e) && shown[0]) {
                  e.preventDefault();
                  pick(shown[0].items[0].value);
                }
              }}
            />
          </div>
          <div role="listbox" aria-label={label}>
            {shown.length === 0 ? (
              <div className="okr-select-item">
                <p className="okr-cf-hint" role="status">{words.noResult}</p>
              </div>
            ) : shown.map((g, gi) => (
              <div role="presentation" key={rowKey(g, gi, 'title')}>
                <div className="okr-select-item" role="presentation">
                  <div className="okr-cf-group-head">
                    <span>{g.title}</span>
                  </div>
                </div>
                {g.items.map((it) => (
                  <div className="okr-select-item" key={it.value}>
                    {/* 디자이너 항목은 div 다 — 키보드로도 고를 수 있게 초점·Enter·Space 를 받는다. */}
                    <div
                      role="option"
                      tabIndex={0}
                      aria-selected={false}
                      className="okr-select-item-inner"
                      title={it.label}
                      onClick={() => pick(it.value)}
                      onKeyDown={(e) => {
                        if (isEnterKey(e) || e.key === ' ') {
                          e.preventDefault();
                          pick(it.value);
                        } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                          e.preventDefault();
                          moveFocus(e.currentTarget, e.key === 'ArrowDown' ? 1 : -1);
                        }
                      }}
                    >
                      <span>{it.label}</span>
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </AnchoredLayer>
      )}
    </>
  );
}

/**
 * KR 하나에 건 상위 KR — 이름 + 떼기 × 를 늘어놓고 끝의 꺾쇠로 더 건다. OKR 작성 · 편집 창과 설정 마법사가 함께 쓴다
 * (pivit-work PW-4426). 바깥 칸 `.okr-cf-kr-parents` 는 쓰는 쪽이 그린다.
 *
 *  - ids — 건 상위 KR id. groups — 후보 묶음 `[{ title, krs: [{ krId, id, title }] }]`(미니맵과 같은 모양).
 *  - known — 후보에 없는 KR 의 이름 `{ [krId]: { no, title, group } }`. 여기에도 없으면 unknownLabel.
 *  - addDisabled — 후보를 불러오는 동안처럼 고르기만 잠근다(이미 건 것은 뗄 수 있다).
 */
export default function OkrParentKrLinks({
  ids,
  groups,
  known,
  icon,
  baseUrl = '',
  readOnly = false,
  addLabel,
  addDisabled = false,
  removeLabel,
  unknownLabel,
  onAdd,
  onRemove,
}) {
  const candidates = parentKrCandidates(groups);
  const byId = new Map(candidates.map((c) => [c.krId, c]));
  const rest = candidates.filter((c) => !ids.includes(c.krId));
  return (
    <>
      {ids.map((id) => {
        const c = byId.get(id) ?? known?.[id];
        // 미니맵에 없는 연결도 태그로 남긴다 — 숨기면 걸린 줄 모른 채 저장되고, 풀 방법도 없다.
        // 태그는 개인 탭 「상위 OKR 태그」(.okr-p-linked-link.is-purple), 떼기는 디자이너 ×(.okr-cf-x) (PW-2219).
        const text = c ? `${c.no} · ${c.title}` : unknownLabel;
        return (
          <Fragment key={id}>
            <span className="okr-p-linked-link is-purple" title={c ? `${c.group} · ${text}` : text}>
              {text}
            </span>
            <button
              disabled={readOnly}
              type="button"
              className="okr-cf-x"
              aria-label={`${removeLabel}: ${text}`}
              onClick={() => onRemove(id)}
            >
              <Icon src={icon} size={14} color="var(--text-tertiary)" baseUrl={baseUrl} />
            </button>
          </Fragment>
        );
      })}
      {!readOnly && (addDisabled || rest.length > 0) && (
        <ParentKrAdd
          compact={ids.length > 0}
          disabled={addDisabled}
          label={addLabel}
          // 묶음(상위 조직의 Objective)마다 머리를 두고 그 아래 아직 안 건 KR 만 — 종전 optgroup 과 같다.
          groups={(groups ?? []).map((group, gi) => ({
            title: group.title,
            items: rest.filter((c) => c.gi === gi).map((c) => ({ value: c.krId, label: `${c.no} · ${c.title}` })),
          })).filter((g) => g.items.length > 0)}
          onPick={onAdd}
        />
      )}
    </>
  );
}
