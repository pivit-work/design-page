import { useEffect, useId, useState, useRef } from 'react';
import StatusBadge from '../shared/StatusBadge.jsx';
import Button from '../shared/Button.jsx';
import LoadingState from '../shared/LoadingState.jsx';
import Spinner from '../shared/Spinner.jsx';
import Stack from '../shared/Stack.jsx';
import { NoteText } from '../shared/SharedText.jsx';
import EmployeeModalShell from './EmployeeModalShell.jsx';
import ColorPicker from './ColorPicker.jsx';
import CustomSelect from './CustomSelect.jsx';
import useTimelineData from './useTimelineData.js';

/**
 * InternalEmployeeModal — "내부 직원 추가".
 * 3 필드: 직원 검색(TimelineDataProvider 에서 받은 members 중 선택), 그룹(Select), 색상(ColorPicker).
 * Figma "add_inside_people_modal" 기반.
 *
 * 앱이 이 창을 그대로 쓰도록 넘길 자리를 둔다 (PW-762). **안 주면 지금 모양·동작 그대로다.**
 *   members         후보 목록. 안 주면 TimelineDataProvider 의 members
 *   filterMembers   (members, query, groupId) => 보여 줄 후보. 찾는 기준·개수 제한·순서를 호출부가 정한다.
 *                   groupId 는 지금 골라진 그룹 — 그 그룹에 이미 든 사람을 빼는 데 쓴다 (PW-1513)
 *   initialGroupId  처음 골라져 있을 그룹 (groups 에 있을 때만)
 *   initialColor    처음 골라져 있을 색
 *   quickAdd        «바로 넣기» (pivit-work PW-1513 · 피드 정책서 §2.3) — 그룹 머리 [+] 로 열어 그룹이 정해졌을 때.
 *                   그룹·색 칸을 빼고 후보 목록을 늘 펼쳐 두며, 후보를 누르면 곧바로 onSubmit 하고 창은 열어 둔다
 *                   (이어서 넣기). 넣은 사람은 호출부의 filterMembers 가 빼서 목록에서 사라진다. 아래는 [닫기] 하나.
 *                   후보 줄은 키보드(Enter·Space)로도 고른다. 남은 후보가 없으면 labels.noCandidates 한 줄
 *   busy            넣는 저장이 도는 중 — 후보 줄을 잠근다. 한 사람이 빠지며 아래 사람이 그 자리로 올라와
 *                   두 번 누른 것이 엉뚱한 사람에게 가지 않게 (quickAdd 일 때)
 *   labels          { title, searchLabel, searchPlaceholder, clearSelection, groupLabel,
 *                     groupPlaceholder, noGroups, colorLabel, submit, cancel, close,
 *                     loading, loadError, retry } — 화면 언어
 *
 * 서버에서 찾고 나눠 받을 때 (pivit-work PW-1137) — **안 주면 지금과 같다.**
 *   onQueryChange   검색칸 글자가 바뀔 때마다 (query) — 호출부가 서버에 묻고 members 를 바꿔 준다
 *   loading         후보를 받는 중 — 목록 끝에 «불러오는 중» 한 줄(labels.loading)
 *   loadError       후보를 못 받았다 — 목록 끝에 실패 한 줄(labels.loadError) + [다시 시도](labels.retry → onRetry).
 *                   이미 받은 줄은 그대로 둔다
 *   hasMore         더 받을 후보가 있다 — 목록 끝이 보이면 onLoadMore 를 부른다(받은 쪽이 모두 걸러져 보일 줄이
 *                   없어도 끝은 보이므로 이어 받는다)
 */
const DEFAULT_LABELS = {
  title: '내부 직원 추가',
  searchLabel: '직원 검색',
  searchPlaceholder: '이름, 직함, 부서로 검색해 보세요.',
  clearSelection: '선택 해제',
  groupLabel: '그룹',
  groupPlaceholder: '그룹을 선택 해주세요.',
  noGroups: '옵션이 없습니다',
  colorLabel: '색상',
  colorAriaLabel: '색상 선택',
  submit: '추가',
  cancel: '취소',
  close: '닫기',
  noCandidates: '더할 수 있는 사람이 없습니다.',
  loading: '불러오는 중…',
  loadError: '목록을 불러오지 못했습니다.',
  retry: '다시 시도',
};

/** 목록 끝이 보이면 한 번 부른다 — 더 받을 것이 있을 때만 관측한다. */
function LoadMoreSentinel({ onVisible }) {
  const ref = useRef(null);
  const latest = useRef(onVisible);
  useEffect(() => {
    latest.current = onVisible;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === 'undefined') return undefined;
    const io = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) latest.current?.();
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return <span ref={ref} aria-hidden="true" data-load-more-sentinel="" />;
}

const defaultFilter = (members, query) =>
  members.filter((m) => !query || m.name.includes(query) || (m.title || '').includes(query));

