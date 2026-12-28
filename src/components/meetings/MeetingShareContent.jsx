import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import PagedListEnd from '../shared/PagedListEnd.jsx';
import StatusBadge from '../shared/StatusBadge.jsx';
import Button from '../shared/Button.jsx';
import Icon from '../shared/Icon.jsx';
import { isEnterKey } from '../shared/enterKey.js';

/**
 * MeetingShareContent — 회의록 공유 화면 (회의록 → 공유하기 클릭 시).
 * Figma 16711:37469 / 16745:46438.
 *
 * 3가지 공유 방식 중 하나 선택:
 *   - participants: 캘린더 기반 참석자 일괄 공유
 *   - manual: 참석자 수동 선택 (체크박스) + 그 외 인원 태그
 *   - external: 외부 링크 복사
 *
 * 모든 데이터/라벨은 caller 가 주입한다. 패키지 내부에는 fallback 이 없다.
 *
 * 부모(MeetingInProgressModal) 의 sticky bottom "공유 완료" 버튼이 내부 상태
 * (선택된 mode + 체크된 멤버 + 외부 추가 인원) 를 알아야 하므로 ref 로 submit
 * 시그니처 노출. 부모는 ref.current.submit() 호출 → 콜백 prop onShareSubmit
 * 으로 payload 가 흘러나간다. payload 형태:
 *   { method: 'all' | 'manual' | 'link',
 *     recipients: { name, role?, userId: string|null, email: string|null }[] }
 *
 * 받는 사람은 이름이 아니라 식별자(userId 또는 메일)로 확정한다 — pivit-specs
 * screen-minutes-share.policy.md §5.3-A·§5.3-B (PW-1418). 이름으로만 넘기면 같은
 * 이름이 둘이거나 구성원이 아닌 글을 적었을 때 메일을 못 찾아 조용히 빠졌다.
 *   - 참석자 행은 key(없으면 name)로 가른다. reachable === false 면 메일 주소가
 *     없는 사람이라 체크를 막고 기본 체크에서도 뺀다.
 *     다른 이유로 못 받는 사람(퇴사 등)은 unreachableLabel 을 함께 준다 — 역할 자리에 labels.noEmail 대신
 *     그 글을 보이고, 옵션 1 의 «메일 주소 없음» 안내 수에서 뺀다. tagLabel 을 주면 옵션 1 이름 태그에
 *     name 대신 보인다(«이름 (퇴사)») (pivit-work PW-2501).
 *   - 「그 외 인원」은 참석자 행으로 붙이지 않고 태그로 둔다. 태그마다 × 버튼으로 뺀다.
 *   - directory({ id, name, email, department }[]) 가 드롭다운 후보다. 후보를 못 불러왔으면
 *     directoryFailed — 「검색 결과 없음」 대신 labels.directoryLoadFailed 를 보인다.
 *   - directorySearch — 후보를 서버에서 찾고 나눠 받을 때: { query, onQueryChange(글), resolve(글), ...PagedListEnd 의 search }.
 *     directory 는 query 로 서버가 거른 것(이어 받은 데까지)이다. resolve 는 Enter 로 넣은 글과 메일 · 이름이 똑같은 사람을
 *     Promise 로 준다 — 받아 둔 후보에 없는 사람도 Enter 로 넣을 수 있다. 안 주면 전과 같다.
 *   - 외부 공유 링크를 못 불러왔으면 shareUrlFailed — 빈 링크 칸과 [복사] 대신 같은 줄에
 *     labels.shareUrlLoadFailed 와 [labels.retry](onShareUrlRetry)를 보인다 (pivit-work PW-1792).
 *     빈 칸을 복사하면 아무것도 안 붙는데 「복사됨」이 떴다.
 *   - initialMode 로 처음 고른 방식을 정한다. 앱은 기획서 §8.1 대로 'manual'(수동 선택)로 연다 (pivit-work PW-1830).
 *   - emailError(text) 는 @ 가 든 글을 앱의 메일 검사로 판정해, 받을 수 없는 주소면 안내 문구를 돌려준다.
 *     문구가 오면 태그를 만들지 않고 입력칸 아래 안내 줄에 보인다 (pivit-work PW-2413). 없으면 모양만 본다.
 *   - checkResignedEmail(mail) 은 명단에 없는 메일이 회사 퇴사자의 계정인지 앱에 묻는다(Promise<boolean>). 맞으면 태그를
 *     만들지 않고 입력을 둔 채 labels.resignedEmail 을 안내 줄에 보인다. 물음이 실패하면 메일 태그를 만든다 (pivit-work PW-2501).
 *   - labels.addOthersHint 는 넘길 때만 입력칸 아래에 보인다. 기획서 §5.3 은 상시 안내 줄을 두지 않는다 (PW-1830).
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DROPDOWN_MAX = 6;

function Checkbox({ checked, onChange, disabled = false, label }) {
  return (
    <button
      type="button"
      className={`mtg-share-checkbox ${checked ? 'is-checked' : ''}`}
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      disabled={disabled}
      onClick={(e) => {
        // 줄(li)도 같은 토글을 건다 — 여기서 멈추지 않으면 한 번 눌러 두 번 바뀌어 제자리로 돌아간다.
        e.stopPropagation();
        onChange();
      }}
    >
      {checked && (
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none">
          <path
            d="M10 3.5L4.5 9L2 6.5"
            stroke="#ffffff"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      )}
    </button>
  );
}

// 참석자는 예전처럼 이름 문자열로 와도 된다 — 그때는 식별자도 메일도 모른다.
function toParticipant(p) {
  if (typeof p === 'string') return { key: p, name: p, userId: null, email: null, reachable: true };
  return {
    key: p.key ?? p.userId ?? p.email ?? p.name,
    name: p.name,
    userId: p.userId ?? null,
    email: p.email ?? null,
    reachable: p.reachable !== false,
    ...(p.unreachableLabel ? { unreachableLabel: p.unreachableLabel } : {}),
    ...(p.tagLabel ? { tagLabel: p.tagLabel } : {}),
  };
}

function toMemberRow(m) {
  const reachable = m.reachable !== false;
  return {
    ...m,
    key: m.key ?? m.userId ?? m.email ?? m.name,
    userId: m.userId ?? null,
    email: m.email ?? null,
    reachable,
    checked: reachable && !!m.checked,
  };
}

const memberTag = (e) => ({ key: `u:${e.id}`, label: e.name, userId: e.id, email: e.email ?? null });

function initials(name) {
  return String(name ?? '').replace(/\s/g, '').slice(0, 2).toUpperCase();
}

const MeetingShareContent = forwardRef(function MeetingShareContent(
  {
    meeting,
    baseUrl = '',
    calendarParticipants,
    manualMembers,
    directory = [],
    directoryFailed = false,
    directorySearch,
    shareUrl,
    shareUrlFailed = false,
    onShareUrlRetry,
    // 외부 링크 끊기·새 링크 만들기 (pivit-work PW-919 · screen-minutes-share §6.5).
    // shareUrlRevoked 면 주소 칸 대신 «끊었습니다» 안내와 [새 링크 만들기]만 그린다.
    // 두 콜백은 회의 주최자·링크를 만든 사람에게만 넘긴다 — 안 넘기면 버튼을 그리지 않는다(비활성으로 두지 않는다).
    shareUrlRevoked = false,
    // 외부 링크 칸을 고를 때 부른다 — 앱이 이때 링크를 불러오거나 처음 만든다(§6.1).
    onExternalSelect,
    onReissueLink,
    onRevokeLink,
    subtitle,
    labels,
    onShareSubmit,
    initialMode = 'participants',
    emailError,
    checkResignedEmail,
  },
  ref,
) {
  const [mode, setMode] = useState(initialMode);
  const [members, setMembers] = useState(() => manualMembers.map(toMemberRow));
  const [tags, setTags] = useState([]); // { key, label, userId, email }
  const [query, setQuery] = useState('');
  const [ddOpen, setDdOpen] = useState(false);
  const [hint, setHint] = useState('');
  // 메일 안내가 떠 있는 동안은 검색 목록을 그리지 않는다 — 목록의 «검색 결과 없음 — 메일 주소를 입력하면 Enter 로
  // 추가됩니다»가 안내와 엇갈린다 (pivit-work PW-2413). 동명이인·못 찾음 안내는 «목록에서 고르라»(§5.3-A 3·4)라 목록을 둔다.
  const [hintHidesList, setHintHidesList] = useState(false);
  const [narrow, setNarrow] = useState(null); // 동명이인 — 드롭다운을 이 이름으로 좁힌다
  const [narrowPeople, setNarrowPeople] = useState([]);
  // «복사됨»은 복사한 그 주소에만 붙는다 — 새 링크가 들어오면 [복사]는 기본 모습으로 돌아온다
  // (pivit-work PW-919 · screen-minutes-share §6.5).
  const [copiedUrl, setCopiedUrl] = useState(null);
  const copied = copiedUrl !== null && copiedUrl === shareUrl;
  const inputRef = useRef(null);
  // 메일을 묻는 사이 입력이 바뀌면 그 답은 버린다 — 지금 칸의 글과 다른 메일의 안내·태그가 뜨면 안 된다.
  const emailAskRef = useRef(0);
  // Enter 의 답을 기다리는 사이 [공유 완료]를 눌러도 그 사람이 빠지지 않게, 보내기가 이 답을 기다린다.
  const pendingEnterRef = useRef(null);
  const tagsRef = useRef([]);
  const updateTags = (fn) => {
    tagsRef.current = fn(tagsRef.current);
    setTags(tagsRef.current);
  };
  const onQueryChange = directorySearch?.onQueryChange;
  useEffect(() => {
    onQueryChange?.(query);
  }, [query, onQueryChange]);

  const participants = calendarParticipants.map(toParticipant);
  const reachableParticipants = participants.filter((p) => p.reachable);
  // 「메일 주소가 없어 받지 못합니다」는 주소가 없는 사람만 센다 — 다른 이유(unreachableLabel)로 못 받는 사람은
  // 그 줄에 이유가 따로 보인다 (pivit-work PW-2501 · 퇴사한 참석자).
  const unreachableCount = participants.filter((p) => !p.reachable && !p.unreachableLabel).length;

  const toggleMember = (key) => {
    setMembers((prev) =>
      prev.map((m) => (m.key === key && m.reachable ? { ...m, checked: !m.checked } : m))
    );
  };

  const tagKeys = tags.map((t) => t.key);
  const q = query.trim().toLowerCase();
  // 서버에서 찾을 때 directory 는 이미 걸러져 온다 — 새 답이 오기 전 옛 답만 지금 글로 거른다.
  const searchBehind = !!directorySearch && !narrow && directorySearch.query !== query.trim();
  const inList = (e) =>
    narrow
      ? e.name === narrow
      : q === '' ||
        (!!directorySearch && !searchBehind) ||
        String(e.name ?? '').toLowerCase().includes(q) ||
        String(e.department ?? '').toLowerCase().includes(q);
  const searchFailed = !!directorySearch && directoryFailed && !narrow;
  const candidates = (searchFailed ? [] : directorySearch && narrow ? narrowPeople : directory)
    .filter((e) => !tagKeys.includes(`u:${e.id}`))
    .filter(inList)
    .slice(0, DROPDOWN_MAX);
  const listEnd =
    directorySearch && !narrow && !directoryFailed && candidates.length < DROPDOWN_MAX
      ? { ...directorySearch, loading: directorySearch.loading || searchBehind }
      : null;
  const listOpenEnded = !!listEnd && (listEnd.loading || listEnd.loadError || listEnd.hasMore);

  const pushTag = (tag) => {
    emailAskRef.current += 1;
    updateTags((prev) => (prev.some((t) => t.key === tag.key) ? prev : [...prev, tag]));
    setQuery('');
    setHint('');
    setHintHidesList(false);
    setNarrow(null);
    setDdOpen(false);
    inputRef.current?.focus();
  };

  const removeTag = (key) => updateTags((prev) => prev.filter((t) => t.key !== key));

  // Enter 로 넣은 글을 받는 사람 하나로 확정한다 (§5.3-A 1~4). 확정 못 하면 태그를 만들지 않는다.
  const askDirectory = (text) =>
    Promise.resolve()
      .then(() => directorySearch.resolve(text))
      .catch(() => null);
  const resolveEnter = async (text) => {
    // 메일로 적은 글은 앱의 공용 검사로 먼저 거른다 (pivit-work PW-2413). 아래 EMAIL_RE 는 모양만 봐서
    // 「박도partner@outside.test」처럼 한글이 섞인 주소를 태그로 받았고, 서버가 거절해 공유가 이유 없이 실패했다.
    const mailError = text.includes('@') ? emailError?.(text) : null;
    if (mailError) {
      setHint(mailError);
      setHintHidesList(true);
      return;
    }
    let people = directory;
    if (directorySearch) {
      const asked = ++emailAskRef.current;
      people = await askDirectory(text);
      if (asked !== emailAskRef.current) return;
    }
    if (EMAIL_RE.test(text)) {
      const mail = text.toLowerCase();
      const member = (people ?? []).find((e) => String(e.email ?? '').toLowerCase() === mail);
      if (member) {
        pushTag(memberTag(member));
        return;
      }
      if (checkResignedEmail) {
        const asked = ++emailAskRef.current;
        const resigned = await Promise.resolve(checkResignedEmail(text)).catch(() => false);
        if (asked !== emailAskRef.current) return;
        if (resigned) {
          setHint(labels.resignedEmail ?? '');
          setHintHidesList(true);
          return;
        }
      }
      pushTag({ key: `m:${mail}`, label: text, userId: null, email: text });
      return;
    }
    if (!people) {
      setHint(labels.directoryLoadFailed ?? '');
      setHintHidesList(true);
      return;
    }
    const hits = people.filter((e) => e.name === text || (e.displayName && e.displayName === text));
    if (hits.length === 1) {
      pushTag(memberTag(hits[0]));
      return;
    }
    if (hits.length > 1) {
      if (directorySearch) {
        const asked = emailAskRef.current;
        const same = hits[0].name === text ? people : ((await askDirectory(hits[0].name)) ?? people);
        if (asked !== emailAskRef.current) return;
        setNarrowPeople(same);
      }
      setNarrow(hits[0].name);
      setHintHidesList(false);
      setDdOpen(true);
      setHint(labels.duplicateName?.(hits.length) ?? '');
      return;
    }
    setHint(labels.notFound ?? '');
    setHintHidesList(false);
  };

  const handleKeyDown = (e) => {
    if (isEnterKey(e)) {
      e.preventDefault();
      if (query.trim()) {
        const pending = resolveEnter(query.trim()).finally(() => {
          if (pendingEnterRef.current === pending) pendingEnterRef.current = null;
        });
        pendingEnterRef.current = pending;
      }
      return;
    }
    if (e.key === 'Backspace' && !query && tags.length) {
      updateTags((prev) => prev.slice(0, -1));
      return;
    }
    if (e.key === 'Escape') setDdOpen(false);
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(shareUrl);
      setTimeout(() => setCopiedUrl(null), 1500);
    } catch {
      /* no-op in preview */
    }
  };

  /**
   * 부모 modal 의 share-done 버튼이 호출. 현재 mode/members 에서 payload 조립해
   * onShareSubmit 으로 흘림. await 하면 비동기 share API 끝까지 대기 가능.
   */
  useImperativeHandle(
    ref,
    () => ({
      submit() {
        if (!onShareSubmit) return undefined;
        if (mode === 'participants') {
          return onShareSubmit({
            method: 'all',
            recipients: reachableParticipants.map((p) => ({
              name: p.name,
              userId: p.userId,
              email: p.email,
            })),
          });
        }
        if (mode === 'manual') {
          const send = () =>
            onShareSubmit({
              method: 'manual',
              recipients: [
                ...members
                  .filter((m) => m.checked)
                  .map((m) => ({ name: m.name, role: m.role, userId: m.userId, email: m.email })),
                ...tagsRef.current.map((t) => ({ name: t.label, userId: t.userId, email: t.email })),
              ],
            });
          return directorySearch && pendingEnterRef.current ? pendingEnterRef.current.then(send) : send();
        }
        // external link mode
        return onShareSubmit({ method: 'link', recipients: [] });
      },
    }),
    [mode, members, reachableParticipants, onShareSubmit, directorySearch],
  );

  return (
    <>
      <div className="mtg-share-header-block">
        <h2 id="mtg-progress-title" className="mtg-progress-title">{labels.title}</h2>
        <p className="mtg-progress-subtitle">{subtitle}</p>
      </div>

      <div className="mtg-share-options">
        {/* 1. 참석자 일괄 공유 */}
        <div
          className={`mtg-share-card ${mode === 'participants' ? 'is-selected' : ''}`}
          onClick={() => setMode('participants')}
          role="button"
          tabIndex={0}
        >
          <div className="mtg-share-card-head">
            <Icon
              src="/icons-solid/arrow-circle-right.svg"
              size={20}
              color="var(--text-secondary, #687079)"
              baseUrl={baseUrl}
            />
            <span className="mtg-share-card-title">{labels.byParticipants}</span>
          </div>
          {mode === 'participants' && (
            <div className="mtg-share-card-body">
              <p className="mtg-share-card-desc">
                {typeof labels.byParticipantsDesc === 'function'
                  ? labels.byParticipantsDesc(reachableParticipants.length)
                  : labels.byParticipantsDesc}
              </p>
              {unreachableCount > 0 && labels.unreachableNote && (
                <p className="mtg-share-hint" data-testid="mtg-share-unreachable-note">
                  {labels.unreachableNote(unreachableCount)}
                </p>
              )}
              <div className="mtg-share-pill-list">
                {participants.map((p) => (
                  <StatusBadge key={p.key} className="mtg-progress-pill">{p.tagLabel ?? p.name}</StatusBadge>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* 2. 수동 선택 */}
        <div
          className={`mtg-share-card ${mode === 'manual' ? 'is-selected' : ''}`}
          onClick={() => setMode('manual')}
          role="button"
          tabIndex={0}
        >
          <div className="mtg-share-card-head">
            <Icon
              src="/icons-solid/user-plus-01.svg"
              size={20}
              color="var(--text-secondary, #687079)"
              baseUrl={baseUrl}
            />
            <span className="mtg-share-card-title">{labels.manual}</span>
          </div>
          {mode === 'manual' && (
            <div className="mtg-share-card-body">
              <div className="mtg-share-section-label">{labels.attendees}</div>
              <ul className="mtg-share-member-list">
                {members.map((m) => (
                  <li
                    key={m.key}
                    className={`mtg-share-member-row ${m.reachable ? '' : 'is-unreachable'}`}
                    // 기획서 §5.2 클릭 영역은 행 전체 — 이름을 눌러도 체크 상자와 똑같이 바뀐다(PW-1833).
                    // 키보드는 체크 상자 버튼이 받는다(Tab 으로 가서 Space/Enter).
                    onClick={() => toggleMember(m.key)}
                  >
                    <Checkbox
                      checked={m.checked}
                      disabled={!m.reachable}
                      label={m.name}
                      onChange={() => toggleMember(m.key)}
                    />
                    <span className="mtg-record-action-avatar">{m.name.charAt(0)}</span>
                    <span className="mtg-share-member-name">{m.name}</span>
                    <span className="mtg-share-member-role">
                      {m.reachable ? m.role : (m.unreachableLabel ?? labels.noEmail)}
                    </span>
                  </li>
                ))}
              </ul>
              <div className="mtg-share-section-label mtg-share-section-label-sub">
                {labels.addOthers}
              </div>
              <div
                className="tl-snippet-textarea mtg-share-recipients"
                onClick={(e) => {
                  e.stopPropagation();
                  inputRef.current?.focus();
                }}
              >
                {tags.map((tag) => (
                  <span key={tag.key} className="mtg-share-recipient" title={tag.email ?? undefined}>
                    {tag.label}
                    <button
                      type="button"
                      className="mtg-share-recipient-remove"
                      aria-label={labels.removeTag ? labels.removeTag(tag.label) : tag.label}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeTag(tag.key);
                      }}
                    >
                      ×
                    </button>
                  </span>
                ))}
                <input
                  ref={inputRef}
                  type="text"
                  className="mtg-share-recipient-input"
                  aria-label={labels.addOthers}
                  placeholder={tags.length === 0 ? labels.addOthersPlaceholder : ''}
                  value={query}
                  onChange={(e) => {
                    emailAskRef.current += 1;
                    setQuery(e.target.value);
                    setDdOpen(true);
                    setHint('');
                    setHintHidesList(false);
                    setNarrow(null);
                  }}
                  onFocus={() => setDdOpen(true)}
                  onBlur={() => setTimeout(() => setDdOpen(false), 150)}
                  onKeyDown={handleKeyDown}
                />
              </div>
              {ddOpen && !hintHidesList && (
                <ul className="mtg-share-dropdown" role="listbox">
                  {candidates.length === 0 && !listOpenEnded ? (
                    <li className="mtg-share-dropdown-empty" role={directoryFailed ? 'alert' : undefined}>
                      {directoryFailed ? labels.directoryLoadFailed : labels.searchEmpty}
                    </li>
                  ) : (
                    candidates.map((emp) => (
                      <li
                        key={emp.id}
                        role="option"
                        aria-selected={false}
                        className="mtg-share-dropdown-item"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pushTag(memberTag(emp));
                        }}
                      >
                        <span className="mtg-share-dropdown-avatar">{initials(emp.name)}</span>
                        <span className="mtg-share-dropdown-who">
                          <span className="mtg-share-dropdown-name">{emp.name}</span>
                          {emp.email && <span className="mtg-share-dropdown-email">{emp.email}</span>}
                        </span>
                        {emp.department && (
                          <span className="mtg-share-dropdown-dept">{emp.department}</span>
                        )}
                      </li>
                    ))
                  )}
                  {listOpenEnded && (
                    <li role="presentation">
                      <PagedListEnd search={listEnd} />
                    </li>
                  )}
                </ul>
              )}
              {hint && (
                <p className="mtg-share-warning" role="alert">
                  {hint}
                </p>
              )}
              {labels.addOthersHint && <div className="mtg-share-hint">{labels.addOthersHint}</div>}
            </div>
          )}
        </div>

        {/* 3. 외부 링크 */}
        <div
          className={`mtg-share-card ${mode === 'external' ? 'is-selected' : ''}`}
          onClick={() => {
            // 외부 링크는 이 칸을 고를 때 만든다(§6.1) — 고를 때마다 알려, 남이 끊거나 새로 만든 최신 링크를
            // 다시 받게 한다(§11 · pivit-work PW-919).
            if (mode !== 'external') onExternalSelect?.();
            setMode('external');
          }}
          role="button"
          tabIndex={0}
        >
          <div className="mtg-share-card-head">
            <Icon
              src="/icons-solid/link-01.svg"
              size={20}
              color="var(--text-secondary, #687079)"
              baseUrl={baseUrl}
            />
            <span className="mtg-share-card-title">{labels.externalLink}</span>
          </div>
          {mode === 'external' && (
            <div className="mtg-share-card-body">
              <p className="mtg-share-card-desc">{labels.externalLinkDesc}</p>
              {shareUrlFailed ? (
                <div className="mtg-share-link-row">
                  <div
                    className="mtg-share-link-url tl-snippet-textarea"
                    role="alert"
                    data-testid="mtg-share-link-failed"
                  >
                    {labels.shareUrlLoadFailed}
                  </div>
                  {onShareUrlRetry && (
                    <button
                      type="button"
                      className="mtg-share-copy-btn"
                      onClick={onShareUrlRetry}
                    >
                      {labels.retry}
                    </button>
                  )}
                </div>
              ) : shareUrlRevoked ? (
                <div className="mtg-share-link-revoked" data-testid="mtg-share-link-revoked">
                  <p className="mtg-share-link-revoked-text">{labels.linkRevokedNotice}</p>
                  {onReissueLink && (
                    <div className="mtg-share-link-actions">
                      <Button type="button" variant="ghost" size="sm" onClick={onReissueLink}>
                        {labels.reissueLink}
                      </Button>
                    </div>
                  )}
                </div>
              ) : (
                <>
                  <div className="mtg-share-link-row">
                    <div className="mtg-share-link-url tl-snippet-textarea">{shareUrl}</div>
                    <button
                      type="button"
                      className="mtg-share-copy-btn"
                      onClick={handleCopy}
                    >
                      {copied ? labels.copied : labels.copy}
                    </button>
                  </div>
                  {(onReissueLink || onRevokeLink) && (
                    <div className="mtg-share-link-actions">
                      {onReissueLink && (
                        <Button type="button" variant="ghost" size="sm" onClick={onReissueLink}>
                          {labels.reissueLink}
                        </Button>
                      )}
                      {onRevokeLink && (
                        <Button type="button" variant="danger-ghost" size="sm" onClick={onRevokeLink}>
                          {labels.revokeLink}
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </>
  );
});

export default MeetingShareContent;
