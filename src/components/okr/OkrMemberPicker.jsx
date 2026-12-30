import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Avatar from '../shared/Avatar.jsx';
import Button from '../shared/Button.jsx';
import LoadingState from '../shared/LoadingState.jsx';
import Spinner from '../shared/Spinner.jsx';
import Stack from '../shared/Stack.jsx';
import { NoteText } from '../shared/SharedText.jsx';
import useDismissLayer from '../shared/useDismissLayer.js';
import { CheckGlyph, ChevronDownGlyph, SearchGlyph } from '../shared/lineIcons.jsx';

/**
 * OkrMemberPicker — OKR 작성 모달의 담당자(PIC) 검색 드롭다운.
 *
 * 정본: pivit-specs okr-spec.md §3.8A + okr-policy.md §5.2B (TC-OKR-076).
 * 네이티브 select 는 조직원이 수백 명이면 검색 없이 한 줄로 전부 나열돼 고를 수가 없다.
 * 상호작용은 어드민 직원시트 FilterMenu(OrgUnitPicker 패턴)를 따른다 —
 * 검색 input + 필터된 리스트 + 바깥 클릭/Escape 닫기.
 *
 * 모양(PW-2219): 닫힌 칸은 디자이너 원본 작성 창(07-13)의 「담당자 ⌄」 회색 pill(`.okr-cf-select`),
 * 펼친 패널의 틀은 연도/분기 드롭다운(`.okr-select-menu` — 테두리·둥근 10·그림자). 안쪽 검색칸·사람 줄
 * (`.okr-cf-pick-search*` · `.okr-cf-pick-opt*`)은 디자이너 부품이 없어 지금 모양 그대로다(design-review).
 *
 * 패널은 `position: fixed` 로 띄운다. 이 피커는 `.okr-cf-editor`(overflow-y: auto)
 * 안에서 열리는데, absolute 로 두면 스크롤 컨테이너에 잘린다.
 *
 * members: [{ id, name, role?, avatar?, color? }]
 *
 * 비우기 (pivit-work PW-2183 · PW-4036) — `noneLabel` 을 주면 목록 맨 위에 그 글 한 줄이 선다. 누르면 onChange('') 로
 * 비우고 닫는다. 담당자는 필수가 아니다(okr-policy §5.2B). 검색어가 있을 때는 찾는 사람만 보이게 감춘다.
 *
 * 서버에서 찾고 나눠 받을 때 (pivit-work PW-1137) — **안 주면 지금과 같다.**
 *   onQueryChange  검색칸 글자가 바뀔 때마다 (query). 주면 이 부품은 거르지 않는다 — 펼친 목록은 호출부가 서버에서
 *                  거른 `results` 이고, members 는 이름을 찾는 데만 쓴다(골라 둔 사람이 목록에 없어도 칸에 이름이 보이게)
 *   results        서버가 준 지금 검색어의 사람 [{ id, name, role?, avatar?, color? }]
 *   loading        받는 중 — 목록 끝에 «불러오는 중» 한 줄(loadingLabel)
 *   loadError      못 받았다 — 목록 끝에 실패 한 줄(loadErrorLabel) + [다시 시도](retryLabel → onRetry). 받은 줄은 둔다
 *   hasMore        더 받을 사람이 있다 — 목록 끝이 보이면 onLoadMore
 */

/** 패널이 아래로 안 들어가면 위로 뒤집는다. 뒤집을 자리도 없으면 화면 안으로 민다. */
const PANEL_W = 248;
const PANEL_MAX_H = 288;
const GAP = 4;
const EDGE = 8;

function panelStyle(rect) {
  if (!rect) return { visibility: 'hidden' };
  const below = window.innerHeight - rect.bottom - GAP - EDGE;
  const above = rect.top - GAP - EDGE;
  const flip = below < 180 && above > below;
  const maxHeight = Math.max(120, Math.min(PANEL_MAX_H, flip ? above : below));
  const left = Math.max(EDGE, Math.min(rect.left, window.innerWidth - PANEL_W - EDGE));
  // .okr-select-menu 는 absolute·top·min-width 100% 를 갖는다 — 화면 고정 자리에서는 top 을 풀고
  // min-width 를 폭과 같게 묶는다(안 묶으면 min-width 100% 가 화면 폭이 된다).
  return flip
    ? { position: 'fixed', left, top: 'auto', bottom: window.innerHeight - rect.top + GAP, width: PANEL_W, minWidth: PANEL_W, maxHeight }
    : { position: 'fixed', left, top: rect.bottom + GAP, width: PANEL_W, minWidth: PANEL_W, maxHeight };
}