export default function InternalEmployeeModal({
  groups,
  onClose,
  onSubmit,
  members: membersProp,
  filterMembers = defaultFilter,
  initialGroupId,
  initialColor = '',
  quickAdd = false,
  busy = false,
  labels,
  onQueryChange,
  loading = false,
  loadError = false,
  onRetry,
  hasMore = false,
  onLoadMore,
}) {
  const data = useTimelineData();
  const members = membersProp ?? data?.members ?? [];
  const l = { ...DEFAULT_LABELS, ...labels };
  const [query, setQuery] = useState('');
  const searchId = useId();
  const [selectedMember, setSelectedMember] = useState(null);
  const [groupId, setGroupId] = useState(() =>
    initialGroupId && groups.some((g) => g.id === initialGroupId) ? initialGroupId : ''
  );
  const [color, setColor] = useState(initialColor);
  const [searchOpen, setSearchOpen] = useState(false);
  const searchWrapRef = useRef(null);

  const canSubmit = !!selectedMember && !!groupId && !!color;

  const filtered = filterMembers(members, query, groupId);

  const handleSubmit = () => {
    onSubmit({ memberId: selectedMember.id, groupId, color });
  };
  const listOpen = quickAdd ? true : searchOpen && !selectedMember;
  const pick = (m) => {
    if (quickAdd) {
      onSubmit({ memberId: m.id, groupId, color });
      return;
    }
    setSelectedMember(m);
    setSearchOpen(false);
  };

  return (
    <EmployeeModalShell
      title={l.title}
      canSubmit={canSubmit}
      onClose={onClose}
      onSubmit={handleSubmit}
      submitLabel={l.submit}
      cancelLabel={l.cancel}
      closeLabel={l.close}
      footer={
        quickAdd ? (
          <button
            type="button"
            className="tl-group-modal-btn tl-group-modal-btn-secondary"
            onClick={onClose}
          >
            {l.close}
          </button>
        ) : undefined
      }
    >
      {/* 직원 검색 */}
      <div className="tl-emp-field">
        <label className="tl-emp-label" htmlFor={searchId}>{l.searchLabel}</label>
        <div className="tl-emp-search-wrap" ref={searchWrapRef}>
          {selectedMember && !quickAdd ? (
            <div className="tl-emp-search-selected">
              <StatusBadge className="tl-emp-tag">
                <span className="tl-emp-tag-avatar" aria-hidden="true">
                  {selectedMember.name.charAt(0)}
                </span>
                {selectedMember.name}
                <button
                  type="button"
                  className="tl-emp-tag-x"
                  aria-label={l.clearSelection}
                  onClick={() => {
                    setSelectedMember(null);
                    setQuery('');
                    onQueryChange?.('');
                  }}
                >
                  ×
                </button>
              </StatusBadge>
            </div>
          ) : (
            <input
              id={searchId}
              type="text"
              className="tl-emp-input"
              placeholder={l.searchPlaceholder}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                onQueryChange?.(e.target.value);
              }}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 120)}
            />
          )}
          {quickAdd && filtered.length === 0 && !loading && !loadError && !hasMore && (
            <div className="tl-emp-search-menu">
              <div className="tl-emp-search-item">
                <span className="tl-emp-search-title">{l.noCandidates}</span>
              </div>
            </div>
          )}
          {listOpen && (filtered.length > 0 || loading || loadError || (hasMore && onLoadMore)) && (
            <div className="tl-emp-search-menu" role="listbox">
              {filtered.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  className="tl-emp-search-item"
                  role="option"
                  aria-selected={false}
                  disabled={quickAdd && busy}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    if (!quickAdd) pick(m);
                  }}
                  // «바로 넣기»는 목록이 늘 펼쳐져 있어 Tab 으로 줄까지 온다 — Enter·Space(=click)로도 넣는다.
                  // 펼쳤다 닫히는 종전 목록은 마우스를 누르는 순간 고른다(검색칸이 흐려지며 닫히기 전에).
                  onClick={quickAdd ? () => pick(m) : undefined}
                >
                  <span className="tl-emp-search-avatar" aria-hidden="true">
                    {m.name.charAt(0)}
                  </span>
                  <span className="tl-emp-search-name">{m.name}</span>
                  <span className="tl-emp-search-title">{m.title}</span>
                </button>
              ))}
              {/* 나눠 받기 (PW-1137) — 받는 중 · 실패는 목록 끝 한 줄, 더 있으면 끝이 보일 때 다음 쪽.
                  모양은 참석자 칸·조직도 «불러오는 중» 줄과 같은 공용 부품(LoadingState inline · NoteText read · Button secondary sm) */}
              {loading && !loadError && (
                <LoadingState size="inline" aria-live="polite">
                  <Stack direction="row" gap="sm">
                    <Spinner size={12} />
                    <NoteText as="span" tone="read">{l.loading}</NoteText>
                  </Stack>
                </LoadingState>
              )}
              {loadError && (
                <LoadingState size="inline" role="alert">
                  <Stack direction="row" gap="sm">
                    <NoteText as="span" tone="read">{l.loadError}</NoteText>
                    <Button
                      variant="secondary"
                      size="sm"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => onRetry?.()}
                    >
                      {l.retry}
                    </Button>
                  </Stack>
                </LoadingState>
              )}
              {hasMore && !loading && !loadError && onLoadMore && (
                <LoadMoreSentinel onVisible={onLoadMore} />
              )}
            </div>
          )}
        </div>
      </div>

      {/* 그룹·색상 — «바로 넣기»는 그룹이 정해져 있고 색은 호출부가 정한 기본값이라 칸을 그리지 않는다 */}
      {!quickAdd && (
        <>
          {/* 그룹 */}
          <div className="tl-emp-field">
            <label htmlFor="tl-emp-group" className="tl-emp-label">{l.groupLabel}</label>
            <CustomSelect
              id="tl-emp-group"
              value={groupId}
              onChange={setGroupId}
              placeholder={l.groupPlaceholder}
              emptyLabel={l.noGroups}
              options={groups.map((g) => ({ value: g.id, label: g.label }))}
            />
          </div>

          {/* 색상 */}
          <div className="tl-emp-field">
            {/* 칸 하나가 아닌 고르기 묶음의 제목이라 <label> 이 아닌 <span> (PW-3897) — 고르기 묶음은 aria-label 로 이름을 가진다 */}
            <span className="tl-emp-label">{l.colorLabel}</span>
            <ColorPicker value={color} onChange={setColor} ariaLabel={l.colorAriaLabel} />
          </div>
        </>
      )}
    </EmployeeModalShell>
  );
}