export default function OkrMemberPicker({
  disabled = false,
  members = [],
  value = '',
  onChange,
  placeholder = '담당자',
  searchPlaceholder = '이름 검색...',
  noResultLabel = '검색 결과 없음',
  noneLabel,
  ariaLabel = '담당자',
  // 검색칸의 접근성 이름 — 소비자가 언어에 맞춰 넘긴다. 없으면 「{ariaLabel} 검색」 (pivit-work PW-2216).
  searchAriaLabel,
  onQueryChange,
  results,
  loading = false,
  loadError = false,
  onRetry,
  hasMore = false,
  onLoadMore,
  loadingLabel = '불러오는 중…',
  loadErrorLabel = '목록을 불러오지 못했습니다.',
  retryLabel = '다시 시도',
}) {
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [rect, setRect] = useState(null);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const searchRef = useRef(null);

  const serverSearch = typeof onQueryChange === 'function' && Array.isArray(results);
  const selected =
    members.find((m) => m.id === value) || (serverSearch ? results.find((m) => m.id === value) : null) || null;

  const shown = useMemo(() => {
    if (serverSearch) {
      // 검색어가 없을 때 고른 사람이 서버의 첫 쪽 밖이면 맨 위에 끼운다 — 다시 열어도 ✓ 가 보여야 한다
      // (okr-spec §3.8A «재오픈 시에도 유지» · TC-OKR-076 6단계 · pivit-work PW-3966). 검색어가 있으면 서버 결과 그대로.
      if (q.trim() || !selected || results.some((m) => m.id === selected.id)) return results;
      return [selected, ...results];
    }
    const ql = q.trim().toLowerCase();
    if (!ql) return members;
    // 검색 대상은 이름과 둘째 줄(소속 · 직책) 글자 — 권한으로는 찾지 않는다 (okr-spec §3.8A · pivit-work PW-3966).
    return members.filter(
      (m) => `${m.name || ''} ${m.role || ''}`.toLowerCase().includes(ql),
    );
  }, [members, q, serverSearch, results, selected]);
  const sentinelRef = useRef(null);
  const loadMoreRef = useRef(onLoadMore);
  useEffect(() => {
    loadMoreRef.current = onLoadMore;
  });
  const watchEnd = open && hasMore && !loading && !loadError && !!onLoadMore;
  useEffect(() => {
    const el = sentinelRef.current;
    if (!watchEnd || !el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) loadMoreRef.current?.();
    });
    io.observe(el);
    return () => io.disconnect();
  }, [watchEnd]);

  const reposition = () => {
    if (triggerRef.current) setRect(triggerRef.current.getBoundingClientRect());
  };
  // 열기는 위치를 먼저 잡고 나서 연다. 열어 두고 effect 에서 재는 순서로 하면 첫 커밋이
  // `visibility: hidden` 인데, 그 상태의 input 은 포커스를 받지 못해 autoFocus 가
  // 무시된다(브라우저 실측 — jsdom 은 가시성을 안 따져 여기서 안 걸린다).
  const toggle = () => {
    if (open) { setOpen(false); return; }
    reposition();
    setOpen(true);
    // 열 때마다 검색어를 비운다 — 시안 okr-app.jsx PicDropdown 과 같고, 고른 사람이 ✓ 로 다시 보인다(okr-spec §3.8A ·
    // pivit-work PW-3966). 서버 검색은 한 창의 여러 담당자 칸이 함께 쓰므로 빈 검색어로 맞춘다 (PW-1137)
    setQ('');
    onQueryChange?.('');
  };
  useLayoutEffect(() => {
    if (!open) return;
    reposition();
    searchRef.current?.focus();
  }, [open]);

  // 바깥 누르기·Esc 는 공용 훅이 맡는다(PW-1013). 패널은 wrap 밖(fixed)에 그려지므로 둘 다
  // 안쪽이다. Esc 는 맨 위 층만 닫으므로, 이 드롭다운이 열려 있으면 작성 창은 그대로 남는다.
  useDismissLayer(() => setOpen(false), wrapRef, panelRef, open);

  useEffect(() => {
    if (!open) return undefined;
    const onMove = () => reposition();
    window.addEventListener('resize', onMove);
    window.addEventListener('scroll', onMove, true);
    return () => {
      window.removeEventListener('resize', onMove);
      window.removeEventListener('scroll', onMove, true);
    };
  }, [open]);

  const pick = (id) => {
    onChange?.(id);
    setOpen(false);
    setQ('');
    onQueryChange?.('');
  };

  return (
    <div className="okr-cf-pick" ref={wrapRef}>
      <button disabled={disabled}
        type="button"
        ref={triggerRef}
        className={`okr-cf-select okr-cf-select-btn okr-cf-pick-trigger${selected ? ' is-filled' : ''}`}
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggle}
      >
        <span className="okr-cf-pick-trigger-text">{selected ? selected.name : placeholder}</span>
        <ChevronDownGlyph className="okr-cf-select-caret" size={14} />
      </button>
      {open && (
        <div className="okr-select-menu okr-cf-pick-panel" ref={panelRef} style={panelStyle(rect)}>
          <div className="okr-cf-pick-search">
            <SearchGlyph size={14} />
            <input
              ref={searchRef}
              className="okr-cf-pick-search-input"
              aria-label={searchAriaLabel ?? `${ariaLabel} 검색`}
              placeholder={searchPlaceholder}
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                onQueryChange?.(e.target.value);
              }}
            />
          </div>
          <div className="okr-cf-pick-list" role="listbox" aria-label={ariaLabel}>
            {noneLabel && !q.trim() && (
              <button disabled={disabled}
                type="button"
                role="option"
                aria-selected={!value}
                className={`okr-cf-pick-opt${value ? '' : ' is-selected'}`}
                onClick={() => pick('')}
              >
                <span className="okr-cf-pick-opt-text">
                  <span className="okr-cf-pick-opt-name">{noneLabel}</span>
                </span>
                {!value && <CheckGlyph className="okr-cf-pick-check" size={14} strokeWidth={2.5} />}
              </button>
            )}
            {shown.length === 0 && !loading && !loadError ? (
              <p className="okr-cf-pick-empty">{noResultLabel}</p>
            ) : (
              shown.map((m) => {
                const isSel = m.id === value;
                return (
                  <button disabled={disabled}
                    type="button"
                    key={m.id}
                    role="option"
                    aria-selected={isSel}
                    className={`okr-cf-pick-opt${isSel ? ' is-selected' : ''}`}
                    onClick={() => pick(m.id)}
                  >
                    <Avatar name={m.name} photo={m.avatar} color={m.color} size={22} />
                    <span className="okr-cf-pick-opt-text">
                      <span className="okr-cf-pick-opt-name">{m.name}</span>
                      {m.role && <span className="okr-cf-pick-opt-role">{m.role}</span>}
                    </span>
                    {isSel && (
                      <CheckGlyph className="okr-cf-pick-check" size={14} strokeWidth={2.5} />
                    )}
                  </button>
                );
              })
            )}
            {/* 나눠 받기 (PW-1137) — 받는 중 · 실패는 목록 끝 한 줄, 더 있으면 끝이 보일 때 다음 쪽.
                모양은 참석자 칸·조직도 «불러오는 중» 줄과 같은 공용 부품(LoadingState inline · NoteText read · Button secondary sm) */}
            {loading && !loadError && (
              <LoadingState size="inline" aria-live="polite">
                <Stack direction="row" gap="sm">
                  <Spinner size={12} />
                  <NoteText as="span" tone="read">{loadingLabel}</NoteText>
                </Stack>
              </LoadingState>
            )}
            {loadError && (
              <LoadingState size="inline" role="alert">
                <Stack direction="row" gap="sm">
                  <NoteText as="span" tone="read">{loadErrorLabel}</NoteText>
                  <Button variant="secondary" size="sm" onClick={() => onRetry?.()}>
                    {retryLabel}
                  </Button>
                </Stack>
              </LoadingState>
            )}
            {watchEnd && <span ref={sentinelRef} aria-hidden="true" data-load-more-sentinel="" />}
          </div>
        </div>
      )}
    </div>
  );
}
